// 通しの流れのテスト（T-218。D-042。持ち主：e2e）
// M2 の完了条件「本物のエンジンで全画面を通れる」を、title から result まで本物の流れで歩いて確かめる。
//
// 歩き方（walk）：title を ?seed=N で開き、主ボタン（[data-primary]）を1回ずつ押して result まで進む。
//   - タップなしで進む所（練習の止まったリールを見せている間 .screen[data-busy]、序列の発表 gymrank、タップなしで進む試合）は押さない。
//     ページの時計（browser.clock。Playwright の page.clock）を止めておき、.screen[data-auto-ms] の時間だけ進めて、
//     ゲームのタイマーをそのまま発火させる。ゲームのコードと待ち時間の値は変えない（時計を早送りするだけ）。
//     本物の時間で待って進むことは、flow.e2e.mjs の 'flow walk'（シード1、4環境）と T-207・T-208・T-211 のテストが確かめる。
//     早送りにしたのは、シード20個を本物の時間で歩くと1環境で20分を超えるから（1人 約70秒）
//   - 画面が描き直されるたびに、ページの中で画面名と横スクロールを記録する（MutationObserver。取りこぼさない）
//   - 寄り道（detour）を渡すと、決まった画面で一度だけ主ボタンでないボタンを押し、そのあとはまた主ボタンで進む
//
// 完了条件と、確かめるテスト（docs/backlog.md の T-218）
//   1 シード20個以上で result に着く ……………… 'T-218 seeds 1'〜'T-218 seeds 4'（シード1〜20を5個ずつ。4環境とも20個）
//                                                   「画面の名前」の表と listScreens() の突き合わせは 'T-218 seeds 1'
//   2 寄り道を1回ずつ ……………………………………… 'T-218 detour …'（7本）
//   3 1期＝1タップ ………………………………………… 歩くすべての練習のスピンで確かめる（walk と checkWalk。押したのは1回で、
//                                                   時計を進めるだけで次の練習〔期が1つ進む〕か止まる画面に着く。期を飛ばさない）
//   4 始めるまでの「戻る」 ………………………………… 'T-218 back to title'
//   5 同じシードで同じ道 ……………………………………… 'T-218 same seed'
//   6 結果カードの2つのボタン ………………………… 'T-218 seeds …'（シードごとに「もう一度遊ぶ」と「タイトルへ」を交互に押す）
//   7 2回続けて合格 …………………………………………… 回して確かめる（テストの外）
import { test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { PAGE, guard, waitReady } from './support.mjs';

// 「画面の名前」の表（docs/backlog.md M2。23個）
const SCREEN_NAMES = ['title', 'mode', 'create', 'created', 'weight', 'classchange', 'seniors', 'gym', 'gymrank', 'practice',
  'fight', 'protest', 'promote', 'milestone', 'injury', 'transfer', 'titlechoice', 'advice', 'honor', 'result', 'savefull',
  'book', 'howto'];

// 練習のスピンのあと、追加の操作なしで着いてよい画面（次の期の練習か、止まる画面。企画書 V2）。
// タップなしで進む画面（見せている間の練習、序列の発表、タップなしで進む試合）は、ここに着く前に通り過ぎる
const AFTER_SPIN = ['practice', 'fight', 'classchange', 'protest', 'promote', 'milestone', 'injury', 'transfer', 'titlechoice',
  'advice', 'honor', 'result'];

const MAX_STEPS = 800;
const MOVE_MS = 5_000;
const WALK_TIMEOUT = 15 * 60_000;

// いまの画面と進行
const where = (browser) => browser.evaluate(() => {
  const app = document.getElementById('app');
  const html = document.documentElement;
  const page = app ? app.querySelector(':scope > .screen') : null;
  const g = globalThis.Dopa && globalThis.Dopa.ui && globalThis.Dopa.ui.game;
  const s = g ? g.state : null;
  const unknown = app && app.hasAttribute('data-screen-unknown') ? app.getAttribute('data-screen-unknown') : null;
  return {
    at: unknown !== null ? `lost:${unknown}` : (app ? app.getAttribute('data-screen') : null),
    unknown,
    ready: html.getAttribute('data-ready'),
    error: html.getAttribute('data-error'),
    primaries: document.querySelectorAll('#app [data-primary]').length,
    busy: !!(page && page.hasAttribute('data-busy')),
    auto: page && page.hasAttribute('data-auto-ms') ? Number(page.getAttribute('data-auto-ms')) || 0 : 0,
    challenge: !!(page && page.hasAttribute('data-challenge')),
    kind: page && page.hasAttribute('data-kind') ? page.getAttribute('data-kind') : null,
    phase: s ? s.phase : null,
    term: s && typeof s.term === 'number' ? s.term : null,
  };
});

// #app の中身に印を付け、印のない中身に替わるまで待つ
const mark = (browser) => browser.evaluate(() => {
  const first = document.getElementById('app').firstElementChild;
  if (first) first.__t218old = true;
  return true;
});
async function waitPainted(browser, timeoutMs = MOVE_MS) {
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    const painted = await browser.evaluate(() => {
      const first = document.getElementById('app').firstElementChild;
      return !!first && !first.__t218old && document.documentElement.getAttribute('data-ready') !== null;
    });
    if (painted) return where(browser);
    await new Promise((r) => setTimeout(r, 20));
  }
  return null;
}
async function press(browser, selector) {
  await mark(browser);
  await browser.locator(selector).tap();
  return waitPainted(browser);
}
// 2回押しのボタン：1回目で確かめの見た目（data-armed）、2回目で送る。1回押しのボタンはそのまま押す
async function pressSub(browser, selector, label, notes) {
  const confirm = await browser.evaluate((sel) => {
    const b = document.querySelector(sel);
    return b ? b.hasAttribute('data-confirm') && !b.hasAttribute('data-armed') : null;
  }, selector);
  if (confirm === null) {
    notes.push(`${label}: ${selector} がない`);
    return null;
  }
  if (confirm) {
    await mark(browser);
    await browser.locator(selector).tap();
    const armed = await browser.evaluate((sel) => !!document.querySelector(`${sel}[data-armed]`), selector);
    if (!armed) notes.push(`${label}: 1回目で確かめの見た目にならない`);
  }
  return press(browser, selector);
}

// 画面が描き直されるたびに、画面名と横スクロールをページの中で記録する
const startLog = (browser) => browser.evaluate(() => {
  const app = document.getElementById('app');
  const log = { screens: [], hscroll: [] };
  window.__t218 = log;
  let last = null;
  const note = () => {
    const first = app.firstElementChild;
    if (!first || first === last) return;
    last = first;
    const unknown = app.hasAttribute('data-screen-unknown') ? app.getAttribute('data-screen-unknown') : null;
    const name = unknown !== null ? `lost:${unknown}` : app.getAttribute('data-screen');
    log.screens.push(name);
    const sw = document.documentElement.scrollWidth;
    if (sw > innerWidth) log.hscroll.push(`${name}: 横幅 ${sw} > ${innerWidth}`);
  };
  note();
  new MutationObserver(note).observe(app, { childList: true, attributes: true, attributeFilter: ['data-screen', 'data-screen-unknown'] });
  return true;
});
const readLog = (browser) => browser.evaluate(() => window.__t218 || { screens: ['記録がない'], hscroll: [] });
const problems = (browser) => browser.evaluate(() => window.__dopaProblems || ['記録がない（guard を呼んでいない）']);
const squash = (list) => list.filter((x, i) => i === 0 || x !== list[i - 1]);

// ページの時計を止める（テストの最初に1回。ナビゲーションのあとも止まったまま）
async function stopClock(browser) {
  await browser.clock.install({ time: new Date('2026-12-01T00:00:00Z') });
  await browser.clock.pauseAt(new Date('2026-12-01T00:00:01Z'));
}

// ?seed=N で title を開き、記録を始める
async function openTitle(app, browser, seed) {
  await app.open(`${PAGE}?seed=${seed}`);
  await browser.clock.runFor(50); // 読み込みのときのタイマー（あれば）を流す
  await waitReady(browser);
  await startLog(browser);
  return where(browser);
}

// 結果カードに出ているもの
const resultCard = (browser) => browser.evaluate(() => {
  const app = document.getElementById('app');
  const text = (sel) => (app.querySelector(sel) || {}).textContent || null;
  const total = app.querySelector('[data-total] .rc-total-value');
  const s = globalThis.Dopa.ui.game.state;
  return {
    name: text('[data-name]'),
    total: total ? total.textContent : null,
    ending: s && s.result ? s.result.ending : null,
    body: text('.rc-body'),
  };
});

// title から result まで歩く。detour は (here, ctx, browser) → null か { selector, label, after }（押すたびに ctx.taken に記録）
async function walk(app, browser, seed, { detour = null } = {}) {
  const notes = [];
  const path = [];
  const spins = [];
  let here = await openTitle(app, browser, seed);
  if (here.at !== 'title') notes.push(`開いた画面が ${here.at}`);
  path.push(here.at);
  const ctx = { taken: [], seed, spins, path };
  for (let step = 0; step < MAX_STEPS; step++) {
    if (here.at === 'result' || !here.at || here.at.startsWith('lost:')) break;
    if (here.ready !== '1') {
      notes.push(`${here.at}: 描けていない（data-ready=${here.ready}、${here.error}）`);
      break;
    }
    if (here.busy || (here.auto > 0 && (here.at === 'gymrank' || here.at === 'fight'))) {
      // タップなしで進む所：押さずに、待ち時間の分だけ時計を進める
      await mark(browser);
      await browser.clock.runFor(here.auto || 1);
      const next = await waitPainted(browser);
      if (!next) {
        notes.push(`${here.at}: 時計を ${here.auto}ms 進めても進まない`);
        break;
      }
      here = next;
      path.push(here.at);
      continue;
    }
    if (here.primaries !== 1) {
      notes.push(`${here.at}: 主ボタンが ${here.primaries} 個`);
      break;
    }
    const d = detour ? await detour(here, ctx, browser) : null;
    if (d) {
      ctx.taken.push(d.label);
      ctx.spinsAtDetour = spins.length;
      const next = await pressSub(browser, d.selector, d.label, notes);
      if (!next) {
        notes.push(`${here.at}: 寄り道「${d.label}」のあと描き直されない`);
        break;
      }
      if (d.after) await d.after(next, ctx, browser, notes);
      here = next;
      path.push(here.at);
      continue;
    }
    if (here.at === 'practice') {
      // 1期＝1タップ：スピンを1回押したら、あとは押さずに、次の練習か止まる画面に着く。期は1つ進む
      const term = here.term;
      let next = await press(browser, '#app [data-primary]');
      if (!next) {
        notes.push(`practice: スピンを押しても描き直されない（期 ${term}）`);
        break;
      }
      path.push(next.at);
      const between = [];
      for (let i = 0; i < 10 && next && (next.busy || (next.auto > 0 && (next.at === 'gymrank' || next.at === 'fight'))); i++) {
        between.push(next.at);
        await mark(browser);
        await browser.clock.runFor(next.auto || 1);
        next = await waitPainted(browser);
        if (next) path.push(next.at);
      }
      if (!next) {
        notes.push(`practice: スピンのあと進まない（期 ${term}）`);
        break;
      }
      spins.push({ term, after: next.term, at: next.at, challenge: next.at === 'fight' && next.challenge, kind: next.at === 'fight' ? next.kind : null, between });
      here = next;
      continue;
    }
    const next = await press(browser, '#app [data-primary]');
    if (!next) {
      notes.push(`${here.at}: 主ボタンを押しても描き直されない`);
      break;
    }
    here = next;
    path.push(here.at);
  }
  if (here.at !== 'result') notes.push(`result に着かない（最後は ${here.at}、${path.length} 歩）`);
  const log = await readLog(browser);
  const card = here.at === 'result' ? await resultCard(browser) : null;
  return { seed, notes, path, spins, log, card, taken: ctx.taken, ctx };
}

// 歩いた結果の確かめ（完了条件1・3）
function checkWalk(w, label) {
  expect.soft(w.notes, `${label}: 歩けなかった所`).toEqual([]);
  expect.soft(w.path[w.path.length - 1], `${label}: 着いた画面`).toBe('result');
  const all = [...new Set([...w.path, ...w.log.screens])];
  expect.soft(all.filter((n) => !SCREEN_NAMES.includes(n)), `${label}: 「画面の名前」の表にない画面（知らない画面を含む）`).toEqual([]);
  expect.soft(w.log.hscroll, `${label}: 横スクロール`).toEqual([]);
  // ページの中の記録と、歩いた記録が同じ並び（取りこぼしがない）
  expect.soft(squash(w.log.screens), `${label}: 描き直しの記録`).toEqual(squash(w.path));
  // 1期＝1タップ
  expect.soft(w.spins.length, `${label}: スピンの回数`).toBeGreaterThan(0);
  // 練習に着いたら期は1つ進んでいる。止まる画面（怪我の知らせ、結果など）では、期の締めがその画面のあとになることがある
  // （エンジンは、選手の終わりの期を進めない。engine.js の finishTermBookkeeping）
  expect.soft(w.spins.filter((s) => (s.at === 'practice' ? s.after !== s.term + 1 : ![s.term, s.term + 1].includes(s.after)))
    .map((s) => `期 ${s.term} → ${s.after}（${s.at}）`), `${label}: スピン1回で期が1つ進まなかったもの`).toEqual([]);
  // 次のスピンの期は、前のスピンの期の次（期を飛ばさない・繰り返さない）
  expect.soft(w.spins.filter((s, i) => i > 0 && s.term !== w.spins[i - 1].term + 1).map((s, i) => `期 ${s.term}`),
    `${label}: 前のスピンの次の期でないスピン`).toEqual([]);
  expect.soft(w.spins.filter((s) => !AFTER_SPIN.includes(s.at)).map((s) => `期 ${s.term} → ${s.at}`),
    `${label}: スピンのあと、練習でも止まる画面でもない所で止まったもの`).toEqual([]);
  expect.soft(w.card && w.card.name, `${label}: 結果カードの名前`).toBeTruthy();
  expect.soft(w.card && w.card.total, `${label}: 結果カードの総合`).toBeTruthy();
}

// 下ごしらえ：guard（例外・console.error・外部への通信の記録）と、ページの時計を止める
async function setup(app, browser) {
  const net = await guard(browser);
  await stopClock(browser);
  return { net };
}

// ---- 完了条件1・3・6：シード20個を主ボタンだけで ----

// 結果カードのボタン（完了条件6）：「もう一度遊ぶ」→ mode（新しいゲーム）、「タイトルへ」→ title（state を捨てる）
async function leaveResult(browser, which, label) {
  await browser.evaluate(() => { window.__t218end = globalThis.Dopa.ui.game.state; return true; });
  const sel = which === 'again' ? '#app [data-primary][data-action="again"]' : '#app [data-action="title"]:not([data-primary])';
  const next = await press(browser, sel);
  const st = await browser.evaluate(() => {
    const s = globalThis.Dopa.ui.game.state;
    return s ? { phase: s.phase, fresh: s !== window.__t218end, result: !!s.result } : null;
  });
  if (which === 'again') {
    expect.soft(next && next.at, `${label}:「もう一度遊ぶ」のあと`).toBe('mode');
    expect.soft(st, `${label}:「もう一度遊ぶ」のあとの state（新しいゲーム）`).toEqual({ phase: 'mode', fresh: true, result: false });
  } else {
    expect.soft(next && next.at, `${label}:「タイトルへ」のあと`).toBe('title');
    expect.soft(st, `${label}:「タイトルへ」のあとの state`).toBe(null);
  }
}

const SEED_GROUPS = [[1, 2, 3, 4, 5], [6, 7, 8, 9, 10], [11, 12, 13, 14, 15], [16, 17, 18, 19, 20]];

SEED_GROUPS.forEach((seeds, gi) => {
  test(`T-218 seeds ${gi + 1}`, { timeout: WALK_TIMEOUT }, async ({ app, browser }) => {
    const { net } = await setup(app, browser);
    for (const seed of seeds) {
      const label = `seed=${seed}`;
      const w = await walk(app, browser, seed);
      if (gi === 0 && seed === seeds[0]) {
        // 「画面の名前」の表が、登録された画面（listScreens）と同じ
        const listed = await browser.evaluate(() => globalThis.Dopa.ui.listScreens());
        expect.soft([...listed].sort(), '「画面の名前」の表と listScreens()').toEqual([...SCREEN_NAMES].sort());
      }
      checkWalk(w, label);
      if (w.card) await leaveResult(browser, seed % 2 ? 'again' : 'title', label);
      expect.soft(await problems(browser), `${label}: 例外・console.error`).toEqual([]);
    }
    expect(net, '外部への通信').toEqual([]);
  });
});

// ---- 完了条件2：主ボタンだけでは着かない道を、決まった寄り道で1回ずつ ----

// 寄り道の手順：steps を順に1回ずつ。step は { at, selector(browser) → セレクタか null, label, before, after }
function detourOf(steps) {
  return async (here, ctx, browser) => {
    const step = steps[ctx.taken.length];
    if (!step || here.at !== step.at) return null;
    const selector = await step.selector(browser);
    if (!selector) return null;
    if (step.before) ctx[step.label] = await step.before(browser);
    return { selector, label: step.label, after: step.after };
  };
}
const exists = (sel) => async (browser) => ((await browser.evaluate((s) => !!document.querySelector(s), sel)) ? sel : null);
const stateOf = (browser) => browser.evaluate(() => {
  const s = globalThis.Dopa.ui.game.state;
  return {
    phase: s.phase,
    ending: s.result ? s.result.ending : null,
    gym: s.gym ? s.gym.key : null,
    weightClass: s.boxer ? s.boxer.weightClass : null,
    title: s.career && s.career.title ? s.career.title : null,
  };
});

async function detourTest(app, browser, seed, steps, check) {
  const { net } = await setup(app, browser);
  const label = `seed=${seed}`;
  const notes = [];
  const w = await walk(app, browser, seed, {
    detour: detourOf(steps.map((st) => ({
      ...st,
      after: st.after ? async (next, ctx, b) => { notes.push(...(await st.after(next, ctx, b))); } : null,
    }))),
  });
  checkWalk(w, label);
  expect.soft(w.taken, `${label}: 寄り道（1回ずつ）`).toEqual(steps.map((st) => st.label));
  expect.soft(notes, `${label}: 寄り道のあと`).toEqual([]);
  if (check) check(w, label);
  expect.soft(await problems(browser), `${label}: 例外・console.error`).toEqual([]);
  expect(net, '外部への通信').toEqual([]);
}

// 勇退する（titlechoice の「勇退する」2回押し）→ honor →（主ボタン「次へ」）→ result
test('T-218 detour honor', { timeout: WALK_TIMEOUT }, async ({ app, browser }) => {
  await detourTest(app, browser, 1, [{
    at: 'titlechoice', label: '勇退する', selector: exists('#app [data-action="retire"]'),
    after: async (next, ctx, b) => {
      const s = await stateOf(b);
      return [next.at !== 'honor' && `勇退のあとが ${next.at}`, s.ending !== 'honorable' && `終わり方が ${s.ending}`].filter(Boolean);
    },
  }], (w, label) => {
    expect.soft(w.path.slice(-2), `${label}: 最後の2画面`).toEqual(['honor', 'result']);
    expect.soft(w.card && w.card.ending, `${label}: 終わり方`).toBe('honorable');
  });
});

// 引退勧告を受ける（advice の「引退する」2回押し）→ result
test('T-218 detour advice', { timeout: WALK_TIMEOUT }, async ({ app, browser }) => {
  await detourTest(app, browser, 4, [{
    at: 'advice', label: '引退勧告を受ける', selector: exists('#app [data-action="retire"]'),
    after: async (next) => [next.at !== 'result' && `勧告を受けたあとが ${next.at}`].filter(Boolean),
  }], (w, label) => expect.soft(w.card && w.card.ending, `${label}: 終わり方`).toBe('advised'));
});

// 自分でやめる（practice の「自分でやめる」2回押し）→ result
test('T-218 detour quit', { timeout: WALK_TIMEOUT }, async ({ app, browser }) => {
  await detourTest(app, browser, 1, [{
    at: 'practice', label: '自分でやめる', selector: exists('#app [data-action="quit"]'),
    after: async (next) => [next.at !== 'result' && `やめたあとが ${next.at}`].filter(Boolean),
  }], (w, label) => expect.soft(w.card && w.card.ending, `${label}: 終わり方`).toBe('quit'));
});

// 返上して上の王座へ（titlechoice の「返上して上の王座へ」2回押し）→ 次の期のスピンで王座に挑む試合 → そのあとは主ボタンで result
test('T-218 detour move up', { timeout: WALK_TIMEOUT }, async ({ app, browser }) => {
  await detourTest(app, browser, 1, [{
    at: 'titlechoice', label: '返上して上の王座へ', selector: exists('#app [data-action="moveUp"]'),
    after: async (next, ctx, b) => {
      const s = await stateOf(b);
      ctx.upFight = await b.evaluate(() => globalThis.Dopa.ui.game.state.career.nextFight || null);
      return [next.at !== 'practice' && `返上のあとが ${next.at}`, s.title !== null && `返上したのに王座が残る（${s.title}）`,
        !ctx.upFight && '次の試合（上の王座戦）が決まっていない'].filter(Boolean);
    },
  }], (w, label) => {
    // 返上のあとの最初の試合が、決まった上の王座に挑む試合（怪我で試合のない期があれば、その次の期）
    const first = w.spins.slice(w.ctx.spinsAtDetour).find((s) => s.at === 'fight' || s.between.includes('fight'));
    expect.soft(first && `${first.at}:${first.kind}:${first.challenge}`, `${label}: 返上のあとの最初の試合`).toBe(`fight:${w.ctx.upFight}:true`);
  });
});

// 階級を変える（titlechoice の「階級を変える」→ classchange で、いまと違う階級のカード）→ そのあとは主ボタンで result
test('T-218 detour change class', { timeout: WALK_TIMEOUT }, async ({ app, browser }) => {
  await detourTest(app, browser, 2, [{
    at: 'titlechoice', label: '階級を変える', selector: exists('#app [data-action="changeClass"]'),
    after: async (next) => [next.at !== 'classchange' && `「階級を変える」のあとが ${next.at}`].filter(Boolean),
  }, {
    at: 'classchange', label: 'いまと違う階級',
    selector: (b) => b.evaluate(() => {
      const card = document.querySelector('#app [data-action="chooseWeightClass"][data-class]:not([data-current])');
      return card ? `#app [data-action="chooseWeightClass"][data-class="${card.getAttribute('data-class')}"]` : null;
    }),
    before: stateOf,
    after: async (next, ctx, b) => {
      const s = await stateOf(b);
      return [next.at === 'classchange' && '階級の変更のまま', s.weightClass === ctx['いまと違う階級'].weightClass && `階級が変わらない（${s.weightClass}）`].filter(Boolean);
    },
  }]);
});

// 移籍する（transfer の「移籍する」2回押し）→ 話のジムへ移る → そのあとは主ボタンで result
test('T-218 detour transfer', { timeout: WALK_TIMEOUT }, async ({ app, browser }) => {
  await detourTest(app, browser, 4, [{
    at: 'transfer', label: '移籍する', selector: exists('#app [data-action="transfer"]'),
    before: (b) => b.evaluate(() => ({
      from: globalThis.Dopa.ui.game.state.gym.key,
      offer: globalThis.Dopa.engine.view(globalThis.Dopa.ui.game.state).current.gym,
    })),
    after: async (next, ctx, b) => {
      const s = await stateOf(b);
      const was = ctx['移籍する'];
      return [next.at === 'transfer' && '移籍の話のまま', s.gym !== was.offer && `移ったジムが ${s.gym}（話は ${was.offer}）`, s.gym === was.from && 'ジムが替わらない'].filter(Boolean);
    },
  }]);
});

// プロテストをあきらめる（protest:fail の「あきらめる」2回押し）→ result
test('T-218 detour give up', { timeout: WALK_TIMEOUT }, async ({ app, browser }) => {
  await detourTest(app, browser, 13, [{
    at: 'protest', label: 'プロテストをあきらめる', selector: exists('#app [data-action="giveup"]'),
    after: async (next) => [next.at !== 'result' && `あきらめたあとが ${next.at}`].filter(Boolean),
  }], (w, label) => expect.soft(w.card && w.card.ending, `${label}: 終わり方`).toBe('proTestFailed'));
});

// ---- 完了条件4：始めるまでの「戻る」 ----

const gacha = (browser) => browser.evaluate(() => {
  const v = globalThis.Dopa.ui.game.view();
  return {
    left: v.reroll ? v.reroll.left : null,
    reels: JSON.stringify(v.gacha ? v.gacha.reels : null),
    name: v.boxer ? v.boxer.name : null,
    style: v.boxer ? v.boxer.style : null,
  };
});
const viewJson = (browser) => browser.evaluate(() => JSON.stringify(globalThis.Dopa.ui.game.view()));
const createShown = (browser) => browser.evaluate(() => {
  const app = document.getElementById('app');
  const input = app.querySelector('[data-name-input]');
  return {
    name: input ? input.value : null,
    style: [...app.querySelectorAll('[data-style][aria-pressed="true"]')].map((b) => b.getAttribute('data-style')).join(','),
  };
});

test('T-218 back to title', { timeout: WALK_TIMEOUT }, async ({ app, browser }) => {
  const { net } = await setup(app, browser);
  await openTitle(app, browser, 1);
  const go = async (sel, want, label) => {
    const w = await press(browser, sel);
    expect.soft(w && w.at, label).toBe(want);
    expect.soft(w && w.unknown, `${label}: 知らない画面でない`).toBe(null);
    return w;
  };
  const back = (want, label) => go('#app [data-action="back"]', want, `${label}：「戻る」のあと`);
  const NAME = 'モドルタロウ';

  // 進む：title → mode → create（名前を入れ、既定でないスタイル）→ created（1回引き直す）→ weight → seniors → gym
  await go('#app [data-action="start"]', 'mode', 'はじめる');
  await go('#app [data-action="chooseMode"][data-mode="normal"]', 'create', 'モードを選ぶ');
  await browser.locator('#app [data-name-input]').fill(NAME);
  const styles = await browser.evaluate(() => [...document.querySelectorAll('#app [data-style]')].map((b) => b.getAttribute('data-style')));
  const first = await createShown(browser);
  const STYLE = styles.find((k) => k !== first.style);
  await browser.locator(`#app [data-style="${STYLE}"]`).tap();
  const typed = await createShown(browser);
  expect.soft(typed, '入れた名前と選んだスタイル').toEqual({ name: NAME, style: STYLE });
  await go('#app [data-action="createBoxer"]', 'created', '決定');
  const drawn = await gacha(browser);
  await mark(browser);
  await browser.locator('#app [data-action="reroll"]').tap();
  await go('#app [data-action="reroll"]', 'created', '引き直す（2回目）');
  const made = await gacha(browser);
  expect.soft(made.left, '引き直しの残り').toBe(drawn.left - 1);
  expect.soft(made.reels === drawn.reels, '引き直して目が変わらない').toBe(false);
  expect.soft({ name: made.name, style: made.style }, '作った選手の名前とスタイル').toEqual({ name: NAME, style: STYLE });
  const atCreated = await viewJson(browser);
  await go('#app [data-primary]', 'weight', '抽選の結果の「次へ」');
  const atWeight = await viewJson(browser);
  await go('#app [data-primary]', 'seniors', '階級を選ぶ');
  const atSeniors = await viewJson(browser);
  await go('#app [data-primary]', 'gym', '先輩を選ぶ');

  // 戻る：gym → seniors → weight → created → create。戻った先は最初に来たときと同じ（抽選の結果と残りも）
  await back('seniors', 'gym');
  expect.soft(await viewJson(browser), 'seniors に戻った状態').toBe(atSeniors);
  await back('weight', 'seniors');
  expect.soft(await viewJson(browser), 'weight に戻った状態').toBe(atWeight);
  await back('created', 'weight');
  expect.soft(await viewJson(browser), 'created に戻った状態').toBe(atCreated);
  await back('create', 'created');
  expect.soft(await createShown(browser), 'create に戻ったときの名前とスタイル').toEqual({ name: NAME, style: STYLE });

  // create から進み直す：抽選の結果と引き直しの残りは戻る前と同じ（D-065）
  await go('#app [data-action="createBoxer"]', 'created', 'create から決め直す');
  expect.soft(await gacha(browser), 'create から決め直したときの抽選の結果と残り').toEqual(made);

  // mode まで戻って同じモードで進み直す：同じ（D-065・D-066）
  await back('create', 'created（2回目）');
  await back('mode', 'create');
  await go('#app [data-action="chooseMode"][data-mode="normal"]', 'create', '同じモードを選び直す');
  const again = await createShown(browser);
  if (again.name !== NAME) await browser.locator('#app [data-name-input]').fill(NAME);
  if (again.style !== STYLE) await browser.locator(`#app [data-style="${STYLE}"]`).tap();
  await go('#app [data-action="createBoxer"]', 'created', 'mode から進み直して決める');
  expect.soft(await gacha(browser), 'mode から進み直したときの抽選の結果と残り').toEqual(made);
  expect.soft(await viewJson(browser), 'mode から進み直した created').toBe(atCreated);

  // もう一度 gym まで進み、title まで1つずつ戻る
  await go('#app [data-primary]', 'weight', '抽選の結果の「次へ」（2回目）');
  expect.soft(await viewJson(browser), 'weight（2回目）').toBe(atWeight);
  await go('#app [data-primary]', 'seniors', '階級を選ぶ（2回目）');
  expect.soft(await viewJson(browser), 'seniors（2回目）').toBe(atSeniors);
  await go('#app [data-primary]', 'gym', '先輩を選ぶ（2回目）');
  await back('seniors', 'gym（2回目）');
  await back('weight', 'seniors（2回目）');
  await back('created', 'weight（2回目）');
  expect.soft(await gacha(browser), 'created に戻ったときの抽選の結果と残り（2回目）').toEqual(made);
  await back('create', 'created（3回目）');
  expect.soft(await createShown(browser), 'create に戻ったときの名前とスタイル（2回目）').toEqual({ name: NAME, style: STYLE });
  await back('mode', 'create（2回目）');
  await back('title', 'mode');
  expect.soft(await browser.evaluate(() => globalThis.Dopa.ui.game.state), 'title に戻ったら state を捨てる').toBe(null);
  expect.soft(squash((await readLog(browser)).screens).filter((n) => !SCREEN_NAMES.includes(n)), '知らない画面').toEqual([]);
  expect.soft((await readLog(browser)).hscroll, '横スクロール').toEqual([]);
  expect.soft(await problems(browser), '例外・console.error').toEqual([]);
  expect(net, '外部への通信').toEqual([]);
});

// ---- 完了条件5：同じ ?seed= で2回通すと、同じ画面の並びと同じ結果カード ----

test('T-218 same seed', { timeout: WALK_TIMEOUT }, async ({ app, browser }) => {
  const { net } = await setup(app, browser);
  for (const seed of [1, 9, 27]) {
    const label = `seed=${seed}`;
    const a = await walk(app, browser, seed);
    expect.soft(await problems(browser), `${label}（1回目）: 例外・console.error`).toEqual([]);
    const b = await walk(app, browser, seed);
    expect.soft(await problems(browser), `${label}（2回目）: 例外・console.error`).toEqual([]);
    checkWalk(a, `${label}（1回目）`);
    checkWalk(b, `${label}（2回目）`);
    expect.soft(b.path, `${label}: 通った画面の並び`).toEqual(a.path);
    expect.soft(b.log.screens, `${label}: 描き直しの記録`).toEqual(a.log.screens);
    expect.soft(b.spins.map((s) => `${s.term}:${s.at}`), `${label}: スピンの並び`).toEqual(a.spins.map((s) => `${s.term}:${s.at}`));
    expect.soft(b.card && { name: b.card.name, total: b.card.total }, `${label}: 結果カードの名前と総合`).toEqual(a.card && { name: a.card.name, total: a.card.total });
    expect.soft(b.card && b.card.body, `${label}: 結果カードの中身`).toBe(a.card && a.card.body);
  }
  expect(net, '外部への通信').toEqual([]);
});
