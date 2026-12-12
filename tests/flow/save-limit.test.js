'use strict';
// 保存の上限と入れ替え（T-171 の独立検証。qa。T-173 で200人に直した）。
// 企画書12節「引退」の文だけから期待値を書く：
//   ・保存は200人まで（人数はこのファイルに書く。config を読んで期待値にしない。
//     20人 → 50人 → 200人はユーザーの指示 2026-12-12。issue #2。企画書12節・19節 #9）
//   ・ドクターストップ以外の引退は保存される。ドクターストップは保存されない
//   ・上限のまま引退したら、名鑑の1人を選んで入れ替えられる。古い順には決め打ちしない
//   ・保存を決めるまでは、名鑑の中身を変えない
// 通しプレイは、ランダムな操作で本物のエンジンを引退まで動かす（tests/engine/save.test.js とは別のシード）。

const test = require('node:test');
const assert = require('node:assert');
const { loadEngine } = require('../helpers/engine.js');

const Dopa = loadEngine();
const LIMIT = 200; // 企画書12節（T-173）
const MODES = ['normal', 'easy', 'veryEasy'];

function randomPlay(seed) {
  const pick = Dopa.rng.create(Dopa.rng.toSeed(seed) ^ 0x1234abcd);
  const mode = MODES[seed % MODES.length];
  let st = Dopa.engine.create({ seed, mode });
  let guard = 0;
  while (st.phase !== 'result') {
    guard += 1;
    assert.ok(guard < 4000, '終わらない seed=' + seed);
    const acts = Dopa.engine.actions(st).filter((a) => a.type !== 'back' && a.type !== 'quit');
    const action = st.phase === 'mode' ? { type: 'chooseMode', mode } : pick.pick(acts);
    const out = Dopa.engine.apply(st, action);
    assert.ok(!out.events.find((e) => e.type === 'rejected'), 'はじかれた ' + st.phase + '/' + action.type);
    st = out.state;
  }
  return st;
}

// 引退した選手を、保存する決まりのとおりに名鑑へ入れていく（UI の流れの代わり）
function retirees(from, count) {
  const out = { saved: [], doctorStop: 0 };
  for (let seed = from; out.saved.length < count; seed += 1) {
    assert.ok(seed < from + count * 3, '保存できる選手が足りない');
    const st = randomPlay(seed);
    const rec = Dopa.save.toRecord(st);
    if (st.ending === 'doctorStop') {
      assert.strictEqual(rec, null, 'ドクターストップが保存の記録になった');
      out.doctorStop += 1;
    } else {
      assert.ok(rec, st.ending + ' が保存されない');
      out.saved.push(rec);
    }
  }
  return out;
}

const snap = (records) => JSON.stringify(records);

test('引退した選手を足し続けると、ちょうど200人で full になり、そこから先は名鑑が変わらない', () => {
  const { saved } = retirees(7001, LIMIT + 4);
  let records = [];
  for (let i = 0; i < LIMIT; i += 1) {
    assert.strictEqual(Dopa.save.isFull(records), false, i + '人でいっぱいと言った');
    const out = Dopa.save.add(records, saved[i]);
    assert.strictEqual(out.ok, true, i + '人目が足せない: ' + out.reason);
    records = out.records;
  }
  assert.strictEqual(records.length, LIMIT);
  assert.strictEqual(Dopa.save.isFull(records), true);
  const frozen = snap(records);
  for (let i = LIMIT; i < saved.length; i += 1) {
    const out = Dopa.save.add(records, saved[i]);
    assert.strictEqual(out.ok, false);
    assert.strictEqual(out.reason, 'full');
    assert.strictEqual(snap(out.records), frozen, 'full で名鑑の中身が変わった');
  }
  // 200人の保存データは壊れず、読み戻すと同じ200人
  const back = Dopa.save.parse(Dopa.save.serialize(records));
  assert.strictEqual(back.broken, 0);
  assert.strictEqual(snap(back.records), frozen);
});

test('上限のまま引退したら、選んだ1人だけが消えて新しい選手が入り、200人のまま（古い順に決め打ちしない）', () => {
  const { saved } = retirees(8001, LIMIT + 3);
  const base = saved.slice(0, LIMIT);
  const newcomers = saved.slice(LIMIT);
  // 先頭・真ん中・最後、どれを選んでも、選んだ人が消える（先頭＝古い順とは限らない）
  for (const at of [0, LIMIT / 2 - 1, LIMIT - 1]) {
    const newcomer = newcomers[at % newcomers.length];
    const out = Dopa.save.replace(base, newcomer, base[at].id);
    assert.strictEqual(out.ok, true, out.reason);
    assert.strictEqual(out.records.length, LIMIT);
    assert.strictEqual(out.removed.id, base[at].id);
    const ids = out.records.map((r) => r.id);
    assert.ok(!ids.includes(base[at].id), '選んだ選手が残っている');
    assert.strictEqual(ids[LIMIT - 1], newcomer.id, '新しい選手が末尾にいない');
    const expected = base.filter((_, i) => i !== at);
    assert.strictEqual(snap(out.records.slice(0, LIMIT - 1)), snap(expected), '残りの中身か順が変わった');
    assert.strictEqual(snap(out.records[LIMIT - 1]), snap(newcomer));
    // 入れ替えても、保存データは壊れない
    const back = Dopa.save.parse(Dopa.save.serialize(out.records));
    assert.strictEqual(back.broken, 0);
    assert.strictEqual(back.records.length, LIMIT);
  }
  // 入れ替えが失敗しても（いない選手を選んだ）、名鑑は元のまま
  const before = snap(base);
  const bad = Dopa.save.replace(base, newcomers[0], 'nobody');
  assert.strictEqual(bad.ok, false);
  assert.strictEqual(snap(bad.records), before);
  assert.strictEqual(snap(base), before, '渡した名鑑が書き換わった');
});

test('200人を超えて保存されていたデータは切り捨てずに読め、名鑑の削除で減らせる。199人になれば足せる', () => {
  const { saved } = retirees(9001, LIMIT + 5);
  const text = Dopa.save.serialize(saved);
  const back = Dopa.save.parse(text);
  assert.strictEqual(back.broken, 0);
  assert.strictEqual(back.records.length, LIMIT + 5);
  assert.strictEqual(Dopa.save.isFull(back.records), true);
  let records = back.records;
  for (let i = 0; i < 6; i += 1) {
    const out = Dopa.save.remove(records, records[i * 2].id);
    assert.strictEqual(out.ok, true);
    assert.strictEqual(out.records.length, records.length - 1);
    records = out.records;
  }
  assert.strictEqual(records.length, LIMIT - 1);
  assert.strictEqual(Dopa.save.isFull(records), false);
  const extra = retirees(9500, 1).saved[0];
  const added = Dopa.save.add(records, extra);
  assert.strictEqual(added.ok, true);
  assert.strictEqual(added.records.length, LIMIT);
});

test('保存しない引退（ドクターストップの記録は null、形の正しくない記録）は add・replace が noRecord ではじく', () => {
  const { saved } = retirees(9801, 3);
  for (const bad of [null, undefined, Object.assign({}, saved[0], { ending: 'doctorStop' })]) {
    const a = Dopa.save.add(saved.slice(0, 2), bad);
    assert.strictEqual(a.reason, 'noRecord');
    assert.strictEqual(a.records.length, 2);
    const r = Dopa.save.replace(saved.slice(0, 2), bad, saved[0].id);
    assert.strictEqual(r.reason, 'noRecord');
    assert.strictEqual(r.records.length, 2);
  }
});
