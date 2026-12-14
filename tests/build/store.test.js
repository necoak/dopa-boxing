'use strict';
// 保存の読み書き（src/ui/store.js の Dopa.ui.store。T-302）のテスト。docs/api.md 8節「M3 で足したもの」、D-098〜D-100。
// エンジンを読み込んだ Dopa を入れた vm のコンテキストで store.js を走らせ、Dopa.ui.createStore に偽の localStorage を渡す
// （T-303 の qa も同じ形で使える：下の loadStore と FakeStorage）。

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { loadEngine, ROOT } = require('../helpers/engine.js');

function loadStore() {
  const Dopa = loadEngine();
  const sandbox = { Dopa, console };
  sandbox.globalThis = sandbox;
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'src', 'ui', 'store.js'), 'utf8'), vm.createContext(sandbox), { filename: 'src/ui/store.js' });
  return Dopa;
}

const Dopa = loadStore();
const config = Dopa.config;
const K = config.storage;
const plain = (v) => JSON.parse(JSON.stringify(v));
const ids = (records) => Array.from(records, (r) => r.id);

// 偽の localStorage。throwGet / throwSet に key（または '*'）を入れると、その key の getItem / setItem が例外を投げる。
// calls に呼ばれた順を残す
class FakeStorage {
  constructor(init) {
    this.data = new Map(Object.entries(init || {}));
    this.throwGet = new Set();
    this.throwSet = new Set();
    this.calls = [];
  }
  getItem(k) {
    this.calls.push(['get', k]);
    if (this.throwGet.has(k) || this.throwGet.has('*')) throw new Error('getItem');
    return this.data.has(k) ? this.data.get(k) : null;
  }
  setItem(k, v) {
    this.calls.push(['set', k]);
    if (this.throwSet.has(k) || this.throwSet.has('*')) {
      const e = new Error('QuotaExceededError');
      e.name = 'QuotaExceededError';
      throw e;
    }
    this.data.set(k, String(v));
  }
  removeItem(k) {
    this.calls.push(['remove', k]);
    this.data.delete(k);
  }
  snapshot() {
    return Object.fromEntries(this.data);
  }
}

function abilities(v) {
  const out = {};
  for (const k of config.abilityKeys) out[k] = v;
  return out;
}

// isValid を通る最小の記録
function rec(id) {
  return {
    id,
    name: '選手' + id,
    style: config.styles[0].key,
    weightClass: config.weightClasses[2].key,
    abilities: abilities(30),
    record: { w: 1, l: 0, d: 0, ko: 1, fights: 1 },
    ending: 'advised',
  };
}

function list(n, prefix) {
  const out = [];
  for (let i = 0; i < n; i += 1) out.push(rec((prefix || 'r') + i));
  return out;
}

const ser = (records) => Dopa.save.serialize(records);

function make(storage, search) {
  return Dopa.ui.createStore({ storage, search: search || '' });
}

// ---- 3. 読む ----

test('空：status ok・from none・0人。試しに書いた跡を残さない', () => {
  const s = new FakeStorage();
  const st = make(s);
  const out = st.load();
  assert.deepEqual(plain(out), { records: [], status: 'ok', broken: 0, from: 'none' });
  assert.equal(st.status, 'ok');
  assert.deepEqual(s.snapshot(), {});
  assert.equal(typeof st.stats.readMs, 'number');
});

test('本体が読める：本体の名鑑。控えは読まない・触らない', () => {
  const s = new FakeStorage({ [K.key]: ser(list(3)), [K.backupKey]: ser(list(5, 'b')) });
  const before = s.snapshot();
  const out = make(s).load();
  assert.equal(out.status, 'ok');
  assert.equal(out.from, 'main');
  assert.deepEqual(ids(out.records), ['r0', 'r1', 'r2']);
  assert.ok(!s.calls.some((c) => c[1] === K.backupKey));
  assert.ok(!s.calls.some((c) => c[0] !== 'get'));
  assert.deepEqual(s.snapshot(), before);
});

test('本体だけ壊れた（JSON でない）：控えが全部読めて多ければ控え。status broken', () => {
  const s = new FakeStorage({ [K.key]: '{壊れた', [K.backupKey]: ser(list(4)) });
  const st = make(s);
  const out = st.load();
  assert.equal(out.status, 'broken');
  assert.equal(out.from, 'bak');
  assert.equal(out.broken, 1);
  assert.deepEqual(ids(out.records), ['r0', 'r1', 'r2', 'r3']);
  assert.equal(st.status, 'broken');
});

test('本体の一部だけ読めない：控えの件数が本体の読めた件数より多いときだけ控え', () => {
  const main = JSON.parse(ser(list(3)));
  main.records.splice(1, 0, { id: 'x' }); // 読めない1件
  const text = JSON.stringify(main);
  // 控え 3人（読めた本体と同じ数）→ 本体の読めた分
  let out = make(new FakeStorage({ [K.key]: text, [K.backupKey]: ser(list(3, 'b')) })).load();
  assert.equal(out.from, 'main');
  assert.equal(out.broken, 1);
  assert.deepEqual(ids(out.records), ['r0', 'r1', 'r2']);
  // 控え 4人 → 控え
  out = make(new FakeStorage({ [K.key]: text, [K.backupKey]: ser(list(4, 'b')) })).load();
  assert.equal(out.from, 'bak');
  assert.equal(out.status, 'broken');
  assert.deepEqual(ids(out.records), ['b0', 'b1', 'b2', 'b3']);
  // 控えにも読めない1件がある（件数は多くても全部は読めない）→ 本体の読めた分
  const bak = JSON.parse(ser(list(6, 'b')));
  bak.records.push({ id: 'y' });
  out = make(new FakeStorage({ [K.key]: text, [K.backupKey]: JSON.stringify(bak) })).load();
  assert.equal(out.from, 'main');
  assert.deepEqual(ids(out.records), ['r0', 'r1', 'r2']);
});

test('両方壊れた：本体の読めた分（0人）。status broken', () => {
  const out = make(new FakeStorage({ [K.key]: 'xx', [K.backupKey]: 'yy' })).load();
  assert.deepEqual(plain(out), { records: [], status: 'broken', broken: 1, from: 'main' });
});

test('format 違い：読めないデータ（broken）。控えがあれば控え', () => {
  const other = JSON.stringify({ format: 999, records: list(2) });
  let out = make(new FakeStorage({ [K.key]: other })).load();
  assert.equal(out.status, 'broken');
  assert.equal(out.records.length, 0);
  out = make(new FakeStorage({ [K.key]: other, [K.backupKey]: ser(list(2)) })).load();
  assert.equal(out.from, 'bak');
  assert.equal(out.records.length, 2);
});

test('上限を超える201人も切り捨てない', () => {
  const n = K.maxBoxers + 1;
  const out = make(new FakeStorage({ [K.key]: ser(list(n)) })).load();
  assert.equal(out.status, 'ok');
  assert.equal(out.records.length, n);
});

test('本体がなく控えだけある：本体（0人）を読む（D-099 は本体が壊れたときだけ控えを読む）', () => {
  const out = make(new FakeStorage({ [K.backupKey]: ser(list(2)) })).load();
  assert.equal(out.status, 'ok');
  assert.equal(out.records.length, 0);
});

// ---- 6. 書く ----

test('書く：本体と控えに同じ serialize の文字列。stats に時間と文字数', () => {
  const s = new FakeStorage();
  const st = make(s);
  st.load();
  const records = list(5);
  assert.deepEqual(plain(st.write(records)), { ok: true, reason: null });
  assert.equal(s.data.get(K.key), ser(records));
  assert.equal(s.data.get(K.backupKey), ser(records));
  assert.equal(st.stats.chars, ser(records).length);
  assert.equal(typeof st.stats.writeMs, 'number');
  // 書いて読み直すと同じ
  assert.deepEqual(ids(make(s).load().records), ids(records));
});

test('本体の書き込みで例外：failed。本体も控えも前のまま、控えは書こうとしない', () => {
  const old = ser(list(2));
  const s = new FakeStorage({ [K.key]: old, [K.backupKey]: old });
  const st = make(s);
  st.load();
  s.throwSet.add(K.key);
  s.calls = [];
  assert.deepEqual(plain(st.write(list(3))), { ok: false, reason: 'failed' });
  assert.equal(s.data.get(K.key), old);
  assert.equal(s.data.get(K.backupKey), old);
  assert.ok(!s.calls.some((c) => c[0] === 'set' && c[1] === K.backupKey));
});

test('控えの書き込みだけ例外：ok（本体は書けた）。控えは前のまま', () => {
  const old = ser(list(2));
  const s = new FakeStorage({ [K.key]: old, [K.backupKey]: old });
  const st = make(s);
  st.load();
  s.throwSet.add(K.backupKey);
  assert.deepEqual(plain(st.write(list(1))), { ok: true, reason: null });
  assert.equal(s.data.get(K.key), ser(list(1)));
  assert.equal(s.data.get(K.backupKey), old);
});

test('起動で本体が読めなかったら、その起動のあいだ控えを書き換えない', () => {
  const bak = ser(list(4));
  const s = new FakeStorage({ [K.key]: 'broken', [K.backupKey]: bak });
  const st = make(s);
  assert.equal(st.load().from, 'bak');
  assert.equal(st.write(list(3)).ok, true);
  assert.equal(st.write(list(2)).ok, true);
  assert.equal(s.data.get(K.key), ser(list(2)));
  assert.equal(s.data.get(K.backupKey), bak);
  // 次の起動（本体が読める）では控えも書く
  const st2 = make(s);
  assert.equal(st2.load().status, 'ok');
  st2.write(list(1));
  assert.equal(s.data.get(K.backupKey), ser(list(1)));
});

test('名鑑の削除の形：Dopa.save.remove の名鑑を書くと、開き直しても消えている', () => {
  const s = new FakeStorage({ [K.key]: ser(list(3)) });
  const st = make(s);
  const loaded = st.load();
  const out = Dopa.save.remove(loaded.records, 'r1');
  assert.equal(st.write(out.records).ok, true);
  assert.deepEqual(ids(make(s).load().records), ['r0', 'r2']);
  assert.deepEqual(ids(Dopa.save.parse(s.data.get(K.backupKey)).records), ['r0', 'r2']);
});

// ---- 7. 使えない ----

test('使えない：localStorage を読むだけで例外', () => {
  const st = make(() => { throw new Error('SecurityError'); });
  assert.deepEqual(plain(st.load()), { records: [], status: 'unavailable', broken: 0, from: 'none' });
  assert.deepEqual(plain(st.write(list(1))), { ok: false, reason: 'unavailable' });
  assert.equal(st.readLast(), null);
  assert.equal(st.readSound(), true);
  assert.equal(st.writeLast({}).ok, false);
  assert.equal(st.writeSound(false).ok, false);
});

test('使えない：getItem が例外', () => {
  const s = new FakeStorage();
  s.throwGet.add('*');
  const st = make(s);
  assert.equal(st.load().status, 'unavailable');
  assert.equal(st.write(list(1)).reason, 'unavailable');
  assert.ok(!s.calls.some((c) => c[0] === 'set'));
});

test('使えない：空のときに試しに書くと例外（プライベートブラウズなど）', () => {
  const s = new FakeStorage();
  s.throwSet.add('*');
  const st = make(s);
  assert.equal(st.load().status, 'unavailable');
  assert.equal(st.write(list(1)).reason, 'unavailable');
  assert.deepEqual(s.snapshot(), {});
});

test('使えない：localStorage がない', () => {
  assert.equal(make(undefined).load().status, 'unavailable');
  assert.equal(make(null).load().status, 'unavailable');
});

// ---- 2. 読み書きしない起動 ----

for (const search of ['?seed=1', '?screen=title', '?sim', '?sim=1', '?screen=book&preset=full', '?selftest', '?a=1&seed=3']) {
  test('読み書きしない起動 ' + search + '：localStorage を1度も読まず書かない', () => {
    const init = { [K.key]: ser(list(3)), [K.backupKey]: ser(list(3)), [K.lastKey]: '{}', [K.soundKey]: 'off' };
    const s = new FakeStorage(init);
    let touched = 0;
    const st = make(() => { touched += 1; return s; }, search);
    assert.equal(st.enabled(), false);
    assert.deepEqual(plain(st.load()), { records: [], status: 'off', broken: 0, from: 'none' });
    assert.deepEqual(plain(st.write(list(1))), { ok: false, reason: 'off' });
    assert.deepEqual(plain(st.writeLast({ mode: 'normal' })), { ok: false, reason: 'off' });
    assert.deepEqual(plain(st.writeSound(true)), { ok: false, reason: 'off' });
    assert.equal(st.readLast(), null);
    assert.equal(st.readSound(), true);
    assert.equal(touched, 0);
    assert.equal(s.calls.length, 0);
    assert.deepEqual(s.snapshot(), init);
  });
}

test('読み書きする起動：引数なし・ほかの引数だけ（?name=long）', () => {
  assert.equal(make(new FakeStorage(), '').enabled(), true);
  assert.equal(make(new FakeStorage(), '?name=long').enabled(), true);
  assert.equal(make(new FakeStorage(), '?seedling=1').enabled(), true);
});

// ---- 11. 前回の設定と効果音 ----

function goodLast() {
  return {
    format: 1,
    mode: config.modes[0].key,
    name: 'テスト',
    style: config.styles[1].key,
    weightClass: config.weightClasses[3].key,
    gym: config.gyms[0].key,
    seniors: ['a', 'b'],
  };
}

test('前回の設定：書いて読むと同じ。キーは lastKey', () => {
  const s = new FakeStorage();
  const st = make(s);
  st.load();
  assert.deepEqual(plain(st.writeLast(goodLast())), { ok: true, reason: null });
  assert.ok(s.data.has(K.lastKey));
  assert.deepEqual(plain(st.readLast()), goodLast());
  assert.deepEqual(plain(make(s).readLast()), goodLast());
});

test('前回の設定：形が正しくなければ null', () => {
  const bad = [
    null,
    'x',
    [],
    Object.assign(goodLast(), { format: 2 }),
    Object.assign(goodLast(), { mode: 'nope' }),
    Object.assign(goodLast(), { style: 'nope' }),
    Object.assign(goodLast(), { weightClass: 'nope' }),
    Object.assign(goodLast(), { gym: 'nope' }),
    Object.assign(goodLast(), { name: '' }),
    Object.assign(goodLast(), { name: 5 }),
    Object.assign(goodLast(), { name: 'あ'.repeat(config.create.nameMaxLength + 1) }),
    Object.assign(goodLast(), { seniors: 'a' }),
    Object.assign(goodLast(), { seniors: [1] }),
    Object.assign(goodLast(), { seniors: Array.from({ length: config.seniors.max + 1 }, (_, i) => 's' + i) }),
  ];
  for (const v of bad) {
    const s = new FakeStorage({ [K.lastKey]: JSON.stringify(v) });
    assert.equal(make(s).readLast(), null, JSON.stringify(v));
  }
  assert.equal(make(new FakeStorage({ [K.lastKey]: '{壊れた' })).readLast(), null);
  assert.equal(make(new FakeStorage()).readLast(), null);
  // 名前はちょうど上限の文字数なら通る
  const edge = Object.assign(goodLast(), { name: 'あ'.repeat(config.create.nameMaxLength) });
  assert.deepEqual(plain(make(new FakeStorage({ [K.lastKey]: JSON.stringify(edge) })).readLast()), edge);
});

test('前回の設定：書き込みで例外なら failed', () => {
  const s = new FakeStorage();
  s.throwSet.add(K.lastKey);
  assert.deepEqual(plain(make(s).writeLast(goodLast())), { ok: false, reason: 'failed' });
});

test('効果音：既定は on。off だけが false。書くと on / off の文字', () => {
  assert.equal(make(new FakeStorage()).readSound(), true);
  assert.equal(make(new FakeStorage({ [K.soundKey]: 'off' })).readSound(), false);
  assert.equal(make(new FakeStorage({ [K.soundKey]: 'on' })).readSound(), true);
  assert.equal(make(new FakeStorage({ [K.soundKey]: 'なにか' })).readSound(), true);
  const g = new FakeStorage();
  g.throwGet.add(K.soundKey);
  assert.equal(make(g).readSound(), true);
  const s = new FakeStorage();
  const st = make(s);
  assert.equal(st.writeSound(false).ok, true);
  assert.equal(s.data.get(K.soundKey), 'off');
  assert.equal(st.readSound(), false);
  st.writeSound(true);
  assert.equal(s.data.get(K.soundKey), 'on');
});

// ---- 1. キーと localStorage の場所 ----

test('src/ui/ で localStorage にさわるのは store.js だけ。キーの文字を書かない', () => {
  const dir = path.join(ROOT, 'src', 'ui');
  for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.js'))) {
    const code = fs.readFileSync(path.join(dir, f), 'utf8');
    if (f !== 'store.js') assert.ok(!/localStorage/.test(code.replace(/\/\/.*$/gm, '')), f + ' が localStorage にさわる');
    for (const k of [K.key, K.backupKey, K.lastKey, K.soundKey]) assert.ok(code.indexOf("'" + k + "'") < 0 && code.indexOf('"' + k + '"') < 0, f + ' にキー ' + k);
  }
});

test('200人の読み込みと書き込み（目安：それぞれ 500ms 以内。node の参考値）', () => {
  const s = new FakeStorage();
  const st = make(s);
  st.load();
  const records = list(K.maxBoxers);
  assert.equal(st.write(records).ok, true);
  const st2 = make(s);
  const out = st2.load();
  assert.equal(out.records.length, K.maxBoxers);
  assert.ok(st2.stats.readMs < 500, 'readMs ' + st2.stats.readMs);
  assert.ok(st.stats.writeMs < 500, 'writeMs ' + st.stats.writeMs);
});
