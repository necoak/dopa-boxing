'use strict';
// M6 の回11（qa）：試合のラウンド計算の独立な検査。D-144 (1)（ユーザーの答え「勝ち負けは、手数や被弾数やダウン数です」）。
//
// tests/engine/bout.test.js（dev-engine）とは別に、`docs/game-design.md` 8節「勝敗の決め方」と `docs/api.md` 7節 M6-5 の文から
// 期待値を決め、エンジンを `Dopa.engine.apply` の操作だけで動かして、イベント（fightStarted・fightRound・fightResult）だけを読んで
// 計算し直す（エンジンの bout.js の関数や内部の値は使わない。使うのは config の重み〔ラウンドの印の downWeight・evenMargin・
// 判定の landedMargin・スタミナ切れの gassedBelow〕と、技の1試合の回数 uses だけ）。シードは dev-engine の 1〜120 と重ならない 3001〜。
//
// 確かめること：
//  1. ラウンドの印：winner が、両者の当てた数の差とダウンの差だけで計算し直した値と100%一致（五分の境目を含む）
//  2. 決着：KO・TKO は最後の行に負けた側のダウン・体力0・fightResult.rounds が最後の行の round、途中の行に決着の印がない。
//     判定は 取ったラウンドの数 → 奪われたダウン → 当てた数の合計の差 → 引き分け の順で計算し直した結果と一致。
//     結果の勝ち負けと戦績の増え方が合う
//  3. ゲージ：体力は被弾でだけ減り（相手が当てていなければ減らない）、立ち直りの技（超タフネス・不死鳥）でだけ増える。
//     勝ったラウンドのメンタルは平均で上がり、取られたラウンドは下がる。スタミナ切れの印は初めて下回った1回だけ
//  4. 必殺技：発動は自分だけ・持っていた技だけ・1試合の回数以内。happenings の並び
//  5. 下馬評の当たり：試合の最初の下馬評（card.odds.chance）と実際の勝率が、帯ごとに近い

const test = require('node:test');
const assert = require('node:assert');
const { loadEngine } = require('../helpers/engine.js');
const { playGame, boutsOf } = require('./m6-play.js');

const Dopa = loadEngine();
const config = Dopa.config;
const B = config.fight.bout;
const MODES = ['normal', 'veryEasy'];
const SEEDS_FROM = 3001;
const SEEDS_TO = 3180;
const SIDES = ['own', 'opponent'];
const other = (side) => (side === 'own' ? 'opponent' : 'own');

// 勝ち・負け・引き分け（結果のキーの名前から。config.fight.results の outcome を使わない）
const OUTCOME = { koWin: 'win', tkoWin: 'win', decisionWin: 'win', draw: 'draw', decisionLoss: 'loss', tkoLoss: 'loss', koLoss: 'loss' };
const ENDS_EARLY = ['koWin', 'tkoWin', 'koLoss', 'tkoLoss'];

// 通しプレイで試合を集める
let cache = null;
function collect() {
  if (cache) return cache;
  const bouts = [];
  const amateur = { count: 0, withRounds: 0 };
  for (const mode of MODES) {
    for (let seed = SEEDS_FROM; seed <= SEEDS_TO; seed += 1) {
      playGame(Dopa, seed, mode, (before, action, out) => {
        for (const e of out.events) {
          if (e.type === 'fightStarted' && !e.gauges) amateur.count += 1;
          if (e.type === 'fightRound' && !out.events.some((x) => x.type === 'fightStarted' && x.gauges)) amateur.withRounds += 1;
        }
        for (const b of boutsOf(out.events)) {
          b.where = mode + ':' + seed + ' term=' + before.term;
          b.mode = mode;
          b.skillsBefore = (before.boxer && before.boxer.skills) || [];
          b.recordBefore = Object.assign({}, before.career.record);
          bouts.push(b);
        }
      });
    }
  }
  cache = { bouts, amateur };
  return cache;
}

// ラウンドの印（企画書8節 3：両者の当てた数の差とダウンの差だけ。api.md M6-5 の式）
function markOf(row) {
  const score = row.own.landed - row.opponent.landed + B.mark.downWeight * (row.opponent.down - row.own.down);
  if (Math.abs(score) < B.mark.evenMargin) return 'even';
  return score > 0 ? 'own' : 'opponent';
}

// 判定（企画書8節 4：取ったラウンドの数 → 奪われたダウンの少ない方 → 当てた数の合計の差が landedMargin 以上なら多い方 → 引き分け）
function decisionOf(rows) {
  const won = { own: 0, opponent: 0 };
  const downs = { own: 0, opponent: 0 };
  const landed = { own: 0, opponent: 0 };
  for (const r of rows) {
    const mark = markOf(r);
    if (mark !== 'even') won[mark] += 1;
    for (const s of SIDES) {
      downs[s] += r[s].down;
      landed[s] += r[s].landed;
    }
  }
  if (won.own !== won.opponent) return won.own > won.opponent ? 'decisionWin' : 'decisionLoss';
  if (downs.own !== downs.opponent) return downs.own < downs.opponent ? 'decisionWin' : 'decisionLoss';
  if (Math.abs(landed.own - landed.opponent) >= B.decision.landedMargin) return landed.own > landed.opponent ? 'decisionWin' : 'decisionLoss';
  return 'draw';
}

test('集めた試合：プロの試合が5000以上あり、アマの大会には fightRound がなく、決着の形（KO・TKO・判定・引き分け）が全部出ている', () => {
  const { bouts, amateur } = collect();
  assert.ok(bouts.length >= 5000, '試合が少ない: ' + bouts.length);
  assert.ok(amateur.count > 100, 'アマの大会が出ていない: ' + amateur.count);
  assert.strictEqual(amateur.withRounds, 0, 'アマの大会に fightRound が出た（企画書8節 8：アマの大会は今のまま）');
  const seen = {};
  for (const b of bouts) seen[b.result.result] = (seen[b.result.result] || 0) + 1;
  for (const key of Object.keys(OUTCOME)) assert.ok(seen[key] > 0, key + ' が1つも出ていない: ' + JSON.stringify(seen));
});

test('ラウンドの形：1から続く番号で、試合のラウンド数以内。手数は当てた数以上、ダウンは0以上の整数、ゲージは0〜100の整数（api.md M6-5）', () => {
  for (const b of collect().bouts) {
    assert.ok(b.rows.length >= 1 && b.rows.length <= b.started.rounds, b.where + ' ラウンドの数 ' + b.rows.length + '/' + b.started.rounds);
    b.rows.forEach((r, i) => {
      assert.strictEqual(r.round, i + 1, b.where + ' ラウンドの番号');
      assert.deepStrictEqual(Object.keys(r), ['type', 'round', 'own', 'opponent', 'winner', 'happenings'], b.where);
      for (const s of SIDES) {
        assert.deepStrictEqual(Object.keys(r[s]), ['punches', 'landed', 'down', 'hp', 'stamina', 'mental'], b.where);
        for (const k of Object.keys(r[s])) assert.ok(Number.isInteger(r[s][k]) && r[s][k] >= 0, b.where + ' ' + s + '.' + k + '=' + r[s][k]);
        assert.ok(r[s].landed <= r[s].punches, b.where + ' 当てた数が手数を超えた');
        for (const k of ['hp', 'stamina', 'mental']) assert.ok(r[s][k] <= 100, b.where + ' ' + s + '.' + k + ' が100を超えた');
      }
    });
  }
});

test('(1) ラウンドの印：winner は、両者の当てた数の差とダウンの差だけから計算し直した値と、全部のラウンドで一致する', () => {
  let rows = 0;
  const seen = { own: 0, opponent: 0, even: 0 };
  for (const b of collect().bouts) {
    for (const r of b.rows) {
      assert.strictEqual(r.winner, markOf(r), b.where + ' ' + r.round + 'R ' + JSON.stringify([r.own.landed, r.opponent.landed, r.own.down, r.opponent.down]));
      seen[r.winner] += 1;
      rows += 1;
    }
  }
  assert.ok(rows > 40000, String(rows));
  // 3つとも出ている（五分は少ないがある）。ダウンを奪ったラウンドは、当てた数が少なくても取れる（ダウンの重み）
  for (const k of Object.keys(seen)) assert.ok(seen[k] > 500, k + ' が少ない: ' + JSON.stringify(seen));
});

test('(1) ダウンの重み：ダウンを奪った側が、当てた数で負けているのに取ったラウンドが出る。当てた数だけでは決まらない', () => {
  let flipped = 0;
  for (const b of collect().bouts) {
    for (const r of b.rows) {
      const diff = r.own.landed - r.opponent.landed;
      if (r.winner === 'own' && diff < 0) flipped += 1;
      if (r.winner === 'opponent' && diff > 0) flipped += 1;
    }
  }
  assert.ok(flipped > 20, 'ダウンで印がひっくり返ったラウンドが少ない: ' + flipped);
});

test('(2) 決着：KO・TKO は最後の行に負けた側のダウンと体力0があり、fightResult.rounds が最後の行の round。途中の行に決着の印がない', () => {
  let early = 0;
  for (const b of collect().bouts) {
    const key = b.result.result;
    assert.ok(key in OUTCOME, b.where + ' 知らない結果 ' + key);
    const last = b.rows[b.rows.length - 1];
    const cum = { own: 0, opponent: 0 };
    b.rows.forEach((r, i) => {
      for (const s of SIDES) cum[s] += r[s].down;
      const isLast = i === b.rows.length - 1;
      if (!isLast) {
        // 途中のラウンドでは、ダウン3つがない（そうなったら試合が終わっている）。体力0は次のテストで見る
        for (const s of SIDES) {
          assert.ok(cum[s] < B.down.tkoDowns, b.where + ' ' + r.round + 'R 途中で ' + s + ' のダウンが' + cum[s]);
        }
      }
    });
    if (ENDS_EARLY.includes(key)) {
      early += 1;
      const loser = OUTCOME[key] === 'win' ? 'opponent' : 'own';
      assert.ok(last[loser].down >= 1, b.where + ' 決着の行に負けた側のダウンがない');
      assert.strictEqual(last[loser].hp, 0, b.where + ' 決着の行で負けた側の体力が0でない');
      assert.ok(last[other(loser)].hp > 0, b.where + ' 勝った側の体力が0');
      assert.strictEqual(b.result.rounds, last.round, b.where + ' fightResult.rounds が最後の行の round でない');
      // 勝った側もダウン3つに届くのは、同じラウンドで両者が倒れたとき（決着の行で両者にダウンがある）だけ
      if (cum[other(loser)] >= B.down.tkoDowns) assert.ok(last[other(loser)].down >= 1, b.where + ' 勝った側のダウンが ' + cum[other(loser)] + ' なのに決着の行にない');
    } else {
      // 判定・引き分け：最後まで行き、どちらも体力が残っていて、ダウンは3つ未満
      assert.strictEqual(b.rows.length, b.started.rounds, b.where + ' 判定なのに最後まで行っていない');
      assert.strictEqual(b.result.rounds, b.started.rounds, b.where);
      // 体力0と出ないことは次のテストで見る。ここはダウン3つで終わっていないことだけ
      for (const s of SIDES) assert.ok(cum[s] < B.down.tkoDowns, b.where + ' 判定なのに ' + s + ' のダウンが ' + cum[s]);
    }
  }
  assert.ok(early > 1500, 'KO・TKO が少ない: ' + early);
});

// 企画書8節 4・api.md M6-5：体力が0になったら TKO。体力が残っていれば1以上と出す（D-152 (1)。回11 の所見を回11b で直した）
test('(2) 決着：決着の行以外で体力が0と出ない（体力0は TKO。ゲージが0なのに試合が続かない）', () => {
  let bad = 0;
  for (const b of collect().bouts) {
    const ends = ENDS_EARLY.includes(b.result.result);
    b.rows.forEach((r, i) => {
      if (ends && i === b.rows.length - 1) return; // 決着の行は体力0でよい
      for (const s of SIDES) if (r[s].hp === 0) bad += 1;
    });
  }
  assert.strictEqual(bad, 0, '決着の行以外で体力が0と出た行: ' + bad);
});

test('(2) 判定：取ったラウンドの数 → 奪われたダウンの少ない方 → 当てた数の合計の差 → 引き分け の順で計算し直した結果と、全部の判定で一致する', () => {
  const via = { rounds: 0, downs: 0, landed: 0, draw: 0 };
  for (const b of collect().bouts) {
    if (ENDS_EARLY.includes(b.result.result)) continue;
    assert.strictEqual(b.result.result, decisionOf(b.rows), b.where);
    // どの段で決まったか（全部の段が使われていること）
    const won = { own: 0, opponent: 0 };
    const downs = { own: 0, opponent: 0 };
    for (const r of b.rows) {
      if (r.winner !== 'even') won[r.winner] += 1;
      for (const s of SIDES) downs[s] += r[s].down;
    }
    if (won.own !== won.opponent) via.rounds += 1;
    else if (downs.own !== downs.opponent) via.downs += 1;
    else if (b.result.result !== 'draw') via.landed += 1;
    else via.draw += 1;
  }
  assert.ok(via.rounds > 1000 && via.downs > 5 && via.landed > 5 && via.draw > 5, 'どの段で決まったかが偏っている: ' + JSON.stringify(via));
});

test('(2) 戦績：プロの試合ごとに、勝ち・負け・引き分けのどれか1つが戦績に足され、KO・TKO 勝ちだけ KO が増える。勝＋敗＋分＝試合数', () => {
  for (const b of collect().bouts) {
    const r0 = b.recordBefore;
    const r1 = b.result.record;
    const out = OUTCOME[b.result.result];
    assert.strictEqual(r1.fights, r0.fights + 1, b.where);
    assert.strictEqual(r1.w, r0.w + (out === 'win' ? 1 : 0), b.where + ' w');
    assert.strictEqual(r1.l, r0.l + (out === 'loss' ? 1 : 0), b.where + ' l');
    assert.strictEqual(r1.d, r0.d + (out === 'draw' ? 1 : 0), b.where + ' d');
    assert.strictEqual(r1.ko, r0.ko + (b.result.result === 'koWin' || b.result.result === 'tkoWin' ? 1 : 0), b.where + ' ko');
    assert.strictEqual(r1.w + r1.l + r1.d, r1.fights, b.where);
  }
});

test('(2) 企画書8節の「結果と伸び」：KO負け・TKO負けは全能力の伸びが0。伸びは負にならない', () => {
  for (const b of collect().bouts) {
    const g = b.result.growth;
    for (const k of Object.keys(g)) assert.ok(g[k] >= 0, b.where + ' ' + k + ' の伸びが負 ' + g[k]);
    if (b.result.result === 'koLoss' || b.result.result === 'tkoLoss') {
      for (const k of Object.keys(g)) assert.strictEqual(g[k], 0, b.where + ' KO負けなのに ' + k + ' が伸びた');
    }
  }
});

test('(3) ゲージ（体力）：被弾でだけ減る（相手が1つも当てていないラウンドでは減らない）。増えるのは超タフネス・不死鳥が出たラウンドだけ', () => {
  let drops = 0;
  let rises = 0;
  for (const b of collect().bouts) {
    const prev = { own: b.started.gauges.own.hp, opponent: b.started.gauges.opponent.hp };
    for (const r of b.rows) {
      for (const s of SIDES) {
        if (r[s].hp < prev[s]) {
          drops += 1;
          assert.ok(r[other(s)].landed > 0, b.where + ' ' + r.round + 'R ' + s + ' の体力が減ったのに相手が1つも当てていない');
        }
        if (r[s].hp > prev[s]) {
          rises += 1;
          const rescue = r.happenings.some((h) => h.key === 'skill' && h.side === s && (h.skill === 'superTough' || h.skill === 'phoenix'));
          assert.ok(rescue, b.where + ' ' + r.round + 'R ' + s + ' の体力が技なしで増えた ' + prev[s] + '→' + r[s].hp);
        }
        prev[s] = r[s].hp;
      }
    }
  }
  assert.ok(drops > 30000, '体力の減りが少ない: ' + drops);
  assert.ok(rises > 20, '立ち直りで体力が増えた例が少ない: ' + rises);
});

test('(3) ゲージ（体力）：ダウンしたラウンドは体力が減っている（ダウンは被弾から起きる）。体力の減りは当てられた数と同じ向きに大きい', () => {
  let downRows = 0;
  let sumHigh = 0;
  let nHigh = 0;
  let sumLow = 0;
  let nLow = 0;
  for (const b of collect().bouts) {
    const prev = { own: b.started.gauges.own.hp, opponent: b.started.gauges.opponent.hp };
    for (const r of b.rows) {
      for (const s of SIDES) {
        const drop = prev[s] - r[s].hp;
        if (r[s].down > 0 && !r.happenings.some((h) => h.key === 'skill' && h.side === s && (h.skill === 'superTough' || h.skill === 'phoenix'))) {
          downRows += 1;
          assert.ok(drop > 0, b.where + ' ' + r.round + 'R ダウンしたのに体力が減っていない');
        }
        // 当てられた数の多い・少ないで、体力の減りの平均が違う（被弾が体力を減らす）
        if (r[other(s)].landed >= 25) {
          sumHigh += drop;
          nHigh += 1;
        } else if (r[other(s)].landed <= 10) {
          sumLow += drop;
          nLow += 1;
        }
        prev[s] = r[s].hp;
      }
    }
  }
  assert.ok(downRows > 1000, String(downRows));
  assert.ok(nHigh > 500 && nLow > 500, nHigh + '/' + nLow);
  assert.ok(sumHigh / nHigh > sumLow / nLow + 3, '当てられた数が多いラウンドの体力の減りが大きくない: ' + sumHigh / nHigh + ' / ' + sumLow / nLow);
});

test('(3) ゲージ（メンタル）：ラウンドを取った側は平均で上がり、取られた側は下がる。ダウンしたラウンドはさらに下がる（立ち直りの技・相手もダウンした行を除く）', () => {
  let won = 0;
  let wonN = 0;
  let lost = 0;
  let lostN = 0;
  let downed = 0;
  let downedN = 0;
  for (const b of collect().bouts) {
    const prev = { own: b.started.gauges.own.mental, opponent: b.started.gauges.opponent.mental };
    for (const r of b.rows) {
      for (const s of SIDES) {
        const delta = r[s].mental - prev[s];
        if (r.winner === s) {
          won += delta;
          wonN += 1;
        } else if (r.winner === other(s)) {
          lost += delta;
          lostN += 1;
        }
        const rescue = r.happenings.some((h) => h.key === 'skill' && h.side === s);
        if (r[s].down > 0 && r[other(s)].down === 0 && !rescue) {
          downed += delta;
          downedN += 1;
          assert.ok(delta <= 0, b.where + ' ' + r.round + 'R ダウンしたのにメンタルが上がった ' + delta);
        }
        prev[s] = r[s].mental;
      }
    }
  }
  assert.ok(won / wonN > 3, '取ったラウンドのメンタルの上がりが小さい: ' + won / wonN);
  assert.ok(lost / lostN < -3, '取られたラウンドのメンタルの下がりが小さい: ' + lost / lostN);
  assert.ok(downed / downedN < lost / lostN, 'ダウンしたラウンドが取られたラウンドより下がっていない: ' + downed / downedN + ' / ' + lost / lostN);
});

test('(3) ゲージ（スタミナ）：試合を通して減っていく。スタミナ切れの印は、config の gassedBelow を初めて下回ったラウンドの1回だけ', () => {
  let total = 0;
  let n = 0;
  let gassed = 0;
  for (const b of collect().bouts) {
    const hit = { own: false, opponent: false };
    const prev = { own: b.started.gauges.own.stamina, opponent: b.started.gauges.opponent.stamina };
    for (const r of b.rows) {
      for (const s of SIDES) {
        total += r[s].stamina - prev[s];
        n += 1;
        const has = r.happenings.filter((h) => h.key === 'gassed' && h.side === s).length;
        const first = r[s].stamina < B.gassedBelow && !hit[s];
        assert.strictEqual(has, first ? 1 : 0, b.where + ' ' + r.round + 'R ' + s + ' のスタミナ切れの印 ' + r[s].stamina);
        if (first) {
          hit[s] = true;
          gassed += 1;
        }
        prev[s] = r[s].stamina;
      }
    }
  }
  assert.ok(total / n < -2, 'スタミナがラウンドごとに平均で減っていない: ' + total / n);
  assert.ok(gassed > 300, 'スタミナ切れが少ない: ' + gassed);
});

test('(3) 試合の最初のゲージ：fightStarted.gauges は両者とも体力・スタミナが満タンで、メンタルは0〜100。最初のラウンドの手数が多いほどスタミナが減る', () => {
  for (const b of collect().bouts) {
    for (const s of SIDES) {
      assert.deepStrictEqual(Object.keys(b.started.gauges[s]), ['hp', 'stamina', 'mental'], b.where);
      assert.strictEqual(b.started.gauges[s].hp, 100, b.where);
      assert.strictEqual(b.started.gauges[s].stamina, 100, b.where);
      assert.ok(Number.isInteger(b.started.gauges[s].mental) && b.started.gauges[s].mental >= 0 && b.started.gauges[s].mental <= 100, b.where);
    }
  }
  // 手を出すとスタミナを消費する（ユーザーの言葉）。手数だけを比べると、疲れた人ほど手数が減るなどで混ざるので、
  // 最初のラウンド（全員が満タンから）の減りを、自分の手数と相手に当てられた数で回帰して、どちらの係数も正であることを見る
  const byRounds = {};
  for (const b of collect().bouts) {
    const r = b.rows[0];
    for (const s of SIDES) (byRounds[b.started.rounds] = byRounds[b.started.rounds] || []).push([1, r[s].punches, r[other(s)].landed, 100 - r[s].stamina]);
  }
  let checked = 0;
  for (const rounds of Object.keys(byRounds)) {
    const rows = byRounds[rounds];
    if (rows.length < 500) continue;
    const coef = ols(rows);
    assert.ok(coef[1] > 0.03, rounds + 'R：手数が増えてもスタミナが減らない（係数 ' + coef[1].toFixed(3) + '）');
    assert.ok(coef[2] > 0.01, rounds + 'R：被弾が増えてもスタミナが減らない（係数 ' + coef[2].toFixed(3) + '）');
    checked += 1;
  }
  assert.ok(checked >= 3, String(checked));
});

// 最小二乗法（3変数）。rows の各行は [1, x1, x2, y]
function ols(rows) {
  const a = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]];
  for (const r of rows) {
    for (let j = 0; j < 3; j += 1) {
      for (let k = 0; k < 3; k += 1) a[j][k] += r[j] * r[k];
      a[j][3] += r[j] * r[3];
    }
  }
  for (let i = 0; i < 3; i += 1) {
    let p = i;
    for (let r = i + 1; r < 3; r += 1) if (Math.abs(a[r][i]) > Math.abs(a[p][i])) p = r;
    [a[i], a[p]] = [a[p], a[i]];
    for (let r = 0; r < 3; r += 1) {
      if (r === i) continue;
      const f = a[r][i] / a[i][i];
      for (let c = i; c < 4; c += 1) a[r][c] -= f * a[i][c];
    }
  }
  return a.map((row, i) => row[3] / row[i]);
}

test('(4) 必殺技：発動は自分だけ（相手は持たない）。その試合の前に持っていた技だけ。1つの技は1試合に2回まで、超タフネス・上り調子・不死鳥は1回', () => {
  const ONCE = ['superTough', 'rising', 'phoenix'];
  const known = config.skills.map((s) => s.key);
  let fired = 0;
  for (const b of collect().bouts) {
    const count = {};
    for (const r of b.rows) {
      for (const h of r.happenings) {
        if (h.key !== 'skill') continue;
        assert.strictEqual(h.side, 'own', b.where + ' 相手が必殺技を出した（相手は持たない）');
        assert.ok(known.includes(h.skill), b.where + ' 知らない技 ' + h.skill);
        assert.ok(b.skillsBefore.includes(h.skill), b.where + ' 持っていない技が出た ' + h.skill + ' / 持っていた ' + b.skillsBefore.join(','));
        count[h.skill] = (count[h.skill] || 0) + 1;
        fired += 1;
      }
    }
    for (const k of Object.keys(count)) assert.ok(count[k] <= (ONCE.includes(k) ? 1 : 2), b.where + ' ' + k + ' が ' + count[k] + ' 回');
  }
  assert.ok(fired > 1500, '技の発動が少ない: ' + fired);
});

// 企画書10.5節：超タフネス「立って体力を戻し」・不死鳥「KO 負けになる所で立ち上がる」（技の説明文も「KO・TKO で負けになる所で、
// 一度だけ立ち上がり」）。技の名前を出したラウンドで、そのまま KO・TKO 負けにならないこと。
// 回20 の差し戻し（T-605）は回20b で直った（D-159 (1)：3度目のダウンでは超タフネス・不死鳥を出さない）。回21 の qa が todo を外し、
// 3度目のダウンの行で2つの技が出ないことも、イベントだけから数えて見る（企画書8節 4「1試合のダウンが3つになるか」で TKO）
test('(4) 立ち直りの技（超タフネス・不死鳥）が出たラウンドで、そのまま KO・TKO 負けにならない。3度目のダウンの行では出ない（D-159）', () => {
  assert.strictEqual(B.down.tkoDowns, 3, '企画書8節：ダウン3つで TKO');
  const RISE = ['superTough', 'phoenix'];
  const fired = { superTough: 0, phoenix: 0 };
  const stopped = [];
  const onThird = [];
  let third = 0;
  let holderThird = 0;
  for (const b of collect().bouts) {
    let downs = 0;
    b.rows.forEach((r, i) => {
      downs += r.own.down;
      const used = r.happenings.filter((h) => h.key === 'skill' && h.side === 'own' && RISE.includes(h.skill));
      if (r.own.down > 0 && downs >= 3) {
        third += 1;
        if (b.skillsBefore.some((k) => RISE.includes(k))) holderThird += 1;
        if (used.length) onThird.push(b.where + ' ' + r.round + 'R ' + used.map((h) => h.skill).join(','));
      }
      if (!used.length) return;
      used.forEach((h) => (fired[h.skill] += 1));
      if (i === b.rows.length - 1 && (b.result.result === 'koLoss' || b.result.result === 'tkoLoss')) stopped.push(b.where + ' ' + r.round + 'R ' + b.result.result);
    });
  }
  assert.ok(fired.superTough > 20 && fired.phoenix > 0, '立ち直りの技の発動が少ない: ' + JSON.stringify(fired));
  assert.ok(third > 20 && holderThird > 0, '3度目のダウンの行が少ない（空振り）: ' + third + ' / 技を持つ選手 ' + holderThird);
  assert.strictEqual(stopped.length, 0, '立ち直りの技が出たラウンドで負けた: ' + stopped.length + ' 例 ' + stopped.slice(0, 3).join(' / '));
  assert.strictEqual(onThird.length, 0, '3度目のダウンの行で立ち直りの技が出た: ' + onThird.length + ' 例 ' + onThird.slice(0, 3).join(' / '));
  if (process.env.QA_PRINT) console.log(JSON.stringify({ fired, third, holderThird }));
});

test('(4) happenings：down は側がダウンを奪われたラウンドにだけ。並びは down → skill → gassed で、同じ種類は自分が先', () => {
  const order = ['down', 'skill', 'gassed'];
  for (const b of collect().bouts) {
    for (const r of b.rows) {
      for (const s of SIDES) {
        assert.strictEqual(r.happenings.filter((h) => h.key === 'down' && h.side === s).length, r[s].down > 0 ? 1 : 0, b.where + ' ' + r.round + 'R down の印');
      }
      let last = [-1, -1];
      for (const h of r.happenings) {
        assert.ok(order.includes(h.key), b.where + ' 知らない印 ' + h.key);
        assert.ok(SIDES.includes(h.side), b.where);
        const now = [order.indexOf(h.key), SIDES.indexOf(h.side)];
        assert.ok(now[0] > last[0] || (now[0] === last[0] && now[1] >= last[1]), b.where + ' ' + r.round + 'R 印の並びが違う ' + JSON.stringify(r.happenings));
        last = now;
      }
    }
  }
});

test('(5) 下馬評の当たり：試合の最初の下馬評（card.odds）と、実際の勝率（引き分けを除く）が近い。全体と、有利・互角・不利の3つの帯で', () => {
  const { bouts } = collect();
  const band = (t) => (t >= 6 ? 'fav' : t <= 4 ? 'dog' : 'even');
  const g = { fav: { n: 0, w: 0, p: 0 }, even: { n: 0, w: 0, p: 0 }, dog: { n: 0, w: 0, p: 0 }, all: { n: 0, w: 0, p: 0 } };
  for (const b of bouts) {
    const out = OUTCOME[b.result.result];
    if (out === 'draw') continue;
    const odds = b.started.card.odds;
    assert.ok(odds.chance >= 0 && odds.chance <= 1 && odds.tenths === Math.round(odds.chance * 10), b.where + ' ' + JSON.stringify(odds));
    for (const key of [band(odds.tenths), 'all']) {
      g[key].n += 1;
      g[key].p += odds.chance;
      if (out === 'win') g[key].w += 1;
    }
  }
  for (const k of Object.keys(g)) {
    assert.ok(g[k].n >= 300, k + ' の試合が少ない: ' + g[k].n);
    const gap = Math.abs(g[k].w / g[k].n - g[k].p / g[k].n);
    assert.ok(gap <= 0.05, k + '：下馬評の平均 ' + (g[k].p / g[k].n).toFixed(3) + ' と実際の勝率 ' + (g[k].w / g[k].n).toFixed(3) + ' が5ポイントを超えて違う（n=' + g[k].n + '）');
  }
});

test('(5) 下馬評は強い側の勝ちやすさを表す：下馬評が有利な試合の勝率は、不利な試合の勝率より30ポイント以上高い', () => {
  const rate = (pred) => {
    let n = 0;
    let w = 0;
    for (const b of collect().bouts) {
      const out = OUTCOME[b.result.result];
      if (out === 'draw' || !pred(b.started.card.odds.tenths)) continue;
      n += 1;
      if (out === 'win') w += 1;
    }
    return { n, rate: w / n };
  };
  const fav = rate((t) => t >= 6);
  const dog = rate((t) => t <= 4);
  assert.ok(fav.n > 300 && dog.n > 300, fav.n + '/' + dog.n);
  assert.ok(fav.rate - dog.rate > 0.3, '有利 ' + fav.rate + ' / 不利 ' + dog.rate);
});
