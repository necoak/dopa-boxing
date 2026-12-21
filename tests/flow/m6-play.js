'use strict';
// M6 の回11（qa）の独立な検査の共通の道具。このファイルは `.test.js` で終わらないので、単独のテストとして読み込まれない。
// 通しプレイを、操作の並び（actions が返したもの）だけで動かす。dev-engine のテスト（tests/engine/bout.test.js など）の
// play とは別に、方針（勧告は2/3で受ける・王座は半分で上に挑む）とシードの範囲（3001〜）を変えてある。

const STYLES = ['fighter', 'boxer', 'boxerFighter'];

// 1人を作成から引退まで遊ばせる。onStep(before, action, out) を毎手呼ぶ。
// o.decide(st, acts) が操作を返せばそれを使う（null なら標準の選び方）
function playGame(Dopa, seed, mode, onStep, o) {
  const opts = o || {};
  const pick = Dopa.rng.create((seed * 2654435761 + 12345) >>> 0);
  let st = opts.state || Dopa.engine.create({ seed, mode, saved: opts.saved || [] });
  let steps = 0;
  while (st.phase !== 'result') {
    steps += 1;
    if (steps > 4000) throw new Error('終わらない（seed=' + seed + ' / ' + mode + '）');
    const acts = Dopa.engine.actions(st);
    const usable = acts.filter((a) => a.type !== 'back' && a.type !== 'quit');
    let action = opts.decide ? opts.decide(st, acts) : null;
    if (!action) {
      if (st.phase === 'mode') action = { type: 'chooseMode', mode };
      else if (st.phase === 'create') action = { type: 'createBoxer', name: '検', style: opts.style || STYLES[seed % 3] };
      else if (st.phase === 'seniors') action = { type: 'chooseSeniors', ids: opts.seniorIds || [] };
      else if (st.phase === 'advice') action = { type: 'answer', yes: pick.int(3) > 0 };
      else if (st.phase === 'titleChoice') {
        const up = acts.some((a) => a.choice === 'moveUp') && pick.int(2) === 0;
        action = { type: 'titleAction', choice: up ? 'moveUp' : 'defend' };
      } else if (st.phase === 'proTest' && st.queue[0] && st.queue[0].data.ask) action = { type: 'answer', yes: true };
      else if (st.phase === 'classChange') action = { type: 'cancel' };
      else action = usable[pick.int(usable.length)];
    }
    const out = Dopa.engine.apply(st, action);
    const bad = out.events.find((e) => e.type === 'rejected');
    if (bad) throw new Error('はじかれた: ' + st.phase + ' / ' + JSON.stringify(action) + ' / ' + bad.reason);
    if (onStep) onStep(st, action, out);
    st = out.state;
  }
  return st;
}

// 1回の操作のイベントから、プロの試合（fightStarted・fightRound の並び・fightResult）を取り出す
function boutsOf(events) {
  const list = [];
  let cur = null;
  for (const e of events) {
    if (e.type === 'fightStarted') cur = e.gauges ? { started: e, rows: [], result: null } : null; // アマの大会（gauges なし）は対象外
    else if (e.type === 'fightRound' && cur) cur.rows.push(e);
    else if (e.type === 'fightResult' && cur) {
      cur.result = e;
      list.push(cur);
      cur = null;
    }
  }
  return list;
}

module.exports = { playGame, boutsOf, STYLES };
