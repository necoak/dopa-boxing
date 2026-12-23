'use strict';
// 縦の空きの検査から外す、演出の途中の見本の表（T-514 の続き。D-141）。
// src/ui/selftest.js の VGAP_MID_EFFECT は、ちょうど fight:rounds・promote:rise・protest:reveal・gymrank:announce・honor:walk の5つだけ
// （protest:reveal と gymrank:announce は D-167、honor:walk は T-518〔D-168 (2)〕で足した）。
// あわせて、縦の空きの測りで地の絵を塗りと数えない背景の飾りの表 VGAP_DECOR も、名前で決めた3つ（勇退の花道）だけ（T-518）。
// 名前で書く（印や条件で広く外さない）。どれも本当にある見本で、外す画面には上限（VGAP_LIMITS）がある。

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { engineFiles, ROOT } = require('../helpers/engine.js');

const SELFTEST = fs.readFileSync(path.join(ROOT, 'src', 'ui', 'selftest.js'), 'utf8');
const WANT = ['fight:rounds', 'promote:rise', 'protest:reveal', 'gymrank:announce', 'honor:walk'];
const DECOR = ['.hn-walk', '.hn-aisle', '.hn-petal'];

// コメントを除いた本文
const code = SELFTEST.replace(/\/\/.*$/gm, '');

function midEffectTable() {
  const m = code.match(/var VGAP_MID_EFFECT = \[([^\]]*)\];/);
  assert.ok(m, 'selftest.js に VGAP_MID_EFFECT の表がない');
  return [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]);
}

test('外す見本の表は、ちょうど fight:rounds・promote:rise・protest:reveal・gymrank:announce・honor:walk の5つ（D-141・D-167・D-168）', () => {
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

test('塗りと数えない背景の飾りは、勇退の花道の3つ（.hn-walk・.hn-aisle・.hn-petal）だけで、地の色・地の絵を外すだけに使う（T-518）', () => {
  const m = code.match(/var VGAP_DECOR = \[([^\]]*)\];/);
  assert.ok(m, 'selftest.js に VGAP_DECOR の表がない');
  assert.deepEqual([...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]), DECOR);
  assert.equal((code.match(/VGAP_DECOR\s*=/g) || []).length, 1, 'VGAP_DECOR の代入が1か所でない');
  // 使うのは painted の3つ目の引数（地を数えないか）だけ。文字・置き換えの要素・枠の線は数えたまま
  const uses = code.match(/VGAP_DECOR(?!\s*=)/g) || [];
  assert.equal(uses.length, 1, 'VGAP_DECOR を使うところが1か所でない');
  assert.match(code, /painted\(node, cs, node\.parentNode === root \|\| node\.matches\(VGAP_DECOR\.join\(','\)\)\)/);
  // 飾りの名前は本当に勇退の画面の部品にある（なくなった名前を残さない）
  const honor = fs.readFileSync(path.join(ROOT, 'src', 'ui', 'screen-honor.js'), 'utf8');
  for (const sel of DECOR) assert.ok(honor.includes("class: '" + sel.slice(1) + "'"), sel + ' が screen-honor.js にない');
});
