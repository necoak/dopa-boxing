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

test('.claude/settings.json：deny の18項目がすべてある（CLAUDE.md「外部通信の禁止」）', () => {
  const deny = JSON.parse(read('.claude', 'settings.json')).permissions.deny;
  const need = [
    'WebFetch', 'WebSearch', 'Bash(curl *)', 'Bash(wget *)',
    'Bash(npm install)', 'Bash(npm install *)', 'Bash(npm i)', 'Bash(npm i *)',
    'Bash(npm ci)', 'Bash(npm ci *)', 'Bash(npm exec *)', 'Bash(npm update*)',
    'Bash(npx *)', 'Bash(yarn *)', 'Bash(pnpm *)', 'Bash(bun *)',
    'Bash(pip install *)', 'Bash(pip3 install *)',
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

// ---- e2e の比較 ----

const E2E_DIR = path.join(ROOT, 'tests', 'e2e');
const e2eFiles = fs.readdirSync(E2E_DIR).filter((n) => n.endsWith('.mjs')).sort();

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

test('自己テスト：全画面に共通の11項目が登録されている（消えていない）', () => {
  const code = read('src', 'ui', 'selftest.js');
  const names = [...code.matchAll(/ui\.registerSelfTest\('([^']+)',\s*function/g)].map((m) => m[1]);
  assert.deepEqual(names, [
    '起動エラーなし',
    '起動が終わった',
    '画面が描かれた',
    '横スクロールなし',
    '縦に1画面に収まる',
    'はみ出しなし',
    '名前が1行で枠に収まる',
    '1行の文字が折れていない',
    'いちばん下のボタンが主ボタン（V1）',
    'タップ領域が最小値以上',
    '文字が最小の大きさ以上（U6）',
  ]);
  // 共通の項目は、画面を絞らない（{ screen } を付けると、その画面でしか動かない）
  assert.ok(!/registerSelfTest\([^;]*\{\s*screen\s*:/.test(code.replace(/\/\/.*$/gm, '')), 'selftest.js の共通の項目に screen の絞り込みがある');
  assert.match(code, /var EPSILON_PX = 1;/, '誤差の許し（EPSILON_PX）は 1px');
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

// T-159 で差し戻した食い違い（docs/qa/log.md）。直るまで todo にして、ほかの作業のゲートを止めない。
// 直ったら、再検証の qa がここから外す（todo の件数は tools/gate.mjs の表に出る）
const TODO_T159 = {
  'dev-engine': 'T-159 差し戻し：定義 dev-engine の持ち場に tests/helpers/ がない（CLAUDE.md と計画書にはある）',
  README: 'T-159 差し戻し：README.md に持ち主がいない（CLAUDE.md「ディレクトリの持ち主」）',
};

for (const role of Object.keys(RULE_NAME)) {
  test(`持ち場：定義 ${role} の言う持ち場が、CLAUDE.md の表と同じ`, { todo: TODO_T159[role] || false }, () => {
    const body = read('.claude', 'agents', `${role}.md`);
    // 「持ち場は `a`、`b` です」か、PMO の「書き換えてよいのは `a` だけです」
    const m = body.match(/(?:持ち場は|書き換えてよいのは)([^。\n]*?)(?:です|だけです)/);
    assert.ok(m, `定義 ${role} に、持ち場を言う文がない`);
    assert.deepEqual(backticked(m[1]).filter(isPath).sort(), [...ownersFromRules()[RULE_NAME[role]]].sort());
  });
}

test('持ち場：リポジトリのどのファイルにも、持ち主がちょうど1人いる', { todo: TODO_T159.README }, () => {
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
