'use strict';
// M6 の T-603「育成の作り直し」のテスト。
// docs/api.md 7節 M6-1（モードを2つに）・M6-2（素質の天井）・M6-3（先輩の上限を消す）・M6-10（保存）。
// 企画書3節「素質の天井」・7節・11節・14節。D-142 (1)(2)(4)・D-144 (2)(3)(8)。
// 先輩の上限は tests/engine/rules.test.js・additions.test.js、怪我の note は practice-words.test.js・fight-words.test.js で見る。

const test = require('node:test');
const assert = require('node:assert');
const { loadEngine } = require('../helpers/engine.js');

const Dopa = loadEngine();
const config = Dopa.config;
const J = (value) => JSON.stringify(value);
const plain = (value) => structuredClone(value);
const MODES = ['normal', 'veryEasy'];
const EPS = 0.0201; // reelStopped の growth・overflow.amount は小数2桁に丸めてある

// 通しプレイ。onStep(before, action, out) が各操作のあとに呼ばれる。back と quit は使わない
function play(seed, mode, onStep, o) {
  const opt = o || {};
  const pick = Dopa.rng.create((seed * 2246822519) >>> 0);
  let st = Dopa.engine.create({ seed, mode, saved: opt.saved || [] });
  let steps = 0;
  while (st.phase !== 'result') {
    steps += 1;
    if (steps > 4000) throw new Error('終わらない（seed=' + seed + '）');
    const usable = Dopa.engine.actions(st).filter((a) => a.type !== 'back' && a.type !== 'quit');
    let action;
    if (st.phase === 'mode') action = { type: 'chooseMode', mode };
    else if (st.phase === 'create') action = { type: 'createBoxer', name: '天井' + seed, style: config.styles[seed % 3].key };
    else if (st.phase === 'advice') action = { type: 'answer', yes: true };
    else if (st.phase === 'proTest' && st.queue[0].data.ask) action = { type: 'answer', yes: true };
    else action = usable[pick.int(usable.length)];
    const out = Dopa.engine.apply(st, action);
    assert.ok(!out.events.some((e) => e.type === 'rejected'), 'はじかれた: ' + st.phase + ' / ' + action.type);
    if (onStep) onStep(st, action, out);
    st = out.state;
  }
  return st;
}

// 選手作成の直後まで進める
function created(seed, mode, style) {
  let st = Dopa.engine.create({ seed, mode, saved: [] });
  st = Dopa.engine.apply(st, { type: 'chooseMode', mode }).state;
  st = Dopa.engine.apply(st, { type: 'createBoxer', name: '作成' + seed, style }).state;
  return st;
}

// スピンの前の state と、その期の reelStopped までの perkGained から、あふれを回す時の perks を作る
function perksAfterReels(before, events) {
  const perks = before.perks.slice();
  for (const e of events) {
    if (e.type === 'growthDetail') break;
    if (e.type === 'perkGained') perks.push(e.perk);
  }
  return perks;
}

// 期のプレイを集める（いくつものテストが読む）
let collected = null;
function collect() {
  if (collected) return collected;
  const spins = [];
  for (const mode of MODES) {
    // M7 の T-730 で移籍の行き先が変わり、「試合のない期のあふれ」が2期に減ったので、60人から120人にした（下限は変えていない）
    for (let seed = 1; seed <= 120; seed += 1) {
      play(seed, mode, (before, action, out) => {
        if (action.type === 'spin') spins.push({ mode, seed, before, out });
      });
    }
  }
  collected = spins;
  return spins;
}

// ---------------------------------------------------------------------------
// config（企画書3節・7節・14節の表と1対1）
// ---------------------------------------------------------------------------

test('config.ceilings が企画書3節・7節の表と同じ（帯・倍率・スタイルごとの帯・成長型・才・あふれ・下限）', () => {
  const cc = plain(config.ceilings);
  // 苦手寄りの倍率は M6 の T-607 のバランスの調整で ×0.9 から ×0.85 にした（I18 の通常のファイター）
  assert.deepStrictEqual(cc.bands, { strong: [92, 100], normal: [80, 90], weakish: [68, 78], weak: [64, 76] });
  assert.deepStrictEqual(cc.rates, { strong: 1.1, normal: 1.0, weakish: 0.85, weak: 0.75 });
  assert.deepStrictEqual(cc.byStyle, {
    fighter: { power: 'strong', toughness: 'normal', stamina: 'normal', recovery: 'normal', technique: 'weakish', speed: 'weakish', defense: 'weakish' },
    boxer: { speed: 'strong', technique: 'strong', defense: 'normal', recovery: 'normal', stamina: 'weak', power: 'weak', toughness: 'weak' },
    boxerFighter: { technique: 'strong', stamina: 'strong', power: 'normal', speed: 'normal', defense: 'normal', toughness: 'weak', recovery: 'weak' },
  });
  // どのスタイルも7能力すべてに帯がある
  for (const s of config.styles) assert.deepStrictEqual(Object.keys(cc.byStyle[s.key]).sort(), [...config.abilityKeys].sort(), s.key);
  assert.deepStrictEqual(cc.growthType, { early: -3, normal: 0, late: 3 });
  assert.deepStrictEqual(Object.keys(cc.growthType).sort(), plain(config.growthTypes.map((g) => g.key)).sort());
  assert.strictEqual(cc.talent, 5);
  assert.strictEqual(cc.overflowRate, 0.5);
  assert.deepStrictEqual(cc.floors, { huge: 1, superHuge: 2, dopa: 3 });
  for (const key of Object.keys(cc.floors)) assert.ok(config.reel.tiers.some((t) => t.key === key), key);
  assert.strictEqual(typeof cc.salt, 'number');
  assert.notStrictEqual(cc.salt, config.create.suggestNameSalt, '名前の流れと同じ salt');
  const m = Object.fromEntries(config.modes.map((x) => [x.key, x]));
  assert.deepStrictEqual([m.normal.ceilingOffset, m.veryEasy.ceilingOffset], [2, -4]);
  assert.deepStrictEqual([m.normal.ceilingGenius, m.veryEasy.ceilingGenius], [5, 0]);
});

// ---------------------------------------------------------------------------
// 天井の抽選（別の流れ）
// ---------------------------------------------------------------------------

test('選手作成の最後に7つの天井が state.boxer.ceilings に入る。帯＋成長型・天才型・モードの補正の範囲で、初期の能力以上・100以下の整数', () => {
  let geniusSeen = 0;
  for (const mode of MODES) {
    const md = config.modes.find((m) => m.key === mode);
    for (let seed = 1; seed <= 200; seed += 1) {
      const style = config.styles[seed % 3].key;
      const st = created(seed, mode, style);
      const ceil = st.boxer.ceilings;
      assert.deepStrictEqual(Object.keys(ceil), plain(config.abilityKeys));
      if (st.boxer.genius) geniusSeen += 1;
      for (const key of config.abilityKeys) {
        const band = config.ceilings.bands[config.ceilings.byStyle[style][key]];
        const adj = config.ceilings.growthType[st.boxer.growthType] + (st.boxer.genius ? md.ceilingGenius : 0) + md.ceilingOffset;
        const v = ceil[key];
        assert.ok(Number.isInteger(v), key + ' ' + v);
        assert.ok(v <= config.abilityCap && v >= st.abilities[key], key + ' ' + v);
        const lo = Math.max(Math.ceil(st.abilities[key]), band[0] + adj);
        assert.ok(v >= Math.min(lo, config.abilityCap) && v <= Math.min(config.abilityCap, band[1] + adj), mode + ':' + seed + ' ' + key + ' ' + v);
      }
    }
  }
  assert.ok(geniusSeen > 10, '天才型が少ない: ' + geniusSeen);
});

test('天井は別の流れで引く：salt を変えても、本の乱数の位置・作成の結果・ジムの候補は同じで、天井だけが変わる', () => {
  const Other = loadEngine();
  Other.config.ceilings.salt = (config.ceilings.salt ^ 0x5a5a5a5a) >>> 0;
  let ceilingsDiffer = 0;
  for (const mode of MODES) {
    for (let seed = 1; seed <= 40; seed += 1) {
      const run = (D) => {
        let st = D.engine.create({ seed, mode, saved: [] });
        const rngs = [];
        for (const a of [
          { type: 'chooseMode', mode },
          { type: 'createBoxer', name: '', style: config.styles[seed % 3].key },
          { type: 'next' },
        ]) {
          st = D.engine.apply(st, a).state;
          rngs.push(st.rng);
        }
        st = D.engine.apply(st, { type: 'chooseWeightClass', weightClass: D.weight.selectable(st.boxer.fitClasses)[0] }).state;
        st = D.engine.apply(st, { type: 'chooseSeniors', ids: [] }).state;
        rngs.push(st.rng);
        const boxer = Object.assign({}, st.boxer);
        delete boxer.ceilings;
        return { same: J([rngs, boxer, st.abilities, st.perks, st.gymCandidates]), ceilings: J(st.boxer.ceilings) };
      };
      const a = run(Dopa);
      const b = run(Other);
      assert.strictEqual(a.same, b.same, mode + ':' + seed);
      if (a.ceilings !== b.ceilings) ceilingsDiffer += 1;
    }
  }
  assert.ok(ceilingsDiffer > 70, '別の流れで引いていない: ' + ceilingsDiffer);
});

test('同じシードなら同じ天井（別の流れもシードで決まる）', () => {
  for (let seed = 1; seed <= 20; seed += 1) {
    assert.strictEqual(J(created(seed, 'normal', 'boxer').boxer.ceilings), J(created(seed, 'normal', 'boxer').boxer.ceilings));
  }
});

// ---------------------------------------------------------------------------
// 天井で止める・MAX・あふれ・下限・帯の倍率
// ---------------------------------------------------------------------------

test('通しプレイで、どの能力もどの時点でも天井（素の天井＋才）を超えない', () => {
  for (const s of collect()) {
    const st = s.out.state;
    for (const key of config.abilityKeys) {
      const cap = Dopa.boxer.ceilingOf(st, key);
      assert.ok(st.abilities[key] <= cap + 1e-9, s.mode + ':' + s.seed + ' ' + key + ' ' + st.abilities[key] + ' > ' + cap);
    }
  }
});

test('reelStopped：既存の項目のあとに atCeiling・overflow・floored。天井に着いていたリールは伸び0で MAX', () => {
  let maxSeen = 0;
  for (const s of collect()) {
    const before = s.before;
    for (const e of s.out.events.filter((x) => x.type === 'reelStopped')) {
      assert.deepStrictEqual(Object.keys(e), ['type', 'ability', 'tier', 'growth', 'before', 'after', 'metric', 'rankUp', 'halved', 'atCeiling', 'overflow', 'floored']);
      const cap = Dopa.boxer.ceilingOf(before, e.ability);
      const wasAt = before.abilities[e.ability] >= cap;
      assert.strictEqual(e.atCeiling, wasAt, s.mode + ':' + s.seed + ' ' + e.ability);
      if (e.atCeiling) {
        maxSeen += 1;
        assert.strictEqual(e.growth, 0);
        assert.strictEqual(e.after, e.before);
        assert.strictEqual(e.floored, false);
      } else {
        assert.strictEqual(e.overflow, null);
      }
      if (e.tier === 'none' || !e.atCeiling) assert.strictEqual(e.overflow, null);
    }
  }
  assert.ok(maxSeen > 200, 'MAX のリールが少ない: ' + maxSeen);
});

test('あふれ：天井までの残りがいちばん大きい能力へ、素の伸び×倍率の合計の0.5（回した先が80以上なら半減）。天井で止め、7本のあとに足す', () => {
  let seen = 0;
  let halvedSeen = 0;
  for (const s of collect()) {
    const before = s.before;
    const events = s.out.events;
    const reels = events.filter((x) => x.type === 'reelStopped');
    const detail = events.find((x) => x.type === 'growthDetail');
    const flows = reels.filter((x) => x.overflow);
    if (!reels.some((x) => x.atCeiling && x.tier !== 'none')) continue;
    // 7本のリールのあとの値（あふれの前）。growth は丸めてあるので許しを持つ
    const cur = {};
    for (const key of config.abilityKeys) cur[key] = before.abilities[key];
    for (const e of reels) cur[e.ability] += e.growth;
    const probe = { boxer: before.boxer, perks: perksAfterReels(before, events) };
    const ignoreHalf = Dopa.perk.ignoreHalfGrowth(probe.perks);
    for (const e of reels) {
      if (!e.atCeiling || e.tier === 'none') continue;
      const rooms = config.abilityKeys.map((k) => ({ k, room: Dopa.boxer.ceilingOf(probe, k) - cur[k] })).filter((r) => r.room > EPS);
      if (!rooms.length) {
        // 全部が天井（cur は丸めた growth から戻した値なので、残りが EPS 以下なら天井とみなす）。
        // 残りが EPS 以下の能力へ回ったときは、量も EPS 以下（T-604a で試合の結果が変わり、そのシードが出た）
        if (e.overflow) {
          assert.ok(e.overflow.amount <= EPS, '全部が天井なのにあふれた ' + J(e.overflow));
          cur[e.overflow.to] += e.overflow.amount;
        }
        continue;
      }
      assert.ok(e.overflow, s.mode + ':' + s.seed + ' あふれがない ' + e.ability);
      const sorted = rooms.slice().sort((a, b) => b.room - a.room);
      const tied = sorted.length > 1 && sorted[0].room - sorted[1].room < 0.1;
      if (!tied) assert.strictEqual(e.overflow.to, sorted[0].k, s.mode + ':' + s.seed + ' ' + J(rooms));
      const to = e.overflow.to;
      const tier = config.reel.tiers.find((t) => t.key === e.tier);
      const reachedCap = Math.abs(cur[to] + e.overflow.amount - Dopa.boxer.ceilingOf(probe, to)) < EPS;
      // amount は小数2桁に丸めてあるので、素の伸びに戻すと ±0.005/unit ずれうる
      const fits = (halve) => {
        const unit = detail.parts.total * config.ceilings.overflowRate * (halve ? config.halfGrowthRate : 1);
        const raw = e.overflow.amount / unit;
        const slack = 0.0051 / unit + 1e-6;
        return { raw, ok: reachedCap ? raw < tier.growth[1] + slack : raw > tier.growth[0] - slack && raw < tier.growth[1] + slack };
      };
      // cur は丸めた growth から戻した値なので、80 との差が EPS 以下のときは半減かどうかを決められない（上の tied と同じ扱い）。
      // そのときは半減する・しないのどちらかに合えばよく、halvedSeen には数えない（回10b の値で、cur が 79.99 のシードが出た）
      const nearHalf = !ignoreHalf && Math.abs(cur[to] - config.halfGrowthAt) <= EPS;
      if (nearHalf) {
        assert.ok(fits(true).ok || fits(false).ok, s.mode + ':' + s.seed + ' 量 ' + fits(false).raw + ' ' + e.tier + '（80の近く）');
      } else {
        const halve = !ignoreHalf && cur[to] >= config.halfGrowthAt;
        if (halve) halvedSeen += 1;
        const f = fits(halve);
        assert.ok(f.ok, s.mode + ':' + s.seed + ' 量 ' + f.raw + ' ' + e.tier);
      }
      cur[to] += e.overflow.amount;
      seen += 1;
    }
    // あふれは reelStopped の growth に入らない（atCeiling のリールの growth は 0。回した先のリールの growth はそのリールの伸びだけ）
    for (const f of flows) assert.strictEqual(f.growth, 0);
  }
  assert.ok(seen > 100, 'あふれが少ない: ' + seen);
  assert.ok(halvedSeen > 0, '80以上へのあふれ（半減）が出ていない');
});

// D-152 (1)（回11 の qa の所見 L5）：あふれの量が小数2桁で0になるとき { to, amount: 0 } と出していた。いまは null（行き先なしと同じ）。
// 出す値だけで、能力に足す値は変えない（量0の行き先の能力も、その手のあとの state は直す前と同じ）
test('あふれ：出る overflow の量はいつも0より大きい。量が0になるときは null（D-152 (1)）', () => {
  let flows = 0;
  for (const s of collect()) {
    for (const e of s.out.events) {
      if (e.type !== 'reelStopped' || !e.overflow) continue;
      flows += 1;
      assert.ok(e.overflow.amount > 0, s.mode + ':' + s.seed + ' 量0のあふれ ' + J(e.overflow));
      assert.ok(config.abilityKeys.indexOf(e.overflow.to) >= 0, J(e.overflow));
    }
  }
  assert.ok(flows > 100, 'あふれが少ない: ' + flows);
});

test('あふれ：量が小数2桁で0になる形（行き先の残りが0.005未満）では overflow は null（能力に足す値は前と同じ。回11b の指紋の段で state が同じことを確かめた）', () => {
  // 選手を作ったところから、パワーだけ天井の0.001手前、ほかは天井ちょうどにして、1期回す。
  // パワーのリールが空振りでなければパワーは天井に届く。天井に着いていたリールのあふれは、残りが0.001のパワーへ回るか（量0）、
  // パワーが天井に届いたあとなら行き先がない。どちらでも overflow は null。ここではパワーのリールが空振りの形（行き先はパワー、量0.001）を見る
  let checked = 0;
  for (let seed = 1; seed <= 40 && checked < 5; seed += 1) {
    let st = Dopa.engine.create({ seed, mode: 'normal', saved: [] });
    st = Dopa.engine.apply(st, { type: 'chooseMode', mode: 'normal' }).state;
    st = Dopa.engine.apply(st, { type: 'createBoxer', name: 'あふれ' + seed, style: 'fighter' }).state;
    while (st.phase !== 'term') {
      const acts = Dopa.engine.actions(st).filter((a) => a.type !== 'back' && a.type !== 'quit');
      st = Dopa.engine.apply(st, acts[0]).state;
    }
    const probe = JSON.parse(J(st));
    for (const k of config.abilityKeys) probe.abilities[k] = Dopa.boxer.ceilingOf(probe, k);
    probe.abilities.power -= 0.001;
    const spin = Dopa.engine.actions(probe).find((a) => a.type === 'spin');
    const out = Dopa.engine.apply(probe, spin);
    const reels = out.events.filter((e) => e.type === 'reelStopped');
    const powerReel = reels.find((e) => e.ability === 'power');
    // パワーのリールが空振りで、ほかに当たった天井のリールがある形だけを見る（あふれの行き先がパワーで、量が0.001）
    if (powerReel.tier !== 'none' || !reels.some((e) => e.atCeiling && e.tier !== 'none')) continue;
    for (const e of reels) assert.strictEqual(e.overflow, null, 'seed=' + seed + ' ' + J(e));
    checked += 1;
  }
  assert.ok(checked > 0, '量0のあふれの形が作れなかった');
});

// D-198 (4)（M7 の T-721 の残り）：能力は小数の足し算なので、天井73 に着いたはずの能力が 72.99999999999999 になることがある。
// 差が config.ceilings.eps 未満なら着いたとみなす。伸び0と atCeiling・あふれの行き先・試合の伸び・view の印が、同じ1つの判定を通る
test('MAX の端数：天井との差が10のマイナス9乗より小さければ「着いた」。リール・あふれ・試合の伸び・view が同じ判定で、値は天井を超えない', () => {
  assert.strictEqual(config.ceilings.eps, 1e-9);
  const terms = [];
  for (const mode of MODES) {
    for (let seed = 1; seed <= 6; seed += 1) {
      play(seed, mode, (before, action) => {
        if (action.type === 'spin') terms.push(before);
      });
    }
  }
  const make = (st, gapOf) => {
    const probe = JSON.parse(J(st));
    for (const k of config.abilityKeys) probe.abilities[k] = Dopa.boxer.ceilingOf(probe, k) - gapOf(k);
    return probe;
  };
  const spin = (st) => Dopa.engine.apply(st, { type: 'spin' });
  const same = (a, b) => assert.strictEqual(J(a), J(b));
  const seen = { max: 0, overflow: 0, fight: 0, near: 0 };
  for (const st of terms) {
    // パワーだけ残りがあり、ほかは天井ちょうど／天井のすぐ下（端数）。端数のほうも、天井ちょうどと同じ結果になる
    const exact = make(st, (k) => (k === 'power' ? 20 : 0));
    const under = make(st, (k) => (k === 'power' ? 20 : 1e-10));
    const v = Dopa.engine.view(under).abilities;
    for (const a of v) {
      assert.strictEqual(a.atCeiling, a.key !== 'power', a.key);
      if (a.potential) assert.strictEqual(a.potential.max, a.atCeiling, a.key);
    }
    const a = spin(exact);
    const b = spin(under);
    const reels = (out) => out.events.filter((e) => e.type === 'reelStopped').map((e) => [e.ability, e.tier, e.growth, e.atCeiling, e.overflow, e.floored]);
    same(reels(b), reels(a));
    for (const e of b.events) {
      if (e.type !== 'reelStopped' || !e.atCeiling) continue;
      seen.max += 1;
      assert.strictEqual(e.growth, 0);
      if (e.overflow) {
        seen.overflow += 1;
        // その期に〇〇の才を覚えると、天井が上がった能力が行き先になることがある（天井ちょうどと同じ行き先なのは、上で見た）
        if (!b.events.some((x) => x.type === 'perkGained')) assert.strictEqual(e.overflow.to, 'power');
      }
    }
    // 試合の伸びも、着いている能力には入らない（天井ちょうどと同じ値になる）
    const fights = (out) => out.events.filter((e) => e.type === 'fightResult' && e.growth).map((e) => e.growth);
    same(fights(b), fights(a));
    seen.fight += fights(b).length;
    same(b.state.abilities, a.state.abilities);
    for (const k of config.abilityKeys) assert.ok(b.state.abilities[k] <= Dopa.boxer.ceilingOf(b.state, k), k + ' が天井を超えた');

    // 全部が端数なら、あふれの行き先はない（その期に〇〇の才を覚えると天井が上がって行き先ができるので、その期は見ない）
    const all = spin(make(st, () => 1e-10)).events;
    if (!all.some((e) => e.type === 'perkGained')) {
      for (const e of all) if (e.type === 'reelStopped') assert.ok(e.atCeiling && e.overflow === null, J(e));
    }

    // 差が1e-9 より大きければ、まだ着いていない
    for (const e of spin(make(st, () => 1e-8)).events) {
      if (e.type !== 'reelStopped') continue;
      assert.strictEqual(e.atCeiling, false);
      seen.near += 1;
    }
  }
  assert.ok(seen.max > 500 && seen.overflow > 100 && seen.fight > 50 && seen.near > 500, J(seen));
});

test('あふれの量が view.abilities[].delta に入る（試合も怪我も劣化もない期で、delta は reelStopped の growth とあふれの和）', () => {
  let checked = 0;
  for (const s of collect()) {
    const ev = s.out.events;
    const fr = ev.find((e) => e.type === 'fightResult');
    if (!fr || fr.result !== 'noFight' || ev.some((e) => e.type === 'declined')) continue;
    const reels = ev.filter((x) => x.type === 'reelStopped');
    if (!reels.some((x) => x.overflow)) continue;
    const add = {};
    for (const key of config.abilityKeys) add[key] = 0;
    for (const e of reels) {
      add[e.ability] += e.growth;
      if (e.overflow) add[e.overflow.to] += e.overflow.amount;
    }
    const v = Dopa.engine.view(s.out.state);
    for (const a of v.abilities) {
      const want = s.out.state.abilities[a.key] - s.before.abilities[a.key];
      assert.ok(Math.abs(want - add[a.key]) < 0.05, a.key + ' ' + want + ' ' + add[a.key]);
      assert.strictEqual(a.delta, Dopa.util.show(s.out.state.abilities[a.key]) - Dopa.util.show(s.before.abilities[a.key]));
    }
    checked += 1;
  }
  assert.ok(checked > 3, '試合のない期のあふれが少ない: ' + checked);
});

test('特大以上の当たりは、天井の手前なら最低 +1・+2・+3（倍率のあと。天井で切れる分は切れる）。下限が効いたら floored', () => {
  let floored = 0;
  let huge = 0;
  for (const s of collect()) {
    for (const e of s.out.events.filter((x) => x.type === 'reelStopped')) {
      const floor = config.ceilings.floors[e.tier];
      if (floor === undefined) {
        assert.strictEqual(e.floored, false);
        continue;
      }
      if (e.atCeiling) continue;
      huge += 1;
      const cap = Dopa.boxer.ceilingOf(s.before, e.ability);
      const room = cap - s.before.abilities[e.ability];
      assert.ok(e.growth >= Math.min(floor, room) - EPS, s.mode + ':' + s.seed + ' ' + e.tier + ' ' + e.growth);
      if (e.floored) {
        floored += 1;
        assert.ok(Math.abs(e.growth - Math.min(floor, room)) < EPS, e.growth + ' ' + floor + ' ' + room);
      }
    }
  }
  assert.ok(huge > 100, '特大以上が少ない: ' + huge);
  assert.ok(floored > 0, '下限が一度も効いていない');
});

test('リールの伸びに帯の倍率がかかる（同じ役・同じ素の伸びなら、得意 ×1.1・苦手 ×0.75 の比）', () => {
  // 1つの期の中で、半減も天井も下限もない「小」（素の伸び1）のリールどうしを比べる
  let pairs = 0;
  for (const s of collect()) {
    const small = s.out.events.filter((x) => x.type === 'reelStopped' && x.tier === 'small' && !x.halved && !x.atCeiling && !x.floored);
    const ok = small.filter((x) => {
      const cap = Dopa.boxer.ceilingOf(s.before, x.ability);
      return s.before.abilities[x.ability] + x.growth < cap - EPS;
    });
    if (ok.length < 2) continue;
    const per = ok.map((x) => x.growth / config.ceilings.rates[Dopa.boxer.bandOf(s.before.boxer.style, x.ability)]);
    for (const p of per) assert.ok(Math.abs(p - per[0]) < 0.03, J(per));
    pairs += 1;
  }
  assert.ok(pairs > 50, pairs);
});

test('試合の伸びに帯の倍率がかかり、天井に着いた能力に当たった分は捨てる（fightResult.growth は天井で止めたあと）', () => {
  let checked = 0;
  let discarded = 0;
  for (const s of collect()) {
    const fr = s.out.events.find((e) => e.type === 'fightResult' && e.growth);
    if (!fr) continue;
    // 同じ操作の中で試合のあとに能力が下がった（期の終わりの劣化）ときは、操作のあとの能力から試合の直後の能力を
    // 戻せないので数えない（T-604a で試合の結果が変わり、劣化の期に天井の手前と見誤るシードが出た）
    if (s.out.events.some((e) => e.type === 'declined')) continue;
    // 試合のあとに特殊能力を覚えたとき（〇〇の才なら天井が上がる）は、試合の時の天井を操作のあとの state から作れないので数えない
    const after = s.out.events.slice(s.out.events.indexOf(fr));
    if (after.some((e) => e.type === 'perkGained' || e.type === 'perkOvercome')) continue;
    const st = s.out.state;
    // 試合の伸びの元：天井にも半減にもかからない能力の growth / 帯の倍率 は同じ
    const per = [];
    for (const key of config.abilityKeys) {
      const g = fr.growth[key];
      const cap = Dopa.boxer.ceilingOf(st, key);
      if (g === 0) {
        discarded += 1;
        continue;
      }
      // 能力は天井を超えない
      assert.ok(st.abilities[key] <= cap + 1e-9);
      const afterFight = st.abilities[key];
      const beforeFight = afterFight - g;
      // growth は小数2桁に丸めてあるので、戻した試合の前の値が80の手前 EPS 以内なら、80以上（半減）だったかもしれず数えない
      // （M6 の T-605 で試合の結果が変わり、試合の前が 80.00x の能力のシードが出た）
      if (beforeFight >= config.halfGrowthAt - EPS || afterFight >= cap - EPS) continue;
      per.push(g / config.ceilings.rates[Dopa.boxer.bandOf(st.boxer.style, key)]);
    }
    if (per.length >= 2) {
      for (const p of per) assert.ok(Math.abs(p - per[0]) < 0.03, J(per));
      checked += 1;
    }
  }
  assert.ok(checked > 100, checked);
  assert.ok(discarded > 0, '天井で捨てた試合の伸びがない');
});

test('〇〇の才を持っている間、その能力の天井 +5（上限100）。あとで覚えると、MAX だった能力が MAX でなくなる', () => {
  const st = created(7, 'normal', 'fighter');
  const key = 'speed';
  const talent = config.perks.talents.find((t) => t.ability === key).key;
  st.perks = st.perks.filter((p) => p !== talent);
  const base = st.boxer.ceilings[key];
  assert.strictEqual(Dopa.boxer.ceilingOf(st, key), Math.min(base, config.abilityCap));
  st.abilities[key] = base;
  let v = Dopa.engine.view(st).abilities.find((a) => a.key === key);
  assert.strictEqual(v.atCeiling, true);
  assert.strictEqual(v.ceiling, base);
  st.perks.push(talent);
  assert.strictEqual(Dopa.boxer.ceilingOf(st, key), Math.min(base + config.ceilings.talent, config.abilityCap));
  v = Dopa.engine.view(st).abilities.find((a) => a.key === key);
  assert.strictEqual(v.atCeiling, false);
  assert.strictEqual(v.ceiling, Math.min(base + 5, 100));
  // 上限100
  st.boxer.ceilings[key] = 98;
  assert.strictEqual(Dopa.boxer.ceilingOf(st, key), 100);
  // 天井を持たない state（M6 の前の形）は全体の上限
  const old = JSON.parse(J(st));
  delete old.boxer.ceilings;
  assert.strictEqual(Dopa.boxer.ceilingOf(old, key), config.abilityCap);
});

test('view.abilities[]：既存の項目のあとに ceiling・ceilingRank・atCeiling・band（局面 created から）', () => {
  const st = created(3, 'veryEasy', 'boxer');
  const v = Dopa.engine.view(st);
  assert.strictEqual(v.phase, 'created');
  for (const a of v.abilities) {
    assert.deepStrictEqual(Object.keys(a), ['key', 'label', 'value', 'rank', 'delta', 'ceiling', 'ceilingRank', 'atCeiling', 'band', 'potential']);
    assert.strictEqual(a.ceiling, Dopa.boxer.ceilingOf(st, a.key));
    // 回17b（D-156 (1)）から、80以上は伸びしろの細かい段（config.ceilings.rankSteps）の字
    assert.strictEqual(a.ceilingRank, Dopa.util.ceilingRankOf(a.ceiling));
    assert.ok(config.ceilings.rankSteps.concat(config.ranks).some((r) => r.rank === a.ceilingRank));
    assert.strictEqual(a.atCeiling, st.abilities[a.key] >= a.ceiling);
    assert.strictEqual(a.band, config.ceilings.byStyle.boxer[a.key]);
  }
});

test('得意と苦手の差が残る：同じシードでスタイルだけ変えると、引退時の帯の得意と苦手の能力の平均の差が大きい', () => {
  for (const mode of MODES) {
    for (const style of config.styles.map((s) => s.key)) {
      let strong = 0;
      let weak = 0;
      let ns = 0;
      let nw = 0;
      for (let seed = 1; seed <= 30; seed += 1) {
        const pick = Dopa.rng.create(seed);
        let st = Dopa.engine.create({ seed, mode, saved: [] });
        while (st.phase !== 'result') {
          const usable = Dopa.engine.actions(st).filter((a) => a.type !== 'back' && a.type !== 'quit');
          let action;
          if (st.phase === 'mode') action = { type: 'chooseMode', mode };
          else if (st.phase === 'create') action = { type: 'createBoxer', name: '', style };
          else if (st.phase === 'advice') action = { type: 'answer', yes: true };
          else action = usable[pick.int(usable.length)];
          st = Dopa.engine.apply(st, action).state;
        }
        for (const key of config.abilityKeys) {
          const band = config.ceilings.byStyle[style][key];
          if (band === 'strong') {
            strong += st.abilities[key];
            ns += 1;
          } else if (band === 'weak' || band === 'weakish') {
            weak += st.abilities[key];
            nw += 1;
          }
        }
      }
      assert.ok(strong / ns - weak / nw >= 10, mode + ' ' + style + ' ' + (strong / ns - weak / nw));
    }
  }
});

// ---------------------------------------------------------------------------
// モードを2つに（M6-1）
// ---------------------------------------------------------------------------

test('モードは2つ：actions と view.choices は通常・接待の2つで、abilityCap はない', () => {
  const st = Dopa.engine.create({ seed: 1 });
  assert.deepStrictEqual(plain(Dopa.engine.actions(st).filter((a) => a.type === 'chooseMode').map((a) => a.mode)), ['normal', 'veryEasy']);
  const v = Dopa.engine.view(st);
  assert.deepStrictEqual(plain(v.choices), plain(config.modes.map((m) => ({ key: m.key, label: m.label, note: m.note }))));
  assert.deepStrictEqual(plain(v.choices.map((c) => c.label)), ['通常', '接待']);
});

test("'easy'（前の接待）は veryEasy として扱う：create・chooseMode・Dopa.sim。新しいゲームの state.mode が 'easy' にならない", () => {
  const a = Dopa.engine.create({ seed: 5, mode: 'easy' });
  assert.strictEqual(a.mode, 'veryEasy');
  const out = Dopa.engine.apply(a, { type: 'chooseMode', mode: 'easy' });
  assert.ok(!out.events.some((e) => e.type === 'rejected'));
  assert.strictEqual(out.state.mode, 'veryEasy');
  assert.strictEqual(Dopa.engine.view(out.state).modeLabel, '接待');
  // 読み替えたあとは veryEasy と1文字も違わない
  const viaEasy = play(11, 'easy');
  const direct = play(11, 'veryEasy');
  assert.strictEqual(J(viaEasy), J(direct));
  // 知らないキーは今までどおりはじく
  const bad = Dopa.engine.apply(a, { type: 'chooseMode', mode: 'hard' });
  assert.ok(bad.events.some((e) => e.type === 'rejected' && e.reason === 'unknownMode'));
  assert.strictEqual(Dopa.engine.create({ seed: 1, mode: 'hard' }).mode, 'normal');
  // Dopa.sim の mode も読み替える
  const row = Dopa.sim.playOne({ seed: 3, mode: 'easy' });
  assert.strictEqual(row.mode, 'veryEasy');
  assert.strictEqual(J(row), J(Dopa.sim.playOne({ seed: 3, mode: 'veryEasy' })));
  // 読み替えの口は1つ
  assert.strictEqual(Dopa.util.resolveMode('easy'), 'veryEasy');
  assert.strictEqual(Dopa.util.resolveMode('normal'), 'normal');
  assert.strictEqual(Dopa.util.resolveMode('hard'), null);
});

test('Dopa.save.modeLabel：config.modes → legacyModes の順。古い easy は「旧接待」、なければ空文字', () => {
  assert.strictEqual(Dopa.save.modeLabel('normal'), '通常');
  assert.strictEqual(Dopa.save.modeLabel('veryEasy'), '接待');
  assert.strictEqual(Dopa.save.modeLabel('easy'), '旧接待');
  assert.strictEqual(Dopa.save.modeLabel('hard'), '');
  assert.strictEqual(Dopa.save.modeLabel(undefined), '');
});

// ---------------------------------------------------------------------------
// 保存（M6-10）：形は変えない。古い記録（easy・天井のない記録）が読める
// ---------------------------------------------------------------------------

test('保存の記録の形は変えない（天井を足さない）', () => {
  const end = play(9, 'normal');
  const row = Dopa.save.toRecord(end);
  if (!row) return;
  assert.ok(!('ceilings' in row));
  assert.ok(!J(row).includes('ceiling'));
});

test('古い記録（mode: easy）を読んでも、名鑑の集計と先輩選択が動き、先輩の評価は今までどおり（最高位の補正なし）', () => {
  const ends = [];
  for (let seed = 9000; ends.length < 3 && seed < 9100; seed += 1) {
    const end = play(seed, 'normal');
    const row = Dopa.save.toRecord(end);
    if (row) ends.push(row);
  }
  const old = ends.map((r, i) => Object.assign({}, r, { id: 'old' + i, mode: i === 0 ? 'easy' : r.mode }));
  const parsed = Dopa.save.parse(Dopa.save.serialize(old));
  assert.strictEqual(parsed.records.length, old.length);
  assert.strictEqual(parsed.broken, 0);
  const sum = Dopa.save.summary(old);
  assert.strictEqual(sum.count, old.length);
  assert.ok(old.every((r) => Dopa.save.isValid(r)));
  assert.strictEqual(Dopa.save.modeLabel(old[0].mode), '旧接待');
  // 先輩選択まで進めて、古い記録を選べる
  let st = Dopa.engine.create({ seed: 4, mode: 'normal', saved: old });
  st = Dopa.engine.apply(st, { type: 'chooseMode', mode: 'normal' }).state;
  st = Dopa.engine.apply(st, { type: 'createBoxer', name: '後輩', style: 'boxer' }).state;
  st = Dopa.engine.apply(st, { type: 'next' }).state;
  st = Dopa.engine.apply(st, { type: 'chooseWeightClass', weightClass: Dopa.weight.selectable(st.boxer.fitClasses)[0] }).state;
  const v = Dopa.engine.view(st);
  assert.strictEqual(v.choices.length, old.length);
  const out = Dopa.engine.apply(st, { type: 'chooseSeniors', ids: old.map((r) => r.id) });
  assert.ok(!out.events.some((e) => e.type === 'rejected'));
  // senior.evaluationScore の record.mode === 'normal' の扱いは変えない（easy の記録は最高位の補正なし）
  const withEasy = Dopa.senior.evaluationScore(Object.assign({}, old[1], { mode: 'easy' }));
  const withVery = Dopa.senior.evaluationScore(Object.assign({}, old[1], { mode: 'veryEasy' }));
  assert.strictEqual(withEasy, withVery);
});

test('view を何回呼んでも乱数の位置と state は変わらない（天井の項目を足したあとも）', () => {
  for (let seed = 1; seed <= 4; seed += 1) {
    play(seed, MODES[seed % 2], (before, action, out) => {
      const text = J(out.state);
      Dopa.engine.view(out.state);
      Dopa.engine.view(out.state);
      assert.strictEqual(J(out.state), text);
    });
  }
});
