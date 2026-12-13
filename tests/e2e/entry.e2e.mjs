// 入口の約束（T-201 の完了条件2。docs/api.md 9節。持ち主：e2e）
// ?screen= なしで開くと title が出る。知らない ?screen=zzz は title を出して #app[data-screen-unknown="zzz"] を立てる。
// どちらでも data-ready="1"、#app[data-screen]、?selftest の結果、自己テストに渡す ui.params が boot のときと同じに満たされる
import { test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { PAGE, guard, readSelftest, waitReady } from './support.mjs';

// 開いた画面の目印を読む
async function marks(browser) {
  return browser.evaluate(() => {
    const app = document.getElementById('app');
    const html = document.documentElement;
    return {
      ready: html.getAttribute('data-ready'),
      screen: app && app.getAttribute('data-screen'),
      unknown: app && app.hasAttribute('data-screen-unknown') ? app.getAttribute('data-screen-unknown') : null,
      preset: html.hasAttribute('data-preset') ? html.getAttribute('data-preset') : null,
      params: globalThis.Dopa.ui.params,
      selftestScreen: (() => {
        const pre = document.getElementById('selftest-result');
        return pre && pre.textContent ? JSON.parse(pre.textContent).screen : null;
      })(),
    };
  });
}

test('entry', async ({ app, browser }) => {
  const net = await guard(browser);

  // ?screen= なし：title が出る。知らない画面の印も見本の印も立たない
  await app.open(`${PAGE}?selftest`);
  const home = await readSelftest(browser);
  expect.soft(home.failed).toEqual([]);
  const a = await marks(browser);
  expect.soft(a.ready).toBe('1');
  expect.soft(a.screen).toBe('title');
  expect.soft(a.unknown).toBe(null);
  expect.soft(a.preset).toBe(null);
  expect.soft(a.params).toEqual({ screen: null, preset: null, seed: null, name: null, selftest: true });
  expect.soft(a.selftestScreen).toBe('title');
  expect.soft(home.problems).toEqual([]);

  // 知らない ?screen=zzz：title を出して #app[data-screen-unknown="zzz"] を立てる。自己テストには zzz のまま渡る。
  // 全画面に共通の自己テスト（src/ui/selftest.js の「画面が描かれた」）は、知らない画面名をわざと不合格にする
  // （画面名の書き違いをゲートで捕まえるため。boot のときと同じ）。自己テストが走って、その1件だけが落ちることを見る
  await app.open(`${PAGE}?screen=zzz&selftest`);
  const unknown = await readSelftest(browser);
  expect.soft(await browser.evaluate(() => document.documentElement.getAttribute('data-selftest'))).toBe('fail');
  expect.soft(unknown.failed).toEqual(['画面が描かれた: 知らない画面名です: zzz']);
  const b = await marks(browser);
  expect.soft(b.ready).toBe('1');
  expect.soft(b.screen).toBe('title');
  expect.soft(b.unknown).toBe('zzz');
  expect.soft(b.preset).toBe(null);
  expect.soft(b.params).toEqual({ screen: 'zzz', preset: null, seed: null, name: null, selftest: true });
  expect.soft(b.selftestScreen).toBe('title');
  expect.soft(unknown.problems).toEqual([]);

  // 知っている ?screen=title に戻すと、知らない画面の印は立たない（前のページの印が残らない）
  await app.open(`${PAGE}?screen=title`);
  await waitReady(browser);
  const c = await marks(browser);
  expect.soft(c.screen).toBe('title');
  expect.soft(c.unknown).toBe(null);

  expect(net).toEqual([]);
});
