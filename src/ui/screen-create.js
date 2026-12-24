'use strict';
// 選手作成（入力）の画面（企画書3節「プレイヤーが決めるもの」・17節「画面一覧」の選手作成。T-204）。
// 名前の入力欄と「おまかせ」、ファイトスタイル3つ（名前、特徴、+される初期能力2つ）、「決定」（主ボタン、いちばん下）、「戻る」（上の行）。
// - 名前は Dopa.config.create.nameMaxLength 文字まで。空のまま「決定」してもよい（エンジンが名前を付ける）
// - 「おまかせ」は Dopa.engine.suggestName(state, n) の名前を入れる（n は押した回数。押すたびに別の名前。画面に名前の表を持たない）
// - スタイルは最初から1つ選ばれている（出せる操作のうち先頭。いまは config の先頭のファイター）
// - 入れた名前と選んだスタイルは Dopa.ui.game.memo('create') に控え、抽選の結果から「戻る」で戻ってきたときに出し直す
//   （エンジンの「戻る」は入力の前の状態に戻すので、入力は画面の側で持つ）
// - 「決定」で createBoxer をかけ、抽選の結果（created）へ進む
//
// 状態（data）：src/ui/game.js の { state, view, actions, events }。見本は src/ui/presets.js の表から作る。
//   data.draft（{ name, style }）があれば、それを入力の初めの値にする（見本 filled）

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  function abilityLabel(config, key) {
    for (const a of config.abilities) if (a.key === key) return a.label;
    return key;
  }

  // 名前を上限の文字数で切る（サロゲートペアを割らない）
  function clip(text, max) {
    const chars = Array.from(text || '');
    return chars.length > max ? chars.slice(0, max).join('') : text || '';
  }

  function render(root, data, ctx) {
    const el = ui.parts.el;
    const game = ui.game;
    const config = ctx.config;
    const view = data.view;
    const max = config.create.nameMaxLength;

    // 出せる操作（actions）にあるスタイルだけを出す
    const styles = view.choices.filter((c) => game.find(data, (a) => a.type === 'createBoxer' && a.style === c.key));
    const has = (key) => styles.some((c) => c.key === key);

    // 入力の初めの値：見本の draft → 控え（memo）→ 空と先頭のスタイル
    const memo = game.memo('create');
    const start = data.draft || memo;
    memo.name = clip(start.name || '', max);
    memo.style = start.style && has(start.style) ? start.style : styles.length ? styles[0].key : null;
    if (!(memo.suggested >= 0)) memo.suggested = 0;

    const back = game.find(data, (a) => a.type === 'back');
    const head = ui.parts.header('選手を作る', () => (back ? game.act(data, back) : game.toTitle()));

    // 名前
    const input = el('input', {
      type: 'text',
      class: 'create-name-input',
      'data-name': '',
      maxlength: String(max),
      autocomplete: 'off',
      enterkeyhint: 'done',
      'aria-label': '名前',
      placeholder: 'おまかせでもよい',
    });
    input.value = memo.name;
    const keep = () => {
      const v = clip(input.value, max);
      if (v !== input.value) input.value = v;
      memo.name = v;
    };
    input.addEventListener('input', (e) => {
      if (!e.isComposing) keep();
    });
    input.addEventListener('compositionend', keep);

    const suggest = el('button', { type: 'button', class: 'create-suggest', 'data-action': 'suggest' }, [el('span', { 'data-nowrap': '', text: 'おまかせ' })]);
    suggest.addEventListener('click', () => {
      input.value = clip(Dopa.engine.suggestName(data.state, memo.suggested), max);
      memo.suggested += 1;
      memo.name = input.value;
    });

    const nameBox = el('div', { class: 'create-section' }, [
      el('div', { class: 'create-section-head' }, [
        ui.parts.label('名前', { class: 'create-section-label' }),
        el('span', { class: 'create-section-note', 'data-nowrap': '', text: max + '文字まで' }),
      ]),
      el('div', { class: 'create-name-row' }, [input, suggest]),
    ]);

    // スタイル
    const list = el('div', { class: 'create-styles', role: 'group', 'aria-label': 'スタイル' });
    const cards = [];
    const mark = () => {
      for (const c of cards) {
        const on = c.getAttribute('data-style') === memo.style;
        c.setAttribute('aria-pressed', on ? 'true' : 'false');
        if (on) c.setAttribute('data-selected', '');
        else c.removeAttribute('data-selected');
      }
    };
    for (const s of styles) {
      const bonus = s.bonus.map((k) => abilityLabel(config, k)).join('・');
      const card = el('button', { type: 'button', class: 'create-style', 'data-style': s.key, 'aria-pressed': 'false' }, [
        el('span', { class: 'create-style-top' }, [
          el('span', { class: 'create-style-check', 'aria-hidden': 'true' }),
          el('span', { class: 'create-style-label', 'data-nowrap': '', text: s.label }),
          el('span', { class: 'create-style-bonus', 'data-bonus': '', 'data-nowrap': '', text: bonus + ' +' + config.create.styleBonus }),
        ]),
        // 特徴の文は parts.phrases の行を詰める形（T-506c。WebKit で語の途中で折らない。D-172 (2)）
        el('span', { class: 'create-style-note', 'data-note': '' }, [ui.parts.phrases(s.note, { class: 'phrases-fill' })]),
      ]);
      card.addEventListener('click', () => {
        memo.style = s.key;
        mark();
      });
      cards.push(card);
      list.appendChild(card);
    }
    mark();

    const styleBox = el('div', { class: 'create-section' }, [
      el('div', { class: 'create-section-head' }, [ui.parts.label('スタイル', { class: 'create-section-label' })]),
      list,
    ]);

    // 決定（主ボタン、いちばん下）
    const decide = el('button', { type: 'button', class: 'create-decide', 'data-primary': '', 'data-action': 'decide' }, [el('span', { 'data-nowrap': '', text: '決定' })]);
    decide.addEventListener('click', () => {
      keep();
      const action = game.find(data, (a) => a.type === 'createBoxer' && a.style === memo.style);
      if (!action) return;
      game.act(data, { type: 'createBoxer', style: action.style, name: memo.name });
    });

    root.appendChild(el('div', { class: 'create' }, [head, el('div', { class: 'create-body' }, [nameBox, styleBox]), decide]));
  }

  ui.addScreen('create', {
    data: ui.presets.defaultFor('create'),
    presets: ui.presets.forScreen('create'),
    render: render,
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
