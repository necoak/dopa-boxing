// 練習の画面だけの自己テスト（T-208）。検査用の1枚（dist/index.test.html）にだけ入る。
// 画面の値は進行（Dopa.ui.game）の view と最後のイベント（game.events）と Dopa.config から取り、数をここに書かない。
(function () {
  'use strict';
  var Dopa = (globalThis.Dopa = globalThis.Dopa || {});
  var ui = (Dopa.ui = Dopa.ui || {});
  var SCREEN = { screen: 'practice' };

  function text(node) {
    return (node.textContent || '').replace(/\s+/g, ' ').trim();
  }

  function q(root, sel) {
    var n = root.querySelector(sel);
    return n ? text(n) : null;
  }

  // 上の帯（完了条件1）
  ui.registerSelfTest('練習：上の帯（期・年齢・級・ジム・序列・戦績・距離・次の目標）', function (ctx) {
    var T = ui.practiceText.TEXT;
    var v = ui.game.view();
    var bad = [];
    var want = {
      '[data-term-label]': v.boxer.label,
      '[data-age]': T.age(v.boxer.age),
      '[data-class]': v.career.classLabel,
      '[data-gym-kind]': v.gym.label,
      '[data-gym-name]': v.gym.name,
      '[data-record]': T.record(v.career.record),
      '[data-stage-label]': v.progress.stage,
      '[data-next-goal]': v.progress.nextGoal,
    };
    Object.keys(want).forEach(function (sel) {
      if (q(ctx.root, sel) !== String(want[sel])) bad.push(sel + ' が「' + q(ctx.root, sel) + '」（view は「' + want[sel] + '」）');
    });
    var rk = ctx.root.querySelector('[data-gym-rank]');
    if (v.gym.rank && (!rk || text(rk) !== T.rank[v.gym.rank])) bad.push('序列が出ていない');
    if (!v.gym.rank && rk) bad.push('序列のないジムに序列が出ている');
    if (!ctx.params.preset) {
      if (q(ctx.root, '[data-stage-label]') !== '圏外' || q(ctx.root, '[data-next-goal]') !== 'プロテスト') bad.push('practice の距離と次の目標が「圏外」「プロテスト」でない');
    }
    return bad.length ? bad.join(' / ') : { ok: true, detail: v.boxer.label + '、' + v.career.classLabel + '、' + v.progress.stage + '→' + v.progress.nextGoal };
  }, SCREEN);

  // リール7本（完了条件2・3）
  ui.registerSelfTest('練習：リール7本の並びと、止まったリールの計測・伸び・印・役の格', function (ctx) {
    var R = ui.practiceText;
    var rows = Dopa.config.reelRows || [];
    var labels = {};
    ui.game.view().abilities.forEach(function (a) { labels[a.key] = a.label; });
    var result = R.spinResult(ui.game.events);
    var bad = [];
    var lines = ctx.root.querySelectorAll('.preel-row');
    if (lines.length !== rows.length) bad.push('リールの段が ' + lines.length + '（config は ' + rows.length + '）');
    var total = 0;
    rows.forEach(function (row, i) {
      var line = lines[i];
      if (!line) return;
      var reels = line.querySelectorAll('.preel');
      var keys = Array.prototype.map.call(reels, function (n) { return n.getAttribute('data-ability'); });
      if (keys.join(',') !== row.join(',')) bad.push((i + 1) + '段目の並びが ' + keys.join(','));
      Array.prototype.forEach.call(reels, function (reel) {
        total++;
        var key = reel.getAttribute('data-ability');
        if (q(reel, '.preel-name') !== labels[key]) bad.push(key + ' の能力名がない');
        var ev = result.reels[key];
        if (!ev) {
          if (reel.hasAttribute('data-tier')) bad.push(key + ' はスピンの前なのに役の格がある');
          return;
        }
        if (reel.getAttribute('data-tier') !== ev.tier) bad.push(key + ' の役の格が ' + reel.getAttribute('data-tier'));
        if (q(reel, '.preel-metric-label') !== ev.metric.label) bad.push(key + ' の指標名が違う');
        if (q(reel, '[data-metric]') !== ev.metric.text) bad.push(key + ' の計測の数字が「' + q(reel, '[data-metric]') + '」');
        if (q(reel, '.preel-growth-num') !== R.growthText(ev.growth)) bad.push(key + ' の伸びが違う');
        if ((q(reel, '[data-mark]') || '') !== (ev.metric.mark || '')) bad.push(key + ' の印が違う');
      });
    });
    if (total !== (Dopa.config.abilityKeys || []).length) bad.push('リールが ' + total + '本');
    if (ctx.params.preset === 'stopped') {
      if (!result.stopped) bad.push('practice:stopped にスピンの結果がない');
      if (!ctx.root.querySelector('[data-mark]')) bad.push('practice:stopped に「！」がない');
      // 役の格が違えば見た目（背景の色）が違う
      var bg = {};
      Array.prototype.forEach.call(ctx.root.querySelectorAll('.preel[data-tier]'), function (n) {
        bg[n.getAttribute('data-tier')] = getComputedStyle(n).backgroundColor;
      });
      var tiers = Object.keys(bg);
      var colors = tiers.map(function (t) { return bg[t]; });
      if (colors.filter(function (c, i) { return colors.indexOf(c) === i; }).length !== tiers.length) bad.push('役の格の見た目が分かれていない: ' + JSON.stringify(bg));
    }
    if (!ctx.params.preset && result.stopped) bad.push('practice（スピンの前）に止まったリールがある');
    return bad.length ? bad.join(' / ') : { ok: true, detail: total + '本' + (result.stopped ? '、止まった' : '、まだ止まっていない') };
  }, SCREEN);

  // 「伸び×」と能力一覧（完了条件4・5）
  ui.registerSelfTest('練習：「伸び×」と能力一覧（数値・ランク・差）', function (ctx) {
    var R = ui.practiceText;
    var v = ui.game.view();
    var result = R.spinResult(ui.game.events);
    var bad = [];
    var rate = q(ctx.root, '[data-growth-total]');
    if (result.detail) {
      if (rate !== R.TEXT.rate + R.rateText(result.detail.parts.total)) bad.push('「伸び×」が「' + rate + '」（parts.total は ' + result.detail.parts.total + '）');
    } else if (rate !== null) {
      bad.push('スピンの前に「伸び×」が出ている');
    }
    var items = ctx.root.querySelectorAll('.practice-abilities .pab');
    if (items.length !== v.abilities.length) bad.push('能力一覧が ' + items.length + '個');
    var withDelta = 0;
    v.abilities.forEach(function (a, i) {
      var n = items[i];
      if (!n) return;
      if (n.getAttribute('data-ability') !== a.key || q(n, '.pab-name') !== a.label) bad.push((i + 1) + '番目が ' + a.label + ' でない');
      if (q(n, '[data-value]') !== String(a.value)) bad.push(a.label + ' の数値が違う');
      if (q(n, '[data-rank]') !== a.rank) bad.push(a.label + ' のランクが違う');
      if (q(n, '[data-delta]') !== R.deltaText(a.delta)) bad.push(a.label + ' の差が違う');
      if (a.delta) withDelta++;
    });
    if (ctx.params.preset === 'stopped' && withDelta === 0) bad.push('practice:stopped に前の期からの差がない');
    return bad.length ? bad.join(' / ') : { ok: true, detail: (rate || '伸び× なし') + '、差のある能力 ' + withDelta };
  }, SCREEN);

  // 「スピン」が主ボタンでいちばん下。?screen= で開いたときは自動で進まない（K3）。内部の点数を出さない（U9）
  ui.registerSelfTest('練習：「スピン」が主ボタンで、?screen= では自動で進まない', function (ctx) {
    var bad = [];
    var p = ctx.root.querySelector('[data-primary]');
    if (!p || p.getAttribute('data-action') !== 'spin') bad.push('主ボタンが「スピン」でない');
    if (!ui.game.find({ type: 'spin' })) bad.push('actions に spin がない');
    if (ctx.root.querySelector('[data-busy]') || ctx.root.querySelector('[data-auto-ms]')) bad.push('?screen= で開いたのに自動で進む印がある');
    if (ui.game.view().phase !== 'term') bad.push('局面が term でない');
    var all = text(ctx.root);
    ['試合力', '評価', 'ライン'].forEach(function (w) { if (all.indexOf(w) >= 0) bad.push('「' + w + '」が出ている'); });
    return bad.length ? bad.join(' / ') : { ok: true, detail: '自動で進まない' };
  }, SCREEN);
})();
