// 階級の変更（classchange）だけの自己テスト（T-205）。検査用の1枚（dist/index.test.html）にだけ入る。
// 登録口は src/ui/testapi.js、走らせる仕組みと全画面に共通の項目は src/ui/selftest.js。
// 比べる値は、進行（src/ui/game.js の ui.game.context()）がエンジンから読んだ view と Dopa.config（数をここに書かない）。
(function () {
  'use strict';
  var Dopa = (globalThis.Dopa = globalThis.Dopa || {});
  var ui = Dopa.ui;
  var OPTS = { screen: 'classchange' };

  function text(node) {
    return node ? (node.textContent || '').replace(/\s+/g, ' ').trim() : '';
  }

  function view() {
    var g = ui.game && ui.game.context();
    if (!g) throw new Error('進行（ui.game.context()）がありません');
    return g.view;
  }

  function cards(root) {
    return Array.prototype.slice.call(root.querySelectorAll('.wcard[data-weight]'));
  }

  function vacate(v) {
    return !!(v.current && v.current.at === 'titleVacate');
  }

  ui.registerSelfTest('いまの階級に印があり、押せない。ほかの階級は view.choices の順で押せる', function (ctx) {
    var v = view();
    var got = cards(ctx.root);
    if (got.length !== v.choices.length) return 'カードが ' + got.length + '枚（view は ' + v.choices.length + '）';
    var bad = [];
    v.choices.forEach(function (c, i) {
      var node = got[i];
      var isCur = c.key === v.boxer.weightClass;
      if (node.getAttribute('data-weight') !== c.key) bad.push((i + 1) + '枚目が ' + node.getAttribute('data-weight'));
      if (isCur !== node.hasAttribute('data-current')) bad.push(c.key + ' のいまの印が' + (isCur ? 'ない' : 'ある'));
      if (isCur && (node.tagName === 'BUTTON' || text(node.querySelector('.wcard-badge-current')) !== 'いまの階級')) bad.push(c.key + '（いま）が押せるか、印の文字が違う');
      if (!isCur && node.tagName !== 'BUTTON') bad.push(c.key + ' が押せない');
    });
    if (ctx.root.querySelectorAll('[data-current]').length !== 1) bad.push('いまの印が1つではない');
    if (bad.length) return bad.join(' / ');
    return { ok: true, detail: 'いま ' + v.boxer.weightClassLabel + '、' + got.map(function (n) { return text(n.querySelector('.wcard-name')); }).join('・') };
  }, OPTS);

  ui.registerSelfTest('変えた期の練習の倍率（config.classShift）と、残りの回数が出ている', function (ctx) {
    var v = view();
    var shift = Dopa.config.classShift;
    var rate = text(ctx.root.querySelector('.cc-info-rate'));
    var left = text(ctx.root.querySelector('.cc-info-left'));
    var bad = [];
    if (rate.indexOf('練習') < 0 || rate.indexOf('×' + shift.changeTrainingRate) < 0) bad.push('練習の倍率が「' + rate + '」');
    var remain = shift.maxChanges - v.career.classChanges;
    if (left.indexOf('残り' + remain + '回') !== 0) bad.push('残りの回数が「' + left + '」（残り' + remain + '回）');
    if (left.indexOf(shift.maxChanges + '回まで') < 0) bad.push('1プレイの上限がない');
    if (bad.length) return bad.join(' / ');
    return { ok: true, detail: rate + '、' + left };
  }, OPTS);

  ui.registerSelfTest('「変えない」が主ボタンでいちばん下（cancel）', function (ctx) {
    var primary = ctx.root.querySelectorAll('[data-primary]');
    if (primary.length !== 1 || text(primary[0]) !== '変えない') return '主ボタンが「変えない」1つではない';
    if (primary[0].getAttribute('data-action') !== 'cancel') return '主ボタンの行き先が cancel でない';
    var bottom = primary[0].getBoundingClientRect().bottom;
    var below = Array.prototype.slice.call(ctx.root.querySelectorAll('button')).filter(function (b) {
      return b !== primary[0] && b.getBoundingClientRect().bottom >= bottom - 1;
    });
    if (below.length) return '「変えない」と同じ高さか下に ' + below.map(text).join('、');
    if (!ui.game.context().can({ type: 'cancel' })) return 'actions に cancel がない';
    if (ctx.root.querySelector('.page-head button[data-action="back"]')) return '「戻る」がある（1期目が始まったあと）';
    return { ok: true, detail: '変えないの下端 ' + Math.round(bottom) + 'px' };
  }, OPTS);

  ui.registerSelfTest('王座の返上を伴うときだけ、注意を出してカードを2回押しにする', function (ctx) {
    var v = view();
    var vac = vacate(v);
    var warn = ctx.root.querySelector('.cc-warn[data-warning="titleVacate"]');
    var bad = [];
    if (vac && (!warn || text(warn).indexOf(v.career.titleLabel) < 0 || text(warn).indexOf('返上') < 0)) bad.push('返上の注意がない（「' + text(warn) + '」）');
    if (!vac && warn) bad.push('返上でないのに注意がある');
    cards(ctx.root).forEach(function (node) {
      if (node.hasAttribute('data-current')) return;
      if (vac !== node.hasAttribute('data-confirm')) bad.push(node.getAttribute('data-weight') + ' の2回押しの目印が' + (vac ? 'ない' : 'ある'));
    });
    if (bad.length) return bad.join(' / ');
    return { ok: true, detail: vac ? '返上：' + text(warn) : '返上なし（1回押し）' };
  }, OPTS);

  // 2回押しの1回目：押しても局面も状態も変わらず、確かめの見た目になる。ほかのカードを押すと確かめが移る。
  // 確かめたあとは画面を描き直して、押す前の見た目に戻す（2回目は押さない。押すと階級が変わる）
  ui.registerSelfTest('2回押しの1回目では変わらず、確かめの見た目になる（返上のときだけ）', function (ctx) {
    var v = view();
    if (!vacate(v)) return { ok: true, detail: '返上でないので見ない' };
    var targets = cards(ctx.root).filter(function (n) { return !n.hasAttribute('data-current'); });
    if (targets.length < 2) return '押せるカードが ' + targets.length + '枚';
    var before = JSON.stringify(ui.game.context().state());
    var bad = [];
    targets[0].click();
    if (ui.game.phase() !== 'classChange') bad.push('1回目で局面が ' + ui.game.phase() + ' になった');
    else {
      if (JSON.stringify(ui.game.context().state()) !== before) bad.push('1回目で状態が変わった');
      if (!targets[0].hasAttribute('data-armed') || !targets[0].querySelector('.wcard-badge-armed')) bad.push('1回目で確かめの見た目にならない');
      targets[1].click();
      if (ui.game.phase() !== 'classChange') bad.push('別のカードの1回目で局面が変わった');
      if (targets[0].hasAttribute('data-armed') || !targets[1].hasAttribute('data-armed')) bad.push('確かめが別のカードに移らない');
    }
    ui.show('classchange', { preset: document.documentElement.getAttribute('data-preset') });
    if (bad.length) return bad.join(' / ');
    return { ok: true, detail: targets[0].getAttribute('data-weight') + '→' + targets[1].getAttribute('data-weight') + ' で確かめが移る' };
  }, OPTS);
})();
