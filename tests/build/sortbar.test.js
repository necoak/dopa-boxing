'use strict';
// 並べ替えの部品（src/ui/sortbar.js。T-206 で作り、T-216・T-220 が使い回す）の並べ方のテスト。
// ui.sortBar.order は DOM に触らないので、vm に読み込んで走らせる（ボタンの列を作る create は自己テストで見る）。

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { ROOT } = require('../helpers/engine.js');

function load() {
  const sandbox = {};
  sandbox.globalThis = sandbox;
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'src', 'ui', 'sortbar.js'), 'utf8'), vm.createContext(sandbox));
  return sandbox.Dopa.ui.sortBar;
}

const S = load();
const plain = (x) => JSON.parse(JSON.stringify(x));
const items = [
  { id: 'a', v: 3 },
  { id: 'b', v: 1 },
  { id: 'c', v: 3 },
  { id: 'd', v: null },
  { id: 'e', v: 2 },
];
const byV = { key: 'v', value: (it) => it.v };

test('desc は値の高い順、同じ値は後ろのほうが先（asc をそっくり逆にした順）', () => {
  assert.deepEqual(plain(S.order(items, byV, false).map((x) => x.id)), ['d', 'b', 'e', 'a', 'c']);
  assert.deepEqual(plain(S.order(items, byV, true).map((x) => x.id)), ['c', 'a', 'e', 'b', 'd']);
});

test('押し直すと逆：desc と asc はちょうど逆の並び。渡した配列は書き換えない', () => {
  const before = plain(items);
  const desc = S.order(items, byV, true).map((x) => x.id);
  const asc = S.order(items, byV, false).map((x) => x.id);
  assert.deepEqual(plain(asc), plain(desc.slice().reverse()));
  assert.deepEqual(plain(items), before);
});

test('文字（作成日の ISO 形式）でも並べられる', () => {
  const rows = [{ t: '2026-11-01T10:00:00.000Z' }, { t: '2026-11-01T09:00:00.000Z' }, { t: '2026-11-02T09:00:00.000Z' }];
  assert.deepEqual(plain(S.order(rows, { value: (r) => r.t }, true).map((r) => r.t)), [
    '2026-11-02T09:00:00.000Z',
    '2026-11-01T10:00:00.000Z',
    '2026-11-01T09:00:00.000Z',
  ]);
});
