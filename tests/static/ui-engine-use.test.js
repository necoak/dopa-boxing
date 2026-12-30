'use strict';
// K5（docs/backlog.md M2「共通の完了条件」。T-203 の検証で足した。持ち主：qa）：
// `src/ui/` が使うエンジン側の名前は、docs/api.md 2節にあるものだけ。
//   - Dopa.engine の create・apply・view・actions・suggestName・forecast（移籍の見込み。7節 E60。D-201）
//   - Dopa.config の読み取り
//   - Dopa.save
//   - Dopa.ui（画面の側の名前空間。自分自身）
// エンジンの内部（Dopa.gym・Dopa.career・Dopa.senior・Dopa.fight・Dopa.util・Dopa.rng・Dopa.sim など）は呼ばない。
// 例外は1つだけ（D-095 (1)。docs/api.md 2節の表と9節「?sim の画面」）：`src/ui/screen-sim.js` だけが
// Dopa.sim.many と Dopa.sim.stats を使ってよい（?sim の画面が同じ多数回の自動プレイを回すため）。
// ほかのファイル、Dopa.sim のほかの口（playOne・topShare など）、Dopa.sim の取り出し・別名は許さない。
// 内部の評価の点数（view.career.evaluation。D-053 (2)）は、view に残っていても画面は読まない（企画書 U9）。
//
// 見るのは、コメントと文字列を除いたコード。`Dopa` を変数に取り出して別名で呼ぶ形（const { gym } = Dopa など）も、
// 「`Dopa` のあとに .名前 が続かない」ものとして落とす。確率・判定・倍率・合計を画面で計算し直していないか、
// 画面に数を書いていないか（K5 の後半）は、機械では見切れないので、qa が差分を読んで判定する。

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..', '..');
const UI_DIR = path.join(ROOT, 'src', 'ui');

const ALLOWED_DOPA = ['ui', 'engine', 'config', 'save'];
const ALLOWED_ENGINE = ['create', 'apply', 'view', 'actions', 'suggestName', 'forecast'];
const FORBIDDEN_FIELDS = ['evaluation'];
// ファイルごとに足して許す Dopa.sim の口（D-095 (1)）。ここに書いたファイルの、書いた口だけ
const SIM_ALLOWED = { 'screen-sim.js': ['many', 'stats'] };

// コメントと文字列の中身を空白にする（行の数は変えない）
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
      // テンプレート文字列：${ } の中のコードは見る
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

// 1つのファイルの問題を文字列の配列で返す（空なら合格）
function problems(src, fileName) {
  const simAllowed = SIM_ALLOWED[fileName] || [];
  const code = strip(src)
    // どのファイルにもある「名前空間を作る」定型は、Dopa を変数に取り出すだけなので許す
    .replace(/\b(?:const|let|var)\s+Dopa\s*=\s*\(\s*(?:global|globalThis)\.Dopa\s*=\s*(?:global|globalThis)\.Dopa\s*\|\|\s*\{\s*\}\s*\)/g, 'const DOPA_NS');
  const found = [];
  const line = (idx) => code.slice(0, idx).split('\n').length;

  // 1. Dopa のあとに許した名前が続く（globalThis.Dopa、global.Dopa も同じ）。`Dopa` だけ、`Dopa[…]`、別名への取り出しは落とす
  for (const m of code.matchAll(/\bDopa\b(\s*\.\s*(\w+)(?:\s*\.\s*(\w+))?)?/g)) {
    if (!m[2]) found.push(`${line(m.index)}行目：Dopa を名前を付けずに使っている（取り出し・添字・引数渡しは約束の外）`);
    else if (m[2] === 'sim' && simAllowed.length) {
      // 許したファイルでも、許した口を呼ぶ形（Dopa.sim.many・Dopa.sim.stats）だけ。取り出し（const s = Dopa.sim）や別の口は落とす
      if (!m[3] || !simAllowed.includes(m[3])) found.push(`${line(m.index)}行目：Dopa.sim${m[3] ? '.' + m[3] : ''}（このファイルで使ってよい Dopa.sim の口は ${simAllowed.join('・')} だけ）`);
    } else if (!ALLOWED_DOPA.includes(m[2])) found.push(`${line(m.index)}行目：Dopa.${m[2]}（エンジンの内部。使ってよいのは ${ALLOWED_DOPA.join('・')} だけ）`);
  }

  // 2. Dopa.engine の使い方：呼ぶのは create・apply・view・actions・suggestName だけ
  //    （Dopa.engine.X と、engine() や Dopa.engine を入れた変数 X.名前）
  const aliases = new Set();
  for (const m of code.matchAll(/\b(?:const|let|var)\s+(\w+)\s*=\s*(?:engine\(\)|(?:(?:global|globalThis)\.)?Dopa\.engine)\s*[;,]/g)) aliases.add(m[1]);
  const heads = ['(?:(?:global|globalThis)\\.)?Dopa\\.engine', 'engine\\(\\)', ...[...aliases].map((a) => `\\b${a}`)];
  for (const h of heads) {
    for (const m of code.matchAll(new RegExp(`${h}\\s*\\.\\s*(\\w+)`, 'g'))) {
      if (!ALLOWED_ENGINE.includes(m[1])) found.push(`${line(m.index)}行目：エンジンの ${m[1]}（使ってよいのは ${ALLOWED_ENGINE.join('・')} だけ）`);
    }
  }

  // 3. エンジン・設定・保存を書き換えない（読むだけ）
  for (const m of code.matchAll(/\bDopa\.(?:engine|config|save|sim)\b[\w.\s]*[^=!<>]=(?!=)/g)) found.push(`${line(m.index)}行目：Dopa の約束の側を書き換えている`);

  // 4. 内部の評価の点数を読まない
  for (const f of FORBIDDEN_FIELDS) {
    for (const m of code.matchAll(new RegExp(`\\b${f}\\b`, 'g'))) found.push(`${line(m.index)}行目：${f}（内部の点数。画面は読まない）`);
  }
  return found;
}

const files = () => fs.readdirSync(UI_DIR).filter((n) => n.endsWith('.js')).sort();

test('K5：src/ui/ がエンジンの内部（Dopa.gym・career・senior・fight・util など）と evaluation を使っていない', () => {
  assert.ok(files().length >= 8, 'src/ui/ のファイルが読めていない');
  const bad = [];
  for (const name of files()) {
    for (const p of problems(fs.readFileSync(path.join(UI_DIR, name), 'utf8'), name)) bad.push(`src/ui/${name} ${p}`);
  }
  assert.deepEqual(bad, []);
});

// 検査そのものの対照：違反を入れたら必ず見つかる（検査が空振りしていないことを確かめる）
test('K5の検査の検出力：違反の例を全部見つけ、約束どおりの使い方は通す', () => {
  const header = "(function (global) {\n  const Dopa = (global.Dopa = global.Dopa || {});\n  const ui = (Dopa.ui = Dopa.ui || {});\n";
  const ok = [
    header + "  const s = Dopa.engine.create({ seed: 1 }); Dopa.engine.apply(s, a); Dopa.engine.view(s); Dopa.engine.actions(s); Dopa.engine.suggestName(s, 0);\n  const v = Dopa.config.modes; Dopa.save.parse('x');\n  // Dopa.gym.foo() はコメント\n  const t = 'Dopa.career.x と evaluation は文字列';\n})(globalThis);",
    "function engine() { return Dopa.engine; }\nconst e = engine();\ne.view(s); engine().apply(s, a);",
  ];
  for (const src of ok) assert.deepEqual(problems(src), [], src);

  const ng = [
    ['Dopa.gym.rank(x)', 'Dopa.gym'],
    ['Dopa.career.evaluate(s)', 'Dopa.career'],
    ['Dopa.senior.bonus()', 'Dopa.senior'],
    ['Dopa.fight.chance(a, b)', 'Dopa.fight'],
    ['Dopa.util.clamp(1, 2, 3)', 'Dopa.util'],
    ['globalThis.Dopa.rng.create(1)', 'Dopa.rng'],
    ['const { gym } = Dopa;', '名前を付けずに'],
    ["Dopa['gym'].x()", '名前を付けずに'],
    ['const D = Dopa; D.gym.x();', '名前を付けずに'],
    ['Dopa.engine.step(s)', 'エンジンの step'],
    ['Dopa.engine.internal.roll()', 'エンジンの internal'],
    ['function engine() { return Dopa.engine; }\nengine().rollDice(s)', 'エンジンの rollDice'],
    ['const e = Dopa.engine; e.rollDice(s);', 'エンジンの rollDice'],
    ['const x = view.career.evaluation;', 'evaluation'],
    ['Dopa.config.modes = [];', '書き換えている'],
    ['Dopa.engine.view = () => 1;', '書き換えている'],
  ];
  for (const [src, want] of ng) {
    const got = problems(src);
    assert.ok(got.some((g) => g.includes(want)), `見つからない：${src}\n  得た：${JSON.stringify(got)}`);
  }
});

// D-095 (1)：Dopa.sim の例外は screen-sim.js の many・stats だけ。ほかは落ちることを確かめる
test('K5の例外（D-095 (1)）：screen-sim.js だけが Dopa.sim.many・Dopa.sim.stats を使える', () => {
  const use = 'const rows = Dopa.sim.many({ n: 1 }); const s = Dopa.sim.stats(rows);';
  // 許す：screen-sim.js の many・stats
  assert.deepEqual(problems(use, 'screen-sim.js'), []);
  // 許さない：ほかのファイルは同じ書き方でも落ちる
  for (const name of ['screen-title.js', 'app.js', 'selftest-sim.js', 'storage.js', '']) {
    const got = problems(use, name);
    assert.ok(got.length === 2 && got.every((g) => g.includes('Dopa.sim')), `${name || '(名前なし)'} が通った：${JSON.stringify(got)}`);
  }
  // 許さない：screen-sim.js でも、ほかの口・取り出し・別名・書き換え
  const ng = [
    ['Dopa.sim.playOne({})', 'Dopa.sim.playOne'],
    ['Dopa.sim.topShare(rows, 0.1, f)', 'Dopa.sim.topShare'],
    ['const S = Dopa.sim; S.many({});', 'Dopa.sim（'],
    ['const { many } = Dopa.sim;', 'Dopa.sim（'],
    ["Dopa['sim'].many({})", '名前を付けずに'],
    ['const D = Dopa; D.sim.many({});', '名前を付けずに'],
    ['Dopa.sim.many = () => [];', '書き換えている'],
  ];
  for (const [src, want] of ng) {
    const got = problems(src, 'screen-sim.js');
    assert.ok(got.some((g) => g.includes(want)), `見つからない：${src}\n  得た：${JSON.stringify(got)}`);
  }
  // 例外の表は screen-sim.js の many・stats だけ（広げたら気づく）
  assert.deepEqual(SIM_ALLOWED, { 'screen-sim.js': ['many', 'stats'] });
});
