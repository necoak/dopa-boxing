'use strict';
// 引き直しとガチャの目の、仕様から書いた検査（M1.6・T-172 の独立検証。qa）。
//
// 企画書3節「初期値のガチャと引き直し」と、PO の決定 D-065・D-066（docs/backlog.md の T-172 完了条件13・14）の
// 文だけから期待を書いた。tests/engine/reroll.test.js は実装の内部（state.reroll.last など）を読んでいるが、
// ここは `Dopa.engine.apply` と `view` と events だけで見る。
//   - 引き直しは1人の選手につき3回まで。back・決め直し・モードの変更・引き直しをどう混ぜても、
//     1人の選手で出る抽選の結果は「1回目＋引き直し3回」の4通りまで
//   - 引いたときのモードに結びつく。超接待の天才型（20%）を、通常へ持ち出せない
//   - actions に出る操作ははじかれない。選べないモード（modeLocked）は actions に出ない
//   - ガチャの目は view・能力と一致し、成長型の手がかりを含まない

const test = require('node:test');
const assert = require('node:assert');
const { loadEngine } = require('../helpers/engine.js');

const Dopa = loadEngine();
const config = Dopa.config;
const MODES = ['normal', 'easy', 'veryEasy'];
const STYLES = ['fighter', 'boxer', 'boxerFighter'];

// テストの中だけの乱数（エンジンの乱数とは別）
function lcg(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// vm の中で作られた配列は別の realm なので、素の値に写してから比べる
function plain(v) {
  return JSON.parse(JSON.stringify(v));
}

function rejection(out) {
  return out.events.find((e) => e.type === 'rejected');
}

function start(seed, mode) {
  let st = Dopa.engine.create({ seed, mode });
  st = Dopa.engine.apply(st, { type: 'chooseMode', mode }).state;
  return st;
}

// 抽選の結果の指紋。スタイルの+5 と天才型の分を引いて、モードやスタイルが違っても同じ抽選なら同じになるようにする
function fingerprint(st) {
  const b = st.boxer;
  const style = config.styles.find((s) => s.key === b.style);
  const mode = config.modes.find((m) => m.key === st.mode);
  const base = {};
  for (const key of config.abilityKeys) {
    base[key] = st.abilities[key] - (style.bonus.indexOf(key) >= 0 ? config.create.styleBonus : 0) - (b.genius ? mode.geniusBonus : 0);
  }
  return JSON.stringify([b.id, b.height, b.reach, b.growthType, b.genius, st.perks, base]);
}

test('back・決め直し・モードの変更・引き直しをどう混ぜても、抽選の結果は4通りまで、引き直しは3回まで、別のモードの結果は出ない', () => {
  let maxDistinct = 0;
  let maxUsed = 0;
  let lockedSeen = 0;
  const geniusDraws = { normal: [0, 0], easy: [0, 0], veryEasy: [0, 0] };
  for (let seed = 1; seed <= 600; seed += 1) {
    const r = lcg(seed * 104729 + 7);
    let st = Dopa.engine.create({ seed, mode: MODES[Math.floor(r() * 3)] });
    const seen = new Map(); // 指紋 → 引いたときのモード
    for (let step = 0; step < 80; step += 1) {
      const acts = Dopa.engine.actions(st);
      let act;
      if (st.phase === 'mode') {
        // actions にない（選べない）モードも試す
        act = r() < 0.4 ? { type: 'chooseMode', mode: MODES[Math.floor(r() * 3)] } : acts[Math.floor(r() * acts.length)];
      } else if (st.phase === 'create') {
        act = r() < 0.25 ? { type: 'back' } : { type: 'createBoxer', style: STYLES[Math.floor(r() * 3)], name: r() < 0.5 ? '' : 'あい' };
      } else if (st.phase === 'created') {
        act = r() < 0.5 ? { type: 'reroll' } : { type: 'back' };
      } else break;

      const before = JSON.stringify(st);
      const out = Dopa.engine.apply(st, act);
      assert.strictEqual(JSON.stringify(st), before, 'apply が渡した state を書き換えた');
      const rej = rejection(out);
      if (rej) {
        assert.strictEqual(JSON.stringify(out.state), before, 'はじかれたのに state が変わった');
        if (rej.reason === 'modeLocked') {
          lockedSeen += 1;
          assert.ok(!acts.some((a) => a.type === 'chooseMode' && a.mode === act.mode), '選べないモードが actions に出ている');
        } else {
          assert.ok(!acts.some((a) => JSON.stringify(a) === JSON.stringify(act)), 'actions に出ている操作がはじかれた: ' + act.type + '/' + rej.reason);
        }
        continue;
      }
      st = out.state;
      const view = Dopa.engine.view(st);
      assert.ok(view.reroll.used <= 3 && view.reroll.left === 3 - view.reroll.used && view.reroll.max === 3);
      maxUsed = Math.max(maxUsed, view.reroll.used);
      if (st.phase === 'created') {
        const key = fingerprint(st);
        if (!seen.has(key)) {
          seen.set(key, st.mode);
          const g = geniusDraws[st.mode];
          g[0] += 1;
          if (st.boxer.genius) g[1] += 1;
        } else {
          assert.strictEqual(seen.get(key), st.mode, '別のモードで引いた抽選の結果が出た（seed=' + seed + '）');
        }
      }
    }
    maxDistinct = Math.max(maxDistinct, seen.size);
    assert.ok(seen.size <= 4, '1人の選手で抽選の結果が5通り以上出た（seed=' + seed + ' / ' + seen.size + '）');
  }
  assert.strictEqual(maxDistinct, 4, '4通りまで出る場合を試せていない（テストの乱数の偏り）');
  assert.strictEqual(maxUsed, 3);
  assert.ok(lockedSeen > 100, 'modeLocked を試せていない');
  // 引いたモードごとの天才型の割合は、企画書3節の確率のまま（通常・接待 2%、超接待 20%）
  const rate = (m) => geniusDraws[m][1] / geniusDraws[m][0];
  assert.ok(rate('normal') > 0.005 && rate('normal') < 0.04, '通常の天才型 ' + rate('normal'));
  assert.ok(rate('easy') > 0.005 && rate('easy') < 0.04, '接待の天才型 ' + rate('easy'));
  assert.ok(rate('veryEasy') > 0.15 && rate('veryEasy') < 0.25, '超接待の天才型 ' + rate('veryEasy'));
});

test('超接待で天才型を引いたあと、モードまで戻って通常で進み直しても、その天才型は手に入らない', () => {
  let tried = 0;
  for (let seed = 1; seed <= 400 && tried < 40; seed += 1) {
    let st = start(seed, 'veryEasy');
    st = Dopa.engine.apply(st, { type: 'createBoxer', style: 'fighter' }).state;
    // 天才型を引くまで引き直す（3回まで）
    for (let i = 0; i < 3 && !st.boxer.genius; i += 1) st = Dopa.engine.apply(st, { type: 'reroll' }).state;
    if (!st.boxer.genius) continue;
    tried += 1;
    const geniusId = fingerprint(st);
    const left = Dopa.engine.view(st).reroll.left;
    st = Dopa.engine.apply(st, { type: 'back' }).state; // create
    st = Dopa.engine.apply(st, { type: 'back' }).state; // mode
    const choices = Dopa.engine.view(st).choices;
    const normal = choices.find((c) => c.key === 'normal');
    if (left === 0) {
      // 残り0：通常は選べない（actions に出ず、渡すとはじかれる）
      assert.ok(normal.locked, '残り0で通常が選べる');
      assert.ok(!Dopa.engine.actions(st).some((a) => a.type === 'chooseMode' && a.mode === 'normal'));
      const out = Dopa.engine.apply(st, { type: 'chooseMode', mode: 'normal' });
      assert.strictEqual(rejection(out).reason, 'modeLocked');
      continue;
    }
    // 残りあり：通常を選べるが、引き直しを1回使って通常で新しく引く
    assert.ok(normal.usesReroll && !normal.locked);
    st = Dopa.engine.apply(st, { type: 'chooseMode', mode: 'normal' }).state;
    const out = Dopa.engine.apply(st, { type: 'createBoxer', style: 'fighter' });
    assert.ok(out.events.some((e) => e.type === 'boxerRerolled'), '別のモードの決め直しが引き直しとして数えられていない');
    assert.strictEqual(Dopa.engine.view(out.state).reroll.left, left - 1);
    assert.notStrictEqual(fingerprint(out.state), geniusId, '超接待の抽選の結果が通常に出た');
    assert.strictEqual(out.state.mode, 'normal');
  }
  assert.ok(tried >= 20, '天才型を引けたシードが少ない: ' + tried);
});

test('引き直す前でも、戻って決め直すと1回目の結果が出る（新しい抽選をしない）。スタイルの+5 だけがかけ直される', () => {
  for (const mode of MODES) {
    for (let seed = 1; seed <= 60; seed += 1) {
      let st = start(seed, mode);
      st = Dopa.engine.apply(st, { type: 'createBoxer', style: 'fighter', name: 'あ' }).state;
      const first = fingerprint(st);
      const firstView = Dopa.engine.view(st);
      st = Dopa.engine.apply(st, { type: 'back' }).state;
      const out = Dopa.engine.apply(st, { type: 'createBoxer', style: 'boxer', name: 'い' });
      assert.ok(!rejection(out));
      assert.ok(!out.events.some((e) => e.type === 'boxerRerolled'), '戻って決め直しただけなのに引き直しになった');
      assert.strictEqual(fingerprint(out.state), first, '決め直したら別の抽選の結果になった');
      const v = Dopa.engine.view(out.state);
      assert.strictEqual(v.reroll.used, 0);
      assert.strictEqual(v.boxer.height, firstView.boxer.height);
      assert.strictEqual(v.boxer.reach, firstView.boxer.reach);
      assert.strictEqual(v.boxer.name, 'い');
      assert.strictEqual(v.boxer.style, 'boxer');
      // 乱数を引かない（名前を渡しているので、状態の乱数が決め直す前と同じ）
      assert.strictEqual(out.state.rng, st.rng);
    }
  }
});

test('ガチャの目は view の体格・能力・特殊能力と一致し、成長型の手がかりを含まない。引き直したあとも同じ', () => {
  const growthKeys = ['early', 'normal', 'late', '早熟', '晩成', 'growth'];
  let goldSeen = 0;
  let nonGoldSeen = 0;
  for (const mode of MODES) {
    for (let seed = 1; seed <= 150; seed += 1) {
      let st = start(seed, mode);
      let out = Dopa.engine.apply(st, { type: 'createBoxer', style: STYLES[seed % 3] });
      for (let round = 0; round < 4; round += 1) {
        st = out.state;
        const created = out.events.find((e) => e.type === 'boxerCreated');
        const view = Dopa.engine.view(st);
        assert.deepStrictEqual(plain(created.reels), plain(view.gacha.reels), 'boxerCreated の reels と view.gacha が違う');
        const reels = view.gacha.reels;
        assert.strictEqual(reels.length, 9);
        assert.deepStrictEqual(plain(reels.map((x) => x.kind)), ['physique'].concat(config.abilityKeys.map(() => 'ability'), ['talent']));
        assert.strictEqual(reels[0].height, view.boxer.height);
        assert.strictEqual(reels[0].reach, view.boxer.reach);
        assert.deepStrictEqual(plain(reels[0].fitClasses), plain(view.boxer.fitClasses));
        config.abilityKeys.forEach((key, i) => {
          const reel = reels[1 + i];
          const ab = view.abilities.find((a) => a.key === key);
          assert.strictEqual(reel.key, key);
          assert.strictEqual(reel.value, ab.value);
          assert.strictEqual(reel.rank, ab.rank);
          assert.strictEqual(reel.gold, false);
        });
        const talent = reels[8];
        assert.deepStrictEqual(plain(talent.perks.map((p) => p.key)), plain(view.perks.map((p) => p.key)));
        const rare = view.perks.some((p) => p.kind === 'rare');
        assert.strictEqual(talent.gold, !!view.boxer.genius || rare, 'gold が天才型・レアの特殊能力と一致しない');
        if (view.boxer.genius) assert.deepStrictEqual(plain(talent.faces), ['genius']);
        else if (!view.perks.length) assert.deepStrictEqual(plain(talent.faces), ['none']);
        if (talent.gold) goldSeen += 1;
        else nonGoldSeen += 1;
        // 成長型の手がかりがない：キー・名前が文字列に出ない
        const text = JSON.stringify(view.gacha);
        for (const word of growthKeys) assert.ok(text.indexOf(word) < 0, 'ガチャの目に成長型の手がかり: ' + word);
        // 成長型だけを替えても、ガチャの目は変わらない
        const other = JSON.parse(JSON.stringify(st));
        other.boxer.growthType = other.boxer.growthType === 'late' ? 'early' : 'late';
        assert.deepStrictEqual(plain(Dopa.engine.view(other).gacha), plain(view.gacha), '成長型でガチャの目が変わる');
        assert.strictEqual(view.boxer.growthType, null, '成長型が view に出ている');
        if (round < 3) {
          out = Dopa.engine.apply(st, { type: 'reroll' });
          assert.ok(!rejection(out));
        }
      }
      // ガチャの目は、created 以外では null
      assert.strictEqual(Dopa.engine.view(Dopa.engine.apply(st, { type: 'next' }).state).gacha, null);
    }
  }
  assert.ok(goldSeen > 0 && nonGoldSeen > 0, 'gold の両方を試せていない');
});

test('同じシードと同じ操作の並び（引き直し・戻り・モード変更を含む）は、同じ結果になる', () => {
  const play = () => {
    const r = lcg(99);
    let st = Dopa.engine.create({ seed: 4242, mode: 'normal' });
    const log = [];
    for (let step = 0; step < 60; step += 1) {
      const acts = Dopa.engine.actions(st);
      let act;
      if (st.phase === 'mode') act = acts[Math.floor(r() * acts.length)];
      else if (st.phase === 'create') act = r() < 0.3 ? { type: 'back' } : { type: 'createBoxer', style: STYLES[Math.floor(r() * 3)] };
      else if (st.phase === 'created') act = r() < 0.5 ? { type: 'reroll' } : { type: 'back' };
      else break;
      const out = Dopa.engine.apply(st, act);
      log.push(JSON.stringify(out.events));
      st = out.state;
    }
    return log.join('|') + JSON.stringify(st);
  };
  assert.strictEqual(play(), play());
});
