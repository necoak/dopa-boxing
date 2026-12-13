'use strict';
// K5（docs/backlog.md M2「共通の完了条件」）を機械で確かめる（T-203 の検証で足した。持ち主：qa）。
//   src/ui/ が使うエンジン側の名前は、docs/api.md 2節にあるものだけ：
//     Dopa.engine の create・apply・view・actions・suggestName（3節）、Dopa.config の読み取り、Dopa.save（8節）。
//   エンジンの内部（Dopa.gym・Dopa.career・Dopa.senior・Dopa.fight・Dopa.util・Dopa.boxer など）を呼ばない。
//   Dopa.rng・Dopa.sim も画面は使わない（乱数は進行が seed を渡すだけ。多数回の自動プレイは ?sim と tools/sim.mjs が使う）。
//
// 見るもの：src/ui/ の全 .js（selftest*.js・testapi.js も含む。コメントは除く）。
//   (1) `Dopa.名前` の名前が ui・config・engine・save のどれか
//   (2) `Dopa.engine.メンバー`・`Dopa.save.メンバー`・`engine().メンバー` のメンバーが api.md にあるもの
//   (3) `Dopa[`、`= Dopa;`（別名）、`{ ... } = Dopa`（取り出し）のように、名前を追えない書き方がない
//   ただし `const Dopa = (global.Dopa = global.Dopa || {})` の1行だけは、名前空間を作る定型なので許す
// 確率・判定・倍率・合計を画面で計算し直していないこと（数を書かない）は、コードを読んで確かめる（機械では見切れない）。
//
// 数と名前の正は docs/api.md 2節・3節・8節。実装に合わせて許す名前を増やさない（増やすなら api.md が先）。

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..', '..');
const UI = path.join(ROOT, 'src', 'ui');

// docs/api.md 2節「名前空間」と K5
const TOP = ['ui', 'config', 'engine', 'save'];
// docs/api.md 3節（M2 で足したものを含む）
const ENGINE = ['create', 'apply', 'view', 'actions', 'suggestName'];
// docs/api.md 8節（M1.6 で足したものを含む。isValid は8節の reason の表にある）
const SAVE = ['toRecord', 'serialize', 'parse', 'summary', 'isFull', 'add', 'replace', 'remove', 'isValid'];

function stripComments(code) {
  return code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"])\/\/.*$/gm, '$1');
}

// code（コメントを除いたもの）の違反の一覧
function problems(code) {
  const bad = [];
  const clean = code.replace(/^\s*const Dopa = \(global(?:This)?\.Dopa = global(?:This)?\.Dopa \|\| \{\}\);\s*$/gm, '')
    .replace(/^\s*var Dopa = \(globalThis\.Dopa = globalThis\.Dopa \|\| \{\}\);\s*$/gm, '');
  for (const m of clean.matchAll(/\bDopa\.([A-Za-z_$][\w$]*)(?:\.([A-Za-z_$][\w$]*))?/g)) {
    const [whole, top, member] = m;
    if (!TOP.includes(top)) bad.push(`${whole}（${top} は使えない名前）`);
    else if (top === 'engine' && member && !ENGINE.includes(member)) bad.push(`${whole}（engine の ${member} は api.md 3節にない）`);
    else if (top === 'save' && member && !SAVE.includes(member)) bad.push(`${whole}（save の ${member} は api.md 8節にない）`);
  }
  for (const m of clean.matchAll(/\bengine\(\)\.([A-Za-z_$][\w$]*)/g)) {
    if (!ENGINE.includes(m[1])) bad.push(`${m[0]}（engine の ${m[1]} は api.md 3節にない）`);
  }
  if (/\bDopa\s*\[/.test(clean)) bad.push('Dopa[...]（名前を文字で組み立てている）');
  if (/=\s*Dopa\s*[;,)]/.test(clean)) bad.push('= Dopa（別名を作っている）');
  if (/\}\s*=\s*(?:globalThis\.|global\.|window\.)?Dopa\b/.test(clean)) bad.push('{ … } = Dopa（取り出している）');
  if (/\b(?:globalThis|global|window)\.Dopa\.(?!ui\b|config\b|engine\b|save\b)/.test(clean)) bad.push('global.Dopa.（使えない名前）');
  return bad;
}

test('K5：src/ui/ が使うエンジン側の名前は、docs/api.md 2節にあるものだけ', () => {
  const files = fs.readdirSync(UI).filter((n) => n.endsWith('.js'));
  assert.ok(files.length >= 6, 'src/ui/ の .js が読めていない');
  const found = {};
  for (const name of files) {
    const bad = problems(stripComments(fs.readFileSync(path.join(UI, name), 'utf8')));
    if (bad.length) found[name] = bad;
  }
  assert.deepEqual(found, {}, 'src/ui/ がエンジンの内部を呼んでいる（K5）');
});

test('K5：物差しの対照（わざと入れた違反を見つけ、許された書き方は通す）', () => {
  const ok = [
    "const Dopa = (global.Dopa = global.Dopa || {});\nconst ui = (Dopa.ui = Dopa.ui || {});",
    'Dopa.engine.create({ seed: 1 }); Dopa.engine.apply(s, a); Dopa.engine.view(s); Dopa.engine.actions(s); Dopa.engine.suggestName(s, 0);',
    'const v = Dopa.config.version; Dopa.config.create.nameMaxLength;',
    'Dopa.save.parse(text); Dopa.save.replace(r, x, id); Dopa.save.remove(r, id); Dopa.save.isFull(r);',
    "engine().apply(state, action); engine().view(state);",
  ];
  for (const code of ok) assert.deepEqual(problems(stripComments(code)), [], `通るはずの書き方が違反になった: ${code}`);
  const ng = {
    'Dopa.gym.x()': 'Dopa.gym.pickGym(state);',
    'Dopa.career': 'const c = Dopa.career.term(state);',
    'Dopa.senior': 'Dopa.senior.list();',
    'Dopa.fight': 'Dopa.fight.resolve(a, b);',
    'Dopa.util': 'Dopa.util.clamp(1, 0, 2);',
    'Dopa.boxer': 'Dopa.boxer.make();',
    'Dopa.rng': 'Dopa.rng.create(1);',
    'Dopa.sim': 'Dopa.sim.run();',
    'engine の内部メンバー': 'Dopa.engine.internalStep(state);',
    'engine() の内部メンバー': 'engine().internalStep(state);',
    'save の内部メンバー': 'Dopa.save.rawKey;',
    '文字で組み立てる': "Dopa['gym'].x();",
    '別名': 'const D = Dopa; D.gym.x();',
    '取り出し': 'const { gym } = Dopa; gym.x();',
    'global 経由': 'global.Dopa.gym.x();',
  };
  for (const [what, code] of Object.entries(ng)) {
    assert.ok(problems(stripComments(code)).length > 0, `違反を見つけられなかった（${what}）: ${code}`);
  }
  // コメントの中の名前は数えない
  assert.deepEqual(problems(stripComments('// Dopa.gym は使わない\n/* Dopa.career */ Dopa.engine.view(s);')), []);
});
