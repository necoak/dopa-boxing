// 流れのテスト（T-203 で作り、画面のタスクの検証の回ごとに伸ばす。持ち主：e2e）
// 本物のエンジンで、?seed=N の title から主ボタン（[data-primary]）だけを押し続け、通った画面名を記録して、
// まだ画面のない局面の「準備中」（#app[data-screen-unknown]）に着くまで進む。
// あとの回は ROUTE を伸ばす（画面が増えるほど、着く所が先へ進む。T-219 で result に着く形に仕上げる）。
// あわせて、各タスクの完了条件の【動き】を確かめる（T-203：はじめる → mode、mode で選ぶと次へ、mode の戻る → title、
// rejected で画面が変わらない、?seed=N が state.seed に入る。T-204：おまかせ、スタイルの選択、決定 → created、
// created の戻る → create（入力が残る）、空のまま決定、created の次へ → 次の局面、?name=long の名前が1行に収まる）。
// 基準画像は撮らない（見た目は screens.e2e.mjs が見る）
import { test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { PAGE, guard, waitReady } from './support.mjs';

// 主ボタンを押し続けて通るはずの画面（順に。同じ画面が続いたら1つに数える）と、着く「準備中」の局面（phase）
const ROUTE = { screens: ['title', 'mode', 'create', 'created'], end: 'weightClass' };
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
// create の「戻る」→ mode（T-204 で create の画面ができたので、T-203 の「準備中」の受け皿の確かめは flow create decide back へ移した）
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
      unknown: null, screen: 'create', state: { seed: 9, phase: 'create', mode: m.key },
    });
    now = await tap(browser, '#app button[data-action="back"]', 'create の「戻る」');
    expect.soft({ screen: now.screen, unknown: now.unknown, phase: now.state && now.state.phase }, 'create の「戻る」のあと').toEqual({ screen: 'mode', unknown: null, phase: 'mode' });
    now = await tap(browser, `#app button[data-mode="${m.key}"]`, `もう一度「${m.label}」`);
    expect.soft({ screen: now.screen, mode: now.state && now.state.mode }, `もう一度「${m.label}」を選んだあと`).toEqual({ screen: 'create', mode: m.key });
    expect.soft([...now.problems, ...net]).toEqual([]);
  });
}

// ---- T-204 選手作成（入力・抽選の結果）----

// create の入力欄・スタイル・エンジンの状態を読む
const readCreate = (browser) => browser.evaluate(() => {
  const app = document.getElementById('app');
  const input = app.querySelector('input.create-name-input');
  const styles = Array.from(app.querySelectorAll('[data-style]'));
  const g = globalThis.Dopa.ui.game;
  const cur = g.current();
  return {
    screen: app.getAttribute('data-screen'),
    value: input ? input.value : null,
    styles: styles.map((b) => b.getAttribute('data-style')),
    pressed: styles.filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.getAttribute('data-style')),
    max: globalThis.Dopa.config.create.nameMaxLength,
    // エンジンが作る名前（docs/api.md 3節 suggestName）。「おまかせ」の名前がここから来ていることを確かめる
    suggested: cur ? [0, 1, 2].map((n) => globalThis.Dopa.engine.suggestName(cur.state, n)) : [],
  };
});

// created の名前と、エンジンの状態の選手を読む
const readCreated = (browser) => browser.evaluate(() => {
  const app = document.getElementById('app');
  const name = app.querySelector('[data-name]');
  const cur = globalThis.Dopa.ui.game.current();
  return {
    screen: app.getAttribute('data-screen'),
    unknown: app.getAttribute('data-screen-unknown'),
    name: name ? name.textContent : null,
    boxer: cur && cur.state.boxer ? { name: cur.state.boxer.name, style: cur.state.boxer.style } : null,
    growthType: cur && cur.view.boxer ? cur.view.boxer.growthType : undefined,
  };
});

const chars = (s) => Array.from(s || '').length;

// title → mode（通常）→ create まで進める
async function toCreate(app, browser, seed) {
  await openTitle(app, browser, `seed=${seed}`);
  await tap(browser, '#app [data-action="start"]', '「はじめる」');
  const now = await tap(browser, '#app button[data-mode="normal"]', '「通常」');
  expect({ screen: now.screen, phase: now.state && now.state.phase }, 'mode で「通常」を選んだあと').toEqual({ screen: 'create', phase: 'create' });
  return now;
}

// 完了条件4【動き】：「おまかせ」を押すと入力欄にエンジンの作った名前が入り、押すたびに別の名前になる。
// 完了条件3：入力の前は名前が空で、スタイルは最初から1つ選ばれている
test('flow create suggest', async ({ app, browser }) => {
  const net = await guard(browser);
  await toCreate(app, browser, 11);
  let c = await readCreate(browser);
  expect.soft(c.value, '入力の前の名前').toBe('');
  expect.soft(c.styles.length, 'スタイルの数').toBe(3);
  expect.soft(c.pressed, '最初から選ばれているスタイル（先頭の1つ）').toEqual(c.styles.slice(0, 1));
  const got = [];
  for (let i = 0; i < 3; i++) {
    await browser.locator('#app [data-action="suggest"]').tap();
    c = await readCreate(browser);
    got.push(c.value);
  }
  expect.soft(got, '「おまかせ」を3回押した名前（エンジンの suggestName の 0・1・2 番目）').toEqual(c.suggested.map((n) => Array.from(n).slice(0, c.max).join('')));
  expect.soft(got.every((v) => chars(v) > 0 && chars(v) <= c.max), `「おまかせ」の名前が空か ${c.max} 文字を超える：${got.join('、')}`).toBe(true);
  expect.soft(got[0] !== got[1] && got[1] !== got[2], `押すたびに別の名前にならない：${got.join('、')}`).toBe(true);
  expect.soft(c.pressed, '「おまかせ」でスタイルは変わらない').toEqual(c.styles.slice(0, 1));
  const now = await look(browser);
  expect.soft([...now.problems, ...net]).toEqual([]);
});

// 完了条件3：スタイルを押すと、その1つだけが選ばれた形になる（aria-pressed が移る）
test('flow create style', async ({ app, browser }) => {
  const net = await guard(browser);
  await toCreate(app, browser, 12);
  const { styles } = await readCreate(browser);
  for (const key of [...styles.slice(1), styles[0]]) {
    await browser.locator(`#app [data-style="${key}"]`).tap();
    const c = await readCreate(browser);
    expect.soft(c.pressed, `「${key}」を押したあと選ばれているスタイル`).toEqual([key]);
  }
  const now = await look(browser);
  expect.soft([...now.problems, ...net]).toEqual([]);
});

// 完了条件5【動き】：「決定」→ created（入れた名前と選んだスタイルの選手）。created の「戻る」→ create で、
// 入れていた名前と選んでいたスタイルが残っている。もう一度「決定」→ created。「次へ」→ 次の局面（階級選択。まだ「準備中」）。
// 完了条件3：名前は nameMaxLength 文字まで（長く入れても切られる）。完了条件6：成長型は出さない（view.boxer.growthType が null）。
// T-203 の完了条件4：「準備中」の受け皿の「戻る」は前の局面（created）へ、「タイトルへ」は title へ
test('flow create decide back', async ({ app, browser }) => {
  const net = await guard(browser);
  await toCreate(app, browser, 13);
  const { styles, max } = await readCreate(browser);
  const style = styles[2];
  const typed = '拳野ドパ太郎丸改造人'; // 架空の名前。上限より長く入れる
  const name = Array.from(typed).slice(0, max).join('');
  await browser.locator('#app input.create-name-input').fill(typed);
  await browser.locator(`#app [data-style="${style}"]`).tap();
  let c = await readCreate(browser);
  expect.soft(c.value, `入力欄の名前（${max} 文字まで）`).toBe(name);
  let now = await tap(browser, '#app [data-action="decide"][data-primary]', '「決定」');
  let d = await readCreated(browser);
  expect.soft({ screen: d.screen, name: d.name, boxer: d.boxer, growthType: d.growthType }, '「決定」のあと').toEqual({
    screen: 'created', name, boxer: { name, style }, growthType: null,
  });
  now = await tap(browser, '#app button[data-action="back"]', 'created の「戻る」');
  c = await readCreate(browser);
  expect.soft({ screen: c.screen, value: c.value, pressed: c.pressed }, 'created の「戻る」のあと').toEqual({ screen: 'create', value: name, pressed: [style] });
  now = await tap(browser, '#app [data-action="decide"][data-primary]', '戻ったあとの「決定」');
  d = await readCreated(browser);
  expect.soft({ screen: d.screen, name: d.name, boxer: d.boxer }, '戻ったあとの「決定」のあと').toEqual({ screen: 'created', name, boxer: { name, style } });
  now = await tap(browser, '#app [data-action="next"][data-primary]', 'created の「次へ」');
  expect.soft({ unknown: now.unknown, screen: now.screen, phase: now.state && now.state.phase }, 'created の「次へ」のあと').toEqual({ unknown: 'weightClass', screen: null, phase: 'weightClass' });
  now = await tap(browser, '#app button[data-action="back"]', '「準備中」の「戻る」');
  d = await readCreated(browser);
  expect.soft({ screen: d.screen, unknown: d.unknown, name: d.name }, '「準備中」の「戻る」のあと').toEqual({ screen: 'created', unknown: null, name });
  await tap(browser, '#app [data-action="next"][data-primary]', 'もう一度「次へ」');
  now = await tap(browser, '#app button[data-action="title"]', '「準備中」の「タイトルへ」');
  expect.soft({ screen: now.screen, unknown: now.unknown }, '「準備中」の「タイトルへ」のあと').toEqual({ screen: 'title', unknown: null });
  // タイトルからもう一度始めると、入力は空から（前のゲームの名前が残らない）
  await tap(browser, '#app [data-action="start"]', 'もう一度「はじめる」');
  await tap(browser, '#app button[data-mode="normal"]', 'もう一度「通常」');
  c = await readCreate(browser);
  expect.soft({ value: c.value, pressed: c.pressed }, '新しいゲームの create').toEqual({ value: '', pressed: c.styles.slice(0, 1) });
  now = await look(browser);
  expect.soft([...now.problems, ...net]).toEqual([]);
});

// 完了条件4【動き】：名前が空のまま「決定」してもよい（エンジンが名前を付け、created に出る）
test('flow create empty', async ({ app, browser }) => {
  const net = await guard(browser);
  await toCreate(app, browser, 14);
  const c = await readCreate(browser);
  expect.soft(c.value, '入力の前の名前').toBe('');
  await tap(browser, '#app [data-action="decide"][data-primary]', '空のまま「決定」');
  const d = await readCreated(browser);
  expect.soft(d.screen, '空のまま「決定」のあと').toBe('created');
  expect.soft(chars(d.name) > 0 && chars(d.name) <= c.max, `created の名前「${d.name}」が空か ${c.max} 文字を超える`).toBe(true);
  expect.soft(d.name, 'created の名前とエンジンの選手の名前').toBe(d.boxer && d.boxer.name);
  expect.soft(d.boxer && d.boxer.style, '既定のスタイルで作られる').toBe(c.styles[0]);
  const now = await look(browser);
  expect.soft([...now.problems, ...net]).toEqual([]);
});

// 完了条件2：?name=long で見本の選手の名前が8文字になる。created では名前が1行に収まり、はみ出さず、天才型の印と重ならない。
// create:filled では、8文字の名前が全部入力欄に見える（入力欄の中で切れていない）
const LONG_NAME = [
  { path: 'screen=created&name=long', genius: false },
  { path: 'screen=created&preset=genius&name=long', genius: true },
  { path: 'screen=created&preset=perks', genius: false },
];
for (const t of LONG_NAME) {
  test(`flow long name ${t.path}`, async ({ app, browser }) => {
    const net = await guard(browser);
    await app.open(`${PAGE}?${t.path}`);
    await waitReady(browser);
    const r = await browser.evaluate(() => {
      const app = document.getElementById('app');
      const name = app.querySelector('[data-name]');
      const box = app.querySelector('.created-profile');
      const badge = app.querySelector('[data-genius]');
      const n = name.getBoundingClientRect();
      const b = box.getBoundingClientRect();
      const cs = getComputedStyle(box);
      const g = badge ? badge.getBoundingClientRect() : null;
      const lh = parseFloat(getComputedStyle(name).lineHeight);
      // 対照：名前を3倍の長さにすると、この測り方で「はみ出し」と出ること（測り方が効いているか）。測ったあと元に戻す
      const text = name.textContent;
      name.textContent = text + text + text;
      const m = name.getBoundingClientRect();
      const control = name.scrollWidth > name.clientWidth + 0.5 || m.right > b.right - parseFloat(cs.borderRightWidth) + 0.5 || (g && m.right > g.left + 0.5);
      name.textContent = text;
      return {
        control,
        screen: app.getAttribute('data-screen'),
        text: name.textContent,
        max: globalThis.Dopa.config.create.nameMaxLength,
        lines: Math.round(n.height / lh),
        clipped: name.scrollWidth > name.clientWidth + 0.5,
        insideBox: n.left >= b.left + parseFloat(cs.borderLeftWidth) - 0.5 && n.right <= b.right - parseFloat(cs.borderRightWidth) + 0.5,
        badge: g ? { overlap: n.right > g.left + 0.5, oneRow: Math.abs((g.top + g.bottom) / 2 - (n.top + n.bottom) / 2) < n.height / 2, inside: g.right <= b.right + 0.5 } : null,
        hscroll: document.documentElement.scrollWidth > innerWidth,
      };
    });
    expect.soft(r.screen).toBe('created');
    expect.soft(r.control, '対照：3倍の長さの名前がはみ出しと出ない（測り方が効いていない）').toBe(true);
    expect.soft(chars(r.text), `名前「${r.text}」の文字数`).toBe(r.max);
    expect.soft({ lines: r.lines, clipped: r.clipped, insideBox: r.insideBox, hscroll: r.hscroll }, `名前「${r.text}」の収まり`).toEqual({ lines: 1, clipped: false, insideBox: true, hscroll: false });
    expect.soft(r.badge, '天才型の印').toEqual(t.genius ? { overlap: false, oneRow: true, inside: true } : null);
    const now = await look(browser);
    expect.soft([...now.problems, ...net]).toEqual([]);
  });
}

test('flow long name create filled', async ({ app, browser }) => {
  const net = await guard(browser);
  await app.open(`${PAGE}?screen=create&preset=filled`);
  await waitReady(browser);
  const r = await browser.evaluate(() => {
    const input = document.querySelector('#app input.create-name-input');
    const pressed = Array.from(document.querySelectorAll('#app [data-style]')).filter((b) => b.getAttribute('aria-pressed') === 'true');
    const first = document.querySelector('#app [data-style]');
    return {
      value: input.value,
      max: globalThis.Dopa.config.create.nameMaxLength,
      // 入力欄の中で文字が切れていない（中身の幅が見える幅に収まる）
      fits: input.scrollWidth <= input.clientWidth,
      // 対照：3倍の長さの値では「収まらない」と出ること（測り方が効いているか）。測ったあと元に戻す
      control: (() => {
        const v = input.value;
        input.value = v + v + v;
        const over = input.scrollWidth > input.clientWidth;
        input.value = v;
        return over;
      })(),
      pressed: pressed.map((b) => b.getAttribute('data-style')),
      first: first && first.getAttribute('data-style'),
    };
  });
  expect.soft(chars(r.value), `入力欄の名前「${r.value}」の文字数`).toBe(r.max);
  expect.soft(r.control, '対照：3倍の長さの値が「収まらない」と出ない（測り方が効いていない）').toBe(true);
  expect.soft(r.fits, `入力欄に名前「${r.value}」が全部見えない`).toBe(true);
  expect.soft(r.pressed.length === 1 && r.pressed[0] !== r.first, `選ばれているスタイル（${r.pressed.join('、')}）が1つで、既定（${r.first}）でない`).toBe(true);
  const now = await look(browser);
  expect.soft([...now.problems, ...net]).toEqual([]);
});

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
