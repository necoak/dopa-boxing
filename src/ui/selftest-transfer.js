// 移籍の話の画面だけの自己テスト（T-213）。検査用の1枚（dist/index.test.html）にだけ入る。
// 画面の値は進行（Dopa.ui.game）の view.current と Dopa.config から取り、数をここに書かない。
(function () {
  'use strict';
  var Dopa = (globalThis.Dopa = globalThis.Dopa || {});
  var ui = (Dopa.ui = Dopa.ui || {});
  var SCREEN = { screen: 'transfer' };

  function text(node) {
    return (node.textContent || '').replace(/\s+/g, ' ').trim();
  }

  function q(root, sel) {
    var n = root.querySelector(sel);
    return n ? text(n) : null;
  }

  ui.registerSelfTest('移籍の話：誘ってきたジムと移ったときのことが view と config のとおり', function (ctx) {
    var R = ui.transferText;
    var view = ui.game.view();
    var cur = view.current || {};
    var def = ui.notice.find(Dopa.config.gyms, cur.gym) || {};
    var bad = [];
    if (q(ctx.root, '[data-gym-name]') !== cur.name) bad.push('ジム名が「' + q(ctx.root, '[data-gym-name]') + '」');
    if (q(ctx.root, '[data-gym-kind]') !== cur.label) bad.push('種類が「' + q(ctx.root, '[data-gym-kind]') + '」');
    var stars = ctx.root.querySelectorAll('.transfer-card [data-star]');
    if (stars.length !== 4) bad.push('★が4項目でない（' + stars.length + '）');
    ui.gymText.STAR_KEYS.forEach(function (k) {
      var v = def.stars ? def.stars[k] : null;
      var cell = ctx.root.querySelector('.transfer-card [data-star="' + k + '"] [data-stars]');
      if (typeof v === 'number' && (!cell || cell.getAttribute('data-stars') !== String(v))) bad.push('★' + k + 'が違う');
    });
    R.rows(Dopa.config, view).forEach(function (r) {
      if (q(ctx.root, '[data-fact="' + r.key + '"] dd') !== r.value) bad.push(r.head + 'が「' + q(ctx.root, '[data-fact="' + r.key + '"] dd') + '」');
    });
    if (!ctx.root.querySelector('[data-fact="training"]')) bad.push('移った期の練習が下がることが出ていない');
    if (def.hasRank && !ctx.root.querySelector('[data-fact="rank"]')) bad.push('序列の決め直しが出ていない');
    if (!ctx.root.querySelector('[data-note="keep"]')) bad.push('断っても何も失わないことが出ていない');
    // きっかけの言い方は config.labels.transferAt（L12）
    var atName = Dopa.config.labels.transferAt[cur.at];
    if (!atName || q(ctx.root, '.notice-lead') !== R.TEXT.lead(atName)) bad.push('きっかけが「' + q(ctx.root, '.notice-lead') + '」（config は「' + atName + '」）');
    if ((ctx.params.preset || '') === '' && cur.at !== 'proDebut') bad.push('transfer がプロ転向のときの話でない');
    var all = text(ctx.root);
    ['試合力', '評価', 'ライン'].forEach(function (w) { if (all.indexOf(w) >= 0) bad.push('「' + w + '」が出ている'); });
    return bad.length ? bad.join(' / ') : { ok: true, detail: cur.name + '（' + cur.label + '）' };
  }, SCREEN);

  // ボタン：「断って残る」（主ボタン、いちばん下、answer no）と「移籍する」（上の段、2回押し、answer yes）。「戻る」はない
  ui.registerSelfTest('移籍の話：ボタンの並び', function (ctx) {
    var bad = [];
    var p = ctx.root.querySelector('[data-primary]');
    var btns = ctx.root.querySelectorAll('button');
    if (ctx.root.querySelector('[data-action="back"]')) bad.push('「戻る」が出ている');
    if (btns[btns.length - 1] !== p) bad.push('主ボタンがいちばん下でない');
    if (!p || p.getAttribute('data-action') !== 'stay') bad.push('主ボタンが「断って残る」でない');
    var go = ctx.root.querySelector('[data-action="transfer"]');
    if (!go || !go.hasAttribute('data-confirm')) bad.push('「移籍する」が2回押しでない');
    if (!ui.game.find({ type: 'answer', yes: true }) || !ui.game.find({ type: 'answer', yes: false })) bad.push('actions に answer がない');
    return bad.length ? bad.join(' / ') : { ok: true, detail: btns.length + '個' };
  }, SCREEN);
})();
