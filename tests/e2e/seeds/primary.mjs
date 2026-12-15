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
  // screen-transfer.js：「断って残る」（answer の no）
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
