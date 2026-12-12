'use strict';
// モード選択の画面だけの自己テスト（T-203）。検査用の1枚（dist/index.test.html）にだけ入る。
// 全画面に共通の項目は src/ui/selftest.js、登録口は src/ui/testapi.js。
// 正は config（Dopa.config.modes の label・note・abilityCap）。画面がそれをそのまま出しているかを見る。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  function text(node) {
    return node ? (node.textContent || '').replace(/\s+/g, ' ').trim() : '';
  }

  // 3つのモードのボタンがそろい、それぞれに config の名前・1行の説明・能力の上限が出ている
  ui.registerSelfTest('モード選択：モードごとに説明と能力の上限が出ている', function (ctx) {
    const modes = Dopa.config && Dopa.config.modes;
    if (!modes || !modes.length) return 'Dopa.config.modes が読めません';
    const cards = ctx.root.querySelectorAll('button[data-mode]');
    if (cards.length !== modes.length) return 'モードのボタンが ' + cards.length + '個（config は ' + modes.length + '個）';
    const seen = [];
    for (const m of modes) {
      const card = ctx.root.querySelector('button[data-mode="' + m.key + '"]');
      if (!card) return '「' + m.label + '」のボタンがありません';
      const label = text(card.querySelector('.mode-card-label'));
      if (label !== m.label) return m.key + ' の名前が「' + label + '」（config は「' + m.label + '」）';
      const note = text(card.querySelector('[data-note]'));
      if (!m.note || note !== m.note) return m.label + ' の説明が「' + note + '」（config は「' + m.note + '」）';
      const cap = text(card.querySelector('[data-cap]'));
      if (cap !== String(m.abilityCap)) return m.label + ' の能力の上限が「' + cap + '」（config は ' + m.abilityCap + '）';
      seen.push(m.label + ' ' + cap);
    }
    return { ok: true, detail: seen.join('、') };
  }, { screen: 'mode' });

  // 主ボタンは「通常」（エンジンの既定のモード＝config の先頭）で、モードのボタンのうちいちばん下。
  // 「戻る」は画面の上の行（どのモードのボタンより上）にあり、主ボタンではない
  ui.registerSelfTest('モード選択：主ボタンは通常でいちばん下、戻るは上の行', function (ctx) {
    const modes = Dopa.config.modes;
    const primary = ctx.root.querySelectorAll('[data-primary]');
    if (primary.length !== 1) return '主ボタンが ' + primary.length + '個';
    if (primary[0].getAttribute('data-mode') !== modes[0].key) return '主ボタンが「' + text(primary[0]) + '」';
    if (text(primary[0].querySelector('.mode-card-label')) !== '通常') return '主ボタンの名前が「通常」ではありません';
    const cards = Array.prototype.slice.call(ctx.root.querySelectorAll('button[data-mode]'));
    const bottom = primary[0].getBoundingClientRect().top;
    for (const c of cards) {
      if (c !== primary[0] && c.getBoundingClientRect().bottom > bottom + 1) return '「' + text(c.querySelector('.mode-card-label')) + '」が主ボタンより下にあります';
    }
    const back = ctx.root.querySelector('button[data-action="back"]');
    if (!back) return '「戻る」がありません';
    if (back.hasAttribute('data-primary')) return '「戻る」が主ボタンになっています';
    const backBottom = back.getBoundingClientRect().bottom;
    for (const c of cards) {
      if (c.getBoundingClientRect().top < backBottom - 1) return '「戻る」がモードのボタンより上の行にありません';
    }
    return { ok: true, detail: '並び: ' + cards.map((c) => text(c.querySelector('.mode-card-label'))).join(' → ') };
  }, { screen: 'mode' });
})(typeof globalThis !== 'undefined' ? globalThis : this);
