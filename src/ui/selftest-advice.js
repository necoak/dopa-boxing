// 引退勧告の画面だけの自己テスト（T-214）。検査用の1枚（dist/index.test.html）にだけ入る。
// 画面の値は進行（Dopa.ui.game）の view.current と Dopa.config から取り、数をここに書かない。
(function () {
  'use strict';
  var Dopa = (globalThis.Dopa = globalThis.Dopa || {});
  var ui = (Dopa.ui = Dopa.ui || {});
  var SCREEN = { screen: 'advice' };

  function text(node) {
    return (node.textContent || '').replace(/\s+/g, ' ').trim();
  }

  function q(root, sel) {
    var n = root.querySelector(sel);
    return n ? text(n) : null;
  }

  ui.registerSelfTest('引退勧告：せりふと見込み・断った回数・練習が view.current のとおり', function (ctx) {
    var R = ui.adviceText;
    var view = ui.game.view();
    var cur = view.current || {};
    var bad = [];
    var line = R.lineOf(view);
    if (q(ctx.root, '[data-said]') !== line.text) bad.push('せりふがジムの種類（' + line.key + '）のものでない');
    if (!R.LINES[view.gym.key]) bad.push('ジムの種類 ' + view.gym.key + ' のせりふがない');
    if (/[0-9０-９]/.test(line.text)) bad.push('せりふに数がある');
    R.rows(Dopa.config, view).forEach(function (r) {
      if (q(ctx.root, '[data-fact="' + r.key + '"] dd') !== r.value) bad.push(r.head + 'が「' + q(ctx.root, '[data-fact="' + r.key + '"] dd') + '」');
    });
    var preset = ctx.params.preset || '';
    var hopeless = !!ctx.root.querySelector('[data-hopeless]');
    if (hopeless !== !!cur.hopeless) bad.push('言い切りが view.current.hopeless と違う');
    var leaves = !!ctx.root.querySelector('[data-note="leaves"]');
    if (leaves !== !!cur.leavesIfRefused) bad.push('ジムを離れることの知らせが view.current.leavesIfRefused と違う');
    // 決まった言い方は config.labels.advice（L14）
    var AL = Dopa.config.labels.advice;
    if (hopeless && q(ctx.root, '[data-hopeless]') !== AL.hopeless) bad.push('言い切りが config の言い方と違う');
    if (leaves && q(ctx.root, '[data-note="leaves"]') !== AL.leavesNext) bad.push('ジムを離れることの知らせが config の言い方と違う');
    if (cur.champion && q(ctx.root, '[data-fact="stay"] dd') !== AL.championStays) bad.push('「' + AL.championStays + '」が出ていない');
    if (cur.champion) {
      if (q(ctx.root, '[data-reason]') !== cur.note) bad.push('王者への勧告の理由が出ていない');
      if (!ctx.root.querySelector('[data-fact="accept"]') || !ctx.root.querySelector('[data-fact="stay"]')) bad.push('受ければ勇退・断っても離れないことが出ていない');
      if (ctx.root.querySelector('[data-fact="chance"]')) bad.push('王者への勧告に見込みが出ている');
    } else if (!ctx.root.querySelector('[data-fact="chance"]')) {
      bad.push('続けた場合の見込みが出ていない');
    }
    if (preset === '' && (cur.refusals !== 0 || cur.champion || cur.hopeless)) bad.push('advice が1回目のふつうの勧告でない');
    if (preset === 'last' && !cur.leavesIfRefused) bad.push('advice:last で次に断っても離れない');
    if (preset === 'hopeless' && !cur.hopeless) bad.push('advice:hopeless で言い切っていない');
    if (preset === 'champion' && !cur.champion) bad.push('advice:champion が王者への勧告でない');
    var all = text(ctx.root);
    ['試合力', '評価', 'ライン'].forEach(function (w) { if (all.indexOf(w) >= 0) bad.push('「' + w + '」が出ている'); });
    return bad.length ? bad.join(' / ') : { ok: true, detail: line.key + '、断った回数 ' + cur.refusals };
  }, SCREEN);

  // ボタン：「断って続ける」（主ボタン、いちばん下、answer no）と「引退する」（上の段、2回押し、answer yes）。「戻る」はない
  ui.registerSelfTest('引退勧告：ボタンの並び', function (ctx) {
    var bad = [];
    var p = ctx.root.querySelector('[data-primary]');
    var btns = ctx.root.querySelectorAll('button');
    if (ctx.root.querySelector('[data-action="back"]')) bad.push('「戻る」が出ている');
    if (btns[btns.length - 1] !== p) bad.push('主ボタンがいちばん下でない');
    if (!p || p.getAttribute('data-action') !== 'refuse') bad.push('主ボタンが「断る」でない');
    var go = ctx.root.querySelector('[data-action="retire"]');
    if (!go || !go.hasAttribute('data-confirm')) bad.push('「引退する」が2回押しでない');
    if (go && go.hasAttribute('data-armed')) bad.push('押していないのに確かめの見た目');
    if (!ui.game.find({ type: 'answer', yes: true }) || !ui.game.find({ type: 'answer', yes: false })) bad.push('actions に answer がない');
    return bad.length ? bad.join(' / ') : { ok: true, detail: btns.length + '個' };
  }, SCREEN);
})();
