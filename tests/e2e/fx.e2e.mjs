// 演出の【動き】のテスト（M4 の F9。T-401 から。持ち主：e2e）
// ふだんの撮影（screens.e2e.mjs）は動きを減らす設定（e2e.config.mjs の reducedMotion: 'reduce'）のまま。ここでは
// browser.emulateMedia({ reducedMotion: 'no-preference' }) で演出が動く設定にして、進行が描いた画面の演出を確かめる。
// 基準画像は撮らない（演出の途中の見た目は、draft.fx の見本の基準画像を screens.e2e.mjs が見る）。
//
// T-401 リールの止まり方とドパゾーン（場面 reels・zone。docs/api.md 9節「演出（M4）」、docs/backlog.md M4 の F1〜F9 と
// T-401 の完了条件1〜4、D-106）：
// (1) fx practice timing：Dopa.ui.timing.wait('reels')・wait('zone') が、動きを減らす設定で減らさない設定より小さい（D-106 (1) で 0）。
//     table() の値と同じ
// (1) fx practice reels：特大以上の役がありゾーンに入らない期のスピン。.pr に data-fx="reels" が立ち、止まったリール（data-tier）の数が
//     0 から 7 まで1本ずつ増え、止まる順は config.abilityKeys。止まった瞬間のリールの data-stop は config.reel の境目
//     （bigTierFrom・hugeTierFrom・superFrom）で分けた plain・big・huge・super で、特大以上は段が終わるまで残る。次に止まるのが
//     特大以上なら data-tease。回っているリールの能力の差の欄は data-fx-pending。終わると data-fx が外れ、演出の目印が残らず、
//     #app が演出なし（同じ期を setScale(0) で描いたもの）と同じ。演出の長さは wait('reels') ほど。待ち時間 practice はそのあとに数える
// (1) fx practice zone：ゾーンに入る期（zoneEnter）のスピン。段は zone → reels の順。zone のあいだはリールが1本も止まらず、
//     「ドパゾーン」の札（data-fx-banner="zone"）が出る。終わった #app は演出なしと同じ。長さは wait('zone') + wait('reels') ほど
// (2) fx practice tap：演出の途中（段 reels・段 zone）で主ボタン「スピン」を押すと、すぐ次（試合のある期は fight）へ進み、
//     view.boxer.term は1つだけ進む（二重に進まない）。続けて2回 click しても1回だけ。「伸び×」を押すと演出を終えた見た目にして、
//     タップなしで進むのをやめる（data-auto が外れる）
// (3) fx practice off：動きを減らす設定と setScale(0) では data-fx が一度も立たず、止まったリールは最初から7本とも止まっている。
//     動きを減らす設定・setScale(0)・演出を見終えたあとの #app は同じ
// (4) fx presets：?screen= の見本は動かない。draft.fx の見本（FX_PRESETS）は data-fx が段の名前のまま立ち、待っても変わらない
//     （data-fx-live・data-auto がない）。ほかの見本（targets.json の全部）には data-fx が立たない
// いまの流れのテスト（flow.e2e.mjs の flow practice spin・flow fight one tap など）は変えずに通す
import { test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { PAGE, guard, loadTargets, waitReady } from './support.mjs';

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const WALK_TAPS = 120; // 狙った期を探して主ボタンを押す回数の上限
const LATE_MS = 1_500; // 演出の長さ・待ち時間の遅れの許し（タイマーの遅れ。テンポは device-check）

// draft.fx の見本と、その段（docs/api.md 9節「演出（M4）」の表）。演出のタスクごとに足す
const FX_PRESETS = {
  'practice-spinning': 'reels',
  'practice-big-stop': 'reels',
  'practice-zone-in': 'zone',
};

const motion = (browser) => browser.emulateMedia({ reducedMotion: 'no-preference' });
const setScale = (browser, k) => browser.evaluate((n) => globalThis.Dopa.ui.timing.setScale(n), k);

async function open(app, browser, query) {
  await app.open(`${PAGE}?${query}`);
  await waitReady(browser);
}

// 期の探し方（ページの中で、エンジンの apply でスピンの結果を先に読む。Dopa.engine は純粋な関数なので状態は変わらない）
// huge：ゾーンに入らず、特大以上（config.reel.hugeTierFrom 以上）の役が2本目以降にあり、大より下の役もある期
// zone：ゾーンに入る期（zoneEnter）
// 主ボタンだけを押して、狙った期のスピンの前（practice の ready）まで進む。待ち時間0（setScale(0)）で、自動で進む所は待つ
const walkTo = (browser, want, max) => browser.evaluate(async ({ want, max }) => {
  const D = globalThis.Dopa;
  const tiers = D.config.reel.tiers.map((t) => t.key);
  const at = (k) => tiers.indexOf(k);
  const reelsOf = (evs) => evs.filter((e) => e.type === 'reelStopped');
  const PRED = {
    huge: (evs) => {
      if (evs.some((e) => e.type === 'zoneEnter')) return false;
      const r = reelsOf(evs);
      const order = D.config.abilityKeys;
      const idx = (e) => order.indexOf(e.ability);
      const huge = r.filter((e) => at(e.tier) >= at(D.config.reel.hugeTierFrom));
      return r.length === order.length && huge.length > 0 && huge.every((e) => idx(e) > 0) && r.some((e) => at(e.tier) < at(D.config.reel.bigTierFrom));
    },
    zone: (evs) => evs.some((e) => e.type === 'zoneEnter') && reelsOf(evs).length === D.config.abilityKeys.length,
  };
  D.ui.timing.setScale(0);
  const app = document.getElementById('app');
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let last = '';
  let still = 0;
  let taps = 0;
  const passed = [];
  for (let i = 0; i < max * 40; i++) {
    await sleep(15);
    const html = app.innerHTML;
    if (html !== last) {
      last = html;
      still = 0;
      continue;
    }
    if (++still < 3) continue;
    const screen = app.getAttribute('data-screen');
    const cur = D.ui.game.current();
    const pr = screen === 'practice' ? app.querySelector('.pr[data-step]') : null;
    if (pr && pr.getAttribute('data-step') === 'ready') {
      const spin = cur.actions.find((a) => a.type === 'spin');
      if (spin && PRED[want](D.engine.apply(cur.state, spin).events)) {
        return { ok: true, taps, term: cur.view.boxer.term, passed };
      }
    }
    if (app.querySelector('[data-auto]')) continue; // 自動で進む所は待つ
    if (taps >= max) break;
    const b = app.querySelector('[data-primary]');
    if (!b) return { ok: false, why: `主ボタンがない（${screen}）`, taps, passed };
    if (passed[passed.length - 1] !== screen) passed.push(screen);
    b.click();
    taps++;
  }
  return { ok: false, why: `主ボタンを ${taps} 回押しても狙った期（${want}）に着かない`, taps, passed };
}, { want, max });

// 演出の移り変わりを、ページの中で時刻つきで全部記録し始める（演出の段は数百ミリ秒で変わるので、外から読むと見落とす）。
// #app が変わるたびに1件（同じ中身が続いたら1件）。html は practice の止まったリールで、演出の目印がないときだけ持つ
const record = (browser) => browser.evaluate(() => {
  const D = globalThis.Dopa;
  const app = document.getElementById('app');
  const log = [];
  const t0 = performance.now();
  const note = () => {
    const screen = app.getAttribute('data-screen');
    const cur = D.ui.game.current();
    const pr = screen === 'practice' ? app.querySelector('.pr[data-step]') : null;
    const s = {
      screen,
      step: pr ? pr.getAttribute('data-step') : null,
      term: cur && cur.view && cur.view.boxer ? cur.view.boxer.term : null,
      fx: pr ? pr.getAttribute('data-fx') : null,
      anyFx: app.querySelectorAll('[data-fx]').length,
      live: !!(pr && pr.hasAttribute('data-fx-live')),
      auto: !!app.querySelector('[data-auto]'),
      style: !!(pr && pr.hasAttribute('style')),
      stopped: Array.from(app.querySelectorAll('[data-reels] .pr-reel[data-tier]')).map((n) => n.getAttribute('data-ability')),
      spin: app.querySelectorAll('[data-reels] [data-spin]').length,
      stops: Array.from(app.querySelectorAll('[data-reels] [data-stop]')).map((n) => `${n.getAttribute('data-ability')}:${n.getAttribute('data-stop')}`),
      tease: Array.from(app.querySelectorAll('[data-reels] [data-tease]')).map((n) => n.getAttribute('data-ability')),
      pending: Array.from(app.querySelectorAll('[data-abilities] [data-fx-pending]')).map((n) => n.getAttribute('data-ability')),
      banner: Array.from(app.querySelectorAll('[data-fx-banner]')).map((n) => `${n.getAttribute('data-fx-banner')}:${n.textContent}`),
      zoneIn: !!app.querySelector('.pr-reels-zone-in'),
    };
    const key = JSON.stringify(s);
    const lastOne = log[log.length - 1];
    if (lastOne && lastOne.key === key) return;
    const quiet = s.step === 'stopped' && !s.anyFx && !s.live && !s.spin && !s.stops.length && !s.tease.length && !s.pending.length && !s.banner.length;
    log.push({ ...s, key, at: Math.round(performance.now() - t0), html: quiet ? app.outerHTML : null });
  };
  note();
  new MutationObserver(note).observe(app, { attributes: true, childList: true, subtree: true, characterData: true });
  window.__dopaFx = log;
  return true;
});
const readLog = (browser) => browser.evaluate(() => (window.__dopaFx || []).map((x) => { const { key, ...rest } = x; return rest; }));
async function waitLog(browser, test, timeoutMs) {
  const until = Date.now() + timeoutMs;
  let log = await readLog(browser);
  while (!test(log) && Date.now() < until) {
    await pause(50);
    log = await readLog(browser);
  }
  return log;
}

// いまの画面の状態（スピンの前）と、そのスピンの結果を先に読む
const peek = (browser) => browser.evaluate(() => {
  const D = globalThis.Dopa;
  const cur = D.ui.game.current();
  const spin = cur.actions.find((a) => a.type === 'spin');
  const evs = spin ? D.engine.apply(cur.state, spin).events : [];
  const tiers = D.config.reel.tiers.map((t) => t.key);
  const at = (k) => tiers.indexOf(k);
  const r = D.config.reel;
  // 止まり方の分け方は、テストの側で config の境目から書く（画面の stopKind を写さない）
  const kind = (tier) => (at(tier) >= at(r.superFrom) ? 'super' : at(tier) >= at(r.hugeTierFrom) ? 'huge' : at(tier) >= at(r.bigTierFrom) ? 'big' : 'plain');
  const reels = {};
  for (const e of evs) if (e.type === 'reelStopped') reels[e.ability] = { tier: e.tier, kind: kind(e.tier) };
  return {
    screen: document.getElementById('app').getAttribute('data-screen'),
    term: cur.view.boxer.term,
    order: D.config.abilityKeys.slice(),
    reels,
    zone: evs.some((e) => e.type === 'zoneEnter'),
    fight: evs.some((e) => e.type === 'fightStarted'),
    wait: { reels: D.ui.timing.wait('reels'), zone: D.ui.timing.wait('zone'), practice: D.ui.timing.wait('practice') },
    reduced: D.ui.timing.reduced(),
    zoneWord: (D.config.growthExtras.filter((x) => x.key === 'zone')[0] || {}).label,
  };
});

const problems = (browser) => browser.evaluate(() => window.__dopaProblems || ['記録がない（guard を呼んでいない）']);

// 演出の記録を、F9 (1) と T-401 の完了条件1・2 に照らす。where は見出し、p は peek（スピンの前に読んだもの）
function checkReels(log, p, where) {
  const spun = log.filter((x) => x.screen === 'practice' && x.step === 'stopped' && x.term === p.term + 1);
  expect.soft(spun.length > 0, `${where}：止まったリールが出ていない`).toBe(true);
  if (!spun.length) return null;
  const first = spun[0];
  const fxRows = spun.filter((x) => x.fx);
  const stages = [];
  for (const x of fxRows) if (stages[stages.length - 1] !== x.fx) stages.push(x.fx);
  // 段の順：zone のある期は zone → reels、ない期は reels だけ
  expect.soft(stages, `${where}：段の順`).toEqual(p.zone ? ['zone', 'reels'] : ['reels']);
  // 描いた最初から演出の途中（止まり終えた見た目が一瞬も先に出ない）
  expect.soft({ fx: first.fx, stopped: first.stopped.length, spin: first.spin, live: first.live, auto: first.auto }, `${where}：止まったリールを描いた最初`).toEqual({
    fx: p.zone ? 'zone' : 'reels', stopped: 0, spin: p.order.length, live: true, auto: true,
  });
  // zone の段：1本も止まらず、ゾーンの札が出ている
  for (const x of fxRows.filter((r) => r.fx === 'zone')) {
    expect.soft({ stopped: x.stopped.length, spin: x.spin, banner: x.banner, zoneIn: x.zoneIn, pending: x.pending.length }, `${where}：段 zone の途中（${x.at}ms）`).toEqual({
      stopped: 0, spin: p.order.length, banner: [`zone:${p.zoneWord}`], zoneIn: true, pending: p.order.length,
    });
  }
  // reels の段：止まった数が 0 から 7 まで1本ずつ増え、順は config.abilityKeys
  const reelRows = fxRows.filter((r) => r.fx === 'reels');
  const counts = [];
  for (const x of reelRows) if (counts[counts.length - 1] !== x.stopped.length) counts.push(x.stopped.length);
  expect.soft(counts, `${where}：段 reels の止まったリールの数の移り変わり`).toEqual(p.order.map((_, i) => i).concat(p.order.length));
  const bad = [];
  for (const x of reelRows) {
    const n = x.stopped.length;
    const want = p.order.slice(0, n);
    if (x.stopped.slice().sort().join() !== want.slice().sort().join()) bad.push(`${x.at}ms：止まったのが ${x.stopped.join(',')}（${want.join(',')} のはず）`);
    if (x.spin !== p.order.length - n) bad.push(`${x.at}ms：回っているリールが ${x.spin} 本（${p.order.length - n} 本のはず）`);
    // 止まり方：最後に止まった1本と、先に止まった特大以上
    const wantStops = want.filter((k, i) => i === n - 1 || p.reels[k].kind === 'huge' || p.reels[k].kind === 'super').map((k) => `${k}:${p.reels[k].kind}`);
    if (x.stops.slice().sort().join() !== wantStops.slice().sort().join()) bad.push(`${x.at}ms：止まり方が ${x.stops.join(',') || 'なし'}（${wantStops.join(',') || 'なし'} のはず）`);
    // 予告：次に止まるリールが特大以上のときだけ
    const next = p.order[n];
    const wantTease = next && (p.reels[next].kind === 'huge' || p.reels[next].kind === 'super') ? [next] : [];
    if (x.tease.join() !== wantTease.join()) bad.push(`${x.at}ms：予告が ${x.tease.join(',') || 'なし'}（${wantTease.join(',') || 'なし'} のはず）`);
    // 回っているリールの能力の差の欄は伏せる
    if (x.pending.slice().sort().join() !== p.order.slice(n).sort().join()) bad.push(`${x.at}ms：差の欄を伏せた能力が ${x.pending.join(',') || 'なし'}（${p.order.slice(n).join(',') || 'なし'} のはず）`);
    if (x.banner.length) bad.push(`${x.at}ms：段 reels にゾーンの札 ${x.banner.join(',')}`);
  }
  expect.soft(bad, `${where}：段 reels の途中の目印`).toEqual([]);
  // 終わり：data-fx が外れ、演出の目印が残らない
  const endIdx = spun.findIndex((x, i) => i > 0 && !x.fx && spun[i - 1].fx);
  const end = endIdx >= 0 ? spun[endIdx] : null;
  expect.soft(!!end, `${where}：data-fx が外れない`).toBe(true);
  if (!end) return null;
  expect.soft({ fx: end.fx, anyFx: end.anyFx, live: end.live, style: end.style, auto: end.auto, stopped: end.stopped.length, spin: end.spin, stops: end.stops, tease: end.tease, pending: end.pending, banner: end.banner, zoneIn: end.zoneIn }, `${where}：演出が終わった直後`).toEqual({
    fx: null, anyFx: 0, live: false, style: false, auto: true, stopped: p.order.length, spin: 0, stops: [], tease: [], pending: [], banner: [], zoneIn: false,
  });
  // 演出の長さ（zone + reels）ほどで終わる
  const fxMs = end.at - first.at;
  const wantMs = (p.zone ? p.wait.zone : 0) + p.wait.reels;
  expect.soft(fxMs >= wantMs - 50 && fxMs <= wantMs + LATE_MS, `${where}：演出の長さ ${fxMs}ms（${wantMs}ms から +${LATE_MS}ms 以内のはず）`).toBe(true);
  // 終わったあと、止まったリールの画面のまま待ち時間 practice を数えてから進む（演出が終わってから数える）
  const left = log.find((x) => x.at > end.at && !(x.screen === 'practice' && x.step === 'stopped' && x.term === p.term + 1));
  if (left) {
    const stay = left.at - end.at;
    expect.soft(stay >= p.wait.practice - 50 && stay <= p.wait.practice + LATE_MS, `${where}：演出が終わってから進むまで ${stay}ms（待ち時間 practice ${p.wait.practice}ms から +${LATE_MS}ms 以内のはず）`).toBe(true);
    expect.soft({ screen: left.screen, term: left.term }, `${where}：進んだ先`).toEqual({ screen: p.fight ? 'fight' : left.screen, term: p.term + 1 });
  }
  return { end, left };
}

// F9 (1)：演出の場面の長さ。動きを減らす設定（e2e の環境）のほうが小さい（D-106 (1) で 0）。table() の値と同じ
test('fx practice timing', async ({ app, browser }) => {
  const net = await guard(browser);
  const read = () => browser.evaluate(() => {
    const t = globalThis.Dopa.ui.timing;
    return { reduced: t.reduced(), reels: t.wait('reels'), zone: t.wait('zone'), table: { reels: t.table().reels, zone: t.table().zone } };
  });
  await open(app, browser, 'screen=practice');
  const reduce = await read();
  await motion(browser);
  await open(app, browser, 'screen=practice');
  const full = await read();
  expect.soft({ reduce: reduce.reduced, full: full.reduced }, '動きを減らす設定か').toEqual({ reduce: true, full: false });
  for (const name of ['reels', 'zone']) {
    expect.soft(full[name] > 0 && reduce[name] < full[name], `${name}：動きを減らす設定 ${reduce[name]}ms が、減らさない設定 ${full[name]}ms より小さくない`).toBe(true);
    expect.soft({ normal: full[name], reduced: reduce[name] }, `${name}：wait と table() が同じ`).toEqual(full.table[name]);
  }
  expect.soft([...(await problems(browser)), ...net]).toEqual([]);
});

// 狙った期まで歩いて、演出が動く設定（倍率1）でスピンし、記録を返す。スピンの前に読んだもの p も返す
async function spinWithFx(app, browser, want) {
  await motion(browser);
  await open(app, browser, 'screen=practice');
  const w = await walkTo(browser, want, WALK_TAPS);
  expect(w.ok, `狙った期（${want}）に着かない：${w.why}（通った画面 ${(w.passed || []).join('→')}）`).toBe(true);
  await setScale(browser, 1);
  const p = await peek(browser);
  await record(browser);
  await browser.locator('#app [data-primary][data-action="spin"]').tap();
  const total = (p.zone ? p.wait.zone : 0) + p.wait.reels + p.wait.practice;
  const log = await waitLog(browser, (l) => l.some((x) => x.term === p.term + 1 && !(x.screen === 'practice' && x.step === 'stopped')), total + 5_000);
  return { p, log, w };
}

// 同じ期まで歩いて、演出なし（setScale(0)）でスピンしたときの止まったリールの #app
async function spinWithoutFx(app, browser, want) {
  await open(app, browser, 'screen=practice');
  const w = await walkTo(browser, want, WALK_TAPS);
  expect(w.ok, `狙った期（${want}）に着かない（2回目）：${w.why}`).toBe(true);
  await setScale(browser, 0);
  const p = await peek(browser);
  await record(browser);
  await browser.locator('#app [data-primary][data-action="spin"]').tap();
  const log = await waitLog(browser, (l) => l.some((x) => x.term === p.term + 1 && !(x.screen === 'practice' && x.step === 'stopped')), 5_000);
  return { p, log };
}

for (const want of ['huge', 'zone']) {
  test(`fx practice ${want === 'huge' ? 'reels' : 'zone'}`, async ({ app, browser }) => {
    const net = await guard(browser);
    const { p, log } = await spinWithFx(app, browser, want);
    expect.soft({ reduced: p.reduced, zone: p.zone, reels: Object.keys(p.reels).length }, `スピンの前（${p.term}期目）`).toEqual({ reduced: false, zone: want === 'zone', reels: p.order.length });
    if (want === 'huge') expect.soft(Object.values(p.reels).some((r) => r.kind === 'huge' || r.kind === 'super'), '特大以上の役がない').toBe(true);
    const got = checkReels(log, p, `${p.term + 1}期目（${want}）`);
    const probs = await problems(browser);

    // 終わった見た目は、同じ期を演出なしで描いたものと同じ
    const off = await spinWithoutFx(app, browser, want);
    expect.soft(off.p.term, '演出なしで歩いた期').toBe(p.term);
    const offRows = off.log.filter((x) => x.screen === 'practice' && x.step === 'stopped');
    expect.soft(offRows.every((x) => !x.fx && !x.anyFx && !x.spin), '演出なし（setScale(0)）で data-fx か回っているリールが出た').toBe(true);
    const offHtml = offRows.length ? offRows[0].html : null;
    expect.soft(!!(got && got.end && got.end.html) && got.end.html === offHtml, '演出が終わった #app が、演出なしの #app と違う').toBe(true);
    expect.soft([...probs, ...(await problems(browser)), ...net]).toEqual([]);
  });
}

// F9 (2)・T-401 の完了条件2：演出の途中で押すとすぐ次へ、1回だけ
// 見本 practice（高1春、スピンの前。アマの大会のある期）。倍率2で演出を長くし、段 reels の途中（止まったリールが1〜6本）で押す
test('fx practice tap', async ({ app, browser }) => {
  const net = await guard(browser);
  const probs = [];
  await motion(browser);

  // (a) 段 reels の途中で主ボタン「スピン」→ すぐ fight。term は1つだけ進み、そのあと二重に進まない
  await open(app, browser, 'screen=practice');
  await setScale(browser, 2);
  const p = await peek(browser);
  await record(browser);
  await browser.locator('#app [data-primary][data-action="spin"]').tap();
  const mid = await waitLog(browser, (l) => { const x = l[l.length - 1]; return x.fx === 'reels' && x.stopped.length >= 1; }, 5_000);
  const midRow = mid[mid.length - 1];
  expect.soft(midRow.fx === 'reels' && midRow.stopped.length >= 1 && midRow.stopped.length < p.order.length, `段 reels の途中に着かない（${JSON.stringify({ fx: midRow.fx, stopped: midRow.stopped.length })}）`).toBe(true);
  const tapAt = midRow.at;
  await browser.locator('#app [data-primary][data-action="spin"]').tap();
  // 倍率2の演出と練習の待ち時間を全部過ぎ、fight の待ち時間（倍率2）で次の期の practice まで進むのを見る
  await pause(p.wait.reels + p.wait.practice + 500);
  const log = await waitLog(browser, (l) => l.some((x) => x.screen === 'practice' && x.step === 'ready' && x.term === p.term + 1), 10_000);
  await pause(500);
  const all = await readLog(browser);
  const moves = [];
  for (const x of all) {
    const name = `${x.screen}:${x.step || '-'}@${x.term}`;
    if (moves[moves.length - 1] !== name) moves.push(name);
  }
  expect.soft(moves, '段 reels の途中で押してからの移り変わり').toEqual([`practice:ready@${p.term}`, `practice:stopped@${p.term + 1}`, `fight:-@${p.term + 1}`, `practice:ready@${p.term + 1}`]);
  const toFight = all.find((x) => x.screen === 'fight');
  expect.soft(!!toFight && toFight.at - tapAt < p.wait.reels / 4, `途中で押してから fight まで ${toFight ? toFight.at - tapAt : '-'}ms（すぐ進んでいない）`).toBe(true);
  expect.soft(Math.max(...all.map((x) => x.term)), 'term は1つだけ進む').toBe(p.term + 1);
  probs.push(...(await problems(browser)));

  // (b) 段 reels の途中で、続けて2回 click しても1回だけ進む
  await open(app, browser, 'screen=practice');
  await setScale(browser, 2);
  await record(browser);
  await browser.locator('#app [data-primary][data-action="spin"]').tap();
  await waitLog(browser, (l) => l[l.length - 1].fx === 'reels', 5_000);
  const twice = await browser.evaluate(() => {
    const g = globalThis.Dopa.ui.game;
    const b = document.querySelector('#app [data-primary][data-action="spin"]');
    b.click();
    const after = g.current();
    b.click();
    return { same: after === g.current(), term: after.view.boxer.term };
  });
  await pause(300);
  const t2 = await readLog(browser);
  expect.soft({ same: twice.same, term: twice.term, now: t2[t2.length - 1].screen, max: Math.max(...t2.map((x) => x.term)) }, '演出の途中で続けて2回押したあと').toEqual({ same: true, term: p.term + 1, now: 'fight', max: p.term + 1 });
  probs.push(...(await problems(browser)));

  // (c) 段 zone の途中で主ボタン → すぐ次へ、term は1つだけ
  await open(app, browser, 'screen=practice');
  const w = await walkTo(browser, 'zone', WALK_TAPS);
  expect(w.ok, `ゾーンに入る期に着かない：${w.why}`).toBe(true);
  await setScale(browser, 2);
  const z = await peek(browser);
  await record(browser);
  await browser.locator('#app [data-primary][data-action="spin"]').tap();
  const zl = await waitLog(browser, (l) => l[l.length - 1].fx === 'zone', 5_000);
  expect.soft(zl[zl.length - 1].fx, '段 zone に着かない').toBe('zone');
  const zAt = zl[zl.length - 1].at;
  await browser.locator('#app [data-primary][data-action="spin"]').tap();
  await pause(z.wait.zone + z.wait.reels + z.wait.practice + 300);
  const zall = await readLog(browser);
  const next = zall.find((x) => x.at > zAt && !(x.screen === 'practice' && x.step === 'stopped'));
  expect.soft(!!next && next.term === z.term + 1 && next.at - zAt < z.wait.zone / 2, `段 zone の途中で押したあと、すぐ次へ進まない（${next ? `${next.screen}@${next.term} ${next.at - zAt}ms` : 'なし'}）`).toBe(true);
  expect.soft(zall.filter((x) => x.at > zAt && x.screen === 'practice' && x.step === 'stopped').length, '段 zone の途中で押したあと、止まったリールに戻った').toBe(0);
  expect.soft(Math.max(...zall.map((x) => x.term)), '段 zone の途中で押したあと、term は1つだけ進む').toBe(z.term + 1);
  probs.push(...(await problems(browser)));

  // (d) 演出の途中で「伸び×」を押すと、演出を終えた見た目にして、タップなしで進むのをやめる（画面は移らない）
  await open(app, browser, 'screen=practice');
  await setScale(browser, 2);
  await record(browser);
  await browser.locator('#app [data-primary][data-action="spin"]').tap();
  await waitLog(browser, (l) => l[l.length - 1].fx === 'reels', 5_000);
  await browser.locator('#app button[data-boost]').tap();
  await pause(100);
  const dNow = (await readLog(browser)).slice(-1)[0];
  expect.soft({ fx: dNow.fx, live: dNow.live, auto: dNow.auto, stopped: dNow.stopped.length }, '演出の途中で「伸び×」を押した直後（演出を終えた見た目）').toEqual({
    fx: null, live: false, auto: false, stopped: p.order.length,
  });
  await pause(p.wait.reels + p.wait.practice + 500);
  const dl = await readLog(browser);
  const dLast = dl[dl.length - 1];
  expect.soft({ screen: dLast.screen, step: dLast.step, term: dLast.term, fx: dLast.fx, live: dLast.live, auto: dLast.auto, stopped: dLast.stopped.length, spin: dLast.spin }, '演出の途中で「伸び×」を押して待ったあと').toEqual({
    screen: 'practice', step: 'stopped', term: p.term + 1, fx: null, live: false, auto: false, stopped: p.order.length, spin: 0,
  });
  probs.push(...(await problems(browser)));
  expect.soft([...probs, ...net]).toEqual([]);
});

// F9 (3)・D-106 (1)：動きを減らす設定と setScale(0) では演出が出ない。止まり終えた見た目は、演出を見終えたあとと同じ
test('fx practice off', async ({ app, browser }) => {
  const net = await guard(browser);
  const probs = [];
  const htmls = {};
  const spinOnce = async (label, scale) => {
    await open(app, browser, 'screen=practice');
    if (scale !== null) await setScale(browser, scale);
    const p = await peek(browser);
    await record(browser);
    await browser.locator('#app [data-primary][data-action="spin"]').tap();
    const log = await waitLog(browser, (l) => l.some((x) => x.term === p.term + 1 && !(x.screen === 'practice' && x.step === 'stopped')), (p.wait.zone + p.wait.reels + p.wait.practice) * Math.max(scale || 1, 1) + 5_000);
    const rows = log.filter((x) => x.screen === 'practice' && x.step === 'stopped');
    probs.push(...(await problems(browser)));
    return { p, log, rows };
  };

  // 動きを減らす設定（e2e の環境のまま）・倍率1
  const r = await spinOnce('reduce', null);
  expect.soft({ reduced: r.p.reduced, reels: r.p.wait.reels, zone: r.p.wait.zone }, '動きを減らす設定').toEqual({ reduced: true, reels: 0, zone: 0 });
  expect.soft(r.rows.length > 0 && r.rows.every((x) => !x.fx && !x.anyFx && !x.live && x.spin === 0 && x.stopped.length === r.p.order.length), '動きを減らす設定：data-fx が立つか、止まっていないリールがある').toBe(true);
  htmls.reduce = r.rows.length ? r.rows[0].html : null;

  // 演出が動く設定・setScale(0)
  await motion(browser);
  const z = await spinOnce('scale0', 0);
  expect.soft({ reduced: z.p.reduced, reels: z.p.wait.reels }, '演出が動く設定・setScale(0)').toEqual({ reduced: false, reels: 0 });
  expect.soft(z.rows.length > 0 && z.rows.every((x) => !x.fx && !x.anyFx && !x.live && x.spin === 0 && x.stopped.length === z.p.order.length), 'setScale(0)：data-fx が立つか、止まっていないリールがある').toBe(true);
  htmls.scale0 = z.rows.length ? z.rows[0].html : null;

  // 演出が動く設定・倍率1（演出を見終えたあと）
  const f = await spinOnce('motion', 1);
  const got = checkReels(f.log, f.p, '見本 practice のスピン（演出が動く設定）');
  htmls.motion = got && got.end ? got.end.html : null;

  expect.soft(!!htmls.reduce && htmls.reduce === htmls.scale0, '動きを減らす設定と setScale(0) の止まったリールの #app が違う').toBe(true);
  expect.soft(!!htmls.motion && htmls.motion === htmls.scale0, '演出を見終えた #app と、演出なしの #app が違う').toBe(true);
  expect.soft([...probs, ...net]).toEqual([]);
});

// F9 (4)：?screen= の見本は動かない。draft.fx の見本は data-fx が段の名前のまま、ほかの見本には data-fx が立たない（演出が動く設定で）
test('fx presets', async ({ app, browser }) => {
  const net = await guard(browser);
  await motion(browser);
  const targets = loadTargets();
  const names = targets.map((t) => t.name);
  expect.soft(Object.keys(FX_PRESETS).filter((n) => !names.includes(n)), 'targets.json にない draft.fx の見本').toEqual([]);
  const bad = [];
  const read = () => browser.evaluate(() => {
    const app = document.getElementById('app');
    return {
      fx: Array.from(app.querySelectorAll('[data-fx]')).map((n) => n.getAttribute('data-fx')),
      live: app.querySelectorAll('[data-fx-live]').length,
      auto: app.querySelectorAll('[data-auto]').length,
      html: app.outerHTML,
      wait: (() => { const t = globalThis.Dopa.ui.timing; return t.wait('reels') + t.wait('zone') + t.wait('practice'); })(),
    };
  });
  const probs = [];
  for (const t of targets) {
    await app.open(t.path.replace(/&selftest$/, ''));
    await waitReady(browser);
    const a = await read();
    const want = FX_PRESETS[t.name] ? [FX_PRESETS[t.name]] : [];
    if (a.fx.join() !== want.join()) bad.push(`${t.name}：data-fx が [${a.fx.join(',')}]（[${want.join(',')}] のはず）`);
    if (a.live) bad.push(`${t.name}：data-fx-live がある（動いている）`);
    if (t.screen !== 'practice' && !FX_PRESETS[t.name]) continue;
    // practice と draft.fx の見本は、演出と練習の待ち時間を過ぎても変わらない
    await pause(FX_PRESETS[t.name] ? a.wait + 300 : 300);
    const b = await read();
    if (b.html !== a.html) bad.push(`${t.name}：待つと #app が変わる（動いている）`);
    if (FX_PRESETS[t.name] && a.auto) bad.push(`${t.name}：data-auto がある`);
    probs.push(...(await problems(browser)).map((x) => `${t.name}：${x}`));
  }
  expect.soft(bad, '見本の data-fx').toEqual([]);
  expect.soft([...probs, ...net]).toEqual([]);
});
