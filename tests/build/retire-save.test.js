'use strict';
// 引退の保存と「保存がいっぱい」（T-306。docs/backlog.md M3 の T-306 の完了条件1〜6・8、docs/api.md 8節「M3 で足したもの」の
// 「いつ書くか」、D-098）。ブラウザを使わずに、進行（src/ui/game.js の storeResult・leaveResult・decideSavefull・skipSavefull・goTo）と
// 読み書き（src/ui/store.js）を、偽の localStorage で動かして確かめる。
// 引退した選手は見本 result（src/ui/presets.js。シード1・町ジムで勇退。保存する引退）を本物のエンジンで作る。
// 画面の移り変わり（ui.show）は、移った先の名前を残すだけの差し替えにする（DOM は使わない）。

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { engineFiles, ROOT } = require('../helpers/engine.js');

const UI = path.join(ROOT, 'src', 'ui');

// 偽の localStorage（tests/build/store.test.js と同じ形）。throwSet に key か '*' を入れると setItem が例外を投げる
class FakeStorage {
  constructor(init) {
    this.data = new Map(Object.entries(init || {}));
    this.throwSet = new Set();
    this.calls = [];
  }
  getItem(k) {
    this.calls.push(['get', k]);
    return this.data.has(k) ? this.data.get(k) : null;
  }
  setItem(k, v) {
    this.calls.push(['set', k]);
    if (this.throwSet.has(k) || this.throwSet.has('*')) {
      const e = new Error('QuotaExceededError');
      e.name = 'QuotaExceededError';
      throw e;
    }
    this.data.set(k, String(v));
  }
  removeItem(k) {
    this.calls.push(['remove', k]);
    this.data.delete(k);
  }
  snapshot() {
    return JSON.stringify(Array.from(this.data.entries()).sort());
  }
  sets() {
    return this.calls.filter((c) => c[0] === 'set').length;
  }
}

// エンジン・store.js・game.js・presets.js を読んだ新しい世界（ページを開くたびの1回分）
function world(storage, search) {
  const sandbox = { console };
  sandbox.globalThis = sandbox;
  const context = vm.createContext(sandbox);
  const files = [...engineFiles(), ...['store.js', 'game.js', 'presets.js'].map((n) => path.join(UI, n))];
  for (const file of files) vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: path.relative(ROOT, file) });
  const Dopa = sandbox.Dopa;
  const ui = Dopa.ui;
  const shown = [];
  const placed = [];
  ui.show = (name) => shown.push(name);
  ui.hasScreen = () => true;
  ui.storeNotice.place = (kind) => placed.push({ kind, screen: shown[shown.length - 1] });
  ui.store = ui.createStore({ storage, search: search || '' });
  // 起動の読み込み（src/ui/app.js と同じ）
  const loaded = ui.store.load();
  if (loaded.status !== 'off') ui.game.saved = loaded.records;
  return { Dopa, ui, game: ui.game, shown, placed, loaded };
}

// 結果カードに着いた state を進行に入れる（勇退の画面を見せ終えたあと）
function arrive(w) {
  const P = w.ui.presets;
  const out = P.run(P.find('result', null));
  w.game.state = out.state;
  w.game.events = out.events;
  w.game.honorSeen = out.state;
  return w.game.view().result;
}

// 保存した選手の見本（本物のエンジンで作ったもの）を n 人、新しく引退する選手と id が重ならないように作り、本体の文字にする
let cache = null;
function savedText(n) {
  if (!cache) {
    const w = world(new FakeStorage());
    arrive(w);
    const freshId = w.game.retireRecord().id;
    const list = w.ui.presets.savedBoxers(210).filter((r) => r.id !== freshId);
    cache = { Dopa: w.Dopa, list, freshId };
  }
  assert.ok(cache.list.length >= n, '見本の選手が足りない');
  return cache.Dopa.save.serialize(cache.list.slice(0, n));
}

function keys(w) {
  return w.Dopa.config.storage;
}

function idsIn(w, text) {
  return Array.from(w.Dopa.save.parse(text).records, (r) => r.id);
}

test('1：上限でないとき、結果カードに初めて着いたときに名鑑へ足して本体と控えに書く。2回目は書かない', () => {
  for (const n of [0, 199]) {
    const init = n ? (() => { const t = savedText(n); return { k: t }; })() : {};
    const s0 = new FakeStorage();
    const w = world(s0);
    const K = keys(w);
    if (n) {
      s0.data.set(K.key, init.k);
      s0.data.set(K.backupKey, init.k);
    }
    const w2 = world(s0);
    assert.equal(w2.game.saved.length, n);
    const r = arrive(w2);
    assert.equal(r.saved, true, '見本 result は保存する引退');
    const before = s0.sets();
    const out = w2.game.storeResult();
    assert.equal(out.outcome, 'saved');
    assert.equal(s0.sets() - before, 2, '本体と控えに1回ずつ');
    assert.equal(w2.game.saved.length, n + 1);
    const added = w2.game.saved[n];
    assert.equal(added.name, r.name);
    assert.match(added.createdAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    assert.equal(s0.data.get(K.key), s0.data.get(K.backupKey));
    assert.ok(w2.ui.store.stats.writeMs < 500, '書き込みが ' + w2.ui.store.stats.writeMs + 'ms');
    // 同じ state でもう一度描いても書かない（同じ選手を2回足さない）
    const again = w2.game.storeResult();
    assert.equal(again, out);
    assert.equal(s0.sets() - before, 2);
    assert.equal(w2.game.saved.length, n + 1);
    // 開き直すと1人増えている
    const w3 = world(s0);
    assert.equal(w3.game.saved.length, n + 1);
    assert.equal(w3.game.saved[n].id, added.id);
    // 上限でないので、ボタンは行き先へそのまま進む（savefull を出さない）
    w2.game.leaveResult('title');
    assert.deepEqual(w2.shown.slice(-1), ['title']);
  }
});

test('1：同じ id の選手がもう名鑑にいれば足さず、書かない', () => {
  const s = new FakeStorage();
  const w = world(s);
  arrive(w);
  const rec = w.game.retireRecord();
  const text = w.Dopa.save.serialize([rec]);
  s.data.set(keys(w).key, text);
  const w2 = world(s);
  arrive(w2);
  const before = s.sets();
  const out = w2.game.storeResult();
  assert.equal(out.outcome, 'none');
  assert.equal(s.sets(), before);
  assert.equal(w2.game.saved.length, 1);
});

test('2：上限のときは結果カードで書かず、2つのボタンのどちらからも savefull へ（行き先を持って）', () => {
  for (const dest of ['mode', 'title']) {
    const s = new FakeStorage();
    const w0 = world(s);
    const t = savedText(200);
    s.data.set(keys(w0).key, t);
    s.data.set(keys(w0).backupKey, t);
    const w = world(s);
    assert.equal(w.game.saved.length, 200);
    arrive(w);
    const snap = s.snapshot();
    const before = s.sets();
    assert.equal(w.game.storeResult().outcome, 'full');
    w.game.leaveResult(dest);
    assert.equal(s.sets(), before, '上限のときは結果カードでも savefull に入るときも書かない');
    assert.equal(s.snapshot(), snap);
    assert.deepEqual(w.shown.slice(-1), ['savefull']);
    const sf = w.game.savefull;
    assert.equal(sf.view, 'entry');
    assert.equal(sf.armed, null);
    assert.equal(sf.skip, false);
    assert.equal(sf.dest, dest);
    assert.equal(sf.record.id, cache.freshId);
    assert.equal(typeof sf.record.createdAt, 'string');
    assert.equal(sf.record.createdAt.length, 24);
  }
});

function fullWorld() {
  const s = new FakeStorage();
  const w0 = world(s);
  const t = savedText(200);
  s.data.set(keys(w0).key, t);
  s.data.set(keys(w0).backupKey, t);
  const w = world(s);
  arrive(w);
  return { s, w };
}

test('3：入れ替えを決めると replace の名鑑を書き、game.saved を替え、押した行き先へ進む。開き直しても同じ', () => {
  for (const dest of ['mode', 'title']) {
    const { s, w } = fullWorld();
    w.game.leaveResult(dest);
    const removeId = w.game.saved[17].id;
    const out = w.game.decideSavefull(removeId);
    assert.equal(out.ok, true);
    assert.equal(out.write, 'ok');
    assert.deepEqual(w.shown.slice(-1), [dest], '行き先へ進む');
    if (dest === 'mode') assert.equal(w.game.state.phase, 'mode', 'もう一度遊ぶ：新しい state');
    else assert.equal(w.game.state, null, 'タイトルへ：state を捨てる');
    assert.equal(w.placed.length, 0, '書けたときは知らせを出さない');
    const K = keys(w);
    const ids = idsIn(w, s.data.get(K.key));
    assert.equal(ids.length, 200);
    assert.ok(ids.indexOf(removeId) < 0, '選んだ1人が消えている');
    assert.equal(ids[199], cache.freshId, '新しい選手が末尾に入っている');
    assert.equal(s.data.get(K.backupKey), s.data.get(K.key));
    assert.deepEqual(Array.from(w.game.saved, (r) => r.id), ids);
    assert.ok(w.ui.store.stats.writeMs < 500, '入れ替えの書き込みが ' + w.ui.store.stats.writeMs + 'ms');
    const w2 = world(s);
    assert.deepEqual(Array.from(w2.game.saved, (r) => r.id), ids);
  }
});

test('4：「保存しないで終える」は何も書かずに行き先へ進む', () => {
  for (const dest of ['mode', 'title']) {
    const { s, w } = fullWorld();
    const snap = s.snapshot();
    const sets = s.sets();
    const savedBefore = w.game.saved;
    w.game.leaveResult(dest);
    w.game.savefull = Object.assign({}, w.game.savefull, { skip: true });
    w.game.skipSavefull();
    assert.deepEqual(w.shown.slice(-1), [dest]);
    assert.equal(s.sets(), sets);
    assert.equal(s.snapshot(), snap, 'localStorage が1文字も変わらない');
    assert.equal(w.game.saved, savedBefore);
  }
});

test('5：決める前に閉じる（入口・一覧・確かめの見た目まで）と、開き直しても前の名鑑のまま', () => {
  const { s, w } = fullWorld();
  const snap = s.snapshot();
  w.game.leaveResult('mode');
  w.game.savefull = Object.assign({}, w.game.savefull, { view: 'list' });
  w.game.savefull = Object.assign({}, w.game.savefull, { armed: w.game.saved[0].id });
  // ここでページを閉じる → 開き直す
  assert.equal(s.snapshot(), snap);
  const w2 = world(s);
  assert.equal(w2.game.saved.length, 200);
  assert.ok(!w2.game.saved.some((r) => r.id === cache.freshId));
});

test('6：結果カードで書けなかったら、game.saved・本体・控えは前のまま。そのまま次の周回を遊べる', () => {
  const s = new FakeStorage();
  const w0 = world(s);
  const t = savedText(3);
  s.data.set(keys(w0).key, t);
  s.data.set(keys(w0).backupKey, t);
  const w = world(s);
  arrive(w);
  s.throwSet.add('*');
  const snap = s.snapshot();
  const savedBefore = w.game.saved;
  const out = w.game.storeResult();
  assert.equal(out.outcome, 'failed');
  assert.equal(w.game.saved, savedBefore);
  assert.equal(s.snapshot(), snap);
  assert.equal(w.game.storeResult().outcome, 'failed', '描き直しても同じ答え（もう一度は書かない）');
  w.game.leaveResult('mode');
  assert.deepEqual(w.shown.slice(-1), ['mode']);
  assert.equal(w.game.state.phase, 'mode');
  assert.equal(w.game.saved.length, 3);
  assert.equal(w.game.stored, null, '新しい state で捨てる');
});

test('6：入れ替えで書けなかったら、前の名鑑と控えのまま行き先へ進み、行き先に知らせ（failed）', () => {
  for (const dest of ['mode', 'title']) {
    const { s, w } = fullWorld();
    w.game.leaveResult(dest);
    s.throwSet.add(keys(w).key);
    const snap = s.snapshot();
    const savedBefore = w.game.saved;
    const out = w.game.decideSavefull(w.game.saved[0].id);
    assert.equal(out.ok, true);
    assert.equal(out.write, 'failed');
    assert.equal(s.snapshot(), snap, '本体で例外なら控えも書かない');
    assert.equal(w.game.saved, savedBefore);
    assert.deepEqual(w.shown.slice(-1), [dest]);
    assert.deepEqual(w.placed, [{ kind: 'failed', screen: dest }]);
  }
});

test('8：読み書きしない起動（?seed= など）では保存も savefull もしない。localStorage に触らない', () => {
  for (const search of ['?seed=5', '?screen=result', '?sim']) {
    const s = new FakeStorage();
    const w0 = world(s);
    const t = savedText(200);
    s.data.set(keys(w0).key, t);
    s.calls.length = 0;
    const w = world(s, search);
    assert.equal(w.game.saved.length, 0);
    arrive(w);
    // 名鑑が上限でも（見本のように game.saved に入っていても）savefull を出さない
    w.game.saved = w.Dopa.save.parse(t).records;
    assert.equal(w.game.storeResult().outcome, 'off');
    assert.equal(w.game.view().result.saved, true, '「選手名鑑に残ります」は保存される引退かどうかの表示のまま（D-098）');
    w.game.leaveResult('title');
    assert.deepEqual(w.shown.slice(-1), ['title']);
    assert.equal(s.calls.length, 0, search + ' で localStorage に触った');
  }
});

test('保存しない引退（ドクターストップ）は書かない', () => {
  const s = new FakeStorage();
  const w = world(s);
  const P = w.ui.presets;
  const out = P.run(P.find('result', 'stop'));
  w.game.state = out.state;
  w.game.events = out.events;
  assert.equal(w.game.view().result.saved, false);
  const sets = s.sets();
  assert.equal(w.game.storeResult().outcome, 'none');
  assert.equal(s.sets(), sets);
  assert.equal(w.game.retireRecord(), null);
});
