'use strict';
// 選手名鑑の見本（T-216。docs/backlog.md M2 の K4）。src/ui/presets.js の bookData を node で読み、
// 見本の記録が本物のエンジンで作った保存した選手（seniorRecords）で、狙った状態（人数・王座経験者の混ざり方・8文字の名前・構えた選手）に
// なっていることを確かめる。config（バランスの値）を動かして見本の選手が変わったら、ここで落ちる（見本の選び直し）。
// 画面に出る値（通算の記録・並べ替えの順）は、名鑑の画面の自己テスト（src/ui/selftest-book.js）が見る。

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { engineFiles, ROOT } = require('../helpers/engine.js');

const UI_FILES = ['game.js', 'presets.js'].map((n) => path.join(ROOT, 'src', 'ui', n));

function load() {
  const sandbox = { console };
  sandbox.globalThis = sandbox;
  const context = vm.createContext(sandbox);
  for (const file of [...engineFiles(), ...UI_FILES]) {
    vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: path.relative(ROOT, file) });
  }
  return sandbox.Dopa;
}

const plain = (x) => JSON.parse(JSON.stringify(x));

test('T-216・T-302・T-415・T-613：名鑑の見本は some・full・delete・no-storage・delete-failed・legacy の6つ（と既定の保存0人）', () => {
  const Dopa = load();
  assert.deepEqual(plain(Dopa.ui.presets.BOOK_PRESETS), ['some', 'full', 'delete', 'no-storage', 'delete-failed', 'legacy']);
  assert.deepEqual(plain(Dopa.ui.presets.bookData('no-storage')), { records: [], stored: false, unavailable: true }, '保存が使えない0人（T-302）');
  assert.deepEqual(plain(Dopa.ui.presets.bookData(null)), { records: [] }, '既定（?screen=book）は保存0人で、stored を持たない（「削除」で保存に触らない）');
  assert.throws(() => Dopa.ui.presets.bookData('nope'), /名鑑の見本がありません/);
});

test('T-216：名鑑の見本の記録は seniorRecords（本物のエンジンで作った保存した選手）そのもの', () => {
  const Dopa = load();
  const P = Dopa.ui.presets;
  const max = Dopa.config.storage.maxBoxers;
  assert.deepEqual(plain(P.bookData('some').records), plain(P.seniorRecords(5)));
  assert.deepEqual(plain(P.bookData('full').records), plain(P.seniorRecords(max)));
  assert.deepEqual(plain(P.bookData('delete').records), plain(P.seniorRecords(5)));
  for (const r of P.bookData('full').records) {
    assert.ok(Dopa.save.isValid(r), `${r.id} が保存の形として読めない`);
    assert.equal(typeof r.createdAt, 'number', `${r.id} に作成日時がない`);
  }
});

test('T-216：book:some は5人で、王座経験者と王座なしが混ざる', () => {
  const Dopa = load();
  const records = Dopa.ui.presets.bookData('some').records;
  const champion = (r) => Dopa.config.career.titles.some((t) => t.key === r.bestTitle);
  assert.equal(records.length, 5);
  assert.ok(records.some(champion) && !records.every(champion), '王座経験者と王座なしがそろっていない');
  const s = Dopa.save.summary(records);
  assert.ok(s.defenses > 0 && s.honorable > 0 && s.titleHolders > 0, '通算の記録の防衛・勇退・王座獲得のどれかが0');
});

test('T-216：book:full は上限の20人で、8文字の名前の選手を含む', () => {
  const Dopa = load();
  const records = Dopa.ui.presets.bookData('full').records;
  assert.equal(records.length, Dopa.config.storage.maxBoxers);
  assert.ok(records.some((r) => Array.from(r.name).length === Dopa.config.create.nameMaxLength), '8文字の名前の選手がいない');
  assert.equal(new Set(records.map((r) => r.id)).size, records.length, 'id が重なっている');
});

test('T-216：book:delete は book:some の5人で、構えるのは評価がいちばん高い選手のうち作成日がいちばん新しい人（既定の並びの先頭）', () => {
  const Dopa = load();
  const data = Dopa.ui.presets.bookData('delete');
  const records = data.records;
  const armed = records.find((r) => r.id === data.draft.armed);
  assert.ok(armed, '構えた選手が記録にいない');
  const place = (r) => Dopa.config.ranks.findIndex((x) => x.rank === r.rank);
  const best = Math.min(...records.map(place));
  const top = records.filter((r) => place(r) === best).sort((a, b) => b.createdAt - a.createdAt)[0];
  assert.equal(armed.id, top.id, `構えた選手 ${armed.name} が既定の並びの先頭（${top.name}）ではない`);
});

test('T-216：名鑑の見本は何度作っても同じ（K3）', () => {
  const a = load().ui.presets;
  const b = load().ui.presets;
  for (const name of [null, 'some', 'full', 'delete', 'no-storage', 'delete-failed', 'legacy']) assert.deepEqual(plain(a.bookData(name)), plain(b.bookData(name)), `${name} が2回で違う`);
});

test('T-415：book:delete-failed は book:some の5人から book:delete で構えた選手（既定の並びの先頭）を消した4人で、削除の失敗の1行を出す形', () => {
  const Dopa = load();
  const P = Dopa.ui.presets;
  const data = P.bookData('delete-failed');
  const armed = P.bookData('delete').draft.armed;
  const some = P.bookData('some').records;
  assert.deepEqual(plain(data.records), plain(some.filter((r) => r.id !== armed)), 'book:some の5人から構えた1人を消した4人ではない');
  assert.equal(data.records.length, 4);
  assert.deepEqual(plain(data.draft), { deleteFailed: true }, 'draft は { deleteFailed: true } だけ（構えなし）');
  assert.equal(data.stored, undefined, '見本は stored を持たない（「削除」で保存に触らない）');
  assert.equal(data.unavailable, undefined);
  assert.equal(typeof Dopa.config.storage.deleteFailedLabel, 'string', '1行の文（config.storage.deleteFailedLabel。E33）がない');
});

test('T-613：book:legacy は古い記録（前の接待 easy・skills の鍵なし）と接待の選手がまざった5人で、どれも保存の形として読める', () => {
  const Dopa = load();
  const P = Dopa.ui.presets;
  const records = P.bookData('legacy').records;
  const four = P.seniorRecords(4);
  assert.equal(records.length, 5);
  assert.equal(records[1].mode, 'easy');
  assert.equal(Dopa.save.modeLabel('easy'), '旧接待', '前の接待は「旧接待」（config.legacyModes）');
  assert.ok(!('skills' in records[1]) && !('skills' in records[3]), '2人目と4人目は skills の鍵がない（M6 の前の形）');
  assert.deepEqual(plain(Object.assign({}, records[0])), plain(four[0]), '1人目は seniorRecords のまま');
  assert.equal(records[4].mode, 'veryEasy', '5人目は接待の本物の選手');
  assert.ok(Dopa.skill.keysOfRecord(records[4]).length > 0, '5人目は必殺技を持つ');
  for (const r of records) {
    assert.ok(Dopa.save.isValid(r), `${r.id} が保存の形として読めない`);
    assert.deepEqual(plain(Dopa.skill.keysOfRecord(r)), plain(r.skills || []), `${r.id} の技のキーの読み`);
  }
  assert.equal(new Set(records.map((r) => r.id)).size, records.length, 'id が重なっている');
  const s = Dopa.save.summary(records);
  assert.ok(s.titleHolders > 0, '古い記録がまざっても通算の記録が読める');
});
