// ?sim の画面の【動き】（T-305 の完了条件1・2・3・4・7。T-305 の検証の回で書いた。持ち主：e2e）
// 基準画像は撮らない（見た目は screens.e2e.mjs が sim・sim:done を撮る）。重い計算を全部回さない（D-085 (7) の人数は回さず、小さい人数で確かめる）。
//
// - sim run small：?sim で開くと sim の画面（回す前）。Dopa.ui.sim.run(N)（dev-ui が作った小さい人数の入口。主ボタンと同じ道）で回すと、
//   すぐ「回している」形（.sm[data-sim-state="running"]、主ボタンはちょうど1つで押せない形、人数のボタンも押せない）になり、
//   進み具合（data-sim-progress の data-sim-done）が 0 から N×3 まで増える一方で進み、回し終えると表が3つ（mode・weight・gym）出る。
//   表の値（data-value）は、同じページで e2e が Dopa.sim.many({ n: N, seed0: 1, mode, policy: 'mixed' }) を1回で呼び、
//   Dopa.sim.stats で作った期待値と同じ（Dopa.ui.sim.tables は期待値に使わない。docs/api.md 9節「?sim の画面」の回し方と表）。
//   N は小分け（Dopa.ui.sim.CHUNK 人ずつ）が3回に分かれる数にし、小分けの呼び方（seed0 をずらす）でも1回で呼んだのと同じ行になることも見る。
//   回しているあいだに run をもう一度呼んでも、2本目は始まらない（many の呼び出しの数が増えない）。
//   この間ずっと、本物の localStorage を取り出しも読み書きもしない（ページの読み込みの前から数える）
// - sim preset done：見本 sim:done の表の値も、同じ人数（Dopa.ui.sim.PRESET_COUNT）で e2e が作った期待値と同じ
// - sim buttons：?screen=sim で、人数のボタン（1000）を押すと押された形が移り、「回す」を押すと回し始める（押せない形、進み具合が進む、
//   many を CHUNK 人ずつ seed0 をずらして 'mixed' で呼ぶ）。全部は回さず、途中で別の画面（howto）を開いて画面を離れると止まる
//   （many の呼び出しが増えなくなり、run の Promise は null で終わる）
// - sim no entry：タイトル（何も付けない URL と ?screen=title）に sim への入口がない（ボタンの data-action と文字、リンク）。
//   sim の画面にはゲームやタイトルへ進むボタン・リンクがない（ボタンは人数の3つと「回す」だけ）。?screen= があれば ?sim より ?screen= に従う
import { test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { PAGE, guard, settle, waitReady } from './support.mjs';

const SMALL = 45; // 小さい人数（モードごと）。CHUNK（20）で 20・20・5 の3回に分かれる
// モードの数（M6 の D-142 (1)・D-144 (8)：通常と接待〔normal・veryEasy〕の2つ。前は easy を入れて3つ）。回す人数の合計はモードの数×人数
const MODE_COUNT = 2;
const STEPS = ['mode', 'weight', 'gym'];

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

// ページの読み込みの前に、本物の localStorage に触ったことを数える（取り出し〔window.localStorage〕と Storage の読み書き）
const spyStorage = (browser) => browser.addInitScript(() => {
  const w = window;
  w.__dopaStorage = [];
  w.__dopaStorageGetter = false; // window.localStorage の取り出しを数えられたか（ブラウザによって置き場が違う）
  const note = (what) => w.__dopaStorage.push(what);
  for (const target of [w, Object.getPrototypeOf(w), Window.prototype]) {
    const d = Object.getOwnPropertyDescriptor(target, 'localStorage');
    if (d && d.get && d.configurable) {
      const get = d.get;
      Object.defineProperty(target, 'localStorage', { ...d, get() { note('localStorage を取り出した'); return get.call(this); } });
      w.__dopaStorageGetter = true;
      break;
    }
  }
  for (const name of ['getItem', 'setItem', 'removeItem', 'clear', 'key']) {
    const f = Storage.prototype[name];
    Storage.prototype[name] = function () {
      note(`Storage.${name}`);
      return f.apply(this, arguments);
    };
  }
});
const storageTouches = (browser) => browser.evaluate(() => ({ getterSpy: window.__dopaStorageGetter === true, touches: window.__dopaStorage || ['記録がない（spyStorage を呼んでいない）'] }));

// Dopa.sim.many の呼び出しを記録する（引数の n・seed0・mode・policy）
const spyMany = (browser) => browser.evaluate(() => {
  const S = globalThis.Dopa.sim;
  const w = window;
  w.__dopaMany = [];
  const many = S.many;
  S.many = function (o) {
    w.__dopaMany.push({ n: o.n, seed0: o.seed0, mode: o.mode, policy: o.policy, keys: Object.keys(o).sort().join(',') });
    return many.apply(this, arguments);
  };
  return true;
});
const manyCalls = (browser) => browser.evaluate(() => window.__dopaMany);

// 画面の状態と目印
const look = (browser) => browser.evaluate(() => {
  const app = document.getElementById('app');
  const shown = (n) => {
    const s = getComputedStyle(n);
    const r = n.getBoundingClientRect();
    return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0;
  };
  const sm = app.querySelector('.sm');
  const prog = app.querySelector('[data-sim-progress]');
  const primaries = Array.from(app.querySelectorAll('[data-primary]')).filter(shown);
  return {
    screen: app.getAttribute('data-screen'),
    unknown: app.getAttribute('data-screen-unknown'),
    state: sm ? sm.getAttribute('data-sim-state') : null,
    done: prog ? Number(prog.getAttribute('data-sim-done')) : null,
    total: prog ? Number(prog.getAttribute('data-sim-total')) : null,
    primaries: primaries.length,
    primary: primaries[0] ? { action: primaries[0].getAttribute('data-action'), disabled: primaries[0].disabled, text: primaries[0].textContent.trim() } : null,
    counts: Array.from(app.querySelectorAll('[data-sim-count]')).map((b) => ({ n: Number(b.getAttribute('data-sim-count')), pressed: b.getAttribute('aria-pressed'), disabled: b.disabled })),
    tables: Array.from(app.querySelectorAll('[data-sim-table]')).map((t) => t.getAttribute('data-sim-table')),
    hscroll: document.documentElement.scrollWidth > innerWidth,
    problems: window.__dopaProblems || ['記録がない（guard を呼んでいない）'],
  };
});

// 同じページで、e2e の側で期待値を作る（docs/api.md 9節「?sim の画面」）。Dopa.ui.sim は使わない。
// 3モード（config.modes の順）それぞれ Dopa.sim.many({ n, seed0: 1, mode, policy: 'mixed' }) を1回で呼び、
// モード別は Dopa.sim.stats(そのモードの行)、階級別・ジム別はふつうのモードの行を row.weightClass・row.gym で分けて組ごとに stats（0人の組は出さない。並びは config の順）。
// 値は data-value と同じ形（String）にする
const expected = (browser, n) => browser.evaluate((count) => {
  const D = globalThis.Dopa;
  const C = D.config;
  const cols = ['n', 'titleRate', 'domesticRate', 'pacificRate', 'worldRate', 'spinMedian'];
  const rowOf = (key, st) => ({ key, cells: Object.fromEntries(cols.map((c) => [c, String(st[c])])) });
  const by = {};
  for (const m of C.modes) by[m.key] = D.sim.many({ n: count, seed0: 1, mode: m.key, policy: 'mixed' });
  const statsOf = Object.fromEntries(C.modes.map((m) => [m.key, D.sim.stats(by[m.key])]));
  const group = (rows, order, keyOf) => order
    .map((def) => ({ key: def.key, list: rows.filter((r) => keyOf(r) === def.key) }))
    .filter((g) => g.list.length)
    .map((g) => rowOf(g.key, D.sim.stats(g.list)));
  const normal = by.normal;
  return {
    sizes: Object.fromEntries(C.modes.map((m) => [m.key, by[m.key].length])),
    mode: C.modes.map((m) => rowOf(m.key, statsOf[m.key])),
    weight: group(normal, C.weightClasses, (r) => r.weightClass),
    gym: group(normal, C.gyms, (r) => r.gym),
    endings: C.career.endings.map((e) => ({ key: e.key, cells: Object.fromEntries(C.modes.map((m) => [m.key, String(statsOf[m.key].endingRates[e.key])])) })),
    weightKeys: C.weightClasses.length,
    gymKeys: C.gyms.length,
  };
}, n);

// 画面の表の値（data-value）を読む
const shownTables = (browser) => browser.evaluate((parts) => {
  const app = document.getElementById('app');
  const out = {};
  for (const part of parts) {
    const sec = app.querySelector(`[data-sim-table="${part}"]`);
    out[part] = sec ? Array.from(sec.querySelectorAll('[data-sim-row]')).map((r) => ({
      key: r.getAttribute('data-sim-row'),
      cells: Object.fromEntries(Array.from(r.querySelectorAll('[data-sim-cell]')).map((c) => [c.getAttribute('data-sim-cell'), c.getAttribute('data-value')])),
    })) : null;
  }
  const box = app.querySelector('[data-sim-table="mode"] [data-sim-endings]');
  out.endings = box ? Array.from(box.querySelectorAll('[data-sim-ending]')).map((r) => ({
    key: r.getAttribute('data-sim-ending'),
    cells: Object.fromEntries(Array.from(r.querySelectorAll('[data-sim-cell]')).map((c) => [c.getAttribute('data-sim-cell'), c.getAttribute('data-value')])),
  })) : null;
  return out;
}, STEPS);

async function compareTables(browser, n, where) {
  const want = await expected(browser, n);
  const got = await shownTables(browser);
  // M6（D-144 (8)）：モードは通常と接待（normal・veryEasy）の2つ。前の接待 easy は回さない
  expect.soft(want.sizes, `${where}：期待値の行の数`).toEqual({ normal: n, veryEasy: n });
  for (const part of [...STEPS, 'endings']) expect.soft(got[part], `${where}：表 ${part} の値（e2e が Dopa.sim.many・stats で作った期待値）`).toEqual(want[part]);
  return want;
}

test('sim run small', { timeout: 120_000 }, async ({ app, browser }) => {
  const net = await guard(browser);
  await spyStorage(browser);
  await app.open(`${PAGE}?sim`);
  await waitReady(browser);
  const before = await look(browser);
  expect.soft({ screen: before.screen, unknown: before.unknown, state: before.state, tables: before.tables, primaries: before.primaries, primary: before.primary, params: await browser.evaluate(() => globalThis.Dopa.ui.params.sim) }, '?sim で開いた画面（回す前）').toEqual({
    screen: 'sim', unknown: null, state: 'idle', tables: [], primaries: 1, primary: { action: 'run', disabled: false, text: '回す' }, params: true,
  });
  const chunk = await browser.evaluate(() => globalThis.Dopa.ui.sim.CHUNK);
  expect.soft(Math.ceil(SMALL / chunk), `小さい人数 ${SMALL} が小分け（${chunk} 人ずつ）で3回に分かれる`).toBe(3);
  await spyMany(browser);

  // 回す。始めた直後（同じ手番）の形と、進み具合が変わるたびの形をページの中で記録し、終わるのを待つ
  const r = await browser.evaluate(async (n) => {
    const D = globalThis.Dopa;
    const app = document.getElementById('app');
    const shown = (x) => {
      const s = getComputedStyle(x);
      const b = x.getBoundingClientRect();
      return s.display !== 'none' && s.visibility !== 'hidden' && b.width > 0 && b.height > 0;
    };
    const snap = () => {
      const prog = app.querySelector('[data-sim-progress]');
      const ps = Array.from(app.querySelectorAll('[data-primary]')).filter(shown);
      return {
        state: app.querySelector('.sm').getAttribute('data-sim-state'),
        done: Number(prog.getAttribute('data-sim-done')),
        total: Number(prog.getAttribute('data-sim-total')),
        primaries: ps.length,
        disabled: ps.length === 1 ? ps[0].disabled : null,
        countsDisabled: Array.from(app.querySelectorAll('[data-sim-count]')).every((b) => b.disabled),
        tables: app.querySelectorAll('[data-sim-table]').length,
      };
    };
    const seen = [];
    const obs = new MutationObserver(() => seen.push(snap()));
    obs.observe(app.querySelector('[data-sim-progress]'), { attributes: true, attributeFilter: ['data-sim-done'] });
    const p = D.ui.sim.run(n);
    const first = snap();
    const callsAtStart = window.__dopaMany.length;
    // 回している途中で、もう一度 run を呼ぶ（2本目は始まらない）
    await new Promise((res) => setTimeout(res, 0));
    const again = D.ui.sim.run(n);
    const sameRun = again === p;
    const rows = await p;
    await again;
    obs.disconnect();
    const last = snap();
    return { first, callsAtStart, sameRun, seen, last, sizes: rows ? Object.fromEntries(Object.entries(rows).map(([k, v]) => [k, v.length])) : null };
  }, SMALL);
  const total = SMALL * MODE_COUNT;
  expect.soft(r.first, '回し始めた直後（回している形。主ボタンはちょうど1つで押せない、人数のボタンも押せない、表はない）').toEqual({
    state: 'running', done: 0, total, primaries: 1, disabled: true, countsDisabled: true, tables: 0,
  });
  expect.soft(r.callsAtStart, '回し始めた直後（同じ手番）の many の呼び出し（小分けにして手を離す）').toBe(0);
  const running = r.seen.filter((s) => s.state === 'running');
  expect.soft(running.filter((s) => s.done > 0 && s.done < total).length >= 2, `回しているあいだに進み具合が途中の値を何回か出す（${running.map((s) => s.done).join('→')}）`).toBe(true);
  expect.soft(running.every((s) => s.primaries === 1 && s.disabled === true && s.countsDisabled && s.tables === 0 && s.total === total), '回しているあいだ、主ボタンはちょうど1つで押せない形、表はない').toBe(true);
  const dones = r.seen.map((s) => s.done);
  expect.soft(dones.every((d, i) => i === 0 || d >= dones[i - 1]) && dones.every((d) => d >= 0 && d <= total), `進み具合が増える一方（${dones.join('→')}）`).toBe(true);
  expect.soft(r.last, '回し終えたあと（表が3つ、主ボタンは「回す」に戻って押せる）').toEqual({
    state: 'done', done: total, total, primaries: 1, disabled: false, countsDisabled: false, tables: 3,
  });
  expect.soft({ sameRun: r.sameRun, sizes: r.sizes }, '途中でもう一度 run を呼んでも同じ回し（2本目は始まらない）').toEqual({ sameRun: true, sizes: { normal: SMALL, veryEasy: SMALL } }); // M6：モード2つ
  const calls = await manyCalls(browser);
  const modes = await browser.evaluate(() => globalThis.Dopa.config.modes.map((m) => m.key));
  const wantCalls = [];
  for (const mode of modes) for (let done = 0; done < SMALL; done += chunk) wantCalls.push({ n: Math.min(chunk, SMALL - done), seed0: 1 + done, mode, policy: 'mixed', keys: 'mode,n,policy,seed0' });
  expect.soft(calls, 'many の呼び方（config.modes の順、CHUNK 人ずつ seed0 をずらす、policy は mixed、ほかの options は省く）').toEqual(wantCalls);
  const after = await look(browser);
  expect.soft({ tables: after.tables, hscroll: after.hscroll }, '回し終えた表').toEqual({ tables: STEPS, hscroll: false });
  await compareTables(browser, SMALL, `?sim で ${SMALL} 人ずつ回した表`);
  expect.soft(await storageTouches(browser), '?sim のページで本物の localStorage に触ったこと（読み込みから回し終えるまで）').toEqual({ getterSpy: true, touches: [] });
  expect.soft([...(await look(browser)).problems, ...net]).toEqual([]);
});

test('sim preset done', { timeout: 120_000 }, async ({ app, browser }) => {
  const net = await guard(browser);
  await app.open(`${PAGE}?screen=sim&preset=done`);
  await waitReady(browser);
  const n = await browser.evaluate(() => globalThis.Dopa.ui.sim.PRESET_COUNT);
  const s = await look(browser);
  expect.soft({ screen: s.screen, state: s.state, done: s.done, total: s.total, tables: s.tables, primaries: s.primaries, primary: s.primary }, '見本 sim:done').toEqual({
    screen: 'sim', state: 'done', done: n * MODE_COUNT, total: n * MODE_COUNT, tables: STEPS, primaries: 1, primary: { action: 'run', disabled: false, text: '回す' },
  });
  const want = await compareTables(browser, n, `見本 sim:done（${n} 人ずつ）`);
  // 見本の人数で、階級別・ジム別の組がどれも1人以上（dev-ui の報告。0人の組を出さない決まりの確かめにはならないので、数だけ見る）
  const got = await shownTables(browser);
  expect.soft({ weight: got.weight.length, gym: got.gym.length }, '見本 sim:done の階級別・ジム別の行の数').toEqual({ weight: want.weightKeys, gym: want.gymKeys });
  expect.soft([...(await look(browser)).problems, ...net]).toEqual([]);
});

test('sim buttons', { timeout: 120_000 }, async ({ app, browser }) => {
  const net = await guard(browser);
  await app.open(`${PAGE}?screen=sim`);
  await waitReady(browser);
  const s0 = await look(browser);
  expect.soft(s0.counts, '人数のボタン（既定 5000 が押された形）').toEqual([
    { n: 1000, pressed: 'false', disabled: false }, { n: 5000, pressed: 'true', disabled: false }, { n: 20000, pressed: 'false', disabled: false },
  ]);
  await browser.locator('#app [data-sim-count="1000"]').tap();
  await pause(100);
  const s1 = await look(browser);
  expect.soft({ counts: s1.counts.map((c) => c.pressed), state: s1.state, current: await browser.evaluate(() => globalThis.Dopa.ui.sim.current().count) }, '「1,000人」を押したあと（押された形が移る。回さない）').toEqual({
    counts: ['true', 'false', 'false'], state: 'idle', current: 1000,
  });
  await spyMany(browser);
  await browser.locator('#app [data-primary][data-action="run"]').tap();
  // 進み具合が進むのを待つ（全部は回さない）
  let s2 = await look(browser);
  const until = Date.now() + 10_000;
  while (s2.done < 60 && Date.now() < until) {
    await pause(20);
    s2 = await look(browser);
  }
  expect.soft({ state: s2.state, total: s2.total, primaries: s2.primaries, action: s2.primary && s2.primary.action, disabled: s2.primary && s2.primary.disabled, counts: s2.counts.map((c) => c.disabled), tables: s2.tables }, '「回す」を押したあと（回している形）').toEqual({
    state: 'running', total: 1000 * MODE_COUNT, primaries: 1, action: 'run', disabled: true, counts: [true, true, true], tables: [],
  });
  expect.soft(s2.primary && s2.primary.text !== '回す', `回しているあいだの主ボタンの文字（「${s2.primary && s2.primary.text}」）が「回す」でない`).toBe(true);
  expect.soft(s2.done >= 60 && s2.done < 1000 * MODE_COUNT, `進み具合が進む（${s2.done} / ${s2.total}）`).toBe(true);
  // 押せない形の主ボタンを押しても、2本目は始まらない（ページの中の click。Playwright の tap は押せないボタンを待ってしまう）。
  // 画面を離れる（別の画面 howto を開く）。そのあと many の呼び出しが増えず、run の Promise が null で終わる
  const left = await browser.evaluate(async () => {
    const D = globalThis.Dopa;
    const p = D.ui.sim.run();
    document.querySelector('#app [data-primary][data-action="run"]').click();
    const callsBefore = window.__dopaMany.length;
    D.ui.open('howto');
    const res = await p;
    const callsAtEnd = window.__dopaMany.length;
    await new Promise((r) => setTimeout(r, 300));
    return { result: res === null ? null : '行が返った（止まっていない）', callsBefore, callsAtEnd, callsLater: window.__dopaMany.length, screen: document.getElementById('app').getAttribute('data-screen') };
  });
  expect.soft(left.screen, '画面を離れたあとの画面').toBe('howto');
  expect.soft(left.result, '画面を離れたときの run の Promise（止まって null）').toBe(null);
  expect.soft({ atEnd: left.callsAtEnd, later: left.callsLater }, `画面を離れたあと many が呼ばれない（離れる前 ${left.callsBefore} 回）`).toEqual({ atEnd: left.callsBefore, later: left.callsBefore });
  const calls = await manyCalls(browser);
  expect.soft(calls.length < (1000 * MODE_COUNT) / 20, `全部（${1000 * MODE_COUNT}人 = ${(1000 * MODE_COUNT) / 20}回）は回していない（${calls.length} 回）`).toBe(true);
  expect.soft(calls.every((c, i) => c.n === 20 && c.seed0 === 1 + 20 * i && c.mode === 'normal' && c.policy === 'mixed'), '「回す」の道の many の呼び方（ふつうのモードから、20人ずつ seed0 をずらす、mixed）').toBe(true);
  expect.soft([...(await look(browser)).problems, ...net]).toEqual([]);
});

test('sim no entry', async ({ app, browser }) => {
  const net = await guard(browser);
  const titleOf = () => browser.evaluate(() => {
    const app = document.getElementById('app');
    return {
      screen: app.getAttribute('data-screen'),
      buttons: Array.from(app.querySelectorAll('button')).map((b) => ({ text: b.textContent.trim(), action: b.getAttribute('data-action') })),
      links: Array.from(document.querySelectorAll('a[href]')).map((a) => a.getAttribute('href')),
      simMarks: app.querySelectorAll('[data-sim-count], [data-sim-progress], [data-sim-table]').length,
    };
  });
  for (const q of ['', '?screen=title', '?screen=title&preset=returning']) {
    await app.open(`${PAGE}${q}`);
    await waitReady(browser);
    const t = await titleOf();
    expect.soft(t.screen, `${q || '何も付けない URL'}：開いた画面`).toBe('title');
    const bad = t.buttons.filter((b) => /sim|run/i.test(b.action || '') || /バランス|検証|回す/.test(b.text));
    expect.soft({ bad, links: t.links, simMarks: t.simMarks }, `${q || '何も付けない URL'}：タイトルに sim への入口がない`).toEqual({ bad: [], links: [], simMarks: 0 });
  }
  // sim の画面のボタンは人数の3つと「回す」だけ（ゲームやタイトルへ進む道がない）
  for (const q of ['?sim', '?screen=sim', '?screen=sim&preset=done']) {
    await app.open(`${PAGE}${q}`);
    await waitReady(browser);
    const t = await titleOf();
    expect.soft({ screen: t.screen, buttons: t.buttons.map((b) => b.action || 'count'), links: t.links }, `${q}：sim の画面のボタンとリンク`).toEqual({ screen: 'sim', buttons: ['count', 'count', 'count', 'run'], links: [] });
    const counts = await browser.evaluate(() => Array.from(document.querySelectorAll('#app button:not([data-action])')).every((b) => b.hasAttribute('data-sim-count')));
    expect.soft(counts, `${q}：data-action のないボタンは人数のボタンだけ`).toBe(true);
  }
  // ?screen= があれば ?sim より ?screen= に従う（docs/api.md 9節「URL の引数」）
  await app.open(`${PAGE}?sim&screen=howto`);
  await waitReady(browser);
  expect.soft(await browser.evaluate(() => ({ screen: document.getElementById('app').getAttribute('data-screen'), sim: globalThis.Dopa.ui.params.sim })), '?sim&screen=howto').toEqual({ screen: 'howto', sim: true });
  expect.soft([...(await look(browser)).problems, ...net]).toEqual([]);
});

// 見本 sim:done の表の並び（基準画像に写らない、箱を動かした先の階級別・ジム別の表も見る）。
// 表の数の文字（data-sim-cell と data-nowrap）が1行のまま、カードからはみ出さず、同じ段の隣どうしで文字が重ならない。一覧は横に動かない。
// 最初の1画面に見出し・人数のボタン・モード別の表の頭が見える。証拠の画像を attempt の screenshots/ に撮る（基準画像ではない）
test('sim done layout', { timeout: 120_000 }, async ({ app, browser }) => {
  const net = await guard(browser);
  await app.open(`${PAGE}?screen=sim&preset=done`);
  await waitReady(browser);
  const vp = await browser.evaluate(() => `${innerWidth}x${innerHeight}`);
  const first = await browser.evaluate(() => {
    const app = document.getElementById('app');
    const list = app.querySelector('[data-sim-list]').getBoundingClientRect();
    const inView = (sel, box) => {
      const n = app.querySelector(sel);
      if (!n) return `${sel} がない`;
      const r = n.getBoundingClientRect();
      const b = box || { top: 0, bottom: innerHeight };
      return r.top >= b.top - 0.5 && r.bottom <= b.bottom + 0.5 ? true : `${sel} が見えない（${Math.round(r.top)}〜${Math.round(r.bottom)}）`;
    };
    return {
      heading: inView('.parts-header, h1'),
      counts: inView('.sm-counts'),
      modeHead: inView('[data-sim-table="mode"] .sm-head', list),
      modeCols: inView('[data-sim-table="mode"] [data-sim-cols]', list),
      primary: inView('[data-primary]'),
    };
  });
  expect.soft(first, `${vp}：最初の1画面に見えるもの`).toEqual({ heading: true, counts: true, modeHead: true, modeCols: true, primary: true });
  for (const part of STEPS) {
    const r = await browser.evaluate((p) => {
      const app = document.getElementById('app');
      const list = app.querySelector('[data-sim-list]');
      const sec = app.querySelector(`[data-sim-table="${p}"]`);
      list.scrollTop = sec.offsetTop - list.offsetTop;
      const card = sec.getBoundingClientRect();
      const textRect = (n) => {
        const range = document.createRange();
        range.selectNodeContents(n);
        return { box: range.getBoundingClientRect(), lines: new Set(Array.from(range.getClientRects()).map((x) => Math.round(x.top))).size };
      };
      const bad = [];
      for (const n of sec.querySelectorAll('[data-sim-cell], [data-nowrap]')) {
        const t = textRect(n);
        const what = `${n.closest('[data-sim-row], [data-sim-ending]') ? (n.closest('[data-sim-row], [data-sim-ending]').getAttribute('data-sim-row') || n.closest('[data-sim-ending]').getAttribute('data-sim-ending')) : 'head'}:${n.getAttribute('data-sim-cell') || n.textContent.trim()}`;
        if (t.lines !== 1) bad.push(`${what} が ${t.lines} 行に折れた`);
        if (t.box.left < card.left - 0.5 || t.box.right > card.right + 0.5) bad.push(`${what} がカードからはみ出した`);
      }
      for (const row of sec.querySelectorAll('.sm-cells, .sm-end-row')) {
        const cells = Array.from(row.children).map((c) => ({ c, r: textRect(c).box }));
        for (let i = 1; i < cells.length; i += 1) if (cells[i - 1].r.right > cells[i].r.left + 0.5) bad.push(`${cells[i - 1].c.textContent.trim()} と ${cells[i].c.textContent.trim()} が重なった`);
      }
      return { bad, rows: sec.querySelectorAll('[data-sim-row]').length, listH: list.scrollWidth > list.clientWidth, pageH: document.documentElement.scrollWidth > innerWidth };
    }, part);
    expect.soft(r, `${vp}：表 ${part} の並び`).toEqual({ bad: [], rows: r.rows, listH: false, pageH: false });
    expect.soft(r.rows > 0, `${vp}：表 ${part} に行がある`).toBe(true);
    await settle(browser);
    await app.screenshot(`sim-done-${part}-${vp}`);
  }
  expect.soft([...(await look(browser)).problems, ...net]).toEqual([]);
});
