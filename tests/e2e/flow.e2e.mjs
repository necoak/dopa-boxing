// 流れのテスト（T-203 で作り、画面のタスクの検証の回ごとに伸ばす。持ち主：e2e）
// 本物のエンジンで、?seed=N の title から主ボタン（[data-primary]）だけを押し続け、通った画面名を記録して、
// まだ画面のない局面の「準備中」（#app[data-screen-unknown]）に着くまで進む。
// あとの回は ROUTE を伸ばす（画面が増えるほど、着く所が先へ進む。T-219 で result に着く形に仕上げる）。
// あわせて、各タスクの完了条件の【動き】を確かめる（T-203：はじめる → mode、mode で選ぶと次へ、mode の戻る → title、
// rejected で画面が変わらない、?seed=N が state.seed に入る）。基準画像は撮らない（見た目は screens.e2e.mjs が見る）
import { test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { PAGE, guard, waitReady } from './support.mjs';

// 主ボタンを押し続けて通るはずの画面（順に。同じ画面が続いたら1つに数える）と、着く「準備中」の局面（phase）
const ROUTE = { screens: ['title', 'mode'], end: 'create' };
const SEEDS = [1, 2, 3, 42, 20261212];
const MAX_STEPS = 200; // 押す回数の上限（着かずに回り続けるのを止める）
const WAIT_MS = 5_000; // 押したあと、#app が描き変わるのを待つ上限

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

// #app の目印と、検査に使うものを読む
const look = (browser) => browser.evaluate(() => {
  const app = document.getElementById('app');
  const shown = (n) => {
    const s = getComputedStyle(n);
    const r = n.getBoundingClientRect();
    return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0;
  };
  const g = globalThis.Dopa && globalThis.Dopa.ui && globalThis.Dopa.ui.game;
  const cur = g && g.current();
  return {
    screen: app.getAttribute('data-screen'),
    unknown: app.getAttribute('data-screen-unknown'),
    primaries: Array.from(app.querySelectorAll('[data-primary]')).filter(shown).length,
    html: app.outerHTML,
    hscroll: document.documentElement.scrollWidth > innerWidth,
    state: cur ? { seed: cur.state.seed, phase: cur.state.phase, mode: cur.state.mode } : null,
    problems: window.__dopaProblems || ['記録がない（guard を呼んでいない）'],
  };
});

// 押したあと #app が描き変わるまで待つ（変わらなければ最後に読んだものを返す）
async function afterTap(browser, beforeHtml) {
  const until = Date.now() + WAIT_MS;
  let now = await look(browser);
  while (now.html === beforeHtml && Date.now() < until) {
    await pause(50);
    now = await look(browser);
  }
  return now;
}

// 開いて、title が出るまで待つ
async function openTitle(app, browser, query) {
  await app.open(`${PAGE}${query ? `?${query}` : ''}`);
  await waitReady(browser);
  const now = await look(browser);
  expect({ screen: now.screen, unknown: now.unknown }, '開いた直後').toEqual({ screen: 'title', unknown: null });
  return now;
}

// 押して描き変わるのを待つ。描き変わらなければ落とす
async function tap(browser, selector, what) {
  const before = (await look(browser)).html;
  await browser.locator(selector).tap();
  const now = await afterTap(browser, before);
  expect(now.html !== before, `${what}を押しても #app が変わらない`).toBe(true);
  return now;
}

// 主ボタンだけを押し続ける。通った画面名（押す前に出ていた画面）を順に記録し、「準備中」に着いたら止まる
async function walk(app, browser, seed) {
  let now = await openTitle(app, browser, `seed=${seed}`);
  const steps = [];
  const trouble = [];
  while (now.unknown === null) {
    if (steps.length >= MAX_STEPS) {
      trouble.push(`${MAX_STEPS}回押しても「準備中」に着かない`);
      break;
    }
    if (now.screen === null) {
      trouble.push('#app に data-screen も data-screen-unknown もない');
      break;
    }
    steps.push(now.screen);
    if (now.hscroll) trouble.push(`${now.screen}：横スクロールがある`);
    if (now.primaries !== 1) {
      trouble.push(`${now.screen}：見えている主ボタンが ${now.primaries}個`);
      break;
    }
    now = await tap(browser, '#app [data-primary]', `${now.screen} の主ボタン`);
  }
  const screens = steps.filter((s, i) => i === 0 || steps[i - 1] !== s);
  return { steps, screens, end: now, trouble };
}

for (const seed of SEEDS) {
  test(`flow primary seed ${seed}`, async ({ app, browser }) => {
    const net = await guard(browser);
    const r = await walk(app, browser, seed);
    expect.soft(r.trouble).toEqual([]);
    expect.soft(r.screens, `通った画面（押した順：${r.steps.join(' → ')}）`).toEqual(ROUTE.screens);
    // 「準備中」の受け皿：局面の名前が立ち、data-screen は外れ、主ボタンはない（ここで止まる）
    expect.soft({ unknown: r.end.unknown, screen: r.end.screen, primaries: r.end.primaries }, '着いた所').toEqual({
      unknown: ROUTE.end, screen: null, primaries: 0,
    });
    expect.soft(r.end.state && r.end.state.phase, '着いた所の局面').toBe(ROUTE.end);
    expect.soft(r.end.state && r.end.state.seed, '?seed= が state.seed に入っている').toBe(seed);
    expect.soft(r.end.hscroll, '「準備中」で横スクロール').toBe(false);
    expect.soft([...r.end.problems, ...net]).toEqual([]);
  });
}

// T-203 の完了条件2：?seed=N があればそれを使う。なければ起動のたびに作る
test('flow seed', async ({ app, browser }) => {
  const net = await guard(browser);
  // title の「はじめる」から作ったゲーム
  await openTitle(app, browser, 'seed=12345');
  let now = await tap(browser, '#app [data-action="start"]', '「はじめる」');
  expect.soft({ seed: now.state && now.state.seed, phase: now.state && now.state.phase }, '?seed=12345 から「はじめる」').toEqual({ seed: 12345, phase: 'mode' });
  // ?screen=mode で直接開いた既定の状態も ?seed= を使う
  await app.open(`${PAGE}?screen=mode&seed=777`);
  await waitReady(browser);
  now = await look(browser);
  expect.soft({ screen: now.screen, seed: now.state && now.state.seed }, '?screen=mode&seed=777').toEqual({ screen: 'mode', seed: 777 });
  // ?seed= がなければ、起動のたびに違うシードになる（32ビットの乱数。2回が同じになる見込みは約43億分の1）
  const seeds = [];
  for (let i = 0; i < 2; i++) {
    await openTitle(app, browser, '');
    now = await tap(browser, '#app [data-action="start"]', '「はじめる」');
    seeds.push(now.state && now.state.seed);
  }
  expect.soft(seeds.every((s) => Number.isInteger(s)), `?seed= なしのシード：${seeds.join('、')}`).toBe(true);
  expect.soft(seeds[0] !== seeds[1], `?seed= なしで2回起動して同じシード：${seeds.join('、')}`).toBe(true);
  expect.soft([...now.problems, ...net]).toEqual([]);
});

// T-203 の完了条件3【動き】：title の「はじめる」→ mode。mode の「戻る」→ title。もう一度「はじめる」で mode
test('flow mode back', async ({ app, browser }) => {
  const net = await guard(browser);
  await openTitle(app, browser, 'seed=5');
  let now = await tap(browser, '#app [data-action="start"]', '「はじめる」');
  expect.soft({ screen: now.screen, unknown: now.unknown, phase: now.state && now.state.phase }, '「はじめる」のあと').toEqual({ screen: 'mode', unknown: null, phase: 'mode' });
  now = await tap(browser, '#app button[data-action="back"]', 'mode の「戻る」');
  expect.soft({ screen: now.screen, unknown: now.unknown }, 'mode の「戻る」のあと').toEqual({ screen: 'title', unknown: null });
  now = await tap(browser, '#app [data-action="start"]', '戻ったあとの「はじめる」');
  expect.soft({ screen: now.screen, unknown: now.unknown, seed: now.state && now.state.seed }, '戻ったあとの「はじめる」のあと').toEqual({ screen: 'mode', unknown: null, seed: 5 });
  // ?screen=mode で直接開いた画面の「戻る」も title へ
  await app.open(`${PAGE}?screen=mode`);
  await waitReady(browser);
  now = await tap(browser, '#app button[data-action="back"]', '?screen=mode の「戻る」');
  expect.soft({ screen: now.screen, unknown: now.unknown }, '?screen=mode の「戻る」のあと').toEqual({ screen: 'title', unknown: null });
  expect.soft([...now.problems, ...net]).toEqual([]);
});

// T-203 の完了条件3【動き】：mode で選ぶと次の局面（create）へ進む。3つのモードのどれでも、選んだモードが state に入る。
// 完了条件4：まだ画面のない局面では「準備中」の受け皿が出る。受け皿の「戻る」は mode へ、「タイトルへ」は title へ
const MODES = [
  { key: 'normal', label: '通常' },
  { key: 'easy', label: '接待' },
  { key: 'veryEasy', label: '超接待' },
];
for (const m of MODES) {
  test(`flow mode choose ${m.key}`, async ({ app, browser, screen }) => {
    const net = await guard(browser);
    await openTitle(app, browser, 'seed=9');
    await tap(browser, '#app [data-action="start"]', '「はじめる」');
    const before = (await look(browser)).html;
    await screen.getByRole('button', new RegExp(`^${m.label}`)).tap();
    let now = await afterTap(browser, before);
    expect.soft({ unknown: now.unknown, screen: now.screen, state: now.state }, `「${m.label}」を選んだあと`).toEqual({
      unknown: 'create', screen: null, state: { seed: 9, phase: 'create', mode: m.key },
    });
    now = await tap(browser, '#app button[data-action="back"]', '「準備中」の「戻る」');
    expect.soft({ screen: now.screen, unknown: now.unknown, phase: now.state && now.state.phase }, '「準備中」の「戻る」のあと').toEqual({ screen: 'mode', unknown: null, phase: 'mode' });
    await tap(browser, `#app button[data-mode="${m.key}"]`, `もう一度「${m.label}」`);
    now = await tap(browser, '#app button[data-action="title"]', '「準備中」の「タイトルへ」');
    expect.soft({ screen: now.screen, unknown: now.unknown }, '「準備中」の「タイトルへ」のあと').toEqual({ screen: 'title', unknown: null });
    expect.soft([...now.problems, ...net]).toEqual([]);
  });
}

// T-203 の完了条件1：rejected が返ったら画面を変えず、例外も console.error も出さない
test('flow rejected', async ({ app, browser }) => {
  const net = await guard(browser);
  await openTitle(app, browser, 'seed=3');
  await tap(browser, '#app [data-action="start"]', '「はじめる」');
  const before = await look(browser);
  const res = await browser.evaluate(() => {
    const g = globalThis.Dopa.ui.game;
    const r = g.act(g.current(), { type: 'spin' });
    return { ok: r.ok, reason: r.reason === undefined ? null : r.reason };
  });
  await pause(300);
  const now = await look(browser);
  expect.soft(res.ok, 'mode で spin をかけた結果').toBe(false);
  expect.soft(typeof res.reason, 'rejected の理由').toBe('string');
  expect.soft(now.html === before.html, 'rejected のあと #app が変わった').toBe(true);
  expect.soft({ screen: now.screen, state: now.state }).toEqual({ screen: 'mode', state: before.state });
  expect.soft([...now.problems, ...net]).toEqual([]);
});
