'use strict';
// T-205 の検証（qa）：階級選択の画面が出す「ずれのペナルティ」の1行と、棒の長さ、view の階級の並びを、
// 企画書5節「適性からのずれ」の表の数値（このファイルに書く。config を読んで期待値にしない）から確かめる。
// 画面の部品（ui.weightCards）は DOM に触らない関数だけを vm に読み込んで呼ぶ。エンジンは本物。
//
// 期待値の出どころ：docs/game-design.md 5節「適性からのずれ」「階級の変更」、10節「減量の達人・減量苦」

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { engineFiles, ROOT } = require('../helpers/engine.js');

function load() {
  const sandbox = { console };
  sandbox.globalThis = sandbox;
  const context = vm.createContext(sandbox);
  const files = [...engineFiles(), path.join(ROOT, 'src', 'ui', 'screen-weight.js')];
  // screen-weight.js は ui.registerScreen を呼ぶ。登録の中身は要らないので、受けるだけの口を先に置く
  vm.runInContext('globalThis.Dopa = globalThis.Dopa || {};', context);
  const first = files.slice(0, files.length - 1);
  for (const f of first) vm.runInContext(fs.readFileSync(f, 'utf8'), context, { filename: path.relative(ROOT, f) });
  vm.runInContext('Dopa.ui = { registerScreen() {} };', context);
  const last = files[files.length - 1];
  vm.runInContext(fs.readFileSync(last, 'utf8'), context, { filename: path.relative(ROOT, last) });
  return sandbox.Dopa;
}

const Dopa = load();
const W = Dopa.ui.weightCards;
const ORDER = ['minimum', 'fly', 'bantam', 'feather', 'light', 'welter', 'middle'];
const norm = (s) => s.replace(/\s+/g, ' ').trim();

// 企画書5節の表から、1行の文を作る（diff：適性からの差。負が減量）
function expected(diff, perks) {
  if (diff === 0) return 'ずれのペナルティなし';
  if (diff < 0) {
    if (perks.includes('weightMaster')) return 'ずれのペナルティなし';
    const base = { 1: [0.9, 1.2], 2: [0.8, 1.5] }[-diff];
    const k = perks.includes('weightTrouble') ? 2 : 1;
    const sr = Math.round((1 - (1 - base[0]) * k) * 100) / 100;
    const ir = Math.round((1 + (base[1] - 1) * k) * 100) / 100;
    return 'スタミナ・タフネスの効き×' + sr + '　怪我×' + ir;
  }
  const up = { 1: 0.9, 2: 0.8 }[diff];
  return 'パンチ力の効き×' + up + '　相手が強くなる';
}

// 通しで階級選択の局面まで進める
function toWeight(seed, mode) {
  let st = Dopa.engine.create({ seed, mode, saved: [] });
  st = Dopa.engine.apply(st, { type: 'chooseMode', mode }).state;
  if (st.phase === 'create') st = Dopa.engine.apply(st, { type: 'createBoxer', name: '試験', style: 'fighter' }).state;
  while (st.phase === 'created') st = Dopa.engine.apply(st, { type: 'next' }).state;
  return st;
}

test('T-205 階級選択：view.choices は軽い順で、ずれのペナルティの1行は企画書5節の表どおり（特殊能力つきも）', () => {
  let seen = { down1: 0, down2: 0, up1: 0, up2: 0, master: 0, trouble: 0, fit: 0 };
  for (let seed = 1; seed <= 400; seed += 1) {
    const mode = ['normal', 'easy', 'veryEasy'][seed % 3];
    const st = toWeight(seed, mode);
    if (st.phase !== 'weightClass') continue;
    const v = Dopa.engine.view(st);
    const keys = Array.from(v.choices, (c) => c.key);
    assert.deepEqual(keys, ORDER.filter((k) => keys.includes(k)), 'seed ' + seed + ': 軽い順');
    const perks = Array.from(st.perks || []);
    v.choices.forEach((c) => {
      const text = norm(W.penaltyText(Dopa.config, c));
      assert.equal(text, norm(expected(c.diff, perks)), 'seed ' + seed + ' ' + c.key + ' diff=' + c.diff + ' perks=' + perks);
      assert.ok(!/評価|試合力|ライン/.test(text), '内部の点数の言葉を出さない');
      if (c.diff === 0) seen.fit += 1;
      else if (c.diff === -1) seen.down1 += 1;
      else if (c.diff === -2) seen.down2 += 1;
      else if (c.diff === 1) seen.up1 += 1;
      else if (c.diff === 2) seen.up2 += 1;
    });
    if (perks.includes('weightMaster')) seen.master += 1;
    if (perks.includes('weightTrouble')) seen.trouble += 1;
    // 印：適性（diff 0）・減量（負）・増量（正）
    v.choices.forEach((c) => assert.equal(W.markOf(c), c.diff === 0 ? 'fit' : c.diff < 0 ? 'down' : 'up'));
  }
  // 範囲の確認：±1 だけが選べる（企画書5節）ので ±2 は出ない。減量と増量と適性は少なくとも見た
  assert.ok(seen.down1 > 0 && seen.up1 > 0 && seen.fit > 0, JSON.stringify(seen));
  assert.equal(seen.down2 + seen.up2, 0, '適性から2つ離れた階級は選べない');
  assert.ok(seen.master > 0 && seen.trouble > 0, '減量の達人・減量苦の持ち主を通らなかった ' + JSON.stringify(seen));
});

test('T-205 階級選択：減量の達人でも「減量」の印は出て、ペナルティの行は「なし」（自己テストの前提の確認）', () => {
  // selftest-weight.js は「適性でないのにペナルティなし」を不合格にする。減量の達人だけはそれが正しい表示になる
  for (let seed = 1; seed <= 3000; seed += 1) {
    const st = toWeight(seed, 'normal');
    if (st.phase !== 'weightClass' || !(st.perks || []).includes('weightMaster')) continue;
    const down = Dopa.engine.view(st).choices.find((c) => c.diff < 0);
    if (!down) continue;
    assert.equal(norm(W.penaltyText(Dopa.config, down)), 'ずれのペナルティなし');
    assert.equal(W.markOf(down), 'down');
    return;
  }
  assert.fail('減量の達人で、減量側の階級を選べる選手が見つからなかった');
});
