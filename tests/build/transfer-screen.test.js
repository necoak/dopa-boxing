'use strict';
// 移籍の話の画面（T-729。D-201）を、小さな作り物の DOM で描いて確かめる（Chrome がなくても見られる所だけ）。
// 見込みを小分けに回して最後まで出すこと、出る前もボタンが押せること、画面が替わったら回すのをやめること、2回押しと1回だけの操作。
// 見た目（はみ出し・重なり・1画面に収まるか）は、画面の自己テスト（src/ui/selftest-transfer.js）と e2e が Chrome で見る

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { engineFiles, ROOT } = require('../helpers/engine.js');

const UI_DIR = path.join(ROOT, 'src', 'ui');

class FakeElement {
  constructor(tag, doc) {
    Object.assign(this, { tagName: String(tag).toUpperCase(), ownerDocument: doc, attributes: new Map(), children: [], parentElement: null, listeners: {}, _text: '' });
    this.style = { setProperty: (k, v) => (this.style[k] = v) };
  }
  setAttribute(k, v) { this.attributes.set(k, String(v)); }
  getAttribute(k) { return this.attributes.has(k) ? this.attributes.get(k) : null; }
  hasAttribute(k) { return this.attributes.has(k); }
  removeAttribute(k) { this.attributes.delete(k); }
  appendChild(c) {
    assert.ok(c instanceof FakeElement, '要素でないものを足した: ' + c);
    if (c.parentElement) c.parentElement.children = c.parentElement.children.filter((x) => x !== c);
    c.parentElement = this;
    this.children.push(c);
    return c;
  }
  replaceChildren(...list) { this.textContent = ''; for (const c of list) this.appendChild(c); }
  get textContent() { return this._text + this.children.map((c) => c.textContent).join(''); }
  set textContent(v) { for (const c of this.children) c.parentElement = null; this.children = []; this._text = String(v); }
  get isConnected() { let n = this; while (n.parentElement) n = n.parentElement; return n === this.ownerDocument.app; }
  addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); }
  click() { for (const fn of this.listeners.click || []) fn({ type: 'click' }); }
  all(k, v) {
    const out = [];
    const walk = (n) => { for (const c of n.children) { if (c.hasAttribute(k) && (v === undefined || c.getAttribute(k) === v)) out.push(c); walk(c); } };
    walk(this);
    return out;
  }
}

function open(preset) {
  const doc = { readyState: 'loading', addEventListener() {}, documentElement: null };
  doc.createElement = (tag) => new FakeElement(tag, doc);
  doc.app = new FakeElement('div', doc);
  doc.documentElement = new FakeElement('html', doc);
  doc.getElementById = (id) => (id === 'app' ? doc.app : null);
  const timers = [];
  const sandbox = { console, document: doc, setTimeout: (fn) => timers.push(fn), clearTimeout() {}, URLSearchParams, performance };
  sandbox.globalThis = sandbox;
  const context = vm.createContext(sandbox);
  const order = JSON.parse(fs.readFileSync(path.join(UI_DIR, 'order.json'), 'utf8')).filter((n) => !/^selftest/.test(n));
  for (const file of [...engineFiles(), ...order.map((n) => path.join(UI_DIR, n))]) vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: path.relative(ROOT, file) });
  const { Dopa } = sandbox;
  const b = Dopa.ui.presets.build('transfer', preset, { seed: 1 });
  const { engine, ui } = Dopa;
  const data = { state: b.state, view: engine.view(b.state), actions: engine.actions(b.state), events: b.events || [] };
  // 操作は記録するだけ（次の画面は描かない）
  const acts = [];
  ui.game.act = (d, action) => { acts.push(action); return { ok: true }; };
  ui.show('transfer', data, preset);
  return { Dopa, app: doc.app, data, timers, acts };
}
const one = (root, k, v) => { const l = root.all(k, v); assert.equal(l.length, 1, `${k}=${v} が ${l.length}個`); return l[0]; };
const word = (n) => n.children[0].textContent;

test('T-729：はじめは試している途中で、終わると見込みとおすすめが forecast のとおりに出る', async () => {
  for (const [preset, advised] of [[null, 'transfer'], ['stay', 'stay']]) {
    const s = open(preset);
    const box = one(s.app, 'data-advice');
    const F = s.Dopa.config.gymTransfer.forecast;
    assert.equal(box.getAttribute('data-advice'), 'running');
    assert.match(box.textContent, new RegExp(F.running + '0 / ' + F.runs));
    assert.deepEqual(s.app.all('data-row').map((r) => r.getAttribute('data-row')), Array.from(F.rows, (r) => r.key), '行の場所は、はじめから取ってある');
    assert.equal(s.app.all('data-advised').length, 0);
    let steps = 0;
    while (s.timers.length) { s.timers.shift()(); steps += 1; }
    assert.ok(steps > 1, '小分けに回していない');
    const job = s.Dopa.engine.forecast(s.data.state);
    job.run(job.total);
    const v = job.view();
    assert.equal(box.getAttribute('data-advice'), v.advice.key);
    assert.equal(box.textContent, v.advice.label + v.advice.reason);
    const rows = s.app.all('data-row');
    assert.equal(rows.length, v.rows.length);
    rows.forEach((n, i) => {
      const r = v.rows[i];
      const side = (k) => (r.better === k ? '▲' : '') + r[k].text;
      assert.equal(n.textContent, side('now') + r.label + side('offer'));
    });
    const tag = one(s.app, 'data-advised');
    assert.equal(tag.getAttribute('data-action'), advised);
    assert.equal(tag.textContent, word(tag) + F.advised);
    await s.Dopa.ui.screenBusy; // 終わったら解決する
    assert.deepEqual(s.acts, [], 'タップなしでは進まない');
  }
});

test('T-729：いまの状態と、左右のジムが view のとおり', () => {
  const s = open('rich');
  const v = s.data.view;
  assert.equal(one(s.app, 'data-class').textContent, v.career.classLabel);
  const cells = s.app.all('data-ability');
  assert.deepEqual(cells.map((n) => n.textContent), ['総合' + v.total + v.totalRank, ...v.abilities.map((a) => a.label + a.value + a.rank)]);
  const [now, offer] = s.app.all('data-gym');
  assert.ok(now.textContent.includes(v.gym.name) && offer.textContent.includes(v.current.name));
  for (const side of ['offer', 'now']) {
    const want = v.current.compare.filter((r) => r.better === side).map((r) => r.label + r.offer);
    assert.deepEqual(one(s.app, 'data-changes', side).all('data-change').map((n) => n.textContent), Array.from(want));
  }
});

test('T-729：試している途中でも決められる。残るは1回、移籍するは2回押し、操作は1回だけ。画面が替わったら試すのをやめる', async () => {
  let s = open(null);
  s.timers.shift()();
  one(s.app, 'data-action', 'stay').click();
  one(s.app, 'data-action', 'stay').click();
  assert.deepEqual(JSON.parse(JSON.stringify(s.acts)), [{ type: 'answer', yes: false }]);
  s.app.textContent = ''; // 画面が替わった
  s.timers.shift()();
  assert.equal(s.timers.length, 0, '画面が替わっても試し続けている');
  await s.Dopa.ui.screenBusy;

  s = open(null);
  const go = one(s.app, 'data-action', 'transfer');
  go.click();
  assert.deepEqual(s.acts, []);
  assert.ok(one(s.app, 'data-confirm-note').textContent.includes(s.data.view.current.name));
  go.click();
  go.click();
  one(s.app, 'data-action', 'stay').click();
  assert.deepEqual(JSON.parse(JSON.stringify(s.acts)), [{ type: 'answer', yes: true }]);
});
