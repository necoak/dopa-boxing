// タイトル画面（title）だけの自己テスト（T-201。T-203 で「ボタンを押しても画面が変わらない」を「選手名鑑」「遊び方」だけにした）。検査用の1枚（dist/index.test.html）にだけ入る。
// 登録口は src/ui/testapi.js、走らせる仕組みと全画面に共通の項目は src/ui/selftest.js。
(function () {
  'use strict';
  var Dopa = (globalThis.Dopa = globalThis.Dopa || {});
  var ui = Dopa.ui;
  var OPTS = { screen: 'title' };

  function label(node) {
    return (node.textContent || '').replace(/\s+/g, ' ').trim();
  }

  function buttons(root) {
    return Array.prototype.slice.call(root.querySelectorAll('button'));
  }

  // 見本 returning のときだけ「前回と同じ設定で」がある
  function wantLabels(ctx) {
    var list = ['選手名鑑', '遊び方'];
    if (ctx.params && ctx.params.preset === 'returning') list.push('前回と同じ設定で');
    list.push('はじめる');
    return list;
  }

  ui.registerSelfTest('タイトルのボタンがそろっている', function (ctx) {
    var got = buttons(ctx.root).map(label);
    var want = wantLabels(ctx);
    if (got.join('|') !== want.join('|')) return '並びが違います: ' + got.join('、') + '（求めるのは ' + want.join('、') + '）';
    var primary = ctx.root.querySelectorAll('[data-primary]');
    if (primary.length !== 1 || label(primary[0]) !== 'はじめる') return '主ボタンが「はじめる」1つではありません';
    return { ok: true, detail: got.join('、') };
  }, OPTS);

  ui.registerSelfTest('「はじめる」がいちばん下で、「前回と同じ設定で」がそのすぐ上', function (ctx) {
    var list = buttons(ctx.root);
    var start = list.filter(function (b) { return label(b) === 'はじめる'; })[0];
    if (!start) return '「はじめる」がありません';
    var bottom = start.getBoundingClientRect().bottom;
    for (var i = 0; i < list.length; i++) {
      if (list[i] !== start && list[i].getBoundingClientRect().bottom >= bottom - 1) return '「' + label(list[i]) + '」が「はじめる」と同じ高さか下にあります';
    }
    var again = list.filter(function (b) { return label(b) === '前回と同じ設定で'; })[0];
    if (again) {
      var a = again.getBoundingClientRect();
      var s = start.getBoundingClientRect();
      var between = list.some(function (b) {
        var r = b.getBoundingClientRect();
        return b !== start && b !== again && r.top >= a.bottom - 1 && r.bottom <= s.top + 1;
      });
      if (a.bottom > s.top + 1 || between) return '「前回と同じ設定で」が「はじめる」のすぐ上にありません';
    }
    return { ok: true, detail: again ? '「前回と同じ設定で」→「はじめる」' : '「はじめる」がいちばん下' };
  }, OPTS);

  ui.registerSelfTest('版の表示が config と同じ', function (ctx) {
    var node = ctx.root.querySelector('.title-ver');
    if (!node) return '版の表示がありません';
    var want = 'ver ' + Dopa.config.version;
    return { ok: label(node) === want, detail: label(node) + '（config: ' + want + '）' };
  }, OPTS);

  ui.registerSelfTest('ロゴと副題が出ている', function (ctx) {
    var logo = ctx.root.querySelector('.title-logo');
    var sub = ctx.root.querySelector('.title-sub');
    if (!logo || label(logo) !== 'ドパ拳') return 'ロゴ「ドパ拳」がありません';
    if (!sub || label(sub) !== 'ドーパミン・ボクシング') return '副題「ドーパミン・ボクシング」がありません';
    return { ok: true, detail: 'ロゴ「' + label(logo) + '」、副題「' + label(sub) + '」' };
  }, OPTS);

  // 「選手名鑑」（T-216）と「遊び方」（T-217）はまだつながない。押しても画面が変わらず、例外も console.error も出ない。
  // 「はじめる」の行き先（mode）は、e2e の流れのテストで確かめる（押すと画面が移るので、ここでは押さない。T-203）
  ui.registerSelfTest('「選手名鑑」「遊び方」を押しても画面が変わらない（行き先は T-216・T-217）', function (ctx) {
    var targets = buttons(ctx.root).filter(function (b) {
      var t = label(b);
      return t === '選手名鑑' || t === '遊び方';
    });
    if (targets.length !== 2) return '「選手名鑑」「遊び方」がそろっていません（' + targets.length + '個）';
    var before = ctx.root.innerHTML;
    var screen = ctx.root.getAttribute('data-screen');
    var errors = [];
    var orig = console.error;
    console.error = function () { errors.push(Array.prototype.slice.call(arguments).join(' ')); };
    try {
      targets.forEach(function (b) { b.click(); });
    } finally {
      console.error = orig;
    }
    if (errors.length) return 'console.error: ' + errors.join(' / ');
    if (ctx.root.getAttribute('data-screen') !== screen || ctx.root.innerHTML !== before) return '押したら画面が変わりました';
    return { ok: true, detail: targets.map(label).join('、') + 'を押した' };
  }, OPTS);
})();
