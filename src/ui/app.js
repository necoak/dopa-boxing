'use strict';
// ドパ拳の画面の入口（T-201。M0 の仮置き boot.js を置き換えた）。
// 画面の登録、URL の引数の読み取り、起動、docs/api.md 9節「画面の約束」を受け持つ。
// UI はゲームのルールを持たない（CLAUDE.md「コードの決まり」）。ここではエンジンに触らない。
//
// 画面の足し方（あとのタスクはこの形に合わせる）
//   src/ui/screen-画面名.js で
//     Dopa.ui.registerScreen('画面名', {
//       render: function (root, ctx) { ... },   // root は #app。ctx は { screen, preset, params, config, game, boot }
//       presets: ['見本名', ...],               // 名前のある見本（?screen=画面名&preset=見本名）。なければ省く
//     });
//   を呼ぶ。src/ui/order.json では、このファイルより後ろに置く（起動は DOMContentLoaded で行うので、
//   それまでに登録が済んでいればよい）。画面の見た目は src/styles/画面名.css に置く。
//   画面だけの自己テストは src/ui/selftest-画面名.js（検査用の1枚にだけ入る）。
//
// 起動の流れ
//   ?screen= がなければ title。知らない ?screen= は title を出して #app[data-screen-unknown] を立てる。
//   見本（?preset=）が登録済みなら <html data-preset="見本名"> を立てる（tools/shot.mjs と e2e が読む）。
//   描き終えたら <html data-ready="1">、例外なら data-ready="error" と data-error。
//   ?selftest のときは、描画で例外が出ても自己テストを走らせる（ui.runSelfTest。src/ui/selftest.js）。
//
// 起動のあとの画面の移り変わり（T-203）
//   ボタンから別の画面へ移るときは ui.show(画面名) を呼ぶ（進行 src/ui/game.js が、エンジンの phase から画面名を決めて呼ぶ）。
//   URL は変えない。移った先では <html data-preset> を外し、#app[data-screen] を移った先の名前にする。
//   ui.show(画面名, { unknown: 値 }) は、移った先の #app に data-screen-unknown="値" を立てる（進行が、画面のない局面に
//   来たときに title へ戻して、その局面の名前を残すのに使う。src/ui/game.js の go()。T-217 で「準備中」の受け皿を消したあと）。
//   自己テストは起動のときだけ走る（移ったあとには走らない）。
//
// 見本の仕組み（T-204）：起動のとき、src/ui/presets.js の ui.presets.load(画面, 見本) を描く前に呼ぶ。見本の一覧に
// その画面と見本（見本がなければ既定）の行があれば、決まったシードと操作の並びで作った state を進行（ui.game）に入れる。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});
  const doc = global.document;

  // ?screen= がないとき、知らない名前が来たときに出す画面
  const HOME = 'title';

  // 登録された画面（登録の順に並ぶ。listScreens() はこの順）
  const order = [];
  const defs = {};

  ui.registerScreen = function (name, def) {
    if (!name || !def || typeof def.render !== 'function') throw new Error('registerScreen: 名前と render が要ります: ' + name);
    if (defs[name]) throw new Error('registerScreen: 同じ名前の画面がもうあります: ' + name);
    defs[name] = { render: def.render, presets: Array.isArray(def.presets) ? def.presets.slice() : [] };
    order.push(name);
  };

  // 撮れる画面の名前（docs/api.md 9節）
  ui.listScreens = () => order.slice();

  // 見本の一覧（{ screen, preset }。docs/api.md 9節）。画面ごとに登録の順
  ui.listPresets = () => {
    const out = [];
    for (const name of order) for (const preset of defs[name].presets) out.push({ screen: name, preset });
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

  // #app の中身を描き直す。screen は #app[data-screen] に立てる名前、unknown は data-screen-unknown に立てる値（なければ null）、
  // preset は <html data-preset> に立てる見本名（なければ null）、draw は描く関数（root, ctx）
  function paint(root, screen, unknown, preset, draw) {
    const html = doc.documentElement;
    root.textContent = '';
    root.setAttribute('data-screen', screen);
    if (unknown === null) root.removeAttribute('data-screen-unknown');
    else root.setAttribute('data-screen-unknown', unknown);
    if (preset) html.setAttribute('data-preset', preset);
    else html.removeAttribute('data-preset');
    try {
      if (typeof draw !== 'function') throw new Error('画面が登録されていません: ' + screen);
      draw(root, { screen, preset, params: ui.params || {}, config: Dopa.config, game: ui.game || null });
      html.setAttribute('data-ready', '1');
      html.removeAttribute('data-error');
      return null;
    } catch (e) {
      html.setAttribute('data-ready', 'error');
      html.setAttribute('data-error', String(e && e.message ? e.message : e));
      return e;
    }
  }

  // 起動のときの描画（URL の引数から画面と見本を選ぶ）
  function render() {
    if (!doc) return;
    const root = doc.getElementById('app');
    if (!root) return;
    const q = params();

    // 自己テストに渡す URL の引数（src/ui/testapi.js の ctx.params）
    ui.params = { screen: q.get('screen'), preset: q.get('preset'), seed: q.get('seed'), name: q.get('name'), selftest: q.has('selftest') };

    // 保存の読み込み（T-302。src/ui/store.js）：起動のときに1回だけ。読んだ名鑑を進行の game.saved に入れる。
    // 読み書きしない起動（?seed=・?screen= など）では localStorage に触らず、game.saved は空のまま（見本は下の presets.load が入れる）
    if (ui.store && ui.store.status === null) {
      const loaded = ui.store.load();
      if (ui.game && loaded.status !== 'off') ui.game.saved = loaded.records;
    }

    const want = ui.params.screen || HOME;
    const known = Object.prototype.hasOwnProperty.call(defs, want);
    const screen = known ? want : HOME;
    const def = defs[screen];
    const preset = def && ui.params.preset && def.presets.indexOf(ui.params.preset) >= 0 ? ui.params.preset : null;

    // 見本（T-204）：その画面と見本の「シードと操作の並び」があれば、本物のエンジンで state を作って進行に入れてから描く
    // （src/ui/presets.js。?screen=画面 だけの既定の状態も、見本の一覧に既定の行があればそれで作る）。
    // 見本が狙った局面に届かなければ例外にし、data-ready="error" を立てる
    const draw = def && function (node, ctx) {
      if (ui.presets && typeof ui.presets.load === 'function') ui.presets.load(screen, preset);
      // ctx.boot：起動のとき（URL から開いた画面）だけ true。ui.show で移った先では立たない。
      // 自動で先へ進む画面（序列の発表。T-207）は、これが立っていれば進まない（K3）
      return def.render(node, Object.assign({}, ctx, { boot: true }));
    };
    const failure = paint(root, screen, known ? null : want, preset, draw);
    // 画面の描画で例外が出ても自己テストは走らせ、結果を DOM に残す（src/ui/selftest.js。検査用の1枚にだけ入る）
    if (ui.params.selftest && typeof ui.runSelfTest === 'function') ui.runSelfTest();
    if (failure) throw failure;
  }

  function appRoot() {
    const root = doc ? doc.getElementById('app') : null;
    if (!root) throw new Error('#app がありません');
    return root;
  }

  // 起動のあとに、登録された画面へ移る（見本なし）。知らない名前は例外（進行の書き違いを隠さない）。
  // opts.unknown があれば #app[data-screen-unknown] に立てる（画面のない局面に来たことを残す。e2e の流れのテストが読む）
  ui.show = function (name, opts) {
    if (!Object.prototype.hasOwnProperty.call(defs, name)) throw new Error('ui.show: 登録されていない画面です: ' + name);
    const root = appRoot();
    const unknown = opts && opts.unknown !== undefined && opts.unknown !== null ? String(opts.unknown) : null;
    const failure = paint(root, name, unknown, null, defs[name].render);
    if (global.scrollTo) global.scrollTo(0, 0);
    if (failure) throw failure;
  };

  // 画面が登録されているか（進行が、局面の画面があるかを確かめるのに使う）
  ui.hasScreen = (name) => Object.prototype.hasOwnProperty.call(defs, name);

  ui.render = render;

  if (doc) {
    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', render, { once: true });
    else global.setTimeout(render, 0);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
