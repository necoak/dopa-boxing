'use strict';
// 保存の形（T-115）。Dopa.save。
// docs/api.md 8節。保存するのはドクターストップ以外で引退した選手（D-005）。
// localStorage には触らない（読み書きは UI 側で try/catch に包む。CLAUDE.md）。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});

  const save = {};

  const FORMAT = 1; // 保存データの形の版。読めない版は broken にする

  // モードの名前（docs/api.md 7節 M6-1）。config.modes → config.legacyModes の順に label を引き、
  // どちらにもなければ空文字。古い 'easy' の記録は「旧接待」
  save.modeLabel = function (key) {
    const config = Dopa.config;
    const def = Dopa.util.find(config.modes, key) || Dopa.util.find(config.legacyModes || [], key);
    return def ? def.label : '';
  };

  // 引退した選手 → 名鑑に入れる1件。保存しない引退なら null
  save.toRecord = function (state) {
    if (!state || !state.ending) return null;
    const endingDef = Dopa.util.find(Dopa.config.career.endings, state.ending);
    if (!endingDef || !endingDef.saved) return null;

    const total = Dopa.util.total(state.abilities);
    const base = {
      id: state.boxer.id,
      name: state.boxer.name,
      nickname: Dopa.record.nickname(state),
      style: state.boxer.style,
      height: state.boxer.height,
      reach: state.boxer.reach,
      createdTerm: state.spins, // 作成日時は UI が足す（エンジンは Date.now() に触らない）
      abilities: Object.assign({}, state.abilities),
      total: Dopa.util.show(total),
      perks: state.perks.slice(),
      // 必殺技のキー（覚えた順。docs/api.md 7節 M6-7・8節。M6 の T-605）。古い記録にはないので、読む側は
      // Dopa.skill.keysOfRecord で [] と読む。isValid・summary は見ない（FORMAT は 1 のまま）
      skills: Dopa.skill.keysOf(state),
      growthType: state.boxer.growthType,
      genius: state.boxer.genius,
      gym: state.gym.key,
      // gymHistory・inherited は行も写す（T-501。dev-engine の表の1。D-088。前は .slice() の浅い写しで、
      // 記録の行が state の行と同じオブジェクトだった）。中身（JSON）は前と同じ
      gymHistory: state.gym.history.map((row) => Object.assign({}, row)),
      weightClass: state.boxer.weightClass,
      classHistory: state.boxer.classHistory.slice(),
      mode: state.mode,
      age: Dopa.career.ageOf(state.term),
      record: Object.assign({}, state.career.record),
      bestStreak: state.career.bestStreak,
      bestTitle: state.career.bestTitle,
      defenses: state.career.defenses,
      titleClasses: state.career.titleClasses.slice(),
      // 経歴（docs/api.md 7節 E27。T-307。D-085 (1)）：引退の時の view.result の同じ名前の項目と同じ中身
      // （行の写しに E28 の termLabel を足したもの）。毎期の序列は入れない（エンジンが持っていない）。
      // isValid・summary はこの3つを見ない（3つのない M2 までの形の記録も読める。FORMAT は 1 のまま）
      rankHistory: Dopa.record.withTermLabels(state.career.rankHistory),
      fights: Dopa.record.withTermLabels(state.history.fights),
      injuries: Dopa.record.withTermLabels(state.history.injuries),
      ending: state.ending,
      refusals: state.career.refusals,
      titles: Dopa.record.titles(state, state.records).map((t) => t.key),
      seniors: state.seniors.map((s) => s.id),
      inherited: state.history.inherited.map((row) => Object.assign({}, row)),
    };
    // 先輩としての評価ランク（企画書「成長ボーナス」）
    base.rank = Dopa.senior.rankOf(base);
    base.evaluationScore = Dopa.util.round(Dopa.senior.evaluationScore(base), 2);
    return base;
  };

  save.serialize = function (records) {
    return JSON.stringify({ format: FORMAT, version: Dopa.config.version, records: records || [] });
  };

  // 読めないデータは落とす。broken に落とした件数を返す（UI は控えに回す）
  save.parse = function (text) {
    if (typeof text !== 'string' || !text) return { records: [], broken: 0 };
    let data;
    try {
      data = JSON.parse(text);
    } catch (e) {
      return { records: [], broken: 1 };
    }
    if (!data || typeof data !== 'object' || !Array.isArray(data.records)) return { records: [], broken: 1 };
    if (data.format !== FORMAT) return { records: [], broken: 1 };
    const records = [];
    let broken = 0;
    for (const row of data.records) {
      if (save.isValid(row)) records.push(row);
      else broken += 1;
    }
    return { records, broken };
  };

  save.isValid = function (row) {
    if (!row || typeof row !== 'object') return false;
    if (typeof row.id !== 'string' || !row.id) return false;
    if (typeof row.name !== 'string' || !row.name) return false;
    if (!Dopa.boxer.style(row.style) || !Dopa.util.find(Dopa.config.styles, row.style)) return false;
    if (!Dopa.weight.get(row.weightClass)) return false;
    if (!row.abilities || typeof row.abilities !== 'object') return false;
    for (const key of Dopa.config.abilityKeys) {
      const v = row.abilities[key];
      if (typeof v !== 'number' || !Number.isFinite(v)) return false;
    }
    if (!row.record || typeof row.record !== 'object') return false;
    for (const key of ['w', 'l', 'd', 'ko', 'fights']) {
      if (typeof row.record[key] !== 'number' || !Number.isFinite(row.record[key])) return false;
    }
    if (!Dopa.util.find(Dopa.config.career.endings, row.ending)) return false;
    if (row.ending === 'doctorStop') return false; // 保存されないはずの引退（D-005）
    return true;
  };

  // 名鑑の先頭に出す通算の記録（企画書「記録と称号」）
  save.summary = function (records) {
    const list = records || [];
    const out = {
      count: list.length,
      titleHolders: 0,
      titleWins: 0,
      defenses: 0,
      bestTitle: 'none',
      bestTotal: 0,
      bestStreak: 0,
      honorable: 0,
      record: { w: 0, l: 0, d: 0, ko: 0, fights: 0 },
    };
    const order = ['none', 'ranked', 'domestic', 'pacific', 'world'];
    for (const row of list) {
      if (order.indexOf(row.bestTitle) >= order.indexOf('domestic')) {
        out.titleHolders += 1;
        out.titleWins += 1;
      }
      out.defenses += row.defenses || 0;
      if (order.indexOf(row.bestTitle) > order.indexOf(out.bestTitle)) out.bestTitle = row.bestTitle;
      if ((row.total || 0) > out.bestTotal) out.bestTotal = row.total;
      if ((row.bestStreak || 0) > out.bestStreak) out.bestStreak = row.bestStreak;
      if (row.ending === 'honorable') out.honorable += 1;
      for (const key of ['w', 'l', 'd', 'ko', 'fights']) out.record[key] += (row.record && row.record[key]) || 0;
    }
    return out;
  };

  // 最高位のキー（保存の記録の bestTitle、summary の bestTitle）から表示名を返す（docs/api.md 7節 E19・8節。T-222）。
  // 中身は Dopa.record.bestTitleLabel と同じ。名鑑（T-216）のように view を通らない画面が呼ぶ口。
  // state も乱数も使わない
  save.bestTitleLabel = function (key) {
    return Dopa.record.bestTitleLabel(key);
  };

  Dopa.save = save;
})(typeof globalThis !== 'undefined' ? globalThis : this);
