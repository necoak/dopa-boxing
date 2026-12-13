// 選手作成（抽選の結果）の画面だけの自己テスト（T-204）。検査用の1枚（dist/index.test.html）にだけ入る。
// 登録口は src/ui/testapi.js、走らせる仕組みと全画面に共通の項目は src/ui/selftest.js。
// 画面の値は進行（Dopa.ui.game）の view・actions と Dopa.config から取り、数をここに書かない。
(function () {
  'use strict';
  var Dopa = (globalThis.Dopa = globalThis.Dopa || {});
  var ui = (Dopa.ui = Dopa.ui || {});
  var SCREEN = { screen: 'created' };

  function text(node) {
    return (node.textContent || '').replace(/\s+/g, ' ').trim();
  }

  function q(root, sel) {
    var n = root.querySelector(sel);
    return n ? text(n) : null;
  }

  function reels() {
    var v = ui.game.view();
    return v.gacha && v.gacha.reels ? v.gacha.reels : [];
  }

  // リール9本が view.gacha.reels の並びと目のとおり（体格は身長とリーチ、能力は数値とランク、素質は faces）。gold の目だけ金色
  ui.registerSelfTest('抽選の結果：リール9本が view.gacha のとおり', function (ctx) {
    var T = ui.createdText;
    var want = reels();
    var cells = Array.prototype.slice.call(ctx.root.querySelectorAll('[data-reel]'));
    var bad = [];
    if (cells.length !== want.length || !want.length) bad.push('リールが ' + cells.length + '本（view は ' + want.length + '本）');
    want.forEach(function (r, i) {
      var c = cells[i];
      if (!c) return;
      if (c.getAttribute('data-reel') !== r.key) { bad.push((i + 1) + '本目が ' + c.getAttribute('data-reel') + '（view は ' + r.key + '）'); return; }
      if (r.kind === 'physique') {
        if (q(c, '[data-height]') !== String(r.height)) bad.push('身長が違う');
        if (q(c, '[data-reach]') !== T.reach + ' ' + r.reach + T.cm) bad.push('リーチが違う');
      } else if (r.kind === 'ability') {
        if (q(c, '.reel-label') !== r.label) bad.push(r.key + ' の名前が違う');
        if (q(c, '[data-value]') !== String(r.value)) bad.push(r.key + ' の数値が ' + q(c, '[data-value]') + '（view は ' + r.value + '）');
        if (q(c, '[data-rank]') !== r.rank) bad.push(r.key + ' のランクが違う');
      } else if (r.kind === 'talent') {
        var faces = Array.prototype.slice.call(c.querySelectorAll('[data-face]')).map(function (n) { return n.getAttribute('data-face') + '=' + text(n); });
        var wantFaces = r.faces.map(function (f) { return f + '=' + T.faces[f]; });
        if (faces.join(',') !== wantFaces.join(',')) bad.push('素質の目が ' + faces.join('・') + '（求めるのは ' + wantFaces.join('・') + '）');
      }
      if (!!r.gold !== c.hasAttribute('data-gold')) bad.push(r.key + ' の金色が ' + c.hasAttribute('data-gold') + '（view は ' + !!r.gold + '）');
    });
    return bad.length ? bad.join(' / ') : { ok: true, detail: cells.length + '本、素質 ' + want[want.length - 1].faces.join('・') };
  }, SCREEN);

  // 名前・スタイル・適性階級（階級名）が view のとおり。成長型は出していない（プロテストまで伏せる）
  ui.registerSelfTest('抽選の結果：名前・スタイル・適性階級が出ていて、成長型は出ていない', function (ctx) {
    var view = ui.game.view();
    var bad = [];
    if (q(ctx.root, '[data-name]') !== view.boxer.name) bad.push('名前が違う');
    if (q(ctx.root, '[data-style]') !== view.boxer.styleLabel) bad.push('スタイルが違う');
    var fit = (view.boxer.fitClasses || []).map(function (k) {
      var c = (Dopa.config.weightClasses || []).filter(function (x) { return x.key === k; })[0];
      return c ? c.label : '?';
    }).join('・');
    if (q(ctx.root, '[data-fit]') !== fit) bad.push('適性階級が「' + q(ctx.root, '[data-fit]') + '」（求めるのは「' + fit + '」）');
    if (view.boxer.growthType !== null) bad.push('view.boxer.growthType が null でない');
    var all = text(ctx.root);
    (Dopa.config.growthTypes || []).forEach(function (g) { if (g.label && all.indexOf(g.label) >= 0) bad.push('成長型「' + g.label + '」が出ている'); });
    if (all.indexOf('成長型') >= 0) bad.push('「成長型」という文字が出ている');
    return bad.length ? bad.join(' / ') : { ok: true, detail: view.boxer.name + '、' + fit };
  }, SCREEN);

  // 特殊能力：素質の目の perks の名前と説明が出ている。種類（レア・特殊能力・マイナス）で見分けがつく
  ui.registerSelfTest('抽選の結果：特殊能力の名前と説明が出ている', function (ctx) {
    var t = reels().filter(function (r) { return r.kind === 'talent'; })[0];
    var perks = t ? t.perks : [];
    var rows = Array.prototype.slice.call(ctx.root.querySelectorAll('[data-perk]'));
    var bad = [];
    if (rows.length !== perks.length) bad.push('特殊能力が ' + rows.length + '個（view は ' + perks.length + '個）');
    perks.forEach(function (p, i) {
      var r = rows[i];
      if (!r) return;
      if (r.getAttribute('data-perk') !== p.key) bad.push((i + 1) + '個目が違う');
      if (q(r, '.created-perk-name') !== p.label) bad.push(p.key + ' の名前が違う');
      if ((q(r, '.created-perk-note') || '') !== (p.note || '')) bad.push(p.key + ' の説明が違う');
      if (!r.classList.contains('kind-' + p.kind)) bad.push(p.key + ' の種類の見た目がない');
    });
    // マイナス能力は、ほかの種類と色で見分けがつく
    var minus = rows.filter(function (r) { return r.classList.contains('kind-minus'); })[0];
    var other = rows.filter(function (r) { return !r.classList.contains('kind-minus'); })[0];
    if (minus && other && getComputedStyle(minus).borderLeftColor === getComputedStyle(other).borderLeftColor) bad.push('マイナス能力の色がほかと同じ');
    return bad.length ? bad.join(' / ') : { ok: true, detail: perks.length ? perks.map(function (p) { return p.label; }).join('・') : '特殊能力なし' };
  }, SCREEN);

  // 「引き直す」：actions に reroll があるときだけ出て、残りは view.reroll.left。2回押しで、いちばん下の行にない。
  // ないときは使い切ったことの1行。主ボタン「次へ」がいちばん下
  ui.registerSelfTest('抽選の結果：「引き直す」と残りの回数、「次へ」がいちばん下', function (ctx) {
    var game = ui.game;
    var T = ui.createdText;
    var view = game.view();
    var can = !!game.find({ type: 'reroll' });
    var btn = ctx.root.querySelector('[data-action="reroll"]');
    var bad = [];
    if (can && !btn) bad.push('actions に reroll があるのに「引き直す」がない');
    if (!can && btn) bad.push('actions に reroll がないのに「引き直す」がある');
    if (btn) {
      if (text(btn) !== T.reroll(view.reroll.left)) bad.push('「' + text(btn) + '」（求めるのは「' + T.reroll(view.reroll.left) + '」）');
      if (!btn.hasAttribute('data-confirm')) bad.push('2回押しでない');
    }
    if (!can && !ctx.root.querySelector('[data-reroll-done]')) bad.push('使い切ったことの1行がない');
    var primary = ctx.root.querySelectorAll('[data-primary]');
    if (primary.length !== 1 || text(primary[0]) !== T.next) bad.push('主ボタンが「次へ」でない');
    var buttons = Array.prototype.slice.call(ctx.root.querySelectorAll('button'));
    var low = buttons.slice().sort(function (a, b) { return b.getBoundingClientRect().bottom - a.getBoundingClientRect().bottom; })[0];
    if (primary[0] && low !== primary[0]) bad.push('いちばん下が「' + text(low) + '」');
    if (btn && primary[0] && btn.getBoundingClientRect().bottom > primary[0].getBoundingClientRect().top + 1) bad.push('「引き直す」が「次へ」より上にない');
    return bad.length ? bad.join(' / ') : { ok: true, detail: btn ? text(btn) : T.rerollDone };
  }, SCREEN);

  // 2回押し：1回押しただけでは引き直さない（state が変わらず、確かめの文字になる）。確かめたあと元の見た目に戻す
  ui.registerSelfTest('抽選の結果：「引き直す」は1回押しただけでは引き直さない', function (ctx) {
    var game = ui.game;
    var btn = ctx.root.querySelector('[data-action="reroll"]');
    if (!btn) return { ok: true, detail: '「引き直す」なし（使い切った）' };
    var before = JSON.stringify(game.state);
    var label = btn.textContent;
    var armedText = '';
    var armed = false;
    try {
      btn.click();
      armed = btn.hasAttribute('data-armed');
      armedText = text(btn);
    } finally {
      btn.removeAttribute('data-armed');
      btn.textContent = label;
    }
    if (JSON.stringify(game.state) !== before) return '1回で state が変わった';
    if (!armed || armedText !== ui.createdText.rerollArmed) return '1回目で確かめの見た目にならない（「' + armedText + '」）';
    return { ok: true, detail: '1回目「' + armedText + '」' };
  }, SCREEN);
})();
