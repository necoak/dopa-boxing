// 試合の画面だけの自己テスト（T-211）。検査用の1枚（dist/index.test.html）にだけ入る。
// 画面の値は進行（Dopa.ui.game）の events・view と Dopa.config から取り、数をここに書かない。
(function () {
  'use strict';
  var Dopa = (globalThis.Dopa = globalThis.Dopa || {});
  var ui = (Dopa.ui = Dopa.ui || {});
  var SCREEN = { screen: 'fight' };

  function text(node) {
    return (node.textContent || '').replace(/\s+/g, ' ').trim();
  }

  function q(root, sel) {
    var n = root.querySelector(sel);
    return n ? text(n) : null;
  }

  // 上の帯の状態の行が、状態がいちばん重なった期でも横にはみ出さない（T-218。測り方は selftest-practice.js の ui.bandStressProblems）
  ui.registerSelfTest('試合：状態がいちばん重なった帯も横にはみ出さない', function (ctx) {
    var bad = ui.bandStressProblems(ctx.root);
    return bad.length ? bad.join(' / ') : { ok: true, detail: '幅 ' + window.innerWidth };
  }, SCREEN);

  // 完了条件1・2：種類、相手（名前・スタイル・強さの言い方）、ラウンドの行、結果、通算の戦績、伸び。アマは大会名と結果の段だけ
  ui.registerSelfTest('試合：イベントどおりの中身', function (ctx) {
    var F = ui.fightText;
    var f = F.read(ui.game.events);
    var bad = [];
    if (!f) return '最後の操作のイベントに試合がない';
    var s = f.started;
    var r = f.result;
    if (!ctx.root.querySelector('.practice-band')) bad.push('上の帯がない');
    if (q(ctx.root, '[data-result]') !== r.label) bad.push('結果が「' + q(ctx.root, '[data-result]') + '」（イベントは ' + r.label + '）');
    if (q(ctx.root, '[data-fact="growth"] dd') !== F.growthLine(r.growth)) bad.push('伸びがイベントと違う');
    if (f.amateur) {
      if (q(ctx.root, '[data-tournament]') !== s.label) bad.push('大会名が違う');
      if (ctx.root.querySelector('[data-opponent]')) bad.push('アマなのに相手が出ている');
      if (ctx.root.querySelector('[data-round]')) bad.push('アマなのにラウンドの行がある');
      var lic = q(ctx.root, '[data-license]');
      if (r.license && lic !== Dopa.config.labels.licenses[r.license]) bad.push('ライセンスの知らせが「' + lic + '」');
      if (!r.license && lic !== null) bad.push('ライセンスがないのに知らせがある');
      if (ctx.params.preset === 'amateur' && !r.license) bad.push('fight:amateur にライセンスの知らせがない');
    } else {
      if (q(ctx.root, '[data-fight-kind]') !== s.label) bad.push('試合の種類が違う');
      if (q(ctx.root, '[data-opponent-name]') !== s.opponent.name) bad.push('相手の名前が違う');
      if (q(ctx.root, '[data-opponent-style]') !== s.opponent.styleLabel) bad.push('相手のスタイルが違う');
      var st = q(ctx.root, '[data-strength]');
      var labels = ((Dopa.config.fight || {}).strengthBands || []).map(function (b) { return b.label; });
      if (st !== s.opponent.strength || labels.indexOf(st) < 0) bad.push('強さが「' + st + '」（config の言い方でない）');
      if (/[0-9０-９]/.test(st || '')) bad.push('強さに数字が出ている');
      var rows = ctx.root.querySelectorAll('[data-round]');
      if (rows.length !== f.rounds.length) bad.push('ラウンドの行が ' + rows.length + '本（イベントは ' + f.rounds.length + '本）');
      f.rounds.forEach(function (e, i) {
        var row = rows[i];
        if (!row) return;
        if (q(row, '[data-punches]') !== String(e.own.punches)) bad.push(e.round + 'R の手数が違う');
        if (q(row, '[data-taken]') !== String(e.opponent.landed)) bad.push(e.round + 'R の被弾が違う');
        var want = e.own.down ? 'own' : e.opponent.down ? 'opponent' : null;
        if (row.getAttribute('data-down') !== want) bad.push(e.round + 'R のダウンが違う');
      });
      if (q(ctx.root, '[data-finish-round]') !== F.TEXT.finish(r.rounds)) bad.push('終わったラウンドが違う');
      var rec = q(ctx.root, '[data-record]') || '';
      if (rec.indexOf(ui.band.TEXT.record(r.record)) !== 0) bad.push('通算の戦績が「' + rec + '」');
      var rk = ctx.root.querySelector('[data-ranking]');
      if (!s.titleAtStake && r.rankAfter > 0) {
        if (!rk) bad.push('ランキングの行がない');
        else if (rk.getAttribute('data-rank-delta') !== String(r.rankDelta || 0)) bad.push('ランキングの動きが違う');
      } else if (rk) {
        bad.push('ランキングの行が出ている（王座の懸かる試合かランキングの外）');
      }
      if (ctx.params.preset === 'ko-loss') {
        if (!(r.rankDelta < 0) || !rk || !rk.classList.contains('is-down')) bad.push('fight:ko-loss でランキングが下がって見えない');
        if (r.result !== 'koLoss' && r.result !== 'tkoLoss') bad.push('fight:ko-loss が KO・TKO負けでない');
      }
    }
    var all = text(ctx.root);
    ['試合力', '評価', 'ライン'].forEach(function (w) { if (all.indexOf(w) >= 0) bad.push('「' + w + '」が出ている'); });
    return bad.length ? bad.join(' / ') : { ok: true, detail: (f.amateur ? s.label : s.label + ' ' + f.rounds.length + 'R') + ' ' + r.label };
  }, SCREEN);

  // 完了条件1・4：王座の得失（新王者・N度目の防衛・王座を失った・王座に届かず）。防衛戦は「指名挑戦者」
  ui.registerSelfTest('試合：王座と防衛', function (ctx) {
    var F = ui.fightText;
    var f = F.read(ui.game.events);
    var bad = [];
    var got = ctx.root.querySelector('[data-title-result]');
    var kind = got ? got.getAttribute('data-title-result') : null;
    var want = f.won ? 'won' : f.defended ? 'defended' : f.lost ? 'lost' : f.challenge ? 'missed' : null;
    if (kind !== want) bad.push('王座の結果が ' + kind + '（イベントからは ' + want + '）');
    if (f.defended && text(got) !== F.TEXT.titleDefended(f.defended.defenses)) bad.push('防衛の回数が違う');
    if (f.started.titleAtStake) {
      var ev = f.won || f.defended || f.lost;
      var wc = ev ? ev.weightClass : ui.game.view().boxer.weightClass;
      var label = (Dopa.config.weightClasses.filter(function (w) { return w.key === wc; })[0] || {}).label;
      var name = q(ctx.root, '[data-title-name]') || '';
      if (!label || name.indexOf(label) !== 0) bad.push('王座名に階級名がない: ' + name);
    } else if (ctx.root.querySelector('[data-title-name]')) {
      bad.push('王座の懸からない試合に王座名が出ている');
    }
    var ch = ctx.root.querySelector('[data-challenger]');
    var chName = Dopa.config.labels.defenseOpponent;
    if (f.defense && (!ch || text(ch) !== chName)) bad.push('防衛戦に「' + chName + '」がない');
    if (!f.defense && ch) bad.push('防衛戦でないのに「' + chName + '」がある');
    var p = ctx.params.preset;
    if (p === 'title-win' && (kind !== 'won' || !f.challenge)) bad.push('fight:title-win が王座戦の勝ちでない');
    if (p === 'defense' && (kind !== 'defended' || f.rounds.length !== f.started.rounds)) bad.push('fight:defense が全ラウンドの防衛でない');
    return bad.length ? bad.join(' / ') : { ok: true, detail: want || '王座なし' };
  }, SCREEN);

  // 完了条件3〜5・K3・K7：主ボタンは「次へ」でいちばん下。?screen= で開いたときは自動で進まない。
  // 試合のない期のイベントからは試合を読まない（練習の画面は fight へ移らない）
  ui.registerSelfTest('試合：「次へ」と、?screen= では自動で進まない', function (ctx) {
    var bad = [];
    var p = ctx.root.querySelector('[data-primary]');
    if (!p || p.getAttribute('data-action') !== 'next') bad.push('主ボタンが「次へ」でない');
    var buttons = ctx.root.querySelectorAll('button');
    if (buttons.length && buttons[buttons.length - 1] !== p) bad.push('「次へ」がいちばん下のボタンでない');
    if (ctx.root.querySelector('[data-auto-ms]') || ctx.root.querySelector('.fight-timer')) bad.push('?screen= で開いたのに自動で進む印がある');
    if (ui.game.fightShowing !== null) bad.push('?screen= で開いたのに流れの印（fightShowing）が立っている');
    if (ui.fightText.read([{ type: 'fightResult', result: 'noFight', reason: 'injury' }]) !== null) bad.push('試合のない期のイベントを試合として読む');
    if (ui.fightText.read([{ type: 'reelStopped' }]) !== null) bad.push('練習だけのイベントを試合として読む');
    return bad.length ? bad.join(' / ') : { ok: true, detail: '自動で進まない' };
  }, SCREEN);
})();
