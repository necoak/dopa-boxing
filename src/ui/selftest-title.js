// タイトルの画面だけの自己テスト（T-201。T-203 で「はじめる」をつないだのに合わせて直した）。検査用の1枚（dist/index.test.html）にだけ入る。
// 登録口は src/ui/testapi.js、走らせる仕組みと全画面に共通の項目は src/ui/selftest.js。
(function () {
  'use strict';
  var Dopa = (globalThis.Dopa = globalThis.Dopa || {});
  var ui = (Dopa.ui = Dopa.ui || {});
  var SCREEN = { screen: 'title' };

  function text(node) {
    return (node.textContent || '').replace(/\s+/g, ' ').trim();
  }

  function buttons(root) {
    return Array.prototype.slice.call(root.querySelectorAll('button'));
  }

  function find(root, label) {
    return buttons(root).filter(function (b) { return text(b) === label; });
  }

  // 出るはずのボタンが1つずつある。「前回と同じ設定で」は見本 returning のときだけ
  ui.registerSelfTest('タイトル：ボタンがそろっている', function (ctx) {
    var L = ui.titleLabels;
    if (!L) return 'ui.titleLabels がありません';
    var returning = ctx.params && ctx.params.preset === 'returning';
    var want = [L.book, L.howto, L.start];
    if (returning) want.push(L.again);
    var bad = [];
    want.forEach(function (label) {
      var n = find(ctx.root, label).length;
      if (n !== 1) bad.push('「' + label + '」が ' + n + '個');
    });
    if (!returning && find(ctx.root, L.again).length !== 0) bad.push('見本 returning でないのに「' + L.again + '」がある');
    var total = buttons(ctx.root).length;
    if (total !== want.length) bad.push('ボタンが ' + total + '個（求めるのは ' + want.length + '個）');
    return bad.length ? bad.join(' / ') : { ok: true, detail: want.join('・') };
  }, SCREEN);

  // 主ボタンはちょうど1つで「はじめる」。いちばん下にあり、見本 returning では「前回と同じ設定で」がすぐ上にある
  ui.registerSelfTest('タイトル：「はじめる」が主ボタンでいちばん下', function (ctx) {
    var L = ui.titleLabels;
    var primary = ctx.root.querySelectorAll('[data-primary]');
    if (primary.length !== 1) return '主ボタン（data-primary）が ' + primary.length + '個';
    if (text(primary[0]) !== L.start) return '主ボタンが「' + text(primary[0]) + '」';
    var list = buttons(ctx.root).map(function (b) { return { b: b, r: b.getBoundingClientRect() }; });
    list.sort(function (a, c) { return a.r.bottom - c.r.bottom; });
    var last = list[list.length - 1];
    if (last.b !== primary[0]) return 'いちばん下が「' + text(last.b) + '」';
    if (list.length > 1 && list[list.length - 2].r.bottom > last.r.top + 1) return '「' + L.start + '」と上のボタンが重なっている';
    if (ctx.params && ctx.params.preset === 'returning') {
      var above = list[list.length - 2];
      if (!above || text(above.b) !== L.again) return '「' + L.start + '」のすぐ上が「' + (above ? text(above.b) : 'なし') + '」';
    }
    return { ok: true, detail: '下から ' + list.slice().reverse().map(function (x) { return text(x.b); }).join('・') };
  }, SCREEN);

  // 保存の知らせ（T-302）：見本 store-off は [data-store-notice="off"]、store-broken は "broken" が1つ、ほかの見本と ?screen=title
  // には出ない（見本と ?screen= は保存を読まない）。文字は ui.storeNotice.TEXT のとおり。ボタンより上にあり、横にはみ出さない
  ui.registerSelfTest('タイトル：保存の知らせ', function (ctx) {
    var preset = ctx.params && ctx.params.preset;
    var want = preset === 'store-off' ? 'off' : preset === 'store-broken' ? 'broken' : null;
    var notes = ctx.root.querySelectorAll('[data-store-notice]');
    if (!want) return notes.length ? '知らせが出ている（' + notes[0].getAttribute('data-store-notice') + '）' : { ok: true, detail: '知らせなし' };
    if (notes.length !== 1) return '知らせが ' + notes.length + '個';
    var n = notes[0];
    if (n.getAttribute('data-store-notice') !== want) return '知らせの種類が ' + n.getAttribute('data-store-notice') + '（求めるのは ' + want + '）';
    var words = ui.storeNotice.TEXT[want].join('');
    if (text(n) !== words) return '知らせが「' + text(n) + '」';
    var r = n.getBoundingClientRect();
    var first = buttons(ctx.root)[0];
    if (first && r.bottom > first.getBoundingClientRect().top + 1) return '知らせがボタンに重なる・ボタンより下にある';
    var page = ctx.root.getBoundingClientRect();
    if (r.left < page.left - 1 || r.right > page.right + 1) return '知らせが横にはみ出す';
    return { ok: true, detail: want + '「' + words + '」' };
  }, SCREEN);

  // 版の表示が config と同じ（画面のコードに版の数を書かない）
  ui.registerSelfTest('タイトル：版の表示が config と同じ', function (ctx) {
    var v = Dopa.config && Dopa.config.version;
    if (!v) return 'Dopa.config.version がありません';
    var node = ctx.root.querySelector('[data-version]');
    if (!node) return '版の表示（data-version）がありません';
    var want = 'ver ' + v;
    return text(node) === want || '版の表示が「' + text(node) + '」（求めるのは「' + want + '」）';
  }, SCREEN);

  // ロゴと副題
  ui.registerSelfTest('タイトル：ロゴと副題がある', function (ctx) {
    var h1 = ctx.root.querySelector('h1');
    if (!h1 || text(h1) !== 'ドパ拳') return 'ロゴ「ドパ拳」がありません';
    var sub = ctx.root.querySelector('.title-sub');
    if (!sub || text(sub) !== 'ドーパミン・ボクシング') return '副題「ドーパミン・ボクシング」がありません';
    return true;
  }, SCREEN);

  // 「はじめる」は T-203、「選手名鑑」は T-216 でつないだ（押すとモード選択・選手名鑑へ移る。e2e の流れのテストが確かめる。
  // ここで押すと撮る画面が変わるので押さない）。「前回と同じ設定で」（M3 の T-307）は、まだつながない：
  // 押しても画面は変わらず、例外も出ない。押したあとに描き直されていないこと（#app の中身が同じ要素のまま）と、画面名が変わらないことを見る。
  // 「遊び方」（T-217 でつないだ）は、次の項目で ui.show を差し替えて確かめるので、ここでは押さない
  ui.registerSelfTest('タイトル：「はじめる」「選手名鑑」「遊び方」のほかは押しても画面が変わらない', function (ctx) {
    var L = ui.titleLabels;
    var before = ctx.root.firstElementChild;
    var screen = ctx.root.getAttribute('data-screen');
    var targets = buttons(ctx.root).filter(function (b) { return text(b) !== L.start && text(b) !== L.book && text(b) !== L.howto; });
    var errors = [];
    var onError = function (e) { errors.push(e.message || String(e)); };
    window.addEventListener('error', onError);
    try {
      targets.forEach(function (b) { b.click(); });
    } finally {
      window.removeEventListener('error', onError);
    }
    if (errors.length) return '例外: ' + errors.join(' / ');
    if (ctx.root.firstElementChild !== before) return '押したら #app の中身が変わった';
    if (ctx.root.getAttribute('data-screen') !== screen) return '押したら画面が ' + ctx.root.getAttribute('data-screen') + ' になった';
    return { ok: true, detail: targets.length ? targets.map(text).join('・') + ' を押した' : '押すボタンなし' };
  }, SCREEN);

  // 「遊び方」を押すと howto へ移る（T-217）。ui.show を一時だけ差し替えて、移らずに行き先だけを見る（撮る画面を変えない）
  ui.registerSelfTest('タイトル：「遊び方」の行き先が howto', function (ctx) {
    var L = ui.titleLabels;
    var b = find(ctx.root, L.howto)[0];
    if (!b) return '「' + L.howto + '」がありません';
    if (!ui.hasScreen('howto')) return '行き先の画面 howto が登録されていません';
    var show = ui.show;
    var calls = [];
    ui.show = function (name) { calls.push(name); };
    try {
      b.click();
    } finally {
      ui.show = show;
    }
    if (calls.length !== 1 || calls[0] !== 'howto') return 'ui.show の呼び出しが [' + calls.join(', ') + ']（求めるのは [howto]）';
    if (ctx.root.getAttribute('data-screen') !== 'title') return '押したら画面が ' + ctx.root.getAttribute('data-screen') + ' になった';
    return { ok: true, detail: 'ui.show(howto)' };
  }, SCREEN);

  // 「はじめる」が進行につながっている（押さずに確かめる：進行 Dopa.ui.game があり、いまは state を持っていない）
  ui.registerSelfTest('タイトル：進行がある（「はじめる」の行き先）', function () {
    var game = ui.game;
    if (!game || typeof game.start !== 'function') return '進行（Dopa.ui.game.start）がありません';
    if (game.state) return 'タイトルなのに進行が state を持っている（phase ' + game.state.phase + '）';
    if (!ui.hasScreen('mode')) return '行き先の画面 mode が登録されていません';
    if (!ui.hasScreen('book')) return '「選手名鑑」の行き先の画面 book が登録されていません';
    return { ok: true, detail: 'game.start と mode・book 画面がある' };
  }, SCREEN);
})();
