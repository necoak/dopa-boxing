'use strict';
// 選手作成の引き直しと、ガチャの目（T-172、M1.6、issue #4）のテスト。
// 企画書3節「初期値のガチャと引き直し」、docs/api.md 4〜7節の「M1.6 で足したもの」、D-056・D-061・D-065・D-066。

const test = require('node:test');
const assert = require('node:assert');
const { loadEngine } = require('../helpers/engine.js');

const Dopa = loadEngine();
const config = Dopa.config;
const plain = (value) => structuredClone(value);
const modeDef = (key) => config.modes.find((m) => m.key === key);

function step(st, action) {
  const out = Dopa.engine.apply(st, action);
  const bad = out.events.find((e) => e.type === 'rejected');
  if (bad) throw new Error('はじかれた: ' + action.type + ' / ' + bad.reason + '（phase=' + st.phase + '）');
  return out;
}

// 選手作成の結果（created）まで進める
function toCreated(o) {
  const opt = o || {};
  let st = Dopa.engine.create({ seed: opt.seed === undefined ? 1 : opt.seed, mode: opt.mode });
  st = step(st, { type: 'chooseMode', mode: opt.mode || 'normal' }).state;
  const out = step(st, { type: 'createBoxer', name: opt.name === undefined ? '引直' : opt.name, style: opt.style || 'boxer' });
  return { state: out.state, events: out.events };
}

// 抽選で決まるものだけを取り出す（名前とスタイルを除く）
function rolledPart(st) {
  return plain({
    height: st.boxer.height,
    reach: st.boxer.reach,
    reachKind: st.boxer.reachKind,
    fitClasses: st.boxer.fitClasses,
    growthType: st.boxer.growthType,
    genius: st.boxer.genius,
    perks: st.perks,
  });
}

// ---------------------------------------------------------------------------
// 1. config
// ---------------------------------------------------------------------------
test('引き直しの上限は config.create.rerollMax の3回（企画書3節・20節 #12、D-056）', () => {
  assert.strictEqual(config.create.rerollMax, 3);
});

// ---------------------------------------------------------------------------
// 2. actions と、はじかれる場合
// ---------------------------------------------------------------------------
test('reroll は created で残りがあるときだけ actions に出て、3回使うと消える', () => {
  let { state: st } = toCreated({ seed: 21 });
  for (let i = 0; i < config.create.rerollMax; i += 1) {
    assert.ok(Dopa.engine.actions(st).some((a) => a.type === 'reroll'), (i + 1) + '回目の前に reroll が出ない');
    st = step(st, { type: 'reroll' }).state;
    assert.strictEqual(st.phase, 'created');
  }
  const acts = Dopa.engine.actions(st);
  assert.ok(!acts.some((a) => a.type === 'reroll'), '残り0でも reroll が出ている');
  assert.ok(acts.some((a) => a.type === 'next'));
  assert.ok(acts.some((a) => a.type === 'back'));
});

test('残り0で reroll を渡すと noRerollLeft ではじかれ、state は変わらない', () => {
  let { state: st } = toCreated({ seed: 22 });
  for (let i = 0; i < config.create.rerollMax; i += 1) st = step(st, { type: 'reroll' }).state;
  const before = JSON.stringify(st);
  const out = Dopa.engine.apply(st, { type: 'reroll' });
  assert.deepStrictEqual(plain(out.events), [{ type: 'rejected', reason: 'noRerollLeft' }]);
  assert.strictEqual(JSON.stringify(out.state), before);
  assert.strictEqual(JSON.stringify(st), before, '渡した state が書き換えられた');
});

test('created 以外で reroll を渡すと notAllowed ではじかれ、state は変わらない', () => {
  let st = Dopa.engine.create({ seed: 23 });
  const check = (s) => {
    const before = JSON.stringify(s);
    const out = Dopa.engine.apply(s, { type: 'reroll' });
    assert.deepStrictEqual(plain(out.events), [{ type: 'rejected', reason: 'notAllowed' }], 'phase=' + s.phase);
    assert.strictEqual(JSON.stringify(out.state), before, 'phase=' + s.phase + ' で state が変わった');
    assert.ok(!Dopa.engine.actions(s).some((a) => a.type === 'reroll'), 'phase=' + s.phase + ' で reroll が出ている');
  };
  check(st); // mode
  st = step(st, { type: 'chooseMode', mode: 'normal' }).state;
  check(st); // create
  st = step(st, { type: 'createBoxer', name: 'あ', style: 'fighter' }).state;
  st = step(st, { type: 'next' }).state;
  check(st); // weightClass
  st = step(st, { type: 'chooseWeightClass', weightClass: Dopa.weight.selectable(st.boxer.fitClasses)[0] }).state;
  check(st); // seniors
  st = step(st, { type: 'chooseSeniors', ids: [] }).state;
  check(st); // gym
  st = step(st, { type: 'chooseGym', gym: st.gymCandidates[0].key }).state;
  check(st); // term か rankAnnounce
});

// ---------------------------------------------------------------------------
// 3. 引き直しの中身
// ---------------------------------------------------------------------------
test('引き直すと名前・スタイル・モード・id はそのままで、抽選の部分は Dopa.boxer.roll をいまの乱数から引いた結果になる', () => {
  for (const mode of ['normal', 'easy', 'veryEasy']) {
    for (let seed = 1; seed <= 30; seed += 1) {
      const { state: st } = toCreated({ seed, mode, name: '', style: 'fighter' });
      const out = step(st, { type: 'reroll' });
      const next = out.state;
      // 同じ抽選を、いまの乱数から自分で引く。名前は渡したもの（cleanName は乱数を引かない）
      const rng = Dopa.rng.create(st.rng);
      const want = Dopa.boxer.roll(rng, { name: st.boxer.name, style: st.boxer.style, mode: modeDef(mode) });
      assert.strictEqual(next.rng, rng.save(), '引き直しが roll 以外の乱数を引いている（名前・id など）');
      assert.strictEqual(next.boxer.name, st.boxer.name);
      assert.strictEqual(next.boxer.style, st.boxer.style);
      assert.strictEqual(next.boxer.id, st.boxer.id);
      assert.strictEqual(next.mode, st.mode);
      assert.strictEqual(next.phase, 'created');
      assert.strictEqual(next.boxer.height, want.height);
      assert.strictEqual(next.boxer.reach, want.reach);
      assert.deepStrictEqual(plain(next.boxer.fitClasses), plain(want.fitClasses));
      assert.strictEqual(next.boxer.growthType, want.growthType);
      assert.strictEqual(next.boxer.growthTypeKnown, false);
      assert.strictEqual(next.boxer.genius, want.genius);
      assert.deepStrictEqual(plain(next.abilities), plain(want.abilities));
      assert.deepStrictEqual(plain(next.perks), plain(want.perks));
      assert.strictEqual(next.peakTotal, Dopa.util.total(next.abilities));
      // 成長型は伏せたまま
      assert.strictEqual(Dopa.engine.view(next).boxer.growthType, null);
      assert.strictEqual(Dopa.engine.view(next).boxer.growthTypeLabel, null);
    }
  }
});

test('引き直すと抽選の結果が変わる（同じ結果を返し続けていない）', () => {
  let changed = 0;
  for (let seed = 1; seed <= 20; seed += 1) {
    const { state: st } = toCreated({ seed });
    const next = step(st, { type: 'reroll' }).state;
    if (JSON.stringify(rolledPart(next)) !== JSON.stringify(rolledPart(st)) || JSON.stringify(next.abilities) !== JSON.stringify(st.abilities)) {
      changed += 1;
    }
  }
  assert.strictEqual(changed, 20);
});

// ---------------------------------------------------------------------------
// 4. イベント
// ---------------------------------------------------------------------------
test('引き直しのイベントは boxerRerolled → boxerCreated → 特殊能力の数だけ perkGained', () => {
  let sawPerk = false;
  for (let seed = 1; seed <= 40; seed += 1) {
    let { state: st, events: first } = toCreated({ seed });
    const created1 = first.find((e) => e.type === 'boxerCreated');
    assert.deepStrictEqual(plain(created1.reroll), { max: 3, used: 0, left: 3 });
    for (let i = 1; i <= config.create.rerollMax; i += 1) {
      const out = step(st, { type: 'reroll' });
      st = out.state;
      const types = plain(out.events.map((e) => e.type));
      const wantTypes = ['boxerRerolled', 'boxerCreated'].concat(st.perks.map(() => 'perkGained'));
      assert.deepStrictEqual(plain(types), plain(wantTypes), 'seed=' + seed);
      assert.deepStrictEqual(plain(out.events[0]), { type: 'boxerRerolled', used: i, left: 3 - i, max: 3 });
      const created = out.events[1];
      // 1回目の boxerCreated と同じ形（同じ項目）
      assert.deepStrictEqual(plain(Object.keys(created).sort()), plain(Object.keys(created1).sort()));
      assert.strictEqual(created.name, st.boxer.name);
      assert.strictEqual(created.style, st.boxer.style);
      assert.strictEqual(created.height, st.boxer.height);
      assert.strictEqual(created.reach, st.boxer.reach);
      assert.strictEqual(created.genius, st.boxer.genius);
      assert.deepStrictEqual(plain(created.fitClasses), plain(st.boxer.fitClasses));
      assert.deepStrictEqual(plain(created.perks), plain(st.perks));
      assert.deepStrictEqual(plain(created.reroll), { max: 3, used: i, left: 3 - i });
      assert.deepStrictEqual(plain(created.reels), plain(Dopa.engine.view(st).gacha.reels));
      st.perks.forEach((key, k) => {
        sawPerk = true;
        assert.deepStrictEqual(plain(out.events[2 + k]), { type: 'perkGained', perk: key, from: 'create' });
      });
    }
  }
  assert.ok(sawPerk, '特殊能力を持つ引き直しが1度もなかった（テストが確かめられていない）');
});

// ---------------------------------------------------------------------------
// 5. view.reroll
// ---------------------------------------------------------------------------
test('view.reroll はどの局面にもあり、選手を作る前は used 0', () => {
  let st = Dopa.engine.create({ seed: 31 });
  assert.deepStrictEqual(plain(Dopa.engine.view(st).reroll), { max: 3, used: 0, left: 3 });
  st = step(st, { type: 'chooseMode', mode: 'normal' }).state;
  assert.deepStrictEqual(plain(Dopa.engine.view(st).reroll), { max: 3, used: 0, left: 3 });
  st = step(st, { type: 'createBoxer', name: 'あ', style: 'boxer' }).state;
  st = step(st, { type: 'reroll' }).state;
  // 結果カードまで、どの局面でも view.reroll がある
  let guard = 0;
  const phases = new Set();
  while (st.phase !== 'result') {
    guard += 1;
    assert.ok(guard < 4000);
    const v = Dopa.engine.view(st);
    phases.add(st.phase);
    assert.deepStrictEqual(plain(v.reroll), { max: 3, used: 1, left: 2 }, 'phase=' + st.phase);
    if (st.phase !== 'created') assert.strictEqual(v.gacha, null, 'phase=' + st.phase + ' で gacha が null でない');
    const usable = Dopa.engine.actions(st).filter((a) => a.type !== 'back' && a.type !== 'quit' && a.type !== 'reroll');
    st = Dopa.engine.apply(st, usable[0]).state;
  }
  const v = Dopa.engine.view(st);
  assert.deepStrictEqual(plain(v.reroll), { max: 3, used: 1, left: 2 });
  assert.strictEqual(v.gacha, null);
  assert.ok(phases.has('term'));
});

// ---------------------------------------------------------------------------
// 6. 回数は戻らない
// ---------------------------------------------------------------------------
test('back で create や mode まで戻って進み直しても、引き直しの回数は戻らない（D-061）', () => {
  let { state: st } = toCreated({ seed: 41 });
  st = step(st, { type: 'reroll' }).state;
  st = step(st, { type: 'reroll' }).state;
  assert.strictEqual(Dopa.engine.view(st).reroll.used, 2);
  // created → back → create → createBoxer → created
  st = step(st, { type: 'back' }).state;
  assert.strictEqual(st.phase, 'create');
  assert.strictEqual(Dopa.engine.view(st).reroll.used, 2);
  st = step(st, { type: 'createBoxer', name: 'い', style: 'fighter' }).state;
  assert.strictEqual(Dopa.engine.view(st).reroll.used, 2);
  // mode まで戻って進み直す
  st = step(st, { type: 'back' }).state;
  st = step(st, { type: 'back' }).state;
  assert.strictEqual(st.phase, 'mode');
  assert.strictEqual(Dopa.engine.view(st).reroll.used, 2);
  st = step(st, { type: 'chooseMode', mode: 'normal' }).state;
  st = step(st, { type: 'createBoxer', name: 'う', style: 'boxer' }).state;
  assert.deepStrictEqual(plain(Dopa.engine.view(st).reroll), { max: 3, used: 2, left: 1 });
  // weightClass から戻っても同じ
  st = step(st, { type: 'next' }).state;
  st = step(st, { type: 'back' }).state;
  assert.strictEqual(st.phase, 'created');
  assert.strictEqual(Dopa.engine.view(st).reroll.used, 2);
  st = step(st, { type: 'reroll' }).state;
  st = step(st, { type: 'back' }).state;
  st = step(st, { type: 'createBoxer', name: 'え', style: 'boxer' }).state;
  assert.ok(!Dopa.engine.actions(st).some((a) => a.type === 'reroll'), '戻ったら引き直しが増えた');
  assert.strictEqual(Dopa.engine.apply(st, { type: 'reroll' }).events[0].reason, 'noRerollLeft');
  // 新しい state を作ったときだけ 0 に戻る
  assert.deepStrictEqual(plain(Dopa.engine.view(Dopa.engine.create({ seed: 41 })).reroll), { max: 3, used: 0, left: 3 });
});

// ---------------------------------------------------------------------------
// 7. 前の結果には戻れない
// ---------------------------------------------------------------------------
test('引き直したあとに back で戻って決め直すと、最後に引いた結果が出る（名前とスタイルは決め直したもの）', () => {
  for (let seed = 1; seed <= 40; seed += 1) {
    const { state: first } = toCreated({ seed, style: 'boxer', name: '一回目' });
    let st = step(first, { type: 'reroll' }).state;
    st = step(st, { type: 'reroll' }).state;
    const last = st;
    st = step(st, { type: 'back' }).state;
    const rngBefore = st.rng;
    const out = step(st, { type: 'createBoxer', name: '決め直し', style: 'fighter' });
    st = out.state;
    // 決め直しでは抽選の乱数を引かない（名前を入れたので乱数は進まない）
    assert.strictEqual(st.rng, rngBefore, '戻って決め直すたびに乱数が進む（無料の引き直しになる）');
    assert.strictEqual(st.boxer.name, '決め直し');
    assert.strictEqual(st.boxer.style, 'fighter');
    assert.strictEqual(st.boxer.id, last.boxer.id);
    assert.deepStrictEqual(rolledPart(st), rolledPart(last), 'seed=' + seed + ' 最後に引いた結果が出ていない');
    // スタイルの+5 は新しいスタイルにかかる：ボクサー（スピード・テクニック）→ ファイター（パンチ力・タフネス）
    const bonus = config.create.styleBonus;
    const want = Object.assign({}, plain(last.abilities));
    for (const key of config.styles.find((s) => s.key === 'boxer').bonus) want[key] -= bonus;
    for (const key of config.styles.find((s) => s.key === 'fighter').bonus) want[key] += bonus;
    assert.deepStrictEqual(plain(st.abilities), want, 'seed=' + seed);
    assert.strictEqual(st.peakTotal, Dopa.util.total(st.abilities));
    // 1回目の結果ではない（スタイルをボクサーに戻した能力と、抽選の部分の組が1回目と違う）
    const asBoxer = plain(st.abilities);
    for (const key of config.styles.find((s) => s.key === 'fighter').bonus) asBoxer[key] -= bonus;
    for (const key of config.styles.find((s) => s.key === 'boxer').bonus) asBoxer[key] += bonus;
    assert.notDeepStrictEqual([rolledPart(st), asBoxer], [rolledPart(first), plain(first.abilities)]);
    // イベントも最後に引いた結果
    const created = out.events.find((e) => e.type === 'boxerCreated');
    assert.strictEqual(created.name, '決め直し');
    assert.strictEqual(created.height, last.boxer.height);
    assert.deepStrictEqual(plain(created.reels), plain(Dopa.engine.view(st).gacha.reels));
    assert.deepStrictEqual(plain(created.reroll), { max: 3, used: 2, left: 1 });
    // 何度戻って決め直しても同じ結果
    let again = step(st, { type: 'back' }).state;
    again = step(again, { type: 'createBoxer', name: '決め直し', style: 'fighter' }).state;
    assert.deepStrictEqual(rolledPart(again), rolledPart(st));
    assert.deepStrictEqual(plain(again.abilities), plain(st.abilities));
  }
});

test('引き直しのあとの決め直しでも、天才型の分はそのまま残り、名前が空ならおまかせの名前になる', () => {
  // 超接待は天才型が多いので、天才型を引き直しで引くシードを探す
  let found = 0;
  for (let seed = 1; seed <= 300 && found < 5; seed += 1) {
    const { state: first } = toCreated({ seed, mode: 'veryEasy', style: 'boxerFighter' });
    const last = step(first, { type: 'reroll' }).state;
    if (!last.boxer.genius) continue;
    found += 1;
    let st = step(last, { type: 'back' }).state;
    st = step(st, { type: 'createBoxer', name: '', style: 'boxerFighter' }).state;
    assert.strictEqual(st.boxer.genius, true);
    assert.deepStrictEqual(plain(st.abilities), plain(last.abilities));
    assert.ok(st.boxer.name.length > 0);
  }
  assert.ok(found > 0, '天才型を引き直しで引くシードがなかった');
});

// ---------------------------------------------------------------------------
// 13. 引き直す前でも、戻って決め直すと1回目の結果が出る（D-065。完了条件7 の後半を置き換えた）
// ---------------------------------------------------------------------------
// 名前・スタイル・モードから、抽選の記録（base と天才型）で能力がどうなるべきかを自分で足す
function composeByHand(base, styleKey, genius, mode) {
  const style = config.styles.find((s) => s.key === styleKey);
  const out = {};
  for (const key of config.abilityKeys) {
    const add = (style.bonus.indexOf(key) >= 0 ? config.create.styleBonus : 0) + (genius ? mode.geniusBonus : 0);
    out[key] = Math.min(mode.abilityCap, Math.max(0, base[key] + add));
  }
  return out;
}

test('引き直す前に back で create へ戻って決め直すと、1回目の結果が出る（乱数も id の乱数も引かない。D-065）', () => {
  const styles = config.styles.map((s) => s.key);
  for (const mode of ['normal', 'easy', 'veryEasy']) {
    for (let seed = 1; seed <= 40; seed += 1) {
      const { state: first } = toCreated({ seed, mode, style: 'boxer', name: '一回目' });
      const firstBase = plain(first.reroll.last.base);
      assert.strictEqual(first.reroll.used, 0);
      let st = first;
      // 何度戻って、名前とスタイルを変えて決め直しても、抽選の部分は1回目のまま
      for (let k = 0; k < 4; k += 1) {
        st = step(st, { type: 'back' }).state;
        assert.strictEqual(st.phase, 'create');
        const rngBefore = st.rng;
        const style = styles[(seed + k) % styles.length];
        const out = step(st, { type: 'createBoxer', name: '決め直し' + k, style });
        st = out.state;
        const where = 'mode=' + mode + ' seed=' + seed + ' k=' + k;
        assert.strictEqual(st.rng, rngBefore, '決め直しで乱数が進んだ（新しい抽選をしている） ' + where);
        assert.strictEqual(st.boxer.id, first.boxer.id, where);
        assert.strictEqual(st.boxer.name, '決め直し' + k);
        assert.strictEqual(st.boxer.style, style);
        assert.deepStrictEqual(rolledPart(st), rolledPart(first), '1回目の結果が出ていない ' + where);
        // スタイルの+5 は決め直したスタイルにかかる
        assert.deepStrictEqual(plain(st.abilities), composeByHand(firstBase, style, first.boxer.genius, modeDef(mode)), where);
        assert.strictEqual(st.peakTotal, Dopa.util.total(st.abilities));
        assert.deepStrictEqual(plain(st.reroll), plain(first.reroll), '抽選の記録が変わった ' + where);
        // イベントは1回目と同じ形で、引き直しの回数は 0 のまま
        const created = out.events.find((e) => e.type === 'boxerCreated');
        assert.deepStrictEqual(plain(created.reroll), { max: 3, used: 0, left: 3 });
        assert.deepStrictEqual(plain(created.reels), plain(Dopa.engine.view(st).gacha.reels));
        assert.deepStrictEqual(
          plain(out.events.filter((e) => e.type === 'perkGained').map((e) => e.perk)),
          plain(first.perks)
        );
      }
      // スタイルを1回目と同じに戻せば、能力も1回目とまったく同じ
      st = step(st, { type: 'back' }).state;
      st = step(st, { type: 'createBoxer', name: '一回目', style: 'boxer' }).state;
      assert.deepStrictEqual(plain(st.boxer), plain(first.boxer));
      assert.deepStrictEqual(plain(st.abilities), plain(first.abilities));
      assert.deepStrictEqual(plain(st.perks), plain(first.perks));
    }
  }
});

// 13-b は D-066 で期待が変わった。もとは「モードを変えると1回目の結果に新しいモードの天才型の分と上限をかけ直す」だったが、
// それだと超接待（天才型が多い）で引いた天才型を通常へ持ち出せる。D-066 で、抽選の結果は引いたときのモードに結びつき、
// 同じモードを選び直したときだけ記録の結果が出て、別のモードでは新しく引く（引き直しを1回使う）ことになった
test('引き直す前に mode まで戻って同じモードを選び直すと1回目の結果、別のモードなら新しく引く（D-065・D-066）', () => {
  let genius = 0;
  for (let seed = 1; seed <= 400; seed += 1) {
    const { state: first } = toCreated({ seed, mode: 'veryEasy', style: 'boxer', name: 'モード' });
    assert.strictEqual(first.reroll.last.mode, 'veryEasy', '抽選の記録に引いたときのモードがない');
    for (const next of ['normal', 'easy', 'veryEasy']) {
      let st = step(first, { type: 'back' }).state;
      st = step(st, { type: 'back' }).state;
      assert.strictEqual(st.phase, 'mode');
      st = step(st, { type: 'chooseMode', mode: next }).state;
      const rngBefore = st.rng;
      const out = step(st, { type: 'createBoxer', name: 'モード', style: 'fighter' });
      st = out.state;
      const where = 'seed=' + seed + ' mode=' + next;
      assert.strictEqual(st.mode, next);
      assert.strictEqual(st.boxer.id, first.boxer.id, where);
      if (next === 'veryEasy') {
        // 同じモード：記録の結果（乱数を引かない）
        assert.strictEqual(st.rng, rngBefore, where);
        assert.deepStrictEqual(rolledPart(st), rolledPart(first), where);
        assert.deepStrictEqual(plain(st.abilities), composeByHand(first.reroll.last.base, 'fighter', first.boxer.genius, modeDef(next)), where);
        assert.strictEqual(st.reroll.used, 0);
        assert.ok(!out.events.some((e) => e.type === 'boxerRerolled'), where);
      } else {
        // 別のモード：いまの乱数からそのモードで引く。引き直しを1回使う
        const rng = Dopa.rng.create(rngBefore);
        const want = Dopa.boxer.roll(rng, { name: 'モード', style: 'fighter', mode: modeDef(next) });
        assert.strictEqual(st.rng, rng.save(), where);
        assert.strictEqual(st.boxer.genius, want.genius, where);
        assert.strictEqual(st.boxer.height, want.height, where);
        assert.deepStrictEqual(plain(st.abilities), plain(want.abilities), where);
        assert.deepStrictEqual(plain(st.perks), plain(want.perks), where);
        assert.deepStrictEqual(plain(st.reroll.last.base), plain(want.base), where);
        assert.strictEqual(st.reroll.last.mode, next, where);
        assert.strictEqual(st.reroll.used, 1, where);
        assert.strictEqual(out.events[0].type, 'boxerRerolled', where);
      }
    }
    if (first.boxer.genius) genius += 1;
  }
  assert.ok(genius >= 5, '天才型の1回目が少なすぎる（' + genius + '）');
});

test('引き直す前に戻ってから引き直すと、いまの乱数から引き、そのあと戻ると最後に引き直した結果が出る', () => {
  for (let seed = 1; seed <= 30; seed += 1) {
    const { state: first } = toCreated({ seed });
    let st = step(first, { type: 'back' }).state;
    st = step(st, { type: 'createBoxer', name: '二', style: 'fighter' }).state;
    const rng = Dopa.rng.create(st.rng);
    const want = Dopa.boxer.roll(rng, { name: '二', style: 'fighter', mode: modeDef('normal') });
    const rerolled = step(st, { type: 'reroll' }).state;
    assert.strictEqual(rerolled.rng, rng.save());
    assert.strictEqual(rerolled.boxer.height, want.height);
    assert.deepStrictEqual(plain(rerolled.abilities), plain(want.abilities));
    st = step(rerolled, { type: 'back' }).state;
    st = step(st, { type: 'createBoxer', name: '三', style: 'fighter' }).state;
    assert.deepStrictEqual(rolledPart(st), rolledPart(rerolled));
    assert.deepStrictEqual(plain(st.abilities), plain(rerolled.abilities));
  }
});

test('戻る・決め直す・モードの決め直し・引き直すをどう混ぜても、1つの state で出る抽選の結果は「1回目＋引き直し3回」の4通りまで（D-065・D-066）', () => {
  const pick = Dopa.rng.create(9001);
  let lockedHits = 0;
  let modeRedraws = 0;
  for (let seed = 1; seed <= 60; seed += 1) {
    let st = Dopa.engine.create({ seed });
    const seen = new Set();
    let draws = 0;
    for (let i = 0; i < 300; i += 1) {
      let action;
      if (st.phase === 'mode') {
        // モードの決め直しも混ぜる（D-066）。選べないモード（残り0で記録と違うモード）は modeLocked ではじかれ、
        // state は変わらず、actions にも出ない。そのときは actions から選び直す
        action = { type: 'chooseMode', mode: pick.pick(['normal', 'easy', 'veryEasy']) };
        const listed = Dopa.engine.actions(st).filter((a) => a.type === 'chooseMode').map((a) => a.mode);
        const locked = Dopa.engine.view(st).choices.find((c) => c.key === action.mode).locked;
        assert.strictEqual(listed.indexOf(action.mode) < 0, locked, 'seed=' + seed + ' actions と choices の locked が食い違う');
        if (locked) {
          lockedHits += 1;
          const before = JSON.stringify(st);
          const out = Dopa.engine.apply(st, action);
          assert.deepStrictEqual(plain(out.events), [{ type: 'rejected', reason: 'modeLocked' }]);
          assert.strictEqual(JSON.stringify(out.state), before);
          assert.strictEqual(st.reroll.used, config.create.rerollMax, 'seed=' + seed + ' 残りがあるのに選べない');
          action = { type: 'chooseMode', mode: pick.pick(listed) };
        }
      }
      else if (st.phase === 'create' && pick.chance(0.2)) action = { type: 'back' };
      else if (st.phase === 'create') {
        action = { type: 'createBoxer', name: pick.chance(0.5) ? '' : '混', style: pick.pick(config.styles).key };
      } else if (st.phase === 'created') {
        const acts = Dopa.engine.actions(st).filter((a) => a.type !== 'quit');
        action = pick.pick(acts);
      } else action = { type: 'back' };
      const out = step(st, action);
      if (out.events.some((e) => e.type === 'boxerRerolled')) {
        draws += 1;
        if (action.type === 'createBoxer') modeRedraws += 1;
      }
      st = out.state;
      if (st.phase === 'created') {
        seen.add(JSON.stringify([rolledPart(st), st.reroll.last.base, st.boxer.id]));
        // いまの選手は、いまのモードで引いたもの（D-066）
        assert.strictEqual(st.reroll.last.mode, st.mode, 'seed=' + seed + ' 別のモードで引いた選手が出た');
      }
    }
    assert.ok(draws <= config.create.rerollMax, 'seed=' + seed + ' 引き直しが ' + draws + ' 回通った');
    assert.ok(seen.size <= 1 + draws, 'seed=' + seed + ' 抽選の結果が ' + seen.size + ' 通り出た（引き直し ' + draws + ' 回）');
  }
  // モードを変えた引き直しと、選べないモードの両方を通ったか
  assert.ok(modeRedraws > 0, 'モードを変えて新しく引く場合を通っていない');
  assert.ok(lockedHits > 0, '選べないモードの場合を通っていない');
  // 新しい state を作ったときだけ、記録がなくなって新しく抽選する
  assert.deepStrictEqual(plain(Dopa.engine.create({ seed: 1 }).reroll), { used: 0, last: null });
});

test('戻って決め直すときに名前が空なら、おまかせの名前の分だけ乱数を引く（抽選の乱数は引かない）', () => {
  for (let seed = 1; seed <= 30; seed += 1) {
    const { state: first } = toCreated({ seed, name: '' });
    const back = step(first, { type: 'back' }).state;
    const st = step(back, { type: 'createBoxer', name: '', style: 'boxer' }).state;
    const rng = Dopa.rng.create(back.rng);
    const name = Dopa.boxer.randomName(rng);
    assert.strictEqual(st.boxer.name, name);
    assert.strictEqual(st.rng, rng.save());
    assert.deepStrictEqual(rolledPart(st), rolledPart(first));
    assert.deepStrictEqual(plain(st.abilities), plain(first.abilities));
  }
});

test('1回目の抽選は、M1.6 の前と同じく Dopa.boxer.roll と id の乱数だけを引く', () => {
  for (const mode of ['normal', 'easy', 'veryEasy']) {
    for (let seed = 1; seed <= 30; seed += 1) {
      let st = Dopa.engine.create({ seed, mode });
      st = step(st, { type: 'chooseMode', mode }).state;
      const out = step(st, { type: 'createBoxer', name: '', style: 'boxerFighter' });
      const rng = Dopa.rng.create(st.rng);
      const want = Dopa.boxer.roll(rng, { name: '', style: 'boxerFighter', mode: modeDef(mode) });
      const id = 'b' + st.seed + '-' + rng.int(1000000);
      assert.strictEqual(out.state.rng, rng.save());
      assert.strictEqual(out.state.boxer.id, id);
      assert.strictEqual(out.state.boxer.name, want.name);
      assert.deepStrictEqual(plain(out.state.abilities), plain(want.abilities));
    }
  }
});

test('boxer.compose は roll の中の足し方と同じ（base にスタイルの+5・天才型の分を足し、上限で止める）', () => {
  for (const mode of config.modes) {
    for (let seed = 1; seed <= 200; seed += 1) {
      for (const style of config.styles) {
        const r = Dopa.boxer.roll(Dopa.rng.create(seed), { name: 'x', style: style.key, mode });
        assert.deepStrictEqual(plain(Dopa.boxer.compose(r.base, style.key, r.genius, mode)), plain(r.abilities));
        for (const key of config.abilityKeys) {
          const add = (style.bonus.indexOf(key) >= 0 ? config.create.styleBonus : 0) + (r.genius ? mode.geniusBonus : 0);
          assert.strictEqual(r.abilities[key], Math.min(mode.abilityCap, Math.max(0, r.base[key] + add)));
        }
      }
    }
  }
});

// ---------------------------------------------------------------------------
// 14. 抽選の結果は、引いたときのモードに結びつく（D-066）
// ---------------------------------------------------------------------------
// created から mode まで戻る
function toModeAgain(st) {
  let cur = step(st, { type: 'back' }).state;
  cur = step(cur, { type: 'back' }).state;
  assert.strictEqual(cur.phase, 'mode');
  return cur;
}

test('抽選の記録には引いたときのモードが入り、引き直しでも替わる（D-066）', () => {
  for (const mode of ['normal', 'easy', 'veryEasy']) {
    const { state: first } = toCreated({ seed: 61, mode });
    assert.strictEqual(first.reroll.last.mode, mode);
    const re = step(first, { type: 'reroll' }).state;
    assert.strictEqual(re.reroll.last.mode, mode);
  }
});

test('別のモードで決め直すと、記録を捨てていまの乱数からそのモードで引き、引き直しを1回使う（D-066）', () => {
  for (let seed = 1; seed <= 40; seed += 1) {
    const { state: first } = toCreated({ seed, mode: 'normal', name: '' });
    let st = step(first, { type: 'reroll' }).state; // used 1
    st = toModeAgain(st);
    st = step(st, { type: 'chooseMode', mode: 'easy' }).state;
    const rngBefore = st.rng;
    // 名前が空なら、おまかせの名前の乱数は引いてよい（roll の中で引く）
    const out = step(st, { type: 'createBoxer', name: '', style: 'boxerFighter' });
    const rng = Dopa.rng.create(rngBefore);
    const want = Dopa.boxer.roll(rng, { name: '', style: 'boxerFighter', mode: modeDef('easy') });
    const where = 'seed=' + seed;
    assert.strictEqual(out.state.rng, rng.save(), where + ' 抽選のほかに乱数を引いた（id は引き直さない）');
    assert.strictEqual(out.state.boxer.id, first.boxer.id, where);
    assert.strictEqual(out.state.boxer.name, want.name, where);
    assert.strictEqual(out.state.boxer.style, 'boxerFighter');
    assert.strictEqual(out.state.mode, 'easy');
    assert.strictEqual(out.state.phase, 'created');
    assert.strictEqual(out.state.boxer.growthType, want.growthType);
    assert.strictEqual(out.state.boxer.growthTypeKnown, false);
    assert.strictEqual(out.state.boxer.genius, want.genius);
    assert.deepStrictEqual(plain(out.state.abilities), plain(want.abilities));
    assert.deepStrictEqual(plain(out.state.perks), plain(want.perks));
    assert.strictEqual(out.state.peakTotal, Dopa.util.total(out.state.abilities));
    assert.deepStrictEqual(plain(out.state.reroll.last.base), plain(want.base));
    assert.strictEqual(out.state.reroll.last.mode, 'easy');
    assert.strictEqual(out.state.reroll.used, 2);
    // イベントは引き直しと同じ：boxerRerolled → boxerCreated → perkGained
    const types = plain(out.events.map((e) => e.type));
    assert.deepStrictEqual(types, ['boxerRerolled', 'boxerCreated'].concat(plain(want.perks).map(() => 'perkGained')), where);
    assert.deepStrictEqual(plain(out.events[0]), { type: 'boxerRerolled', used: 2, left: 1, max: 3 });
    assert.deepStrictEqual(plain(out.events[1].reroll), { max: 3, used: 2, left: 1 });
    assert.deepStrictEqual(plain(out.events[1].reels), plain(Dopa.engine.view(out.state).gacha.reels));
    // その後 create まで戻って決め直すと、この新しい結果が出る（乱数を引かない）
    let again = step(out.state, { type: 'back' }).state;
    const r2 = again.rng;
    again = step(again, { type: 'createBoxer', name: '再', style: 'boxerFighter' }).state;
    assert.strictEqual(again.rng, r2);
    assert.deepStrictEqual(rolledPart(again), rolledPart(out.state));
    assert.deepStrictEqual(plain(again.abilities), plain(out.state.abilities));
    assert.strictEqual(again.reroll.used, 2);
  }
});

test('別のモードで引いたあと、もとのモードへ戻すのも別のモードなので、もう1回使う（1回目の結果には戻れない）', () => {
  for (let seed = 1; seed <= 30; seed += 1) {
    const { state: first } = toCreated({ seed, mode: 'veryEasy', name: '往復' });
    let st = toModeAgain(first);
    st = step(st, { type: 'chooseMode', mode: 'normal' }).state;
    st = step(st, { type: 'createBoxer', name: '往復', style: 'boxer' }).state;
    assert.strictEqual(st.reroll.used, 1);
    st = toModeAgain(st);
    st = step(st, { type: 'chooseMode', mode: 'veryEasy' }).state;
    const rngBefore = st.rng;
    const out = step(st, { type: 'createBoxer', name: '往復', style: 'boxer' });
    assert.strictEqual(out.state.reroll.used, 2);
    assert.strictEqual(out.events[0].type, 'boxerRerolled');
    assert.notStrictEqual(out.state.rng, rngBefore);
    assert.notDeepStrictEqual(plain(out.state.reroll.last.base), plain(first.reroll.last.base), 'seed=' + seed + ' 1回目の結果に戻った');
  }
});

test('残りが0のとき、記録と違うモードは modeLocked ではじかれ、actions に出ず、view.choices に locked が立つ（D-066）', () => {
  let { state: st } = toCreated({ seed: 71, mode: 'veryEasy' });
  // 選手を引いたあとで残りがあるときは、別のモードは選べるが、引き直しを1回使う印が立つ
  let atMode = toModeAgain(st);
  let choices = Dopa.engine.view(atMode).choices;
  assert.deepStrictEqual(
    plain(choices.map((c) => [c.key, c.usesReroll, c.locked])),
    [['normal', true, false], ['easy', true, false], ['veryEasy', false, false]]
  );
  assert.deepStrictEqual(
    plain(Dopa.engine.actions(atMode).filter((a) => a.type === 'chooseMode').map((a) => a.mode)),
    ['normal', 'easy', 'veryEasy']
  );
  for (let i = 0; i < config.create.rerollMax; i += 1) st = step(st, { type: 'reroll' }).state;
  atMode = toModeAgain(st);
  assert.deepStrictEqual(plain(Dopa.engine.view(atMode).reroll), { max: 3, used: 3, left: 0 });
  choices = Dopa.engine.view(atMode).choices;
  assert.deepStrictEqual(
    plain(choices.map((c) => [c.key, c.usesReroll, c.locked])),
    [['normal', true, true], ['easy', true, true], ['veryEasy', false, false]]
  );
  // actions には選べるモードだけが出る（actions に出る操作は、はじかれない）
  assert.deepStrictEqual(
    plain(Dopa.engine.actions(atMode).map((a) => a.type === 'chooseMode' ? a.mode : a.type)),
    ['veryEasy']
  );
  for (const mode of ['normal', 'easy']) {
    const before = JSON.stringify(atMode);
    const out = Dopa.engine.apply(atMode, { type: 'chooseMode', mode });
    assert.deepStrictEqual(plain(out.events), [{ type: 'rejected', reason: 'modeLocked' }]);
    assert.strictEqual(JSON.stringify(out.state), before);
    assert.strictEqual(JSON.stringify(atMode), before, '渡した state が書き換えられた');
  }
  // 知らないモードはいまどおり unknownMode
  assert.strictEqual(Dopa.engine.apply(atMode, { type: 'chooseMode', mode: 'hard' }).events[0].reason, 'unknownMode');
  // 同じモードは選べて、最後に引いた結果が出る
  let ok = step(atMode, { type: 'chooseMode', mode: 'veryEasy' }).state;
  ok = step(ok, { type: 'createBoxer', name: '同じ', style: st.boxer.style }).state;
  assert.deepStrictEqual(rolledPart(ok), rolledPart(st));
  assert.deepStrictEqual(plain(ok.abilities), plain(st.abilities));
});

test('局面 create で記録と違うモードのまま残り0の state（作り替えたもの）は、createBoxer も modeLocked ではじく', () => {
  let { state: st } = toCreated({ seed: 72, mode: 'veryEasy' });
  for (let i = 0; i < config.create.rerollMax; i += 1) st = step(st, { type: 'reroll' }).state;
  st = step(st, { type: 'back' }).state;
  const tampered = JSON.parse(JSON.stringify(st));
  tampered.mode = 'normal';
  const before = JSON.stringify(tampered);
  const out = Dopa.engine.apply(tampered, { type: 'createBoxer', name: 'x', style: 'boxer' });
  assert.deepStrictEqual(plain(out.events), [{ type: 'rejected', reason: 'modeLocked' }]);
  assert.strictEqual(JSON.stringify(out.state), before);
});

test('選手をまだ引いていない state では、どのモードも自由に選べ、印は立たない', () => {
  let st = Dopa.engine.create({ seed: 73 });
  for (const c of Dopa.engine.view(st).choices) {
    assert.strictEqual(c.usesReroll, false);
    assert.strictEqual(c.locked, false);
  }
  // mode → create → back → 別のモード → create を何度しても、引き直しは使わない
  for (const mode of ['veryEasy', 'normal', 'easy', 'veryEasy']) {
    assert.strictEqual(st.phase, 'mode');
    assert.ok(Dopa.engine.actions(st).some((a) => a.type === 'chooseMode' && a.mode === mode));
    st = step(st, { type: 'chooseMode', mode }).state;
    st = step(st, { type: 'back' }).state;
  }
  st = step(st, { type: 'chooseMode', mode: 'easy' }).state;
  const out = step(st, { type: 'createBoxer', name: '初', style: 'boxer' });
  assert.ok(!out.events.some((e) => e.type === 'boxerRerolled'));
  assert.strictEqual(out.state.reroll.used, 0);
  assert.strictEqual(out.state.reroll.last.mode, 'easy');
});

test('超接待で引いた天才型は通常へ持ち出せない：通常で出る選手は、いつも通常の確率で引いたもの（D-066）', () => {
  let carried = 0;
  let geniusFirst = 0;
  let normalGenius = 0;
  for (let seed = 1; seed <= 600; seed += 1) {
    const { state: first } = toCreated({ seed, mode: 'veryEasy', name: '持出' });
    if (!first.boxer.genius) continue;
    geniusFirst += 1;
    let st = toModeAgain(first);
    st = step(st, { type: 'chooseMode', mode: 'normal' }).state;
    const rng = Dopa.rng.create(st.rng);
    st = step(st, { type: 'createBoxer', name: '持出', style: 'boxer' }).state;
    const want = Dopa.boxer.roll(rng, { name: '持出', style: 'boxer', mode: modeDef('normal') });
    assert.strictEqual(st.boxer.genius, want.genius, 'seed=' + seed);
    assert.deepStrictEqual(plain(st.reroll.last.base), plain(want.base));
    if (JSON.stringify(st.reroll.last.base) === JSON.stringify(first.reroll.last.base)) carried += 1;
    if (st.boxer.genius) normalGenius += 1;
  }
  assert.ok(geniusFirst >= 50, '超接待の天才型が少なすぎる（' + geniusFirst + '）');
  assert.strictEqual(carried, 0, '超接待の抽選の結果が通常に持ち出された');
  // 通常の天才型は 2%（企画書3節）。超接待の天才型を持ち出せたら 100% になる
  assert.ok(normalGenius <= geniusFirst * 0.1, '通常で天才型が多すぎる（' + normalGenius + ' / ' + geniusFirst + '）');
});

// ---------------------------------------------------------------------------
// 8. ガチャの目
// ---------------------------------------------------------------------------
function checkReels(st) {
  const v = Dopa.engine.view(st);
  assert.ok(v.gacha && Array.isArray(v.gacha.reels));
  const reels = v.gacha.reels;
  assert.strictEqual(reels.length, 9);
  assert.deepStrictEqual(
    plain(reels.map((r) => r.key)),
    plain(['physique'].concat(config.abilityKeys, ['talent']))
  );
  // 体格
  const ph = reels[0];
  assert.deepStrictEqual(plain(Object.keys(ph).sort()), ['fitClasses', 'gold', 'height', 'key', 'kind', 'reach', 'reachKind'].sort());
  assert.strictEqual(ph.kind, 'physique');
  assert.strictEqual(ph.height, v.boxer.height);
  assert.strictEqual(ph.reach, v.boxer.reach);
  assert.deepStrictEqual(plain(ph.fitClasses), plain(v.boxer.fitClasses));
  assert.ok(['long', 'short', 'even'].indexOf(ph.reachKind) >= 0);
  const diff = ph.reach - ph.height;
  const th = config.physique.reachBonus.threshold;
  assert.strictEqual(ph.reachKind, diff >= th ? 'long' : diff <= -th ? 'short' : 'even');
  assert.strictEqual(ph.gold, false);
  // 7能力
  config.abilityKeys.forEach((key, i) => {
    const r = reels[1 + i];
    assert.deepStrictEqual(plain(Object.keys(r).sort()), ['gold', 'key', 'kind', 'label', 'rank', 'value'].sort());
    assert.strictEqual(r.kind, 'ability');
    assert.strictEqual(r.key, v.abilities[i].key);
    assert.strictEqual(r.label, v.abilities[i].label);
    assert.strictEqual(r.value, v.abilities[i].value);
    assert.strictEqual(r.rank, v.abilities[i].rank);
    assert.strictEqual(r.gold, false);
  });
  // 素質
  const t = reels[8];
  assert.deepStrictEqual(plain(Object.keys(t).sort()), ['faces', 'gold', 'key', 'kind', 'perks'].sort());
  assert.strictEqual(t.kind, 'talent');
  assert.deepStrictEqual(plain(t.perks), plain(v.perks));
  const kinds = v.perks.map((p) => p.kind);
  let want;
  if (v.boxer.genius) want = ['genius'];
  else {
    want = [];
    if (kinds.some((k) => k !== 'minus')) want.push('perk');
    if (kinds.some((k) => k === 'minus')) want.push('minus');
    if (!want.length) want = ['none'];
  }
  assert.deepStrictEqual(plain(t.faces), want);
  assert.strictEqual(t.gold, v.boxer.genius || kinds.indexOf('rare') >= 0);
  // 成長型の手がかりを含まない
  const text = JSON.stringify(v.gacha);
  for (const g of config.growthTypes) {
    assert.ok(text.indexOf(JSON.stringify(g.key)) < 0, '成長型のキー ' + g.key + ' が入っている');
    assert.ok(text.indexOf(g.label) < 0, '成長型の名前 ' + g.label + ' が入っている');
  }
  assert.ok(text.indexOf('growth') < 0, 'growth を含む項目がある');
  return t;
}

test('view.gacha と boxerCreated の reels は docs/api.md 7節の形で、view と一致し、成長型の手がかりを含まない', () => {
  const faces = new Set();
  let gold = 0;
  for (const mode of ['normal', 'veryEasy']) {
    for (let seed = 1; seed <= 150; seed += 1) {
      let { state: st, events } = toCreated({ seed, mode });
      const t = checkReels(st);
      faces.add(JSON.stringify(t.faces));
      if (t.gold) gold += 1;
      assert.deepStrictEqual(plain(events.find((e) => e.type === 'boxerCreated').reels), plain(Dopa.engine.view(st).gacha.reels));
      const out = step(st, { type: 'reroll' });
      st = out.state;
      const t2 = checkReels(st);
      faces.add(JSON.stringify(t2.faces));
      assert.deepStrictEqual(plain(out.events.find((e) => e.type === 'boxerCreated').reels), plain(Dopa.engine.view(st).gacha.reels));
    }
  }
  // 素質の目の4つの出方と、金色の目がどれも出ている（確かめられていないものがない）
  for (const f of ['["genius"]', '["perk"]', '["minus"]', '["perk","minus"]', '["none"]']) {
    assert.ok(faces.has(f), f + ' の目が1度も出なかった');
  }
  assert.ok(gold > 0);
});

test('view.gacha は created のときだけで、ほかの局面では null', () => {
  let st = Dopa.engine.create({ seed: 51 });
  assert.strictEqual(Dopa.engine.view(st).gacha, null);
  st = step(st, { type: 'chooseMode', mode: 'normal' }).state;
  assert.strictEqual(Dopa.engine.view(st).gacha, null);
  st = step(st, { type: 'createBoxer', name: 'あ', style: 'boxer' }).state;
  assert.ok(Dopa.engine.view(st).gacha);
  st = step(st, { type: 'next' }).state;
  assert.strictEqual(Dopa.engine.view(st).gacha, null);
  st = step(st, { type: 'back' }).state;
  assert.ok(Dopa.engine.view(st).gacha, 'created に戻ったのに gacha がない');
});

test('M1.6 の前に作った state（reroll の記録がない）でも、0回として動く', () => {
  const { state } = toCreated({ seed: 61 });
  const old = plain(state);
  delete old.reroll;
  assert.deepStrictEqual(plain(Dopa.engine.view(old).reroll), { max: 3, used: 0, left: 3 });
  assert.ok(Dopa.engine.actions(old).some((a) => a.type === 'reroll'));
  const out = step(old, { type: 'reroll' });
  assert.strictEqual(out.state.reroll.used, 1);
});

// ---------------------------------------------------------------------------
// 10. 引き直しも同じ確率
// ---------------------------------------------------------------------------
test('通常モードのシード2000個で、引き直しの天才型は1〜3%、初期の総合の平均は1回目と±1以内', () => {
  const N = 2000;
  let genius1 = 0;
  let genius2 = 0;
  let sum1 = 0;
  let sum2 = 0;
  for (let seed = 1; seed <= N; seed += 1) {
    const { state: st } = toCreated({ seed, mode: 'normal', style: 'boxerFighter' });
    const next = step(st, { type: 'reroll' }).state;
    if (st.boxer.genius) genius1 += 1;
    if (next.boxer.genius) genius2 += 1;
    sum1 += Dopa.engine.view(st).total;
    sum2 += Dopa.engine.view(next).total;
  }
  const rate = genius2 / N;
  assert.ok(rate >= 0.01 && rate <= 0.03, '引き直しの天才型 ' + (rate * 100).toFixed(2) + '%（1回目 ' + ((genius1 / N) * 100).toFixed(2) + '%）');
  const mean1 = sum1 / N;
  const mean2 = sum2 / N;
  assert.ok(Math.abs(mean1 - mean2) <= 1, '初期の総合の平均 1回目 ' + mean1.toFixed(2) + ' / 引き直し ' + mean2.toFixed(2));
});

// ---------------------------------------------------------------------------
// 11. 同じ操作と同じシードなら同じ結果
// ---------------------------------------------------------------------------
function playWithReroll(seed) {
  let st = Dopa.engine.create({ seed, mode: 'normal' });
  const events = [];
  const script = [
    { type: 'chooseMode', mode: 'normal' },
    { type: 'createBoxer', name: '', style: 'boxer' },
    { type: 'reroll' },
    { type: 'back' },
    { type: 'createBoxer', name: '再', style: 'fighter' },
    { type: 'reroll' },
    { type: 'next' },
  ];
  for (const a of script) {
    const out = step(st, a);
    events.push(out.events);
    st = out.state;
  }
  let guard = 0;
  while (st.phase !== 'result') {
    guard += 1;
    assert.ok(guard < 4000);
    const usable = Dopa.engine.actions(st).filter((a) => a.type !== 'back' && a.type !== 'quit' && a.type !== 'reroll');
    const out = step(st, usable[0]);
    events.push(out.events);
    st = out.state;
  }
  return { state: st, events };
}

test('引き直しを含む同じ操作の並びと同じシードなら、結果カードまで同じ結果になる', () => {
  for (const seed of [3, 77, 2026]) {
    const a = playWithReroll(seed);
    const b = playWithReroll(seed);
    assert.deepStrictEqual(plain(a.state), plain(b.state));
    assert.deepStrictEqual(plain(a.events), plain(b.events));
    assert.strictEqual(a.state.reroll.used, 2);
    // state は JSON にして戻しても同じ
    assert.deepStrictEqual(JSON.parse(JSON.stringify(a.state)), plain(a.state));
  }
});
