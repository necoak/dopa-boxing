'use strict';
// モード選択の画面（T-203。企画書17節「画面一覧」のモード選択、14節「難易度モード」）。
// 通常・接待・超接待の大きなボタン3つ。それぞれに1行の説明（view.choices の note）と、経験値の基礎の倍率
// （view.choices の growthRate。例「経験値 ×1.0」）を出す。能力の上限はどのモードも同じなので出さない（M1.6）。
// 上の行に「戻る」（タイトルへ。企画書17節「始めるまでの『戻る』」）。
//
// - ボタンは actions にある chooseMode だけから出す（T-203 の完了条件1）。選べないモード（view.choices の locked）は
//   actions に出ないので、押せるボタンにしない（T-204 の完了条件10、D-066）：同じ形の押せない札（div。aria-disabled）にして、
//   選べない理由の1行を出す。押しても何も起きない
// - view.choices の usesReroll が true のモード（もう選手を引いていて、引いたときと別のモード）には、選ぶと引き直しを1回使う
//   ことの1行を出す（残りは view.reroll.left）。印のどちらもないモードは T-203 のまま
// - 主ボタン（data-primary）は、actions にあるモードのうち view.choices の並び（config の並び）の先頭（ふつうは「通常」。
//   通常が locked のときは引いたときのモード）。企画書 V1 に合わせていちばん下に置き、ほかのモードはその上に、
//   下から config の並びで積む（印がなければ上から 超接待・接待・通常）
// - 説明・倍率・モード名は view と config の値をそのまま出す。数を画面のコードに書かない（K5）
// - ラベルと項目名（モード名、経験値の倍率、「戻る」）には data-label を付ける（自己テスト「ラベルと項目名が13px以上（U6）」）

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});
  const doc = global.document;

  const TEXT = {
    head: 'モード選択',
    lead: '難しさを選んでください',
    back: '戻る',
    rate: '経験値 ×',
    usesReroll: (left) => '選ぶと引き直しを1回使う（残り' + left + '回）',
    locked: '引き直しが残っていないので選べません',
  };
  ui.modeText = TEXT;

  // 倍率の見せ方：整数なら小数1桁（1 → 「1.0」）、そうでなければ値のまま（0.85 → 「0.85」）
  function formatRate(rate) {
    return Number.isInteger(rate) ? rate.toFixed(1) : String(rate);
  }
  ui.formatRate = formatRate;

  function el(tag, cls, text) {
    const node = doc.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  // locked なら押せない札（div）、そうでなければボタン。view は印の1行（引き直しの残り）に使う
  function choiceButton(choice, primary, game, view) {
    const locked = !game.find({ type: 'chooseMode', mode: choice.key });
    const b = el(locked ? 'div' : 'button', 'btn mode-choice ' + (primary ? 'btn-primary' : 'btn-sub') + (locked ? ' is-locked' : ''));
    if (locked) {
      b.setAttribute('aria-disabled', 'true');
      b.setAttribute('data-locked', '');
    } else {
      b.type = 'button';
      b.setAttribute('data-action', 'chooseMode');
    }
    b.setAttribute('data-mode', choice.key);
    if (primary) b.setAttribute('data-primary', '');

    const top = el('span', 'mode-choice-top');
    const label = el('span', 'mode-choice-label', choice.label);
    label.setAttribute('data-label', '');
    label.setAttribute('data-nowrap', '');
    top.appendChild(label);
    const rate = el('span', 'mode-choice-rate', TEXT.rate + formatRate(choice.growthRate));
    rate.setAttribute('data-label', '');
    rate.setAttribute('data-nowrap', '');
    rate.setAttribute('data-rate', '');
    top.appendChild(rate);
    b.appendChild(top);

    const note = el('span', 'mode-choice-note', choice.note);
    note.setAttribute('data-nowrap', '');
    note.setAttribute('data-note', '');
    b.appendChild(note);

    // 印の1行（T-204）：選べない理由、または選ぶと引き直しを1回使うこと
    if (locked) {
      const why = el('span', 'mode-choice-mark is-locked', TEXT.locked);
      why.setAttribute('data-mark', 'locked');
      b.appendChild(why);
      return b;
    }
    if (choice.usesReroll) {
      const mark = el('span', 'mode-choice-mark', TEXT.usesReroll(view.reroll.left));
      mark.setAttribute('data-mark', 'usesReroll');
      mark.setAttribute('data-nowrap', '');
      b.appendChild(mark);
    }

    b.addEventListener('click', () => game.send({ type: 'chooseMode', mode: choice.key }));
    return b;
  }

  function render(root, ctx) {
    const game = ctx.game;
    if (!game) throw new Error('進行（Dopa.ui.game）が読めていません');
    // ?screen=mode で直接開いたときは、ここで state を作る（シードは ?seed= か新しく。モード選択の見た目はシードによらない）
    game.ensure();
    const view = game.view();
    if (view.phase !== 'mode') throw new Error('モード選択の局面ではありません: ' + view.phase);

    const page = el('div', 'screen mode');

    const top = el('div', 'screen-top');
    const back = el('button', 'btn btn-sub btn-back', TEXT.back);
    back.type = 'button';
    back.setAttribute('data-action', 'back');
    back.setAttribute('data-label', '');
    back.addEventListener('click', () => game.back());
    top.appendChild(back);
    top.appendChild(el('h1', 'screen-head', TEXT.head));
    top.appendChild(el('span', 'screen-top-spacer'));
    page.appendChild(top);

    page.appendChild(el('p', 'screen-lead', TEXT.lead));
    page.appendChild(el('div', 'screen-fill'));

    // actions にある chooseMode のモードはボタン、ないモード（locked）は押せない札。
    // actions にあるモードのうち view.choices の並び（config の並び）の先頭が主ボタンで、いちばん下
    const choices = view.choices || [];
    const open = choices.filter((c) => game.find({ type: 'chooseMode', mode: c.key }));
    const primary = open[0] || null;
    const list = el('div', 'mode-list');
    choices
      .filter((c) => c !== primary)
      .reverse()
      .concat(primary ? [primary] : [])
      .forEach((c) => list.appendChild(choiceButton(c, c === primary, game, view)));
    page.appendChild(list);

    root.appendChild(page);
  }

  ui.registerScreen('mode', { render, presets: ui.presets ? ui.presets.names('mode') : [] });
})(typeof globalThis !== 'undefined' ? globalThis : this);
