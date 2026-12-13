'use strict';
// 画面の小さな部品（T-204 から）。画面のファイル（screen-*.js）が使う。ゲームのルールは持たない。
//   ui.parts.el(tag, cls, text)                 要素を作る
//   ui.parts.button(cls, text, onClick)          ボタン（class="btn …"、type="button"）
//   ui.parts.confirmButton(cls, text, armedText, onConfirm)
//       2回押しのボタン（取り返せない選択。企画書 V1、K7）。data-confirm を付ける。1回目で data-armed を立てて文字を
//       armedText に替え、2回目で onConfirm を呼ぶ。時間で元に戻すことはしない（見本を動かさない。K3）。
//       画面が描き直されれば元に戻る（描き直しで新しいボタンになる）。aria-disabled="true" の間は、1回目も2回目も
//       何もしない（確かめの見た目にもならない。練習の画面の、止まったリールを見せている間。T-209 の差し戻し）
//   ui.parts.topRow(head, onBack)                上の行（左に「戻る」、まん中に見出し。onBack がなければ「戻る」を出さない）

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});
  const doc = global.document;

  function el(tag, cls, text) {
    const node = doc.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function button(cls, text, onClick) {
    const b = el('button', 'btn ' + cls, text);
    b.type = 'button';
    if (onClick) b.addEventListener('click', onClick);
    return b;
  }

  function confirmButton(cls, text, armedText, onConfirm) {
    const b = button(cls, text);
    b.setAttribute('data-confirm', '');
    b.addEventListener('click', () => {
      if (b.getAttribute('aria-disabled') === 'true') return;
      if (!b.hasAttribute('data-armed')) {
        b.setAttribute('data-armed', '');
        b.textContent = armedText;
        return;
      }
      b.removeAttribute('data-armed');
      b.textContent = text;
      onConfirm();
    });
    return b;
  }

  function topRow(head, onBack) {
    const top = el('div', 'screen-top');
    if (onBack) {
      const back = button('btn-sub btn-back', '戻る', onBack);
      back.setAttribute('data-action', 'back');
      back.setAttribute('data-label', '');
      top.appendChild(back);
    } else {
      top.appendChild(el('span', 'screen-top-spacer'));
    }
    top.appendChild(el('h1', 'screen-head', head));
    top.appendChild(el('span', 'screen-top-spacer'));
    return top;
  }

  ui.parts = { el, button, confirmButton, topRow };
})(typeof globalThis !== 'undefined' ? globalThis : this);
