'use strict';
// M2 で画面のために足した値（T-202。docs/api.md 3節・7節の ★、D-052）のテスト。
//
// E1 view.choices（titleChoice）の winChance・strength
// E2 view.current（advice）の hopeless・refuseTrainingRate・leavesIfRefused
// E3 Dopa.engine.seniorBonus(state, ids) と view.seniorBonus
// E4 view.condition
// E5 Dopa.engine.suggestName(state, n)
//
// どれも「足すだけ」：値を作るのに乱数を引かず、state も state.rng も変えない。

const test = require('node:test');
const assert = require('node:assert');
const { loadEngine } = require('../helpers/engine.js');

const Dopa = loadEngine();
const config = Dopa.config;
const J = (value) => JSON.stringify(value);

// どの画面でも必ず1つ操作を出して、引退まで進める。visit(st, view) は操作の前に毎回呼ぶ。
// choose(st, actions) が操作を返せばそれを使う（返さなければ先頭の操作）
function play(seed, options) {
  const o = options || {};
  let st = Dopa.engine.create({ seed, mode: o.mode || 'normal', saved: o.saved });
  let guard = 0;
  while (st.phase !== 'result') {
    guard += 1;
    if (guard > 4000) throw new Error('終わらない（seed=' + seed + '）');
    const view = Dopa.engine.view(st);
    if (o.visit && o.visit(st, view) === 'stop') return st;
    const actions = Dopa.engine.actions(st).filter((a) => a.type !== 'back' && a.type !== 'quit');
    let action = o.choose ? o.choose(st, actions) : null;
    if (!action) action = st.phase === 'mode' ? { type: 'chooseMode', mode: o.mode || 'normal' } : actions[0];
    const out = Dopa.engine.apply(st, action);
    if (o.after) o.after(st, action, out);
    st = out.state;
  }
  return st;
}

// 勧告を断り、移籍を受け、受け直しを受ける（いろいろな状態を通るように）
function stubborn(st, actions) {
  if (st.phase === 'advice') return { type: 'answer', yes: false };
  if (st.phase === 'transfer') return { type: 'answer', yes: true };
  if (st.phase === 'proTest' && st.queue[0].data.ask) return { type: 'answer', yes: true };
  if (st.phase === 'classChange') return actions[actions.length > 2 ? 1 : 0];
  return null;
}

// 最初に条件を満たした state を返す
function findState(pred, options) {
  const o = options || {};
  for (let seed = o.from || 1; seed <= (o.to || 400); seed += 1) {
    let hit = null;
    play(seed, {
      mode: o.mode,
      choose: o.choose || stubborn,
      visit: (st, view) => {
        if (pred(st, view)) {
          hit = st;
          return 'stop';
        }
        return null;
      },
    });
    if (hit) return hit;
  }
  return null;
}

function decimals(x) {
  const text = String(x);
  return text.indexOf('.') < 0 ? 0 : text.length - text.indexOf('.') - 1;
}

// ---------------------------------------------------------------------------
// E1：王座を獲ったあとの選択の、勝つ見込みの目安と相手の強さの言い方
// ---------------------------------------------------------------------------

// 企画書と api.md の式どおりに、手で目安を出す（乱れとスタイルの相性を入れない）
function expectedOutlook(st, choice) {
  const c = st.career;
  const mode = config.modes.find((m) => m.key === st.mode);
  const holding = config.career.titles.find((t) => t.key === c.title);
  const titleDef = choice === 'defend' ? holding : config.career.titles.find((t) => t.key === holding.next);
  const kind = config.fight.kinds.find((k) => k.key === titleDef.fight);
  const wc = config.weightClasses.find((w) => w.key === st.boxer.weightClass);
  let opp = kind.opponent + wc[titleDef.wall];
  if (choice === 'defend') opp += c.defenses * config.fight.defenseOpponentPerCount;
  opp += Dopa.gym.opponentBonus(st.gym.rank);
  opp += (st.boxer.shift && st.boxer.shift.opponentBonus) || 0;
  opp += mode.opponentOffset;
  const own = Dopa.fight.ownPower({
    abilities: st.abilities,
    style: st.boxer.style,
    perks: st.perks,
    seniorBonus: st.seniorBonus,
    zoneActive: false,
    shift: st.boxer.shift,
    rounds: 12,
    big: true,
  }).value;
  const diff = own - opp;
  const band = config.fight.strengthBands.find((b) => diff >= b.from) || config.fight.strengthBands.at(-1);
  return { winChance: Math.round(Dopa.util.logistic(diff, config.fight.logisticScale) * 1000) / 1000, strength: band.label };
}

test('E1：titleChoice の defend と moveUp に winChance（0〜1、小数3桁）と strength が付き、式どおり', () => {
  let checked = 0;
  let movedUp = 0;
  for (let seed = 1; seed <= 200 && checked < 40; seed += 1) {
    play(seed, {
      choose: stubborn,
      visit: (st, view) => {
        if (st.phase !== 'titleChoice') return null;
        const labels = config.fight.strengthBands.map((b) => b.label);
        for (const choice of view.choices) {
          if (choice.key !== 'defend' && choice.key !== 'moveUp') {
            assert.ok(!('winChance' in choice), 'defend・moveUp 以外には付けない');
            continue;
          }
          assert.ok(choice.winChance >= 0 && choice.winChance <= 1, 'winChance は 0〜1');
          assert.ok(decimals(choice.winChance) <= 3, '小数3桁: ' + choice.winChance);
          assert.ok(labels.includes(choice.strength), 'strength は strengthBands の label: ' + choice.strength);
          const want = expectedOutlook(st, choice.key);
          assert.strictEqual(choice.winChance, want.winChance, choice.key + ' の winChance（seed=' + seed + '）');
          assert.strictEqual(choice.strength, want.strength, choice.key + ' の strength（seed=' + seed + '）');
          if (choice.key === 'moveUp') movedUp += 1;
        }
        checked += 1;
        return null;
      },
    });
  }
  assert.ok(checked >= 10, 'titleChoice を十分に通った: ' + checked);
  assert.ok(movedUp >= 5, 'moveUp も通った: ' + movedUp);
});

test('E1：防衛の回数が多いほど defend の目安は下がり、ドパゾーンは目安に入らない', () => {
  const st = findState((s) => s.phase === 'titleChoice');
  assert.ok(st, 'titleChoice の state が見つかる');
  const base = Dopa.engine.view(st).choices.find((c) => c.key === 'defend');
  const more = structuredClone(st);
  more.career.defenses += 3;
  const after = Dopa.engine.view(more).choices.find((c) => c.key === 'defend');
  assert.ok(after.winChance < base.winChance, '防衛3回ぶん相手が強くなる: ' + base.winChance + ' → ' + after.winChance);
  const zone = structuredClone(st);
  zone.zone = { active: true, terms: 2 };
  assert.strictEqual(Dopa.engine.view(zone).choices.find((c) => c.key === 'defend').winChance, base.winChance);
});

test('E1：相手の試合力の乱れの前の部分（opponentBase）は、本番の相手の試合力から乱れを引いたものと同じ', () => {
  const mode = config.modes[0];
  const rng = Dopa.rng.create(42);
  const kinds = ['c4', 'b6', 'a10', 'rankingBout', 'titleDomestic', 'titlePacific', 'titleWorld', 'defense'];
  for (let i = 0; i < 200; i += 1) {
    const ctx = {
      kindKey: kinds[i % kinds.length],
      weightClass: config.weightClasses[i % config.weightClasses.length].key,
      titleKey: config.career.titles[i % 3].key,
      defenses: i % 5,
      ranked: i % 2 === 0,
      rankPos: (i % 10) + 1,
      gymRank: ['ace', 'second', 'buried', null][i % 4],
      shift: { opponentBonus: i % 3 },
      mode,
    };
    const full = Dopa.fight.opponentPower(rng, ctx);
    const base = Dopa.fight.opponentBase(ctx);
    assert.strictEqual(full.value, base.value + full.parts.jitter);
  }
});

// ---------------------------------------------------------------------------
// E2：引退勧告の hopeless・refuseTrainingRate・leavesIfRefused
// ---------------------------------------------------------------------------
test('E2：config に hopelessTerms（企画書の「2期続けて」の 2）がある', () => {
  assert.strictEqual(config.career.advice.hopelessTerms, 2);
});

test('E2：勧告の画面の3つの値が、断った回数・王者かどうか・見込みの続いた期の数と合っている', () => {
  const seen = { hopeless: 0, notHopeless: 0, champion: 0, leaves: 0 };
  const rate = config.career.advice.hopelessRate;
  for (let seed = 1; seed <= 150; seed += 1) {
    play(seed, {
      choose: stubborn,
      visit: (st, view) => {
        if (st.phase !== 'advice') return null;
        const cur = view.current;
        const champion = !!cur.champion;
        const next = st.career.refusals + 1;
        assert.strictEqual(cur.refuseTrainingRate, Math.round(Math.pow(config.training.distrustRate, next) * 1000) / 1000);
        assert.strictEqual(cur.leavesIfRefused, !champion && next >= config.career.advice.maxRefusals);
        assert.strictEqual(cur.hopeless, !champion && st.career.hopelessTerms >= config.career.advice.hopelessTerms);
        if (!champion) {
          // 勧告の出た期も数える（その期の見込みが基準未満なら、数は1以上）
          assert.strictEqual(cur.chance < rate, st.career.hopelessTerms >= 1, 'seed=' + seed);
        }
        if (champion) seen.champion += 1;
        if (cur.hopeless) seen.hopeless += 1;
        else seen.notHopeless += 1;
        if (cur.leavesIfRefused) seen.leaves += 1;
        return null;
      },
    });
  }
  assert.ok(seen.hopeless > 0 && seen.notHopeless > 0 && seen.champion > 0 && seen.leaves > 0, J(seen));
});

test('E2：見込みの期の数は、毎期の終わりに 0 に戻るか 1 つ増える。王座を保持している期と高校の期は 0', () => {
  let increments = 0;
  for (let seed = 1; seed <= 80; seed += 1) {
    play(seed, {
      choose: stubborn,
      after: (st, action, out) => {
        if (action.type !== 'spin' || out.state.ending) return;
        const before = st.career.hopelessTerms;
        const after = out.state.career.hopelessTerms;
        assert.ok(after === 0 || after === before + 1, before + ' → ' + after);
        if (out.state.career.title || out.state.career.classKey === 'highschool') assert.strictEqual(after, 0);
        if (after > 0) {
          increments += 1;
          // 数えた期の終わりの見込みは基準未満。数えたあとに見込みの材料が動く期
          // （昇格・ランカー入り・挑戦の声・序列の変化）を除いて、spin のあとの state で確かめる
          const moved = ['promoted', 'challengeOffered', 'rankAnnounced'];
          if (!out.events.some((e) => moved.includes(e.type))) {
            const mode = config.modes.find((m) => m.key === out.state.mode);
            assert.ok(Dopa.career.titleHopeChance(out.state, mode) < config.career.advice.hopelessRate);
          }
        }
      },
    });
  }
  assert.ok(increments > 0, '数が増える期を通った');
});

test('E2：断ったあとの練習の倍率（信頼）は、勧告の画面に出した refuseTrainingRate と同じ', () => {
  let checked = 0;
  for (let seed = 1; seed <= 120 && checked < 10; seed += 1) {
    let expect = null;
    play(seed, {
      choose: stubborn,
      visit: (st, view) => {
        if (st.phase === 'advice') expect = view.current.refuseTrainingRate;
        return null;
      },
      after: (st, action, out) => {
        if (action.type !== 'spin' || expect === null) return;
        const detail = out.events.find((e) => e.type === 'growthDetail');
        assert.strictEqual(Math.round(detail.parts.trust * 1000) / 1000, expect);
        expect = null;
        checked += 1;
      },
    });
  }
  assert.ok(checked > 0);
});

// ---------------------------------------------------------------------------
// E3：先輩の成長ボーナスの合計
// ---------------------------------------------------------------------------

// 名鑑に入っている選手（決まったシードで引退まで回したもの）
function savedRecords(count) {
  const out = [];
  for (let seed = 1; out.length < count; seed += 1) {
    const st = play(seed, { choose: stubborn });
    const rec = Dopa.save.toRecord(st);
    if (rec) out.push(structuredClone(rec));
  }
  return out;
}

function toSeniors(saved, options) {
  const o = options || {};
  let st = Dopa.engine.create({ seed: o.seed || 7, mode: 'normal', saved });
  for (const action of [
    { type: 'chooseMode', mode: 'normal' },
    { type: 'createBoxer', name: '試験体', style: o.style || 'boxerFighter' },
    { type: 'next' },
  ]) {
    st = Dopa.engine.apply(st, action).state;
  }
  st = Dopa.engine.apply(st, { type: 'chooseWeightClass', weightClass: Dopa.weight.selectable(st.boxer.fitClasses)[0] }).state;
  assert.strictEqual(st.phase, 'seniors');
  return st;
}

test('E3：seniorBonus(state, ids) は、同じ ids で chooseSeniors したあとの state.seniorBonus と同じ', () => {
  const saved = savedRecords(5);
  const st = toSeniors(saved);
  const ids = saved.map((s) => s.id);
  const sets = [[], [ids[0]], [ids[1], ids[2]], [ids[0], ids[3], ids[4]], [ids[4], ids[2], ids[1]]];
  for (const set of sets) {
    const rngBefore = st.rng;
    const text = J(st);
    const bonus = Dopa.engine.seniorBonus(st, set);
    assert.strictEqual(J(st), text, 'state を書き換えない');
    assert.strictEqual(st.rng, rngBefore);
    const out = Dopa.engine.apply(st, { type: 'chooseSeniors', ids: set });
    assert.ok(!out.events.some((e) => e.type === 'rejected'));
    assert.strictEqual(bonus, out.state.seniorBonus, J(set));
    assert.strictEqual(Dopa.engine.view(out.state).seniorBonus, out.state.seniorBonus, 'view.seniorBonus');
    assert.ok(decimals(bonus) <= 4);
  }
  assert.strictEqual(Dopa.engine.seniorBonus(st, []), 0);
  assert.strictEqual(Dopa.engine.view(st).seniorBonus, 0, '先輩を選ぶ前は 0');
});

test('E3：上限（totalCap）をかけたあとの値を返す', () => {
  const strong = [1, 2, 3].map((i) => ({
    id: 'strong' + i,
    name: '先輩' + i,
    style: 'boxerFighter',
    weightClass: 'bantam',
    total: 99,
    bestTitle: 'world',
    defenses: 5,
    ending: 'honorable',
    mode: 'normal',
    perks: ['gymFace'],
  }));
  const st = toSeniors(strong, { style: 'boxerFighter' });
  const bonus = Dopa.engine.seniorBonus(st, strong.map((s) => s.id));
  assert.strictEqual(bonus, config.seniors.totalCap);
  assert.strictEqual(Dopa.engine.apply(st, { type: 'chooseSeniors', ids: strong.map((s) => s.id) }).state.seniorBonus, bonus);
});

test('E3：chooseSeniors がはじく ids と、phase が seniors でないときは null', () => {
  const saved = savedRecords(4);
  const st = toSeniors(saved);
  const ids = saved.map((s) => s.id);
  assert.strictEqual(Dopa.engine.seniorBonus(st, ids.slice(0, config.seniors.max + 1)), null, '多すぎる');
  assert.strictEqual(Dopa.engine.seniorBonus(st, [ids[0], ids[0]]), null, '重なり');
  assert.strictEqual(Dopa.engine.seniorBonus(st, ['nobody']), null, '知らない id');
  const created = Dopa.engine.apply(Dopa.engine.create({ seed: 1 }), { type: 'chooseMode', mode: 'normal' }).state;
  assert.strictEqual(Dopa.engine.seniorBonus(created, []), null, 'phase が seniors でない');
  const after = Dopa.engine.apply(st, { type: 'chooseSeniors', ids: [ids[0]] }).state;
  assert.strictEqual(after.phase, 'gym');
  assert.strictEqual(Dopa.engine.seniorBonus(after, [ids[0]]), null, 'ジム選択に進んだあと');
  assert.strictEqual(Dopa.engine.view(after).seniorBonus, after.seniorBonus);
});

// ---------------------------------------------------------------------------
// E4：今期（次の spin）に効くことが決まっている状態
// ---------------------------------------------------------------------------
test('E4：ジムを決める前は null、決めた直後は何もない形', () => {
  let st = Dopa.engine.create({ seed: 3 });
  assert.strictEqual(Dopa.engine.view(st).condition, null);
  st = play(3, { visit: (s) => (s.career ? 'stop' : null) });
  assert.deepStrictEqual(structuredClone(Dopa.engine.view(st).condition), {
    injury: null,
    noFight: null,
    classChange: false,
    transfer: false,
  });
});

test('E4：condition は、次の spin の練習の倍率と「試合が組まれない」理由に合っている', () => {
  const seen = { light: 0, mid: 0, injury: 0, hand: 0, retake: 0, classChange: 0, transfer: 0 };
  for (let seed = 1; seed <= 220; seed += 1) {
    let cond = null;
    play(seed, {
      choose: stubborn,
      visit: (st, view) => {
        cond = st.phase === 'term' ? view.condition : null;
        return null;
      },
      after: (st, action, out) => {
        if (action.type !== 'spin' || !cond) return;
        const detail = out.events.find((e) => e.type === 'growthDetail').parts;
        const result = out.events.find((e) => e.type === 'fightResult');
        if (cond.injury) {
          seen[cond.injury.severity] += 1;
          assert.ok(cond.injury.severity === 'light' || cond.injury.severity === 'mid');
          const def = config.injury.severity.find((s) => s.key === cond.injury.severity);
          assert.strictEqual(cond.injury.label, def.label);
          assert.strictEqual(cond.injury.note, config.injury.labels[def.key]);
          assert.strictEqual(cond.injury.trainingRate, Math.round(detail.injury * 1000) / 1000);
        } else {
          assert.strictEqual(detail.injury, 1);
        }
        assert.strictEqual(detail.classChange, cond.classChange ? config.classShift.changeTrainingRate : 1);
        assert.strictEqual(detail.transfer, cond.transfer ? config.gymTransfer.trainingRate : 1);
        if (cond.classChange) seen.classChange += 1;
        if (cond.transfer) seen.transfer += 1;
        if (cond.noFight) {
          seen[cond.noFight] += 1;
          assert.strictEqual(result.result, 'noFight');
          assert.strictEqual(result.reason, cond.noFight);
        } else if (result.result === 'noFight') {
          assert.strictEqual(result.reason, 'buried', 'spin の中の抽選で決まる理由だけ');
        }
      },
    });
  }
  for (const key of Object.keys(seen)) assert.ok(seen[key] > 0, key + ' を通った: ' + J(seen));
});

test('E4：軽傷は画面を出さないが、次の期の condition に出る', () => {
  let checked = 0;
  for (let seed = 1; seed <= 60 && checked < 5; seed += 1) {
    play(seed, {
      after: (st, action, out) => {
        if (action.type !== 'spin' || out.state.ending) return;
        const hurts = out.events.filter((e) => e.type === 'injury');
        if (hurts.length !== 1 || hurts[0].severity !== 'light') return;
        assert.ok(!out.state.queue.some((q) => q.phase === 'injury'), '軽傷は画面を積まない');
        const cond = Dopa.engine.view(out.state).condition;
        assert.strictEqual(cond.injury.severity, 'light');
        assert.strictEqual(cond.injury.label, hurts[0].label);
        assert.strictEqual(cond.injury.note, hurts[0].note);
        checked += 1;
      },
    });
  }
  assert.ok(checked > 0);
});

// ---------------------------------------------------------------------------
// E5：「おまかせ」の名前
// ---------------------------------------------------------------------------
test('E5：suggestName は state.seed と n だけで決まり、n と n+1 では必ず違い、8文字以内', () => {
  const a = Dopa.engine.create({ seed: 99 });
  const b = Dopa.engine.apply(Dopa.engine.apply(a, { type: 'chooseMode', mode: 'easy' }).state, {
    type: 'createBoxer',
    name: '',
    style: 'fighter',
  }).state;
  for (let n = 0; n < 600; n += 1) {
    const name = Dopa.engine.suggestName(a, n);
    assert.strictEqual(typeof name, 'string');
    assert.ok(name.length > 0 && Array.from(name).length <= config.create.nameMaxLength);
    assert.strictEqual(Dopa.engine.suggestName(b, n), name, '同じ seed なら phase が違っても同じ');
    assert.notStrictEqual(Dopa.engine.suggestName(a, n + 1), name, 'n=' + n);
  }
  // 押し続けても、しばらく同じ名前に戻らない
  const first = new Set();
  for (let n = 0; n < 100; n += 1) first.add(Dopa.engine.suggestName(a, n));
  assert.strictEqual(first.size, 100);
  // シードが違えば並びも違う（どこかで）
  const differ = [1, 2, 3, 4, 5].some((s) => Dopa.engine.suggestName(Dopa.engine.create({ seed: s }), 0) !== Dopa.engine.suggestName(a, 0));
  assert.ok(differ);
});

test('E5：名前の表は createBoxer に空の名前を渡したときと同じ', () => {
  const names = new Set();
  const st = Dopa.engine.create({ seed: 1 });
  for (let n = 0; n < 400; n += 1) names.add(Dopa.engine.suggestName(st, n));
  for (let seed = 1; seed <= 40; seed += 1) {
    let s = Dopa.engine.create({ seed });
    s = Dopa.engine.apply(s, { type: 'chooseMode', mode: 'normal' }).state;
    s = Dopa.engine.apply(s, { type: 'createBoxer', name: '', style: 'boxer' }).state;
    assert.ok(names.has(s.boxer.name), s.boxer.name);
  }
});

test('E5：呼んでも state と state.rng は変わらず、そのあとの選手の抽選も同じ', () => {
  let st = Dopa.engine.create({ seed: 5 });
  st = Dopa.engine.apply(st, { type: 'chooseMode', mode: 'normal' }).state;
  const text = J(st);
  for (let n = 0; n < 20; n += 1) Dopa.engine.suggestName(st, n);
  assert.strictEqual(J(st), text);
  const name = Dopa.engine.suggestName(st, 3);
  const plain = Dopa.engine.apply(st, { type: 'createBoxer', name, style: 'boxerFighter' });
  const fresh = Dopa.engine.apply(JSON.parse(text), { type: 'createBoxer', name, style: 'boxerFighter' });
  assert.strictEqual(J(plain), J(fresh));
});

// ---------------------------------------------------------------------------
// 足すだけ：view と新しい入口は state を変えない
// ---------------------------------------------------------------------------
test('view・seniorBonus・suggestName を毎回呼んでも、state も乱数の進みも変わらない', () => {
  for (const seed of [11, 12, 13]) {
    const plainEnd = play(seed, { choose: stubborn });
    const probed = play(seed, {
      choose: stubborn,
      visit: (st) => {
        const text = J(st);
        Dopa.engine.view(st);
        Dopa.engine.seniorBonus(st, []);
        Dopa.engine.suggestName(st, 1);
        assert.strictEqual(J(st), text);
        return null;
      },
    });
    assert.strictEqual(J(probed), J(plainEnd));
  }
});
