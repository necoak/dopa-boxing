// 画面の流れのテスト（T-203 から。T-218 で通しに伸ばす。D-042。持ち主：e2e）
// 本物のエンジンで、ボタンを押して画面が移るかを確かめる（docs/backlog.md M2 の【動き】の条件）。
//
// 1. 'flow walk'：title から主ボタン（[data-primary]）を押し続け、通った画面を記録して、結果カード（result）に着くまで進む。
//    画面の記録は、画面名（#app[data-screen]）。画面のない局面に来たとき（進行が state を捨てて title に戻し、
//    #app[data-screen-unknown="局面の名前"] を立てる。T-217 で「準備中」の受け皿を消したあと）は 'lost:局面の名前' と記録し、そこで止める。
//    同じ画面が続く移り変わり（練習の1期＝1タップなど）は、押すたびに #app の中身が描き直されたことで1歩と数え、
//    比べるときは続いた同じ名前を1つにまとめる（squash）
// 2. そのほかのテストは、タスクごとの【動き】の条件（テスト名の頭にタスクの番号）
//
// ページは ?seed=N で開き、同じ道を通るようにする（T-203 の完了条件2）。自己テスト（?selftest）は起動のときだけ走るので付けない
import { test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { PAGE, guard, pathOf, waitReady } from './support.mjs';

const SEED = 1;

// 主ボタンを押し続けて通る画面（あとの回はここを伸ばす）
// gymrank（序列の発表）は押さずに待つ：タップなしで次へ進む（T-207 の完了条件6）。主ボタンを押すと、自動で進むのと競る
// practice（練習）は「スピン」を1回押すと、同じ画面のまま止まったリールを見せ（.screen[data-busy]）、タップなしで次の期へ進む
// （T-208 の完了条件6）。見せている間は押さずに描き直されるのを待つ（押すと、自動で移った先の主ボタンを押してしまうことがある）。
// 練習の期は何度も続くので、比べるときは squash で1つにまとめる。シード1では、練習の途中で序列の発表（局面 rankAnnounce）が
// もう一度入る。
// fight（試合）は、練習の止まったリールを見せ終えたあと、そのスピンに試合があれば出る（T-211）。タップなしで次へ進む試合
// （.screen[data-auto-ms]）は押さずに待つ。王座に挑む試合は止まるので、主ボタン「次へ」を押す。シード1の高校の期は毎期アマの大会がある
// 知らせの3画面（T-212）：高校を終えると milestone（節目のまとめ）→ protest（プロテスト。シード1は合格）→ milestone →
// classchange（階級の変更）→ プロの練習と試合 → promote（昇格）→ milestone → 練習と試合が続き、advice（引退勧告）に着く。
// 知らせの3画面は主ボタン「次へ」で次の画面へ進む（T-212 の完了条件2。'T-212 notice next' でも1画面ずつ見る）
// T-214 から：advice の主ボタンは「断って続ける」、titlechoice（王座を獲ったあとの選択）の主ボタンは「防衛戦に出る」。
// シード1は、王座に挑む試合（止まる試合。STOP_FIGHTS 回）で国内王座を獲り、防衛と勧告を断り続けて、年齢上限の引退で結果カード（result。T-215）に着く。
// 結果カードの主ボタン「もう一度遊ぶ」は mode へ戻るので、歩くのは result に着いたところで止める（END_SCREENS）
const WALK = ['title', 'mode', 'create', 'created', 'weight', 'seniors', 'gym', 'gymrank', 'practice', 'fight', 'gymrank',
  'practice', 'fight', 'practice', 'fight', 'practice', 'fight', 'practice', 'fight', 'practice', 'fight',
  'milestone', 'protest', 'milestone', 'classchange', 'practice', 'fight', 'promote', 'milestone',
  ...Array(14).fill(['practice', 'fight']).flat(),
  'advice', 'practice', 'fight', 'promote', 'practice', 'fight', 'injury', 'titlechoice', 'practice', 'titlechoice',
  'practice', 'fight', 'promote', 'practice', 'fight', 'titlechoice', 'practice', 'fight', 'titlechoice', 'practice', 'fight',
  'practice', 'fight', 'advice', 'practice', 'fight', 'titlechoice', 'practice', 'fight', 'advice', 'practice', 'fight',
  'practice', 'fight', 'advice', 'practice', 'fight', 'titlechoice', 'practice', 'fight', 'advice', 'practice', 'fight',
  'practice', 'fight', 'promote', 'practice', 'fight', 'milestone', 'advice', 'practice', 'fight', 'advice', 'practice', 'fight',
  'result'];
// 歩くのを止める画面（画面のない局面 'lost:局面' に来たときも止める）
const END_SCREENS = ['result'];
// 主ボタン「次へ」で進めた、王座に挑む試合（.screen[data-challenge]。T-211 の完了条件4）の数。ほかの試合はタップなしで進む
const STOP_FIGHTS = 3;
const WAIT_SCREENS = ['gymrank'];

// 押してから次の画面が描かれるまで待つ長さと、歩く歩数の上限（終わらない流れで止まらないように）
const MOVE_MS = 10_000;
const MAX_STEPS = 200;

// いまの画面（画面名、または画面のない局面に来て title に戻されたなら 'lost:局面の名前'）と、準備の印
async function where(browser) {
  return browser.evaluate(() => {
    const app = document.getElementById('app');
    const html = document.documentElement;
    const screen = app ? app.getAttribute('data-screen') : null;
    const unknown = app && app.hasAttribute('data-screen-unknown') ? app.getAttribute('data-screen-unknown') : null;
    return {
      at: unknown !== null ? `lost:${unknown}` : screen,
      unknown,
      ready: html.getAttribute('data-ready'),
      error: html.getAttribute('data-error'),
      preset: html.hasAttribute('data-preset') ? html.getAttribute('data-preset') : null,
      primaries: document.querySelectorAll('#app [data-primary]').length,
      busy: !!document.querySelector('#app > .screen[data-busy]'),
      // タップなしで進む画面の待ち時間（.screen[data-auto-ms]。なければ 0）
      auto: Number((document.querySelector('#app > .screen[data-auto-ms]') || { getAttribute: () => 0 }).getAttribute('data-auto-ms')) || 0,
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

// 見せている間の中身（#app > .screen[data-busy]）がなくなるまで、押さずに待って、いまの画面を返す。なくならなければ null。
// 「印を付けてから待つ」と、印を付ける前に移ってしまったときに取りこぼすので、見せている間の印が消えたことで見る
async function waitNotBusy(browser, timeoutMs = MOVE_MS) {
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    const done = await browser.evaluate(() => !document.querySelector('#app > .screen[data-busy]')
      && document.documentElement.getAttribute('data-ready') !== null);
    if (done) return where(browser);
    await new Promise((r) => setTimeout(r, 25));
  }
  return null;
}

// 練習の「スピン」のあと：見せている間が終わるまで待ち、試合の画面（タップなしで進むもの）が出たら、それも押さずに去るまで待つ
// （T-211。1期＝1タップ）。返すのは着いた所（where）に、試合の画面を通ったか（fight）を足したもの。進まなければ null
async function afterSpin(browser, timeoutMs = MOVE_MS) {
  const w = await waitNotBusy(browser, timeoutMs);
  if (!w) return null;
  if (w.at !== 'fight' || !w.auto) return { ...w, fight: w.at === 'fight' };
  const left = await waitLeave(browser, 'fight', timeoutMs);
  if (left.ms === null) return null;
  return { ...(await where(browser)), fight: true };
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
  let autoFights = 0;
  const stopFights = [];
  for (let step = 0; step < MAX_STEPS && !END_SCREENS.includes(path[path.length - 1]) && !path[path.length - 1].startsWith('lost:'); step++) {
    const here = await where(browser);
    if (here.ready !== '1') {
      notes.push(`${here.at}: 描けていない（data-ready=${here.ready}、${here.error}）`);
      break;
    }
    if (here.primaries !== 1) {
      notes.push(`${here.at}: 主ボタンが ${here.primaries} 個`);
      break;
    }
    if (here.busy) {
      // 見せている間（練習の止まったリール）：押さずに、描き直されるのを待つ
      const next = await waitNotBusy(browser, MOVE_MS);
      if (!next) {
        notes.push(`${here.at}: 見せている間のまま ${MOVE_MS / 1000} 秒待っても進まない`);
        break;
      }
      path.push(next.at);
      continue;
    }
    if (WAIT_SCREENS.includes(here.at) || (here.at === 'fight' && here.auto)) {
      // 序列の発表と、タップなしで進む試合：押さずに待つ
      if (here.at === 'fight') autoFights++;
      const left = await waitLeave(browser, here.at, MOVE_MS);
      if (left.ms === null) {
        notes.push(`${here.at}: タップなしで ${MOVE_MS / 1000} 秒待っても進まない`);
        break;
      }
      path.push(left.at);
      continue;
    }
    if (here.at === 'fight') {
      // 止まる試合：王座に挑む試合のはず（T-211 の完了条件4）
      stopFights.push(await browser.evaluate(() => {
        const page = document.querySelector('#app > .screen');
        return `${page.getAttribute('data-kind')}${page.hasAttribute('data-challenge') ? ':challenge' : ''}`;
      }));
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
  // シード1の道の試合（高校のアマの大会と、プロのふつうの試合）は、どれもタップなしで進んだ（T-211 の完了条件3）
  expect.soft(autoFights, 'タップなしで進んだ試合の数').toBe(WALK.filter((x) => x === 'fight').length - STOP_FIGHTS);
  expect.soft(stopFights.length, `「次へ」で進めた試合の数（${stopFights}）`).toBe(STOP_FIGHTS);
  expect.soft(stopFights.filter((x) => !x.endsWith(':challenge')), '「次へ」で進めた試合のうち、王座に挑む試合でないもの').toEqual([]);
  // 着いた結果カードの印（T-215 から）。画面のない局面の印がない
  const end = await where(browser);
  expect.soft(end.ready).toBe('1');
  expect.soft(end.preset).toBe(null);
  expect.soft(end.unknown, '画面のない局面でない').toBe(null);
  // 着いた局面と終わり方（T-214 から。断り続けた選手の結果。年齢上限の引退は勇退の画面を通らない：T-215 の完了条件1・6）
  expect.soft(await browser.evaluate(() => {
    const s = globalThis.Dopa.ui.game.state;
    return `${s.phase}/${s.result ? s.result.ending : null}`;
  }), '着いた局面と終わり方').toBe('result/ageLimit');
  // 結果カードの主ボタン「もう一度遊ぶ」→ mode（新しいゲーム。T-215 の完了条件5）
  if (end.at === 'result') {
    const before = await browser.evaluate(() => { window.__walkEnd = globalThis.Dopa.ui.game.state; return true; });
    expect.soft(before).toBe(true);
    const again = await press(browser, '#app [data-primary]');
    expect.soft(again && again.at, '「もう一度遊ぶ」のあと').toBe('mode');
    expect.soft(await browser.evaluate(() => {
      const s = globalThis.Dopa.ui.game.state;
      return { phase: s ? s.phase : null, fresh: !!s && s !== window.__walkEnd, result: !!(s && s.result) };
    }), '「もう一度遊ぶ」のあとの state（新しいゲーム）').toEqual({ phase: 'mode', fresh: true, result: false });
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
// （完了条件4 の「準備中」の「タイトルへ」は、T-217 で受け皿を消したので確かめない）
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
// カードを押すとその階級に決まって次の局面（先輩選択。T-206 から画面 seniors）へ。「戻る」→ created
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
    expect.soft(next && next.at, key).toBe('seniors');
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
    expect.soft(next && next.at, key).toBe('seniors');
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

// ---- T-206：先輩選択（200人。D-072） ----

// いまの先輩選択の画面（カードは画面の順。選んだ印は aria-pressed、押せない見た目は aria-disabled）
async function seniorsNow(browser) {
  return browser.evaluate(() => {
    const D = globalThis.Dopa;
    const app = document.getElementById('app');
    const g = D.ui.game;
    const list = app.querySelector('[data-senior-list]');
    const cards = [...app.querySelectorAll('[data-senior]')];
    const idOf = (c) => c.getAttribute('data-senior');
    const on = app.querySelector('[data-sort-bar] [aria-pressed="true"]');
    const page = app.firstElementChild;
    const last = page ? [...page.querySelectorAll('button')].pop() : null;
    return {
      at: app.getAttribute('data-screen'),
      phase: g.state ? g.state.phase : null,
      max: D.config.seniors.max,
      maxBoxers: D.config.storage.maxBoxers,
      order: cards.map(idOf),
      picked: cards.filter((c) => c.getAttribute('aria-pressed') === 'true').map(idOf),
      disabled: cards.filter((c) => c.getAttribute('aria-disabled') === 'true').map(idOf),
      pickedNames: [...app.querySelectorAll('[data-picked] [data-picked-id]')].map((n) => n.getAttribute('data-picked-id')),
      total: (app.querySelector('[data-total]') || {}).textContent || null,
      go: (app.querySelector('[data-primary]') || {}).textContent || null,
      primaries: app.querySelectorAll('[data-primary]').length,
      lastIsPrimary: !!last && last.hasAttribute('data-primary'),
      empty: !!app.querySelector('[data-empty]'),
      sortKeys: [...app.querySelectorAll('[data-sort-bar] [data-sort]')].map((b) => b.getAttribute('data-sort')),
      sort: on ? { key: on.getAttribute('data-sort'), dir: on.getAttribute('data-dir') } : null,
      stats: D.ui.seniorsStats ? Object.assign({}, D.ui.seniorsStats) : null,
      scrollTop: list ? list.scrollTop : null,
      choices: (g.view().choices || []).map((c) => c.id),
    };
  });
}

// ids を選んだときの「合計 +N%」（エンジンに chooseSeniors を直に渡した view の seniorBonus。0人ならいまの view）
const expectedTotal = (browser, ids) => browser.evaluate((list) => {
  const D = globalThis.Dopa;
  const g = D.ui.game;
  let v = g.view();
  if (list.length) {
    const out = D.engine.apply(g.state, { type: 'chooseSeniors', ids: list });
    if ((out.events || []).some((e) => e && e.type === 'rejected')) return 'エンジンが断った';
    v = D.engine.view(out.state);
  }
  return D.ui.seniorsCards.signedPct(v.seniorBonus);
}, ids);

const seniorsText = (browser) => browser.evaluate(() => {
  const t = globalThis.Dopa.ui.seniorsText;
  return { goNone: t.goNone, go: [1, 2, 3].map((n) => t.go(n)) };
});

const sel206 = (id) => `#app [data-senior="${id}"]`;

// カードを押す（一覧は描き直さない：#app の中身は替わらない）
async function tapCard(browser, id, label) {
  await markPainted(browser);
  await browser.locator(sel206(id)).tap();
  expect.soft(await waitPainted(browser, 300), `${label}: カードを押すと画面ごと描き直した`).toBe(null);
}

// 見えている所を指で押す（押せない見た目〔aria-disabled〕のカードや、動かしたあとの一覧のカードを、その場所で押す）
// 押す前に、その場所にそのカードが見えている（ほかの物に隠れていない）ことを確かめる。見えていなければ押さない
async function tapAtCenter(browser, selector) {
  const p = await browser.evaluate((s) => {
    const el = document.querySelector(s);
    const b = el.getBoundingClientRect();
    const x = Math.round((b.left + b.right) / 2);
    const y = Math.round((b.top + b.bottom) / 2);
    const hit = document.elementFromPoint(x, y);
    return { x, y, visible: !!hit && el.contains(hit) };
  }, selector);
  expect.soft(p.visible, `${selector} がその場所に見えていない（押さない）`).toBe(true);
  if (!p.visible) return;
  await browser.mouse.move(p.x, p.y);
  await browser.mouse.down();
  await browser.mouse.up();
}

// T-206 の完了条件3・4：カードを押すと選ばれ、もう一度で外れる。上限（config.seniors.max）の次は選べない。
// 選ぶたびに合計（view の seniorBonus）が変わる。主ボタンの言い方。押すと次の局面へ。「戻る」→ weight
test('T-206 seniors pick', async ({ app, browser }) => {
  const net = await guard(browser);
  await openPreset(app, browser, 'seniors', 'three');
  const text = await seniorsText(browser);
  expect.soft(text.goNone).toBe('先輩なしで進む');
  text.go.forEach((g, i) => expect.soft(g, '主ボタンに人数が入る').toContain(String(i + 1)));
  const start = await seniorsNow(browser);
  expect.soft(start.order.length).toBe(5);
  expect.soft(start.max).toBe(3);
  expect.soft(start.picked.length, '見本で選んである人数').toBe(start.max);
  expect.soft([...start.pickedNames].sort()).toEqual([...start.picked].sort());
  expect.soft(start.total).toBe(await expectedTotal(browser, start.pickedNames));
  expect.soft(start.go).toBe(text.go[start.max - 1]);
  expect.soft(start.lastIsPrimary, 'いちばん下が主ボタン').toBe(true);
  const others = start.order.filter((id) => !start.picked.includes(id));
  expect.soft(start.disabled, '上限まで選ぶと、ほかは押せない見た目').toEqual(others);

  // 上限：選んでいないカードを押しても選べない（state も合計も変わらない）。
  // 押せない見た目のカードは tap（押せるようになるまで待つ）でなく、一覧を動かして見せてから、その場所を指で押す
  await browser.evaluate((q) => { document.querySelector(q).scrollIntoView({ block: 'nearest' }); return true; }, sel206(others[0]));
  await keepState(browser);
  await markPainted(browser);
  await tapAtCenter(browser, sel206(others[0]));
  expect.soft(await waitPainted(browser, 300), '上限で押すと描き直した').toBe(null);
  let s = await seniorsNow(browser);
  expect.soft(s.picked, '上限の次は選べない').toEqual(start.picked);
  expect.soft(s.total).toBe(start.total);
  expect.soft(await sameState(browser)).toBe(true);

  // もう一度押すと外れる。合計が変わり、主ボタンの言い方が人数に合う。押せない見た目が消える
  const off = start.picked[0];
  await tapCard(browser, off, '外す');
  s = await seniorsNow(browser);
  expect.soft(s.picked).toEqual(start.picked.filter((id) => id !== off));
  expect.soft(s.pickedNames.includes(off)).toBe(false);
  expect.soft(s.total).toBe(await expectedTotal(browser, s.pickedNames));
  expect.soft(s.total, '外すと合計が変わる').not.toBe(start.total);
  expect.soft(s.go).toBe(text.go[1]);
  expect.soft(s.disabled).toEqual([]);
  expect.soft(s.stats && s.stats.lastOp).toBe('unpick');

  // また押すと選ばれる
  await tapCard(browser, off, '選び直す');
  s = await seniorsNow(browser);
  expect.soft([...s.picked].sort()).toEqual([...start.picked].sort());
  expect.soft(s.total).toBe(await expectedTotal(browser, s.pickedNames));
  expect.soft(s.go).toBe(text.go[2]);
  expect.soft(s.stats && s.stats.lastOp).toBe('pick');

  // 全部外す →「先輩なしで進む」、合計はいまの view の値
  for (const id of start.picked) await tapCard(browser, id, `${id} を外す`);
  s = await seniorsNow(browser);
  expect.soft(s.picked).toEqual([]);
  expect.soft(s.pickedNames).toEqual([]);
  expect.soft(s.go).toBe(text.goNone);
  const none = await expectedTotal(browser, []);
  expect.soft(s.total).toBe(none);

  // 1人選ぶ → 合計が変わる
  const one = start.order[start.order.length - 1];
  await tapCard(browser, one, '1人選ぶ');
  s = await seniorsNow(browser);
  expect.soft(s.picked).toEqual([one]);
  expect.soft(s.total).toBe(await expectedTotal(browser, [one]));
  expect.soft(s.total, '選ぶと合計が変わる').not.toBe(none);
  expect.soft(s.go).toBe(text.go[0]);

  // 主ボタン → 次の局面（ジム選択）。エンジンに chooseSeniors を直に渡したのと同じ
  await keepState(browser);
  const next = await press(browser, '#app [data-primary]');
  expect.soft(next && next.at).toBe('gym');
  expect.soft(await browser.evaluate(() => globalThis.Dopa.ui.game.state.phase)).toBe('gym');
  expect.soft(await sameAsEngine(browser, { type: 'chooseSeniors', ids: [one] })).toBe(true);

  // 3人のまま進む
  await openPreset(app, browser, 'seniors', 'three');
  await keepState(browser);
  const picks = (await seniorsNow(browser)).pickedNames;
  const next3 = await press(browser, '#app [data-primary]');
  expect.soft(next3 && next3.at).toBe('gym');
  expect.soft(await sameAsEngine(browser, { type: 'chooseSeniors', ids: picks })).toBe(true);

  // 「戻る」→ weight
  await openPreset(app, browser, 'seniors', 'three');
  const back = await press(browser, '#app [data-action="back"]');
  expect.soft(back && back.at).toBe('weight');
  expect.soft(await browser.evaluate(() => globalThis.Dopa.ui.game.state.phase)).toBe('weightClass');

  expect.soft(await problems(browser)).toEqual([]);
  expect(net).toEqual([]);
});

// T-206 の完了条件4・5：保存した選手が0人でも画面を出す。「先輩なしで進む」→ 次の局面、「戻る」→ weight
test('T-206 seniors empty', async ({ app, browser }) => {
  const net = await guard(browser);
  await openPreset(app, browser, 'seniors', null);
  const s = await seniorsNow(browser);
  expect.soft(s.empty).toBe(true);
  expect.soft(s.order).toEqual([]);
  expect.soft(s.go).toBe('先輩なしで進む');
  expect.soft(s.primaries).toBe(1);
  expect.soft(s.lastIsPrimary).toBe(true);
  await keepState(browser);
  const next = await press(browser, '#app [data-primary]');
  expect.soft(next && next.at).toBe('gym');
  expect.soft(await sameAsEngine(browser, { type: 'chooseSeniors', ids: [] })).toBe(true);

  await openPreset(app, browser, 'seniors', null);
  const back = await press(browser, '#app [data-action="back"]');
  expect.soft(back && back.at).toBe('weight');

  expect.soft(await problems(browser)).toEqual([]);
  expect(net).toEqual([]);
});

// seniors:full の形：動かない所（見出し・並べ替え・合計・主ボタン）の位置と、一覧の動き、最後のカード
async function fullLayout(browser) {
  return browser.evaluate(() => {
    const app = document.getElementById('app');
    const box = (s) => {
      const el = app.querySelector(s);
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return { top: Math.round(b.top * 10) / 10, bottom: Math.round(b.bottom * 10) / 10 };
    };
    const list = app.querySelector('[data-senior-list]');
    const cards = list.querySelectorAll('[data-senior]');
    const last = cards[cards.length - 1];
    const lr = list.getBoundingClientRect();
    const cr = last.getBoundingClientRect();
    const hit = document.elementFromPoint((cr.left + cr.right) / 2, (cr.top + cr.bottom) / 2);
    return {
      innerHeight,
      pageScroll: document.scrollingElement.scrollHeight - innerHeight,
      fixed: {
        back: box('[data-action="back"]'),
        sort: box('[data-sort-bar]'),
        sum: box('[data-summary]'),
        go: box('[data-primary]'),
      },
      scrollTop: list.scrollTop,
      maxScroll: list.scrollHeight - list.clientHeight,
      lastId: last.getAttribute('data-senior'),
      lastInList: cr.top >= lr.top - 0.5 && cr.bottom <= lr.bottom + 0.5,
      lastHit: !!hit && last.contains(hit),
    };
  });
}

// 一覧の上で指を回して（ホイール）動かす。to='bottom' / 'top' / 数（その位置を超えるまで）
async function scrollList(browser, to) {
  const c = await browser.evaluate(() => {
    const b = document.querySelector('#app [data-senior-list]').getBoundingClientRect();
    return { x: Math.round((b.left + b.right) / 2), y: Math.round((b.top + b.bottom) / 2) };
  });
  await browser.mouse.move(c.x, c.y);
  const read = () => browser.evaluate(() => {
    const l = document.querySelector('#app [data-senior-list]');
    return { top: l.scrollTop, max: l.scrollHeight - l.clientHeight };
  });
  // ホイールの動きは少し遅れて止まる（WebKit）。位置が3回続けて同じになるまで待つ
  const settled = async () => {
    let last = await read();
    for (let same = 0, i = 0; same < 3 && i < 40; i++) {
      await new Promise((res) => setTimeout(res, 50));
      const r = await read();
      same = r.top === last.top && r.max === last.max ? same + 1 : 0;
      last = r;
    }
    return last;
  };
  let r = await settled();
  for (let i = 0; i < 200; i++) {
    const done = to === 'bottom' ? r.top >= r.max - 1 : to === 'top' ? r.top <= 0 : r.top >= to;
    if (done) break;
    await browser.mouse.wheel(0, to === 'top' ? -1500 : 1500);
    r = await settled();
  }
  return r;
}

// ページの中で、カードを押して（click）描き直し（配置の計算まで）にかかった時間を performance.now() で測る
const clickTime = (browser, id) => browser.evaluate((s) => {
  const el = document.querySelector(s);
  const t = performance.now();
  el.click();
  void document.getElementById('app').offsetHeight;
  return Math.round((performance.now() - t) * 10) / 10;
}, sel206(id));

const LIMIT_MS = 500;
const round = (v) => (typeof v === 'number' ? Math.round(v * 10) / 10 : v);

// T-206 の完了条件6・7：seniors:full（200人）。一覧だけが中で縦に動き、見出し・並べ替え・合計・主ボタンは動かない。
// 一番下まで動かすと最後のカードが見えて押せる。選んだあとに動かしても印と合計が残る。
// 初めて描く・選ぶ・外すの時間が、ページの中で測ってそれぞれ500ms以内（測った値はテストの出力に残す）
test('T-206 seniors full', async ({ app, browser }) => {
  const net = await guard(browser);
  await openPreset(app, browser, 'seniors', 'full');
  const s0 = await seniorsNow(browser);
  expect.soft(s0.order.length, '上限の人数').toBe(s0.maxBoxers);
  expect.soft(s0.maxBoxers).toBe(200);
  expect.soft(s0.picked).toEqual([]);
  expect.soft(s0.stats && s0.stats.cards).toBe(200);
  expect.soft(s0.stats && s0.stats.listRenders, '初めて描くとき、一覧を並べるのは1度').toBe(1);
  const times = { firstMs: round(s0.stats && s0.stats.firstMs) };

  const a = await fullLayout(browser);
  expect.soft(a.pageScroll, 'ページ全体は動かない').toBeLessThanOrEqual(0);
  expect.soft(a.maxScroll, '一覧が中で縦に動く').toBeGreaterThan(0);
  for (const [k, b] of Object.entries(a.fixed)) {
    expect.soft(b && b.top >= 0 && b.bottom <= a.innerHeight, `${k} が画面の中に見えている（${JSON.stringify(b)}）`).toBe(true);
  }

  // 一番下まで動かす：動かない所はそのまま。最後のカードが一覧の中に見え、その場所で押せる
  const bottom = await scrollList(browser, 'bottom');
  expect.soft(bottom.top, '一番下まで動いた').toBeGreaterThanOrEqual(bottom.max - 1);
  const b = await fullLayout(browser);
  expect.soft(b.fixed, '一覧を動かしても、見出し・並べ替え・合計・主ボタンは動かない').toEqual(a.fixed);
  expect.soft(b.lastId).toBe(s0.order[s0.order.length - 1]);
  expect.soft(b.lastInList, '最後のカードが一覧の中に見えている').toBe(true);
  expect.soft(b.lastHit, '最後のカードの真ん中を押すと、そのカードに当たる').toBe(true);
  await markPainted(browser);
  await tapAtCenter(browser, sel206(b.lastId));
  expect.soft(await waitPainted(browser, 300), '最後のカードを押すと画面ごと描き直した').toBe(null);
  let s = await seniorsNow(browser);
  expect.soft(s.picked, '最後のカードが選べた').toEqual([b.lastId]);
  expect.soft(s.pickedNames).toEqual([b.lastId]);
  expect.soft(s.total).toBe(await expectedTotal(browser, [b.lastId]));
  expect.soft(s.scrollTop, `押しても一覧の位置は変わらない（押す前 ${b.scrollTop}／一番下 ${b.maxScroll}）`).toBe(b.scrollTop);
  expect.soft(s.stats && s.stats.lastOp).toBe('pick');
  times.pickLastMs = round(s.stats && s.stats.lastMs);
  const total1 = s.total;

  // 一番上へ戻す：印・合計・選んだ先輩の名前は残る
  await scrollList(browser, 'top');
  s = await seniorsNow(browser);
  expect.soft(s.scrollTop).toBe(0);
  expect.soft(s.picked, '一覧を動かしても印が残る').toEqual([b.lastId]);
  expect.soft(s.pickedNames).toEqual([b.lastId]);
  expect.soft(s.total, '一覧を動かしても合計が残る').toBe(total1);

  // 上のカードも選び、真ん中あたりまで動かす：2人の印と合計が残る
  const first = s0.order[0];
  await tapCard(browser, first, '上のカード');
  s = await seniorsNow(browser);
  const total2 = s.total;
  expect.soft(total2).toBe(await expectedTotal(browser, s.pickedNames));
  times.pickFirstMs = round(s.stats && s.stats.lastMs);
  // 選んだ先輩の名前が増えると合計の欄の高さが変わることがあるので、動かす前の位置と比べる
  const beforeMid = (await fullLayout(browser)).fixed;
  const mid = await scrollList(browser, Math.round(bottom.max / 2));
  expect.soft(mid.top).toBeGreaterThan(0);
  s = await seniorsNow(browser);
  expect.soft([...s.picked].sort()).toEqual([b.lastId, first].sort());
  expect.soft(s.pickedNames).toEqual([b.lastId, first]);
  expect.soft(s.total).toBe(total2);
  expect.soft((await fullLayout(browser)).fixed, '真ん中まで動かしても、動かない所はそのまま').toEqual(beforeMid);

  // 外す（指で押す）
  await tapCard(browser, first, '上のカードを外す');
  s = await seniorsNow(browser);
  expect.soft(s.picked).toEqual([b.lastId]);
  expect.soft(s.total).toBe(total1);
  expect.soft(s.stats && s.stats.lastOp).toBe('unpick');
  times.unpickMs = round(s.stats && s.stats.lastMs);

  // ページの中で、押す（click）前後を performance.now() で測る（画面が残す値とは別に）
  const third = s0.order[1];
  times.clickPickMs = await clickTime(browser, third);
  times.clickUnpickMs = await clickTime(browser, third);
  s = await seniorsNow(browser);
  expect.soft(s.picked).toEqual([b.lastId]);
  expect.soft(s.stats && s.stats.listRenders, '選ぶ・外すでは一覧を並べ直さない').toBe(1);

  const dims = await browser.evaluate(() => `${innerWidth}x${innerHeight}`);
  console.log(`T-206 時間 ${browser.name} ${dims}: ${JSON.stringify(times)}`);
  for (const [k, v] of Object.entries(times)) {
    expect.soft(typeof v === 'number' && v >= 0 && v <= LIMIT_MS, `${k} = ${v}ms（${LIMIT_MS}ms 以内）`).toBe(true);
  }

  expect.soft(await problems(browser)).toEqual([]);
  expect(net).toEqual([]);
});

// 並べ替えの値（企画書17節の5つ。view.choices と保存の記録から。大きいほど「高い・多い・新しい」）
const sortValues = (browser, key) => browser.evaluate((k) => {
  const D = globalThis.Dopa;
  const g = D.ui.game;
  const byId = {};
  (g.view().choices || []).forEach((c) => { byId[c.id] = c; });
  const rec = {};
  (g.saved || []).forEach((r) => { rec[r.id] = r; });
  const ranks = (D.config.ranks || []).map((r) => r.rank);
  const best = ['none', 'ranked'].concat((D.config.career.titles || []).map((t) => t.key));
  const value = (id) => {
    const c = byId[id];
    if (k === 'rank') return ranks.length - ranks.indexOf(c.rank);
    if (k === 'best') return best.indexOf(c.bestTitle);
    if (k === 'defenses') return c.defenses || 0;
    if (k === 'created') return rec[id] ? rec[id].createdAt : null;
    return c.bonus;
  };
  return [...document.querySelectorAll('#app [data-senior]')].map((n) => value(n.getAttribute('data-senior')));
}, key);

const ordered = (vals, desc) => vals.every((v, i) => i === 0 || (desc ? !(v > vals[i - 1]) : !(v < vals[i - 1])));

// T-206 の完了条件9：並べ替えは5つ（評価、最高位、防衛回数、作成日、ボーナス）。最初はボーナスの高い順。
// 押すと順が変わり、押し直すと逆の順。押しても選んだ印と合計は残る（seniors:full。1回の並べ替えも500ms以内を見る）
test('T-206 seniors sort', async ({ app, browser }) => {
  const net = await guard(browser);
  await openPreset(app, browser, 'seniors', 'full');
  const s0 = await seniorsNow(browser);
  expect.soft([...s0.sortKeys].sort()).toEqual(['best', 'bonus', 'created', 'defenses', 'rank']);
  expect.soft(s0.sort, '最初はボーナスの高い順').toEqual({ key: 'bonus', dir: 'desc' });
  expect.soft(ordered(await sortValues(browser, 'bonus'), true), '最初の並びがボーナスの高い順').toBe(true);
  const initial = s0.order;

  // 2人選んでおく
  await tapCard(browser, initial[0], '1人目');
  await tapCard(browser, initial[2], '2人目');
  const picked = await seniorsNow(browser);
  const keep = { picked: [...picked.picked].sort(), names: picked.pickedNames, total: picked.total };
  expect.soft(keep.picked.length).toBe(2);
  let renders = picked.stats.listRenders;
  const times = {};

  const pressSort = async (key, dir, label) => {
    await markPainted(browser);
    await browser.locator(`#app [data-sort-bar] [data-sort="${key}"]`).tap();
    expect.soft(await waitPainted(browser, 300), `${label}: 画面ごと描き直した`).toBe(null);
    const s = await seniorsNow(browser);
    expect.soft(s.sort, label).toEqual({ key, dir });
    expect.soft(ordered(await sortValues(browser, key), dir === 'desc'), `${label}: 並び`).toBe(true);
    expect.soft([...s.picked].sort(), `${label}: 選んだ印が残る`).toEqual(keep.picked);
    expect.soft(s.pickedNames, `${label}: 選んだ先輩の名前が残る`).toEqual(keep.names);
    expect.soft(s.total, `${label}: 合計が残る`).toBe(keep.total);
    expect.soft(s.order.length, label).toBe(initial.length);
    expect.soft(s.stats.lastOp, label).toBe('sort');
    expect.soft(s.stats.listRenders, `${label}: 一覧を並べるのは1度`).toBe(renders + 1);
    renders = s.stats.listRenders;
    times[`${key}-${dir}`] = round(s.stats.lastMs);
    return s.order;
  };

  for (const key of ['rank', 'best', 'defenses', 'created', 'bonus']) {
    const desc = await pressSort(key, 'desc', `${key} を押す`);
    if (key === 'bonus') expect.soft(desc, 'ボーナスに戻すと最初の並び').toEqual(initial);
    const asc = await pressSort(key, 'asc', `${key} を押し直す`);
    expect.soft(asc, `${key} を押し直すと逆の順`).toEqual([...desc].reverse());
  }

  const dims = await browser.evaluate(() => `${innerWidth}x${innerHeight}`);
  console.log(`T-206 並べ替えの時間 ${browser.name} ${dims}: ${JSON.stringify(times)}`);
  for (const [k, v] of Object.entries(times)) {
    expect.soft(typeof v === 'number' && v >= 0 && v <= LIMIT_MS, `並べ替え ${k} = ${v}ms（${LIMIT_MS}ms 以内）`).toBe(true);
  }

  expect.soft(await problems(browser)).toEqual([]);
  expect(net).toEqual([]);
});

// ---- T-207：ジム選択と、序列の発表 ----

// いまのジム選択の画面（カードは画面の順）と、view.choices（エンジンの順）
async function gymNow(browser) {
  return browser.evaluate(() => {
    const D = globalThis.Dopa;
    const app = document.getElementById('app');
    const g = D.ui.game;
    const cards = [...app.querySelectorAll('[data-gym]')];
    const page = app.firstElementChild;
    const last = page ? [...page.querySelectorAll('button')].pop() : null;
    const v = g.view();
    return {
      at: app.getAttribute('data-screen'),
      phase: g.state ? g.state.phase : null,
      order: cards.map((c) => c.getAttribute('data-gym')),
      confirm: cards.filter((c) => c.hasAttribute('data-confirm')).map((c) => c.getAttribute('data-gym')),
      armed: cards.filter((c) => c.hasAttribute('data-armed')).map((c) => c.getAttribute('data-gym')),
      armedText: [...app.querySelectorAll('[data-armed-text]')].map((n) => n.closest('[data-gym]').getAttribute('data-gym')),
      notes: Object.fromEntries(cards.map((c) => [c.getAttribute('data-gym'), (c.querySelector('[data-gym-note]') || {}).textContent || null])),
      primary: (app.querySelector('[data-primary]') || { getAttribute: () => null }).getAttribute('data-gym'),
      primaries: app.querySelectorAll('[data-primary]').length,
      lastIsPrimary: !!last && last.hasAttribute('data-primary'),
      gymArmed: g.gymArmed,
      back: app.querySelectorAll('[data-action="back"]').length,
      choices: (v.choices || []).map((c) => ({ key: c.key, needsConfirm: !!c.needsConfirm, ranked: c.aceChance !== null && c.aceChance !== undefined })),
    };
  });
}

const sel207 = (key) => `#app [data-gym="${key}"]`;

// 1回目の押し（確かめの見た目になるだけ。画面は描き直さず、state も変わらない）
async function armGym(browser, key, label) {
  await keepState(browser);
  await markPainted(browser);
  await browser.locator(sel207(key)).tap();
  expect.soft(await waitPainted(browser, 300), `${label}: 1回目で画面ごと描き直した`).toBe(null);
  expect.soft(await sameState(browser), `${label}: 1回目で state が変わった`).toBe(true);
  return gymNow(browser);
}

// 決めたあと：序列のあるジムは gymrank（局面 rankAnnounce）、ないジムは次の局面。エンジンに chooseGym を直に渡したのと同じ。
// 1期目が始まったので「戻る」は出ない（操作にも画面にもない）
async function expectDecided(browser, next, choice, label) {
  expect.soft(await sameAsEngine(browser, { type: 'chooseGym', gym: choice.key }), `${label}: エンジンに chooseGym を渡したのと同じ`).toBe(true);
  const after = await browser.evaluate(() => {
    const g = globalThis.Dopa.ui.game;
    return {
      phase: g.state.phase,
      gym: g.state.gym ? g.state.gym.key || g.state.gym : null,
      viewGym: g.view().gym ? g.view().gym.key : null,
      canBack: !!g.find({ type: 'back' }),
      backButtons: document.querySelectorAll('#app [data-action="back"]').length,
      gymArmed: g.gymArmed,
    };
  });
  expect.soft(after.viewGym, `${label}: 入門したジム`).toBe(choice.key);
  if (choice.ranked) {
    expect.soft(next && next.at, `${label}: 序列のあるジムは gymrank`).toBe('gymrank');
    expect.soft(after.phase).toBe('rankAnnounce');
  } else {
    expect.soft(next && next.at, `${label}: 序列のないジムは gymrank に行かない`).not.toBe('gymrank');
    expect.soft(next && next.at, `${label}: ジム選択に残らない`).not.toBe('gym');
    expect.soft(after.phase).not.toBe('rankAnnounce');
    expect.soft(after.phase).not.toBe('gym');
  }
  expect.soft(after.canBack, `${label}: 1期目が始まったら「戻る」の操作はない`).toBe(false);
  expect.soft(after.backButtons, `${label}: 1期目が始まったら「戻る」は出ない`).toBe(0);
  expect.soft(after.gymArmed, `${label}: 決めたら確かめは捨てる`).toBe(null);
  return after;
}

// T-207 の完了条件1・4・5：並び。確認の要らないカードは1回で決まる。要るカードは1回目で確かめ、2回目で決まる。
// 決めると序列のあるジムは gymrank、ないジムは次の局面。「戻る」→ seniors
test('T-207 gym choose', async ({ app, browser }) => {
  const net = await guard(browser);

  // 見本 gym（町・金満〔確認あり〕・科学）
  await openPreset(app, browser, 'gym');
  const start = await gymNow(browser);
  expect.soft(start.order.length).toBe(3);
  expect.soft([...start.order].sort()).toEqual(start.choices.map((c) => c.key).sort());
  expect.soft(start.confirm).toEqual(start.choices.filter((c) => c.needsConfirm).map((c) => c.key));
  expect.soft(start.confirm, '金満ジムに確認が要る').toEqual(['rich']);
  expect.soft(start.order[start.order.length - 1], '町ジムがいちばん下').toBe('town');
  expect.soft(start.primary).toBe('town');
  expect.soft(start.primaries).toBe(1);
  expect.soft(start.lastIsPrimary).toBe(true);
  expect.soft(start.armed).toEqual([]);
  expect.soft(start.back, '1期目の前は「戻る」が出る').toBe(1);
  const choice = (key) => start.choices.find((c) => c.key === key);

  // 確認の要るカード：1回目で確かめの見た目（ひとことが確かめの文に替わる）。もう一度で決まる
  let s = await armGym(browser, 'rich', '金満1回目');
  expect.soft(s.armed).toEqual(['rich']);
  expect.soft(s.armedText).toEqual(['rich']);
  expect.soft(s.notes.rich, '確かめの文').not.toBe(start.notes.rich);
  expect.soft(s.notes.town, 'ほかのカードはそのまま').toBe(start.notes.town);
  expect.soft(s.gymArmed).toBe('rich');
  expect.soft(s.phase).toBe('gym');
  let next = await press(browser, sel207('rich'));
  await expectDecided(browser, next, choice('rich'), '金満2回目');

  // 確認の要らないカード（町ジム）：1回で決まる
  await openPreset(app, browser, 'gym');
  await keepState(browser);
  next = await press(browser, sel207('town'));
  await expectDecided(browser, next, choice('town'), '町ジム1回');

  // 確かめのあとに、確認の要らないほかのカード（科学ジム）を押す：確かめは消え、そのカードが1回で決まる
  await openPreset(app, browser, 'gym');
  await armGym(browser, 'rich', '金満1回目（科学の前）');
  await keepState(browser);
  next = await press(browser, sel207('science'));
  await expectDecided(browser, next, choice('science'), '金満のあと科学1回');

  // 見本 gym:confirm（金満を1回押した）：開いた時点で確かめの見た目。もう一度押すと決まる
  await openPreset(app, browser, 'gym', 'confirm');
  s = await gymNow(browser);
  expect.soft(s.armed).toEqual(['rich']);
  expect.soft(s.gymArmed).toBe('rich');
  await keepState(browser);
  next = await press(browser, sel207('rich'));
  await expectDecided(browser, next, choice('rich'), 'gym:confirm から1回');

  // 見本 gym:town-confirm（町と金満に確認）：いちばん下は確認の要らないジム。
  // 確かめの切り替え：町を押す → 町が確かめ。金満を押す → 町の確かめが消え、金満が確かめ。金満をもう一度 → 決まる
  await openPreset(app, browser, 'gym', 'town-confirm');
  const tc = await gymNow(browser);
  expect.soft([...tc.confirm].sort(), '町と金満に確認が要る').toEqual(['rich', 'town']);
  const bottom = tc.order[tc.order.length - 1];
  expect.soft(tc.confirm.includes(bottom), 'いちばん下は確認の要らないジム').toBe(false);
  expect.soft(tc.primary).toBe(bottom);
  expect.soft(tc.lastIsPrimary).toBe(true);
  s = await armGym(browser, 'town', '町1回目');
  expect.soft(s.armed).toEqual(['town']);
  s = await armGym(browser, 'rich', '金満1回目（町のあと）');
  expect.soft(s.armed, 'ほかのカードを押すと確かめは移る').toEqual(['rich']);
  expect.soft(s.armedText).toEqual(['rich']);
  expect.soft(s.notes.town, '町のひとことが元に戻る').toBe(tc.notes.town);
  expect.soft(s.gymArmed).toBe('rich');
  next = await press(browser, sel207('rich'));
  await expectDecided(browser, next, tc.choices.find((c) => c.key === 'rich'), 'town-confirm で金満2回目');

  // 見本 gym:special（根性・出稽古）：序列のないジムは gymrank を通らず次の局面へ
  await openPreset(app, browser, 'gym', 'special');
  const sp = await gymNow(browser);
  for (const key of ['spirit', 'nomad']) {
    if (key !== 'spirit') await openPreset(app, browser, 'gym', 'special');
    const c = sp.choices.find((x) => x.key === key);
    expect.soft(c && c.ranked, `${key} は序列のないジム`).toBe(false);
    expect.soft(c && c.needsConfirm, `${key} は確認が要らない`).toBe(false);
    await keepState(browser);
    next = await press(browser, sel207(key));
    await expectDecided(browser, next, c, `${key} 1回`);
  }

  // 「戻る」→ seniors（確かめていても戻れる。戻ったら確かめは捨てる）
  await openPreset(app, browser, 'gym', 'confirm');
  const back = await press(browser, '#app [data-action="back"]');
  expect.soft(back && back.at).toBe('seniors');
  expect.soft(await browser.evaluate(() => globalThis.Dopa.ui.game.state.phase)).toBe('seniors');
  expect.soft(await browser.evaluate(() => globalThis.Dopa.ui.game.gymArmed)).toBe(null);

  expect.soft(await problems(browser)).toEqual([]);
  expect(net).toEqual([]);
});

// いまの序列の発表の画面
const gymrankNow = (browser) => browser.evaluate(() => {
  const app = document.getElementById('app');
  const page = app.firstElementChild;
  return {
    at: app.getAttribute('data-screen'),
    phase: globalThis.Dopa.ui.game.state.phase,
    autoMs: page && page.hasAttribute('data-auto-ms') ? Number(page.getAttribute('data-auto-ms')) : null,
    timer: !!app.querySelector('.gymrank-timer'),
    back: app.querySelectorAll('[data-action="back"]').length,
    rank: page ? page.getAttribute('data-rank') : null,
  };
});

// 画面の名前が from から替わるまで待つ（タップしない）。替わるまでの時間（ms）と、着いた所を返す
async function waitLeave(browser, from, timeoutMs) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const w = await where(browser);
    if (w.at !== from) return { ms: Date.now() - t0, at: w.at };
    await new Promise((r) => setTimeout(r, 25));
  }
  return { ms: null, at: from };
}

// T-207 の完了条件6：gymrank は画面を移ってきたときだけ、タップなしで次へ進む（動きを減らす設定では 900ms）。
// 「次へ」を押せばすぐ進み、二重に進まない。?screen= で開いたときは進まない（K3）
test('T-207 gymrank auto', async ({ app, browser }) => {
  const net = await guard(browser);

  // ジム選択から町ジムに入門 → gymrank（タップなしで待つ）。
  // 待った時間はページの中で測る（#app の中身が gymrank に替わった時刻から、次の画面に替わった時刻まで）
  await openPreset(app, browser, 'gym');
  await browser.evaluate(() => {
    const app = document.getElementById('app');
    window.__t207log = [];
    new MutationObserver(() => window.__t207log.push({ at: app.getAttribute('data-screen'), t: performance.now() }))
      .observe(app, { childList: true });
    return true;
  });
  let next = await press(browser, sel207('town'));
  expect.soft(next && next.at).toBe('gymrank');
  await keepState(browser);
  let r = await gymrankNow(browser);
  expect.soft(r.phase).toBe('rankAnnounce');
  expect.soft(r.autoMs, '動きを減らす設定の待ち時間（--gymrank-auto）').toBe(900);
  expect.soft(r.timer, '自動で進むときは残り時間の帯').toBe(true);
  expect.soft(r.back, '「戻る」は出ない').toBe(0);
  const left = await waitLeave(browser, 'gymrank', 5000);
  expect.soft(left.ms, 'タップなしで5秒以内に進む').not.toBe(null);
  const stay = await browser.evaluate(() => {
    const log = window.__t207log;
    const i = log.findIndex((x) => x.at === 'gymrank');
    const j = log.findIndex((x, k) => k > i && x.at !== 'gymrank');
    return i >= 0 && j > i ? Math.round(log[j].t - log[i].t) : null;
  });
  console.log(`T-207 gymrank: 出てからタップなしで次の画面に替わるまで ${stay} ms（待ち時間 ${r.autoMs} ms）`);
  // 待ち時間より前には進まない（印の時刻は描いた処理の終わりなので、タイマーを掛けた時刻より数 ms 遅れうる。その分の 50ms だけ見込む）。
  // タイマーの遅れを見て、待ち時間 + 1秒までには進む
  expect.soft(stay !== null && stay >= r.autoMs - 50, `早すぎる（${stay} ms）`).toBe(true);
  expect.soft(stay !== null && stay <= r.autoMs + 1000, `遅すぎる（${stay} ms）`).toBe(true);
  expect.soft(left.at).not.toBe('gymrank');
  expect.soft(await sameAsEngine(browser, { type: 'next' }), '自動で進むのは next を1回').toBe(true);
  expect.soft(await browser.evaluate(() => globalThis.Dopa.ui.game.find({ type: 'back' }))).toBeFalsy();

  // 「次へ」を押せばすぐ進む。押したあと待ち時間が過ぎても、二重に進まない
  await openPreset(app, browser, 'gym');
  next = await press(browser, sel207('town'));
  expect.soft(next && next.at).toBe('gymrank');
  await keepState(browser);
  const t0 = Date.now();
  next = await press(browser, '#app [data-primary]');
  const pressMs = Date.now() - t0;
  console.log(`T-207 gymrank:「次へ」を押してから描き直されるまで ${pressMs} ms`);
  expect.soft(next && next.at).not.toBe('gymrank');
  expect.soft(await sameAsEngine(browser, { type: 'next' }), '押すと next を1回').toBe(true);
  const afterPress = await browser.evaluate(() => { window.__t207state = globalThis.Dopa.ui.game.state; return true; });
  expect.soft(afterPress).toBe(true);
  await markPainted(browser);
  expect.soft(await waitPainted(browser, 2000), '押したあと待ち時間が過ぎて、また進んだ').toBe(null);
  expect.soft(await browser.evaluate(() => globalThis.Dopa.ui.game.state === window.__t207state), '押したあと state が変わった').toBe(true);

  // ?screen= で開いたとき：進まない。帯も data-auto-ms も出さない
  for (const preset of [null, 'second', 'buried']) {
    await openPreset(app, browser, 'gymrank', preset);
    r = await gymrankNow(browser);
    expect.soft(r.autoMs, `gymrank:${preset} で data-auto-ms`).toBe(null);
    expect.soft(r.timer, `gymrank:${preset} で帯`).toBe(false);
    expect.soft(r.back).toBe(0);
    await keepState(browser);
    await markPainted(browser);
    expect.soft(await waitPainted(browser, preset === null ? 2500 : 1200), `gymrank:${preset} が進んだ`).toBe(null);
    expect.soft(await sameState(browser), `gymrank:${preset} の state が変わった`).toBe(true);
    expect.soft((await where(browser)).at).toBe('gymrank');
  }
  // 見本の主ボタンは押せば進む
  await keepState(browser);
  next = await press(browser, '#app [data-primary]');
  expect.soft(next && next.at).not.toBe('gymrank');
  expect.soft(await sameAsEngine(browser, { type: 'next' })).toBe(true);

  expect.soft(await problems(browser)).toEqual([]);
  expect(net).toEqual([]);
});

// ---- T-208 練習（1） ----

// いまの練習の画面（画面と state と view から）
const practiceNow = (browser) => browser.evaluate(() => {
  const app = document.getElementById('app');
  const page = app.querySelector(':scope > .screen');
  const g = globalThis.Dopa.ui.game;
  const spin = app.querySelector('[data-primary]');
  return {
    at: app.getAttribute('data-screen'),
    phase: g.state ? g.state.phase : null,
    term: g.view().boxer ? g.view().boxer.term : null,
    pageTerm: page ? page.getAttribute('data-term') : null,
    stage: page ? page.getAttribute('data-stage') : null,
    busy: !!page && page.hasAttribute('data-busy'),
    autoMs: page && page.hasAttribute('data-auto-ms') ? Number(page.getAttribute('data-auto-ms')) : null,
    disabled: spin ? spin.getAttribute('aria-disabled') : null,
    primaries: app.querySelectorAll('[data-primary]').length,
    reels: app.querySelectorAll('.preel').length,
    tiers: app.querySelectorAll('.preel[data-tier]').length,
    rate: !!app.querySelector('[data-growth-total]'),
  };
});

// ページの中で、#app の中身が替わった時刻を記録する（見せていた長さを測る）
const logPaints = (browser) => browser.evaluate(() => {
  const app = document.getElementById('app');
  window.__t208log = [];
  new MutationObserver(() => {
    const page = app.querySelector(':scope > .screen');
    window.__t208log.push({ at: app.getAttribute('data-screen'), busy: !!page && page.hasAttribute('data-busy'), t: performance.now() });
  }).observe(app, { childList: true });
  return true;
});

// 止まったリールを見せはじめてから、見せ終えて次の中身に替わるまでの長さ（ms）
const shownMs = (browser) => browser.evaluate(() => {
  const log = window.__t208log;
  const i = log.findIndex((x) => x.busy);
  const j = log.findIndex((x, k) => k > i && !x.busy);
  return i >= 0 && j > i ? Math.round(log[j].t - log[i].t) : null;
});

// 見本 practice（高1春）を開いて「スピン」を1回押し、止まったリールを見せてから、タップなしで次の期へ進むまでを確かめる。
// 見せている間に押しても二重に進まない。返すのは見せた長さ（ms）と data-auto-ms
async function spinOnce(app, browser, label) {
  await openPreset(app, browser, 'practice');
  let r = await practiceNow(browser);
  const term0 = r.term;
  expect.soft(r.phase, `${label}: 局面`).toBe('term');
  expect.soft(r.stage, `${label}: スピンの前`).toBe('ready');
  expect.soft(r.busy, `${label}: スピンの前は見せている間ではない`).toBe(false);
  expect.soft(r.disabled, `${label}: スピンの前は押せる`).toBe(null);
  expect.soft(r.tiers, `${label}: スピンの前は止まったリールがない`).toBe(0);
  await keepState(browser);
  await logPaints(browser);

  // 1回押す → 同じ画面のまま、止まったリールを見せる（画面はまだ移らない）
  const next = await press(browser, '#app [data-primary]');
  expect.soft(next && next.at, `${label}: 押した直後`).toBe('practice');
  r = await practiceNow(browser);
  const autoMs = r.autoMs;
  expect.soft(r.stage, `${label}: 押した直後は止まったリール`).toBe('stopped');
  expect.soft(r.busy, `${label}: 見せている間の印`).toBe(true);
  expect.soft(r.disabled, `${label}: 見せている間の主ボタン`).toBe('true');
  expect.soft(r.primaries, `${label}: 主ボタンの数`).toBe(1);
  expect.soft(r.reels, `${label}: リールの数`).toBe(7);
  expect.soft(r.tiers, `${label}: 7本とも止まる`).toBe(7);
  expect.soft(r.rate, `${label}: 伸び×`).toBe(true);
  expect.soft(await sameAsEngine(browser, { type: 'spin' }), `${label}: 押すと spin を1回`).toBe(true);

  // 見せている間に何度押しても、二重に進まない（state は spin 1回のまま、画面も替わらない）
  for (let i = 0; i < 3; i++) await tapAtCenter(browser, '#app [data-primary]');
  r = await practiceNow(browser);
  const tappedBusy = r.busy;
  if (r.busy) {
    expect.soft(r.stage, `${label}: 見せている間に押した`).toBe('stopped');
    expect.soft(await sameAsEngine(browser, { type: 'spin' }), `${label}: 見せている間に押して state が変わった`).toBe(true);
  }

  // タップなしで次の期へ（view.boxer.term が1つ進む）。移っても state は spin 1回のまま（移るだけで操作は送らない）。
  // そのスピンに試合があれば、間に試合の画面が入り、それもタップなしで進む（T-211。高1春はアマの大会がある）
  const hadFight = await browser.evaluate(() => !!globalThis.Dopa.ui.fightText.read(globalThis.Dopa.ui.game.events));
  const after = await afterSpin(browser, 5000);
  expect.soft(after, `${label}: タップなしで進む`).not.toBe(null);
  expect.soft(after && after.fight, `${label}: 試合の画面を通ったか（そのスピンに試合があったか ${hadFight}）`).toBe(hadFight);
  r = await practiceNow(browser);
  expect.soft(r.at, `${label}: 次の期の練習`).toBe('practice');
  expect.soft(r.stage, `${label}: 次の期はスピンの前`).toBe('ready');
  expect.soft(r.busy).toBe(false);
  expect.soft(r.disabled).toBe(null);
  expect.soft(r.term, `${label}: view.boxer.term が1つ進む`).toBe(term0 + 1);
  expect.soft(r.pageTerm, `${label}: 画面の data-term`).toBe(String(term0 + 1));
  expect.soft(await sameAsEngine(browser, { type: 'spin' }), `${label}: 移るときに操作を送った`).toBe(true);
  const ms = await shownMs(browser);

  // そのまま待っても、もう進まない
  await markPainted(browser);
  expect.soft(await waitPainted(browser, 2000), `${label}: 待っていたら、また進んだ`).toBe(null);
  expect.soft(await sameAsEngine(browser, { type: 'spin' }), `${label}: 待っていたら state が変わった`).toBe(true);
  return { ms, autoMs, tappedBusy };
}

// T-208 の完了条件6【動き】・7：「スピン」1回で止まったリールが出て、追加のタップなしで次の期へ。表示の途中で押しても二重に進まない。
// 待ち時間は src/ui/timing.js の practiceStop（ふだん 1200ms、動きを減らす設定で 500ms）。?screen= で開いたときは自動で進まない（K3）
test('T-208 practice spin', async ({ app, browser }) => {
  const net = await guard(browser);

  // 動きを減らす設定（e2e.config.mjs の reducedMotion: 'reduce'）
  let r = await spinOnce(app, browser, '動きを減らす設定');
  console.log(`T-208 practice（動きを減らす設定）: 止まったリールを見せた長さ ${r.ms} ms（data-auto-ms ${r.autoMs}）`);
  expect.soft(r.autoMs, '動きを減らす設定の待ち時間').toBe(500);
  // 印の時刻は描いた処理の終わりなので、タイマーを掛けた時刻より数 ms 遅れうる。その分の 50ms だけ見込む。遅れは待ち時間 + 1秒まで
  expect.soft(r.ms !== null && r.ms >= r.autoMs - 50, `早すぎる（${r.ms} ms）`).toBe(true);
  expect.soft(r.ms !== null && r.ms <= r.autoMs + 1000, `遅すぎる（${r.ms} ms）`).toBe(true);
  const reduced = r.ms;

  // ふだんの設定
  await browser.emulateMedia({ reducedMotion: 'no-preference' });
  r = await spinOnce(app, browser, 'ふだんの設定');
  console.log(`T-208 practice（ふだんの設定）: 止まったリールを見せた長さ ${r.ms} ms（data-auto-ms ${r.autoMs}）`);
  expect.soft(r.autoMs, 'ふだんの待ち時間').toBe(1200);
  expect.soft(r.tappedBusy, 'ふだんの設定では、見せている間のうちに3回押せた（二重に進まないことを確かめられた）').toBe(true);
  expect.soft(r.ms !== null && r.ms >= r.autoMs - 50, `早すぎる（${r.ms} ms）`).toBe(true);
  expect.soft(r.ms !== null && r.ms <= r.autoMs + 1000, `遅すぎる（${r.ms} ms）`).toBe(true);
  expect.soft(reduced !== null && r.ms !== null && reduced < r.ms, '動きを減らす設定のほうが短い').toBe(true);
  await browser.emulateMedia({ reducedMotion: 'reduce' });

  // ?screen= で開いたとき：止まったリールの見本でも、見せている間にならず、自動で進まない
  for (const preset of [null, 'stopped']) {
    await openPreset(app, browser, 'practice', preset);
    r = await practiceNow(browser);
    expect.soft(r.stage, `practice:${preset} の data-stage`).toBe('ready');
    expect.soft(r.busy, `practice:${preset} が見せている間になった`).toBe(false);
    expect.soft(r.autoMs, `practice:${preset} で data-auto-ms`).toBe(null);
    expect.soft(r.disabled, `practice:${preset} の主ボタン`).toBe(null);
    if (preset === 'stopped') expect.soft(r.tiers, 'practice:stopped は7本とも止まって見える').toBe(7);
    await keepState(browser);
    await markPainted(browser);
    expect.soft(await waitPainted(browser, 2000), `practice:${preset} が進んだ`).toBe(null);
    expect.soft(await sameState(browser), `practice:${preset} の state が変わった`).toBe(true);
  }

  expect.soft(await problems(browser)).toEqual([]);
  expect(net).toEqual([]);
});

// ---- T-209 練習（2） ----

const PRACTICE_PRESETS = [null, 'stopped', 'ranker', 'champion', 'undefeated', 'decline', 'hurt'];

// 上の帯と「自分でやめる」の様子（画面と state と view から）
const bandNow = (browser) => browser.evaluate(() => {
  const app = document.getElementById('app');
  const page = app.querySelector(':scope > .screen');
  const band = page ? page.querySelector('header') : null;
  const g = globalThis.Dopa.ui.game;
  const v = g.view();
  const rec = v.career && v.career.record ? v.career.record : null;
  const quit = app.querySelectorAll('[data-action="quit"]');
  const q = quit[0] || null;
  const qb = q ? q.getBoundingClientRect() : null;
  const firstReel = app.querySelector('.preel');
  const spin = app.querySelector('[data-primary]');
  const buttons = page ? [...page.querySelectorAll('button')] : [];
  return {
    at: app.getAttribute('data-screen'),
    unknown: app.hasAttribute('data-screen-unknown') ? app.getAttribute('data-screen-unknown') : null,
    phase: g.state ? g.state.phase : null,
    ending: g.state ? g.state.ending || null : null,
    canQuit: !!g.find({ type: 'quit' }),
    quits: quit.length,
    confirm: !!q && q.hasAttribute('data-confirm'),
    armed: !!q && q.hasAttribute('data-armed'),
    text: q ? q.textContent : null,
    inBand: !!q && !!band && band.contains(q),
    aboveReels: !!qb && !!firstReel && qb.bottom <= firstReel.getBoundingClientRect().top + 0.5,
    aboveSpin: !!qb && !!spin && qb.bottom <= spin.getBoundingClientRect().top,
    lastIsSpin: buttons.length > 0 && buttons[buttons.length - 1] === spin,
    tapSize: qb ? Math.min(qb.width, qb.height) : null,
    busy: !!page && page.hasAttribute('data-busy'),
    stage: page ? page.getAttribute('data-stage') : null,
    undefeated: !!band && band.hasAttribute('data-undefeated'),
    bandBg: band ? getComputedStyle(band).backgroundColor + ' ' + getComputedStyle(band).backgroundImage : null,
    fights: rec ? rec.w + rec.l + rec.d : null,
    losses: rec ? rec.l : null,
  };
});

// T-209 の完了条件2：1戦以上して負けのない選手だけ、帯に data-undefeated が立ち、帯の色が practice:ranker と違う
test('T-209 band undefeated', async ({ app, browser }) => {
  const net = await guard(browser);
  const seen = {};
  for (const preset of PRACTICE_PRESETS) {
    await openPreset(app, browser, 'practice', preset);
    const b = await bandNow(browser);
    seen[preset] = b;
    const expectUndefeated = b.fights >= 1 && b.losses === 0;
    expect.soft(b.undefeated, `practice:${preset} の data-undefeated（${b.fights}戦 ${b.losses}敗）`).toBe(expectUndefeated);
  }
  expect.soft(seen.undefeated.undefeated, 'practice:undefeated は無敗の帯').toBe(true);
  expect.soft(seen.undefeated.fights >= 5, 'practice:undefeated は5戦以上').toBe(true);
  expect.soft(seen.ranker.undefeated, 'practice:ranker は負けがある').toBe(false);
  expect.soft(seen.undefeated.bandBg, '無敗の帯の色が practice:ranker と違う').not.toBe(seen.ranker.bandBg);
  expect.soft(seen[null].undefeated, 'practice（0戦）は無敗の帯にしない').toBe(false);
  expect.soft(await problems(browser)).toEqual([]);
  expect(net).toEqual([]);
});

// T-209 の完了条件5【動き】：「自分でやめる」は actions に quit があるときだけ出る。上の段（帯の中、リールとスピンより上）。
// 2回押し：1回目は「本当に／やめる」に替わるだけ（画面は描き直さず、state も変わらない）。2回目で quit を1回送り、
// 結果カード（T-215 から result。勇退の画面は通らない。ending が quit）へ。
// 止まったリールを見せている間は、押しても何もしない（確かめの見た目にもならず、state も変わらない）
test('T-209 quit', async ({ app, browser }) => {
  const net = await guard(browser);

  // 出る・出ないは actions の quit と同じ。出るときは上の段で2回押し
  let withQuit = 0;
  for (const preset of PRACTICE_PRESETS) {
    await openPreset(app, browser, 'practice', preset);
    const b = await bandNow(browser);
    expect.soft(b.quits, `practice:${preset} の「自分でやめる」の数（quit ${b.canQuit}）`).toBe(b.canQuit ? 1 : 0);
    if (b.quits === 1) {
      withQuit++;
      expect.soft(b.confirm, `practice:${preset}: 2回押し（data-confirm）`).toBe(true);
      expect.soft(b.armed, `practice:${preset}: 開いた時点では確かめの見た目でない`).toBe(false);
      expect.soft(b.inBand, `practice:${preset}: 上の帯の中`).toBe(true);
      expect.soft(b.aboveReels, `practice:${preset}: リールより上`).toBe(true);
      expect.soft(b.aboveSpin, `practice:${preset}: スピンより上`).toBe(true);
      expect.soft(b.lastIsSpin, `practice:${preset}: いちばん下はスピン`).toBe(true);
      expect.soft(b.tapSize >= 44, `practice:${preset}: 押す所が44px以上（${b.tapSize}）`).toBe(true);
    }
  }
  expect.soft(withQuit >= 1, '「自分でやめる」が出る見本がある').toBe(true);
  // 高校（practice）では quit がなく、出ない
  await openPreset(app, browser, 'practice');
  expect.soft((await bandNow(browser)).quits, '高校の期は「自分でやめる」が出ない').toBe(0);

  // practice:ranker：1回目は確かめの見た目だけ
  await openPreset(app, browser, 'practice', 'ranker');
  let b = await bandNow(browser);
  expect.soft(b.canQuit, 'practice:ranker は quit がある').toBe(true);
  await keepState(browser);
  await markPainted(browser);
  await browser.locator('#app [data-action="quit"]').tap();
  expect.soft(await waitPainted(browser, 300), '1回目で画面ごと描き直した').toBe(null);
  expect.soft(await sameState(browser), '1回目で state が変わった').toBe(true);
  b = await bandNow(browser);
  expect.soft(b.armed, '1回目で確かめの見た目').toBe(true);
  expect.soft(b.text, '1回目の文字').toBe('本当に\nやめる');
  expect.soft(b.at).toBe('practice');

  // 2回目：quit を1回送って、結果カード（T-215）へ
  const next = await press(browser, '#app [data-action="quit"]');
  expect.soft(next && next.at, '2回目のあと').toBe('result');
  b = await bandNow(browser);
  expect.soft(b.unknown, '画面のない局面でない').toBe(null);
  expect.soft(b.phase).toBe('result');
  expect.soft(b.ending, 'ending が quit').toBe('quit');
  expect.soft(await sameAsEngine(browser, { type: 'quit' }), '2回目で quit を1回').toBe(true);

  // 見せている間（止まったリール）は押しても何もしない。ふだんの設定（待ち時間 1200ms）で、見せている間のうちに押す
  await browser.emulateMedia({ reducedMotion: 'no-preference' });
  await openPreset(app, browser, 'practice', 'ranker');
  await keepState(browser);
  const shown = await press(browser, '#app [data-primary]');
  expect.soft(shown && shown.at).toBe('practice');
  b = await bandNow(browser);
  expect.soft(b.busy, 'スピンのあとは見せている間').toBe(true);
  const quitWhileBusy = b.busy && b.quits === 1;
  expect.soft(b.quits, '見せている間も「自分でやめる」はそこにある（押せない見た目）').toBe(1);
  if (quitWhileBusy) {
    await tapAtCenter(browser, '#app [data-action="quit"]');
    const once = await bandNow(browser);
    await tapAtCenter(browser, '#app [data-action="quit"]');
    const twice = await bandNow(browser);
    expect.soft(once.busy && twice.busy, '2回とも見せている間のうちに押せた').toBe(true);
    if (once.busy) expect.soft(once.armed, '見せている間の1回目で確かめの見た目になった').toBe(false);
    expect.soft(twice.at, '見せている間に2回押して画面が移った').toBe('practice');
    expect.soft(twice.phase, '見せている間に2回押して局面が変わった').toBe('term');
    expect.soft(twice.ending, '見せている間に2回押してやめた').toBe(null);
    expect.soft(await sameAsEngine(browser, { type: 'spin' }), '見せている間に押して state が変わった').toBe(true);
  }
  // 見せ終えたら次の期の練習（押したことは持ち越さない。試合があれば、間の試合の画面もタップなしで進む。T-211）
  const after = await afterSpin(browser, 5000);
  expect.soft(after && after.at, '見せ終えたあと').toBe('practice');
  b = await bandNow(browser);
  expect.soft(b.ending, '見せ終えたあともやめていない').toBe(null);
  expect.soft(b.quits).toBe(b.canQuit ? 1 : 0);
  if (b.quits === 1) expect.soft(b.armed, '次の期は確かめの見た目でない').toBe(false);
  await browser.emulateMedia({ reducedMotion: 'reduce' });

  expect.soft(await problems(browser)).toEqual([]);
  expect(net).toEqual([]);
});

// ---- T-210 練習（3） ----

// 「伸び×」と内訳の様子（画面と state と、最後の操作のイベント〔game.events〕の growthDetail から）。
// expected は、parts のうち 1.0 でないもの（total を除く）。成長型が判明する前は、成長型の行をいつも「？」で出す
const detailNow = (browser) => browser.evaluate(() => {
  const app = document.getElementById('app');
  const page = app.querySelector(':scope > .screen');
  const g = globalThis.Dopa.ui.game;
  const v = g.view();
  const rate = app.querySelector('[data-action="detail"]');
  const face = rate ? rate.querySelector('.practice-rate-face') : null;
  const panel = app.querySelector('[data-detail]');
  const close = app.querySelector('[data-action="detail-close"]');
  const reels = app.querySelector('.practice-reels');
  const abil = app.querySelector('.practice-abilities');
  const spin = app.querySelector('[data-primary]');
  const rect = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { top: b.top, bottom: b.bottom, left: b.left, right: b.right, w: b.width, h: b.height }; };
  // 押す所の中で、ほかの物に隠れている高さ（px）。左右のまん中の縦の線の上を、矩形の内側の整数の行ごとに指で押して、
  // その要素に当たらない行を数える（矩形の上下の端の、1px に満たない端数の行は数えない。ブラウザが当たり判定の矩形を
  // px に丸めるので、端数の行は隣の要素に当たることがある）。押す所の矩形の大きさ（44px以上）は別に見る
  const coveredPx = (el) => {
    if (!el) return null;
    const b = el.getBoundingClientRect();
    const x = Math.round((b.left + b.right) / 2);
    let n = 0;
    for (let y = Math.ceil(b.top); y < Math.floor(b.bottom); y++) { const hit = document.elementFromPoint(x, y); if (!hit || !el.contains(hit)) n++; }
    return n;
  };
  const ev = (g.events || []).filter((e) => e && e.type === 'growthDetail')[0] || null;
  const parts = ev && ev.parts ? ev.parts : null;
  const growthKnown = v.boxer.growthType !== null && v.boxer.growthType !== undefined;
  const expected = {};
  if (parts) {
    Object.keys(parts).forEach((k) => {
      if (k === 'total' || typeof parts[k] !== 'number') return;
      if (k === 'growthType' && !growthKnown) expected[k] = '？';
      else if (parts[k] !== 1) expected[k] = parts[k];
    });
  }
  const rows = {};
  if (panel) panel.querySelectorAll('[data-part]').forEach((r) => {
    const val = r.querySelector('[data-part-value]');
    rows[r.getAttribute('data-part')] = val ? val.textContent : null;
  });
  return {
    at: app.getAttribute('data-screen'),
    busy: !!page && page.hasAttribute('data-busy'),
    rates: app.querySelectorAll('[data-action="detail"]').length,
    expanded: rate ? rate.getAttribute('aria-expanded') : null,
    open: !!panel && !panel.hasAttribute('hidden') && panel.getBoundingClientRect().height > 0,
    flag: g.practiceDetail,
    growthKnown,
    total: parts ? parts.total : null,
    expected,
    rows,
    rate: rect(rate),
    face: rect(face),
    close: rect(close),
    panel: rect(panel),
    reels: rect(reels),
    abil: rect(abil),
    spin: rect(spin),
    rateCovered: coveredPx(rate),
    closeCovered: !!panel && !panel.hasAttribute('hidden') ? coveredPx(close) : null,
    scrollH: document.documentElement.scrollHeight,
    innerH: innerHeight,
    scrollW: document.documentElement.scrollWidth,
    innerW: innerWidth,
  };
});

// 倍率の文字（「×1.08」）を数に戻す（「？」はそのまま）
const timesValue = (s) => (s === '？' ? s : s && s[0] === '×' ? Number(s.slice(1)) : NaN);

// 開いた内訳の行が、parts のうち 1.0 でないものと合計だけか（値も合っているか）
function expectRows(d, label) {
  const keys = Object.keys(d.expected).sort();
  expect.soft(Object.keys(d.rows).filter((k) => k !== 'total').sort(), `${label}: 内訳の行（parts のうち 1.0 でないもの）`).toEqual(keys);
  for (const k of keys) {
    const want = d.expected[k] === '？' ? '？' : Number(d.expected[k].toFixed(2));
    expect.soft(timesValue(d.rows[k]), `${label}: ${k} の値（${d.rows[k]}）`).toBe(want);
  }
  expect.soft(timesValue(d.rows.total), `${label}: 合計（${d.rows.total}）`).toBe(Number(d.total.toFixed(2)));
}

// 開け閉めで、画面の高さと、まわりの物（リール、能力一覧、スピン）の場所が変わらないか
function expectSameLayout(a, b, label) {
  expect.soft(b.scrollH, `${label}: 画面の高さ`).toBe(a.scrollH);
  for (const k of ['reels', 'abil', 'spin', 'rate']) {
    expect.soft(b[k] && b[k].top, `${label}: ${k} の上端`).toBe(a[k] && a[k].top);
    expect.soft(b[k] && b[k].h, `${label}: ${k} の高さ`).toBe(a[k] && a[k].h);
  }
}

// 「伸び×」か「閉じる」を押して、内訳が開く・閉じるのを確かめる。画面ごと描き直さず、state も変えない
async function toggleDetail(browser, selector, wantOpen, label) {
  await keepState(browser);
  await markPainted(browser);
  await tapAtCenter(browser, selector);
  expect.soft(await waitPainted(browser, 300), `${label}: 押して画面ごと描き直した`).toBe(null);
  expect.soft(await sameState(browser), `${label}: 押して state が変わった`).toBe(true);
  const d = await detailNow(browser);
  expect.soft(d.open, `${label}: 内訳が${wantOpen ? '開く' : '閉じる'}`).toBe(wantOpen);
  expect.soft(d.flag, `${label}: game.practiceDetail`).toBe(wantOpen);
  expect.soft(d.expanded, `${label}: aria-expanded`).toBe(wantOpen ? 'true' : 'false');
  expect.soft(d.at, `${label}: 画面`).toBe('practice');
  return d;
}

// 押す所の大きさ（「伸び×」は見た目22px・押す所44px以上。「閉じる」も44px以上）
function expectTapSizes(d, label) {
  expect.soft(d.rate && Math.min(d.rate.w, d.rate.h) >= 44, `${label}: 「伸び×」の押す所が44px以上（${d.rate && d.rate.w}×${d.rate && d.rate.h}）`).toBe(true);
  expect.soft(d.face && d.face.h >= 20 && d.face.h <= 24, `${label}: 「伸び×」の見た目の高さが約22px（${d.face && d.face.h}）`).toBe(true);
  expect.soft(d.rateCovered, `${label}: 「伸び×」の押す所（44px）のうち、ほかの物に隠れている高さ（px）`).toBe(0);
}

// T-210 の完了条件3【動き】：「伸び×」を押すと内訳が開き、もう一度押すか「閉じる」で閉じる。内訳は parts のうち 1.0 でないものと合計。
// 成長型が判明する前は成長型の行が「？」。押す所は44px以上。開いても画面の高さが変わらない（360×560 でも1画面）
test('T-210 growth detail', async ({ app, browser }) => {
  const net = await guard(browser);

  // 閉じた見本：「伸び×」で開く → もう一度で閉じる → 開く →「閉じる」で閉じる
  for (const preset of ['stopped', 'buried', 'zone', 'nofight', 'lottery', 'decline']) {
    const label = `practice:${preset}`;
    await openPreset(app, browser, 'practice', preset);
    const closed = await detailNow(browser);
    expect.soft(closed.rates, `${label}: 「伸び×」の数`).toBe(1);
    if (closed.rates !== 1) continue;
    expect.soft(closed.open, `${label}: 開いた時点では閉じている`).toBe(false);
    expect.soft(closed.flag, `${label}: game.practiceDetail`).toBe(false);
    expect.soft(closed.expanded, `${label}: aria-expanded`).toBe('false');
    expectTapSizes(closed, label);

    const opened = await toggleDetail(browser, '#app [data-action="detail"]', true, `${label} 1回目`);
    expectRows(opened, label);
    expect.soft(opened.growthKnown, `${label}: プロの見本は成長型が判明している`).toBe(true);
    expect.soft(opened.panel && opened.reels && opened.panel.top >= opened.reels.top - 0.5 && opened.panel.bottom <= opened.reels.bottom + 0.5,
      `${label}: 内訳はリールの上に重なる（リールの枠の中）`).toBe(true);
    expect.soft(opened.close && Math.min(opened.close.w, opened.close.h) >= 44, `${label}: 「閉じる」の押す所が44px以上（${opened.close && opened.close.w}×${opened.close && opened.close.h}）`).toBe(true);
    expect.soft(opened.closeCovered, `${label}: 「閉じる」の押す所のうち、ほかの物に隠れている高さ（px）`).toBe(0);
    expectTapSizes(opened, `${label}（開いたあと）`);
    expectSameLayout(closed, opened, `${label} 開いた`);

    const again = await toggleDetail(browser, '#app [data-action="detail"]', false, `${label} もう一度押す`);
    expectSameLayout(closed, again, `${label} もう一度押して閉じた`);
    await toggleDetail(browser, '#app [data-action="detail"]', true, `${label} また開く`);
    const byClose = await toggleDetail(browser, '#app [data-action="detail-close"]', false, `${label}「閉じる」`);
    expectSameLayout(closed, byClose, `${label}「閉じる」で閉じた`);
  }

  // 開いた見本：practice:detail（成長型が判明。行がいちばん多い）と practice:detail-unknown（高1秋。成長型が「？」）
  for (const [preset, known] of [['detail', true], ['detail-unknown', false]]) {
    const label = `practice:${preset}`;
    await openPreset(app, browser, 'practice', preset);
    const opened = await detailNow(browser);
    expect.soft(opened.open, `${label}: 開いた見た目`).toBe(true);
    expect.soft(opened.flag, `${label}: game.practiceDetail`).toBe(true);
    expect.soft(opened.growthKnown, `${label}: 成長型が判明しているか`).toBe(known);
    expectRows(opened, label);
    if (known) {
      expect.soft(Object.keys(opened.rows).length - 1 >= 7, `${label}: 内訳の行が7行以上（${Object.keys(opened.rows).length - 1}）`).toBe(true);
      expect.soft(opened.rows.growthType, `${label}: 成長型の行は倍率`).not.toBe('？');
    } else {
      expect.soft(opened.rows.growthType, `${label}: 成長型の行は「？」`).toBe('？');
    }
    expectTapSizes(opened, label);
    const closed = await toggleDetail(browser, '#app [data-action="detail-close"]', false, `${label}「閉じる」`);
    expectSameLayout(opened, closed, `${label} 閉じた`);
    await toggleDetail(browser, '#app [data-action="detail"]', true, `${label} また開く`);
    await toggleDetail(browser, '#app [data-action="detail"]', false, `${label} もう一度押す`);
  }

  // 本物の流れ：practice（高1春。成長型はまだ）で「スピン」→ タップなしで次の期へ。前の期の結果の「伸び×」を開くと、
  // 成長型の行が「？」。開いたまま「スピン」を押すと、内訳は閉じる（スピンで閉じる。game.js）
  await openPreset(app, browser, 'practice');
  expect.soft((await detailNow(browser)).rates, 'practice（スピンの前）は「伸び×」がない').toBe(0);
  await press(browser, '#app [data-primary]');
  expect.soft(await afterSpin(browser, 5000), 'スピンのあと、タップなしで次の期へ（間の試合の画面も。T-211）').not.toBe(null);
  let d = await detailNow(browser);
  expect.soft(d.rates, '次の期の練習に、前の期の「伸び×」がある').toBe(1);
  if (d.rates === 1) {
    expect.soft(d.growthKnown, '高1は成長型がまだ').toBe(false);
    d = await toggleDetail(browser, '#app [data-action="detail"]', true, '流れ: 開く');
    expectRows(d, '流れ');
    expect.soft(d.rows.growthType, '流れ: 成長型の行は「？」').toBe('？');
    await press(browser, '#app [data-primary]');
    const shown = await detailNow(browser);
    if (shown.busy) expect.soft(shown.flag, '流れ: スピンで閉じる（見せている間）').toBe(false);
    expect.soft(await afterSpin(browser, 5000), '流れ: 2回目のスピンのあと、次の期へ').not.toBe(null);
    d = await detailNow(browser);
    expect.soft(d.open, '流れ: 2回目のスピンのあとは閉じている').toBe(false);
    expect.soft(d.flag, '流れ: game.practiceDetail').toBe(false);
  }

  // 360×560：開いても1画面（縦にも横にもはみ出さない）。開く前と高さが同じ
  await browser.setViewport({ width: 360, height: 560 });
  for (const preset of ['detail', 'detail-unknown', 'stopped', 'decline']) {
    const label = `360×560 practice:${preset}`;
    await openPreset(app, browser, 'practice', preset);
    const first = await detailNow(browser);
    expect.soft(first.scrollH <= first.innerH, `${label}: 1画面（${first.scrollH} / ${first.innerH}）`).toBe(true);
    expect.soft(first.scrollW <= first.innerW, `${label}: 横にはみ出さない`).toBe(true);
    const sel = first.open ? '#app [data-action="detail-close"]' : '#app [data-action="detail"]';
    const other = await toggleDetail(browser, sel, !first.open, `${label} 開け閉め`);
    expect.soft(other.scrollH <= other.innerH, `${label}: 開け閉めのあとも1画面（${other.scrollH} / ${other.innerH}）`).toBe(true);
    expectSameLayout(first, other, label);
    expectTapSizes(other, label);
  }

  expect.soft(await problems(browser)).toEqual([]);
  expect(net).toEqual([]);
});

// ---- T-211 試合 ----

// 試合の見本（fight:*）の、狙ったスピンの1つ手前（局面 term、スピンの前）の state を作って、練習の画面を流れの中として出す。
// 見本と同じ道（src/ui/presets.js の fightRecipe）を、最後の繰り返しだけ「次のスピンで見本の状態になる期」で止める。
// preset が 'nofight' のときは、シード2で「次のスピンに試合がない（fightStarted がなく、fightResult が noFight）期」で止める。
// 練習の画面は ui.show で出す（ctx.boot が立たない＝流れの中。?screen= で開いた画面ではない）
const toBeforeFight = (browser, preset) => browser.evaluate((p) => {
  const D = globalThis.Dopa;
  const E = D.engine;
  const ui = D.ui;
  const game = ui.game;
  const nofight = p === 'nofight';
  const base = ui.presets.find('fight', nofight ? null : p);
  const hits = nofight
    ? (s) => {
      const o = E.apply(s, { type: 'spin' });
      return o.state.phase === 'term' && !o.events.some((e) => e && e.type === 'fightStarted') &&
        o.events.some((e) => e && e.type === 'fightResult' && e.result === 'noFight');
    }
    : (s) => {
      const o = E.apply(s, { type: 'spin' });
      return o.state.phase === base.stop.phase && base.expect(E.view(o.state), o.events, o.state) === true;
    };
  const steps = base.steps.slice();
  const last = steps[steps.length - 1];
  steps[steps.length - 1] = { repeat: last.repeat, until: (view, state) => view.phase === 'term' && hits(state), max: last.max };
  const out = ui.presets.run(Object.assign({}, base, { preset: null, seed: nofight ? 2 : base.seed, steps, stop: null, expect: null }));
  game.state = out.state;
  game.seed = out.seed;
  game.events = out.events;
  game.draft = out.draft ? Object.assign({ suggest: 0 }, out.draft) : null;
  game.saved = out.saved;
  game.seniorPicks = null;
  game.gymArmed = null;
  game.showing = null;
  game.fightShowing = null;
  game.practiceDetail = false;
  ui.show('practice');
  return { phase: out.state.phase, term: E.view(out.state).boxer.term };
}, preset);

// いまの試合の画面
const fightNow = (browser) => browser.evaluate(() => {
  const app = document.getElementById('app');
  const page = app.querySelector(':scope > .screen');
  const g = globalThis.Dopa.ui.game;
  return {
    at: app.getAttribute('data-screen'),
    kind: page ? page.getAttribute('data-kind') : null,
    challenge: !!page && page.hasAttribute('data-challenge'),
    autoMs: page && page.hasAttribute('data-auto-ms') ? Number(page.getAttribute('data-auto-ms')) : null,
    timer: !!app.querySelector('.fight-timer'),
    primaries: app.querySelectorAll('[data-primary]').length,
    result: (app.querySelector('[data-result]') || { getAttribute: () => null }).getAttribute('data-result'),
    showing: g.fightShowing !== null && g.fightShowing === g.state,
    phase: g.state ? g.state.phase : null,
  };
});

// ページの中で、#app の中身が替わるたびに、画面の名前と時刻を記録する
const logScreens = (browser) => browser.evaluate(() => {
  const app = document.getElementById('app');
  window.__t211log = [];
  new MutationObserver(() => {
    const page = app.querySelector(':scope > .screen');
    window.__t211log.push({ at: app.getAttribute('data-screen'), busy: !!page && page.hasAttribute('data-busy'), t: performance.now() });
  }).observe(app, { childList: true });
  return true;
});
const screensLog = (browser) => browser.evaluate(() => window.__t211log.slice());

// 画面の名前が name になるまで待つ（タップしない）。なれば where、ならなければ null
async function waitAt(browser, name, timeoutMs) {
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    const w = await where(browser);
    if (w.at === name) return w;
    await new Promise((r) => setTimeout(r, 25));
  }
  return null;
}

// 試合の画面を見せていた長さ（ms）：最初に fight に替わってから、次の画面に替わるまで
function fightStay(log) {
  const i = log.findIndex((x) => x.at === 'fight');
  const j = log.findIndex((x, k) => k > i && x.at !== 'fight');
  return i >= 0 && j > i ? Math.round(log[j].t - log[i].t) : null;
}

// 「スピン」を1回だけ押して、止まったリール → 試合 → 次の期の練習 まで、追加のタップなしで進むか（完了条件3）
async function oneTapThroughFight(app, browser, preset, kind, autoMs) {
  const label = `fight:${preset} の手前`;
  await openPreset(app, browser, 'practice');
  const pre = await toBeforeFight(browser, preset === null ? null : preset);
  let p = await practiceNow(browser);
  expect.soft(p.at, `${label}: 練習`).toBe('practice');
  expect.soft(p.stage, `${label}: スピンの前`).toBe('ready');
  expect.soft(p.term, `${label}: 期`).toBe(pre.term);
  await keepState(browser);
  await logScreens(browser);

  // タップはこの1回だけ
  await browser.locator('#app [data-primary]').tap();
  const atFight = await waitAt(browser, 'fight', 5000);
  expect.soft(atFight, `${label}: スピンのあと、タップなしで試合の画面が出る`).not.toBe(null);
  const f = await fightNow(browser);
  expect.soft(f.kind, `${label}: 試合の種類`).toBe(kind);
  expect.soft(f.challenge, `${label}: 王座に挑む試合ではない`).toBe(false);
  expect.soft(f.autoMs, `${label}: タップなしで進む待ち時間（fightShow）`).toBe(autoMs);
  expect.soft(f.timer, `${label}: 残り時間の帯`).toBe(true);
  expect.soft(f.primaries, `${label}: 主ボタン「次へ」`).toBe(1);
  expect.soft(f.showing, `${label}: game.fightShowing`).toBe(true);
  expect.soft(await sameAsEngine(browser, { type: 'spin' }), `${label}: 試合の画面に来るまでに spin を1回だけ`).toBe(true);

  const left = await waitLeave(browser, 'fight', autoMs + 3000);
  expect.soft(left.ms, `${label}: 試合の画面がタップなしで進む`).not.toBe(null);
  p = await practiceNow(browser);
  expect.soft(p.at, `${label}: 次の期の練習`).toBe('practice');
  expect.soft(p.phase).toBe('term');
  expect.soft(p.stage, `${label}: 次の期はスピンの前`).toBe('ready');
  expect.soft(p.busy).toBe(false);
  expect.soft(p.term, `${label}: 期は1つだけ進む`).toBe(pre.term + 1);
  expect.soft(p.pageTerm).toBe(String(pre.term + 1));
  expect.soft(await sameAsEngine(browser, { type: 'spin' }), `${label}: 移るときに操作を送った`).toBe(true);
  expect.soft(await browser.evaluate(() => globalThis.Dopa.ui.game.fightShowing), `${label}: 見せ終えたら fightShowing を捨てる`).toBe(null);

  // そのまま待っても、もう進まない
  await markPainted(browser);
  expect.soft(await waitPainted(browser, 1500), `${label}: 待っていたら、また進んだ`).toBe(null);
  const log = await screensLog(browser);
  expect.soft(squash(log.map((x) => (x.busy ? `${x.at}:busy` : x.at))), `${label}: 通った画面`).toEqual(['practice:busy', 'fight', 'practice']);
  const stay = fightStay(log);
  console.log(`T-211 fight:${preset}: 試合の画面を見せた長さ ${stay} ms（data-auto-ms ${f.autoMs}）`);
  // 印の時刻は描いた処理の終わりなので、タイマーを掛けた時刻より数 ms 遅れうる。その分の 50ms だけ見込む。遅れは待ち時間 + 1秒まで
  expect.soft(stay !== null && stay >= autoMs - 50, `${label}: 早すぎる（${stay} ms）`).toBe(true);
  expect.soft(stay !== null && stay <= autoMs + 1000, `${label}: 遅すぎる（${stay} ms）`).toBe(true);
}

// T-211 の完了条件3・4・5【動き】と K3：
// 3. 「スピン」1回で、止まったリール → 試合 → 次の期の練習まで、追加のタップなし（アマの大会、ふつうの試合、防衛戦。ランキング戦の負けも）。期は1つだけ進む
// 4. 王座に挑む試合は、結果で止まり、「次へ」で進む
// 5. 試合のない期は試合の画面を出さない
// K3. ?screen= で開いた試合の画面は自動で進まない
// 待ち時間は src/ui/timing.js の fightShow（ふだん 2400ms、動きを減らす設定で 1200ms）
test('T-211 fight one tap', async ({ app, browser }) => {
  const net = await guard(browser);

  // 3：動きを減らす設定（e2e.config.mjs の reducedMotion: 'reduce'）
  await oneTapThroughFight(app, browser, 'amateur', 'amateur', 1200);
  await oneTapThroughFight(app, browser, null, 'b6', 1200);
  await oneTapThroughFight(app, browser, 'ko-loss', 'rankingBout', 1200);
  await oneTapThroughFight(app, browser, 'defense', 'defense', 1200);
  // ふだんの設定
  await browser.emulateMedia({ reducedMotion: 'no-preference' });
  await oneTapThroughFight(app, browser, 'defense', 'defense', 2400);
  await browser.emulateMedia({ reducedMotion: 'reduce' });

  // 4：王座に挑む試合（国内王座戦）は結果で止まる。「次へ」で進む（T-214 から、王座を獲ったあとの選択の画面 titlechoice）
  {
    const label = 'fight:title-win の手前';
    await openPreset(app, browser, 'practice');
    const pre = await toBeforeFight(browser, 'title-win');
    await keepState(browser);
    await logScreens(browser);
    await browser.locator('#app [data-primary]').tap();
    expect.soft(await waitAt(browser, 'fight', 5000), `${label}: スピンのあと、タップなしで試合の画面が出る`).not.toBe(null);
    const f = await fightNow(browser);
    expect.soft(f.kind, `${label}: 試合の種類`).toBe('titleDomestic');
    expect.soft(f.challenge, `${label}: 王座に挑む試合`).toBe(true);
    expect.soft(f.autoMs, `${label}: data-auto-ms がない`).toBe(null);
    expect.soft(f.timer, `${label}: 残り時間の帯がない`).toBe(false);
    expect.soft(f.primaries).toBe(1);
    expect.soft(await sameAsEngine(browser, { type: 'spin' }), `${label}: spin を1回だけ`).toBe(true);
    // ふだんの待ち時間（2400ms）より長く待っても進まない
    await markPainted(browser);
    expect.soft(await waitPainted(browser, 3000), `${label}: 結果で止まらずに進んだ`).toBe(null);
    expect.soft((await where(browser)).at).toBe('fight');
    const next = await press(browser, '#app [data-primary]');
    expect.soft(next && next.at, `${label}:「次へ」のあと`).toBe('titlechoice');
    expect.soft(await sameAsEngine(browser, { type: 'spin' }), `${label}:「次へ」は操作を送らずに移るだけ`).toBe(true);
    const log = await screensLog(browser);
    expect.soft(squash(log.map((x) => (x.busy ? `${x.at}:busy` : x.at))), `${label}: 通った画面`).toEqual(['practice:busy', 'fight', 'titlechoice']);
    expect.soft(await browser.evaluate(() => globalThis.Dopa.ui.game.view().boxer.term), `${label}: 期は1つだけ進む`).toBe(pre.term + 1);
  }

  // 5：試合のない期（シード2、怪我で次の期は試合がない）は、止まったリールのあと、試合の画面を出さずに次の期の練習へ
  {
    const label = '試合のない期';
    await openPreset(app, browser, 'practice');
    const pre = await toBeforeFight(browser, 'nofight');
    await keepState(browser);
    await logScreens(browser);
    await browser.locator('#app [data-primary]').tap();
    const after = await afterSpin(browser, 5000);
    expect.soft(after && after.at, `${label}: 次の期の練習`).toBe('practice');
    expect.soft(after && after.fight, `${label}: 試合の画面を通った`).toBe(false);
    const ev = await browser.evaluate(() => {
      const events = globalThis.Dopa.ui.game.events || [];
      return { started: events.some((e) => e && e.type === 'fightStarted'), noFight: events.some((e) => e && e.type === 'fightResult' && e.result === 'noFight') };
    });
    expect.soft(ev, `${label}: スピンのイベント`).toEqual({ started: false, noFight: true });
    const p = await practiceNow(browser);
    expect.soft(p.term, `${label}: 期は1つだけ進む`).toBe(pre.term + 1);
    expect.soft(await sameAsEngine(browser, { type: 'spin' })).toBe(true);
    await markPainted(browser);
    expect.soft(await waitPainted(browser, 1500), `${label}: 待っていたら、また進んだ`).toBe(null);
    const log = await screensLog(browser);
    expect.soft(squash(log.map((x) => (x.busy ? `${x.at}:busy` : x.at))), `${label}: 通った画面`).toEqual(['practice:busy', 'practice']);
  }

  // K3：?screen= で開いた試合の画面は、自動で進まない（帯も data-auto-ms も出さない）。「次へ」を押せば進む
  for (const [preset, then] of [[null, 'practice'], ['amateur', 'practice'], ['ko-loss', 'practice'], ['title-win', 'titlechoice'], ['defense', 'practice']]) {
    const label = `fight:${preset}`;
    await openPreset(app, browser, 'fight', preset);
    const f = await fightNow(browser);
    expect.soft(f.autoMs, `${label}: data-auto-ms`).toBe(null);
    expect.soft(f.timer, `${label}: 帯`).toBe(false);
    expect.soft(f.showing, `${label}: game.fightShowing`).toBe(false);
    await keepState(browser);
    await markPainted(browser);
    expect.soft(await waitPainted(browser, preset === null ? 3000 : 1500), `${label} が進んだ`).toBe(null);
    expect.soft(await sameState(browser), `${label} の state が変わった`).toBe(true);
    const next = await press(browser, '#app [data-primary]');
    expect.soft(next && next.at, `${label}:「次へ」のあと`).toBe(then);
    expect.soft(await sameState(browser), `${label}:「次へ」は操作を送らずに移るだけ`).toBe(true);
  }

  expect.soft(await problems(browser)).toEqual([]);
  expect(net).toEqual([]);
});

// ---- T-212：知らせ（1）。プロテスト、昇格・ランキング、節目のまとめ ----

// 知らせの画面のボタン（画面の順）と、いまの進行
async function noticeNow(browser) {
  return browser.evaluate(() => {
    const app = document.getElementById('app');
    const page = app.firstElementChild;
    const g = globalThis.Dopa.ui.game;
    const buttons = page ? [...page.querySelectorAll('button')] : [];
    const rect = (n) => (n ? n.getBoundingClientRect() : null);
    const giveup = app.querySelector('[data-action="giveup"]');
    const primary = app.querySelector('[data-primary]');
    return {
      at: app.getAttribute('data-screen'),
      unknown: app.hasAttribute('data-screen-unknown') ? app.getAttribute('data-screen-unknown') : null,
      phase: g.state ? g.state.phase : null,
      ending: g.state && g.state.result ? g.state.result.ending || null : null,
      verdict: page ? page.getAttribute('data-verdict') : null,
      buttons: buttons.map((b) => b.getAttribute('data-action')),
      primaries: app.querySelectorAll('[data-primary]').length,
      primaryAction: primary ? primary.getAttribute('data-action') : null,
      lastIsPrimary: buttons.length > 0 && buttons[buttons.length - 1].hasAttribute('data-primary'),
      giveup: giveup ? {
        confirm: giveup.hasAttribute('data-confirm'),
        armed: giveup.hasAttribute('data-armed'),
        text: giveup.textContent,
        above: rect(giveup).bottom <= rect(primary).top,
        tapSize: Math.min(rect(giveup).width, rect(giveup).height),
      } : null,
      answers: g.actions().filter((a) => a.type === 'answer').map((a) => a.yes),
      canNext: g.actions().some((a) => a.type === 'next'),
    };
  });
}

// 見本ごとに「次へ」を押して着く所（画面/局面。見本のシードで決まる）。プロテストに合格すると成長型の判明の milestone、
// 級の昇格のあとも milestone。ランカー入り・王座挑戦の声のあとは次の期の練習。成長型の判明（プロテスト合格）のあとは
// 階級の変更、高校の終わりの節目（milestone:many）のあとはプロテスト
const NOTICE_NEXT = {
  'protest:null': 'milestone/milestone', 'protest:exempt': 'milestone/milestone',
  'promote:null': 'milestone/milestone', 'promote:ranked': 'practice/term', 'promote:challenge': 'practice/term',
  'milestone:null': 'classchange/classChange', 'milestone:many': 'protest/proTest',
};

// T-212 の完了条件1・2【動き】：知らせの3画面は、いちばん下に主ボタン「次へ」が1つ。押すと next を1回送り、
// 次の局面の画面へ進む（同じ画面のまま止まらない。描き直され、着いた画面は局面に合う本物の画面）
test('T-212 notice next', async ({ app, browser }) => {
  const net = await guard(browser);
  const landed = {};
  for (const label of Object.keys(NOTICE_NEXT)) {
    const [screen, p] = label.split(':');
    const preset = p === 'null' ? null : p;
    await openPreset(app, browser, screen, preset);
    const n = await noticeNow(browser);
    expect.soft(n.primaries, `${label}: 主ボタンの数`).toBe(1);
    expect.soft(n.primaryAction, `${label}: 主ボタンは「次へ」`).toBe('next');
    expect.soft(n.lastIsPrimary, `${label}: いちばん下が主ボタン`).toBe(true);
    expect.soft(n.buttons, `${label}: ボタン`).toEqual(['next']);
    expect.soft(n.canNext, `${label}: actions に next`).toBe(true);
    await keepState(browser);
    const next = await press(browser, '#app [data-primary]');
    expect.soft(next, `${label}:「次へ」で描き直された`).not.toBe(null);
    expect.soft(next && next.ready, `${label}: 着いた画面が描けた`).toBe('1');
    expect.soft(await sameAsEngine(browser, { type: 'next' }), `${label}:「次へ」で next を1回`).toBe(true);
    const after = await noticeNow(browser);
    landed[label] = `${next && next.at}/${after.phase}`;
  }
  expect.soft(landed, '「次へ」で着いた所（画面/局面）').toEqual(NOTICE_NEXT);
  expect.soft(await problems(browser)).toEqual([]);
  expect(net).toEqual([]);
});

// T-212 の完了条件3【動き】：protest:fail は「あきらめる」（上の段、2回押し）と「もう一度受ける」（主ボタン、いちばん下）。
// 「もう一度受ける」→ answer yes を1回送り、もう1期（練習の画面、局面 term）。
// 「あきらめる」→ 1回目は確かめの見た目だけ（描き直さず、state も変わらない）。2回目で answer no を1回送り、
// 結果カード（T-215 から result）へ
test('T-212 protest fail', async ({ app, browser }) => {
  const net = await guard(browser);

  await openPreset(app, browser, 'protest', 'fail');
  let n = await noticeNow(browser);
  expect.soft(n.verdict, '不合格').toBe('fail');
  expect.soft(n.answers.sort(), 'actions の answer').toEqual([false, true]);
  expect.soft(n.buttons, 'ボタンの並び').toEqual(['giveup', 'retake']);
  expect.soft(n.primaries).toBe(1);
  expect.soft(n.primaryAction, '主ボタンは「もう一度受ける」').toBe('retake');
  expect.soft(n.lastIsPrimary, 'いちばん下が主ボタン').toBe(true);
  expect.soft(n.giveup && n.giveup.confirm, '「あきらめる」は2回押し').toBe(true);
  expect.soft(n.giveup && n.giveup.armed, '開いた時点では確かめの見た目でない').toBe(false);
  expect.soft(n.giveup && n.giveup.above, '「あきらめる」は主ボタンより上の段').toBe(true);
  expect.soft(n.giveup && n.giveup.tapSize >= 44, `押す所が44px以上（${n.giveup && n.giveup.tapSize}）`).toBe(true);

  // 「もう一度受ける」→ もう1期
  await keepState(browser);
  const again = await press(browser, '#app [data-primary]');
  expect.soft(again && again.at, '「もう一度受ける」のあと').toBe('practice');
  expect.soft((await noticeNow(browser)).phase, '「もう一度受ける」のあとの局面').toBe('term');
  expect.soft(await sameAsEngine(browser, { type: 'answer', yes: true }), '「もう一度受ける」で answer yes を1回').toBe(true);

  // 「あきらめる」1回目：確かめの見た目だけ
  await openPreset(app, browser, 'protest', 'fail');
  await keepState(browser);
  await markPainted(browser);
  await browser.locator('#app [data-action="giveup"]').tap();
  expect.soft(await waitPainted(browser, 300), '1回目で画面ごと描き直した').toBe(null);
  expect.soft(await sameState(browser), '1回目で state が変わった').toBe(true);
  n = await noticeNow(browser);
  expect.soft(n.giveup && n.giveup.armed, '1回目で確かめの見た目').toBe(true);
  expect.soft(n.giveup && n.giveup.text, '1回目の文字').toBe('もう一度押すと引退');
  expect.soft(n.at).toBe('protest');

  // 2回目：answer no を1回送って、結果カード（T-215）へ
  const end = await press(browser, '#app [data-action="giveup"]');
  expect.soft(end && end.at, '2回目のあと').toBe('result');
  n = await noticeNow(browser);
  expect.soft(n.unknown, '画面のない局面でない').toBe(null);
  expect.soft(n.phase).toBe('result');
  expect.soft(await sameAsEngine(browser, { type: 'answer', yes: false }), '2回目で answer no を1回').toBe(true);

  expect.soft(await problems(browser)).toEqual([]);
  expect(net).toEqual([]);
});

// ---- T-213：知らせ（2）。怪我の知らせ、移籍の話 ----

// いまの画面のボタン（画面の順）と、主ボタンでない data-action の要素（2回押しの「移籍する」など）の様子
async function screenNow(browser, sub) {
  return browser.evaluate((s) => {
    const app = document.getElementById('app');
    const page = app.querySelector(':scope > .screen');
    const g = globalThis.Dopa.ui.game;
    const buttons = page ? [...page.querySelectorAll('button')] : [];
    const rect = (n) => (n ? n.getBoundingClientRect() : null);
    const b = s ? app.querySelector(`[data-action="${s}"]`) : null;
    const primary = app.querySelector('[data-primary]');
    const unknown = app.hasAttribute('data-screen-unknown') ? app.getAttribute('data-screen-unknown') : null;
    return {
      at: unknown !== null ? `lost:${unknown}` : app.getAttribute('data-screen'),
      unknown,
      term: g.state && g.state.phase === 'term' ? globalThis.Dopa.engine.view(g.state).boxer.term : null,
      injury: page ? page.getAttribute('data-injury') : null,
      phase: g.state ? g.state.phase : null,
      ending: g.state && g.state.result ? g.state.result.ending || null : null,
      buttons: buttons.map((x) => x.getAttribute('data-action')),
      primaries: app.querySelectorAll('[data-primary]').length,
      primaryAction: primary ? primary.getAttribute('data-action') : null,
      lastIsPrimary: buttons.length > 0 && buttons[buttons.length - 1].hasAttribute('data-primary'),
      sub: b ? {
        confirm: b.hasAttribute('data-confirm'),
        armed: b.hasAttribute('data-armed'),
        text: b.textContent,
        above: rect(b).bottom <= rect(primary).top,
        tapSize: Math.min(rect(b).width, rect(b).height),
      } : null,
      text: page ? page.innerText : '',
      stopSeen: g.stopSeen !== null && g.stopSeen === g.state,
    };
  }, sub || null);
}

// 取っておいた state に action を直に渡したときの局面の画面（画面名。画面がなければ 'lost:局面'）。
// 押したあとに着くべき所を、エンジンと進行の表（game.screenOf）から決める。勇退（retired の ending が honorable）で
// 局面が result になるときは、結果カードの前の勇退の画面（honor。T-215 の完了条件1）
const expectedAfter = (browser, action) => browser.evaluate((a) => {
  const g = globalThis.Dopa.ui.game;
  const out = globalThis.Dopa.engine.apply(window.__t205state, a);
  const phase = out.state.phase;
  const honorable = out.events.some((e) => e && e.type === 'retired' && e.ending === 'honorable');
  if (phase === 'result' && honorable && globalThis.Dopa.ui.hasScreen('honor')) return 'honor';
  const screen = g.screenOf(phase);
  return screen && globalThis.Dopa.ui.hasScreen(screen) ? screen : `lost:${phase}`;
}, action);

// 怪我の具体的な言い方（config.injury.labels の言い方と、その部位の語。見本のイベントの note）が画面の文字にないか
const concreteWords = (browser) => browser.evaluate(() => {
  const g = globalThis.Dopa.ui.game;
  const labels = Object.values(globalThis.Dopa.config.injury.labels || {});
  const words = new Set(labels);
  for (const l of labels) for (const w of l.split(/[・の]/)) if (w.length >= 2 && w !== '怪我') words.add(w);
  for (const e of g.events || []) if (e && e.type === 'injury' && e.note) words.add(e.note);
  const cur = g.state ? globalThis.Dopa.engine.view(g.state).current : null;
  if (cur && cur.note) words.add(cur.note);
  return [...words];
});
function expectNoConcrete(text, words, label) {
  expect.soft(words.length > 0, `${label}: 調べる言い方がある`).toBe(true);
  expect.soft(words.filter((w) => text.includes(w)), `${label}: 画面に出た傷病の具体的な言い方`).toEqual([]);
}

// 見本（screen:preset）の道を、最後の繰り返しだけ「次のスピンが hit になる期（局面 term）」で止めた state を作り、練習の画面を
// 流れの中として出す（toBeforeFight と同じ作り方）。hit は 'stop'（重傷でドクターストップ）か 'light'（軽傷だけ、引退しない）
const toBeforeSpin = (browser, screen, preset, hit) => browser.evaluate(([sc, p, h]) => {
  const D = globalThis.Dopa;
  const E = D.engine;
  const ui = D.ui;
  const game = ui.game;
  const base = ui.presets.find(sc, p);
  const hits = (s) => {
    const o = E.apply(s, { type: 'spin' });
    const inj = o.events.filter((e) => e && e.type === 'injury');
    if (h === 'stop') return o.state.phase === 'result' && inj.some((e) => e.effect === 'retire') && o.events.some((e) => e && e.type === 'retired' && e.ending === 'doctorStop');
    return o.state.phase === 'term' && inj.length === 1 && inj[0].severity === 'light';
  };
  const steps = base.steps.slice();
  const last = steps[steps.length - 1];
  steps[steps.length - 1] = { repeat: last.repeat, until: (view, state) => view.phase === 'term' && hits(state), max: last.max };
  const out = ui.presets.run(Object.assign({}, base, { preset: null, steps, stop: null, expect: null }));
  game.state = out.state;
  game.seed = out.seed;
  game.events = out.events;
  game.draft = null;
  game.saved = out.saved;
  game.seniorPicks = null;
  game.gymArmed = null;
  game.showing = null;
  game.fightShowing = null;
  game.practiceDetail = false;
  game.stopSeen = null;
  ui.show('practice');
  const after = E.apply(out.state, { type: 'spin' });
  return {
    phase: out.state.phase,
    term: E.view(out.state).boxer.term,
    injuries: after.events.filter((e) => e && e.type === 'injury').map((e) => `${e.severity}/${e.at}/${e.effect}`),
    fight: after.events.some((e) => e && e.type === 'fightStarted'),
  };
}, [screen, preset, hit]);

// スピンを押したあと、着く所の条件 done(where) になるまで進める。止まったリールと、タップなしで進む試合は待つ。
// 王座に挑む試合（止まる試合）だけ「次へ」を押す。通った画面を返す（着かなければ最後に null）
async function followUntil(browser, done, timeoutMs = 20_000) {
  const seen = [];
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    const w = await where(browser);
    const name = w.at;
    if (seen[seen.length - 1] !== name) seen.push(name);
    if (done(w) && !w.busy) return seen;
    if (w.at === 'fight' && !w.auto && !w.busy) {
      await press(browser, '#app [data-primary]');
      continue;
    }
    await new Promise((r) => setTimeout(r, 50));
  }
  seen.push(null);
  return seen;
}

// T-213 の完了条件1【動き】：中傷（局面 injury）は、いちばん下に主ボタン「次へ」が1つ。押すと next を1回送り、次の局面の画面へ。
// 画面に怪我の具体的な言い方が出ない（PO の決定：出すのは「中傷」などの重さの言い方だけ）
test('T-213 injury next', async ({ app, browser }) => {
  const net = await guard(browser);
  await openPreset(app, browser, 'injury');
  const s = await screenNow(browser);
  expect.soft(s.phase, '局面').toBe('injury');
  expect.soft(s.injury, '中傷の形').toBe('mid');
  expect.soft(s.buttons, 'ボタン').toEqual(['next']);
  expect.soft(s.primaries).toBe(1);
  expect.soft(s.primaryAction, '主ボタンは「次へ」').toBe('next');
  expect.soft(s.lastIsPrimary, 'いちばん下が主ボタン').toBe(true);
  expect.soft(s.text.includes('中傷'), '重さの言い方「中傷」').toBe(true);
  expectNoConcrete(s.text, await concreteWords(browser), 'injury');
  await keepState(browser);
  const want = await expectedAfter(browser, { type: 'next' });
  const next = await press(browser, '#app [data-primary]');
  expect.soft(next, '「次へ」で描き直された').not.toBe(null);
  expect.soft(next && next.ready, '着いた画面が描けた').toBe('1');
  expect.soft(await sameAsEngine(browser, { type: 'next' }), '「次へ」で next を1回').toBe(true);
  const after = await screenNow(browser);
  expect.soft(after.at, '着いた画面').toBe(want);
  expect.soft(want, '怪我の知らせのまま止まらない').not.toBe('injury');
  expect.soft(await problems(browser)).toEqual([]);
  expect(net).toEqual([]);
});

// T-213 の完了条件2【動き】（見本から）：injury:stop は局面 result のまま「ドクターストップ」を出す。「次へ」は操作を送らず
// （state は変わらない）、結果カード（T-215 から result。勇退の画面は通らない）へ。もう一度 go() しても怪我の知らせに戻らない（1回だけ）
test('T-213 doctor stop preset', async ({ app, browser }) => {
  const net = await guard(browser);
  await openPreset(app, browser, 'injury', 'stop');
  let s = await screenNow(browser);
  expect.soft(s.phase, '局面').toBe('result');
  expect.soft(s.ending, '終わり方').toBe('doctorStop');
  expect.soft(s.injury, '重傷の形').toBe('stop');
  expect.soft(s.text.includes('ドクターストップ'), '「ドクターストップ」').toBe(true);
  expect.soft(s.text.includes('重傷'), '重さの言い方「重傷」').toBe(true);
  expect.soft(s.buttons, 'ボタン').toEqual(['next']);
  expect.soft(s.primaryAction).toBe('next');
  expect.soft(s.lastIsPrimary).toBe(true);
  expectNoConcrete(s.text, await concreteWords(browser), 'injury:stop');
  await keepState(browser);
  const end = await press(browser, '#app [data-primary]');
  expect.soft(end && end.at, '「次へ」のあと').toBe('result');
  s = await screenNow(browser);
  expect.soft(s.unknown, '画面のない局面でない').toBe(null);
  expect.soft(await sameState(browser), '「次へ」で state は変わらない（操作を送らない）').toBe(true);
  expect.soft(s.stopSeen, 'game.stopSeen にいまの state').toBe(true);
  await browser.evaluate(() => { globalThis.Dopa.ui.game.go(); return true; });
  s = await screenNow(browser);
  expect.soft(s.at, 'もう一度 go() しても結果カードのまま').toBe('result');
  expect.soft(await problems(browser)).toEqual([]);
  expect(net).toEqual([]);
});

// T-213 の完了条件2【動き】（本物の流れ）：injury:stop の見本の道で、重傷になるスピンの手前の練習から「スピン」を押すと、
// 止まったリール → 試合 → 怪我の知らせ（ドクターストップ）と進み、「次へ」で結果カード（result）へ
test('T-213 doctor stop flow', async ({ app, browser }) => {
  const net = await guard(browser);
  await openPreset(app, browser, 'practice');
  const pre = await toBeforeSpin(browser, 'injury', 'stop', 'stop');
  expect.soft(pre.phase, 'スピンの前').toBe('term');
  expect.soft(pre.injuries, '次のスピンの怪我').toEqual(['severe/fight/retire']);
  expect.soft(pre.fight, '次のスピンに試合がある').toBe(true);
  await keepState(browser);
  await markPainted(browser);
  await browser.locator('#app [data-primary]').tap();
  expect.soft(await waitPainted(browser), 'スピンで描き直された').not.toBe(null);
  const path = await followUntil(browser, (w) => w.at === 'injury');
  expect.soft(path, '通った画面').toEqual(['practice', 'fight', 'injury']);
  let s = await screenNow(browser);
  expect.soft(s.injury, '重傷の形').toBe('stop');
  expect.soft(s.phase).toBe('result');
  expect.soft(await sameAsEngine(browser, { type: 'spin' }), 'ここまでに spin を1回だけ').toBe(true);
  expectNoConcrete(s.text, await concreteWords(browser), '流れの injury:stop');
  const end = await press(browser, '#app [data-primary]');
  expect.soft(end && end.at, '「次へ」のあと').toBe('result');
  s = await screenNow(browser);
  expect.soft(s.unknown).toBe(null);
  expect.soft(s.ending).toBe('doctorStop');
  expect.soft(await problems(browser)).toEqual([]);
  expect(net).toEqual([]);
});

// T-213 の完了条件2【動き】：軽傷では怪我の知らせを出さない（エンジンが局面 injury を出さない）。軽傷だけのスピンの手前の練習から
// 「スピン」を押すと、怪我の知らせを通らずに次の期の練習へ。道は transfer の見本（シード1）：9期目のスピンが練習の軽傷だけで、
// 次の期も局面 term（injury の見本のシード2は、軽傷のあとが引退勧告で、ほかの見本の道も軽傷のあとが term にならない）
test('T-213 light no notice', async ({ app, browser }) => {
  const net = await guard(browser);
  await openPreset(app, browser, 'practice');
  const pre = await toBeforeSpin(browser, 'transfer', null, 'light');
  expect.soft(pre.phase, 'スピンの前').toBe('term');
  expect.soft(pre.injuries.length === 1 && pre.injuries[0].startsWith('light/'), `次のスピンは軽傷だけ（${pre.injuries}）`).toBe(true);
  await keepState(browser);
  await markPainted(browser);
  await browser.locator('#app [data-primary]').tap();
  expect.soft(await waitPainted(browser), 'スピンで描き直された').not.toBe(null);
  const path = await followUntil(browser, (w) => w.at === 'practice' && w.ready === '1');
  const s = await screenNow(browser);
  expect.soft(path.includes('injury'), `怪我の知らせを通った（${path}）`).toBe(false);
  expect.soft(path[path.length - 1], '次の期の練習に着いた').toBe('practice');
  expect.soft(s.phase, '局面').toBe('term');
  expect.soft(s.term, '期は1つだけ進む').toBe(pre.term + 1);
  expect.soft(await sameAsEngine(browser, { type: 'spin' }), 'spin を1回だけ').toBe(true);
  expect.soft(await problems(browser)).toEqual([]);
  expect(net).toEqual([]);
});

// T-213 の完了条件3【動き】：transfer は「移籍する」（上の段、2回押し）と「断って残る」（主ボタン、いちばん下）。
// 「断って残る」→ answer no を1回送り、次の局面の画面へ。「移籍する」→ 1回目は確かめの見た目だけ（描き直さず、state も変わらない）。
// 2回目で answer yes を1回送り、次の局面の画面へ（ジムが誘ってきたジムに替わる）
test('T-213 transfer', async ({ app, browser }) => {
  const net = await guard(browser);

  await openPreset(app, browser, 'transfer');
  let s = await screenNow(browser, 'transfer');
  expect.soft(s.phase, '局面').toBe('transfer');
  expect.soft(s.buttons, 'ボタンの並び').toEqual(['transfer', 'stay']);
  expect.soft(s.primaries).toBe(1);
  expect.soft(s.primaryAction, '主ボタンは「断って残る」').toBe('stay');
  expect.soft(s.lastIsPrimary, 'いちばん下が主ボタン').toBe(true);
  expect.soft(s.sub && s.sub.confirm, '「移籍する」は2回押し').toBe(true);
  expect.soft(s.sub && s.sub.armed, '開いた時点では確かめの見た目でない').toBe(false);
  expect.soft(s.sub && s.sub.above, '「移籍する」は主ボタンより上の段').toBe(true);
  expect.soft(s.sub && s.sub.tapSize >= 44, `押す所が44px以上（${s.sub && s.sub.tapSize}）`).toBe(true);
  const offer = await browser.evaluate(() => globalThis.Dopa.engine.view(globalThis.Dopa.ui.game.state).current.gym);

  // 「断って残る」→ 次の画面
  await keepState(browser);
  let want = await expectedAfter(browser, { type: 'answer', yes: false });
  const stay = await press(browser, '#app [data-primary]');
  expect.soft(stay && stay.ready, '「断って残る」のあと描けた').toBe('1');
  expect.soft(await sameAsEngine(browser, { type: 'answer', yes: false }), '「断って残る」で answer no を1回').toBe(true);
  s = await screenNow(browser);
  expect.soft(s.at, '「断って残る」のあとの画面').toBe(want);
  expect.soft(want, '移籍の話のまま止まらない').not.toBe('transfer');
  const stayedGym = await browser.evaluate(() => globalThis.Dopa.ui.game.state.gym.key);
  expect.soft(stayedGym === offer, '断ったのにジムが替わった').toBe(false);

  // 「移籍する」1回目：確かめの見た目だけ
  await openPreset(app, browser, 'transfer');
  await keepState(browser);
  await markPainted(browser);
  await browser.locator('#app [data-action="transfer"]').tap();
  expect.soft(await waitPainted(browser, 300), '1回目で画面ごと描き直した').toBe(null);
  expect.soft(await sameState(browser), '1回目で state が変わった').toBe(true);
  s = await screenNow(browser, 'transfer');
  expect.soft(s.sub && s.sub.armed, '1回目で確かめの見た目').toBe(true);
  expect.soft(s.sub && s.sub.text, '1回目の文字').toBe('もう一度押すと移籍');
  expect.soft(s.at).toBe('transfer');

  // 2回目：answer yes を1回送って、次の画面へ
  want = await expectedAfter(browser, { type: 'answer', yes: true });
  const moved = await press(browser, '#app [data-action="transfer"]');
  expect.soft(moved && moved.ready, '2回目のあと描けた').toBe('1');
  expect.soft(await sameAsEngine(browser, { type: 'answer', yes: true }), '2回目で answer yes を1回').toBe(true);
  s = await screenNow(browser);
  expect.soft(s.at, '「移籍する」のあとの画面').toBe(want);
  expect.soft(want, '移籍の話のまま止まらない').not.toBe('transfer');
  expect.soft(await browser.evaluate(() => globalThis.Dopa.ui.game.state.gym.key), '移ったジム').toBe(offer);

  expect.soft(await problems(browser)).toEqual([]);
  expect(net).toEqual([]);
});

// ---- T-214：王座を獲ったあとの選択と、引退勧告 ----

// いまの画面の、ボタンの様子（画面の順）と、勝率・見込みの目安、view の選択肢
async function choiceNow(browser) {
  return browser.evaluate(() => {
    const app = document.getElementById('app');
    const page = app.querySelector(':scope > .screen');
    const g = globalThis.Dopa.ui.game;
    const v = g.state ? globalThis.Dopa.engine.view(g.state) : null;
    const primary = app.querySelector('[data-primary]');
    const rect = (n) => n.getBoundingClientRect();
    const buttons = page ? [...page.querySelectorAll('button')] : [];
    const unknown = app.hasAttribute('data-screen-unknown') ? app.getAttribute('data-screen-unknown') : null;
    return {
      at: unknown !== null ? `lost:${unknown}` : app.getAttribute('data-screen'),
      phase: g.state ? g.state.phase : null,
      ending: g.state && g.state.result ? g.state.result.ending || null : null,
      titleArmed: g.titleArmed ?? null,
      choices: v && v.phase === 'titleChoice' ? (v.choices || []).map((c) => ({ key: c.key, chance: c.chance ?? null, strength: c.strength ?? null })) : null,
      current: v && v.phase === 'advice' ? JSON.parse(JSON.stringify(v.current)) : null,
      nextFight: g.state && g.state.career ? g.state.career.nextFight ?? null : null,
      buttons: buttons.map((b) => ({
        action: b.getAttribute('data-action'),
        text: b.textContent,
        primary: b.hasAttribute('data-primary'),
        confirm: b.hasAttribute('data-confirm'),
        armed: b.hasAttribute('data-armed'),
        above: primary ? rect(b).bottom <= rect(primary).top : null,
        tapSize: Math.min(rect(b).width, rect(b).height),
      })),
      primaries: app.querySelectorAll('[data-primary]').length,
      odds: [...app.querySelectorAll('[data-odds]')].map((o) => ({
        key: o.getAttribute('data-odds'),
        strength: (o.querySelector('[data-strength]') || {}).textContent || null,
        chance: (o.querySelector('[data-chance]') || {}).textContent || null,
      })),
      text: page ? page.innerText : '',
    };
  });
}

// %の目安の言い方（画面の丸め方と同じ：整数へ丸め、0 より大きく 1% に届かなければ「1%未満」）
const pctText = (v) => (Math.round(v * 100) === 0 && v > 0 ? '1%未満' : `${Math.round(v * 100)}%`);

// 内部の点数と「ライン」が画面に出ていない（K9・企画書 U9）
function expectNoInternal(text, label) {
  expect.soft(['評価', 'ライン', '試合力'].filter((w) => text.includes(w)), `${label}: 出てはいけない言葉`).toEqual([]);
}

// 上の段の2回押しのボタンを1回押す：描き直さず、state も変わらない
async function armOnce(browser, action, label) {
  await keepState(browser);
  await markPainted(browser);
  await browser.locator(`#app [data-action="${action}"]`).tap();
  expect.soft(await waitPainted(browser, 300), `${label}: 1回目で画面ごと描き直した`).toBe(null);
  expect.soft(await sameState(browser), `${label}: 1回目で state が変わった`).toBe(true);
  return choiceNow(browser);
}

// 押して、エンジンに同じ操作を直に渡したときの局面の画面に着いたか（着いた画面の名前を返す）
async function pressAndSee(browser, selector, action, label) {
  await keepState(browser);
  const want = await expectedAfter(browser, action);
  const next = await press(browser, selector);
  expect.soft(next && next.ready, `${label}: 押したあと描けた`).toBe('1');
  expect.soft(await sameAsEngine(browser, action), `${label}: ${JSON.stringify(action)} を1回`).toBe(true);
  const s = await choiceNow(browser);
  expect.soft(s.at, `${label}: 着いた画面`).toBe(want);
  return s;
}

const byAction = (s, a) => s.buttons.find((b) => b.action === a) || null;

// 勇退の画面（honor。T-215 の完了条件1）で、主ボタン「次へ」を押す：操作は送らず（state は変わらない）、結果カードへ
async function honorNext(browser, label) {
  await keepState(browser);
  let s = await choiceNow(browser);
  expect.soft(s.buttons.map((b) => `${b.action}:${b.primary}`), `${label}：勇退の画面のボタン`).toEqual(['next:true']);
  const next = await press(browser, '#app [data-primary]');
  expect.soft(next && next.at, `${label}：勇退の画面の「次へ」のあと`).toBe('result');
  expect.soft(await sameState(browser), `${label}：「次へ」で state は変わらない`).toBe(true);
  s = await choiceNow(browser);
  return s;
}

// T-214 の完了条件1・2・3【動き】：titlechoice。並び（上の段：返上して上へ・階級を変える・勇退する、いちばん下：防衛戦に出る）、
// 勝率の目安が2つ並ぶ。防衛 → 次の期。返上して上へ（2回押し）→ 次の期が王座戦。階級を変える（1回押し）→ classchange。
// 勇退する（2回押し）→ 勇退の画面（honor。T-215）→「次へ」→ 結果カード。2回押しは、1つを確かめにするとほかは元に戻る
test('T-214 titlechoice', async ({ app, browser }) => {
  const net = await guard(browser);

  await openPreset(app, browser, 'titlechoice');
  let s = await choiceNow(browser);
  expect.soft(s.phase, '局面').toBe('titleChoice');
  expect.soft(s.choices.map((c) => c.key), 'view.choices').toEqual(['defend', 'moveUp', 'changeClass', 'retire']);
  expect.soft(s.buttons.map((b) => b.action), 'ボタンの並び').toEqual(['moveUp', 'changeClass', 'retire', 'defend']);
  expect.soft(s.primaries).toBe(1);
  expect.soft(s.buttons[s.buttons.length - 1].primary, 'いちばん下が主ボタン「防衛戦に出る」').toBe(true);
  expect.soft(s.buttons.map((b) => `${b.action}:${b.confirm}`), '2回押し').toEqual(['moveUp:true', 'changeClass:false', 'retire:true', 'defend:false']);
  expect.soft(s.buttons.filter((b) => !b.primary && !b.above).map((b) => b.action), '主ボタンより上の段にないもの').toEqual([]);
  expect.soft(s.buttons.filter((b) => b.tapSize < 44).map((b) => `${b.action}:${b.tapSize}`), '押す所が44px未満').toEqual([]);
  expect.soft(s.buttons.filter((b) => b.armed).length, '開いた時点で確かめの見た目のもの').toBe(0);
  // 完了条件2：E1 の値を並べて出す（画面で計算しない）
  const ch = (k) => s.choices.find((c) => c.key === k);
  expect.soft(s.odds, '勝率の目安が2つ並ぶ').toEqual([
    { key: 'defend', strength: ch('defend').strength, chance: pctText(ch('defend').chance) },
    { key: 'moveUp', strength: ch('moveUp').strength, chance: pctText(ch('moveUp').chance) },
  ]);
  expectNoInternal(s.text, 'titlechoice');

  // 防衛 → 次の期（練習）
  s = await pressAndSee(browser, '#app [data-primary]', { type: 'titleAction', choice: 'defend' }, '防衛戦に出る');
  expect.soft(s.at, '防衛のあと').toBe('practice');

  // 返上して上へ：1回目は確かめ。「勇退する」を1回押すと確かめが移る。もう一度「返上して上へ」を確かめにして、2回目で送る
  await openPreset(app, browser, 'titlechoice');
  s = await armOnce(browser, 'moveUp', '返上して上へ');
  expect.soft(byAction(s, 'moveUp'), '返上して上へ：確かめの見た目').toMatchObject({ armed: true, text: 'もう一度押すと返上して挑む' });
  s = await armOnce(browser, 'retire', '勇退する');
  expect.soft(byAction(s, 'retire'), '勇退する：確かめの見た目').toMatchObject({ armed: true, text: 'もう一度押すと勇退' });
  expect.soft(byAction(s, 'moveUp'), '返上して上へ：元に戻る').toMatchObject({ armed: false, text: '返上して上の王座へ' });
  s = await armOnce(browser, 'moveUp', '返上して上へ（もう一度）');
  expect.soft(byAction(s, 'moveUp'), '返上して上へ：確かめの見た目').toMatchObject({ armed: true });
  expect.soft(byAction(s, 'retire'), '勇退する：元に戻る').toMatchObject({ armed: false, text: '勇退する' });
  s = await pressAndSee(browser, '#app [data-action="moveUp"]', { type: 'titleAction', choice: 'moveUp' }, '返上して上へ（2回目）');
  expect.soft(s.at, '返上のあと').toBe('practice');
  // 次の期が王座戦：スピンすると、王座に挑む試合（止まる試合）が出る
  const upFight = s.nextFight;
  await keepState(browser);
  await browser.locator('#app [data-primary]').tap();
  expect.soft(await waitAt(browser, 'fight', 5000), '返上の次の期のスピンで試合の画面').not.toBe(null);
  const f = await fightNow(browser);
  expect.soft(f.kind, '次の期の試合の種類（返上で決まった王座戦）').toBe(upFight);
  expect.soft(f.challenge, '王座に挑む試合').toBe(true);
  expect.soft(await sameAsEngine(browser, { type: 'spin' }), 'spin を1回だけ').toBe(true);

  // 階級を変える（1回押し）→ classchange
  await openPreset(app, browser, 'titlechoice');
  s = await pressAndSee(browser, '#app [data-action="changeClass"]', { type: 'titleAction', choice: 'changeClass' }, '階級を変える');
  expect.soft(s.at, '階級を変えるのあと').toBe('classchange');

  // 勇退する：1回目は確かめ、2回目で送って結果へ（終わり方は勇退）
  await openPreset(app, browser, 'titlechoice');
  s = await armOnce(browser, 'retire', '勇退する');
  expect.soft(byAction(s, 'retire'), '勇退する：確かめの見た目').toMatchObject({ armed: true, text: 'もう一度押すと勇退' });
  s = await pressAndSee(browser, '#app [data-action="retire"]', { type: 'titleAction', choice: 'retire' }, '勇退する（2回目）');
  expect.soft(s.at, '勇退のあと').toBe('honor');
  expect.soft(s.ending, '終わり方').toBe('honorable');
  s = await honorNext(browser, '勇退する');

  // titlechoice:confirm：開いた時点で「勇退する」が確かめの見た目。押すと1回で送る
  await openPreset(app, browser, 'titlechoice', 'confirm');
  s = await choiceNow(browser);
  expect.soft(byAction(s, 'retire'), 'confirm：勇退するが確かめの見た目').toMatchObject({ armed: true, text: 'もう一度押すと勇退' });
  expect.soft(byAction(s, 'moveUp'), 'confirm：返上して上へは元のまま').toMatchObject({ armed: false });
  s = await pressAndSee(browser, '#app [data-action="retire"]', { type: 'titleAction', choice: 'retire' }, 'confirm の勇退する');
  expect.soft(s.at).toBe('honor');
  expect.soft(s.ending).toBe('honorable');
  s = await honorNext(browser, 'confirm の勇退する');

  // titlechoice:three：勇退の条件を満たさない王者。選択肢3つで「勇退する」がない
  await openPreset(app, browser, 'titlechoice', 'three');
  s = await choiceNow(browser);
  expect.soft(s.choices.map((c) => c.key), 'three：view.choices').toEqual(['defend', 'moveUp', 'changeClass']);
  expect.soft(s.buttons.map((b) => b.action), 'three：ボタンの並び').toEqual(['moveUp', 'changeClass', 'defend']);
  expect.soft(s.odds.map((o) => o.key), 'three：勝率の目安').toEqual(['defend', 'moveUp']);

  expect.soft(await problems(browser)).toEqual([]);
  expect(net).toEqual([]);
});

// T-214 の完了条件3【動き】（本物の流れ）：王座を獲った試合（fight:title-win）の「次へ」→ titlechoice（勇退の条件はまだ満たさない＝
// three と同じ選択肢）。そこで「返上して上へ」を2回押す → 次の期の練習
test('T-214 titlechoice flow', async ({ app, browser }) => {
  const net = await guard(browser);
  await openPreset(app, browser, 'fight', 'title-win');
  const next = await press(browser, '#app [data-primary]');
  expect.soft(next && next.at, '王座を獲った試合の「次へ」のあと').toBe('titlechoice');
  let s = await choiceNow(browser);
  expect.soft(s.phase).toBe('titleChoice');
  expect.soft(s.buttons.map((b) => b.action), 'ボタンの並び').toEqual(['moveUp', 'changeClass', 'defend']);
  expect.soft(s.odds.length, '勝率の目安が2つ').toBe(2);
  s = await armOnce(browser, 'moveUp', '流れの返上して上へ');
  expect.soft(byAction(s, 'moveUp')).toMatchObject({ armed: true });
  s = await pressAndSee(browser, '#app [data-action="moveUp"]', { type: 'titleAction', choice: 'moveUp' }, '流れの返上して上へ（2回目）');
  expect.soft(s.at).toBe('practice');
  expect.soft(await problems(browser)).toEqual([]);
  expect(net).toEqual([]);
});

// T-214 の完了条件4・5・6【動き】：advice。「引退する」は上の段で2回押し、「断って続ける」が主ボタンでいちばん下。
// 見込みは view.current.chance の「目安 N%」。断る → 次の画面（3回目＝advice:last は結果カード）。
// 引退する → 結果カード（王者への勧告では勇退：勇退の画面 → 結果カード。T-215）。advice:last の主ボタン「断ってジムを離れる」は1回押し（PO の決定。K7 の例外）
test('T-214 advice', async ({ app, browser }) => {
  const net = await guard(browser);

  // 1回目の勧告
  await openPreset(app, browser, 'advice');
  let s = await choiceNow(browser);
  expect.soft(s.phase, '局面').toBe('advice');
  expect.soft(s.buttons.map((b) => `${b.action}:${b.primary}:${b.confirm}`), 'ボタン').toEqual(['retire:false:true', 'refuse:true:false']);
  expect.soft(byAction(s, 'refuse'), '主ボタン').toMatchObject({ text: '断って続ける' });
  expect.soft(byAction(s, 'retire'), '「引退する」は上の段').toMatchObject({ above: true, armed: false, text: '引退する' });
  expect.soft(s.buttons.filter((b) => b.tapSize < 44).map((b) => `${b.action}:${b.tapSize}`), '押す所が44px未満').toEqual([]);
  expect.soft(s.text.includes(`目安 ${pctText(s.current.chance)}`), `見込み「目安 ${pctText(s.current.chance)}」`).toBe(true);
  expect.soft(s.current.refusals, '断った回数').toBe(0);
  expectNoInternal(s.text, 'advice');
  s = await pressAndSee(browser, '#app [data-primary]', { type: 'answer', yes: false }, '断って続ける');
  expect.soft(s.phase === 'advice' || s.phase === 'result', `断ったあとも勧告か結果のまま（${s.phase}）`).toBe(false);

  // 引退する（2回押し）→ 結果カード
  await openPreset(app, browser, 'advice');
  s = await armOnce(browser, 'retire', '引退する');
  expect.soft(byAction(s, 'retire'), '引退する：確かめの見た目').toMatchObject({ armed: true, text: 'もう一度押すと引退' });
  s = await pressAndSee(browser, '#app [data-action="retire"]', { type: 'answer', yes: true }, '引退する（2回目）');
  expect.soft(s.at, '引退のあと（勇退の画面を通らない）').toBe('result');
  expect.soft(s.phase).toBe('result');
  expect.soft(s.ending === 'honorable', '王者でない勧告の引退が勇退になった').toBe(false);

  // 2回断ったあと：主ボタン「断ってジムを離れる」は1回押しで結果カードへ
  await openPreset(app, browser, 'advice', 'last');
  s = await choiceNow(browser);
  expect.soft(s.current.refusals, 'last：断った回数').toBe(2);
  expect.soft(s.current.leavesIfRefused, 'last：次に断るとジムを離れる').toBe(true);
  expect.soft(s.buttons.map((b) => `${b.action}:${b.primary}:${b.confirm}`), 'last：ボタン').toEqual(['retire:false:true', 'refuse:true:false']);
  expect.soft(byAction(s, 'refuse'), 'last：主ボタン').toMatchObject({ text: '断ってジムを離れる' });
  expect.soft(s.text.includes('次に断ると、ジムを離れて引退になります'), 'last：ジムを離れる知らせ').toBe(true);
  s = await pressAndSee(browser, '#app [data-primary]', { type: 'answer', yes: false }, 'last：断ってジムを離れる（1回押し）');
  expect.soft(s.at, 'last：3回目に断ったあと（ジムを離れる。勇退の画面を通らない）').toBe('result');
  expect.soft(s.phase).toBe('result');

  // 見込みが2期続けて低い：言い切る
  await openPreset(app, browser, 'advice', 'hopeless');
  s = await choiceNow(browser);
  expect.soft(s.current.hopeless, 'hopeless：view').toBe(true);
  expect.soft(s.text.includes('もう挑戦の声はかからない'), 'hopeless：言い切る文').toBe(true);
  expect.soft(s.text.includes(`目安 ${pctText(s.current.chance)}`), `hopeless：見込み「目安 ${pctText(s.current.chance)}」`).toBe(true);
  expectNoInternal(s.text, 'advice:hopeless');

  // 王者への勧告：断ってもジムを離れない（次の画面へ）。引退する（2回押し）→ 勇退
  await openPreset(app, browser, 'advice', 'champion');
  s = await choiceNow(browser);
  expect.soft(s.current.champion, 'champion：view').toBe(true);
  expect.soft(byAction(s, 'refuse'), 'champion：主ボタン').toMatchObject({ primary: true, text: '断って続ける' });
  expect.soft(s.text.includes('ジムは離れない'), 'champion：断ってもジムを離れない').toBe(true);
  expectNoInternal(s.text, 'advice:champion');
  s = await pressAndSee(browser, '#app [data-primary]', { type: 'answer', yes: false }, 'champion：断って続ける');
  expect.soft(s.phase === 'advice' || s.phase === 'result', `champion：断ったあとも勧告か結果のまま（${s.phase}）`).toBe(false);
  await openPreset(app, browser, 'advice', 'champion');
  s = await armOnce(browser, 'retire', 'champion：引退する');
  expect.soft(byAction(s, 'retire'), 'champion：確かめの見た目').toMatchObject({ armed: true, text: 'もう一度押すと勇退' });
  s = await pressAndSee(browser, '#app [data-action="retire"]', { type: 'answer', yes: true }, 'champion：引退する（2回目）');
  expect.soft(s.at, 'champion：引退のあと（勇退の画面）').toBe('honor');
  expect.soft(s.ending, 'champion：終わり方').toBe('honorable');
  s = await honorNext(browser, 'champion：引退する');

  expect.soft(await problems(browser)).toEqual([]);
  expect(net).toEqual([]);
});

// ---- T-215：勇退と、結果カード ----

const RESULT_PRESETS = [null, 'plain', 'stop', 'protest', 'long'];

// 結果カードの様子：ボタン（画面の順）、中身（.rc-body）が縦に動くか、ボタンが表示領域の中に見えているか
async function resultNow(browser) {
  return browser.evaluate(() => {
    const app = document.getElementById('app');
    const page = app.querySelector(':scope > .screen');
    const g = globalThis.Dopa.ui.game;
    const body = page ? page.querySelector('.rc-body') : null;
    const buttons = page ? [...page.querySelectorAll('button')] : [];
    const rect = (n) => n.getBoundingClientRect();
    const seen = () => buttons.every((b) => {
      const r = rect(b);
      return r.top >= 0 && r.bottom <= window.innerHeight && r.left >= 0 && r.right <= window.innerWidth
        && (!body || r.top >= rect(body).bottom - 1);
    });
    const out = {
      at: app.getAttribute('data-screen'),
      phase: g.state ? g.state.phase : null,
      buttons: buttons.map((b) => `${b.getAttribute('data-action')}:${b.hasAttribute('data-primary')}`),
      titleAbove: buttons.length === 2 ? rect(buttons[0]).bottom <= rect(buttons[1]).top : false,
      bodyScrolls: !!body && ['auto', 'scroll'].includes(getComputedStyle(body).overflowY),
      bodyLonger: !!body && body.scrollHeight > body.clientHeight,
      seenTop: seen(),
    };
    if (body) body.scrollTop = body.scrollHeight;
    out.moved = !!body && body.scrollTop > 0;
    out.seenBottom = seen();
    out.pageScrolled = window.scrollY !== 0 || document.scrollingElement.scrollTop !== 0;
    return out;
  });
}

// T-215 の完了条件1【動き】（見本から）：honor は勇退の局面 result で出る。主ボタン「次へ」がいちばん下に1つ。押すと操作を送らず
// （state は変わらない）結果カードへ。もう一度 go() しても勇退の画面に戻らない（1回だけ）
test('T-215 honor', async ({ app, browser }) => {
  const net = await guard(browser);
  await openPreset(app, browser, 'honor');
  let s = await choiceNow(browser);
  expect.soft(s.phase, '局面').toBe('result');
  expect.soft(s.ending, '終わり方').toBe('honorable');
  expect.soft(s.primaries).toBe(1);
  s = await honorNext(browser, 'honor');
  expect.soft(s.at).toBe('result');
  expect.soft(await browser.evaluate(() => {
    const g = globalThis.Dopa.ui.game;
    return g.honorSeen !== null && g.honorSeen === g.state;
  }), 'game.honorSeen にいまの state').toBe(true);
  await browser.evaluate(() => { globalThis.Dopa.ui.game.go(); return true; });
  expect.soft((await where(browser)).at, 'もう一度 go() しても結果カードのまま').toBe('result');
  expect.soft(await problems(browser)).toEqual([]);
  expect(net).toEqual([]);
});

// T-215 の完了条件2・5【動き】：結果カードのボタンは2つ。「タイトルへ」が上の段、「もう一度遊ぶ」が主ボタンでいちばん下。
// 中身（.rc-body）は縦に動き、いちばん下まで動かしてもボタン2つは表示領域の中に見えたまま（ページ自体は動かない）。
// 「タイトルへ」は1回押し（PO の決定）で title（state を捨てる）。「もう一度遊ぶ」は mode（新しいゲーム）
test('T-215 result buttons', async ({ app, browser }) => {
  const net = await guard(browser);
  for (const preset of RESULT_PRESETS) {
    const key = `result:${preset}`;
    await openPreset(app, browser, 'result', preset);
    const r = await resultNow(browser);
    expect.soft(r.phase, `${key}: 局面`).toBe('result');
    expect.soft(r.buttons, `${key}: ボタン（上の段が「タイトルへ」、いちばん下が主ボタン「もう一度遊ぶ」）`).toEqual(['title:false', 'again:true']);
    expect.soft(r.titleAbove, `${key}: 「タイトルへ」が上の段`).toBe(true);
    expect.soft(r.bodyScrolls, `${key}: 中身が縦に動く（overflow-y）`).toBe(true);
    expect.soft(r.bodyLonger, `${key}: 中身が1画面に入りきらない（下のほうは動かして見る）`).toBe(true);
    expect.soft(r.moved, `${key}: 中身を動かせた`).toBe(true);
    expect.soft(r.seenTop, `${key}: 開いたときボタンが見えている`).toBe(true);
    expect.soft(r.seenBottom, `${key}: 中身をいちばん下まで動かしてもボタンが見えている`).toBe(true);
    expect.soft(r.pageScrolled, `${key}: ページ自体は動かない`).toBe(false);
  }

  // 「タイトルへ」：1回押しで title（state を捨てる）
  await openPreset(app, browser, 'result');
  const home = await press(browser, '#app [data-action="title"]');
  expect.soft(home && home.at, '「タイトルへ」のあと').toBe('title');
  expect.soft(await browser.evaluate(() => globalThis.Dopa.ui.game.state), '「タイトルへ」のあとの state').toBe(null);

  // 「もう一度遊ぶ」：mode（新しいゲーム）
  await openPreset(app, browser, 'result', 'stop');
  await keepState(browser);
  const again = await press(browser, '#app [data-action="again"]');
  expect.soft(again && again.at, '「もう一度遊ぶ」のあと').toBe('mode');
  expect.soft(await browser.evaluate(() => {
    const g = globalThis.Dopa.ui.game;
    const s = g.state;
    return { phase: s ? s.phase : null, fresh: !!s && s !== window.__t205state, result: !!(s && s.result), honorSeen: g.honorSeen, stopSeen: g.stopSeen };
  }), '「もう一度遊ぶ」のあとの state（新しいゲーム）').toEqual({ phase: 'mode', fresh: true, result: false, honorSeen: null, stopSeen: null });

  expect.soft(await problems(browser)).toEqual([]);
  expect(net).toEqual([]);
});

// ---- T-216：選手名鑑 ----

const sel216 = (id) => `#app [data-book-list] [data-boxer="${id}"]`;
const del216 = (id) => `#app [data-book-list] [data-delete="${id}"]`;

// いまの名鑑の画面（カードは画面の順）と、並べ替えの状態、確かめの見た目、画面が残した値（ui.bookStats）
async function bookNow(browser) {
  return browser.evaluate(() => {
    const D = globalThis.Dopa;
    const app = document.getElementById('app');
    const list = app.querySelector('[data-book-list]');
    const shown = (el) => !!el && !el.hidden && el.getClientRects().length > 0;
    const on = app.querySelector('[data-sort-bar] [aria-pressed="true"]');
    const dirOf = (b) => { const d = b && b.querySelector('[data-sort-dir]'); return d ? d.textContent.trim() : null; };
    const stats = D.ui.bookStats ? { ...D.ui.bookStats } : null;
    return {
      at: app.getAttribute('data-screen'),
      order: list ? [...list.querySelectorAll('[data-boxer]')].map((n) => n.getAttribute('data-boxer')) : [],
      sortKeys: [...app.querySelectorAll('[data-sort-bar] [data-sort]')].map((b) => b.getAttribute('data-sort')),
      pressed: app.querySelectorAll('[data-sort-bar] [aria-pressed="true"]').length,
      sort: on ? { key: on.getAttribute('data-sort'), dir: on.getAttribute('data-dir'), text: dirOf(on) } : null,
      otherDirs: [...app.querySelectorAll('[data-sort-bar] [aria-pressed="false"]')].map((b) => dirOf(b) || ''),
      armedCards: [...app.querySelectorAll('[data-boxer].is-armed')].map((n) => n.getAttribute('data-boxer')),
      armedButtons: [...app.querySelectorAll('[data-delete][data-armed]')].map((n) => n.getAttribute('data-delete')),
      deletes: app.querySelectorAll('[data-book-list] [data-delete]').length,
      count: (app.querySelector('[data-count]') || {}).textContent || null,
      empty: shown(app.querySelector('[data-empty]')),
      full: shown(app.querySelector('[data-full]')),
      listShown: shown(list),
      primary: (() => { const p = app.querySelectorAll('[data-primary]'); return p.length === 1 ? { text: p[0].textContent.trim(), action: p[0].getAttribute('data-action') } : p.length; })(),
      saved: (D.ui.game.saved || []).map((r) => r.id),
      bookArmed: D.ui.game.bookArmed,
      maxBoxers: D.config.storage.maxBoxers,
      stats,
    };
  });
}

// 並べ替えの値（保存の記録から。大きいほど「高い・多い・新しい」。sortbar.js の boxerKeys と同じ考え方を、config から作り直す）
const bookValues = (browser, key) => browser.evaluate((k) => {
  const D = globalThis.Dopa;
  const rec = {};
  (D.ui.game.saved || []).forEach((r) => { rec[r.id] = r; });
  const ranks = (D.config.ranks || []).map((r) => r.rank);
  const best = ['none', 'ranked'].concat((D.config.career.titles || []).map((t) => t.key));
  const value = (r) => {
    if (k === 'rank') return ranks.length - ranks.indexOf(r.rank);
    if (k === 'best') return best.indexOf(r.bestTitle);
    if (k === 'defenses') return r.defenses || 0;
    return r.createdAt;
  };
  return [...document.querySelectorAll('#app [data-book-list] [data-boxer]')].map((n) => value(rec[n.getAttribute('data-boxer')]));
}, key);

// 名鑑の画面の中で、Dopa.save.remove を順に当てた結果（画面が組み替えたのではなく、remove の records と同じかを見る）
const removedIds = (browser, ids) => browser.evaluate((list) => {
  const D = globalThis.Dopa;
  let records = (D.ui.game.saved || []).slice();
  for (const id of list) {
    const out = D.save.remove(records, id);
    if (!out || !out.ok) return null;
    records = out.records;
  }
  const s = D.save.summary(records);
  return { ids: records.map((r) => r.id), count: s.count };
}, ids);

const storageKeys = (browser) => browser.evaluate(() => {
  try { return Object.keys(localStorage).sort().map((k) => `${k}=${localStorage.getItem(k).length}`); } catch (e) { return ['読めない']; }
});

// 「削除」を指で押す（一覧は描き直すが、#app の中身〔画面〕は替わらない）
async function tapDelete(browser, id, label, { atCenter = false } = {}) {
  await markPainted(browser);
  if (atCenter) await tapAtCenter(browser, del216(id));
  else await browser.locator(del216(id)).tap();
  expect.soft(await waitPainted(browser, 300), `${label}: 「削除」を押すと画面ごと描き直した`).toBe(null);
  return bookNow(browser);
}

// T-216 の完了条件4・5：title の「選手名鑑」→ book（本物の起動では0人）、主ボタン「タイトルへ戻る」→ title。
// 見本（book:some）からも戻れる
test('T-216 book open and back', async ({ app, browser }) => {
  const net = await guard(browser);
  await openTitle(app, browser);
  const w = await press(browser, '#app [data-action="book"]');
  expect.soft(w && w.at, '「選手名鑑」のあと').toBe('book');
  const b = await bookNow(browser);
  expect.soft(b.saved, '本物の起動では保存がない').toEqual([]);
  expect.soft(b.order, '0人').toEqual([]);
  expect.soft(b.empty, '選手がまだいないことの1行が見える').toBe(true);
  expect.soft(b.listShown, '一覧は出ない').toBe(false);
  expect.soft(b.full).toBe(false);
  expect.soft(b.primary, '主ボタンは「タイトルへ戻る」').toEqual({ text: 'タイトルへ戻る', action: 'toTitle' });
  const home = await press(browser, '#app [data-primary]');
  expect.soft(home && home.at, '「タイトルへ戻る」のあと').toBe('title');

  await openPreset(app, browser, 'book', 'some');
  const s = await bookNow(browser);
  expect.soft(s.order.length).toBe(5);
  expect.soft(s.primary).toEqual({ text: 'タイトルへ戻る', action: 'toTitle' });
  const home2 = await press(browser, '#app [data-primary]');
  expect.soft(home2 && home2.at, 'book:some から「タイトルへ戻る」のあと').toBe('title');

  expect.soft(await problems(browser)).toEqual([]);
  expect(net).toEqual([]);
});

// T-216 の完了条件2・6・7：並べ替えは4つ（評価、最高位、防衛回数、作成日）。最初は作成日の新しい順。押すと順が変わり、
// 押し直すと逆の順。いまの並べ替えと向きが画面でわかる。並べ替えたあとも200人。1回の並べ替えの時間も500ms以内（book:full）
test('T-216 book sort', async ({ app, browser }) => {
  const net = await guard(browser);
  await openPreset(app, browser, 'book', 'full');
  const s0 = await bookNow(browser);
  expect.soft(s0.sortKeys, '並べ替えは4つ').toEqual(['rank', 'best', 'defenses', 'created']);
  expect.soft(s0.pressed, 'いま押されている並べ替えは1つ').toBe(1);
  expect.soft(s0.sort, '最初は作成日の新しい順').toEqual({ key: 'created', dir: 'desc', text: '新しい順' });
  expect.soft(s0.otherDirs.every((t) => t === ''), 'ほかのボタンには向きを出さない').toBe(true);
  expect.soft(ordered(await bookValues(browser, 'created'), true), '最初の並びが作成日の新しい順').toBe(true);
  expect.soft(s0.order.length).toBe(200);
  const initial = s0.order;
  let renders = s0.stats.listRenders;
  let before = initial;
  const times = {};
  const texts = {};

  const pressSort = async (key, dir, label) => {
    await markPainted(browser);
    await browser.locator(`#app [data-sort-bar] [data-sort="${key}"]`).tap();
    expect.soft(await waitPainted(browser, 300), `${label}: 画面ごと描き直した`).toBe(null);
    const s = await bookNow(browser);
    expect.soft(s.pressed, label).toBe(1);
    expect.soft(s.sort && { key: s.sort.key, dir: s.sort.dir }, label).toEqual({ key, dir });
    expect.soft(!!(s.sort && s.sort.text), `${label}: 向きの言い方が出ている`).toBe(true);
    texts[`${key}-${dir}`] = s.sort && s.sort.text;
    expect.soft(ordered(await bookValues(browser, key), dir === 'desc'), `${label}: 並び`).toBe(true);
    expect.soft(s.order, `${label}: 順が変わる`).not.toEqual(before);
    expect.soft(s.order.length, `${label}: 並べ替えたあとも200人`).toBe(200);
    expect.soft([...s.order].sort(), `${label}: 同じ200人`).toEqual([...initial].sort());
    expect.soft(s.stats.lastOp, label).toBe('sort');
    expect.soft(s.stats.listRenders, `${label}: 一覧を並べるのは1度`).toBe(renders + 1);
    expect.soft(s.stats.cards, label).toBe(200);
    renders = s.stats.listRenders;
    times[`${key}-${dir}`] = round(s.stats.lastMs);
    before = s.order;
    return s.order;
  };

  for (const key of ['rank', 'best', 'defenses', 'created']) {
    const desc = await pressSort(key, 'desc', `${key} を押す`);
    if (key === 'created') expect.soft(desc, '作成日に戻すと最初の並び').toEqual(initial);
    const asc = await pressSort(key, 'asc', `${key} を押し直す`);
    expect.soft(asc, `${key} を押し直すと逆の順`).toEqual([...desc].reverse());
    expect.soft(texts[`${key}-asc`] !== texts[`${key}-desc`], `${key}: 向きの言い方が変わる（${texts[`${key}-desc`]} → ${texts[`${key}-asc`]}）`).toBe(true);
  }

  // ページの中で、並べ替えのボタンを押す（click）前後を performance.now() で測る（画面が残す値とは別に）
  times.clickSortMs = await browser.evaluate(() => {
    const el = document.querySelector('#app [data-sort-bar] [data-sort="rank"]');
    const t = performance.now();
    el.click();
    void document.getElementById('app').offsetHeight;
    return Math.round((performance.now() - t) * 10) / 10;
  });
  expect.soft((await bookNow(browser)).order.length).toBe(200);

  const dims = await browser.evaluate(() => `${innerWidth}x${innerHeight}`);
  console.log(`T-216 並べ替えの時間 ${browser.name} ${dims}: ${JSON.stringify(times)}`);
  console.log(`T-216 並べ替えの向き ${browser.name} ${dims}: ${JSON.stringify(texts)}`);
  for (const [k, v] of Object.entries(times)) {
    expect.soft(typeof v === 'number' && v >= 0 && v <= LIMIT_MS, `並べ替え ${k} = ${v}ms（${LIMIT_MS}ms 以内）`).toBe(true);
  }

  expect.soft(await problems(browser)).toEqual([]);
  expect(net).toEqual([]);
});

// T-216 の完了条件3：「削除」は2回押し。1回目でそのカードが確かめの見た目（ほかのカードの確かめは外れる）、2回目で一覧から消える。
// 消したあとの一覧は Dopa.save.remove の結果と同じ。M2 では保存しない（game.saved も localStorage も変わらない）。
// 見本 book:delete は、作成日のいちばん新しい選手（最初の並びの先頭）が確かめの見た目
test('T-216 book delete', async ({ app, browser }) => {
  const net = await guard(browser);
  await openPreset(app, browser, 'book', 'some');
  const keys0 = await storageKeys(browser);
  const s0 = await bookNow(browser);
  expect.soft(s0.order.length).toBe(5);
  expect.soft(s0.deletes, '「削除」はカードごと').toBe(5);
  expect.soft(s0.armedCards).toEqual([]);
  expect.soft(s0.stats.summaryCalls, '初めて描くとき、通算の記録は1回').toBe(1);
  expect.soft(s0.stats.removeCalls).toBe(0);
  const [a, bId, c] = [s0.order[1], s0.order[3], s0.order[0]];

  // 1回目：そのカードが確かめの見た目。一覧は変わらない
  let s = await tapDelete(browser, a, '1人目の1回目');
  expect.soft(s.armedCards, '1回目で確かめの見た目').toEqual([a]);
  expect.soft(s.armedButtons).toEqual([a]);
  expect.soft(s.bookArmed).toBe(a);
  expect.soft(s.order, '1回目では消えない').toEqual(s0.order);
  expect.soft(s.stats.lastOp).toBe('arm');
  expect.soft(s.stats.removeCalls).toBe(0);

  // ほかのカードの1回目：確かめが移る
  s = await tapDelete(browser, bId, '2人目の1回目');
  expect.soft(s.armedCards, 'ほかのカードを押すと確かめが移る').toEqual([bId]);
  expect.soft(s.armedButtons).toEqual([bId]);
  expect.soft(s.order).toEqual(s0.order);

  // 2回目：消える。Dopa.save.remove の結果と同じ
  s = await tapDelete(browser, bId, '2人目の2回目');
  const want1 = await removedIds(browser, [bId]);
  expect.soft(s.order, '2回目で一覧から消える').toEqual(s0.order.filter((id) => id !== bId));
  expect.soft([...s.order].sort(), '消したあとの一覧が Dopa.save.remove の結果と同じ').toEqual([...want1.ids].sort());
  expect.soft(s.count, '人数の表示').toBe(`${want1.count}人`);
  expect.soft(s.armedCards, '消したあとは確かめの見た目がない').toEqual([]);
  expect.soft(s.bookArmed).toBe(null);
  expect.soft(s.stats.lastOp).toBe('delete');
  expect.soft(s.stats.removeCalls, '削除で Dopa.save.remove は1回').toBe(1);
  expect.soft(s.stats.summaryCalls, '削除で通算の記録は1回').toBe(2);
  expect.soft(s.stats.listRenders, '削除で一覧を並べるのは1度').toBe(s0.stats.listRenders + 1);

  // 続けてもう1人：前の削除の結果に remove を当てたものと同じ
  await tapDelete(browser, c, '3人目の1回目');
  s = await tapDelete(browser, c, '3人目の2回目');
  const want2 = await removedIds(browser, [bId, c]);
  expect.soft([...s.order].sort(), '2人消したあとの一覧').toEqual([...want2.ids].sort());
  expect.soft(s.count).toBe(`${want2.count}人`);
  expect.soft(s.saved, 'M2 では保存しない（game.saved は変わらない）').toEqual(s0.saved);
  expect.soft(await storageKeys(browser), 'M2 では保存しない（localStorage は変わらない）').toEqual(keys0);

  // 見本 book:delete：先頭（作成日のいちばん新しい選手）が確かめの見た目。ほかを押すと移り、その2回目で消える
  await openPreset(app, browser, 'book', 'delete');
  const d0 = await bookNow(browser);
  expect.soft(d0.armedCards, 'book:delete は先頭が確かめの見た目').toEqual([d0.order[0]]);
  expect.soft(d0.bookArmed).toBe(d0.order[0]);
  s = await tapDelete(browser, d0.order[2], 'book:delete でほかのカード');
  expect.soft(s.armedCards).toEqual([d0.order[2]]);
  s = await tapDelete(browser, d0.order[2], 'book:delete でほかのカードの2回目');
  expect.soft(s.order).toEqual(d0.order.filter((id) => id !== d0.order[2]));

  expect.soft(await problems(browser)).toEqual([]);
  expect(net).toEqual([]);
});

// book:full の形：動かない所（通算の記録・並べ替え・主ボタン）の位置と、一覧の動き、最後のカードとその「削除」
async function bookLayout(browser) {
  return browser.evaluate(() => {
    const app = document.getElementById('app');
    const box = (s) => {
      const el = app.querySelector(s);
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return { top: Math.round(b.top * 10) / 10, bottom: Math.round(b.bottom * 10) / 10 };
    };
    const list = app.querySelector('[data-book-list]');
    const cards = list.querySelectorAll('[data-boxer]');
    const last = cards[cards.length - 1];
    const del = last.querySelector('[data-delete]');
    const lr = list.getBoundingClientRect();
    const cr = last.getBoundingClientRect();
    const dr = del.getBoundingClientRect();
    const hit = document.elementFromPoint((dr.left + dr.right) / 2, (dr.top + dr.bottom) / 2);
    return {
      innerHeight,
      pageScroll: document.scrollingElement.scrollHeight - innerHeight,
      fixed: { summary: box('[data-summary]'), full: box('[data-full]'), sort: box('[data-sort-bar]'), go: box('[data-primary]') },
      scrollTop: list.scrollTop,
      maxScroll: list.scrollHeight - list.clientHeight,
      listHeight: Math.round(lr.height),
      lastId: last.getAttribute('data-boxer'),
      lastInList: cr.top >= lr.top - 0.5 && cr.bottom <= lr.bottom + 0.5,
      deleteHit: !!hit && del.contains(hit),
    };
  });
}

// 一覧の上で指を回して（ホイール）一番下まで動かす（T-206 の scrollList と同じやり方）
async function scrollBook(browser, to) {
  const c = await browser.evaluate(() => {
    const b = document.querySelector('#app [data-book-list]').getBoundingClientRect();
    return { x: Math.round((b.left + b.right) / 2), y: Math.round((b.top + b.bottom) / 2) };
  });
  await browser.mouse.move(c.x, c.y);
  const read = () => browser.evaluate(() => {
    const l = document.querySelector('#app [data-book-list]');
    return { top: l.scrollTop, max: l.scrollHeight - l.clientHeight };
  });
  const settled = async () => {
    let last = await read();
    for (let same = 0, i = 0; same < 3 && i < 40; i++) {
      await new Promise((res) => setTimeout(res, 50));
      const r = await read();
      same = r.top === last.top && r.max === last.max ? same + 1 : 0;
      last = r;
    }
    return last;
  };
  let r = await settled();
  for (let i = 0; i < 300; i++) {
    if (to === 'bottom' ? r.top >= r.max - 1 : r.top <= 0) break;
    await browser.mouse.wheel(0, to === 'top' ? -1500 : 1500);
    r = await settled();
  }
  return r;
}

// T-216 の完了条件6・7：book:full（200人）。一覧だけが中で縦に動き、通算の記録・並べ替え・主ボタンは動かない。
// 一番下まで動かすと最後のカードが見え、「削除」が押せる（2回で消える）。上限の知らせ。
// 初めて描く・削除（2回目）の時間が、ページの中で測ってそれぞれ500ms以内（測った値はテストの出力に残す。並べ替えは 'T-216 book sort'）
test('T-216 book full', async ({ app, browser }) => {
  const net = await guard(browser);
  await openPreset(app, browser, 'book', 'full');
  const s0 = await bookNow(browser);
  expect.soft(s0.order.length, '上限の人数').toBe(s0.maxBoxers);
  expect.soft(s0.maxBoxers).toBe(200);
  expect.soft(s0.full, '上限に達していることの知らせが見える').toBe(true);
  expect.soft(s0.count).toBe('200人');
  expect.soft(s0.stats && s0.stats.cards).toBe(200);
  expect.soft(s0.stats && s0.stats.listRenders, '初めて描くとき、一覧を並べるのは1度').toBe(1);
  expect.soft(s0.stats && s0.stats.summaryCalls, '初めて描くとき、通算の記録は1回').toBe(1);
  const times = { firstMs: round(s0.stats && s0.stats.firstMs) };

  const a = await bookLayout(browser);
  expect.soft(a.pageScroll, 'ページ全体は動かない').toBeLessThanOrEqual(0);
  expect.soft(a.maxScroll, '一覧が中で縦に動く').toBeGreaterThan(0);
  for (const [k, b] of Object.entries(a.fixed)) {
    expect.soft(b && b.top >= 0 && b.bottom <= a.innerHeight, `${k} が画面の中に見えている（${JSON.stringify(b)}）`).toBe(true);
  }

  // 一番下まで動かす：動かない所はそのまま。最後のカードが一覧の中に見え、その「削除」がその場所で押せる
  const bottom = await scrollBook(browser, 'bottom');
  expect.soft(bottom.top, '一番下まで動いた').toBeGreaterThanOrEqual(bottom.max - 1);
  const b = await bookLayout(browser);
  expect.soft(b.fixed, '一覧を動かしても、通算の記録・並べ替え・主ボタンは動かない').toEqual(a.fixed);
  expect.soft(b.lastId).toBe(s0.order[s0.order.length - 1]);
  expect.soft(b.lastInList, '最後のカードが一覧の中に見えている').toBe(true);
  expect.soft(b.deleteHit, '最後のカードの「削除」の真ん中を押すと、その「削除」に当たる').toBe(true);

  let s = await tapDelete(browser, b.lastId, '最後のカードの1回目', { atCenter: true });
  expect.soft(s.armedCards, '最後のカードが確かめの見た目').toEqual([b.lastId]);
  expect.soft(s.order.length).toBe(200);
  times.armMs = round(s.stats && s.stats.lastMs);
  s = await tapDelete(browser, b.lastId, '最後のカードの2回目', { atCenter: true });
  const want = await removedIds(browser, [b.lastId]);
  expect.soft(s.order, '最後のカードが消えた').toEqual(s0.order.slice(0, -1));
  expect.soft([...s.order].sort(), '消したあとの一覧が Dopa.save.remove の結果と同じ').toEqual([...want.ids].sort());
  expect.soft(s.count).toBe('199人');
  expect.soft(s.full, '199人では上限の知らせは出ない').toBe(false);
  expect.soft(s.stats.lastOp).toBe('delete');
  expect.soft(s.stats.listRenders, '削除で一覧を並べるのは1度').toBe(2);
  expect.soft(s.stats.removeCalls, '削除で Dopa.save.remove は1回').toBe(1);
  expect.soft(s.stats.summaryCalls, '削除で通算の記録は1回').toBe(2);
  times.deleteMs = round(s.stats && s.stats.lastMs);
  const c = await bookLayout(browser);
  expect.soft(c.pageScroll, '消したあともページ全体は動かない').toBeLessThanOrEqual(0);
  expect.soft(c.fixed.go, '消したあとも主ボタンは同じ所').toEqual(a.fixed.go);

  // ページの中で、「削除」の2回押し（click）の2回目の前後を performance.now() で測る（画面が残す値とは別に）
  const second = s.order[0];
  times.clickDeleteMs = await browser.evaluate((sel) => {
    const el = document.querySelector(sel);
    el.click();
    const t = performance.now();
    document.querySelector(sel).click();
    void document.getElementById('app').offsetHeight;
    return Math.round((performance.now() - t) * 10) / 10;
  }, del216(second));
  s = await bookNow(browser);
  expect.soft(s.order.length, 'click の2回押しでも消えた').toBe(198);
  expect.soft(s.order.includes(second)).toBe(false);

  const dims = await browser.evaluate(() => `${innerWidth}x${innerHeight}`);
  console.log(`T-216 時間 ${browser.name} ${dims}: ${JSON.stringify(times)}`);
  for (const [k, v] of Object.entries(times)) {
    expect.soft(typeof v === 'number' && v >= 0 && v <= LIMIT_MS, `${k} = ${v}ms（${LIMIT_MS}ms 以内）`).toBe(true);
  }

  expect.soft(await problems(browser)).toEqual([]);
  expect(net).toEqual([]);
});

// ---- T-220：保存がいっぱい ----

const card220 = (id) => `#app [data-savefull-list] [data-boxer="${id}"]`;

// いまの保存がいっぱいの画面（カードは画面の順）と、確かめの見た目、進行の game.savefull、画面が残した値（ui.savefullStats）、
// ページの中で数えた Dopa.save.replace の呼び出し（window.__sfReplace。spyReplace で入れる）
async function sfNow(browser) {
  return browser.evaluate(() => {
    const D = globalThis.Dopa;
    const app = document.getElementById('app');
    const list = app.querySelector('[data-savefull-list]');
    const shown = (el) => !!el && !el.hidden && el.getClientRects().length > 0;
    const txt = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : null);
    const g = D.ui.game;
    const sf = g.savefull;
    const name = app.querySelector('[data-remove-name]');
    const skip = app.querySelector('[data-action="skip"]');
    const fresh = app.querySelector('[data-fresh] [data-boxer]');
    return {
      at: app.getAttribute('data-screen'),
      view: app.getAttribute('data-savefull-view'),
      order: list ? [...list.querySelectorAll('[data-boxer]')].map((n) => n.getAttribute('data-boxer')) : [],
      armedCards: [...app.querySelectorAll('[data-savefull-list] [data-boxer][data-armed]')].map((n) => n.getAttribute('data-boxer')),
      removeName: name && shown(name) && app.contains(name) ? txt(name) : null,
      info: txt(app.querySelector('[data-pick-info]')),
      full: txt(app.querySelector('[data-full] [data-label]')),
      freshId: fresh ? fresh.getAttribute('data-boxer') : null,
      skipArmed: !!skip && skip.hasAttribute('data-armed'),
      skipText: txt(skip),
      skipNote: shown(app.querySelector('[data-skip-note]')),
      primary: (() => { const p = app.querySelectorAll('[data-primary]'); return p.length === 1 ? { text: p[0].textContent.trim(), action: p[0].getAttribute('data-action') } : p.length; })(),
      state: sf ? { view: sf.view, armed: sf.armed, skipOn: sf.skip, recordId: sf.record ? sf.record.id : null } : null,
      saved: (g.saved || []).map((r) => r.id),
      names: Object.fromEntries((g.saved || []).map((r) => [r.id, r.name])),
      maxBoxers: D.config.storage.maxBoxers,
      stats: D.ui.savefullStats ? { ...D.ui.savefullStats, result: D.ui.savefullStats.result ? { ...D.ui.savefullStats.result } : null } : null,
      replaceSpy: window.__sfReplace ? window.__sfReplace.slice() : null,
    };
  });
}

// Dopa.save.replace を包んで、呼ばれた回数と結果（新しい名鑑の id の並び）をページの中に残す
const spyReplace = (browser) => browser.evaluate(() => {
  const S = globalThis.Dopa.save;
  const orig = S.__sfOrig || S.replace;
  S.__sfOrig = orig;
  window.__sfReplace = [];
  S.replace = function (records, record, removeId) {
    const out = orig.apply(this, arguments);
    window.__sfReplace.push({ removeId, addedId: record ? record.id : null, ok: !!(out && out.ok), ids: out && out.records ? out.records.map((r) => r.id) : null });
    return out;
  };
  return true;
});

// ページの中で、いまの名鑑と新しい選手に Dopa.save.replace（包む前のもの）を当てた結果
const wantReplace = (browser, id) => browser.evaluate((rid) => {
  const D = globalThis.Dopa;
  const g = D.ui.game;
  const out = (D.save.__sfOrig || D.save.replace)(g.saved, g.savefull.record, rid);
  return { ok: !!out.ok, reason: out.reason, count: out.records.length, removedId: out.removed ? out.removed.id : null, addedId: g.savefull.record.id, ids: out.records.map((r) => r.id) };
}, id);

// カードを1回押す（確かめの見た目にするだけ。#app の中身〔画面〕は替わらない）
async function armCard(browser, id, label, { atCenter = false } = {}) {
  await markPainted(browser);
  if (atCenter) await tapAtCenter(browser, card220(id));
  else await browser.locator(card220(id)).tap();
  expect.soft(await waitPainted(browser, 300), `${label}: カードの1回目で画面ごと描き直した`).toBe(null);
  return sfNow(browser);
}

// T-220 の完了条件2・4：入口の形。「消す選手を選ぶ」→ 一覧。カードの1回目で確かめの見た目（消す選手の名前が出る）、ほかを押すと移る、
// 2回目で title へ。そのとき Dopa.save.replace は1回だけで、結果がページの中で replace を当てたものと同じ。M2 では保存しない。
// 見本 savefull:confirm は作成日のいちばん新しい選手が確かめの見た目。一覧の主ボタン「選ばずに戻る」で入口へ戻れる
test('T-220 savefull pick', async ({ app, browser }) => {
  const net = await guard(browser);
  await openPreset(app, browser, 'savefull');
  const keys0 = await storageKeys(browser);
  const e = await sfNow(browser);
  expect.soft(e.view, '見本 savefull は入口').toBe('entry');
  expect.soft(e.full, '上限に達していることが config の人数で出る').toBe(`名鑑が上限の${e.maxBoxers}人に達しています`);
  expect.soft(e.saved.length, '名鑑は上限の人数').toBe(e.maxBoxers);
  expect.soft(e.freshId, '新しい選手のカードが出ている').toBe(e.state && e.state.recordId);
  expect.soft(e.saved.includes(e.freshId), '新しい選手は名鑑にいない').toBe(false);
  expect.soft(e.primary, '入口の主ボタン').toEqual({ text: '消す選手を選ぶ', action: 'pick' });
  const pos = await browser.evaluate(() => {
    const r = (s) => document.querySelector(s).getBoundingClientRect();
    const btns = [...document.querySelectorAll('#app button')].map((b) => b.getBoundingClientRect().bottom);
    return { skipBottom: r('#app [data-action="skip"]').bottom, go: r('#app [data-primary]').bottom, lowest: Math.max(...btns), innerHeight };
  });
  expect.soft(pos.go, '「消す選手を選ぶ」がいちばん下').toBe(pos.lowest);
  expect.soft(pos.skipBottom < pos.go, '「保存しないで終える」は上の段').toBe(true);
  expect.soft(pos.go <= pos.innerHeight, '主ボタンが画面の中').toBe(true);
  const saved0 = e.saved;

  // 一覧へ
  let w = await press(browser, '#app [data-primary]');
  expect.soft(w && w.at, '「消す選手を選ぶ」のあとも savefull').toBe('savefull');
  let s = await sfNow(browser);
  expect.soft(s.view, '一覧が開く').toBe('list');
  expect.soft(s.order.length, '一覧は上限の人数').toBe(s.maxBoxers);
  expect.soft([...s.order].sort(), '一覧は名鑑の選手').toEqual([...saved0].sort());
  expect.soft(s.armedCards, '開いたときは確かめの見た目がない').toEqual([]);
  expect.soft(s.removeName, '開いたときは消す選手の名前を出さない').toBe(null);
  expect.soft(s.primary, '一覧の主ボタン').toEqual({ text: '選ばずに戻る', action: 'back' });
  expect.soft(s.stats.view).toBe('list');
  expect.soft(s.stats.listRenders, '初めて描くとき、一覧を並べるのは1度').toBe(1);
  expect.soft(s.stats.replaceCalls).toBe(0);
  await spyReplace(browser);
  const [a, b] = [s.order[1], s.order[5]];

  // 1回目：確かめの見た目。消す選手の名前が出る。一覧は描き直さない
  s = await armCard(browser, a, '1人目の1回目');
  expect.soft(s.armedCards, '1回目で確かめの見た目').toEqual([a]);
  expect.soft(s.state.armed).toBe(a);
  expect.soft(s.removeName, '消す選手の名前が出る').toBe(s.names[a]);
  expect.soft(s.at).toBe('savefull');
  expect.soft(s.stats.lastOp).toBe('arm');
  expect.soft(s.stats.listRenders, '確かめで一覧は描き直さない').toBe(1);
  expect.soft(s.replaceSpy, '1回目では replace を呼ばない').toEqual([]);

  // ほかのカード：確かめが移る
  s = await armCard(browser, b, '2人目の1回目');
  expect.soft(s.armedCards, 'ほかを押すと確かめが移る').toEqual([b]);
  expect.soft(s.removeName).toBe(s.names[b]);
  expect.soft(s.replaceSpy).toEqual([]);

  // 2回目：決まって title へ
  const want = await wantReplace(browser, b);
  expect.soft(want.ok, 'ページの中で replace を当てると成り立つ').toBe(true);
  w = await press(browser, card220(b));
  expect.soft(w && w.at, '2回目で title へ').toBe('title');
  s = await sfNow(browser);
  expect.soft(s.replaceSpy && s.replaceSpy.length, 'Dopa.save.replace は1回だけ').toBe(1);
  expect.soft(s.replaceSpy && s.replaceSpy[0], '画面が呼んだ replace の結果が、ページの中で当てたものと同じ').toEqual({ removeId: b, addedId: want.addedId, ok: true, ids: want.ids });
  expect.soft(s.stats.replaceCalls).toBe(1);
  expect.soft(s.stats.lastOp).toBe('replace');
  // T-306 で result に write（store.write の答え）が足された。見本（?screen=）は読み書きしない起動なので 'off'
  expect.soft(s.stats.result, 'ui.savefullStats.result').toEqual({ ok: true, reason: null, count: s.maxBoxers, removedId: b, addedId: want.addedId, write: 'off' });
  expect.soft(s.saved, '見本では保存しない（game.saved は変わらない。T-306 でも読み書きしない起動では同じ）').toEqual(saved0);
  expect.soft(await storageKeys(browser), '見本では保存しない（localStorage は変わらない）').toEqual(keys0);

  // 見本 savefull:confirm：作成日のいちばん新しい選手（最初の並びの先頭）が確かめの見た目。ほかを押すと移る。一覧から入口へ戻れる
  await openPreset(app, browser, 'savefull', 'confirm');
  const c = await sfNow(browser);
  expect.soft(c.view).toBe('list');
  expect.soft(c.armedCards, 'savefull:confirm は先頭が確かめの見た目').toEqual([c.order[0]]);
  expect.soft(c.removeName).toBe(c.names[c.order[0]]);
  s = await armCard(browser, c.order[3], 'savefull:confirm でほかのカード');
  expect.soft(s.armedCards).toEqual([c.order[3]]);
  expect.soft(s.removeName).toBe(s.names[c.order[3]]);
  w = await press(browser, '#app [data-primary]');
  expect.soft(w && w.at, '「選ばずに戻る」のあとも savefull').toBe('savefull');
  s = await sfNow(browser);
  expect.soft(s.view, '「選ばずに戻る」で入口へ').toBe('entry');
  expect.soft(s.state && s.state.armed, '戻ると確かめは外れる').toBe(null);
  expect.soft(s.primary).toEqual({ text: '消す選手を選ぶ', action: 'pick' });
  expect.soft(s.stats.replaceCalls, '戻るだけでは replace を呼ばない').toBe(0);

  expect.soft(await problems(browser)).toEqual([]);
  expect(net).toEqual([]);
});

// T-220 の完了条件5：「保存しないで終える」は2回押し。1回目は確かめの見た目になるだけ（画面も名鑑も変わらない）、2回目で title へ。
// 見本 savefull:skip は1回押した形で、もう1回で title へ
test('T-220 savefull skip', async ({ app, browser }) => {
  const net = await guard(browser);
  await openPreset(app, browser, 'savefull');
  await spyReplace(browser);
  const keys0 = await storageKeys(browser);
  const e = await sfNow(browser);
  expect.soft(e.skipArmed).toBe(false);
  expect.soft(e.skipNote, '押す前は「名鑑に残りません」を出さない').toBe(false);
  expect.soft(e.skipText).toBe('保存しないで終える');

  await markPainted(browser);
  await browser.locator('#app [data-action="skip"]').tap();
  expect.soft(await waitPainted(browser, 300), '1回目で画面ごと描き直した').toBe(null);
  const s = await sfNow(browser);
  expect.soft(s.at, '1回目では移らない').toBe('savefull');
  expect.soft(s.view).toBe('entry');
  expect.soft(s.skipArmed, '1回目で確かめの見た目').toBe(true);
  expect.soft(s.skipNote, '新しい選手が名鑑に残らないことが出る').toBe(true);
  expect.soft(s.state.skipOn).toBe(true);
  expect.soft(s.saved, '1回目では名鑑は変わらない').toEqual(e.saved);
  expect.soft(s.primary).toEqual(e.primary);
  const w = await press(browser, '#app [data-action="skip"]');
  expect.soft(w && w.at, '2回目で title へ').toBe('title');
  const t = await sfNow(browser);
  expect.soft(t.replaceSpy, '終えるときは replace を呼ばない').toEqual([]);
  expect.soft(t.saved, 'M2 では保存しない').toEqual(e.saved);
  expect.soft(await storageKeys(browser), 'localStorage は変わらない').toEqual(keys0);

  await openPreset(app, browser, 'savefull', 'skip');
  const k = await sfNow(browser);
  expect.soft(k.skipArmed, 'savefull:skip は確かめの見た目').toBe(true);
  expect.soft(k.skipNote).toBe(true);
  const w2 = await press(browser, '#app [data-action="skip"]');
  expect.soft(w2 && w2.at, 'savefull:skip からもう1回で title へ').toBe('title');

  expect.soft(await problems(browser)).toEqual([]);
  expect(net).toEqual([]);
});

// savefull:list の形：動かない所（知らせ・並べ替え・主ボタン）の位置と、一覧の動き、最後のカード、確かめのカードと消す選手の名前
async function sfLayout(browser, armedId = null) {
  return browser.evaluate((aid) => {
    const app = document.getElementById('app');
    const box = (el) => {
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return { top: Math.round(b.top * 10) / 10, bottom: Math.round(b.bottom * 10) / 10 };
    };
    const inView = (el) => { const b = el && el.getBoundingClientRect(); return !!b && b.height > 0 && b.top >= 0 && b.bottom <= innerHeight; };
    const list = app.querySelector('[data-savefull-list]');
    const cards = list.querySelectorAll('[data-boxer]');
    const last = cards[cards.length - 1];
    const lr = list.getBoundingClientRect();
    const cr = last.getBoundingClientRect();
    const hit = document.elementFromPoint((cr.left + cr.right) / 2, (cr.top + cr.bottom) / 2);
    const armed = aid ? list.querySelector(`[data-boxer="${aid}"]`) : null;
    const name = app.querySelector('[data-remove-name]');
    return {
      innerHeight,
      pageScroll: document.scrollingElement.scrollHeight - innerHeight,
      fixed: { info: box(app.querySelector('[data-pick-info]')), sort: box(app.querySelector('[data-sort-bar]')), go: box(app.querySelector('[data-primary]')) },
      scrollTop: list.scrollTop,
      maxScroll: list.scrollHeight - list.clientHeight,
      lastId: last.getAttribute('data-boxer'),
      lastInList: cr.top >= lr.top - 0.5 && cr.bottom <= lr.bottom + 0.5,
      lastHit: !!hit && last.contains(hit),
      armedStill: armed ? armed.hasAttribute('data-armed') : null,
      nameInView: !!name && app.contains(name) && inView(name),
      name: name && app.contains(name) ? name.textContent.trim() : null,
    };
  }, armedId);
}

// 一覧の上で指を回して（ホイール）上か下の端まで動かす（scrollBook と同じやり方）
async function scrollSf(browser, to) {
  const c = await browser.evaluate(() => {
    const b = document.querySelector('#app [data-savefull-list]').getBoundingClientRect();
    return { x: Math.round((b.left + b.right) / 2), y: Math.round((b.top + b.bottom) / 2) };
  });
  await browser.mouse.move(c.x, c.y);
  const read = () => browser.evaluate(() => {
    const l = document.querySelector('#app [data-savefull-list]');
    return { top: l.scrollTop, max: l.scrollHeight - l.clientHeight };
  });
  const settled = async () => {
    let last = await read();
    for (let same = 0, i = 0; same < 3 && i < 40; i++) {
      await new Promise((res) => setTimeout(res, 50));
      const r = await read();
      same = r.top === last.top && r.max === last.max ? same + 1 : 0;
      last = r;
    }
    return last;
  };
  let r = await settled();
  for (let i = 0; i < 300; i++) {
    if (to === 'bottom' ? r.top >= r.max - 1 : r.top <= 0) break;
    await browser.mouse.wheel(0, to === 'top' ? -1500 : 1500);
    r = await settled();
  }
  return r;
}

// T-220 の完了条件3・7・8：savefull:list（200人）。並べ替えは4つで最初は作成日の新しい順、押し直すと逆。一覧だけが中で縦に動き、
// 知らせ・並べ替え・主ボタンは動かない。一番下まで動かすと最後のカードが見えて押せる。確かめの見た目にしたカードと消す選手の名前は、
// 一覧を動かしても見える。初めて描く・並べ替え1回・確かめの1回の時間が、ページの中で測ってそれぞれ500ms以内（測った値は出力に残す）
test('T-220 savefull list', async ({ app, browser }) => {
  const net = await guard(browser);
  await openPreset(app, browser, 'savefull', 'list');
  await spyReplace(browser);
  const s0 = await sfNow(browser);
  expect.soft(s0.view).toBe('list');
  expect.soft(s0.order.length, '上限の人数').toBe(s0.maxBoxers);
  expect.soft(s0.maxBoxers).toBe(200);
  expect.soft(s0.stats && s0.stats.cards).toBe(200);
  expect.soft(s0.stats && s0.stats.listRenders, '初めて描くとき、一覧を並べるのは1度').toBe(1);
  const times = { firstMs: round(s0.stats && s0.stats.firstMs) };
  const sort0 = await browser.evaluate(() => ({
    keys: [...document.querySelectorAll('#app [data-sort-bar] [data-sort]')].map((b) => b.getAttribute('data-sort')),
    on: [...document.querySelectorAll('#app [data-sort-bar] [aria-pressed="true"]')].map((b) => `${b.getAttribute('data-sort')}-${b.getAttribute('data-dir')}`),
  }));
  expect.soft(sort0.keys, '並べ替えは4つ').toEqual(['rank', 'best', 'defenses', 'created']);
  expect.soft(sort0.on, '最初は作成日の新しい順').toEqual(['created-desc']);
  const created = await browser.evaluate(() => {
    const rec = Object.fromEntries((globalThis.Dopa.ui.game.saved || []).map((r) => [r.id, r]));
    return [...document.querySelectorAll('#app [data-savefull-list] [data-boxer]')].map((n) => rec[n.getAttribute('data-boxer')].createdAt);
  });
  expect.soft(ordered(created, true), '最初の並びが作成日の新しい順').toBe(true);

  const a = await sfLayout(browser);
  expect.soft(a.pageScroll, 'ページ全体は動かない').toBeLessThanOrEqual(0);
  expect.soft(a.maxScroll, '一覧が中で縦に動く').toBeGreaterThan(0);
  for (const [k, b] of Object.entries(a.fixed)) {
    expect.soft(b && b.top >= 0 && b.bottom <= a.innerHeight, `${k} が画面の中に見えている（${JSON.stringify(b)}）`).toBe(true);
  }

  // 並べ替え1回（評価）と押し直し（逆の順）
  await markPainted(browser);
  await browser.locator('#app [data-sort-bar] [data-sort="rank"]').tap();
  expect.soft(await waitPainted(browser, 300), '並べ替えで画面ごと描き直した').toBe(null);
  let s = await sfNow(browser);
  expect.soft(s.stats.lastOp).toBe('sort');
  expect.soft(s.stats.listRenders, '並べ替えで一覧を並べるのは1度').toBe(2);
  expect.soft(s.order, '並べ替えで順が変わる').not.toEqual(s0.order);
  expect.soft([...s.order].sort()).toEqual([...s0.order].sort());
  times.sortMs = round(s.stats.lastMs);
  const rankDesc = s.order;
  await browser.locator('#app [data-sort-bar] [data-sort="rank"]').tap();
  s = await sfNow(browser);
  expect.soft(s.order, '押し直すと逆の順').toEqual([...rankDesc].reverse());
  times.sortAgainMs = round(s.stats.lastMs);
  await browser.locator('#app [data-sort-bar] [data-sort="created"]').tap();
  s = await sfNow(browser);
  expect.soft(s.order, '作成日に戻すと最初の並び').toEqual(s0.order);

  // 一番下まで動かす：動かない所はそのまま。最後のカードが一覧の中に見え、その場所で押せる
  const bottom = await scrollSf(browser, 'bottom');
  expect.soft(bottom.top, '一番下まで動いた').toBeGreaterThanOrEqual(bottom.max - 1);
  const b = await sfLayout(browser);
  expect.soft(b.fixed, '一覧を動かしても、知らせ・並べ替え・主ボタンは動かない').toEqual(a.fixed);
  expect.soft(b.lastId).toBe(s0.order[s0.order.length - 1]);
  expect.soft(b.lastInList, '最後のカードが一覧の中に見えている').toBe(true);
  expect.soft(b.lastHit, '最後のカードの真ん中を押すと、そのカードに当たる').toBe(true);

  s = await armCard(browser, b.lastId, '最後のカードの1回目', { atCenter: true });
  expect.soft(s.armedCards, '最後のカードが確かめの見た目').toEqual([b.lastId]);
  expect.soft(s.removeName).toBe(s.names[b.lastId]);
  expect.soft(s.stats.lastOp).toBe('arm');
  expect.soft(s.stats.listRenders, '確かめで一覧は描き直さない').toBe(4);
  times.armMs = round(s.stats.lastMs);
  const armedAt = await sfLayout(browser, b.lastId);
  expect.soft(armedAt.nameInView, '確かめのとき、消す選手の名前が画面の中に見えている').toBe(true);
  expect.soft(armedAt.fixed.go, '確かめでも主ボタンは同じ所').toEqual(a.fixed.go);

  // 一覧を上の端まで動かしても、確かめの見た目と消す選手の名前は見える
  const top = await scrollSf(browser, 'top');
  expect.soft(top.top, '上の端まで動いた').toBeLessThanOrEqual(0);
  const c = await sfLayout(browser, b.lastId);
  expect.soft(c.armedStill, '動かしたあとも確かめの見た目のまま').toBe(true);
  expect.soft(c.nameInView, '消す選手の名前が画面の中に見えている').toBe(true);
  expect.soft(c.name).toBe(s.names[b.lastId]);
  expect.soft(c.fixed, '確かめのまま一覧を動かしても、知らせ・並べ替え・主ボタンは動かない').toEqual(armedAt.fixed);
  expect.soft((await sfNow(browser)).replaceSpy, 'ここまで replace を呼ばない').toEqual([]);

  // ページの中で、カードの1回目（click）の前後を performance.now() で測る（画面が残す値とは別に）
  const other = s0.order[2];
  times.clickArmMs = await browser.evaluate((sel) => {
    const el = document.querySelector(sel);
    const t = performance.now();
    el.click();
    void document.getElementById('app').offsetHeight;
    return Math.round((performance.now() - t) * 10) / 10;
  }, card220(other));
  s = await sfNow(browser);
  expect.soft(s.armedCards, 'click の1回目で確かめが移る').toEqual([other]);

  const dims = await browser.evaluate(() => `${innerWidth}x${innerHeight}`);
  console.log(`T-220 時間 ${browser.name} ${dims}: ${JSON.stringify(times)}`);
  for (const [k, v] of Object.entries(times)) {
    expect.soft(typeof v === 'number' && v >= 0 && v <= LIMIT_MS, `${k} = ${v}ms（${LIMIT_MS}ms 以内）`).toBe(true);
  }

  expect.soft(await problems(browser)).toEqual([]);
  expect(net).toEqual([]);
});

// ---- T-217：遊び方 ----

// 遊び方の画面の様子：主ボタン（文字と data-action）、ボタンの並び、主ボタンが表示領域の下に見えているか。
// 中身の箱（.ht-body）を scroll の位置まで動かしてから測る（'end' でいちばん下まで）
const howtoNow = (browser, scroll) => browser.evaluate((to) => {
  const app = document.getElementById('app');
  const page = app.querySelector(':scope > .screen');
  const body = page ? page.querySelector('.ht-body') : null;
  if (body && to === 'end') body.scrollTop = body.scrollHeight;
  const primary = app.querySelector('[data-primary]');
  const buttons = page ? [...page.querySelectorAll('button')] : [];
  const r = primary ? primary.getBoundingClientRect() : null;
  const vh = window.innerHeight;
  return {
    at: app.getAttribute('data-screen'),
    head: page && page.querySelector('h1') ? page.querySelector('h1').textContent : null,
    primaries: app.querySelectorAll('[data-primary]').length,
    primary: primary ? { text: primary.textContent, action: primary.getAttribute('data-action') } : null,
    lastIsPrimary: buttons.length > 0 && buttons[buttons.length - 1].hasAttribute('data-primary'),
    // 主ボタンが表示領域の中にあり、下から 1/4 以内（画面の下に見えたまま）
    primaryShown: !!r && r.top >= 0 && r.bottom <= vh + 0.5 && r.top >= vh * 0.75,
    // 中身の箱は中で縦に動く（中身が箱より長い）。動かしたあとの位置
    scrolls: !!body && body.scrollHeight > body.clientHeight + 1,
    scrollTop: body ? Math.round(body.scrollTop) : null,
    hscroll: document.documentElement.scrollWidth > document.documentElement.clientWidth,
  };
}, scroll || null);

// T-217 の完了条件3【動き】：title の「遊び方」→ howto。主ボタン「戻る」は画面の下に見えたまま（中身をいちばん下まで動かしても）。
// 「戻る」→ title
test('T-217 howto open and back', async ({ app, browser }) => {
  const net = await guard(browser);
  await openTitle(app, browser);
  const w = await press(browser, '#app [data-action="howto"]');
  expect.soft(w && w.at, '「遊び方」のあと').toBe('howto');
  expect.soft(w && w.ready).toBe('1');
  expect.soft(w && w.unknown).toBe(null);
  const top = await howtoNow(browser);
  expect.soft(top.head, '見出し').toBe('遊び方');
  expect.soft(top.primaries).toBe(1);
  expect.soft(top.primary, '主ボタンは「戻る」').toEqual({ text: '戻る', action: 'back' });
  expect.soft(top.lastIsPrimary, 'いちばん下が主ボタン').toBe(true);
  expect.soft(top.primaryShown, '開いたとき「戻る」が画面の下に見える').toBe(true);
  expect.soft(top.scrolls, '中身の箱が中で縦に動く').toBe(true);
  expect.soft(top.hscroll, '横スクロールがない').toBe(false);
  const end = await howtoNow(browser, 'end');
  expect.soft(end.scrollTop > 0, '中身をいちばん下まで動かせた').toBe(true);
  expect.soft(end.primaryShown, '中身をいちばん下まで動かしても「戻る」が画面の下に見える').toBe(true);
  const home = await press(browser, '#app [data-primary]');
  expect.soft(home && home.at, '「戻る」のあと').toBe('title');
  expect.soft(home && home.unknown).toBe(null);
  expect.soft(home && home.ready).toBe('1');

  expect.soft(await problems(browser)).toEqual([]);
  expect(net).toEqual([]);
});
