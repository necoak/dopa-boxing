'use strict';
// ラウンドで回す試合（M6 の T-604a）。Dopa.bout。
// 企画書8節「勝敗の決め方」、10.5節「必殺技」。docs/api.md 6節 fightStarted・fightRound、7節 M6-5・M6-7。
// 両者が体力・スタミナ・メンタル（0〜100）を持つ。ラウンドの中の順は
//   出来 → 両者の手数と当てた数（整数）→ 被弾（体力の減り）→ ダウン（立てなければ KO）→ スタミナ → ラウンドの印 → メンタル。
// ラウンドの印は両者の当てた数の差とダウンの差だけで決まり、判定は印の数 → 奪われたダウン → 当てた数の合計で決まる。
// 乱数は呼ぶ側が渡す rng だけを使う（エンジンは、試合ごとに本の乱数から1回だけ引いた種で作る子の rng を渡す）。
// 元は T-602 の試作（docs/backlog.md M6「回1・回2 の測りの数」の T-602）。数はすべて config.fight.bout と config.skills。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const bout = {};

  const cfg = () => Dopa.config.fight.bout;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  // 表（ラウンド数 → 値）から引く。表にないラウンド数は、いちばん近いもの
  function byRounds(table, rounds) {
    if (table[rounds] !== undefined) return table[rounds];
    let best = null;
    for (const k of Object.keys(table)) {
      if (best === null || Math.abs(Number(k) - rounds) < Math.abs(best - rounds)) best = Number(k);
    }
    return table[best];
  }

  bout.skill = function (key) {
    return Dopa.util.find(Dopa.config.skills, key);
  };

  // 試合力の合成（Dopa.fight.ownPower の base と同じ式。特殊能力・先輩・ゾーン・相性は入れない）
  bout.composite = function (abilities, styleKey, rounds) {
    const style = Dopa.boxer.style(styleKey);
    const sw = Dopa.fight.staminaWeight(rounds);
    let s = 0;
    let w = 0;
    for (const k of Dopa.config.abilityKeys) {
      let wk = style.weights[k] || 0;
      if (k === 'stamina') wk *= sw;
      s += abilities[k] * wk;
      w += wk;
    }
    return w > 0 ? s / w : 0;
  };

  // 相手の能力の形（docs/api.md 7節 M6-5）：試合力とスタイルから作る。合成が power にそろう。100 を超えてよい。
  // rng を渡すと能力ごとに ±opponentAbilityJitter のゆらぎ（abilityKeys の順に1つずつ引く）
  bout.opponentAbilities = function (rng, power, styleKey, rounds) {
    const c = cfg();
    const style = Dopa.boxer.style(styleKey);
    const ab = {};
    for (const k of Dopa.config.abilityKeys) {
      const jitter = rng ? rng.between(-c.opponentAbilityJitter, c.opponentAbilityJitter) : 0;
      ab[k] = power + c.opponentShape[style.weights[k] || 0] + jitter;
    }
    const shift = power - bout.composite(ab, styleKey, rounds);
    for (const k of Dopa.config.abilityKeys) ab[k] = Dopa.util.round(ab[k] + shift, 1);
    return ab;
  };

  // ロジスティック分布のゆらぎ（尺度 s）
  function logisticNoise(rng, s) {
    const u = clamp(rng.next(), 1e-6, 1 - 1e-6);
    return s * Math.log(u / (1 - u));
  }
  // ほぼ正規のゆらぎ（一様4つの和。平均0・標準偏差 sd）
  function roundNoise(rng, sd) {
    const x = rng.next() + rng.next() + rng.next() + rng.next() - 2;
    return x * sd * Math.sqrt(3);
  }

  // 特殊能力のダウンの倍率（企画書8節の4。鉄の顎・大振りは受ける側、一発屋・大振りは倒す側）
  function perkRate(perks, field) {
    let r = 1;
    for (const p of perks || []) {
      const def = Dopa.util.find(Dopa.config.perks.rare, p) || Dopa.util.find(Dopa.config.perks.minus, p);
      if (def && def.effect && def.effect[field] !== undefined) r *= def.effect[field];
    }
    return r;
  }

  function makeSide(rng, side, rounds, tag) {
    const c = cfg();
    return {
      tag,
      power: side.power,
      ab: side.abilities,
      skills: side.skills || [],
      perks: side.perks || [],
      adviceRisk: !!side.adviceRisk,
      uses: {},
      hp: c.start.hp,
      st: c.start.stamina,
      mt: c.start.mental,
      form: logisticNoise(rng, byRounds(c.formScaleByRounds, rounds)),
      downs: 0,
      roundsWon: 0,
      landedTotal: 0,
      lostLast: false,
      risen: false,
      toughened: false,
      gassed: false,
    };
  }

  // 技を持っていて、1試合の上限に達していなければ、確率で出す（出たらスタミナとメンタルが動く）
  function tryUse(rng, s, def) {
    if (!def || s.skills.indexOf(def.key) < 0) return false;
    if ((s.uses[def.key] || 0) >= def.uses) return false;
    const p = clamp(def.base + (s.mt - 50) * def.perMental, 0, 1);
    if (!rng.chance(p)) return false;
    s.uses[def.key] = (s.uses[def.key] || 0) + 1;
    s.st = clamp(s.st - (def.cost || 0), 0, cfg().gaugeMax);
    s.mt = clamp(s.mt + cfg().mental.skill, 0, cfg().gaugeMax);
    return true;
  }

  // 持っている技のうち、発動の種類が when のもの（config.skills の順）
  function skillsOf(s, when) {
    const out = [];
    for (const def of Dopa.config.skills) if (def.when === when && s.skills.indexOf(def.key) >= 0) out.push(def);
    return out;
  }

  // ctx: { rounds, weightClass,
  //        own:      { power, abilities, skills, perks, adviceRisk },
  //        opponent: { power, abilities, skills, perks } }
  // 返す：{ key, won, lost, finishRound, rows, gauges, roundsWon, downs, landed, uses }
  //   rows は fightRound の中身（round・own・opponent・winner・happenings）の並び、gauges は始まりの値（fightStarted.gauges）
  bout.run = function (rng, ctx) {
    const c = cfg();
    const max = c.gaugeMax;
    const rounds = ctx.rounds;
    const wc = Dopa.weight.get(ctx.weightClass);
    const A = makeSide(rng, ctx.own, rounds, 'own');
    const B = makeSide(rng, ctx.opponent, rounds, 'opponent');
    const sides = [A, B];
    const other = (s) => (s === A ? B : A);
    const startHappen = { own: [], opponent: [] };

    // 試合の始めに出る技（上り調子）
    for (const s of sides) {
      for (const def of skillsOf(s, 'start')) {
        if (tryUse(rng, s, def)) {
          s.mt = clamp(s.mt + def.mental, 0, max);
          startHappen[s.tag].push(def.key);
        }
      }
    }
    const gauges = {
      own: { hp: Math.round(A.hp), stamina: Math.round(A.st), mental: Math.round(A.mt) },
      opponent: { hp: Math.round(B.hp), stamina: Math.round(B.st), mental: Math.round(B.mt) },
    };

    const dBase = byRounds(c.damage.baseByRounds, rounds);
    const downBase = byRounds(c.down.baseByRounds, rounds);
    const rows = [];
    let finish = null;

    for (let r = 1; r <= rounds && !finish; r += 1) {
      const used = { own: r === 1 ? startHappen.own.slice() : [], opponent: r === 1 ? startHappen.opponent.slice() : [] };
      const fx = {};
      for (const s of sides) fx[s.tag] = { rating: 0, punches: 0, direct: 0, swingDown: 0, takenRate: 1 };

      // 1. 出来
      const rating = {};
      for (const s of sides) {
        let v = s.power + s.form + (s.mt - 50) * c.mentalPerPoint;
        if (s.risen) v += bout.skill('phoenix').rating;
        if (s.toughened) v += bout.skill('superTough').rating;
        if (s.st < c.staminaLow) v -= (c.staminaLow - s.st) * c.staminaPenaltyPerPoint;
        rating[s.tag] = v + roundNoise(rng, c.roundSd);
      }
      // 攻めの必殺技（出来に足す）
      for (const s of sides) {
        const o = other(s);
        const f = fx[s.tag];
        for (const def of skillsOf(s, 'rush')) {
          if (s.st >= def.staminaAtLeast && tryUse(rng, s, def)) {
            f.rating += def.rating;
            f.punches += def.punches;
            used[s.tag].push(def.key);
          }
        }
        for (const def of skillsOf(s, 'counter')) {
          if ((s.hp < o.hp || s.mt < o.mt) && tryUse(rng, s, def)) {
            f.rating += def.rating;
            f.direct += def.counterDamage;
            used[s.tag].push(def.key);
          }
        }
        for (const def of skillsOf(s, 'desperate')) {
          if ((s.hp <= def.hpAtMost || s.adviceRisk) && tryUse(rng, s, def)) {
            f.rating += def.rating;
            used[s.tag].push(def.key);
          }
        }
        for (const def of skillsOf(s, 'swing')) {
          if (o.hp <= def.oppHpAtMost && tryUse(rng, s, def)) {
            used[s.tag].push(def.key);
            if (rng.chance(def.hit)) {
              f.rating += def.rating;
              f.direct += def.hitDamage;
              f.swingDown = def.downChance;
            } else {
              s.st = clamp(s.st - def.missCost, 0, max);
              f.rating -= def.missRating;
            }
          }
        }
      }
      for (const s of sides) rating[s.tag] += fx[s.tag].rating;
      const delta = rating.own - rating.opponent;

      // 守りの必殺技（相手の当てた数を減らす）
      for (const s of sides) {
        const mine = s === A ? delta : -delta;
        for (const def of skillsOf(s, 'dodge')) {
          if (mine < def.trigger && tryUse(rng, s, def)) {
            fx[s.tag].takenRate *= def.takenRate;
            used[s.tag].push(def.key);
          }
        }
        for (const def of skillsOf(s, 'guard')) {
          if ((s.lostLast || s.hp <= def.hpAtMost) && tryUse(rng, s, def)) {
            fx[s.tag].takenRate *= def.takenRate;
            used[s.tag].push(def.key);
          }
        }
      }

      // 2. 手数と当てた数（整数。当てた数は手数以下）
      const punches = {};
      const landed = {};
      for (const s of sides) {
        const p = c.punches;
        let n = p.base + ((s.ab.speed || 0) - 50) * p.perSpeed + rng.between(-p.jitter, p.jitter);
        if (s.st < c.staminaLow) n *= 1 - (c.staminaLow - s.st) * p.lowStaminaRate;
        punches[s.tag] = Math.max(p.min, Math.round(n + fx[s.tag].punches));
      }
      for (const s of sides) {
        const mine = s === A ? delta : -delta;
        const rate = clamp(c.landed.base * Math.exp(mine / c.landed.scale), c.landed.min, c.landed.max);
        const n = punches[s.tag] * rate * fx[other(s).tag].takenRate;
        landed[s.tag] = Math.min(punches[s.tag], Math.round(n));
      }

      // 3. 被弾（体力の減り）。当てた数とパンチ力・タフネスから
      const taken = {};
      for (const s of sides) {
        const att = other(s);
        const pf = Math.max(c.damage.powerMin, 1 + ((att.ab.power || 0) - (s.ab.toughness || 0)) * c.damage.powerPerPoint);
        const dmg = dBase * (landed[att.tag] / c.damage.landedRef) * pf + fx[att.tag].direct;
        taken[s.tag] = clamp(dmg, 0, c.damage.max);
      }
      for (const s of sides) {
        s.hp -= taken[s.tag];
        s.st = clamp(s.st - taken[s.tag] * c.stamina.damageDrain, 0, max);
      }

      // 4. ダウン（立てなければ KO）。被弾が大きく、体力が少ないほど起きやすい
      const downs = { own: 0, opponent: 0 };
      const counted = { own: false, opponent: false };
      const draws = {};
      for (const s of sides) {
        const att = other(s);
        let p = downBase * Math.pow(taken[s.tag] / dBase, c.down.damagePower);
        p *= (1 + c.down.hpWeight * (1 - clamp(s.hp, 0, max) / max)) * wc.koRate;
        p *= perkRate(s.perks, 'koLossRate') * perkRate(att.perks, 'koWinRate');
        p = clamp(p, 0, c.down.max);
        if (fx[att.tag].swingDown) p = Math.max(p, fx[att.tag].swingDown);
        draws[s.tag] = rng.chance(p);
      }
      for (const s of sides) {
        if (!draws[s.tag]) continue;
        downs[s.tag] = 1;
        s.downs += 1;
        s.hp -= c.down.hpLoss;
        // 立てない確率は、残りの体力と、倒した側のパンチ力 − 倒れた側のタフネス（KO の出やすさのスタイル差）で決まる
        const punch = Math.max(c.down.koPowerMin, 1 + ((other(s).ab.power || 0) - (s.ab.toughness || 0)) * c.down.koPowerPerPoint);
        const q = clamp(c.down.koOnDown * (1 + c.down.koHpWeight * (1 - clamp(s.hp, 0, max) / max)) * punch * wc.koRate, 0, c.down.koMax);
        let out = rng.chance(q);
        s.mt = clamp(s.mt + c.mental.downTaken, 0, max);
        other(s).mt = clamp(other(s).mt + c.mental.downScored, 0, max);
        // 超タフネス：ダウンしたとき、立って体力を戻す（1試合1回）。そのあとその試合の出来が上がる（D-148）。
        // 3度目のダウン（そのダウンで tkoDowns に届く）では出さない。抽選もしないので、1試合1回の権利も使わない（D-159 (1)）
        const thirdDown = s.downs >= c.down.tkoDowns;
        for (const def of thirdDown ? [] : skillsOf(s, 'rise')) {
          if (tryUse(rng, s, def)) {
            s.hp += def.recoverHp;
            out = false;
            s.toughened = true;
            used[s.tag].push(def.key);
          }
        }
        counted[s.tag] = out;
      }
      // 体力0：TKO。そのラウンドのダウン1つに数える（もうダウンしていれば増やさない）
      const lost = {};
      for (const s of sides) {
        let gone = counted[s.tag] || s.hp <= 0;
        // 不死鳥：KO・TKO で負けになる所で、立ち上がる（1試合1回）。
        // そのラウンドのダウンで tkoDowns に届いた（3度目のダウン）ときは出さない。3ダウンの TKO は防げないので、
        // 抽選もせず、1試合1回の権利も使わない（D-159 (1)）。体力0の TKO と、3度目でないダウンで立てない KO は今までどおり防ぐ
        if (gone && !(downs[s.tag] && s.downs >= c.down.tkoDowns)) {
          for (const def of skillsOf(s, 'revive')) {
            if (tryUse(rng, s, def)) {
              s.hp = Math.max(s.hp, def.reviveHp);
              s.mt = clamp(s.mt + def.mental, 0, max);
              s.risen = true;
              counted[s.tag] = false;
              gone = false;
              used[s.tag].push(def.key);
            }
          }
        }
        if (s.hp <= 0 && !downs[s.tag]) {
          downs[s.tag] = 1;
          s.downs += 1;
        }
        lost[s.tag] = gone ? (counted[s.tag] ? 'ko' : 'tko') : null;
      }
      if (lost.own || lost.opponent) {
        // 両方が倒れたら、体力の少ない方の負け（同じなら自分）
        const ownLost = lost.own && lost.opponent ? A.hp <= B.hp : !!lost.own;
        finish = { round: r, ownLost, how: ownLost ? lost.own : lost.opponent };
      } else if (A.downs >= c.down.tkoDowns || B.downs >= c.down.tkoDowns) {
        finish = { round: r, ownLost: A.downs >= c.down.tkoDowns, how: 'tko' };
      }

      // 5. スタミナ（手数と能力で減る）
      for (const s of sides) {
        const drain = c.stamina.drainBase + punches[s.tag] * c.stamina.perPunch - ((s.ab.stamina || 0) - 50) * c.stamina.drainPerAbility;
        s.st = clamp(s.st - Math.max(c.stamina.drainMin, drain), 0, max);
        s.hp = clamp(s.hp, 0, max);
      }

      // 6. ラウンドの印：当てた数の差とダウンの差だけで決まる
      const score = landed.own - landed.opponent + c.mark.downWeight * (downs.opponent - downs.own);
      const winner = Math.abs(score) < c.mark.evenMargin ? 'even' : score > 0 ? 'own' : 'opponent';
      A.lostLast = winner === 'opponent';
      B.lostLast = winner === 'own';

      // 7. メンタル
      if (winner !== 'even') {
        const w = winner === 'own' ? A : B;
        w.roundsWon += 1;
        w.mt += c.mental.roundWin;
        other(w).mt += c.mental.roundLose;
      }
      for (const s of sides) {
        if (s.hp < c.mental.lowHp) s.mt += c.mental.lowHpDrop;
        s.mt = clamp(s.mt, 0, max);
        s.landedTotal += landed[s.tag];
      }

      // 起きたこと（config の順。同じ key は own が先）
      const happen = { down: [], skill: [], gassed: [] };
      for (const s of sides) {
        if (downs[s.tag]) happen.down.push({ key: 'down', side: s.tag });
        for (const k of used[s.tag]) happen.skill.push({ key: 'skill', side: s.tag, skill: k });
        // 行に出す値（整数）で見る（画面の数と食い違わないように）
        if (!s.gassed && Math.round(s.st) < c.gassedBelow) {
          s.gassed = true;
          happen.gassed.push({ key: 'gassed', side: s.tag });
        }
      }
      const happenings = [];
      for (const k of c.happeningOrder) for (const h of happen[k] || []) happenings.push(h);

      const row = { round: r, own: null, opponent: null, winner, happenings };
      for (const s of sides) {
        row[s.tag] = {
          punches: punches[s.tag],
          landed: landed[s.tag],
          down: downs[s.tag],
          // 体力が残っていれば1以上と出す（0と出るのは KO・TKO の決着の行の負けた側だけ。D-152 (1)）。出す値だけで、試合の中身は変えない
          hp: s.hp > 0 ? Math.max(1, Math.round(s.hp)) : 0,
          stamina: Math.round(s.st),
          mental: Math.round(s.mt),
        };
      }
      // KO・TKO の最後の行では、負けた側の体力は 0
      if (finish) row[finish.ownLost ? 'own' : 'opponent'].hp = 0;
      rows.push(row);

      // インターバル（回復力の分だけスタミナが戻る）
      if (!finish && r < rounds) {
        for (const s of sides) s.st = clamp(s.st + c.stamina.recoverBase + ((s.ab.recovery || 0) - 50) * c.stamina.recoverPerAbility, 0, max);
      }
    }

    let key;
    if (finish) {
      key = finish.how + (finish.ownLost ? 'Loss' : 'Win');
    } else if (A.roundsWon !== B.roundsWon) {
      key = A.roundsWon > B.roundsWon ? 'decisionWin' : 'decisionLoss';
    } else if (A.downs !== B.downs) {
      key = A.downs < B.downs ? 'decisionWin' : 'decisionLoss';
    } else if (Math.abs(A.landedTotal - B.landedTotal) >= c.decision.landedMargin) {
      key = A.landedTotal > B.landedTotal ? 'decisionWin' : 'decisionLoss';
    } else {
      key = 'draw';
    }
    return {
      key,
      won: /Win$/.test(key),
      lost: /Loss$/.test(key),
      finishRound: finish ? finish.round : rounds,
      rows,
      gauges,
      roundsWon: { own: A.roundsWon, opponent: B.roundsWon },
      downs: { own: A.downs, opponent: B.downs },
      landed: { own: A.landedTotal, opponent: B.landedTotal },
      uses: { own: A.uses, opponent: B.uses },
    };
  };

  Dopa.bout = bout;
})(typeof globalThis !== 'undefined' ? globalThis : this);
