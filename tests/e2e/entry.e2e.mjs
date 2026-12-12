// 入口の動き（T-201 の完了条件2・5。持ち主：e2e）
// - ?screen= なしで開くと title が出る。知らない ?screen=zzz は title を出して #app[data-screen-unknown="zzz"] を立てる
// - タイトルのボタンは、まだ行き先がない。押しても画面は変わらず、例外も console.error も出ない
// 基準画像は撮らない（見た目は screens.e2e.mjs が見る）
import { test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { PAGE, guard, readSelftest, waitReady } from './support.mjs';

// 入口が立てる目印を読む（docs/api.md 9節）
const marks = (browser) => browser.evaluate(() => {
  const html = document.documentElement;
  const app = document.getElementById('app');
  return {
    ready: html.getAttribute('data-ready'),
    preset: html.getAttribute('data-preset'),
    screen: app.getAttribute('data-screen'),
    unknown: app.getAttribute('data-screen-unknown'),
    buttons: Array.from(app.querySelectorAll('button')).map((b) => b.textContent.trim()),
  };
});

test('entry home', async ({ app, browser }) => {
  const net = await guard(browser);
  await app.open(PAGE);
  await waitReady(browser);
  expect(await marks(browser)).toEqual({
    ready: '1', preset: null, screen: 'title', unknown: null, buttons: ['選手名鑑', '遊び方', 'はじめる'],
  });

  // ?selftest だけ（?screen= なし）でも、自己テストが title の項目まで走って全部合格する
  await app.open(`${PAGE}?selftest`);
  const r = await readSelftest(browser);
  expect(r.failed).toEqual([]);
  const names = await browser.evaluate(() => JSON.parse(document.getElementById('selftest-result').textContent).results.map((x) => x.name));
  expect(names.filter((n) => n.startsWith('タイトル：')).length).toBeGreaterThanOrEqual(1);
  expect([...r.problems, ...net]).toEqual([]);
});

test('entry unknown screen', async ({ app, browser }) => {
  const net = await guard(browser);
  await app.open(`${PAGE}?screen=zzz&preset=returning`);
  await waitReady(browser);
  // 知らない画面の見本は使わない（「前回と同じ設定で」は出ない）
  expect(await marks(browser)).toEqual({
    ready: '1', preset: null, screen: 'title', unknown: 'zzz', buttons: ['選手名鑑', '遊び方', 'はじめる'],
  });

  // ?selftest を付けると自己テストは走り、知らない画面名だけを不合格として出す（ui.params が渡っている）
  await app.open(`${PAGE}?screen=zzz&selftest`);
  const r = await readSelftest(browser);
  expect(r.failed).toEqual(['画面が描かれた: 知らない画面名です: zzz']);
  expect(await browser.evaluate(() => document.getElementById('app').getAttribute('data-screen-unknown'))).toBe('zzz');
  expect([...r.problems, ...net]).toEqual([]);
});

// 押しても何も起きない（行き先は T-203 以降でつなぐ）。見本 returning で「前回と同じ設定で」も押す
for (const t of [{ name: 'entry title buttons', query: 'screen=title' }, { name: 'entry title-returning buttons', query: 'screen=title&preset=returning' }]) {
  test(t.name, async ({ app, browser, screen }) => {
    const net = await guard(browser);
    await app.open(`${PAGE}?${t.query}`);
    await waitReady(browser);
    const before = await browser.evaluate(() => document.getElementById('app').outerHTML);
    const labels = (await marks(browser)).buttons;
    expect(labels.length).toBeGreaterThanOrEqual(3);
    for (const label of labels) {
      await screen.getByRole('button', label).tap();
      await new Promise((r) => setTimeout(r, 300));
      const after = await browser.evaluate(() => ({
        app: document.getElementById('app').outerHTML,
        ready: document.documentElement.getAttribute('data-ready'),
        problems: window.__dopaProblems,
      }));
      expect.soft(after.ready, `「${label}」を押したあと`).toBe('1');
      expect.soft(after.app === before, `「${label}」を押したら #app が変わった`).toBe(true);
      expect.soft([...after.problems, ...net], `「${label}」を押したあと`).toEqual([]);
    }
    expect(await browser.evaluate(() => location.search)).toBe(`?${t.query}`);
  });
}
