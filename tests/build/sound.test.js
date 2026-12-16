'use strict';
// 音と振動（T-403。docs/api.md 8節「音と振動の設定」・9節「効果音と振動」。PO の決定 D-100 (2)(3)）。
// src/ui/storage.js・sound.js・game.js を node で読み、localStorage・AudioContext・navigator に似せたもので確かめる：
// - Dopa.ui.storage.readSound・writeSound の往復（保存の中身は文字の 'on'・'off'）、形の違う値、使えないとき、noSave（'seed'）
// - ページの入れ物の読み書きする先（D-089）：何も付けない起動は本物、?screen= などはページのメモリ、?seed= は読まず書かない
// - Dopa.ui.sound：「なし」のときと最初のタップの前は AudioContext を作らず、navigator.vibrate を呼ばない（'off'・'locked'）。
//   鳴らせるようになったら AudioContext を1つだけ作る（'played'）。Web Audio・vibrate がない・作るのに失敗は 'unsupported'。
//   知らない名前は例外、ほかは例外も console.error も出さない。trace() の記録
// - game.titleData() の sound
// - 画面のファイルが鳴らす名前が、どれも Dopa.ui.sound.NAMES にある

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { engineFiles, ROOT } = require('../helpers/engine.js');

const UI_FILES = ['storage.js', 'sound.js', 'game.js'].map((n) => path.join(ROOT, 'src', 'ui', n));

// localStorage に似せたもの。fail に 'get'・'set' を入れると、その読み書きで例外を投げる
function memory(init, fail) {
  const map = new Map(Object.entries(init || {}));
  const f = fail || {};
  const writes = [];
  const boom = (what) => {
    if (f[what]) {
      const e = new Error('QuotaExceededError');
      e.name = 'QuotaExceededError';
      throw e;
    }
  };
  return {
    map,
    writes,
    getItem(key) {
      boom('get');
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      boom('set');
      writes.push([key, String(value)]);
      map.set(key, String(value));
    },
    removeItem(key) {
      map.delete(key);
    },
  };
}

// AudioContext に似せたもの。作った数を made に数える。opts.throws なら作るときに例外、opts.suspended なら止まった状態で作る
function fakeAudio(opts) {
  const o = opts || {};
  const made = [];
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} });
  const node = (extra) => Object.assign({ connect() {}, start() {}, stop() {} }, extra);
  function AudioContext() {
    if (o.throws) throw new Error('NotAllowedError');
    const ctx = {
      state: o.suspended ? 'suspended' : 'running',
      currentTime: 0,
      sampleRate: 8000,
      destination: {},
      resumed: 0,
      started: 0,
      resume() {
        ctx.resumed++;
        return o.rejectResume ? Promise.reject(new Error('NotAllowedError')) : Promise.resolve();
      },
      suspend() {
        return Promise.resolve();
      },
      createGain: () => node({ gain: param() }),
      createOscillator: () => node({ type: '', frequency: param(), start: () => ctx.started++ }),
      createBufferSource: () => node({ buffer: null, start: () => ctx.started++ }),
      createBiquadFilter: () => node({ type: '', frequency: param() }),
      createBuffer: (ch, length) => ({ getChannelData: () => new Float32Array(length) }),
    };
    made.push(ctx);
    return ctx;
  }
  return { AudioContext, made };
}

// navigator に似せたもの。active：userActivation.hasBeenActive（undefined なら userActivation がない）。vibrate：false ならない
function fakeNavigator(opts) {
  const o = opts || {};
  const calls = [];
  const nav = {};
  if (o.active !== undefined) nav.userActivation = { isActive: o.active, hasBeenActive: o.active };
  if (o.vibrate !== false) nav.vibrate = (pattern) => (calls.push(pattern), true);
  return { nav, calls };
}

// エンジンと storage・sound・game を1つのコンテキストに読み込む。
// extra：{ localStorage, navigator, AudioContext }（ないものは置かない）。params：URL の引数（既定は何もなし）。
// console.error が呼ばれたら errors に溜める。addEventListener の受け手を listeners に溜める（最初のタップを試すため）
function load(extra, params) {
  const errors = [];
  const listeners = {};
  const quiet = Object.assign(Object.create(console), { error: (...a) => errors.push(a.join(' ')) });
  const attrs = () => ({ removeAttribute() {}, setAttribute() {} });
  const sandbox = {
    console: quiet,
    document: { getElementById: () => attrs(), documentElement: attrs() },
    addEventListener: (type, fn) => (listeners[type] = listeners[type] || []).push(fn),
  };
  sandbox.globalThis = sandbox;
  if (extra) Object.defineProperties(sandbox, Object.getOwnPropertyDescriptors(extra));
  const context = vm.createContext(sandbox);
  for (const file of [...engineFiles(), ...UI_FILES]) {
    vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: path.relative(ROOT, file) });
  }
  const Dopa = sandbox.Dopa;
  Dopa.ui.params = Object.assign({ screen: null, preset: null, seed: null, name: null, selftest: false }, params || {});
  const fire = (type) => (listeners[type] || []).forEach((fn) => fn({ type }));
  return { Dopa, errors, fire };
}

const plain = (x) => JSON.parse(JSON.stringify(x));
const soundKey = (Dopa) => Dopa.config.storage.soundKey;

test('T-403：sound.js は order.json で storage.js のあと・game.js の前', () => {
  const order = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'ui', 'order.json'), 'utf8'));
  const at = (n) => order.indexOf(n);
  assert.ok(at('sound.js') > at('storage.js') && at('storage.js') >= 0, 'sound.js が storage.js より前');
  assert.ok(at('sound.js') < at('game.js'), 'sound.js が game.js より後ろ');
});

test('T-403：readSound・writeSound の往復（中身は文字の on・off）と、形の違う値', () => {
  const { Dopa, errors } = load();
  const K = soundKey(Dopa);
  const mem = memory();
  const s = Dopa.ui.storage.create(mem);
  assert.equal(s.readSound(), null, '何もなければ null');
  assert.equal(s.writeSound('off'), 'saved');
  assert.equal(mem.map.get(K), 'off', 'JSON にしない文字の off');
  assert.equal(s.readSound(), 'off');
  assert.equal(s.writeSound('on'), 'saved');
  assert.equal(s.readSound(), 'on');
  assert.equal(Dopa.ui.storage.create(mem).readSound(), 'on', '読み直しても同じ');
  // 形の違う値は書かない
  const before = mem.writes.length;
  for (const v of ['ON', 'yes', '', '"on"', true, false, 1, null, undefined, {}]) assert.equal(s.writeSound(v), 'failed', String(v));
  assert.equal(mem.writes.length, before, '形の違う値で書いた');
  // 保存が形の違う値なら null
  for (const text of ['ON', '"on"', '1', 'true', '', ' on']) assert.equal(Dopa.ui.storage.create(memory({ [K]: text })).readSound(), null, JSON.stringify(text));
  assert.deepEqual(errors, []);
});

test('T-403：使えない localStorage（null・読みで例外・書きで例外）→ readSound は null、writeSound は failed。noSave は seed', () => {
  const { Dopa, errors } = load();
  const K = soundKey(Dopa);
  for (const backend of [null, {}, memory({ [K]: 'off' }, { get: true })]) {
    const s = Dopa.ui.storage.create(backend);
    assert.equal(s.readSound(), null);
  }
  for (const backend of [null, {}, memory({}, { set: true })]) assert.equal(Dopa.ui.storage.create(backend).writeSound('off'), 'failed');
  const mem = memory({ [K]: 'off' });
  const seed = Dopa.ui.storage.create(mem, { noSave: true });
  assert.equal(seed.writeSound('on'), 'seed');
  assert.deepEqual(mem.writes, [], 'noSave で書いた');
  assert.equal(Dopa.ui.storage.create(mem, { noSave: () => true }).writeSound('on'), 'seed');
  assert.deepEqual(errors, []);
});

test('T-403：ページの入れ物の読み書きする先（D-089）：何も付けない起動は本物、?screen= はメモリ、?seed= は読まず書かない', () => {
  // 何も付けない起動：本物を読み書きする
  const real = memory();
  const a = load({ localStorage: real });
  const K = soundKey(a.Dopa);
  assert.equal(a.Dopa.ui.storage.kind(), 'local');
  assert.equal(a.Dopa.ui.storage.writeSound('off'), 'saved');
  assert.equal(real.map.get(K), 'off');
  assert.equal(a.Dopa.ui.storage.readSound(), 'off');
  // ?screen= など：本物に触らない（本物に off があっても読まない）
  for (const params of [{ screen: 'title' }, { preset: 'sound-off' }, { selftest: true }, { seed: 'abc' }]) {
    const r = memory({ [K]: 'off' });
    const p = load({ localStorage: r }, params);
    assert.equal(p.Dopa.ui.storage.kind(), 'memory', JSON.stringify(params));
    assert.equal(p.Dopa.ui.storage.readSound(), null, '本物を読んだ');
    assert.equal(p.Dopa.ui.storage.writeSound('on'), 'saved');
    assert.equal(p.Dopa.ui.storage.readSound(), 'on', 'ページのメモリで往復する');
    assert.deepEqual(r.writes, [], '本物に書いた');
    assert.deepEqual(p.errors, []);
  }
  // ?seed=：読まず（null）書かない（seed）
  const r = memory({ [K]: 'off' });
  const p = load({ localStorage: r }, { seed: '7' });
  assert.equal(p.Dopa.ui.storage.kind(), 'seed');
  assert.equal(p.Dopa.ui.storage.readSound(), null);
  assert.equal(p.Dopa.ui.storage.writeSound('on'), 'seed');
  assert.equal(p.Dopa.ui.storage.readSound(), null);
  assert.deepEqual(r.writes, []);
  assert.deepEqual(a.errors, []);
  assert.deepEqual(p.errors, []);
});

test('T-403：Dopa.ui.sound の口と名前（画面が鳴らす名前はどれも NAMES にある）', () => {
  const { Dopa } = load();
  const s = Dopa.ui.sound;
  for (const name of ['enabled', 'setEnabled', 'play', 'vibrate', 'trace']) assert.equal(typeof s[name], 'function', name);
  assert.ok(Array.isArray(s.NAMES) && s.NAMES.length > 0);
  // 画面のファイルが渡す名前（文字列で書いたもの）
  // T-408 で抽選の結果・序列の発表・継承の瞬間の音（drawItem・drawDone・genius・announce・inherit）を足した（抽選の1項目は
  // はじめ draw で、試合の引き分けと重なっていた。D-121 で drawItem に改めた）
  // T-409 でドクターストップ・勇退の花道・プロテストの合否・昇格の音（doctorStop・honor・reveal・revealFail・rise）を足した
  const used = new Set(['spin', 'reel', 'reelBig', 'reelHuge', 'reelSuper', 'zone', 'round', 'downOpp', 'downOwn', 'win', 'lose', 'draw', 'ko', 'belt', 'defended', 'toggle', 'drawItem', 'drawDone', 'genius', 'announce', 'inherit', 'doctorStop', 'honor', 'reveal', 'revealFail', 'rise']);
  for (const file of ['screen-practice.js', 'screen-fight.js', 'screen-title.js', 'screen-created.js', 'screen-gymrank.js', 'screen-milestone.js', 'screen-injury.js', 'screen-honor.js', 'screen-protest.js', 'screen-promote.js']) {
    const src = fs.readFileSync(path.join(ROOT, 'src', 'ui', file), 'utf8');
    for (const m of src.matchAll(/(?:sound|play)\('([A-Za-z]+)'\)/g)) used.add(m[1]);
  }
  for (const name of used) assert.ok(s.NAMES.includes(name), `NAMES に ${name} がない`);
  // 知らない名前は例外
  assert.throws(() => s.play('nope'), /知らない効果音/);
  assert.throws(() => s.vibrate('nope'), /知らない振動/);
  assert.throws(() => s.vibrate('spin'), /知らない振動/);
});

test('T-403：設定が「なし」なら AudioContext を作らず、navigator.vibrate を呼ばない（タップのあとでも）', () => {
  const audio = fakeAudio();
  const n = fakeNavigator({ active: true });
  const real = memory();
  const { Dopa, errors, fire } = load({ localStorage: real, AudioContext: audio.AudioContext, navigator: n.nav });
  real.map.set(soundKey(Dopa), 'off');
  const s = Dopa.ui.sound;
  assert.equal(s.enabled(), false, '保存の off を読む');
  fire('pointerdown');
  for (const name of s.NAMES) assert.equal(s.play(name), 'off');
  assert.equal(s.vibrate('ko'), 'off');
  assert.equal(s.vibrate('title'), 'off');
  assert.equal(audio.made.length, 0, 'AudioContext を作った');
  assert.deepEqual(n.calls, [], 'navigator.vibrate を呼んだ');
  assert.ok(s.trace().length > 0 && s.trace().every((r) => r.result === 'off'));
  assert.deepEqual(plain(Dopa.ui.game.titleData()), { hasLast: false, sound: 'off' });
  assert.deepEqual(errors, []);
});

test('T-403：最初のタップの前は locked（userActivation.hasBeenActive が偽）。AudioContext を作らない', () => {
  const audio = fakeAudio();
  const n = fakeNavigator({ active: false });
  const { Dopa, errors, fire } = load({ localStorage: memory(), AudioContext: audio.AudioContext, navigator: n.nav });
  const s = Dopa.ui.sound;
  assert.equal(s.enabled(), true, '既定は config.sound.initial（あり）');
  assert.equal(s.play('spin'), 'locked');
  assert.equal(s.vibrate('ko'), 'locked');
  // userActivation があれば、ページの pointerdown では決めない（ブラウザの答えに従う）
  fire('pointerdown');
  assert.equal(s.play('spin'), 'locked');
  assert.equal(audio.made.length, 0);
  assert.deepEqual(n.calls, []);
  // ブラウザが「操作あり」になったら鳴らす
  n.nav.userActivation.hasBeenActive = true;
  assert.equal(s.play('spin'), 'played');
  assert.equal(audio.made.length, 1);
  assert.deepEqual(errors, []);
});

test('T-403：userActivation のない端末は、ページで最初の pointerdown・keydown の前が locked', () => {
  for (const type of ['pointerdown', 'keydown']) {
    const audio = fakeAudio();
    const n = fakeNavigator({});
    const { Dopa, errors, fire } = load({ localStorage: memory(), AudioContext: audio.AudioContext, navigator: n.nav });
    const s = Dopa.ui.sound;
    assert.equal(s.play('reel'), 'locked');
    assert.equal(s.vibrate('title'), 'locked');
    assert.equal(audio.made.length, 0);
    fire(type);
    assert.equal(s.play('reel'), 'played', type);
    assert.equal(s.vibrate('title'), 'played');
    assert.deepEqual(errors, []);
  }
});

test('T-403：鳴らせるときは AudioContext を1つだけ作り、止まっていれば起こす。振動の型を navigator.vibrate に渡す', () => {
  const audio = fakeAudio({ suspended: true, rejectResume: true });
  const n = fakeNavigator({ active: true });
  const { Dopa, errors } = load({ localStorage: memory(), AudioContext: audio.AudioContext, navigator: n.nav });
  const s = Dopa.ui.sound;
  for (const name of s.NAMES) assert.equal(s.play(name), 'played', name);
  assert.equal(audio.made.length, 1, 'AudioContext は1つだけ');
  assert.ok(audio.made[0].resumed > 0, '止まった AudioContext を起こしていない');
  assert.ok(audio.made[0].started >= s.NAMES.length, '音を鳴らしていない');
  assert.equal(s.vibrate('ko'), 'played');
  assert.equal(s.vibrate('title'), 'played');
  assert.equal(n.calls.length, 2);
  for (const pattern of n.calls) assert.ok(Array.isArray(pattern) && pattern.length > 0 && pattern.every((x) => typeof x === 'number' && x > 0));
  // trace：時刻を入れない、写しを返す
  const t = s.trace();
  assert.deepEqual(Object.keys(t[0]).sort(), ['name', 'result', 'type']);
  assert.deepEqual(plain(t.slice(-2)), [
    { type: 'vibrate', name: 'ko', result: 'played' },
    { type: 'vibrate', name: 'title', result: 'played' },
  ]);
  t.length = 0;
  assert.ok(s.trace().length > 0, 'trace の写しを変えたら元が変わった');
  assert.deepEqual(errors, []);
});

test('T-403：Web Audio がない・作るのに失敗・vibrate がない → unsupported（例外を出さない）', () => {
  const none = load({ localStorage: memory(), navigator: fakeNavigator({ active: true, vibrate: false }).nav });
  assert.equal(none.Dopa.ui.sound.play('ko'), 'unsupported');
  assert.equal(none.Dopa.ui.sound.vibrate('ko'), 'unsupported');
  const broken = fakeAudio({ throws: true });
  const b = load({ localStorage: memory(), AudioContext: broken.AudioContext, navigator: fakeNavigator({ active: true }).nav });
  assert.equal(b.Dopa.ui.sound.play('belt'), 'unsupported');
  assert.equal(b.Dopa.ui.sound.play('belt'), 'unsupported');
  // navigator がない
  const bare = load({ localStorage: memory() });
  assert.equal(bare.Dopa.ui.sound.vibrate('title'), 'locked', 'タップの前');
  bare.fire('pointerdown');
  assert.equal(bare.Dopa.ui.sound.vibrate('title'), 'unsupported');
  assert.equal(bare.Dopa.ui.sound.play('spin'), 'unsupported');
  for (const p of [none, b, bare]) assert.deepEqual(p.errors, []);
});

test('T-403：setEnabled は設定を変えて writeSound に書く（書けなくてもページの中では変わる）。?seed= は seed', () => {
  const real = memory();
  const a = load({ localStorage: real, AudioContext: fakeAudio().AudioContext, navigator: fakeNavigator({ active: true }).nav });
  const K = soundKey(a.Dopa);
  const s = a.Dopa.ui.sound;
  assert.equal(s.setEnabled(false), 'saved');
  assert.equal(real.map.get(K), 'off');
  assert.equal(s.enabled(), false);
  assert.equal(s.play('spin'), 'off');
  assert.equal(s.setEnabled(true), 'saved');
  assert.equal(real.map.get(K), 'on');
  assert.equal(s.play('spin'), 'played');
  // 書けない（容量の超過）
  const full = load({ localStorage: memory({}, { set: true }) });
  assert.equal(full.Dopa.ui.sound.setEnabled(false), 'failed');
  assert.equal(full.Dopa.ui.sound.enabled(), false, 'ページの中では変わる');
  // localStorage を取り出すだけで例外
  const locked = load({
    get localStorage() {
      throw new Error('SecurityError');
    },
  });
  assert.equal(locked.Dopa.ui.sound.enabled(), true, '使えなければ既定');
  assert.equal(locked.Dopa.ui.sound.setEnabled(false), 'failed');
  assert.equal(locked.Dopa.ui.sound.enabled(), false);
  // ?seed=：本物を読まず書かない。ページの中では切り替わる
  const r = memory({ [K]: 'off' });
  const seed = load({ localStorage: r }, { seed: '7' });
  assert.equal(seed.Dopa.ui.sound.enabled(), true, '本物の off を読んだ');
  assert.equal(seed.Dopa.ui.sound.setEnabled(false), 'seed');
  assert.equal(seed.Dopa.ui.sound.enabled(), false);
  assert.deepEqual(r.writes, []);
  for (const p of [a, full, locked, seed]) assert.deepEqual(p.errors, []);
});

test('T-403：titleData の sound は Dopa.ui.sound.enabled()（保存がなければ config.sound.initial）', () => {
  const a = load({ localStorage: memory() });
  assert.equal(a.Dopa.config.sound.initial, 'on');
  assert.deepEqual(plain(a.Dopa.ui.game.titleData()), { hasLast: false, sound: a.Dopa.config.sound.initial });
  a.Dopa.ui.sound.setEnabled(false);
  assert.deepEqual(plain(a.Dopa.ui.game.titleData()), { hasLast: false, sound: 'off' });
  a.Dopa.ui.sound.setEnabled(true);
  assert.deepEqual(plain(a.Dopa.ui.game.titleData()), { hasLast: false, sound: 'on' });
  assert.deepEqual(a.errors, []);
});

// オブジェクトの書き方（{ ... }）の中の、いちばん外の段のキーを、書いた順にすべて返す（重なりもそのまま）。
// 同じキーを2回書くと、実行したときには後ろが勝って1つに見えるので、ソースを読んで数える（D-121）。
// 注釈（// と /* */）と文字列の中身は飛ばし、内側の [] {} () の中は見ない
function literalKeys(src, head) {
  const start = src.indexOf(head);
  assert.ok(start >= 0, `${head} が見つからない`);
  let i = src.indexOf('{', start + head.length - 1);
  assert.ok(i >= 0, `${head} の { が見つからない`);
  let depth = 0;
  let flat = '';
  for (; i < src.length; i++) {
    const c = src[i];
    const n = src[i + 1];
    if (c === '/' && n === '/') {
      i = src.indexOf('\n', i);
      if (i < 0) break;
      continue;
    }
    if (c === '/' && n === '*') {
      i = src.indexOf('*/', i + 2) + 1;
      continue;
    }
    if (c === "'" || c === '"' || c === '`') {
      let j = i + 1;
      while (j < src.length && src[j] !== c) j += src[j] === '\\' ? 2 : 1;
      if (depth === 1) flat += src.slice(i, j + 1);
      i = j;
      continue;
    }
    if (c === '{' || c === '[' || c === '(') {
      depth++;
      if (depth === 1) continue;
    } else if (c === '}' || c === ']' || c === ')') {
      depth--;
      if (depth === 0) break;
    }
    if (depth === 1) flat += c;
  }
  assert.equal(depth, 0, `${head} の } が見つからない`);
  const keys = [];
  for (const part of flat.split(',')) {
    const m = part.match(/^\s*(?:([A-Za-z_$][\w$]*)|'([^']*)'|"([^"]*)")\s*:/);
    if (m) keys.push(m[1] || m[2] || m[3]);
  }
  return keys;
}

test('D-121：音の表（SOUNDS）と振動の表（VIBRATIONS）のキーに重なりがない（ソースを読んで数える）', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src', 'ui', 'sound.js'), 'utf8');
  const { Dopa } = load();
  for (const head of ['const SOUNDS = {', 'const VIBRATIONS = {']) {
    const keys = literalKeys(src, head);
    assert.ok(keys.length > 0, `${head} のキーが読めない`);
    const seen = new Set();
    const dup = keys.filter((k) => (seen.has(k) ? true : (seen.add(k), false)));
    assert.deepEqual(dup, [], `${head} でキーが重なっている：${dup.join('・')}`);
    if (head === 'const SOUNDS = {') assert.deepEqual(keys, plain(Dopa.ui.sound.NAMES), 'ソースで数えたキーと NAMES が合わない');
  }
});

test('D-121：試合の引き分けは draw、抽選の結果の項目は drawItem（名前を分ける）', () => {
  const { Dopa } = load();
  const names = Dopa.ui.sound.NAMES;
  assert.ok(names.includes('draw'), 'draw（試合の引き分け）がない');
  assert.ok(names.includes('drawItem'), 'drawItem（抽選の1項目）がない');
  const created = fs.readFileSync(path.join(ROOT, 'src', 'ui', 'screen-created.js'), 'utf8');
  assert.ok(/play\('drawItem'\)/.test(created), 'screen-created.js が drawItem を鳴らしていない');
  assert.ok(!/play\('draw'\)/.test(created), "screen-created.js が試合の引き分けの音 'draw' を鳴らしている");
  // 試合の引き分けは、決着の箱の data-tone から鳴らす（T-403。screen-fight.js の TONE_SOUNDS）
  const fight = fs.readFileSync(path.join(ROOT, 'src', 'ui', 'screen-fight.js'), 'utf8');
  assert.ok(/TONE_SOUNDS = \[[^\]]*'draw'/.test(fight), "screen-fight.js の TONE_SOUNDS に 'draw' がない");
});
