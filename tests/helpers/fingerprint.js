'use strict';
// 「足すだけ」を確かめる指紋の道具（T-220）。
// 同じシードと、戻る（back）を含まない同じ操作の並びで通しプレイし、
// イベントと乱数の位置、state、view をそれぞれ FNV-1a でつないだ指紋を返す。
// state と view からは、T-220 で足した項目（下の stripState・stripView）を除いてから測るので、
// 足す前（HEAD）のエンジンにかけても同じ指紋になる。足す前の指紋は、足す前のエンジンの写しに
// この道具をかけて取った（tests/engine/text-tables.test.js）。

const MODES = ['normal', 'easy', 'veryEasy'];

function fnv(text, h) {
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

const J = (value) => JSON.stringify(value);

// E13 のために足した内部の項目（gymDraw）を除く
function stripState(st) {
  const copy = JSON.parse(J(st));
  delete copy.gymDraw;
  for (const snap of copy.setupHistory || []) delete snap.gymDraw;
  return copy;
}

// E6〜E12 で view に足した項目を除く（〇〇の才の note は、足す前は '' だった）
function stripView(view) {
  const copy = JSON.parse(J(view));
  for (const p of copy.perks || []) if (p.kind === 'talent') delete p.note;
  if (copy.career) delete copy.career.classChangesLeft;
  if (copy.gym) delete copy.gym.matchmakingRate;
  for (const c of copy.choices || []) {
    if (copy.phase === 'seniors') {
      delete c.record;
      delete c.bestTitleLabel;
    }
    if (copy.phase === 'gym') delete c.trainingNote;
  }
  return copy;
}

// 通しプレイ（back は使わない。quit はまれに選ぶ）。
// 先輩選択では、保存の記録から 0〜3人を選ぶ。名前はシードが4の倍数のとき空（エンジンが名前を引く）
function playNoBack(Dopa, seed, saved, onStep) {
  const mode = MODES[seed % MODES.length];
  const pick = Dopa.rng.create((seed * 2654435761) >>> 0);
  const list = saved || [];
  let st = Dopa.engine.create({ seed, mode, saved: list });
  let steps = 0;
  while (st.phase !== 'result') {
    steps += 1;
    if (steps > 4000) throw new Error('終わらない（seed=' + seed + '）');
    const usable = Dopa.engine
      .actions(st)
      .filter((a) => (a.type !== 'back' && a.type !== 'quit') || (a.type === 'quit' && pick.int(50) === 0));
    let action;
    if (st.phase === 'mode') action = { type: 'chooseMode', mode };
    else if (st.phase === 'create') {
      action = { type: 'createBoxer', name: seed % 4 === 0 ? '' : '指紋' + seed, style: Dopa.config.styles[pick.int(Dopa.config.styles.length)].key };
    } else if (st.phase === 'seniors') {
      const count = pick.int(Math.min(Dopa.config.seniors.max, list.length) + 1);
      const ids = [];
      for (let i = 0; i < count; i += 1) ids.push(list[(seed + i) % list.length].id);
      action = { type: 'chooseSeniors', ids };
    } else action = usable[pick.int(usable.length)];
    const out = Dopa.engine.apply(st, action);
    if (out.events.some((e) => e.type === 'rejected')) throw new Error('はじかれた: ' + st.phase + ' / ' + J(action));
    if (onStep) onStep(st, action, out);
    st = out.state;
  }
  return st;
}

// 先輩に選べる保存の記録を作る（先輩なしで通しプレイし、保存される選手を count 人まで）
function makeSaved(Dopa, count, fromSeed) {
  const saved = [];
  const ends = [];
  for (let seed = fromSeed || 9000; saved.length < (count || 8) && seed < (fromSeed || 9000) + 400; seed += 1) {
    const end = playNoBack(Dopa, seed, []);
    const row = Dopa.save.toRecord(end);
    if (row) {
      saved.push(row);
      ends.push(end);
    }
  }
  return { saved, ends };
}

// 1つのシードの指紋：「イベントと乱数の位置 / state / view / 操作の数」
function fingerprint(Dopa, seed, saved) {
  let hEvents = 2166136261;
  let hState = 2166136261;
  let hView = 2166136261;
  let steps = 0;
  const first = Dopa.engine.create({ seed, mode: MODES[seed % MODES.length], saved: saved || [] });
  hView = fnv(J(stripView(Dopa.engine.view(first))), hView);
  playNoBack(Dopa, seed, saved, (before, action, out) => {
    steps += 1;
    hEvents = fnv(J(out.events) + '|' + out.state.rng, hEvents);
    hState = fnv(J(stripState(out.state)), hState);
    hView = fnv(J(stripView(Dopa.engine.view(out.state))), hView);
  });
  return [hEvents.toString(16), hState.toString(16), hView.toString(16), steps].join('/');
}

module.exports = { fnv, stripState, stripView, playNoBack, makeSaved, fingerprint, MODES };
