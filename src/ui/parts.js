'use strict';
// 画面に共通の部品（T-203 で screen-title.js の el() をここへ出した）。
// どの画面からも Dopa.ui.parts.el などで使う。ゲームのルールは持たない。
//
//   el(tag, attrs, children)  要素を作る。attrs の text は textContent、ほかは属性。children は要素の配列
//   label(text, attrs)        ラベル・項目名の span（data-label を付ける。13px 以上か自己テストが見る）
//   backButton(onTap)         画面の上の行に置く「戻る」（主ボタンではない）
//   header(title, onBack)     画面の上の行（「戻る」と見出し）。onBack がなければ「戻る」を出さない
//   confirmGroup(onArm)       2回押しの組（T-207 で screen-classchange.js から出した。ジム選択と階級の変更が使う）。下の説明
//   notice(opts)              知らせの画面の形（T-212。見出し・中身・上の段・いちばん下の主ボタン）。下の説明
//   noticeFx(wrap, opts)      知らせの画面の演出の進め方（T-409。止まる画面の1つの段）。下の説明
//   once(fn)                  fn を1回だけ呼ぶ関数（T-409。演出の締めくくりの音を1回だけ鳴らす）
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

  // 知らせの画面の形（T-212。プロテスト・昇格とランキング・節目のまとめが同じ形を使う。あとの知らせの画面も使える）。
  //   const n = notice({ name, title, tone, lead, body, upper, primaryText, primaryAction });
  //   n.wrap     画面の入れ物（.nt と .nt-<name>。tone があれば .nt-tone-<tone>。#app に入れるのは画面の側）
  //   n.primary  いちばん下の主ボタン（data-primary、data-action は primaryAction）。押したときの動きは画面の側で付ける
  // 並び（上から）：見出し（header。「戻る」はない）→ lead（選手の名前と級などの1行。省略可）→ body（中身。上下のまん中）→
  //   upper（主ボタンの上の段のボタンと注意の文。省略可。2回押しのボタンはここに置く。企画書 V1）→ 主ボタン。
  // ゲームのルールは持たない（中身は画面が view と config から作って渡す）。見た目は src/styles/parts.css の .nt-*
  function notice(opts) {
    const o = opts || {};
    const children = [header(o.title || '', null)];
    if (o.lead && o.lead.length) children.push(el('div', { class: 'nt-lead', 'data-lead': '' }, o.lead));
    children.push(el('div', { class: 'nt-body', 'data-body': '' }, o.body || []));
    if (o.upper && o.upper.length) children.push(el('div', { class: 'nt-upper', 'data-upper': '' }, o.upper));
    const primary = el('button', { type: 'button', class: 'nt-next', 'data-primary': '', 'data-action': o.primaryAction || 'next' }, [
      el('span', { 'data-nowrap': '', text: o.primaryText || '' }),
    ]);
    children.push(primary);
    const cls = 'nt' + (o.name ? ' nt-' + o.name : '') + (o.tone ? ' nt-tone-' + o.tone : '');
    return { wrap: el('div', { class: cls }, children), primary: primary };
  }

  // キーごとに決まった言葉の表（config の reasonLabels・introLabels など。D-059）から、key の言葉を引く。
  // key がないとき・表にない値のときは none のキーの言葉（docs/api.md 7節 E30。E8 の belowTitleLabels.none と同じ使い方）
  function keyLabel(labels, key) {
    const table = labels || {};
    if (key !== undefined && key !== null && key !== 'none' && Object.prototype.hasOwnProperty.call(table, key)) return table[key];
    return table.none === undefined ? '' : table.none;
  }

  // 知らせの画面の演出の進め方（T-409。docs/api.md 9節「演出（M4）」・docs/backlog.md M4 の F1〜F9。止まる画面の1つの段）。
  // T-408 の継承の瞬間（screen-milestone.js の inheritFx）と同じ形を、ドクターストップ・勇退の花道・プロテスト・昇格で使う。
  //   const fx = noticeFx(wrap, { stage, cssVar, enter(frozen), leave() })
  //     stage  段の名前（data-fx の値。Dopa.ui.timing の場面の名前と同じ）
  //     cssVar 長さを渡す CSS 変数の名前（'--fx-…'。CSS はこれで keyframes の長さを受ける）
  //     enter  段の DOM を足す（frozen は見本〔draft.fx〕で止めて描くときに真、進行が動かすときに偽）。省略可
  //     leave  enter で足したものを外す（演出のない描き方と同じ DOM に戻す。F3）。省略可
  //   fx.show()      見本：段で止めた見た目にして data-fx を立てる（時間で動かない。K3）
  //   fx.play(done)  進行が描いた画面：Dopa.ui.timing.wait(stage) のあいだ演出を見せ、終わったら finish() して done() を呼ぶ。
  //                  長さが 0（動きを減らす設定・setScale(0)）なら何もせず false（演出を出さない）
  //   fx.finish()    演出を終えた見た目にする（data-fx・data-fx-live・style を外す）。演出の途中で押したとき（F6）
  //   fx.running()   演出の途中か
  // 入れ物の style 属性は、演出のあいだだけ長さの CSS 変数を持つ（終わったら外す。もとの入れ物は style を持たない）
  function noticeFx(wrap, opts) {
    const o = opts || {};
    let timer = null;
    let running = false;
    let entered = false;

    function enter(frozen) {
      if (entered) return;
      entered = true;
      if (typeof o.enter === 'function') o.enter(frozen);
    }

    function show() {
      enter(true);
      wrap.setAttribute('data-fx', o.stage);
    }

    function finish() {
      if (timer !== null) global.clearTimeout(timer);
      timer = null;
      running = false;
      if (entered && typeof o.leave === 'function') o.leave();
      entered = false;
      wrap.removeAttribute('data-fx');
      wrap.removeAttribute('data-fx-live');
      wrap.removeAttribute('style');
    }

    function play(done) {
      const ms = ui.timing.wait(o.stage);
      if (!(ms > 0)) return false;
      running = true;
      wrap.setAttribute('data-fx-live', '');
      // style 属性の文字で渡す（演出が終わった DOM を、演出のない描き方と同じにするため。milestone・fight と同じ）
      wrap.setAttribute('style', o.cssVar + ': ' + ms + 'ms');
      enter(false);
      wrap.setAttribute('data-fx', o.stage);
      timer = global.setTimeout(() => {
        timer = null;
        if (!running || !wrap.isConnected) return;
        finish();
        if (typeof done === 'function') done();
      }, ms);
      return true;
    }

    return { show: show, play: play, finish: finish, running: () => running };
  }

  function once(fn) {
    let called = false;
    return function () {
      if (called) return;
      called = true;
      fn();
    };
  }

  ui.parts = { el: el, label: label, backButton: backButton, header: header, confirmGroup: confirmGroup, notice: notice, keyLabel: keyLabel, noticeFx: noticeFx, once: once };
})(typeof globalThis !== 'undefined' ? globalThis : this);
