'use strict';
// 待ち時間の置き場所（T-207。持ち主：dev-ui）。
// タップなしで先へ進む画面の待ち時間は src/ui/timing.js の1か所にまとめる（docs/backlog.md M2 の申し送り。M4 の演出の入口）。
// 画面のファイルが setTimeout を直に呼んで、待ち時間が散らばらないことを確かめる。
// あわせて、予約・取り消し・数え方（ui.timing.after・cancelAll・pending）が約束どおりに動くことを、偽の時計で確かめる。

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..', '..');
const UI_DIR = path.join(ROOT, 'src', 'ui');

// コメントの行を除いた中身（// と /* */ の行だけを落とす簡単な読み方。文字列の中の setTimeout は書かない約束）
function code(name) {
  return fs
    .readFileSync(path.join(UI_DIR, name), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .filter((l) => !/^\s*\/\//.test(l))
    .join('\n');
}

test('待ち時間：画面のファイル（selftest*.js を除く）で setTimeout を呼ぶのは timing.js と、起動の app.js だけ', () => {
  const files = fs.readdirSync(UI_DIR).filter((n) => n.endsWith('.js') && !/^selftest/.test(n));
  const hits = files.filter((n) => /\bsetTimeout\s*\(/.test(code(n)));
  assert.deepEqual(hits.sort(), ['app.js', 'timing.js']);
  // app.js の setTimeout は起動の1か所（読み込みが済んでいるときに render を0ミリ秒で呼ぶ）だけ
  const app = code('app.js').match(/\bsetTimeout\s*\([^)]*\)/g) || [];
  assert.deepEqual(app, ['setTimeout(render, 0)']);
});

test('待ち時間：src/ui/order.json で timing.js は app.js と画面のファイルより前', () => {
  const order = JSON.parse(fs.readFileSync(path.join(UI_DIR, 'order.json'), 'utf8'));
  const at = (n) => order.indexOf(n);
  assert.ok(at('timing.js') >= 0, 'order.json に timing.js がない');
  assert.ok(at('timing.js') < at('app.js'));
  for (const n of order.filter((x) => /^screen-/.test(x))) assert.ok(at('timing.js') < at(n), `${n} より後ろ`);
});

// 偽の時計で timing.js を読み込む
function load() {
  const queue = [];
  let now = 0;
  let seq = 0;
  const sandbox = {
    setTimeout: (fn, ms) => {
      seq += 1;
      queue.push({ id: seq, at: now + ms, fn });
      return seq;
    },
    clearTimeout: (id) => {
      const i = queue.findIndex((x) => x.id === id);
      if (i >= 0) queue.splice(i, 1);
    },
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(UI_DIR, 'timing.js'), 'utf8'), sandbox, { filename: 'src/ui/timing.js' });
  const advance = (ms) => {
    now += ms;
    for (;;) {
      queue.sort((a, b) => a.at - b.at);
      if (!queue.length || queue[0].at > now) break;
      queue.shift().fn();
    }
  };
  return { timing: sandbox.Dopa.ui.timing, advance };
}

test('待ち時間：gymrank の待ち時間があり、表にない名前は例外', () => {
  const { timing } = load();
  assert.ok(timing.wait('gymrank') > 0);
  assert.ok(timing.names().includes('gymrank'));
  assert.throws(() => timing.wait('zzz'), /表にない名前/);
});

test('待ち時間：after は待ち時間のあとに1回だけ呼ぶ。取り消せば呼ばない。cancelAll で全部取り消す', () => {
  const { timing, advance } = load();
  const ms = timing.wait('gymrank');
  let n = 0;
  timing.after('gymrank', () => (n += 1));
  assert.equal(timing.pending(), 1);
  advance(ms - 1);
  assert.equal(n, 0);
  advance(1);
  assert.equal(n, 1);
  assert.equal(timing.pending(), 0);
  advance(ms * 3);
  assert.equal(n, 1);

  const cancel = timing.after('gymrank', () => (n += 10));
  cancel();
  assert.equal(timing.pending(), 0);
  advance(ms);
  assert.equal(n, 1);

  timing.after('gymrank', () => (n += 100));
  timing.after('gymrank', () => (n += 100));
  assert.equal(timing.pending(), 2);
  timing.cancelAll();
  assert.equal(timing.pending(), 0);
  advance(ms);
  assert.equal(n, 1);
});
