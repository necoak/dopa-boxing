'use strict';
// 年齢と劣化（T-111）。Dopa.aging。
// 企画書「年齢と劣化」。劣化はテクニックに効かせない（config.aging.noDecline）。
// 劣化の始まりはモードで変わる（modes.declineStartAge）。年齢で打ち切らない（D-003）。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});

  const aging = {};

  // モードで劣化の始まりがずれるぶん、表を引く年齢をずらす。
  // 通常は 26歳始まりなので、接待（28歳）なら2歳分、超接待（30歳）なら4歳分遅れる
  aging.effectiveAge = function (age, mode) {
    const shift = mode.declineStartAge - Dopa.config.aging.declineStartAge;
    return age - shift;
  };

  aging.row = function (age, mode) {
    const rows = Dopa.config.aging.byAge;
    const a = aging.effectiveAge(age, mode);
    let found = rows[0];
    for (const row of rows) if (a >= row.from) found = row;
    return found;
  };

  // その期の練習の伸びにかかる年齢の倍率
  aging.trainingRate = function (age, mode) {
    return aging.row(age, mode).trainingRate;
  };

  // その期の終わりに引く劣化。何も引かないときは null
  aging.decline = function (age, mode) {
    const row = aging.row(age, mode);
    if (!row.decline) return null;
    const out = {};
    for (const key of Object.keys(row.decline)) {
      if (Dopa.config.aging.noDecline.indexOf(key) >= 0) continue;
      out[key] = row.decline[key];
    }
    return Object.keys(out).length ? out : null;
  };

  // 画面の上の帯に出す短い印（企画書：26歳から「ピークを過ぎた」「下り坂」）
  aging.label = function (age, mode) {
    const a = aging.effectiveAge(age, mode);
    const rows = Dopa.config.aging.byAge;
    if (a < rows[1].from) return null;
    if (a < rows[2].from) return 'ピークを過ぎた';
    return '下り坂';
  };

  Dopa.aging = aging;
})(typeof globalThis !== 'undefined' ? globalThis : this);
