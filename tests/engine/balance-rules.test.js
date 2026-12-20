'use strict';
// T-501「バランス調整」で変えた規則の形のテスト（PO の決定 D-135 (1)。docs/backlog.md M5 の T-501 の完了条件3）。
// (a) 王座を持っている期のプロの試合は、返上して上に挑む王座戦（nextFight）を除き、いつも防衛戦
//     （Dopa.career.fightKindFor が state.career.title だけを見る。30歳を過ぎた王者への勧告を断った次の期も）。
//     rankHistory の王座のある行の pos はいつも1（docs/api.md の view.result の rankHistory）
// (b) 防衛戦の引き分けは王座を守り、防衛1回に数える（titleDefended が出て defenses が1増え、titleLost は出ない。
//     王座と順位は変わらず、rankDelta は 0、rankAfter は試合の前の順位。record.d は1増える）
// (c) titleChoice が出るのは、王座を獲った期・勇退の条件を新しく満たした期・titleTerms が
//     config.career.titleChoiceEvery の倍数になった期だけ（値は config から読む）
// 値（titleChoiceEvery 4、国内王座戦の相手 74、接待の opponentOffset −3）は config.js にだけ置き、このテストは config から読む
// （国内王座戦の相手は fight-words.test.js の E20 の表にもある）。値の効き目は tools/sim.mjs の I1〜I17 で見る。

const test = require('node:test');
const assert = require('node:assert');
const { loadEngine } = require('../helpers/engine.js');

const Dopa = loadEngine();
const config = Dopa.config;
const J = (value) => JSON.stringify(value);
// M6 の T-603 でモードを通常と接待の2つにした（D-144 (8)。前は easy も回した）
const MODES = ['normal', 'veryEasy'];
const { top } = config.career.ranking;
const outcomeOf = (key) => config.fight.results.find((r) => r.key === key).outcome;

// 通しプレイ。王座を持ったら、たいてい防衛を選び、ときどき上に挑む。勧告はいつも断る（30歳を過ぎた王者への勧告も。
// T-511 の「勧告を断る」方針。T-501 の前は、王座を獲った期に勧告が出て titleChoice が積まれず、断った次の期に
// 王座を持ったまま rankingBout を戦う道があった）。再受験は受ける。back と quit は使わない
function play(seed, mode, onStep) {
  const pick = Dopa.rng.create((seed * 2654435761 + 11) >>> 0);
  let st = Dopa.engine.create({ seed, mode, saved: [] });
  let steps = 0;
  while (st.phase !== 'result') {
    steps += 1;
    if (steps > 4000) throw new Error('終わらない（seed=' + seed + '）');
    const acts = Dopa.engine.actions(st);
    const usable = acts.filter((a) => a.type !== 'back' && a.type !== 'quit');
    let action;
    if (st.phase === 'mode') action = { type: 'chooseMode', mode };
    else if (st.phase === 'create') action = { type: 'createBoxer', name: '規則' + seed, style: config.styles[pick.int(config.styles.length)].key };
    else if (st.phase === 'seniors') action = { type: 'chooseSeniors', ids: [] };
    else if (st.phase === 'titleChoice') {
      const up = acts.some((a) => a.choice === 'moveUp') && pick.int(6) === 0;
      action = { type: 'titleAction', choice: up ? 'moveUp' : 'defend' };
    } else if (st.phase === 'advice') action = { type: 'answer', yes: false };
    else if (st.phase === 'proTest' && st.queue[0].data.ask) action = { type: 'answer', yes: true };
    else if (st.phase === 'classChange') action = { type: 'cancel' };
    else action = usable[pick.int(usable.length)];
    const out = Dopa.engine.apply(st, action);
    const bad = out.events.find((e) => e.type === 'rejected');
    if (bad) throw new Error('はじかれた: ' + st.phase + ' / ' + J(action) + ' / ' + bad.reason);
    onStep(st, action, out);
    st = out.state;
  }
  return st;
}

// 2モード × シードで1回だけ回し、記録を集める（いくつものテストが読む）
let scanned = null;
function scan() {
  if (scanned) return scanned;
  const s = { titledFights: [], defenses: [], checks: [], ends: [], refusedChampion: [] };
  for (const mode of MODES) {
    for (let seed = 1; seed <= 300; seed += 1) {
      // (c) の独立な数え：王座を持って期を終えた（titleChoice の判定をした）期の数、前の判定のときの勇退の条件、
      // 前の判定のあとに王座を獲ったか
      let terms = 0;
      let honAtLast = null;
      let newTitle = false;
      let refusedAt = -1;
      let stepNo = 0;
      const end = play(seed, mode, (before, action, out) => {
        stepNo += 1;
        const where = mode + ':' + seed + ' ' + stepNo + '手目 ' + before.phase + ' ' + action.type;
        const ev = out.events;
        const after = out.state;
        if (before.phase === 'advice' && before.queue[0].data.champion && action.yes === false) refusedAt = stepNo;
        if (before.phase !== 'term' || action.type !== 'spin') return;
        const started = ev.find((e) => e.type === 'fightStarted');
        const fr = ev.find((e) => e.type === 'fightResult' && e.record);
        // (a) 王座を持って迎えた期のプロの試合
        if (before.career.title && started && started.kind !== 'amaLocal') {
          s.titledFights.push({ where, before, started, afterRefusal: refusedAt >= 0 && refusedAt === stepNo - 1 });
        }
        // (b) 防衛戦
        if (started && started.kind === 'defense') s.defenses.push({ where, before, fr, events: ev, after });
        // (c) titleChoice の判定をした期（王座を持って期を終え、30歳を過ぎた王者への勧告が出なかった期）
        if (ev.some((e) => e.type === 'titleWon')) newTitle = true;
        const champAdvice = ev.some((e) => e.type === 'adviceOffered' && e.champion);
        const appeared = after.queue.some((q) => q.phase === 'titleChoice');
        if (after.career.title && !champAdvice && after.phase !== 'result') {
          terms += 1;
          // 勇退の条件は、判定をした時点の期（期を進める前。before.term）の年齢で見る
          const hon = Dopa.career.canHonorablyRetire(Object.assign({}, after, { term: before.term }));
          s.checks.push({
            where,
            appeared,
            terms,
            engineTerms: after.career.titleTerms,
            newTitle,
            honNew: hon && honAtLast !== true,
            multiple: terms % config.career.titleChoiceEvery === 0,
          });
          honAtLast = hon;
          newTitle = false;
        } else {
          assert.strictEqual(appeared, false, where + ' 判定をしない期に titleChoice が出た');
        }
        // 王座を失った・返上したら、次の王座は新しい王座として数える
        if (!after.career.title) honAtLast = null;
      });
      s.ends.push({ where: mode + ':' + seed, end });
    }
  }
  scanned = s;
  return s;
}

test('T-501 (a)：王座を持っている期のプロの試合は、返上して上に挑む王座戦を除き、いつも防衛戦（勧告を断った次の期も）', () => {
  const s = scan();
  let afterRefusal = 0;
  let notChosen = 0;
  for (const row of s.titledFights) {
    const want = row.before.career.nextFight || 'defense';
    assert.strictEqual(row.started.kind, want, row.where);
    if (row.afterRefusal) afterRefusal += 1;
    if (!row.before.career.defendChosen) notChosen += 1;
  }
  assert.ok(s.titledFights.length > 1000, '王座を持った期の試合が少ない: ' + s.titledFights.length);
  // 30歳を過ぎた王者への勧告を断った次の期の試合と、defendChosen が false のまま迎えた試合（T-501 の前は rankingBout）が出ている
  assert.ok(afterRefusal > 0, '王者への勧告を断った次の期の試合が出ていない');
  assert.ok(notChosen > 0, 'defendChosen が false のまま王座を持って迎えた試合が出ていない');
});

test('T-501 (a)：2モード×多数のシードで、rankHistory の王座のある行の pos はいつも1', () => {
  const s = scan();
  let rows = 0;
  for (const { where, end } of s.ends) {
    for (const r of end.career.rankHistory.filter((x) => x.title)) {
      assert.strictEqual(r.pos, top, where + ' ' + J(r));
      rows += 1;
    }
    for (const r of end.result.rankHistory.filter((x) => x.title)) assert.strictEqual(r.pos, top, where + ' result ' + J(r));
  }
  assert.ok(rows > 200, '王座のある行が少ない: ' + rows);
});

test('T-501 (b)：防衛戦の引き分けは王座を守り、防衛1回に数える（順位は動かず、引き分けの数が1増える）', () => {
  const s = scan();
  const seen = { win: 0, draw: 0, loss: 0 };
  for (const row of s.defenses) {
    assert.ok(row.fr, row.where + ' 防衛戦の結果がない');
    const outcome = outcomeOf(row.fr.result);
    seen[outcome] += 1;
    const defended = row.events.filter((e) => e.type === 'titleDefended');
    const lost = row.events.some((e) => e.type === 'titleLost');
    assert.strictEqual(row.fr.rankDelta, 0, row.where + ' rankDelta');
    assert.strictEqual(row.fr.rankAfter, row.before.career.rankPos, row.where + ' rankAfter');
    if (outcome === 'loss') {
      assert.strictEqual(lost, true, row.where + ' 負けて王座を守った');
      assert.strictEqual(defended.length, 0, row.where);
      continue;
    }
    // 勝ちと引き分け：王座を守る
    assert.strictEqual(lost, false, row.where + ' ' + outcome + ' で王座を失った');
    assert.strictEqual(defended.length, 1, row.where + ' titleDefended');
    assert.strictEqual(defended[0].defenses, row.before.career.defenses + 1, row.where + ' defenses');
    assert.strictEqual(defended[0].title, row.before.career.title, row.where);
    assert.strictEqual(row.after.career.defenses, row.before.career.defenses + 1, row.where);
    assert.strictEqual(row.after.career.title, row.before.career.title, row.where + ' 王座が変わった');
    const hurt = row.events.some((e) => e.type === 'injury' && e.effect === 'noFight');
    if (!hurt) assert.strictEqual(row.after.career.rankPos, row.before.career.rankPos, row.where + ' 順位が動いた');
    if (outcome === 'draw') {
      assert.strictEqual(row.fr.record.d, row.before.career.record.d + 1, row.where + ' record.d');
      assert.strictEqual(row.fr.record.w, row.before.career.record.w, row.where + ' record.w');
      assert.strictEqual(row.fr.record.l, row.before.career.record.l, row.where + ' record.l');
    }
  }
  assert.ok(seen.draw > 0, '防衛戦の引き分けが出ていない: ' + J(seen));
  assert.ok(seen.win > 0 && seen.loss > 0, J(seen));
});

test('T-501 (c)：titleChoice が出るのは、王座を獲った期・勇退の条件を新しく満たした期・titleTerms が titleChoiceEvery の倍数になった期だけ', () => {
  const s = scan();
  const every = config.career.titleChoiceEvery;
  assert.ok(every > 1, 'titleChoiceEvery が1以下では毎期出るので、この確かめが意味をなさない');
  const seen = { newTitle: 0, honNew: 0, multiple: 0, quiet: 0 };
  for (const row of s.checks) {
    const want = row.newTitle || row.honNew || row.multiple;
    assert.strictEqual(row.appeared, want, row.where + ' ' + J(row));
    if (row.newTitle) seen.newTitle += 1;
    else if (row.honNew) seen.honNew += 1;
    else if (row.multiple) seen.multiple += 1;
    if (!want) seen.quiet += 1;
  }
  // どの理由でも出ていて、出ない期もある
  assert.ok(seen.newTitle > 100 && seen.honNew > 10 && seen.multiple > 10 && seen.quiet > 100, J(seen));
});

test('T-501 (c)：titleTerms は、王座を持って期を終えた期（30歳を過ぎた王者への勧告が出た期を除く）の通算', () => {
  const s = scan();
  // テストの側でプレイごとに数えた期の数（各プレイの最初の判定で1、そのあと1ずつ増える。王座が変わっても0に戻さない）と同じ
  for (const row of s.checks) assert.strictEqual(row.engineTerms, row.terms, row.where + ' titleTerms');
  assert.ok(s.checks.length > 1000, s.checks.length);
});
