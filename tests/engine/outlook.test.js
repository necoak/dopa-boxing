'use strict';
// T-512「目標・次の試合・ピンチ・前の期のまとめを view に出す」のテスト。docs/api.md 7節 E36〜E40、6節 fightStarted。
// D-138（ユーザーの意見）・D-139（PM の案）・D-140（PO の決定。U9 の読み方）。
// 足すだけ：乱数を引かず、state に項目を足さず、ほかのイベント・項目・操作を変えない（指紋は tests/engine/additions.test.js と
// tests/engine/text-tables.test.js が、tests/helpers/fingerprint.js の toBeforeT512* で足したものを除いてから測る）。
// 値は書かず、config（config.outlook・config.career など）から読む。

const test = require('node:test');
const assert = require('node:assert');
const { loadEngine } = require('../helpers/engine.js');
const fp = require('../helpers/fingerprint.js');

const Dopa = loadEngine();
const config = Dopa.config;
const o = config.outlook;
const J = (value) => JSON.stringify(value);
// vm の中で作った値は別の realm の配列なので、比べる前にこちらの素の値に写す
const plain = (value) => (value === undefined ? undefined : JSON.parse(J(value)));
// M6 の T-603 でモードを通常と接待の2つにした（D-144 (8)。前は easy も回した）
const MODES = ['normal', 'veryEasy'];
const TITLE_FIGHTS = config.career.titles.map((t) => t.fight);
const LADDER = ['highschool', 'c', 'b', 'a', 'ranked', 'challenge', 'domestic', 'pacific', 'world'];
const KEEP_EVENTS = ['fightStarted', 'fightResult', 'promoted', 'titleWon', 'titleLost', 'titleDefended', 'challengeOffered', 'adviceOffered', 'retired', 'injury'];
const fill = (t, vars) => String(t).replace(/\{(\w+)\}/g, (all, k) => (k in vars ? String(vars[k]) : all));
const outcomeOf = (key) => config.fight.results.find((r) => r.key === key).outcome;
const isKo = (key) => config.fight.results.find((r) => r.key === key).ko;

// 通しプレイ。王座を持ったら、たいてい防衛を選び、ときどき上に挑む。勧告はシードの半分で断る。再受験は受ける。
// 移籍と階級の変更は無作為。onStep(before, viewBefore, action, out)
function play(seed, mode, onStep) {
  const pick = Dopa.rng.create((seed * 2654435761 + 7) >>> 0);
  const refuse = seed % 2 === 1;
  let st = Dopa.engine.create({ seed, mode, saved: [] });
  let steps = 0;
  while (st.phase !== 'result') {
    steps += 1;
    if (steps > 4000) throw new Error('終わらない（seed=' + seed + '）');
    const acts = Dopa.engine.actions(st);
    const usable = acts.filter((a) => a.type !== 'back' && (a.type !== 'quit' || pick.int(80) === 0));
    let action;
    if (st.phase === 'mode') action = { type: 'chooseMode', mode };
    else if (st.phase === 'create') action = { type: 'createBoxer', name: '目標' + seed, style: config.styles[pick.int(config.styles.length)].key };
    else if (st.phase === 'seniors') action = { type: 'chooseSeniors', ids: [] };
    else if (st.phase === 'titleChoice') {
      const up = acts.some((a) => a.choice === 'moveUp') && pick.int(5) === 0;
      action = { type: 'titleAction', choice: up ? 'moveUp' : 'defend' };
    } else if (st.phase === 'advice') action = { type: 'answer', yes: !refuse };
    else if (st.phase === 'proTest' && st.queue[0].data.ask) action = { type: 'answer', yes: true };
    else action = usable[pick.int(usable.length)];
    const viewBefore = Dopa.engine.view(st);
    const out = Dopa.engine.apply(st, action);
    const bad = out.events.find((e) => e.type === 'rejected');
    if (bad) throw new Error('はじかれた: ' + st.phase + ' / ' + J(action) + ' / ' + bad.reason);
    onStep(st, viewBefore, action, out);
    st = out.state;
  }
  return st;
}

const SEEDS = [];
for (let seed = 1; seed <= 150; seed += 1) for (const mode of MODES) SEEDS.push({ seed, mode });

// 全シードを1回だけ回して、スピンごとの事実を軽い形で集める（state は持ち越さない）
const COLLECTED = (() => {
  const spins = [];
  const views = [];
  for (const { seed, mode } of SEEDS) {
    let prevSpin = null;
    play(seed, mode, (before, v, action, out) => {
      const c = before.career;
      if (v.goal || v.danger) {
        v = plain(v);
        views.push({
          seed,
          mode,
          phase: before.phase,
          term: before.term,
          goal: v.goal,
          danger: v.danger,
          nextFight: v.nextFight,
          recap: v.recap,
          progress: v.progress,
          career: c && {
            classKey: c.classKey,
            classWins: c.classWins,
            classKoWins: c.classKoWins,
            ranked: c.ranked,
            rankPos: c.rankPos,
            title: c.title,
            nextFight: c.nextFight,
            lastResults: c.lastResults.slice(),
            refusals: c.refusals,
            retake: c.retake,
            bestTitle: c.bestTitle,
          },
        });
      }
      if (before.phase !== 'term' || action.type !== 'spin') return;
      v = plain(v);
      const terms = plain(before.history.terms);
      const row = {
        seed,
        mode,
        term: before.term,
        age: Dopa.career.ageOf(before.term),
        gymRank: before.gym.rank,
        title: c.title,
        condition: v.condition,
        nextFight: v.nextFight,
        goal: v.goal,
        danger: v.danger,
        recap: v.recap,
        events: plain(out.events.filter((e) => KEEP_EVENTS.indexOf(e.type) >= 0)),
        lastRow: terms.length ? terms[terms.length - 1] : null,
        prevRow: terms.length >= 2 ? terms[terms.length - 2] : null,
        fightRow: terms.length ? plain(before.history.fights.filter((f) => f.term === terms[terms.length - 1].term).pop() || null) : null,
        prevSpin: prevSpin && prevSpin.term === before.term - 1 ? prevSpin : null,
      };
      spins.push(row);
      prevSpin = { term: before.term, events: row.events };
    });
  }
  return { spins, views };
})();

function proStarted(events) {
  return events.find((e) => e.type === 'fightStarted' && e.kind !== 'amateur') || null;
}

function resultOf(events) {
  return events.find((e) => e.type === 'fightResult') || null;
}

function doctorStopped(events) {
  return events.some((e) => e.type === 'retired' && e.ending === 'doctorStop');
}

// ---------------------------------------------------------------------------
// config.outlook
// ---------------------------------------------------------------------------
test('T-512：config.outlook に言葉としきい値がある（api.md E36〜E40 の言葉）', () => {
  for (const key of ['proTest', 'promote', 'ranked', 'challengeZone', 'challenge', 'titleFight', 'moveUp', 'defend']) {
    assert.strictEqual(typeof o.goalLabels[key], 'string', 'goalLabels.' + key);
  }
  for (const key of ['title', 'defense', 'promote', 'promoteKo', 'ranked', 'challengeZone', 'challengeZoneKo', 'adviceRisk']) {
    assert.strictEqual(typeof o.stakeLabels[key], 'string', 'stakeLabels.' + key);
  }
  for (const key of ['adviceOnLoss', 'deadline', 'deadlineNow', 'refusals', 'hopeless', 'declining', 'defenseHard', 'injuryRisk']) {
    assert.strictEqual(typeof o.dangerLabels[key], 'string', 'dangerLabels.' + key);
  }
  for (const key of LADDER) assert.strictEqual(typeof o.ladderLabels[key], 'string', 'ladderLabels.' + key);
  for (const key of ['title', 'promote', 'ranked']) assert.strictEqual(typeof o.missed[key], 'string', 'missed.' + key);
  assert.deepStrictEqual(Array.from(o.bigStakes), ['title', 'promote', 'ranked']);
  for (const key of ['deadlineWarnTerms', 'deadlinePinchTerms', 'refusalsPinchLeft', 'defenseHardRate', 'declineWarn', 'recapTop',
    'hopelessWarnTerms', 'hopelessQuietStreak', 'hopelessQuietProTerms']) {
    assert.strictEqual(typeof o[key], 'number', key);
  }
  // M6 の T-606：怪我をしやすい状態のしきい値はモード別（config.outlook.injuryRiskAtByMode。D-144 (11)）
  assert.deepStrictEqual([...Object.keys(o.injuryRiskAtByMode)].sort(), [...config.modes.map((m) => m.key)].sort());
  for (const m of config.modes) assert.ok(o.injuryRiskAtByMode[m.key] > 0 && o.injuryRiskAtByMode[m.key] < 1, m.key);
  assert.strictEqual(o.injuryRiskAt, undefined, 'モードで1つのしきい値は消した');
  assert.strictEqual(typeof o.goalLabels.proTestExempt, 'string');
  assert.deepStrictEqual([...Object.keys(o.badgeLabels)], ['champion', 'ranked']);
  // 道のりの級・ランカー・挑戦圏・国内王座は、今の config の言葉から作っている（2か所に書かない）
  for (const c of config.career.classes) assert.ok(c.label.startsWith(o.ladderLabels[c.key]), c.key);
  assert.strictEqual(o.ladderLabels.ranked, config.career.ranking.stages[1]);
  assert.strictEqual(o.ladderLabels.challenge, config.career.ranking.stages[2]);
});

test('T-512：見たプレイに、大一番・昇格の懸かる試合・ランカー入りの懸かる試合・勧告のおそれ・ピンチ・前の期のまとめが入っている', () => {
  const counts = {};
  for (const s of COLLECTED.spins) {
    const nf = s.nextFight;
    if (nf && nf.big) counts.big = (counts.big || 0) + 1;
    for (const st of (nf && nf.stakes) || []) counts[st.key] = (counts[st.key] || 0) + 1;
    if (s.danger.level === 'pinch') counts.pinch = (counts.pinch || 0) + 1;
    for (const it of s.danger.items) counts['danger.' + it.key] = (counts['danger.' + it.key] || 0) + 1;
    if (s.recap) counts.recap = (counts.recap || 0) + 1;
  }
  for (const key of ['big', 'title', 'defense', 'promote', 'ranked', 'challengeZone', 'adviceRisk', 'pinch', 'recap',
    'danger.adviceOnLoss', 'danger.deadline', 'danger.refusals', 'danger.hopeless', 'danger.defenseHard', 'danger.injuryRisk']) {
    assert.ok((counts[key] || 0) >= 10, key + ' が少ない: ' + (counts[key] || 0));
  }
});

// ---------------------------------------------------------------------------
// E37・E38：nextFight と、次の spin の fightStarted
// ---------------------------------------------------------------------------
test('E37・E38：nextFight が null でない期は、次の spin の fightStarted の kind・label・rounds・titleAtStake・stakes・big が同じ', () => {
  let checked = 0;
  for (const s of COLLECTED.spins) {
    const nf = s.nextFight;
    const fs = s.events.find((e) => e.type === 'fightStarted') || null;
    if (!nf) continue;
    if (nf.kind === 'amateur') {
      assert.ok(fs && fs.kind === 'amateur', 'seed=' + s.seed + ' term=' + s.term);
      assert.strictEqual(nf.label, fs.label);
      assert.strictEqual(nf.rounds, null);
      assert.deepStrictEqual(nf.stakes, []);
      assert.strictEqual(nf.big, false);
      continue;
    }
    if (!fs) {
      // 序列が「埋もれ」の期だけ、試合がなくなるかはスピンの中で引く（前もっては決まらない）
      const fr = resultOf(s.events);
      assert.strictEqual(s.gymRank, 'buried', 'seed=' + s.seed + ' term=' + s.term);
      assert.strictEqual(fr.reason, 'buried');
      continue;
    }
    checked += 1;
    for (const key of ['kind', 'label', 'rounds', 'titleAtStake', 'big']) assert.strictEqual(fs[key], nf[key], key + ' seed=' + s.seed + ' term=' + s.term);
    assert.deepStrictEqual(fs.stakes, nf.stakes, 'stakes seed=' + s.seed + ' term=' + s.term);
  }
  assert.ok(checked >= 1000, checked);
});

test('E37：nextFight が null の期は、次の spin に fightStarted がない（試合がないと前もって決まっている期）', () => {
  let n = 0;
  for (const s of COLLECTED.spins) {
    if (s.nextFight) continue;
    n += 1;
    assert.ok(s.condition.noFight, 'seed=' + s.seed + ' term=' + s.term);
    assert.ok(!s.events.some((e) => e.type === 'fightStarted'), 'seed=' + s.seed + ' term=' + s.term);
  }
  assert.ok(n >= 20, n);
});

test('E38：プロの fightStarted の opponent のあとに stakes・big（T-604a からその後ろに gauges）。アマの大会の fightStarted には入れない', () => {
  for (const s of COLLECTED.spins) {
    for (const e of s.events) {
      if (e.type !== 'fightStarted') continue;
      const keys = Object.keys(e);
      if (e.kind === 'amateur') {
        assert.ok(!('stakes' in e) && !('big' in e) && !('gauges' in e));
        continue;
      }
      // T-604a（docs/api.md 7節 M6-5）で、その後ろに gauges（両者の始まりの値）を、M6 の T-606 で card（対戦カード）を、
      // M7 の T-721 で venue（地元開催・敵地。E53）を足した
      assert.deepStrictEqual(keys.slice(-5), ['stakes', 'big', 'gauges', 'card', 'venue']);
      assert.deepStrictEqual(keys.slice(0, -5), ['type', 'kind', 'label', 'rounds', 'titleAtStake', 'opponent']);
      assert.strictEqual(e.big, e.stakes.some((st) => o.bigStakes.indexOf(st.key) >= 0));
    }
  }
});

test('E37：stakes は api.md の順（title・defense・promote・ranked・challengeZone・adviceRisk）で、言葉は config.outlook から作る', () => {
  const order = ['title', 'defense', 'promote', 'ranked', 'challengeZone', 'adviceRisk'];
  for (const s of COLLECTED.spins) {
    const stakes = (s.nextFight && s.nextFight.stakes) || [];
    const idx = stakes.map((x) => order.indexOf(x.key));
    assert.ok(idx.every((i) => i >= 0), J(stakes));
    assert.deepStrictEqual(idx, idx.slice().sort((a, b) => a - b), J(stakes));
    for (const x of stakes) {
      if (x.key === 'title') {
        assert.strictEqual(x.label, o.stakeLabels.title);
        assert.strictEqual(TITLE_FIGHTS.indexOf(s.nextFight.kind) >= 0, true);
        assert.strictEqual(config.career.titles.find((t) => t.key === x.title).fight, s.nextFight.kind);
      }
      if (x.key === 'defense') {
        assert.strictEqual(s.nextFight.kind, 'defense');
        assert.strictEqual(x.label, fill(o.stakeLabels.defense, { n: x.defenses }));
      }
      if (x.key === 'promote') {
        const cls = config.career.classes.find((c) => c.key === x.to);
        assert.strictEqual(x.label, fill(x.koOnly ? o.stakeLabels.promoteKo : o.stakeLabels.promote, { class: cls.label }));
      }
      if (x.key === 'ranked') assert.strictEqual(x.label, o.stakeLabels.ranked);
      if (x.key === 'challengeZone') assert.strictEqual(x.label, x.koOnly ? o.stakeLabels.challengeZoneKo : o.stakeLabels.challengeZone);
      if (x.key === 'adviceRisk') {
        assert.strictEqual(x.label, o.stakeLabels.adviceRisk);
        assert.ok(x.reasons.length >= 1 && x.reasons.every((r) => r === 'losingStreak' || r === 'noWin'), J(x.reasons));
      }
    }
  }
});

test('E37：昇格（promote）が立った試合に勝つと（KO だけのときは KO・TKO で勝つと）、その spin に promoted が出る（ドクターストップを除く。100%）', () => {
  let n = 0;
  for (const s of COLLECTED.spins) {
    const stake = s.nextFight && s.nextFight.stakes.find((x) => x.key === 'promote');
    if (!stake) continue;
    const fr = resultOf(s.events);
    if (!proStarted(s.events) || doctorStopped(s.events)) continue;
    const won = outcomeOf(fr.result) === 'win' && (!stake.koOnly || isKo(fr.result));
    const promoted = s.events.find((e) => e.type === 'promoted');
    if (won) {
      n += 1;
      assert.ok(promoted && promoted.to === stake.to, 'seed=' + s.seed + ' term=' + s.term + ' ' + J(stake));
    }
  }
  assert.ok(n >= 30, n);
});

test('E37：ランカー入り（ranked）が立った試合に勝つと、その spin にランカー入りの promoted が出る（ドクターストップを除く。100%）', () => {
  let n = 0;
  for (const s of COLLECTED.spins) {
    if (!(s.nextFight && s.nextFight.stakes.some((x) => x.key === 'ranked'))) continue;
    const fr = resultOf(s.events);
    if (!proStarted(s.events) || doctorStopped(s.events)) continue;
    if (outcomeOf(fr.result) !== 'win') continue;
    n += 1;
    assert.ok(s.events.some((e) => e.type === 'promoted' && e.to === 'ranked'), 'seed=' + s.seed + ' term=' + s.term);
  }
  assert.ok(n >= 30, n);
});

test('E37：ranked は、勝ったときの評価が基準に届くときだけ立つ（同じ state で能力だけを下げると立たず、上げると立つ）', () => {
  // 評価が足りないのに「勝てばランカー入り」と出る期は通しプレイではまれなので、state の写しの能力だけを変えて確かめる
  const md = (st) => config.modes.find((m) => m.key === st.mode);
  let found = 0;
  for (let seed = 1; seed <= 60 && found < 10; seed += 1) {
    fp.playNoBack(Dopa, seed, [], (before) => {
      const c = before.career;
      if (found >= 10 || before.phase !== 'term' || !c || c.classKey !== 'a' || c.ranked || c.title) return;
      const keep = config.career.rankedEntry.noLossInLast - 1;
      if (c.lastResults.slice(-keep).some((k) => config.fight.results.find((r) => r.key === k).rankDelta < 0)) return;
      const low = JSON.parse(J(before));
      const high = JSON.parse(J(before));
      for (const key of config.abilityKeys) {
        low.abilities[key] = 0;
        high.abilities[key] = config.abilityCap; // M6 の T-603 でモードの上限を消した（前は md(before).abilityCap）
      }
      assert.ok(!Dopa.outlook.stakes(low, md(low)).some((x) => x.key === 'ranked'), 'seed=' + seed);
      assert.ok(Dopa.outlook.stakes(high, md(high)).some((x) => x.key === 'ranked'), 'seed=' + seed);
      found += 1;
    });
  }
  assert.ok(found >= 10, found);
});

test('E39：負けたあとの勧告の理由の noWin は、その期の adviceOnLoss の noWin と同じ（年齢と勝ちのない期の数だけで決まる）', () => {
  let n = 0;
  for (const s of COLLECTED.spins) {
    const fs = proStarted(s.events);
    if (!fs || s.title || doctorStopped(s.events) || outcomeOf(resultOf(s.events).result) === 'win') continue;
    const advice = s.events.find((e) => e.type === 'adviceOffered');
    if (!advice) continue;
    const item = s.danger.items.find((x) => x.key === 'adviceOnLoss');
    n += 1;
    assert.strictEqual(advice.reasons.indexOf('noWin') >= 0, !!item && item.reasons.indexOf('noWin') >= 0, 'seed=' + s.seed + ' term=' + s.term);
  }
  assert.ok(n >= 50, n);
});

test('E37：王座（title）は王座戦、防衛（defense）は防衛戦で、勝つか引き分けると titleDefended（防衛の回数が stakes と同じ）', () => {
  let titles = 0;
  let defenses = 0;
  for (const s of COLLECTED.spins) {
    const fs = proStarted(s.events);
    if (!fs) continue;
    const t = fs.stakes.find((x) => x.key === 'title');
    const d = fs.stakes.find((x) => x.key === 'defense');
    assert.strictEqual(!!t, TITLE_FIGHTS.indexOf(fs.kind) >= 0, 'seed=' + s.seed);
    assert.strictEqual(!!d, fs.kind === 'defense', 'seed=' + s.seed);
    if (t) {
      titles += 1;
      if (outcomeOf(resultOf(s.events).result) === 'win') assert.ok(s.events.some((e) => e.type === 'titleWon' && e.title === t.title));
    }
    if (d) {
      defenses += 1;
      const out = outcomeOf(resultOf(s.events).result);
      const def = s.events.find((e) => e.type === 'titleDefended');
      if (out !== 'loss') assert.ok(def && def.defenses === d.defenses, 'seed=' + s.seed + ' term=' + s.term);
      else assert.ok(!def && s.events.some((e) => e.type === 'titleLost'));
    }
  }
  assert.ok(titles >= 30 && defenses >= 30, titles + '/' + defenses);
});

test('E37：challengeZone は、勝てば（KO だけのときは KO・TKO で勝てば）その試合の順位の動きで挑戦圏に入る', () => {
  let n = 0;
  for (const s of COLLECTED.spins) {
    const fs = proStarted(s.events);
    const stake = fs && fs.stakes.find((x) => x.key === 'challengeZone');
    if (!stake) continue;
    const fr = resultOf(s.events);
    if (outcomeOf(fr.result) !== 'win' || (stake.koOnly && !isKo(fr.result))) continue;
    n += 1;
    assert.ok(fr.rankAfter > 0 && fr.rankAfter <= config.career.ranking.challengeFrom, 'seed=' + s.seed + ' term=' + s.term + ' ' + fr.rankAfter);
  }
  assert.ok(n >= 20, n);
});

// ---------------------------------------------------------------------------
// E36：goal
// ---------------------------------------------------------------------------
test('E36：goal.steps の have・need・left が state と config の条件に合い、left はいつも1以上', () => {
  const from = config.career.ranking.challengeFrom;
  const seen = {};
  for (const v of COLLECTED.views) {
    const g = v.goal;
    if (!g) continue;
    const c = v.career;
    seen[g.key] = (seen[g.key] || 0) + 1;
    for (const step of g.steps) {
      assert.ok(step.left >= 1, J(g) + ' seed=' + v.seed + ' term=' + v.term + ' phase=' + v.phase);
      assert.strictEqual(step.left, step.kind === 'rank' ? step.have - step.need : step.need - step.have);
    }
    if (g.key === 'promote') {
      const p = config.career.classes.find((x) => x.key === c.classKey).promote;
      const want = [];
      if (p.wins !== undefined) want.push({ kind: 'wins', have: c.classWins, need: p.wins, left: p.wins - c.classWins });
      if (p.koWins !== undefined) want.push({ kind: 'koWins', have: c.classKoWins, need: p.koWins, left: p.koWins - c.classKoWins });
      assert.deepStrictEqual(g.steps, want);
      assert.strictEqual(g.more, p.evaluation !== undefined);
      const i = config.career.classes.findIndex((x) => x.key === c.classKey);
      assert.strictEqual(g.label, fill(o.goalLabels.promote, { class: config.career.classes[i + 1].label }));
    } else if (g.key === 'ranked') {
      assert.strictEqual(c.classKey, 'a');
      assert.strictEqual(g.more, true);
      const need = config.career.rankedEntry.noLossInLast;
      const last = c.lastResults.slice(-need);
      const lost = last.some((k) => config.fight.results.find((r) => r.key === k).rankDelta < 0);
      if (!lost) assert.deepStrictEqual(g.steps, []);
      else {
        assert.strictEqual(g.steps.length, 1);
        assert.strictEqual(g.steps[0].kind, 'noLoss');
        assert.strictEqual(g.steps[0].need, need);
      }
    } else if (g.key === 'challengeZone') {
      assert.deepStrictEqual(g.steps, [{ kind: 'rank', have: c.rankPos, need: from, left: c.rankPos - from }]);
    } else {
      assert.deepStrictEqual(g.steps, [], g.key);
    }
    if (g.key === 'proTest') {
      assert.strictEqual(g.termsLeft, c.retake ? 1 : Math.max(0, config.career.highschoolTerms - v.term));
      if (v.phase === 'term') assert.ok(g.termsLeft >= 1);
    } else assert.strictEqual(g.termsLeft, null);
    if (g.key === 'challenge') assert.strictEqual(g.chance, v.progress.chance);
    else assert.strictEqual(g.chance, null);
    const champion = g.key === 'moveUp' || g.key === 'defend';
    assert.strictEqual(champion, !!c.title);
    assert.strictEqual(g.honorable === null, !champion);
    if (!champion) assert.strictEqual(g.nextChoiceIn, null);
    if (g.honorable && g.honorable.met) assert.deepStrictEqual([g.honorable.defensesLeft, g.honorable.yearsLeft], [0, 0]);
    assert.strictEqual(g.deadline === null, !!c.title || c.classKey === 'highschool');
  }
  // defend（世界王者）はまれなので数を求めない
  for (const key of ['proTest', 'promote', 'ranked', 'challengeZone', 'challenge', 'titleFight', 'moveUp']) {
    assert.ok((seen[key] || 0) >= 10, key + ' が少ない: ' + (seen[key] || 0));
  }
});

test('E36：goal.ladder は9つの段がこの順で、now は1つ、next は多くて1つ。王座は bestTitle まで done', () => {
  for (const v of COLLECTED.views) {
    const g = v.goal;
    if (!g) continue;
    assert.deepStrictEqual(g.ladder.map((x) => x.key), LADDER);
    assert.strictEqual(g.ladder.filter((x) => x.state === 'now').length, 1);
    assert.ok(g.ladder.filter((x) => x.state === 'next').length <= 1);
    // 1段目は、高校を出てプロになる前だけ「練習生」（E58。M7 の T-727）
    const trainee = v.career.classKey === 'highschool' && v.term >= config.career.highschoolTerms;
    g.ladder.forEach((x, i) => assert.strictEqual(x.label, trainee && i === 0 ? config.career.traineeLabel : o.ladderLabels[x.key]));
    const best = ['none', 'ranked', 'domestic', 'pacific', 'world'].indexOf(v.career.bestTitle);
    for (const x of g.ladder) {
      const ti = ['domestic', 'pacific', 'world'].indexOf(x.key);
      if (ti >= 0 && ti + 2 <= best) assert.ok(x.state !== 'later', J(g.ladder));
    }
    if (v.career.title) assert.strictEqual(g.ladder.find((x) => x.state === 'now').key, v.career.title);
  }
});

test('E36：王者の nextChoiceIn は、そのあと titleChoice が出た期と合う（防衛の回数が変わらず、王座を持ち続けたとき）', () => {
  // views を期の順に、シードごとに見る。王者の局面 term の nextChoiceIn が k なら、k 期あとの期の終わりに titleChoice が出る
  let checked = 0;
  const bySeed = {};
  for (const v of COLLECTED.views) (bySeed[v.mode + v.seed] = bySeed[v.mode + v.seed] || []).push(v);
  for (const list of Object.values(bySeed)) {
    for (let i = 0; i < list.length; i += 1) {
      const v = list[i];
      if (v.phase !== 'term' || !v.goal || v.goal.nextChoiceIn === null) continue;
      const target = v.term + v.goal.nextChoiceIn; // titleChoice が出るのは、この期の局面より前（期の終わりのあと）
      let firstChoice = null;
      let brokeOff = false;
      for (let j = i + 1; j < list.length; j += 1) {
        const w = list[j];
        if (!w.career.title || w.career.title !== v.career.title) {
          brokeOff = true;
          break;
        }
        if (w.phase === 'titleChoice') {
          firstChoice = w.term;
          break;
        }
        if (w.term > target) break;
      }
      if (brokeOff || firstChoice === null) continue;
      // 防衛の回数が増えて勇退の条件を早く満たすと早まる（目安）。遅れることはない
      assert.ok(firstChoice <= target, 'seed=' + v.seed + ' term=' + v.term + ' k=' + v.goal.nextChoiceIn + ' first=' + firstChoice);
      checked += 1;
    }
  }
  assert.ok(checked >= 30, checked);
});

// ---------------------------------------------------------------------------
// E39：danger
// ---------------------------------------------------------------------------
test('E39：deadline の termsLeft が 0 の期の終わりに、王座がなく挑戦の声・昇格・ランカー入りもなければ、勧告（oldNoTitle）が出る。1以上なら oldNoTitle は出ない', () => {
  let zero = 0;
  for (const s of COLLECTED.spins) {
    const dl = s.goal && s.goal.deadline;
    if (!dl) continue;
    const advice = s.events.find((e) => e.type === 'adviceOffered');
    if (dl.termsLeft === 0) {
      const blocked = s.events.some((e) => ['titleWon', 'challengeOffered', 'promoted', 'retired'].indexOf(e.type) >= 0);
      if (blocked) continue;
      zero += 1;
      assert.ok(advice && advice.reasons.indexOf('oldNoTitle') >= 0, 'seed=' + s.seed + ' term=' + s.term);
    } else if (advice) {
      assert.ok(advice.reasons.indexOf('oldNoTitle') < 0, 'seed=' + s.seed + ' term=' + s.term + ' left=' + dl.termsLeft);
    }
  }
  assert.ok(zero >= 50, zero);
});

test('E39：danger の level・並び・言葉（pinch が先、同じ level は api.md の順、level はいちばん重いもの）', () => {
  const order = ['adviceOnLoss', 'deadline', 'refusals', 'hopeless', 'declining', 'defenseHard', 'injuryRisk'];
  for (const v of COLLECTED.views) {
    const d = v.danger;
    if (!d) continue;
    const keys = d.items.map((x) => x.key);
    assert.strictEqual(new Set(keys).size, keys.length);
    assert.strictEqual(d.level, d.items.length ? d.items[0].level : 'none');
    for (let i = 1; i < d.items.length; i += 1) {
      const a = d.items[i - 1];
      const b = d.items[i];
      if (a.level === b.level) assert.ok(order.indexOf(a.key) < order.indexOf(b.key), J(keys));
      else assert.strictEqual(a.level, 'pinch');
    }
    for (const it of d.items) {
      if (it.key === 'deadline') {
        assert.ok(it.termsLeft <= o.deadlineWarnTerms);
        assert.strictEqual(it.level, it.termsLeft <= o.deadlinePinchTerms ? 'pinch' : 'warn');
        assert.strictEqual(it.label, it.termsLeft === 0 ? o.dangerLabels.deadlineNow : fill(o.dangerLabels.deadline, { age: it.age, n: it.termsLeft }));
        assert.deepStrictEqual({ age: it.age, termsLeft: it.termsLeft }, v.goal.deadline);
      } else if (it.key === 'refusals') {
        assert.strictEqual(it.refusals, v.career.refusals);
        assert.strictEqual(it.left, Math.max(1, config.career.advice.maxRefusals - v.career.refusals));
        assert.strictEqual(it.level, it.left <= o.refusalsPinchLeft ? 'pinch' : 'warn');
        assert.strictEqual(it.label, fill(o.dangerLabels.refusals, { n: it.left }));
        assert.ok(!v.career.title);
      } else if (it.key === 'declining') {
        assert.ok(it.drop >= Math.floor(o.declineWarn) && it.limit === config.career.advice.conditions.find((x) => x.key === 'declined').dropFromPeak);
        assert.strictEqual(it.label, fill(o.dangerLabels.declining, { n: it.drop }));
      } else if (it.key === 'defenseHard') {
        assert.ok(v.career.title && it.chance < o.defenseHardRate);
        assert.strictEqual(it.label, o.dangerLabels.defenseHard);
      } else if (it.key === 'adviceOnLoss') {
        assert.strictEqual(it.level, 'pinch');
        assert.ok(!v.career.title);
        assert.strictEqual(it.label, o.dangerLabels.adviceOnLoss);
      } else {
        assert.strictEqual(it.level, 'warn');
        assert.strictEqual(it.label, o.dangerLabels[it.key]);
      }
    }
  }
});

test('E39：局面 term の adviceOnLoss の理由は、その期の nextFight の adviceRisk の理由と同じ（試合がある期）', () => {
  for (const s of COLLECTED.spins) {
    const item = s.danger.items.find((x) => x.key === 'adviceOnLoss');
    const stake = s.nextFight && s.nextFight.stakes.find((x) => x.key === 'adviceRisk');
    if (!s.nextFight || s.nextFight.kind === 'amateur') {
      assert.ok(!item, 'seed=' + s.seed + ' term=' + s.term);
      continue;
    }
    assert.deepStrictEqual(item ? item.reasons : null, stake ? stake.reasons : null, 'seed=' + s.seed + ' term=' + s.term);
  }
});

test('E39：adviceOnLoss が立った試合に負けた（勝てなかった）期のうち、勧告が出た割合が5割以上（「おそれ」なので100%は求めない）', () => {
  // 5割は T-512 の完了条件6（下回ったら、しきい値の決め方を報告して止める）。測った値は T-512 の報告に書いた
  let lost = 0;
  let advised = 0;
  for (const s of COLLECTED.spins) {
    if (!s.danger.items.some((x) => x.key === 'adviceOnLoss')) continue;
    const fr = resultOf(s.events);
    if (!proStarted(s.events) || doctorStopped(s.events) || outcomeOf(fr.result) === 'win') continue;
    lost += 1;
    if (s.events.some((e) => e.type === 'adviceOffered')) advised += 1;
  }
  assert.ok(lost >= 50, lost);
  assert.ok(advised / lost >= 0.5, advised + '/' + lost);
});

test('E39：injuryRisk は Dopa.outlook.injuryRiskValue が config.outlook.injuryRiskAtByMode のそのモードの値以上のときだけ立つ（確率の数・重さの言い方・部位は入れない）', () => {
  let flagged = 0;
  let total = 0;
  for (const { seed, mode } of SEEDS.slice(0, 60)) {
    const md = config.modes.find((m) => m.key === mode);
    play(seed, mode, (before, v) => {
      if (!v.danger) return;
      total += 1;
      const item = v.danger.items.find((x) => x.key === 'injuryRisk');
      const value = Dopa.outlook.injuryRiskValue(before, md, v.condition);
      assert.strictEqual(!!item, value >= o.injuryRiskAtByMode[mode]);
      if (item) {
        flagged += 1;
        assert.deepStrictEqual(Object.keys(item), ['key', 'level', 'label']);
      }
    });
  }
  assert.ok(flagged >= 20 && flagged < total, flagged + '/' + total);
});

// ---------------------------------------------------------------------------
// E40：recap
// ---------------------------------------------------------------------------
test('E40：recap の総合の前後が history.terms と合い、試合の結果が history.fights のその期の行と合う。1期目は null', () => {
  let n = 0;
  for (const s of COLLECTED.spins) {
    if (!s.lastRow) {
      assert.strictEqual(s.recap, null, 'seed=' + s.seed + ' term=' + s.term);
      continue;
    }
    const r = s.recap;
    assert.ok(r, 'seed=' + s.seed + ' term=' + s.term);
    n += 1;
    assert.strictEqual(r.term, s.term - 1);
    assert.strictEqual(r.term, s.lastRow.term);
    assert.strictEqual(r.termLabel, Dopa.career.termLabelOf(r.term));
    assert.strictEqual(r.label, fill(o.recapTitle, { term: r.termLabel }));
    assert.strictEqual(r.total.after, s.lastRow.total);
    if (s.prevRow) assert.strictEqual(r.total.before, s.prevRow.total, 'seed=' + s.seed + ' term=' + s.term);
    assert.strictEqual(r.total.delta, r.total.after - r.total.before);
    assert.ok(r.top.length <= o.recapTop && r.top.every((x) => x.delta > 0));
    for (let i = 1; i < r.top.length; i += 1) assert.ok(r.top[i - 1].delta >= r.top[i].delta);
    if (!s.fightRow) assert.strictEqual(r.fight, null);
    else {
      assert.deepStrictEqual(
        [r.fight.kind, r.fight.label, r.fight.result, r.fight.resultLabel],
        [s.fightRow.kind, s.fightRow.label, s.fightRow.result, s.fightRow.resultLabel]
      );
      const rows = s.fightRow.kind === 'amateur' ? config.amateur.stages : config.fight.results;
      assert.strictEqual(r.fight.outcome, rows.find((x) => x.key === s.fightRow.result).outcome);
    }
  }
  assert.ok(n >= 1000, n);
});

test('E40：recap の出来事の札が、前の期の spin のイベントと合う（王座・防衛・王座を失った・怪我・昇格・ランカー入り。挑戦の声は出たときだけ）', () => {
  const counts = {};
  for (const s of COLLECTED.spins) {
    if (!s.recap || !s.prevSpin) continue;
    const prev = s.prevSpin.events;
    const keys = s.recap.events.map((e) => e.key);
    for (const k of keys) counts[k] = (counts[k] || 0) + 1;
    const has = (type, pred) => prev.some((e) => e.type === type && (!pred || pred(e)));
    const where = 'seed=' + s.seed + ' term=' + s.term + ' ' + J(keys);
    assert.strictEqual(keys.indexOf('titleWon') >= 0, has('titleWon'), where);
    assert.strictEqual(keys.indexOf('titleDefended') >= 0, has('titleDefended'), where);
    assert.strictEqual(keys.indexOf('titleLost') >= 0, has('titleLost'), where);
    assert.strictEqual(keys.filter((k) => k === 'injury').length, prev.filter((e) => e.type === 'injury').length, where);
    assert.strictEqual(keys.indexOf('promoted') >= 0, has('promoted', (e) => e.to !== 'ranked'), where);
    assert.strictEqual(keys.indexOf('ranked') >= 0, has('promoted', (e) => e.to === 'ranked'), where);
    if (keys.indexOf('challenge') >= 0) assert.ok(has('challengeOffered'), where);
    for (const e of s.recap.events) {
      if (e.key === 'injury') assert.strictEqual(e.label, config.injury.severity.find((x) => x.key === e.severity).label);
    }
  }
  for (const key of ['promoted', 'ranked', 'challenge', 'titleWon', 'titleDefended', 'titleLost', 'injury', 'zone', 'declined']) {
    assert.ok((counts[key] || 0) >= 5, key + ' が少ない: ' + (counts[key] || 0));
  }
});

test('E40：recap は局面 term のときだけ（ほかの局面は null）', () => {
  for (const v of COLLECTED.views) if (v.phase !== 'term') assert.strictEqual(v.recap, null, v.phase);
  for (const v of COLLECTED.views) if (v.phase !== 'term') assert.strictEqual(v.nextFight, null, v.phase);
});

// ---------------------------------------------------------------------------
// 足すだけ・U9・怪我の言い方
// ---------------------------------------------------------------------------
test('T-512：view を続けて呼んでも、state と乱数の位置が変わらない（そのあとの apply の結果も同じ）', () => {
  for (let seed = 1; seed <= 9; seed += 1) {
    const plainLog = [];
    const lookedLog = [];
    fp.playNoBack(Dopa, seed, [], (b, a, out) => plainLog.push(J(out.events) + J(out.state)));
    fp.playNoBack(Dopa, seed, [], (before, a, out) => {
      const text = J(out.state);
      const v1 = Dopa.engine.view(out.state);
      const v2 = Dopa.engine.view(out.state);
      assert.strictEqual(J(out.state), text, 'view が state を変えた');
      assert.strictEqual(J(v1), J(v2));
      lookedLog.push(J(out.events) + J(out.state));
    });
    assert.deepStrictEqual(lookedLog, plainLog, 'seed=' + seed);
  }
});

test('T-512：state に項目を足していない（view の4項目は state に入らない。fightStarted の2項目は history.fights に入らない）', () => {
  fp.playNoBack(Dopa, 5, [], (before, a, out) => {
    for (const key of ['goal', 'nextFight', 'danger', 'recap', 'outlook']) assert.ok(!(key in out.state), key);
    for (const row of out.state.history.fights) assert.ok(!('stakes' in row) && !('big' in row));
  });
});

test('T-512（U9）：goal・nextFight・danger・recap に評価の点数と基準が入らない（evaluation の鍵がない）', () => {
  const bad = /"(evaluation|evaluationBase|base)"/;
  for (const v of COLLECTED.views) {
    for (const part of [v.goal, v.nextFight, v.danger, v.recap]) assert.ok(!bad.test(J(part)), J(part));
  }
});

test('T-512：怪我の言い方は「怪我をしやすい状態」と重さの言い方だけ（部位・傷病名・note の鍵を入れない）', () => {
  // 部位・傷病名の決まった語（config に頼らない。\u で書く）
  const words = ['\u9aa8\u6298', '\u6253\u64b2', '\u808b\u9aa8', '\u30ab\u30c3\u30c8', '\u982d\u90e8'];
  // config.injury.labels は M6 の T-603 で消した（ないことは tests/engine/practice-words.test.js で見る）
  const labels = config.injury.labels || {};
  for (const v of COLLECTED.views) {
    for (const part of [v.goal, v.nextFight, v.danger, v.recap]) {
      const text = J(part);
      for (const w of words) assert.ok(text.indexOf(w) < 0, w + ' ' + text);
      for (const key of Object.keys(labels)) assert.ok(text.indexOf(labels[key]) < 0, labels[key]);
      assert.ok(!/"note"/.test(text), text);
    }
  }
});
