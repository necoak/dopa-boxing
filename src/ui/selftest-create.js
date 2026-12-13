// 選手作成（入力）の画面だけの自己テスト（T-204）。検査用の1枚（dist/index.test.html）にだけ入る。
// 登録口は src/ui/testapi.js、走らせる仕組みと全画面に共通の項目は src/ui/selftest.js。
// 画面の値（スタイル名・特徴・+N・名前の上限）は進行（Dopa.ui.game）の view・actions と Dopa.config から取り、数をここに書かない。
(function () {
  'use strict';
  var Dopa = (globalThis.Dopa = globalThis.Dopa || {});
  var ui = (Dopa.ui = Dopa.ui || {});
  var SCREEN = { screen: 'create' };

  function text(node) {
    return (node.textContent || '').replace(/\s+/g, ' ').trim();
  }

  function styleCards(root) {
    return Array.prototype.slice.call(root.querySelectorAll('button[data-style]'));
  }

  function input(root) {
    return root.querySelector('input[data-name-input]');
  }

  function abilityLabel(key) {
    var a = (Dopa.config.abilities || []).filter(function (x) { return x.key === key; })[0];
    return a ? a.label : key;
  }

  // 名前の入力欄：上限は Dopa.config.create.nameMaxLength 文字。入っている名前は全部見えている（8文字でも。create:filled）
  ui.registerSelfTest('選手作成：名前の入力欄（上限と、名前が全部見える）', function (ctx) {
    var box = input(ctx.root);
    if (!box) return '名前の入力欄がない';
    var max = Dopa.config.create.nameMaxLength;
    if (box.maxLength !== max) return '入力欄の上限が ' + box.maxLength + '（config は ' + max + '）';
    if (box.scrollWidth > box.clientWidth + 1) return '名前が入力欄に収まっていない（中身 ' + box.scrollWidth + ' > ' + box.clientWidth + '）';
    var draft = ui.game.draft || {};
    if (box.value !== (draft.name || '')) return '入力欄「' + box.value + '」が書きかけ「' + (draft.name || '') + '」と違う';
    return { ok: true, detail: '上限 ' + max + '、いま「' + box.value + '」（' + Array.from(box.value).length + '文字）' };
  }, SCREEN);

  // スタイル：actions の createBoxer と同じ3つ。名前・特徴・+N される能力が view と config と同じ。ちょうど1つ選ばれている
  ui.registerSelfTest('選手作成：スタイルが actions と同じで、1つ選ばれている', function (ctx) {
    var game = ui.game;
    var T = Dopa.config.create;
    var want = game.actions().filter(function (a) { return a.type === 'createBoxer'; }).map(function (a) { return a.style; });
    var cards = styleCards(ctx.root);
    var got = cards.map(function (b) { return b.getAttribute('data-style'); });
    var bad = [];
    if (want.join(',') !== got.join(',')) bad.push('スタイルが ' + got.join('・') + '（actions は ' + want.join('・') + '）');
    var choices = game.view().choices || [];
    cards.forEach(function (b) {
      var c = choices.filter(function (x) { return x.key === b.getAttribute('data-style'); })[0];
      if (!c) return;
      var label = b.querySelector('.create-style-label');
      var note = b.querySelector('[data-note]');
      var bonus = b.querySelector('[data-bonus]');
      var wantBonus = '+' + T.styleBonus + ' ' + c.bonus.map(abilityLabel).join('・');
      if (!label || text(label) !== c.label) bad.push(c.key + ' の名前が違う');
      if (!note || text(note) !== c.note) bad.push(c.key + ' の特徴が違う');
      if (!bonus || text(bonus) !== wantBonus) bad.push(c.key + ' の能力が「' + (bonus ? text(bonus) : '') + '」（求めるのは「' + wantBonus + '」）');
    });
    var on = cards.filter(function (b) { return b.getAttribute('aria-pressed') === 'true'; });
    if (on.length !== 1) bad.push('選ばれているスタイルが ' + on.length + '個');
    else if (on[0].getAttribute('data-style') !== (game.draft || {}).style) bad.push('選ばれているスタイルが書きかけと違う');
    if (ctx.params && ctx.params.preset === 'filled' && on.length === 1 && on[0] === cards[0]) bad.push('見本 filled なのに先頭のスタイルが選ばれている');
    return bad.length ? bad.join(' / ') : { ok: true, detail: '選ばれている ' + (on[0] && text(on[0].querySelector('.create-style-label'))) };
  }, SCREEN);

  // 主ボタンは「決定」でいちばん下。「戻る」は上の行
  ui.registerSelfTest('選手作成：主ボタンは「決定」でいちばん下、「戻る」は上の行', function (ctx) {
    var primary = ctx.root.querySelectorAll('[data-primary]');
    if (primary.length !== 1) return '主ボタンが ' + primary.length + '個';
    if (text(primary[0]) !== ui.createText.decide || primary[0].getAttribute('data-action') !== 'createBoxer') return '主ボタンが「' + text(primary[0]) + '」';
    var buttons = Array.prototype.slice.call(ctx.root.querySelectorAll('button'));
    var low = buttons.slice().sort(function (a, b) { return b.getBoundingClientRect().bottom - a.getBoundingClientRect().bottom; })[0];
    if (low !== primary[0]) return 'いちばん下が「' + text(low) + '」';
    var back = ctx.root.querySelector('.screen-top [data-action="back"]');
    if (!back) return '上の行に「戻る」がない';
    return { ok: true, detail: '決定・戻る' };
  }, SCREEN);

  // 「おまかせ」：押すと入力欄に game.suggestName(n) の名前が入り、押すたびに別の名前になる。state は変わらない。
  // 確かめたあと、入力欄と書きかけを元に戻す（スクリーンショットの見た目を変えない）
  ui.registerSelfTest('選手作成：「おまかせ」で名前が入り、押すたびに変わる', function (ctx) {
    var game = ui.game;
    var box = input(ctx.root);
    var btn = ctx.root.querySelector('[data-action="suggestName"]');
    if (!box || !btn) return '入力欄か「おまかせ」がない';
    var keep = { value: box.value, draft: JSON.stringify(game.draft) };
    var beforeState = JSON.stringify(game.state);
    var n0 = (game.draft && game.draft.suggest) || 0;
    var names = [];
    try {
      btn.click();
      names.push(box.value);
      btn.click();
      names.push(box.value);
    } finally {
      box.value = keep.value;
      game.draft = JSON.parse(keep.draft);
    }
    var bad = [];
    if (names[0] !== game.suggestName(n0)) bad.push('1回目が「' + names[0] + '」（suggestName は「' + game.suggestName(n0) + '」）');
    if (names[1] !== game.suggestName(n0 + 1)) bad.push('2回目が「' + names[1] + '」');
    if (!names[0] || names[0] === names[1]) bad.push('押すたびに変わらない');
    if (JSON.stringify(game.state) !== beforeState) bad.push('state が変わった');
    names.forEach(function (n) { if (Array.from(n).length > Dopa.config.create.nameMaxLength) bad.push('「' + n + '」が上限より長い'); });
    return bad.length ? bad.join(' / ') : { ok: true, detail: names.join(' → ') };
  }, SCREEN);
})();
