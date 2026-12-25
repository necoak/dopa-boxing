'use strict';
// 連打の守り（T-702。D-188 (2)）。src/ui/timing.js の guard と、src/ui/game.js の entering() を node で読んで確かめる。
// 時計（performance.now）と setTimeout は試験の側で進める。画面の中の動き（早送り・タップの捨て方）は e2e の【動き】が見る（T-707）。
// - guard('verdict') は 800ms、guard('enter') は 250ms。境ちょうどで明ける。押しっぱなしは HOLD_RATE、動きを減らす設定でも短くしない
// - 倍率（setScale）は 1 までしかかけない（0 なら守りなし、2 や 100 でも延びない）
// - entering() は、別の画面から替わったときだけ数え始める。同じ画面の描き直し（スピンの前 ⇔ 止まったリール）では数え直さない

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { engineFiles, ROOT } = require('../helpers/engine.js');

function load({ reduced = false } = {}) {
  const clock = { now: 1000 };
  const attrs = {};
  const root = {
    getAttribute: (k) => (k in attrs ? attrs[k] : null),
    setAttribute: (k, v) => (attrs[k] = v),
    removeAttribute: (k) => delete attrs[k],
    firstElementChild: null,
  };
  const listeners = {};
  const sandbox = {
    console,
    performance: { now: () => clock.now },
    matchMedia: () => ({ matches: reduced }),
    setTimeout,
    clearTimeout,
    document: { visibilityState: 'visible', getElementById: () => root, documentElement: { removeAttribute() {}, setAttribute() {} }, addEventListener() {} },
    addEventListener: (type, fn) => (listeners[type] = listeners[type] || []).push(fn),
  };
  sandbox.globalThis = sandbox;
  const context = vm.createContext(sandbox);
  for (const file of [...engineFiles(), ...['timing.js', 'storage.js', 'sound.js', 'game.js'].map((n) => path.join(ROOT, 'src', 'ui', n))]) {
    vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: path.relative(ROOT, file) });
  }
  const { Dopa } = sandbox;
  Dopa.ui.params = { screen: null, preset: null, seed: '1', name: null, selftest: false };
  Dopa.ui.hasScreen = () => true;
  // 描くのに drawMs かかる画面（守りは描き終えてから数える）
  const draw = { ms: 0 };
  Dopa.ui.show = (name) => {
    root.setAttribute('data-screen', name);
    clock.now += draw.ms;
  };
  const node = { getBoundingClientRect: () => ({ left: 0, top: 0, right: 9, bottom: 9 }), addEventListener() {}, removeEventListener() {} };
  return { ui: Dopa.ui, clock, draw, node };
}

// 守りが明けるまでの長さ（ミリ秒。1ms ずつ進めて測る）
function lengthOf(clock, open) {
  const from = clock.now;
  while (!open()) {
    clock.now += 1;
    if (clock.now - from > 10_000) return Infinity;
  }
  return clock.now - from;
}

test('T-702：guard は決着 800ms・入れ替わり 250ms で明け、明けたあとは真のまま', () => {
  for (const reduced of [false, true]) {
    const { ui, clock } = load({ reduced });
    const t = ui.timing;
    for (const [name, ms] of [['verdict', 800], ['enter', 250]]) {
      const where = `${name}（動きを減らす設定 ${reduced}）`;
      const open = t.guard(name);
      assert.equal(open(), false, where + '：始めから明けている');
      assert.equal(lengthOf(clock, open), ms, where);
      clock.now += 5000;
      assert.equal(open(), true, where + '：明けたあとに閉じた');
      assert.equal(lengthOf(clock, t.guard(name, { hold: false })), ms, where + '：hold が偽');
      assert.equal(lengthOf(clock, t.guard(name, { hold: true })), ms * t.HOLD_RATE, where + '：押しっぱなし');
    }
  }
});

test('T-702：守りの倍率は 1 までしかかけない（0 なら守りなし）。待ち時間の表には入れない', () => {
  const { ui, clock } = load();
  const t = ui.timing;
  for (const [k, want] of [[0, 0], [0.5, 400], [1, 800], [2, 800], [100, 800]]) {
    t.setScale(k);
    assert.equal(lengthOf(clock, t.guard('verdict')), want, '倍率 ' + k);
  }
  t.setScale(1);
  assert.ok(!t.names().includes('verdict') && !t.names().includes('enter'));
  // 何も押さないときの待ち時間より短い（自動で進む前に、押して進める時間が残る）。動きを減らす設定でも
  assert.ok(800 < t.table().fight.reduced && 800 < t.table().fight.normal);
});

test('T-702：entering() は別の画面から替わったときだけ数え、描き終えてから 250ms で明ける', () => {
  const { ui, clock, draw, node } = load();
  const g = ui.game;
  assert.equal(g.entering(), false, '画面を移す前');
  draw.ms = 300; // 遅い端末：描くのに 300ms
  g.begin();
  const data = g.current();
  g.proceed(data, { screen: 'practice' });
  assert.equal(g.entering(), true, '描くのに時間がかかると守りが消えた');
  assert.equal(lengthOf(clock, () => !g.entering()), 250);
  // 同じ画面の描き直しでは数え直さない
  g.proceed(data, { screen: 'practice' });
  assert.equal(g.entering(), false, '同じ画面の描き直しで数え直した');
  // 別の画面へ
  g.proceed(data, { screen: 'fight' });
  assert.equal(g.entering(), true);
  clock.now += 249;
  assert.equal(g.entering(), true);
  // 守りのあいだの同じ画面の描き直しは、守りを消しも延ばしもしない
  draw.ms = 0;
  g.proceed(data, { screen: 'fight' });
  assert.equal(g.entering(), true);
  clock.now += 1;
  assert.equal(g.entering(), false);
  // 押しっぱなしのあいだは半分
  g.grip({ pointerId: 1 }, node, true);
  g.proceed(data, { screen: 'practice' });
  assert.equal(lengthOf(clock, () => !g.entering()), 125);
});
