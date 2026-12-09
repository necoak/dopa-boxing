'use strict';
// 階級カードの「3つの違い」の言葉が、企画書5節の向きと合っていること（T-205 の検証で足した。持ち主：qa）。
//
// 画面内の自己テスト（src/ui/selftest-weight.js）は「同じ言葉なら同じ符号」までしか見ない。言葉の向きを入れ替えても
// （世界の壁が高い階級に「低い」と出す）画面のゲートは合格のままだった（検証でわざと入れ替えて確かめた）。
// そこで、画面のカードの部品（ui.weightCards.metricText）を、エンジンの config の7階級に当てて、企画書の向きを確かめる。
//
// 企画書5節：軽い階級は国内の層が厚く世界が近い（世界の壁が低い）。重い階級は国内の層が薄く世界が遠い（壁が高い）。
// KOの出やすさは 0.7〜1.3倍（小数1桁で出す）。

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { loadEngine } = require('../helpers/engine.js');

const ROOT = path.resolve(__dirname, '..', '..');

function loadCards() {
  const Dopa = loadEngine();
  const ui = { registerScreen() {}, parts: {} };
  Dopa.ui = ui;
  const sandbox = { Dopa, globalThis: null };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'src', 'ui', 'screen-weight.js'), 'utf8'), sandbox, { filename: 'src/ui/screen-weight.js' });
  assert.ok(ui.weightCards && typeof ui.weightCards.metricText === 'function', 'ui.weightCards.metricText がない');
  return { Dopa, cards: ui.weightCards };
}

test('階級カードの言葉：国内の層は厚い・ふつう・薄い、世界の壁は高い・ふつう・低い（値の符号の向きどおり）', () => {
  const { Dopa, cards } = loadCards();
  const classes = Dopa.config.weightClasses;
  assert.equal(classes.length, 7);
  const seen = { depth: new Set(), worldWall: new Set() };
  for (const w of classes) {
    const depth = cards.metricText(w, 'depth');
    const wall = cards.metricText(w, 'worldWall');
    seen.depth.add(depth);
    seen.worldWall.add(wall);
    assert.equal(depth, w.depth > 0 ? '厚い' : w.depth < 0 ? '薄い' : 'ふつう', `${w.key} の国内の層`);
    assert.equal(wall, w.worldWall > 0 ? '高い' : w.worldWall < 0 ? '低い' : 'ふつう', `${w.key} の世界の壁`);
  }
  // 企画書5節の向き：いちばん軽い階級は層が厚く世界が近い、いちばん重い階級は層が薄く世界が遠い
  const light = classes[0];
  const heavy = classes[classes.length - 1];
  assert.equal(cards.metricText(light, 'depth'), '厚い');
  assert.equal(cards.metricText(light, 'worldWall'), '低い');
  assert.equal(cards.metricText(heavy, 'depth'), '薄い');
  assert.equal(cards.metricText(heavy, 'worldWall'), '高い');
  // 7階級に違う言葉が出る（見比べられる）
  assert.ok(seen.depth.size >= 2 && seen.worldWall.size >= 2, `言葉の種類 層${[...seen.depth]} 壁${[...seen.worldWall]}`);
});

test('階級カードの言葉：KOの出やすさは config の倍率を小数1桁以上で出す。内部の点数は出さない（U9）', () => {
  const { Dopa, cards } = loadCards();
  for (const w of Dopa.config.weightClasses) {
    const ko = cards.metricText(w, 'koRate');
    assert.equal(parseFloat(ko), w.koRate, `${w.key} のKO`);
    assert.match(ko, /^\d+\.\d+倍$/, `${w.key} のKOの書き方`);
    for (const key of ['depth', 'worldWall']) {
      const text = cards.metricText(w, key);
      assert.ok(!/\d/.test(text), `${w.key} の ${key} に数が出ている（${text}）。国内の層・世界の壁は点数を出さない`);
    }
  }
});
