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

  // 最高位の表示名（docs/api.md 7節 E8。T-220）。王座なら config.career.titles の label、
  // 届かなければ config.career.belowTitleLabels（'ranked' 以外は 'none' の言い方）。
  // 結果カードの bestTitleLabel と、先輩選択の view.choices[].bestTitleLabel が使う
  record.bestTitleLabel = function (key) {
    const def = Dopa.career.titleDef(key);
    if (def) return def.label;
    const below = Dopa.config.career.belowTitleLabels;
    return key === 'ranked' ? below.ranked : below.none;
  };

  // 履歴の行の写しに期の呼び方（termLabel）を足したもの（docs/api.md 7節 E28。T-307）。
  // 行は写しにする（state の履歴の行には足さない）。並びは term・termLabel・ほかの項目
  record.withTermLabels = function (rows) {
    return (rows || []).map((row) => Object.assign({ term: row.term, termLabel: Dopa.career.termLabelOf(row.term) }, row));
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
      // E42（docs/api.md 7節 M6-7。M6 の T-605）：持っていた必殺技（覚えた順）
      skills: Dopa.skill.keysOf(st).map((key) => {
        const v = Dopa.skill.viewOf(key);
        return { key, label: v.label, line: v.line };
      }),
      growthType: st.boxer.growthType,
      growthTypeLabel: Dopa.util.find(Dopa.config.growthTypes, st.boxer.growthType).label,
      genius: st.boxer.genius,
      record: Object.assign({}, st.career.record),
      bestStreak: st.career.bestStreak,
      bestTitle: st.career.bestTitle,
      bestTitleLabel: record.bestTitleLabel(st.career.bestTitle),
      defenses: st.career.defenses,
      titleClasses: st.career.titleClasses.slice(),
      // E28：行の写しに期の呼び方を足す（state の履歴の行はそのまま）
      rankHistory: record.withTermLabels(st.career.rankHistory),
      fights: record.withTermLabels(st.history.fights),
      injuries: record.withTermLabels(st.history.injuries),
      refusals: st.career.refusals,
      ending: st.ending,
      endingLabel: endingDef ? endingDef.label : st.ending,
      saved: !!(endingDef && endingDef.saved),
      mode: st.mode,
      seniorRank,
      seniorsUsed: st.seniors.map((s) => ({ id: s.id, name: s.name })),
      inheritedPerks: st.history.inherited.slice(),
      titles: record.titles(st, records),
    };
  };

  Dopa.record = record;
})(typeof globalThis !== 'undefined' ? globalThis : this);
