'use strict';
// 連打の守り（T-702。D-188 (2)）。src/ui/timing.js の guard と、src/ui/game.js の entering() を node で読んで確かめる。
// 時計（performance.now）と setTimeout は試験の側で進める。画面の中の動き（スキップ・タップの捨て方）は skip.test.js と e2e の【動き】が見る（T-707・T-720）。
// - guard('verdict') は 800ms、guard('enter') は 250ms。境ちょうどで明ける。押しっぱなしは HOLD_RATE、動きを減らす設定でも短くしない
// - 倍率（setScale）は 1 までしかかけない（0 なら守りなし、2 や 100 でも延びない）
// - entering() は、別の画面から替わったときだけ数え始める。同じ画面の描き直し（スピンの前 ⇔ 止まったリール）では数え直さない
// - T-719：知らせ・選ぶ画面と結果カードの14画面は、描くたびに守り notice 500ms を数え、そのあいだの click を window の capture で全部捨てる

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
  // 登録された順に window の capture の受け手へ渡す。画面のボタンまで届いたら真（守りで捨てられたら偽）
  const fire = (type, isTrusted) => {
    let stopped = false;
    const ev = { type, isTrusted, preventDefault() {}, stopImmediatePropagation: () => (stopped = true) };
    for (const fn of listeners[type] || []) if (!stopped) fn(ev);
    return !stopped;
  };
  const node = { getBoundingClientRect: () => ({ left: 0, top: 0, right: 9, bottom: 9 }), addEventListener() {}, removeEventListener() {} };
  return { ui: Dopa.ui, clock, draw, node, fire, sandbox };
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

test('T-702：guard は決着 800ms・入れ替わり 250ms・知らせ 500ms・止め切ったリール 500ms で明け、明けたあとは真のまま', () => {
  for (const reduced of [false, true]) {
    const { ui, clock } = load({ reduced });
    const t = ui.timing;
    for (const [name, ms] of [['verdict', 800], ['enter', 250], ['notice', 500], ['halt', 500]]) {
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
  assert.ok(!t.names().includes('verdict') && !t.names().includes('enter') && !t.names().includes('notice'));
  // 何も押さないときの待ち時間より短い（自動で進む前に、押して進める時間が残る）。動きを減らす設定でも
  assert.ok(800 < t.table().fight.reduced && 800 < t.table().fight.normal);
});

test('T-720：guard の fn は、守りが明けた時に1回呼ばれる。守りなし（倍率0）なら、その場で呼ばれる', () => {
  const { ui, sandbox } = load();
  const timers = [];
  sandbox.setTimeout = (fn, ms) => timers.push([fn, ms]);
  let n = 0;
  ui.timing.guard('verdict', {}, () => n++);
  ui.timing.guard('verdict', { hold: true }, () => n++);
  assert.deepEqual(timers.map((t) => t[1]), [800, 400]);
  assert.equal(n, 0, '明ける前に呼ばれた');
  timers.forEach((t) => t[0]());
  assert.equal(n, 2);
  ui.timing.guard('verdict');
  ui.timing.setScale(0);
  ui.timing.guard('verdict', {}, () => n++);
  assert.equal(n, 3, '倍率0でその場で呼ばれない');
  assert.equal(timers.length, 2, 'fn のない守りか倍率0で時計を使った');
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

// T-719 の完了条件1の14画面（D-189 (3)・D-193 (2)）。src/ui/game.js の一覧から写さず、約束から書く
const NOTICES = ['gymrank', 'protest', 'promote', 'milestone', 'injury', 'honor', 'gym', 'transfer', 'seniors', 'weight', 'titlechoice', 'advice', 'classchange', 'result'];

test('T-719：14画面は描き終えてから 500ms のあいだ、click を全部捨てる。押しっぱなし・動きを減らす設定でも 500ms', () => {
  for (const reduced of [false, true]) {
    const { ui, clock, draw, node, fire } = load({ reduced });
    const g = ui.game;
    g.begin();
    const data = g.current();
    draw.ms = 300;
    for (const name of NOTICES) {
      // 同じ名前の画面が続くとき（2回目）も数え直す。3回目は押しっぱなしで着く
      for (const round of ['1つ目', '同じ画面が続く', '押しっぱなし']) {
        const where = `${name}・${round}（動きを減らす設定 ${reduced}）`;
        if (round === '押しっぱなし') {
          g.proceed(data, { screen: 'practice' });
          g.grip({ pointerId: 1 }, node, true);
        }
        g.proceed(data, { screen: name });
        // grip した押しの click は、今までどおり飲む印が受け持つ
        fire('pointerdown', true);
        const from = clock.now;
        for (const at of [0, 250, 499]) {
          clock.now = from + at;
          assert.equal(g.entering(), true, `${where}：${at}ms で守りが明けている`);
          assert.equal(fire('click', true), false, `${where}：${at}ms のタップが届いた`);
          assert.equal(fire('click', false), false, `${where}：${at}ms のプログラムの click が届いた`);
        }
        clock.now += 1;
        assert.equal(g.entering(), false, `${where}：500ms で明けない`);
        assert.equal(fire('click', true), true, `${where}：500ms のタップが届かない`);
      }
    }
  }
});

test('T-719：ほかの画面の click は止めない。倍率0では守りなし。タイトルとエンジンの外の画面に守りを持ち越さない', () => {
  const { ui, clock, fire } = load();
  const g = ui.game;
  Object.assign(ui, { open() {} });
  assert.equal(fire('click', true), true, '画面を移す前');
  g.begin();
  const data = g.current();
  for (const name of ['mode', 'create', 'created', 'practice', 'fight']) {
    g.proceed(data, { screen: name });
    assert.equal(g.entering(), true, name + '：250ms の守りがない');
    assert.equal(fire('click', true), true, name + '：click を止めた（守りは画面の側が見る）');
    assert.equal(lengthOf(clock, () => !g.entering()), 250, name);
  }
  // 守りの中で押したことは、明けたあとに残らない（飲む印を立てない）
  g.proceed(data, { screen: 'advice' });
  assert.equal(fire('click', true), false);
  clock.now += 500;
  assert.equal(fire('click', true), true, '守りの中のタップのあと、明けてからの1回目が届かない');
  for (const leave of [() => g.toTitle(), () => g.openOutside('howto')]) {
    g.proceed(data, { screen: 'result' });
    assert.equal(fire('click', true), false);
    leave();
    assert.equal(g.entering(), false, '進行の外の画面に守りが残った');
    assert.equal(fire('click', true), true);
  }
  ui.timing.setScale(0);
  g.proceed(data, { screen: 'result' });
  assert.equal(g.entering(), false);
  assert.equal(fire('click', true), true, '倍率0で守りが残った');
});
