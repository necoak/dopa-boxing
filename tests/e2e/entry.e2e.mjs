// 入口の動き（T-201 の完了条件2・5。持ち主：e2e）
// - ?screen= なしで開くと title が出る。知らない ?screen=zzz は title を出して #app[data-screen-unknown="zzz"] を立てる
// - タイトルのボタン：「はじめる」はモード選択（mode）へ移る（T-203）。「選手名鑑」は選手名鑑（book）へ移る（T-216。名鑑の中の動きは
//   flow.e2e.mjs の flow book が見る）。「遊び方」は遊び方（howto）へ移る（T-217。中の動きは flow.e2e.mjs の flow howto が見る）。
//   見本 title:returning の「前回と同じ設定で」は、ページのメモリに前回の設定がないので「はじめる」と同じ mode へ移る（T-309。D-092・D-093。
//   前回の設定があるときの動きは last.e2e.mjs が見る）。ほかのボタンは押しても画面は変わらない。
//   どれも例外も console.error も出ない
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

// 「はじめる」は mode へ、「選手名鑑」は book へ（T-216）、「遊び方」は howto へ移り（T-217）、ほかのボタンは押しても何も起きない。
// 見本 returning で「前回と同じ設定で」も押す（ページのメモリに前回の設定がないので mode へ。T-309）。
// ボタンごとに開き直す（押す順に左右されない）。「はじめる」の先の流れは flow.e2e.mjs が見る
const MOVES = { はじめる: 'mode', 選手名鑑: 'book', 遊び方: 'howto', 前回と同じ設定で: 'mode' };
for (const t of [{ name: 'entry title buttons', query: 'screen=title' }, { name: 'entry title-returning buttons', query: 'screen=title&preset=returning' }]) {
  test(t.name, async ({ app, browser, screen }) => {
    const net = await guard(browser);
    await app.open(`${PAGE}?${t.query}`);
    await waitReady(browser);
    const labels = (await marks(browser)).buttons;
    expect(labels.length).toBeGreaterThanOrEqual(3);
    expect(labels).toContain('はじめる');
    for (const label of labels) {
      await app.open(`${PAGE}?${t.query}`);
      await waitReady(browser);
      const before = await browser.evaluate(() => document.getElementById('app').outerHTML);
      await screen.getByRole('button', label).tap();
      await new Promise((r) => setTimeout(r, 300));
      const after = await browser.evaluate(() => ({
        app: document.getElementById('app').outerHTML,
        screen: document.getElementById('app').getAttribute('data-screen'),
        unknown: document.getElementById('app').getAttribute('data-screen-unknown'),
        ready: document.documentElement.getAttribute('data-ready'),
        problems: window.__dopaProblems,
      }));
      expect.soft(after.ready, `「${label}」を押したあと`).toBe('1');
      if (MOVES[label]) {
        expect.soft({ screen: after.screen, unknown: after.unknown }, `「${label}」を押したあとの画面`).toEqual({ screen: MOVES[label], unknown: null });
      } else {
        expect.soft(after.app === before, `「${label}」を押したら #app が変わった`).toBe(true);
      }
      expect.soft([...after.problems, ...net], `「${label}」を押したあと`).toEqual([]);
      expect(await browser.evaluate(() => location.search)).toBe(`?${t.query}`);
    }
  });
}
