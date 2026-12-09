'use strict';
// T-202（M2：画面が要る値をエンジンに足す。E1〜E5）の検証役のテスト。
//
// tests/engine/additions.test.js（dev-engine）が見ていない所を、docs/api.md 7節と企画書から書いた形で足す：
//  - E1：モード（接待・超接待）の補正が目安に入っていること（additions のテストは通常モードだけ）
//  - E2：「2期続けて」を、エンジンの内部の数ではなく、外から測った見込みの並びで確かめる
//  - E2：「次に断るとジムを離れる」が、実際に断ったときの結果と同じ。倍率が次の期の練習と同じ
// 期待値は config の値と企画書の式から書く（additions の道具は使わない）。

const test = require('node:test');
const assert = require('node:assert');
const { loadEngine } = require('../helpers/engine.js');

const Dopa = loadEngine();
const config = Dopa.config;
const MODES = config.modes.map((m) => m.key);

function modeDef(key) {
  return config.modes.find((m) => m.key === key);
}

// 王座を獲って、最初に「王座を獲ったあとの選択」が出た状態を返す
function titleChoiceState(seed, mode) {
  let st = Dopa.engine.create({ seed, mode });
  for (let guard = 0; guard < 4000 && st.phase !== 'result'; guard += 1) {
    if (st.phase === 'titleChoice') return st;
    const acts = Dopa.engine.actions(st).filter((a) => a.type !== 'back' && a.type !== 'quit');
    let action = acts[0];
    if (st.phase === 'advice' || st.phase === 'transfer') action = { type: 'answer', yes: false };
    if (st.phase === 'classChange') action = acts[acts.length - 1];
    st = Dopa.engine.apply(st, action).state;
  }
  return null;
}

test('E1：接待・超接待の補正が winChance に入っている（相手の試合力 + モードの補正）', () => {
  let st = null;
  for (let seed = 1; seed <= 300 && !st; seed += 1) st = titleChoiceState(seed, 'veryEasy');
  assert.ok(st, '王座を獲る選手が見つかる');
  const view0 = Dopa.engine.view(st);
  assert.ok(view0.choices.some((c) => c.key === 'defend'));

  const chances = {};
  for (const key of MODES) {
    const clone = structuredClone(st);
    clone.mode = key;
    const choices = Dopa.engine.view(clone).choices;
    const c = st.career;
    const wc = config.weightClasses.find((w) => w.key === st.boxer.weightClass);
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
    const title = config.career.titles.find((t) => t.key === c.title);
    const gym = Dopa.gym.opponentBonus(st.gym.rank);
    const shift = (st.boxer.shift && st.boxer.shift.opponentBonus) || 0;
    const kinds = config.fight.kinds;
    const defend = choices.find((x) => x.key === 'defend');
    const oppDefend =
      kinds.find((k) => k.key === title.fight).opponent +
      wc[title.wall] +
      c.defenses * config.fight.defenseOpponentPerCount +
      gym +
      shift +
      modeDef(key).opponentOffset;
    const wantDefend = Math.round((1 / (1 + Math.exp(-(own - oppDefend) / config.fight.logisticScale))) * 1000) / 1000;
    assert.ok(Math.abs(defend.winChance - wantDefend) <= 0.0011, key + ' defend ' + defend.winChance + ' / ' + wantDefend);
    chances[key] = defend.winChance;

    const up = choices.find((x) => x.key === 'moveUp');
    if (up) {
      const next = config.career.titles.find((t) => t.key === title.next);
      const oppUp = kinds.find((k) => k.key === next.fight).opponent + wc[next.wall] + gym + shift + modeDef(key).opponentOffset;
      const wantUp = Math.round((1 / (1 + Math.exp(-(own - oppUp) / config.fight.logisticScale))) * 1000) / 1000;
      assert.ok(Math.abs(up.winChance - wantUp) <= 0.0011, key + ' moveUp ' + up.winChance + ' / ' + wantUp);
    }
  }
  assert.ok(chances.veryEasy >= chances.easy && chances.easy >= chances.normal, '接待ほど目安が高い: ' + JSON.stringify(chances));
  assert.ok(chances.veryEasy > chances.normal, 'モードの補正が目安に効いている');
});

// 見込み（王座に届く確率の目安）が基準未満の期の並びを、spin のあとの state から外で数える。
// 昇格・挑戦の声が出た期は、数えたあとに見込みの材料が動く（c.nextFight など）ので、その並びは測れない（null）
test('E2：hopeless は「見込みが hopelessRate 未満の期が hopelessTerms 期続いた」勧告でだけ true（外から数えた並びと一致）', () => {
  const rate = config.career.advice.hopelessRate;
  const need = config.career.advice.hopelessTerms;
  const seen = { checked: 0, hopeless: 0, notHopeless: 0 };
  for (const mode of MODES) {
    for (let seed = 1; seed <= 120; seed += 1) {
      let st = Dopa.engine.create({ seed, mode });
      let run = 0; // null は測れない
      for (let guard = 0; guard < 4000 && st.phase !== 'result'; guard += 1) {
        const view = Dopa.engine.view(st);
        if (st.phase === 'advice' && !view.current.champion && run !== null) {
          seen.checked += 1;
          assert.strictEqual(view.current.hopeless, run >= need, mode + ' seed=' + seed + ' run=' + run);
          if (view.current.hopeless) seen.hopeless += 1;
          else seen.notHopeless += 1;
        }
        if (st.phase === 'advice' && view.current.champion) assert.strictEqual(view.current.hopeless, false, '王者への勧告では false');
        const acts = Dopa.engine.actions(st).filter((a) => a.type !== 'back' && a.type !== 'quit');
        let action = acts[0];
        if (st.phase === 'advice') action = { type: 'answer', yes: false };
        if (st.phase === 'transfer') action = { type: 'answer', yes: false };
        if (st.phase === 'classChange') action = acts[acts.length - 1];
        const out = Dopa.engine.apply(st, action);
        if (action.type === 'spin' && out.state.career && !out.state.ending) {
          const s2 = out.state;
          if (s2.career.title || s2.career.classKey === 'highschool') run = 0;
          else if (out.events.some((e) => e.type === 'promoted' || e.type === 'challengeOffered')) run = null;
          else if (Dopa.career.titleHopeChance(s2, modeDef(s2.mode)) < rate) run = run === null ? null : run + 1;
          else run = 0;
        }
        st = out.state;
      }
    }
  }
  assert.ok(seen.hopeless > 20 && seen.notHopeless > 20, JSON.stringify(seen));
});

test('E2：leavesIfRefused と refuseTrainingRate は、実際に断った結果と同じ（ジムを離れる／次の期の練習の信頼の倍率）', () => {
  const seen = { leaves: 0, stays: 0, rates: 0 };
  for (let seed = 1; seed <= 150; seed += 1) {
    let st = Dopa.engine.create({ seed, mode: 'normal' });
    for (let guard = 0; guard < 4000 && st.phase !== 'result'; guard += 1) {
      const acts = Dopa.engine.actions(st).filter((a) => a.type !== 'back' && a.type !== 'quit');
      let action = acts[0];
      if (st.phase === 'transfer') action = { type: 'answer', yes: false };
      if (st.phase === 'classChange') action = acts[acts.length - 1];
      if (st.phase === 'advice') {
        const cur = Dopa.engine.view(st).current;
        const out = Dopa.engine.apply(st, { type: 'answer', yes: false });
        if (!cur.champion) {
          assert.strictEqual(out.state.ending === 'gymLeft', cur.leavesIfRefused, 'seed=' + seed);
          if (cur.leavesIfRefused) seen.leaves += 1;
          else seen.stays += 1;
        }
        if (!out.state.ending && out.state.phase === 'term') {
          const spin = Dopa.engine.apply(out.state, { type: 'spin' });
          const detail = spin.events.find((e) => e.type === 'growthDetail');
          assert.ok(Math.abs(detail.parts.trust - cur.refuseTrainingRate) < 0.0006, 'seed=' + seed + ' ' + detail.parts.trust + ' / ' + cur.refuseTrainingRate);
          seen.rates += 1;
        }
        st = out.state;
        continue;
      }
      st = Dopa.engine.apply(st, action).state;
    }
  }
  assert.ok(seen.leaves > 0 && seen.stays > 0 && seen.rates > 20, JSON.stringify(seen));
});
