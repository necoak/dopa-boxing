'use strict';
// 特殊能力（T-112）。Dopa.perk。
// 企画書「特殊能力」。節目の抽選は 克服 → 開眼 → 継承 の順。持てるのは5つまで。
// 名前は既存のボクシングゲームの能力名を避ける（config.perks を正とする）。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});

  const perk = {};

  perk.all = function () {
    const p = Dopa.config.perks;
    return p.talents.concat(p.rare, p.minus);
  };

  perk.get = function (key) {
    return Dopa.util.find(perk.all(), key);
  };

  perk.kindOf = function (key) {
    const p = Dopa.config.perks;
    if (Dopa.util.find(p.talents, key)) return 'talent';
    if (Dopa.util.find(p.rare, key)) return 'rare';
    if (Dopa.util.find(p.minus, key)) return 'minus';
    return 'unknown';
  };

  perk.isMinus = function (key) {
    return perk.kindOf(key) === 'minus';
  };

  // 評価への補正の合計（企画書「特殊能力」の評価の列）
  perk.evaluationOf = function (keys) {
    let sum = 0;
    for (const key of keys || []) {
      const def = perk.get(key);
      if (def) sum += def.evaluation || 0;
    }
    return sum;
  };

  // 興行の目玉：マッチメイクの倍率と評価のおまけ
  perk.matchmakingRate = function (keys) {
    if ((keys || []).indexOf('headliner') < 0) return 1;
    return Dopa.util.find(Dopa.config.perks.rare, 'headliner').effect.matchmaking;
  };

  perk.evaluationExtra = function (keys) {
    if ((keys || []).indexOf('headliner') < 0) return 0;
    return Dopa.util.find(Dopa.config.perks.rare, 'headliner').effect.evaluationBonus;
  };

  perk.ignoreHalfGrowth = function (keys) {
    return (keys || []).indexOf('noCeiling') >= 0;
  };

  // 節目の抽選（企画書「手に入れ方」）。克服 → 開眼 → 継承 の順。
  // ctx: { perks, gymKey, seniors, inheritedFrom, ownStyle }
  // 戻り値：{ perks（新しい一覧）, overcome, gained, inherited, inheritedFrom }
  perk.milestone = function (rng, ctx) {
    const config = Dopa.config;
    const cfg = config.perks;
    const gymDef = Dopa.gym.get(ctx.gymKey);
    let held = (ctx.perks || []).slice();
    const overcome = [];
    const gained = [];
    const inherited = [];
    const inheritedFrom = Object.assign({}, ctx.inheritedFrom || {});

    // 1. 克服：持っているマイナス能力ごとに別々に抽選
    for (const key of held.slice()) {
      if (!perk.isMinus(key)) continue;
      if (rng.chance(cfg.overcomeRate)) {
        held = held.filter((k) => k !== key);
        overcome.push(key);
      }
    }

    const room = () => held.length < cfg.max;

    // 2. 開眼：通常（〇〇の才）とレアを別々に抽選。ジムの開眼倍率がかかる
    if (room() && rng.chance(cfg.insight.normalRate * gymDef.insight)) {
      const candidates = cfg.talents.filter((t) => held.indexOf(t.key) < 0);
      if (candidates.length) {
        const key = rng.pick(candidates).key;
        held.push(key);
        gained.push(key);
      }
    }
    if (room() && rng.chance(cfg.insight.rareRate * gymDef.insight)) {
      const candidates = cfg.rare.filter((t) => held.indexOf(t.key) < 0);
      if (candidates.length) {
        const key = rng.pick(candidates).key;
        held.push(key);
        gained.push(key);
      }
    }

    // 3. 継承：先輩一人ひとりについて抽選。1人から受け継ぐのは1プレイに1つまで
    for (const senior of ctx.seniors || []) {
      if (!room()) break;
      if ((inheritedFrom[senior.id] || 0) >= config.seniors.inherit.perSeniorPerRun) continue;
      let rate = config.seniors.inherit.base;
      if (senior.style === ctx.ownStyle) rate += config.seniors.inherit.sameStyle;
      if (senior.bestTitle === 'world') rate += config.seniors.inherit.worldChampion;
      if (!rng.chance(rate)) continue;
      const candidates = (senior.perks || []).filter((k) => !perk.isMinus(k) && held.indexOf(k) < 0);
      if (!candidates.length) continue;
      const key = rng.pick(candidates);
      held.push(key);
      inherited.push({ perk: key, from: senior.name, seniorId: senior.id });
      inheritedFrom[senior.id] = (inheritedFrom[senior.id] || 0) + 1;
    }

    return { perks: held, overcome, gained, inherited, inheritedFrom };
  };

  // 超特大以上のリールで「〇〇の才」を得る抽選（企画書「手に入れ方」）
  perk.fromReel = function (rng, abilityKey, held) {
    const cfg = Dopa.config.perks;
    if ((held || []).length >= cfg.max) return null;
    const def = cfg.talents.find((t) => t.ability === abilityKey);
    if (!def || held.indexOf(def.key) >= 0) return null;
    if (!rng.chance(Dopa.config.reel.talentFromReelRate)) return null;
    return def.key;
  };

  Dopa.perk = perk;
})(typeof globalThis !== 'undefined' ? globalThis : this);
