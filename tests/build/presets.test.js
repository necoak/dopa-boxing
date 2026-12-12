'use strict';
// 見本の仕組み（T-204。docs/backlog.md M2 の K4）。src/ui/presets.js の書き付けの表を node で読み、
// 本物のエンジンで全部の見本を作って、狙った局面と状態に届くことを確かめる。
// config（バランスの値）を動かして見本が届かなくなったら、ここで落ちる（docs/backlog.md M2 の申し送り：M5 でシードを探し直す）。
//
// 読み込むのは、エンジン（src/engine/order.json の順）と、DOM に触らない src/ui/game.js・src/ui/presets.js だけ。
// document のない vm の中で読めること自体が「DOM に触らない」ことの確かめになる。

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { engineFiles, ROOT } = require('../helpers/engine.js');

const UI_FILES = ['game.js', 'presets.js'].map((n) => path.join(ROOT, 'src', 'ui', n));

// エンジンと見本の仕組みを1つのコンテキストに読み込み、globalThis.Dopa を返す（呼ぶたびに新しく作る）
function load() {
  const sandbox = { console };
  sandbox.globalThis = sandbox;
  const context = vm.createContext(sandbox);
  for (const file of [...engineFiles(), ...UI_FILES]) {
    vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: path.relative(ROOT, file) });
  }
  return sandbox.Dopa;
}

const SEED = 1; // 書き付けにシードがない見本に渡す、呼び出し側のシード（画面では game.seedFor(true)）

// vm の中で作られた値を、こちら側の素の値にして比べる
const plain = (x) => JSON.parse(JSON.stringify(x));

test('見本の仕組みは document なしで読める（DOM に触らない）', () => {
  const Dopa = load();
  assert.equal(typeof Dopa.ui.presets.build, 'function');
  assert.equal(typeof Dopa.ui.presets.list, 'function');
  assert.ok(Dopa.ui.presets.list().length > 0, '書き付けが1つもない');
});

test('T-204 の見本がそろっている（create・create:filled・created・created:genius・created:perks）', () => {
  const Dopa = load();
  const keys = Dopa.ui.presets.list().map((x) => x.key);
  for (const want of ['create', 'create:filled', 'created', 'created:genius', 'created:perks']) {
    assert.ok(keys.includes(want), `${want} の書き付けがない`);
  }
  for (const k of keys) assert.match(k, /^[a-z]+(:[a-z][a-z-]*)?$/, `名前の形が違う: ${k}`);
});

test('全部の見本が、止める条件と狙った状態に届く（ふつうの名前と8文字の名前の両方）', () => {
  const Dopa = load();
  const P = Dopa.ui.presets;
  for (const { key, screen, preset, spec } of P.list()) {
    for (const longName of [false, true]) {
      let built;
      assert.doesNotThrow(() => {
        built = P.build(screen, preset, { seed: SEED, longName });
      }, `${key}（8文字の名前: ${longName}）が作れない`);
      const view = Dopa.engine.view(built.state);
      // 止める条件が局面のときは、その局面の画面がこの見本の画面（src/ui/game.js の対応）
      if (spec.until && spec.until.phase) {
        assert.equal(view.phase, spec.until.phase, `${key} の局面`);
        assert.equal(Dopa.ui.game.screenFor(view.phase), screen, `${key} の局面 ${view.phase} の画面が ${screen} ではない`);
      }
      if (longName && view.boxer) {
        assert.equal(Array.from(view.boxer.name).length, Dopa.config.create.nameMaxLength, `${key} の8文字の名前: ${view.boxer.name}`);
      }
    }
  }
});

test('同じ書き付けとシードなら、何度作っても同じ状態とイベントになる（K3）', () => {
  const P = load().ui.presets;
  const P2 = load().ui.presets;
  for (const { screen, preset, key } of P.list()) {
    const a = P.build(screen, preset, { seed: SEED });
    const b = P2.build(screen, preset, { seed: SEED });
    assert.deepEqual(plain(a), plain(b), `${key} が2回で違う`);
  }
});

test('8文字の名前にしても、名前のほかは同じ状態になる（乱数の進み方が変わらない）', () => {
  const Dopa = load();
  const P = Dopa.ui.presets;
  for (const { screen, preset, key, spec } of P.list()) {
    if (spec.longName) continue; // もともと8文字の見本
    const a = plain(P.build(screen, preset, { seed: SEED }).state);
    const b = plain(P.build(screen, preset, { seed: SEED, longName: true }).state);
    if (!a.boxer) {
      assert.deepEqual(a, b, `${key} が変わった`);
      continue;
    }
    // 名前は選手のほか、「戻る」のための控え（setupHistory）や記録にも写っている。名前の文字列を全部同じ印に置き換えて比べる
    // （8文字の名前はふつうの名前で始まるので、それぞれ自分の名前だけを置き換える）
    assert.notEqual(a.boxer.name, b.boxer.name, `${key} の名前が変わっていない`);
    const scrub = (state) => JSON.parse(JSON.stringify(state).split(JSON.stringify(state.boxer.name).slice(1, -1)).join('@name'));
    assert.deepEqual(scrub(a), scrub(b), `${key} が名前のほかでも変わった`);
  }
});

test('見本ごとの狙い：created は特殊能力なし、genius は天才型でレア1つ、perks は通常とマイナス', () => {
  const Dopa = load();
  const P = Dopa.ui.presets;
  const view = (screen, preset) => Dopa.engine.view(P.build(screen, preset, { seed: SEED }).state);
  const plainView = view('created', null);
  assert.equal(plainView.boxer.genius, false);
  assert.equal(plainView.perks.length, 0);
  assert.equal(plainView.boxer.growthType, null, '成長型は伏せる');
  const genius = view('created', 'genius');
  assert.equal(genius.boxer.genius, true);
  assert.deepEqual(plain(genius.perks.map((p) => p.kind)), ['rare']);
  const perks = view('created', 'perks');
  assert.equal(perks.boxer.genius, false);
  assert.deepEqual(plain(perks.perks.map((p) => p.kind)).sort(), ['minus', 'talent']);
  assert.equal(Array.from(perks.boxer.name).length, Dopa.config.create.nameMaxLength);
  // 3つの見本でスタイルがみな違う（見た目の幅を見る）
  assert.equal(new Set([plainView.boxer.style, genius.boxer.style, perks.boxer.style]).size, 3);
});

test('create:filled は8文字の名前と、既定（先頭）でないスタイルを入力に持つ', () => {
  const Dopa = load();
  const P = Dopa.ui.presets;
  const built = P.build('create', 'filled', { seed: SEED });
  const view = Dopa.engine.view(built.state);
  assert.equal(view.phase, 'create');
  assert.equal(Array.from(built.draft.name).length, Dopa.config.create.nameMaxLength);
  assert.notEqual(built.draft.style, view.choices[0].key);
  assert.ok(Dopa.engine.actions(built.state).some((a) => a.type === 'createBoxer' && a.style === built.draft.style), '選んだスタイルが出せる操作にない');
  // 入力の前（create）は入力を持たない
  assert.equal(P.build('create', null, { seed: SEED }).draft, null);
});

test('8文字の名前は suggestName の名前をつないだもので、上限の文字数ちょうど', () => {
  const Dopa = load();
  const state = Dopa.engine.create({ seed: SEED });
  const name = Dopa.ui.presets.longName(state);
  assert.equal(Array.from(name).length, Dopa.config.create.nameMaxLength);
  assert.ok(name.startsWith(Dopa.engine.suggestName(state, 0)));
});

test('T-205 の見本：weight は適性2つでカード4枚、single はミドル級だけでカード2枚、classchange はプロ転向、vacate は王座の返上', () => {
  const Dopa = load();
  const P = Dopa.ui.presets;
  const keys = P.list().map((x) => x.key);
  for (const want of ['weight', 'weight:single', 'classchange', 'classchange:vacate']) assert.ok(keys.includes(want), `${want} の書き付けがない`);
  const view = (screen, preset) => Dopa.engine.view(P.build(screen, preset, { seed: SEED }).state);
  const fits = (v) => v.choices.filter((c) => c.fit).map((c) => c.key);

  const w = view('weight', null);
  assert.equal(w.phase, 'weightClass');
  assert.equal(w.choices.length, 4, '選べる階級が4つ（最多）');
  assert.equal(fits(w).length, 2);
  assert.deepEqual(plain(fits(w)), plain(w.boxer.fitClasses));
  // created（既定）と同じ選手（created の「次へ」の先）
  assert.equal(w.boxer.name, view('created', null).boxer.name);

  const single = view('weight', 'single');
  assert.equal(single.phase, 'weightClass');
  assert.deepEqual(plain(single.boxer.fitClasses), ['middle']);
  assert.equal(single.choices.length, 2, '選べる階級が2つ（最少）');
  assert.deepEqual(plain(fits(single)), ['middle']);

  const cc = view('classchange', null);
  assert.equal(cc.phase, 'classChange');
  assert.equal(cc.current.at, 'proDebut');
  assert.equal(cc.career.classChanges, 0);
  assert.equal(cc.choices.length, 4);
  assert.ok(cc.choices.some((c) => c.key === cc.boxer.weightClass), 'いまの階級がカードにある');
  assert.equal(cc.career.title, null);

  const vac = view('classchange', 'vacate');
  assert.equal(vac.phase, 'classChange');
  assert.equal(vac.current.at, 'titleVacate');
  assert.ok(vac.career.title, '王座を持っている');
  assert.ok(vac.career.titleLabel);
  assert.equal(vac.career.classChanges, 1, '残りの回数が classchange と違う（1回変えたあと）');
  assert.ok(vac.career.classChanges < Dopa.config.classShift.maxChanges, 'まだ変えられる');
  assert.equal(vac.choices.length, 4);
  assert.notEqual(vac.boxer.weightClass, cc.boxer.weightClass, 'いまの階級が classchange と違う');
  // 変えない（cancel）と、いまと違う階級は、どちらも通る
  const built = P.build('classchange', 'vacate', { seed: SEED });
  const acts = Dopa.engine.actions(built.state);
  assert.ok(acts.some((a) => a.type === 'cancel'));
  const other = acts.find((a) => a.type === 'chooseWeightClass' && a.weightClass !== vac.boxer.weightClass);
  const res = Dopa.engine.apply(built.state, other);
  assert.ok(!res.events.some((e) => e.type === 'rejected'));
  assert.ok(res.events.some((e) => e.type === 'titleVacated'), '王座の返上を伴う');
});

// 仕組みそのものの対照：届かない見本・通らない操作・書き方の誤りは、必ず例外になる（検査が空振りしない）
test('見本の仕組みの検出力：届かない・通らない・書き方の誤りを例外にする', () => {
  const Dopa = load();
  const P = Dopa.ui.presets;
  P.define('zz', 'phase', { seed: 1, mode: 'normal', steps: [], until: { phase: 'created' } });
  P.define('zz', 'expect', { seed: 1, mode: 'normal', steps: [], until: { phase: 'create' }, expect: () => '違う' });
  P.define('zz', 'rejected', { seed: 1, mode: 'normal', steps: [{ type: 'next' }], until: { phase: 'create' } });
  P.define('zz', 'repeat', { seed: 1, mode: 'normal', steps: [{ repeat: { type: 'back' }, until: () => false, max: 1 }], until: { phase: 'mode' } });
  P.define('zz', 'noseed', { mode: 'normal', steps: [], until: { phase: 'create' } });
  assert.throws(() => P.build('zz', 'phase', {}), /止める条件に届きません/);
  assert.throws(() => P.build('zz', 'expect', {}), /狙った状態になりません/);
  assert.throws(() => P.build('zz', 'rejected', {}), /通りません/);
  assert.throws(() => P.build('zz', 'repeat', {}), /届きません|通りません/);
  assert.throws(() => P.build('zz', 'noseed', {}), /シードが決まっていません/);
  assert.equal(Dopa.engine.view(P.build('zz', 'noseed', { seed: 5 }).state).phase, 'create');
  assert.throws(() => P.define('zz', 'phase', { steps: [], until: { phase: 'mode' } }), /2回/);
  assert.throws(() => P.define('zz', 'nosteps', { until: { phase: 'mode' } }), /steps/);
  assert.throws(() => P.define('zz', 'nountil', { steps: [] }), /until/);
  assert.throws(() => P.build('zz', 'unknown', {}), /書き付けがありません/);
  // 繰り返しは、止める条件に届いたら止まる
  P.define('zz', 'loop', { seed: 1, steps: [{ repeat: { type: 'chooseMode', mode: 'normal' }, until: (v) => v.phase === 'create', max: 3 }], until: { phase: 'create' } });
  assert.equal(P.build('zz', 'loop', {}).steps, 1);
});
