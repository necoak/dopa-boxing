'use strict';
// 先輩（T-113）。Dopa.senior。
// 企画書「先輩（ジムのチームメイト）」。成長ボーナス、相性、試合力、継承、評価ランク。
// 接待・超接待で作った選手も先輩にできるが、最高位の補正は付かない。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});

  const senior = {};

  // 評価ランクのもとになる点数（企画書「成長ボーナス」）
  // 引退のときの総合 + 最高位の補正 + 防衛の補正 + 勇退の補正
  senior.evaluationScore = function (record) {
    const cfg = Dopa.config.seniors.evaluationBonus;
    let score = record.total || 0;
    // 接待・超接待で作った選手は最高位の補正が付かない
    if (record.mode === 'normal') {
      score += cfg.byBestTitle[record.bestTitle] !== undefined ? cfg.byBestTitle[record.bestTitle] : 0;
    }
    // 上限は「合計の上限」（企画書「通算の防衛回数 1回ごとに +1（上限 +5）」）
    score += Math.min((record.defenses || 0) * cfg.perDefense, cfg.defenseCap);
    if (record.ending === 'honorable') score += cfg.honorableRetire;
    return score;
  };

  senior.rankOf = function (record) {
    return Dopa.util.rankOf(senior.evaluationScore(record));
  };

  // 相性（企画書「相性」の表）
  senior.affinity = function (ownStyle, ownClass, s) {
    const rows = Dopa.util.keyed(Dopa.config.seniors.affinity);
    const sameStyle = s.style === ownStyle;
    const near = Math.abs(Dopa.weight.indexOf(s.weightClass) - Dopa.weight.indexOf(ownClass)) <= 1;
    if (sameStyle && near) return rows.sameStyleNearClass;
    if (sameStyle) return rows.sameStyle;
    if (near) return rows.nearClass;
    return rows.other;
  };

  // 1人あたりの成長ボーナス（相性をかけたあと）
  senior.bonusOf = function (ownStyle, ownClass, s) {
    const cfg = Dopa.config.seniors;
    const rank = s.rank || senior.rankOf(s);
    let bonus = cfg.bonusByRank[rank] !== undefined ? cfg.bonusByRank[rank] : cfg.bonusByRank.D;
    // ジムの看板：先輩になったとき +2%（合計上限15%に含む）
    if ((s.perks || []).indexOf('gymFace') >= 0) {
      bonus += Dopa.util.find(Dopa.config.perks.rare, 'gymFace').effect.seniorBonus;
    }
    return bonus * senior.affinity(ownStyle, ownClass, s).rate;
  };

  // 3人の合計（上限 +15%）
  senior.totalBonus = function (ownStyle, ownClass, list) {
    let sum = 0;
    for (const s of list || []) sum += senior.bonusOf(ownStyle, ownClass, s);
    return Math.min(sum, Dopa.config.seniors.totalCap);
  };

  // 画面に出すための1人分の形
  senior.describe = function (ownStyle, ownClass, s) {
    const aff = senior.affinity(ownStyle, ownClass, s);
    return {
      id: s.id,
      name: s.name,
      style: s.style,
      weightClass: s.weightClass,
      rank: s.rank || senior.rankOf(s),
      bestTitle: s.bestTitle,
      defenses: s.defenses || 0,
      ending: s.ending,
      perks: (s.perks || []).slice(),
      affinity: aff.key,
      affinityLabel: aff.label,
      bonus: Dopa.util.round(senior.bonusOf(ownStyle, ownClass, s), 4),
    };
  };

  Dopa.senior = senior;
})(typeof globalThis !== 'undefined' ? globalThis : this);
