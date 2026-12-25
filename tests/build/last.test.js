'use strict';
// 「前回と同じ設定で」（T-309。docs/api.md 8節「保存の時と、画面への渡し方」の前回の設定を書く時・game.beginLast・data.last・
// 「前回」の印・タイトルの hasLast）。src/ui/storage.js・sound.js・game.js・presets.js を node で読み、DOM の代わりの小さな置き物で確かめる：
// - 前回の設定の作り方：chooseGym が通った act のあと1回、その時の view から作った last（game.lastOf）を writeLast に渡し、
//   readLast で同じものが読める。かける前の data が live でない（?screen= の見本・既定の状態）ときと ?seed= では書かない
// - game.beginLast：前回のモード・名前・スタイルで抽選の結果（created）へ。data.last を持ち越す。null・形が違う・rejected は begin() と同じ
// - 「前回」の印を付けるカードの選び方（game.lastMarks）：消えた先輩・候補に出なかったジムの種類・選べない階級には付けない
// - 見本 weight:last・seniors:last・gym:last の data.last と、ほかの見本に data.last がないこと
// - タイトルの hasLast（game.titleData・toTitle）。titleData の sound〔T-403〕は、ここでは音と振動の設定がないので config.sound.initial の 'on'
// どの口も例外と console.error を外へ出さない。storage の口の往復・壊れた形・noSave は tests/build/storage.test.js（T-302）。

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { engineFiles, ROOT } = require('../helpers/engine.js');

const UI_FILES = ['timing.js', 'storage.js', 'sound.js', 'game.js', 'presets.js'].map((n) => path.join(ROOT, 'src', 'ui', n));

// エンジンと保存の読み書き・進行・見本の仕組みを1つのコンテキストに読み込む（tests/build/storage.test.js と同じ形）。
// extra はサンドボックスに足すもの（localStorage）。console.error が呼ばれたら errors に溜める
function load(extra) {
  const errors = [];
  const quiet = Object.assign(Object.create(console), { error: (...a) => errors.push(a.join(' ')) });
  const shown = [];
  const attrs = () => ({ removeAttribute() {}, setAttribute() {} });
  const sandbox = { console: quiet, document: { getElementById: () => attrs(), documentElement: attrs() } };
  sandbox.globalThis = sandbox;
  if (extra) Object.defineProperties(sandbox, Object.getOwnPropertyDescriptors(extra));
  const context = vm.createContext(sandbox);
  for (const file of [...engineFiles(), ...UI_FILES]) {
    vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: path.relative(ROOT, file) });
  }
  const Dopa = sandbox.Dopa;
  Dopa.ui.hasScreen = () => true;
  Dopa.ui.show = (name, data) => shown.push({ name, data });
  Dopa.ui.open = (name) => shown.push({ name, data: null, open: true });
  const top = () => shown[shown.length - 1];
  return { Dopa, errors, shown, top };
}

// localStorage に似せたもの。書いたキーを writes に溜める
function memory(init) {
  const map = new Map(Object.entries(init || {}));
  const writes = [];
  return {
    map,
    writes,
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => {
      writes.push(key);
      map.set(key, String(value));
    },
    removeItem: (key) => map.delete(key),
  };
}

const plain = (x) => JSON.parse(JSON.stringify(x));

let cached = null;
function records(n) {
  if (!cached) cached = plain(load().Dopa.ui.presets.seniorRecords(10));
  return plain(cached.slice(0, n));
}

function lastKey(Dopa) {
  return Dopa.config.storage.lastKey;
}

// 何も付けない起動の進行で、選手を作ってジムを決めるまで遊ぶ。先輩は保存の先頭2人。止めた data と、chooseGym の前後の data を返す
function playToGym(page, opts) {
  const o = opts || {};
  const { Dopa, top } = page;
  const game = Dopa.ui.game;
  game.begin();
  const act = (pick) => {
    const data = top().data;
    const action = typeof pick === 'function' ? game.find(data, pick) : pick;
    assert.ok(action, '操作が見つからない（局面 ' + data.view.phase + '）');
    assert.equal(game.act(data, action).ok, true, action.type);
    return top().data;
  };
  act({ type: 'chooseMode', mode: o.mode || 'normal' });
  act({ type: 'createBoxer', name: o.name || 'テスト', style: o.style || 'boxer' });
  act((a) => a.type === 'next');
  const weight = top().data;
  const fit = weight.view.choices.filter((c) => c.fit)[0];
  act({ type: 'chooseWeightClass', weightClass: fit.key });
  const seniors = top().data;
  const ids = seniors.view.choices.slice(0, 2).map((c) => c.id);
  act({ type: 'chooseSeniors', ids });
  const gym = top().data;
  const key = gym.view.choices[gym.view.choices.length - 1].key;
  const after = act({ type: 'chooseGym', gym: key });
  return { before: gym, after, weightClass: fit.key, ids, gym: key };
}

test('T-309：chooseGym が通った act のあと1回、その時の view から作った前回の設定を書き、readLast で同じものが読める', () => {
  const list = records(3);
  const mem = memory({ [load().Dopa.config.storage.key]: load().Dopa.save.serialize(list) });
  const page = load({ localStorage: mem });
  const { Dopa, errors } = page;
  assert.equal(Dopa.ui.storage.kind(), 'local');
  const played = playToGym(page, { mode: 'normal', name: 'ゼンカイ', style: 'boxer' });
  const K = lastKey(Dopa);
  assert.equal(mem.writes.filter((k) => k === K).length, 1, 'chooseGym のあと1回だけ書く');
  const want = { mode: 'normal', name: 'ゼンカイ', style: 'boxer', weightClass: played.weightClass, gym: played.gym, seniors: plain(played.ids) };
  assert.deepEqual(plain(Dopa.ui.game.lastOf(played.after.view)), want, 'lastOf はその時の view の6つの項目');
  assert.deepEqual(plain(JSON.parse(mem.map.get(K))), want, '書いたのは6つの項目だけ');
  assert.deepEqual(plain(Dopa.ui.storage.readLast()), want, 'readLast で同じものが読める');
  assert.equal(played.ids.length, 2, '先輩を2人連れていった');
  // そのあとの操作では書き直さない
  const game = Dopa.ui.game;
  for (let i = 0; i < 5; i++) {
    const data = page.top().data;
    const next = game.find(data, (a) => a.type === 'next' || a.type === 'spin');
    if (!next) break;
    game.act(data, next);
  }
  assert.equal(mem.writes.filter((k) => k === K).length, 1, 'ゲームの途中で書き直さない');
  assert.deepEqual(errors, []);
});

test('T-309：lastOf は選手かジムが決まっていない view では null（作れない）', () => {
  const { Dopa } = load();
  const st = Dopa.engine.create({ seed: 1 });
  assert.equal(Dopa.ui.game.lastOf(Dopa.engine.view(st)), null);
  assert.equal(Dopa.ui.game.lastOf(null), null);
  const built = Dopa.ui.presets.build('gym', null, { seed: 1 });
  assert.equal(Dopa.ui.game.lastOf(Dopa.engine.view(built.state)), null, 'ジム選択の前（ジムが決まっていない）');
});

test('T-309：live でない data（?screen= の見本・既定の状態〔gym:last など〕）からかけた chooseGym では書かない', () => {
  const mem = memory();
  const { Dopa, errors, top } = load({ localStorage: mem });
  const game = Dopa.ui.game;
  for (const preset of [null, 'last']) {
    const data = Dopa.ui.presets.frame('gym', preset, { params: {} });
    assert.equal(game.live(data), false);
    const choose = game.find(data, (a) => a.type === 'chooseGym' && a.gym === 'town');
    assert.equal(game.act(data, choose).ok, true);
    assert.notEqual(top().name, 'gym');
  }
  assert.equal(mem.map.has(lastKey(Dopa)), false, '前回の設定を書かない');
  assert.deepEqual(mem.writes, []);
  assert.deepEqual(errors, []);
});

test('T-309：?seed= のページでは前回の設定を書かず（writeLast は seed）、読まない（タイトルに出ない）', () => {
  const page = load({ localStorage: memory() });
  const { Dopa, errors } = page;
  Dopa.ui.params = { screen: null, preset: null, seed: '7', name: null, selftest: false };
  assert.equal(Dopa.ui.storage.kind(), 'seed');
  const real = memory({ [lastKey(Dopa)]: JSON.stringify({ mode: 'normal', name: 'ホンモノ', style: 'boxer', weightClass: 'middle', gym: 'town', seniors: [] }) });
  // 本物に前回の設定があっても読まない
  const withReal = load({ localStorage: real });
  withReal.Dopa.ui.params = Dopa.ui.params;
  assert.equal(withReal.Dopa.ui.storage.readLast(), null);
  assert.deepEqual(plain(withReal.Dopa.ui.game.titleData()), { hasLast: false, sound: 'on' });
  playToGym(withReal);
  assert.deepEqual(real.writes, [], '本物に1文字も書かない');
  assert.equal(withReal.Dopa.ui.storage.readLast(), null);
  assert.deepEqual(errors, []);
  assert.deepEqual(withReal.errors, []);
});

test('T-309：?screen= などのページでは本物に書かず、そのページのメモリに書く（toTitle のタイトルに出る）', () => {
  const real = memory();
  const page = load({ localStorage: real });
  const { Dopa, errors, top } = page;
  Dopa.ui.params = { screen: 'title', preset: null, seed: null, name: null, selftest: false };
  assert.equal(Dopa.ui.storage.kind(), 'memory');
  assert.deepEqual(plain(Dopa.ui.game.titleData()), { hasLast: false, sound: 'on' }, 'まだメモリに何もない');
  const played = playToGym(page);
  assert.deepEqual(real.writes, [], '本物には書かない');
  assert.equal(Dopa.ui.storage.readLast().gym, played.gym, 'メモリに書いた');
  Dopa.ui.game.toTitle();
  assert.equal(top().name, 'title');
  assert.deepEqual(plain(top().data), { hasLast: true, sound: 'on' }, 'toTitle のタイトルは前回の設定を読む');
  assert.equal(Dopa.ui.game.current(), null);
  assert.deepEqual(errors, []);
});

test('T-309：beginLast は前回のモード・名前・スタイルで抽選の結果（created）へ進み、data.last を act・proceed が持ち越す', () => {
  const list = records(5);
  const mem = memory({ [load().Dopa.config.storage.key]: load().Dopa.save.serialize(list) });
  const { Dopa, errors, top } = load({ localStorage: mem });
  const game = Dopa.ui.game;
  const last = { mode: 'veryEasy', name: 'マエカイ', style: 'fighter', weightClass: 'feather', gym: 'spirit', seniors: [list[1].id, 'gone'] };
  game.beginLast(last);
  assert.equal(top().name, 'created', '抽選の結果の画面');
  const data = top().data;
  assert.equal(game.live(data), true);
  assert.equal(data.view.phase, 'created');
  assert.equal(data.view.mode, 'veryEasy');
  assert.equal(data.view.boxer.name, 'マエカイ');
  assert.equal(data.view.boxer.style, 'fighter');
  assert.deepEqual(plain(data.last), last);
  assert.deepEqual(plain(data.saved), list, '保存した選手を begin と同じく渡す');
  assert.deepEqual(plain(game.memo('create')), { name: 'マエカイ', style: 'fighter' }, '戻ったときの選手作成の入力');
  // 持ち越し：抽選の結果 → 階級選択 → 先輩選択
  game.act(data, game.find(data, (a) => a.type === 'next'));
  assert.equal(top().name, 'weight');
  assert.deepEqual(plain(top().data.last), last);
  game.proceed(top().data);
  assert.deepEqual(plain(top().data.last), last, 'proceed も持ち越す');
  assert.deepEqual(errors, []);
  assert.equal(mem.writes.length, 0, 'beginLast は保存を書かない');
});

test('T-309：beginLast は抽選を毎回やり直す（シードは begin と同じ決まり。?seed= なら同じ）', () => {
  const page = load({ localStorage: memory() });
  const { Dopa, top } = page;
  Dopa.ui.params = { screen: null, preset: null, seed: '42', name: null, selftest: false };
  const last = { mode: 'normal', name: 'オナジ', style: 'boxer', weightClass: 'middle', gym: 'town', seniors: [] };
  Dopa.ui.game.beginLast(last);
  const a = top().data.state.seed;
  Dopa.ui.game.beginLast(last);
  assert.equal(top().data.state.seed, a);
  assert.equal(a, 42);
});

test('T-309：beginLast(null)・形が違う・操作が rejected のときは begin() と同じ mode の画面（例外も console.error もない）', () => {
  const { Dopa, errors, top } = load({ localStorage: memory() });
  const game = Dopa.ui.game;
  const good = { mode: 'normal', name: 'テスト', style: 'boxer', weightClass: 'middle', gym: 'town', seniors: [] };
  const bad = [
    null,
    undefined,
    'text',
    [],
    {},
    Object.assign({}, good, { mode: 'nope' }),
    Object.assign({}, good, { name: '' }),
    Object.assign({}, good, { name: 'ながすぎるなまえです' }),
    Object.assign({}, good, { style: 'nope' }),
    Object.assign({}, good, { weightClass: 'heavy' }),
    Object.assign({}, good, { gym: '町ジム' }),
    Object.assign({}, good, { seniors: 'a' }),
    Object.assign({}, good, { seniors: ['a', 'b', 'c', 'd'] }),
  ];
  for (const b of bad) {
    game.beginLast(b);
    assert.equal(top().name, 'mode', JSON.stringify(b));
    assert.equal(top().data.last, undefined, '「はじめる」と同じく data.last はない');
  }
  // 操作が rejected（エンジンが名前を受け付けない形にする）
  const apply = Dopa.engine.apply;
  Dopa.engine.apply = (state, action) => (action.type === 'createBoxer' ? { state, events: [{ type: 'rejected', reason: 'test' }] } : apply(state, action));
  game.beginLast(good);
  assert.equal(top().name, 'mode');
  assert.equal(top().data.last, undefined);
  Dopa.engine.apply = apply;
  // begin() で始めたゲームは data.last を持たない
  game.begin();
  assert.equal(top().data.last, undefined);
  assert.deepEqual(errors, []);
});

// T-612（docs/api.md 7節 M6-1。D-144 (8)）：前の接待（easy。config.legacyModes）が「前回と同じ設定で」に残っていたら、接待（veryEasy）で始める。
// cleanLast はキーの検査の前に legacyModes の replacedBy で読み替える（readLast・titleData・beginLast・data.last のどれも読み替えた形）。
// 読み替えられないモード（どちらの表にもないキー・前のモードの名前の「旧接待」）は今までどおり形が違うもの
test('T-612：前回の設定に前の接待（easy）が残っていたら接待（veryEasy）で始める（cleanLast が読み替える）', () => {
  const page = load({ localStorage: memory() });
  const { Dopa } = page;
  const C = Dopa.config;
  const old = (C.legacyModes || []).find((m) => m.key === 'easy');
  assert.ok(old, 'config.legacyModes に easy がない');
  assert.equal(old.replacedBy, 'veryEasy');
  assert.ok(!C.modes.some((m) => m.key === 'easy'), 'easy が config.modes に残っている');
  const good = { mode: 'easy', name: 'マエカイ', style: 'fighter', weightClass: 'feather', gym: 'spirit', seniors: [] };
  const clean = Dopa.ui.storage.cleanLast(good);
  assert.ok(clean, 'easy の前回の設定が形の違うものになった');
  assert.equal(clean.mode, 'veryEasy');
  assert.deepEqual(plain(Object.assign({}, clean, { mode: 'easy' })), good, 'mode のほかは同じ');
  assert.equal(good.mode, 'easy', '渡したものを書き換えない');
  // 今のモードはそのまま。どちらの表にもないキーと、前のモードの名前は形が違う
  assert.equal(Dopa.ui.storage.cleanLast(Object.assign({}, good, { mode: 'normal' })).mode, 'normal');
  assert.equal(Dopa.ui.storage.cleanLast(Object.assign({}, good, { mode: 'veryEasy' })).mode, 'veryEasy');
  for (const bad of ['nope', old.label, '', 1, null]) assert.equal(Dopa.ui.storage.cleanLast(Object.assign({}, good, { mode: bad })), null, String(bad));

  // 保存に easy が残っている：readLast・titleData は読み替えた形で読める（保存は書き換えない）
  const K = lastKey(Dopa);
  const mem = memory({ [K]: JSON.stringify(good) });
  const p = load({ localStorage: mem });
  assert.equal(p.Dopa.ui.storage.readLast().mode, 'veryEasy');
  assert.deepEqual(plain(p.Dopa.ui.game.titleData()), { hasLast: true, sound: 'on' });
  // beginLast：接待で抽選の結果へ進み、data.last も接待
  p.Dopa.ui.game.beginLast(p.Dopa.ui.storage.readLast());
  assert.equal(p.top().name, 'created');
  const data = p.top().data;
  assert.equal(data.view.mode, 'veryEasy');
  assert.equal(data.state.mode, 'veryEasy');
  assert.equal(data.last.mode, 'veryEasy');
  assert.equal(data.view.boxer.name, 'マエカイ');
  // 渡したものが easy のままでも同じ（beginLast の中で cleanLast を通す）
  p.Dopa.ui.game.beginLast(good);
  assert.equal(p.top().name, 'created');
  assert.equal(p.top().data.view.mode, 'veryEasy');
  assert.deepEqual(mem.writes, [], '読むだけでは書かない');
  assert.deepEqual(p.errors, []);
  assert.deepEqual(page.errors, []);
});

test('T-309：lastMarks は前回と同じものがいまの候補にあるときだけ（消えた先輩・出なかったジム・選べない階級には付けない）', () => {
  const { Dopa } = load();
  const P = Dopa.ui.presets;
  const game = Dopa.ui.game;
  const withLast = (screen, preset, last) => {
    const data = P.frame(screen, preset, { params: {} });
    if (last !== undefined) data.last = last;
    return data;
  };
  const base = { mode: 'normal', name: 'テスト', style: 'fighter', weightClass: 'light', gym: 'town', seniors: [] };

  // 階級：選べる階級（view.choices）だけ。weight の見本は フェザー・ライト・ウェルター・ミドル
  const w = withLast('weight', null);
  assert.deepEqual(plain(w.view.choices.map((c) => c.key)), ['feather', 'light', 'welter', 'middle']);
  assert.deepEqual(plain(game.lastMarks(w)), [], 'data.last がなければ印なし');
  assert.deepEqual(plain(game.lastMarks(withLast('weight', null, Object.assign({}, base, { weightClass: 'welter' })))), ['welter']);
  assert.deepEqual(plain(game.lastMarks(withLast('weight', null, Object.assign({}, base, { weightClass: 'minimum' })))), [], '選べない階級には付けない');

  // 先輩：いまの候補にいる人だけ（消えた先輩には付けない）。並びは候補の順
  const s = withLast('seniors', 'full');
  const ids = s.view.choices.map((c) => c.id);
  assert.deepEqual(plain(game.lastMarks(s)), []);
  assert.deepEqual(plain(game.lastMarks(withLast('seniors', 'full', Object.assign({}, base, { seniors: [ids[5], 'gone', ids[1]] })))), plain([ids[1], ids[5]]));
  assert.deepEqual(plain(game.lastMarks(withLast('seniors', 'full', Object.assign({}, base, { seniors: ['gone'] })))), [], '全員消えた');
  assert.deepEqual(plain(game.lastMarks(withLast('seniors', null, Object.assign({}, base, { seniors: [ids[0]] })))), [], '保存0人の先輩選択');

  // ジム：候補に出た種類だけ（gym の見本は 町・金満・根性）
  const g = withLast('gym', null);
  assert.deepEqual(plain(g.view.choices.map((c) => c.key).sort()), ['rich', 'spirit', 'town']);
  assert.deepEqual(plain(game.lastMarks(withLast('gym', null, Object.assign({}, base, { gym: 'rich' })))), ['rich'], '確認の要るジムにも印（構えない）');
  assert.deepEqual(plain(game.lastMarks(withLast('gym', null, Object.assign({}, base, { gym: 'nomad' })))), [], '候補に出なかった種類には付けない');

  // ほかの局面（階級の変更 classChange は weight のカードを使うが、印は付けない）
  const cc = withLast('classchange', null, Object.assign({}, base, { weightClass: 'welter' }));
  assert.deepEqual(plain(game.lastMarks(cc)), []);
  assert.deepEqual(plain(game.lastMarks(null)), []);
});

test('T-309：見本 weight:last・seniors:last・gym:last は data.last を持ち、印は1枚・2人・1枚。ほかの見本と既定には data.last がない', () => {
  const { Dopa } = load();
  const P = Dopa.ui.presets;
  const game = Dopa.ui.game;
  const want = { weight: ['welter'], gym: ['spirit'] };
  for (const screen of ['weight', 'seniors', 'gym']) {
    const data = P.frame(screen, 'last', { params: {} });
    assert.ok(data.last, screen + ':last に data.last がない');
    assert.ok(Dopa.ui.storage.cleanLast(data.last), screen + ':last の data.last が last の形');
    const marks = plain(game.lastMarks(data));
    if (want[screen]) assert.deepEqual(marks, want[screen], screen + ':last の印');
    else {
      const ids = data.view.choices.map((c) => c.id);
      assert.deepEqual(marks, plain([ids[0], ids[2]]), 'seniors:last の印は1人目と3人目');
      assert.equal(data.last.seniors.length, 3, '消えた先輩を含めて3人');
      assert.equal(data.draft, undefined, '選びかけはない');
    }
    // 見本の data は live でない（押しても前回の設定を書かない）
    assert.equal(game.live(data), false);
    // 同じ画面の既定とほかの見本には data.last がない
    const others = P.list().filter((x) => x.screen === screen && x.preset !== 'last');
    assert.ok(others.length > 0);
    for (const x of others) assert.equal(P.build(screen, x.preset, { seed: 1 }).last, null, x.key);
  }
  // 既定の状態と見本 last は同じ選手・同じ候補（印のほかは同じ）
  for (const [screen, base] of [['weight', null], ['seniors', 'full'], ['gym', null]]) {
    const a = P.build(screen, base, { seed: 1 });
    const b = P.build(screen, 'last', { seed: 1 });
    assert.deepEqual(plain(Dopa.engine.view(b.state)), plain(Dopa.engine.view(a.state)), screen + ':last と ' + (base ? screen + ':' + base : screen));
  }
});

test('T-309：titleData はページの入れ物の readLast が読めたときだけ hasLast（壊れた・形の違うものは出さない）', () => {
  const page = load({ localStorage: memory() });
  const { Dopa, errors } = page;
  const K = lastKey(Dopa);
  const good = { mode: 'normal', name: 'テスト', style: 'boxer', weightClass: 'middle', gym: 'town', seniors: [] };
  assert.deepEqual(plain(Dopa.ui.game.titleData()), { hasLast: false, sound: 'on' }, '前回の設定がない');
  for (const text of ['{', '"x"', JSON.stringify(Object.assign({}, good, { gym: 'nope' }))]) {
    const p = load({ localStorage: memory({ [K]: text }) });
    assert.deepEqual(plain(p.Dopa.ui.game.titleData()), { hasLast: false, sound: 'on' }, text);
    assert.deepEqual(p.errors, []);
  }
  const ok = load({ localStorage: memory({ [K]: JSON.stringify(good) }) });
  assert.deepEqual(plain(ok.Dopa.ui.game.titleData()), { hasLast: true, sound: 'on' });
  // localStorage が使えない（取り出すだけで例外）
  const broken = load({
    get localStorage() {
      throw new Error('SecurityError');
    },
  });
  assert.deepEqual(plain(broken.Dopa.ui.game.titleData()), { hasLast: false, sound: 'on' });
  assert.deepEqual(broken.errors, []);
  assert.deepEqual(errors, []);
});

test('T-309：src/ui/ で localStorage という名前が出るのは storage.js だけのまま（コメントを除く）', () => {
  const dir = path.join(ROOT, 'src', 'ui');
  const hits = [];
  for (const name of fs.readdirSync(dir)) {
    if (!name.endsWith('.js') || name === 'storage.js') continue;
    const src = fs.readFileSync(path.join(dir, name), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    if (/localStorage|sessionStorage/.test(src)) hits.push(name);
  }
  assert.deepEqual(hits, []);
});
