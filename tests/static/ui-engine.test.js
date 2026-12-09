'use strict';
// K5：src/ui/ が使うエンジン側の名前は、docs/api.md 2節・3節にあるものだけ（T-203 の検証の回で足した。持ち主：qa）。
//
// 正は docs/backlog.md の K5 と docs/api.md：
//   使ってよい：Dopa.ui、Dopa.config（読むだけ）、Dopa.engine の create・apply・view・actions・suggestName・seniorBonus、
//               Dopa.save の toRecord・serialize・parse・summary
//   使わない  ：エンジンの内部（Dopa.gym・Dopa.career・Dopa.senior・Dopa.fight・Dopa.util・Dopa.rng・Dopa.slot ほか全部）。
//               確率・判定・倍率・合計を画面で計算し直さない（これは機械では見切れない。検証の回で qa が読む）
//
// 画面のコードを、コメントを除いて読み、Dopa への触り方を全部拾う。次の抜け道も止める：
//   Dopa['gym']（文字列で引く）、const { gym } = Dopa（分けて取る）、const D = Dopa（別名）、
//   const e = Dopa.engine（engine を丸ごと別名にして、中身を呼ぶ）、Dopa.config.x = 1（config の書き換え）
// 実装に合わせて許す名前を増やさない。足すのは docs/api.md に約束が足されたときだけ。

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..', '..');
const UI_DIR = path.join(ROOT, 'src', 'ui');

const ALLOWED_TOP = ['ui', 'config', 'engine', 'save'];
const ALLOWED_ENGINE = ['create', 'apply', 'view', 'actions', 'suggestName', 'seniorBonus'];
const ALLOWED_SAVE = ['toRecord', 'serialize', 'parse', 'summary'];

// コメントを空白に置き換える（文字列の中の // は残す）。行数は変えない
function stripComments(code) {
  let out = '';
  let i = 0;
  let quote = null;
  while (i < code.length) {
    const c = code[i];
    const n = code[i + 1];
    if (quote) {
      out += c;
      if (c === '\\') {
        out += n === undefined ? '' : n;
        i += 2;
        continue;
      }
      if (c === quote) quote = null;
      i += 1;
      continue;
    }
    if (c === "'" || c === '"' || c === '`') {
      quote = c;
      out += c;
      i += 1;
    } else if (c === '/' && n === '/') {
      while (i < code.length && code[i] !== '\n') i += 1;
    } else if (c === '/' && n === '*') {
      const end = code.indexOf('*/', i + 2);
      const stop = end < 0 ? code.length : end + 2;
      out += code.slice(i, stop).replace(/[^\n]/g, ' ');
      i = stop;
    } else {
      out += c;
      i += 1;
    }
  }
  // 文字列が閉じないまま終わったら、正規表現の中の引用符などで読み違えている（そのあとが読まれないまま通ってしまう）
  if (quote) throw new Error('コメントを除く読み方が、文字列の終わりを見つけられなかった（検査を直す）');
  return out;
}

// Dopa の名前空間を作る決まった1行だけは許す（これ以外の「Dopa」だけの書き方は、別名や分割代入の入口になる）
const IDIOM = /\b(?:var|const|let)\s+Dopa\s*=\s*\(\s*(?:global|globalThis)\.Dopa\s*=\s*(?:global|globalThis)\.Dopa\s*\|\|\s*\{\s*\}\s*\)\s*;?/g;

// 違反の一覧を返す（空なら合格）
function problems(source) {
  const code = stripComments(source).replace(IDIOM, '');
  const bad = [];
  const re = /\bDopa\b(\s*(?:\.\s*([A-Za-z_$][\w$]*)|\[)?)/g;
  let m;
  while ((m = re.exec(code))) {
    const line = code.slice(0, m.index).split('\n').length;
    const after = code.slice(m.index + m[0].length);
    const where = `${line}行目`;
    const member = m[2];
    if (!member) {
      bad.push(`${where}：Dopa を名前空間のまま取り出している（別名・分割代入・Dopa[...]）`);
      continue;
    }
    if (!ALLOWED_TOP.includes(member)) {
      bad.push(`${where}：Dopa.${member}（エンジンの内部。使ってよいのは ${ALLOWED_TOP.join('・')}）`);
      continue;
    }
    if (member === 'engine' || member === 'save') {
      const allowed = member === 'engine' ? ALLOWED_ENGINE : ALLOWED_SAVE;
      const sub = /^\s*\.\s*([A-Za-z_$][\w$]*)/.exec(after);
      if (!sub) bad.push(`${where}：Dopa.${member} を丸ごと取り出している（Dopa.${member}.名前 の形で呼ぶ）`);
      else if (!allowed.includes(sub[1])) bad.push(`${where}：Dopa.${member}.${sub[1]}（約束にない名前。使ってよいのは ${allowed.join('・')}）`);
      continue;
    }
    if (member === 'config') {
      // 読むだけ：config や、その中の値に代入しない（= の前の名前の連なりを読む。== と => は代入ではない）
      const chain = /^((?:\s*\.\s*[A-Za-z_$][\w$]*|\s*\[[^\]]*\])*)\s*(\+\+|--|[-+*/%&|^]?=(?![=>])|<<=|>>>?=|\*\*=)/.exec(after);
      if (chain) bad.push(`${where}：Dopa.config${chain[1].replace(/\s+/g, '')} に書き込んでいる（config は読むだけ）`);
    }
  }
  return bad;
}

const files = () => fs.readdirSync(UI_DIR).filter((n) => n.endsWith('.js')).sort();

test('K5：src/ui/ が、docs/api.md にないエンジンの名前を呼んでいない', () => {
  assert.ok(files().length >= 5, 'src/ui/ の画面のコードが見つからない');
  const all = [];
  for (const name of files()) {
    for (const p of problems(fs.readFileSync(path.join(UI_DIR, name), 'utf8'))) all.push(`src/ui/${name} ${p}`);
  }
  assert.deepEqual(all, []);
});

test('K5：許す名前が docs/api.md の約束と同じ（実装に合わせて増やしていない）', () => {
  const api = fs.readFileSync(path.join(ROOT, 'docs', 'api.md'), 'utf8');
  for (const n of ALLOWED_ENGINE) assert.ok(api.includes(`Dopa.engine.${n}(`), `docs/api.md 3節に Dopa.engine.${n} がない`);
  for (const n of ALLOWED_SAVE) assert.ok(api.includes(`Dopa.save.${n}(`), `docs/api.md に Dopa.save.${n} がない`);
  for (const n of ALLOWED_TOP) assert.ok(new RegExp(`\\| \`Dopa\\.${n}\``).test(api), `docs/api.md 2節に Dopa.${n} がない`);
});

test('K5：実際に使っている名前が、読み取りの対象に入っている（検査が空振りしていない）', () => {
  const used = new Set();
  for (const name of files()) {
    const code = stripComments(fs.readFileSync(path.join(UI_DIR, name), 'utf8'));
    for (const m of code.matchAll(/\bDopa\.engine\.([A-Za-z_$][\w$]*)/g)) used.add(m[1]);
  }
  // game.js が使う4つ。ここが空なら、画面のコードの読み方が壊れている
  for (const n of ['create', 'apply', 'view', 'actions']) assert.ok(used.has(n), `Dopa.engine.${n} が拾えていない`);
});

// ---- 検査そのものの検出力（わざと違反を入れた写しで落ちる） ----

const OK_SAMPLE = [
  "const Dopa = (global.Dopa = global.Dopa || {});",
  "const ui = (Dopa.ui = Dopa.ui || {});",
  "const state = Dopa.engine.create({ seed: 1 });",
  "const r = Dopa.engine.apply(state, { type: 'next' });",
  "const v = Dopa.engine.view(state), a = Dopa.engine.actions(state);",
  "const n = Dopa.engine.suggestName(state, 3), b = Dopa.engine.seniorBonus(state, []);",
  "const cfg = Dopa.config; const v2 = Dopa.config.version; if (Dopa.config.x == 1) {}",
  "const s = Dopa.save.summary(records);",
  "// Dopa.gym.pick() はコメントなので許す",
  "/* Dopa.career.x() */",
  "var Dopa = (globalThis.Dopa = globalThis.Dopa || {});",
].join('\n');

test('K5 の検出力：約束の中の書き方は通る', () => {
  assert.deepEqual(problems(OK_SAMPLE), []);
});

const BAD = [
  ['Dopa.gym', "const g = Dopa.gym.pick(1);"],
  ['Dopa.career', "Dopa.career.next(state);"],
  ['Dopa.senior', "const s = Dopa.senior.list();"],
  ['Dopa.fight', "const f = Dopa.fight.resolve(a, b);"],
  ['Dopa.util', "const c = Dopa.util.clamp(1, 0, 2);"],
  ['Dopa.rng', "const r = Dopa.rng.create(1);"],
  ['Dopa.slot', "Dopa.slot.spin(state);"],
  ['Dopa.sim', "Dopa.sim.run();"],
  ['global.Dopa.fight', "global.Dopa.fight.x();"],
  ['globalThis.Dopa.weight', "globalThis.Dopa.weight.x();"],
  ['Dopa.engine の内部', "Dopa.engine.internal(state);"],
  ['Dopa.engine を丸ごと別名', "const e = Dopa.engine; e.fight(state);"],
  ['Dopa.save の内部', "Dopa.save.migrate(x);"],
  ["Dopa['gym']", "const g = Dopa['gym'];"],
  ['Dopa[name]', "const g = Dopa[name];"],
  ['分割代入', "const { gym, career } = Dopa;"],
  ['別名', "const D = Dopa; D.gym.x();"],
  ['config の書き換え（代入）', "Dopa.config.version = '9';"],
  ['config の書き換え（入れ子）', "Dopa.config.career.advice.hopelessTerms = 1;"],
  ['config の書き換え（+=）', "Dopa.config.x += 1;"],
  ['config の書き換え（++）', "Dopa.config.count++;"],
  ['config を置き換える', "Dopa.config = {};"],
  ['文字列の中の呼び出し（テンプレート）', "const x = `${Dopa.fight.x()}`;"],
  ['Dopa. gym（空白）', "Dopa . gym.x();"],
];

for (const [what, code] of BAD) {
  test(`K5 の検出力：${what} を入れると見つかる`, () => {
    const found = problems(code);
    assert.ok(found.length > 0, `違反を入れたのに見つからなかった：${code}`);
  });
}

test('K5 の検出力：実際の画面のコードに違反を1行足した写しも見つかる', () => {
  const real = fs.readFileSync(path.join(UI_DIR, 'game.js'), 'utf8');
  assert.deepEqual(problems(real), []);
  const tampered = real.replace('const actions = Dopa.engine.actions(state);', 'const actions = Dopa.engine.actions(state);\n    const k = Dopa.fight.chance(state);');
  assert.notEqual(tampered, real, '差し替えの目印が見つからない（game.js の書き方が変わった。このテストを直す）');
  assert.equal(problems(tampered).length, 1);
});
