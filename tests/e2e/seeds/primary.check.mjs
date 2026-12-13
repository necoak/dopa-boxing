// シード探しの道具の主ボタンの写し（primary.mjs の PRIMARY）が、画面の本物の主ボタンとずれていないかの確かめ（T-306。持ち主：e2e）。
// 回し方（npm run e2e の入口を通す。ふだんの npm run e2e には拾われない）：
//   npm run e2e -- --config tests/e2e/seeds/seeds.config.mjs --target chromium-390x844
//   シードを選ぶとき：DOPA_SEEDS=13,251 npm run e2e -- --config tests/e2e/seeds/seeds.config.mjs --target chromium-390x844
//
// シードごとに、?seed=N の title から、through.e2e.mjs と同じく待ち時間を0にして（Dopa.ui.timing.setScale(0)）、
// 落ち着いた所で見えている主ボタン（[data-primary]。1個のはず）を押し続け、結果カード result に着くまで進む。
// そのあいだに画面が Dopa.ui.game.act に渡した操作を全部ページの中で記録し、primary.mjs の walk が同じシードで作った
// 操作の並びと1つずつ比べる。違えば、何番目の操作で、どの局面で、画面は何を・写しは何をかけたかを出す。
// 最後のテスト（seeds primary coverage）は、比べたシードの道が PRIMARY の局面を全部通ったかを見る
// （通っていない局面の写しは確かめになっていないので、シードを足す。DOPA_SEEDS で選んだときは回さない）。
// 主ボタンを押すのはページの中の click()（through.e2e.mjs は Playwright の tap）。比べるのは「どのボタンが主ボタンで、何をかけるか」なので、
// 押し方の違いは結果を変えない。速さのため、押して落ち着くまで待つのを1回の evaluate の中でまとめて行う
import { test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { PAGE, guard, waitReady } from '../support.mjs';
import { engine, walk, PRIMARY } from './primary.mjs';
import { readTables } from './tables.mjs';

// 比べるシード：DOPA_SEEDS があればそれ。なければ through.e2e.mjs・flow.e2e.mjs の表のシードの全部（主ボタンだけで通すもの、
// 寄り道のシード〔寄り道の前までではなく、主ボタンだけで最後まで〕、ONE_TAP・SAME_SEED）
const tables = readTables();
const SEEDS = process.env.DOPA_SEEDS
  ? process.env.DOPA_SEEDS.split(',').map((s) => Number(s.trim()))
  : [...new Set([
    ...tables.flowSeeds,
    ...Object.values(tables.primarySeeds).flat(),
    ...tables.detours.map((d) => d.seed),
    tables.oneTap.seed,
    tables.sameSeed,
  ])].sort((a, b) => a - b);

const E = engine();
const CHUNK_MS = 8_000; // 1回の evaluate で歩く時間の上限（evaluate の時間切れ 30 秒より短く）
const MAX_TAPS = 600;

// ページの中で歩く。初回は記録を仕掛ける。主ボタンを押して落ち着くまでを、時間の上限まで繰り返す
const stepInPage = (browser) => browser.evaluate(async ({ chunk, maxTaps }) => {
  const D = globalThis.Dopa;
  const app = document.getElementById('app');
  const w = window;
  if (!w.__seedLog) {
    w.__seedLog = { actions: [], phases: [], taps: 0, trouble: [] };
    const original = D.ui.game.act;
    D.ui.game.act = function act(data, action) {
      w.__seedLog.actions.push(JSON.parse(JSON.stringify(action)));
      w.__seedLog.phases.push(data && data.state ? data.state.phase : null);
      return original.apply(this, arguments);
    };
    D.ui.timing.setScale(0);
  }
  const log = w.__seedLog;
  const sleep = (t) => new Promise((r) => setTimeout(r, t));
  const shown = (n) => {
    const s = getComputedStyle(n);
    const r = n.getBoundingClientRect();
    return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0;
  };
  const until = performance.now() + chunk;
  // 落ち着くまで待つ（through.e2e.mjs の waitInPage と同じ：[data-auto] がなく、#app が 15ms あけて2回続けて同じ）
  const settle = async () => {
    let last = null;
    while (performance.now() < until) {
      const auto = !!app.querySelector('[data-auto]');
      const now = app.outerHTML;
      if (!auto && now === last) return true;
      last = auto ? null : now;
      await sleep(15);
    }
    return false;
  };
  while (performance.now() < until) {
    if (!(await settle())) break;
    const screen = app.getAttribute('data-screen');
    if (screen === 'result' || app.getAttribute('data-screen-unknown') !== null) return { done: true, screen, ending: D.ui.game.current().state.ending || null };
    if (log.taps >= maxTaps) return { done: true, screen, trouble: `${maxTaps} 回押しても結果カードに着かない` };
    const prim = Array.from(app.querySelectorAll('[data-primary]')).filter(shown);
    if (prim.length !== 1) return { done: true, screen, trouble: `${screen}：見えている主ボタンが ${prim.length} 個` };
    const before = app.outerHTML;
    prim[0].click();
    log.taps += 1;
    while (app.outerHTML === before && performance.now() < until) await sleep(5);
    if (app.outerHTML === before) return { done: true, screen, trouble: `${screen} の主ボタンを押しても #app が変わらない` };
  }
  return { done: false };
}, { chunk: CHUNK_MS, maxTaps: MAX_TAPS });

// 並べ替えたキーで文字にする（操作の物のキーの順の違いは比べない）
const canon = (a) => JSON.stringify(a, Object.keys(a).sort());

for (const seed of SEEDS) {
  test(`seeds primary ${seed}`, { timeout: 120_000 }, async ({ app, browser }) => {
    const net = await guard(browser);
    await app.open(`${PAGE}?seed=${seed}`);
    await waitReady(browser);
    let r = { done: false };
    for (let i = 0; i < 20 && !r.done; i += 1) r = await stepInPage(browser);
    const got = await browser.evaluate(() => ({ ...window.__seedLog, problems: window.__dopaProblems || ['記録がない（guard を呼んでいない）'] }));
    const want = walk(E, seed);
    const n = Math.max(got.actions.length, want.actions.length);
    let diff = null;
    for (let i = 0; i < n && !diff; i += 1) {
      const g = got.actions[i];
      const w = want.actions[i];
      if (!g || !w || canon(g) !== canon(w)) diff = `${i + 1} 回目の操作（局面 ${got.phases[i] || '—'}）：画面 ${g ? JSON.stringify(g) : 'なし'}、primary.mjs ${w ? JSON.stringify(w) : 'なし'}`;
    }
    const head = `シード ${seed}（画面の操作 ${got.actions.length} 回・primary.mjs ${want.actions.length} 回）`;
    expect.soft({ done: r.done, screen: r.screen, trouble: r.trouble || null }, `${head}：結果カードまで歩けたか`).toEqual({ done: true, screen: 'result', trouble: null });
    expect.soft(diff, `${head}：primary.mjs の主ボタンの写しが画面とずれた（primary.mjs の PRIMARY を画面に合わせて直し、search.mjs で探し直す）`).toBe(null);
    expect.soft(r.ending, `${head}：引退の形`).toBe(want.ending);
    expect.soft([...got.problems, ...net], `${head}：例外・console.error・外部への通信`).toEqual([]);
  });
}

// 比べたシードの道が、PRIMARY の局面を全部通ったか（node だけで数える）。DOPA_SEEDS で選んだときは回さない
if (!process.env.DOPA_SEEDS) test('seeds primary coverage', async () => {
  const seen = new Set();
  for (const seed of SEEDS) {
    let st = E.create({ seed });
    for (const a of walk(E, seed).actions) {
      seen.add(st.phase);
      st = E.apply(st, a).state;
    }
  }
  const missing = Object.keys(PRIMARY).filter((p) => !seen.has(p));
  expect(missing, `比べたシード（${SEEDS.join(',')}）の道が通らない局面。その局面の主ボタンの写しは確かめになっていない（通るシードを DOPA_SEEDS に足して回す）`).toEqual([]);
});
