'use strict';
// 回10b（M6。D-149 (1)(2)(4)）のテスト。
// - 釣り合う相手：ランキング戦だけ、ゆらぎを足す前の相手の試合力 B に 重み ×（自分の試合力 ＋ ずらし − B）を足す。
//   自分の試合力は相手を決める時点（前の期の終わり）の Dopa.outlook.cardOwnPower（ゾーン・相性なし）。乱数は引かない。
//   config は試合の種類ごとの表（config.fight.matchedOpponentByKind）。重み0なら、口を入れる前と全部同じ
// - 下馬評に技：対戦カードの odds だけ、自分の試合力に 技の数 × config.fight.oddsPerSkill を足す。カードの戦力の数と試合を回す値は変えない
//   回10c（D-150）：挑戦の声の odds（E46）と王者の選択の odds（E1）にも同じく足す。警告（defenseHard・hopeless など）には足さない
// - モードごとの連敗の数：勧告の条件 losingStreak の連敗の数は config.modes[].adviceLosingStreak（career.js と outlook.js の2か所で読む）

const test = require('node:test');
const assert = require('node:assert');
const { loadEngine } = require('../helpers/engine.js');

const Dopa = loadEngine();
const config = Dopa.config;
const J = (value) => JSON.stringify(value);
const plain = (value) => JSON.parse(J(value));
const modeDef = (D, key) => D.config.modes.find((m) => m.key === key);

// 通しプレイ（back と quit は使わない）。勧告は受ける。王座を獲ったら seed で防衛か返上して上へ。onStep(before, action, out)
function play(D, seed, mode, onStep) {
  const pick = D.rng.create((seed * 2654435761 + 11) >>> 0);
  let st = D.engine.create({ seed, mode, saved: [] });
  let steps = 0;
  while (st.phase !== 'result') {
    steps += 1;
    if (steps > 3000) throw new Error('終わらない（seed=' + seed + '）');
    const usable = D.engine.actions(st).filter((a) => a.type !== 'back' && a.type !== 'quit');
    let action;
    if (st.phase === 'mode') action = { type: 'chooseMode', mode };
    else if (st.phase === 'create') action = { type: 'createBoxer', name: '釣り合い' + seed, style: D.config.styles[seed % 3].key };
    else if (st.phase === 'seniors') action = { type: 'chooseSeniors', ids: [] };
    else if (st.phase === 'advice') action = { type: 'answer', yes: true };
    else action = usable[pick.int(usable.length)];
    const out = D.engine.apply(st, action);
    if (onStep) onStep(st, action, out);
    st = out.state;
  }
  return st;
}

let cache = null;
function collect() {
  if (cache) return cache;
  const steps = [];
  for (const mode of ['normal', 'veryEasy']) {
    // M7 の T-721 でジムの値が変わり、2連敗で勧告に当たる手が8つに減った（下の数の下限は10）ので、選手を 40 から 60 に増やした
    for (let seed = 1; seed <= 60; seed += 1) play(Dopa, seed, mode, (before, action, out) => steps.push({ mode, seed, before, action, out }));
  }
  cache = steps;
  return steps;
}

// 重みだけを変えたエンジン（config の写しを書き換える。Dopa の config は変えない）
function engineWithWeight(weight, bias) {
  const D = loadEngine();
  D.config.fight.matchedOpponentByKind.rankingBout.weight = weight;
  if (bias !== undefined) D.config.fight.matchedOpponentByKind.rankingBout.bias = bias;
  return D;
}

// ---------------------------------------------------------------------------
// config
// ---------------------------------------------------------------------------

test('config：釣り合う相手は試合の種類ごとの表で、ランキング戦だけ値を持つ（防衛戦・王座戦・4〜10回戦は0）。下馬評の技の係数とモードごとの連敗の数', () => {
  const table = plain(config.fight.matchedOpponentByKind);
  const pro = config.fight.kinds.filter((k) => !/^ama/.test(k.key)).map((k) => k.key);
  assert.deepStrictEqual(Object.keys(table).sort(), plain(pro.slice().sort()));
  for (const k of pro) {
    assert.deepStrictEqual(Object.keys(table[k]).sort(), ['bias', 'weight'], k);
    if (k === 'rankingBout') continue;
    assert.deepStrictEqual(table[k], { weight: 0, bias: 0 }, k);
  }
  // 始めの値は重み0.8・ずらし0、連敗の数は両モード2（D-149 (1)(2)(4)）。回10c（T-607 の2回目）で重み0.85・ずらし+0.25、接待の連敗の数3（D-149 (6)）
  assert.deepStrictEqual(table.rankingBout, { weight: 0.85, bias: 0.25 });
  assert.strictEqual(config.fight.oddsPerSkill, 0.5);
  assert.deepStrictEqual(plain(config.modes.map((m) => [m.key, m.adviceLosingStreak])), [['normal', 2], ['veryEasy', 3]]);
  // 重みのない種類の行は null（Dopa.fight.matchedOpponent）
  assert.deepStrictEqual(plain(Dopa.fight.matchedOpponent('rankingBout')), { weight: 0.85, bias: 0.25 });
  for (const k of pro.filter((x) => x !== 'rankingBout')) assert.strictEqual(Dopa.fight.matchedOpponent(k), null, k);
  assert.strictEqual(Dopa.fight.matchedOpponent('amaLocal'), null);
});

// ---------------------------------------------------------------------------
// 釣り合う相手
// ---------------------------------------------------------------------------

test('釣り合う相手：ランキング戦だけ、ゆらぎを足す前の値 B に 重み ×（自分の試合力 ＋ ずらし − B）を足す（内訳は parts.match）', () => {
  for (const kind of config.fight.kinds) {
    for (const mode of ['normal', 'veryEasy']) {
      const ctx = { kindKey: kind.key, weightClass: 'feather', titleKey: 'domestic', defenses: 1, ranked: true, rankPos: 5, gymRank: 'mid', mode: modeDef(Dopa, mode) };
      const base = Dopa.fight.opponentBasePower(ctx);
      for (const delta of [-12, 7, 25]) {
        const own = base.value + delta;
        const got = Dopa.fight.opponentBasePower(Object.assign({}, ctx, { ownPower: own }));
        if (kind.key === 'rankingBout') {
          const m = config.fight.matchedOpponentByKind.rankingBout;
          const add = m.weight * (own + m.bias - base.value);
          assert.ok(Math.abs(got.value - (base.value + add)) < 1e-9, mode + ' ' + delta);
          assert.strictEqual(got.parts.match, Dopa.util.round(add, 2));
        } else {
          assert.strictEqual(got.value, base.value, kind.key + ' ' + mode);
          assert.ok(!('match' in got.parts), kind.key);
        }
        // ownPower がなければ足さない（勝率の目安 E1・挑戦の声は渡さない）
        assert.strictEqual(Dopa.fight.opponentBasePower(ctx).value, base.value);
      }
    }
  }
  // ずらし：自分の試合力 ＋ ずらし に寄せる
  const D = engineWithWeight(0.5, 2);
  const ctx = { kindKey: 'rankingBout', weightClass: 'feather', ranked: true, rankPos: 8, mode: modeDef(D, 'normal') };
  const b = D.fight.opponentBasePower(ctx).value;
  const got = D.fight.opponentBasePower(Object.assign({}, ctx, { ownPower: b + 10 })).value;
  assert.ok(Math.abs(got - (b + 0.5 * 12)) < 1e-9);
});

test('釣り合う相手：重み0なら parts.match を足さず、通しプレイの全部（イベント・乱数の位置・state・view）が口を消したエンジンと同じ', () => {
  const zero = engineWithWeight(0);
  const none = loadEngine();
  delete none.config.fight.matchedOpponentByKind;
  for (const mode of ['normal', 'veryEasy']) {
    for (let seed = 1; seed <= 12; seed += 1) {
      const a = [];
      const b = [];
      play(zero, seed, mode, (before, action, out) => a.push(J(out.events) + out.state.rng + J(out.state) + J(zero.engine.view(out.state))));
      play(none, seed, mode, (before, action, out) => b.push(J(out.events) + out.state.rng + J(out.state) + J(none.engine.view(out.state))));
      assert.strictEqual(a.length, b.length, mode + ':' + seed);
      for (let i = 0; i < a.length; i += 1) assert.strictEqual(a[i], b[i], mode + ':' + seed + ' ' + i + '手目');
    }
  }
  const ctx = { kindKey: 'rankingBout', weightClass: 'feather', ranked: true, rankPos: 3, mode: modeDef(zero, 'normal'), ownPower: 99 };
  assert.ok(!('match' in zero.fight.opponentBasePower(ctx).parts));
});

test('釣り合う相手：乱数を引かない。同じ state と操作なら、重みを変えても本の乱数の位置・相手の名前とスタイルは同じで、ランキング戦の相手の試合力だけが 重み ×（自分 ＋ ずらし − B）だけ違う', () => {
  const zero = engineWithWeight(0);
  let ranking = 0;
  let others = 0;
  for (const s of collect()) {
    const a = s.out;
    const b = zero.engine.apply(plain(s.before), plain(s.action));
    assert.strictEqual(a.state.rng, b.state.rng, s.mode + ':' + s.seed);
    const na = a.state.nextBout;
    const nb = b.state.nextBout;
    assert.strictEqual(!!na, !!nb);
    if (!na || !na.opponent) continue;
    assert.strictEqual(na.key, nb.key);
    assert.strictEqual(na.opponent.name, nb.opponent.name);
    assert.strictEqual(na.opponent.style, nb.opponent.style);
    const st = a.state;
    const kindKey = Dopa.career.fightKindFor(st);
    if (kindKey === 'rankingBout') {
      // B：ゆらぎを足す前の相手の試合力（ownPower なし）。自分：前の期の終わりの cardOwnPower（ゾーン・相性なし）
      const B = Dopa.fight.opponentBasePower({
        kindKey, weightClass: st.boxer.weightClass, titleKey: st.career.targetTitle, defenses: st.career.defenses, ranked: st.career.ranked,
        rankPos: st.career.rankPos, gymRank: st.gym.rank, gymKey: st.gym.key, shift: st.boxer.shift, mode: modeDef(Dopa, s.mode),
      }).value;
      const own = Dopa.outlook.cardOwnPower(st, kindKey, null, false);
      const m = config.fight.matchedOpponentByKind.rankingBout;
      assert.ok(Math.abs(na.opponent.power - nb.opponent.power - m.weight * (own + m.bias - B)) < 1e-9, s.mode + ':' + s.seed);
      ranking += 1;
    } else {
      assert.strictEqual(na.opponent.power, nb.opponent.power, kindKey);
      assert.strictEqual(J(na), J(nb));
      others += 1;
    }
  }
  assert.ok(ranking >= 100 && others >= 100, J({ ranking, others }));
});

// ---------------------------------------------------------------------------
// 下馬評に技
// ---------------------------------------------------------------------------

test('下馬評に技：対戦カードの odds は 自分 ＋ 技の数 × oddsPerSkill − 相手。カードの戦力の数・棒・試合を回す値は係数によらない', () => {
  const noSkill = loadEngine();
  noSkill.config.fight.oddsPerSkill = 0;
  let withSkills = 0;
  let without = 0;
  for (const s of collect()) {
    const st = s.out.state;
    if (st.phase !== 'term') continue;
    const card = Dopa.engine.view(st).nextFight && Dopa.engine.view(st).nextFight.card;
    if (!card) continue;
    const card0 = noSkill.engine.view(plain(st)).nextFight.card;
    const n = Dopa.skill.keysOf(st).length;
    assert.strictEqual(Dopa.outlook.oddsSkillBonus(st), n * 0.5);
    assert.deepStrictEqual(plain(card.own), plain(card0.own));
    assert.deepStrictEqual(plain(card.opponent), plain(card0.opponent));
    const kindKey = Dopa.career.fightKindFor(st);
    const own = Dopa.outlook.cardOwnPower(st, kindKey, st.nextBout.opponent.style, false);
    assert.deepStrictEqual(plain(card.odds), plain(Dopa.outlook.oddsOfDiff(own + n * 0.5 - st.nextBout.opponent.power)));
    if (n) withSkills += 1;
    else {
      assert.deepStrictEqual(plain(card.odds), plain(card0.odds));
      without += 1;
    }
  }
  assert.ok(withSkills >= 50 && without >= 50, J({ withSkills, without }));
  // 試合の結果（state・乱数の位置）は係数によらない（下馬評だけに足す）
  for (const s of collect().filter((x) => x.action.type === 'spin').slice(0, 400)) {
    const b = noSkill.engine.apply(plain(s.before), plain(s.action));
    assert.strictEqual(J(b.state), J(s.out.state), s.mode + ':' + s.seed);
  }
});

test('下馬評に技（D-150。回10c）：挑戦の声の odds（E46）と王者の選択の odds（E1）も、対戦カードと同じく 技の数 × oddsPerSkill を足す。警告と state は変わらない', () => {
  const noSkill = loadEngine();
  noSkill.config.fight.oddsPerSkill = 0;
  const count = { choiceSkill: 0, choiceNone: 0, challengeSkill: 0, challengeNone: 0, danger: 0, defenseHard: 0 };
  for (const s of collect()) {
    const st = s.out.state;
    const v = Dopa.engine.view(st);
    const v0 = noSkill.engine.view(plain(st));
    const m = modeDef(Dopa, s.mode);
    const n = Dopa.skill.keysOf(st).length;
    // 対戦カードと同じ口（Dopa.outlook.oddsSkillBonus）で足す
    const want = (kindKey) => plain(Dopa.outlook.oddsOfDiff(Dopa.outlook.fightDiff(st, kindKey, m) + Dopa.outlook.oddsSkillBonus(st)));
    if (st.phase === 'titleChoice') {
      for (const c of v.choices.filter((x) => x.key === 'defend' || x.key === 'moveUp')) {
        const kindKey = c.key === 'defend' ? 'defense' : Dopa.career.titleDef(Dopa.career.titleDef(st.career.title).next).fight;
        assert.deepStrictEqual(plain(c.odds), want(kindKey), s.mode + ':' + s.seed + ':' + c.key);
        assert.deepStrictEqual(plain(c.odds), plain(Dopa.outlook.fightOdds(st, kindKey, m)));
        assert.strictEqual(c.chance, c.odds.chance);
        assert.strictEqual(c.strength, c.odds.label);
        const c0 = v0.choices.find((x) => x.key === c.key);
        assert.deepStrictEqual(plain(c0.odds), plain(Dopa.outlook.oddsOfDiff(Dopa.outlook.fightDiff(st, kindKey, m))));
        if (n) count.choiceSkill += 1;
        else {
          assert.deepStrictEqual(plain(c), plain(c0));
          count.choiceNone += 1;
        }
      }
    }
    if (st.phase === 'promote' && v.current && v.current.kind === 'challenge') {
      const kindKey = Dopa.career.titleDef(v.current.title).fight;
      assert.deepStrictEqual(plain(v.current.odds), want(kindKey), s.mode + ':' + s.seed);
      assert.deepStrictEqual(plain(v0.current.odds), plain(Dopa.outlook.oddsOfDiff(Dopa.outlook.fightDiff(st, kindKey, m))));
      if (n) count.challengeSkill += 1;
      else {
        assert.deepStrictEqual(plain(v.current.odds), plain(v0.current.odds));
        count.challengeNone += 1;
      }
    }
    // 警告（defenseHard・hopeless など）は技を足さない：係数によらず同じ。defenseHard の chance は技なしの fightDiff の勝率
    if (v.danger) {
      assert.deepStrictEqual(plain(v.danger), plain(v0.danger), s.mode + ':' + s.seed);
      const dh = v.danger.items.find((x) => x.key === 'defenseHard');
      if (dh) {
        assert.strictEqual(dh.chance, Dopa.outlook.winChance(Dopa.outlook.fightDiff(st, 'defense', m)));
        count.defenseHard += 1;
      }
      count.danger += 1;
    }
    // view のほかの所（対戦カードの下馬評・解説、E1・E46 の odds と chance・strength を除く）も係数によらない
    const strip = (x) => {
      const c = plain(x);
      if (c.nextFight && c.nextFight.card) {
        delete c.nextFight.card.odds;
        delete c.nextFight.card.commentary;
      }
      for (const ch of c.choices || []) if (ch.odds) {
        delete ch.odds;
        delete ch.chance;
        delete ch.strength;
      }
      if (c.current) delete c.current.odds;
      return J(c);
    };
    assert.strictEqual(strip(v), strip(v0), s.mode + ':' + s.seed);
  }
  // 技を持たない選手は前と同じ（王座に届く選手はほとんど技を持つので、技を外した state の写しでも確かめる）
  for (const s of collect().filter((x) => x.out.state.phase === 'titleChoice' || (x.out.state.phase === 'promote' && Dopa.engine.view(x.out.state).current.kind === 'challenge'))) {
    const st = plain(s.out.state);
    st.boxer.skills = [];
    const v = Dopa.engine.view(st);
    const v0 = noSkill.engine.view(plain(st));
    assert.strictEqual(J(v), J(v0), s.mode + ':' + s.seed);
    if (st.phase === 'titleChoice') count.choiceNone += 1;
    else count.challengeNone += 1;
  }
  assert.ok(count.choiceSkill >= 10 && count.choiceNone >= 10 && count.challengeSkill >= 10 && count.challengeNone >= 10 && count.danger >= 100 && count.defenseHard >= 1, J(count));
  // 挑戦の声と王者の選択の手（state・乱数の位置）は係数によらない
  for (const s of collect().filter((x) => x.before.phase === 'promote' || x.before.phase === 'titleChoice')) {
    const b = noSkill.engine.apply(plain(s.before), plain(s.action));
    assert.strictEqual(J(b.state), J(s.out.state), s.mode + ':' + s.seed);
    assert.strictEqual(J(b.events), J(s.out.events), s.mode + ':' + s.seed);
  }
});

// ---------------------------------------------------------------------------
// モードごとの連敗の数
// ---------------------------------------------------------------------------

test('モードごとの連敗の数：勧告の条件 losingStreak（career.adviceReasons）と、負けたら勧告のおそれ（outlook の adviceRisk）が modes[].adviceLosingStreak を読む', () => {
  // 回10c で接待を3にしたので、2 と 3 を config の写しで比べる（両モードとも）
  const two = loadEngine();
  for (const m of two.config.modes) m.adviceLosingStreak = 2;
  const three = loadEngine();
  for (const m of three.config.modes) m.adviceLosingStreak = 3;
  let reasonsChecked = 0;
  let riskChecked = 0;
  for (const s of collect()) {
    const st = s.out.state;
    if (!st.career || st.career.classKey === 'highschool' || st.career.title || st.ending) continue;
    const m2 = modeDef(two, s.mode);
    const m3 = modeDef(three, s.mode);
    // 期の終わりの判定：2連敗で losingStreak に当たる state は、3 にすると当たらない
    if (st.career.lossStreak === 2) {
      const r2 = two.career.adviceReasons(plain(st), m2);
      if (r2.indexOf('losingStreak') >= 0) {
        assert.ok(three.career.adviceReasons(plain(st), m3).indexOf('losingStreak') < 0);
        reasonsChecked += 1;
      }
    }
    // 次の試合の懸かるもの：1連敗中に「負けたら losingStreak」のおそれが出る state は、3 にすると出ない（2連敗中なら出る）
    if (st.phase === 'term' && st.career.lossStreak === 1) {
      const risk = (D, m, x) => (D.outlook.stakes(x, m).find((k) => k.key === 'adviceRisk') || { reasons: [] }).reasons;
      if (risk(two, m2, plain(st)).indexOf('losingStreak') >= 0) {
        assert.ok(risk(three, m3, plain(st)).indexOf('losingStreak') < 0);
        const two = plain(st);
        two.career.lossStreak = 2;
        assert.ok(risk(three, m3, two).indexOf('losingStreak') >= 0);
        riskChecked += 1;
      }
    }
  }
  assert.ok(reasonsChecked >= 10 && riskChecked >= 10, J({ reasonsChecked, riskChecked }));
});
