'use strict';
// 8文字の名前で、名前を出す画面が崩れないこと（持ち主：qa。M6 の回22 で足した）。
//
// docs/backlog.md の共通の完了条件 K8「選手の名前（data-name）は8文字でも1行で枠に収まる」。
// 画面のゲート（e2e と tools/shot.mjs の既定）は、ふつうの名前（4文字まで）の見本しか撮らないので、
// M6 の T-610 で作り直した試合の画面の対戦カードが8文字の名前ではみ出すのを、どのゲートも拾えなかった。
// ここでは検査用の1枚を tools/shot.mjs（--name long）で開き、画面の自己テストが全部合格することを見る。
// 幅は基準の 390×844 と、いちばん狭い 320×568。Chrome がない環境では skip（合格ではない）。

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFile, spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const PAGE = path.join(ROOT, 'dist', 'index.test.html');
const SHOT = path.join(ROOT, 'tools', 'shot.mjs');
const SIZES = '390x844,320x568';
const NO_CHROME = 2; // tools/shot.mjs の「Chrome がない・道具の失敗」

async function shotLong(screens) {
  const b = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'build.mjs')], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(b.status, 0, `ビルドできない：${b.stdout}${b.stderr}`);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dopa-long-name-'));
  try {
    const page = path.join(dir, 'page.html');
    fs.copyFileSync(PAGE, page);
    return await new Promise((resolve) => {
      execFile(process.execPath, [SHOT, ...screens, '--dist', page, '--out', path.join(dir, 'shots'), '--name', 'long', '--sizes', SIZES], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }, (err, stdout, stderr) => {
        resolve({ status: err ? (typeof err.code === 'number' ? err.code : -1) : 0, out: `${stdout}${stderr}` });
      });
    });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

// 落ちた行だけを短く出す
const failures = (out) => out.split('\n').filter((l) => /^\[NG\]|^ {2}- /.test(l)).slice(0, 30).join('\n');

async function check(t, screens) {
  const r = await shotLong(screens);
  if (r.status === NO_CHROME && /Chrome が見つかりません/.test(r.out)) return t.skip('Chrome がないので確かめていない（合格ではない）');
  assert.equal(r.status, 0, `8文字の名前で画面の自己テストが不合格\n${failures(r.out)}`);
  assert.match(r.out, /結果: すべて合格/);
}

test('K8：8文字の名前で、選手作成の結果・先輩選択・結果カード・名鑑が崩れない', async (t) => {
  await check(t, ['created', 'seniors', 'result', 'book']);
});

// 回22 の差し戻し（T-610）：対戦カード（.fi-card）の自分の名前が枠をはみ出して「vs」に重なる。
// dev-ui が直したら todo を外す（docs/qa/log.md の回22 の T-610 の行）
test('K8：8文字の名前で、試合の画面が崩れない', { todo: 'T-610 の差し戻し（回22）。直ったら todo を外す' }, async (t) => {
  await check(t, ['fight']);
});
