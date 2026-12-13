'use strict';
// 保存の形（T-115）。Dopa.save。
// docs/api.md 8節。保存するのはドクターストップ以外で引退した選手（D-005）。
// localStorage には触らない（読み書きは UI 側で try/catch に包む。CLAUDE.md）。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});

  const save = {};

  const FORMAT = 1; // 保存データの形の版。読めない版は broken にする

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
      growthType: state.boxer.growthType,
      genius: state.boxer.genius,
      gym: state.gym.key,
      gymHistory: state.gym.history.slice(),
      weightClass: state.boxer.weightClass,
      classHistory: state.boxer.classHistory.slice(),
      mode: state.mode,
      age: Dopa.career.ageOf(state.term),
      record: Object.assign({}, state.career.record),
      bestStreak: state.career.bestStreak,
      bestTitle: state.career.bestTitle,
      defenses: state.career.defenses,
      titleClasses: state.career.titleClasses.slice(),
      ending: state.ending,
      refusals: state.career.refusals,
      titles: Dopa.record.titles(state, state.records).map((t) => t.key),
      seniors: state.seniors.map((s) => s.id),
      inherited: state.history.inherited.slice(),
      // M2 の宿題で足したもの（docs/api.md 8節、7節 L16・L17。T-221）。ない古い記録も isValid は通す（null として読む）
      bestTitleWeightClass: Dopa.record.bestTitleWeightClassOf(state),
      proTest: Dopa.record.proTestOf(state),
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

  // -------------------------------------------------------------------------
  // 保存の上限と入れ替え（T-171。企画書12節「引退」、docs/api.md 8節「M1.6 で足したもの」）
  // どれも純粋な関数。渡した配列と中の記録を書き換えず、records にはいつも新しい配列を返す。
  // localStorage には触らない（書くのは UI。M3 の T-302）
  // -------------------------------------------------------------------------
  const listOf = (records) => (Array.isArray(records) ? records.slice() : []);
  const isId = (id) => typeof id === 'string' && id.length > 0;
  const indexOfId = (list, id) => {
    for (let i = 0; i < list.length; i += 1) {
      if (list[i] && list[i].id === id) return i;
    }
    return -1;
  };

  // 件数が上限（Dopa.config.storage.maxBoxers）以上なら true。null・undefined・空は false
  save.isFull = function (records) {
    return Array.isArray(records) && records.length >= Dopa.config.storage.maxBoxers;
  };

  // 名鑑が上限でなければ、末尾に足す
  save.add = function (records, record) {
    const list = listOf(records);
    if (!save.isValid(record)) return { ok: false, records: list, reason: 'noRecord' };
    if (save.isFull(list)) return { ok: false, records: list, reason: 'full' };
    if (indexOfId(list, record.id) >= 0) return { ok: false, records: list, reason: 'duplicateId' };
    list.push(record);
    return { ok: true, records: list, reason: null };
  };

  // removeId の選手を消し、残りの順を保ったまま新しい選手を末尾に足す（件数は変わらない）。
  // 名鑑が上限でなくても動く
  save.replace = function (records, record, removeId) {
    const list = listOf(records);
    if (!save.isValid(record)) return { ok: false, records: list, removed: null, reason: 'noRecord' };
    if (!isId(removeId)) return { ok: false, records: list, removed: null, reason: 'noRemoveId' };
    const at = indexOfId(list, removeId);
    if (at < 0) return { ok: false, records: list, removed: null, reason: 'notFound' };
    const rest = list.slice(0, at).concat(list.slice(at + 1));
    if (indexOfId(rest, record.id) >= 0) return { ok: false, records: list, removed: null, reason: 'duplicateId' };
    rest.push(record);
    return { ok: true, records: rest, removed: list[at], reason: null };
  };

  // id の選手を消す（名鑑の削除。残りの順を保つ）
  save.remove = function (records, id) {
    const list = listOf(records);
    if (!isId(id)) return { ok: false, records: list, removed: null, reason: 'noRemoveId' };
    const at = indexOfId(list, id);
    if (at < 0) return { ok: false, records: list, removed: null, reason: 'notFound' };
    const removed = list[at];
    list.splice(at, 1);
    return { ok: true, records: list, removed, reason: null };
  };

  Dopa.save = save;
})(typeof globalThis !== 'undefined' ? globalThis : this);
