#!/usr/bin/env node
// ドパ拳 バランス検証（T-116）。
//
//   node tools/sim.mjs                     既定の人数で回し、不変条件 I1〜I25 の合否を出す（docs/game-design.md 16節。I7・I24・I25 は D-195 (2)・D-197 (2)）
//   node tools/sim.mjs --n 4000            基準の集合の人数
//   node tools/sim.mjs --quick             少ない人数で素早く見る（形の確認用）
//   node tools/sim.mjs --rows              集合ごとの生の数字も出す
//   node tools/sim.mjs --only I12,I13      見たい不変条件だけ出す（測るのは全部）
//   node tools/sim.mjs --seed 1000001      始めのシードを変える（別のシードの組で確かめる。既定は1。M6 の T-607）
//   node tools/sim.mjs --jobs 1            並べずに回す（worker を使わない）。既定は4並列（CPU の数がそれより少なければその数）。
//                                          出力は、秒の数のほか、並べても並べなくても文字まで同じ（D-198 (2)）
//   node tools/sim.mjs --transfer          移籍の話を「受ける／断る」の測りだけを回す（D-200 (3)。M7 の T-730。4並列で約5分）。ふだんの測りと I1〜I25 は回さない。
//                                          --n は始めのジムごとの人数（既定4000。モード2つ×ジム5つ）。--seed・--jobs も使える
//
// 終了コード: 0 全部合格 / 1 1つでも不合格 / 2 道具の失敗（並べたうちの1つでも落ちたら、合否を出さずに2で終わる）
//
// エンジンは src/engine/order.json の順に vm で読み込む（tests/helpers/engine.js と同じ作り）。
// ブラウザの `?sim` と同じ src/engine/sim.js を使う（docs/dev-plan.md 8節）。

import { readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import vm from 'node:vm';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
// 既定の人数。これより少ないと、めったに起きないこと（世界王座・天才型×金満ジムのエース・
// 入門時の総合が高い帯）の人数が足りず、I4・I5・I8・I11 が測れない（T-117 で分かった）
const RECOMMENDED_N = 4000;
// I10 の主（接待のオールA以上の世界王座。目安35%以上）は、ほかの項目と別の人数で測る（D-159 (3)）。
// 基準の人数の4000人では対象（オールA以上）が約430人しかなく、母平均約38%でも約1割の確率で35%を割る。
// 接待・返上して上への集合（sets.veryEasyUp）に、同じ測り方の集合を足して、基準の人数の I10_MAIN_SCALE 倍にする
// （4000人なら2万人。対象は約2150人）。対象が I10_MAIN_MIN 人に届かなければ、I10 は「測れていない」にする
const I10_MAIN_SCALE = 5;
const I10_MAIN_MIN = 2000;
// 「同じ選手を5ジムに入れる集合」（I7・I24・I25 と参考の行）の1ジムの人数は、モードごとに基準の人数の何倍か（D-198 (1)）。
// 通常だけ3倍（4000人なら12000人）にする。理由は I10 の主（D-159 (3)）と同じで、4000人では測りの揺れで落ちるため：
// 通常の I25（王座率の最高−最低。上限10pt）は、4000人の3回の測りで 10.68・8.77・8.7pt とばらついた（別のシードの12000人では 8.3pt）。
// しきい値は変えない。これでも割れたら、人数はもう増やさず、値を見直す（D-198 (1)）
const SAME_SCALE = { normal: 3, veryEasy: 1 };
// 基準の人数がこれより少ないときは、形の確認（並べても並べなくても同じか。tests/engine/sim-jobs.test.js）だけに使えるよう、
// ほかの集合の人数の下限（100・150人）と、技の効き・較正の試合の数も小さくする。合否の数は当てにならない
const TINY_N = 100;
const ENGINE_DIR = join(ROOT, 'src', 'engine');

function loadEngine() {
  const sandbox = { console };
  sandbox.globalThis = sandbox;
  const context = vm.createContext(sandbox);
  const order = JSON.parse(readFileSync(join(ENGINE_DIR, 'order.json'), 'utf8'));
  for (const name of order) {
    const file = join(ENGINE_DIR, name);
    vm.runInContext(readFileSync(file, 'utf8'), context, { filename: relative(ROOT, file) });
  }
  if (!sandbox.Dopa) throw new Error('エンジンを読み込んでも globalThis.Dopa がありません');
  return sandbox.Dopa;
}

const skillEffect = createRequire(import.meta.url)('../tests/helpers/skill-effect.js');
const calib = createRequire(import.meta.url)('../tests/helpers/bout-calib.js');

// ---------------------------------------------------------------------------
// 1かたまりの仕事（M7 の T-721。D-198 (2)）。並べない形（--jobs 1）も worker も、同じこの関数で回す。
// 1人分・1組分はシードだけで決まり、ほかの人の結果に左右されないので、どう分けて並べても行は同じになる
//   { kind: 'play', options, seed0, tweak }  Dopa.sim の自動プレイ。at 番目から n 人（シードは seed0 + at から）
//   { kind: 'same', options, seed0 }         同じ選手を5ジムに入れる集合（使う項目だけを返す）
//   { kind: 'effect', list, options }        必殺技の効き。list の at 番目から n 組
//   { kind: 'transfer', options, seed0 }     移籍の話を受ける／断る（--transfer だけ）
//   { kind: 'calib', list }                  試合の較正。list（measure の引数の配列）の at 番目から n 本
// ---------------------------------------------------------------------------
// 値を替えて回す集合（参考の行）。回したら必ず元に戻す
const TWEAKS = {
  // 必殺技を覚える率を0に（M6 の T-605）
  noSkill(config) {
    const rates = config.skillLearn.lineRates;
    const keep = Object.assign({}, rates);
    for (const k of Object.keys(rates)) rates[k] = 0;
    return () => Object.assign(rates, keep);
  },
  // 再起戦なし（M6 の T-604b）
  noComeback(config) {
    const keep = config.career.comebackWins;
    config.career.comebackWins = 0;
    return () => {
      config.career.comebackWins = keep;
    };
  },
};

function runJob(Dopa, job) {
  if (job.kind === 'play') {
    const restore = job.tweak ? TWEAKS[job.tweak](Dopa.config) : null;
    try {
      return Dopa.sim.many(Object.assign({}, job.options, { n: job.n, seed0: job.seed0 + job.at }));
    } finally {
      if (restore) restore();
    }
  }
  if (job.kind === 'same') return playSame(Dopa, job.options, job.seed0 + job.at, job.n);
  if (job.kind === 'transfer') return playTransfer(Dopa, job.options, job.seed0 + job.at, job.n);
  if (job.kind === 'effect') return skillEffect.effectMany(Dopa, job.list.slice(job.at, job.at + job.n), job.options);
  if (job.kind === 'calib') return job.list.slice(job.at, job.at + job.n).map((o) => calib.measure(Dopa, o));
  throw new Error('知らない仕事: ' + job.kind);
}

// 引退時の特殊能力の数（マイナスの能力を除く）とドパゾーンで回した期の数は、Dopa.sim の行にはない（本番の1枚を大きくしない）ので、
// 回しているあいだだけ engine.apply を包んで数える（結果は変わらない）
function playSame(Dopa, options, seed0, n) {
  const { apply } = Dopa.engine;
  let state = null;
  let zoneTerms = 0;
  Dopa.engine.apply = function (st, action) {
    const out = apply(st, action);
    state = out.state;
    if (action.type === 'spin' && state.zone.active) zoneTerms += 1;
    return out;
  };
  try {
    const rows = [];
    for (let i = 0; i < n; i += 1) {
      zoneTerms = 0;
      const r = Dopa.sim.playOne(Object.assign({}, options, { seed: seed0 + i }));
      rows.push({
        seed: r.seed,
        initialTotal: r.initialTotal,
        title: r.title,
        pacificTitle: r.pacificTitle,
        worldTitle: r.worldTitle,
        total: r.total,
        ending: r.ending,
        perkCount: state.perks.filter((k) => !Dopa.perk.isMinus(k)).length,
        zoneTerms,
      });
    }
    return rows;
  } finally {
    Dopa.engine.apply = apply;
  }
}

// 移籍の話を受けるか断るかの測り（--transfer。D-200。M7 の T-730）。Dopa.sim の自動プレイは移籍を断るので、回しているあいだだけ
// engine.apply を包んで、話の局面の答えを差し替える（accept(k) が真なら、k 番目の話を受ける）。1人（1シード）につき：
//   real：本物の抽選（offerRate）で、断り続ける・全部受ける・話の数
//   points：話が必ず来る設定で、話ごとに、同じ局面から「この話だけ受けて、あとは断る」と「断り続ける」。
//           自動プレイはシードと答えだけで決まるので、はじめから回し直しても、話の局面までは同じ state を通る
function playTransfer(Dopa, options, seed0, n) {
  const { apply } = Dopa.engine;
  const cfg = Dopa.config.gymTransfer;
  const rate = cfg.offerRate;
  let accept = null;
  let offers = [];
  let state = null;
  Dopa.engine.apply = function (st, action) {
    let given = action;
    if (st.phase === 'transfer') {
      given = { type: 'answer', yes: accept(offers.length) };
      offers.push({ at: st.queue[0].data.at, from: st.gym.key, to: st.queue[0].data.gym });
    }
    const out = apply(st, given);
    state = out.state;
    return out;
  };
  const play = (seed, choose) => {
    accept = choose;
    offers = [];
    const r = Dopa.sim.playOne(Object.assign({}, options, { seed }));
    return { offers, title: +r.title, world: +r.worldTitle, stop: +(r.ending === 'doctorStop'), total: r.total, perks: state.perks.filter((k) => !Dopa.perk.isMinus(k)).length };
  };
  try {
    const rows = [];
    for (let i = 0; i < n; i += 1) {
      const seed = seed0 + i;
      cfg.offerRate = rate;
      const refuse = play(seed, () => false);
      const real = { refuse, accept: play(seed, () => true) };
      cfg.offerRate = 1;
      const base = play(seed, () => false);
      const points = base.offers.map((o, k) => Object.assign({ refuse: base, accept: play(seed, (at) => at === k) }, o));
      rows.push({ real, points });
    }
    return rows;
  } finally {
    Dopa.engine.apply = apply;
    cfg.offerRate = rate;
  }
}

// worker の側：仕事を1つ受け取っては回して返す。ここから下（引数・測り・合否）には進まない。
// 落ちたら何も返さずに死に、親が受け取って止まる
if (!isMainThread) {
  const engine = loadEngine();
  parentPort.on('message', (job) => parentPort.postMessage(runJob(engine, job)));
  await new Promise(() => {});
}

// ---------------------------------------------------------------------------
// 引数
// ---------------------------------------------------------------------------
const MAX_JOBS = 4; // 既定で並べる数の上限（D-198 (2)）
function parseArgs(argv) {
  const out = { n: RECOMMENDED_N, rows: false, only: null, quick: false, seed: 1, jobs: Math.min(MAX_JOBS, availableParallelism()), transfer: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--quick') out.quick = true;
    else if (a === '--rows') out.rows = true;
    else if (a === '--transfer') out.transfer = true;
    else if (a === '--n') out.n = Number(argv[(i += 1)]);
    else if (a.startsWith('--n=')) out.n = Number(a.slice(4));
    else if (a === '--only') out.only = String(argv[(i += 1)]).split(',').map((s) => s.trim().toUpperCase());
    else if (a.startsWith('--only=')) out.only = a.slice(7).split(',').map((s) => s.trim().toUpperCase());
    else if (a === '--seed') out.seed = Number(argv[(i += 1)]);
    else if (a.startsWith('--seed=')) out.seed = Number(a.slice(7));
    else if (a === '--jobs') out.jobs = Number(argv[(i += 1)]);
    else if (a.startsWith('--jobs=')) out.jobs = Number(a.slice(7));
    else if (a === '--help' || a === '-h') out.help = true;
    else {
      process.stderr.write('知らない引数: ' + a + '\n');
      process.exit(2);
    }
  }
  if (out.quick) out.n = 300;
  if (!Number.isInteger(out.seed) || out.seed < 1) {
    process.stderr.write('--seed は1以上の整数にしてください\n');
    process.exit(2);
  }
  if (!Number.isInteger(out.jobs) || out.jobs < 1) {
    process.stderr.write('--jobs は1以上の整数にしてください\n');
    process.exit(2);
  }
  if (!Number.isInteger(out.n) || out.n < 10) {
    process.stderr.write('--n は10以上の整数にしてください\n');
    process.exit(2);
  }
  return out;
}

const args = parseArgs(process.argv.slice(2));
if (args.help) {
  process.stdout.write(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').filter((l) => l.startsWith('//')).join('\n') + '\n');
  process.exit(0);
}

const Dopa = loadEngine();
const sim = Dopa.sim;
const util = Dopa.util;
const config = Dopa.config;

const pct = (v) => (v * 100).toFixed(1) + '%';
const num = (v) => (Math.round(v * 100) / 100).toString();

// ---------------------------------------------------------------------------
// 測る
// ---------------------------------------------------------------------------
const N = args.n;
const atLeast = (min, n) => Math.max(N < TINY_N ? 1 : min, Math.round(n));
const N_CLASS = atLeast(100, N * 0.25);
const N_GYM = atLeast(150, N * 0.5);

// 仕事は、まず全部を並べて控え（order）、下の runAll でまとめて回す。order が返す配列は、回し終わると行が前から順に入る
const PLAY_UNIT = 200; // 1かたまりの人数（約1秒）
const EFFECT_UNIT = 4; // 1かたまりの技の組の数（組ごとに、技なしの試合を1回余分に回す）
const orders = [];
function order(spec, size, unit) {
  const out = { rows: new Array(size), first: Infinity, last: 0 };
  for (let at = 0; at < size; at += unit) orders.push({ job: Object.assign({}, spec, { at, n: Math.min(unit, size - at) }), out });
  return out;
}
const many = (options, n, seed0, tweak) => order({ kind: 'play', options, seed0, tweak: tweak || null }, n, PLAY_UNIT).rows;

let seedCursor = args.seed;
function run(options, n) {
  const rows = many(options, n, seedCursor);
  seedCursor += n * 2;
  return rows;
}

function settle({ job, out }, rows, startedAt) {
  if (!Array.isArray(rows) || rows.length !== job.n) throw new Error('仕事の結果の数が合わない（' + job.kind + '）');
  for (let i = 0; i < rows.length; i += 1) out.rows[job.at + i] = rows[i];
  out.first = Math.min(out.first, startedAt);
  out.last = Math.max(out.last, Date.now());
}

// 控えた仕事を全部回す。jobs が1なら、このまま順に回す（worker を使わない）。
// worker が1つでも落ちたら（投げた・途中で終わった・結果が読めない）、ほかも止めて投げる
async function runAll(jobs) {
  if (jobs === 1) {
    for (const o of orders) {
      const startedAt = Date.now();
      settle(o, runJob(Dopa, o.job), startedAt);
    }
    return;
  }
  let next = 0;
  let done = 0;
  const workers = [];
  try {
    await new Promise((resolveAll, reject) => {
      for (let i = 0; i < Math.min(jobs, orders.length); i += 1) {
        const worker = new Worker(new URL(import.meta.url), { argv: [] });
        workers.push(worker);
        let current = null;
        let startedAt = 0;
        const give = () => {
          current = next < orders.length ? orders[next] : null;
          next += 1;
          startedAt = Date.now();
          if (current) worker.postMessage(current.job);
        };
        worker.on('message', (rows) => {
          try {
            settle(current, rows, startedAt);
            done += 1;
            if (done === orders.length) resolveAll();
            else give();
          } catch (err) {
            reject(err);
          }
        });
        worker.on('messageerror', reject);
        worker.on('error', reject);
        worker.on('exit', (code) => reject(new Error('worker が途中で終わった（コード ' + code + '）')));
        give();
      }
    });
  } finally {
    await Promise.all(workers.map((w) => w.terminate()));
  }
}

// ---------------------------------------------------------------------------
// --transfer：移籍の話を受ける／断る（docs/backlog.md「T-730 移籍の中身」の完了条件4・5。D-200）。ここで終わる
// ---------------------------------------------------------------------------
const TRANSFER = {
  minCell: 500, // 組（節目・いまのジム・誘い）の話の数がこれ以上なら、最悪の組を見る
  worst: -7, // pt。王座率の差（接待は世界王座率も）がこれより悪い組がない
  gain: 2, // pt。得な話（＋2pt 以上）と損な話（−2pt 以下）の境
  gainShare: [0.6, 0.85], // 通常の得な話の割合
  lossShare: 0.15, // 通常の損な話の割合の上限
  realWorst: -1, // pt。本物の抽選で全部受けたとき、断り続けたときより下がってよい幅
  realSpread: { normal: 12, veryEasy: 18 }, // pt。全部受けたときの5ジムの王座率の開き
  offers: 0.3, // 1人あたりの話の数の下限
};
if (args.transfer) process.exit(await measureTransfer());

async function measureTransfer() {
  const startedAt = Date.now();
  const modes = config.modes.map((m) => m.key);
  const rowsOf = {};
  for (const mode of modes) {
    rowsOf[mode] = {};
    // 同じ選手（同じシード）を5つのジムで始める。ふつうの遊び方（mixed）・先輩なし・勧告は受ける
    for (const g of config.gyms) rowsOf[mode][g.key] = order({ kind: 'transfer', options: { mode, seniorBonus: 0, policy: 'mixed', gym: g.key }, seed0: args.seed }, N, PLAY_UNIT / 4).rows;
  }
  try {
    await runAll(args.jobs);
  } catch (err) {
    process.stderr.write('測っている途中で落ちたので、合否を出さずに止めます\n' + ((err && err.stack) || err) + '\n');
    return 2;
  }
  const pt = (v) => (v >= 0 ? '+' : '') + v.toFixed(1);
  const gymName = (key) => Dopa.gym.get(key).label.replace('ジム', '');
  const mean = (list, f) => list.reduce((a, x) => a + f(x), 0) / (list.length || 1);
  // 差（受ける − 断る）の平均と標準誤差
  const diff = (list, key) => {
    const m = mean(list, (p) => p.accept[key] - p.refuse[key]);
    return { m, se: Math.sqrt(mean(list, (p) => (p.accept[key] - p.refuse[key] - m) ** 2) / (list.length || 1)) };
  };
  const checks = [];
  const add = (label, ok, actual, target) => checks.push([label, ok ? '合格' : '不合格', actual, target]);
  process.stdout.write('ドパ拳 移籍の話を受ける／断る（始めのジムごと ' + N + '人 × モード' + modes.length + 'つ × ' + config.gyms.length + 'ジム、始めのシード ' + args.seed + '。' + ((Date.now() - startedAt) / 1000).toFixed(1) + '秒）\n');
  let offersAll = 0;
  let people = 0;
  for (const mode of modes) {
    const name = Dopa.save.modeLabel(mode);
    const cells = new Map();
    for (const rows of Object.values(rowsOf[mode])) {
      for (const row of rows) {
        for (const p of row.points) {
          const key = [p.at, p.from, p.to].join();
          if (!cells.has(key)) cells.set(key, []);
          cells.get(key).push(p);
        }
      }
    }
    const list = [...cells.values()].map((points) => {
      const { at, from, to } = points[0];
      const d = {};
      for (const k of ['title', 'world', 'stop', 'total', 'perks']) d[k] = diff(points, k);
      return { at, from, to, n: points.length, points, d, label: gymName(from) + '→' + gymName(to) + '（' + (at === 'classA' ? 'A級' : 'プロ転向') + '）' };
    });
    const orderOf = (c) => ['proDebut', 'classA'].indexOf(c.at) * 100 + config.gyms.findIndex((g) => g.key === c.from) * 10 + config.gyms.findIndex((g) => g.key === c.to);
    list.sort((a, b) => orderOf(a) - orderOf(b));
    process.stdout.write('\n## ' + name + '：同じ局面から「受ける − 断る」（話は必ず来る設定。±は標準誤差）\n\n');
    process.stdout.write(
      table(
        list.map((c) => [
          c.label,
          c.n,
          pct(mean(c.points, (p) => p.refuse.title)) + '／' + pct(mean(c.points, (p) => p.refuse.world)),
          pt(c.d.title.m * 100) + ' ±' + (c.d.title.se * 100).toFixed(1),
          pt(c.d.world.m * 100) + ' ±' + (c.d.world.se * 100).toFixed(1),
          pt(c.d.stop.m * 100),
          pt(c.d.total.m),
          (c.d.perks.m >= 0 ? '+' : '') + c.d.perks.m.toFixed(2),
        ]),
        ['組', '話の数', '断る 王座／世界', '王座pt', '世界pt', 'ストップpt', '総合', '特殊能力']
      ) + '\n'
    );
    const all = list.reduce((a, c) => a + c.n, 0) || 1;
    // 組の差で、話の数を数える。通常は王座、接待は王座か世界のどちらかが得なら得、得がなくてどちらかが損なら損
    const keys = mode === 'veryEasy' ? ['title', 'world'] : ['title'];
    const isGain = (c) => keys.some((k) => c.d[k].m * 100 >= TRANSFER.gain);
    const share = (f) => list.reduce((a, c) => a + (f(c) ? c.n : 0), 0) / all;
    const gain = share(isGain);
    const loss = share((c) => !isGain(c) && keys.some((k) => c.d[k].m * 100 <= -TRANSFER.gain));
    process.stdout.write('\n話 ' + all + '件のうち、得 ' + pct(gain) + '・間 ' + pct(1 - gain - loss) + '・損 ' + pct(loss) + '（' + (keys.length > 1 ? '王座か世界の' : '王座の') + '差が ±' + TRANSFER.gain + 'pt 以上の組の話の割合）\n');
    const big = list.filter((c) => c.n >= TRANSFER.minCell);
    for (const k of keys) {
      const worst = big.slice().sort((a, b) => a.d[k].m - b.d[k].m)[0];
      const label = name + '：' + TRANSFER.minCell + '件以上の組のうち、' + (k === 'title' ? '王座率' : '世界王座率') + 'の差がいちばん悪い組';
      if (worst) add(label, worst.d[k].m * 100 >= TRANSFER.worst, worst.label + ' ' + pt(worst.d[k].m * 100) + ' ±' + (worst.d[k].se * 100).toFixed(1) + 'pt（' + big.length + '組）', TRANSFER.worst + 'pt より悪い組が0');
      else add(label, false, TRANSFER.minCell + '件以上の組がない（人数が足りない）', '測れていない');
    }
    if (mode === 'normal') {
      add(name + '：王座率 +' + TRANSFER.gain + 'pt 以上の話', gain >= TRANSFER.gainShare[0] && gain <= TRANSFER.gainShare[1], pct(gain), TRANSFER.gainShare.map(pct).join('〜'));
      add(name + '：王座率 −' + TRANSFER.gain + 'pt 以下の話', loss <= TRANSFER.lossShare, pct(loss), pct(TRANSFER.lossShare) + '以下');
    }

    // 本物の抽選
    const real = config.gyms.map((g) => {
      const rows = rowsOf[mode][g.key].map((r) => r.real);
      const v = (who, k) => mean(rows, (r) => r[who][k]);
      offersAll += rows.reduce((a, r) => a + r.refuse.offers.length, 0);
      people += rows.length;
      return { g, offers: mean(rows, (r) => r.refuse.offers.length), refuse: v('refuse', 'title'), accept: v('accept', 'title'), refuseWorld: v('refuse', 'world'), acceptWorld: v('accept', 'world') };
    });
    process.stdout.write('\n## ' + name + '：本物の抽選（' + pct(config.gymTransfer.offerRate) + '）で、断り続けるときと全部受けるとき\n\n');
    process.stdout.write(
      table(
        real.map((r) => [r.g.label, r.offers.toFixed(2), pct(r.refuse) + '／' + pct(r.refuseWorld), pct(r.accept) + '／' + pct(r.acceptWorld), pt((r.accept - r.refuse) * 100)]),
        ['始めのジム', '話の数／人', '断る 王座／世界', '受ける 王座／世界', '王座の差pt']
      ) + '\n'
    );
    const worstReal = real.slice().sort((a, b) => a.accept - a.refuse - (b.accept - b.refuse))[0];
    add(name + '：本物の抽選で全部受けたとき、断り続けるより下がる幅', (worstReal.accept - worstReal.refuse) * 100 >= TRANSFER.realWorst - 1e-9, worstReal.g.label + ' ' + pt((worstReal.accept - worstReal.refuse) * 100) + 'pt', TRANSFER.realWorst + 'pt まで');
    const spread = (Math.max(...real.map((r) => r.accept)) - Math.min(...real.map((r) => r.accept))) * 100;
    add(name + '：全部受けたときの5ジムの王座率の開き', spread <= TRANSFER.realSpread[mode], spread.toFixed(1) + 'pt', TRANSFER.realSpread[mode] + 'pt 以内');
  }
  add('話の数（1人あたり。両モード）', offersAll / people >= TRANSFER.offers, (offersAll / people).toFixed(2) + '回', TRANSFER.offers + '回以上');
  process.stdout.write('\n## 合否（docs/backlog.md「T-730 移籍の中身」の完了条件4・5）\n\n' + table(checks, ['見るもの', '結果', '実測', '目安']) + '\n');
  const bad = checks.filter((c) => c[1] !== '合格').length;
  process.stdout.write('\n結果: ' + (checks.length - bad) + '/' + checks.length + ' 合格' + (N < RECOMMENDED_N ? '（人数が既定の ' + RECOMMENDED_N + '人より少ないので当てになりません）' : '') + '\n');
  return bad ? 1 : 0;
}

const t0 = Date.now();
const sets = {};
// M6 の T-603：モードは通常（normal）と接待（veryEasy）の2つ（D-144 (8)）。I1・I2・I9・I17・I19 は先輩なし・勧告は受ける
// M6 の T-606：I21（警告）はこの2つの集合で、局面 term の期の view を見て数える（watch。view は乱数と state を変えないので結果は同じ）
sets.normal = run({ mode: 'normal', seniorBonus: 0, watch: true }, N);
sets.veryEasy = run({ mode: 'veryEasy', seniorBonus: 0, watch: true }, N);
sets.normal9 = run({ mode: 'normal', seniorBonus: 0.09 }, N);
sets.veryEasy9 = run({ mode: 'veryEasy', seniorBonus: 0.09 }, N);
// I10 の測り方（D-144 (4)）：先輩なし・返上して上へ・勧告は受ける・必殺技あり（M6 の T-605 から、選手は技を覚えて使う）
// 参考の行「再起戦を切ったときの I10」が同じシードで回せるように、始めのシードを控える（M6 の T-604b）
const upSeed0 = {};
upSeed0.normal = seedCursor;
sets.normalUp = run({ mode: 'normal', seniorBonus: 0, policy: 'moveUp' }, N);
upSeed0.veryEasy = seedCursor;
sets.veryEasyUp = run({ mode: 'veryEasy', seniorBonus: 0, policy: 'moveUp' }, N);
sets.moveUp = run({ mode: 'normal', seniorBonus: 0.09, policy: 'moveUp' }, N);
// 'mixed'：若いうちは上の王座に挑み、年がいったら勇退する「ふつうの遊び方」。
// (a) の方針では返上して上に挑まないので、環太平洋・世界の王座が出ず I4・I10・I11 が測れない
sets.mixed = run({ mode: 'normal', seniorBonus: 0, policy: 'mixed' }, N);
// I11 用。世界王座は10万人で5〜200人（I10）なので、ふつうの集合では世界まで行った選手が
// 数人しか出ず、3ルートの平均を比べられない。先輩+15%で必ず上に挑む集合を別に回す
sets.moveUp15 = run({ mode: 'normal', seniorBonus: 0.15, policy: 'moveUp' }, N);

// I4 は階級を固定して測る（企画書「試算の前提」）。
// 「国内王座だけの獲得率」は、上に挑まない方針 (a) の王座獲得率で測る（全員が国内で止まる）。
// 「世界王座の獲得率」は、必ず上に挑む方針 (b) の世界王座率で測る。
// 同じ1つの集合で両方を見ると、国内で獲ってから上に挑んだ人が国内の数から消えて、向きが逆に出る
const byClass = {};
const byClassUp = {};
for (const wc of config.weightClasses) {
  byClass[wc.key] = run({ mode: 'normal', seniorBonus: 0, policy: 'defend', weightClass: wc.key }, N_CLASS);
  byClassUp[wc.key] = run({ mode: 'normal', seniorBonus: 0.09, policy: 'moveUp', weightClass: wc.key }, N_CLASS);
}

const byGym = {};
for (const g of config.gyms) byGym[g.key] = run({ mode: 'normal', seniorBonus: 0, gym: g.key }, N_GYM);

// I18 は同じ素質（同じシード）でスタイルだけ変えて測る（先輩なし。両モード）
const N_STYLE = atLeast(150, N * 0.25);
const MODE_KEYS = config.modes.map((m) => m.key);
const byStyle = {};
for (const mode of MODE_KEYS) {
  byStyle[mode] = {};
  const seed0 = seedCursor;
  for (const s of config.styles) byStyle[mode][s.key] = many({ mode, seniorBonus: 0, style: s.key }, N_STYLE, seed0);
  seedCursor += N_STYLE * 2;
}
// 参考の行：接待で強い先輩3人（Sランク・同じスタイル・階級が1つ以内で +22.5%）
const N_REF = atLeast(150, N * 0.25);
const strongSeniors = run({ mode: 'veryEasy', seniorBonus: 0.225 }, N_REF);
// I10 の主を測る集合（D-159 (3)）：sets.veryEasyUp と同じ測り方（接待・先輩なし・返上して上へ・勧告は受ける・必殺技あり）で、
// 足りない分を足す。ほかの集合のシードを動かさないように、いちばん最後に回す
const veryEasyUpMore = run({ mode: 'veryEasy', seniorBonus: 0, policy: 'moveUp' }, N * (I10_MAIN_SCALE - 1));

// I7・I24・I25（M7 の T-721。D-195 (2)）：同じ選手（同じシード）を5つのジムに入れて比べる。「ふつうの遊び方」（mixed）・先輩なし・
// 勧告は受ける・移籍は断る。1ジムの人数は、接待が基準の人数、通常がその3倍（SAME_SCALE。D-198 (1)）。ほかの集合のシードを
// 動かさないように、いちばん最後に回す。はじめの基準の人数のシードは3倍にする前と同じで、集合の先頭に置き、足す分はそのうしろのシードで回す
const sameOrders = {};
for (const mode of MODE_KEYS) sameOrders[mode] = Object.fromEntries(config.gyms.map((g) => [g.key, []]));
function runSame(mode, n) {
  for (const g of config.gyms) {
    sameOrders[mode][g.key].push(order({ kind: 'same', options: { mode, seniorBonus: 0, policy: 'mixed', gym: g.key }, seed0: seedCursor }, n, PLAY_UNIT));
  }
  seedCursor += n * 2;
}
for (const mode of MODE_KEYS) runSame(mode, N);
for (const mode of MODE_KEYS) if (SAME_SCALE[mode] > 1) runSame(mode, N * (SAME_SCALE[mode] - 1));

// 参考の行：I10 と同じ集合を、同じシードで、必殺技なし（覚える率0）・再起戦なし（comebackWins 0）で回し直す（M6 の T-605・T-604b）
const upOff = {};
for (const tweak of Object.keys(TWEAKS)) {
  upOff[tweak] = {};
  for (const m of MODE_KEYS) upOff[tweak][m] = many({ mode: m, seniorBonus: 0, policy: 'moveUp' }, N, upSeed0[m], tweak);
}

// I22 の技の効き（試合力80どうし・差0）と、参考の行の試合の較正。選手の集合のシードとは関係がない
const EFFECT_N = N < TINY_N ? 30 : args.quick ? 1500 : 8000;
const effects = (list) => order({ kind: 'effect', list, options: { diff: 0, n: EFFECT_N, seed: 605 + args.seed - 1 } }, list.length, EFFECT_UNIT).rows;
const skillSingles = effects(config.skills.map((d) => [d.key]));
const skillTriples = effects(skillEffect.triples(Dopa));
const CALIB_N = N < TINY_N ? 30 : args.quick ? 400 : 2000;
const CALIB_ROUNDS = [4, 6, 10, 12];
const calibRuns = [{ n: CALIB_N, seed: 604 + args.seed - 1 }].concat(CALIB_ROUNDS.map((rounds) => ({ n: CALIB_N, rounds: [rounds], seed: 6040 + rounds + args.seed - 1 })));
const calibRows = order({ kind: 'calib', list: calibRuns }, calibRuns.length, 1).rows;

try {
  await runAll(args.jobs);
} catch (err) {
  process.stderr.write('測っている途中で落ちたので、合否を出さずに止めます\n' + ((err && err.stack) || err) + '\n');
  process.exit(2);
}

const veryEasyUpMain = sets.veryEasyUp.concat(veryEasyUpMore);
const sameGym = {};
for (const mode of MODE_KEYS) {
  sameGym[mode] = {};
  for (const g of config.gyms) sameGym[mode][g.key] = sameOrders[mode][g.key].flatMap((o) => o.rows);
}
// 同じ選手の集合にかかった秒（始めの1かたまりから終わりの1かたまりまで）
const sameList = MODE_KEYS.flatMap((mode) => Object.values(sameOrders[mode]).flat());
const sameElapsed = ((Math.max(...sameList.map((o) => o.last)) - Math.min(...sameList.map((o) => o.first))) / 1000).toFixed(1);

const stats = {};
for (const key of Object.keys(sets)) stats[key] = sim.stats(sets[key]);
const classStats = {};
const classUpStats = {};
for (const key of Object.keys(byClass)) classStats[key] = sim.stats(byClass[key]);
for (const key of Object.keys(byClassUp)) classUpStats[key] = sim.stats(byClassUp[key]);
const gymStats = {};
for (const key of Object.keys(byGym)) gymStats[key] = sim.stats(byGym[key]);
const elapsed = ((Date.now() - t0) / 1000).toFixed(1);

// ---------------------------------------------------------------------------
// 不変条件（docs/game-design.md「不変条件」。I1〜I25）
// ---------------------------------------------------------------------------
const checks = [];
function check(id, label, ok, actual, target) {
  checks.push({ id, label, ok: !!ok, actual, target, measured: true });
}
function unmeasured(id, label, actual, target, note) {
  checks.push({ id, label, ok: null, actual, target, measured: false, note });
}

// I1
check('I1', '通常・先輩なしの王座獲得率', stats.normal.titleRate >= 0.25 && stats.normal.titleRate <= 0.35, pct(stats.normal.titleRate), '25〜35%');

// I2（M6：接待の王座獲得率 80〜95%）
check('I2', '接待の王座獲得率', stats.veryEasy.titleRate >= 0.8 && stats.veryEasy.titleRate <= 0.95, pct(stats.veryEasy.titleRate), '80〜95%');

// I3（M6：通常の上位1%〔先輩+9%〕の最終総合が、接待の上位1%より2以上高い）
const g1 = stats.normal9.topTotal1 - stats.veryEasy9.topTotal1;
check(
  'I3',
  '最終総合の上位1%（先輩+9%）が 通常＞接待',
  g1 >= 2,
  '通常 ' + num(stats.normal9.topTotal1) + ' / 接待 ' + num(stats.veryEasy9.topTotal1) + '（差 ' + num(g1) + '）',
  '2以上の差'
);

// I4
const classKeys = config.weightClasses.map((w) => w.key);
const titleRates = classKeys.map((k) => classStats[k].titleRate);
const spread = (Math.max.apply(null, titleRates) - Math.min.apply(null, titleRates)) * 100;
const light = classKeys.slice(0, 3);
const heavy = classKeys.slice(-3);
const avg = (keys, field) => util.average(keys.map((k) => classStats[k][field]));
const avgUp = (keys, field) => util.average(keys.map((k) => classUpStats[k][field]));
const domesticHeavy = avg(heavy, 'titleRate') > avg(light, 'titleRate');
const worldLight = avgUp(light, 'worldRate') > avgUp(heavy, 'worldRate');
const i4Label = '王座獲得率の階級差と、国内＝重い／世界＝軽い';
const i4Actual =
  '差 ' + num(spread) + 'pt / 国内（重 ' + pct(avg(heavy, 'titleRate')) + ' > 軽 ' + pct(avg(light, 'titleRate')) + '）= ' + domesticHeavy + ' / 世界（軽 ' + pct(avgUp(light, 'worldRate')) + ' > 重 ' + pct(avgUp(heavy, 'worldRate')) + '）= ' + worldLight;
if (N >= RECOMMENDED_N) {
  check('I4', i4Label, spread <= 15 && domesticHeavy && worldLight, i4Actual, '差15pt以内 かつ 両方 true');
} else {
  // 階級ごとの人数が少ないと、国内（重 > 軽）の差が誤差に埋もれる
  unmeasured('I4', i4Label, i4Actual, '差15pt以内 かつ 両方 true', '階級ごとの人数が足りない（--n を増やす）');
}

// I5：金満ジムは、入門時の総合が基準+8以上の帯で獲得率が最高、基準−3以下の帯で最低。
// ここでの「基準」は、序列の基準（高校 26）ではなく**入門時の総合の平均**にする。
// 入門時（高1春）の総合は17前後で、序列の基準＋8（34）に届く選手がいないため、
// 序列の基準で帯を切ると high が常に0人になり、不変条件が測れない（T-117 で分かった）
const base = util.average(byGym.rich.map((r) => r.initialTotal));
function bandOf(row) {
  if (row.initialTotal >= base + 8) return 'high';
  if (row.initialTotal <= base - 3) return 'low';
  return 'mid';
}
function bandRates(rows) {
  const out = {};
  for (const band of ['high', 'mid', 'low']) {
    const sel = rows.filter((r) => bandOf(r) === band);
    out[band] = { n: sel.length, rate: sel.length ? sel.filter((r) => r.title).length / sel.length : null };
  }
  return out;
}
const richBands = bandRates(byGym.rich);
const enoughBands = ['high', 'mid', 'low'].every((b) => richBands[b].n >= 20);
if (enoughBands) {
  const highest = richBands.high.rate >= richBands.mid.rate && richBands.high.rate >= richBands.low.rate;
  const lowest = richBands.low.rate <= richBands.mid.rate && richBands.low.rate <= richBands.high.rate;
  check(
    'I5',
    '金満ジムは入門時の総合が高い帯で最高、低い帯で最低',
    highest && lowest,
    ['high', 'mid', 'low'].map((b) => b + ' ' + pct(richBands[b].rate) + '(n=' + richBands[b].n + ')').join(' / '),
    'high が最高、low が最低'
  );
} else {
  unmeasured('I5', '金満ジムは入門時の総合が高い帯で最高、低い帯で最低', ['high', 'mid', 'low'].map((b) => b + ' n=' + richBands[b].n).join(' / '), 'high が最高、low が最低', '帯ごとの人数が足りない（--n を増やす）');
}

// I6：根性ジムは、回復力が60以上の選手で獲得率が5ジム中最高
const gymKeys = config.gyms.map((g) => g.key);
const recRates = {};
let recEnough = true;
for (const key of gymKeys) {
  const sel = byGym[key].filter((r) => r.recovery >= 60);
  recRates[key] = { n: sel.length, rate: sel.length ? sel.filter((r) => r.title).length / sel.length : null };
  if (sel.length < 20) recEnough = false;
}
if (recEnough) {
  const spiritTop = gymKeys.every((k) => recRates.spirit.rate >= recRates[k].rate);
  check(
    'I6',
    '根性ジムは回復力60以上の選手で獲得率が最高',
    spiritTop,
    gymKeys.map((k) => k + ' ' + pct(recRates[k].rate)).join(' / '),
    '根性ジムが5ジム中最高'
  );
} else {
  unmeasured('I6', '根性ジムは回復力60以上の選手で獲得率が最高', gymKeys.map((k) => k + ' n=' + recRates[k].n).join(' / '), '根性ジムが5ジム中最高', '回復力60以上の人数が足りない（--n を増やす）');
}

// I7（M7 の T-721 で替えた。D-195 (2)。前は「科学ジムと町ジムに、どこかの帯で3ポイント以上の差」）：同じ選手を5つのジムに入れたとき、
// 町の世界王座率が4位以下、王座率が5ジムの中央値 −3ポイント以上（両モード）
const same = {};
for (const mode of MODE_KEYS) {
  same[mode] = {};
  for (const key of gymKeys) {
    const rows = sameGym[mode][key];
    const rate = (sel, f) => (sel.length ? sel.filter(f).length / sel.length : 0);
    // 始めの総合（入門のとき。どのジムでも同じ）が上位2割の選手。境と同じ値の選手も入れる
    const starts = rows.map((r) => r.initialTotal).sort((a, b) => a - b);
    const top = rows.filter((r) => r.initialTotal >= starts[Math.floor(starts.length * 0.8)]);
    const low = rows.filter((r) => r.initialTotal <= starts[Math.floor(starts.length * 0.3)]);
    same[mode][key] = {
      n: rows.length,
      title: rate(rows, (r) => r.title),
      pacificUp: rate(rows, (r) => r.pacificTitle || r.worldTitle),
      world: rate(rows, (r) => r.worldTitle),
      total: util.average(rows.map((r) => r.total)),
      perks: util.average(rows.map((r) => r.perkCount)),
      zone: util.average(rows.map((r) => r.zoneTerms)),
      ds: rate(rows, (r) => r.ending === 'doctorStop'),
      topN: top.length,
      topWorld: rate(top, (r) => r.worldTitle),
      lowTitle: rate(low, (r) => r.title),
    };
  }
}
const sameOf = (mode, field) => gymKeys.map((k) => same[mode][k][field]);
const sameText = (mode, field, fmt) => gymKeys.map((k) => k + ' ' + fmt(same[mode][k][field])).join(' / ');
const townRank = (mode) => 1 + sameOf(mode, 'world').filter((v) => v > same[mode].town.world).length;
const townGap = (mode) => (same[mode].town.title - sim.median(sameOf(mode, 'title'))) * 100;
check(
  'I7',
  '町ジムは頂点が遠いが、王座は取れる（同じ選手を5ジムに入れて）',
  MODE_KEYS.every((m) => townRank(m) >= 4 && townGap(m) >= -3),
  MODE_KEYS.map((m) => Dopa.save.modeLabel(m) + ' 世界 ' + pct(same[m].town.world) + '（' + townRank(m) + '位）・王座 ' + pct(same[m].town.title) + '（中央値との差 ' + num(townGap(m)) + 'pt）').join('、'),
  '両モードとも、町の世界王座率が4位以下 かつ 王座率が中央値 −3pt以上'
);

// 前の I7（科学ジムと町ジムの帯ごとの差）は参考の行に残す
const scienceBands = bandRates(byGym.science);
const townBands = bandRates(byGym.town);
let maxGap = Math.abs(gymStats.science.titleRate - gymStats.town.titleRate) * 100;
let gapWhere = '全体';
for (const band of ['high', 'mid', 'low']) {
  if (scienceBands[band].rate === null || townBands[band].rate === null) continue;
  if (scienceBands[band].n < 20 || townBands[band].n < 20) continue;
  const gap = Math.abs(scienceBands[band].rate - townBands[band].rate) * 100;
  if (gap > maxGap) {
    maxGap = gap;
    gapWhere = band;
  }
}

// I8：上位0.1%で「天才型 × 金満ジムのエース」の割合が、全体の10倍以上
const pool = sets.normal9.concat(sets.normal, sets.moveUp, sets.mixed, sets.moveUp15);
const share = sim.topShare(pool, 0.001, (r) => r.genius && r.richAce);
if (share.all > 0 && share.count >= 10) {
  check('I8', '上位0.1%の「天才型 × 金満ジムのエース」の濃さ', share.top >= share.all * 10, '上位 ' + pct(share.top) + ' / 全体 ' + pct(share.all) + '（' + num(share.all ? share.top / share.all : 0) + '倍、上位n=' + share.count + '）', '10倍以上');
} else {
  unmeasured('I8', '上位0.1%の「天才型 × 金満ジムのエース」の濃さ', '上位 ' + pct(share.top) + ' / 全体 ' + pct(share.all) + '（上位n=' + share.count + '）', '10倍以上', '該当者が少なすぎる（--n を増やす）');
}

// I9
check(
  'I9',
  'ドクターストップの引退（通常3〜8%、接待0%）',
  stats.normal.doctorStopRate >= 0.03 && stats.normal.doctorStopRate <= 0.08 && stats.veryEasy.doctorStopRate === 0,
  '通常 ' + pct(stats.normal.doctorStopRate) + ' / 接待 ' + pct(stats.veryEasy.doctorStopRate),
  '通常3〜8% かつ 接待0%'
);

// I10（M6。D-144 (4)）：世界王座。主＝接待のオールA以上（山が7つとも70以上）の世界35%以上。
// 従＝接待の全体12〜25%・通常2〜5%。釣り合い＝接待の山の試合力の5分位で世界の率が単調に増え、下位4割（下位2つをまとめた率）は10%以下（D-149 (3)）。
// 測り方は先輩なし・返上して上へ・勧告は受ける・必殺技あり（M6 の T-605 で入った。必殺技なしは参考の行に同じシードで出す）
const allA = (r) => config.abilityKeys.every((k) => r.peakAbilities[k] >= 70);
// I10 の数を、接待と通常の「返上して上へ」の集合から作る（参考の行の「再起戦を切ったとき」も同じ作り。M6 の T-604b）
function i10Of(veRows, nRows) {
  const veAllA = veRows.filter(allA);
  const veAllAWorld = veAllA.length ? veAllA.filter((r) => r.worldTitle).length / veAllA.length : 0;
  const veWorld = sim.stats(veRows).worldRate;
  const nWorld = sim.stats(nRows).worldRate;
  const byPower = veRows.slice().sort((a, b) => a.peakPower - b.peakPower);
  const quint = [0, 1, 2, 3, 4].map((q) => {
    const sel = byPower.slice(Math.floor((byPower.length * q) / 5), Math.floor((byPower.length * (q + 1)) / 5));
    return sel.length ? sel.filter((r) => r.worldTitle).length / sel.length : 0;
  });
  const monotone = quint.every((v, i) => i === 0 || v >= quint[i - 1]);
  // 下位4割は、5分位の下位2つをまとめた率で読む（企画書16節の文言どおり。D-149 (3)。M6 の回10b で
  // 「下位2つがそれぞれ10%以下」から改めた。それぞれの率は5分位の表示に残す）
  const lowSel = byPower.slice(0, Math.floor((byPower.length * 2) / 5));
  const lowRate = lowSel.length ? lowSel.filter((r) => r.worldTitle).length / lowSel.length : 0;
  const lowTwo = lowRate <= 0.1;
  const text =
    '接待オールA以上 ' + pct(veAllAWorld) + '（n=' + veAllA.length + '）/ 接待 ' + pct(veWorld) + ' / 通常 ' + pct(nWorld) +
    ' / 5分位 ' + quint.map((v) => (v * 100).toFixed(0)).join('/') + '%（単調 ' + monotone + '、下位4割 ' + pct(lowRate) + ' 10%以下 ' + lowTwo + '）';
  return { veAllA, veAllAWorld, veWorld, nWorld, quint, monotone, lowRate, lowTwo, text };
}
// 従・釣り合いは基準の集合（sets.veryEasyUp・sets.normalUp）で、主は別の人数の集合（veryEasyUpMain）で測る（D-159 (3)）
const i10Base = i10Of(sets.veryEasyUp, sets.normalUp);
const { veWorld, nWorld, monotone, lowTwo } = i10Base;
const veAllAMain = veryEasyUpMain.filter(allA);
const veAllAWorld = veAllAMain.length ? veAllAMain.filter((r) => r.worldTitle).length / veAllAMain.length : 0;
const i10Label = '世界王座：接待のオールA以上・全体・通常・山の試合力の5分位（必殺技あり）';
const i10Actual =
  '接待オールA以上 ' + pct(veAllAWorld) + '（対象 ' + veAllAMain.length + '人／接待 ' + veryEasyUpMain.length + '人で測る。D-159 (3)）/ ' +
  i10Base.text.replace(/^接待オールA以上 [^/]*\/ /, '') + '（基準の ' + N + '人。その中のオールA以上は ' + pct(i10Base.veAllAWorld) + '・' + i10Base.veAllA.length + '人）';
const i10Target = 'オールA以上35%以上（対象' + I10_MAIN_MIN + '人以上で測る）、接待12〜25%、通常2〜5%、5分位が単調で下位4割（下位2つをまとめた率）10%以下';
if (veAllAMain.length >= I10_MAIN_MIN) {
  check('I10', i10Label, veAllAWorld >= 0.35 && veWorld >= 0.12 && veWorld <= 0.25 && nWorld >= 0.02 && nWorld <= 0.05 && monotone && lowTwo, i10Actual, i10Target);
} else {
  unmeasured('I10', i10Label, i10Actual, i10Target, '接待のオールA以上の人数が ' + I10_MAIN_MIN + '人に届かない（--n を増やす）');
}

// I11：先輩としての評価の平均が、国内・環太平洋・世界で極端に開かない
const allRows = sets.normal.concat(sets.normal9, sets.moveUp, sets.mixed, sets.moveUp15);
function seniorAvg(titleKey) {
  const sel = allRows.filter((r) => r.bestTitle === titleKey && r.saved);
  return { n: sel.length, avg: sel.length ? util.average(sel.map((r) => r.seniorScore)) : null };
}
const sDom = seniorAvg('domestic');
const sPac = seniorAvg('pacific');
const sWorld = seniorAvg('world');
if (sDom.n >= 20 && sPac.n >= 20 && sWorld.n >= 20) {
  const diff = sWorld.avg - sDom.avg;
  check('I11', '先輩としての評価が3ルートで開きすぎない', diff >= 0 && diff <= 8, '国内 ' + num(sDom.avg) + ' / 環太平洋 ' + num(sPac.avg) + ' / 世界 ' + num(sWorld.avg) + '（差 ' + num(diff) + '）', '世界がいちばん高く、国内との差が8以内');
} else {
  unmeasured('I11', '先輩としての評価が3ルートで開きすぎない', '国内 n=' + sDom.n + ' / 環太平洋 n=' + sPac.n + ' / 世界 n=' + sWorld.n, '世界がいちばん高く、国内との差が8以内', '各ルートの人数が足りない');
}

// I12
check(
  'I12',
  '1プレイのスピン数',
  stats.normal.spinMedian >= 16 && stats.normal.spinMedian <= 22 && stats.normal.spinP90 <= 28 && stats.normal.spinMax <= 36,
  '中央値 ' + stats.normal.spinMedian + ' / 90%点 ' + stats.normal.spinP90 + ' / 最大 ' + stats.normal.spinMax,
  '中央値16〜22、90%点28以下、最大36以下'
);

// I13
check(
  'I13',
  '引退した年齢',
  stats.normal.ageMedian >= 26 && stats.normal.ageMedian <= 30 && stats.normal.age34Rate < 0.05,
  '中央値 ' + stats.normal.ageMedian + '歳 / 34歳以上 ' + pct(stats.normal.age34Rate),
  '中央値26〜30歳、34歳以上が5%未満'
);

// I14
check(
  'I14',
  '引退の形の割合',
  stats.normal.advisedRate >= 0.4 &&
    stats.normal.advisedRate <= 0.7 &&
    stats.normal.honorableAmongTitled >= 0.3 &&
    stats.normal.ageLimitRate < 0.01,
  '勧告 ' + pct(stats.normal.advisedRate) + ' / 勇退（王座経験者の中） ' + pct(stats.normal.honorableAmongTitled) + ' / 年齢上限 ' + pct(stats.normal.ageLimitRate),
  '勧告40〜70%、勇退30%以上、年齢上限1%未満'
);

// I15
check(
  'I15',
  '通算の防衛回数（王座を獲った選手）',
  stats.normal.defenseMedian >= 1 && stats.normal.defenseMedian <= 3 && stats.normal.defense10Rate < 0.01,
  '中央値 ' + stats.normal.defenseMedian + '回 / 10回以上 ' + pct(stats.normal.defense10Rate),
  '中央値1〜3回、10回以上が1%未満'
);

// I16：保存される選手の評価ランクが偏らない
const savedRows = allRows.filter((r) => r.saved);
const titledSaved = savedRows.filter((r) => r.title);
const plainSaved = savedRows.filter((r) => !r.title);
const scoreOf = (rows) => util.average(rows.map((r) => util.rankScore(r.seniorRank)));
const bScore = util.rankScore('B');
const dScore = util.rankScore('D');
const cScore = util.rankScore('C');
if (titledSaved.length >= 20 && plainSaved.length >= 20) {
  const a = scoreOf(titledSaved);
  const b = scoreOf(plainSaved);
  check(
    'I16',
    '保存される選手の評価ランク',
    // 「王座なしの平均がD〜C」は「Bに届かない」と読む（Dの下限以上、Bの下限未満）
    a >= bScore && b >= dScore && b < bScore,
    '王座経験者 ' + num(a) + '（B=' + bScore + '）/ 王座なし ' + num(b) + '（D=' + dScore + '〜C=' + cScore + '、B=' + bScore + ' 未満）',
    '王座経験者がB以上、王座なしがD〜C'
  );
} else {
  unmeasured('I16', '保存される選手の評価ランク', '王座経験者 n=' + titledSaved.length + ' / 王座なし n=' + plainSaved.length, '王座経験者がB以上、王座なしがD〜C', '人数が足りない');
}

// I17（M6）：接待の期の数（スピン数）。勧告は受ける。長さは保ち中身で埋める（D-144 (10)）
check(
  'I17',
  '接待の期の数（スピン数）',
  stats.veryEasy.spinMedian <= 30 && stats.veryEasy.spinP90 <= 36 && stats.veryEasy.spinMax <= 40,
  '中央値 ' + stats.veryEasy.spinMedian + ' / 90%点 ' + stats.veryEasy.spinP90 + ' / 最大 ' + stats.veryEasy.spinMax,
  '中央値30以下、90%点36以下、最大40以下'
);

// I18（M6）：タイプの差。同じ素質でスタイルだけ変えたとき、帯の得意の能力と苦手の能力（苦手寄りを含む）の山の平均の差が15以上
// （両モード、3スタイルとも。先輩なし）
function bandGap(rows, styleKey) {
  const bands = config.ceilings.byStyle[styleKey];
  const strong = config.abilityKeys.filter((k) => bands[k] === 'strong');
  const weak = config.abilityKeys.filter((k) => bands[k] === 'weak' || bands[k] === 'weakish');
  const mean = (keys) => util.average(rows.map((r) => util.average(keys.map((k) => r.peakAbilities[k]))));
  return mean(strong) - mean(weak);
}
const gaps = {};
let i18ok = true;
for (const mode of MODE_KEYS) {
  gaps[mode] = config.styles.map((s) => bandGap(byStyle[mode][s.key], s.key));
  if (gaps[mode].some((g) => g < 15)) i18ok = false;
}
check(
  'I18',
  'タイプの差（得意と苦手の山の平均の差。ファイター/ボクサー/ボクサーファイター）',
  i18ok,
  MODE_KEYS.map((m) => Dopa.save.modeLabel(m) + ' ' + gaps[m].map((g) => num(g)).join('/')).join('、'),
  '両モード・3スタイルとも15以上'
);

// I19（M6）：素質の天井。接待の引退時の能力の最高と最低の差の中央値18〜30、オールA以上（7つとも70以上）10%未満、
// 伸び0のリール（役が「伸びなし」でないのに伸びが0で、あふれも0）が全リールの5%以下。先輩なし・勧告は受ける
const ve = sets.veryEasy;
const spreads = ve.map((r) => Math.max(...config.abilityKeys.map((k) => r.finalAbilities[k])) - Math.min(...config.abilityKeys.map((k) => r.finalAbilities[k]))).sort((a, b) => a - b);
const spreadMed = sim.percentile(spreads, 0.5);
const finalAllA = ve.filter((r) => config.abilityKeys.every((k) => r.finalAbilities[k] >= 70)).length / ve.length;
const sumOf = (rows, f) => rows.reduce((a, r) => a + r[f], 0);
const zeroRate = sumOf(ve, 'zeroReels') / Math.max(1, sumOf(ve, 'reels'));
check(
  'I19',
  '素質の天井（接待の引退時の最高−最低・オールA以上・伸び0のリール）',
  spreadMed >= 18 && spreadMed <= 30 && finalAllA < 0.1 && zeroRate <= 0.05,
  '差の中央値 ' + spreadMed + ' / オールA以上 ' + pct(finalAllA) + ' / 伸び0のリール ' + pct(zeroRate),
  '差18〜30、オールA以上10%未満、伸び0のリール5%以下'
);

// I20（M6 の T-606。D-144 (5)）：試合の釣り合い。ランキング戦と防衛戦で、fightStarted の下馬評の帯 tenths が3〜7の試合が35%以上、
// 片方が9割以上（tenths が9以上か1以下。PM が決めたことの22）の試合が30%以下（両モード）。測る集合は「防衛」（a の方針）と
// 「返上して上へ」（b の方針）の両方（先輩なし・勧告は受ける）。行は Dopa.sim の odds（[試合の種類, tenths, chance, 勝ち負けの印]）
const I20_KINDS = ['rankingBout', 'defense'];
const oddsOf = (rows) => rows.reduce((a, r) => a.concat(r.odds), []);
const oddsByMode = {};
for (const mode of MODE_KEYS) oddsByMode[mode] = oddsOf(sets[mode]).concat(oddsOf(sets[mode + 'Up']));
const i20 = {};
for (const mode of MODE_KEYS) {
  const list = oddsByMode[mode].filter((x) => I20_KINDS.indexOf(x[0]) >= 0);
  const close = list.filter((x) => x[1] >= 3 && x[1] <= 7).length / Math.max(1, list.length);
  const lopsided = list.filter((x) => x[1] >= 9 || x[1] <= 1).length / Math.max(1, list.length);
  i20[mode] = { n: list.length, close, lopsided };
}
check(
  'I20',
  '試合の釣り合い（ランキング戦と防衛戦の下馬評。3〜7の帯／9割以上）',
  MODE_KEYS.every((m) => i20[m].close >= 0.35 && i20[m].lopsided <= 0.3),
  MODE_KEYS.map((m) => Dopa.save.modeLabel(m) + ' ' + pct(i20[m].close) + ' / ' + pct(i20[m].lopsided) + '（' + i20[m].n + '試合）').join('、'),
  '両モードとも 3〜7 が35%以上、9割以上（9以上か1以下）が30%以下'
);

// I21（M6 の T-606。D-144 (11)）：警告。練習の帯に注意かピンチが出る期（局面 term の view.danger の level が none でない期）が25%以下、
// 王座戦が決まった期（view.goal.key が titleFight）の「見込みが細い」が0%（両モード）。測る集合は I12 と同じ（先輩なし・勧告は受ける）
const sumWarn = (rows) => {
  const out = { terms: 0, proTerms: 0, dangerTerms: 0, proDangerTerms: 0, pinchTerms: 0, titleFightTerms: 0, titleFightHopeless: 0, byKey: {} };
  for (const r of rows) {
    const w = r.warnings;
    if (!w) continue;
    for (const k of Object.keys(out)) if (k !== 'byKey') out[k] += w[k];
    for (const k of Object.keys(w.byKey)) out.byKey[k] = (out.byKey[k] || 0) + w.byKey[k];
  }
  return out;
};
const warn = {};
for (const mode of MODE_KEYS) warn[mode] = sumWarn(sets[mode]);
check(
  'I21',
  '警告（練習の帯に注意かピンチが出る期・王座戦が決まった期の「見込みが細い」）',
  MODE_KEYS.every((m) => warn[m].terms > 0 && warn[m].dangerTerms / warn[m].terms <= 0.25 && warn[m].titleFightHopeless === 0),
  MODE_KEYS.map((m) => Dopa.save.modeLabel(m) + ' ' + pct(warn[m].dangerTerms / Math.max(1, warn[m].terms)) + ' / ' + warn[m].titleFightHopeless + '/' + warn[m].titleFightTerms + '期').join('、'),
  '両モードとも 25%以下・0%'
);
// I22（M6 の T-605。D-144 (6)）：必殺技。技の数は先輩なし・勧告は受けるの集合の引退時。発動は同じ集合のプロの試合のうち、
// 技を持って戦った試合の平均（と、3つの組を試合力80どうしで回したときの最大）。勝率の上がりは試合力80どうし・差0で、
// 技を持たせた試合と技を外した同じ試合（同じ能力の形・同じ試合の種）を比べる（tests/helpers/skill-effect.js）
const skillCount = (rows) => {
  const c = [0, 0, 0, 0];
  for (const r of rows) c[Math.min(3, r.skills.length)] += 1;
  const sorted = rows.map((r) => r.skills.length).sort((a, b) => a - b);
  return { share: c.map((v) => v / Math.max(1, rows.length)), median: sim.percentile(sorted, 0.5) };
};
const skN = skillCount(sets.normal);
const skVE = skillCount(sets.veryEasy);
// 「0個は接待で10%以下」は、プロの試合が I22_MIN_PRO_FIGHTS 以上ある人の中で数える（D-148 (2)。プロの試合2つで引退する人は
// 技を覚えようがないため。目安の10%は変えない）
const I22_MIN_PRO_FIGHTS = 5;
const veSettled = sets.veryEasy.filter((r) => r.proFights >= I22_MIN_PRO_FIGHTS);
const veZeroSettled = veSettled.filter((r) => r.skills.length === 0).length / Math.max(1, veSettled.length);
const skillFightsAll = sets.normal.concat(sets.veryEasy);
const usesPerFight = sumOf(skillFightsAll, 'skillFightUses') / Math.max(1, sumOf(skillFightsAll, 'skillFights'));
const singleMin = Math.min(...skillSingles.map((x) => x.gain));
const singleMax = Math.max(...skillSingles.map((x) => x.gain));
const tripleMax = skillTriples.reduce((a, x) => (x.gain > a.gain ? x : a));
const tripleUsesMax = skillTriples.reduce((a, x) => (x.uses > a.uses ? x : a));
const skLabel = (key) => Dopa.skill.get(key).label;
const shareText = (sk) => sk.share.map((v) => (v * 100).toFixed(1)).join('/') + '%（中央値 ' + sk.median + '）';
check(
  'I22',
  '必殺技（引退時の技の数・発動・勝率の上がり）',
  skVE.median >= 2 && skN.median >= 1 && skVE.share[3] <= 0.25 && skN.share[3] <= 0.25 && veZeroSettled <= 0.1 &&
    usesPerFight >= 0.5 && usesPerFight <= 1.5 && tripleUsesMax.uses <= 1.5 && singleMin >= 0.03 && singleMax <= 0.09 && tripleMax.gain <= 0.2,
  '技の数 0/1/2/3 接待 ' + shareText(skVE) + '・通常 ' + shareText(skN) +
    ' / 接待の0個（プロの試合' + I22_MIN_PRO_FIGHTS + '以上 ' + veSettled.length + '人の中）' + pct(veZeroSettled) +
    ' / 発動 ' + usesPerFight.toFixed(2) + '回（3つの組の最大 ' + tripleUsesMax.uses.toFixed(2) + '）' +
    ' / 1つ ' + (singleMin * 100).toFixed(1) + '〜' + (singleMax * 100).toFixed(1) + 'pt（最小 ' +
    skLabel(skillSingles.reduce((a, x) => (x.gain < a.gain ? x : a)).skills[0]) + '）' +
    ' / 3つの最大 ' + (tripleMax.gain * 100).toFixed(1) + 'pt（' + tripleMax.skills.map(skLabel).join('・') + '）',
  '中央値 接待2以上・通常1以上、3つ持ち25%以下、0個は接待10%以下（プロの試合' + I22_MIN_PRO_FIGHTS + '以上の人の中）、発動0.5〜1.5回（3つの組も）、1つ+3〜+9pt、3つ+20pt以下'
);
// I23（M6 の T-606。D-144 (9)）：下馬評の当たり。fightStarted の下馬評の帯 tenths ごとに、実際の勝率（引き分けを除く）と、その帯の
// 下馬評（帯の中の chance の平均）との差が±5ポイント以内（試合が200以上ある帯で）。測る集合は I20 と同じ（防衛と返上して上へ、全部の試合の種類）。
// 両モードとも、モードごとに測る
const I23_MIN = 200;
function i23Of(list) {
  const bands = [];
  for (let t = 0; t <= 10; t += 1) {
    const sel = list.filter((x) => x[1] === t && x[3] !== 'draw');
    const wins = sel.filter((x) => x[3] === 'win').length;
    const expect = sel.length ? util.average(sel.map((x) => x[2])) : 0;
    bands.push({ t, n: sel.length, actual: sel.length ? wins / sel.length : 0, expect, gap: sel.length ? wins / sel.length - expect : 0 });
  }
  return bands;
}
const i23 = {};
for (const mode of MODE_KEYS) i23[mode] = i23Of(oddsByMode[mode]);
const i23Measured = MODE_KEYS.every((m) => i23[m].some((b) => b.n >= I23_MIN));
const i23Worst = (m) => i23[m].filter((b) => b.n >= I23_MIN).reduce((a, b) => (Math.abs(b.gap) > Math.abs(a.gap) ? b : a), { t: '-', gap: 0 });
const i23Label = '下馬評の当たり（帯ごとの実際の勝率と下馬評の差。試合が' + I23_MIN + '以上の帯）';
if (i23Measured) {
  check(
    'I23',
    i23Label,
    MODE_KEYS.every((m) => i23[m].filter((b) => b.n >= I23_MIN).every((b) => Math.abs(b.gap) <= 0.05)),
    MODE_KEYS.map((m) => {
      const w = i23Worst(m);
      const out = i23[m].filter((b) => b.n >= I23_MIN && Math.abs(b.gap) > 0.05).map((b) => b.t);
      return Dopa.save.modeLabel(m) + ' 最大のずれ ' + (w.gap * 100).toFixed(1) + 'pt（帯' + w.t + '）' + (out.length ? '・外れた帯 ' + out.join('/') : '');
    }).join('、'),
    '両モードとも、試合が' + I23_MIN + '以上の帯がどれも±5pt以内'
  );
} else {
  unmeasured('I23', i23Label, '-', '±5ポイント以内', '試合が' + I23_MIN + '以上ある帯がない');
}

// I24（M7 の T-721。D-195 (2)・D-197 (2)）：1番のジム。同じ選手を5つのジムに入れたとき、両モードで、根性が引退時の特殊能力の数、
// 科学が引退時の総合、出稽古がドパゾーンの期の数で1番。金満は接待の世界王座率と、接待の始めの総合が上位2割の選手の世界王座率で1番
// （通常の上位2割は参考の行）
const FIRSTS = [
  ['spirit', 'perks', '特殊能力', num, MODE_KEYS],
  ['science', 'total', '総合', num, MODE_KEYS],
  ['nomad', 'zone', 'ゾーンの期', num, MODE_KEYS],
  ['rich', 'world', '世界', pct, ['veryEasy']],
  ['rich', 'topWorld', '上位2割の世界', pct, ['veryEasy']],
];
const firsts = [];
for (const [key, field, label, fmt, modes] of FIRSTS) {
  for (const m of modes) {
    const second = Math.max(...gymKeys.filter((k) => k !== key).map((k) => same[m][k][field]));
    const by = gymKeys.find((k) => k !== key && same[m][k][field] === second);
    const own = same[m][key][field];
    firsts.push({ ok: own > second, text: Dopa.save.modeLabel(m) + 'の' + label + ' ' + key + ' ' + fmt(own) + (own > second ? ' > ' : ' ≦ ') + by + ' ' + fmt(second) });
  }
}
check('I24', '1番のジム（根性＝特殊能力、科学＝総合、出稽古＝ゾーンの期、金満＝接待の世界と上位2割の世界）', firsts.every((x) => x.ok), firsts.map((x) => x.text).join('、'), 'どれも5ジムで1番');

// I25（M7 の T-721。D-195 (2)）：外れのジムがない。5ジムの王座率の最高と最低の差が、通常10・接待18ポイント以内
const I25_MAX = { normal: 10, veryEasy: 18 };
const titleSpread = (m) => (Math.max(...sameOf(m, 'title')) - Math.min(...sameOf(m, 'title'))) * 100;
check(
  'I25',
  '外れのジムがない（同じ選手を5ジムに入れたときの王座率の最高−最低）',
  MODE_KEYS.every((m) => titleSpread(m) <= I25_MAX[m]),
  MODE_KEYS.map((m) => Dopa.save.modeLabel(m) + ' ' + num(titleSpread(m)) + 'pt（' + sameText(m, 'title', pct) + '）').join('、'),
  '通常10pt・接待18pt以内'
);

// 参考の行（合否に入れない。docs/backlog.md M6 の主な設計 H の「参考の行」）
const refs = [];
const ref = (label, actual, target) => refs.push([label, actual, target || '']);
ref('科学ジムと町ジムの差がいちばん大きい帯（前の I7。ジムごとの集合）', num(maxGap) + 'pt（' + gapWhere + '）');
ref('始めの総合が上位2割の選手の世界王座率（通常。同じ選手を5ジムに）', sameText('normal', 'topWorld', pct) + '（' + same.normal.town.topN + '人）', '参考（D-197 (2)）');
for (const mode of MODE_KEYS) {
  const rows = sets[mode];
  ref(
    'スタイルごとの王座獲得率（' + Dopa.save.modeLabel(mode) + '・先輩なし）',
    config.styles.map((s) => {
      const sel = rows.filter((r) => r.style === s.key);
      return s.label + ' ' + pct(sel.length ? sel.filter((r) => r.title).length / sel.length : 0);
    }).join(' / ')
  );
}
ref('接待で強い先輩3人（+22.5%）の伸び0のリール', pct(sumOf(strongSeniors, 'zeroReels') / Math.max(1, sumOf(strongSeniors, 'reels'))), '（I19 は先輩なしで測る）');
ref(
  '特大以上の当たりで伸び1未満（天井とあふれの0を除く）',
  MODE_KEYS.map((m) => Dopa.save.modeLabel(m) + ' ' + pct(sumOf(sets[m], 'hugeUnder1') / Math.max(1, sumOf(sets[m], 'hugeReels')))).join(' / '),
  '10%以下の目安'
);
ref('天井に着いていたリール（MAX）', MODE_KEYS.map((m) => Dopa.save.modeLabel(m) + ' ' + pct(sumOf(sets[m], 'atCeilingReels') / Math.max(1, sumOf(sets[m], 'reels')))).join(' / '));
// 天井が分かった能力（M7 の T-705。docs/api.md 7節 E48。境は config.ceilings.reveal）。中央値は1つでも分かった人だけ
for (const m of MODE_KEYS) {
  const rows = sets[m];
  const first = rows.filter((r) => r.potentialFirstSpin !== null).map((r) => r.potentialFirstSpin);
  ref('上限が分かった能力（' + Dopa.save.modeLabel(m) + '・先輩なし。引退のとき）',
    '平均 ' + util.average(rows.map((r) => r.potentialKnown)).toFixed(2) + ' / 最初に分かった期の中央値 ' + (first.length ? sim.median(first) : '-') +
      ' / 1つも分からなかった人 ' + pct((rows.length - first.length) / Math.max(1, rows.length)));
}
// 王座戦の声の見込み（M7 の T-706。docs/api.md 7節 E50）。抽選は試合のあとの順位で行うので、スピンの前の見込みは目安。合わなくてよい（D-190 (2)）
for (const m of MODE_KEYS) {
  const line = (rows) => {
    const sum = (k) => rows.reduce((a, r) => a + r.titleCalls[k], 0);
    return pct(sum('chance') / Math.max(1, sum('terms'))) + ' → ' + pct(sum('hits') / Math.max(1, sum('terms'))) + '（' + sum('terms') + '期。声の全部 ' + sum('all') + '）';
  };
  ref('王座戦の声の見込みの平均 → 実際にかかった割合（' + Dopa.save.modeLabel(m) + '・先輩なし。スピンの前に挑戦圏の期）',
    ['全体 ' + line(sets[m])].concat(config.gyms.map((g) => g.label + ' ' + line(sets[m].filter((r) => r.gym === g.key)))).join(' / '), '目安（合否にしない）');
}
ref(
  '接待の山の能力（最高／最低／差の中央値、オールA以上）',
  (() => {
    const mx = ve.map((r) => Math.max(...config.abilityKeys.map((k) => r.peakAbilities[k]))).sort((a, b) => a - b);
    const mn = ve.map((r) => Math.min(...config.abilityKeys.map((k) => r.peakAbilities[k]))).sort((a, b) => a - b);
    const sp = ve.map((r, i) => Math.max(...config.abilityKeys.map((k) => r.peakAbilities[k])) - Math.min(...config.abilityKeys.map((k) => r.peakAbilities[k]))).sort((a, b) => a - b);
    return sim.percentile(mx, 0.5) + ' / ' + sim.percentile(mn, 0.5) + ' / ' + sim.percentile(sp, 0.5) + '、' + pct(ve.filter(allA).length / ve.length);
  })()
);
ref('国内以上／環太平洋以上／世界（返上して上へ・先輩なし）', MODE_KEYS.map((m) => {
  const st = stats[m + 'Up'];
  return Dopa.save.modeLabel(m) + ' ' + pct(st.titleRate) + ' / ' + pct(st.pacificRate + st.worldRate) + ' / ' + pct(st.worldRate);
}).join('、'));
ref('KO勝ちの割合（勝ちの中。先輩なし）', MODE_KEYS.map((m) => Dopa.save.modeLabel(m) + ' ' + config.styles.map((s) => {
  const sel = sets[m].filter((r) => r.style === s.key);
  const w = sel.reduce((a, r) => a + r.record.w, 0);
  const ko = sel.reduce((a, r) => a + r.record.ko, 0);
  return s.label + ' ' + pct(w ? ko / w : 0);
}).join('/')).join('、'));
// 下馬評・警告（M6 の T-606。I20・I21・I23 の内訳）
for (const m of MODE_KEYS) {
  ref('下馬評の帯ごとの試合の数と実際の勝率／下馬評（' + Dopa.save.modeLabel(m) + '。防衛と返上して上へ。帯 0〜10）',
    i23[m].filter((b) => b.n > 0).map((b) => b.t + ':' + b.n + '試合 ' + pct(b.actual) + '/' + pct(b.expect)).join(' '), '試合が' + I23_MIN + '以上の帯で±5pt');
  const all = oddsByMode[m];
  const dist = [];
  for (let t = 0; t <= 10; t += 1) dist.push(pct(all.filter((x) => x[1] === t).length / Math.max(1, all.length)));
  ref('下馬評の帯の分かれ方（' + Dopa.save.modeLabel(m) + '。全部の試合の種類。帯 0〜10）', dist.join(' '));
  for (const kind of I20_KINDS) {
    const list = all.filter((x) => x[0] === kind);
    ref('I20 の内訳：' + Dopa.fight.kind(kind).label + '（' + Dopa.save.modeLabel(m) + '）', '3〜7 ' + pct(list.filter((x) => x[1] >= 3 && x[1] <= 7).length / Math.max(1, list.length)) +
      ' / 9割以上 ' + pct(list.filter((x) => x[1] >= 9 || x[1] <= 1).length / Math.max(1, list.length)) + '（' + list.length + '試合）');
  }
  const w = warn[m];
  ref('警告の出る期（' + Dopa.save.modeLabel(m) + '。局面 term の期 ' + w.terms + '、うちプロ ' + w.proTerms + '）',
    '注意かピンチ ' + pct(w.dangerTerms / Math.max(1, w.terms)) + '（プロの期の中 ' + pct(w.proDangerTerms / Math.max(1, w.proTerms)) + '）・ピンチ ' + pct(w.pinchTerms / Math.max(1, w.terms)) + ' / ' +
      Object.keys(config.outlook.dangerLabels).filter((k) => k !== 'deadlineNow').map((k) => k + ' ' + pct((w.byKey[k] || 0) / Math.max(1, w.terms))).join(' / '),
    'injuryRisk は各15%以下');
}
// 早すぎる終わり（M6 の T-607。D-148 (2)：接待でプロの試合2つ・20歳で勧告を受けて引退する人の測り）。I12 と同じ集合（先輩なし・勧告は受ける）
for (const m of MODE_KEYS) {
  const rows = sets[m];
  const early = rows.filter((r) => r.age <= 20);
  const advised = early.filter((r) => r.ending === 'advised');
  ref('20歳以下で引退（' + Dopa.save.modeLabel(m) + '・先輩なし・勧告は受ける）',
    pct(early.length / Math.max(1, rows.length)) + '（うち勧告 ' + pct(advised.length / Math.max(1, rows.length)) + '、勧告のうちプロの試合2つ以下 ' +
      pct(advised.filter((r) => r.proFights <= 2).length / Math.max(1, advised.length)) + '）');
}
// 必殺技（M6 の T-605。I22 の内訳）
for (const m of MODE_KEYS) {
  const rows = sets[m];
  const have = {};
  for (const r of rows) for (const k of r.skills) have[k] = (have[k] || 0) + 1;
  const ups = config.skills.filter((d) => d.upgradeOf);
  const upBase = rows.filter((r) => r.skills.some((k) => ups.some((d) => d.key === k || d.upgradeOf === k))).length;
  const upGot = rows.filter((r) => r.skills.some((k) => ups.some((d) => d.key === k))).length;
  ref('技ごとの引退時に持っていた割合（' + Dopa.save.modeLabel(m) + '・先輩なし）',
    config.skills.map((d) => d.label + ' ' + pct((have[d.key] || 0) / Math.max(1, rows.length))).join(' / ') +
      '、系統 ' + config.skillLines.map((l) => l.label + ' ' + pct(rows.filter((r) => r.skills.some((k) => Dopa.skill.get(k).line === l.key)).length / Math.max(1, rows.length))).join('・') +
      '、「超」' + pct(upGot / Math.max(1, upBase)) + '（高速パンチ・フルスイングの系の中）');
  ref('技が出た数（' + Dopa.save.modeLabel(m) + '。技を持って戦った試合1つあたり・全部の試合1つあたり・技を持って戦った試合の割合）',
    (sumOf(rows, 'skillFightUses') / Math.max(1, sumOf(rows, 'skillFights'))).toFixed(2) + '回 / ' +
      (sumOf(rows, 'skillFightUses') / Math.max(1, sumOf(rows, 'proFights'))).toFixed(2) + '回 / ' + pct(sumOf(rows, 'skillFights') / Math.max(1, sumOf(rows, 'proFights'))));
}
ref('技1つの勝率の上がりと1試合の発動（試合力80どうし・差0。技を外した同じ試合と比べる）',
  skillSingles.map((x) => skLabel(x.skills[0]) + ' ' + (x.gain * 100).toFixed(1) + 'pt/' + x.uses.toFixed(2) + '回').join(' / '), '+3〜+9pt');
{
  const sorted = skillTriples.slice().sort((a, b) => b.gain - a.gain);
  const fmt = (x) => x.skills.map(skLabel).join('・') + ' ' + (x.gain * 100).toFixed(1) + 'pt/' + x.uses.toFixed(2) + '回';
  ref('3つの組（' + skillTriples.length + '組。差0）の勝率の上がり：上位3と下位2', sorted.slice(0, 3).map(fmt).join(' / ') + ' … ' + sorted.slice(-2).map(fmt).join(' / '), '+20pt以下');
}
// 必殺技なしの I10（覚える率を0にして、I10 と同じ集合を同じシードで回し直す。M6 の T-605）
{
  const off = upOff.noSkill;
  ref('必殺技なしの I10（覚える率0。同じシード）', i10Of(off.veryEasy, off.normal).text, '必殺技ありは I10 の行');
  ref('国内以上／環太平洋以上／世界（返上して上へ・先輩なし・必殺技なし）', MODE_KEYS.map((m) => {
    const st = sim.stats(off[m]);
    return Dopa.save.modeLabel(m) + ' ' + pct(st.titleRate) + ' / ' + pct(st.pacificRate + st.worldRate) + ' / ' + pct(st.worldRate);
  }).join('、'));
}
// 再起戦を切ったとき（config.career.comebackWins 0。I10 と同じ集合を同じシードで回し直す。M6 の T-604b）
{
  const off = upOff.noComeback;
  ref('再起戦を切ったときの I10（comebackWins 0。同じシード）', i10Of(off.veryEasy, off.normal).text, '入れたまま（comebackWins ' + config.career.comebackWins + '）は I10 の行');
  ref('国内以上／環太平洋以上／世界（返上して上へ・先輩なし・再起戦なし）', MODE_KEYS.map((m) => {
    const st = sim.stats(off[m]);
    return Dopa.save.modeLabel(m) + ' ' + pct(st.titleRate) + ' / ' + pct(st.pacificRate + st.worldRate) + ' / ' + pct(st.worldRate);
  }).join('、'));
}
// M6 の T-604a：プロの試合の決着の割合（KO・TKO・判定・引き分け。先輩なし）と、試合の較正（試合力の差ごとの勝率と
// logistic(差, logisticScale) のずれ。tests/engine/bout.test.js の較正のテストと同じ道具 tests/helpers/bout-calib.js）
const FINISH = [['KO', ['koWin', 'koLoss']], ['TKO', ['tkoWin', 'tkoLoss']], ['判定', ['decisionWin', 'decisionLoss']], ['分', ['draw']]];
for (const m of MODE_KEYS) {
  ref('プロの試合の決着（' + Dopa.save.modeLabel(m) + '・先輩なし。KO/TKO/判定/分）', config.styles.map((s) => {
    const sel = sets[m].filter((r) => r.style === s.key && r.results);
    const all = sel.reduce((a, r) => a + Object.values(r.results).reduce((x, y) => x + y, 0), 0) || 1;
    return s.label + ' ' + FINISH.map(([, keys]) => pct(sel.reduce((a, r) => a + keys.reduce((x, k) => x + r.results[k], 0), 0) / all)).join('/');
  }).join('、'));
}
const calibRow = (label, rows) => ref(
  '試合の較正（' + label + '。差 ' + calib.DIFFS.join('・') + '）',
  rows.map((r) => (r.winRate * 100).toFixed(1)).join(' ') + '（最大のずれ ' + (calib.worstGap(rows) * 100).toFixed(1) + 'pt、KO・TKO ' + rows.map((r) => Math.round(r.koRate * 100)).join('/') + '%）',
  '目標 ' + calib.DIFFS.map((d) => (util.logistic(d, config.fight.logisticScale) * 100).toFixed(1)).join(' ') + '、各点±5pt'
);
calibRows.forEach((rows, i) => calibRow(i ? CALIB_ROUNDS[i - 1] + 'R' : '全ラウンド数', rows));

// ---------------------------------------------------------------------------
// 出す
// ---------------------------------------------------------------------------
function table(rows, headers) {
  const widths = headers.map((h, i) => Math.max(width(h), ...rows.map((r) => width(String(r[i])))));
  const line = (cells) => '| ' + cells.map((c, i) => pad(String(c), widths[i])).join(' | ') + ' |';
  const sep = '|' + widths.map((w) => '-'.repeat(w + 2)).join('|') + '|';
  return [line(headers), sep].concat(rows.map((r) => line(r))).join('\n');
}
function width(text) {
  let w = 0;
  for (const ch of String(text)) w += /[　-鿿＀-｠゠-ヿ]/.test(ch) ? 2 : 1;
  return w;
}
function pad(text, to) {
  return text + ' '.repeat(Math.max(0, to - width(text)));
}

process.stdout.write(
  'ドパ拳 バランス検証（基準の集合 ' + N + '人 × ' + Object.keys(sets).length + '、階級ごと ' + N_CLASS + '人 × 14、ジムごと ' + N_GYM + '人 × ' + config.gyms.length +
    '、スタイルごと ' + N_STYLE + '人 × ' + MODE_KEYS.length * config.styles.length + '、参考 ' + N_REF + '人、I10 の主 ' + veryEasyUpMain.length + '人、同じ選手を5ジムに ' + MODE_KEYS.map((m) => Dopa.save.modeLabel(m) + ' ' + N * SAME_SCALE[m] + '人').join('・') + ' × ' + gymKeys.length +
    '〔通常は測りの揺れで I25 が落ちるのを防ぐため' + SAME_SCALE.normal + '倍。D-198 (1)〕（' + sameElapsed + '秒）／' + elapsed + '秒）\n\n'
);

if (N < RECOMMENDED_N) {
  process.stdout.write(
    '注意: 人数が ' + N + '人 なので、めったに起きないことを測る I4・I5・I8・I11 は当てになりません' +
      '（既定の ' + RECOMMENDED_N + '人 以上で測ってください）。\n\n'
  );
}

const only = args.only;
const shown = checks.filter((c) => !only || only.indexOf(c.id) >= 0);
process.stdout.write(
  table(
    shown.map((c) => [c.id, c.label, c.ok === null ? '測定不足' : c.ok ? '合格' : '不合格', c.actual, c.target]),
    ['#', '不変条件', '結果', '実測', '目安']
  ) + '\n'
);

const failed = checks.filter((c) => c.ok === false);
const unknown = checks.filter((c) => c.ok === null);
process.stdout.write(
  '\n結果: ' + (checks.length - failed.length - unknown.length) + '/' + checks.length + ' 合格' +
    (failed.length ? '、不合格 ' + failed.map((c) => c.id).join(' ') : '') +
    (unknown.length ? '、測定不足 ' + unknown.map((c) => c.id).join(' ') : '') + '\n'
);
for (const c of unknown) process.stdout.write('  ' + c.id + ': ' + c.note + '\n');

process.stdout.write('\n参考の行（合否に入れない）\n\n' + table(refs, ['項目', '実測', '目安・注']) + '\n');

for (const m of MODE_KEYS) {
  process.stdout.write('\n同じ選手を5つのジムに入れたとき（' + Dopa.save.modeLabel(m) + '・先輩なし・ふつうの遊び方。1ジム ' + same[m].town.n + '人、上位2割 ' + same[m].town.topN + '人。I7・I24・I25）\n\n');
  process.stdout.write(
    table(
      gymKeys.map((k) => {
        const s = same[m][k];
        return [Dopa.gym.get(k).label, pct(s.title), pct(s.pacificUp), pct(s.world), num(s.total), num(s.perks), num(s.zone), pct(s.ds), pct(s.topWorld), pct(s.lowTitle)];
      }),
      ['ジム', '王座', '環太平洋以上', '世界', '総合', '特殊能力', 'ゾーンの期', 'DS', '上位2割の世界', '下位3割の王座']
    ) + '\n'
  );
}

if (args.rows) {
  process.stdout.write('\n## 集合ごとの数字\n\n');
  process.stdout.write(
    table(
      Object.keys(stats).map((k) => [
        k,
        stats[k].n,
        pct(stats[k].titleRate),
        pct(stats[k].worldRate),
        stats[k].spinMedian,
        stats[k].spinP90,
        stats[k].spinMax,
        stats[k].ageMedian,
        num(stats[k].topTotal1),
        num(stats[k].totalMean),
        pct(stats[k].doctorStopRate),
        pct(stats[k].advisedRate),
        stats[k].defenseMedian,
      ]),
      ['集合', 'n', '王座', '世界', 'スピン中', '90%', '最大', '年齢中', '上位1%総合', '総合平均', 'DS', '勧告', '防衛中']
    ) + '\n'
  );
  process.stdout.write('\n## 階級ごと（通常・先輩なし）\n\n');
  process.stdout.write(
    table(
      classKeys.map((k) => [
        Dopa.weight.get(k).label,
        classStats[k].n,
        pct(classStats[k].titleRate),
        pct(classStats[k].domesticRate),
        pct(classUpStats[k].titleRate),
        pct(classUpStats[k].worldRate),
        num(classStats[k].topTotal1),
      ]),
      ['階級', 'n', '王座(a)', '国内(a)', '王座(b)', '世界(b)', '上位1%総合']
    ) + '\n'
  );
  process.stdout.write('\n## ジムごと（通常・先輩なし）\n\n');
  process.stdout.write(
    table(
      gymKeys.map((k) => [
        Dopa.gym.get(k).label,
        gymStats[k].n,
        pct(gymStats[k].titleRate),
        num(gymStats[k].topTotal1),
        pct(gymStats[k].doctorStopRate),
        gymStats[k].spinMedian,
        recRates[k].rate === null ? '-' : pct(recRates[k].rate),
      ]),
      ['ジム', 'n', '王座', '上位1%総合', 'DS', 'スピン中', '回復60+の王座']
    ) + '\n'
  );
  process.stdout.write('\n## 引退の形（通常・先輩なし）\n\n');
  const endings = stats.normal.endings;
  process.stdout.write(
    table(
      config.career.endings.map((e) => [e.label, endings[e.key] || 0, pct((endings[e.key] || 0) / stats.normal.n), e.saved ? '保存' : '保存しない']),
      ['引退の形', '人数', '割合', '名鑑']
    ) + '\n'
  );
}

process.exit(failed.length ? 1 : 0);
