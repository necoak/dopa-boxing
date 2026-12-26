'use strict';
// M7 の T-705「能力の上限を、分かった能力だけ渡す」のテスト。
// docs/api.md 7節 E48（view.abilities[].potential と印 state.boxer.ceilingSeen）。企画書3節「素質の天井」。D-188 (3)・D-190。
// 指紋（足した項目を除けば前と同じ）は tests/engine/text-tables.test.js・additions.test.js、鍵の並びは ceilings.test.js で見る。

const test = require('node:test');
const assert = require('node:assert');
const { loadEngine } = require('../helpers/engine.js');

const Dopa = loadEngine();
const config = Dopa.config;
const KEYS = Array.from(config.abilityKeys);
const J = (value) => JSON.stringify(value);
const copyOf = (value) => JSON.parse(J(value));
const MODES = ['normal', 'veryEasy'];
const CREATE_SEEDS = 1000; // 選手作成だけ（1つのシードで1つのスタイル）
const PLAY_SEEDS = 200; // 通しプレイ（通常と接待で同じシード。1000シードは T-705 の実装のときに、この数だけを変えて回した）

const potentials = (st) => Dopa.engine.view(st).abilities.map((a) => a.potential);
const potentialOf = (st, key) => Dopa.engine.view(st).abilities.find((a) => a.key === key).potential;

// 天井と条件を、エンジンの関数を使わずに state から計算する（企画書3節。境の数も直に書く）
function capOf(st, key) {
  const talent = config.perks.talents.find((t) => t.ability === key);
  return Math.min(100, st.boxer.ceilings[key] + (talent && st.perks.includes(talent.key) ? 5 : 0));
}
// 残りの境は10。科学ジムにいるあいだのスピンの終わりだけ25（E55。M7 の T-721）
const holds = (st, key, within = 10) => capOf(st, key) - st.abilities[key] <= within || st.abilities[key] >= 80;

function created(seed, mode, style) {
  let st = Dopa.engine.create({ seed, mode, saved: [] });
  st = Dopa.engine.apply(st, { type: 'chooseMode', mode }).state;
  return Dopa.engine.apply(st, { type: 'createBoxer', name: '上限' + seed, style }).state;
}

// 通しプレイ。back は使わず、quit はまれに選ぶ。onStep(before, action, out)
function play(seed, mode, onStep) {
  const pick = Dopa.rng.create((seed * 2654435769) >>> 0);
  let st = Dopa.engine.create({ seed, mode, saved: [] });
  for (let steps = 0; st.phase !== 'result'; steps += 1) {
    if (steps > 4000) throw new Error('終わらない（seed=' + seed + '）');
    const usable = Dopa.engine.actions(st).filter((a) => a.type !== 'back' && (a.type !== 'quit' || pick.int(80) === 0));
    let action;
    if (st.phase === 'mode') action = { type: 'chooseMode', mode };
    else if (st.phase === 'create') action = { type: 'createBoxer', name: '上限' + seed, style: config.styles[seed % 3].key };
    else if (st.phase === 'seniors') action = { type: 'chooseSeniors', ids: [] };
    else action = usable[pick.int(usable.length)];
    const out = Dopa.engine.apply(st, action);
    assert.ok(!out.events.some((e) => e.type === 'rejected'), 'はじかれた: ' + st.phase + ' / ' + action.type);
    onStep(st, action, out);
    st = out.state;
  }
  return st;
}

test('config：分かる境（残り10以内か80以上）と言葉', () => {
  assert.deepStrictEqual(copyOf(config.ceilings.reveal), { within: 10, from: 80 });
  assert.strictEqual(config.ceilings.unknownLabel, '？');
  assert.ok(typeof config.ceilings.freshLabel === 'string' && config.ceilings.freshLabel.length > 0);
  const ranks = config.ceilings.rankSteps.concat(config.ranks).map((r) => r.rank);
  for (const word of [config.ceilings.unknownLabel, config.ceilings.freshLabel]) assert.ok(!ranks.includes(word) && word !== config.ceilings.maxLabel);
});

test('局面 created は7つとも null で、印の入れ物も作らない（' + CREATE_SEEDS + 'シード×2モード）', () => {
  for (const mode of MODES) {
    for (let seed = 1; seed <= CREATE_SEEDS; seed += 1) {
      const st = created(seed, mode, config.styles[seed % 3].key);
      assert.strictEqual(st.phase, 'created');
      assert.deepStrictEqual(Array.from(potentials(st)), KEYS.map(() => null), mode + ':' + seed);
      assert.ok(!('ceilingSeen' in st.boxer), mode + ':' + seed);
    }
  }
});

test('通しプレイの全部の手：分かる時・分かったまま・fresh・MAX のリール・漏れない（' + PLAY_SEEDS + 'シード×2モード）', () => {
  const seen = { marks: 0, early: 0, freshInQueue: 0, freshAtResult: 0, doctorStop: 0, doctorStopMarks: 0, cappedReels: 0, fellBelow: 0, talentMoved: 0, leakChecks: 0 };
  for (const mode of MODES) {
    for (let seed = 1; seed <= PLAY_SEEDS; seed += 1) {
      const want = {}; // 能力のキー → 分かったスピンの番号（このテストの計算）
      let spins = 0;
      const end = play(seed, mode, (before, action, out) => {
        const st = out.state;
        if (!st.boxer) return;
        const where = mode + ':' + seed + ' 期' + st.term + ' ' + action.type;
        if (action.type === 'spin') {
          spins += 1;
          let marked = 0;
          for (const key of KEYS) {
            if (want[key] !== undefined || !holds(st, key, st.gym.key === 'science' ? 25 : 10)) continue;
            if (!holds(st, key)) seen.early += 1;
            want[key] = spins;
            marked += 1;
          }
          seen.marks += marked;
          if (st.ending === 'doctorStop') {
            seen.doctorStop += 1;
            seen.doctorStopMarks += marked;
          }
        }
        assert.strictEqual(st.spins, spins, where);
        // 印：分かったものだけ。1つもなければ入れ物もない
        assert.deepStrictEqual(copyOf(st.boxer.ceilingSeen || {}), want, where);
        if (!Object.keys(want).length) assert.ok(!('ceilingSeen' in st.boxer), where);

        const got = potentials(st);
        KEYS.forEach((key, i) => {
          const cap = capOf(st, key);
          const expect = want[key] === undefined
            ? null
            : { rank: Dopa.util.ceilingRankOf(cap), max: st.abilities[key] >= cap, fresh: want[key] === spins };
          assert.deepStrictEqual(copyOf(got[i]), expect, where + ' ' + key);
          if (!expect) return;
          if (!holds(st, key)) seen.fellBelow += 1;
          if (before.boxer && capOf(before, key) !== cap && want[key] < spins) seen.talentMoved += 1;
          if (expect.fresh && st.phase !== 'term' && st.phase !== 'result') seen.freshInQueue += 1;
          if (expect.fresh && st.phase === 'result') seen.freshAtResult += 1;
        });

        // 天井に着いていたリールの能力は、必ず分かっている
        for (const e of out.events) {
          if (e.type !== 'reelStopped' || !e.atCeiling) continue;
          seen.cappedReels += 1;
          assert.ok(got[KEYS.indexOf(e.ability)], where + ' ' + e.ability + ' は MAX なのに分からない');
        }

        // 漏れない：分からない能力の素の天井を全体の上限に替えても、7つの potential は同じ（1つずつ）
        const text = J(got);
        const probe = copyOf(st);
        for (const key of KEYS) {
          if (want[key] !== undefined) continue;
          const own = probe.boxer.ceilings[key];
          probe.boxer.ceilings[key] = config.abilityCap;
          assert.strictEqual(J(KEYS.map((k) => Dopa.boxer.potentialOf(probe, k))), text, where + ' ' + key + ' の天井が漏れる');
          probe.boxer.ceilings[key] = own;
          seen.leakChecks += 1;
        }
        // 画面が受け取る view でも同じ（分からない能力をまとめて替える）
        for (const key of KEYS) if (want[key] === undefined) probe.boxer.ceilings[key] = config.abilityCap;
        assert.strictEqual(J(potentials(probe)), text, where);
      });
      // 保存の記録と結果には足さない（特殊能力のキー noCeiling の値には当たらないように、項目の名前だけを見る）
      const row = Dopa.save.toRecord(end);
      for (const part of [row, end.result, Dopa.engine.view(end).result]) assert.ok(!/"[^"]*(potential|ceiling)[^"]*":/i.test(J(part)), mode + ':' + seed);
    }
  }
  // 空振りしていない（どの形も通っている）
  for (const [name, n] of Object.entries(seen)) assert.ok(n > 0, name + ' を1度も通っていない');
});

// 印のない、どの能力も条件を満たさない state（ボクサー。局面 term）
function quietState() {
  const st = play4term();
  st.perks = [];
  delete st.boxer.ceilingSeen;
  KEYS.forEach((k) => {
    st.boxer.ceilings[k] = 90;
    st.abilities[k] = 40;
  });
  return st;
}
function play4term() {
  let st = created(5, 'normal', 'boxer');
  while (st.phase !== 'term') {
    const usable = Dopa.engine.actions(st).filter((a) => a.type !== 'back');
    st = Dopa.engine.apply(st, st.phase === 'seniors' ? { type: 'chooseSeniors', ids: [] } : usable[0]).state;
  }
  return copyOf(st);
}

test('境：残り10ちょうど・80ちょうどで分かる。小数のまま比べ、切り捨てない。印がなくても落ちず fresh は false', () => {
  const st = quietState();
  assert.ok(potentials(st).every((p) => p === null));
  st.boxer.ceilings.power = 76;
  st.abilities.power = 65.99;
  assert.strictEqual(potentialOf(st, 'power'), null);
  st.abilities.power = 66;
  assert.deepStrictEqual(copyOf(potentialOf(st, 'power')), { rank: Dopa.util.ceilingRankOf(76), max: false, fresh: false });
  st.boxer.ceilings.speed = 100;
  st.abilities.speed = 79.99;
  assert.strictEqual(potentialOf(st, 'speed'), null);
  st.abilities.speed = 80;
  assert.deepStrictEqual(copyOf(potentialOf(st, 'speed')), { rank: 'SS', max: false, fresh: false });
  st.abilities.power = 76;
  assert.strictEqual(potentialOf(st, 'power').max, true);
  // view は印を作らない
  assert.ok(!('ceilingSeen' in st.boxer));
});

test('境は config.ceilings.reveal の値だけで決まる', () => {
  const Other = loadEngine();
  const st = quietState();
  st.abilities.power = 60;
  const known = (within, from) => {
    Other.config.ceilings.reveal = { within, from };
    return Other.engine.view(st).abilities.filter((a) => a.potential).map((a) => a.key).join();
  };
  assert.strictEqual(known(10, 80), '');
  assert.strictEqual(known(30, 80), 'power');
  assert.strictEqual(known(10, 60), 'power');
  assert.strictEqual(known(29.9, 60.1), '');
});

test('一度分かったら、値が下がっても・才で天井が動いても null に戻らない（rank は今の天井の字、max は今の値で決まる）', () => {
  const st = quietState();
  st.spins = 7;
  st.boxer.ceilings.power = 86;
  st.boxer.ceilingSeen = { power: 6 };
  st.abilities.power = 86;
  assert.deepStrictEqual(copyOf(potentialOf(st, 'power')), { rank: 'S', max: true, fresh: false });
  st.abilities.power = 50;
  assert.deepStrictEqual(copyOf(potentialOf(st, 'power')), { rank: 'S', max: false, fresh: false });
  st.perks.push(config.perks.talents.find((t) => t.ability === 'power').key);
  assert.deepStrictEqual(copyOf(potentialOf(st, 'power')), { rank: 'S+', max: false, fresh: false });
  st.spins = 6;
  assert.strictEqual(potentialOf(st, 'power').fresh, true);
});

test('Dopa.sim.playOne：行の後ろに potentialKnown・potentialFirstSpin。stats の項目は変えない', () => {
  let none = 0;
  const rows = [];
  for (const mode of MODES) {
    for (let seed = 1; seed <= 60; seed += 1) {
      const row = Dopa.sim.playOne({ seed, mode });
      rows.push(row);
      assert.deepStrictEqual(Object.keys(row).slice(-2), ['potentialKnown', 'potentialFirstSpin']);
      assert.ok(Number.isInteger(row.potentialKnown) && row.potentialKnown >= 0 && row.potentialKnown <= KEYS.length);
      if (row.potentialKnown === 0) {
        none += 1;
        assert.strictEqual(row.potentialFirstSpin, null);
      } else {
        assert.ok(Number.isInteger(row.potentialFirstSpin) && row.potentialFirstSpin >= 1 && row.potentialFirstSpin <= row.spins);
      }
    }
  }
  assert.ok(none < rows.length);
  assert.ok(!Object.keys(Dopa.sim.stats(rows)).some((k) => /potential/i.test(k)));
});
