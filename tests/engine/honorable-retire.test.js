'use strict';
// T-522「勇退できる人と勧告の理由の言葉」のテスト（docs/backlog.md M5 の T-522。D-182 (1)(3)・D-183・D-184・D-185）。
// - 勇退の条件（Dopa.career.canHonorablyRetire）は、王座を一度でも獲った かつ（28歳以上 または 通算の防衛3回以上）。
//   いま王座を持っているかは見ない（企画書 D-003・D-015）
// - 勇退として扱う場面：titlechoice の「勇退する」と王者への勧告を受けたとき（今のまま）に、自分でやめる（quit。王座の有無を
//   問わない）と、ふつうの勧告を受けたとき（answer yes）を足す。どちらも勇退の条件を満たしていれば勇退、満たしていなければ今のまま
// - 3回目に断ってジムを離れる（gymLeft）・年齢上限・ドクターストップ・プロテストは今のまま
// - titleChoice の出る期・選択肢・view.goal.honorable・Dopa.outlook・Dopa.sim の方針は変えない（王座を持っている間だけ見る）
// - 勧告の理由の言葉（losingStreak・noWin・oldNoTitle の note）はモードで変わる数を持たない。勇退の称号の説明は王座を持ったままに限らない
// 条件はエンジンの関数を呼ばずに、state と config から数え直す。

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { loadEngine, engineFiles, ROOT } = require('../helpers/engine.js');

const Dopa = loadEngine();
const config = Dopa.config;
const J = (value) => JSON.stringify(value);
const TITLES = ['domestic', 'pacific', 'world'];
const HON = config.career.honorableRetire;
const ENDINGS = ['honorable', 'quit', 'advised'];

// 勇退の条件を state と config から数える（エンジンの関数は呼ばない）。年齢は操作をかけた時点の期で見る
function conditionMet(D, st) {
  const c = st.career;
  if (TITLES.indexOf(c.bestTitle) < 0) return false;
  return D.career.ageOf(st.term) >= HON.minAge || c.defenses >= HON.minDefenses;
}

function who(st) {
  if (!st.career) return 'setup';
  if (st.career.title) return 'champion';
  return TITLES.indexOf(st.career.bestTitle) >= 0 ? 'exChampion' : 'never';
}

// 通しプレイ。操作の選び方はエンジンと別の乱数（pick）で決めるので、写しのエンジンでも同じ選び方になる。
// o.policy：titleChoice での選び方。'defend'（いつも防衛。勇退しない）・'moveUp'（上があれば挑む）・'mixed'（28歳まで上に挑み、
//   勇退できれば勇退）。o.advice：'accept'・'refuse'・'mix'（ふつうの勧告。王者への勧告も同じ）。o.quitEvery：自分でやめられる期に
//   1/quitEvery でやめる（0 でやめない）。onStep(before, action, out)
function drive(D, seed, mode, o, onStep) {
  const pick = D.rng.create((seed * 2246822519 + 7) >>> 0);
  let st = D.engine.create({ seed, mode });
  let steps = 0;
  while (st.phase !== 'result') {
    steps += 1;
    if (steps > 4000) throw new Error('終わらない（seed=' + seed + '）');
    const usable = D.engine.actions(st).filter((a) => a.type !== 'back' && a.type !== 'quit');
    let action;
    if (st.phase === 'mode') action = { type: 'chooseMode', mode };
    else if (st.phase === 'create') action = { type: 'createBoxer', name: '花道' + seed, style: usable[pick.int(usable.length)].style };
    else if (st.phase === 'term') {
      const roll = pick.int(Math.max(1, o.quitEvery || 1));
      action = o.quitEvery && roll === 0 && D.engine.actions(st).some((a) => a.type === 'quit') ? { type: 'quit' } : { type: 'spin' };
    } else if (st.phase === 'advice') {
      const yes = o.advice === 'accept' ? true : o.advice === 'refuse' ? false : pick.int(2) === 0;
      action = { type: 'answer', yes };
    } else if (st.phase === 'titleChoice') {
      const has = (choice) => usable.some((a) => a.type === 'titleAction' && a.choice === choice);
      const young = D.career.ageOf(st.term) < HON.minAge;
      if (o.policy === 'moveUp' && has('moveUp')) action = { type: 'titleAction', choice: 'moveUp' };
      else if (o.policy === 'mixed' && young && has('moveUp')) action = { type: 'titleAction', choice: 'moveUp' };
      else if (o.policy === 'mixed' && has('retire')) action = { type: 'titleAction', choice: 'retire' };
      else action = { type: 'titleAction', choice: 'defend' };
    } else if (st.phase === 'transfer') action = { type: 'answer', yes: false };
    else action = usable[pick.int(usable.length)];
    const out = D.engine.apply(st, action);
    assert.ok(!out.events.some((e) => e.type === 'rejected'), 'はじかれた: ' + st.phase + ' / ' + J(action));
    if (onStep) onStep(st, action, out);
    st = out.state;
  }
  return st;
}

const PLANS = [];
for (const mode of ['normal', 'veryEasy']) {
  for (const policy of ['defend', 'moveUp', 'mixed']) {
    for (const advice of ['accept', 'refuse', 'mix']) PLANS.push({ mode, policy, advice, quitEvery: 12 });
  }
}
const SEEDS = 40;

// 全部の通しプレイを1回だけ回して、引退した手を集める
let scanned = null;
function scan() {
  if (scanned) return scanned;
  const rows = [];
  for (const plan of PLANS) {
    for (let seed = 1; seed <= SEEDS; seed += 1) {
      drive(Dopa, seed, plan.mode, plan, (before, action, out) => {
        if (before.ending || !out.state.ending) return;
        rows.push({
          where: plan.mode + '/' + plan.policy + '/' + plan.advice + ':' + seed,
          before,
          action,
          champion: !!(before.phase === 'advice' && before.queue[0] && before.queue[0].data && before.queue[0].data.champion),
          end: out.state,
          events: out.events,
        });
      });
    }
  }
  scanned = rows;
  return rows;
}

// ---------------------------------------------------------------------------
// 勇退の条件と、勇退として扱う場面
// ---------------------------------------------------------------------------

test('T-522：勇退・自分でやめた・勧告を受けたで終わった選手は「勇退 ⇔ 王座を一度獲った かつ（28歳以上 または 通算の防衛3回以上）」（両モード・3つの方針・勧告を受ける／断る・自分でやめるを混ぜた通し）', () => {
  const rows = scan();
  const count = {};
  const bump = (key) => (count[key] = (count[key] || 0) + 1);
  for (const r of rows) {
    const ending = r.end.ending;
    if (ENDINGS.indexOf(ending) < 0) continue;
    const met = conditionMet(Dopa, r.before);
    assert.strictEqual(ending === 'honorable', met, r.where + ' ' + r.action.type + ' ' + who(r.before) + ' → ' + ending);
    // retired のイベントの形と局面の進みは変えない
    const ev = r.events.filter((e) => e.type === 'retired');
    assert.strictEqual(ev.length, 1, r.where);
    assert.deepStrictEqual(Object.keys(ev[0]), ['type', 'ending', 'label', 'saved']);
    assert.strictEqual(ev[0].ending, ending);
    assert.strictEqual(ev[0].label, config.career.endings.find((e) => e.key === ending).label);
    assert.strictEqual(r.end.phase, 'result');
    // 引退の操作ごとの形（操作 × 条件 × 王座の有無）
    if (r.action.type === 'quit') {
      assert.strictEqual(ending, met ? 'honorable' : 'quit', r.where);
      bump('quit/' + who(r.before) + '/' + (met ? 'met' : 'unmet'));
    } else if (r.action.type === 'answer') {
      assert.strictEqual(r.action.yes, true, r.where);
      assert.strictEqual(ending, r.champion || met ? 'honorable' : 'advised', r.where);
      bump((r.champion ? 'championAdvice' : 'advice') + '/' + who(r.before) + '/' + (met ? 'met' : 'unmet'));
    } else if (r.action.type === 'titleAction') {
      assert.strictEqual(r.action.choice, 'retire', r.where);
      assert.strictEqual(ending, 'honorable', r.where);
      bump('titleChoice/' + who(r.before));
    }
  }
  // どの場面も通しの中に出ている（場面の表。報告に書く）
  for (const key of [
    'quit/exChampion/met',
    'quit/exChampion/unmet',
    'quit/never/unmet',
    'quit/champion/met',
    'quit/champion/unmet',
    'advice/exChampion/met',
    'advice/exChampion/unmet',
    'advice/never/unmet',
    'championAdvice/champion/met',
    'titleChoice/champion',
  ]) {
    assert.ok(count[key] > 0, '場面が1つも出ない: ' + key + ' ' + J(count));
  }
  // 王座を一度も獲っていない選手は条件を満たさない（勇退しない）
  assert.ok(!count['quit/never/met'] && !count['advice/never/met']);
});

test('T-522：3回目に断ってジムを離れる元王者は、勇退の条件を満たしていても gymLeft のまま', () => {
  const rows = scan();
  let metLeft = 0;
  for (const r of rows) {
    if (r.end.ending !== 'gymLeft') continue;
    assert.strictEqual(r.action.type, 'answer');
    assert.strictEqual(r.action.yes, false);
    assert.strictEqual(r.champion, false, r.where + ' 王者が断ってジムを離れた');
    if (conditionMet(Dopa, r.before)) {
      assert.strictEqual(who(r.before), 'exChampion');
      metLeft += 1;
    }
  }
  assert.ok(metLeft > 0, '勇退の条件を満たした元王者がジムを離れる通しが1つもない');
});

test('T-522：勇退で終わると、称号に「勇退」が入り（最大3つのまま）、保存の記録の ending が honorable、先輩の評価に勇退の分が付く', () => {
  const rows = scan();
  const bonus = config.seniors.evaluationBonus.honorableRetire;
  const titleNote = config.result.titles.find((t) => t.key === 'honorable');
  let exChampionHonorable = 0;
  for (const r of rows) {
    const st = r.end;
    const titles = st.result.titles;
    assert.ok(titles.length <= config.result.maxTitles, r.where);
    const has = titles.some((t) => t.key === 'honorable');
    assert.strictEqual(has, st.ending === 'honorable', r.where + ' ' + st.ending);
    if (st.ending !== 'honorable') continue;
    const t = titles.find((x) => x.key === 'honorable');
    assert.deepStrictEqual([t.label, t.note], [titleNote.label, titleNote.note]);
    assert.strictEqual(st.result.ending, 'honorable');
    assert.strictEqual(st.result.endingLabel, config.career.endings.find((e) => e.key === 'honorable').label);
    const rec = Dopa.save.toRecord(st);
    assert.ok(rec, r.where + ' 勇退が保存されない');
    assert.strictEqual(rec.ending, 'honorable');
    // 同じ記録で ending だけを変えた点数との差が、勇退の分（config.seniors.evaluationBonus.honorableRetire）
    const other = Object.assign({}, rec, { ending: 'advised' });
    assert.strictEqual(Dopa.senior.evaluationScore(rec) - Dopa.senior.evaluationScore(other), bonus);
    if (rec.evaluationScore !== undefined) assert.strictEqual(rec.evaluationScore, Dopa.senior.evaluationScore(rec));
    if (who(r.before) === 'exChampion') exChampionHonorable += 1;
  }
  assert.ok(exChampionHonorable > 0, '元王者の勇退が1つもない');
});

test('T-522：王座を失った元王者は、自分でやめても勧告を受けても勇退（同じ state から2つの操作をかける）', () => {
  let quitChecked = 0;
  let adviceChecked = 0;
  let unmetChecked = 0;
  for (const mode of ['normal', 'veryEasy']) {
    for (let seed = 1; seed <= 60 && (quitChecked < 5 || adviceChecked < 5 || unmetChecked < 3); seed += 1) {
      drive(Dopa, seed, mode, { policy: 'defend', advice: 'refuse', quitEvery: 0 }, (before) => {
        if (who(before) !== 'exChampion') return;
        const met = conditionMet(Dopa, before);
        if (before.phase === 'term' && Dopa.engine.actions(before).some((a) => a.type === 'quit')) {
          const out = Dopa.engine.apply(before, { type: 'quit' });
          assert.strictEqual(out.state.ending, met ? 'honorable' : 'quit');
          if (met) quitChecked += 1;
          else unmetChecked += 1;
        }
        if (before.phase === 'advice' && !before.queue[0].data.champion) {
          const out = Dopa.engine.apply(before, { type: 'answer', yes: true });
          assert.strictEqual(out.state.ending, met ? 'honorable' : 'advised');
          if (met) {
            adviceChecked += 1;
            // 勧告の画面の注意の文（game.preview）が読む view.ending も勇退
            assert.strictEqual(Dopa.engine.view(out.state).ending, 'honorable');
          }
        }
      });
    }
  }
  assert.ok(quitChecked >= 5 && adviceChecked >= 5 && unmetChecked >= 3, J({ quitChecked, adviceChecked, unmetChecked }));
});

// ---------------------------------------------------------------------------
// 変えないこと：直す前の形の写しと比べる
// ---------------------------------------------------------------------------

// 直す前（T-522 の前）の勇退の扱いを写したエンジン：勇退の条件に「いま王座を持っている」を戻し、quit と勧告を受けたときの
// 引退の形を前のまま（quit・王者への勧告だけ勇退・advised）に戻す。乱数・イベントの並びは T-522 で変えていないので、
// 引退した手のほかは、この写しと全部の手で同じになるはず
function loadBeforeT522() {
  const patches = {
    'career.js': [["const cfg = Dopa.config.career.honorableRetire;\n    if (st.career.bestTitle", "const cfg = Dopa.config.career.honorableRetire;\n    if (!st.career.title) return false;\n    if (st.career.bestTitle"]],
    'engine.js': [
      ["retire(st, events, Dopa.career.canHonorablyRetire(st) ? 'honorable' : 'quit');", "retire(st, events, 'quit');"],
      ["retire(st, events, champion || Dopa.career.canHonorablyRetire(st) ? 'honorable' : 'advised');", "retire(st, events, champion ? 'honorable' : 'advised');"],
    ],
  };
  const sandbox = { console };
  sandbox.globalThis = sandbox;
  const context = vm.createContext(sandbox);
  for (const file of engineFiles()) {
    let code = fs.readFileSync(file, 'utf8');
    for (const [from, to] of patches[path.basename(file)] || []) {
      assert.ok(code.indexOf(from) >= 0, path.basename(file) + ' に写しの元の文がない: ' + from);
      code = code.replace(from, to);
    }
    vm.runInContext(code, context, { filename: path.relative(ROOT, file) });
  }
  return sandbox.Dopa;
}

test('T-522：王座を持っている間の titleChoice の出る期・選択肢・view.goal.honorable・nextChoiceIn は直す前と同じ（引退した手の前まで全部同じ）', () => {
  const Before = loadBeforeT522();
  let titleChoices = 0;
  let honorableViews = 0;
  let endingChanged = 0;
  for (const plan of PLANS) {
    for (let seed = 1; seed <= 12; seed += 1) {
      const a = [];
      const b = [];
      const keep = (list, D) => (before, action, out) => {
        const view = D.engine.view(out.state);
        list.push({ action: J(action), events: J(out.events), rng: out.state.rng, state: J(out.state), view: J(view), ending: out.state.ending, goal: view.goal, phase: out.state.phase, choices: J(view.choices) });
      };
      drive(Dopa, seed, plan.mode, plan, keep(a, Dopa));
      drive(Before, seed, plan.mode, plan, keep(b, Before));
      const where = plan.mode + '/' + plan.policy + '/' + plan.advice + ':' + seed;
      assert.strictEqual(a.length, b.length, where + ' 手の数');
      for (let i = 0; i < a.length - 1; i += 1) {
        assert.strictEqual(a[i].action, b[i].action, where + ' ' + (i + 1) + '手目の操作');
        assert.strictEqual(a[i].events, b[i].events, where + ' ' + (i + 1) + '手目のイベント');
        assert.strictEqual(a[i].rng, b[i].rng, where + ' ' + (i + 1) + '手目の乱数の位置');
        assert.strictEqual(a[i].state, b[i].state, where + ' ' + (i + 1) + '手目の state');
        assert.strictEqual(a[i].view, b[i].view, where + ' ' + (i + 1) + '手目の view');
        if (a[i].phase === 'titleChoice') titleChoices += 1;
        if (a[i].goal && a[i].goal.honorable) honorableViews += 1;
      }
      // 最後の手（引退した操作）：乱数の位置と操作は同じ。違ってよいのは引退の形（と、それで決まる結果）だけ
      const la = a[a.length - 1];
      const lb = b[b.length - 1];
      assert.strictEqual(la.action, lb.action, where);
      assert.strictEqual(la.rng, lb.rng, where);
      if (la.ending !== lb.ending) {
        assert.deepStrictEqual([lb.ending, la.ending].join('→').match(/^(quit|advised)→honorable$/) !== null, true, where + ' ' + lb.ending + '→' + la.ending);
        endingChanged += 1;
      } else assert.strictEqual(la.state, lb.state, where);
    }
  }
  assert.ok(titleChoices > 0 && honorableViews > 0, J({ titleChoices, honorableViews }));
  assert.ok(endingChanged > 0, '引退の形が変わった通しが1つもない（比べになっていない）');
});

test('T-522：王座のない選手の view.goal.honorable は null、王者の勇退の条件の見え方（met）は勇退の条件と同じ', () => {
  let champion = 0;
  let exChampion = 0;
  for (const mode of ['normal', 'veryEasy']) {
    for (let seed = 1; seed <= 20; seed += 1) {
      drive(Dopa, seed, mode, { policy: 'defend', advice: 'refuse', quitEvery: 0 }, (before, action, out) => {
        const st = out.state;
        if (st.phase === 'result' || !st.career) return;
        const goal = Dopa.engine.view(st).goal;
        if (!goal) return;
        if (st.career.title) {
          champion += 1;
          assert.strictEqual(goal.honorable.met, conditionMet(Dopa, st));
        } else {
          assert.strictEqual(goal.honorable, null);
          if (who(st) === 'exChampion') exChampion += 1;
        }
      });
    }
  }
  assert.ok(champion > 0 && exChampion > 0, J({ champion, exChampion }));
});

// ---------------------------------------------------------------------------
// 言葉（J7 と勇退の称号の説明）
// ---------------------------------------------------------------------------

const NUMBERS = /[0-9０-９〇一二三四五六七八九十]/;

test('T-522：勧告の理由の言葉（losingStreak・noWin・oldNoTitle）は数を持たず、前の字数以下で読点1つ・句点なし', () => {
  const conds = config.career.advice.conditions;
  const before = { losingStreak: 21, noWin: 17, oldNoTitle: 17 }; // T-522 の前の字数（「2連敗以上で、…」「25歳以上で、…」「26歳以上で、…」）
  for (const key of Object.keys(before)) {
    const note = conds.find((c) => c.key === key).note;
    assert.ok(typeof note === 'string' && note.length > 0, key);
    assert.ok(!NUMBERS.test(note), key + ' に数がある: ' + note);
    assert.ok(note.length <= before[key], key + ' が前より長い: ' + note.length);
    assert.strictEqual(note.split('、').length - 1, 1, key + ' の読点: ' + note);
    assert.ok(note.indexOf('。') < 0, key + ' に句点: ' + note);
  }
  // 元王者にも出るので「届いていない」の言い方にしない
  assert.ok(conds.find((c) => c.key === 'oldNoTitle').note.indexOf('届') < 0);
  // 判定に使う数の値は変えていない（言葉の文字だけ）
  assert.strictEqual(conds.find((c) => c.key === 'noWin').age, 25);
  assert.strictEqual(conds.find((c) => c.key === 'noWin').terms, 2);
  assert.strictEqual(conds.find((c) => c.key === 'oldNoTitle').age, 26);
  assert.strictEqual(conds.find((c) => c.key === 'declined').dropFromPeak, 15);
});

test('T-522：通常と接待のどちらの勧告でも、出た理由はその期の実際の条件に当たっている（言葉と食い違わない）', () => {
  const conds = Object.fromEntries(config.career.advice.conditions.map((c) => [c.key, c]));
  const seen = { normal: {}, veryEasy: {} };
  for (const mode of ['normal', 'veryEasy']) {
    const m = config.modes.find((x) => x.key === mode);
    for (let seed = 1; seed <= 80; seed += 1) {
      drive(Dopa, seed, mode, { policy: 'defend', advice: 'refuse', quitEvery: 0 }, (before) => {
        if (before.phase !== 'advice' || before.queue[0].data.champion) return;
        const reasons = before.queue[0].data.reasons;
        // 勧告は期を進める前に判定する（年齢は前の期）
        const age = Dopa.career.ageOf(before.term - 1);
        assert.ok(!before.career.title);
        for (const key of reasons) {
          seen[mode][key] = (seen[mode][key] || 0) + 1;
          assert.ok(conds[key], key);
          if (key === 'losingStreak') assert.ok(before.career.lossStreak >= m.adviceLosingStreak, mode + ' 連敗 ' + before.career.lossStreak);
          if (key === 'noWin') assert.ok(age >= conds.noWin.age + m.adviceAgeOffset && before.career.noWinTerms >= m.adviceNoWinTerms, mode + ' noWin');
          if (key === 'oldNoTitle') assert.ok(age >= conds.oldNoTitle.age + m.adviceAgeOffset, mode + ' oldNoTitle ' + age);
          if (key === 'declined') assert.ok(before.peakTotal - Dopa.util.total(before.abilities) >= conds.declined.dropFromPeak, mode + ' declined');
        }
      });
    }
  }
  for (const mode of ['normal', 'veryEasy']) {
    for (const key of ['losingStreak', 'noWin', 'oldNoTitle']) assert.ok(seen[mode][key] > 0, mode + ' で ' + key + ' の勧告が出ない ' + J(seen));
  }
});

test('T-522：勇退の称号の説明は、王座を持ったままに限らない言い方（数を持たない）', () => {
  const t = config.result.titles.find((x) => x.key === 'honorable');
  assert.strictEqual(t.label, '勇退');
  assert.strictEqual(t.always, true);
  assert.deepStrictEqual(structuredClone(t.cond), { ending: 'honorable' });
  assert.strictEqual(t.note, '王座を獲ったあと、花道を選んで引退した');
  assert.ok(t.note.indexOf('持ったまま') < 0);
  assert.ok(!NUMBERS.test(t.note));
});
