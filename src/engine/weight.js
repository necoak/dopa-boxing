'use strict';
// 階級（T-106）。Dopa.weight。
// 企画書「体格と適性階級」「階級」「適性からのずれ」「階級の変更」。
// 数値はすべて config.weightClasses / config.classShift / config.physique から読む。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});

  const weight = {};

  weight.list = function () {
    return Dopa.config.weightClasses;
  };

  weight.indexOf = function (key) {
    return Dopa.config.weightClasses.findIndex((c) => c.key === key);
  };

  weight.get = function (key) {
    return Dopa.util.find(Dopa.config.weightClasses, key);
  };

  // 身長 → 適性階級（キーの配列）。企画書「体格と適性階級」の表
  weight.fitClasses = function (height) {
    const rows = Dopa.config.physique.fitByHeight;
    for (const row of rows) if (height <= row.maxHeight) return row.classes.slice();
    return rows[rows.length - 1].classes.slice();
  };

  // 適性からの差。0 なら適性ちょうど。マイナスは減量（軽い側）、プラスは増量（重い側）
  weight.diffFromFit = function (fitClasses, key) {
    const idx = weight.indexOf(key);
    let best = null;
    for (const fit of fitClasses) {
      const d = idx - weight.indexOf(fit);
      if (best === null || Math.abs(d) < Math.abs(best)) best = d;
    }
    return best === null ? 0 : best;
  };

  // 選べる階級（適性とその ±selectableRange）。軽い順
  weight.selectable = function (fitClasses) {
    const classes = Dopa.config.weightClasses;
    const range = Dopa.config.classShift.selectableRange;
    const indexes = fitClasses.map((k) => weight.indexOf(k));
    const min = Dopa.util.clamp(Math.min.apply(null, indexes) - range, 0, classes.length - 1);
    const max = Dopa.util.clamp(Math.max.apply(null, indexes) + range, 0, classes.length - 1);
    const out = [];
    for (let i = min; i <= max; i += 1) out.push(classes[i].key);
    return out;
  };

  // 適性からのずれの効果。perks は特殊能力のキーの配列（減量の達人・減量苦）
  weight.shift = function (fitClasses, key, perks) {
    const cfg = Dopa.config.classShift;
    const diff = weight.diffFromFit(fitClasses, key);
    const out = { diff, staminaToughnessRate: 1, injuryRate: 1, powerRate: 1, opponentBonus: 0 };
    if (diff === 0) return out;
    const has = (k) => !!perks && perks.indexOf(k) >= 0;
    if (diff < 0) {
      // 減量。減量の達人でペナルティなし、減量苦で2倍
      if (has('weightMaster')) return out;
      const row = cfg.down.find((r) => r.diff === Math.abs(diff)) || cfg.down[cfg.down.length - 1];
      const mul = has('weightTrouble') ? Dopa.util.find(Dopa.config.perks.minus, 'weightTrouble').effect.downPenaltyMultiplier : 1;
      // 「ペナルティが2倍」：1からの下げ幅を2倍にし、怪我の増え幅も2倍にする
      out.staminaToughnessRate = Dopa.util.clamp(1 - (1 - row.staminaToughnessRate) * mul, 0, 1);
      out.injuryRate = 1 + (row.injuryRate - 1) * mul;
    } else {
      const row = cfg.up.find((r) => r.diff === diff) || cfg.up[cfg.up.length - 1];
      out.powerRate = row.powerRate;
      out.opponentBonus = row.opponentBonus;
    }
    return out;
  };

  Dopa.weight = weight;
})(typeof globalThis !== 'undefined' ? globalThis : this);
