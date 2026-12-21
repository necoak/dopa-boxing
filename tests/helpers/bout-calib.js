'use strict';
// ラウンドで回す試合の較正を測る道具（M6 の T-604a。docs/backlog.md M6 の T-604a の完了条件3）。
// tests/engine/bout.test.js の較正のテストと tools/sim.mjs の参考の表、スクラッチパッドの合わせ直しの道具が使う。
// 試合力の差ごとに Dopa.bout.run を回し、勝ち・負け・引き分けと決着の形を数える。目標は logistic(差, config.fight.logisticScale)。
//
// 自分の能力の形（own）：
//   'opp'       自分も相手と同じ「相手の形」（Dopa.bout.opponentAbilities）。試合力は 55〜95 を回す
//   'flat75' など 全部が同じ値（'flat' のあとの数）
//   { fighter: {...}, boxer: {...}, boxerFighter: {...} }  スタイルごとの能力（天井の山など）。試合力はその合成
// 相手はいつも「相手の形」で、試合力は 自分の試合力 − 差。

const DIFFS = [-12, -8, -5, -3, 0, 3, 5, 8, 12];
// 実際のプロの試合のラウンド数の割合に近い並び（T-602 の calib.js と同じ：4・6・10・12）
const MIXED_ROUNDS = [4, 6, 10, 10, 12, 12, 12];
const STYLES = ['fighter', 'boxer', 'boxerFighter'];
const WEIGHTS = ['minimum', 'fly', 'bantam', 'feather', 'light', 'welter', 'middle'];

function flat(v) {
  return { power: v, speed: v, technique: v, defense: v, stamina: v, toughness: v, recovery: v };
}

// options: { diffs, rounds（配列。順に回す）, n（差ごとの試合数）, seed, own, ownStyles }
function measure(Dopa, options) {
  const o = options || {};
  const diffs = o.diffs || DIFFS;
  const roundsList = o.rounds || MIXED_ROUNDS;
  const n = o.n || 2000;
  const ownStyles = o.ownStyles || STYLES;
  const own = o.own || 'opp';
  const L = (d) => Dopa.util.logistic(d, Dopa.config.fight.logisticScale);
  const rng = Dopa.rng.create(o.seed === undefined ? 12345 : o.seed);
  const rows = [];
  for (const d of diffs) {
    const c = { diff: d, n: 0, w: 0, l: 0, draw: 0, koWin: 0, tkoWin: 0, koLoss: 0, tkoLoss: 0, decisionWin: 0, decisionLoss: 0, target: L(d) };
    for (let i = 0; i < n; i += 1) {
      const rounds = roundsList[i % roundsList.length];
      const ownStyle = ownStyles[i % ownStyles.length];
      const oppStyle = STYLES[Math.floor(i / 3) % 3];
      const weightClass = WEIGHTS[i % WEIGHTS.length];
      let abilities;
      let power;
      if (own === 'opp') {
        power = 55 + (i % 5) * 10;
        abilities = Dopa.bout.opponentAbilities(rng, power, ownStyle, rounds);
      } else {
        abilities = typeof own === 'string' ? flat(Number(own.replace('flat', ''))) : own[ownStyle];
        power = Dopa.bout.composite(abilities, ownStyle, rounds);
      }
      const oppPower = power - d;
      const opp = Dopa.bout.opponentAbilities(rng, oppPower, oppStyle, rounds);
      const out = Dopa.bout.run(Dopa.rng.create(rng.int(4294967296)), {
        rounds,
        weightClass,
        own: { power, abilities, skills: o.skills || [], perks: [] },
        opponent: { power: oppPower, abilities: opp, skills: [], perks: [] },
      });
      c.n += 1;
      c[out.key] += 1;
      if (out.won) c.w += 1;
      else if (out.lost) c.l += 1;
    }
    c.winRate = c.w / c.n;
    c.drawRate = c.draw / c.n;
    c.koRate = (c.koWin + c.tkoWin + c.koLoss + c.tkoLoss) / c.n;
    c.gap = c.winRate - c.target;
    rows.push(c);
  }
  return rows;
}

function worstGap(rows) {
  let w = 0;
  for (const r of rows) w = Math.max(w, Math.abs(r.gap));
  return w;
}

module.exports = { measure, worstGap, flat, DIFFS, MIXED_ROUNDS, STYLES };
