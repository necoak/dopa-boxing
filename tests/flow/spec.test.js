'use strict';
// 仕様から書いた通しの検査（M1 の独立検証。qa）。
//
// 既存の tests/engine と tests/flow/play.test.js は、実装の関数を呼んで同じ式で答え合わせをしているものが多い。
// ここは `docs/game-design.md` と `docs/decisions.md` の D-003〜D-008 の文章だけから期待値を書き、
// エンジンを `Dopa.engine.apply` の操作だけで動かして確かめる。数値（28歳・3回・0.9倍など）は企画書の値を
// このファイルに書いてある。config の値を読んで期待値にしない（読むと、config が変わったときに一緒に動いてしまう）。
//
// `todo` のテストは、仕様と食い違う（と QA が判断した）ものの記録。落ちても全体は失敗にならず、
// `node --test` の出力に `# TODO` と出る。直ったら `todo` を外すこと。

const test = require('node:test');
const assert = require('node:assert');
const { loadEngine } = require('../helpers/engine.js');

const Dopa = loadEngine();

// ---------------------------------------------------------------------------
// 道具
// ---------------------------------------------------------------------------

// 何も指定しないときの操作（前に進める無難な選び方）
function basic(st, acts, o) {
  const has = (type) => acts.find((a) => a.type === type);
  switch (st.phase) {
    case 'mode':
      return { type: 'chooseMode', mode: o.mode };
    case 'create':
      return { type: 'createBoxer', name: '', style: o.style || 'fighter' };
    case 'weightClass':
      return acts.find((a) => a.type === 'chooseWeightClass');
    case 'seniors':
      return { type: 'chooseSeniors', ids: [] };
    case 'gym': {
      const want = o.gym || 'town';
      const hit = acts.find((a) => a.type === 'chooseGym' && a.gym === want);
      return hit || acts.find((a) => a.type === 'chooseGym');
    }
    case 'advice':
      return { type: 'answer', yes: o.adviceYes !== undefined ? o.adviceYes : true };
    case 'transfer':
      return { type: 'answer', yes: false };
    case 'proTest':
      if (st.queue[0] && st.queue[0].data.ask) return { type: 'answer', yes: o.retake !== undefined ? o.retake : true };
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

// 1人分を動かす。decide(st, acts, ctx) が操作を返せばそれを使い、null なら basic を使う。
// stop(st) が真になった状態を返す。結果の画面まで進んだらそこで止まる。
// apply が rejected を返したら、actions が返した操作がはじかれたということなので、その場で落とす。
function drive(D, o) {
  let st = o.state || D.engine.create({ seed: o.seed, mode: o.mode || 'normal' });
  const events = [];
  let guard = 0;
  while (st.phase !== 'result') {
    if (o.stop && o.stop(st)) return { st, events };
    guard += 1;
    assert.ok(guard < 4000, '終わらない（seed=' + o.seed + ' / phase=' + st.phase + '）');
    const acts = D.engine.actions(st);
    let action = o.decide ? o.decide(st, acts, o) : null;
    if (!action) action = basic(st, acts, o);
    const out = D.engine.apply(st, action);
    const rej = out.events.find((e) => e.type === 'rejected');
    assert.ok(!rej, '操作がはじかれた: ' + st.phase + ' / ' + JSON.stringify(action) + ' / ' + (rej && rej.reason));
    if (o.onStep) o.onStep(st, action, out);
    for (const e of out.events) events.push(e);
    st = out.state;
  }
  if (o.stop && o.stop(st)) return { st, events };
  return { st, events };
}

// 王座を獲って、最初に「王座を獲ったあとの選択」が出た状態を返す。接待（前の超接待）の自動プレイで探す
function reachTitleChoice(seed, mode) {
  const { st } = drive(Dopa, { seed, mode: mode || 'veryEasy', stop: (s) => s.phase === 'titleChoice' });
  return st.phase === 'titleChoice' ? st : null;
}

function findTitleChoice(count, mode) {
  const out = [];
  for (let seed = 1; seed < 600 && out.length < count; seed += 1) {
    const st = reachTitleChoice(seed, mode);
    if (st) out.push(st);
  }
  assert.ok(out.length >= count, '王座を獲る選手が足りない');
  return out;
}

// プロの試合ができる状態（高校を終えて、国内ランカー前）まで進める
function reachPro(seed, mode, o) {
  const { st } = drive(Dopa, Object.assign({ seed, mode: mode || 'veryEasy', stop: (s) => s.phase === 'term' && s.career && s.career.classKey !== 'highschool' }, o || {}));
  assert.strictEqual(st.phase, 'term', 'プロに上がれない seed=' + seed);
  return st;
}

function ageOf(term) {
  return 16 + Math.floor(term / 2); // 企画書「年表」：高校1年の春が16歳、1期＝半年
}

function savedRecordOf(D, st) {
  return D.save.toRecord(st);
}

// ---------------------------------------------------------------------------
// D-003・D-005：引退の形は5つ。ドクターストップ以外は全部保存される
// ---------------------------------------------------------------------------

test('勇退・引退勧告・自分でやめる・ジムを離れる・年齢上限・プロテスト不合格は、実際に遊んで到達でき、全部保存される（D-005・D-020）', () => {
  const want = {
    honorable: (st, acts) => {
      if (st.phase === 'titleChoice' && acts.some((a) => a.choice === 'retire')) return { type: 'titleAction', choice: 'retire' };
      return null;
    },
    advised: () => null, // 勧告を受ける（basic の既定）
    gymLeft: (st) => (st.phase === 'advice' ? { type: 'answer', yes: false } : null),
    quit: (st, acts) => (st.phase === 'term' && acts.some((a) => a.type === 'quit') ? { type: 'quit' } : null),
  };
  const modeOf = { honorable: 'veryEasy', advised: 'normal', gymLeft: 'normal', quit: 'normal' };

  for (const ending of Object.keys(want)) {
    let hit = null;
    for (let seed = 1; seed <= 400 && !hit; seed += 1) {
      const { st } = drive(Dopa, { seed, mode: modeOf[ending], decide: want[ending] });
      if (st.ending === ending) hit = st;
    }
    assert.ok(hit, ending + ' で引退する選手が400人のうちに出ない');
    const rec = savedRecordOf(Dopa, hit);
    assert.ok(rec, ending + ' が保存されない（保存しないのはドクターストップだけ）');
    assert.strictEqual(rec.ending, ending);
    assert.strictEqual(hit.result.saved, true);
    const back = Dopa.save.parse(Dopa.save.serialize([rec]));
    assert.strictEqual(back.broken, 0);
    assert.strictEqual(back.records.length, 1, ending + ' が名鑑に入らない');
  }
});

test('36歳の春の年齢上限（ageLimit）で引退でき、その選手も保存される。それより前に年齢だけで打ち切られない（D-003）', () => {
  let limit = 0;
  for (let seed = 1; seed <= 25; seed += 1) {
    const st0 = reachPro(seed, 'veryEasy');
    // 35歳の秋（term=39）から2期だけ回す。勧告は2回までなら断って続けられる
    const tampered = JSON.parse(JSON.stringify(st0));
    tampered.term = 38; // 35歳の春。まだ打ち切られない
    let st = tampered;
    let spins = 0;
    while (st.phase !== 'result') {
      const acts = Dopa.engine.actions(st);
      let a = st.phase === 'advice' ? { type: 'answer', yes: false } : null;
      if (!a) a = basic(st, acts, { mode: 'veryEasy' });
      if (a.type === 'spin') {
        spins += 1;
        // 36歳の春になる前は、結果の画面になっていない
        assert.ok(ageOf(st.term) < 36, '36歳になっても止まらない');
      }
      const out = Dopa.engine.apply(st, a);
      assert.ok(!out.events.some((e) => e.type === 'rejected'));
      st = out.state;
      assert.ok(spins <= 3, '年齢上限が効かない');
    }
    assert.strictEqual(st.ending, 'ageLimit', '36歳で ageLimit にならない: ' + st.ending);
    assert.strictEqual(ageOf(st.term), 36);
    assert.strictEqual(spins, 2, '35歳の春から2期で36歳の春になる');
    const rec = Dopa.save.toRecord(st);
    assert.ok(rec, '年齢上限の引退が保存されない');
    limit += 1;
  }
  assert.strictEqual(limit, 25);
});

test('プロテストに通らず終わった選手（再受験をやめる／3回落ちる）も保存される（D-020）', () => {
  for (const retake of [false, true]) {
    const D = loadEngine();
    for (const m of D.config.modes) m.proTestTotal = 999; // 絶対に通らない
    for (const stage of D.config.amateur.stages) stage.license = null; // アマの実績で免除されない
    D.config.amateur.twoNationalWinsLicense = null;
    let st = drive(D, { seed: 7, mode: 'normal', retake }).st;
    assert.strictEqual(st.phase, 'result');
    assert.strictEqual(st.ending, 'proTestFailed');
    const rec = D.save.toRecord(st);
    assert.ok(rec, 'プロテスト不合格の選手が保存されない');
    assert.strictEqual(rec.ending, 'proTestFailed');
    assert.strictEqual(D.save.parse(D.save.serialize([rec])).records.length, 1);
    // 防衛・勇退の補正は付かない（王座経験者の評価にならない）。
    // 付くのは「王座に届かなかった」ぶんの補正だけ（config.seniors.evaluationBonus.byBestTitle.none）
    assert.strictEqual(rec.bestTitle, 'none');
    const none = D.config.seniors.evaluationBonus.byBestTitle.none;
    assert.ok(
      Math.abs(rec.evaluationScore - (rec.total + none)) < 1,
      '最高位のぶん以外の補正が付いている: ' + rec.evaluationScore + ' / ' + rec.total + ' + ' + none
    );
  }
});

test('ドクターストップだけが保存されない。結果は「無念」の称号で、名鑑の読み込みでも弾かれる（D-004・D-005）', () => {
  const D = loadEngine();
  // 毎回の抽選で必ず怪我をして、怪我はすべて重傷にする（テスト用の梃子）
  D.config.injury.base.fight = 1;
  D.config.injury.base.training = 1;
  for (const s of D.config.injury.severity) s.rate = s.key === 'severe' ? 1 : 0;
  let stopped = 0;
  for (let seed = 1; seed <= 30; seed += 1) {
    const { st } = drive(D, { seed, mode: 'normal' });
    assert.strictEqual(st.ending, 'doctorStop');
    assert.strictEqual(D.save.toRecord(st), null, 'ドクターストップが保存された');
    assert.strictEqual(st.result.saved, false);
    assert.ok(st.result.titles.some((t) => t.label === '無念'), '称号「無念」が出ない');
    // 画面に出す怪我の言い方に傷病名が入らない（D-004）
    // `config.injury.labels` は読まない（T-509 で消すため。回15 の下ごしらえ）：結果の言い方が、決まった語で傷病名を含まない
    assert.ok(/目|頭部|ドクターストップ/.test(st.result.endingLabel), '終わり方の言い方: ' + st.result.endingLabel);
    assert.ok(!/骨折|打撲|肋骨/.test(st.result.endingLabel), '傷病名が出ている: ' + st.result.endingLabel);
    stopped += 1;
  }
  assert.strictEqual(stopped, 30);
  // 万一ドクターストップの記録が混ざっても、名鑑には入らない
  const good = drive(loadEngine(), { seed: 3, mode: 'normal', decide: (st) => (st.phase === 'advice' ? { type: 'answer', yes: true } : null) }).st;
  const rec = JSON.parse(JSON.stringify(Dopa.save.toRecord(good) || {}));
  if (rec.id) {
    rec.ending = 'doctorStop';
    const back = Dopa.save.parse(JSON.stringify({ format: 1, version: Dopa.config.version, records: [rec] }));
    assert.strictEqual(back.records.length, 0);
    assert.strictEqual(back.broken, 1);
  }
});

// ---------------------------------------------------------------------------
// D-006：接待（前の超接待）では重傷（ドクターストップ）が出ない
// ---------------------------------------------------------------------------

test('接待（前の超接待）では、怪我を毎回して重傷だらけにしても、ドクターストップにならない。通常では必ずなる。前の接待（easy）は接待に読み替える（D-006・D-144 (8)）', () => {
  const rig = (D) => {
    D.config.injury.base.fight = 1;
    D.config.injury.base.training = 1;
    for (const s of D.config.injury.severity) s.rate = s.key === 'severe' ? 0.9 : s.key === 'mid' ? 0.1 : 0;
  };
  const easy = loadEngine();
  rig(easy);
  let injuries = 0;
  for (let seed = 1; seed <= 40; seed += 1) {
    const { st, events } = drive(easy, { seed, mode: 'veryEasy', decide: (s) => (s.phase === 'advice' ? { type: 'answer', yes: false } : null) });
    assert.notStrictEqual(st.ending, 'doctorStop', '接待でドクターストップ seed=' + seed);
    for (const e of events) {
      if (e.type === 'injury') {
        injuries += 1;
        assert.notStrictEqual(e.severity, 'severe', '接待で重傷が出た');
      }
    }
    assert.strictEqual(easy.save.toRecord(st) !== null, true, '接待の引退は必ず名鑑に残る');
  }
  assert.ok(injuries > 100, '怪我が出ていない（梃子が効いていない）');

  const normal = loadEngine();
  rig(normal);
  for (let seed = 1; seed <= 10; seed += 1) {
    const { st } = drive(normal, { seed, mode: 'normal' });
    assert.strictEqual(st.ending, 'doctorStop', '通常では重傷が出るはず');
  }
  // 前の接待（easy）は接待として読み替える（D-144 (8)）：ドクターストップは出ない。state.mode は veryEasy
  for (let seed = 1; seed <= 10; seed += 1) {
    const { st } = drive(normal, { seed, mode: 'easy' });
    assert.strictEqual(st.mode, 'veryEasy', 'easy が接待に読み替えられていない');
    assert.notStrictEqual(st.ending, 'doctorStop', '前の接待（easy）でドクターストップ seed=' + seed);
  }
});

// ---------------------------------------------------------------------------
// D-008：王座を保持している間の選択と、防衛戦
// ---------------------------------------------------------------------------

test('王座を獲った期の選択に、防衛戦・返上して上へ・階級を変えるが並び、勇退は条件を満たすときだけ並ぶ（D-008）', () => {
  const states = findTitleChoice(8);
  for (const st of states) {
    const choices = Dopa.engine.actions(st)
      .filter((a) => a.type === 'titleAction')
      .map((a) => a.choice);
    assert.ok(choices.indexOf('defend') >= 0, '防衛戦に出るがない');
    if (st.career.title !== 'world') assert.ok(choices.indexOf('moveUp') >= 0, '返上して上へがない');
    else assert.ok(choices.indexOf('moveUp') < 0, '世界王座の上はない');
    assert.ok(choices.indexOf('changeClass') >= 0, '階級を変えるがない');
    // 勇退は条件を満たすときだけ（王座を獲っていて、28歳以上 または 防衛3回以上）
    const ok = ageOf(st.term) >= 28 || st.career.defenses >= 3;
    assert.strictEqual(choices.indexOf('retire') >= 0, ok, '勇退の条件が企画書と合わない');
    // view.choices にも同じものが出る
    assert.deepStrictEqual(
      Dopa.engine.view(st).choices.map((c) => c.key).sort(),
      choices.slice().sort()
    );
  }
});

test('勇退の条件：28歳以上、または通算の防衛が3回以上。満たさないときははじかれる。勇退は保存され、評価に +3（D-015・企画書「防衛と、王座を獲ったあとの選択」）', () => {
  const base = findTitleChoice(3);
  for (const st0 of base) {
    const make = (term, defenses) => {
      const s = JSON.parse(JSON.stringify(st0));
      s.term = term;
      s.career.defenses = defenses;
      return s;
    };
    const retireOf = (s) => Dopa.engine.apply(s, { type: 'titleAction', choice: 'retire' });
    // 27歳（term=22 → 16+11）で防衛2回：できない
    let out = retireOf(make(22, 2));
    assert.ok(out.events.some((e) => e.type === 'rejected'), '27歳・防衛2回で勇退できてしまう');
    assert.strictEqual(out.state.phase, 'titleChoice');
    // 27歳でも防衛3回：できる
    out = retireOf(make(22, 3));
    assert.strictEqual(out.state.ending, 'honorable');
    // 28歳（term=24）で防衛0回：できる
    out = retireOf(make(24, 0));
    assert.strictEqual(out.state.ending, 'honorable');
    assert.strictEqual(out.state.phase, 'result');
    const rec = Dopa.save.toRecord(out.state);
    assert.ok(rec, '勇退が保存されない');
    assert.ok(out.state.result.titles.some((t) => t.label === '勇退'), '称号「勇退」が出ない');
    // 先輩としての評価に +3（同じ記録で、引退の形だけ違うものと比べる）
    const other = Object.assign({}, rec, { ending: 'advised' });
    assert.ok(
      Math.abs(Dopa.senior.evaluationScore(rec) - Dopa.senior.evaluationScore(other) - 3) < 1e-9,
      '勇退の評価の補正が +3 でない'
    );
    // 勇退しなかった（防衛を選んだ）あと、次の期に進める
    const d = Dopa.engine.apply(make(24, 0), { type: 'titleAction', choice: 'defend' });
    assert.strictEqual(d.state.phase, 'term');
  }
});

test('防衛を選ぶと次の期は防衛戦になり、1タップ（spin 1回）で終わる。勝てば防衛回数 +1、負ければ王座を失い、ランキング1位に落ちるが最高位は残る', () => {
  let won = 0;
  let lost = 0;
  let heavyAfterLoss = 0;
  for (const st0 of findTitleChoice(30)) {
    let st = Dopa.engine.apply(st0, { type: 'titleAction', choice: 'defend' }).state;
    assert.strictEqual(st.phase, 'term', '防衛を選んだあとは練習の画面に戻る');
    const title = st.career.title;
    const before = st.career.defenses;
    const best = st.career.bestTitle;
    // 試合が組まれる期になるまで（怪我で試合がない期だけ飛ばす）
    for (let i = 0; i < 3; i += 1) {
      const out = Dopa.engine.apply(st, { type: 'spin' });
      const started = out.events.find((e) => e.type === 'fightStarted');
      if (!started) {
        st = out.state;
        if (st.phase !== 'term') break;
        continue;
      }
      assert.strictEqual(started.kind, 'defense', '王座を持っている期は防衛戦のはず: ' + started.kind);
      assert.strictEqual(started.titleAtStake, title);
      assert.strictEqual(out.events.filter((e) => e.type === 'reelStopped').length, 7, '練習のリールは7本');
      const fr = out.events.find((e) => e.type === 'fightResult');
      assert.ok(fr, '1回の spin で試合の結果まで進む');
      if (['koWin', 'tkoWin', 'decisionWin'].indexOf(fr.result) >= 0) {
        won += 1;
        assert.strictEqual(out.state.career.defenses, before + 1);
        assert.strictEqual(out.state.career.title, title);
        assert.ok(out.events.some((e) => e.type === 'titleDefended'));
      } else {
        lost += 1;
        assert.strictEqual(out.state.career.defenses, before);
        if (!out.state.ending) {
          // 負けた・引き分けのとき。引き分けなら王座は保持される（企画書に決めがないので王座の有無は問わない）
          if (fr.result !== 'draw') {
            assert.strictEqual(out.state.career.title, null, '防衛戦に負けても王座がある');
            // 企画書9節：重い怪我は「ランキングが1つ下がる」。防衛戦に負けた同じ期（試合のあと・練習のあと）に重い怪我が出たら、そのぶん下に落ちる
            const heavy = out.events.filter((e) => e.type === 'injury' && e.severity === 'mid').length;
            assert.strictEqual(out.state.career.rankPos, 1 + heavy, '負けたらランキング1位に落ちる（重い怪我 ' + heavy + ' 回のぶん下がる）');
            if (heavy > 0) heavyAfterLoss += 1;
          }
          assert.strictEqual(out.state.career.bestTitle, best, '最高位は失わない');
        }
      }
      break;
    }
  }
  assert.ok(won > 0 && lost > 0, '勝ちと負けの両方が出ていない: ' + won + '/' + lost);
});

test('防衛戦の相手は、防衛を重ねるほど強くなる（1回につき +1.5。企画書「試合」）', () => {
  const mean = (defenses) => {
    let sum = 0;
    const n = 4000;
    for (let i = 0; i < n; i += 1) {
      const rng = Dopa.rng.create(1000 + i);
      sum += Dopa.fight.opponentPower(rng, {
        kindKey: 'defense',
        weightClass: 'feather',
        titleKey: 'domestic',
        defenses,
        ranked: true,
        rankPos: 1,
        gymRank: null,
        shift: { opponentBonus: 0 },
        mode: { opponentOffsetByKind: {} },
      }).value;
    }
    return sum / n;
  };
  const d0 = mean(0);
  const d4 = mean(4);
  const d10 = mean(10);
  assert.ok(Math.abs(d4 - d0 - 6) < 0.3, '防衛4回で +6 のはず: ' + (d4 - d0));
  assert.ok(Math.abs(d10 - d0 - 15) < 0.3, '企画書「10度防衛すると相手の試合力が+15」: ' + (d10 - d0));
  // 実際の試合でも、防衛回数がエンジンから渡されている（通算の防衛回数が増えた状態で、同じ種で相手が強くなる）
  const st0 = findTitleChoice(1)[0];
  const a = JSON.parse(JSON.stringify(st0));
  const b = JSON.parse(JSON.stringify(st0));
  b.career.defenses = a.career.defenses + 6;
  const pa = Dopa.engine.apply(Dopa.engine.apply(a, { type: 'titleAction', choice: 'defend' }).state, { type: 'spin' });
  const pb = Dopa.engine.apply(Dopa.engine.apply(b, { type: 'titleAction', choice: 'defend' }).state, { type: 'spin' });
  const sa = pa.events.find((e) => e.type === 'fightStarted');
  const sb = pb.events.find((e) => e.type === 'fightStarted');
  assert.ok(sa && sb, '防衛戦が始まらない（この状態は怪我で試合がない期にならないはず）');
  // 下馬評（M6：strength のキー5つは残し、言葉は下馬評の帯。docs/api.md 7節 M6-8）。防衛を6回重ねた相手のほうが、対戦カードの戦力が高く、
  // 下馬評は自分に不利な側（tenths が小さい）。同じ種・同じ自分の能力なので、戦力の差は 6 × 1.5 = 9 前後（四捨五入のぶんだけ許す）
  const diff = sb.card.opponent.power - sa.card.opponent.power;
  assert.ok(Math.abs(diff - 9) <= 1.01, '防衛を6回重ねたぶん相手の戦力が 9 上がるはず: ' + diff);
  assert.ok(sb.card.odds.tenths <= sa.card.odds.tenths, '防衛を重ねたほうが下馬評が自分に不利になっていない');
  const order = ['clear', 'favored', 'even', 'tough', 'wall']; // 圧倒的に有利 → 圧倒的に不利（キーは M2 から変わらない）
  assert.ok(order.indexOf(sb.card.odds.key) >= order.indexOf(sa.card.odds.key), '防衛を重ねたほうが相手が強く見えない');
  assert.strictEqual(sa.opponent.strength, sa.card.odds.label, 'fightStarted.opponent.strength は下馬評の言葉（D-144 (7)）');
});

test('防衛を続ける期は毎期は聞かない（V2）。聞かれるのは、獲ったとき・勇退の条件を満たしたとき・防衛を config の回数だけ重ねたとき', () => {
  // PO 判断（2026-12-08）：「防衛戦に出る」を選んだあと、勇退・返上して上へ・階級変更の道が
  // 二度と開かないのは企画書 V2 の意図と違う。config.career.titleChoiceEvery 回の防衛ごとに
  // 出し直す。ここで守るのは「毎期は聞かない」こと
  const every = Dopa.config.career.titleChoiceEvery;
  assert.ok(every >= 2, '毎期（1回ごと）に聞く設定になっている');
  let reigns = 0;
  for (let seed = 1; seed <= 80; seed += 1) {
    const prompts = []; // 王座を獲るたび（titleWon）に1つ
    let current = null;
    drive(Dopa, {
      seed,
      mode: 'veryEasy',
      decide: (st) => (st.phase === 'advice' ? { type: 'answer', yes: false } : null),
      onStep: (st, action, out) => {
        if (out.events.some((e) => e.type === 'titleWon')) {
          current = { n: 0, terms: 0 };
          prompts.push(current);
          reigns += 1;
        }
        if (!current) return;
        if (action.type === 'spin') current.terms += 1;
        if (st.phase === 'titleChoice') current.n += 1;
      },
    });
    for (const p of prompts) {
      // 獲ったときの1回 ＋ 勇退の条件を満たしたときの1回 ＋ 防衛 every 回ごと
      const most = 2 + Math.floor(p.terms / every) + 1;
      assert.ok(p.n <= most, '同じ王座の間に聞きすぎ: ' + p.n + '回／' + p.terms + '期');
      assert.ok(p.n <= p.terms + 1, '期の数より多く聞いている: ' + p.n + '回／' + p.terms + '期');
    }
  }
  assert.ok(reigns > 10);
});

// ---------------------------------------------------------------------------
// 1期＝1タップ（V2）
// ---------------------------------------------------------------------------

test('spin は1回で 練習（リール7本）→ 試合 → 怪我の抽選 まで進み、期が1つ進む。アマの期も同じ', () => {
  let amateurTaps = 0;
  let proTaps = 0;
  for (let seed = 1; seed <= 60; seed += 1) {
    drive(Dopa, {
      seed,
      mode: seed % 2 ? 'normal' : 'veryEasy',
      onStep: (st, action, out) => {
        if (action.type !== 'spin') return;
        const reels = out.events.filter((e) => e.type === 'reelStopped');
        assert.strictEqual(reels.length, 7, 'spin 1回でリールが7本止まる');
        assert.strictEqual(new Set(reels.map((r) => r.ability)).size, 7);
        const after = out.state;
        assert.strictEqual(after.spins, st.spins + 1);
        if (!after.ending) assert.strictEqual(after.term, st.term + 1, '期が1つだけ進む');
        const hs = st.career.classKey === 'highschool';
        const fought = out.events.some((e) => e.type === 'fightResult');
        assert.ok(fought, '試合（または試合なしの知らせ）まで1回で進む');
        const result = out.events.find((e) => e.type === 'fightResult');
        if (hs) {
          amateurTaps += 1;
          assert.ok(result.result, 'アマの結果');
        } else if (result.result !== 'noFight') {
          proTaps += 1;
          assert.strictEqual(after.career.record.fights, st.career.record.fights + 1, '戦績は1戦だけ増える');
        }
        // 止まる画面は仕様の一覧のどれか。何かを押さないと進めない画面を1期の中に2つ以上積まない理由はないが、
        // 練習の画面に戻るときは、待ち行列が空であること
        if (after.phase === 'term') assert.strictEqual(after.queue.length, 0);
      },
    });
  }
  assert.ok(amateurTaps > 100 && proTaps > 100, 'アマ ' + amateurTaps + ' / プロ ' + proTaps);
});

// ---------------------------------------------------------------------------
// 階級：適性 ±1 から選べ、ずれにペナルティ、途中で変えられる
// ---------------------------------------------------------------------------

test('選べる階級は適性の ±1（企画書「体格と適性階級」の表）。ずれのペナルティは「適性からのずれ」の表どおり', () => {
  const order = ['minimum', 'fly', 'bantam', 'feather', 'light', 'welter', 'middle'];
  const fitOf = (h) => (h <= 160 ? ['minimum', 'fly'] : h <= 168 ? ['bantam', 'feather'] : h <= 175 ? ['light', 'welter'] : ['middle']);
  for (let h = 155; h <= 185; h += 1) {
    const fit = Dopa.weight.fitClasses(h);
    assert.deepStrictEqual(Array.from(fit), fitOf(h), h + 'cm の適性階級');
    const lo = Math.max(0, order.indexOf(fit[0]) - 1);
    const hi = Math.min(6, order.indexOf(fit[fit.length - 1]) + 1);
    assert.deepStrictEqual(Array.from(Dopa.weight.selectable(fit)), order.slice(lo, hi + 1), h + 'cm で選べる階級');
  }
  // ずれの効果（表の値をここに書く）
  const fit = ['bantam', 'feather'];
  const same = Dopa.weight.shift(fit, 'feather', []);
  assert.strictEqual(same.staminaToughnessRate, 1);
  assert.strictEqual(same.injuryRate, 1);
  assert.strictEqual(same.opponentBonus, 0);
  const down = Dopa.weight.shift(fit, 'fly', []); // 1つ軽い（減量）
  assert.strictEqual(down.diff, -1);
  assert.strictEqual(down.staminaToughnessRate, 0.9);
  assert.strictEqual(down.injuryRate, 1.2);
  const up = Dopa.weight.shift(fit, 'light', []); // 1つ重い（増量）
  assert.strictEqual(up.diff, 1);
  assert.strictEqual(up.powerRate, 0.9);
  assert.strictEqual(up.opponentBonus, 2);
  // 適性が2階級あるとき、その間は「ずれなし」
  assert.strictEqual(Dopa.weight.shift(fit, 'bantam', []).diff, 0);
});

test('階級は作成のときに ±1 から選べ、プロ転向のときに変えられる。変えた期は練習が0.8倍、変更は3回まで', () => {
  let changed = 0;
  for (let seed = 1; seed <= 40; seed += 1) {
    let st = Dopa.engine.create({ seed, mode: 'normal' });
    // 階級選択まで
    for (const a of [{ type: 'chooseMode', mode: 'normal' }, { type: 'createBoxer', name: '', style: 'boxer' }, { type: 'next' }]) {
      st = Dopa.engine.apply(st, a).state;
    }
    assert.strictEqual(st.phase, 'weightClass');
    const choices = Array.from(Dopa.engine.actions(st).filter((a) => a.type === 'chooseWeightClass').map((a) => a.weightClass));
    assert.deepStrictEqual(choices, Array.from(Dopa.weight.selectable(st.boxer.fitClasses)));
    assert.ok(choices.length >= 2, '適性の前後が選べる');
    const fit = st.boxer.fitClasses;
    const off = choices.find((k) => fit.indexOf(k) < 0); // 適性の外（±1）
    assert.ok(off, '適性の外の階級も選べる');
    st = Dopa.engine.apply(st, { type: 'chooseWeightClass', weightClass: off }).state;
    assert.strictEqual(st.boxer.weightClass, off);
    assert.notStrictEqual(Dopa.engine.view(st).boxer.weightClass, null);
    // プロ転向のときの変更
    const r = drive(Dopa, {
      state: st,
      mode: 'normal',
      stop: (s) => s.phase === 'classChange',
    });
    if (r.st.phase !== 'classChange') continue; // プロテスト不合格など
    let cc = r.st;
    const opts = Dopa.engine.actions(cc).filter((a) => a.type === 'chooseWeightClass').map((a) => a.weightClass);
    const target = opts.find((k) => k !== cc.boxer.weightClass);
    const out = Dopa.engine.apply(cc, { type: 'chooseWeightClass', weightClass: target });
    assert.ok(out.events.some((e) => e.type === 'classChanged' && e.to === target));
    assert.strictEqual(out.state.career.classChanges, 1);
    assert.strictEqual(out.state.boxer.weightClass, target);
    assert.notStrictEqual(out.state.boxer.classHistory[out.state.boxer.classHistory.length - 1], undefined);
    // 変えた次の期は伸びが0.8倍
    let after = out.state;
    while (after.phase !== 'term') after = Dopa.engine.apply(after, Dopa.engine.actions(after).find((a) => a.type === 'next' || a.type === 'cancel' || a.type === 'answer')).state;
    const spin = Dopa.engine.apply(after, { type: 'spin' });
    const detail = spin.events.find((e) => e.type === 'growthDetail');
    assert.strictEqual(detail.parts.classChange, 0.8, '階級を変えた期の練習は0.8倍');
    // その次の期は元に戻る
    if (spin.state.phase === 'term') {
      const spin2 = Dopa.engine.apply(spin.state, { type: 'spin' });
      assert.strictEqual(spin2.events.find((e) => e.type === 'growthDetail').parts.classChange, 1);
    }
    // 変更は1プレイ3回まで
    const full = JSON.parse(JSON.stringify(cc));
    full.career.classChanges = 3;
    const rej = Dopa.engine.apply(full, { type: 'chooseWeightClass', weightClass: target });
    assert.ok(rej.events.some((e) => e.type === 'rejected'), '4回目の階級変更が通る');
    changed += 1;
  }
  assert.ok(changed >= 10, '階級を変える場面を確かめた人数が少ない: ' + changed);
});

// ---------------------------------------------------------------------------
// ジム：根性ジムは回復力が高いほど練習が伸びる。序列があるのは金満ジムだけ（D-195 (1)）
// ---------------------------------------------------------------------------

function startInGym(gymKey, seed, mode) {
  let st = Dopa.engine.create({ seed, mode: mode || 'normal' });
  for (const a of [{ type: 'chooseMode', mode: mode || 'normal' }, { type: 'createBoxer', name: '', style: 'fighter' }, { type: 'next' }]) {
    st = Dopa.engine.apply(st, a).state;
  }
  st = Dopa.engine.apply(st, Dopa.engine.actions(st).find((a) => a.type === 'chooseWeightClass')).state;
  st = Dopa.engine.apply(st, { type: 'chooseSeniors', ids: [] }).state;
  // 候補を測る軸に合わせて差し替える（測る道具の特権。tools/sim.mjs と同じ）
  st = JSON.parse(JSON.stringify(st));
  st.gymCandidates = [{ key: gymKey, name: 'テスト' }];
  st = Dopa.engine.apply(st, { type: 'chooseGym', gym: gymKey }).state;
  return st;
}

test('根性ジムは、回復力が高いほど練習が伸びる（同じ乱数で回して、回復力が高いほうが伸びが大きい）', () => {
  const growthOf = (recovery) => {
    let st = startInGym('spirit', 5, 'normal');
    while (st.phase !== 'term') st = Dopa.engine.apply(st, Dopa.engine.actions(st).find((a) => a.type === 'next')).state;
    st = JSON.parse(JSON.stringify(st));
    st.abilities.recovery = recovery;
    for (const k of Object.keys(st.abilities)) if (k !== 'recovery') st.abilities[k] = 10; // 80以上の半減を避ける
    const out = Dopa.engine.apply(st, { type: 'spin' });
    const rate = out.events.find((e) => e.type === 'growthDetail').parts.gym;
    let sum = 0;
    for (const e of out.events) if (e.type === 'reelStopped' && e.ability !== 'recovery') sum += e.growth;
    return { rate, sum };
  };
  const levels = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
  const rows = levels.map(growthOf);
  for (let i = 1; i < rows.length; i += 1) {
    assert.ok(rows[i].rate > rows[i - 1].rate || rows[i].rate === rows[i - 1].rate, '回復力が上がっても倍率が下がった');
  }
  assert.ok(rows[7].rate > rows[1].rate, '回復力80は20より練習倍率が高い');
  // 乱数が同じなので、伸びの合計は倍率に比例して増える
  assert.ok(rows[7].sum > rows[1].sum, '回復力が高いほうが実際に伸びる');
  // 回復力が高い根性ジムは、ほかのジムのいちばん良い立場より高い（町ジムのエース・金満ジムのエース・科学ジム）
  const best = Math.max(1.1, 1.35, 1.3); // 企画書の表：町エース1.1、金満エース1.35、科学1.3
  assert.ok(rows[9].rate >= best, '回復力100の根性ジムが、ほかのジムの最高より伸びない: ' + rows[9].rate);
  // 低い回復力では、ほかのジムより伸びない（賭けになる）
  assert.ok(rows[0].rate < 1.1, '回復力が低いのに、町ジムのエース以上に伸びる');
});

test('ジム内の序列（エース・二番手・埋もれ）があるのは金満ジムだけ。金満ジムは仲間が強くて埋もれやすい（D-039・D-195 (1)）', () => {
  // D-195 (1)（M7 の T-721）で町ジムの序列をなくした。ほかのジムは全員がエースの扱い（確率1・立場は null）
  for (const g of Dopa.config.gyms) {
    const hasRank = g.key === 'rich';
    assert.strictEqual(!!g.hasRank, hasRank, g.label + ' の序列の有無が違う');
    if (!hasRank) {
      assert.strictEqual(Dopa.gym.judgeRank(Dopa.rng.create(1), g.key, 50, 'a', null, false), null);
    }
  }
  // 同じ総合なら、エースを取りにくいのは金満ジムだけ（仲間が多くて強い）。その段階の基準ちょうどの総合では、半分も二番手に届かない
  const stage = 'a';
  const total = Dopa.config.gymRank.thresholdByStage[stage];
  for (const g of Dopa.config.gyms.filter((x) => x.key !== 'rich')) {
    assert.strictEqual(Dopa.gym.aceChance(g.key, total, stage), 1, g.label + ' は全員がエースの扱い');
  }
  assert.ok(Dopa.gym.aceChance('rich', total, stage) < 0.1, '基準ちょうどの総合で、金満ジムのエースを取りやすい');
  assert.ok(Dopa.gym.secondOrBetterChance('rich', total, stage) < 0.5, '基準ちょうどの総合で、金満ジムで埋もれにくい');
  assert.ok(Dopa.gym.aceChance('rich', total + 20, stage) > 0.5, '基準を大きく越えても、金満ジムのエースが遠い');
  // 埋もれの痛さは、練習の崖ではなくマッチメイクの後回し（上位から先に試合が組まれる）
  const rich = Dopa.gym.get('rich');
  assert.ok(rich.training.buried >= rich.training.ace * 0.5, '埋もれの練習が崖になっている');
  assert.ok(
    Dopa.gym.matchmakingRate('rich', 'buried') < Dopa.gym.matchmakingRate('rich', 'ace'),
    '埋もれても試合の組まれ方が変わらない'
  );
});
// ---------------------------------------------------------------------------
// 引退勧告（D-016）
// ---------------------------------------------------------------------------

test('引退勧告は王座を保持している間は出ない。年齢の条件は、接待ほど遅い（通常26歳・接待30歳。企画書2節「ピンチ」）', () => {
  const st0 = findTitleChoice(1)[0];
  for (const mode of ['normal', 'veryEasy']) {
    const m = Dopa.util.find(Dopa.config.modes, mode);
    assert.ok(m, mode + ' のモードがない');
    for (let term = 0; term <= 40; term += 1) {
      const st = JSON.parse(JSON.stringify(st0));
      st.term = term;
      st.career.noWinTerms = 9;
      st.career.lossStreak = 9;
      assert.deepStrictEqual(Array.from(Dopa.career.adviceReasons(st, m)), [], '王座を持っているのに勧告される');
    }
  }
  const pro = reachPro(11, 'normal');
  const firstAge = (mode) => {
    const m = Dopa.util.find(Dopa.config.modes, mode);
    for (let term = 4; term <= 40; term += 1) {
      const st = JSON.parse(JSON.stringify(pro));
      st.term = term;
      st.career.title = null;
      st.career.noWinTerms = 0;
      st.career.lossStreak = 0;
      st.peakTotal = Dopa.util.total(st.abilities);
      if (Dopa.career.adviceReasons(st, m).length) return ageOf(term);
    }
    return 99;
  };
  const a = firstAge('normal');
  const c = firstAge('veryEasy');
  // 企画書2節「ピンチ」：王座のないまま勧告の年齢（ふつう26歳・接待30歳）。12節の条件の表（28歳・30歳）と14節の表（接待 32歳・34歳）の
  // 年齢は config（条件3は25歳・26歳、接待は +4）と食い違っている（M1 から。回11 の所見。T-502 で企画書を config に合わせる）
  assert.strictEqual(a, 26, '通常で年齢だけを理由に勧告が出る最初の年齢: ' + a);
  assert.strictEqual(c, 30, '接待で年齢だけを理由に勧告が出る最初の年齢: ' + c);
  // 通常でも、王座がなければ、10代・20代前半で年齢を理由に勧告されない（年齢で打ち切らない）
  assert.ok(a >= 24, '若すぎるうちから年齢で勧告される: ' + a);
});

test('勧告を断るたびに練習が0.9倍ずつ重なり、3回目でジムを離れて引退する。引退は保存される（D-016）', () => {
  let st = reachPro(21, 'veryEasy');
  st = JSON.parse(JSON.stringify(st));
  st.term = 22; // 27歳。王座なしなら、どのモードでも勧告が出る年
  st.career.classWins = 0;
  st.career.title = null;
  st.career.ranked = false;
  st.career.rankPos = 0;
  st.career.lossStreak = 5;
  st.career.noWinTerms = 9;
  st.mode = 'normal';
  st.peakTotal = 100; // 条件4（劣化）でも勧告される
  const trusts = [];
  let refusals = 0;
  let guard = 0;
  while (st.phase !== 'result' && guard < 80) {
    guard += 1;
    if (st.phase === 'advice') {
      const out = Dopa.engine.apply(st, { type: 'answer', yes: false });
      refusals += 1;
      assert.strictEqual(out.state.career.refusals, refusals);
      st = out.state;
      continue;
    }
    const acts = Dopa.engine.actions(st);
    const a = basic(st, acts, { mode: 'normal' });
    const out = Dopa.engine.apply(st, a);
    const detail = out.events.find((e) => e.type === 'growthDetail');
    // その期の時点で断っていた回数と、そのときの信頼の倍率を組で残す
    if (detail) trusts.push({ refusals, trust: detail.parts.trust });
    st = out.state;
  }
  assert.strictEqual(st.ending, 'gymLeft', '3回断ってもジムを離れない: ' + st.ending);
  assert.strictEqual(refusals, 3);
  // 断るたびに 0.9 倍ずつ重なる（期の数ではなく、断った回数で決まる）
  const rate = Dopa.config.training.distrustRate;
  for (const row of trusts) {
    const want = Math.round(Math.pow(rate, row.refusals) * 1000) / 1000;
    assert.strictEqual(Math.round(row.trust * 1000) / 1000, want, row.refusals + '回断ったあとの信頼が違う');
  }
  assert.ok(
    trusts.some((x) => x.refusals === 0) && trusts.some((x) => x.refusals >= 2),
    '断る前と、2回以上断ったあとの期がそろっていない'
  );
  assert.ok(Dopa.save.toRecord(st), 'ジムを離れた引退が保存されない');
});

// ---------------------------------------------------------------------------
// 仕様と食い違うもの（todo）。直ったら todo を外す
// ---------------------------------------------------------------------------

test('階級を変えて王座を返上したあと、ランキングに入り直せる（企画書「防衛と、王座を獲ったあとの選択」「キャリアの進み方」）', () => {
  let checked = 0;
  for (const st0 of findTitleChoice(6)) {
    let st = Dopa.engine.apply(st0, { type: 'titleAction', choice: 'changeClass' }).state;
    assert.strictEqual(st.phase, 'classChange');
    const target = Dopa.engine.actions(st).find((a) => a.type === 'chooseWeightClass' && a.weightClass !== st.boxer.weightClass);
    st = Dopa.engine.apply(st, target).state;
    assert.strictEqual(st.career.title, null, '王座は返上される');
    // 「ランキング圏外から入り直す」：圏外（ranked=false）か、10位に入っている
    assert.ok(!st.career.ranked || st.career.rankPos >= 1, 'ランカーなのに順位がない（ranked=' + st.career.ranked + ' rankPos=' + st.career.rankPos + '）');
    // しばらく回して、順位が動くか、ランカー入りし直す
    let moved = false;
    for (let i = 0; i < 12 && st.phase !== 'result'; i += 1) {
      const acts = Dopa.engine.actions(st);
      const a = st.phase === 'advice' ? { type: 'answer', yes: false } : basic(st, acts, { mode: 'veryEasy' });
      st = Dopa.engine.apply(st, a).state;
      if (st.career.ranked && st.career.rankPos >= 1) moved = true;
    }
    assert.ok(moved, '12期たってもランキングに入れない');
    checked += 1;
  }
  assert.ok(checked > 0);
});

test('王座を持ったまま階級変更をやめる（cancel）と、次の期は防衛戦のまま', () => {
  let checked = 0;
  for (const st0 of findTitleChoice(10)) {
    let st = Dopa.engine.apply(st0, { type: 'titleAction', choice: 'changeClass' }).state;
    st = Dopa.engine.apply(st, { type: 'cancel' }).state;
    assert.strictEqual(st.phase, 'term');
    assert.ok(st.career.title, '王座は持ったまま');
    const out = Dopa.engine.apply(st, { type: 'spin' });
    const started = out.events.find((e) => e.type === 'fightStarted');
    if (!started) continue;
    assert.strictEqual(started.kind, 'defense', '防衛戦になるはず: ' + started.kind);
    checked += 1;
  }
  assert.ok(checked > 0);
});

test('「防衛を続ける」を選んだあとでも、勇退の条件を満たしている間は、また勇退を選べる（D-008「王座を保持している間、期ごとに選ぶ」）', () => {
  let reached = 0;
  for (let seed = 1; seed <= 60; seed += 1) {
    const { st } = drive(Dopa, { seed, mode: 'veryEasy', stop: (s) => s.phase === 'titleChoice' && Dopa.career.canHonorablyRetire(s) });
    if (st.phase !== 'titleChoice') continue;
    let cur = Dopa.engine.apply(st, { type: 'titleAction', choice: 'defend' }).state;
    let offered = false;
    // 期の数（`spin` の数）で数える。上限は `config.career.titleChoiceEvery` 期（T-501：2→4。D-137。
    // 操作の数では数えない。勇退の条件を満たしたままなら、`titleTerms` が倍数になる期に必ず来る）
    const limit = Dopa.config.career.titleChoiceEvery;
    let spins = 0;
    let guard = 0;
    while (spins < limit && cur.phase !== 'result') {
      guard += 1;
      assert.ok(guard < 200, '操作が進まない（seed=' + seed + '）');
      if (cur.phase === 'term' && !cur.career.title) break; // 王座を失った
      if (Dopa.engine.actions(cur).some((a) => a.type === 'titleAction' && a.choice === 'retire')) offered = true;
      const acts = Dopa.engine.actions(cur);
      const act = basic(cur, acts, { mode: 'veryEasy' });
      if (act.type === 'spin') spins += 1;
      cur = Dopa.engine.apply(cur, act).state;
      if (cur.phase === 'titleChoice') offered = true;
    }
    if (cur.phase === 'result' || !cur.career.title) continue;
    reached += 1;
    assert.ok(offered, '防衛を続けたあと、' + limit + '期（titleChoiceEvery）たっても勇退を選べない（seed=' + seed + '）');
  }
  assert.ok(reached > 0);
});

test('階級を変えられるのは、プロ転向・各級の昇格・王座を返上して上に挑むとき（企画書「階級の変更」）', () => {
  let promotions = 0;
  for (let seed = 1; seed <= 60; seed += 1) {
    drive(Dopa, {
      seed,
      mode: 'veryEasy',
      onStep: (st, action, out) => {
        if (action.type === 'spin' && out.events.some((e) => e.type === 'promoted' && e.to !== 'ranked')) {
          promotions += 1;
          assert.ok(out.state.queue.some((q) => q.phase === 'classChange'), '昇格のとき階級を変える機会が来ない');
        }
      },
    });
  }
  assert.ok(promotions > 0);
});

test('結果カードに「ランキングの推移」が残る（企画書「結果カード」「保存する選手データ」）', () => {
  let ranked = 0;
  for (let seed = 1; seed <= 40; seed += 1) {
    const { st } = drive(Dopa, { seed, mode: 'veryEasy' });
    if (st.career.bestTitle === 'none') continue;
    ranked += 1;
    assert.ok(st.result.rankHistory.length > 0, 'ランカーになったのに推移が空 seed=' + seed);
  }
  assert.ok(ranked > 0);
});

test('view.abilities の delta は前の期からの差（docs/api.md 7節）', () => {
  let st = reachPro(3, 'normal');
  const before = Dopa.engine.view(st).abilities.map((a) => a.value);
  st = Dopa.engine.apply(st, { type: 'spin' }).state;
  const after = Dopa.engine.view(st);
  const diffs = after.abilities.map((a, i) => a.value - before[i]);
  assert.ok(diffs.some((d) => d !== 0), '前提：能力が動いた');
  assert.deepStrictEqual(after.abilities.map((a) => a.delta), diffs);
});

// ---------------------------------------------------------------------------
// D-003・D-015・D-182 (1)・D-184 (1)：勇退は、王座を一度でも獲った かつ（28歳以上 または 通算の防衛3回以上）。
// 自分で引退を決めた形（勇退・自分でやめた・引退勧告を受けた）では、この条件と「勇退」が必ず一致する。
// いま王座を持っているかは関係ない（T-522。M5 の回47d の qa が足した。宿題の表の「qa（回47d）」の行）
// ---------------------------------------------------------------------------

test('引退の形が勇退・自分でやめた・引退勧告を受けたのどれかなら、勇退であることと「最高位が王座 かつ（28歳以上 または 防衛3回以上）」が一致する。王座を失った元王者も同じ。3回目に断ったときはジムを離れたのまま（D-003・D-015・D-016）', () => {
  const titled = (s) => ['domestic', 'pacific', 'world'].indexOf(s.career.bestTitle) >= 0;
  const meets = (s) => titled(s) && (ageOf(s.term) >= 28 || s.career.defenses >= 3);
  const seen = {};
  for (const mode of ['normal', 'veryEasy']) {
    for (let seed = 1; seed <= 300; seed += 1) {
      // 操作の選び方はエンジンの乱数と別の数で決める（同じシードなら毎回同じ通しになる）
      let n = seed * 7919 + (mode === 'normal' ? 0 : 1);
      const roll = (k) => {
        n = (n * 48271) % 2147483647;
        return n % k;
      };
      const yesOf = seed % 3; // 0：いつも受ける、1：いつも断る、2：半分
      drive(Dopa, {
        seed,
        mode,
        decide: (s, acts) => {
          if (s.phase === 'term' && acts.some((a) => a.type === 'quit') && roll(12) === 0) return { type: 'quit' };
          if (s.phase === 'advice') return { type: 'answer', yes: yesOf === 0 || (yesOf === 2 && roll(2) === 0) };
          if (s.phase === 'titleChoice' && roll(6) === 0 && acts.some((a) => a.choice === 'retire')) return { type: 'titleAction', choice: 'retire' };
          return null;
        },
        onStep: (before, action, out) => {
          const ending = out.state.ending;
          if (before.ending || !ending) return;
          const where = ` （${mode} seed=${seed} ${action.type} → ${ending}）`;
          const who = !before.career ? 'none' : before.career.title ? 'champion' : titled(before) ? 'exChampion' : 'never';
          if (ending === 'gymLeft') {
            if (who === 'exChampion' && meets(before)) seen.gymLeftMet = (seen.gymLeftMet || 0) + 1;
            return;
          }
          if (['honorable', 'quit', 'advised'].indexOf(ending) < 0) return;
          assert.strictEqual(ending === 'honorable', meets(before), '勇退の条件と引退の形が合わない' + where);
          const key = `${action.type}/${who}/${meets(before) ? 'met' : 'unmet'}`;
          seen[key] = (seen[key] || 0) + 1;
          if (ending === 'honorable') {
            const rec = savedRecordOf(Dopa, out.state);
            assert.ok(rec && rec.ending === 'honorable', '勇退が勇退として保存されない' + where);
            assert.ok(out.state.result.titles.some((t) => t.label === '勇退'), '称号「勇退」が出ない' + where);
          }
        },
      });
    }
  }
  // 確かめたい場面が、通しの中に実際に出ている（出ていなければ、上の一致は何も見ていない）
  for (const key of ['quit/exChampion/met', 'quit/exChampion/unmet', 'quit/champion/met', 'quit/champion/unmet', 'quit/never/unmet', 'answer/exChampion/met', 'answer/exChampion/unmet', 'answer/never/unmet', 'titleAction/champion/met', 'gymLeftMet']) {
    assert.ok(seen[key] > 0, '場面が出ていない: ' + key + ' ' + JSON.stringify(seen));
  }
});
