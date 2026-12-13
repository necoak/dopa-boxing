'use strict';
// 試合（T-107）。Dopa.fight。
// 企画書「試合」（勝敗の決め方／結果と伸び／アマ（高校）の大会／試合の演出）。
// 相手の名前は架空（CLAUDE.md）。試合力の合成はスタイルの重みで行う（企画書「総合と評価」）。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});

  const fight = {};

  // 相手の名前（架空の造語の姓 + 名）
  const OPP_FAMILY = ['大峰', '鷲尾', '鬼頭', '神代', '荒木田', '猪狩', '月影', '釘宮', '竜崎', '岩戸', '颯崎', '虎走', '雷見', '銀林', '牙城', '闘馬'];
  const OPP_GIVEN = ['豪', '鉄平', '京介', '直人', '烈', '尊', '将太', '英明', '徹', '駿', '仁', '克也', '昇', '良', '巌'];

  fight.kind = function (key) {
    return Dopa.util.find(Dopa.config.fight.kinds, key);
  };

  fight.result = function (key) {
    return Dopa.util.find(Dopa.config.fight.results, key);
  };

  fight.staminaWeight = function (rounds) {
    const table = Dopa.config.fight.staminaWeightByRounds;
    if (table[rounds] !== undefined) return table[rounds];
    // 表にないラウンド数は、いちばん近いものを使う
    const keys = Object.keys(table).map(Number).sort((a, b) => a - b);
    let best = keys[0];
    for (const k of keys) if (Math.abs(k - rounds) < Math.abs(best - rounds)) best = k;
    return table[best];
  };

  // 自分の試合力（企画書「総合と評価」の「試合力」）
  // ctx: { abilities, style, perks, seniorBonus, zoneActive, shift, rounds, big, opponentStyle }
  fight.ownPower = function (ctx) {
    const config = Dopa.config;
    const style = Dopa.boxer.style(ctx.style);
    const shift = ctx.shift || { staminaToughnessRate: 1, powerRate: 1 };
    const perks = ctx.perks || [];
    const has = (k) => perks.indexOf(k) >= 0;

    const weights = {};
    for (const key of config.abilityKeys) weights[key] = style.weights[key] || 0;
    weights.stamina *= fight.staminaWeight(ctx.rounds);
    weights.stamina *= shift.staminaToughnessRate;
    weights.toughness *= shift.staminaToughnessRate;
    weights.power *= shift.powerRate;

    let sum = 0;
    let wsum = 0;
    for (const key of config.abilityKeys) {
      sum += ctx.abilities[key] * weights[key];
      wsum += weights[key];
    }
    const base = wsum > 0 ? sum / wsum : 0;

    const parts = { base: Dopa.util.round(base, 2) };
    let value = base;

    if (ctx.big) {
      if (has('bigStage')) {
        const v = Dopa.util.find(config.perks.rare, 'bigStage').effect.bigFightPower;
        value += v;
        parts.bigStage = v;
      }
      if (has('chokeUp')) {
        const v = Dopa.util.find(config.perks.minus, 'chokeUp').effect.bigFightPower;
        value += v;
        parts.chokeUp = v;
      }
    }
    // 先輩（スパーの質）：合計の成長ボーナス（%）× 0.2、上限 +3
    if (ctx.seniorBonus) {
      const v = Math.min(ctx.seniorBonus * 100 * config.seniors.fightPowerPerPercent, config.seniors.fightPowerCap);
      value += v;
      parts.seniors = Dopa.util.round(v, 2);
    }
    if (ctx.zoneActive) {
      value += config.zone.fightPowerBonus;
      parts.zone = config.zone.fightPowerBonus;
    }
    // スタイルの相性（じゃんけん）。不利な相手に当たると自分が下がる
    if (ctx.opponentStyle && config.styleMatchup.weakTo[style.key] === ctx.opponentStyle) {
      value += config.styleMatchup.penalty;
      parts.matchup = config.styleMatchup.penalty;
    }
    return { value, parts };
  };

  // 相手の試合力（企画書「勝敗の決め方」2）
  // ctx: { kindKey, weightClass, titleKey, defenses, ranked, rankPos, gymRank, shift, mode, amaRound }
  fight.opponentPower = function (rng, ctx) {
    const config = Dopa.config;
    const kind = fight.kind(ctx.kindKey);
    const wc = Dopa.weight.get(ctx.weightClass);
    const parts = {};
    let value;

    if (Array.isArray(kind.opponent)) {
      value = kind.opponent[0];
    } else if (kind.opponent === null) {
      // 防衛戦：その王座の基準
      const title = Dopa.util.find(config.career.titles, ctx.titleKey);
      value = fight.kind(title.fight).opponent;
    } else {
      value = kind.opponent;
    }
    parts.base = value;

    const isTitle = ctx.kindKey === 'defense' || /^title/.test(ctx.kindKey);
    if (isTitle) {
      // 王座戦・防衛戦は「階級の壁」
      const titleKey = ctx.kindKey === 'defense' ? ctx.titleKey : Dopa.config.career.titles.find((t) => t.fight === ctx.kindKey).key;
      const wall = wc[Dopa.util.find(config.career.titles, titleKey).wall];
      value += wall;
      parts.wall = wall;
      if (ctx.kindKey === 'defense') {
        const add = (ctx.defenses || 0) * config.fight.defenseOpponentPerCount;
        value += add;
        parts.defenses = Dopa.util.round(add, 2);
      }
    } else if (ctx.kindKey !== 'amaLocal' && ctx.kindKey !== 'amaNational') {
      // プロの通常の試合は「国内の層」
      value += wc.depth;
      parts.depth = wc.depth;
    }

    // ランキング：上位に行くほど相手が強い
    if (ctx.ranked && ctx.rankPos > 0 && !isTitle) {
      const add = (config.career.ranking.entryPosition + 1 - ctx.rankPos) * config.career.ranking.opponentPerStep;
      value += add;
      parts.ranking = Dopa.util.round(add, 2);
    }
    // ジム内の序列
    const gymBonus = Dopa.gym.opponentBonus(ctx.gymRank);
    if (gymBonus) {
      value += gymBonus;
      parts.gymRank = gymBonus;
    }
    // 階級のずれ（増量側）
    if (ctx.shift && ctx.shift.opponentBonus) {
      value += ctx.shift.opponentBonus;
      parts.classShift = ctx.shift.opponentBonus;
    }
    // モードの相手の割引（接待・超接待）。王座戦・防衛戦・ランキング戦に加えて、
    // プロのふつうの試合（4回戦・6回戦・10回戦）にも効かせる（T-170。D-057 で許された規則の形の
    // 変更）。経験値の基礎（growthRate）を下げても、C級〜A級のふつうの試合で足止めされて
    // ランカーに届かなくならないようにするため（T-117 で分かったこと）。
    // アマの大会は含めない（アマはトーナメントで、この相手の試合力を使わない。fight.amateurTournament）
    const isAmateur = ctx.kindKey === 'amaLocal' || ctx.kindKey === 'amaNational';
    if (!isAmateur && ctx.mode.opponentOffset) {
      value += ctx.mode.opponentOffset;
      parts.mode = ctx.mode.opponentOffset;
    }
    const jitter = rng.between(-config.fight.opponentJitter, config.fight.opponentJitter);
    value += jitter;
    parts.jitter = jitter;

    return { value, parts };
  };

  // 相手の試合力の真ん中の値（T-202 の E1。乱数を引かない）。
  // opponentPower が乱数を使うのは最後のばらつき（between）だけなので、そこに範囲の真ん中を返す
  // 使い捨ての代わりを渡す。ばらつきは ±opponentJitter で左右対称なので、真ん中は 0
  const CENTER = {
    between(min, max) {
      return (min + max) / 2;
    },
  };
  fight.opponentCenter = function (ctx) {
    return fight.opponentPower(CENTER, Object.assign({}, ctx, { opponentStyle: null })).value;
  };

  fight.makeOpponent = function (rng, ctx) {
    const styleKey = rng.pick(Dopa.config.styles).key;
    const power = fight.opponentPower(rng, Object.assign({}, ctx, { opponentStyle: null }));
    return {
      name: rng.pick(OPP_FAMILY) + rng.pick(OPP_GIVEN),
      style: styleKey,
      styleLabel: Dopa.boxer.style(styleKey).label,
      power: power.value,
      powerParts: power.parts,
    };
  };

  // KO の確率（企画書「勝敗の決め方」4）
  fight.koChance = function (attackPower, defendToughness, weightClassKey, perks, forLoss) {
    const cfg = Dopa.config.fight.ko;
    const wc = Dopa.weight.get(weightClassKey);
    const has = (k) => (perks || []).indexOf(k) >= 0;
    let p = Dopa.util.clamp(cfg.base + (attackPower - defendToughness) * cfg.perDiff, cfg.min, cfg.max);
    p *= wc.koRate;
    if (forLoss) {
      if (has('ironChin')) p *= Dopa.util.find(Dopa.config.perks.rare, 'ironChin').effect.koLossRate;
      if (has('wildSwing')) p *= Dopa.util.find(Dopa.config.perks.minus, 'wildSwing').effect.koLossRate;
    } else {
      if (has('oneShot')) p *= Dopa.util.find(Dopa.config.perks.rare, 'oneShot').effect.koWinRate;
      if (has('wildSwing')) p *= Dopa.util.find(Dopa.config.perks.minus, 'wildSwing').effect.koWinRate;
    }
    return Dopa.util.clamp(p, 0, 1);
  };

  // 勝敗と決着（企画書「勝敗の決め方」）
  // ctx: { own, opponentPower, abilities, weightClass, perks, rounds }
  fight.resolve = function (rng, ctx) {
    const cfg = Dopa.config.fight;
    const diff = ctx.own - ctx.opponentPower;

    // 引き分けは、差が小さく判定決着になったときに数%
    if (Math.abs(diff) <= cfg.drawDiffWindow && rng.chance(cfg.drawRate)) {
      return { key: 'draw', diff, finishRound: ctx.rounds, won: false, lost: false };
    }

    const won = rng.chance(Dopa.util.logistic(diff, cfg.logisticScale));
    if (won) {
      const p = fight.koChance(ctx.abilities.power, ctx.opponentPower, ctx.weightClass, ctx.perks, false);
      if (rng.chance(p)) {
        const tko = rng.chance(cfg.ko.tkoShare);
        return { key: tko ? 'tkoWin' : 'koWin', diff, finishRound: rng.between(1, ctx.rounds), won: true, lost: false };
      }
      return { key: 'decisionWin', diff, finishRound: ctx.rounds, won: true, lost: false };
    }
    const p = fight.koChance(ctx.opponentPower, ctx.abilities.toughness, ctx.weightClass, ctx.perks, true);
    if (rng.chance(p)) {
      const tko = rng.chance(cfg.ko.tkoShare);
      return { key: tko ? 'tkoLoss' : 'koLoss', diff, finishRound: rng.between(1, ctx.rounds), won: false, lost: true };
    }
    return { key: 'decisionLoss', diff, finishRound: ctx.rounds, won: false, lost: true };
  };

  // ラウンドごとの見せ方（勝敗には効かない。画面に出す数字を作るだけ）
  fight.roundLog = function (rng, ctx, outcome) {
    const show = Dopa.config.fight.roundShow;
    const rounds = Math.min(outcome.finishRound, ctx.rounds);
    const log = [];
    const ownPunchBase = show.punchesBase + ctx.abilities.speed * show.punchesPerSpeed;
    const landRate = Dopa.util.clamp(show.landedBase + ctx.abilities.technique * show.landedPerTechnique, 0.05, 0.6);
    const takenRate = Dopa.util.clamp(show.takenBase + ctx.abilities.defense * show.takenPerDefense, 0.04, 0.6);
    const oppPunchBase = show.punchesBase + ctx.opponentPower * show.punchesPerSpeed;
    for (let r = 1; r <= rounds; r += 1) {
      const last = r === rounds;
      const ownPunches = Math.max(1, Math.round(ownPunchBase + rng.between(-show.punchJitter, show.punchJitter)));
      const oppPunches = Math.max(1, Math.round(oppPunchBase + rng.between(-show.punchJitter, show.punchJitter)));
      const downRate = Dopa.util.clamp(Math.abs(outcome.diff) * show.downRatePerDiff, 0, show.downRateMax);
      let ownDown = 0;
      let oppDown = 0;
      if (last && (outcome.key === 'koWin' || outcome.key === 'tkoWin')) oppDown = 1;
      else if (last && (outcome.key === 'koLoss' || outcome.key === 'tkoLoss')) ownDown = 1;
      else if (outcome.diff > 0 && rng.chance(downRate)) oppDown = 1;
      else if (outcome.diff < 0 && rng.chance(downRate)) ownDown = 1;
      log.push({
        round: r,
        own: { punches: ownPunches, landed: Math.round(ownPunches * landRate), down: ownDown },
        opponent: { punches: oppPunches, landed: Math.round(oppPunches * takenRate), down: oppDown },
      });
    }
    return log;
  };

  // アマのトーナメント（企画書「アマ（高校）の大会」）。
  // 各回戦の相手に勝つたびに段が上がる。段 = 勝った回戦の数（0〜4）
  fight.amateurTournament = function (rng, ownPower) {
    const cfg = Dopa.config.amateur;
    let stage = 0;
    const rounds = [];
    for (let i = 0; i < cfg.roundOpponents.length; i += 1) {
      const opponent = cfg.roundOpponents[i];
      const p = Dopa.util.logistic(ownPower - opponent, cfg.logisticScale);
      const won = rng.chance(p);
      rounds.push({ opponent, won });
      if (!won) break;
      stage = i + 1;
    }
    const index = Dopa.util.clamp(stage, 0, cfg.stages.length - 1);
    return { stage: index, def: cfg.stages[index], rounds };
  };

  Dopa.fight = fight;
})(typeof globalThis !== 'undefined' ? globalThis : this);
