'use strict';
// 結果カードの「名鑑に残るか」と、保存できなかったときの1行（T-302・T-405。docs/backlog.md M4 の T-405 の完了条件1〜3。D-096 (2)）。
// UI のファイル（自己テストを除く。src/ui/order.json の順）とエンジンを vm に読み込み、小さな作り物の document の上で
// 結果カードを描き、data.saveStatus の4通り（null・'saved'・'seed'・'failed'）と view.result.saved の真偽の組を確かめる：
//   - view.result.saved が真で saveStatus が 'seed' か 'failed' のときだけ、緑の「この選手は名鑑に残る」（.res-saved）を出さず、
//     名鑑に残らないわけの1行（data-save-note。文は config.storage.notSavedLabels のそのキーの言葉）だけにする
//   - それ以外は 1行がなく、「この選手は名鑑に残る」か「この選手は名鑑に残らない」の1つ（今のまま）
//   - 目印 data-saved（view.result.saved の yes／no）は、どの組でも終わり方の行（data-ending）に1つだけ。意味は変えない
// 'seed' の形には見本がない（?seed= で引退まで遊んだときだけ出る）ので、ここで確かめる。'failed' の見た目（見本 result:not-saved）は
// 画面の自己テスト（src/ui/selftest-result.js）と基準画像が見る。

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { engineFiles, ROOT } = require('../helpers/engine.js');

const UI_DIR = path.join(ROOT, 'src', 'ui');

// ---- 小さな作り物の DOM（画面の描き方に要るものだけ。tests/build/sim.test.js と同じ形） ----
class FakeText {
  constructor(text) {
    this.parentElement = null;
    this.children = [];
    this._text = String(text);
  }
  get textContent() { return this._text; }
}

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
  get isConnected() {
    let n = this;
    while (n.parentElement) n = n.parentElement;
    return n === this.ownerDocument.app;
  }
  addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); }
  all(test) {
    const out = [];
    const walk = (n) => { for (const c of n.children) { if (c instanceof FakeElement) { if (test(c)) out.push(c); walk(c); } } };
    walk(this);
    return out;
  }
  byAttr(k, v) { return this.all((n) => n.hasAttribute(k) && (v === undefined || n.getAttribute(k) === String(v))); }
  byClass(name) { return this.all((n) => (n.getAttribute('class') || '').split(' ').includes(name)); }
  contains(other) {
    for (let n = other; n; n = n.parentElement) if (n === this) return true;
    return false;
  }
}

function load() {
  // readyState を 'loading' にして、app.js の起動（DOMContentLoaded で title を描く）を走らせない（描くのはテストが ui.show で）
  const doc = { readyState: 'loading', addEventListener() {}, documentElement: null };
  doc.createElement = (tag) => new FakeElement(tag, doc);
  doc.createTextNode = (text) => new FakeText(text);
  doc.app = new FakeElement('div', doc);
  doc.app.setAttribute('id', 'app');
  doc.documentElement = new FakeElement('html', doc);
  doc.getElementById = (id) => (id === 'app' ? doc.app : null);
  // localStorage に触ったら落とす（結果カードは描くだけで、保存は進行がする）
  const localStorage = new Proxy({}, { get(_, k) { throw new Error('localStorage に触った: ' + String(k)); } });
  const sandbox = { console, document: doc, setTimeout, clearTimeout, URLSearchParams, localStorage };
  sandbox.globalThis = sandbox;
  const context = vm.createContext(sandbox);
  const ui = JSON.parse(fs.readFileSync(path.join(UI_DIR, 'order.json'), 'utf8')).filter((n) => !/^selftest/.test(n));
  for (const file of [...engineFiles(), ...ui.map((n) => path.join(UI_DIR, n))]) {
    vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: path.relative(ROOT, file) });
  }
  return { Dopa: sandbox.Dopa, doc };
}

const SAVED_TEXT = 'この選手は名鑑に残る';
const LOST_TEXT = 'この選手は名鑑に残らない';
const STATUSES = [null, 'saved', 'seed', 'failed'];

// 見本（preset が null なら既定の状態）の data を作り、saveStatus だけを差し替えて結果カードを描く
function draw(Dopa, doc, preset, saveStatus) {
  const ctx = { screen: 'result', preset, params: { screen: 'result', preset }, config: Dopa.config };
  const data = Dopa.ui.presets.frame('result', preset, ctx);
  data.saveStatus = saveStatus;
  Dopa.ui.show('result', data, preset);
  return { root: doc.app, r: data.view.result };
}

// 名鑑に残る形（既定の状態）と、残らない形（見本 stop。ドクターストップ）
for (const [preset, wantSaved] of [[null, true], ['stop', false]]) {
  for (const status of STATUSES) {
    const name = `result${preset ? ':' + preset : ''}（view.result.saved ${wantSaved}）・saveStatus ${status}`;
    test(`T-405：${name}`, () => {
      const { Dopa, doc } = load();
      const { root, r } = draw(Dopa, doc, preset, status);
      assert.equal(r.saved, wantSaved, '見本の選手の名鑑に残る形が狙いどおり');

      // 目印 data-saved は終わり方の行に1つだけ。値は view.result.saved の yes／no（どの saveStatus でも変えない）
      const marks = root.byAttr('data-saved');
      const end = root.byAttr('data-ending');
      assert.equal(end.length, 1, '終わり方の行が1つ');
      assert.equal(marks.length, 1, 'data-saved が1つ');
      // 要素どうしを assert.equal で比べない（落ちたときに作り物の DOM を丸ごと文字にしようとして重くなる）
      assert.ok(marks[0] === end[0], 'data-saved は終わり方の行（data-ending）にある（いまは ' + marks[0].getAttribute('class') + '）');
      assert.equal(marks[0].getAttribute('data-saved'), wantSaved ? 'yes' : 'no');

      const notes = root.byAttr('data-save-note');
      const lines = root.byClass('res-saved');
      const card = root.byAttr('data-card')[0].textContent;
      if (wantSaved && (status === 'seed' || status === 'failed')) {
        // 保存できなかった：緑の文を出さず、赤い1行だけ
        assert.equal(lines.length, 0, '「' + SAVED_TEXT + '」（.res-saved）を出さない');
        assert.ok(!card.includes(SAVED_TEXT), 'カードに「' + SAVED_TEXT + '」の文がない');
        assert.equal(notes.length, 1, 'data-save-note が1つ');
        assert.equal(notes[0].getAttribute('data-save-note'), status);
        assert.equal(notes[0].textContent, Dopa.config.storage.notSavedLabels[status]);
        assert.ok(end[0].contains(notes[0]), '1行は終わり方の行の中');
      } else {
        // 今のまま：1行なし、「名鑑に残る／残らない」の1つ
        assert.equal(notes.length, 0, 'data-save-note がない');
        assert.equal(lines.length, 1, '.res-saved が1つ');
        assert.ok(end[0].contains(lines[0]), '.res-saved は終わり方の行の中');
        assert.equal(lines[0].textContent, wantSaved ? SAVED_TEXT : LOST_TEXT);
      }
    });
  }
}

test('T-405：言葉は増やさない（保存できなかったときの言葉は config.storage.notSavedLabels の seed・failed だけ）', () => {
  const { Dopa } = load();
  assert.deepEqual(Object.keys(Dopa.config.storage.notSavedLabels).sort(), ['failed', 'seed']);
});
