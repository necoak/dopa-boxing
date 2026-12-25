'use strict';
// 押しっぱなし（T-404。docs/api.md 9節「押しっぱなし」「待ち時間」。PO の決定 D-100 (4)・D-107・D-108・D-114）。
// src/ui/timing.js と game.js を node で読み、画面の外から確かめる（画面の中の動きは e2e の【動き】(1)〜(5) が確かめる）：
// - Dopa.ui.timing.wait(name, { hold: true }) は、HOLD_SCENES（practice・fight と、同じ道の演出 reels・zone・round・ko・belt・defended・stakes〔T-514〕・card・skill〔T-610〕）
//   にだけ HOLD_RATE 0.5 をかける。gymrank は半分にしない。hold がない・偽なら今と同じ値。倍率（setScale）にも重ねてかける
// - Dopa.ui.timing.after(name, fn, opts) は wait(name, opts) の長さを待つ
// - Dopa.ui.game.grip(ev, node, on)：on が真なら holding() が真。その押しの pointerup・pointercancel（window でも、押した node でも）、
//   touchend、指が押し始めの枠の外へ出る、blur、ページが隠れる で終わる。ほかの指（pointerId が違う）では終わらない
// - grip のあとは、次の pointerdown・keydown まで、本物の click（isTrusted）を1回だけ飲む。プログラムの click は飲まない
// - Dopa.ui.game.reelHold(data)（D-118）：練習の止まったリールの reels・zone・practice に半分をかけるのは、続けて回した期
//   （draft.auto）で押しっぱなしのときだけ。押し始め（pointerdown）で回した期は、指を押したままでも元の長さ

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { engineFiles, ROOT } = require('../helpers/engine.js');

const UI_FILES = ['timing.js', 'storage.js', 'sound.js', 'game.js'].map((n) => path.join(ROOT, 'src', 'ui', n));

// window と document に似せたもの。addEventListener の受け手を種類ごとに溜め、fire で呼ぶ
function load() {
  const errors = [];
  const listeners = {};
  const docListeners = {};
  const quiet = Object.assign(Object.create(console), { error: (...a) => errors.push(a.join(' ')) });
  const attrs = () => ({ removeAttribute() {}, setAttribute() {} });
  const doc = {
    visibilityState: 'visible',
    getElementById: () => attrs(),
    documentElement: attrs(),
    addEventListener: (type, fn) => (docListeners[type] = docListeners[type] || []).push(fn),
  };
  const sandbox = {
    console: quiet,
    document: doc,
    setTimeout,
    clearTimeout,
    addEventListener: (type, fn) => (listeners[type] = listeners[type] || []).push(fn),
  };
  sandbox.globalThis = sandbox;
  const context = vm.createContext(sandbox);
  for (const file of [...engineFiles(), ...UI_FILES]) {
    vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: path.relative(ROOT, file) });
  }
  const Dopa = sandbox.Dopa;
  Dopa.ui.params = { screen: null, preset: null, seed: null, name: null, selftest: false };
  const fire = (type, ev) => {
    const e = ev || {};
    e.type = type;
    for (const fn of listeners[type] || []) fn(e);
    return e;
  };
  const fireDoc = (type) => (docListeners[type] || []).forEach((fn) => fn({ type }));
  return { Dopa, errors, fire, fireDoc, doc, sandbox };
}

// 押した「スピン」に似せたもの。枠は (0,0)〜(100,50)。受け手を溜め、fire で呼ぶ
function fakeNode() {
  const on = {};
  return {
    on,
    getBoundingClientRect: () => ({ left: 0, top: 0, right: 100, bottom: 50, width: 100, height: 50 }),
    addEventListener: (type, fn) => (on[type] = on[type] || []).push(fn),
    removeEventListener: (type, fn) => {
      on[type] = (on[type] || []).filter((f) => f !== fn);
    },
    fire(type, ev) {
      for (const fn of (on[type] || []).slice()) fn(Object.assign({ type }, ev || {}));
    },
  };
}

// click の事に似せたもの（飲まれたかを見る）
function click(isTrusted) {
  const e = { isTrusted, prevented: false, stopped: false };
  e.preventDefault = () => (e.prevented = true);
  e.stopImmediatePropagation = () => (e.stopped = true);
  return e;
}

const down = (id) => ({ pointerId: id, pointerType: 'touch', isPrimary: true, button: 0, clientX: 50, clientY: 25 });

test('T-404：wait の hold は HOLD_SCENES にだけ HOLD_RATE（0.5）をかける。gymrank は半分にしない', () => {
  const { Dopa, errors } = load();
  const t = Dopa.ui.timing;
  assert.equal(t.HOLD_RATE, 0.5);
  const names = t.holdNames();
  // T-514 で大一番の予告の段 stakes を足した（D-140 (6)：押しっぱなしでは半分の長さで見せて流す）。
  // T-610 で対戦カードの段 card と必殺技のカットイン skill を足した（同じ試合の道の演出）
  // T-704 で KO負けの倒れる段 koLoss を足した（同じ試合の道の演出）
  assert.deepEqual([...names].sort(), ['belt', 'card', 'defended', 'fight', 'ko', 'koLoss', 'practice', 'reels', 'round', 'skill', 'stakes', 'zone']);
  for (const name of names) assert.ok(t.names().includes(name), name + ' が timing の場面にない');
  for (const k of [1, 2, 0.25, 0]) {
    t.setScale(k);
    for (const name of t.names()) {
      const plain = t.wait(name);
      assert.equal(t.wait(name, {}), plain, name + '：opts に hold がない');
      assert.equal(t.wait(name, { hold: false }), plain, name + '：hold が偽');
      assert.equal(t.wait(name, { hold: true }), names.includes(name) ? plain * t.HOLD_RATE : plain, name + '：hold が真（倍率 ' + k + '）');
    }
  }
  t.setScale(1);
  assert.equal(t.wait('gymrank', { hold: true }), t.wait('gymrank'), '序列の発表は読む文があるので半分にしない');
  assert.equal(t.wait('practice', { hold: true }), 800);
  assert.equal(t.wait('fight', { hold: true }), 1200);
  assert.throws(() => t.wait('nope', { hold: true }));
  assert.deepEqual(errors, []);
});

test('T-404：after(name, fn, { hold: true }) は wait(name, { hold: true }) の長さを待って fn を1回呼ぶ。取り消せる', () => {
  const { Dopa, sandbox } = load();
  const t = Dopa.ui.timing;
  // setTimeout に渡った長さを記録し、fn はその場で呼べるように溜める
  const timers = [];
  sandbox.setTimeout = (fn, ms) => timers.push({ fn, ms }) - 1;
  sandbox.clearTimeout = (id) => {
    if (timers[id]) timers[id].cleared = true;
  };
  let called = 0;
  t.after('practice', () => called++, { hold: true });
  t.after('practice', () => called++);
  t.after('gymrank', () => called++, { hold: true });
  assert.deepEqual(timers.map((x) => x.ms), [t.wait('practice') * 0.5, t.wait('practice'), t.wait('gymrank')]);
  timers[0].fn();
  timers[0].fn();
  assert.equal(called, 1, '1回だけ呼ぶ');
  const cancel = t.after('fight', () => called++, { hold: true });
  assert.equal(timers[3].ms, t.wait('fight') * 0.5);
  cancel();
  timers[3].fn();
  assert.equal(called, 1, '取り消したのに呼ばれた');
});

test('T-404：grip で押しっぱなしになり、その指を離す・外へ出る・隠れる・フォーカスを失うと終わる', () => {
  const { Dopa, errors, fire, fireDoc, doc } = load();
  const g = Dopa.ui.game;
  assert.equal(g.holding(), false, '押す前');

  // on が偽（?screen= の見本の練習）なら押しっぱなしにならない
  let node = fakeNode();
  assert.equal(g.grip(down(1), node, false), false);
  assert.equal(g.holding(), false);

  const cases = [
    ['window の pointerup', (n) => fire('pointerup', { pointerId: 2 })],
    ['window の pointercancel', (n) => fire('pointercancel', { pointerId: 2 })],
    ['押した node の pointerup（画面から外れた node にだけ届く端末）', (n) => n.fire('pointerup', { pointerId: 2 })],
    ['押した node の touchend', (n) => n.fire('touchend')],
    ['押した node の touchcancel', (n) => n.fire('touchcancel')],
    ['指が枠の外へ（window の pointermove）', (n) => fire('pointermove', { pointerId: 2, clientX: 50, clientY: 80 })],
    ['指が枠の外へ（node の pointermove）', (n) => n.fire('pointermove', { pointerId: 2, clientX: -5, clientY: 10 })],
    ['フォーカスを失う', () => fire('blur')],
    ['ページが隠れる', () => {
      doc.visibilityState = 'hidden';
      fireDoc('visibilitychange');
      doc.visibilityState = 'visible';
    }],
    ['タイトルへ戻る（toTitle と同じ release。begin で試す）', () => {
      try {
        g.begin();
      } catch (e) {
        // node には画面がない（ui.show がない）。release は begin の最初に呼ぶ
      }
    }],
  ];
  for (const [what, end] of cases) {
    node = fakeNode();
    assert.equal(g.grip(down(2), node, true), true, what);
    assert.equal(g.holding(), true, what + '：押しているあいだ');
    // ほかの指・枠の中の動き・見えたままでは終わらない
    fire('pointerup', { pointerId: 9 });
    fire('pointermove', { pointerId: 2, clientX: 99, clientY: 49 });
    fireDoc('visibilitychange');
    assert.equal(g.holding(), true, what + '：ほかの指や枠の中の動きで終わった');
    end(node);
    assert.equal(g.holding(), false, what + '：終わらない');
    // 終わったら node の受け手を外す
    for (const type of ['pointerup', 'pointercancel', 'touchend', 'touchcancel', 'pointermove']) {
      assert.equal((node.on[type] || []).length, 0, what + '：node の ' + type + ' の受け手が残った');
    }
  }
  assert.deepEqual(errors, []);
});

test('T-404：grip のあとは本物の click を1回だけ飲む（次の pointerdown・keydown まで）。プログラムの click は飲まない', () => {
  const { Dopa, errors, fire } = load();
  const g = Dopa.ui.game;
  // grip の前は飲まない
  let e = fire('click', click(true));
  assert.equal(e.prevented, false, 'grip の前の click を飲んだ');

  // 押して離す（1回押して離すのは1期）：離したあとの本物の click を飲む。2回目は飲まない
  fire('pointerdown', down(3));
  g.grip(down(3), fakeNode(), true);
  fire('pointerup', { pointerId: 3 });
  e = fire('click', click(true));
  assert.ok(e.prevented && e.stopped, '押し始めで回した押しの click を飲まない');
  e = fire('click', click(true));
  assert.equal(e.prevented, false, '2回目の click も飲んだ');

  // プログラムの click（isTrusted が偽）は飲まない（キーボード以外の検査の押し方）
  g.grip(down(4), fakeNode(), false);
  e = fire('click', click(false));
  assert.equal(e.prevented, false, 'プログラムの click を飲んだ');
  // 次の押し始め（pointerdown）で印は下りる：click が来なかった押しのあとでも、次の押しの click は飲まない
  fire('pointerdown', down(5));
  e = fire('click', click(true));
  assert.equal(e.prevented, false, '次の押しの click を飲んだ');
  // keydown でも下りる（キーボードの Enter で押すとき）
  g.grip(down(6), fakeNode(), false);
  fire('keydown');
  e = fire('click', click(true));
  assert.equal(e.prevented, false, 'keydown のあとの click を飲んだ');

  // 押しっぱなしのあいだは、長押しのメニューと文字の選択を止める。離したら止めない
  g.grip(down(7), fakeNode(), true);
  const menu = fire('contextmenu', click(true));
  const select = fire('selectstart', click(true));
  assert.ok(menu.prevented && select.prevented, '押しっぱなしのあいだの長押しのメニュー・文字の選択');
  fire('pointerup', { pointerId: 7 });
  assert.equal(fire('contextmenu', click(true)).prevented, false, '離したあとも長押しのメニューを止めた');
  assert.deepEqual(errors, []);
});

test('T-404・D-118：reelHold(data) は、続けて回した期（draft.auto）で押しっぱなしのときだけ真。押し始めで回した期は押したままでも偽', () => {
  const { Dopa, errors, fire } = load();
  const g = Dopa.ui.game;
  const t = Dopa.ui.timing;
  const first = { draft: { stopped: true } }; // 押し始め（pointerdown）で回した期の止まったリール
  const auto = { draft: { stopped: true, auto: true } }; // 押しっぱなしで次の期の練習に着いて、タップなしで続けて回した期
  // 押す前は、どちらも偽
  assert.equal(g.reelHold(first), false);
  assert.equal(g.reelHold(auto), false, '押していないのに続けて回した期で真');
  // 押しっぱなし（holding() が真）でも、押し始めで回した期は偽。続けて回した期は真
  g.grip(down(11), fakeNode(), true);
  assert.equal(g.holding(), true);
  assert.equal(g.reelHold(first), false, '押し始めで回した期に半分をかけた（1回押して離すのと同じ長さのはず）');
  assert.equal(g.reelHold(auto), true, '続けて回した期に半分をかけない');
  for (const k of [1, 2]) {
    t.setScale(k);
    for (const name of ['reels', 'zone', 'practice']) {
      assert.equal(t.wait(name, { hold: g.reelHold(first) }), t.wait(name), name + '：押し始めの期は元の長さ（倍率 ' + k + '）');
      assert.equal(t.wait(name, { hold: g.reelHold(auto) }), t.wait(name) * t.HOLD_RATE, name + '：続けて回した期は半分（倍率 ' + k + '）');
    }
  }
  t.setScale(1);
  // 離したら、続けて回した期でも偽（離した時点のあとに数える待ち時間は元の長さ）
  fire('pointerup', { pointerId: 11 });
  assert.equal(g.reelHold(auto), false, '離したのに半分をかけた');
  // data や draft がなくても例外を出さない
  g.grip(down(12), fakeNode(), true);
  assert.equal(g.reelHold(null), false);
  assert.equal(g.reelHold({}), false);
  fire('pointerup', { pointerId: 12 });
  assert.deepEqual(errors, []);
});
