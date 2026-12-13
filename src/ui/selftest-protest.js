// プロテストの画面だけの自己テスト（T-212）。検査用の1枚（dist/index.test.html）にだけ入る。
// 画面の値は進行（Dopa.ui.game）の view.current と Dopa.config から取り、数をここに書かない。
(function () {
  'use strict';
  var Dopa = (globalThis.Dopa = globalThis.Dopa || {});
  var ui = (Dopa.ui = Dopa.ui || {});
  var SCREEN = { screen: 'protest' };

  function text(node) {
    return (node.textContent || '').replace(/\s+/g, ' ').trim();
  }

  function q(root, sel) {
    var n = root.querySelector(sel);
    return n ? text(n) : null;
  }

  // 合否の札と、合格・免除なら始まる級、免除なら理由、不合格なら総合・必要な総合・何回目か
  ui.registerSelfTest('プロテスト：合否と中身が view.current のとおり', function (ctx) {
    var R = ui.protestText;
    var N = ui.notice;
    var cur = ui.game.view().current || {};
    var kind = R.kindOf(cur);
    var bad = [];
    if (q(ctx.root, '[data-stamp]') !== R.TEXT.verdict[kind]) bad.push('札が「' + q(ctx.root, '[data-stamp]') + '」');
    if (kind !== 'fail') {
      var start = R.TEXT.startFrom(N.classLabel(Dopa.config, cur.startClass));
      if (q(ctx.root, '[data-fact="start"] dd') !== start) bad.push('始まる級が「' + q(ctx.root, '[data-fact="start"] dd') + '」（' + start + '）');
    }
    if (kind === 'exempt') {
      var rec = R.recordLabel(Dopa.config, cur.license);
      if (!rec || q(ctx.root, '[data-fact="record"] dd') !== rec) bad.push('免除の理由が「' + q(ctx.root, '[data-fact="record"] dd') + '」');
    }
    if (kind === 'fail') {
      if (q(ctx.root, '[data-fact="total"] dd') !== String(cur.total)) bad.push('総合が違う');
      if (q(ctx.root, '[data-fact="need"] dd') !== String(cur.need)) bad.push('合格に必要な総合が違う');
      if (q(ctx.root, '[data-fact="attempts"] dd') !== R.TEXT.attemptsOf(cur.attempts, cur.maxAttempts)) bad.push('何回目かが違う');
    }
    var p = ctx.params.preset || '';
    if (p === '' && kind !== 'pass') bad.push('protest が合格でない');
    if (p === 'exempt' && (kind !== 'exempt' || cur.startClass !== 'b')) bad.push('protest:exempt が B級からの免除でない');
    if (p === 'fail' && (kind !== 'fail' || !cur.ask)) bad.push('protest:fail が受け直せる不合格でない');
    var all = text(ctx.root);
    ['試合力', '評価', 'ライン'].forEach(function (w) { if (all.indexOf(w) >= 0) bad.push('「' + w + '」が出ている'); });
    return bad.length ? bad.join(' / ') : { ok: true, detail: R.TEXT.verdict[kind] };
  }, SCREEN);

  // ボタン：受け直せる不合格は「もう一度受ける」（主ボタン、いちばん下、answer yes）と「あきらめる」（上の段、2回押し）。
  // ほかは「次へ」（next）だけ。「戻る」はない
  ui.registerSelfTest('プロテスト：ボタンの並び', function (ctx) {
    var cur = ui.game.view().current || {};
    var bad = [];
    var p = ctx.root.querySelector('[data-primary]');
    var btns = ctx.root.querySelectorAll('button');
    if (ctx.root.querySelector('[data-action="back"]')) bad.push('「戻る」が出ている');
    if (btns[btns.length - 1] !== p) bad.push('主ボタンがいちばん下でない');
    if (!cur.passed && cur.ask) {
      if (!p || p.getAttribute('data-action') !== 'retake') bad.push('主ボタンが「もう一度受ける」でない');
      var give = ctx.root.querySelector('[data-action="giveup"]');
      if (!give || !give.hasAttribute('data-confirm')) bad.push('「あきらめる」が2回押しでない');
      if (!ui.game.find({ type: 'answer', yes: true }) || !ui.game.find({ type: 'answer', yes: false })) bad.push('actions に answer がない');
    } else {
      if (!p || p.getAttribute('data-action') !== 'next') bad.push('主ボタンが「次へ」でない');
      if (btns.length !== 1) bad.push('ボタンが「次へ」だけでない');
      if (!ui.game.find({ type: 'next' })) bad.push('actions に next がない');
    }
    return bad.length ? bad.join(' / ') : { ok: true, detail: btns.length + '個' };
  }, SCREEN);
})();
