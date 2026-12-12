'use strict';
// T-221 の完了条件1（持ち主：qa）：画面（`src/ui/`）に、エンジンの config にある言葉の表を持たない（D-059）。
// 立場の名前・ひとこと・相手の言い方、★の項目の名前、階級の3つの違いの名前、特殊能力の種類の名前、
// 王座に届かなかった最高位の言い方、練習の★がないジムの言い方、〇〇の才の説明は、config から引く。
//
// 見るのは、`src/ui/*.js` の文字列リテラル（コメントは見ない）。config のこれらの言葉と「まるごと同じ」文字列があれば落ちる。
// 自己テスト（selftest-*.js）も対象：自己テストの中に言葉の表を写すと、同じ表どうしで比べて食い違いを拾えない（T-221 の完了条件3）。
// 言葉が読めなかったら、黙って合格にせず落ちる。

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..', '..');
const UI_DIR = path.join(ROOT, 'src', 'ui');

require(path.join(ROOT, 'src', 'engine', 'config.js'));
const config = globalThis.Dopa.config;

// コメントを飛ばして、文字列リテラル（'…' "…" `…`）の中身を配列で返す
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

// config の言葉（出どころの名前つき）。まるごと同じ文字列を画面に書いてはいけない
function words() {
  const w = new Map();
  const add = (where, s) => { if (typeof s === 'string' && s.length >= 2 && !w.has(s)) w.set(s, where); };
  for (const [k, v] of Object.entries(config.perks.kindLabels || {})) add('config.perks.kindLabels.' + k, v);
  for (const [k, v] of Object.entries(config.career.belowTitleLabels || {})) add('config.career.belowTitleLabels.' + k, v);
  for (const rank of ['ace', 'second', 'buried']) {
    const row = config.gymRank[rank] || {};
    for (const f of ['label', 'note', 'opponentLabel']) add(`config.gymRank.${rank}.${f}`, row[f]);
  }
  for (const s of config.gymStars || []) add('config.gymStars ' + s.key, s.label);
  for (const m of config.weightClassTraits || []) add('config.weightClassTraits ' + m.key, m.label);
  for (const g of config.gyms || []) add('config.gyms ' + g.key + ' の trainingNote', g.trainingNote);
  for (const p of config.perks.talents || []) add('config.perks.talents ' + p.key + ' の note', p.note);
  return w;
}

// 偶然に同じ文字になるだけで、言葉の表ではないもの（ファイルと文字列の組。理由つき）。増やすときは理由を書く
// （この検査は文字列リテラルが config の言葉と「まるごと同じ」ときだけ落とす。「うち${n}KO」のように、文の一部に単位として
//  含まれる書き方は、まるごと同じではないので ALLOW に足さない。T-209 の `うち${n}KO` はこの形で、検査の目を避けたのではなく
//  正しい書き方。単独の 'KO' を単位として使うときは、下の screen-seniors.js のように理由つきで足す）
const ALLOW = [
  ['screen-gym.js', '練習', '根性ジムの「練習 ×N」の行の見出し（★の項目の名前ではない）'],
  ['screen-seniors.js', 'KO', '戦績「N勝N敗N分 NKO」の単位'],
  ['selftest-seniors.js', 'KO', '戦績の単位（画面の文と突き合わせる期待値の一部）'],
  ['screen-seniors.js', '特殊能力', '先輩のカードの「特殊能力」欄の見出し（種類の名前ではない）'],
  ['selftest-gym.js', 'エース', '「エース N%・二番手以上 N%」の文に含まれるかの確認（indexOf）。立場の名前を引く表ではない'],
];
const allowed = (file, s) => ALLOW.some((a) => a[0] === file && a[1] === s);

function files() {
  return fs.readdirSync(UI_DIR).filter((f) => f.endsWith('.js'));
}

test('config の言葉が読めている（この検査が空振りしない）', () => {
  const w = words();
  assert.ok(w.size >= 20, `config の言葉が ${w.size} 個しか読めない`);
  for (const must of ['エース', '二番手', '埋もれ', '相手を選べる', '不利な相手', 'ふつうの相手', '国内ランカー', 'ランカーに届かず', '回復力次第', '毎期抽選', 'マッチメイク', '国内の層', '世界の壁', 'レア', 'マイナス']) {
    assert.ok(w.has(must), `config から「${must}」が読めない（config の書き方が変わった？）`);
  }
});

test('src/ui/ に、config にある言葉の表がない（文字列リテラルが config の言葉と同じにならない）', () => {
  const w = words();
  const found = [];
  for (const f of files()) {
    const src = fs.readFileSync(path.join(UI_DIR, f), 'utf8');
    for (const s of literals(src)) if (w.has(s) && !allowed(f, s)) found.push(`${f}：「${s}」（${w.get(s)} と同じ）`);
  }
  assert.deepEqual(found, [], '画面に言葉の表を持っている。config（view）から引く：\n' + found.join('\n'));
});

test('この検査の検出力：HEAD の T-207 までの画面にあった表を見つける', () => {
  const w = words();
  const bad = [
    "const RANK_LABELS = { ace: 'エース', second: '二番手', buried: '埋もれ' };",
    "const BEST_BELOW_TITLE = { ranked: '国内ランカー', none: 'ランカーに届かず' };",
    "const KIND_LABEL = { talent: '特殊能力', rare: 'レア', minus: 'マイナス' };",
    "const STAR_LABELS = { training: '練習', insight: '開花', matchmaking: 'マッチメイク', safety: '安全' };",
    "if (def && def.trainingByRecovery) return '回復力次第';",
    "{ key: 'depth', label: '国内の層' }",
    "if (bonus > 0) return '不利な相手';",
  ];
  for (const code of bad) {
    const hit = literals(code).some((s) => w.has(s));
    assert.ok(hit, `見つけられない：${code}`);
  }
  const ok = "const x = config.gymRank.ace.label; // 'エース' はコメント\nconst y = 'ジムでの立場は';";
  assert.equal(literals(ok).some((s) => w.has(s)), false);
});
