'use strict';
// 特殊能力の説明（note）のテスト（T-204 に含める小さな直し）。
// 企画書10節「特殊能力」。画面は説明を作らず、config.perks の note をそのまま描く（UIはルールを持たない）。
// 通常（〇〇の才）にも note があり、view.perks・view.gacha の perks に空でない説明が届くことを確かめる。

const test = require('node:test');
const assert = require('node:assert');
const { loadEngine } = require('../helpers/engine.js');

const Dopa = loadEngine();
const config = Dopa.config;

function step(st, action) {
  const out = Dopa.engine.apply(st, action);
  const bad = out.events.find((e) => e.type === 'rejected');
  if (bad) throw new Error('はじかれた: ' + action.type + ' / ' + bad.reason + '（phase=' + st.phase + '）');
  return out;
}

test('全部の特殊能力（通常・レア・マイナス）に空でない note がある', () => {
  const groups = { talents: config.perks.talents, rare: config.perks.rare, minus: config.perks.minus };
  for (const [group, list] of Object.entries(groups)) {
    assert.ok(list.length > 0, group + ' が空');
    for (const def of list) {
      assert.strictEqual(typeof def.note, 'string', group + '.' + def.key + ' の note が文字列でない');
      assert.ok(def.note.trim().length > 0, group + '.' + def.key + ' の note が空');
    }
  }
  assert.strictEqual(config.perks.talents.length, 7);
});

test('通常（〇〇の才）の note は、レア・マイナスのいちばん長い note より長くない（幅320に収める）', () => {
  const longest = Math.max(...config.perks.rare.concat(config.perks.minus).map((d) => d.note.length));
  for (const def of config.perks.talents) {
    assert.ok(def.note.length <= longest, def.key + ' の note が長すぎる（' + def.note.length + ' > ' + longest + '）');
  }
});

test('通常（〇〇の才）の note は、その才の能力の名前を含む（説明が能力と食い違わない）', () => {
  for (const def of config.perks.talents) {
    const ability = config.abilities.find((a) => a.key === def.ability);
    assert.ok(ability, def.key + ' の能力 ' + def.ability + ' が config.abilities にない');
    assert.ok(def.note.includes(ability.label), def.key + ' の note に「' + ability.label + '」がない');
  }
});

test('選手作成で持った特殊能力は、view.perks と view.gacha の perks に config の note のまま届く（通常を含む）', () => {
  const seenKinds = new Set();
  for (let seed = 1; seed <= 400; seed++) {
    let st = Dopa.engine.create({ seed });
    st = step(st, { type: 'chooseMode', mode: 'normal' }).state;
    const out = step(st, { type: 'createBoxer', name: '説明', style: 'boxer' });
    const v = Dopa.engine.view(out.state);
    if (!out.state.perks.length) continue;

    assert.strictEqual(v.perks.length, out.state.perks.length);
    for (const p of v.perks) {
      const def = Dopa.perk.get(p.key);
      assert.ok(p.note && p.note.length > 0, 'seed=' + seed + ' の ' + p.key + ' の note が空');
      assert.strictEqual(p.note, def.note);
      seenKinds.add(p.kind);
    }

    const talentReel = v.gacha.reels.find((r) => r.kind === 'talent');
    assert.ok(talentReel, 'seed=' + seed + ' に素質のリールがない');
    for (const p of talentReel.perks) {
      assert.ok(p.note && p.note.length > 0, 'seed=' + seed + ' の gacha の ' + p.key + ' の note が空');
      assert.strictEqual(p.note, Dopa.perk.get(p.key).note);
    }

    // イベントは key だけを持つ（docs/api.md 3節）。key から引いた説明も空でない
    for (const e of out.events.filter((x) => x.type === 'perkGained')) {
      assert.ok(Dopa.perk.get(e.perk).note.length > 0, 'perkGained の ' + e.perk + ' の note が空');
    }
    if (seenKinds.has('talent') && seenKinds.has('rare') && seenKinds.has('minus')) break;
  }
  assert.ok(seenKinds.has('talent'), '400人のうちに通常の特殊能力を持った選手がいない（テストの前提が崩れた）');
});
