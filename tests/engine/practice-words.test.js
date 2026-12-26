'use strict';
// T-222「練習の画面の残りの言葉をエンジンに足す（足すだけ。E14〜E19）。怪我の重さの言い方を言い換える」のテスト。
// docs/api.md 7節「M2 の T-210 のあとで足すもの（E14〜E19）」と8節「最高位の表示名」。D-062・D-063・D-065・D-066。
// どれも足すだけで、乱数を引かない。HEAD と違ってよいのは、足した tag（E17）と怪我の言い方の文字（E18）だけ。
// それは指紋のテスト（tests/engine/additions.test.js の T-202、tests/engine/text-tables.test.js の T-220）が、
// tests/helpers/fingerprint.js の toBeforeT222*（足す前の形に戻す）をかけて確かめている。

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { loadEngine, engineFiles, ROOT } = require('../helpers/engine.js');
const fp = require('../helpers/fingerprint.js');

const Dopa = loadEngine();
const config = Dopa.config;
const plain = (value) => structuredClone(value);
const J = (value) => JSON.stringify(value);
// M6 の T-603 でモードを通常と接待の2つにした（D-144 (8)。前は easy も回した）
const MODES = ['normal', 'veryEasy'];

// config.js の一部を書き換えたエンジンを別に読み込む（数や言葉を2か所に書いていないことを見る）
function loadWith(replacements) {
  const sandbox = { console };
  sandbox.globalThis = sandbox;
  const context = vm.createContext(sandbox);
  for (const file of engineFiles()) {
    let code = fs.readFileSync(file, 'utf8');
    if (path.basename(file) === 'config.js') {
      for (const [from, to] of replacements) {
        const before = code;
        code = code.replace(from, to);
        assert.notStrictEqual(code, before, 'config.js に ' + from + ' が見つからない');
      }
    }
    vm.runInContext(code, context, { filename: path.relative(ROOT, file) });
  }
  return sandbox.Dopa;
}

// 通しプレイ（back と、まれな quit 以外は無作為）。シードが偶数なら、出稽古ジムが候補にあれば選ぶ。
// onStep(before, action, out) が各操作のあとに呼ばれる
function play(engine, seed, mode, onStep, saved) {
  const pick = engine.rng.create((seed * 2246822519) >>> 0);
  const list = saved || [];
  let st = engine.engine.create({ seed, mode, saved: list });
  let steps = 0;
  while (st.phase !== 'result') {
    steps += 1;
    if (steps > 4000) throw new Error('終わらない（seed=' + seed + '）');
    const acts = engine.engine.actions(st);
    let action;
    if (st.phase === 'mode') action = { type: 'chooseMode', mode };
    else if (st.phase === 'create') action = { type: 'createBoxer', name: '言葉' + seed, style: engine.config.styles[pick.int(3)].key };
    else if (st.phase === 'seniors') action = { type: 'chooseSeniors', ids: list.slice(0, pick.int(Math.min(3, list.length) + 1)).map((r) => r.id) };
    else {
      const nomad = acts.find((a) => a.type === 'chooseGym' && a.gym === 'nomad');
      if (seed % 2 === 0 && nomad) action = nomad;
      else {
        const usable = acts.filter((a) => a.type !== 'back' && (a.type !== 'quit' || pick.int(60) === 0));
        action = usable[pick.int(usable.length)];
      }
    }
    const out = engine.engine.apply(st, action);
    const bad = out.events.find((e) => e.type === 'rejected');
    if (bad) throw new Error('はじかれた: ' + st.phase + ' / ' + J(action) + ' / ' + bad.reason);
    if (onStep) onStep(st, action, out);
    st = out.state;
  }
  return st;
}

// 2モード × シードで回す
function eachRun(count, fn) {
  for (const mode of MODES) for (let seed = 1; seed <= count; seed += 1) fn(seed, mode);
}

// ---------------------------------------------------------------------------
// E14：config.growthParts
// ---------------------------------------------------------------------------

// T-210 の screen-practice.js の partName と同じ言葉（企画書7節の表の行の名前）
const PART_NAMES_T210 = [
  ['growthType', '成長型'],
  ['gym', 'ジムと序列'],
  ['seniors', '先輩'],
  ['mode', 'モード'],
  ['injury', '怪我'],
  ['classChange', '階級変更'],
  ['transfer', '移籍'],
  ['age', '年齢'],
  ['trust', '信頼'],
];

test('E14：config.growthParts の言葉と並びが T-210 の画面の partName と同じ', () => {
  assert.deepStrictEqual(plain(config.growthParts), PART_NAMES_T210.map(([key, label]) => ({ key, label })));
});

test('E14：いろいろなシード・モード・ジム（出稽古ジムを含む）の全部の growthDetail の parts のキーが、growthParts と同じ順', () => {
  const keys = config.growthParts.map((p) => p.key);
  const gyms = new Set();
  let checked = 0;
  eachRun(30, (seed, mode) => {
    play(Dopa, seed, mode, (before, action, out) => {
      for (const e of out.events) {
        if (e.type !== 'growthDetail') continue;
        assert.deepStrictEqual(plain(Object.keys(e.parts).filter((k) => k !== 'total')), plain(keys), 'seed=' + seed + ' ' + mode);
        assert.strictEqual(Object.keys(e.parts)[Object.keys(e.parts).length - 1], 'total');
        gyms.add(out.state.gym.key);
        checked += 1;
      }
    });
  });
  assert.ok(checked > 500, '内訳が少ない: ' + checked);
  for (const key of config.gyms.map((g) => g.key)) assert.ok(gyms.has(key), key + ' のジムの内訳を見ていない');
});

// ---------------------------------------------------------------------------
// E15：config.growthExtras
// ---------------------------------------------------------------------------

test('E15：growthExtras は zone・halved の2行で、文が config の役の名前・倍率・半減の値から作られている', () => {
  assert.deepStrictEqual(plain(config.growthExtras.map((x) => x.key)), ['zone', 'halved']);
  for (const x of config.growthExtras) {
    assert.deepStrictEqual(plain(Object.keys(x).sort()), ['effect', 'key', 'label']);
    assert.ok(x.label && x.effect, x.key);
  }
  const [zone, halved] = config.growthExtras;
  const huge = config.reel.tiers.find((t) => t.key === config.reel.hugeTierFrom);
  assert.strictEqual(zone.label, 'ドパゾーン');
  assert.strictEqual(zone.effect, huge.label + '以上×' + config.zone.hugeMultiplier);
  assert.strictEqual(halved.label, config.halfGrowthAt + '以上の半減');
  assert.strictEqual(halved.effect, '×' + config.halfGrowthRate);
  // いまの値での文（docs/api.md 7節 E15）
  assert.strictEqual(zone.effect, '特大以上×2.5');
  assert.strictEqual(halved.label, '80以上の半減');
  assert.strictEqual(halved.effect, '×0.5');
});

test('E15：役の境目・ゾーンの倍率・半減の値を書き換えると、文も変わる（数を2か所に書いていない）', () => {
  const changed = loadWith([
    [/hugeTierFrom: 'huge',/, "hugeTierFrom: 'superHuge',"],
    [/hugeMultiplier: 2\.5, \/\/ ゾーン中の特大以上の確率/, 'hugeMultiplier: 3.25, // ゾーン中の特大以上の確率'],
    [/const halfGrowthAt = 80;/, 'const halfGrowthAt = 75;'],
    [/const halfGrowthRate = 0\.5;/, 'const halfGrowthRate = 0.6;'],
  ]).config;
  assert.strictEqual(changed.zone.hugeMultiplier, 3.25);
  const [zone, halved] = changed.growthExtras;
  assert.strictEqual(zone.effect, '超特大以上×3.25');
  assert.strictEqual(halved.label, '75以上の半減');
  assert.strictEqual(halved.effect, '×0.6');
});

test('E15：growthDetail の parts に zone・halved は入らず、total は parts の積のまま', () => {
  let checked = 0;
  let zoneTerms = 0;
  let halvedTerms = 0;
  eachRun(12, (seed, mode) => {
    play(Dopa, seed, mode, (before, action, out) => {
      const detail = out.events.find((e) => e.type === 'growthDetail');
      if (!detail) return;
      assert.ok(!('zone' in detail.parts) && !('halved' in detail.parts));
      let product = 1;
      for (const p of config.growthParts) product *= detail.parts[p.key];
      assert.strictEqual(detail.parts.total, Math.round(product * 10000) / 10000);
      if (out.events.some((e) => e.type === 'zoneEnter' || e.type === 'zoneContinue')) zoneTerms += 1;
      if (out.events.some((e) => e.type === 'reelStopped' && e.halved)) halvedTerms += 1;
      checked += 1;
    });
  });
  assert.ok(checked > 200);
  // 画面が行を出す期（ゾーン中、半減のかかったリールがある）が実際にある
  assert.ok(zoneTerms > 0, 'ゾーンの期がない');
  assert.ok(halvedTerms > 0, '半減の期がない');
});

// ---------------------------------------------------------------------------
// E16：config.career.noFightLabels
// ---------------------------------------------------------------------------

test('E16：noFightLabels は buried・injury・hand・retake で、元の言葉から引いている', () => {
  const labels = config.career.noFightLabels;
  assert.deepStrictEqual(plain(Object.keys(labels)), ['buried', 'injury', 'hand', 'retake']);
  assert.strictEqual(labels.buried, config.gymRank.buried.label);
  assert.strictEqual(labels.injury, config.injury.severity.find((s) => s.noFight).label);
  assert.strictEqual(labels.hand, config.perks.minus.find((p) => p.key === 'glassHands').label);
  assert.strictEqual(labels.retake, 'プロテストの再受験');
  // いまの言葉（T-210 の画面の noFightReason と同じ。injury は E18 のあとの言葉）
  assert.deepStrictEqual(plain(labels), { buried: '埋もれ', injury: '重い怪我', hand: 'ガラスの拳', retake: 'プロテストの再受験' });
});

test('E16：元の言葉（立場の名前、試合のなくなる怪我の重さ、ガラスの拳）を書き換えると、noFightLabels も変わる', () => {
  const changed = loadWith([
    [/label: '埋もれ',/, "label: '控えの控え',"],
    [/key: 'mid', label: '重い怪我',/, "key: 'mid', label: '休む怪我',"],
    [/key: 'glassHands', label: 'ガラスの拳',/, "key: 'glassHands', label: '割れる拳',"],
  ]).config;
  assert.deepStrictEqual(plain(changed.career.noFightLabels), {
    buried: '控えの控え',
    injury: '休む怪我',
    hand: '割れる拳',
    retake: 'プロテストの再受験',
  });
});

test('E16：2モード×多数のシードで出た試合なしの理由（fightResult と view.condition.noFight）の全部に言葉がある', () => {
  const labels = config.career.noFightLabels;
  const seenResult = {};
  const seenCondition = {};
  eachRun(200, (seed, mode) => {
    play(Dopa, seed, mode, (before, action, out) => {
      for (const e of out.events) {
        if (e.type === 'fightResult' && e.result === 'noFight') {
          assert.ok(typeof labels[e.reason] === 'string' && labels[e.reason], 'reason=' + e.reason);
          seenResult[e.reason] = (seenResult[e.reason] || 0) + 1;
        }
      }
      const noFight = Dopa.engine.view(out.state).condition.noFight;
      if (noFight !== null) {
        assert.ok(typeof labels[noFight] === 'string' && labels[noFight], 'condition.noFight=' + noFight);
        seenCondition[noFight] = (seenCondition[noFight] || 0) + 1;
      }
    });
  });
  // 4つの理由が、どれも実際に出ている
  for (const key of Object.keys(labels)) assert.ok(seenResult[key] > 0, key + ' の試合なしが出ていない ' + J(seenResult));
  for (const key of ['injury', 'hand', 'retake']) assert.ok(seenCondition[key] > 0, key + ' の condition.noFight が出ていない ' + J(seenCondition));
});

// ---------------------------------------------------------------------------
// E17：出稽古ジムの lottery[].tag と gymLottery の tag
// ---------------------------------------------------------------------------

test('E17：出稽古ジムの lottery の3つに tag（大当たり・ふつう・外れ）。抽選の確率と倍率は E54（M7 の T-721）の値', () => {
  const nomad = config.gyms.find((g) => g.key === 'nomad');
  assert.deepStrictEqual(
    plain(nomad.lottery.map((r) => [r.key, r.tag, r.rate, r.training, !!r.enterZone])),
    [
      ['jackpot', '大当たり', 0.18, 1.9, true],
      ['normal', 'ふつう', 0.45, 1.0, false],
      ['miss', '外れ', 0.37, 0.55, false],
    ]
  );
  // 出稽古ジム以外は lottery を持たない
  for (const g of config.gyms) if (g.key !== 'nomad') assert.ok(!g.lottery, g.key);
});

test('E17：出稽古ジムの選手の全部の期で、gymLottery の tag が key の tag と同じで、state と view の写しにも入る', () => {
  const nomad = config.gyms.find((g) => g.key === 'nomad');
  const tagOf = Object.fromEntries(nomad.lottery.map((r) => [r.key, r.tag]));
  const seen = {};
  let players = 0;
  eachRun(40, (seed, mode) => {
    if (seed % 2) return;
    let onNomad = false;
    play(Dopa, seed, mode, (before, action, out) => {
      const st = out.state;
      const lotteryEvents = out.events.filter((e) => e.type === 'gymLottery');
      const spun = out.events.some((e) => e.type === 'growthDetail');
      if (st.gym && st.gym.key === 'nomad' && spun) {
        onNomad = true;
        assert.strictEqual(lotteryEvents.length, 1, '出稽古ジムの期に抽選が1回ない');
      }
      for (const e of lotteryEvents) {
        assert.deepStrictEqual(plain(Object.keys(e)), ['type', 'key', 'label', 'training', 'tag']);
        assert.strictEqual(e.tag, tagOf[e.key]);
        seen[e.key] = (seen[e.key] || 0) + 1;
        // その操作のあとの state と view に、同じ抽選が tag ごと入っている
        assert.strictEqual(st.gym.lottery.key, e.key);
        assert.strictEqual(st.gym.lottery.tag, e.tag);
        const v = Dopa.engine.view(st);
        assert.strictEqual(v.gym.lottery.key, e.key);
        assert.strictEqual(v.gym.lottery.tag, e.tag);
      }
      if (st.gym && st.gym.lottery) assert.strictEqual(st.gym.lottery.tag, tagOf[st.gym.lottery.key]);
    });
    if (onNomad) players += 1;
  });
  assert.ok(players >= 20, '出稽古ジムの選手が少ない: ' + players);
  for (const key of Object.keys(tagOf)) assert.ok(seen[key] > 0, key + ' が出ていない');
});

test('E17：Dopa.gym.drawLottery は乱数を1回だけ引き（足す前と同じ）、tag を返す。ほかのジムは null', () => {
  const a = Dopa.rng.create(12345);
  const b = Dopa.rng.create(12345);
  const row = Dopa.gym.drawLottery(a, 'nomad');
  b.next();
  assert.strictEqual(a.save(), b.save());
  const def = config.gyms.find((g) => g.key === 'nomad').lottery.find((r) => r.key === row.key);
  assert.strictEqual(row.tag, def.tag);
  const c = Dopa.rng.create(1);
  assert.strictEqual(Dopa.gym.drawLottery(c, 'town'), null);
});

// ---------------------------------------------------------------------------
// E18：怪我の重さの言い方
// ---------------------------------------------------------------------------

test('E18：config.injury.severity の label が「軽い怪我」「重い怪我」「ドクターストップ」。キー・確率・効き方は前のまま', () => {
  assert.deepStrictEqual(plain(config.injury.severity), [
    { key: 'light', label: '軽い怪我', rate: 0.63, nextTrainingRate: 0.7 },
    { key: 'mid', label: '重い怪我', rate: 0.33, trainingRate: 0.5, noFight: true, rankDelta: -1 },
    { key: 'severe', label: 'ドクターストップ', rate: 0.04, retire: 'doctorStop' },
  ]);
  // 部位の言い方（config.injury.labels）は M6 の T-603 で鍵ごと消した（T-509 の2・3。docs/api.md 7節 M6-4）
  assert.ok(!('labels' in config.injury), 'config.injury.labels が残っている');
  // 重さの言い方に部位の語を含めない（D-053。もとの labels の語を \u で書く）
  const partWords = ['\u30ab\u30c3\u30c8', '\u6253\u64b2', '\u62f3', '\u808b\u9aa8', '\u9aa8\u6298', '\u76ee', '\u982d\u90e8'];
  for (const row of config.injury.severity) {
    for (const part of partWords) assert.ok(!row.label.includes(part), row.label + ' に ' + part);
  }
});

test('E18：injury のイベント、injury の局面の view.current、view.condition.injury の label が新しい言葉。note はない（M6 の T-603 で消した）', () => {
  const labelOf = Object.fromEntries(config.injury.severity.map((r) => [r.key, r.label]));
  const seen = { event: {}, current: 0, condition: {} };
  eachRun(40, (seed, mode) => {
    play(Dopa, seed, mode, (before, action, out) => {
      for (const e of out.events) {
        if (e.type !== 'injury') continue;
        assert.strictEqual(e.label, labelOf[e.severity]);
        assert.ok(!('note' in e), 'injury のイベントに note が残っている');
        seen.event[e.severity] = (seen.event[e.severity] || 0) + 1;
      }
      const v = Dopa.engine.view(out.state);
      if (v.phase === 'injury') {
        assert.strictEqual(v.current.label, labelOf[v.current.severity]);
        assert.strictEqual(v.current.label, '重い怪我');
        assert.ok(!('note' in v.current), 'view.current に note が残っている');
        seen.current += 1;
      }
      if (v.condition.injury) {
        assert.strictEqual(v.condition.injury.label, labelOf[v.condition.injury.severity]);
        assert.strictEqual(out.state.pending.injuryLabel, v.condition.injury.label);
        seen.condition[v.condition.injury.severity] = 1;
      }
    });
  });
  for (const key of ['light', 'mid', 'severe']) assert.ok(seen.event[key] > 0, key + ' のイベントが出ていない');
  assert.ok(seen.current > 0, '怪我の局面が出ていない');
  assert.ok(seen.condition.light && seen.condition.mid, '帯の怪我（軽い・重い）が出ていない');
});

test('E18：injurySeverity のない古い state を、新しい言い方から引き直しても重さを取り違えない', () => {
  for (const row of config.injury.severity.filter((r) => !r.retire)) {
    const st = Dopa.engine.create({ seed: 5 });
    st.pending.injuryLabel = row.label;
    st.pending.trainingRate = row.nextTrainingRate || row.trainingRate;
    delete st.pending.injurySeverity;
    const cond = Dopa.engine.view(st).condition;
    assert.strictEqual(cond.injury.severity, row.key, row.label);
    assert.strictEqual(cond.injury.label, row.label);
  }
});

test('E18：指紋の道具の「足す前の形に戻す」は、いまの config の言葉のときだけ古い言葉に戻す（ほかの文字はそのまま）', () => {
  const events = [
    { type: 'injury', severity: 'light', label: '軽い怪我', note: 'x' },
    { type: 'injury', severity: 'mid', label: '重い怪我' },
    { type: 'injury', severity: 'severe', label: 'ドクターストップ' },
    { type: 'injury', severity: 'mid', label: '軽い怪我' },
    { type: 'retired', ending: 'doctorStop', label: 'ドクターストップ' },
    { type: 'gymLottery', key: 'jackpot', label: 'a', training: 1.8, tag: '大当たり' },
  ];
  assert.deepStrictEqual(fp.toBeforeT222Events(Dopa, events), [
    { type: 'injury', severity: 'light', label: '軽傷', note: 'x' },
    { type: 'injury', severity: 'mid', label: '中傷' },
    { type: 'injury', severity: 'severe', label: '重傷' },
    { type: 'injury', severity: 'mid', label: '軽い怪我' },
    { type: 'retired', ending: 'doctorStop', label: 'ドクターストップ' },
    { type: 'gymLottery', key: 'jackpot', label: 'a', training: 1.8 },
  ]);
  assert.strictEqual(events[0].label, '軽い怪我', '元の並びを書き換えた');
});

// ---------------------------------------------------------------------------
// E19：Dopa.save.bestTitleLabel
// ---------------------------------------------------------------------------

test('E19：Dopa.save.bestTitleLabel が、どのキーでも Dopa.record.bestTitleLabel と同じ', () => {
  const keys = ['domestic', 'pacific', 'world', 'ranked', 'none', 'unknown', '', undefined, null];
  for (const key of keys) assert.strictEqual(Dopa.save.bestTitleLabel(key), Dopa.record.bestTitleLabel(key), String(key));
  assert.strictEqual(Dopa.save.bestTitleLabel('domestic'), config.career.titles.find((t) => t.key === 'domestic').label);
  assert.strictEqual(Dopa.save.bestTitleLabel('pacific'), config.career.titles.find((t) => t.key === 'pacific').label);
  assert.strictEqual(Dopa.save.bestTitleLabel('world'), config.career.titles.find((t) => t.key === 'world').label);
  assert.strictEqual(Dopa.save.bestTitleLabel('ranked'), config.career.belowTitleLabels.ranked);
  assert.strictEqual(Dopa.save.bestTitleLabel('none'), config.career.belowTitleLabels.none);
  assert.strictEqual(Dopa.save.bestTitleLabel('unknown'), config.career.belowTitleLabels.none);
});

test('E19：いろいろな選手の保存の記録の bestTitle で、結果カードの view.result.bestTitleLabel と同じ', () => {
  const seen = {};
  let count = 0;
  eachRun(60, (seed, mode) => {
    const end = play(Dopa, seed, mode);
    const row = Dopa.save.toRecord(end);
    if (!row) return;
    // 保存の形を通しても同じ（名鑑は parse した記録を出す）
    const parsed = Dopa.save.parse(Dopa.save.serialize([row])).records[0];
    const label = Dopa.save.bestTitleLabel(parsed.bestTitle);
    assert.strictEqual(label, Dopa.engine.view(end).result.bestTitleLabel, 'seed=' + seed + ' ' + mode);
    seen[parsed.bestTitle] = (seen[parsed.bestTitle] || 0) + 1;
    count += 1;
  });
  assert.ok(count > 50);
  for (const key of ['none', 'ranked', 'domestic', 'pacific']) assert.ok(seen[key] > 0, key + ' の選手がいない ' + J(seen));
  // summary の bestTitle でも引ける
  assert.ok(typeof Dopa.save.bestTitleLabel(Dopa.save.summary([]).bestTitle) === 'string');
});

test('E19：Dopa.save.bestTitleLabel は state も乱数も使わず、config を変えない', () => {
  const before = J(config);
  const st = Dopa.engine.create({ seed: 77 });
  const rngBefore = st.rng;
  const stBefore = J(st);
  for (let i = 0; i < 3; i += 1) Dopa.save.bestTitleLabel(['world', 'ranked', 'none'][i]);
  assert.strictEqual(st.rng, rngBefore);
  assert.strictEqual(J(st), stBefore);
  assert.strictEqual(J(config), before);
  assert.strictEqual(Dopa.save.bestTitleLabel.length, 1);
});
