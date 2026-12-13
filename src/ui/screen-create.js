'use strict';
// 選手作成（入力）の画面（T-204。企画書3節「プレイヤーが決めるもの」、17節「画面一覧」の選手作成）。
// 名前の入力欄と「おまかせ」、ファイトスタイル3つ（名前、特徴、+N される能力2つ）、いちばん下に「決定」（主ボタン）。
// 上の行に「戻る」（モード選択へ。企画書17節「始めるまでの『戻る』」）。
//
// - スタイルは view.choices（局面 create）と actions の createBoxer から出す。最初から1つ選ばれている（書きかけがなければ先頭）
// - 名前は Dopa.config.create.nameMaxLength 文字まで（入力欄の maxlength。数を画面のコードに書かない）。空のまま「決定」してよい
//   （エンジンがおまかせの名前を付ける）
// - 「おまかせ」は game.suggestName(n)（Dopa.engine.suggestName）を、押すたびに n を 0, 1, 2… と増やして呼ぶ。名前の表は持たない
// - 書きかけ（名前・スタイル・次の n）は進行の game.draft に持つ。抽選の結果から「戻る」で来たときに残っている（完了条件5）
// - +N の N は Dopa.config.create.styleBonus、能力名は Dopa.config.abilities の label
// - ?name=long（docs/api.md 9節）：書きかけの名前がなければ、入力欄に8文字の見本の名前（ui.presets.LONG_NAME）を入れる

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  const TEXT = {
    head: '選手作成',
    name: '名前',
    placeholder: '空ならおまかせ',
    suggest: 'おまかせ',
    style: 'ファイトスタイル',
    decide: '決定',
  };
  ui.createText = TEXT;

  function abilityLabel(config, key) {
    const a = (config.abilities || []).filter((x) => x.key === key)[0];
    return a ? a.label : key;
  }

  function render(root, ctx) {
    const P = ui.parts;
    const game = ctx.game;
    const config = ctx.config;
    if (!game) throw new Error('進行（Dopa.ui.game）が読めていません');
    game.ensure();
    const view = game.view();
    if (view.phase !== 'create') throw new Error('選手作成（入力）の局面ではありません: ' + view.phase);

    const styles = (view.choices || []).filter((c) => game.find({ type: 'createBoxer', style: c.key }));
    if (!styles.length) throw new Error('選べるスタイルがありません');
    const draft = (game.draft = game.draft || { name: '', style: null, suggest: 0 });
    if (!styles.some((c) => c.key === draft.style)) draft.style = styles[0].key;
    if (!draft.name && ctx.params && ctx.params.name === 'long' && ui.presets) draft.name = ui.presets.LONG_NAME;

    const page = P.el('div', 'screen create');
    page.appendChild(P.topRow(TEXT.head, () => game.back()));

    // 名前
    const nameBox = P.el('div', 'create-name');
    const nameLabel = P.el('label', 'create-label', TEXT.name);
    nameLabel.setAttribute('data-label', '');
    nameLabel.setAttribute('for', 'create-name-input');
    nameBox.appendChild(nameLabel);
    const row = P.el('div', 'create-name-row');
    const input = P.el('input', 'create-input');
    input.id = 'create-name-input';
    input.type = 'text';
    input.maxLength = config.create.nameMaxLength;
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.placeholder = TEXT.placeholder;
    input.value = draft.name || '';
    input.setAttribute('data-name-input', '');
    input.addEventListener('input', () => {
      draft.name = input.value;
    });
    row.appendChild(input);
    const suggest = P.button('btn-sub create-suggest', TEXT.suggest, () => {
      const n = draft.suggest || 0;
      input.value = game.suggestName(n);
      draft.name = input.value;
      draft.suggest = n + 1;
    });
    suggest.setAttribute('data-action', 'suggestName');
    row.appendChild(suggest);
    nameBox.appendChild(row);
    page.appendChild(nameBox);

    // スタイル
    const styleHead = P.el('p', 'create-label', TEXT.style);
    styleHead.setAttribute('data-label', '');
    page.appendChild(styleHead);
    const list = P.el('div', 'create-styles');
    list.setAttribute('role', 'group');
    const cards = [];
    styles.forEach((c) => {
      const b = P.button('btn-sub create-style');
      b.setAttribute('data-style', c.key);
      const label = P.el('span', 'create-style-label', c.label);
      label.setAttribute('data-label', '');
      label.setAttribute('data-nowrap', '');
      b.appendChild(label);
      const note = P.el('span', 'create-style-note', c.note);
      note.setAttribute('data-note', '');
      b.appendChild(note);
      const bonus = P.el('span', 'create-style-bonus', '+' + config.create.styleBonus + ' ' + (c.bonus || []).map((k) => abilityLabel(config, k)).join('・'));
      bonus.setAttribute('data-bonus', '');
      bonus.setAttribute('data-label', '');
      bonus.setAttribute('data-nowrap', '');
      b.appendChild(bonus);
      b.addEventListener('click', () => {
        draft.style = c.key;
        cards.forEach((x) => mark(x, x.getAttribute('data-style') === c.key));
      });
      cards.push(b);
      list.appendChild(b);
    });
    cards.forEach((x) => mark(x, x.getAttribute('data-style') === draft.style));
    page.appendChild(list);

    page.appendChild(P.el('div', 'screen-fill'));

    const decide = P.button('btn-primary', TEXT.decide, () => {
      game.send({ type: 'createBoxer', name: input.value, style: draft.style });
    });
    decide.setAttribute('data-primary', '');
    decide.setAttribute('data-action', 'createBoxer');
    decide.setAttribute('data-label', '');
    page.appendChild(decide);

    root.appendChild(page);
  }

  function mark(node, on) {
    node.setAttribute('aria-pressed', on ? 'true' : 'false');
    node.classList.toggle('is-selected', on);
  }

  ui.registerScreen('create', { render, presets: ui.presets ? ui.presets.names('create') : [] });
})(typeof globalThis !== 'undefined' ? globalThis : this);
