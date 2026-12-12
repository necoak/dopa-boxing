'use strict';
// 難易度モードの検査（M1.6・T-170 の独立検証。qa）。
//
// 企画書14節の文から先に決めた期待値を書く（実装の config を読んで期待値にしない）：
//  - 能力の上限は3モードとも100。接待・超接待でも、旧い上限（85・75）で止まらず、それより上まで育ちうる
//  - 違いは「得られる経験値の基礎が少ない」こと：通常 1.0 ＞ 接待 ＞ 超接待 ＞ 0（練習・試合とも）
//  - モード選択の選択肢の説明に「上限」「小粒」を使わず、経験値の倍率が出る
//  - 能力は、どのモードでも0〜100に収まる
//  - ドクターストップが出ないのは超接待だけ（重傷）。通常・接待は出うる

const test = require('node:test');
const assert = require('node:assert');
const { loadEngine } = require('../helpers/engine.js');

const Dopa = loadEngine();
const ABILITIES = ['power', 'speed', 'toughness', 'technique', 'stamina', 'guts', 'recovery'];

function basic(st, acts, mode) {
  const has = (type) => acts.find((a) => a.type === type);
  switch (st.phase) {
    case 'mode':
      return { type: 'chooseMode', mode };
    case 'create':
      return { type: 'createBoxer', name: '', style: 'fighter' };
    case 'weightClass':
      return acts.find((a) => a.type === 'chooseWeightClass');
    case 'seniors':
      return { type: 'chooseSeniors', ids: [] };
    case 'gym':
      return acts.find((a) => a.type === 'chooseGym' && a.gym === 'town') || acts.find((a) => a.type === 'chooseGym');
    case 'advice':
      return { type: 'answer', yes: true };
    case 'transfer':
      return { type: 'answer', yes: false };
    case 'proTest':
      if (st.queue[0] && st.queue[0].data.ask) return { type: 'answer', yes: true };
      return { type: 'next' };
    case 'titleChoice':
      return { type: 'titleAction', choice: 'defend' };
    case 'classChange':
      return has('cancel');
    case 'term':
      return { type: 'spin' };
    case 'result':
      return { type: 'finish' };
    default:
      return has('next') || acts[0];
  }
}

// 1人を結果の画面まで遊ばせ、見たもの（能力の最大・練習の倍率・ドクターストップの有無）を返す
function play(seed, mode) {
  let st = Dopa.engine.create({ seed, mode });
  const seen = { maxAbility: 0, minAbility: 100, mults: [], modeParts: new Set(), doctorStop: false, ending: null };
  let guard = 0;
  while (st.phase !== 'result') {
    guard += 1;
    assert.ok(guard < 4000, '終わらない seed=' + seed + ' mode=' + mode);
    const acts = Dopa.engine.actions(st);
    const action = basic(st, acts, mode);
    const out = Dopa.engine.apply(st, action);
    assert.ok(!out.events.find((e) => e.type === 'rejected'), 'はじかれた ' + st.phase + ' ' + JSON.stringify(action));
    for (const e of out.events) {
      if (e.type === 'growthDetail') {
        seen.mults.push(e.parts.total);
        seen.modeParts.add(e.parts.mode);
      }
    }
    st = out.state;
    if (st.abilities) {
      for (const k of ABILITIES) {
        if (typeof st.abilities[k] === 'number') {
          seen.maxAbility = Math.max(seen.maxAbility, st.abilities[k]);
          seen.minAbility = Math.min(seen.minAbility, st.abilities[k]);
        }
      }
    }
  }
  seen.ending = st.ending;
  return seen;
}

const N = 150;
const results = {};
function all(mode) {
  if (!results[mode]) {
    results[mode] = [];
    for (let seed = 1; seed <= N; seed += 1) results[mode].push(play(seed, mode));
  }
  return results[mode];
}

test('モード選択の選択肢：説明に「上限」「小粒」を使わず、経験値の倍率が通常 1.0 ＞ 接待 ＞ 超接待 ＞ 0 で並ぶ（企画書14節）', () => {
  const choices = Dopa.engine.view(Dopa.engine.create({ seed: 1 })).choices;
  const by = Object.fromEntries(choices.map((c) => [c.key, c]));
  assert.strictEqual(choices.map((c) => c.label).join(','), '通常,接待,超接待');
  assert.strictEqual(by.normal.growthRate, 1.0);
  assert.ok(by.easy.growthRate < 1.0, '接待が1.0より小さくない');
  assert.ok(by.veryEasy.growthRate < by.easy.growthRate, '超接待が接待より小さくない');
  assert.ok(by.veryEasy.growthRate > 0, '超接待が0以下');
  for (const c of choices) {
    assert.ok(c.abilityCap === 100, c.key + ' の上限が100でない');
    assert.ok(!/上限|小粒/.test(c.note), c.key + ' の説明に上限・小粒: ' + c.note);
    assert.ok([...c.note].length <= 27, c.key + ' の説明が27文字を超える');
  }
});

test('能力は、3モードとも0〜100に収まる（通しプレイ150人ずつ）', () => {
  for (const mode of ['normal', 'easy', 'veryEasy']) {
    for (const s of all(mode)) {
      assert.ok(s.maxAbility <= 100, mode + ': 能力が100を超えた ' + s.maxAbility);
      assert.ok(s.minAbility >= 0, mode + ': 能力が0を下回った');
    }
  }
});

test('接待は旧い上限85より、超接待は旧い上限75より上まで能力が育つ人が出る（上限をやめた。issue #5）', () => {
  const maxOf = (mode) => Math.max(...all(mode).map((s) => s.maxAbility));
  assert.ok(maxOf('easy') > 85, '接待で85を超える能力が出ない: ' + maxOf('easy'));
  assert.ok(maxOf('veryEasy') > 75, '超接待で75を超える能力が出ない: ' + maxOf('veryEasy'));
  // 旧い上限の値で能力が止まっていない：85や75ちょうどに溜まる人の数が、極端でない
  const stuck = (mode, cap) => all(mode).filter((s) => s.maxAbility === cap).length;
  assert.ok(stuck('easy', 85) < N * 0.2, '接待で85に張り付く人が多い');
  assert.ok(stuck('veryEasy', 75) < N * 0.2, '超接待で75に張り付く人が多い');
});

test('練習の経験値の倍率：接待は通常より小さく、超接待は接待より小さい（同じ期の練習で。企画書14節）', () => {
  const mean = (mode) => {
    const xs = [].concat(...all(mode).map((s) => s.mults));
    assert.ok(xs.length > 1000, mode + ': 測れる練習が少ない');
    return xs.reduce((a, b) => a + b, 0) / xs.length;
  };
  const n = mean('normal');
  const e = mean('easy');
  const v = mean('veryEasy');
  assert.ok(n > e, '通常 ' + n + ' が 接待 ' + e + ' より大きくない');
  assert.ok(e > v, '接待 ' + e + ' が 超接待 ' + v + ' より大きくない');
  assert.ok(v > 0);
  // growthDetail に出る「モードの倍率」：通常は1.0だけ、接待・超接待は1.0未満の1つの値
  const parts = (mode) => [...new Set([].concat(...all(mode).map((s) => [...s.modeParts])))];
  assert.strictEqual(parts('normal').join(','), '1');
  assert.strictEqual(parts('easy').length, 1);
  assert.strictEqual(parts('veryEasy').length, 1);
  assert.ok(parts('veryEasy')[0] < parts('easy')[0] && parts('easy')[0] < 1);
});

test('ドクターストップで終わるのは通常・接待だけ。超接待は終わらない（企画書14節）', () => {
  const ds = (mode) => all(mode).filter((s) => s.ending === 'doctorStop').length;
  assert.strictEqual(ds('veryEasy'), 0);
  assert.ok(ds('normal') > 0, '通常でドクターストップが出ない');
});
