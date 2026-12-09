'use strict';
// ドパ拳の画面の入口（T-201。M0 の仮置き src/ui/boot.js を置き換えたもの）。
// docs/api.md 9節「画面の約束」を満たす：画面と見本の登録、?screen= と ?preset= での直接表示、
// html[data-ready]、#app[data-screen] / [data-screen-unknown]、html[data-preset]、?selftest、ui.params。
// UI はゲームのルールを持たない（CLAUDE.md「コードの決まり」）。
//
// 画面の足し方（後のタスクはこの形に合わせる）
//   画面ごとに src/ui/screen-画面名.js を作り、読み込みのときに登録する:
//     Dopa.ui.registerScreen('画面名', {
//       render: function (root, ctx) { ... },   // root は #app（空にしてから呼ぶ）。DOM を足すだけ
//       presets: { '見本名': { ...見本の中身 } }, // なくてよい。登録した順に listPresets() に並ぶ
//     });
//   ctx は { screen, preset（見本名か null）, props（見本の中身。見本でなければ {}）, params（ui.params）, config（Dopa.config） }
//   見た目は src/styles/画面名.css（src/styles/order.json に足す）。画面だけの自己テストは src/ui/selftest-画面名.js
//
// 読み込みの順（src/ui/order.json）：testapi.js → app.js → screen-*.js → selftest*.js。
// 描くのは DOMContentLoaded のあと（全部の画面が登録を済ませてから）。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});
  const doc = global.document;

  // ?screen= がないとき、知らない ?screen= が来たときに出す画面
  const DEFAULT_SCREEN = 'title';

  // 登録された画面（名前 → { render, presets }）と、その並び
  const defs = Object.create(null);
  const order = [];

  ui.registerScreen = function (name, def) {
    if (!name || !def || typeof def.render !== 'function') throw new Error('registerScreen: 名前と render が要ります: ' + name);
    if (defs[name]) throw new Error('registerScreen: 同じ名前の画面が2回登録されました: ' + name);
    defs[name] = { render: def.render, presets: def.presets || {} };
    order.push(name);
  };

  // 撮れる画面の名前の配列（tools/shot.mjs と e2e が読む）
  ui.listScreens = () => order.slice();

  // 見本の配列（{ screen, preset }）。?screen=X&preset=名前 で開ける
  ui.listPresets = () => {
    const out = [];
    for (const screen of order) {
      for (const preset of Object.keys(defs[screen].presets)) out.push({ screen, preset });
    }
    return out;
  };

  // URL の引数（docs/api.md「URL の引数」）
  function params() {
    try {
      return new global.URLSearchParams(global.location ? global.location.search : '');
    } catch (e) {
      return new global.URLSearchParams('');
    }
  }

  function render() {
    if (!doc) return;
    const root = doc.getElementById('app');
    if (!root) return;
    const html = doc.documentElement;
    const q = params();

    // 自己テストに渡す URL の引数（src/ui/testapi.js の ctx.params）
    ui.params = { screen: q.get('screen'), preset: q.get('preset'), seed: q.get('seed'), name: q.get('name'), selftest: q.has('selftest') };

    const want = ui.params.screen || DEFAULT_SCREEN;
    const known = !!defs[want];
    const screen = known ? want : DEFAULT_SCREEN;

    root.textContent = '';
    root.setAttribute('data-screen', screen);
    if (known) root.removeAttribute('data-screen-unknown');
    else root.setAttribute('data-screen-unknown', want);

    // 見本：知っている名前なら html[data-preset] を立てる。知らない名前は既定の状態で出し、data-preset-unknown を立てる
    html.removeAttribute('data-preset');
    html.removeAttribute('data-preset-unknown');
    const def = defs[screen];
    let preset = null;
    let props = {};
    const wantPreset = known ? ui.params.preset : null;
    if (wantPreset && def && Object.prototype.hasOwnProperty.call(def.presets, wantPreset)) {
      preset = wantPreset;
      props = def.presets[wantPreset] || {};
      html.setAttribute('data-preset', preset);
    } else if (wantPreset) {
      html.setAttribute('data-preset-unknown', wantPreset);
    }

    let failure = null;
    try {
      if (!def) throw new Error('既定の画面 ' + DEFAULT_SCREEN + ' が登録されていません');
      def.render(root, { screen, preset, props, params: ui.params, config: Dopa.config });
      html.setAttribute('data-ready', '1');
    } catch (e) {
      html.setAttribute('data-ready', 'error');
      html.setAttribute('data-error', String(e && e.message ? e.message : e));
      failure = e;
    }
    // 画面の描画で例外が出ても自己テストは走らせ、結果を DOM に残す（src/ui/selftest.js。検査用の1枚にだけ入る）
    if (ui.params.selftest && typeof ui.runSelfTest === 'function') ui.runSelfTest();
    if (failure) throw failure;
  }

  ui.render = render;

  if (doc) {
    // 画面のファイル（screen-*.js）は app.js より後に読まれるので、読み込みが全部済んでから描く
    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', render, { once: true });
    else global.setTimeout(render, 0);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
