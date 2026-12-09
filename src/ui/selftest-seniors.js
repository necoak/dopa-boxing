// 先輩選択（seniors）だけの自己テスト（T-206）。検査用の1枚（dist/index.test.html）にだけ入る。
// 登録口は src/ui/testapi.js、走らせる仕組みと全画面に共通の項目は src/ui/selftest.js。
// 比べる値は、進行（src/ui/game.js の ui.game.context()）がエンジンから読んだ view、Dopa.engine.seniorBonus、
// このゲームの保存した選手の記録（ctx.game.saved）と Dopa.config（数をここに書かない）。
// 画面を押して選び方を変えることはしない（見本の見た目を変えない。押したときの動きは e2e のテストで確かめる）。
(function () {
  'use strict';
  var Dopa = (globalThis.Dopa = globalThis.Dopa || {});
  var ui = Dopa.ui;
  var OPTS = { screen: 'seniors' };

  function text(node) {
    return node ? (node.textContent || '').replace(/\s+/g, ' ').trim() : '';
  }

  function game() {
    var g = ui.game && ui.game.context();
    if (!g) throw new Error('進行（ui.game.context()）がありません');
    return g;
  }

  function cards(root) {
    return Array.prototype.slice.call(root.querySelectorAll('.scard[data-senior]'));
  }

  function pctText(v) {
    return '+' + ui.seniorsView.pct(v) + '%';
  }

  ui.registerSelfTest('カードが view.choices の順で、7項目（名前・評価・最高位・戦績・特殊能力・相性・ボーナス）がそろっている', function (ctx) {
    var g = game();
    var want = g.view.choices || [];
    var got = cards(ctx.root);
    var config = Dopa.config;
    if (got.length !== want.length) return 'カードが ' + got.length + '枚（view は ' + want.length + '）';
    if (!want.length) return { ok: true, detail: '保存0人（カードなし）' };
    var bad = [];
    want.forEach(function (c, i) {
      var node = got[i];
      var rec = (g.saved || []).filter(function (s) { return s.id === c.id; })[0];
      if (node.getAttribute('data-senior') !== c.id) bad.push((i + 1) + '枚目が ' + node.getAttribute('data-senior'));
      if (node.tagName !== 'BUTTON') bad.push(c.id + ' が押せない');
      if (text(node.querySelector('[data-name]')) !== c.name) bad.push(c.id + ' の名前');
      if (text(node.querySelector('.scard-rank-value')) !== c.rank) bad.push(c.id + ' の評価が「' + text(node.querySelector('.scard-rank-value')) + '」（' + c.rank + '）');
      var best = text(node.querySelector('.scard-best-value'));
      if (best.indexOf(ui.seniorsView.bestLabel(config, c.bestTitle)) !== 0) bad.push(c.id + ' の最高位が「' + best + '」');
      if (!rec) bad.push(c.id + ' の記録が ctx.game.saved にない');
      else if (text(node.querySelector('.scard-record-value')) !== ui.seniorsView.recordText(rec.record)) bad.push(c.id + ' の戦績が「' + text(node.querySelector('.scard-record-value')) + '」');
      var perks = Array.prototype.map.call(node.querySelectorAll('.scard-perk[data-perk]'), function (x) { return x.getAttribute('data-perk'); });
      if (perks.join(',') !== (c.perks || []).join(',')) bad.push(c.id + ' の特殊能力が ' + perks.join(','));
      if (!(c.perks || []).length && !node.querySelector('.scard-perk-none')) bad.push(c.id + ' に特殊能力「なし」がない');
      if (text(node.querySelector('.scard-aff-value')).indexOf(c.affinityLabel) !== 0) bad.push(c.id + ' の相性');
      if (text(node.querySelector('.scard-bonus')) !== pctText(c.bonus)) bad.push(c.id + ' のボーナスが「' + text(node.querySelector('.scard-bonus')) + '」（view は ' + c.bonus + '）');
      var champ = Dopa.config.career.titles.some(function (t) { return t.key === c.bestTitle; });
      if (champ !== node.classList.contains('scard-champ')) bad.push(c.id + ' の王座経験者の印');
    });
    if (bad.length) return bad.slice(0, 5).join(' / ') + (bad.length > 5 ? ' ほか' + (bad.length - 5) + '件' : '');
    return { ok: true, detail: want.length + '枚：' + want.slice(0, 3).map(function (c) { return c.name + ' ' + c.rank + ' ' + pctText(c.bonus); }).join('、') };
  }, OPTS);

  ui.registerSelfTest('選んだ印と「合計 +N%」が、選んでいる先輩と Dopa.engine.seniorBonus に合う', function (ctx) {
    var g = game();
    var ids = g.draft.seniors || [];
    var got = cards(ctx.root);
    var bad = [];
    got.forEach(function (node) {
      var on = ids.indexOf(node.getAttribute('data-senior')) >= 0;
      if ((node.getAttribute('aria-pressed') === 'true') !== on) bad.push(node.getAttribute('data-senior') + ' の aria-pressed');
      if (node.classList.contains('scard-on') !== on) bad.push(node.getAttribute('data-senior') + ' の選んだ見た目');
      // 選べないカード（印 aria-disabled）は、エンジンが受け付けないもの（選んだカードは外せるので印を付けない）
      var blocked = !on && Dopa.engine.seniorBonus(g.state(), ids.concat([node.getAttribute('data-senior')])) === null;
      if ((node.getAttribute('aria-disabled') === 'true') !== blocked) bad.push(node.getAttribute('data-senior') + ' の選べない印');
    });
    var total = ctx.root.querySelector('.seniors-total-value');
    if (got.length) {
      var sum = Dopa.engine.seniorBonus(g.state(), ids);
      if (sum === null) bad.push('選んでいる並びをエンジンが受け付けない');
      else if (text(total) !== pctText(sum)) bad.push('合計が「' + text(total) + '」（エンジンは ' + sum + '）');
      var note = text(ctx.root.querySelector('.seniors-total-note'));
      if (note.indexOf(ids.length + '/' + Dopa.config.seniors.max + '人') !== 0) bad.push('人数が「' + note + '」');
    } else if (total) {
      bad.push('保存0人なのに合計が出ている');
    }
    if (bad.length) return bad.slice(0, 5).join(' / ');
    return { ok: true, detail: '選んだ ' + ids.length + '人、合計 ' + (total ? text(total) : 'なし') };
  }, OPTS);

  ui.registerSelfTest('主ボタンは画面の下に見えたまま（一覧より下）。言葉は選んだ人数どおり、「戻る」が上の行', function (ctx) {
    var g = game();
    var ids = g.draft.seniors || [];
    var primary = ctx.root.querySelectorAll('[data-primary]');
    if (primary.length !== 1) return '主ボタンが ' + primary.length + '個';
    var b = primary[0];
    var want = ids.length ? '先輩' + ids.length + '人と進む' : '先輩なしで進む';
    if (text(b) !== want) return '主ボタンが「' + text(b) + '」（' + want + '）';
    var r = b.getBoundingClientRect();
    if (r.top < 0 || r.bottom > window.innerHeight + 1) return '主ボタンが表示領域の外（' + Math.round(r.top) + '〜' + Math.round(r.bottom) + '、高さ ' + window.innerHeight + '）';
    var list = ctx.root.querySelector('.seniors-list');
    if (list) {
      if (!list.classList.contains('scroll')) return '一覧が中で縦に動く箱（.scroll）でない';
      if (list.getBoundingClientRect().bottom > r.top + 1) return '一覧が主ボタンに重なる';
    }
    var buttons = ctx.root.querySelectorAll('button');
    for (var i = 0; i < buttons.length; i++) {
      var x = buttons[i].getBoundingClientRect();
      if (buttons[i] !== b && x.bottom <= window.innerHeight && x.top >= 0 && x.bottom > r.bottom + 1 && !(list && list.contains(buttons[i]))) return '主ボタンより下にボタンがある: ' + text(buttons[i]);
    }
    var back = ctx.root.querySelector('.page-head button[data-action="back"]');
    if (!back || text(back) !== '戻る') return '上の行に「戻る」がない';
    if (!g.can({ type: 'back' })) return 'actions に back がない';
    if (!g.view.choices.length && !ctx.root.querySelector('.seniors-empty')) return '保存0人なのに、先輩がいないことの1行がない';
    return { ok: true, detail: '主ボタン「' + text(b) + '」 ' + Math.round(r.top) + '〜' + Math.round(r.bottom) + (list ? '、一覧 ' + Math.round(list.getBoundingClientRect().top) + '〜' + Math.round(list.getBoundingClientRect().bottom) : '、保存0人') };
  }, OPTS);
})();
