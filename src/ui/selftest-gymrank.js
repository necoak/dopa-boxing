// 序列の発表の画面だけの自己テスト（T-207）。検査用の1枚（dist/index.test.html）にだけ入る。
// 画面の値は進行（Dopa.ui.game）の view と Dopa.config から取り、数をここに書かない。
(function () {
  'use strict';
  var Dopa = (globalThis.Dopa = globalThis.Dopa || {});
  var ui = (Dopa.ui = Dopa.ui || {});
  var SCREEN = { screen: 'gymrank' };

  function text(node) {
    return (node.textContent || '').replace(/\s+/g, ' ').trim();
  }

  function q(root, sel) {
    var n = root.querySelector(sel);
    return n ? text(n) : null;
  }

  // 立場の名前、ジム名と種類、練習の倍率（view.gym.trainingRate）、試合の相手、試合が組まれない期（config にあるときだけ）
  ui.registerSelfTest('序列の発表：立場と、練習と試合への効き方', function (ctx) {
    var R = ui.gymrankText;
    var view = ui.game.view();
    var rank = view.current && view.current.rank;
    var bad = [];
    if (q(ctx.root, '[data-rank-label]') !== Dopa.config.gymRank[rank].label) bad.push('立場の名前が「' + q(ctx.root, '[data-rank-label]') + '」（view は ' + rank + '）');
    if (q(ctx.root, '[data-gym-name]') !== view.gym.name) bad.push('ジム名が違う');
    if (q(ctx.root, '[data-gym-kind]') !== view.gym.label) bad.push('ジムの種類が違う');
    if (q(ctx.root, '[data-effect="training"] dd') !== R.TEXT.times + R.rate(view.gym.trainingRate)) bad.push('練習の倍率が view.gym.trainingRate（' + view.gym.trainingRate + '）と違う');
    if (q(ctx.root, '[data-effect="opponent"] dd') !== R.TEXT.opponent[R.opponentKind(Dopa.config, rank)]) bad.push('試合の相手の言い方が違う');
    var nf = R.noFightRate(Dopa.config, rank);
    var nfText = q(ctx.root, '[data-effect="noFight"] dd');
    if (nf === null && nfText !== null) bad.push('試合が組まれない期の行が出ている');
    if (nf !== null && nfText !== R.TEXT.noFightText(R.pct(nf))) bad.push('試合が組まれない期の行が「' + nfText + '」');
    if (ctx.params.preset === 'buried' && nf === null) bad.push('gymrank:buried に試合が組まれない期の行がない');
    var all = text(ctx.root);
    ['試合力', '評価', 'ライン'].forEach(function (w) { if (all.indexOf(w) >= 0) bad.push('「' + w + '」が出ている'); });
    return bad.length ? bad.join(' / ') : { ok: true, detail: Dopa.config.gymRank[rank].label + '、練習 ×' + R.rate(view.gym.trainingRate) + (nf !== null ? '、試合なし ' + R.pct(nf) + '%' : '') };
  }, SCREEN);

  // 「戻る」がない。主ボタンは「次へ」（next）。?screen= で開いたときは自動で進まない（K3：時間の印も残り時間の帯もない）
  ui.registerSelfTest('序列の発表：「次へ」だけで、?screen= では自動で進まない', function (ctx) {
    var bad = [];
    if (ctx.root.querySelector('[data-action="back"]')) bad.push('「戻る」が出ている');
    var p = ctx.root.querySelector('[data-primary]');
    if (!p || p.getAttribute('data-action') !== 'next') bad.push('主ボタンが「次へ」でない');
    if (!ui.game.find({ type: 'next' })) bad.push('actions に next がない');
    if (ctx.root.querySelector('[data-auto-ms]') || ctx.root.querySelector('.gymrank-timer')) bad.push('?screen= で開いたのに自動で進む印がある');
    if (ui.game.view().phase !== 'rankAnnounce') bad.push('局面が rankAnnounce でない');
    return bad.length ? bad.join(' / ') : { ok: true, detail: '自動で進まない' };
  }, SCREEN);
})();
