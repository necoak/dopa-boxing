'use strict';
// 縦の空きの検査から外す、演出の途中の見本の表（T-514 の続き。D-141）。
// src/ui/selftest.js の VGAP_MID_EFFECT は、ちょうど fight:rounds・promote:rise・protest:reveal・gymrank:announce の4つだけ
// （protest:reveal と gymrank:announce は D-167 で足した）。
// 名前で書く（印や条件で広く外さない）。どれも本当にある見本で、外す画面には上限（VGAP_LIMITS）がある。

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { engineFiles, ROOT } = require('../helpers/engine.js');

const SELFTEST = fs.readFileSync(path.join(ROOT, 'src', 'ui', 'selftest.js'), 'utf8');
const WANT = ['fight:rounds', 'promote:rise', 'protest:reveal', 'gymrank:announce'];

// コメントを除いた本文
const code = SELFTEST.replace(/\/\/.*$/gm, '');

function midEffectTable() {
  const m = code.match(/var VGAP_MID_EFFECT = \[([^\]]*)\];/);
  assert.ok(m, 'selftest.js に VGAP_MID_EFFECT の表がない');
  return [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]);
}

test('外す見本の表は、ちょうど fight:rounds・promote:rise・protest:reveal・gymrank:announce の4つ（D-141・D-167）', () => {
  assert.deepEqual(midEffectTable(), WANT);
  // 表は1か所だけ（別の名前で外す仕組みを足していない）
  assert.equal((code.match(/VGAP_MID_EFFECT\s*=/g) || []).length, 1, 'VGAP_MID_EFFECT の代入が1か所でない');
});

test('外す見本はどれも本当にある見本で、その画面には縦の空きの上限がある', () => {
  const sandbox = { console };
  sandbox.globalThis = sandbox;
  const context = vm.createContext(sandbox);
  const ui = ['game.js', 'presets.js'].map((n) => path.join(ROOT, 'src', 'ui', n));
  for (const file of [...engineFiles(), ...ui]) {
    vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: path.relative(ROOT, file) });
  }
  const keys = sandbox.Dopa.ui.presets.list().map((x) => x.key);
  const limits = code.match(/var VGAP_LIMITS = \{([^}]*)\}/);
  assert.ok(limits, 'selftest.js に VGAP_LIMITS の表がない');
  for (const key of WANT) {
    assert.ok(keys.includes(key), `${key} の見本がない`);
    const screen = key.split(':')[0];
    assert.match(limits[1], new RegExp('\\b' + screen + ':\\s*0\\.\\d+'), `${screen} に上限がない`);
  }
});

test('外すかどうかは、開いている見本の名前（画面:見本）が表にあるかだけで決める', () => {
  assert.match(code, /VGAP_MID_EFFECT\.indexOf\(ctx\.screen \+ ':' \+ preset\) >= 0/);
  assert.match(SELFTEST, /対象外（演出の途中/, '外した見本の結果に「対象外（演出の途中）」が出ない');
});
