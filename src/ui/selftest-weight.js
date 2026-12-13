// 階級選択の画面だけの自己テスト（T-205）。検査用の1枚（dist/index.test.html）にだけ入る。
// 登録口は src/ui/testapi.js、走らせる仕組みと全画面に共通の項目は src/ui/selftest.js。
// 画面の値は進行（Dopa.ui.game）の view・actions と Dopa.config から取り、数をここに書かない。
(function () {
  'use strict';
  var Dopa = (globalThis.Dopa = globalThis.Dopa || {});
  var ui = (Dopa.ui = Dopa.ui || {});
  var SCREEN = { screen: 'weight' };

  function text(node) {
    return (node.textContent || '').replace(/\s+/g, ' ').trim();
  }

  function q(root, sel) {
    var n = root.querySelector(sel);
    return n ? text(n) : null;
  }

  function cards(root) {
    return Array.prototype.slice.call(root.querySelectorAll('.weight-card[data-class]'));
  }

  // view.choices の penalty が何も下げていないか（倍率がどれも1で、相手の強さの上乗せがない。どれも view の値）
  function noPenalty(p) {
    var x = p || {};
    var one = function (v) { return typeof v !== 'number' || v === 1; };
    return one(x.staminaToughnessRate) && one(x.injuryRate) && one(x.powerRate) && !(typeof x.opponentBonus === 'number' && x.opponentBonus > 0);
  }

  // カードが view.choices の順（軽い順）で、階級名・上限体重・3つの違いの棒・適性の印・ずれのペナルティが出ている
  ui.registerSelfTest('階級選択：カードが view.choices の順で、中身がそろっている', function (ctx) {
    var W = ui.weightCards;
    var view = ui.game.view();
    var want = view.choices || [];
    var got = cards(ctx.root);
    var bad = [];
    var free = [];
    if (!want.length || got.length !== want.length) bad.push('カードが ' + got.length + '枚（view は ' + want.length + '枚）');
    want.forEach(function (c, i) {
      var n = got[i];
      if (!n) return;
      if (n.getAttribute('data-class') !== c.key) { bad.push((i + 1) + '枚目が ' + n.getAttribute('data-class') + '（view は ' + c.key + '）'); return; }
      if (q(n, '.wc-name') !== c.label) bad.push(c.key + ' の階級名が違う');
      if (q(n, '[data-limit]') !== c.limitKg + W.TEXT.kg) bad.push(c.key + ' の上限体重が違う');
      var bars = Array.prototype.slice.call(n.querySelectorAll('[data-bar]')).map(function (b) { return b.getAttribute('data-bar'); });
      if (bars.join(',') !== 'depth,worldWall,koRate') bad.push(c.key + ' の3つの違いの棒が ' + bars.join(','));
      var mark = n.querySelector('[data-mark]');
      if (!mark || mark.getAttribute('data-mark') !== W.markOf(c)) bad.push(c.key + ' の印が違う');
      if (!!c.fit !== n.classList.contains('is-fit')) bad.push(c.key + ' の適性の見た目が違う');
      var pen = q(n, '[data-penalty]');
      if (pen !== W.penaltyText(Dopa.config, c).replace(/\s+/g, ' ').trim()) bad.push(c.key + ' のペナルティの1行が違う');
      // 「ペナルティなし」と出すのは、view の penalty が何も下げていないときだけ（減量の達人の減量など。判定は view の値で、
      // ルールを画面に書かない）。view が何か下げているのに「なし」と出ていたら不合格。逆も同じ
      var none = noPenalty(c.penalty);
      if (!none && pen === W.TEXT.penaltyNone) bad.push(c.key + ' は view にペナルティがあるのに「なし」と出ている');
      if (none && pen !== W.TEXT.penaltyNone) bad.push(c.key + ' は view にペナルティがないのに「' + pen + '」と出ている');
      if (!c.fit && none) free.push(c.key);
    });
    var detail = got.length + '枚、適性 ' + want.filter(function (c) { return c.fit; }).length + '枚' + (free.length ? '、適性でなくペナルティなし ' + free.join('・') : '');
    return bad.length ? bad.join(' / ') : { ok: true, detail: detail };
  }, SCREEN);

  // 主ボタンは適性階級のカード（2つあるときは軽いほう）。カードはどれも actions にある chooseWeightClass
  ui.registerSelfTest('階級選択：主ボタンが適性階級（軽いほう）のカード', function (ctx) {
    var view = ui.game.view();
    var fit = (view.choices || []).filter(function (c) { return c.fit; });
    var primary = ctx.root.querySelector('[data-primary]');
    if (!fit.length) return '適性の階級がない';
    if (!primary) return '主ボタンがない';
    if (primary.getAttribute('data-class') !== fit[0].key) return '主ボタンが ' + primary.getAttribute('data-class') + '（求めるのは ' + fit[0].key + '）';
    var bad = cards(ctx.root).filter(function (n) {
      return !ui.game.find({ type: 'chooseWeightClass', weightClass: n.getAttribute('data-class') });
    });
    if (bad.length) return 'actions にない階級のカード: ' + bad.map(function (n) { return n.getAttribute('data-class'); }).join(',');
    return { ok: true, detail: '主ボタン ' + fit[0].label };
  }, SCREEN);

  // 身長・リーチと適性階級（階級名）が view のとおり。「戻る」がある。内部の点数（評価、試合力）と「ライン」を出さない（U9）
  ui.registerSelfTest('階級選択：身長・リーチ・適性階級と「戻る」が出ていて、内部の点数を出さない', function (ctx) {
    var W = ui.weightCards;
    var view = ui.game.view();
    var bad = [];
    if (q(ctx.root, '[data-height]') !== view.boxer.height + W.TEXT.cm) bad.push('身長が違う');
    if (q(ctx.root, '[data-reach]') !== view.boxer.reach + W.TEXT.cm) bad.push('リーチが違う');
    var fit = (view.boxer.fitClasses || []).map(function (k) {
      var c = (Dopa.config.weightClasses || []).filter(function (x) { return x.key === k; })[0];
      return c ? c.label : '?';
    }).join(W.TEXT.sep);
    if (q(ctx.root, '[data-fit]') !== fit) bad.push('適性階級が「' + q(ctx.root, '[data-fit]') + '」（求めるのは「' + fit + '」）');
    if (!ctx.root.querySelector('[data-action="back"]')) bad.push('「戻る」がない');
    var all = text(ctx.root);
    ['試合力', '評価', 'ライン'].forEach(function (w) { if (all.indexOf(w) >= 0) bad.push('「' + w + '」が出ている'); });
    return bad.length ? bad.join(' / ') : { ok: true, detail: view.boxer.height + 'cm、' + fit };
  }, SCREEN);
})();
