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
//       base: { ...見本の作り方 },               // エンジンの局面の画面だけ。?screen=画面名 だけで開く既定の状態（T-204）
//       presets: { '見本名': { ...見本の中身 } }, // なくてよい。登録した順に listPresets() に並ぶ
//     });
//   エンジンの局面の画面の base と presets の中身は「見本の作り方」（シード、モード、操作の並び、止める条件。src/ui/presets.js）
//   ctx は { screen, preset（見本名か null）, props（見本の中身。見本でなければ {}）, params（ui.params）, config（Dopa.config）,
//            game（エンジンの局面の画面なら進行。ほかは null） }
//   見た目は src/styles/画面名.css（src/styles/order.json に足す）。画面だけの自己テストは src/ui/selftest-画面名.js
//
//   エンジンの局面の画面（mode など。局面と画面名の対応は src/ui/game.js の PHASE_SCREENS）は、ctx.game に進行が入る
//   （ctx.game.view・actions・events・act・can。くわしくは src/ui/game.js の先頭）
//
// 読み込みの順（src/ui/order.json）：testapi.js → parts.js → timing.js → app.js → game.js → screen-*.js → selftest*.js。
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
    defs[name] = { render: def.render, presets: def.presets || {}, base: def.base || null };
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

  // 画面を出す（起動のときと、画面を移るとき。画面を移るのは src/ui/game.js の進行と、エンジンの外の画面へ戻るとき）。
  // opts: { preset, props, unknown }。preset は見本名（なければ null）、unknown は知らない ?screen= の値（起動のときだけ）。
  // 画面がエンジンの局面の画面なら、ctx.game に進行（ui.game.context()）を渡す。エンジンの前と外の画面（title など）は null
  function show(screen, opts) {
    const o = opts || {};
    const root = doc.getElementById('app');
    const html = doc.documentElement;
    const def = defs[screen];
    if (!def) throw new Error('登録されていない画面です: ' + screen);
    // 前の画面の自動で進む予約を取り消す（src/ui/timing.js）
    if (ui.timing) ui.timing.cancelAll();

    root.textContent = '';
    root.setAttribute('data-screen', screen);
    if (o.unknown) root.setAttribute('data-screen-unknown', o.unknown);
    else root.removeAttribute('data-screen-unknown');
    html.removeAttribute('data-preset');
    html.removeAttribute('data-preset-unknown');
    if (o.preset) html.setAttribute('data-preset', o.preset);
    if (o.presetUnknown) html.setAttribute('data-preset-unknown', o.presetUnknown);
    if (global.scrollTo) global.scrollTo(0, 0);

    const game = ui.game && ui.game.isEngineScreen(screen) ? ui.game.context() : null;
    def.render(root, { screen, preset: o.preset || null, props: o.props || {}, params: ui.params || {}, config: Dopa.config, game });
  }

  // 画面のない局面の受け皿（src/ui/game.js が描く）を出す前に、#app を空にして目印を立てる。
  // data-screen は外し（出ているのは登録した画面ではない）、data-screen-unknown に局面の名前を立てる
  function clearForPending(phase) {
    const root = doc.getElementById('app');
    const html = doc.documentElement;
    if (ui.timing) ui.timing.cancelAll();
    root.textContent = '';
    root.removeAttribute('data-screen');
    root.setAttribute('data-screen-unknown', phase);
    html.removeAttribute('data-preset');
    html.removeAttribute('data-preset-unknown');
    if (global.scrollTo) global.scrollTo(0, 0);
    return root;
  }

  // 見本の作り方（src/ui/presets.js が読む）。preset が null なら ?screen= だけで開く既定の状態（base）、
  // 名前なら presets の中身。登録されていない画面と見本は null
  ui.screenRecipe = function (screen, preset) {
    const def = defs[screen];
    if (!def) return null;
    if (preset === null || preset === undefined) return def.base;
    return Object.prototype.hasOwnProperty.call(def.presets, preset) ? def.presets[preset] : null;
  };

  ui.show = show;
  ui.clearForPending = clearForPending;
  ui.hasScreen = (name) => !!defs[name];

  // 起動：URL の引数を読み、最初の画面を出す。html[data-ready] を立て、?selftest なら自己テストを走らせる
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

    // 見本：知っている名前なら html[data-preset] を立てる。知らない名前は既定の状態で出し、data-preset-unknown を立てる。
    // 知らない ?screen= のときは ?preset= を見ない
    const def = defs[screen];
    let preset = null;
    let props = {};
    let presetUnknown = null;
    const wantPreset = known ? ui.params.preset : null;
    if (wantPreset && def && Object.prototype.hasOwnProperty.call(def.presets, wantPreset)) {
      preset = wantPreset;
      props = def.presets[wantPreset] || {};
    } else if (wantPreset) {
      presetUnknown = wantPreset;
    }

    let failure = null;
    try {
      if (!def) throw new Error('既定の画面 ' + DEFAULT_SCREEN + ' が登録されていません');
      // エンジンの局面の画面を直接開いたときは、見本の作り方（src/ui/presets.js）で本物のエンジンをそこまで進め、
      // 進行に状態を用意してから描く（src/ui/game.js の ui.game.open）。知らない見本は既定の状態（base）
      if (ui.game && ui.game.isEngineScreen(screen)) ui.game.open(screen, preset);
      show(screen, { preset, props, presetUnknown, unknown: known ? null : want });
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
