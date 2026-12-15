// 入口の動き（T-201 の完了条件2・5。持ち主：e2e）
// - ?screen= なしで開くと title が出る。知らない ?screen=zzz は title を出して #app[data-screen-unknown="zzz"] を立てる
// - タイトルのボタン：「はじめる」はモード選択（mode）へ移る（T-203）。「選手名鑑」は選手名鑑（book）へ移る（T-216。名鑑の中の動きは
//   flow.e2e.mjs の flow book が見る）。「遊び方」は遊び方（howto）へ移る（T-217。中の動きは flow.e2e.mjs の flow howto が見る）。
//   見本 title:returning の「前回と同じ設定で」は、ページのメモリに前回の設定がないので「はじめる」と同じ mode へ移る（T-309。D-092・D-093。
//   前回の設定があるときの動きは last.e2e.mjs が見る）。「音と振動」の切り替え（T-403。いちばん上）は押しても画面は移らず、
//   切り替えの見た目（data-sound・aria-pressed・文字・絵）だけが変わる（設定と保存の動きは sound.e2e.mjs が見る）。
//   ほかのボタンは押しても画面は変わらない。どれも例外も console.error も出ない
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
    actions: Array.from(app.querySelectorAll('button')).map((b) => b.getAttribute('data-action')),
  };
});

// タイトルのボタン（上から）。先頭は「音と振動」の切り替え（T-403。既定の「あり」）
const TITLE_BUTTONS = ['音と振動あり', '選手名鑑', '遊び方', 'はじめる'];
const TITLE_ACTIONS = ['sound', 'book', 'howto', 'start'];

test('entry home', async ({ app, browser }) => {
  const net = await guard(browser);
  await app.open(PAGE);
  await waitReady(browser);
  expect(await marks(browser)).toEqual({
    ready: '1', preset: null, screen: 'title', unknown: null, buttons: TITLE_BUTTONS, actions: TITLE_ACTIONS,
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
    ready: '1', preset: null, screen: 'title', unknown: 'zzz', buttons: TITLE_BUTTONS, actions: TITLE_ACTIONS,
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
// 「音と振動」の切り替え（T-403）は画面が移らず、切り替えのボタンの外の #app は変わらない（切り替えは「なし」になる）。
// ボタンは data-action で押す（切り替えの読み上げの名前は「音と振動 あり」で、文字の textContent と違うため）。
// ボタンごとに開き直す（押す順に左右されない）。「はじめる」の先の流れは flow.e2e.mjs が見る
const MOVES = { start: 'mode', book: 'book', howto: 'howto', last: 'mode' };
for (const t of [{ name: 'entry title buttons', query: 'screen=title' }, { name: 'entry title-returning buttons', query: 'screen=title&preset=returning' }]) {
  test(t.name, async ({ app, browser }) => {
    const net = await guard(browser);
    await app.open(`${PAGE}?${t.query}`);
    await waitReady(browser);
    const m = await marks(browser);
    expect(m.buttons.length).toBeGreaterThanOrEqual(4);
    expect(m.buttons).toContain('はじめる');
    expect(m.actions.every((a) => !!a), `data-action のないボタン（${m.buttons.join('、')}）`).toBe(true);
    for (const [i, action] of m.actions.entries()) {
      const label = m.buttons[i];
      await app.open(`${PAGE}?${t.query}`);
      await waitReady(browser);
      // 切り替えのボタンの外の #app（切り替えは見た目が変わるので外して比べる）
      const outside = () => browser.evaluate(() => {
        const c = document.getElementById('app').cloneNode(true);
        for (const n of c.querySelectorAll('[data-action="sound"]')) n.remove();
        return c.outerHTML;
      });
      const before = await browser.evaluate(() => document.getElementById('app').outerHTML);
      const beforeOutside = await outside();
      await browser.locator(`#app button[data-action="${action}"]`).tap();
      await new Promise((r) => setTimeout(r, 300));
      const afterOutside = await outside();
      const after = await browser.evaluate(() => ({
        sound: (document.querySelector('#app [data-action="sound"]') || { getAttribute: () => null }).getAttribute('data-sound'),
        app: document.getElementById('app').outerHTML,
        screen: document.getElementById('app').getAttribute('data-screen'),
        unknown: document.getElementById('app').getAttribute('data-screen-unknown'),
        ready: document.documentElement.getAttribute('data-ready'),
        problems: window.__dopaProblems,
      }));
      expect.soft(after.ready, `「${label}」を押したあと`).toBe('1');
      if (MOVES[action]) {
        expect.soft({ screen: after.screen, unknown: after.unknown }, `「${label}」を押したあとの画面`).toEqual({ screen: MOVES[action], unknown: null });
      } else if (action === 'sound') {
        expect.soft({ screen: after.screen, unknown: after.unknown, sound: after.sound, changed: after.app !== before, outside: afterOutside === beforeOutside }, `「${label}」を押したあと（画面は移らず、切り替えだけが「なし」に）`).toEqual({
          screen: 'title', unknown: null, sound: 'off', changed: true, outside: true,
        });
      } else {
        expect.soft(after.app === before, `「${label}」を押したら #app が変わった`).toBe(true);
      }
      expect.soft([...after.problems, ...net], `「${label}」を押したあと`).toEqual([]);
      expect(await browser.evaluate(() => location.search)).toBe(`?${t.query}`);
    }
  });
}
