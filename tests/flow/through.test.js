'use strict';
// 通しプレイの自動テスト1万回（T-303。docs/dev-plan.md 5節、docs/backlog.md M3 の完了条件1〜6）。
//
// エンジンをランダムな操作（戻る、自分でやめる、王座を獲ったあとの4つの選択、引退勧告を受ける・断る、移籍する・しない、
// プロテストの再受験・あきらめる、階級を変える・変えない、先輩を連れていく）で、2モード合わせて1万回、
// 作成から引退まで遊ばせる。確かめること：例外がない、能力が 0〜上限、勝＋敗＋分＝試合数、retired がちょうど1回、
// 保存されるのはドクターストップ以外だけ、保存の記録が往復で同じに戻る（経歴の3つと termLabel も）、summary が記録の数と合う。
// 中身は through-core.js、複数のワーカーに分ける所は through-worker.js（1万回を数十秒に収めるため。回数は減らさない）。
//
// 落ちたとき：失敗の文に シード・モード・先輩の有無・操作の並び（アクションの配列）が入る。
// 1つのシードだけ調べ直すには（操作の並びを標準出力に出す）：
//   DOPA_THROUGH_SEED=123 node --test tests/flow/through.test.js
//   DOPA_THROUGH_SEED=123,456 のようにカンマで並べてもよい

const test = require('node:test');
const assert = require('node:assert');
const os = require('node:os');
const path = require('node:path');
const { Worker } = require('node:worker_threads');
const { loadEngine } = require('../helpers/engine.js');
const core = require('./through-core.js');

const Dopa = loadEngine();
const config = Dopa.config;
const MODE_KEYS = config.modes.map((m) => m.key);
const ENDING_KEYS = config.career.endings.map((e) => e.key);

const RUNS = 10000; // 2モード合わせて。減らさない（T-303 の完了条件1）
const CHUNK = 250;

// ---------------------------------------------------------------------------
// 1万回をワーカーに分けて回す。ワーカーが使えない環境では、同じ中身をこのプロセスで回す
// ---------------------------------------------------------------------------
function chunksOf(total) {
  const out = [];
  for (let from = 1; from <= total; from += CHUNK) out.push({ from, to: Math.min(total, from + CHUNK - 1) });
  return out;
}

function runInProcess(chunks) {
  const pool = core.buildPool(Dopa);
  const results = [];
  for (const c of chunks) results.push(core.runRange(Dopa, pool, c.from, c.to));
  return { results, failures: [], workers: 0 };
}

function runInWorkers(chunks) {
  const count = Math.max(1, Math.min(4, typeof os.availableParallelism === 'function' ? os.availableParallelism() : os.cpus().length, chunks.length));
  if (count < 2) return Promise.resolve(runInProcess(chunks));
  return new Promise((resolve, reject) => {
    const queue = chunks.slice();
    const results = [];
    const failures = [];
    const workers = [];
    let alive = 0;
    let settled = false;

    const finish = () => {
      if (settled) return;
      settled = true;
      for (const w of workers) w.terminate();
      resolve({ results, failures, workers: count });
    };
    const next = (w) => {
      const c = failures.length ? null : queue.shift();
      if (!c) {
        alive -= 1;
        if (alive === 0) finish();
        return;
      }
      w.postMessage({ type: 'run', from: c.from, to: c.to });
    };

    for (let i = 0; i < count; i += 1) {
      let w;
      try {
        w = new Worker(path.join(__dirname, 'through-worker.js'));
      } catch (err) {
        if (!workers.length) return resolve(runInProcess(chunks));
        break;
      }
      workers.push(w);
      alive += 1;
      w.on('message', (msg) => {
        if (msg.type === 'ready') return next(w);
        if (msg.type === 'done') results.push(msg.result);
        if (msg.type === 'failed') failures.push(msg.message);
        return next(w);
      });
      w.on('error', (err) => {
        if (settled) return;
        settled = true;
        for (const x of workers) x.terminate();
        reject(err);
      });
    }
  });
}

function sum(rows, pick) {
  const out = {};
  for (const r of rows) for (const key of Object.keys(pick(r))) out[key] = (out[key] || 0) + pick(r)[key];
  return out;
}

function median(list) {
  const a = list.slice().sort((x, y) => x - y);
  return a.length ? (a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2) : 0;
}

// ---------------------------------------------------------------------------
// 1. 1万回
// ---------------------------------------------------------------------------
test('ランダムな操作で1万回（2モード合わせて）、作成から引退まで例外なしで終わり、保存の往復も崩れない', async (t) => {
  const only = process.env.DOPA_THROUGH_SEED;
  if (only) {
    // 調べ直し：指定のシードだけを、このプロセスで回して操作の並びを出す
    const pool = core.buildPool(Dopa);
    for (const text of only.split(',')) {
      const seed = Number(text);
      assert.ok(Number.isFinite(seed), 'DOPA_THROUGH_SEED が数でない: ' + text);
      const { run, record } = core.runOne(Dopa, seed, pool);
      console.log(
        'seed=' + seed + ' mode=' + run.mode + ' 先輩=' + (run.withSeniors ? 'あり' : 'なし') + ' 引退=' + run.st.ending + ' 保存=' + (record ? 'する' : 'しない') +
          '\n操作の並び（' + run.actions.length + '手）：' + JSON.stringify(run.actions)
      );
    }
    return;
  }

  const started = Date.now();
  const { results, failures, workers } = await runInWorkers(chunksOf(RUNS));
  const seconds = (Date.now() - started) / 1000;

  // 落ちたものがあれば、失敗の文（シード・モード・操作の並び）をそのまま出す
  const distinct = Array.from(new Set(failures));
  assert.strictEqual(failures.length, 0, '通しプレイが落ちた（' + failures.length + '件）：\n\n' + distinct.slice(0, 3).join('\n\n'));
  assert.strictEqual(results.reduce((n, r) => n + r.n, 0), RUNS, '1万回に足りない');

  const modes = sum(results, (r) => r.modes);
  const endings = sum(results, (r) => r.endings);
  const tally = sum(results, (r) => r.tally);
  const spins = results.reduce((n, r) => n + r.spins, 0);
  const ops = results.reduce((n, r) => n + r.ops, 0);
  const withSeniors = results.reduce((n, r) => n + r.withSeniors, 0);
  const saved = results.reduce((n, r) => n + r.saved, 0);

  // 2つのモードが同じくらい回っている（シードを2で割った余りでモードを決めている）
  for (const key of MODE_KEYS) assert.ok(modes[key] >= Math.floor(RUNS / MODE_KEYS.length), key + ' の回数が足りない: ' + modes[key]);
  assert.strictEqual(MODE_KEYS.reduce((n, k) => n + modes[k], 0), RUNS);
  // 引退の形が全部出ている（1つの形に固まっていない。出ない形は、出る道が壊れている）
  for (const key of ENDING_KEYS) assert.ok(endings[key] > 0, '引退の形 ' + key + ' が1万回で1度も出ない: ' + JSON.stringify(endings));
  assert.strictEqual(
    ENDING_KEYS.reduce((n, k) => n + (endings[k] || 0), 0),
    RUNS,
    '引退の形の数の合計が回数と合わない'
  );
  assert.strictEqual(saved, RUNS - endings.doctorStop, '保存された数が、ドクターストップ以外の数と合わない');
  // スピンが1人あたり何回も起きている（1期＝1タップで進んでいる）
  assert.ok(spins / RUNS > 5, '1人あたりのスピンが少なすぎる: ' + spins / RUNS);

  // 操作の範囲：ランダムな操作が、決めた範囲をひととおり通っている（通っていない操作は、確かめていないのと同じ）
  const need = [
    'back', 'quit', 'spin',
    'titleAction:defend', 'titleAction:moveUp', 'titleAction:changeClass', 'titleAction:retire',
    'advice:yes', 'advice:no', 'transfer:yes', 'transfer:no', 'proTest:yes', 'proTest:no',
    'classChange:choose', 'cancel', 'weightClass:choose', 'gym:choose', 'create:withName', 'create:autoName',
    'seniors:0', 'seniors:1', 'seniors:2', 'seniors:3',
  ];
  for (const key of need) assert.ok(tally[key] > 0, '操作 ' + key + ' が1万回で1度も通っていない: ' + JSON.stringify(tally));
  assert.ok(withSeniors > RUNS * 0.15 && withSeniors < RUNS * 0.35, '先輩を連れていった遊びの数が方針と合わない: ' + withSeniors);

  // 保存の記録の大きさ（T-303 の完了条件6。serialize([1人]) の文字数）
  const sizes = results.reduce((all, r) => all.concat(r.sizes), []);
  const bytes = results.reduce((all, r) => all.concat(r.bytes), []);
  assert.strictEqual(sizes.length, saved);
  const top = results.reduce((all, r) => all.concat(r.top), []).sort((a, b) => b.chars - a.chars).slice(0, config.storage.maxBoxers);
  assert.strictEqual(top.length, config.storage.maxBoxers);
  const worstTotal = Dopa.save.serialize(top.map((x) => x.record)).length;
  const medianTotal = median(sizes) * config.storage.maxBoxers;
  t.diagnostic(
    '1万回 ' + seconds.toFixed(1) + '秒（ワーカー ' + workers + '）、1人あたり平均 ' + (ops / RUNS).toFixed(1) + '手。引退の形 ' + JSON.stringify(endings)
  );
  t.diagnostic(
    '保存の記録1人あたりの serialize の文字数：中央値 ' + median(sizes) + '、最大 ' + Math.max.apply(null, sizes) + '（UTF-8 のバイト数：中央値 ' + median(bytes) + '、最大 ' + Math.max.apply(null, bytes) + '）。' +
      config.storage.maxBoxers + ' 人分：中央値の人なら約 ' + medianTotal + ' 文字、いちばん大きい人を ' + config.storage.maxBoxers + ' 人なら ' + worstTotal + ' 文字'
  );
});

// ---------------------------------------------------------------------------
// 2. 落ちたときに、シードと操作の並びから再現できる
// ---------------------------------------------------------------------------
// 先輩の記録の組（序盤の確かめで使う）。最初に使うときに作る（作る途中で落ちたら、その失敗の文がそのテストに出る）
let poolCache = null;
const poolOf = () => poolCache || (poolCache = core.buildPool(Dopa));

// 同じシードなら、操作の並びも、最後の state も同じ。操作の並びだけを流し直しても同じ state になる
test('再現：同じシードなら同じ操作の並びと同じ結果。操作の並びだけを流し直しても、同じ結果になる', () => {
  for (const seed of [1, 2, 3, 8, 100, 777, 4242, 9999]) {
    const a = core.playRun(Dopa, seed, poolOf());
    const b = core.playRun(Dopa, seed, poolOf());
    assert.deepStrictEqual(structuredClone(a.actions), structuredClone(b.actions), 'seed=' + seed + ' 操作の並びが毎回違う');
    assert.strictEqual(JSON.stringify(a.st), JSON.stringify(b.st), 'seed=' + seed + ' 結果が毎回違う');
    const c = core.replay(Dopa, { seed, mode: a.mode, withSeniors: a.withSeniors, actions: JSON.parse(JSON.stringify(a.actions)) }, poolOf());
    assert.strictEqual(JSON.stringify(c.st), JSON.stringify(a.st), 'seed=' + seed + ' 操作の並びを流し直したら結果が違う');
  }
  // 先輩ありの遊びと、なしの遊びが両方ある
  const flags = [1, 2, 3, 8, 100, 777, 4242, 9999].map((s) => core.playRun(Dopa, s, poolOf()).withSeniors);
  assert.ok(flags.includes(true) && flags.includes(false), '先輩あり・なしの両方を試せていない');
});

// 落ちたときの文に、シード・モード・先輩の有無・操作の並びが入り、その並びで同じ引退まで再現できる
test('再現：落ちたときの文にシード・モード・先輩の有無・操作の並びが入り、並びを流すと同じ所まで行ける', () => {
  // わざと落とす：toRecord が null を返すエンジン（保存されるはずの引退が保存されない）
  const broken = Object.assign({}, Dopa, { save: Object.assign({}, Dopa.save, { toRecord: () => null }) });
  for (const seed of [8, 21]) {
    let message = '';
    assert.throws(
      () => core.runOne(broken, seed, poolOf()),
      (err) => {
        message = err.message;
        return true;
      }
    );
    const good = core.playRun(Dopa, seed, poolOf());
    assert.ok(message.includes('seed=' + seed), '失敗の文にシードがない');
    assert.ok(message.includes('mode=' + good.mode), '失敗の文にモードがない');
    assert.ok(message.includes('先輩=' + (good.withSeniors ? 'あり' : 'なし')), '失敗の文に先輩の有無がない');
    const line = message.split('\n').find((l) => l.startsWith('操作の並び'));
    assert.ok(line, '失敗の文に操作の並びがない');
    const actions = JSON.parse(line.slice(line.indexOf('：') + 1));
    assert.deepStrictEqual(structuredClone(actions), structuredClone(good.actions), '失敗の文の操作の並びが、実際に流した並びと違う');
    assert.ok(message.includes('DOPA_THROUGH_SEED=' + seed), '失敗の文に調べ直しの方法がない');
    const again = core.replay(Dopa, { seed, mode: good.mode, withSeniors: good.withSeniors, actions }, poolOf());
    assert.strictEqual(again.st.ending, good.st.ending);
  }
});

// ---------------------------------------------------------------------------
// 3. 検査が効いている（わざと壊したエンジンで、落ちることを見る）
// ---------------------------------------------------------------------------
// 本物の src/engine は触らない。エンジンの口を包んだ写し（Object.assign で足す）に、壊れた振る舞いを入れて
// runOne にかける。作業フォルダの外に写した src で同じことをやった確認は docs/qa/log.md の検証の回に書く
function sabotage(overrides) {
  return Object.assign({}, Dopa, overrides);
}
function withSave(fn) {
  return sabotage({ save: Object.assign({}, Dopa.save, { toRecord: (st) => fn(Dopa.save.toRecord(st), st) }) });
}
const SEEDS_SAVED = [8, 21, 5]; // 保存される引退になるシード（下で確かめる）

function mustFail(engine, pattern, seeds) {
  for (const seed of seeds || SEEDS_SAVED) {
    assert.throws(() => core.runOne(engine, seed, poolOf()), pattern, 'seed=' + seed + ' で落ちなかった');
  }
}

test('検査：保存が選ぶシードは、保存される引退になる（以降のわざと壊す確かめの前提）', () => {
  for (const seed of SEEDS_SAVED) {
    const { record } = core.runOne(Dopa, seed, poolOf());
    assert.ok(record, 'seed=' + seed + ' が保存されない形になっている。SEEDS_SAVED を選び直す');
  }
});

// 保存の記録を作ったあとに手を入れる包み（fn は記録を直接書き換える）
function editRecord(fn) {
  return withSave((rec) => {
    if (rec) fn(rec);
    return rec;
  });
}

function tamperState(edit) {
  return sabotage({
    engine: Object.assign({}, Dopa.engine, {
      apply: (st, action) => {
        const out = Dopa.engine.apply(st, action);
        if (action.type === 'spin') edit(out.state);
        return out;
      },
    }),
  });
}

test('検査：戦績の数が1つずれると落ちる（勝＋敗＋分＝試合数）', () => {
  // 試合数だけ1つ増やす／勝ちだけ1つ増やす
  mustFail(tamperState((s) => { if (s.career.record.fights > 0) s.career.record.fights += 1; }), /試合数に合わない/);
  mustFail(tamperState((s) => { if (s.career.record.fights > 0) s.career.record.w += 1; }), /試合数に合わない/);
  // 保存の記録の側の戦績が1つずれても落ちる
  mustFail(editRecord((rec) => { rec.record.w += 1; }), /戦績が state と違う/);
  mustFail(editRecord((rec) => { rec.record.fights += 1; }), /戦績が state と違う/);
});

test('検査：保存の記録の項目を1つ落とすと落ちる（経歴の3つ、termLabel、ほかの項目の全部）', () => {
  // 企画書18節の項目を1つずつ落とす（どれも落ちる）
  for (const key of core.RECORD_KEYS) {
    mustFail(editRecord((rec) => { delete rec[key]; }), /./);
  }
  for (const key of ['rankHistory', 'fights', 'injuries']) mustFail(editRecord((rec) => { delete rec[key]; }), new RegExp('記録に ' + key + ' がない'));
  mustFail(editRecord((rec) => { delete rec.fights[0].termLabel; }), /termLabel/);
  mustFail(editRecord((rec) => { rec.fights[0].termLabel += 'x'; }), /termLabel/);
  mustFail(editRecord((rec) => { rec.rankHistory.pop(); }), /rankHistory/);
  mustFail(editRecord((rec) => { delete rec.fights[rec.fights.length - 1].opponentStyle; }), /opponentStyle|fights/);
  mustFail(editRecord((rec) => { rec.id = ''; }), /isValid/);
  // 全試合の行を1つ落とす
  mustFail(editRecord((rec) => { rec.fights.pop(); }), /fights/);
});

test('検査：往復で変わる記録（NaN・undefined が入る）と、state と同じオブジェクトを持つ記録は落ちる', () => {
  mustFail(editRecord((rec) => { rec.fights[0].extra = undefined; }), /往復|変わった|結果カードと違う/);
  mustFail(editRecord((rec) => { rec.total = NaN; }), /往復|変わった/);
  // 記録の中身を state の配列・オブジェクトそのものにする（E27：記録は写しにする。内容は同じなので、同じ物かどうかだけが違う）
  for (const key of ['abilities', 'perks', 'classHistory', 'record']) {
    const aliasing = sabotage({
      save: Object.assign({}, Dopa.save, {
        toRecord: (st) => {
          const rec = Dopa.save.toRecord(st);
          if (rec) rec[key] = key === 'abilities' ? st.abilities : key === 'perks' ? st.perks : key === 'classHistory' ? st.boxer.classHistory : st.career.record;
          return rec;
        },
      }),
    });
    mustFail(aliasing, /state と同じオブジェクト/);
  }
});

test('検査：ドクターストップを保存すると落ちる（D-005）。保存されるはずの引退が保存されなくても落ちる', () => {
  // ドクターストップになるシードを探す
  let stopSeed = null;
  for (let seed = 1; seed <= 400 && stopSeed === null; seed += 1) {
    if (core.playRun(Dopa, seed, poolOf()).st.ending === 'doctorStop') stopSeed = seed;
  }
  assert.ok(stopSeed !== null, '400回の中にドクターストップがない');
  const fake = withSave((rec, st) => rec || Dopa.save.toRecord(Object.assign({}, st, { ending: 'quit' })));
  assert.throws(() => core.runOne(fake, stopSeed, poolOf()), /ドクターストップが保存された/);
  // 結果カードの saved が真になっていても落ちる
  const saveFlag = sabotage({
    engine: Object.assign({}, Dopa.engine, {
      apply: (st, action) => {
        const out = Dopa.engine.apply(st, action);
        if (out.state.result && out.state.ending === 'doctorStop') out.state.result.saved = true;
        return out;
      },
    }),
  });
  assert.throws(() => core.runOne(saveFlag, stopSeed, poolOf()), /saved/);
  // 保存されるはずの引退で toRecord が null
  mustFail(withSave(() => null), /保存されない/);
});

test('検査：retired が2回出る・出ない、能力が範囲外になる、保存の束の summary がずれる、と落ちる', () => {
  // retired が出ない
  const noRetired = sabotage({
    engine: Object.assign({}, Dopa.engine, {
      apply: (st, action) => {
        const out = Dopa.engine.apply(st, action);
        out.events = out.events.filter((e) => e.type !== 'retired');
        return out;
      },
    }),
  });
  assert.throws(() => core.runOne(noRetired, 8, poolOf()), /retired が0回/);
  // retired が2回出る
  const twice = sabotage({
    engine: Object.assign({}, Dopa.engine, {
      apply: (st, action) => {
        const out = Dopa.engine.apply(st, action);
        for (const e of out.events.slice()) if (e.type === 'retired') out.events.push(e);
        return out;
      },
    }),
  });
  assert.throws(() => core.runOne(twice, 8, poolOf()), /retired が2回/);
  // 能力が上限を越える
  const overCap = sabotage({
    engine: Object.assign({}, Dopa.engine, {
      apply: (st, action) => {
        const out = Dopa.engine.apply(st, action);
        if (action.type === 'spin') out.state.abilities.speed = 999;
        return out;
      },
    }),
  });
  assert.throws(() => core.runOne(overCap, 8, poolOf()), /範囲外/);
  // 能力が天井を1だけ越える（M6：上限は100でなく、能力ごとの素質の天井。100に届かない天井の能力を、天井+1にする）
  const overCeiling = sabotage({
    engine: Object.assign({}, Dopa.engine, {
      apply: (st, action) => {
        const out = Dopa.engine.apply(st, action);
        if (action.type === 'spin' && out.state.boxer && out.state.boxer.ceilings && out.state.boxer.ceilings.speed < 99) {
          out.state.abilities.speed = out.state.boxer.ceilings.speed + 1;
        }
        return out;
      },
    }),
  });
  assert.throws(() => core.runOne(overCeiling, 8, poolOf()), /範囲外/);
  // 先輩のボーナスが相性をかけた和と違う（15% で頭を打つ・合計がずれる）：先輩を連れていく遊びで確かめる
  const cappedSeniors = sabotage({
    engine: Object.assign({}, Dopa.engine, {
      apply: (st, action) => {
        const out = Dopa.engine.apply(st, action);
        if (out.state.seniorBonus) out.state.seniorBonus = Math.min(out.state.seniorBonus * 0.5, 0.15);
        return out;
      },
    }),
  });
  assert.throws(() => core.runOne(cappedSeniors, 20002, poolOf(), { withSeniors: true }), /相性をかけた和/);
  // 能力が負になる
  const negative = sabotage({
    engine: Object.assign({}, Dopa.engine, {
      apply: (st, action) => {
        const out = Dopa.engine.apply(st, action);
        if (action.type === 'spin') out.state.abilities.power = -1;
        return out;
      },
    }),
  });
  assert.throws(() => core.runOne(negative, 8, poolOf()), /範囲外/);
  // apply が渡した state を書き換える
  const mutating = sabotage({
    engine: Object.assign({}, Dopa.engine, {
      apply: (st, action) => {
        if (action.type === 'spin') st.spins += 1;
        return Dopa.engine.apply(st, action);
      },
    }),
  });
  assert.throws(() => core.runOne(mutating, 8, poolOf()), /書き換えた/);
  // summary が記録の数と合わない
  const records = [];
  for (const seed of [8, 21, 5]) records.push(core.runOne(Dopa, seed, poolOf()).record);
  core.checkBatch(Dopa, records);
  const badSummary = sabotage({ save: Object.assign({}, Dopa.save, { summary: (rows) => Object.assign(Dopa.save.summary(rows), { count: rows.length + 1 }) }) });
  assert.throws(() => core.checkBatch(badSummary, records), /summary の人数/);
  const badSum = sabotage({
    save: Object.assign({}, Dopa.save, {
      summary: (rows) => {
        const s = Dopa.save.summary(rows);
        s.record.fights += 1;
        return s;
      },
    }),
  });
  assert.throws(() => core.checkBatch(badSum, records), /通算の戦績/);
  // 束の中の1件が壊れている（読み込みで broken になる）
  const badRows = records.map((r) => JSON.parse(JSON.stringify(r)));
  delete badRows[1].abilities;
  assert.throws(() => core.checkBatch(Dopa, badRows), /壊れた記録/);
});

// ---------------------------------------------------------------------------
// 4. 保存した選手を先輩に連れていく
// ---------------------------------------------------------------------------
test('保存した選手（serialize → parse で読み直したもの）を先輩に連れていく遊びが、最後まで遊べて、先輩の記録を書き換えない', () => {
  const ids = poolOf().map((s) => s.id);
  let used = 0;
  let bonusSeen = 0;
  const before = JSON.stringify(poolOf());
  for (let seed = 20001; seed <= 20120; seed += 1) {
    // 先輩を必ず連れていく（0〜3人を回す）。方針の「先輩なし」は使わない
    const { run, record } = core.runOne(Dopa, seed, poolOf(), { withSeniors: true });
    assert.strictEqual(run.withSeniors, true);
    for (const id of run.lastSeniors || []) assert.ok(ids.includes(id), '知らない先輩を連れていった');
    if (run.lastSeniors && run.lastSeniors.length) {
      used += 1;
      if (run.st.seniorBonus > 0) bonusSeen += 1;
      if (record) assert.strictEqual(JSON.stringify(record.seniors), JSON.stringify(run.lastSeniors));
      assert.strictEqual(run.st.result.seniorsUsed.length, run.lastSeniors.length, '結果カードの先輩の数が違う');
    }
  }
  assert.ok(used > 20, '先輩を連れていった遊びが少ない: ' + used);
  assert.strictEqual(bonusSeen, used, '先輩のボーナスが付いていない遊びがある');
  assert.strictEqual(JSON.stringify(poolOf()), before, '先輩の記録が書き換えられた');
});
