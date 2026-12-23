'use strict';
// モード選択の画面だけの自己テスト（T-203）。検査用の1枚（dist/index.test.html）にだけ入る。
// 全画面に共通の項目は src/ui/selftest.js、登録口は src/ui/testapi.js。
// 正は config（Dopa.config.modes の label・note。M6 の T-612 で abilityCap の項目を消した）。画面がそれをそのまま出しているかを見る。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = Dopa.ui,
    text = ui.textOf,
    test = (name, fn) => ui.registerSelfTest(name, fn, { screen: 'mode' }),
    ok = ui.ok,
    q = ui.q,
    qa = ui.qa;

  // モードのボタンが config.modes の数（M6 で通常・接待の2つ）だけそろい、それぞれに config の名前と1行の説明が出ている。
  // 能力の上限の字は出さない（M6 の T-612。モードの abilityCap はなくなり、能力の上限は選手ごとの素質の天井になった。D-144 (8)）。
  // 前のモード（config.legacyModes の「旧接待」）は選べないので、ボタンも名前も出ない
  test('モード選択：モードごとに名前と1行の説明が出て、能力の上限と前のモードは出ない', function (ctx) {
    const modes = Dopa.config && Dopa.config.modes;
    if (!modes || !modes.length) return 'Dopa.config.modes が読めません';
    const cards = qa(ctx.root, 'button[data-mode]');
    if (cards.length !== modes.length) return 'モードのボタンが ' + cards.length + '個（config は ' + modes.length + '個）';
    const seen = [];
    for (const m of modes) {
      const card = q(ctx.root, 'button[data-mode="' + m.key + '"]');
      if (!card) return '「' + m.label + '」のボタンがありません';
      const label = text(q(card, '.mode-card-label'));
      if (label !== m.label) return m.key + ' の名前が「' + label + '」（config は「' + m.label + '」）';
      const note = text(q(card, '[data-note]'));
      if (!m.note || note !== m.note) return m.label + ' の説明が「' + note + '」（config は「' + m.note + '」）';
      // ボタンの字は名前と説明だけ（上限の数などを足していない）
      if (text(card).replace(/ /g, '') !== (label + note).replace(/ /g, '')) return m.label + ' のボタンに名前と説明のほかの字があります：' + text(card);
      seen.push(m.label);
    }
    const all = text(ctx.root);
    if (q(ctx.root, '[data-cap]') || all.indexOf('上限') >= 0) return '能力の上限が出ています';
    for (const old of Dopa.config.legacyModes || []) {
      if (q(ctx.root, 'button[data-mode="' + old.key + '"]')) return '前のモード ' + old.key + ' のボタンがあります';
      if (all.indexOf(old.label) >= 0) return '前のモードの名前「' + old.label + '」が出ています';
    }
    return ok(seen.join('・'));
  });

  // 主ボタンは「通常」（エンジンの既定のモード＝config の先頭）で、モードのボタンのうちいちばん下。
  // 「戻る」は画面の上の行（どのモードのボタンより上）にあり、主ボタンではない
  test('モード選択：主ボタンは通常でいちばん下、戻るは上の行', function (ctx) {
    const modes = Dopa.config.modes;
    const primary = ui.primaryOne(ctx.root);
    if (typeof primary === 'string') return primary;
    if (primary[0].getAttribute('data-mode') !== modes[0].key) return '主ボタンが「' + text(primary[0]) + '」';
    if (text(q(primary[0], '.mode-card-label')) !== '通常') return '主ボタンの名前が「通常」ではありません';
    const cards = Array.prototype.slice.call(qa(ctx.root, 'button[data-mode]'));
    const bottom = primary[0].getBoundingClientRect().top;
    for (const c of cards) {
      if (c !== primary[0] && c.getBoundingClientRect().bottom > bottom + 1) return '「' + text(q(c, '.mode-card-label')) + '」が主ボタンより下にあります';
    }
    const back = q(ctx.root, 'button[data-action="back"]');
    if (!back) return '「戻る」がありません';
    if (back.hasAttribute('data-primary')) return '「戻る」が主ボタンになっています';
    const backBottom = back.getBoundingClientRect().bottom;
    for (const c of cards) {
      if (c.getBoundingClientRect().top < backBottom - 1) return '「戻る」がモードのボタンより上の行にありません';
    }
    return ok('並び: ' + cards.map((c) => text(q(c, '.mode-card-label'))).join(' → '));
  });

  // 説明の文の折れ（T-415。持ち越しの3 の残り。D-124 (4)）：モードの説明（data-note）が折れない箱（Dopa.ui.parts.phrases の
  // ふつうの形。行を詰める形 phrases-fill ではない）に分かれ、箱をつなぐと文のまま。箱（読点・句点の区切りと語のまとまりの小箱）が
  // 箱の中で2行に折れていない（1行の幅より長い箱は除く。WebKit の「ドクタース/トップ」を作らない。T-410 と同じ項目）。
  // 説明の文が2行になっても、主ボタンが画面の下にはみ出さない（1画面に収まる。企画書 V1）
  test('モード選択：説明の文が折れない箱に分かれ、箱の中で折れず、主ボタンが画面に収まる', function (ctx) {
    const root = ctx.root;
    const notes = Array.prototype.slice.call(qa(root, 'button[data-mode] [data-note]'));
    if (!notes.length) return '説明の文が見つかりません';
    for (const n of notes) {
      const ph = q(n, '.phrases');
      if (!ph) return '折れない箱になっていない説明：' + text(n).slice(0, 20);
      if (ph.textContent !== n.textContent) return '箱をつなぐと説明と違います：' + text(n).slice(0, 20);
      if (ph.classList.contains('phrases-fill')) return '説明が行を詰める形（phrases-fill）になっています：' + text(n).slice(0, 20);
    }
    const r = ui.phraseProblems(root);
    if (r.bad.length) return r.bad.slice(0, 5).join(' / ') + (r.bad.length > 5 ? ' ほか' + (r.bad.length - 5) + '件' : '');
    const primary = q(root, '[data-primary]');
    if (!primary) return '主ボタンがありません';
    const bottom = primary.getBoundingClientRect().bottom;
    if (bottom > window.innerHeight + 1) return '主ボタンが画面の下にはみ出しています（' + Math.round(bottom) + ' > ' + window.innerHeight + '）';
    // 説明ごとの行の数（読点・句点の箱の上端の数。detail に出すだけ）
    const lines = notes.map((n) => new Set(Array.prototype.map.call(qa(n, '.phrase'), (p) => Math.round(p.getBoundingClientRect().top))).size);
    return ok('説明' + notes.length + '・箱' + r.boxes + '（1行より長い箱 ' + r.long + '）・行の数 ' + lines.join('/') + '・主ボタンの下端 ' + Math.round(bottom) + '／' + window.innerHeight);
  });
})(globalThis);
