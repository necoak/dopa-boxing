// 名鑑の削除の失敗の【動き】（T-415 の完了条件4 (1)(2)。PO の決定 D-100 (5)・D-126。持ち主：e2e）
// 基準画像は撮らない（見た目は screens.e2e.mjs の book:delete-failed）。
//
// - book delete failed：本物の保存（何も付けない URL。?selftest なし）に、本物のエンジンで作った記録（名鑑の見本と同じ seniorRecords）を
//   入れて開く → タイトル →「選手名鑑」→ 本物の localStorage の setItem を失敗させる（Storage.prototype.setItem が投げる。T-304 の
//   storage unavailable full と同じ壊し方を、ページを開いたあとにかける）→「削除」を2回 → カードは画面から消え、通算の記録の下・
//   並べ替えの上に1行 data-delete-failed（config.storage.deleteFailedLabel）。保存（dopaken.v1）はそのまま。
//   D-126：その1行は、並べ替え・構え（「削除」の1回目）・次の削除（setItem を戻して成功した削除）でも消えない。
//   名鑑を開き直す（「タイトルへ戻る」→「選手名鑑」）と1行は消え、消せなかった選手が戻る（成功した削除の選手は戻らない）
// - book delete ok：setItem を失敗させない削除（名鑑を開き直した直後の、失敗の前歴のない名鑑）では1行が出ない。保存からも消える
// - book delete failed empty：1人だけの名鑑で、失敗する削除で0人になる → 1行は0人の文（data-empty）の上（dev-ui の決めた置き場所）
//
// どの名鑑でも、Dopa.ui.book.current().deleteFailed（真偽値。完了条件2）と画面の1行が合っていることを見る。
// 対照：setItem を失敗させたことが効いていること（失敗させているあいだ、ページの localStorage.setItem が投げる）を毎回確かめる
import { test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { PAGE, guard, waitReady } from './support.mjs';

const KEY = 'dopaken.v1';
const N = 5;
const WAIT_MS = 5_000;
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

// 名鑑の画面の目印と状態
const look = (browser) => browser.evaluate(() => {
  const app = document.getElementById('app');
  const D = globalThis.Dopa;
  const b = D.ui.book && D.ui.book.current && D.ui.book.current();
  const lines = Array.from(app.querySelectorAll('[data-delete-failed]'));
  const rect = (n) => (n ? n.getBoundingClientRect() : null);
  const line = rect(lines[0]);
  const sum = rect(app.querySelector('[data-summary]'));
  const sortHead = rect(app.querySelector('.bk-sort-head'));
  const empty = rect(app.querySelector('[data-empty]'));
  return {
    screen: app.getAttribute('data-screen'),
    html: app.outerHTML,
    ids: Array.from(app.querySelectorAll('[data-boxer]')).map((n) => n.getAttribute('data-boxer')),
    state: b && app.getAttribute('data-screen') === 'book' ? { stored: b.stored, deleteFailed: b.deleteFailed, sort: b.sort, armed: b.armed, n: b.records.length } : null,
    lines: lines.map((n) => n.textContent.trim()),
    // 1行の置き場所：通算の記録の下・並べ替えの上（選手がいるとき）、0人の文の上（0人のとき）
    place: line
      ? {
          belowSummary: sum ? sum.bottom <= line.top + 1 : null,
          aboveSorts: sortHead ? line.bottom <= sortHead.top + 1 : null,
          aboveEmpty: empty ? line.bottom <= empty.top + 1 : null,
          visible: line.width > 0 && line.height > 0 && getComputedStyle(lines[0]).visibility !== 'hidden',
        }
      : null,
    label: D.config.storage.deleteFailedLabel,
    problems: window.__dopaProblems || ['記録がない（guard を呼んでいない）'],
  };
});

// 本物の dopaken.v1 を Dopa.save.parse で読んだ記録の id
const realIds = (browser) => browser.evaluate((k) => globalThis.Dopa.save.parse(localStorage.getItem(k)).records.map((r) => r.id), KEY);

// 本物の localStorage の setItem を失敗させる（on）・戻す（off）。返すのは、ページの localStorage.setItem が投げるか（対照）
const breakSetItem = (browser, on) => browser.evaluate((broken) => {
  const w = window;
  if (!w.__dopaSetItem) w.__dopaSetItem = Storage.prototype.setItem;
  Storage.prototype.setItem = broken
    ? function () {
        throw new DOMException('わざと書けない（setItem）', 'QuotaExceededError');
      }
    : w.__dopaSetItem;
  try {
    localStorage.setItem('dopaken.e2e.probe', '1');
    localStorage.removeItem('dopaken.e2e.probe');
    return false;
  } catch (e) {
    return true;
  }
}, on);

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

// 本物の保存に、本物のエンジンで作った記録 n 人を入れてから、何も付けない URL で開き直してタイトル →「選手名鑑」
async function openStoredBook(app, browser, n) {
  await app.open(PAGE);
  await waitReady(browser);
  const recs = await browser.evaluate((count) => {
    const D = globalThis.Dopa;
    const records = JSON.parse(JSON.stringify(D.ui.presets.seniorRecords(count)));
    localStorage.clear();
    localStorage.setItem('dopaken.v1', D.save.serialize(records));
    return { ids: records.map((r) => r.id), kind: D.ui.storage.kind() };
  }, n);
  expect(recs.kind, '何も付けない URL の保存の先（本物）').toBe('local');
  await browser.reload();
  await waitReady(browser);
  const t = await look(browser);
  expect(t.screen, '開き直した直後').toBe('title');
  const b = await openBook(browser, '保存を入れて開き直したあと');
  return { ids: recs.ids, book: b };
}

async function openBook(browser, where) {
  const now = await tap(browser, '#app [data-action="book"]', `${where}：タイトルの「選手名鑑」`);
  expect(now.screen, `${where}：「選手名鑑」のあと`).toBe('book');
  return now;
}

// 「削除」を2回（1回目で構え、2回目で消す）
async function del(browser, id, where) {
  const sel = `#app [data-boxer="${id}"] [data-action="delete"]`;
  const armed = await tap(browser, sel, `${where}：「削除」の1回目`);
  expect.soft(armed.state && armed.state.armed, `${where}：「削除」の1回目のあと（構えた）`).toBe(id);
  expect.soft(armed.ids.includes(id), `${where}：「削除」の1回目のあと（まだ消えない）`).toBe(true);
  const done = await tap(browser, sel, `${where}：「削除」の2回目`);
  return { armed, done };
}

const FAILED_PLACE = { belowSummary: true, aboveSorts: true, aboveEmpty: null, visible: true };

test('book delete failed', { timeout: 180_000 }, async ({ app, browser }) => {
  const net = await guard(browser);
  const { ids, book: b0 } = await openStoredBook(app, browser, N);
  const all = [...b0.ids];
  expect.soft({ n: b0.ids.length, ids: [...b0.ids].sort(), state: b0.state && { stored: b0.state.stored, deleteFailed: b0.state.deleteFailed }, lines: b0.lines }, '開いた名鑑（本物の保存の5人。1行なし）').toEqual({
    n: N, ids: [...ids].sort(), state: { stored: true, deleteFailed: false }, lines: [],
  });
  const label = b0.label;
  expect(typeof label === 'string' && label.length > 0, 'config.storage.deleteFailedLabel がある').toBe(true);

  // (1) setItem を失敗させて、既定の並びの先頭の選手を削除
  expect(await breakSetItem(browser, true), '対照：setItem を失敗させると、ページの localStorage.setItem が投げる').toBe(true);
  const a = all[0];
  const { done: f } = await del(browser, a, `失敗する削除（${a}）`);
  expect.soft({ ids: f.ids, deleteFailed: f.state && f.state.deleteFailed, lines: f.lines, place: f.place }, '失敗する削除のあと：カードは消え、1行が出る').toEqual({
    ids: all.filter((x) => x !== a), deleteFailed: true, lines: [label], place: FAILED_PLACE,
  });
  expect.soft([...(await realIds(browser))].sort(), '失敗する削除のあとの本物の保存（消えていない）').toEqual([...ids].sort());

  // 並べ替え（いまと違うキーを全部順に）でも1行は残る（D-126）
  const sorts = await browser.evaluate(() => Array.from(document.querySelectorAll('#app [data-action="sort"]')).map((n) => n.getAttribute('data-sort')));
  expect(sorts.length >= 2, '並べ替えのボタンが2つ以上').toBe(true);
  let cur = f.state.sort;
  for (const key of [...sorts.filter((k) => k !== cur), cur]) {
    const s = await tap(browser, `#app [data-action="sort"][data-sort="${key}"]`, `並べ替え「${key}」`);
    expect.soft({ sort: s.state && s.state.sort, ids: [...s.ids].sort(), deleteFailed: s.state && s.state.deleteFailed, lines: s.lines, place: s.place }, `並べ替え「${key}」のあと：1行が残る`).toEqual({
      sort: key, ids: all.filter((x) => x !== a).sort(), deleteFailed: true, lines: [label], place: FAILED_PLACE,
    });
    cur = key;
  }

  // setItem を戻して、次の削除（成功する）。構え（1回目）でも、成功した削除のあとでも1行は残る（D-126）
  expect(await breakSetItem(browser, false), '対照：setItem を戻すと、ページの localStorage.setItem が投げない').toBe(false);
  const rest = (await look(browser)).ids;
  const c = rest[rest.length - 1];
  const { armed: ok1, done: ok2 } = await del(browser, c, `成功する削除（${c}）`);
  expect.soft({ deleteFailed: ok1.state && ok1.state.deleteFailed, lines: ok1.lines }, '成功する削除の構え（1回目）のあと：1行が残る').toEqual({ deleteFailed: true, lines: [label] });
  expect.soft({ ids: [...ok2.ids].sort(), deleteFailed: ok2.state && ok2.state.deleteFailed, lines: ok2.lines, place: ok2.place }, '成功する削除のあと：カードは消え、1行が残る').toEqual({
    ids: all.filter((x) => x !== a && x !== c).sort(), deleteFailed: true, lines: [label], place: FAILED_PLACE,
  });
  expect.soft([...(await realIds(browser))].sort(), '成功する削除のあとの本物の保存（消せなかった選手は残り、消せた選手だけ消える）').toEqual(ids.filter((x) => x !== c).sort());

  // 名鑑を開き直すと1行は消え、消せなかった選手が戻る
  const t = await tap(browser, '#app [data-primary][data-action="title"]', '名鑑の「タイトルへ戻る」');
  expect.soft(t.screen, '「タイトルへ戻る」のあと').toBe('title');
  const r = await openBook(browser, '開き直した名鑑');
  expect.soft({ ids: [...r.ids].sort(), deleteFailed: r.state && r.state.deleteFailed, lines: r.lines, place: r.place }, '開き直した名鑑：1行がなく、消せなかった選手が戻る').toEqual({
    ids: ids.filter((x) => x !== c).sort(), deleteFailed: false, lines: [], place: null,
  });
  expect.soft(r.ids.includes(a), `開き直した名鑑に、消せなかった選手（${a}）がいる`).toBe(true);
  expect.soft([...(await look(browser)).problems, ...net], '例外・console.error・外部への通信').toEqual([]);
});

// (2) 失敗しない削除では1行が出ない
test('book delete ok', { timeout: 180_000 }, async ({ app, browser }) => {
  const net = await guard(browser);
  const { ids, book: b0 } = await openStoredBook(app, browser, N);
  expect(await breakSetItem(browser, false), '対照：setItem はそのまま（投げない）').toBe(false);
  for (const [i, id] of [b0.ids[0], b0.ids[b0.ids.length - 1]].entries()) {
    const { armed, done } = await del(browser, id, `成功する削除 ${i + 1}（${id}）`);
    expect.soft({ deleteFailed: armed.state && armed.state.deleteFailed, lines: armed.lines }, `成功する削除 ${i + 1} の構えのあと：1行なし`).toEqual({ deleteFailed: false, lines: [] });
    expect.soft({ gone: !done.ids.includes(id), deleteFailed: done.state && done.state.deleteFailed, lines: done.lines }, `成功する削除 ${i + 1} のあと：カードは消え、1行なし`).toEqual({ gone: true, deleteFailed: false, lines: [] });
  }
  expect.soft([...(await realIds(browser))].sort(), '成功する削除のあとの本物の保存（2人とも消える）').toEqual(ids.filter((x) => x !== b0.ids[0] && x !== b0.ids[b0.ids.length - 1]).sort());
  expect.soft([...(await look(browser)).problems, ...net], '例外・console.error・外部への通信').toEqual([]);
});

// 失敗する削除で0人になったとき：1行は0人の文の上
test('book delete failed empty', { timeout: 180_000 }, async ({ app, browser }) => {
  const net = await guard(browser);
  const { ids } = await openStoredBook(app, browser, 1);
  expect(await breakSetItem(browser, true), '対照：setItem を失敗させると、ページの localStorage.setItem が投げる').toBe(true);
  const { done } = await del(browser, ids[0], `失敗する削除（${ids[0]}・1人だけ）`);
  expect.soft({ ids: done.ids, deleteFailed: done.state && done.state.deleteFailed, lines: done.lines, place: done.place }, '0人になった名鑑：1行が0人の文の上').toEqual({
    ids: [], deleteFailed: true, lines: [done.label], place: { belowSummary: null, aboveSorts: null, aboveEmpty: true, visible: true },
  });
  expect.soft(await realIds(browser), '本物の保存（消えていない）').toEqual(ids);
  await breakSetItem(browser, false);
  await tap(browser, '#app [data-primary][data-action="title"]', '名鑑の「タイトルへ戻る」');
  const r = await openBook(browser, '開き直した名鑑');
  expect.soft({ ids: r.ids, deleteFailed: r.state && r.state.deleteFailed, lines: r.lines }, '開き直した名鑑：1行がなく、選手が戻る').toEqual({ ids, deleteFailed: false, lines: [] });
  expect.soft([...(await look(browser)).problems, ...net], '例外・console.error・外部への通信').toEqual([]);
});
