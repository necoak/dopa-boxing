'use strict';
// T-205：局面 classChange の view.current に、変えられる残りの回数（left）と1プレイで変えられる回数（max）、
// 昇格のとき（at が promote）の昇格先の級の表示名（toLabel）を足す。足すだけで、乱数を引かず、state を書き換えない。

const test = require('node:test');
const assert = require('node:assert');
const { loadEngine } = require('../helpers/engine.js');

const Dopa = loadEngine();
const config = Dopa.config;
const MODES = ['normal', 'easy', 'veryEasy'];

// 通しプレイ。階級の変更の局面では、変えられるなら毎回ちがう階級に変える。
// 王座の選択では、選べるなら「階級を変える」を選ぶ（titleVacate の局面も通るように）。
// 階級の変更の局面に来るたびに { view, classChanges } を残す
function play(seed) {
  const mode = MODES[seed % MODES.length];
  let st = Dopa.engine.create({ seed, mode, saved: [] });
  const seen = [];
  let guard = 0;
  while (st.phase !== 'result') {
    guard += 1;
    if (guard > 4000) throw new Error('終わらない（seed=' + seed + '）');
    const acts = Dopa.engine.actions(st).filter((a) => a.type !== 'back' && a.type !== 'quit');
    let action = acts[0];
    if (st.phase === 'mode') action = { type: 'chooseMode', mode };
    else if (st.phase === 'create') action = { type: 'createBoxer', name: '試験体', style: config.styles[seed % config.styles.length].key };
    else if (st.phase === 'advice') action = { type: 'answer', yes: false };
    else if (st.phase === 'titleChoice') {
      const change = acts.find((a) => a.type === 'titleAction' && a.choice === 'changeClass');
      if (change) action = change;
    } else if (st.phase === 'classChange') {
      const before = JSON.stringify(st);
      seen.push({ view: Dopa.engine.view(st), classChanges: st.career.classChanges, at: st.queue[0].data.at });
      assert.strictEqual(JSON.stringify(st), before, 'view が state を書き換えた');
      const other = acts.find((a) => a.type === 'chooseWeightClass' && a.weightClass !== st.boxer.weightClass);
      if (other && st.career.classChanges < config.classShift.maxChanges) action = other;
      else action = acts.find((a) => a.type === 'chooseWeightClass' && a.weightClass === st.boxer.weightClass) || acts[0];
    } else if (st.phase === 'transfer') action = { type: 'answer', yes: seed % 2 === 0 };
    const out = Dopa.engine.apply(st, action);
    const bad = out.events.find((e) => e.type === 'rejected');
    if (bad) throw new Error('はじかれた: ' + action.type + ' / ' + bad.reason + '（phase=' + st.phase + '）');
    st = out.state;
  }
  return seen;
}

const SEEDS = Array.from({ length: 120 }, (_, i) => i + 1);
const SEEN = SEEDS.map((seed) => ({ seed, seen: play(seed) }));
const ALL = SEEN.flatMap((p) => p.seen);

test('T-205: 階級の変更の局面を、プロ転向・昇格・王座の返上のどれでも通る', () => {
  const ats = new Set(ALL.map((s) => s.at));
  for (const at of ['proDebut', 'promote', 'titleVacate']) assert.ok(ats.has(at), at + ' の局面を通っていない');
});

test('T-205: view.current.left は maxChanges − 変えた回数（0 以上の整数）、max は maxChanges', () => {
  for (const s of ALL) {
    const cur = s.view.current;
    assert.strictEqual(cur.max, config.classShift.maxChanges);
    assert.strictEqual(cur.left, config.classShift.maxChanges - s.classChanges);
    assert.ok(Number.isInteger(cur.left) && cur.left >= 0);
  }
});

test('T-205: 階級を変えるたびに left が1減る', () => {
  let checked = 0;
  for (const p of SEEN) {
    for (let i = 1; i < p.seen.length; i += 1) {
      const prev = p.seen[i - 1];
      const cur = p.seen[i];
      // 前の局面で変えた（変えた回数が1増えた）なら、left は1減っている
      assert.strictEqual(prev.view.current.left - cur.view.current.left, cur.classChanges - prev.classChanges);
      if (cur.classChanges === prev.classChanges + 1) {
        assert.strictEqual(cur.view.current.left, prev.view.current.left - 1);
        checked += 1;
      }
    }
  }
  assert.ok(checked > 0, '変えたあとにもう一度局面を通った例がない');
});

test('T-205: at が promote のとき toLabel は昇格先の級の label、ほかの at では toLabel を入れない', () => {
  let promotes = 0;
  for (const s of ALL) {
    const cur = s.view.current;
    if (cur.at === 'promote') {
      const def = config.career.classes.find((c) => c.key === cur.to);
      assert.ok(def, '昇格先の級が config にない: ' + cur.to);
      assert.strictEqual(cur.toLabel, def.label);
      promotes += 1;
    } else {
      assert.ok(!('toLabel' in cur));
    }
  }
  assert.ok(promotes > 0);
});

test('T-205: 局面 classChange 以外では view.current に left・max・toLabel を足さない', () => {
  const st = Dopa.engine.create({ seed: 5, mode: 'normal', saved: [] });
  const v = Dopa.engine.view(st);
  assert.ok(v.current === null || !('left' in v.current));
});
