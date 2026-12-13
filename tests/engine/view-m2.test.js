'use strict';
// T-202：画面が要る値をエンジンに足す（E1〜E5。docs/api.md 3節・7節の「M2 で足したもの」、D-073）。
// どれも足すだけ。view と suggestName は乱数を引かず、state を書き換えない。

const test = require('node:test');
const assert = require('node:assert');
const { loadEngine } = require('../helpers/engine.js');

const Dopa = loadEngine();
const config = Dopa.config;
const plain = (value) => structuredClone(value);
const MODES = ['normal', 'easy', 'veryEasy'];

// 通しプレイ。1歩ごとに { before, action, events, after } を残す。
// 選び方：防衛戦に出る、勧告は断る（選び方 refuse が false なら受ける）、プロ転向のときは階級を1回変える
function play(seed, options) {
  const o = options || {};
  const mode = o.mode || MODES[seed % MODES.length];
  let st = Dopa.engine.create({ seed, mode, saved: o.saved || [] });
  const steps = [];
  let changed = false;
  let guard = 0;
  while (st.phase !== 'result') {
    guard += 1;
    if (guard > 4000) throw new Error('終わらない（seed=' + seed + '）');
    if (o.peek) o.peek(st);
    const acts = Dopa.engine.actions(st).filter((a) => a.type !== 'back' && a.type !== 'quit');
    let action = acts[0];
    if (st.phase === 'mode') action = { type: 'chooseMode', mode };
    else if (st.phase === 'create') action = { type: 'createBoxer', name: '試験体', style: config.styles[seed % config.styles.length].key };
    else if (st.phase === 'seniors' && o.seniorIds) action = { type: 'chooseSeniors', ids: o.seniorIds };
    else if (st.phase === 'advice') action = { type: 'answer', yes: o.refuse === false };
    else if (st.phase === 'classChange' && !changed) {
      const other = acts.find((a) => a.type === 'chooseWeightClass' && a.weightClass !== st.boxer.weightClass);
      if (other) {
        action = other;
        changed = true;
      }
    } else if (st.phase === 'transfer') action = { type: 'answer', yes: seed % 2 === 0 };
    const out = Dopa.engine.apply(st, action);
    const bad = out.events.find((e) => e.type === 'rejected');
    if (bad) throw new Error('はじかれた: ' + action.type + ' / ' + bad.reason + '（phase=' + st.phase + '）');
    steps.push({ before: st, action, events: out.events, after: out.state });
    st = out.state;
  }
  return { state: st, steps };
}

const SEEDS = Array.from({ length: 160 }, (_, i) => i + 1);
const PLAYS = SEEDS.map((seed) => play(seed));

function decimals(value) {
  const text = String(value);
  const i = text.indexOf('.');
  return i < 0 ? 0 : text.length - i - 1;
}

// ===========================================================================
// 足す前と同じ（view と suggestName は state も乱数も変えない）
// ===========================================================================
test('T-202: view と suggestName を呼んでも state は変わらず、乱数も進まない', () => {
  for (const p of PLAYS.slice(0, 40)) {
    for (const step of p.steps) {
      const before = JSON.stringify(step.before);
      Dopa.engine.view(step.before);
      Dopa.engine.suggestName(step.before, 3);
      assert.strictEqual(JSON.stringify(step.before), before);
    }
  }
});

test('T-202: 毎歩 view と suggestName を呼んでも呼ばなくても、イベントの並びと state が同じ', () => {
  for (const seed of [1, 2, 3, 17, 42, 99]) {
    const plainRun = play(seed);
    const peekedRun = play(seed, {
      peek: (st) => {
        Dopa.engine.view(st);
        Dopa.engine.suggestName(st, seed);
        Dopa.engine.suggestName(st, seed + 1);
      },
    });
    assert.strictEqual(peekedRun.steps.length, plainRun.steps.length);
    for (let i = 0; i < plainRun.steps.length; i += 1) {
      assert.deepStrictEqual(plain(peekedRun.steps[i].events), plain(plainRun.steps[i].events));
      assert.strictEqual(peekedRun.steps[i].after.rng, plainRun.steps[i].after.rng);
    }
    assert.deepStrictEqual(plain(peekedRun.state), plain(plainRun.state));
  }
});

test('T-202: 足した state の項目は career.hopelessTerms だけで、キャリアの始めは 0', () => {
  const p = PLAYS[0];
  const started = p.steps.find((s) => s.action.type === 'chooseGym').after;
  assert.strictEqual(started.career.hopelessTerms, 0);
});

// ===========================================================================
// E1：王座を獲ったあとの選択の chance と strength
// ===========================================================================
const STRENGTH_LABELS = config.fight.strengthBands.map((b) => b.label);

function titleChoiceStates() {
  const out = [];
  for (const p of PLAYS) for (const s of p.steps) if (s.before.phase === 'titleChoice') out.push(s.before);
  return out;
}

test('T-202 E1: defend と moveUp に chance（0〜1、小数3桁まで）と strength（strengthBands の言い方）がある', () => {
  const states = titleChoiceStates();
  assert.ok(states.length > 20, '王座を獲ったあとの選択が見つからない');
  let moveUps = 0;
  for (const st of states) {
    const v = Dopa.engine.view(st);
    const defend = v.choices.find((c) => c.key === 'defend');
    assert.ok(defend);
    for (const c of v.choices) {
      if (c.key !== 'defend' && c.key !== 'moveUp') {
        assert.strictEqual(c.chance, undefined, c.key + ' に chance を足さない');
        assert.strictEqual(c.strength, undefined, c.key + ' に strength を足さない');
        continue;
      }
      if (c.key === 'moveUp') moveUps += 1;
      assert.strictEqual(typeof c.chance, 'number');
      assert.ok(c.chance >= 0 && c.chance <= 1, c.key + ' の chance が 0〜1 でない: ' + c.chance);
      assert.ok(decimals(c.chance) <= 3, c.key + ' の chance が小数3桁を超える: ' + c.chance);
      assert.ok(STRENGTH_LABELS.indexOf(c.strength) >= 0, c.key + ' の strength が帯の言い方でない: ' + c.strength);
    }
    // いまある項目は変えない
    assert.strictEqual(defend.defenses, st.career.defenses);
    assert.strictEqual(defend.label, '防衛戦に出る');
  }
  assert.ok(moveUps > 0, '上の王座がある選択が見つからない');
});

test('T-202 E1: 同じ選手なら、通算の防衛回数が多いほど defend の chance が下がる（増えない）', () => {
  const states = titleChoiceStates().slice(0, 30);
  for (const st of states) {
    let prev = Infinity;
    const seen = [];
    for (let d = 0; d <= 12; d += 1) {
      const trial = plain(st);
      trial.career.defenses = d;
      const c = Dopa.engine.view(trial).choices.find((x) => x.key === 'defend').chance;
      assert.ok(c <= prev, '防衛 ' + d + ' 回で目安が上がった: ' + prev + ' → ' + c);
      prev = c;
      seen.push(c);
    }
    assert.ok(seen[12] < seen[0] || seen[0] === 0, '防衛回数を増やしても目安が下がらない: ' + seen.join(','));
  }
});

test('T-202 E1: 目安は相手の真ん中の値から出し、moveUp の相手は上の王座の基準で強い', () => {
  const st = titleChoiceStates().find((s) => Dopa.engine.view(s).choices.some((c) => c.key === 'moveUp'));
  assert.ok(st);
  const v = Dopa.engine.view(st);
  const defend = v.choices.find((c) => c.key === 'defend');
  const moveUp = v.choices.find((c) => c.key === 'moveUp');
  // 防衛0回なら、上の王座の相手は今の王座の相手より強い（基準の値が上で、壁も同じか厚い）
  const trial = plain(st);
  trial.career.defenses = 0;
  const v0 = Dopa.engine.view(trial);
  assert.ok(v0.choices.find((c) => c.key === 'moveUp').chance <= v0.choices.find((c) => c.key === 'defend').chance);
  // 何度読んでも同じ値（乱数を引かない）
  const again = Dopa.engine.view(st);
  assert.deepStrictEqual(plain(again.choices), plain(v.choices));
  assert.ok(defend.chance >= 0 && moveUp.chance >= 0);
});

// ===========================================================================
// E2：引退勧告の hopeless・trustRate・trustRateIfRefused・leavesIfRefused
// ===========================================================================
test('T-202 E2: 見込みの低い期の数は、プロの毎期の終わりに「1増えるか 0 に戻る」', () => {
  let counted = 0;
  for (const p of PLAYS) {
    for (const s of p.steps) {
      if (s.action.type !== 'spin' || !s.after.career) continue;
      const prev = s.before.career.hopelessTerms || 0;
      const now = s.after.career.hopelessTerms || 0;
      if (s.before.career.classKey === 'highschool') {
        assert.strictEqual(now, prev, '高校の期は数えない');
        continue;
      }
      if (s.after.ending) continue;
      assert.ok(now === prev + 1 || now === 0, '数え方が違う: ' + prev + ' → ' + now);
      // 勧告が出た期は、勧告の見込み（chance）と数えた値がそろう
      const offered = s.events.find((e) => e.type === 'adviceOffered' && !e.champion);
      if (offered) {
        counted += 1;
        assert.strictEqual(now, offered.chance < config.career.advice.hopelessRate ? prev + 1 : 0);
      }
    }
  }
  assert.ok(counted > 20, '勧告が出た期が少ない');
});

test('T-202 E2: 見込みの低い期が2期続いた勧告でだけ hopeless が true', () => {
  let yes = 0;
  let firstLow = 0;
  for (const p of PLAYS) {
    for (const s of p.steps) {
      const offered = s.action.type === 'spin' && s.events.find((e) => e.type === 'adviceOffered' && !e.champion);
      if (!offered) continue;
      const st = s.after;
      if (st.phase !== 'advice') continue; // 前に別の画面が並ぶときは、その画面を進めたあとで同じ値になる
      const v = Dopa.engine.view(st);
      const low = offered.chance < config.career.advice.hopelessRate;
      const prevLow = (s.before.career.hopelessTerms || 0) >= 1;
      assert.strictEqual(v.current.hopeless, low && prevLow, 'chance=' + offered.chance + ' 前の数=' + s.before.career.hopelessTerms);
      if (v.current.hopeless) yes += 1;
      if (low && !prevLow) firstLow += 1;
    }
  }
  assert.ok(yes > 0, 'hopeless が true になる勧告が見つからない');
  assert.ok(firstLow > 0, '1期目だけ低い勧告（false になるはず）が見つからない');
});

function adviceStates() {
  const out = [];
  for (const p of PLAYS) for (const s of p.steps) if (s.before.phase === 'advice') out.push(s.before);
  return out;
}

test('T-202 E2: 断るたびに倍率が distrustRate 倍になり、3回目の手前で leavesIfRefused が true', () => {
  const rate = config.training.distrustRate;
  const max = config.career.advice.maxRefusals;
  const states = adviceStates().filter((st) => !st.queue[0].data.champion);
  assert.ok(states.length > 20);
  const byRefusals = {};
  for (const st of states) {
    const r = st.career.refusals;
    const c = Dopa.engine.view(st).current;
    byRefusals[r] = (byRefusals[r] || 0) + 1;
    assert.strictEqual(c.trustRate, Dopa.util.round(Math.pow(rate, r), 4));
    assert.strictEqual(c.trustRateIfRefused, Dopa.util.round(Math.pow(rate, r + 1), 4));
    assert.strictEqual(c.leavesIfRefused, r + 1 >= max);
    // いまある項目はそのまま
    assert.strictEqual(c.refusals, r);
    // leavesIfRefused が true なら、断ると本当にジムを離れて引退する
    const out = Dopa.engine.apply(st, { type: 'answer', yes: false });
    assert.strictEqual(out.state.ending === 'gymLeft', c.leavesIfRefused);
  }
  for (let r = 0; r < max; r += 1) assert.ok(byRefusals[r] > 0, '断った回数 ' + r + ' の勧告が見つからない');
});

test('T-202 E2: 断ったあとの次の勧告の trustRate は、前の trustRateIfRefused と同じ', () => {
  let pairs = 0;
  for (const p of PLAYS) {
    let expected = null;
    for (const s of p.steps) {
      if (s.before.phase !== 'advice') continue;
      const c = Dopa.engine.view(s.before).current;
      if (expected !== null) {
        assert.strictEqual(c.trustRate, expected);
        pairs += 1;
      }
      expected = c.trustRateIfRefused;
    }
  }
  assert.ok(pairs > 10);
});

test('T-202 E2: 王者への勧告では hopeless と leavesIfRefused がいつも false', () => {
  const states = adviceStates();
  const real = states.filter((st) => st.queue[0].data.champion);
  // 実際の王者への勧告に加えて、ふつうの勧告を王者への勧告に書き換えたもの（断った回数が多い場合も見る）
  const forced = states.slice(0, 40).map((st) => {
    const t = plain(st);
    t.queue[0].data.champion = true;
    t.career.hopelessTerms = 5;
    return t;
  });
  assert.ok(real.length + forced.length > 0);
  for (const st of real.concat(forced)) {
    const c = Dopa.engine.view(st).current;
    assert.strictEqual(c.hopeless, false);
    assert.strictEqual(c.leavesIfRefused, false);
    // 王者でも、断れば倍率は下がる
    assert.ok(c.trustRateIfRefused < c.trustRate);
  }
  for (const st of real) {
    const out = Dopa.engine.apply(st, { type: 'answer', yes: false });
    assert.strictEqual(out.state.ending, null, '王者は断ってもジムを離れない');
  }
});

test('T-202 E2: hopeless は数えた値が2以上のときだけ（数えた値を書き換えて確かめる）', () => {
  const st = adviceStates().find((x) => !x.queue[0].data.champion);
  assert.ok(st);
  for (const n of [0, 1, 2, 3]) {
    const t = plain(st);
    t.career.hopelessTerms = n;
    assert.strictEqual(Dopa.engine.view(t).current.hopeless, n >= config.career.advice.hopelessTerms);
  }
});

// ===========================================================================
// E3：view.seniorBonus
// ===========================================================================
function savedPool() {
  const rows = [];
  for (const p of PLAYS) {
    const rec = Dopa.save.toRecord(p.state);
    if (rec) rows.push(rec);
    if (rows.length >= 6) break;
  }
  // 上限にかかるように、評価ランクの高い先輩も作る（同じスタイルなら相性 1.2 倍以上）
  const strong = rows.slice(0, 3).map((r, i) => Object.assign({}, r, { id: 'strong' + i, rank: 'S', style: config.styles[0].key }));
  return rows.concat(strong);
}

test('T-202 E3: 選ぶ前と先輩なしは 0、どの局面にもある', () => {
  const p = PLAYS[0];
  for (const s of p.steps) {
    const v = Dopa.engine.view(s.before);
    assert.strictEqual(typeof v.seniorBonus, 'number');
    assert.strictEqual(v.seniorBonus, 0, '先輩なしで 0 でない（phase=' + s.before.phase + '）');
  }
  assert.strictEqual(Dopa.engine.view(p.state).seniorBonus, 0);
});

test('T-202 E3: 合計は totalCap を超えず、上限をかけた合計（小数4桁）と同じ。練習の倍率とも同じ', () => {
  const saved = savedPool();
  assert.ok(saved.length >= 4);
  let capped = 0;
  const combos = [];
  for (let i = 0; i < saved.length; i += 1) {
    combos.push([saved[i].id]);
    for (let j = i + 1; j < saved.length; j += 1) {
      combos.push([saved[i].id, saved[j].id]);
      for (let k = j + 1; k < saved.length; k += 1) combos.push([saved[i].id, saved[j].id, saved[k].id]);
    }
  }
  for (const ids of combos.slice(0, 60)) {
    let st = Dopa.engine.create({ seed: 5, mode: 'normal', saved });
    for (const a of [
      { type: 'chooseMode', mode: 'normal' },
      { type: 'createBoxer', name: '試験体', style: config.styles[0].key },
      { type: 'next' },
    ]) st = Dopa.engine.apply(st, a).state;
    st = Dopa.engine.apply(st, { type: 'chooseWeightClass', weightClass: Dopa.weight.selectable(st.boxer.fitClasses)[0] }).state;
    assert.strictEqual(Dopa.engine.view(st).seniorBonus, 0, '選ぶ前は 0');
    // 先輩選択の画面のやり方：試しにかけて、返った state の view を読む
    const tried = Dopa.engine.apply(st, { type: 'chooseSeniors', ids }).state;
    const v = Dopa.engine.view(tried);
    assert.strictEqual(Dopa.engine.view(st).seniorBonus, 0, '試しにかけても元の state は変わらない');
    let sum = 0;
    for (const s of v.seniors) sum += Dopa.senior.bonusOf(tried.boxer.style, tried.boxer.weightClass, saved.find((x) => x.id === s.id));
    assert.ok(v.seniorBonus <= config.seniors.totalCap + 1e-12, '上限を超えた: ' + v.seniorBonus);
    assert.strictEqual(v.seniorBonus, Dopa.util.round(Math.min(sum, config.seniors.totalCap), 4));
    assert.ok(decimals(v.seniorBonus) <= 4);
    if (sum > config.seniors.totalCap) capped += 1;
    // 練習の伸びの倍率（growthDetail の seniors）と同じ値
    let run = Dopa.engine.apply(tried, { type: 'chooseGym', gym: tried.gymCandidates[0].key }).state;
    while (run.phase !== 'term') run = Dopa.engine.apply(run, { type: 'next' }).state;
    const detail = Dopa.engine.apply(run, { type: 'spin' }).events.find((e) => e.type === 'growthDetail');
    assert.ok(Math.abs(detail.parts.seniors - (1 + v.seniorBonus)) < 1e-9);
  }
  assert.ok(capped > 0, '上限にかかる組み合わせが見つからない');
});

// ===========================================================================
// E4：view.condition
// ===========================================================================
const NO_FIGHT_KEYS = ['injury', 'hand', 'retake'];
const ORDER = ['injury', 'hand', 'retake', 'classChange', 'transfer'];

// 局面 term の state と、そこからの spin の結果の組
function termSpins() {
  const out = [];
  for (const p of PLAYS) for (const s of p.steps) if (s.before.phase === 'term' && s.action.type === 'spin') out.push(s);
  return out;
}

test('T-202 E4: キャリアの前は []。要素は表の順で、key ごとに決まった項目だけを持つ', () => {
  const p = PLAYS[0];
  for (const s of p.steps) {
    if (s.before.career) break;
    assert.deepStrictEqual(plain(Dopa.engine.view(s.before).condition), []);
  }
  const keysOf = {
    injury: ['key', 'severity', 'label', 'trainingRate', 'noFight'],
    // label は T-221 で足した（docs/api.md 7節 L15。L3 の言い方）
    hand: ['key', 'noFight', 'label'],
    retake: ['key', 'noFight', 'label'],
    classChange: ['key', 'trainingRate', 'label'],
    transfer: ['key', 'trainingRate', 'label'],
  };
  for (const s of termSpins()) {
    const cond = Dopa.engine.view(s.before).condition;
    const keys = cond.map((c) => c.key);
    const sorted = keys.slice().sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
    assert.deepStrictEqual(keys, sorted, '並びが表の順でない');
    for (const c of cond) {
      assert.deepStrictEqual(Object.keys(c).sort(), keysOf[c.key].slice().sort(), c.key + ' の項目が違う');
      // 怪我の具体的な言い方（note）は入れない
      assert.strictEqual(c.note, undefined);
    }
  }
});

test('T-202 E4: 軽傷の次の期に injury の要素（軽傷・倍率 0.7）があり、次の spin の伸びの倍率と同じ', () => {
  const light = config.injury.severity.find((x) => x.key === 'light');
  let found = 0;
  for (const s of termSpins()) {
    const hurt = s.events.filter((e) => e.type === 'injury');
    if (!hurt.length || s.after.ending) continue;
    const last = hurt[hurt.length - 1];
    if (last.severity !== 'light') continue;
    const cond = Dopa.engine.view(s.after).condition;
    const inj = cond.find((c) => c.key === 'injury');
    assert.ok(inj, '軽傷の次の期に injury がない');
    assert.strictEqual(inj.severity, 'light');
    assert.strictEqual(inj.label, light.label);
    assert.strictEqual(inj.note, undefined, '具体的な言い方は入れない');
    if (hurt.length === 1) {
      assert.strictEqual(inj.trainingRate, light.nextTrainingRate);
      assert.strictEqual(inj.noFight, false);
    }
    found += 1;
  }
  assert.ok(found > 10, '軽傷が見つからない');
});

test('T-202 E4: condition は次の spin の伸びの倍率と試合なしの理由にそろう。何もない期は []', () => {
  let empty = 0;
  let mid = 0;
  const seenKeys = {};
  for (const s of termSpins()) {
    const cond = Dopa.engine.view(s.before).condition;
    const detail = s.events.find((e) => e.type === 'growthDetail');
    const rateOf = (key) => {
      const c = cond.find((x) => x.key === key);
      return c ? c.trainingRate : 1;
    };
    for (const c of cond) seenKeys[c.key] = true;
    assert.strictEqual(detail.parts.injury, rateOf('injury'));
    assert.strictEqual(detail.parts.classChange, rateOf('classChange'));
    assert.strictEqual(detail.parts.transfer, rateOf('transfer'));
    const fightResult = s.events.find((e) => e.type === 'fightResult');
    const noFight = cond.some((c) => c.noFight);
    if (noFight) {
      assert.strictEqual(fightResult.result, 'noFight');
      assert.ok(NO_FIGHT_KEYS.indexOf(fightResult.reason) >= 0);
      assert.ok(cond.some((c) => c.key === fightResult.reason && c.noFight), '試合なしの理由が condition にない');
    } else if (fightResult.result === 'noFight') {
      assert.strictEqual(fightResult.reason, 'buried', '前もって分からない理由（埋もれ）だけ');
    }
    if (cond.some((c) => c.key === 'injury' && c.severity === 'mid')) mid += 1;
    if (cond.length === 0) {
      empty += 1;
      assert.strictEqual(detail.parts.injury, 1);
      assert.strictEqual(detail.parts.classChange, 1);
      assert.strictEqual(detail.parts.transfer, 1);
    }
  }
  assert.ok(empty > 100, '何もない期が少ない');
  assert.ok(mid > 0, '中傷の次の期が見つからない');
  for (const key of ORDER) assert.ok(seenKeys[key], key + ' が一度も出ない');
});

// ===========================================================================
// E5：Dopa.engine.suggestName
// ===========================================================================
test('T-202 E5: 同じ state と n なら同じ名前、隣り合う n では違う名前、8文字以内', () => {
  for (const seed of [1, 2, 3, 77, 12345, 'abc']) {
    const st = Dopa.engine.create({ seed, mode: 'normal' });
    let prev = null;
    for (let n = 0; n <= 600; n += 1) {
      const name = Dopa.engine.suggestName(st, n);
      assert.strictEqual(typeof name, 'string');
      assert.ok(name.length > 0);
      assert.ok(Array.from(name).length <= config.create.nameMaxLength, '8文字を超える: ' + name);
      assert.strictEqual(Dopa.engine.suggestName(st, n), name, '同じ n で違う名前');
      if (prev !== null) assert.notStrictEqual(name, prev, '隣り合う n で同じ名前（seed=' + seed + ', n=' + n + '）');
      prev = name;
    }
  }
});

test('T-202 E5: シードで決まり、局面によらない。n が 0 以上の整数でなければ 0 とみなす', () => {
  const p = PLAYS[3];
  const first = Dopa.engine.suggestName(p.steps[0].before, 5);
  for (const s of p.steps) assert.strictEqual(Dopa.engine.suggestName(s.before, 5), first);
  assert.strictEqual(Dopa.engine.suggestName(p.state, 5), first);
  const zero = Dopa.engine.suggestName(p.state, 0);
  for (const bad of [-1, 1.5, '2', null, undefined, NaN]) assert.strictEqual(Dopa.engine.suggestName(p.state, bad), zero);
  // シードが違えば、並びもたいてい違う
  const a = [0, 1, 2, 3, 4].map((n) => Dopa.engine.suggestName(Dopa.engine.create({ seed: 1 }), n)).join();
  const b = [0, 1, 2, 3, 4].map((n) => Dopa.engine.suggestName(Dopa.engine.create({ seed: 2 }), n)).join();
  assert.notStrictEqual(a, b);
});

test('T-202 E5: 呼んでも抽選の結果と乱数が変わらない。入れた名前で作ると名前の乱数を引かない', () => {
  for (const seed of [1, 9, 31]) {
    let st = Dopa.engine.create({ seed, mode: 'normal' });
    st = Dopa.engine.apply(st, { type: 'chooseMode', mode: 'normal' }).state;
    const snapshot = JSON.stringify(st);
    const name = Dopa.engine.suggestName(st, 0);
    Dopa.engine.suggestName(st, 1);
    assert.strictEqual(JSON.stringify(st), snapshot, 'state が変わった');
    const style = config.styles[0].key;
    const withSuggested = Dopa.engine.apply(st, { type: 'createBoxer', name, style });
    const withTyped = Dopa.engine.apply(Dopa.engine.create({ seed, mode: 'normal' }), { type: 'chooseMode', mode: 'normal' });
    const typed = Dopa.engine.apply(withTyped.state, { type: 'createBoxer', name: '手入力', style });
    // 名前が空でなければ、名前のための乱数は引かない：手で入れた名前と乱数の進み方が同じ
    assert.strictEqual(withSuggested.state.rng, typed.state.rng);
    assert.strictEqual(withSuggested.state.boxer.name, name);
    const strip = (b) => Object.assign({}, plain(b), { name: null });
    assert.deepStrictEqual(strip(withSuggested.state.boxer), strip(typed.state.boxer), '抽選の結果が変わった');
  }
});

test('T-202 E5: 名前は選手を作るときのおまかせの名前と同じ組み合わせから作る', () => {
  // 名前を空で作ったときのおまかせの名前の集合
  const auto = new Set();
  for (let seed = 1; seed <= 400; seed += 1) {
    let st = Dopa.engine.create({ seed, mode: 'normal' });
    st = Dopa.engine.apply(st, { type: 'chooseMode', mode: 'normal' }).state;
    st = Dopa.engine.apply(st, { type: 'createBoxer', name: '', style: config.styles[0].key }).state;
    auto.add(st.boxer.name);
  }
  const st = Dopa.engine.create({ seed: 4 });
  const suggested = new Set();
  for (let n = 0; n < 400; n += 1) suggested.add(Dopa.engine.suggestName(st, n));
  for (const name of auto) assert.ok(suggested.has(name), 'おまかせの名前 ' + name + ' が suggestName に出ない');
  // 組み合わせを1周するまでは同じ名前が出ない（200回押しても重ならない）
  const first200 = new Set();
  for (let n = 0; n < 200; n += 1) first200.add(Dopa.engine.suggestName(st, n));
  assert.strictEqual(first200.size, 200);
});
