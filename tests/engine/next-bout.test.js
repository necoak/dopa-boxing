'use strict';
// T-604b「相手を前に決める・埋もれ・再起戦・相手の値・名前」のテスト（M6。docs/api.md 7節 M6-6。D-144 (4)(5)(7)(12)）。
// - 相手（名前・スタイル・ゆらぎ込みの試合力・能力の形）と試合の種は、前の期の終わり（engine.apply の最後で局面が term になった時）に
//   本の乱数から種を1つ引いて決め、state.nextBout に持つ。1期に引くのは1回。スピンの試合はその相手と種で回す
// - 序列が埋もれの期の試合なし（25%）も同じ時に決める。予告（view.condition.noFight が 'buried'）が外れる期はない
// - view.nextFight.opponent は次の fightStarted の opponent の name・style と同じ
// - 再起戦：王座戦（挑戦）に負けたら、config.career.comebackWins の数だけ勝つまで挑戦の声の抽選をしない
// - 相手の試合力のモードの補正は試合の種類ごと（Dopa.fight.modeOffset）。本番・挑戦の声の見込み・勝率の目安が同じ口を使う

const test = require('node:test');
const assert = require('node:assert');
const { loadEngine } = require('../helpers/engine.js');

const Dopa = loadEngine();
const config = Dopa.config;
const J = (value) => JSON.stringify(value);
const MODES = ['normal', 'veryEasy'];
const isProTerm = (st) => st.phase === 'term' && !!st.career && st.career.classKey !== 'highschool';

// 本の乱数（apply の中で state.rng から作るもの）から boutSeedRange の種を引いた回数を数える。
// apply の前の state.rng と同じ値から作った最初の乱数を本の乱数とみなし、その int(config.fight.boutSeedRange) を数える
function countMainSeedDraws(D, st, action) {
  const orig = D.rng.create;
  let count = 0;
  let mainMade = false;
  D.rng.create = function (seed) {
    const r = orig(seed);
    if (!mainMade && seed === st.rng) {
      mainMade = true;
      const int = r.int;
      r.int = function (n) {
        if (n === D.config.fight.boutSeedRange) count += 1;
        return int.call(r, n);
      };
    }
    return r;
  };
  try {
    const out = D.engine.apply(st, action);
    return { out, count };
  } finally {
    D.rng.create = orig;
  }
}

// 通しプレイ（back と quit は使わない）。王座を持ったら防衛と返上して上へをまぜる。勧告はシードの半分で断る。
// onStep(before, viewBefore, action, out, draws)
function play(D, seed, mode, onStep) {
  const pick = D.rng.create((seed * 2246822519 + 7) >>> 0);
  const refuse = seed % 2 === 1;
  let st = D.engine.create({ seed, mode, saved: [] });
  let steps = 0;
  while (st.phase !== 'result') {
    steps += 1;
    if (steps > 4000) throw new Error('終わらない（seed=' + seed + '）');
    const usable = D.engine.actions(st).filter((a) => a.type !== 'back' && a.type !== 'quit');
    let action;
    if (st.phase === 'mode') action = { type: 'chooseMode', mode };
    else if (st.phase === 'create') action = { type: 'createBoxer', name: 'テスト' + seed, style: D.config.styles[seed % 3].key };
    else if (st.phase === 'seniors') action = { type: 'chooseSeniors', ids: [] };
    else if (st.phase === 'advice') action = { type: 'answer', yes: !refuse };
    else if (st.phase === 'titleChoice') {
      const up = usable.find((a) => a.choice === 'moveUp');
      const defend = usable.find((a) => a.choice === 'defend');
      action = up && pick.int(2) === 0 ? up : defend || usable[pick.int(usable.length)];
    } else action = usable[pick.int(usable.length)];
    const viewBefore = D.engine.view(st);
    const { out, count } = countMainSeedDraws(D, st, action);
    if (out.events.some((e) => e.type === 'rejected')) throw new Error('はじかれた: ' + st.phase + ' / ' + J(action));
    if (onStep) onStep(st, viewBefore, action, out, count);
    st = out.state;
  }
  return st;
}

test('state.nextBout は局面 term のプロの期だけにあり、次の fightStarted の相手（名前・スタイル）が view.nextFight.opponent と同じ', () => {
  let fights = 0;
  for (const mode of MODES) {
    for (let seed = 1; seed <= 60; seed += 1) {
      play(Dopa, seed, mode, (before, viewBefore, action, out) => {
        const st = out.state;
        if (isProTerm(st)) {
          assert.ok(st.nextBout, 'プロの期の term に nextBout がない（seed=' + seed + '）');
          assert.strictEqual(J(Object.keys(st.nextBout)), J(['key', 'seed', 'buried', 'opponent']));
        } else {
          assert.ok(!('nextBout' in st), '局面 ' + st.phase + '（' + (st.career ? st.career.classKey : '-') + '）に nextBout が残っている');
        }
        // 高校の期（アマの大会）は相手なし
        const v = Dopa.engine.view(st);
        if (v.nextFight && v.nextFight.kind === 'amateur') assert.strictEqual(v.nextFight.opponent, null);
        if (action.type !== 'spin') return;
        const fs = out.events.find((e) => e.type === 'fightStarted' && e.kind !== 'amateur');
        if (!fs) return;
        fights += 1;
        const nb = before.nextBout;
        assert.ok(nb && nb.opponent, '試合のある期の前に相手が決まっていない');
        assert.strictEqual(fs.opponent.name, nb.opponent.name);
        assert.strictEqual(fs.opponent.style, nb.opponent.style);
        assert.deepStrictEqual(JSON.parse(J(viewBefore.nextFight.opponent)), {
          name: fs.opponent.name,
          style: fs.opponent.style,
          styleLabel: fs.opponent.styleLabel,
          country: fs.opponent.country, // E52（M7 の T-708）
        });
        assert.strictEqual(viewBefore.nextFight.kind, fs.kind);
      });
    }
  }
  assert.ok(fights > 1000, 'プロの試合が少ない: ' + fights);
});

test('スピンの試合は state.nextBout の相手と種で回す（state の相手を書き換えると試合の相手が変わり、本の乱数は同じ）', () => {
  let checked = 0;
  for (let seed = 1; seed <= 20 && checked < 10; seed += 1) {
    play(Dopa, seed, 'normal', (before, viewBefore, action, out) => {
      if (action.type !== 'spin' || checked >= 10 || !before.nextBout || !before.nextBout.opponent) return;
      const fake = JSON.parse(J(before));
      fake.nextBout.opponent.name = '試験用';
      fake.nextBout.opponent.style = before.nextBout.opponent.style;
      const o2 = Dopa.engine.apply(fake, action);
      const fs = o2.events.find((e) => e.type === 'fightStarted');
      assert.strictEqual(fs.opponent.name, '試験用');
      // 相手の名前は本の乱数の進み方に効かない
      assert.strictEqual(o2.state.rng, out.state.rng);
      // 試合の種を変えると試合の中身が変わる（種から回している）
      const fake2 = JSON.parse(J(before));
      fake2.nextBout.seed = (before.nextBout.seed + 1) % config.fight.boutSeedRange;
      const o3 = Dopa.engine.apply(fake2, action);
      const rows = (evs) => J(evs.filter((e) => e.type === 'fightRound'));
      assert.notStrictEqual(rows(o3.events), rows(out.events));
      checked += 1;
    });
  }
  assert.strictEqual(checked, 10);
});

test('本の乱数から相手の種を引くのは1期に1回まで（試合のある期と埋もれの期はちょうど1回、試合なしと分かっている期と高校は0回）', () => {
  let terms = 0;
  for (const mode of MODES) {
    for (let seed = 1; seed <= 40; seed += 1) {
      const byTerm = {};
      const kindOf = {};
      play(Dopa, seed, mode, (before, viewBefore, action, out, draws) => {
        assert.ok(draws <= 1, '1回の apply で2回以上引いた');
        if (draws) {
          // 引くのは、局面 term のプロの期に入った手（または材料が変わった手）だけ
          assert.ok(isProTerm(out.state), '局面 term のプロの期でないのに引いた: ' + out.state.phase);
          byTerm[out.state.term] = (byTerm[out.state.term] || 0) + draws;
        }
        if (action.type === 'spin' && before.career && before.career.classKey !== 'highschool') {
          const fr = out.events.find((e) => e.type === 'fightResult');
          kindOf[before.term] = fr.result === 'noFight' ? fr.reason : 'fight';
        }
        // 局面 term で出せる操作（spin・quit）の前後で、はじかれた操作は nextBout と乱数を変えない
        if (isProTerm(out.state)) {
          const again = Dopa.engine.apply(out.state, { type: 'next' });
          assert.ok(again.events.some((e) => e.type === 'rejected'));
          assert.strictEqual(J(again.state.nextBout), J(out.state.nextBout));
          assert.strictEqual(again.state.rng, out.state.rng);
        }
      });
      for (const term of Object.keys(kindOf)) {
        terms += 1;
        const want = kindOf[term] === 'fight' || kindOf[term] === 'buried' ? 1 : 0;
        assert.strictEqual(byTerm[term] || 0, want, 'seed=' + seed + ' term=' + term + ' ' + kindOf[term]);
      }
    }
  }
  assert.ok(terms > 800, terms);
});

test('埋もれの試合なしは前の期の終わりに決まり、予告（view.condition.noFight が buried、view.nextFight が null）が外れない', () => {
  let buried = 0;
  let buriedRankTerms = 0;
  for (const mode of MODES) {
    for (let seed = 1; seed <= 150; seed += 1) {
      play(Dopa, seed, mode, (before, viewBefore, action, out) => {
        if (action.type !== 'spin' || !before.career || before.career.classKey === 'highschool') return;
        const fr = out.events.find((e) => e.type === 'fightResult');
        const actual = fr.result === 'noFight' ? fr.reason : null;
        if (before.gym.rank === 'buried' && !viewBefore.condition.injury) buriedRankTerms += 1;
        if (viewBefore.condition.noFight === 'buried') {
          buried += 1;
          assert.strictEqual(before.gym.rank, 'buried');
          assert.strictEqual(before.nextBout.buried, true);
          assert.strictEqual(before.nextBout.opponent, null);
          assert.strictEqual(viewBefore.nextFight, null);
          assert.strictEqual(actual, 'buried');
          assert.ok(!out.events.some((e) => e.type === 'fightStarted'));
        } else {
          assert.notStrictEqual(actual, 'buried', '予告のない埋もれの試合なし（seed=' + seed + '）');
        }
      });
    }
  }
  assert.ok(buried > 20, '埋もれの試合なしが少ない: ' + buried);
  // 序列が埋もれの期のうち、試合なしになる割合はだいたい config.gymRank.buried.noFightRate
  const rate = buried / buriedRankTerms;
  assert.ok(Math.abs(rate - config.gymRank.buried.noFightRate) < 0.08, '埋もれの試合なしの割合 ' + rate.toFixed(3));
});

test('再起戦：王座戦（挑戦）に負けたら comebackWins 勝するまで挑戦の声がかからず、progress.chance は 0', () => {
  assert.strictEqual(config.career.comebackWins, 1);
  let losses = 0;
  let cleared = 0;
  for (let seed = 1; seed <= 160; seed += 1) {
    let pendingLoss = false;
    play(Dopa, seed, 'veryEasy', (before, viewBefore, action, out) => {
      const c = out.state.career;
      if (!c) return;
      const fs = out.events.find((e) => e.type === 'fightStarted');
      const fr = out.events.find((e) => e.type === 'fightResult');
      const left = c.comebackLeft || 0;
      if (fs && /^title/.test(fs.kind)) {
        const def = Dopa.fight.result(fr.result);
        if (def.outcome === 'loss') {
          losses += 1;
          pendingLoss = true;
          assert.strictEqual(left, config.career.comebackWins, '王座戦に負けたのに再起戦にならない');
        } else if (def.outcome === 'draw') {
          // 引き分けは負けに数えない
          assert.strictEqual(left, before.career.comebackLeft || 0);
        }
      } else if (fr && fr.result !== 'noFight' && fr.record) {
        const won = Dopa.fight.result(fr.result).outcome === 'win';
        const was = before.career.comebackLeft || 0;
        assert.strictEqual(left, won && was > 0 ? was - 1 : was);
        if (won && was > 0 && left === 0) cleared += 1;
      }
      if (left > 0) {
        assert.ok(!out.events.some((e) => e.type === 'challengeOffered'), '再起戦のあいだに挑戦の声がかかった');
        assert.strictEqual(Dopa.career.challengeChance(out.state), 0);
        assert.strictEqual(Dopa.engine.view(out.state).progress.chance, 0);
      }
      if (pendingLoss && left === 0) pendingLoss = false;
    });
  }
  assert.ok(losses >= 10, '王座戦の負けが少ない: ' + losses);
  assert.ok(cleared >= 5, '再起戦が明けたことが少ない: ' + cleared);
});

test('再起戦は config.career.comebackWins 0 で切れる（comebackLeft を作らず、負けた次の期から挑戦の声の抽選がある）', () => {
  const D = loadEngine();
  D.config.career.comebackWins = 0;
  let losses = 0;
  for (let seed = 1; seed <= 80; seed += 1) {
    play(D, seed, 'veryEasy', (before, viewBefore, action, out) => {
      if (out.state.career) assert.ok(!('comebackLeft' in out.state.career));
      const fs = out.events.find((e) => e.type === 'fightStarted');
      const fr = out.events.find((e) => e.type === 'fightResult');
      if (fs && /^title/.test(fs.kind) && D.fight.result(fr.result).outcome === 'loss') losses += 1;
    });
  }
  assert.ok(losses >= 5, losses);
  // 古い state（comebackLeft のないもの）は再起戦でないと読む
  assert.strictEqual(Dopa.career.inComeback({ career: {} }), false);
  assert.strictEqual(Dopa.career.inComeback({ career: { comebackLeft: 1 } }), true);
});

// 回10b（D-149 (3)(4)(5)）で接待の値を 4回戦 −6・6回戦 −3・ランキング戦 0・世界 −2・防衛 0 にした（前は ランキング戦 −4・世界 −4・防衛 −4）。
// 回10c（T-607 の2回目。D-149 (6)）で国内 −12 → −11（国内王座戦の相手 77 → 76 と組み）、世界 −2 → −2.5（I10 の主）
test('モードの相手の補正は試合の種類ごと（Dopa.fight.modeOffset）：接待は4回戦 −6／6回戦 −3／ランキング戦 0／国内 −11／環太平洋 −6／世界 −2.5／防衛 0、通常は0', () => {
  const want = { c4: -6, b6: -3, rankingBout: 0, titleDomestic: -11, titlePacific: -6, titleWorld: -3.25, defense: 0 };
  const veryEasy = config.modes.find((m) => m.key === 'veryEasy');
  const normal = config.modes.find((m) => m.key === 'normal');
  for (const kind of config.fight.kinds) {
    const k = kind.key;
    assert.strictEqual(Dopa.fight.modeOffset(veryEasy, k), want[k] || 0, '接待の ' + k);
    assert.strictEqual(Dopa.fight.modeOffset('veryEasy', k), want[k] || 0, 'キーで引いても同じ ' + k);
    assert.strictEqual(Dopa.fight.modeOffset('easy', k), want[k] || 0, '旧接待は接待に読み替える ' + k);
    assert.strictEqual(Dopa.fight.modeOffset(normal, k), 0, '通常の ' + k);
  }
  // 本番の試合の相手（ゆらぎを除く）の補正は同じ口
  for (const k of Object.keys(want)) {
    const ctx = { kindKey: k, weightClass: 'feather', titleKey: 'pacific', defenses: 0, mode: veryEasy };
    const a = Dopa.fight.opponentBasePower(ctx);
    const b = Dopa.fight.opponentBasePower(Object.assign({}, ctx, { mode: normal }));
    assert.strictEqual(a.parts.mode, want[k] || undefined); // 0 の種類は内訳に mode の項を足さない
    assert.strictEqual(a.value - b.value, want[k]);
  }
});

test('挑戦の声の見込み（titleHopeChance）と勝率の目安（E1）は、本番の試合と同じ相手の基準とモードの補正を使う', () => {
  let checked = 0;
  for (let seed = 1; seed <= 60 && checked < 40; seed += 1) {
    play(Dopa, seed, 'veryEasy', (before, viewBefore, action, out) => {
      const st = out.state;
      if (checked >= 40 || !st.career || !st.career.ranked || st.career.title || st.phase !== 'term') return;
      const mode = config.modes.find((m) => m.key === 'veryEasy');
      const c = st.career;
      const titleDef = Dopa.career.titleDef(c.targetTitle);
      const kindKey = titleDef.fight;
      const kind = Dopa.fight.kind(kindKey);
      const own = Dopa.fight.ownPower({
        abilities: st.abilities,
        style: st.boxer.style,
        perks: st.perks,
        seniorBonus: st.seniorBonus,
        zoneActive: false,
        shift: st.boxer.shift,
        rounds: kind.rounds,
        big: true,
      }).value;
      const base = Dopa.fight.opponentBasePower({ kindKey, weightClass: st.boxer.weightClass, titleKey: c.targetTitle, gymKey: st.gym.key, mode });
      const win = Dopa.util.logistic(own - base.value, config.fight.logisticScale);
      const hope = Dopa.career.titleHopeChance(st, mode);
      // 再起戦のあいだも見込みは再起戦を見ない挑戦の声の確率で測る（0.01 を下限にする作りは今のまま）
      const D2 = JSON.parse(J(st));
      delete D2.career.comebackLeft;
      const challenge = Math.max(Dopa.career.challengeChance(D2), 0.01);
      assert.strictEqual(hope, Dopa.util.round(challenge * win, 3));
      checked += 1;
    });
  }
  assert.ok(checked >= 20, checked);
});

test('王座戦の相手の基準（環太平洋 85・世界 95）と縮めた階級の壁：世界の壁は軽い階級ほど低い（I4）', () => {
  const kinds = config.fight.kinds;
  assert.strictEqual(kinds.find((k) => k.key === 'titlePacific').opponent, 85);
  assert.strictEqual(kinds.find((k) => k.key === 'titleWorld').opponent, 95);
  const order = config.weightClasses; // 軽い順
  for (let i = 1; i < order.length; i += 1) {
    assert.ok(order[i].worldWall >= order[i - 1].worldWall, '世界の壁が軽い階級より低い: ' + order[i].key);
    assert.ok(order[i].pacificWall >= order[i - 1].pacificWall, '環太平洋の壁が軽い階級より低い: ' + order[i].key);
  }
  assert.strictEqual(J(config.weightClasses.map((w) => w.worldWall)), J([-3, -3, -2, 0, 2, 3, 5]));
  assert.strictEqual(J(config.weightClasses.map((w) => w.pacificWall)), J([-1, -1, 0, 0, 1, 2, 3]));
});

test('相手の姓の素材に、替えた4つ（既存の作品の登場人物や実在の有名人と結びつく姓）が残っていない', () => {
  const removed = ['\u732a\u72e9', '\u6708\u5f71', '\u91d8\u5bae', '\u7adc\u5d0e'];
  const seen = new Set();
  for (let seed = 1; seed <= 3000; seed += 1) {
    const o = Dopa.fight.makeOpponent(Dopa.rng.create(seed), { kindKey: 'c4', weightClass: 'feather', mode: config.modes[0] });
    seen.add(o.name);
    for (const w of removed) assert.ok(o.name.indexOf(w) < 0, o.name);
  }
  // 素材の数（姓16 × 名15）は変えていない
  assert.strictEqual(seen.size, 16 * 15);
});
