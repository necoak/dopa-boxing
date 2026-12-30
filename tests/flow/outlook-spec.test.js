'use strict';
// 目標・次の試合・ピンチ・前の期のまとめ（view.goal・view.nextFight・view.danger・view.recap と、
// プロの fightStarted の stakes・big。docs/api.md 7節 E36〜E40）の独立な検査（M5 の回15。qa）。
//
// tests/engine/outlook.test.js（dev-engine）は実装の関数や config を読んで答え合わせをする所がある。
// ここは `docs/api.md` E36〜E40 と `docs/game-design.md`（2節「いま何を目指しているか」・9・12節）の文から
// 期待値を決め、エンジンを `Dopa.engine.apply` の操作だけで動かして、view の値を確かめる。
// 数値（6期・3勝・KO勝ち2つ・3位・28歳・3回・26/28/30歳）は企画書の値を、このファイルに書いてある
// （config の値を期待値にしない）。
//
// 確かめること：
//  1. 形：4つの項目の鍵の並び・型・値の種類が api.md のとおり。U9（評価の点数と基準が入らない）、
//     傷病名・部位が言葉に入らない、injuryRisk の言葉に重さの言い方が入らない
//  2. 目標（E36）：いまの段ごとの key・steps・termsLeft・deadline・honorable が、state と企画書の値に合う
//  3. 次の試合と懸かるもの（E37・E38）：大一番の印と、勝ったときの結果（王座・防衛・昇格・ランカー入り）
//  4. 前の期のまとめ（E40）：その期の spin のイベントと合う。1期目は null。同じ期の怪我が2つ出るのは
//     試合のあとと練習のあとの抽選が別々だから（企画書9節）で、数はイベントと同じ
//  5. view を何回呼んでも state と乱数の位置が変わらない

const test = require('node:test');
const assert = require('node:assert');
const { loadEngine } = require('../helpers/engine.js');

const Dopa = loadEngine();
const J = (value) => JSON.stringify(value);
// エンジンは別の実行環境（vm）で読み込むので、配列・オブジェクトの比べは JSON の文字列でする（deepStrictEqual は型の付き方が違うと落ちる）
const same = (actual, expected, message) => assert.strictEqual(J(actual), J(expected), message);
const MODES = ['normal', 'veryEasy']; // M6：モードは通常と接待の2つ（easy は veryEasy に読み替える。D-144 (8)）
const AGE_LIMIT = { normal: 26, veryEasy: 30 }; // 企画書2節「ピンチ」：勧告の年齢（王座のないまま。ふつう26歳・接待30歳）

const ageOf = (term) => 16 + Math.floor(term / 2); // 企画書「年表」：高校1年の春が16歳、1期＝半年

// 傷病名と部位（CLAUDE.md の決まり。画面に出さない）
const INJURY_WORDS = /骨折|打撲|肋骨|カット|頭部|目の怪我|拳の怪我/;
// 重さの言い方（怪我の前ぶれには使わない。企画書9節）
const SEVERITY_WORDS = /軽い怪我|重い怪我|ドクターストップ/;

// 通しプレイ。onStep(before, action, out, view) を毎回呼ぶ（view は操作の前の state の view）。
// 方針は「たまに上に挑む・勧告は半分断る・防衛を続ける」。back と quit は使わない
function play(seed, mode, onStep, o) {
  const looks = (o && o.looks) || 1; // 操作の前に view を何回呼ぶか
  const alwaysUp = !!(o && o.alwaysUp);
  const pick = Dopa.rng.create((seed * 2654435761 + 977) >>> 0);
  let st = Dopa.engine.create({ seed, mode, saved: [] });
  let steps = 0;
  while (st.phase !== 'result') {
    steps += 1;
    if (steps > 4000) throw new Error('終わらない（seed=' + seed + '）');
    const acts = Dopa.engine.actions(st);
    const usable = acts.filter((a) => a.type !== 'back' && a.type !== 'quit');
    let action;
    if (st.phase === 'mode') action = { type: 'chooseMode', mode };
    else if (st.phase === 'create') action = { type: 'createBoxer', name: '見', style: 'fighter' };
    else if (st.phase === 'seniors') action = { type: 'chooseSeniors', ids: [] };
    else if (st.phase === 'titleChoice') {
      const up = acts.some((a) => a.choice === 'moveUp') && (alwaysUp ? true : pick.int(4) === 0);
      action = { type: 'titleAction', choice: up ? 'moveUp' : 'defend' };
    } else if (st.phase === 'advice') action = { type: 'answer', yes: pick.int(2) === 0 };
    else if (st.phase === 'proTest' && st.queue[0].data.ask) action = { type: 'answer', yes: true };
    else if (st.phase === 'classChange') action = { type: 'cancel' };
    else action = usable[pick.int(usable.length)];
    let view = null;
    for (let i = 0; i < looks; i += 1) view = Dopa.engine.view(st);
    const out = Dopa.engine.apply(st, action);
    const bad = out.events.find((e) => e.type === 'rejected');
    if (bad) throw new Error('はじかれた: ' + st.phase + ' / ' + J(action) + ' / ' + bad.reason);
    onStep(st, action, out, view);
    st = out.state;
  }
  return st;
}

// 全プレイを1回だけ回して、記録を集める（いくつものテストが読む）
let scanned = null;
function scan() {
  if (scanned) return scanned;
  const s = { views: [], spins: [], plays: 0 };
  for (const mode of MODES) {
    // M6：モードが3つから2つになったので、プレイの数（270）を保つために1モード135人にした（防衛戦の引き分けは 0.2% と少なく、数が要る）
    for (let seed = 1; seed <= 135; seed += 1) {
      s.plays += 1;
      let stepNo = 0;
      let lastSpin = null; // 直前の spin（前の期のまとめを確かめる）
      play(seed, mode, (before, action, out, view) => {
        stepNo += 1;
        const where = mode + ':' + seed + ' ' + stepNo + '手目 ' + before.phase + ' ' + action.type;
        s.views.push({ where, mode, st: before, view });
        if (before.phase === 'term') {
          // 局面 term の view は「前の期のまとめ」を持つ。直前の spin の次の期（いまの期の1つ前が、その spin の期）に結ぶ
          if (lastSpin && !lastSpin.next && lastSpin.before.term === before.term - 1) lastSpin.next = { st: before, view, where };
          if (action.type === 'spin') {
            const row = { where, mode, seed, before, view, action, out, events: out.events };
            s.spins.push(row);
            lastSpin = row;
          }
        }
      });
    }
  }
  scanned = s;
  return s;
}

function keysOf(object) {
  return Object.keys(object).sort();
}

// 値の中を全部たどる（鍵と文字列）
function walk(value, path, visit) {
  if (value === null || typeof value !== 'object') {
    visit(path, value);
    return;
  }
  for (const key of Object.keys(value)) {
    visit(path + '.' + key, undefined, key);
    walk(value[key], path + '.' + key, visit);
  }
}

// ---------------------------------------------------------------------------
// 1. 形
// ---------------------------------------------------------------------------

// M6 の T-606（api.md E47）で、いちばん後ろに exempt（プロテスト免除）と comeback（再起戦の残り）を足した
const GOAL_KEYS = ['chance', 'comeback', 'deadline', 'exempt', 'honorable', 'key', 'ladder', 'label', 'more', 'nextChoiceIn', 'steps', 'termsLeft'].sort();
const GOAL_KINDS = ['proTest', 'promote', 'ranked', 'challengeZone', 'challenge', 'titleFight', 'moveUp', 'defend'];
const LADDER_KEYS = ['highschool', 'c', 'b', 'a', 'ranked', 'challenge', 'domestic', 'pacific', 'world'];
const STEP_KINDS = ['wins', 'koWins', 'noLoss', 'rank'];
const DANGER_KEYS = ['adviceOnLoss', 'deadline', 'refusals', 'hopeless', 'declining', 'defenseHard', 'injuryRisk'];
const STAKES_KEYS = ['title', 'defense', 'promote', 'ranked', 'challengeZone', 'adviceRisk'];
const RECAP_KEYS = ['promoted', 'ranked', 'challenge', 'titleWon', 'titleDefended', 'titleLost', 'injury', 'zone', 'declined'];

test('E36〜E40：4つの項目は、局面と career が合うときだけ値があり、鍵と並びが api.md のとおり', () => {
  const s = scan();
  const seen = { goal: 0, nextFight: 0, danger: 0, recap: 0 };
  for (const { where, st, view } of s.views) {
    const hasCareer = !!view.career && st.phase !== 'result';
    assert.strictEqual(view.goal !== null, hasCareer, where + ' goal');
    assert.strictEqual(view.danger !== null, hasCareer, where + ' danger');
    if (st.phase !== 'term') {
      assert.strictEqual(view.nextFight, null, where + ' nextFight は局面 term のときだけ');
      assert.strictEqual(view.recap, null, where + ' recap は局面 term のときだけ');
    }
    if (view.goal) {
      seen.goal += 1;
      same(keysOf(view.goal), GOAL_KEYS, where);
      assert.ok(GOAL_KINDS.includes(view.goal.key), where + ' key ' + view.goal.key);
      // E47：exempt は真偽。免除は高校のあいだの proTest の目標で、アマの実績（career.license）があるときだけ。comeback は再起戦のあいだだけ { left }
      assert.strictEqual(typeof view.goal.exempt, 'boolean', where + ' exempt');
      if (view.goal.exempt) assert.ok(view.goal.key === 'proTest' && !!st.career.license, where + ' 免除なのに proTest でない・ライセンスがない');
      if (view.goal.comeback !== null) {
        same(keysOf(view.goal.comeback), ['left'], where);
        assert.ok(Number.isInteger(view.goal.comeback.left) && view.goal.comeback.left >= 1, where + ' 再起戦の残り');
        assert.ok(st.career.comebackLeft >= 1, where + ' 再起戦でないのに comeback がある');
      } else assert.ok(!(st.career.comebackLeft >= 1), where + ' 再起戦のあいだなのに comeback がない');
      assert.strictEqual(typeof view.goal.label, 'string', where);
      assert.strictEqual(typeof view.goal.more, 'boolean', where);
      assert.ok(Array.isArray(view.goal.steps), where);
      for (const step of view.goal.steps) {
        same(keysOf(step), ['have', 'kind', 'left', 'need'], where);
        assert.ok(STEP_KINDS.includes(step.kind), where + ' ' + step.kind);
        assert.ok(step.left >= 1, where + ' 距離が0以下: ' + J(step));
        // left は need との差（rank は have − need、ほかは need − have）
        assert.strictEqual(step.left, step.kind === 'rank' ? step.have - step.need : step.need - step.have, where + ' ' + J(step));
      }
      same(view.goal.ladder.map((r) => r.key), LADDER_KEYS, where);
      assert.strictEqual(view.goal.ladder.filter((r) => r.state === 'now').length, 1, where + ' now は1つ');
      assert.ok(view.goal.ladder.filter((r) => r.state === 'next').length <= 1, where + ' next は多くて1つ');
      for (const r of view.goal.ladder) {
        same(keysOf(r), ['key', 'label', 'state'], where);
        assert.ok(['done', 'now', 'next', 'later'].includes(r.state), where);
      }
    }
    if (view.nextFight) {
      seen.nextFight += 1;
      // M6（api.md E37・M6-6・E43）：opponent（相手の名前・スタイル。アマの大会は null）と card（対戦カード。アマの大会は null）が足された。
      // M7 の T-721（E53）：いちばん後ろに venue（地元開催・敵地か null）
      same(keysOf(view.nextFight), ['big', 'card', 'kind', 'label', 'opponent', 'rounds', 'stakes', 'titleAtStake', 'venue'], where);
      assert.strictEqual(Object.keys(view.nextFight).pop(), 'venue', where + ' venue がいちばん後ろでない');
      assert.strictEqual(typeof view.nextFight.big, 'boolean', where);
      for (const k of view.nextFight.stakes) assert.ok(STAKES_KEYS.includes(k.key) && typeof k.label === 'string', where + ' ' + J(k));
      // big は、懸かるものに王座戦・昇格・ランカー入りのどれかがあるとき（api.md E37）
      const bigWant = view.nextFight.stakes.some((k) => ['title', 'promote', 'ranked'].includes(k.key));
      assert.strictEqual(view.nextFight.big, bigWant, where + ' big ' + J(view.nextFight.stakes));
    }
    if (view.danger) {
      seen.danger += 1;
      same(keysOf(view.danger), ['items', 'level'], where);
      for (const it of view.danger.items) {
        assert.ok(DANGER_KEYS.includes(it.key), where + ' ' + it.key);
        assert.ok(['warn', 'pinch'].includes(it.level), where);
        assert.strictEqual(typeof it.label, 'string', where);
      }
      // pinch が先、level はいちばん重いもの（なければ none）
      const levels = view.danger.items.map((it) => it.level);
      assert.ok(levels.join(',') === levels.slice().sort((a, b) => (a === b ? 0 : a === 'pinch' ? -1 : 1)).join(','), where + ' pinch が先でない');
      assert.strictEqual(view.danger.level, levels.length ? levels[0] : 'none', where);
    }
    if (view.recap) {
      seen.recap += 1;
      same(keysOf(view.recap), ['events', 'fight', 'label', 'rank', 'term', 'termLabel', 'top', 'total'], where);
      assert.strictEqual(view.recap.term, st.term - 1, where + ' recap は1つ前の期');
      same(keysOf(view.recap.total), ['after', 'before', 'delta'], where);
      assert.strictEqual(view.recap.total.delta, view.recap.total.after - view.recap.total.before, where);
      assert.ok(view.recap.top.length <= 2, where + ' top は2つまで');
      for (const t of view.recap.top) assert.ok(t.delta > 0, where + ' top は伸びたものだけ');
      for (const e of view.recap.events) assert.ok(RECAP_KEYS.includes(e.key), where + ' ' + e.key);
    }
  }
  assert.ok(seen.goal > 5000 && seen.nextFight > 2000 && seen.danger > 5000 && seen.recap > 2000, J(seen));
});

test('E36〜E40・U9：どの項目にも評価の点数と基準が入らない（鍵にも言葉にも）。傷病名・部位が言葉に出ない', () => {
  const s = scan();
  const bad = [];
  const check = (where, label, value) => {
    walk(value, label, (path, leaf, key) => {
      if (key !== undefined && /evaluation|base$|score|point/i.test(key)) bad.push(where + ' ' + path + ' 鍵');
      if (typeof leaf === 'string') {
        if (/評価/.test(leaf)) bad.push(where + ' ' + path + ' に「評価」: ' + leaf);
        if (INJURY_WORDS.test(leaf)) bad.push(where + ' ' + path + ' に傷病名: ' + leaf);
      }
    });
  };
  for (const { where, view } of s.views) {
    check(where, 'goal', view.goal);
    check(where, 'nextFight', view.nextFight);
    check(where, 'danger', view.danger);
    check(where, 'recap', view.recap);
  }
  for (const { where, events } of s.spins) {
    for (const e of events) if (e.type === 'fightStarted' && e.stakes) check(where, 'fightStarted', { stakes: e.stakes, big: e.big });
  }
  same(bad.slice(0, 10), []);
});

test('E39：injuryRisk の言葉は「怪我をしやすい状態」だけ。重さの言い方・部位・確率の数が入らない', () => {
  const s = scan();
  let seen = 0;
  for (const { where, view } of s.views) {
    if (!view.danger) continue;
    for (const it of view.danger.items.filter((x) => x.key === 'injuryRisk')) {
      seen += 1;
      assert.ok(!SEVERITY_WORDS.test(it.label) && !INJURY_WORDS.test(it.label) && !/[0-9%％]/.test(it.label), where + ' ' + it.label);
      assert.ok(/怪我をしやすい/.test(it.label), where + ' ' + it.label);
      // 確率の数をほかの項目に持たない（段だけ）
      same(keysOf(it), ['key', 'label', 'level'], where + ' ' + J(it));
    }
  }
  assert.ok(seen > 200, 'injuryRisk が出た場面が少ない: ' + seen);
});

// ---------------------------------------------------------------------------
// 2. 目標（E36）
// ---------------------------------------------------------------------------

test('E36：高校のあいだは key proTest で、プロテストまでの期の数は高校の6期から数える（高1春で6）', () => {
  const s = scan();
  let seen = 0;
  for (const { where, st, view } of s.views) {
    if (!view.goal || st.career.classKey !== 'highschool' || st.phase !== 'term') continue;
    assert.strictEqual(view.goal.key, 'proTest', where);
    same(view.goal.steps, [], where);
    if (!st.career.retake) {
      assert.strictEqual(view.goal.termsLeft, 6 - st.term, where + ' termsLeft');
      seen += 1;
    }
    assert.strictEqual(view.goal.deadline, null, where + ' 高校に deadline はない');
    assert.strictEqual(view.goal.ladder.find((r) => r.state === 'now').key, 'highschool', where);
  }
  assert.ok(seen > 500, String(seen));
});

test('E36：C級・B級・A級・ランカー・挑戦圏・王座戦が決まった期・王者の key と steps が、state と企画書の条件に合う', () => {
  const s = scan();
  const seen = {};
  const mark = (name) => (seen[name] = (seen[name] || 0) + 1);
  for (const { where, mode, st, view } of s.views) {
    const g = view.goal;
    if (!g || st.career.classKey === 'highschool') continue;
    const c = st.career;
    if (c.title) {
      // 王者：上の王座があれば moveUp、世界王座なら defend
      assert.strictEqual(g.key, c.title === 'world' ? 'defend' : 'moveUp', where);
      same(g.steps, [], where);
      assert.strictEqual(g.deadline, null, where + ' 王者に deadline はない');
      assert.ok(g.nextChoiceIn === null || (Number.isInteger(g.nextChoiceIn) && g.nextChoiceIn >= 1), where + ' nextChoiceIn ' + g.nextChoiceIn);
      // 勇退の条件（企画書12節）：28歳以上 または 通算の防衛3回以上（王座を一度でも獲っている）
      const age = ageOf(st.term);
      const met = age >= 28 || c.defenses >= 3;
      assert.strictEqual(g.honorable.met, met, where + ' honorable.met');
      assert.strictEqual(g.honorable.defensesLeft, met ? 0 : Math.max(0, 3 - c.defenses), where);
      assert.strictEqual(g.honorable.yearsLeft, met ? 0 : Math.max(0, 28 - age), where);
      mark(g.key);
      continue;
    }
    assert.strictEqual(g.honorable, null, where);
    assert.strictEqual(g.nextChoiceIn, null, where);
    // 王座のないプロ：勧告の年齢（ふつう26・接待30）までの期の数
    assert.strictEqual(g.deadline.age, AGE_LIMIT[mode], where + ' deadline.age');
    assert.strictEqual(g.deadline.termsLeft, Math.max(0, (AGE_LIMIT[mode] - 16) * 2 - st.term), where + ' deadline.termsLeft');
    if (c.nextFight) {
      assert.strictEqual(g.key, 'titleFight', where);
      mark('titleFight');
    } else if (c.ranked && c.rankPos > 0 && c.rankPos <= 3) {
      assert.strictEqual(g.key, 'challenge', where);
      assert.ok(typeof g.chance === 'number' && g.chance >= 0 && g.chance <= 1, where + ' chance ' + g.chance);
      mark('challenge');
    } else if (c.ranked) {
      // 挑戦圏（3位以内）まであと何位
      assert.strictEqual(g.key, 'challengeZone', where);
      same(g.steps, [{ kind: 'rank', have: c.rankPos, need: 3, left: c.rankPos - 3 }], where);
      mark('challengeZone');
    } else if (c.classKey === 'a') {
      assert.strictEqual(g.key, 'ranked', where);
      assert.strictEqual(g.more, true, where + ' ランカー入りは評価も要る');
      mark('ranked');
    } else if (c.classKey === 'b') {
      // B級：6回戦で3勝、または評価（評価の道は more だけ）
      assert.strictEqual(g.key, 'promote', where);
      same(g.steps, [{ kind: 'wins', have: c.classWins, need: 3, left: 3 - c.classWins }], where);
      assert.strictEqual(g.more, true, where);
      mark('b');
    } else if (c.classKey === 'c') {
      // C級：4回戦で3勝、またはKO勝ち2つ
      assert.strictEqual(g.key, 'promote', where);
      same(
        g.steps,
        [
          { kind: 'wins', have: c.classWins, need: 3, left: 3 - c.classWins },
          { kind: 'koWins', have: c.classKoWins, need: 2, left: 2 - c.classKoWins },
        ],
        where
      );
      assert.strictEqual(g.more, false, where);
      mark('c');
    }
  }
  for (const key of ['moveUp', 'titleFight', 'challenge', 'challengeZone', 'ranked', 'b', 'c']) {
    assert.ok(seen[key] > 20, key + ' が出た場面が少ない: ' + J(seen));
  }
});

test('E39：王座のないまま勧告の年齢の期（deadline の termsLeft が0）の終わりに、昇格・ランカー入り・挑戦の声がなければ、勧告が出る', () => {
  const s = scan();
  let hits = 0;
  let noAdvice = 0;
  for (const { where, view, before, out, events } of s.spins) {
    if (!view.goal || !view.goal.deadline || view.goal.deadline.termsLeft !== 0) continue;
    if (before.career.title || before.career.classKey === 'highschool') continue;
    const after = out.state;
    if (after.phase === 'result' || after.career.title || after.career.nextFight) continue;
    if (events.some((e) => e.type === 'promoted' || e.type === 'titleWon' || e.type === 'challengeOffered')) continue;
    if (events.some((e) => e.type === 'adviceOffered')) hits += 1;
    else noAdvice += 1;
  }
  assert.ok(hits > 50, '勧告が出た期が少ない: ' + hits);
  assert.strictEqual(noAdvice, 0, 'termsLeft 0 の期の終わりに勧告が出なかった期: ' + noAdvice);
});

test('E39：deadline の termsLeft が1以上の期には、年齢の条件（oldNoTitle）の勧告は出ない（前の期でなく、まだ年齢に届かない）', () => {
  const s = scan();
  let seen = 0;
  for (const { where, view, events, before } of s.spins) {
    if (!view.goal || !view.goal.deadline || view.goal.deadline.termsLeft < 1) continue;
    if (before.career.title) continue;
    for (const e of events.filter((x) => x.type === 'adviceOffered')) {
      // 勧告の理由に年齢の条件（oldNoTitle）が入らない
      const reasons = [].concat(e.reasons || e.reason || []);
      assert.ok(!reasons.includes('oldNoTitle'), where + ' ' + J(e));
    }
    seen += 1;
  }
  assert.ok(seen > 1000, String(seen));
});

test('E36：世界王座の王者（いちばん上の王座）は key defend で、王座を返上して上に挑む道がない。国内・環太平洋の王者は moveUp', () => {
  // 世界王座まで行くプレイは数千人に数人なので、国内王座の王者の state を写して、王座だけを世界に付け替えて view を見る
  const s = scan();
  let seen = 0;
  for (const { where, st, view } of s.views) {
    if (st.phase !== 'term' || st.career.title !== 'domestic' || seen >= 40) continue;
    const copy = JSON.parse(J(st));
    copy.career.title = 'world';
    copy.career.bestTitle = 'world';
    const v = Dopa.engine.view(copy);
    assert.strictEqual(v.goal.key, 'defend', where);
    assert.strictEqual(v.goal.label, '防衛を重ねる', where);
    assert.strictEqual(v.goal.deadline, null, where);
    assert.strictEqual(view.goal.key, 'moveUp', where + ' 国内王座の王者は上に挑める');
    seen += 1;
  }
  assert.strictEqual(seen, 40);
});

// ---------------------------------------------------------------------------
// 3. 次の試合と懸かるもの（E37・E38）
// ---------------------------------------------------------------------------

test('E37・E38：nextFight が null でない期の spin は必ずプロなら fightStarted（kind・rounds・stakes・big が同じ）、アマの大会には stakes・big が入らない。埋もれの試合なしは前もって決まっている', () => {
  const s = scan();
  const seen = { pro: 0, amateur: 0, none: 0, buried: 0, ama: 0 };
  for (const { where, view, events, before } of s.spins) {
    const started = events.find((e) => e.type === 'fightStarted');
    const next = view.nextFight;
    if (!next) {
      assert.strictEqual(started, undefined, where + ' nextFight が null なのに試合が始まった');
      seen.none += 1;
      // M6（T-604b。api.md M6-6）：序列が「埋もれ」の期の試合なしは前の期の終わりに決まっていて、予告（view.condition.noFight）が 'buried'、
      // nextFight は null。予告が出たのに試合がない、試合がないのに予告がない、はない
      const result = events.find((e) => e.type === 'fightResult' && e.result === 'noFight');
      if (result && result.reason === 'buried') {
        assert.strictEqual(view.condition.noFight, 'buried', where + ' 埋もれの試合なしが前もって決まっていない');
        assert.strictEqual(before.gym.rank, 'buried', where);
        seen.buried += 1;
      }
      continue;
    }
    // nextFight がある期は、必ず試合が始まる（埋もれでも、予告が外れる期はない。M6-6）
    assert.ok(started, where + ' nextFight があるのに試合が始まらない（序列 ' + before.gym.rank + '）');
    assert.strictEqual(started.kind, next.kind, where);
    if (next.kind === 'amateur' || started.kind === 'amaLocal' || next.rounds === null) {
      assert.ok(!('stakes' in started) && !('big' in started) && !('gauges' in started), where + ' アマの fightStarted に stakes・big・gauges');
      same(next.stakes, [], where);
      assert.strictEqual(next.big, false, where);
      assert.strictEqual(next.card, null, where + ' アマの大会に対戦カード');
      assert.strictEqual(next.opponent, null, where + ' アマの大会に相手の名前');
      // E53：アマは鍵があって null
      assert.ok(next.venue === null && 'venue' in started && started.venue === null, where + ' アマの大会に venue の値がある・鍵がない');
      seen.amateur += 1;
      continue;
    }
    assert.strictEqual(started.rounds, next.rounds, where);
    assert.strictEqual(started.titleAtStake, next.titleAtStake, where);
    same(started.stakes, next.stakes, where);
    assert.strictEqual(started.big, next.big, where);
    // 予告の相手の名前・スタイルが、試合の相手と同じ（相手は前の期の終わりに決まる。M6-6）
    assert.strictEqual(started.opponent.name, next.opponent.name, where + ' 予告と試合の相手の名前');
    assert.strictEqual(started.opponent.style, next.opponent.style, where + ' 予告と試合の相手のスタイル');
    // 項目の並び：stakes・big のあとに gauges（M6-5）・card（M6-8）、venue（E53。M7 の T-721）がいちばん後ろ
    const ks = Object.keys(started);
    same(ks.slice(-5), ['stakes', 'big', 'gauges', 'card', 'venue'], where + ' ' + ks.join(','));
    same(started.venue, next.venue, where + ' 予告と試合の venue');
    seen.pro += 1;
  }
  assert.ok(seen.pro > 1500 && seen.amateur > 100 && seen.none > 50 && seen.buried > 5, J(seen));
});

test('E37：王座戦（title）は勝てば王座を獲る、防衛（defense）は勝つか引き分けで防衛が1つ増える、昇格・ランカー入りは勝てば期の終わりに必ずそうなる', () => {
  const s = scan();
  const seen = { title: 0, defense: 0, defenseDraw: 0, promote: 0, promoteKo: 0, ranked: 0 };
  // 防衛戦の引き分けは約 0.05%（1200プレイ・3977試合で2つ）と少なく、通しプレイだけでは標本に入らないことがある（M7 の T-721 のあと0件）。
  // 防衛戦の期は、試合の種（state.nextBout.seed。相手は同じ）だけを替えて 25回ずつやり直した形も、同じ条件で確かめる（数は決めて回す）
  const AGAIN = 25;
  const rows = s.spins.slice();
  const again = Dopa.rng.create(20261230);
  for (const { where, view, before, action } of s.spins) {
    if (!view.nextFight || view.nextFight.kind !== 'defense') continue;
    for (let i = 0; i < AGAIN; i += 1) {
      const st = JSON.parse(J(before));
      assert.ok(Number.isInteger(st.nextBout.seed), where + ' 試合の種が整数でない');
      st.nextBout.seed = again.int(0x7fffffff);
      const out = Dopa.engine.apply(st, action);
      rows.push({ where: where + ' 種を替えた' + (i + 1) + '回目', view, events: out.events, out });
    }
  }
  for (const { where, view, events, out } of rows) {
    if (!view.nextFight || !view.nextFight.stakes.length) continue;
    const fr = events.find((e) => e.type === 'fightResult' && e.record);
    if (!fr) continue;
    if (out.state.ending === 'doctorStop' || events.some((e) => e.type === 'doctorStop')) continue;
    const def = Dopa.config.fight.results.find((r) => r.key === fr.result);
    const win = def.outcome === 'win';
    const ko = !!def.ko;
    for (const k of view.nextFight.stakes) {
      if (k.key === 'title' && win) {
        assert.ok(events.some((e) => e.type === 'titleWon'), where + ' 王座戦に勝って titleWon が出ない');
        seen.title += 1;
      }
      if (k.key === 'defense') {
        const defended = events.some((e) => e.type === 'titleDefended');
        const lost = events.some((e) => e.type === 'titleLost');
        if (def.outcome === 'loss') assert.ok(lost && !defended, where + ' 防衛戦に負けて王座を失わない');
        else {
          assert.ok(defended && !lost, where + ' 防衛戦に勝つか引き分けて防衛にならない');
          if (def.outcome === 'draw') seen.defenseDraw += 1;
        }
        seen.defense += 1;
      }
      if (k.key === 'promote' && (win && (!k.koOnly || ko))) {
        assert.ok(events.some((e) => e.type === 'promoted' && e.to === k.to), where + ' 昇格のかかった試合に勝って昇格しない ' + J(k));
        seen[k.koOnly ? 'promoteKo' : 'promote'] += 1;
      }
      if (k.key === 'ranked' && win) {
        assert.ok(events.some((e) => e.type === 'promoted' && e.to === 'ranked'), where + ' ランカー入りのかかった試合に勝ってランカー入りしない');
        seen.ranked += 1;
      }
    }
  }
  for (const key of Object.keys(seen)) assert.ok(seen[key] > 5, key + ' が出た場面が少ない: ' + J(seen));
});

// ---------------------------------------------------------------------------
// 4. 前の期のまとめ（E40）
// ---------------------------------------------------------------------------

test('E40：1期目の view.recap は null。次の期の練習の画面では、前の期の spin のイベントと合う（王座・防衛・失う・怪我の数）', () => {
  const s = scan();
  let seen = 0;
  let continuity = 0;
  let prevRecap = null;
  const kinds = {};
  for (const row of s.spins) {
    if (row.before.term === 0) {
      assert.strictEqual(row.view.recap, null, row.where + ' 1期目の recap');
    }
    if (!row.next) continue;
    const r = row.next.view.recap;
    assert.ok(r, row.next.where + ' recap がない');
    assert.strictEqual(r.term, row.before.term, row.next.where);
    const ev = row.events;
    const count = (key) => r.events.filter((e) => e.key === key).length;
    assert.strictEqual(count('titleWon'), ev.filter((e) => e.type === 'titleWon').length, row.next.where + ' titleWon');
    assert.strictEqual(count('titleDefended'), ev.filter((e) => e.type === 'titleDefended').length, row.next.where + ' titleDefended');
    assert.strictEqual(count('titleLost'), ev.filter((e) => e.type === 'titleLost').length, row.next.where + ' titleLost');
    // 怪我は、その期の injury イベントの数と同じ（ドクターストップはそこで終わるので、ここには来ない）
    assert.strictEqual(count('injury'), ev.filter((e) => e.type === 'injury').length, row.next.where + ' injury');
    // 試合の結果
    const started = ev.find((e) => e.type === 'fightStarted');
    const fr = ev.find((e) => e.type === 'fightResult' && e.result);
    if (started) {
      assert.ok(r.fight, row.next.where + ' 試合があったのに recap.fight が null');
      assert.strictEqual(r.fight.result, fr.result, row.next.where);
      assert.strictEqual(r.fight.kind, started.kind, row.next.where);
    } else assert.strictEqual(r.fight, null, row.next.where + ' 試合がないのに recap.fight');
    // 総合の前後：続けて出たまとめは、前のまとめの終わりの総合が、次のまとめの初めの総合（期の終わりの能力が次の期の初めの能力）
    if (prevRecap && prevRecap.play === row.mode + ':' + row.seed && prevRecap.term === r.term - 1) {
      assert.strictEqual(r.total.before, prevRecap.after, row.next.where + ' 総合がつながらない');
      continuity += 1;
    }
    prevRecap = { play: row.mode + ':' + row.seed, term: r.term, after: r.total.after };
    kinds.n = (kinds.n || 0) + 1;
    for (const e of r.events) kinds[e.key] = (kinds[e.key] || 0) + 1;
    seen += 1;
  }
  assert.ok(seen > 1500 && continuity > 1000, seen + ' / ' + continuity);
  for (const key of ['titleWon', 'titleDefended', 'titleLost', 'injury', 'promoted']) assert.ok(kinds[key] > 3, key + ' が出た場面が少ない: ' + J(kinds));
});

test('E40・企画書9節：同じ期の怪我が2つ出るのは、試合のあとと練習のあとの抽選が別々だから。1つは軽い怪我で、重い怪我の次の期は試合がない', () => {
  const s = scan();
  let double = 0;
  const pairs = {};
  for (const row of s.spins) {
    if (!row.next) continue;
    const injuries = row.events.filter((e) => e.type === 'injury');
    if (injuries.length < 2) continue;
    double += 1;
    // 2つは場面（試合のあと・練習のあと）が別
    const at = injuries.map((e) => e.at).sort();
    assert.strictEqual(new Set(at).size, injuries.length, row.where + ' 同じ場面の怪我が2つ ' + J(injuries));
    for (const e of injuries) pairs[e.severity] = (pairs[e.severity] || 0) + 1;
    // まとめの怪我の札は、イベントの重さの言い方と同じ数・同じ並び
    const labels = row.next.view.recap.events.filter((e) => e.key === 'injury').map((e) => e.severity).sort();
    same(labels, injuries.map((e) => e.severity).sort(), row.next.where);
  }
  assert.ok(double > 0, '1期に怪我が2つ出た場面が見つからない（9節：試合のあとと練習のあと）');
  // 重い怪我の次の期は試合がない（企画書9節）
  let heavyNext = 0;
  for (const row of s.spins) {
    if (!row.next) continue;
    if (!row.events.some((e) => e.type === 'injury' && e.severity === 'mid')) continue;
    if (row.before.career.classKey === 'highschool' || row.next.st.career.classKey === 'highschool') continue; // アマの大会は重い怪我でも出る（engine.js の noFight はプロだけ）
    assert.strictEqual(row.next.view.nextFight, null, row.next.where + ' 重い怪我の次の期に試合がある');
    heavyNext += 1;
  }
  assert.ok(heavyNext > 5, String(heavyNext));
});

// ---------------------------------------------------------------------------
// 5. view を呼んでも変わらない
// ---------------------------------------------------------------------------

test('T-512：view を何回呼んでも、state と乱数の位置が変わらず、そのあとの apply の結果も同じ', () => {
  for (const mode of MODES) {
    for (let seed = 1; seed <= 12; seed += 1) {
      const plain = [];
      const looked = [];
      play(seed, mode, (before, action, out) => plain.push(J(out.events) + J(out.state)));
      play(seed, mode, (before, action, out) => looked.push(J(out.events) + J(out.state)), { looks: 4 });
      assert.strictEqual(looked.length, plain.length, 'view を呼んだ道の長さが違う seed=' + seed + ' ' + mode);
      for (let i = 0; i < plain.length; i += 1) assert.ok(looked[i] === plain[i], 'view を呼んだ道が違う seed=' + seed + ' ' + mode + ' ' + (i + 1) + '手目');
    }
  }
  // 呼んだ前後の state の中身（乱数の位置を含む）が同じ
  for (let seed = 1; seed <= 6; seed += 1) {
    play(seed, 'normal', (before) => {
      const text = J(before);
      Dopa.engine.view(before);
      Dopa.engine.view(before);
      assert.strictEqual(J(before), text, 'view が state を変えた seed=' + seed);
    });
  }
});
