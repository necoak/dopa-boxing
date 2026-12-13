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
//   ui.sortBar.boxerKeys(config, get)       保存した選手の並べ替え4つ（評価・最高位・防衛回数・作成日。T-216 で先輩選択から移した）。
//                                           get(item) が保存の記録の形（rank・bestTitle・defenses・createdAt を持つもの）を返す。
//                                           先輩選択は (it) => it.choice、名鑑は (r) => r。T-220 も使い回す。DOM なしで使える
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

  // 保存した選手の並べ替えの言い方（T-206 の先輩選択と、T-216 の名鑑と、T-220 の保存がいっぱいで同じ）
  const BOXER_SORT = {
    rank: { label: '評価', desc: '高い順', asc: '低い順' },
    best: { label: '最高位', desc: '高い順', asc: '低い順' },
    defenses: { label: '防衛回数', desc: '多い順', asc: '少ない順' },
    created: { label: '作成日', desc: '新しい順', asc: '古い順' },
  };

  // 最高位の並び（低い → 高い）：ランカーに届かず、国内ランカー、config の王座の並び（国内・環太平洋・世界）
  function bestOrder(config) {
    return ['none', 'ranked'].concat(((config.career && config.career.titles) || []).map((t) => t.key));
  }

  // 並べ替え4つ（比べる値は保存の記録の形から。評価は config.ranks の並び〔先頭が高い〕、作成日は ISO の文字列の大小。
  // 作成日のない古い記録は null〔いちばん古い〕。docs/api.md 8節）
  function boxerKeys(config, get) {
    const ranks = (config.ranks || []).map((r) => r.rank);
    const best = bestOrder(config);
    const def = (key, value) => Object.assign({ key, value: (it) => value(get(it) || {}) }, BOXER_SORT[key]);
    return [
      def('rank', (b) => {
        const i = ranks.indexOf(b.rank);
        return i < 0 ? null : ranks.length - i;
      }),
      def('best', (b) => {
        const i = best.indexOf(b.bestTitle);
        return i < 0 ? null : i;
      }),
      def('defenses', (b) => b.defenses || 0),
      def('created', (b) => (typeof b.createdAt === 'string' ? b.createdAt : null)),
    ];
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

  ui.sortBar = { create, order, compare, boxerKeys, bestOrder, BOXER_SORT };
})(typeof globalThis !== 'undefined' ? globalThis : this);
