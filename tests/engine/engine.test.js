'use strict';
// 状態と操作（T-101）のテスト。docs/api.md 3〜7節の約束を守っているかを確かめる。

const test = require('node:test');
const assert = require('node:assert');
const { loadEngine } = require('../helpers/engine.js');

const Dopa = loadEngine();
const config = Dopa.config;
const plain = (value) => structuredClone(value);

// 設定の段階をひととおり通して、1期目の直前（または最初の画面）まで進める
function setUp(options) {
  const o = options || {};
  let st = Dopa.engine.create({ seed: o.seed === undefined ? 1 : o.seed, mode: o.mode, saved: o.saved });
  const apply = (action) => {
    const out = Dopa.engine.apply(st, action);
    const bad = out.events.find((e) => e.type === 'rejected');
    if (bad) throw new Error('はじかれた: ' + action.type + ' / ' + bad.reason + '（phase=' + st.phase + '）');
    st = out.state;
    return out.events;
  };
  apply({ type: 'chooseMode', mode: o.mode || 'normal' });
  apply({ type: 'createBoxer', name: o.name || '試験体', style: o.style || 'boxerFighter' });
  apply({ type: 'next' });
  const wc = o.weightClass || Dopa.weight.selectable(st.boxer.fitClasses)[0];
  apply({ type: 'chooseWeightClass', weightClass: wc });
  apply({ type: 'chooseSeniors', ids: o.seniorIds || [] });
  const gym = o.gym && st.gymCandidates.some((c) => c.key === o.gym) ? o.gym : st.gymCandidates[0].key;
  apply({ type: 'chooseGym', gym });
  return st;
}

// 自動プレイ。どの画面でも必ず1つ操作を出して、引退まで進める
function autoPlay(options) {
  const o = options || {};
  let st = Dopa.engine.create({ seed: o.seed, mode: o.mode, saved: o.saved });
  const pick = Dopa.rng.create(Dopa.rng.toSeed(o.seed) ^ 0x5bf03635);
  const log = [];
  let guard = 0;
  while (st.phase !== 'result') {
    guard += 1;
    if (guard > 4000) throw new Error('終わらない（phase=' + st.phase + '）');
    const actions = Dopa.engine.actions(st);
    assert.ok(actions.length > 0, '出せる操作がない（phase=' + st.phase + '）');
    // back と quit はここでは使わない（通しプレイを前に進める）
    const usable = actions.filter((a) => a.type !== 'back' && a.type !== 'quit');
    assert.ok(usable.length > 0, '前に進める操作がない（phase=' + st.phase + '）');
    // モード選択では、頼まれたモードを選ぶ（actions の先頭は config の並びの先頭＝通常）
    const defaultAction = st.phase === 'mode' ? { type: 'chooseMode', mode: o.mode || 'normal' } : usable[0];
    const action = o.chooseAction ? o.chooseAction(st, usable, pick) || defaultAction : defaultAction;
    const out = Dopa.engine.apply(st, action);
    const bad = out.events.find((e) => e.type === 'rejected');
    assert.ok(!bad, 'actions が返した操作がはじかれた: ' + st.phase + ' / ' + action.type + ' / ' + (bad && bad.reason));
    log.push({ phase: st.phase, action: action.type, events: out.events.map((e) => e.type) });
    st = out.state;
  }
  return { state: st, log };
}

// ---------------------------------------------------------------------------
// create
// ---------------------------------------------------------------------------
test('create はモード選択の画面から始まり、JSON にできる素の値だけを持つ', () => {
  const st = Dopa.engine.create({ seed: 123 });
  assert.strictEqual(st.phase, 'mode');
  assert.strictEqual(st.version, config.version);
  assert.strictEqual(st.seed, 123);
  assert.strictEqual(typeof st.rng, 'number');
  assert.strictEqual(st.boxer, null);
  assert.strictEqual(st.career, null);
  assert.strictEqual(st.ending, null);
  // JSON にして戻しても同じ（関数・undefined・循環参照がない）
  const text = JSON.stringify(st);
  assert.deepStrictEqual(JSON.parse(text), plain(st));
});

test('create の mode を省くと通常モードになり、知らないモードも通常になる', () => {
  assert.strictEqual(Dopa.engine.create({ seed: 1 }).mode, 'normal');
  assert.strictEqual(Dopa.engine.create({ seed: 1, mode: 'nonsense' }).mode, 'normal');
  assert.strictEqual(Dopa.engine.create({ seed: 1, mode: 'veryEasy' }).mode, 'veryEasy');
});

// ---------------------------------------------------------------------------
// apply の約束
// ---------------------------------------------------------------------------
test('apply は渡された state を書き換えない（docs/api.md 3節）', () => {
  let st = setUp({ seed: 7 });
  const before = JSON.stringify(st);
  for (let i = 0; i < 5; i += 1) {
    const actions = Dopa.engine.actions(st).filter((a) => a.type !== 'back' && a.type !== 'quit');
    const snapshot = JSON.stringify(st);
    const out = Dopa.engine.apply(st, actions[0]);
    assert.strictEqual(JSON.stringify(st), snapshot, '渡した state が書き換えられた');
    assert.notStrictEqual(out.state, st, '同じオブジェクトを返している');
    st = out.state;
  }
  assert.notStrictEqual(JSON.stringify(st), before);
});

test('出せない操作は例外を投げず rejected を返す（docs/api.md 3節）', () => {
  const st = Dopa.engine.create({ seed: 1 });
  const cases = [
    { type: 'spin' },
    { type: 'finish' },
    { type: 'titleAction', choice: 'defend' },
    { type: 'chooseMode', mode: '存在しないモード' },
    { type: 'まったく知らない操作' },
    {},
  ];
  for (const action of cases) {
    const out = Dopa.engine.apply(st, action);
    assert.ok(
      out.events.some((e) => e.type === 'rejected'),
      JSON.stringify(action) + ' が rejected にならない'
    );
    assert.strictEqual(JSON.stringify(out.state.phase), JSON.stringify(st.phase), '画面が動いてしまった');
  }
  // 引数なしでも落ちない
  assert.ok(Dopa.engine.apply(st).events.some((e) => e.type === 'rejected'));
});

test('はじかれた操作は乱数を進めない', () => {
  const st = setUp({ seed: 5 });
  const out = Dopa.engine.apply(st, { type: 'titleAction', choice: 'defend' });
  assert.strictEqual(out.state.rng, st.rng);
});

test('同じシードと同じ操作の並びなら、同じ状態になる（docs/api.md 1節）', () => {
  const a = autoPlay({ seed: 2024 });
  const b = autoPlay({ seed: 2024 });
  assert.deepStrictEqual(plain(a.state), plain(b.state));
  assert.deepStrictEqual(plain(a.log), plain(b.log));
  const c = autoPlay({ seed: 2025 });
  assert.notDeepStrictEqual(plain(a.state.result), plain(c.state.result));
});

// ---------------------------------------------------------------------------
// 設定の段階と「戻る」
// ---------------------------------------------------------------------------
test('設定の段階は docs/api.md 4節の順に進む', () => {
  let st = Dopa.engine.create({ seed: 9 });
  const steps = [
    [{ type: 'chooseMode', mode: 'normal' }, 'create'],
    [{ type: 'createBoxer', name: 'あ', style: 'boxer' }, 'created'],
    [{ type: 'next' }, 'weightClass'],
  ];
  for (const [action, phase] of steps) {
    st = Dopa.engine.apply(st, action).state;
    assert.strictEqual(st.phase, phase);
  }
  st = Dopa.engine.apply(st, { type: 'chooseWeightClass', weightClass: Dopa.weight.selectable(st.boxer.fitClasses)[0] }).state;
  assert.strictEqual(st.phase, 'seniors');
  st = Dopa.engine.apply(st, { type: 'chooseSeniors', ids: [] }).state;
  assert.strictEqual(st.phase, 'gym');
  assert.strictEqual(st.gymCandidates.length, config.gymSelect.candidates);
  st = Dopa.engine.apply(st, { type: 'chooseGym', gym: st.gymCandidates[0].key }).state;
  assert.ok(st.phase === 'term' || st.phase === 'rankAnnounce', '1期目に入っていない: ' + st.phase);
  assert.ok(st.career, 'キャリアが始まっていない');
});

test('戻ると、最初に来たときと同じ状態になる（企画書「始めるまでの「戻る」」）', () => {
  let st = Dopa.engine.create({ seed: 11 });
  st = Dopa.engine.apply(st, { type: 'chooseMode', mode: 'normal' }).state;
  // 抽選の記録（reroll）は戻しても残すので、比べる対象から外す（企画書3節「前の結果には戻れない」、D-061・D-065）
  const atCreate = JSON.stringify(Object.assign({}, st, { rng: 0, setupHistory: [], reroll: 0 }));
  st = Dopa.engine.apply(st, { type: 'createBoxer', name: 'あ', style: 'boxer' }).state;
  assert.strictEqual(st.phase, 'created');
  const created = st;
  st = Dopa.engine.apply(st, { type: 'back' }).state;
  assert.strictEqual(st.phase, 'create');
  assert.strictEqual(JSON.stringify(Object.assign({}, st, { rng: 0, setupHistory: [], reroll: 0 })), atCreate);
  // 残るのは、1回目に引いた結果の記録だけ（引き直しの回数は 0 のまま）
  assert.strictEqual(st.reroll.used, 0);
  assert.strictEqual(st.reroll.last.id, created.boxer.id);
  assert.strictEqual(st.reroll.last.height, created.boxer.height);
});

test('いちばん最初の画面では戻れない', () => {
  const st = Dopa.engine.create({ seed: 1 });
  const out = Dopa.engine.apply(st, { type: 'back' });
  assert.ok(out.events.some((e) => e.type === 'rejected' && e.reason === 'noPrevious'));
});

test('1期目が始まったあとは戻れない（docs/api.md 5節）', () => {
  const st = setUp({ seed: 3 });
  const out = Dopa.engine.apply(st, { type: 'back' });
  assert.ok(out.events.some((e) => e.type === 'rejected' && e.reason === 'alreadyStarted'));
});

test('選べない階級、候補にないジム、知らない先輩ははじかれる', () => {
  let st = Dopa.engine.create({ seed: 13 });
  st = Dopa.engine.apply(st, { type: 'chooseMode', mode: 'normal' }).state;
  st = Dopa.engine.apply(st, { type: 'createBoxer', name: 'あ', style: 'boxer' }).state;
  st = Dopa.engine.apply(st, { type: 'next' }).state;
  const selectable = Dopa.weight.selectable(st.boxer.fitClasses);
  const bad = config.weightClasses.map((w) => w.key).find((k) => selectable.indexOf(k) < 0);
  assert.ok(
    Dopa.engine.apply(st, { type: 'chooseWeightClass', weightClass: bad }).events.some((e) => e.reason === 'notSelectableClass')
  );
  st = Dopa.engine.apply(st, { type: 'chooseWeightClass', weightClass: selectable[0] }).state;
  assert.ok(Dopa.engine.apply(st, { type: 'chooseSeniors', ids: ['いない人'] }).events.some((e) => e.reason === 'unknownSenior'));
  assert.ok(
    Dopa.engine.apply(st, { type: 'chooseSeniors', ids: ['a', 'b', 'c', 'd'] }).events.some((e) => e.reason === 'tooManySeniors')
  );
  st = Dopa.engine.apply(st, { type: 'chooseSeniors', ids: [] }).state;
  const notCandidate = config.gyms.map((g) => g.key).find((k) => !st.gymCandidates.some((c) => c.key === k));
  if (notCandidate) {
    assert.ok(Dopa.engine.apply(st, { type: 'chooseGym', gym: notCandidate }).events.some((e) => e.reason === 'notCandidateGym'));
  }
});

test('同じ先輩を2つの枠に選べない', () => {
  const saved = [
    {
      id: 's1',
      name: '先輩',
      style: 'boxer',
      weightClass: 'feather',
      total: 70,
      mode: 'normal',
      bestTitle: 'domestic',
      defenses: 1,
      ending: 'honorable',
      perks: [],
      record: { w: 1, l: 0, d: 0, ko: 0, fights: 1 },
    },
  ];
  let st = Dopa.engine.create({ seed: 17, saved });
  st = Dopa.engine.apply(st, { type: 'chooseMode', mode: 'normal' }).state;
  st = Dopa.engine.apply(st, { type: 'createBoxer', name: 'あ', style: 'boxer' }).state;
  st = Dopa.engine.apply(st, { type: 'next' }).state;
  st = Dopa.engine.apply(st, { type: 'chooseWeightClass', weightClass: Dopa.weight.selectable(st.boxer.fitClasses)[0] }).state;
  assert.ok(
    Dopa.engine.apply(st, { type: 'chooseSeniors', ids: ['s1', 's1'] }).events.some((e) => e.reason === 'duplicateSenior')
  );
  const ok = Dopa.engine.apply(st, { type: 'chooseSeniors', ids: ['s1'] }).state;
  assert.strictEqual(ok.seniors.length, 1);
  assert.ok(ok.seniorBonus > 0, '先輩のボーナスが付いていない');
});

// ---------------------------------------------------------------------------
// 1期＝1タップ
// ---------------------------------------------------------------------------
test('spin 1回で、練習 → 試合 → 怪我まで進んで期が1つ進む（docs/api.md 5節）', () => {
  let st = setUp({ seed: 21 });
  while (st.phase !== 'term') st = Dopa.engine.apply(st, { type: 'next' }).state;
  const term = st.term;
  const out = Dopa.engine.apply(st, { type: 'spin' });
  const types = out.events.map((e) => e.type);
  assert.strictEqual(out.state.term, term + 1, '期が1つだけ進んでいない');
  assert.strictEqual(out.state.spins, st.spins + 1);
  // リールは能力の数だけ回る
  assert.strictEqual(types.filter((t) => t === 'reelStopped').length, config.abilityKeys.length);
  assert.ok(types.indexOf('growthDetail') >= 0, '伸びの内訳がない');
  assert.ok(types.indexOf('fightStarted') >= 0 || types.indexOf('fightResult') >= 0, '試合のイベントがない');
});

test('reelStopped には演出に要る値がそろっている（docs/api.md 6節）', () => {
  let st = setUp({ seed: 23 });
  while (st.phase !== 'term') st = Dopa.engine.apply(st, { type: 'next' }).state;
  const events = Dopa.engine.apply(st, { type: 'spin' }).events.filter((e) => e.type === 'reelStopped');
  const keys = events.map((e) => e.ability);
  assert.deepStrictEqual(plain(keys), plain(config.abilityKeys));
  for (const e of events) {
    assert.ok(config.reel.tiers.some((t) => t.key === e.tier), '知らない役: ' + e.tier);
    assert.strictEqual(typeof e.growth, 'number');
    assert.strictEqual(typeof e.before, 'number');
    assert.strictEqual(typeof e.after, 'number');
    assert.ok(e.after >= e.before, '伸びが負になっている');
    assert.ok(e.metric && typeof e.metric.label === 'string', '計測がない');
    assert.strictEqual(typeof e.rankUp, 'boolean');
  }
});

// ---------------------------------------------------------------------------
// actions と view
// ---------------------------------------------------------------------------
test('actions が返す操作は、必ず受け付けられる', () => {
  for (let seed = 1; seed <= 12; seed += 1) {
    let st = Dopa.engine.create({ seed, mode: 'normal' });
    let guard = 0;
    while (st.phase !== 'result' && guard < 400) {
      guard += 1;
      for (const action of Dopa.engine.actions(st)) {
        const out = Dopa.engine.apply(st, action);
        const bad = out.events.find((e) => e.type === 'rejected');
        assert.ok(!bad, 'phase=' + st.phase + ' / ' + action.type + ' / ' + (bad && bad.reason));
      }
      const usable = Dopa.engine.actions(st).filter((a) => a.type !== 'back' && a.type !== 'quit');
      st = Dopa.engine.apply(st, usable[0]).state;
    }
  }
});

test('view は docs/api.md 7節の形を返す', () => {
  let st = setUp({ seed: 31 });
  while (st.phase !== 'term') st = Dopa.engine.apply(st, { type: 'next' }).state;
  const v = Dopa.engine.view(st);
  assert.strictEqual(v.phase, st.phase);
  assert.strictEqual(v.mode, st.mode);
  assert.strictEqual(v.version, config.version);
  assert.ok(v.boxer && typeof v.boxer.name === 'string');
  assert.strictEqual(v.abilities.length, config.abilityKeys.length);
  for (const a of v.abilities) {
    assert.ok(config.abilityKeys.indexOf(a.key) >= 0);
    assert.strictEqual(typeof a.label, 'string');
    assert.strictEqual(a.value, Math.floor(a.value), '画面の数値が切り捨てられていない');
    assert.strictEqual(a.rank, Dopa.util.rankOf(st.abilities[a.key]));
  }
  assert.ok(v.gym && v.gym.label && v.gym.name);
  assert.ok(v.career && v.career.record);
  assert.ok(v.progress && typeof v.progress.stage === 'string');
  assert.ok(v.zone && typeof v.zone.active === 'boolean');
  assert.strictEqual(v.result, null);
  // JSON にできる
  assert.deepStrictEqual(JSON.parse(JSON.stringify(v)), plain(v));
});

test('view は「ライン」という言葉と内部の点数を画面に出さない形にする（企画書 U9）', () => {
  let st = setUp({ seed: 33 });
  while (st.phase !== 'term') st = Dopa.engine.apply(st, { type: 'next' }).state;
  const v = Dopa.engine.view(st);
  const text = JSON.stringify(v);
  assert.ok(text.indexOf('ライン') < 0, 'view に「ライン」が入っている');
  // 王座までの距離は4段階のどれか（王者のときは「王者」）
  assert.ok(config.career.ranking.stages.concat(['王者']).indexOf(v.progress.stage) >= 0, v.progress.stage);
  assert.strictEqual(typeof v.progress.chance, 'number');
});

test('成長型は判明するまで view で null（docs/api.md 7節）', () => {
  let st = setUp({ seed: 35 });
  assert.strictEqual(Dopa.engine.view(st).boxer.growthType, null);
  // プロテストに合格すると判明する
  let guard = 0;
  while (st.phase !== 'result' && !st.boxer.growthTypeKnown && guard < 200) {
    guard += 1;
    const usable = Dopa.engine.actions(st).filter((a) => a.type !== 'back' && a.type !== 'quit');
    st = Dopa.engine.apply(st, usable[0]).state;
  }
  if (st.boxer.growthTypeKnown) {
    const v = Dopa.engine.view(st);
    assert.ok(config.growthTypes.some((g) => g.key === v.boxer.growthType), '成長型が出ていない');
    assert.strictEqual(typeof v.boxer.growthTypeLabel, 'string');
  }
});

test('モード選択の view.choices に、経験値の基礎の倍率（growthRate）と上限100が並ぶ（M1.6・T-170）', () => {
  const choices = Dopa.engine.view(Dopa.engine.create({ seed: 37 })).choices;
  assert.deepStrictEqual(plain(choices.map((c) => c.key)), plain(config.modes.map((m) => m.key)));
  for (const c of choices) {
    const m = config.modes.find((x) => x.key === c.key);
    assert.strictEqual(c.growthRate, m.growthRate, c.key + ': growthRate が config と違う');
    assert.strictEqual(c.abilityCap, config.abilityCap, c.key + ': 上限が100でない');
    assert.strictEqual(c.note, m.note);
  }
  assert.strictEqual(choices.find((c) => c.key === 'normal').growthRate, 1);
});

test('選択の画面では、view.choices に選べるものが並ぶ', () => {
  let st = Dopa.engine.create({ seed: 37 });
  assert.strictEqual(Dopa.engine.view(st).choices.length, config.modes.length);
  st = Dopa.engine.apply(st, { type: 'chooseMode', mode: 'normal' }).state;
  assert.strictEqual(Dopa.engine.view(st).choices.length, config.styles.length);
  st = Dopa.engine.apply(st, { type: 'createBoxer', name: 'あ', style: 'boxer' }).state;
  st = Dopa.engine.apply(st, { type: 'next' }).state;
  const classes = Dopa.engine.view(st).choices;
  assert.deepStrictEqual(plain(classes.map((c) => c.key)), plain(Dopa.weight.selectable(st.boxer.fitClasses)));
  assert.ok(classes.some((c) => c.fit), '適性階級の印がない');
  st = Dopa.engine.apply(st, { type: 'chooseWeightClass', weightClass: classes[0].key }).state;
  st = Dopa.engine.apply(st, { type: 'chooseSeniors', ids: [] }).state;
  const gyms = Dopa.engine.view(st).choices;
  assert.strictEqual(gyms.length, config.gymSelect.candidates);
  for (const g of gyms) {
    assert.ok(g.stars && typeof g.label === 'string' && typeof g.name === 'string');
    assert.strictEqual(typeof g.trainingRate, 'number');
    assert.strictEqual(typeof g.needsConfirm, 'boolean');
  }
});

// ---------------------------------------------------------------------------
// 引退と結果
// ---------------------------------------------------------------------------
test('自動プレイは作成から引退まで必ず終わり、引退の形が1つに決まる', () => {
  const endingKeys = config.career.endings.map((e) => e.key);
  for (let seed = 1; seed <= 40; seed += 1) {
    const { state } = autoPlay({ seed });
    assert.strictEqual(state.phase, 'result');
    assert.ok(endingKeys.indexOf(state.ending) >= 0, '知らない引退の形: ' + state.ending);
    assert.ok(state.result, '結果カードがない');
    assert.strictEqual(state.result.ending, state.ending);
  }
});

test('保存されるのはドクターストップ以外だけ（D-005）', () => {
  let doctorStop = 0;
  let saved = 0;
  for (let seed = 1; seed <= 120; seed += 1) {
    const { state } = autoPlay({ seed });
    const record = Dopa.save.toRecord(state);
    if (state.ending === 'doctorStop') {
      doctorStop += 1;
      assert.strictEqual(record, null, 'ドクターストップが保存された');
      assert.strictEqual(state.result.saved, false);
    } else {
      assert.ok(record, state.ending + ' が保存されない');
      assert.strictEqual(state.result.saved, true);
      saved += 1;
      // 保存した1件は、書き出して読み戻せる
      const out = Dopa.save.parse(Dopa.save.serialize([record]));
      assert.strictEqual(out.broken, 0, '保存したデータが読み戻せない');
      assert.strictEqual(out.records.length, 1);
    }
  }
  assert.ok(saved > 0 && doctorStop > 0, '両方の引退が1件も出ていない（seedを増やす）');
});

test('超接待モードではドクターストップで終わらない（D-006）', () => {
  for (let seed = 1; seed <= 60; seed += 1) {
    const { state } = autoPlay({ seed, mode: 'veryEasy' });
    assert.notStrictEqual(state.ending, 'doctorStop', 'seed=' + seed);
    assert.strictEqual(state.result.saved, true);
  }
});

test('引退まで通しても、能力・戦績・年齢の筋が通っている', () => {
  for (let seed = 1; seed <= 60; seed += 1) {
    const { state } = autoPlay({ seed, mode: seed % 3 === 0 ? 'easy' : 'normal' });
    const cap = Dopa.util.find(config.modes, state.mode).abilityCap;
    for (const key of config.abilityKeys) {
      const v = state.abilities[key];
      assert.ok(v >= 0 && v <= cap, key + ' が範囲外: ' + v + '（上限 ' + cap + '）');
    }
    const r = state.career.record;
    assert.strictEqual(r.w + r.l + r.d, r.fights, '勝＋敗＋分 が試合数に合わない');
    assert.ok(r.ko <= r.w, 'KO勝ちが勝ちより多い');
    assert.ok(state.career.bestStreak >= state.career.streak);
    const age = Dopa.career.ageOf(state.term);
    assert.ok(age >= config.career.startAge, '年齢が始まりより若い');
    assert.ok(age <= config.career.hardRetireAge, '年齢上限を越えた: ' + age);
    assert.ok(state.spins >= 1 && state.spins <= 120, 'スピン数がおかしい: ' + state.spins);
    assert.ok(state.career.refusals <= config.career.advice.maxRefusals);
    assert.ok(state.career.classChanges <= config.classShift.maxChanges);
    assert.ok(state.perks.length <= config.perks.max, '特殊能力が5つを超えた');
    assert.strictEqual(new Set(state.perks).size, state.perks.length, '特殊能力が重なった');
    // 王座を持ったまま終われるのは、勇退か、選べない引退（ドクターストップ・年齢上限）か、自分でやめた場合
    if (state.career.title) {
      assert.ok(
        ['honorable', 'doctorStop', 'ageLimit', 'quit'].indexOf(state.ending) >= 0,
        '王座を持ったまま想定外の形で引退した: ' + state.ending
      );
    }
  }
});

test('引退勧告は3回断るとジムを離れて終わる（D-016）', () => {
  // 勧告を必ず断る方針で回す
  const refuse = (st) => {
    if (st.phase === 'advice') return { type: 'answer', yes: false };
    return null; // null を返すと既定の操作を使う
  };
  let gymLeft = 0;
  for (let seed = 1; seed <= 80; seed += 1) {
    const { state } = autoPlay({ seed, chooseAction: refuse });
    // 王者への勧告（30歳超。ユーザーの決定 2026-12-08）は断ってもジムを離れないので、
    // 王座を持ったまま年を重ねた選手は上限を超えて断ることがある
    if (state.career.bestTitle === 'none') {
      assert.ok(state.career.refusals <= config.career.advice.maxRefusals);
    }
    if (state.ending === 'gymLeft') {
      gymLeft += 1;
      // 王者として断った分も積まれるので、ちょうど3回とは限らない
      assert.ok(
        state.career.refusals >= config.career.advice.maxRefusals,
        '上限に届く前にジムを離れた: ' + state.career.refusals
      );
    }
  }
  assert.ok(gymLeft > 0, '3回断ってジムを離れる引退が1件も出ない');
});

test('王座を保持している間に出る勧告は、年齢を理由にした王者への勧告だけ（ユーザーの決定、2026-12-08）', () => {
  // 成績が落ちたという理由のふつうの勧告は、王座を保持している間は出ない（企画書「引退」）。
  // 30歳を過ぎた王者にだけ、年齢と体のための勧告が出る。受ければ勇退（花道）
  const cadv = config.career.championAdvice;
  let championAdvice = 0;
  for (let seed = 1; seed <= 60; seed += 1) {
    let st = Dopa.engine.create({ seed, mode: 'veryEasy' });
    st = Dopa.engine.apply(st, { type: 'chooseMode', mode: 'veryEasy' }).state;
    const offset = config.modes.find((m) => m.key === 'veryEasy').adviceAgeOffset;
    let guard = 0;
    while (st.phase !== 'result' && guard < 500) {
      guard += 1;
      if (st.phase === 'advice' && st.career.title) {
        const entry = st.queue[0];
        assert.ok(entry && entry.data && entry.data.champion, '王座を持っているのに、ふつうの勧告が出た');
        assert.ok(
          Dopa.career.ageOf(st.term) >= cadv.age + offset,
          '30歳（＋モードの差）より前に王者へ勧告が出た: ' + Dopa.career.ageOf(st.term)
        );
        championAdvice += 1;
      }
      const usable = Dopa.engine.actions(st).filter((a) => a.type !== 'back' && a.type !== 'quit');
      st = Dopa.engine.apply(st, usable[0]).state;
    }
  }
  assert.ok(championAdvice > 0, '王者への勧告が1件も出ない');
});

test('王者への勧告を受けると「勇退」になり、断ってもジムを離れない（ユーザーの決定、2026-12-08）', () => {
  let accepted = 0;
  let refused = 0;
  for (let seed = 1; seed <= 80; seed += 1) {
    for (const yes of [true, false]) {
      let st = Dopa.engine.create({ seed, mode: 'veryEasy' });
      st = Dopa.engine.apply(st, { type: 'chooseMode', mode: 'veryEasy' }).state;
      let guard = 0;
      let answered = false;
      while (st.phase !== 'result' && guard < 500) {
        guard += 1;
        const championAdvice = st.phase === 'advice' && st.queue[0] && st.queue[0].data && st.queue[0].data.champion;
        if (championAdvice) {
          st = Dopa.engine.apply(st, { type: 'answer', yes }).state;
          answered = true;
          if (yes) {
            assert.strictEqual(st.ending, 'honorable', '受けたのに勇退にならない: ' + st.ending);
            assert.ok(Dopa.save.toRecord(st), '勇退が保存されない');
            accepted += 1;
            break;
          }
          refused += 1;
          continue;
        }
        const usable = Dopa.engine.actions(st).filter((a) => a.type !== 'back' && a.type !== 'quit');
        st = Dopa.engine.apply(st, usable[0]).state;
      }
      if (!yes && answered) assert.notStrictEqual(st.ending, 'gymLeft', '王者が断ってジムを離れた');
    }
  }
  assert.ok(accepted > 0, '王者への勧告を受けた周回が1件もない');
  assert.ok(refused > 0, '王者への勧告を断った周回が1件もない');
});

test('勇退は、王座を獲っていて条件を満たすときだけ選べる（D-015）', () => {
  const cfg = config.career.honorableRetire;
  for (let seed = 1; seed <= 40; seed += 1) {
    let st = Dopa.engine.create({ seed, mode: 'veryEasy' });
    st = Dopa.engine.apply(st, { type: 'chooseMode', mode: 'veryEasy' }).state;
    let guard = 0;
    while (st.phase !== 'result' && guard < 500) {
      guard += 1;
      if (st.phase === 'titleChoice') {
        const canRetire = Dopa.engine.actions(st).some((a) => a.type === 'titleAction' && a.choice === 'retire');
        const age = Dopa.career.ageOf(st.term);
        const expected = !!st.career.title && (age >= cfg.minAge || st.career.defenses >= cfg.minDefenses);
        assert.strictEqual(canRetire, expected, '勇退できる条件が合わない（' + age + '歳 / 防衛' + st.career.defenses + '）');
        if (!canRetire) {
          assert.ok(
            Dopa.engine.apply(st, { type: 'titleAction', choice: 'retire' }).events.some((e) => e.reason === 'cannotHonorablyRetire')
          );
        }
      }
      const usable = Dopa.engine.actions(st).filter((a) => a.type !== 'back' && a.type !== 'quit');
      st = Dopa.engine.apply(st, usable[0]).state;
    }
  }
});

test('自分でやめられるのは、ランカー以降か負けた期の終わり（企画書「引退」）', () => {
  let quitSeen = 0;
  for (let seed = 1; seed <= 30; seed += 1) {
    let st = Dopa.engine.create({ seed });
    let guard = 0;
    while (st.phase !== 'result' && guard < 500) {
      guard += 1;
      if (st.phase === 'term') {
        const canQuit = Dopa.engine.actions(st).some((a) => a.type === 'quit');
        assert.strictEqual(canQuit, Dopa.career.canQuit(st));
        if (!canQuit) {
          assert.ok(Dopa.engine.apply(st, { type: 'quit' }).events.some((e) => e.reason === 'cannotQuit'));
        } else {
          quitSeen += 1;
          const out = Dopa.engine.apply(st, { type: 'quit' });
          assert.strictEqual(out.state.ending, 'quit');
          assert.strictEqual(out.state.phase, 'result');
        }
      }
      const usable = Dopa.engine.actions(st).filter((a) => a.type !== 'back' && a.type !== 'quit');
      st = Dopa.engine.apply(st, usable[0]).state;
    }
  }
  assert.ok(quitSeen > 0, '自分でやめられる場面が1度もない');
});

test('結果カードには、経歴・称号・引退の形がそろっている', () => {
  const { state } = autoPlay({ seed: 2026, mode: 'veryEasy' });
  const r = state.result;
  assert.strictEqual(typeof r.name, 'string');
  assert.strictEqual(r.abilities.length, config.abilityKeys.length);
  assert.ok(Array.isArray(r.titles) && r.titles.length <= config.result.maxTitles);
  for (const t of r.titles) assert.ok(config.result.titles.some((x) => x.key === t.key), '知らない称号: ' + t.key);
  assert.ok(config.career.endings.some((e) => e.key === r.ending));
  assert.strictEqual(typeof r.endingLabel, 'string');
  assert.ok(Array.isArray(r.fights));
  assert.ok(Array.isArray(r.classHistory) && r.classHistory.length >= 1);
  assert.ok(config.ranks.some((x) => x.rank === r.seniorRank));
  assert.deepStrictEqual(JSON.parse(JSON.stringify(r)), plain(r));
});

test('王座を獲った選手は、称号と最高位が記録に残る', () => {
  let found = false;
  for (let seed = 1; seed <= 60 && !found; seed += 1) {
    const { state } = autoPlay({ seed, mode: 'veryEasy' });
    if (!['domestic', 'pacific', 'world'].includes(state.career.bestTitle)) continue;
    found = true;
    const r = state.result;
    assert.ok(r.titles.some((t) => /Champion$/.test(t.key)), '王者の称号がない: ' + JSON.stringify(r.titles));
    assert.ok(r.titleClasses.length >= 1, '王座を獲った階級が残っていない');
    assert.ok(r.defenses >= 0);
    assert.strictEqual(typeof r.bestTitleLabel, 'string');
  }
  assert.ok(found, '超接待でも王座を獲る周回が出ない');
});
