// 階級の変更の画面だけの自己テスト（T-205）。検査用の1枚（dist/index.test.html）にだけ入る。
// 登録口は src/ui/testapi.js、走らせる仕組みと全画面に共通の項目は src/ui/selftest.js。
// 画面の値は進行（Dopa.ui.game）の view・actions と Dopa.config から取り、数をここに書かない。
(function () {
  'use strict';
  var Dopa = (globalThis.Dopa = globalThis.Dopa || {});
  var ui = (Dopa.ui = Dopa.ui || {});
  var SCREEN = { screen: 'classchange' };

  function text(node) {
    return (node.textContent || '').replace(/\s+/g, ' ').trim();
  }

  function q(root, sel) {
    var n = root.querySelector(sel);
    return n ? text(n) : null;
  }

  // カードが view.choices の順で、いまの階級（view.boxer.weightClass）にだけ印があり、そのカードは押せる札でない
  ui.registerSelfTest('階級の変更：カードが view.choices の順で、いまの階級に印', function (ctx) {
    var view = ui.game.view();
    var want = view.choices || [];
    var got = Array.prototype.slice.call(ctx.root.querySelectorAll('.cc-card[data-class]'));
    var bad = [];
    if (!want.length || got.length !== want.length) bad.push('カードが ' + got.length + '枚（view は ' + want.length + '枚）');
    want.forEach(function (c, i) {
      var n = got[i];
      if (!n) return;
      if (n.getAttribute('data-class') !== c.key) { bad.push((i + 1) + '枚目が ' + n.getAttribute('data-class')); return; }
      var cur = c.key === view.boxer.weightClass;
      if (cur !== n.hasAttribute('data-current') || cur !== !!n.querySelector('[data-current-mark]')) bad.push(c.key + ' の「いまの階級」の印が違う');
      if (cur && n.tagName === 'BUTTON') bad.push('いまの階級のカードが押せるボタン');
      if (!cur && n.tagName !== 'BUTTON') bad.push(c.key + ' が押せるボタンでない');
    });
    var marks = ctx.root.querySelectorAll('[data-current-mark]').length;
    if (marks !== 1) bad.push('「いまの階級」の印が ' + marks + '個');
    return bad.length ? bad.join(' / ') : { ok: true, detail: got.length + '枚、いまは ' + view.boxer.weightClassLabel };
  }, SCREEN);

  // 練習への影響（config.classShift.changeTrainingRate）と残りの回数（view.current.left・max をそのまま。画面で引き算しない）。
  // 「変えない」が主ボタンでいちばん下（cancel）
  ui.registerSelfTest('階級の変更：練習への影響と残りの回数、「変えない」が主ボタンでいちばん下', function (ctx) {
    var T = ui.classchangeText;
    var view = ui.game.view();
    var shift = Dopa.config.classShift;
    var bad = [];
    if (q(ctx.root, '[data-effect]') !== T.times + shift.changeTrainingRate) bad.push('練習への影響が「' + q(ctx.root, '[data-effect]') + '」');
    var cur = view.current || {};
    if (!Number.isInteger(cur.left) || cur.left < 0) bad.push('view.current.left が「' + cur.left + '」');
    if (!Number.isInteger(cur.max) || cur.max < 1) bad.push('view.current.max が「' + cur.max + '」');
    var wantLeft = cur.left > 0 ? T.leftValue(cur.left, cur.max) : T.noneLeft;
    if (q(ctx.root, '[data-left]') !== wantLeft) bad.push('残りの回数が「' + q(ctx.root, '[data-left]') + '」（求めるのは「' + wantLeft + '」）');
    var primary = ctx.root.querySelector('[data-primary]');
    if (!primary || primary.getAttribute('data-action') !== 'cancel') bad.push('主ボタンが「変えない」でない');
    if (!ui.game.find({ type: 'cancel' })) bad.push('actions に cancel がない');
    var buttons = Array.prototype.slice.call(ctx.root.querySelectorAll('button'));
    var low = buttons.reduce(function (a, b) { return !a || b.getBoundingClientRect().bottom > a.getBoundingClientRect().bottom ? b : a; }, null);
    if (low !== primary) bad.push('いちばん下のボタンが「変えない」でない');
    return bad.length ? bad.join(' / ') : { ok: true, detail: text(primary) + '、' + wantLeft };
  }, SCREEN);

  // どの時点の変更かの文（view.current.at）。昇格のときは昇格先の級名（view.current.toLabel）が入り、ほかのときは入らない
  ui.registerSelfTest('階級の変更：どの時点の変更かの文と、昇格のときの昇格先の級名', function (ctx) {
    var T = ui.classchangeText;
    var cur = ui.game.view().current || {};
    var bad = [];
    var lead = ctx.root.querySelector('.cc-lead');
    if (!lead) return '見出しの文（.cc-lead）がない';
    if (lead.getAttribute('data-at') !== (cur.at || '')) bad.push('data-at が ' + lead.getAttribute('data-at') + '（view は ' + cur.at + '）');
    var want;
    if (cur.at === 'promote') {
      if (!cur.toLabel) bad.push('昇格なのに view.current.toLabel がない');
      want = cur.toLabel ? T.promoteTo(cur.toLabel).join('') : T.at.promote;
    } else {
      if (cur.toLabel !== undefined) bad.push(cur.at + ' なのに view.current.toLabel がある');
      want = T.at[cur.at] || T.atOther;
    }
    if (text(lead) !== want) bad.push('文が「' + text(lead) + '」（求めるのは「' + want + '」）');
    return bad.length ? bad.join(' / ') : { ok: true, detail: want };
  }, SCREEN);

  // 王座の返上を伴うとき（view.current.at が titleVacate）だけ、注意が出ていて、階級のボタンが2回押し（data-confirm）
  ui.registerSelfTest('階級の変更：王座の返上を伴うときだけ注意と2回押し', function (ctx) {
    var view = ui.game.view();
    var vacate = !!view.current && view.current.at === 'titleVacate';
    var bad = [];
    var warn = ctx.root.querySelector('[data-vacate]');
    if (vacate !== !!warn) bad.push('返上の注意が ' + (warn ? '出ている' : '出ていない'));
    if (vacate && warn && view.career.titleLabel && text(warn).indexOf(view.career.titleLabel) < 0) bad.push('注意に王座の名前がない');
    var btns = Array.prototype.slice.call(ctx.root.querySelectorAll('button[data-action="chooseWeightClass"]'));
    if (!btns.length) bad.push('変えられる階級のボタンがない');
    btns.forEach(function (b) {
      if (vacate !== b.hasAttribute('data-confirm')) bad.push(b.getAttribute('data-class') + ' の2回押しが ' + b.hasAttribute('data-confirm'));
    });
    return bad.length ? bad.join(' / ') : { ok: true, detail: (vacate ? '返上あり、2回押し ' : '返上なし、1回押し ') + btns.length + '個' };
  }, SCREEN);
})();
