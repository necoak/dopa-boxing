'use strict';
// ジム（T-105）。Dopa.gym。
// 企画書「ジム」（種類／種類ごとの数値／根性ジムの練習倍率／出稽古ジムの当たり年／
// ジム内の序列／ジムの移籍）。ジム名は架空（CLAUDE.md。tools/check.mjs が検査する）。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});

  const gym = {};

  // ジム名の頭（架空の造語。実在のジム名を使わない）
  const PREFIX = ['青嵐', '不動', '曙', '剛心', '大鷲', '黎明', '蒼天', '轟雷', '金剛', '白虎', '紅蓮', '鋼羅', '疾雷', '天雲', '巌', '朔風'];

  gym.get = function (key) {
    return Dopa.util.find(Dopa.config.gyms, key);
  };

  // 入門のときの候補（企画書「ジム」：町ジムが必ず1つ、残り4種類からランダムに2つ）
  gym.candidates = function (rng) {
    const all = Dopa.config.gyms;
    const always = all.filter((g) => g.always).map((g) => g.key);
    const rest = all.filter((g) => !g.always).map((g) => g.key);
    const pickCount = Dopa.config.gymSelect.candidates - always.length;
    const picked = rng.shuffle(rest).slice(0, Math.max(0, pickCount));
    // 軽い順ではなく config の並びにそろえる（画面の並びを安定させる）
    const chosen = always.concat(picked);
    return all.filter((g) => chosen.indexOf(g.key) >= 0).map((g) => g.key);
  };

  gym.makeName = function (rng, key) {
    const def = gym.get(key);
    return rng.pick(PREFIX) + rng.pick(def.nameSuffixes);
  };

  // 序列の基準（企画書「ジム内の序列」の段階ごとの基準の総合 + ジムの offset）
  // ジム内の「同じ級の仲間」の強さの中心（D-039。ユーザーの決定、2026-12-08）。
  // 序列は、ジム全体の固定の基準ではなく、同じ級・同じ回戦の仲間との能力の順位で決まる
  gym.mateLevel = function (key, stage) {
    const def = gym.get(key);
    const base = Dopa.config.gymRank.thresholdByStage[stage];
    return base + (def.stable ? def.stable.level : 0);
  };

  // 仲間ひとりに勝っている（自分のほうが強い）確率の目安
  gym.mateBeatChance = function (key, total, stage) {
    const def = gym.get(key);
    if (!def.stable) return 1;
    // 仲間の強さは三角分布（半幅 spread）。目安なので、近い広がりのロジスティックで見る
    const scale = Math.max(0.5, def.stable.spread * Dopa.config.gymRank.spreadToScale);
    return Dopa.util.logistic(total - gym.mateLevel(key, stage), scale);
  };

  function binom(n, k) {
    let out = 1;
    for (let i = 0; i < k; i += 1) out = (out * (n - i)) / (i + 1);
    return out;
  }

  // 仲間の中で何人までなら二番手以上か
  gym.secondAllow = function (key) {
    const def = gym.get(key);
    if (!def.stable) return 0;
    return Math.floor(def.stable.mates * Dopa.config.gymRank.secondTopRatio);
  };

  // エースになれる確率（画面の目安にも使う）＝ 仲間全員より強い確率
  gym.aceChance = function (key, total, stage) {
    const def = gym.get(key);
    if (!def.hasRank) return 1;
    return Math.pow(gym.mateBeatChance(key, total, stage), def.stable.mates);
  };

  // 二番手以上になれる確率（画面の目安）＝ 自分より強い仲間が secondAllow 人以下
  gym.secondOrBetterChance = function (key, total, stage) {
    const def = gym.get(key);
    if (!def.hasRank) return 1;
    const p = gym.mateBeatChance(key, total, stage);
    const n = def.stable.mates;
    const allow = gym.secondAllow(key);
    let sum = 0;
    for (let k = 0; k <= allow; k += 1) sum += binom(n, k) * Math.pow(1 - p, k) * Math.pow(p, n - k);
    return Dopa.util.clamp(sum, 0, 1);
  };

  // 同じ級の仲間を引く（D-039）。仲間は「その級にいる specific な人たち」なので、
  // 級が変わるまで強さは変わらない。自分が伸びれば追い抜けるし、劣化すれば抜かれる
  gym.drawMates = function (rng, key, stage) {
    const def = gym.get(key);
    if (!def.stable) return [];
    const center = gym.mateLevel(key, stage);
    const out = [];
    for (let i = 0; i < def.stable.mates; i += 1) {
      const s = def.stable.spread;
      out.push(Dopa.util.round(center + (rng.float(-s, s) + rng.float(-s, s)) / 2, 2));
    }
    return out;
  };

  // いまの総合が、仲間の中で何番目か。序列のないジムは null（全員エース扱い）
  gym.rankAmong = function (key, total, mates) {
    const def = gym.get(key);
    if (!def.hasRank) return null;
    let stronger = 0;
    for (const m of mates || []) if (m > total) stronger += 1;
    if (stronger === 0) return 'ace';
    return stronger <= gym.secondAllow(key) ? 'second' : 'buried';
  };

  // 序列の判定（仲間を引いてから比べる。テストと道具のための入口）
  gym.judgeRank = function (rng, key, total, stage, currentRank, keepAce) {
    const def = gym.get(key);
    if (!def.hasRank) return null;
    if (keepAce && currentRank === 'ace' && Dopa.config.gymRank.aceKeepsUntilClassUp) return 'ace';
    return gym.rankAmong(key, total, gym.drawMates(rng, key, stage));
  };

  // 序列によるマッチメイクの倍率（D-039）。上位の選手から優先的に試合が組まれるので、
  // 下位は良い興行・良い相手が先に回されて後回しになる
  gym.matchmakingRate = function (key, rank) {
    const def = gym.get(key);
    const cfg = Dopa.config.gymRank;
    const row = rank && cfg[rank] ? cfg[rank] : null;
    const byRank = row && row.matchmaking !== undefined ? row.matchmaking : 1;
    return def.matchmaking * byRank;
  };

  // 出稽古ジムの当たり年（毎期抽選）。ほかのジムは null。
  // tag は抽選結果の短い言い方（大当たり・ふつう・外れ。docs/api.md 7節 E17。T-222。乱数は引かない）
  gym.drawLottery = function (rng, key) {
    const def = gym.get(key);
    if (!def.lottery) return null;
    const row = rng.weighted(def.lottery);
    return { key: row.key, label: row.label, training: row.training, enterZone: !!row.enterZone, tag: row.tag };
  };

  // 根性ジムの練習倍率（企画書「根性ジムの練習倍率」）
  // 練習倍率 = base + (回復力 − at) × perPoint （下限 min、上限 max）
  gym.spiritTrainingRate = function (recovery) {
    const t = gym.get('spirit').trainingByRecovery;
    return Dopa.util.clamp(t.base + (recovery - t.at) * t.perPoint, t.min, t.max);
  };

  // その期の、ジムと序列による練習の伸びの倍率
  gym.trainingRate = function (key, rank, abilities, lottery) {
    const def = gym.get(key);
    if (def.trainingByRecovery) return gym.spiritTrainingRate(abilities.recovery);
    if (def.lottery) return lottery ? lottery.training : 1;
    if (!def.hasRank) return def.training.ace;
    return def.training[rank || 'second'];
  };

  // 序列による試合の相手への補正（エースは −2、埋もれは +2）
  gym.opponentBonus = function (rank) {
    const cfg = Dopa.config.gymRank;
    if (rank === 'ace') return cfg.ace.opponentBonus;
    if (rank === 'buried') return cfg.buried.opponentBonus;
    return 0;
  };

  // 移籍の話（企画書「ジムの移籍」）。offerAt の節目で抽選。移籍先は今のジム以外から1つ
  gym.transferOffer = function (rng, currentKey, at) {
    if (Dopa.config.gymTransfer.offerAt.indexOf(at) < 0) return null;
    if (!rng.chance(Dopa.config.gymTransfer.offerRate)) return null;
    const others = Dopa.config.gyms.filter((g) => g.key !== currentKey).map((g) => g.key);
    const key = rng.pick(others);
    return { key, label: gym.get(key).label, name: gym.makeName(rng, key) };
  };

  Dopa.gym = gym;
})(typeof globalThis !== 'undefined' ? globalThis : this);
