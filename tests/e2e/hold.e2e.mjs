// 押しっぱなしの早送りと1期＝1タップのテスト（T-404。持ち主：e2e）
// 約束は docs/api.md 9節「押しっぱなし」「1期＝1タップの寄り道」「待ち時間」、完了条件は docs/backlog.md の T-404 の【動き】(1)〜(5)、
// PO の決定 D-100 (4)・D-107・D-108・D-114・D-117。基準画像は撮らない（見た目は screens.e2e.mjs が見る）。
//
// 押すのは本物の入力だけ（browser.mouse の down・move・up、locator の tap・click、keyboard）。ページの中の click()
// （isTrusted が偽）は、道を歩く下ごしらえと、比べるための「プログラムの押し方」にだけ使う。
// e2e はタッチを模擬しない（同梱の説明書 web.mdx「It doesn't emulate touch」）ので、押しっぱなしはマウスの左ボタン
// （pointerType 'mouse'）で確かめる。タッチ（touchend・touchcancel・別の指・iPhone の長押しのメニュー）は device-check。
// ページが隠れる（visibilitychange）・フォーカスを失う（blur）・pointercancel は、本物の入力で起こせないので、ページの中で
// その事を送って確かめる（hold release blur・hidden・cancel）。
// 押しのあとの click を飲む仕組み（game.grip の swallow）は、パソコンのブラウザのマウスでは確かめられない：押した「スピン」が
// 押しのあいだに画面から外れると、Chromium も WebKit も click を出さない（T-404 の検証の回で、飲む仕組みを外した dist で
// document の click を数えて0件だった）。ここで見るのは「押したあとに主ボタンを押したことにならない」という結果だけ。
// タッチで飲めているかは device-check。
//
// シード（node tests/e2e/seeds/search.mjs --hold で探した。表 HOLD。選んだわけは各行のコメント）：
// どの行も、テストを回すたびに node でエンジンを主ボタンの道どおりに動かして（tests/e2e/seeds/primary.mjs の holdFrom）、
// 押しっぱなしの道（描く画面の並び・spin の数・止まる画面・止まった期）を作り直し、表と同じかを先に確かめる。
// エンジンが変わって道がずれたら、search.mjs --hold の候補から選び直す。
//
// (1) hold run amateur・hold run pro・hold run defense・hold run doctor：期 term の「スピン」の前まで主ボタンで歩き、「スピン」の上で
//     mouse.down() したまま止まるまで待つ。描いた画面の並びと spin の数が node の道と同じ（試合・序列の発表・防衛戦を越えて続け、
//     止まる局面で止まる）。本物の押し（isTrusted の pointerdown）は1回。止まったあとは holding() が偽で、指を離さずに待っても
//     動かない。押しっぱなしのあいだ長押しのメニュー（contextmenu）が止まる。止まる画面の主ボタンの上で mouse.up() しても
//     押したことにならず（画面も操作も変わらない）、そのあと1回押すと1回だけ進む
// (2) hold title stop：王座に挑む試合（.fi[data-stop]）で止まる。待っても「次へ」を押したことにならず、指を「次へ」の上で
//     離しても進まない。そのあと1回押すと進む
// (3) hold release up・move・blur・hidden・cancel：押しっぱなしの2期目の試合のあいだに、離す（mouse.up）・指を「スピン」の枠の外へ
//     出す・blur・visibilitychange（hidden）・pointercancel のどれか。その期の寄り道は今のまま続き（試合は待ち時間のあいだ出たまま）、
//     次の期の練習の「スピン」の前（data-step="ready"）で止まる。spin は2回だけ。指を離したあとも回らない
// (3) hold tap once：tap・click・mouse の down と up・Enter・Space・ページの中の click() のどれでも、1回押すと spin は1回、
//     止まったリールは待ち時間 practice（倍率1。押しっぱなしでないので半分にしない）のあいだ出たまま、次の期の練習の
//     「スピン」の前で止まる。押しっぱなしにならない（離した次の期で回らない）
// (3) hold preset：?screen= の見本（K3）では、押しっぱなしでも spin は1回で、holding() は一度も真にならない
// (4) hold half reduced・hold half motion：押しっぱなしのあいだの待ち時間と演出の長さが半分（HOLD_RATE 0.5。D-107・D-108・D-114）。
//     序列の発表 gymrank は半分にしない（D-117）。序列の発表の出ていた長さは、札の演出 announce（T-408。これも半分にしない）＋ gymrank（D-119）。setScale で長めにして、1回押して離した期と押しっぱなしの期の、止まったリール・
//     試合・序列の発表の出ていた長さを測る。timing.holdNames() と wait(name, { hold: true }) の値も見る。
//     止まったリールを半分にするのは、続けて回した期（data-auto）から（D-118）：押しっぱなしを始めた期（pointerdown で回した期）の
//     止まったリール（演出 reels・zone と待ち時間 practice）は、指を押したままでも元の長さ。その期の試合は半分（描く時点で押したまま）。
//     どの止まったリールが押し始めの期かは、記録の並び（押しっぱなしにしてから最初の practice:stopped）で決め、ゲームの印
//     （draft.auto）がその並びと合うかも見る。押し始めの期を半分にする壊し方と、続けて回した期を元の長さにする壊し方の両方で落ちる
// (4) hold half fight bigfight（M5 の回14。T-514 の2・9）：王座に挑まない大一番（昇格のかかった試合）を押しっぱなしで越える。予告の段 stakes は
//     半分の長さ（wait('stakes', { hold: true })）で、止まらずに自動で進む（data-stop がない）。belt の道の王座戦も大一番なので stakes の半分を足す
// (4) hold half fight pro・defense・belt：演出が動く設定で押しっぱなしのあいだに描いた試合の、演出の長さ（round・ko・belt・defended）と
//     出ていた長さが、wait(name, { hold: true }) から作った長さ（行の数と KO勝ち・王座戦の勝利・防衛の成功は node のエンジンの道から）
// (5) は through.e2e.mjs（主ボタンを tap で押す通しのテスト。「スピン」1回ごとに spin の操作が1回、全体で押した回数と期の数が合う）
import { test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { PAGE, guard, waitReady } from './support.mjs';
import { engine, engineConfig, holdFrom, termState } from './seeds/primary.mjs';

// 押しっぱなしで歩く道の表（search.mjs --hold の候補から選んだ）。term：押し始める練習の期、spins：かける spin の数、
// stop：止まる画面（'fight:title' は王座に挑む試合）、end：止まったときの期
const HOLD = {
  amateur: { seed: 3, term: 0, spins: 6, stop: 'protest', end: 6 },
  pro: { seed: 2, term: 7, spins: 4, stop: 'promote', end: 11 }, // M6 の回18：spin 9・期16 → 4・期11
  defense: { seed: 2, term: 12, spins: 3, stop: 'titlechoice', end: 15 }, // M6 の回18：期21 → 12
  title: { seed: 2, term: 16, spins: 1, stop: 'fight:title', end: 17 },
  doctor: { seed: 35, term: 0, spins: 3, stop: 'injury:stop', end: 2 },
  belt: { seed: 2, term: 11, spins: 1, stop: 'fight:title', end: 12 }, // M6 の回18：期19 → 11
  bigfight: { seed: 4, term: 8, spins: 2, stop: 'promote', end: 10 }, // M5 の回14（T-514）。M6 の回18：シード20 → 4
  outlook: { seed: 1, term: 19, spins: 2, stop: 'advice', end: 21 }, // M5 の回14（T-513 の11）
};
// M6 の回18（T-603〜T-607 で育ち方・試合・相手が変わった）に search.mjs --hold とスクラッチパッドの道具（シードの主ボタンの道の各期から
// holdFrom で歩き、道の試合の種類・大一番・勝敗を出したもの）で探し直した。下の「選んだわけ」の決め方はそのままで、表が変わった
// pro・defense・belt・bigfight だけ選び直した（amateur・title・doctor・outlook は表のとおりの道のまま）。
// 回18 の時点の道：pro はシード2 の期7 から順位の試合4つ（KO勝ちあり）、defense は期12 から防衛戦3つ（KO勝ち・防衛あり）、
// title は期16 の王座戦（いまは勝つ）、belt は期11 の王座戦（勝つ。シード2 で押しっぱなしで王座戦に着いて勝つ最初の期）、
// bigfight はシード4 の期8（期9 の大一番〔4回戦〕に判定で負けて続き、期10 の大一番に KO で勝って昇格）
// 選んだわけ：
// amateur：アマの期の最初（期0）から、試合6つと序列の発表2つを越えてプロテストで止まる（序列の発表を2回越える道のうちいちばん小さいシード）
// pro：プロの期で、ふつうの試合9つを越えて昇格で止まる（シード2の主ボタンの道でいちばん長い押しっぱなし。同じシードの title の前）
// defense：王者の防衛戦を2つ越えて続け、王座を獲ったあとの選択（titlechoice）で止まる（防衛戦を越えて2期続く道のうち、
//   pro・title と同じシード2でいちばん早い期）
// title：王座に挑む試合で止まる。シード1〜300 の主ボタンの道では、王座に挑む試合の期の前はいつも止まる画面（昇格 promote 343 個・
//   引退勧告 advice 4 個）なので、押しっぱなしで王座に挑む試合に着くのは、その画面のあとの1期だけ（search.mjs --hold の
//   「王座に挑む試合で止まる道」の行。spin の数は最大1。M6 の回18 では最大2〔61:19 の1つだけ〕）。シード2は pro の道の続きで、昇格のあとの期16 で王座に挑む
// doctor：ドクターストップ（重い怪我以上。injury のドクターストップの形）で止まる。序列の発表を越えて止まる道のうち、
//   いちばん早く着くもの（シード35 の期0 から3期。search.mjs --hold の injury:stop の行）
// belt：王座に挑む試合に勝つ（titleWon。ベルトの演出 belt）期で止まる。hold half fight belt で、押しっぱなしのあいだに描いた
//   ベルトの演出の長さが半分かを測るため（e2e の引き継ぎの回で足した）。シード2 の主ボタンの道で、押しっぱなしで王座に挑む試合に
//   着いて勝つ最初の期（title の期16 は負け）。pro・defense・title と同じシード
// bigfight（M5 の回14。T-514 の2・9、D-140 (6)）：王座に挑まない大一番（fightStarted.big。勝てば昇格）を、押しっぱなしのまま止まらずに
//   越える道。期9 の大一番（勝てば B級に昇格）に負けて押しっぱなしのまま続き、期10 の大一番に勝って昇格（promote）で止まる。
//   2つとも予告の段 stakes を半分の長さで見せて自動で進む（止まらない）。スクラッチパッドの道具で、シード1〜60 の期7〜39 から
//   holdFrom の道に「王座に挑まない大一番」があるものを探し、その大一番に負けても続く（押しっぱなしの途中で大一番を越える）道のうち
//   spin の数がいちばん少ないもの（spin 2。同じ数ではシードの小さいもの）
// outlook（M5 の回14。T-513 の11）：スピンの前の練習の画面に、ピンチ（view.danger.level が pinch。帯の data-pinch）と前の期のまとめ
//   （view.recap）が出ている期から押す道。期19 の練習（勧告のおそれ・勧告の年齢まであと何期など）から、期20 の練習を越えて、期21 の
//   引退勧告（advice）で止まる。スクラッチパッドの道具で、シード1〜80 の主ボタンの道のうち、ピンチとまとめがあり次の試合が王座に挑まない
//   期を探し、押しっぱなしで練習を1つ以上越える道のうち、シードと期のいちばん小さいもの。FIGHT_FROM（fx.e2e.mjs）と同じシード1

const E = engine();
const CONFIG = engineConfig();
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const LATE_MS = 400; // 待ち時間の遅れの許し（タイマーの遅れ。半分と元の長さを分けられる幅。テンポは device-check）
const SETTLE_MS = 60_000; // 押しっぱなしが止まるまで待つ上限
const STILL_MS = 1_500; // 止まったあと「動かない」と見る長さ（押しっぱなしの待ち時間 practice・fight より長い）

// node で作り直した押しっぱなしの道（表 HOLD と同じかを、各テストの先頭で確かめる）
function plan(key) {
  const h = HOLD[key];
  const at = termState(E, h.seed, h.term);
  if (!at) return { ok: false, why: `シード ${h.seed} の主ボタンの道に期 ${h.term} の練習がない` };
  const r = holdFrom(E, CONFIG, at.state);
  const same = r.spins === h.spins && r.stop === h.stop && r.term === h.end;
  return { ok: same, ...r, why: same ? '' : `表 HOLD.${key}（spin ${h.spins}・${h.stop}・期 ${h.end}）と、node で作り直した道（spin ${r.spins}・${r.stop}・期 ${r.term}）が違う。node tests/e2e/seeds/search.mjs --hold で選び直す` };
}

// 記録を仕掛ける（開いた直後に1回）。描いた画面（止まったリールは practice:stopped）、game.act に渡った操作、本物の pointerdown の数
const instrument = (browser) => browser.evaluate(() => {
  const D = globalThis.Dopa;
  const app = document.getElementById('app');
  const log = { shown: [], acts: [], downs: 0, pointerId: null };
  window.__hold = log;
  const show = D.ui.show;
  D.ui.show = function wrapped(name, data) {
    const r = show.apply(this, arguments);
    const v = data && data.view;
    const top = app.firstElementChild;
    const entry = {
      name: name + (name === 'practice' && data && data.draft && data.draft.stopped ? ':stopped' : ''),
      auto: !!(data && data.draft && data.draft.auto), // 押しっぱなしで続けて回した期の止まったリール（D-118）
      at: performance.now(),
      term: v && v.boxer ? v.boxer.term : null,
      stop: !!(top && top.hasAttribute('data-stop')),
      zone: !!(data && (data.events || []).some((e) => e.type === 'zoneEnter')),
      holding: D.ui.game.holding(),
      fx: name === 'fight' && !!(top && top.hasAttribute('data-fx-live')), // 試合の演出があるか（試合だけ見る）
      fxEnd: null,
    };
    log.shown.push(entry);
    // 試合の演出（data-fx-live）が終わった時（hold half fight が演出の長さを測る）
    if (entry.fx) {
      const mo = new MutationObserver(() => {
        if (top.hasAttribute('data-fx-live') && top.isConnected) return;
        entry.fxEnd = performance.now();
        mo.disconnect();
      });
      mo.observe(top, { attributes: true, attributeFilter: ['data-fx-live'] });
    }
    return r;
  };
  const act = D.ui.game.act;
  D.ui.game.act = function wrapped(data, action) {
    log.acts.push({ type: action && action.type, at: performance.now(), holding: D.ui.game.holding() });
    return act.apply(this, arguments);
  };
  addEventListener('pointerdown', (e) => {
    if (!e.isTrusted) return;
    log.downs += 1;
    log.pointerId = e.pointerId;
  }, true);
  return true;
});

const setScale = (browser, k) => browser.evaluate((n) => globalThis.Dopa.ui.timing.setScale(n), k);

// 主ボタンだけを（ページの中の click() で）押して、期 term の練習の「スピン」の前に着くまで歩く。待ち時間0。落ち着いた所でだけ押す
const walkInPage = (browser, term) => browser.evaluate(async ({ term, ms }) => {
  const D = globalThis.Dopa;
  const app = document.getElementById('app');
  const sleep = (t) => new Promise((r) => setTimeout(r, t));
  const until = performance.now() + ms;
  const shown = (n) => {
    const s = getComputedStyle(n);
    const r = n.getBoundingClientRect();
    return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0;
  };
  const settle = async () => {
    let last = null;
    while (performance.now() < until) {
      const auto = !!app.querySelector('[data-auto]');
      const now = app.outerHTML;
      if (!auto && now === last) return true;
      last = auto ? null : now;
      await sleep(15);
    }
    return false;
  };
  while (performance.now() < until) {
    if (!(await settle())) break;
    const screen = app.getAttribute('data-screen');
    const cur = D.ui.game.current();
    const t = cur && cur.view && cur.view.boxer ? cur.view.boxer.term : null;
    if (screen === 'practice' && app.querySelector('.pr[data-step="ready"]') && t === term) return { ok: true };
    if (screen === 'result') return { ok: false, why: `期 ${term} の練習に着かずに結果カード` };
    const prim = Array.from(app.querySelectorAll('[data-primary]')).filter(shown);
    if (prim.length !== 1) return { ok: false, why: `${screen}：見えている主ボタンが ${prim.length} 個` };
    const before = app.outerHTML;
    prim[0].click();
    while (app.outerHTML === before && performance.now() < until) await sleep(5);
  }
  return { ok: false, why: '時間切れ（歩いている途中）' };
}, { term, ms: 20_000 });

async function openAt(app, browser, key, scale) {
  const h = HOLD[key];
  await app.open(`${PAGE}?seed=${h.seed}`);
  await waitReady(browser);
  await setScale(browser, 0);
  let w = { ok: false, why: '' };
  for (let i = 0; i < 5 && !w.ok; i += 1) {
    w = await walkInPage(browser, h.term);
    if (!w.ok && !/時間切れ/.test(w.why)) break;
  }
  expect(w.ok, `シード ${h.seed} の期 ${h.term} の練習に着かない：${w.why}`).toBe(true);
  await instrument(browser);
  await setScale(browser, scale);
}

// いまの画面と、確かめに使うもの
const read = (browser) => browser.evaluate(() => {
  const D = globalThis.Dopa;
  const app = document.getElementById('app');
  const cur = D.ui.game.current();
  const pr = app.querySelector('.pr[data-step]');
  const fi = app.querySelector('.fi');
  const prim = app.querySelector('[data-primary]');
  const log = window.__hold || { shown: [], acts: [], downs: 0 };
  return {
    screen: app.getAttribute('data-screen'),
    step: pr ? pr.getAttribute('data-step') : null,
    stop: !!(fi && fi.hasAttribute('data-stop')),
    auto: !!app.querySelector('[data-auto]'),
    term: cur && cur.view && cur.view.boxer ? cur.view.boxer.term : null,
    holding: D.ui.game.holding(),
    primary: prim ? prim.getAttribute('data-action') : null,
    html: app.outerHTML,
    shown: log.shown.length,
    acts: log.acts.length,
    spins: log.acts.filter((a) => a.type === 'spin').length,
    downs: log.downs,
    problems: window.__dopaProblems || ['記録がない（guard を呼んでいない）'],
  };
});
const logOf = (browser) => browser.evaluate(() => JSON.parse(JSON.stringify(window.__hold)));

// 要素の真ん中（ビューポートの座標）
const centerOf = (browser, selector) => browser.evaluate((sel) => {
  const n = document.querySelector(sel);
  if (!n) return null;
  const r = n.getBoundingClientRect();
  return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
}, selector);

// 止まるまで待つ：押しっぱなしでない（holding() が偽）、タップなしで進む所（[data-auto]）がない、#app と記録の数が 120ms あけて
// 2回続けて同じ。返すのは落ち着いたときの read（落ち着かなければ timeout: true）
async function untilStill(browser, ms = SETTLE_MS) {
  const until = Date.now() + ms;
  let last = null;
  while (Date.now() < until) {
    const now = await read(browser);
    const key = `${now.shown}|${now.acts}|${now.html}`;
    if (!now.holding && !now.auto && last === key) return now;
    last = !now.holding && !now.auto ? key : null;
    await pause(120);
  }
  return { ...(await read(browser)), timeout: true };
}

// 記録の中で cond が真になるまで待つ（ページの中で短く回す）
async function until(browser, cond, ms = SETTLE_MS) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const hit = await browser.evaluate(cond);
    if (hit) return true;
    await pause(15);
  }
  return false;
}

// 「スピン」の上で押し始める（mouse.down のまま）。押した所を返す
async function pressSpin(browser) {
  const at = await centerOf(browser, '#app [data-primary][data-action="spin"]');
  expect(at, '「スピン」がない').toBeTruthy();
  await browser.mouse.move(at.x, at.y);
  await browser.mouse.down();
  return at;
}

// 押しっぱなしの長押しのメニュー（contextmenu）が止まっているか（ページの中で送って、defaultPrevented を見る）
const menuBlocked = (browser) => browser.evaluate(() => {
  const ev = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
  document.getElementById('app').dispatchEvent(ev);
  return ev.defaultPrevented;
});

// 押しっぱなしで止まった画面で：指を離さずに待っても動かない → 止まる画面の主ボタンの上で離しても押したことにならない →
// 1回押すと1回だけ進む。stopName は止まった画面の名前（王座に挑む試合は fight）
async function holdAndRelease(browser, where, stopName, net) {
  const held = await read(browser);
  expect.soft({ screen: held.screen, holding: held.holding, auto: held.auto }, `${where}：止まった所（指は押したまま）`).toEqual({ screen: stopName, holding: false, auto: false });
  expect.soft(await menuBlocked(browser), `${where}：押しっぱなしのあいだ長押しのメニュー（contextmenu）が止まらない`).toBe(true);
  await pause(STILL_MS);
  const still = await read(browser);
  expect.soft({ shown: still.shown, acts: still.acts, same: still.html === held.html }, `${where}：指を離さずに ${STILL_MS}ms 待つと動いた`).toEqual({ shown: held.shown, acts: held.acts, same: true });
  // 止まる画面の主ボタンの上へ指を動かして離す（主ボタンがあれば。押し始めの「スピン」の枠の外へ出るので、押しっぱなしはここで終わる）
  const target = await centerOf(browser, '#app [data-primary]');
  expect.soft(!!target, `${where}：止まった画面に主ボタンがない`).toBe(true);
  if (target) await browser.mouse.move(target.x, target.y);
  const under = await browser.evaluate((p) => {
    const n = p ? document.elementFromPoint(p.x, p.y) : null;
    return !!(n && n.closest('[data-primary]'));
  }, target);
  await browser.mouse.up();
  await pause(STILL_MS);
  const up = await read(browser);
  expect.soft({ shown: up.shown, acts: up.acts, same: up.html === held.html, holding: up.holding, under }, `${where}：止まった画面の主ボタンの上で指を離すと、押したことになった`).toEqual({
    shown: held.shown, acts: held.acts, same: true, holding: false, under: true,
  });
  expect.soft(await menuBlocked(browser), `${where}：指を離したあとも長押しのメニューが止まったまま`).toBe(false);
  // そのあと1回押すと進む（飲むのは押しっぱなしのあとの1回だけ）
  // （2回押しのボタン〔titlechoice の「防衛戦に出る」など〕は、1回目で構えるだけ。#app が変わる）
  await browser.locator('#app [data-primary]').tap();
  const after = await untilStill(browser, 15_000);
  expect.soft(after.acts > held.acts || after.html !== held.html, `${where}：止まった画面の主ボタンをもう一度押しても何も起きない（${after.screen}）`).toBe(true);
  expect.soft(after.spins, `${where}：止まった画面の主ボタンで「スピン」が回った`).toBe(held.spins);
  expect.soft([...after.problems, ...net], `${where}：例外・console.error・外部への通信`).toEqual([]);
  return after;
}

// ---- (1) 押しっぱなしで止まる局面まで進む。押したのは1回 ----

const screenOf = (stop) => stop.split(':')[0]; // 'fight:title' → fight、'injury:stop' → injury

for (const key of ['amateur', 'pro', 'defense', 'doctor', 'outlook']) { // outlook は M5 の回14（T-513 の11：ピンチ・まとめが出ている期からの押しっぱなしの道）
  test(`hold run ${key}`, { timeout: 180_000 }, async ({ app, browser }) => {
    const net = await guard(browser);
    const p = plan(key);
    expect(p.ok, p.why).toBe(true);
    await openAt(app, browser, key, 1);
    const before = await read(browser);
    await pressSpin(browser);
    const end = await untilStill(browser);
    const log = await logOf(browser);
    const names = log.shown.map((s) => s.name);
    const where = `シード ${HOLD[key].seed} の期 ${HOLD[key].term} から押しっぱなし（${names.join(' → ')}）`;
    expect.soft(!!end.timeout, `${where}：${SETTLE_MS / 1000} 秒で止まらない`).toBe(false);
    expect.soft(names, `${where}：描いた画面の並び（node の道と同じはず）`).toEqual(p.screens);
    expect.soft({ spins: end.spins, downs: end.downs, term: end.term, screen: end.screen }, `${where}：spin の数・本物の押しの数・止まった期と画面`).toEqual({
      spins: p.spins, downs: 1, term: p.term, screen: screenOf(p.stop),
    });
    // 自動で回した spin は、どれも押しっぱなしのあいだ（holding() が真）
    expect.soft(log.acts.filter((a) => a.type === 'spin' && !a.holding).length, `${where}：押しっぱなしでないときに spin がかかった`).toBe(0);
    // 途中の練習（次の期の「スピン」の前）は、押しっぱなしのあいだに描いた
    expect.soft(log.shown.filter((s) => s.name === 'practice' && !s.holding).length, `${where}：押しっぱなしでないときに次の期の練習を描いた`).toBe(0);
    expect.soft(before.spins, '押す前').toBe(0);
    if (key === 'doctor') {
      const form = await browser.evaluate(() => {
        const n = document.querySelector('#app [data-injury-form]');
        return n ? n.getAttribute('data-injury-form') : null;
      });
      expect.soft(form, `${where}：ドクターストップの形の injury`).toBe('stop');
    }
    await holdAndRelease(browser, where, screenOf(p.stop), net);
  });
}

// ---- (2) 王座に挑む試合で止まり、指を離しても「次へ」を押したことにならない ----

test('hold title stop', { timeout: 180_000 }, async ({ app, browser }) => {
  const net = await guard(browser);
  const p = plan('title');
  expect(p.ok, p.why).toBe(true);
  await openAt(app, browser, 'title', 1);
  await pressSpin(browser);
  const end = await untilStill(browser);
  const log = await logOf(browser);
  const names = log.shown.map((s) => s.name);
  const where = `シード ${HOLD.title.seed} の期 ${HOLD.title.term} から押しっぱなし（${names.join(' → ')}）`;
  expect.soft(!!end.timeout, `${where}：止まらない`).toBe(false);
  expect.soft(names, `${where}：描いた画面の並び`).toEqual(p.screens);
  expect.soft({ screen: end.screen, stop: end.stop, auto: end.auto, holding: end.holding, spins: end.spins, downs: end.downs, term: end.term }, `${where}：王座に挑む試合（data-stop）で止まる`).toEqual({
    screen: 'fight', stop: true, auto: false, holding: false, spins: 1, downs: 1, term: p.term,
  });
  // 試合の画面を描いたときは、まだ押しっぱなし（演出の長さを聞くとき。描いたあと進行が止める）
  const fight = log.shown.find((s) => s.name === 'fight');
  expect.soft(!!fight && fight.stop, `${where}：試合の画面に data-stop がない`).toBe(true);
  await holdAndRelease(browser, `${where}：王座に挑む試合`, 'fight', net);
});

// ---- (3) 離すとその期で止まり、次の期の練習は「スピン」の前 ----

// 2期目の試合が出たら、離す（やり方は how）。その期の寄り道は続き、期 term+2 の「スピン」の前で止まる
const RELEASE = {
  up: async (browser) => {
    await browser.mouse.up();
    return true;
  },
  move: async (browser) => {
    // 押し始めの「スピン」の枠の外（画面の左上の角）へ。指は押したまま
    await browser.mouse.move(2, 2);
    return false;
  },
  blur: async (browser) => {
    await browser.evaluate(() => window.dispatchEvent(new Event('blur')));
    return false;
  },
  hidden: async (browser) => {
    await browser.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
      delete document.visibilityState; // 元（prototype の getter）に戻す
    });
    return false;
  },
  cancel: async (browser) => {
    await browser.evaluate(() => window.dispatchEvent(new PointerEvent('pointercancel', { pointerId: window.__hold.pointerId, bubbles: true })));
    return false;
  },
};

for (const how of Object.keys(RELEASE)) {
  test(`hold release ${how}`, { timeout: 180_000 }, async ({ app, browser }) => {
    const net = await guard(browser);
    const p = plan('amateur');
    expect(p.ok, p.why).toBe(true);
    // 倍率2（押しっぱなしの試合の待ち時間が 900ms）。2期目の試合のあいだに離す
    await openAt(app, browser, 'amateur', 2);
    const waits = await browser.evaluate(() => ({ fight: globalThis.Dopa.ui.timing.wait('fight', { hold: true }), practice: globalThis.Dopa.ui.timing.wait('practice') }));
    await pressSpin(browser);
    const reached = await until(browser, () => window.__hold.shown.filter((s) => s.name === 'fight').length >= 2);
    expect(reached, '押しっぱなしで2期目の試合に着かない').toBe(true);
    const released = await RELEASE[how](browser);
    const end = await untilStill(browser);
    const log = await logOf(browser);
    const names = log.shown.map((s) => s.name);
    const where = `シード ${HOLD.amateur.seed} の期 ${HOLD.amateur.term} から押しっぱなしにして、2期目の試合で離した（${how}。${names.join(' → ')}）`;
    expect.soft(!!end.timeout, `${where}：止まらない`).toBe(false);
    // 離した期の寄り道は今のまま（node の道の、2期目の試合のあとから次の期の練習まで）
    const cut = p.screens.indexOf('practice', p.screens.indexOf('fight', p.screens.indexOf('fight') + 1));
    expect.soft(names, `${where}：描いた画面の並び`).toEqual(p.screens.slice(0, cut + 1));
    expect.soft({ screen: end.screen, step: end.step, term: end.term, spins: end.spins, auto: end.auto, holding: end.holding }, `${where}：次の期の練習の「スピン」の前で止まる`).toEqual({
      screen: 'practice', step: 'ready', term: HOLD.amateur.term + 2, spins: 2, auto: false, holding: false,
    });
    // 離した期の試合は、待ち時間のあいだ出たまま（離したときの click で「次へ」を押したことにならない）
    const fights = log.shown.map((s, i) => ({ ...s, i })).filter((s) => s.name === 'fight');
    const second = fights[1];
    const next = second ? log.shown[second.i + 1] : null;
    if (second && next) expect.soft(next.at - second.at >= waits.fight - 50, `${where}：2期目の試合が ${Math.round(next.at - second.at)}ms で進んだ（押しっぱなしの待ち時間 ${waits.fight}ms より短い）`).toBe(true);
    // 指を離していなければ離す。離したあとも、待っても回らない
    if (!released) await browser.mouse.up();
    await pause(waits.practice + STILL_MS);
    const still = await read(browser);
    expect.soft({ spins: still.spins, screen: still.screen, step: still.step, same: still.html === end.html }, `${where}：指を離したあと待つと動いた`).toEqual({ spins: 2, screen: 'practice', step: 'ready', same: true });
    expect.soft([...still.problems, ...net], `${where}：例外・console.error・外部への通信`).toEqual([]);
  });
}

// 1回押して離すのは1期（二重に回らない。押したあとの click が止まったリールを押したことにならない）。押し方ごとに
const ONCE = {
  tap: (browser) => browser.locator('#app [data-primary][data-action="spin"]').tap(),
  click: (browser) => browser.locator('#app [data-primary][data-action="spin"]').click(),
  mouse: async (browser) => {
    await pressSpin(browser);
    await browser.mouse.up();
  },
  enter: async (browser) => {
    await browser.locator('#app [data-primary][data-action="spin"]').focus();
    await browser.keyboard.press('Enter');
  },
  space: async (browser) => {
    await browser.locator('#app [data-primary][data-action="spin"]').focus();
    await browser.keyboard.press('Space');
  },
  // ページの中の click()（isTrusted が偽。pointerdown がないので click で回る。飲まれない）
  script: (browser) => browser.evaluate(() => document.querySelector('#app [data-primary][data-action="spin"]').click()),
};

test('hold tap once', { timeout: 240_000 }, async ({ app, browser }) => {
  const net = await guard(browser);
  const p = plan('amateur');
  expect(p.ok, p.why).toBe(true);
  for (const how of Object.keys(ONCE)) {
    await openAt(app, browser, 'amateur', 1);
    const waits = await browser.evaluate(() => ({ practice: globalThis.Dopa.ui.timing.wait('practice'), fight: globalThis.Dopa.ui.timing.wait('fight') }));
    await ONCE[how](browser);
    const end = await untilStill(browser, 20_000);
    const log = await logOf(browser);
    const names = log.shown.map((s) => s.name);
    const where = `「スピン」を1回（${how}）。描いた画面 ${names.join(' → ')}`;
    expect.soft(!!end.timeout, `${where}：止まらない`).toBe(false);
    expect.soft(names, `${where}：描いた画面の並び（1期だけ）`).toEqual(p.screens.slice(0, p.screens.indexOf('practice') + 1));
    expect.soft({ screen: end.screen, step: end.step, term: end.term, spins: end.spins, holding: end.holding }, `${where}：次の期の練習の「スピン」の前で止まる`).toEqual({
      screen: 'practice', step: 'ready', term: HOLD.amateur.term + 1, spins: 1, holding: false,
    });
    // 止まったリールは待ち時間 practice のあいだ出たまま（押したあとの click で先へ進まない）
    const s = log.shown.findIndex((x) => x.name === 'practice:stopped');
    if (s >= 0 && log.shown[s + 1]) {
      const stay = log.shown[s + 1].at - log.shown[s].at;
      expect.soft(stay >= waits.practice - 50, `${where}：止まったリールが ${Math.round(stay)}ms で進んだ（待ち時間 practice ${waits.practice}ms より短い）`).toBe(true);
    }
    await pause(waits.practice + STILL_MS);
    const still = await read(browser);
    expect.soft({ spins: still.spins, same: still.html === end.html }, `${where}：止まったあと待つと動いた`).toEqual({ spins: 1, same: true });
    expect.soft([...still.problems], `${where}：例外・console.error`).toEqual([]);
  }
  expect.soft(net).toEqual([]);
});

// ---- T-513 の11・T-514 の9（M5 の回14）：予告・まとめ・ピンチを出しても1期＝1タップ ----
// スピンの前の練習の画面に、大一番の予告（[data-next-fight][data-big]）・前の期のまとめ（[data-recap]）・ピンチ（[data-pinch]）が
// 出ている期から「スピン」を1回だけ押す（tap）。押す回数は増えない：spin は1回、本物の押しは1回、描く画面の並びは node のエンジンの道の
// 1期ぶん（止まったリール → 試合 →〔序列の発表〕→ 次の期の練習の「スピン」の前。王座に挑む試合は試合で止まる）、止まったリールと試合の
// 出ていた長さは今までどおりの待ち時間（動きを減らす設定なので演出は 0。止まったリールは practice、試合は fight）。押しっぱなしの道は
// hold run outlook（ピンチとまとめ）・hold half fight bigfight（王座に挑まない大一番）・hold half fight belt（王座に挑む大一番）が見る。
// 期ごとに、予告・まとめ・ピンチが出るはずかは node のエンジンの view（nextFight.big・recap・danger.level）から決め、画面の目印と合うかも見る
// （まとめは小さい画面では省かれることがある〔data-omit の recap〕。高さ 700 以上では出ているはず）
const OUTLOOK_KEYS = ['outlook', 'bigfight', 'belt'];
test('hold outlook one tap', { timeout: 240_000 }, async ({ app, browser }) => {
  const net = await guard(browser);
  const seen = { big: 0, recap: 0, pinch: 0 };
  for (const key of OUTLOOK_KEYS) {
    const p = plan(key);
    expect(p.ok, p.why).toBe(true);
    const h = HOLD[key];
    const v = E.view(termState(E, h.seed, h.term).state);
    const want = { big: !!(v.nextFight && v.nextFight.big), recap: !!v.recap, pinch: !!(v.danger && v.danger.level === 'pinch') };
    await openAt(app, browser, key, 1);
    const marks = await browser.evaluate(() => {
      const app = document.getElementById('app');
      const vis = (n) => { if (!n) return false; const r = n.getBoundingClientRect(); const cs = getComputedStyle(n); return r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden'; };
      const pr = app.querySelector('.pr[data-step]');
      return {
        step: pr ? pr.getAttribute('data-step') : null,
        big: vis(app.querySelector('[data-next-fight][data-big]')),
        recap: vis(app.querySelector('[data-recap]')),
        pinch: !!app.querySelector('[data-pinch]'),
        omit: (pr && pr.getAttribute('data-omit')) || '',
        tall: innerHeight >= 700,
        waits: { practice: globalThis.Dopa.ui.timing.wait('practice'), fight: globalThis.Dopa.ui.timing.wait('fight'), reels: globalThis.Dopa.ui.timing.wait('reels'), round: globalThis.Dopa.ui.timing.wait('round') },
      };
    });
    const where0 = `シード ${h.seed} の期 ${h.term} の練習（view：大一番 ${want.big}・まとめ ${want.recap}・ピンチ ${want.pinch}）`;
    const recapOk = marks.recap === want.recap || (want.recap && !marks.recap && !marks.tall && marks.omit.split(' ').includes('recap'));
    expect.soft({ step: marks.step, big: marks.big, pinch: marks.pinch, recap: recapOk }, `${where0}：画面の目印（省いたもの ${marks.omit || 'なし'}）`).toEqual({ step: 'ready', big: want.big, pinch: want.pinch, recap: true });
    for (const k of Object.keys(seen)) if (want[k] && (k !== 'recap' || marks.recap)) seen[k] += 1;
    // 「スピン」を1回だけ押す
    await browser.locator('#app [data-primary][data-action="spin"]').tap();
    const end = await untilStill(browser, 30_000);
    const log = await logOf(browser);
    const names = log.shown.map((x) => x.name);
    const where = `${where0}から「スピン」を1回（${names.join(' → ')}）`;
    const cut = p.screens.indexOf('practice');
    const one = cut >= 0 ? p.screens.slice(0, cut + 1) : p.screens; // 1期ぶん（王座に挑む試合は試合で止まる）
    const stopAt = cut >= 0 ? { screen: 'practice', step: 'ready', term: h.term + 1 } : { screen: screenOf(p.stop), step: null, term: p.term };
    expect.soft(!!end.timeout, `${where}：止まらない`).toBe(false);
    expect.soft(names, `${where}：描いた画面の並び（node の道の1期ぶん）`).toEqual(one);
    expect.soft({ screen: end.screen, step: end.step, term: end.term, spins: end.spins, downs: end.downs, holding: end.holding }, `${where}：止まった所・spin の数・本物の押しの数`).toEqual({ ...stopAt, spins: 1, downs: 1, holding: false });
    expect.soft(log.acts.filter((a) => a.type === 'spin').length, `${where}：spin の操作の数`).toBe(1);
    // 待ち時間は今までどおり（動きを減らす設定：演出 reels・round は 0）
    expect.soft({ reels: marks.waits.reels, round: marks.waits.round }, `${where}：動きを減らす設定の演出の長さ`).toEqual({ reels: 0, round: 0 });
    const bad = [];
    log.shown.forEach((x, i) => {
      const next = log.shown[i + 1];
      if (!next) return;
      const stay = next.at - x.at;
      const w = x.name === 'practice:stopped' ? marks.waits.practice : x.name === 'fight' ? marks.waits.fight : null;
      if (w !== null && (stay < w - 50 || stay > w + LATE_MS)) bad.push(`${x.name}（期 ${x.term}）が ${Math.round(stay)}ms 出ていた（${w}ms から +${LATE_MS}ms のはず）`);
    });
    expect.soft(bad, `${where}：止まったリールと試合の出ていた長さ`).toEqual([]);
    await pause(STILL_MS);
    const still = await read(browser);
    expect.soft({ spins: still.spins, same: still.html === end.html }, `${where}：止まったあと待つと動いた`).toEqual({ spins: 1, same: true });
    expect.soft([...still.problems], `${where}：例外・console.error`).toEqual([]);
  }
  // 確かめになっているか：大一番の予告・まとめ・ピンチのどれも、出ている期から1回押した。まとめは高さ 600 未満では1行で、
  // 入らなければ出さない決まり（T-513 の5）なので、低い画面（幅320×568）では出ていなくてよい（そのときも省いたことを上で見ている）
  const low = await browser.evaluate(() => innerHeight < 600);
  expect.soft({ big: seen.big > 0, recap: seen.recap > 0 || low, pinch: seen.pinch > 0 }, `予告・まとめ・ピンチが出ている期から押したか（${JSON.stringify(seen)}）`).toEqual({ big: true, recap: true, pinch: true });
  expect.soft(net).toEqual([]);
});

// ?screen= の見本（K3）：押しっぱなしでも spin は1回。holding() は一度も真にならない
test('hold preset', async ({ app, browser }) => {
  const net = await guard(browser);
  await app.open(`${PAGE}?screen=practice`);
  await waitReady(browser);
  await instrument(browser);
  await setScale(browser, 1);
  await pressSpin(browser);
  const sampled = [];
  for (let i = 0; i < 20; i += 1) {
    sampled.push(await browser.evaluate(() => globalThis.Dopa.ui.game.holding()));
    await pause(150);
  }
  const end = await untilStill(browser, 20_000);
  await pause(STILL_MS);
  const held = await read(browser);
  await browser.mouse.up();
  await pause(STILL_MS);
  const up = await read(browser);
  const log = await logOf(browser);
  const where = `?screen=practice で「スピン」を押したまま（${log.shown.map((s) => s.name).join(' → ')}）`;
  expect.soft(!!end.timeout, `${where}：止まらない`).toBe(false);
  expect.soft({ spins: held.spins, downs: held.downs, holding: sampled.filter(Boolean).length, actsHolding: log.acts.filter((a) => a.holding).length }, `${where}：spin は1回、押しっぱなしにならない`).toEqual({ spins: 1, downs: 1, holding: 0, actsHolding: 0 });
  expect.soft({ spins: up.spins, same: up.html === held.html }, `${where}：指を離したあと`).toEqual({ spins: 1, same: true });
  expect.soft([...up.problems, ...net]).toEqual([]);
});

// ---- (4) 押しているあいだの待ち時間が半分（序列の発表は半分にしない） ----

// 1回押して離した期（期 term）と、押しっぱなしの期（期 term+1 から止まるまで）の、画面ごとの出ていた長さを測る
// D-107・D-108・D-114・D-117（gymrank は入れない）。stakes は T-514（D-140 (6)。M5 の回14）。card・skill は M6 の T-610（同じ試合の道の演出なので半分。
// src/ui/timing.js の HOLD_SCENES）
const HALF_SCENES = ['practice', 'fight', 'reels', 'zone', 'round', 'ko', 'belt', 'defended', 'stakes', 'card', 'skill'];

for (const mode of ['reduced', 'motion']) {
  test(`hold half ${mode}`, { timeout: 240_000 }, async ({ app, browser }) => {
    const net = await guard(browser);
    if (mode === 'motion') await browser.emulateMedia({ reducedMotion: 'no-preference' });
    const p = plan('amateur');
    expect(p.ok, p.why).toBe(true);
    const scale = mode === 'reduced' ? 2 : 1;
    await openAt(app, browser, 'amateur', scale);
    const t = await browser.evaluate((names) => {
      const T = globalThis.Dopa.ui.timing;
      const w = (n, hold) => T.wait(n, { hold });
      return {
        reduced: T.reduced(),
        rate: T.HOLD_RATE,
        names: T.holdNames(),
        table: Object.fromEntries([...names, 'gymrank', 'announce'].map((n) => [n, { normal: w(n, false), hold: w(n, true) }])),
      };
    }, HALF_SCENES);
    expect.soft({ reduced: t.reduced, rate: t.rate, names: t.names }, '動きの設定・HOLD_RATE・holdNames()').toEqual({ reduced: mode === 'reduced', rate: 0.5, names: HALF_SCENES });
    for (const n of HALF_SCENES) expect.soft(t.table[n].hold, `wait('${n}', { hold: true }) は wait('${n}') の半分`).toBe(t.table[n].normal * 0.5);
    expect.soft(t.table.gymrank.hold, "wait('gymrank', { hold: true }) は半分にしない（D-117）").toBe(t.table.gymrank.normal);
    expect.soft(t.table.announce.hold, "wait('announce', { hold: true }) は半分にしない（D-119）").toBe(t.table.announce.normal);

    // 期 term：1回押して離す（mouse の down と up）
    await pressSpin(browser);
    await browser.mouse.up();
    const one = await untilStill(browser, 60_000);
    expect.soft({ screen: one.screen, step: one.step, term: one.term }, '1回押して離した期のあと').toEqual({ screen: 'practice', step: 'ready', term: HOLD.amateur.term + 1 });
    const mark = (await logOf(browser)).shown.length;
    // 期 term+1 から：押しっぱなし（止まるまで）
    await pressSpin(browser);
    const end = await untilStill(browser, 120_000);
    await browser.mouse.up();
    const log = await logOf(browser);
    expect.soft({ screen: end.screen, term: end.term }, '押しっぱなしで止まった所').toEqual({ screen: p.stop, term: p.term });

    // 画面ごとの出ていた長さ（次の画面を描くまで）と、待つはずの長さ（演出の長さ＋待ち時間。hold なら半分の値）。
    // 止まったリールは、押しっぱなしを始めた期（mark のあと最初の practice:stopped。pointerdown で回した期）は元の長さ、
    // そのあとの期（続けて回した期）は半分（D-118）。試合と序列の発表は、押しっぱなしの期なら描く時点で押したまま
    const start = log.shown.findIndex((s, i) => i >= mark && s.name === 'practice:stopped');
    const kindOf = (s, i) => {
      if (i < mark) return 'one';
      if (s.name !== 'practice:stopped') return 'hold';
      return i === start ? 'start' : 'auto';
    };
    const LABEL = { one: '1回押して離した期', start: '押し始めの期', auto: '続けて回した期', hold: '押しっぱなし' };
    const expectOf = (s, hold) => {
      const w = (n) => t.table[n][hold ? 'hold' : 'normal'];
      if (s.name === 'practice:stopped') return w('reels') + (s.zone ? w('zone') : 0) + w('practice');
      if (s.name === 'fight') return w('fight'); // アマの大会は演出がない（T-402）
      // 序列の発表は、札の演出 announce（T-408）のあとに待ち時間 gymrank を数える（D-119。どちらも押しっぱなしで半分にしない。
      // 動きを減らす設定では announce は 0）。この道の序列の発表は、どれも chooseGym・昇格の操作のイベントに rankAnnounced がある
      if (s.name === 'gymrank') return w('announce') + w('gymrank');
      return null;
    };
    const rows = [];
    for (let i = 0; i + 1 < log.shown.length; i += 1) {
      const s = log.shown[i];
      const kind = kindOf(s, i);
      const hold = kind === 'hold' || kind === 'auto';
      const want = expectOf(s, hold);
      if (want === null) continue;
      rows.push({ name: s.name, term: s.term, kind, holding: s.holding, auto: s.auto, stay: Math.round(log.shown[i + 1].at - s.at), want });
    }
    const where = `${mode === 'reduced' ? '動きを減らす設定・倍率2' : '演出が動く設定・倍率1'}（${rows.map((r) => `${LABEL[r.kind]} ${r.name}@${r.term} ${r.stay}ms/${r.want}ms`).join('、')}）`;
    const bad = rows.filter((r) => r.stay < r.want - 50 || r.stay > r.want + LATE_MS);
    expect.soft(bad.map((r) => `${LABEL[r.kind]}の ${r.name}（期 ${r.term}）が ${r.stay}ms（${r.want}ms から +${LATE_MS}ms のはず）`), where).toEqual([]);
    // ゲームの印 draft.auto が、記録の並びと合う（続けて回した期の止まったリールだけが auto）
    const stopped = rows.filter((r) => r.name === 'practice:stopped');
    expect.soft(stopped.filter((r) => r.auto !== (r.kind === 'auto')).map((r) => `${LABEL[r.kind]}の止まったリール（期 ${r.term}）の draft.auto が ${r.auto}`), `${where}：draft.auto`).toEqual([]);
    // 確かめになっているか：1回の期に止まったリールと試合がある。押し始めの期の止まったリールは押したまま（holding() が真）で描いた。
    // 続けて回した期の止まったリールがある。押しっぱなしの期に試合と序列の発表がある
    const has = (kind, name) => rows.some((r) => r.kind === kind && r.name === name);
    expect.soft({
      oneStopped: has('one', 'practice:stopped'), oneFight: has('one', 'fight'),
      startStopped: stopped.filter((r) => r.kind === 'start' && r.holding).length, autoStopped: has('auto', 'practice:stopped'),
      holdFight: has('hold', 'fight'), holdGymrank: has('hold', 'gymrank'),
    }, `${where}：測った画面`).toEqual({
      oneStopped: true, oneFight: true, startStopped: 1, autoStopped: true, holdFight: true, holdGymrank: true,
    });
    expect.soft([...end.problems, ...net]).toEqual([]);
  });
}

// ---- (4) 試合の演出の長さも、押しっぱなしのあいだは半分（round・ko・belt・defended。D-108・D-114） ----
// hold half reduced・motion はアマの大会（演出がない）なので、試合の演出の長さはここで測る（e2e の引き継ぎの回で足した）。
// 演出が動く設定・倍率1。期 term の「スピン」から押しっぱなしにして、描いた試合ごとに、演出の長さ（描いてから data-fx-live が
// 外れるまで）と、出ていた長さ（次の画面を描くまで。止まる試合を除く）を測る。待つはずの長さは node のエンジンの道から作る：
// 行の数 × round ＋ KO勝ち（config.fight.results の ko が真で outcome が win。E34）なら ko ＋ 王座戦の勝利（titleWon）なら belt・
// 防衛の成功（titleDefended）なら defended。どれも wait(name, { hold: true }) の値。出ていた長さは、それに wait('fight', { hold: true })
const KO_WIN = new Set(CONFIG.fight.results.filter((r) => r.ko === true && r.outcome === 'win').map((r) => r.key));

// 押しっぱなしの道で描く試合（node のエンジンで、holdFrom と同じ歩き方）
function fightsOf(key) {
  const h = HOLD[key];
  let st = termState(E, h.seed, h.term).state;
  const out = [];
  for (let i = 0; i < h.spins; i += 1) {
    const r = E.apply(st, E.actions(st).find((a) => a.type === 'spin'));
    st = r.state;
    const started = r.events.find((e) => e.type === 'fightStarted');
    if (started) {
      const res = r.events.find((e) => e.type === 'fightResult');
      out.push({
        term: E.view(st).boxer.term,
        kind: started.kind,
        rows: r.events.filter((e) => e.type === 'fightRound').length,
        ko: !!res && KO_WIN.has(res.result),
        belt: r.events.some((e) => e.type === 'titleWon'),
        defended: r.events.some((e) => e.type === 'titleDefended'),
        big: !!started.big, // T-514：大一番（予告の段 stakes がある）
        // M6 の T-610：大一番でないプロの試合は段 card（対戦カード）から。自分の必殺技が出た行の数だけ段 skill（カットイン）
        card: !started.big && !!started.opponent && !!started.card,
        skills: r.events.filter((e) => e.type === 'fightRound' && (e.happenings || []).some((h) => h.key === 'skill' && h.side === 'own')).length,
        title: (CONFIG.career.titles || []).some((t) => t.fight === started.kind),
      });
      out[out.length - 1].bigAuto = out[out.length - 1].big && !out[out.length - 1].title; // 王座に挑まない大一番（自動で進む）
    }
    if (st.phase === 'rankAnnounce') st = E.apply(st, E.actions(st).find((a) => a.type === 'next')).state;
  }
  return out;
}

for (const key of ['pro', 'defense', 'belt', 'bigfight']) {
  test(`hold half fight ${key}`, { timeout: 240_000 }, async ({ app, browser }) => {
    const net = await guard(browser);
    await browser.emulateMedia({ reducedMotion: 'no-preference' });
    const p = plan(key);
    expect(p.ok, p.why).toBe(true);
    const fights = fightsOf(key);
    await openAt(app, browser, key, 1);
    const w = await browser.evaluate(() => {
      const T = globalThis.Dopa.ui.timing;
      return Object.fromEntries(['round', 'ko', 'belt', 'defended', 'fight', 'stakes', 'card', 'skill'].map((n) => [n, { normal: T.wait(n), hold: T.wait(n, { hold: true }) }]));
    });
    for (const n of ['round', 'ko', 'belt', 'defended', 'fight', 'stakes', 'card', 'skill']) {
      expect.soft(w[n].hold > 0 && w[n].hold === w[n].normal * 0.5, `演出が動く設定で wait('${n}', { hold: true }) ${w[n].hold}ms が wait('${n}') ${w[n].normal}ms の半分`).toBe(true);
    }
    await pressSpin(browser);
    const end = await untilStill(browser);
    // 止まる試合（王座に挑む試合）は、演出の途中でも行の出る間隔のあいだ #app が変わらず「止まった」と読めるので、演出が終わるまで待つ
    await until(browser, () => window.__hold.shown.every((s) => !s.fx || s.fxEnd !== null), 15_000);
    await browser.mouse.up();
    const log = await logOf(browser);
    const names = log.shown.map((s) => s.name);
    const where = `シード ${HOLD[key].seed} の期 ${HOLD[key].term} から押しっぱなし（演出が動く設定。${names.join(' → ')}）`;
    expect.soft(!!end.timeout, `${where}：止まらない`).toBe(false);
    expect.soft(names, `${where}：描いた画面の並び`).toEqual(p.screens);
    const shown = log.shown.map((s, i) => ({ ...s, i })).filter((s) => s.name === 'fight');
    expect.soft(shown.length, `${where}：描いた試合の数`).toBe(fights.length);
    const rows = [];
    const bad = [];
    fights.forEach((f, k) => {
      const s = shown[k];
      if (!s) return;
      // T-514：大一番は段 rounds の前に予告の段 stakes（押しっぱなしでは半分。D-140 (6)）
      // M6 の T-610：大一番でない試合は段 card（押しっぱなしでは半分）、技の出た行ごとに段 skill（半分）
      const fxWant = (f.big ? w.stakes.hold : 0) + (f.card ? w.card.hold : 0) + f.rows * w.round.hold + f.skills * w.skill.hold + (f.ko ? w.ko.hold : 0) + (f.belt ? w.belt.hold : 0) + (f.defended ? w.defended.hold : 0);
      const fxMs = s.fxEnd === null ? null : Math.round(s.fxEnd - s.at);
      const next = log.shown[s.i + 1];
      const stay = next ? Math.round(next.at - s.at) : null;
      const stayWant = fxWant + w.fight.hold;
      rows.push(`期 ${f.term} ${f.kind}${f.big ? '・大一番' : ''}${f.card ? '・対戦カード' : ''}${f.skills ? `・技の行${f.skills}` : ''}${f.ko ? '・KO勝ち' : ''}${f.belt ? '・belt' : ''}${f.defended ? '・defended' : ''} ${f.rows}行：演出 ${fxMs}ms/${fxWant}ms、出ていた ${stay ?? '—'}ms/${s.stop ? '止まる' : stayWant}ms`);
      // 止まるのは王座に挑む試合だけ（D-140 (6)。昇格のかかった大一番は自動で進む）
      if (s.stop !== f.title) bad.push(`期 ${f.term} の試合（${f.kind}${f.big ? '・大一番' : ''}）の data-stop が ${s.stop}（${f.title} のはず）`);
      if (!s.holding) bad.push(`期 ${f.term} の試合を、押しっぱなしでないときに描いた`);
      if (!s.fx) bad.push(`期 ${f.term} の試合に演出がない（data-fx-live）`);
      if (fxMs === null || fxMs < fxWant - 50 || fxMs > fxWant + LATE_MS) bad.push(`期 ${f.term} の試合の演出が ${fxMs}ms（${fxWant}ms から +${LATE_MS}ms のはず）`);
      if (s.stop) {
        if (next) bad.push(`期 ${f.term} の王座に挑む試合のあとに ${next.name} を描いた`);
      } else if (stay === null || stay < stayWant - 50 || stay > stayWant + LATE_MS) {
        bad.push(`期 ${f.term} の試合が ${stay}ms 出ていた（${stayWant}ms から +${LATE_MS}ms のはず）`);
      }
    });
    expect.soft(bad, `${where}（${rows.join('、')}）`).toEqual([]);
    // 確かめになっているか：測った試合に、行・KO勝ちの光・ベルト・防衛の演出のどれがあるか
    // M6 の T-610：pro・defense の道には段 card の試合がある（ふつうのプロの試合）
    const has = { pro: { ko: true, card: true }, defense: { ko: true, defended: true, card: true }, belt: { belt: true, big: true }, bigfight: { bigAuto: true } }[key];
    for (const [k, v] of Object.entries(has)) expect.soft(fights.some((f) => f[k]) === v, `${where}：道に ${k} の試合がない（表 HOLD.${key} を選び直す）`).toBe(true);
    expect.soft([...end.problems, ...net]).toEqual([]);
  });
}
