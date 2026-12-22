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
//     data-auto はなく、待っても移らない。音は drawItem が項目の数だけと drawDone が1つ（ほかは鳴らない。D-121 で抽選の1項目の音の
//     名前を draw から drawItem に改めた。draw は試合の引き分けの音〔T-403〕で、ここでは鳴らない）
// (1) fx created genius：created:genius の data を進行で描く。段は draw → genius。段 draw のあいだ天才型の札は data-fx-pending で、
//     金色の重ねはない。段 genius では全部の項目と札が出て、名前の枠（札の入った枠）に金色の重ね（data-fx-scene="genius"）が1つ。
//     段 genius は wait('draw') ほどで始まり、wait('draw')＋wait('genius') ほどで終わる。終わった #app は setScale(0) で描いたものと同じ。
//     音は drawItem が項目の数だけと genius が1つ（drawDone は鳴らない。D-121）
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
//
// D-120（T-408 の差し戻しの直しの検証の回で足した）：序列の発表・継承の瞬間は、きっかけのイベントを出した操作のあと、待ち行列を進めて
// （知らせの画面の主ボタンで）その画面に着いたときも動く。見本・既定の状態・「戻る」・同じ画面の描き直しでは動かない。
// 道は表 CUE（node tests/e2e/seeds/search.mjs --cue で探し、search.mjs の「突き合わせ」が表のとおりかを見る。各テストの先頭でも、
// node でエンジンを主ボタンの道どおりに歩き直して〔tests/e2e/seeds/primary.mjs の cueWalk〕、表のとおりかを確かめる）。
// どの道も、ページの中の click で主ボタンを押して（待ち時間0）表の所の手前（局面 before の画面、状態が node の道と同じ）まで歩き、
// そこから演出が動く設定・倍率1にして、本物の入力（locator の tap）で主ボタンを押す。
// (D-120) fx notice carried announce：主ボタンの道で、知らせ injury（シード91）と proTest（シード51。その前に節目のまとめも越える）の
//     主ボタンで着いた序列の発表。着いた操作のイベントに rankAnnounced がない（持ち越し）のに、fx gymrank announce と同じく
//     data-fx="announce"・data-auto、演出のあと待ち時間 gymrank を数えて practice へ1回だけ（状態は node の道の2つ先）、音は announce が1つ。
//     描き直し：シード91でもう一度歩き、ページの中の click で着いた直後に、proceed(current)（新しい data）と、着いた data そのものの
//     描き直し（Dopa.ui.show）では data-fx が立たない。そのあと practice へ1回だけ進み、announce は多くても1回
// (D-120) fx notice carried inherit：先輩を候補の先頭3人まで連れたシード1（何も付けない URL。シードは init script の差し替え、
//     保存した選手は見本の seniorRecords(10) を本物の localStorage に入れたもの）で、昇格 promote の主ボタンで着いた節目のまとめ。
//     イベントに perkInherited がないのに、fx milestone inherit と同じ段 inherit（受け継いだ先輩の名前・特殊能力・顔）、音は inherit が1つ。
//     そのあと、着いた data を proceed で描き直しても、着いた data そのものを描き直しても data-fx が立たず音も鳴らない。
//     「次へ」で node の道の2つ先へ
// (D-120) fx notice carried stale：知らせの画面（シード51の proTest・シード115の injury）で手前の data を控え、toTitle（または begin）の
//     あとに、控えた data の画面を描いて（Dopa.ui.show）本物の入力で主ボタンを押す。序列の発表に着いても data-fx が立たず、announce も
//     鳴らない。対照：toTitle も begin もしないで同じことをすると立つ（控えた data の画面を描き直して押すやり方でも、持ち越しが効く）
// (D-120) fx notice carried drop：シード1196 の主ボタンの道で、3回目のプロテスト不合格の知らせ（待ち行列が [proTest, rankAnnounce]）の
//     主ボタンを本物の入力で押して引退（結果カード）。持ち越したきっかけは、当たる局面が待ち行列から消えたので捨てる。そのあと、
//     タイトルにも新しいゲームにも行かずに、シード91 の injury の状態（ページの中でエンジンだけで作った data。進行はきっかけを見ていない）
//     の画面を描いて主ボタンを押す。序列の発表に着いても data-fx が立たず、announce も鳴らない
import { test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { PAGE, guard, waitReady } from './support.mjs';
import { cueWalk, engine, seniorRecords, stateAfter } from './seeds/primary.mjs';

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
  expect.soft(sounds, '本物の道の created の音（drawItem が項目の数だけ、drawDone が1つ。D-121）').toEqual([...Array(p.items).fill('drawItem'), 'drawDone']);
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
  expect.soft(await soundsSince(browser), 'created:genius の音（drawItem が項目の数だけ、genius が1つ。drawDone は鳴らない。D-121）').toEqual([...Array(p.items).fill('drawItem'), 'genius']);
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
    expect.soft({ closing: snd.filter((x) => x === closing).length, others: snd.filter((x) => x !== closing && x !== 'drawItem') }, `${label}：締めくくりの音（${snd.join(',')}）`).toEqual({ closing: 1, others: [] });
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

// ---- D-120：知らせのあとに着いた序列の発表・継承の瞬間 ----
//
// 表 CUE（node tests/e2e/seeds/search.mjs --cue で探した。突き合わせは search.mjs）。どの行も主ボタンの道（先輩は候補の先頭 seniors 人）で、
// at 番目（0 から）の操作は局面 before の画面の主ボタン、それで局面 arrive に着く。
//   injury・proTest・promote・stale は「持ち越しで着く所」（着いた操作のイベントにきっかけがない。cueWalk の carried）、
//   drop は「捨てる所」（持ち越したきっかけの当たる局面が、その操作のあと待ち行列から消える。cueWalk の dropped）
const CUE = {
  injury: { seed: 91, seniors: 0, at: 9, before: 'injury', arrive: 'rankAnnounce' },
  proTest: { seed: 51, seniors: 0, at: 14, before: 'proTest', arrive: 'rankAnnounce' },
  promote: { seed: 1, seniors: 3, at: 19, before: 'promote', arrive: 'milestone' }, // M6 の回18：at 20 → 19（シードはそのまま）
  stale: { seed: 115, seniors: 0, at: 8, before: 'injury', arrive: 'rankAnnounce' },
  drop: { seed: 332, seniors: 0, at: 18, before: 'proTest', arrive: 'result' }, // M6 の回18：シード1196 → 332
};
// 選んだわけ：
// injury：主ボタンの道（シード 1〜300）で、知らせ injury のあとに序列の発表に着く5つ（91・115・119・213・243）のうち、いちばん小さいシード
// proTest：同じく proTest のあとの7つ（51・83・137・167・198・246・251）のいちばん小さいシード。期6 の練習で節目のまとめ・プロテスト・
//   序列の発表が積まれ、節目のまとめとプロテストの2つの知らせを越えて着く（持ち越しが2つの操作をまたぐ）
// promote：先輩を候補の先頭3人まで連れた道（シード 1〜20）で、昇格の知らせのあとに受け継いだ節目のまとめに着く所のいちばん小さいシード
// stale：injury のあとの2つ目（115）。toTitle・begin のあとと、その対照に使う（proTest の51 と合わせて、dev-ui の挙げた 51・115）
// drop：主ボタンの道で、持ち越したきっかけを着く前に捨てる所（3回目のプロテスト不合格で引退。待ち行列が [proTest, rankAnnounce]）。
//   シード 1〜300 にはなく、dev-ui の挙げた 1196（search.mjs --cue --to 1200 の「捨てる所」の行）。
//   M6 の回18（T-603〜T-607 で道が変わった）：1196 は捨てる所を通らなくなった。search.mjs --cue の「捨てる所」の rankAnnounced・proTest → result の
//   行（332・943 の2つ）のいちばん小さいシード 332
// M6 の回18 の search.mjs --cue：injury（91）・proTest（51）・stale（115）は表のまま。promote（シード1・先輩3人）は操作の番号だけ 20 → 19
const E = engine();
const PHASE_SCREEN = { injury: 'injury', proTest: 'protest', promote: 'promote', milestone: 'milestone', rankAnnounce: 'gymrank', result: 'result' };

// 表 CUE の行を node で歩き直す。target は at 個かけた状態（局面 before）、after1・after2 は at+1・at+2 個かけた状態（JSON の文字）
function cuePlan(key, saved = []) {
  const c = CUE[key];
  const w = cueWalk(E, c.seed, { saved, seniors: c.seniors });
  const list = key === 'drop' ? w.dropped : w.carried;
  const hit = list.find((x) => x.at === c.at && x.before === c.before && x.arrive === c.arrive);
  return {
    ok: !!hit,
    why: hit ? '' : `表 CUE.${key}（シード ${c.seed}・先輩 ${c.seniors}人・${c.at} 番目の操作・${c.before} → ${c.arrive}）が、node で歩き直した道の${key === 'drop' ? '捨てる所' : '持ち越しで着く所'}（${JSON.stringify(list)}）にない。node tests/e2e/seeds/search.mjs --cue で選び直す`,
    actions: w.actions,
    target: JSON.stringify(stateAfter(E, c.seed, w.actions, c.at, saved)),
    after1: JSON.stringify(stateAfter(E, c.seed, w.actions, c.at + 1, saved)),
    after2: c.at + 2 <= w.actions.length ? JSON.stringify(stateAfter(E, c.seed, w.actions, c.at + 2, saved)) : null,
  };
}

// 主ボタンだけを（ページの中の click() で）押して、画面 screen で状態が target（JSON の文字）の所に着くまで歩く。待ち時間0。
// 落ち着いた所（data-auto がなく、#app が変わらない）でだけ押す。先輩選択では、候補（view.choices）の先頭 seniors 人のカードを押してから主ボタン
const walkToState = (browser, { target, screen, seniors = 0, max = 80 }) => browser.evaluate(async ({ target, screen, seniors, max, ms }) => {
  const D = globalThis.Dopa;
  D.ui.timing.setScale(0);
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
  let taps = 0;
  while (performance.now() < until) {
    if (!(await settle())) break;
    const now = app.getAttribute('data-screen');
    const cur = D.ui.game.current();
    if (now === screen && cur && cur.state && JSON.stringify(cur.state) === target) return { ok: true, taps };
    if (now === 'result') return { ok: false, why: `${screen} に着かずに結果カード（${taps} 回押した）`, taps };
    if (taps >= max) return { ok: false, why: `主ボタンを ${taps} 回押しても ${screen} の表の状態に着かない（いま ${now}）`, taps };
    if (now === 'seniors' && seniors) {
      for (const c of cur.view.choices.slice(0, seniors)) {
        const card = app.querySelector(`[data-senior="${c.id}"]`);
        if (!card) return { ok: false, why: `先輩のカード ${c.id} がない`, taps };
        if (card.getAttribute('aria-pressed') !== 'true') card.click();
      }
    }
    const prim = Array.from(app.querySelectorAll('[data-primary]')).filter(shown);
    if (prim.length !== 1) return { ok: false, why: `${now}：見えている主ボタンが ${prim.length} 個`, taps };
    const before = app.outerHTML;
    prim[0].click();
    taps++;
    while (app.outerHTML === before && performance.now() < until) await sleep(5);
  }
  return { ok: false, why: `時間切れ（${taps} 回押した所）`, taps };
}, { target, screen, seniors, max, ms: 60_000 });

// 描いた画面と data を、描いた順に控える（Dopa.ui.show を包む。data は参照のまま window.__cueShown に）
const captureShown = (browser) => browser.evaluate(() => {
  const D = globalThis.Dopa;
  if (!window.__cueShown) {
    const show = D.ui.show;
    D.ui.show = function wrapped(name, data) {
      window.__cueShown.push({ name, data });
      return show.apply(this, arguments);
    };
  }
  window.__cueShown = [];
  return true;
});
// 控えた画面のうち name の最初の data のイベントに type があるか（なければ false、画面を描いていなければ null）
const shownHas = (browser, name, type) => browser.evaluate(({ name, type }) => {
  const row = (window.__cueShown || []).find((x) => x.name === name);
  return row ? (row.data.events || []).some((e) => e && e.type === type) : null;
}, { name, type });
const stateNow = (browser) => browser.evaluate(() => JSON.stringify(globalThis.Dopa.ui.game.current().state));
const waits = (browser) => browser.evaluate(() => {
  const T = globalThis.Dopa.ui.timing;
  return { announce: T.wait('announce'), gymrank: T.wait('gymrank'), inherit: T.wait('inherit') };
});

// 表の所の手前まで歩く（?seed= のページ）。歩いたあと、演出が動く設定・倍率1にする
async function openAtCue(app, browser, key, plan) {
  const c = CUE[key];
  expect(plan.ok, plan.why).toBe(true);
  await app.open(`${PAGE}?seed=${c.seed}`);
  await waitReady(browser);
  const w = await walkToState(browser, { target: plan.target, screen: PHASE_SCREEN[c.before], seniors: c.seniors });
  expect(w.ok, `シード ${c.seed} の ${c.at} 番目の操作の手前（${c.before}）に着かない：${w.why}`).toBe(true);
  await motion(browser);
  await browser.evaluate(() => { globalThis.Dopa.ui.timing.setScale(1); return true; });
}

// D-120：主ボタンの道で、知らせ（injury・proTest）の主ボタンで着いた序列の発表
test('fx notice carried announce', { timeout: 180_000 }, async ({ app, browser }) => {
  const net = await guard(browser);
  const probs = [];
  for (const key of ['injury', 'proTest']) {
    const c = CUE[key];
    const where = `シード ${c.seed} の ${c.before} のあとの序列の発表`;
    const plan = cuePlan(key);
    await openAtCue(app, browser, key, plan);
    const queue = await browser.evaluate(() => globalThis.Dopa.ui.game.current().view.queue);
    expect.soft(queue[queue.length - 1], `${where}：押す前の待ち行列（${JSON.stringify(queue)}）の最後`).toBe('rankAnnounce');
    await captureShown(browser);
    await record(browser);
    await browser.locator('#app [data-primary]').tap();
    await waitLog(browser, (l) => l.some((x) => x.screen === 'practice'), 15_000);
    await pause(500);
    const log = await readLog(browser);
    const sounds = await soundsSince(browser);
    expect.soft(await shownHas(browser, 'gymrank', 'rankAnnounced'), `${where}：着いた操作のイベントに rankAnnounced がない（持ち越しで着いた）`).toBe(false);
    const rows = log.filter((x) => x.screen === 'gymrank');
    const endRow = rows.find((x, i) => i > 0 && !x.wrapFx && rows[i - 1].wrapFx);
    checkAnnounce(log, { wait: await waits(browser) }, endRow ? endRow.html : null, where);
    expect.soft(sounds, `${where}：音（announce が1つ）`).toEqual(['announce']);
    expect.soft((await stateNow(browser)) === plan.after2, `${where}：進んだあとの状態が node の道の2つ先と違う（1回だけ進んでいない）`).toBe(true);
    probs.push(...(await problems(browser)).map((x) => `${where}：${x}`));
  }
  // 描き直し：シード91 でもう一度歩き、ページの中の click で着いた直後に、proceed(current) と、着いた data そのものの描き直し
  {
    const key = 'injury';
    const where = `シード ${CUE[key].seed} の序列の発表の描き直し`;
    const plan = cuePlan(key);
    await openAtCue(app, browser, key, plan);
    await record(browser);
    const r = await browser.evaluate(() => {
      const D = globalThis.Dopa;
      const G = D.ui.game;
      const app = document.getElementById('app');
      const look = () => ({ screen: app.getAttribute('data-screen'), fx: Array.from(app.querySelectorAll('[data-fx]')).map((n) => n.getAttribute('data-fx')), marks: app.querySelectorAll('[data-fx], [data-fx-live], [data-fx-pending], [data-fx-new], [data-fx-scene]').length });
      app.querySelector('[data-primary]').click();
      const arrived = G.current();
      const s0 = look();
      G.proceed(arrived);
      const s1 = look();
      D.ui.show('gymrank', arrived, null);
      const s2 = look();
      return { s0, s1, s2 };
    });
    expect.soft(r, `${where}：着いた直後・proceed(current)・同じ data の描き直し`).toEqual({
      s0: { screen: 'gymrank', fx: ['announce'], marks: r.s0.marks },
      s1: { screen: 'gymrank', fx: [], marks: 0 },
      s2: { screen: 'gymrank', fx: [], marks: 0 },
    });
    await waitLog(browser, (l) => l.some((x) => x.screen === 'practice'), 15_000);
    await pause(500);
    const log = await readLog(browser);
    const sounds = await soundsSince(browser);
    expect.soft(moves(log), `${where}：移り変わり`).toEqual(['gymrank', 'practice']);
    // 3つの描き方は同じ処理の中なので、記録に残るのは最後（同じ data の描き直し）の見た目から。それ以降に data-fx が立たない
    expect.soft(log.filter((x) => x.screen === 'gymrank' && (x.fx.length || x.marks)).map((x) => `${x.at}ms：data-fx [${x.fx.join(',')}]・目印 ${x.marks}`), `${where}：描き直したあとの序列の発表に data-fx か演出の目印`).toEqual([]);
    // 着いた直後の演出は描き直しで途中で終わる。締めくくりの announce は鳴っても1回まで、ほかの音は鳴らない
    expect.soft({ announce: sounds.filter((x) => x === 'announce').length <= 1, others: sounds.filter((x) => x !== 'announce') }, `${where}：音（${sounds.join(',')}）`).toEqual({ announce: true, others: [] });
    expect.soft((await stateNow(browser)) === plan.after2, `${where}：進んだあとの状態が node の道の2つ先と違う（1回だけ進んでいない）`).toBe(true);
    probs.push(...(await problems(browser)).map((x) => `${where}：${x}`));
  }
  expect.soft([...probs, ...net]).toEqual([]);
});

// D-120：先輩を3人連れたシード1 の、昇格の知らせの主ボタンで着いた節目のまとめ（継承の瞬間）
test('fx notice carried inherit', { timeout: 180_000 }, async ({ app, browser }) => {
  const net = await guard(browser);
  const c = CUE.promote;
  const where = `シード ${c.seed}（先輩 ${c.seniors}人）の promote のあとの節目のまとめ`;
  const records = seniorRecords(10);
  const plan = cuePlan('promote', records);
  expect(plan.ok, plan.why).toBe(true);
  // 何も付けない URL（本物の localStorage）。新しいゲームのシードを決まった値にする（last.e2e.mjs と同じ差し替え）
  await browser.addInitScript((s) => {
    const cr = globalThis.crypto;
    const original = cr.getRandomValues.bind(cr);
    cr.getRandomValues = (a) => {
      if (a instanceof Uint32Array && a.length === 1) {
        a[0] = s;
        return a;
      }
      return original(a);
    };
  }, c.seed);
  await app.open(PAGE);
  await waitReady(browser);
  await browser.evaluate(() => {
    const D = globalThis.Dopa;
    localStorage.clear();
    localStorage.setItem(D.config.storage.key, D.save.serialize(D.ui.presets.seniorRecords(10)));
    return true;
  });
  await browser.reload();
  await waitReady(browser);
  const loaded = await browser.evaluate(() => ({ kind: globalThis.Dopa.ui.storage.kind(), records: JSON.stringify(globalThis.Dopa.ui.storage.load().records) }));
  expect({ kind: loaded.kind, same: loaded.records === JSON.stringify(records) }, `${where}：ページの保存した選手が node で作ったものと同じ`).toEqual({ kind: 'local', same: true });
  const w = await walkToState(browser, { target: plan.target, screen: PHASE_SCREEN[c.before], seniors: c.seniors });
  expect(w.ok, `${where}：${c.at} 番目の操作の手前（${c.before}）に着かない：${w.why}`).toBe(true);
  await motion(browser);
  await browser.evaluate(() => { globalThis.Dopa.ui.timing.setScale(1); return true; });
  await captureShown(browser);
  await record(browser);
  await browser.locator('#app [data-primary]').tap();
  await waitLog(browser, (l) => l.some((x) => x.screen === 'milestone' && x.wrapFx) && !l[l.length - 1].wrapFx, 15_000);
  await pause(1_000); // 止まる画面：待っても移らない
  const log = await readLog(browser);
  const sounds = await soundsSince(browser);
  expect.soft(await shownHas(browser, 'milestone', 'perkInherited'), `${where}：着いた操作のイベントに perkInherited がない（持ち越しで着いた）`).toBe(false);
  expect.soft((await stateNow(browser)) === plan.after1, `${where}：着いた状態が node の道の1つ先と違う`).toBe(true);
  await keepBase(browser);
  const p = await peek(browser);
  expect.soft(p.inherited.length > 0 && p.inherited.every((x) => x.from && x.perkText), `${where}：受け継いだもの（${JSON.stringify(p.inherited)}）`).toBe(true);
  const ref = await proceedBase(browser, 0);
  const end = checkInherit(log, p, ref, where);
  if (end) expect.soft(log.filter((x) => x.at > end.at).map((x) => `${x.screen}:${x.wrapFx}`), `${where}：演出が終わったあとに変わったもの（止まる画面）`).toEqual([]);
  expect.soft(sounds, `${where}：音（inherit が1つ）`).toEqual(['inherit']);
  // 描き直し：着いた data を proceed で描き直しても、着いた data そのものを描き直しても動かない（演出が動く設定・倍率1）
  await record(browser);
  await proceedBase(browser, 1);
  await browser.evaluate(() => { globalThis.Dopa.ui.show('milestone', window.__base, null); return true; });
  await pause(p.wait.inherit + 500);
  const again = await readLog(browser);
  expect.soft(again.length > 0 && again.every((x) => x.screen === 'milestone' && !x.fx.length && !x.marks), `${where}：描き直した milestone に data-fx か演出の目印が立った`).toBe(true);
  expect.soft(await soundsSince(browser), `${where}：描き直したときの音（鳴らない）`).toEqual([]);
  // 「次へ」で node の道の2つ先へ
  await browser.locator('#app [data-primary][data-action="next"]').tap();
  await pause(300);
  expect.soft((await stateNow(browser)) === plan.after2, `${where}：「次へ」のあとの状態が node の道の2つ先と違う`).toBe(true);
  expect.soft([...(await problems(browser)), ...net]).toEqual([]);
});

// D-120：toTitle・begin のあとに、控えた知らせの data から序列の発表に着いても動かない。対照（どちらもしない）は動く
test('fx notice carried stale', { timeout: 240_000 }, async ({ app, browser }) => {
  const net = await guard(browser);
  const probs = [];
  for (const [key, how] of [['proTest', 'toTitle'], ['stale', 'toTitle'], ['stale', 'begin'], ['stale', null]]) {
    const c = CUE[key];
    const where = `シード ${c.seed} の ${c.before}（${how ? `${how} のあと` : '対照：toTitle も begin もしない'}）`;
    const plan = cuePlan(key);
    await openAtCue(app, browser, key, plan);
    const r = await browser.evaluate(({ how, screen }) => {
      const D = globalThis.Dopa;
      const keep = D.ui.game.current();
      if (how) D.ui.game[how]();
      const away = document.getElementById('app').getAttribute('data-screen');
      D.ui.show(screen, keep, null);
      return { away, screen: document.getElementById('app').getAttribute('data-screen') };
    }, { how, screen: PHASE_SCREEN[c.before] });
    expect.soft(r, `${where}：控えた data の画面を描いた`).toEqual({ away: how === 'toTitle' ? 'title' : how === 'begin' ? 'mode' : PHASE_SCREEN[c.before], screen: PHASE_SCREEN[c.before] });
    await captureShown(browser);
    await record(browser);
    await browser.locator('#app [data-primary]').tap();
    await waitLog(browser, (l) => l.some((x) => x.screen === 'practice'), 15_000);
    await pause(500);
    const log = await readLog(browser);
    const sounds = await soundsSince(browser);
    const rows = log.filter((x) => x.screen === 'gymrank');
    expect.soft(await shownHas(browser, 'gymrank', 'rankAnnounced'), `${where}：着いた操作のイベントに rankAnnounced がない`).toBe(false);
    if (how) {
      expect.soft(rows.length > 0 && rows.every((x) => !x.fx.length && !x.marks && !x.live), `${where}：序列の発表に data-fx か演出の目印が立った`).toBe(true);
      expect.soft(sounds, `${where}：音（announce は鳴らない）`).toEqual([]);
    } else {
      expect.soft(stagesOf(rows), `${where}：序列の発表の段`).toEqual(['announce']);
      expect.soft(sounds, `${where}：音（announce が1つ）`).toEqual(['announce']);
    }
    expect.soft(moves(log.filter((x) => x.screen !== PHASE_SCREEN[c.before])), `${where}：移り変わり`).toEqual(['gymrank', 'practice']);
    expect.soft((await stateNow(browser)) === plan.after2, `${where}：進んだあとの状態が node の道の2つ先と違う`).toBe(true);
    probs.push(...(await problems(browser)).map((x) => `${where}：${x}`));
  }
  expect.soft([...probs, ...net]).toEqual([]);
});

// D-120：引退で、持ち越したきっかけを捨てる（表 CUE.drop のシード）。そのあと（タイトルにも新しいゲームにも行かずに）序列の発表に着いても動かない
test('fx notice carried drop', { timeout: 180_000 }, async ({ app, browser }) => {
  const net = await guard(browser);
  const c = CUE.drop;
  const where = `シード ${c.seed} の ${c.before} で引退したあと`;
  const plan = cuePlan('drop');
  const inj = cuePlan('injury');
  expect(inj.ok, inj.why).toBe(true);
  await openAtCue(app, browser, 'drop', plan);
  const queue = await browser.evaluate(() => globalThis.Dopa.ui.game.current().view.queue);
  expect.soft(queue, `${where}：押す前の待ち行列`).toEqual(['proTest', 'rankAnnounce']);
  await record(browser);
  await browser.locator('#app [data-primary]').tap();
  await waitLog(browser, (l) => l.some((x) => x.screen === 'result'), 15_000);
  await pause(500);
  const atResult = await browser.evaluate(() => ({ screen: document.getElementById('app').getAttribute('data-screen'), ending: globalThis.Dopa.ui.game.current().state.ending }));
  expect.soft({ ...atResult, same: (await stateNow(browser)) === plan.after1 }, `${where}：結果カード`).toEqual({ screen: 'result', ending: 'proTestFailed', same: true });
  // シード91 の injury の手前の状態を、ページの中でエンジンだけで作る（進行の act を通らないので、進行はきっかけを見ていない）
  const made = await browser.evaluate(({ seed, actions, target }) => {
    const D = globalThis.Dopa;
    let st = D.engine.create({ seed, saved: [] });
    for (const a of actions) st = D.engine.apply(st, a).state;
    const data = D.ui.game.frame(st, []);
    D.ui.show('injury', data, null);
    return { same: JSON.stringify(st) === target, screen: document.getElementById('app').getAttribute('data-screen') };
  }, { seed: CUE.injury.seed, actions: inj.actions.slice(0, CUE.injury.at), target: inj.target });
  expect.soft(made, `${where}：シード ${CUE.injury.seed} の injury の data を描いた`).toEqual({ same: true, screen: 'injury' });
  await captureShown(browser);
  await record(browser);
  await browser.locator('#app [data-primary]').tap();
  await waitLog(browser, (l) => l.some((x) => x.screen === 'practice'), 15_000);
  await pause(500);
  const log = await readLog(browser);
  const sounds = await soundsSince(browser);
  const rows = log.filter((x) => x.screen === 'gymrank');
  expect.soft(rows.length > 0 && rows.every((x) => !x.fx.length && !x.marks && !x.live), `${where}：序列の発表に data-fx か演出の目印が立った（捨てたきっかけが残っている）`).toBe(true);
  expect.soft(sounds, `${where}：音（announce は鳴らない）`).toEqual([]);
  expect.soft(moves(log.filter((x) => x.screen !== 'injury')), `${where}：移り変わり`).toEqual(['gymrank', 'practice']);
  expect.soft((await stateNow(browser)) === inj.after2, `${where}：進んだあとの状態がシード ${CUE.injury.seed} の node の道の2つ先と違う`).toBe(true);
  expect.soft([...(await problems(browser)), ...net]).toEqual([]);
});
