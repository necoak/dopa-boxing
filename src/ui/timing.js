'use strict';
// 画面の待ち時間（T-208 の完了条件7）。演出の長さはゲームの数値ではないので config には置かず、src/ui/ のここ1か所にまとめる。
// 動きを減らす設定（prefers-reduced-motion: reduce）のときは reduced の値を使う（短くする）。
//
//   ui.timing.ms(名前)        いまの設定での待ち時間（ms）。知らない名前は null（自動では進まない）
//   ui.timing.reduced()       動きを減らす設定か（matchMedia が使えなければ false）
//   ui.timing.TABLE           名前 → { normal, reduced }
//
// 名前
//   gymrankAuto   序列の発表がタップなしで次へ進むまで（T-207。もとは src/styles/gymrank.css の --gymrank-auto。T-208 でここへ移した。
//                 値は変えていない）
//   practiceStop  練習で、止まったリールを見せてから次の期（か止まる画面）へ進むまで（T-208）
//   fightShow     試合の画面（練習のスピンの流れから来たとき）で、結果を見せてから次の期（か止まる画面）へ進むまで（T-211）。
//                 王座に挑む試合はこの時間では進まない（結果で止まり、「次へ」で進む）

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  const TABLE = {
    gymrankAuto: { normal: 1800, reduced: 900 },
    practiceStop: { normal: 1200, reduced: 500 },
    fightShow: { normal: 2400, reduced: 1200 },
  };

  function reduced() {
    try {
      return !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (e) {
      return false;
    }
  }

  function ms(name) {
    if (!Object.prototype.hasOwnProperty.call(TABLE, name)) return null;
    return reduced() ? TABLE[name].reduced : TABLE[name].normal;
  }

  ui.timing = { TABLE, ms, reduced };
})(typeof globalThis !== 'undefined' ? globalThis : this);
