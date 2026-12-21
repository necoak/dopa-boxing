'use strict';
// T-227「王者の重い怪我で、内部の順位を動かさない」のテスト。D-073・D-075。docs/api.md 7節 E25。
// あわせて、防衛戦では試合の結果で順位を動かさない（docs/backlog.md M2 の「PO の判断が要ること」の9 (2)。
// fightResult の rankDelta は 0、rankAfter はいまの順位）。
// 王者の順位は画面に出さない内部の値（state.career.rankPos）。王座を持っている間は、重い怪我でも防衛戦の結果でも
// 動かない。王座を持っていない選手の重い怪我（10位より上で1つ下がる、10位で動かない、ランカーでない）は前のまま
// （tests/engine/fight-words.test.js の E25 のテストも見る）。
// T-501（PO の決定 D-135 (1)(a)）から、王座を持っている期のプロの試合はいつも防衛戦（Dopa.career.fightKindFor が
// state.career.title だけを見る）。前は王座を持ったまま王座の懸からない試合（rankingBout）を戦う道があり
// （勧告を断ったときなど。M2 の「PO の判断が要ること」の9 (1)）、その試合の結果では順位が動いたので、
// 下のテストはそれを除いて測っていた。T-501 で、その道がないことを確かめる形に書き直した。

const test = require('node:test');
const assert = require('node:assert');
const { loadEngine } = require('../helpers/engine.js');

const Dopa = loadEngine();
const config = Dopa.config;
const J = (value) => JSON.stringify(value);
// M6 の T-603 でモードを通常と接待の2つにした（D-144 (8)。前は easy も回した）
const MODES = ['normal', 'veryEasy'];
const { top } = config.career.ranking;

// 通しプレイ（back と、まれな quit 以外は無作為）。王座を持ったら、たいてい防衛を選び、ときどき上に挑む。
// 勧告はシードの半分で断る（T-501 の前に王座を持ったまま rankingBout を戦った道も通る）。再受験は聞かれたら受ける。
function play(seed, mode, onStep) {
  const pick = Dopa.rng.create((seed * 2246822519 + 7) >>> 0);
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
    else if (st.phase === 'create') action = { type: 'createBoxer', name: '王者' + seed, style: config.styles[pick.int(3)].key };
    else if (st.phase === 'seniors') action = { type: 'chooseSeniors', ids: [] };
    else if (st.phase === 'titleChoice') {
      const up = acts.some((a) => a.choice === 'moveUp') && pick.int(5) === 0;
      action = { type: 'titleAction', choice: up ? 'moveUp' : 'defend' };
    } else if (st.phase === 'advice') action = { type: 'answer', yes: !refuse };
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

// 1回の操作のイベントを順に見て、重い怪我を受けたときに王座を持っていたか（期の中で王座が動くのは試合のあとだけ）
function titledAtInjury(before, events) {
  let titled = !!(before.career && before.career.title);
  const out = [];
  for (const e of events) {
    if (e.type === 'titleWon') titled = true;
    if (e.type === 'titleLost' || e.type === 'titleVacated') titled = false;
    if (e.type === 'injury' && e.effect === 'noFight') out.push(titled);
  }
  return out;
}

// 2モード × シードで1回だけ回し、記録を集める（いくつものテストが読む）。
// シードは M6 の T-604b で 200 → 320 に増やした（相手を前の期に決めると乱数の並びが変わり、200 では王者の重い怪我が15件で
// 下の「20件以上」に届かなかった。しきい値は変えず、数を増やした）
let scanned = null;
function scan() {
  if (scanned) return scanned;
  const s = { championInjuries: [], defenses: [], titledSteps: [], ends: [] };
  for (const mode of MODES) {
    for (let seed = 1; seed <= 320; seed += 1) {
      let titledBout = false;
      const end = play(seed, mode, (before, action, out) => {
        const ev = out.events;
        const started = ev.find((e) => e.type === 'fightStarted');
        const fr = ev.find((e) => e.type === 'fightResult' && e.record);
        const where = mode + ':' + seed + ' ' + before.phase + ' ' + action.type;
        if (before.career && before.career.title && started && started.kind === 'rankingBout') titledBout = true;
        // 防衛戦の結果
        if (started && started.kind === 'defense') {
          s.defenses.push({ where, before, fr, events: ev, state: out.state });
        }
        // 王座を持ったまま期をまたいだ操作（同じ王座を持ち続けた）
        if (before.career && before.career.title && out.state.career.title === before.career.title) {
          s.titledSteps.push({ where, before, started, fr, state: out.state });
        }
        // 王座を持っている間の重い怪我
        const flags = titledAtInjury(before, ev);
        // 同じ操作で引退した（年齢上限など）ときは、重い怪我の局面は積まれずに結果へ進むので数えない
        // （T-604a で試合の結果が変わり、36歳の春の直前の期に王者が重い怪我をするシードが出た）
        if (flags.some(Boolean) && !ev.some((e) => e.type === 'retired')) {
          assert.strictEqual(flags.length, 1, where + ' 1回の操作で重い怪我が2つ');
          const hurt = ev.find((e) => e.type === 'injury' && e.effect === 'noFight');
          const entry = out.state.queue.find((q) => q.phase === 'injury');
          // 怪我の前の順位：王座を獲った試合のあとなら1位、試合があればその試合のあと、なければ期の初め
          const won = ev.some((e) => e.type === 'titleWon');
          const rankBefore = won ? top : fr ? fr.rankAfter : before.career.rankPos;
          s.championInjuries.push({ where, hurt, entry, rankBefore, state: out.state, view: Dopa.engine.view(out.state) });
        }
      });
      s.ends.push({ where: mode + ':' + seed, end, titledBout });
    }
  }
  scanned = s;
  return s;
}

test('T-227：王座を持っている間の重い怪我の全部で、内部の順位が動かず、rankDelta が 0、rankAfter が怪我の前の順位で次の画面の順位と同じ', () => {
  const s = scan();
  const cases = { fight: 0, training: 0 };
  for (const row of s.championInjuries) {
    assert.ok(row.entry, row.where + ' 重い怪我の局面が積まれていない');
    const data = row.entry.data;
    assert.strictEqual(data.at, row.hurt.at, row.where);
    assert.strictEqual(data.rankDelta, 0, row.where + ' rankDelta');
    assert.strictEqual(data.rankAfter, row.rankBefore, row.where + ' rankAfter');
    // 怪我の前後で内部の順位が同じ（怪我のあとに順位を動かすものは、期の終わりにもない）
    assert.strictEqual(row.state.career.rankPos, row.rankBefore, row.where + ' rankPos');
    assert.strictEqual(row.view.career.ranking, data.rankAfter, row.where + ' view.career.ranking');
    if (row.state.phase === 'injury') assert.strictEqual(row.view.current.rankAfter, row.rankBefore, row.where + ' view.current');
    cases[row.hurt.at] += 1;
  }
  // 試合のあとと練習中の、王者の重い怪我が実際に出ている
  assert.ok(cases.fight > 0 && cases.training > 0, J(cases));
  assert.ok(s.championInjuries.length >= 20, '王者の重い怪我が少なすぎる: ' + s.championInjuries.length);
});

test('T-227：防衛戦の全部で、fightResult の rankDelta が 0、rankAfter が試合の前の順位。負ければ王座を失い1位に戻る（前のまま）', () => {
  const s = scan();
  const seen = { win: 0, loss: 0, draw: 0, notTop: 0 };
  for (const row of s.defenses) {
    assert.ok(row.fr, row.where + ' 防衛戦の結果がない');
    assert.strictEqual(row.fr.rankDelta, 0, row.where + ' rankDelta');
    assert.strictEqual(row.fr.rankAfter, row.before.career.rankPos, row.where + ' rankAfter');
    const outcome = config.fight.results.find((r) => r.key === row.fr.result).outcome;
    seen[outcome] += 1;
    if (row.before.career.rankPos !== top) seen.notTop += 1;
    const lost = row.events.some((e) => e.type === 'titleLost');
    // 勝てば王座を守り、負ければ失う。ドローは T-227 のときは王座を失う形だったが、T-501（D-135 (1)(b)）から王座を守る
    // （tests/engine/balance-rules.test.js の (b) でくわしく見る）
    if (outcome === 'win') assert.strictEqual(lost, false, row.where + ' 勝って王座を失った');
    if (outcome === 'draw') assert.strictEqual(lost, false, row.where + ' 引き分けで王座を失った');
    if (outcome === 'loss') assert.strictEqual(lost, true, row.where + ' 負けて王座を守った');
    if (lost) {
      assert.strictEqual(row.state.career.title, null, row.where);
      // 王座を失ったら1位。そのあと（王座のないまま）重い怪我をすれば、ふつうのランカーと同じく1つ下がる
      const hurt = row.events.some((e) => e.type === 'injury' && e.effect === 'noFight');
      assert.strictEqual(row.state.career.rankPos, hurt ? top + 1 : top, row.where + ' 王座を失ったら1位');
    }
  }
  // 勝ち・負けの両方が実際に出ている（負けた防衛戦は、前は順位が下がっていた）
  assert.ok(seen.win > 0 && seen.loss > 0, J(seen));
});

test('T-227・T-501：同じ王座を持ち続けた操作では、試合はいつも防衛戦で、内部の順位が動かない', () => {
  const s = scan();
  let fights = 0;
  let notChosen = 0;
  for (const row of s.titledSteps) {
    const moved = row.before.career.rankPos - row.state.career.rankPos;
    assert.strictEqual(moved, 0, row.where + ' 王座を持っている間に順位が動いた');
    if (row.started) {
      // T-501 の前は、titleChoice を通らず defendChosen が false の期（30歳を過ぎた王者への勧告を断った次の期など）に
      // rankingBout を戦っていた
      assert.strictEqual(row.started.kind, 'defense', row.where + ' 王座を持っている期の試合が防衛戦でない');
      fights += 1;
      if (!row.before.career.defendChosen) notChosen += 1;
    }
  }
  assert.ok(s.titledSteps.length > 1000, '王座を持った操作が少ない: ' + s.titledSteps.length);
  assert.ok(fights > 500, '王座を持ったままの試合が少ない: ' + fights);
  // defendChosen が false のまま試合を迎える道（T-501 の前に rankingBout になった道）も通っている
  assert.ok(notChosen > 0, 'defendChosen が false のまま王座を持って試合をする場合が出ていない');
});

test('T-227・T-501：どのプレイでも王座を持ったまま rankingBout を戦わず、rankHistory の王座のある行はどれも1位（結果カードに王者の「2位」が入らない）', () => {
  const s = scan();
  let rows = 0;
  let plays = 0;
  for (const { where, end, titledBout } of s.ends) {
    // T-501 の前は、王座を持ったまま rankingBout を戦ったプレイを除いて測っていた（その道で1位以外がありえた）
    assert.strictEqual(titledBout, false, where + ' 王座を持ったまま rankingBout を戦った');
    const titled = end.career.rankHistory.filter((r) => r.title);
    if (titled.length) plays += 1;
    for (const r of titled) {
      assert.strictEqual(r.pos, top, where + ' ' + J(r));
      rows += 1;
    }
    // 結果の rankHistory は state.career.rankHistory の写し（T-307 の E28 で各行に termLabel が足された。
    // termLabel を除けば同じ。termLabel の中身は tests/engine/history-record.test.js で確かめる）
    const withoutLabel = end.result.rankHistory.map((r) => {
      const copy = Object.assign({}, r);
      delete copy.termLabel;
      return copy;
    });
    assert.strictEqual(J(withoutLabel), J(end.career.rankHistory), where);
  }
  assert.ok(plays > 50 && rows > 50, J({ plays, rows }));
});

test('指紋の道具の「T-227 の前の形に戻す」は、防衛戦で rankDelta が 0 の fightResult だけを、結果の rankDelta で動かした値に作り直す', () => {
  const fp = require('../helpers/fingerprint.js');
  const events = [
    { type: 'fightStarted', kind: 'defense' },
    { type: 'fightResult', result: 'decisionLoss', rankDelta: 0, rankAfter: 1 },
    { type: 'fightStarted', kind: 'defense' },
    { type: 'fightResult', result: 'koLoss', rankDelta: 0, rankAfter: 9 },
    { type: 'fightStarted', kind: 'defense' },
    { type: 'fightResult', result: 'koWin', rankDelta: 0, rankAfter: 1 },
    { type: 'fightStarted', kind: 'defense' },
    { type: 'fightResult', result: 'tkoLoss', rankDelta: -2, rankAfter: 3 },
    { type: 'fightStarted', kind: 'rankingBout' },
    { type: 'fightResult', result: 'decisionLoss', rankDelta: 0, rankAfter: 10 },
  ];
  const back = fp.toBeforeT227Events(Dopa, events);
  assert.deepStrictEqual(
    back.filter((e) => e.type === 'fightResult').map((e) => [e.rankDelta, e.rankAfter]),
    [
      [-1, 2], // 判定負け：1位 → 2位
      [-1, 10], // KO負け（-3）でも10位で止まる
      [0, 1], // 1位で勝っても動かない
      [-2, 3], // rankDelta が 0 でないものは作り直さない（そのまま残り、指紋が食い違う）
      [0, 10], // 防衛戦でない試合はそのまま
    ]
  );
  // もとの並びは書き換えない
  assert.strictEqual(events[1].rankAfter, 1);
});
