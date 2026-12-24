'use strict';
// T-224「試合と知らせの画面の言葉と値をエンジンに足す（E20〜E25）。3回目のプロテスト不合格で引退を『次へ』まで遅らせる（E26）」
// のテスト。docs/api.md 4節（proTest の中身）・7節「M2 の T-213 のあとで足すもの（E20〜E26）」。D-067〜D-069・D-071・D-072。
// E20〜E23・E25 は足すだけで乱数を引かない。E24 は言葉の文字だけを変える。HEAD と違ってよいのは、
// 足した項目（E25）と言葉の文字（E24）と、3回目に落ちたプレイ（E26）だけ。前の2つは指紋のテスト
// （tests/engine/additions.test.js の T-202、tests/engine/text-tables.test.js の T-220）が、
// tests/helpers/fingerprint.js の toBeforeT224*（足す前の形に戻す）をかけて確かめている。

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { loadEngine, engineFiles, ROOT } = require('../helpers/engine.js');
const fp = require('../helpers/fingerprint.js');

const Dopa = loadEngine();
const config = Dopa.config;
const plain = (value) => structuredClone(value);
const J = (value) => JSON.stringify(value);
// M6 の T-603 でモードを通常と接待の2つにした（D-144 (8)。前は easy も回した）
const MODES = ['normal', 'veryEasy'];
const PRO_KINDS = ['c4', 'b6', 'a10', 'rankingBout', 'titleDomestic', 'titlePacific', 'titleWorld', 'defense'];
const AMA_KINDS = ['amaLocal', 'amaNational'];
// 画面に出してはいけない内部の点数の言葉（K9・企画書 U9）
const INTERNAL_WORDS = /試合力|評価|ライン/;

// config.js の一部を書き換えたエンジンを別に読み込む（数や言葉を2か所に書いていないことを見る）
function loadWith(replacements) {
  const sandbox = { console };
  sandbox.globalThis = sandbox;
  const context = vm.createContext(sandbox);
  for (const file of engineFiles()) {
    let code = fs.readFileSync(file, 'utf8');
    if (path.basename(file) === 'config.js') {
      for (const [from, to] of replacements) {
        const before = code;
        code = code.replace(from, to);
        assert.notStrictEqual(code, before, 'config.js に ' + from + ' が見つからない');
      }
    }
    vm.runInContext(code, context, { filename: path.relative(ROOT, file) });
  }
  return sandbox.Dopa;
}

// 3回目のプロテストに落ちるようにした写し（tests/flow/spec.test.js の「3回落ちる」と同じ手）
function loadAlwaysFail() {
  const D = loadEngine();
  for (const m of D.config.modes) m.proTestTotal = 999;
  for (const stage of D.config.amateur.stages) stage.license = null;
  D.config.amateur.twoNationalWinsLicense = null;
  return D;
}

// 通しプレイ（back と、まれな quit 以外は無作為）。シードが偶数なら、出稽古ジムが候補にあれば選ぶ。
// 王座を持ったら、たいてい防衛を選ぶ（王者の重い怪我を出すため）。再受験は聞かれたらたいてい受ける。
// onStep(before, action, out) が各操作のあとに呼ばれる
function play(engine, seed, mode, onStep) {
  const pick = engine.rng.create((seed * 2246822519 + mode.length) >>> 0);
  let st = engine.engine.create({ seed, mode, saved: [] });
  let steps = 0;
  while (st.phase !== 'result') {
    steps += 1;
    if (steps > 4000) throw new Error('終わらない（seed=' + seed + '）');
    const acts = engine.engine.actions(st);
    const usable = acts.filter((a) => a.type !== 'back' && (a.type !== 'quit' || pick.int(80) === 0));
    let action;
    if (st.phase === 'mode') action = { type: 'chooseMode', mode };
    else if (st.phase === 'create') action = { type: 'createBoxer', name: '試合' + seed, style: engine.config.styles[pick.int(3)].key };
    else if (st.phase === 'seniors') action = { type: 'chooseSeniors', ids: [] };
    else if (st.phase === 'gym' && seed % 2 === 0 && acts.some((a) => a.gym === 'nomad')) action = { type: 'chooseGym', gym: 'nomad' };
    else if (st.phase === 'titleChoice' && pick.int(4) > 0) action = { type: 'titleAction', choice: 'defend' };
    else if (st.phase === 'proTest' && st.queue[0].data.ask) action = { type: 'answer', yes: pick.int(10) > 0 };
    else action = usable[pick.int(usable.length)];
    const out = engine.engine.apply(st, action);
    const bad = out.events.find((e) => e.type === 'rejected');
    if (bad) throw new Error('はじかれた: ' + st.phase + ' / ' + J(action) + ' / ' + bad.reason);
    if (onStep) onStep(st, action, out);
    st = out.state;
  }
  return st;
}

// 2モード × シードで1回だけ回し、試合と怪我の記録を集める（いくつものテストが読む）
let scanned = null;
function scan() {
  if (scanned) return scanned;
  const s = { proStarted: [], amaResults: [], proResults: 0, outcomeSeen: {}, injuries: [], thirdFails: [] };
  for (const mode of MODES) {
    for (let seed = 1; seed <= 150; seed += 1) {
      play(Dopa, seed, mode, (before, action, out) => {
        const ev = out.events;
        for (const e of ev) {
          if (e.type === 'fightStarted' && e.kind !== 'amateur') s.proStarted.push(e.kind);
          if (e.type === 'fightResult' && e.result !== 'noFight') {
            if (e.record) {
              // E22：プロの試合の outcome と、通算の勝ち・負け・引き分けの増え方
              const row = config.fight.results.find((r) => r.key === e.result);
              assert.ok(row, 'fight.results にない結果: ' + e.result);
              const prev = before.career.record;
              const grew = { w: e.record.w - prev.w, l: e.record.l - prev.l, d: e.record.d - prev.d };
              const want = { w: row.outcome === 'win' ? 1 : 0, l: row.outcome === 'loss' ? 1 : 0, d: row.outcome === 'draw' ? 1 : 0 };
              assert.deepStrictEqual(grew, want, mode + ':' + seed + ' ' + e.result);
              s.proResults += 1;
              s.outcomeSeen[row.outcome] = (s.outcomeSeen[row.outcome] || 0) + 1;
            } else {
              s.amaResults.push({ result: e.result, license: e.license });
            }
          }
          if (e.type === 'proTestResult' && !e.passed && e.attempts === config.career.proTest.maxAttempts) {
            s.thirdFails.push(mode + ':' + seed);
          }
        }
        // E25：この操作で積まれた重い怪我の局面のデータを、その期の injury のイベントと並べる
        // 同じ期に年齢の上限で引退したとき（局面 result）は、待ち行列を空にして結果へ行くので並べない
        // （M6 の T-603 で接待のキャリアが年齢の上限まで届くようになり、指紋のないこのシードの組に入ってきた）
        const hurt = ev.filter((e) => e.type === 'injury' && e.effect === 'noFight');
        if (hurt.length && out.state.phase !== 'result') {
          const entries = out.state.queue.filter((q) => q.phase === 'injury');
          assert.strictEqual(entries.length, hurt.length, mode + ':' + seed + ' 重い怪我の局面の数');
          s.injuries.push({ mode, seed, before, events: ev, hurt, entries, state: out.state, view: Dopa.engine.view(out.state) });
        }
      });
    }
  }
  scanned = s;
  return s;
}

// ---------------------------------------------------------------------------
// E20：config.fight.kinds[].opponentLabel
// ---------------------------------------------------------------------------

test('E20：プロの8種類に opponentLabel（防衛戦は「指名挑戦者」、ほかは「相手」）、アマの2種類は null', () => {
  const kinds = config.fight.kinds;
  assert.deepStrictEqual(plain(kinds.map((k) => k.key)).sort(), PRO_KINDS.concat(AMA_KINDS).sort());
  for (const key of PRO_KINDS) {
    const row = kinds.find((k) => k.key === key);
    assert.strictEqual(row.opponentLabel, key === 'defense' ? '指名挑戦者' : '相手', key);
  }
  for (const key of AMA_KINDS) assert.strictEqual(kinds.find((k) => k.key === key).opponentLabel, null, key);
  // 既存の値（キー・相手の基準・ラウンド・伸び）は変えていない（完了条件4）。titleDomestic の相手の基準だけは、
  // E20 のあとの T-501 のバランスの調整で 73 から 74 にした（D-135 (1)(d)。E20 で足した opponentLabel とは別の変更）。
  // M6 の T-607 のバランスの調整で 74 から 77 にした（I1）。回10c（T-607 の2回目）で 77 から 76 にした（I14）
  assert.deepStrictEqual(
    plain(kinds.map((k) => [k.key, k.label, k.opponent, k.rounds, k.growth, !!k.big])),
    [
      ['amaLocal', '地区予選', 20, 3, 0.8, false],
      ['amaNational', '全国大会', [30, 45], 3, 1.0, false],
      ['c4', '4回戦', 40, 4, 1.0, false],
      ['b6', '6回戦', 50, 6, 1.2, false],
      ['a10', '10回戦', 58, 10, 1.5, false],
      ['rankingBout', 'ランキング戦', 65, 10, 1.6, true],
      ['titleDomestic', '国内王座戦', 76, 12, 2.0, true], // T-501 で 73 → 74（バランスの調整。PO の決定 D-135 (1)(d)）、M6 の T-607 で 74 → 77（I1）、回10c で 77 → 76（I14）
      ['titlePacific', '環太平洋王座戦', 85, 12, 2.0, true], // M6 の T-604b で 92 → 85（D-144 (4)。主な設計 E）
      ['titleWorld', '世界王座戦', 95, 12, 2.0, true], // M6 の T-604b で 114 → 95（D-144 (4)。主な設計 E）
      ['defense', '防衛戦', null, 12, 1.8, true],
    ]
  );
});

test('E20：上の帯の「指名挑戦者」（ranking.stages）を書き換えても opponentLabel は変わらない（元の値から引いていない）', () => {
  assert.strictEqual(config.career.ranking.stages[3], '指名挑戦者');
  const changed = loadWith([[/stages: \['圏外', 'ランカー', '挑戦圏', '指名挑戦者'\]/, "stages: ['圏外', 'ランカー', '挑戦圏', '次の挑戦者']"]]).config;
  assert.strictEqual(changed.career.ranking.stages[3], '次の挑戦者');
  assert.strictEqual(changed.fight.kinds.find((k) => k.key === 'defense').opponentLabel, '指名挑戦者');
});

test('E20：2モード×多数のシードで出たプロの fightStarted の全部で、その kind の行の opponentLabel が空でない', () => {
  const s = scan();
  const seen = {};
  for (const kind of s.proStarted) {
    const row = config.fight.kinds.find((k) => k.key === kind);
    assert.ok(row, 'fight.kinds にない kind: ' + kind);
    assert.ok(typeof row.opponentLabel === 'string' && row.opponentLabel.length > 0, kind);
    seen[kind] = true;
  }
  assert.ok(s.proStarted.length > 1000);
  for (const key of ['c4', 'b6', 'a10', 'rankingBout', 'titleDomestic', 'defense']) assert.ok(seen[key], key + ' の試合が出ていない');
});

// ---------------------------------------------------------------------------
// E21：config.amateur.licenseLabels
// ---------------------------------------------------------------------------

test('E21：licenseLabels のキーがライセンスのとる値の全部と同じで、classB・classA は級の label ＋「から」', () => {
  const labels = config.amateur.licenseLabels;
  const values = new Set(config.amateur.stages.map((s) => s.license).filter((v) => v !== null));
  values.add(config.amateur.twoNationalWinsLicense);
  assert.deepStrictEqual(Object.keys(labels).sort(), Array.from(values).sort());
  assert.strictEqual(labels.testExempt, 'プロテスト免除');
  assert.strictEqual(labels.classB, config.career.classes.find((c) => c.key === 'b').label + 'から');
  assert.strictEqual(labels.classA, config.career.classes.find((c) => c.key === 'a').label + 'から');
  // T-211 の画面の PROVISIONAL.license と同じ言葉
  assert.deepStrictEqual(plain(labels), { testExempt: 'プロテスト免除', classB: 'B級（6回戦）から', classA: 'A級（8〜10回戦）から' });
});

test('E21：級の label を書き換えると、licenseLabels も変わる（級の名前を2か所に書いていない）', () => {
  const changed = loadWith([
    [/label: 'B級（6回戦）'/, "label: 'B級（六回戦）'"],
    [/label: 'A級（8〜10回戦）'/, "label: 'A級（十回戦）'"],
  ]).config;
  assert.deepStrictEqual(plain(changed.amateur.licenseLabels), { testExempt: 'プロテスト免除', classB: 'B級（六回戦）から', classA: 'A級（十回戦）から' });
});

test('E21：2モード×多数のシードで出たアマの fightResult.license の値の全部に言葉がある', () => {
  const s = scan();
  const seen = {};
  for (const r of s.amaResults) {
    if (r.license === null) continue;
    assert.ok(typeof config.amateur.licenseLabels[r.license] === 'string' && config.amateur.licenseLabels[r.license], r.license);
    seen[r.license] = true;
  }
  assert.ok(seen.testExempt && seen.classB, 'ライセンスが出ていない ' + J(seen));
});

// ---------------------------------------------------------------------------
// E22：config.fight.results[].outcome、config.amateur.stages[].outcome
// ---------------------------------------------------------------------------

test('E22：fight.results と amateur.stages の全部の行に outcome（win・loss・draw）。ほかの値は前のまま', () => {
  assert.deepStrictEqual(
    plain(config.fight.results.map((r) => [r.key, r.outcome, r.growth, r.rankDelta, r.injuryRate])),
    [
      ['koWin', 'win', 1.2, 3, 0.5],
      ['tkoWin', 'win', 1.2, 3, 0.5],
      ['decisionWin', 'win', 0.6, 2, 0.8],
      ['draw', 'draw', 0.3, 0, 1.0],
      ['decisionLoss', 'loss', 0.3, -1, 1.2],
      ['tkoLoss', 'loss', 0, -3, 2.0],
      ['koLoss', 'loss', 0, -3, 3.0],
    ]
  );
  assert.deepStrictEqual(
    plain(config.amateur.stages.map((s) => [s.key, s.outcome, s.growth, s.evaluation, s.license])),
    [
      ['prefLose', 'loss', 0, 0, null],
      ['prefBest4', 'win', 1, 1, null],
      ['prefWin', 'win', 2, 2, null],
      ['nationalBest8', 'win', 4, 3, 'testExempt'],
      ['nationalWin', 'win', 7, 5, 'classB'],
    ]
  );
});

test('E22：2モード×多数のシードのプロの試合で、outcome の win・loss・draw が通算の勝ち・負け・引き分けの増え方と同じ。アマの結果は stages にある', () => {
  const s = scan();
  // 増え方の照合は scan の中で1試合ずつしている
  assert.ok(s.proResults > 1000);
  for (const key of ['win', 'loss', 'draw']) assert.ok(s.outcomeSeen[key] > 0, key + ' が出ていない ' + J(s.outcomeSeen));
  const seen = {};
  for (const r of s.amaResults) {
    const row = config.amateur.stages.find((x) => x.key === r.result);
    assert.ok(row, 'amateur.stages にない結果: ' + r.result);
    seen[row.outcome] = true;
  }
  assert.ok(seen.win && seen.loss);
});

// ---------------------------------------------------------------------------
// E23：config.growthStages
// ---------------------------------------------------------------------------

test('E23：growthStages は高校・C級・B級・A級・ランカー以降の4つで、並びが全部の成長型の byStage のキーと同じ', () => {
  assert.deepStrictEqual(plain(config.growthStages), [
    { key: 'highschool', label: '高校' },
    { key: 'cb', label: 'C級・B級' },
    { key: 'a', label: 'A級' },
    { key: 'ranked', label: 'ランカー以降' },
  ]);
  const keys = config.growthStages.map((s) => s.key);
  for (const t of config.growthTypes) assert.deepStrictEqual(plain(Object.keys(t.byStage)), plain(keys), t.key);
  // 言葉に幅のない区切りなどの見せ方の印を入れない（折れ方は画面が決める）
  for (const s of config.growthStages) assert.ok(!/[\u00ad\u200b-\u200f\u2060\ufeff]/.test(s.label), s.key);
});

// ---------------------------------------------------------------------------
// E24：特殊能力の説明と勧告の理由の言い換え
// ---------------------------------------------------------------------------

function perkDef(cfg, key) {
  return [].concat(cfg.perks.talents, cfg.perks.rare, cfg.perks.minus).find((p) => p.key === key);
}

test('E24：大舞台の男・本番に弱い・興行の目玉と、勧告の理由 losingStreak の言葉（PO の返事 2026-12-13）', () => {
  assert.strictEqual(perkDef(config, 'bigStage').note, 'ランキング戦と王座戦で、実力以上の力が出る');
  assert.strictEqual(perkDef(config, 'chokeUp').note, 'ランキング戦と王座戦で、実力を出し切れない');
  assert.strictEqual(perkDef(config, 'headliner').note, 'マッチメイクが1.4倍。昇格とランカー入りでも目に留まりやすい');
  // losingStreak の note は T-522 で、モードで変わる数を持たない言い方にした（D-182 (3)・D-184 (3)。前は「2連敗以上で、…」）
  assert.strictEqual(config.career.advice.conditions.find((c) => c.key === 'losingStreak').note, '連敗が続き、その級で通用する力が見えない');
  // 古い言葉は、指紋の道具の「足す前の形に戻す」が持っている
  assert.deepStrictEqual(plain(fp.PERK_NOTES_BEFORE_T224), {
    bigStage: 'ランキング戦と王座戦で試合力+4',
    chokeUp: 'ランキング戦と王座戦で試合力−4',
    headliner: 'マッチメイクが1.4倍。評価がさらに+2',
  });
});

test('E24：全部の特殊能力の説明と勧告の理由に「試合力」「評価」「ライン」が入っていない', () => {
  const all = [].concat(config.perks.talents, config.perks.rare, config.perks.minus);
  assert.strictEqual(all.length, 21);
  for (const p of all) {
    assert.ok(typeof p.note === 'string' && p.note.length > 0, p.key);
    assert.ok(!INTERNAL_WORDS.test(p.note), p.key + ': ' + p.note);
  }
  for (const c of config.career.advice.conditions) assert.ok(!INTERNAL_WORDS.test(c.note), c.key + ': ' + c.note);
  assert.ok(!INTERNAL_WORDS.test(config.career.championAdvice.note));
});

test('E24：興行の目玉の倍率は effect.matchmaking から作っている（書き換えると文も変わる）', () => {
  const changed = loadWith([[/effect: \{ matchmaking: 1\.4, evaluationBonus: 2 \}/, 'effect: { matchmaking: 1.55, evaluationBonus: 2 }']]).config;
  assert.strictEqual(perkDef(changed, 'headliner').note, 'マッチメイクが1.55倍。昇格とランカー入りでも目に留まりやすい');
});

test('E24：言い換えた4つのキー・evaluation・effect は前のまま（効き方を変えていない）', () => {
  const rows = ['bigStage', 'chokeUp', 'headliner'].map((key) => {
    const p = perkDef(config, key);
    return [p.key, p.label, p.evaluation, p.effect];
  });
  assert.deepStrictEqual(plain(rows), [
    ['bigStage', '大舞台の男', 1, { bigFightPower: 4 }],
    ['chokeUp', '本番に弱い', -1, { bigFightPower: -4 }],
    ['headliner', '興行の目玉', 1, { matchmaking: 1.4, evaluationBonus: 2 }],
  ]);
  // losingStreak の streak（前の note の「2連敗」の元の値。どこからも読まれていなかった）は T-522 で消した。
  // 連敗の数はモードごとの modes[].adviceLosingStreak（D-149 (4)）
  const streak = config.career.advice.conditions.find((c) => c.key === 'losingStreak');
  assert.deepStrictEqual(Object.keys(streak).sort(), ['key', 'note']);
  for (const m of config.modes) assert.ok(Number.isInteger(m.adviceLosingStreak) && m.adviceLosingStreak >= 1, m.key);
  assert.deepStrictEqual(plain(config.career.advice.conditions.map((c) => c.key)), ['losingStreak', 'noWin', 'oldNoTitle', 'declined']);
});

test('E24：view.perks[].note は config の新しい言葉を写す', () => {
  let st = Dopa.engine.create({ seed: 5, mode: 'normal' });
  st = Dopa.engine.apply(st, { type: 'chooseMode', mode: 'normal' }).state;
  st = Dopa.engine.apply(st, { type: 'createBoxer', name: '説明', style: 'boxer' }).state;
  const copy = JSON.parse(J(st));
  copy.perks = ['bigStage', 'chokeUp', 'headliner'];
  const notes = Dopa.engine.view(copy).perks.map((p) => p.note);
  assert.deepStrictEqual(notes, ['bigStage', 'chokeUp', 'headliner'].map((key) => perkDef(config, key).note));
});

// ---------------------------------------------------------------------------
// E25：重い怪我の局面の at・rankDelta・rankAfter
// ---------------------------------------------------------------------------

test('E25：重い怪我の全部で、at がその期の injury のイベントと同じで、rankDelta・rankAfter が実際の順位の動きと同じ', () => {
  const s = scan();
  const mid = config.injury.severity.find((r) => r.key === 'mid');
  const { top, entryPosition } = config.career.ranking;
  const cases = { moved: 0, tenth: 0, unranked: 0, champion: 0, fight: 0, training: 0 };
  for (const row of s.injuries) {
    const where = row.mode + ':' + row.seed;
    const ev = row.events;
    // 怪我の前の順位：プロの試合があれば試合のあと（王座が動けば1位）、なければ期の初め
    const fr = ev.find((e) => e.type === 'fightResult' && e.record);
    const titleMoved = ev.some((e) => e.type === 'titleWon' || e.type === 'titleLost');
    let rank = fr ? (titleMoved ? top : fr.rankAfter) : row.before.career.rankPos;
    // ランカーかどうかは怪我のときの値（期の終わりのランカー入りより前）。王座は期の中で試合のあとにしか動かない
    const career = { ranked: row.before.career.ranked, title: row.state.career.title };
    row.hurt.forEach((e, i) => {
      const data = row.entries[i].data;
      // 既存の項目はそのまま、injury のイベントには足していない。note は M6 の T-603 で鍵ごと消した（docs/api.md 7節 M6-4）
      assert.deepStrictEqual(Object.keys(e), ['type', 'severity', 'label', 'at', 'effect'], where);
      assert.strictEqual(data.severity, e.severity, where);
      assert.strictEqual(data.label, e.label, where);
      assert.ok(!('note' in data), where);
      assert.strictEqual(data.at, e.at, where);
      cases[e.at] += 1;
      let want;
      let after;
      if (!career.ranked) {
        want = 0;
        after = null;
        cases.unranked += 1;
      } else if (career.title) {
        // 王者の重い怪我では順位が動かない（T-227。D-073）：rankAfter は怪我の前の順位のまま
        want = 0;
        after = rank;
        cases.champion += 1;
      } else {
        after = Math.min(Math.max(rank - mid.rankDelta, top), entryPosition);
        want = rank - after;
        if (rank === entryPosition) cases.tenth += 1;
        else cases.moved += 1;
        rank = after;
      }
      assert.strictEqual(data.rankDelta, want, where + ' rankDelta');
      assert.strictEqual(data.rankAfter, after, where + ' rankAfter');
    });
    // view.current は待ち行列の先頭（いちばん前の重い怪我）が局面 injury のとき、そのデータと同じ
    if (row.state.phase === 'injury') assert.deepStrictEqual(plain(row.view.current), plain(row.entries[0].data), where);
    // 最後の重い怪我の rankAfter は、次の画面の view.career.ranking と同じ（ランカーのとき）
    const last = row.entries[row.entries.length - 1].data;
    if (last.rankAfter !== null) assert.strictEqual(last.rankAfter, row.view.career.ranking, where);
  }
  // 10位で下がれないとき、ランカーでないとき、王者のときが、どれも実際に出ている（そのときは rankDelta が 0）
  for (const key of Object.keys(cases)) assert.ok(cases[key] > 0, key + ' が出ていない ' + J(cases));
});

test('E25：10位のランカー・ランカーでない選手・王者の重い怪我で rankDelta が 0、10位より上のランカーは -1', () => {
  const s = scan();
  let tenth = 0;
  let upper = 0;
  let champion = 0;
  for (const row of s.injuries) {
    const data = row.entries[0].data;
    const fr = row.events.find((e) => e.type === 'fightResult' && e.record);
    const titleMoved = row.events.some((e) => e.type === 'titleWon' || e.type === 'titleLost');
    const rank = fr ? (titleMoved ? 1 : fr.rankAfter) : row.before.career.rankPos;
    if (row.before.career.ranked && row.state.career.title) {
      // 王者：順位は動かず、rankAfter は怪我の前の順位（T-227。D-073）
      assert.strictEqual(data.rankDelta, 0);
      assert.strictEqual(data.rankAfter, rank);
      champion += 1;
    } else if (!row.before.career.ranked) {
      assert.strictEqual(data.rankDelta, 0);
      assert.strictEqual(data.rankAfter, null);
    } else if (rank === config.career.ranking.entryPosition) {
      assert.strictEqual(data.rankDelta, 0);
      assert.strictEqual(data.rankAfter, 10);
      tenth += 1;
    } else {
      assert.strictEqual(data.rankDelta, -1);
      assert.strictEqual(data.rankAfter, rank + 1);
      upper += 1;
    }
  }
  assert.ok(tenth > 0 && upper > 0 && champion > 0, J({ tenth, upper, champion }));
});

test('E25：怪我の効き方と確率（config.injury）は前のまま', () => {
  assert.deepStrictEqual(plain(config.injury.severity), [
    { key: 'light', label: '軽い怪我', rate: 0.63, nextTrainingRate: 0.7 },
    { key: 'mid', label: '重い怪我', rate: 0.33, trainingRate: 0.5, noFight: true, rankDelta: -1 },
    { key: 'severe', label: 'ドクターストップ', rate: 0.04, retire: 'doctorStop' },
  ]);
  assert.deepStrictEqual(plain(config.injury.base), { fight: 0.1, training: 0.03 });
});

// ---------------------------------------------------------------------------
// E26：3回目のプロテスト不合格で、引退を「次へ」まで遅らせる
// ---------------------------------------------------------------------------

// 3回目に落ちる spin まで進め、その spin の前の state と結果を返す（なければ null）
function untilThirdFail(engine, seed, mode) {
  let found = null;
  try {
    play(engine, seed, mode, (before, action, out) => {
      if (found) return;
      if (out.events.some((e) => e.type === 'proTestResult' && !e.passed && e.attempts === engine.config.career.proTest.maxAttempts)) {
        found = { before, action, out };
        throw new Error('stop');
      }
    });
  } catch (err) {
    if (!found) throw err;
  }
  return found;
}

// E26 の形を確かめる（完了条件3）
function checkThirdFail(engine, found, where) {
  const max = engine.config.career.proTest.maxAttempts;
  const { before, out } = found;
  const ev = out.events;
  // retired を出さない。proTestResult のあとに来てよいのは、期の終わりの序列の比べ直しの rankAnnounced だけ
  assert.ok(!ev.some((e) => e.type === 'retired'), where + ' retired が出た');
  const at = ev.findIndex((e) => e.type === 'proTestResult');
  assert.ok(ev.slice(at + 1).every((e) => e.type === 'rankAnnounced'), where + ' ' + J(ev.slice(at + 1).map((e) => e.type)));
  assert.strictEqual(ev[at].passed, false);
  assert.strictEqual(ev[at].attempts, max);
  // 期が1つ進む（2回目の不合格の期と同じ）
  assert.strictEqual(out.state.term, before.term + 1, where);
  let st = out.state;
  // 同じ期に重い怪我があれば、怪我の知らせが先（2回目の不合格の期と同じ並び）
  if (st.phase === 'injury') {
    const o = engine.engine.apply(st, { type: 'next' });
    assert.deepStrictEqual(plain(o.events), []);
    st = o.state;
  }
  assert.strictEqual(st.phase, 'proTest', where);
  const view = engine.engine.view(st);
  assert.strictEqual(view.current.passed, false);
  assert.strictEqual(view.current.ask, false);
  assert.strictEqual(view.current.attempts, max);
  assert.strictEqual(view.current.maxAttempts, max);
  assert.strictEqual(view.ending, null);
  assert.strictEqual(view.result, null);
  assert.deepStrictEqual(plain(engine.engine.actions(st)), [{ type: 'next' }]);
  // answer は受け付けない
  assert.ok(engine.engine.apply(st, { type: 'answer', yes: true }).events.some((e) => e.type === 'rejected'));
  // 「次へ」で引退（retired がちょうど1つ）。乱数は引かない
  const next = engine.engine.apply(st, { type: 'next' });
  const retired = next.events.filter((e) => e.type === 'retired');
  assert.strictEqual(retired.length, 1, where);
  assert.strictEqual(retired[0].ending, 'proTestFailed');
  assert.strictEqual(retired[0].saved, true);
  assert.strictEqual(next.state.rng, st.rng);
  assert.strictEqual(next.state.phase, 'result');
  assert.strictEqual(next.state.queue.length, 0);
  const v2 = engine.engine.view(next.state);
  assert.ok(v2.result, where + ' view.result がない');
  assert.strictEqual(v2.ending, 'proTestFailed');
  // 結果は期が進んだあとの値で作る（2回目の不合格で「あきらめる」を選んだときと同じ作り方）
  assert.strictEqual(v2.result.age, engine.career.ageOf(next.state.term));
  const rec = engine.save.toRecord(next.state);
  assert.ok(rec, where + ' 保存されない');
  assert.strictEqual(rec.ending, 'proTestFailed');
  return next.state;
}

test('E26：config を変えないエンジンで3回目に落ちるプレイ（ふつうのモードのシード13・175・201、sim の既定の選び方）', () => {
  // sim.playOne の既定の選び方（再受験はいつも受ける）で、3回目に落ちて終わる
  for (const seed of [13, 175, 201]) {
    const row = Dopa.sim.playOne({ seed, mode: 'normal' });
    assert.strictEqual(row.ending, 'proTestFailed', 'seed=' + seed);
  }
  // 無作為の通しプレイで、3回目に落ちるプレイを集めて形を確かめる
  let checked = 0;
  for (const mode of MODES) {
    for (let seed = 1; seed <= 150; seed += 1) {
      const found = untilThirdFail(Dopa, seed, mode);
      if (!found) continue;
      checkThirdFail(Dopa, found, mode + ':' + seed);
      checked += 1;
    }
  }
  assert.ok(checked > 0, '3回目に落ちるプレイがない');
});

test('E26：必ず落ちるようにした写しで、2モードとも3回目の不合格は「次へ」で引退する', () => {
  const D = loadAlwaysFail();
  const perMode = {};
  let withRank = 0;
  for (const mode of MODES) {
    for (let seed = 1; seed <= 40; seed += 1) {
      const found = untilThirdFail(D, seed, mode);
      if (!found) continue; // 2回目であきらめたプレイ
      if (found.out.events.some((e) => e.type === 'rankAnnounced')) withRank += 1;
      const end = checkThirdFail(D, found, mode + ':' + seed);
      assert.strictEqual(end.ending, 'proTestFailed');
      perMode[mode] = (perMode[mode] || 0) + 1;
    }
  }
  for (const mode of MODES) assert.ok(perMode[mode] > 20, mode + ' ' + J(perMode));
  assert.ok(withRank > 0, '序列の比べ直しで rankAnnounced が出るプレイがない');
});

test('E26：1ゲームで retired はちょうど1回。1回目・2回目の不合格は聞かれる形で、2回目で「あきらめる」とその場で引退する', () => {
  const D = loadAlwaysFail();
  for (const mode of MODES) {
    for (let seed = 1; seed <= 20; seed += 1) {
      // 通しで retired の数を数える
      let retired = 0;
      play(D, seed, mode, (before, action, out) => {
        retired += out.events.filter((e) => e.type === 'retired').length;
      });
      assert.strictEqual(retired, 1, mode + ':' + seed);
    }
    // 2回目の不合格で「あきらめる」
    let st = D.engine.create({ seed: 3, mode });
    let fails = 0;
    let steps = 0;
    while (st.phase !== 'result') {
      steps += 1;
      assert.ok(steps < 2000);
      let action;
      if (st.phase === 'mode') action = { type: 'chooseMode', mode };
      else if (st.phase === 'create') action = { type: 'createBoxer', name: '諦め', style: 'boxer' };
      else if (st.phase === 'seniors') action = { type: 'chooseSeniors', ids: [] };
      else if (st.phase === 'proTest') {
        const cur = D.engine.view(st).current;
        assert.strictEqual(cur.ask, true, '1回目・2回目は聞かれる');
        assert.strictEqual(cur.attempts, fails + 1);
        fails += 1;
        action = { type: 'answer', yes: fails < 2 };
      } else action = D.engine.actions(st).filter((a) => a.type !== 'back' && a.type !== 'quit')[0];
      const out = D.engine.apply(st, action);
      if (st.phase === 'proTest' && fails === 2) {
        assert.strictEqual(out.events.filter((e) => e.type === 'retired').length, 1);
        assert.strictEqual(out.state.phase, 'result');
        assert.strictEqual(out.state.ending, 'proTestFailed');
      }
      st = out.state;
    }
    assert.strictEqual(fails, 2);
  }
});

// ---------------------------------------------------------------------------
// 指紋の道具（tests/helpers/fingerprint.js の toBeforeT224*）
// ---------------------------------------------------------------------------

test('指紋の道具の「T-224 の前の形に戻す」は、E25 の3項目を除き、E24 の言葉はいまの config の言葉のときだけ戻す', () => {
  const view = {
    phase: 'injury',
    current: { severity: 'mid', label: '重い怪我', note: 'x', at: 'fight', rankDelta: -1, rankAfter: 4 },
    perks: [
      { key: 'bigStage', note: perkDef(config, 'bigStage').note },
      { key: 'chokeUp', note: '別の文' },
      { key: 'headliner', note: perkDef(config, 'headliner').note },
      { key: 'ironChin', note: perkDef(config, 'ironChin').note },
    ],
  };
  const back = fp.toBeforeT224View(Dopa, JSON.parse(J(view)));
  assert.deepStrictEqual(back.current, { severity: 'mid', label: '重い怪我', note: 'x' });
  assert.deepStrictEqual(
    back.perks.map((p) => p.note),
    ['ランキング戦と王座戦で試合力+4', '別の文', 'マッチメイクが1.4倍。評価がさらに+2', perkDef(config, 'ironChin').note]
  );
  const state = { queue: [{ phase: 'injury', data: { severity: 'mid', at: 'training', rankDelta: 0, rankAfter: null } }, { phase: 'proTest', data: { at: 'keep' } }] };
  const backState = fp.toBeforeT224State(Dopa, JSON.parse(J(state)));
  assert.deepStrictEqual(backState.queue, [{ phase: 'injury', data: { severity: 'mid' } }, { phase: 'proTest', data: { at: 'keep' } }]);
});
