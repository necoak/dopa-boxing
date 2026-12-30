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

// ---- T-206 先輩選択（保存した選手の見本のデータを含む）----

test('T-206：見本の保存した選手は、本物のエンジンを引退まで回して Dopa.save.toRecord で作ったもの（表の狙いどおり、決まった作成日時）', () => {
  const Dopa = load();
  const P = Dopa.ui.presets;
  const max = Dopa.config.storage.maxBoxers;
  assert.ok(P.SENIOR_PLANS.length >= max, `表が ${P.SENIOR_PLANS.length}人（上限 ${max}人に足りない）`);
  const records = plain(P.seniorRecords(max));
  assert.equal(records.length, max);
  const ids = new Set();
  const names = new Set();
  records.forEach((r, i) => {
    const plan = P.SENIOR_PLANS[i];
    assert.ok(Dopa.save.isValid(r), `${i}人目が保存の形として読めない`);
    assert.equal(r.bestTitle, plan.bestTitle, `${i}人目（シード ${plan.seed}）の最高位`);
    assert.equal(r.ending, plan.ending, `${i}人目（シード ${plan.seed}）の引退の形`);
    assert.equal(r.style, plan.style, `${i}人目のスタイル`);
    assert.equal(typeof r.rank, 'string');
    assert.ok(Number.isSafeInteger(r.createdAt), `${i}人目の作成日時`);
    if (i > 0) assert.ok(r.createdAt > records[i - 1].createdAt, '作成日時は先頭ほど古い');
    ids.add(r.id);
    names.add(r.name);
  });
  assert.equal(ids.size, max, '選手の id が重なっている');
  assert.equal(names.size, max, '名前が重なっている（見分けがつかない）');
  // 保存の形を通しても同じ（名鑑 T-216 は Dopa.save.parse で読んだものを出す）
  assert.deepEqual(plain(Dopa.save.parse(Dopa.save.serialize(records)).records), records);
  // 先頭 n 人は、上限の人数のときの先頭 n 人と同じ選手（5人の見本は20人の見本の先頭5人）
  assert.deepEqual(plain(P.seniorRecords(5)), records.slice(0, 5));
  // 写しを返す（受け取った側が書き換えても、次に作るものは変わらない）
  const copy = P.seniorRecords(1);
  copy[0].name = 'x';
  assert.equal(P.seniorRecords(1)[0].name, records[0].name);
  // 何度作っても（別のページで作っても）同じ
  assert.deepEqual(plain(load().ui.presets.seniorRecords(max)), records);
  // 幅：王座経験者・王座なし・8文字の名前・特殊能力5つ・特殊能力なし・マイナス能力・勇退が入っている
  const champion = (r) => Dopa.config.career.titles.some((t) => t.key === r.bestTitle);
  assert.ok(records.some(champion) && records.some((r) => !champion(r)));
  assert.ok(records.some((r) => Array.from(r.name).length === Dopa.config.create.nameMaxLength), '8文字の名前がいない');
  assert.ok(records.some((r) => r.perks.length === Dopa.config.perks.max), '特殊能力が上限の選手がいない');
  assert.ok(records.some((r) => r.perks.length === 0), '特殊能力のない選手がいない');
  assert.ok(records.some((r) => r.perks.some((k) => Dopa.config.perks.minus.some((m) => m.key === k))), 'マイナス能力の選手がいない');
  assert.ok(records.some((r) => r.ending === 'honorable'), '勇退した選手がいない');
});

test('T-206 の見本：seniors は保存0人、three は保存5人で3人を選びかけ、full は保存20人（上限）', () => {
  const Dopa = load();
  const P = Dopa.ui.presets;
  const keys = P.list().map((x) => x.key);
  for (const want of ['seniors', 'seniors:three', 'seniors:full']) assert.ok(keys.includes(want), `${want} の書き付けがない`);
  const max = Dopa.config.storage.maxBoxers;
  const champion = (c) => Dopa.config.career.titles.some((t) => t.key === c.bestTitle);

  const none = P.build('seniors', null, { seed: SEED });
  const v0 = Dopa.engine.view(none.state);
  assert.equal(v0.phase, 'seniors');
  assert.equal(v0.choices.length, 0, '保存0人');
  assert.deepEqual(plain(none.saved), []);
  assert.equal(none.draft, null);
  // weight（既定）の選手が、適性のライト級を選んだところ
  assert.equal(v0.boxer.name, Dopa.engine.view(P.build('weight', null, { seed: SEED }).state).boxer.name);
  assert.equal(v0.boxer.weightClass, 'light');
  // 0人でも先輩なしで進める
  assert.ok(Dopa.engine.actions(none.state).some((a) => a.type === 'chooseSeniors'));
  assert.ok(Dopa.engine.actions(none.state).some((a) => a.type === 'back'));

  const three = P.build('seniors', 'three', { seed: SEED });
  const v3 = Dopa.engine.view(three.state);
  assert.equal(v3.choices.length, 5, '保存5人');
  assert.deepEqual(plain(three.saved), plain(P.seniorRecords(5)), 'data.saved に保存した選手が入る');
  assert.equal(three.draft.ids.length, 3, '3人を選びかけ');
  assert.equal(three.draft.ids.length, Dopa.config.seniors.max, '選べる上限まで選んでいる（ほかは選べない見た目）');
  for (const id of three.draft.ids) assert.ok(v3.choices.some((c) => c.id === id), `選びかけの ${id} が保存にない`);
  const picked = three.draft.ids.map((id) => v3.choices.find((c) => c.id === id));
  assert.ok(picked.some(champion) && picked.some((c) => !champion(c)), '王座経験者と王座なしを選んでいる');
  assert.equal(new Set(picked.map((c) => c.affinity)).size, 3, '相性がばらけている');
  // 選びかけを試しにかけると通り、合計（view.seniorBonus）は0より大きく、相性をかけた和と同じ
  // （M6 の T-608：先輩の合計の上限 totalCap は T-603 で消えた〔D-142 (4)〕。上限以下の検査を、和そのものと同じかの検査に替えた）。
  // 和は config から計算し直す（評価ランクの%〔ジムの看板は +2%〕× 相性の倍率。エンジンの Dopa.senior は使わない）
  const res = Dopa.engine.apply(three.state, { type: 'chooseSeniors', ids: three.draft.ids });
  assert.ok(!res.events.some((e) => e.type === 'rejected'));
  const bonus = Dopa.engine.view(res.state).seniorBonus;
  const S = Dopa.config.seniors;
  const gymFace = Dopa.config.perks.rare.find((p) => p.key === 'gymFace').effect.seniorBonus;
  const expected = picked.reduce((sum, c) => {
    const rate = S.affinity.find((a) => a.key === c.affinity).rate;
    return sum + (S.bonusByRank[c.rank] + (c.perks.includes('gymFace') ? gymFace : 0)) * rate;
  }, 0);
  assert.ok(bonus > 0, `合計 ${bonus}`);
  assert.ok(Math.abs(bonus - Math.round(expected * 1e4) / 1e4) < 1e-9, `合計 ${bonus} が相性をかけた和 ${expected} と違う`);
  // 上限を超える人数は通らない（画面は上限の次を選ばせない）
  const over = Dopa.engine.apply(three.state, { type: 'chooseSeniors', ids: v3.choices.slice(0, Dopa.config.seniors.max + 1).map((c) => c.id) });
  assert.ok(over.events.some((e) => e.type === 'rejected'));

  const full = P.build('seniors', 'full', { seed: SEED });
  const vf = Dopa.engine.view(full.state);
  assert.equal(vf.choices.length, max, `保存 ${max}人（上限）`);
  assert.equal(full.draft, null, '選んでいない');
  assert.ok(vf.choices.some((c) => Array.from(c.name).length === Dopa.config.create.nameMaxLength), '8文字の名前の選手');
  assert.ok(vf.choices.some(champion) && vf.choices.some((c) => !champion(c)), '王座経験者と王座なし');
  // カードに出す戦績は data.saved から引く：view.choices の全員が保存の記録にある
  for (const c of vf.choices) assert.ok(full.saved.some((r) => r.id === c.id), `${c.id} が保存の記録にない`);
});

test('T-206：見本の保存した選手（20人）を作る時間（読み込みのときではなく、見本を開くときに1回だけ作る）', () => {
  const P = load().ui.presets;
  const t0 = process.hrtime.bigint();
  P.seniorRecords();
  const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  const t1 = process.hrtime.bigint();
  P.seniorRecords();
  const again = Number(process.hrtime.bigint() - t1) / 1e6;
  // 時間はこの環境での目安として出すだけ（落とす基準にはしない。速さは環境で変わる）
  console.log(`# 保存した選手20人：初回 ${ms.toFixed(1)}ms、2回目（控え） ${again.toFixed(1)}ms`);
  assert.ok(again <= ms + 50, '2回目も作り直している');
});

// ---- T-207 ジム選択と、序列の発表 ----

test('T-207 の見本：gym は町ジム・金満ジム、special は根性ジム・出稽古ジム、confirm は金満ジムを構え、town-confirm は町・金満・出稽古で金満ジムだけに確認', () => {
  const Dopa = load();
  const P = Dopa.ui.presets;
  const keys = P.list().map((x) => x.key);
  for (const want of ['gym', 'gym:special', 'gym:confirm', 'gym:town-confirm', 'gymrank', 'gymrank:second', 'gymrank:buried']) {
    assert.ok(keys.includes(want), `${want} の書き付けがない`);
  }
  const built = (preset) => P.build('gym', preset, { seed: SEED });
  const of = (view, key) => view.choices.find((c) => c.key === key);

  const g = built(null);
  const vg = Dopa.engine.view(g.state);
  assert.equal(vg.phase, 'gym');
  assert.equal(vg.choices.length, Dopa.config.gymSelect.candidates);
  assert.ok(of(vg, 'town') && of(vg, 'rich'), '町ジムと金満ジムが候補');
  assert.equal(of(vg, 'town').needsConfirm, false, '町ジムに確認は要らない（町ジムがいちばん下）');
  assert.equal(of(vg, 'rich').needsConfirm, true, '金満ジムには確認が要る');
  // 序列があるのは金満ジムだけ（D-195 (1)。町ジムは一律の伸びで、目安がない）
  assert.equal(of(vg, 'town').aceChance, null, '町ジムに目安はない');
  assert.equal(typeof of(vg, 'rich').aceChance, 'number', '序列のある金満ジムに目安');
  assert.equal(g.draft, null);
  // 戻る（先輩選択へ）と、候補の全部を選ぶ操作が出せる
  const acts = Dopa.engine.actions(g.state);
  assert.ok(acts.some((a) => a.type === 'back'));
  for (const c of vg.choices) assert.ok(acts.some((a) => a.type === 'chooseGym' && a.gym === c.key), `${c.key} を選ぶ操作がない`);

  const sp = Dopa.engine.view(built('special').state);
  assert.ok(of(sp, 'spirit') && of(sp, 'nomad'), '根性ジムと出稽古ジムが候補');
  assert.equal(of(sp, 'spirit').stars.training, null);
  assert.equal(of(sp, 'nomad').stars.training, null);
  assert.equal(typeof of(sp, 'spirit').trainingRate, 'number', '根性ジムに、いまの回復力での練習の倍率');

  const cf = built('confirm');
  assert.deepEqual(plain(cf.draft), { armed: 'rich' });
  assert.deepEqual(plain(Dopa.engine.view(cf.state)), plain(vg), 'gym:confirm は gym と同じ状態（構えは画面だけが持つ）');

  const tc = Dopa.engine.view(built('town-confirm').state);
  // 序列があるのは金満ジムだけなので、確認が要るのも金満ジムだけ（D-195 (1)。T-722）
  assert.deepEqual(plain(tc.choices.map((c) => c.key)).sort(), ['nomad', 'rich', 'town'], '町・金満・出稽古が候補');
  assert.deepEqual(plain(tc.choices.filter((c) => c.needsConfirm).map((c) => c.key)), ['rich'], '確認が要るのは金満ジムだけ');
});

test('T-207 の見本：gymrank はエース、second は二番手、buried は埋もれ（序列のある金満ジムの序列の発表。D-195 (1)）', () => {
  const Dopa = load();
  const P = Dopa.ui.presets;
  const gymView = Dopa.engine.view(P.build('gym', null, { seed: SEED }).state);
  const cases = [
    [null, 'ace', 'rich'],
    ['second', 'second', 'rich'],
    ['buried', 'buried', 'rich'],
  ];
  for (const [preset, rank, gym] of cases) {
    const b = P.build('gymrank', preset, { seed: SEED });
    const v = Dopa.engine.view(b.state);
    assert.equal(v.phase, 'rankAnnounce', `gymrank:${preset}`);
    assert.equal(v.current.rank, rank, `gymrank:${preset} の立場`);
    assert.equal(v.gym.rank, rank);
    assert.equal(v.gym.key, gym);
    assert.ok(b.events.some((e) => e.type === 'rankAnnounced' && e.rank === rank), '序列の発表のイベント');
    // 次へで進める（タップなしで進む先がある）。もう戻れない
    const acts = Dopa.engine.actions(b.state);
    assert.ok(acts.some((a) => a.type === 'next'));
    assert.ok(!acts.some((a) => a.type === 'back'));
    // 画面が出す効き方の元（view.gym.trainingRate と config.gymRank の立場）がある
    assert.equal(typeof v.gym.trainingRate, 'number');
    assert.ok(Dopa.config.gymRank[rank], `config.gymRank.${rank}`);
  }
  // gymrank と gymrank:buried は gym と同じ選手（金満ジムを選んだ先。buried は決めた直後、既定は立場が上がった期）
  assert.equal(Dopa.engine.view(P.build('gymrank', null, { seed: SEED }).state).boxer.name, gymView.boxer.name);
  assert.equal(Dopa.engine.view(P.build('gymrank', 'buried', { seed: SEED }).state).boxer.name, gymView.boxer.name);
  // 埋もれだけが「試合が組まれない期」を持つ（画面はあるときだけ出す）
  assert.ok(Dopa.config.gymRank.buried.noFightRate > 0);
  assert.ok(!Dopa.config.gymRank.ace.noFightRate && !Dopa.config.gymRank.second.noFightRate);
});

// 序列の発表の「タップなしで次へ」の待ち時間（src/ui/timing.js。DOM に触らないので node で読める）
test('T-207：待ち時間は src/ui/timing.js の1か所にあり、倍率で短くでき、取り消せる', async () => {
  const sandbox = { console, setTimeout, clearTimeout };
  sandbox.globalThis = sandbox;
  const context = vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'src', 'ui', 'timing.js'), 'utf8'), context, { filename: 'src/ui/timing.js' });
  const T = sandbox.Dopa.ui.timing;
  // T-401 で演出の場面 reels・zone を、T-402 で round・ko を、T-407 で belt・defended を、T-408 で draw・genius・announce・inherit を、
  // T-409 で doctorStop・honor・reveal・rise を足した（docs/api.md 9節「待ち時間」の M4 の表）。T-514 で大一番の予告の段 stakes を足した。
  // T-610 で対戦カードの段 card と必殺技のカットイン skill を足した
  assert.deepEqual(plain(T.names()), ['gymrank', 'practice', 'fight', 'reels', 'zone', 'round', 'ko', 'koLoss', 'belt', 'defended', 'draw', 'genius', 'announce', 'inherit', 'doctorStop', 'honor', 'reveal', 'rise', 'stakes', 'card', 'skill']);
  const full = T.wait('gymrank');
  assert.ok(full > 0, '待ち時間がある');
  assert.throws(() => T.wait('nope'), /知らない場面/);
  T.setScale(0.5);
  assert.equal(T.wait('gymrank'), full / 2);
  assert.throws(() => T.setScale(-1), /倍率/);
  T.setScale(0);
  assert.equal(T.wait('gymrank'), 0);
  let called = 0;
  T.after('gymrank', () => called++);
  const cancel = T.after('gymrank', () => called++);
  cancel();
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(called, 1, '取り消したほうは呼ばれない');
  assert.equal(T.scale(), 0);
});

// T-208：練習の結果を見せる長さ（場面 practice）。動きを減らす設定のときは短く、序列の発表は変えない（完了条件7）
test('T-208：待ち時間の場面 practice は、動きを減らす設定のとき短くなる（gymrank は変わらない）', () => {
  const load = (reduce) => {
    const sandbox = { console, setTimeout, clearTimeout };
    if (reduce !== undefined) sandbox.matchMedia = (q) => ({ matches: reduce && /prefers-reduced-motion:\s*reduce/.test(q) });
    sandbox.globalThis = sandbox;
    const context = vm.createContext(sandbox);
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'src', 'ui', 'timing.js'), 'utf8'), context, { filename: 'src/ui/timing.js' });
    return sandbox.Dopa.ui.timing;
  };
  const none = load();
  const normal = load(false);
  const reduced = load(true);
  assert.equal(none.reduced(), false, 'matchMedia のない所（node）は動きを減らさない');
  assert.equal(normal.reduced(), false);
  assert.equal(reduced.reduced(), true);
  assert.ok(normal.wait('practice') > 0);
  assert.equal(none.wait('practice'), normal.wait('practice'));
  assert.ok(reduced.wait('practice') > 0 && reduced.wait('practice') < normal.wait('practice'), '動きを減らす設定のとき短い');
  assert.equal(reduced.wait('gymrank'), normal.wait('gymrank'), '序列の発表は読む文があるので短くしない');
  // T-211：試合の結果を見せる長さ（場面 fight）も、動きを減らす設定のとき短い
  assert.ok(normal.wait('fight') > 0);
  assert.ok(reduced.wait('fight') > 0 && reduced.wait('fight') < normal.wait('fight'), '試合も動きを減らす設定のとき短い');
  reduced.setScale(0.5);
  assert.equal(reduced.wait('practice'), load(true).wait('practice') / 2, '倍率は短いほうにもかかる');
  // matchMedia が例外を投げても止まらない
  const broken = load(false);
  assert.equal(typeof broken.wait('practice'), 'number');
});

test('T-208 の見本：practice は高1春のスピンの前、stopped はプロの計測が出る期のスピンの直後（大以上の役を含む）', () => {
  const Dopa = load();
  const P = Dopa.ui.presets;
  const reels = (events) => events.filter((e) => e.type === 'reelStopped');
  const tierIndex = (key) => Dopa.config.reel.tiers.findIndex((t) => t.key === key);

  // practice：gymrank と同じ選手が序列の発表から次へ進んだ、高1春のスピンの前
  const a = P.build('practice', null, { seed: SEED });
  const va = Dopa.engine.view(a.state);
  assert.equal(va.phase, 'term');
  assert.equal(va.boxer.term, 0, '高1春');
  assert.equal(va.boxer.label, '高1春');
  assert.equal(va.career.classKey, 'highschool');
  assert.equal(reels(a.events).length, 0, 'スピンの前（リールは止まっていない）');
  assert.ok(va.gym.rank && Dopa.config.gyms.find((g) => g.key === va.gym.key).hasRank, '序列のあるジム（帯に序列が出る）');
  assert.deepEqual(plain(va.career.record), { w: 0, l: 0, d: 0, ko: 0, fights: 0 });
  assert.ok(Dopa.engine.actions(a.state).some((x) => x.type === 'spin'), 'スピンできる');
  assert.equal(a.draft, null, '止まったリールを見せているところではない');
  assert.equal(va.boxer.name, Dopa.engine.view(P.build('gymrank', null, { seed: SEED }).state).boxer.name, 'gymrank と同じ選手');

  // practice:stopped：プロのスピンの直後。7本とも計測の数字があり、大以上・超特大以上・伸びなしを含む
  const b = P.build('practice', 'stopped', { seed: SEED });
  const vb = Dopa.engine.view(b.state);
  assert.equal(vb.phase, 'term', 'スピンのあとも練習の局面（止まる画面ではない）');
  assert.notEqual(vb.career.classKey, 'highschool', 'プロ');
  assert.deepEqual(plain(b.draft), { stopped: true }, '止まったリールを見せているところ（画面だけが持つ）');
  const rs = reels(b.events);
  assert.equal(rs.length, Dopa.config.abilityKeys.length);
  assert.deepEqual(plain(rs.map((r) => r.ability)).sort(), plain(Dopa.config.abilityKeys).slice().sort());
  for (const r of rs) assert.ok(r.metric && typeof r.metric.text === 'string' && r.metric.text.length > 0, `${r.ability} に計測の数字がない`);
  const idx = rs.map((r) => tierIndex(r.tier));
  assert.ok(idx.some((i) => i >= tierIndex(Dopa.config.reel.bigTierFrom)), '大以上の役がある');
  assert.ok(idx.some((i) => i >= tierIndex(Dopa.config.reel.superFrom)), '超特大以上の役がある（！！）');
  assert.ok(idx.includes(0), '伸びなしの役がある');
  assert.ok(rs.some((r) => r.metric.mark), '印のあるリールがある');
  assert.ok(b.events.some((e) => e.type === 'growthDetail' && typeof e.parts.total === 'number'), '伸びの倍率の合計');
  assert.ok(vb.abilities.some((ab) => ab.delta > 0), '能力一覧に前の期からの差');
  // T-209・T-210 の状態を含まない（あとのタスクで帯やリールまわりが変わっても、この見本が巻き込まれにくい）
  assert.equal(vb.career.ranked, false);
  assert.equal(vb.career.title, null);
  assert.ok(vb.career.record.l > 0, '負けがある（無敗の色にならない）');
  assert.equal(vb.boxer.agingLabel, null);
  assert.equal(vb.zone.active, false);
  assert.equal(vb.condition.injury, null);
});

test('T-209 の見本：ranker・champion・undefeated・decline・hurt が狙った帯の状態に届く（本物のエンジンで、シードと操作の並びから）', () => {
  const Dopa = load();
  const P = Dopa.ui.presets;
  const reels = (events) => events.filter((e) => e.type === 'reelStopped');
  const keys = P.list().map((x) => x.key);
  for (const want of ['practice:ranker', 'practice:champion', 'practice:undefeated', 'practice:decline', 'practice:hurt']) {
    assert.ok(keys.includes(want), `${want} の書き付けがない`);
  }
  const open = (name) => {
    const b = P.build('practice', name, { seed: SEED });
    const v = Dopa.engine.view(b.state);
    const actions = plain(Dopa.engine.actions(b.state));
    // どれも練習の局面で、最後の操作がスピン（前の期の結果がリールに残っている）。T-210 の状態は含まない
    assert.equal(v.phase, 'term', `${name}：練習の局面`);
    assert.equal(reels(b.events).length, Dopa.config.abilityKeys.length, `${name}：前の期のリールが残っている`);
    assert.ok(actions.some((a) => a.type === 'spin'), `${name}：スピンできる`);
    assert.equal(v.zone.active, false, `${name}：ドパゾーンではない（T-210）`);
    assert.equal(v.condition.noFight, null, `${name}：試合なしの期ではない（T-210）`);
    assert.ok(!b.events.some((e) => e.type === 'gymLottery'), `${name}：当たり年ではない（T-210）`);
    assert.notEqual(v.career.classKey, 'highschool', `${name}：プロ`);
    return { b, v, actions, quit: actions.some((a) => a.type === 'quit') };
  };

  // ranker：負けのある国内ランカー。スピンの前。順位と、KO と連勝が帯に出る。自分でやめられる
  const r = open('ranker');
  assert.equal(r.b.draft, null, 'ranker はスピンの前');
  assert.equal(r.v.career.ranked, true);
  assert.equal(r.v.career.title, null);
  assert.ok(r.v.career.ranking > 0, '順位がある');
  assert.ok(r.v.career.record.l > 0 && r.v.career.record.ko > 0, '負けがあり、KO がある');
  assert.ok(r.v.career.streak > 1, '連勝が出る');
  assert.ok(Dopa.config.career.ranking.stages.slice(1, 3).includes(r.v.progress.stage), '距離の段階が「ランカー」か「挑戦圏」');
  assert.equal(r.v.boxer.agingLabel, null);
  assert.equal(r.v.condition.injury, null);
  assert.ok(r.quit, 'ranker は自分でやめられる（quit がある）');

  // champion：王座を保持している（防衛1回以上、負けがある＝無敗の色ではない）
  const c = open('champion');
  assert.equal(c.b.draft, null);
  assert.ok(c.v.career.title && c.v.career.titleLabel && c.v.boxer.weightClassLabel, '王座名と階級名');
  assert.ok(c.v.career.defenses > 0, '防衛の回数');
  assert.ok(c.v.career.record.l > 0, '負けがある');
  assert.equal(c.v.progress.stage, '王者', '距離の段階が「王者」（view.progress のまま）');
  assert.equal(c.v.boxer.agingLabel, null);
  assert.equal(c.v.condition.injury, null);

  // undefeated：5戦以上して無敗のプロ。連勝が出る
  const u = open('undefeated');
  assert.equal(u.b.draft, null);
  const ur = u.v.career.record;
  assert.equal(ur.l, 0, '負けがない');
  assert.ok(ur.w + ur.d >= 5, '5戦以上');
  assert.ok(u.v.career.streak > 1, '連勝が出る');
  assert.equal(u.v.career.title, null);
  assert.equal(u.v.condition.injury, null);
  assert.ok(r.v.career.record.l > 0, 'ranker とは帯の色が違う（ranker は負けがある）');

  // decline：劣化が始まった選手のスピンの直後。年齢の印と、下がった能力
  const d = open('decline');
  assert.deepEqual(plain(d.b.draft), { stopped: true }, 'decline はスピンの直後（止まったリール）');
  assert.ok(d.v.boxer.agingLabel, '年齢の印（「ピークを過ぎた」か「下り坂」）');
  assert.ok(d.b.events.some((e) => e.type === 'declined'), 'この期に劣化した');
  assert.ok(d.v.abilities.some((ab) => ab.delta < 0), '下がった能力がある');
  assert.equal(d.v.condition.injury, null);

  // hurt：軽い怪我の次の期、スピンの前。怪我の言い方と練習の倍率は view.condition.injury
  const h = open('hurt');
  assert.equal(h.b.draft, null);
  assert.equal(h.v.condition.injury && h.v.condition.injury.severity, 'light', '軽い怪我');
  const lightDef = Dopa.config.injury.severity.find((x) => x.key === 'light');
  assert.equal(h.v.condition.injury.label, lightDef.label, '重さの言い方（config.injury.severity の label）');
  assert.ok(h.v.condition.injury.trainingRate < 1, '今期の練習が下がる');
  assert.ok(h.b.events.some((e) => e.type === 'injury' && e.severity === 'light'), '前の期（この見本の最後のスピン）で軽い怪我');
  assert.equal(h.v.career.title, null);
  assert.equal(h.v.boxer.agingLabel, null);

  // 5つの見本は別の選手（シードが違う）
  const names = [r, c, u, d, h].map((x) => x.v.boxer.name + '/' + x.v.boxer.label);
  assert.equal(new Set(names).size, 5);
});

test('T-210 の見本：buried・zone・detail・detail-hidden・nofight・lottery・crowded が狙ったリールまわりの状態に届く（本物のエンジンで、シードと操作の並びから）', () => {
  const Dopa = load();
  const P = Dopa.ui.presets;
  const C = Dopa.config;
  const reels = (events) => events.filter((e) => e.type === 'reelStopped');
  const find = (events, type) => events.find((e) => e.type === type) || null;
  const keys = P.list().map((x) => x.key);
  for (const want of ['practice:buried', 'practice:zone', 'practice:detail', 'practice:detail-hidden', 'practice:nofight', 'practice:lottery', 'practice:crowded']) {
    assert.ok(keys.includes(want), `${want} の書き付けがない`);
  }
  const open = (name) => {
    const b = P.build('practice', name, { seed: SEED });
    const v = Dopa.engine.view(b.state);
    assert.equal(v.phase, 'term', `${name}：練習の局面`);
    assert.ok(Dopa.engine.actions(b.state).some((a) => a.type === 'spin'), `${name}：スピンできる`);
    return { b, v, ev: b.events, actions: plain(Dopa.engine.actions(b.state)) };
  };
  const spun = (x, name) => {
    assert.equal(reels(x.ev).length, C.abilityKeys.length, `${name}：リール7本の結果がある`);
    assert.ok(find(x.ev, 'growthDetail'), `${name}：伸びの内訳がある`);
  };

  // buried：埋もれの期のスピンの直後。7本とも計測の数字がなく、指標名の欄は config の「自主練」、役の格の名前がある。試合は組まれた
  const bu = open('buried');
  spun(bu, 'buried');
  assert.deepEqual(plain(bu.b.draft), { stopped: true });
  assert.equal(bu.v.gym.rank, 'buried', '埋もれ');
  for (const r of reels(bu.ev)) {
    assert.equal(r.metric.text, null, `${r.ability} に計測の数字がある`);
    assert.equal(r.metric.label, C.reelMetrics.noMetricLabel);
    assert.equal(r.metric.tierLabel, C.reel.tiers.find((t) => t.key === r.tier).label);
  }
  assert.ok(reels(bu.ev).some((r) => r.metric.mark), '印（！）のあるリールがある');
  assert.notEqual(find(bu.ev, 'fightResult').result, 'noFight', '試合は組まれた（試合なしの知らせと混ざらない）');
  assert.equal(bu.v.zone.active, false);
  assert.equal(find(bu.ev, 'gymLottery'), null);

  // zone：ドパゾーン中のスピンの直後。計測は出ている。当たり年・試合なし・怪我・無敗の色は含まない
  const z = open('zone');
  spun(z, 'zone');
  assert.deepEqual(plain(z.b.draft), { stopped: true });
  assert.equal(z.v.zone.active, true);
  assert.ok(z.v.zone.terms >= 1);
  assert.ok(reels(z.ev).every((r) => r.metric.text !== null), '計測が出ている');
  assert.equal(find(z.ev, 'gymLottery'), null);
  assert.notEqual(find(z.ev, 'fightResult').result, 'noFight');
  assert.equal(z.v.condition.injury, null);
  assert.ok(z.v.career.record.l > 0, '負けがある（無敗の帯の色にならない）');

  // detail：内訳を開いたところ（画面だけの状態 draft.detail）。成長型が判明したプロで、1.0 でない倍率が5つ以上
  const d = open('detail');
  spun(d, 'detail');
  assert.deepEqual(plain(d.b.draft), { detail: true });
  assert.notEqual(d.v.career.classKey, 'highschool', 'プロ');
  assert.ok(d.v.boxer.growthType, '成長型が判明している');
  const parts = find(d.ev, 'growthDetail').parts;
  assert.ok(Object.keys(parts).filter((k) => k !== 'total' && parts[k] !== 1).length >= 5, '1.0 でない倍率が5つ以上');
  assert.notEqual(parts.mode, 1, 'モードの行がある（接待）');
  assert.ok(d.actions.some((a) => a.type === 'quit'), 'スピンの前の画面（自分でやめるも出る）');

  // detail-hidden：成長型が判明する前（高校）に内訳を開いたところ。practice と同じ選手
  const h = open('detail-hidden');
  spun(h, 'detail-hidden');
  assert.deepEqual(plain(h.b.draft), { detail: true });
  assert.equal(h.v.career.classKey, 'highschool');
  assert.equal(h.v.boxer.growthType, null, '成長型は伏せてある');
  assert.equal(h.v.boxer.name, Dopa.engine.view(P.build('practice', null, { seed: SEED }).state).boxer.name, 'practice と同じ選手');

  // nofight：試合が組まれなかった期のスピンの直後（理由は重い怪我）
  const n = open('nofight');
  spun(n, 'nofight');
  assert.deepEqual(plain(n.b.draft), { stopped: true });
  const nf = find(n.ev, 'fightResult');
  assert.equal(nf.result, 'noFight');
  assert.equal(nf.reason, 'injury');
  assert.ok(C.injury.severity.some((s) => s.noFight), '試合のなくなる怪我の重さが config にある（理由の言い方）');
  assert.equal(n.v.zone.active, false);
  assert.equal(find(n.ev, 'gymLottery'), null);

  // lottery：出稽古ジムの大当たりの期のスピンの直後
  const l = open('lottery');
  spun(l, 'lottery');
  assert.deepEqual(plain(l.b.draft), { stopped: true });
  const lot = find(l.ev, 'gymLottery');
  assert.ok(lot, '当たり年の抽選がある');
  assert.equal(lot.key, 'jackpot', '大当たり');
  assert.ok(lot.training > 1 && typeof lot.label === 'string' && lot.label.length > 0);
  // T-223：短い言い方（tag）は config の出稽古ジムの抽選の行と同じ。合計（「伸び×」）が1を超える期（D-063 (3)）
  const nomad = C.gyms.find((g) => g.key === 'nomad');
  assert.equal(lot.tag, nomad.lottery.find((x) => x.key === 'jackpot').tag, '短い言い方（大当たり）');
  assert.ok(find(l.ev, 'growthDetail').parts.total > 1, '合計が1を超える');
  assert.equal(l.v.gym.key, 'nomad');
  assert.notEqual(find(l.ev, 'fightResult').result, 'noFight');

  // crowded：帯と知らせがいちばん多い状態（王座・年齢の印・自分でやめる・重い怪我の次の期の怪我と試合なし・ドパゾーン）。スピンの前
  const c = open('crowded');
  assert.equal(c.b.draft, null);
  assert.ok(c.v.career.title && c.v.boxer.agingLabel, '王座と年齢の印');
  assert.equal(c.v.condition.injury && c.v.condition.injury.severity, 'mid', '重い怪我の次の期');
  assert.equal(c.v.condition.noFight, 'injury', '今期は試合なし');
  assert.equal(c.v.zone.active, true);
  assert.ok(c.actions.some((a) => a.type === 'quit'), '自分でやめるが出る');
});

test('T-223 の見本：detail-extra が、内訳に添える行（ドパゾーンと80以上の半減）の出る期に届く（本物のエンジンで、シードと操作の並びから）', () => {
  const Dopa = load();
  const P = Dopa.ui.presets;
  const C = Dopa.config;
  assert.ok(P.list().map((x) => x.key).includes('practice:detail-extra'), 'practice:detail-extra の書き付けがない');
  const b = P.build('practice', 'detail-extra', { seed: SEED });
  const v = Dopa.engine.view(b.state);
  const ev = b.events;
  const reels = ev.filter((e) => e.type === 'reelStopped');
  assert.equal(v.phase, 'term', '練習の局面');
  assert.deepEqual(plain(b.draft), { detail: true }, '内訳を開いたところ（画面だけの状態 draft.detail）。スピンの前');
  assert.equal(reels.length, C.abilityKeys.length, 'リール7本の結果がある');
  const detail = ev.find((e) => e.type === 'growthDetail');
  assert.ok(detail, '伸びの内訳がある');
  // 添えの行が2つとも出る：その期にドパゾーンの中で、80以上の半減がかかったリールがある（docs/api.md 7節 E15）
  assert.ok(ev.some((e) => e.type === 'zoneEnter' || e.type === 'zoneContinue'), 'その期にドパゾーンの中（zone の行が出る）');
  assert.ok(reels.some((r) => r.halved), '80以上の半減がかかったリールがある（halved の行が出る）');
  assert.deepEqual(plain(C.growthExtras.map((x) => x.key)), ['zone', 'halved'], '添えの行は config.growthExtras の2行');
  // 倍率の行も出る（成長型が判明したプロ。1.0 でない倍率が3つ以上）
  assert.notEqual(v.career.classKey, 'highschool', 'プロ');
  assert.ok(v.boxer.growthType, '成長型が判明している');
  const parts = detail.parts;
  assert.ok(Object.keys(parts).filter((k) => k !== 'total' && parts[k] !== 1).length >= 3, '1.0 でない倍率が3つ以上');
  // ほかの知らせは含まない（内訳の見た目だけを見る見本）
  assert.equal(ev.find((e) => e.type === 'gymLottery'), undefined, '当たり年ではない');
  assert.equal(v.condition.injury, null);
  assert.equal(v.condition.noFight, null);
  assert.equal(v.career.title, null);
  assert.equal(v.boxer.agingLabel, null);
});

test('T-211 の見本：fight・amateur・ko-loss・title-win・defense が狙った試合に届く（本物のエンジンで、シードと操作の並びから。最後の操作は spin）', () => {
  const Dopa = load();
  const P = Dopa.ui.presets;
  const C = Dopa.config;
  const keys = P.list().map((x) => x.key);
  for (const want of ['fight', 'fight:amateur', 'fight:ko-loss', 'fight:title-win', 'fight:defense']) assert.ok(keys.includes(want), `${want} の書き付けがない`);
  const titleFights = C.career.titles.map((t) => t.fight);
  const get = (preset) => {
    const b = P.build('fight', preset, { seed: SEED });
    const ev = b.events;
    const one = (t) => ev.filter((e) => e.type === t);
    assert.equal(one('fightStarted').length, 1, `${preset || 'fight'}：その期に試合が1つ`);
    assert.equal(one('fightResult').length, 1, `${preset || 'fight'}：結果が1つ`);
    assert.equal(b.draft, null, `${preset || 'fight'}：画面だけの状態はない`);
    // 試合の画面は spin が返したイベントから出す：最後の操作が spin（リール7本の結果と伸びの内訳がある）
    assert.equal(one('reelStopped').length, C.abilityKeys.length, `${preset || 'fight'}：最後の操作が spin`);
    return { v: Dopa.engine.view(b.state), ev, s: one('fightStarted')[0], r: one('fightResult')[0], rounds: one('fightRound'), one };
  };

  // fight（既定）：プロのふつうの試合（6回戦）に判定勝ち。相手（名前・スタイル・強さの言い方）とラウンドの行がある
  const f = get(null);
  assert.equal(f.s.kind, 'b6');
  assert.equal(f.s.titleAtStake, null, '王座は懸かっていない');
  assert.equal(f.r.result, 'decisionWin');
  assert.equal(f.rounds.length, f.s.rounds, '判定なので予定のラウンドまで行がある');
  assert.ok(f.s.opponent && f.s.opponent.name && f.s.opponent.styleLabel, '相手の名前とスタイル');
  assert.ok(C.fight.strengthBands.some((b) => b.label === f.s.opponent.strength), '強さは config.fight.strengthBands の言い方');
  assert.ok(f.rounds.some((x) => x.own.down || x.opponent.down), 'ダウンのあるラウンドがある');
  assert.ok(!titleFights.includes(f.s.kind), '王座に挑む試合ではない（自動で進む）');

  // amateur：アマの大会で全国ベスト8（ライセンスの段）。相手とラウンドの行はない
  const a = get('amateur');
  assert.equal(a.s.kind, 'amateur');
  assert.equal(a.s.opponent, null, '相手はいない');
  assert.equal(a.rounds.length, 0, 'ラウンドの行はない');
  assert.ok(C.amateur.tournaments.some((t) => t.label === a.s.label), '大会名は config.amateur.tournaments のどれか');
  assert.equal(a.r.result, 'nationalBest8');
  assert.equal(C.amateur.stages[a.r.stage].key, a.r.result, '段の番号と結果のキーが合う');
  assert.ok(a.r.license && C.amateur.stages[a.r.stage].license, 'ライセンスの付く段で、ライセンスがある');

  // ko-loss：ランカーが王座の懸からない試合で KO負けか TKO負け、ランキングが下がった
  const k = get('ko-loss');
  assert.ok(['koLoss', 'tkoLoss'].includes(k.r.result), `KO負けか TKO負け（${k.r.result}）`);
  assert.equal(k.s.titleAtStake, null);
  assert.ok(k.r.rankDelta < 0, 'ランキングが下がった');
  assert.ok(k.r.rankAfter > 0 && k.v.career.ranked, 'ランカーのまま');
  assert.equal(k.rounds.length, k.r.rounds, '終わったラウンドまで行がある');
  assert.ok(k.r.rounds < k.s.rounds, '予定より前に終わった');

  // title-win：国内王座戦に勝った（王座に挑む試合なので止まる）
  const t = get('title-win');
  assert.equal(t.s.kind, C.career.titles[0].fight, '国内王座戦');
  assert.ok(titleFights.includes(t.s.kind), '王座に挑む試合');
  assert.equal(t.s.titleAtStake, C.career.titles[0].key);
  assert.equal(t.one('titleWon').length, 1, '王座を獲った');
  assert.ok(/Win$/.test(t.r.result));
  assert.equal(t.v.career.title, C.career.titles[0].key, '試合のあと王者');

  // defense：防衛戦に12Rの判定で勝った（行がいちばん多い）。3度目以上の防衛
  const d = get('defense');
  assert.equal(d.s.kind, 'defense');
  assert.ok(!titleFights.includes(d.s.kind), '防衛戦は王座に挑む試合ではない（自動で進む）');
  assert.ok(d.s.titleAtStake, '王座が懸かっている');
  assert.equal(d.r.result, 'decisionWin');
  assert.equal(d.rounds.length, 12, 'ラウンドの行が12本');
  const def = d.one('titleDefended');
  assert.equal(def.length, 1, '防衛した');
  assert.ok(def[0].defenses >= 3, `3度目以上の防衛（${def[0].defenses}）`);
  const most = Math.max(...['fight', 'amateur', 'ko-loss', 'title-win'].map((p) => get(p === 'fight' ? null : p).rounds.length));
  assert.ok(d.rounds.length >= most, '行がいちばん多い見本');
});

test('T-211：試合のない期の spin には fightStarted がない（practice は試合の画面を挟まない）', () => {
  const Dopa = load();
  const P = Dopa.ui.presets;
  const b = P.build('practice', 'nofight', { seed: SEED });
  assert.equal(b.events.filter((e) => e.type === 'fightStarted').length, 0, '試合なしの期に fightStarted がある');
  assert.equal(b.events.find((e) => e.type === 'fightResult').result, 'noFight');
});

test('T-212 の見本：protest・exempt・fail、promote・ranked・challenge、milestone・many が狙った知らせに届く（本物のエンジンで、シードと操作の並びから）', () => {
  const Dopa = load();
  const P = Dopa.ui.presets;
  const C = Dopa.config;
  const keys = P.list().map((x) => x.key);
  const all = ['protest', 'protest:exempt', 'protest:fail', 'promote', 'promote:ranked', 'promote:challenge', 'milestone', 'milestone:many'];
  for (const want of all) assert.ok(keys.includes(want), `${want} の書き付けがない`);
  const get = (screen, preset) => {
    const b = P.build(screen, preset, { seed: SEED });
    assert.equal(b.draft, null, `${screen}:${preset}：画面だけの状態はない`);
    const v = Dopa.engine.view(b.state);
    return { b, v, c: v.current, actions: Dopa.engine.actions(b.state) };
  };
  const has = (actions, test) => actions.some(test);

  // protest：受けて合格。C級（4回戦）から。聞かれていないので操作は next だけ
  let x = get('protest', null);
  assert.equal(x.v.phase, 'proTest');
  assert.equal(x.c.passed, true);
  assert.equal(x.c.exempt, false);
  assert.equal(x.c.startClass, C.career.classes[0].key, 'C級から');
  assert.deepEqual(plain(x.actions), [{ type: 'next' }]);

  // protest:exempt：アマの実績（全国優勝）で免除。B級（6回戦）から
  x = get('protest', 'exempt');
  assert.equal(x.c.passed, true);
  assert.equal(x.c.exempt, true);
  assert.equal(x.c.license, 'classB');
  assert.equal(x.c.startClass, 'b');
  assert.ok(C.career.classes.some((k) => k.key === x.c.startClass), '始まる級が config にある');

  // protest:fail：1回目の不合格で、もう一度受けるかを聞かれている（answer の yes・no）
  x = get('protest', 'fail');
  assert.equal(x.c.passed, false);
  assert.equal(x.c.ask, true);
  assert.equal(x.c.attempts, 1);
  assert.equal(x.c.maxAttempts, C.career.proTest.maxAttempts);
  assert.ok(has(x.actions, (a) => a.type === 'answer' && a.yes === true) && has(x.actions, (a) => a.type === 'answer' && a.yes === false), 'answer の yes・no がある');
  // もう一度受けた先は次の期（試合なしの理由が再受験）、あきらめた先は結果カード（プロテストに通らなかった）
  const yes = Dopa.engine.apply(x.b.state, { type: 'answer', yes: true });
  assert.equal(yes.state.phase, 'term');
  assert.equal(Dopa.engine.view(yes.state).condition.noFight, 'retake');
  assert.ok(C.career.noFightLabels.retake, '再受験の言い方が config にある');
  const no = Dopa.engine.apply(x.b.state, { type: 'answer', yes: false });
  assert.equal(no.state.phase, 'result');
  assert.equal(no.state.ending, 'proTestFailed');
  assert.ok(C.career.endings.some((e) => e.key === 'proTestFailed'), '引退の形が config にある');

  // promote：C級 → B級
  x = get('promote', null);
  assert.equal(x.v.phase, 'promote');
  assert.deepEqual(plain(x.c), { kind: 'class', from: 'c', to: 'b' });
  assert.deepEqual(plain(x.actions), [{ type: 'next' }]);

  // promote:ranked：国内ランカー入り（10位から）
  x = get('promote', 'ranked');
  assert.equal(x.c.kind, 'ranked');
  assert.equal(x.c.rankPos, C.career.ranking.entryPosition);
  assert.equal(x.v.career.ranked, true);
  assert.ok(C.career.belowTitleLabels.ranked, '国内ランカーの言い方が config にある');

  // promote:challenge：国内王座への挑戦の声。次の期の試合は国内王座戦（王座の fight が config.fight.kinds にある）
  x = get('promote', 'challenge');
  assert.equal(x.c.kind, 'challenge');
  assert.equal(x.c.title, C.career.titles[0].key);
  assert.ok(C.fight.kinds.some((k) => k.key === C.career.titles[0].fight), '国内王座戦が config.fight.kinds にある');
  assert.ok(x.b.events.some((e) => e.type === 'challengeOffered'), '挑戦の声のイベントがある');

  // milestone：プロテスト合格の成長型の判明だけ（1件）
  x = get('milestone', null);
  assert.equal(x.v.phase, 'milestone');
  assert.equal(x.c.at, 'proTestPass');
  assert.ok(C.growthTypes.some((g) => g.key === x.c.growthType), '成長型が config にある');
  assert.equal(x.c.overcome.length + x.c.gained.length + x.c.inherited.length, 0, '克服・開眼・継承はない');
  assert.equal(x.v.boxer.growthType, x.c.growthType, '成長型が判明している');

  // milestone:many：先輩3人を連れた選手。克服・開眼・継承（先輩の名前つき）がそろい、3件以上
  x = get('milestone', 'many');
  const saved = x.b.saved;
  assert.equal(saved.length, 5, '保存した選手5人');
  assert.equal(x.v.seniors.length, 3, '先輩3人');
  assert.ok(x.c.overcome.length >= 1 && x.c.gained.length >= 1 && x.c.inherited.length >= 1, '克服・開眼・継承がそろう');
  const count = x.c.overcome.length + x.c.gained.length + x.c.inherited.length + (x.c.growthType ? 1 : 0);
  assert.ok(count >= 3, `3件以上（${count}）`);
  for (const k of x.c.overcome) assert.ok(C.perks.minus.some((p) => p.key === k), `克服したのはマイナス能力（${k}）`);
  for (const r of x.c.inherited) {
    const senior = saved.find((s) => s.id === r.seniorId);
    assert.ok(senior, `継承の先輩 ${r.seniorId} が保存した選手にいる`);
    assert.equal(r.from, senior.name, '継承の先輩の名前は保存した選手の名前');
    assert.ok(x.v.seniors.some((s) => s.id === r.seniorId), '継承の先輩は連れた先輩');
  }
  // 件数がいちばん多い見本（既定の milestone は1件）
  assert.ok(count > 1, '件数がいちばん多い見本');
});

test('T-213 の見本：injury は重い怪我の知らせ、stop は KO負けのあとのドクターストップ、transfer:rich はプロ転向の移籍の話（本物のエンジンで、シードと操作の並びから）', () => {
  const Dopa = load();
  const P = Dopa.ui.presets;
  const C = Dopa.config;
  const keys = P.list().map((x) => x.key);
  for (const want of ['injury', 'injury:stop', 'transfer:rich']) assert.ok(keys.includes(want), `${want} の書き付けがない`);
  const get = (screen, preset) => {
    const b = P.build(screen, preset, { seed: SEED });
    assert.equal(b.draft, null, `${screen}:${preset}：画面だけの状態はない`);
    const v = Dopa.engine.view(b.state);
    return { b, v, c: v.current, actions: plain(Dopa.engine.actions(b.state)) };
  };

  // injury：重い怪我（mid）の知らせ。プロのランカーで王座がなく、次の期は試合がない。言い方は config の label（部位の言い方は note にだけある）
  let x = get('injury', null);
  assert.equal(x.v.phase, 'injury');
  assert.equal(x.c.severity, 'mid');
  const mid = C.injury.severity.find((r) => r.key === 'mid');
  assert.equal(x.c.label, mid.label, '言い方は config.injury.severity の label');
  assert.equal(x.c.label, '重い怪我');
  assert.notEqual(x.c.note, x.c.label, '部位の言い方（note）は label と別');
  assert.notEqual(x.v.career.classKey, 'highschool');
  assert.equal(x.v.career.ranked, true);
  assert.equal(x.v.career.title, null);
  assert.equal(x.v.condition.noFight, 'injury', '次の期は試合がない');
  assert.equal(x.v.condition.injury.trainingRate, mid.trainingRate, '次の期の練習の伸びは config の重い怪我の倍率');
  assert.ok(mid.rankDelta < 0, '重い怪我はランキングが下がる（config）');
  assert.deepEqual(x.actions, [{ type: 'next' }]);
  assert.equal(Dopa.ui.game.doctorStop(x.b.events), null, '重い怪我はドクターストップではない');

  // injury:stop：ドクターストップ。局面 injury に入らずに引退する（局面は result）。KO負けの試合のあとに出た
  x = get('injury', 'stop');
  assert.equal(x.v.phase, 'result');
  assert.equal(x.v.ending, 'doctorStop');
  const stop = Dopa.ui.game.doctorStop(x.b.events);
  assert.ok(stop, 'イベントにドクターストップがある（game.doctorStop）');
  assert.equal(stop.severity, 'severe');
  assert.equal(stop.label, C.injury.severity.find((r) => r.key === 'severe').label);
  assert.equal(stop.label, 'ドクターストップ');
  assert.equal(stop.at, 'fight', '試合のあと');
  assert.equal(x.b.events.find((e) => e.type === 'fightResult').result, 'koLoss');
  assert.ok(x.b.events.some((e) => e.type === 'fightStarted'), '試合の画面を経てから怪我の知らせに寄り道する期');
  const retired = x.b.events.find((e) => e.type === 'retired');
  assert.ok(retired && retired.ending === 'doctorStop' && retired.saved === false, '名鑑に残らない引退');
  assert.equal(C.career.endings.find((e) => e.key === 'doctorStop').saved, false);

  // transfer:rich：プロ転向のときの移籍の話。誘ってきたのは序列のある金満ジム。answer の yes・no がある
  x = get('transfer', 'rich');
  assert.equal(x.v.phase, 'transfer');
  assert.equal(x.c.at, 'proDebut');
  assert.equal(x.c.gym, 'rich');
  const def = C.gyms.find((g) => g.key === x.c.gym);
  assert.equal(x.c.label, def.label);
  assert.ok(x.c.name, '誘ってきたジムの名前がある');
  assert.equal(def.hasRank, true, '序列のあるジム（序列が決め直しになる）');
  assert.notEqual(x.v.gym.key, x.c.gym, 'いまのジムとは別のジム');
  assert.deepEqual(x.actions, [{ type: 'answer', yes: true }, { type: 'answer', yes: false }]);
  // 断る（answer no）と、ジムは変わらない。移籍する（answer yes）と、誘ってきたジムに移り、次の期の練習に移籍の倍率がかかる
  const no = Dopa.engine.apply(x.b.state, { type: 'answer', yes: false });
  assert.equal(no.state.gym.key, x.v.gym.key);
  const yes = Dopa.engine.apply(x.b.state, { type: 'answer', yes: true });
  assert.equal(Dopa.engine.view(yes.state).gym.key, x.c.gym);
  assert.ok(yes.events.some((e) => e.type === 'transferred'));
  assert.equal(Dopa.engine.view(yes.state).condition.transfer.trainingRate, C.gymTransfer.trainingRate);
});

test('T-729 の見本：transfer は移るのがおすすめ、transfer:stay は残るのがおすすめ、transfer:spirit は A級への昇格のとき（本物のエンジンで）', () => {
  const Dopa = load();
  const P = Dopa.ui.presets;
  const WANT = [
    [null, 'proDebut', 'spirit', 'offer'],
    ['spirit', 'classA', 'spirit', null],
    ['stay', 'classA', 'science', 'now'],
    ['rich', 'proDebut', 'rich', null],
  ];
  for (const [preset, at, gym, advice] of WANT) {
    assert.ok(P.list().some((x) => x.key === 'transfer' + (preset ? ':' + preset : '')), `transfer:${preset} の書き付けがない`);
    for (const longName of [false, true]) {
      const b = P.build('transfer', preset, { seed: SEED, longName });
      assert.equal(b.draft, null, '画面だけの状態はない');
      const v = Dopa.engine.view(b.state);
      assert.equal(v.phase, 'transfer');
      assert.equal(v.current.at, at);
      assert.equal(v.current.gym, gym);
      assert.equal(v.gym.key, 'town');
      assert.deepEqual(plain(Dopa.engine.actions(b.state)), [{ type: 'answer', yes: true }, { type: 'answer', yes: false }]);
      if (longName || !advice) continue;
      const job = Dopa.engine.forecast(b.state);
      job.run(job.total);
      assert.equal(job.view().advice.key, advice, `transfer:${preset} のおすすめ`);
      if (!preset) assert.equal(job.view().rows.length, Dopa.config.gymTransfer.forecast.rows.length, '既定の見本は、見込みの行が全部出る');
    }
  }
});

test('T-213：game.doctorStop はイベントにある事実（injury の effect が retire）だけを見る', () => {
  const Dopa = load();
  const g = Dopa.ui.game;
  assert.equal(g.doctorStop([]), null);
  assert.equal(g.doctorStop(undefined), null);
  assert.equal(g.doctorStop([{ type: 'injury', severity: 'mid', effect: 'noFight' }]), null);
  const ev = { type: 'injury', severity: 'severe', effect: 'retire' };
  assert.equal(g.doctorStop([{ type: 'fightResult' }, ev, { type: 'retired' }]), ev);
});

test('T-225 の見本：injury:training は練習中の重い怪我（順位が動かない）、protest:last は3回目の不合格（本物のエンジンで、シードと操作の並びから）', () => {
  const Dopa = load();
  const P = Dopa.ui.presets;
  const C = Dopa.config;
  const keys = P.list().map((x) => x.key);
  for (const want of ['injury:training', 'protest:last']) assert.ok(keys.includes(want), `${want} の書き付けがない`);
  for (const longName of [false, true]) {
    const get = (screen, preset) => {
      const b = P.build(screen, preset, { seed: SEED, longName });
      assert.equal(b.draft, null, `${screen}:${preset}：画面だけの状態はない`);
      const v = Dopa.engine.view(b.state);
      return { b, v, c: v.current, actions: plain(Dopa.engine.actions(b.state)) };
    };

    // injury:training：練習中（at が training）の重い怪我。10位のランカーで、下がれないので順位は動かない（rankDelta が0）
    let x = get('injury', 'training');
    assert.equal(x.v.phase, 'injury');
    assert.equal(x.c.severity, 'mid');
    assert.equal(x.c.label, C.injury.severity.find((r) => r.key === 'mid').label);
    assert.equal(x.c.at, 'training', '練習中の怪我');
    assert.equal(x.c.rankDelta, 0, '順位は動かない（ランキングの行が出ない形）');
    assert.equal(x.v.career.ranked, true);
    assert.equal(x.v.career.title, null);
    assert.equal(x.c.rankAfter, x.v.career.ranking, '動いたあとの順位はいまの順位のまま');
    assert.equal(x.v.condition.noFight, 'injury', '次の期は試合がない');
    assert.deepEqual(x.actions, [{ type: 'next' }]);
    assert.equal(Dopa.ui.game.doctorStop(x.b.events), null, 'ドクターストップではない');
    const ev = x.b.events.find((e) => e.type === 'injury');
    assert.ok(ev && ev.at === 'training' && ev.effect === 'noFight', 'この期のイベントに練習中の重い怪我がある');
    // injury（試合のあと）とは導入の文の出し分けが違う。injury は順位が動く（rankDelta が負）
    const fight = get('injury', null);
    assert.equal(fight.c.at, 'fight');
    assert.ok(fight.c.rankDelta < 0, 'injury は順位が下がる');

    // protest:last：3回目の不合格。聞かれていない（ask が偽）、受けた回数は上限、操作は next だけ
    x = get('protest', 'last');
    assert.equal(x.v.phase, 'proTest');
    assert.equal(x.c.passed, false);
    assert.equal(x.c.ask, false);
    assert.equal(x.c.attempts, x.c.maxAttempts);
    assert.equal(x.c.maxAttempts, C.career.proTest.maxAttempts);
    assert.deepEqual(x.actions, [{ type: 'next' }]);
    assert.equal(x.v.ending, null, 'まだ引退していない');
    assert.ok(!x.b.events.some((e) => e.type === 'retired'), '3回目に落ちた期のイベントに retired はない（E26）');
    assert.ok(!x.b.events.some((e) => e.type === 'injury'), '怪我は重ならない');
    // next の先は結果カード（局面 result）。引退の形はプロテストに通らなかった（名鑑に残る）
    const next = Dopa.engine.apply(x.b.state, { type: 'next' });
    assert.equal(next.state.phase, 'result');
    assert.equal(Dopa.engine.view(next.state).ending, 'proTestFailed');
    const retired = next.events.find((e) => e.type === 'retired');
    assert.ok(retired && retired.ending === 'proTestFailed' && retired.saved === true, 'next で retired（名鑑に残る）');
    assert.equal(C.career.endings.find((e) => e.key === 'proTestFailed').saved, true);
  }
});

// T-214 の見本の操作の並びを1手ずつかけ直し、どこかで「王座を持っている間の重い怪我」を通るかを数える（T-227 の申し送り）。
// 王座を持っているかは、その操作の前か後のどちらかで王座があれば持っているとみなす（取り違えて見落とさない側に倒す）
function heavyInjuriesWhileChampion(Dopa, spec) {
  const E = Dopa.engine;
  let state = E.create({ seed: spec.seed, saved: [] });
  let count = 0;
  const step = (a) => {
    const before = E.view(state);
    let action = a;
    if (action.type === 'createBoxer' && action.name === undefined) action = Object.assign({}, action, { name: E.suggestName(state, 0) });
    const res = E.apply(state, action);
    state = res.state;
    const after = E.view(state);
    const held = !!((before.career && before.career.title) || (after.career && after.career.title));
    if (held && res.events.some((ev) => ev.type === 'injury' && ev.effect === 'noFight')) count++;
    return res.events;
  };
  let events = [];
  if (spec.mode) events = step({ type: 'chooseMode', mode: spec.mode });
  for (const s of spec.steps) {
    if (s && s.repeat) {
      for (let i = 0; i < s.max && !s.until(E.view(state), events); i++) events = step(typeof s.repeat === 'function' ? s.repeat(E.view(state), E.actions(state)) : s.repeat);
    } else {
      events = step(s);
    }
  }
  return count;
}

test('T-214 の見本：titlechoice・three・confirm は王座を獲ったあとの選択、advice・last・hopeless・champion は引退勧告（本物のエンジンで、シードと操作の並びから）', () => {
  const Dopa = load();
  const P = Dopa.ui.presets;
  const C = Dopa.config;
  const keys = P.list().map((x) => x.key);
  const want = ['titlechoice', 'titlechoice:three', 'titlechoice:confirm', 'advice', 'advice:last', 'advice:hopeless', 'advice:champion'];
  for (const k of want) assert.ok(keys.includes(k), `${k} の書き付けがない`);
  for (const longName of [false, true]) {
    const get = (screen, preset) => {
      const b = P.build(screen, preset, { seed: SEED, longName });
      const v = Dopa.engine.view(b.state);
      return { b, v, c: v.current, actions: plain(Dopa.engine.actions(b.state)) };
    };
    const titleActions = (keys) => keys.map((k) => ({ type: 'titleAction', choice: k }));

    // titlechoice：国内王者で勇退の条件も満たす。選択肢4つ（最多）。目安は E1 の値（0〜1）
    let x = get('titlechoice', null);
    assert.equal(x.v.phase, 'titleChoice');
    assert.equal(x.v.career.title, C.career.titles[0].key, '国内王者');
    assert.deepEqual(plain(x.v.choices.map((c) => c.key)), ['defend', 'moveUp', 'changeClass', 'retire']);
    assert.deepEqual(x.actions, titleActions(['defend', 'moveUp', 'changeClass', 'retire']));
    assert.equal(x.b.draft, null);
    const defend = x.v.choices[0];
    const up = x.v.choices[1];
    assert.ok(defend.chance > 0 && defend.chance < 1 && up.chance > 0 && up.chance < 1, '勝率の目安が 0〜1');
    assert.ok(C.fight.strengthBands.some((b) => b.label === defend.strength), '相手の強さは config.fight.strengthBands の label');
    assert.equal(up.title, C.career.titles[0].next, '上の王座は国内の次');
    assert.ok(x.v.career.defenses >= 1, '防衛の回数が出る（1回以上）');
    // 【動き】の先：防衛 → 次の期の練習、返上して上へ → 次の期が上の王座戦、階級を変える → 階級の変更、勇退 → 結果（勇退）
    let r = Dopa.engine.apply(x.b.state, { type: 'titleAction', choice: 'defend' });
    assert.equal(r.state.phase, 'term');
    r = Dopa.engine.apply(x.b.state, { type: 'titleAction', choice: 'moveUp' });
    assert.equal(r.state.phase, 'term');
    assert.ok(r.events.some((e) => e.type === 'titleVacated' && e.to === up.title), '返上して上の王座へ');
    r = Dopa.engine.apply(x.b.state, { type: 'titleAction', choice: 'changeClass' });
    assert.equal(r.state.phase, 'classChange');
    assert.equal(Dopa.ui.game.screenFor(r.state.phase), 'classchange');
    r = Dopa.engine.apply(x.b.state, { type: 'titleAction', choice: 'retire' });
    assert.equal(r.state.phase, 'result');
    assert.equal(Dopa.engine.view(r.state).ending, 'honorable');
    assert.ok(r.events.some((e) => e.type === 'retired' && e.ending === 'honorable'), '勇退（honor の画面の手がかり）');

    // titlechoice:three：勇退の条件を満たさない王者。選択肢3つで勇退がない
    x = get('titlechoice', 'three');
    assert.equal(x.v.phase, 'titleChoice');
    assert.equal(x.v.career.title, C.career.titles[0].key);
    assert.deepEqual(plain(x.v.choices.map((c) => c.key)), ['defend', 'moveUp', 'changeClass']);
    assert.deepEqual(x.actions, titleActions(['defend', 'moveUp', 'changeClass']));

    // titlechoice:confirm：titlechoice と同じ状態で、勇退を構えたところ
    x = get('titlechoice', 'confirm');
    assert.deepEqual(plain(x.b.draft), { armed: 'retire' });
    assert.deepEqual(plain(x.b.state), plain(get('titlechoice', null).b.state), 'titlechoice と同じ状態');

    // advice：1回目の勧告（断った回数0、言い切らない、断ってもジムを離れない）
    x = get('advice', null);
    assert.equal(x.v.phase, 'advice');
    assert.ok(!x.c.champion);
    assert.equal(x.c.refusals, 0);
    assert.equal(x.c.hopeless, false);
    assert.equal(x.c.leavesIfRefused, false);
    assert.equal(x.c.trustRate, 1);
    assert.equal(x.c.trustRateIfRefused, C.training.distrustRate);
    assert.ok(x.c.reasons.every((k) => C.career.advice.conditions.some((c) => c.key === k)), '理由のキーは config.career.advice.conditions にある');
    assert.deepEqual(x.actions, [{ type: 'answer', yes: true }, { type: 'answer', yes: false }]);
    r = Dopa.engine.apply(x.b.state, { type: 'answer', yes: false });
    assert.notEqual(r.state.phase, 'result', '断ると続く');
    r = Dopa.engine.apply(x.b.state, { type: 'answer', yes: true });
    assert.equal(r.state.phase, 'result');
    assert.equal(Dopa.engine.view(r.state).ending, 'advised');
    const gyms = [x.v.gym.key];

    // advice:last：2回断ったあと（次に断るとジムを離れて引退）。理由が2つ。言い切らない
    x = get('advice', 'last');
    assert.equal(x.c.refusals, C.career.advice.maxRefusals - 1);
    assert.equal(x.c.leavesIfRefused, true);
    assert.equal(x.c.hopeless, false);
    assert.ok(x.c.reasons.length >= 2);
    r = Dopa.engine.apply(x.b.state, { type: 'answer', yes: false });
    assert.equal(r.state.phase, 'result', '3回目に断ると結果カード');
    assert.equal(Dopa.engine.view(r.state).ending, 'gymLeft');
    gyms.push(x.v.gym.key);

    // advice:hopeless：見込みが2期続けて低い（言い切る）。見込みは config.career.advice.hopelessRate 未満
    x = get('advice', 'hopeless');
    assert.equal(x.c.hopeless, true);
    assert.ok(x.c.chance < C.career.advice.hopelessRate);
    assert.ok(!x.c.champion);
    gyms.push(x.v.gym.key);

    // advice:champion：30歳を過ぎた王者への勧告。受ければ勇退、断ってもジムを離れない
    x = get('advice', 'champion');
    assert.equal(x.c.champion, true);
    assert.ok(x.v.career.title, '王座を持っている');
    assert.ok(x.v.boxer.age >= C.career.championAdvice.age, '30歳を過ぎている');
    assert.equal(x.c.note, C.career.championAdvice.note);
    assert.equal(x.c.leavesIfRefused, false);
    assert.equal(x.c.hopeless, false);
    r = Dopa.engine.apply(x.b.state, { type: 'answer', yes: true });
    assert.equal(Dopa.engine.view(r.state).ending, 'honorable', '受ければ勇退');
    r = Dopa.engine.apply(x.b.state, { type: 'answer', yes: false });
    assert.notEqual(r.state.phase, 'result', '断っても続く（ジムを離れない）');
    gyms.push(x.v.gym.key);
    assert.equal(new Set(gyms).size, 4, '勧告の見本はジムの種類が4つに分かれる（せりふの言い方が見える）');
  }

  // どの見本も、王座を持っている間の重い怪我を通らない（T-227 で state が変わらない）
  for (const { key, spec } of P.list().filter((x) => x.screen === 'titlechoice' || x.screen === 'advice')) {
    assert.equal(heavyInjuriesWhileChampion(Dopa, spec), 0, `${key} が王座を持っている間の重い怪我を通る`);
  }
});

test('T-215 の見本：honor と result は勇退、plain は王座に届かない勧告、stop はドクターストップ、protest はプロテスト、long はいちばん文字が多い（本物のエンジンで、シードと操作の並びから）', () => {
  const Dopa = load();
  const P = Dopa.ui.presets;
  const C = Dopa.config;
  const keys = P.list().map((x) => x.key);
  const want = ['honor', 'result', 'result:plain', 'result:stop', 'result:protest', 'result:long'];
  for (const k of want) assert.ok(keys.includes(k), `${k} の書き付けがない`);
  const champion = (key) => C.career.titles.some((t) => t.key === key);
  for (const longName of [false, true]) {
    const get = (screen, preset) => {
      const b = P.build(screen, preset, { seed: SEED, longName });
      const v = Dopa.engine.view(b.state);
      return { b, v, r: plain(v.result), events: plain(b.events) };
    };
    for (const [screen, preset] of want.map((k) => k.split(':'))) {
      const x = get(screen, preset || null);
      assert.equal(x.v.phase, 'result', `${screen}:${preset} は局面 result`);
      assert.deepEqual(plain(Dopa.engine.actions(x.b.state)), [{ type: 'finish' }], '結果カードで出せる操作は finish だけ');
      // 引退の形は config.career.endings にあり、label と saved は config のまま（画面はそのまま出す）
      const ending = C.career.endings.find((e) => e.key === x.r.ending);
      assert.ok(ending, `引退の形 ${x.r.ending} が config にない`);
      assert.equal(x.r.endingLabel, ending.label);
      assert.equal(x.r.saved, ending.saved);
      assert.equal(x.r.bestTitleLabel, Dopa.save.bestTitleLabel(x.r.bestTitle), '最高位の表示名は Dopa.save.bestTitleLabel と同じ言い方');
      assert.equal(x.r.abilities.length, C.abilityKeys.length);
    }

    // honor と result（既定）：同じ状態。titlechoice（シード2）から「勇退する」をかけた。最後の操作のイベントに勇退の retired
    const honor = get('honor', null);
    const result = get('result', null);
    assert.deepEqual(plain(honor.b.state), plain(result.b.state), 'honor と result は同じ状態');
    assert.equal(honor.r.ending, 'honorable');
    assert.ok(honor.events.some((e) => e.type === 'retired' && e.ending === 'honorable'), '勇退の retired（進行が honor を出す手がかり）');
    assert.equal(Dopa.ui.game.honorable(honor.b.events).ending, 'honorable', 'game.honorable が勇退のイベントを返す');
    assert.ok(champion(honor.r.bestTitle) && honor.r.defenses >= 1, '王座経験者で防衛がある');
    assert.ok(honor.r.titles.some((t) => t.key === 'honorable'), '称号「勇退」');
    const from = P.build('titlechoice', null, { seed: SEED, longName });
    const r = Dopa.engine.apply(from.state, { type: 'titleAction', choice: 'retire' });
    assert.deepEqual(plain(r.state), plain(honor.b.state), 'titlechoice の状態に「勇退する」をかけたもの');

    // result:plain：王座に届かず、引退勧告を受けた（王座戦も防衛もない）
    const pl = get('result', 'plain');
    assert.equal(pl.r.ending, 'advised');
    assert.ok(!champion(pl.r.bestTitle), '王座に届かない');
    assert.equal(pl.r.defenses, 0);
    assert.equal(pl.r.fights.filter((f) => f.titleAtStake).length, 0, '王座戦と防衛戦がない');
    assert.equal(Dopa.ui.game.honorable(pl.b.events), null, '勇退ではない（honor を出さない）');

    // result:stop：ドクターストップ。称号「無念」、名鑑に残らない。injury:stop と同じ状態
    const st = get('result', 'stop');
    assert.equal(st.r.ending, 'doctorStop');
    assert.equal(st.r.saved, false);
    assert.ok(st.r.titles.some((t) => t.key === 'regret'), '称号「無念」');
    assert.deepEqual(plain(st.b.state), plain(P.build('injury', 'stop', { seed: SEED, longName }).state), 'injury:stop と同じ状態');

    // result:protest：プロテストに通らなかった。プロの戦績がない。protest:last に「次へ」をかけたもの
    const pt = get('result', 'protest');
    assert.equal(pt.r.ending, 'proTestFailed');
    assert.equal(pt.r.record.fights, 0, 'プロの戦績がない');
    assert.equal(pt.r.saved, true);
    const last = P.build('protest', 'last', { seed: SEED, longName });
    assert.deepEqual(plain(Dopa.engine.apply(last.state, { type: 'next' }).state), plain(pt.b.state), 'protest:last に「次へ」をかけたもの');

    // result:long：8文字の名前、二つ名、称号3つ、特殊能力3つ以上、移籍の履歴、超接待の天才型
    const lg = get('result', 'long');
    assert.equal(Array.from(lg.r.name).length, C.create.nameMaxLength, '8文字の名前（書き付けで longName）');
    assert.ok(lg.r.nickname, '二つ名がある');
    assert.equal(lg.r.titles.length, C.result.maxTitles, '称号3つ');
    assert.ok(lg.r.perks.length >= 3, '特殊能力3つ以上');
    assert.ok(lg.r.gymHistory.length > 1 || lg.r.classHistory.length > 1, '移籍か階級の変更の履歴');
    assert.equal(lg.r.mode, 'veryEasy');
    assert.equal(lg.r.genius, true);
  }
});

// ---- T-613 結果カードの必殺技 ----
test('T-613：result:skills は必殺技を3つ（攻撃・守り・メンタル。「超」の技を含む）持った選手の勇退で、何度作っても同じ', () => {
  const Dopa = load();
  const P = Dopa.ui.presets;
  assert.ok(P.list().some((x) => x.key === 'result:skills'), 'result:skills の書き付けがない');
  const b = P.build('result', 'skills', { seed: SEED });
  const r = plain(Dopa.engine.view(b.state).result);
  assert.equal(r.ending, 'honorable');
  assert.deepEqual(r.skills.map((k) => k.line).sort(), ['attack', 'guard', 'mental']);
  assert.ok(r.skills.some((k) => /Plus$/.test(k.key)), '「超」の付く技がある');
  for (const k of r.skills) assert.equal(k.label, Dopa.config.skills.find((d) => d.key === k.key).label);
  assert.deepEqual(plain(load().ui.presets.build('result', 'skills', { seed: SEED }).state), plain(b.state), '2回で違う');
});

// ---- T-401 リールの止まり方とドパゾーン ----

// 演出の場面 reels・zone の長さ（src/ui/timing.js。docs/backlog.md M4 の F2）：どれも動きを減らす設定の短い値を持ち、
// ふつうの値より小さい。table() は表の値そのもの（倍率をかけない）。reelBeats() は特大以上を溜める拍の重み
test('T-401：演出の場面 reels・zone は timing の1か所にあり、動きを減らす設定では短い（table() と reelBeats()）', () => {
  const load = (reduce) => {
    const sandbox = { console, setTimeout, clearTimeout };
    if (reduce !== undefined) sandbox.matchMedia = (q) => ({ matches: reduce && /prefers-reduced-motion:\s*reduce/.test(q) });
    sandbox.globalThis = sandbox;
    const context = vm.createContext(sandbox);
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'src', 'ui', 'timing.js'), 'utf8'), context, { filename: 'src/ui/timing.js' });
    return sandbox.Dopa.ui.timing;
  };
  const normal = load(false);
  const reduced = load(true);
  const table = plain(normal.table());
  assert.deepEqual(Object.keys(table), plain(normal.names()), 'table() の場面は names() と同じ');
  for (const name of ['reels', 'zone']) {
    assert.ok(table[name].normal > 0, `${name} のふつうの値がある`);
    assert.equal(typeof table[name].reduced, 'number', `${name} に動きを減らす設定の値がある`);
    assert.ok(table[name].reduced >= 0 && table[name].reduced < table[name].normal, `${name} は動きを減らす設定で短い`);
    assert.equal(normal.wait(name), table[name].normal);
    assert.equal(reduced.wait(name), table[name].reduced);
  }
  // いまの場面の値は変えない（docs/api.md 9節「待ち時間」）
  assert.deepEqual(table.gymrank, { normal: 1800, reduced: null });
  assert.deepEqual(table.practice, { normal: 1600, reduced: 600 });
  assert.deepEqual(table.fight, { normal: 2400, reduced: 900 });
  // table() は倍率をかけない
  normal.setScale(0);
  assert.equal(normal.wait('reels'), 0);
  assert.equal(plain(normal.table()).reels.normal, table.reels.normal);
  const beats = plain(normal.reelBeats());
  assert.ok(beats.plain > 0 && beats.huge >= beats.plain, '特大以上は溜める（拍が多いか同じ）');
});

// 演出の途中の見本（T-401）：practice:spinning・practice:big-stop は同じ期で、draft.fx の段 reels。
// spinning は3本が止まったところ（3本とも大より下）、big-stop は超特大以上の1本が止まった瞬間（step はその1本まで）。
// practice:zone-in はドパゾーンに入った期（zoneEnter）の段 zone。どれも止まったリールを見せているところ（draft.stopped）
test('T-401 の見本：practice:spinning・practice:big-stop・practice:zone-in の draft.fx が狙った段と本数', () => {
  const Dopa = load();
  const P = Dopa.ui.presets;
  const C = Dopa.config;
  const at = (key) => C.reel.tiers.findIndex((t) => t.key === key);
  const keys = P.list().map((x) => x.key);
  for (const want of ['practice:spinning', 'practice:big-stop', 'practice:zone-in']) assert.ok(keys.includes(want), `${want} の書き付けがない`);
  const reelsOf = (b) => b.events.filter((ev) => ev.type === 'reelStopped');

  const sp = P.build('practice', 'spinning', { seed: SEED });
  const bs = P.build('practice', 'big-stop', { seed: SEED });
  assert.deepEqual(plain(sp.draft), { stopped: true, fx: { stage: 'reels', step: 3 } });
  assert.equal(bs.draft.stopped, true);
  assert.equal(bs.draft.fx.stage, 'reels');
  assert.deepEqual(plain(reelsOf(sp)), plain(reelsOf(bs)), 'spinning と big-stop は同じ期');
  const rs = reelsOf(sp);
  assert.deepEqual(plain(rs.map((r) => r.ability)), plain(C.abilityKeys), '止まる順は config.abilityKeys');
  for (let i = 0; i < 3; i++) assert.ok(at(rs[i].tier) < at(C.reel.bigTierFrom), `spinning の${i + 1}本目は大より下`);
  const step = bs.draft.fx.step;
  assert.ok(step >= 1 && step <= C.abilityKeys.length - 1, `big-stop の step（${step}）は 1〜6`);
  assert.ok(at(rs[step - 1].tier) >= at(C.reel.superFrom), 'big-stop の最後に止まった1本は超特大以上');
  for (let i = 0; i < step - 1; i++) assert.ok(at(rs[i].tier) < at(C.reel.superFrom), 'それより前に超特大以上はない（その1本が目立つ）');
  const v = Dopa.engine.view(sp.state);
  assert.equal(v.phase, 'term');
  assert.ok(!v.zone.active && !sp.events.some((ev) => ev.type === 'zoneEnter'), 'ゾーンの期ではない（段 zone を挟まない）');
  assert.ok(rs.every((r) => r.metric && r.metric.text !== null), '計測が出る期');

  const zi = P.build('practice', 'zone-in', { seed: SEED });
  assert.deepEqual(plain(zi.draft), { stopped: true, fx: { stage: 'zone' } });
  assert.ok(zi.events.some((ev) => ev.type === 'zoneEnter'), 'ドパゾーンに入った期');
  assert.equal(reelsOf(zi).length, C.abilityKeys.length);
  // practice:zone と同じ期
  assert.deepEqual(plain(reelsOf(zi)), plain(reelsOf(P.build('practice', 'zone', { seed: SEED }))), 'practice:zone と同じ期');

  // draft.fx は演出の途中の見本だけが持つ（ほかの見本には書かない。F3）。T-402 で fight:rounds・fight:ko-win を、
  // T-407 で fight:belt・fight:defended を、T-408 で created:drawing・created:genius-gold・gymrank:announce・milestone:inherit を、
  // T-409 で injury:stop-fade・honor:walk・protest:reveal・promote:rise を、T-514 で fight:stakes を、T-610 で fight:card・fight:skill を足した
  const FX_PRESETS = [
    'practice:spinning', 'practice:big-stop', 'practice:zone-in', 'fight:rounds', 'fight:ko-win', 'fight:belt', 'fight:defended',
    'created:drawing', 'created:genius-gold', 'gymrank:announce', 'milestone:inherit',
    'injury:stop-fade', 'honor:walk', 'protest:reveal', 'promote:rise', 'fight:stakes', 'fight:card', 'fight:skill',
  ];
  for (const { key, screen, preset } of P.list()) {
    if (FX_PRESETS.includes(key)) continue;
    const b = P.build(screen, preset, { seed: SEED });
    assert.ok(!(b.draft && b.draft.fx), `${key} に draft.fx がある`);
  }
});

// 試合の演出（T-402）：場面 round・ko は timing の1か所にあり、動きを減らす設定では短い（0）。いまの場面の値は変えない
test('T-402：演出の場面 round・ko は timing の1か所にあり、動きを減らす設定では短い', () => {
  const load = (reduce) => {
    const sandbox = { console, setTimeout, clearTimeout };
    if (reduce !== undefined) sandbox.matchMedia = (q) => ({ matches: reduce && /prefers-reduced-motion:\s*reduce/.test(q) });
    sandbox.globalThis = sandbox;
    const context = vm.createContext(sandbox);
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'src', 'ui', 'timing.js'), 'utf8'), context, { filename: 'src/ui/timing.js' });
    return sandbox.Dopa.ui.timing;
  };
  const normal = load(false);
  const reduced = load(true);
  const table = plain(normal.table());
  for (const name of ['round', 'ko']) {
    assert.ok(table[name].normal > 0, `${name} のふつうの値がある`);
    assert.equal(typeof table[name].reduced, 'number', `${name} に動きを減らす設定の値がある`);
    assert.ok(table[name].reduced >= 0 && table[name].reduced < table[name].normal, `${name} は動きを減らす設定で短い`);
    assert.equal(normal.wait(name), table[name].normal);
    assert.equal(reduced.wait(name), table[name].reduced);
  }
  assert.deepEqual(table.fight, { normal: 2400, reduced: 900 }, '試合の待ち時間は変えない');
  assert.deepEqual(table.reels, { normal: 1400, reduced: 0 }, 'T-401 の値は変えない');
  assert.deepEqual(table.zone, { normal: 900, reduced: 0 }, 'T-401 の値は変えない');
});

// 演出の途中の見本（T-402）：fight:rounds は fight（既定）と同じ試合の段 rounds（2行）、fight:ko-win は KO勝ちの段 ko。
// どちらも王座の懸からないプロの試合（王座戦の演出は T-407）
test('T-402 の見本：fight:rounds・fight:ko-win の draft.fx が狙った段と試合', () => {
  const Dopa = load();
  const P = Dopa.ui.presets;
  const C = Dopa.config;
  const keys = P.list().map((x) => x.key);
  for (const want of ['fight:rounds', 'fight:ko-win']) assert.ok(keys.includes(want), `${want} の書き付けがない`);
  const of = (b, t) => b.events.filter((ev) => ev.type === t);
  const row = (key) => C.fight.results.filter((r) => r.key === key)[0];

  const base = P.build('fight', null, { seed: SEED });
  const ro = P.build('fight', 'rounds', { seed: SEED });
  assert.deepEqual(plain(ro.draft), { fx: { stage: 'rounds', step: 2 } });
  assert.deepEqual(plain(ro.events), plain(base.events), 'fight（既定）と同じ試合');
  const rr = of(ro, 'fightRound');
  assert.ok(rr.length > 2, 'ラウンドの行が2行より多い（決着はまだ出ていない）');
  assert.ok(rr.slice(0, 2).some((x) => x.own.down || x.opponent.down), '出ている2行にダウンの行がある');
  assert.equal(of(ro, 'fightStarted')[0].titleAtStake, null, '王座の懸からない試合');

  const ko = P.build('fight', 'ko-win', { seed: SEED });
  assert.deepEqual(plain(ko.draft), { fx: { stage: 'ko' } });
  const s = of(ko, 'fightStarted')[0];
  const r = of(ko, 'fightResult')[0];
  assert.equal(of(ko, 'fightStarted').length, 1);
  assert.ok(s.opponent, 'プロの試合');
  assert.equal(s.titleAtStake, null, '王座の懸からない試合（王座戦の勝利の演出は T-407）');
  assert.ok(!C.career.titles.some((t) => t.fight === s.kind), '王座に挑む試合ではない');
  assert.equal(r.result, 'koWin');
  assert.equal(row(r.result).ko, true, 'config の ko が真');
  assert.equal(row(r.result).outcome, 'win', 'config の outcome が win');
  assert.ok(r.rankDelta > 0, 'ランキングが上がった');
  assert.equal(of(ko, 'fightRound').length, r.rounds, '終わったラウンドまで行がある');
  assert.equal(of(ko, 'reelStopped').length, C.abilityKeys.length, '最後の操作が spin');
  assert.ok(!ko.events.some((ev) => ev.type === 'injury' || ev.type === 'titleWon' || ev.type === 'titleLost'), '怪我・王座のイベントがない');
  // 光らない試合の見本：判定勝ち（fight）・TKO負け（ko-loss）・アマ（amateur）は config の ko と outcome で光らない
  for (const p of [null, 'ko-loss']) {
    const x = of(P.build('fight', p, { seed: SEED }), 'fightResult')[0];
    assert.ok(!(row(x.result).ko === true && row(x.result).outcome === 'win'), `${p || 'fight'} は KO勝ちではない`);
  }
});

// T-422：決着を伏せている見本 fight:rounds の元の試合は、試合の前の帯の値（E35 fightResult.beforeFight）と試合のあとの view で
// 戦績が違う（基準画像で、帯が試合前の値だと見分けられる）。帯の残りの項目（順位・距離の段階）も beforeFight にある
test('T-422 の見本：fight:rounds の元の試合は beforeFight と view で戦績が違う', () => {
  const Dopa = load();
  const P = Dopa.ui.presets;
  const ro = P.build('fight', 'rounds', { seed: SEED });
  assert.deepEqual(plain(ro.draft), { fx: { stage: 'rounds', step: 2 } });
  const r = ro.events.filter((ev) => ev.type === 'fightResult')[0];
  assert.ok(r && r.beforeFight, 'fightResult に beforeFight（E35）がある');
  const bf = plain(r.beforeFight);
  const v = plain(Dopa.engine.view(ro.state));
  for (const k of ['record', 'ranked', 'ranking', 'title']) assert.ok(k in bf.career, `beforeFight.career.${k} がある`);
  assert.equal(typeof bf.progress.stage, 'string', 'beforeFight.progress.stage がある');
  assert.notDeepEqual(bf.career.record, v.career.record, '試合の前と後で戦績が違う');
  assert.equal(bf.career.record.w + 1, v.career.record.w, '判定勝ちなので、試合前の勝ちは試合のあとより1つ少ない');
  // 段 ko の見本（fight:ko-win）と演出のない見本は、帯を view で描く（画面の側の決まり。ここでは beforeFight がプロの試合にあることだけ）
  for (const p of [null, 'ko-win', 'title-win', 'defense', 'ko-loss']) {
    const x = P.build('fight', p, { seed: SEED }).events.filter((ev) => ev.type === 'fightResult')[0];
    assert.ok(x.beforeFight, `${p || 'fight'}：プロの試合の fightResult に beforeFight がある`);
  }
  const am = P.build('fight', 'amateur', { seed: SEED }).events.filter((ev) => ev.type === 'fightResult')[0];
  assert.equal(am.beforeFight, undefined, 'アマの大会の fightResult には beforeFight がない（帯は view のまま）');
});

// T-423：practice の見本のうち、止まったリール（draft.stopped）で、その期の fightResult に beforeFight（E35）があるもの（帯が試合前の値を
// 出す見本）がちょうど下の WANT〔10〕で、どれも試合の前と後で戦績が違う（基準画像で、帯が試合前の値だと見分けられる）。
// シードや config が動いて見本の元の期が変わったら、ここで気づく。スピンの前の見本は前の期の試合のイベントが残っていても対象外
// T-505 で practice:dopa（試合のある期の止まったリール）を足して9つ。M6 の T-609 で practice:max（あふれのある期の止まったリール）を足して10
test('T-423 の見本：practice の止まったリールで beforeFight を持つのは10で、どれも試合の前と後で戦績が違う', () => {
  const Dopa = load();
  const P = Dopa.ui.presets;
  const WANT = ['practice:stopped', 'practice:decline', 'practice:buried', 'practice:zone', 'practice:lottery', 'practice:spinning', 'practice:big-stop', 'practice:zone-in', 'practice:dopa', 'practice:max'];
  const found = [];
  for (const { key, screen, preset } of P.list()) {
    if (screen !== 'practice') continue;
    const b = P.build(screen, preset, { seed: SEED });
    if (!(b.draft && b.draft.stopped)) continue;
    const r = b.events.filter((ev) => ev.type === 'fightResult')[0];
    if (!r || !r.beforeFight) continue;
    found.push(key);
    const bf = plain(r.beforeFight);
    const v = plain(Dopa.engine.view(b.state));
    for (const k of ['record', 'ranked', 'ranking', 'title', 'titleLabel', 'defenses', 'streak']) assert.ok(k in bf.career, `${key}：beforeFight.career.${k} がある`);
    for (const k of ['stage', 'nextGoal']) assert.ok(k in bf.progress, `${key}：beforeFight.progress.${k} がある`);
    assert.notDeepEqual(bf.career.record, v.career.record, `${key}：試合の前と後で戦績が違う`);
  }
  assert.deepEqual(found.sort(), WANT.slice().sort(), '止まったリールで beforeFight を持つ practice の見本');
  // 試合のない期の止まったリール（practice:nofight）は beforeFight を持たない（帯は view のまま）
  const nf = P.build('practice', 'nofight', { seed: SEED });
  assert.ok(nf.draft && nf.draft.stopped, 'practice:nofight は止まったリール');
  const nr = nf.events.filter((ev) => ev.type === 'fightResult')[0];
  assert.equal(nr && nr.result, 'noFight', 'practice:nofight は試合のない期');
  assert.equal(nr.beforeFight, undefined, '試合のない期の fightResult には beforeFight がない');
});

// 王座戦の勝利・防衛の演出（T-407）：場面 belt・defended は timing の1か所にあり、動きを減らす設定では短い（0）。
// T-401・T-402 の値は変えない
test('T-407：演出の場面 belt・defended は timing の1か所にあり、動きを減らす設定では短い', () => {
  const load = (reduce) => {
    const sandbox = { console, setTimeout, clearTimeout };
    if (reduce !== undefined) sandbox.matchMedia = (q) => ({ matches: reduce && /prefers-reduced-motion:\s*reduce/.test(q) });
    sandbox.globalThis = sandbox;
    const context = vm.createContext(sandbox);
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'src', 'ui', 'timing.js'), 'utf8'), context, { filename: 'src/ui/timing.js' });
    return sandbox.Dopa.ui.timing;
  };
  const normal = load(false);
  const reduced = load(true);
  const table = plain(normal.table());
  for (const name of ['belt', 'defended']) {
    assert.ok(table[name].normal > 0, `${name} のふつうの値がある`);
    assert.equal(typeof table[name].reduced, 'number', `${name} に動きを減らす設定の値がある`);
    assert.ok(table[name].reduced >= 0 && table[name].reduced < table[name].normal, `${name} は動きを減らす設定で短い`);
    assert.equal(normal.wait(name), table[name].normal);
    assert.equal(reduced.wait(name), table[name].reduced);
  }
  assert.deepEqual(table.round, { normal: 450, reduced: 0 }, 'T-704 で変えた値');
  assert.deepEqual(table.ko, { normal: 1750, reduced: 0 }, 'T-704 で変えた値');
  assert.deepEqual(table.fight, { normal: 2400, reduced: 900 }, '試合の待ち時間は変えない');
});

// 演出の途中の見本（T-407）：fight:belt は fight:title-win と同じ試合（王座戦の勝利。KO・TKO勝ち）の段 belt、
// fight:defended は fight:defense と同じ試合（防衛の成功）の段 defended
test('T-407 の見本：fight:belt・fight:defended の draft.fx が狙った段と試合', () => {
  const Dopa = load();
  const P = Dopa.ui.presets;
  const C = Dopa.config;
  const keys = P.list().map((x) => x.key);
  for (const want of ['fight:belt', 'fight:defended']) assert.ok(keys.includes(want), `${want} の書き付けがない`);
  const of = (b, t) => b.events.filter((ev) => ev.type === t);
  const row = (key) => C.fight.results.filter((r) => r.key === key)[0];

  const belt = P.build('fight', 'belt', { seed: SEED });
  assert.deepEqual(plain(belt.draft), { fx: { stage: 'belt' } });
  assert.deepEqual(plain(belt.events), plain(P.build('fight', 'title-win', { seed: SEED }).events), 'fight:title-win と同じ試合');
  const won = of(belt, 'titleWon');
  assert.equal(won.length, 1, '王座戦の勝利（titleWon）がある');
  assert.equal(typeof won[0].titleLabel, 'string', '王座の名前がある');
  assert.ok(C.career.titles.some((t) => t.fight === of(belt, 'fightStarted')[0].kind), '王座に挑む試合（止まる画面）');
  const br = of(belt, 'fightResult')[0];
  assert.ok(row(br.result).ko === true && row(br.result).outcome === 'win', 'KO・TKO勝ちの王座戦（本物のプレイでは光 ko のあとにベルト。D-113）');
  assert.equal(of(belt, 'titleLost').length + of(belt, 'titleDefended').length, 0, '王座を失った・防衛のイベントがない');
  assert.ok(br.beforeFight && br.beforeFight.career.title === null, '試合の前は王座なし（決着の前の帯は「王者」でない）');

  const def = P.build('fight', 'defended', { seed: SEED });
  assert.deepEqual(plain(def.draft), { fx: { stage: 'defended' } });
  assert.deepEqual(plain(def.events), plain(P.build('fight', 'defense', { seed: SEED }).events), 'fight:defense と同じ試合');
  const d = of(def, 'titleDefended');
  assert.equal(d.length, 1, '防衛の成功（titleDefended）がある');
  assert.ok(d[0].defenses >= 2, '2度目以上の防衛');
  const started = of(def, 'fightStarted')[0];
  assert.equal(started.kind, 'defense', '防衛戦');
  assert.ok(!C.career.titles.some((t) => t.fight === started.kind), '王座に挑む試合ではない（自動で進む画面）');
  const kind = C.fight.kinds.filter((k) => k.key === started.kind)[0];
  assert.equal(typeof kind.opponentLabel, 'string', '相手の呼び方（opponentLabel）がある');
  assert.equal(typeof started.opponent.name, 'string', '相手の名前がある');
  assert.equal(of(def, 'titleWon').length + of(def, 'titleLost').length, 0, '王座戦の勝利・王座を失ったイベントがない');
});

// 知らせの演出（1）（T-408）：場面 draw・genius・announce・inherit は timing の1か所にあり、動きを減らす設定では短い（0）。
// announce は押しっぱなしでも半分にしない（gymrank と同じ。D-117）。T-401・T-402・T-407 といまの場面の値は変えない
test('T-408：演出の場面 draw・genius・announce・inherit は timing の1か所にあり、動きを減らす設定では短い', () => {
  const load = (reduce) => {
    const sandbox = { console, setTimeout, clearTimeout };
    if (reduce !== undefined) sandbox.matchMedia = (q) => ({ matches: reduce && /prefers-reduced-motion:\s*reduce/.test(q) });
    sandbox.globalThis = sandbox;
    const context = vm.createContext(sandbox);
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'src', 'ui', 'timing.js'), 'utf8'), context, { filename: 'src/ui/timing.js' });
    return sandbox.Dopa.ui.timing;
  };
  const normal = load(false);
  const reduced = load(true);
  const table = plain(normal.table());
  for (const name of ['draw', 'genius', 'announce', 'inherit']) {
    assert.ok(table[name].normal > 0, `${name} のふつうの値がある`);
    assert.equal(typeof table[name].reduced, 'number', `${name} に動きを減らす設定の値がある`);
    assert.ok(table[name].reduced >= 0 && table[name].reduced < table[name].normal, `${name} は動きを減らす設定で短い`);
    assert.equal(normal.wait(name), table[name].normal);
    assert.equal(reduced.wait(name), table[name].reduced);
    assert.equal(normal.wait(name, { hold: true }), table[name].normal, `${name} は押しっぱなしでも半分にしない`);
  }
  assert.deepEqual(table.gymrank, { normal: 1800, reduced: null }, '序列の発表の待ち時間は変えない');
  assert.deepEqual(table.practice, { normal: 1600, reduced: 600 }, '練習の待ち時間は変えない');
  assert.deepEqual(table.fight, { normal: 2400, reduced: 900 }, '試合の待ち時間は変えない');
  assert.deepEqual(table.reels, { normal: 1400, reduced: 0 }, 'T-401 の値は変えない');
  assert.deepEqual(table.zone, { normal: 900, reduced: 0 }, 'T-401 の値は変えない');
  assert.deepEqual(table.round, { normal: 450, reduced: 0 }, 'T-704 で変えた値');
  assert.deepEqual(table.ko, { normal: 1750, reduced: 0 }, 'T-704 で変えた値');
  assert.deepEqual(table.belt, { normal: 2400, reduced: 0 }, 'T-407 の値は変えない');
  assert.deepEqual(table.defended, { normal: 1400, reduced: 0 }, 'T-407 の値は変えない');
});

// 演出の途中の見本（T-408）：created:drawing は created（既定）と同じ選手の段 draw（6項目）、created:genius-gold は created:genius と
// 同じ天才型の選手の段 genius、gymrank:announce は gymrank（既定）と同じ序列の発表の段 announce、milestone:inherit は
// milestone:many と同じ節目（受け継いだ特殊能力がある）の段 inherit。どれもきっかけのイベントを持つ（進行で描けば動く状態）
test('T-408 の見本：created:drawing・created:genius-gold・gymrank:announce・milestone:inherit の draft.fx が狙った段と状態', () => {
  const Dopa = load();
  const P = Dopa.ui.presets;
  const keys = P.list().map((x) => x.key);
  for (const want of ['created:drawing', 'created:genius-gold', 'gymrank:announce', 'milestone:inherit']) assert.ok(keys.includes(want), `${want} の書き付けがない`);
  const view = (b) => Dopa.engine.view(b.state);
  const has = (b, type) => b.events.some((ev) => ev.type === type);

  const dr = P.build('created', 'drawing', { seed: SEED });
  const base = P.build('created', null, { seed: SEED });
  assert.deepEqual(plain(dr.draft), { fx: { stage: 'draw', step: 6 } });
  assert.deepEqual(plain(view(dr)), plain(view(base)), 'created（既定）と同じ選手');
  assert.ok(has(dr, 'boxerCreated'), 'きっかけ boxerCreated がある');
  // 項目（身長・リーチ・適性階級・7能力・総合・特殊能力）の数より少ない（残りがまだ）
  const items = 3 + Dopa.config.abilityKeys.length + 1 + view(dr).perks.length;
  assert.ok(dr.draft.fx.step > 3 && dr.draft.fx.step < items, '身長・リーチ・適性階級と能力の一部だけが出ている');

  const gg = P.build('created', 'genius-gold', { seed: SEED });
  assert.deepEqual(plain(gg.draft), { fx: { stage: 'genius' } });
  assert.equal(view(gg).boxer.genius, true, '天才型');
  assert.deepEqual(plain(view(gg)), plain(view(P.build('created', 'genius', { seed: SEED }))), 'created:genius と同じ選手');

  const an = P.build('gymrank', 'announce', { seed: SEED });
  assert.deepEqual(plain(an.draft), { fx: { stage: 'announce' } });
  assert.ok(has(an, 'rankAnnounced'), 'きっかけ rankAnnounced がある');
  assert.deepEqual(plain(view(an)), plain(view(P.build('gymrank', null, { seed: SEED }))), 'gymrank（既定）と同じ序列の発表');

  const ih = P.build('milestone', 'inherit', { seed: SEED });
  assert.deepEqual(plain(ih.draft), { fx: { stage: 'inherit' } });
  assert.ok(has(ih, 'perkInherited'), 'きっかけ perkInherited がある');
  assert.ok(view(ih).current.inherited.length > 0, '受け継いだ特殊能力がある');
  for (const x of view(ih).current.inherited) assert.ok(x.from, '先輩の名前がある');
  assert.deepEqual(plain(view(ih)), plain(view(P.build('milestone', 'many', { seed: SEED }))), 'milestone:many と同じ節目');
});

test('T-727 の見本：practice:retake はプロテストを受け直す期のスピンの前（19歳 春・練習生。次の目標はプロテスト）', () => {
  const Dopa = load();
  const b = Dopa.ui.presets.build('practice', 'retake', { seed: SEED });
  const v = Dopa.engine.view(b.state);
  assert.equal(v.phase, 'term');
  assert.equal(v.condition.noFight, 'retake');
  assert.ok(Dopa.engine.actions(b.state).some((x) => x.type === 'spin'), 'スピンできる');
  assert.equal(b.state.term, Dopa.config.career.highschoolTerms, '高校を出た最初の期');
  assert.equal(v.boxer.label, `${v.boxer.age}歳 春`);
  assert.equal(v.career.classLabel, Dopa.config.career.traineeLabel);
  assert.equal(v.goal.key, 'proTest');
  assert.equal(v.goal.ladder[0].label, Dopa.config.career.traineeLabel);
});

// 知らせの演出（2）（T-409）：場面 doctorStop・honor・reveal・rise は timing の1か所にあり、動きを減らす設定では短い（0）。
// どれも止まる画面の演出なので、押しっぱなしでも半分にしない（HOLD_SCENES に入れない）。T-401〜T-408 といまの場面の値は変えない
test('T-409：演出の場面 doctorStop・honor・reveal・rise は timing の1か所にあり、動きを減らす設定では短い', () => {
  const load = (reduce) => {
    const sandbox = { console, setTimeout, clearTimeout };
    if (reduce !== undefined) sandbox.matchMedia = (q) => ({ matches: reduce && /prefers-reduced-motion:\s*reduce/.test(q) });
    sandbox.globalThis = sandbox;
    const context = vm.createContext(sandbox);
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'src', 'ui', 'timing.js'), 'utf8'), context, { filename: 'src/ui/timing.js' });
    return sandbox.Dopa.ui.timing;
  };
  const normal = load(false);
  const reduced = load(true);
  const table = plain(normal.table());
  for (const name of ['doctorStop', 'honor', 'reveal', 'rise']) {
    assert.ok(table[name].normal > 0, `${name} のふつうの値がある`);
    assert.equal(typeof table[name].reduced, 'number', `${name} に動きを減らす設定の値がある`);
    assert.ok(table[name].reduced >= 0 && table[name].reduced < table[name].normal, `${name} は動きを減らす設定で短い`);
    assert.equal(normal.wait(name), table[name].normal);
    assert.equal(reduced.wait(name), table[name].reduced);
    assert.equal(normal.wait(name, { hold: true }), table[name].normal, `${name} は押しっぱなしでも半分にしない`);
    assert.ok(!normal.holdNames().includes(name), `${name} は HOLD_SCENES にない`);
  }
  assert.deepEqual(table.draw, { normal: 1800, reduced: 0 }, 'T-408 の値は変えない');
  assert.deepEqual(table.genius, { normal: 1600, reduced: 0 }, 'T-408 の値は変えない');
  assert.deepEqual(table.announce, { normal: 900, reduced: 0 }, 'T-408 の値は変えない');
  assert.deepEqual(table.inherit, { normal: 2400, reduced: 0 }, 'T-408 の値は変えない');
  assert.deepEqual(table.gymrank, { normal: 1800, reduced: null }, '序列の発表の待ち時間は変えない');
  assert.deepEqual(table.practice, { normal: 1600, reduced: 600 }, '練習の待ち時間は変えない');
  assert.deepEqual(table.fight, { normal: 2400, reduced: 900 }, '試合の待ち時間は変えない');
});

// 演出の途中の見本（T-409）：injury:stop-fade は injury:stop と同じドクターストップの段 doctorStop、honor:walk は honor（既定）と同じ
// 勇退の段 honor、protest:reveal は protest（既定）と同じ受けて合格の段 reveal、promote:rise は promote（既定）と同じ C級 → B級の
// 段 rise。どれもきっかけのイベントを持つ（進行で描けば動く状態）
test('T-409 の見本：injury:stop-fade・honor:walk・protest:reveal・promote:rise の draft.fx が狙った段と状態', () => {
  const Dopa = load();
  const P = Dopa.ui.presets;
  const keys = P.list().map((x) => x.key);
  for (const want of ['injury:stop-fade', 'honor:walk', 'protest:reveal', 'promote:rise']) assert.ok(keys.includes(want), `${want} の書き付けがない`);
  const view = (b) => Dopa.engine.view(b.state);
  const has = (b, type, test) => b.events.some((ev) => ev.type === type && (!test || test(ev)));

  const sf = P.build('injury', 'stop-fade', { seed: SEED });
  assert.deepEqual(plain(sf.draft), { fx: { stage: 'doctorStop' } });
  assert.ok(has(sf, 'injury', (ev) => ev.effect === 'retire'), 'きっかけ（ドクターストップの injury）がある');
  const stop = P.build('injury', 'stop', { seed: SEED });
  assert.deepEqual(plain(view(sf)), plain(view(stop)), 'injury:stop と同じ状態');
  assert.deepEqual(plain(sf.events), plain(stop.events), 'injury:stop と同じイベント');

  const hw = P.build('honor', 'walk', { seed: SEED });
  assert.deepEqual(plain(hw.draft), { fx: { stage: 'honor' } });
  assert.ok(has(hw, 'retired', (ev) => ev.ending === 'honorable'), 'きっかけ（勇退の retired）がある');
  assert.deepEqual(plain(view(hw)), plain(view(P.build('honor', null, { seed: SEED }))), 'honor（既定）と同じ勇退');

  const rv = P.build('protest', 'reveal', { seed: SEED });
  assert.deepEqual(plain(rv.draft), { fx: { stage: 'reveal' } });
  assert.ok(has(rv, 'proTestResult', (ev) => ev.passed && !ev.exempt), 'きっかけ（受けて合格の proTestResult）がある');
  assert.deepEqual(plain(view(rv)), plain(view(P.build('protest', null, { seed: SEED }))), 'protest（既定）と同じ受けて合格');

  const rs = P.build('promote', 'rise', { seed: SEED });
  assert.deepEqual(plain(rs.draft), { fx: { stage: 'rise' } });
  assert.ok(has(rs, 'promoted', (ev) => ev.from === 'c' && ev.to === 'b'), 'きっかけ（C級 → B級の promoted）がある');
  assert.deepEqual(plain(view(rs)), plain(view(P.build('promote', null, { seed: SEED }))), 'promote（既定）と同じ昇格');
});

// T-505（D-133 (5)）：practice:dopa は、ドパ級（config.reel.tiers のいちばん上の格）の窓のある止まったリール。
// 計測が出る期のプロで、ドパ級の伸びがある（伸びの行が見える）
test('T-505 の見本：practice:dopa はドパ級の窓のある、計測が出る期のスピンの直後', () => {
  const Dopa = load();
  const P = Dopa.ui.presets;
  const C = Dopa.config;
  assert.ok(P.list().some((x) => x.key === 'practice:dopa'), 'practice:dopa の書き付けがない');
  const top = C.reel.tiers[C.reel.tiers.length - 1].key;
  for (const longName of [false, true]) {
    const b = P.build('practice', 'dopa', { seed: SEED, longName });
    const v = Dopa.engine.view(b.state);
    assert.equal(v.phase, 'term');
    assert.deepEqual(plain(b.draft), { stopped: true }, 'スピンの直後（止まったリール）');
    assert.notEqual(v.career.classKey, 'highschool', 'プロ');
    const reels = b.events.filter((ev) => ev.type === 'reelStopped');
    assert.equal(reels.length, C.abilityKeys.length, '7本とも止まっている');
    assert.ok(reels.every((r) => r.metric && r.metric.text !== null), '計測が出る期');
    const dopa = reels.filter((r) => r.tier === top);
    assert.ok(dopa.length >= 1, 'ドパ級の窓がある');
    assert.ok(dopa.every((r) => r.growth > 0 && r.metric.mark), 'ドパ級の窓に伸びと印がある');
  }
});

// T-513（D-138・D-139）：練習の画面の目標・大一番の予告・ピンチ・前の期のまとめの見本4つ。どれもスピンの前（局面 term、draft なし）で、
// view.goal・view.nextFight・view.danger・view.recap（docs/api.md 7節 E36〜E40）が狙った形。8文字の名前でも同じ状態
test('T-513 の見本：practice:bigfight・promote-bout・pinch・recap が狙った目標・予告・ピンチ・まとめに届く', () => {
  const Dopa = load();
  const P = Dopa.ui.presets;
  const C = Dopa.config;
  const keys = P.list().map((x) => x.key);
  for (const want of ['practice:bigfight', 'practice:promote-bout', 'practice:pinch', 'practice:recap']) assert.ok(keys.includes(want), `${want} の書き付けがない`);
  for (const longName of [false, true]) {
    const open = (name) => {
      const b = P.build('practice', name, { seed: SEED, longName });
      const v = Dopa.engine.view(b.state);
      assert.equal(v.phase, 'term', `${name}：練習の局面`);
      assert.equal(b.draft, null, `${name}：スピンの前（止まったリールではない）`);
      assert.ok(Dopa.engine.actions(b.state).some((a) => a.type === 'spin'), `${name}：スピンできる`);
      return v;
    };
    // bigfight：次の期が王座戦（指名挑戦者。目標は「王座を獲る」、予告は大一番で「勝てば王者」）
    const big = open('bigfight');
    assert.equal(big.goal.key, 'titleFight');
    assert.equal(big.progress.stage, C.career.ranking.stages[3], '指名挑戦者');
    assert.ok(big.nextFight && big.nextFight.big, '大一番');
    assert.equal(big.nextFight.stakes[0].key, 'title');
    assert.equal(big.nextFight.stakes[0].label, C.outlook.stakeLabels.title);
    // promote-bout：C級で勝ち2つ（あと1勝）、次の試合に勝てば B級に昇格（KO でなくてよい）
    const pro = open('promote-bout');
    assert.equal(pro.career.classKey, 'c');
    const wins = pro.goal.steps.find((s) => s.kind === 'wins');
    assert.deepEqual(plain(wins), { kind: 'wins', have: 2, need: 3, left: 1 });
    const st = pro.nextFight.stakes.find((s) => s.key === 'promote');
    assert.ok(pro.nextFight.big && st && st.koOnly === false, '勝てば昇格の大一番');
    // pinch：pinch が3つ（次に負けると勧告のおそれ・勧告の年齢まで あと1〜2期・断るとジムを離れる）
    const pin = open('pinch');
    assert.equal(pin.danger.level, 'pinch');
    const pk = pin.danger.items.filter((x) => x.level === 'pinch').map((x) => x.key);
    for (const k of ['adviceOnLoss', 'deadline', 'refusals']) assert.ok(pk.includes(k), `pinch に ${k}`);
    const dl = pin.danger.items.find((x) => x.key === 'deadline');
    assert.ok(dl.termsLeft >= 1 && dl.termsLeft <= 2, '勧告の年齢まで あと1〜2期');
    assert.equal(pin.danger.items[0].key, 'adviceOnLoss', 'いちばん重いのは「次に負けると引退勧告のおそれ」');
    // recap：まとめに試合・順位の動き・ランカー入りと怪我を含む3つ以上の出来事
    const rec = open('recap');
    const r = rec.recap;
    assert.ok(r && r.fight && r.rank && r.rank.before !== r.rank.after, '試合と順位の動き');
    assert.ok(r.events.length >= 3, '出来事が3つ以上');
    for (const k of ['ranked', 'injury']) assert.ok(r.events.some((e) => e.key === k), `出来事に ${k}`);
    assert.equal(r.top.length, C.outlook.recapTop, '伸びた能力が2つ');
  }
});

// T-513 の差し戻し（回13 の e2e）：幅320で、ピンチの1行「王座のないまま26歳になると引退勧告 あと1期」が札と並んで横にはみ出した。
// 同じ形（いちばん長い言葉の pinch ＋「怪我をしやすい状態」の札、次の試合は大一番）の見本 practice:pinch-long が届くこと
test('T-513 の見本：practice:pinch-long がいちばん長いピンチの言葉と「怪我をしやすい状態」が並ぶスピンの前に届く', () => {
  const Dopa = load();
  const P = Dopa.ui.presets;
  const C = Dopa.config;
  assert.ok(P.list().some((x) => x.key === 'practice:pinch-long'), 'practice:pinch-long の書き付けがない');
  for (const longName of [false, true]) {
    const b = P.build('practice', 'pinch-long', { seed: SEED, longName });
    const v = Dopa.engine.view(b.state);
    assert.equal(v.phase, 'term', '練習の局面');
    assert.equal(b.draft, null, 'スピンの前');
    assert.equal(v.danger.level, 'pinch');
    const top = v.danger.items[0];
    assert.equal(top.key, 'deadline', 'いちばん重いのは勧告の年齢まで');
    assert.equal(top.level, 'pinch');
    assert.ok(top.termsLeft >= 1, '「あと{n}期」の長い言い方（毎期の言い方ではない）');
    assert.equal(top.label, C.outlook.dangerLabels.deadline.replace('{age}', String(top.age)).replace('{n}', String(top.termsLeft)));
    assert.ok(v.danger.items.some((x) => x.key === 'injuryRisk'), '「怪我をしやすい状態」も並ぶ');
    assert.ok(v.nextFight && v.nextFight.big, '次の試合は大一番（省かない）');
    // 言葉は dangerLabels の中でいちばん長い（{…} を値で埋めたあと。勧告の年齢は2桁）
    const longest = Math.max(...Object.values(C.outlook.dangerLabels).map((t) => Array.from(t.replace(/\{[a-z]+\}/g, '9')).length));
    assert.ok(Array.from(top.label).length >= longest, `言葉の長さ ${Array.from(top.label).length}（いちばん長い型は ${longest} 字）`);
  }
});

// T-513 の差し戻し2：幅320×568 で、帯の下の行（年齢の印）・ピンチの1行・怪我の知らせ・帯の4行目・大一番の予告が重なると、
// 段2まで詰めても縦に 2〜5px はみ出した。同じ形の見本 practice:crowded-pinch が届くこと（収まるかは画面の自己テストが見る）
test('T-513 の見本：practice:crowded-pinch が年齢の印・pinch・怪我・大一番の予告の重なったスピンの前に届く', () => {
  const Dopa = load();
  const P = Dopa.ui.presets;
  assert.ok(P.list().some((x) => x.key === 'practice:crowded-pinch'), 'practice:crowded-pinch の書き付けがない');
  for (const longName of [false, true]) {
    const b = P.build('practice', 'crowded-pinch', { seed: SEED, longName });
    const v = Dopa.engine.view(b.state);
    assert.equal(v.phase, 'term', '練習の局面');
    assert.equal(b.draft, null, 'スピンの前');
    assert.ok(Dopa.engine.actions(b.state).some((a) => a.type === 'spin'), 'スピンできる');
    assert.equal(v.danger.level, 'pinch', 'ピンチ（省かない1行）');
    assert.ok(v.boxer.agingLabel || v.career.title, '帯の下の行（年齢の印か王座）がある');
    assert.ok(v.condition.injury, '怪我の知らせがある');
    assert.ok(v.goal, '帯の4行目（目標）がある');
    assert.ok(v.nextFight && v.nextFight.big, '次の試合は大一番（省かない）');
  }
});

// T-514（D-138・D-139）：試合の画面の懸かるもの・大一番・負けられない一戦の見本4つと、予告の段 stakes の長さ。
// stakes は fight:title-win と同じ試合の段 stakes、promote-win は勝てば昇格の大一番に勝って昇格した期、big-loss は王座戦に負けた期、
// pinch は勧告のおそれ（adviceRisk）を含む懸かるもの2つの、大一番でない試合に負けた期
test('T-514：演出の場面 stakes は timing の1か所にあり、動きを減らす設定では 0、押しっぱなしでは半分', () => {
  const load = (reduce) => {
    const sandbox = { console, setTimeout, clearTimeout };
    if (reduce !== undefined) sandbox.matchMedia = (q) => ({ matches: reduce && /prefers-reduced-motion:\s*reduce/.test(q) });
    sandbox.globalThis = sandbox;
    const context = vm.createContext(sandbox);
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'src', 'ui', 'timing.js'), 'utf8'), context, { filename: 'src/ui/timing.js' });
    return sandbox.Dopa.ui.timing;
  };
  const normal = load(false);
  const reduced = load(true);
  const row = plain(normal.table()).stakes;
  assert.ok(row && row.normal > 0, 'stakes のふつうの値がある');
  assert.equal(row.reduced, 0, '動きを減らす設定では出さない');
  assert.equal(reduced.wait('stakes'), 0);
  assert.ok(normal.holdNames().includes('stakes'), '押しっぱなしの半分（HOLD_SCENES）にある（D-140 (6)）');
  assert.equal(normal.wait('stakes', { hold: true }), row.normal * normal.HOLD_RATE);
  normal.setScale(0);
  assert.equal(normal.wait('stakes'), 0, 'setScale(0) では 0');
});

test('T-514 の見本：fight:stakes・promote-win・big-loss・pinch が狙った試合と懸かるもの', () => {
  const Dopa = load();
  const P = Dopa.ui.presets;
  const C = Dopa.config;
  const keys = P.list().map((x) => x.key);
  for (const want of ['fight:stakes', 'fight:promote-win', 'fight:big-loss', 'fight:pinch']) assert.ok(keys.includes(want), `${want} の書き付けがない`);
  const of = (b, t) => b.events.filter((ev) => ev.type === t);
  const outcome = (b) => C.fight.results.filter((r) => r.key === of(b, 'fightResult')[0].result)[0].outcome;
  const stakeKeys = (b) => of(b, 'fightStarted')[0].stakes.map((s) => s.key);

  const st = P.build('fight', 'stakes', { seed: SEED });
  assert.deepEqual(plain(st.draft), { fx: { stage: 'stakes' } });
  assert.deepEqual(plain(st.events), plain(P.build('fight', 'title-win', { seed: SEED }).events), 'fight:title-win と同じ試合');
  const s0 = of(st, 'fightStarted')[0];
  assert.equal(s0.big, true, '大一番');
  assert.ok(stakeKeys(st).includes('title'), '懸かるものに王座');
  assert.ok(of(st, 'fightResult')[0].beforeFight, '決着の前の帯（beforeFight）がある');

  const pw = P.build('fight', 'promote-win', { seed: SEED });
  assert.equal(pw.draft, null);
  const ps = of(pw, 'fightStarted')[0];
  assert.equal(ps.big, true, '大一番');
  const promoteStake = ps.stakes.filter((s) => s.key === 'promote')[0];
  assert.ok(promoteStake, '懸かるものに昇格');
  assert.equal(outcome(pw), 'win', '勝った');
  assert.ok(of(pw, 'promoted').some((ev) => ev.to === promoteStake.to), '懸かった級に昇格した（promoted）');
  assert.equal(Dopa.engine.view(pw.state).phase, 'promote', '試合のあとは昇格の知らせ');

  const bl = P.build('fight', 'big-loss', { seed: SEED });
  assert.equal(bl.draft, null);
  assert.equal(of(bl, 'fightStarted')[0].big, true, '大一番');
  assert.ok(stakeKeys(bl).includes('title'), '王座戦');
  assert.equal(outcome(bl), 'loss', '負けた');
  assert.equal(of(bl, 'titleWon').length, 0, '王座を獲っていない');
  assert.equal(typeof C.outlook.missed.title, 'string', '「王座ならず」の言葉が config.outlook.missed にある');

  const pn = P.build('fight', 'pinch', { seed: SEED });
  assert.equal(pn.draft, null);
  assert.equal(of(pn, 'fightStarted')[0].big, false, '大一番ではない');
  assert.ok(stakeKeys(pn).includes('adviceRisk') && stakeKeys(pn).length >= 2, '勧告のおそれを含む懸かるもの2つ以上');
  assert.equal(outcome(pn), 'loss', '負けた');
});

// M5 の回14 の差し戻し（T-514 の8）：いちばん込み合う試合の見本 fight:crowded-stakes。懸かるもの2つ（王座と勧告のおそれ）の大一番の
// 王座戦で、12R まで行に出て、ダウンのある行が複数、新王者（幅320×568 で懸かるものと相手が2行に折れ、結果の箱が大きくなる形）
test('M5 の回14 の見本：fight:crowded-stakes が懸かるもの2つの12R の王座戦（大一番）', () => {
  const Dopa = load();
  const P = Dopa.ui.presets;
  const C = Dopa.config;
  assert.ok(P.list().map((x) => x.key).includes('fight:crowded-stakes'), 'fight:crowded-stakes の書き付けがない');
  const b = P.build('fight', 'crowded-stakes', { seed: SEED });
  const of = (t) => b.events.filter((ev) => ev.type === t);
  assert.equal(b.draft, null, '演出の途中ではない（決着のあとの見た目）');
  const s = of('fightStarted')[0];
  assert.equal(s.big, true, '大一番');
  assert.deepEqual(plain(s.stakes.map((x) => x.key).sort()), ['adviceRisk', 'title'], '懸かるものは王座と勧告のおそれの2つ');
  assert.ok(C.career.titles.some((t) => t.fight === s.kind), '王座に挑む試合');
  assert.equal(s.rounds, 12, '12R');
  const rows = of('fightRound');
  assert.equal(rows.length, 12, 'ラウンドの行が12');
  assert.ok(rows.filter((r) => r.own.down || r.opponent.down).length >= 2, 'ダウンのある行が2つ以上');
  assert.equal(of('titleWon').length, 1, '新王者');
});

// M6 の T-609：練習の伸びしろと MAX・あふれ（practice:max）と、必殺技を覚えた期（practice:skill-gained）の見本
test('T-609 の見本：practice:max は天井のリールとあふれ2つ、practice:skill-gained は技を覚えた期のスピンの前', () => {
  const Dopa = load();
  const P = Dopa.ui.presets;
  const keys = P.list().map((x) => x.key);
  for (const want of ['practice:max', 'practice:skill-gained']) assert.ok(keys.includes(want), `${want} の書き付けがない`);
  const reels = (events) => events.filter((e) => e.type === 'reelStopped');

  const m = P.build('practice', 'max', { seed: SEED });
  const mv = Dopa.engine.view(m.state);
  assert.deepEqual(plain(m.draft), { stopped: true }, 'スピンの直後（止まったリール）');
  assert.equal(mv.phase, 'term');
  assert.ok(reels(m.events).every((r) => r.metric && r.metric.text !== null), '7本とも計測が出る');
  const over = reels(m.events).filter((r) => r.overflow);
  assert.ok(over.length >= 2, 'あふれが2つ以上');
  for (const r of over) {
    assert.equal(r.atCeiling, true, `${r.ability}：あふれは天井のリールから`);
    assert.equal(r.growth, 0, `${r.ability}：天井のリールの伸びは0`);
    assert.ok(r.overflow.amount > 0 && Dopa.config.abilityKeys.includes(r.overflow.to), `${r.ability}：あふれの量と行き先`);
  }
  assert.ok(mv.abilities.some((a) => a.atCeiling), '能力一覧に天井の能力がある');
  assert.ok(mv.abilities.every((a) => typeof a.ceilingRank === 'string' && a.ceilingRank.length > 0), '伸びしろのランクがある');

  const s = P.build('practice', 'skill-gained', { seed: SEED });
  const sv = Dopa.engine.view(s.state);
  assert.equal(s.draft, null, 'スピンの前');
  assert.equal(sv.phase, 'term');
  assert.equal(s.state.mode, 'veryEasy', '接待');
  const gained = s.events.filter((e) => e.type === 'skillGained');
  assert.ok(gained.length >= 1, 'その期に覚えた技がある');
  assert.equal(sv.skills.length, 3, '技が3つ');
  for (const g of gained) assert.ok(sv.skills.some((k) => k.key === g.skill), `${g.skill} が view.skills にある`);
});

// T-610（D-142 (5)〜(8)）：試合の画面の対戦カードの段 card・必殺技のカットイン skill・番狂わせ upset・ゲージの減った終盤 gauges-low の見本と、
// 演出の場面 card・skill の長さ。card は fight（既定）と同じ試合の段 card、skill は自分の必殺技が先頭に出た行の段 skill
test('T-610：演出の場面 card・skill は timing の1か所にあり、動きを減らす設定では 0、押しっぱなしでは半分', () => {
  const load = (reduce) => {
    const sandbox = { console, setTimeout, clearTimeout };
    if (reduce !== undefined) sandbox.matchMedia = (q) => ({ matches: reduce && /prefers-reduced-motion:\s*reduce/.test(q) });
    sandbox.globalThis = sandbox;
    const context = vm.createContext(sandbox);
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'src', 'ui', 'timing.js'), 'utf8'), context, { filename: 'src/ui/timing.js' });
    return sandbox.Dopa.ui.timing;
  };
  const normal = load(false);
  const reduced = load(true);
  for (const name of ['card', 'skill']) {
    const row = plain(normal.table())[name];
    assert.ok(row && row.normal > 0, name + ' のふつうの値がある');
    assert.equal(row.reduced, 0, name + '：動きを減らす設定では出さない');
    assert.equal(reduced.wait(name), 0);
    assert.ok(normal.holdNames().includes(name), name + '：押しっぱなしの半分（HOLD_SCENES）にある');
    assert.equal(normal.wait(name, { hold: true }), row.normal * normal.HOLD_RATE);
  }
});

test('T-610 の見本：fight:card・skill・upset・gauges-low が狙った試合と段', () => {
  const Dopa = load();
  const P = Dopa.ui.presets;
  const C = Dopa.config;
  const keys = P.list().map((x) => x.key);
  for (const want of ['fight:card', 'fight:skill', 'fight:upset', 'fight:gauges-low']) assert.ok(keys.includes(want), `${want} の書き付けがない`);
  const of = (b, t) => b.events.filter((ev) => ev.type === t);
  const outcome = (b) => C.fight.results.filter((r) => r.key === of(b, 'fightResult')[0].result)[0].outcome;

  const cd = P.build('fight', 'card', { seed: SEED });
  assert.deepEqual(plain(cd.draft), { fx: { stage: 'card' } });
  assert.deepEqual(plain(cd.events), plain(P.build('fight', null, { seed: SEED }).events), 'fight（既定）と同じ試合');
  const cs = of(cd, 'fightStarted')[0];
  assert.equal(cs.big, false, '大一番でない（大一番は予告の段 stakes が対戦カードを持つ）');
  assert.ok(cs.card && cs.card.odds && cs.card.commentary, '対戦カード（E44）と解説がある');
  assert.ok(of(cd, 'fightResult')[0].beforeFight, '決着の前の帯（beforeFight）がある');

  const sk = P.build('fight', 'skill', { seed: SEED });
  const step = sk.draft.fx.step;
  assert.equal(sk.draft.fx.stage, 'skill');
  const rows = of(sk, 'fightRound');
  assert.ok(step >= 2 && step < rows.length, '2行目以降・最後の行より前');
  const h0 = rows[step - 1].happenings[0];
  assert.equal(h0.key, 'skill');
  assert.equal(h0.side, 'own');
  assert.ok(C.skills.some((x) => x.key === h0.skill), '技は config.skills にある');
  assert.equal(of(sk, 'fightStarted')[0].big, false);

  const up = P.build('fight', 'upset', { seed: SEED });
  assert.equal(up.draft, null);
  const ur = of(up, 'fightResult')[0];
  assert.equal(outcome(up), 'win', '勝った');
  assert.ok(ur.comment && ur.comment.key === 'upset', '決着のあとの一言が番狂わせ（E45）');
  assert.ok(of(up, 'fightStarted')[0].card.odds.tenths <= C.commentary.upsetWinAtMost, '下馬評で不利');

  const lo = P.build('fight', 'gauges-low', { seed: SEED });
  assert.equal(lo.draft, null);
  const lr = of(lo, 'fightRound');
  const last = lr[lr.length - 1];
  assert.ok(lr.length >= 10, '10R 以上');
  assert.ok(last.own.hp <= 30 && last.own.stamina < C.fight.bout.gassedBelow, '自分の体力とスタミナが減っている');
  assert.ok(last.opponent.stamina < C.fight.bout.gassedBelow, '相手のスタミナも減っている');
});

// T-611（D-144 (7)(12)・D-150）：練習の次の試合の予告の見本。buried-nofight は埋もれで試合なしと前の期の終わりに決まった期のスピンの前
// （view.nextFight が null・view.condition.noFight が 'buried'）、comeback は再起戦のあいだ（view.goal.comeback）で目標が王座挑戦の声の
// スピンの前（次の試合に対戦カードがある）。あわせて、挑戦の声（promote:challenge）と王者の選択（titlechoice）の下馬評が view にある
test('T-611 の見本：practice:buried-nofight・practice:comeback が狙った状態に届き、挑戦の声と王者の選択に下馬評がある', () => {
  const Dopa = load();
  const P = Dopa.ui.presets;
  const keys = P.list().map((x) => x.key);
  for (const want of ['practice:buried-nofight', 'practice:comeback']) assert.ok(keys.includes(want), `${want} の書き付けがない`);

  const b = P.build('practice', 'buried-nofight', { seed: SEED });
  const bv = Dopa.engine.view(b.state);
  assert.equal(b.draft, null, 'スピンの前');
  assert.equal(bv.phase, 'term');
  assert.equal(bv.condition.noFight, 'buried', '埋もれで試合なしと決まっている');
  assert.equal(bv.nextFight, null, '次の試合はない');
  assert.ok(Dopa.config.career.noFightLabels.buried, '理由の言い方が config にある');

  const c = P.build('practice', 'comeback', { seed: SEED });
  const cv = Dopa.engine.view(c.state);
  assert.equal(c.draft, null, 'スピンの前');
  assert.equal(cv.phase, 'term');
  assert.ok(cv.goal && cv.goal.comeback && cv.goal.comeback.left >= 1, '再起戦のあいだ');
  assert.equal(cv.goal.key, 'challenge', '目標が王座挑戦の声');
  assert.ok(cv.nextFight && cv.nextFight.card && cv.nextFight.card.odds, '次の試合に対戦カードと下馬評がある');
  assert.ok(cv.nextFight.opponent && cv.nextFight.opponent.name, '相手の名前がある');

  const pc = P.build('promote', 'challenge', { seed: SEED });
  const odds = Dopa.engine.view(pc.state).current.odds;
  assert.ok(odds && typeof odds.text === 'string' && typeof odds.key === 'string', '挑戦の声に下馬評（E46）');
  for (const preset of [null, 'three']) {
    const tc = Dopa.engine.view(P.build('titlechoice', preset, { seed: SEED }).state);
    for (const ch of tc.choices.filter((x) => x.key === 'defend' || x.key === 'moveUp')) {
      assert.ok(ch.odds && ch.odds.chance === ch.chance && ch.odds.label === ch.strength, `titlechoice${preset ? ':' + preset : ''} の ${ch.key} の下馬評（E46）`);
    }
  }
  const ad = Dopa.engine.view(P.build('advice', null, { seed: SEED }).state);
  assert.ok(typeof ad.current.chanceText === 'string' && ad.current.chanceText.length > 0, '勧告の見込みの1割刻みの言い方（E46）');
});

// T-612（D-142 (4)「同僚連れて行った時の上限は不要」。docs/api.md 7節 M6-3）：先輩選択の seniors:uncapped は、保存20人
// （seniors:full と同じ）から評価 S の3人を選びかけ、試しにかけた合計（view.seniorBonus）が前の上限 15% を超える。
// 合計は相性をかけた和そのもの（頭を打たない）。和は config から計算し直す（T-206 の見本のテストと同じ形。エンジンの Dopa.senior は使わない）
test('T-612 の見本：seniors:uncapped は評価 S の3人を選び、合計が前の上限 15% を超え、相性をかけた和そのもの', () => {
  const Dopa = load();
  const P = Dopa.ui.presets;
  assert.ok(P.list().some((x) => x.key === 'seniors:uncapped'), 'seniors:uncapped の書き付けがない');
  const OLD_CAP = 0.15; // M5 までの config.seniors.totalCap（T-603 で消えた）
  assert.equal(Dopa.config.seniors.totalCap, undefined, 'config.seniors.totalCap が残っている');
  const u = P.build('seniors', 'uncapped', { seed: SEED });
  const v = Dopa.engine.view(u.state);
  assert.equal(v.phase, 'seniors');
  assert.equal(v.choices.length, Dopa.config.storage.maxBoxers);
  assert.equal(u.draft.ids.length, Dopa.config.seniors.max, '選べる上限の3人');
  const picked = u.draft.ids.map((id) => v.choices.find((c) => c.id === id));
  assert.ok(picked.every((c) => c && c.rank === 'S'), '評価 S の3人');
  const res = Dopa.engine.apply(u.state, { type: 'chooseSeniors', ids: u.draft.ids });
  assert.ok(!res.events.some((e) => e.type === 'rejected'));
  const bonus = Dopa.engine.view(res.state).seniorBonus;
  assert.ok(bonus > OLD_CAP, `合計 ${bonus} が前の上限 ${OLD_CAP} を超えない`);
  const S = Dopa.config.seniors;
  const gymFace = Dopa.config.perks.rare.find((p) => p.key === 'gymFace').effect.seniorBonus;
  const expected = picked.reduce((sum, c) => sum + (S.bonusByRank[c.rank] + (c.perks.includes('gymFace') ? gymFace : 0)) * S.affinity.find((a) => a.key === c.affinity).rate, 0);
  assert.ok(Math.abs(bonus - Math.round(expected * 1e4) / 1e4) < 1e-9, `合計 ${bonus} が相性をかけた和 ${expected} と違う`);
  // 3人のうち1人を外すと合計は下がる（頭を打っていない）
  const two = Dopa.engine.view(Dopa.engine.apply(u.state, { type: 'chooseSeniors', ids: u.draft.ids.slice(0, 2) }).state).seniorBonus;
  assert.ok(two < bonus, `2人の合計 ${two} が3人の合計 ${bonus} より小さくない`);
  // seniors:full と同じ選手・同じ候補（保存の並びと選びかけのほかは同じ）。選んだ3人は一覧の先頭
  const vf = Dopa.engine.view(P.build('seniors', 'full', { seed: SEED }).state);
  const byId = (list) => plain(list.slice().sort((a, b) => (a.id < b.id ? -1 : 1)));
  assert.deepEqual(byId(v.choices), byId(vf.choices));
  assert.deepEqual(plain(Object.assign({}, v, { choices: [] })), plain(Object.assign({}, vf, { choices: [] })));
  assert.deepEqual(plain(u.draft.ids), plain(v.choices.slice(0, 3).map((c) => c.id)), '選んだ3人は一覧の先頭');
});
