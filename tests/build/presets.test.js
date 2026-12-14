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
    'seniors',
    'seniors:three',
    'seniors:full',
    'gym',
    'gym:special',
    'gym:confirm',
    'gym:town-confirm',
    'gymrank',
    'gymrank:second',
    'gymrank:buried',
    'practice',
    'practice:stopped',
    'practice:ranker',
    'practice:champion',
    'practice:undefeated',
    'practice:decline',
    'practice:hurt',
    'practice:stacked',
    'practice:buried',
    'practice:zone',
    'practice:detail',
    'practice:detail-unknown',
    'practice:nofight',
    'practice:lottery',
    'fight',
    'fight:amateur',
    'fight:ko-loss',
    'fight:title-win',
    'fight:defense',
    'protest',
    'protest:exempt',
    'protest:fail',
    'promote',
    'promote:ranked',
    'promote:challenge',
    'milestone',
    'milestone:many',
    'injury',
    'injury:stop',
    'transfer',
    'titlechoice',
    'titlechoice:three',
    'titlechoice:confirm',
    'advice',
    'advice:last',
    'advice:hopeless',
    'advice:champion',
    'honor',
    'result',
    'result:plain',
    'result:stop',
    'result:protest',
    'result:long',
    'book',
    'book:some',
    'book:full',
    'book:delete',
    'savefull',
    'savefull:list',
    'savefull:confirm',
    'savefull:skip',
  ]) {
    assert.ok(names.includes(want), `見本 ${want} がない`);
  }
  assert.equal(new Set(names).size, names.length, '同じ見本が2つある');
  assert.deepEqual(plain(P.names('created')), ['genius', 'perks', 'rerolled', 'no-reroll']);
  assert.deepEqual(plain(P.names('mode')), ['drawn', 'locked']);
  assert.deepEqual(plain(P.names('create')), ['filled']);
  assert.deepEqual(plain(P.names('weight')), ['single']);
  assert.deepEqual(plain(P.names('classchange')), ['promote', 'vacate']);
  assert.deepEqual(plain(P.names('seniors')), ['three', 'full']);
  assert.deepEqual(plain(P.names('gym')), ['special', 'confirm', 'town-confirm']);
  assert.deepEqual(plain(P.names('gymrank')), ['second', 'buried']);
  assert.deepEqual(plain(P.names('practice')), ['stopped', 'ranker', 'champion', 'undefeated', 'decline', 'hurt', 'stacked', 'buried', 'zone', 'detail', 'detail-unknown', 'nofight', 'lottery']);
  assert.deepEqual(plain(P.names('fight')), ['amateur', 'ko-loss', 'title-win', 'defense']);
  assert.deepEqual(plain(P.names('protest')), ['exempt', 'fail']);
  assert.deepEqual(plain(P.names('promote')), ['ranked', 'challenge']);
  assert.deepEqual(plain(P.names('milestone')), ['many']);
  assert.deepEqual(plain(P.names('injury')), ['stop']);
  assert.deepEqual(plain(P.names('transfer')), []);
  assert.deepEqual(plain(P.names('titlechoice')), ['three', 'confirm']);
  assert.deepEqual(plain(P.names('advice')), ['last', 'hopeless', 'champion']);
  assert.deepEqual(plain(P.names('honor')), []);
  assert.deepEqual(plain(P.names('result')), ['plain', 'stop', 'protest', 'long', 'store-failed']);
  assert.deepEqual(plain(P.names('book')), ['some', 'full', 'delete']);
  assert.deepEqual(plain(P.names('savefull')), ['list', 'confirm', 'skip']);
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

test('先輩選択の見本（T-206）：保存0人・5人のうち3人を選んだ・上限の200人', () => {
  const run = (preset) => P.run(P.find('seniors', preset));
  const max = Dopa.config.storage.maxBoxers;
  const titles = Dopa.config.career.titles.map((t) => t.key);

  const none = run(null);
  assert.equal(none.view.phase, 'seniors');
  assert.equal(none.view.choices.length, 0, 'seniors は保存0人');
  assert.equal(none.view.seniorBonus, 0);
  assert.equal(none.picks, null);
  assert.ok(Dopa.engine.actions(none.state).some((a) => a.type === 'back'), '先輩選択から「戻る」で階級選択へ戻れる');

  const three = run('three');
  assert.equal(three.view.choices.length, 5, 'seniors:three は保存5人');
  assert.equal(three.picks.length, Dopa.config.seniors.max, 'seniors:three は上限の3人を選んでいる');
  assert.equal(new Set(three.picks).size, three.picks.length, '同じ先輩を2回選んでいる');
  assert.deepEqual(plain(three.saved.map((r) => r.id)), plain(three.view.choices.map((c) => c.id)), '進行に渡す保存の記録と view の先輩が同じ');
  const tried = Dopa.engine.apply(three.state, { type: 'chooseSeniors', ids: three.picks });
  assert.ok(!tried.events.some((e) => e.type === 'rejected'), '選んだ3人で chooseSeniors がはじかれる');
  assert.ok(Dopa.engine.view(tried.state).seniorBonus > 0, '3人を選んだ合計が0');

  const full = run('full');
  assert.equal(full.view.choices.length, max, 'seniors:full は上限の人数');
  assert.ok(full.view.choices.some((c) => c.name === P.LONG_NAME), 'seniors:full に8文字の名前の選手がいない');
  assert.ok(full.view.choices.some((c) => titles.includes(c.bestTitle)), 'seniors:full に王座経験者がいない');
  assert.ok(full.view.choices.some((c) => !titles.includes(c.bestTitle)), 'seniors:full に王座なしの選手がいない');
  assert.equal(full.picks, null, 'seniors:full は選んでいない');
});

test('保存した選手の見本（T-206 の完了条件1・8）：本物のエンジンで作り、作成日は決まった日付、何度呼んでも同じ', () => {
  const max = Dopa.config.storage.maxBoxers;
  const a = P.savedBoxers(max);
  assert.equal(a.length, max);
  assert.equal(new Set(a.map((r) => r.id)).size, max, 'id が重なっている');
  for (const r of a) {
    assert.ok(Dopa.save.isValid(r), r.id + ' が保存の形として正しくない');
    assert.equal(typeof r.createdAt, 'string');
    assert.equal(r.createdAt.length, 24, '作成日は ISO 形式の24文字');
    assert.notEqual(r.ending, 'doctorStop');
  }
  const created = a.map((r) => r.createdAt);
  assert.deepEqual(plain(created), plain(created.slice().sort()), '作成日が作った順（古い順）でない');
  assert.equal(new Set(created).size, max, '作成日が重なっている');
  // 作り直しても同じ（新しいコンテキストで作る）
  const b = load().ui.presets.savedBoxers(max);
  assert.deepEqual(plain(b), plain(a), '保存した選手の見本が毎回違う');
  // 少なく求めると、同じ並びの先頭
  assert.deepEqual(plain(P.savedBoxers(5)), plain(a.slice(0, 5)));
});

const DIST = path.join(ROOT, 'dist', 'index.html');
test('保存した選手の見本は本番の1枚に埋め込まない（D-072。ページの中で作る）', { skip: !fs.existsSync(DIST) && 'dist/index.html がない（先にビルドする）' }, () => {
  const max = Dopa.config.storage.maxBoxers;
  const a = P.savedBoxers(max);
  const html = fs.readFileSync(DIST, 'utf8');
  for (const r of [a[0], a[max - 1]]) {
    assert.ok(!html.includes(r.id), '本番の1枚に保存した選手の見本の id（' + r.id + '）が入っている');
    assert.ok(!html.includes(r.createdAt), '本番の1枚に保存した選手の見本の作成日が入っている');
  }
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

test('ジム選択と序列の発表の見本（T-207）', () => {
  const run = (screen, preset) => P.run(P.find(screen, preset));
  const keys = (v) => plain(v.choices.map((c) => c.key));
  const byKey = (v, k) => v.choices.find((c) => c.key === k);

  const base = run('gym', null);
  assert.equal(base.view.phase, 'gym');
  assert.deepEqual(keys(base.view), ['town', 'rich', 'science'], 'gym は町ジム・金満ジム・科学ジム');
  assert.equal(byKey(base.view, 'town').needsConfirm, false);
  assert.equal(byKey(base.view, 'rich').needsConfirm, true);
  assert.ok(typeof byKey(base.view, 'town').aceChance === 'number' && typeof byKey(base.view, 'rich').aceChance === 'number', '町ジムと金満ジムに目安がある');
  assert.equal(byKey(base.view, 'science').aceChance, null, '科学ジムに目安はない');
  assert.ok(Dopa.engine.actions(base.state).some((a) => a.type === 'back'), 'ジム選択から「戻る」で先輩選択へ戻れる');
  assert.equal(base.armed, null);
  const back = Dopa.engine.apply(base.state, { type: 'back' });
  assert.equal(back.state.phase, 'seniors', '「戻る」の先が先輩選択');

  const special = run('gym', 'special');
  assert.deepEqual(keys(special.view), ['town', 'spirit', 'nomad'], 'gym:special は根性ジムと出稽古ジムが候補');
  assert.equal(byKey(special.view, 'spirit').stars.training, null);
  assert.equal(byKey(special.view, 'nomad').stars.training, null);
  assert.equal(typeof byKey(special.view, 'spirit').trainingRate, 'number', '根性ジムに練習倍率がある');

  const confirm = run('gym', 'confirm');
  assert.equal(confirm.armed, 'rich', 'gym:confirm は金満ジムを1回押した');
  assert.deepEqual(plain(confirm.state), plain(base.state), 'gym:confirm のエンジンの状態は gym と同じ');

  const town = run('gym', 'town-confirm');
  assert.equal(byKey(town.view, 'town').needsConfirm, true, 'gym:town-confirm は町ジムにも確認が要る');
  assert.ok(town.view.choices.some((c) => !c.needsConfirm), 'gym:town-confirm に確認の要らないジムがある');

  const ranks = [[null, 'ace'], ['second', 'second'], ['buried', 'buried']];
  for (const [preset, rank] of ranks) {
    const out = run('gymrank', preset);
    assert.equal(out.view.phase, 'rankAnnounce');
    assert.equal(out.view.current.rank, rank, `gymrank${preset ? ':' + preset : ''} の立場`);
    assert.equal(out.view.gym.rank, rank);
    assert.equal(typeof out.view.gym.trainingRate, 'number');
    assert.deepEqual(plain(Dopa.engine.actions(out.state)), [{ type: 'next' }], '序列の発表は next だけ（「戻る」はない）');
  }
  assert.ok(Dopa.config.gymRank.buried.noFightRate > 0, '埋もれに試合が組まれない期がある');
});

test('練習の見本（T-208）：高1春のスピンの前と、プロのスピンの直後', () => {
  const run = (preset) => P.run(P.find('practice', preset));
  const tiers = Dopa.config.reel.tiers.map((t) => t.key);
  const big = tiers.indexOf(Dopa.config.reel.bigTierFrom);

  const base = run(null);
  assert.equal(base.view.phase, 'term');
  assert.equal(base.view.boxer.term, 0, 'practice は1期目');
  assert.equal(base.view.boxer.label, '高1春');
  assert.equal(base.view.boxer.age, 16);
  assert.equal(base.view.career.classLabel, '高校');
  assert.deepEqual(plain(base.view.career.record), { w: 0, l: 0, d: 0, ko: 0, fights: 0 });
  assert.equal(base.view.progress.stage, '圏外');
  assert.equal(base.view.progress.nextGoal, 'プロテスト');
  assert.equal(base.events.filter((e) => e.type === 'reelStopped').length, 0, 'practice はスピンの前（止まったリールがない）');
  assert.ok(Dopa.engine.actions(base.state).some((a) => a.type === 'spin'));

  const stopped = run('stopped');
  const reels = stopped.events.filter((e) => e.type === 'reelStopped');
  assert.equal(stopped.view.phase, 'term');
  assert.notEqual(stopped.view.career.classKey, 'highschool', 'practice:stopped はプロ');
  assert.equal(reels.length, Dopa.config.abilityKeys.length, 'リール7本ぶんの reelStopped');
  assert.ok(reels.every((r) => typeof r.metric.text === 'string' && r.metric.text), '7本とも計測の数字がある');
  assert.ok(reels.some((r) => tiers.indexOf(r.tier) >= big && r.metric.mark), '大以上の役（印つき）を1本以上含む');
  assert.ok(stopped.events.some((e) => e.type === 'growthDetail' && typeof e.parts.total === 'number'), '伸びの倍率の合計がある');
  assert.ok(stopped.view.abilities.some((a) => a.delta > 0), '能力一覧に前の期からの差がある');
  assert.equal(stopped.view.zone.active, false, 'ドパゾーンの外（ゾーンの印は T-210）');
});

test('練習の見本（T-209）：ランカー・王者・無敗・劣化・軽傷', () => {
  const run = (preset) => P.run(P.find('practice', preset));
  const quits = (out) => Dopa.engine.actions(out.state).some((a) => a.type === 'quit');
  const stoppedReels = (out) => out.events.filter((e) => e.type === 'reelStopped').length;

  const ranker = run('ranker');
  const rc = ranker.view.career;
  assert.equal(ranker.view.phase, 'term');
  assert.ok(rc.ranked && rc.ranking > 0 && !rc.title, 'practice:ranker は王座のない国内ランカー');
  assert.ok(['ランカー', '挑戦圏'].includes(ranker.view.progress.stage), 'practice:ranker の距離はランカーか挑戦圏');
  assert.ok(rc.record.l > 0 && rc.record.ko > 0, 'practice:ranker は負けとKO勝ちがある');
  assert.ok(quits(ranker), 'practice:ranker は自分でやめられる');
  assert.equal(stoppedReels(ranker), Dopa.config.abilityKeys.length, 'practice:ranker は前の期の結果がリールに残っている');

  const champion = run('champion');
  assert.ok(champion.view.career.title && champion.view.career.titleLabel, 'practice:champion は王座を保持している');
  assert.ok(champion.view.career.defenses > 0, 'practice:champion は1回以上防衛した');
  assert.equal(champion.view.progress.stage, '王者');
  assert.ok(champion.view.boxer.weightClassLabel, '王座名に付ける階級名がある');

  const unbeaten = run('undefeated');
  const ur = unbeaten.view.career.record;
  assert.notEqual(unbeaten.view.career.classKey, 'highschool', 'practice:undefeated はプロ');
  assert.equal(ur.l, 0, 'practice:undefeated は負けがない');
  assert.ok(ur.fights >= 5, 'practice:undefeated は5戦以上');
  assert.ok(unbeaten.view.career.streak > 1, 'practice:undefeated は連勝している');
  assert.ok(run('ranker').view.career.record.l > 0, 'practice:ranker は無敗でない（帯の色が違う）');

  const decline = run('decline');
  assert.ok(decline.view.boxer.agingLabel, 'practice:decline に年齢の印がある');
  assert.ok(decline.events.some((e) => e.type === 'declined'), 'practice:decline は劣化のイベントのあと');
  assert.ok(decline.view.abilities.some((a) => a.delta < 0), 'practice:decline に下がった能力がある');
  assert.equal(stoppedReels(decline), Dopa.config.abilityKeys.length, 'practice:decline はスピンの直後');

  const hurt = run('hurt');
  assert.equal(hurt.view.condition.length, 1);
  assert.equal(hurt.view.condition[0].key, 'injury');
  assert.equal(hurt.view.condition[0].severity, 'light', 'practice:hurt は軽傷の次の期');
  assert.ok(hurt.view.condition[0].trainingRate < 1, '今期の練習が下がる');
  assert.equal(hurt.view.condition[0].note, undefined, '怪我の具体的な言い方は view にない');

  // T-218 で見つかった帯のはみ出しの見本：状態が2つ重なり、札と補足がいちばん長い期（中傷と受け直し）
  const stacked = run('stacked');
  assert.equal(stacked.view.condition.map((c) => c.key).join(','), 'injury,retake', 'practice:stacked は怪我と受け直しが重なる');
  assert.equal(stacked.view.condition[0].severity, 'mid', 'practice:stacked の怪我は中傷');
  assert.equal(stacked.view.condition[0].noFight, true, '中傷は今期の試合なし');
});

// 練習の画面のファイル（DOM に触らない部分 ui.practiceText）を読む。帯の言い方（band.js）を先に読む
function loadPracticeText() {
  const sandbox = { console, Dopa: { ui: { registerScreen() {} } } };
  sandbox.globalThis = sandbox;
  const context = vm.createContext(sandbox);
  for (const name of ['band.js', 'screen-practice.js']) {
    vm.runInContext(fs.readFileSync(path.join(UI_DIR, name), 'utf8'), context, { filename: name });
  }
  return sandbox.Dopa.ui.practiceText;
}

test('練習の見本（T-210）：埋もれ・ドパゾーン・内訳・試合なし・当たり年', () => {
  const run = (preset) => P.run(P.find('practice', preset));
  const reelsOf = (out) => out.events.filter((e) => e.type === 'reelStopped');
  const eventOf = (out, type) => out.events.find((e) => e.type === type) || null;

  const buried = run('buried');
  assert.equal(buried.view.phase, 'term');
  assert.notEqual(buried.view.career.classKey, 'highschool', 'practice:buried はプロ');
  assert.equal(buried.view.gym.key, 'rich', 'practice:buried は金満ジム');
  assert.equal(reelsOf(buried).length, Dopa.config.abilityKeys.length, 'practice:buried はスピンの直後');
  assert.ok(reelsOf(buried).every((r) => r.metric.text === null && r.metric.label === Dopa.config.reelMetrics.noMetricLabel), '7本とも計測の数字がなく「自主練」');
  assert.ok(reelsOf(buried).some((r) => r.metric.mark), '印のつく役（大以上）を含む');
  assert.notEqual(eventOf(buried, 'fightResult').result, 'noFight', 'practice:buried は試合のあった埋もれの期（試合なしと分ける）');
  assert.ok(reelsOf(buried).some((r) => r.growth > 0), '伸びが出ている');

  const zone = run('zone');
  assert.equal(zone.view.zone.active, true, 'practice:zone はドパゾーン中');
  assert.notEqual(zone.view.career.classKey, 'highschool');
  assert.equal(reelsOf(zone).length, Dopa.config.abilityKeys.length, 'practice:zone はスピンの直後');
  assert.equal(eventOf(zone, 'gymLottery'), null, 'practice:zone は出稽古ジムの大当たりではない');

  const detail = run('detail');
  assert.equal(detail.detail, true, 'practice:detail は内訳を開いた見た目');
  assert.notEqual(detail.view.career.classKey, 'highschool', 'practice:detail はプロ');
  assert.notEqual(detail.view.boxer.growthType, null, 'practice:detail は成長型が判明している');
  const parts = eventOf(detail, 'growthDetail').parts;
  const off = Object.keys(parts).filter((k) => k !== 'total' && parts[k] !== 1);
  assert.ok(off.length >= 7, '内訳の行が7行以上: ' + off.join(','));
  for (const k of ['growthType', 'gym', 'age']) assert.ok(off.includes(k), '内訳に ' + k + ' の行がある');

  const unknown = run('detail-unknown');
  assert.equal(unknown.detail, true);
  assert.equal(unknown.view.boxer.growthType, null, 'practice:detail-unknown は成長型が判明する前');
  assert.ok(eventOf(unknown, 'growthDetail'), 'practice:detail-unknown はスピンの直後');
  assert.equal(run('stopped').detail, false, 'ほかの見本は内訳を閉じている');

  const nofight = run('nofight');
  const nf = eventOf(nofight, 'fightResult');
  assert.equal(nf.result, 'noFight', 'practice:nofight は試合が組まれなかった期');
  assert.ok(nf.reason, '理由がある');
  assert.ok(reelsOf(nofight).every((r) => r.metric.text === null), '試合のない期は計測の数字を出さない（企画書 V6）');

  const lottery = run('lottery');
  assert.equal(lottery.view.gym.key, 'nomad', 'practice:lottery は出稽古ジム');
  const lt = eventOf(lottery, 'gymLottery');
  assert.equal(lt.key, 'jackpot', 'practice:lottery は大当たりの期');
  assert.ok(lt.training > 1, '練習の倍率が上がる');
  assert.equal(reelsOf(lottery).length, Dopa.config.abilityKeys.length, 'practice:lottery はスピンの直後');
});

test('練習の伸びの内訳の行（T-210 の完了条件3）：1.0 でないものだけ。成長型が判明する前は成長型の行が「？」', () => {
  const R = loadPracticeText();
  const parts = { growthType: 1.0, gym: 1.1, seniors: 1, mode: 1, injury: 0.7, classChange: 1, transfer: 1, age: 1, trust: 1, total: 0.77 };
  assert.deepEqual(plain(R.detailRows(parts, true).map((r) => r.key)), ['gym', 'injury'], '判明したあとは 1.0 の成長型を出さない');
  const before = plain(R.detailRows(parts, false));
  assert.deepEqual(before.map((r) => r.key), ['growthType', 'gym', 'injury'], '判明する前は 1.0 でも成長型の行を出す');
  assert.equal(before[0].value, null);
  assert.equal(R.timesText(null), R.TEXT.unknown, '値のない行は「？」');
  assert.equal(R.timesText(1.1), '×1.1');
  assert.equal(R.timesText(0.85), '×0.85');
  // 知らない名前の倍率も落とさない（後ろに並べる）
  assert.deepEqual(plain(R.detailRows({ gym: 1.1, extra: 0.9, total: 0.99 }, true).map((r) => r.key)), ['gym', 'extra']);
  // 行の名前・試合のない期の理由・当たり年の名前は画面が持たない（config.labels と config の lottery の short。T-222）
  for (const k of ['parts', 'partOrder', 'noFightReason', 'lottery']) assert.equal(R.TEXT[k], undefined, 'TEXT.' + k + ' が画面に残っている');
});

test('練習の指標名の折れる所（T-208 の qa の気づき）：字の種類が変わる所で、語の途中では折らない', () => {
  const sandbox = { console, Dopa: { ui: { registerScreen() {} } } };
  sandbox.globalThis = sandbox;
  const context = vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(UI_DIR, 'band.js'), 'utf8'), context);
  vm.runInContext(fs.readFileSync(path.join(UI_DIR, 'screen-practice.js'), 'utf8'), context);
  const breaks = (t) => sandbox.Dopa.ui.practiceText.phraseBreaks(t).join('|');
  assert.equal(breaks('サンドバッグ衝撃値'), 'サンドバッグ|衝撃値');
  assert.equal(breaks('10秒間のパンチ数'), '10秒間の|パンチ数');
  assert.equal(breaks('スパーの被弾率'), 'スパーの|被弾率');
  assert.equal(breaks('疲労が抜けるまで'), '疲労が|抜けるまで');
  assert.equal(breaks('連続スパー'), '連続|スパー');
  // config の指標名は、どれも折れる所で分けた句をつなぐと元に戻る
  for (const stage of Object.values(Dopa.config.reelMetrics || {})) {
    for (const m of Object.values(stage || {})) {
      if (m && typeof m.label === 'string') assert.equal(sandbox.Dopa.ui.practiceText.phraseBreaks(m.label).join(''), m.label);
    }
  }
});

test('知らせ（1）の見本（T-212）：プロテスト、昇格・ランキング、節目のまとめ', () => {
  const run = (screen, preset) => P.run(P.find(screen, preset));
  const pass = run('protest', null).view.current;
  assert.equal(pass.passed, true);
  assert.equal(pass.exempt, false);
  assert.equal(pass.startClass, 'c', 'protest は C級から');
  const exempt = run('protest', 'exempt').view.current;
  assert.equal(exempt.exempt, true);
  assert.equal(exempt.license, 'classB', 'protest:exempt は全国優勝のライセンス');
  assert.equal(exempt.startClass, 'b');
  const fail = run('protest', 'fail');
  assert.equal(fail.view.current.passed, false);
  assert.equal(fail.view.current.ask, true, 'protest:fail は受け直すかを聞いている');
  assert.ok(fail.view.current.attempts >= 1 && fail.view.current.attempts < fail.view.current.maxAttempts);
  assert.deepEqual(plain(Dopa.engine.actions(fail.state)), [{ type: 'answer', yes: true }, { type: 'answer', yes: false }]);
  // 「もう一度受ける」はもう1期（練習へ）、「あきらめる」は結果カード
  assert.equal(Dopa.engine.apply(fail.state, { type: 'answer', yes: true }).state.phase, 'term');
  assert.equal(Dopa.engine.apply(fail.state, { type: 'answer', yes: false }).state.phase, 'result');

  const cls = run('promote', null).view.current;
  assert.deepEqual([cls.kind, cls.from, cls.to], ['class', 'c', 'b']);
  const ranked = run('promote', 'ranked').view.current;
  assert.equal(ranked.kind, 'ranked');
  assert.equal(ranked.rankPos, Dopa.config.career.ranking.entryPosition, 'promote:ranked は入った順位（10位）');
  const ch = run('promote', 'challenge');
  assert.equal(ch.view.current.kind, 'challenge');
  assert.ok(Dopa.config.career.titles.some((t) => t.key === ch.view.current.title), '王座の key が config にある');

  const one = run('milestone', null).view.current;
  assert.equal(one.at, 'proTestPass');
  assert.ok(one.growthType, 'milestone は成長型の判明');
  assert.equal(one.overcome.length + one.gained.length + one.inherited.length, 0, 'milestone は1件だけ');
  const many = run('milestone', 'many');
  const m = many.view.current;
  assert.ok(m.overcome.length > 0 && m.gained.length > 0 && m.inherited.length > 0, 'milestone:many は克服・開眼・継承がそろう');
  assert.ok(m.overcome.length + m.gained.length + m.inherited.length + (m.growthType ? 1 : 0) >= 3, 'milestone:many は3件以上');
  assert.ok(many.saved.length > 0, 'milestone:many は先輩を連れた選手');
  for (const r of m.inherited) assert.ok(many.saved.some((s) => s.name === r.from), '継承の先輩の名前が保存した選手にある');
});

test('知らせ（1）の言い方（T-212）：config の key の全部に言い方がある', () => {
  const sandbox = { console, Dopa: { config: Dopa.config, ui: { registerScreen() {}, presets: { names: () => [] } } } };
  sandbox.globalThis = sandbox;
  const context = vm.createContext(sandbox);
  for (const f of ['parts.js', 'notice.js', 'screen-protest.js', 'screen-promote.js', 'screen-milestone.js']) {
    vm.runInContext(fs.readFileSync(path.join(UI_DIR, f), 'utf8'), context, { filename: f });
  }
  const ui = sandbox.Dopa.ui;
  const C = Dopa.config;
  // 免除の理由：ライセンスのある段と、全国優勝2回
  for (const st of C.amateur.stages.filter((x) => x.license)) assert.equal(ui.protestText.recordLabel(C, st.license), st.label);
  assert.ok(ui.protestText.recordLabel(C, C.amateur.twoNationalWinsLicense), '全国優勝2回の言い方');
  // 級と王座の試合の種類が config.fight.kinds にある
  for (const c of C.career.classes) assert.ok(ui.promoteText.fightText(C, c.fight), c.key + ' の試合');
  for (const t of C.career.titles) assert.ok(ui.promoteText.fightText(C, t.fight), t.key + ' の試合');
  // 節目の種類、成長型、成長型の時期は画面が持たない（config.labels.milestones・growthTypes の note・labels.growthStages。T-222）
  for (const k of ['at', 'growthNote', 'stages']) assert.equal(ui.milestoneText.TEXT[k], undefined, 'TEXT.' + k + ' が画面に残っている');
  // 特殊能力は全部 config から引ける
  for (const list of ['talents', 'rare', 'minus']) for (const d of C.perks[list]) assert.equal(ui.notice.perkDef(C, d.key).label, d.label);
});

test('知らせ（2）の見本（T-213）：怪我の知らせ（中傷・ドクターストップ）、移籍の話', () => {
  const run = (screen, preset) => P.run(P.find(screen, preset));
  const C = Dopa.config;
  // 中傷：次の期は試合がなく、練習が下がり、ランカーなのでランキングが下がる
  const mid = run('injury', null);
  assert.equal(mid.state.phase, 'injury');
  assert.equal(mid.view.current.severity, 'mid');
  const cond = mid.view.condition.filter((c) => c.key === 'injury')[0];
  assert.ok(cond, 'view.condition に怪我がある');
  assert.equal(cond.noFight, true, '次の期は試合がない');
  assert.ok(cond.trainingRate < 1, '次の期の練習が下がる');
  assert.equal(mid.view.career.ranked, true, 'ランカー（ランキングの行が出る）');
  assert.ok(mid.events.some((e) => e.type === 'injury' && e.at === 'fight' && e.severity === 'mid'), '試合のあとの中傷');
  assert.deepEqual(plain(Dopa.engine.actions(mid.state)), [{ type: 'next' }]);
  // 重傷：試合のあとの重傷で、その場で引退（局面 result）。保存されない
  const stop = run('injury', 'stop');
  assert.equal(stop.state.phase, 'result');
  assert.equal(stop.view.ending, 'doctorStop');
  const inj = stop.events.filter((e) => e.type === 'injury' && e.effect === 'retire')[0];
  assert.ok(inj && inj.at === 'fight', '試合のあとの重傷');
  const retired = stop.events.filter((e) => e.type === 'retired')[0];
  assert.equal(retired.ending, 'doctorStop');
  assert.equal(retired.saved, false, '名鑑に残らない');
  // 移籍の話：プロ転向のとき。どちらを答えても次へ進む
  const tr = run('transfer', null);
  assert.equal(tr.state.phase, 'transfer');
  assert.equal(tr.view.current.at, 'proDebut');
  assert.ok(C.gyms.some((g) => g.key === tr.view.current.gym && g.label === tr.view.current.label), '誘ってきたジムの種類が config にある');
  assert.ok(tr.view.current.gym !== tr.view.gym.key, '別のジムからの誘い');
  for (const yes of [true, false]) {
    const out = Dopa.engine.apply(tr.state, { type: 'answer', yes });
    assert.ok(!out.events.some((e) => e.type === 'rejected'), 'answer ' + yes + ' が通る');
    assert.notEqual(out.state.phase, 'transfer', 'answer ' + yes + ' で次の画面へ');
  }
});

test('知らせ（2）の言い方（T-213）：怪我の具体的な言い方を持たず、移籍の節目の全部に言い方がある', () => {
  const sandbox = { console, Dopa: { config: Dopa.config, ui: { registerScreen() {}, presets: { names: () => [] } } } };
  sandbox.globalThis = sandbox;
  const context = vm.createContext(sandbox);
  for (const f of ['parts.js', 'notice.js', 'screen-injury.js', 'screen-transfer.js']) {
    vm.runInContext(fs.readFileSync(path.join(UI_DIR, f), 'utf8'), context, { filename: f });
  }
  const ui = sandbox.Dopa.ui;
  const C = Dopa.config;
  // 移籍のきっかけは config.labels.transferAt（T-222）。画面は文のひな形だけを持つ
  for (const at of C.gymTransfer.offerAt) assert.equal(ui.transferText.TEXT.lead(C.labels.transferAt[at]), C.labels.transferAt[at] + 'を機に、移籍の誘いが来ました', at + ' の言い方');
  // 画面の言い方に、config.injury.labels の具体的な言い方（部位など）が入っていない（CLAUDE.md、PO の決定）
  const words = JSON.stringify(plain(ui.injuryText.TEXT.stop)) + Object.values(ui.injuryText.TEXT).filter((v) => typeof v === 'string').join('');
  for (const w of Object.values(C.injury.labels)) assert.ok(!words.includes(w), w + ' が画面の言い方にある');
  const src = fs.readFileSync(path.join(UI_DIR, 'screen-injury.js'), 'utf8');
  const code = src.split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
  assert.ok(!/\b(current|cur|injury|e)\.note\b/.test(code), 'screen-injury.js が怪我の note を読んでいる');
});

test('王座を獲ったあとの選択と引退勧告の見本（T-214）：狙った状態と、操作の行き先', () => {
  const run = (screen, preset) => P.run(P.find(screen, preset));
  const keys = (v) => plain(v.choices.map((c) => c.key));
  const E = Dopa.engine;
  const send = (state, action) => {
    const out = E.apply(state, action);
    assert.ok(!out.events.some((e) => e.type === 'rejected'), JSON.stringify(action) + ' がはじかれた');
    return out;
  };
  // titlechoice：国内王者で、勇退の条件も満たす（選択肢4つ）。defend と moveUp に目安と相手の強さがある（E1）
  const tc = run('titlechoice', null);
  assert.equal(tc.state.phase, 'titleChoice');
  assert.equal(tc.view.career.title, 'domestic');
  assert.deepEqual(keys(tc.view), ['defend', 'moveUp', 'changeClass', 'retire']);
  for (const k of ['defend', 'moveUp']) {
    const c = tc.view.choices.find((x) => x.key === k);
    assert.ok(c.chance >= 0 && c.chance <= 1, k + ' の目安');
    assert.ok(Dopa.config.fight.strengthBands.some((b) => b.label === c.strength), k + ' の相手の強さ');
  }
  assert.equal(tc.armed, null);
  // titlechoice:three：勇退がない。titlechoice:confirm：titlechoice と同じ選手で、勇退を1回押した
  assert.deepEqual(keys(run('titlechoice', 'three').view), ['defend', 'moveUp', 'changeClass']);
  const cf = run('titlechoice', 'confirm');
  assert.deepEqual(plain(cf.view), plain(tc.view));
  assert.equal(cf.armed, 'retire');
  // 行き先（完了条件3）：防衛 → 次の期、返上して上へ → 次の期（その期が王座戦）、階級を変える → classChange、勇退 → result（honorable）
  assert.equal(send(tc.state, { type: 'titleAction', choice: 'defend' }).state.phase, 'term');
  const up = send(tc.state, { type: 'titleAction', choice: 'moveUp' });
  assert.equal(up.state.phase, 'term');
  assert.ok(up.events.some((e) => e.type === 'titleVacated' && e.to === 'pacific'), '上の王座へ');
  const spun = send(up.state, { type: 'spin' });
  const started = spun.events.find((e) => e.type === 'fightStarted');
  assert.ok(started && started.kind === 'titlePacific' && started.titleAtStake === 'pacific', '次の期が上の王座戦');
  assert.equal(send(tc.state, { type: 'titleAction', choice: 'changeClass' }).state.phase, 'classChange');
  const honor = send(tc.state, { type: 'titleAction', choice: 'retire' });
  assert.equal(honor.state.phase, 'result');
  assert.equal(E.view(honor.state).ending, 'honorable');

  // advice：1回目のふつうの勧告
  const ad = run('advice', null);
  assert.equal(ad.state.phase, 'advice');
  const c0 = ad.view.current;
  assert.equal(c0.refusals, 0);
  assert.ok(!c0.champion && !c0.hopeless && !c0.leavesIfRefused);
  assert.ok(c0.chance > 0 && c0.chance < 1);
  assert.equal(c0.trustRate, 1);
  assert.ok(c0.trustRateIfRefused < 1);
  // 行き先（完了条件6）：断る → 次の画面（advice のまま止まらない）、引退する → result（advised）
  assert.notEqual(send(ad.state, { type: 'answer', yes: false }).state.phase, 'advice');
  const acc = send(ad.state, { type: 'answer', yes: true });
  assert.equal(acc.state.phase, 'result');
  assert.equal(E.view(acc.state).ending, 'advised');
  // advice:last：2回断ったあと。次に断るとジムを離れて引退（result、gymLeft）
  const last = run('advice', 'last');
  assert.equal(last.view.current.refusals, 2);
  assert.equal(last.view.current.leavesIfRefused, true);
  const left = send(last.state, { type: 'answer', yes: false });
  assert.equal(left.state.phase, 'result');
  assert.equal(E.view(left.state).ending, 'gymLeft');
  // advice:hopeless：言い切る
  const hp = run('advice', 'hopeless');
  assert.equal(hp.view.current.hopeless, true);
  assert.ok(hp.view.current.chance < Dopa.config.career.advice.hopelessRate);
  // advice:champion：王者への勧告。受ければ勇退、断ってもジムを離れない
  const ch = run('advice', 'champion');
  assert.equal(ch.view.current.champion, true);
  assert.equal(ch.view.current.leavesIfRefused, false);
  assert.ok(ch.view.career.title, '王座を保持している');
  assert.ok(ch.view.boxer.age >= Dopa.config.career.championAdvice.age, '30歳を過ぎている');
  const chAcc = send(ch.state, { type: 'answer', yes: true });
  assert.equal(chAcc.state.phase, 'result');
  assert.equal(E.view(chAcc.state).ending, 'honorable');
  assert.notEqual(send(ch.state, { type: 'answer', yes: false }).state.phase, 'result', '王者は断ってもジムを離れない');
  // せりふはジムの種類ごと（見本のジムが4種類に分かれる）
  assert.deepEqual(plain([ad, last, hp, ch].map((o) => o.view.gym.key)), ['spirit', 'rich', 'science', 'nomad']);
});

test('引退勧告と王座の選択の言い方（T-214）：せりふは5種類のジムの全部にあり、数と内部の点数の語を含まない', () => {
  const sandbox = { console, Dopa: { config: Dopa.config, ui: { registerScreen() {}, presets: { names: () => [] } } } };
  sandbox.globalThis = sandbox;
  const context = vm.createContext(sandbox);
  for (const f of ['parts.js', 'notice.js', 'screen-titlechoice.js', 'screen-advice.js']) {
    vm.runInContext(fs.readFileSync(path.join(UI_DIR, f), 'utf8'), context, { filename: f });
  }
  const ui = sandbox.Dopa.ui;
  const C = Dopa.config;
  for (const g of C.gyms) {
    const l = ui.adviceText.LINES[g.key];
    assert.ok(l && l.who && l.normal && l.champion, g.key + ' のせりふ');
    for (const t of [l.who, l.normal, l.champion]) {
      assert.ok(!/[0-9０-９]/.test(t), g.key + ' のせりふに数がある: ' + t);
      for (const w of ['評価', '試合力', 'ライン']) assert.ok(!t.includes(w), g.key + ' のせりふに「' + w + '」');
    }
  }
  const words = [ui.adviceText.TEXT, ui.titlechoiceText.TEXT]
    .map((T) => Object.values(T).filter((v) => typeof v === 'string').join(''))
    .join('');
  for (const w of ['評価', '試合力', 'ライン']) assert.ok(!words.includes(w), '画面の言い方に「' + w + '」');
  // %の目安は表示のために丸めるだけ
  assert.equal(ui.titlechoiceText.pct(0.981), '98%');
  assert.equal(ui.titlechoiceText.pct(0.002), '1%未満');
  assert.equal(ui.titlechoiceText.pct(0), '0%');
  assert.equal(ui.adviceText.rate(1), '1.0');
  assert.equal(ui.adviceText.rate(0.729), '0.73');
});

test('勇退と結果カードの見本（T-215）：終わり方ごとに狙った選手に届く', () => {
  const get = (screen, preset) => P.run(P.find(screen, preset));
  const titles = Dopa.config.career.titles.map((t) => t.key);
  const honor = get('honor', null);
  assert.equal(honor.view.ending, 'honorable');
  assert.ok(honor.events.some((e) => e.type === 'retired' && e.ending === 'honorable'), '最後の操作に勇退の retired がある');
  assert.ok(titles.includes(honor.view.result.bestTitle), '王座経験者');
  const result = get('result', null);
  assert.deepEqual(plain(result.state), plain(honor.state), 'result は honor と同じ選手（勇退の画面の「次へ」の先）');
  const pl = get('result', 'plain');
  assert.equal(pl.view.result.ending, 'advised');
  assert.ok(!titles.includes(pl.view.result.bestTitle), '王座に届いていない');
  const stop = get('result', 'stop');
  assert.equal(stop.view.result.ending, 'doctorStop');
  assert.equal(stop.view.result.saved, false);
  assert.deepEqual(plain(stop.state), plain(get('injury', 'stop').state), 'injury:stop と同じ選手');
  const pt = get('result', 'protest');
  const ev = pt.events.filter((e) => e.type === 'proTestResult').pop();
  assert.equal(pt.view.result.ending, 'proTestFailed');
  assert.equal(ev.attempts, Dopa.config.career.proTest.maxAttempts, '受けられる回数を使い切った');
  assert.equal(ev.total, pt.view.result.total, '最後の総合は view.result.total と同じ');
  assert.equal(pt.view.result.record.fights, 0, 'プロの戦績がない');
  const long = get('result', 'long');
  const r = long.view.result;
  assert.equal(r.name, P.LONG_NAME, '8文字の名前（?name=long がなくても）');
  assert.ok(r.nickname && r.titles.length === Dopa.config.result.maxTitles && r.perks.length >= 3, '二つ名、称号3つ、特殊能力3つ以上');
  assert.ok(r.gymHistory.length >= 2 || r.classHistory.length >= 2, '移籍か階級の変更の履歴');
  assert.ok(r.genius && r.mode !== Dopa.config.modes[0].key, '天才型と作成モードの印が出る');
});

test('選手名鑑の見本（T-216）：0人・5人（王座経験者と王座なし）・上限の200人・1回押した確かめ', () => {
  const run = (preset) => P.run(P.find('book', preset));
  const max = Dopa.config.storage.maxBoxers;
  const titles = Dopa.config.career.titles.map((t) => t.key);

  const none = run(null);
  assert.equal(none.saved.length, 0, 'book は0人');
  assert.equal(none.armed, null);

  const some = run('some');
  assert.equal(some.saved.length, 5, 'book:some は5人');
  assert.ok(some.saved.some((r) => titles.includes(r.bestTitle)), 'book:some に王座経験者がいない');
  assert.ok(some.saved.some((r) => !titles.includes(r.bestTitle)), 'book:some に王座なしの選手がいない');
  assert.ok(some.saved.every((r) => typeof r.createdAt === 'string'), '作成日がない');

  const full = run('full');
  assert.equal(full.saved.length, max, 'book:full は上限の人数');
  assert.ok(Dopa.save.isFull(full.saved), 'book:full が isFull でない');
  assert.ok(full.saved.some((r) => r.name === P.LONG_NAME), 'book:full に8文字の名前の選手がいない');

  const del = run('delete');
  assert.equal(del.saved.length, 5);
  const newest = del.saved.slice().sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))[0];
  assert.equal(del.armed, newest.id, 'book:delete は作成日のいちばん新しい選手（最初の並びの先頭）を1回押している');
  assert.deepEqual(plain(del.saved.map((r) => r.id)), plain(some.saved.map((r) => r.id)), 'book:delete は book:some と同じ5人');

  // 名鑑の見本の人数が違えば check が落とす
  const recipe = Object.assign({}, P.find('book', 'some'), { saved: () => P.savedBoxers(4) });
  assert.match(String(P.check(recipe, P.run(recipe))), /4人/);
});

test('保存がいっぱいの見本（T-220）：上限の200人と、名鑑にいない新しい王座経験者。入口・一覧・1回押した確かめ・終える確かめ', () => {
  const run = (preset) => P.run(P.find('savefull', preset));
  const max = Dopa.config.storage.maxBoxers;
  const titles = Dopa.config.career.titles.map((t) => t.key);
  const book = P.run(P.find('book', 'full'));

  const entry = run(null);
  assert.equal(entry.saved.length, max, 'savefull は上限の人数');
  assert.ok(Dopa.save.isFull(entry.saved));
  assert.deepEqual(plain(entry.saved.map((r) => r.id)), plain(book.saved.map((r) => r.id)), 'book:full と同じ200人');
  assert.ok(entry.saved.some((r) => r.name === P.LONG_NAME), '8文字の名前の選手がいない');
  assert.ok(entry.saved.some((r) => titles.includes(r.bestTitle)) && entry.saved.some((r) => !titles.includes(r.bestTitle)), '王座経験者と王座なしが混ざっていない');
  const fresh = entry.fresh;
  assert.ok(fresh && Dopa.save.isValid(fresh), '新しい選手の記録がない');
  assert.ok(titles.includes(fresh.bestTitle), '新しい選手が王座経験者でない');
  assert.ok(!entry.saved.some((r) => r.id === fresh.id || r.name === fresh.name), '新しい選手が名鑑の選手と id か名前で重なる');
  assert.ok(entry.saved.every((r) => r.createdAt < fresh.createdAt), '新しい選手の作成日が名鑑のどの選手よりも新しくない');
  assert.equal(entry.armed, null);

  const list = run('list');
  assert.equal(list.fresh.id, fresh.id, '何度作っても同じ新しい選手');
  assert.equal(list.armed, null);

  const confirm = run('confirm');
  const newest = confirm.saved.slice().sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))[0];
  assert.equal(confirm.armed, newest.id, 'savefull:confirm は作成日のいちばん新しい選手（最初の並びの先頭）を1回押している');
  const out = Dopa.save.replace(confirm.saved, confirm.fresh, confirm.armed);
  assert.ok(out.ok && out.records.length === max && !out.records.some((r) => r.id === confirm.armed) && out.records.some((r) => r.id === fresh.id), 'replace で入れ替えられない');

  for (const [preset, view, skip] of [[null, 'entry', false], ['list', 'list', false], ['confirm', 'list', false], ['skip', 'entry', true]]) {
    assert.deepEqual(plain(P.find('savefull', preset).savefull), { view, skip }, `savefull:${preset} の画面の状態`);
  }
});
