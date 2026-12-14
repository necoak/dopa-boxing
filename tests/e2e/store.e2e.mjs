// 保存の読み書きのテスト（T-302 の【動き】。D-098〜D-100。持ち主：e2e。T-304 でまとめる）
//
// localStorage の入れ方：テストの初めに、読み書きしない起動（?screen=title。store が localStorage に触らない）を開き、
// そのページの中で localStorage を消してから入れる（fill）。200人は Dopa.ui.presets.savedBoxers(200) を Dopa.save.serialize したもの。
// そのあと本物の起動（?screen= も ?seed= も ?selftest も付けない ${PAGE} だけ）を開く。テストどうしで localStorage を持ち越さない
// （どのテストも fill で消してから始めるか、localStorage が使えないページで回す）。
// localStorage の例外は、ページの初めに動くスクリプト（addInitScript）で Storage の関数を差し替えて起こす（ゲームのコードは変えない）。
//
// 完了条件と、確かめるテスト（docs/backlog.md の T-302）
//   2 読み書きしない起動 ………………… 'T-302 quiet boot'（見本・?screen=・?seed=・?sim・?selftest で、200人と前回の設定と
//                                         効果音の設定を入れても、見た目〔#app の中身〕と名鑑が空のときと同じで、localStorage が1文字も変わらない）
//   4 名鑑と先輩選択が本物になる ……… 'T-302 200 boxers'（200人が名鑑と先輩選択に、同じ人数・同じ名前で出る）
//   5 名鑑の削除を書く ………………… 'T-302 delete'（本体と控えに書く。開き直しても消えている。書けないと前のまま＋知らせ）
//   7 使えないとき・読めなかったとき … 'T-302 unavailable'（getItem・setItem が例外。知らせ off、主ボタンだけで結果カードまで）
//                                       'T-302 no localStorage'（localStorage を読むだけで例外）
//                                       'T-302 broken'（読めないデータ。知らせ broken。控えから読む・控えを書き換えない〔3・6〕）
//   9 古い記録 …………………………………… 'T-302 old records'（createdAt・proTest・bestTitleWeightClass のない3人で名鑑と先輩選択）
//  10 重さ ………………………………………… 'T-302 200 boxers'（readMs と、はじめる → 1期目のスピンまでの1タップごとの lastSendMs が500ms以内。
//                                         値は「T-302 時間」の行でテストの出力に残す）
import { test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { PAGE, guard, waitReady } from './support.mjs';

const LIMIT_MS = 500; // 完了条件10
const MOVE_MS = 15_000;

// ---- 下ごしらえ ----

// localStorage を消して、recipe のとおりに入れる。入れたあとの中身（全部のキーと値）を返す。
// recipe：{ boxers: 人数, old: true（古い記録の形にする）, backup: true（控えにも同じ文字列）, last: true, sound: 'on'/'off',
//           main: 本体にそのまま入れる文字, bak: 控えにそのまま入れる文字, brokenOne: true（本体の1人を読めない形にし、控えは全員） }
async function fill(app, browser, recipe) {
  await app.open(`${PAGE}?screen=title`);
  await waitReady(browser);
  return browser.evaluate((r) => {
    const D = globalThis.Dopa;
    const k = D.config.storage;
    localStorage.clear();
    let recs = r.boxers ? D.ui.presets.savedBoxers(r.boxers).map((x) => JSON.parse(JSON.stringify(x))) : null;
    if (recs && r.old) {
      recs = recs.map((x) => {
        delete x.createdAt;
        delete x.proTest;
        delete x.bestTitleWeightClass;
        return x;
      });
    }
    if (recs) {
      const text = D.save.serialize(recs);
      if (r.brokenOne) {
        const bad = recs.map((x, i) => (i === 1 ? Object.assign({}, x, { name: 0 }) : x));
        localStorage.setItem(k.key, D.save.serialize(bad));
        localStorage.setItem(k.backupKey, text);
      } else {
        localStorage.setItem(k.key, text);
        if (r.backup) localStorage.setItem(k.backupKey, text);
      }
    }
    if (typeof r.main === 'string') localStorage.setItem(k.key, r.main);
    if (typeof r.bak === 'string') localStorage.setItem(k.backupKey, r.bak);
    if (r.last) {
      const c = D.config;
      localStorage.setItem(k.lastKey, JSON.stringify({ format: 1, mode: c.modes[0].key, name: 'テスト', style: c.styles[0].key,
        weightClass: c.weightClasses[0].key, gym: c.gyms[0].key, seniors: recs && recs.length ? [recs[0].id] : [] }));
    }
    if (r.sound) localStorage.setItem(k.soundKey, r.sound);
    return true;
  }, recipe).then(() => dump(browser));
}

// localStorage の中身（全部のキーと値）
const dump = (browser) => browser.evaluate(() => {
  const out = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    out[key] = localStorage.getItem(key);
  }
  return out;
});

// 本体・控えを Dopa.save.parse で読んだもの（id の並びと broken）
const parsed = (browser) => browser.evaluate(() => {
  const D = globalThis.Dopa;
  const k = D.config.storage;
  const read = (key) => {
    const p = D.save.parse(localStorage.getItem(key));
    return { ids: p.records.map((r) => r.id), broken: p.broken };
  };
  return { main: read(k.key), bak: read(k.backupKey) };
});

// いまの画面と、保存の状態
const where = (browser) => browser.evaluate(() => {
  const app = document.getElementById('app');
  const html = document.documentElement;
  const page = app ? app.querySelector(':scope > .screen') : null;
  const ui = globalThis.Dopa.ui;
  const notices = [...document.querySelectorAll('#app [data-store-notice]')].map((n) => `${n.getAttribute('data-store-notice')}:${n.textContent}`);
  return {
    at: app ? app.getAttribute('data-screen') : null,
    ready: html.getAttribute('data-ready'),
    primaries: document.querySelectorAll('#app [data-primary]').length,
    busy: !!(page && page.hasAttribute('data-busy')),
    auto: page && page.hasAttribute('data-auto-ms') ? Number(page.getAttribute('data-auto-ms')) || 0 : 0,
    status: ui.store ? ui.store.status : 'store がない',
    enabled: ui.store ? ui.store.enabled() : null,
    saved: (ui.game.saved || []).length,
    notices,
  };
});

// #app の中身に印を付け、印のない中身に替わるまで待つ
const mark = (browser) => browser.evaluate(() => {
  const first = document.getElementById('app').firstElementChild;
  if (first) first.__t302old = true;
  return true;
});
async function waitPainted(browser, timeoutMs = MOVE_MS) {
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    const painted = await browser.evaluate(() => {
      const first = document.getElementById('app').firstElementChild;
      return !!first && !first.__t302old && document.documentElement.getAttribute('data-ready') !== null;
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

const problems = (browser) => browser.evaluate(() => window.__dopaProblems || ['記録がない（guard を呼んでいない）']);

// 本物の起動（?screen= も ?seed= も付けない）
async function openReal(app, browser) {
  await app.open(PAGE);
  await waitReady(browser);
  return where(browser);
}

// 一覧の名前（名鑑のカード・先輩選択のカード）
const bookNames = (browser) => browser.evaluate(() => [...document.querySelectorAll('#app .bx-card[data-boxer]')]
  .map((c) => ({ id: c.getAttribute('data-boxer'), name: (c.querySelector('[data-name]') || {}).textContent || null })));
const seniorNames = (browser) => browser.evaluate(() => [...document.querySelectorAll('#app [data-senior]')]
  .map((c) => ({ id: c.getAttribute('data-senior'), name: (c.querySelector('[data-name]') || {}).textContent || null })));
const savedNames = (browser) => browser.evaluate(() => (globalThis.Dopa.ui.game.saved || []).map((r) => ({ id: r.id, name: r.name })));
const byId = (list) => [...list].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

// タイトルから主ボタンで先輩選択まで（本物の時間で）。押した画面と、その1タップの lastSendMs を返す
async function toSeniors(browser, notes) {
  const taps = [];
  let here = await where(browser);
  for (let i = 0; i < 12 && here && here.at !== 'seniors'; i++) {
    if (here.primaries !== 1) {
      notes.push(`${here.at}: 主ボタンが ${here.primaries} 個`);
      return { here, taps };
    }
    const r = await timedTap(browser, here.at);
    taps.push(r.tap);
    here = r.next;
  }
  if (!here || here.at !== 'seniors') notes.push(`先輩選択に着かない（最後は ${here && here.at}）`);
  return { here, taps };
}

// 主ボタンを1回押し、その1タップで送った操作の lastSendMs（送らないタップは null）と、押してから描き直されるまでの ms を返す
async function timedTap(browser, at) {
  await browser.evaluate(() => { globalThis.Dopa.ui.game.lastSendMs = null; return true; });
  const t0 = Date.now();
  const next = await press(browser, '#app [data-primary]');
  const wallMs = Date.now() - t0;
  const ms = await browser.evaluate(() => globalThis.Dopa.ui.game.lastSendMs);
  return { tap: { at, sendMs: ms === null ? null : Math.round(ms * 10) / 10, wallMs }, next };
}

// ---- 完了条件2：読み書きしない起動 ----

test('T-302 quiet boot', { timeout: 5 * 60_000 }, async ({ app, browser }) => {
  const net = await guard(browser);
  // 開く道：見本（title の全部と、名鑑・先輩選択・保存がいっぱいの最初の見本）、?screen= だけ、?seed=、?sim、?selftest つき
  await app.open(`${PAGE}?screen=title`);
  await waitReady(browser);
  const presets = await browser.evaluate(() => globalThis.Dopa.ui.listPresets());
  const first = (screen) => presets.filter((p) => p.screen === screen)[0];
  const paths = [
    `${PAGE}?screen=title`,
    ...presets.filter((p) => p.screen === 'title').map((p) => `${PAGE}?screen=title&preset=${p.preset}`),
    `${PAGE}?screen=book`,
    ...['book', 'seniors', 'savefull'].map((s) => first(s)).filter(Boolean).map((p) => `${PAGE}?screen=${p.screen}&preset=${p.preset}`),
    `${PAGE}?seed=5`,
    `${PAGE}?sim`,
  ];
  expect.soft(paths.length, '開く道の数').toBeGreaterThanOrEqual(10);

  // 1周目：localStorage が空。2周目：200人・前回の設定・効果音を入れる。どちらも見た目と名鑑を記録する
  const look = async (path) => {
    await app.open(path);
    await waitReady(browser);
    const w = await where(browser);
    const html = await browser.evaluate(() => document.getElementById('app').innerHTML);
    return { at: w.at, enabled: w.enabled, status: w.status, saved: w.saved, notices: w.notices, html };
  };
  const empty = await fill(app, browser, {});
  expect.soft(empty, '1周目の前の localStorage').toEqual({});
  const before = [];
  for (const p of paths) before.push(await look(p));
  expect.soft(await dump(browser), '1周目のあとの localStorage（空のまま）').toEqual({});

  const filled = await fill(app, browser, { boxers: 200, backup: true, last: true, sound: 'off' });
  expect.soft(Object.keys(filled).length, '入れたキーの数（本体・控え・前回の設定・効果音）').toBe(4);
  for (let i = 0; i < paths.length; i++) {
    const a = before[i];
    const b = await look(paths[i]);
    const label = paths[i].slice(PAGE.length);
    expect.soft(b.enabled, `${label}: store.enabled()`).toBe(false);
    expect.soft(b.status, `${label}: store.status`).toBe(a.status);
    expect.soft(b.saved, `${label}: game.saved の人数`).toBe(a.saved);
    expect.soft(b.at, `${label}: 画面`).toBe(a.at);
    expect.soft(b.notices, `${label}: 保存の知らせ（見本 store-off・store-broken の知らせだけ）`).toEqual(a.notices);
    expect.soft(b.html === a.html, `${label}: #app の中身が localStorage が空のときと同じ`).toBe(true);
  }

  // ?seed= で開き、タイトルの「選手名鑑」から名鑑へ：0人のまま（localStorage の200人を読まない）
  await app.open(`${PAGE}?seed=5`);
  await waitReady(browser);
  const book = await press(browser, '#app [data-action="book"]');
  expect.soft(book && book.at, '?seed=: 選手名鑑').toBe('book');
  expect.soft((await bookNames(browser)).length, '?seed=: 名鑑のカード').toBe(0);

  // 自己テストつきの見本（名鑑の削除を試す見本）でも書かない
  const del = presets.filter((p) => p.screen === 'book' && p.preset === 'delete')[0];
  if (del) {
    await app.open(`${PAGE}?screen=book&preset=delete&selftest`);
    const until = Date.now() + 30_000;
    while (Date.now() < until && !['pass', 'fail'].includes(await browser.evaluate(() => document.documentElement.getAttribute('data-selftest')))) {
      await new Promise((r) => setTimeout(r, 100));
    }
    expect.soft(await browser.evaluate(() => document.documentElement.getAttribute('data-selftest')), 'book:delete の自己テスト').toBe('pass');
  }
  expect.soft(del, '見本 book:delete がある').toBeTruthy();

  expect.soft(await dump(browser), '2周目のあとの localStorage（1文字も変わらない）').toEqual(filled);
  expect.soft(await problems(browser), '例外・console.error').toEqual([]);
  expect(net, '外部への通信').toEqual([]);
});

// ---- 完了条件4・10：200人が名鑑と先輩選択に出る。読み込みと1タップの重さ ----

test('T-302 200 boxers', { timeout: 5 * 60_000 }, async ({ app, browser }) => {
  const net = await guard(browser);
  const filled = await fill(app, browser, { boxers: 200, backup: true });
  const notes = [];

  const t0 = Date.now();
  const home = await openReal(app, browser);
  const openMs = Date.now() - t0;
  expect.soft(home.at, '本物の起動の画面').toBe('title');
  expect.soft(home.enabled, 'store.enabled()').toBe(true);
  expect.soft(home.status, 'store.status').toBe('ok');
  expect.soft(home.saved, 'game.saved の人数').toBe(200);
  expect.soft(home.notices, 'タイトルの保存の知らせ').toEqual([]);
  const stats = await browser.evaluate(() => Object.assign({}, globalThis.Dopa.ui.store.stats));
  expect.soft(typeof stats.readMs, 'store.stats.readMs').toBe('number');
  expect.soft(stats.readMs, '起動の読み込み（readMs）').toBeLessThanOrEqual(LIMIT_MS);
  expect.soft(stats.chars, '読んだ文字数').toBe(filled['dopaken.v1'] ? filled['dopaken.v1'].length : -1);
  const saved = await savedNames(browser);

  // タイトル → 選手名鑑：200人、名前が同じ
  const book = await press(browser, '#app [data-action="book"]');
  expect.soft(book && book.at, '選手名鑑').toBe('book');
  const cards = await bookNames(browser);
  expect.soft(cards.length, '名鑑のカード').toBe(200);
  expect.soft(byId(cards), '名鑑のカードの id と名前（入れた200人）').toEqual(byId(saved));
  const back = await press(browser, '#app [data-primary]');
  expect.soft(back && back.at, '名鑑から戻る').toBe('title');
  expect.soft(back && back.saved, '戻ったあとの game.saved').toBe(200);

  // はじめる → … → 先輩選択：200人、名前が同じ。1タップごとの lastSendMs
  const go = await toSeniors(browser, notes);
  const seniors = await seniorNames(browser);
  expect.soft(seniors.length, '先輩選択のカード').toBe(200);
  expect.soft(byId(seniors), '先輩選択のカードの id と名前（入れた200人）').toEqual(byId(saved));
  const taps = go.taps.slice();

  // 先輩選択 → ジム → （序列の発表はタップなし）→ 1期目の練習 → 1期目のスピン
  let here = await where(browser);
  for (let i = 0; i < 8 && here && here.at !== 'practice'; i++) {
    if (here.busy || here.auto > 0) {
      await mark(browser);
      here = await waitPainted(browser);
      continue;
    }
    if (here.primaries !== 1) {
      notes.push(`${here.at}: 主ボタンが ${here.primaries} 個`);
      break;
    }
    const r = await timedTap(browser, here.at);
    taps.push(r.tap);
    here = r.next;
  }
  expect.soft(here && here.at, '1期目の練習に着く').toBe('practice');
  if (here && here.at === 'practice') {
    const term = await browser.evaluate(() => globalThis.Dopa.ui.game.state.term);
    const r = await timedTap(browser, 'practice');
    // スピンで送った操作の ms（描き直しより送るのが遅い作りでも拾えるように、送るまで待つ）
    const until = Date.now() + MOVE_MS;
    let ms = r.tap.sendMs;
    while (ms === null && Date.now() < until) {
      await new Promise((res) => setTimeout(res, 50));
      ms = await browser.evaluate(() => globalThis.Dopa.ui.game.lastSendMs);
    }
    r.tap.sendMs = ms === null ? null : Math.round(ms * 10) / 10;
    r.tap.term = term;
    taps.push(r.tap);
  }
  const sent = taps.filter((t) => t.sendMs !== null).map((t) => t.at);
  // 送る操作のあるタップ：階級（→ 先輩選択）、先輩選択（→ ジム）、ジム、1期目のスピン
  for (const at of ['weight', 'seniors', 'gym', 'practice']) expect.soft(sent, `${at} のタップで操作を送った`).toContain(at);
  expect.soft(taps.filter((t) => t.sendMs !== null && t.sendMs > LIMIT_MS).map((t) => `${t.at}: ${t.sendMs} ms`),
    `1タップの lastSendMs が ${LIMIT_MS} ms を超えたもの`).toEqual([]);

  const dims = await browser.evaluate(() => `${innerWidth}x${innerHeight}`);
  console.log(`T-302 時間 ${browser.name} ${dims}: ${JSON.stringify({ readMs: Math.round(stats.readMs * 10) / 10, chars: stats.chars, openMs, taps })}`);

  expect.soft(notes, '歩けなかった所').toEqual([]);
  expect.soft(await dump(browser), 'localStorage（読むだけで書かない）').toEqual(filled);
  expect.soft(await problems(browser), '例外・console.error').toEqual([]);
  expect(net, '外部への通信').toEqual([]);
});

// ---- 完了条件5：名鑑の削除を書く。書けなかったら前のまま ----

test('T-302 delete', async ({ app, browser }) => {
  const net = await guard(browser);
  // setItem を、ページの __e2eFailSet が立っているときだけ例外にする（容量超えの代わり）
  await browser.addInitScript(() => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (window.__e2eFailSet) throw new DOMException('e2e: 書けない', 'QuotaExceededError');
      return orig.call(this, key, value);
    };
  });
  await fill(app, browser, { boxers: 5, backup: true });
  await openReal(app, browser);
  const before = await savedNames(browser);
  expect.soft(before.length, '入れた人数').toBe(5);
  const gone = before[1].id;

  // 名鑑で「削除」を2回押す
  await press(browser, '#app [data-action="book"]');
  await browser.locator(`#app [data-delete="${gone}"]`).tap();
  expect.soft(await browser.evaluate((id) => !!document.querySelector(`#app [data-delete="${id}"][data-armed]`), gone), '1回目で確かめの見た目').toBe(true);
  await browser.locator(`#app [data-delete="${gone}"]`).tap();
  const after = await savedNames(browser);
  expect.soft(after.map((r) => r.id), 'game.saved（消した1人がない）').toEqual(before.filter((r) => r.id !== gone).map((r) => r.id));
  expect.soft((await bookNames(browser)).map((c) => c.id).includes(gone), '消したカードが一覧にない').toBe(false);
  expect.soft((await bookNames(browser)).length, '名鑑のカード').toBe(4);
  const stored = await parsed(browser);
  expect.soft(stored.main, '本体').toEqual({ ids: after.map((r) => r.id), broken: 0 });
  expect.soft(stored.bak, '控え（本体と同じ）').toEqual(stored.main);
  const raw = await dump(browser);
  expect.soft(raw['dopaken.v1.bak'] === raw['dopaken.v1'], '控えは本体と同じ文字列').toBe(true);

  // 開き直しても消えている
  const again = await openReal(app, browser);
  expect.soft(again.saved, '開き直したあとの人数').toBe(4);
  expect.soft((await savedNames(browser)).map((r) => r.id), '開き直したあとの名鑑').toEqual(after.map((r) => r.id));
  await press(browser, '#app [data-action="book"]');
  expect.soft((await bookNames(browser)).map((c) => c.id).includes(gone), '開き直した名鑑に消した1人がない').toBe(false);

  // 書けないとき：game.saved も localStorage も前のまま、カードも消えず、1行の知らせ
  const keep = await dump(browser);
  const keepSaved = await savedNames(browser);
  const target = keepSaved[0].id;
  await browser.evaluate(() => { window.__e2eFailSet = true; return true; });
  await browser.locator(`#app [data-delete="${target}"]`).tap();
  await browser.locator(`#app [data-delete="${target}"]`).tap();
  const w = await where(browser);
  expect.soft(w.at, '書けなかったあとの画面').toBe('book');
  expect.soft(w.notices.filter((n) => n.startsWith('failed:')).length, '名鑑の知らせ [data-store-notice="failed"]').toBe(1);
  expect.soft((await savedNames(browser)).map((r) => r.id), '書けなかったあとの game.saved').toEqual(keepSaved.map((r) => r.id));
  expect.soft((await bookNames(browser)).map((c) => c.id).includes(target), '書けなかったカードが残る').toBe(true);
  expect.soft((await bookNames(browser)).length, '書けなかったあとのカード').toBe(4);
  expect.soft(await browser.evaluate(() => globalThis.Dopa.ui.bookStats.lastOp), 'bookStats.lastOp').toBe('deleteFailed');
  expect.soft(await dump(browser), '書けなかったあとの localStorage（前のまま）').toEqual(keep);

  expect.soft(await problems(browser), '例外・console.error').toEqual([]);
  expect(net, '外部への通信').toEqual([]);
});

// ---- 完了条件7：使えないとき ----

// ページの時計を止めて、主ボタンだけで結果カードまで歩く（タップなしで進む所は時計を進める。journey.e2e.mjs と同じ歩き方）
async function walkToResult(browser, notes) {
  let here = await where(browser);
  const path = [here.at];
  for (let step = 0; step < 800 && here && here.at !== 'result'; step++) {
    if (here.ready !== '1') {
      notes.push(`${here.at}: 描けていない`);
      break;
    }
    if (here.busy || (here.auto > 0 && (here.at === 'gymrank' || here.at === 'fight'))) {
      await mark(browser);
      await browser.clock.runFor(here.auto || 1);
      here = await waitPainted(browser, 5_000);
    } else if (here.primaries !== 1) {
      notes.push(`${here.at}: 主ボタンが ${here.primaries} 個`);
      break;
    } else {
      here = await press(browser, '#app [data-primary]');
    }
    if (!here) notes.push(`${path[path.length - 1]}: 進まない`);
    else path.push(here.at);
  }
  if (!here || here.at !== 'result') notes.push(`結果カードに着かない（${path.length} 歩、最後は ${path[path.length - 1]}）`);
  return { here, path };
}

test('T-302 unavailable', { timeout: 10 * 60_000 }, async ({ app, browser }) => {
  const net = await guard(browser);
  // getItem・setItem・removeItem が例外を投げる。起動のシードは固定する（歩く道を毎回同じにする。?seed= は付けない）
  await browser.addInitScript(() => {
    const deny = () => { throw new DOMException('e2e: 使えない', 'SecurityError'); };
    Storage.prototype.getItem = deny;
    Storage.prototype.setItem = deny;
    Storage.prototype.removeItem = deny;
    crypto.getRandomValues = (a) => { a.fill(7); return a; };
  });
  await browser.clock.install({ time: new Date('2026-12-01T00:00:00Z') });
  await browser.clock.pauseAt(new Date('2026-12-01T00:00:01Z'));
  await app.open(PAGE);
  await browser.clock.runFor(50);
  await waitReady(browser);
  const home = await where(browser);
  expect.soft(home.at, '画面').toBe('title');
  expect.soft(home.enabled, 'store.enabled()').toBe(true);
  expect.soft(home.status, 'store.status').toBe('unavailable');
  expect.soft(home.saved, '名鑑の人数').toBe(0);
  expect.soft(home.notices, 'タイトルの知らせ').toEqual(['off:この端末では選手を保存できません（遊ぶことはできます）']);
  expect.soft(await browser.evaluate(() => globalThis.Dopa.ui.game.seed), '起動のシード（固定した値）').toBe(null);

  const notes = [];
  const w = await walkToResult(browser, notes);
  expect.soft(notes, '歩けなかった所').toEqual([]);
  expect.soft(w.here && w.here.at, '着いた画面').toBe('result');
  expect.soft(await browser.evaluate(() => globalThis.Dopa.ui.game.seed), '歩いたシード（固定した値）').toBe(7);
  expect.soft(await problems(browser), '例外・console.error').toEqual([]);
  expect(net, '外部への通信').toEqual([]);
});

test('T-302 no localStorage', async ({ app, browser }) => {
  const net = await guard(browser);
  // localStorage を読むだけで例外（プライベートブラウズや、保存を止めた設定の代わり）
  await browser.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new DOMException('e2e: 読めない', 'SecurityError'); } });
  });
  const home = await openReal(app, browser);
  expect.soft(home.at, '画面').toBe('title');
  expect.soft(home.status, 'store.status').toBe('unavailable');
  expect.soft(home.saved, '名鑑の人数').toBe(0);
  expect.soft(home.notices.map((n) => n.split(':')[0]), 'タイトルの知らせ').toEqual(['off']);
  const book = await press(browser, '#app [data-action="book"]');
  expect.soft(book && book.at, '選手名鑑').toBe('book');
  expect.soft((await bookNames(browser)).length, '名鑑のカード').toBe(0);
  const out = await browser.evaluate(() => {
    const s = globalThis.Dopa.ui.store;
    return { write: s.write([]), last: s.readLast(), sound: s.readSound(), writeLast: s.writeLast(null), writeSound: s.writeSound(false) };
  });
  expect.soft(out, '読み書きの入口が例外を出さない').toEqual({ write: { ok: false, reason: 'unavailable' }, last: null, sound: true,
    writeLast: { ok: false, reason: 'unavailable' }, writeSound: { ok: false, reason: 'unavailable' } });
  expect.soft(await problems(browser), '例外・console.error').toEqual([]);
  expect(net, '外部への通信').toEqual([]);
});

// ---- 完了条件7（読めなかった）と3・6：読めないデータ ----

test('T-302 broken', async ({ app, browser }) => {
  const net = await guard(browser);

  // 本体が JSON でない・控えがない：名鑑0人、知らせ broken
  const a = await fill(app, browser, { main: '{読めない' });
  const ha = await openReal(app, browser);
  expect.soft(ha.status, '本体が読めない：store.status').toBe('broken');
  expect.soft(ha.saved, '本体が読めない：人数').toBe(0);
  expect.soft(ha.notices, '本体が読めない：タイトルの知らせ').toEqual(['broken:保存データの一部が読めませんでした']);
  expect.soft(await dump(browser), '本体が読めない：localStorage は読むだけ').toEqual(a);

  // 本体の1人が読めない・控えは3人とも読める：控えの3人を読む。知らせ broken。この起動では控えを書き換えない（D-099）
  const b = await fill(app, browser, { boxers: 3, brokenOne: true });
  const hb = await openReal(app, browser);
  expect.soft(hb.status, '本体の1人が読めない：store.status').toBe('broken');
  expect.soft(hb.saved, '本体の1人が読めない：人数（控えの3人）').toBe(3);
  expect.soft(hb.notices.map((n) => n.split(':')[0]), '本体の1人が読めない：タイトルの知らせ').toEqual(['broken']);
  await press(browser, '#app [data-action="book"]');
  expect.soft((await bookNames(browser)).length, '名鑑のカード').toBe(3);
  const gone = (await savedNames(browser))[0].id;
  await browser.locator(`#app [data-delete="${gone}"]`).tap();
  await browser.locator(`#app [data-delete="${gone}"]`).tap();
  expect.soft((await savedNames(browser)).length, '削除のあとの人数').toBe(2);
  const raw = await dump(browser);
  expect.soft((await parsed(browser)).main, '削除のあとの本体').toEqual({ ids: (await savedNames(browser)).map((r) => r.id), broken: 0 });
  expect.soft(raw['dopaken.v1.bak'] === b['dopaken.v1.bak'], '控えは書き換えない（本体が読めなかった起動）').toBe(true);

  expect.soft(await problems(browser), '例外・console.error').toEqual([]);
  expect(net, '外部への通信').toEqual([]);
});

// ---- 完了条件9：古い記録（createdAt・proTest・bestTitleWeightClass がない） ----

test('T-302 old records', async ({ app, browser }) => {
  const net = await guard(browser);
  await fill(app, browser, { boxers: 3, old: true });
  const home = await openReal(app, browser);
  expect.soft(home.status, 'store.status').toBe('ok');
  expect.soft(home.saved, '人数').toBe(3);
  const old = await browser.evaluate(() => globalThis.Dopa.ui.game.saved.map((r) => ['createdAt', 'proTest', 'bestTitleWeightClass'].filter((k) => k in r)));
  expect.soft(old, '読んだ記録に古い形の項目がない').toEqual([[], [], []]);
  const saved = await savedNames(browser);

  const book = await press(browser, '#app [data-action="book"]');
  expect.soft(book && book.at, '選手名鑑').toBe('book');
  expect.soft(byId(await bookNames(browser)), '名鑑のカード').toEqual(byId(saved));
  await press(browser, '#app [data-primary]');

  const notes = [];
  const go = await toSeniors(browser, notes);
  expect.soft(go.here && go.here.at, '先輩選択').toBe('seniors');
  expect.soft(byId(await seniorNames(browser)), '先輩選択のカード').toEqual(byId(saved));
  expect.soft(notes, '歩けなかった所').toEqual([]);
  expect.soft(await problems(browser), '例外・console.error').toEqual([]);
  expect(net, '外部への通信').toEqual([]);
});
