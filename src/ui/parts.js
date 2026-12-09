'use strict';
// 画面に共通の部品（T-203）。見た目は src/styles/parts.css（.btn・.btn-primary・.btn-back・.page・.page-head）。
// 画面のファイル（screen-*.js）は、ここの部品で DOM を作る。ゲームのルールと数は持たない。
//
//   const p = Dopa.ui.parts;
//   p.el('div', 'クラス', '文字')                 要素を作る（文字は textContent。HTML として読まない）
//   p.button('文字', { action, cls, primary, confirm, onClick })
//       <button type="button" class="btn …" data-action data-label> を作る。
//       primary: true で data-primary（その画面でふつうに進む主ボタン。画面に1つだけ）
//       confirm: true で data-confirm（2回押しのボタン。いちばん下の行に置かない）
//       文字はボタンがじかに持つので、ラベルの目印（data-label）も付ける（自己テスト「ラベルと項目名が13px以上」）
//   p.backButton(onClick)                       画面の上の行に置く「戻る」
//   p.page('画面名')                            <section class="screen 画面名 page">（縦に1画面の入れ物）
//   p.head('見出し', backButton)                 上の行（「戻る」と見出し）
//   p.pct(0.382)                                 割合（0〜1）を「N%」の数の文字に（小数1桁まで。末尾の 0 は出さない → '38.2'）。
//                                                表示の形を整えるだけで、値は計算しない（T-207）
//   p.rate(1.1)                                  倍率を「×N」の文字に（整数は小数1桁で出す → '×1.0'。T-207）
//
// ラベルの目印（docs/api.md 9節に足す候補）：
//   data-label … ラベルと項目名（能力名、カードの見出し、ボタンの文字）。文字の大きさは CSS の --fs-label（13px）以上。
//   ボタン（button・[role="button"]）がじかに持つ文字は、目印がなくてもラベルとして数える。
//   中に文字を入れ子で持つボタンは、ラベルの要素に data-label を付ける（付けないと自己テストが不合格にする）

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});
  const doc = global.document;

  function el(tag, cls, text) {
    const node = doc.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function button(label, opts) {
    const o = opts || {};
    const b = el('button', 'btn' + (o.cls ? ' ' + o.cls : ''));
    b.type = 'button';
    if (label !== undefined && label !== null) {
      b.textContent = String(label);
      b.setAttribute('data-label', '');
    }
    if (o.action) b.setAttribute('data-action', o.action);
    if (o.primary) b.setAttribute('data-primary', '');
    if (o.confirm) b.setAttribute('data-confirm', '');
    if (typeof o.onClick === 'function') b.addEventListener('click', o.onClick);
    return b;
  }

  function backButton(onClick) {
    return button('戻る', { action: 'back', cls: 'btn-back', onClick });
  }

  function page(name) {
    return el('section', 'screen ' + name + ' page');
  }

  function head(title, back) {
    const row = el('div', 'page-head');
    if (back) row.appendChild(back);
    const h = el('h1', 'page-title', title);
    h.setAttribute('data-label', '');
    h.setAttribute('data-nowrap', '');
    row.appendChild(h);
    return row;
  }

  function pct(v) {
    return String(Math.round(v * 1000) / 10);
  }

  function rate(v) {
    return '×' + (Number.isInteger(v) ? v.toFixed(1) : String(v));
  }

  ui.parts = { el, button, backButton, page, head, pct, rate };
})(typeof globalThis !== 'undefined' ? globalThis : this);
