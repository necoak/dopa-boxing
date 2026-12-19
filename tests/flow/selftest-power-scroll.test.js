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
// T-416 で position:absolute の枝（clippedBy の「基準の祖先が箱の外か中か」）の検出力を足した（持ち越し6。D-085 (6) と同じ形で、書いた qa とは別の qa が検証する）。
// .scroll の中の position:absolute の2回押しのボタン（data-confirm）を、基準の祖先（offsetParent）を変えて置く。主ボタンと一覧の「削除」は隠して、
// 足したボタンだけが2回押しになるようにする（いちばん下の行にあるかどうかが、そのまま V1 の合否になる）：
// - (1) 基準の祖先が箱の外：箱で切らずに数える。表示領域の下に見えている → いちばん下の行なので V1 で落ちる（箱の下端ちょうどに置いても落ちる）。
//   箱の中の見える所に置き、主ボタンも見えているときは、いちばん下の行ではないので合格する
// - (2) 基準の祖先が箱そのもの、または箱の中（位置を決めた入れ物）：箱で切って見る。箱の下端より下に出た部分は指が届かない →
//   丸ごと下なら数えず合格、見えている部分があれば数えて落ちる。境目は、箱の下端ちょうど（合格）と 3px 入ったところ（落ちる。許容は EPSILON_PX＝1px）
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

// position:absolute の2回押し（T-416）。注入する部品：mk＝2回押しのボタン、put＝ボタンの上端を表示領域の y（px）に置き、高さを h（省略すると表示領域の下端まで）にする、
// base＝基準の祖先（offsetParent）が箱の中か外かの前提の確かめ（崩れていたら例外にして、このテストを落とす）、
// hide＝主ボタンと一覧の「削除」を隠す、bottom＝箱の下端の y、wrap＝箱の中の先頭に置く、位置を決めた高さ0の入れ物。
// 「合う形」は主ボタンを隠さず、足したボタンの下端を表示領域の下端にそろえる（主ボタンより下にあれば、数えられたとたん
// いちばん下の行になるので、数えない・数えるの違いがそのまま合否に出る）。全項目に合格するのを確かめる。
// 「落ちる形」で箱に切られて下端が箱の下端になるものは、主ボタンを隠して（hide。主ボタンの数の項目も落ちる。既存の hide の対照と同じ）V1 だけを見る。
const ABS_HELPERS = `
  var box = app.querySelector('.scroll');
  var mk = function () {
    var b = document.createElement('button');
    b.className = 'v1abs';
    b.setAttribute('data-confirm', '');
    b.style.cssText = 'position:absolute;left:0;width:100px;opacity:0;border:0;padding:0';
    return b;
  };
  var put = function (b, y, h) {
    var cb = b.offsetParent;
    var top = (cb && cb !== document.body) ? cb.getBoundingClientRect().top + cb.clientTop : 0;
    b.style.top = (y - top) + 'px';
    b.style.height = (h === undefined ? window.innerHeight - y : h) + 'px';
  };
  var base = function (b, inside) {
    if (box.contains(b.offsetParent) !== inside) throw new Error('前提が崩れた：基準の祖先が箱の' + (inside ? '中' : '外') + 'にない');
  };
  var hide = function () {
    var p = app.querySelector('[data-primary]'); p.removeAttribute('data-primary'); p.style.display = 'none';
    Array.prototype.forEach.call(app.querySelectorAll('.bk-del'), function (d) { d.style.display = 'none'; });
  };
  var bottom = function () { return box.getBoundingClientRect().bottom; };
  var wrap = function () {
    var w = document.createElement('div');
    w.style.cssText = 'position:relative;height:0';
    box.insertBefore(w, box.firstChild);
    return w;
  };
`;

// pass: true は「合う形」（全項目に合格する）、なければ「落ちる形」（V1 が不合格になり、足したボタンが名指しされる）
const ABS_FAIL = /いちばん下が2回押しのボタン: button\.v1abs/;
const ABS_CASES = [
  // (1) 基準の祖先が箱の外（箱を position:static にして、offsetParent が箱の外になるようにする）。箱で切らずに数える
  { key: 'abs-out-bottom', what: '(1) 基準の祖先が箱の外の absolute の2回押しを、画面のいちばん下に置く（箱で切られず見える）', expect: ABS_FAIL,
    js: "box.style.position = 'static'; var b = mk(); box.appendChild(b); base(b, false); put(b, window.innerHeight - 48)" },
  { key: 'abs-out-edge', what: '(1) 基準の祖先が箱の外の absolute の2回押しを、上端が箱の下端ちょうどに来るように、画面の下端まで置く（箱の外でも切られず、数える）', expect: ABS_FAIL,
    js: "box.style.position = 'static'; var b = mk(); box.appendChild(b); base(b, false); put(b, bottom())" },
  { key: 'abs-out-inside-pass', pass: true, what: '(1) 基準の祖先が箱の外の absolute の2回押しを、箱の見える所の上の方に置く（主ボタンが見えていて、いちばん下の行ではない）',
    js: "box.style.position = 'static'; var b = mk(); box.appendChild(b); base(b, false); put(b, box.getBoundingClientRect().top + 8, 48)" },
  // (2) 基準の祖先が箱そのもの（position:relative）か、箱の中の入れ物。箱で切って見る
  { key: 'abs-box-visible', what: '(2) 基準の祖先が箱そのものの absolute の2回押しを、箱の下端をまたぐように置く（見えている部分を数える）', expect: ABS_FAIL,
    js: "box.style.position = 'relative'; hide(); var b = mk(); box.appendChild(b); base(b, true); put(b, bottom() - 12, 24)" },
  { key: 'abs-box-below-pass', pass: true, what: '(2) 基準の祖先が箱そのものの absolute の2回押しを、箱の下端より下から画面の下端まで置く（箱で切られて指が届かない。数えない）',
    js: "box.style.position = 'relative'; var b = mk(); box.appendChild(b); base(b, true); put(b, bottom() + 4)" },
  { key: 'abs-box-edge-pass', pass: true, what: '(2) 基準の祖先が箱そのものの absolute の2回押しを、上端が箱の下端ちょうどに来るように、画面の下端まで置く（境目：丸ごと箱の外。数えない）',
    js: "box.style.position = 'relative'; var b = mk(); box.appendChild(b); base(b, true); put(b, bottom())" },
  { key: 'abs-box-edge-in', what: '(2) 基準の祖先が箱そのものの absolute の2回押しを、上端が箱の下端より 3px 上に来るように置く（境目：見える部分がある。数える）', expect: ABS_FAIL,
    js: "box.style.position = 'relative'; hide(); var b = mk(); box.appendChild(b); base(b, true); put(b, bottom() - 3, 8)" },
  { key: 'abs-in-visible', what: '(2) 基準の祖先が箱の中の入れ物の absolute の2回押しを、箱の下端をまたぐように置く（見えている部分を数える）', expect: ABS_FAIL,
    js: "box.style.position = 'static'; hide(); var w = wrap(); var b = mk(); w.appendChild(b); base(b, true); put(b, bottom() - 12, 24)" },
  { key: 'abs-in-below-pass', pass: true, what: '(2) 基準の祖先が箱の中の入れ物の absolute の2回押しを、箱の下端より下から画面の下端まで置く（箱で切られて指が届かない。数えない）',
    js: "box.style.position = 'static'; var w = wrap(); var b = mk(); w.appendChild(b); base(b, true); put(b, bottom() + 4)" },
  // 主ボタンを隠した形の「V1 だけ合格」（v1ok）。上の「合う形」は主ボタンが見えているので、箱の下端で切った下端が主ボタンより上になり、
  // 切る・切らないの境目が少しずれても合否が変わらない。主ボタンを隠すと、数えられた足したボタンがいちばん下の行になるので、境目まで効く
  { key: 'abs-box-edge-v1ok', v1ok: true, what: '(2) 基準の祖先が箱そのものの absolute の2回押しを、上端が箱の下端ちょうどに来るように置き、主ボタンを隠す（境目：丸ごと箱の外。数えない）',
    js: "box.style.position = 'relative'; hide(); var b = mk(); box.appendChild(b); base(b, true); put(b, bottom(), 8)" },
  { key: 'abs-box-below-v1ok', v1ok: true, what: '(2) 基準の祖先が箱そのものの absolute の2回押しを、箱の下端より下に置き、主ボタンを隠す（箱で切られて指が届かない。数えない）',
    js: "box.style.position = 'relative'; hide(); var b = mk(); box.appendChild(b); base(b, true); put(b, bottom() + 4, 8)" },
  { key: 'abs-in-below-v1ok', v1ok: true, what: '(2) 基準の祖先が箱の中の入れ物の absolute の2回押しを、箱の下端より下に置き、主ボタンを隠す（箱で切られて指が届かない。数えない）',
    js: "box.style.position = 'static'; hide(); var w = wrap(); var b = mk(); w.appendChild(b); base(b, true); put(b, bottom() + 4, 8)" },
].map((c) => ({ ...c, js: `${ABS_HELPERS}${c.js}` }));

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
    await Promise.all(CASES.concat(ABS_CASES).map(async (c) => {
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

// T-416：.scroll の中の position:absolute の枝（基準の祖先が箱の外か中か）の検出力
for (const c of ABS_CASES) {
  test(`V1 の検出力（position:absolute）：${c.what} → ${c.pass ? '全項目に合格する' : c.v1ok ? `「${ITEM}」は合格する（主ボタンを隠しているので、ほかの項目は落ちる）` : `「${ITEM}」が不合格になる`}`, async (t) => {
    await prepare();
    if (noChrome()) return t.skip('Chrome がないので確かめていない（合格ではない）');
    assert.equal(control.status, 0, '対照が合格していないので、検出力を確かめられない');
    const r = got[c.key];
    assert.ok(r, '撮れていない');
    if (c.v1ok) {
      // 主ボタンを隠したので、主ボタンの数の項目は落ちる（前提）。V1 だけが落ちていないこと
      assert.ok(r.out.includes('自己テスト「主ボタンがちょうど1つある」'), `主ボタンを隠せていない（前提が崩れた）\n${r.out}`);
      assert.ok(!r.out.includes(`自己テスト「${ITEM}」`), `箱で切られて指が届かないボタンを数えて、「${ITEM}」が不合格になった\n${r.out}`);
      return;
    }
    if (c.pass) {
      assert.equal(r.status, 0, `合う形なのに tools/shot.mjs が ${r.status} で終わった（0 のはず）\n${r.out}`);
      assert.match(r.out, /結果: すべて合格/);
      return;
    }
    assert.equal(r.status, 1, `違反を入れたのに tools/shot.mjs が ${r.status} で終わった（1 のはず）\n${r.out}`);
    assert.ok(r.out.includes(`自己テスト「${ITEM}」`), `「${ITEM}」が不合格になっていない\n${r.out}`);
    assert.match(r.out, c.expect);
  });
}
