'use strict';
// ドパ拳の画面の入口（M0 の仮置き）。
// M2 で本物の画面に差し替える。いまは docs/api.md の「画面の約束」を満たすところまでを作り、
// config が読めていることと、1枚の HTML が動くことを確かめる表示を出す。
// UI はゲームのルールを持たない（CLAUDE.md「コードの決まり」）。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});
  const doc = global.document;

  // 画面の一覧（tools/shot.mjs が読む）。M2 以降、画面を登録したら増える
  const screens = ['boot'];
  ui.listScreens = () => screens.slice();
  ui.listPresets = () => [];

  // URL の引数（docs/api.md「URL の引数」）
  function params() {
    try {
      return new global.URLSearchParams(global.location ? global.location.search : '');
    } catch (e) {
      return new global.URLSearchParams('');
    }
  }

  function renderBoot(root, config) {
    const box = doc.createElement('div');
    box.className = 'boot';

    const h1 = doc.createElement('h1');
    h1.textContent = 'ドパ拳';
    box.appendChild(h1);

    const lines = [
      'ドーパミン・ボクシング',
      config ? 'ver ' + config.version : 'config が読めていません',
      '準備中（M0）。画面は M2 で作ります',
    ];
    if (config) {
      lines.push(
        '能力 ' + config.abilityKeys.length + '項目 / 階級 ' + config.weightClasses.length + ' / ジム ' + config.gyms.length,
      );
    }
    for (const text of lines) {
      const p = doc.createElement('p');
      p.textContent = text;
      box.appendChild(p);
    }
    root.appendChild(box);
  }

  function render() {
    if (!doc) return;
    const root = doc.getElementById('app');
    if (!root) return;
    const html = doc.documentElement;
    const want = params().get('screen') || 'boot';
    const known = screens.indexOf(want) >= 0;
    const screen = known ? want : 'boot';

    root.textContent = '';
    root.setAttribute('data-screen', screen);
    if (known) root.removeAttribute('data-screen-unknown');
    else root.setAttribute('data-screen-unknown', want);

    // 自己テストに渡す URL の引数（src/ui/testapi.js の ctx.params）
    const q = params();
    ui.params = { screen: q.get('screen'), preset: q.get('preset'), seed: q.get('seed'), name: q.get('name'), selftest: q.has('selftest') };

    let failure = null;
    try {
      renderBoot(root, Dopa.config);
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
    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', render, { once: true });
    else render();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
