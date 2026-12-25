#!/usr/bin/env node
// 静的チェック。dist/index.html と src/ を検査して、結果を表で出す。
// Node.js の標準機能だけを使う。ネットワークには出ない。
//
// 使い方:
//   node tools/check.mjs                  既定（dist/index.html と src/）
//   node tools/check.mjs --dist PATH      検査する本番の1枚の場所（既定 dist/index.html）
//   node tools/check.mjs --test-dist PATH 検査用の1枚の場所（既定は --dist と同じディレクトリの index.test.html。なければ検査しない）
//   node tools/check.mjs --src DIR        検査するソースの場所（既定 src/）
//   node tools/check.mjs --no-src         src/ の検査をしない
//   node tools/check.mjs --max-kb N       本番の1枚のサイズの上限（既定 700）
//   node tools/check.mjs --max-test-kb N  検査用の1枚のサイズの見張り（既定 1200）
//   node tools/check.mjs --list-words     禁止語（と画面に出さない傷病名）の一覧を出して終わる
//   node tools/check.mjs --help
//
// 終了コード: 0 全部合格 / 1 1つでも不合格 / 2 引数の誤りなど道具の失敗
//
// 検査（CLAUDE.md の「成果物の中に http:// や https:// の参照を入れない」、計画書の品質ゲート）
//   本番 dist/index.html  : 本番が1枚で完結している（dist/ は index.html と検査用の index.test.html だけ）/
//                           別ファイルを参照しない / 外部URLがない / 通信APIがない / 700KB以下 / viewport / 禁止語 / 傷病名がない
//   検査用 dist/index.test.html（自己テスト入りの1枚。あるときだけ）:
//                           別ファイルを参照しない / 外部URLがない / 通信APIがない / viewport / 禁止語 / 傷病名がない
//                           サイズは 700KB ではなく、見張りの上限（既定 1200KB）を当てる（理由は下の DEFAULT_MAX_TEST_KB）
//   src : 外部URLがない / 別ファイルを参照しない（html と css）/ 禁止語がない
//
// 禁止語の考え方: 実在の統括団体・認定団体・興行・会場・ジム・ボクサーの名前、既存のボクシングゲームや漫画の
// 作品名と技名は使わない。階級名（フライ級など）とパンチの一般名（ジャブなど）は競技の一般名詞なので使う。
// 日常語と衝突する語（人名の姓、カタカナの一般語）は、誤検知が少なくなるようフルネームや固有の形だけに絞る。
// 禁止語を足すときは FORBIDDEN の該当グループに入れ、tests/static/ の「誤検知しない語」の例も見直す。

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_DIST = join(ROOT, 'dist', 'index.html');
const DEFAULT_SRC = join(ROOT, 'src');
const DEFAULT_MAX_KB = 700; // 1KB = 1024 バイト。本番の1枚（遊ぶ人に届けるもの）だけに当てる（dopa-yakyu D-072 と同じ 700KB から始める）
const TEST_NAME = 'index.test.html'; // 検査用の1枚（tools/build.mjs が dist/ に並べて出す）
// 検査用の1枚には 700KB の上限を当てない。
// 検査用は本番の1枚に自己テスト（src/ui/selftest*.js）を足したもので、遊ぶ人に届けるものではなく、
// 自己テストが増えるたびに大きくなる。700KB を当てると、本番の予算を自己テストが食う形になり、
// 本番が余裕でも検査用の1枚の増加で落ちる。本番の大きさの守りは本番の1枚の 700KB だけで行う。
// ただし際限なく太るのは見張りたいので、大きな上限（本番の上限の約1.7倍）を別に当てる。
// 超えたら、検査用に余計なものが入っていないか（自己テスト以外が混ざっていないか）を疑う。
// 1024KB から 1200KB にした理由（T-703。PO の決定 D-188 の (1)）：検査用は遊ぶ人に届かない1枚で、
// M7（実機の意見の直し）で自己テストが +45〜80KB 増える見込みで、1024KB のままでは収まらない。
// 本番の1枚の上限 700KB は変えていない
const DEFAULT_MAX_TEST_KB = 1200; // 1228800 バイト
const MAX_LISTED = 12; // 検査ごとに詳しく並べる違反の数

// ---------------------------------------------------------------------------
// 禁止語。pattern は正規表現の文字列（NFKC に正規化した行に、大文字小文字を区別せず当てる）
// ---------------------------------------------------------------------------
const FORBIDDEN = [
  {
    group: '実在の統括団体・認定団体',
    words: [
      { pattern: '\\bWBA\\b' },
      { pattern: '\\bWBC\\b' },
      { pattern: '\\bIBF\\b' },
      { pattern: '\\bWBO\\b' },
      { pattern: '\\bIBO\\b' },
      { pattern: '\\bOPBF\\b' },
      { pattern: '\\bJBC\\b' },
      { pattern: '\\bAIBA\\b' },
      { pattern: '\\bJPBA\\b' },
      { pattern: '日本ボクシングコミッション' },
      { pattern: '日本プロボクシング協会' },
      { pattern: '日本ボクシング連盟' },
      { pattern: '東洋太平洋' }, // 本作の架空の王座は「環太平洋王座」
      { pattern: '世界ボクシング協会' },
      { pattern: '世界ボクシング評議会' },
      { pattern: '世界ボクシング機構' },
      { pattern: '国際ボクシング連盟' },
    ],
  },
  {
    group: '実在の王座・タイトルの呼び名',
    words: [
      { pattern: '日本王座' }, // 本作の架空の王座は「国内王座」
      { pattern: '日本王者' },
      { pattern: '日本タイトル' },
      { pattern: '日本ランキング' }, // 本作では「国内ランキング」
      { pattern: '暫定王座' },
      { pattern: 'スーパー王者' },
      { pattern: '[四4]団体統一' },
    ],
  },
  {
    group: '実在の大会・興行・会場',
    words: [
      { pattern: 'インターハイ' }, // 本作の架空のアマ大会は「拳聖旗」「若鷲杯」
      { pattern: '全国高等学校総合体育大会' },
      { pattern: '国民体育大会' },
      { pattern: '国民スポーツ大会' },
      { pattern: '全国高等学校ボクシング' },
      { pattern: '全国高校ボクシング' },
      { pattern: '選抜ボクシング' },
      { pattern: '後楽園ホール' },
      { pattern: '国技館' },
      { pattern: '日本武道館' },
      { pattern: '東京ドーム' },
      { pattern: '横浜アリーナ' },
      { pattern: 'さいたまスーパーアリーナ' },
      { pattern: '有明(?:アリーナ|コロシアム)' },
      { pattern: 'エディオンアリーナ' },
      { pattern: '大阪府立体育会館' },
      { pattern: 'ダイヤモンドグローブ' },
      { pattern: '全日本新人王' },
    ],
  },
  {
    group: '実在のボクシングジム・プロモーター',
    words: [
      { pattern: '帝拳' },
      { pattern: '協栄' },
      { pattern: '角海老' },
      { pattern: '三迫' },
      { pattern: 'ワタナベ(?:ジム|ボクシング)' },
      { pattern: '大橋(?:ジム|ボクシング)' },
      { pattern: '八王子中屋' },
      { pattern: '横浜光(?:ジム)?' },
      { pattern: '花形(?:ジム|ボクシング)' },
      { pattern: '真正(?:ジム|ボクシング)' },
      { pattern: '伴流' },
      { pattern: '畑中(?:ジム|ボクシング)' },
      { pattern: 'トップランク' },
      { pattern: 'マッチルーム' },
      { pattern: 'ゴールデンボーイ' },
    ],
  },
  {
    group: '実在のボクサー（日本）',
    words: [
      { pattern: '井上尚弥' },
      { pattern: '井上拓真' },
      { pattern: '村田諒太' },
      { pattern: '山中慎介' },
      { pattern: '内山高志' },
      { pattern: '長谷川穂積' },
      { pattern: '西岡利晃' },
      { pattern: '亀田興毅' },
      { pattern: '亀田大毅' },
      { pattern: '亀田和毅' },
      { pattern: '具志堅用高' },
      { pattern: '辰吉丈一郎' },
      { pattern: '竹原慎二' },
      { pattern: '畑山隆則' },
      { pattern: '川島郭志' },
      { pattern: '徳山昌守' },
      { pattern: '渡嘉敷勝男' },
      { pattern: 'ファイティング原田' },
      { pattern: '白井義男' },
      { pattern: '大橋秀行' },
      { pattern: '鬼塚勝也' },
      { pattern: '比嘉大吾' },
      { pattern: '田中恒成' },
      { pattern: '寺地拳四朗' },
      { pattern: '中谷潤人' },
      { pattern: '井岡一翔' },
      { pattern: '井岡弘樹' },
      { pattern: '八重樫東' },
      { pattern: '木村翔' },
      { pattern: '那須川天心' },
      { pattern: 'ピストン堀口' },
      { pattern: '海老原博幸' },
      { pattern: 'ガッツ石松' },
      { pattern: '柴田国明' },
      { pattern: '輪島功一' },
    ],
  },
  {
    group: '実在のボクサー（海外）',
    words: [
      { pattern: 'モハメド・?アリ' },
      { pattern: 'マイク・?タイソン' },
      { pattern: '(?<![ァ-ヶー])タイソン(?![ァ-ヶー])' },
      { pattern: 'メイウェザー' },
      { pattern: 'パッキャオ' },
      { pattern: 'デラホーヤ' },
      { pattern: 'ゴロフキン' },
      { pattern: 'カネロ' },
      { pattern: 'ロマチェンコ' },
      { pattern: 'クロフォード' },
      { pattern: 'フューリー' },
      { pattern: 'ジョシュア' },
      { pattern: 'ウシク' },
      { pattern: 'フレージャー' },
      { pattern: 'フォアマン' },
      { pattern: 'ハグラー' },
      { pattern: 'ヘンリー・?アームストロング' },
      { pattern: 'シュガー・?レイ' },
      { pattern: 'ロイ・?ジョーンズ' },
      { pattern: 'ホリフィールド' },
      { pattern: 'レノックス・?ルイス' },
      { pattern: 'チャベス' },
      { pattern: 'ハメド' },
      { pattern: 'ドネア' },
      { pattern: 'リゴンドー' },
      { pattern: 'エストラーダ' },
      { pattern: 'ロマゴン' },
    ],
  },
  {
    group: '既存のボクシングゲーム・漫画・映画の作品名',
    words: [
      { pattern: 'はじめの一歩' },
      { pattern: 'あしたのジョー' },
      { pattern: 'リクドウ' },
      { pattern: 'ロッキー(?!山)' },
      { pattern: 'クリード' },
      { pattern: 'パンチアウト' },
      { pattern: 'punch-?out' },
      { pattern: 'ファイトナイト' },
      { pattern: 'fight ?night' },
      { pattern: "ボクサーズロード" },
      { pattern: "boxer'?s ?road" },
      { pattern: 'アンディスピューテッド' },
      { pattern: 'undisputed' },
      { pattern: 'esports boxing club' },
      { pattern: 'ホットブラッド' },
      { pattern: 'ビクトリーボクシング' },
      { pattern: 'リングサイドストーリー' },
    ],
  },
  {
    group: '既存の作品の技名・能力名',
    words: [
      { pattern: 'デンプシーロール' },
      { pattern: 'ガゼルパンチ' },
      { pattern: 'ホワイトファング' },
      { pattern: 'ジョルトカウンター' },
      { pattern: 'ヒットマンスタイル' },
      { pattern: '幻の左' },
      { pattern: 'クロスカウンター' },
      { pattern: 'トリプルアッパー' },
      { pattern: 'ランダムスマッシュ' },
      { pattern: '必殺のカウンター' },
      // 日常語と衝突する語は、能力名の書き方（記号付き）だけを禁止する
      { pattern: '(?:根性|闘志|精密|一撃|連打|回復|タフ|石の拳)[○◎〇×△]' },
    ],
  },
  {
    group: '実在の用具・放送のブランド',
    words: [
      { pattern: 'エバーラスト' },
      { pattern: '\\bEverlast\\b' },
      { pattern: 'レイジェス' },
      { pattern: 'クレイトス' },
      { pattern: 'ダイヤモンドパイル' },
      { pattern: 'エキサイトマッチ' },
      { pattern: 'ボクシングビート' },
      { pattern: 'ワールドボクシング' },
    ],
  },
];

// 具体的な傷病名（企画書「怪我」の節。ユーザーの決定、2026-12-08）。怪我は画面では
// 重さの言い方と「ドクターストップ」だけを出し、医学的な傷病名は成果物に入れない。
// 「骨折」「打撲」「肋骨」は、部位の言い方（もとの config.injury.labels）を M6 の T-603 で消したので足した（M6 の回20）。
// 内部の識別子（severe・eyeInjury など）とコメント（minify で消える）は対象外。
// 自己テストでこの一覧を持つときは、この検査に引っかからないよう文字コード（\u）で書く
const INJURY_NAMES = ['網膜剥離', '急性硬膜下血腫', '硬膜下', '脳出血', '脳損傷', '失明', '眼底', 'パンチドランカー', '骨折', '打撲', '肋骨'];
const INJURY_NAMES_RE = new RegExp(INJURY_NAMES.join('|'), 'u');

const FORBIDDEN_COMPILED = FORBIDDEN.flatMap((g) =>
  g.words.map((w) => ({ group: g.group, source: w.pattern, re: new RegExp(w.pattern, 'iu') })),
);

// ---------------------------------------------------------------------------
// 共通の道具
// ---------------------------------------------------------------------------
const rel = (p) => {
  const r = relative(ROOT, p).split(sep).join('/');
  return r.startsWith('..') ? p : r || '.'; // リポジトリの外はそのまま出す
};

// 位置（文字の番号）から行番号（1始まり）を返す関数を作る
function lineIndex(text) {
  const starts = [0];
  for (let i = 0; i < text.length; i++) if (text.charCodeAt(i) === 10) starts.push(i + 1);
  return (pos) => {
    let lo = 0;
    let hi = starts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (starts[mid] <= pos) lo = mid;
      else hi = mid - 1;
    }
    return lo + 1;
  };
}

function snippet(s, max = 60) {
  const t = s.replace(/\s+/g, ' ').trim();
  return t.length > max ? t.slice(0, max) + '…' : t;
}

function readTextOrNull(path) {
  try {
    return readFileSync(path, 'utf8');
  } catch {
    return null;
  }
}

// src/ 以下のファイルを集める（node_modules と . で始まるものは除く）
function listFilesRecursive(dir) {
  const out = [];
  if (!existsSync(dir)) return out;
  const walk = (d) => {
    for (const name of readdirSync(d).sort()) {
      if (name === 'node_modules' || name.startsWith('.')) continue;
      const p = join(d, name);
      if (statSync(p).isDirectory()) walk(p);
      else out.push(p);
    }
  };
  walk(dir);
  return out;
}

const TEXT_EXT = /\.(html?|css|js|mjs|cjs|json|svg|txt|md)$/i;

// ---------------------------------------------------------------------------
// 検査の本体。どれも { problems: [{ where, what }] } を返す。problems が空なら合格
// ---------------------------------------------------------------------------

// 外部URL: scheme:// （http, https, ws, ftp, file など）と、// で始まるホスト名
const RE_SCHEME_URL = /\b[a-z][a-z0-9+.-]*:\/\/[^\s'"<>)]*/gi;
const RE_PROTOCOL_RELATIVE = /(?<![:\w/\\.])\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)+[^\s'"<>)]*/gi;
// 許可する URL（名前空間など）。CLAUDE.md は http:// を一切禁じているので、既定は空。
// 増やすときはPOの判断を decisions.md に残してから足す
const ALLOWED_URLS = [];

function findExternalUrls(text, label) {
  const problems = [];
  const lineOf = lineIndex(text);
  for (const re of [RE_SCHEME_URL, RE_PROTOCOL_RELATIVE]) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(text))) {
      if (ALLOWED_URLS.includes(m[0])) continue;
      problems.push({ where: `${label}:${lineOf(m.index)}`, what: snippet(m[0]) });
    }
  }
  return problems;
}

const REF_ATTRS = new Set(['src', 'href', 'srcset', 'data', 'poster', 'action', 'formaction', 'xlink:href', 'background', 'manifest', 'ping']);

// 属性の値が、別ファイルを指していないか。data: とページ内（#）は許す
function isLocalOnly(value) {
  const v = value.trim();
  return v === '' || /^data:/i.test(v) || v.startsWith('#');
}

// srcset は「URL 幅, URL 幅」の並び。URL の部分をすべて確かめる
function srcsetUrls(value) {
  return value
    .split(',')
    .map((s) => s.trim().split(/\s+/)[0])
    .filter(Boolean);
}

// HTML の中で、別ファイルを読み込む記述を探す。
// script と style の中身と HTML コメントは、タグの検査から外して別に調べる
function findFileRefsInHtml(html, label) {
  const problems = [];
  const lineOf = lineIndex(html);

  // script / style の中身と、コメントを、同じ長さの空白にして位置（行番号）を保つ
  const blank = (s) => s.replace(/[^\n]/g, ' ');
  let markup = html.replace(/<!--[\s\S]*?-->/g, blank);
  markup = markup.replace(/(<(script|style)\b[^>]*>)([\s\S]*?)(<\/\2\s*>)/gi, (all, open, _tag, body, close) => open + blank(body) + close);

  const TAG = /<([a-zA-Z][\w:-]*)((?:\s+[^\s=>/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*\/?>/g;
  const ATTR = /([^\s=>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
  let m;
  while ((m = TAG.exec(markup))) {
    const tag = m[1].toLowerCase();
    const attrs = new Map();
    let a;
    ATTR.lastIndex = 0;
    while ((a = ATTR.exec(m[2]))) {
      const value = a[2] ?? a[3] ?? a[4] ?? '';
      attrs.set(a[1].toLowerCase(), value);
    }
    const at = `${label}:${lineOf(m.index)}`;
    for (const [name, value] of attrs) {
      if (REF_ATTRS.has(name)) {
        const urls = name === 'srcset' ? srcsetUrls(value) : [value];
        for (const u of urls) {
          if (!isLocalOnly(u)) problems.push({ where: at, what: `<${tag} ${name}="${snippet(u, 50)}">` });
        }
      }
      if (name === 'style') problems.push(...findFileRefsInCss(value, at));
    }
    if (tag === 'meta' && (attrs.get('http-equiv') || '').toLowerCase() === 'refresh') {
      problems.push({ where: at, what: '<meta http-equiv="refresh">' });
    }
  }

  // <style> の中身
  const STYLE = /<style\b[^>]*>([\s\S]*?)<\/style\s*>/gi;
  const withoutComments = html.replace(/<!--[\s\S]*?-->/g, blank);
  while ((m = STYLE.exec(withoutComments))) {
    const bodyStart = m.index + m[0].indexOf('>') + 1;
    for (const p of findFileRefsInCss(m[1], label, (pos) => lineOf(bodyStart + pos))) problems.push(p);
  }
  return problems;
}

// CSS の @import と url()。data: と #（SVG の参照）は許す
function findFileRefsInCss(css, label, lineAt) {
  const problems = [];
  const lineOf = lineAt || (() => null);
  const where = (pos) => {
    const line = lineOf(pos);
    return line === null ? label : `${label.replace(/:\d+$/, '')}:${line}`;
  };
  const noComments = css.replace(/\/\*[\s\S]*?\*\//g, (s) => s.replace(/[^\n]/g, ' '));
  let m;
  const IMPORT = /@import\b[^;]*/gi;
  while ((m = IMPORT.exec(noComments))) problems.push({ where: where(m.index), what: snippet(m[0]) });
  const URL_FN = /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*?))\s*\)/gi;
  while ((m = URL_FN.exec(noComments))) {
    const value = m[1] ?? m[2] ?? m[3] ?? '';
    if (!isLocalOnly(value)) problems.push({ where: where(m.index), what: `url(${snippet(value, 50)})` });
  }
  return problems;
}

// JavaScript の通信API。ファイルを直接開く前提なので、使うと外部か別ファイルに触ることになる
const NETWORK_APIS = [
  /\bfetch\s*\(/,
  /\bXMLHttpRequest\b/,
  /\bWebSocket\b/,
  /\bEventSource\b/,
  /\bsendBeacon\b/,
  /\bimportScripts\b/,
  /\bimport\s*\(/,
  /\bnew\s+(?:Shared)?Worker\s*\(/,
  /\bserviceWorker\b/,
];

function findNetworkApis(html, label) {
  const problems = [];
  const lineOf = lineIndex(html);
  const SCRIPT = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;
  let m;
  while ((m = SCRIPT.exec(html))) {
    const bodyStart = m.index + m[0].indexOf('>') + 1;
    const body = m[2];
    for (const re of NETWORK_APIS) {
      const g = new RegExp(re.source, 'g');
      let h;
      while ((h = g.exec(body))) {
        problems.push({ where: `${label}:${lineOf(bodyStart + h.index)}`, what: snippet(h[0]) });
      }
    }
  }
  return problems;
}

function findForbiddenWords(text, label) {
  const problems = [];
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].normalize('NFKC');
    for (const f of FORBIDDEN_COMPILED) {
      const m = f.re.exec(line);
      if (m) problems.push({ where: `${label}:${i + 1}`, what: `「${m[0]}」（${f.group}）` });
    }
  }
  return problems;
}

function findInjuryNames(text, label) {
  const problems = [];
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].normalize('NFKC');
    const g = new RegExp(INJURY_NAMES_RE.source, 'gu');
    let m;
    while ((m = g.exec(line))) problems.push({ where: `${label}:${i + 1}`, what: `「${m[0]}」（傷病名。画面には重さの言い方と「ドクターストップ」だけを出す）` });
  }
  return problems;
}

function hasViewport(html) {
  const metas = html.match(/<meta\b[^>]*>/gi) || [];
  for (const tag of metas) {
    const name = /\bname\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(tag);
    if (!name || (name[1] ?? name[2] ?? name[3]).toLowerCase() !== 'viewport') continue;
    const content = /\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(tag);
    const value = content ? (content[1] ?? content[2] ?? content[3]) : '';
    if (/width\s*=\s*device-width/i.test(value)) return { ok: true, detail: value };
    return { ok: false, detail: `viewport の content に width=device-width がありません: "${value}"` };
  }
  return { ok: false, detail: '<meta name="viewport"> がありません' };
}

// ---------------------------------------------------------------------------
// 実行
// ---------------------------------------------------------------------------
function parseArgs(argv) {
  const opts = { dist: DEFAULT_DIST, testDist: null, src: DEFAULT_SRC, maxKb: DEFAULT_MAX_KB, maxTestKb: DEFAULT_MAX_TEST_KB, help: false, listWords: false };
  for (let i = 0; i < argv.length; i++) {
    let arg = argv[i];
    let value = null;
    const eq = arg.indexOf('=');
    if (arg.startsWith('--') && eq !== -1) {
      value = arg.slice(eq + 1);
      arg = arg.slice(0, eq);
    }
    const takeValue = () => {
      if (value !== null) return value;
      if (i + 1 >= argv.length) throw new Error(`${arg} には値が要ります`);
      return argv[++i];
    };
    if (arg === '--help' || arg === '-h') opts.help = true;
    else if (arg === '--list-words') opts.listWords = true;
    else if (arg === '--no-src') opts.src = null;
    else if (arg === '--dist') opts.dist = resolve(takeValue());
    else if (arg === '--test-dist') opts.testDist = resolve(takeValue());
    else if (arg === '--src') opts.src = resolve(takeValue());
    else if (arg === '--max-kb') {
      const v = Number(takeValue());
      if (!Number.isFinite(v) || v <= 0) throw new Error('--max-kb は正の数にしてください');
      opts.maxKb = v;
    } else if (arg === '--max-test-kb') {
      const v = Number(takeValue());
      if (!Number.isFinite(v) || v <= 0) throw new Error('--max-test-kb は正の数にしてください');
      opts.maxTestKb = v;
    } else throw new Error(`知らないオプションです: ${arg}`);
  }
  return opts;
}

function usage() {
  console.log(
    [
      '使い方: node tools/check.mjs [--dist PATH] [--test-dist PATH] [--src DIR | --no-src] [--max-kb N] [--max-test-kb N] [--list-words]',
      '  既定は dist/index.html（本番）と dist/index.test.html（検査用。あれば）と src/ を検査します。1つでも不合格なら終了コード1。',
    ].join('\n'),
  );
}

function cellWidth(s) {
  let w = 0;
  for (const ch of s) w += /[ᄀ-ᅟ⺀-꓏가-힣豈-﫿︰-﹏＀-｠￠-￦]/.test(ch) ? 2 : 1;
  return w;
}

function printTable(head, rows) {
  const widths = head.map((h, i) => Math.max(cellWidth(h), ...rows.map((r) => cellWidth(r[i]))));
  const line = (cells) => '| ' + cells.map((c, i) => c + ' '.repeat(widths[i] - cellWidth(c))).join(' | ') + ' |';
  console.log(line(head));
  console.log('|' + widths.map((w) => '-'.repeat(w + 2)).join('|') + '|');
  for (const r of rows) console.log(line(r));
}

function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (e) {
    console.error(`引数の誤り: ${e.message}`);
    usage();
    return 2;
  }
  if (opts.help) {
    usage();
    return 0;
  }
  if (opts.listWords) {
    for (const g of FORBIDDEN) {
      console.log(`## ${g.group}`);
      for (const w of g.words) console.log(`  ${w.pattern}`);
    }
    console.log('## 画面に出さない傷病名（dist の2枚のみ）');
    for (const w of INJURY_NAMES) console.log(`  ${w}`);
    return 0;
  }

  const rows = []; // [検査, 結果, 詳細]
  const details = []; // 不合格の検査の違反の一覧

  function record(name, target, problems, okDetail, failSummary) {
    const ok = problems.length === 0;
    rows.push([name, target, ok ? '合格' : '不合格', ok ? okDetail : failSummary || `${problems.length}件`]);
    if (!ok) details.push({ name, target, problems });
  }

  // ---- dist ----
  // 本番の1枚と検査用の1枚に共通の検査（検査用も同じソースから出るので、同じ守りを当てる）
  function checkCommon(html, label) {
    record('別ファイルを参照しない（src/href/@import/url）', label, findFileRefsInHtml(html, label), 'なし');
    record('外部URLがない（http:// https:// // ホスト）', label, findExternalUrls(html, label), 'なし');
    record('通信APIを使わない（fetch など）', label, findNetworkApis(html, label), 'なし');
    const vp = hasViewport(html);
    record('viewport の指定がある', label, vp.ok ? [] : [{ where: label, what: vp.detail }], vp.detail, vp.detail);
    record('禁止語がない', label, findForbiddenWords(html, label), `${FORBIDDEN_COMPILED.length}パターン`);
    record('傷病名がない（網膜剥離・硬膜下・失明・骨折など）', label, findInjuryNames(html, label), `${INJURY_NAMES.length}語`);
  }

  function checkSize(name, html, label, kb) {
    const bytes = Buffer.byteLength(html, 'utf8');
    const sizeText = `${bytes} バイト（${(bytes / 1024).toFixed(1)} KB / 上限 ${kb} KB）`;
    record(name, label, bytes > Math.round(kb * 1024) ? [{ where: label, what: sizeText }] : [], sizeText, sizeText);
  }

  const distLabel = rel(opts.dist);
  const html = existsSync(opts.dist) ? readTextOrNull(opts.dist) : null;
  if (html === null) {
    record('成果物がある', distLabel, [{ where: distLabel, what: 'ファイルがありません（先に node tools/build.mjs）' }], '', 'ファイルなし');
  } else {
    record('成果物がある', distLabel, [], 'あり');

    // 本番が1枚で完結している：dist/ にあってよいのは、本番の1枚と、検査用の1枚（index.test.html）だけ。
    // 本番の1枚が別ファイルを参照しないことは、下の「別ファイルを参照しない」で確かめる
    const distDir = dirname(opts.dist);
    const testPath = opts.testDist || join(distDir, TEST_NAME);
    const allowed = new Set([opts.dist, testPath]);
    const others = readdirSync(distDir).filter((n) => !allowed.has(join(distDir, n)));
    record(
      '本番が1枚で完結する（dist/ は index.html と検査用の index.test.html だけ）',
      rel(distDir) + '/',
      others.map((n) => ({ where: rel(join(distDir, n)), what: 'index.html と index.test.html 以外のファイル' })),
      'index.html（と検査用の index.test.html）だけ',
    );

    checkCommon(html, distLabel);
    checkSize(`本番のサイズが ${opts.maxKb}KB 以下`, html, distLabel, opts.maxKb);

    // 検査用の1枚（自己テスト入り）。ビルドしていなければ検査しない（git に入らない生成物なので）
    const testLabel = rel(testPath);
    const testHtml = existsSync(testPath) ? readTextOrNull(testPath) : null;
    if (testHtml === null) {
      record('検査用の1枚', testLabel, [], 'なし（検査しない。node tools/build.mjs で出る）');
    } else {
      checkCommon(testHtml, testLabel);
      checkSize(`検査用のサイズが見張りの ${opts.maxTestKb}KB 以下`, testHtml, testLabel, opts.maxTestKb);
    }
  }

  // ---- src ----
  if (opts.src) {
    const srcLabel = rel(opts.src) + '/';
    if (!existsSync(opts.src)) {
      record('ソースがある', srcLabel, [{ where: srcLabel, what: 'ディレクトリがありません' }], '', 'なし');
    } else {
      const files = listFilesRecursive(opts.src).filter((p) => TEXT_EXT.test(p));
      const urlProblems = [];
      const refProblems = [];
      const wordProblems = [];
      for (const file of files) {
        const text = readTextOrNull(file);
        if (text === null) continue;
        const label = rel(file);
        urlProblems.push(...findExternalUrls(text, label));
        wordProblems.push(...findForbiddenWords(text, label));
        if (/\.html?$/i.test(file)) refProblems.push(...findFileRefsInHtml(text, label));
        else if (/\.css$/i.test(file)) refProblems.push(...findFileRefsInCss(text, label, lineIndex(text)));
      }
      record('外部URLがない', srcLabel, urlProblems, `${files.length}ファイル`);
      record('別ファイルを参照しない（html と css）', srcLabel, refProblems, `${files.length}ファイル`);
      record('禁止語がない', srcLabel, wordProblems, `${files.length}ファイル`);
    }
  }

  console.log('ドパ拳 静的チェック');
  printTable(['検査', '対象', '結果', '詳細'], rows);
  for (const d of details) {
    console.log('');
    console.log(`不合格: ${d.name}（${d.target}）`);
    for (const p of d.problems.slice(0, MAX_LISTED)) console.log(`  - ${p.where}  ${p.what}`);
    if (d.problems.length > MAX_LISTED) console.log(`  ... ほか${d.problems.length - MAX_LISTED}件`);
  }

  const failed = rows.filter((r) => r[2] !== '合格').length;
  console.log('');
  console.log(failed === 0 ? `結果: 全${rows.length}項目に合格` : `結果: ${failed}項目が不合格（全${rows.length}項目）`);
  return failed === 0 ? 0 : 1;
}

process.exitCode = main();
