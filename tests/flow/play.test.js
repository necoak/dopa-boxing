'use strict';
// 通しプレイの自動テスト（docs/dev-plan.md 5節の「通しプレイ」のゲート）。
// ランダムな操作で何度も最後まで遊ばせ、例外が出ないこと、能力が範囲に収まること、
// 戦績の数が合うこと、引退の形が1つに決まること、保存されるのがドクターストップ以外だけで、
// 保存データが壊れないことを確かめる。
//
// 回数は `node --test` が重くなりすぎない範囲にしている。
// 1万回の通しは M3（T-303）で別に回す。

const test = require('node:test');
const assert = require('node:assert');
const { loadEngine } = require('../helpers/engine.js');
const core = require('./through-core.js');

const Dopa = loadEngine();
const config = Dopa.config;

const ENDING_KEYS = config.career.endings.map((e) => e.key);
const MODE_KEYS = config.modes.map((m) => m.key);

// ランダムな操作で1人分を最後まで遊ぶ。例外はそのまま投げる
function randomPlay(seed) {
  const pick = Dopa.rng.create(Dopa.rng.toSeed(seed) ^ 0x7f4a7c15);
  const mode = pick.pick(MODE_KEYS);
  let st = Dopa.engine.create({ seed, mode });
  let guard = 0;
  let spinsSeen = 0;

  while (st.phase !== 'result') {
    guard += 1;
    if (guard > 4000) throw new Error('終わらない（seed=' + seed + ' / phase=' + st.phase + '）');

    const actions = Dopa.engine.actions(st);
    assert.ok(actions.length > 0, '出せる操作がない（phase=' + st.phase + '）');

    // view はどの画面でも作れて、JSON にできる
    const view = Dopa.engine.view(st);
    assert.strictEqual(view.phase, st.phase);
    JSON.stringify(view);

    // モード選択だけは、回したいモードを選ぶ
    let action;
    if (st.phase === 'mode') {
      action = { type: 'chooseMode', mode };
    } else {
      // 「戻る」と「自分でやめる」は、前に進まなくなるので低い確率でだけ混ぜる
      const forward = actions.filter((a) => a.type !== 'back' && a.type !== 'quit');
      assert.ok(forward.length > 0, '前に進める操作がない（phase=' + st.phase + '）');
      const back = actions.filter((a) => a.type === 'back');
      action = back.length && pick.chance(0.1) ? back[0] : pick.pick(forward);
    }

    const before = JSON.stringify(st);
    const out = Dopa.engine.apply(st, action);
    assert.strictEqual(JSON.stringify(st), before, 'apply が渡した state を書き換えた');
    const rejected = out.events.find((e) => e.type === 'rejected');
    assert.ok(!rejected, 'actions の操作がはじかれた: ' + st.phase + ' / ' + action.type + ' / ' + (rejected && rejected.reason));

    if (action.type === 'spin') {
      spinsSeen += 1;
      // その期で引退した（ドクターストップ・プロテスト不合格・年齢上限）ときは期を進めない
      if (!out.state.ending) {
        assert.strictEqual(out.state.term, st.term + 1, 'spin で期が1つだけ進まない');
      } else {
        assert.ok(out.state.term === st.term || out.state.term === st.term + 1, 'spin で期が2つ以上進んだ');
      }
    }
    // イベントは JSON にできる素の値だけ
    JSON.stringify(out.events);
    st = out.state;
  }

  return { state: st, mode, spinsSeen };
}

function checkFinished(st, seed) {
  const where = '（seed=' + seed + ' / mode=' + st.mode + '）';

  // 引退の形がどれか1つに必ず決まる
  assert.ok(ENDING_KEYS.indexOf(st.ending) >= 0, '知らない引退の形: ' + st.ending + where);
  assert.ok(st.result, '結果カードがない' + where);
  assert.strictEqual(st.result.ending, st.ending);

  // 能力は 0 以上、能力ごとの素質の天井（才込み、上限100）以下（M6：モードの一律の上限はなくなった）
  assert.ok(st.mode === 'normal' || st.mode === 'veryEasy', '知らないモード: ' + st.mode + where);
  for (const key of config.abilityKeys) {
    const v = st.abilities[key];
    assert.ok(typeof v === 'number' && Number.isFinite(v), key + ' が数でない' + where);
    const cap = core.ceilingSpec(Dopa, st, key);
    assert.ok(v >= 0 && v <= cap + 1e-9, key + ' が範囲外: ' + v + '（天井 ' + cap + '）' + where);
  }

  // 戦績の整合（勝＋敗＋分＝試合数）
  const r = st.career.record;
  assert.strictEqual(r.w + r.l + r.d, r.fights, '勝＋敗＋分 が試合数に合わない' + where);
  assert.ok(r.ko <= r.w, 'KO勝ちが勝ちより多い' + where);
  for (const key of ['w', 'l', 'd', 'ko', 'fights']) assert.ok(r[key] >= 0, key + ' が負' + where);
  // プロの試合の数と戦績の数が合う（アマは戦績に入れない）
  const proFights = st.history.fights.filter((f) => f.kind !== 'amateur').length;
  assert.strictEqual(proFights, r.fights, 'プロの試合の記録の数と戦績が合わない' + where);

  // ルート（級・ランキング・王座）の筋が通っている
  assert.ok(['highschool', 'c', 'b', 'a'].indexOf(st.career.classKey) >= 0, '知らない級: ' + st.career.classKey + where);
  assert.ok(st.career.rankPos >= 0 && st.career.rankPos <= config.career.ranking.entryPosition, 'ランキングが範囲外' + where);
  assert.ok(['none', 'ranked', 'domestic', 'pacific', 'world'].indexOf(st.career.bestTitle) >= 0, '知らない最高位' + where);
  // 王座を持ったまま終われるのは、勇退か、選べない引退（ドクターストップ・年齢上限）か、自分でやめた場合
  if (st.career.title) {
    assert.ok(
      ['honorable', 'doctorStop', 'ageLimit', 'quit'].indexOf(st.ending) >= 0,
      '王座を持ったまま想定外の形で引退した: ' + st.ending + where
    );
  }
  // 年齢は上限を越えない
  const age = Dopa.career.ageOf(st.term);
  assert.ok(age >= config.career.startAge && age <= config.career.hardRetireAge, '年齢が範囲外: ' + age + where);
  // 接待（前の超接待）ではドクターストップにならない（D-006）
  if (st.mode === 'veryEasy') assert.notStrictEqual(st.ending, 'doctorStop', '接待でドクターストップ' + where);

  // 保存はドクターストップ以外だけ（D-005）。保存データは往復できる
  const record = Dopa.save.toRecord(st);
  if (st.ending === 'doctorStop') {
    assert.strictEqual(record, null, 'ドクターストップが保存された' + where);
    assert.strictEqual(st.result.saved, false);
  } else {
    assert.ok(record, st.ending + ' が保存されない' + where);
    assert.strictEqual(st.result.saved, true);
    const out = Dopa.save.parse(Dopa.save.serialize([record]));
    assert.strictEqual(out.broken, 0, '保存データが壊れている' + where);
    assert.strictEqual(out.records.length, 1);
    assert.strictEqual(out.records[0].id, record.id);
    assert.ok(config.ranks.some((x) => x.rank === record.rank), '評価ランクがおかしい: ' + record.rank + where);
  }
  return record;
}

test('ランダムな操作で600回、作成から引退まで例外なしで終わる', () => {
  const endings = {};
  const modes = {};
  const records = [];
  let spinSum = 0;

  for (let seed = 1; seed <= 600; seed += 1) {
    const { state, mode, spinsSeen } = randomPlay(seed);
    const record = checkFinished(state, seed);
    endings[state.ending] = (endings[state.ending] || 0) + 1;
    modes[mode] = (modes[mode] || 0) + 1;
    spinSum += spinsSeen;
    if (record) records.push(record);
  }

  // 2つのモードが回っている
  for (const key of MODE_KEYS) assert.ok(modes[key] > 50, key + ' がほとんど回っていない: ' + modes[key]);
  // スピンが1人あたり何回も起きている（1期＝1タップで進んでいる）
  assert.ok(spinSum / 600 > 5, '1人あたりのスピンが少なすぎる: ' + spinSum / 600);
  // 引退の形が何通りも出ている（1つの形に固まっていない）
  assert.ok(Object.keys(endings).length >= 3, '引退の形が偏っている: ' + JSON.stringify(endings));
  // ドクターストップは保存されないので、保存の数と合う
  assert.strictEqual(records.length, 600 - (endings.doctorStop || 0));

  // 名鑑にまとめて入れても壊れない
  const all = Dopa.save.parse(Dopa.save.serialize(records));
  assert.strictEqual(all.broken, 0);
  assert.strictEqual(all.records.length, records.length);
  const summary = Dopa.save.summary(all.records);
  assert.strictEqual(summary.count, records.length);
  assert.ok(summary.record.fights > 0);
});

test('保存した選手を先輩に連れていっても、最後まで遊べる', () => {
  // まず先輩を3人作る
  const seniors = [];
  for (let seed = 500; seed < 800 && seniors.length < 3; seed += 1) {
    const { state } = randomPlay(seed);
    const record = Dopa.save.toRecord(state);
    if (record) seniors.push(record);
  }
  assert.strictEqual(seniors.length, 3, '先輩が3人そろわない');

  for (let seed = 1; seed <= 40; seed += 1) {
    const pick = Dopa.rng.create(seed ^ 0x2545f491);
    let st = Dopa.engine.create({ seed, mode: 'normal', saved: seniors });
    st = Dopa.engine.apply(st, { type: 'chooseMode', mode: 'normal' }).state;
    let guard = 0;
    let picked = false;
    let ctx = null;
    while (st.phase !== 'result') {
      guard += 1;
      if (guard > 4000) throw new Error('終わらない（seed=' + seed + '）');
      let action;
      if (st.phase === 'seniors') {
        action = { type: 'chooseSeniors', ids: seniors.map((s) => s.id) };
        ctx = { style: st.boxer.style, weightClass: st.boxer.weightClass };
        picked = true;
      } else {
        const forward = Dopa.engine.actions(st).filter((a) => a.type !== 'back' && a.type !== 'quit');
        action = pick.pick(forward);
      }
      const out = Dopa.engine.apply(st, action);
      const rejected = out.events.find((e) => e.type === 'rejected');
      assert.ok(!rejected, st.phase + ' / ' + action.type + ' / ' + (rejected && rejected.reason));
      st = out.state;
    }
    assert.ok(picked, '先輩を選ぶ画面に来ていない');
    assert.strictEqual(st.seniors.length, 3);
    assert.ok(st.seniorBonus > 0, '先輩のボーナスが付いていない');
    // 合計は、1人ずつの「評価ランクの% × 相性」の和そのまま（上限はない。M6：D-142 (4)）
    const expected = seniors.reduce((sum, s) => sum + core.seniorBonusSpec(Dopa, s, ctx), 0);
    assert.ok(Math.abs(st.seniorBonus - expected) < 1e-9, '先輩のボーナスが相性をかけた和と違う: ' + st.seniorBonus + ' / ' + expected);
    checkFinished(st, seed);
  }
});

test('同じシードで同じ操作を2回流すと、同じ結果になる', () => {
  for (const seed of [1, 2, 3, 100, 777]) {
    const a = randomPlay(seed);
    const b = randomPlay(seed);
    assert.deepStrictEqual(structuredClone(a.state), structuredClone(b.state), 'seed=' + seed);
  }
});
