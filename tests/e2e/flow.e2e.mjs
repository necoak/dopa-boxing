// 流れのテスト（T-203 から。持ち主：e2e）。画面をまたぐ【動き】の条件を、本物のクリックで確かめる。
// - flow path   ：title から主ボタン（data-primary）を押し続け、通った画面名を記録して、「準備中」の受け皿
//                 （#app[data-screen-unknown]。まだ画面のない局面）に着いたら止まる。道が PATH と同じか
// - flow back   ：mode の「戻る」→ title（状態を捨てる）。もう一度「はじめる」→ mode（新しいゲーム）
// - flow choose ：mode の3つのボタンのどれを選んでも、次の局面（create の画面）へ進み、選んだモードが状態に入る。
//                 create の「戻る」（エンジンの back）→ mode。「準備中」の主ボタン「タイトルへ」→ title
// - flow seed   ：title から始めたときは ?seed=N があればそのシードを使う。同じシードなら同じ状態、違うシードなら
//                 違う状態。?seed= がなければ起動のたびに作る。?screen= で局面の画面を直接開いたときは、見本の
//                 シードを使い ?seed= を見ない（T-204。開くたびに同じ見た目にする）
// - flow create ：選手作成の【動き】（T-204 の完了条件4・5）。「おまかせ」で入力欄にエンジンの名前が入り、押すたびに
//                 変わる。名前が空のまま「決定」してよい（エンジンが名前を付ける）。「決定」→ created。created の
//                 「戻る」→ create で、入れていた名前と選んでいたスタイルが残る。「次へ」→ 次の局面
// 各歩で、主ボタンがちょうど1つ、横スクロールなし、例外・console.error・外部への通信なしも見る。基準画像は撮らない
// （見た目は screens.e2e.mjs が比べる）。?selftest は付けない（自己テストがボタンを押したり進行に操作を渡したりするので、
// 流れと混ざらないようにする。各画面の自己テストは screens.e2e.mjs が回す）。
//
// あとの回で伸ばすところ：画面を足したタスクの検証の回で、PATH に通るはずの画面名を足す（着く所が先へ伸びる）。
// 主ボタンで先へ進めない画面（2回押し・入力が要るなど）が道に入ったら、press の前に、その画面での押し方を足す。
// 「準備中」は T-217 で消える。そのときは止まる所を result にする（T-218 で通しのテストに仕上げる）。
// 局面と状態は Dopa.ui.game（src/ui/game.js の進行）から読む。エンジンの内部は読まない。
import { test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { PAGE, guard, waitReady } from './support.mjs';

// いま通るはずの道（「準備中:局面」は、まだ画面のない局面の受け皿）
const PATH = ['title', 'mode', 'create', 'created', '準備中:weightClass'];
const SEED = 20261209;
const OTHER_SEED = 20261210;
const MAX_STEPS = 400; // 主ボタンを押す回数の上限（止まらないときの歯止め）
const CHANGE_TIMEOUT_MS = 5_000; // 押してから画面が変わるまでの上限

// いまの画面の様子。label は画面名か「準備中:局面」
async function look(browser) {
  return browser.evaluate(() => {
    const root = document.getElementById('app');
    const screen = root.getAttribute('data-screen');
    const unknown = root.getAttribute('data-screen-unknown');
    const game = globalThis.Dopa.ui.game;
    return {
      label: screen !== null ? screen : unknown !== null ? `準備中:${unknown}` : '(なし)',
      pending: screen === null && unknown !== null,
      phase: game.phase(),
      primary: root.querySelectorAll('[data-primary]').length,
      sig: `${screen}|${unknown}|${game.phase()}|${root.innerHTML}`,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth,
      ready: document.documentElement.getAttribute('data-ready'),
      problems: window.__dopaProblems || ['記録がない（guard を呼んでいない）'],
    };
  });
}

// 押したあと、画面（#app の中身・目印・局面）が変わるのを待つ
async function waitChange(browser, before) {
  const until = Date.now() + CHANGE_TIMEOUT_MS;
  while (Date.now() < until) {
    const s = await look(browser);
    if (s.sig !== before.sig) return s;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error(`「${before.label}」で押しても ${CHANGE_TIMEOUT_MS / 1000} 秒のあいだ画面が変わらない`);
}

// 1つだけあるはずのボタンを本物のクリックで押し、画面が変わるのを待つ（locator は1つに決まらないと落ちる）
async function press(browser, selector) {
  const before = await look(browser);
  await browser.locator(selector).click();
  return waitChange(browser, before);
}

// 1つだけあるはずのボタンを本物のクリックで押す。画面の変わり方を待たない（入力欄の値やボタンの印だけが変わるとき）
async function tap(browser, selector) {
  await browser.locator(selector).click();
  return look(browser);
}

// 開いて準備を待つ
async function open(app, browser, query) {
  await app.open(query ? `${PAGE}?${query}` : PAGE);
  await waitReady(browser);
  return look(browser);
}

// どの歩でも守ること（主ボタンがちょうど1つ、横スクロールなし、例外・console.error・外部への通信なし）。問題の一覧を返す
function issuesOf(s, net) {
  const out = [];
  if (s.ready !== '1') out.push(`${s.label}: data-ready=${s.ready}`);
  if (s.primary !== 1) out.push(`${s.label}: 主ボタンが ${s.primary}個`);
  if (s.scrollWidth > s.innerWidth) out.push(`${s.label}: 横スクロール（${s.scrollWidth} > ${s.innerWidth}）`);
  for (const p of [...s.problems, ...net]) out.push(`${s.label}: ${p}`);
  return out;
}

const seedOf = (browser) => browser.evaluate(() => {
  const g = globalThis.Dopa.ui.game.context();
  return g ? g.seed : null;
});
const stateOf = (browser) => browser.evaluate(() => {
  const g = globalThis.Dopa.ui.game.context();
  return g ? JSON.stringify(g.state()) : null;
});

// title から主ボタンを押し続け、「準備中」に着いたら止まる。通った画面名（続けて同じ名前は1つにまとめる）と問題を返す
async function walk(app, browser, net, query) {
  let s = await open(app, browser, query);
  const path = [s.label];
  const issues = [...issuesOf(s, net)];
  for (let i = 0; i < MAX_STEPS && !s.pending; i++) {
    s = await press(browser, '#app [data-primary]');
    if (path[path.length - 1] !== s.label) path.push(s.label);
    issues.push(...issuesOf(s, net));
  }
  return { path, issues: [...new Set(issues)], last: s };
}

test('flow path', async ({ app, browser }) => {
  const net = await guard(browser);
  const { path, issues, last } = await walk(app, browser, net, `seed=${SEED}`);
  expect.soft(issues).toEqual([]);
  expect(path).toEqual(PATH);
  expect(last.pending).toBe(true);
  expect(await seedOf(browser)).toBe(SEED); // 歩いたゲームが ?seed= のシードで作られている
});

test('flow back', async ({ app, browser }) => {
  const net = await guard(browser);
  const issues = [];
  let s = await open(app, browser, `seed=${SEED}`);
  expect(s.label).toBe('title');
  s = await press(browser, '#app [data-primary]'); // はじめる
  issues.push(...issuesOf(s, net));
  expect([s.label, s.phase]).toEqual(['mode', 'mode']);

  // 「戻る」は画面の上の行（.page-head）にあり、押すと title。状態を捨てる（進行の局面がなくなる）
  s = await press(browser, '#app .page-head [data-action="back"]');
  issues.push(...issuesOf(s, net));
  expect([s.label, s.phase]).toEqual(['title', null]);

  // もう一度「はじめる」→ mode（新しいゲーム。?seed= があるので同じシード）
  s = await press(browser, '#app [data-primary]');
  issues.push(...issuesOf(s, net));
  expect([s.label, s.phase]).toEqual(['mode', 'mode']);
  expect(await seedOf(browser)).toBe(SEED);
  expect([...new Set(issues)]).toEqual([]);
});

test('flow choose', async ({ app, browser }) => {
  const net = await guard(browser);
  const issues = [];
  await open(app, browser, `seed=${SEED}`);
  await press(browser, '#app [data-primary]'); // はじめる → mode
  // 押すボタンは画面から読む（モードの名前をテストに書かない。並びと中身は mode の自己テストが view と突き合わせる）
  const keys = await browser.evaluate(() => [...document.querySelectorAll('#app button[data-mode]')].map((b) => b.getAttribute('data-mode')));
  expect(keys.length).toBe(3);

  const chosen = [];
  for (const key of keys) {
    let s = await look(browser);
    expect(s.label).toBe('mode');
    s = await press(browser, `#app button[data-mode="${key}"]`);
    issues.push(...issuesOf(s, net));
    const mode = await browser.evaluate(() => globalThis.Dopa.ui.game.context().state().mode);
    chosen.push([key, s.label, s.phase, mode]);

    // create の「戻る」（エンジンの back）→ mode。同じゲームのまま、局面が mode に戻る
    s = await press(browser, '#app .page-head [data-action="back"]');
    issues.push(...issuesOf(s, net));
    expect([s.label, s.phase]).toEqual(['mode', 'mode']);
  }
  expect(chosen).toEqual(keys.map((k) => [k, 'create', 'create', k]));

  // 主ボタンで「準備中」まで進み、その主ボタン「タイトルへ」→ title（状態を捨てる）
  let s = await press(browser, '#app [data-primary]'); // 主ボタンのモード（いちばん下）
  expect(s.label).toBe('create');
  for (let i = 0; i < MAX_STEPS && !s.pending; i++) s = await press(browser, '#app [data-primary]'); // 決定 → created、次へ → 準備中（PATH と同じ道）
  expect(s.pending).toBe(true);
  s = await press(browser, '#app [data-primary]');
  issues.push(...issuesOf(s, net));
  expect([s.label, s.phase]).toEqual(['title', null]);
  expect([...new Set(issues)]).toEqual([]);
});

test('flow seed', async ({ app, browser }) => {
  const net = await guard(browser);
  const issues = [];

  // title から：?seed=N のシードでゲームが作られ、同じシードなら mode を選んだあとの状態も同じ
  const runFromTitle = async (query) => {
    await open(app, browser, query);
    await press(browser, '#app [data-primary]'); // はじめる → mode
    const seed = await seedOf(browser);
    const s = await press(browser, '#app [data-primary]'); // 主ボタンのモード → create
    issues.push(...issuesOf(s, net));
    return { seed, label: s.label, state: await stateOf(browser) };
  };
  const a = await runFromTitle(`seed=${SEED}`);
  const b = await runFromTitle(`seed=${SEED}`);
  const c = await runFromTitle(`seed=${OTHER_SEED}`);
  expect([a.seed, a.label]).toEqual([SEED, 'create']);
  expect(b.seed).toBe(SEED);
  expect(b.state).toBe(a.state);
  expect(c.seed).toBe(OTHER_SEED);
  expect(c.state === a.state).toBe(false);

  // ?screen= で局面の画面を直接開いたときは、見本のシードを使い ?seed= を見ない（T-204）。
  // ?seed= を付けても付けなくても、違う ?seed= でも、同じシードと同じ状態になる。その見本のシードは ?seed= の値ではない
  for (const screen of ['mode', 'create', 'created']) {
    const direct = [];
    for (const query of [`screen=${screen}`, `screen=${screen}&seed=${SEED}`, `screen=${screen}&seed=${OTHER_SEED}`]) {
      const d = await open(app, browser, query);
      issues.push(...issuesOf(d, net));
      direct.push({ label: d.label, phase: d.phase, seed: await seedOf(browser), state: await stateOf(browser) });
    }
    expect(direct.map((x) => [x.label, x.phase])).toEqual([[screen, screen], [screen, screen], [screen, screen]]);
    expect(Number.isSafeInteger(direct[0].seed)).toBe(true);
    expect(direct[0].seed === SEED || direct[0].seed === OTHER_SEED).toBe(false);
    expect(direct[1]).toEqual(direct[0]);
    expect(direct[2]).toEqual(direct[0]);
  }

  // ?seed= がなければ起動のたびに作る（整数。2回の起動で違う）
  const e = await runFromTitle('');
  const f = await runFromTitle('');
  expect(Number.isSafeInteger(e.seed)).toBe(true);
  expect(Number.isSafeInteger(f.seed)).toBe(true);
  expect(e.seed === f.seed).toBe(false);
  expect([...new Set(issues)]).toEqual([]);
});

test('flow create', async ({ app, browser }) => {
  const net = await guard(browser);
  const issues = [];
  const inputValue = () => browser.evaluate(() => document.getElementById('create-name-input').value);
  const checkedStyles = () => browser.evaluate(() => [...document.querySelectorAll('#app button[data-style]')]
    .filter((b) => b.getAttribute('aria-checked') === 'true').map((b) => b.getAttribute('data-style')));
  const boxer = () => browser.evaluate(() => {
    const b = globalThis.Dopa.ui.game.context().view.boxer;
    return b ? { name: b.name, style: b.style } : null;
  });
  // エンジンが作る名前の 0〜2 番目（押した回数が n。画面は名前の表を持たない）
  const suggested = () => browser.evaluate(() => [0, 1, 2].map((n) => globalThis.Dopa.engine.suggestName(globalThis.Dopa.ui.game.context().state(), n)));

  // title → mode → create（主ボタンのモード）
  await open(app, browser, `seed=${SEED}`);
  await press(browser, '#app [data-primary]');
  let s = await press(browser, '#app [data-primary]');
  issues.push(...issuesOf(s, net));
  expect([s.label, s.phase]).toEqual(['create', 'create']);

  // 入力欄は空で、名前は nameMaxLength 文字まで。スタイルは最初から1つだけ選ばれている
  expect(await inputValue()).toBe('');
  const limits = await browser.evaluate(() => [document.getElementById('create-name-input').maxLength, globalThis.Dopa.config.create.nameMaxLength]);
  expect(limits[0]).toBe(limits[1]);
  const styles = await browser.evaluate(() => [...document.querySelectorAll('#app button[data-style]')].map((b) => b.getAttribute('data-style')));
  expect(styles.length > 1).toBe(true);
  const first = await checkedStyles();
  expect(first.length).toBe(1);

  // 「おまかせ」：押すたびに、エンジンが作る名前（suggestName の 0, 1, 2 番目）が入力欄に入る。続けて押すと別の名前
  const names = [];
  for (let i = 0; i < 3; i++) {
    s = await tap(browser, '#app [data-action="suggest"]');
    issues.push(...issuesOf(s, net));
    expect(s.label).toBe('create'); // 画面は移らない
    names.push(await inputValue());
  }
  expect(names).toEqual(await suggested());
  for (const n of names) expect(n.length > 0 && Array.from(n).length <= limits[1]).toBe(true);
  expect(names[0] === names[1] || names[1] === names[2]).toBe(false);

  // 既定でないスタイルを選ぶ（印が移り、1つだけ）
  const other = styles.find((k) => k !== first[0]);
  s = await press(browser, `#app button[data-style="${other}"]`);
  issues.push(...issuesOf(s, net));
  expect(await checkedStyles()).toEqual([other]);

  // 「決定」→ created。入力欄の名前と選んだスタイルの選手ができる。成長型は伏せてある
  s = await press(browser, '#app [data-primary]');
  issues.push(...issuesOf(s, net));
  expect([s.label, s.phase]).toEqual(['created', 'created']);
  expect(await boxer()).toEqual({ name: names[2], style: other });
  expect(await browser.evaluate(() => globalThis.Dopa.ui.game.context().view.boxer.growthType)).toBe(null);

  // created の「戻る」→ create。入れていた名前と選んでいたスタイルが残っている
  s = await press(browser, '#app .page-head [data-action="back"]');
  issues.push(...issuesOf(s, net));
  expect([s.label, s.phase]).toEqual(['create', 'create']);
  expect(await inputValue()).toBe(names[2]);
  expect(await checkedStyles()).toEqual([other]);

  // もう一度「決定」→ created、「次へ」→ 次の局面（階級選択。画面ができるまでは「準備中」）
  s = await press(browser, '#app [data-primary]');
  issues.push(...issuesOf(s, net));
  expect([s.label, s.phase]).toEqual(['created', 'created']);
  expect(await boxer()).toEqual({ name: names[2], style: other });
  s = await press(browser, '#app [data-primary]');
  issues.push(...issuesOf(s, net));
  expect([s.label, s.phase]).toEqual(['準備中:weightClass', 'weightClass']);

  // 名前が空のまま「決定」してよい：新しいゲームで、入力欄を空のまま押すと、エンジンが名前を付けた選手ができる
  await open(app, browser, `seed=${SEED}`);
  await press(browser, '#app [data-primary]');
  s = await press(browser, '#app [data-primary]');
  expect(s.label).toBe('create');
  expect(await inputValue()).toBe('');
  s = await press(browser, '#app [data-primary]');
  issues.push(...issuesOf(s, net));
  expect([s.label, s.phase]).toEqual(['created', 'created']);
  const auto = await boxer();
  expect(typeof auto.name === 'string' && auto.name.length > 0).toBe(true);
  expect([...new Set(issues)]).toEqual([]);
});
