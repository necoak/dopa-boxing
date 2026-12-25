'use strict';
// ドパ拳の画面の入口（T-201 で M0 の仮置き boot.js から置き換えた）。
// docs/api.md 9節「画面の約束」を満たす：画面と見本の一覧、?screen= / ?preset= で直接開く、
// <html data-ready>、#app[data-screen] / [data-screen-unknown]、<html data-preset>、?selftest で自己テストを走らせる。
// UI はゲームのルールを持たない（CLAUDE.md「コードの決まり」）。
//
// 画面の足し方（あとのタスクはこの形に合わせる）
//   画面ごとに src/ui/screen-画面名.js を作り、読み込みのときに次を呼ぶ（src/ui/order.json で app.js より後に置く）。
//     Dopa.ui.addScreen('画面名', {
//       data: function (ctx) { return 既定の状態; },          // ?screen=画面名 だけで開いたときの状態（省略可）
//       presets: { '見本名': function (ctx) { return 状態; } }, // 見本（省略可）。?screen=画面名&preset=見本名
//       render: function (root, data, ctx) { ... },            // root（#app）の中に描く。root はもう空になっている
//     });
//   ctx は { screen, preset, params: ui.params, config: Dopa.config }。
//   見本の状態は、開くたびに同じになるように作る（時刻・固定していない乱数・終わらないアニメーションを入れない）。
//   画面の自己テストは src/ui/selftest-画面名.js で Dopa.ui.registerSelfTest(…, { screen: '画面名' }) を呼ぶ。
//
// 起動の順：このファイルと画面のファイルが全部読み込まれたあと（DOMContentLoaded）に1回だけ描く。
// 起動のあとの画面の移り変わり（エンジンの状態を持ち、局面で画面を選ぶ）は src/ui/game.js（T-203）。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});
  const doc = global.document;

  // ?screen= がないとき・知らない画面名のときに出す画面
  const HOME = 'title';
  // ?sim で開く画面（T-305。src/ui/screen-sim.js）
  const SIM = 'sim';

  // 画面の一覧（登録した順。tools/shot.mjs と e2e が読む）
  const order = [];
  const table = Object.create(null);

  ui.addScreen = function (name, def) {
    if (!name || !/^[a-z]+$/.test(name)) throw new Error('addScreen: 画面名は英小文字だけにしてください: ' + name);
    if (!def || typeof def.render !== 'function') throw new Error('addScreen: render が要ります: ' + name);
    if (table[name]) throw new Error('addScreen: 画面名が2回登録されました: ' + name);
    const presets = def.presets || {};
    for (const p of Object.keys(presets)) {
      if (!/^[a-z][a-z-]*$/.test(p)) throw new Error('addScreen: 見本名は英小文字とハイフンだけにしてください: ' + name + ':' + p);
      if (typeof presets[p] !== 'function') throw new Error('addScreen: 見本は関数にしてください: ' + name + ':' + p);
    }
    table[name] = { name: name, render: def.render, data: def.data || null, presets: presets };
    order.push(name);
  };

  ui.listScreens = () => order.slice();
  ui.listPresets = () => {
    const out = [];
    for (const name of order) for (const p of Object.keys(table[name].presets)) out.push({ screen: name, preset: p });
    return out;
  };

  // URL の引数（docs/api.md「URL の引数」）
  function readParams() {
    let q;
    try {
      q = new global.URLSearchParams(global.location ? global.location.search : '');
    } catch (e) {
      q = new global.URLSearchParams('');
    }
    return { screen: q.get('screen'), preset: q.get('preset'), seed: q.get('seed'), name: q.get('name'), selftest: q.has('selftest'), sim: q.has('sim') };
  }

  // ---- 安全領域（T-701）----
  // 使える縦の範囲：表示領域の高さから、#app の上下の余白（env(safe-area-inset-*)。src/styles/base.css）を引いたところ。
  // { top, bottom, height, view }（top・bottom は表示領域の上端からの位置、height は使える高さ、view は表示領域の高さ）。
  // 表示領域の高さは innerHeight と html の clientHeight の小さいほう（中身が横にはみ出して innerHeight が大きく出ることがある。T-513）
  ui.area = function () {
    const cs = global.getComputedStyle(doc.getElementById('app'));
    const view = Math.min(global.innerHeight, doc.documentElement.clientHeight || global.innerHeight);
    const top = parseFloat(cs.paddingTop) || 0;
    const bottom = view - (parseFloat(cs.paddingBottom) || 0);
    return { top, bottom, height: bottom - top, view };
  };
  // ページが表示領域を縦に越えているか
  ui.tooTall = () => doc.documentElement.scrollHeight > ui.area().view + 0.5;

  // CSS の高さを使える高さに合わせる：<style> の中の vh・dvh と、メディアクエリの高さの条件（min-height・max-height）から、
  // 上下の安全領域の合計を引く。画面ごとの CSS は書き直さなくてよく、引き忘れも起きない。安全領域のある高さ H の端末は、
  // 安全領域のない高さ H−（上＋下）の端末と同じ見た目になる。合計が0の端末では CSS に触らない。合計が変わったときだけ真を返す
  let inset = 0;
  let sheets = null;
  function fitInsets() {
    if (!global.getComputedStyle) return false;
    const a = ui.area();
    const sum = a.view - a.height;
    if (sum === inset) return false;
    inset = sum;
    sheets = sheets || Array.from(doc.querySelectorAll('style'), (node) => [node, node.textContent]);
    for (const [node, css] of sheets) {
      node.textContent = !sum ? css : css
        .replace(/\((min|max)-height:\s*([\d.]+)px\)/g, (all, edge, px) => `(${edge}-height:${+px + sum}px)`)
        .replace(/([\d.]+)d?vh\b/g, (all, n) => `calc(${all} - ${(n * sum) / 100}px)`);
    }
    return true;
  }
  if (global.addEventListener) global.addEventListener('resize', fitInsets);

  // 画面を1つ描く。root を空にして、#app[data-screen] を立ててから描く
  function show(name, data, preset) {
    const root = doc.getElementById('app');
    const def = table[name];
    root.textContent = '';
    root.setAttribute('data-screen', name);
    fitInsets();
    def.render(root, data, { screen: name, preset: preset || null, params: ui.params, config: Dopa.config });
  }

  function start() {
    if (!doc) return;
    const root = doc.getElementById('app');
    if (!root) return;
    const html = doc.documentElement;
    // 安全領域の値は、描いたあとに resize なしで決まる・変わることがある。変わったら、画面にも測り直させる
    // （増えたときは #app の外枠、減ったときは中身の枠の大きさが変わるので、両方を見る）
    if (global.ResizeObserver) {
      for (const box of ['content-box', 'border-box']) {
        new ResizeObserver(() => fitInsets() && global.dispatchEvent(new Event('resize'))).observe(root, { box });
      }
    }

    // 自己テストに渡す URL の引数（src/ui/testapi.js の ctx.params）
    const params = (ui.params = readParams());
    // ?sim（値は見ない。T-305）は ?sim の画面。?screen= もあれば ?screen= に従う（docs/api.md 9節「URL の引数」）
    const want = params.screen || (params.sim ? SIM : HOME);
    const known = !!table[want];
    const screen = known ? want : HOME;
    if (known) root.removeAttribute('data-screen-unknown');
    else root.setAttribute('data-screen-unknown', want);
    root.removeAttribute('data-preset-unknown');
    html.removeAttribute('data-preset');

    let failure = null;
    try {
      if (!table[screen]) throw new Error('画面が登録されていません: ' + screen);
      const def = table[screen];
      // 見本は、知っている画面の知っている見本のときだけ使う。<html data-preset> は読み込めたときだけ立てる
      let preset = null;
      if (known && params.preset) {
        if (def.presets[params.preset]) preset = params.preset;
        else root.setAttribute('data-preset-unknown', params.preset);
      }
      const ctx = { screen: screen, preset: preset, params: params, config: Dopa.config };
      const make = preset ? def.presets[preset] : def.data;
      const data = make ? make(ctx) : null;
      show(screen, data, preset);
      if (preset) html.setAttribute('data-preset', preset);
      html.setAttribute('data-ready', '1');
    } catch (e) {
      html.setAttribute('data-ready', 'error');
      html.setAttribute('data-error', String(e && e.message ? e.message : e));
      failure = e;
    }
    // 画面の描画で例外が出ても自己テストは走らせ、結果を DOM に残す（src/ui/selftest.js。検査用の1枚にだけ入る）
    if (params.selftest && typeof ui.runSelfTest === 'function') ui.runSelfTest();
    if (failure) throw failure;
  }

  // 登録した画面か（T-203 の進行が、局面に画面があるかを見る）
  ui.hasScreen = (name) => !!table[name];

  // 画面を既定の状態（def.data）で開く（T-203。進行が「戻る」でタイトルへ帰るときなどに使う）
  function open(name) {
    const def = table[name];
    if (!def) throw new Error('画面が登録されていません: ' + name);
    const ctx = { screen: name, preset: null, params: ui.params, config: Dopa.config };
    show(name, def.data ? def.data(ctx) : null, null);
  }

  ui.start = start;
  // 画面を切り替える口（T-203 の進行 src/ui/game.js が使う）
  ui.show = show;
  ui.open = open;

  if (doc) {
    // 画面のファイル（このファイルより後ろの <script>）が読み込まれてから描く
    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', start, { once: true });
    else global.setTimeout(start, 0);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
