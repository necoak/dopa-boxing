'use strict';
// tools/sim.mjs を並べて回しても、並べなくても同じ（M7 の T-721。D-198 (2)）。人数はいちばん小さい10人（形の確認だけ。合否の数は見ない）。
// 既定の人数で同じことは、作ったときに手で確かめた（docs/backlog.md「T-721 の残り」の完了条件10）
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFile } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const SIM = path.join('tools', 'sim.mjs');

function run(root, args) {
  return new Promise((done) => {
    execFile(process.execPath, [path.join(root, SIM), '--n', '10', ...args], { maxBuffer: 1 << 26 }, (err, stdout, stderr) => {
      done({ code: err ? err.code : 0, stdout, stderr });
    });
  });
}

// sim が読むものだけを写し、sim.mjs の from を to に替える（わざと壊す）
function brokenCopy(t, from, to) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dopa-sim-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const d of ['src/engine', 'tests/helpers', 'tools']) fs.cpSync(path.join(ROOT, d), path.join(dir, d), { recursive: true });
  const file = path.join(dir, SIM);
  const code = fs.readFileSync(file, 'utf8');
  assert.strictEqual(code.split(from).length, 2, '壊す場所が1つに決まらない: ' + from);
  fs.writeFileSync(file, code.replace(from, () => to));
  return dir;
}

// 1行目の秒の数だけを落とす
const strip = (text) => {
  const at = text.indexOf('\n');
  return text.slice(0, at).replace(/（[\d.]+秒）／[\d.]+秒/, '（_秒）／_秒') + text.slice(at);
};

const WORKER = "parentPort.on('message', (job) => parentPort.postMessage(runJob(engine, job)));";

test('sim：4並列と、並べない形（--jobs 1。worker を使わない）の出力が、秒の数のほか文字まで同じ', async (t) => {
  // 並べない形は、worker が必ず落ちる写しで回す（worker を1つでも使えば合否が出ない）
  const noWorker = brokenCopy(t, WORKER, "throw new Error('worker を使った');");
  const [four, one] = await Promise.all([run(ROOT, ['--jobs', '4']), run(noWorker, ['--jobs', '1'])]);
  for (const r of [four, one]) {
    assert.ok(r.code === 0 || r.code === 1, '終了コード ' + r.code + '\n' + r.stderr);
    assert.strictEqual(r.stderr, '');
    assert.match(r.stdout, /^結果: \d+\/25 合格/m);
  }
  assert.notStrictEqual(strip(four.stdout), four.stdout, '秒の数の形が変わった');
  assert.strictEqual(strip(four.stdout), strip(one.stdout));
  assert.strictEqual(four.code, one.code);
});

test('sim：worker が1つでも落ちたら（投げる・黙って終わる）、合否を出さず、終了コード2で終わる', async (t) => {
  const inJob = (what) => WORKER.replace('(job) => ', '(job) => job.kind === \'same\' ? ' + what + ' : ');
  const copies = [inJob("(() => { throw new Error('わざと'); })()"), inJob('process.exit(0)')].map((to) => brokenCopy(t, WORKER, to));
  for (const r of await Promise.all(copies.map((dir) => run(dir, ['--jobs', '2'])))) {
    assert.strictEqual(r.code, 2, r.stderr);
    assert.strictEqual(r.stdout, '');
    assert.match(r.stderr, /合否を出さずに止めます/);
  }
});

// M7 の T-730（D-200 (3)）：移籍の話を受ける／断るの測りは、別の指定（--transfer）で回し、ふだんの測りの出力には出ない
test('sim：--transfer は移籍の測りだけを出し（I1〜I25 は出ない）、4並列と並べない形の出力が秒の数のほか同じ。ふだんの測りには出ない', async () => {
  const [four, one, usual] = await Promise.all([run(ROOT, ['--transfer', '--jobs', '4']), run(ROOT, ['--transfer', '--jobs', '1']), run(ROOT, ['--jobs', '2'])]);
  const seconds = (text) => text.replace(/[\d.]+秒）/, '_秒）');
  for (const r of [four, one]) {
    assert.ok(r.code === 0 || r.code === 1, '終了コード ' + r.code + '\n' + r.stderr);
    assert.strictEqual(r.stderr, '');
    assert.match(r.stdout, /^結果: \d+\/10 合格/m);
    assert.ok(!/I25/.test(r.stdout));
  }
  assert.strictEqual(seconds(four.stdout), seconds(one.stdout));
  assert.ok(!/移籍の話を受ける/.test(usual.stdout));
});
