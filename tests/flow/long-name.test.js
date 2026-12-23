'use strict';
// 8文字の名前で、名前を出す画面が崩れないこと（持ち主：qa。M6 の回22 で足し、回22d で全画面に広げた）。
//
// docs/backlog.md の共通の完了条件 K8「選手の名前（data-name）は8文字でも1行で枠に収まる」。
// 画面のゲート（e2e と tools/shot.mjs の既定）は、ふつうの名前（4文字まで）の見本しか撮らないので、
// M6 の T-610 で作り直した試合の画面の対戦カードが8文字の名前ではみ出すのを、どのゲートも拾えなかった。
// ここでは検査用の1枚を tools/shot.mjs（--name long）で開き、全画面と全部の見本の自己テストが合格することを見る。
// 幅は 320〜430（D-161 (3)）。360×560 は高さの下限。Chrome がない環境では skip（合格ではない）。

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const PAGE = path.join(ROOT, 'dist', 'index.test.html');
const SHOT = path.join(ROOT, 'tools', 'shot.mjs');
const SIZES = ['390x844', '320x568', '375x812', '360x800', '360x560', '430x932'];
const NO_CHROME = 2; // tools/shot.mjs の「Chrome がない・道具の失敗」
// 対戦カードと名前の出る画面の見本。撮った表にこの行が全部の大きさで出ていること（撮れていないのに合格にしない）
const MUST_SHOOT = ['fight', 'fight-card', 'fight-stakes', 'created', 'seniors', 'result', 'book'];

// 名前と関係のない、分かっている不合格（ふつうの名前でも同じ。回22 の qa から。PM の宿題）。
// この2つの見本の 430×932 の「縦の空き」だけを別の todo に分ける。ほかの項目が落ちれば、同じ見本でも不合格になる。
// 直ったら、この除外と下の todo を消す
const KNOWN = { labels: ['promote 430x932', 'promote-ranked 430x932'], item: '  - 自己テスト「縦の空きが上限以下' };

async function shotLong(screens, sizes) {
  const b = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'build.mjs')], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(b.status, 0, `ビルドできない：${b.stdout}${b.stderr}`);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dopa-long-name-'));
  try {
    const page = path.join(dir, 'page.html');
    fs.copyFileSync(PAGE, page);
    // 出力はパイプでなくファイルで受ける。shot.mjs は終わりに process.exit を呼ぶので、パイプだと読む側が遅いときに
    // 表の後ろ（[NG] と「結果:」の行）が切れる（全画面の700枚超で起きた。M6 の回22d。dev-ui の宿題）。ファイルへの書き込みは切れない
    const log = path.join(dir, 'shot.log');
    const fd = fs.openSync(log, 'w');
    let status;
    try {
      status = await new Promise((resolve, reject) => {
        const child = spawn(process.execPath, [SHOT, ...screens, '--dist', page, '--out', path.join(dir, 'shots'), '--name', 'long', '--sizes', sizes.join(',')], { cwd: ROOT, stdio: ['ignore', fd, fd] });
        child.on('error', reject);
        child.on('exit', (code) => resolve(typeof code === 'number' ? code : -1));
      });
    } finally {
      fs.closeSync(fd);
    }
    return { status, out: fs.readFileSync(log, 'utf8') };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

// 「[NG] 見本 大きさ」とそれに続く「  - 」の行を組にする
function failureBlocks(out) {
  const blocks = [];
  let cur = null;
  for (const line of out.split('\n')) {
    const head = /^\[NG\] (.+)$/.exec(line);
    if (head) { cur = { label: head[1].trim(), issues: [] }; blocks.push(cur); } else if (cur && line.startsWith('  - ')) cur.issues.push(line);
    else cur = null;
  }
  return blocks;
}

const isKnown = (b) => KNOWN.labels.includes(b.label) && b.issues.length > 0 && b.issues.every((l) => l.startsWith(KNOWN.item));

const noChrome = (r) => r.status === NO_CHROME && /Chrome が見つかりません/.test(r.out);

test('K8：8文字の名前で、全画面と全部の見本の自己テストが合格する（幅320〜430と360×560）', async (t) => {
  const r = await shotLong([], SIZES);
  if (noChrome(r)) return t.skip('Chrome がないので確かめていない（合格ではない）');
  assert.ok(r.status === 0 || r.status === 1, `撮影の道具が失敗した（終了 ${r.status}）\n${r.out.slice(-2000)}`);
  assert.match(r.out, /結果: (すべて合格|問題あり)/, '撮影が最後まで終わっていない');
  const missing = [];
  for (const name of MUST_SHOOT) {
    for (const size of SIZES) if (!new RegExp(`^\\| ${name} +\\| ${size} +\\|`, 'm').test(r.out)) missing.push(`${name} ${size}`);
  }
  assert.deepEqual(missing, [], '撮れていない見本がある');
  const blocks = failureBlocks(r.out);
  // 不合格の終了なのに、行が1つも読めないときは通さない
  if (r.status === 1) assert.ok(blocks.length > 0, `不合格の行が読めない\n${r.out.slice(-2000)}`);
  const bad = blocks.filter((b) => !isKnown(b));
  assert.equal(bad.length, 0, `8文字の名前で画面の自己テストが不合格（${bad.length}件）\n${bad.slice(0, 15).map((b) => `[NG] ${b.label}\n${b.issues.join('\n')}`).join('\n')}`);
});

test('昇格の知らせの 430×932 の縦の空き（名前と関係のない、分かっている不合格。上の検査で分けたもの）', { todo: 'promote・promote-ranked の 430×932 は縦の空きが 20.2〜20.4%（上限 20%）。PM の宿題' }, async (t) => {
  const r = await shotLong(['promote'], ['430x932']);
  if (noChrome(r)) return t.skip('Chrome がないので確かめていない（合格ではない）');
  assert.equal(r.status, 0, failureBlocks(r.out).map((b) => `[NG] ${b.label} ${b.issues.join(' ')}`).join('\n'));
});
