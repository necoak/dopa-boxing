'use strict';
// 必殺技の効きの測り（M6 の T-605。不変条件 I22。docs/backlog.md M6 の主な設計 H）。
// 試合力80どうし（差 diff）の試合を n 試合回し、技を持たせた試合と、技を外した同じ試合（同じ能力の形・同じ試合の種）の
// 勝率の差と、1試合の技の発動の平均を返す。tools/sim.mjs と tests/engine/skills.test.js が同じこの道具を使う。
// 乱数は Dopa.rng（シード付き）だけ。本の乱数とは関係がない。

const STYLES = ['fighter', 'boxer', 'boxerFighter'];
const WEIGHTS = ['minimum', 'fly', 'bantam', 'feather', 'light', 'welter', 'middle'];
// ラウンド数のまぜ方（プロの試合の種類の並びに近い形。4・6回戦は少なめ、10・12回戦を多め）
const ROUNDS = [4, 6, 10, 10, 12, 12, 12];
const POWER = 80;

// n 試合の組（能力の形と試合の種）を作る。技のあり・なしで同じ組を使う
function makeCases(Dopa, diff, n, seed) {
  const rng = Dopa.rng.create(seed);
  const out = [];
  for (let i = 0; i < n; i += 1) {
    const rounds = ROUNDS[i % ROUNDS.length];
    const own = Dopa.bout.opponentAbilities(rng, POWER, STYLES[i % 3], rounds);
    const opp = Dopa.bout.opponentAbilities(rng, POWER - diff, STYLES[Math.floor(i / 3) % 3], rounds);
    out.push({ rounds, weightClass: WEIGHTS[i % WEIGHTS.length], own, opp, seed: rng.int(4294967296) });
  }
  return out;
}

function runCases(Dopa, cases, skills, diff) {
  let w = 0;
  let uses = 0;
  for (const c of cases) {
    const r = Dopa.bout.run(Dopa.rng.create(c.seed), {
      rounds: c.rounds,
      weightClass: c.weightClass,
      own: { power: POWER, abilities: c.own, skills, perks: [] },
      opponent: { power: POWER - diff, abilities: c.opp, skills: [], perks: [] },
    });
    if (r.won) w += 1;
    for (const k of Object.keys(r.uses.own)) uses += r.uses.own[k];
  }
  return { win: w / cases.length, uses: uses / cases.length };
}

// skills（キーの配列）の効き：{ gain（勝率の差。0〜1）, uses（1試合の発動の平均）, base（技なしの勝率）}
function effect(Dopa, skills, options) {
  const o = options || {};
  const diff = o.diff || 0;
  const n = o.n || 4000;
  const cases = makeCases(Dopa, diff, n, o.seed || 20261221);
  const base = runCases(Dopa, cases, [], diff);
  const got = runCases(Dopa, cases, skills, diff);
  return { gain: got.win - base.win, uses: got.uses, base: base.win };
}

// いくつもの技の組の効きを、同じ組（技なしは1回だけ回す）で測る。list は技のキーの配列の配列
function effectMany(Dopa, list, options) {
  const o = options || {};
  const diff = o.diff || 0;
  const cases = makeCases(Dopa, diff, o.n || 4000, o.seed || 20261221);
  const base = runCases(Dopa, cases, [], diff);
  return list.map((skills) => {
    const got = runCases(Dopa, cases, skills, diff);
    return { skills, gain: got.win - base.win, uses: got.uses, base: base.win };
  });
}

// 系統ごとに1つずつの3つの組の全部（攻撃 × 守り × メンタル。「超」も入れる）
function triples(Dopa) {
  const by = { attack: [], guard: [], mental: [] };
  for (const s of Dopa.config.skills) by[s.line].push(s.key);
  const out = [];
  for (const a of by.attack) for (const g of by.guard) for (const m of by.mental) out.push([a, g, m]);
  return out;
}

module.exports = { effect, effectMany, triples, POWER };
