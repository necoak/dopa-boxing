// 王座を獲ったあとの選択の画面だけの自己テスト（T-214）。検査用の1枚（dist/index.test.html）にだけ入る。
// 画面の値は進行（Dopa.ui.game）の view と Dopa.config から取り、数をここに書かない。
(function () {
  'use strict';
  var Dopa = (globalThis.Dopa = globalThis.Dopa || {});
  var ui = (Dopa.ui = Dopa.ui || {});
  var SCREEN = { screen: 'titlechoice' };

  function text(node) {
    return (node.textContent || '').replace(/\s+/g, ' ').trim();
  }

  function q(root, sel) {
    var n = root.querySelector(sel);
    return n ? text(n) : null;
  }

  ui.registerSelfTest('王座の選択：いまの王座・防衛の回数と、勝率の目安が view のとおり', function (ctx) {
    var R = ui.titlechoiceText;
    var view = ui.game.view();
    var bad = [];
    var name = ui.notice.titleName(Dopa.config, view.boxer.weightClass, view.career.title);
    if (q(ctx.root, '[data-title-name]') !== name) bad.push('王座名が「' + q(ctx.root, '[data-title-name]') + '」');
    var def = ctx.root.querySelector('[data-defenses]');
    if (!def || def.getAttribute('data-defenses') !== String(view.career.defenses)) bad.push('防衛の回数が view と違う');
    var odds = R.odds(Dopa.config, view);
    var boxes = ctx.root.querySelectorAll('[data-odds]');
    if (boxes.length !== odds.length) bad.push('目安の箱が ' + boxes.length + '個（' + odds.length + '個のはず）');
    odds.forEach(function (o) {
      var box = ctx.root.querySelector('[data-odds="' + o.key + '"]');
      if (!box) return bad.push(o.key + ' の目安がない');
      if (q(box, '[data-chance]') !== R.pct(o.chance)) bad.push(o.key + ' の目安が「' + q(box, '[data-chance]') + '」');
      if (q(box, '[data-strength]') !== o.strength) bad.push(o.key + ' の相手の強さが「' + q(box, '[data-strength]') + '」');
    });
    if (R.choiceOf(view, 'moveUp') && boxes.length < 2) bad.push('防衛戦と上の王座戦が並んでいない');
    if (boxes.length === 2) {
      var a = boxes[0].getBoundingClientRect();
      var b = boxes[1].getBoundingClientRect();
      if (Math.abs(a.top - b.top) > 1) bad.push('2つの目安が横に並んでいない');
    }
    var all = text(ctx.root);
    ['試合力', '評価', 'ライン'].forEach(function (w) { if (all.indexOf(w) >= 0) bad.push('「' + w + '」が出ている'); });
    return bad.length ? bad.join(' / ') : { ok: true, detail: name + '、' + odds.map(function (o) { return o.key + ' ' + R.pct(o.chance); }).join('・') };
  }, SCREEN);

  // ボタン：view.choices にあるものだけ。「防衛戦に出る」が主ボタンでいちばん下。返上と勇退は2回押し、階級は1回押し
  ui.registerSelfTest('王座の選択：ボタンは view.choices のとおりで、並びと押し方が決まりどおり', function (ctx) {
    var view = ui.game.view();
    var keys = (view.choices || []).map(function (c) { return c.key; });
    var btns = Array.prototype.slice.call(ctx.root.querySelectorAll('button'));
    var acts = btns.map(function (b) { return b.getAttribute('data-action'); });
    var bad = [];
    if (acts.slice().sort().join(',') !== keys.slice().sort().join(',')) bad.push('ボタン ' + acts.join(',') + ' が選択肢 ' + keys.join(',') + ' と違う');
    var p = ctx.root.querySelector('[data-primary]');
    if (!p || p.getAttribute('data-action') !== 'defend') bad.push('主ボタンが「防衛戦に出る」でない');
    if (btns[btns.length - 1] !== p) bad.push('主ボタンがいちばん下でない');
    ['moveUp', 'retire'].forEach(function (k) {
      var b = ctx.root.querySelector('[data-action="' + k + '"]');
      if (b && !b.hasAttribute('data-confirm')) bad.push(k + ' が2回押しでない');
    });
    var cc = ctx.root.querySelector('[data-action="changeClass"]');
    if (cc && cc.hasAttribute('data-confirm')) bad.push('階級を変えるが2回押しになっている');
    if (ctx.root.querySelector('[data-action="back"]')) bad.push('「戻る」が出ている');
    var preset = ctx.params.preset || '';
    if (preset === '' && keys.length !== 4) bad.push('titlechoice の選択肢が4つでない');
    if (preset === 'three' && (keys.length !== 3 || keys.indexOf('retire') >= 0)) bad.push('titlechoice:three に勇退がある');
    if (preset === 'confirm') {
      var r = ctx.root.querySelector('[data-action="retire"]');
      if (!r || !r.hasAttribute('data-armed')) bad.push('「勇退する」が確かめの見た目でない');
      if (ctx.root.querySelectorAll('[data-armed]').length !== 1) bad.push('確かめの見た目が1つでない');
    } else if (ctx.root.querySelector('[data-armed]')) {
      bad.push('押していないのに確かめの見た目がある');
    }
    return bad.length ? bad.join(' / ') : { ok: true, detail: acts.join(',') };
  }, SCREEN);
})();
