'use strict';
// 見本に使う「保存した選手」（src/ui/samples.js。T-206 の完了条件1）のテスト。持ち主：dev-ui。
// 先輩選択（seniors）と選手名鑑（T-216 の book）が同じものを使う。記録は本物のエンジンを引退まで回して
// Dopa.save.toRecord で作る（手で書かない）。config を動かして形が崩れたら、ここで落ちる（シードを選び直す）。

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { engineFiles, ROOT } = require('../helpers/engine.js');

const UI_DIR = path.join(ROOT, 'src', 'ui');

function load() {
  const sandbox = { console, URLSearchParams };
  sandbox.globalThis = sandbox;
  const context = vm.createContext(sandbox);
  for (const file of engineFiles()) vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: path.relative(ROOT, file) });
  const order = JSON.parse(fs.readFileSync(path.join(UI_DIR, 'order.json'), 'utf8'));
  for (const name of order) vm.runInContext(fs.readFileSync(path.join(UI_DIR, name), 'utf8'), context, { filename: `src/ui/${name}` });
  return sandbox.Dopa;
}

const Dopa = load();
const config = Dopa.config;
const list = Dopa.ui.samples.saved();
const isChamp = (r) => config.career.titles.some((t) => t.key === r.bestTitle);

test('保存した選手の見本：人数は保存の上限（config.storage.maxBoxers）', () => {
  assert.equal(list.length, config.storage.maxBoxers);
  assert.equal(Dopa.ui.samples.rows().length, config.storage.maxBoxers);
});

test('保存した選手の見本：Dopa.save の形として読める（serialize → parse で1件も落ちない）', () => {
  const back = Dopa.save.parse(Dopa.save.serialize(list));
  assert.equal(back.broken, 0);
  assert.equal(back.records.length, list.length);
});

test('保存した選手の見本：本物のエンジンの記録（toRecord の項目がそろい、ドクターストップがない）', () => {
  for (const r of list) {
    for (const k of ['id', 'name', 'style', 'weightClass', 'abilities', 'total', 'perks', 'record', 'bestTitle', 'defenses', 'ending', 'mode', 'rank', 'evaluationScore']) {
      assert.ok(r[k] !== undefined, `${r.name} に ${k} がない`);
    }
    assert.notEqual(r.ending, 'doctorStop');
    assert.ok(config.career.endings.some((e) => e.key === r.ending && e.saved));
  }
});

test('保存した選手の見本：id と名前が重ならない', () => {
  assert.equal(new Set(list.map((r) => r.id)).size, list.length);
  assert.equal(new Set(list.map((r) => r.name)).size, list.length);
});

test('保存した選手の見本：作成日は決まった日付で、行の順に1日ずつ後', () => {
  const again = load().ui.samples.saved();
  assert.equal(JSON.stringify(again.map((r) => r.createdAt)), JSON.stringify(list.map((r) => r.createdAt)));
  for (let i = 1; i < list.length; i += 1) assert.ok(list[i].createdAt > list[i - 1].createdAt, `${i + 1}行目の作成日`);
  assert.ok(list.every((r) => Number.isSafeInteger(r.createdAt)));
});

test('保存した選手の見本：何度作っても同じ（別のコンテキストでも一字一句同じ）', () => {
  assert.equal(JSON.stringify(load().ui.samples.saved()), JSON.stringify(list));
});

test('保存した選手の見本：先頭の5人に王座経験者と王座なしが混ざり、スタイルか階級の違う選手がいる（seniors:three・book:some）', () => {
  const five = list.slice(0, 5);
  assert.ok(five.some(isChamp), '王座経験者がいない');
  assert.ok(five.some((r) => !isChamp(r)), '王座なしがいない');
  assert.ok(new Set(five.map((r) => r.style)).size >= 2, 'スタイルが1つだけ');
  assert.ok(new Set(five.map((r) => r.weightClass)).size >= 2, '階級が1つだけ');
});

test('保存した選手の見本：20人に8文字の名前、世界王座、勇退、引退勧告、接待・超接待、マイナス能力が入る（seniors:full・book:full）', () => {
  assert.ok(list.some((r) => Array.from(r.name).length === config.create.nameMaxLength), '8文字の名前がない');
  assert.equal(Array.from(list[1].name).length, config.create.nameMaxLength, '8文字の名前が2行目でない（一覧の先頭の画面に写らない）');
  assert.ok(list.some((r) => r.bestTitle === 'world'), '世界王座がいない');
  assert.ok(list.some((r) => r.ending === 'honorable'), '勇退がいない');
  assert.ok(list.some((r) => r.ending === 'advised'), '引退勧告を受けた選手がいない');
  assert.ok(list.some((r) => r.mode !== 'normal'), '接待・超接待の選手がいない');
  const minus = config.perks.minus.map((p) => p.key);
  assert.ok(list.some((r) => r.perks.some((k) => minus.includes(k))), 'マイナス能力の選手がいない');
});

test('保存した選手の見本：saved(n) は先頭から n 人の複製（書き換えても次の呼び出しに響かない）', () => {
  const a = Dopa.ui.samples.saved(5);
  assert.equal(JSON.stringify(a), JSON.stringify(list.slice(0, 5)));
  a[0].name = 'zzz';
  assert.notEqual(Dopa.ui.samples.saved(5)[0].name, 'zzz');
  assert.equal(Dopa.ui.samples.saved(0).length, 0);
  assert.throws(() => Dopa.ui.samples.saved(list.length + 1), /0〜/);
});

test('保存した選手の見本：見本の主人公（シード1）と id も名前も重ならない', () => {
  const st = Dopa.engine.create({ seed: 1 });
  const name = Dopa.engine.suggestName(st, 0);
  assert.ok(!list.some((r) => r.name === name || r.name === Dopa.ui.presets.longName()));
  assert.ok(!list.some((r) => /^b1-/.test(r.id)));
});
