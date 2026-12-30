'use strict';
// M6 の回11（qa）：育成・相手・必殺技・モードの独立な検査。D-142・D-144〜D-151、企画書3節・7節・8節・10.5節・11節・12節・14節。
//
// tests/engine/（dev-engine）とは別に、企画書と docs/api.md 7節 M6 の文から期待値を決め、エンジンを `Dopa.engine.apply` の操作と
// view だけで動かして確かめる。数値は企画書の値（帯・倍率・+5・+22.5% など）をこのファイルに書く。config の値は、企画書が「config を正とする」
// もの（技の覚える下限・連勝の数・しきい値）と、モードの重みにだけ使う。シードは 3001〜（dev-engine の 1〜120 と重ならない）。
//
// 確かめること：
//  1. モード：通常と接待の2つ。前の接待（easy）は接待として読み替える。旧接待の記録は読める
//  2. 素質の天井：作成で決まる7つの天井が、スタイルごとの帯＋成長型・天才型・モードの補正の範囲にある。得意と苦手の差がある
//  3. リールの MAX・あふれ・下限：天井に着いたリールは伸び0、あふれは天井までの残りがいちばん大きい能力へ、特大以上は天井の手前なら最低 +1・+2・+3
//  4. 先輩の上限なし：Sランク3人の同じスタイル・近い階級で +22.5%、試合力 +4.5（前の上限 +15%・+3 を超える）
//  5. 必殺技の覚え方：系統ごとに1つ・3つまで、プロの期だけ、条件を満たすときだけ。覚える抽選は本の乱数を動かさない
//  6. 相手を前に決める：予告の相手が試合の相手と同じで、乱数の位置を変えても引き直せない。埋もれの試合なしは前もって決まっている
//  7. 再起戦：王座戦に負けたら、プロの試合に勝つまで挑戦の声がかからない
//  8. 下馬評に技：技の数だけ下馬評（対戦カード・王者の選択・挑戦の声）が上がり、戦力の数と警告・勧告の見込みは変わらない
//  9. 警告の整理：hopeless・declining・injuryRisk の出し方

const test = require('node:test');
const assert = require('node:assert');
const { loadEngine } = require('../helpers/engine.js');
const core = require('./through-core.js');
const { playGame, boutsOf, STYLES } = require('./m6-play.js');

const Dopa = loadEngine();
const config = Dopa.config;
const J = (value) => JSON.stringify(value);
const MODES = ['normal', 'veryEasy'];
const KEYS = config.abilityKeys;
const SEEDS_FROM = 3001;
const SEEDS_TO = 3150;

// sim.mjs と同じ前提の操作（先輩なし・勧告は受ける・王座を獲ったら防衛を続け、勇退できるなら勇退する・移籍しない）。
// 遊び方で数が大きく動く不変条件（I21・I22）を独立に測るときに使う
function simLike(st, acts) {
  if (st.phase === 'advice') return { type: 'answer', yes: true };
  if (st.phase === 'transfer') return { type: 'answer', yes: false };
  if (st.phase === 'titleChoice') return acts.find((a) => a.choice === 'retire') || acts.find((a) => a.choice === 'defend');
  if (st.phase === 'term') return { type: 'spin' };
  return null;
}

// 金満ジムで始める通しプレイ（埋もれの期を見るため。M7 の回13i）。序列があるのは金満ジムだけ（D-195 (1)）で、移籍で金満へ行く埋もれの人も
// いなくなった（D-200）ので、ふつうの通しプレイでは埋もれの期が少ない。候補に金満があれば必ず選ぶ。ほかの選び方は同じ
const RICH_FROM = 3151;
const RICH_TO = 3300;
let richCache = null;
function collectRich() {
  if (richCache) return richCache;
  richCache = [];
  const decide = (st, acts) => (st.phase === 'gym' && acts.find((a) => a.type === 'chooseGym' && a.gym === 'rich')) || null;
  for (const mode of MODES) {
    for (let seed = RICH_FROM; seed <= RICH_TO; seed += 1) {
      playGame(Dopa, seed, mode, (before, action, out) => richCache.push({ mode, seed, before, action, out, where: '金満 ' + mode + ':' + seed + ' term=' + before.term }), { decide });
    }
  }
  return richCache;
}

// 通しプレイを1回だけ回して集める
let cache = null;
function collect() {
  if (cache) return cache;
  const steps = []; // { mode, seed, before, action, out }
  for (const mode of MODES) {
    for (let seed = SEEDS_FROM; seed <= SEEDS_TO; seed += 1) {
      playGame(Dopa, seed, mode, (before, action, out) => steps.push({ mode, seed, before, action, out, where: mode + ':' + seed + ' term=' + before.term }));
    }
  }
  cache = { steps };
  return cache;
}

const create = (seed, mode, style) => {
  let st = Dopa.engine.create({ seed, mode });
  st = Dopa.engine.apply(st, { type: 'chooseMode', mode }).state;
  return Dopa.engine.apply(st, { type: 'createBoxer', name: '検', style }).state;
};

// ---------------------------------------------------------------------------
// 1. モード
// ---------------------------------------------------------------------------
test('(1) モードは通常と接待の2つ（キーは normal・veryEasy）。モード選択の選択肢にも2つだけで、能力の上限の項目はない（D-144 (8)）', () => {
  assert.strictEqual(J(config.modes.map((m) => [m.key, m.label])), J([['normal', '通常'], ['veryEasy', '接待']]));
  const st = Dopa.engine.create({ seed: 1 });
  assert.strictEqual(st.phase, 'mode');
  const view = Dopa.engine.view(st);
  assert.strictEqual(J(view.choices.map((c) => c.key)), J(['normal', 'veryEasy']));
  assert.strictEqual(J(view.choices.map((c) => c.label)), J(['通常', '接待']));
  for (const c of view.choices) assert.ok(!('abilityCap' in c), c.key + ' に abilityCap');
  assert.strictEqual(J(Dopa.engine.actions(st).filter((a) => a.type === 'chooseMode').map((a) => a.mode)), J(['normal', 'veryEasy']));
  // 接待のモードの説明に、前の超接待の中身（ドクターストップなし）が入っている
  assert.strictEqual(config.modes.find((m) => m.key === 'veryEasy').severeInjury, false);
  assert.strictEqual(config.modes.find((m) => m.key === 'normal').severeInjury, true);
});

test("(1) 前の接待（easy）：create・chooseMode に渡すと接待（veryEasy）として扱い、state.mode は 'easy' にならない。旧接待の記録は読めて「旧接待」と出る", () => {
  assert.strictEqual(J(config.legacyModes), J([{ key: 'easy', label: '旧接待', replacedBy: 'veryEasy' }]));
  const a = Dopa.engine.create({ seed: 5, mode: 'easy' });
  assert.notStrictEqual(a.mode, 'easy');
  const b = Dopa.engine.apply(Dopa.engine.create({ seed: 5 }), { type: 'chooseMode', mode: 'easy' }).state;
  assert.strictEqual(b.mode, 'veryEasy');
  assert.strictEqual(b.phase, 'create');
  // 接待として始めたものと、同じシードで同じ結果（読み替えは名前だけ）
  const c = Dopa.engine.apply(Dopa.engine.create({ seed: 5 }), { type: 'chooseMode', mode: 'veryEasy' }).state;
  assert.strictEqual(J(b), J(c), 'easy で始めたものが veryEasy と違う');
  assert.strictEqual(Dopa.save.modeLabel('easy'), '旧接待');
  assert.strictEqual(Dopa.save.modeLabel('veryEasy'), '接待');
  assert.strictEqual(Dopa.save.modeLabel('normal'), '通常');
  assert.strictEqual(Dopa.save.modeLabel('nothing'), '');
  // 古い記録（mode: easy）：読み込めて、名鑑の集計に入り、先輩にもできる（最高位の補正は付かない）
  const st = playGame(Dopa, 3003, 'veryEasy');
  const rec = JSON.parse(J(Dopa.save.toRecord(st)));
  rec.mode = 'easy';
  const parsed = Dopa.save.parse(Dopa.save.serialize([rec]));
  assert.strictEqual(parsed.broken, 0);
  assert.strictEqual(parsed.records.length, 1);
  assert.strictEqual(parsed.records[0].mode, 'easy');
  assert.strictEqual(Dopa.save.summary(parsed.records).count, 1);
  const withOld = Dopa.engine.create({ seed: 9, mode: 'normal', saved: parsed.records });
  assert.ok(withOld.savedList.length >= 1, '旧接待の記録を先輩の候補に出せない');
});

// ---------------------------------------------------------------------------
// 2. 素質の天井
// ---------------------------------------------------------------------------
// 企画書3節「素質の天井」の表
const BAND = { strong: [92, 100], normal: [80, 90], weakish: [68, 78], weak: [64, 76] };
const GRADE = {
  fighter: { power: 'strong', toughness: 'normal', stamina: 'normal', recovery: 'normal', technique: 'weakish', speed: 'weakish', defense: 'weakish' },
  boxer: { speed: 'strong', technique: 'strong', defense: 'normal', recovery: 'normal', stamina: 'weak', power: 'weak', toughness: 'weak' },
  boxerFighter: { technique: 'strong', stamina: 'strong', power: 'normal', speed: 'normal', defense: 'normal', toughness: 'weak', recovery: 'weak' },
};
const GROWTH_ADJ = { early: -3, normal: 0, late: 3 };
const MODE_ADJ = { normal: 2, veryEasy: -4 };
const GENIUS_ADJ = { normal: 5, veryEasy: 0 };

test('(2) 素質の天井：作成で決まる7つの天井が、スタイルごとの帯＋成長型・天才型・モードの補正の範囲にある（初期の能力を下回らず、100まで）', () => {
  let n = 0;
  const gap = { normal: [], veryEasy: [] };
  for (const mode of MODES) {
    for (let seed = SEEDS_FROM; seed <= SEEDS_FROM + 599; seed += 1) {
      const style = STYLES[seed % 3];
      const st = create(seed, mode, style);
      const adj = GROWTH_ADJ[st.boxer.growthType] + (st.boxer.genius ? GENIUS_ADJ[mode] : 0) + MODE_ADJ[mode];
      let strong = 0;
      let weak = 0;
      let ns = 0;
      let nw = 0;
      for (const key of KEYS) {
        const c = st.boxer.ceilings[key];
        const [lo, hi] = BAND[GRADE[style][key]];
        assert.ok(Number.isInteger(c), mode + ':' + seed + ' ' + key + ' が整数でない: ' + c);
        assert.ok(c <= 100, mode + ':' + seed + ' ' + key + ' が100を超えた');
        assert.ok(c >= Math.min(100, lo + adj), mode + ':' + seed + ' ' + key + ' の天井 ' + c + ' が下限 ' + (lo + adj) + ' を下回る（' + style + '・' + st.boxer.growthType + '・天才 ' + st.boxer.genius + '）');
        assert.ok(c <= Math.max(Math.min(100, hi + adj), st.abilities[key]), mode + ':' + seed + ' ' + key + ' の天井 ' + c + ' が上限 ' + (hi + adj) + ' を超える');
        assert.ok(c >= st.abilities[key], mode + ':' + seed + ' ' + key + ' の天井が初期の能力を下回る');
        const grade = GRADE[style][key];
        if (grade === 'strong') {
          strong += c;
          ns += 1;
        }
        if (grade === 'weak' || grade === 'weakish') {
          weak += c;
          nw += 1;
        }
      }
      gap[mode].push(strong / ns - weak / nw);
      n += 1;
    }
  }
  assert.strictEqual(n, 1200);
  // 得意と苦手（寄り）の差が、平均で15以上ある（どのタイプも最後がオールAになる形をなくす。D-142 (2)）
  for (const mode of MODES) {
    const mean = gap[mode].reduce((a, b) => a + b, 0) / gap[mode].length;
    assert.ok(mean >= 15, mode + ' の得意と苦手の天井の差の平均が小さい: ' + mean);
  }
});

test('(2) 通常の天井は接待より高い（通常は +2、接待は −4）。同じシードのスタイル・成長型・天才型でなく、平均で比べる', () => {
  const mean = (mode) => {
    let sum = 0;
    let n = 0;
    for (let seed = SEEDS_FROM; seed <= SEEDS_FROM + 399; seed += 1) {
      const st = create(seed, mode, STYLES[seed % 3]);
      for (const key of KEYS) {
        sum += st.boxer.ceilings[key];
        n += 1;
      }
    }
    return sum / n;
  };
  const d = mean('normal') - mean('veryEasy');
  assert.ok(d > 4 && d < 10, '通常と接待の天井の平均の差は +6 前後（+2 と −4、天才型の +5 のぶんを入れて）: ' + d);
});

test('(2) 天井は一生変わらない（素の天井。才を覚えても state の値は動かない）。能力は天井（才込み）を超えず、天井に着いても減らない', () => {
  for (const s of collect().steps) {
    if (!s.before.boxer || !s.before.boxer.ceilings) continue;
    assert.strictEqual(J(s.out.state.boxer.ceilings), J(s.before.boxer.ceilings), s.where + ' 天井が動いた');
  }
});

// ---------------------------------------------------------------------------
// 3. リールの MAX・あふれ・下限
// ---------------------------------------------------------------------------
test('(3) MAX：スピンの前に天井に着いていたリールは伸び0・atCeiling。スピンのあとの能力は、どれも天井（才込み）を超えない', () => {
  let seen = 0;
  let max = 0;
  for (const s of collect().steps) {
    if (s.action.type !== 'spin') continue;
    const reels = s.out.events.filter((e) => e.type === 'reelStopped');
    if (!reels.length) continue;
    if (s.out.events.some((e) => e.type === 'perkGained' || e.type === 'perkOvercome')) continue; // 才を覚えた期は天井が途中で動く
    for (const r of reels) {
      const c = core.ceilingSpec(Dopa, s.before, r.ability);
      const was = s.before.abilities[r.ability];
      assert.strictEqual(r.atCeiling, was >= c - 1e-9, s.where + ' ' + r.ability + ' の atCeiling（前 ' + was + ' / 天井 ' + c + '）');
      if (r.atCeiling) {
        assert.strictEqual(r.growth, 0, s.where + ' ' + r.ability + ' が MAX なのに伸びた');
        max += 1;
      }
      seen += 1;
    }
    if (s.out.state.abilities) for (const key of KEYS) assert.ok(s.out.state.abilities[key] <= core.ceilingSpec(Dopa, s.out.state, key) + 1e-9, s.where + ' ' + key + ' が天井を超えた');
  }
  assert.ok(seen > 5000 && max > 100, seen + ' / ' + max);
});

test('(3) あふれ：MAX のリールの伸びの0.5が、7本のリールのあと、天井に着いていない能力のうち天井までの残りがいちばん大きい能力へ回る。伸びなしの役・行き先がない（全部が天井）ときは回さない', () => {
  let seen = 0;
  let nobody = 0;
  let none = 0;
  let zeroOverflow = 0;
  const miss = [];
  for (const s of collect().steps) {
    if (s.action.type !== 'spin') continue;
    const reels = s.out.events.filter((e) => e.type === 'reelStopped');
    if (!reels.some((r) => r.atCeiling)) continue;
    if (s.out.events.some((e) => e.type === 'perkGained' || e.type === 'perkOvercome')) continue;
    // 7本のリールのあとの残り：天井 − （スピンの前の能力 ＋ そのリールの伸び）。リールの伸びは小数2桁に丸めてあるので、0.03 以内は同じ残りとみなす
    const room = {};
    for (const key of KEYS) {
      const g = reels.find((r) => r.ability === key).growth;
      const c = core.ceilingSpec(Dopa, s.before, key);
      room[key] = c - Math.min(c, s.before.abilities[key] + g);
    }
    // MAX のリールが2本以上あるときは、上から順に回すので、先に回した量のぶん行き先の残りが減ってから、次の行き先を決める
    for (const r of reels.filter((x) => x.atCeiling)) {
      const top = Math.max(...KEYS.map((k) => room[k]));
      const best = KEYS.filter((k) => room[k] >= top - 0.03);
      if (r.tier === 'none') {
        assert.strictEqual(r.overflow, null, s.where + ' 伸びなしの役のリールにあふれ');
        none += 1;
        continue;
      }
      if (top < 0.03) {
        // 全部の能力が（ほぼ）天井：回す先がない。残りがごくわずか（小数2桁の丸めの内）あるときは、その残りの分だけ回ってよい
        if (r.overflow !== null && r.overflow.amount > top + 0.03) miss.push(s.where + ' 回す先がないのにあふれ ' + J(r.overflow));
        nobody += 1;
        continue;
      }
      if (r.overflow === null) {
        miss.push(s.where + ' ' + r.ability + '(' + r.tier + ') のあふれがない（残り最大 ' + top.toFixed(2) + '）');
        continue;
      }
      seen += 1;
      assert.ok(r.overflow.amount >= 0, s.where + ' あふれの量が負');
      if (r.overflow.amount === 0) zeroOverflow += 1;
      if (!best.includes(r.overflow.to)) miss.push(s.where + ' あふれの行き先 ' + r.overflow.to + '（残り最大は ' + best.join('・') + '）');
      room[r.overflow.to] = Math.max(0, room[r.overflow.to] - r.overflow.amount);
    }
  }
  assert.ok(seen > 1000 && nobody > 100 && none > 100, seen + ' / ' + nobody + ' / ' + none);
  assert.strictEqual(miss.length, 0, 'あふれの行き先・有無が食い違った: ' + miss.length + ' 件。例 ' + miss.slice(0, 3).join(' | '));
  // 量が0のあふれ（行き先の残りがほとんどなく、天井で切れた）は、画面が「+0」と出さないよう、少ないことだけ確かめる（回11 の所見：軽い）
  assert.ok(zeroOverflow / seen < 0.01, '量0のあふれが多い: ' + zeroOverflow + '/' + seen);
});

test('(3) 特大以上の当たりは、天井の手前なら最低 +1（特大）・+2（超特大）・+3（ドパ級）の伸びがある。天井で切れる分は切れる', () => {
  const floor = { huge: 1, superHuge: 2, dopa: 3 };
  let seen = 0;
  let flooredEvents = 0;
  for (const s of collect().steps) {
    if (s.action.type !== 'spin') continue;
    if (s.out.events.some((e) => e.type === 'perkGained' || e.type === 'perkOvercome')) continue;
    for (const r of s.out.events.filter((e) => e.type === 'reelStopped')) {
      if (!(r.tier in floor)) continue;
      const c = core.ceilingSpec(Dopa, s.before, r.ability);
      const room = c - s.before.abilities[r.ability];
      const want = Math.min(floor[r.tier], Math.max(0, room));
      assert.ok(r.growth >= want - 0.011, s.where + ' ' + r.ability + ' ' + r.tier + ' の伸び ' + r.growth + '（下限 ' + want + '、残り ' + room.toFixed(2) + '）');
      if (r.floored) flooredEvents += 1;
      seen += 1;
    }
  }
  assert.ok(seen > 500, String(seen));
  assert.ok(flooredEvents > 5, '下限が効いた当たりが少ない: ' + flooredEvents);
});

test('(3) 伸びのないリール（役は「伸びなし」でないのに伸びが0でMAXでもない）は少ない。後半に +0 を出し続けない（レビュー 2-2）', () => {
  let reels = 0;
  let zero = 0;
  let lateReels = 0;
  let lateZero = 0;
  for (const s of collect().steps) {
    if (s.action.type !== 'spin' || s.mode !== 'veryEasy') continue;
    for (const r of s.out.events.filter((e) => e.type === 'reelStopped')) {
      if (r.tier === 'none') continue;
      const isZero = r.growth <= 0 && !r.atCeiling && !r.overflow;
      reels += 1;
      if (isZero) zero += 1;
      if (s.before.term >= 20) {
        lateReels += 1;
        if (isZero) lateZero += 1;
      }
    }
  }
  assert.ok(reels > 5000 && lateReels > 1000, reels + '/' + lateReels);
  assert.ok(zero / reels <= 0.05, '伸び0のリールが多い: ' + zero / reels);
  assert.ok(lateZero / lateReels <= 0.08, '後半（20期以降）の伸び0のリールが多い: ' + lateZero / lateReels);
});

// ---------------------------------------------------------------------------
// 4. 先輩の上限なし
// ---------------------------------------------------------------------------
test('(4) 先輩の上限なし：Sランク3人・同じスタイル・近い階級で、成長ボーナスの合計 +22.5%、試合力の上がり +4.5（前の上限 +15%・+3 を超える）', () => {
  const pool = core.buildPool(Dopa);
  const style = 'boxer';
  // 階級は、自分が選んだ階級に先輩の記録を合わせる（階級選択の局面まで進めてから、先輩の記録を作る）
  let st = Dopa.engine.create({ seed: 77, mode: 'normal', saved: pool });
  st = Dopa.engine.apply(st, { type: 'chooseMode', mode: 'normal' }).state;
  st = Dopa.engine.apply(st, { type: 'createBoxer', name: '検', style }).state;
  while (st.phase !== 'seniors') {
    const acts = Dopa.engine.actions(st).filter((a) => a.type !== 'back');
    st = Dopa.engine.apply(st, acts[0]).state;
  }
  const own = { style: st.boxer.style, weightClass: st.boxer.weightClass };
  const crafted = pool.slice(0, 3).map((r, i) => Object.assign(JSON.parse(J(r)), { id: 'qa-senior-' + i, rank: 'S', style: own.style, weightClass: own.weightClass, perks: [] }));
  // 同じ状態で、先輩の候補だけ差し替えて選ぶ
  const st2 = Dopa.engine.create({ seed: 77, mode: 'normal', saved: crafted });
  let s2 = Dopa.engine.apply(st2, { type: 'chooseMode', mode: 'normal' }).state;
  s2 = Dopa.engine.apply(s2, { type: 'createBoxer', name: '検', style }).state;
  while (s2.phase !== 'seniors') {
    const acts = Dopa.engine.actions(s2).filter((a) => a.type !== 'back');
    s2 = Dopa.engine.apply(s2, acts[0]).state;
  }
  const picked = Dopa.engine.apply(s2, { type: 'chooseSeniors', ids: crafted.map((r) => r.id) });
  assert.ok(!picked.events.some((e) => e.type === 'rejected'), '先輩を3人選べない');
  assert.strictEqual(picked.state.seniors.length, 3);
  assert.ok(Math.abs(picked.state.seniorBonus - 0.225) < 1e-9, '3人の合計が +22.5% でない: ' + picked.state.seniorBonus);
  assert.ok(Dopa.engine.view(picked.state).seniorBonus > 0.15, 'view.seniorBonus が前の上限で止まっている');
  // 試合力の上がり：合計% × 0.2。+22.5% で +4.5（前の上限は +3）。練習の画面の対戦カードで、先輩を外した同じ状態と比べる
  let st3 = picked.state;
  let guard = 0;
  let before = null;
  while (st3.phase !== 'result' && guard++ < 400) {
    if (st3.phase === 'term' && st3.career.classKey !== 'highschool') {
      const v = Dopa.engine.view(st3);
      if (v.nextFight && v.nextFight.card) {
        before = { st: st3, v };
        break;
      }
    }
    const acts = Dopa.engine.actions(st3).filter((a) => a.type !== 'back' && a.type !== 'quit');
    const a = st3.phase === 'advice' ? { type: 'answer', yes: true } : acts[0];
    st3 = Dopa.engine.apply(st3, a).state;
  }
  assert.ok(before, 'プロの次の試合の対戦カードに着かない');
  const without = JSON.parse(J(before.st));
  without.seniorBonus = 0;
  const vWithout = Dopa.engine.view(without);
  const diff = before.v.nextFight.card.own.power - vWithout.nextFight.card.own.power;
  // 先輩ありの state は seniorBonus 22.5%。自分の試合力が +4.5（四捨五入のぶん ±1）。「上限 +3」で止まっていたら 3 になる
  assert.ok(diff >= 4 && diff <= 5.01, '先輩 +22.5% の試合力の上がり: ' + diff);
});

// ---------------------------------------------------------------------------
// 5. 必殺技の覚え方
// ---------------------------------------------------------------------------
const SKILL = Object.fromEntries(config.skills.map((s) => [s.key, s]));

test('(5) 必殺技：1人3つまで、系統ごとに1つ（攻撃・守り・メンタル）。覚えた技は消えず、替わるのは「超」に上がるときだけ（元の技の置き換え）', () => {
  let gained = 0;
  let upgrades = 0;
  for (const s of collect().steps) {
    const after = s.out.state.boxer && s.out.state.boxer.skills;
    const prev = (s.before.boxer && s.before.boxer.skills) || [];
    if (!after) continue;
    assert.ok(after.length <= 3, s.where + ' 技が ' + after.length + ' 個');
    const lines = after.map((k) => SKILL[k].line);
    assert.strictEqual(new Set(lines).size, lines.length, s.where + ' 同じ系統が2つ ' + after.join(','));
    const events = s.out.events.filter((e) => e.type === 'skillGained');
    for (const k of prev) {
      if (after.includes(k)) continue;
      // 消えたのは「超」に上がったときだけ
      const up = events.find((e) => e.from === k);
      assert.ok(up && SKILL[up.skill].upgradeOf === k, s.where + ' 技 ' + k + ' が消えた');
    }
    for (const e of events) {
      gained += 1;
      assert.ok(after.includes(e.skill), s.where + ' 覚えた技が持ち物にない');
      if (e.from) {
        upgrades += 1;
        assert.strictEqual(SKILL[e.skill].upgradeOf, e.from, s.where);
      } else assert.ok(!prev.includes(e.skill), s.where + ' 持っている技をまた覚えた');
    }
  }
  assert.ok(gained > 100 && upgrades > 3, gained + ' / ' + upgrades);
});

test('(5) 必殺技を覚えるのは、プロの期の終わりだけ（高校では覚えない）。ドクターストップの期には出ない。元の能力が下限以上のときだけ（攻撃・守り）', () => {
  let attackGuard = 0;
  for (const s of collect().steps) {
    const events = s.out.events.filter((e) => e.type === 'skillGained');
    if (!events.length) continue;
    assert.strictEqual(s.action.type, 'spin', s.where);
    assert.notStrictEqual(s.before.career.classKey, 'highschool', s.where + ' 高校で技を覚えた');
    assert.ok(!s.out.events.some((e) => e.type === 'injury' && e.severity === 'severe'), s.where + ' ドクターストップの期に技');
    for (const e of events) {
      const def = SKILL[e.skill];
      if (def.learn.abilities) {
        const v = Math.min(...def.learn.abilities.map((k) => s.out.state.abilities[k]));
        assert.ok(v >= def.learn.min - 1.01, s.where + ' ' + e.skill + ' を能力 ' + v + '（下限 ' + def.learn.min + '）で覚えた');
        attackGuard += 1;
      }
    }
  }
  assert.ok(attackGuard > 50, String(attackGuard));
});

test('(5) メンタルの技は出来事のあった期だけ：上り調子＝連勝、不死鳥＝KO負けの次の試合に勝った、背水の陣＝引退勧告を断った', () => {
  const seen = { rising: 0, phoenix: 0, lastStand: 0 };
  for (const s of collect().steps) {
    for (const e of s.out.events.filter((x) => x.type === 'skillGained' && SKILL[x.skill].line === 'mental')) {
      const result = s.out.events.find((x) => x.type === 'fightResult' && x.result);
      if (e.skill === 'rising') {
        assert.ok(result && ['koWin', 'tkoWin', 'decisionWin'].includes(result.result), s.where + ' 連勝の期に勝っていない');
        assert.ok(s.out.state.career.streak >= config.skillLearn.streakAt, s.where + ' 連勝が足りない ' + s.out.state.career.streak);
      }
      if (e.skill === 'phoenix') {
        const last = s.before.career.lastResults[s.before.career.lastResults.length - 1];
        assert.ok(['koLoss', 'tkoLoss'].includes(last), s.where + ' 前の試合が KO 負けでない: ' + last);
        assert.ok(result && ['koWin', 'tkoWin', 'decisionWin'].includes(result.result), s.where + ' 勝っていない');
      }
      if (e.skill === 'lastStand') assert.ok(s.out.state.career.refusals >= 1, s.where + ' 勧告を断っていない');
      seen[e.skill] += 1;
    }
  }
  assert.ok(seen.rising > 10 && seen.phoenix > 0, J(seen));
});

test('(5) 技を覚える抽選は別の流れ：覚える率を0にしても、スピンのあとの本の乱数の位置は同じで、skillGained のほかのイベントも同じ', () => {
  const noLearn = loadEngine();
  for (const k of Object.keys(noLearn.config.skillLearn.lineRates)) noLearn.config.skillLearn.lineRates[k] = 0;
  let checked = 0;
  let different = 0;
  for (const s of collect().steps) {
    if (s.action.type !== 'spin' || s.before.career.classKey === 'highschool') continue;
    if (checked >= 150) break;
    const alt = noLearn.engine.apply(JSON.parse(J(s.before)), s.action);
    assert.strictEqual(alt.state.rng, s.out.state.rng, s.where + ' 覚える抽選で本の乱数が動いた');
    const strip = (events) => J(events.filter((e) => e.type !== 'skillGained'));
    assert.strictEqual(strip(alt.events), strip(s.out.events), s.where + ' 技の抽選のほかのイベントが違う');
    if (s.out.events.some((e) => e.type === 'skillGained')) different += 1;
    checked += 1;
  }
  assert.strictEqual(checked, 150);
  assert.ok(different > 3, '技を覚えた手を含めて確かめられていない: ' + different);
});

test('(5) 引退時の技の数（接待で中央値2以上・通常で1以上、3つ持ちは25%以下、0個は接待で10%以下〔プロの試合5以上の人の中〕）を、独立に測る（sim.mjs と同じ前提：勧告は受ける・勇退できるなら勇退する）', () => {
  const sum = { normal: [], veryEasy: [] };
  const pro5 = { normal: [], veryEasy: [] };
  for (const mode of MODES) {
    for (let seed = SEEDS_FROM; seed <= SEEDS_FROM + 249; seed += 1) {
      const st = playGame(Dopa, seed, mode, null, { decide: simLike });
      const n = (st.boxer.skills || []).length;
      sum[mode].push(n);
      if (st.career.record.fights >= 5) pro5[mode].push(n);
    }
  }
  const median = (a) => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
  const share = (a, pred) => a.filter(pred).length / a.length;
  assert.ok(median(sum.veryEasy) >= 2, '接待の中央値 ' + median(sum.veryEasy));
  assert.ok(median(sum.normal) >= 1, '通常の中央値 ' + median(sum.normal));
  // 標本が250人なので、25% の線には ±3 ポイントの余裕を見る（sim.mjs の I22 は4000人で 22〜23%）
  for (const mode of MODES) assert.ok(share(sum[mode], (n) => n === 3) <= 0.28, mode + ' の3つ持ち ' + share(sum[mode], (n) => n === 3));
  assert.ok(share(pro5.veryEasy, (n) => n === 0) <= 0.1, '接待の0個 ' + share(pro5.veryEasy, (n) => n === 0));
  // 接待のほうが覚えやすい（接待は育ち方・キャリアの長さが違う）
  const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  assert.ok(mean(sum.veryEasy) > mean(sum.normal), '接待のほうが技が多いはず: ' + mean(sum.veryEasy) + ' / ' + mean(sum.normal));
});

// ---------------------------------------------------------------------------
// 6. 相手を前に決める・埋もれ
// ---------------------------------------------------------------------------
test('(6) 予告の相手は試合の相手と同じ（名前・スタイル・戦力）で、view を何回見ても変わらない。本の乱数の位置を変えても引き直されない', () => {
  let checked = 0;
  for (const s of collect().steps) {
    if (s.action.type !== 'spin' || s.before.phase !== 'term') continue;
    const started = s.out.events.find((e) => e.type === 'fightStarted' && e.gauges);
    if (!started) continue;
    const v1 = Dopa.engine.view(s.before);
    const v2 = Dopa.engine.view(s.before);
    assert.strictEqual(J(v1.nextFight), J(v2.nextFight), s.where + ' view のたびに予告が変わる');
    assert.strictEqual(v1.nextFight.opponent.name, started.opponent.name, s.where);
    assert.strictEqual(v1.nextFight.opponent.style, started.opponent.style, s.where);
    assert.strictEqual(v1.nextFight.card.opponent.power, started.card.opponent.power, s.where + ' 予告と本番の相手の戦力');
    assert.strictEqual(J(v1.nextFight.card.opponent.bars), J(started.card.opponent.bars), s.where + ' 予告と本番の相手の棒');
    // 本の乱数の位置を変えて回しても、相手は同じ（その場で引き直していない）
    for (const delta of [1, 12345]) {
      const moved = JSON.parse(J(s.before));
      moved.rng = (moved.rng + delta) >>> 0;
      const alt = Dopa.engine.apply(moved, s.action);
      const altStarted = alt.events.find((e) => e.type === 'fightStarted' && e.gauges);
      if (!altStarted) continue; // 乱数が変わって怪我などで試合がなくなった場合は数えない
      assert.strictEqual(altStarted.opponent.name, started.opponent.name, s.where + ' 乱数の位置を変えたら相手が変わった');
      assert.strictEqual(altStarted.card.opponent.power, started.card.opponent.power, s.where + ' 乱数の位置を変えたら相手の戦力が変わった');
    }
    checked += 1;
    if (checked >= 120) break;
  }
  assert.strictEqual(checked, 120);
});

test('(6) 埋もれの試合なしは前の期に決まっている：予告（view.condition.noFight が buried）があれば、nextFight は null でスピンの結果も buried。25% 前後', () => {
  let buriedTerms = 0;
  let announced = 0;
  for (const s of collect().steps.concat(collectRich())) {
    if (s.action.type !== 'spin' || s.before.phase !== 'term') continue;
    if (s.before.career.classKey === 'highschool' || s.before.gym.rank !== 'buried') continue;
    assert.strictEqual(s.before.gym.key, 'rich', s.where + ' 金満ジムでないのに埋もれ（D-195 (1)）');
    const v = Dopa.engine.view(s.before);
    const result = s.out.events.find((e) => e.type === 'fightResult' && e.result === 'noFight');
    if (v.condition.noFight === 'buried') {
      announced += 1;
      assert.strictEqual(v.nextFight, null, s.where + ' 埋もれの試合なしの期に予告がある');
      assert.ok(result && result.reason === 'buried', s.where + ' 予告したのに試合がある');
    } else if (v.nextFight) {
      assert.ok(s.out.events.some((e) => e.type === 'fightStarted'), s.where + ' 予告が出たのに試合がない');
    }
    if (!v.condition.noFight || v.condition.noFight === 'buried') buriedTerms += 1;
  }
  assert.ok(buriedTerms > 400, '埋もれの期が少ない: ' + buriedTerms);
  const rate = announced / buriedTerms;
  assert.ok(rate > 0.15 && rate < 0.35, '埋もれの試合なしの割合は25%前後（D-144 (12)）: ' + rate + ' (' + announced + '/' + buriedTerms + ')');
});

// ---------------------------------------------------------------------------
// 7. 再起戦
// ---------------------------------------------------------------------------
test('(7) 再起戦：王座戦（挑戦）に負けたら、プロの試合に勝つまで挑戦の声がかからない（goal.comeback が出る）。引き分けでは始まらない', () => {
  const titleKinds = config.career.titles.map((t) => t.fight);
  let starts = 0;
  let quiet = 0;
  let resumed = 0;
  let comebackShown = 0;
  const byPlay = {};
  for (const s of collect().steps) (byPlay[s.mode + ':' + s.seed] = byPlay[s.mode + ':' + s.seed] || []).push(s);
  for (const steps of Object.values(byPlay)) {
    let waiting = false; // 再起戦のあいだ
    for (const s of steps) {
      // 再起戦のあいだ（前の手までに負けて、まだ勝っていない）の練習の画面は、view.goal.comeback が出ている。王座を持っていない期
      if (waiting && s.before.phase === 'term' && s.before.career.classKey !== 'highschool' && !s.before.career.title) {
        const v = Dopa.engine.view(s.before);
        assert.ok(v.goal && v.goal.comeback && v.goal.comeback.left >= 1, s.where + ' 再起戦なのに goal.comeback がない');
        comebackShown += 1;
      }
      const started = s.out.events.find((e) => e.type === 'fightStarted' && e.gauges);
      const result = s.out.events.find((e) => e.type === 'fightResult' && e.result && e.result !== 'noFight');
      const offered = s.out.events.some((e) => e.type === 'challengeOffered');
      if (started && result) {
        const out = ['koWin', 'tkoWin', 'decisionWin'].includes(result.result) ? 'win' : result.result === 'draw' ? 'draw' : 'loss';
        if (titleKinds.includes(started.kind) && out === 'loss') {
          waiting = true;
          starts += 1;
        } else if (waiting && out === 'win') {
          waiting = false; // この期の終わりからは、挑戦の声がかかってよい
          resumed += 1;
        }
        if (waiting && !(titleKinds.includes(started.kind) && out === 'loss')) {
          // 負けのあとの期（まだ勝っていない）に、挑戦の声はかからない
          assert.ok(!offered, s.where + ' 再起戦のあいだに挑戦の声');
          quiet += 1;
        }
      }
      if (waiting && offered && !(started && result)) assert.fail(s.where + ' 再起戦のあいだに挑戦の声');
    }
  }
  assert.ok(starts > 10 && quiet > 5 && resumed > 5 && comebackShown > 5, J({ starts, quiet, resumed, comebackShown }));
});

// ---------------------------------------------------------------------------
// 8. 下馬評に技
// ---------------------------------------------------------------------------
const withSkills = (st, skills) => {
  const copy = JSON.parse(J(st));
  copy.boxer.skills = skills;
  return copy;
};

test('(8) 下馬評に技：必殺技の数だけ対戦カードの下馬評が上がる。戦力の数・3本の棒・相手は変わらない（D-149 (2)・D-150）', () => {
  let checked = 0;
  for (const s of collect().steps) {
    if (s.action.type !== 'spin' || s.before.phase !== 'term') continue;
    const base = Dopa.engine.view(withSkills(s.before, [])).nextFight;
    if (!base || !base.card) continue;
    const one = Dopa.engine.view(withSkills(s.before, ['rapid'])).nextFight;
    const three = Dopa.engine.view(withSkills(s.before, ['rapid', 'ironWall', 'rising'])).nextFight;
    for (const v of [one, three]) {
      assert.strictEqual(J(v.card.own), J(base.card.own), s.where + ' 技で戦力の数が動いた');
      assert.strictEqual(J(v.card.opponent), J(base.card.opponent), s.where);
    }
    assert.ok(one.card.odds.chance >= base.card.odds.chance && three.card.odds.chance >= one.card.odds.chance, s.where);
    if (base.card.odds.chance > 0.05 && base.card.odds.chance < 0.9) {
      assert.ok(one.card.odds.chance > base.card.odds.chance, s.where + ' 技1つで下馬評が上がらない');
      assert.ok(three.card.odds.chance > one.card.odds.chance + 0.01, s.where + ' 技3つで下馬評が上がらない');
      checked += 1;
    }
    if (checked >= 40) break;
  }
  assert.ok(checked >= 40, String(checked));
});

test('(8) 下馬評に技：王者の選択の chance は odds.chance と同じで技の数だけ上がる。挑戦の声の odds も上がる。勧告の見込み・警告は技で動かない（D-150・D-151 (1)）', () => {
  let titleChecked = 0;
  let adviceChecked = 0;
  let promoteChecked = 0;
  let dangerChecked = 0;
  for (const s of collect().steps) {
    const ph = s.before.phase;
    if (ph === 'titleChoice') {
      const a = Dopa.engine.view(withSkills(s.before, [])).choices;
      const b = Dopa.engine.view(withSkills(s.before, ['rapid', 'ironWall', 'rising'])).choices;
      for (const key of ['defend', 'moveUp']) {
        const x = a.find((c) => c.key === key);
        const y = b.find((c) => c.key === key);
        if (!x || !y) continue;
        assert.strictEqual(y.chance, y.odds.chance, s.where + ' E1 の chance と odds.chance が違う');
        assert.strictEqual(x.chance, x.odds.chance, s.where);
        assert.ok(y.chance >= x.chance, s.where + ' 技で目安が下がった');
        if (x.chance > 0.05 && x.chance < 0.85) assert.ok(y.chance > x.chance, s.where + ' ' + key + ' 技3つで目安が上がらない');
        titleChecked += 1;
      }
    }
    if (ph === 'advice') {
      const a = Dopa.engine.view(withSkills(s.before, [])).current;
      const b = Dopa.engine.view(withSkills(s.before, ['rapid', 'ironWall', 'rising'])).current;
      assert.strictEqual(a.chance, b.chance, s.where + ' 勧告の見込みが技で動いた');
      adviceChecked += 1;
    }
    if (ph === 'promote') {
      const a = Dopa.engine.view(withSkills(s.before, [])).current;
      const b = Dopa.engine.view(withSkills(s.before, ['rapid', 'ironWall', 'rising'])).current;
      if (a.odds && b.odds) {
        assert.ok(b.odds.chance >= a.odds.chance, s.where);
        if (a.odds.chance > 0.05 && a.odds.chance < 0.85) assert.ok(b.odds.chance > a.odds.chance, s.where + ' 挑戦の声の下馬評が技で上がらない');
        promoteChecked += 1;
      }
    }
    if (ph === 'term' && s.before.career && dangerChecked < 200) {
      const a = Dopa.engine.view(withSkills(s.before, []));
      const b = Dopa.engine.view(withSkills(s.before, ['rapid', 'ironWall', 'rising']));
      assert.strictEqual(J(a.danger), J(b.danger), s.where + ' 警告が技で動いた');
      dangerChecked += 1;
    }
  }
  assert.ok(titleChecked > 20 && adviceChecked > 10 && promoteChecked > 5 && dangerChecked >= 200, J({ titleChecked, adviceChecked, promoteChecked, dangerChecked }));
});

// ---------------------------------------------------------------------------
// 9. 警告の整理
// ---------------------------------------------------------------------------
test('(9) 警告：hopeless は王座戦が決まった期・2連勝以上・プロの最初の4期には出ない。declining は前の期に劣化で能力が実際に下がったときだけ', () => {
  let hopeless = 0;
  let declining = 0;
  const proStart = {};
  for (const s of collect().steps) {
    const key = s.mode + ':' + s.seed;
    if (s.before.career && s.before.career.classKey !== 'highschool' && proStart[key] === undefined) proStart[key] = s.before.term;
    if (s.before.phase !== 'term' || !s.before.career || s.before.career.classKey === 'highschool') continue;
    const v = Dopa.engine.view(s.before);
    if (!v.danger) continue;
    for (const item of v.danger.items) {
      if (item.key === 'hopeless') {
        hopeless += 1;
        assert.ok(!s.before.career.nextFight, s.where + ' 王座戦が決まった期に hopeless');
        assert.ok(s.before.career.streak < 2, s.where + ' 2連勝以上の期に hopeless');
        assert.ok(s.before.career.lowHopeTerms >= 2, s.where + ' 見込みが細い期が2期続いていないのに hopeless');
        // プロの最初の4期（いまの期を含めて数える。企画書の「プロの最初の4期には出さない」）には出ない：5期目から
        assert.ok(s.before.term - proStart[key] + 1 >= 5, s.where + ' プロの最初の4期のうちに hopeless（プロ ' + (s.before.term - proStart[key] + 1) + ' 期目）');
      }
    }
  }
  // declining：前の期に劣化で能力が実際に下がったときだけ。劣化は26歳（接待30歳）から。勧告を受けるとその前に引退するので、
  // 勧告を断って続ける遊び方で、劣化の期まで進める
  const refuseAll = (st) => (st.phase === 'advice' ? { type: 'answer', yes: false } : null);
  for (const mode of MODES) {
    for (let seed = SEEDS_FROM; seed <= SEEDS_TO; seed += 1) {
      let lastDeclined = false;
      playGame(
        Dopa,
        seed,
        mode,
        (before, action, out) => {
          if (before.phase === 'term' && before.career && before.career.classKey !== 'highschool') {
            const v = Dopa.engine.view(before);
            if (v.danger && v.danger.items.some((i) => i.key === 'declining')) {
              declining += 1;
              assert.ok(lastDeclined, mode + ':' + seed + ' term=' + before.term + ' 前の期に劣化がないのに declining');
            }
          }
          if (action.type === 'spin') lastDeclined = out.events.some((e) => e.type === 'declined');
        },
        { decide: refuseAll }
      );
    }
  }
  assert.ok(hopeless > 30, 'hopeless が出た場面が少ない: ' + hopeless);
  assert.ok(declining >= 5, 'declining が出た場面が少ない: ' + declining);
});

test('(9) 警告の頻度（I21 を独立に測る）：練習の帯に注意かピンチが出る期はモードごとに25%前後以下。王座戦が決まった期に「見込みが細い」は出ない', () => {
  // sim.mjs と同じ前提：先輩なし・勧告は受ける・王座を獲ったら防衛を続け、勇退できるなら勇退する・移籍しない。
  // 標本が約3000期（150人）なので、25% の線には +2 ポイントの余裕を見る。遊び方で大きく動く（勇退せず防衛を続ける・勧告を断る遊び方では
  // 27〜31%）ことは回11 の所見として報告する
  const per = { normal: { terms: 0, flagged: 0, thin: 0 }, veryEasy: { terms: 0, flagged: 0, thin: 0 } };
  const decide = simLike;
  for (const mode of MODES) {
    for (let seed = SEEDS_FROM; seed <= SEEDS_TO; seed += 1) {
      playGame(
        Dopa,
        seed,
        mode,
        (before) => {
          if (before.phase !== 'term' || !before.career) return;
          const v = Dopa.engine.view(before);
          if (!v.danger) return;
          per[mode].terms += 1;
          if (v.danger.items.length) per[mode].flagged += 1;
          if (before.career.nextFight && v.danger.items.some((i) => i.key === 'hopeless')) per[mode].thin += 1;
        },
        { decide }
      );
    }
  }
  for (const mode of MODES) {
    assert.ok(per[mode].terms > 2000, mode + ' の期が少ない: ' + per[mode].terms);
    assert.ok(per[mode].flagged / per[mode].terms <= 0.27, mode + ' の警告の期の割合: ' + per[mode].flagged / per[mode].terms);
    assert.strictEqual(per[mode].thin, 0, mode + ' の王座戦が決まった期に見込みが細い');
  }
});

// ---------------------------------------------------------------------------
// 10. 乱数の引き方が config の値によらない（指紋の取り直しの決まり d）
// ---------------------------------------------------------------------------
test('(10) 本の乱数から引く数は config の値によらない：技の覚える率・下馬評の係数・天井の別の流れの salt を変えても、作成とスピンのあとの乱数の位置が同じ', () => {
  const alt = loadEngine();
  alt.config.ceilings.salt = (alt.config.ceilings.salt + 12345) >>> 0;
  alt.config.fight.oddsPerSkill = 3;
  alt.config.skillLearn.salt = (alt.config.skillLearn.salt + 777) >>> 0;
  for (const k of Object.keys(alt.config.skillLearn.lineRates)) alt.config.skillLearn.lineRates[k] = 1;
  // 作成：天井の流れを変えても、作成の結果（体格・初期能力・成長型・天才型・特殊能力・id）と乱数の位置は同じで、天井だけが変わる
  let ceilingDiffers = 0;
  for (let seed = SEEDS_FROM; seed < SEEDS_FROM + 20; seed += 1) {
    const a = create(seed, 'normal', STYLES[seed % 3]);
    let b = alt.engine.create({ seed, mode: 'normal' });
    b = alt.engine.apply(b, { type: 'chooseMode', mode: 'normal' }).state;
    b = alt.engine.apply(b, { type: 'createBoxer', name: '検', style: STYLES[seed % 3] }).state;
    assert.strictEqual(b.rng, a.rng, seed + ' 天井の流れで本の乱数が動いた');
    assert.strictEqual(J(b.abilities), J(a.abilities), seed + ' 初期能力が変わった');
    assert.strictEqual(b.boxer.growthType, a.boxer.growthType);
    assert.strictEqual(b.boxer.genius, a.boxer.genius);
    if (J(b.boxer.ceilings) !== J(a.boxer.ceilings)) ceilingDiffers += 1;
  }
  assert.ok(ceilingDiffers >= 18, '天井の流れが salt で変わっていない: ' + ceilingDiffers);
  // スピン：技の覚える抽選が毎回当たる値でも、スピンのあとの本の乱数の位置は同じ
  let spins = 0;
  for (const s of collect().steps) {
    if (s.action.type !== 'spin' || s.before.career.classKey === 'highschool') continue;
    if (spins >= 100) break;
    const out = alt.engine.apply(JSON.parse(J(s.before)), s.action);
    assert.strictEqual(out.state.rng, s.out.state.rng, s.where + ' 技・下馬評の値で本の乱数が動いた');
    spins += 1;
  }
  assert.strictEqual(spins, 100);
});
