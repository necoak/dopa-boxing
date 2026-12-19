'use strict';
// モード選択の画面（企画書14節・17節「画面一覧」のモード選択。T-203）。
// 通常・接待・超接待の大きなボタン3つ。それぞれに1行の説明と能力の上限（view.choices の note・abilityCap）。
// 説明の文は Dopa.ui.parts.phrases の折れない箱（ふつうの形。読点・句点のあとでだけ折れる。T-415。持ち越しの3 の残り）。
// 主ボタンはエンジンの既定のモード（新しい状態の view.mode。いまは「通常」）で、いちばん下に置く（企画書 V1）。
// ほかのモードは上に、上限の小さい順（config の並びの逆）に並べる。「戻る」は画面の上の行で、タイトルへ帰る
// （局面 mode にはエンジンの back がないので、エンジンの外へ出る。back があればそれをかける）。
// 選んだら Dopa.ui.game.act で chooseMode をかけ、次の局面の画面へ進む。
//
// 状態（data）：src/ui/game.js の { state, view, actions, events }
// - 既定（?screen=mode）：新しいゲームの最初の状態（?seed= がなければ決まったシード。見た目はシードによらない）

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  function card(choice, primary, onTap) {
    const el = ui.parts.el;
    const attrs = { type: 'button', class: 'mode-card' + (primary ? ' mode-card-primary' : ''), 'data-mode': choice.key };
    if (primary) attrs['data-primary'] = '';
    const node = el('button', attrs, [
      el('span', { class: 'mode-card-top' }, [
        el('span', { class: 'mode-card-label', 'data-label': '', 'data-nowrap': '', text: choice.label }),
        el('span', { class: 'mode-card-cap', 'data-nowrap': '' }, [
          el('span', { class: 'mode-card-cap-name', 'data-label': '', text: '能力の上限' }),
          el('span', { class: 'mode-card-cap-value', 'data-cap': '', text: String(choice.abilityCap) }),
        ]),
      ]),
      // 説明の文は折れない箱（parts.phrases のふつうの形。T-415。WebKit の「ドクタース/トップ」を作らない）
      el('span', { class: 'mode-card-note', 'data-note': '' }, [ui.parts.phrases(choice.note)]),
    ]);
    node.addEventListener('click', onTap);
    return node;
  }

  function render(root, data) {
    const el = ui.parts.el;
    const game = ui.game;
    const view = data.view;

    const back = game.find(data, (a) => a.type === 'back');
    const head = ui.parts.header('モードを選ぶ', () => (back ? game.act(data, back) : game.toTitle()));

    // 出せる操作（actions）にあるモードだけを出す
    const choices = view.choices.filter((c) => game.find(data, (a) => a.type === 'chooseMode' && a.mode === c.key));
    const primary = choices.filter((c) => c.key === view.mode);
    const others = choices.filter((c) => c.key !== view.mode).reverse();

    const list = el('div', { class: 'mode-list' });
    for (const c of others.concat(primary)) {
      const action = game.find(data, (a) => a.type === 'chooseMode' && a.mode === c.key);
      list.appendChild(card(c, c.key === view.mode, () => game.act(data, action)));
    }

    root.appendChild(el('div', { class: 'mode' }, [head, list]));
  }

  ui.addScreen('mode', {
    data: function () {
      return ui.game.frame(ui.game.fresh(true), []);
    },
    render: render,
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
