'use strict';
// 見本の仕組み（src/ui/presets.js。T-204、docs/backlog.md M2 の K4）のテスト。
// 全部の見本が、本物のエンジンに決まったシードと操作の並びを渡して、狙った局面と状態に届くことを確かめる。
// config やエンジンを変えて届かなくなったら、ここで落ちる（見本のシードを探し直す合図）。
//
// presets.js は DOM に触らないので、エンジンと同じ vm のコンテキストに読み込んで走らせる
// （エンジンの読み込み順は tests/helpers/engine.js の engineFiles。ビルドと同じ src/engine/order.json）。

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { engineFiles, ROOT } = require('../helpers/engine.js');

const PRESETS = path.join(ROOT, 'src', 'ui', 'presets.js');
const UI_DIR = path.join(ROOT, 'src', 'ui');

function load() {
  const sandbox = { console };
  sandbox.globalThis = sandbox;
  const context = vm.createContext(sandbox);
  for (const file of [...engineFiles(), PRESETS]) {
    vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: path.relative(ROOT, file) });
  }
  return sandbox.Dopa;
}

const Dopa = load();
const P = Dopa.ui.presets;
const label = (r) => r.screen + (r.preset ? ':' + r.preset : '');
// vm の中の値をこちらの世界の素の値にして比べる
const plain = (x) => JSON.parse(JSON.stringify(x));

test('見本の一覧：T-204 の見本（docs/backlog.md の見本の表）がそろっている', () => {
  const names = P.list().map(label);
  for (const want of [
    'create',
    'create:filled',
    'created',
    'created:genius',
    'created:perks',
    'created:rerolled',
    'created:no-reroll',
    'mode:drawn',
    'mode:locked',
    'weight',
    'weight:single',
    'classchange',
    'classchange:vacate',
    'classchange:promote',
  ]) {
    assert.ok(names.includes(want), `見本 ${want} がない`);
  }
  assert.equal(new Set(names).size, names.length, '同じ見本が2つある');
  assert.deepEqual(plain(P.names('created')), ['genius', 'perks', 'rerolled', 'no-reroll']);
  assert.deepEqual(plain(P.names('mode')), ['drawn', 'locked']);
  assert.deepEqual(plain(P.names('create')), ['filled']);
  assert.deepEqual(plain(P.names('weight')), ['single']);
  assert.deepEqual(plain(P.names('classchange')), ['promote', 'vacate']);
  for (const r of P.list()) {
    assert.ok(r.preset === null || /^[a-z][a-z-]*$/.test(r.preset), `見本名 ${r.preset} は英小文字とハイフンだけにする`);
    assert.ok(Number.isSafeInteger(r.seed), `${label(r)} のシードが整数でない`);
  }
});

test('全部の見本が、狙った局面と状態に届く（K4）', () => {
  for (const r of P.list()) {
    for (const longName of [false, true]) {
      const out = P.run(r, { longName });
      const problem = P.check(r, out);
      assert.equal(problem, null, `${label(r)}${longName ? '（?name=long）' : ''} が届かない: ${problem}`);
      assert.equal(out.state.phase, r.stop.phase, `${label(r)} の局面`);
    }
  }
});

test('見本は何度作っても同じ state とイベントになる（K3）', () => {
  for (const r of P.list()) {
    const a = P.run(r);
    const b = P.run(r);
    assert.deepEqual(plain(b.state), plain(a.state), `${label(r)} の state が毎回違う`);
    assert.deepEqual(plain(b.events), plain(a.events), `${label(r)} のイベントが毎回違う`);
  }
});

test('?name=long は名前だけを8文字の見本にする（抽選の結果は変えない）', () => {
  const max = Dopa.config.create.nameMaxLength;
  assert.equal(Array.from(P.LONG_NAME).length, max, '8文字の見本の名前が config の上限と同じ長さでない');
  for (const r of P.list()) {
    const a = P.run(r);
    const b = P.run(r, { longName: true });
    if (b.view.boxer) assert.equal(b.view.boxer.name, P.LONG_NAME, `${label(r)} の名前が8文字の見本でない`);
    if (b.draft) assert.equal(b.draft.name, P.LONG_NAME, `${label(r)} の書きかけの名前が8文字の見本でない`);
    assert.deepEqual(plain(b.view.gacha), plain(a.view.gacha), `${label(r)} のガチャの目が変わった`);
    assert.deepEqual(plain(b.view.reroll), plain(a.view.reroll), `${label(r)} の引き直しの回数が変わった`);
  }
});

test('見本ごとの中身（見本の表の「状態」）', () => {
  const run = (screen, preset) => P.run(P.find(screen, preset));
  const talent = (v) => v.gacha.reels.find((x) => x.kind === 'talent');

  const base = run('created', null);
  assert.deepEqual(plain(talent(base.view).faces), ['none'], 'created は特殊能力のない選手');
  assert.equal(base.view.reroll.used, 0, 'created は引き直す前');
  assert.equal(base.view.boxer.growthType, null, '成長型は伏せている');

  const genius = run('created', 'genius');
  assert.deepEqual(plain(talent(genius.view).faces), ['genius']);
  assert.equal(talent(genius.view).gold, true);
  assert.equal(talent(genius.view).perks[0].kind, 'rare', '天才型はレアの特殊能力を1つ持つ');

  const perks = run('created', 'perks');
  assert.deepEqual(plain(talent(perks.view).faces), ['perk', 'minus']);
  assert.deepEqual(plain(talent(perks.view).perks.map((p) => p.kind)), ['talent', 'minus']);
  assert.equal(perks.view.boxer.name, P.LONG_NAME, 'created:perks は8文字の名前');

  const rerolled = run('created', 'rerolled');
  assert.notDeepEqual(plain(rerolled.view.gacha.reels), plain(base.view.gacha.reels), 'created:rerolled の目が created と同じ');
  assert.equal(rerolled.view.reroll.left, rerolled.view.reroll.max - 1);
  assert.equal(rerolled.events[0].type, 'boxerRerolled', '最後の操作のイベントが引き直し');

  const none = run('created', 'no-reroll');
  assert.equal(none.view.reroll.left, 0);
  assert.ok(!Dopa.engine.actions(none.state).some((a) => a.type === 'reroll'), '使い切ったのに reroll が出せる');

  const filled = run('create', 'filled');
  assert.equal(filled.draft.name, P.LONG_NAME, 'create:filled は8文字の名前を入れている');
  assert.notEqual(filled.draft.style, filled.view.choices[0].key, 'create:filled は既定でないスタイル');
  assert.equal(run('create', null).draft, null, 'create は入力の前（書きかけなし）');

  const drawn = run('mode', 'drawn');
  assert.deepEqual(plain(drawn.view.choices.map((c) => [c.key, c.usesReroll, c.locked])), [
    ['normal', false, false],
    ['easy', true, false],
    ['veryEasy', true, false],
  ]);
  const locked = run('mode', 'locked');
  assert.deepEqual(plain(locked.view.choices.map((c) => [c.key, c.locked])), [
    ['normal', true],
    ['easy', true],
    ['veryEasy', false],
  ]);
  assert.equal(locked.view.reroll.left, 0);

  // T-205：階級選択と、階級の変更
  const weight = run('weight', null);
  assert.equal(weight.view.phase, 'weightClass');
  assert.equal(weight.view.boxer.fitClasses.length, 2, 'weight は適性階級が2つ');
  assert.equal(weight.view.choices.length, 4, 'weight は選べる階級が4つ（最多）');
  assert.deepEqual(plain(weight.view.choices.map((c) => c.fit)), [false, true, true, false], 'weight は適性の2枚がまん中、両端が適性でない');
  assert.ok(weight.view.choices.every((c) => c.fit || c.diff !== 0), '適性でない階級に diff がある');
  const single = run('weight', 'single');
  assert.deepEqual(plain(single.view.boxer.fitClasses), ['middle'], 'weight:single はミドル級だけが適性');
  assert.equal(single.view.choices.length, 2, 'weight:single は選べる階級が2つ（最少）');
  assert.ok(
    Dopa.engine.actions(weight.state).some((a) => a.type === 'back'),
    '階級選択から「戻る」で抽選の結果へ戻れる'
  );
  const debut = run('classchange', null);
  assert.equal(debut.view.current.at, 'proDebut', 'classchange はプロ転向のとき');
  assert.equal(debut.view.career.title, null, 'classchange は王座を持っていない');
  assert.ok(Dopa.engine.actions(debut.state).some((a) => a.type === 'cancel'), 'classchange に「変えない」（cancel）がある');
  const vacate = run('classchange', 'vacate');
  assert.equal(vacate.view.current.at, 'titleVacate', 'classchange:vacate は王座を返上して階級を変えるとき');
  assert.ok(vacate.view.career.title, 'classchange:vacate は王座を持っている');
  assert.ok(vacate.view.current.left > 0, 'classchange:vacate は階級を変える回数が残っている');
  const promote = run('classchange', 'promote');
  assert.equal(promote.view.current.at, 'promote', 'classchange:promote は昇格のとき');
  assert.equal(promote.view.current.to, 'a', 'classchange:promote は昇格先が A級（級名がいちばん長い）');
  assert.ok(promote.view.current.toLabel, 'classchange:promote に昇格先の級名（toLabel）がある');
});

test('はじかれる操作のある見本は例外になる（狙った局面に届かない見本を作らない）', () => {
  const bad = { screen: 'created', preset: 'zzz', seed: 1, mode: 'normal', steps: [{ type: 'next' }], stop: { phase: 'created' } };
  assert.throws(() => P.run(bad), /はじかれた/);
  const short = { screen: 'created', preset: 'zzz', seed: 1, mode: 'normal', steps: [], stop: { phase: 'created' } };
  assert.match(P.check(short, P.run(short)), /局面が create/);
  const loop = {
    screen: 'created', preset: 'zzz', seed: 1, mode: 'normal',
    steps: [{ type: 'createBoxer', style: 'fighter' }, { repeat: { type: 'reroll' }, until: () => false, max: 2 }],
    stop: { phase: 'created' },
  };
  assert.throws(() => P.run(loop), /止める条件に届かない/);
});

test('画面のファイルが見本の一覧から見本名を登録している', () => {
  const order = JSON.parse(fs.readFileSync(path.join(UI_DIR, 'order.json'), 'utf8'));
  const at = order.indexOf('presets.js');
  assert.ok(at >= 0, 'src/ui/order.json に presets.js がない');
  for (const screen of new Set(P.list().filter((r) => r.preset).map((r) => r.screen))) {
    const file = 'screen-' + screen + '.js';
    const code = fs.readFileSync(path.join(UI_DIR, file), 'utf8');
    assert.ok(code.includes(`ui.presets.names('${screen}')`), `${file} が ui.presets.names('${screen}') で見本を登録していない`);
    assert.ok(order.indexOf(file) > at, `${file} が order.json で presets.js より前にある`);
  }
});
