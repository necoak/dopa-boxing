'use strict';
// タイトル画面（T-201。企画書17節「画面一覧」のタイトル）。
// ロゴ、副題、版、ボタン「選手名鑑」「遊び方」「前回と同じ設定で」（前回の設定があるときだけ）「はじめる」。
// 「はじめる」が主ボタンで、いちばん下（企画書 V1）。
// T-203：「はじめる」で新しいゲームを始める（src/ui/game.js の ui.game.start → 局面 mode の画面）。
// 「選手名鑑」（T-216）「遊び方」（T-217）「前回と同じ設定で」（M3 の T-302）はまだつながない。押しても何も起きない。
// 行き先は data-action に名前だけ置く（book・howto・again・start）。ボタンは共通の部品（src/ui/parts.js）。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});
  const doc = global.document;

  // リングの飾り（赤コーナー・青コーナーの柱とロープ3本）。文字は持たない
  const RING = [
    ['rect', { class: 'title-ring-floor', x: 8, y: 92, width: 304, height: 16, rx: 3 }],
    ['rect', { class: 'title-ring-post title-ring-red', x: 14, y: 14, width: 12, height: 80, rx: 3 }],
    ['rect', { class: 'title-ring-post title-ring-blue', x: 294, y: 14, width: 12, height: 80, rx: 3 }],
    ['line', { class: 'title-ring-rope title-ring-rope-red', x1: 26, y1: 26, x2: 294, y2: 26 }],
    ['line', { class: 'title-ring-rope', x1: 26, y1: 50, x2: 294, y2: 50 }],
    ['line', { class: 'title-ring-rope title-ring-rope-blue', x1: 26, y1: 74, x2: 294, y2: 74 }],
  ];

  const el = (tag, cls, text) => ui.parts.el(tag, cls, text);

  // SVG は HTML の解析に作らせる（名前空間の URL を成果物に書かない。CLAUDE.md「外部通信の禁止」）
  function ring() {
    const parts = RING.map(([tag, attrs]) => {
      const a = Object.keys(attrs).map((k) => k + '="' + attrs[k] + '"').join(' ');
      return '<' + tag + ' ' + a + '/>';
    });
    const holder = doc.createElement('div');
    holder.innerHTML = '<svg class="title-ring" viewBox="0 0 320 112" aria-hidden="true" focusable="false">' + parts.join('') + '</svg>';
    return holder.firstChild;
  }

  function button(label, action, cls, onClick) {
    return ui.parts.button(label, { action, cls, onClick });
  }

  // 「はじめる」：新しいゲームを始める（seed は ?seed= があればそれ。src/ui/game.js）
  function start() {
    ui.game.start();
  }

  function render(root, ctx) {
    const config = ctx.config;
    if (!config || !config.version) throw new Error('Dopa.config.version が読めません');

    const screen = el('section', 'screen title');

    const hero = el('div', 'title-hero');
    const logo = el('h1', 'title-logo');
    logo.setAttribute('aria-label', 'ドパ拳');
    logo.appendChild(el('span', 'title-logo-dopa', 'ドパ'));
    logo.appendChild(el('span', 'title-logo-ken', '拳'));
    hero.appendChild(logo);
    hero.appendChild(el('p', 'title-sub', 'ドーパミン・ボクシング'));
    hero.appendChild(ring());
    hero.appendChild(el('p', 'title-ver', 'ver ' + config.version));
    screen.appendChild(hero);

    const menu = el('div', 'title-menu');
    const row = el('div', 'title-row');
    row.appendChild(button('選手名鑑', 'book'));
    row.appendChild(button('遊び方', 'howto'));
    menu.appendChild(row);
    // 前回の設定があるときだけ（M2 では見本 returning の中だけ。本物の読み込みは M3 の T-302）
    if (ctx.props.returning) menu.appendChild(button('前回と同じ設定で', 'again', 'title-btn-again'));
    const go = button('はじめる', 'start', 'btn-primary', start);
    go.setAttribute('data-primary', '');
    menu.appendChild(go);
    screen.appendChild(menu);

    root.appendChild(screen);
  }

  ui.registerScreen('title', {
    render,
    presets: {
      returning: { returning: true },
    },
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
