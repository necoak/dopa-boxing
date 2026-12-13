// 節目のまとめの画面だけの自己テスト（T-212）。検査用の1枚（dist/index.test.html）にだけ入る。
// 画面の値は進行（Dopa.ui.game）の view.current と Dopa.config から取り、数をここに書かない。
(function () {
  'use strict';
  var Dopa = (globalThis.Dopa = globalThis.Dopa || {});
  var ui = (Dopa.ui = Dopa.ui || {});
  var SCREEN = { screen: 'milestone' };

  function text(node) {
    return (node.textContent || '').replace(/\s+/g, ' ').trim();
  }

  function q(root, sel) {
    var n = root.querySelector(sel);
    return n ? text(n) : null;
  }

  // 克服・開眼・継承の行が、view.current の順と数のとおりで、種類ごとに札が違う。継承には先輩の名前。成長型は名前と時期ごとの倍率
  ui.registerSelfTest('節目のまとめ：克服・開眼・継承・成長型を見分けて出す', function (ctx) {
    var M = ui.milestoneText;
    var cur = ui.game.view().current || {};
    var want = M.rows(Dopa.config, cur);
    var got = ctx.root.querySelectorAll('.ms-row');
    var bad = [];
    if (got.length !== want.length) bad.push('行が ' + got.length + '（view は ' + want.length + '）');
    want.forEach(function (w, i) {
      var g = got[i];
      if (!g) return;
      if (g.getAttribute('data-kind') !== w.kind) bad.push((i + 1) + '行目の種類が ' + g.getAttribute('data-kind'));
      var tag = g.querySelector('[data-tag]');
      if (!tag || text(tag) !== M.TEXT.tag[w.kind]) bad.push((i + 1) + '行目の札が違う');
      if (text(g.querySelector('[data-perk-name]')) !== w.perk.label) bad.push((i + 1) + '行目の名前が違う');
      if (text(g.querySelector('[data-perk-note]')) !== w.perk.note) bad.push((i + 1) + '行目の説明が違う');
      var who = g.querySelector('[data-senior-name]');
      if (w.kind === 'inherited' && (!who || text(who) !== w.from)) bad.push((i + 1) + '行目に先輩の名前がない');
      if (w.kind !== 'inherited' && who) bad.push((i + 1) + '行目に先輩の名前がある');
    });
    var colors = {};
    Array.prototype.forEach.call(ctx.root.querySelectorAll('[data-tag]'), function (t) {
      colors[t.getAttribute('data-tag')] = getComputedStyle(t).backgroundColor;
    });
    var seen = {};
    Object.keys(colors).forEach(function (k) {
      if (seen[colors[k]]) bad.push(k + ' と ' + seen[colors[k]] + ' の札が同じ色');
      seen[colors[k]] = k;
    });
    var g = ctx.root.querySelector('[data-growth-type]');
    if (cur.growthType) {
      var def = ui.notice.find(Dopa.config.growthTypes, cur.growthType);
      if (!g) bad.push('成長型の判明が出ていない');
      else {
        if (text(g.querySelector('[data-growth-name]')) !== def.label) bad.push('成長型の名前が違う');
        // 1行は config.growthTypes の note、時期の名前と並びは config.labels.growthStages（L10）
        if (text(g.querySelector('[data-growth-note]')) !== def.note) bad.push('どの時期に伸びる型かの1行が config の note と違う');
        var stageNodes = g.querySelectorAll('[data-stage]');
        if (stageNodes.length !== Object.keys(def.byStage).length) bad.push('時期ごとの倍率の数が違う');
        var wantStages = Dopa.config.labels.growthStages.filter(function (st) { return typeof def.byStage[st.key] === 'number'; });
        Array.prototype.forEach.call(stageNodes, function (n, i) {
          var st = wantStages[i];
          if (!st || n.getAttribute('data-stage') !== st.key || text(n.querySelector('.ms-stage-label')) !== st.label) bad.push((i + 1) + '番目の時期が config の並び・名前と違う');
        });
      }
    } else if (g) bad.push('成長型が判明していないのに出ている');
    // どの節目か（config.labels.milestones。L9）
    var atName = Dopa.config.labels.milestones[cur.at];
    var leadText = q(ctx.root, '.notice-lead');
    if (atName ? leadText !== M.TEXT.lead(atName) : leadText !== M.TEXT.leadPlain) bad.push('節目の言い方が「' + leadText + '」');
    var p = ctx.params.preset || '';
    if (p === '' && (want.length !== 0 || !cur.growthType)) bad.push('milestone が成長型の判明だけでない');
    if (p === 'many') {
      ['overcome', 'gained', 'inherited'].forEach(function (k) { if (!ctx.root.querySelector('.ms-' + k)) bad.push('milestone:many に ' + k + ' がない'); });
      if (want.length < 3) bad.push('milestone:many が3件未満');
    }
    return bad.length ? bad.join(' / ') : { ok: true, detail: want.map(function (w) { return M.TEXT.tag[w.kind]; }).concat(cur.growthType ? [M.TEXT.tag.growth] : []).join('・') };
  }, SCREEN);

  ui.registerSelfTest('節目のまとめ：「次へ」だけ', function (ctx) {
    var bad = [];
    var p = ctx.root.querySelector('[data-primary]');
    if (ctx.root.querySelector('[data-action="back"]')) bad.push('「戻る」が出ている');
    if (!p || p.getAttribute('data-action') !== 'next') bad.push('主ボタンが「次へ」でない');
    if (ctx.root.querySelectorAll('button').length !== 1) bad.push('ボタンが「次へ」だけでない');
    if (!ui.game.find({ type: 'next' })) bad.push('actions に next がない');
    return bad.length ? bad.join(' / ') : { ok: true };
  }, SCREEN);
})();
