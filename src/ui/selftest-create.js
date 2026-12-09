// 選手作成（入力）（create）だけの自己テスト（T-204）。検査用の1枚（dist/index.test.html）にだけ入る。
// 登録口は src/ui/testapi.js、走らせる仕組みと全画面に共通の項目は src/ui/selftest.js。
// 比べる値は、進行（src/ui/game.js の ui.game.context()）がエンジンから読んだ view・actions と Dopa.config（数をここに書かない）。
(function () {
  'use strict';
  var Dopa = (globalThis.Dopa = globalThis.Dopa || {});
  var ui = Dopa.ui;
  var OPTS = { screen: 'create' };

  function text(node) {
    return node ? (node.textContent || '').replace(/\s+/g, ' ').trim() : '';
  }

  function game() {
    var g = ui.game && ui.game.context();
    if (!g) throw new Error('進行（ui.game.context()）がありません');
    return g;
  }

  function cards(root) {
    return Array.prototype.slice.call(root.querySelectorAll('button[data-style]'));
  }

  function abilityLabel(key) {
    var def = Dopa.config.abilities.filter(function (a) { return a.key === key; })[0];
    return def ? def.label : key;
  }

  ui.registerSelfTest('名前の欄は nameMaxLength 文字まで', function (ctx) {
    var input = ctx.root.querySelector('input.create-input');
    if (!input) return '名前の入力欄がありません';
    var max = Dopa.config.create.nameMaxLength;
    if (input.maxLength !== max) return 'maxlength が ' + input.maxLength + '（config は ' + max + '）';
    var limit = text(ctx.root.querySelector('.create-limit'));
    if (limit.indexOf(String(max)) < 0) return '「' + max + '文字まで」の表示がない: ' + limit;
    return { ok: true, detail: 'maxlength ' + max + '、入力 ' + Array.from(input.value).length + '文字' };
  }, OPTS);

  ui.registerSelfTest('入力欄の名前が全部見えている', function (ctx) {
    var input = ctx.root.querySelector('input.create-input');
    if (!input) return '名前の入力欄がありません';
    if (input.scrollWidth > input.clientWidth + 1) return '入力欄の中身の幅 ' + input.scrollWidth + ' > ' + input.clientWidth + '（「' + input.value + '」）';
    return { ok: true, detail: '「' + input.value + '」 ' + input.scrollWidth + '/' + input.clientWidth + 'px' };
  }, OPTS);

  ui.registerSelfTest('スタイルのカードが view.choices とそろっている（名前・特徴・+N の能力）', function (ctx) {
    var g = game();
    var want = (g.view.choices || []).filter(function (c) { return g.can({ type: 'createBoxer', style: c.key }); });
    var got = cards(ctx.root);
    if (!want.length) return 'view.choices が空です';
    if (got.length !== want.length) return 'カードが ' + got.length + '枚（choices は ' + want.length + '）';
    var bad = [];
    want.forEach(function (c, i) {
      var card = got[i];
      if (card.getAttribute('data-style') !== c.key) bad.push((i + 1) + '枚目が ' + card.getAttribute('data-style'));
      if (text(card.querySelector('.style-name')) !== c.label) bad.push(c.key + ' の名前');
      if (text(card.querySelector('.style-note')) !== c.note) bad.push(c.key + ' の特徴');
      var value = text(card.querySelector('.style-bonus-value'));
      var keys = text(card.querySelector('.style-bonus-keys'));
      if (value !== '+' + Dopa.config.create.styleBonus) bad.push(c.key + ' の +N「' + value + '」');
      if (keys !== c.bonus.map(abilityLabel).join('・')) bad.push(c.key + ' の能力「' + keys + '」');
    });
    if (bad.length) return bad.join(' / ');
    return { ok: true, detail: got.length + '枚' };
  }, OPTS);

  ui.registerSelfTest('スタイルがちょうど1つ選ばれている', function (ctx) {
    var on = cards(ctx.root).filter(function (c) { return c.getAttribute('aria-checked') === 'true'; });
    if (on.length !== 1) return '選ばれているカードが ' + on.length + '枚';
    var draft = game().draft;
    if (on[0].getAttribute('data-style') !== draft.style) return '選ばれているカード ' + on[0].getAttribute('data-style') + ' と入力の状態 ' + draft.style + ' が違う';
    var mark = on[0].querySelector('.style-mark');
    if (!mark || getComputedStyle(mark).visibility !== 'visible') return '選ばれているカードに「選択中」が見えていない';
    return { ok: true, detail: draft.style };
  }, OPTS);

  ui.registerSelfTest('主ボタン「決定」がいちばん下、「戻る」と「おまかせ」がある', function (ctx) {
    var primary = ctx.root.querySelectorAll('[data-primary]');
    if (primary.length !== 1 || text(primary[0]) !== '決定') return '主ボタンが「決定」1つではない';
    var bottom = primary[0].getBoundingClientRect().bottom;
    var below = Array.prototype.slice.call(ctx.root.querySelectorAll('button, input')).filter(function (b) {
      return b !== primary[0] && b.getBoundingClientRect().bottom >= bottom - 1;
    });
    if (below.length) return '「決定」と同じ高さか下に ' + below.map(text).join('、');
    var back = ctx.root.querySelector('.page-head button[data-action="back"]');
    if (!back || text(back) !== '戻る') return '上の行に「戻る」がない';
    if (!game().can({ type: 'back' })) return '「戻る」があるのに actions に back がない';
    var suggest = ctx.root.querySelector('button[data-action="suggest"]');
    if (!suggest || text(suggest) !== 'おまかせ') return '「おまかせ」がない';
    return { ok: true, detail: '決定の下端 ' + Math.round(bottom) + 'px' };
  }, OPTS);

  // 【動き】の一部を画面の中でも確かめる：「おまかせ」で suggestName(state, n) の名前が入り、押すたびに変わる。
  // 確かめたあと、入力欄と入力の状態（draft）を元に戻す（撮る画像を変えない）
  ui.registerSelfTest('「おまかせ」で suggestName の名前が入り、押すたびに変わる', function (ctx) {
    var g = game();
    var input = ctx.root.querySelector('input.create-input');
    var suggest = ctx.root.querySelector('button[data-action="suggest"]');
    if (!input || !suggest) return '入力欄か「おまかせ」がない';
    var draft = g.draft;
    var saved = { value: input.value, name: draft.name, suggest: draft.suggest };
    var got = [];
    var want = [];
    try {
      for (var i = 0; i < 2; i++) {
        want.push(Dopa.engine.suggestName(g.state(), draft.suggest));
        suggest.click();
        got.push(input.value);
      }
    } finally {
      input.value = saved.value;
      draft.name = saved.name;
      draft.suggest = saved.suggest;
    }
    if (got[0] !== want[0] || got[1] !== want[1]) return '入った名前 ' + got.join('、') + '（求めるのは ' + want.join('、') + '）';
    if (got[0] === got[1]) return '2回押しても同じ名前: ' + got[0];
    if (!got[0]) return '名前が空';
    return { ok: true, detail: got.join(' → ') };
  }, OPTS);
})();
