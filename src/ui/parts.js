'use strict';
// 画面に共通の部品（T-203 で screen-title.js の el() をここへ出した）。
// どの画面からも Dopa.ui.parts.el などで使う。ゲームのルールは持たない。
//
//   el(tag, attrs, children)  要素を作る。attrs の text は textContent、ほかは属性。children は要素の配列
//   label(text, attrs)        ラベル・項目名の span（data-label を付ける。13px 以上か自己テストが見る）
//   backButton(onTap)         画面の上の行に置く「戻る」（主ボタンではない）
//   header(title, onBack)     画面の上の行（「戻る」と見出し）。onBack がなければ「戻る」を出さない
//   confirmGroup(onArm)       2回押しの組（T-207 で screen-classchange.js から出した。ジム選択と階級の変更が使う）。下の説明
//
// 13px の目印（企画書 U6「ラベルと項目名は13px以上」。src/ui/selftest.js の「ラベルと項目名が13px以上（U6）」が読む）
//   data-label を付けた要素と、その中で文字を持つ要素は、CSS の --fs-label（13px）以上にする。
//   ボタン（button と [role="button"]）の文字は、目印がなくてもラベルとして同じ検査をする。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});
  const doc = global.document;

  function el(tag, attrs, children) {
    const node = doc.createElement(tag);
    for (const k of Object.keys(attrs || {})) {
      if (k === 'text') node.textContent = attrs[k];
      else node.setAttribute(k, attrs[k]);
    }
    for (const c of children || []) node.appendChild(c);
    return node;
  }

  function label(text, attrs) {
    return el('span', Object.assign({ 'data-label': '', text: text }, attrs || {}));
  }

  function backButton(onTap) {
    const node = el('button', { type: 'button', class: 'parts-back', 'data-action': 'back' }, [
      el('span', { class: 'parts-back-arrow', 'aria-hidden': 'true', text: '‹' }),
      el('span', { 'data-nowrap': '', text: '戻る' }),
    ]);
    node.addEventListener('click', onTap);
    return node;
  }

  function header(title, onBack) {
    const children = [];
    if (onBack) children.push(backButton(onBack));
    children.push(el('h1', { class: 'parts-head-title', 'data-label': '', 'data-nowrap': '', text: title }));
    return el('div', { class: 'parts-head' }, children);
  }

  // 2回押しの組（企画書 V1「取り返せない選択は2回押し」。docs/backlog.md M2 の PM が決めたこと7）。
  //   const group = confirmGroup(onArm);
  //   group.add(button, fire, confirm)  ボタンを組に入れる。confirm が真なら data-confirm を付ける（2回押しの印）。
  //                                     押すと：confirm でなければすぐ fire()。confirm なら、構えて（data-armed）いれば fire()、
  //                                     構えていなければ、組のほかのボタンの構えを外してこのボタンを構え、onArm(button) を呼ぶ
  //   group.arm(button)                 押さずに構えた状態にする（見本で「1回押したところ」を描くとき）。onArm(button) も呼ぶ
  //   group.disarm()                    組の構えを全部外す
  //   group.armed()                     構えているボタン（なければ null）
  // 構えても見た目の高さは変えない（注意の文を替えるときは、画面の側で高さを取っておく）。ゲームのルールは持たない
  // （どれを2回押しにするかは、画面が view を見て confirm で渡す）。
  function confirmGroup(onArm) {
    const members = [];
    let current = null;

    function disarm() {
      for (const b of members) b.removeAttribute('data-armed');
      current = null;
    }

    function arm(button) {
      disarm();
      button.setAttribute('data-armed', '');
      current = button;
      if (onArm) onArm(button);
    }

    function add(button, fire, confirm) {
      if (confirm) button.setAttribute('data-confirm', '');
      members.push(button);
      button.addEventListener('click', () => {
        if (!confirm || button.hasAttribute('data-armed')) {
          fire();
          return;
        }
        arm(button);
      });
      return button;
    }

    return { add: add, arm: arm, disarm: disarm, armed: () => current };
  }

  ui.parts = { el: el, label: label, backButton: backButton, header: header, confirmGroup: confirmGroup };
})(typeof globalThis !== 'undefined' ? globalThis : this);
