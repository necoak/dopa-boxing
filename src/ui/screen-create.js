'use strict';
// 選手作成（入力）（T-204。企画書3節「プレイヤーが決めるもの」「ファイトスタイル」、17節「画面一覧」の選手作成）。phase は create。
// 名前の入力欄と「おまかせ」、ファイトスタイル3つ（名前、特徴、+N される能力2つ）、主ボタン「決定」（いちばん下）、「戻る」（上の行）。
// - 名前は Dopa.config.create.nameMaxLength 文字まで。空のまま「決定」してよい（エンジンが名前を付ける）
// - 「おまかせ」は Dopa.engine.suggestName(state, n) の名前を入力欄に入れる。n は押した回数（押すたびに別の名前）。
//   画面に名前の表を持たない
// - スタイルは最初から1つ選ばれている（view.choices の先頭。前に選んだものがあればそれ）
// - 入れた名前と選んだスタイルは進行の draft（src/ui/game.js）に置く。created の「戻る」で戻ったとき、そのまま出る
// スタイルの名前・特徴・+N の能力は view.choices と Dopa.config から出す（画面のコードに数と言葉を書かない）。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  function abilityLabel(config, key) {
    const def = config.abilities.find((a) => a.key === key);
    return def ? def.label : key;
  }

  function styleCard(choice, config, onPick) {
    const p = ui.parts;
    const b = p.button(null, { action: 'style', cls: 'style-card' });
    b.setAttribute('data-style', choice.key);
    b.setAttribute('role', 'radio');

    const top = p.el('span', 'style-top');
    const name = p.el('span', 'style-name', choice.label);
    name.setAttribute('data-label', '');
    name.setAttribute('data-nowrap', '');
    top.appendChild(name);
    const mark = p.el('span', 'style-mark', '選択中');
    mark.setAttribute('data-label', '');
    mark.setAttribute('data-nowrap', '');
    top.appendChild(mark);
    b.appendChild(top);

    b.appendChild(p.el('span', 'style-note', choice.note));

    const bonus = p.el('span', 'style-bonus');
    bonus.appendChild(p.el('span', 'style-bonus-value', '+' + config.create.styleBonus));
    bonus.appendChild(p.el('span', 'style-bonus-keys', (choice.bonus || []).map((k) => abilityLabel(config, k)).join('・')));
    b.appendChild(bonus);

    b.addEventListener('click', () => onPick(choice.key));
    return b;
  }

  function render(root, ctx) {
    const game = ctx.game;
    if (!game) throw new Error('create の画面に進行（ctx.game）がありません');
    const p = ui.parts;
    const config = ctx.config;
    const draft = game.draft;
    const max = config.create.nameMaxLength;
    const choices = (game.view.choices || []).filter((c) => game.can({ type: 'createBoxer', style: c.key }));
    if (!choices.some((c) => c.key === draft.style)) draft.style = choices.length ? choices[0].key : null;

    const page = p.page('create');
    const back = game.can({ type: 'back' }) ? p.backButton(() => game.act({ type: 'back' })) : null;
    page.appendChild(p.head('選手作成', back));

    // ---- 名前 ----
    const nameBox = p.el('div', 'create-section create-name');
    const nameHead = p.el('div', 'create-section-head');
    const nameLabel = p.el('label', 'create-label', '名前');
    nameLabel.setAttribute('for', 'create-name-input');
    nameLabel.setAttribute('data-label', '');
    nameHead.appendChild(nameLabel);
    nameHead.appendChild(p.el('span', 'create-limit', max + '文字まで'));
    nameBox.appendChild(nameHead);

    const row = p.el('div', 'create-name-row');
    const input = p.el('input', 'create-input');
    input.id = 'create-name-input';
    input.type = 'text';
    input.maxLength = max;
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.setAttribute('enterkeyhint', 'done');
    input.value = draft.name || '';
    input.addEventListener('input', () => {
      draft.name = input.value;
    });
    row.appendChild(input);
    const suggest = p.button('おまかせ', {
      action: 'suggest',
      cls: 'create-suggest',
      onClick: () => {
        const name = Dopa.engine.suggestName(game.state(), draft.suggest);
        draft.suggest += 1;
        draft.name = name;
        input.value = name;
      },
    });
    row.appendChild(suggest);
    nameBox.appendChild(row);
    nameBox.appendChild(p.el('p', 'create-hint', '空のままなら、おまかせで付けます'));
    page.appendChild(nameBox);

    // ---- ファイトスタイル ----
    const styleBox = p.el('div', 'create-section create-styles');
    const styleHead = p.el('div', 'create-section-head');
    const styleLabel = p.el('span', 'create-label', 'ファイトスタイル');
    styleLabel.setAttribute('data-label', '');
    styleHead.appendChild(styleLabel);
    styleBox.appendChild(styleHead);
    const list = p.el('div', 'style-list');
    list.setAttribute('role', 'radiogroup');
    const cards = [];
    const mark = () => {
      cards.forEach((c) => {
        const on = c.getAttribute('data-style') === draft.style;
        c.setAttribute('aria-checked', on ? 'true' : 'false');
        c.classList.toggle('style-card-on', on);
      });
    };
    choices.forEach((c) => {
      const card = styleCard(c, config, (key) => {
        draft.style = key;
        mark();
      });
      cards.push(card);
      list.appendChild(card);
    });
    mark();
    styleBox.appendChild(list);
    page.appendChild(styleBox);

    // ---- 決定（主ボタン。いちばん下） ----
    const menu = p.el('div', 'create-menu');
    menu.appendChild(
      p.button('決定', {
        action: 'decide',
        cls: 'btn-primary',
        primary: true,
        onClick: () => {
          draft.name = input.value;
          game.act({ type: 'createBoxer', name: draft.name, style: draft.style });
        },
      })
    );
    page.appendChild(menu);

    root.appendChild(page);
  }

  ui.registerScreen('create', {
    render,
    // 見本の作り方（src/ui/presets.js）。どれもシード1の通常モードで、モードを選んだ直後（局面 create）
    base: { seed: 1, mode: 'normal' },
    presets: {
      // 8文字の名前を入れ、既定でない（view.choices の2つ目の）スタイルを選んだ。入力は画面だけが持つ状態（draft）
      filled: {
        seed: 1,
        mode: 'normal',
        longName: true,
        draft: ({ playerName, view }) => ({ name: playerName, style: view.choices[1].key }),
        expect: (view) => (view.choices.length > 1 ? true : 'スタイルが2つ以上ない'),
      },
    },
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
