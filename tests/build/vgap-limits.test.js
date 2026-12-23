'use strict';
// 縦の空きの検査を全部の画面に（T-516b。D-138 (e)・D-140 (5)）。
// src/ui/selftest.js の上限の表 VGAP_LIMITS・既定 VGAP_DEFAULT・外す画面 VGAP_SKIP が、
// 「既定 20%、practice・fight 15%、外すのは result・book・howto・sim・title の5つだけ」の形で、
// 登録した全部の画面（src/ui/screen-*.js の addScreen）が、外す5つのほかは上限つきで検査されることを確かめる。

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { ROOT } = require('../helpers/engine.js');

const UI = path.join(ROOT, 'src', 'ui');
const code = fs.readFileSync(path.join(UI, 'selftest.js'), 'utf8').replace(/\/\/.*$/gm, '');
const SKIP = ['result', 'book', 'howto', 'sim', 'title'];

function tables() {
  const limits = {};
  const body = (code.match(/var VGAP_LIMITS = \{([\s\S]*?)\};/) || [])[1];
  assert.ok(body, 'VGAP_LIMITS の表がない');
  for (const m of body.matchAll(/(\w+)\s*:\s*([0-9.]+)/g)) limits[m[1]] = Number(m[2]);
  const def = (code.match(/var VGAP_DEFAULT = ([0-9.]+);/) || [])[1];
  assert.ok(def, 'VGAP_DEFAULT がない');
  const skip = (code.match(/var VGAP_SKIP = \[([^\]]*)\];/) || [])[1];
  assert.ok(skip !== undefined, 'VGAP_SKIP がない');
  return { limits, def: Number(def), skip: [...skip.matchAll(/'([^']+)'/g)].map((m) => m[1]) };
}

// 登録した画面の名前（screen-*.js の addScreen('名前'）
function screens() {
  const out = [];
  for (const f of fs.readdirSync(UI).filter((n) => /^screen-.*\.js$/.test(n))) {
    for (const m of fs.readFileSync(path.join(UI, f), 'utf8').matchAll(/addScreen\('([a-z]+)'/g)) out.push(m[1]);
  }
  return out;
}

test('既定は20%、外す画面は名前の5つだけ、表の値は20%以下で practice・fight は15%（T-516b）', () => {
  const t = tables();
  assert.equal(t.def, 0.2);
  assert.deepEqual(t.skip, SKIP);
  assert.equal(t.limits.practice, 0.15);
  assert.equal(t.limits.fight, 0.15);
  for (const [name, v] of Object.entries(t.limits)) assert.ok(v > 0 && v <= 0.2, `${name} の上限 ${v}`);
  for (const name of SKIP) assert.ok(!(name in t.limits), `${name} は上限を決めない画面`);
  // 表を読む口：外す画面は null、表にあればその値、なければ既定（表にない画面を対象外にしない）
  assert.match(code, /if \(VGAP_SKIP\.indexOf\(screen\) >= 0\) return null;\s*return Object\.prototype\.hasOwnProperty\.call\(VGAP_LIMITS, screen\) \? VGAP_LIMITS\[screen\] : VGAP_DEFAULT;/);
  assert.equal((code.match(/VGAP_SKIP\s*=/g) || []).length, 1, 'VGAP_SKIP の代入が1か所でない');
  assert.equal((code.match(/VGAP_SKIP(?!\s*=)/g) || []).length, 1, 'VGAP_SKIP を使うところが1か所でない');
});

test('登録した全部の画面が、外す5つのほかは上限つきで検査される（T-516b）', () => {
  const t = tables();
  const all = screens();
  assert.ok(all.length >= 23, `画面が ${all.length} しか見つからない`);
  for (const name of SKIP) assert.ok(all.includes(name), `外す画面 ${name} が登録されていない（なくなった名前を残さない）`);
  const checked = all.filter((n) => !SKIP.includes(n));
  for (const name of checked) {
    const limit = name in t.limits ? t.limits[name] : t.def;
    assert.ok(limit > 0 && limit <= 0.2, `${name} の上限 ${limit}`);
  }
  // 選ぶ画面（T-516a・T-516b）は表に名前で書いてある
  for (const name of ['mode', 'create', 'created', 'weight', 'seniors', 'gym']) assert.equal(t.limits[name], 0.2, `${name} の上限は20%`);
  assert.equal(checked.length, all.length - SKIP.length);
});
