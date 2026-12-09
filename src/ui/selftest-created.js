// 選手作成（抽選の結果）（created）だけの自己テスト（T-204）。検査用の1枚（dist/index.test.html）にだけ入る。
// 登録口は src/ui/testapi.js、走らせる仕組みと全画面に共通の項目は src/ui/selftest.js。
// 比べる値は、進行（src/ui/game.js の ui.game.context()）がエンジンから読んだ view と Dopa.config（数をここに書かない）。
(function () {
  'use strict';
  var Dopa = (globalThis.Dopa = globalThis.Dopa || {});
  var ui = Dopa.ui;
  var OPTS = { screen: 'created' };

  function text(node) {
    return node ? (node.textContent || '').replace(/\s+/g, ' ').trim() : '';
  }

  function view() {
    var g = ui.game && ui.game.context();
    if (!g) throw new Error('進行（ui.game.context()）がありません');
    return g.view;
  }

  function fact(root, cls) {
    return text(root.querySelector('.' + cls + ' .created-fact-value'));
  }

  ui.registerSelfTest('名前・スタイル・身長とリーチ・適性階級（階級名）が view とそろっている', function (ctx) {
    var b = view().boxer;
    var bad = [];
    if (text(ctx.root.querySelector('.created-name[data-name]')) !== b.name) bad.push('名前「' + text(ctx.root.querySelector('.created-name')) + '」（' + b.name + '）');
    if (fact(ctx.root, 'created-fact-style') !== b.styleLabel) bad.push('スタイル');
    var body = fact(ctx.root, 'created-fact-body');
    if (body !== b.height + 'cm・' + b.reach + 'cm') bad.push('身長・リーチ「' + body + '」');
    var labels = b.fitClasses.map(function (k) {
      var w = Dopa.config.weightClasses.filter(function (x) { return x.key === k; })[0];
      return w ? w.label : null;
    });
    if (labels.indexOf(null) >= 0 || !labels.length) bad.push('適性階級のキーが config にない: ' + b.fitClasses.join('、'));
    if (fact(ctx.root, 'created-fact-class') !== labels.join('・')) bad.push('適性階級「' + fact(ctx.root, 'created-fact-class') + '」（' + labels.join('・') + '）');
    if (bad.length) return bad.join(' / ');
    return { ok: true, detail: b.name + '、' + b.styleLabel + '、' + body + '、' + labels.join('・') };
  }, OPTS);

  ui.registerSelfTest('成長型を出していない（プロテストまで伏せる）', function (ctx) {
    var b = view().boxer;
    if (b.growthType !== null) return 'view.boxer.growthType が null でない: ' + b.growthType;
    var all = text(ctx.root);
    var shown = Dopa.config.growthTypes.filter(function (t) { return all.indexOf(t.label) >= 0; }).map(function (t) { return t.label; });
    if (shown.length) return '成長型の名前が出ている: ' + shown.join('、');
    return { ok: true, detail: fact(ctx.root, 'created-fact-growth') };
  }, OPTS);

  ui.registerSelfTest('7能力の数値とランクが view.abilities とそろっている', function (ctx) {
    var want = view().abilities;
    var got = Array.prototype.slice.call(ctx.root.querySelectorAll('.created-ability'));
    if (got.length !== want.length || !want.length) return '能力が ' + got.length + '個（view は ' + want.length + '）';
    var bad = [];
    want.forEach(function (a, i) {
      var li = got[i];
      if (li.getAttribute('data-ability') !== a.key) bad.push((i + 1) + '番目が ' + li.getAttribute('data-ability'));
      if (text(li.querySelector('.created-ability-label')) !== a.label) bad.push(a.key + ' の名前');
      if (text(li.querySelector('.created-ability-value')) !== String(a.value)) bad.push(a.key + ' の数値');
      if (text(li.querySelector('.rank')) !== a.rank) bad.push(a.key + ' のランク');
    });
    if (bad.length) return bad.join(' / ');
    return { ok: true, detail: want.map(function (a) { return a.label + a.value + a.rank; }).join(' ') };
  }, OPTS);

  ui.registerSelfTest('特殊能力（名前・種類・説明）と天才型の印が view とそろっている', function (ctx) {
    var v = view();
    var got = Array.prototype.slice.call(ctx.root.querySelectorAll('.created-perk'));
    if (got.length !== v.perks.length) return '特殊能力が ' + got.length + '個（view は ' + v.perks.length + '）';
    var bad = [];
    v.perks.forEach(function (perk, i) {
      var li = got[i];
      if (li.getAttribute('data-kind') !== perk.kind) bad.push(perk.key + ' の種類');
      if (text(li.querySelector('.created-perk-name')) !== perk.label) bad.push(perk.key + ' の名前');
      if (!text(li.querySelector('.created-perk-note'))) bad.push(perk.key + ' の説明がない');
      if (perk.note && text(li.querySelector('.created-perk-note')) !== perk.note) bad.push(perk.key + ' の説明が view と違う');
    });
    // マイナス能力は見分けがつく（ほかの種類と枠の色が違う）
    var minus = got.filter(function (li) { return li.getAttribute('data-kind') === 'minus'; });
    var other = got.filter(function (li) { return li.getAttribute('data-kind') !== 'minus'; });
    if (minus.length && other.length && getComputedStyle(minus[0]).borderLeftColor === getComputedStyle(other[0]).borderLeftColor) bad.push('マイナス能力の色がほかと同じ');
    var badge = ctx.root.querySelector('.created-genius');
    if (v.boxer.genius && (!badge || text(badge) !== '天才型')) bad.push('天才型なのに印がない');
    if (!v.boxer.genius && badge) bad.push('天才型でないのに印がある');
    if (bad.length) return bad.join(' / ');
    return { ok: true, detail: (v.boxer.genius ? '天才型、' : '') + (v.perks.map(function (p) { return p.kind + ':' + p.label; }).join('、') || '特殊能力なし') };
  }, OPTS);

  ui.registerSelfTest('主ボタン「次へ」がいちばん下、「戻る」が上の行', function (ctx) {
    var primary = ctx.root.querySelectorAll('[data-primary]');
    if (primary.length !== 1 || text(primary[0]) !== '次へ') return '主ボタンが「次へ」1つではない';
    var bottom = primary[0].getBoundingClientRect().bottom;
    var below = Array.prototype.slice.call(ctx.root.querySelectorAll('button')).filter(function (b) {
      return b !== primary[0] && b.getBoundingClientRect().bottom >= bottom - 1;
    });
    if (below.length) return '「次へ」と同じ高さか下に ' + below.map(text).join('、');
    var back = ctx.root.querySelector('.page-head button[data-action="back"]');
    if (!back || text(back) !== '戻る') return '上の行に「戻る」がない';
    var g = ui.game.context();
    if (!g.can({ type: 'back' }) || !g.can({ type: 'next' })) return 'actions に back か next がない';
    return { ok: true, detail: '次への下端 ' + Math.round(bottom) + 'px' };
  }, OPTS);
})();
