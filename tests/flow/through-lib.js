'use strict';
// 通しプレイ1万回（T-303）の道具。through.test.js（本体）と through-worker.js（worker_threads の子）が使う。
// *.test.js ではないので tests/index.js は読み込まない。
//
// 1人ぶんの流れ：Dopa.engine.create → actions から（テストの中のシード付き乱数で）操作を選ぶ → result に着く → finish。
// 毎歩の確かめ：
//   - state と view と events が「素の JSON の値」だけでできている（undefined・NaN・関数・クラスがない）
//   - JSON で往復した state に apply しても同じ（apply・view・actions が渡した state を書き換えない）。
//     5歩に1回は、元の state にも apply して、往復した state の結果と同じことを見る
//   - actions から選んだ操作が rejected にならない
//   - 能力が 0〜上限、勝＋敗＋分＝試合数
// 終わりの確かめ：引退の形がちょうど1つ、toRecord が null になるのはドクターストップだけ、保存の形。

const { loadEngine } = require('../helpers/engine.js');

// docs/api.md 4節の局面の表（17個）。これ以外の局面が出たら落とす
const PHASES = [
  'mode', 'create', 'created', 'weightClass', 'seniors', 'gym', 'rankAnnounce', 'term', 'proTest',
  'promote', 'titleChoice', 'advice', 'injury', 'milestone', 'classChange', 'transfer', 'result',
];

// 1人あたりの操作の数の上限（finish は数えない）。ふつうの1人は100歩ほど。上限までに result に着かなければ落とす
const MAX_OPS = 1500;
// 「戻る」を選ぶ確率と、1人あたりの上限。「自分でやめる」を選ぶ確率（quit が出せる局面の1歩ごと）
const P_BACK = 0.07;
const MAX_BACKS = 12;
const P_QUIT = 0.006;
// モード選択の画面では、この確率で決めたモードを選ぶ（残りは出ている選択肢から一様に。3モードを均等に回すため）
const P_KEEP_MODE = 0.85;
// 先輩を連れていく確率（保存した選手の道具を渡す）
const P_SENIORS = 0.4;
// 元の state にも apply して比べる間隔（歩）
const CROSS_EVERY = 5;
// 同じシードをもう一度回して同じ結果になることを確かめる間隔（シード番号）
const REPLAY_EVERY = 97;

// テストの中の、シード付き乱数（エンジンの rng には頼らない）
function mulberry32(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (n) => Math.floor(next() * n),
    chance: (p) => next() < p,
    pick: (list) => list[Math.floor(next() * list.length)],
  };
}

// 素の JSON の値だけか（vm の中で作られた値も通す）。問題があればその場所を文字で返す
function jsonProblem(v, where, depth) {
  if (v === null) return null;
  const t = typeof v;
  if (t === 'string' || t === 'boolean') return null;
  if (t === 'number') return Number.isFinite(v) && !Object.is(v, -0) ? null : where + ' が数でない（' + v + '）';
  if (t !== 'object') return where + ' が ' + t;
  if (depth > 40) return where + ' が深すぎる（循環？）';
  if (Array.isArray(v)) {
    for (let i = 0; i < v.length; i += 1) {
      const p = jsonProblem(v[i], where + '[' + i + ']', depth + 1);
      if (p) return p;
    }
    return null;
  }
  const proto = Object.getPrototypeOf(v);
  if (proto !== null && Object.getPrototypeOf(proto) !== null) return where + ' が素のオブジェクトでない';
  for (const k of Object.keys(v)) {
    const p = jsonProblem(v[k], where + '.' + k, depth + 1);
    if (p) return p;
  }
  return null;
}

function fail(msg) {
  throw new Error(msg);
}

function makeKit() {
  const Dopa = loadEngine();
  const config = Dopa.config;
  const modeCap = {};
  for (const m of config.modes) modeCap[m.key] = m.abilityCap;
  const endingSaved = {};
  for (const e of config.career.endings) endingSaved[e.key] = !!e.saved;
  return { Dopa, config, modeCap, endingSaved, modeKeys: config.modes.map((m) => m.key) };
}

// 先輩の道具（保存した選手）を、決まったシードの通しから作る。名鑑の読み書きと同じ形（JSON で往復した値）
function makeSeniorPool(kit, n) {
  const pool = [];
  for (let seed = 900001; pool.length < n && seed < 900200; seed += 1) {
    try {
      const r = playOne(kit, seed, { quick: true });
      if (r.record) pool.push(JSON.parse(JSON.stringify(r.record)));
    } catch (e) {
      // 道具づくりで落ちても、通し本体の失敗として seed 付きで報告されるので、ここでは先輩の道具に入れないだけ
    }
  }
  return pool;
}

const KANA = 'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわん';

// 1つのシードを最後まで遊ぶ。例外はそのまま投げる（呼び出し側が seed を付けて集める）。
// opts.quick：先輩の道具づくり用（毎歩の確かめを省く）
function playOne(kit, seed, opts) {
  const { Dopa, config, modeCap, modeKeys } = kit;
  const quick = !!(opts && opts.quick);
  const rnd = mulberry32(Dopa.rng.toSeed(seed) ^ 0x5bd1e995);
  const wantMode = modeKeys[seed % modeKeys.length];
  const saved = !quick && opts && opts.pool && rnd.chance(P_SENIORS) ? opts.pool : undefined;

  // 4人に1人は「粘る」遊び方：引退を勧められても断り、王座を獲ったら引退を選ばず、自分でやめない（年齢上限まで届く形も回すため）
  const stubborn = seed % 4 === 3;
  let st = Dopa.engine.create({ seed, mode: wantMode, saved });
  const tally = { phases: {}, actions: {}, answers: { yes: 0, no: 0 }, titleChoices: {}, endingEvents: 0, finishedEvents: 0, namePicks: 0, seniorsChosen: 0 };
  const phasesSeen = [];
  let ops = 0;
  let backs = 0;
  let nameN = 0;

  const note = (phase) => {
    tally.phases[phase] = (tally.phases[phase] || 0) + 1;
  };

  for (;;) {
    if (PHASES.indexOf(st.phase) < 0) fail('局面表（api.md 4節）にない局面: ' + st.phase);
    note(st.phase);
    if (phasesSeen[phasesSeen.length - 1] !== st.phase) phasesSeen.push(st.phase);
    if (st.phase === 'result') break;
    ops += 1;
    if (ops > MAX_OPS) fail('操作 ' + MAX_OPS + ' 回までに result に着かない（phase=' + st.phase + '）');

    const s1 = JSON.stringify(st);
    const st2 = JSON.parse(s1);
    if (!quick) {
      const p = jsonProblem(st, 'state', 0);
      if (p) fail('state が素の JSON でない: ' + p + '（phase=' + st.phase + '）');
    }

    const view = Dopa.engine.view(st2);
    if (!quick) {
      // 素の JSON の値だけ（undefined・NaN・-0・関数・クラスがない）なら、JSON で往復して必ず同じになる。
      // 歩の数が多いので、文字にして戻す往復そのものは CROSS_EVERY 歩に1回
      const pv = jsonProblem(view, 'view', 0);
      if (pv) fail('view が素の JSON でない: ' + pv + '（phase=' + st.phase + '）');
      if (ops % CROSS_EVERY === 0) {
        const vs = JSON.stringify(view);
        if (JSON.stringify(JSON.parse(vs)) !== vs) fail('view が JSON で往復して同じにならない（phase=' + st.phase + '）');
        if (JSON.stringify(JSON.parse(s1)) !== s1) fail('state が JSON で往復して同じにならない（phase=' + st.phase + '）');
      }
      if (view.phase !== st.phase) fail('view.phase が state.phase と違う: ' + view.phase + ' / ' + st.phase);
    }
    const actions = Dopa.engine.actions(st2);
    if (!actions.length) fail('出せる操作がない（phase=' + st.phase + '）');

    // ---- 操作を選ぶ ----
    let action;
    const backList = actions.filter((a) => a.type === 'back');
    const quitList = actions.filter((a) => a.type === 'quit');
    const rest = actions.filter((a) => a.type !== 'back' && a.type !== 'quit');
    if (backList.length && backs < MAX_BACKS && rnd.chance(P_BACK)) {
      backs += 1;
      action = backList[0];
    } else if (quitList.length && !stubborn && rnd.chance(P_QUIT)) {
      action = quitList[0];
    } else {
      let pool = rest.length ? rest : actions;
      if (stubborn) {
        if (st.phase === 'advice') pool = pool.filter((a) => !a.yes);
        if (st.phase === 'titleChoice') pool = pool.filter((a) => a.choice !== 'retire');
        if (!pool.length) pool = rest.length ? rest : actions;
      }
      action = pool[rnd.int(pool.length)];
      if (st.phase === 'mode' && rnd.chance(P_KEEP_MODE)) {
        const want = rest.find((a) => a.type === 'chooseMode' && a.mode === wantMode);
        if (want) action = want;
      }
    }
    action = JSON.parse(JSON.stringify(action));
    if (action.type === 'createBoxer') {
      // 名前は、空（おまかせの名前）・suggestName・自分で入れた短い名前のどれか
      const k = rnd.int(3);
      if (k === 1) {
        action.name = Dopa.engine.suggestName(st2, nameN);
        nameN += 1;
        tally.namePicks += 1;
      } else if (k === 2) {
        const len = 1 + rnd.int(config.create.nameMaxLength);
        let name = '';
        for (let i = 0; i < len; i += 1) name += KANA[rnd.int(KANA.length)];
        action.name = name;
      }
    }
    if (action.type === 'chooseSeniors' && view.choices && view.choices.length) {
      // 画面は、選べる選手の id から0〜上限人を選ぶ
      const ids = view.choices.map((c) => c.id);
      const want = rnd.int(Math.min(config.seniors.max, ids.length) + 1);
      const chosen = [];
      while (chosen.length < want) {
        const id = ids[rnd.int(ids.length)];
        if (chosen.indexOf(id) < 0) chosen.push(id);
      }
      action.ids = chosen;
      tally.seniorsChosen += chosen.length;
    }
    tally.actions[action.type] = (tally.actions[action.type] || 0) + 1;
    if (action.type === 'answer') tally.answers[action.yes ? 'yes' : 'no'] += 1;
    if (action.type === 'titleAction') tally.titleChoices[action.choice] = (tally.titleChoices[action.choice] || 0) + 1;

    // ---- 進める ----
    const out = Dopa.engine.apply(st2, action);
    if (JSON.stringify(st2) !== s1) fail('apply・view・actions が渡した state を書き換えた（phase=' + st.phase + ' / ' + action.type + '）');
    const rejected = out.events.find((e) => e.type === 'rejected');
    if (rejected) fail('actions の操作がはじかれた: ' + st.phase + ' / ' + action.type + ' / ' + rejected.reason);
    if (!quick) {
      const pe = jsonProblem(out.events, 'events', 0);
      if (pe) fail('events が素の JSON でない: ' + pe + '（' + st.phase + ' / ' + action.type + '）');
      if (ops % CROSS_EVERY === 0) {
        const again = Dopa.engine.apply(st, action);
        if (JSON.stringify(again.state) !== JSON.stringify(out.state) || JSON.stringify(again.events) !== JSON.stringify(out.events)) {
          fail('JSON で往復した state と元の state で apply の結果が違う（' + st.phase + ' / ' + action.type + '）');
        }
      }
      checkStep(kit, out.state, modeCap);
    }
    for (const e of out.events) {
      if (e.type === 'retired') tally.endingEvents += 1;
    }
    st = out.state;
  }

  // result に着いた。finish まで
  const fin = Dopa.engine.apply(JSON.parse(JSON.stringify(st)), { type: 'finish' });
  if (fin.events.some((e) => e.type === 'rejected')) fail('finish がはじかれた');
  tally.finishedEvents = fin.events.filter((e) => e.type === 'finished').length;
  tally.actions.finish = 1;
  if (fin.state.phase !== 'result') fail('finish のあと result でなくなった: ' + fin.state.phase);

  const record = quick ? Dopa.save.toRecord(st) : checkFinished(kit, st, fin.state, tally, seed);
  return { state: st, record, tally, phasesSeen, ops, backs };
}

// 毎歩の不変条件（能力・戦績）
function checkStep(kit, st, modeCap) {
  const where = '（phase=' + st.phase + ' / term=' + st.term + '）';
  const cap = modeCap[st.mode];
  if (st.abilities) {
    for (const key of Object.keys(st.abilities)) {
      const v = st.abilities[key];
      if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > cap) fail('能力が範囲外: ' + key + '=' + v + '（上限 ' + cap + '）' + where);
    }
  }
  const r = st.career && st.career.record;
  if (r) {
    if (r.w + r.l + r.d !== r.fights) fail('勝＋敗＋分 が試合数に合わない: ' + JSON.stringify(r) + where);
    if (r.ko > r.w) fail('KO勝ちが勝ちより多い' + where);
    for (const k of ['w', 'l', 'd', 'ko', 'fights']) if (!(r[k] >= 0)) fail(k + ' が負' + where);
  }
}

function checkFinished(kit, st, afterFinish, tally, seed) {
  const { Dopa, config, modeCap, endingSaved } = kit;
  const where = '（mode=' + st.mode + '）';
  const keys = Object.keys(endingSaved);

  // 引退の形がちょうど1つ
  if (typeof st.ending !== 'string' || keys.indexOf(st.ending) < 0) fail('知らない引退の形: ' + st.ending + where);
  if (!st.result || st.result.ending !== st.ending) fail('結果カードの引退の形が state と違う' + where);
  if (afterFinish.ending !== st.ending) fail('finish で引退の形が変わった' + where);
  if (tally.endingEvents !== 1) fail('引退のイベント（retired）が ' + tally.endingEvents + ' 回' + where);
  if (tally.finishedEvents !== 1) fail('finish のイベント（finished）が ' + tally.finishedEvents + ' 回' + where);
  if (st.result.saved !== endingSaved[st.ending]) fail('result.saved が config の引退の形と合わない: ' + st.ending + ' / ' + st.result.saved + where);

  // 能力・戦績（終わりの state でもう一度。全部の能力がそろっていること）
  for (const key of config.abilityKeys) {
    if (typeof st.abilities[key] !== 'number') fail(key + ' がない' + where);
  }
  checkStep(kit, st, modeCap);
  const r = st.career.record;
  const proFights = st.history.fights.filter((f) => f.kind !== 'amateur').length;
  if (proFights !== r.fights) fail('プロの試合の記録の数 ' + proFights + ' と戦績の試合数 ' + r.fights + ' が合わない' + where);
  const age = Dopa.career.ageOf(st.term);
  if (!(age >= config.career.startAge && age <= config.career.hardRetireAge)) fail('年齢が範囲外: ' + age + where);
  if (st.mode === 'veryEasy' && st.ending === 'doctorStop') fail('超接待でドクターストップ' + where);

  // 保存：null になるのはドクターストップのときだけ
  const record = Dopa.save.toRecord(st);
  if (st.ending === 'doctorStop') {
    if (record !== null) fail('ドクターストップなのに toRecord が null でない' + where);
  } else {
    if (record === null) fail(st.ending + ' なのに toRecord が null' + where);
    if (!Dopa.save.isValid(record)) fail('toRecord の記録が isValid を通らない' + where);
    if (record.ending !== st.ending) fail('記録の引退の形が違う: ' + record.ending + where);
    const plainRecord = JSON.parse(JSON.stringify(record));
    const p = jsonProblem(record, 'record', 0);
    if (p) fail('記録が素の JSON でない: ' + p + where);
    const s = JSON.stringify(plainRecord);
    if (s.length > 4000) fail('記録が4,000文字を超えた: ' + s.length + where);
    const back = Dopa.save.parse(Dopa.save.serialize([record]));
    if (back.broken !== 0 || back.records.length !== 1) fail('1人の保存が往復できない（broken=' + back.broken + '）' + where);
    if (JSON.stringify(back.records[0]) !== s) fail('1人の保存が往復して同じにならない' + where);
  }
  return record;
}

// 1つの分担（seeds の配列）を回す。失敗は集めて続ける
function runSeeds(seeds) {
  const kit = makeKit();
  const pool = makeSeniorPool(kit, 4);
  const out = {
    runs: 0, ops: 0, maxOps: 0, backsTotal: 0,
    phases: {}, endings: {}, modes: {}, actions: {}, answers: { yes: 0, no: 0 }, titleChoices: {},
    namePicks: 0, seniorsChosen: 0, withSeniors: 0, replayed: 0,
    failures: [], records: [],
  };
  const add = (map, key, n) => {
    map[key] = (map[key] || 0) + n;
  };
  for (const seed of seeds) {
    try {
      const r = playOne(kit, seed, { pool });
      out.runs += 1;
      out.ops += r.ops;
      out.maxOps = Math.max(out.maxOps, r.ops);
      out.backsTotal += r.backs;
      add(out.modes, r.state.mode, 1);
      add(out.endings, r.state.ending, 1);
      for (const k of Object.keys(r.tally.phases)) add(out.phases, k, r.tally.phases[k]);
      for (const k of Object.keys(r.tally.actions)) add(out.actions, k, r.tally.actions[k]);
      for (const k of Object.keys(r.tally.titleChoices)) add(out.titleChoices, k, r.tally.titleChoices[k]);
      out.answers.yes += r.tally.answers.yes;
      out.answers.no += r.tally.answers.no;
      out.namePicks += r.tally.namePicks;
      out.seniorsChosen += r.tally.seniorsChosen;
      if (r.state.seniors && r.state.seniors.length) out.withSeniors += 1;
      if (r.record) out.records.push({ seed, mode: r.state.mode, record: JSON.parse(JSON.stringify(r.record)) });
      // 同じシードをもう一度回すと、同じ結果になる（シードの数え方は seed を REPLAY_EVERY で割った余りで決める）
      if (seed % REPLAY_EVERY === 0) {
        const again = playOne(kit, seed, { pool });
        if (JSON.stringify(again.state) !== JSON.stringify(r.state)) fail('同じシードを2回回すと結果が違う');
        out.replayed += 1;
      }
    } catch (e) {
      out.failures.push('seed=' + seed + ': ' + (e && e.message ? e.message : String(e)));
    }
  }
  return out;
}

module.exports = { PHASES, MAX_OPS, REPLAY_EVERY, makeKit, playOne, runSeeds, jsonProblem, mulberry32 };
