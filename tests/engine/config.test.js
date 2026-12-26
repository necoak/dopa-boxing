'use strict';
// config.js が企画書（docs/game-design.md）と食い違っていないかを機械で守る。
// 値そのものは M1 以降に動かすので、ここでは「形」と「企画書に書いた不変の決まり」だけを確かめる。

const test = require('node:test');
const assert = require('node:assert');
const { loadConfig } = require('../helpers/engine.js');

const config = loadConfig();

test('config が読める', () => {
  assert.ok(config, 'Dopa.config がない');
  assert.strictEqual(config.version, '0.1');
});

test('保存のキーは dopaken.v1 系（企画書「技術方針」）', () => {
  assert.strictEqual(config.storage.key, 'dopaken.v1');
  assert.strictEqual(config.storage.soundKey, 'dopaken.v1.sound');
  assert.strictEqual(config.storage.lastKey, 'dopaken.v1.last');
  assert.strictEqual(config.storage.maxBoxers, 20);
});

test('ランクは G〜S の8段階で、SS のような上位ランクを作らない', () => {
  assert.strictEqual(config.ranks.length, 8);
  assert.deepStrictEqual(
    config.ranks.map((r) => r.rank),
    ['S', 'A', 'B', 'C', 'D', 'E', 'F', 'G'],
  );
  // 下限は降順で、S は 80、G は 0
  for (let i = 1; i < config.ranks.length; i++) {
    assert.ok(config.ranks[i].min < config.ranks[i - 1].min, `${config.ranks[i].rank} の下限が降順でない`);
  }
  assert.strictEqual(config.ranks[0].min, 80);
  assert.strictEqual(config.ranks[7].min, 0);
  assert.strictEqual(config.halfGrowthAt, config.ranks[0].min, '伸びの半減は S（80）から');
});

test('能力は7項目で、リールの並びに全部ちょうど1回ずつ出る', () => {
  assert.strictEqual(config.abilities.length, 7);
  const keys = config.abilityKeys;
  assert.deepStrictEqual(keys, ['power', 'speed', 'technique', 'defense', 'stamina', 'toughness', 'recovery']);
  const inRows = config.reelRows.flat();
  assert.strictEqual(inRows.length, keys.length, 'リールの本数が能力の数と違う');
  assert.deepStrictEqual([...inRows].sort(), [...keys].sort());
  // 上段4本・下段3本（企画書「能力項目」）
  assert.deepStrictEqual(config.reelRows.map((r) => r.length), [4, 3]);
});

test('リールの計測の指標は、能力ごとに7段そろっている', () => {
  for (const key of config.abilityKeys) {
    const m = config.reelMetrics.byAbility[key];
    assert.ok(m, `${key} の指標がない`);
    assert.strictEqual(m.steps.length, config.reel.tiers.length, `${key} の段の数が役の数と違う`);
    // 良くなる向きに単調（lowerIsBetter なら減る、ふつうは増える）
    for (let i = 1; i < m.steps.length; i++) {
      if (m.lowerIsBetter) assert.ok(m.steps[i] <= m.steps[i - 1], `${key} の段 ${i} が良くなっていない`);
      else assert.ok(m.steps[i] >= m.steps[i - 1], `${key} の段 ${i} が良くなっていない`);
    }
  }
  // 段階ごとの物差し（企画書 V5 の学び）。A級が1.0 で、下の段階は小さい
  const s = config.reelMetrics.stageScale;
  assert.strictEqual(s.a, 1.0);
  assert.ok(s.highschool < s.cb && s.cb < s.a, '段階ごとの物差しが段階の順になっていない');
});

test('役は7段で、確率の合計が 1 になる', () => {
  const tiers = config.reel.tiers;
  assert.strictEqual(tiers.length, 7);
  assert.deepStrictEqual(
    tiers.map((t) => t.label),
    ['伸びなし', '小', '中', '大', '特大', '超特大', 'ドパ級'],
  );
  const sum = tiers.reduce((a, t) => a + t.prob, 0);
  assert.ok(Math.abs(sum - 1) < 1e-9, `確率の合計が 1 でない（${sum}）`);
  // 格が上がるほど伸びが大きく、確率は「大」以降で下がっていく
  for (let i = 1; i < tiers.length; i++) {
    assert.ok(tiers[i].growth[0] >= tiers[i - 1].growth[1], `${tiers[i].label} の伸びが前の段と重なっている`);
    assert.ok(tiers[i].growth[0] <= tiers[i].growth[1]);
  }
  const bigIndex = tiers.findIndex((t) => t.key === config.reel.bigTierFrom);
  for (let i = bigIndex + 1; i < tiers.length; i++) {
    assert.ok(tiers[i].prob < tiers[i - 1].prob, `${tiers[i].label} の確率が前の段以上`);
  }
});

test('スタイルは3つで、相性がじゃんけんになっている', () => {
  assert.strictEqual(config.styles.length, 3);
  const keys = config.styles.map((s) => s.key);
  const weakTo = config.styleMatchup.weakTo;
  // 全スタイルが「不利な相手」を1つだけ持ち、循環する（どれも有利と不利を1つずつ持つ）
  const seen = new Set();
  for (const k of keys) {
    assert.ok(keys.includes(weakTo[k]), `${k} の不利な相手が知らないスタイル`);
    assert.notStrictEqual(weakTo[k], k, `${k} が自分に不利`);
    seen.add(weakTo[k]);
  }
  assert.strictEqual(seen.size, keys.length, '相性が循環していない（不利な相手が重なっている）');
  // 重みと初期ボーナスは、知っている能力だけを指す
  for (const s of config.styles) {
    for (const key of Object.keys(s.weights)) assert.ok(config.abilityKeys.includes(key), `${s.key} の重み ${key} が知らない能力`);
    for (const key of s.bonus) assert.ok(config.abilityKeys.includes(key), `${s.key} の初期ボーナス ${key} が知らない能力`);
    assert.strictEqual(s.bonus.length, 2, `${s.key} の初期ボーナスは2つ`);
  }
});

test('階級は軽い順に7つで、軽いほど世界が近く、重いほど国内王座が近い', () => {
  const cls = config.weightClasses;
  assert.strictEqual(cls.length, 7);
  for (let i = 1; i < cls.length; i++) {
    assert.ok(cls[i].limitKg > cls[i - 1].limitKg, `${cls[i].label} の体重が軽い順になっていない`);
    assert.ok(cls[i].koRate >= cls[i - 1].koRate, `${cls[i].label} の KO の出やすさが重い順になっていない`);
  }
  // 企画書「階級」の肝：いちばん軽い階級といちばん重い階級で、国内と世界の壁が逆向き
  const lightest = cls[0];
  const heaviest = cls[cls.length - 1];
  assert.ok(lightest.domesticWall > heaviest.domesticWall, '軽い階級のほうが国内王座が近くなっている');
  assert.ok(lightest.worldWall < heaviest.worldWall, '軽い階級のほうが世界が遠くなっている');
});

test('体格の帯は全部の身長を覆い、適性階級は知っている階級だけを指す', () => {
  const classKeys = config.weightClasses.map((c) => c.key);
  const bands = config.physique.fitByHeight;
  assert.strictEqual(bands[bands.length - 1].maxHeight, config.physique.height.max, '身長の上限まで帯がない');
  let prev = config.physique.height.min - 1;
  for (const b of bands) {
    assert.ok(b.maxHeight > prev, '身長の帯が重なっているか抜けている');
    prev = b.maxHeight;
    for (const k of b.classes) assert.ok(classKeys.includes(k), `${k} が知らない階級`);
  }
  // 適性に挙がる階級が、どこかの帯で全部出てくる
  const covered = new Set(bands.flatMap((b) => b.classes));
  for (const k of classKeys) assert.ok(covered.has(k), `${k} がどの身長でも適性にならない`);
});

test('成長型は3つで、出現率の合計が 1 になる', () => {
  assert.strictEqual(config.growthTypes.length, 3);
  const sum = config.growthTypes.reduce((a, g) => a + g.rate, 0);
  assert.ok(Math.abs(sum - 1) < 1e-9, `出現率の合計が 1 でない（${sum}）`);
  // 早熟は高校がいちばん高く、晩成はランカー以降がいちばん高い
  const early = config.growthTypes.find((g) => g.key === 'early').byStage;
  const late = config.growthTypes.find((g) => g.key === 'late').byStage;
  assert.ok(early.highschool > early.ranked, '早熟が晩成型になっている');
  assert.ok(late.ranked > late.highschool, '晩成が早熟型になっている');
});

test('ジムは5種類で、町ジムだけが必ず候補に出る', () => {
  assert.strictEqual(config.gyms.length, 5);
  const always = config.gyms.filter((g) => g.always);
  assert.strictEqual(always.length, 1);
  assert.strictEqual(always[0].key, 'town');
  assert.ok(config.gymSelect.candidates <= config.gyms.length);

  const byKey = Object.fromEntries(config.gyms.map((g) => [g.key, g]));
  // 金満ジムだけが埋もれる
  assert.strictEqual(byKey.rich.hasRank, true);
  // M7 の T-721（D-195 (1)）で町ジムの序列をなくした。序列と仲間（stable）を持つのは金満ジムだけ
  assert.deepStrictEqual(Array.from(config.gyms).filter((g) => g.hasRank).map((g) => g.key), ['rich']);
  assert.deepStrictEqual(Array.from(config.gyms).filter((g) => g.stable).map((g) => g.key), ['rich']);
  // D-039：序列はジム内の同じ級の仲間との順位。金満ジムの仲間は、その段階の基準より強い
  assert.ok(byKey.rich.stable.level > 0, '金満ジムの仲間が基準より弱い');
  // D-039：埋もれの痛さは練習の崖ではなく「埋もれやすさ」そのもの。
  // 金満ジムは器具が良いので、埋もれても練習は落ちきらない
  assert.ok(byKey.rich.training.buried >= byKey.rich.training.ace * 0.5, '埋もれの練習が崖になっている');
  assert.ok(byKey.rich.training.ace > byKey.town.training.ace, '金満ジムのエースの練習が町ジム以下');
  // 金満ジムはマッチメイクが強く、根性ジムは弱い（企画書「ジム」）
  assert.ok(byKey.rich.matchmaking > 1 && byKey.spirit.matchmaking < 1);
  // 根性ジムは開眼が2.5倍（M7 の T-721 で 2.0 から上げた）で怪我も多い
  assert.strictEqual(byKey.spirit.insight, 2.5);
  assert.ok(byKey.spirit.injury > 1);
  // 科学ジムは練習がいちばんだが開眼しにくい
  assert.ok(byKey.science.insight < 1);
  // 出稽古ジムの当たり年の確率の合計が 1
  const sum = byKey.nomad.lottery.reduce((a, l) => a + l.rate, 0);
  assert.ok(Math.abs(sum - 1) < 1e-9, `出稽古ジムの抽選の合計が 1 でない（${sum}）`);
});

test('根性ジムの練習倍率は回復力で決まり、回復力が高いほどどのジムより伸びる', () => {
  // 値そのものは T-117 で企画書（回復力40で0.9、100で1.5）から変えた。
  // 企画書の値では入門時の回復力（15前後）で下限に張り付き、I6 を満たせなかった。
  // ここでは「式の形」と「ほかのジムとの関係」を守る
  const t = config.gyms.find((g) => g.key === 'spirit').trainingByRecovery;
  const rate = (recovery) => Math.min(t.max, Math.max(t.min, t.base + (recovery - t.at) * t.perPoint));
  assert.strictEqual(rate(t.at), t.base, '基準の回復力で base にならない');
  assert.strictEqual(rate(0), t.min, '下限が効いていない');
  assert.strictEqual(rate(1000), t.max, '上限が効いていない');
  assert.ok(rate(20) < rate(60) && rate(60) < rate(80), '回復力が上がると伸びるようになっていない');
  // 回復力が高い選手は、序列のないほかのジムより伸びる（企画書「根性ジムの練習倍率」の意図）
  const science = config.gyms.find((g) => g.key === 'science').training.ace;
  const richAce = config.gyms.find((g) => g.key === 'rich').training.ace;
  assert.ok(rate(80) > science && rate(80) > richAce, '回復力80で科学ジムや金満ジムのエースを超えない');
  // 入門時（回復力15前後）で下限に張り付かない
  assert.ok(rate(15) > t.min, '入門時の回復力で下限に張り付く');
});

test('同じ級にいる選手の総合の中心は、段階が上がるほど高い', () => {
  const t = config.gymRank.thresholdByStage;
  assert.ok(t.highschool < t.cb && t.cb < t.a && t.a < t.ranked, '段階の順になっていない');
  // D-039：序列はジム内の順位。仲間の上位何割までが二番手か
  assert.ok(config.gymRank.secondTopRatio > 0 && config.gymRank.secondTopRatio < 1);
  // 序列ごとのマッチメイクは、上位ほど先に組まれる
  const r = config.gymRank;
  assert.ok(r.ace.matchmaking > r.second.matchmaking, 'エースと二番手でマッチメイクが同じ');
  assert.ok(r.second.matchmaking > r.buried.matchmaking, '二番手と埋もれでマッチメイクが同じ');
  assert.ok(r.buried.matchmaking > 0, '埋もれると試合がまったく組まれない');
  // 序列を決める仲間の情報が、序列のあるジムにそろっている
  for (const g of config.gyms) {
    if (!g.hasRank) continue;
    assert.ok(g.stable && g.stable.mates >= 1 && g.stable.spread > 0, g.label + ' に stable がない');
  }
});

test('試合は結果7つで、勝ちのほうが伸びて怪我が少ない', () => {
  const r = Object.fromEntries(config.fight.results.map((x) => [x.key, x]));
  assert.strictEqual(config.fight.results.length, 7);
  assert.ok(r.koWin.growth > r.decisionWin.growth, 'KO勝ちが判定勝ちより伸びない');
  assert.ok(r.decisionWin.growth > r.decisionLoss.growth, '判定勝ちが判定負けより伸びない');
  assert.strictEqual(r.koLoss.growth, 0, 'KO負けで伸びている');
  assert.ok(r.koLoss.injuryRate > r.koWin.injuryRate, 'KO負けのほうが怪我が少ない');
  assert.ok(r.koWin.rankDelta > 0 && r.koLoss.rankDelta < 0);
});

test('試合の種類は、大きい試合ほど相手が強く、伸びも大きい', () => {
  const k = Object.fromEntries(config.fight.kinds.map((x) => [x.key, x]));
  const ladder = ['c4', 'b6', 'a10', 'rankingBout', 'titleDomestic', 'titlePacific', 'titleWorld'];
  for (let i = 1; i < ladder.length; i++) {
    assert.ok(k[ladder[i]].opponent > k[ladder[i - 1]].opponent, `${ladder[i]} の相手が前の段以下`);
  }
  // 王座戦は12ラウンドで、伸びがいちばん大きい
  for (const key of ['titleDomestic', 'titlePacific', 'titleWorld', 'defense']) {
    assert.strictEqual(k[key].rounds, 12, `${key} が12ラウンドでない`);
  }
  assert.ok(k.defense.growth < k.titleDomestic.growth, '防衛戦が王座戦より伸びている');
  assert.ok(k.defense.growth > k.a10.growth, '防衛戦が10回戦より伸びない');
  assert.strictEqual(k.defense.opponent, null, '防衛戦の相手はその王座の基準から作る');
  assert.ok(config.fight.defenseOpponentPerCount > 0, '防衛を重ねても相手が強くならない');
  // ラウンドが長いほどスタミナが重い
  const w = config.fight.staminaWeightByRounds;
  assert.ok(w[4] < w[6] && w[6] < w[10] && w[10] < w[12], 'ラウンドとスタミナの重みが合っていない');
  for (const kind of config.fight.kinds) {
    assert.ok(w[kind.rounds] !== undefined, `${kind.key} の ${kind.rounds}R にスタミナの重みがない`);
  }
});

test('アマの大会は5段で、勝ち上がるほど伸びとライセンスが良くなる', () => {
  const st = config.amateur.stages;
  assert.strictEqual(st.length, 5);
  for (let i = 1; i < st.length; i++) {
    assert.ok(st[i].growth > st[i - 1].growth, `${st[i].label} の伸びが前の段以下`);
    assert.ok(st[i].evaluation > st[i - 1].evaluation, `${st[i].label} の評価が前の段以下`);
  }
  assert.strictEqual(st[3].license, 'testExempt', '全国ベスト8でプロテスト免除にならない');
  assert.strictEqual(st[4].license, 'classB', '全国優勝でB級から始められない');
  assert.strictEqual(config.amateur.twoNationalWinsLicense, 'classA');
  assert.strictEqual(config.amateur.tournaments.length, 2, 'アマの大会は春と秋の2回');
});

test('怪我は3段で、確率の合計が 1。重傷だけが引退になる', () => {
  const sev = config.injury.severity;
  assert.strictEqual(sev.length, 3);
  const sum = sev.reduce((a, s) => a + s.rate, 0);
  assert.ok(Math.abs(sum - 1) < 1e-9, `怪我の内訳の合計が 1 でない（${sum}）`);
  assert.strictEqual(sev.filter((s) => s.retire).length, 1, '引退になる怪我が1つでない');
  assert.strictEqual(sev.find((s) => s.retire).key, 'severe');
  assert.strictEqual(sev.find((s) => s.retire).retire, 'doctorStop');
  // 回復力が上がると怪我が減る
  const f = config.injury.recoveryFactor;
  const factor = (r) => Math.max(f.min, 1 - (r - f.at) * f.perPoint);
  assert.ok(factor(100) < factor(60) && factor(60) < factor(20), '回復力を上げても怪我が減らない');
  assert.ok(Math.abs(factor(20) - 1) < 1e-9, '回復力20で等倍にならない');
});

test('特殊能力は重なったキーがなく、持てるのは5つまで', () => {
  const all = [...config.perks.talents, ...config.perks.rare, ...config.perks.minus];
  const keys = all.map((p) => p.key);
  assert.strictEqual(new Set(keys).size, keys.length, '特殊能力のキーが重なっている');
  const labels = all.map((p) => p.label);
  assert.strictEqual(new Set(labels).size, labels.length, '特殊能力の名前が重なっている');
  assert.strictEqual(config.perks.max, 5);
  // 〇〇の才は能力ごとにちょうど1つ
  assert.strictEqual(config.perks.talents.length, config.abilityKeys.length);
  const abilityOf = config.perks.talents.map((t) => t.ability);
  assert.deepStrictEqual([...abilityOf].sort(), [...config.abilityKeys].sort());
  // マイナスだけが評価を下げる
  for (const p of config.perks.minus) assert.ok(p.evaluation < 0, `${p.label} の評価が下がらない`);
  for (const p of [...config.perks.talents, ...config.perks.rare]) assert.ok(p.evaluation > 0, `${p.label} の評価が上がらない`);
});

test('先輩は3人まで、合計の上限はない（M6 の T-603 で totalCap・fightPowerCap を消した。D-142 (4)）', () => {
  assert.strictEqual(config.seniors.max, 3);
  assert.ok(!('totalCap' in config.seniors));
  assert.ok(!('fightPowerCap' in config.seniors));
  // 評価ランクが高いほどボーナスが大きい
  const b = config.seniors.bonusByRank;
  assert.ok(b.S > b.A && b.A > b.B && b.B > b.C && b.C >= b.D);
  // 相性は4通りで、同じスタイルで階級が近いのがいちばん高い
  assert.strictEqual(config.seniors.affinity.length, 4);
  const rates = config.seniors.affinity.map((a) => a.rate);
  assert.strictEqual(Math.max(...rates), config.seniors.affinity[0].rate);
  // 最高位の補正は、上の王座ほど大きい（企画書「成長ボーナス」）。
  // ただし3つの王座の値は T-117 でそろえた（I11：3ルートの評価の差を8以内にする）。
  // 守るのは「王座 > ランカー > ランカーに届かず」の順と、上の王座が下を下回らないこと
  const t = config.seniors.evaluationBonus.byBestTitle;
  assert.ok(t.world >= t.pacific && t.pacific >= t.domestic, '上の王座の補正が下の王座より小さい');
  assert.ok(t.domestic > t.ranked && t.ranked > t.none, '王座・ランカー・届かずの順になっていない');
  // 防衛の補正は、合計の上限が最高位の差より大きい（長く防衛した国内王者が報われる）
  assert.ok(config.seniors.evaluationBonus.defenseCap > t.world - t.domestic);
});

test('王座は3段で、上に挑む順につながっている', () => {
  const titles = config.career.titles;
  assert.strictEqual(titles.length, 3);
  assert.deepStrictEqual(titles.map((t) => t.key), ['domestic', 'pacific', 'world']);
  for (let i = 0; i < titles.length - 1; i++) {
    assert.strictEqual(titles[i].next, titles[i + 1].key, `${titles[i].label} の次が合っていない`);
  }
  assert.strictEqual(titles[titles.length - 1].next, null, '世界王座の上がある');
  // 王座ごとに、試合の種類と階級の壁が決まっている
  const kinds = new Set(config.fight.kinds.map((k) => k.key));
  for (const t of titles) {
    assert.ok(kinds.has(t.fight), `${t.label} の試合の種類がない`);
    for (const c of config.weightClasses) {
      assert.ok(typeof c[t.wall] === 'number', `${c.label} に ${t.wall} がない`);
    }
  }
});

test('引退はドクターストップだけが保存されない（ユーザーの決定、2026-12-08）', () => {
  const endings = config.career.endings;
  const notSaved = endings.filter((e) => !e.saved);
  assert.strictEqual(notSaved.length, 1, '保存されない引退が1つでない');
  assert.strictEqual(notSaved[0].key, 'doctorStop');
  // 勇退・勧告・自分でやめる・年齢上限は保存する
  for (const key of ['honorable', 'advised', 'quit', 'ageLimit', 'proTestFailed']) {
    const e = endings.find((x) => x.key === key);
    assert.ok(e, `${key} の引退がない`);
    assert.strictEqual(e.saved, true, `${key} が保存されない`);
  }
});

test('勇退は年齢か防衛回数で選べるようになる', () => {
  const h = config.career.honorableRetire;
  assert.strictEqual(h.minAge, 28);
  assert.strictEqual(h.minDefenses, 3);
  assert.ok(config.career.hardRetireAge > h.minAge, '年齢上限が勇退の条件より早い');
});

test('引退勧告は断れて、回数に上限がある', () => {
  const a = config.career.advice;
  assert.ok(a.maxRefusals >= 1, '断れない');
  assert.strictEqual(a.maxRefusals, 3);
  assert.ok(a.conditions.length >= 1);
  assert.ok(config.training.distrustRate < 1, '断っても練習が落ちない');
});

test('劣化は年齢の順に重くなり、テクニックには効かない', () => {
  const rows = config.aging.byAge;
  for (let i = 1; i < rows.length; i++) {
    assert.ok(rows[i].from > rows[i - 1].from, '年齢の帯が順になっていない');
    assert.ok(rows[i].trainingRate <= rows[i - 1].trainingRate, `${rows[i].from}歳で練習が上がっている`);
  }
  for (const row of rows) {
    if (!row.decline) continue;
    for (const key of Object.keys(row.decline)) {
      assert.ok(config.abilityKeys.includes(key), `劣化の ${key} が知らない能力`);
      assert.ok(!config.aging.noDecline.includes(key), `${key} は劣化しない約束`);
      assert.ok(row.decline[key] < 0, `${row.from}歳の ${key} が増えている`);
    }
  }
  assert.ok(config.aging.noDecline.includes('technique'), 'テクニックが劣化する');
  // 劣化が始まる年齢は、どこかの帯の始まりと合っている
  assert.ok(rows.some((r) => r.from === config.aging.declineStartAge));
});

test('モードは通常と接待の2つで、接待ほど当たりやすく、育つ選手は小粒になる（M6 の T-603。D-144 (8)）', () => {
  const m = Object.fromEntries(config.modes.map((x) => [x.key, x]));
  assert.deepStrictEqual(config.modes.map((x) => x.key), ['normal', 'veryEasy']);
  assert.deepStrictEqual(config.modes.map((x) => x.label), ['通常', '接待']);
  // 前の接待は legacyModes に、キーと名前と読み替え先だけ（モードの値は持たない）
  assert.deepStrictEqual(config.legacyModes, [{ key: 'easy', label: '旧接待', replacedBy: 'veryEasy' }]);
  // モードごとの能力の上限は消した（全体の上限 100 は残す。能力の上限は素質の天井）
  for (const x of config.modes) assert.ok(!('abilityCap' in x), x.key + ' に abilityCap が残っている');
  assert.strictEqual(config.abilityCap, 100);
  // 特大以上は接待ほど出やすい
  assert.ok(m.normal.hugeMultiplier < m.veryEasy.hugeMultiplier);
  // 成長の補正は接待が低い（企画書14節：通常1.0、接待0.8）
  assert.strictEqual(m.normal.growthRate, 1.0);
  assert.strictEqual(m.veryEasy.growthRate, 0.8);
  // 素質の天井の補正（企画書3節・14節：通常 +2、接待 −4）。いちばん強い選手は通常で作れる
  assert.ok(m.normal.ceilingOffset > m.veryEasy.ceilingOffset);
  // 相手は接待ほど弱く（試合の種類ごと。M6 の T-604b。一律の opponentOffset は消した）、怪我も少ない
  for (const x of config.modes) assert.ok(!('opponentOffset' in x), x.key + ' に opponentOffset が残っている');
  // 回10b（D-149 (4)(5)）で接待のランキング戦・防衛戦は 0 にし（ランキング戦は釣り合う相手を入れた）、4回戦・6回戦に補正を足した。
  // 接待の補正は どの種類も 0 以下、王座戦と4回戦・6回戦は 0 より小さい。通常はどの種類も 0
  for (const kind of config.fight.kinds) {
    const k = kind.key;
    assert.strictEqual(m.normal.opponentOffsetByKind[k] || 0, 0, '通常の ' + k);
    assert.ok((m.veryEasy.opponentOffsetByKind[k] || 0) <= 0, '接待の ' + k);
  }
  for (const k of ['c4', 'b6', 'titleDomestic', 'titlePacific', 'titleWorld']) assert.ok(m.veryEasy.opponentOffsetByKind[k] < 0, '接待の ' + k);
  assert.ok(m.normal.injuryRate > m.veryEasy.injuryRate);
  // 接待は重傷が出ない（ユーザーの決定、2026-12-08。前の超接待のもの）
  assert.strictEqual(m.normal.severeInjury, true);
  assert.strictEqual(m.veryEasy.severeInjury, false);
  // 接待の天才型は出やすいが中身は控えめ（天井の補正も +0）
  assert.ok(m.veryEasy.geniusRate > m.normal.geniusRate);
  assert.ok(m.veryEasy.geniusBonus < m.normal.geniusBonus);
  assert.ok(m.veryEasy.ceilingGenius < m.normal.ceilingGenius);
  // ゾーンの確率は modes の値を使う（zone.enterRate は通常モードと同じ）
  assert.strictEqual(config.zone.enterRate, m.normal.zoneRate);
});

test('称号は config を正とし、キーと名前が重ならない', () => {
  const titles = config.result.titles;
  assert.ok(titles.length >= 10, '称号が少なすぎる');
  const keys = titles.map((t) => t.key);
  assert.strictEqual(new Set(keys).size, keys.length, '称号のキーが重なっている');
  const labels = titles.map((t) => t.label);
  assert.strictEqual(new Set(labels).size, labels.length, '称号の名前が重なっている');
  for (const t of titles) {
    assert.ok(t.label && t.note && t.cond, `${t.key} に名前・説明・条件のどれかがない`);
  }
  // 引退の形を条件にする称号は、知っている引退の形だけを指す
  const endings = new Set(config.career.endings.map((e) => e.key));
  for (const t of titles) {
    if (t.cond.ending) assert.ok(endings.has(t.cond.ending), `${t.key} の引退の形 ${t.cond.ending} が知らない`);
    if (t.cond.bestTitle) {
      assert.ok(config.career.titles.some((x) => x.key === t.cond.bestTitle), `${t.key} の王座 ${t.cond.bestTitle} が知らない`);
    }
  }
});
