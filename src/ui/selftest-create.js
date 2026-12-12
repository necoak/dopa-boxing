'use strict';
// 選手作成（入力）の画面だけの自己テスト（T-204）。検査用の1枚（dist/index.test.html）にだけ入る。
// 全画面に共通の項目は src/ui/selftest.js、登録口は src/ui/testapi.js。
// 正は view（Dopa.ui.game.current() の data.view）と config。画面がそれをそのまま出しているかを見る。
// 「おまかせ」を押したときの動き（押すたびに別の名前）は、押すと見た目が変わるので、ここでは押さない（e2e の流れのテストで見る）。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  function text(node) {
    return node ? (node.textContent || '').replace(/\s+/g, ' ').trim() : '';
  }

  // 開いている見本の名前（<html data-preset>。見本でなければ null）
  function preset() {
    return document.documentElement.getAttribute('data-preset');
  }

  function abilityLabel(key) {
    for (const a of Dopa.config.abilities) if (a.key === key) return a.label;
    return null;
  }

  // 名前の入力欄・「おまかせ」・上限の文字数
  ui.registerSelfTest('選手作成：名前の入力欄とおまかせがあり、上限が config の文字数', function (ctx) {
    const max = Dopa.config.create.nameMaxLength;
    const input = ctx.root.querySelector('input.create-name-input');
    if (!input) return '名前の入力欄がありません';
    if (input.getAttribute('maxlength') !== String(max)) return '入力欄の上限が ' + input.getAttribute('maxlength') + '（config は ' + max + '）';
    if (!input.hasAttribute('data-name')) return '入力欄に data-name がありません';
    if (!ctx.root.querySelector('button[data-action="suggest"]')) return '「おまかせ」がありません';
    const len = Array.from(input.value).length;
    if (preset() === 'filled') {
      if (len !== max) return '見本 filled の名前が ' + len + '文字（狙いは ' + max + '文字）';
    } else if (!preset() && len !== 0) {
      return '入力の前なのに名前が入っています: ' + input.value;
    }
    return { ok: true, detail: '上限 ' + max + '文字、いま ' + len + '文字' };
  }, { screen: 'create' });

  // スタイルは view.choices の全部が、名前・特徴・+される能力2つと一緒に出て、ちょうど1つが選ばれている
  ui.registerSelfTest('選手作成：スタイルごとに名前・特徴・+される能力が出て、1つが選ばれている', function (ctx) {
    const data = ui.game.current();
    if (!data || !data.view) return '画面の状態が読めません';
    const choices = data.view.choices;
    const cards = ctx.root.querySelectorAll('button[data-style]');
    if (cards.length !== choices.length || cards.length !== Dopa.config.styles.length) return 'スタイルのボタンが ' + cards.length + '個（view は ' + choices.length + '個）';
    for (const c of choices) {
      const card = ctx.root.querySelector('button[data-style="' + c.key + '"]');
      if (!card) return '「' + c.label + '」がありません';
      if (text(card.querySelector('.create-style-label')) !== c.label) return c.key + ' の名前が違います';
      if (text(card.querySelector('[data-note]')) !== c.note) return c.label + ' の特徴が違います';
      const bonus = text(card.querySelector('[data-bonus]'));
      const want = c.bonus.map(abilityLabel).join('・') + ' +' + Dopa.config.create.styleBonus;
      if (bonus !== want) return c.label + ' の+される能力が「' + bonus + '」（狙いは「' + want + '」）';
    }
    const selected = ctx.root.querySelectorAll('button[data-style][aria-pressed="true"]');
    if (selected.length !== 1) return '選ばれているスタイルが ' + selected.length + '個';
    const key = selected[0].getAttribute('data-style');
    if (preset() === 'filled') {
      if (key === choices[0].key) return '見本 filled のスタイルが既定（' + choices[0].label + '）のまま';
    } else if (!preset() && key !== choices[0].key) {
      return '入力の前の選ばれたスタイルが ' + key + '（既定は ' + choices[0].key + '）';
    }
    return { ok: true, detail: '選ばれている: ' + key };
  }, { screen: 'create' });

  // 「決定」が主ボタンで、いちばん下。「戻る」は上の行で主ボタンではない
  ui.registerSelfTest('選手作成：決定が主ボタンでいちばん下、戻るは上の行', function (ctx) {
    const primary = ctx.root.querySelectorAll('[data-primary]');
    if (primary.length !== 1) return '主ボタンが ' + primary.length + '個';
    if (text(primary[0]) !== '決定') return '主ボタンが「' + text(primary[0]) + '」';
    const bottom = primary[0].getBoundingClientRect().top;
    const buttons = Array.prototype.slice.call(ctx.root.querySelectorAll('button, input'));
    for (const b of buttons) {
      if (b !== primary[0] && b.getBoundingClientRect().bottom > bottom + 1) return '「' + (text(b) || b.tagName) + '」が決定より下にあります';
    }
    const back = ctx.root.querySelector('button[data-action="back"]');
    if (!back) return '「戻る」がありません';
    if (back.hasAttribute('data-primary')) return '「戻る」が主ボタンになっています';
    const input = ctx.root.querySelector('input.create-name-input');
    if (back.getBoundingClientRect().bottom > input.getBoundingClientRect().top + 1) return '「戻る」が名前の入力欄より上にありません';
    return true;
  }, { screen: 'create' });
})(typeof globalThis !== 'undefined' ? globalThis : this);
