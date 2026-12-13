'use strict';
// 記録と称号（T-114）。Dopa.record。
// 企画書「記録と称号」。称号の名前・説明・条件は config.result.titles を正とする。
// 二つ名は config.result.nicknames。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});

  const record = {};

  function koRate(rec) {
    return rec.fights > 0 ? rec.ko / rec.fights : 0;
  }

  // 二つ名（上から順に見て、最初に当たったもの）
  record.nickname = function (st) {
    const rec = st.career.record;
    for (const row of Dopa.config.result.nicknames) {
      const c = row.cond;
      if (c.minFights !== undefined && rec.fights < c.minFights) continue;
      if (c.koRate !== undefined && koRate(rec) < c.koRate) continue;
      if (c.streak !== undefined && st.career.bestStreak < c.streak) continue;
      if (c.ability !== undefined && st.abilities[c.ability] < c.min) continue;
      if (c.refusedAdvice !== undefined && st.career.refusals < c.refusedAdvice) continue;
      return row.label;
    }
    return null;
  };

  // 称号（config を正とする。上から順に見て最大 maxTitles 個）
  // records は名鑑の通算（{ bestTotal, bestStreak }）
  record.titles = function (st, records) {
    const rec = st.career.record;
    const best = records || { bestTotal: 0, bestStreak: 0 };
    const total = Dopa.util.total(st.abilities);
    const matched = [];
    for (const row of Dopa.config.result.titles) {
      const c = row.cond;
      let ok = true;
      if (c.bestTitle !== undefined && st.career.bestTitle !== c.bestTitle) ok = false;
      if (c.defenses !== undefined && st.career.defenses < c.defenses) ok = false;
      if (c.titleClasses !== undefined && st.career.titleClasses.length < c.titleClasses) ok = false;
      if (c.losses !== undefined && rec.l !== c.losses) ok = false;
      if (c.minFights !== undefined && rec.fights < c.minFights) ok = false;
      if (c.koWins !== undefined && rec.ko < c.koWins) ok = false;
      if (c.ending !== undefined && st.ending !== c.ending) ok = false;
      if (c.refusedAdvice !== undefined && st.career.refusals < c.refusedAdvice) ok = false;
      if (c.winAfterRefusal !== undefined && !st.career.winAfterRefusal) ok = false;
      if (c.firstTitleAge !== undefined && (st.career.firstTitleAge === null || st.career.firstTitleAge < c.firstTitleAge)) ok = false;
      if (c.recordBestTotal !== undefined && !(Dopa.util.show(total) > best.bestTotal)) ok = false;
      if (c.recordBestStreak !== undefined && !(st.career.bestStreak > best.bestStreak)) ok = false;
      if (ok) matched.push(row);
    }
    // 引退の形の称号（always）は必ず出す。結果カードのいちばんの読みどころなので、
    // ほかの称号が3つ埋めても押し出されないようにする
    const ordered = matched.filter((r) => r.always).concat(matched.filter((r) => !r.always));
    return ordered
      .slice(0, Dopa.config.result.maxTitles)
      .map((row) => ({ key: row.key, label: row.label, note: row.note }));
  };

  // 結果カードのための形（docs/api.md 7節の view.result）
  record.toResult = function (st, records) {
    const endingDef = Dopa.util.find(Dopa.config.career.endings, st.ending);
    const total = Dopa.util.total(st.abilities);
    const seniorRank = Dopa.util.rankOf(
      Dopa.senior.evaluationScore({
        total,
        mode: st.mode,
        bestTitle: st.career.bestTitle,
        defenses: st.career.defenses,
        ending: st.ending,
      })
    );
    return {
      name: st.boxer.name,
      nickname: record.nickname(st),
      style: st.boxer.style,
      styleLabel: Dopa.boxer.style(st.boxer.style).label,
      weightClass: st.boxer.weightClass,
      weightClassLabel: Dopa.weight.get(st.boxer.weightClass).label,
      classHistory: st.boxer.classHistory.slice(),
      gym: { key: st.gym.key, label: Dopa.gym.get(st.gym.key).label, name: st.gym.name },
      gymHistory: st.gym.history.slice(),
      age: Dopa.career.ageOf(st.term),
      terms: st.spins,
      total: Dopa.util.show(total),
      totalRank: Dopa.util.rankOf(total),
      abilities: Dopa.config.abilityKeys.map((key) => ({
        key,
        label: Dopa.util.find(Dopa.config.abilities, key).label,
        value: Dopa.util.show(st.abilities[key]),
        rank: Dopa.util.rankOf(st.abilities[key]),
      })),
      perks: st.perks.map((key) => {
        const def = Dopa.perk.get(key);
        return { key, label: def ? def.label : key, kind: Dopa.perk.kindOf(key) };
      }),
      growthType: st.boxer.growthType,
      growthTypeLabel: Dopa.util.find(Dopa.config.growthTypes, st.boxer.growthType).label,
      genius: st.boxer.genius,
      record: Object.assign({}, st.career.record),
      bestStreak: st.career.bestStreak,
      bestTitle: st.career.bestTitle,
      bestTitleLabel: Dopa.career.bestTitleLabel(st.career.bestTitle),
      defenses: st.career.defenses,
      titleClasses: st.career.titleClasses.slice(),
      // 各期に呼び方 label を足す（docs/api.md 7節 L16。T-221。view.boxer.label と同じ言い方）
      rankHistory: st.career.rankHistory.map((h) => Object.assign({}, h, { label: record.rankTermLabel(h.term) })),
      fights: st.history.fights.slice(),
      injuries: st.history.injuries.slice(),
      refusals: st.career.refusals,
      ending: st.ending,
      endingLabel: endingDef ? endingDef.label : st.ending,
      saved: !!(endingDef && endingDef.saved),
      mode: st.mode,
      seniorRank,
      seniorsUsed: st.seniors.map((s) => ({ id: s.id, name: s.name })),
      inheritedPerks: st.history.inherited.slice(),
      titles: record.titles(st, records),
      // M2 の宿題で足したもの（docs/api.md 7節 L16・L17。T-221）
      proTest: record.proTestOf(st),
      bestTitleWeightClass: record.bestTitleWeightClassOf(st),
      bestTitleWeightClassLabel: weightClassLabel(record.bestTitleWeightClassOf(st)),
    };
  };

  function weightClassLabel(key) {
    const wc = key ? Dopa.weight.get(key) : null;
    return wc ? wc.label : null;
  }
  record.weightClassLabel = weightClassLabel;

  // rankHistory の期の呼び方。ランキングの推移の最初の1件だけが高校の期（期 0。高校の期は順位が動かないので、
  // それより後の高校の期は入らない）。高校の期かどうかは期の数で決める（T-221 の L16）
  record.rankTermLabel = function (term) {
    return Dopa.career.termLabelAt(term, term < Dopa.config.career.highschoolTerms);
  };

  // プロテストの記録（{ taken, passed, exempt, total, need } か null。docs/api.md 7節 L16）。
  // 高校のうちに引退してプロテストに届かなかった選手は null
  record.proTestOf = function (st) {
    const p = st.career && st.career.proTest;
    return p ? Object.assign({}, p) : null;
  };

  // 最高位の王座を獲った階級（最高位が王座でなければ null。docs/api.md 7節 L17）
  record.bestTitleWeightClassOf = function (st) {
    const c = st.career;
    if (!c || !Dopa.career.titleDef(c.bestTitle)) return null;
    return c.bestTitleWeightClass || null;
  };

  Dopa.record = record;
})(typeof globalThis !== 'undefined' ? globalThis : this);
