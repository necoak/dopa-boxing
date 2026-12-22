// 保存まわりの【動き】（T-304。T-302 の検証の回で書いた。持ち主：e2e）
// docs/backlog.md M3 の T-304 の【動き】1〜6 と、D-089（URL ごとの保存の先）を確かめる。基準画像は撮らない（見た目は screens.e2e.mjs）。
//
// - storage round trip（1）：何も付けない URL で引退まで遊ぶ → 結果カードに「名鑑に残る」（保存の1行なし、saveStatus 'saved'）→
//   本物の localStorage の dopaken.v1 に1件（createdAt つき）→ タイトル →「選手名鑑」にその選手 → 読み直しても名鑑にいる →
//   「削除」の2回目 → 保存からも消える → 読み直しても名鑑に出ない
// - storage seniors（2）：保存した選手が、次のゲーム（「もう一度遊ぶ」と、読み直したあとの「はじめる」）の先輩選択に出る
// - storage broken data（3）：形の版が違う・JSON でない・記録の一部が壊れている → 例外なく起動し、読めた記録だけが名鑑に出て、
//   元の文字列が dopaken.v1.bak に残る（dopaken.v1 は読むだけでは書き換えない）。M2 までの形の記録（rankHistory・fights・injuries なし）も名鑑と先輩選択に出る
// - storage unavailable …（4）：localStorage が使えないページ（読み書きで例外・取り出すだけで例外・書き込みだけ容量の超過）で、
//   タイトルから結果カードまで遊べ、結果カードに data-save-note="failed"、名鑑に data-no-storage（読めないとき）。console.error と例外がない
// - storage seed（5）：?seed= 付きでは、本物の保存を読まず（名鑑・先輩選択は0人）、結果カードまで遊んでも localStorage が変わらない。
//   結果カードに data-save-note="seed"
// - storage once（6）：結果カードに着いたあと（勇退の honor を挟む道も）、保存は1回・1件だけ（Dopa.ui.storage.add の呼び出しと、
//   dopaken.v1 への setItem を数える）。描き直し・「タイトルへ」・名鑑を挟んでも増えない。ドクターストップ（名鑑に残らない）は保存しない
// - 結果カードの終わり方の行（T-405 の完了条件4【動き】。D-096 (2)）：保存できなかったとき（storage unavailable の3通りの 'failed'、
//   storage seed の 'seed'）は、緑の「この選手は名鑑に残る」がなく、名鑑に残らないわけの赤い1行（data-save-note）だけ。保存できた
//   （round trip・once honor・d089 のメモリ）は緑の「この選手は名鑑に残る」、ドクターストップは「この選手は名鑑に残らない」のまま。
//   目印 data-saved（yes／no）は画面に1つで、終わり方の行（data-ending）に付く（look の resultEnd）
// - storage d089 pages：?screen=・?preset=・?selftest・整数でない ?seed= のページは本物の localStorage を読みも書きもしない（kind 'memory'）。
//   ?name= だけなら本物（'local'）。メモリの中の流れ（引退 → 保存 → 名鑑・先輩選択に出る）は動き、読み直すと消える
//
// シードの固定（?seed= は保存しないので使えない。T-304）：ページの読み込みの前に走る init script（browser.addInitScript）で
// crypto.getRandomValues を包み、長さ1の Uint32Array（src/ui/game.js の randomSeed が新しいゲームのシードを作る呼び方）にだけ
// 決まった値を入れる。ほかの呼び方はそのまま。はじめたゲームの state.seed がその値であることを毎回確かめる
// （game.js のシードの作り方が変わってこの差し替えが効かなくなったら、ここで落ちる）。
// 歩き方は flow.e2e.mjs の walk と同じ（待ち時間100倍で自動では進ませず、主ボタン [data-primary] だけを押す）。
// 何も保存されていない最初のゲームは ?seed= の道と同じなので、シードは flow・through の表から選んだ：
//   13：主ボタンだけで3回目のプロテスト不合格（proTestFailed。名鑑に残る形。短い）
//   1 ：titlechoice で「勇退する」が出る（through の寄り道 retire と同じ）
//   9 ：主ボタンだけでドクターストップ（doctorStop。名鑑に残らない）
// M6 の回18（T-603〜T-607 で道が変わった）：1 は titlechoice を通らなくなり、9 は gymLeft に着くようになった。
//   RETIRE_SEED は 2（through.e2e.mjs の寄り道 retire と同じ）、STOP_SEED は 7（through.e2e.mjs の PRIMARY_SEEDS の doctorStop のいちばん小さいもの）
import { test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { PAGE, guard, readSelftest, waitReady } from './support.mjs';

const SEED = 13;
const SEED_END = 'proTestFailed';
const RETIRE_SEED = 2;
const STOP_SEED = 7;
const KEY = 'dopaken.v1';
const BAK = 'dopaken.v1.bak';
const LAST = 'dopaken.v1.last'; // 前回の設定（T-309。chooseGym のあとに書く。中身は last.e2e.mjs が見る）
const MAX_STEPS = 400;
const WAIT_MS = 5_000;

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

// ページの読み込みの前に、新しいゲームのシードを決まった値にする（上のコメント）。テストの残りのページ全部に効く
const fixSeed = (browser, seed) => browser.addInitScript((s) => {
  const c = globalThis.crypto;
  const original = c.getRandomValues.bind(c);
  c.getRandomValues = (a) => {
    if (a instanceof Uint32Array && a.length === 1) {
      a[0] = s;
      return a;
    }
    return original(a);
  };
}, seed);

// 本物の localStorage の中身（全部のキー）。読めなければその旨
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
// 本物の dopaken.v1 を Dopa.save.parse で読んだ記録の id
const realIds = (browser) => browser.evaluate((k) => {
  const p = globalThis.Dopa.save.parse(localStorage.getItem(k));
  return { ids: p.records.map((r) => r.id), broken: p.broken, createdAt: p.records.map((r) => Number.isInteger(r.createdAt)) };
}, KEY);

// 画面の目印と、確かめに使う進行の状態
const look = (browser) => browser.evaluate(() => {
  const app = document.getElementById('app');
  const D = globalThis.Dopa;
  const shown = (n) => {
    const s = getComputedStyle(n);
    const r = n.getBoundingClientRect();
    return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0;
  };
  const cur = D.ui.game && D.ui.game.current();
  const note = app.querySelector('[data-save-note]');
  const saved = app.querySelector('[data-saved]');
  const book = app.querySelector('[data-boxers]');
  return {
    screen: app.getAttribute('data-screen'),
    unknown: app.getAttribute('data-screen-unknown'),
    html: app.outerHTML,
    primaries: Array.from(app.querySelectorAll('[data-primary]')).filter(shown).length,
    kind: D.ui.storage.kind(),
    seed: cur ? cur.state.seed : null,
    phase: cur ? cur.state.phase : null,
    ending: cur ? cur.state.ending || null : null,
    term: cur && cur.view && cur.view.boxer ? cur.view.boxer.term : null,
    boxerId: cur && cur.state && cur.state.boxer ? cur.state.boxer.id : null,
    boxerName: cur && cur.state && cur.state.boxer ? cur.state.boxer.name : null,
    saveStatus: cur && cur.saveStatus !== undefined ? cur.saveStatus : 'undefined',
    savedCount: cur ? (cur.saved || []).length : null,
    savedIds: cur ? (cur.saved || []).map((r) => r.id) : [],
    retireChoice: !!app.querySelector('button[data-choice="retire"]'),
    // 結果カード
    resultSaved: saved ? saved.getAttribute('data-saved') : null,
    note: note ? { key: note.getAttribute('data-save-note'), text: note.textContent.trim(), visible: shown(note) } : null,
    // 結果カードの終わり方の行（T-405。D-096 (2)）：保存できなかったとき（saveStatus が 'seed'・'failed'）は緑の「この選手は名鑑に残る」を
    // 出さず、名鑑に残らないわけの赤い1行（data-save-note。左の帯が --red）だけ。'saved'・null と名鑑に残らない引退は今のまま。
    // 目印 data-saved（yes／no）は画面に1つで、終わり方の行（data-ending）に付く。緑は --win の色で描かれた文字（終わり方の行の中）
    resultEnd: (() => {
      const end = app.querySelector('[data-ending]');
      if (!end || app.getAttribute('data-screen') !== 'result') return null;
      const root = getComputedStyle(document.documentElement);
      const rgb = (v) => {
        const m = /^#([0-9a-f]{6})$/i.exec(String(v).trim());
        if (!m) return `色が読めない（${v}）`;
        const x = parseInt(m[1], 16);
        return `rgb(${x >> 16}, ${(x >> 8) & 255}, ${x & 255})`;
      };
      const green = rgb(root.getPropertyValue('--win'));
      const red = rgb(root.getPropertyValue('--red'));
      const own = (n) => Array.from(n.childNodes).filter((c) => c.nodeType === 3).map((c) => c.textContent).join('').trim();
      const card = (app.querySelector('[data-card]') || app).textContent;
      const count = (word) => card.split(word).length - 1;
      const marks = Array.from(app.querySelectorAll('[data-saved]'));
      const notes = Array.from(end.querySelectorAll('[data-save-note]'));
      return {
        marks: marks.length,
        onEnding: marks.length === 1 && marks[0] === end ? end.getAttribute('data-saved') : null,
        green: [end, ...end.querySelectorAll('*')].filter((n) => own(n) && shown(n) && getComputedStyle(n).color === green).map(own),
        kept: count('この選手は名鑑に残る'),
        lost: count('この選手は名鑑に残らない'),
        notes: notes.length,
        noteRed: notes.length ? getComputedStyle(notes[0]).borderLeftColor === red : null,
      };
    })(),
    // 名鑑
    boxers: book ? book.getAttribute('data-boxers') : null,
    bookIds: Array.from(app.querySelectorAll('[data-boxer]')).map((n) => n.getAttribute('data-boxer')),
    empty: !!app.querySelector('[data-empty]'),
    noStorage: (() => {
      const n = app.querySelector('[data-no-storage]');
      return n ? n.textContent.trim() : null;
    })(),
    bookState: (() => {
      const b = D.ui.book && D.ui.book.current && D.ui.book.current();
      return b && app.getAttribute('data-screen') === 'book' ? { stored: !!b.stored, unavailable: !!b.unavailable, n: b.records.length } : null;
    })(),
    // 先輩選択
    seniorIds: Array.from(app.querySelectorAll('[data-senior]')).map((n) => n.getAttribute('data-senior')),
    problems: window.__dopaProblems || ['記録がない（guard を呼んでいない）'],
  };
});

// 結果カードの終わり方の行の狙い（look の resultEnd。T-405 の完了条件4【動き】）
const END_SAVED = { marks: 1, onEnding: 'yes', green: ['この選手は名鑑に残る'], kept: 1, lost: 0, notes: 0, noteRed: null };
const END_NOT_SAVED = { marks: 1, onEnding: 'yes', green: [], kept: 0, lost: 0, notes: 1, noteRed: true };
const END_LOST = { marks: 1, onEnding: 'no', green: [], kept: 0, lost: 1, notes: 0, noteRed: null };

const labels = (browser) => browser.evaluate(() => ({ ...globalThis.Dopa.config.storage.notSavedLabels, unavailable: globalThis.Dopa.config.storage.unavailableLabel }));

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

// 開いてタイトルが出るまで待つ（query は '' か '?…'）
async function openTitle(app, browser, query, where) {
  await app.open(`${PAGE}${query}`);
  await waitReady(browser);
  const now = await look(browser);
  expect({ screen: now.screen, unknown: now.unknown }, `${where}：開いた直後`).toEqual({ screen: 'title', unknown: null });
  return now;
}

// 読み直して、タイトルが出るまで待つ
async function reloadTitle(browser, where) {
  await browser.reload();
  await waitReady(browser);
  const now = await look(browser);
  expect({ screen: now.screen, unknown: now.unknown }, `${where}：読み直した直後`).toEqual({ screen: 'title', unknown: null });
  return now;
}

// タイトルの「はじめる」→ mode。シードがそのゲームに入ったことを確かめる
async function start(browser, seed, where) {
  const now = await tap(browser, '#app [data-primary][data-action="start"]', `${where}：「はじめる」`);
  expect({ screen: now.screen, phase: now.phase, seed: now.seed }, `${where}：「はじめる」のあと（シードの差し替えが効いている）`).toEqual({ screen: 'mode', phase: 'mode', seed });
  await browser.evaluate(() => globalThis.Dopa.ui.timing.setScale(100));
  return now;
}

// 主ボタンだけを押し続け、結果カード（か stopAt が真の所）で止まる
async function walk(browser, from, where, stopAt) {
  let now = from;
  const path = [];
  while (now.unknown === null && now.screen !== 'result') {
    if (stopAt && stopAt(now)) break;
    if (path.length >= MAX_STEPS) throw new Error(`${where}：${MAX_STEPS}回押しても着かない（${path.slice(-10).join(' → ')}）`);
    if (now.primaries !== 1) throw new Error(`${where}：${now.screen} で見えている主ボタンが ${now.primaries}個（${path.slice(-10).join(' → ')}）`);
    path.push(now.screen);
    now = await tap(browser, '#app [data-primary]', `${where}：${now.screen} の主ボタン`);
  }
  return { now, path };
}

// タイトルの「選手名鑑」→ book
async function openBook(browser, where) {
  const now = await tap(browser, '#app [data-action="book"]', `${where}：タイトルの「選手名鑑」`);
  expect(now.screen, `${where}：「選手名鑑」のあと`).toBe('book');
  return now;
}

// 何も付けない URL で開き、最初のゲームを結果カードまで遊ぶ（本物の保存）
async function playToResult(app, browser, seed, where, query = '') {
  await openTitle(app, browser, query, where);
  const m = await start(browser, seed, where);
  const { now } = await walk(browser, m, where);
  return now;
}

// ---- 【動き】1：往復 ----
test('storage round trip', { timeout: 180_000 }, async ({ app, browser }) => {
  const net = await guard(browser);
  await fixSeed(browser, SEED);
  const where = `シード ${SEED}（何も付けない URL）`;
  const t0 = await openTitle(app, browser, '', where);
  expect.soft({ kind: t0.kind, storage: await realStorage(browser) }, `${where}：開いた直後（本物の保存で、まだ何もない）`).toEqual({ kind: 'local', storage: {} });
  const m = await start(browser, SEED, where);
  const { now: r } = await walk(browser, m, where);
  expect.soft({ screen: r.screen, ending: r.ending, resultSaved: r.resultSaved, note: r.note, saveStatus: r.saveStatus }, `${where}：結果カード（名鑑に残る。保存できた）`).toEqual({
    screen: 'result', ending: SEED_END, resultSaved: 'yes', note: null, saveStatus: 'saved',
  });
  expect.soft(r.resultEnd, `${where}：結果カードの終わり方の行（緑の「この選手は名鑑に残る」がある。T-405）`).toEqual(END_SAVED);
  const id = r.boxerId;
  const name = r.boxerName;
  expect.soft(await realIds(browser), `${where}：結果カードに着いたあとの本物の ${KEY}`).toEqual({ ids: [id], broken: 0, createdAt: [true] });
  // 本物の localStorage のキーは、名鑑の dopaken.v1 と、chooseGym のあとに書く前回の設定 dopaken.v1.last（T-309）だけ
  expect.soft(Object.keys(await realStorage(browser)).sort(), `${where}：本物の localStorage のキー`).toEqual([KEY, LAST].sort());

  // タイトル →「選手名鑑」にその選手
  const t1 = await tap(browser, '#app [data-action="title"]:not([data-primary])', `${where}：結果カードの「タイトルへ」`);
  expect.soft(t1.screen, '「タイトルへ」のあと').toBe('title');
  const b1 = await openBook(browser, where);
  expect.soft({ boxers: b1.boxers, ids: b1.bookIds, noStorage: b1.noStorage, state: b1.bookState }, `${where}：名鑑（遊んだ直後）`).toEqual({
    boxers: '1', ids: [id], noStorage: null, state: { stored: true, unavailable: false, n: 1 },
  });
  const nameShown = await browser.evaluate((i) => {
    const c = document.querySelector(`#app [data-boxer="${i}"] [data-name]`) || document.querySelector(`#app [data-boxer="${i}"]`);
    return c ? c.textContent : '';
  }, id);
  expect.soft(nameShown.includes(name), `${where}：名鑑のカードに選手の名前「${name}」`).toBe(true);

  // ページを読み直してもいる
  await reloadTitle(browser, where);
  const b2 = await openBook(browser, `${where}（読み直したあと）`);
  expect.soft({ boxers: b2.boxers, ids: b2.bookIds, state: b2.bookState }, `${where}：読み直したあとの名鑑`).toEqual({ boxers: '1', ids: [id], state: { stored: true, unavailable: false, n: 1 } });

  // 「削除」の2回目 → 保存からも消える
  await tap(browser, `#app [data-boxer="${id}"] [data-action="delete"]`, `${where}：「削除」（1回目）`);
  expect.soft((await realIds(browser)).ids, `${where}：「削除」の1回目のあと（まだ消えない）`).toEqual([id]);
  const d = await tap(browser, `#app [data-boxer="${id}"] [data-action="delete"]`, `${where}：「削除」（2回目）`);
  expect.soft({ boxers: d.boxers, ids: d.bookIds, empty: d.empty }, `${where}：「削除」の2回目のあとの名鑑`).toEqual({ boxers: '0', ids: [], empty: true });
  expect.soft(await realIds(browser), `${where}：「削除」の2回目のあとの本物の ${KEY}`).toEqual({ ids: [], broken: 0, createdAt: [] });

  // 読み直しても消えている
  await reloadTitle(browser, where);
  const b3 = await openBook(browser, `${where}（削除して読み直したあと）`);
  expect.soft({ boxers: b3.boxers, ids: b3.bookIds, empty: b3.empty, noStorage: b3.noStorage }, `${where}：削除して読み直したあとの名鑑`).toEqual({ boxers: '0', ids: [], empty: true, noStorage: null });
  expect.soft([...(await look(browser)).problems, ...net]).toEqual([]);
});

// ---- 【動き】2：先輩 ----
test('storage seniors', { timeout: 180_000 }, async ({ app, browser }) => {
  const net = await guard(browser);
  await fixSeed(browser, SEED);
  const where = `シード ${SEED}`;
  const r = await playToResult(app, browser, SEED, where);
  expect.soft({ screen: r.screen, saveStatus: r.saveStatus }, `${where}：1つ目のゲームの結果カード`).toEqual({ screen: 'result', saveStatus: 'saved' });
  const id = r.boxerId;
  const toSeniors = (n) => n.screen === 'seniors';

  // 「もう一度遊ぶ」→ 次のゲームの先輩選択に出る
  const m = await tap(browser, '#app [data-primary][data-action="again"]', `${where}：「もう一度遊ぶ」`);
  expect.soft({ screen: m.screen, savedIds: m.savedIds }, `${where}：「もう一度遊ぶ」のあと（data.saved に保存した選手）`).toEqual({ screen: 'mode', savedIds: [id] });
  await browser.evaluate(() => globalThis.Dopa.ui.timing.setScale(100));
  const { now: s1 } = await walk(browser, m, `${where}（2つ目のゲーム）`, toSeniors);
  expect.soft({ screen: s1.screen, seniors: s1.seniorIds, savedIds: s1.savedIds }, `${where}：「もう一度遊ぶ」で始めたゲームの先輩選択`).toEqual({ screen: 'seniors', seniors: [id], savedIds: [id] });
  const choices = await browser.evaluate(() => globalThis.Dopa.ui.game.current().view.choices.map((c) => c.id));
  expect.soft(choices, `${where}：先輩選択の view.choices（エンジンが create の saved を受け取った）`).toEqual([id]);

  // 読み直して「はじめる」→ 先輩選択に出る
  await reloadTitle(browser, where);
  const m2 = await start(browser, SEED, `${where}（読み直したあと）`);
  const { now: s2 } = await walk(browser, m2, `${where}（読み直したあとのゲーム）`, toSeniors);
  expect.soft({ screen: s2.screen, seniors: s2.seniorIds }, `${where}：読み直して「はじめる」で始めたゲームの先輩選択`).toEqual({ screen: 'seniors', seniors: [id] });
  expect.soft([...(await look(browser)).problems, ...net]).toEqual([]);
});

// ---- 【動き】3：古い・壊れた保存データ ----
test('storage broken data', { timeout: 180_000 }, async ({ app, browser }) => {
  const net = await guard(browser);
  await openTitle(app, browser, '', '下ごしらえ');
  // 本物のエンジンで作った記録（名鑑の見本と同じ。手で書かない）。M2 までの形は T-307 の3つの項目を除いたもの
  const recs = await browser.evaluate(() => JSON.parse(JSON.stringify(globalThis.Dopa.ui.presets.seniorRecords(3))));
  const m2 = recs.map((r) => {
    const o = { ...r };
    delete o.rankHistory;
    delete o.fights;
    delete o.injuries;
    return o;
  });
  expect(recs.every((r) => Array.isArray(r.rankHistory) && Array.isArray(r.fights) && Array.isArray(r.injuries)), '見本の記録に T-307 の3つの項目がある（M2 の形と違う）').toBe(true);
  const ser = (records, format = 1) => JSON.stringify({ format, version: 'x', records });
  const CASES = [
    { name: '形の版が違う', text: ser(recs, 2), ids: [], bak: true },
    { name: 'JSON でない', text: '{"format":1,"records":[', ids: [], bak: true },
    { name: 'JSON だが形が違う', text: '"ドパ拳"', ids: [], bak: true },
    { name: '記録の一部が壊れている', text: JSON.stringify({ format: 1, version: 'x', records: [recs[0], { id: 'x', name: '' }, 7, recs[2]] }), ids: [recs[0].id, recs[2].id], bak: true },
    { name: 'M2 までの形の記録', text: ser(m2), ids: m2.map((r) => r.id), bak: false },
  ];
  for (const c of CASES) {
    await setReal(browser, { [KEY]: c.text, [BAK]: 'まえの控え' });
    await reloadTitle(browser, c.name);
    const b = await openBook(browser, c.name);
    const store = await realStorage(browser);
    expect.soft({
      ids: [...b.bookIds].sort(), stored: b.bookState && b.bookState.stored, noStorage: b.noStorage, empty: b.empty,
      key: store[KEY] === c.text, bak: store[BAK],
    }, `${c.name}：名鑑と本物の localStorage`).toEqual({
      ids: [...c.ids].sort(), stored: true, noStorage: null, empty: c.ids.length === 0,
      key: true, bak: c.bak ? c.text : 'まえの控え',
    });
    // 名鑑から戻って「はじめる」→ 先輩選択まで（読めた記録が先輩に出る。例外がない）
    await tap(browser, '#app [data-primary][data-action="title"]', `${c.name}：名鑑の「タイトルへ戻る」`);
    const m = await tap(browser, '#app [data-primary][data-action="start"]', `${c.name}：「はじめる」`);
    await browser.evaluate(() => globalThis.Dopa.ui.timing.setScale(100));
    const { now: s } = await walk(browser, m, c.name, (n) => n.screen === 'seniors');
    expect.soft([...s.seniorIds].sort(), `${c.name}：先輩選択に出る選手`).toEqual([...c.ids].sort());
    expect.soft(s.problems, `${c.name}：例外・console.error`).toEqual([]);
  }
  expect.soft([...(await look(browser)).problems, ...net]).toEqual([]);
});

// ---- 【動き】4：localStorage が使えない ----
// どれもページの読み込みの前（init script）で壊す。broken：読み書きで例外（Storage の getItem・setItem・removeItem が投げる）。
// denied：window.localStorage を取り出すだけで例外（SecurityError）。full：読めるが書き込みだけ容量の超過（QuotaExceededError）
const BROKEN_STORAGE = [
  { name: 'broken', readable: false },
  { name: 'denied', readable: false },
  { name: 'full', readable: true },
];
for (const v of BROKEN_STORAGE) {
  test(`storage unavailable ${v.name}`, { timeout: 180_000 }, async ({ app, browser }) => {
    const net = await guard(browser);
    await fixSeed(browser, SEED);
    await browser.addInitScript((kind) => {
      const fail = (n) => () => {
        throw new DOMException(`わざと使えない（${n}）`, kind === 'full' ? 'QuotaExceededError' : 'SecurityError');
      };
      if (kind === 'denied') {
        Object.defineProperty(window, 'localStorage', { configurable: true, get: fail('取り出し') });
      } else {
        Storage.prototype.setItem = fail('setItem');
        if (kind === 'broken') {
          Storage.prototype.getItem = fail('getItem');
          Storage.prototype.removeItem = fail('removeItem');
        }
      }
    }, v.name);
    const where = `localStorage が使えない（${v.name}）`;
    const t = await openTitle(app, browser, '', where);
    const L = await labels(browser);
    expect.soft(t.kind, `${where}：保存の先`).toBe('local');
    // 名鑑
    const b = await openBook(browser, where);
    expect.soft({ boxers: b.boxers, empty: b.empty, noStorage: b.noStorage, state: b.bookState }, `${where}：名鑑`).toEqual({
      boxers: '0', empty: true,
      noStorage: v.readable ? null : L.unavailable,
      state: v.readable ? { stored: true, unavailable: false, n: 0 } : { stored: false, unavailable: true, n: 0 },
    });
    await tap(browser, '#app [data-primary][data-action="title"]', `${where}：名鑑の「タイトルへ戻る」`);
    // タイトルから結果カードまで
    const m = await start(browser, SEED, where);
    const { now: r } = await walk(browser, m, where);
    expect.soft({ screen: r.screen, ending: r.ending, resultSaved: r.resultSaved, saveStatus: r.saveStatus, note: r.note }, `${where}：結果カード`).toEqual({
      screen: 'result', ending: SEED_END, resultSaved: 'yes', saveStatus: 'failed', note: { key: 'failed', text: L.failed, visible: true },
    });
    expect.soft(r.resultEnd, `${where}：結果カードの終わり方の行（緑の「この選手は名鑑に残る」がなく、赤い1行だけ。T-405）`).toEqual(END_NOT_SAVED);
    // 「もう一度遊ぶ」も例外なく mode へ
    const again = await tap(browser, '#app [data-primary][data-action="again"]', `${where}：「もう一度遊ぶ」`);
    expect.soft({ screen: again.screen, savedCount: again.savedCount }, `${where}：「もう一度遊ぶ」のあと`).toEqual({ screen: 'mode', savedCount: 0 });
    expect.soft([...(await look(browser)).problems, ...net], `${where}：例外・console.error・外部への通信`).toEqual([]);
  });
}

// ---- 【動き】5：?seed= ----
test('storage seed', { timeout: 180_000 }, async ({ app, browser }) => {
  const net = await guard(browser);
  // 本物の保存に1人いる状態にしておく（?seed= のゲームはこれを読まない）
  await openTitle(app, browser, '', '下ごしらえ');
  const L = await labels(browser);
  const rec = await browser.evaluate(() => JSON.parse(JSON.stringify(globalThis.Dopa.ui.presets.seniorRecords(1))));
  await setReal(browser, { [KEY]: await browser.evaluate((r) => globalThis.Dopa.save.serialize(r), rec), [BAK]: 'まえの控え' });
  const before = await realStorage(browser);
  const where = `?seed=${SEED}`;
  const t = await openTitle(app, browser, `?seed=${SEED}`, where);
  expect.soft(t.kind, `${where}：保存の先`).toBe('seed');
  const b = await openBook(browser, where);
  expect.soft({ boxers: b.boxers, empty: b.empty, noStorage: b.noStorage }, `${where}：名鑑（本物の保存を読まない）`).toEqual({ boxers: '0', empty: true, noStorage: null });
  await tap(browser, '#app [data-primary][data-action="title"]', `${where}：名鑑の「タイトルへ戻る」`);
  const m = await start(browser, SEED, where);
  expect.soft(m.savedCount, `${where}：data.saved（本物の保存を読まない）`).toBe(0);
  const { now: r, path } = await walk(browser, m, where);
  expect.soft(path.includes('seniors'), `${where}：先輩選択を通った`).toBe(true);
  expect.soft({ screen: r.screen, ending: r.ending, resultSaved: r.resultSaved, saveStatus: r.saveStatus, note: r.note }, `${where}：結果カード`).toEqual({
    screen: 'result', ending: SEED_END, resultSaved: 'yes', saveStatus: 'seed', note: { key: 'seed', text: L.seed, visible: true },
  });
  expect.soft(r.resultEnd, `${where}：結果カードの終わり方の行（緑の「この選手は名鑑に残る」がなく、赤い1行だけ。T-405）`).toEqual(END_NOT_SAVED);
  // 「タイトルへ」→ 名鑑も0人のまま（書いていない）
  await tap(browser, '#app [data-action="title"]:not([data-primary])', `${where}：結果カードの「タイトルへ」`);
  const b2 = await openBook(browser, `${where}（遊んだあと）`);
  expect.soft({ boxers: b2.boxers, empty: b2.empty }, `${where}：遊んだあとの名鑑`).toEqual({ boxers: '0', empty: true });
  expect.soft(await realStorage(browser), `${where}：本物の localStorage（変わらない）`).toEqual(before);
  expect.soft([...(await look(browser)).problems, ...net]).toEqual([]);
});

// ---- 【動き】6：二重に保存しない ----
// Dopa.ui.storage.add の呼び出しと、本物の dopaken.v1 への setItem を、ページの中で数える（はじめる前に包む）
const countSaves = (browser) => browser.evaluate((k) => {
  const D = globalThis.Dopa;
  const w = window;
  w.__dopaAdds = [];
  w.__dopaWrites = 0;
  const add = D.ui.storage.add;
  D.ui.storage.add = function (record) {
    const r = add.apply(this, arguments);
    w.__dopaAdds.push({ id: record && record.id, result: r });
    return r;
  };
  const set = Storage.prototype.setItem;
  Storage.prototype.setItem = function (key) {
    if (key === k) w.__dopaWrites += 1;
    return set.apply(this, arguments);
  };
  return true;
}, KEY);
const saves = (browser) => browser.evaluate(() => ({ adds: window.__dopaAdds, writes: window.__dopaWrites }));

test('storage once', { timeout: 240_000 }, async ({ app, browser }) => {
  const net = await guard(browser);
  // 1つ目：主ボタンだけで結果カード（honor を挟まない）
  await fixSeed(browser, SEED);
  let where = `シード ${SEED}（honor を挟まない）`;
  await openTitle(app, browser, '', where);
  await countSaves(browser);
  const m = await start(browser, SEED, where);
  const { now: r } = await walk(browser, m, where);
  expect.soft({ screen: r.screen, saveStatus: r.saveStatus }, `${where}：結果カード`).toEqual({ screen: 'result', saveStatus: 'saved' });
  const id = r.boxerId;
  expect.soft(await saves(browser), `${where}：結果カードに着いたあとの保存`).toEqual({ adds: [{ id, result: 'saved' }], writes: 1 });
  // 同じ結果カードを描き直す（進行の data のまま画面だけ描く）、待つ、幅を変える
  await browser.evaluate(() => globalThis.Dopa.ui.show('result', globalThis.Dopa.ui.game.current()));
  await pause(800);
  expect.soft(await saves(browser), `${where}：結果カードを描き直したあと`).toEqual({ adds: [{ id, result: 'saved' }], writes: 1 });
  // 「タイトルへ」→ 名鑑 → 戻る → 「はじめる」（保存は増えない）
  await tap(browser, '#app [data-action="title"]:not([data-primary])', `${where}：「タイトルへ」`);
  await openBook(browser, where);
  await tap(browser, '#app [data-primary][data-action="title"]', `${where}：名鑑の「タイトルへ戻る」`);
  expect.soft({ ...(await saves(browser)), ids: (await realIds(browser)).ids }, `${where}：タイトル・名鑑を挟んだあと`).toEqual({ adds: [{ id, result: 'saved' }], writes: 1, ids: [id] });
  // 同じ id をもう一度 add しても書かない（'saved' を返す）
  const again = await browser.evaluate((k) => {
    const p = globalThis.Dopa.save.parse(localStorage.getItem(k));
    return globalThis.Dopa.ui.storage.add(p.records[0]);
  }, KEY);
  expect.soft({ again, ...(await saves(browser)), ids: (await realIds(browser)).ids }, `${where}：同じ記録をもう一度 add したあと`).toEqual({
    again: 'saved', adds: [{ id, result: 'saved' }, { id, result: 'saved' }], writes: 1, ids: [id],
  });
  expect.soft([...(await look(browser)).problems, ...net]).toEqual([]);
});

test('storage once honor', { timeout: 240_000 }, async ({ app, browser }) => {
  const net = await guard(browser);
  await fixSeed(browser, RETIRE_SEED);
  const where = `シード ${RETIRE_SEED}（勇退 → honor → 結果カード）`;
  await openTitle(app, browser, '', where);
  await countSaves(browser);
  const m = await start(browser, RETIRE_SEED, where);
  const { now: tc } = await walk(browser, m, where, (n) => n.screen === 'titlechoice' && n.retireChoice);
  expect(tc.screen, `${where}：「勇退する」が出る titlechoice に着く`).toBe('titlechoice');
  expect.soft(await saves(browser), `${where}：titlechoice（まだ保存しない）`).toEqual({ adds: [], writes: 0 });
  await tap(browser, '#app button[data-choice="retire"]', `${where}：「勇退する」（1回目）`);
  const h = await tap(browser, '#app button[data-choice="retire"]', `${where}：「勇退する」（2回目）`);
  expect.soft({ screen: h.screen, phase: h.phase, ending: h.ending, saveStatus: h.saveStatus }, `${where}：勇退の画面`).toEqual({ screen: 'honor', phase: 'result', ending: 'honorable', saveStatus: 'saved' });
  const id = h.boxerId;
  expect.soft(await saves(browser), `${where}：honor に着いたあと（局面 result に着いた操作のあとで1回）`).toEqual({ adds: [{ id, result: 'saved' }], writes: 1 });
  // honor の「次へ」を続けて2回 click しても、保存は増えない
  await browser.evaluate(() => {
    const b = document.querySelector('#app [data-primary][data-action="next"]');
    b.click();
    b.click();
  });
  await pause(500);
  const r = await look(browser);
  expect.soft({ screen: r.screen, saveStatus: r.saveStatus, note: r.note, resultSaved: r.resultSaved }, `${where}：honor の「次へ」のあとの結果カード`).toEqual({ screen: 'result', saveStatus: 'saved', note: null, resultSaved: 'yes' });
  expect.soft(r.resultEnd, `${where}：結果カードの終わり方の行（緑の「この選手は名鑑に残る」がある。T-405）`).toEqual(END_SAVED);
  expect.soft({ ...(await saves(browser)), ids: (await realIds(browser)).ids }, `${where}：結果カードに着いたあと`).toEqual({ adds: [{ id, result: 'saved' }], writes: 1, ids: [id] });
  expect.soft([...(await look(browser)).problems, ...net]).toEqual([]);
});

// 名鑑に残らない引退（ドクターストップ）は保存しない。結果カードに保存の1行も出ない
test('storage once doctor stop', { timeout: 180_000 }, async ({ app, browser }) => {
  const net = await guard(browser);
  await fixSeed(browser, STOP_SEED);
  const where = `シード ${STOP_SEED}（ドクターストップ）`;
  await openTitle(app, browser, '', where);
  await countSaves(browser);
  const m = await start(browser, STOP_SEED, where);
  const { now: r } = await walk(browser, m, where);
  expect.soft({ screen: r.screen, ending: r.ending, resultSaved: r.resultSaved, saveStatus: r.saveStatus, note: r.note }, `${where}：結果カード`).toEqual({
    screen: 'result', ending: 'doctorStop', resultSaved: 'no', saveStatus: null, note: null,
  });
  expect.soft(r.resultEnd, `${where}：結果カードの終わり方の行（「この選手は名鑑に残らない」のまま。T-405）`).toEqual(END_LOST);
  // 名鑑（dopaken.v1）には書かない。ゲームを始めたとき（chooseGym のあと）の前回の設定 dopaken.v1.last だけがある（T-309）
  expect.soft({ ...(await saves(browser)), keys: Object.keys(await realStorage(browser)) }, `${where}：保存しない`).toEqual({ adds: [], writes: 0, keys: [LAST] });
  expect.soft([...(await look(browser)).problems, ...net]).toEqual([]);
});

// ---- D-089：?screen=・?preset=・?selftest のページは本物の localStorage を読みも書きもしない ----
const MEMORY_PAGES = [
  { q: '?screen=title', title: true },
  { q: '?screen=title&preset=returning', title: true },
  { q: '?preset=some', title: true },
  { q: '?selftest', title: true, selftest: true },
  { q: '?seed=abc', title: true },
  { q: '?seed=1.5', title: true },
  { q: '?screen=book', title: false },
  { q: '?screen=book&preset=some&selftest', title: false, selftest: true },
  { q: '?screen=result&selftest', title: false, selftest: true },
  { q: '?screen=honor&selftest', title: false, selftest: true },
];
test('storage d089 pages', { timeout: 240_000 }, async ({ app, browser }) => {
  const net = await guard(browser);
  await fixSeed(browser, SEED);
  await openTitle(app, browser, '', '下ごしらえ');
  const rec = await browser.evaluate(() => JSON.parse(JSON.stringify(globalThis.Dopa.ui.presets.seniorRecords(1))));
  const real = { [KEY]: await browser.evaluate((r) => globalThis.Dopa.save.serialize(r), rec), [BAK]: 'まえの控え', 'dopaken.v1.last': '{}' };
  await setReal(browser, real);
  for (const p of MEMORY_PAGES) {
    await app.open(`${PAGE}${p.q}`);
    if (p.selftest) {
      const st = await readSelftest(browser);
      expect.soft(st.failed, `${p.q}：自己テスト`).toEqual([]);
    } else await waitReady(browser);
    const n = await look(browser);
    const load = await browser.evaluate(() => globalThis.Dopa.ui.storage.load());
    expect.soft({ kind: n.kind, records: load.records.length, ok: load.ok }, `${p.q}：保存の先（メモリ。本物を読まない）`).toEqual({ kind: 'memory', records: 0, ok: true });
    if (p.title && n.screen === 'title') {
      const b = await openBook(browser, p.q);
      expect.soft({ boxers: b.boxers, empty: b.empty, noStorage: b.noStorage }, `${p.q}：タイトルの「選手名鑑」（本物を読まない）`).toEqual({ boxers: '0', empty: true, noStorage: null });
    }
    expect.soft(await realStorage(browser), `${p.q}：本物の localStorage（変わらない）`).toEqual(real);
  }
  // ?name= だけ（知らない引数だけ）なら本物
  await app.open(`${PAGE}?name=long`);
  await waitReady(browser);
  expect.soft((await look(browser)).kind, '?name=long：保存の先（本物）').toBe('local');

  // メモリの中の流れ：?screen=title で引退まで遊ぶ → 保存（メモリ）→ 名鑑・先輩選択に出る。本物は変わらない。読み直すと消える
  const where = `?screen=title（シード ${SEED}）`;
  await openTitle(app, browser, '?screen=title', where);
  const m = await start(browser, SEED, where);
  const { now: r } = await walk(browser, m, where);
  expect.soft({ screen: r.screen, saveStatus: r.saveStatus, note: r.note, kind: r.kind }, `${where}：結果カード（メモリに保存できた）`).toEqual({ screen: 'result', saveStatus: 'saved', note: null, kind: 'memory' });
  expect.soft(r.resultEnd, `${where}：結果カードの終わり方の行（緑の「この選手は名鑑に残る」がある。T-405）`).toEqual(END_SAVED);
  const id = r.boxerId;
  await tap(browser, '#app [data-action="title"]:not([data-primary])', `${where}：「タイトルへ」`);
  const b = await openBook(browser, where);
  expect.soft({ ids: b.bookIds, state: b.bookState }, `${where}：名鑑（メモリの1人）`).toEqual({ ids: [id], state: { stored: true, unavailable: false, n: 1 } });
  await tap(browser, '#app [data-primary][data-action="title"]', `${where}：名鑑の「タイトルへ戻る」`);
  const m2 = await start(browser, SEED, `${where}（2つ目）`);
  const { now: s } = await walk(browser, m2, `${where}（2つ目）`, (x) => x.screen === 'seniors');
  expect.soft(s.seniorIds, `${where}：次のゲームの先輩選択（メモリの1人）`).toEqual([id]);
  expect.soft(await realStorage(browser), `${where}：本物の localStorage（変わらない）`).toEqual(real);
  await reloadTitle(browser, where);
  const b2 = await openBook(browser, `${where}（読み直したあと）`);
  expect.soft({ boxers: b2.boxers, empty: b2.empty }, `${where}：読み直したあとの名鑑（メモリは消える）`).toEqual({ boxers: '0', empty: true });
  // 何も付けない URL に戻ると、本物の1人が出る
  await openTitle(app, browser, '', '何も付けない URL');
  const b3 = await openBook(browser, '何も付けない URL');
  expect.soft({ ids: b3.bookIds, state: b3.bookState }, '何も付けない URL：名鑑（本物の1人）').toEqual({ ids: [rec[0].id], state: { stored: true, unavailable: false, n: 1 } });
  expect.soft([...(await look(browser)).problems, ...net]).toEqual([]);
});
