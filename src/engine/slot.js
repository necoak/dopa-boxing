'use strict';
// 練習のスロットとドパゾーン、リールの計測（T-103・T-104）。Dopa.slot。
// 企画書「スロットの役」「リールの見せ方（能力ごとの「今期の計測」）」「ドパゾーン」
// 「練習（スロット）の伸びの倍率」。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});

  const slot = {};

  slot.tiers = function () {
    return Dopa.config.reel.tiers;
  };

  slot.tierIndex = function (key) {
    return Dopa.config.reel.tiers.findIndex((t) => t.key === key);
  };

  // 役の確率。補正（モード・天才型・ドパゾーン・特殊能力）をすべて掛けたあとで
  // 1回だけ、合計が1になるように割り戻す（企画書「スロットの役」）
  // ctx: { mode, genius, zoneActive, perks, abilityKey }
  slot.tierProbabilities = function (ctx) {
    const config = Dopa.config;
    const reel = config.reel;
    const bigFrom = slot.tierIndex(reel.bigTierFrom);
    const hugeFrom = slot.tierIndex(reel.hugeTierFrom);
    const perks = ctx.perks || [];
    const has = (k) => perks.indexOf(k) >= 0;

    // 〇〇の才：その能力の「大以上」が 1.3倍
    const talent = config.perks.talents.find((t) => t.ability === ctx.abilityKey);
    const talentOn = talent ? has(talent.key) : false;
    // 練習の鬼：伸びなしの確率が半分
    const demon = Dopa.util.find(config.perks.rare, 'trainingDemon');
    const demonOn = has('trainingDemon');

    const raw = reel.tiers.map((tier, i) => {
      let p = tier.prob;
      if (i >= hugeFrom) {
        p *= ctx.mode.hugeMultiplier;
        if (ctx.genius) p *= ctx.mode.geniusHugeMultiplier;
        if (ctx.zoneActive) p *= config.zone.hugeMultiplier;
      }
      if (i >= bigFrom && talentOn) p *= config.perks.talentBigMultiplier;
      if (i === 0 && demonOn) p *= demon.effect.noneTierRate;
      return { tier, prob: p };
    });

    let sum = 0;
    for (const row of raw) sum += row.prob;
    if (sum <= 0) return reel.tiers.map((tier) => ({ tier, prob: 1 / reel.tiers.length }));
    return raw.map((row) => ({ tier: row.tier, prob: row.prob / sum }));
  };

  slot.drawTier = function (rng, ctx) {
    const rows = slot.tierProbabilities(ctx);
    return rng.weighted(rows, (r) => r.prob).tier;
  };

  // 役の素の伸び（growth の幅から1つ）
  slot.rawGrowth = function (rng, tier) {
    return rng.between(tier.growth[0], tier.growth[1]);
  };

  // =========================================================================
  // 計測（企画書「リールの見せ方」）
  // =========================================================================
  function formatRate(value) {
    // 0.26 → 「2割6分」、0.30 → 「3割」、0.08 → 「8分」
    const total = Math.round(value * 100);
    const wari = Math.floor(total / 10);
    const bu = total % 10;
    if (wari === 0) return bu + '分';
    if (bu === 0) return wari + '割';
    return wari + '割' + bu + '分';
  }

  // abilityKey の計測。tierKey は止まった役、beforeValue はスピンの前の能力、stage は段階
  // 「能力ランクで1段ずらす」：A以上（70以上）は1段上、E以下（39以下）は1段下の数字を引く。
  // 表の両端は超えない。伸びの量と印は役のままで、ずらしの影響を受けない（企画書 V4）
  slot.metric = function (abilityKey, tierKey, beforeValue, stage) {
    const cfg = Dopa.config.reelMetrics;
    const def = cfg.byAbility[abilityKey];
    const tiers = Dopa.config.reel.tiers;
    const i = slot.tierIndex(tierKey);
    let step = i;
    if (beforeValue >= cfg.rankShift.upFrom) step += cfg.rankShift.up;
    else if (beforeValue <= cfg.rankShift.downTo) step += cfg.rankShift.down;
    step = Dopa.util.clamp(step, 0, def.steps.length - 1);

    const raw = def.steps[step];
    const scale = cfg.stageScale[stage] !== undefined ? cfg.stageScale[stage] : 1;
    let text;
    let value;
    if (def.kind === 'count') {
      value = Math.max(1, Math.round(raw * scale));
      text = value + def.unit;
    } else if (def.kind === 'rate') {
      value = raw;
      text = formatRate(raw);
    } else {
      // days：段階で変えない（疲労が抜けるまでの日数）
      value = raw;
      text = value + def.unit;
    }
    return {
      label: def.label,
      text,
      value,
      unit: def.unit,
      lowerIsBetter: !!def.lowerIsBetter,
      mark: i >= slot.tierIndex(Dopa.config.reel.superFrom) ? '！！' : i >= slot.tierIndex(Dopa.config.reel.bigTierFrom) ? '！' : '',
      tierLabel: tiers[i].label,
    };
  };

  // 出ていない期（埋もれ・試合が組まれない期）の見せ方
  slot.noMetric = function (tierKey) {
    const tiers = Dopa.config.reel.tiers;
    const i = slot.tierIndex(tierKey);
    return {
      label: Dopa.config.reelMetrics.noMetricLabel,
      text: null,
      value: null,
      unit: '',
      lowerIsBetter: false,
      mark: i >= slot.tierIndex(Dopa.config.reel.superFrom) ? '！！' : i >= slot.tierIndex(Dopa.config.reel.bigTierFrom) ? '！' : '',
      tierLabel: tiers[i].label,
    };
  };

  // =========================================================================
  // ドパゾーン（企画書「ドパゾーン」）
  // =========================================================================
  // zone: { active, terms }。forced は出稽古ジムの大当たりで強制突入するとき
  slot.zoneStep = function (rng, zone, mode, perks, forced) {
    const cfg = Dopa.config.zone;
    const has = (k) => (perks || []).indexOf(k) >= 0;
    const next = { active: zone.active, terms: zone.terms };
    let event = null;
    if (next.active) {
      if (next.terms >= cfg.maxTerms || !rng.chance(cfg.continueRate)) {
        next.active = false;
        next.terms = 0;
        event = 'zoneEnd';
      } else {
        next.terms += 1;
        event = 'zoneContinue';
      }
      // 強制突入は、続いているときは何もしない（すでにゾーン中）
      if (forced && !next.active) {
        next.active = true;
        next.terms = 1;
        event = 'zoneEnter';
      }
    } else {
      const zoneRate = Dopa.util.find(Dopa.config.perks.rare, 'zoneBody').effect.zoneRate;
      const rate = mode.zoneRate * (has('zoneBody') ? zoneRate : 1);
      if (forced || rng.chance(rate)) {
        next.active = true;
        next.terms = 1;
        event = 'zoneEnter';
      }
    }
    return { zone: next, event };
  };

  Dopa.slot = slot;
})(typeof globalThis !== 'undefined' ? globalThis : this);
