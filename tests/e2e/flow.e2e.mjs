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
import { PAGE, guard, pathOf, waitReady } from './support.mjs';

const SEED = 1;

// 主ボタンを押し続けて通る画面（あとの回はここを伸ばす）
const WALK = ['title', 'mode', 'create', 'created', 'weight', 'pending:seniors'];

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
  // 「準備中」の主ボタン「タイトルへ」→ title（T-203 の完了条件4。T-204 から、着く「準備中」が先へ動いたのでここで見る）
  if (end.at && end.at.startsWith('pending:')) {
    const home = await press(browser, '#app [data-primary]');
    expect.soft(home && home.at).toBe('title');
    expect.soft(home && home.unknown).toBe(null);
    expect.soft(await browser.evaluate(() => globalThis.Dopa.ui.game.state)).toBe(null);
  }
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

// T-203 の完了条件3：mode のどのボタンを選んでも次の局面（T-204 から create の画面）へ進み、選んだモードで進む。
// （完了条件4 の「準備中」の「タイトルへ」は、着く所が先へ動いたので 'flow walk' の最後で見る）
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
    expect.soft(next && next.at, key).toBe('create');
    expect.soft(next && next.unknown, key).toBe(null);
    expect.soft(next && next.ready, key).toBe('1');
    expect.soft(next && next.primaries, key).toBe(1);
    expect.soft(await browser.evaluate(() => globalThis.Dopa.ui.game.state.mode), key).toBe(key);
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

// ---- T-204：選手作成（入力・抽選の結果）と、モードの印 ----

// いまの進行（エンジンの view と state から。画面が読むのと同じ値）
async function game(browser) {
  return browser.evaluate(() => {
    const g = globalThis.Dopa.ui.game;
    const v = g.view();
    const reels = v.gacha && Array.isArray(v.gacha.reels) ? v.gacha.reels : [];
    return {
      phase: v.phase,
      mode: g.state.mode,
      left: v.reroll.left,
      used: v.reroll.used,
      canReroll: g.actions().some((a) => a.type === 'reroll'),
      name: v.boxer ? v.boxer.name : null,
      style: v.boxer ? v.boxer.style : null,
      // evaluate は undefined を返せないので、ない項目は null にする
      reels: reels.map((r) => ({
        key: r.key,
        kind: r.kind,
        height: r.height ?? null,
        reach: r.reach ?? null,
        value: r.value ?? null,
        faces: r.faces ?? null,
        perks: r.perks ? r.perks.map((p) => p.key) : null,
      })),
    };
  });
}

// 抽選の結果の画面に出ているもの（リールの目の文字、引き直しのボタン、使い切りの1行、いちばん下の要素）
async function shownCreated(browser) {
  return browser.evaluate(() => {
    const app = document.getElementById('app');
    const reroll = app.querySelector('[data-action="reroll"]');
    const page = app.firstElementChild;
    const last = page ? page.lastElementChild : null;
    return {
      reels: [...app.querySelectorAll('[data-reel]')].map((r) => `${r.getAttribute('data-reel')}:${r.textContent}`),
      reroll: reroll ? reroll.textContent : null,
      armed: reroll ? reroll.hasAttribute('data-armed') : null,
      confirm: reroll ? reroll.hasAttribute('data-confirm') : null,
      done: !!app.querySelector('[data-reroll-done]'),
      lastIsPrimary: !!last && last.hasAttribute('data-primary'),
      name: (app.querySelector('[data-name]') || {}).textContent || null,
    };
  });
}

// 入力の画面に出ているもの（名前の入力欄、選ばれているスタイル）
async function shownCreate(browser) {
  return browser.evaluate(() => {
    const app = document.getElementById('app');
    const input = app.querySelector('[data-name-input]');
    return {
      value: input ? input.value : null,
      maxLength: input ? input.maxLength : null,
      selected: [...app.querySelectorAll('[data-style][aria-pressed="true"]')].map((b) => b.getAttribute('data-style')),
      styles: [...app.querySelectorAll('[data-style]')].map((b) => b.getAttribute('data-style')),
    };
  });
}

// 「引き直す」を2回押す。1回目は描き直さずに確かめの見た目（data-armed）になり、2回目で引き直して描き直す
async function reroll(browser, label) {
  await markPainted(browser);
  await browser.locator('#app [data-action="reroll"]').tap();
  expect.soft(await waitPainted(browser, 500), `${label}: 1回目で描き直した`).toBe(null);
  const armed = await shownCreated(browser);
  expect.soft(armed.armed, `${label}: 1回目で確かめの見た目にならない`).toBe(true);
  await browser.locator('#app [data-action="reroll"]').tap();
  const w = await waitPainted(browser);
  expect.soft(w && w.at, `${label}: 2回目のあと`).toBe('created');
  return w;
}

// title → mode → （モード）→ create
async function toCreate(app, browser, mode = 'normal') {
  await openTitle(app, browser);
  await press(browser, '#app [data-action="start"]');
  const w = await press(browser, `#app [data-action="chooseMode"][data-mode="${mode}"]`);
  expect.soft(w && w.at, `${mode} を選んだあと`).toBe('create');
  return w;
}

// create の「決定」→ created
async function decide(browser, label) {
  const w = await press(browser, '#app [data-action="createBoxer"]');
  expect.soft(w && w.at, `${label}: 決定のあと`).toBe('created');
  return w;
}

// created の「戻る」→ create
async function backToCreate(browser, label) {
  const w = await press(browser, '#app [data-action="back"]');
  expect.soft(w && w.at, `${label}: 戻るのあと`).toBe('create');
  return w;
}

// T-204 の完了条件3・4・5：入力の画面。「おまかせ」で名前が入り、押すたびに変わる（state も乱数も変えない）。
// 「決定」→ created（入れた名前とスタイルで作られる）。created の「戻る」→ create で名前とスタイルが残る。「次へ」→ 次の局面
test('T-204 create', async ({ app, browser }) => {
  const net = await guard(browser);
  await toCreate(app, browser);
  const max = await browser.evaluate(() => globalThis.Dopa.config.create.nameMaxLength);

  const first = await shownCreate(browser);
  expect.soft(first.value).toBe('');
  expect.soft(first.maxLength).toBe(max);
  expect.soft(first.styles.length).toBe(3);
  expect.soft(first.selected.length).toBe(1); // 最初から1つ選ばれている

  // おまかせ：押すたびに入力欄の名前が替わる。state は同じもののまま（乱数を進めない）
  await browser.evaluate(() => { window.__t204state = globalThis.Dopa.ui.game.state; return true; });
  const names = [];
  for (let i = 0; i < 5; i++) {
    await browser.locator('#app [data-action="suggestName"]').tap();
    names.push((await shownCreate(browser)).value);
  }
  expect.soft(names.every((n) => typeof n === 'string' && n.length > 0 && n.length <= max), names.join('、')).toBe(true);
  expect.soft(names.every((n, i) => i === 0 || n !== names[i - 1]), names.join('、')).toBe(true);
  expect.soft(await browser.evaluate(() => globalThis.Dopa.ui.game.state === window.__t204state)).toBe(true);
  expect.soft((await where(browser)).at).toBe('create');

  // 既定でないスタイルを選ぶ
  const other = first.styles.find((k) => k !== first.selected[0]);
  await browser.locator(`#app [data-style="${other}"]`).tap();
  expect.soft((await shownCreate(browser)).selected).toEqual([other]);
  const name = names[names.length - 1];

  await decide(browser, '1回目');
  const made = await game(browser);
  expect.soft(made.name).toBe(name);
  expect.soft(made.style).toBe(other);
  expect.soft((await shownCreated(browser)).name).toBe(name);

  // 戻ると、入れていた名前と選んでいたスタイルが残っている
  await backToCreate(browser, '1回目');
  const kept = await shownCreate(browser);
  expect.soft(kept.value).toBe(name);
  expect.soft(kept.selected).toEqual([other]);

  // 決め直して「次へ」→ 次の局面（T-205 から階級選択の画面）
  await decide(browser, '2回目');
  expect.soft((await game(browser)).name).toBe(name);
  const next = await press(browser, '#app [data-action="next"]');
  expect.soft(next && next.at).toBe('weight');

  expect.soft(await problems(browser)).toEqual([]);
  expect(net).toEqual([]);
});

// T-204 の完了条件4：名前が空のまま「決定」してよい（エンジンが名前を付ける）
test('T-204 empty name', async ({ app, browser }) => {
  const net = await guard(browser);
  await toCreate(app, browser);
  await browser.locator('#app [data-name-input]').fill('');
  expect.soft((await shownCreate(browser)).value).toBe('');
  await decide(browser, '空の名前');
  const made = await game(browser);
  expect.soft(typeof made.name === 'string' && made.name.length > 0, String(made.name)).toBe(true);
  expect.soft((await shownCreated(browser)).name).toBe(made.name);
  expect.soft(await problems(browser)).toEqual([]);
  expect(net).toEqual([]);
});

// T-204 の完了条件9（引き直す前）：戻って決め直しても、回数は戻らず目は同じ。スタイルを変えたときは、そのスタイルの +N だけが変わる
test('T-204 back before reroll', async ({ app, browser }) => {
  const net = await guard(browser);
  await toCreate(app, browser);
  const startStyle = (await shownCreate(browser)).selected[0];
  await decide(browser, '1回目');
  const a = await game(browser);
  const aShown = await shownCreated(browser);
  expect.soft(a.left).toBe(3);
  expect.soft(aShown.reroll).toContain('3');

  // 同じスタイルで決め直す：目も回数も同じ
  await backToCreate(browser, '同じスタイル');
  await decide(browser, '同じスタイル');
  const same = await game(browser);
  expect.soft(same.reels).toEqual(a.reels);
  expect.soft(same.left).toBe(a.left);
  expect.soft((await shownCreated(browser)).reels).toEqual(aShown.reels);

  // スタイルを変えて決め直す：体格と素質の目は同じ。能力の目は、2つのスタイルの +N の分だけ違う
  const cfg = await browser.evaluate(() => ({
    bonus: globalThis.Dopa.config.create.styleBonus,
    styles: globalThis.Dopa.config.styles.map((s) => ({ key: s.key, bonus: s.bonus })),
  }));
  const bonusOf = (key) => cfg.styles.find((s) => s.key === key).bonus;
  for (const other of cfg.styles.map((s) => s.key).filter((k) => k !== startStyle)) {
    await backToCreate(browser, other);
    await browser.locator(`#app [data-style="${other}"]`).tap();
    await decide(browser, other);
    const b = await game(browser);
    expect.soft(b.style, other).toBe(other);
    expect.soft(b.left, other).toBe(a.left);
    for (const r of a.reels) {
      const nr = b.reels.find((x) => x.key === r.key);
      if (r.kind !== 'ability') {
        expect.soft(nr, `${other}: ${r.key} の目`).toEqual(r);
      } else {
        const want = r.value + cfg.bonus * ((bonusOf(other).includes(r.key) ? 1 : 0) - (bonusOf(startStyle).includes(r.key) ? 1 : 0));
        expect.soft(nr && nr.value, `${other}: ${r.key} の値`).toBe(want);
      }
    }
  }

  // 最初のスタイルに戻すと、最初の目に戻る
  await backToCreate(browser, '最初のスタイル');
  await browser.locator(`#app [data-style="${startStyle}"]`).tap();
  await decide(browser, '最初のスタイル');
  const back = await game(browser);
  expect.soft(back.reels).toEqual(a.reels);
  expect.soft(back.left).toBe(3);

  expect.soft(await problems(browser)).toEqual([]);
  expect(net).toEqual([]);
});

// T-204 の完了条件8・9：「引き直す」は2回押し。2回押すと created のまま目が変わり、残りが1つ減る。3回使うとボタンが消える。
// 引き直したあとに戻って決め直しても、回数は戻らず、目は最後に引いたもの
test('T-204 reroll', async ({ app, browser }) => {
  const net = await guard(browser);
  await toCreate(app, browser);
  await decide(browser, '1回目');
  const max = await browser.evaluate(() => globalThis.Dopa.config.create.rerollMax);
  let prev = await game(browser);
  expect.soft(prev.left).toBe(max);
  const first = await shownCreated(browser);
  expect.soft(first.confirm).toBe(true);
  expect.soft(first.lastIsPrimary).toBe(true);

  for (let i = 1; i <= max; i++) {
    await reroll(browser, `${i}回目の引き直し`);
    const now = await game(browser);
    const shown = await shownCreated(browser);
    expect.soft(now.phase, `${i}回目`).toBe('created');
    expect.soft(now.left, `${i}回目`).toBe(prev.left - 1);
    expect.soft(now.reels, `${i}回目：目が変わらない`).not.toEqual(prev.reels);
    expect.soft(shown.lastIsPrimary, `${i}回目`).toBe(true);
    if (now.left > 0) {
      expect.soft(shown.reroll, `${i}回目`).toContain(String(now.left));
      expect.soft(shown.armed, `${i}回目：描き直したあとも確かめの見た目が残る`).toBe(false);
      expect.soft(shown.done, `${i}回目`).toBe(false);
    } else {
      expect.soft(shown.reroll, `${i}回目：使い切ってもボタンがある`).toBe(null);
      expect.soft(shown.done, `${i}回目`).toBe(true);
      expect.soft(now.canReroll, `${i}回目`).toBe(false);
    }

    // 戻って決め直す：回数は戻らず、目は最後に引いたもの
    await backToCreate(browser, `${i}回目のあと`);
    await decide(browser, `${i}回目のあと`);
    const again = await game(browser);
    expect.soft(again.reels, `${i}回目のあと戻って決め直す`).toEqual(now.reels);
    expect.soft(again.left, `${i}回目のあと戻って決め直す`).toBe(now.left);
    expect.soft((await shownCreated(browser)).reels, `${i}回目のあと戻って決め直す`).toEqual(shown.reels);
    prev = again;
  }

  expect.soft(await problems(browser)).toEqual([]);
  expect(net).toEqual([]);
});

// T-204 の完了条件10・11：created から mode まで戻る。引いたときと同じモードなら目も回数も同じ。別のモードは引き直しを1回使う。
// 使い切ってから mode へ戻ると、別のモードは押せない札になり、押しても何も起きない（例外も console.error も出ない）
test('T-204 mode after draw', async ({ app, browser }) => {
  const net = await guard(browser);
  await toCreate(app, browser, 'normal');
  await decide(browser, '通常で引く');
  const a = await game(browser);

  const toMode = async (label) => {
    await backToCreate(browser, label);
    const w = await press(browser, '#app [data-action="back"]');
    expect.soft(w && w.at, `${label}: mode まで戻る`).toBe('mode');
  };
  const modeShown = () => browser.evaluate(() => {
    const app = document.getElementById('app');
    const choices = globalThis.Dopa.ui.game.view().choices;
    return choices.map((c) => {
      const node = app.querySelector(`[data-mode="${c.key}"]`);
      const mark = node && node.querySelector('[data-mark]');
      return {
        key: c.key,
        usesReroll: c.usesReroll,
        locked: c.locked,
        tag: node ? node.tagName : null,
        primary: !!node && node.hasAttribute('data-primary'),
        mark: mark ? mark.getAttribute('data-mark') : null,
      };
    });
  });

  // 通常で引いて戻った mode：接待・超接待に印、通常は印なしで主ボタン
  await toMode('1回目');
  const drawn = await modeShown();
  for (const c of drawn) {
    expect.soft(c.tag, c.key).toBe('BUTTON');
    expect.soft(c.locked, c.key).toBe(false);
    expect.soft(c.usesReroll, c.key).toBe(c.key !== 'normal');
    expect.soft(c.mark, c.key).toBe(c.key === 'normal' ? null : 'usesReroll');
    expect.soft(c.primary, c.key).toBe(c.key === 'normal');
  }

  // 同じモード（通常）で決め直す：目も回数も同じ
  await press(browser, '#app [data-action="chooseMode"][data-mode="normal"]');
  await decide(browser, '同じモード');
  const same = await game(browser);
  expect.soft(same.reels).toEqual(a.reels);
  expect.soft(same.left).toBe(a.left);
  expect.soft(same.mode).toBe('normal');

  // 別のモード（接待）で決め直す：引き直しを1回使い、目が変わる
  await toMode('2回目');
  await press(browser, '#app [data-action="chooseMode"][data-mode="easy"]');
  await decide(browser, '別のモード');
  const easy = await game(browser);
  expect.soft(easy.mode).toBe('easy');
  expect.soft(easy.left).toBe(a.left - 1);
  expect.soft(easy.reels).not.toEqual(a.reels);
  expect.soft((await shownCreated(browser)).reroll).toContain(String(easy.left));

  // 残りを使い切る（接待のまま）
  for (let i = 0; i < easy.left; i++) await reroll(browser, `使い切る${i + 1}`);
  const spent = await game(browser);
  expect.soft(spent.left).toBe(0);

  // 使い切って戻った mode：通常と超接待は押せない札（ボタンでない）で理由の1行。接待だけが押せて主ボタン
  await toMode('使い切ったあと');
  const locked = await modeShown();
  for (const c of locked) {
    const isDrawn = c.key === 'easy';
    expect.soft(c.locked, c.key).toBe(!isDrawn);
    expect.soft(c.tag, c.key).toBe(isDrawn ? 'BUTTON' : 'DIV');
    expect.soft(c.mark, c.key).toBe(isDrawn ? null : 'locked');
    expect.soft(c.primary, c.key).toBe(isDrawn);
  }
  const fromEngine = await browser.evaluate(() =>
    globalThis.Dopa.ui.game.actions().filter((x) => x.type === 'chooseMode').map((x) => x.mode));
  expect.soft(fromEngine).toEqual(['easy']);

  // 押せない札を押しても何も起きない（描き直さず、state も同じ）。札の上を本物のポインタで押す
  await browser.evaluate(() => { window.__t204state = globalThis.Dopa.ui.game.state; return true; });
  for (const key of ['normal', 'veryEasy']) {
    await markPainted(browser);
    await browser.locator(`#app [data-mode="${key}"]`).tap({ position: { x: 24, y: 16 } });
    expect.soft(await waitPainted(browser, 500), `${key}: 押すと描き直した`).toBe(null);
    expect.soft((await where(browser)).at, key).toBe('mode');
    expect.soft(await browser.evaluate(() => globalThis.Dopa.ui.game.state === window.__t204state), key).toBe(true);
  }
  expect.soft(await problems(browser)).toEqual([]);

  // 引いたときのモード（接待）なら選べて、目も回数もそのまま
  await press(browser, '#app [data-action="chooseMode"][data-mode="easy"]');
  await decide(browser, '使い切ったあと同じモード');
  const last = await game(browser);
  expect.soft(last.reels).toEqual(spent.reels);
  expect.soft(last.left).toBe(0);
  expect.soft((await shownCreated(browser)).reroll).toBe(null);

  expect.soft(await problems(browser)).toEqual([]);
  expect(net).toEqual([]);
});

// ---- T-205：階級選択と、階級の変更 ----

// 見本の画面を開く（?screen=…&preset=…。自己テストは付けない：自己テストがボタンを押した跡を残さないように）
async function openPreset(app, browser, screen, preset = null) {
  await app.open(pathOf({ screen, preset }, { selftest: false }));
  await waitReady(browser);
  const w = await where(browser);
  expect.soft(w.at, `${screen}:${preset} を開いた`).toBe(screen);
  expect.soft(w.preset, `${screen}:${preset} を開いた`).toBe(preset);
  return w;
}

// いまの進行のうち、階級に関わるもの（state と view から。画面が読むのと同じ値）
async function career(browser) {
  return browser.evaluate(() => {
    const g = globalThis.Dopa.ui.game;
    const s = g.state;
    const v = g.view();
    return {
      phase: s.phase,
      at: v.current && v.current.at ? v.current.at : null,
      weightClass: s.boxer ? s.boxer.weightClass : null,
      classChanges: s.career ? s.career.classChanges : null,
      title: s.career && s.career.title ? s.career.title : null,
      classChangeTerm: !!(s.pending && s.pending.classChangeTerm),
      boxer: s.boxer ? JSON.stringify(s.boxer) : null,
    };
  });
}

// 押す前の state を取っておく（あとで、エンジンに同じ操作を直に渡した結果と比べる）
const keepState = (browser) => browser.evaluate(() => { window.__t205state = globalThis.Dopa.ui.game.state; return true; });
const sameState = (browser) => browser.evaluate(() => globalThis.Dopa.ui.game.state === window.__t205state);
// 取っておいた state に action を直に渡した結果が、いまの state と同じか（画面がその操作だけを送ったか）
const sameAsEngine = (browser, action) => browser.evaluate((a) => {
  const out = globalThis.Dopa.engine.apply(window.__t205state, a);
  return JSON.stringify(out.state) === JSON.stringify(globalThis.Dopa.ui.game.state);
}, action);

// 階級のカード（画面の順）と、view.choices のうち選べるもの（エンジンの順）
async function weightCards(browser) {
  return browser.evaluate(() => {
    const app = document.getElementById('app');
    const g = globalThis.Dopa.ui.game;
    const choices = (g.view().choices || []);
    return {
      shown: [...app.querySelectorAll('[data-class]')].map((n) => ({
        key: n.getAttribute('data-class'),
        tag: n.tagName,
        action: n.getAttribute('data-action'),
        primary: n.hasAttribute('data-primary'),
        confirm: n.hasAttribute('data-confirm'),
        armed: n.hasAttribute('data-armed'),
        current: n.hasAttribute('data-current'),
        penalty: (n.querySelector('[data-penalty]') || {}).textContent || null,
      })),
      choices: choices.map((c) => ({ key: c.key, fit: c.fit })),
      choosable: g.actions().filter((a) => a.type === 'chooseWeightClass').map((a) => a.weightClass),
      lastIsPrimary: (() => {
        const page = app.firstElementChild;
        const last = page ? [...page.querySelectorAll('button')].pop() : null;
        return !!last && last.hasAttribute('data-primary');
      })(),
    };
  });
}

// title → … → created →「次へ」→ weight
async function toWeight(app, browser) {
  await toCreate(app, browser);
  await decide(browser, '階級選択の手前');
  const w = await press(browser, '#app [data-action="next"]');
  expect.soft(w && w.at, '抽選の結果の「次へ」のあと').toBe('weight');
  return w;
}

// T-205 の完了条件1・2・3：weight のカードは view.choices の順で、主ボタンは適性のうち軽いほう。
// カードを押すとその階級に決まって次の局面（先輩選択。いまは「準備中」）へ。「戻る」→ created
test('T-205 weight', async ({ app, browser }) => {
  const net = await guard(browser);
  await toWeight(app, browser);
  const first = await weightCards(browser);
  const keys = first.choices.map((c) => c.key);
  expect.soft(first.shown.map((c) => c.key)).toEqual(keys);
  expect.soft(first.choosable).toEqual(keys);
  expect.soft(first.shown.every((c) => c.tag === 'BUTTON' && c.action === 'chooseWeightClass')).toBe(true);
  const lightestFit = first.choices.find((c) => c.fit);
  expect.soft(first.shown.filter((c) => c.primary).map((c) => c.key)).toEqual([lightestFit && lightestFit.key]);

  // 「戻る」→ created（state は抽選の結果の局面に戻る）。もう一度「次へ」→ weight
  const back = await press(browser, '#app [data-action="back"]');
  expect.soft(back && back.at).toBe('created');
  expect.soft((await career(browser)).phase).toBe('created');
  const again = await press(browser, '#app [data-action="next"]');
  expect.soft(again && again.at).toBe('weight');

  // どのカードを押しても、その階級に決まって次の局面へ（1回押し）
  for (const key of keys) {
    await toWeight(app, browser);
    await keepState(browser);
    const next = await press(browser, `#app [data-action="chooseWeightClass"][data-class="${key}"]`);
    expect.soft(next && next.at, key).toBe('pending:seniors');
    const c = await career(browser);
    expect.soft(c.phase, key).toBe('seniors');
    expect.soft(c.weightClass, key).toBe(key);
    expect.soft(await sameAsEngine(browser, { type: 'chooseWeightClass', weightClass: key }), key).toBe(true);
  }

  expect.soft(await problems(browser)).toEqual([]);
  expect(net).toEqual([]);
});

// T-205 の完了条件3：見本 weight:single（選べる階級が2つ）でも、カードを押すと次の局面へ。「戻る」→ created
test('T-205 weight single', async ({ app, browser }) => {
  const net = await guard(browser);
  await openPreset(app, browser, 'weight', 'single');
  const cards = await weightCards(browser);
  expect.soft(cards.shown.map((c) => c.key)).toEqual(cards.choices.map((c) => c.key));
  expect.soft(cards.shown.length).toBe(2);
  const fit = cards.choices.filter((c) => c.fit).map((c) => c.key);
  expect.soft(cards.shown.filter((c) => c.primary).map((c) => c.key)).toEqual(fit.slice(0, 1));

  const back = await press(browser, '#app [data-action="back"]');
  expect.soft(back && back.at).toBe('created');

  for (const { key } of cards.choices) {
    await openPreset(app, browser, 'weight', 'single');
    const next = await press(browser, `#app [data-action="chooseWeightClass"][data-class="${key}"]`);
    expect.soft(next && next.at, key).toBe('pending:seniors');
    expect.soft((await career(browser)).weightClass, key).toBe(key);
  }

  expect.soft(await problems(browser)).toEqual([]);
  expect(net).toEqual([]);
});

// classchange の「変えない」：何も失わない（階級・変えた回数・王座・練習の倍率がそのまま。エンジンの cancel と同じ）
async function cancelKeepsAll(browser, label) {
  const before = await career(browser);
  await keepState(browser);
  const next = await press(browser, '#app [data-action="cancel"]');
  expect.soft(next && next.at, `${label}: 「変えない」で次の局面へ`).not.toBe('classchange');
  const after = await career(browser);
  expect.soft(after.phase, label).not.toBe('classChange');
  expect.soft(after.weightClass, label).toBe(before.weightClass);
  expect.soft(after.classChanges, label).toBe(before.classChanges);
  expect.soft(after.title, label).toBe(before.title);
  expect.soft(after.classChangeTerm, label).toBe(false);
  expect.soft(after.boxer, label).toBe(before.boxer);
  expect.soft(await sameAsEngine(browser, { type: 'cancel' }), label).toBe(true);
}

// いまの階級のカード（押せない札）を押しても何も起きない
async function currentCardDoesNothing(browser, label) {
  await keepState(browser);
  await markPainted(browser);
  await browser.locator('#app [data-current]').tap({ position: { x: 24, y: 16 } });
  expect.soft(await waitPainted(browser, 500), `${label}: いまの階級を押すと描き直した`).toBe(null);
  expect.soft(await sameState(browser), `${label}: いまの階級を押すと state が変わった`).toBe(true);
}

// T-205 の完了条件4・5（王座の返上を伴わないとき）：プロ転向と昇格の階級の変更。いまの階級は押せない札。
// いまと違う階級を押すと1回で変わる（2回押しでない）。「変えない」は主ボタンでいちばん下、何も失わない
test('T-205 classchange', async ({ app, browser }) => {
  const net = await guard(browser);
  for (const preset of [null, 'promote']) {
    const label = preset || 'プロ転向';
    await openPreset(app, browser, 'classchange', preset);
    const start = await career(browser);
    expect.soft(start.at, label).toBe(preset ? 'promote' : 'proDebut');
    const cards = await weightCards(browser);
    expect.soft(cards.shown.map((c) => c.key), label).toEqual(cards.choices.map((c) => c.key));
    expect.soft(cards.shown.filter((c) => c.current).map((c) => c.key), label).toEqual([start.weightClass]);
    expect.soft(cards.lastIsPrimary, `${label}: いちばん下が主ボタン`).toBe(true);
    for (const c of cards.shown) {
      const isCurrent = c.key === start.weightClass;
      expect.soft(c.tag, `${label}: ${c.key}`).toBe(isCurrent ? 'DIV' : 'BUTTON');
      expect.soft(c.confirm, `${label}: ${c.key} が2回押し`).toBe(false);
      expect.soft(c.primary, `${label}: ${c.key}`).toBe(false);
    }

    await currentCardDoesNothing(browser, label);

    // いまと違う階級を押すと、1回で変わる
    const others = cards.shown.filter((c) => c.key !== start.weightClass).map((c) => c.key);
    expect.soft(others.length, label).toBeGreaterThan(0);
    for (const key of others) {
      await openPreset(app, browser, 'classchange', preset);
      await keepState(browser);
      const next = await press(browser, `#app [data-action="chooseWeightClass"][data-class="${key}"]`);
      expect.soft(next && next.at, `${label}: ${key}`).not.toBe('classchange');
      const c = await career(browser);
      expect.soft(c.phase, `${label}: ${key}`).not.toBe('classChange');
      expect.soft(c.weightClass, `${label}: ${key}`).toBe(key);
      expect.soft(c.classChanges, `${label}: ${key}`).toBe(start.classChanges + 1);
      expect.soft(c.classChangeTerm, `${label}: ${key}`).toBe(true);
      expect.soft(await sameAsEngine(browser, { type: 'chooseWeightClass', weightClass: key }), `${label}: ${key}`).toBe(true);
    }

    // 「変えない」は何も失わない
    await openPreset(app, browser, 'classchange', preset);
    await cancelKeepsAll(browser, `${label}: 変えない`);
  }

  expect.soft(await problems(browser)).toEqual([]);
  expect(net).toEqual([]);
});

// T-205 の完了条件5（王座の返上を伴うとき）：カードは2回押し。1回目は描き直さず確かめの見た目になり、state は変わらない。
// ほかのカードを押すと確かめが移る。2回目で階級が変わり、王座を返上する。「変えない」は王座も階級も残す
test('T-205 classchange vacate', async ({ app, browser }) => {
  const net = await guard(browser);
  await openPreset(app, browser, 'classchange', 'vacate');
  const start = await career(browser);
  expect.soft(start.at).toBe('titleVacate');
  expect.soft(typeof start.title === 'string' && start.title.length > 0, `王座: ${start.title}`).toBe(true);
  const armedText = await browser.evaluate(() => globalThis.Dopa.ui.classchangeText.armed);
  const cards = await weightCards(browser);
  expect.soft(cards.lastIsPrimary, 'いちばん下が主ボタン').toBe(true);
  const others = cards.shown.filter((c) => c.key !== start.weightClass);
  expect.soft(others.length).toBeGreaterThan(1);
  for (const c of others) expect.soft(c.confirm, `${c.key} が2回押しでない`).toBe(true);

  await currentCardDoesNothing(browser, '王座の返上');

  const [a, b] = others.map((c) => c.key);
  const sel = (key) => `#app [data-action="chooseWeightClass"][data-class="${key}"]`;
  const tapOnce = async (key, label) => {
    await markPainted(browser);
    await browser.locator(sel(key)).tap();
    expect.soft(await waitPainted(browser, 500), `${label}: 1回目で描き直した`).toBe(null);
    expect.soft(await sameState(browser), `${label}: 1回目で state が変わった`).toBe(true);
  };

  // 1回目：a が確かめの見た目になる（カードの下の1行が確かめの文に替わる）
  await keepState(browser);
  await tapOnce(a, `${a} の1回目`);
  let now = await weightCards(browser);
  expect.soft(now.shown.filter((c) => c.armed).map((c) => c.key)).toEqual([a]);
  expect.soft(now.shown.find((c) => c.key === a).penalty).toBe(armedText);

  // ほかのカード b を押す：確かめが b に移り、a はもとの1行に戻る
  await tapOnce(b, `${b} の1回目`);
  now = await weightCards(browser);
  expect.soft(now.shown.filter((c) => c.armed).map((c) => c.key)).toEqual([b]);
  expect.soft(now.shown.find((c) => c.key === a).penalty).toBe(cards.shown.find((c) => c.key === a).penalty);
  expect.soft((await career(browser)).title).toBe(start.title);

  // b の2回目：階級が変わり、王座を返上する
  const next = await press(browser, sel(b));
  expect.soft(next && next.at).not.toBe('classchange');
  const changed = await career(browser);
  expect.soft(changed.weightClass).toBe(b);
  expect.soft(changed.classChanges).toBe(start.classChanges + 1);
  expect.soft(changed.title).toBe(null);
  expect.soft(await sameAsEngine(browser, { type: 'chooseWeightClass', weightClass: b })).toBe(true);

  // 「変えない」は何も失わない（王座も残る）
  await openPreset(app, browser, 'classchange', 'vacate');
  await cancelKeepsAll(browser, '王座の返上: 変えない');

  expect.soft(await problems(browser)).toEqual([]);
  expect(net).toEqual([]);
});
