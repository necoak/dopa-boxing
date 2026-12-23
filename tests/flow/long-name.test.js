'use strict';
// 8文字の名前で、名前を出す画面が崩れないこと（持ち主：qa。M6 の回22 で足し、回22d で全画面に広げた）。
//
// docs/backlog.md の共通の完了条件 K8「選手の名前（data-name）は8文字でも1行で枠に収まる」。
// 画面のゲート（e2e と tools/shot.mjs の既定）は、ふつうの名前（4文字まで）の見本しか撮らないので、
// M6 の T-610 で作り直した試合の画面の対戦カードが8文字の名前ではみ出すのを、どのゲートも拾えなかった。
// ここでは検査用の1枚を tools/shot.mjs（--name long）で開き、全画面と全部の見本の自己テストが合格することを見る。
// 幅は 320〜430（D-161 (3)）。360×560 は高さの下限。Chrome がない環境では skip（合格ではない）。
// 320×700・320×800・344×750・344×882（画面を大きく表示した Android や折りたたみ端末の外側の画面の、狭くて縦に長い形）は、
// e2e の4つの大きさに出ない重なり（T-517。D-163 (2)・D-165 (2)）を守るために回29 で足した。

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const PAGE = path.join(ROOT, 'dist', 'index.test.html');
const SHOT = path.join(ROOT, 'tools', 'shot.mjs');
const SIZES = ['390x844', '320x568', '375x812', '360x800', '360x560', '430x932', '320x700', '320x800', '344x750', '344x882'];
const NO_CHROME = 2; // tools/shot.mjs の「Chrome がない・道具の失敗」
// 対戦カードと名前の出る画面の見本。撮った表にこの行が全部の大きさで出ていること（撮れていないのに合格にしない）
const MUST_SHOOT = ['fight', 'fight-card', 'fight-stakes', 'created', 'seniors', 'result', 'book'];

async function shotLong(screens, sizes) {
  const b = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'build.mjs')], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(b.status, 0, `ビルドできない：${b.stdout}${b.stderr}`);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dopa-long-name-'));
  try {
    const page = path.join(dir, 'page.html');
    fs.copyFileSync(PAGE, page);
    // 出力はパイプでなくファイルで受ける。全画面の700枚超をパイプで受けて、表の後ろ（[NG] と「結果:」の行）が
    // 切れたことがある（M6 の回22d。T-517 で shot.mjs の終わりを process.exitCode にして直した）。ファイルへの書き込みは切れない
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

const noChrome = (r) => r.status === NO_CHROME && /Chrome が見つかりません/.test(r.out);

test('K8：8文字の名前で、全画面と全部の見本の自己テストが合格する（幅320〜430と360×560、狭くて縦に長い4つの大きさ）', async (t) => {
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
  assert.equal(blocks.length, 0, `8文字の名前で画面の自己テストが不合格（${blocks.length}件）\n${blocks.slice(0, 15).map((b) => `[NG] ${b.label}\n${b.issues.join('\n')}`).join('\n')}`);
  // 不合格の行がないのに終了コードが 1 のときも通さない（上で blocks.length > 0 を確かめている）
  assert.equal(r.status, 0);
});
