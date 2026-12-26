'use strict';
// M6 の T-604a「試合をラウンドで回す」のテスト。
// docs/api.md 6節 fightStarted・fightRound・fightResult、7節 M6-5（・M6-7 の発動）。企画書8節「勝敗の決め方」、10.5節。
// D-144 (1)（ユーザーの答え「勝ち負けは、手数や被弾数やダウン数です」）。docs/backlog.md M6 の T-604a の完了条件2〜6。
//
// 3つのテスト（完了条件2）：
//   (i)   どの fightRound も、winner が両者の landed の差と down から計算し直した値と100%一致
//   (ii)  判定の試合は、取ったラウンドの数 → 奪われたダウンの少ない方 → 当てた数の合計（差 landedMargin 以上）→ 引き分け、
//         の順で計算し直した結果と100%一致
//   (iii) KO・TKO の試合は、最後の fightRound に負けた側の down が1以上で、fightResult.rounds が最後の行の round と同じ
// どれも、通しプレイ（2モード）の試合と、Dopa.bout.run を直接回した試合（必殺技を持たせたものを含む）の両方で見る。

const test = require('node:test');
const assert = require('node:assert');
const { loadEngine } = require('../helpers/engine.js');
const calib = require('../helpers/bout-calib.js');

const Dopa = loadEngine();
const config = Dopa.config;
const B = config.fight.bout;
const J = (value) => JSON.stringify(value);
const MODES = ['normal', 'veryEasy'];
const STYLES = ['fighter', 'boxer', 'boxerFighter'];
const WEIGHTS = ['minimum', 'fly', 'bantam', 'feather', 'light', 'welter', 'middle'];
const KO_KEYS = ['koWin', 'tkoWin', 'koLoss', 'tkoLoss'];
const DECISION_KEYS = ['decisionWin', 'decisionLoss', 'draw'];
const ALL_SKILLS = config.skills.map((s) => s.key);

// 通しプレイ。back と quit は使わない。勧告は受ける
function play(seed, mode, onStep) {
  const pick = Dopa.rng.create((seed * 2654435761) >>> 0);
  let st = Dopa.engine.create({ seed, mode, saved: [] });
  let steps = 0;
  while (st.phase !== 'result') {
    steps += 1;
    if (steps > 4000) throw new Error('終わらない（seed=' + seed + '）');
    const usable = Dopa.engine.actions(st).filter((a) => a.type !== 'back' && a.type !== 'quit');
    let action;
    if (st.phase === 'mode') action = { type: 'chooseMode', mode };
    else if (st.phase === 'create') action = { type: 'createBoxer', name: '試合' + seed, style: STYLES[seed % 3] };
    else if (st.phase === 'advice') action = { type: 'answer', yes: true };
    else action = usable[pick.int(usable.length)];
    const out = Dopa.engine.apply(st, action);
    if (onStep) onStep(st, action, out);
    st = out.state;
  }
  return st;
}

// 1回の操作のイベントから、プロの試合（fightStarted・fightRound の並び・fightResult）を取り出す
function boutsOf(events) {
  const out = [];
  let cur = null;
  for (const e of events) {
    if (e.type === 'fightStarted') cur = { started: e, rows: [], result: null };
    else if (e.type === 'fightRound' && cur) cur.rows.push(e);
    else if (e.type === 'fightResult' && cur) {
      cur.result = e;
      out.push(cur);
      cur = null;
    }
  }
  return out;
}

// 通しプレイの試合を集める（2モード × 120シード）
let playedCache = null;
function played() {
  if (playedCache) return playedCache;
  const s = { bouts: [], amateur: [], records: [] };
  for (const mode of MODES) {
    for (let seed = 1; seed <= 120; seed += 1) {
      play(seed, mode, (before, action, out) => {
        for (const b of boutsOf(out.events)) {
          b.where = mode + ':' + seed + ' term=' + before.term;
          b.recordBefore = before.career ? Object.assign({}, before.career.record) : null;
          // その試合の前に持っていた必殺技（M6 の T-605 で、プロの期の終わりに覚えるようになった）
          b.skills = (before.boxer && before.boxer.skills) || [];
          if (b.started.kind === 'amateur') s.amateur.push(b);
          else s.bouts.push(b);
        }
      });
    }
  }
  playedCache = s;
  return s;
}

// Dopa.bout.run を直接回した試合（試合力の差 −15〜+15、全ラウンド数・スタイル・階級、必殺技あり・なし）
let directCache = null;
function direct() {
  if (directCache) return directCache;
  const rng = Dopa.rng.create(20261220);
  const out = [];
  for (let i = 0; i < 3000; i += 1) {
    const rounds = [4, 6, 10, 12][i % 4];
    const power = 50 + (i % 9) * 6;
    const d = (i % 31) - 15;
    const own = Dopa.bout.opponentAbilities(rng, power, STYLES[i % 3], rounds);
    const opp = Dopa.bout.opponentAbilities(rng, power - d, STYLES[Math.floor(i / 3) % 3], rounds);
    // 半分は必殺技を全部持たせる（発動と効き方が印・判定・決着の決まりを壊さないことも見る）
    const skills = i % 2 ? ALL_SKILLS : [];
    const res = Dopa.bout.run(Dopa.rng.create(rng.int(4294967296)), {
      rounds,
      weightClass: WEIGHTS[i % 7],
      own: { power, abilities: own, skills, perks: [], adviceRisk: i % 5 === 0 },
      opponent: { power: power - d, abilities: opp, skills: [], perks: [] },
    });
    out.push({ rounds, skills, res, where: 'direct#' + i });
  }
  directCache = out;
  return out;
}

// 主な設計 B・docs/api.md 7節 M6-5 のラウンドの印の式
function markOf(row) {
  const score = row.own.landed - row.opponent.landed + B.mark.downWeight * (row.opponent.down - row.own.down);
  if (Math.abs(score) < B.mark.evenMargin) return 'even';
  return score > 0 ? 'own' : 'opponent';
}

// 判定の決まり（取ったラウンドの数 → 奪われたダウンの少ない方 → 当てた数の合計の差 → 引き分け）で計算し直す
function decisionOf(rows) {
  const won = { own: 0, opponent: 0 };
  const downs = { own: 0, opponent: 0 };
  const landed = { own: 0, opponent: 0 };
  for (const r of rows) {
    if (r.winner !== 'even') won[r.winner] += 1;
    downs.own += r.own.down;
    downs.opponent += r.opponent.down;
    landed.own += r.own.landed;
    landed.opponent += r.opponent.landed;
  }
  if (won.own !== won.opponent) return won.own > won.opponent ? 'decisionWin' : 'decisionLoss';
  if (downs.own !== downs.opponent) return downs.own < downs.opponent ? 'decisionWin' : 'decisionLoss';
  if (Math.abs(landed.own - landed.opponent) >= B.decision.landedMargin) return landed.own > landed.opponent ? 'decisionWin' : 'decisionLoss';
  return 'draw';
}

// 試合の並び（通しプレイと直接）を { key, rows, rounds, finishRound, where } にそろえる
function allBouts() {
  const list = [];
  for (const b of played().bouts) list.push({ key: b.result.result, rows: b.rows, rounds: b.started.rounds, finishRound: b.result.rounds, where: b.where });
  for (const b of direct()) list.push({ key: b.res.key, rows: b.res.rows, rounds: b.rounds, finishRound: b.res.finishRound, where: b.where });
  return list;
}

test('通しプレイで集めたプロの試合が2000以上あり、決着の形が全部出ている', () => {
  const s = played();
  assert.ok(s.bouts.length >= 2000, s.bouts.length);
  const seen = {};
  for (const b of s.bouts) seen[b.result.result] = (seen[b.result.result] || 0) + 1;
  for (const k of KO_KEYS.concat(DECISION_KEYS)) assert.ok(seen[k] > 0, k + ' が出ていない ' + J(seen));
});

test('(i) どの fightRound も、winner が両者の landed の差と down から計算し直した値と100%一致', () => {
  let n = 0;
  const marks = { own: 0, opponent: 0, even: 0 };
  for (const b of allBouts()) {
    for (const r of b.rows) {
      assert.strictEqual(r.winner, markOf(r), b.where + ' round=' + r.round + ' ' + J(r));
      marks[r.winner] += 1;
      n += 1;
    }
  }
  assert.ok(n >= 20000, n);
  // 3つの印が全部出ている
  for (const k of Object.keys(marks)) assert.ok(marks[k] > 0, J(marks));
});

test('(ii) 判定の試合は、印の数 → 奪われたダウン → 当てた数の合計 → 引き分け、で計算し直した結果と100%一致', () => {
  let n = 0;
  const byStep = { rounds: 0, downs: 0, landed: 0, draw: 0 };
  for (const b of allBouts()) {
    if (KO_KEYS.indexOf(b.key) >= 0) continue;
    assert.ok(DECISION_KEYS.indexOf(b.key) >= 0, b.where + ' ' + b.key);
    // 判定は最後まで行った試合（行の数がラウンド数と同じ）
    assert.strictEqual(b.rows.length, b.rounds, b.where);
    assert.strictEqual(b.finishRound, b.rounds, b.where);
    assert.strictEqual(b.key, decisionOf(b.rows), b.where);
    // どの段で決まったか（全部の段が実際に使われていることを見る）
    const won = { own: 0, opponent: 0 };
    let downs = 0;
    for (const r of b.rows) {
      if (r.winner !== 'even') won[r.winner] += 1;
      downs += r.own.down - r.opponent.down;
    }
    if (won.own !== won.opponent) byStep.rounds += 1;
    else if (downs !== 0) byStep.downs += 1;
    else if (b.key !== 'draw') byStep.landed += 1;
    else byStep.draw += 1;
    n += 1;
  }
  assert.ok(n >= 2000, n);
  for (const k of Object.keys(byStep)) assert.ok(byStep[k] > 0, J(byStep));
});

test('(iii) KO・TKO の試合は、最後の fightRound に負けた側の down が1以上で、決着のラウンドが最後の行の round。負けた側の体力は0', () => {
  let n = 0;
  for (const b of allBouts()) {
    if (KO_KEYS.indexOf(b.key) < 0) continue;
    const last = b.rows[b.rows.length - 1];
    const loser = /Win$/.test(b.key) ? 'opponent' : 'own';
    assert.ok(last[loser].down >= 1, b.where + ' ' + J(last));
    assert.strictEqual(last[loser].hp, 0, b.where + ' ' + J(last));
    assert.strictEqual(b.finishRound, last.round, b.where);
    assert.ok(last.round <= b.rounds, b.where);
    // ラウンドは1から抜けなく並ぶ
    b.rows.forEach((r, i) => assert.strictEqual(r.round, i + 1, b.where));
    n += 1;
  }
  assert.ok(n >= 500, n);
});

// D-152 (1)（回11 の qa の所見 L1）：体力が 0 より大きく 0.5 未満のとき、行の hp を 0 と丸めて出していた（ゲージが0なのに試合が続く）。
// 体力が残っていれば行の hp は1以上。0と出るのは KO・TKO の決着の行の負けた側だけ（勝った側は1以上）。
// この集まり（通しプレイ 2モード×120シードと、直接の3000試合）には、直す前のエンジンで 0 と出た行がある（回11b で写しに当てて確かめた）
test('行の hp：0と出るのは KO・TKO の決着の行の負けた側だけ。途中の行・判定の最後の行・勝った側は1以上（D-152 (1)）', () => {
  let ones = 0;
  for (const b of allBouts()) {
    const ko = KO_KEYS.indexOf(b.key) >= 0;
    const loser = /Win$/.test(b.key) ? 'opponent' : 'own';
    b.rows.forEach((r, i) => {
      const finishRow = ko && i === b.rows.length - 1;
      for (const side of ['own', 'opponent']) {
        if (finishRow && side === loser) continue;
        assert.ok(r[side].hp >= 1, b.where + ' ' + r.round + 'R ' + side + ' の hp が ' + r[side].hp + '（決着の行の負けた側でない）');
        if (r[side].hp === 1) ones += 1;
      }
    });
  }
  // 1 と出る行（体力が少しだけ残った行）が出ていること。出ていなければ、この集まりで上の検査が効いていない
  assert.ok(ones > 0, '体力1の行が出ていない');
});

test('KO・TKO と判定の分け方：ダウン3つは TKO、KO は立てなかったダウンで、体力0でない（TKO は3つ目のダウンか体力0）', () => {
  for (const b of allBouts()) {
    const loser = /Win$/.test(b.key) ? 'opponent' : 'own';
    const downs = { own: 0, opponent: 0 };
    for (const r of b.rows) {
      downs.own += r.own.down;
      downs.opponent += r.opponent.down;
    }
    if (KO_KEYS.indexOf(b.key) < 0) {
      // 判定まで行った試合では、どちらもダウンが tkoDowns に達していない
      assert.ok(downs.own < B.down.tkoDowns && downs.opponent < B.down.tkoDowns, b.where + ' ' + J(downs));
    } else if (/^tko/.test(b.key)) {
      assert.ok(downs[loser] >= 1, b.where);
    }
  }
});

test('戦績の整合：プロの試合ごとに戦績が1つだけ増え、勝ち・負け・引き分けの合計が試合数と同じ', () => {
  const s = played();
  for (const b of s.bouts) {
    const before = b.recordBefore;
    const after = b.result.record;
    assert.strictEqual(after.fights, before.fights + 1, b.where);
    assert.strictEqual(after.w + after.l + after.d, after.fights, b.where);
    const def = config.fight.results.find((r) => r.key === b.result.result);
    const add = { win: 'w', loss: 'l', draw: 'd' }[def.outcome];
    assert.strictEqual(after[add], before[add] + 1, b.where);
    assert.strictEqual(after.ko, before.ko + (def.ko && def.outcome === 'win' ? 1 : 0), b.where);
  }
});

test('fightRound の形：round・own・opponent・winner・happenings。両者は punches・landed・down・hp・stamina・mental（整数、landed は punches 以下、ゲージは0〜100）', () => {
  const order = B.happeningOrder;
  for (const b of played().bouts) {
    for (const r of b.rows) {
      assert.deepStrictEqual(Object.keys(r), ['type', 'round', 'own', 'opponent', 'winner', 'happenings'], b.where);
      for (const side of ['own', 'opponent']) {
        const x = r[side];
        assert.deepStrictEqual(Object.keys(x), ['punches', 'landed', 'down', 'hp', 'stamina', 'mental'], b.where);
        for (const k of Object.keys(x)) assert.ok(Number.isInteger(x[k]) && x[k] >= 0, b.where + ' ' + k + '=' + x[k]);
        assert.ok(x.landed <= x.punches, b.where);
        assert.ok(x.down <= 1, b.where);
        for (const k of ['hp', 'stamina', 'mental']) assert.ok(x[k] <= B.gaugeMax, b.where);
      }
      // happenings：down（ダウンした側）・skill・gassed。skill は自分の側だけで、その試合の前に持っていた技（M6 の T-605）
      let lastIndex = -1;
      for (const h of r.happenings) {
        const idx = order.indexOf(h.key);
        assert.ok(idx >= 0, b.where + ' ' + J(h));
        assert.ok(idx >= lastIndex, b.where + ' 並び ' + J(r.happenings));
        lastIndex = idx;
        assert.ok(h.side === 'own' || h.side === 'opponent', b.where);
        if (h.key === 'skill') {
          assert.strictEqual(h.side, 'own', b.where + ' 相手は技を持たない');
          assert.ok(b.skills.indexOf(h.skill) >= 0, b.where + ' 持っていない技 ' + J(h) + ' ' + J(b.skills));
        }
        if (h.key === 'down') assert.strictEqual(r[h.side].down, 1, b.where);
      }
      for (const side of ['own', 'opponent']) {
        if (r[side].down) assert.ok(r.happenings.some((h) => h.key === 'down' && h.side === side), b.where);
      }
    }
    // gassed は1試合に1つの側で1回まで。出たラウンドで、その側のスタミナが gassedBelow 未満
    for (const side of ['own', 'opponent']) {
      const rows = b.rows.filter((r) => r.happenings.some((h) => h.key === 'gassed' && h.side === side));
      assert.ok(rows.length <= 1, b.where);
      if (rows.length) assert.ok(rows[0][side].stamina < B.gassedBelow, b.where);
    }
  }
});

test('fightStarted（プロ）のいちばん後ろに gauges（両者の始まりの値。M6 の T-606 からその後ろに card、M7 の T-721 から venue）。アマの大会は fightRound も gauges も出さない', () => {
  const s = played();
  for (const b of s.bouts) {
    const keys = Object.keys(b.started);
    assert.deepStrictEqual(keys.slice(-3), ['gauges', 'card', 'venue'], b.where);
    const g = b.started.gauges;
    assert.deepStrictEqual(Object.keys(g), ['own', 'opponent']);
    for (const side of ['own', 'opponent']) {
      // config の始まりの値そのまま。上り調子が出た試合だけ、自分のメンタルが上り調子と技の出たぶん高い（M6 の T-605）
      const rose = side === 'own' && b.rows.length && b.rows[0].happenings.some((h) => h.key === 'skill' && h.side === 'own' && h.skill === 'rising');
      const mental = rose ? Math.min(B.gaugeMax, B.start.mental + Dopa.bout.skill('rising').mental + B.mental.skill) : B.start.mental;
      assert.deepStrictEqual(JSON.parse(J(g[side])), { hp: B.start.hp, stamina: B.start.stamina, mental }, b.where);
    }
    // 判定まで行った試合はラウンドの行の数がラウンド数と同じ
    if (KO_KEYS.indexOf(b.result.result) < 0) assert.strictEqual(b.rows.length, b.started.rounds, b.where);
  }
  assert.ok(s.amateur.length > 100, s.amateur.length);
  for (const b of s.amateur) {
    assert.strictEqual(b.rows.length, 0, b.where);
    assert.ok(!('gauges' in b.started), b.where);
  }
});

test('ゲージは原因の側で動く：被弾で体力が減り、ラウンドを取るとメンタルが上がり、スタミナは試合の中で減っていく', () => {
  let hpDrops = 0;
  let mentalUp = 0;
  let mentalDown = 0;
  for (const b of played().bouts.slice(0, 600)) {
    let prev = b.started.gauges;
    for (const r of b.rows) {
      for (const side of ['own', 'opponent']) {
        const other = side === 'own' ? 'opponent' : 'own';
        // そのラウンドにその側の必殺技が出たか（技が出るとメンタルが上がり、超タフネス・不死鳥は体力が戻る。M6 の T-605）
        const used = r.happenings.filter((h) => h.key === 'skill' && h.side === side).map((h) => h.skill);
        // 相手が当てたら体力が減る（減らない・増えるのは不死鳥・超タフネスのときだけ）
        if (r[other].landed > 0 && used.indexOf('superTough') < 0 && used.indexOf('phoenix') < 0) assert.ok(r[side].hp <= prev[side].hp, b.where + ' ' + J(r));
        if (r[side].hp < prev[side].hp) hpDrops += 1;
        // 取ったラウンドはメンタルが上がり、取られたラウンドは下がる（ダウンがない、体力が lowHp 以上のとき）
        if (!used.length && !r.own.down && !r.opponent.down && r[side].hp >= B.mental.lowHp && prev[side].mental > 0 && prev[side].mental < B.gaugeMax) {
          if (r.winner === side) {
            assert.ok(r[side].mental > prev[side].mental, b.where + ' ' + J(r));
            mentalUp += 1;
          } else if (r.winner === other) {
            assert.ok(r[side].mental < prev[side].mental, b.where + ' ' + J(r));
            mentalDown += 1;
          }
        }
      }
      prev = { own: r.own, opponent: r.opponent };
    }
    // スタミナは試合の中で減っていく（10R 以上で最後まで行った試合は、両者とも始まりより下）
    if (b.rows.length >= 10) for (const side of ['own', 'opponent']) assert.ok(b.rows[b.rows.length - 1][side].stamina < b.started.gauges[side].stamina, b.where);
  }
  assert.ok(hpDrops > 1000 && mentalUp > 500 && mentalDown > 500, J({ hpDrops, mentalUp, mentalDown }));
});

test('乱数：1試合で本の乱数から引くのは種の1回だけ（試合の中身は子の乱数。試合の中で多く引いても本の乱数は同じ）', () => {
  const Plain = loadEngine();
  const Spy = loadEngine();
  // Spy の試合は、渡された子の乱数を余計に100回引く（本の乱数に響けば、state.rng が食い違う）
  const run = Spy.bout.run;
  Spy.bout.run = function (rng, ctx) {
    const out = run(rng, ctx);
    for (let i = 0; i < 100; i += 1) rng.next();
    return out;
  };
  let fights = 0;
  for (const mode of MODES) {
    for (let seed = 1; seed <= 6; seed += 1) {
      const pick = (seed * 7919) >>> 0;
      const walk = (D) => {
        const p = D.rng.create(pick);
        let st = D.engine.create({ seed, mode, saved: [] });
        const trace = [];
        let n = 0;
        while (st.phase !== 'result' && n < 4000) {
          n += 1;
          const usable = D.engine.actions(st).filter((a) => a.type !== 'back' && a.type !== 'quit');
          let action;
          if (st.phase === 'mode') action = { type: 'chooseMode', mode };
          else if (st.phase === 'create') action = { type: 'createBoxer', name: '種' + seed, style: STYLES[seed % 3] };
          else action = usable[p.int(usable.length)];
          const out = D.engine.apply(st, action);
          trace.push(out.state.rng + ':' + out.events.map((e) => (e.type === 'fightResult' ? e.result : e.type)).join(','));
          st = out.state;
        }
        return trace;
      };
      const a = walk(Plain);
      const b = walk(Spy);
      assert.deepStrictEqual(b, a, mode + ':' + seed);
      fights += a.filter((t) => t.indexOf('fightRound') >= 0).length;
    }
  }
  assert.ok(fights > 50, fights);
});

test('同じシードと同じ操作なら、試合の中身（fightRound）まで同じ', () => {
  const a = [];
  const b = [];
  play(3, 'normal', (bf, ac, out) => a.push(J(out.events)));
  play(3, 'normal', (bf, ac, out) => b.push(J(out.events)));
  assert.deepStrictEqual(a, b);
});

test('強いほど勝ち、弱いほど負ける。結果は必ず config.fight.results の7つのどれか', () => {
  const keys = config.fight.results.map((r) => r.key);
  const rate = (d) => calib.measure(Dopa, { diffs: [d], n: 600, seed: 31 })[0];
  assert.ok(rate(20).winRate > 0.95, '圧倒的な差で勝てていない');
  assert.ok(rate(-20).winRate < 0.05, '圧倒的な差で負けていない');
  for (const b of direct()) assert.ok(keys.indexOf(b.res.key) >= 0, b.res.key);
});

// 較正（完了条件3。主な設計 B）：試合力の差 −12〜+12 の9点で、勝率がいまのロジスティック（logistic(差, 2.86)）から各点±5ポイント以内。
// 全ラウンド数をまぜたもの、ラウンド数ごと、自分の能力の形（全75・全85・全90、T-603 の天井の山の3スタイル）ごと。
// 全部の表は tools/sim.mjs の参考の行（「試合の較正」）に出す
const LIMIT = 0.05;
function assertCalibrated(rows, label) {
  for (const r of rows) assert.ok(Math.abs(r.gap) <= LIMIT, label + ' 差' + r.diff + ' 勝率' + (r.winRate * 100).toFixed(1) + '% 目標' + (r.target * 100).toFixed(1) + '%');
}

test('較正：全ラウンド数をまぜて、勝率が logistic(差, logisticScale) から各点±5ポイント以内（各2000試合）', () => {
  assertCalibrated(calib.measure(Dopa, { n: 2000, seed: 604 }), 'まぜた');
});

test('較正：ラウンド数ごと（4R・6R・10R・12R）に各点±5ポイント以内（各1200試合）', () => {
  for (const rounds of [4, 6, 10, 12]) assertCalibrated(calib.measure(Dopa, { n: 1200, rounds: [rounds], seed: 6040 + rounds }), rounds + 'R');
});

// T-603 の素質の天井の山の形：スタイルごとに、帯（config.ceilings.byStyle）の真ん中の値
function ceilingPeak() {
  const out = {};
  for (const s of STYLES) {
    out[s] = {};
    for (const k of config.abilityKeys) {
      const band = config.ceilings.bands[config.ceilings.byStyle[s][k]];
      out[s][k] = (band[0] + band[1]) / 2;
    }
  }
  return out;
}

test('較正：自分の能力の形を変えても（全75・全85・全90、天井の山の3スタイル）各点±5ポイント以内（各1000試合）', () => {
  for (const own of ['flat75', 'flat85', 'flat90']) assertCalibrated(calib.measure(Dopa, { n: 1000, own, seed: 77 }), own);
  const peak = ceilingPeak();
  for (const s of STYLES) assertCalibrated(calib.measure(Dopa, { n: 1000, own: peak, ownStyles: [s], seed: 78 }), '天井の山 ' + s);
});

test('階級の koRate と特殊能力（鉄の顎・一発屋・大振り）がダウンの起きやすさにかかる', () => {
  const count = (weightClass, perks) => {
    const rng = Dopa.rng.create(5);
    let own = 0;
    let opp = 0;
    for (let i = 0; i < 1500; i += 1) {
      const ab = Dopa.bout.opponentAbilities(null, 70, 'boxerFighter', 10);
      const res = Dopa.bout.run(Dopa.rng.create(rng.int(4294967296)), {
        rounds: 10,
        weightClass,
        own: { power: 70, abilities: ab, skills: [], perks },
        opponent: { power: 70, abilities: ab, skills: [], perks: [] },
      });
      own += res.downs.own;
      opp += res.downs.opponent;
    }
    return { own, opp };
  };
  const base = count('feather', []);
  assert.ok(count('middle', []).opp > count('minimum', []).opp, '重い階級ほどダウンが出やすくなっていない');
  assert.ok(count('feather', ['ironChin']).own < base.own * 0.8, '鉄の顎が効いていない');
  assert.ok(count('feather', ['oneShot']).opp > base.opp * 1.2, '一発屋が効いていない');
  const wild = count('feather', ['wildSwing']);
  assert.ok(wild.own > base.own * 1.2 && wild.opp > base.opp * 1.1, '大振りが効いていない');
});

// 必殺技の受け口（完了条件5。docs/api.md 7節 M6-7）。T-604a のあいだは誰も技を持たない（覚えるのは T-605）。
// ここでは技を持たせた選手で、発動の条件・1試合の上限・happenings の skill を確かめる
test('config.skills：11の技に key・label・line・upgradeOf・uses・when があり、系統は attack・guard・mental', () => {
  assert.strictEqual(config.skills.length, 11);
  const keys = new Set();
  for (const s of config.skills) {
    assert.ok(s.key && s.label && !keys.has(s.key), J(s));
    keys.add(s.key);
    assert.ok(['attack', 'guard', 'mental'].indexOf(s.line) >= 0, J(s));
    assert.ok(Number.isInteger(s.uses) && s.uses >= 1, J(s));
    assert.ok(typeof s.when === 'string', J(s));
    if (s.upgradeOf) assert.ok(config.skills.some((x) => x.key === s.upgradeOf && x.line === s.line), J(s));
  }
  // 系統ごとの数（攻撃5・守り3・メンタル3。企画書10.5節）
  const by = (line) => config.skills.filter((s) => s.line === line).length;
  assert.deepStrictEqual([by('attack'), by('guard'), by('mental')], [5, 3, 3]);
});

test('通しプレイで出る技は、自分がその試合の前に持っていた技だけ。持っていない間は出ず、1つの技は1試合に uses 回まで（M6 の T-605）', () => {
  let withSkills = 0;
  let fired = 0;
  for (const b of played().bouts) {
    const count = {};
    for (const r of b.rows) {
      for (const h of r.happenings) {
        if (h.key !== 'skill') continue;
        assert.strictEqual(h.side, 'own', b.where);
        assert.ok(b.skills.indexOf(h.skill) >= 0, b.where);
        count[h.skill] = (count[h.skill] || 0) + 1;
        fired += 1;
      }
    }
    for (const k of Object.keys(count)) assert.ok(count[k] <= Dopa.bout.skill(k).uses, b.where + ' ' + k);
    if (b.skills.length) withSkills += 1;
  }
  // 通しプレイの中で技を持って戦う試合があり、技が出ている
  assert.ok(withSkills > 200 && fired > 100, J({ withSkills, fired }));
});

// 技を持たせて直接回し、ラウンドごとの技の出方を集める
function withSkill(key, n, extra) {
  const e = extra || {};
  const rng = Dopa.rng.create(e.seed || 9);
  const out = [];
  for (let i = 0; i < n; i += 1) {
    const rounds = [4, 6, 10, 12][i % 4];
    const d = e.diff !== undefined ? e.diff : (i % 13) - 6;
    const own = Dopa.bout.opponentAbilities(rng, 75, STYLES[i % 3], rounds);
    const opp = Dopa.bout.opponentAbilities(rng, 75 - d, STYLES[(i + 1) % 3], rounds);
    const res = Dopa.bout.run(Dopa.rng.create(rng.int(4294967296)), {
      rounds,
      weightClass: WEIGHTS[i % 7],
      own: { power: 75, abilities: own, skills: [key], perks: [], adviceRisk: !!e.adviceRisk },
      opponent: { power: 75 - d, abilities: opp, skills: [], perks: [] },
    });
    out.push(res);
  }
  return out;
}
const fired = (row, key) => row.happenings.filter((h) => h.key === 'skill' && h.skill === key && h.side === 'own').length;

test('必殺技：1つの技は1試合に uses 回まで。出たラウンドの happenings に { key: skill, side: own, skill }。相手の技は出ない', () => {
  for (const def of config.skills) {
    let total = 0;
    for (const res of withSkill(def.key, 400)) {
      let n = 0;
      for (const r of res.rows) {
        n += fired(r, def.key);
        assert.ok(!r.happenings.some((h) => h.key === 'skill' && h.side === 'opponent'), def.key);
        // 出た技は持っている技だけ
        for (const h of r.happenings) if (h.key === 'skill') assert.strictEqual(h.skill, def.key);
      }
      assert.ok(n <= def.uses, def.key + ' ' + n);
      assert.strictEqual(n, res.uses.own[def.key] || 0, def.key);
      total += n;
    }
    // どの技も、実際に出る
    assert.ok(total > 0, def.key + ' が一度も出ない');
  }
});

// 各ラウンドの始めの値（前の行の終わりの値。インターバルの戻りは前の行にない）
function startOf(res, i) {
  return i === 0 ? res.gauges : { own: res.rows[i - 1].own, opponent: res.rows[i - 1].opponent };
}

test('必殺技の発動の条件：上り調子は試合の始め、フルスイングは相手の体力が減ってから、鉄壁ガード・背水の陣は体力が減ったか（前のラウンドを取られた／勧告のおそれ）', () => {
  // 上り調子：出るのは試合の始めだけ（1R の行）。出た試合は始まりのメンタルが上がり、出なかった試合は始まりの値のまま。
  // 出る率は config の base（M6 の T-605 で、必ず出る形から確率にした）
  const rise = config.skills.find((s) => s.key === 'rising');
  let rose = 0;
  for (const res of withSkill('rising', 400)) {
    const f = fired(res.rows[0], 'rising');
    rose += f;
    assert.strictEqual(res.gauges.own.mental, f ? Math.min(B.gaugeMax, B.start.mental + rise.mental + B.mental.skill) : B.start.mental);
    for (const r of res.rows.slice(1)) assert.strictEqual(fired(r, 'rising'), 0);
  }
  assert.ok(Math.abs(rose / 400 - Math.min(1, rise.base)) < 0.08, rose);
  // フルスイング：相手の体力が oppHpAtMost 以下のラウンドだけ（ラウンドの始めの値）
  for (const key of ['fullSwing', 'fullSwingPlus']) {
    const def = config.skills.find((s) => s.key === key);
    for (const res of withSkill(key, 300)) {
      res.rows.forEach((r, i) => {
        if (fired(r, key)) assert.ok(startOf(res, i).opponent.hp <= def.oppHpAtMost + 0.5, key + ' ' + J(startOf(res, i)));
      });
    }
  }
  // 鉄壁ガード：体力が hpAtMost 以下か、前のラウンドを取られた
  const wall = config.skills.find((s) => s.key === 'ironWall');
  for (const res of withSkill('ironWall', 300)) {
    res.rows.forEach((r, i) => {
      if (!fired(r, 'ironWall')) return;
      const lostLast = i > 0 && res.rows[i - 1].winner === 'opponent';
      assert.ok(lostLast || startOf(res, i).own.hp <= wall.hpAtMost + 0.5, J(r));
    });
  }
  // 背水の陣：体力が hpAtMost 以下か、負けると引退勧告のおそれ（adviceRisk）
  const last = config.skills.find((s) => s.key === 'lastStand');
  for (const res of withSkill('lastStand', 300)) {
    res.rows.forEach((r, i) => {
      if (fired(r, 'lastStand')) assert.ok(startOf(res, i).own.hp <= last.hpAtMost + 0.5, J(r));
    });
  }
  assert.ok(withSkill('lastStand', 100, { adviceRisk: true }).some((res) => res.rows.some((r) => fired(r, 'lastStand'))), '勧告のおそれで背水の陣が出ない');
  // 必殺カウンター：劣勢（体力かメンタルが相手より下）のラウンドだけ
  for (const res of withSkill('counter', 300)) {
    res.rows.forEach((r, i) => {
      if (!fired(r, 'counter')) return;
      const s = startOf(res, i);
      assert.ok(s.own.hp < s.opponent.hp + 0.5 || s.own.mental < s.opponent.mental + 0.5, J(s));
    });
  }
});

test('必殺技の発動の条件：超タフネスはダウンしたラウンドだけ、不死鳥は負けになる所（出たラウンドで KO・TKO 負けにならず、試合が続く）', () => {
  for (const res of withSkill('superTough', 600, { diff: -8 })) {
    res.rows.forEach((r) => {
      if (fired(r, 'superTough')) assert.strictEqual(r.own.down, 1, J(r));
    });
  }
  let phoenix = 0;
  for (const res of withSkill('phoenix', 800, { diff: -8 })) {
    res.rows.forEach((r, i) => {
      if (!fired(r, 'phoenix')) return;
      phoenix += 1;
      // 不死鳥が出たラウンドでは負けない（3度目のダウンでは出ないので、3ダウンの TKO にもならない。D-159 (1)）
      const isLast = i === res.rows.length - 1;
      assert.ok(!(isLast && /^(ko|tko)Loss$/.test(res.key)), res.key + ' ' + J(r));
      assert.ok(r.own.hp > 0, J(r));
    });
  }
  assert.ok(phoenix > 20, phoenix);
});

// 自分に skills を持たせて Dopa.bout.run を回す。乱数の chance を包み、確率が mark の抽選の数を数える（draws）。
// 技の base を mark（ほかの抽選と重ならない値）にしておけば、その技の抽選の数になる
function drawsWith(skills, n, extra) {
  const e = extra || {};
  const rng = Dopa.rng.create(e.seed || 159);
  const out = [];
  for (let i = 0; i < n; i += 1) {
    const rounds = [4, 6, 10, 12][i % 4];
    const d = e.diff !== undefined ? e.diff : (i % 13) - 6;
    const own = Dopa.bout.opponentAbilities(rng, 75, STYLES[i % 3], rounds);
    const opp = Dopa.bout.opponentAbilities(rng, 75 - d, STYLES[(i + 1) % 3], rounds);
    const seed = rng.int(4294967296);
    const ctx = {
      rounds,
      weightClass: WEIGHTS[i % 7],
      own: { power: 75, abilities: own, skills, perks: [], adviceRisk: false },
      opponent: { power: 75 - d, abilities: opp, skills: [], perks: [] },
    };
    const r = Dopa.rng.create(seed);
    const chance = r.chance;
    let draws = 0;
    r.chance = (p) => {
      if (p === e.mark) draws += 1;
      return chance(p);
    };
    out.push({ res: Dopa.bout.run(r, ctx), draws, ctx, seed });
  }
  return out;
}
// 行ごとの、その行までの自分のダウンの数（体力0のダウンを含む。試合の中の s.downs と同じ）
function downsSoFar(res) {
  let n = 0;
  return res.rows.map((r) => (n += r.own.down));
}
// config の技の値を一時的に変えて fn を回す
function withDef(key, patch, fn) {
  const def = config.skills.find((s) => s.key === key);
  const keep = {};
  for (const k of Object.keys(patch)) keep[k] = def[k];
  try {
    Object.assign(def, patch);
    return fn(def);
  } finally {
    Object.assign(def, keep);
  }
}
const MARK = 0.3137;

test('D-159 (1)：3度目のダウン（そのダウンで tkoDowns に届く）では、不死鳥も超タフネスも出ない。体力0と3度目でないダウンは不死鳥が防ぐ', () => {
  const tko = B.down.tkoDowns;
  // 不死鳥（いまの値）：3度目のダウンの行では出ない。出るのは、3度目でないダウンで立てない所と、体力0の所
  let third = 0;
  let thirdKo = 0;
  let savedDown = 0;
  let savedHp = 0;
  for (const { res } of drawsWith(['phoenix'], 2000, { diff: -10 })) {
    const so = downsSoFar(res);
    res.rows.forEach((r, i) => {
      if (r.own.down === 1 && so[i] >= tko) {
        third += 1;
        assert.strictEqual(fired(r, 'phoenix'), 0, '3度目のダウンで不死鳥が出た ' + J(r));
        if (res.key === 'koLoss' && i === res.rows.length - 1) thirdKo += 1;
      }
      if (fired(r, 'phoenix')) {
        if (r.own.down === 1) savedDown += 1;
        else savedHp += 1;
      }
    });
  }
  assert.ok(third > 100 && thirdKo > 10, J({ third, thirdKo }));
  assert.ok(savedDown > 20 && savedHp > 20, J({ savedDown, savedHp }));

  // 超タフネスはいまの値（base 1）では最初のダウンで必ず出るので、base を下げて3度目のダウンまで残る試合を作る
  withDef('superTough', { base: MARK }, () => {
    let left = 0;
    for (const { res } of drawsWith(['superTough'], 2000, { diff: -10, mark: MARK })) {
      const so = downsSoFar(res);
      let usedYet = false;
      res.rows.forEach((r, i) => {
        if (r.own.down === 1 && so[i] >= tko) {
          assert.strictEqual(fired(r, 'superTough'), 0, '3度目のダウンで超タフネスが出た ' + J(r));
          if (!usedYet) left += 1;
        }
        if (fired(r, 'superTough')) usedYet = true;
      });
    }
    assert.ok(left > 100, '超タフネスを残したまま3度目のダウンになった試合が少ない: ' + left);
  });
});

test('D-159 (1)：3度目のダウンでは、不死鳥・超タフネスの抽選もしない（1試合1回の権利を使わない）', () => {
  const tko = B.down.tkoDowns;
  // 不死鳥（base を MARK に下げる）：抽選は KO・TKO で負けになる所で、まだ使っていないときだけ（出れば権利を使い、外れれば負けて終わる）。
  // 3度目のダウンで立てずに KO 負けした試合（koLoss で、最後の行が3度目のダウン）では抽選しない
  withDef('phoenix', { base: MARK }, () => {
    let ko3 = 0;
    for (const { res, draws } of drawsWith(['phoenix'], 3000, { diff: -10, mark: MARK })) {
      assert.ok(draws <= 1, J({ draws, key: res.key }));
      const so = downsSoFar(res);
      const lastI = res.rows.length - 1;
      const firedAny = res.rows.some((r) => fired(r, 'phoenix'));
      if (firedAny) assert.strictEqual(draws, 1);
      if (!firedAny && res.key === 'koLoss' && res.rows[lastI].own.down === 1 && so[lastI] >= tko) {
        ko3 += 1;
        assert.strictEqual(draws, 0, '3度目のダウンで不死鳥の抽選をした ' + J(res.rows[lastI]));
        assert.ok(!res.uses.own.phoenix, J(res.uses));
      }
    }
    assert.ok(ko3 > 10, '3度目のダウンで KO 負けした試合が少ない: ' + ko3);
  });
  // 不死鳥（いまの値）：3度目のダウンで負けた試合は、技を持たない同じ種の試合と1手も違わない（抽選も効きもない）
  let same = 0;
  for (const { res, ctx, seed } of drawsWith(['phoenix'], 1500, { diff: -10 })) {
    if (res.rows.some((r) => fired(r, 'phoenix'))) continue;
    const plain = Dopa.bout.run(Dopa.rng.create(seed), Object.assign({}, ctx, { own: Object.assign({}, ctx.own, { skills: [] }) }));
    const so = downsSoFar(res);
    const lastI = res.rows.length - 1;
    if (res.lost && res.rows[lastI].own.down === 1 && so[lastI] >= tko) same += 1;
    assert.strictEqual(J(Object.assign({}, res, { uses: null })), J(Object.assign({}, plain, { uses: null })));
  }
  assert.ok(same > 50, same);
  // 超タフネス（base を MARK に下げる）：抽選はダウンしたラウンドで、まだ使っていず、そのダウンが3度目でないときだけ。
  // 抽選の数は「最初に出るまでの、3度目でないダウンの行」の数（最後の行が体力0だけのダウンなら1つ少ない）
  withDef('superTough', { base: MARK }, () => {
    let left = 0;
    for (const { res, draws } of drawsWith(['superTough'], 2000, { diff: -10, mark: MARK })) {
      const so = downsSoFar(res);
      let expected = 0;
      let usedYet = false;
      res.rows.forEach((r, i) => {
        if (usedYet || r.own.down !== 1) return;
        if (so[i] < tko) expected += 1;
        else left += 1;
        if (fired(r, 'superTough')) usedYet = true;
      });
      assert.ok(draws === expected || draws === expected - 1, J({ draws, expected, key: res.key }));
    }
    assert.ok(left > 100, left);
  });
});

test('超タフネス（D-148）：立ったラウンドまでは出来の上がり（rating）に関係なく同じ。立ったあとのラウンドだけ出来が上がる。1試合1回', () => {
  const def = config.skills.find((s) => s.key === 'superTough');
  assert.ok(def.rating > 0 && def.uses === 1, J(def));
  // rating を 0 と大きい値にして、同じ種で回し比べる（大きい値なら、立ったあとのラウンドは全部取る）
  const BIG = 200;
  const keep = def.rating;
  let zero;
  let big;
  try {
    def.rating = 0;
    zero = withSkill('superTough', 400, { diff: -8, seed: 148 });
    def.rating = BIG;
    big = withSkill('superTough', 400, { diff: -8, seed: 148 });
  } finally {
    def.rating = keep;
  }
  let risen = 0;
  let afterRounds = 0;
  let laterDowns = 0;
  let laterKo = 0;
  zero.forEach((a, i) => {
    const b = big[i];
    const k = a.rows.findIndex((r) => fired(r, 'superTough'));
    if (k < 0) {
      // 出なかった試合は、rating に関係なく全部同じ
      assert.strictEqual(J(b), J(a));
      return;
    }
    risen += 1;
    // 立ったラウンドまで（出来は立つ前に決まる）は同じ
    assert.strictEqual(J(b.rows.slice(0, k + 1)), J(a.rows.slice(0, k + 1)), 'i=' + i);
    assert.strictEqual(b.rows.findIndex((r) => fired(r, 'superTough')), k);
    // 立ったあとのラウンドは、出来が上がる（大きい値なら全部取る）
    for (const r of b.rows.slice(k + 1)) {
      afterRounds += 1;
      assert.strictEqual(r.winner, 'own', 'i=' + i + ' ' + J(r));
    }
    // 1試合1回：2つ目のダウンでは出ない。立てなければ KO・TKO で負ける
    assert.strictEqual(a.rows.filter((r) => fired(r, 'superTough')).length, 1);
    for (const r of a.rows.slice(k + 1)) laterDowns += r.own.down;
    if (/^(ko|tko)Loss$/.test(a.key) && a.rows.length - 1 > k) laterKo += 1;
  });
  assert.ok(risen > 100 && afterRounds > 300, J({ risen, afterRounds }));
  assert.ok(laterDowns > 50 && laterKo > 20, J({ laterDowns, laterKo }));
});

test('必殺技の効き方：技を持つと、差0の相手への勝率が上がる（技なしと同じ種で比べる）', () => {
  const winRate = (skills) => calib.measure(Dopa, { diffs: [0], n: 1500, seed: 4242, own: 'opp', skills })[0].winRate;
  const none = winRate([]);
  for (const def of config.skills) {
    const up = winRate([def.key]) - none;
    assert.ok(up > 0, def.key + ' の上がり ' + (up * 100).toFixed(1) + 'pt');
  }
});
