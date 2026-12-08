'use strict';
// 怪我（T-110）。Dopa.injury。
// 企画書「怪我」。超接待モードでは重傷（ドクターストップ）を出さない（D-006）。
// 画面に出す言い方は config.injury.labels（具体的な傷病名は出さない。D-004）。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});

  const injury = {};

  // 回復力の係数 = 1.0 − (回復力 − at) × perPoint（下限 min）
  injury.recoveryFactor = function (recovery) {
    const cfg = Dopa.config.injury.recoveryFactor;
    return Math.max(cfg.min, 1 - (recovery - cfg.at) * cfg.perPoint);
  };

  // 怪我の確率（企画書「怪我」の式）
  // ctx: { at: 'fight' | 'training', gymKey, styleKey, resultKey, shift, abilities, mode, perks }
  injury.chance = function (ctx) {
    const config = Dopa.config;
    const base = config.injury.base[ctx.at];
    const gymDef = Dopa.gym.get(ctx.gymKey);
    const style = Dopa.boxer.style(ctx.styleKey);
    const resultDef = ctx.resultKey ? Dopa.fight.result(ctx.resultKey) : null;
    const has = (k) => (ctx.perks || []).indexOf(k) >= 0;

    let p = base;
    p *= gymDef.injury;
    p *= style.injuryRate;
    if (resultDef) p *= resultDef.injuryRate;
    if (ctx.shift) p *= ctx.shift.injuryRate;
    p *= injury.recoveryFactor(ctx.abilities.recovery);
    p *= ctx.mode.injuryRate;
    if (has('fragile')) p *= Dopa.util.find(config.perks.minus, 'fragile').effect.injuryRate;
    return Dopa.util.clamp(p, 0, 1);
  };

  // 怪我したときの重さの内訳。
  // 超接待（mode.severeInjury が false）では重傷が出ず、その分は中傷に回る。
  // KO負けのあとだけ重傷を2倍にする
  injury.severityWeights = function (mode, afterKoLoss) {
    const config = Dopa.config.injury;
    const rows = config.severity.map((s) => ({ def: s, weight: s.rate }));
    const severe = rows.find((r) => r.def.key === 'severe');
    const mid = rows.find((r) => r.def.key === 'mid');
    if (!mode.severeInjury) {
      mid.weight += severe.weight;
      severe.weight = 0;
    } else if (afterKoLoss) {
      severe.weight *= config.severeAfterKoLossMultiplier;
    }
    return rows;
  };

  // 怪我の抽選。怪我しなければ null
  injury.draw = function (rng, ctx) {
    const p = injury.chance(ctx);
    if (!rng.chance(p)) return null;
    const afterKoLoss = ctx.resultKey === 'koLoss';
    const rows = injury.severityWeights(ctx.mode, afterKoLoss);
    const row = rng.weighted(rows, (r) => r.weight);
    const def = row.def;
    return {
      severity: def.key,
      label: def.label,
      note: Dopa.config.injury.labels[def.key],
      at: ctx.at,
      nextTrainingRate: def.nextTrainingRate || def.trainingRate || null,
      noFight: !!def.noFight,
      rankDelta: def.rankDelta || 0,
      retire: def.retire || null,
    };
  };

  Dopa.injury = injury;
})(typeof globalThis !== 'undefined' ? globalThis : this);
