'use strict';
// T-421「試合の結果に試合前の帯の値を足す」のテスト。docs/api.md 7節 E35、6節 fightResult。PO の決定 D-109、D-110・D-111。
// プロの試合の fightResult のいちばん後ろに beforeFight（試合を始める前の帯の値）を足す。足すだけで、乱数を引かず、
// ほかのイベント・state・view・操作を変えない（指紋は tests/engine/additions.test.js と tests/engine/text-tables.test.js が、
// tests/helpers/fingerprint.js の toBeforeT421Events で beforeFight を除いてから測る）。

const test = require('node:test');
const assert = require('node:assert');
const { loadEngine } = require('../helpers/engine.js');
const fp = require('../helpers/fingerprint.js');

const Dopa = loadEngine();
const config = Dopa.config;
const J = (value) => JSON.stringify(value);
// M6 の T-603 でモードを通常と接待の2つにした（D-144 (8)。前は easy も回した）
const MODES = ['normal', 'veryEasy'];
const TITLE_FIGHTS = config.career.titles.map((t) => t.fight);
// 回17b（D-153）で、いちばん後ろに badge（帯の札。view.career.badge と同じ。E47）を足した
const CAREER_KEYS = ['record', 'ranked', 'ranking', 'title', 'titleLabel', 'defenses', 'streak', 'badge'];

// 通しプレイ（back と、まれな quit 以外は無作為）。王座を持ったら、たいてい防衛を選び、ときどき上に挑む。
// 勧告はシードの半分で断る。再受験は聞かれたら受ける。
// onStep(before, viewBefore, action, out)：viewBefore は apply の前の state の view
function play(seed, mode, onStep) {
  const pick = Dopa.rng.create((seed * 2246822519 + 11) >>> 0);
  const refuse = seed % 2 === 1;
  let st = Dopa.engine.create({ seed, mode, saved: [] });
  let steps = 0;
  while (st.phase !== 'result') {
    steps += 1;
    if (steps > 4000) throw new Error('終わらない（seed=' + seed + '）');
    const acts = Dopa.engine.actions(st);
    const usable = acts.filter((a) => a.type !== 'back' && (a.type !== 'quit' || pick.int(80) === 0));
    let action;
    if (st.phase === 'mode') action = { type: 'chooseMode', mode };
    else if (st.phase === 'create') action = { type: 'createBoxer', name: '帯' + seed, style: config.styles[pick.int(3)].key };
    else if (st.phase === 'seniors') action = { type: 'chooseSeniors', ids: [] };
    else if (st.phase === 'titleChoice') {
      const up = acts.some((a) => a.choice === 'moveUp') && pick.int(5) === 0;
      action = { type: 'titleAction', choice: up ? 'moveUp' : 'defend' };
    } else if (st.phase === 'advice') action = { type: 'answer', yes: !refuse };
    else if (st.phase === 'proTest' && st.queue[0].data.ask) action = { type: 'answer', yes: true };
    else if (st.phase === 'classChange') action = { type: 'cancel' };
    else action = usable[pick.int(usable.length)];
    const viewBefore = Dopa.engine.view(st);
    const out = Dopa.engine.apply(st, action);
    const bad = out.events.find((e) => e.type === 'rejected');
    if (bad) throw new Error('はじかれた: ' + st.phase + ' / ' + J(action) + ' / ' + bad.reason);
    onStep(st, viewBefore, action, out);
    st = out.state;
  }
  return st;
}

// 1回の操作のイベントから、試合ごとに fightStarted（なければ null）と fightResult の組を取り出す
function fightsOf(events) {
  const out = [];
  let started = null;
  for (const e of events) {
    if (e.type === 'fightStarted') started = e;
    if (e.type === 'fightResult') {
      out.push({ started, result: e });
      started = null;
    }
  }
  return out;
}

const SEEDS = [];
for (let seed = 1; seed <= 30; seed += 1) for (const mode of MODES) SEEDS.push({ seed, mode });

// 全シードを1回だけ回して、試合を集める（テストごとに回し直さない）
const COLLECTED = (() => {
  const pro = [];
  const amateur = [];
  const noFight = [];
  for (const { seed, mode } of SEEDS) {
    play(seed, mode, (before, viewBefore, action, out) => {
      for (const f of fightsOf(out.events)) {
        const row = { seed, mode, term: before.term, action: action.type, before, viewBefore, out, ...f };
        if (f.result.result === 'noFight') noFight.push(row);
        else if (f.started && f.started.kind === 'amateur') amateur.push(row);
        else pro.push(row);
      }
    });
  }
  return { pro, amateur, noFight };
})();

test('T-421：見たプレイに、王座戦の勝ち・防衛戦・王座を失う期・アマの大会・試合のない期が入っている（2モードとも）', () => {
  for (const mode of MODES) {
    const pro = COLLECTED.pro.filter((r) => r.mode === mode);
    const titleWin = pro.filter((r) => TITLE_FIGHTS.includes(r.started.kind) && r.out.events.some((e) => e.type === 'titleWon'));
    const defense = pro.filter((r) => r.started.kind === 'defense');
    const lost = pro.filter((r) => r.out.events.some((e) => e.type === 'titleLost'));
    assert.ok(titleWin.length > 0, mode + '：王座戦に勝つ期がない');
    assert.ok(defense.length > 0, mode + '：防衛戦がない');
    assert.ok(lost.length > 0, mode + '：王座を失う期がない');
    assert.ok(COLLECTED.amateur.some((r) => r.mode === mode), mode + '：アマの大会がない');
    assert.ok(COLLECTED.noFight.some((r) => r.mode === mode), mode + '：試合のない期がない');
  }
});

test('T-421 (a)：プロの試合の fightResult に beforeFight があり、形は api.md 7節 E35 のとおり（いちばん後ろ）', () => {
  assert.ok(COLLECTED.pro.length > 100, 'プロの試合が少ない: ' + COLLECTED.pro.length);
  for (const r of COLLECTED.pro) {
    const where = r.mode + ' seed=' + r.seed + ' term=' + r.term;
    const ev = r.result;
    assert.ok(ev.beforeFight, where + '：beforeFight がない');
    // M6 の T-606（docs/api.md 7節 E45）で、beforeFight の後ろに comment（決着のあとの一言）を足した
    const keys = Object.keys(ev);
    assert.deepStrictEqual(keys.slice(-2), ['beforeFight', 'comment'], where + '：beforeFight・comment がいちばん後ろでない');
    assert.deepStrictEqual(
      keys.slice(0, -2),
      ['type', 'result', 'label', 'rounds', 'growth', 'record', 'rankDelta', 'rankAfter', 'streak'],
      where + '：既存の項目と並びが変わった'
    );
    assert.deepStrictEqual(Object.keys(ev.beforeFight), ['career', 'progress'], where);
    assert.deepStrictEqual(Object.keys(ev.beforeFight.career), CAREER_KEYS, where);
    assert.deepStrictEqual(Object.keys(ev.beforeFight.career.record), ['w', 'l', 'd', 'ko', 'fights'], where);
    assert.deepStrictEqual(Object.keys(ev.beforeFight.progress), ['stage', 'nextGoal', 'chance'], where);
  }
});

test('T-421 (a)：beforeFight.career の8項目（回17b で badge を足した）と progress.stage・nextGoal が、その spin の直前の view と同じ', () => {
  const mismatches = [];
  for (const r of COLLECTED.pro) {
    assert.strictEqual(r.action, 'spin', 'プロの試合は spin で起きる');
    const bf = r.result.beforeFight;
    const v = r.viewBefore;
    const where = r.mode + ' seed=' + r.seed + ' term=' + r.term;
    for (const key of CAREER_KEYS) {
      if (J(bf.career[key]) !== J(v.career[key])) mismatches.push(where + ' career.' + key + ': ' + J(bf.career[key]) + ' / view ' + J(v.career[key]));
    }
    for (const key of ['stage', 'nextGoal']) {
      if (bf.progress[key] !== v.progress[key]) mismatches.push(where + ' progress.' + key + ': ' + bf.progress[key] + ' / view ' + v.progress[key]);
    }
  }
  assert.deepStrictEqual(mismatches, []);
});

test('T-421 (a)：王座戦・防衛戦では、beforeFight は試合の前の王座（王座戦に勝つ期も「王者」を先に出さない）', () => {
  for (const r of COLLECTED.pro) {
    const bf = r.result.beforeFight;
    const where = r.mode + ' seed=' + r.seed + ' term=' + r.term;
    if (TITLE_FIGHTS.includes(r.started.kind) && r.out.events.some((e) => e.type === 'titleWon')) {
      // 王座戦に勝つ期：試合の前は挑む王座を持っていない
      const won = r.out.events.find((e) => e.type === 'titleWon');
      assert.notStrictEqual(bf.career.title, won.title, where);
      if (!r.before.career.title) {
        assert.strictEqual(bf.career.title, null, where);
        assert.strictEqual(bf.career.titleLabel, null, where);
        assert.notStrictEqual(bf.progress.stage, '王者', where);
      }
    }
    if (r.started.kind === 'defense') {
      // 防衛戦：試合の前は守る王座を持っている（負けて失う期も）
      assert.strictEqual(bf.career.title, r.started.titleAtStake, where);
      assert.strictEqual(bf.career.titleLabel, Dopa.career.titleDef(r.started.titleAtStake).label, where);
      assert.strictEqual(bf.progress.stage, '王者', where);
    }
  }
});

test('T-421 (b)：アマの大会と試合のない期の fightResult には beforeFight がない', () => {
  assert.ok(COLLECTED.amateur.length > 0 && COLLECTED.noFight.length > 0);
  for (const r of COLLECTED.amateur.concat(COLLECTED.noFight)) {
    assert.ok(!('beforeFight' in r.result), r.mode + ' seed=' + r.seed + ' term=' + r.term + ' ' + r.result.result);
  }
});

test('T-421 (c)：beforeFight を書き換えても state が変わらない（物を共有しない）', () => {
  let checked = 0;
  for (const r of COLLECTED.pro.slice(0, 200)) {
    // 集めたイベントは他のテストが読むので、同じ state から同じ spin をかけ直して、その結果を書き換える
    const st0 = r.before;
    const snapBefore = J(st0);
    const out = Dopa.engine.apply(st0, { type: 'spin' });
    assert.strictEqual(J(out.events), J(r.out.events), '同じ state と操作なのに結果が違う');
    const snapAfter = J(out.state);
    const ev = out.events.find((e) => e.type === 'fightResult' && e.beforeFight);
    const bf = ev.beforeFight;
    assert.notStrictEqual(bf.career.record, ev.record, 'fightResult.record と同じ物');
    bf.career.record.w += 100;
    bf.career.record.fights += 100;
    bf.career.ranking = -5;
    bf.career.title = 'world';
    bf.career.streak = 99;
    bf.progress.stage = 'x';
    bf.progress.chance = 9;
    assert.strictEqual(J(st0), snapBefore, '試合の前の state が変わった');
    assert.strictEqual(J(out.state), snapAfter, '試合のあとの state が変わった');
    checked += 1;
  }
  assert.ok(checked > 0);
});

test('T-421 (d)：beforeFight.career.record と fightResult.record は、試合の数と、勝ち・負け・分けのどれか1つだけが1つ違う', () => {
  const byKey = {};
  for (const row of config.fight.results) byKey[row.key] = row;
  for (const r of COLLECTED.pro) {
    const where = r.mode + ' seed=' + r.seed + ' term=' + r.term + ' ' + r.result.result;
    const a = r.result.beforeFight.career.record;
    const b = r.result.record;
    const def = byKey[r.result.result];
    assert.ok(def, where);
    assert.strictEqual(b.fights - a.fights, 1, where + '：fights');
    const diff = { w: b.w - a.w, l: b.l - a.l, d: b.d - a.d };
    const want = { w: def.outcome === 'win' ? 1 : 0, l: def.outcome === 'loss' ? 1 : 0, d: def.outcome === 'draw' ? 1 : 0 };
    assert.deepStrictEqual(diff, want, where);
    assert.strictEqual(b.ko - a.ko, def.outcome === 'win' && def.ko ? 1 : 0, where + '：ko');
  }
});

test('T-421：beforeFight を除けば、イベントは足す前と同じ形（toBeforeT421Events）', () => {
  const events = [
    { type: 'fightStarted', kind: 'rankingBout' },
    { type: 'fightResult', result: 'koWin', streak: 1, beforeFight: { career: {}, progress: {} } },
    { type: 'fightResult', result: 'noFight', reason: 'buried' },
  ];
  const copy = fp.toBeforeT421Events(Dopa, events);
  assert.deepStrictEqual(copy, [
    { type: 'fightStarted', kind: 'rankingBout' },
    { type: 'fightResult', result: 'koWin', streak: 1 },
    { type: 'fightResult', result: 'noFight', reason: 'buried' },
  ]);
  // 写しを返し、渡したものは変えない
  assert.ok(events[1].beforeFight);
});

test('T-421：beforeFight は state.history.fights と保存の記録には入らない', () => {
  const seen = new Set();
  for (const r of COLLECTED.pro) {
    const key = r.mode + r.seed;
    if (seen.has(key)) continue;
    seen.add(key);
    for (const row of r.out.state.history.fights) assert.ok(!('beforeFight' in row));
  }
  for (const { seed, mode } of SEEDS.slice(0, 12)) {
    const end = play(seed, mode, () => {});
    assert.ok(!J(end).includes('beforeFight'), 'state に beforeFight が入った');
    const rec = Dopa.save.toRecord(end);
    if (rec) assert.ok(!J(rec).includes('beforeFight'), '保存の記録に beforeFight が入った');
  }
});

test('回17b（D-153）：beforeFight.career.badge は試合の前の帯の札（王座戦に勝つ期は試合の前の札、王座を失う期は王者）', () => {
  let champBefore = 0;
  let rankedBefore = 0;
  let wonTitle = 0;
  let lostTitle = 0;
  for (const r of COLLECTED.pro) {
    const where = r.mode + ' seed=' + r.seed + ' term=' + r.term;
    const bf = r.result.beforeFight;
    const c = r.before.career;
    const want = c.title
      ? { key: 'champion', label: config.outlook.badgeLabels.champion }
      : c.ranked && c.classKey !== 'highschool'
        ? { key: 'ranked', label: config.outlook.badgeLabels.ranked }
        : null;
    assert.strictEqual(J(bf.career.badge), J(want), where);
    if (want && want.key === 'champion') champBefore += 1;
    if (want && want.key === 'ranked') rankedBefore += 1;
    const evTypes = r.out.events.map((e) => e.type);
    if (evTypes.includes('titleWon') && !c.title) {
      wonTitle += 1;
      assert.notStrictEqual(bf.career.badge && bf.career.badge.key, 'champion', where + '：王座を獲る試合の前に王者の札');
    }
    if (evTypes.includes('titleLost')) {
      lostTitle += 1;
      assert.strictEqual(bf.career.badge.key, 'champion', where + '：王座を失う試合の前は王者の札');
    }
  }
  assert.ok(champBefore > 0 && rankedBefore > 0 && wonTitle > 0 && lostTitle > 0, '王者・ランカー・王座を獲る・失う試合がそろっていない');
});

test('回17b（D-153）：beforeFight.career.badge を書き換えても、view.career.badge と state は変わらない（物を共有しない）', () => {
  // 集めたイベントは他のテストが読むので、同じ state から同じ spin をかけ直して、その結果を書き換える
  const r = COLLECTED.pro.find((x) => x.result.beforeFight.career.badge);
  const out = Dopa.engine.apply(r.before, { type: 'spin' });
  assert.strictEqual(J(out.events), J(r.out.events), '同じ state と操作なのに結果が違う');
  const st = out.state;
  const before = J(st);
  const viewBefore = J(Dopa.engine.view(st));
  out.events.find((e) => e.type === 'fightResult' && e.beforeFight).beforeFight.career.badge.label = '書き換え';
  assert.strictEqual(J(st), before);
  assert.strictEqual(J(Dopa.engine.view(st)), viewBefore);
  assert.notStrictEqual(config.outlook.badgeLabels.champion, '書き換え');
  assert.notStrictEqual(config.outlook.badgeLabels.ranked, '書き換え');
});
