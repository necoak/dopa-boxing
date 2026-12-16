// 知らせの演出（1）の【動き】のテスト（M4 の T-408 の F9。T-408 の検証の回で書いた。持ち主：e2e）
// 場面 draw・genius（選手作成の抽選の結果 created）、announce（序列の発表 gymrank）、inherit（節目のまとめ milestone の継承の瞬間）。
// docs/backlog.md M4 の F1〜F9 と T-408 の完了条件1〜4、D-100 (1)・D-119。ふだんの撮影（screens.e2e.mjs）は動きを減らす設定のまま。
// ここでは browser.emulateMedia({ reducedMotion: 'no-preference' }) で演出が動く設定にして、進行が描いた画面の演出を確かめる。
// 基準画像は撮らない（演出の途中の見た目は、draft.fx の見本 created:drawing・created:genius-gold・gymrank:announce・milestone:inherit の
// 基準画像を screens.e2e.mjs が見る。見本が動かないことは fx.e2e.mjs の fx presets が見る）。
// 「進行が描いた画面」は、本物の道（?seed=1 のタイトルから主ボタンだけで歩き、選手作成の「決定」・ジム選択で進む）と、見本の data を
// ページの中から Dopa.ui.game.proceed(data) に渡して描いたもの（fx.e2e.mjs の fx fight results と同じやり方。見本の data のイベントに
// boxerCreated・rankAnnounced・perkInherited がある）。
//
// (1) fx notice timing：wait('draw')・wait('genius')・wait('announce')・wait('inherit') が、演出が動く設定で table() の normal
//     （1800・1600・900・2400）、動きを減らす設定で table() の reduced（0）で、reduced < normal。announce は押しっぱなしでも半分にしない
//     （holdNames() に入らず、wait('announce', { hold: true }) が wait('announce') と同じ。D-119）
// (1) fx created draw：本物の道（シード1の選手作成の「決定」）。created を描いた最初から入れ物に data-fx="draw" と data-fx-live（style に
//     --fx-draw-item・--fx-genius）で、出た項目（[data-draw-item] で data-fx-pending のないもの）が 0 から項目の数まで1つずつ増える。
//     出る順は身長・リーチ・適性階級・7能力（config.abilityKeys の順）・総合・特殊能力で、出た項目はいつも前から詰まっている。
//     いちばん新しい項目にだけ data-fx-new。項目の場所（offset の位置と大きさ）は、演出のあいだずっと演出が終わったあとと同じ（ずれない）。
//     天才型でない選手なので、段 genius と金色の重ねは一度も出ない。演出の長さは wait('draw') ほどで、項目は wait('draw')÷(項目の数＋1) の
//     間隔で出る。終わると data-fx が外れ、演出の目印が残らず、#app が同じ data を setScale(0) で描いたものと同じ。止まる画面なので
//     data-auto はなく、待っても移らない。音は draw が項目の数だけと drawDone が1つ（ほかは鳴らない）
// (1) fx created genius：created:genius の data を進行で描く。段は draw → genius。段 draw のあいだ天才型の札は data-fx-pending で、
//     金色の重ねはない。段 genius では全部の項目と札が出て、名前の枠（札の入った枠）に金色の重ね（data-fx-scene="genius"）が1つ。
//     段 genius は wait('draw') ほどで始まり、wait('draw')＋wait('genius') ほどで終わる。終わった #app は setScale(0) で描いたものと同じ。
//     音は draw が項目の数だけと genius が1つ（drawDone は鳴らない）
// (2) fx created tap：止まる画面。段 draw の途中で「次へ」を押すと、演出を終えた見た目（setScale(0) で描いた #app と同じ）にして
//     data-fx を外すだけで画面は移らず、残りの長さを過ぎても動かない。締めくくりの音（drawDone）は1回だけ。次の1回で weight へ
//     （状態は next を1回かけたものと同じ）。created:genius の段 genius の途中で押したときも同じで、genius の音は1回だけ。
//     段 draw の途中でページの中で続けて2回 click すると、1回目は画面が移らず、2回目で weight へ
// (4)・F4 fx created back：本物の道で、weight の「戻る」で created に戻ったときは、演出が動く設定・倍率1でも data-fx が一度も立たず、
//     音も鳴らず、#app は演出が終わったあとの created と同じ
// (1) fx gymrank announce：gymrank・gymrank:buried の data を進行で描く、と本物の道（シード1のジム選択）。描いた最初から data-fx="announce"・
//     data-fx-live（style に --fx-announce）・data-auto で、効き方の表と決まりの1文が data-fx-pending、札に光（data-fx-scene="announce"）。
//     ほかの要素の場所は演出が終わったあとと同じ。wait('announce') ほどで data-fx が外れ、目印が残らず、#app が setScale(0) で描いたもの
//     と同じ。待ち時間 gymrank は演出が終わってから数え、そのあと practice へ1回だけ進む（D-119）。音は announce が1つ
// (2) fx gymrank tap：タップなしで進む画面。段 announce の途中で「次へ」を押すと、すぐ practice へ1回だけ進み（状態は next を1回かけたもの）、
//     演出と待ち時間を過ぎても、もう進まない。ページの中で続けて2回 click しても1回だけ
// (1) fx milestone inherit：milestone:many の data（先輩2人から1つずつ受け継いだ）を進行で描く。描いた最初から data-fx="inherit"・
//     data-fx-live（style に --fx-inherit）で、継承の重ね（data-fx-scene="inherit"）が1つ、data-inherit-count と行の数が view.current.inherited
//     の数、各行の先輩の名前（data-inherit-name）・特殊能力（data-inherit-perk と config.perks の名前）・顔（data-face の SVG）が
//     view.current.inherited と同じ順。重ねの下の要素の場所は終わったあとと同じ。wait('inherit') ほどで終わり、#app は setScale(0) で
//     描いたものと同じ。止まる画面なので data-auto はなく、待っても移らない。音は inherit が1つ。
//     受け継いでいない節目（milestone の既定の data）は、進行で描いても data-fx が立たない
// (2) fx milestone tap：止まる画面。段 inherit の途中で「次へ」を押すと、演出を終えた見た目（setScale(0) と同じ）にして重ねを外すだけで
//     画面は移らず、残りを過ぎても動かない。inherit の音は1回だけ。次の1回で次の画面へ（状態は next を1回かけたもの）。
//     ページの中で続けて2回 click すると、1回目は移らず、2回目で進む
// (3) fx notice off：動きを減らす設定（倍率1）と setScale(0)（演出が動く設定）で、created・created:genius・gymrank・milestone:many の data を
//     進行で描いても data-fx も演出の目印も一度も立たず、どちらも同じ #app。締めくくりの音（drawDone・genius・announce・inherit）は1つずつ
import { test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { PAGE, guard, waitReady } from './support.mjs';

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const LATE_MS = 1_500; // 演出の長さ・待ち時間の遅れの許し（タイマーの遅れ。テンポは device-check）。fx.e2e.mjs と同じ
const SCENES = ['draw', 'genius', 'announce', 'inherit'];
const NORMAL = { draw: 1800, genius: 1600, announce: 900, inherit: 2400 }; // dev-ui の報告の値（table() とも比べる）
const MARKS = '[data-fx], [data-fx-live], [data-fx-pending], [data-fx-new], [data-fx-scene]';

const motion = (browser) => browser.emulateMedia({ reducedMotion: 'no-preference' });
const problems = (browser) => browser.evaluate(() => window.__dopaProblems || ['記録がない（guard を呼んでいない）']);

async function open(app, browser, query) {
  await app.open(`${PAGE}?${query}`);
  await waitReady(browser);
}

// 見本の data を控える（proceed で何度でも同じ data から描き直す。gymrank は描くと自動で進むので、いまの data は変わる）
const keepBase = (browser) => browser.evaluate(() => {
  window.__base = globalThis.Dopa.ui.game.current();
  return true;
});

// 控えた data を倍率 scale で進行で描き、描いた直後（同じ処理の中。gymrank の自動で進むタイマーより前）の #app を返す
const proceedBase = (browser, scale) => browser.evaluate((k) => {
  const D = globalThis.Dopa;
  D.ui.timing.setScale(k);
  D.ui.game.proceed(window.__base);
  return document.getElementById('app').outerHTML;
}, scale);

// 主ボタンだけを押して、画面 want に着いたら止まる（押す前）。待ち時間0（setScale(0)）で、自動で進む所は待つ。fx.e2e.mjs の walkTo と同じ歩き方
const walkToScreen = (browser, want, max = 30) => browser.evaluate(async ({ want, max }) => {
  const D = globalThis.Dopa;
  D.ui.timing.setScale(0);
  const app = document.getElementById('app');
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let last = '';
  let still = 0;
  let taps = 0;
  for (let i = 0; i < max * 40; i++) {
    await sleep(15);
    const html = app.innerHTML;
    if (html !== last) {
      last = html;
      still = 0;
      continue;
    }
    if (++still < 3) continue;
    const screen = app.getAttribute('data-screen');
    if (screen === want) return { ok: true, taps };
    if (app.querySelector('[data-auto]')) continue;
    if (taps >= max) break;
    const b = app.querySelector('[data-primary]');
    if (!b) return { ok: false, why: `主ボタンがない（${screen}）`, taps };
    b.click();
    taps++;
  }
  return { ok: false, why: `主ボタンを ${taps} 回押しても ${want} に着かない`, taps };
}, { want, max });

// #app の移り変わりを、ページの中で時刻つきで全部記録し始める（演出の段は数百ミリ秒で変わるので、外から読むと見落とす）。
// 記録を始めた時の音の記録（Dopa.ui.sound.trace()）の数と、ページに click が届いた時刻（taps）も持つ。
// first が偽なら、始めた時の画面は記録しない（このあと proceed や押す操作で描いたものから）
const record = (browser, { first = false } = {}) => browser.evaluate(({ MARKS, first }) => {
  const D = globalThis.Dopa;
  const app = document.getElementById('app');
  const rec = { log: [], taps: [], sound0: D.ui.sound.trace().length };
  const t0 = performance.now();
  // 要素の置き場所（ページの中の位置と大きさ）。アニメーションの transform に左右されないように offset から足し上げる
  // （演出の段で親に position が付いて offsetParent が変わっても、同じ置き場所なら同じ値。親の枠の太さ clientLeft・clientTop も足す）
  const box = (n) => {
    if (!n) return null;
    let x = n.offsetLeft;
    let y = n.offsetTop;
    for (let q = n.offsetParent; q; q = q.offsetParent) {
      x += q.offsetLeft + q.clientLeft;
      y += q.offsetTop + q.clientTop;
    }
    return [x, y, n.offsetWidth, n.offsetHeight].join(',');
  };
  const note = () => {
    // 時刻は読み始めに取る（下で置き場所を読むと、描き直した直後はレイアウトの計算が走り、WebKit では数十ミリ秒かかることがある。
    // 読み終わりの時刻だと、描いた最初の記録だけが遅れて、演出の長さと項目の間隔が短く見える。T-408 の検証の回の2回目の全部の回しで見た）
    const now = performance.now();
    const screen = app.getAttribute('data-screen');
    const cur = D.ui.game.current();
    const wrap = app.firstElementChild;
    const items = Array.from(app.querySelectorAll('[data-draw-item]'));
    const scene = app.querySelector('[data-fx-scene]');
    const badge = app.querySelector('[data-genius]');
    // 場所を見る要素：created は項目と天才型の札、gymrank・milestone は入れ物の子（重ねを除く）
    const placed = screen === 'created'
      ? items.concat(badge ? [badge] : [])
      : wrap ? Array.from(wrap.children).filter((n) => !n.hasAttribute('data-fx-scene')) : [];
    const s = {
      screen,
      phase: cur && cur.state ? cur.state.phase : null,
      term: cur && cur.view && cur.view.boxer ? cur.view.boxer.term : null,
      fx: Array.from(app.querySelectorAll('[data-fx]')).map((n) => n.getAttribute('data-fx')),
      wrapFx: wrap ? wrap.getAttribute('data-fx') : null,
      live: app.querySelectorAll('[data-fx-live]').length,
      auto: !!app.querySelector('[data-auto]'),
      style: wrap ? wrap.getAttribute('style') : null,
      marks: app.querySelectorAll(MARKS).length,
      // 項目ごとに s（出た）・n（出たいちばん新しい項目）・p（まだ）
      items: items.map((n) => (n.hasAttribute('data-fx-pending') ? 'p' : n.hasAttribute('data-fx-new') ? 'n' : 's')).join(''),
      badgePending: badge ? badge.hasAttribute('data-fx-pending') : null,
      pending: app.querySelectorAll('[data-fx-pending]').length,
      scenes: Array.from(app.querySelectorAll('[data-fx-scene]')).map((n) => n.getAttribute('data-fx-scene')),
      sceneWithBadge: !!(scene && badge && scene.parentElement && scene.parentElement.contains(badge)),
      sceneInBadge: !!(scene && scene.parentElement && scene.parentElement.matches('.gr-badge[data-rank]')),
      inherit: scene && scene.getAttribute('data-fx-scene') === 'inherit' ? {
        count: scene.getAttribute('data-inherit-count'),
        rows: Array.from(scene.querySelectorAll('[data-inherit-row]')).map((r) => ({
          from: (r.querySelector('[data-inherit-name]') || {}).textContent || null,
          perk: (r.querySelector('[data-inherit-perk]') || { getAttribute: () => null }).getAttribute('data-inherit-perk'),
          perkText: (r.querySelector('[data-inherit-perk]') || {}).textContent || null,
          face: !!r.querySelector('[data-face] svg'),
        })),
      } : null,
      boxes: placed.map(box).join('|'),
    };
    const key = JSON.stringify(s);
    const lastOne = rec.log[rec.log.length - 1];
    if (lastOne && lastOne.key === key) return;
    rec.log.push({ ...s, key, at: Math.round(now - t0), html: s.marks === 0 ? app.outerHTML : null });
  };
  window.__ntNote = note;
  if (first) note();
  new MutationObserver(note).observe(app, { attributes: true, childList: true, subtree: true, characterData: true });
  document.addEventListener('click', () => rec.taps.push(Math.round(performance.now() - t0)), true);
  window.__nt = rec;
  return true;
}, { MARKS, first });
const readLog = (browser) => browser.evaluate(() => (window.__nt ? window.__nt.log : []).map((x) => { const { key, ...rest } = x; return rest; }));
const readTaps = (browser) => browser.evaluate(() => (window.__nt ? window.__nt.taps.slice() : []));
const soundsSince = (browser) => browser.evaluate(() => globalThis.Dopa.ui.sound.trace().slice(window.__nt ? window.__nt.sound0 : 0).filter((r) => r.type === 'sound').map((r) => r.name));
async function waitLog(browser, test, timeoutMs) {
  const until = Date.now() + timeoutMs;
  let log = await readLog(browser);
  while (!test(log) && Date.now() < until) {
    await pause(40);
    log = await readLog(browser);
  }
  return log;
}

// いまの data から、見込みを作る（項目の数と並び、天才型、受け継いだもの、長さ）
const peek = (browser) => browser.evaluate(() => {
  const D = globalThis.Dopa;
  const cur = D.ui.game.current();
  const v = cur.view;
  const T = D.ui.timing;
  const perks = D.config.perks;
  const label = (key) => {
    for (const list of [perks.talents, perks.rare, perks.minus]) for (const x of list || []) if (x.key === key) return x.label;
    return null;
  };
  const next = cur.actions.find((a) => a.type === 'next');
  return {
    screen: document.getElementById('app').getAttribute('data-screen'),
    term: v.boxer ? v.boxer.term : null,
    genius: !!(v.boxer && v.boxer.genius),
    // 項目：身長・リーチ・適性階級・7能力・総合・特殊能力（timing.js の draw の説明の順）
    items: cur.state.phase === 'created' ? 3 + v.abilities.length + 1 + v.perks.length : 0,
    abilities: v.abilities ? v.abilities.map((a) => a.key) : null,
    abilityKeys: D.config.abilityKeys.slice(),
    inherited: v.current && v.current.inherited ? v.current.inherited.map((x) => ({ from: x.from, perk: x.perk, perkText: label(x.perk), face: true })) : [],
    wait: { draw: T.wait('draw'), genius: T.wait('genius'), announce: T.wait('announce'), inherit: T.wait('inherit'), gymrank: T.wait('gymrank') },
    afterNext: next ? JSON.stringify(D.engine.apply(cur.state, next).state) : null,
  };
});

// created の項目の並び（DOM の順）が、身長・リーチ・適性階級・7能力（config.abilityKeys の順）・総合・特殊能力か
const itemOrder = (browser) => browser.evaluate(() => Array.from(document.querySelectorAll('#app [data-draw-item]')).map((n) => {
  if (n.matches('[data-ability]')) return `ability:${n.getAttribute('data-ability')}`;
  if (n.matches('[data-total]')) return 'total';
  if (n.matches('[data-perk]')) return 'perk';
  for (const k of ['height', 'reach', 'fit']) if (n.querySelector(`[data-${k}]`)) return k;
  return 'other';
}));

const stagesOf = (rows) => {
  const out = [];
  for (const x of rows) if (x.wrapFx && out[out.length - 1] !== x.wrapFx) out.push(x.wrapFx);
  return out;
};
const near = (ms, want) => ms >= want - 50 && ms <= want + LATE_MS;
const moves = (log) => {
  const out = [];
  for (const x of log) if (out[out.length - 1] !== x.screen) out.push(x.screen);
  return out;
};

// ---- created の抽選の演出（段 draw・genius）を、記録に照らす。p は peek、ref は setScale(0) で描いた #app ----
function checkCreated(log, p, ref, where) {
  const rows = log.filter((x) => x.screen === 'created');
  expect.soft(rows.length > 0, `${where}：created を描いていない`).toBe(true);
  if (!rows.length) return null;
  const first = rows[0];
  const n = p.items;
  const fxStyle = `--fx-draw-item: ${p.wait.draw / (n + 1)}ms; --fx-genius: ${p.genius ? p.wait.genius : 0}ms`;
  expect.soft(stagesOf(rows), `${where}：段の順`).toEqual(p.genius ? ['draw', 'genius'] : ['draw']);
  // 描いた最初から演出の途中（出そろった見た目が一瞬も先に出ない）
  expect.soft({ fx: first.fx, live: first.live, style: first.style, items: first.items, badgePending: first.badgePending, scenes: first.scenes, auto: first.auto }, `${where}：created を描いた最初`).toEqual({
    fx: ['draw'], live: 1, style: fxStyle, items: 'p'.repeat(n), badgePending: p.genius ? true : null, scenes: [], auto: false,
  });
  // 段 draw：出た項目は前から詰まり、いちばん新しい1つにだけ data-fx-new。出た数は 0 から n まで1つずつ
  const drawRows = rows.filter((x) => x.wrapFx === 'draw');
  const counts = [];
  const bad = [];
  for (const x of drawRows) {
    const k = x.items.replace(/p+$/, '').length;
    const want = k === 0 ? 'p'.repeat(n) : 's'.repeat(k - 1) + 'n' + 'p'.repeat(n - k);
    if (x.items !== want) bad.push(`${x.at}ms：項目が ${x.items}（${want} のはず）`);
    if (counts[counts.length - 1] !== k) counts.push(k);
    if (p.genius && x.badgePending !== true) bad.push(`${x.at}ms：段 draw で天才型の札が出ている`);
    if (x.scenes.length) bad.push(`${x.at}ms：段 draw で重ね ${x.scenes.join(',')}`);
    if (x.style !== fxStyle) bad.push(`${x.at}ms：style が ${x.style}`);
  }
  expect.soft(counts, `${where}：段 draw の出た項目の数の移り変わり`).toEqual(Array.from({ length: n + 1 }, (_, i) => i));
  expect.soft(bad, `${where}：段 draw の途中の目印`).toEqual([]);
  // 項目が出る間隔：k 個目が出たのは k×(draw÷(n+1)) ほど
  const beat = p.wait.draw / (n + 1);
  const late = [];
  for (let k = 1; k <= n; k++) {
    const r = drawRows.find((x) => x.items.replace(/p+$/, '').length === k);
    if (r && !near(r.at - first.at, k * beat)) late.push(`${k}個目が ${r.at - first.at}ms（${Math.round(k * beat)}ms から +${LATE_MS}ms 以内のはず）`);
  }
  expect.soft(late, `${where}：項目が出る間隔`).toEqual([]);
  // 段 genius：全部の項目と札が出て、札の入った名前の枠に金色の重ねが1つ
  const gRows = rows.filter((x) => x.wrapFx === 'genius');
  for (const x of gRows) {
    expect.soft({ items: x.items, badgePending: x.badgePending, scenes: x.scenes, withBadge: x.sceneWithBadge, live: x.live }, `${where}：段 genius の途中（${x.at}ms）`).toEqual({
      items: 's'.repeat(n), badgePending: false, scenes: ['genius'], withBadge: true, live: 1,
    });
  }
  if (p.genius && gRows.length) {
    const gAt = gRows[0].at - first.at;
    expect.soft(near(gAt, p.wait.draw), `${where}：段 genius の始まりが ${gAt}ms（${p.wait.draw}ms から +${LATE_MS}ms 以内のはず）`).toBe(true);
  }
  // 終わり：data-fx が外れ、演出の目印が残らない。#app は setScale(0) で描いたものと同じ
  const endIdx = rows.findIndex((x, i) => i > 0 && !x.wrapFx && rows[i - 1].wrapFx);
  const end = endIdx >= 0 ? rows[endIdx] : null;
  expect.soft(!!end, `${where}：data-fx が外れない`).toBe(true);
  if (!end) return null;
  expect.soft({ fx: end.fx, marks: end.marks, live: end.live, style: end.style, auto: end.auto, items: end.items, badgePending: end.badgePending, same: end.html === ref }, `${where}：演出が終わった直後`).toEqual({
    fx: [], marks: 0, live: 0, style: null, auto: false, items: 's'.repeat(n), badgePending: p.genius ? false : null, same: true,
  });
  const fxMs = end.at - first.at;
  const wantMs = p.wait.draw + (p.genius ? p.wait.genius : 0);
  expect.soft(near(fxMs, wantMs), `${where}：演出の長さ ${fxMs}ms（${wantMs}ms から +${LATE_MS}ms 以内のはず）`).toBe(true);
  // 項目の場所は、演出のあいだずっと終わったあとと同じ（出ていない項目の場所は取ってあり、出たときにずれない）
  const moved = rows.filter((x) => x.at <= end.at && x.boxes !== end.boxes).map((x) => `${x.at}ms（${x.wrapFx}）`);
  expect.soft(moved, `${where}：項目の場所が終わったあとと違う記録`).toEqual([]);
  return end;
}

// F9 (1)：演出の場面の長さ。動きを減らす設定（e2e の環境）のほうが小さい（0）。table() の値と同じ。announce は押しっぱなしでも半分にしない（D-119）
test('fx notice timing', async ({ app, browser }) => {
  const net = await guard(browser);
  const read = () => browser.evaluate((names) => {
    const t = globalThis.Dopa.ui.timing;
    const tb = t.table();
    return {
      reduced: t.reduced(),
      wait: Object.fromEntries(names.map((n) => [n, t.wait(n)])),
      hold: Object.fromEntries(names.map((n) => [n, t.wait(n, { hold: true })])),
      table: Object.fromEntries(names.map((n) => [n, tb[n] || null])),
      holdNames: t.holdNames(),
    };
  }, SCENES);
  await open(app, browser, 'screen=created');
  const reduce = await read();
  await motion(browser);
  const full = await read();
  expect.soft(reduce.reduced, 'e2e の環境は動きを減らす設定').toBe(true);
  expect.soft(full.reduced, 'emulateMedia で演出が動く設定').toBe(false);
  for (const n of SCENES) {
    expect.soft(full.table[n], `table().${n}`).toEqual({ normal: NORMAL[n], reduced: 0 });
    expect.soft(full.wait[n], `演出が動く設定の wait('${n}')`).toBe(full.table[n] ? full.table[n].normal : NaN);
    expect.soft(reduce.wait[n], `動きを減らす設定の wait('${n}')`).toBe(full.table[n] ? full.table[n].reduced : NaN);
    expect.soft(reduce.wait[n] < full.wait[n], `wait('${n}')：動きを減らす設定 ${reduce.wait[n]} < 演出が動く設定 ${full.wait[n]}`).toBe(true);
  }
  // D-119：announce は HOLD_SCENES に入れない（押しっぱなしでも半分にしない）。draw・genius・inherit も止まる画面なので入らない
  expect.soft(SCENES.filter((n) => full.holdNames.includes(n)), 'holdNames() に入った T-408 の場面').toEqual([]);
  expect.soft(full.hold.announce, "wait('announce', { hold: true }) は wait('announce') と同じ（D-119）").toBe(full.wait.announce);
  expect.soft([...(await problems(browser)), ...net]).toEqual([]);
});

// F9 (1)・F4・T-408 の完了条件1・4：本物の道（シード1の選手作成の「決定」）の抽選の演出と、「戻る」で戻ったとき
test('fx created draw', async ({ app, browser }) => {
  const net = await guard(browser);
  const probs = [];
  await open(app, browser, 'seed=1');
  const w = await walkToScreen(browser, 'create');
  expect(w.ok, `選手作成の画面に着かない：${w.why}`).toBe(true);
  await motion(browser);
  await browser.evaluate(() => { globalThis.Dopa.ui.timing.setScale(1); return true; });
  await record(browser);
  await browser.locator('#app [data-primary][data-action="decide"]').tap();
  await waitLog(browser, (l) => l.some((x) => x.screen === 'created' && x.wrapFx) && !l[l.length - 1].wrapFx, 15_000);
  await pause(1_000); // 止まる画面：待っても移らない
  const log = await readLog(browser);
  const sounds = await soundsSince(browser);
  // 見込みと、同じ data を setScale(0) で描いた #app
  await keepBase(browser);
  const p = await peek(browser);
  expect.soft({ screen: p.screen, genius: p.genius, items: p.items }, 'シード1の選手（天才型でない）').toEqual({ screen: 'created', genius: false, items: p.items });
  expect.soft(p.abilities, 'view.abilities の順は config.abilityKeys').toEqual(p.abilityKeys);
  const order = await itemOrder(browser);
  expect.soft(order, '項目の並び（身長・リーチ・適性階級・7能力・総合・特殊能力）').toEqual(['height', 'reach', 'fit', ...p.abilityKeys.map((k) => `ability:${k}`), 'total', ...Array(p.items - 11).fill('perk')]);
  const ref = await proceedBase(browser, 0);
  const end = checkCreated(log, p, ref, '本物の道の created（シード1）');
  if (end) {
    const after = log.filter((x) => x.at > end.at);
    expect.soft(after.map((x) => `${x.screen}:${x.wrapFx}`), '演出が終わったあとに変わったもの（止まる画面）').toEqual([]);
  }
  expect.soft(sounds, '本物の道の created の音（draw が項目の数だけ、drawDone が1つ）').toEqual([...Array(p.items).fill('draw'), 'drawDone']);
  probs.push(...(await problems(browser)).map((x) => `created：${x}`));

  // 「次へ」で weight へ、weight の「戻る」で created へ。演出が動く設定・倍率1のまま
  await browser.evaluate(() => { globalThis.Dopa.ui.timing.setScale(1); return true; });
  await browser.locator('#app [data-primary][data-action="next"]').tap();
  await waitLog(browser, (l) => l.length && l[l.length - 1].screen === 'weight', 5_000);
  const atWeight = await browser.evaluate(() => document.getElementById('app').getAttribute('data-screen'));
  expect.soft(atWeight, '「次へ」の先').toBe('weight');
  await record(browser);
  await browser.locator('#app [data-action="back"]').tap();
  await pause(p.wait.draw + p.wait.genius + 500);
  const back = await readLog(browser);
  const backSounds = await soundsSince(browser);
  const rows = back.filter((x) => x.screen === 'created');
  expect.soft(rows.length > 0, '「戻る」で created に戻らない').toBe(true);
  expect.soft(rows.filter((x) => x.fx.length || x.marks || x.live).map((x) => `${x.at}ms：data-fx [${x.fx.join(',')}]・目印 ${x.marks}`), '「戻る」で戻った created に data-fx か演出の目印が立った').toEqual([]);
  expect.soft({ moves: moves(back), same: rows.length ? rows[rows.length - 1].html === ref : null }, '「戻る」で戻った created（演出なしの見た目のまま）').toEqual({ moves: ['created'], same: true });
  expect.soft(backSounds, '「戻る」で戻った created の音（鳴らない）').toEqual([]);
  probs.push(...(await problems(browser)).map((x) => `戻る：${x}`));
  expect.soft([...probs, ...net]).toEqual([]);
});

// F9 (1)・T-408 の完了条件1：天才型の選手（created:genius の data）の、段 draw → genius
test('fx created genius', async ({ app, browser }) => {
  const net = await guard(browser);
  await motion(browser);
  await open(app, browser, 'screen=created&preset=genius');
  await keepBase(browser);
  const ref = await proceedBase(browser, 0);
  await pause(100);
  await record(browser);
  await proceedBase(browser, 1);
  const p = await peek(browser);
  expect.soft({ genius: p.genius }, 'created:genius の選手').toEqual({ genius: true });
  await waitLog(browser, (l) => l.some((x) => x.wrapFx === 'genius') && !l[l.length - 1].wrapFx, p.wait.draw + p.wait.genius + 5_000);
  await pause(1_000);
  const log = await readLog(browser);
  const end = checkCreated(log, p, ref, 'created:genius の data');
  if (end) expect.soft(log.filter((x) => x.at > end.at).map((x) => `${x.screen}:${x.wrapFx}`), '演出が終わったあとに変わったもの（止まる画面）').toEqual([]);
  expect.soft(await soundsSince(browser), 'created:genius の音（draw が項目の数だけ、genius が1つ。drawDone は鳴らない）').toEqual([...Array(p.items).fill('draw'), 'genius']);
  expect.soft([...(await problems(browser)), ...net]).toEqual([]);
});

// F9 (2)・T-408 の完了条件2：created は止まる画面。演出の途中で押すと演出を終えるだけで、画面は移らない
test('fx created tap', async ({ app, browser }) => {
  const net = await guard(browser);
  await motion(browser);
  const probs = [];
  const tapNext = () => browser.locator('#app [data-primary][data-action="next"]').tap();
  for (const [preset, stage, closing] of [[null, 'draw', 'drawDone'], ['genius', 'draw', 'genius'], ['genius', 'genius', 'genius']]) {
    const label = `created${preset ? `:${preset}` : ''} の段 ${stage}`;
    await open(app, browser, `screen=created${preset ? `&preset=${preset}` : ''}`);
    await keepBase(browser);
    const ref = await proceedBase(browser, 0);
    await pause(100);
    await record(browser);
    await proceedBase(browser, 1);
    const p = await peek(browser);
    // 段 draw は3つ出たあと、段 genius は入ってから3分の1ほどで押す
    await waitLog(browser, (l) => l.length && l[l.length - 1].wrapFx === stage && (stage !== 'draw' || l[l.length - 1].items.replace(/p+$/, '').length >= 3), p.wait.draw + p.wait.genius + 5_000);
    if (stage === 'genius') await pause(Math.round(p.wait.genius / 3));
    await browser.evaluate(() => { window.__ntNote(); return true; });
    const mid = (await readLog(browser)).slice(-1)[0];
    expect.soft(mid.wrapFx, `${label}：押す前の段`).toBe(stage);
    await tapNext();
    await pause(100);
    const a1 = (await readLog(browser)).slice(-1)[0];
    expect.soft({ screen: a1.screen, fx: a1.fx, marks: a1.marks, live: a1.live, style: a1.style, same: a1.html === ref }, `${label}：途中で押した直後（演出を終えた見た目）`).toEqual({
      screen: 'created', fx: [], marks: 0, live: 0, style: null, same: true,
    });
    // 残りの長さを全部過ぎても動かない（タイマーが残って段が戻ったり、音が増えたりしない）
    await pause(p.wait.draw + p.wait.genius + 500);
    const a2 = await readLog(browser);
    expect.soft(a2.filter((x) => x.at > a1.at).map((x) => `${x.screen}:${x.wrapFx}`), `${label}：押したあと待つあいだに変わったもの`).toEqual([]);
    const snd = await soundsSince(browser);
    expect.soft({ closing: snd.filter((x) => x === closing).length, others: snd.filter((x) => x !== closing && x !== 'draw') }, `${label}：締めくくりの音（${snd.join(',')}）`).toEqual({ closing: 1, others: [] });
    // 次の1回で weight へ（状態は next を1回かけたもの）
    await tapNext();
    await pause(200);
    const a3 = await readLog(browser);
    const now = await browser.evaluate(() => JSON.stringify(globalThis.Dopa.ui.game.current().state));
    expect.soft({ moves: moves(a3), state: now === p.afterNext }, `${label}：次の1回で進む`).toEqual({ moves: ['created', 'weight'], state: true });
    probs.push(...(await problems(browser)).map((x) => `${label}：${x}`));
  }
  // 段 draw の途中で、ページの中で続けて2回 click：1回目は画面が移らず演出を終え、2回目で weight へ
  {
    await open(app, browser, 'screen=created');
    await keepBase(browser);
    await record(browser);
    await proceedBase(browser, 1);
    const p = await peek(browser);
    await waitLog(browser, (l) => l.length && l[l.length - 1].wrapFx === 'draw' && l[l.length - 1].items.replace(/p+$/, '').length >= 2, p.wait.draw + 5_000);
    const twice = await browser.evaluate(() => {
      const g = globalThis.Dopa.ui.game;
      const app = document.getElementById('app');
      const b = app.querySelector('[data-primary][data-action="next"]');
      const c0 = g.current();
      b.click();
      const s1 = { screen: app.getAttribute('data-screen'), fx: app.querySelectorAll('[data-fx]').length, stays: g.current() === c0 };
      b.click();
      return { s1, s2: { screen: app.getAttribute('data-screen'), fx: app.querySelectorAll('[data-fx]').length, moved: g.current() !== c0 }, state: JSON.stringify(g.current().state) };
    });
    expect.soft({ s1: twice.s1, s2: twice.s2, state: twice.state === p.afterNext }, 'created：段 draw の途中で続けて2回 click').toEqual({
      s1: { screen: 'created', fx: 0, stays: true }, s2: { screen: 'weight', fx: 0, moved: true }, state: true,
    });
    probs.push(...(await problems(browser)).map((x) => `created（2回）：${x}`));
  }
  expect.soft([...probs, ...net]).toEqual([]);
});

// ---- 序列の発表 gymrank の札の演出（段 announce） ----
function checkAnnounce(log, p, ref, where) {
  const rows = log.filter((x) => x.screen === 'gymrank');
  expect.soft(rows.length > 0, `${where}：gymrank を描いていない`).toBe(true);
  if (!rows.length) return;
  const first = rows[0];
  expect.soft(stagesOf(rows), `${where}：段の順`).toEqual(['announce']);
  for (const x of rows.filter((r) => r.wrapFx)) {
    expect.soft({ fx: x.fx, live: x.live, auto: x.auto, style: x.style, pending: x.pending, scenes: x.scenes, inBadge: x.sceneInBadge }, `${where}：段 announce の途中（${x.at}ms）`).toEqual({
      fx: ['announce'], live: 1, auto: true, style: `--fx-announce: ${p.wait.announce}ms`, pending: 2, scenes: ['announce'], inBadge: true,
    });
  }
  expect.soft(!!first.wrapFx, `${where}：gymrank を描いた最初から段 announce でない`).toBe(true);
  const endIdx = rows.findIndex((x, i) => i > 0 && !x.wrapFx && rows[i - 1].wrapFx);
  const end = endIdx >= 0 ? rows[endIdx] : null;
  expect.soft(!!end, `${where}：data-fx が外れない`).toBe(true);
  if (!end) return;
  expect.soft({ fx: end.fx, marks: end.marks, live: end.live, style: end.style, auto: end.auto, same: end.html === ref }, `${where}：演出が終わった直後`).toEqual({
    fx: [], marks: 0, live: 0, style: null, auto: true, same: true,
  });
  const fxMs = end.at - first.at;
  expect.soft(near(fxMs, p.wait.announce), `${where}：演出の長さ ${fxMs}ms（${p.wait.announce}ms から +${LATE_MS}ms 以内のはず）`).toBe(true);
  // 効き方の表・決まりの1文などの場所は、演出のあいだも終わったあとと同じ（伏せても場所は取ってある）
  expect.soft(rows.filter((x) => x.at <= end.at && x.boxes !== end.boxes).map((x) => `${x.at}ms`), `${where}：要素の場所が終わったあとと違う記録`).toEqual([]);
  // 待ち時間 gymrank は演出が終わってから数え、そのあと practice へ1回だけ（D-119）
  const left = log.find((x) => x.at > end.at && x.screen !== 'gymrank');
  expect.soft(!!left, `${where}：gymrank から進まない`).toBe(true);
  if (left) {
    const stay = left.at - end.at;
    expect.soft(near(stay, p.wait.gymrank), `${where}：演出が終わってから進むまで ${stay}ms（待ち時間 gymrank ${p.wait.gymrank}ms から +${LATE_MS}ms 以内のはず）`).toBe(true);
    expect.soft({ screen: left.screen, moves: moves(log.filter((x) => x.at >= first.at)) }, `${where}：進んだ先`).toEqual({ screen: 'practice', moves: ['gymrank', 'practice'] });
  }
}

// F9 (1)・T-408 の完了条件1・2：見本の data（エース・埋もれ）を進行で描いたものと、本物の道（シード1のジム選択）
test('fx gymrank announce', async ({ app, browser }) => {
  const net = await guard(browser);
  await motion(browser);
  const probs = [];
  for (const preset of [null, 'buried']) {
    const label = `gymrank${preset ? `:${preset}` : ''} の data`;
    await open(app, browser, `screen=gymrank${preset ? `&preset=${preset}` : ''}`);
    await keepBase(browser);
    const p = await peek(browser);
    const ref = await proceedBase(browser, 0);
    await pause(200);
    await record(browser);
    await proceedBase(browser, 1);
    const pp = await peek(browser);
    await waitLog(browser, (l) => l.some((x) => x.screen === 'practice'), pp.wait.announce + pp.wait.gymrank + 5_000);
    await pause(500);
    const log = await readLog(browser);
    checkAnnounce(log, pp, ref, label);
    const now = await browser.evaluate(() => JSON.stringify(globalThis.Dopa.ui.game.current().state));
    expect.soft(now === p.afterNext, `${label}：進んだあとの状態が next を1回かけたものと違う`).toBe(true);
    expect.soft(await soundsSince(browser), `${label}：音（announce が1つ）`).toEqual(['announce']);
    probs.push(...(await problems(browser)).map((x) => `${label}：${x}`));
  }
  // 本物の道：シード1のジム選択の主ボタンで、序列の発表へ
  {
    await open(app, browser, 'seed=1');
    const w = await walkToScreen(browser, 'gym');
    expect(w.ok, `ジム選択の画面に着かない：${w.why}`).toBe(true);
    await browser.evaluate(() => { globalThis.Dopa.ui.timing.setScale(1); return true; });
    await record(browser);
    await browser.locator('#app [data-primary]').tap();
    await waitLog(browser, (l) => l.some((x) => x.screen === 'practice'), 15_000);
    await pause(500);
    const log = await readLog(browser);
    const sounds = await soundsSince(browser);
    // 本物の道では序列の発表の data を控えておけない（自動で進む）。setScale(0) で描いたものとの比べは見本の data で見たので、
    // ここでは終わった直後の #app に演出の目印がないこと（checkAnnounce の marks・live・style）と、長さ・移り変わり・音を見る
    const rows = log.filter((x) => x.screen === 'gymrank');
    const pp = { wait: await browser.evaluate(() => { const T = globalThis.Dopa.ui.timing; return { announce: T.wait('announce'), gymrank: T.wait('gymrank') }; }) };
    const endRow = rows.find((x, i) => i > 0 && !x.wrapFx && rows[i - 1].wrapFx);
    checkAnnounce(log, pp, endRow ? endRow.html : null, '本物の道の gymrank（シード1）');
    expect.soft(sounds, '本物の道の gymrank の音（announce が1つ）').toEqual(['announce']);
    probs.push(...(await problems(browser)).map((x) => `本物の道：${x}`));
  }
  expect.soft([...probs, ...net]).toEqual([]);
});

// F9 (2)・T-408 の完了条件2：gymrank はタップなしで進む画面。段 announce の途中で押すと、すぐ次へ1回だけ
test('fx gymrank tap', async ({ app, browser }) => {
  const net = await guard(browser);
  await motion(browser);
  const probs = [];
  {
    await open(app, browser, 'screen=gymrank');
    await keepBase(browser);
    const p = await peek(browser);
    await record(browser);
    await proceedBase(browser, 1);
    await waitLog(browser, (l) => l.length && l[l.length - 1].wrapFx === 'announce', 5_000);
    await pause(Math.round(p.wait.announce / 3));
    await browser.evaluate(() => { window.__ntNote(); return true; });
    const markAt = (await readLog(browser)).slice(-1)[0].at;
    await browser.locator('#app [data-primary][data-action="next"]').tap();
    await pause(p.wait.announce + p.wait.gymrank + 500);
    const log = await readLog(browser);
    const tapAt = (await readTaps(browser)).find((ms) => ms >= markAt);
    expect.soft(tapAt !== undefined, '押した時刻がとれない').toBe(true);
    const away = log.find((x) => x.at >= tapAt && x.screen !== 'gymrank');
    expect.soft(!!away && away.at - tapAt < p.wait.announce / 2, `gymrank：段 announce の途中で押してから次の画面まで ${away ? away.at - tapAt : '-'}ms（すぐ進んでいない）`).toBe(true);
    const now = await browser.evaluate(() => JSON.stringify(globalThis.Dopa.ui.game.current().state));
    expect.soft({ moves: moves(log), state: now === p.afterNext, fxAway: log.filter((x) => x.screen !== 'gymrank' && x.fx.length).length }, 'gymrank：段 announce の途中で押したあと（1回だけ進む）').toEqual({
      moves: ['gymrank', 'practice'], state: true, fxAway: 0,
    });
    expect.soft(await soundsSince(browser), 'gymrank：途中で押したときの音').toEqual(['announce']);
    probs.push(...(await problems(browser)).map((x) => `gymrank：${x}`));
  }
  // ページの中で続けて2回 click しても1回だけ
  {
    await open(app, browser, 'screen=gymrank&preset=buried');
    await keepBase(browser);
    const p = await peek(browser);
    await record(browser);
    await proceedBase(browser, 1);
    await waitLog(browser, (l) => l.length && l[l.length - 1].wrapFx === 'announce', 5_000);
    const twice = await browser.evaluate(() => {
      const g = globalThis.Dopa.ui.game;
      const b = document.querySelector('#app [data-primary][data-action="next"]');
      const before = g.current();
      b.click();
      const after = g.current();
      b.click();
      return { moved: before !== after, same: after === g.current(), screen: document.getElementById('app').getAttribute('data-screen') };
    });
    await pause(p.wait.announce + p.wait.gymrank + 500);
    const log = await readLog(browser);
    const now = await browser.evaluate(() => JSON.stringify(globalThis.Dopa.ui.game.current().state));
    expect.soft({ ...twice, moves: moves(log), state: now === p.afterNext }, 'gymrank:buried：段 announce の途中で続けて2回 click').toEqual({
      moved: true, same: true, screen: 'practice', moves: ['gymrank', 'practice'], state: true,
    });
    probs.push(...(await problems(browser)).map((x) => `gymrank:buried（2回）：${x}`));
  }
  expect.soft([...probs, ...net]).toEqual([]);
});

// ---- 節目のまとめ milestone の継承の瞬間（段 inherit） ----
function checkInherit(log, p, ref, where) {
  const rows = log.filter((x) => x.screen === 'milestone');
  expect.soft(rows.length > 0, `${where}：milestone を描いていない`).toBe(true);
  if (!rows.length) return null;
  const first = rows[0];
  expect.soft(stagesOf(rows), `${where}：段の順`).toEqual(['inherit']);
  expect.soft(!!first.wrapFx, `${where}：milestone を描いた最初から段 inherit でない`).toBe(true);
  for (const x of rows.filter((r) => r.wrapFx)) {
    expect.soft({ fx: x.fx, live: x.live, auto: x.auto, style: x.style, scenes: x.scenes, inherit: x.inherit }, `${where}：段 inherit の途中（${x.at}ms）`).toEqual({
      fx: ['inherit'], live: 1, auto: false, style: `--fx-inherit: ${p.wait.inherit}ms`, scenes: ['inherit'], inherit: { count: String(p.inherited.length), rows: p.inherited },
    });
  }
  const endIdx = rows.findIndex((x, i) => i > 0 && !x.wrapFx && rows[i - 1].wrapFx);
  const end = endIdx >= 0 ? rows[endIdx] : null;
  expect.soft(!!end, `${where}：data-fx が外れない`).toBe(true);
  if (!end) return null;
  expect.soft({ fx: end.fx, marks: end.marks, live: end.live, style: end.style, auto: end.auto, same: end.html === ref }, `${where}：演出が終わった直後`).toEqual({
    fx: [], marks: 0, live: 0, style: null, auto: false, same: true,
  });
  const fxMs = end.at - first.at;
  expect.soft(near(fxMs, p.wait.inherit), `${where}：演出の長さ ${fxMs}ms（${p.wait.inherit}ms から +${LATE_MS}ms 以内のはず）`).toBe(true);
  expect.soft(rows.filter((x) => x.at <= end.at && x.boxes !== end.boxes).map((x) => `${x.at}ms`), `${where}：重ねの下の要素の場所が終わったあとと違う記録`).toEqual([]);
  return end;
}

// F9 (1)・T-408 の完了条件1：milestone:many の data（先輩2人から受け継いだ）を進行で描く。受け継いでいない節目は動かない
test('fx milestone inherit', async ({ app, browser }) => {
  const net = await guard(browser);
  await motion(browser);
  const probs = [];
  {
    await open(app, browser, 'screen=milestone&preset=many');
    await keepBase(browser);
    const ref = await proceedBase(browser, 0);
    await pause(100);
    await record(browser);
    await proceedBase(browser, 1);
    const p = await peek(browser);
    expect.soft(p.inherited.length >= 2 && p.inherited.every((x) => x.from && x.perkText), `milestone:many の受け継いだもの（${JSON.stringify(p.inherited)}）`).toBe(true);
    await waitLog(browser, (l) => l.some((x) => x.wrapFx) && !l[l.length - 1].wrapFx, p.wait.inherit + 5_000);
    await pause(1_000); // 止まる画面：待っても移らない
    const log = await readLog(browser);
    const end = checkInherit(log, p, ref, 'milestone:many の data');
    if (end) expect.soft(log.filter((x) => x.at > end.at).map((x) => `${x.screen}:${x.wrapFx}`), '演出が終わったあとに変わったもの（止まる画面）').toEqual([]);
    expect.soft(await soundsSince(browser), 'milestone:many の音（inherit が1つ）').toEqual(['inherit']);
    probs.push(...(await problems(browser)).map((x) => `milestone:many：${x}`));
  }
  // 受け継いでいない節目（既定の data）は、進行で描いても動かず、inherit の音も鳴らない
  {
    await open(app, browser, 'screen=milestone');
    await keepBase(browser);
    const p = await peek(browser);
    expect.soft(p.inherited, 'milestone（既定）の受け継いだもの').toEqual([]);
    await record(browser);
    await proceedBase(browser, 1);
    await pause(p.wait.inherit + 500);
    const log = await readLog(browser);
    expect.soft(log.length > 0 && log.every((x) => x.screen === 'milestone' && !x.fx.length && !x.marks), 'milestone（既定）を進行で描いたら data-fx か演出の目印が立った').toEqual(true);
    expect.soft(await soundsSince(browser), 'milestone（既定）の音').toEqual([]);
    probs.push(...(await problems(browser)).map((x) => `milestone：${x}`));
  }
  expect.soft([...probs, ...net]).toEqual([]);
});

// F9 (2)・T-408 の完了条件2：milestone は止まる画面。段 inherit の途中で押すと演出を終えるだけで、画面は移らない
test('fx milestone tap', async ({ app, browser }) => {
  const net = await guard(browser);
  await motion(browser);
  const probs = [];
  const tapNext = () => browser.locator('#app [data-primary][data-action="next"]').tap();
  {
    await open(app, browser, 'screen=milestone&preset=many');
    await keepBase(browser);
    const ref = await proceedBase(browser, 0);
    await pause(100);
    await record(browser);
    await proceedBase(browser, 1);
    const p = await peek(browser);
    await waitLog(browser, (l) => l.length && l[l.length - 1].wrapFx === 'inherit', 5_000);
    await pause(Math.round(p.wait.inherit / 3));
    await tapNext();
    await pause(100);
    const a1 = (await readLog(browser)).slice(-1)[0];
    expect.soft({ screen: a1.screen, fx: a1.fx, marks: a1.marks, live: a1.live, style: a1.style, scenes: a1.scenes, same: a1.html === ref }, 'milestone:many：段 inherit の途中で押した直後（演出を終えた見た目）').toEqual({
      screen: 'milestone', fx: [], marks: 0, live: 0, style: null, scenes: [], same: true,
    });
    await pause(p.wait.inherit + 500);
    const a2 = await readLog(browser);
    expect.soft(a2.filter((x) => x.at > a1.at).map((x) => `${x.screen}:${x.wrapFx}`), 'milestone:many：押したあと待つあいだに変わったもの').toEqual([]);
    expect.soft(await soundsSince(browser), 'milestone:many：途中で押したときの音（inherit が1つだけ）').toEqual(['inherit']);
    await tapNext();
    await pause(200);
    const a3 = await readLog(browser);
    const now = await browser.evaluate(() => JSON.stringify(globalThis.Dopa.ui.game.current().state));
    const ms = moves(a3);
    expect.soft({ first: ms[0], count: ms.length, state: now === p.afterNext }, `milestone:many：次の1回で進む（${ms.join(' → ')}）`).toEqual({ first: 'milestone', count: 2, state: true });
    probs.push(...(await problems(browser)).map((x) => `milestone:many：${x}`));
  }
  // ページの中で続けて2回 click：1回目は移らず演出を終え、2回目で進む
  {
    await open(app, browser, 'screen=milestone&preset=many');
    await keepBase(browser);
    await record(browser);
    await proceedBase(browser, 1);
    const p = await peek(browser);
    await waitLog(browser, (l) => l.length && l[l.length - 1].wrapFx === 'inherit', 5_000);
    const twice = await browser.evaluate(() => {
      const g = globalThis.Dopa.ui.game;
      const app = document.getElementById('app');
      const b = app.querySelector('[data-primary][data-action="next"]');
      const c0 = g.current();
      b.click();
      const s1 = { screen: app.getAttribute('data-screen'), fx: app.querySelectorAll('[data-fx]').length, stays: g.current() === c0 };
      b.click();
      return { s1, moved: g.current() !== c0, screen: app.getAttribute('data-screen'), state: JSON.stringify(g.current().state) };
    });
    expect.soft({ s1: twice.s1, moved: twice.moved, away: twice.screen !== 'milestone', state: twice.state === p.afterNext }, 'milestone:many：段 inherit の途中で続けて2回 click').toEqual({
      s1: { screen: 'milestone', fx: 0, stays: true }, moved: true, away: true, state: true,
    });
    probs.push(...(await problems(browser)).map((x) => `milestone:many（2回）：${x}`));
  }
  expect.soft([...probs, ...net]).toEqual([]);
});

// F9 (3)：動きを減らす設定（倍率1）と setScale(0)（演出が動く設定）では、進行で描いても data-fx が一度も立たない。どちらも同じ #app。
// 締めくくりの音は1つずつ（演出のない描き方でも、進行が描いた画面では鳴らす。sound.js の T-408 の説明）
test('fx notice off', async ({ app, browser }) => {
  const net = await guard(browser);
  const probs = [];
  const CASES = [
    ['screen=created', 'created', 'drawDone'],
    ['screen=created&preset=genius', 'created', 'genius'],
    ['screen=gymrank', 'gymrank', 'announce'],
    ['screen=milestone&preset=many', 'milestone', 'inherit'],
  ];
  for (const [query, screen, closing] of CASES) {
    const got = {};
    for (const mode of ['reduced', 'scale0']) {
      await browser.emulateMedia({ reducedMotion: mode === 'reduced' ? 'reduce' : 'no-preference' });
      await open(app, browser, query);
      await keepBase(browser);
      await record(browser);
      const html = await proceedBase(browser, mode === 'reduced' ? 1 : 0);
      await pause(NORMAL.draw + NORMAL.genius + 300);
      const log = await readLog(browser);
      const rows = log.filter((x) => x.screen === screen);
      const where = `${query}（${mode === 'reduced' ? '動きを減らす設定・倍率1' : 'setScale(0)'}）`;
      expect.soft(rows.length > 0 && rows.every((x) => !x.fx.length && !x.marks && !x.live), `${where}：data-fx か演出の目印が立った`).toBe(true);
      expect.soft(await soundsSince(browser), `${where}：締めくくりの音`).toEqual([closing]);
      got[mode] = html;
      probs.push(...(await problems(browser)).map((x) => `${where}：${x}`));
    }
    expect.soft(got.reduced === got.scale0, `${query}：動きを減らす設定と setScale(0) の #app が違う`).toBe(true);
  }
  expect.soft([...probs, ...net]).toEqual([]);
});
