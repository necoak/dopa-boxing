// 昇格・ランキングの画面だけの自己テスト（T-212）。検査用の1枚（dist/index.test.html）にだけ入る。
// 画面の値は進行（Dopa.ui.game）の view.current と Dopa.config から取り、数をここに書かない。
(function () {
  'use strict';
  var Dopa = (globalThis.Dopa = globalThis.Dopa || {});
  var ui = (Dopa.ui = Dopa.ui || {});
  var SCREEN = { screen: 'promote' };

  function text(node) {
    return (node.textContent || '').replace(/\s+/g, ' ').trim();
  }

  function q(root, sel) {
    var n = root.querySelector(sel);
    return n ? text(n) : null;
  }

  ui.registerSelfTest('昇格・ランキング：中身が view.current のとおり', function (ctx) {
    var R = ui.promoteText;
    var N = ui.notice;
    var view = ui.game.view();
    var cur = view.current || {};
    var bad = [];
    if (q(ctx.root, '.screen-head') !== R.TEXT.head[cur.kind]) bad.push('見出しが「' + q(ctx.root, '.screen-head') + '」');
    if (cur.kind === 'class') {
      if (q(ctx.root, '[data-from]') !== N.classLabel(Dopa.config, cur.from)) bad.push('前の級が違う');
      if (q(ctx.root, '[data-to]') !== N.classLabel(Dopa.config, cur.to)) bad.push('新しい級が違う');
    }
    if (cur.kind === 'ranked') {
      if (q(ctx.root, '[data-ranker]') !== Dopa.config.career.bestTitleLabels.ranked) bad.push('「' + Dopa.config.career.bestTitleLabels.ranked + '」がない');
      if (q(ctx.root, '[data-rank-pos]') !== R.TEXT.rankPos(cur.rankPos)) bad.push('順位が違う');
    }
    if (cur.kind === 'challenge') {
      var name = N.titleName(Dopa.config, view.boxer.weightClass, cur.title);
      if (q(ctx.root, '[data-title-name]') !== name) bad.push('王座名が「' + q(ctx.root, '[data-title-name]') + '」（' + name + '）');
      if (!ctx.root.querySelector('[data-note="title-next"]')) bad.push('次の期が王座戦になることが出ていない');
      if (!ctx.root.querySelector('[data-fact="fight"]')) bad.push('次の期の試合の行がない');
    }
    var p = ctx.params.preset || '';
    var want = { '': 'class', ranked: 'ranked', challenge: 'challenge' }[p];
    if (want && cur.kind !== want) bad.push('見本の種類が ' + cur.kind);
    var all = text(ctx.root);
    ['試合力', '評価', 'ライン'].forEach(function (w) { if (all.indexOf(w) >= 0) bad.push('「' + w + '」が出ている'); });
    return bad.length ? bad.join(' / ') : { ok: true, detail: cur.kind };
  }, SCREEN);

  ui.registerSelfTest('昇格・ランキング：「次へ」だけ', function (ctx) {
    var bad = [];
    var p = ctx.root.querySelector('[data-primary]');
    if (ctx.root.querySelector('[data-action="back"]')) bad.push('「戻る」が出ている');
    if (!p || p.getAttribute('data-action') !== 'next') bad.push('主ボタンが「次へ」でない');
    if (ctx.root.querySelectorAll('button').length !== 1) bad.push('ボタンが「次へ」だけでない');
    if (!ui.game.find({ type: 'next' })) bad.push('actions に next がない');
    return bad.length ? bad.join(' / ') : { ok: true };
  }, SCREEN);
})();
