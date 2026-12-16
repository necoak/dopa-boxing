'use strict';
// 序列の発表の画面だけの自己テスト（T-207）。検査用の1枚（dist/index.test.html）にだけ入る。
// 全画面に共通の項目は src/ui/selftest.js、登録口は src/ui/testapi.js。
// 正は view（Dopa.ui.game.current() の data.view）と config。画面がそれをそのまま出しているかを見る。
// T-408 で立場の札が出る演出の段（draft.fx・data-fx）の項目を足した。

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

  const times = (rate) => '×' + Number(Number(rate).toFixed(2));

  // 立場の名前とひとことが、view.current.rank の立場の config.gymRank の label・note
  ui.registerSelfTest('序列の発表：立場の名前', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const rank = data.view.current && data.view.current.rank;
    const row = Dopa.config.gymRank[rank];
    if (!row || !row.label) return '立場が読めません: ' + rank;
    const shown = text(ctx.root.querySelector('[data-rank-label]'));
    if (shown !== row.label) return '立場が「' + shown + '」（config.gymRank.' + rank + '.label は ' + row.label + '）';
    const note = text(ctx.root.querySelector('[data-rank-note]'));
    if (!row.note || note !== row.note) return '立場のひとことが「' + note + '」（config.gymRank.' + rank + '.note は ' + row.note + '）';
    if (ctx.root.querySelector('[data-rank]').getAttribute('data-rank') !== rank) return '札の目印が違います';
    if (text(ctx.root.querySelector('[data-gym-name]')) !== data.view.gym.name) return 'ジム名が違います';
    // エースの決まりの1行は、立場の名前を config.gymRank.ace.label から引く（T-308。文の中に立場の名前を書かない）
    const rule = text(ctx.root.querySelector('[data-rule]'));
    if (!rule) return '立場の決まりの1行がありません';
    const aceRule = rank === 'ace' && Dopa.config.gymRank.aceKeepsUntilClassUp;
    if (aceRule && rule.indexOf(Dopa.config.gymRank.ace.label) !== 0) return '決まりの1行「' + rule + '」が config.gymRank.ace.label（' + Dopa.config.gymRank.ace.label + '）で始まっていません';
    return { ok: true, detail: shown + '・' + rule };
  }, { screen: 'gymrank' });

  // 効き方：練習の伸びは view.gym.trainingRate、挑戦の声は view.gym.matchmakingRate、試合の相手は config.gymRank の立場の opponentLabel、
  // 試合が組まれない期は noFightRate があるときだけ
  ui.registerSelfTest('序列の発表：練習と試合への効き方が view と config のまま', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const rank = data.view.current.rank;
    const row = Dopa.config.gymRank[rank] || {};
    const rate = text(ctx.root.querySelector('[data-training-rate]'));
    if (rate !== times(data.view.gym.trainingRate)) return '練習の伸びが「' + rate + '」（view は ' + data.view.gym.trainingRate + '）';
    const mm = text(ctx.root.querySelector('[data-matchmaking]'));
    if (typeof data.view.gym.matchmakingRate !== 'number') return 'view.gym.matchmakingRate が数ではありません';
    if (mm !== times(data.view.gym.matchmakingRate)) return '挑戦の声が「' + mm + '」（view は ' + data.view.gym.matchmakingRate + '）';
    const opp = text(ctx.root.querySelector('[data-opponent]'));
    if (!row.opponentLabel || opp !== row.opponentLabel) return '試合の相手が「' + opp + '」（config.gymRank.' + rank + '.opponentLabel は ' + row.opponentLabel + '）';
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
  // 立場の札が出る演出の段（T-408。F1・F3）：draft.fx の見本は data-fx="announce" のまま立ち（動かない）、効き方の表と決まりの1文は
  // 伏せてあり（data-fx-pending。場所は取ってある）、札に光の筋（data-fx-scene="announce"）がある。draft.fx のない見本と既定の
  // 状態には data-fx も演出の途中の目印もない。進行が描いた画面は data-fx が announce か、ないか
  ui.registerSelfTest('序列の発表：演出の段（data-fx）が draft.fx のまま（T-408）', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const wrap = ctx.root.querySelector('.gr');
    if (!wrap) return '画面の入れ物がありません';
    const fx = data.draft && data.draft.fx;
    const stage = wrap.getAttribute('data-fx');
    const marks = ctx.root.querySelectorAll('[data-fx-pending], [data-fx-scene]');
    if (!fx) {
      if (ui.game.live(data)) {
        if (stage !== null && stage !== 'announce') return 'data-fx が知らない段 ' + stage;
        return { ok: true, detail: '進行が描いた画面（段 ' + (stage || 'なし') + '）' };
      }
      if (stage !== null) return 'draft.fx のない見本に data-fx="' + stage + '" があります';
      if (wrap.hasAttribute('data-fx-live') || wrap.hasAttribute('style')) return 'draft.fx のない見本が動いています';
      if (marks.length) return 'draft.fx のない見本に演出の途中の目印があります';
      return { ok: true, detail: '演出なし' };
    }
    if (fx.stage !== 'announce') return '知らない段 ' + fx.stage;
    if (stage !== 'announce') return 'data-fx が ' + stage + '（draft.fx.stage は announce）';
    if (wrap.hasAttribute('data-fx-live') || wrap.hasAttribute('data-auto')) return '見本なのに動いています';
    for (const sel of ['[data-effects]', '[data-rule]']) {
      const node = ctx.root.querySelector(sel);
      if (!node || !node.hasAttribute('data-fx-pending')) return sel + ' が伏せてありません';
      if (getComputedStyle(node).visibility !== 'hidden') return sel + ' が見えています';
      if (!(node.getBoundingClientRect().height > 0)) return sel + ' の場所が取ってありません';
    }
    const badge = ctx.root.querySelector('[data-rank]');
    const burst = ctx.root.querySelector('[data-fx-scene="announce"]');
    if (!burst || !badge.contains(burst)) return '札の光の筋がありません';
    if (getComputedStyle(badge).visibility === 'hidden' || !text(badge.querySelector('[data-rank-label]'))) return '札が見えていません';
    return { ok: true, detail: '段 announce：札「' + text(badge.querySelector('[data-rank-label]')) + '」' };
  }, { screen: 'gymrank' });
})(typeof globalThis !== 'undefined' ? globalThis : this);
