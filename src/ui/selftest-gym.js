// ジム選択の画面だけの自己テスト（T-207）。検査用の1枚（dist/index.test.html）にだけ入る。
// 登録口は src/ui/testapi.js、走らせる仕組みと全画面に共通の項目は src/ui/selftest.js。
// 画面の値は進行（Dopa.ui.game）の view・actions と Dopa.config から取り、数をここに書かない。
(function () {
  'use strict';
  var Dopa = (globalThis.Dopa = globalThis.Dopa || {});
  var ui = (Dopa.ui = Dopa.ui || {});
  var SCREEN = { screen: 'gym' };

  function text(node) {
    return (node.textContent || '').replace(/\s+/g, ' ').trim();
  }

  function q(root, sel) {
    var n = root.querySelector(sel);
    return n ? text(n) : null;
  }

  function cards(root) {
    return Array.prototype.slice.call(root.querySelectorAll('.gym-card[data-gym]'));
  }

  function byKey(view, key) {
    return (view.choices || []).filter(function (c) { return c.key === key; })[0] || null;
  }

  // カードが view.choices の3枚で、ジム名・種類・ひとこと・★4項目・目安（序列のあるジム）・練習の★の代わりの言葉が出ている
  ui.registerSelfTest('ジム選択：カードの中身が view.choices のとおり', function (ctx) {
    var G = ui.gymCards;
    var view = ui.game.view();
    var want = view.choices || [];
    var got = cards(ctx.root);
    var bad = [];
    if (!want.length || got.length !== want.length) bad.push('カードが ' + got.length + '枚（view は ' + want.length + '枚）');
    var max = G.starMax(Dopa.config);
    got.forEach(function (n) {
      var c = byKey(view, n.getAttribute('data-gym'));
      if (!c) { bad.push('view にないジムのカード ' + n.getAttribute('data-gym')); return; }
      if (q(n, '[data-gym-name]') !== c.name) bad.push(c.key + ' のジム名が違う');
      if (q(n, '[data-gym-kind]') !== c.label) bad.push(c.key + ' の種類が違う');
      var note = q(n, '[data-gym-note]');
      var armed = n.hasAttribute('data-armed');
      if (note !== (armed ? G.TEXT.armed : c.note)) bad.push(c.key + ' のひとことの行が違う');
      G.STAR_KEYS.forEach(function (k) {
        var cell = n.querySelector('[data-star="' + k + '"]');
        if (!cell) { bad.push(c.key + ' の★ ' + k + ' がない'); return; }
        var v = c.stars[k];
        if (typeof v === 'number') {
          var on = cell.querySelectorAll('.gym-s.on').length;
          var all = cell.querySelectorAll('.gym-s').length;
          if (on !== v || all !== max) bad.push(c.key + ' の ' + k + ' が★' + on + '/' + all + '（view は ' + v + '/' + max + '）');
        } else {
          var kind = G.trainingKind(Dopa.config, c);
          var word = q(cell, '[data-stars-word]');
          var wantWord = kind === 'recovery' ? G.TEXT.byRecovery : kind === 'lottery' ? G.TEXT.lottery : null;
          if (!wantWord || word !== wantWord) bad.push(c.key + ' の ' + k + ' の言葉が「' + word + '」');
        }
      });
      var chance = q(n, '[data-chance]');
      if (c.aceChance !== null && c.aceChance !== undefined) {
        if (chance !== G.chanceText(c)) bad.push(c.key + ' の目安が「' + chance + '」');
      } else if (chance !== null) bad.push(c.key + ' に序列がないのに目安が出ている');
      var rate = q(n, '[data-rate]');
      if (G.trainingKind(Dopa.config, c) === 'recovery') {
        if (!rate || rate.indexOf(G.TEXT.times + G.rate(c.trainingRate)) < 0) bad.push(c.key + ' に練習倍率（' + c.trainingRate + '）が出ていない');
      } else if (rate !== null) bad.push(c.key + ' に練習倍率の行が出ている');
      if (!!c.needsConfirm !== n.hasAttribute('data-confirm')) bad.push(c.key + ' の2回押しの印が needsConfirm と違う');
      if (!ui.game.find({ type: 'chooseGym', gym: c.key })) bad.push(c.key + ' が actions にない');
    });
    var detail = got.map(function (n) { return n.getAttribute('data-gym') + (n.hasAttribute('data-confirm') ? '（確認）' : ''); }).join('・');
    return bad.length ? bad.join(' / ') : { ok: true, detail: detail };
  }, SCREEN);

  // いちばん下のカードが主ボタン。町ジムに確認が要らなければ町ジム、要れば確認の要らないジム（完了条件1）
  ui.registerSelfTest('ジム選択：いちばん下が確認の要らない主ボタンのカード', function (ctx) {
    var view = ui.game.view();
    var got = cards(ctx.root);
    var last = got[got.length - 1];
    var primary = ctx.root.querySelectorAll('[data-primary]');
    if (!last) return 'カードがない';
    if (primary.length !== 1 || primary[0] !== last) return '主ボタンがいちばん下のカードでない';
    var c = byKey(view, last.getAttribute('data-gym'));
    if (!c || c.needsConfirm || last.hasAttribute('data-confirm')) return 'いちばん下が確認の要るカード';
    var town = (view.choices || []).filter(function (x) {
      var d = (Dopa.config.gyms || []).filter(function (g) { return g.key === x.key; })[0];
      return d && d.always;
    })[0];
    if (town && !town.needsConfirm && c.key !== town.key) return '町ジムに確認が要らないのに、いちばん下が ' + c.key;
    var lowest = 0;
    got.forEach(function (n) { lowest = Math.max(lowest, n.getBoundingClientRect().bottom); });
    if (last.getBoundingClientRect().bottom < lowest - 0.5) return '主ボタンのカードが見た目でいちばん下にない';
    return { ok: true, detail: 'いちばん下 ' + c.label + (town && town.needsConfirm ? '（町ジムに確認が要る）' : '') };
  }, SCREEN);

  // 確かめの見た目は進行の game.gymArmed のジムだけ（gym:confirm は金満ジム）。「戻る」がある。内部の点数を出さない
  ui.registerSelfTest('ジム選択：確かめの見た目・「戻る」・内部の点数を出さない', function (ctx) {
    var armed = cards(ctx.root).filter(function (n) { return n.hasAttribute('data-armed'); }).map(function (n) { return n.getAttribute('data-gym'); });
    var want = ui.game.gymArmed ? [ui.game.gymArmed] : [];
    var bad = [];
    if (armed.join(',') !== want.join(',')) bad.push('確かめの見た目のカードが ' + (armed.join(',') || 'なし') + '（求めるのは ' + (want.join(',') || 'なし') + '）');
    if (ctx.params.preset === 'confirm' && armed.join(',') !== 'rich') bad.push('gym:confirm で金満ジムが確かめの見た目でない');
    if (!!ctx.root.querySelector('[data-action="back"]') !== !!ui.game.find({ type: 'back' })) bad.push('「戻る」の有無が actions と違う');
    var all = text(ctx.root);
    ['試合力', '評価', 'ライン'].forEach(function (w) { if (all.indexOf(w) >= 0) bad.push('「' + w + '」が出ている'); });
    return bad.length ? bad.join(' / ') : { ok: true, detail: '確かめ ' + (armed.join(',') || 'なし') };
  }, SCREEN);
})();
