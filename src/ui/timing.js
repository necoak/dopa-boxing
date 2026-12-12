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
//   Dopa.ui.timing.reduced()         動きを減らす設定（prefers-reduced-motion: reduce）か。node では false
//
// 場面
//   gymrank  : 序列の発表を出してから、次の局面へ進むまで（docs/backlog.md M2 の PM が決めたこと8。押せばすぐ進む）
//   practice : 練習でスピンを押して止まったリールを見せてから、次の期（か止まる画面）へ進むまで（T-208。押せばすぐ進む）
//   fight    : 試合の結果を見せてから、次の期（か止まる画面）へ進むまで（T-211。アマの大会・ふつうの試合・防衛戦。押せばすぐ進む。
//              王座に挑む試合は自動で進まないので使わない）。ラウンドの行を読むので練習より長い
//
// 動きを減らす設定のときは、REDUCED に値のある場面だけ短くする（T-208 の完了条件7。企画書「prefers-reduced-motion の
// ときは演出を短くする」）。序列の発表は読む文があるので短くしない。試合（T-211）は短くする。倍率（setScale）は、どちらの値にもかける。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  // 場面ごとの待ち時間（ミリ秒）
  const WAITS = {
    gymrank: 1800,
    practice: 1600,
    fight: 2400,
  };

  // 動きを減らす設定のときの待ち時間（ミリ秒）。ない場面は WAITS のまま
  const REDUCED = {
    practice: 600,
    fight: 900,
  };

  function reduced() {
    try {
      return !!(typeof global.matchMedia === 'function' && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (e) {
      return false;
    }
  }

  let factor = 1;

  function wait(name) {
    if (!Object.prototype.hasOwnProperty.call(WAITS, name)) throw new Error('timing: 知らない場面です: ' + name);
    const base = reduced() && Object.prototype.hasOwnProperty.call(REDUCED, name) ? REDUCED[name] : WAITS[name];
    return base * factor;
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
    reduced: reduced,
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
