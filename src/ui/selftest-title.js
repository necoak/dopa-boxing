'use strict';
// タイトルの画面だけの自己テスト（T-201）。検査用の1枚（dist/index.test.html）にだけ入る。
// 全画面に共通の項目は src/ui/selftest.js、登録口は src/ui/testapi.js。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  function label(node) {
    return (node.textContent || '').replace(/\s+/g, ' ').trim();
  }

  // ボタンがそろっている：選手名鑑・遊び方・はじめる。はじめるが主ボタン（ちょうど1つ）で、いちばん下。
  // 「前回と同じ設定で」は見本 returning（と、?screen= なしで前回の設定が読めるとき）だけあり、はじめるのすぐ上
  ui.registerSelfTest('タイトル：ボタンがそろっている', function (ctx) {
    const buttons = Array.prototype.slice.call(ctx.root.querySelectorAll('button'));
    const names = buttons.map(label);
    for (const want of ['選手名鑑', '遊び方', 'はじめる']) {
      if (names.indexOf(want) < 0) return 'ボタン「' + want + '」がありません（あるもの: ' + names.join('、') + '）';
    }
    const primary = ctx.root.querySelectorAll('[data-primary]');
    if (primary.length !== 1) return '主ボタン（data-primary）が ' + primary.length + '個あります';
    if (label(primary[0]) !== 'はじめる') return '主ボタンが「はじめる」ではありません: ' + label(primary[0]);
    if (ctx.root.querySelector('[data-confirm]')) return '2回押しのボタンがあります';
    // いちばん下：ほかのどのボタンより下にある
    const bottom = primary[0].getBoundingClientRect().top;
    for (const b of buttons) {
      if (b !== primary[0] && b.getBoundingClientRect().bottom > bottom + 1) return '「' + label(b) + '」が「はじめる」より下にあります';
    }
    // 見本 returning、または ?screen= なしの起動で前回の設定が読めるとき（T-309。Dopa.ui.game.titleData）
    const noScreen = !ctx.params || ctx.params.screen === null || ctx.params.screen === undefined;
    const wantLast = (ctx.params && ctx.params.preset === 'returning') || (noScreen && !!(ui.storage && ui.storage.readLast()));
    const last = names.indexOf('前回と同じ設定で');
    if (!wantLast) {
      if (last >= 0) return '前回の設定がないのに「前回と同じ設定で」があります';
      return { ok: true, detail: names.join('、') };
    }
    if (last < 0) return '見本 returning なのに「前回と同じ設定で」がありません';
    // すぐ上：DOM の並びで、はじめるの1つ前のボタン
    if (buttons[buttons.indexOf(primary[0]) - 1] !== buttons[last]) return '「前回と同じ設定で」が「はじめる」のすぐ上にありません';
    return { ok: true, detail: names.join('、') };
  }, { screen: 'title' });

  // 版の表示が config と同じ（「ver 」＋ Dopa.config.version）
  ui.registerSelfTest('タイトル：版の表示が config と同じ', function (ctx) {
    const node = ctx.root.querySelector('[data-version]');
    if (!node) return '版の表示（data-version）がありません';
    const config = Dopa.config;
    if (!config || !config.version) return 'Dopa.config.version が読めません';
    const want = 'ver ' + config.version;
    return label(node) === want || '版の表示が「' + label(node) + '」で、config からは「' + want + '」';
  }, { screen: 'title' });
})(typeof globalThis !== 'undefined' ? globalThis : this);
