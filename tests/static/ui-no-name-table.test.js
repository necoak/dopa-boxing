'use strict';
// T-204 の完了条件4（持ち主：qa。e2e の申し送りで足した）：「おまかせ」の名前はエンジンが作る（Dopa.engine.suggestName）。
// 画面（`src/ui/`）に名前の表（姓・名の候補、できあがった名前）を持たない。
//
// 見るのは、`src/ui/*.js` の文字列リテラルの中身（コメントは見ない）。
//   - エンジンの姓・名の候補（src/engine/boxer.js の FAMILY・GIVEN）のどれか1つと同じ文字列がない
//   - 姓と名をつないだ名前（候補の全部）を含む文字列がない
// 候補の読み取りに失敗したら、黙って合格にせず落ちる（エンジン側の書き方が変わったことに気づく）。

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..', '..');
const UI_DIR = path.join(ROOT, 'src', 'ui');
const BOXER = path.join(ROOT, 'src', 'engine', 'boxer.js');

// `const NAME = ['a', 'b', ...];` の中身を取る
function listOf(src, name) {
  const m = src.match(new RegExp(`const\\s+${name}\\s*=\\s*\\[([^\\]]*)\\]`));
  if (!m) return [];
  return Array.from(m[1].matchAll(/'([^']*)'|"([^"]*)"/g)).map((x) => x[1] !== undefined ? x[1] : x[2]);
}

// コメントを空白にして、文字列リテラル（'…' "…" `…`）の中身を配列で返す
function literals(src) {
  const out = [];
  let i = 0;
  const n = src.length;
  while (i < n) {
    const c = src[i];
    const d = src[i + 1];
    if (c === '/' && d === '/') {
      while (i < n && src[i] !== '\n') i++;
    } else if (c === '/' && d === '*') {
      i += 2;
      while (i < n && !(src[i] === '*' && src[i + 1] === '/')) i++;
      i += 2;
    } else if (c === "'" || c === '"' || c === '`') {
      let s = '';
      i++;
      while (i < n && src[i] !== c && !(c !== '`' && src[i] === '\n')) {
        if (src[i] === '\\') { s += src[i + 1] || ''; i += 2; } else s += src[i++];
      }
      i++;
      out.push(s);
    } else {
      i++;
    }
  }
  return out;
}

function candidates() {
  const src = fs.readFileSync(BOXER, 'utf8');
  const family = listOf(src, 'FAMILY');
  const given = listOf(src, 'GIVEN');
  return { family, given };
}

// 名前の表になっている文字列を返す（空なら合格）
function problems(src, c) {
  const found = [];
  const tokens = new Set([...c.family, ...c.given]);
  const names = [];
  for (const f of c.family) for (const g of c.given) names.push(f + g);
  for (const s of literals(src)) {
    if (tokens.has(s)) found.push(`姓か名の候補と同じ文字列「${s}」`);
    else for (const name of names) if (s.indexOf(name) >= 0) { found.push(`できあがった名前「${name}」を含む文字列`); break; }
  }
  return found;
}

test('エンジンの姓・名の候補が読めている（この検査が空振りしない）', () => {
  const c = candidates();
  assert.ok(c.family.length >= 10, `FAMILY が読めない（${c.family.length}個）`);
  assert.ok(c.given.length >= 10, `GIVEN が読めない（${c.given.length}個）`);
});

test('画面（src/ui/）に名前の表がない（おまかせの名前はエンジンが作る）', () => {
  const c = candidates();
  const bad = [];
  const files = fs.readdirSync(UI_DIR).filter((n) => n.endsWith('.js')).sort();
  assert.ok(files.length >= 8, 'src/ui/ のファイルが読めていない');
  for (const f of files) for (const p of problems(fs.readFileSync(path.join(UI_DIR, f), 'utf8'), c)) bad.push(`src/ui/${f} ${p}`);
  assert.deepEqual(bad, []);
});

test('名前の表の検査の検出力：表を入れたら見つけ、ふつうの文字列は通す', () => {
  const c = candidates();
  const f = c.family[0];
  const g = c.given[0];
  assert.deepEqual(problems("const a = '拳を握る'; // " + f + g + "\nconst b = `おまかせ`;", c), []);
  assert.equal(problems(`const names = ['${f}${g}', 'x'];`, c).length, 1, 'できあがった名前を見つけない');
  assert.equal(problems(`const fam = ["${f}", "${c.family[1]}"];`, c).length, 2, '姓の候補を見つけない');
  assert.equal(problems(`const s = \`選手：${f}${g}です\`;`, c).length, 1, '文に混ざった名前を見つけない');
  assert.equal(problems(`const gv = ['${g}'];`, c).length, 1, '名の候補を見つけない');
});
