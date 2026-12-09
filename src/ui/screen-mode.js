'use strict';
// モード選択（T-203。企画書17節「画面一覧」のモード選択、14節「難易度モード」）。phase は mode。
// 通常・接待・超接待の大きなボタン3つ。それぞれに1行の説明と能力の上限（view.choices の note・abilityCap）。
// 名前・説明・上限は view から出す（画面のコードに数と言葉を書かない）。
// 主ボタンは view.choices の先頭（エンジンが create で既定にするモード＝通常）。いちばん下に置く（企画書 V1）ので、
// ボタンは view.choices の逆の順に並べる（上から 超接待・接待・通常）。
// actions にない chooseMode のボタンは出さない。「戻る」は画面の上の行で、タイトルへ戻る
// （mode はエンジンの最初の局面で、エンジンの back はない。状態を捨ててタイトルを出す）。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  function modeButton(choice, primary, game) {
    const p = ui.parts;
    const b = p.button(null, { action: 'mode', cls: 'mode-btn' + (primary ? ' mode-btn-primary' : ''), primary });
    b.setAttribute('data-mode', choice.key);

    const top = p.el('span', 'mode-top');
    const name = p.el('span', 'mode-name', choice.label);
    name.setAttribute('data-label', '');
    name.setAttribute('data-nowrap', '');
    top.appendChild(name);

    const cap = p.el('span', 'mode-cap');
    cap.setAttribute('data-nowrap', '');
    const capLabel = p.el('span', 'mode-cap-label', '能力の上限');
    capLabel.setAttribute('data-label', '');
    cap.appendChild(capLabel);
    cap.appendChild(p.el('span', 'mode-cap-value', choice.abilityCap));
    top.appendChild(cap);
    b.appendChild(top);

    b.appendChild(p.el('span', 'mode-note', choice.note));
    b.addEventListener('click', () => game.act({ type: 'chooseMode', mode: choice.key }));
    return b;
  }

  function render(root, ctx) {
    const game = ctx.game;
    if (!game) throw new Error('mode の画面に進行（ctx.game）がありません');
    const p = ui.parts;
    const choices = game.view.choices || [];
    const page = p.page('mode');

    page.appendChild(p.head('モード選択', p.backButton(() => ui.game.quit('title'))));
    page.appendChild(p.el('p', 'mode-lead', '選手を育てるモードを選んでください'));

    const list = p.el('div', 'mode-list');
    const shown = choices.filter((c) => game.can({ type: 'chooseMode', mode: c.key }));
    const primaryKey = choices.length ? choices[0].key : null;
    shown
      .slice()
      .reverse()
      .forEach((c) => list.appendChild(modeButton(c, c.key === primaryKey, game)));
    page.appendChild(list);

    root.appendChild(page);
  }

  ui.registerScreen('mode', {
    render,
    // ?screen=mode だけで開く状態（見本の作り方は src/ui/presets.js）。作ったばかりのゲーム（局面 mode）
    base: { seed: 1 },
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
