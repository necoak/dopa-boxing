'use strict';
// 規則ごとのテスト（T-102〜T-115）。
// 企画書 docs/game-design.md の節ごとに、計算が表どおりになっているかを確かめる。

const test = require('node:test');
const assert = require('node:assert');
const { loadEngine } = require('../helpers/engine.js');

const Dopa = loadEngine();
const config = Dopa.config;
const mode = (key) => Dopa.util.find(config.modes, key);

// エンジンは vm の別の realm で動くので、そこで作られた配列やオブジェクトは
// プロトタイプが違う。assert.deepStrictEqual にかける前に、こちらの世界へ写す
// （tests/helpers/engine.js の loadConfig と同じ理由）
const plain = (value) => structuredClone(value);

// ---------------------------------------------------------------------------
// util（ランクと総合）
// ---------------------------------------------------------------------------
test('ランクは企画書「能力値システム」の表どおりに出る', () => {
  const pairs = [
    [0, 'G'], [19, 'G'], [20, 'F'], [29, 'F'], [30, 'E'], [39, 'E'],
    [40, 'D'], [49, 'D'], [50, 'C'], [59, 'C'], [60, 'B'], [69, 'B'],
    [70, 'A'], [79, 'A'], [80, 'S'], [100, 'S'],
  ];
  for (const [value, rank] of pairs) assert.strictEqual(Dopa.util.rankOf(value), rank, value + ' → ' + rank);
});

test('ランクは切り捨てて見る（79.9 は A のまま）', () => {
  assert.strictEqual(Dopa.util.rankOf(79.9), 'A');
  assert.strictEqual(Dopa.util.rankOf(80.0), 'S');
});

test('rankScore は G=0、S=7 で、上のランクほど大きい', () => {
  assert.strictEqual(Dopa.util.rankScore('G'), 0);
  assert.strictEqual(Dopa.util.rankScore('S'), 7);
  assert.ok(Dopa.util.rankScore('B') > Dopa.util.rankScore('C'));
});

test('clone は深いコピーを返し、undefined を入れない', () => {
  const src = { a: 1, b: { c: [1, 2, { d: 3 }] }, e: undefined };
  const out = Dopa.util.clone(src);
  assert.deepStrictEqual(plain(out), { a: 1, b: { c: [1, 2, { d: 3 }] } });
  out.b.c[2].d = 9;
  assert.strictEqual(src.b.c[2].d, 3);
});

// ---------------------------------------------------------------------------
// 階級（T-106）
// ---------------------------------------------------------------------------
test('身長から適性階級が企画書「体格と適性階級」の表どおりに決まる', () => {
  assert.deepStrictEqual(plain(Dopa.weight.fitClasses(155)), ['minimum', 'fly']);
  assert.deepStrictEqual(plain(Dopa.weight.fitClasses(160)), ['minimum', 'fly']);
  assert.deepStrictEqual(plain(Dopa.weight.fitClasses(161)), ['bantam', 'feather']);
  assert.deepStrictEqual(plain(Dopa.weight.fitClasses(168)), ['bantam', 'feather']);
  assert.deepStrictEqual(plain(Dopa.weight.fitClasses(169)), ['light', 'welter']);
  assert.deepStrictEqual(plain(Dopa.weight.fitClasses(175)), ['light', 'welter']);
  assert.deepStrictEqual(plain(Dopa.weight.fitClasses(176)), ['middle']);
  assert.deepStrictEqual(plain(Dopa.weight.fitClasses(185)), ['middle']);
});

test('選べる階級は適性とその±1で、表の外には出ない', () => {
  assert.deepStrictEqual(plain(Dopa.weight.selectable(['minimum', 'fly'])), ['minimum', 'fly', 'bantam']);
  assert.deepStrictEqual(plain(Dopa.weight.selectable(['bantam', 'feather'])), ['fly', 'bantam', 'feather', 'light']);
  assert.deepStrictEqual(plain(Dopa.weight.selectable(['middle'])), ['welter', 'middle']);
});

test('適性からのずれが、減量はマイナス、増量はプラスで出る', () => {
  const fit = ['bantam', 'feather'];
  assert.strictEqual(Dopa.weight.diffFromFit(fit, 'bantam'), 0);
  assert.strictEqual(Dopa.weight.diffFromFit(fit, 'feather'), 0);
  assert.strictEqual(Dopa.weight.diffFromFit(fit, 'fly'), -1);
  assert.strictEqual(Dopa.weight.diffFromFit(fit, 'light'), 1);
});

test('減量のペナルティは企画書「適性からのずれ」の表どおり', () => {
  const fit = ['bantam', 'feather'];
  const down = Dopa.weight.shift(fit, 'fly', []);
  const row = config.classShift.down.find((r) => r.diff === 1);
  assert.strictEqual(down.staminaToughnessRate, row.staminaToughnessRate);
  assert.strictEqual(down.injuryRate, row.injuryRate);
  assert.strictEqual(down.powerRate, 1);
});

test('増量のペナルティは企画書「適性からのずれ」の表どおり', () => {
  const fit = ['bantam', 'feather'];
  const up = Dopa.weight.shift(fit, 'light', []);
  const row = config.classShift.up.find((r) => r.diff === 1);
  assert.strictEqual(up.powerRate, row.powerRate);
  assert.strictEqual(up.opponentBonus, row.opponentBonus);
});

test('「減量の達人」で下げるペナルティが消え、「減量苦」で2倍になる', () => {
  const fit = ['bantam', 'feather'];
  const noPerk = Dopa.weight.shift(fit, 'fly', []);
  const master = Dopa.weight.shift(fit, 'fly', ['weightMaster']);
  const trouble = Dopa.weight.shift(fit, 'fly', ['weightTrouble']);
  assert.strictEqual(master.staminaToughnessRate, 1);
  assert.strictEqual(master.injuryRate, 1);
  assert.ok(trouble.staminaToughnessRate < noPerk.staminaToughnessRate);
  assert.ok(trouble.injuryRate > noPerk.injuryRate);
});

test('増量側には減量の特殊能力が効かない', () => {
  const fit = ['bantam', 'feather'];
  const noPerk = Dopa.weight.shift(fit, 'light', []);
  const master = Dopa.weight.shift(fit, 'light', ['weightMaster']);
  assert.deepStrictEqual(plain(master), plain(noPerk));
});

// ---------------------------------------------------------------------------
// 選手作成（T-102）
// ---------------------------------------------------------------------------
test('選手作成は、同じシードなら同じ結果になる', () => {
  const a = Dopa.boxer.roll(Dopa.rng.create(42), { name: 'テスト', style: 'boxer', mode: mode('normal') });
  const b = Dopa.boxer.roll(Dopa.rng.create(42), { name: 'テスト', style: 'boxer', mode: mode('normal') });
  assert.deepStrictEqual(plain(a), plain(b));
});

test('初期能力はスタイルの+5とリーチの補正のぶんだけ、素の範囲を超える', () => {
  const style = Dopa.boxer.style('fighter');
  const init = config.create.initialAbility;
  const reach = config.physique.reachBonus;
  for (let seed = 1; seed <= 300; seed += 1) {
    const r = Dopa.boxer.roll(Dopa.rng.create(seed), { name: '', style: 'fighter', mode: mode('normal') });
    if (r.genius) continue; // 天才型は全項目+10
    for (const key of config.abilityKeys) {
      let max = init.max;
      if (style.bonus.indexOf(key) >= 0) max += config.create.styleBonus;
      if (reach.long.indexOf(key) >= 0 || reach.short.indexOf(key) >= 0) max += reach.max;
      assert.ok(r.abilities[key] >= init.min, key + ' が下限より小さい: ' + r.abilities[key]);
      assert.ok(r.abilities[key] <= max, key + ' が上限より大きい: ' + r.abilities[key]);
    }
  }
});

test('リーチが長いとテクニックとディフェンス、短いとパンチ力とタフネスに補正が付く', () => {
  const reach = config.physique.reachBonus;
  let longSeen = 0;
  let shortSeen = 0;
  for (let seed = 1; seed <= 400; seed += 1) {
    const r = Dopa.boxer.roll(Dopa.rng.create(seed), { name: '', style: 'boxerFighter', mode: mode('normal') });
    if (r.reach - r.height >= reach.threshold) {
      assert.strictEqual(r.reachKind, 'long');
      longSeen += 1;
    } else if (r.reach - r.height <= -reach.threshold) {
      assert.strictEqual(r.reachKind, 'short');
      shortSeen += 1;
    } else {
      assert.strictEqual(r.reachKind, 'even');
    }
  }
  assert.ok(longSeen > 10 && shortSeen > 10, '長短の両方が出ていない');
});

test('名前は全角8文字までで、制御文字が落ちる。空なら架空の名前が入る', () => {
  const r = Dopa.rng.create(1);
  assert.strictEqual(Dopa.boxer.cleanName('あいうえおかきくけこ', r), 'あいうえおかきく');
  assert.strictEqual(Dopa.boxer.cleanName('あ\u0000い\u001fう', r), 'あいう');
  const auto = Dopa.boxer.cleanName('   ', r);
  assert.ok(auto.length > 0 && auto.length <= config.create.nameMaxLength);
});

test('成長型の出現率が企画書「成長型」の表に近い', () => {
  const count = { early: 0, normal: 0, late: 0 };
  const n = 4000;
  for (let seed = 1; seed <= n; seed += 1) {
    count[Dopa.boxer.roll(Dopa.rng.create(seed), { name: '', style: 'boxer', mode: mode('normal') }).growthType] += 1;
  }
  for (const g of config.growthTypes) {
    assert.ok(Math.abs(count[g.key] / n - g.rate) < 0.03, g.key + ': ' + count[g.key] / n);
  }
});

test('天才型は全項目に上乗せがあり、レアを1つだけ持ち、マイナスを持たない', () => {
  let found = 0;
  for (let seed = 1; seed <= 2000 && found < 10; seed += 1) {
    const r = Dopa.boxer.roll(Dopa.rng.create(seed), { name: '', style: 'boxer', mode: mode('veryEasy') });
    if (!r.genius) continue;
    found += 1;
    assert.strictEqual(r.perks.length, 1);
    assert.strictEqual(Dopa.perk.kindOf(r.perks[0]), 'rare');
  }
  assert.ok(found >= 10, '超接待（20%）でも天才型が10人見つからない');
});

test('天才型でない選手は、通常30%・マイナス10%で特殊能力を持つ', () => {
  let normalCount = 0;
  let minusCount = 0;
  let total = 0;
  for (let seed = 1; seed <= 5000; seed += 1) {
    const r = Dopa.boxer.roll(Dopa.rng.create(seed), { name: '', style: 'boxer', mode: mode('normal') });
    if (r.genius) continue;
    total += 1;
    if (r.perks.some((k) => Dopa.perk.kindOf(k) === 'talent')) normalCount += 1;
    if (r.perks.some((k) => Dopa.perk.kindOf(k) === 'minus')) minusCount += 1;
  }
  assert.ok(Math.abs(normalCount / total - config.create.startPerkRate) < 0.03, '通常: ' + normalCount / total);
  assert.ok(Math.abs(minusCount / total - config.create.startMinusRate) < 0.02, 'マイナス: ' + minusCount / total);
});

test('初期能力はモードの上限を超えない', () => {
  for (const key of ['normal', 'easy', 'veryEasy']) {
    const m = mode(key);
    for (let seed = 1; seed <= 200; seed += 1) {
      const r = Dopa.boxer.roll(Dopa.rng.create(seed), { name: '', style: 'fighter', mode: m });
      for (const a of config.abilityKeys) assert.ok(r.abilities[a] <= m.abilityCap, key + '/' + a);
    }
  }
});

// ---------------------------------------------------------------------------
// スロット（T-103・T-104）
// ---------------------------------------------------------------------------
test('役の確率は補正をかけたあとでも合計が1になる', () => {
  const cases = [
    { mode: mode('normal'), genius: false, zoneActive: false, perks: [], abilityKey: 'power' },
    { mode: mode('veryEasy'), genius: true, zoneActive: true, perks: ['talentPower', 'trainingDemon'], abilityKey: 'power' },
    { mode: mode('easy'), genius: false, zoneActive: true, perks: ['trainingDemon'], abilityKey: 'speed' },
  ];
  for (const ctx of cases) {
    const rows = Dopa.slot.tierProbabilities(ctx);
    const sum = rows.reduce((s, r) => s + r.prob, 0);
    assert.ok(Math.abs(sum - 1) < 1e-9, '合計が1でない: ' + sum);
  }
});

test('ドパゾーン中は特大以上が増え、ゾーン外より起こりやすい', () => {
  const base = { mode: mode('normal'), genius: false, perks: [], abilityKey: 'power' };
  const hugeFrom = Dopa.slot.tierIndex(config.reel.hugeTierFrom);
  const share = (zoneActive) =>
    Dopa.slot.tierProbabilities(Object.assign({}, base, { zoneActive }))
      .slice(hugeFrom)
      .reduce((s, r) => s + r.prob, 0);
  assert.ok(share(true) > share(false) * 2, 'ゾーン中の特大以上が増えていない');
});

test('接待・超接待ほど特大以上が出やすい', () => {
  const hugeFrom = Dopa.slot.tierIndex(config.reel.hugeTierFrom);
  const share = (key) =>
    Dopa.slot.tierProbabilities({ mode: mode(key), genius: false, zoneActive: false, perks: [], abilityKey: 'power' })
      .slice(hugeFrom)
      .reduce((s, r) => s + r.prob, 0);
  assert.ok(share('easy') > share('normal'));
  assert.ok(share('veryEasy') > share('easy'));
});

test('「〇〇の才」はその能力の大以上だけを増やす', () => {
  const bigFrom = Dopa.slot.tierIndex(config.reel.bigTierFrom);
  const share = (perks, abilityKey) =>
    Dopa.slot.tierProbabilities({ mode: mode('normal'), genius: false, zoneActive: false, perks, abilityKey })
      .slice(bigFrom)
      .reduce((s, r) => s + r.prob, 0);
  assert.ok(share(['talentPower'], 'power') > share([], 'power'), 'パンチ力の大以上が増えていない');
  assert.ok(Math.abs(share(['talentPower'], 'speed') - share([], 'speed')) < 1e-9, 'ほかの能力まで増えている');
});

test('「練習の鬼」で伸びなしの確率が下がる', () => {
  const none = (perks) =>
    Dopa.slot.tierProbabilities({ mode: mode('normal'), genius: false, zoneActive: false, perks, abilityKey: 'power' })[0].prob;
  assert.ok(none(['trainingDemon']) < none([]) * 0.7);
});

test('計測は段階ごとに物差しが変わる（count の指標だけ）', () => {
  const hs = Dopa.slot.metric('power', 'mid', 50, 'highschool');
  const cb = Dopa.slot.metric('power', 'mid', 50, 'cb');
  const a = Dopa.slot.metric('power', 'mid', 50, 'a');
  assert.ok(hs.value < cb.value && cb.value < a.value, '高校 < C級B級 < A級 になっていない');
  // 率と日数は段階で変えない
  assert.strictEqual(
    Dopa.slot.metric('technique', 'mid', 50, 'highschool').value,
    Dopa.slot.metric('technique', 'mid', 50, 'a').value
  );
  assert.strictEqual(
    Dopa.slot.metric('recovery', 'mid', 50, 'highschool').value,
    Dopa.slot.metric('recovery', 'mid', 50, 'a').value
  );
});

test('能力ランクで計測が1段ずれるが、印は役のまま（企画書 V4）', () => {
  const steps = config.reelMetrics.byAbility.power.steps;
  const low = Dopa.slot.metric('power', 'mid', 20, 'a'); // E以下 → 1段下
  const midRank = Dopa.slot.metric('power', 'mid', 50, 'a'); // B〜D → そのまま
  const high = Dopa.slot.metric('power', 'mid', 75, 'a'); // A以上 → 1段上
  const i = Dopa.slot.tierIndex('mid');
  assert.strictEqual(low.value, steps[i - 1]);
  assert.strictEqual(midRank.value, steps[i]);
  assert.strictEqual(high.value, steps[i + 1]);
  // 印は役で決まる（中は印なし）
  assert.strictEqual(low.mark, '');
  assert.strictEqual(high.mark, '');
  assert.strictEqual(Dopa.slot.metric('power', 'big', 20, 'a').mark, '！');
  assert.strictEqual(Dopa.slot.metric('power', 'superHuge', 20, 'a').mark, '！！');
});

test('計測のずらしは表の両端を超えない', () => {
  const steps = config.reelMetrics.byAbility.power.steps;
  assert.strictEqual(Dopa.slot.metric('power', 'none', 20, 'a').value, steps[0]);
  assert.strictEqual(Dopa.slot.metric('power', 'dopa', 75, 'a').value, steps[steps.length - 1]);
});

test('率の指標は「〇割〇分」の言い方になる', () => {
  assert.strictEqual(Dopa.slot.metric('technique', 'big', 50, 'a').text, '3割');
  assert.strictEqual(Dopa.slot.metric('technique', 'mid', 50, 'a').text, '2割6分');
  assert.strictEqual(Dopa.slot.metric('defense', 'dopa', 50, 'a').text, '8分');
});

test('出ていない期は計測の数字を出さず「自主練」にする（企画書 V6）', () => {
  const m = Dopa.slot.noMetric('huge');
  assert.strictEqual(m.label, config.reelMetrics.noMetricLabel);
  assert.strictEqual(m.text, null);
  assert.strictEqual(m.value, null);
  assert.strictEqual(m.mark, '！');
});

test('ドパゾーンは最長3期で、出稽古の大当たりで強制突入する', () => {
  // 続く判定に当たり続けても maxTerms で終わる
  let zone = { active: false, terms: 0 };
  const rng = Dopa.rng.create(1);
  const forced = Dopa.slot.zoneStep(rng, zone, mode('normal'), [], true);
  assert.strictEqual(forced.zone.active, true);
  assert.strictEqual(forced.zone.terms, 1);
  assert.strictEqual(forced.event, 'zoneEnter');
  // 上限まで来たら必ず終わる
  const atMax = Dopa.slot.zoneStep(rng, { active: true, terms: config.zone.maxTerms }, mode('normal'), [], false);
  assert.strictEqual(atMax.zone.active, false);
  assert.strictEqual(atMax.event, 'zoneEnd');
});

test('「ゾーン体質」でドパゾーンに入りやすくなる', () => {
  const rate = (perks) => {
    let hit = 0;
    for (let seed = 1; seed <= 3000; seed += 1) {
      const out = Dopa.slot.zoneStep(Dopa.rng.create(seed), { active: false, terms: 0 }, mode('normal'), perks, false);
      if (out.zone.active) hit += 1;
    }
    return hit / 3000;
  };
  const noPerk = rate([]);
  const body = rate(['zoneBody']);
  assert.ok(body > noPerk * 1.5, 'ゾーン体質が効いていない: ' + noPerk + ' → ' + body);
});

// ---------------------------------------------------------------------------
// ジム（T-105）
// ---------------------------------------------------------------------------
test('ジムの候補は3つで、町ジムが必ず入り、重なりがない', () => {
  for (let seed = 1; seed <= 200; seed += 1) {
    const keys = Dopa.gym.candidates(Dopa.rng.create(seed));
    assert.strictEqual(keys.length, config.gymSelect.candidates);
    assert.ok(keys.indexOf('town') >= 0, '町ジムが入っていない');
    assert.strictEqual(new Set(keys).size, keys.length, '重なりがある');
    for (const k of keys) assert.ok(Dopa.gym.get(k), '知らないジム: ' + k);
  }
});

test('根性ジムの練習倍率は回復力で決まり、上限と下限で止まる', () => {
  const t = Dopa.gym.get('spirit').trainingByRecovery;
  assert.strictEqual(Dopa.gym.spiritTrainingRate(t.at), t.base);
  assert.strictEqual(Dopa.gym.spiritTrainingRate(0), t.min);
  assert.strictEqual(Dopa.gym.spiritTrainingRate(100), t.max);
  assert.ok(Dopa.gym.spiritTrainingRate(80) > Dopa.gym.spiritTrainingRate(40), '回復力が高いほど伸びない');
});

test('序列は、ジム内の同じ級の仲間との順位で決まる（D-039）', () => {
  const stage = 'highschool';
  // 仲間の強さの中心ちょうどなら、仲間ひとりに勝つ確率は五分
  const level = Dopa.gym.mateLevel('town', stage);
  assert.ok(Math.abs(Dopa.gym.mateBeatChance('town', level, stage) - 0.5) < 1e-9);
  // 強くなるほどエースも二番手以上も取りやすい（単調）
  for (const key of ['town', 'rich']) {
    const base = Dopa.gym.mateLevel(key, stage);
    for (const d of [-10, -5, 0, 5, 10]) {
      const ace = Dopa.gym.aceChance(key, base + d, stage);
      const second = Dopa.gym.secondOrBetterChance(key, base + d, stage);
      assert.ok(ace >= 0 && ace <= 1 && second >= 0 && second <= 1);
      assert.ok(second >= ace - 1e-9, '二番手以上がエースより低い（' + key + ' ' + d + '）');
      assert.ok(ace < Dopa.gym.aceChance(key, base + d + 5, stage), '強くしてもエースが近づかない');
    }
  }
  // 仲間が多くて強い金満ジムのほうが、同じ総合ではエースが遠い
  const t = Dopa.gym.mateLevel('town', stage);
  assert.ok(Dopa.gym.aceChance('rich', t + 10, stage) < Dopa.gym.aceChance('town', t + 10, stage));
});

test('序列は級が上がるまで動かない（毎期引き直さない。D-039）', () => {
  // 同じ級の仲間の顔ぶれは変わらないので、同じ入力なら同じ序列になる
  const a = Dopa.gym.judgeRank(Dopa.rng.create(7), 'rich', 50, 'a', null, false);
  const b = Dopa.gym.judgeRank(Dopa.rng.create(7), 'rich', 50, 'a', null, false);
  assert.strictEqual(a, b);
  assert.ok(['ace', 'second', 'buried'].indexOf(a) >= 0);
});

test('埋もれは、練習の崖ではなくマッチメイクの後回しになる（D-039）', () => {
  const rich = Dopa.gym.get('rich');
  // 練習は落ちるが、崖（半分以下）にはしない
  assert.ok(rich.training.buried >= rich.training.ace * 0.5, '埋もれの練習が崖になっている');
  // 試合の声は上位から先にかかる
  const ace = Dopa.gym.matchmakingRate('rich', 'ace');
  const second = Dopa.gym.matchmakingRate('rich', 'second');
  const buried = Dopa.gym.matchmakingRate('rich', 'buried');
  assert.ok(ace > second && second > buried, 'マッチメイクが序列の順になっていない');
  assert.ok(buried > 0, '埋もれると試合がまったく組まれない');
});

test('序列のないジムは rank が null で、全員エース扱いの倍率になる', () => {
  for (const key of ['spirit', 'science', 'nomad']) {
    assert.strictEqual(Dopa.gym.judgeRank(Dopa.rng.create(1), key, 50, 'a', null, false), null);
    assert.strictEqual(Dopa.gym.aceChance(key, 0, 'a'), 1);
  }
});

test('エースは一度取れば級が上がるまで外れない', () => {
  // 総合が基準を大きく下回っていても、keepAce なら ace のまま
  assert.strictEqual(Dopa.gym.judgeRank(Dopa.rng.create(1), 'rich', 0, 'ranked', 'ace', true), 'ace');
});

test('序列ごとの練習の伸びと相手の補正が企画書「ジム内の序列」の表どおり', () => {
  const rich = Dopa.gym.get('rich');
  const ab = { recovery: 50 };
  assert.strictEqual(Dopa.gym.trainingRate('rich', 'ace', ab, null), rich.training.ace);
  assert.strictEqual(Dopa.gym.trainingRate('rich', 'second', ab, null), rich.training.second);
  assert.strictEqual(Dopa.gym.trainingRate('rich', 'buried', ab, null), rich.training.buried);
  assert.strictEqual(Dopa.gym.opponentBonus('ace'), config.gymRank.ace.opponentBonus);
  assert.strictEqual(Dopa.gym.opponentBonus('buried'), config.gymRank.buried.opponentBonus);
  assert.strictEqual(Dopa.gym.opponentBonus('second'), 0);
  assert.strictEqual(Dopa.gym.opponentBonus(null), 0);
});

test('出稽古ジムの当たり年の割合が企画書の表に近く、大当たりでゾーンに入る', () => {
  const count = {};
  const n = 6000;
  for (let seed = 1; seed <= n; seed += 1) {
    const row = Dopa.gym.drawLottery(Dopa.rng.create(seed), 'nomad');
    count[row.key] = (count[row.key] || 0) + 1;
  }
  for (const row of Dopa.gym.get('nomad').lottery) {
    assert.ok(Math.abs(count[row.key] / n - row.rate) < 0.03, row.key + ': ' + count[row.key] / n);
  }
  assert.strictEqual(Dopa.gym.get('nomad').lottery.find((r) => r.key === 'jackpot').enterZone, true);
  assert.strictEqual(Dopa.gym.drawLottery(Dopa.rng.create(1), 'town'), null);
});

test('移籍の話は決まった節目にだけ来て、行き先は今のジム以外', () => {
  assert.strictEqual(Dopa.gym.transferOffer(Dopa.rng.create(1), 'town', 'classB'), null);
  let offered = 0;
  for (let seed = 1; seed <= 300; seed += 1) {
    const o = Dopa.gym.transferOffer(Dopa.rng.create(seed), 'town', 'proDebut');
    if (!o) continue;
    offered += 1;
    assert.notStrictEqual(o.key, 'town');
    assert.ok(o.name && o.name.length > 0);
  }
  assert.ok(offered > 30, '移籍の話がほとんど来ない');
});

// ---------------------------------------------------------------------------
// 試合（T-107）
// ---------------------------------------------------------------------------
function flatAbilities(value) {
  const out = {};
  for (const key of config.abilityKeys) out[key] = value;
  return out;
}

test('試合力は、全能力が同じなら能力値そのものになる', () => {
  for (const style of config.styles) {
    const own = Dopa.fight.ownPower({ abilities: flatAbilities(60), style: style.key, perks: [], rounds: 10 });
    assert.ok(Math.abs(own.value - 60) < 1e-6, style.key + ': ' + own.value);
  }
});

test('スタイルの重みが効く（ファイターはパンチ力、ボクサーはスピードで伸びる）', () => {
  const base = flatAbilities(50);
  const power = Object.assign({}, base, { power: 90 });
  const speed = Object.assign({}, base, { speed: 90 });
  const f = (abilities, style) => Dopa.fight.ownPower({ abilities, style, perks: [], rounds: 10 }).value;
  assert.ok(f(power, 'fighter') > f(speed, 'fighter'), 'ファイターでパンチ力が効いていない');
  assert.ok(f(speed, 'boxer') > f(power, 'boxer'), 'ボクサーでスピードが効いていない');
});

test('回復力は試合力に効かない（企画書「能力項目」）', () => {
  const base = flatAbilities(50);
  const high = Object.assign({}, base, { recovery: 100 });
  for (const style of config.styles) {
    const a = Dopa.fight.ownPower({ abilities: base, style: style.key, perks: [], rounds: 10 }).value;
    const b = Dopa.fight.ownPower({ abilities: high, style: style.key, perks: [], rounds: 10 }).value;
    assert.ok(Math.abs(a - b) < 1e-9, style.key + ' で回復力が試合力に効いている');
  }
});

test('ラウンド数が多いほどスタミナが重くなる', () => {
  const base = flatAbilities(50);
  const stamina = Object.assign({}, base, { stamina: 90 });
  const gain = (rounds) =>
    Dopa.fight.ownPower({ abilities: stamina, style: 'boxerFighter', perks: [], rounds }).value -
    Dopa.fight.ownPower({ abilities: base, style: 'boxerFighter', perks: [], rounds }).value;
  assert.ok(gain(12) > gain(4), '12R でスタミナが重くなっていない');
});

test('スタイルの相性はじゃんけんになっていて、不利な相手に当たると下がる', () => {
  for (const style of config.styles) {
    const weak = config.styleMatchup.weakTo[style.key];
    const noPerk = Dopa.fight.ownPower({ abilities: flatAbilities(60), style: style.key, perks: [], rounds: 10 }).value;
    const bad = Dopa.fight.ownPower({
      abilities: flatAbilities(60),
      style: style.key,
      perks: [],
      rounds: 10,
      opponentStyle: weak,
    }).value;
    assert.strictEqual(bad - noPerk, config.styleMatchup.penalty, style.key + ' の相性が効いていない');
  }
});

test('「大舞台の男」と「本番に弱い」は大きい試合だけに効く', () => {
  const ctx = { abilities: flatAbilities(60), style: 'boxer', rounds: 12 };
  const big = (perks) => Dopa.fight.ownPower(Object.assign({}, ctx, { perks, big: true })).value;
  const small = (perks) => Dopa.fight.ownPower(Object.assign({}, ctx, { perks, big: false })).value;
  assert.strictEqual(big(['bigStage']) - big([]), 4);
  assert.strictEqual(big(['chokeUp']) - big([]), -4);
  assert.strictEqual(small(['bigStage']) - small([]), 0);
  assert.strictEqual(small(['chokeUp']) - small([]), 0);
});

test('先輩の成長ボーナスで試合力が上がり、上限で止まる', () => {
  const ctx = { abilities: flatAbilities(60), style: 'boxer', perks: [], rounds: 10 };
  const base = Dopa.fight.ownPower(ctx).value;
  const with9 = Dopa.fight.ownPower(Object.assign({}, ctx, { seniorBonus: 0.09 })).value;
  const with15 = Dopa.fight.ownPower(Object.assign({}, ctx, { seniorBonus: 0.15 })).value;
  assert.ok(Math.abs(with9 - base - 9 * config.seniors.fightPowerPerPercent) < 1e-9);
  assert.strictEqual(with15 - base, config.seniors.fightPowerCap);
});

test('ドパゾーン中は試合力が +3 される', () => {
  const ctx = { abilities: flatAbilities(60), style: 'boxer', perks: [], rounds: 10 };
  const base = Dopa.fight.ownPower(ctx).value;
  const zone = Dopa.fight.ownPower(Object.assign({}, ctx, { zoneActive: true })).value;
  assert.strictEqual(zone - base, config.zone.fightPowerBonus);
});

test('相手の試合力は、王座戦では階級の壁、ふつうの試合では国内の層が足される', () => {
  const noJitter = () => {
    const r = Dopa.rng.create(1);
    return r;
  };
  for (const key of ['minimum', 'middle']) {
    const wc = Dopa.weight.get(key);
    const normalFight = Dopa.fight.opponentPower(noJitter(), { kindKey: 'a10', weightClass: key, mode: mode('normal') });
    assert.strictEqual(normalFight.parts.depth, wc.depth);
    assert.strictEqual(normalFight.parts.wall, undefined);
    const title = Dopa.fight.opponentPower(noJitter(), { kindKey: 'titleDomestic', weightClass: key, mode: mode('normal') });
    assert.strictEqual(title.parts.wall, wc.domesticWall);
    assert.strictEqual(title.parts.depth, undefined);
  }
});

test('防衛戦の相手は、通算の防衛回数のぶん強くなる', () => {
  const at = (defenses) =>
    Dopa.fight.opponentPower(Dopa.rng.create(1), {
      kindKey: 'defense',
      weightClass: 'feather',
      titleKey: 'domestic',
      defenses,
      mode: mode('normal'),
    });
  const a = at(0);
  const b = at(10);
  assert.strictEqual(a.parts.defenses, 0);
  assert.strictEqual(b.parts.defenses, 10 * config.fight.defenseOpponentPerCount);
  assert.strictEqual(b.value - a.value, 10 * config.fight.defenseOpponentPerCount);
});

test('接待・超接待では大きい試合の相手が弱くなる', () => {
  const big = (m) =>
    Dopa.fight.opponentPower(Dopa.rng.create(1), { kindKey: 'titleDomestic', weightClass: 'feather', mode: mode(m) });
  assert.strictEqual(big('easy').parts.mode, mode('easy').opponentOffset);
  assert.strictEqual(big('veryEasy').parts.mode, mode('veryEasy').opponentOffset);
  assert.strictEqual(big('easy').value - big('normal').value, mode('easy').opponentOffset);
  assert.strictEqual(big('normal').parts.mode, undefined);
});

// T-170（D-057 で許された規則の形の変更）：モードの相手の割引は、プロのふつうの試合
// （4回戦・6回戦・10回戦）にも効く。アマの大会は含めない（トーナメントでこの値を使わない）
test('接待・超接待ではプロのふつうの試合の相手も割引の分だけ弱くなり、通常では変わらない', () => {
  const at = (kindKey, m, extra) =>
    Dopa.fight.opponentPower(Dopa.rng.create(7), Object.assign({ kindKey, weightClass: 'feather', mode: mode(m) }, extra || {}));
  for (const kindKey of ['c4', 'b6', 'a10']) {
    const n = at(kindKey, 'normal');
    assert.strictEqual(n.parts.mode, undefined, kindKey + ': 通常で割引が付いている');
    for (const m of ['easy', 'veryEasy']) {
      const x = at(kindKey, m);
      assert.ok(mode(m).opponentOffset < 0, m + ' の割引がない');
      assert.strictEqual(x.parts.mode, mode(m).opponentOffset, kindKey + '/' + m);
      // 乱数の引き方は変わらず、値だけが割引の分だけ下がる
      assert.strictEqual(x.parts.jitter, n.parts.jitter);
      assert.ok(Math.abs(x.value - n.value - mode(m).opponentOffset) < 1e-9, kindKey + '/' + m + ': ' + (x.value - n.value));
    }
  }
  // ランカーのふつうの試合（順位の上乗せあり）でも同じ
  const rankedN = at('a10', 'normal', { ranked: true, rankPos: 3 });
  const rankedE = at('a10', 'easy', { ranked: true, rankPos: 3 });
  assert.ok(Math.abs(rankedE.value - rankedN.value - mode('easy').opponentOffset) < 1e-9);
  // アマの大会には効かない
  assert.strictEqual(at('amaLocal', 'veryEasy').parts.mode, undefined);
  assert.strictEqual(at('amaNational', 'veryEasy').parts.mode, undefined);
});

test('勝率は試合力の差で決まり、差0で50%、+5で約85%', () => {
  const p = (diff) => Dopa.util.logistic(diff, config.fight.logisticScale);
  assert.ok(Math.abs(p(0) - 0.5) < 1e-9);
  assert.ok(Math.abs(p(5) - 0.85) < 0.02, '+5: ' + p(5));
  assert.ok(Math.abs(p(-5) - 0.15) < 0.02, '-5: ' + p(-5));
});

test('resolve は、強いほど勝ち、弱いほど負ける', () => {
  const count = (own, opp) => {
    let wins = 0;
    for (let seed = 1; seed <= 2000; seed += 1) {
      const out = Dopa.fight.resolve(Dopa.rng.create(seed), {
        own,
        opponentPower: opp,
        abilities: flatAbilities(own),
        weightClass: 'feather',
        perks: [],
        rounds: 10,
      });
      if (out.won) wins += 1;
    }
    return wins / 2000;
  };
  assert.ok(count(70, 50) > 0.95, '圧倒的な差で勝てていない');
  assert.ok(count(50, 70) < 0.05, '圧倒的な差で負けていない');
  assert.ok(Math.abs(count(60, 60) - 0.5) < 0.08, '互角で五分にならない');
});

test('KO の確率は階級の koRate と特殊能力で変わる', () => {
  const p = (key, perks, forLoss) => Dopa.fight.koChance(80, 40, key, perks, forLoss);
  assert.ok(p('middle', [], false) > p('minimum', [], false), '重い階級ほどKOが出やすくなっていない');
  assert.ok(p('feather', ['oneShot'], false) > p('feather', [], false), '一発屋が効いていない');
  assert.ok(p('feather', ['ironChin'], true) < p('feather', [], true), '鉄の顎が効いていない');
  assert.ok(p('feather', ['wildSwing'], true) > p('feather', [], true), '大振りが効いていない');
});

test('結果は必ず config の7つのどれかになり、勝ち負け引き分けのどれか1つ', () => {
  const keys = config.fight.results.map((r) => r.key);
  for (let seed = 1; seed <= 1500; seed += 1) {
    const out = Dopa.fight.resolve(Dopa.rng.create(seed), {
      own: 60,
      opponentPower: 60,
      abilities: flatAbilities(60),
      weightClass: 'feather',
      perks: [],
      rounds: 10,
    });
    assert.ok(keys.indexOf(out.key) >= 0, '知らない結果: ' + out.key);
    assert.ok(!(out.won && out.lost), '勝ちと負けが同時に立っている');
    assert.ok(out.finishRound >= 1 && out.finishRound <= 10, 'ラウンドが範囲外: ' + out.finishRound);
  }
});

test('アマのトーナメントは、強いほど上の段まで勝ち上がる', () => {
  const avg = (own) => {
    let sum = 0;
    for (let seed = 1; seed <= 1500; seed += 1) sum += Dopa.fight.amateurTournament(Dopa.rng.create(seed), own).stage;
    return sum / 1500;
  };
  assert.ok(avg(50) > avg(20), 'アマで強さが効いていない');
  assert.ok(avg(10) < 1, '弱いのに勝ち上がっている');
  // 段は config の stages の範囲に収まる
  for (let seed = 1; seed <= 300; seed += 1) {
    const t = Dopa.fight.amateurTournament(Dopa.rng.create(seed), 60);
    assert.ok(t.stage >= 0 && t.stage < config.amateur.stages.length);
    assert.strictEqual(t.def, config.amateur.stages[t.stage]);
  }
});

// ---------------------------------------------------------------------------
// 怪我（T-110）
// ---------------------------------------------------------------------------
test('回復力の係数は企画書の式どおりで、下限で止まる', () => {
  const cfg = config.injury.recoveryFactor;
  assert.ok(Math.abs(Dopa.injury.recoveryFactor(20) - 1.0) < 1e-9);
  assert.ok(Math.abs(Dopa.injury.recoveryFactor(60) - (1 - 40 * cfg.perPoint)) < 1e-9);
  assert.strictEqual(Dopa.injury.recoveryFactor(1000), cfg.min);
});

test('怪我の確率は、ジム・スタイル・結果・階級のずれ・モード・特殊能力で変わる', () => {
  const base = {
    at: 'fight',
    gymKey: 'town',
    styleKey: 'boxerFighter',
    resultKey: 'decisionWin',
    abilities: flatAbilities(20),
    mode: mode('normal'),
    perks: [],
  };
  const p = (over) => Dopa.injury.chance(Object.assign({}, base, over));
  assert.ok(p({ gymKey: 'spirit' }) > p({}), '根性ジムで怪我が増えていない');
  assert.ok(p({ gymKey: 'science' }) < p({}), '科学ジムで怪我が減っていない');
  assert.ok(p({ styleKey: 'fighter' }) > p({ styleKey: 'boxer' }), 'スタイルが効いていない');
  assert.ok(p({ resultKey: 'koLoss' }) > p({ resultKey: 'koWin' }), '結果が効いていない');
  assert.ok(p({ mode: mode('veryEasy') }) < p({}), 'モードが効いていない');
  assert.ok(p({ perks: ['fragile'] }) > p({}), '傷つきやすいが効いていない');
  assert.ok(p({ abilities: flatAbilities(90) }) < p({}), '回復力が効いていない');
  assert.ok(p({ at: 'training' }) < p({ at: 'fight' }), '練習のほうが怪我が多い');
});

test('怪我の確率は 0〜1 に収まる', () => {
  const p = Dopa.injury.chance({
    at: 'fight',
    gymKey: 'spirit',
    styleKey: 'fighter',
    resultKey: 'koLoss',
    shift: { injuryRate: 1.5 },
    abilities: flatAbilities(0),
    mode: mode('normal'),
    perks: ['fragile'],
  });
  assert.ok(p >= 0 && p <= 1, '範囲外: ' + p);
});

test('超接待では重傷が出ず、その分が中傷に回る（D-006）', () => {
  const rows = Dopa.injury.severityWeights(mode('veryEasy'), false);
  const severe = rows.find((r) => r.def.key === 'severe');
  const mid = rows.find((r) => r.def.key === 'mid');
  const light = rows.find((r) => r.def.key === 'light');
  assert.strictEqual(severe.weight, 0);
  assert.strictEqual(mid.weight, config.injury.severity.find((s) => s.key === 'mid').rate + config.injury.severity.find((s) => s.key === 'severe').rate);
  assert.strictEqual(light.weight, config.injury.severity.find((s) => s.key === 'light').rate);
});

test('KO負けのあとだけ重傷が2倍になる', () => {
  const noKo = Dopa.injury.severityWeights(mode('normal'), false).find((r) => r.def.key === 'severe').weight;
  const afterKo = Dopa.injury.severityWeights(mode('normal'), true).find((r) => r.def.key === 'severe').weight;
  assert.strictEqual(afterKo, noKo * config.injury.severeAfterKoLossMultiplier);
});

test('超接待で何度怪我をしてもドクターストップにならない（D-006）', () => {
  const ctx = {
    at: 'fight',
    gymKey: 'spirit',
    styleKey: 'fighter',
    resultKey: 'koLoss',
    abilities: flatAbilities(0),
    mode: mode('veryEasy'),
    perks: ['fragile'],
  };
  let drew = 0;
  for (let seed = 1; seed <= 3000; seed += 1) {
    const hurt = Dopa.injury.draw(Dopa.rng.create(seed), ctx);
    if (!hurt) continue;
    drew += 1;
    assert.notStrictEqual(hurt.severity, 'severe');
    assert.strictEqual(hurt.retire, null);
  }
  assert.ok(drew > 100, '超接待でも怪我そのものは出るはず');
});

test('通常モードでは重傷がドクターストップになる', () => {
  let found = false;
  for (let seed = 1; seed <= 4000 && !found; seed += 1) {
    const hurt = Dopa.injury.draw(Dopa.rng.create(seed), {
      at: 'fight',
      gymKey: 'spirit',
      styleKey: 'fighter',
      resultKey: 'koLoss',
      abilities: flatAbilities(0),
      mode: mode('normal'),
      perks: ['fragile'],
    });
    if (hurt && hurt.severity === 'severe') {
      found = true;
      assert.strictEqual(hurt.retire, 'doctorStop');
    }
  }
  assert.ok(found, '通常モードで重傷が1件も出ない');
});

// ---------------------------------------------------------------------------
// 年齢と劣化（T-111）
// ---------------------------------------------------------------------------
test('劣化の始まりがモードでずれる', () => {
  for (const key of ['normal', 'easy', 'veryEasy']) {
    const m = mode(key);
    assert.strictEqual(Dopa.aging.decline(m.declineStartAge - 1, m), null, key + ': 始まる前に劣化している');
    // 始まりの歳は練習の伸びが落ちるだけ（企画書の表の 26〜27 歳の行）
    assert.ok(Dopa.aging.trainingRate(m.declineStartAge, m) < 1, key + ': 練習の伸びが落ちていない');
  }
});

test('年齢が上がるほど練習の伸びが落ち、劣化が重くなる', () => {
  const m = mode('normal');
  let prevRate = 2;
  let prevSum = 0;
  for (const age of [16, 26, 28, 30, 32, 34]) {
    const rate = Dopa.aging.trainingRate(age, m);
    assert.ok(rate <= prevRate, age + '歳で練習の伸びが上がっている');
    prevRate = rate;
    const decline = Dopa.aging.decline(age, m) || {};
    const sum = Object.keys(decline).reduce((s, k) => s + Math.abs(decline[k]), 0);
    assert.ok(sum >= prevSum, age + '歳で劣化が軽くなっている');
    prevSum = sum;
  }
});

test('劣化はテクニックに効かない（企画書「年齢と劣化」）', () => {
  const m = mode('normal');
  for (const age of [28, 30, 32, 34, 40]) {
    const decline = Dopa.aging.decline(age, m);
    if (!decline) continue;
    assert.strictEqual(decline.technique, undefined, age + '歳でテクニックが落ちている');
  }
});

test('26歳から帯に印が出る', () => {
  const m = mode('normal');
  assert.strictEqual(Dopa.aging.label(25, m), null);
  assert.strictEqual(Dopa.aging.label(26, m), 'ピークを過ぎた');
  assert.strictEqual(Dopa.aging.label(32, m), '下り坂');
  // 超接待は30歳から
  const v = mode('veryEasy');
  assert.strictEqual(Dopa.aging.label(29, v), null);
  assert.strictEqual(Dopa.aging.label(30, v), 'ピークを過ぎた');
});

// ---------------------------------------------------------------------------
// 特殊能力（T-112）
// ---------------------------------------------------------------------------
test('節目の抽選は 克服 → 開眼 → 継承 の順で、5つを超えて持たない', () => {
  const ctx = {
    perks: ['glassHands', 'chokeUp', 'wildSwing', 'fragile', 'weightTrouble'],
    gymKey: 'spirit',
    seniors: [],
    inheritedFrom: {},
    ownStyle: 'boxer',
  };
  for (let seed = 1; seed <= 300; seed += 1) {
    const out = Dopa.perk.milestone(Dopa.rng.create(seed), ctx);
    assert.ok(out.perks.length <= config.perks.max, '5つを超えた: ' + out.perks.length);
    assert.strictEqual(new Set(out.perks).size, out.perks.length, '同じ特殊能力が重なった');
  }
});

test('マイナス能力は節目ごとに克服される見込みがある', () => {
  let overcame = 0;
  for (let seed = 1; seed <= 1000; seed += 1) {
    const out = Dopa.perk.milestone(Dopa.rng.create(seed), {
      perks: ['glassHands'],
      gymKey: 'town',
      seniors: [],
      inheritedFrom: {},
      ownStyle: 'boxer',
    });
    if (out.overcome.indexOf('glassHands') >= 0) overcame += 1;
  }
  assert.ok(Math.abs(overcame / 1000 - config.perks.overcomeRate) < 0.04, '克服の確率: ' + overcame / 1000);
});

test('開眼はジムの倍率で変わる（根性ジムは多く、科学ジムは少ない）', () => {
  const rate = (gymKey) => {
    let gained = 0;
    for (let seed = 1; seed <= 2000; seed += 1) {
      const out = Dopa.perk.milestone(Dopa.rng.create(seed), {
        perks: [],
        gymKey,
        seniors: [],
        inheritedFrom: {},
        ownStyle: 'boxer',
      });
      gained += out.gained.length;
    }
    return gained / 2000;
  };
  assert.ok(rate('spirit') > rate('town'), '根性ジムで開眼が増えていない');
  assert.ok(rate('science') < rate('town'), '科学ジムで開眼が減っていない');
});

test('継承はマイナス以外から、1人につき1プレイ1つまで', () => {
  const senior = {
    id: 's1',
    name: '先輩',
    style: 'boxer',
    weightClass: 'feather',
    bestTitle: 'world',
    perks: ['talentPower', 'glassHands', 'oneShot'],
  };
  let inheritedOnce = 0;
  for (let seed = 1; seed <= 600; seed += 1) {
    const out = Dopa.perk.milestone(Dopa.rng.create(seed), {
      perks: [],
      gymKey: 'town',
      seniors: [senior],
      inheritedFrom: {},
      ownStyle: 'boxer',
    });
    for (const row of out.inherited) {
      assert.notStrictEqual(row.perk, 'glassHands', 'マイナス能力を継承した');
      assert.strictEqual(row.from, '先輩');
    }
    assert.ok(out.inherited.length <= 1, '1人から2つ継承した');
    if (out.inherited.length) inheritedOnce += 1;
    // すでに1つ受け継いでいる先輩からは受け継がない
    const again = Dopa.perk.milestone(Dopa.rng.create(seed + 10000), {
      perks: [],
      gymKey: 'town',
      seniors: [senior],
      inheritedFrom: { s1: 1 },
      ownStyle: 'boxer',
    });
    assert.strictEqual(again.inherited.length, 0);
  }
  assert.ok(inheritedOnce > 50, '継承がほとんど起きない');
});

test('超特大以上のリールで「〇〇の才」を得る抽選がある', () => {
  let got = 0;
  for (let seed = 1; seed <= 2000; seed += 1) {
    if (Dopa.perk.fromReel(Dopa.rng.create(seed), 'power', [])) got += 1;
  }
  assert.ok(Math.abs(got / 2000 - config.reel.talentFromReelRate) < 0.04, '確率: ' + got / 2000);
  // すでに持っていれば得ない。5つ持っていれば得ない
  assert.strictEqual(Dopa.perk.fromReel(Dopa.rng.create(1), 'power', ['talentPower']), null);
  assert.strictEqual(
    Dopa.perk.fromReel(Dopa.rng.create(1), 'power', ['a', 'b', 'c', 'd', 'e']),
    null
  );
});

test('特殊能力の評価への補正が config の値どおりに合計される', () => {
  assert.strictEqual(Dopa.perk.evaluationOf(['talentPower', 'oneShot', 'fragile']), 0.5 + 1 - 1);
  assert.strictEqual(Dopa.perk.evaluationOf([]), 0);
  assert.strictEqual(Dopa.perk.matchmakingRate(['headliner']), 1.4);
  assert.strictEqual(Dopa.perk.matchmakingRate([]), 1);
  assert.strictEqual(Dopa.perk.ignoreHalfGrowth(['noCeiling']), true);
});

// ---------------------------------------------------------------------------
// 先輩（T-113）
// ---------------------------------------------------------------------------
function seniorRecord(over) {
  return Object.assign(
    { id: 's', name: '先輩', style: 'boxer', weightClass: 'feather', total: 70, mode: 'normal', bestTitle: 'domestic', defenses: 0, ending: 'advised', perks: [] },
    over
  );
}

test('先輩の評価は「引退時の総合 + 最高位 + 防衛 + 勇退」', () => {
  const cfg = config.seniors.evaluationBonus;
  assert.strictEqual(Dopa.senior.evaluationScore(seniorRecord({})), 70 + cfg.byBestTitle.domestic);
  assert.strictEqual(
    Dopa.senior.evaluationScore(seniorRecord({ bestTitle: 'world', defenses: 3, ending: 'honorable' })),
    70 + cfg.byBestTitle.world + 3 * cfg.perDefense + cfg.honorableRetire
  );
  // 防衛の補正には上限がある
  assert.strictEqual(
    Dopa.senior.evaluationScore(seniorRecord({ defenses: 1000 })),
    70 + cfg.byBestTitle.domestic + cfg.defenseCap
  );
});

test('接待・超接待で作った選手には最高位の補正が付かない', () => {
  const normal = Dopa.senior.evaluationScore(seniorRecord({ bestTitle: 'world' }));
  const easy = Dopa.senior.evaluationScore(seniorRecord({ bestTitle: 'world', mode: 'easy' }));
  assert.strictEqual(easy, 70);
  assert.ok(normal > easy);
});

test('相性は企画書「相性」の4通りに分かれる', () => {
  const aff = (style, wc) => Dopa.senior.affinity('boxer', 'feather', seniorRecord({ style, weightClass: wc })).key;
  assert.strictEqual(aff('boxer', 'feather'), 'sameStyleNearClass');
  assert.strictEqual(aff('boxer', 'bantam'), 'sameStyleNearClass');
  assert.strictEqual(aff('boxer', 'middle'), 'sameStyle');
  assert.strictEqual(aff('fighter', 'light'), 'nearClass');
  assert.strictEqual(aff('fighter', 'middle'), 'other');
});

test('1人あたりのボーナスは評価ランクと相性で決まる', () => {
  const s = seniorRecord({ rank: 'S' });
  const same = Dopa.senior.bonusOf('boxer', 'feather', s);
  const other = Dopa.senior.bonusOf('fighter', 'middle', s);
  assert.ok(Math.abs(same - config.seniors.bonusByRank.S * 1.5) < 1e-9);
  assert.ok(Math.abs(other - config.seniors.bonusByRank.S * 0.6) < 1e-9);
});

test('「ジムの看板」を持つ先輩はボーナスが上がる', () => {
  const noPerk = Dopa.senior.bonusOf('boxer', 'feather', seniorRecord({ rank: 'B' }));
  const face = Dopa.senior.bonusOf('boxer', 'feather', seniorRecord({ rank: 'B', perks: ['gymFace'] }));
  assert.ok(face > noPerk);
});

test('先輩3人の合計は +15% で止まる', () => {
  const list = [seniorRecord({ id: 'a', rank: 'S' }), seniorRecord({ id: 'b', rank: 'S' }), seniorRecord({ id: 'c', rank: 'S' })];
  assert.strictEqual(Dopa.senior.totalBonus('boxer', 'feather', list), config.seniors.totalCap);
  assert.strictEqual(Dopa.senior.totalBonus('boxer', 'feather', []), 0);
});

// ---------------------------------------------------------------------------
// 保存（T-115）
// ---------------------------------------------------------------------------
test('serialize と parse が往復できる', () => {
  const records = [
    {
      id: 'x1',
      name: 'テスト',
      style: 'boxer',
      weightClass: 'feather',
      abilities: flatAbilities(50),
      record: { w: 5, l: 2, d: 1, ko: 2, fights: 8 },
      ending: 'advised',
      bestTitle: 'domestic',
      defenses: 1,
      total: 50,
      bestStreak: 3,
    },
  ];
  const out = Dopa.save.parse(Dopa.save.serialize(records));
  assert.strictEqual(out.broken, 0);
  assert.deepStrictEqual(plain(out.records), records);
});

test('読めないデータは落とし、broken で数える', () => {
  assert.deepStrictEqual(plain(Dopa.save.parse('これはJSONではない')), { records: [], broken: 1 });
  assert.deepStrictEqual(plain(Dopa.save.parse('')), { records: [], broken: 0 });
  assert.deepStrictEqual(plain(Dopa.save.parse(null)), { records: [], broken: 0 });
  assert.deepStrictEqual(plain(Dopa.save.parse('{"format":999,"records":[]}')), { records: [], broken: 1 });
  assert.deepStrictEqual(plain(Dopa.save.parse('{"format":1}')), { records: [], broken: 1 });
  const mixed = Dopa.save.parse(
    Dopa.save.serialize([{ id: 'ok', name: 'あ', style: 'boxer', weightClass: 'feather', abilities: flatAbilities(10), record: { w: 0, l: 0, d: 0, ko: 0, fights: 0 }, ending: 'quit' }, { id: 'ng' }])
  );
  assert.strictEqual(mixed.records.length, 1);
  assert.strictEqual(mixed.broken, 1);
});

test('ドクターストップの選手は保存されない（D-005）', () => {
  assert.strictEqual(Dopa.save.toRecord(null), null);
  const fake = {
    ending: 'doctorStop',
    abilities: flatAbilities(50),
    boxer: { id: 'a', name: 'あ', style: 'boxer', weightClass: 'feather' },
  };
  assert.strictEqual(Dopa.save.toRecord(fake), null);
  // 読み込みでも落とす
  const text = JSON.stringify({
    format: 1,
    records: [{ id: 'a', name: 'あ', style: 'boxer', weightClass: 'feather', abilities: flatAbilities(10), record: { w: 0, l: 0, d: 0, ko: 0, fights: 0 }, ending: 'doctorStop' }],
  });
  assert.deepStrictEqual(plain(Dopa.save.parse(text)), { records: [], broken: 1 });
});

test('名鑑の通算の記録を作れる', () => {
  const s = Dopa.save.summary([
    { bestTitle: 'world', defenses: 2, total: 80, bestStreak: 9, ending: 'honorable', record: { w: 10, l: 1, d: 0, ko: 5, fights: 11 } },
    { bestTitle: 'none', defenses: 0, total: 40, bestStreak: 2, ending: 'advised', record: { w: 3, l: 4, d: 1, ko: 1, fights: 8 } },
  ]);
  assert.strictEqual(s.count, 2);
  assert.strictEqual(s.titleHolders, 1);
  assert.strictEqual(s.defenses, 2);
  assert.strictEqual(s.bestTitle, 'world');
  assert.strictEqual(s.bestTotal, 80);
  assert.strictEqual(s.bestStreak, 9);
  assert.strictEqual(s.honorable, 1);
  assert.deepStrictEqual(plain(s.record), { w: 13, l: 5, d: 1, ko: 6, fights: 19 });
  assert.strictEqual(Dopa.save.summary([]).count, 0);
});
