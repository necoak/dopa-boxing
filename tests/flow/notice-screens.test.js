'use strict';
// 知らせの画面の目標の1行と、王者の選択の「防衛が苦しい」の強調（持ち主：qa。M5 の回29 で足した）。
//
// docs/backlog.md T-515a の1・T-515b の1・2 から書く。
//   - 目標の1行（view.goal）は高さ 700 以上だけに出す。勇退・ドクターストップ・3回目の不合格（引退になる形）など、
//     引退に向かう画面では出さない（断ると引退になる勧告 advice:last も同じ）。画面の自己テストは「欄がない」を
//     view.goal を見ずに合格にするので、出るはずの画面で欄が消えても拾えない。ここで見本ごとに決めて見る
//   - 王者の選択は、view.danger に defenseHard があれば次の防衛戦の箱を強調する（高さ 700 以上）。
//     いまの見本はどれも defenseHard がなく、画面の自己テストは「defenseHard なし」で通るだけなので、
//     検査用の1枚の写しで config の境目（defenseHardRate）を上げて、警告を出させて見る
// Chrome がない環境では skip（合格ではない）。

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const PAGE = path.join(ROOT, 'dist', 'index.test.html');
const SHOT = path.join(ROOT, 'tools', 'shot.mjs');
const NO_CHROME = 2;
const TALL = '390x844';
const SHORT = '360x640';

const SCREENS = ['protest', 'milestone', 'injury', 'gymrank', 'honor', 'transfer', 'advice', 'titlechoice', 'classchange'];
// 引退に向かう画面の見本（目標の欄を出さない）。見本の名前は tools/shot.mjs の表の言い方
const NO_GOAL = ['honor', 'honor-walk', 'injury-stop', 'injury-stop-fade', 'protest-last', 'advice-last'];

// 画面の中の式。目標の欄と「防衛が苦しい」の言葉が見えているかを1行にする
const PROBE = `(() => {
  const root = document.getElementById('app');
  const shown = (n) => {
    if (!n) return 'none';
    const cs = getComputedStyle(n);
    const r = n.getBoundingClientRect();
    return cs.display === 'none' || cs.visibility === 'hidden' || r.width === 0 || r.height === 0 ? 'hidden' : 'shown';
  };
  const goal = root.querySelector('[data-notice-goal]');
  const word = root.querySelector('[data-danger-label]');
  const text = goal && goal.querySelector('[data-goal]') ? goal.querySelector('[data-goal]').textContent.trim() : '';
  const box = root.querySelector('[data-odds="defend"]');
  const other = root.querySelector('[data-odds="moveUp"]');
  const bg = (n) => (n ? getComputedStyle(n).backgroundColor : '');
  return 'PROBE ' + JSON.stringify({ goal: shown(goal), goalText: text, danger: shown(word), dangerText: word ? word.textContent.trim() : '', defendBg: bg(box), otherBg: bg(other) });
})()`;

function probe(t, screens, edit) {
  const b = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'build.mjs')], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(b.status, 0, `ビルドできない：${b.stdout}${b.stderr}`);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dopa-notice-'));
  try {
    const page = path.join(dir, 'page.html');
    const src = fs.readFileSync(PAGE, 'utf8');
    fs.writeFileSync(page, edit ? edit(src) : src);
    const evalFile = path.join(dir, 'probe.js');
    fs.writeFileSync(evalFile, PROBE);
    const r = spawnSync(process.execPath, [SHOT, ...screens, '--dist', page, '--out', path.join(dir, 'shots'), '--sizes', `${TALL},${SHORT}`, '--eval', evalFile], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    if (r.status === NO_CHROME && /Chrome が見つかりません/.test(r.stdout + r.stderr)) {
      t.skip('Chrome がないので確かめていない（合格ではない）');
      return null;
    }
    assert.equal(r.status, 0, `撮影か自己テストが不合格\n${(r.stdout + r.stderr).slice(-3000)}`);
    const found = new Map();
    let label = null;
    for (const line of r.stdout.split('\n')) {
      const head = /^\[eval\] (\S+) (\d+x\d+)/.exec(line);
      if (head) label = `${head[1]} ${head[2]}`;
      const m = /PROBE (\{.*\})/.exec(line);
      if (m && label) { found.set(label, JSON.parse(m[1])); label = null; }
    }
    return found;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test('知らせの画面：目標の1行は高さ700以上だけに出し、引退に向かう画面には出さない（T-515a・T-515b）', (t) => {
  const found = probe(t, SCREENS);
  if (!found) return;
  const names = [...new Set([...found.keys()].map((k) => k.split(' ')[0]))];
  for (const screen of SCREENS) assert.ok(names.includes(screen), `${screen} が撮れていない`);
  for (const name of NO_GOAL) assert.ok(names.includes(name), `${name} が撮れていない（見本の名前が変わった）`);
  const bad = [];
  for (const name of names) {
    const tall = found.get(`${name} ${TALL}`);
    const short = found.get(`${name} ${SHORT}`);
    if (!tall || !short) { bad.push(`${name}：読めない`); continue; }
    if (NO_GOAL.includes(name)) {
      if (tall.goal !== 'none' || short.goal !== 'none') bad.push(`${name}：引退に向かう画面に目標の欄がある`);
    } else {
      if (tall.goal !== 'shown' || !tall.goalText) bad.push(`${name}：${TALL} で目標の欄が出ていない（${tall.goal}）`);
      if (short.goal === 'shown') bad.push(`${name}：${SHORT} で目標の欄が出ている`);
    }
  }
  assert.deepEqual(bad, []);
});

test('王者の選択：防衛が苦しいときは、高さ700以上で次の防衛戦の箱を強調する（T-515b の2）', (t) => {
  const found = probe(t, ['titlechoice'], (src) => {
    const re = /defenseHardRate:\s*0?\.5\b/g;
    assert.equal((src.match(re) || []).length, 1, '検査用の1枚の defenseHardRate の書き方が変わった（この差し替えを直す）');
    return src.replace(re, 'defenseHardRate:1.01');
  });
  if (!found) return;
  const tall = [...found.entries()].filter(([k]) => k.endsWith(` ${TALL}`));
  const short = [...found.entries()].filter(([k]) => k.endsWith(` ${SHORT}`));
  assert.ok(tall.length >= 3 && short.length === tall.length, `王者の選択の見本が撮れていない（${found.size}）`);
  for (const [k, v] of tall) {
    assert.equal(v.danger, 'shown', `${k}：防衛が苦しい言葉が見えていない`);
    assert.ok(v.dangerText, `${k}：言葉が空`);
    assert.doesNotMatch(v.dangerText, /[%％]/, `${k}：% を出さない（D-150）`);
    assert.notEqual(v.defendBg, v.otherBg || 'rgba(0, 0, 0, 0)', `${k}：次の防衛戦の箱の地の色が、ほかの箱と同じ`);
  }
  for (const [k, v] of short) assert.notEqual(v.danger, 'shown', `${k}：高さ700未満の見た目を変えない`);
});
