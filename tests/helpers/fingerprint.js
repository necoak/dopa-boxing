'use strict';
// 「足すだけ」を確かめる指紋の道具（T-220）。
// 同じシードと、戻る（back）を含まない同じ操作の並びで通しプレイし、
// イベントと乱数の位置、state、view をそれぞれ FNV-1a でつないだ指紋を返す。
// state と view からは、T-220 で足した項目（下の stripState・stripView）を除いてから測るので、
// 足す前（HEAD）のエンジンにかけても同じ指紋になる。足す前の指紋は、足す前のエンジンの写しに
// この道具をかけて取った（tests/engine/text-tables.test.js）。
//
// T-222（docs/api.md 7節 E17・E18）で、HEAD と違ってよいものが2つ増えた。指紋は取り直さず、
// 測る前に下の toBeforeT222*（足す前の形に戻す）をかける：
//   a. 足した tag（gymLottery のイベント、state.gym.lottery、view.gym.lottery）を除く
//   b. 怪我の重さの言い方（injury のイベント、injury の局面の待ち行列と view.current、
//      state.pending.injuryLabel、view.condition.injury.label）を、新しい言葉から古い言葉
//      （軽い怪我→軽傷、重い怪我→中傷、ドクターストップ→重傷）に戻す。重さ（severity）ごとに、
//      いまの config の label と同じときだけ戻す（違う文字ならそのまま残り、指紋が食い違う）

const MODES = ['normal', 'easy', 'veryEasy'];

function fnv(text, h) {
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

const J = (value) => JSON.stringify(value);

// T-222 の前の、怪我の重さの言い方（config.injury.severity の label）
const LABELS_BEFORE_T222 = { light: '軽傷', mid: '中傷', severe: '重傷' };

// severity の行の label がいまの config の言葉なら、T-222 の前の言葉に戻す
function oldInjuryLabel(Dopa, severity, label) {
  const row = Dopa.config.injury.severity.find((r) => r.key === severity);
  if (row && label === row.label && LABELS_BEFORE_T222[severity]) return LABELS_BEFORE_T222[severity];
  return label;
}

// イベントの並びを T-222 の前の形に戻す（写しを返す）
function toBeforeT222Events(Dopa, events) {
  const copy = JSON.parse(J(events));
  for (const ev of copy) {
    if (ev.type === 'gymLottery') delete ev.tag;
    if (ev.type === 'injury') ev.label = oldInjuryLabel(Dopa, ev.severity, ev.label);
  }
  return copy;
}

// state（の写し）を T-222 の前の形に戻す
function toBeforeT222State(Dopa, copy) {
  if (copy.gym && copy.gym.lottery) delete copy.gym.lottery.tag;
  if (copy.pending && copy.pending.injuryLabel) {
    copy.pending.injuryLabel = oldInjuryLabel(Dopa, copy.pending.injurySeverity, copy.pending.injuryLabel);
  }
  for (const item of copy.queue || []) {
    if (item.phase === 'injury' && item.data) item.data.label = oldInjuryLabel(Dopa, item.data.severity, item.data.label);
  }
  return copy;
}

// view（の写し）を T-222 の前の形に戻す
function toBeforeT222View(Dopa, copy) {
  if (copy.gym && copy.gym.lottery) delete copy.gym.lottery.tag;
  if (copy.phase === 'injury' && copy.current) copy.current.label = oldInjuryLabel(Dopa, copy.current.severity, copy.current.label);
  const hurt = copy.condition && copy.condition.injury;
  if (hurt) hurt.label = oldInjuryLabel(Dopa, hurt.severity, hurt.label);
  return copy;
}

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
  hView = fnv(J(toBeforeT222View(Dopa, stripView(Dopa.engine.view(first)))), hView);
  playNoBack(Dopa, seed, saved, (before, action, out) => {
    steps += 1;
    hEvents = fnv(J(toBeforeT222Events(Dopa, out.events)) + '|' + out.state.rng, hEvents);
    hState = fnv(J(toBeforeT222State(Dopa, stripState(out.state))), hState);
    hView = fnv(J(toBeforeT222View(Dopa, stripView(Dopa.engine.view(out.state)))), hView);
  });
  return [hEvents.toString(16), hState.toString(16), hView.toString(16), steps].join('/');
}

module.exports = {
  fnv,
  stripState,
  stripView,
  playNoBack,
  makeSaved,
  fingerprint,
  MODES,
  LABELS_BEFORE_T222,
  toBeforeT222Events,
  toBeforeT222State,
  toBeforeT222View,
};
