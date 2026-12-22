// 「前回と同じ設定で」の【動き】（T-309 の完了条件5。T-309 の検証の回で書いた。持ち主：e2e）
// docs/backlog.md M3 の T-309 の完了条件1〜5 と、D-089（URL ごとの保存の先）・D-092・D-093 を確かめる。基準画像は撮らない
// （見た目は screens.e2e.mjs の weight:last・seniors:last・gym:last・title:returning）。
//
// - last round trip：何も付けない URL で、モード・名前・スタイル・階級・先輩・ジムを主ボタンでないものにして chooseGym まで遊ぶ →
//   chooseGym の前には本物の dopaken.v1.last がなく、あとには6つの項目（その時の値）→ 読み直したタイトルに「前回と同じ設定で」
//   （主ボタンは「はじめる」のまま）→ 押すと新しいシードを1回引いて created（モード・名前・スタイルが前回のもの、data.last）→
//   階級・先輩・ジムの画面で前回と同じものにだけ印（data-last と札 data-last-mark）、選んだ・構えた状態でない、主ボタンも変わらない →
//   印のカードを押して選べば進める。進めた chooseGym のあとも書く（同じ6つの項目）
// - last not shown：前回の設定がない・JSON でない・形が違う → ボタンが出ない（例外なし。読むだけでは書き換えない）。
//   ボタンが出たあとで前回の設定が壊れた・操作が rejected → 押すと mode（例外なし）。
//   選べない階級・出なかったジムの種類・消えた先輩には印が付かない。「はじめる」で始めたゲームには印が付かない
// - last seed：?seed= 付きでは、本物の dopaken.v1.last があってもボタンが出ず、遊んでも本物の localStorage が1文字も変わらない
// - last memory pages：?screen=・?preset=・?selftest のページは、本物の dopaken.v1.last を読まず（ボタンの出方は M2 のまま）、遊んでも
//   本物が変わらない。同じページの中では chooseGym のあと toTitle() で戻ったタイトルにボタンが出る（メモリ）。読み直すと消える。
//   見本・既定の状態（gym:last・gym）からかけた chooseGym では書かない
// - last double press：「前回と同じ設定で」を続けて2回押しても beginLast は1回。「選手名鑑」と止めを共有する。
//   見本 title:returning で押すと mode（ページのメモリに前回の設定がない）
// - last legacy easy（M6 の回19 で足した【動き】）：前回の設定のモードが前の接待 easy でも、ボタンが出て、押すと接待（veryEasy）で
//   始まる。読むだけでは書き換えず、chooseGym のあとに書く前回の設定は veryEasy（D-144 (8)・docs/api.md 7節 M6-1）
//
// シードの固定は storage.e2e.mjs と同じ（URL の ?seed= は保存しないので使えない。init script で crypto.getRandomValues の
// 長さ1の Uint32Array にだけ決まった値を入れる）。ここでは引いた回数も数える（「前回と同じ設定で」が新しいシードを引くことを見る）。
// 前回と同じシードで同じ操作をかけるので、2つ目のゲームの候補（階級・先輩・ジム）は1つ目と同じになる（印が付く前提がそろう）。
// 印の正解は、テストの中で view.choices と actions から作る（Dopa.ui.game.lastMarks は使わない）。
import { test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { PAGE, guard, readSelftest, waitReady } from './support.mjs';

const SEED = 13;
const KEY = 'dopaken.v1';
const LAST = 'dopaken.v1.last';
const NAME = 'テスト拳';
const MODE = 'veryEasy'; // 主ボタンは normal。M6（D-144 (8)）：前の接待 easy は選べなくなり、veryEasy を「接待」と呼ぶ
const STYLE = 'boxer'; // 主ボタン（控えの既定）は先頭の fighter
const SETUP = ['mode', 'create', 'created', 'weightClass', 'seniors', 'gym'];
// タイトルのボタン。先頭は「音と振動」の切り替え（T-403。主ボタンではない。ここでは設定を変えないので既定の「あり」。動きは sound.e2e.mjs）
const TITLE_PLAIN = ['音と振動あり', '選手名鑑', '遊び方', 'はじめる'];
const TITLE_LAST = ['音と振動あり', '選手名鑑', '遊び方', '前回と同じ設定で', 'はじめる'];
const MAX_STEPS = 60;
const WAIT_MS = 5_000;

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

// 新しいゲームのシードを決まった値にし、引いた回数を window.__seedDraws に数える（ページを読むたびに0から）
const fixSeed = (browser, seed) => browser.addInitScript((s) => {
  const c = globalThis.crypto;
  const original = c.getRandomValues.bind(c);
  window.__seedDraws = 0;
  c.getRandomValues = (a) => {
    if (a instanceof Uint32Array && a.length === 1) {
      window.__seedDraws += 1;
      a[0] = s;
      return a;
    }
    return original(a);
  };
}, seed);

const realStorage = (browser) => browser.evaluate(() => {
  try {
    const out = {};
    for (let i = 0; i < localStorage.length; i += 1) out[localStorage.key(i)] = localStorage.getItem(localStorage.key(i));
    return out;
  } catch (e) {
    return { error: String(e && e.message) };
  }
});
const setReal = (browser, items) => browser.evaluate((kv) => {
  localStorage.clear();
  for (const [k, v] of Object.entries(kv)) localStorage.setItem(k, v);
  return true;
}, items);
const realLast = async (browser) => {
  const s = await realStorage(browser);
  if (!(LAST in s)) return null;
  try {
    return JSON.parse(s[LAST]);
  } catch (e) {
    return { notJson: s[LAST] };
  }
};

// 画面の目印と、確かめに使う進行の状態。印の正解（want）は view.choices と actions から作る
const look = (browser) => browser.evaluate(() => {
  const app = document.getElementById('app');
  const D = globalThis.Dopa;
  const shown = (n) => {
    const s = getComputedStyle(n);
    const r = n.getBoundingClientRect();
    return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0;
  };
  const keyOf = (n) => (n ? n.getAttribute('data-weight') || n.getAttribute('data-senior') || n.getAttribute('data-gym') || n.getAttribute('data-mode') || n.getAttribute('data-action') : null);
  const cur = D.ui.game && D.ui.game.current();
  const view = cur ? cur.view : null;
  const acts = cur ? cur.actions : [];
  const phase = view ? view.phase : null;
  const prev = cur && cur.last ? cur.last : null;
  // 選べるカード（画面が出すもの）と、印の正解
  let selectable = [];
  let want = [];
  if (view && Array.isArray(view.choices)) {
    if (phase === 'weightClass') selectable = view.choices.filter((c) => acts.some((a) => a.type === 'chooseWeightClass' && a.weightClass === c.key)).map((c) => c.key);
    if (phase === 'seniors') selectable = acts.some((a) => a.type === 'chooseSeniors') ? view.choices.map((c) => c.id) : [];
    if (phase === 'gym') selectable = view.choices.filter((c) => acts.some((a) => a.type === 'chooseGym' && a.gym === c.key)).map((c) => c.key);
    if (prev) {
      if (phase === 'weightClass') want = selectable.filter((k) => k === prev.weightClass);
      if (phase === 'seniors') want = selectable.filter((id) => prev.seniors.indexOf(id) >= 0);
      if (phase === 'gym') want = selectable.filter((k) => k === prev.gym);
    }
  }
  const primaries = Array.from(app.querySelectorAll('[data-primary]')).filter(shown);
  const total = app.querySelector('[data-total]');
  return {
    screen: app.getAttribute('data-screen'),
    unknown: app.getAttribute('data-screen-unknown'),
    html: app.outerHTML,
    primaries: primaries.length,
    primaryKey: primaries.length === 1 ? keyOf(primaries[0]) : null,
    primaryText: primaries.length === 1 ? primaries[0].textContent.trim() : null,
    buttons: app.getAttribute('data-screen') === 'title' ? Array.from(app.querySelectorAll('button')).map((b) => b.textContent.trim()) : null,
    kind: D.ui.storage.kind(),
    seed: cur ? cur.state.seed : null,
    phase: cur ? cur.state.phase : null,
    mode: view ? view.mode : null,
    boxer: cur && cur.state.boxer ? { name: cur.state.boxer.name, style: cur.state.boxer.style, weightClass: cur.state.boxer.weightClass } : null,
    last: prev ? JSON.parse(JSON.stringify(prev)) : null,
    choices: view && Array.isArray(view.choices) ? view.choices.map((c) => c.key || c.id) : [],
    confirm: phase === 'gym' ? view.choices.filter((c) => c.needsConfirm).map((c) => c.key) : [],
    selectable,
    want,
    marked: Array.from(app.querySelectorAll('[data-last]')).map(keyOf),
    // 札（data-last-mark）が入っているカード。印のカードの外にある札は null
    tags: Array.from(app.querySelectorAll('[data-last-mark]')).map((m) => keyOf(m.closest('[data-last]'))),
    tagTexts: Array.from(app.querySelectorAll('[data-last-mark]')).map((m) => m.textContent.trim()),
    tagsShown: Array.from(app.querySelectorAll('[data-last-mark]')).every(shown),
    pressed: Array.from(app.querySelectorAll('[aria-pressed="true"]')).map(keyOf),
    selected: Array.from(app.querySelectorAll('[data-selected]')).map(keyOf),
    armed: Array.from(app.querySelectorAll('[data-armed]')).map(keyOf),
    total: total ? total.textContent.trim() : null,
    seedDraws: window.__seedDraws === undefined ? null : window.__seedDraws,
    problems: window.__dopaProblems || ['記録がない（guard を呼んでいない）'],
  };
});

async function afterTap(browser, beforeHtml) {
  const until = Date.now() + WAIT_MS;
  let now = await look(browser);
  while (now.html === beforeHtml && Date.now() < until) {
    await pause(50);
    now = await look(browser);
  }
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

async function openTitle(app, browser, query, where) {
  await app.open(`${PAGE}${query}`);
  await waitReady(browser);
  const now = await look(browser);
  expect({ screen: now.screen, unknown: now.unknown }, `${where}：開いた直後`).toEqual({ screen: 'title', unknown: null });
  return now;
}

async function reloadTitle(browser, where) {
  await browser.reload();
  await waitReady(browser);
  const now = await look(browser);
  expect({ screen: now.screen, unknown: now.unknown }, `${where}：読み直した直後`).toEqual({ screen: 'title', unknown: null });
  return now;
}

const slow = (browser) => browser.evaluate(() => globalThis.Dopa.ui.timing.setScale(100));

// タイトルのボタンの並びと、主ボタンが「はじめる」のままであること
function expectTitle(now, withLast, where) {
  expect.soft({ buttons: now.buttons, primaries: now.primaries, primary: now.primaryKey }, `${where}：タイトルのボタン`).toEqual({
    buttons: withLast ? TITLE_LAST : TITLE_PLAIN, primaries: 1, primary: 'start',
  });
}

// 主ボタンだけを押し、stopAt が真の所（なければ準備の局面を抜けた所）で止まる。setup の画面ごとに見たものを onSetup に渡す
async function walk(browser, from, where, { stopAt, onSetup } = {}) {
  let now = from;
  const path = [];
  const stop = stopAt || ((n) => n.phase !== null && !SETUP.includes(n.phase));
  while (!stop(now)) {
    if (now.unknown !== null || now.screen === 'result') throw new Error(`${where}：止まる所に着かない（${path.join(' → ')}）`);
    if (path.length >= MAX_STEPS) throw new Error(`${where}：${MAX_STEPS}回押しても着かない（${path.slice(-10).join(' → ')}）`);
    if (onSetup && SETUP.includes(now.phase)) onSetup(now);
    if (now.primaries !== 1) throw new Error(`${where}：${now.screen} で見えている主ボタンが ${now.primaries}個`);
    path.push(now.screen);
    now = await tap(browser, '#app [data-primary]', `${where}：${now.screen} の主ボタン`);
  }
  return { now, path };
}

// 印の確かめ：印のカード・札の置き場所が正解と同じ。選んだ・構えた状態にしていない
function expectMarks(now, where, { pressed = [] } = {}) {
  expect.soft({
    marked: now.marked, tags: now.tags, tagTexts: now.tagTexts, tagsShown: now.tagsShown, pressed: now.pressed, armed: now.armed, selected: now.selected,
  }, `${where}：「前回」の印（${now.screen}）`).toEqual({
    marked: now.want, tags: now.want, tagTexts: now.want.map(() => '前回'), tagsShown: true, pressed, armed: [], selected: [],
  });
}

// 「はじめる」で始めたゲームや data.last のない所では印がない
const noMarks = (where) => (n) => {
  expect.soft({ marked: n.marked, tags: n.tags, last: n.last }, `${where}：${n.screen} に印がない`).toEqual({ marked: [], tags: [], last: null });
};

// 見本の保存した選手（本物のエンジンで作った記録。名鑑・先輩選択の見本と同じ）
const records = (browser, n) => browser.evaluate((k) => JSON.parse(JSON.stringify(globalThis.Dopa.ui.presets.seniorRecords(k))), n);
const serialize = (browser, recs) => browser.evaluate((r) => globalThis.Dopa.save.serialize(r), recs);

// 選手作成：名前を入れ、スタイルを選び、「決定」
async function create(browser, where) {
  await browser.evaluate((name) => {
    const input = document.querySelector('#app input');
    input.value = name;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  }, NAME);
  await tap(browser, `#app [data-style="${STYLE}"]`, `${where}：スタイル`);
  return tap(browser, '#app [data-primary][data-action="decide"]', `${where}：「決定」`);
}

// ジムのカードを押して選ぶ（確認の要るカードは2回押し）
async function chooseGym(browser, now, key, where) {
  let n = await tap(browser, `#app [data-gym="${key}"]`, `${where}：ジム ${key}`);
  if (now.confirm.includes(key)) {
    expect.soft({ screen: n.screen, armed: n.armed }, `${where}：ジム ${key} の1回目（構える）`).toEqual({ screen: 'gym', armed: [key] });
    n = await tap(browser, `#app [data-gym="${key}"]`, `${where}：ジム ${key}（2回目）`);
  }
  return n;
}

// ---- 何も付けない URL で往復 ----
test('last round trip', { timeout: 180_000 }, async ({ app, browser }) => {
  const net = await guard(browser);
  await fixSeed(browser, SEED);
  const where = `シード ${SEED}（何も付けない URL）`;
  const t0 = await openTitle(app, browser, '', where);
  expect.soft({ kind: t0.kind, storage: await realStorage(browser) }, `${where}：開いた直後（本物の保存で、まだ何もない）`).toEqual({ kind: 'local', storage: {} });
  expectTitle(t0, false, `${where}（前回の設定なし）`);
  const recs = await records(browser, 3);
  const saved = await serialize(browser, recs);
  await setReal(browser, { [KEY]: saved });
  expectTitle(await reloadTitle(browser, where), false, `${where}（保存した選手だけ）`);

  // 1つ目のゲーム（「はじめる」）：どれも主ボタンでないものを選ぶ
  let n = await tap(browser, '#app [data-primary][data-action="start"]', `${where}：「はじめる」`);
  expect.soft({ screen: n.screen, seed: n.seed, last: n.last }, `${where}：「はじめる」のあと`).toEqual({ screen: 'mode', seed: SEED, last: null });
  await slow(browser);
  expect.soft(n.primaryKey !== null && n.primaryKey !== MODE, `${where}：モード ${MODE} は主ボタンでない`).toBe(true);
  n = await tap(browser, `#app [data-mode="${MODE}"]`, `${where}：モード ${MODE}`);
  n = await create(browser, where);
  expect.soft({ screen: n.screen, mode: n.mode, boxer: n.boxer && { name: n.boxer.name, style: n.boxer.style } }, `${where}：抽選の結果`).toEqual({ screen: 'created', mode: MODE, boxer: { name: NAME, style: STYLE } });
  n = await tap(browser, '#app [data-primary]', `${where}：created の「次へ」`);
  expect(n.screen, `${where}：階級選択`).toBe('weight');
  noMarks(`${where}（「はじめる」のゲーム）`)(n);
  const weightPrimary = n.primaryKey;
  const weightPick = n.selectable.find((k) => k !== weightPrimary);
  expect(weightPick, `${where}：主ボタンでない階級がある（${n.selectable.join('・')}）`).toBeTruthy();
  n = await tap(browser, `#app [data-weight="${weightPick}"]`, `${where}：階級 ${weightPick}`);
  expect(n.screen, `${where}：先輩選択`).toBe('seniors');
  noMarks(`${where}（「はじめる」のゲーム）`)(n);
  const zeroTotal = n.total;
  expect(n.selectable.length, `${where}：先輩の候補（保存した選手3人）`).toBe(3);
  const seniorPick = [n.selectable[0], n.selectable[2]];
  for (const id of seniorPick) n = await tap(browser, `#app [data-senior="${id}"]`, `${where}：先輩 ${id}`);
  n = await tap(browser, '#app [data-primary]', `${where}：「先輩2人と進む」`);
  expect(n.screen, `${where}：ジム選択`).toBe('gym');
  noMarks(`${where}（「はじめる」のゲーム）`)(n);
  const gymPrimary = n.primaryKey;
  const gymPick = n.selectable.find((k) => k !== gymPrimary);
  expect(gymPick, `${where}：主ボタンでないジムがある（${n.selectable.join('・')}）`).toBeTruthy();
  expect.soft(await realLast(browser), `${where}：chooseGym の前（本物の ${LAST} はまだない）`).toBe(null);
  n = await chooseGym(browser, n, gymPick, where);
  expect.soft(SETUP.includes(n.phase), `${where}：ジムを決めたあと（準備の局面を抜けた。いまは ${n.phase}）`).toBe(false);
  const want = { mode: MODE, name: NAME, style: STYLE, weightClass: weightPick, gym: gymPick, seniors: seniorPick };
  const got = await realLast(browser);
  expect.soft({ keys: got ? Object.keys(got).sort() : null, last: got }, `${where}：chooseGym のあとの本物の ${LAST}（6つの項目）`).toEqual({
    keys: ['gym', 'mode', 'name', 'seniors', 'style', 'weightClass'], last: want,
  });
  const stored = (await realStorage(browser))[LAST];

  // 読み直したタイトルに「前回と同じ設定で」→ created
  const t1 = await reloadTitle(browser, where);
  expectTitle(t1, true, `${where}（前回の設定あり）`);
  expect.soft(t1.seedDraws, `${where}：タイトルではまだシードを引かない`).toBe(0);
  n = await tap(browser, '#app [data-action="last"]', `${where}：「前回と同じ設定で」`);
  expect.soft({
    screen: n.screen, phase: n.phase, seed: n.seed, seedDraws: n.seedDraws, mode: n.mode,
    boxer: n.boxer && { name: n.boxer.name, style: n.boxer.style }, last: n.last,
  }, `${where}：「前回と同じ設定で」のあと（新しいシードを1回引いて、抽選の結果へ）`).toEqual({
    screen: 'created', phase: 'created', seed: SEED, seedDraws: 1, mode: MODE, boxer: { name: NAME, style: STYLE }, last: want,
  });
  await slow(browser);
  n = await tap(browser, '#app [data-primary]', `${where}：created の「次へ」`);
  expect(n.screen, `${where}（前回と同じ設定で）：階級選択`).toBe('weight');
  expect.soft(n.want, `${where}（前回と同じ設定で）：印の正解（前回の階級）`).toEqual([weightPick]);
  expectMarks(n, `${where}（前回と同じ設定で）`);
  expect.soft({ screen: n.screen, primary: n.primaryKey }, `${where}（前回と同じ設定で）：階級選択の主ボタンは変わらない（進んでいない）`).toEqual({ screen: 'weight', primary: weightPrimary });
  n = await tap(browser, `#app [data-weight="${weightPick}"][data-last]`, `${where}（前回と同じ設定で）：印の階級`);
  expect(n.screen, `${where}（前回と同じ設定で）：先輩選択`).toBe('seniors');
  expect.soft(n.want, `${where}（前回と同じ設定で）：印の正解（前回の先輩）`).toEqual(seniorPick);
  expectMarks(n, `${where}（前回と同じ設定で）`);
  expect.soft({ total: n.total, primary: n.primaryText }, `${where}（前回と同じ設定で）：先輩選択の合計（選んでいない）`).toEqual({ total: zeroTotal, primary: '先輩なしで進む' });
  for (const id of seniorPick) n = await tap(browser, `#app [data-senior="${id}"][data-last]`, `${where}（前回と同じ設定で）：印の先輩 ${id}`);
  expect.soft({ pressed: n.pressed, primary: n.primaryText }, `${where}（前回と同じ設定で）：印の先輩を選んだあと`).toEqual({ pressed: seniorPick, primary: '先輩2人と進む' });
  n = await tap(browser, '#app [data-primary]', `${where}（前回と同じ設定で）：「先輩2人と進む」`);
  expect(n.screen, `${where}（前回と同じ設定で）：ジム選択`).toBe('gym');
  expect.soft(n.want, `${where}（前回と同じ設定で）：印の正解（前回のジム）`).toEqual([gymPick]);
  expectMarks(n, `${where}（前回と同じ設定で）`);
  expect.soft(n.primaryKey, `${where}（前回と同じ設定で）：ジム選択の主ボタンは変わらない`).toBe(gymPrimary);
  expect.soft((await realStorage(browser))[LAST], `${where}（前回と同じ設定で）：ジムを決める前（まだ書かない）`).toBe(stored);
  n = await chooseGym(browser, n, gymPick, `${where}（前回と同じ設定で）`);
  expect.soft(SETUP.includes(n.phase), `${where}（前回と同じ設定で）：ジムを決めたあと（いまは ${n.phase}）`).toBe(false);
  expect.soft(await realLast(browser), `${where}（前回と同じ設定で）：chooseGym のあとの本物の ${LAST}`).toEqual(want);
  expect.soft((await realStorage(browser))[KEY], `${where}：本物の ${KEY} は変わらない`).toBe(saved);
  expect.soft([...(await look(browser)).problems, ...net]).toEqual([]);
});

// ---- ボタンが出ない・押しても mode・印が付かない ----
const VALID = { mode: MODE, name: NAME, style: STYLE, weightClass: 'light', gym: 'town', seniors: [] };
const NOT_SHOWN = [
  { name: '前回の設定がない', text: null },
  { name: 'JSON でない', text: '{"mode":"easy",' },
  { name: 'JSON の null', text: 'null' },
  { name: 'JSON の文字列', text: '"easy"' },
  { name: 'JSON の配列', text: JSON.stringify([VALID]) },
  { name: '空のもの', text: '{}' },
  { name: '知らないモード', text: JSON.stringify({ ...VALID, mode: 'hard' }) },
  { name: '名前が空', text: JSON.stringify({ ...VALID, name: '' }) },
  { name: '名前が9文字', text: JSON.stringify({ ...VALID, name: 'ああああああああア' }) },
  { name: '知らないスタイル', text: JSON.stringify({ ...VALID, style: 'zzz' }) },
  { name: '知らない階級', text: JSON.stringify({ ...VALID, weightClass: 'heavy' }) },
  { name: '知らないジム', text: JSON.stringify({ ...VALID, gym: 'zzz' }) },
  { name: '先輩が配列でない', text: JSON.stringify({ ...VALID, seniors: 'x' }) },
  { name: '先輩の id が文字列でない', text: JSON.stringify({ ...VALID, seniors: [7] }) },
  { name: '項目が足りない', text: JSON.stringify({ mode: MODE, name: NAME, style: STYLE }) },
];
test('last not shown', { timeout: 180_000 }, async ({ app, browser }) => {
  const net = await guard(browser);
  await fixSeed(browser, SEED);
  await openTitle(app, browser, '', '下ごしらえ');
  const recs = await records(browser, 3);
  const saved = await serialize(browser, recs);
  for (const c of NOT_SHOWN) {
    const items = c.text === null ? { [KEY]: saved } : { [KEY]: saved, [LAST]: c.text };
    await setReal(browser, items);
    const t = await reloadTitle(browser, c.name);
    expectTitle(t, false, c.name);
    expect.soft(await realStorage(browser), `${c.name}：読むだけでは書き換えない`).toEqual(items);
    expect.soft(t.problems, `${c.name}：例外・console.error`).toEqual([]);
  }
  // 足りない項目のほかは正しい形なら出る（上の形の検査が厳しすぎないことの対照。多い項目は落として読む）
  await setReal(browser, { [KEY]: saved, [LAST]: JSON.stringify({ ...VALID, extra: 1 }) });
  expectTitle(await reloadTitle(browser, '正しい形（余分な項目つき）'), true, '正しい形（余分な項目つき）');

  // ボタンが出たあとで前回の設定が壊れた → 押すと mode（例外なし）
  for (const broken of ['{', JSON.stringify({ ...VALID, mode: 'hard' })]) {
    const where = `押す前に壊れた（${broken}）`;
    await setReal(browser, { [KEY]: saved, [LAST]: JSON.stringify(VALID) });
    expectTitle(await reloadTitle(browser, where), true, where);
    await browser.evaluate(([k, v]) => localStorage.setItem(k, v), [LAST, broken]);
    const n = await tap(browser, '#app [data-action="last"]', `${where}：「前回と同じ設定で」`);
    expect.soft({ screen: n.screen, phase: n.phase, seed: n.seed, last: n.last, problems: n.problems }, `${where}：押したあと`).toEqual({ screen: 'mode', phase: 'mode', seed: SEED, last: null, problems: [] });
  }

  // 操作が rejected → mode（例外なし）。エンジンの apply を包み、createBoxer だけ rejected にする（このページの中だけ）
  {
    const where = '操作が rejected';
    await setReal(browser, { [KEY]: saved, [LAST]: JSON.stringify(VALID) });
    expectTitle(await reloadTitle(browser, where), true, where);
    const wrapped = await browser.evaluate(() => {
      const E = globalThis.Dopa.engine;
      const apply = E.apply;
      E.apply = function (state, action) {
        if (action && action.type === 'createBoxer') return { state, events: [{ type: 'rejected', reason: 'test' }] };
        return apply.apply(this, arguments);
      };
      return globalThis.Dopa.engine.apply !== apply;
    });
    expect(wrapped, `${where}：エンジンの apply を包めた`).toBe(true);
    const n = await tap(browser, '#app [data-action="last"]', `${where}：「前回と同じ設定で」`);
    expect.soft({ screen: n.screen, phase: n.phase, last: n.last, problems: n.problems }, `${where}：押したあと`).toEqual({ screen: 'mode', phase: 'mode', last: null, problems: [] });
  }

  // 選べない階級・出なかったジムの種類・消えた先輩には印が付かない（いる先輩には付く）
  {
    const where = '選べない・出ない・消えた';
    const prev = { ...VALID, weightClass: 'fly', gym: 'spirit', seniors: [recs[1].id, 'gone-senior'] };
    await setReal(browser, { [KEY]: saved, [LAST]: JSON.stringify(prev) });
    expectTitle(await reloadTitle(browser, where), true, where);
    let n = await tap(browser, '#app [data-action="last"]', `${where}：「前回と同じ設定で」`);
    expect.soft({ screen: n.screen, last: n.last }, `${where}：押したあと`).toEqual({ screen: 'created', last: prev });
    await slow(browser);
    const seen = {};
    await walk(browser, n, where, {
      onSetup: (s) => {
        if (s.phase === 'weightClass' || s.phase === 'seniors' || s.phase === 'gym') {
          seen[s.phase] = true;
          expectMarks(s, where);
        }
        if (s.phase === 'weightClass') expect.soft({ fly: s.choices.includes('fly'), want: s.want }, `${where}：フライ級は選べない（候補 ${s.choices.join('・')}）`).toEqual({ fly: false, want: [] });
        if (s.phase === 'seniors') expect.soft({ choices: s.choices.includes('gone-senior'), want: s.want }, `${where}：消えた先輩は候補にいない`).toEqual({ choices: false, want: [recs[1].id] });
        if (s.phase === 'gym') expect.soft({ spirit: s.choices.includes('spirit'), want: s.want }, `${where}：根性ジムは候補に出ていない（候補 ${s.choices.join('・')}）`).toEqual({ spirit: false, want: [] });
      },
    });
    expect.soft(seen, `${where}：3つの画面を通った`).toEqual({ weightClass: true, seniors: true, gym: true });
  }

  // 「はじめる」で始めたゲームには印が付かない（前回の設定があっても）
  {
    const where = '「はじめる」のゲーム';
    await setReal(browser, { [KEY]: saved, [LAST]: JSON.stringify({ ...VALID, seniors: [recs[0].id] }) });
    expectTitle(await reloadTitle(browser, where), true, where);
    const m = await tap(browser, '#app [data-primary][data-action="start"]', `${where}：「はじめる」`);
    await slow(browser);
    const seen = [];
    await walk(browser, m, where, { onSetup: (s) => { seen.push(s.phase); noMarks(where)(s); } });
    expect.soft(seen, `${where}：通った局面`).toEqual(SETUP);
  }
  expect.soft([...(await look(browser)).problems, ...net]).toEqual([]);
});

// ---- 前の接待 easy が残った前回の設定（M6 の【動き】。回19 で足した） ----
// D-144 (8)・docs/api.md 7節 M6-1：モードは通常と接待（キー veryEasy）の2つ。前の接待 easy は config.legacyModes にあり、
// 読み替え先は veryEasy。「前回と同じ設定で」に easy が残っていても、ボタンは出て、押すと接待で始まる（ほかの5つの項目は前回のまま）。
// タイトルで読むだけでは本物を書き換えず、chooseGym のあとに書く前回の設定は接待（veryEasy）になる
test('last legacy easy', { timeout: 180_000 }, async ({ app, browser }) => {
  const net = await guard(browser);
  await fixSeed(browser, SEED);
  await openTitle(app, browser, '', '下ごしらえ');
  const recs = await records(browser, 3);
  const saved = await serialize(browser, recs);
  const where = '前回の設定のモードが easy（前の接待）';
  const prev = { ...VALID, mode: 'easy', seniors: [recs[1].id] };
  const items = { [KEY]: saved, [LAST]: JSON.stringify(prev) };
  await setReal(browser, items);
  // 前提：easy は選べるモードになく、前のモードの表で veryEasy に読み替える。veryEasy の名前は「接待」
  const modes = await browser.evaluate(() => {
    const C = globalThis.Dopa.config;
    return { keys: C.modes.map((m) => m.key), legacy: C.legacyModes.map((m) => ({ key: m.key, replacedBy: m.replacedBy })), label: (C.modes.find((m) => m.key === 'veryEasy') || {}).label };
  });
  expect.soft(modes, `${where}：前提（モード2つと前のモードの表）`).toEqual({ keys: ['normal', 'veryEasy'], legacy: [{ key: 'easy', replacedBy: 'veryEasy' }], label: '接待' });
  const t = await reloadTitle(browser, where);
  expectTitle(t, true, where);
  expect.soft(await realStorage(browser), `${where}：タイトルで読むだけでは書き換えない`).toEqual(items);
  let n = await tap(browser, '#app [data-action="last"]', `${where}：「前回と同じ設定で」`);
  const want = { ...prev, mode: 'veryEasy' };
  expect.soft({
    screen: n.screen, phase: n.phase, seedDraws: n.seedDraws, mode: n.mode, boxer: n.boxer && { name: n.boxer.name, style: n.boxer.style }, last: n.last, problems: n.problems,
  }, `${where}：押したあと（接待で抽選の結果へ）`).toEqual({
    screen: 'created', phase: 'created', seedDraws: 1, mode: 'veryEasy', boxer: { name: NAME, style: STYLE }, last: want, problems: [],
  });
  await slow(browser);
  // 前回と同じ階級・先輩・ジムを選んで進めると、書く前回の設定は接待
  n = await tap(browser, '#app [data-primary]', `${where}：created の「次へ」`);
  expect(n.screen, `${where}：階級選択`).toBe('weight');
  expectMarks(n, where);
  const weight = n.want[0] || n.primaryKey;
  n = await tap(browser, `#app [data-weight="${weight}"]`, `${where}：階級 ${weight}`);
  expect(n.screen, `${where}：先輩選択`).toBe('seniors');
  expect.soft(n.want, `${where}：印の正解（前回の先輩）`).toEqual([recs[1].id]);
  expectMarks(n, where);
  for (const id of n.want) n = await tap(browser, `#app [data-senior="${id}"][data-last]`, `${where}：印の先輩 ${id}`);
  n = await tap(browser, '#app [data-primary]', `${where}：先輩を決める`);
  expect(n.screen, `${where}：ジム選択`).toBe('gym');
  expectMarks(n, where);
  const gym = n.want[0] || n.primaryKey;
  n = await chooseGym(browser, n, gym, where);
  expect.soft({ left: !SETUP.includes(n.phase), mode: n.mode }, `${where}：ジムを決めたあと（接待のまま）`).toEqual({ left: true, mode: 'veryEasy' });
  const got = await realLast(browser);
  expect.soft(got && got.mode, `${where}：chooseGym のあとの本物の ${LAST} のモード`).toBe('veryEasy');
  expect.soft([...(await look(browser)).problems, ...net]).toEqual([]);
});

// ---- ?seed= ----
test('last seed', { timeout: 180_000 }, async ({ app, browser }) => {
  const net = await guard(browser);
  await openTitle(app, browser, '', '下ごしらえ');
  const recs = await records(browser, 3);
  await setReal(browser, { [KEY]: await serialize(browser, recs), [LAST]: JSON.stringify({ ...VALID, seniors: [recs[0].id] }) });
  const before = await realStorage(browser);
  expectTitle(await reloadTitle(browser, '何も付けない URL'), true, '何も付けない URL（対照）');
  const where = `?seed=${SEED}`;
  const t = await openTitle(app, browser, `?seed=${SEED}`, where);
  expect.soft({ kind: t.kind, readLast: await browser.evaluate(() => globalThis.Dopa.ui.storage.readLast()) }, `${where}：保存の先（本物を読まない）`).toEqual({ kind: 'seed', readLast: null });
  expectTitle(t, false, where);
  const m = await tap(browser, '#app [data-primary][data-action="start"]', `${where}：「はじめる」`);
  await slow(browser);
  const seen = [];
  const { now } = await walk(browser, m, where, { onSetup: (s) => { seen.push(s.phase); noMarks(where)(s); } });
  expect.soft({ seen, seed: now.seed }, `${where}：準備の局面を通った`).toEqual({ seen: SETUP, seed: SEED });
  expect.soft(await realStorage(browser), `${where}：chooseGym のあとの本物の localStorage（1文字も変わらない）`).toEqual(before);
  // toTitle で戻ったタイトルにも出ない
  await browser.evaluate(() => globalThis.Dopa.ui.game.toTitle());
  const t2 = await look(browser);
  expect.soft(t2.screen, `${where}：toTitle のあと`).toBe('title');
  expectTitle(t2, false, `${where}（toTitle のあと）`);
  expect.soft(await realStorage(browser), `${where}：本物の localStorage（変わらない）`).toEqual(before);
  expect.soft([...(await look(browser)).problems, ...net]).toEqual([]);
});

// ---- ?screen=・?preset=・?selftest のページ ----
const MEMORY_TITLES = [
  { q: '?screen=title', last: false },
  { q: '?screen=title&preset=returning', last: true }, // 見本（見た目だけ）
  { q: '?preset=some', last: false },
  { q: '?selftest', last: false, selftest: true },
  { q: '?screen=title&selftest', last: false, selftest: true },
  { q: '?screen=zzz', last: false, unknown: 'zzz' },
];
test('last memory pages', { timeout: 240_000 }, async ({ app, browser }) => {
  const net = await guard(browser);
  await fixSeed(browser, SEED);
  await openTitle(app, browser, '', '下ごしらえ');
  const recs = await records(browser, 3);
  const real = { [KEY]: await serialize(browser, recs), [LAST]: JSON.stringify({ ...VALID, name: '本物の前回', seniors: [recs[0].id] }) };
  await setReal(browser, real);
  for (const p of MEMORY_TITLES) {
    await app.open(`${PAGE}${p.q}`);
    if (p.selftest) {
      const st = await readSelftest(browser);
      expect.soft(st.failed, `${p.q}：自己テスト`).toEqual([]);
    } else await waitReady(browser);
    const n = await look(browser);
    expect.soft({ screen: n.screen, unknown: n.unknown, kind: n.kind }, `${p.q}：開いた直後`).toEqual({ screen: 'title', unknown: p.unknown || null, kind: 'memory' });
    if (!p.selftest) expectTitle(n, p.last, p.q);
    expect.soft(await realStorage(browser), `${p.q}：本物の localStorage（変わらない）`).toEqual(real);
  }

  // メモリの中の流れ：?screen=title で chooseGym まで → toTitle() のタイトルにボタン → 押すと created。本物は変わらない。読み直すと消える
  const where = `?screen=title（シード ${SEED}）`;
  await openTitle(app, browser, '?screen=title', where);
  const m = await tap(browser, '#app [data-primary][data-action="start"]', `${where}：「はじめる」`);
  await slow(browser);
  const { now } = await walk(browser, m, where);
  const made = await browser.evaluate(() => globalThis.Dopa.ui.storage.readLast());
  expect.soft({ kind: now.kind, made: made && { mode: made.mode, style: made.style, seniors: made.seniors }, name: made && made.name === now.boxer.name }, `${where}：chooseGym のあとのメモリの前回の設定`).toEqual({
    kind: 'memory', made: { mode: 'normal', style: 'fighter', seniors: [] }, name: true,
  });
  expect.soft(await realStorage(browser), `${where}：本物の localStorage（変わらない）`).toEqual(real);
  await browser.evaluate(() => globalThis.Dopa.ui.game.toTitle());
  const t = await look(browser);
  expect.soft(t.screen, `${where}：toTitle のあと`).toBe('title');
  expectTitle(t, true, `${where}（toTitle のあと。メモリの前回の設定）`);
  const c = await tap(browser, '#app [data-action="last"]', `${where}：「前回と同じ設定で」`);
  expect.soft({ screen: c.screen, last: c.last, name: c.boxer && c.boxer.name }, `${where}：「前回と同じ設定で」のあと（メモリの前回の設定）`).toEqual({ screen: 'created', last: made, name: made && made.name });
  expect.soft(await realStorage(browser), `${where}：本物の localStorage（変わらない）`).toEqual(real);
  expectTitle(await reloadTitle(browser, where), false, `${where}（読み直したあと。メモリは消える）`);

  // 見本・既定の状態からかけた chooseGym では書かない（メモリにも）
  for (const g of [{ q: '?screen=gym', sel: '#app [data-primary]' }, { q: '?screen=gym&preset=last', sel: '#app [data-gym][data-last]' }]) {
    await app.open(`${PAGE}${g.q}`);
    await waitReady(browser);
    await slow(browser);
    const before = await look(browser);
    expect.soft({ screen: before.screen, kind: before.kind, armed: before.armed }, `${g.q}：開いた直後`).toEqual({ screen: 'gym', kind: 'memory', armed: [] });
    const key = await browser.evaluate((s) => document.querySelector(s) && document.querySelector(s).getAttribute('data-gym'), g.sel);
    expect(key, `${g.q}：押すジムのカード（${g.sel}）がある`).toBeTruthy();
    const after = await chooseGym(browser, before, key, g.q);
    expect.soft({ left: !SETUP.includes(after.phase), readLast: await browser.evaluate(() => globalThis.Dopa.ui.storage.readLast()) }, `${g.q}：ジム ${key} を決めたあと（書かない）`).toEqual({ left: true, readLast: null });
    expect.soft(await realStorage(browser), `${g.q}：本物の localStorage（変わらない）`).toEqual(real);
  }
  expect.soft([...(await look(browser)).problems, ...net]).toEqual([]);
});

// ---- 二重押し・見本 title:returning ----
// ページの中で、game の関数が呼ばれた回数を数えながら、selectors のボタンを順に（間に描き直しを待たずに）click する
const clicks = (browser, selectors, fns) => browser.evaluate(({ selectors, fns }) => {
  const g = globalThis.Dopa.ui.game;
  const calls = {};
  const orig = {};
  for (const fn of fns) {
    calls[fn] = 0;
    orig[fn] = g[fn];
    g[fn] = function (...args) {
      calls[fn] += 1;
      return orig[fn].apply(this, args);
    };
  }
  const found = selectors.map((s) => document.querySelector(s));
  try {
    for (const b of found) if (b) b.click();
  } finally {
    for (const fn of fns) g[fn] = orig[fn];
  }
  return { found: found.every(Boolean), calls };
}, { selectors, fns });

test('last double press', { timeout: 180_000 }, async ({ app, browser }) => {
  const net = await guard(browser);
  await fixSeed(browser, SEED);
  await openTitle(app, browser, '', '下ごしらえ');
  await setReal(browser, { [LAST]: JSON.stringify(VALID) });
  const LAST_BTN = '#app [data-action="last"]';
  const BOOK_BTN = '#app [data-action="book"]';
  const CASES = [
    { name: '「前回と同じ設定で」を2回', sel: [LAST_BTN, LAST_BTN], calls: { beginLast: 1, openOutside: 0, begin: 0 }, to: 'created' },
    { name: '「前回と同じ設定で」→「選手名鑑」', sel: [LAST_BTN, BOOK_BTN], calls: { beginLast: 1, openOutside: 0, begin: 0 }, to: 'created' },
    { name: '「選手名鑑」→「前回と同じ設定で」', sel: [BOOK_BTN, LAST_BTN], calls: { beginLast: 0, openOutside: 1, begin: 0 }, to: 'book' },
  ];
  for (const c of CASES) {
    await reloadTitle(browser, c.name);
    const r = await clicks(browser, c.sel, ['beginLast', 'openOutside', 'begin']);
    await pause(300);
    const n = await look(browser);
    expect.soft({ ...r, screen: n.screen, seedDraws: n.seedDraws }, `何も付けない URL：${c.name}`).toEqual({ found: true, calls: c.calls, screen: c.to, seedDraws: c.to === 'created' ? 1 : 0 });
  }

  // 見本 title:returning：押すと mode（このページのメモリに前回の設定がない。D-092・D-093）。2回押しても1回
  const q = '?screen=title&preset=returning';
  let t = await openTitle(app, browser, q, q);
  expectTitle(t, true, q);
  const n = await tap(browser, LAST_BTN, `${q}：「前回と同じ設定で」`);
  expect.soft({ screen: n.screen, phase: n.phase, last: n.last, problems: n.problems }, `${q}：押したあと`).toEqual({ screen: 'mode', phase: 'mode', last: null, problems: [] });
  t = await openTitle(app, browser, q, q);
  const r = await clicks(browser, [LAST_BTN, LAST_BTN], ['beginLast', 'begin']);
  await pause(300);
  const n2 = await look(browser);
  expect.soft({ ...r, screen: n2.screen }, `${q}：「前回と同じ設定で」を2回`).toEqual({ found: true, calls: { beginLast: 1, begin: 0 }, screen: 'mode' }); // beginLast の中の begin は数えない（game.js の中の関数）
  expect.soft(await realStorage(browser), `${q}：本物の localStorage（変わらない）`).toEqual({ [LAST]: JSON.stringify(VALID) });
  expect.soft([...(await look(browser)).problems, ...net]).toEqual([]);
});
