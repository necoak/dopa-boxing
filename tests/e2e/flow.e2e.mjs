// 画面の流れのテスト（T-203 から。T-218 で通しに伸ばす。D-042。持ち主：e2e）
// 本物のエンジンで、ボタンを押して画面が移るかを確かめる（docs/backlog.md M2 の【動き】の条件）。
//
// 1. 'flow walk'：title から主ボタン（[data-primary]）を押し続け、通った画面を記録して、「準備中」に着くまで進む。
//    あとの回は、画面を足したら下の WALK を伸ばすだけで済む（着く所が先へ動く）。
//    画面の記録は、画面名（#app[data-screen]）か、「準備中」なら 'pending:局面の名前'（#app[data-screen-unknown]）。
//    同じ画面が続く移り変わり（練習の1期＝1タップなど）は、押すたびに #app の中身が描き直されたことで1歩と数え、
//    比べるときは続いた同じ名前を1つにまとめる（squash）。T-217 で「準備中」を消したら、着く所を結果カードなどに替える
// 2. そのほかのテストは、タスクごとの【動き】の条件（テスト名の頭にタスクの番号）
//
// ページは ?seed=N で開き、同じ道を通るようにする（T-203 の完了条件2）。自己テスト（?selftest）は起動のときだけ走るので付けない
import { test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { PAGE, guard, waitReady } from './support.mjs';

const SEED = 1;

// 主ボタンを押し続けて通る画面（あとの回はここを伸ばす）
const WALK = ['title', 'mode', 'pending:create'];

// 押してから次の画面が描かれるまで待つ長さと、歩く歩数の上限（終わらない流れで止まらないように）
const MOVE_MS = 10_000;
const MAX_STEPS = 200;

// いまの画面（画面名、または 'pending:局面の名前'）と、準備の印
async function where(browser) {
  return browser.evaluate(() => {
    const app = document.getElementById('app');
    const html = document.documentElement;
    const screen = app ? app.getAttribute('data-screen') : null;
    const unknown = app && app.hasAttribute('data-screen-unknown') ? app.getAttribute('data-screen-unknown') : null;
    return {
      at: screen === 'pending' ? `pending:${unknown}` : screen,
      unknown,
      ready: html.getAttribute('data-ready'),
      error: html.getAttribute('data-error'),
      preset: html.hasAttribute('data-preset') ? html.getAttribute('data-preset') : null,
      primaries: document.querySelectorAll('#app [data-primary]').length,
    };
  });
}

// #app の中身に印を付ける（押したあと、印のない中身に替わったら「描き直された」と分かる）
async function markPainted(browser) {
  await browser.evaluate(() => {
    const first = document.getElementById('app').firstElementChild;
    if (first) first.__dopaOld = true;
  });
}

// 描き直されるまで待って、いまの画面を返す。描き直されなければ null
async function waitPainted(browser, timeoutMs = MOVE_MS) {
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    const painted = await browser.evaluate(() => {
      const first = document.getElementById('app').firstElementChild;
      return !!first && !first.__dopaOld && document.documentElement.getAttribute('data-ready') !== null;
    });
    if (painted) return where(browser);
    await new Promise((r) => setTimeout(r, 50));
  }
  return null;
}

// selector の要素を押して、描き直されるのを待つ
async function press(browser, selector) {
  await markPainted(browser);
  await browser.locator(selector).tap();
  return waitPainted(browser);
}

const squash = (list) => list.filter((x, i) => i === 0 || x !== list[i - 1]);

// 開いて、title が出るのを待つ
async function openTitle(app, browser, query = `seed=${SEED}`) {
  await app.open(query ? `${PAGE}?${query}` : PAGE);
  await waitReady(browser);
  const w = await where(browser);
  expect(w.at).toBe('title');
  return w;
}

const problems = (browser) => browser.evaluate(() => window.__dopaProblems || ['記録がない（guard を呼んでいない）']);

test('flow walk', async ({ app, browser }) => {
  const net = await guard(browser);
  await openTitle(app, browser);
  const path = ['title'];
  const notes = [];
  for (let step = 0; step < MAX_STEPS && !path[path.length - 1].startsWith('pending:'); step++) {
    const here = await where(browser);
    if (here.ready !== '1') {
      notes.push(`${here.at}: 描けていない（data-ready=${here.ready}、${here.error}）`);
      break;
    }
    if (here.primaries !== 1) {
      notes.push(`${here.at}: 主ボタンが ${here.primaries} 個`);
      break;
    }
    const next = await press(browser, '#app [data-primary]');
    if (!next) {
      notes.push(`${here.at}: 主ボタンを押しても ${MOVE_MS / 1000} 秒で描き直されない`);
      break;
    }
    path.push(next.at);
  }
  expect.soft(notes).toEqual([]);
  expect.soft(squash(path)).toEqual(WALK);
  // 着いた「準備中」の印（T-203 の完了条件4）
  const end = await where(browser);
  expect.soft(end.ready).toBe('1');
  expect.soft(end.preset).toBe(null);
  expect.soft(await problems(browser)).toEqual([]);
  expect(net).toEqual([]);
});

// T-203 の完了条件3：title の「はじめる」→ mode。mode の「戻る」→ title。もう一度「はじめる」→ mode
test('T-203 start and back', async ({ app, browser }) => {
  const net = await guard(browser);
  await openTitle(app, browser);

  const toMode = await press(browser, '#app [data-action="start"]');
  expect.soft(toMode && toMode.at).toBe('mode');
  expect.soft(toMode && toMode.unknown).toBe(null);
  expect.soft(toMode && toMode.ready).toBe('1');
  expect.soft(await browser.evaluate(() => globalThis.Dopa.ui.game.state && globalThis.Dopa.ui.game.state.phase)).toBe('mode');

  const back = await press(browser, '#app [data-action="back"]');
  expect.soft(back && back.at).toBe('title');
  expect.soft(back && back.unknown).toBe(null);
  expect.soft(back && back.ready).toBe('1');
  // タイトルまで戻ったら state を捨てる（次の「はじめる」で新しい state。docs/api.md 5節）
  expect.soft(await browser.evaluate(() => globalThis.Dopa.ui.game.state)).toBe(null);

  const again = await press(browser, '#app [data-action="start"]');
  expect.soft(again && again.at).toBe('mode');

  expect.soft(await problems(browser)).toEqual([]);
  expect(net).toEqual([]);
});

// T-203 の完了条件3・4：mode のどのボタンを選んでも次の局面（いまは create の「準備中」）へ進み、選んだモードで進む。
// 「準備中」の主ボタン「タイトルへ」→ title
test('T-203 choose mode', async ({ app, browser }) => {
  const net = await guard(browser);
  await openTitle(app, browser);
  await press(browser, '#app [data-action="start"]');
  const keys = await browser.evaluate(() =>
    [...document.querySelectorAll('#app [data-action="chooseMode"]')].map((b) => b.getAttribute('data-mode')));
  // ボタンは actions の chooseMode と同じ（T-203 の完了条件1。初めの state では3つとも選べる）
  const fromEngine = await browser.evaluate(() =>
    globalThis.Dopa.ui.game.actions().filter((a) => a.type === 'chooseMode').map((a) => a.mode));
  expect.soft([...keys].sort()).toEqual([...fromEngine].sort());
  expect.soft(keys.length).toBe(3);

  for (const key of keys) {
    await openTitle(app, browser);
    await press(browser, '#app [data-action="start"]');
    const next = await press(browser, `#app [data-action="chooseMode"][data-mode="${key}"]`);
    expect.soft(next && next.at, key).toBe('pending:create');
    expect.soft(next && next.ready, key).toBe('1');
    expect.soft(next && next.primaries, key).toBe(1);
    expect.soft(await browser.evaluate(() => globalThis.Dopa.ui.game.state.mode), key).toBe(key);

    const home = await press(browser, '#app [data-primary]');
    expect.soft(home && home.at, key).toBe('title');
    expect.soft(home && home.unknown, key).toBe(null);
  }

  expect.soft(await problems(browser)).toEqual([]);
  expect(net).toEqual([]);
});

// T-203 の完了条件1：rejected が返ったら画面を変えず、例外も console.error も出さない
test('T-203 rejected', async ({ app, browser }) => {
  const net = await guard(browser);
  await openTitle(app, browser);
  await press(browser, '#app [data-action="start"]');
  await markPainted(browser);
  const out = await browser.evaluate(() => {
    const game = globalThis.Dopa.ui.game;
    const before = game.state;
    const r = game.send({ type: 'chooseMode', mode: 'no-such-mode' });
    return { ok: r.ok, reason: r.reason, sameState: game.state === before, phase: game.state.phase };
  });
  expect.soft(out.ok).toBe(false);
  expect.soft(typeof out.reason).toBe('string');
  expect.soft(out.sameState).toBe(true);
  expect.soft(out.phase).toBe('mode');
  // 描き直していない（印を付けた中身のまま）
  expect.soft(await waitPainted(browser, 500)).toBe(null);
  expect.soft((await where(browser)).at).toBe('mode');
  expect.soft(await problems(browser)).toEqual([]);
  expect(net).toEqual([]);
});

// T-203 の完了条件2：?seed=N があればそれを使う。なければ state を作るたびに作る。整数でない ?seed= はないものとして扱う
test('T-203 seed', async ({ app, browser }) => {
  const net = await guard(browser);
  const seedAfterStart = async () => {
    await press(browser, '#app [data-action="start"]');
    return browser.evaluate(() => ({ ui: globalThis.Dopa.ui.game.seed, state: globalThis.Dopa.ui.game.state.seed }));
  };

  await openTitle(app, browser, 'seed=12345');
  const fixed = await seedAfterStart();
  expect.soft(fixed.ui).toBe(12345);
  expect.soft(fixed.state).toBe(12345);
  await press(browser, '#app [data-action="back"]');
  expect.soft((await seedAfterStart()).ui).toBe(12345);

  await openTitle(app, browser, null);
  const a = await seedAfterStart();
  await press(browser, '#app [data-action="back"]');
  const b = await seedAfterStart();
  expect.soft(Number.isInteger(a.ui)).toBe(true);
  expect.soft(Number.isInteger(b.ui)).toBe(true);
  expect.soft(a.ui).not.toBe(b.ui); // 同じになる見込みは 2^32 分の1

  await openTitle(app, browser, 'seed=abc');
  const c = await seedAfterStart();
  expect.soft(Number.isInteger(c.ui)).toBe(true);

  expect.soft(await problems(browser)).toEqual([]);
  expect(net).toEqual([]);
});
