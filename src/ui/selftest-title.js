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

  // 音と振動の切り替え（T-403。docs/api.md 9節 title の目印）：ちょうど1つ。data-sound が data の sound と合い
  // （見本 sound-off は 'off'、?screen=title の既定と見本 returning は config.sound.initial、?screen= なしの起動は Dopa.ui.sound.enabled()）、
  // aria-pressed が合い、文字が config.sound の言葉（label と states）。主ボタンでも2回押しでもない
  ui.registerSelfTest('タイトル：音と振動の切り替えが1つで、設定と合う', function (ctx) {
    const config = Dopa.config;
    if (!config || !config.sound || !config.sound.states) return 'Dopa.config.sound が読めません';
    const toggles = ctx.root.querySelectorAll('[data-action="sound"]');
    if (toggles.length !== 1) return '切り替え（data-action="sound"）が ' + toggles.length + '個あります';
    const t = toggles[0];
    if (t.tagName !== 'BUTTON') return '切り替えがボタンではありません: ' + t.tagName;
    if (t.hasAttribute('data-primary')) return '切り替えが主ボタンになっています';
    if (t.hasAttribute('data-confirm')) return '切り替えが2回押しになっています';
    const p = ctx.params || {};
    const noScreen = p.screen === null || p.screen === undefined;
    let want;
    if (p.preset === 'sound-off') want = 'off';
    else if (noScreen) want = ui.sound && ui.sound.enabled() ? 'on' : 'off';
    else want = config.sound.initial;
    const got = t.getAttribute('data-sound');
    if (got !== want) return 'data-sound が「' + got + '」で、data からは「' + want + '」';
    const pressed = want === 'on' ? 'true' : 'false';
    if (t.getAttribute('aria-pressed') !== pressed) return 'aria-pressed が「' + t.getAttribute('aria-pressed') + '」で、「' + pressed + '」のはず';
    const text = label(t);
    const wantText = config.sound.label + ' ' + config.sound.states[want];
    if (text.replace(/\s+/g, '') !== wantText.replace(/\s+/g, '')) return '切り替えの文字が「' + text + '」で、config からは「' + wantText + '」';
    return { ok: true, detail: got + '：' + text };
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
