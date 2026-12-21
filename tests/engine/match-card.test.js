'use strict';
// T-606「対戦カード・下馬評・解説・警告」（M6。dev-engine。足すだけ。乱数を引かない・state を変えない）のテスト。
// docs/api.md 6節 fightStarted・fightResult、7節 M6-8（odds の形、strength の言葉と fromTenths、E43〜E47、警告の出し方）・E1・E2・E39・E40。
// 企画書8節「試合の前の対戦カード」・2節「いま何を目指しているか」のピンチ。D-144 (7)(11)・D-145。
// 指紋（tests/engine/additions.test.js・text-tables.test.js）は取り直さず、tests/helpers/fingerprint.js の toBeforeT606* で
// 足したものを除き、opponent.strength を T-605 のあとの言葉に戻してから測る（docs/backlog.md M6 の「指紋の取り直しの共通の決まり」の c）。

const test = require('node:test');
const assert = require('node:assert');
const { loadEngine } = require('../helpers/engine.js');

const Dopa = loadEngine();
const config = Dopa.config;
const o = config.outlook;
const cm = config.commentary;
const J = (value) => JSON.stringify(value);
const plain = (value) => JSON.parse(J(value));
const fill = (t, vars) => String(t).replace(/\{(\w+)\}/g, (all, k) => (k in vars ? String(vars[k]) : all));
const modeDef = (key) => config.modes.find((m) => m.key === key);
const KO = ['koWin', 'tkoWin', 'koLoss', 'tkoLoss'];

// 通しプレイ。勧告は seed で受ける・断るを分け、王座を獲ったら seed で防衛か返上して上へ。onStep(before, action, out)
function play(seed, mode, onStep) {
  const pick = Dopa.rng.create((seed * 2246822519) >>> 0);
  let st = Dopa.engine.create({ seed, mode, saved: [] });
  let steps = 0;
  while (st.phase !== 'result') {
    steps += 1;
    if (steps > 3000) throw new Error('終わらない（seed=' + seed + '）');
    const usable = Dopa.engine.actions(st).filter((a) => a.type !== 'back' && a.type !== 'quit');
    let action;
    if (st.phase === 'mode') action = { type: 'chooseMode', mode };
    else if (st.phase === 'create') action = { type: 'createBoxer', name: '対戦' + seed, style: config.styles[seed % 3].key };
    else if (st.phase === 'advice') action = { type: 'answer', yes: seed % 3 !== 0 };
    else if (st.phase === 'titleChoice') action = { type: 'titleAction', choice: seed % 2 ? 'moveUp' : 'defend' };
    else action = usable[pick.int(usable.length)];
    if (st.phase === 'titleChoice' && !usable.some((a) => a.type === 'titleAction' && a.choice === action.choice)) action = usable[0];
    const out = Dopa.engine.apply(st, action);
    assert.ok(!out.events.some((e) => e.type === 'rejected'), 'はじかれた: ' + st.phase + ' / ' + J(action));
    if (onStep) onStep(st, action, out);
    st = out.state;
  }
  return st;
}

// いくつかのシードを回し、局面 term の view とその手のイベント、ほかの局面の view を集める
const COLLECTED = (() => {
  const spins = [];
  const others = [];
  for (let seed = 1; seed <= 48; seed += 1) {
    const mode = seed % 2 ? 'normal' : 'veryEasy';
    play(seed, mode, (before, action, out) => {
      const view = Dopa.engine.view(before);
      if (before.phase === 'term') spins.push({ seed, mode, before, view, events: out.events, after: out.state });
      else others.push({ seed, mode, before, view });
    });
  }
  return { spins, others };
})();

// ---------------------------------------------------------------------------
// 下馬評の帯・言い方・言葉のキー（docs/api.md 7節 M6-8）
// ---------------------------------------------------------------------------
test('strengthBands：キーは M2 からの5つのまま、言葉は向きのある5語、切れ目は下馬評の帯（fromTenths 9・7・4・2・0）', () => {
  const bands = config.fight.strengthBands;
  assert.deepStrictEqual(plain(bands.map((b) => b.key)), ['clear', 'favored', 'even', 'tough', 'wall']);
  assert.deepStrictEqual(plain(bands.map((b) => b.label)), ['圧倒的に有利', '有利', '互角', '不利', '圧倒的に不利']);
  assert.deepStrictEqual(plain(bands.map((b) => b.fromTenths)), [9, 7, 4, 2, 0]);
  for (const b of bands) assert.ok(!('from' in b), '試合力の差の切れ目（from）は消した');
});

test('odds：tenths は chance × 10 の四捨五入、text は「1割未満」「9割超」「7:3」、key・label は tenths を上から当てた帯', () => {
  const want = { 0: 'wall', 1: 'wall', 2: 'tough', 3: 'tough', 4: 'even', 5: 'even', 6: 'even', 7: 'favored', 8: 'favored', 9: 'clear', 10: 'clear' };
  for (let k = 0; k <= 1000; k += 1) {
    const chance = k / 1000;
    const od = Dopa.outlook.odds(chance);
    // 0.05・0.15 … 0.95 は切り上げ（四捨五入）
    const tenths = Math.floor((k + 50) / 100);
    assert.strictEqual(od.tenths, tenths, 'chance=' + chance);
    assert.strictEqual(od.chance, chance);
    assert.strictEqual(od.key, want[tenths], 'chance=' + chance);
    assert.strictEqual(od.label, config.fight.strengthBands.find((b) => b.key === want[tenths]).label);
    const text = tenths === 0 ? config.fight.oddsText.under : tenths === 10 ? config.fight.oddsText.over : tenths + ':' + (10 - tenths);
    assert.strictEqual(od.text, text, 'chance=' + chance);
    assert.deepStrictEqual(Object.keys(od), ['chance', 'tenths', 'text', 'key', 'label']);
  }
  assert.strictEqual(Dopa.outlook.odds(0.049).text, '1割未満');
  assert.strictEqual(Dopa.outlook.odds(0.05).text, '1:9');
  assert.strictEqual(Dopa.outlook.odds(0.949).text, '9:1');
  assert.strictEqual(Dopa.outlook.odds(0.95).text, '9割超');
  assert.strictEqual(Dopa.outlook.chanceTextOf(0.3), '3割');
  assert.strictEqual(Dopa.outlook.chanceTextOf(0.01), '1割未満');
  assert.strictEqual(Dopa.outlook.chanceTextOf(0.99), '9割超');
});

// ---------------------------------------------------------------------------
// E43・E44：view.nextFight.card と fightStarted.card
// ---------------------------------------------------------------------------
test('E43・E44：view.nextFight.card.opponent は次の fightStarted.card.opponent と同じ、card.before はスピンの直前の view.nextFight.card.odds', () => {
  let pro = 0;
  let moved = 0;
  for (const s of COLLECTED.spins) {
    const started = s.events.find((e) => e.type === 'fightStarted');
    const nf = s.view.nextFight;
    if (!started) continue;
    const where = s.mode + ' seed=' + s.seed + ' term=' + s.before.term;
    if (started.kind === 'amateur') {
      assert.strictEqual(started.card, undefined, where);
      assert.strictEqual(nf.card, null, where);
      continue;
    }
    pro += 1;
    assert.ok(nf && nf.card, where + '：nextFight.card がない');
    assert.deepStrictEqual(plain(nf.card.opponent), plain(started.card.opponent), where);
    assert.deepStrictEqual(plain(started.card.before), plain(nf.card.odds), where);
    assert.deepStrictEqual(Object.keys(started.card), ['own', 'opponent', 'odds', 'commentary', 'before'], where);
    assert.deepStrictEqual(Object.keys(nf.card), ['own', 'opponent', 'odds', 'commentary'], where);
    // opponent.strength は対戦カードの下馬評の帯の言葉
    assert.strictEqual(started.opponent.strength, started.card.odds.label, where);
    if (started.card.odds.tenths !== started.card.before.tenths) moved += 1;
  }
  assert.ok(pro >= 300, 'プロの試合が少ない: ' + pro);
  assert.ok(moved >= 30, '練習で下馬評が動いた試合が少ない: ' + moved);
});

test('E43・E44：戦力は試合力の四捨五入、下馬評は logistic(自分 − 相手)。fightStarted は本番の試合力（Dopa.bout.run に渡した値）、view は練習の前・ゾーンなし', () => {
  const run = Dopa.bout.run;
  let n = 0;
  try {
    for (const s of COLLECTED.spins.slice(0, 1200)) {
      const nb = s.before.nextBout;
      if (!s.view.nextFight || !s.view.nextFight.card) continue;
      const kindKey = s.view.nextFight.kind;
      const kind = Dopa.fight.kind(kindKey);
      const md = modeDef(s.mode);
      // view：今の能力・ゾーンなし・相手のスタイルの相性あり・本番と同じ big とラウンド数
      const ownBefore = Dopa.fight.ownPower({
        abilities: s.before.abilities, style: s.before.boxer.style, perks: s.before.perks, seniorBonus: s.before.seniorBonus,
        zoneActive: false, shift: s.before.boxer.shift, rounds: kind.rounds, big: !!kind.big, opponentStyle: nb.opponent.style,
      }).value;
      const card = s.view.nextFight.card;
      // 回10b（D-149 (2)）：下馬評だけ、自分の試合力に技の数 × config.fight.oddsPerSkill を足す（戦力の数は足さない）。
      // 技は期の終わりに覚えるので、この期の試合の技は練習の前の state と同じ
      const skillAdd = Dopa.skill.keysOf(s.before).length * config.fight.oddsPerSkill;
      assert.strictEqual(card.own.power, Math.round(ownBefore));
      assert.strictEqual(card.opponent.power, Math.round(nb.opponent.power));
      assert.deepStrictEqual(plain(card.odds), plain(Dopa.outlook.odds(Dopa.util.round(Dopa.util.logistic(ownBefore + skillAdd - nb.opponent.power, config.fight.logisticScale), 3))));
      // fightStarted：同じ手を回し直し、Dopa.bout.run に渡された両者の試合力を読む
      const started = s.events.find((e) => e.type === 'fightStarted');
      if (!started || started.kind === 'amateur') continue;
      let seen = null;
      Dopa.bout.run = function (rng, ctx) {
        seen = { own: ctx.own.power, opp: ctx.opponent.power };
        return run.apply(this, arguments);
      };
      Dopa.engine.apply(s.before, { type: 'spin' });
      Dopa.bout.run = run;
      assert.strictEqual(started.card.own.power, Math.round(seen.own));
      assert.strictEqual(started.card.opponent.power, Math.round(seen.opp));
      assert.strictEqual(started.card.odds.chance, Dopa.util.round(Dopa.util.logistic(seen.own + skillAdd - seen.opp, config.fight.logisticScale), 3));
      n += 1;
    }
  } finally {
    Dopa.bout.run = run;
  }
  assert.ok(n >= 200, n);
});

test('E43：3本の棒は攻＝パンチ力・スピード、守＝テクニック・ディフェンス、体＝スタミナ・タフネスの平均（切り捨ての整数、100で切る）', () => {
  const bar = (ab, a, b) => Math.min(100, Math.floor((ab[a] + ab[b]) / 2));
  let over = 0;
  for (const s of COLLECTED.spins) {
    const started = s.events.find((e) => e.type === 'fightStarted' && e.card);
    if (!started) continue;
    const opp = s.before.nextBout.opponent.abilities;
    assert.deepStrictEqual(plain(started.card.opponent.bars), { attack: bar(opp, 'power', 'speed'), defense: bar(opp, 'technique', 'defense'), body: bar(opp, 'stamina', 'toughness') });
    // 自分は練習のあとの能力（fightStarted の時点。試合の伸びの前）
    const nf = s.view.nextFight.card.own.bars;
    const ab = s.before.abilities;
    assert.deepStrictEqual(plain(nf), { attack: bar(ab, 'power', 'speed'), defense: bar(ab, 'technique', 'defense'), body: bar(ab, 'stamina', 'toughness') });
    for (const side of ['own', 'opponent']) for (const v of Object.values(started.card[side].bars)) assert.ok(Number.isInteger(v) && v >= 0 && v <= 100);
    if (Object.keys(opp).some((k) => opp[k] > 100)) over += 1;
  }
  // 相手の能力は100を超えてよい（棒は100で切る。PM が決めたことの21）
  assert.ok(over >= 0);
  const big = Dopa.outlook.bars({ power: 130, speed: 120, technique: 90, defense: 91, stamina: 101, toughness: 99 });
  assert.deepStrictEqual(plain(big), { attack: 100, defense: 90, body: 100 });
});

// ---------------------------------------------------------------------------
// 解説の一言（E43）と決着のあとの一言（E45）
// ---------------------------------------------------------------------------
function expectedPoint(st, card, kindKey, oppStyle, oppAbilities) {
  const tenths = card.odds.tenths;
  const skills = Dopa.skill.keysOf(st);
  const labelOf = (k) => Dopa.skill.get(k).label;
  for (const rule of cm.order) {
    if (rule === 'comeback' && tenths <= cm.comebackTenthsAtMost && skills.length) {
      const k = skills.find((x) => Dopa.skill.get(x).line === 'attack') || skills[0];
      return { key: 'comeback', text: fill(cm.points.comeback, { skill: labelOf(k) }) };
    }
    if (rule === 'matchup' && config.styleMatchup.weakTo[st.boxer.style] === oppStyle) {
      return { key: 'matchup', text: fill(cm.points.matchup, { style: Dopa.boxer.style(oppStyle).label }) };
    }
    if (rule === 'stamina' && Dopa.fight.kind(kindKey).rounds >= cm.staminaRounds) {
      const gap = Math.min(100, Math.floor(st.abilities.stamina)) - Math.min(100, Math.floor(oppAbilities.stamina));
      if (gap <= -cm.staminaGap) return { key: 'staminaLow', text: cm.points.staminaLow };
      if (gap >= cm.staminaGap) return { key: 'staminaHigh', text: cm.points.staminaHigh };
    }
    if (rule === 'bar') {
      let best = null;
      for (const name of ['attack', 'defense', 'body']) {
        const d = card.own.bars[name] - card.opponent.bars[name];
        if (!best || Math.abs(d) > Math.abs(best.d)) best = { name, d };
      }
      if (Math.abs(best.d) >= cm.barGap) {
        const key = best.name + (best.d > 0 ? 'Up' : 'Down');
        return { key, text: cm.points[key] };
      }
    }
    if (rule === 'skill' && skills.length) return { key: 'skill', text: fill(cm.points.skill, { skill: labelOf(skills[0]) }) };
    if (rule === 'odds') {
      const key = tenths >= 7 ? 'favored' : tenths <= cm.comebackTenthsAtMost ? 'tough' : 'even';
      return { key, text: cm.points[key] };
    }
  }
  return null;
}

function expectedLead(card, stakes) {
  const first = stakes[0];
  if (first && cm.lead.stakes[first.key]) {
    const vars = { odds: card.odds.text, n: first.defenses };
    if (first.key === 'promote') vars.class = Dopa.career.classDef(first.to).label;
    return fill(cm.lead.stakes[first.key], vars);
  }
  return fill(cm.lead.odds[card.odds.key], { odds: card.odds.text });
}

test('E43：解説の一言は、懸かるもの（なければ下馬評）の1文目と、config.commentary の順で最初に当たった見所の2文目（規則で決まる）', () => {
  const seen = {};
  for (const s of COLLECTED.spins) {
    const nf = s.view.nextFight;
    if (!nf || !nf.card) continue;
    const nb = s.before.nextBout.opponent;
    const point = expectedPoint(s.before, nf.card, nf.kind, nb.style, nb.abilities);
    assert.deepStrictEqual(plain(nf.card.commentary), { key: point.key, text: expectedLead(nf.card, nf.stakes) + point.text });
    seen[point.key] = (seen[point.key] || 0) + 1;
    // fightStarted の解説は練習のあとの値で、同じ規則
    const started = s.events.find((e) => e.type === 'fightStarted' && e.card);
    if (started) {
      assert.ok(Object.keys(cm.points).indexOf(started.card.commentary.key) >= 0);
      assert.ok(started.card.commentary.text.startsWith(expectedLead(started.card, started.stakes)));
    }
    // 1〜2文。内部の点数の言葉（試合力・評価）を使わない（D-068）
    const sentences = nf.card.commentary.text.split('。').filter((x) => x);
    assert.ok(sentences.length >= 1 && sentences.length <= 2, nf.card.commentary.text);
    assert.ok(!/試合力|評価/.test(nf.card.commentary.text), nf.card.commentary.text);
  }
  for (const key of ['comeback', 'matchup', 'stamina', 'bar', 'skill']) {
    const n = Object.keys(seen).filter((k) => k === key || k.startsWith(key === 'bar' ? 'attack' : key) || (key === 'bar' && /^(defense|body)/.test(k))).reduce((a, k) => a + seen[k], 0);
    assert.ok(n >= 5, key + ' の見所が少ない: ' + J(seen));
  }
});

test('E45：決着のあとの一言は upset → skill → koRound → close の順で最初に当たったもの、当たらなければ null', () => {
  const count = { upset: 0, skill: 0, koRound: 0, close: 0, none: 0 };
  for (const s of COLLECTED.spins) {
    const started = s.events.find((e) => e.type === 'fightStarted' && e.card);
    if (!started) continue;
    const fr = s.events.find((e) => e.type === 'fightResult');
    const rows = s.events.filter((e) => e.type === 'fightRound');
    const def = Dopa.fight.result(fr.result);
    const won = def.outcome === 'win';
    const lost = def.outcome === 'loss';
    const t = started.card.odds.tenths;
    const last = rows[rows.length - 1];
    const ko = KO.indexOf(fr.result) >= 0;
    let want = null;
    if (won && t <= cm.upsetWinAtMost) want = { key: 'upset', text: fill(cm.after.upsetWin, { odds: started.card.odds.text }) };
    else if (lost && t >= cm.upsetLossAtLeast) want = { key: 'upset', text: fill(cm.after.upsetLoss, { odds: started.card.odds.text }) };
    else if (won && ko && last.happenings.some((h) => h.key === 'skill' && h.side === 'own')) {
      const h = last.happenings.find((x) => x.key === 'skill' && x.side === 'own');
      want = { key: 'skill', text: fill(cm.after.skill, { skill: Dopa.skill.get(h.skill).label }) };
    } else if (ko) want = { key: 'koRound', text: fill(won ? cm.after.koWin : cm.after.koLoss, { n: last.round, opponent: started.opponent.name }) };
    else {
      const own = rows.filter((r) => r.winner === 'own').length;
      const opp = rows.filter((r) => r.winner === 'opponent').length;
      if (Math.abs(own - opp) <= cm.closeRoundsAtMost) want = { key: 'close', text: won ? cm.after.closeWin : lost ? cm.after.closeLoss : cm.after.closeDraw };
    }
    assert.deepStrictEqual(fr.comment === null ? null : plain(fr.comment), want, s.mode + ' seed=' + s.seed + ' term=' + s.before.term);
    count[want ? want.key : 'none'] += 1;
    // fightResult のいちばん後ろ（beforeFight の後ろ）
    const keys = Object.keys(fr);
    assert.strictEqual(keys[keys.length - 1], 'comment');
  }
  for (const key of Object.keys(count)) assert.ok(count[key] >= 5, key + ' が少ない: ' + J(count));
  // アマの大会と試合のない期の fightResult には comment がない
  for (const s of COLLECTED.spins) {
    const fr = s.events.find((e) => e.type === 'fightResult');
    if (fr && !fr.record) assert.ok(!('comment' in fr));
  }
});

test('解説と一言は同じ state で同じ。view を何回呼んでも乱数の位置と state は変わらない', () => {
  for (const s of COLLECTED.spins.slice(0, 400)) {
    const before = J(s.before);
    const a = Dopa.engine.view(s.before);
    const b = Dopa.engine.view(s.before);
    assert.strictEqual(J(a.nextFight), J(b.nextFight));
    assert.strictEqual(J(s.before), before);
    const again = Dopa.engine.apply(s.before, { type: 'spin' });
    assert.strictEqual(J(again.events), J(s.events));
    assert.strictEqual(again.state.rng, s.after.rng);
  }
});

// ---------------------------------------------------------------------------
// E46：王者の選択・勧告・挑戦の声の見込みの言い方
// ---------------------------------------------------------------------------
test('E46：勧告の current.chanceText は current.chance の1割刻みの言い方、挑戦の声の current.odds は基準の相手との下馬評（名前なし）', () => {
  let advice = 0;
  let challenge = 0;
  for (const s of COLLECTED.others) {
    if (s.before.phase === 'advice') {
      advice += 1;
      assert.strictEqual(s.view.current.chanceText, Dopa.outlook.chanceTextOf(s.view.current.chance));
    }
    if (s.before.phase === 'promote' && s.view.current.kind === 'challenge') {
      challenge += 1;
      const od = s.view.current.odds;
      const kindKey = Dopa.career.titleDef(s.view.current.title).fight;
      // D-150（M6 の回10c）：対戦カードと同じく、下馬評に技の数 × config.fight.oddsPerSkill を足す
      const skillAdd = Dopa.skill.keysOf(s.before).length * config.fight.oddsPerSkill;
      assert.deepStrictEqual(plain(od), plain(Dopa.outlook.odds(Dopa.outlook.winChance(Dopa.outlook.fightDiff(s.before, kindKey, modeDef(s.mode)) + skillAdd))));
      assert.ok(!('name' in od));
    }
    if (s.before.phase === 'promote' && s.view.current.kind !== 'challenge') assert.ok(!('odds' in s.view.current));
  }
  assert.ok(advice >= 10 && challenge >= 10, advice + '/' + challenge);
});

// ---------------------------------------------------------------------------
// E47：帯の札と目標
// ---------------------------------------------------------------------------
test('E47：career.badge は王者「王者」・ランカー「ランカー」・ほかは null、goal の exempt（免除の言い方）と comeback（再起戦の残り）', () => {
  let champ = 0;
  let ranked = 0;
  let exempt = 0;
  let comeback = 0;
  for (const s of COLLECTED.spins.concat(COLLECTED.others)) {
    const v = s.view;
    if (!v.career) continue;
    const c = s.before.career;
    const want = c.title ? { key: 'champion', label: o.badgeLabels.champion } : c.ranked ? { key: 'ranked', label: o.badgeLabels.ranked } : null;
    assert.deepStrictEqual(v.career.badge ? plain(v.career.badge) : null, want);
    if (want && want.key === 'champion') champ += 1;
    if (want && want.key === 'ranked') ranked += 1;
    if (!v.goal) continue;
    if (v.goal.key === 'proTest') {
      assert.strictEqual(v.goal.exempt, !!c.license);
      assert.strictEqual(v.goal.label, c.license ? o.goalLabels.proTestExempt : o.goalLabels.proTest);
      if (c.license) exempt += 1;
    } else assert.strictEqual(v.goal.exempt, false);
    if ((c.comebackLeft || 0) > 0 && !c.title) {
      assert.deepStrictEqual(plain(v.goal.comeback), { left: c.comebackLeft });
      comeback += 1;
    } else assert.strictEqual(v.goal.comeback, null);
  }
  assert.ok(champ >= 10 && ranked >= 10 && exempt >= 5 && comeback >= 3, [champ, ranked, exempt, comeback].join('/'));
});

// ---------------------------------------------------------------------------
// E39・E40：警告の出し方（M6。D-144 (11)）
// ---------------------------------------------------------------------------
test('E39 hopeless：見込みの細い期が2期続いたときだけ。王座戦が決まった期・2連勝以上・プロの最初の4期には出さない', () => {
  let shown = 0;
  let quiet = 0;
  for (const s of COLLECTED.spins) {
    const c = s.before.career;
    const has = s.view.danger.items.some((x) => x.key === 'hopeless');
    const proTerm = s.before.history.terms.filter((r) => r.classKey !== 'highschool').length + 1;
    const want =
      c.classKey !== 'highschool' && !c.title && !c.nextFight && (c.lowHopeTerms || 0) >= o.hopelessWarnTerms && c.streak < o.hopelessQuietStreak && proTerm > o.hopelessQuietProTerms;
    assert.strictEqual(has, want, s.mode + ' seed=' + s.seed + ' term=' + s.before.term);
    if (has) shown += 1;
    if (!has && (c.lowHopeTerms || 0) >= 1 && c.classKey !== 'highschool' && !c.title) quiet += 1;
    if (c.nextFight) assert.ok(!has, '王座戦が決まった期に出た');
  }
  assert.ok(shown >= 20 && quiet >= 20, shown + '/' + quiet);
});

test('E39 declining・E40 declined：前の期に劣化で能力が実際に下がったときだけ（declining はピークからの下がりも要る）', () => {
  let recapDeclined = 0;
  let agingNoDrop = 0;
  for (const s of COLLECTED.spins) {
    const st = s.before;
    if (!s.view.recap) continue;
    const row = st.history.terms[st.history.terms.length - 1];
    const decline = Dopa.aging.decline(row.age, modeDef(s.mode));
    const dropped = !!decline && Object.keys(decline).some((k) => Math.floor(st.abilities[k]) < Math.floor(st.prevAbilities[k]));
    assert.strictEqual(s.view.recap.events.some((e) => e.key === 'declined'), dropped, 'seed=' + s.seed + ' term=' + st.term);
    const warn = s.view.danger.items.some((x) => x.key === 'declining');
    assert.strictEqual(warn, dropped && st.peakTotal - Dopa.util.total(st.abilities) >= o.declineWarn);
    if (dropped) recapDeclined += 1;
    if (decline && !dropped) agingNoDrop += 1;
    // ピークからの下がりを足りるようにした写しでも、出るのは実際に下がった期だけ
    const copy = plain(st);
    copy.peakTotal = Dopa.util.total(copy.abilities) + o.declineWarn + 1;
    assert.strictEqual(Dopa.engine.view(copy).danger.items.some((x) => x.key === 'declining'), dropped, 'seed=' + s.seed + ' term=' + st.term);
  }
  assert.ok(recapDeclined >= 20, recapDeclined);
  assert.ok(agingNoDrop >= 1, '劣化の年齢でも下がらなかった期がない（毎期出る形に戻っていないか）: ' + agingNoDrop);
});

test('E39 injuryRisk：しきい値はモード別（config.outlook.injuryRiskAtByMode）', () => {
  for (const s of COLLECTED.spins) {
    const md = modeDef(s.mode);
    const has = s.view.danger.items.some((x) => x.key === 'injuryRisk');
    assert.strictEqual(has, Dopa.outlook.injuryRiskValue(s.before, md, s.view.condition) >= o.injuryRiskAtByMode[s.mode]);
  }
  assert.strictEqual(Dopa.outlook.injuryRiskAt('normal'), o.injuryRiskAtByMode.normal);
  assert.strictEqual(Dopa.outlook.injuryRiskAt(modeDef('veryEasy')), o.injuryRiskAtByMode.veryEasy);
  // 古いキー easy は接待に読み替える
  assert.strictEqual(Dopa.outlook.injuryRiskAt('easy'), o.injuryRiskAtByMode.veryEasy);
});

// ---------------------------------------------------------------------------
// Dopa.sim の行（I20・I21・I23 の測りに使う。docs/api.md 7節 M6-9）
// ---------------------------------------------------------------------------
test('Dopa.sim：行の odds はプロの試合ごとの [種類, tenths, chance, 勝ち負けの印]、warnings は watch のときだけ。watch で結果は変わらない', () => {
  for (const seed of [3, 4, 5]) {
    const a = Dopa.sim.playOne({ seed, mode: seed % 2 ? 'normal' : 'veryEasy' });
    const b = Dopa.sim.playOne({ seed, mode: seed % 2 ? 'normal' : 'veryEasy', watch: true });
    assert.strictEqual(a.warnings, null);
    assert.ok(b.warnings && b.warnings.terms === b.spins, J(b.warnings) + ' spins=' + b.spins);
    const strip = (r) => J(Object.assign({}, r, { warnings: null }));
    assert.strictEqual(strip(a), strip(b));
    assert.strictEqual(a.odds.length, a.proFights);
    for (const x of a.odds) {
      assert.ok(Dopa.fight.kind(x[0]) && x[0] !== 'amaLocal');
      assert.strictEqual(x[1], Dopa.outlook.tenthsOf(x[2]));
      assert.ok(['win', 'loss', 'draw'].indexOf(x[3]) >= 0);
    }
  }
});
