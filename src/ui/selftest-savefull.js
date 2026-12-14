// 保存がいっぱいの画面だけの自己テスト（T-220）。検査用の1枚（dist/index.test.html）にだけ入る。
// 登録口は src/ui/testapi.js、走らせる仕組みと全画面に共通の項目は src/ui/selftest.js。
// 画面の値は進行の game.saved（名鑑の中身）・game.savefull（新しい選手と画面の状態）と Dopa.save・Dopa.config から取り、数をここに書かない
// （500ms は docs/backlog.md T-220 の完了条件8 の線）。
// 押す・並べ替える・決める項目は、試したあと必ず元の見た目に戻す（スクリーンショットは自己テストのあとに撮る）。
// 決める（2回目）・終える（2回目）を試すときは、進行の game.toTitle を一時だけ差し替えて、title へ移らずに呼ばれたことだけを見る。
(function () {
  'use strict';
  var Dopa = (globalThis.Dopa = globalThis.Dopa || {});
  var ui = (Dopa.ui = Dopa.ui || {});
  var SCREEN = { screen: 'savefull' };
  var LIMIT_MS = 500;

  function text(node) {
    return (node && node.textContent ? node.textContent : '').replace(/\s+/g, ' ').trim();
  }

  function q(root, sel) {
    var n = root.querySelector(sel);
    return n ? text(n) : null;
  }

  function records() {
    return (ui.game && ui.game.saved) || [];
  }

  function sf() {
    return (ui.game && ui.game.savefull) || {};
  }

  function isList() {
    return sf().view === 'list';
  }

  function cards(root) {
    return Array.prototype.slice.call(root.querySelectorAll('[data-savefull-list] [data-boxer]'));
  }

  function ids(nodes) {
    return nodes.map(function (n) { return n.getAttribute('data-boxer'); });
  }

  function keyDef(key) {
    return ui.sortBar.boxerKeys(Dopa.config, function (r) { return r; }).filter(function (k) { return k.key === key; })[0];
  }

  function orderOf(list, key, desc) {
    return ui.sortBar.order(list, keyDef(key), desc).map(function (r) { return r.id; }).join(',');
  }

  // Dopa.save.replace を呼んだ回数と、game.toTitle が呼ばれた回数を数えながら fn を走らせる（title へは移らない）
  function counting(fn) {
    var S = Dopa.save;
    var replace = S.replace;
    var game = ui.game;
    var toTitle = game.toTitle;
    var n = { replace: 0, toTitle: 0 };
    S.replace = function () { n.replace += 1; return replace.apply(S, arguments); };
    game.toTitle = function () { n.toTitle += 1; };
    try {
      fn();
    } finally {
      S.replace = replace;
      game.toTitle = toTitle;
    }
    return n;
  }

  // 元の状態（game.savefull）で描き直す
  // （初めて描く時間は、描き直す前とあとの長いほうを残す）
  function restore(before) {
    var first = ui.savefullStats ? ui.savefullStats.firstMs : null;
    ui.game.savefull = before;
    ui.savefullCtl.redraw();
    if (typeof first === 'number') ui.savefullStats.firstMs = Math.max(ui.savefullStats.firstMs, first);
  }

  function copy(o) {
    return Object.assign({}, o);
  }

  function find(list, key) {
    return (list || []).filter(function (x) { return x.key === key; })[0] || null;
  }

  // カード1枚の中身（名前、評価ランク、最高位、戦績、終わり方、作成日、王座経験者の印）が記録のとおりか。違うところの一覧
  function cardProblems(n, r) {
    var C = ui.boxerCard;
    var bad = [];
    var titles = Dopa.config.career.titles;
    var t = find(titles, r.bestTitle);
    var best = t ? t.label : Dopa.config.career.bestTitleLabels[r.bestTitle === 'ranked' ? 'ranked' : 'none'];
    var end = find(Dopa.config.career.endings, r.ending);
    if (q(n, '[data-name]') !== r.name) bad.push(r.id + ' の名前が違う');
    if (q(n, '[data-rank]') !== r.rank) bad.push(r.id + ' の評価ランクが違う');
    if (q(n, '[data-best]') !== best) bad.push(r.id + ' の最高位が「' + q(n, '[data-best]') + '」');
    if (q(n, '[data-record]') !== ui.honorText.recordText(r.record)) bad.push(r.id + ' の戦績が違う');
    if (!end || q(n, '[data-ending]') !== end.label) bad.push(r.id + ' の終わり方が違う');
    if (C.dateText(r) && q(n, '[data-created]') !== C.TEXT.created + ' ' + C.dateText(r)) bad.push(r.id + ' の作成日が違う');
    if (!!t !== !!n.querySelector('[data-champ]')) bad.push(r.id + ' の王座経験者の印が' + (t ? 'ない' : 'ある'));
    return bad;
  }

  // 入口（完了条件2）：見出し、上限の人数（config）、新しい選手の要点、「保存しないで終える」は2回押しで上の段、主ボタン「消す選手を選ぶ」
  ui.registerSelfTest('保存がいっぱい：入口に上限と新しい選手の要点', function (ctx) {
    if (isList()) return { ok: true, detail: '一覧（入口の項目は見ない）' };
    var T = ui.savefullText;
    var bad = [];
    if (q(ctx.root, '.screen-head') !== T.head) bad.push('見出しが「' + q(ctx.root, '.screen-head') + '」');
    var full = ctx.root.querySelector('[data-full]');
    if (!full || text(full).indexOf(String(Dopa.config.storage.maxBoxers)) < 0) bad.push('上限の人数（' + Dopa.config.storage.maxBoxers + '）が出ていない');
    var rec = sf().record;
    var card = ctx.root.querySelector('[data-fresh] [data-boxer]');
    if (!rec || !card) bad.push('新しい選手のカードがない');
    else bad = bad.concat(cardProblems(card, rec));
    var skip = ctx.root.querySelector('[data-action="skip"]');
    var go = ctx.root.querySelector('[data-primary]');
    if (!skip || !skip.hasAttribute('data-confirm')) bad.push('「保存しないで終える」が2回押しでない');
    if (!go || text(go) !== T.pick) bad.push('主ボタンが「' + T.pick + '」でない');
    if (skip && go && skip.getBoundingClientRect().bottom > go.getBoundingClientRect().top + 1) bad.push('「保存しないで終える」が主ボタンより下');
    if (bad.length) return bad.join(' / ');
    return { ok: true, detail: '新しい選手 ' + rec.name + '（' + q(card, '[data-best]') + '）' };
  }, SCREEN);

  // 「保存しないで終える」（完了条件5）：1回目は確かめの見た目（新しい選手が残らないことの1行）だけで何も変わらない。2回目で title へ
  ui.registerSelfTest('保存がいっぱい：「保存しないで終える」は2回押しで title へ', function (ctx) {
    if (isList()) return { ok: true, detail: '一覧' };
    var T = ui.savefullText;
    var before = copy(sf());
    var savedLen = records().length;
    var bad = [];
    try {
      var skip = ctx.root.querySelector('[data-action="skip"]');
      var note = ctx.root.querySelector('[data-skip-note]');
      if (before.skip) {
        // 見本 savefull:skip：もう確かめの見た目
        if (!skip.hasAttribute('data-armed')) bad.push('game.savefull.skip なのに確かめの見た目でない');
        if (!note || note.hidden || text(note) !== T.skipNote) bad.push('新しい選手が残らないことの1行が見えない');
      } else {
        if (skip.hasAttribute('data-armed') || (note && !note.hidden)) bad.push('押す前から確かめの見た目');
        var n1 = counting(function () { skip.click(); });
        if (n1.toTitle || n1.replace) bad.push('1回目で title へ進んだか replace を呼んだ');
        if (!skip.hasAttribute('data-armed') || !sf().skip) bad.push('1回目で確かめの見た目にならない');
        if (!note || note.hidden) bad.push('1回目で新しい選手が残らないことの1行が出ない');
      }
      var n2 = counting(function () { skip.click(); });
      if (n2.toTitle !== 1) bad.push('2回目で title へ進まない');
      if (n2.replace) bad.push('「保存しないで終える」で replace を呼んだ');
      if (records().length !== savedLen) bad.push('game.saved が変わった');
    } finally {
      restore(before);
    }
    if (bad.length) return bad.join(' / ');
    return { ok: true, detail: before.skip ? '確かめの見た目から2回目で title' : '1回目は確かめだけ、2回目で title' };
  }, SCREEN);

  // 行き先（T-306）：結果カードの「もう一度遊ぶ」から来たとき（game.savefull.dest が 'mode'）は、「保存しないで終える」の2回目で
  // title ではなく新しいゲーム（game.start）へ進む。見本は dest を持たない（title とみる。上の項目）。書かない（見本は読み書きしない起動）
  ui.registerSelfTest('保存がいっぱい：行き先が mode なら新しいゲームへ', function (ctx) {
    if (isList()) return { ok: true, detail: '一覧' };
    var before = copy(sf());
    var savedLen = records().length;
    var game = ui.game;
    var start = game.start;
    var starts = 0;
    var bad = [];
    try {
      game.savefull = Object.assign({}, before, { dest: 'mode', skip: true });
      ui.savefullCtl.redraw();
      var skip = document.getElementById('app').querySelector('[data-action="skip"]');
      game.start = function () { starts += 1; };
      var n = counting(function () { skip.click(); });
      if (starts !== 1) bad.push('2回目で game.start を ' + starts + '回');
      if (n.toTitle) bad.push('行き先が mode なのに title へ進んだ');
      if (n.replace) bad.push('replace を呼んだ');
      if (records().length !== savedLen) bad.push('game.saved が変わった');
    } finally {
      game.start = start;
      restore(before);
    }
    if (bad.length) return bad.join(' / ');
    return { ok: true, detail: '2回目で game.start 1回' };
  }, SCREEN);

  // 入口 → 一覧 → 入口（完了条件4・5）
  ui.registerSelfTest('保存がいっぱい：入口と一覧を行き来できる', function (ctx) {
    var before = copy(sf());
    var bad = [];
    try {
      if (!isList()) {
        ctx.root.querySelector('[data-primary]').click();
        if (!isList() || !ctx.root.querySelector('[data-savefull-list]')) bad.push('「消す選手を選ぶ」で一覧が開かない');
      }
      var back = ctx.root.querySelector('[data-primary]');
      if (!back || text(back) !== ui.savefullText.back) bad.push('一覧の主ボタンが「' + ui.savefullText.back + '」でない');
      else {
        back.click();
        if (isList() || !ctx.root.querySelector('[data-fresh]')) bad.push('一覧から入口へ戻れない');
      }
    } finally {
      restore(before);
    }
    if (bad.length) return bad.join(' / ');
    return { ok: true, detail: '入口 ⇄ 一覧' };
  }, SCREEN);

  // 一覧の人数とカード（完了条件3・6）
  ui.registerSelfTest('保存がいっぱい：一覧の人数が上限で、カードの中身が記録のとおり', function (ctx) {
    if (!isList()) return { ok: true, detail: '入口（一覧の項目は見ない）' };
    var list = records();
    var got = cards(ctx.root);
    var max = Dopa.config.storage.maxBoxers;
    var bad = [];
    if (list.length !== max) bad.push('名鑑が ' + list.length + '人（上限は ' + max + '人）');
    if (got.length !== max) bad.push('カードが ' + got.length + '枚（上限は ' + max + '人）');
    var byId = {};
    got.forEach(function (n) { byId[n.getAttribute('data-boxer')] = n; });
    var champs = 0;
    list.forEach(function (r) {
      var n = byId[r.id];
      if (!n) { bad.push(r.id + ' のカードがない'); return; }
      bad = bad.concat(cardProblems(n, r));
      if (n.querySelector('[data-champ]')) champs += 1;
      if (n.tagName !== 'BUTTON' || !n.hasAttribute('data-confirm')) bad.push(r.id + ' のカードが2回押しのボタンでない');
    });
    var all = text(ctx.root);
    ['試合力', 'ライン'].forEach(function (w) { if (all.indexOf(w) >= 0) bad.push('「' + w + '」が出ている'); });
    if (bad.length) return bad.slice(0, 5).join(' / ') + (bad.length > 5 ? ' ほか' + (bad.length - 5) + '件' : '');
    return { ok: true, detail: got.length + '枚（王座経験者 ' + champs + '人）' };
  }, SCREEN);

  // 並べ替え（完了条件3・8）：4つ、最初は作成日の新しい順、押すと高い順、押し直すと逆。描き直しは1度、replace を呼ばない、500ms以内
  ui.registerSelfTest('保存がいっぱい：並べ替え（最初は作成日の新しい順、押し直すと逆、軽い）', function (ctx) {
    if (!isList()) return { ok: true, detail: '入口' };
    var stats = ui.savefullStats;
    var list = records();
    var buttons = {};
    var keys = [];
    Array.prototype.slice.call(ctx.root.querySelectorAll('[data-sort-bar] [data-sort]')).forEach(function (b) {
      buttons[b.getAttribute('data-sort')] = b;
      keys.push(b.getAttribute('data-sort'));
    });
    if (keys.join(',') !== 'rank,best,defenses,created') return '並べ替えのボタンが ' + keys.join(',');
    if (buttons.created.getAttribute('aria-pressed') !== 'true' || buttons.created.getAttribute('data-dir') !== 'desc') return '最初の並べ替えが作成日の新しい順でない';
    if (ids(cards(ctx.root)).join(',') !== orderOf(list, 'created', true)) return 'カードの最初の並びが作成日の新しい順でない';
    var armedBefore = sf().armed;
    var bad = [];
    var times = [];
    function press(key) {
      var renders = stats.listRenders;
      var n = counting(function () { buttons[key].click(); });
      if (n.replace || n.toTitle) bad.push(key + ' の並べ替えで replace か title');
      if (stats.listRenders !== renders + 1) bad.push(key + ' で一覧を ' + (stats.listRenders - renders) + '回描き直した');
      if (cards(ctx.root).length !== list.length) bad.push(key + ' で人数が変わった');
      times.push(Math.round(stats.lastMs * 10) / 10);
      if (stats.lastMs > LIMIT_MS) bad.push(key + ' の描き直しに ' + Math.round(stats.lastMs) + 'ms');
    }
    ['rank', 'best', 'defenses', 'created'].forEach(function (key) {
      press(key);
      var desc = ids(cards(ctx.root));
      if (desc.join(',') !== orderOf(list, key, true)) bad.push(key + ' を押しても高い順にならない');
      press(key);
      if (ids(cards(ctx.root)).join(',') !== desc.slice().reverse().join(',')) bad.push(key + ' を押し直しても逆の順にならない');
    });
    press('created');
    if (ids(cards(ctx.root)).join(',') !== orderOf(list, 'created', true)) bad.push('作成日の新しい順に戻らない');
    if (sf().armed !== armedBefore) bad.push('並べ替えで確かめの見た目が変わった');
    if (bad.length) return bad.slice(0, 5).join(' / ');
    return { ok: true, detail: times.length + '回、いちばん長い描き直し ' + Math.max.apply(null, times) + 'ms' };
  }, SCREEN);

  // 一覧だけが縦に動く（完了条件7）：一番下まで動かすと最後のカードが枠の中に見え、真ん中を押すとそのカードに当たる。
  // 知らせ（消す選手の名前）・並べ替え・主ボタンは動かない。試したあと一番上に戻す
  ui.registerSelfTest('保存がいっぱい：一覧だけが縦に動き、一番下のカードまで届く', function (ctx) {
    if (!isList()) return { ok: true, detail: '入口' };
    var bad = [];
    var fixed = [ctx.root.querySelector('.screen-top'), ctx.root.querySelector('[data-pick-info]'), ctx.root.querySelector('[data-sort-bar]'), ctx.root.querySelector('[data-primary]')];
    function check(when) {
      fixed.forEach(function (n) {
        if (!n) { bad.push('動かないはずの部品がない'); return; }
        var r = n.getBoundingClientRect();
        if (r.top < -1 || r.bottom > window.innerHeight + 1) bad.push(when + text(n).slice(0, 10) + ' が表示領域の外');
      });
    }
    check('');
    var box = ctx.root.querySelector('[data-savefull-list]');
    if (!box.classList.contains('scroll')) bad.push('一覧に .scroll がない');
    var oy = getComputedStyle(box).overflowY;
    if (oy !== 'auto' && oy !== 'scroll') bad.push('一覧の overflow-y が ' + oy);
    var all = cards(ctx.root);
    var last = all[all.length - 1];
    var before = box.scrollTop;
    box.scrollTop = box.scrollHeight;
    var lr = last.getBoundingClientRect();
    var br = box.getBoundingClientRect();
    if (lr.top < br.top - 1 || lr.bottom > br.bottom + 1) bad.push('一番下まで動かしても最後のカードが枠の外');
    var hit = document.elementFromPoint((lr.left + lr.right) / 2, (lr.top + lr.bottom) / 2);
    if (!hit || hit.closest('[data-boxer]') !== last) bad.push('最後のカードの真ん中を押しても、そのカードに当たらない');
    check('一覧を動かすと ');
    var armed = sf().armed;
    if (armed && text(ctx.root.querySelector('[data-remove-name]')).indexOf(q(ctx.root, '[data-boxer="' + armed + '"] [data-name]')) < 0) bad.push('一覧を動かすと消す選手の名前が見えない');
    box.scrollTop = before;
    if (bad.length) return bad.join(' / ');
    return { ok: true, detail: all.length + '枚（枠の高さ ' + box.clientHeight + ' / 中身 ' + box.scrollHeight + '）' };
  }, SCREEN);

  // カードの2回押し（完了条件4・6・8）：1回目で確かめの見た目と消す選手の名前（一覧は描き直さない、replace を呼ばない、500ms以内）、
  // ほかを押すと確かめが移る、2回目で Dopa.save.replace を1回だけ呼び、title へ。replace の結果は上限の人数のまま、消した選手がいなくて
  // 新しい選手が入っている。game.saved は書き換えない（M2 は保存しない）。試したあと元の状態で描き直す
  ui.registerSelfTest('保存がいっぱい：カードは2回押しで、決まると Dopa.save.replace を1回', function (ctx) {
    if (!isList()) return { ok: true, detail: '入口' };
    var T = ui.savefullText;
    var stats = ui.savefullStats;
    var before = copy(sf());
    var list = records();
    var savedBefore = list.slice();
    var firstMs = stats.firstMs;
    var bad = [];
    var detail = '';
    try {
      var free = cards(ctx.root).filter(function (n) { return n.getAttribute('data-boxer') !== before.armed; });
      var a = free[0];
      var b = free[1];
      var renders = stats.listRenders;
      var n1 = counting(function () { a.click(); });
      if (n1.replace || n1.toTitle) bad.push('1回目で replace か title');
      if (stats.listRenders !== renders) bad.push('1回目で一覧を描き直した');
      if (!a.hasAttribute('data-armed') || !a.classList.contains('is-armed')) bad.push('1回押しても確かめの見た目にならない');
      if (ctx.root.querySelectorAll('[data-boxer][data-armed]').length !== 1) bad.push('確かめの見た目が ' + ctx.root.querySelectorAll('[data-boxer][data-armed]').length + '枚');
      if (q(ctx.root, '[data-remove-name]') !== q(a, '[data-name]')) bad.push('消す選手の名前が「' + q(ctx.root, '[data-remove-name]') + '」');
      if (stats.lastOp !== 'arm' || stats.lastMs > LIMIT_MS) bad.push('確かめの描き直しに ' + Math.round(stats.lastMs) + 'ms');
      var armMs = stats.lastMs;
      b.click();
      if (a.hasAttribute('data-armed')) bad.push('ほかのカードを押しても前の確かめが外れない');
      if (q(ctx.root, '[data-remove-name]') !== q(b, '[data-name]')) bad.push('確かめが移っても消す選手の名前が変わらない');
      var id = b.getAttribute('data-boxer');
      var want = Dopa.save.replace(list, before.record, id);
      var n2 = counting(function () { b.click(); });
      if (n2.replace !== 1) bad.push('2回目で replace を ' + n2.replace + '回');
      if (n2.toTitle !== 1) bad.push('2回目で title へ進まない');
      var res = stats.result || {};
      if (!res.ok || res.count !== want.records.length || res.removedId !== id || res.addedId !== before.record.id) bad.push('replace の結果が違う: ' + JSON.stringify(res));
      if (want.records.length !== Dopa.config.storage.maxBoxers) bad.push('入れ替えたあとの人数が ' + want.records.length);
      if (records().length !== savedBefore.length || records().some(function (r, i) { return r !== savedBefore[i]; })) bad.push('game.saved を書き換えた（M2 は保存しない）');
      detail = '確かめ ' + Math.round(armMs * 10) / 10 + 'ms、決まると replace 1回で ' + res.count + '人（' + T.del + '：' + q(b, '[data-name]') + '）';
    } finally {
      ui.game.saved = savedBefore;
      restore(before);
      if (typeof firstMs === 'number') ui.savefullStats.firstMs = Math.max(ui.savefullStats.firstMs, firstMs);
    }
    if (bad.length) return bad.slice(0, 5).join(' / ');
    return { ok: true, detail: detail };
  }, SCREEN);

  // 見本 savefull:confirm：確かめの見た目のカードが game.savefull.armed と同じで、消す選手と新しい選手の名前が知らせに出ている
  ui.registerSelfTest('保存がいっぱい：確かめの見た目と消す選手の名前', function (ctx) {
    if (!isList()) return { ok: true, detail: '入口' };
    var armed = sf().armed;
    var shown = ids(cards(ctx.root).filter(function (n) { return n.hasAttribute('data-armed'); }));
    var info = ctx.root.querySelector('[data-pick-info]');
    if (!armed) {
      if (shown.length) return '確かめの見た目のカードがある（game.savefull.armed は空）';
      return { ok: true, detail: '確かめなし「' + text(info).slice(0, 14) + '…」' };
    }
    var name = q(ctx.root, '[data-boxer="' + armed + '"] [data-name]');
    var bad = [];
    if (shown.join(',') !== armed) bad.push('確かめの見た目が ' + shown.join(','));
    if (q(ctx.root, '[data-remove-name]') !== name) bad.push('消す選手の名前が「' + q(ctx.root, '[data-remove-name]') + '」');
    if (text(info).indexOf(sf().record.name) < 0) bad.push('新しい選手の名前が知らせにない');
    if (bad.length) return bad.join(' / ');
    return { ok: true, detail: '消す ' + name + ' → 入る ' + sf().record.name };
  }, SCREEN);

  // 初めて描く時間（完了条件8）
  ui.registerSelfTest('保存がいっぱい：初めて描く時間が500ms以内', function () {
    var stats = ui.savefullStats;
    if (!stats || typeof stats.firstMs !== 'number') return 'ui.savefullStats.firstMs がない';
    var load = ui.presets && typeof ui.presets.lastLoadMs === 'number' ? Math.round(ui.presets.lastLoadMs) + 'ms' : 'なし';
    return { ok: stats.firstMs <= LIMIT_MS, detail: (stats.view === 'list' ? stats.cards + '枚' : '入口') + 'を ' + Math.round(stats.firstMs) + 'ms で描いた（見本を作る ' + load + '）' };
  }, SCREEN);
})();
