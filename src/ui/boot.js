'use strict';
// 画面の入口（T-201）。URL の引数を読み、最初の画面を出す（docs/api.md 9節）。
// - ?screen=名前（&preset=見本）：その画面を直接開く。知らない名前なら #app[data-screen-unknown]
// - ?seed=N：乱数のシードを固定する（このとき保存しない）
// - ?selftest：画面内の自己テスト（src/ui/selftest*.js。本番の1枚には入らない）を走らせる
// 起動が終わったら <html data-ready="1">、失敗したら data-ready="error" と data-error。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});
  const doc = global.document;
  const session = ui.session;

  // 画面を開く。?screen= の見本が作れれば見本、なければその画面の名前で開く
  ui.open = function (screen, preset) {
    const root = doc.getElementById('app');
    if (screen && ui.screenDef(screen)) {
      if (!ui.preview(screen, preset)) {
        // 見本が見つからない（エンジンの数値が変わったなど）。タイトルに戻して知らせる
        session.state = null;
        session.screen = 'title';
        session.message = '見本が作れませんでした: ' + screen + (preset ? ':' + preset : '');
      }
      ui.render();
      return;
    }
    session.state = null;
    session.screen = 'title';
    ui.render();
    if (screen && root) root.setAttribute('data-screen-unknown', screen);
  };

  function boot() {
    const html = doc.documentElement;
    const p = ui.params();
    const seed = p.get('seed');
    if (seed !== null && /^-?\d+$/.test(seed)) session.seed = Number(seed);
    const screen = p.get('screen');
    const preset = p.get('preset');
    try {
      ui.open(screen, preset);
      if (preset) html.setAttribute('data-preset', preset);
      html.setAttribute('data-ready', '1');
    } catch (e) {
      html.setAttribute('data-ready', 'error');
      html.setAttribute('data-error', String(e && e.message ? e.message : e));
      ui.reportError(e && e.stack ? e.stack : e);
      return;
    }
    if (p.has('selftest')) {
      // 描き終わってから測る（レイアウトが決まってから）
      global.setTimeout(() => {
        let out;
        try {
          out = typeof ui.runSelfTest === 'function' ? ui.runSelfTest() : { passed: 0, failed: 1, items: [{ name: '自己テストが入っていない', ok: false }] };
        } catch (e) {
          out = { passed: 0, failed: 1, items: [{ name: '自己テストが例外で止まった', ok: false, detail: String(e && e.stack ? e.stack : e) }] };
        }
        // 自己テストはほかの画面を描くので、最後に開いた画面に戻す
        try {
          ui.open(screen, preset);
        } catch (e) {
          out.failed += 1;
          out.items.push({ name: '自己テストのあと画面に戻れない', ok: false, detail: String(e) });
        }
        let pre = doc.getElementById('selftest-result');
        if (!pre) {
          pre = doc.createElement('pre');
          pre.id = 'selftest-result';
          pre.hidden = true;
          doc.body.appendChild(pre);
        }
        pre.textContent = JSON.stringify(out);
        html.setAttribute('data-selftest', out.failed === 0 ? 'pass' : 'fail');
      }, 0);
    }
  }

  if (doc) {
    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot, { once: true });
    else boot();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
