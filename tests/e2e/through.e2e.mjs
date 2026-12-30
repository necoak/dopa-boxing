// 通しの流れのテスト（T-218。持ち主：e2e）
// M2 の完了条件「本物のエンジンで全画面を通れる」を、title から結果カード result まで通して確かめる。
// 画面ごとの細かい【動き】は flow.e2e.mjs（T-203〜T-217 で伸ばしてきたもの）が見る。ここは通しの道だけを見る。
//
// - through primary A / B（完了条件1・3）：シード24個（環境ごとに6個ずつ、別々のシード）で、title から主ボタン（[data-primary]）だけを
//   押し続けて result に着く。flow.e2e.mjs の flow primary seed N（5個。4つの環境の全部で回る）と合わせて、環境ごとに11個、全部で29個
// - through detour …（完了条件2）：主ボタンだけでは着かない7つの道を、決まった寄り道で1回ずつ通る（4つの環境の全部で回る）
// - through one tap（完了条件3）：待ち時間を縮めない（動きを減らす設定・倍率1）で、プロの期を「スピン」1回ずつで進む
// - through back to title（完了条件4）：gym から title まで1つずつ戻る。名前とスタイルが残り、ジムの候補3つが同じ
// - through same seed（完了条件5・6）：同じ ?seed= で2回通すと同じ。result の「タイトルへ」→ title、「もう一度遊ぶ」→ mode
//
// 歩き方（walk）：
// - 待ち時間を0にする（Dopa.ui.timing.setScale(0)）。止まったリール・試合・序列の発表は、タップなしで次の一巡りに進む。
//   だから「スピン」1回で、追加の操作なしに次の期の practice か止まる画面に着くこと（1期＝1タップ）を、毎期確かめられる
// - 押したあとは、#app が描き変わり、タップなしで進む所（#app の [data-auto]）がなくなり、描き変わりが止まるまで待つ（落ち着いた所）
// - Dopa.ui.show を包んで、進行が描いた画面を、途中の一瞬の画面（止まったリール・試合・序列の発表）まで全部ページの中で記録する。
//   描いた直後に、知らない画面の目印（data-screen-unknown）と横スクロールも読む。中身は変えない（元の show をそのまま呼ぶ）
//   M5 の回14 から、1画面に収める約束の画面（support.mjs の SHORT_SCREENS）は縦にはみ出していないか（ページの scrollHeight が
//   画面の高さを越えないか）も、描いた直後と落ち着いた所の両方で読む（幅320×568 の差し戻し〔縦に数px はみ出す期〕の直しを通しで確かめる）
// - 例外・Promise の拒否・console.error は support.mjs の guard が記録し、外部への通信は guard が止めて記録する
// - T-404 の検証の回で足した：Dopa.ui.game.act を包んで、画面がかけた操作を記録する（中身は変えない）。「スピン」を押し始め
//   （pointerdown）で回すようになったので、tap の1回で spin が二重にかからないか（押しのあとの click は進行が飲む）と、
//   押しっぱなし（game.holding()）が tap のあとに残って次の期を回さないかを、押すたびに spin の操作の数で確かめる。
//   主ボタンを押した回数（本物の pointerdown の数）・「スピン」を押した回数・spin の操作の数・進んだ期の数が合う（1期＝1タップ）
//
// シードと寄り道は、エンジンを node で主ボタンの道どおりに動かして探し、ここに固定した（T-218 の回52。下の表）。
// エンジンの数値が変わって道が変わったら、この表のシードを探し直す（落ちたときのメッセージに、そのシードで通った道が出る）。
// 探し直す道具は tests/e2e/seeds/search.mjs（T-306。使い方はその先頭のコメント。node tests/e2e/seeds/search.mjs）。
// 基準画像は撮らない（見た目は screens.e2e.mjs が見る）
import { test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { readFileSync } from 'node:fs';
import { PAGE, SHORT_SCREENS, guard, waitReady } from './support.mjs';

// 「画面の名前」の表（docs/backlog.md M2）の画面名。通った画面名は全部この表にあるはず
const SCREEN_TABLE = (() => {
  const md = readFileSync(new URL('../../docs/backlog.md', import.meta.url), 'utf8');
  const at = md.indexOf('### 画面の名前');
  if (at < 0) return { names: [], count: null };
  const end = md.indexOf('\n### ', at + 1);
  const sec = md.slice(at, end < 0 ? undefined : end);
  const count = (sec.match(/^### 画面の名前（(\d+)個）/) || [])[1];
  return { names: [...sec.matchAll(/^\| `([a-z]+)` \|/gm)].map((m) => m[1]), count: count ? Number(count) : null };
})();

// 主ボタンだけで通すシード（完了条件1）。環境ごとに別々のシードを6個ずつ（4つの環境で24個）。着く引退の形を固定する
// （年齢上限 ageLimit・ジムを離れた gymLeft・ドクターストップ doctorStop・3回目のプロテスト不合格 proTestFailed が、どの環境にも入るように選んだ）
// M5 の回13（T-501 のあと。D-135 (1) で試合の勝ち負け・種類が変わり、前の 56・73・80・89 は gymLeft に着くようになった）に
// search.mjs で探し直し、年齢上限の4つを 33・41・104・152 にした（どれも ageLimit のいちばん小さいシードの順。ほかの20個はそのまま）。
// M6 の回18（T-603〜T-607 で育ち方・試合・相手が変わり、24個のうち 7・9・11・16・29・33・34・104・152 の引退の形が変わった）に、
// search.mjs で探し直し、作り直した表（先頭のコメントの「選び方」どおり。flow.e2e.mjs の SEEDS は使わない）をそのまま写した
const PRIMARY_SEEDS = {
  'chromium-390x844': [16, 7, 13, 4, 5, 14],
  'chromium-360x640': [20, 19, 27, 6, 8, 15],
  'chromium-320x568': [31, 35, 137, 9, 10, 17],
  'webkit-390x844': [41, 40, 175, 11, 12, 18],
};
const PRIMARY_END = {
  16: 'ageLimit', 20: 'ageLimit', 31: 'ageLimit', 41: 'ageLimit',
  7: 'doctorStop', 19: 'doctorStop', 35: 'doctorStop', 40: 'doctorStop',
  13: 'proTestFailed', 27: 'proTestFailed', 137: 'proTestFailed', 175: 'proTestFailed',
  4: 'gymLeft', 5: 'gymLeft', 6: 'gymLeft', 8: 'gymLeft', 9: 'gymLeft', 10: 'gymLeft', 11: 'gymLeft', 12: 'gymLeft',
  14: 'gymLeft', 15: 'gymLeft', 17: 'gymLeft', 18: 'gymLeft',
};

// 押したあとに落ち着いてよい画面（タップなしでは進まない画面）。止まったリール・自動で進む試合・序列の発表では落ち着かない
const STOP_SCREENS = ['practice', 'fight', 'protest', 'promote', 'milestone', 'classchange', 'injury', 'transfer', 'titlechoice', 'advice', 'honor', 'result'];
// 「スピン」のあと、落ち着くまでに一瞬だけ通ってよい画面（タップなしで進むもの）
const PASSING = ['practice:stopped', 'fight', 'gymrank'];

const MAX_TAPS = 400; // 押す回数の上限（着かずに回り続けるのを止める）
const WAIT_MS = 8_000; // 押したあと、落ち着くまで待つ上限

// いまの環境の名前（e2e.config.mjs の「ブラウザ名-幅x高さ」）。テストからは環境の名前を直接読めないので、ページから組み立てる
const envName = (browser) => browser.evaluate(() => `${/Chrome\//.test(navigator.userAgent) ? 'chromium' : 'webkit'}-${innerWidth}x${innerHeight}`);

// Dopa.ui.show を包んで、描いた画面を全部 window.__dopaShown に記録する。待ち時間の倍率を決める
const instrument = (browser, scale) => browser.evaluate(({ k, short }) => {
  const D = globalThis.Dopa;
  // M5 の回14：1画面に収める約束の画面（support.mjs の SHORT_SCREENS）が縦にはみ出していないか（ページが縦に動くか）も読む
  window.__dopaShort = short;
  // はみ出したときの切り分け用：試合なら種類・行の数・懸かるもの・省いたもの・詰め方（練習なら段と省いたもの・詰め方）
  const overflowDetail = (root) => {
    const fi = root.querySelector('.fi[data-fight]');
    if (fi) return `${fi.getAttribute('data-fight')}・${fi.querySelectorAll('[data-round]').length}R・懸かるもの ${Array.from(fi.querySelectorAll('[data-stake]')).map((n) => n.getAttribute('data-stake')).join('+') || 'なし'}・大一番 ${fi.querySelector('[data-big]') ? 'あり' : 'なし'}・省いた ${fi.getAttribute('data-omit') || 'なし'}・詰め ${fi.getAttribute('data-fit') || 'なし'}`;
    const pr = root.querySelector('.pr[data-step]');
    if (pr) return `${pr.getAttribute('data-step')}・省いた ${pr.getAttribute('data-omit') || 'なし'}・詰め ${pr.getAttribute('data-fit') || 'なし'}`;
    return '';
  };
  window.__dopaOverflowDetail = overflowDetail;
  const app = document.getElementById('app');
  const log = [];
  window.__dopaShown = log;
  const original = D.ui.show;
  D.ui.show = function show(name, data) {
    const r = original.apply(this, arguments);
    const v = data && data.view;
    log.push({
      name: name + (name === 'practice' && data && data.draft && data.draft.stopped ? ':stopped' : ''),
      screen: app.getAttribute('data-screen'),
      unknown: app.getAttribute('data-screen-unknown'),
      hscroll: document.documentElement.scrollWidth > innerWidth,
      vscroll: short.includes(name) ? Math.max(0, Math.round(document.documentElement.scrollHeight - innerHeight)) : 0, // はみ出した px
      vdetail: overflowDetail(app),
      term: v && v.boxer ? v.boxer.term : null,
    });
    return r;
  };
  // かけた操作（T-404）と、本物の押し（isTrusted の pointerdown）の数
  const acts = [];
  window.__dopaActs = acts;
  const act = D.ui.game.act;
  D.ui.game.act = function wrapped(data, action) {
    acts.push(action && action.type);
    return act.apply(this, arguments);
  };
  window.__dopaDowns = 0;
  addEventListener('pointerdown', (e) => {
    if (e.isTrusted) window.__dopaDowns += 1;
  }, true);
  D.ui.timing.setScale(k);
  return true;
}, { k: scale, short: SHORT_SCREENS });

// #app の目印と、エンジンの状態のうち確かめに使うものを読む
const read = (browser) => browser.evaluate(() => {
  const D = globalThis.Dopa;
  const app = document.getElementById('app');
  const shown = (n) => {
    const s = getComputedStyle(n);
    const r = n.getBoundingClientRect();
    return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0;
  };
  const screen = app.getAttribute('data-screen');
  const cur = D.ui.game && D.ui.game.current();
  const v = cur && cur.view;
  const prim = Array.from(app.querySelectorAll('[data-primary]')).filter(shown);
  const pr = screen === 'practice' ? app.querySelector('.pr[data-step]') : null;
  window.__dopaSeen = app.outerHTML; // press の「描き変わるまで待つ」の比べる元
  const fi = screen === 'fight' ? app.querySelector('.fi') : null;
  return {
    screen,
    unknown: app.getAttribute('data-screen-unknown'),
    auto: !!app.querySelector('[data-auto]'),
    shows: (window.__dopaShown || []).length,
    spinActs: (window.__dopaActs || []).filter((t) => t === 'spin').length,
    downs: window.__dopaDowns || 0,
    holding: !!(D.ui.game.holding && D.ui.game.holding()),
    primaries: prim.length,
    primary: prim.length === 1 ? prim[0].getAttribute('data-action') : null,
    // 主ボタンでない、見えているボタンの data-action（寄り道に使うボタンがあるか）
    subs: Array.from(app.querySelectorAll('button[data-action]')).filter((b) => !b.hasAttribute('data-primary') && shown(b)).map((b) => b.getAttribute('data-action')),
    choices: Array.from(app.querySelectorAll('button[data-choice]')).map((b) => b.getAttribute('data-choice')),
    armed: Array.from(app.querySelectorAll('[data-armed]')).map((b) => b.getAttribute('data-action') || b.getAttribute('data-weight') || ''),
    step: pr ? pr.getAttribute('data-step') : null,
    stop: !!(fi && fi.hasAttribute('data-stop')),
    hscroll: document.documentElement.scrollWidth > innerWidth,
    vscroll: (window.__dopaShort || []).includes(screen) ? Math.max(0, Math.round(document.documentElement.scrollHeight - innerHeight)) : 0,
    vdetail: window.__dopaOverflowDetail ? window.__dopaOverflowDetail(app) : '',
    html: app.outerHTML,
    seed: cur ? cur.state.seed : null,
    phase: cur ? cur.state.phase : null,
    ending: cur ? cur.state.ending || null : null,
    term: v && v.boxer ? v.boxer.term : null,
    weightClass: v && v.boxer ? v.boxer.weightClass : null,
    gym: v && v.gym ? v.gym.key : null,
    title: v && v.career ? v.career.title || null : null,
    at: v && v.current ? v.current.at || null : null,
    offer: v && v.current ? v.current.gym || null : null, // 移籍の話の相手のジム
    moveUpTitle: (() => {
      const c = v && screen === 'titlechoice' && v.choices ? v.choices.find((x) => x.key === 'moveUp') : null;
      return c ? c.title : null;
    })(),
    events: cur ? (cur.events || []).map((e) => {
      const o = { type: e.type };
      for (const k of ['ending', 'titleAtStake', 'title', 'to', 'gym', 'from', 'effect']) o[k] = e[k] === undefined ? null : e[k];
      return o;
    }) : [],
    problems: window.__dopaProblems || ['記録がない（guard を呼んでいない）'],
  };
});

// ページの中で待つ（行き来の回数を減らす）。needChange なら、まず #app が最後に読んだとき（read が控える window.__dopaSeen）から
// 描き変わるのを待つ。そのあと、タップなしで進む所（[data-auto]）も、見込みを試している途中（移籍の話の [data-advice="running"]。T-729。
// 進み具合の字が変わり続ける）もなく、#app と描いた画面の数が 15ms あけて2回続けて同じになるまで待つ。
// 返すのは 'settled'（落ち着いた）・'unchanged'（描き変わらない）・'timeout'（落ち着かない）
const waitInPage = (browser, needChange) => browser.evaluate(async ({ needChange: change, ms }) => {
  const app = document.getElementById('app');
  const until = performance.now() + ms;
  const sleep = (t) => new Promise((r) => setTimeout(r, t));
  if (change) {
    while (app.outerHTML === window.__dopaSeen && performance.now() < until) await sleep(10);
    if (app.outerHTML === window.__dopaSeen) return 'unchanged';
  }
  let last = null;
  while (performance.now() < until) {
    const auto = !!app.querySelector('[data-auto], [data-advice="running"]');
    const now = `${(window.__dopaShown || []).length}|${app.outerHTML}`;
    if (!auto && now === last) return 'settled';
    last = auto ? null : now;
    await sleep(15);
  }
  return 'timeout';
}, { needChange, ms: WAIT_MS });

// 落ち着くまで待って読む
async function settle(browser) {
  const r = await waitInPage(browser, false);
  const now = await read(browser);
  return r === 'timeout' ? { ...now, timeout: true } : now;
}

// 押して、#app が描き変わってから落ち着くまで待つ。描き変わらなければ changed: false。
// before は直前に read で読んだもの（ページの中の控え window.__dopaSeen と同じ #app）
async function press(browser, selector, before) {
  // T-404（e2e の引き継ぎの回で足した）：「スピン」は押し始め（pointerdown）で回り、指を離す（pointerup）までは押しっぱなし。
  // 待ち時間0（setScale(0)）のまま tap すると、pointerdown から pointerup までの数十ms（WebKit で 10〜45ms を測った）のあいだに
  // 待ち時間0の止まったリール・試合が進み切り、次の期の練習で押しっぱなしとして続けて回ることがある（全部を回したときの WebKit で
  // through 4件。1回だけ回したときは出ない）。実際の遊びでは、指を離すのは押しっぱなしの止まったリールの待ち時間（倍率1で300ms 以上）
  // より早い。だから「スピン」を押すあいだだけ倍率を 1 にして、指を離してから元の倍率に戻す（その期の止まったリールだけが本来の
  // 待ち時間で進む）。確かめること（1回押して spin 1回、押した回数と期の数）は変えない
  const spin = before.screen === 'practice' && before.step === 'ready' && before.primary === 'spin';
  const k = spin ? await browser.evaluate(() => {
    const T = globalThis.Dopa.ui.timing;
    const was = T.scale();
    if (was < 1) T.setScale(1);
    return was;
  }) : 1;
  await browser.locator(selector).tap();
  if (k < 1) await browser.evaluate((n) => globalThis.Dopa.ui.timing.setScale(n), k);
  const r = await waitInPage(browser, true);
  const now = await read(browser);
  return { ...now, changed: r !== 'unchanged' && now.html !== before.html, timeout: r === 'timeout' };
}

const shownSince = (browser, from) => browser.evaluate((i) => window.__dopaShown.slice(i), from);
// 落ち着いた所の並びを短く書く（同じ所が続いたら「×回数」にまとめる）
const brief = (list) => {
  const out = [];
  for (const x of list) {
    const last = out[out.length - 1];
    if (last && last.x === x) last.n += 1;
    else out.push({ x, n: 1 });
  }
  return out.map((o) => (o.n > 1 ? `${o.x}×${o.n}` : o.x)).join(' → ');
};
const where = (s) => (s.unknown !== null ? `unknown:${s.unknown}` : s.screen) + (s.step ? `:${s.step}` : '');

// 開いて title を出し、記録を始める。返すのは、落ち着いた title と、歩いた記録の入れ物
async function start(app, browser, seed, scale = 0) {
  await app.open(`${PAGE}?seed=${seed}`);
  await waitReady(browser);
  await instrument(browser, scale);
  const now = await settle(browser);
  expect({ screen: now.screen, unknown: now.unknown }, `?seed=${seed} を開いた直後`).toEqual({ screen: 'title', unknown: null });
  return { now, rec: { seed, settled: [where(now)], shown: [], trouble: [], spinBad: [], taps: 0, spinTaps: 0, problemsAt: [] } };
}

// 落ち着いた所で、その場の確かめ（主ボタンの数・横スクロール・知らない画面）をして、記録に足す
function note(rec, now) {
  if (now.timeout) rec.trouble.push(`${where(now)}：${WAIT_MS / 1000} 秒待っても落ち着かない`);
  if (now.unknown !== null) rec.trouble.push(`知らない画面の目印 data-screen-unknown="${now.unknown}"`);
  if (now.screen === null && now.unknown === null) rec.trouble.push('#app に data-screen がない');
  if (now.hscroll) rec.trouble.push(`${where(now)}：横スクロールがある`);
  if (now.vscroll > 0) rec.trouble.push(`${where(now)}（期 ${now.term}）：縦に ${now.vscroll}px はみ出している（1画面に収める約束の画面。${now.vdetail}）`);
}

// 1回押す（主ボタンか、寄り道のボタン）。押す前と後の間に描いた画面を記録し、「スピン」なら1期＝1タップを確かめる
async function step(browser, rec, before, selector, what) {
  const from = before.shows;
  const now = await press(browser, selector, before);
  rec.taps += 1;
  const shown = await shownSince(browser, from);
  rec.shown.push(...shown);
  rec.settled.push(where(now));
  if (!now.changed) rec.trouble.push(`${where(before)} の${what}を押しても #app が変わらない`);
  for (const s of shown) {
    if (s.unknown !== null) rec.trouble.push(`${s.name} を描いたら data-screen-unknown="${s.unknown}"`);
    if (s.screen !== s.name.split(':')[0]) rec.trouble.push(`${s.name} を描いたのに data-screen="${s.screen}"`);
    if (s.hscroll) rec.trouble.push(`${s.name}（期 ${s.term}）を描いた直後に横スクロールがある`);
    if (s.vscroll > 0) rec.trouble.push(`${s.name}（期 ${s.term}）を描いた直後に縦に ${s.vscroll}px はみ出している（1画面に収める約束の画面。${s.vdetail}）`);
  }
  // T-404：押した1回で spin の操作は、「スピン」なら1回、ほかの主ボタン・寄り道のボタンなら0回。落ち着いた所で押しっぱなしが残っていない
  const isSpin = before.screen === 'practice' && before.step === 'ready' && before.primary === 'spin' && selector.includes('[data-primary]');
  if (isSpin) rec.spinTaps += 1;
  if (now.spinActs - before.spinActs !== (isSpin ? 1 : 0)) rec.spinBad.push(`期 ${before.term} の ${where(before)} で${what}を1回押したら spin が ${now.spinActs - before.spinActs} 回（${isSpin ? 1 : 0} 回のはず）`);
  if (now.downs - before.downs !== 1) rec.trouble.push(`${where(before)} の${what}を1回 tap したら本物の pointerdown が ${now.downs - before.downs} 回`);
  if (now.holding) rec.trouble.push(`${where(before)} の${what}を押して落ち着いた ${where(now)} で、押しっぱなし（game.holding()）が残っている`);
  if (now.problems.length > before.problems.length) rec.problemsAt.push(`${where(before)} の${what}を押したあと：${now.problems.slice(before.problems.length).join(' / ')}`);
  // 完了条件3（1期＝1タップ）：practice のスピンの前で「スピン」を押したら、最初に止まったリールを描き、途中は
  // タップなしで進む画面（止まったリール・自動で進む試合・序列の発表）だけを通り、次の期の practice（スピンの前）か止まる画面に落ち着く
  if (before.screen === 'practice' && before.step === 'ready' && before.primary === 'spin' && selector.includes('[data-primary]')) {
    const names = shown.map((s) => s.name);
    const passing = names.slice(0, -1);
    const lastName = names[names.length - 1];
    const ok = names[0] === 'practice:stopped'
      && passing.every((n) => PASSING.includes(n))
      && ((lastName === 'fight' && now.stop) || !PASSING.includes(lastName))
      && lastName.split(':')[0] === now.screen
      && STOP_SCREENS.includes(now.screen)
      && !now.auto
      && (now.screen !== 'practice' || (now.step === 'ready' && now.term === before.term + 1))
      && (now.screen !== 'fight' || now.stop);
    if (!ok) rec.spinBad.push(`期 ${before.term} の「スピン」1回：${names.join(' → ')} → 落ち着いた所 ${where(now)}${now.stop ? '（王座に挑む試合）' : ''}（期 ${now.term}）`);
  }
  return now;
}

// 主ボタンだけを押し続ける。結果カードに着くか、stopAt(now) が真になった所（押さない）で止まる
async function walk(browser, rec, start, stopAt) {
  let now = start;
  note(rec, now);
  while (now.screen !== 'result' && now.unknown === null) {
    if (stopAt && stopAt(now)) return { now, stopped: true };
    if (rec.taps >= MAX_TAPS) {
      rec.trouble.push(`${MAX_TAPS}回押しても結果カードに着かない`);
      break;
    }
    if (now.primaries !== 1) {
      rec.trouble.push(`${where(now)}：見えている主ボタンが ${now.primaries}個`);
      break;
    }
    if (now.timeout) break;
    now = await step(browser, rec, now, '#app [data-primary]', '主ボタン');
    note(rec, now);
    if (!now.changed) break;
  }
  return { now, stopped: false };
}

// 歩いた記録の、どこでも同じ確かめ（完了条件1・3）
function common(rec, end, net) {
  const path = `シード ${rec.seed} で落ち着いた所（${rec.settled.length}か所）：${brief(rec.settled)}`;
  expect.soft(rec.trouble, path).toEqual([]);
  expect.soft(rec.spinBad, `${path}：1期＝1タップ（スピン1回で次の期の practice か止まる画面へ）`).toEqual([]);
  // T-404：押した回数と期の数が合う（「スピン」を押した回数＝spin の操作の数＝描いた止まったリールの数〔1期に1回〕。
  // 押した回数＝本物の pointerdown の数）
  const terms = rec.shown.filter((x) => x.name === 'practice:stopped').length;
  expect.soft({ spinActs: end.spinActs, terms, downs: end.downs }, `${path}：「スピン」を押した回数 ${rec.spinTaps}・押した回数 ${rec.taps}（spin の操作・止まったリールの数・pointerdown の数）`).toEqual({ spinActs: rec.spinTaps, terms: rec.spinTaps, downs: rec.taps });
  const names = [...new Set(['title', ...rec.shown.map((s) => s.name.split(':')[0])])];
  expect.soft(names.filter((n) => !SCREEN_TABLE.names.includes(n)), `${path}：「画面の名前」の表にない画面（通った画面：${names.join('・')}）`).toEqual([]);
  expect.soft({ screen: end.screen, unknown: end.unknown, phase: end.phase, seed: end.seed, primaries: end.primaries }, `${path}：着いた所`).toEqual({
    screen: 'result', unknown: null, phase: 'result', seed: rec.seed, primaries: 1,
  });
  expect.soft(end.hscroll, `${path}：結果カードで横スクロール`).toBe(false);
  expect.soft(rec.problemsAt, `${path}：例外・console.error`).toEqual([]);
  expect.soft([...end.problems, ...net], `${path}：例外・console.error・外部への通信`).toEqual([]);
  return path;
}

// 「画面の名前」の表が読めているか（読めなければ、どの通しの確かめも空振りになる）
function tableReadable() {
  expect(SCREEN_TABLE.names.length, `docs/backlog.md の「画面の名前」の表が読めない（${SCREEN_TABLE.names.join('・')}）`).toBe(SCREEN_TABLE.count);
  expect(SCREEN_TABLE.names.length >= 20 && ['title', 'practice', 'result'].every((n) => SCREEN_TABLE.names.includes(n)), '「画面の名前」の表の中身').toBe(true);
}

// ---- 完了条件1・3：主ボタンだけで、title から result まで ----

for (const [half, pick] of [['A', [0, 1, 2]], ['B', [3, 4, 5]]]) {
  test(`through primary ${half}`, { timeout: 240_000 }, async ({ app, browser }) => {
    tableReadable();
    const all = Object.values(PRIMARY_SEEDS).flat();
    expect(new Set(all).size, '主ボタンだけで通すシードの数（環境ごとに別々）').toBe(all.length);
    expect(all.length >= 20 && all.every((s) => PRIMARY_END[s]), 'シード20個以上で、どれも着く引退の形が決まっている').toBe(true);
    const net = await guard(browser);
    await app.open(PAGE);
    await waitReady(browser);
    const env = await envName(browser);
    expect(PRIMARY_SEEDS[env], `環境 ${env} のシードが決まっていない（PRIMARY_SEEDS に足す）`).toBeTruthy();
    for (const seed of pick.map((i) => PRIMARY_SEEDS[env][i])) {
      const { now, rec } = await start(app, browser, seed);
      const { now: end } = await walk(browser, rec, now);
      const path = common(rec, end, net);
      expect.soft(end.ending, `${path}：引退の形`).toBe(PRIMARY_END[seed]);
      expect.soft(rec.settled.includes('protest') || PRIMARY_END[seed] === 'doctorStop', `${path}：protest を通っていない`).toBe(true);
      expect.soft(rec.settled.includes('honor'), `${path}：主ボタンだけで勇退の画面 honor を通った`).toBe(false);
    }
  });
}

// ---- 完了条件2：主ボタンだけでは着かない道を、決まった寄り道で1回ずつ ----

// 2回押しのボタンを2回押す。1回目は画面が変わらず構える（data-armed）。2回目で進む
async function twice(browser, rec, now, selector, what) {
  const first = await step(browser, rec, now, selector, `${what}（1回目）`);
  expect.soft({ screen: first.screen, armed: first.armed.length }, `${what}の1回目のあと（画面はそのままで構える）`).toEqual({ screen: now.screen, armed: 1 });
  return step(browser, rec, first, selector, `${what}（2回目）`);
}

// 寄り道の表。seed：その道が出るシード（node でエンジンを主ボタンの道どおりに動かして探した）。
// at(now)：主ボタンだけで歩いて、最初にこれが真になった所で寄り道する。go：寄り道（確かめを含む）。end：着く引退の形
const DETOURS = [
  {
    // M6 の回18：シード1 は titlechoice を通らなくなった。シード2（search.mjs の候補の1番目。fx-notice2.e2e.mjs の NOTICE.honor と同じ）
    name: 'retire', what: '勇退する → honor → result', seed: 2, end: 'honorable',
    at: (n) => n.screen === 'titlechoice' && n.choices.includes('retire'),
    go: async (browser, rec, now) => {
      const h = await twice(browser, rec, now, '#app button[data-choice="retire"]', '「勇退する」');
      expect.soft({ screen: h.screen, phase: h.phase, retired: h.events.filter((e) => e.type === 'retired').map((e) => e.ending) }, '「勇退する」のあと（勇退の画面）').toEqual({ screen: 'honor', phase: 'result', retired: ['honorable'] });
      if (h.screen !== 'honor') return h;
      const r = await step(browser, rec, h, '#app [data-primary]', 'honor の「次へ」');
      expect.soft(r.screen, 'honor の「次へ」のあと').toBe('result');
      return r;
    },
  },
  {
    name: 'accept advice', what: '引退勧告を受ける', seed: 4, end: 'advised',
    at: (n) => n.screen === 'advice' && n.title === null,
    go: async (browser, rec, now) => {
      const r = await twice(browser, rec, now, '#app button[data-action="retire"]', '「引退する」');
      expect.soft({ screen: r.screen, retired: r.events.filter((e) => e.type === 'retired').map((e) => e.ending) }, '勧告を受けたあと（honor を挟まずに結果カード）').toEqual({ screen: 'result', retired: ['advised'] });
      return r;
    },
  },
  {
    name: 'quit', what: '自分でやめる', seed: 2, end: 'quit',
    at: (n) => n.screen === 'practice' && n.step === 'ready' && n.subs.includes('quit'),
    go: async (browser, rec, now) => {
      const r = await twice(browser, rec, now, '#app button[data-action="quit"]', '「自分でやめる」');
      expect.soft(r.screen, '「自分でやめる」のあと').toBe('result');
      return r;
    },
  },
  {
    name: 'move up', what: '返上して上の王座へ', seed: 2, end: 'gymLeft',
    at: (n) => n.screen === 'titlechoice' && n.choices.includes('moveUp'),
    go: async (browser, rec, now) => {
      const up = now.moveUpTitle;
      expect.soft({ title: !!now.title, up: !!up }, '「返上して上の王座へ」の前：王座を持っていて、上の王座がある').toEqual({ title: true, up: true });
      const p = await twice(browser, rec, now, '#app button[data-action="move-up"]', '「返上して上の王座へ」');
      expect.soft({ screen: p.screen, step: p.step, title: p.title, vacated: p.events.filter((e) => e.type === 'titleVacated').map((e) => `${e.title}→${e.to}`) }, '「返上して上の王座へ」のあと（王座を返上して次の期の practice）').toEqual({
        screen: 'practice', step: 'ready', title: null, vacated: [`${now.title}→${up}`],
      });
      // 次の期は上の王座戦（王座に挑む試合なので fight で止まる）
      const f = await step(browser, rec, p, '#app [data-primary]', '「スピン」');
      expect.soft({ screen: f.screen, stop: f.stop, stake: f.events.filter((e) => e.type === 'fightStarted').map((e) => e.titleAtStake) }, '返上した次の期の「スピン」のあと（上の王座戦）').toEqual({ screen: 'fight', stop: true, stake: [up] });
      return f;
    },
  },
  {
    name: 'change class', what: '階級を変える', seed: 3, end: 'gymLeft',
    at: (n) => n.screen === 'titlechoice' && n.choices.includes('changeClass'),
    go: async (browser, rec, now) => {
      const c = await step(browser, rec, now, '#app button[data-action="change-class"]', '「階級を変える」');
      expect.soft({ screen: c.screen, at: c.at, title: c.title }, '「階級を変える」のあと（返上を伴う階級の変更）').toEqual({ screen: 'classchange', at: 'titleVacate', title: now.title });
      const to = await browser.evaluate(() => {
        const b = document.querySelector('#app button[data-weight]');
        return b ? b.getAttribute('data-weight') : null;
      });
      expect.soft(to !== null && to !== c.weightClass, `変えられる階級のカード（${to}。いまは ${c.weightClass}）`).toBe(true);
      const after = await twice(browser, rec, c, `#app button[data-weight="${to}"]`, `階級のカード「${to}」`);
      expect.soft({ left: after.screen !== 'classchange', weightClass: after.weightClass, title: after.title, changed: after.events.filter((e) => e.type === 'classChanged').map((e) => `${e.from}→${e.to}`) }, '階級を変えたあと').toEqual({
        left: true, weightClass: to, title: null, changed: [`${c.weightClass}→${to}`],
      });
      return after;
    },
  },
  {
    // T-729 の検証：D-200（T-730）などで話の来るシードが変わり、シード5 は移籍の話を通らない。シード1（search.mjs の候補の1番目）に替えた
    name: 'transfer', what: '移籍する', seed: 1, end: 'gymLeft',
    at: (n) => n.screen === 'transfer',
    go: async (browser, rec, now) => {
      const to = now.offer;
      expect.soft(!!to && to !== now.gym, `移籍の話の相手のジム（${to}。いまは ${now.gym}）`).toBe(true);
      const after = await twice(browser, rec, now, '#app button[data-action="transfer"]', '「移籍する」');
      expect.soft({ left: after.screen !== 'transfer', gym: after.gym, moved: after.events.filter((e) => e.type === 'transferred').map((e) => e.gym) }, '「移籍する」のあと').toEqual({ left: true, gym: to, moved: [to] });
      return after;
    },
  },
  {
    name: 'give up', what: 'プロテストをあきらめる', seed: 13, end: 'proTestFailed',
    at: (n) => n.screen === 'protest' && n.subs.includes('give-up'),
    go: async (browser, rec, now) => {
      const r = await twice(browser, rec, now, '#app button[data-action="give-up"]', '「あきらめる」');
      expect.soft(r.screen, '「あきらめる」のあと（honor を挟まずに結果カード）').toBe('result');
      return r;
    },
  },
];

for (const d of DETOURS) {
  test(`through detour ${d.name}`, async ({ app, browser }) => {
    tableReadable();
    const net = await guard(browser);
    const { now, rec } = await start(app, browser, d.seed);
    const before = await walk(browser, rec, now, d.at);
    const head = `シード ${d.seed}（${d.what}）：寄り道の前に落ち着いた所 ${brief(rec.settled)}`;
    expect(before.stopped, `${head}：寄り道できる所に着かない`).toBe(true);
    const tapsBefore = rec.taps;
    let cur = await d.go(browser, rec, before.now);
    // 寄り道のあとは、また主ボタンだけで結果カードまで
    if (cur.screen !== 'result') cur = (await walk(browser, rec, cur)).now;
    const path = common(rec, cur, net);
    expect.soft(rec.taps > tapsBefore, `${path}：寄り道をしていない`).toBe(true);
    expect.soft(cur.ending, `${path}：引退の形（${d.what}）`).toBe(d.end);
    expect.soft(rec.settled.includes('honor'), `${path}：勇退の画面 honor を通ったか`).toBe(d.end === 'honorable');
    // 結果カードの終わり方の目印も同じ
    const shownEnding = await browser.evaluate(() => {
      const e = document.querySelector('#app [data-ending]');
      return e ? e.getAttribute('data-ending') : null;
    });
    expect.soft(shownEnding, `${path}：結果カードの終わり方の目印`).toBe(d.end);
  });
}

// ---- 完了条件3：待ち時間を縮めずに、1期＝1タップ ----

// プロの最初の期まで待ち時間0で進み、そこから待ち時間をそのまま（e2e の環境は動きを減らす設定・倍率1）にして、
// 「スピン」だけを1回ずつ押す。押すたびに、追加の操作なしで次の期の practice（スピンの前）か止まる画面に着く。
// 止まる画面（昇格など）に着いたら、その主ボタンで先へ進み、「スピン」を6回押すまで続ける
const ONE_TAP = { seed: 7, terms: 6 };
test('through one tap', { timeout: 180_000 }, async ({ app, browser }) => {
  const net = await guard(browser);
  const { now, rec } = await start(app, browser, ONE_TAP.seed);
  // protest を過ぎた最初の practice（スピンの前）まで
  let seenProtest = false;
  const pro = await walk(browser, rec, now, (n) => {
    if (n.screen === 'protest') seenProtest = true;
    return seenProtest && n.screen === 'practice' && n.step === 'ready';
  });
  expect(pro.stopped, `シード ${ONE_TAP.seed}：プロの期に着かない（${brief(rec.settled)}）`).toBe(true);
  await browser.evaluate(() => globalThis.Dopa.ui.timing.setScale(1));
  const waits = await browser.evaluate(() => ({ practice: globalThis.Dopa.ui.timing.wait('practice'), fight: globalThis.Dopa.ui.timing.wait('fight'), reduced: globalThis.Dopa.ui.timing.reduced() }));
  expect.soft(waits.reduced, '動きを減らす設定の環境').toBe(true);
  let cur = pro.now;
  let spins = 0;
  const fights = [];
  const mark = rec.settled.length - 1;
  for (let i = 0; spins < ONE_TAP.terms && i < ONE_TAP.terms * 4 && cur.screen !== 'result' && !cur.timeout && cur.primaries === 1; i += 1) {
    const spin = cur.screen === 'practice' && cur.step === 'ready';
    const from = cur.shows;
    const t0 = Date.now();
    cur = await step(browser, rec, cur, '#app [data-primary]', spin ? '「スピン」' : '主ボタン');
    note(rec, cur);
    if (!spin) continue;
    spins += 1;
    const names = (await shownSince(browser, from)).map((s) => s.name);
    if (names.includes('fight')) fights.push(`${names.join(' → ')}（${Date.now() - t0}ms）`);
  }
  const path = `シード ${ONE_TAP.seed} の待ち時間そのまま（止まったリール ${waits.practice}ms・試合 ${waits.fight}ms）で落ち着いた所：${rec.settled.slice(mark).join(' → ')}`;
  expect.soft(spins, `${path}：「スピン」を押した回数`).toBe(ONE_TAP.terms);
  expect.soft(fights.length >= 1, `${path}：試合を通った期がない（確かめになっていない）`).toBe(true);
  expect.soft(rec.trouble, path).toEqual([]);
  expect.soft(rec.spinBad, `${path}：1期＝1タップ`).toEqual([]);
  expect.soft([...cur.problems, ...net]).toEqual([]);
});

// ---- 完了条件4：始めるまでの「戻る」 ----

// 選手作成（入力）と抽選の結果、ジムの候補を読む
const readSetup = (browser) => browser.evaluate(() => {
  const app = document.getElementById('app');
  const cur = globalThis.Dopa.ui.game.current();
  const v = cur && cur.view;
  const input = app.querySelector('input.create-name-input');
  const screen = app.getAttribute('data-screen');
  const name = app.querySelector('[data-name]');
  return {
    screen,
    unknown: app.getAttribute('data-screen-unknown'),
    phase: cur ? cur.state.phase : null,
    value: input ? input.value : null,
    styles: Array.from(app.querySelectorAll('[data-style]')).map((b) => b.getAttribute('data-style')),
    pressed: Array.from(app.querySelectorAll('[data-style][aria-pressed="true"]')).map((b) => b.getAttribute('data-style')),
    createdName: screen === 'created' && name ? name.textContent : null,
    boxer: cur && cur.state.boxer ? { name: cur.state.boxer.name, style: cur.state.boxer.style } : null,
    gyms: screen === 'gym' && v && v.choices ? v.choices.map((c) => ({ key: c.key, name: c.name })) : null,
    cards: screen === 'gym' ? Array.from(app.querySelectorAll('[data-gym]')).map((n) => {
      const g = n.querySelector('[data-gym-name]');
      return { key: n.getAttribute('data-gym'), name: g ? g.textContent.trim() : null };
    }) : null,
  };
});

test('through back to title', async ({ app, browser }) => {
  const net = await guard(browser);
  const { now, rec } = await start(app, browser, 21);
  const go = async (cur, selector, what) => {
    const n = await step(browser, rec, cur, selector, what);
    note(rec, n);
    return n;
  };
  let cur = await go(now, '#app [data-primary]', '「はじめる」');
  cur = await go(cur, '#app [data-primary]', 'mode の主ボタン（通常）');
  const typed = 'ドパ拳太郎'; // 架空の名前
  let s = await readSetup(browser);
  expect.soft(s.screen, 'mode の主ボタンのあと').toBe('create');
  const style = s.styles[1];
  await browser.locator('#app input.create-name-input').fill(typed);
  await browser.locator(`#app [data-style="${style}"]`).tap();
  cur = await read(browser);
  s = await readSetup(browser);
  expect.soft({ value: s.value, pressed: s.pressed }, '入れた名前と選んだスタイル').toEqual({ value: typed, pressed: [style] });
  const forward = async (c) => {
    c = await go(c, '#app [data-primary][data-action="decide"]', '「決定」');
    c = await go(c, '#app [data-primary]', 'created の「次へ」');
    c = await go(c, '#app [data-primary]', 'weight の主ボタンのカード');
    return go(c, '#app [data-primary]', 'seniors の主ボタン（先輩なしで進む）');
  };
  cur = await forward(cur);
  const first = await readSetup(browser);
  expect.soft({ screen: first.screen, count: first.gyms && first.gyms.length, named: !!first.gyms && first.gyms.every((g) => g.name) }, '最初の gym（候補3つに名前がある）').toEqual({ screen: 'gym', count: 3, named: true });

  // gym → seniors → weight → created → create（1つずつ戻る。名前とスタイルが残っている）
  const back = async (c, from, to) => {
    expect.soft(c.screen, `「戻る」の前`).toBe(from);
    const n = await go(c, '#app button[data-action="back"]', `${from} の「戻る」`);
    expect.soft({ screen: n.screen, unknown: n.unknown }, `${from} の「戻る」のあと`).toEqual({ screen: to, unknown: null });
    return n;
  };
  const kept = async (label) => {
    const k = await readSetup(browser);
    if (k.screen === 'created') expect.soft({ name: k.createdName, boxer: k.boxer }, `${label}：created の選手`).toEqual({ name: typed, boxer: { name: typed, style } });
    if (k.screen === 'create') expect.soft({ value: k.value, pressed: k.pressed }, `${label}：create に入れていた名前と選んでいたスタイル`).toEqual({ value: typed, pressed: [style] });
  };
  cur = await back(cur, 'gym', 'seniors');
  cur = await back(cur, 'seniors', 'weight');
  cur = await back(cur, 'weight', 'created');
  await kept('weight から戻ったあと');
  cur = await back(cur, 'created', 'create');
  await kept('created から戻ったあと');

  // create から進み直しても、ジムの候補3つ（名前も、並びも）が同じ（D-060。選手の抽選は引き直してよい）
  cur = await forward(cur);
  const again = await readSetup(browser);
  expect.soft({ screen: again.screen, gyms: again.gyms, cards: again.cards }, 'create まで戻って進み直した gym（候補とカードが最初と同じ）').toEqual({ screen: 'gym', gyms: first.gyms, cards: first.cards });

  // gym から title まで1つずつ戻る
  cur = await back(cur, 'gym', 'seniors');
  cur = await back(cur, 'seniors', 'weight');
  cur = await back(cur, 'weight', 'created');
  await kept('もう一度 weight から戻ったあと');
  cur = await back(cur, 'created', 'create');
  await kept('もう一度 created から戻ったあと');
  cur = await back(cur, 'create', 'mode');
  // mode から create へ進み直しても、入れていた名前と選んでいたスタイルが残っている
  cur = await go(cur, '#app [data-primary]', '戻った mode の主ボタン（通常）');
  expect.soft(cur.screen, '戻った mode の主ボタンのあと').toBe('create');
  await kept('mode から進み直したあと');
  cur = await back(cur, 'create', 'mode');
  cur = await back(cur, 'mode', 'title');
  expect.soft(rec.trouble, `落ち着いた所：${brief(rec.settled)}`).toEqual([]);
  expect.soft([...cur.problems, ...net]).toEqual([]);
});

// ---- 完了条件5・6：同じ ?seed= で2回通すと同じ。結果カードの2つのボタン ----

const readCard = (browser) => browser.evaluate(() => {
  const app = document.getElementById('app');
  const n = app.querySelector('[data-name]');
  const t = app.querySelector('[data-total]');
  const cur = globalThis.Dopa.ui.game.current();
  return {
    screen: app.getAttribute('data-screen'),
    name: n ? n.textContent.trim() : null,
    total: t ? t.getAttribute('data-total') : null,
    result: cur && cur.view && cur.view.result ? JSON.stringify(cur.view.result) : null,
  };
});

const SAME_SEED = 6;
test('through same seed', { timeout: 180_000 }, async ({ app, browser }) => {
  const net = await guard(browser);
  const runs = [];
  for (let i = 0; i < 2; i += 1) {
    const { now, rec } = await start(app, browser, SAME_SEED);
    const { now: end } = await walk(browser, rec, now);
    const path = common(rec, end, net);
    const card = await readCard(browser);
    expect.soft({ screen: card.screen, name: !!card.name, total: !!card.total }, `${path}：結果カードの名前と総合`).toEqual({ screen: 'result', name: true, total: true });
    runs.push({ rec, card, end, path });
    if (i === 0) {
      // 完了条件6：「タイトルへ」→ title
      const t = await step(browser, rec, end, '#app button[data-action="title"]:not([data-primary])', '結果カードの「タイトルへ」');
      expect.soft({ screen: t.screen, unknown: t.unknown, problems: t.problems }, '結果カードの「タイトルへ」のあと').toEqual({ screen: 'title', unknown: null, problems: [] });
    } else {
      // 完了条件6：「もう一度遊ぶ」→ mode（新しいゲーム。前の選手と引退の形は残らない）
      const m = await step(browser, rec, end, '#app [data-primary][data-action="again"]', '結果カードの「もう一度遊ぶ」');
      expect.soft({ screen: m.screen, unknown: m.unknown, phase: m.phase, ending: m.ending, term: m.term, problems: m.problems }, '結果カードの「もう一度遊ぶ」のあと').toEqual({
        screen: 'mode', unknown: null, phase: 'mode', ending: null, term: null, problems: [],
      });
    }
  }
  const [a, b] = runs;
  // 比べるのは結果カードに着くまで（そのあとは1回目が「タイトルへ」、2回目が「もう一度遊ぶ」）
  const untilResult = (list, name) => list.slice(0, list.findIndex((x) => name(x) === 'result') + 1);
  const settledOf = (r) => untilResult(r.rec.settled, (x) => x);
  const shownOf = (r) => untilResult(r.rec.shown, (x) => x.name).map((x) => `${x.name}@${x.term}`);
  expect.soft(settledOf(b), `2回目に落ち着いた所の並び（1回目：${settledOf(a).join(' → ')}）`).toEqual(settledOf(a));
  expect.soft(shownOf(b), '2回目に描いた画面の並び（途中の一瞬の画面も）').toEqual(shownOf(a));
  expect.soft(shownOf(a).length > 0 && settledOf(a).length > 0, '結果カードまでの並びが取れている').toBe(true);
  expect.soft({ name: b.card.name, total: b.card.total }, '2回目の結果カードの名前と総合').toEqual({ name: a.card.name, total: a.card.total });
  expect.soft(b.card.result, '2回目の view.result（全部）').toBe(a.card.result);
  expect.soft(a.rec.settled.length > 40, `通った所の数 ${a.rec.settled.length}（短すぎて確かめになっていない）`).toBe(true);
  expect.soft([...net]).toEqual([]);
});
