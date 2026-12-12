#!/usr/bin/env node
// ドパ拳 バランス検証（T-116）。
//
//   node tools/sim.mjs                     既定の人数で回し、不変条件 I1〜I17 の合否を出す
//   node tools/sim.mjs --n 4000            基準の集合の人数
//   node tools/sim.mjs --quick             少ない人数で素早く見る（形の確認用）
//   node tools/sim.mjs --rows              集合ごとの生の数字も出す
//   node tools/sim.mjs --only I12,I13      見たい不変条件だけ出す（測るのは全部）
//
// 終了コード: 0 全部合格 / 1 1つでも不合格 / 2 道具の失敗
//
// エンジンは src/engine/order.json の順に vm で読み込む（tests/helpers/engine.js と同じ作り）。
// ブラウザの `?sim` と同じ src/engine/sim.js を使う（docs/dev-plan.md 8節）。

import { readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
// 既定の人数。これより少ないと、めったに起きないこと（世界王座・天才型×金満ジムのエース・
// 入門時の総合が高い帯）の人数が足りず、I4・I5・I8・I11 が測れない（T-117 で分かった）
const RECOMMENDED_N = 4000;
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

// ---------------------------------------------------------------------------
// 引数
// ---------------------------------------------------------------------------
function parseArgs(argv) {
  const out = { n: RECOMMENDED_N, rows: false, only: null, quick: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--quick') out.quick = true;
    else if (a === '--rows') out.rows = true;
    else if (a === '--n') out.n = Number(argv[(i += 1)]);
    else if (a.startsWith('--n=')) out.n = Number(a.slice(4));
    else if (a === '--only') out.only = String(argv[(i += 1)]).split(',').map((s) => s.trim().toUpperCase());
    else if (a.startsWith('--only=')) out.only = a.slice(7).split(',').map((s) => s.trim().toUpperCase());
    else if (a === '--help' || a === '-h') out.help = true;
    else {
      process.stderr.write('知らない引数: ' + a + '\n');
      process.exit(2);
    }
  }
  if (out.quick) out.n = 300;
  if (!Number.isFinite(out.n) || out.n < 10) {
    process.stderr.write('--n は10以上の数にしてください\n');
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
const N_CLASS = Math.max(100, Math.round(N * 0.25));
const N_GYM = Math.max(150, Math.round(N * 0.5));

let seedCursor = 1;
function run(options, n) {
  const rows = sim.many(Object.assign({ n, seed0: seedCursor }, options));
  seedCursor += n * 2;
  return rows;
}

const t0 = Date.now();
const sets = {};
sets.normal = run({ mode: 'normal', seniorBonus: 0 }, N);
sets.easy = run({ mode: 'easy', seniorBonus: 0 }, N);
sets.veryEasy = run({ mode: 'veryEasy', seniorBonus: 0 }, N);
sets.normal9 = run({ mode: 'normal', seniorBonus: 0.09 }, N);
sets.easy9 = run({ mode: 'easy', seniorBonus: 0.09 }, N);
sets.veryEasy9 = run({ mode: 'veryEasy', seniorBonus: 0.09 }, N);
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
// 不変条件（docs/game-design.md「不変条件」。I1〜I17）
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

// I2
check(
  'I2',
  '接待と超接待の王座獲得率',
  stats.easy.titleRate >= 0.55 && stats.easy.titleRate <= 0.75 && stats.veryEasy.titleRate >= 0.8,
  '接待 ' + pct(stats.easy.titleRate) + ' / 超接待 ' + pct(stats.veryEasy.titleRate),
  '接待55〜75% / 超接待80%以上'
);

// I3（企画書16節。2026-12-12 に issue #5 で形を変えた。D-059・T-170）：
// 先輩+9% の集合の最終総合で、上位1%が 通常 ≧ 接待 ≧ 超接待、通常との差は接待・超接待とも0〜6。
// あわせて上位0.1%も、通常が接待・超接待を下回らない
const t1 = { normal: stats.normal9.topTotal1, easy: stats.easy9.topTotal1, veryEasy: stats.veryEasy9.topTotal1 };
const t01 = { normal: stats.normal9.topTotal01, easy: stats.easy9.topTotal01, veryEasy: stats.veryEasy9.topTotal01 };
const g1 = util.round(t1.normal - t1.easy, 2);
const g2 = util.round(t1.normal - t1.veryEasy, 2);
const inGap = (g) => g >= 0 && g <= 6;
const i3ok = inGap(g1) && inGap(g2) && t1.easy >= t1.veryEasy && t01.normal >= t01.easy && t01.normal >= t01.veryEasy;
const i3Actual =
  '上位1% 通常 ' + num(t1.normal) + ' / 接待 ' + num(t1.easy) + ' / 超接待 ' + num(t1.veryEasy) +
  '（通常との差 ' + num(g1) + ' / ' + num(g2) + '）、上位0.1% 通常 ' + num(t01.normal) + ' / 接待 ' + num(t01.easy) + ' / 超接待 ' + num(t01.veryEasy);
check(
  'I3',
  '最終総合（先輩+9%）が 通常 ≧ 接待 ≧ 超接待',
  i3ok,
  i3Actual,
  '上位1%：通常との差が0〜6、接待≧超接待 / 上位0.1%：通常がいちばん高い'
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

// I7：科学ジムと町ジムに、どこかの帯で3ポイント以上の差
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
check('I7', '科学ジムと町ジムに差がある', maxGap >= 3, num(maxGap) + 'pt（' + gapWhere + '）', 'どこかの帯で3pt以上');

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
  'ドクターストップの引退（通常3〜8%、超接待0%）',
  stats.normal.doctorStopRate >= 0.03 && stats.normal.doctorStopRate <= 0.08 && stats.veryEasy.doctorStopRate === 0,
  '通常 ' + pct(stats.normal.doctorStopRate) + ' / 超接待 ' + pct(stats.veryEasy.doctorStopRate),
  '通常3〜8% かつ 超接待0%'
);

// I10：世界王座の獲得が10万人で5〜200人
const per100k = stats.mixed.worldRate * 100000;
const i10Label = '世界王座の獲得（10万人あたり。上に挑む遊び方）';
const i10Actual = num(per100k) + '人（実測 ' + pct(stats.mixed.worldRate) + '、' + stats.mixed.n + '人中 ' + Math.round(stats.mixed.worldRate * stats.mixed.n) + '人）';
if (N >= RECOMMENDED_N) {
  check('I10', i10Label, per100k >= 5 && per100k <= 200, i10Actual, '5〜200人');
} else {
  // 目安の上限が 0.2% なので、人数が少ないと0人か1人になって測れない
  unmeasured('I10', i10Label, i10Actual, '5〜200人', '世界王座に届く人数が足りない（--n を増やす）');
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

// I17：接待・超接待のキャリアが長くなっても I3 の順（通常 ≧ 接待 ≧ 超接待）を崩さない。
// 判定は I3 と同じ。スピンの中央値と長さの順は実測に出すだけで、合否には入れない
const longer = stats.easy9.spinMedian >= stats.normal9.spinMedian && stats.veryEasy9.spinMedian >= stats.easy9.spinMedian;
check(
  'I17',
  'キャリアが長くなっても上位の順が崩れない',
  i3ok,
  'スピン中央値 通常 ' + stats.normal9.spinMedian + ' / 接待 ' + stats.easy9.spinMedian + ' / 超接待 ' + stats.veryEasy9.spinMedian + '（長さの順 ' + longer + '）、上位1%の通常との差 ' + num(g1) + ' / ' + num(g2) + '、接待≧超接待 ' + (t1.easy >= t1.veryEasy) + '、上位0.1%で通常が最高 ' + (t01.normal >= t01.easy && t01.normal >= t01.veryEasy),
  'I3 の順（通常 ≧ 接待 ≧ 超接待）を保つ'
);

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

process.stdout.write('ドパ拳 バランス検証（基準の集合 ' + N + '人 × 9、階級ごと ' + N_CLASS + '人 × 7、ジムごと ' + N_GYM + '人 × 5／' + elapsed + '秒）\n\n');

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
        num(stats[k].topTotal01),
        num(stats[k].totalMean),
        pct(stats[k].doctorStopRate),
        pct(stats[k].advisedRate),
        stats[k].defenseMedian,
      ]),
      ['集合', 'n', '王座', '世界', 'スピン中', '90%', '最大', '年齢中', '上位1%総合', '上位0.1%総合', '総合平均', 'DS', '勧告', '防衛中']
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
