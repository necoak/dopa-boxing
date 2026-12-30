// 主ボタンの道を node でなぞる部品（T-306。持ち主：e2e）。使い方は search.mjs の先頭のコメント。
//
// through.e2e.mjs・flow.e2e.mjs は、画面の [data-primary]（主ボタン）を押し続けて道を決める。主ボタンをどれにするかは
// 画面（src/ui/screen-*.js）が DOM を組みながら決めていて、node から読み込める形の関数になっていない。だから、ここに
// 同じ決め方を書き写してある（下の PRIMARY。どの画面のどの行を写したかを1行ずつ書いた）。
// 写しが画面とずれたら気づけるように、check.mjs（ブラウザで本物の主ボタンを押し続け、Dopa.ui.game.act に渡った操作を
// 1つずつ記録して、ここで作った操作の並びと突き合わせる）を npm run e2e の入口から回す（search.mjs の先頭のコメント）。
//
// エンジンは tests/helpers/engine.js の読み方（src/engine/order.json の順に vm で読む）で読む。dist は読まない
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { loadEngine } = require('../../helpers/engine.js');

export function engine() {
  return loadEngine().engine;
}

const findKey = (list, key) => (list || []).find((x) => x && x.key === key) || null;
// Dopa.ui.game.find と同じ（data.actions から合う操作を1つ）。画面は見つけた操作の物をそのまま game.act に渡す
const find = (acts, test) => acts.find(test) || null;

// 局面ごとの主ボタンの操作（画面が game.act に渡すもの）。主ボタンがない・押しても何もしないなら null
export const PRIMARY = {
  // screen-mode.js：choices（actions にあるモード）のうち key が view.mode のカードが主ボタン
  mode: (v, acts) => {
    const c = (v.choices || []).filter((x) => find(acts, (a) => a.type === 'chooseMode' && a.mode === x.key)).find((x) => x.key === v.mode);
    return c ? find(acts, (a) => a.type === 'chooseMode' && a.mode === c.key) : null;
  },
  // screen-create.js：「決定」。名前は入れない（控えの名前は空）、スタイルは actions にある先頭のスタイル
  create: (v, acts) => {
    const s = (v.choices || []).filter((x) => find(acts, (a) => a.type === 'createBoxer' && a.style === x.key))[0];
    const a = s ? find(acts, (x) => x.type === 'createBoxer' && x.style === s.key) : null;
    return a ? { type: 'createBoxer', style: a.style, name: '' } : null;
  },
  // screen-created.js：「次へ」
  created: (v, acts) => find(acts, (a) => a.type === 'next'),
  // screen-weight.js：actions にある階級のうち、適性（fit）の最初
  weightClass: (v, acts) => {
    const c = (v.choices || []).filter((x) => find(acts, (a) => a.type === 'chooseWeightClass' && a.weightClass === x.key)).filter((x) => x.fit)[0];
    return c ? find(acts, (a) => a.type === 'chooseWeightClass' && a.weightClass === c.key) : null;
  },
  // screen-seniors.js：先輩を選ばずに進む（chooseSeniors に ids: []）
  seniors: (v, acts) => {
    const c = find(acts, (a) => a.type === 'chooseSeniors');
    return c ? Object.assign({}, c, { ids: [] }) : null;
  },
  // screen-gym.js の bottomOf：町ジムに確認が要らなければ町ジム、要れば確認の要らない最初のジム（actions にあるジムのうち）
  gym: (v, acts) => {
    const choices = (v.choices || []).filter((x) => find(acts, (a) => a.type === 'chooseGym' && a.gym === x.key));
    const town = findKey(choices, 'town');
    const bottom = town && !town.needsConfirm ? town : choices.find((c) => !c.needsConfirm) || null;
    return bottom ? find(acts, (a) => a.type === 'chooseGym' && a.gym === bottom.key) : null;
  },
  // screen-gymrank.js・screen-promote.js・screen-milestone.js・screen-injury.js（notice の形）：「次へ」
  rankAnnounce: (v, acts) => find(acts, (a) => a.type === 'next'),
  promote: (v, acts) => find(acts, (a) => a.type === 'next'),
  milestone: (v, acts) => find(acts, (a) => a.type === 'next'),
  injury: (v, acts) => find(acts, (a) => a.type === 'next'),
  // screen-practice.js：「スピン」
  term: (v, acts) => find(acts, (a) => a.type === 'spin'),
  // screen-protest.js：聞かれている（view.current.ask で、answer の yes・no の両方がある）なら「もう一度受ける」（yes）、ほかは「次へ」
  proTest: (v, acts) => {
    const c = v.current || {};
    const retry = find(acts, (a) => a.type === 'answer' && a.yes === true);
    const giveUp = find(acts, (a) => a.type === 'answer' && a.yes === false);
    return c.ask && retry && giveUp ? retry : find(acts, (a) => a.type === 'next');
  },
  // screen-classchange.js：「変えない」（cancel）
  classChange: (v, acts) => find(acts, (a) => a.type === 'cancel'),
  // screen-transfer.js：「いまのジムに残る」（answer の no）
  transfer: (v, acts) => find(acts, (a) => a.type === 'answer' && a.yes === false),
  // screen-titlechoice.js：「防衛戦に出る」（view.choices に defend があって、titleAction の defend）
  titleChoice: (v, acts) => (findKey(v.choices, 'defend') ? find(acts, (a) => a.type === 'titleAction' && a.choice === 'defend') : null),
  // screen-advice.js：「断って続ける」（answer の no）
  advice: (v, acts) => find(acts, (a) => a.type === 'answer' && a.yes === false),
};

// 寄り道（through.e2e.mjs の DETOURS と同じ名前・同じ「寄り道する所」）。主ボタンだけで歩いて、最初に at が真になった所で
// go の操作をかけ、そのあとはまた主ボタンだけで結果まで歩く。end は through.e2e.mjs の表の「着く引退の形」と比べるために出すだけ
export const DETOURS = {
  // titlechoice の「勇退する」（2回押し）→ honor → result
  retire: {
    at: (st, v, acts) => st.phase === 'titleChoice' && !!findKey(v.choices, 'retire') && !!find(acts, (a) => a.type === 'titleAction' && a.choice === 'retire'),
    go: (st, v, acts) => [find(acts, (a) => a.type === 'titleAction' && a.choice === 'retire')],
  },
  // 王者でないときの引退勧告で「引退する」
  'accept advice': {
    at: (st, v, acts) => st.phase === 'advice' && !(v.career && v.career.title) && !!find(acts, (a) => a.type === 'answer' && a.yes === true),
    go: (st, v, acts) => [find(acts, (a) => a.type === 'answer' && a.yes === true)],
  },
  // 練習のスピンの前の「自分でやめる」
  quit: {
    at: (st, v, acts) => st.phase === 'term' && !!find(acts, (a) => a.type === 'quit'),
    go: (st, v, acts) => [find(acts, (a) => a.type === 'quit')],
  },
  // titlechoice の「返上して上の王座へ」
  'move up': {
    at: (st, v, acts) => st.phase === 'titleChoice' && !!findKey(v.choices, 'moveUp') && !!find(acts, (a) => a.type === 'titleAction' && a.choice === 'moveUp'),
    go: (st, v, acts) => [find(acts, (a) => a.type === 'titleAction' && a.choice === 'moveUp')],
  },
  // titlechoice の「階級を変える」→ classchange で、いちばん上の押せる階級のカード（いまの階級でない最初のカード）
  'change class': {
    at: (st, v, acts) => st.phase === 'titleChoice' && !!findKey(v.choices, 'changeClass') && !!find(acts, (a) => a.type === 'titleAction' && a.choice === 'changeClass'),
    go: (st, v, acts) => [find(acts, (a) => a.type === 'titleAction' && a.choice === 'changeClass'), (st2, v2, acts2) => {
      const card = (v2.choices || [])
        .filter((x) => find(acts2, (a) => a.type === 'chooseWeightClass' && a.weightClass === x.key))
        .find((x) => x.key !== v2.boxer.weightClass);
      return card ? find(acts2, (a) => a.type === 'chooseWeightClass' && a.weightClass === card.key) : null;
    }],
  },
  // 移籍の話で「移籍する」
  transfer: {
    at: (st) => st.phase === 'transfer',
    go: (st, v, acts) => [find(acts, (a) => a.type === 'answer' && a.yes === true)],
  },
  // プロテストの不合格で聞かれているときの「あきらめる」
  'give up': {
    at: (st, v, acts) => st.phase === 'proTest' && !!(v.current || {}).ask && !!find(acts, (a) => a.type === 'answer' && a.yes === true) && !!find(acts, (a) => a.type === 'answer' && a.yes === false),
    go: (st, v, acts) => [find(acts, (a) => a.type === 'answer' && a.yes === false)],
  },
};

const MAX_STEPS = 2000; // 操作の回数の上限（着かずに回り続けるのを止める）

// シードを主ボタンだけで（detour があれば、その寄り道を1回だけして）結果まで歩く。
// 返すもの：ending（引退の形）、actions（かけた操作の並び。check.mjs が画面の操作と突き合わせる）、
// can（寄り道の名前ごとに、主ボタンだけの道でその寄り道ができる所を通ったか）、detoured（寄り道をしたか）、steps
export function walk(E, seed, detourName = null) {
  const detour = detourName ? DETOURS[detourName] : null;
  if (detourName && !detour) throw new Error(`寄り道の名前が違う：${detourName}`);
  let st = E.create({ seed });
  const actions = [];
  const can = {};
  let detoured = false;
  const apply = (action) => {
    if (!action) throw new Error(`シード ${seed}：局面 ${st.phase} で押せる操作がない（${actions.length} 回目）`);
    const r = E.apply(st, action);
    const rej = r.events.find((e) => e.type === 'rejected');
    if (rej) throw new Error(`シード ${seed}：局面 ${st.phase} で ${JSON.stringify(action)} が rejected（${rej.reason}）`);
    actions.push(JSON.parse(JSON.stringify(action)));
    st = r.state;
  };
  while (st.phase !== 'result') {
    if (actions.length >= MAX_STEPS) throw new Error(`シード ${seed}：${MAX_STEPS} 回かけても結果に着かない`);
    const v = E.view(st);
    const acts = E.actions(st);
    for (const [name, d] of Object.entries(DETOURS)) if (can[name] === undefined && d.at(st, v, acts)) can[name] = actions.length;
    if (detour && !detoured && detour.at(st, v, acts)) {
      detoured = true;
      for (const g of detour.go(st, v, acts)) apply(typeof g === 'function' ? g(st, E.view(st), E.actions(st)) : g);
      continue;
    }
    const pick = PRIMARY[st.phase];
    if (!pick) throw new Error(`シード ${seed}：主ボタンの決め方のない局面 ${st.phase}（PRIMARY に足す）`);
    apply(pick(v, acts));
  }
  return { seed, ending: st.ending || null, actions, can, detoured, steps: actions.length };
}

// ---- 押しっぱなしの道（T-404。docs/api.md 9節「押しっぱなし」。hold.e2e.mjs と search.mjs --hold が使う） ----
//
// 画面（src/ui/game.js の HOLD_SCREENS と haltIfStop、screen-practice.js・screen-fight.js・screen-gymrank.js）の決め方を写したもの：
// 「スピン」を押し続けると、止まったリール → 試合（その期に fightStarted があるとき）→ ドクターストップの寄り道（injury）→ 局面の画面、と進む。
// 描いた画面が練習・試合・序列の発表（HOLD_SCREENS）のどれでもないとき、または王座に挑む試合（config.career.titles の fight と
// 同じ kind の試合。screen-fight.js の isTitleChallenge と data-stop）を描いたときに止まる。序列の発表（局面 rankAnnounce）は
// 「次へ」（next）をかけて進み、次の期の練習（局面 term）に着いたら続けて回す
export const HOLD_SCREENS = ['practice', 'fight', 'gymrank'];
const PHASE_SCREEN = {
  rankAnnounce: 'gymrank', term: 'practice', proTest: 'protest', promote: 'promote', titleChoice: 'titlechoice', advice: 'advice',
  injury: 'injury', milestone: 'milestone', classChange: 'classchange', transfer: 'transfer', result: 'result',
};

export function engineConfig() {
  return loadEngine().config;
}

// 局面 term（練習の「スピン」の前）の st から押し続けたときの道。返すもの：spins（かけた spin の数）、screens（描く画面の並び。
// 止まったリールは 'practice:stopped'。最後が止まった画面）、stop（止まった画面。王座に挑む試合は 'fight:title'、ドクターストップは 'injury:stop'）、
// term（止まったときの view.boxer.term）
export function holdFrom(E, config, st) {
  const titleKinds = new Set((config.career.titles || []).map((t) => t.fight));
  const screens = [];
  let spins = 0;
  const done = (stop, s) => ({ spins, screens, stop, term: E.view(s).boxer.term });
  for (let guard = 0; guard < 400; guard += 1) {
    const spin = E.actions(st).find((a) => a.type === 'spin');
    if (!spin) throw new Error(`押しっぱなしの道：局面 ${st.phase} に spin がない`);
    const r = E.apply(st, spin);
    spins += 1;
    st = r.state;
    screens.push('practice:stopped');
    const started = r.events.find((e) => e.type === 'fightStarted');
    if (started) {
      screens.push('fight');
      if (titleKinds.has(started.kind)) return done('fight:title', st);
    }
    if (r.events.some((e) => e.type === 'injury' && e.effect === 'retire')) {
      screens.push('injury');
      return done('injury:stop', st);
    }
    if (st.phase === 'rankAnnounce') {
      screens.push('gymrank');
      st = E.apply(st, E.actions(st).find((a) => a.type === 'next')).state;
    }
    const screen = PHASE_SCREEN[st.phase] || st.phase;
    screens.push(screen);
    if (screen !== 'practice') return done(screen, st);
  }
  throw new Error('押しっぱなしの道：400 期回しても止まらない');
}

// シードを主ボタンだけで歩いて、期 term の練習の「スピン」の前（局面 term）の状態を返す。actions は、そこまでにかけた操作の数
export function termState(E, seed, term) {
  const w = walk(E, seed);
  let st = E.create({ seed });
  let n = 0;
  for (const a of w.actions) {
    if (st.phase === 'term' && E.view(st).boxer.term === term) return { state: st, actions: n };
    st = E.apply(st, a).state;
    n += 1;
  }
  return null;
}

// ---- 知らせのあとに着く序列の発表・継承の瞬間（T-408・D-120。fx-notice.e2e.mjs の表 CUE と search.mjs --cue が使う） ----
//
// エンジンは、序列の発表（rankAnnounced）と継承（perkInherited）のイベントを、待ち行列にその局面（rankAnnounce・milestone）を積んだ
// 操作のときに出す。前に別の知らせがあると、その局面には知らせの主ボタン（「次へ」など）で着き、着いた操作のイベントにきっかけがない。
// D-120 では、そこでも演出が動く（進行がきっかけを持ち越す）。ここでは、エンジンのイベントと局面だけから、その「持ち越しで着く所」と、
// 着く前に引退して当たる局面が待ち行列から消える所（捨てる所）を数える。画面の進行（src/ui/game.js）の作りは写さない
// （写すと、作りの誤りまで同じになる。見込みは D-120 の言葉どおり：きっかけのイベントを出した操作のあと、待ち行列を進めて着いたら動く）。

// 局面ごとの、きっかけのイベント（継承は、受け継いだもの view.current.inherited がある節目のまとめだけ）。
// T-409 で、プロテストの合否（proTestResult → proTest）と、昇格・ランキング（promoted → promote の kind class・ranked）・
// 王座挑戦の声（challengeOffered → promote の kind challenge）を足した（D-120 の持ち越しを、T-409 の知らせの演出にも当てる。
// docs/backlog.md M4 の T-409）。1つの局面に2つのきっかけがあるので、局面をキーにした表から並びに改めた
const kindIs = (kinds) => (v) => !!(v && v.current && kinds.includes(v.current.kind));
export const CUES = [
  { phase: 'rankAnnounce', type: 'rankAnnounced', fits: () => true },
  { phase: 'milestone', type: 'perkInherited', fits: (v) => !!(v && v.current && v.current.inherited && v.current.inherited.length) },
  { phase: 'proTest', type: 'proTestResult', fits: () => true },
  { phase: 'promote', type: 'promoted', fits: kindIs(['class', 'ranked']) },
  { phase: 'promote', type: 'challengeOffered', fits: kindIs(['challenge']) },
];

// 主ボタンの道（PRIMARY）。ただし先輩選択では、候補（view.choices）の先頭 seniors 人を連れる（0 なら PRIMARY と同じ「先輩なし」）
export function primaryWith(seniors) {
  if (!seniors) return PRIMARY;
  return Object.assign({}, PRIMARY, {
    seniors: (v, acts) => {
      const c = find(acts, (a) => a.type === 'chooseSeniors');
      return c ? Object.assign({}, c, { ids: (v.choices || []).slice(0, seniors).map((x) => x.id) }) : null;
    },
  });
}

// シードを主ボタンの道（先輩は先頭 seniors 人）で結果まで歩き、操作ごとに、きっかけが持ち越しになったか・持ち越しで着いたか・捨てたかを返す。
// saved は保存した選手（E.create の saved）。返すもの：actions（かけた操作）、ending、
// carried：[{ at, before, arrive, type }]（at 番目〔0 から〕の操作 actions[at] は局面 before の主ボタンで、着いた局面 arrive は
//   その操作のイベントにきっかけがないのに、前の操作のきっかけ type に当たる画面）
// direct：[{ at, before, arrive, type }]（着いた操作のイベントにきっかけがある所）
// dropped：[{ at, before, arrive, type, from }]（from 番目の操作で持ち越しになったきっかけが、actions[at] のあと当たる局面が
//   待ち行列 view.queue から消えて、着かずに終わった所）
export function cueWalk(E, seed, { saved = [], seniors = 0 } = {}) {
  const P = primaryWith(seniors);
  let st = E.create({ seed, saved });
  const actions = [];
  const carried = [];
  const direct = [];
  const dropped = [];
  let pending = []; // [{ type, phase, from }]
  while (st.phase !== 'result') {
    if (actions.length >= MAX_STEPS) throw new Error(`シード ${seed}：${MAX_STEPS} 回かけても結果に着かない`);
    const v = E.view(st);
    const pick = P[st.phase];
    if (!pick) throw new Error(`シード ${seed}：主ボタンの決め方のない局面 ${st.phase}`);
    const a = pick(v, E.actions(st));
    if (!a) throw new Error(`シード ${seed}：局面 ${st.phase} で押せる操作がない`);
    const r = E.apply(st, a);
    if (r.events.some((e) => e.type === 'rejected')) throw new Error(`シード ${seed}：局面 ${st.phase} の ${a.type} が rejected`);
    const at = actions.length;
    actions.push(JSON.parse(JSON.stringify(a)));
    const nv = E.view(r.state);
    const before = st.phase;
    const arrive = r.state.phase;
    for (const cue of CUES) {
      const phase = cue.phase;
      const here = arrive === phase && cue.fits(nv);
      const has = r.events.some((e) => e.type === cue.type);
      if (here && has) direct.push({ at, before, arrive, type: cue.type });
      else if (here) {
        const i = pending.findIndex((p) => p.type === cue.type);
        if (i >= 0) {
          pending.splice(i, 1);
          carried.push({ at, before, arrive, type: cue.type });
        }
      }
      if (!here && has) pending.push({ type: cue.type, phase, from: at });
    }
    const queue = nv.queue || [];
    for (const p of pending) if (queue.indexOf(p.phase) < 0) dropped.push({ at, before, arrive, type: p.type, from: p.from });
    pending = pending.filter((p) => queue.indexOf(p.phase) >= 0);
    st = r.state;
  }
  return { seed, ending: st.ending || null, actions, carried, direct, dropped };
}

// cueWalk の actions の先頭 n 個をかけた状態
export function stateAfter(E, seed, actions, n, saved = []) {
  let st = E.create({ seed, saved });
  for (let i = 0; i < n; i += 1) st = E.apply(st, actions[i]).state;
  return st;
}

// 見本の保存した選手（Dopa.ui.presets.seniorRecords(n)）を node で作り、保存の形を往復させたもの（ページが本物の保存から読む
// Dopa.ui.storage.load().records と同じ形）。src/ui の storage.js・sound.js・game.js・presets.js を、エンジンと一緒に vm で読む
// （tests/build/fx-cue.test.js と同じ読み方）。ページでは同じものを、本物の localStorage に入れて読み直す
export function seniorRecords(n) {
  const fs = require('node:fs');
  const path = require('node:path');
  const vm = require('node:vm');
  const { engineFiles, ROOT } = require('../../helpers/engine.js');
  const attrs = () => ({ removeAttribute() {}, setAttribute() {} });
  const sandbox = { console, document: { getElementById: () => attrs(), documentElement: attrs() } };
  sandbox.globalThis = sandbox;
  const ctx = vm.createContext(sandbox);
  const files = [...engineFiles(), ...['storage.js', 'sound.js', 'game.js', 'presets.js'].map((x) => path.join(ROOT, 'src', 'ui', x))];
  for (const f of files) vm.runInContext(fs.readFileSync(f, 'utf8'), ctx, { filename: path.relative(ROOT, f) });
  const D = sandbox.Dopa;
  return JSON.parse(JSON.stringify(D.save.parse(D.save.serialize(D.ui.presets.seniorRecords(n))).records));
}

// ---- 知らせの演出（2）の着く所（T-409。fx-notice2.e2e.mjs の表 NOTICE と search.mjs --notice が使う） ----
//
// 主ボタンの道（detour があれば、その寄り道を1回だけ。walk と同じ）で結果まで歩き、操作ごとに、T-409 の4つの演出の画面に着いた所を返す。
// 見込みは企画書と D-120 の言葉どおりに、エンジンのイベントと局面だけから決める（画面の進行 src/ui/game.js の作りは写さない）：
//   doctorStop：その操作のイベントにドクターストップ（injury の effect が retire）がある（画面は試合か止まったリールのあとの injury の寄り道）
//   honor：着いた局面が result で、その操作のイベントに勇退（retired の ending が honorable）がある（画面は result の前の honor）
//   protest:pass・protest:exempt・protest:ask・protest:last：着いた局面が proTest（view.current の passed・exempt・ask で分ける。
//     last は ask のない不合格〔3回目〕）
//   promote:class・promote:ranked・promote:challenge：着いた局面が promote（view.current.kind）
// cue：protest・promote は、その操作のイベントにきっかけ（CUES）があれば direct、前の操作のきっかけを持ち越して着いたなら carried、
//   どちらでもなければ none。doctorStop・honor はいつも direct（きっかけを出した操作のイベントのまま着く）
// 返すもの：actions（かけた操作）、ending、notices：[{ at, before, arrive, form, cue }]（at 番目〔0 から〕の操作 actions[at] は局面 before の操作）
export function noticeWalk(E, seed, { detour: detourName = null } = {}) {
  const detour = detourName ? DETOURS[detourName] : null;
  if (detourName && !detour) throw new Error(`寄り道の名前が違う：${detourName}`);
  let st = E.create({ seed });
  const actions = [];
  const notices = [];
  let pending = [];
  let detoured = false;
  const step = (a) => {
    if (!a) throw new Error(`シード ${seed}：局面 ${st.phase} で押せる操作がない（${actions.length} 回目）`);
    const r = E.apply(st, a);
    if (r.events.some((e) => e.type === 'rejected')) throw new Error(`シード ${seed}：局面 ${st.phase} の ${a.type} が rejected`);
    const at = actions.length;
    actions.push(JSON.parse(JSON.stringify(a)));
    const nv = E.view(r.state);
    const before = st.phase;
    const arrive = r.state.phase;
    const has = (t) => r.events.some((e) => e.type === t);
    const hits = {};
    for (const cue of CUES) {
      const here = arrive === cue.phase && cue.fits(nv);
      if (here && has(cue.type)) hits[cue.phase] = 'direct';
      else if (here) {
        const i = pending.findIndex((p) => p.type === cue.type);
        if (i >= 0) {
          pending.splice(i, 1);
          hits[cue.phase] = 'carried';
        }
      }
      if (!here && has(cue.type)) pending.push({ type: cue.type, phase: cue.phase });
    }
    pending = pending.filter((p) => (nv.queue || []).indexOf(p.phase) >= 0);
    const add = (form, cue) => notices.push({ at, before, arrive, form, cue });
    if (r.events.some((e) => e.type === 'injury' && e.effect === 'retire')) add('doctorStop', 'direct');
    if (arrive === 'result' && r.events.some((e) => e.type === 'retired' && e.ending === 'honorable')) add('honor', 'direct');
    if (arrive === 'proTest') {
      const c = nv.current || {};
      add(`protest:${c.passed ? (c.exempt ? 'exempt' : 'pass') : c.ask ? 'ask' : 'last'}`, hits.proTest || 'none');
    }
    if (arrive === 'promote') add(`promote:${(nv.current || {}).kind}`, hits.promote || 'none');
    st = r.state;
  };
  while (st.phase !== 'result') {
    if (actions.length >= MAX_STEPS) throw new Error(`シード ${seed}：${MAX_STEPS} 回かけても結果に着かない`);
    const v = E.view(st);
    const acts = E.actions(st);
    if (detour && !detoured && detour.at(st, v, acts)) {
      detoured = true;
      for (const g of detour.go(st, v, acts)) step(typeof g === 'function' ? g(st, E.view(st), E.actions(st)) : g);
      continue;
    }
    const pick = PRIMARY[st.phase];
    if (!pick) throw new Error(`シード ${seed}：主ボタンの決め方のない局面 ${st.phase}`);
    step(pick(v, acts));
  }
  return { seed, ending: st.ending || null, actions, notices, detoured };
}
