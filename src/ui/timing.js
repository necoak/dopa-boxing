'use strict';
// 画面の待ち時間（T-207）。タップなしで次へ進む画面の待ち時間を、ここ1か所にまとめる（M4 の演出の入口）。
// ゲームの数値ではなく、見せ方の長さ（ミリ秒）。ゲームのルールは持たない。DOM に触らない（node からも読める）。
//
//   Dopa.ui.timing.wait(name)        その場面の待ち時間（ミリ秒。下の表 × 倍率）。知らない名前は例外
//   Dopa.ui.timing.after(name, fn)   待ち時間のあとに fn を1回呼ぶ。戻り値は取り消しの関数（呼ぶと fn は呼ばれない）
//   Dopa.ui.timing.setScale(k)       待ち時間の倍率（既定 1）。テストで短くする口（0 で、次の一巡りですぐ）。
//                                    e2e は page.evaluate(() => Dopa.ui.timing.setScale(0)) のように使う
//   Dopa.ui.timing.scale()           いまの倍率
//   Dopa.ui.timing.names()           場面の名前の一覧
//
// 場面
//   gymrank : 序列の発表を出してから、次の局面へ進むまで（docs/backlog.md M2 の PM が決めたこと8。押せばすぐ進む）

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  // 場面ごとの待ち時間（ミリ秒）
  const WAITS = {
    gymrank: 1800,
  };

  let factor = 1;

  function wait(name) {
    if (!Object.prototype.hasOwnProperty.call(WAITS, name)) throw new Error('timing: 知らない場面です: ' + name);
    return WAITS[name] * factor;
  }

  function after(name, fn) {
    let done = false;
    const id = global.setTimeout(() => {
      if (done) return;
      done = true;
      fn();
    }, wait(name));
    return function cancel() {
      if (done) return;
      done = true;
      global.clearTimeout(id);
    };
  }

  function setScale(k) {
    const n = Number(k);
    if (!(n >= 0) || !isFinite(n)) throw new Error('timing: 倍率は0以上の数にしてください: ' + k);
    factor = n;
  }

  ui.timing = {
    wait: wait,
    after: after,
    setScale: setScale,
    scale: () => factor,
    names: () => Object.keys(WAITS),
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
