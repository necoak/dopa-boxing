'use strict';
// M3 の完了条件（docs/dev-plan.md 4節「localStorage が使えなくても遊べる」。T-310 の完了条件4。持ち主：qa）：
// 画面の側（src/ui/）で、localStorage に触るのは `src/ui/storage.js` の中だけ。ほかのファイル（進行 game.js も、画面も）は
// `Dopa.ui.storage` を通す（CLAUDE.md「localStorage の読み書きは必ず try/catch で包み」を、1か所に集めて守る形。docs/api.md 8節）。
//   1. storage.js 以外の src/ui/*.js のコード（コメントと文字列を除く）に localStorage・sessionStorage・indexedDB・document.cookie がない
//   2. storage.js の中で、ページの localStorage を取り出すのは1か所だけで、try { … } catch の中にある（取り出すだけで例外を投げるブラウザがあるため）
//   3. 検出の道具そのものが、コメント・文字列の中の言及を誤検知せず、コードの中の本物の参照を見逃さない（合成した入力で確かめる）
// src/engine/ は localStorage に触らない（Dopa.save は文字列を作る・読むだけ）。ここでも同じ語を探す。

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..', '..');
const UI_DIR = path.join(ROOT, 'src', 'ui');
const ENGINE_DIR = path.join(ROOT, 'src', 'engine');

const WORDS = /\b(localStorage|sessionStorage|indexedDB|openDatabase)\b|\bdocument\s*\.\s*cookie\b/g;

// コメントと文字列の中身を空白にする（行の数は変えない）。テンプレート文字列の ${ } の中のコードは残す
function strip(src) {
  let out = '';
  let i = 0;
  const n = src.length;
  while (i < n) {
    const c = src[i];
    const d = src[i + 1];
    if (c === '/' && d === '/') {
      while (i < n && src[i] !== '\n') i++;
    } else if (c === '/' && d === '*') {
      i += 2;
      while (i < n && !(src[i] === '*' && src[i + 1] === '/')) out += src[i++] === '\n' ? '\n' : ' ';
      i += 2;
    } else if (c === "'" || c === '"') {
      out += c;
      i++;
      while (i < n && src[i] !== c && src[i] !== '\n') i += src[i] === '\\' ? 2 : 1;
      out += c;
      i++;
    } else if (c === '`') {
      out += c;
      i++;
      while (i < n && src[i] !== '`') {
        if (src[i] === '\\') i += 2;
        else if (src[i] === '$' && src[i + 1] === '{') {
          let depth = 1;
          i += 2;
          out += '${';
          while (i < n && depth) {
            if (src[i] === '{') depth++;
            else if (src[i] === '}') depth--;
            if (depth) out += src[i];
            i++;
          }
          out += '}';
        } else {
          out += src[i] === '\n' ? '\n' : ' ';
          i++;
        }
      }
      out += c;
      i++;
    } else {
      out += c;
      i++;
    }
  }
  return out;
}

// コードの中の保存の語の使われ方を、[{ word, line }] で返す
function uses(src) {
  const code = strip(src);
  const out = [];
  let m;
  WORDS.lastIndex = 0;
  while ((m = WORDS.exec(code))) out.push({ word: m[0].replace(/\s+/g, ''), line: code.slice(0, m.index).split('\n').length });
  return out;
}

function jsFiles(dir) {
  return fs.readdirSync(dir).filter((f) => f.endsWith('.js')).sort();
}

test('検出の道具：コードの中の本物の参照は見つけ、コメント・文字列の中の言及は数えない', () => {
  assert.deepEqual(uses("const s = window.localStorage;\n").map((u) => u.word), ['localStorage']);
  assert.deepEqual(uses("const s = global['localStorage'];\n").map((u) => u.word), [], '文字列で取り出す形は、検出の道具の範囲外（ここでは数えない）');
  assert.deepEqual(uses("// localStorage には触らない\n/* sessionStorage */\nconst a = 'localStorage';\nconst b = `x ${1} localStorage`;\n"), []);
  assert.deepEqual(uses('const b = `${localStorage.getItem(1)}`;\n').map((u) => u.word), ['localStorage'], 'テンプレート文字列の ${ } の中のコードは見る');
  assert.deepEqual(uses('x = sessionStorage;\ny = indexedDB.open(1);\nz = document . cookie;\n').map((u) => u.word), ['sessionStorage', 'indexedDB', 'document.cookie']);
  assert.deepEqual(uses('a\nb\nlocalStorage.clear();\n').map((u) => u.line), [3]);
});

test('src/ui/：localStorage などに触るのは storage.js だけ（取り出すことも含む）', () => {
  const files = jsFiles(UI_DIR);
  assert.ok(files.includes('storage.js'), 'src/ui/storage.js がある');
  assert.ok(files.length > 30, 'src/ui/ のファイルが読めている');
  const bad = [];
  for (const f of files) {
    if (f === 'storage.js') continue;
    for (const u of uses(fs.readFileSync(path.join(UI_DIR, f), 'utf8'))) bad.push(`src/ui/${f}:${u.line} の ${u.word}`);
  }
  assert.deepEqual(bad, [], 'localStorage に触るのは src/ui/storage.js だけ（Dopa.ui.storage を通す）');
});

test('src/engine/：localStorage などに触らない', () => {
  const bad = [];
  for (const f of jsFiles(ENGINE_DIR)) {
    for (const u of uses(fs.readFileSync(path.join(ENGINE_DIR, f), 'utf8'))) bad.push(`src/engine/${f}:${u.line} の ${u.word}`);
  }
  assert.deepEqual(bad, []);
});

test('storage.js：ページの localStorage を取り出すのは1か所で、try の中（取り出すだけで例外を投げる設定でも遊べる）', () => {
  const code = strip(fs.readFileSync(path.join(UI_DIR, 'storage.js'), 'utf8'));
  const found = uses(fs.readFileSync(path.join(UI_DIR, 'storage.js'), 'utf8'));
  assert.deepEqual(found.map((u) => u.word), ['localStorage'], 'localStorage を取り出す所が1つだけ');
  const at = code.search(/\bglobal\s*\.\s*localStorage\b/);
  assert.ok(at >= 0, 'global.localStorage の取り出しがある');
  // その取り出しを含む関数の頭から取り出しまでに try { があり、取り出しのあとに catch がある
  const head = code.slice(code.lastIndexOf('function', at), at);
  const tail = code.slice(at, at + 200);
  assert.match(head, /\btry\s*\{/, '取り出しの前に try { がある');
  assert.match(tail, /\}\s*catch\b/, '取り出しのあとに catch がある');
  // 本物の localStorage に読み書きする口（getItem・setItem・removeItem）は、取り出した s を通す pageStorage の中だけ
  const calls = [...code.matchAll(/\b(\w+)\s*\.\s*(getItem|setItem|removeItem)\s*\(/g)].map((m) => `${m[1]}.${m[2]}`);
  for (const c of calls) assert.ok(/^(s|backend|pageMemory|localBackend)\./.test(c), `想定外の読み書き ${c}`);
});
