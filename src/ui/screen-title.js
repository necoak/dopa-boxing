'use strict';
// タイトルの画面（T-201。企画書17節「画面一覧」のタイトル）。
// ロゴ、「ドーパミン・ボクシング」、選手名鑑、遊び方、（前回と同じ設定で）、はじめる、版の表示。
// 「はじめる」が主ボタンで、いちばん下に置く（企画書 V1）。
//
// 「はじめる」は T-203 でつないだ：進行（src/ui/game.js）が新しい state を作り、モード選択へ移る。
// 「選手名鑑」は T-216 でつないだ：選手名鑑（book）へ移る。「遊び方」は T-217 でつないだ：遊び方（howto）へ移る。
// 「前回と同じ設定で」は、いまは見本 returning の中だけで出し（押しても何も起きない）、
// 本物の読み込み（Dopa.ui.store.readLast()）とつなぐのは M3 の T-307。
// 保存の知らせ（T-302）：localStorage が使えない・読めないデータがあったときは、ボタンの上に1行（[data-store-notice="off" / "broken"]。
// 部品は src/ui/store.js の ui.storeNotice）。種類は Dopa.ui.store.status から。見本 store-off・store-broken は localStorage を
// 読まず、起動のときに状態（store.status）だけを入れる（見本と ?screen= では store は読み書きしない）。
// ボタンの文字は「ラベル」なので data-label を付ける（自己テスト「ラベルと項目名が13px以上（U6）」が見る。見た目は変わらない）。
// 版の表示は Dopa.config.version から出す（画面のコードに版の数を書かない）。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});
  const doc = global.document;

  // ボタンの文字（自己テスト src/ui/selftest-title.js もこの名前で探す）
  const LABEL = {
    book: '選手名鑑',
    howto: '遊び方',
    again: '前回と同じ設定で',
    start: 'はじめる',
  };
  ui.titleLabels = LABEL;

  // 保存の知らせの見本 → store.status（T-302）
  const PRESET_STATUS = { 'store-off': 'unavailable', 'store-broken': 'broken' };

  function el(tag, cls, text) {
    const node = doc.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function button(cls, key) {
    const b = el('button', 'btn ' + cls, LABEL[key]);
    b.type = 'button';
    b.setAttribute('data-action', key);
    b.setAttribute('data-label', '');
    return b;
  }

  // リングの絵（ロープ3本と、赤・青のコーナーポスト）。飾りなので読み上げない
  const RING = [
    ['ellipse', { cx: 120, cy: 64, rx: 108, ry: 56, class: 'title-light' }],
    ['rect', { x: 14, y: 100, width: 212, height: 18, rx: 3, class: 'title-apron' }],
    ['rect', { x: 20, y: 30, width: 200, height: 70, class: 'title-canvas' }],
    ['line', { x1: 26, y1: 42, x2: 214, y2: 42, class: 'title-rope title-rope-red' }],
    ['line', { x1: 26, y1: 62, x2: 214, y2: 62, class: 'title-rope title-rope-white' }],
    ['line', { x1: 26, y1: 82, x2: 214, y2: 82, class: 'title-rope title-rope-blue' }],
    ['rect', { x: 16, y: 26, width: 12, height: 80, rx: 3, class: 'title-post-red' }],
    ['rect', { x: 212, y: 26, width: 12, height: 80, rx: 3, class: 'title-post-blue' }],
  ];

  // HTML の構文解析に SVG を作らせる（名前空間の URL を書かずに済む）。中身は上の決まった表だけで、外から来た文字は入れない
  function ringArt() {
    const parts = RING.map(([tag, attrs]) => '<' + tag + Object.keys(attrs).map((k) => ' ' + k + '="' + attrs[k] + '"').join('') + '/>');
    const box = doc.createElement('div');
    box.innerHTML = '<svg class="title-ring" viewBox="0 0 240 124" aria-hidden="true" focusable="false">' + parts.join('') + '</svg>';
    return box.firstChild;
  }

  function render(root, ctx) {
    const config = ctx.config;
    if (!config || !config.version) throw new Error('config が読めていません（Dopa.config.version）');
    // 前回の設定がある人の見た目。いまは見本 returning のときだけ（本物の読み込みは M3 の T-307）
    const returning = ctx.preset === 'returning';
    // 保存の知らせの見本（T-302）：状態だけを入れる
    if (ctx.boot && PRESET_STATUS[ctx.preset] && ui.store) ui.store.status = PRESET_STATUS[ctx.preset];
    const notice = ui.store && ui.storeNotice ? ui.storeNotice.kindOf(ui.store.status) : null;

    const page = el('div', 'title');

    const hero = el('header', 'title-hero');
    const logo = el('div', 'title-logo');
    logo.appendChild(ringArt());
    const h1 = el('h1', 'title-name', 'ドパ拳');
    logo.appendChild(h1);
    hero.appendChild(logo);
    hero.appendChild(el('p', 'title-sub', 'ドーパミン・ボクシング'));
    page.appendChild(hero);

    const menu = el('nav', 'title-menu');
    menu.setAttribute('aria-label', 'メニュー');
    if (notice) menu.appendChild(ui.storeNotice.build(notice));
    const row = el('div', 'title-row');
    const book = button('btn-sub', 'book');
    // 選手名鑑へ（T-216）。名鑑の中身は進行の game.saved（M2 の本物の起動では0人）
    book.addEventListener('click', () => ui.show('book'));
    row.appendChild(book);
    const howto = button('btn-sub', 'howto');
    // 遊び方へ（T-217）。押したときに ui.show を引く（自己テストが差し替えて、移らずに行き先だけを見る）
    howto.addEventListener('click', () => ui.show('howto'));
    row.appendChild(howto);
    menu.appendChild(row);
    if (returning) menu.appendChild(button('btn-again', 'again'));
    const start = button('btn-primary', 'start');
    start.setAttribute('data-primary', '');
    // 進行（src/ui/game.js）が新しい state を作り、その phase（mode）の画面へ移る
    if (ctx.game) start.addEventListener('click', () => ctx.game.start());
    menu.appendChild(start);
    page.appendChild(menu);

    const ver = el('p', 'title-ver', 'ver ' + config.version);
    ver.setAttribute('data-version', '');
    page.appendChild(ver);

    root.appendChild(page);
  }

  ui.registerScreen('title', { render, presets: ['returning', 'store-off', 'store-broken'] });
})(typeof globalThis !== 'undefined' ? globalThis : this);
