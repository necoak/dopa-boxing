'use strict';
// 試合（T-107）。Dopa.fight。
// 企画書「試合」（勝敗の決め方／結果と伸び／アマ（高校）の大会／試合の演出）。
// 相手の名前は架空（CLAUDE.md）。試合力の合成はスタイルの重みで行う（企画書「総合と評価」）。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});

  const fight = {};

  // 相手の名前（架空の造語の姓 + 名）。M6 の T-604b（M5 の T-509 の1。D-080 (1)）で、既存の作品の登場人物や
  // 実在の有名人の姓と強く結びつく4つを造語の姓に替えた（猪狩 → 鋼原、月影 → 朧谷、釘宮 → 迅堂、竜崎 → 砕山）。
  // 並びと数は変えない（引く乱数は同じ）
  const OPP_FAMILY = ['大峰', '鷲尾', '鬼頭', '神代', '荒木田', '鋼原', '朧谷', '迅堂', '砕山', '岩戸', '颯崎', '虎走', '雷見', '銀林', '牙城', '闘馬'];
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
    // 先輩（スパーの質）：合計の成長ボーナス（%）× 0.2（上限なし。M6 の T-603）
    if (ctx.seniorBonus) {
      const v = ctx.seniorBonus * 100 * config.seniors.fightPowerPerPercent;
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

  // 相手の試合力から、ゆらぎ（config.fight.opponentJitter）だけを除いたもの。乱数を引かない。
  // 本番の試合（opponentPower）と、王座を獲ったあとの選択に出す勝率の目安（T-202 の E1）が
  // 同じ式を使うように分けた。ゆらぎは opponentPower が最後に1回だけ引く（引く順は分ける前と同じ）
  // ctx: { kindKey, weightClass, titleKey, defenses, ranked, rankPos, gymRank, shift, mode, amaRound, ownPower }
  fight.opponentBasePower = function (ctx) {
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
    // モード（試合の種類ごと。M6 の T-604b。docs/api.md 7節 M6-6）
    const modeOff = fight.modeOffset(ctx.mode, ctx.kindKey);
    if (modeOff) {
      value += modeOff;
      parts.mode = modeOff;
    }
    // 釣り合う相手（企画書8節「相手の決め方」。D-149 (1)。M6 の回10b）：ここまでの値（ゆらぎを足す前）に
    // weight ×（自分の試合力 ＋ bias − ここまでの値）を足す。ctx.ownPower（前の期の終わりの Dopa.outlook.cardOwnPower）が
    // あるときだけ。乱数は引かない。重みは試合の種類ごと（config.fight.matchedOpponentByKind。ランキング戦だけ）
    const mm = fight.matchedOpponent(ctx.kindKey);
    if (mm && typeof ctx.ownPower === 'number') {
      const add = mm.weight * (ctx.ownPower + mm.bias - value);
      if (add) {
        value += add;
        parts.match = Dopa.util.round(add, 2);
      }
    }
    return { value, parts };
  };

  // モードの相手の補正（docs/api.md 7節 M6-6。M6 の T-604b）。mode はモードの定義（config.modes の行）かキー。
  // config.modes[].opponentOffsetByKind の、その試合の種類の値（表にない種類は 0）。本番の試合（opponentBasePower）・
  // 挑戦の声の見込み（Dopa.career.titleHopeChance）・勝率の目安（E1。Dopa.outlook.fightDiff）が同じこの口を使う
  fight.modeOffset = function (mode, kindKey) {
    const def = typeof mode === 'string' ? Dopa.util.find(Dopa.config.modes, Dopa.util.resolveMode(mode)) : mode;
    const table = def && def.opponentOffsetByKind;
    if (!table) return 0;
    return table[kindKey] || 0;
  };

  // 釣り合う相手の行（config.fight.matchedOpponentByKind。D-149 (1)）。表にない種類・重み0は null
  fight.matchedOpponent = function (kindKey) {
    const table = Dopa.config.fight.matchedOpponentByKind;
    const row = table && table[kindKey];
    if (!row || !row.weight) return null;
    return { weight: row.weight, bias: row.bias || 0 };
  };

  // 相手の試合力（企画書「勝敗の決め方」2）＝ ゆらぎを除いた試合力 ＋ ゆらぎ
  // ctx: { kindKey, weightClass, titleKey, defenses, ranked, rankPos, gymRank, shift, mode, amaRound, ownPower }
  fight.opponentPower = function (rng, ctx) {
    const config = Dopa.config;
    const base = fight.opponentBasePower(ctx);
    const parts = base.parts;
    let value = base.value;
    const jitter = rng.between(-config.fight.opponentJitter, config.fight.opponentJitter);
    value += jitter;
    parts.jitter = jitter;

    return { value, parts };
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

  // 勝敗と決着、ラウンドごとの中身は Dopa.bout（src/engine/bout.js。M6 の T-604a）。
  // 前の fight.resolve・roundLog・koChance（勝敗をロジスティックで決め、ラウンドは見せ方だけ）は消した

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
