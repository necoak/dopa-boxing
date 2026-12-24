'use strict';
// 選手作成（入力）の画面だけの自己テスト（T-204）。検査用の1枚（dist/index.test.html）にだけ入る。
// 全画面に共通の項目は src/ui/selftest.js、登録口は src/ui/testapi.js。
// 正は view（Dopa.ui.game.current() の data.view）と config。画面がそれをそのまま出しているかを見る。
// 「おまかせ」を押したときの動き（押すたびに別の名前）は、押すと見た目が変わるので、ここでは押さない（e2e の流れのテストで見る）。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = Dopa.ui,
    text = ui.textOf,
    test = (name, fn) => ui.registerSelfTest(name, fn, { screen: 'create' }),
    ok = ui.ok,
    NO_STATE = ui.NO_STATE,
    q = ui.q,
    qa = ui.qa;

  // 開いている見本の名前（<html data-preset>。見本でなければ null）
  function preset() {
    return document.documentElement.getAttribute('data-preset');
  }

  function abilityLabel(key) {
    for (const a of Dopa.config.abilities) if (a.key === key) return a.label;
    return null;
  }

  // 名前の入力欄・「おまかせ」・上限の文字数
  test('選手作成：名前の入力欄とおまかせがあり、上限が config の文字数', function (ctx) {
    const max = Dopa.config.create.nameMaxLength;
    const input = q(ctx.root, 'input.create-name-input');
    if (!input) return '名前の入力欄がありません';
    if (input.getAttribute('maxlength') !== String(max)) return '入力欄の上限が ' + input.getAttribute('maxlength') + '（config は ' + max + '）';
    if (!input.hasAttribute('data-name')) return '入力欄に data-name がありません';
    if (!q(ctx.root, 'button[data-action="suggest"]')) return '「おまかせ」がありません';
    const len = Array.from(input.value).length;
    if (preset() === 'filled') {
      if (len !== max) return '見本 filled の名前が ' + len + '文字（狙いは ' + max + '文字）';
    } else if (!preset() && len !== 0) {
      return '入力の前なのに名前が入っています: ' + input.value;
    }
    return ok('上限 ' + max + '文字、いま ' + len + '文字');
  });

  // スタイルは view.choices の全部が、名前・特徴・+される能力2つと一緒に出て、ちょうど1つが選ばれている
  test('選手作成：スタイルごとに名前・特徴・+される能力が出て、1つが選ばれている', function (ctx) {
    const data = ui.game.current();
    if (!data || !data.view) return NO_STATE;
    const choices = data.view.choices;
    const cards = qa(ctx.root, 'button[data-style]');
    if (cards.length !== choices.length || cards.length !== Dopa.config.styles.length) return 'スタイルのボタンが ' + cards.length + '個（view は ' + choices.length + '個）';
    for (const c of choices) {
      const card = q(ctx.root, 'button[data-style="' + c.key + '"]');
      if (!card) return '「' + c.label + '」がありません';
      if (text(q(card, '.create-style-label')) !== c.label) return c.key + ' の名前が違います';
      if (text(q(card, '[data-note]')) !== c.note) return c.label + ' の特徴が違います';
      const bonus = text(q(card, '[data-bonus]'));
      const want = c.bonus.map(abilityLabel).join('・') + ' +' + Dopa.config.create.styleBonus;
      if (bonus !== want) return c.label + ' の+される能力が「' + bonus + '」（狙いは「' + want + '」）';
    }
    const selected = qa(ctx.root, 'button[data-style][aria-pressed="true"]');
    if (selected.length !== 1) return '選ばれているスタイルが ' + selected.length + '個';
    const key = selected[0].getAttribute('data-style');
    if (preset() === 'filled') {
      if (key === choices[0].key) return '見本 filled のスタイルが既定（' + choices[0].label + '）のまま';
    } else if (!preset() && key !== choices[0].key) {
      return '入力の前の選ばれたスタイルが ' + key + '（既定は ' + choices[0].key + '）';
    }
    return ok('選ばれている: ' + key);
  });

  // 「決定」が主ボタンで、いちばん下。「戻る」は上の行で主ボタンではない
  test('選手作成：決定が主ボタンでいちばん下、戻るは上の行', function (ctx) {
    const primary = ui.primaryOne(ctx.root);
    if (typeof primary === 'string') return primary;
    if (text(primary[0]) !== '決定') return '主ボタンが「' + text(primary[0]) + '」';
    const bottom = primary[0].getBoundingClientRect().top;
    const buttons = Array.prototype.slice.call(qa(ctx.root, 'button, input'));
    for (const b of buttons) {
      if (b !== primary[0] && b.getBoundingClientRect().bottom > bottom + 1) return '「' + (text(b) || b.tagName) + '」が決定より下にあります';
    }
    const back = q(ctx.root, 'button[data-action="back"]');
    if (!back) return '「戻る」がありません';
    if (back.hasAttribute('data-primary')) return '「戻る」が主ボタンになっています';
    const input = q(ctx.root, 'input.create-name-input');
    if (back.getBoundingClientRect().bottom > input.getBoundingClientRect().top + 1) return '「戻る」が名前の入力欄より上にありません';
    return true;
  });

  // 特徴の文は語のまとまりの小箱のあいだでだけ折れる（T-506c。parts.phrases の行を詰める形。WebKit は word-break: auto-phrase が
  // 効かず、素の文字だと語の途中で折れる。D-172 (2)）
  test('選手作成：スタイルの特徴の文が語の切れ目でだけ折れる（T-506c）', (ctx) => ui.phraseFill(ctx.root, '.create-style-note'));
})(globalThis);
