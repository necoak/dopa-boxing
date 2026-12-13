'use strict';
// V1（いちばん下のボタンが主ボタン）の検出力の対照：中だけが縦に動く箱（.scroll）の中のボタンの数え方（T-216 で変わった。持ち主：qa）。
//
// T-216 で src/ui/selftest.js の V1 は、.scroll の中のボタンを「箱の枠で切って」見るようになった（一覧で切れて主ボタンの裏に隠れた
// 「削除」を、いちばん下の行に数えない）。見方がゆるくなる変更なので、本当の違反（主ボタンがいちばん下にない画面）を
// これまでどおり捕まえることを、検査用の1枚（dist/index.test.html）の一時コピーに違反を入れて、ブラウザで確かめる。
// 開く画面は名鑑の見本 book:some（5人。一覧が .scroll の箱で、主ボタンが箱の外の下にある）。
//
// - 違反なし：全項目に合格する（変更が、隠れた「削除」を誤って数えないこと）
// - 主ボタンを隠す（一覧の中の「削除」が、見える中でいちばん下になる）→ V1 が不合格（箱の中でも、見えているボタンは数える）
// - 箱の外のいちばん下に2回押しのボタンを足す → V1 が不合格
// T-217 で2つの抜けをふさいだ（D-077）。抜けがふさがったままであることを、次の2つで確かめる：
// - .scroll の中の position:fixed の2回押しのボタンは、箱に切られない（表示領域の下に見えている）ので数える
// - overflow が効いていない .scroll（overflow が visible。.scroll は目印のクラスで、overflow は各画面の CSS が持つ。overflow-x が visible でないと overflow-y の visible は auto になるので、両方 visible にする）は
//   中身を切らないので、箱の外にはみ出したボタンも、表示領域に見えていれば数える
// ブラウザは tools/shot.mjs を通して起動する。Chrome がないときは skip（合格ではない）。

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFile, spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const PAGE = path.join(ROOT, 'dist', 'index.test.html');
const SHOT = path.join(ROOT, 'tools', 'shot.mjs');
const SCREEN = 'book:some';
const SIZES = ['360x640', '320x568'];
const NO_CHROME = 2;
const ITEM = 'いちばん下のボタンが主ボタン（V1）';

const CASES = [
  { key: 'hide', what: '主ボタンを隠す（一覧の「削除」がいちばん下になる）', js: "var p = app.querySelector('[data-primary]'); p.removeAttribute('data-primary'); p.style.display = 'none'", expect: /いちばん下が2回押しのボタン: button\.bk-del/ },
  { key: 'fixed-in-scroll', what: '一覧（.scroll）の中の position:fixed の2回押しのボタンを足す（箱に切られず、画面のいちばん下に見える）', js: "var box = app.querySelector('.scroll'); var b = document.createElement('button'); b.style.cssText = 'position:fixed;left:0;bottom:0;width:100px;height:48px;opacity:0;border:0;padding:0'; b.setAttribute('data-confirm', ''); box.appendChild(b)", expect: /いちばん下が2回押しのボタン: button/ },
  { key: 'visible-scroll', what: '一覧（.scroll）の overflow を効かなくして（overflow: visible・高さを小さく）主ボタンを隠す（箱の外にはみ出した「削除」が画面に見える）', js: "var box = app.querySelector('.scroll'); box.style.overflow = 'visible'; box.style.maxHeight = '60px'; var p = app.querySelector('[data-primary]'); p.removeAttribute('data-primary'); p.style.display = 'none'", expect: /いちばん下が2回押しのボタン: button\.bk-del/ },
  { key: 'outside', what: '箱の外のいちばん下に2回押しのボタンを足す', js: "add('button', 'position:fixed;left:0;bottom:0;width:100px;height:48px;opacity:0;border:0;padding:0', { 'data-confirm': '' })", expect: /いちばん下が2回押しのボタン: button/ },
];

function inject(html, js) {
  const script = `<script>
(function () {
  var ui = globalThis.Dopa.ui;
  var run = ui.runSelfTest;
  ui.runSelfTest = function () {
    var app = document.getElementById('app');
    var add = function (tag, css, attrs, text) {
      var el = document.createElement(tag);
      el.style.cssText = css;
      for (var k in attrs || {}) el.setAttribute(k, attrs[k]);
      if (text) el.textContent = text;
      app.appendChild(el);
    };
    ${js};
    return run.apply(this, arguments);
  };
})();
</script>
`;
  const at = html.lastIndexOf('</body>');
  assert.ok(at > 0, 'dist/index.test.html に </body> がない');
  return html.slice(0, at) + script + html.slice(at);
}

function shot(file, out) {
  return new Promise((resolve) => {
    execFile(process.execPath, [SHOT, SCREEN, '--dist', file, '--out', out, '--sizes', SIZES.join(','), '--no-presets', '--no-extra'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 }, (err, stdout, stderr) => {
      resolve({ status: err ? (typeof err.code === 'number' ? err.code : -1) : 0, out: `${stdout}${stderr}` });
    });
  });
}

let dir = null;
let control = null;
const got = {};
let prepared = null;
function prepare() {
  if (!prepared) prepared = (async () => {
    const b = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'build.mjs')], { cwd: ROOT, encoding: 'utf8' });
    assert.equal(b.status, 0, `ビルドできない：${b.stdout}${b.stderr}`);
    const html = fs.readFileSync(PAGE, 'utf8');
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dopa-selftest-power-scroll-'));
    fs.writeFileSync(path.join(dir, 'control.html'), html);
    control = await shot(path.join(dir, 'control.html'), path.join(dir, 'shots-control'));
    if (control.status !== 0) return;
    await Promise.all(CASES.map(async (c) => {
      fs.writeFileSync(path.join(dir, `${c.key}.html`), inject(html, c.js));
      got[c.key] = await shot(path.join(dir, `${c.key}.html`), path.join(dir, `shots-${c.key}`));
    }));
  })();
  return prepared;
}

process.on('exit', () => {
  if (dir) fs.rmSync(dir, { recursive: true, force: true });
});

const noChrome = () => control && control.status === NO_CHROME && /Chrome が見つかりません/.test(control.out);

test('V1 の対照：違反を入れない名鑑の見本（一覧が .scroll の箱）は全項目に合格する', async (t) => {
  await prepare();
  if (noChrome()) return t.skip('Chrome がないので確かめていない（合格ではない）');
  assert.equal(control.status, 0, `違反を入れていないのに不合格になった\n${control.out}`);
  assert.match(control.out, /結果: すべて合格/);
});

for (const c of CASES) {
  test(`V1 の検出力（.scroll の箱がある画面）：${c.what} → 「${ITEM}」が不合格になる`, async (t) => {
    await prepare();
    if (noChrome()) return t.skip('Chrome がないので確かめていない（合格ではない）');
    assert.equal(control.status, 0, '対照が合格していないので、検出力を確かめられない');
    const r = got[c.key];
    assert.ok(r, '撮れていない');
    assert.equal(r.status, 1, `違反を入れたのに tools/shot.mjs が ${r.status} で終わった（1 のはず）\n${r.out}`);
    assert.ok(r.out.includes(`自己テスト「${ITEM}」`), `「${ITEM}」が不合格になっていない\n${r.out}`);
    assert.match(r.out, c.expect);
  });
}
