// 入口の約束（T-201 の完了条件2。docs/api.md 9節）を確かめる（持ち主：e2e）
// - ?screen= なしで開くと title が出る（#app[data-screen="title"]、data-screen-unknown なし）
// - 知らない ?screen=zzz は title を出して、#app[data-screen-unknown="zzz"] を立てる
// どちらも data-ready="1" になり、横スクロール・例外・console.error・外部への通信がない。
// 自己テストは、?screen= なしでは全部合格。?screen=zzz では、共通の項目「画面が描かれた」がちょうど1つだけ
// 「知らない画面名です: zzz」で不合格になる（知らない画面名を自己テストが見逃さないことの確かめを兼ねる。src/ui/selftest.js）。
// 基準画像は撮らない（見た目は screens.e2e.mjs が title で比べる）
import { test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { PAGE, guard, readSelftest, waitReady } from './support.mjs';

async function openAndRead(app, browser, query) {
  const net = await guard(browser);
  await app.open(`${PAGE}?${query}`);
  await waitReady(browser);
  const r = await readSelftest(browser);
  const dom = await browser.evaluate(() => {
    const root = document.getElementById('app');
    return {
      ready: document.documentElement.getAttribute('data-ready'),
      screen: root ? root.getAttribute('data-screen') : null,
      unknown: root ? root.getAttribute('data-screen-unknown') : null,
      paramsScreen: globalThis.Dopa && globalThis.Dopa.ui && globalThis.Dopa.ui.params ? globalThis.Dopa.ui.params.screen : undefined,
      primary: document.querySelectorAll('#app [data-primary]').length,
    };
  });
  return { r, net, dom };
}

function checkClean({ r, net }, failed = []) {
  expect.soft(r.failed).toEqual(failed); // 自己テストの不合格
  expect.soft(r.scrollWidth).toBeLessThanOrEqual(r.innerWidth); // 横スクロール
  expect.soft([...r.problems, ...net]).toEqual([]); // 例外・console.error・外部への通信
}

test('entry no screen', async ({ app, browser }) => {
  const got = await openAndRead(app, browser, 'selftest');
  checkClean(got);
  expect(got.dom).toEqual({ ready: '1', screen: 'title', unknown: null, paramsScreen: null, primary: 1 });
});

test('entry unknown screen', async ({ app, browser }) => {
  const got = await openAndRead(app, browser, 'screen=zzz&selftest');
  checkClean(got, ['画面が描かれた: 知らない画面名です: zzz']);
  expect(got.dom).toEqual({ ready: '1', screen: 'title', unknown: 'zzz', paramsScreen: 'zzz', primary: 1 });
});
