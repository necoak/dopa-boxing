'use strict';
// 並べ替えの部品（T-206 で作った。選手名鑑 T-216、保存がいっぱい T-220 が使い回す。D-072）。
// ゲームのルールは持たない。比べる値は、使う画面が view・保存の記録・config から取って渡す。
//
// 使い方
//   const bar = ui.sortBar.create({
//     keys: [
//       { key: 'bonus', label: 'ボーナス', value: (item) => 比べる値（数か文字列。null は一番小さいとみなす）,
//         desc: '高い順', asc: '低い順' },          // 向きの言い方（いまの並べ替えのボタンに出す）
//       ...
//     ],
//     initial: { key: 'bonus', desc: true },       // 最初の並べ替え（先輩選択はボーナスの高い順、名鑑は作成日の新しい順）
//     onChange: (state) => { ... },                // 押されたあとに呼ぶ。state は { key, desc }。画面はここで一覧を並べ直す
//   });
//   bar.node            ボタンの列（div.sort-bar[data-sort-bar]）。画面の見出しの下など、一覧の外（動かない所）に置く
//   bar.state()         いまの { key, desc }
//   bar.order(items)    items をいまの並べ替えで並べた新しい配列（items は書き換えない）
//   bar.press(key)      ボタンを押したのと同じ（自己テストと e2e が使ってよい）
//   ui.sortBar.order(items, keyDef, desc)   DOM なしで並べる（node のテストからも使える）
//
// 押したときの動き：ほかのボタン → そのボタンの並べ替えで、向きは desc（高い順・多い順・新しい順）。
// 同じボタンをもう一度 → 向きを逆にする。
//
// 並べ方：値の小さい順（同じ値なら items の前のほうが先。安定）を作り、desc ならそれをそっくり逆にする。
// だから「押し直すと逆の順」は、同じ値の並びも含めてちょうど逆になる（desc で同じ値なら items の後ろのほう〔保存の新しいほう〕が先）。
//
// 目印（自己テストと e2e が読む）：ボタンは button[data-sort="key"]。いまの並べ替えのボタンに aria-pressed="true" と
// data-dir="desc" / "asc"、ほかは aria-pressed="false"。向きの言い方は [data-sort-dir]。
// 見た目は src/styles/sortbar.css（ボタンの文字が1行に収まる幅を取り、幅320でも5つが1列に並ぶ）。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  function compare(a, b) {
    const an = a === null || a === undefined;
    const bn = b === null || b === undefined;
    if (an || bn) return an && bn ? 0 : an ? -1 : 1;
    return a < b ? -1 : a > b ? 1 : 0;
  }

  function order(items, keyDef, desc) {
    const rows = (items || []).map((item, i) => ({ item, i, v: keyDef.value(item) }));
    rows.sort((x, y) => compare(x.v, y.v) || x.i - y.i);
    if (desc) rows.reverse();
    return rows.map((r) => r.item);
  }

  function create(opts) {
    const P = ui.parts;
    const keys = opts.keys || [];
    const byKey = {};
    keys.forEach((k) => {
      byKey[k.key] = k;
    });
    const first = opts.initial && byKey[opts.initial.key] ? opts.initial : { key: keys[0].key, desc: true };
    const state = { key: first.key, desc: first.desc !== false };
    const node = P.el('div', 'sort-bar');
    node.setAttribute('data-sort-bar', '');
    const buttons = {};
    const dirs = {};

    function paint() {
      keys.forEach((k) => {
        const b = buttons[k.key];
        const on = k.key === state.key;
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
        if (on) b.setAttribute('data-dir', state.desc ? 'desc' : 'asc');
        else b.removeAttribute('data-dir');
        dirs[k.key].textContent = on ? (state.desc ? k.desc : k.asc) : '';
      });
    }

    function press(key) {
      if (!byKey[key]) return;
      if (state.key === key) state.desc = !state.desc;
      else {
        state.key = key;
        state.desc = true;
      }
      paint();
      if (typeof opts.onChange === 'function') opts.onChange({ key: state.key, desc: state.desc });
    }

    keys.forEach((k) => {
      const b = P.button('btn-sub sort-btn', null, () => press(k.key));
      b.setAttribute('data-sort', k.key);
      const label = P.el('span', 'sort-label', k.label);
      label.setAttribute('data-label', '');
      label.setAttribute('data-nowrap', '');
      b.appendChild(label);
      const dir = P.el('span', 'sort-dir');
      dir.setAttribute('data-sort-dir', '');
      dir.setAttribute('data-nowrap', '');
      b.appendChild(dir);
      dirs[k.key] = dir;
      buttons[k.key] = b;
      node.appendChild(b);
    });
    paint();

    return {
      node,
      state: () => ({ key: state.key, desc: state.desc }),
      order: (items) => order(items, byKey[state.key], state.desc),
      press,
    };
  }

  ui.sortBar = { create, order, compare };
})(typeof globalThis !== 'undefined' ? globalThis : this);
