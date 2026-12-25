'use strict';
// 安全領域（時計の欄・ホームの棒）のある端末でも、全画面が1画面に収まること（持ち主：qa。T-701 の完了条件1・3・6）。
//
// 画面のゲート（e2e と tools/shot.mjs の既定）は安全領域0で撮るので、安全領域の分を引き忘れる不具合はどのゲートも拾えない
// （実機で「字が小さい」「能力の一覧がスカスカ」「帯が隠れる」が出た。D-187）。ここでは検査用の1枚を
// tools/shot.mjs（--safe 59,34）で開き、全画面と全部の見本の自己テストが合格することを見る。
// 大きさは安全領域のある iPhone の形の2つ。ほかの組（47,34・0,34）と大きさは、安全領域を触るタスクの検証で手で回す。
// Chrome がない環境では skip（合格ではない）。

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const PAGE = path.join(ROOT, 'dist', 'index.test.html');
const SHOT = path.join(ROOT, 'tools', 'shot.mjs');
const SAFE = '59,34';
const SIZES = ['393x852', '430x932'];
const NO_CHROME = 2; // tools/shot.mjs の「Chrome がない・道具の失敗」
// 撮った表にこの行が全部の大きさで出ていること（撮れていないのに合格にしない）
const MUST_SHOOT = ['title', 'practice', 'practice-ranker', 'practice-detail', 'fight', 'fight-stakes', 'classchange', 'gymrank-buried', 'result', 'book'];

// mutate：検査用の1枚の字を書き換える（検出力の確かめ）
async function shotSafe(screens, sizes, mutate) {
  const b = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'build.mjs')], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(b.status, 0, `ビルドできない：${b.stdout}${b.stderr}`);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dopa-safe-area-'));
  try {
    const page = path.join(dir, 'page.html');
    const html = fs.readFileSync(PAGE, 'utf8');
    fs.writeFileSync(page, mutate ? mutate(html) : html);
    // 出力はファイルで受ける（long-name.test.js と同じ）
    const log = path.join(dir, 'shot.log');
    const fd = fs.openSync(log, 'w');
    let status;
    try {
      status = await new Promise((resolve, reject) => {
        const child = spawn(process.execPath, [SHOT, ...screens, '--dist', page, '--out', path.join(dir, 'shots'), '--safe', SAFE, '--sizes', sizes.join(',')], { cwd: ROOT, stdio: ['ignore', fd, fd] });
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

const noChrome = (r) => r.status === NO_CHROME && /Chrome が見つかりません/.test(r.out);

test('安全領域（上59・下34）で、全画面と全部の見本の自己テストが合格する', async (t) => {
  const r = await shotSafe([], SIZES);
  if (noChrome(r)) return t.skip('Chrome がないので確かめていない（合格ではない）');
  assert.ok(r.status === 0 || r.status === 1, `撮影の道具が失敗した（終了 ${r.status}）\n${r.out.slice(-2000)}`);
  assert.match(r.out, /安全領域 上59・下34）\n結果: /, '安全領域を与えて最後まで撮れていない');
  const missing = [];
  for (const name of MUST_SHOOT) {
    for (const size of SIZES) if (!new RegExp(`^\\| ${name} +\\| ${size} +\\|`, 'm').test(r.out)) missing.push(`${name} ${size}`);
  }
  assert.deepEqual(missing, [], '撮れていない見本がある');
  const at = r.out.indexOf('\n[NG] ');
  assert.equal(r.status, 0, `安全領域ありで画面の自己テストが不合格\n${at < 0 ? r.out.slice(-2000) : r.out.slice(at, at + 4000)}`);
});

// 検出力：app.js の fitInsets が CSS の vh・dvh から安全領域を引かない1枚では、上の検査が落ちる
test('安全領域の検出力：CSS の高さから安全領域を引かない1枚は、練習と試合が不合格になる', async (t) => {
  const mark = 'd?vh\\b/g';
  const r = await shotSafe(['practice:ranker', 'fight:card'], ['393x852'], (html) => {
    assert.equal(html.split(mark).length, 2, `書き換える字（${mark}）が検査用の1枚にちょうど1つない。fitInsets の形が変わったら、この確かめも直す`);
    return html.replace(mark, 'd?vhXX\\b/g');
  });
  if (noChrome(r)) return t.skip('Chrome がないので確かめていない（合格ではない）');
  assert.equal(r.status, 1, `不合格にならない\n${r.out.slice(-2000)}`);
  for (const name of ['practice-ranker', 'fight-card']) {
    assert.match(r.out, new RegExp(`\\[NG\\] ${name} 393x852\\n(  - .*\\n)*?  - 自己テスト「縦に1画面に収まる」`), `${name} が「縦に1画面に収まる」で落ちない`);
  }
});
