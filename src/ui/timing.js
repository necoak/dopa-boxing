'use strict';
// 待ち時間（T-207）。画面がタップなしで先へ進むまでの待ち時間を、ここ1か所にまとめる。
// M4 の演出はここを入口にする（docs/backlog.md M2 の申し送り「待ち時間は src/ui/ の1か所にまとまっている」）。
// ゲームの数値ではなく、画面の見せ方の長さ（ミリ秒）なので src/engine/config.js には置かない。
//
//   const t = Dopa.ui.timing;
//   t.wait('gymrank')            待ち時間（ミリ秒）。表にない名前は例外（書き間違いで黙って 0 にならないように）
//   t.after('gymrank', fn)       待ち時間のあとに fn を1回呼ぶ予約。取り消す関数を返す
//   t.cancelAll()                予約を全部取り消す（src/ui/app.js が画面を出し直すたびに呼ぶ。前の画面の予約が残らない）
//   t.pending()                  まだ呼ばれていない予約の数（自己テストが「?screen= で開いた画面は進まない」を見る）
//
// 自動で進む画面の決まり（docs/backlog.md K3）：?screen= で開いた画面（見本の状態。ctx.game.opened が true）は予約しない。
// 予約は、遊んでいてその画面に着いたときだけ。予約した画面は、外側の要素に data-auto-next="待ち時間" を立てる（e2e が読む）。
// 動きを減らす設定（prefers-reduced-motion）でも待ち時間は同じ（読むための間で、動きではない）。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  // 名前 → 待ち時間（ミリ秒）
  const WAITS = {
    // 序列の発表（gymrank）：立場の名前と効き方を読む間。押せばすぐ進む
    gymrank: 1800,
  };

  const timers = new Set();

  function wait(name) {
    if (!Object.prototype.hasOwnProperty.call(WAITS, name)) throw new Error('timing: 待ち時間の表にない名前です: ' + name);
    return WAITS[name];
  }

  function after(name, fn) {
    const ms = wait(name);
    let id = null;
    const cancel = () => {
      if (id === null) return;
      global.clearTimeout(id);
      timers.delete(cancel);
      id = null;
    };
    id = global.setTimeout(() => {
      timers.delete(cancel);
      id = null;
      fn();
    }, ms);
    timers.add(cancel);
    return cancel;
  }

  function cancelAll() {
    Array.from(timers).forEach((cancel) => cancel());
  }

  ui.timing = { wait, after, cancelAll, pending: () => timers.size, names: () => Object.keys(WAITS) };
})(typeof globalThis !== 'undefined' ? globalThis : this);
