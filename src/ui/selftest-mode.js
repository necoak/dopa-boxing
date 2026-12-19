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

  // 説明の文の折れ（T-415。持ち越しの3 の残り。D-124 (4)）：モードの説明（data-note）が折れない箱（Dopa.ui.parts.phrases の
  // ふつうの形。行を詰める形 phrases-fill ではない）に分かれ、箱をつなぐと文のまま。箱（読点・句点の区切りと語のまとまりの小箱）が
  // 箱の中で2行に折れていない（1行の幅より長い箱は除く。WebKit の「ドクタース/トップ」を作らない。T-410 と同じ項目）。
  // 説明の文が2行になっても、主ボタンが画面の下にはみ出さない（1画面に収まる。企画書 V1）
  ui.registerSelfTest('モード選択：説明の文が折れない箱に分かれ、箱の中で折れず、主ボタンが画面に収まる', function (ctx) {
    const root = ctx.root;
    const notes = Array.prototype.slice.call(root.querySelectorAll('button[data-mode] [data-note]'));
    if (!notes.length) return '説明の文が見つかりません';
    for (const n of notes) {
      const ph = n.querySelector('.phrases');
      if (!ph) return '折れない箱になっていない説明：' + text(n).slice(0, 20);
      if (ph.textContent !== n.textContent) return '箱をつなぐと説明と違います：' + text(n).slice(0, 20);
      if (ph.classList.contains('phrases-fill')) return '説明が行を詰める形（phrases-fill）になっています：' + text(n).slice(0, 20);
    }
    const r = ui.phraseProblems(root);
    if (r.bad.length) return r.bad.slice(0, 5).join(' / ') + (r.bad.length > 5 ? ' ほか' + (r.bad.length - 5) + '件' : '');
    const primary = root.querySelector('[data-primary]');
    if (!primary) return '主ボタンがありません';
    const bottom = primary.getBoundingClientRect().bottom;
    if (bottom > window.innerHeight + 1) return '主ボタンが画面の下にはみ出しています（' + Math.round(bottom) + ' > ' + window.innerHeight + '）';
    // 説明ごとの行の数（読点・句点の箱の上端の数。detail に出すだけ）
    const lines = notes.map((n) => new Set(Array.prototype.map.call(n.querySelectorAll('.phrase'), (p) => Math.round(p.getBoundingClientRect().top))).size);
    return { ok: true, detail: '説明' + notes.length + '・箱' + r.boxes + '（1行より長い箱 ' + r.long + '）・行の数 ' + lines.join('/') + '・主ボタンの下端 ' + Math.round(bottom) + '／' + window.innerHeight };
  }, { screen: 'mode' });
})(typeof globalThis !== 'undefined' ? globalThis : this);
