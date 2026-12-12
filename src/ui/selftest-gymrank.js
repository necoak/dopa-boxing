'use strict';
// 序列の発表の画面だけの自己テスト（T-207）。検査用の1枚（dist/index.test.html）にだけ入る。
// 全画面に共通の項目は src/ui/selftest.js、登録口は src/ui/testapi.js。
// 正は view（Dopa.ui.game.current() の data.view）と config。画面がそれをそのまま出しているかを見る。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  function text(node) {
    return node ? (node.textContent || '').replace(/\s+/g, ' ').trim() : '';
  }

  function dataOf() {
    const data = ui.game.current();
    return data && data.view && data.view.phase === 'rankAnnounce' ? data : null;
  }

  const LABELS = { ace: 'エース', second: '二番手', buried: '埋もれ' };
  const times = (rate) => '×' + Number(Number(rate).toFixed(2));

  // 立場の名前が view.current.rank のもの
  ui.registerSelfTest('序列の発表：立場の名前', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const rank = data.view.current && data.view.current.rank;
    if (!LABELS[rank]) return '立場が読めません: ' + rank;
    const shown = text(ctx.root.querySelector('[data-rank-label]'));
    if (shown !== LABELS[rank]) return '立場が「' + shown + '」（view は ' + rank + '）';
    if (ctx.root.querySelector('[data-rank]').getAttribute('data-rank') !== rank) return '札の目印が違います';
    if (text(ctx.root.querySelector('[data-gym-name]')) !== data.view.gym.name) return 'ジム名が違います';
    return { ok: true, detail: shown };
  }, { screen: 'gymrank' });

  // 効き方：練習の伸びは view.gym.trainingRate、挑戦の声は config.gymRank の立場の matchmaking、試合が組まれない期は noFightRate があるときだけ
  ui.registerSelfTest('序列の発表：練習と試合への効き方が view と config のまま', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const rank = data.view.current.rank;
    const row = Dopa.config.gymRank[rank] || {};
    const rate = text(ctx.root.querySelector('[data-training-rate]'));
    if (rate !== times(data.view.gym.trainingRate)) return '練習の伸びが「' + rate + '」（view は ' + data.view.gym.trainingRate + '）';
    const mm = text(ctx.root.querySelector('[data-matchmaking]'));
    if (mm !== times(row.matchmaking === undefined ? 1 : row.matchmaking)) return '挑戦の声が「' + mm + '」';
    const opp = text(ctx.root.querySelector('[data-opponent]'));
    const bonus = row.opponentBonus || 0;
    const wantOpp = bonus < 0 ? '相手を選べる' : bonus > 0 ? '不利な相手' : 'ふつうの相手';
    if (opp !== wantOpp) return '試合の相手が「' + opp + '」（狙いは ' + wantOpp + '）';
    const nofight = ctx.root.querySelector('[data-nofight]');
    if (!!row.noFightRate !== !!nofight) return '試合が組まれない期の有無が config と違います';
    if (nofight && text(nofight) !== Math.round(row.noFightRate * 100) + '%') return '試合が組まれない期が「' + text(nofight) + '」';
    // 内部の点数（相手の強さの補正の数）を出さない（U9）
    if (/[+−-]\s*\d/.test(text(ctx.root.querySelector('[data-effects]')))) return '効き方に補正の数が出ています';
    return { ok: true, detail: rate + '・' + opp + '・声 ' + mm + (nofight ? '・試合なし ' + text(nofight) : '') };
  }, { screen: 'gymrank' });

  // 主ボタン「次へ」がいちばん下。「戻る」はない
  ui.registerSelfTest('序列の発表：次へが主ボタンでいちばん下、戻るはない', function (ctx) {
    const primary = ctx.root.querySelectorAll('[data-primary]');
    if (primary.length !== 1) return '主ボタンが ' + primary.length + '個';
    if (text(primary[0]) !== '次へ' || primary[0].getAttribute('data-action') !== 'next') return '主ボタンが「' + text(primary[0]) + '」';
    if (ctx.root.querySelector('[data-action="back"]')) return '戻るがあります';
    const top = primary[0].getBoundingClientRect().top;
    for (const n of ctx.root.querySelectorAll('#app *')) {
      if (primary[0].contains(n) || n.contains(primary[0])) continue;
      const r = n.getBoundingClientRect();
      if (r.height > 0 && r.bottom > top + 1) return '「' + text(n).slice(0, 12) + '」が次へより下にあります';
    }
    return true;
  }, { screen: 'gymrank' });

  // ?screen= で直接開いた画面（と見本）は、タップなしで進まない（K3）。自動で進む印がなく、進行が描いた data でもない
  ui.registerSelfTest('序列の発表：直接開いたときは自動で進まない（K3）', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    if (!ctx.params || ctx.params.screen !== 'gymrank') return { ok: true, detail: '進行で来た画面（直接開いていない）' };
    if (ui.game.live(data)) return '直接開いたのに、進行が描いた data になっています';
    if (ctx.root.querySelector('[data-auto]')) return '直接開いたのに、自動で進む印があります';
    return { ok: true, detail: '待ち時間 ' + ui.timing.wait('gymrank') + 'ms（進行で来たときだけ）' };
  }, { screen: 'gymrank' });
})(typeof globalThis !== 'undefined' ? globalThis : this);
