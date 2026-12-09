// モード選択（mode）だけの自己テスト（T-203）。検査用の1枚（dist/index.test.html）にだけ入る。
// 登録口は src/ui/testapi.js、走らせる仕組みと全画面に共通の項目は src/ui/selftest.js。
// 比べる値は、進行（src/ui/game.js の ui.game.context()）がエンジンから読んだ view と actions（数をここに書かない）。
(function () {
  'use strict';
  var Dopa = (globalThis.Dopa = globalThis.Dopa || {});
  var ui = Dopa.ui;
  var OPTS = { screen: 'mode' };

  function label(node) {
    return node ? (node.textContent || '').replace(/\s+/g, ' ').trim() : '';
  }

  function modeButtons(root) {
    return Array.prototype.slice.call(root.querySelectorAll('button[data-mode]'));
  }

  function game() {
    var g = ui.game && ui.game.context();
    if (!g) throw new Error('進行（ui.game.context()）がありません');
    return g;
  }

  ui.registerSelfTest('モードのボタンが view.choices とそろっている（名前・説明・能力の上限）', function (ctx) {
    var choices = game().view.choices || [];
    if (!choices.length) return 'view.choices が空です';
    // 主ボタン（先頭）をいちばん下に置くので、画面の並びは choices の逆
    var want = choices.slice().reverse();
    var got = modeButtons(ctx.root);
    if (got.length !== want.length) return 'ボタンが ' + got.length + '個（choices は ' + want.length + '個）';
    var bad = [];
    want.forEach(function (c, i) {
      var b = got[i];
      if (b.getAttribute('data-mode') !== c.key) bad.push((i + 1) + '番目が ' + b.getAttribute('data-mode') + '（求めるのは ' + c.key + '）');
      if (label(b.querySelector('.mode-name')) !== c.label) bad.push(c.key + ' の名前「' + label(b.querySelector('.mode-name')) + '」');
      if (label(b.querySelector('.mode-note')) !== c.note) bad.push(c.key + ' の説明「' + label(b.querySelector('.mode-note')) + '」');
      if (label(b.querySelector('.mode-cap-value')) !== String(c.abilityCap)) bad.push(c.key + ' の能力の上限「' + label(b.querySelector('.mode-cap-value')) + '」');
      if (label(b.querySelector('.mode-cap-label')) !== '能力の上限') bad.push(c.key + ' に「能力の上限」がない');
    });
    if (bad.length) return bad.join(' / ');
    return { ok: true, detail: got.map(function (b) { return label(b.querySelector('.mode-name')) + ' ' + label(b.querySelector('.mode-cap-value')); }).join('、') };
  }, OPTS);

  ui.registerSelfTest('ボタンは actions にある chooseMode だけ', function (ctx) {
    var g = game();
    var bad = modeButtons(ctx.root).filter(function (b) {
      return !g.can({ type: 'chooseMode', mode: b.getAttribute('data-mode') });
    });
    if (bad.length) return 'actions にないモード: ' + bad.map(function (b) { return b.getAttribute('data-mode'); }).join('、');
    var others = Array.prototype.slice.call(ctx.root.querySelectorAll('button')).filter(function (b) {
      return !b.hasAttribute('data-mode') && b.getAttribute('data-action') !== 'back';
    });
    if (others.length) return 'モードと「戻る」のほかにボタンがある: ' + others.map(label).join('、');
    return { ok: true, detail: modeButtons(ctx.root).length + '個' };
  }, OPTS);

  ui.registerSelfTest('主ボタンは choices の先頭（通常）で、いちばん下', function (ctx) {
    var choices = game().view.choices || [];
    var primary = ctx.root.querySelectorAll('[data-primary]');
    if (primary.length !== 1) return '主ボタンが ' + primary.length + '個';
    var p = primary[0];
    if (!choices.length || p.getAttribute('data-mode') !== choices[0].key) return '主ボタンが ' + p.getAttribute('data-mode') + '（求めるのは ' + (choices[0] && choices[0].key) + '）';
    var bottom = p.getBoundingClientRect().bottom;
    var below = Array.prototype.slice.call(ctx.root.querySelectorAll('button')).filter(function (b) {
      return b !== p && b.getBoundingClientRect().bottom >= bottom - 1;
    });
    if (below.length) return '主ボタンと同じ高さか下にボタンがある: ' + below.map(label).join('、');
    return { ok: true, detail: '主ボタン「' + label(p.querySelector('.mode-name')) + '」' };
  }, OPTS);

  ui.registerSelfTest('「戻る」が画面の上の行にある', function (ctx) {
    var back = ctx.root.querySelector('.page-head button[data-action="back"]');
    if (!back || label(back) !== '戻る') return '上の行に「戻る」がありません';
    var b = back.getBoundingClientRect();
    var low = modeButtons(ctx.root).filter(function (m) { return m.getBoundingClientRect().top < b.bottom - 1; });
    if (low.length) return '「戻る」より上か横にモードのボタンがある';
    return { ok: true, detail: '縦位置 ' + Math.round(b.top) + '〜' + Math.round(b.bottom) };
  }, OPTS);

  // 完了条件1：rejected が返ったら画面を変えず、例外も console.error も出さない。
  // 受け付けられない操作を進行に渡す（知らないモード、mode の局面では出せない next・spin・back）
  ui.registerSelfTest('受け付けられない操作では画面も局面も変わらない', function (ctx) {
    var before = ctx.root.innerHTML;
    var screen = ctx.root.getAttribute('data-screen');
    var errors = [];
    var orig = console.error;
    var results = [];
    console.error = function () { errors.push(Array.prototype.slice.call(arguments).join(' ')); };
    try {
      [{ type: 'chooseMode', mode: 'zzz' }, { type: 'next' }, { type: 'spin' }, { type: 'back' }, null].forEach(function (a) {
        results.push(ui.game.act(a));
      });
    } finally {
      console.error = orig;
    }
    if (errors.length) return 'console.error: ' + errors.join(' / ');
    var accepted = results.filter(function (r) { return !r || r.ok !== false; });
    if (accepted.length) return '受け付けられた操作がある';
    if (ui.game.phase() !== 'mode') return '局面が変わりました: ' + ui.game.phase();
    if (ctx.root.getAttribute('data-screen') !== screen || ctx.root.innerHTML !== before) return '画面が変わりました';
    return { ok: true, detail: results.map(function (r) { return r.reason; }).join('、') };
  }, OPTS);
})();
