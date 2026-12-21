'use strict';
// M6 の T-605「必殺技を覚える」のテスト。
// 企画書10.5節、docs/api.md 6節 skillGained・7節 M6-7・E42・8節。D-144 (6)「系統に合わせた確率」。
// docs/backlog.md M6 の T-605 の完了条件1〜4・7：系統ごとに1つ・3つまで、「超」の上がり、覚える抽選が本の乱数を動かさない、
// 1試合の上限（tests/engine/bout.test.js にもある）、古い記録・古い state、イベント・view・結果カード・保存の記録の形。

const test = require('node:test');
const assert = require('node:assert');
const { loadEngine } = require('../helpers/engine.js');
const skillEffect = require('../helpers/skill-effect.js');

const Dopa = loadEngine();
const config = Dopa.config;
const J = (value) => JSON.stringify(value);
const plain = (v) => JSON.parse(J(v));
const MODES = ['normal', 'veryEasy'];
const STYLES = ['fighter', 'boxer', 'boxerFighter'];
const LINES = ['attack', 'guard', 'mental'];
const lineOf = (key) => Dopa.skill.get(key).line;

// 通しプレイ。back と quit は使わない。勧告は seed で受ける・断るを分ける（断ると背水の陣の抽選がある）
function play(D, seed, mode, onStep) {
  const pick = D.rng.create((seed * 2654435761) >>> 0);
  let st = D.engine.create({ seed, mode, saved: [] });
  let steps = 0;
  while (st.phase !== 'result') {
    steps += 1;
    if (steps > 4000) throw new Error('終わらない（seed=' + seed + '）');
    const usable = D.engine.actions(st).filter((a) => a.type !== 'back' && a.type !== 'quit');
    let action;
    if (st.phase === 'mode') action = { type: 'chooseMode', mode };
    else if (st.phase === 'create') action = { type: 'createBoxer', name: '技' + seed, style: STYLES[seed % 3] };
    else if (st.phase === 'advice') action = { type: 'answer', yes: seed % 3 === 0 };
    else action = usable[pick.int(usable.length)];
    const out = D.engine.apply(st, action);
    assert.ok(!out.events.some((e) => e.type === 'rejected'), 'はじかれた ' + st.phase + ' / ' + action.type);
    if (onStep) onStep(st, action, out);
    st = out.state;
  }
  return st;
}

let cache = null;
function collect() {
  if (cache) return cache;
  const steps = [];
  const finals = [];
  for (const mode of MODES) {
    for (let seed = 1; seed <= 80; seed += 1) {
      const fin = play(Dopa, seed, mode, (before, action, out) => steps.push({ mode, seed, before, action, out }));
      finals.push({ mode, seed, st: fin });
    }
  }
  cache = { steps, finals };
  return cache;
}

// ---------------------------------------------------------------------------
// config
// ---------------------------------------------------------------------------

test('config：11の技に note と learn（攻撃・守りは元の能力と下限、メンタルは出来事）。「超」は元の技と同じ系統・同じ元の能力で下限が上', () => {
  assert.strictEqual(config.skills.length, 11);
  assert.deepStrictEqual(plain(config.skillLines), [
    { key: 'attack', label: '攻撃' },
    { key: 'guard', label: '守り' },
    { key: 'mental', label: 'メンタル' },
  ]);
  const events = ['streak', 'koComeback', 'refused'];
  for (const s of config.skills) {
    assert.ok(typeof s.note === 'string' && s.note.length > 0, s.key);
    // 説明は内部の点数の言葉を使わない（D-068）
    assert.ok(!/試合力|評価/.test(s.note), s.key + ' ' + s.note);
    assert.ok(s.learn && s.learn.weight > 0, s.key);
    if (s.line === 'mental') {
      assert.ok(events.indexOf(s.learn.event) >= 0, s.key);
      assert.ok(!s.learn.abilities, s.key);
    } else {
      assert.ok(Array.isArray(s.learn.abilities) && s.learn.abilities.length >= 1, s.key);
      for (const k of s.learn.abilities) assert.ok(config.abilityKeys.indexOf(k) >= 0, s.key + ' ' + k);
      assert.ok(s.learn.min > 0 && s.learn.min <= config.abilityCap, s.key);
    }
    if (s.upgradeOf) {
      const base = Dopa.skill.get(s.upgradeOf);
      assert.strictEqual(base.line, s.line, s.key);
      assert.deepStrictEqual(plain(base.learn.abilities), plain(s.learn.abilities), s.key);
      assert.ok(s.learn.min > base.learn.min, s.key);
    }
  }
  // メンタルの出来事はそれぞれ1つの技に当たる（企画書10.5節の表）
  for (const e of events) assert.strictEqual(config.skills.filter((s) => s.learn.event === e).length, 1, e);
  const sl = config.skillLearn;
  for (const line of LINES) assert.ok(sl.lineRates[line] > 0 && sl.lineRates[line] <= 1, line);
  for (const band of Object.keys(config.ceilings.rates)) assert.ok(sl.bandRates[band] > 0, band);
  // 得意な能力ほど当たりやすい（帯の係数が 得意 > ふつう > 苦手寄り > 苦手）
  assert.ok(sl.bandRates.strong > sl.bandRates.normal && sl.bandRates.normal > sl.bandRates.weakish && sl.bandRates.weakish > sl.bandRates.weak);
  assert.ok(Number.isInteger(sl.streakAt) && sl.streakAt >= 2);
});

test('特殊能力の説明（鉄の顎・一発屋・大振り）は、ダウンの起きやすさにかかる今の形の言い方（KO負けの確率と言わない）', () => {
  for (const key of ['ironChin', 'oneShot', 'wildSwing']) {
    const def = Dopa.perk.get(key);
    assert.ok(/ダウン/.test(def.note), key + ' ' + def.note);
    assert.ok(!/KO/.test(def.note), key + ' ' + def.note);
  }
});

// ---------------------------------------------------------------------------
// 通しプレイ
// ---------------------------------------------------------------------------

test('系統ごとに1つ・3つまで。覚えた技は消えず、替わるのは「超」に上がるときだけ（同じ位置で元の技を置き換える）', () => {
  let grew = 0;
  for (const s of collect().steps) {
    const a = (s.before.boxer && s.before.boxer.skills) || [];
    const b = (s.out.state.boxer && s.out.state.boxer.skills) || [];
    assert.ok(b.length <= 3, J(b));
    const lines = b.map(lineOf);
    assert.strictEqual(new Set(lines).size, lines.length, '同じ系統が2つ ' + J(b));
    assert.ok(b.length >= a.length, J({ a, b }));
    a.forEach((k, i) => {
      if (b[i] === k) return;
      assert.strictEqual(Dopa.skill.get(b[i]).upgradeOf, k, J({ a, b }));
    });
    if (b.length > a.length) grew += 1;
  }
  assert.ok(grew > 100, grew);
});

test('skillGained：形は { type, skill, label, line, lineLabel, from }。プロの期のスピンにだけ出て、state.boxer.skills の増えと一致する', () => {
  let n = 0;
  let upgraded = 0;
  for (const s of collect().steps) {
    const gained = s.out.events.filter((e) => e.type === 'skillGained');
    const a = (s.before.boxer && s.before.boxer.skills) || [];
    const b = (s.out.state.boxer && s.out.state.boxer.skills) || [];
    if (!gained.length) {
      assert.deepStrictEqual(plain(b), plain(a), s.mode + ':' + s.seed);
      continue;
    }
    assert.strictEqual(s.action.type, 'spin');
    assert.notStrictEqual(s.before.career.classKey, 'highschool', 'プロの期だけ');
    assert.ok(gained.length <= 3);
    for (const e of gained) {
      assert.deepStrictEqual(plain(Object.keys(e)), ['type', 'skill', 'label', 'line', 'lineLabel', 'from']);
      const def = Dopa.skill.get(e.skill);
      assert.strictEqual(e.label, def.label);
      assert.strictEqual(e.line, def.line);
      assert.strictEqual(e.lineLabel, Dopa.skill.lineLabel(def.line));
      assert.ok(b.indexOf(e.skill) >= 0);
      if (e.from === null) {
        assert.ok(a.every((k) => lineOf(k) !== e.line), '空いている系統だけ ' + J({ a, e }));
        assert.strictEqual(def.upgradeOf, null);
      } else {
        assert.strictEqual(def.upgradeOf, e.from);
        assert.ok(a.indexOf(e.from) >= 0 && b.indexOf(e.from) < 0);
        upgraded += 1;
      }
      n += 1;
    }
    // 系統の順（config.skillLines）に並ぶ
    const idx = gained.map((e) => LINES.indexOf(e.line));
    assert.deepStrictEqual(idx, idx.slice().sort());
  }
  assert.ok(n > 200 && upgraded > 5, J({ n, upgraded }));
});

test('skillGained の位置：期の終わりの劣化（declined）のあと、節目の進み（promoted・challengeOffered・adviceOffered など）の前', () => {
  const after = ['fightResult', 'injury', 'declined', 'reelStopped', 'growthDetail'];
  const before = ['promoted', 'challengeOffered', 'adviceOffered', 'titleChoice', 'rankAnnounced', 'perkGained', 'perkOvercome', 'perkInherited'];
  let n = 0;
  for (const s of collect().steps) {
    const ev = s.out.events;
    const first = ev.findIndex((e) => e.type === 'skillGained');
    if (first < 0) continue;
    const last = ev.length - 1 - ev.slice().reverse().findIndex((e) => e.type === 'skillGained');
    ev.forEach((e, i) => {
      if (after.indexOf(e.type) >= 0) assert.ok(i < first, e.type + ' ' + J(ev.map((x) => x.type)));
      // 練習のリールで覚える特殊能力（perkGained の from: reel）と、試合で王座を獲った節目（titleWon のあとの perkGained・
      // perkOvercome・perkInherited。from: titleWin）は、期の終わりより前のところなので数えない
      const atFight = i < first && ev.slice(0, i).some((x) => x.type === 'titleWon');
      if (before.indexOf(e.type) >= 0 && !(e.type === 'perkGained' && e.from === 'reel') && !atFight) assert.ok(i > last, e.type + ' ' + J(ev.map((x) => x.type)));
    });
    for (let i = first; i <= last; i += 1) assert.strictEqual(ev[i].type, 'skillGained');
    n += 1;
  }
  assert.ok(n > 100, n);
});

test('メンタルの技は、その期に出来事（連勝が streakAt に達した・KO 負けの次の試合に勝った・勧告を断った）があったときだけ覚える', () => {
  const sl = config.skillLearn;
  let n = 0;
  const seen = {};
  for (const s of collect().steps) {
    const got = s.out.events.filter((e) => e.type === 'skillGained' && e.line === 'mental');
    if (!got.length) continue;
    const fr = s.out.events.find((e) => e.type === 'fightResult' && e.result !== 'noFight');
    const won = !!fr && /Win$/.test(fr.result);
    const lr = s.before.career.lastResults;
    const prev = lr.length ? lr[lr.length - 1] : null;
    const evs = [];
    if (won && fr.streak === sl.streakAt) evs.push('streak');
    if (won && prev && sl.koLosses.indexOf(prev) >= 0) evs.push('koComeback');
    if ((s.before.career.skillEvents || []).indexOf('refused') >= 0) evs.push('refused');
    for (const e of got) {
      const def = Dopa.skill.get(e.skill);
      assert.ok(evs.indexOf(def.learn.event) >= 0, s.mode + ':' + s.seed + ' ' + e.skill + ' ' + J(evs));
      seen[e.skill] = true;
      n += 1;
    }
  }
  assert.ok(n > 30, n);
  // 勧告を断る遊び方を混ぜているので、3つとも出る
  assert.deepStrictEqual(Object.keys(seen).sort(), ['lastStand', 'phoenix', 'rising']);
});

test('勧告を断ったことは state.career.skillEvents に控え、次のプロの期の終わりの抽選のあとで消す', () => {
  let noted = 0;
  let cleared = 0;
  for (const s of collect().steps) {
    if (s.out.events.some((e) => e.type === 'adviceRefused')) {
      if (s.out.state.ending) continue;
      assert.deepStrictEqual(plain(s.out.state.career.skillEvents), ['refused']);
      noted += 1;
    }
    // その期の途中で引退した手（ドクターストップ。期の終わりの抽選がない）は数えない。上の「控える」側の ending と同じ。
    // 回10b の値で、勧告を断った次の期にドクターストップになるシード（通常の29）が初めて出た
    if (s.action.type === 'spin' && s.before.career && s.before.career.skillEvents && s.out.state.career && !s.out.state.ending) {
      assert.ok(!('skillEvents' in s.out.state.career) || s.out.events.some((e) => e.type === 'adviceRefused'), J(s.out.state.career.skillEvents));
      cleared += 1;
    }
  }
  assert.ok(noted > 10 && cleared > 10, J({ noted, cleared }));
});

test('E42：view.skills は持っている技（覚えた順）の { key, label, line, lineLabel, note }。結果カードの skills と保存の記録の skills', () => {
  for (const s of collect().steps.filter((x, i) => i % 7 === 0)) {
    const st = s.out.state;
    const v = Dopa.engine.view(st);
    const keys = (st.boxer && st.boxer.skills) || [];
    assert.deepStrictEqual(plain(v.skills.map((x) => x.key)), plain(keys));
    for (const x of v.skills) {
      assert.deepStrictEqual(plain(Object.keys(x)), ['key', 'label', 'line', 'lineLabel', 'note']);
      const def = Dopa.skill.get(x.key);
      assert.strictEqual(x.label, def.label);
      assert.strictEqual(x.note, def.note);
      assert.strictEqual(x.lineLabel, Dopa.skill.lineLabel(def.line));
    }
  }
  let withSkills = 0;
  for (const f of collect().finals) {
    const keys = f.st.boxer.skills;
    assert.deepStrictEqual(plain(f.st.result.skills.map((x) => x.key)), plain(keys));
    for (const x of f.st.result.skills) {
      assert.deepStrictEqual(plain(Object.keys(x)), ['key', 'label', 'line']);
      assert.strictEqual(x.label, Dopa.skill.get(x.key).label);
    }
    assert.deepStrictEqual(plain(Dopa.engine.view(f.st).result.skills), plain(f.st.result.skills));
    const rec = Dopa.save.toRecord(f.st);
    if (rec) {
      assert.deepStrictEqual(plain(rec.skills), plain(keys));
      assert.deepStrictEqual(plain(Dopa.skill.keysOfRecord(rec)), plain(keys));
      // 保存の文字列を通しても同じ
      assert.deepStrictEqual(plain(Dopa.save.parse(Dopa.save.serialize([rec])).records[0].skills), plain(keys));
    }
    if (keys.length) withSkills += 1;
  }
  assert.ok(withSkills > 80, withSkills);
});

// ---------------------------------------------------------------------------
// 乱数
// ---------------------------------------------------------------------------

test('覚える抽選は本の乱数を動かさない：抽選を何もしない形に替えても、スピンのあとの state.rng とほかのイベントは同じ', () => {
  const Plain = loadEngine();
  const NoDraw = loadEngine();
  NoDraw.skill.draw = function () {
    return [];
  };
  let n = 0;
  let differ = 0;
  for (const s of collect().steps) {
    if (s.action.type !== 'spin' || s.before.career.classKey === 'highschool') continue;
    if ((n += 1) % 3) continue;
    const a = Plain.engine.apply(s.before, s.action);
    const b = NoDraw.engine.apply(s.before, s.action);
    assert.strictEqual(a.state.rng, b.state.rng, s.mode + ':' + s.seed);
    const strip = (ev) => J(ev.filter((e) => e.type !== 'skillGained'));
    assert.strictEqual(strip(a.events), strip(b.events), s.mode + ':' + s.seed);
    if (a.events.some((e) => e.type === 'skillGained')) differ += 1;
  }
  assert.ok(n > 1000 && differ > 50, J({ n, differ }));
});

test('覚える抽選の別の流れは、シードと期の数だけで決まる（同じ state なら同じ結果、view を何回呼んでも乱数の位置は同じ）', () => {
  const a = Dopa.skill.rngFor(123, 10);
  const b = Dopa.skill.rngFor(123, 10);
  const c = Dopa.skill.rngFor(123, 11);
  const xa = [a.next(), a.next()];
  assert.deepStrictEqual([b.next(), b.next()], xa);
  assert.notDeepStrictEqual([c.next(), c.next()], xa);
  // 同じ state から2回スピンしても同じ
  const s = collect().steps.find((x) => x.action.type === 'spin' && x.out.events.some((e) => e.type === 'skillGained'));
  const r1 = Dopa.engine.apply(s.before, s.action);
  const r2 = Dopa.engine.apply(s.before, s.action);
  assert.strictEqual(J(r1), J(r2));
  const rng = s.before.rng;
  Dopa.engine.view(s.before);
  Dopa.engine.view(s.before);
  assert.strictEqual(s.before.rng, rng);
});

// ---------------------------------------------------------------------------
// 抽選の決まり（state を組んで直接回す）
// ---------------------------------------------------------------------------

// プロの期の state を1つ取り、能力と技を差し替える
function proState(D, style, abilities, skills) {
  const s = collect().steps.find((x) => x.action.type === 'spin' && x.before.career.classKey !== 'highschool' && x.before.boxer.style === style);
  const st = JSON.parse(J(s.before));
  for (const k of D.config.abilityKeys) st.abilities[k] = abilities[k] !== undefined ? abilities[k] : 40;
  st.boxer.skills = skills.slice();
  delete st.career.skillEvents;
  return st;
}

test('「超」：高速パンチを持っていて、スピードが上の段のしきい値以上なら、攻撃の抽選に当たると超高速パンチに替わる。しきい値の手前では替わらない', () => {
  const D = loadEngine();
  D.config.skillLearn.lineRates = { attack: 1, guard: 0, mental: 0 };
  D.config.skillLearn.upgradeRate = 10;
  const up = D.skill.get('rapidPlus').learn.min;
  for (let term = 0; term < 20; term += 1) {
    const st = proState(D, 'boxer', { speed: up + 5 }, ['rapid']);
    st.term = term;
    const got = D.skill.draw(st, []);
    assert.deepStrictEqual(plain(got), [{ skill: 'rapidPlus', from: 'rapid' }]);
    assert.deepStrictEqual(plain(st.boxer.skills), ['rapidPlus']);
    const low = proState(D, 'boxer', { speed: up - 1 }, ['rapid']);
    low.term = term;
    assert.deepStrictEqual(plain(D.skill.draw(low, [])), []);
    assert.deepStrictEqual(plain(low.boxer.skills), ['rapid']);
    // 上の段の技（超高速パンチ）にはもう上がない
    const top = proState(D, 'boxer', { speed: 99 }, ['rapidPlus']);
    top.term = term;
    assert.deepStrictEqual(plain(D.skill.draw(top, [])), []);
  }
});

test('空いている攻撃・守り：元の能力が下限以上の技だけが候補。下限の手前なら当たる率が1でも覚えない。1つ持っている系統は別の技に替えない', () => {
  const D = loadEngine();
  D.config.skillLearn.lineRates = { attack: 1, guard: 1, mental: 1 };
  D.config.skillLearn.abilityTerm = { atMin: 1, perPoint: 0, max: 1 };
  D.config.skillLearn.bandRates = { strong: 1, normal: 1, weakish: 1, weak: 1 };
  const min = (k) => D.skill.get(k).learn.min;
  // 何も下限に届かない
  const none = proState(D, 'fighter', {}, []);
  assert.deepStrictEqual(plain(D.skill.draw(none, [])), []);
  // パンチ力だけ届く → 攻撃はフルスイング。守りは候補なし
  const pw = proState(D, 'fighter', { power: min('fullSwing') }, []);
  assert.deepStrictEqual(plain(D.skill.draw(pw, [])), [{ skill: 'fullSwing', from: null }]);
  // タフネスだけ届く → 守りは超タフネス
  const tg = proState(D, 'fighter', { toughness: min('superTough') }, []);
  assert.deepStrictEqual(plain(D.skill.draw(tg, [])), [{ skill: 'superTough', from: null }]);
  // 軽快ステップはスピードとディフェンスがともに下限以上
  const one = proState(D, 'boxer', { speed: 99, defense: min('lightStep') - 1 }, ['rapid']);
  assert.ok(!D.skill.draw(one, []).some((g) => g.skill === 'lightStep'));
  // 守りを持っていれば、ほかの守りの技の候補があっても替えない
  const keep = proState(D, 'boxer', { defense: 99, toughness: 99, speed: 99 }, ['ironWall']);
  const got = D.skill.draw(keep, []);
  assert.ok(!got.some((g) => g.from === null && D.skill.get(g.skill).line === 'guard'), J(got));
  assert.ok(keep.boxer.skills.indexOf('ironWall') >= 0);
});

test('得意な能力ほど・能力が高いほど当たりやすい（帯の係数と能力の項）', () => {
  const D = loadEngine();
  D.config.skillLearn.lineRates = { attack: 0.1, guard: 0, mental: 0 };
  const rate = (style, value) => {
    let hit = 0;
    for (let term = 0; term < 3000; term += 1) {
      const st = proState(D, style, { power: value }, []);
      st.seed = 7;
      st.term = term;
      if (D.skill.draw(st, []).length) hit += 1;
    }
    return hit / 3000;
  };
  const min = D.skill.get('fullSwing').learn.min;
  // パンチ力はファイターの得意、ボクサーの苦手
  assert.ok(rate('fighter', min + 10) > rate('boxer', min + 10) * 2, '帯の係数');
  assert.ok(rate('fighter', min + 15) > rate('fighter', min) * 1.5, '能力の項');
});

test('メンタル：出来事のない期は抽選しない。出来事に当たる技だけが候補', () => {
  const D = loadEngine();
  D.config.skillLearn.lineRates = { attack: 0, guard: 0, mental: 1 };
  const st0 = proState(D, 'fighter', {}, []);
  assert.deepStrictEqual(plain(D.skill.draw(st0, [])), []);
  for (const [ev, key] of [['streak', 'rising'], ['koComeback', 'phoenix'], ['refused', 'lastStand']]) {
    const st = proState(D, 'fighter', {}, []);
    assert.deepStrictEqual(plain(D.skill.draw(st, [ev])), [{ skill: key, from: null }], ev);
  }
  // メンタルを持っていれば、出来事があっても増えない（3つまで・系統ごとに1つ）
  const full = proState(D, 'fighter', {}, ['fullSwing', 'ironWall', 'rising']);
  assert.deepStrictEqual(plain(D.skill.draw(full, ['koComeback', 'refused'])), []);
  assert.deepStrictEqual(plain(full.boxer.skills), ['fullSwing', 'ironWall', 'rising']);
});

test('eventsOf：連勝がちょうど streakAt になった勝ち、KO・TKO 負けの次の勝ち、控えた勧告の断り', () => {
  const sl = config.skillLearn;
  const st = { career: { streak: sl.streakAt } };
  assert.deepStrictEqual(plain(Dopa.skill.eventsOf(st, 'decisionWin', 'decisionWin')), ['streak']);
  assert.deepStrictEqual(plain(Dopa.skill.eventsOf({ career: { streak: sl.streakAt + 1 } }, 'koWin', 'koWin')), []);
  assert.deepStrictEqual(plain(Dopa.skill.eventsOf({ career: { streak: 1 } }, 'koWin', 'tkoLoss')), ['koComeback']);
  assert.deepStrictEqual(plain(Dopa.skill.eventsOf({ career: { streak: 0 } }, 'decisionLoss', 'koLoss')), []);
  assert.deepStrictEqual(plain(Dopa.skill.eventsOf({ career: { streak: 0, skillEvents: ['refused'] } }, null, null)), ['refused']);
});

// ---------------------------------------------------------------------------
// 古い state・古い記録
// ---------------------------------------------------------------------------

test('古い state（state.boxer.skills がない）でも view.skills は []、スピンでき、プロの期の終わりから技を覚えられる', () => {
  let n = 0;
  for (const s of collect().steps.filter((x) => x.action.type === 'spin' && x.before.career.classKey !== 'highschool').slice(0, 300)) {
    const st = JSON.parse(J(s.before));
    delete st.boxer.skills;
    assert.deepStrictEqual(plain(Dopa.engine.view(st).skills), []);
    const out = Dopa.engine.apply(st, s.action);
    assert.ok(!out.events.some((e) => e.type === 'rejected'));
    assert.ok(Array.isArray(out.state.boxer.skills) || !out.events.some((e) => e.type === 'skillGained'));
    n += 1;
  }
  assert.ok(n >= 100, n);
});

test('古い記録（skills のない保存の記録）は [] と読み、isValid・summary・先輩選択が動く', () => {
  const f = collect().finals.find((x) => Dopa.save.toRecord(x.st) && x.st.boxer.skills.length);
  const rec = Dopa.save.toRecord(f.st);
  const old = JSON.parse(J(rec));
  delete old.skills;
  assert.deepStrictEqual(plain(Dopa.skill.keysOfRecord(old)), []);
  assert.deepStrictEqual(plain(Dopa.skill.keysOfRecord({ skills: 'x' })), []);
  assert.deepStrictEqual(plain(Dopa.skill.keysOfRecord({ skills: ['rapid', 'nope', 3] })), ['rapid']);
  assert.ok(Dopa.save.isValid(old));
  assert.strictEqual(Dopa.save.parse(Dopa.save.serialize([old, rec])).records.length, 2);
  assert.strictEqual(Dopa.save.summary([old, rec]).count, 2);
  // 古い記録を先輩に選べる state を作れる
  const st = Dopa.engine.create({ seed: 5, mode: 'normal', saved: [old] });
  assert.ok(st);
});

// ---------------------------------------------------------------------------
// 効き（I22 の道具。数の合否は tools/sim.mjs）
// ---------------------------------------------------------------------------

test('技の効きの測り（tests/helpers/skill-effect.js）：技を外した同じ試合と比べ、技なしは差0、技ありは発動が数えられる', () => {
  const none = skillEffect.effect(Dopa, [], { n: 200 });
  assert.strictEqual(none.gain, 0);
  assert.strictEqual(none.uses, 0);
  const counter = skillEffect.effect(Dopa, ['counter', 'lightStep', 'rising'], { n: 600 });
  assert.ok(counter.gain > 0 && counter.uses > 0, J(counter));
  assert.strictEqual(skillEffect.triples(Dopa).length, 5 * 3 * 3);
});
