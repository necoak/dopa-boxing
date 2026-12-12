'use strict';
// 保存の上限と入れ替え（T-171・T-173。企画書12節「引退」、docs/api.md 8節「M1.6 で足したもの」）。
// Dopa.save.isFull・add・replace・remove と、200人分の大きさ（D-064 を200人に読み替え）を確かめる。

const test = require('node:test');
const assert = require('node:assert');
const { loadEngine } = require('../helpers/engine.js');

const Dopa = loadEngine();
const config = Dopa.config;
const plain = (value) => structuredClone(value);

const MAX = config.storage.maxBoxers;

function flatAbilities(value) {
  const out = {};
  for (const key of config.abilityKeys) out[key] = value;
  return out;
}

// isValid を通る最小の記録
function rec(id, extra) {
  return Object.assign(
    {
      id,
      name: '選手' + id,
      style: 'boxer',
      weightClass: 'feather',
      abilities: flatAbilities(30),
      record: { w: 1, l: 0, d: 0, ko: 1, fights: 1 },
      ending: 'advised',
    },
    extra || {}
  );
}

function list(n, prefix) {
  const out = [];
  for (let i = 0; i < n; i += 1) out.push(rec((prefix || 'r') + i));
  return out;
}

// vm の別の realm の配列を、こちらの世界の配列にして比べる
const ids = (records) => Array.from(records, (r) => r.id);

// 入れ子まで凍結する（入力を書き換えると、strict mode の vm の中で例外になる）
function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const key of Object.keys(value)) deepFreeze(value[key]);
  }
  return value;
}

// ---------------------------------------------------------------------------
// 上限
// ---------------------------------------------------------------------------
test('保存の上限は200人（企画書12節・19節 #9。ユーザーの指示 2026-12-12、T-173）', () => {
  assert.strictEqual(MAX, 200);
});

test('isFull は件数が上限以上で true、null・undefined・空は false', () => {
  assert.strictEqual(Dopa.save.isFull(null), false);
  assert.strictEqual(Dopa.save.isFull(undefined), false);
  assert.strictEqual(Dopa.save.isFull([]), false);
  assert.strictEqual(Dopa.save.isFull(list(MAX - 1)), false);
  assert.strictEqual(Dopa.save.isFull(list(MAX)), true);
  assert.strictEqual(Dopa.save.isFull(list(MAX + 3)), true);
  // 上限の前後を数で書いておく（199・200・201。T-173）
  assert.strictEqual(Dopa.save.isFull(list(199)), false);
  assert.strictEqual(Dopa.save.isFull(list(200)), true);
  assert.strictEqual(Dopa.save.isFull(list(201)), true);
  // 前の上限（50人）では、まだ上限ではない
  assert.strictEqual(Dopa.save.isFull(list(50)), false);
});

// ---------------------------------------------------------------------------
// add
// ---------------------------------------------------------------------------
test('add は末尾に足す', () => {
  const before = list(3);
  const out = Dopa.save.add(before, rec('new'));
  assert.strictEqual(out.ok, true);
  assert.deepStrictEqual(ids(out.records), ['r0', 'r1', 'r2', 'new']);
  assert.deepStrictEqual(ids(Dopa.save.add(null, rec('a')).records), ['a']);
  assert.deepStrictEqual(ids(Dopa.save.add(undefined, rec('a')).records), ['a']);
});

test('add は上限の1人手前なら足せて、上限なら full', () => {
  const almost = Dopa.save.add(list(MAX - 1), rec('last'));
  assert.strictEqual(almost.ok, true);
  assert.strictEqual(almost.records.length, MAX);
  assert.strictEqual(Dopa.save.isFull(almost.records), true);

  const full = Dopa.save.add(almost.records, rec('over'));
  assert.strictEqual(full.ok, false);
  assert.strictEqual(full.reason, 'full');
  assert.deepStrictEqual(ids(full.records), ids(almost.records));

  // 数で書いた前後：199人なら足せて200人、200人・201人なら full（T-173）
  assert.strictEqual(Dopa.save.add(list(199), rec('n')).ok, true);
  assert.strictEqual(Dopa.save.add(list(199), rec('n')).records.length, 200);
  assert.strictEqual(Dopa.save.add(list(200), rec('n')).reason, 'full');
  assert.strictEqual(Dopa.save.add(list(201), rec('n')).reason, 'full');
  assert.strictEqual(Dopa.save.add(list(201), rec('n')).records.length, 201);
  // 前の上限（50人）では、まだ足せる
  assert.strictEqual(Dopa.save.add(list(50), rec('n')).ok, true);
});

test('add は保存しない引退と形の正しくない記録を noRecord ではじく', () => {
  for (const bad of [null, undefined, {}, { id: 'x' }, rec('d', { ending: 'doctorStop' }), rec('', {})]) {
    const out = Dopa.save.add(list(2), bad);
    assert.strictEqual(out.ok, false);
    assert.strictEqual(out.reason, 'noRecord');
    assert.deepStrictEqual(ids(out.records), ['r0', 'r1']);
  }
});

test('add は同じ id の選手がいると duplicateId', () => {
  const out = Dopa.save.add(list(3), rec('r1'));
  assert.strictEqual(out.ok, false);
  assert.strictEqual(out.reason, 'duplicateId');
  assert.deepStrictEqual(ids(out.records), ['r0', 'r1', 'r2']);
});

// ---------------------------------------------------------------------------
// replace
// ---------------------------------------------------------------------------
test('replace は消した1人を除いた残りの順を保ち、新しい選手を末尾に足す（件数は変わらない）', () => {
  const before = list(MAX);
  const out = Dopa.save.replace(before, rec('new'), 'r7');
  assert.strictEqual(out.ok, true);
  assert.strictEqual(out.records.length, MAX);
  const expected = ids(before).filter((id) => id !== 'r7').concat(['new']);
  assert.deepStrictEqual(ids(out.records), expected);
  assert.strictEqual(out.removed.id, 'r7');
  assert.deepStrictEqual(plain(out.removed), plain(before[7]));
});

test('replace は名鑑が上限でなくても動く', () => {
  const out = Dopa.save.replace(list(3), rec('new'), 'r0');
  assert.strictEqual(out.ok, true);
  assert.deepStrictEqual(ids(out.records), ['r1', 'r2', 'new']);
  assert.strictEqual(out.removed.id, 'r0');
});

test('replace は消す選手と同じ id の新しい選手なら入れ替えられ、残りに同じ id がいると duplicateId', () => {
  const same = Dopa.save.replace(list(3), rec('r1', { name: '新しい' }), 'r1');
  assert.strictEqual(same.ok, true);
  assert.deepStrictEqual(ids(same.records), ['r0', 'r2', 'r1']);
  assert.strictEqual(same.records[2].name, '新しい');

  const dup = Dopa.save.replace(list(3), rec('r2'), 'r0');
  assert.strictEqual(dup.ok, false);
  assert.strictEqual(dup.reason, 'duplicateId');
  assert.strictEqual(dup.removed, null);
  assert.deepStrictEqual(ids(dup.records), ['r0', 'r1', 'r2']);
});

test('replace の失敗の理由：noRecord・noRemoveId・notFound', () => {
  const base = list(3);
  const cases = [
    [null, 'r0', 'noRecord'],
    [rec('d', { ending: 'doctorStop' }), 'r0', 'noRecord'],
    [rec('n'), '', 'noRemoveId'],
    [rec('n'), undefined, 'noRemoveId'],
    [rec('n'), null, 'noRemoveId'],
    [rec('n'), 3, 'noRemoveId'],
    [rec('n'), 'nobody', 'notFound'],
  ];
  for (const [record, removeId, reason] of cases) {
    const out = Dopa.save.replace(base, record, removeId);
    assert.strictEqual(out.ok, false, reason);
    assert.strictEqual(out.reason, reason, String(removeId));
    assert.strictEqual(out.removed, null);
    assert.deepStrictEqual(ids(out.records), ['r0', 'r1', 'r2']);
  }
  const empty = Dopa.save.replace(null, rec('n'), 'r0');
  assert.strictEqual(empty.reason, 'notFound');
  assert.deepStrictEqual(plain(empty.records), []);
});

// ---------------------------------------------------------------------------
// remove
// ---------------------------------------------------------------------------
test('remove は残りの順を保って1人消す', () => {
  const before = list(5);
  const out = Dopa.save.remove(before, 'r2');
  assert.strictEqual(out.ok, true);
  assert.deepStrictEqual(ids(out.records), ['r0', 'r1', 'r3', 'r4']);
  assert.strictEqual(out.removed.id, 'r2');
  // 上限を超えたデータも、消して減らせる
  const over = Dopa.save.remove(list(MAX + 1), 'r0');
  assert.strictEqual(over.ok, true);
  assert.strictEqual(over.records.length, MAX);
});

test('remove の失敗の理由：noRemoveId・notFound', () => {
  for (const [id, reason] of [['', 'noRemoveId'], [undefined, 'noRemoveId'], [null, 'noRemoveId'], [7, 'noRemoveId'], ['nobody', 'notFound']]) {
    const out = Dopa.save.remove(list(3), id);
    assert.strictEqual(out.ok, false);
    assert.strictEqual(out.reason, reason, String(id));
    assert.strictEqual(out.removed, null);
    assert.deepStrictEqual(ids(out.records), ['r0', 'r1', 'r2']);
  }
  assert.strictEqual(Dopa.save.remove(null, 'r0').reason, 'notFound');
});

// ---------------------------------------------------------------------------
// 入力を変えない
// ---------------------------------------------------------------------------
test('どの関数も入力を書き換えず、records はいつも新しい配列（成功でも失敗でも）', () => {
  const calls = [
    ['isFull', (r) => Dopa.save.isFull(r)],
    ['add ok', (r, n) => Dopa.save.add(r, n)],
    ['add duplicateId', (r) => Dopa.save.add(r, r[0])],
    ['add noRecord', (r) => Dopa.save.add(r, null)],
    ['replace ok', (r, n) => Dopa.save.replace(r, n, 'r1')],
    ['replace notFound', (r, n) => Dopa.save.replace(r, n, 'nobody')],
    ['replace noRemoveId', (r, n) => Dopa.save.replace(r, n, '')],
    ['replace duplicateId', (r) => Dopa.save.replace(r, r[0], 'r1')],
    ['remove ok', (r) => Dopa.save.remove(r, 'r1')],
    ['remove notFound', (r) => Dopa.save.remove(r, 'nobody')],
    ['remove noRemoveId', (r) => Dopa.save.remove(r, '')],
  ];
  for (const size of [3, MAX]) {
    for (const [name, call] of calls) {
      const records = deepFreeze(list(size));
      const record = deepFreeze(rec('new'));
      const beforeRecords = JSON.stringify(records);
      const beforeRecord = JSON.stringify(record);
      let out;
      assert.doesNotThrow(() => {
        out = call(records, record);
      }, name);
      assert.strictEqual(JSON.stringify(records), beforeRecords, name + ' が名鑑を書き換えた');
      assert.strictEqual(JSON.stringify(record), beforeRecord, name + ' が記録を書き換えた');
      if (name !== 'isFull') {
        assert.ok(Array.isArray(out.records), name);
        assert.notStrictEqual(out.records, records, name + ' が入力と同じ配列を返した');
        assert.strictEqual(typeof out.ok, 'boolean', name);
      }
    }
  }
});

test('結果は JSON にできる素の値だけ', () => {
  const outs = [
    Dopa.save.add(list(2), rec('n')),
    Dopa.save.add(list(MAX), rec('n')),
    Dopa.save.replace(list(2), rec('n'), 'r0'),
    Dopa.save.replace(list(2), rec('n'), 'x'),
    Dopa.save.remove(list(2), 'r0'),
    Dopa.save.remove(list(2), 'x'),
  ];
  for (const out of outs) assert.deepStrictEqual(JSON.parse(JSON.stringify(out)), plain(out));
});

// ---------------------------------------------------------------------------
// parse は上限を超えても切り捨てない
// ---------------------------------------------------------------------------
test('parse は200人を超えるデータも全部返し、そのとき isFull が true', () => {
  const over = list(MAX + 5);
  const out = Dopa.save.parse(Dopa.save.serialize(over));
  assert.strictEqual(out.broken, 0);
  assert.strictEqual(out.records.length, MAX + 5);
  assert.deepStrictEqual(ids(out.records), ids(over));
  assert.strictEqual(Dopa.save.isFull(out.records), true);
});

test('parse は200人ちょうどと199人も切り捨てない（T-173）', () => {
  for (const n of [199, 200]) {
    const data = list(n);
    const out = Dopa.save.parse(Dopa.save.serialize(data));
    assert.strictEqual(out.broken, 0, String(n));
    assert.strictEqual(out.records.length, n, String(n));
    assert.deepStrictEqual(ids(out.records), ids(data));
    assert.strictEqual(Dopa.save.isFull(out.records), n >= 200, String(n));
  }
});

// ---------------------------------------------------------------------------
// 大きさ（D-064 を200人に読み替え。T-173）
// ---------------------------------------------------------------------------
// 本物のエンジンで、長いキャリアを引退まで回す。勧告を断り続け、王座は防衛を続ける。
// 名前は上限の8文字。先輩は先に保存できた3人を連れていく（継承の記録が増えるほうに倒す）
const CREATED_AT = '2026-12-12T00:00:00.000Z'; // ISO 形式の24文字。作成日は M3 で UI が足す見込み
const SIZE_SEEDS = 600;
const SIZE_LIMIT_ONE = 4000;
const SIZE_LIMIT_TOTAL = SIZE_LIMIT_ONE * 200; // 800,000文字（1人4,000文字 × 200人。T-173）

function longName() {
  const chars = '長い名前の選手名です';
  return chars.slice(0, config.create.nameMaxLength);
}

function playLong(seed, mode, style, saved) {
  let st = Dopa.engine.create({ seed, mode, saved });
  const forward = () => Dopa.engine.actions(st).filter((a) => a.type !== 'back' && a.type !== 'quit');
  let guard = 0;
  while (st.phase !== 'result') {
    guard += 1;
    if (guard > 5000) throw new Error('終わらない（seed=' + seed + '、phase=' + st.phase + '）');
    let action;
    if (st.phase === 'mode') action = { type: 'chooseMode', mode };
    else if (st.phase === 'create') action = { type: 'createBoxer', name: longName(), style };
    else if (st.phase === 'seniors') action = { type: 'chooseSeniors', ids: saved.map((s) => s.id).slice(0, 3) };
    else if (st.phase === 'advice') action = { type: 'answer', yes: false };
    else if (st.phase === 'titleChoice') action = { type: 'titleAction', choice: 'defend' };
    else action = forward()[0];
    const out = Dopa.engine.apply(st, action);
    const bad = out.events.find((e) => e.type === 'rejected');
    if (bad) throw new Error('はじかれた: ' + st.phase + ' / ' + action.type + ' / ' + bad.reason);
    st = out.state;
  }
  return st;
}

test('長いキャリアの200人が800,000文字以下、1人4,000文字以下で、読み戻すと200人そろう（D-064、T-173）', () => {
  const started = Date.now();
  assert.strictEqual(MAX, 200);
  assert.strictEqual(SIZE_LIMIT_TOTAL, 800000);
  assert.strictEqual(CREATED_AT.length, 24);
  assert.strictEqual(longName().length, config.create.nameMaxLength);
  const modes = config.modes.map((m) => m.key);
  const styles = config.styles.map((s) => s.key);
  const pool = [];
  const rows = [];
  for (let seed = 1; seed <= SIZE_SEEDS; seed += 1) {
    const mode = modes[seed % modes.length];
    const style = styles[seed % styles.length];
    const st = playLong(seed, mode, style, pool.slice(0, 3));
    const record = Dopa.save.toRecord(st);
    if (!record) continue; // ドクターストップ
    record.createdAt = CREATED_AT;
    if (pool.length < 3) pool.push(record);
    rows.push({ record, length: Dopa.save.serialize([record]).length });
  }
  assert.ok(rows.length >= MAX, '保存できた選手が200人に届かない: ' + rows.length);
  rows.sort((a, b) => b.length - a.length);
  const top = rows.slice(0, MAX).map((r) => r.record);
  const text = Dopa.save.serialize(top);
  const one = rows[0].length;
  assert.ok(one <= SIZE_LIMIT_ONE, '1人の最大が4,000文字を超えた: ' + one);
  assert.ok(text.length <= SIZE_LIMIT_TOTAL, '200人で800,000文字を超えた: ' + text.length);
  const back = Dopa.save.parse(text);
  assert.strictEqual(back.broken, 0);
  assert.strictEqual(back.records.length, MAX);
  assert.strictEqual(Dopa.save.isFull(back.records), true);
  // 測った値（qa と PM が報告で読む）
  console.log('[T-173 大きさ] シード ' + SIZE_SEEDS + ' 個 / 保存 ' + rows.length + ' 人 / 1人の最大 ' + one + ' 文字 / 長い順200人 ' + text.length + ' 文字 / ' + ((Date.now() - started) / 1000).toFixed(1) + ' 秒');
});
