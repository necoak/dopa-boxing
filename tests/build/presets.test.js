'use strict';
// 見本の仕組み（src/ui/presets.js。T-204、docs/backlog.md の K4）の回帰テスト。持ち主：dev-ui。
//
// エンジン（src/engine/order.json の順）と画面のファイル（src/ui/order.json の順）を、DOM なしで1つの vm に読み込み、
// 画面に登録された全部の見本（listPresets）と、エンジンの局面の画面の既定の状態（?screen=画面 だけ。registerScreen の base）を
// 本物のエンジンで作って、狙った局面と状態に届くことを確かめる。config を動かして届かなくなったら、ここで落ちる。
//
// 見本を足したタスクは、下の WANT に「狙った状態」を1行足す（見本の expect とは別に、ここでも確かめる。
// 見本の expect を緩めても、ここで気づけるように）。WANT にない見本は、届くこと（局面と expect）だけを見る。

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { engineFiles, ROOT } = require('../helpers/engine.js');

const UI_DIR = path.join(ROOT, 'src', 'ui');

// エンジンと画面のファイルを読み込んだ Dopa を返す（呼ぶたびに新しいコンテキスト）。
// 画面のファイルは読み込みのときに DOM に触らない（描くのは DOMContentLoaded のあと）ので、document なしで読める
function load() {
  const sandbox = { console, URLSearchParams };
  sandbox.globalThis = sandbox;
  const context = vm.createContext(sandbox);
  for (const file of engineFiles()) vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: path.relative(ROOT, file) });
  const order = JSON.parse(fs.readFileSync(path.join(UI_DIR, 'order.json'), 'utf8'));
  for (const name of order) vm.runInContext(fs.readFileSync(path.join(UI_DIR, name), 'utf8'), context, { filename: `src/ui/${name}` });
  return sandbox.Dopa;
}

const Dopa = load();
const ui = Dopa.ui;
const config = Dopa.config;

// 作る対象：エンジンの局面の画面の既定の状態（preset: null）と、全部の見本
function targets() {
  const out = [];
  for (const screen of ui.listScreens()) if (ui.game.isEngineScreen(screen)) out.push({ screen, preset: null });
  for (const p of ui.listPresets()) if (ui.game.isEngineScreen(p.screen)) out.push(p);
  return out;
}

const key = (t) => (t.preset ? `${t.screen}:${t.preset}` : t.screen);
const kinds = (view) => view.perks.map((p) => p.kind).join(',');

// 見本ごとの「狙った状態」（docs/backlog.md M2 の、各タスクの見本の表）。build の結果 r を受け取り、合っていれば true
const WANT = {
  mode: (r) => r.view.phase === 'mode',
  create: (r) => r.view.phase === 'create' && r.draft === null,
  'create:filled': (r) =>
    r.view.phase === 'create' &&
    Array.from(r.draft.name).length === config.create.nameMaxLength &&
    r.draft.style !== null &&
    r.draft.style !== r.view.choices[0].key,
  created: (r) => r.view.phase === 'created' && !r.view.boxer.genius && r.view.perks.length === 0 && r.view.boxer.growthType === null,
  'created:genius': (r) => r.view.boxer.genius === true && kinds(r.view) === 'rare' && r.view.boxer.growthType === null,
  'created:perks': (r) =>
    !r.view.boxer.genius &&
    kinds(r.view) === 'talent,minus' &&
    Array.from(r.view.boxer.name).length === config.create.nameMaxLength &&
    r.view.boxer.growthType === null,
  // T-205
  weight: (r) =>
    r.view.phase === 'weightClass' &&
    r.view.choices.length === 4 &&
    r.view.choices.filter((c) => c.fit).length === 2 &&
    r.view.choices.filter((c) => !c.fit).every((c) => c.diff !== 0 && c.penalty),
  'weight:single': (r) =>
    r.view.phase === 'weightClass' &&
    r.view.choices.length === 2 &&
    r.view.choices.filter((c) => c.fit).map((c) => c.key).join(',') === 'middle',
  classchange: (r) =>
    r.view.phase === 'classChange' &&
    r.view.current.at === 'proDebut' &&
    r.view.career.classChanges === 0 &&
    r.view.choices.some((c) => c.key === r.view.boxer.weightClass),
  'classchange:vacate': (r) =>
    r.view.phase === 'classChange' &&
    r.view.current.at === 'titleVacate' &&
    !!r.view.career.title &&
    r.view.career.classChanges < config.classShift.maxChanges,
  // T-206（保存した選手は src/ui/samples.js。名前・王座の混ざり方は tests/build/samples.test.js）
  seniors: (r) =>
    r.view.phase === 'seniors' &&
    r.view.choices.length === 0 &&
    r.saved.length === 0 &&
    r.draft === null &&
    Dopa.engine.seniorBonus(r.state, []) === 0,
  'seniors:three': (r) =>
    r.view.phase === 'seniors' &&
    r.view.choices.length === 5 &&
    r.saved.length === 5 &&
    r.draft.seniors.length === config.seniors.max &&
    new Set(r.draft.seniors).size === config.seniors.max &&
    r.view.choices.some((c) => r.draft.seniors.includes(c.id) && config.career.titles.some((t) => t.key === c.bestTitle)) &&
    r.view.choices.some((c) => !config.career.titles.some((t) => t.key === c.bestTitle)) &&
    Dopa.engine.seniorBonus(r.state, r.draft.seniors) > 0 &&
    // 選んだ3人の上に、もう1人は選べない（上限に達した見本）
    r.view.choices.filter((c) => !r.draft.seniors.includes(c.id)).every((c) => Dopa.engine.seniorBonus(r.state, r.draft.seniors.concat([c.id])) === null),
  'seniors:full': (r) =>
    r.view.phase === 'seniors' &&
    r.view.choices.length === config.storage.maxBoxers &&
    r.draft === null &&
    r.view.choices.some((c) => Array.from(c.name).length === config.create.nameMaxLength) &&
    r.view.choices.some((c) => config.career.titles.some((t) => t.key === c.bestTitle)) &&
    r.view.choices.some((c) => !config.career.titles.some((t) => t.key === c.bestTitle)),
  // T-207（ジム選択と序列の発表）
  gym: (r) =>
    r.view.phase === 'gym' &&
    r.view.choices.length === config.gymSelect.candidates &&
    r.draft === null &&
    gymChoice(r, 'town') && !gymChoice(r, 'town').needsConfirm &&
    gymChoice(r, 'rich') && gymChoice(r, 'rich').needsConfirm,
  'gym:special': (r) =>
    r.view.phase === 'gym' &&
    r.draft === null &&
    !!gymChoice(r, 'spirit') && gymChoice(r, 'spirit').stars.training === null && typeof gymChoice(r, 'spirit').trainingRate === 'number' &&
    !!gymChoice(r, 'nomad') && gymChoice(r, 'nomad').stars.training === null,
  'gym:confirm': (r) =>
    r.view.phase === 'gym' &&
    r.draft !== null && r.draft.gym === 'rich' &&
    !!gymChoice(r, 'rich') && gymChoice(r, 'rich').needsConfirm === true,
  'gym:town-confirm': (r) =>
    r.view.phase === 'gym' &&
    r.draft === null &&
    !!gymChoice(r, 'town') && gymChoice(r, 'town').needsConfirm === true &&
    r.view.choices.some((c) => !c.needsConfirm),
  gymrank: (r) => r.view.phase === 'rankAnnounce' && r.view.current.rank === 'ace' && r.view.gym.rank === 'ace',
  'gymrank:second': (r) => r.view.phase === 'rankAnnounce' && r.view.current.rank === 'second' && r.view.gym.rank === 'second',
  'gymrank:buried': (r) => r.view.phase === 'rankAnnounce' && r.view.current.rank === 'buried' && r.view.gym.rank === 'buried',
};

function gymChoice(r, key) {
  return r.view.choices.find((c) => c.key === key) || null;
}

function build(t, name) {
  const b = ui.presets.build(t.screen, t.preset, { name });
  return Object.assign({}, b, { view: Dopa.engine.view(b.state) });
}

test('見本：T-204 の画面と見本が登録されている（名前は docs/backlog.md の見本の表）', () => {
  const names = targets().map(key);
  for (const n of ['mode', 'create', 'create:filled', 'created', 'created:genius', 'created:perks']) assert.ok(names.includes(n), `${n} がない`);
});

test('見本：T-205 の画面と見本が登録されている（名前は docs/backlog.md の見本の表）', () => {
  const names = targets().map(key);
  for (const n of ['weight', 'weight:single', 'classchange', 'classchange:vacate']) assert.ok(names.includes(n), `${n} がない`);
});

test('見本：T-206 の画面と見本が登録されている（名前は docs/backlog.md の見本の表）', () => {
  const names = targets().map(key);
  for (const n of ['seniors', 'seniors:three', 'seniors:full']) assert.ok(names.includes(n), `${n} がない`);
});

test('見本：T-207 の画面と見本が登録されている（名前は docs/backlog.md の見本の表）', () => {
  const names = targets().map(key);
  for (const n of ['gym', 'gym:special', 'gym:confirm', 'gym:town-confirm', 'gymrank', 'gymrank:second', 'gymrank:buried']) assert.ok(names.includes(n), `${n} がない`);
});

test('見本：gym:confirm は gym の既定と同じ候補で、1回押した入力（draft.gym）だけが違う', () => {
  const base = build({ screen: 'gym', preset: null }, null);
  const confirm = build({ screen: 'gym', preset: 'confirm' }, null);
  assert.equal(JSON.stringify(confirm.state), JSON.stringify(base.state));
  assert.equal(confirm.draft.gym, 'rich');
});

test('見本：seniors の見本の保存した選手は src/ui/samples.js の先頭から（手で書いていない）', () => {
  const three = build({ screen: 'seniors', preset: 'three' }, null);
  const full = build({ screen: 'seniors', preset: 'full' }, null);
  assert.equal(JSON.stringify(three.saved), JSON.stringify(ui.samples.saved(5)));
  assert.equal(JSON.stringify(full.saved), JSON.stringify(ui.samples.saved()));
  // view.choices は渡した記録の順
  assert.equal(JSON.stringify(full.view.choices.map((c) => c.id)), JSON.stringify(full.saved.map((s) => s.id)));
});

test('見本：エンジンの局面の画面には、?screen= だけで開く既定の状態（base）がある', () => {
  for (const screen of ui.listScreens().filter((s) => ui.game.isEngineScreen(s))) {
    assert.ok(ui.screenRecipe(screen, null), `${screen} に base がない`);
  }
});

for (const t of targets()) {
  test(`見本 ${key(t)}：本物のエンジンで狙った局面と状態に届く`, () => {
    const r = build(t, null);
    assert.equal(r.state.phase, ui.screenRecipe(t.screen, t.preset).phase || ui.game.screenPhase(t.screen));
    if (WANT[key(t)]) assert.equal(WANT[key(t)](r), true, `${key(t)} が狙った状態ではない`);
  });

  test(`見本 ${key(t)}：何度作っても同じ（状態・イベント・入力の状態）`, () => {
    const a = build(t, null);
    const b = build(t, null);
    assert.equal(JSON.stringify(b.state), JSON.stringify(a.state));
    assert.equal(JSON.stringify(b.events), JSON.stringify(a.events));
    assert.equal(JSON.stringify(b.draft), JSON.stringify(a.draft));
  });

  test(`見本 ${key(t)}：?name=long でも同じ状態に着き、選手の名前だけが8文字になる`, () => {
    const a = build(t, null);
    const b = build(t, 'long');
    assert.equal(Array.from(b.playerName).length, config.create.nameMaxLength);
    if (WANT[key(t)]) assert.equal(WANT[key(t)](b), true);
    if (b.state.boxer) assert.equal(b.state.boxer.name, b.playerName);
    // 名前を目印に置き換えると、状態・イベントが一字一句同じ（名前は表示にしか使われない）
    const mask = (x, name) => JSON.stringify(x).split(name).join('@name');
    assert.equal(mask(b.state, b.playerName), mask(a.state, a.playerName));
    assert.equal(mask(b.events, b.playerName), mask(a.events, a.playerName));
  });
}

test('見本：最後の操作のイベントが画面に渡る（created は boxerCreated）', () => {
  for (const t of targets().filter((x) => x.screen === 'created')) {
    const r = build(t, null);
    const ev = r.events.find((e) => e.type === 'boxerCreated');
    assert.ok(ev, `${key(t)} に boxerCreated がない`);
    assert.equal(ev.name, r.state.boxer.name);
  }
});

test('見本：created:perks は ?name=long がなくても名前が8文字（longName）', () => {
  const r = build({ screen: 'created', preset: 'perks' }, null);
  assert.equal(Array.from(r.state.boxer.name).length, config.create.nameMaxLength);
  assert.equal(r.state.boxer.name, ui.presets.longName());
});

// ---- 仕組みそのものの検出力（届かない見本・書き間違いで、黙って違う状態にならない） ----

// 試しの画面を登録した別のコンテキストで作る（本物の一覧を汚さない）
function tryRecipe(recipe) {
  const D = load();
  D.ui.registerScreen('zzzcheck', { render() {}, base: recipe });
  return () => D.ui.presets.build('zzzcheck', null, {});
}

test('仕組み：着いた局面が狙い（phase）と違えば例外', () => {
  assert.throws(tryRecipe({ seed: 1, mode: 'normal', phase: 'created' }), /局面 create に着きました/);
});

test('仕組み：expect が true でなければ例外（理由が出る）', () => {
  assert.throws(tryRecipe({ seed: 1, mode: 'normal', phase: 'create', expect: () => '違う' }), /狙った状態ではありません: 違う/);
});

test('仕組み：受け付けられない操作があれば例外', () => {
  assert.throws(tryRecipe({ seed: 1, mode: 'normal', phase: 'create', steps: [{ type: 'spin' }] }), /受け付けられません/);
});

test('仕組み：知らない項目を書くと例外（書き間違い）', () => {
  assert.throws(tryRecipe({ seed: 1, mode: 'normal', phase: 'create', step: [] }), /知らない項目 step/);
});

test('仕組み：seed は整数が必須', () => {
  assert.throws(tryRecipe({ mode: 'normal', phase: 'mode' }), /seed が整数ではありません/);
});

test('仕組み：止める条件（until）まで主ボタンの操作で進む。届かなければ例外', () => {
  const steps = [
    { type: 'createBoxer', style: 'fighter' },
    { type: 'next' },
    (view) => ({ type: 'chooseWeightClass', weightClass: view.choices[0].key }),
    { type: 'chooseSeniors', ids: [] },
    (view) => ({ type: 'chooseGym', gym: view.choices[0].key }),
  ];
  // プロテストの局面まで進める（スピンと、途中の知らせの「次へ」）
  const ok = tryRecipe({ seed: 1, mode: 'normal', phase: 'proTest', steps, until: (view) => view.phase === 'proTest' })();
  assert.equal(ok.state.phase, 'proTest');
  assert.ok(ok.steps > steps.length + 1, '止める条件まで操作を進めていない');
  // 上限の回数で届かない
  assert.throws(tryRecipe({ seed: 1, mode: 'normal', phase: 'proTest', steps, until: () => false, max: 3 }), /3 回の操作で届きません/);
});

test('仕組み：then は止める条件のあとに順に渡す（T-205）。受け付けられなければ例外', () => {
  const steps = [
    { type: 'createBoxer', style: 'fighter' },
    { type: 'next' },
    (view) => ({ type: 'chooseWeightClass', weightClass: view.choices[0].key }),
    { type: 'chooseSeniors', ids: [] },
    (view) => ({ type: 'chooseGym', gym: view.choices[0].key }),
  ];
  const until = (view) => view.phase === 'proTest';
  const plain = tryRecipe({ seed: 1, mode: 'normal', phase: 'proTest', steps, until })();
  // then の操作は until が真になった局面から渡る（proTest の「次へ」で、プロテストの次の局面へ進む）
  const r = tryRecipe({ seed: 1, mode: 'normal', phase: 'milestone', steps, until, then: [{ type: 'next' }] })();
  assert.equal(r.steps, plain.steps + 1);
  assert.equal(r.state.phase, 'milestone');
  assert.throws(tryRecipe({ seed: 1, mode: 'normal', phase: 'proTest', steps, until, then: [{ type: 'spin' }] }), /止めたあとの 1番目の操作（spin）が受け付けられません/);
});

test('仕組み：?name=long の名前は nameMaxLength 文字ちょうど', () => {
  assert.equal(Array.from(ui.presets.longName()).length, config.create.nameMaxLength);
});
