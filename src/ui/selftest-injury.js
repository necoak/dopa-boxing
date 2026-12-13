// 怪我の知らせの画面だけの自己テスト（T-213）。検査用の1枚（dist/index.test.html）にだけ入る。
// 画面の値は進行（Dopa.ui.game）の view・イベントと Dopa.config から取り、数をここに書かない。
(function () {
  'use strict';
  var Dopa = (globalThis.Dopa = globalThis.Dopa || {});
  var ui = (Dopa.ui = Dopa.ui || {});
  var SCREEN = { screen: 'injury' };

  function text(node) {
    return (node.textContent || '').replace(/\s+/g, ' ').trim();
  }

  function q(root, sel) {
    var n = root.querySelector(sel);
    return n ? text(n) : null;
  }

  // config.injury.labels の具体的な言い方と、イベント・view.current の note が画面に出ていない（CLAUDE.md、PO の決定）
  function noteWords() {
    var out = [];
    var labels = (Dopa.config.injury || {}).labels || {};
    Object.keys(labels).forEach(function (k) { if (labels[k]) out.push(labels[k]); });
    var cur = ui.game.view().current || {};
    if (cur.note) out.push(cur.note);
    (ui.game.events || []).forEach(function (e) { if (e && e.type === 'injury' && e.note) out.push(e.note); });
    return out;
  }

  ui.registerSelfTest('怪我の知らせ：怪我の言い方は重さとドクターストップだけ', function (ctx) {
    var all = text(ctx.root);
    var bad = [];
    noteWords().forEach(function (w) { if (all.indexOf(w) >= 0) bad.push('具体的な言い方「' + w + '」が出ている'); });
    ['試合力', '評価', 'ライン'].forEach(function (w) { if (all.indexOf(w) >= 0) bad.push('「' + w + '」が出ている'); });
    return bad.length ? bad.join(' / ') : { ok: true, detail: q(ctx.root, '[data-stamp]') };
  }, SCREEN);

  // 中傷：札は view.current.label、効き方は view.condition と config のとおり。重傷：ドクターストップ、引退、名鑑に残らない
  ui.registerSelfTest('怪我の知らせ：中身が view とイベントのとおり', function (ctx) {
    var R = ui.injuryText;
    var view = ui.game.view();
    var stop = view.phase === 'result' ? R.stopOf(ui.game.events) : null;
    var p = ctx.params.preset || '';
    var bad = [];
    if (stop) {
      if (p !== 'stop') bad.push('ドクターストップが injury:stop 以外で出ている');
      if (q(ctx.root, '[data-stamp]') !== stop.retired.label) bad.push('札が「' + q(ctx.root, '[data-stamp]') + '」');
      if (!stop.injury || q(ctx.root, '[data-fact="injury"] dd') !== stop.injury.label) bad.push('怪我の重さが違う');
      if (q(ctx.root, '[data-fact="career"] dd') !== R.TEXT.stop.retire) bad.push('引退になることが出ていない');
      if (stop.retired.saved || q(ctx.root, '[data-fact="book"] dd') !== R.TEXT.stop.notSaved) bad.push('名鑑に残らないことが出ていない');
      if (ctx.root.querySelector('[data-note="recovery"]')) bad.push('重傷に回復力の1行が出ている');
      if (q(ctx.root, '[data-note="stop"]') !== Dopa.config.labels.injury.stopNote) bad.push('結びの1行が config の言い方と違う');
    } else {
      var cur = view.current || {};
      if (p === 'stop') bad.push('injury:stop がドクターストップでない');
      if (p === '' && cur.severity !== 'mid') bad.push('injury が中傷でない');
      if (q(ctx.root, '[data-stamp]') !== cur.label) bad.push('札が「' + q(ctx.root, '[data-stamp]') + '」（' + cur.label + '）');
      var want = R.midRows(Dopa.config, view);
      want.forEach(function (r) {
        if (q(ctx.root, '[data-fact="' + r.key + '"] dd') !== r.value) bad.push(r.head + 'が「' + q(ctx.root, '[data-fact="' + r.key + '"] dd') + '」（' + r.value + '）');
      });
      if (ctx.root.querySelectorAll('[data-fact]').length !== want.length) bad.push('効き方の行の数が違う');
      if (p === '' && (!ctx.root.querySelector('[data-fact="fight"]') || !ctx.root.querySelector('[data-fact="training"]'))) bad.push('次の期の試合と練習の行がない');
      if (q(ctx.root, '[data-note="recovery"]') !== Dopa.config.labels.injury.recovery) bad.push('回復力の1行が config の言い方と違う');
      if (q(ctx.root, '.notice-lead') !== Dopa.config.labels.injury.lead) bad.push('導入の1行が config の言い方と違う');
    }
    return bad.length ? bad.join(' / ') : { ok: true, detail: stop ? 'ドクターストップ' : (view.current || {}).label };
  }, SCREEN);

  // ボタン：「次へ」（主ボタン）だけ。「戻る」はない。中傷は actions に next がある
  ui.registerSelfTest('怪我の知らせ：ボタンは「次へ」だけ', function (ctx) {
    var bad = [];
    var p = ctx.root.querySelector('[data-primary]');
    var btns = ctx.root.querySelectorAll('button');
    if (btns.length !== 1 || btns[0] !== p) bad.push('ボタンが「次へ」だけでない（' + btns.length + '個）');
    if (!p || p.getAttribute('data-action') !== 'next') bad.push('主ボタンが「次へ」でない');
    if (ui.game.view().phase === 'injury' && !ui.game.find({ type: 'next' })) bad.push('actions に next がない');
    return bad.length ? bad.join(' / ') : { ok: true, detail: btns.length + '個' };
  }, SCREEN);
})();
