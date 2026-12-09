// 階級選択（weight）だけの自己テスト（T-205）。検査用の1枚（dist/index.test.html）にだけ入る。
// 登録口は src/ui/testapi.js、走らせる仕組みと全画面に共通の項目は src/ui/selftest.js。
// 比べる値は、進行（src/ui/game.js の ui.game.context()）がエンジンから読んだ view と Dopa.config（数をここに書かない）。
(function () {
  'use strict';
  var Dopa = (globalThis.Dopa = globalThis.Dopa || {});
  var ui = Dopa.ui;
  var OPTS = { screen: 'weight' };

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

  ui.registerSelfTest('カードが view.choices の順（軽い順）で、階級名と上限体重がそろっている', function (ctx) {
    var want = view().choices;
    var got = cards(ctx.root);
    if (!want.length || got.length !== want.length) return 'カードが ' + got.length + '枚（view は ' + want.length + '）';
    var bad = [];
    var order = Dopa.config.weightClasses.map(function (w) { return w.key; });
    want.forEach(function (c, i) {
      var node = got[i];
      if (node.getAttribute('data-weight') !== c.key) bad.push((i + 1) + '枚目が ' + node.getAttribute('data-weight') + '（' + c.key + '）');
      if (text(node.querySelector('.wcard-name')) !== c.label) bad.push(c.key + ' の階級名');
      if (text(node.querySelector('.wcard-kg')).indexOf(String(c.limitKg)) !== 0) bad.push(c.key + ' の上限体重');
      if (i > 0 && order.indexOf(c.key) <= order.indexOf(want[i - 1].key)) bad.push('view.choices が軽い順でない');
      if (node.tagName !== 'BUTTON') bad.push(c.key + ' が押せない');
    });
    if (bad.length) return bad.join(' / ');
    return { ok: true, detail: want.map(function (c) { return c.label + c.limitKg; }).join('、') };
  }, OPTS);

  ui.registerSelfTest('3つの違い（国内の層・世界の壁・KOの出やすさ）が、どのカードにも同じ並びで出ている', function (ctx) {
    var want = view().choices;
    var got = cards(ctx.root);
    var labels = Array.prototype.map.call(ctx.root.querySelectorAll('.wcard-legend-item'), text);
    var keys = ui.weightCards.METRICS.map(function (m) { return m.key; });
    var bad = [];
    if (labels.join('・') !== '国内の層・世界の壁・KOの出やすさ') bad.push('列の見出しが「' + labels.join('・') + '」');
    var sign = { depth: {}, worldWall: {} };
    want.forEach(function (c, i) {
      var cells = Array.prototype.slice.call(got[i].querySelectorAll('.wcard-metric'));
      var cellKeys = cells.map(function (x) { return x.getAttribute('data-metric'); });
      if (cellKeys.join(',') !== keys.join(',')) { bad.push(c.key + ' の列が ' + cellKeys.join(',')); return; }
      cells.forEach(function (cell, j) {
        var k = keys[j];
        var shown = text(cell.querySelector('.wcard-metric-value'));
        if (shown !== ui.weightCards.metricText(c, k)) bad.push(c.key + ' の ' + k + ' が「' + shown + '」');
        if (!cell.querySelector('.wcard-bar-fill')) bad.push(c.key + ' の ' + k + ' に横棒がない');
        // 言葉は値の符号で決まる：同じ言葉なら同じ符号（言葉と値が食い違っていない）
        if (sign[k]) {
          var s = c[k] > 0 ? 1 : c[k] < 0 ? -1 : 0;
          if (sign[k][shown] !== undefined && sign[k][shown] !== s) bad.push(k + ' の「' + shown + '」が符号の違う値に付いている');
          sign[k][shown] = s;
        }
      });
      if (parseFloat(text(cells[2].querySelector('.wcard-metric-value'))) !== c.koRate) bad.push(c.key + ' の KO が view の koRate と違う');
    });
    // 横棒の長さは、値の大きい階級ほど長い（見比べられる）
    keys.forEach(function (k) {
      for (var i = 1; i < want.length; i++) {
        var a = got[i - 1].querySelector('[data-metric="' + k + '"] .wcard-bar-fill').getBoundingClientRect().width;
        var b = got[i].querySelector('[data-metric="' + k + '"] .wcard-bar-fill').getBoundingClientRect().width;
        if ((want[i][k] > want[i - 1][k] && !(b > a)) || (want[i][k] === want[i - 1][k] && Math.abs(a - b) > 0.5)) bad.push(k + ' の横棒が値の大小と合わない（' + want[i - 1].key + '→' + want[i].key + '）');
      }
    });
    if (bad.length) return bad.join(' / ');
    return { ok: true, detail: want.map(function (c) { return c.label + '：' + keys.map(function (k) { return ui.weightCards.metricText(c, k); }).join('・'); }).join(' / ') };
  }, OPTS);

  ui.registerSelfTest('適性の階級に印、適性でない階級にずれのペナルティ（減量か増量か、view の倍率）', function (ctx) {
    var want = view().choices;
    var got = cards(ctx.root);
    var bad = [];
    var fitCount = 0;
    want.forEach(function (c, i) {
      var node = got[i];
      var fitBadge = node.querySelector('.wcard-badge-fit');
      var shiftBadge = node.querySelector('.wcard-badge-shift');
      var pen = node.querySelector('.wcard-penalty');
      if (c.fit) {
        fitCount++;
        if (!fitBadge || text(fitBadge) !== '適性') bad.push(c.key + ' に適性の印がない');
        if (shiftBadge || pen) bad.push(c.key + '（適性）にずれの印かペナルティがある');
        return;
      }
      if (fitBadge) bad.push(c.key + '（適性でない）に適性の印');
      var word = c.diff < 0 ? '減量' : '増量';
      if (!shiftBadge || text(shiftBadge) !== word) bad.push(c.key + ' の印が「' + text(shiftBadge) + '」（' + word + '）');
      if (!pen) { bad.push(c.key + ' にペナルティがない'); return; }
      var shown = text(pen);
      var p = c.penalty;
      var rates = c.diff < 0 ? [p.staminaToughnessRate, p.injuryRate] : [p.powerRate];
      rates.forEach(function (r) {
        if (r !== 1 && shown.indexOf('×' + r) < 0) bad.push(c.key + ' のペナルティに ×' + r + ' がない（「' + shown + '」）');
      });
      if (c.diff > 0 && p.opponentBonus && shown.indexOf('相手') < 0) bad.push(c.key + ' に相手が強くなることがない');
    });
    if (!fitCount) bad.push('適性の階級が view.choices にない');
    if (bad.length) return bad.join(' / ');
    return { ok: true, detail: got.map(function (n) { return text(n.querySelector('.wcard-name')) + '［' + text(n.querySelector('.wcard-badges')) + '］' + text(n.querySelector('.wcard-penalty')); }).join(' / ') };
  }, OPTS);

  ui.registerSelfTest('主ボタンは適性階級（2つなら軽いほう）、「戻る」が上の行、身長・リーチが出ている', function (ctx) {
    var v = view();
    var primary = ctx.root.querySelectorAll('[data-primary]');
    var firstFit = v.choices.filter(function (c) { return c.fit; })[0];
    if (primary.length !== 1) return '主ボタンが ' + primary.length + '個';
    if (!firstFit || primary[0].getAttribute('data-weight') !== firstFit.key) return '主ボタンが ' + primary[0].getAttribute('data-weight') + '（' + (firstFit && firstFit.key) + '）';
    var back = ctx.root.querySelector('.page-head button[data-action="back"]');
    if (!back || text(back) !== '戻る') return '上の行に「戻る」がない';
    var g = ui.game.context();
    if (!g.can({ type: 'back' })) return 'actions に back がない';
    var info = text(ctx.root.querySelector('.weight-info'));
    if (info.indexOf(v.boxer.height + 'cm・' + v.boxer.reach + 'cm') < 0) return '身長・リーチが出ていない（「' + info + '」）';
    return { ok: true, detail: '主ボタン ' + firstFit.label + '、' + info };
  }, OPTS);
})();
