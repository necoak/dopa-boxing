// モード選択の画面だけの自己テスト（T-203）。検査用の1枚（dist/index.test.html）にだけ入る。
// 登録口は src/ui/testapi.js、走らせる仕組みと全画面に共通の項目は src/ui/selftest.js。
// 画面の値（モード名・説明・倍率）は進行（Dopa.ui.game）の view と actions から取り、数をここに書かない。
(function () {
  'use strict';
  var Dopa = (globalThis.Dopa = globalThis.Dopa || {});
  var ui = (Dopa.ui = Dopa.ui || {});
  var SCREEN = { screen: 'mode' };

  function text(node) {
    return (node.textContent || '').replace(/\s+/g, ' ').trim();
  }

  function modeButtons(root) {
    return Array.prototype.slice.call(root.querySelectorAll('button[data-mode]'));
  }

  function bottomUp(nodes) {
    return nodes
      .map(function (b) { return { b: b, r: b.getBoundingClientRect() }; })
      .sort(function (a, c) { return c.r.bottom - a.r.bottom; });
  }

  // 選べないモード（locked）の札。押せるボタンではない（T-204）
  function lockedCards(root) {
    return Array.prototype.slice.call(root.querySelectorAll('[data-mode][data-locked]'));
  }

  // ボタンは actions にある chooseMode とちょうど同じ（多くも少なくもない）。ほかの操作のボタンもない。
  // actions にないモード（view.choices の locked。T-204、D-066）は押せない札で出ていて、ボタンと札で view.choices の全部になる
  ui.registerSelfTest('モード選択：ボタンが actions の chooseMode と同じ', function (ctx) {
    var game = ui.game;
    if (!game || !game.state) return '進行が state を持っていません';
    var want = game.actions().filter(function (a) { return a.type === 'chooseMode'; }).map(function (a) { return a.mode; });
    var got = modeButtons(ctx.root).map(function (b) { return b.getAttribute('data-mode'); });
    var bad = [];
    want.forEach(function (k) { if (got.indexOf(k) < 0) bad.push(k + ' のボタンがない'); });
    got.forEach(function (k) { if (want.indexOf(k) < 0) bad.push(k + ' は actions にないのにボタンがある'); });
    if (got.length !== want.length) bad.push('ボタン ' + got.length + '個（actions は ' + want.length + '個）');
    if (want.length === 0) bad.push('actions に chooseMode がない');
    var lockedWant = (game.view().choices || []).filter(function (c) { return c.locked; }).map(function (c) { return c.key; });
    var lockedGot = lockedCards(ctx.root).map(function (b) { return b.getAttribute('data-mode'); });
    if (lockedWant.slice().sort().join(',') !== lockedGot.slice().sort().join(',')) {
      bad.push('選べない札が ' + (lockedGot.join('・') || 'なし') + '（view の locked は ' + (lockedWant.join('・') || 'なし') + '）');
    }
    var all = (game.view().choices || []).map(function (c) { return c.key; });
    all.forEach(function (k) { if (got.indexOf(k) < 0 && lockedGot.indexOf(k) < 0) bad.push(k + ' がボタンにも札にもない'); });
    // 「戻る」と mode のボタンのほかにボタンがない
    var others = Array.prototype.slice.call(ctx.root.querySelectorAll('button')).filter(function (b) {
      return !b.hasAttribute('data-mode') && b.getAttribute('data-action') !== 'back';
    });
    if (others.length) bad.push('ほかのボタンがある: ' + others.map(text).join('・'));
    return bad.length ? bad.join(' / ') : { ok: true, detail: got.join('・') + (lockedGot.length ? '（選べない札 ' + lockedGot.join('・') + '）' : '') };
  }, SCREEN);

  // モード名・1行の説明・経験値の倍率が view.choices と同じ（説明は note、倍率は growthRate）
  ui.registerSelfTest('モード選択：説明と経験値の倍率が view と同じ', function (ctx) {
    var game = ui.game;
    var T = ui.modeText;
    if (!T || typeof ui.formatRate !== 'function') return 'ui.modeText・ui.formatRate がありません';
    var choices = game.view().choices || [];
    var bad = [];
    var shown = [];
    modeButtons(ctx.root).forEach(function (b) {
      var key = b.getAttribute('data-mode');
      var c = choices.filter(function (x) { return x.key === key; })[0];
      if (!c) { bad.push(key + ' が view.choices にない'); return; }
      var label = b.querySelector('.mode-choice-label');
      var note = b.querySelector('[data-note]');
      var rate = b.querySelector('[data-rate]');
      if (!label || text(label) !== c.label) bad.push(key + ' の名前が「' + (label ? text(label) : '') + '」（view は「' + c.label + '」）');
      if (!note || text(note) !== c.note) bad.push(key + ' の説明が「' + (note ? text(note) : '') + '」（view は「' + c.note + '」）');
      var wantRate = T.rate + ui.formatRate(c.growthRate);
      if (!rate || text(rate) !== wantRate) bad.push(key + ' の倍率が「' + (rate ? text(rate) : '') + '」（求めるのは「' + wantRate + '」）');
      shown.push(c.label + ' ' + wantRate);
    });
    if (!shown.length) bad.push('モードのボタンがない');
    return bad.length ? bad.join(' / ') : { ok: true, detail: shown.join('、') };
  }, SCREEN);

  // 能力の上限は出さない（どのモードも同じ。M1.6、企画書14節・17節）
  ui.registerSelfTest('モード選択：能力の上限を出していない', function (ctx) {
    var all = text(ctx.root);
    if (all.indexOf('上限') >= 0) return '「上限」という文字が出ている';
    var caps = (ui.game.view().choices || []).map(function (c) { return c.abilityCap; }).filter(function (v) { return v !== undefined && v !== null; });
    var hit = caps.filter(function (v) { return all.indexOf(String(v)) >= 0; });
    return hit.length ? '能力の上限の値（' + hit[0] + '）が出ている' : { ok: true, detail: '上限の値 ' + caps.join('・') + ' はどれも出ていない' };
  }, SCREEN);

  // 主ボタンは actions にあるモードのうち view.choices の先頭（ふつうは「通常」。通常が locked なら引いたときのモード。T-204）で、
  // いちばん下。「戻る」は上の行（どのモードのボタンよりも上）
  ui.registerSelfTest('モード選択：主ボタンは「通常」でいちばん下、「戻る」は上の行', function (ctx) {
    var game = ui.game;
    var choices = (game.view().choices || []).filter(function (c) { return game.find({ type: 'chooseMode', mode: c.key }); });
    var first = choices[0];
    var primary = ctx.root.querySelectorAll('[data-primary]');
    if (primary.length !== 1) return '主ボタンが ' + primary.length + '個';
    if (!first || primary[0].getAttribute('data-mode') !== first.key) return '主ボタンが ' + primary[0].getAttribute('data-mode') + '（求めるのは ' + (first && first.key) + '）';
    var all = bottomUp(Array.prototype.slice.call(ctx.root.querySelectorAll('button')));
    if (all[0].b !== primary[0]) return 'いちばん下が「' + text(all[0].b) + '」';
    var back = ctx.root.querySelectorAll('[data-action="back"]');
    if (back.length !== 1) return '「戻る」が ' + back.length + '個';
    var br = back[0].getBoundingClientRect();
    var overlap = modeButtons(ctx.root).filter(function (b) { return b.getBoundingClientRect().top < br.bottom; });
    if (overlap.length) return '「戻る」がモードのボタンより上にない';
    if (!back[0].closest('.screen-top')) return '「戻る」が上の行（.screen-top）にない';
    return { ok: true, detail: '下から ' + bottomUp(modeButtons(ctx.root)).map(function (x) { return text(x.b.querySelector('.mode-choice-label')); }).join('・') };
  }, SCREEN);

  // actions にない操作は rejected になり、state も画面も変わらない。例外も console.error も出ない（T-203 の完了条件1）
  ui.registerSelfTest('モード選択：はじかれる操作では何も変わらない', function (ctx) {
    var game = ui.game;
    var beforeState = JSON.stringify(game.state);
    var beforeNode = ctx.root.firstElementChild;
    var errors = [];
    var origError = console.error;
    var onError = function (e) { errors.push(e.message || String(e)); };
    console.error = function () { errors.push('console.error: ' + Array.prototype.join.call(arguments, ' ')); };
    window.addEventListener('error', onError);
    var results = [];
    try {
      results.push(game.send({ type: 'chooseMode', mode: 'zzz' }));
      results.push(game.send({ type: 'spin' }));
      results.push(game.send({ type: 'next' }));
    } catch (e) {
      errors.push('例外: ' + (e && e.message ? e.message : String(e)));
    } finally {
      console.error = origError;
      window.removeEventListener('error', onError);
    }
    if (errors.length) return errors.join(' / ');
    var passed = results.filter(function (r) { return !r || r.ok !== false; });
    if (passed.length) return 'はじかれるはずの操作が通った';
    if (JSON.stringify(game.state) !== beforeState) return 'state が変わった';
    if (ctx.root.firstElementChild !== beforeNode) return '#app の中身が描き直された';
    if (ctx.root.getAttribute('data-screen') !== 'mode') return '画面が ' + ctx.root.getAttribute('data-screen') + ' になった';
    return { ok: true, detail: results.map(function (r) { return r.reason; }).join('・') };
  }, SCREEN);
  // locked のモードに押せるボタンがない（T-204 の完了条件10）：札は button でも role="button" でもなく、フォーカスも取らない。
  // 選べない理由の1行がある
  ui.registerSelfTest('モード選択：locked のモードに押せるボタンがない', function (ctx) {
    var game = ui.game;
    var T = ui.modeText;
    var locked = (game.view().choices || []).filter(function (c) { return c.locked; });
    var bad = [];
    locked.forEach(function (c) {
      var nodes = ctx.root.querySelectorAll('[data-mode="' + c.key + '"]');
      if (nodes.length !== 1) { bad.push(c.key + ' の要素が ' + nodes.length + '個'); return; }
      var n = nodes[0];
      if (n.tagName === 'BUTTON' || n.getAttribute('role') === 'button' || n.hasAttribute('tabindex')) bad.push(c.key + ' が押せる形');
      if (n.querySelector('button, [role="button"], a[href], input')) bad.push(c.key + ' の中に押せるものがある');
      if (n.hasAttribute('data-primary')) bad.push(c.key + ' が主ボタン');
      var why = n.querySelector('[data-mark="locked"]');
      if (!why || text(why) !== T.locked) bad.push(c.key + ' に選べない理由の1行がない');
    });
    // locked でないモードは札にしない
    lockedCards(ctx.root).forEach(function (n) {
      var key = n.getAttribute('data-mode');
      if (!locked.some(function (c) { return c.key === key; })) bad.push(key + ' は locked でないのに札');
    });
    return bad.length ? bad.join(' / ') : { ok: true, detail: locked.length ? '選べない ' + locked.map(function (c) { return c.label; }).join('・') : 'locked のモードなし' };
  }, SCREEN);

  // usesReroll のモードに印がある（T-204 の完了条件10）。印のないモードには何も足していない
  ui.registerSelfTest('モード選択：usesReroll のモードに印がある', function (ctx) {
    var game = ui.game;
    var T = ui.modeText;
    var view = game.view();
    var bad = [];
    var marked = [];
    (view.choices || []).forEach(function (c) {
      var n = ctx.root.querySelector('[data-mode="' + c.key + '"]');
      if (!n) { bad.push(c.key + ' がない'); return; }
      var mark = n.querySelector('[data-mark="usesReroll"]');
      if (c.usesReroll && !c.locked) {
        var want = T.usesReroll(view.reroll.left);
        if (!mark || text(mark) !== want) bad.push(c.key + ' の印が「' + (mark ? text(mark) : '') + '」（求めるのは「' + want + '」）');
        else marked.push(c.label);
      } else if (mark) {
        bad.push(c.key + ' は usesReroll でないのに印がある');
      }
      if (!c.locked && n.querySelector('[data-mark="locked"]')) bad.push(c.key + ' は locked でないのに選べない理由がある');
    });
    return bad.length ? bad.join(' / ') : { ok: true, detail: marked.length ? '印 ' + marked.join('・') : '印のあるモードなし' };
  }, SCREEN);

  // locked の札を押しても何も起きない。エンジンに渡してもはじかれ（modeLocked）、state も画面も変わらない（T-204 の完了条件11）
  ui.registerSelfTest('モード選択：locked の札を押しても何も起きない', function (ctx) {
    var game = ui.game;
    var cards = lockedCards(ctx.root);
    if (!cards.length) return { ok: true, detail: 'locked のモードなし' };
    var beforeState = JSON.stringify(game.state);
    var beforeNode = ctx.root.firstElementChild;
    var errors = [];
    var origError = console.error;
    var onError = function (e) { errors.push(e.message || String(e)); };
    console.error = function () { errors.push('console.error: ' + Array.prototype.join.call(arguments, ' ')); };
    window.addEventListener('error', onError);
    var reasons = [];
    try {
      cards.forEach(function (n) {
        n.click();
        var r = game.send({ type: 'chooseMode', mode: n.getAttribute('data-mode') });
        reasons.push(r && r.ok === false ? r.reason : 'とおった');
      });
    } catch (e) {
      errors.push('例外: ' + (e && e.message ? e.message : String(e)));
    } finally {
      console.error = origError;
      window.removeEventListener('error', onError);
    }
    if (errors.length) return errors.join(' / ');
    if (reasons.some(function (r) { return r !== 'modeLocked'; })) return 'はじかれ方が ' + reasons.join('・') + '（求めるのは modeLocked）';
    if (JSON.stringify(game.state) !== beforeState) return 'state が変わった';
    if (ctx.root.firstElementChild !== beforeNode) return '#app の中身が描き直された';
    return { ok: true, detail: reasons.join('・') };
  }, SCREEN);
})();
