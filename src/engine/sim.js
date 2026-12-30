'use strict';
// 多数回の自動プレイ（T-116）。Dopa.sim。
// `?sim`（ブラウザ）と `tools/sim.mjs`（Node）が同じこのコードを使う（docs/dev-plan.md 8節）。
// 企画書「試算の前提」の自動プレイの方針：
//   (a) 王座を獲ったら防衛を続け、勇退の条件を満たしたら勇退する（policy 'defend'）
//   (b) 王座を獲ったら必ず返上して上に挑む（policy 'moveUp'）
//   (c) 勧告をすべて受ける（advice 'accept'）／(d) 3回とも断る（advice 'refuse'）
//   I12〜I15 は (a)+(c) を正とする。
// policy 'mixed' は PM が足したもの（T-116）：若いうちは上の王座に挑み、年がいったら勇退する。
// (a) は返上して上に挑まないので、環太平洋・世界の王座が1人も出ず、I4・I10・I11 が測れない。
// 上の2つの方針の間を取った「ふつうの遊び方」として、それらを 'mixed' で測る。
// 先輩は、成長ボーナスの合計（0%、+9%、+15%）を直接与えて回す。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});

  const sim = {};

  const TITLE_ORDER = ['none', 'ranked', 'domestic', 'pacific', 'world'];

  function hasTitle(bestTitle) {
    return TITLE_ORDER.indexOf(bestTitle) >= TITLE_ORDER.indexOf('domestic');
  }

  sim.percentile = function (sorted, p) {
    if (!sorted.length) return 0;
    const i = Dopa.util.clamp(Math.floor((sorted.length - 1) * p), 0, sorted.length - 1);
    return sorted[i];
  };

  sim.median = function (values) {
    const s = values.slice().sort((a, b) => a - b);
    return sim.percentile(s, 0.5);
  };

  // =========================================================================
  // 1人分の自動プレイ
  // =========================================================================
  // options: { seed, mode, policy, advice, seniorBonus, style, weightClass, gym }
  sim.playOne = function (options) {
    const o = options || {};
    // 'easy'（前の接待）は 'veryEasy' に読み替える（docs/api.md 7節 M6-9）
    const mode = Dopa.util.resolveMode(o.mode || 'normal') || o.mode;
    const policy = o.policy || 'defend';
    const advice = o.advice || 'accept';
    const seniorBonus = o.seniorBonus || 0;
    // 選び分けの乱数（エンジンの乱数とは別にする。同じシードなら同じ選択になる）
    const pick = Dopa.rng.create(Dopa.rng.toSeed(o.seed) ^ 0x9e3779b9);

    let st = Dopa.engine.create({ seed: o.seed, mode, saved: [] });
    let guard = 0;
    let everRichAce = false;
    let initialTotal = 0;
    // M6 の T-603（docs/api.md 7節 M6-9。不変条件 I10・I18・I19 の測り）：山の能力（キャリアの中の能力ごとの最高）と、リールの数え
    const config = Dopa.config;
    const hugeFrom = Dopa.slot.tierIndex(config.reel.hugeTierFrom);
    const peak = {};
    const reel = { reels: 0, zeroReels: 0, atCeilingReels: 0, hugeReels: 0, hugeUnder1: 0 };
    // M6 の T-605（不変条件 I22）：プロの試合の数、技を持って戦った試合の数、その試合で出た技の数、技ごとの出た数
    const skillUse = { proFights: 0, skillFights: 0, skillFightUses: 0, byKey: {} };
    // M6 の T-606（不変条件 I20・I23）：プロの試合ごとの [試合の種類, fightStarted の下馬評の帯 tenths, 勝率の目安 chance, 勝ち負けの印]
    const odds = [];
    // M6 の T-606（不変条件 I21。options.watch が真のときだけ。view を作るので遅くなる）：局面 term の期の警告の数え
    const watch = o.watch
      ? { terms: 0, proTerms: 0, dangerTerms: 0, proDangerTerms: 0, pinchTerms: 0, titleFightTerms: 0, titleFightHopeless: 0, byKey: {} }
      : null;

    // M7 の T-706（docs/api.md 7節 E50）：声の抽選がある期（スピンの前の titleCall.inRange）の数・見込みの和・そのうち声がかかった期と、
    // 声がかかった期の全部（その期の試合で挑戦圏に入った期も数える）
    const calls = { terms: 0, chance: 0, hits: 0, all: 0 };

    while (st.phase !== 'result') {
      guard += 1;
      if (guard > 4000) throw new Error('自動プレイが終わらない（phase=' + st.phase + '）');
      // 測る軸を固定するための差し替え（測る道具の特権）。操作を決める前に行う
      // ジムを固定して測るとき：候補に入っていなければ候補を差し替える
      if (st.phase === 'gym' && o.gym && !st.gymCandidates.some((c) => c.key === o.gym)) {
        st = Dopa.util.clone(st);
        st.gymCandidates = [{ key: o.gym, name: Dopa.gym.get(o.gym).label }];
      }
      // 階級を固定して測るとき：選べるのは適性±1 なので、身長の抽選次第ではその階級を選べない。
      // 差し替えないと、黙って適性階級に落ちて「階級ごと」の集合にならない（T-117 で分かった）
      if (st.phase === 'weightClass' && o.weightClass && Dopa.weight.get(o.weightClass)) {
        if (Dopa.weight.selectable(st.boxer.fitClasses).indexOf(o.weightClass) < 0) {
          st = Dopa.util.clone(st);
          st.boxer.fitClasses = [o.weightClass];
        }
      }

      if (watch && st.phase === 'term') countWarnings(watch, st, Dopa.engine.view(st));
      const action = decide(st, { mode, policy, advice, style: o.style, weightClass: o.weightClass, gym: o.gym }, pick);
      if (!action) throw new Error('出せる操作がない（phase=' + st.phase + '）');

      const call = action.type === 'spin' ? Dopa.career.progress(st).chance : 0;
      const out = Dopa.engine.apply(st, action);
      const called = out.events.some((e) => e.type === 'challengeOffered');
      if (called) calls.all += 1;
      if (call > 0) {
        calls.terms += 1;
        calls.chance += call;
        if (called) calls.hits += 1;
      }
      for (const e of out.events) {
        if (e.type === 'rejected') throw new Error('操作がはじかれた（phase=' + st.phase + ' / ' + action.type + ' / ' + e.reason + '）');
      }
      const had = st.boxer && Array.isArray(st.boxer.skills) ? st.boxer.skills.length : 0;
      st = out.state;
      let started = null;
      for (const e of out.events) {
        if (e.type === 'fightStarted' && e.kind !== 'amateur') {
          skillUse.proFights += 1;
          if (had) skillUse.skillFights += 1;
          started = e;
        }
        if (e.type === 'fightResult' && started && started.card && e.record) {
          const def = Dopa.fight.result(e.result);
          odds.push([started.kind, started.card.odds.tenths, started.card.odds.chance, def ? def.outcome : null]);
          started = null;
        }
        if (e.type === 'fightRound') {
          for (const h of e.happenings) {
            if (h.key !== 'skill' || h.side !== 'own') continue;
            skillUse.skillFightUses += 1;
            skillUse.byKey[h.skill] = (skillUse.byKey[h.skill] || 0) + 1;
          }
        }
      }
      for (const e of out.events) {
        if (e.type !== 'reelStopped') continue;
        reel.reels += 1;
        if (e.atCeiling) reel.atCeilingReels += 1;
        // 伸び0のリール（I19）：役が「伸びなし」でないのに伸びが0で、あふれも0
        if (e.tier !== 'none' && e.growth <= 0 && !(e.overflow && e.overflow.amount > 0)) reel.zeroReels += 1;
        // 特大以上の当たりで伸び1未満（天井とあふれの0を除く。参考の行）
        if (Dopa.slot.tierIndex(e.tier) >= hugeFrom && !e.atCeiling) {
          reel.hugeReels += 1;
          if (e.growth < 1) reel.hugeUnder1 += 1;
        }
      }
      if (st.abilities) for (const k of config.abilityKeys) if (!(peak[k] >= st.abilities[k])) peak[k] = st.abilities[k];

      // 先輩の成長ボーナスを直接与える（企画書「試算の前提」）
      if (st.career && seniorBonus && st.seniorBonus !== seniorBonus) st.seniorBonus = seniorBonus;
      if (st.career && !initialTotal) initialTotal = Dopa.util.total(st.abilities);
      if (st.gym && st.gym.key === 'rich' && st.gym.rank === 'ace') everRichAce = true;
    }

    const result = st.result;
    const seenAt = Object.values(st.boxer.ceilingSeen || {});
    return {
      seed: o.seed,
      mode,
      policy,
      advice,
      seniorBonus,
      spins: st.spins,
      age: result.age,
      ending: st.ending,
      saved: result.saved,
      bestTitle: result.bestTitle,
      title: hasTitle(result.bestTitle),
      worldTitle: result.bestTitle === 'world',
      pacificTitle: result.bestTitle === 'pacific',
      domesticTitle: result.bestTitle === 'domestic',
      defenses: result.defenses,
      total: result.total,
      recovery: Dopa.util.show(st.abilities.recovery),
      initialTotal: Dopa.util.show(initialTotal),
      gym: st.gym.key,
      richAce: everRichAce,
      genius: st.boxer.genius,
      weightClass: st.boxer.weightClass,
      record: result.record,
      seniorRank: result.seniorRank,
      seniorScore: Dopa.senior.evaluationScore({
        total: result.total,
        mode: st.mode,
        bestTitle: result.bestTitle,
        defenses: result.defenses,
        ending: st.ending,
      }),
      titleCount: result.titleClasses.length,
      // M6 の T-603 で足した（docs/api.md 7節 M6-9。Dopa.sim.stats の項目は変えない）
      style: st.boxer.style,
      // 山の能力（キャリアの中の能力ごとの最高。画面と同じ切り捨て）と、引退時の能力（切り捨て）
      peakAbilities: shown(peak),
      finalAbilities: shown(st.abilities),
      // 山の試合力：山の能力とスタイルの重みだけの試合力（12回戦。特殊能力・先輩・ゾーン・階級のずれなし。I10 の釣り合い）
      peakPower: Dopa.util.round(Dopa.fight.ownPower({ abilities: peak, style: st.boxer.style, perks: [], rounds: 12 }).value, 2),
      reels: reel.reels,
      zeroReels: reel.zeroReels,
      atCeilingReels: reel.atCeilingReels,
      hugeReels: reel.hugeReels,
      hugeUnder1: reel.hugeUnder1,
      // M6 の T-604a で足した：プロの試合の決着の数（config.fight.results のキーごと。KO・TKO・判定・引き分けの割合の参考の行）
      results: resultCounts(st.history.fights),
      // M6 の T-605 で足した（不変条件 I22）：引退時の必殺技のキー（覚えた順）と、試合で技が出た数
      skills: Dopa.skill.keysOf(st),
      proFights: skillUse.proFights,
      skillFights: skillUse.skillFights,
      skillFightUses: skillUse.skillFightUses,
      skillUsesByKey: skillUse.byKey,
      // M6 の T-606 で足した（不変条件 I20・I23）：プロの試合ごとの [試合の種類, 下馬評の tenths, chance, 'win'|'loss'|'draw']
      odds,
      // M6 の T-606 で足した（不変条件 I21。options.watch のときだけ。ほかは null）：局面 term の期の警告の数え
      warnings: watch,
      // M7 の T-706 で足した（参考の行だけ。上の calls）
      titleCalls: calls,
      // M7 の T-705 で足した（docs/api.md 7節 E48）：引退のときに天井が分かっていた能力の数（0〜7）と、最初に分かったスピンの
      // 番号（1から。1つも分からなければ null）
      potentialKnown: config.abilityKeys.filter((k) => Dopa.boxer.potentialOf(st, k)).length,
      potentialFirstSpin: seenAt.length ? Math.min(...seenAt) : null,
    };
  };

  // 局面 term の view（スピンの前。練習の画面が描くもの）の警告を数える（I21）。帯に注意かピンチが出る期・種類ごと・
  // 王座戦が決まった期（view.goal.key が titleFight）とそのうち「見込みが細い」が出た期
  function countWarnings(w, st, view) {
    const pro = !!(st.career && st.career.classKey !== 'highschool');
    w.terms += 1;
    if (pro) w.proTerms += 1;
    const d = view.danger;
    if (d && d.level !== 'none') {
      w.dangerTerms += 1;
      if (pro) w.proDangerTerms += 1;
      if (d.level === 'pinch') w.pinchTerms += 1;
      for (const it of d.items) w.byKey[it.key] = (w.byKey[it.key] || 0) + 1;
    }
    if (view.goal && view.goal.key === 'titleFight') {
      w.titleFightTerms += 1;
      if (d && d.items.some((it) => it.key === 'hopeless')) w.titleFightHopeless += 1;
    }
  }

  function resultCounts(fights) {
    const out = {};
    for (const r of Dopa.config.fight.results) out[r.key] = 0;
    for (const f of fights || []) if (out[f.result] !== undefined) out[f.result] += 1;
    return out;
  }

  // 能力の写し（画面と同じ切り捨て）
  function shown(abilities) {
    const out = {};
    for (const k of Dopa.config.abilityKeys) out[k] = Dopa.util.show(abilities[k] || 0);
    return out;
  }

  // 自動プレイの1手。Dopa.engine.forecast（移籍の見込み。src/engine/forecast.js）も、同じこの選び方を使う（高校を出たあとは pick を引かない）
  sim.decide = decide;
  function decide(st, o, pick) {
    switch (st.phase) {
      case 'mode':
        return { type: 'chooseMode', mode: o.mode };
      case 'create':
        return { type: 'createBoxer', name: '', style: o.style || pick.pick(Dopa.config.styles).key };
      case 'created':
        return { type: 'next' };
      case 'weightClass': {
        const selectable = Dopa.weight.selectable(st.boxer.fitClasses);
        let key;
        if (o.weightClass && selectable.indexOf(o.weightClass) >= 0) key = o.weightClass;
        else if (o.weightClass === 'down1' || o.weightClass === 'up1') {
          const fit = st.boxer.fitClasses;
          const idx = Dopa.weight.indexOf(fit[o.weightClass === 'down1' ? 0 : fit.length - 1]);
          const want = Dopa.config.weightClasses[idx + (o.weightClass === 'down1' ? -1 : 1)];
          key = want && selectable.indexOf(want.key) >= 0 ? want.key : fit[0];
        } else {
          // 適性のまま（適性階級の中から1つ）
          key = pick.pick(st.boxer.fitClasses);
        }
        return { type: 'chooseWeightClass', weightClass: key };
      }
      case 'seniors':
        return { type: 'chooseSeniors', ids: [] };
      case 'gym': {
        if (o.gym) return { type: 'chooseGym', gym: o.gym };
        return { type: 'chooseGym', gym: pick.pick(st.gymCandidates).key };
      }
      case 'term':
        return { type: 'spin' };
      case 'rankAnnounce':
      case 'promote':
      case 'milestone':
      case 'injury':
        return { type: 'next' };
      case 'proTest':
        if (st.queue.length && st.queue[0].data.ask) return { type: 'answer', yes: true };
        return { type: 'next' };
      case 'transfer':
        return { type: 'answer', yes: false }; // ジムを固定して測る（企画書「試算の前提」）
      case 'advice':
        return { type: 'answer', yes: o.advice === 'accept' };
      case 'titleChoice': {
        const def = Dopa.career.titleDef(st.career.title);
        const canUp = !!(def && def.next);
        // (b) いつでも上に挑む
        if (o.policy === 'moveUp' && canUp) return { type: 'titleAction', choice: 'moveUp' };
        // 'mixed'：勇退の年齢に届く前なら上に挑み、届いたら勇退する
        if (o.policy === 'mixed' && canUp && Dopa.career.ageOf(st.term) < Dopa.config.career.honorableRetire.minAge) {
          return { type: 'titleAction', choice: 'moveUp' };
        }
        if (Dopa.career.canHonorablyRetire(st)) return { type: 'titleAction', choice: 'retire' };
        if (canUp && o.policy === 'moveUp') return { type: 'titleAction', choice: 'moveUp' };
        return { type: 'titleAction', choice: 'defend' };
      }
      case 'classChange':
        return { type: 'cancel' };
      default:
        return null;
    }
  }

  // =========================================================================
  // まとめて回す
  // =========================================================================
  sim.many = function (options) {
    const o = options || {};
    const n = o.n || 1000;
    const seed0 = o.seed0 === undefined ? 1 : o.seed0;
    const rows = [];
    for (let i = 0; i < n; i += 1) {
      rows.push(sim.playOne(Object.assign({}, o, { seed: seed0 + i })));
    }
    return rows;
  };

  sim.stats = function (rows) {
    const spins = rows.map((r) => r.spins).sort((a, b) => a - b);
    const ages = rows.map((r) => r.age).sort((a, b) => a - b);
    const totals = rows.map((r) => r.total).sort((a, b) => b - a); // 大きい順
    const titled = rows.filter((r) => r.title);
    const defenses = titled.map((r) => r.defenses).sort((a, b) => a - b);
    const endings = {};
    for (const row of rows) endings[row.ending] = (endings[row.ending] || 0) + 1;
    // 引退の形ごとの割合（docs/api.md 7節 E31。T-307）。config.career.endings の全部のキーを持つ（0件の形も 0）。
    // 割合は endings[キー] / n（丸めない）。rows が空なら全部 0。?sim の画面が割り算せずに出すため
    const endingRates = {};
    for (const def of Dopa.config.career.endings) {
      endingRates[def.key] = rows.length ? (endings[def.key] || 0) / rows.length : 0;
    }

    return {
      n: rows.length,
      titleRate: titled.length / rows.length,
      domesticRate: rows.filter((r) => r.domesticTitle).length / rows.length,
      pacificRate: rows.filter((r) => r.pacificTitle).length / rows.length,
      worldRate: rows.filter((r) => r.worldTitle).length / rows.length,
      spinMedian: sim.percentile(spins, 0.5),
      spinP90: sim.percentile(spins, 0.9),
      spinMax: spins[spins.length - 1] || 0,
      spinMean: Dopa.util.round(Dopa.util.average(spins), 2),
      ageMedian: sim.percentile(ages, 0.5),
      age34Rate: rows.filter((r) => r.age >= 34).length / rows.length,
      topTotal1: Dopa.util.round(Dopa.util.average(totals.slice(0, Math.max(1, Math.round(rows.length * 0.01)))), 2),
      topTotal01: Dopa.util.round(Dopa.util.average(totals.slice(0, Math.max(1, Math.round(rows.length * 0.001)))), 2),
      totalMean: Dopa.util.round(Dopa.util.average(totals), 2),
      endings,
      doctorStopRate: (endings.doctorStop || 0) / rows.length,
      advisedRate: (endings.advised || 0) / rows.length,
      ageLimitRate: (endings.ageLimit || 0) / rows.length,
      honorableAmongTitled: titled.length ? titled.filter((r) => r.ending === 'honorable').length / titled.length : 0,
      defenseMedian: sim.percentile(defenses, 0.5),
      defense10Rate: titled.length ? titled.filter((r) => r.defenses >= 10).length / titled.length : 0,
      savedRate: rows.filter((r) => r.saved).length / rows.length,
      endingRates,
    };
  };

  // 上位の帯の中で、ある条件に当たる割合（I8 に使う）
  sim.topShare = function (rows, p, test) {
    const sorted = rows.slice().sort((a, b) => b.total - a.total);
    const count = Math.max(1, Math.round(rows.length * p));
    const top = sorted.slice(0, count);
    return {
      top: top.filter(test).length / top.length,
      all: rows.filter(test).length / rows.length,
      count,
    };
  };

  Dopa.sim = sim;
})(typeof globalThis !== 'undefined' ? globalThis : this);
