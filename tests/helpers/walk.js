'use strict';
// 通しプレイの道具（M7 の T-727・T-724・T-729・T-730）。back と quit は使わない。
// 選び方は無作為だが、choose(st, usable) が操作を返せばそれを使う。onStep(before, action, out) を手ごとに呼び、終わりの state を返す。
// 引く乱数はエンジンの外の別の流れ（シードから作る）なので、同じシードと同じ choose なら同じプレイになる
function walk(Dopa, options, onStep) {
  const o = options;
  const pick = Dopa.rng.create((o.seed * 2654435769 + 27) >>> 0);
  let st = Dopa.engine.create({ seed: o.seed, mode: o.mode, saved: o.saved || [] });
  for (let steps = 0; st.phase !== 'result'; steps += 1) {
    if (steps > 4000) throw new Error('終わらない（seed=' + o.seed + '）');
    const usable = Dopa.engine.actions(st).filter((a) => a.type !== 'back' && a.type !== 'quit');
    let action = o.choose ? o.choose(st, usable) : null;
    if (!action) {
      if (st.phase === 'mode') action = { type: 'chooseMode', mode: o.mode };
      else if (st.phase === 'create') action = { type: 'createBoxer', name: '通し' + o.seed, style: Dopa.config.styles[pick.int(Dopa.config.styles.length)].key };
      else if (st.phase === 'seniors') action = { type: 'chooseSeniors', ids: [] };
      else action = usable[pick.int(usable.length)];
    }
    const out = Dopa.engine.apply(st, action);
    if (out.events.some((e) => e.type === 'rejected')) throw new Error('はじかれた: ' + st.phase + ' / ' + JSON.stringify(action));
    if (onStep) onStep(st, action, out);
    st = out.state;
  }
  return st;
}

module.exports = { walk };
