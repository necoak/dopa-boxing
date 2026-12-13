// 勇退の画面だけの自己テスト（T-215）。検査用の1枚（dist/index.test.html）にだけ入る。
// 画面の値は進行（Dopa.ui.game）の view.result・イベントから取り、数をここに書かない。
(function () {
  'use strict';
  var Dopa = (globalThis.Dopa = globalThis.Dopa || {});
  var ui = (Dopa.ui = Dopa.ui || {});
  var SCREEN = { screen: 'honor' };

  function text(node) {
    return (node.textContent || '').replace(/\s+/g, ' ').trim();
  }

  function q(root, sel) {
    var n = root.querySelector(sel);
    return n ? text(n) : null;
  }

  // 花道の文、名前、札、最高位、通算の戦績、通算の防衛、年齢が view.result のとおり
  ui.registerSelfTest('勇退：中身が view.result のとおり', function (ctx) {
    var H = ui.honorText;
    var view = ui.game.view();
    var r = view.result || {};
    var retired = H.honorOf(ui.game.events);
    var bad = [];
    if (view.phase !== 'result' || view.ending !== 'honorable') bad.push('勇退の局面でない（' + view.phase + ' / ' + view.ending + '）');
    if (!retired) bad.push('最後の操作のイベントに勇退の retired がない');
    if (q(ctx.root, '[data-name]') !== r.name) bad.push('名前が「' + q(ctx.root, '[data-name]') + '」');
    if (q(ctx.root, '[data-stamp]') !== (retired ? retired.label : r.endingLabel)) bad.push('札が「' + q(ctx.root, '[data-stamp]') + '」');
    if (q(ctx.root, '.notice-lead') !== H.TEXT.lead) bad.push('花道の文がない');
    var want = {
      best: r.bestTitleLabel,
      record: H.recordText(r.record),
      defenses: H.TEXT.times(r.defenses),
      age: H.TEXT.ageOf(r.age),
    };
    Object.keys(want).forEach(function (k) {
      var got = q(ctx.root, '[data-fact="' + k + '"] dd');
      if (got !== want[k]) bad.push(k + ' が「' + got + '」（' + want[k] + '）');
    });
    var title = (r.titles || []).filter(function (t) { return t.key === 'honorable'; })[0];
    if (title && q(ctx.root, '[data-note="title"]') !== H.TEXT.title(title.label)) bad.push('称号の1行がない');
    ['試合力', '評価', 'ライン'].forEach(function (w) { if (text(ctx.root).indexOf(w) >= 0) bad.push('「' + w + '」が出ている'); });
    return bad.length ? bad.join(' / ') : { ok: true, detail: want.best + '、' + want.record + '、防衛' + want.defenses };
  }, SCREEN);

  // ボタンは「次へ」だけ。押すと結果カードへ（押したあとは描き直しで画面が替わるので、押さずに中身だけを見る）
  ui.registerSelfTest('勇退：ボタンは「次へ」だけ', function (ctx) {
    var bad = [];
    var p = ctx.root.querySelector('[data-primary]');
    var btns = ctx.root.querySelectorAll('button');
    if (btns.length !== 1 || btns[0] !== p) bad.push('ボタンが「次へ」だけでない（' + btns.length + '個）');
    if (!p || p.getAttribute('data-action') !== 'next') bad.push('主ボタンが「次へ」でない');
    if (!ui.game.find({ type: 'finish' })) bad.push('局面 result の actions に finish がない');
    return bad.length ? bad.join(' / ') : { ok: true, detail: btns.length + '個' };
  }, SCREEN);
})();
