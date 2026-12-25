'use strict';
// 保存の読み書き（T-302。docs/api.md 8節「保存の読み書き」「保存の時と、画面への渡し方」）。
// src/ui/storage.js（Dopa.ui.storage）を node で読み、Dopa.ui.storage.create(backend, opts) に localStorage に似せたものを渡して確かめる：
// 保存の往復、読めないデータの控え（形の版が違う・JSON でない・記録の一部が壊れている）、M2 までの形の記録、
// 使えない localStorage（null・読み書きで例外・容量の超過・取り出すだけで例外）、noSave（?seed=）、二重に保存しない、
// 上限を超えた保存、削除、前回の設定の形（readLast・writeLast。画面で使うのは T-309）。
// あわせて進行（src/ui/game.js）の保存の時（局面 result に着いた act のあと1回、live でない data からは保存しない、
// honor を挟んでも1回、saveStatus の持ち越し）と、begin が保存を読んで create の saved と data.saved に渡すことを、
// DOM の代わりの小さな置き物で確かめる。どの口も例外と console.error を外へ出さない。
// D-089：ページの入れ物（Dopa.ui.storage）が読み書きする先を URL で選ぶこと（何も付けないときだけ本物の localStorage、
// ?screen=・?preset=・?selftest はメモリの入れ物、?seed= は本物を読まず書かない。両方あれば両方の決まり）。
// 保存の記録は、見本の保存した選手（src/ui/presets.js の seniorRecords。本物のエンジンで作ったもの）を使う。

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { engineFiles, ROOT } = require('../helpers/engine.js');

const UI_FILES = ['timing.js', 'storage.js', 'game.js', 'presets.js'].map((n) => path.join(ROOT, 'src', 'ui', n));

// エンジンと保存の読み書き・進行・見本の仕組みを1つのコンテキストに読み込む。
// extra はサンドボックスに足すもの（localStorage の取り出しを試すとき）。console.error が呼ばれたら errors に溜める
function load(extra) {
  const errors = [];
  const quiet = Object.assign(Object.create(console), { error: (...a) => errors.push(a.join(' ')) });
  const shown = [];
  const opened = [];
  const attrs = () => ({ removeAttribute() {}, setAttribute() {} });
  const sandbox = { console: quiet, document: { getElementById: () => attrs(), documentElement: attrs() } };
  sandbox.globalThis = sandbox;
  if (extra) Object.defineProperties(sandbox, Object.getOwnPropertyDescriptors(extra));
  const context = vm.createContext(sandbox);
  for (const file of [...engineFiles(), ...UI_FILES]) {
    vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: path.relative(ROOT, file) });
  }
  const Dopa = sandbox.Dopa;
  // 画面の代わり（進行が描く先）。描いた画面の名前と data を溜める
  Dopa.ui.hasScreen = () => true;
  Dopa.ui.show = (name, data) => shown.push({ name, data });
  Dopa.ui.open = (name) => opened.push(name);
  return { Dopa, errors, shown, opened };
}

// localStorage に似せたもの。fail に 'get'・'set'・'remove' や キー名を入れると、その読み書きで例外を投げる
function memory(init, fail) {
  const map = new Map(Object.entries(init || {}));
  const f = fail || {};
  const boom = (what, key) => {
    if (f[what] === true || (f[what] && f[what] === key)) {
      const e = new Error('QuotaExceededError');
      e.name = 'QuotaExceededError';
      throw e;
    }
  };
  return {
    map,
    getItem(key) {
      boom('get', key);
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      boom('set', key);
      map.set(key, String(value));
    },
    removeItem(key) {
      boom('remove', key);
      map.delete(key);
    },
  };
}

const plain = (x) => JSON.parse(JSON.stringify(x));

// 1回だけ作って使い回す（本物のエンジンで引退まで回すので重い）
let cached = null;
function records(n) {
  if (!cached) cached = plain(load().Dopa.ui.presets.seniorRecords(20));
  return plain(cached.slice(0, n));
}

function keysOf(Dopa) {
  return Dopa.config.storage;
}

test('T-302：Dopa.ui.storage は load・add・remove・readLast・writeLast・create を持ち、order.json で game.js より先', () => {
  const { Dopa } = load();
  for (const name of ['load', 'add', 'remove', 'readLast', 'writeLast', 'create']) assert.equal(typeof Dopa.ui.storage[name], 'function', name);
  const order = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'ui', 'order.json'), 'utf8'));
  assert.ok(order.indexOf('storage.js') >= 0, 'order.json に storage.js がない');
  assert.ok(order.indexOf('storage.js') < order.indexOf('game.js'), 'storage.js が game.js より後ろ');
});

test('T-302：src/ui/ で localStorage という名前が出るのは storage.js だけ（コメントを除く）', () => {
  const dir = path.join(ROOT, 'src', 'ui');
  const hits = [];
  for (const name of fs.readdirSync(dir)) {
    if (!name.endsWith('.js') || name === 'storage.js') continue;
    const src = fs.readFileSync(path.join(dir, name), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    if (/localStorage|sessionStorage/.test(src)) hits.push(name);
  }
  assert.deepEqual(hits, []);
});

test('T-302：保存の往復（add で書き、load で同じ記録が読める。何もなければ0人）', () => {
  const { Dopa, errors } = load();
  const K = keysOf(Dopa);
  const mem = memory();
  const s = Dopa.ui.storage.create(mem);
  assert.deepEqual(plain(s.load()), { records: [], broken: 0, ok: true }, '何も保存されていなければ0人');
  assert.equal(mem.map.size, 0, '読むだけでは書かない');
  const [a, b] = records(2);
  assert.equal(s.add(a), 'saved');
  assert.equal(s.add(b), 'saved');
  const got = s.load();
  assert.equal(got.ok, true);
  assert.equal(got.broken, 0);
  assert.deepEqual(plain(got.records), [a, b], '書いた順に、同じ中身で読める');
  // 書いた文字列は Dopa.save.serialize の形（Dopa.save.parse で読める）
  assert.deepEqual(plain(Dopa.save.parse(mem.map.get(K.key)).records), [a, b]);
  assert.equal(mem.map.has(K.backupKey), false, '読めたときは控えを作らない');
  // 別の入れ物（ページを読み直した形）でも同じ
  assert.deepEqual(plain(Dopa.ui.storage.create(mem).load().records), [a, b]);
  assert.deepEqual(errors, []);
});

test('T-302：読めないデータの控え（形の版が違う・JSON でない）。元の文字列を .bak に写し、dopaken.v1 は書き換えない', () => {
  const { Dopa, errors } = load();
  const K = keysOf(Dopa);
  const [a] = records(1);
  const cases = {
    形の版が違う: JSON.stringify({ format: 99, version: 'x', records: [a] }),
    JSONでない: '{"format":1, "records": [',
    recordsが配列でない: JSON.stringify({ format: 1, records: 'nope' }),
  };
  for (const [name, text] of Object.entries(cases)) {
    const mem = memory({ [K.key]: text, [K.backupKey]: '前の控え' });
    const s = Dopa.ui.storage.create(mem);
    const got = s.load();
    assert.equal(got.ok, true, name);
    assert.deepEqual(plain(got.records), [], name + '：読めた記録はない');
    assert.ok(got.broken >= 1, name + '：broken が1以上');
    assert.equal(mem.map.get(K.backupKey), text, name + '：元の文字列が控えに写る（前の控えは上書き）');
    assert.equal(mem.map.get(K.key), text, name + '：読むだけでは dopaken.v1 を書き換えない');
    // 次に書くとき（add）に、読めなかった中身は落ちる
    assert.equal(s.add(a), 'saved', name);
    assert.deepEqual(plain(Dopa.save.parse(mem.map.get(K.key)).records), [a], name + '：書いたあとは読めた記録と足した1件');
    assert.equal(mem.map.get(K.backupKey), text, name + '：控えは残る');
  }
  assert.deepEqual(errors, []);
});

test('T-302：記録の一部が壊れている → 読めた記録だけで続け、元の文字列を控えに写す', () => {
  const { Dopa, errors } = load();
  const K = keysOf(Dopa);
  const [a, b, c] = records(3);
  const text = JSON.stringify({ format: 1, version: Dopa.config.version, records: [a, { id: 'broken' }, b, null, Object.assign({}, c, { ending: 'doctorStop' })] });
  const mem = memory({ [K.key]: text });
  const s = Dopa.ui.storage.create(mem);
  const got = s.load();
  assert.deepEqual(plain(got.records), [a, b]);
  assert.equal(got.broken, 3);
  assert.equal(got.ok, true);
  assert.equal(mem.map.get(K.backupKey), text);
  assert.equal(mem.map.get(K.key), text, '読むだけでは書き換えない');
  // 削除で書くときも、読めなかった記録は落ちる
  assert.equal(s.remove(a.id), true);
  assert.deepEqual(plain(s.load().records), [b]);
  assert.equal(s.load().broken, 0);
  assert.deepEqual(errors, []);
});

test('T-302：控えが書けなくても（.bak の書き込みで例外）、読めた記録で続ける', () => {
  const { Dopa, errors } = load();
  const K = keysOf(Dopa);
  const [a] = records(1);
  const text = JSON.stringify({ format: 1, records: [a, { id: 'x' }] });
  const mem = memory({ [K.key]: text }, { set: K.backupKey });
  const got = Dopa.ui.storage.create(mem).load();
  assert.equal(got.ok, true);
  assert.deepEqual(plain(got.records), [a]);
  assert.equal(got.broken, 1);
  assert.deepEqual(errors, []);
});

test('T-302：M2 までの形の記録（rankHistory・fights・injuries がない）も読め、足せる', () => {
  const { Dopa, errors } = load();
  const K = keysOf(Dopa);
  const [a, b] = records(2);
  for (const key of ['rankHistory', 'fights', 'injuries']) delete a[key];
  delete a.createdAt;
  const mem = memory({ [K.key]: Dopa.save.serialize([a]) });
  const s = Dopa.ui.storage.create(mem);
  const got = s.load();
  assert.equal(got.broken, 0);
  assert.deepEqual(plain(got.records), [a]);
  assert.equal(s.add(b), 'saved');
  assert.deepEqual(plain(s.load().records), [a, b]);
  assert.equal(mem.map.has(K.backupKey), false);
  assert.deepEqual(errors, []);
});

test('T-302：使えない localStorage（null・形が違う・読みで例外）→ 0人の ok: false、書く口は failed・false・null', () => {
  const { Dopa, errors } = load();
  const [a] = records(1);
  const last = { mode: 'normal', name: 'テスト', style: 'boxer', weightClass: 'middle', gym: 'town', seniors: [] };
  for (const [name, backend] of [
    ['null', null],
    ['undefined', undefined],
    ['形が違う', { getItem: 1 }],
    ['読みで例外', memory({}, { get: true })],
  ]) {
    const s = Dopa.ui.storage.create(backend);
    assert.deepEqual(plain(s.load()), { records: [], broken: 0, ok: false }, name);
    assert.equal(s.add(a), 'failed', name + '（読めないので書かない）');
    assert.equal(s.remove(a.id), false, name);
    assert.equal(s.readLast(), null, name);
    // writeLast は読まずに書く口なので、書き込みだけ通る backend（読みで例外）では書ける
    assert.equal(s.writeLast(last), name === '読みで例外' ? 'saved' : 'failed', name);
  }
  // 読み書きの両方で例外
  const both = Dopa.ui.storage.create(memory({}, { get: true, set: true }));
  assert.equal(both.writeLast(last), 'failed');
  assert.equal(both.add(a), 'failed');
  assert.deepEqual(errors, []);
});

test('T-302：書き込みで例外（容量の超過）→ add は failed、remove は false。読みはできる', () => {
  const { Dopa, errors } = load();
  const K = keysOf(Dopa);
  const [a, b] = records(2);
  const mem = memory({ [K.key]: Dopa.save.serialize([a]) }, { set: true });
  const s = Dopa.ui.storage.create(mem);
  assert.equal(s.add(b), 'failed');
  assert.equal(s.remove(a.id), false);
  assert.deepEqual(plain(s.load().records), [a], '書けなかったので元のまま');
  assert.equal(s.writeLast({ mode: 'normal', name: 'テスト', style: 'boxer', weightClass: 'middle', gym: 'town', seniors: [] }), 'failed');
  assert.deepEqual(errors, []);
});

test('T-302：どの口も例外を外へ出さない（getItem が文字列でない値・Dopa.save.parse が投げる形でも）', () => {
  const { Dopa, errors } = load();
  const weird = { getItem: () => 42, setItem() {}, removeItem() {} };
  const s = Dopa.ui.storage.create(weird);
  assert.doesNotThrow(() => s.load());
  assert.equal(s.load().ok, true);
  assert.deepEqual(plain(s.load().records), []);
  // 記録でないものを add に渡しても投げない
  for (const bad of [null, undefined, 1, 'x', {}, { id: '' }]) assert.equal(s.add(bad), 'failed');
  // 循環した記録（serialize が投げる）も failed
  const loop = { id: 'loop' };
  loop.self = loop;
  assert.equal(Dopa.ui.storage.create(memory()).add(loop), 'failed');
  assert.deepEqual(errors, []);
});

test('T-302：ページの入れ物は localStorage を取り出すこと自体の例外・null・ないことでも止まらない', () => {
  const [a] = records(1);
  const cases = [
    ['取り出すだけで例外', { get localStorage() { throw new Error('SecurityError'); } }],
    ['null', { localStorage: null }],
    ['ない', {}],
  ];
  for (const [name, extra] of cases) {
    const { Dopa, errors } = load(extra);
    const s = Dopa.ui.storage;
    assert.deepEqual(plain(s.load()), { records: [], broken: 0, ok: false }, name);
    assert.equal(s.add(a), 'failed', name);
    assert.equal(s.remove(a.id), false, name);
    assert.equal(s.readLast(), null, name);
    assert.deepEqual(errors, [], name);
  }
  // 使えるとき（ページの localStorage に似せたもの）は、そこに読み書きする
  const mem = memory();
  const { Dopa } = load({ localStorage: mem });
  assert.equal(Dopa.ui.storage.add(a), 'saved');
  assert.deepEqual(plain(Dopa.save.parse(mem.map.get(Dopa.config.storage.key)).records), [a]);
});

test('T-302：noSave（?seed=）→ add・writeLast は書かずに seed。読みと削除はできる', () => {
  const { Dopa, errors } = load();
  const K = keysOf(Dopa);
  const [a, b] = records(2);
  const before = Dopa.save.serialize([a]);
  const mem = memory({ [K.key]: before });
  const s = Dopa.ui.storage.create(mem, { noSave: true });
  assert.equal(s.add(b), 'seed');
  assert.equal(mem.map.get(K.key), before, 'add で書かない');
  assert.equal(s.writeLast({ mode: 'normal', name: 'テスト', style: 'boxer', weightClass: 'middle', gym: 'town', seniors: [] }), 'seed');
  assert.equal(mem.map.has(K.lastKey), false, 'writeLast で書かない');
  assert.deepEqual(plain(s.load().records), [a], '読める');
  assert.equal(s.remove(a.id), true, '削除はプレイヤーが選んだことなので noSave でも消す');
  assert.deepEqual(plain(s.load().records), []);
  // 関数で渡した noSave は、そのつど見る
  let flag = false;
  const t = Dopa.ui.storage.create(memory(), { noSave: () => flag });
  assert.equal(t.add(a), 'saved');
  flag = true;
  assert.equal(t.add(b), 'seed');
  assert.deepEqual(errors, []);
});

test('T-302：ページの入れ物の noSave は、?seed= が整数として読めるとき（Dopa.ui.game.fixedSeed）だけ（D-089）', () => {
  const [a] = records(1);
  // 整数として読める → 'seed'（書かない）。読めない（abc・空・1.5）→ シードは使われないが ?seed= が付くので 'memory'（本物に触らずメモリに書く）。
  // 付かない（null）→ 本物（'local'）
  for (const [seed, want, kind] of [['12', 'seed', 'seed'], ['-3', 'seed', 'seed'], ['abc', 'saved', 'memory'], [null, 'saved', 'local'], ['', 'saved', 'memory'], ['1.5', 'saved', 'memory']]) {
    const mem = memory();
    const { Dopa } = load({ localStorage: mem });
    Dopa.ui.params = { screen: null, preset: null, seed: seed, name: null, selftest: false };
    assert.equal(Dopa.ui.storage.kind(), kind, '?seed=' + seed);
    assert.equal(Dopa.ui.storage.add(a), want, '?seed=' + seed);
    assert.equal(mem.map.size, kind === 'local' ? 1 : 0, '?seed=' + seed + '：本物に書くのは local だけ');
  }
});

// D-089：URL ごとの backend の選び方と、本物の localStorage を読み書きするか。
// 本物（localStorage に似せたもの）には前もって2人と前回の設定を入れておき、読みで出てこないこと・書きで変わらないことを見る。
// 読み書きを全部数える（getItem・setItem・removeItem が1回でも呼ばれたら touched）
function watched(init) {
  const mem = memory(init);
  const log = [];
  for (const m of ['getItem', 'setItem', 'removeItem']) {
    const orig = mem[m].bind(mem);
    mem[m] = (...args) => {
      log.push(m + ':' + args[0]);
      return orig(...args);
    };
  }
  return { mem, log };
}

const LAST = { mode: 'normal', name: 'テスト', style: 'boxer', weightClass: 'middle', gym: 'town', seniors: [] };
const PARAMS = { screen: null, preset: null, seed: null, name: null, selftest: false };

// URL の引数から、本物の localStorage を持つページを作る
function pageWith(params, init) {
  const real = watched(init);
  const page = load({ localStorage: real.mem });
  page.Dopa.ui.params = Object.assign({}, PARAMS, params);
  return Object.assign(page, real);
}

function realInit(Dopa, list) {
  const K = keysOf(Dopa);
  return { [K.key]: Dopa.save.serialize(list), [K.lastKey]: JSON.stringify(LAST) };
}

test('D-089：URL に何も付けない本物の起動だけが、本物の localStorage を読み書きする', () => {
  const [a, b, c] = records(3);
  const init = realInit(load().Dopa, [a, b]);
  const p = pageWith({}, init);
  const s = p.Dopa.ui.storage;
  assert.equal(s.kind(), 'local');
  assert.deepEqual(plain(s.load()), { records: [a, b], broken: 0, ok: true }, '本物を読む');
  assert.deepEqual(plain(s.readLast()), LAST, '前回の設定も本物から');
  assert.equal(s.add(c), 'saved');
  assert.deepEqual(plain(p.Dopa.save.parse(p.mem.map.get(keysOf(p.Dopa).key)).records), [a, b, c], '本物に書く');
  assert.equal(s.remove(a.id), true);
  assert.deepEqual(plain(p.Dopa.save.parse(p.mem.map.get(keysOf(p.Dopa).key)).records), [b, c]);
  assert.ok(p.log.length > 0);
  assert.deepEqual(p.errors, []);
  // Dopa.ui.params がまだ読まれていないときは location から読む（何も付かない → local）
  const q = load({ localStorage: memory(), location: { search: '' } });
  assert.equal(q.Dopa.ui.storage.kind(), 'local');
});

test('D-089：?screen=・?preset=・?selftest では本物に触らず、メモリの入れ物の中で往復する', () => {
  const [a, b, c] = records(3);
  const init = realInit(load().Dopa, [a, b]);
  const cases = [
    ['?screen=title', { screen: 'title' }],
    ['?screen=book&preset=some', { screen: 'book', preset: 'some' }],
    ['?preset=some（screen なし）', { preset: 'some' }],
    ['?selftest', { selftest: true }],
    ['?screen=（空）', { screen: '' }],
  ];
  for (const [name, params] of cases) {
    const p = pageWith(params, init);
    const s = p.Dopa.ui.storage;
    const before = new Map(p.mem.map);
    assert.equal(s.kind(), 'memory', name);
    assert.deepEqual(plain(s.load()), { records: [], broken: 0, ok: true }, name + '：本物の2人は読まない（0人）');
    assert.equal(s.readLast(), null, name + '：本物の前回の設定も読まない');
    // ページの中で往復する（引退→保存→タイトルから名鑑・先輩選択に出る）
    assert.equal(s.add(c), 'saved', name);
    assert.equal(s.add(c), 'saved', name + '：同じ id は二重にしない');
    assert.deepEqual(plain(s.load().records), [c], name + '：メモリの中で読める');
    assert.equal(s.writeLast(LAST), 'saved', name);
    assert.deepEqual(plain(s.readLast()), LAST, name);
    assert.equal(s.remove(c.id), true, name);
    assert.deepEqual(plain(s.load().records), [], name);
    // 本物には1回も触らない
    assert.deepEqual(p.log, [], name + '：本物の localStorage の読み書きが0回');
    assert.deepEqual(p.mem.map, before, name + '：本物は変わらない');
    assert.deepEqual(p.errors, [], name);
  }
});

test('D-089：?seed= では本物を読まず（0人）書かない。?screen= などが一緒でも同じ', () => {
  const [a, b, c] = records(3);
  const init = realInit(load().Dopa, [a, b]);
  const cases = [
    ['?seed=7', { seed: '7' }],
    ['?seed=7&screen=title', { seed: '7', screen: 'title' }],
    ['?seed=7&screen=book&preset=some&selftest', { seed: '7', screen: 'book', preset: 'some', selftest: true }],
  ];
  for (const [name, params] of cases) {
    const p = pageWith(params, init);
    const s = p.Dopa.ui.storage;
    const before = new Map(p.mem.map);
    assert.equal(s.kind(), 'seed', name);
    assert.deepEqual(plain(s.load()), { records: [], broken: 0, ok: true }, name + '：0人として読む（使えないではない）');
    assert.equal(s.readLast(), null, name);
    assert.equal(s.add(c), 'seed', name + '：書かない');
    assert.equal(s.writeLast(LAST), 'seed', name + '：前回の設定も書かない');
    assert.deepEqual(plain(s.load().records), [], name + '：書かないので0人のまま');
    assert.equal(s.remove(a.id), true, name + '：消す口は止まらない（メモリの中だけ）');
    assert.deepEqual(p.log, [], name + '：本物の localStorage の読み書きが0回');
    assert.deepEqual(p.mem.map, before, name + '：本物は変わらない');
    assert.deepEqual(p.errors, [], name);
  }
});

test('D-089：?seed= の begin は saved が空（本物に何人いても0人）。どの端末でも同じ create になる', () => {
  const list = records(3);
  const init = realInit(load().Dopa, list);
  const withReal = pageWith({ seed: '5' }, init);
  const empty = pageWith({ seed: '5' }, {});
  withReal.Dopa.ui.game.begin();
  empty.Dopa.ui.game.begin();
  const d1 = withReal.shown[withReal.shown.length - 1].data;
  const d2 = empty.shown[empty.shown.length - 1].data;
  assert.deepEqual(plain(d1.saved), []);
  assert.deepEqual(plain(d1.state.savedList), [], 'create の saved も空');
  assert.deepEqual(plain(d1.state), plain(d2.state), '本物の保存があってもなくても同じ状態');
  assert.deepEqual(withReal.log, [], '本物の localStorage の読み書きが0回');
});

test('D-089：?screen= のページで live に引退すると、メモリに保存され、begin と名鑑の読みに出る（本物は変わらない）', () => {
  const p = pageWith({ screen: 'advice' }, realInit(load().Dopa, records(2)));
  const data = liveFrom(p.Dopa, 'advice', 'hopeless');
  p.Dopa.ui.game.act(data, p.Dopa.ui.game.find(data, (x) => x.type === 'answer' && x.yes === true));
  assert.equal(p.shown[p.shown.length - 1].data.saveStatus, 'saved');
  const got = p.Dopa.ui.storage.load();
  assert.equal(got.records.length, 1, 'メモリの中に1人（本物の2人は出ない）');
  p.Dopa.ui.game.begin();
  assert.equal(p.shown[p.shown.length - 1].data.saved.length, 1, 'begin の saved にも出る');
  assert.deepEqual(p.log, [], '本物の localStorage の読み書きが0回');
});

test('T-302：同じ id は二重に保存しない（2回目も saved で、書かない）', () => {
  const { Dopa } = load();
  const K = keysOf(Dopa);
  const [a] = records(1);
  let writes = 0;
  const mem = memory();
  const set = mem.setItem;
  mem.setItem = (k, v) => {
    writes += 1;
    set.call(mem, k, v);
  };
  const s = Dopa.ui.storage.create(mem);
  assert.equal(s.add(a), 'saved');
  assert.equal(s.add(Object.assign({}, a, { createdAt: 1 })), 'saved');
  assert.equal(writes, 1, '2回目は書かない');
  assert.equal(Dopa.save.parse(mem.map.get(K.key)).records.length, 1);
});

test('T-302：上限（config.storage.maxBoxers）を超えても保存する', () => {
  const { Dopa } = load();
  const K = keysOf(Dopa);
  const max = Dopa.config.storage.maxBoxers;
  const list = records(max);
  assert.equal(list.length, max);
  const mem = memory({ [K.key]: Dopa.save.serialize(list) });
  const s = Dopa.ui.storage.create(mem);
  const extra = Object.assign({}, list[0], { id: list[0].id + '-over', createdAt: 9 });
  assert.equal(s.add(extra), 'saved');
  const got = s.load().records;
  assert.equal(got.length, max + 1);
  assert.equal(got[max].id, extra.id, '末尾に足す');
});

test('T-302：削除（その id だけ消して書く。ない id でも書けたら true）', () => {
  const { Dopa } = load();
  const K = keysOf(Dopa);
  const [a, b, c] = records(3);
  const mem = memory({ [K.key]: Dopa.save.serialize([a, b, c]) });
  const s = Dopa.ui.storage.create(mem);
  assert.equal(s.remove(b.id), true);
  assert.deepEqual(plain(s.load().records).map((r) => r.id), [a.id, c.id]);
  assert.equal(s.remove('no-such-id'), true);
  assert.deepEqual(plain(s.load().records).map((r) => r.id), [a.id, c.id]);
  // 読み直しても消えている
  assert.deepEqual(plain(Dopa.ui.storage.create(mem).load().records).map((r) => r.id), [a.id, c.id]);
});

test('T-302：前回の設定（readLast・writeLast）の往復と、壊れた・形の違うものは null', () => {
  const { Dopa, errors } = load();
  const K = keysOf(Dopa);
  const mem = memory();
  const s = Dopa.ui.storage.create(mem);
  assert.equal(s.readLast(), null, 'ないときは null');
  const last = { mode: 'veryEasy', name: '八文字のなまえだ', style: 'boxerFighter', weightClass: 'bantam', gym: 'science', seniors: ['a', 'b', 'c'] };
  assert.equal(s.writeLast(Object.assign({ extra: 1 }, last)), 'saved');
  assert.deepEqual(plain(s.readLast()), last, '決まった項目だけを書き、読める');
  const bad = [
    'not json',
    JSON.stringify(null),
    JSON.stringify([]),
    JSON.stringify(Object.assign({}, last, { mode: 'nope' })),
    JSON.stringify(Object.assign({}, last, { name: '' })),
    JSON.stringify(Object.assign({}, last, { name: '九文字のなまえです' })),
    JSON.stringify(Object.assign({}, last, { style: 'nope' })),
    JSON.stringify(Object.assign({}, last, { weightClass: 'nope' })),
    JSON.stringify(Object.assign({}, last, { gym: '青嵐ジム' })),
    JSON.stringify(Object.assign({}, last, { seniors: 'a' })),
    JSON.stringify(Object.assign({}, last, { seniors: ['a', 'b', 'c', 'd'] })),
    JSON.stringify(Object.assign({}, last, { seniors: [1] })),
  ];
  for (const text of bad) {
    mem.map.set(K.lastKey, text);
    assert.equal(s.readLast(), null, text);
  }
  assert.equal(s.writeLast(Object.assign({}, last, { mode: 'nope' })), 'failed', '形が違えば書かない');
  assert.deepEqual(errors, []);
});

// ---- 進行（src/ui/game.js）の保存の時 ----

// 見本の data（live でない）から、進行で同じ状態の live な data を作る（proceed は操作をかけない）
function liveFrom(Dopa, screen, preset) {
  const built = Dopa.ui.presets.build(screen, preset, { seed: 1 });
  const data = Dopa.ui.game.frame(built.state, built.events);
  Dopa.ui.game.proceed(data);
  const live = Dopa.ui.game.current();
  assert.equal(Dopa.ui.game.live(live), true);
  return live;
}

test('T-302：局面 result に着いた act のあと1回だけ保存し、saveStatus を honor → result へ持ち越す', () => {
  const mem = memory();
  const { Dopa, shown, errors } = load({ localStorage: mem });
  const K = keysOf(Dopa);
  const game = Dopa.ui.game;
  const data = liveFrom(Dopa, 'titlechoice', null);
  const retire = game.find(data, (a) => a.type === 'titleAction' && a.choice === 'retire');
  assert.ok(retire);
  const t0 = Date.now();
  assert.equal(game.act(data, retire).ok, true);
  const honor = shown[shown.length - 1];
  assert.equal(honor.name, 'honor', '勇退は honor を挟む');
  assert.equal(honor.data.saveStatus, 'saved', 'honor の前（局面に着いた act のあと）で保存している');
  let saved = Dopa.save.parse(mem.map.get(K.key)).records;
  assert.equal(saved.length, 1);
  assert.equal(saved[0].id, Dopa.save.toRecord(honor.data.state).id);
  assert.ok(saved[0].createdAt >= t0 && saved[0].createdAt <= Date.now(), 'createdAt は Date.now()');
  // honor の「次へ」→ 結果カード。保存し直さない、saveStatus は持ち越す
  game.proceed(honor.data, { screen: 'result' });
  const result = shown[shown.length - 1];
  assert.equal(result.name, 'result');
  assert.equal(result.data.saveStatus, 'saved');
  game.proceed(result.data, { screen: 'result' });
  assert.equal(shown[shown.length - 1].data.saveStatus, 'saved');
  saved = Dopa.save.parse(mem.map.get(K.key)).records;
  assert.equal(saved.length, 1, '描き直しても1件');
  assert.deepEqual(errors, []);
});

test('T-302：honor を挟まない引退（勧告を受けた）も、着いた act のあと1回', () => {
  const mem = memory();
  const { Dopa, shown } = load({ localStorage: mem });
  const game = Dopa.ui.game;
  const data = liveFrom(Dopa, 'advice', 'hopeless');
  const yes = game.find(data, (a) => a.type === 'answer' && a.yes === true);
  assert.equal(game.act(data, yes).ok, true);
  const last = shown[shown.length - 1];
  assert.equal(last.name, 'result');
  assert.equal(last.data.saveStatus, 'saved');
  assert.equal(Dopa.ui.storage.load().records.length, 1);
});

test('T-302：live でない data（?screen= の見本・既定の状態）から result に着いても保存しない（saveStatus は null）', () => {
  const mem = memory();
  const { Dopa, shown } = load({ localStorage: mem });
  const game = Dopa.ui.game;
  const built = Dopa.ui.presets.build('titlechoice', null, { seed: 1 });
  const data = game.frame(built.state, built.events);
  assert.equal(game.live(data), false);
  const retire = game.find(data, (a) => a.type === 'titleAction' && a.choice === 'retire');
  assert.equal(game.act(data, retire).ok, true);
  assert.equal(shown[shown.length - 1].data.saveStatus, null);
  assert.equal(mem.map.size, 0, 'localStorage に書かない');
});

test('T-302：?seed= では保存せず saveStatus は seed、使えなければ failed', () => {
  {
    const mem = memory();
    const { Dopa, shown } = load({ localStorage: mem });
    Dopa.ui.params = { screen: null, preset: null, seed: '2', name: null, selftest: false };
    const data = liveFrom(Dopa, 'advice', 'hopeless');
    Dopa.ui.game.act(data, Dopa.ui.game.find(data, (a) => a.type === 'answer' && a.yes === true));
    assert.equal(shown[shown.length - 1].data.saveStatus, 'seed');
    assert.equal(mem.map.size, 0);
  }
  {
    const { Dopa, shown, errors } = load({ get localStorage() { throw new Error('SecurityError'); } });
    const data = liveFrom(Dopa, 'advice', 'hopeless');
    Dopa.ui.game.act(data, Dopa.ui.game.find(data, (a) => a.type === 'answer' && a.yes === true));
    assert.equal(shown[shown.length - 1].data.saveStatus, 'failed');
    assert.deepEqual(errors, []);
  }
});

test('T-302：begin は保存を読み、create の saved と data.saved に渡す（読めなければ空の配列）', () => {
  const list = records(3);
  {
    const { Dopa, shown } = load({ localStorage: memory({ 'dopaken.v1': JSON.stringify({ format: 1, records: list }) }) });
    Dopa.ui.game.begin();
    const data = shown[shown.length - 1].data;
    assert.equal(shown[shown.length - 1].name, 'mode');
    assert.deepEqual(plain(data.saved), list);
    assert.deepEqual(plain(data.state.savedList), list, 'create の saved');
    const summary = Dopa.save.summary(list);
    assert.deepEqual(plain(data.state.records), { bestTotal: summary.bestTotal, bestStreak: summary.bestStreak }, '称号の比べる相手が保存の記録');
    // 次の画面へ持ち越す
    Dopa.ui.game.act(data, { type: 'chooseMode', mode: 'normal' });
    assert.deepEqual(plain(shown[shown.length - 1].data.saved), list);
  }
  {
    const { Dopa, shown, errors } = load({ localStorage: null });
    Dopa.ui.game.begin();
    assert.deepEqual(plain(shown[shown.length - 1].data.saved), []);
    assert.deepEqual(errors, []);
  }
});

test('T-302：openOutside(name, data) は data を渡せばそれで描き、省けば既定の状態（ui.open）', () => {
  const { Dopa, shown, opened } = load();
  const data = { records: [], stored: false, unavailable: true };
  Dopa.ui.game.openOutside('book', data);
  assert.equal(shown[shown.length - 1].name, 'book');
  assert.equal(shown[shown.length - 1].data, data);
  Dopa.ui.game.openOutside('book');
  assert.deepEqual(opened, ['book']);
  assert.equal(Dopa.ui.game.current(), null);
});

test('T-302：見本 result:not-saved は result の既定と同じ状態で saveStatus が failed、book:no-storage は保存が使えない0人', () => {
  const { Dopa } = load();
  const P = Dopa.ui.presets;
  const a = P.build('result', null, { seed: 1 });
  const b = P.build('result', 'not-saved', { seed: 1 });
  assert.equal(a.saveStatus, null);
  assert.equal(b.saveStatus, 'failed');
  assert.deepEqual(plain(Dopa.engine.view(b.state)), plain(Dopa.engine.view(a.state)), '同じ選手・同じ結果カード');
  assert.equal(Dopa.engine.view(b.state).result.saved, true, '名鑑に残る形');
  assert.deepEqual(plain(P.bookData('no-storage')), { records: [], stored: false, unavailable: true });
  // ほかの見本は saveStatus を持たない（今の見た目のまま）
  for (const { screen, preset } of P.list()) {
    if (screen === 'result' && preset === 'not-saved') continue;
    assert.equal(P.list().find((x) => x.screen === screen && x.preset === preset).spec.saveStatus, undefined, screen + ':' + preset);
  }
});
