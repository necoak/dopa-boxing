'use strict';
// ?sim の画面（T-305。docs/backlog.md M3 の T-305 の完了条件2・3・5）。
// UI のファイル（自己テストを除く。src/ui/order.json の順）とエンジンを vm に読み込み、小さな作り物の document の上で
//   - 同じ設定（seed0・mode・policy 'mixed'）で node から Dopa.sim.many / Dopa.sim.stats を回した値と、
//     Dopa.ui.sim.tables の値と、画面に描いた表の値（data-value と文字）が同じ
//   - 小分けに回しても（Dopa.ui.sim.run。CHUNK 人ずつ seed0 をずらす）、1回で many を呼んだのと同じ行になる
//   - 回しているあいだ進み具合が進み、主ボタンはちょうど1つのまま。回し終えると表が出る
//   - 人数の候補と既定、見本、保存に触らないこと、タイトルから開かないこと
// を確かめる。本物のブラウザでの見た目と値は、画面の自己テスト（src/ui/selftest-sim.js）が見る。

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { engineFiles, ROOT } = require('../helpers/engine.js');

const UI_DIR = path.join(ROOT, 'src', 'ui');

// ---- 小さな作り物の DOM（画面の描き方に要るものだけ） ----
class FakeElement {
  constructor(tag, doc) {
    this.tagName = String(tag).toUpperCase();
    this.ownerDocument = doc;
    this.attributes = new Map();
    this.children = [];
    this.parentElement = null;
    this.listeners = {};
    this.style = {};
    this._text = '';
  }
  setAttribute(k, v) { this.attributes.set(k, String(v)); }
  getAttribute(k) { return this.attributes.has(k) ? this.attributes.get(k) : null; }
  hasAttribute(k) { return this.attributes.has(k); }
  removeAttribute(k) { this.attributes.delete(k); }
  appendChild(c) {
    if (c.parentElement) c.parentElement.children = c.parentElement.children.filter((x) => x !== c);
    c.parentElement = this;
    this.children.push(c);
    return c;
  }
  get textContent() { return this._text + this.children.map((c) => c.textContent).join(''); }
  set textContent(v) {
    for (const c of this.children) c.parentElement = null;
    this.children = [];
    this._text = String(v);
  }
  get disabled() { return this.hasAttribute('disabled'); }
  get isConnected() {
    let n = this;
    while (n.parentElement) n = n.parentElement;
    return n === this.ownerDocument.app;
  }
  addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); }
  click() { if (!this.disabled) for (const fn of this.listeners.click || []) fn({ type: 'click' }); }
  all(test) {
    const out = [];
    const walk = (n) => { for (const c of n.children) { if (test(c)) out.push(c); walk(c); } };
    walk(this);
    return out;
  }
  byAttr(k, v) { return this.all((n) => n.hasAttribute(k) && (v === undefined || n.getAttribute(k) === String(v))); }
}

function load() {
  // readyState を 'loading' にして、app.js の起動（DOMContentLoaded で title を描く）を走らせない（描くのはテストが ui.show で）
  const doc = { readyState: 'loading', addEventListener() {}, documentElement: null };
  doc.createElement = (tag) => new FakeElement(tag, doc);
  doc.app = new FakeElement('div', doc);
  doc.app.setAttribute('id', 'app');
  doc.documentElement = new FakeElement('html', doc);
  doc.getElementById = (id) => (id === 'app' ? doc.app : null);
  // localStorage に触ったら落とす（sim の画面は保存に触らない。T-305 の完了条件1）
  const storageTouched = [];
  const localStorage = new Proxy({}, { get(_, k) { storageTouched.push(String(k)); throw new Error('localStorage に触った: ' + String(k)); } });
  const sandbox = { console, document: doc, setTimeout, clearTimeout, URLSearchParams, localStorage };
  sandbox.globalThis = sandbox;
  const context = vm.createContext(sandbox);
  const ui = JSON.parse(fs.readFileSync(path.join(UI_DIR, 'order.json'), 'utf8')).filter((n) => !/^selftest/.test(n));
  for (const file of [...engineFiles(), ...ui.map((n) => path.join(UI_DIR, n))]) {
    vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: path.relative(ROOT, file) });
  }
  return { Dopa: sandbox.Dopa, doc, storageTouched };
}

const plain = (x) => JSON.parse(JSON.stringify(x));
const COLS = ['n', 'titleRate', 'domesticRate', 'pacificRate', 'worldRate', 'spinMedian'];

// node から直に回した値（画面を通さない）
function direct(Dopa, n) {
  const byMode = {};
  for (const m of Dopa.config.modes) byMode[m.key] = Dopa.sim.many({ n, seed0: Dopa.ui.sim.SEED0, mode: m.key, policy: 'mixed' });
  return byMode;
}

function pick(stats) {
  const o = {};
  for (const k of COLS) o[k] = stats[k];
  return o;
}

// 画面に描いた表（data-value を数に、文字も）を読む
function readScreen(root) {
  const out = {};
  for (const sec of root.byAttr('data-sim-table')) {
    const rows = [];
    for (const row of sec.byAttr('data-sim-row')) {
      const cells = {};
      const texts = {};
      for (const c of row.byAttr('data-sim-cell')) {
        cells[c.getAttribute('data-sim-cell')] = Number(c.getAttribute('data-value'));
        texts[c.getAttribute('data-sim-cell')] = c.textContent;
      }
      rows.push({ key: row.getAttribute('data-sim-row'), label: row.all((n) => n.getAttribute('class') === 'sm-name' || (n.getAttribute('class') || '').split(' ').includes('sm-name'))[0].textContent, cells, texts });
    }
    const endings = sec.byAttr('data-sim-ending').map((r) => {
      const rates = {};
      for (const c of r.byAttr('data-sim-cell')) rates[c.getAttribute('data-sim-cell')] = Number(c.getAttribute('data-value'));
      return { key: r.getAttribute('data-sim-ending'), rates };
    });
    out[sec.getAttribute('data-sim-table')] = { rows, endings };
  }
  return out;
}

function show(Dopa, doc, preset) {
  const def = preset ? Dopa.ui.listPresets().find((p) => p.screen === 'sim' && p.preset === preset) : null;
  if (preset) assert.ok(def, `見本 sim:${preset} がない`);
  // app.js の起動と同じく、見本の data（addScreen の presets と同じ Dopa.ui.sim.data）を作って描く（ui.show）
  Dopa.ui.show('sim', Dopa.ui.sim.data(preset || null), preset || null);
  return doc.app;
}

test('T-305：人数の候補は 1000・5000・20000、既定は 5000。方針は mixed、シードは 1 から（D-085 (7)・docs/api.md 9節）', () => {
  const { Dopa } = load();
  const s = Dopa.ui.sim;
  assert.deepEqual(plain(s.COUNTS), [1000, 5000, 20000]);
  assert.equal(s.DEFAULT_COUNT, 5000);
  assert.equal(s.POLICY, 'mixed');
  assert.equal(s.SEED0, 1);
  assert.ok(Number.isInteger(s.CHUNK) && s.CHUNK > 0 && s.CHUNK < s.PRESET_COUNT, '小分けの人数は見本の人数より小さい（見本も小分けの道を通る）');
});

test('T-305：画面 sim が登録され、見本は done だけ。listScreens() は23個', () => {
  const { Dopa } = load();
  assert.ok(Dopa.ui.listScreens().includes('sim'));
  assert.equal(Dopa.ui.listScreens().length, 23);
  assert.deepEqual(plain(Dopa.ui.listPresets().filter((p) => p.screen === 'sim')), [{ screen: 'sim', preset: 'done' }]);
});

test('T-305：Dopa.ui.sim.tables の値は、同じ設定で node から回した Dopa.sim.stats の値そのもの', () => {
  const { Dopa } = load();
  const n = 30;
  const byMode = direct(Dopa, n);
  const t = Dopa.ui.sim.tables(byMode);
  const C = Dopa.config;
  // モード別（config.modes の順）
  assert.deepEqual(plain(t.mode.rows.map((r) => r.key)), plain(C.modes.map((m) => m.key)));
  for (const r of t.mode.rows) {
    const st = Dopa.sim.stats(byMode[r.key]);
    assert.deepEqual(plain(pick(r)), plain(pick(st)), `モード ${r.key}`);
    assert.equal(r.label, C.modes.find((m) => m.key === r.key).label);
  }
  // 引退の形の割合（E31 の endingRates。config.career.endings の全部の形）
  assert.deepEqual(plain(t.mode.endings.rows.map((r) => r.key)), plain(C.career.endings.map((e) => e.key)));
  for (const r of t.mode.endings.rows) {
    for (const m of C.modes) assert.equal(r.rates[m.key], Dopa.sim.stats(byMode[m.key]).endingRates[r.key], `引退の形 ${r.key}・${m.key}`);
  }
  // 階級別・ジム別（ふつうのモードの行を分けて stats。人数0の組は出さない。並びは config）
  const normal = byMode.normal;
  for (const [part, list, field] of [['weight', C.weightClasses, 'weightClass'], ['gym', C.gyms, 'gym']]) {
    const want = list.filter((d) => normal.some((r) => r[field] === d.key));
    assert.deepEqual(plain(t[part].rows.map((r) => r.key)), plain(want.map((d) => d.key)), `${part} の行`);
    for (const r of t[part].rows) {
      assert.deepEqual(plain(pick(r)), plain(pick(Dopa.sim.stats(normal.filter((x) => x[field] === r.key)))), `${part} ${r.key}`);
      assert.equal(r.label, list.find((d) => d.key === r.key).label);
    }
    assert.equal(t[part].rows.reduce((a, r) => a + r.n, 0), n, `${part} の人数の合計`);
  }
  // 列の名前：王座の3つは config.career.titles の label
  assert.deepEqual(plain(t.columns.slice(1, 4).map((c) => c.label)), plain(['domestic', 'pacific', 'world'].map((k) => C.career.titles.find((x) => x.key === k).label)));
});

test('T-305：見本 sim:done の表は、PRESET_COUNT 人ずつ node から回した値と、画面の表の値（data-value と文字）が同じ', () => {
  const { Dopa, doc, storageTouched } = load();
  const s = Dopa.ui.sim;
  const root = show(Dopa, doc, 'done');
  const cur = s.current();
  assert.equal(cur.status, 'done');
  assert.equal(cur.n, s.PRESET_COUNT);
  const byMode = direct(Dopa, s.PRESET_COUNT);
  assert.deepEqual(plain(cur.rowsByMode), plain(byMode), '見本の行が node で1回に回した行と同じ');
  const t = s.tables(byMode);
  const got = readScreen(root);
  assert.deepEqual(Object.keys(got), ['mode', 'weight', 'gym']);
  for (const part of ['mode', 'weight', 'gym']) {
    assert.deepEqual(got[part].rows.map((r) => r.key), plain(t[part].rows.map((r) => r.key)), `${part} の行`);
    got[part].rows.forEach((r, i) => {
      const w = t[part].rows[i];
      assert.equal(r.label, w.label);
      for (const k of COLS) {
        assert.equal(r.cells[k], w[k], `${part}:${r.key}:${k} の data-value`);
        const kind = k === 'n' ? 'count' : k === 'spinMedian' ? 'median' : 'rate';
        assert.equal(r.texts[k], s.format(kind, w[k]), `${part}:${r.key}:${k} の文字`);
      }
    });
  }
  assert.deepEqual(got.mode.endings, plain(t.mode.endings.rows.map((r) => ({ key: r.key, rates: r.rates }))));
  // 画面の値を、Dopa.ui.sim.tables を通さずに node から直に取った stats とも比べる
  const C = Dopa.config;
  const field = { weight: 'weightClass', gym: 'gym' };
  for (const part of ['mode', 'weight', 'gym']) {
    for (const r of got[part].rows) {
      const rows = part === 'mode' ? byMode[r.key] : byMode.normal.filter((x) => x[field[part]] === r.key);
      const st = Dopa.sim.stats(rows);
      for (const k of COLS) assert.equal(r.cells[k], st[k], `${part}:${r.key}:${k} が node の stats と違う`);
    }
  }
  for (const e of got.mode.endings) {
    for (const m of C.modes) assert.equal(e.rates[m.key], Dopa.sim.stats(byMode[m.key]).endingRates[e.key], `引退の形 ${e.key}:${m.key} が node の stats と違う`);
  }
  assert.equal(root.byAttr('data-primary').length, 1);
  assert.deepEqual(storageTouched, [], '保存に触った');
});

test('T-305：率は%で小数1桁、人数は3桁ごとの区切り（見せ方だけ。値は変えない）', () => {
  const { Dopa } = load();
  const f = Dopa.ui.sim.format;
  assert.equal(f('rate', 0), '0.0%');
  assert.equal(f('rate', 0.345), '34.5%');
  assert.equal(f('rate', 1 / 3), '33.3%');
  assert.equal(f('rate', 1), '100.0%');
  assert.equal(f('rate', 0.0005), '0.1%');
  assert.equal(f('count', 20000), '20,000人');
  assert.equal(f('count', 40), '40人');
  assert.equal(f('median', 21), '21');
});

test('T-305：回す前は表がなく、人数を選んで「回す」と、小分けに回して進み具合が進み、回し終えると表が出る（主ボタンは1つのまま）', async () => {
  const { Dopa, doc, storageTouched } = load();
  const s = Dopa.ui.sim;
  const root = show(Dopa, doc, null);
  assert.equal(s.current().status, 'idle');
  assert.equal(root.byAttr('data-sim-table').length, 0, '回す前に表がある');
  assert.deepEqual(root.byAttr('data-sim-count').map((b) => b.getAttribute('aria-pressed')), ['false', 'true', 'false']);
  // 人数のボタンを押すと選び直せる
  root.byAttr('data-sim-count', '1000')[0].click();
  assert.equal(s.current().count, 1000);
  assert.deepEqual(root.byAttr('data-sim-count').map((b) => b.getAttribute('aria-pressed')), ['true', 'false', 'false']);
  // 小さい人数で回す（e2e と同じ入口）。進み具合を手番ごとに控える
  const n = s.CHUNK * 2 + 3;
  const progress = root.byAttr('data-sim-progress')[0];
  const seen = [];
  const p = s.run(n);
  assert.equal(s.run(), p, '回している途中の run は同じ Promise');
  assert.equal(s.current().status, 'running');
  const runButton = root.byAttr('data-primary')[0];
  assert.ok(runButton.disabled, '回しているあいだ主ボタンは押せない形');
  assert.equal(root.byAttr('data-primary').length, 1);
  assert.ok(root.byAttr('data-sim-count').every((b) => b.disabled), '回しているあいだ人数は選べない');
  // 手を離しているか：回しているあいだに、ほかのタイマーが動く
  await new Promise((resolve) => {
    const tick = () => {
      seen.push(Number(progress.getAttribute('data-sim-done')));
      if (s.current().status === 'running') setTimeout(tick, 0);
      else resolve();
    };
    setTimeout(tick, 0);
  });
  const rows = await p;
  assert.ok(seen.length >= 3, `進み具合を見られた回数が少ない（${seen.length}回。手を離していない？）`);
  assert.ok(seen.some((v) => v > 0 && v < n * Dopa.config.modes.length), `途中の進み具合が見えない: ${seen.join(',')}`);
  for (let i = 1; i < seen.length; i++) assert.ok(seen[i] >= seen[i - 1], '進み具合が戻った');
  assert.equal(progress.getAttribute('data-sim-done'), String(n * Dopa.config.modes.length));
  assert.equal(progress.getAttribute('data-sim-total'), String(n * Dopa.config.modes.length));
  assert.equal(s.current().status, 'done');
  assert.equal(s.current().count, 1000, '回したあとも選んだ人数のまま');
  assert.ok(!runButton.disabled);
  // 小分けにしても、1回で many を呼んだのと同じ行
  assert.deepEqual(plain(rows), plain(direct(Dopa, n)));
  const got = readScreen(root);
  assert.deepEqual(Object.keys(got), ['mode', 'weight', 'gym']);
  const t = s.tables(rows);
  assert.deepEqual(got.mode.rows.map((r) => r.cells.titleRate), plain(t.mode.rows.map((r) => r.titleRate)));
  assert.deepEqual(storageTouched, [], '保存に触った');
});

test('T-305：画面を離れたら、回すのをやめる（裏で回り続けない）', async () => {
  const { Dopa, doc } = load();
  const s = Dopa.ui.sim;
  show(Dopa, doc, null);
  const p = s.run(s.CHUNK * 50);
  Dopa.ui.open('sim'); // 画面を描き直す（前の画面の回しは止まる）
  assert.equal(await p, null);
});

test('T-305：sim の画面は保存とゲームの進行に触らず、タイトルからは開かない（隠しの入口）', () => {
  const src = fs.readFileSync(path.join(UI_DIR, 'screen-sim.js'), 'utf8').replace(/\/\/.*$/gm, '');
  for (const w of ['localStorage', 'ui.storage', 'storage.', 'ui.game', 'game.']) assert.ok(!src.includes(w), `screen-sim.js が ${w} を使っている`);
  const title = fs.readFileSync(path.join(UI_DIR, 'screen-title.js'), 'utf8');
  assert.ok(!/['"]sim['"]/.test(title), 'タイトルから sim を開いている');
});
