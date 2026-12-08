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
  gym.rankThreshold = function (key, stage) {
    const def = gym.get(key);
    const base = Dopa.config.gymRank.thresholdByStage[stage];
    return base + (def.rankThresholdOffset || 0);
  };

  // エースを取れる確率（画面の目安にも使う）。基準ちょうどで50%、+5で約85%
  gym.aceChance = function (key, total, stage) {
    const def = gym.get(key);
    if (!def.hasRank) return 1;
    return Dopa.util.logistic(total - gym.rankThreshold(key, stage), Dopa.config.gymRank.logisticScale);
  };

  // 二番手以上になれる確率（画面の目安）
  gym.secondOrBetterChance = function (key, total, stage) {
    const def = gym.get(key);
    if (!def.hasRank) return 1;
    const ace = gym.aceChance(key, total, stage);
    const second = Dopa.util.logistic(
      total - (gym.rankThreshold(key, stage) + Dopa.config.gymRank.secondOffset),
      Dopa.config.gymRank.logisticScale
    );
    return ace + (1 - ace) * second;
  };

  // 序列の判定。序列のないジムは null（全員エース扱い）。
  // keepAce が true なら、いまエースの選手は判定し直さない（級が上がるまで外れない）
  gym.judgeRank = function (rng, key, total, stage, currentRank, keepAce) {
    const def = gym.get(key);
    if (!def.hasRank) return null;
    if (keepAce && currentRank === 'ace' && Dopa.config.gymRank.aceKeepsUntilClassUp) return 'ace';
    if (rng.chance(gym.aceChance(key, total, stage))) return 'ace';
    const secondChance = Dopa.util.logistic(
      total - (gym.rankThreshold(key, stage) + Dopa.config.gymRank.secondOffset),
      Dopa.config.gymRank.logisticScale
    );
    if (rng.chance(secondChance)) return 'second';
    return 'buried';
  };

  // 出稽古ジムの当たり年（毎期抽選）。ほかのジムは null
  gym.drawLottery = function (rng, key) {
    const def = gym.get(key);
    if (!def.lottery) return null;
    const row = rng.weighted(def.lottery);
    return { key: row.key, label: row.label, training: row.training, enterZone: !!row.enterZone };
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
