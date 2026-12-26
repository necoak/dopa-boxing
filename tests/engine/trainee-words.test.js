'use strict';
// M7 の T-727「高4」をなくす（docs/api.md 7節 E58。D-198 (5)）のテスト。
// 高校を出てプロになる前（練習生）の、期の呼び方・級の言葉・道のりの1段目。

const test = require('node:test');
const assert = require('node:assert');
const { loadEngine } = require('../helpers/engine.js');
const { walk } = require('../helpers/walk.js');

const Dopa = loadEngine();
const config = Dopa.config;
const J = (value) => JSON.stringify(value);
const MODES = ['normal', 'veryEasy'];
const SEEDS = Number(process.env.TRAINEE_SEEDS || 1000);
const HIGH = config.career.highschoolTerms;
const BAD = /高([4-9]|[1-9]\d)/; // 高校は3年まで

test('E58：言葉は「練習生」。termLabel(state) は級によらず termLabelOf(term) と同じ', () => {
  assert.strictEqual(config.career.traineeLabel, '練習生');
  for (const classKey of ['highschool', 'c', 'a']) {
    for (let term = 0; term <= 12; term += 1) assert.strictEqual(Dopa.career.termLabel({ term, career: { classKey } }), Dopa.career.termLabelOf(term));
  }
});

test('E58：全部の手で「高4」以上がどこにも出ない・期の番号だけで言葉が決まる（' + SEEDS + 'シード×2モード）', () => {
  const seen = { school: 0, trainee: 0, pro: 0, first: 0, second: 0, third: 0, thirdFail: 0, retakeTerm: 0, record: 0 };
  for (const mode of MODES) {
    for (let seed = 1; seed <= SEEDS; seed += 1) {
      // プロテストは何度でも受け直す（3回目の不合格まで通す）
      const choose = (st) => (st.phase === 'proTest' && st.queue[0].data.ask ? { type: 'answer', yes: true } : null);
      const end = walk(Dopa, { seed, mode, choose }, (before, action, out) => {
        const st = out.state;
        const where = mode + ':' + seed + ' 期' + st.term + ' ' + action.type;
        assert.ok(!BAD.test(J(out.events)), where);
        for (const ev of out.events) {
          if (ev.type !== 'proTestResult') continue;
          const nth = before.career.proTestAttempts + 1;
          seen[['first', 'second', 'third'][nth - 1]] += 1;
          if (nth === 3 && !ev.passed) seen.thirdFail += 1;
        }
        const v = Dopa.engine.view(st);
        assert.ok(!BAD.test(J(v)), where);
        if (!st.career) return;
        assert.strictEqual(v.boxer.label, Dopa.career.termLabelOf(st.term), where);
        const first = v.goal && v.goal.ladder[0];
        if (first) assert.strictEqual(first.key, 'highschool');
        if (st.career.classKey !== 'highschool') {
          seen.pro += 1;
          assert.strictEqual(v.career.classLabel, config.career.classes.find((c) => c.key === st.career.classKey).label, where);
          if (first) assert.strictEqual(J([first.label, first.state]), J(['高校', 'done']), where);
          return;
        }
        assert.strictEqual(v.career.classKey, 'highschool');
        const trainee = st.term >= HIGH;
        seen[trainee ? 'trainee' : 'school'] += 1;
        assert.strictEqual(v.career.classLabel, trainee ? '練習生' : '高校', where);
        assert.match(v.boxer.label, trainee ? /^\d+歳 [春秋]$/ : /^高[1-3][春秋]$/, where);
        if (first) assert.strictEqual(J([first.label, first.state]), J([trainee ? '練習生' : '高校', 'now']), where);
        if (trainee && st.phase === 'term') {
          seen.retakeTerm += 1;
          assert.strictEqual(v.condition.noFight, 'retake', where);
          assert.strictEqual(v.goal.key, 'proTest', where);
        }
      });
      const record = Dopa.save.toRecord(end);
      if (record) {
        seen.record += 1;
        assert.ok(!BAD.test(J(record)), mode + ':' + seed);
      }
    }
  }
  for (const [name, n] of Object.entries(seen)) assert.ok(n > 0, name + ' を1度も通っていない ' + J(seen));
});
