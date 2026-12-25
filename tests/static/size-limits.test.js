'use strict';
// 1枚の大きさの上限の既定値が黙って変わらないこと（持ち主：qa。T-703）。
// 本番の1枚は 700KB（716800 バイト）、検査用の1枚の見張りは 1200KB（1228800 バイト。D-188 の (1)）。
// 上限ちょうどは合格、1バイト超えは不合格。値を変えるときは、決定の記録を残してこのテストも直す。

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const PROD = 700 * 1024;
const WATCH = 1200 * 1024;

// ほかの検査に当たらない、ちょうど bytes バイトの HTML
function html(bytes) {
  const head = '<!DOCTYPE html><meta name="viewport" content="width=device-width, initial-scale=1"><!--';
  const tail = '-->';
  return head + 'x'.repeat(bytes - head.length - tail.length) + tail;
}

// 大きさの引数を付けずに check.mjs を回す
function check(prod, watch) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dopa-size-'));
  try {
    const page = path.join(dir, 'index.html');
    const testPage = path.join(dir, 'index.test.html');
    fs.writeFileSync(page, html(prod));
    fs.writeFileSync(testPage, html(watch));
    const r = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'check.mjs'), '--dist', page, '--test-dist', testPage, '--no-src'], { cwd: ROOT, encoding: 'utf8' });
    return { status: r.status, failed: r.stdout.split('\n').filter((l) => l.startsWith('不合格: ')) };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test('本番 700KB ちょうど・検査用 1200KB ちょうどは合格する', () => {
  assert.deepEqual(check(PROD, WATCH), { status: 0, failed: [] });
});

test('本番が 700KB を1バイト超えると、本番のサイズだけが不合格になる', () => {
  const r = check(PROD + 1, WATCH);
  assert.equal(r.status, 1);
  assert.equal(r.failed.length, 1);
  assert.match(r.failed[0], /本番のサイズが 700KB 以下/);
});

test('検査用が 1200KB を1バイト超えると、見張りだけが不合格になる', () => {
  const r = check(PROD, WATCH + 1);
  assert.equal(r.status, 1);
  assert.equal(r.failed.length, 1);
  assert.match(r.failed[0], /検査用のサイズが見張りの 1200KB 以下/);
});
