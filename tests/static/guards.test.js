'use strict';
// 検証の物差しを、知らないうちに緩められないようにする（T-159 の独立した検証で足した。持ち主：qa）。
//
// tests/static/setup.test.js は「形がそろっているか」を見る。ここは、T-159 で実際に試して
// すり抜けた変更（1つずつ入れても `node --test tests/` が 263件合格のままだったもの）を止める。
//   (d) .claude/settings.json の deny から npm exec・yarn・pnpm を消す
//   (e) package.json の "e2e" に --update-snapshots を足す（毎回、基準画像を書き換えて合格になる）
//   (f) tests/e2e/ の比較で SHOT を上書きする（{ ...SHOT, maxDiffPixels: 500 }）
//   (g) test.skipIf(true) で画面のテストを飛ばす
//   (i) エージェント定義の持ち場を、CLAUDE.md の表と違うものにする
//   (j) tools/e2e.mjs が、いつも --update-snapshots を付ける
//   (o) CSS の --tap-min を 30px、--fs-min を 10px にする（自己テストは CSS から読むので、そのまま合格になる）
// 自己テストの中身を空にする変更（(p)）は、ここでは止められない。tests/flow/selftest-power.test.js が、
// わざと作った違反に自己テストが気づくことを、実際にブラウザで確かめる。
//
// 数字と名前の正は、企画書（docs/game-design.md「画面構成・UI」）と CLAUDE.md。実装に合わせて書き換えない。

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..', '..');
const read = (...p) => fs.readFileSync(path.join(ROOT, ...p), 'utf8');
const backticked = (text) => [...text.matchAll(/`([^`]+)`/g)].map((m) => m[1]);
const isPath = (p) => /[/.]/.test(p) && !/\s/.test(p);

// ---- 禁止と入口 ----

test('.claude/settings.json：deny の21項目がすべてある（CLAUDE.md「外部通信の禁止」）', () => {
  const deny = JSON.parse(read('.claude', 'settings.json')).permissions.deny;
  const need = [
    'WebFetch', 'WebSearch', 'Bash(curl *)', 'Bash(wget *)',
    'Bash(npm install)', 'Bash(npm install *)', 'Bash(npm i)', 'Bash(npm i *)',
    'Bash(npm ci)', 'Bash(npm ci *)', 'Bash(npm exec *)', 'Bash(npm update*)',
    'Bash(npx *)', 'Bash(yarn *)', 'Bash(pnpm *)', 'Bash(bun *)',
    'Bash(pip install *)', 'Bash(pip3 install *)',
    // ブラウザの取得と、入口（tools/e2e.mjs）を通さない e2e の直接の実行（T-159 の再検証で足した）
    'Bash(*e2e-web install*)', 'Bash(*node_modules/e2e/dist/cli/bin.js*)', 'Bash(*playwright install*)',
  ];
  assert.deepEqual(need.filter((n) => !deny.includes(n)), [], 'deny から抜けたものがある');
});

test('package.json：scripts は決めた4つだけ（ふだんの e2e に --update-snapshots を付けない）', () => {
  assert.deepEqual(JSON.parse(read('package.json')).scripts, {
    gate: 'node tools/gate.mjs',
    e2e: 'node tools/e2e.mjs',
    'e2e:update': 'node tools/e2e.mjs --update-snapshots',
    'e2e:targets': 'node tools/e2e.mjs --write-targets',
  });
});

test('tools/e2e.mjs と tools/gate.mjs：自分からは基準画像の更新・再実行を付けない', () => {
  for (const name of ['e2e.mjs', 'gate.mjs']) {
    const code = read('tools', name).split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
    assert.ok(!/update-snapshots/.test(code), `tools/${name} のコードに --update-snapshots がある`);
    assert.ok(!/['"`]-u['"`]/.test(code), `tools/${name} のコードに -u がある`);
    assert.ok(!/--retries/.test(code), `tools/${name} のコードに --retries がある`);
  }
  assert.match(read('tools', 'e2e.mjs'), /^let runArgs = \['run', \.\.\.args\];$/m, 'e2e run に渡す引数の作り方が変わった');
});

// ---- T-159 の差し戻しで直したもの（再検証で確かめて、戻らないように足した） ----

test('実装の担当の定義：node tools/gate.mjs には必ず --shot が付く（e2e を回すのはテストエージェントと qa と PO）', () => {
  for (const role of ['dev-engine', 'dev-ui']) {
    const body = read('.claude', 'agents', `${role}.md`);
    const cmds = backticked(body).filter((c) => /tools\/gate\.mjs/.test(c));
    assert.ok(cmds.length > 0, `定義 ${role} に node tools/gate.mjs の指示がない`);
    assert.deepEqual(cmds.filter((c) => !/--shot\b/.test(c)), [], `定義 ${role} に --shot のない gate の指示がある`);
  }
  assert.match(read('.claude', 'agents', 'dev-ui.md'), /`npm run e2e` は回さない/, '定義 dev-ui から「npm run e2e は回さない」が消えた');
  assert.match(read('CLAUDE.md'), /実装の担当（dev-engine・dev-ui）は必ず `--shot` を付ける/, 'CLAUDE.md から --shot の決まりが消えた');
});

test('不変条件 I1〜I23 の表は企画書16節にあり、定義はそこを指す（計画書を指さない）', () => {
  const design = read('docs', 'game-design.md');
  const start = design.indexOf('\n## 16. ');
  assert.ok(start >= 0, '企画書に16節がない');
  const section = design.slice(start, design.indexOf('\n## ', start + 1));
  const ids = [...section.matchAll(/^\| (I\d+) \|/gm)].map((m) => m[1]);
  assert.deepEqual(ids, Array.from({ length: 23 }, (_, i) => `I${i + 1}`), '企画書16節の不変条件の表が I1〜I23 でない');
  for (const name of fs.readdirSync(path.join(ROOT, '.claude', 'agents')).filter((n) => n.endsWith('.md'))) {
    for (const line of read('.claude', 'agents', name).split('\n')) {
      if (!/不変条件/.test(line) || !/docs\/[a-z-]+\.md/.test(line)) continue;
      // 「`docs/X.md` の不変条件」「`docs/X.md` 16節の不変条件」「不変条件 …（`docs/X.md` …）」「不変条件の正は `docs/X.md`」の X
      const where = [
        ...line.matchAll(/`(docs\/[a-z-]+\.md)`\s*(?:\d+節)?\s*の不変条件/g),
        ...line.matchAll(/不変条件[^（。、]*（`(docs\/[a-z-]+\.md)`/g),
        ...line.matchAll(/不変条件の正は `(docs\/[a-z-]+\.md)`/g),
      ].map((m) => m[1]);
      assert.deepEqual(where.filter((w) => w !== 'docs/game-design.md'), [], `定義 ${name} が不変条件の場所を間違えている：${line.trim().slice(0, 80)}`);
    }
  }
});

test('docs/qa/shots/ はリポジトリに入れない（D-048）', () => {
  const ignore = read('.gitignore').split('\n').map((l) => l.trim());
  assert.ok(ignore.includes('docs/qa/shots/'), '.gitignore に docs/qa/shots/ がない');
  // git の中でだけ確かめる（取り出しただけのフォルダでは見られない）
  if (fs.existsSync(path.join(ROOT, '.git'))) {
    const r = require('node:child_process').spawnSync('git', ['ls-files', '--', 'docs/qa/shots'], { cwd: ROOT, encoding: 'utf8' });
    assert.equal(r.status, 0, 'git ls-files が動かない');
    assert.equal(r.stdout.trim(), '', 'docs/qa/shots/ の中のファイルが git に入っている');
  }
});

test('tools/cloud-setup.sh：環境の欄に貼れる大きさ（100行・1行200バイトまで）で、最後は必ず exit 0', () => {
  const text = read('tools', 'cloud-setup.sh');
  assert.ok(!text.includes('\r'), '改行に CR が入っている');
  const lines = text.replace(/\n$/, '').split('\n');
  assert.ok(lines.length <= 100, `${lines.length}行ある（100行まで）`);
  const long = lines.map((l, i) => [i + 1, Buffer.byteLength(l, 'utf8')]).filter(([, n]) => n > 200);
  assert.deepEqual(long, [], '200バイトを超える行がある（[行, バイト]）');
  assert.equal(lines[lines.length - 1], 'exit 0', '最後の行が exit 0 でない');
  const code = lines.filter((l) => !/^\s*#/.test(l)).join('\n');
  assert.ok(!/^\s*set\s+-[a-z]*e/m.test(code), 'set -e がある（途中の失敗でセッションが始まらなくなる）');
  // 結果の行は3通り：足りない（問題があれば DRY でもこれ）／判定していない（DRY）／OK
  assert.match(code, /if \[ -n "\$problems" \]; then log "e2e の準備：足りない → \$problems"\nelif \[ -n "\$DRY" \]; then log "e2e の準備：判定していない/, 'DRY のときに「OK」と出る形に戻っている');
});

// T-160 で足した。tools/cloud-setup.sh の「set -e なし」を、書き方が変わっても見張る。
// 上の正規表現は `set -u -e`・`set -o errexit` を見逃す（書き方が `set +e -u` に変わったとき、見る形も変えた）
test('tools/cloud-setup.sh：set +e が明示され、どんな書き方でも errexit を入れない（T-160）', () => {
  const code = read('tools', 'cloud-setup.sh').split('\n').filter((l) => !/^\s*#/.test(l));
  const sets = code.map((l) => l.trim()).filter((l) => /^set\s/.test(l));
  assert.ok(sets.some((l) => /^set\s+(\S+\s+)*\+e(\s|$)/.test(l) || /^set\s+\+[a-z]*e/.test(l)), 'set +e が明示されていない（bash -e で起動されても止まらないための明示）');
  for (const l of sets) {
    const words = l.split(/\s+/).slice(1);
    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      assert.ok(!/^-[a-zA-Z]*e/.test(w), `errexit を入れる書き方がある：${l}`);
      assert.ok(!(w === '-o' && words[i + 1] === 'errexit'), `errexit を入れる書き方がある：${l}`);
    }
  }
  assert.ok(!code.some((l) => /\btrap\b[^#]*\bERR\b/.test(l)), 'trap ... ERR がある');
});

test('tools/cloud-setup.sh：bash -e で起動され、Node も npm もなくても、最後まで進んで 0 で終わる（DOPA_SETUP_DRY。何も入れない）（T-160）', () => {
  const { spawnSync } = require('node:child_process');
  const os = require('node:os');
  const bash = ['/bin/bash', '/usr/bin/bash'].find((p) => fs.existsSync(p));
  if (!bash) return; // bash のない OS では、スクリプトも動かない
  // 最小の道具だけの PATH（node がないので「Node の版が足りない」が起き、途中のコマンドの失敗が続く）
  const bin = fs.mkdtempSync(path.join(os.tmpdir(), 'dopa-setup-bin-'));
  try {
    for (const cmd of ['id', 'tr', 'ls', 'basename', 'wc']) {
      const real = ['/usr/bin', '/bin'].map((d) => path.join(d, cmd)).find((p) => fs.existsSync(p));
      if (!real) return; // 道具がそろわない環境では確かめられない
      fs.symlinkSync(real, path.join(bin, cmd));
    }
    const r = spawnSync(bash, ['-e', '-o', 'pipefail', path.join(ROOT, 'tools', 'cloud-setup.sh')], {
      cwd: ROOT, encoding: 'utf8', env: { PATH: bin, HOME: os.tmpdir(), DOPA_SETUP_DRY: '1' },
    });
    assert.equal(r.status, 0, `終了コードが 0 でない（${r.status}）\n${r.stderr}`);
    const last = r.stdout.trim().split('\n').pop();
    assert.match(last, /e2e の準備：足りない → .*Node の版が足りない/, '途中で止まったか、最後の結果の行が出ていない：' + last);
    assert.ok(!/npm ci（/.test(r.stdout), 'DRY なのに npm ci をする行が出ている');
  } finally {
    fs.rmSync(bin, { recursive: true, force: true });
  }
});

// T-160 で足した。tools/shot.mjs（持ち主：dev-ui）は tests/e2e/support.mjs（持ち主：e2e）から
// 「高さ560でも収める画面」を読む。片方だけ変えて、もう片方が気づかないことを止める
test('tools/shot.mjs が tests/e2e/support.mjs の SHORT_SCREENS・SHORT_VIEWPORT を読み、support.mjs は node の標準機能だけを読む（T-160）', async () => {
  const shot = read('tools', 'shot.mjs');
  assert.match(shot, /import \{ SHORT_SCREENS, SHORT_VIEWPORT \} from '\.\.\/tests\/e2e\/support\.mjs';/, 'shot.mjs が support.mjs から読んでいない');
  assert.match(shot, /const EXTRA_SIZES = Object\.fromEntries\(SHORT_SCREENS\.map\(/, 'EXTRA_SIZES が SHORT_SCREENS から作られていない（直書きに戻っている）');
  assert.ok(!/EXTRA_SIZES\s*=\s*\{\s*\w+\s*:/.test(shot), 'EXTRA_SIZES に画面名が直書きされている');
  // node_modules がない環境（e2e が回せないセッション）でも shot は動く。support.mjs が外のパッケージを読むと動かなくなる
  const support = read('tests', 'e2e', 'support.mjs');
  const specs = [...support.matchAll(/^\s*import\b[^'"]*['"]([^'"]+)['"]/gm)].map((m) => m[1]);
  assert.deepEqual(specs.filter((s) => !s.startsWith('node:')), [], 'support.mjs が node 以外のものを import している（shot.mjs が node_modules なしで動かなくなる）');
  assert.ok(!/\bimport\s*\(/.test(support) && !/\brequire\s*\(/.test(support), 'support.mjs が動的 import / require をしている');
  // 値の形：shot が `${幅}x${高さ}` の文字列にする
  const mod = await import(require('node:url').pathToFileURL(path.join(ROOT, 'tests', 'e2e', 'support.mjs')).href);
  assert.ok(Array.isArray(mod.SHORT_SCREENS) && mod.SHORT_SCREENS.length > 0, 'SHORT_SCREENS が空か配列でない');
  for (const s of mod.SHORT_SCREENS) assert.match(s, /^[a-z][a-z0-9-]*$/, `SHORT_SCREENS の名前が画面名の形でない：${s}`);
  assert.equal(new Set(mod.SHORT_SCREENS).size, mod.SHORT_SCREENS.length, 'SHORT_SCREENS に重複がある');
  assert.ok(Number.isInteger(mod.SHORT_VIEWPORT.width) && Number.isInteger(mod.SHORT_VIEWPORT.height), 'SHORT_VIEWPORT が整数の幅と高さでない');
  assert.equal(mod.SHORT_VIEWPORT.height, 560, '企画書 V：高さ560でも1画面に収める');
});

// ---- e2e の比較 ----

const E2E_DIR = path.join(ROOT, 'tests', 'e2e');
// tests/e2e/ の下のフォルダ（seeds/ など。T-306）も読む。基準画像のフォルダ（*-snapshots）と記録（.e2e）は除く
function listE2e(dir) {
  const out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.isDirectory()) {
      if (ent.name.startsWith('.') || ent.name.endsWith('-snapshots')) continue;
      out.push(...listE2e(path.join(dir, ent.name)));
    } else if (ent.name.endsWith('.mjs')) out.push(path.join(dir, ent.name));
  }
  return out;
}
const e2eFiles = listE2e(E2E_DIR).map((f) => path.relative(E2E_DIR, f).split(path.sep).join('/')).sort();

test('e2e：比較の設定は support.mjs の SHOT の1か所だけで、どの比較も SHOT をそのまま渡す', () => {
  let shots = 0;
  for (const name of e2eFiles) {
    const code = fs.readFileSync(path.join(E2E_DIR, name), 'utf8');
    const lines = code.split('\n').filter((l) => /\b(threshold|maxDiffPixels|maxDiffPixelRatio)\b/.test(l) && !/^\s*\/\//.test(l));
    if (name === 'support.mjs') assert.deepEqual(lines, ['export const SHOT = { threshold: 0.1, maxDiffPixels: 0 };']);
    else assert.deepEqual(lines, [], `${name} が比較の設定を自分で持っている`);
    for (const m of code.matchAll(/toHaveScreenshot\(([\s\S]*?)\);/g)) {
      shots++;
      assert.match(m[1], /,\s*SHOT$/, `${name} の toHaveScreenshot が SHOT をそのまま渡していない：${m[1]}`);
    }
  }
  assert.ok(shots > 0, '基準画像との比較（toHaveScreenshot）が1つもない');
  const config = read('e2e.config.mjs');
  assert.ok(!/\b(threshold|maxDiffPixels|maxDiffPixelRatio|failOnSkippedFailure)\b/.test(config), 'e2e.config.mjs が比較や飛ばし方の設定を持っている');
});

test('e2e：テストを飛ばす・失敗を合格に読み替える書き方がない', () => {
  for (const name of e2eFiles) {
    const code = fs.readFileSync(path.join(E2E_DIR, name), 'utf8');
    const bad = code.match(/\b(test|describe)\.(skip|skipIf|runIf|todo|fixme|fail|only|slow|configure)\b/);
    assert.equal(bad, null, `${name} に ${bad && bad[0]} がある`);
    assert.ok(!/\b(skip|retries|only)\s*:/.test(code), `${name} に skip: / retries: / only: の指定がある`);
  }
  const screens = read('tests', 'e2e', 'screens.e2e.mjs');
  assert.match(screens, /for \(const t of loadTargets\(\)\) \{\n  test\(t\.name, /, '全画面・全見本を回す形が変わった');
  for (const call of ['readSelftest(browser)', 'check(r, net)', 'guard(browser)']) {
    assert.ok(screens.includes(call), `screens.e2e.mjs が ${call} を呼んでいない`);
  }
});

// ---- 自己テストの物差し（企画書の数字） ----

test('CSS：タップする場所の最小は 44px、文字の最小は 12px（企画書 U6）。ほかの場所で上書きしない', () => {
  const dir = path.join(ROOT, 'src', 'styles');
  const found = { '--tap-min': [], '--fs-min': [] };
  for (const name of fs.readdirSync(dir).filter((n) => n.endsWith('.css'))) {
    const css = fs.readFileSync(path.join(dir, name), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const key of Object.keys(found)) {
      for (const m of css.matchAll(new RegExp(`${key}\\s*:\\s*([^;}]+)`, 'g'))) found[key].push(`${name}: ${m[1].trim()}`);
    }
  }
  assert.deepEqual(found['--tap-min'], ['base.css: 44px']);
  assert.deepEqual(found['--fs-min'], ['base.css: 12px']);
  // 画面のコードから書き換えない（読むのは自己テストだけ）
  const ui = path.join(ROOT, 'src', 'ui');
  for (const name of fs.readdirSync(ui).filter((n) => n.endsWith('.js') && !/^selftest/.test(n))) {
    assert.ok(!/--(tap|fs)-min/.test(fs.readFileSync(path.join(ui, name), 'utf8')), `src/ui/${name} が --tap-min / --fs-min に触っている`);
  }
});

test('自己テスト：全画面に共通の16項目が登録されている（消えていない。T-203 で主ボタン・13px、T-513 で縦の空き、M6 の回22b で値の抜け、T-727 で「高4」を足した）', () => {
  const code = read('src', 'ui', 'selftest.js');
  const names = [...code.matchAll(/ui\.registerSelfTest\('([^']+)',\s*function/g)].map((m) => m[1]);
  assert.deepEqual(names, [
    '起動エラーなし',
    '起動が終わった',
    '画面が描かれた',
    // M6 の回22b（D-161 (4)）：値の抜けの検査を全画面に共通にした
    '値の抜けがない（undefined・NaN など）',
    // T-727（D-198 (5)。E58）：高校を出たあとに「高4」以上の期の呼び方と「高校」の級が出ない
    '高校を出たあとに「高4」と「高校」の級が出ない',
    '横スクロールなし',
    '縦に1画面に収まる',
    'はみ出しなし',
    '名前が1行で枠に収まる',
    '1行の文字が折れていない',
    'いちばん下のボタンが主ボタン（V1）',
    'タップ領域が最小値以上',
    '文字が最小の大きさ以上（U6）',
    // T-203（K7・K8）：どの画面にも主ボタンがちょうど1つ。ラベルと項目名は13px以上（企画書 U6）
    '主ボタンがちょうど1つある',
    'ラベルと項目名が13px以上（U6）',
    // T-513（D-138 (e)・D-139・D-140 (5)）：縦に長い画面で、いちばん大きい縦の空きが画面ごとの上限以下（表 VGAP_LIMITS）
    '縦の空きが上限以下（高さ700以上。D-138 (e)）',
  ]);
  // 共通の項目は、画面を絞らない（{ screen } を付けると、その画面でしか動かない）
  assert.ok(!/registerSelfTest\([^;]*\{\s*screen\s*:/.test(code.replace(/\/\/.*$/gm, '')), 'selftest.js の共通の項目に screen の絞り込みがある');
  assert.match(code, /var EPSILON_PX = 1;/, '誤差の許し（EPSILON_PX）は 1px');
  // 「高4」の検査が拾う字（高4〜高9 と2桁）と、読み上げの名前も見ること（減らしていない。T-727）
  assert.ok(code.includes('var BAD_TERM = /高\\s*(?:[4-9]|[1-9]\\d)/;'), '「高4」の検査が拾う字（BAD_TERM）が変わっている');
  assert.ok(code.includes("querySelectorAll('[aria-label], [title], [alt]')"), '「高4」の検査が、読み上げの名前を見ていない');
  // 値の抜けの検査が拾う言葉（減らしていない）
  assert.ok(code.includes('var HOLE_WORDS = /\\bundefined\\b|\\bNaN\\b|\\bnull\\b|\\bInfinity\\b|\\[object [A-Za-z]+\\]/;'), '値の抜けで拾う言葉（HOLE_WORDS）が変わっている');
});

test('縦の空きの検査：測る高さと上限の表と外す見本が完了条件のとおり（緩めていない。T-513・T-514・D-140 (5)・D-141）', () => {
  const code = read('src', 'ui', 'selftest.js').replace(/\/\/.*$/gm, '');
  // 高さ700以上だけで効く
  assert.match(code, /var VGAP_FROM = 700;/, '縦の空きを測る高さ（700）が変わった');
  // 上限の表：practice・fight は15%、promote と知らせの画面は20%。ほかの画面は20%まで（T-516 が足す。15%・20%を上回る値は緩めになる）
  const table = (code.match(/var VGAP_LIMITS = \{([\s\S]*?)\};/) || [])[1];
  assert.ok(table, 'VGAP_LIMITS の表が見つからない');
  const limits = {};
  for (const m of table.matchAll(/(\w+)\s*:\s*([0-9.]+)/g)) limits[m[1]] = Number(m[2]);
  assert.equal(limits.practice, 0.15, 'practice の上限は15%（T-513）');
  assert.equal(limits.fight, 0.15, 'fight の上限は15%（T-514）');
  assert.equal(limits.promote, 0.2, 'promote の上限は20%（T-514）');
  // T-515a・T-515b で足した知らせの画面（表から外すと、その画面は検査されなくなる）
  for (const name of ['protest', 'milestone', 'injury', 'gymrank', 'honor', 'transfer', 'advice', 'titlechoice', 'classchange']) {
    assert.equal(limits[name], 0.2, `${name} の上限は20%（T-515a・T-515b）`);
  }
  for (const [name, v] of Object.entries(limits)) assert.ok(v <= 0.2, `${name} の上限 ${v} が20%を越えている`);
  // 外す画面（result・book・howto・sim・title）は表に入れない。入れるのは検査する画面だけ
  for (const name of ['result', 'book', 'howto', 'sim', 'title']) assert.ok(!(name in limits), `${name} は上限を決めない画面`);
  // T-516b：表にない画面は既定の20%で検査する（あとで足す画面も検査される）。外す画面は名前の5つだけで、ここに足すと
  // その画面が検査されなくなる（tests/build/vgap-limits.test.js は dev-ui の持ち場なので、こちらでも見る。M5 の回35）
  assert.match(code, /var VGAP_DEFAULT = 0\.2;/, '表にない画面の上限（既定）は20%');
  const skip = (code.match(/var VGAP_SKIP = \[([^\]]*)\];/) || [])[1];
  assert.ok(skip !== undefined, 'VGAP_SKIP の表が見つからない');
  assert.deepEqual([...skip.matchAll(/'([^']+)'/g)].map((m) => m[1]), ['result', 'book', 'howto', 'sim', 'title']);
  assert.ok(!/VGAP_SKIP\s*=\s*VGAP_SKIP\.concat|VGAP_SKIP\.push/.test(code), '外す画面を後から足している');
  assert.match(code, /ui\.verticalGapLimit = function \(screen\) \{\s*if \(VGAP_SKIP\.indexOf\(screen\) >= 0\) return null;\s*return Object\.prototype\.hasOwnProperty\.call\(VGAP_LIMITS, screen\) \? VGAP_LIMITS\[screen\] : VGAP_DEFAULT;\s*\};/, '上限を引く形が変わった（外す画面を別の条件で足していないか）');
  // 演出の途中の見本で外してよいのは名前の5つだけ（fight:rounds・promote:rise は D-141、protest:reveal・gymrank:announce は
  // D-167、honor:walk は D-168 (2)。どれも演出を出し切った状態が上限以下であることが条件）。印や条件で広く外さない
  const mid = (code.match(/var VGAP_MID_EFFECT = \[([^\]]*)\];/) || [])[1];
  assert.ok(mid !== undefined, 'VGAP_MID_EFFECT の表が見つからない');
  assert.deepEqual([...mid.matchAll(/'([^']+)'/g)].map((m) => m[1]), ['fight:rounds', 'promote:rise', 'protest:reveal', 'gymrank:announce', 'honor:walk']);
  assert.ok(!/VGAP_MID_EFFECT\s*=\s*VGAP_MID_EFFECT\.concat|VGAP_MID_EFFECT\.push/.test(code), '外す見本を後から足している');
  // T-518：勇退の花道の飾り（画面いっぱいの地の絵）は塗りと数えない。表から消すと、honor の検査が何も見なくなる
  const decor = (code.match(/var VGAP_DECOR = \[([^\]]*)\];/) || [])[1];
  assert.ok(decor !== undefined, 'VGAP_DECOR の表が見つからない');
  const decorNames = [...decor.matchAll(/'([^']+)'/g)].map((m) => m[1]);
  for (const sel of ['.hn-walk', '.hn-aisle', '.hn-petal']) assert.ok(decorNames.includes(sel), `${sel} が塗りと数えない飾りの表にない`);
  // 検査そのものが、上限を越えたら不合格を返す形のまま（越えを合格にする分岐を足していない）
  assert.match(code, /if \(big\.size > max \+ EPSILON_PX\) return where/, '上限を越えたら不合格にする行が変わった');
  assert.match(code, /var EPSILON_PX = 1;/);
});

// ---- 持ち場（誰がどのファイルを書いてよいか） ----

// CLAUDE.md「ディレクトリの持ち主」の表を { 役: [パス] } にする
function ownersFromRules() {
  const rules = read('CLAUDE.md');
  const start = rules.indexOf('## ディレクトリの持ち主');
  const section = rules.slice(start, rules.indexOf('\n## ', start + 1));
  const out = {};
  for (const line of section.split('\n')) {
    const cells = line.split('|').map((c) => c.trim());
    if (cells.length < 4 || cells[1] === 'パス' || /^-+$/.test(cells[1])) continue;
    const role = cells[2].replace(/（.*$/, '').trim();
    out[role] = backticked(cells[1]).filter(isPath);
  }
  return out;
}

// docs/dev-plan.md 2節の体制の表の「書けるもの」
function ownersFromPlan() {
  const out = {};
  for (const line of read('docs', 'dev-plan.md').split('\n')) {
    const cells = line.split('|').map((c) => c.trim());
    if (cells.length < 6 || !/^(メインセッション|`\.claude\/agents\/)/.test(cells[2])) continue;
    out[cells[1].replace(/（.*$/, '').trim()] = backticked(cells[4]).filter(isPath);
  }
  return out;
}

const RULE_NAME = { pm: 'pm', pmo: 'pmo', 'dev-engine': 'dev-engine', 'dev-ui': 'dev-ui', qa: 'qa', e2e: 'e2e' };
const PLAN_NAME = { pm: 'PM', pmo: 'PMO', 'dev-engine': 'dev-engine', 'dev-ui': 'dev-ui', qa: 'qa', e2e: 'e2e' };

test('持ち場：CLAUDE.md の表と、計画書の体制の表（書けるもの）が同じ', () => {
  const rules = ownersFromRules();
  const plan = ownersFromPlan();
  assert.deepEqual([...plan.PO].sort(), [...rules.PO].sort(), 'PO の持ち場が違う');
  for (const role of Object.keys(RULE_NAME)) {
    assert.ok(rules[RULE_NAME[role]], `CLAUDE.md の表に ${role} の行がない`);
    assert.ok(plan[PLAN_NAME[role]], `計画書の表に ${role} の行がない`);
    assert.deepEqual([...plan[PLAN_NAME[role]]].sort(), [...rules[RULE_NAME[role]]].sort(), `${role} の持ち場が違う`);
  }
  assert.deepEqual(plan['シニアPM'], [], 'シニアPM は書けるものを持たない');
});

// T-159 の1回目の検証で差し戻した2件（定義 dev-engine の持ち場に tests/helpers/ がない、README.md に持ち主がいない）は、
// 再検証（2026-12-09、docs/qa/log.md）で直ったことを確かめて、todo から外した。
// 差し戻した食い違いを直るまで置くときは、test の第2引数に { todo: '理由' } を付ける（件数は tools/gate.mjs の「注意」に出る）

for (const role of Object.keys(RULE_NAME)) {
  test(`持ち場：定義 ${role} の言う持ち場が、CLAUDE.md の表と同じ`, () => {
    const body = read('.claude', 'agents', `${role}.md`);
    // 「持ち場は `a`、`b` です」か、PMO の「書き換えてよいのは `a` だけです」
    const m = body.match(/(?:持ち場は|書き換えてよいのは)([^。\n]*?)(?:です|だけです)/);
    assert.ok(m, `定義 ${role} に、持ち場を言う文がない`);
    assert.deepEqual(backticked(m[1]).filter(isPath).sort(), [...ownersFromRules()[RULE_NAME[role]]].sort());
  });
}

test('持ち場：リポジトリのどのファイルにも、持ち主がちょうど1人いる', () => {
  const rules = ownersFromRules();
  // ツールが作るもの・入れないもの（CLAUDE.md「ディレクトリの持ち主」の前書きと .gitignore）
  const SKIP = ['.git/', 'node_modules/', 'dist/', 'docs/qa/shots/', '.e2e/', '.gate/'];
  const files = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
      const rel = dir ? `${dir}/${e.name}` : e.name;
      if (e.isDirectory()) {
        if (!SKIP.includes(`${rel}/`)) walk(rel);
      } else if (e.name !== 'settings.local.json') files.push(rel);
    }
  };
  walk('');
  const owns = (p, file) => (p.endsWith('/') ? file.startsWith(p) : file === p);
  const none = [];
  const many = [];
  for (const file of files) {
    const who = Object.keys(rules).filter((role) => rules[role].some((p) => owns(p, file)));
    if (who.length === 0) none.push(file);
    if (who.length > 1) many.push(`${file}（${who.join('・')}）`);
  }
  assert.deepEqual(many, [], '持ち主が2人以上いるファイル');
  assert.deepEqual(none, [], '持ち主のいないファイル');
});
