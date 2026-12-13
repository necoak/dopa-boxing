'use strict';
// T-221：M2 の宿題（1）。画面に出す言い方を config に（docs/api.md 7節 L1〜L14）、
// view・イベント・記録の足りない値（L15〜L19、6節「M2 の宿題で足したもの（イベント）」、8節）。
// どれも足すだけ。乱数を引かず、いまある項目の値を変えない（HEAD との突き合わせは qa が行う）。

const test = require('node:test');
const assert = require('node:assert');
const { loadEngine } = require('../helpers/engine.js');

const Dopa = loadEngine();
// vm の中の配列は別の realm なので、比べるときはこちら側に写す（tests/helpers/engine.js の loadConfig と同じ考え方）
const config = structuredClone(Dopa.config);
const plain = (value) => structuredClone(value);
const MODES = ['normal', 'easy', 'veryEasy'];
const CREATED_AT = '2026-12-13T09:30:00.000Z';

// 通しプレイ。1歩ごとに { before, action, events, after } を残す
function play(seed, options) {
  const o = options || {};
  const D = o.engine || Dopa;
  const cfg = D.config;
  const mode = o.mode || MODES[seed % MODES.length];
  let st = D.engine.create({ seed, mode, saved: o.saved || [] });
  const steps = [];
  let guard = 0;
  let changed = false;
  while (st.phase !== 'result') {
    guard += 1;
    if (guard > 5000) throw new Error('終わらない（seed=' + seed + '）');
    const acts = D.engine.actions(st).filter((a) => a.type !== 'back' && a.type !== 'quit');
    let action = acts[0];
    if (st.phase === 'mode') action = { type: 'chooseMode', mode };
    else if (st.phase === 'create') action = { type: 'createBoxer', name: '試験体', style: cfg.styles[seed % cfg.styles.length].key };
    else if (st.phase === 'seniors' && o.seniorIds) action = { type: 'chooseSeniors', ids: o.seniorIds };
    else if (st.phase === 'gym') action = acts[seed % acts.length];
    else if (st.phase === 'advice') action = { type: 'answer', yes: seed % 3 === 0 };
    else if (st.phase === 'transfer') action = { type: 'answer', yes: seed % 2 === 1 };
    else if (st.phase === 'proTest' && acts.length > 1) action = { type: 'answer', yes: true };
    else if (st.phase === 'titleChoice') action = acts[(seed + guard) % acts.length];
    else if (st.phase === 'classChange' && !changed) {
      const other = acts.find((a) => a.type === 'chooseWeightClass' && a.weightClass !== st.boxer.weightClass);
      if (other) {
        action = other;
        changed = true;
      }
    }
    const out = D.engine.apply(st, action);
    const bad = out.events.find((e) => e.type === 'rejected');
    if (bad) throw new Error('はじかれた: ' + action.type + ' / ' + bad.reason + '（phase=' + st.phase + '）');
    steps.push({ before: st, action, events: out.events, after: out.state });
    st = out.state;
  }
  return { state: st, steps };
}

const PLAYS = Array.from({ length: 150 }, (_, i) => play(i + 1));
const allSteps = () => PLAYS.flatMap((p) => p.steps);
const allEvents = () => allSteps().flatMap((s) => s.events);

// ===========================================================================
// L1〜L14：config の言い方（docs/api.md 7節の表と1文字も違えない）
// ===========================================================================
test('T-221 L1〜L14：config に足した言い方が docs/api.md 7節の表のとおり', () => {
  assert.deepStrictEqual(plain(config.career.bestTitleLabels), { none: 'ランカーに届かず', ranked: '国内ランカー' }); // L1
  assert.deepStrictEqual(
    ['ace', 'second', 'buried'].map((k) => config.gymRank[k].label),
    ['エース', '二番手', '埋もれ']
  ); // L2
  const L = config.labels;
  assert.deepStrictEqual(plain(L.condition), { hand: '拳の不調', retake: '受け直し', classChange: '階級変更', transfer: '移籍' }); // L3
  assert.deepStrictEqual(plain(L.growthParts), {
    growthType: '成長型',
    gym: 'ジムと序列',
    seniors: '先輩',
    mode: 'モード',
    injury: '怪我',
    classChange: '階級変更',
    transfer: '移籍',
    age: '年齢',
    trust: '信頼',
  }); // L4
  assert.deepStrictEqual(plain(L.growthPartOrder), ['growthType', 'gym', 'seniors', 'mode', 'injury', 'classChange', 'transfer', 'age', 'trust']);
  const nomad = config.gyms.find((g) => g.key === 'nomad');
  assert.deepStrictEqual(
    nomad.lottery.map((r) => [r.key, r.short]),
    [['jackpot', '大当たり'], ['normal', 'ふつう'], ['miss', '外れ']]
  ); // L5
  assert.deepStrictEqual(plain(L.noFightReason), {
    buried: '埋もれで組まれず',
    injury: '怪我で休養',
    hand: '拳の不調で休養',
    retake: 'プロテストの受け直し',
  }); // L6
  assert.deepStrictEqual(plain(L.licenses), { testExempt: 'プロテスト免除', classB: 'B級から始められる', classA: 'A級から始められる' }); // L7
  assert.strictEqual(L.defenseOpponent, '指名挑戦者'); // L8
  assert.deepStrictEqual(plain(L.milestones), {
    highschoolEnd: '高校卒業',
    proTestPass: 'プロテスト合格',
    classB: 'B級昇格',
    classA: 'A級昇格',
    ranked: 'ランカー入り',
    titleWin: '王座獲得',
  }); // L9
  assert.deepStrictEqual(
    config.growthTypes.map((g) => [g.key, g.note]),
    [
      ['early', '高校で伸び、A級から伸びが落ちる型'],
      ['normal', 'C級・B級でいちばん伸びる型'],
      ['late', 'A級とランカーで巻き返す型'],
    ]
  ); // L10
  assert.deepStrictEqual(plain(L.growthStages), [
    { key: 'highschool', label: '高校' },
    { key: 'cb', label: 'C級・B級' },
    { key: 'a', label: 'A級' },
    { key: 'ranked', label: 'ランカー' },
  ]);
  assert.strictEqual(L.twoNationalWins, '全国優勝2回'); // L11
  assert.deepStrictEqual(plain(L.transferAt), { proDebut: 'プロ転向', classA: 'A級昇格' }); // L12
  assert.deepStrictEqual(plain(L.injury), {
    lead: '次の期に響く怪我をしました',
    recovery: '回復力を上げるほど、怪我をしにくくなります',
    stopNote: '選手の体を守るための判断です',
  }); // L13
  assert.deepStrictEqual(
    config.career.advice.conditions.map((c) => [c.key, c.text]),
    [
      ['losingStreak', '負けが込み、級の中で遅れを取っている'],
      ['noWin', '勝ちから遠ざかっている'],
      ['oldNoTitle', '王座に届かないまま、年齢を重ねた'],
      ['declined', '体の衰えで、力が落ちてきた'],
    ]
  ); // L14
  assert.deepStrictEqual(plain(L.advice), {
    hopeless: 'もう挑戦の声はかからない',
    championStays: 'ジムは離れない',
    leavesNext: '次に断ると、ジムを離れて引退になります',
  });
  assert.strictEqual(L.unranked, '圏外'); // L16
});

test('T-221 L1〜L14：言い方の key は、エンジンが使う key とそろう', () => {
  assert.deepStrictEqual(Object.keys(config.labels.milestones), config.perks.milestones.slice());
  assert.deepStrictEqual(config.labels.growthStages.map((s) => s.key), Object.keys(config.growthTypes[0].byStage));
  assert.deepStrictEqual(Object.keys(config.labels.transferAt), config.gymTransfer.offerAt.slice());
  assert.strictEqual(config.labels.licenses[config.amateur.twoNationalWinsLicense], 'A級から始められる');
  const licenses = config.amateur.stages.map((s) => s.license).filter(Boolean);
  for (const l of licenses) assert.ok(config.labels.licenses[l], l);
  // 伸びの内訳の key は growthDetail の parts（total を除く）と同じ集まり
  const detail = allEvents().find((e) => e.type === 'growthDetail');
  assert.deepStrictEqual(
    Object.keys(detail.parts).filter((k) => k !== 'total').sort(),
    config.labels.growthPartOrder.slice().sort()
  );
});

test('T-221 L1：エンジンの最高位の言い方と A級の次の目標は config から読む（直書きしない）', () => {
  const D = loadEngine();
  D.config.career.bestTitleLabels.none = '試しの言い方N';
  D.config.career.bestTitleLabels.ranked = '試しの言い方R';
  assert.strictEqual(D.career.bestTitleLabel('none'), '試しの言い方N');
  assert.strictEqual(D.career.bestTitleLabel('ranked'), '試しの言い方R');
  assert.strictEqual(D.career.bestTitleLabel('world'), '世界王座');
  let sawResult = false;
  let sawGoal = false;
  for (let seed = 1; seed <= 40 && !(sawResult && sawGoal); seed += 1) {
    const p = play(seed, { engine: D });
    const r = p.state.result;
    if (r.bestTitle === 'none' || r.bestTitle === 'ranked') {
      assert.strictEqual(r.bestTitleLabel, r.bestTitle === 'none' ? '試しの言い方N' : '試しの言い方R');
      sawResult = true;
    }
    for (const s of p.steps) {
      const v = D.engine.view(s.before);
      if (v.career && v.career.classKey === 'a' && !v.career.ranked && !v.career.title) {
        assert.strictEqual(v.progress.nextGoal, '試しの言い方R');
        sawGoal = true;
      }
    }
  }
  assert.ok(sawResult && sawGoal, '確かめる場面がなかった');
  // もとの config の言い方は、HEAD の直書きと同じ
  assert.strictEqual(Dopa.career.bestTitleLabel('ranked'), '国内ランカー');
  assert.strictEqual(Dopa.career.bestTitleLabel('none'), 'ランカーに届かず');
});

// ===========================================================================
// L5・L6・L19（イベント）
// ===========================================================================
test('T-221 L5：gymLottery と view.gym.lottery に short が入る', () => {
  const nomad = config.gyms.find((g) => g.key === 'nomad');
  let seen = 0;
  for (const s of allSteps()) {
    for (const e of s.events.filter((x) => x.type === 'gymLottery')) {
      const row = nomad.lottery.find((r) => r.key === e.key);
      assert.strictEqual(e.short, row.short);
      seen += 1;
    }
    const v = Dopa.engine.view(s.after);
    if (v.gym && v.gym.lottery) assert.strictEqual(v.gym.lottery.short, nomad.lottery.find((r) => r.key === v.gym.lottery.key).short);
  }
  assert.ok(seen > 0, '出稽古ジムの期がなかった');
});

test('T-221 L6：試合のない期の fightResult に reasonLabel が入り、ほかの fightResult には入らない', () => {
  const reasons = {};
  for (const e of allEvents().filter((x) => x.type === 'fightResult')) {
    if (e.result === 'noFight') {
      assert.strictEqual(e.reasonLabel, config.labels.noFightReason[e.reason], e.reason);
      reasons[e.reason] = true;
    } else {
      assert.strictEqual(e.reasonLabel, undefined);
    }
  }
  assert.ok(Object.keys(reasons).length >= 2, '試合のない期の理由が少ない: ' + Object.keys(reasons));
});

test('T-221 L19：titleLost に rankAfter（王座を失ったあとの順位）。防衛戦の fightResult.rankAfter はそのまま', () => {
  let seen = 0;
  for (const s of allSteps()) {
    const lost = s.events.find((e) => e.type === 'titleLost');
    if (!lost) continue;
    seen += 1;
    assert.strictEqual(lost.rankAfter, config.career.ranking.top);
    assert.strictEqual(lost.rankAfter, s.after.career.rankPos);
    // 防衛戦の fightResult.rankAfter は王座を失う前の値のまま（D-090 (1)。いまある項目の値を変えない）
    const fr = s.events.find((e) => e.type === 'fightResult');
    assert.strictEqual(typeof fr.rankAfter, 'number');
  }
  assert.ok(seen > 0, '防衛戦に負けた場面がなかった');
});

// ===========================================================================
// L15：view.condition の label、局面 injury の view.current.at
// ===========================================================================
test('T-221 L15：view.condition の全要素に label（L3 の言い方。injury は軽傷・中傷）', () => {
  const seen = {};
  for (const s of allSteps()) {
    for (const c of Dopa.engine.view(s.before).condition) {
      seen[c.key] = true;
      if (c.key === 'injury') assert.strictEqual(c.label, config.injury.severity.find((x) => x.key === c.severity).label);
      else assert.strictEqual(c.label, config.labels.condition[c.key], c.key);
    }
  }
  for (const key of ['injury', 'classChange', 'transfer']) assert.ok(seen[key], key + ' が出なかった');
});

test('T-221 L15：局面 injury の view.current.at は、その怪我のイベントの at と同じ', () => {
  let seen = 0;
  for (const p of PLAYS) {
    let pendingAts = [];
    for (const s of p.steps) {
      if (s.before.phase === 'injury') {
        const v = Dopa.engine.view(s.before);
        assert.ok(v.current.at === 'fight' || v.current.at === 'training');
        assert.strictEqual(v.current.at, pendingAts.shift());
        seen += 1;
      }
      for (const e of s.events) if (e.type === 'injury' && e.severity === 'mid') pendingAts.push(e.at);
    }
  }
  assert.ok(seen > 0, '局面 injury がなかった');
});

// ===========================================================================
// L16：view.result.proTest と rankHistory の label
// ===========================================================================
test('T-221 L16：view.result.proTest（合格・免除・高校で引退）', () => {
  const kinds = {};
  for (const p of PLAYS) {
    const r = Dopa.engine.view(p.state).result;
    const tests = p.steps.flatMap((s) => s.events).filter((e) => e.type === 'proTestResult');
    if (!tests.length) {
      assert.strictEqual(r.proTest, null, '高校のうちに引退した選手は null');
      kinds.none = true;
      continue;
    }
    const last = tests[tests.length - 1];
    const need = config.modes.find((m) => m.key === p.state.mode).proTestTotal;
    if (last.exempt) {
      assert.deepStrictEqual(plain(r.proTest), { taken: 0, passed: true, exempt: true, total: null, need });
      kinds.exempt = true;
    } else {
      assert.deepStrictEqual(plain(r.proTest), { taken: tests.length, passed: last.passed, exempt: false, total: last.total, need });
      if (last.passed) kinds.pass = true;
    }
  }
  assert.ok(kinds.pass && kinds.exempt && kinds.none, '場合がそろわない: ' + Object.keys(kinds));
});

test('T-221 L16：3回不合格の proTest は taken 3・passed false（合格の総合を上げた試しのエンジン）', () => {
  const D = loadEngine();
  for (const m of D.config.modes) m.proTestTotal = 999;
  for (const s of D.config.amateur.stages) s.license = null; // 免除を出さない
  D.config.amateur.twoNationalWinsLicense = null;
  const p = play(3, { engine: D, mode: 'normal' });
  assert.strictEqual(p.state.ending, 'proTestFailed');
  const r = D.engine.view(p.state).result;
  const tests = p.steps.flatMap((s) => s.events).filter((e) => e.type === 'proTestResult');
  assert.strictEqual(tests.length, D.config.career.proTest.maxAttempts);
  assert.deepStrictEqual(plain(r.proTest), {
    taken: D.config.career.proTest.maxAttempts,
    passed: false,
    exempt: false,
    total: tests[tests.length - 1].total,
    need: 999,
  });
  assert.deepStrictEqual(plain(D.save.toRecord(p.state).proTest), plain(r.proTest));
});

test('T-221 L16：rankHistory の各期に label（view.boxer.label と同じ言い方）', () => {
  let checked = 0;
  for (const p of PLAYS) {
    // その期を回す画面（局面 term）の view.boxer.label を控える（期の数 → 呼び方）。
    // 高校の最後の期のあとのプロテストの知らせでは、まだ高校の言い方（「高4春」）が出るので、局面 term だけを見る
    const labelOf = {};
    for (const s of p.steps) {
      if (s.before.phase !== 'term') continue;
      const v = Dopa.engine.view(s.before);
      labelOf[v.boxer.term] = v.boxer.label;
    }
    const hist = p.state.result.rankHistory;
    assert.strictEqual(hist.length, p.state.career.rankHistory.length);
    hist.forEach((h, i) => {
      assert.deepStrictEqual(Object.keys(h).sort(), ['label', 'pos', 'term', 'title']);
      const raw = p.state.career.rankHistory[i];
      assert.deepStrictEqual([h.term, h.pos, h.title], [raw.term, raw.pos, raw.title]);
      if (labelOf[h.term] !== undefined) {
        assert.strictEqual(h.label, labelOf[h.term], 'term ' + h.term);
        checked += 1;
      }
    });
  }
  assert.ok(checked > 100, '確かめた期が少ない: ' + checked);
});

// ===========================================================================
// L17：bestTitleWeightClass(Label)
// ===========================================================================
test('T-221 L17：最高位の王座を獲った階級（王座を獲った選手と獲っていない選手）', () => {
  const order = config.career.titles.map((t) => t.key);
  let champs = 0;
  let others = 0;
  for (const p of PLAYS) {
    const r = Dopa.engine.view(p.state).result;
    const rec = Dopa.save.toRecord(p.state);
    if (order.indexOf(r.bestTitle) >= 0) {
      // 最高位の王座を最初に獲った titleWon の階級
      const won = p.steps.flatMap((s) => s.events).find((e) => e.type === 'titleWon' && e.title === r.bestTitle);
      assert.strictEqual(r.bestTitleWeightClass, won.weightClass);
      assert.strictEqual(r.bestTitleWeightClassLabel, config.weightClasses.find((w) => w.key === won.weightClass).label);
      if (rec) assert.strictEqual(rec.bestTitleWeightClass, won.weightClass);
      champs += 1;
    } else {
      assert.strictEqual(r.bestTitleWeightClass, null);
      assert.strictEqual(r.bestTitleWeightClassLabel, null);
      if (rec) assert.strictEqual(rec.bestTitleWeightClass, null);
      others += 1;
    }
  }
  assert.ok(champs > 0 && others > 0, '王者 ' + champs + ' / そのほか ' + others);
});

// ===========================================================================
// 8節：toRecord に足した項目と isValid
// ===========================================================================
test('T-221 8節：toRecord に bestTitleWeightClass・proTest。ない古い記録も isValid が通す', () => {
  const recs = PLAYS.map((p) => Dopa.save.toRecord(p.state)).filter(Boolean);
  assert.ok(recs.length > 100);
  for (const r of recs) {
    assert.ok('bestTitleWeightClass' in r && 'proTest' in r);
    assert.strictEqual(Dopa.save.isValid(r), true);
    const old = plain(r);
    delete old.bestTitleWeightClass;
    delete old.proTest;
    assert.strictEqual(Dopa.save.isValid(old), true);
    assert.ok(Dopa.save.serialize([r]).length <= 4000);
  }
  const back = Dopa.save.parse(Dopa.save.serialize(recs));
  assert.strictEqual(back.broken, 0);
});

// ===========================================================================
// L18：局面 seniors の view.choices
// ===========================================================================
function poolOf(n) {
  const out = [];
  for (const p of PLAYS) {
    const r = plain(Dopa.save.toRecord(p.state));
    if (!r) continue;
    r.id = 'senior-' + out.length; // 200人そろえるため id を付け直す
    r.createdAt = out.length % 5 === 0 ? undefined : CREATED_AT;
    if (r.createdAt === undefined) delete r.createdAt;
    out.push(r);
  }
  let i = 0;
  while (out.length < n) {
    const r = plain(out[i % out.length]);
    r.id = 'senior-' + out.length;
    out.push(r);
    i += 1;
  }
  return out.slice(0, n);
}

function toSeniors(D, saved, seed) {
  let st = D.engine.create({ seed, mode: 'normal', saved });
  const ap = (a) => {
    const out = D.engine.apply(st, a);
    const bad = out.events.find((e) => e.type === 'rejected');
    if (bad) throw new Error('はじかれた: ' + a.type + ' / ' + bad.reason);
    st = out.state;
    return out;
  };
  ap({ type: 'chooseMode', mode: 'normal' });
  ap({ type: 'createBoxer', name: '試験体', style: D.config.styles[0].key });
  ap({ type: 'next' });
  ap(D.engine.actions(st)[0]);
  assert.strictEqual(st.phase, 'seniors');
  return { get: () => st, ap };
}

test('T-221 L18：局面 seniors の view.choices に record・createdAt・bestTitleLabel・bestTitleWeightClass(Label)・perksDetail', () => {
  const saved = poolOf(40);
  // 古い記録（足した項目がない）も混ぜる
  delete saved[1].bestTitleWeightClass;
  delete saved[1].proTest;
  const run = toSeniors(Dopa, saved, 11);
  const v = Dopa.engine.view(run.get());
  assert.strictEqual(v.choices.length, saved.length);
  v.choices.forEach((c, i) => {
    const s = saved[i];
    assert.strictEqual(c.id, s.id);
    assert.deepStrictEqual(plain(c.record), { w: s.record.w, l: s.record.l, d: s.record.d, ko: s.record.ko });
    assert.strictEqual(c.createdAt, s.createdAt === undefined ? null : s.createdAt);
    assert.strictEqual(c.bestTitleLabel, Dopa.career.bestTitleLabel(s.bestTitle));
    const wc = s.bestTitleWeightClass || null;
    assert.strictEqual(c.bestTitleWeightClass, wc);
    assert.strictEqual(c.bestTitleWeightClassLabel, wc ? config.weightClasses.find((w) => w.key === wc).label : null);
    assert.deepStrictEqual(
      plain(c.perksDetail),
      (s.perks || []).map((key) => {
        const def = Dopa.perk.get(key);
        return { key, label: def.label, note: def.note || '', kind: Dopa.perk.kindOf(key) };
      })
    );
  });
  assert.ok(v.choices.some((c) => c.createdAt === null) && v.choices.some((c) => c.createdAt === CREATED_AT));
  assert.ok(v.choices.some((c) => c.bestTitleWeightClass !== null), '王座を獲った先輩がいない');
  assert.ok(v.choices.some((c) => c.perksDetail.length > 0), '特殊能力のある先輩がいない');
  // 連れていった先輩の写し（state.seniors）には足さない
  run.ap({ type: 'chooseSeniors', ids: [saved[0].id] });
  assert.strictEqual(run.get().seniors[0].perksDetail, undefined);
  assert.strictEqual(run.get().seniors[0].record, undefined);
});

// ===========================================================================
// L19：setupHistory の写しに savedList を持たない
// ===========================================================================
test('T-221 L19：200人を渡して局面 gym まで進めた state が、200人の serialize の1.2倍以下', () => {
  const saved = poolOf(config.storage.maxBoxers);
  const run = toSeniors(Dopa, saved, 7);
  run.ap({ type: 'chooseSeniors', ids: saved.slice(0, 3).map((s) => s.id) });
  const st = run.get();
  assert.strictEqual(st.phase, 'gym');
  const size = JSON.stringify(st).length;
  const limit = Dopa.save.serialize(saved).length * 1.2;
  assert.ok(size <= limit, 'state ' + size + ' 文字 > ' + limit);
  for (const snap of st.setupHistory) assert.strictEqual(snap.savedList, null);
  console.log('[T-221 setupHistory] gym の state ' + size + ' 文字 / 200人の serialize ' + Dopa.save.serialize(saved).length + ' 文字');
});

test('T-221 L19：gym → back → seniors で view.choices が200人のまま。選び直した結果は戻らずに進めたときと同じ', () => {
  const saved = poolOf(config.storage.maxBoxers);
  const ids = saved.slice(2, 5).map((s) => s.id);
  const a = toSeniors(Dopa, saved, 21);
  const choicesBefore = plain(Dopa.engine.view(a.get()).choices);
  const stSeniors = plain(a.get());
  a.ap({ type: 'chooseSeniors', ids });
  const stGym = plain(a.get());
  const back = a.ap({ type: 'back' });
  assert.deepStrictEqual(plain(back.events), []);
  assert.strictEqual(a.get().phase, 'seniors');
  const choicesAfter = plain(Dopa.engine.view(a.get()).choices);
  assert.strictEqual(choicesAfter.length, config.storage.maxBoxers);
  assert.deepStrictEqual(choicesAfter, choicesBefore);
  // 乱数の位置（rng）は戻しても進んだまま（HEAD と同じ。apply が最後に rng を書く）。それ以外は seniors にいたときと同じ
  const noRng = (st) => Object.assign(plain(st), { rng: null, gymCandidates: null });
  assert.deepStrictEqual(noRng(a.get()), noRng(stSeniors), '戻った state が、seniors にいたときと同じ');
  a.ap({ type: 'chooseSeniors', ids });
  const again = plain(a.get());
  assert.strictEqual(again.phase, 'gym');
  assert.deepStrictEqual(again.seniors, stGym.seniors, '選び直した先輩が、戻らずに進めたときと同じ');
  assert.strictEqual(again.seniorBonus, stGym.seniorBonus);
  assert.strictEqual(again.setupHistory.length, stGym.setupHistory.length);
  // 1期目が始まると savedList は空（戻れないので読まない）。連れた先輩は state.seniors に残る
  a.ap({ type: 'chooseGym', gym: a.get().gymCandidates[0].key });
  assert.deepStrictEqual(plain(a.get().savedList), []);
  assert.deepStrictEqual(plain(a.get().setupHistory), []);
  assert.deepStrictEqual(plain(a.get().seniors.map((s) => s.id)), ids);
});

// ===========================================================================
// 1：足すだけ（view は state を書き換えない。同じシード・同じ操作なら同じ結果）
// ===========================================================================
test('T-221 1：view は state も乱数も変えず、同じシード・同じ操作の並びなら同じイベントと state になる', () => {
  for (const p of PLAYS.slice(0, 30)) {
    for (const s of p.steps) {
      const before = JSON.stringify(s.before);
      Dopa.engine.view(s.before);
      assert.strictEqual(JSON.stringify(s.before), before);
    }
  }
  for (const seed of [2, 9, 44]) {
    const a = play(seed);
    const b = play(seed);
    assert.strictEqual(JSON.stringify(a.steps.map((s) => s.events)), JSON.stringify(b.steps.map((s) => s.events)));
    assert.strictEqual(JSON.stringify(a.state), JSON.stringify(b.state));
  }
});
