// 選手名鑑の画面だけの自己テスト（T-216）。検査用の1枚（dist/index.test.html）にだけ入る。
// 登録口は src/ui/testapi.js、走らせる仕組みと全画面に共通の項目は src/ui/selftest.js。
// 画面の値は進行の game.saved（名鑑の中身）と Dopa.save・Dopa.config から取り、数をここに書かない
// （500ms は docs/backlog.md T-216 の完了条件7 の線）。
// 押す・並べ替える・消す項目は、試したあと必ず元の見た目（並び、一覧の位置、確かめの見た目）に戻す（スクリーンショットは自己テストのあとに撮る）。
(function () {
  'use strict';
  var Dopa = (globalThis.Dopa = globalThis.Dopa || {});
  var ui = (Dopa.ui = Dopa.ui || {});
  var SCREEN = { screen: 'book' };
  // 完了条件7：初めて描くのと、1回の操作の描き直しが、それぞれこの時間（ms）以内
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

  function cards(root) {
    return Array.prototype.slice.call(root.querySelectorAll('[data-book-list] [data-boxer]'));
  }

  function ids(nodes) {
    return nodes.map(function (n) { return n.getAttribute('data-boxer'); });
  }

  // 記録の配列の id
  function rids(list) {
    return (list || []).map(function (r) { return r.id; });
  }

  function keyDef(key) {
    return ui.sortBar.boxerKeys(Dopa.config, function (r) { return r; }).filter(function (k) { return k.key === key; })[0];
  }

  function orderOf(list, key, desc) {
    return ui.sortBar.order(list, keyDef(key), desc).map(function (r) { return r.id; }).join(',');
  }

  // Dopa.save.summary・remove を呼んだ回数を数えながら fn を走らせる
  function counting(fn) {
    var S = Dopa.save;
    var summary = S.summary;
    var remove = S.remove;
    var n = { summary: 0, remove: 0 };
    S.summary = function () { n.summary += 1; return summary.apply(S, arguments); };
    S.remove = function () { n.remove += 1; return remove.apply(S, arguments); };
    try {
      fn();
    } finally {
      S.summary = summary;
      S.remove = remove;
    }
    return n;
  }

  function some(root) {
    return records().length > 0;
  }

  // 通算の記録（完了条件1）：Dopa.save.summary の値をそのまま。0人のときは出さず、「まだ選手がいません」の1行
  ui.registerSelfTest('選手名鑑：通算の記録が Dopa.save.summary のとおり', function (ctx) {
    var C = ui.boxerCard;
    var T = ui.bookText;
    var list = records();
    var s = Dopa.save.summary(list);
    var bad = [];
    if (q(ctx.root, '[data-count]') !== T.count(s.count)) bad.push('人数が「' + q(ctx.root, '[data-count]') + '」');
    var empty = ctx.root.querySelector('[data-empty]');
    if (!list.length) {
      if (!empty || empty.hidden || text(empty).indexOf(T.empty) < 0) bad.push('選手がいないことの1行がない');
      if (ctx.root.querySelector('[data-sort-bar]:not([hidden])')) bad.push('選手がいないのに並べ替えが見える');
      if (cards(ctx.root).length) bad.push('選手がいないのにカードがある');
      return bad.length ? bad.join(' / ') : { ok: true, detail: '0人「' + T.empty + '」' };
    }
    if (empty && !empty.hidden) bad.push('選手がいるのに「いない」の1行が見える');
    var want = {
      titleWins: String(s.titleWins),
      bestTitle: C.bestLabel(Dopa.config, { bestTitle: s.bestTitle }),
      defenses: T.times(s.defenses),
      record: ui.honorText.recordText(s.record),
      bestTotal: String(s.bestTotal),
      bestStreak: T.streak(s.bestStreak),
      honorable: T.people(s.honorable),
    };
    Object.keys(want).forEach(function (k) {
      var got = q(ctx.root, '[data-sum="' + k + '"]');
      if (got !== want[k]) bad.push(k + ' が「' + got + '」（summary は「' + want[k] + '」）');
    });
    if (bad.length) return bad.join(' / ');
    return { ok: true, detail: s.count + '人、王座獲得 ' + s.titleWins + '、' + want.record };
  }, SCREEN);

  // カードの中身（見本の表）：名前、評価ランク、最高位、戦績、終わり方、王座経験者の印、「削除」（2回押し）
  ui.registerSelfTest('選手名鑑：カードの中身が保存の記録のとおり', function (ctx) {
    var C = ui.boxerCard;
    var list = records();
    var got = cards(ctx.root);
    var bad = [];
    if (got.length !== list.length) bad.push('カードが ' + got.length + '枚（名鑑は ' + list.length + '人）');
    var byId = {};
    got.forEach(function (n) { byId[n.getAttribute('data-boxer')] = n; });
    var titles = Dopa.config.career.titles.map(function (t) { return t.key; });
    var champs = 0;
    list.forEach(function (r) {
      var n = byId[r.id];
      if (!n) { bad.push(r.id + ' のカードがない'); return; }
      if (q(n, '[data-name]') !== r.name) bad.push(r.id + ' の名前が違う');
      if (q(n, '[data-rank]') !== r.rank) bad.push(r.id + ' の評価ランクが違う');
      var best = titles.indexOf(r.bestTitle) >= 0
        ? Dopa.config.career.titles.filter(function (t) { return t.key === r.bestTitle; })[0].label
        : Dopa.config.career.bestTitleLabels[r.bestTitle === 'ranked' ? 'ranked' : 'none'];
      if (q(n, '[data-best]') !== best) bad.push(r.id + ' の最高位が「' + q(n, '[data-best]') + '」');
      if (q(n, '[data-record]') !== ui.honorText.recordText(r.record)) bad.push(r.id + ' の戦績が「' + q(n, '[data-record]') + '」');
      var end = Dopa.config.career.endings.filter(function (e) { return e.key === r.ending; })[0];
      if (!end || q(n, '[data-ending]') !== end.label) bad.push(r.id + ' の終わり方が「' + q(n, '[data-ending]') + '」');
      var champ = titles.indexOf(r.bestTitle) >= 0;
      if (champ) champs += 1;
      if (champ !== !!n.querySelector('[data-champ]')) bad.push(r.id + ' の王座経験者の印が' + (champ ? 'ない' : 'ある'));
      var del = n.querySelector('[data-delete]');
      if (!del || !del.hasAttribute('data-confirm')) bad.push(r.id + ' に2回押しの「削除」がない');
      if (C.dateText(r) && q(n, '[data-created]') !== C.TEXT.created + ' ' + C.dateText(r)) bad.push(r.id + ' の作成日が違う');
    });
    var all = text(ctx.root);
    ['試合力', 'ライン'].forEach(function (w) { if (all.indexOf(w) >= 0) bad.push('「' + w + '」が出ている'); });
    if (bad.length) return bad.slice(0, 5).join(' / ') + (bad.length > 5 ? ' ほか' + (bad.length - 5) + '件' : '');
    return { ok: true, detail: got.length + '枚（王座経験者 ' + champs + '人）' };
  }, SCREEN);

  // 上限の知らせ：Dopa.save.isFull のときだけ見え、上限の人数（config）が入っている
  ui.registerSelfTest('選手名鑑：上限の知らせは名鑑がいっぱいのときだけ', function (ctx) {
    var full = Dopa.save.isFull(records());
    var node = ctx.root.querySelector('[data-full]');
    var shown = !!node && !node.hidden;
    if (shown !== full) return '上限の知らせが' + (shown ? '見える' : '見えない') + '（isFull は ' + full + '）';
    if (full && text(node).indexOf(String(Dopa.config.storage.maxBoxers)) < 0) return '上限の知らせに上限の人数がない';
    return { ok: true, detail: full ? '「' + text(node).slice(0, 14) + '…」' : 'いっぱいでない（出さない）' };
  }, SCREEN);

  // 並べ替えの4つ（完了条件2）：最初は作成日の新しい順、いまの並べ替えと向きがわかる
  ui.registerSelfTest('選手名鑑：並べ替えが4つで、最初は作成日の新しい順', function (ctx) {
    if (!some(ctx.root)) return { ok: true, detail: '0人（並べ替えを出さない）' };
    var keys = Array.prototype.slice.call(ctx.root.querySelectorAll('[data-sort-bar] [data-sort]')).map(function (b) { return b.getAttribute('data-sort'); });
    if (keys.join(',') !== 'rank,best,defenses,created') return '並べ替えのボタンが ' + keys.join(',');
    var on = ctx.root.querySelectorAll('[data-sort-bar] [aria-pressed="true"]');
    if (on.length !== 1 || on[0].getAttribute('data-sort') !== 'created' || on[0].getAttribute('data-dir') !== 'desc') return 'いまの並べ替えが作成日の新しい順でない';
    if (text(on[0].querySelector('[data-sort-dir]')) !== ui.sortBar.BOXER_SORT.created.desc) return '向きの言い方が「' + text(on[0].querySelector('[data-sort-dir]')) + '」';
    if (ids(cards(ctx.root)).join(',') !== orderOf(records(), 'created', true)) return 'カードの並びが作成日の新しい順でない';
    return { ok: true, detail: '先頭 ' + q(cards(ctx.root)[0], '[data-name]') };
  }, SCREEN);

  // 並べ替え（完了条件2・6・7）：押すと高い順、押し直すとちょうど逆の順。人数は変わらない。1回の操作で一覧の描き直しは1度、
  // summary・remove は呼ばない、500ms以内。最後に作成日の新しい順へ戻す
  ui.registerSelfTest('選手名鑑：並べ替え（押し直すと逆、描き直しは1度で軽い）', function (ctx) {
    if (!some(ctx.root)) return { ok: true, detail: '0人' };
    var stats = ui.bookStats;
    var list = records();
    var buttons = {};
    Array.prototype.slice.call(ctx.root.querySelectorAll('[data-sort-bar] [data-sort]')).forEach(function (b) { buttons[b.getAttribute('data-sort')] = b; });
    var armedBefore = ui.game.bookArmed;
    var bad = [];
    var times = [];
    function press(key) {
      var renders = stats.listRenders;
      var n = counting(function () { buttons[key].click(); });
      if (n.summary || n.remove) bad.push(key + ' の並べ替えで summary ' + n.summary + '回・remove ' + n.remove + '回');
      if (stats.listRenders !== renders + 1) bad.push(key + ' で一覧を ' + (stats.listRenders - renders) + '回描き直した');
      if (cards(ctx.root).length !== list.length) bad.push(key + ' で人数が ' + cards(ctx.root).length + '人');
      times.push(Math.round(stats.lastMs * 10) / 10);
      if (stats.lastMs > LIMIT_MS) bad.push(key + ' の描き直しに ' + Math.round(stats.lastMs) + 'ms');
    }
    ['rank', 'best', 'defenses', 'created'].forEach(function (key) {
      if (!buttons[key]) { bad.push(key + ' のボタンがない'); return; }
      press(key);
      var desc = ids(cards(ctx.root));
      if (desc.join(',') !== orderOf(list, key, true)) bad.push(key + ' を押しても高い順にならない');
      if (buttons[key].getAttribute('data-dir') !== 'desc') bad.push(key + ' の向きの目印が desc でない');
      press(key);
      if (ids(cards(ctx.root)).join(',') !== desc.slice().reverse().join(',')) bad.push(key + ' を押し直しても逆の順にならない');
      if (buttons[key].getAttribute('data-dir') !== 'asc') bad.push(key + ' の向きの目印が asc でない');
    });
    // 最初の並び（作成日の新しい順）へ戻す
    if (buttons.created) {
      press('created');
      if (ids(cards(ctx.root)).join(',') !== orderOf(list, 'created', true) || buttons.created.getAttribute('data-dir') !== 'desc') bad.push('作成日の新しい順に戻らない');
    }
    if (ui.game.bookArmed !== armedBefore) bad.push('並べ替えで確かめの見た目が変わった');
    var box = ctx.root.querySelector('[data-book-list]');
    if (box && box.scrollTop !== 0) bad.push('並べ替えたあと一覧が一番上にない');
    if (bad.length) return bad.slice(0, 5).join(' / ');
    return { ok: true, detail: times.length + '回、いちばん長い描き直し ' + Math.max.apply(null, times) + 'ms' };
  }, SCREEN);

  // 一覧だけが中で縦に動く（完了条件4・6）。一番下まで動かすと最後のカードが枠の中に見え、その「削除」の真ん中を押すとそのボタンに当たる。
  // 通算の記録・並べ替え・主ボタンは動かない。試したあと一番上に戻す
  ui.registerSelfTest('選手名鑑：一覧だけが縦に動き、一番下の「削除」まで届く', function (ctx) {
    var bad = [];
    var fixed = [ctx.root.querySelector('.screen-top'), ctx.root.querySelector('[data-summary]'), ctx.root.querySelector('[data-sort-bar]'), ctx.root.querySelector('[data-primary]')];
    function check(when) {
      fixed.forEach(function (n) {
        if (!n || n.hidden) return;
        var r = n.getBoundingClientRect();
        if (r.top < -1 || r.bottom > window.innerHeight + 1) bad.push(when + text(n).slice(0, 10) + ' が表示領域の外');
      });
    }
    check('');
    var primary = ctx.root.querySelector('[data-primary]');
    if (!primary || text(primary) !== ui.bookText.back) bad.push('主ボタンが「' + ui.bookText.back + '」でない');
    var box = ctx.root.querySelector('[data-book-list]');
    if (!some(ctx.root)) return bad.length ? bad.join(' / ') : { ok: true, detail: '0人（一覧なし）' };
    if (!box.classList.contains('scroll')) bad.push('一覧に .scroll がない');
    var oy = getComputedStyle(box).overflowY;
    if (oy !== 'auto' && oy !== 'scroll') bad.push('一覧の overflow-y が ' + oy);
    var all = cards(ctx.root);
    var last = all[all.length - 1];
    var before = box.scrollTop;
    var moves = box.scrollHeight > box.clientHeight + 1;
    box.scrollTop = box.scrollHeight;
    var del = last.querySelector('[data-delete]');
    var lr = last.getBoundingClientRect();
    var br = box.getBoundingClientRect();
    if (lr.top < br.top - 1 || lr.bottom > br.bottom + 1) bad.push('一番下まで動かしても最後のカードが枠の外');
    var dr = del.getBoundingClientRect();
    var hit = document.elementFromPoint((dr.left + dr.right) / 2, (dr.top + dr.bottom) / 2);
    if (!hit || hit.closest('[data-delete]') !== del) bad.push('最後のカードの「削除」の真ん中を押しても、そのボタンに当たらない');
    check('一覧を動かすと ');
    box.scrollTop = before;
    if (bad.length) return bad.join(' / ');
    return { ok: true, detail: all.length + '枚、' + (moves ? '中で動く（高さ ' + box.clientHeight + ' / 中身 ' + box.scrollHeight + '）' : '全部が枠に収まる') };
  }, SCREEN);

  // 削除（完了条件3・7）：1回目で確かめの見た目（ほかの確かめは外れる）、2回目で消える。消したあとの一覧は Dopa.save.remove の records
  // と同じ並び。1回の操作で一覧の描き直しは1度、remove・summary は1回ずつ、500ms以内。通算の記録も消したあとの summary になる。
  // game.saved は書き換えない（見本は読み書きしない起動なので画面の中だけ。T-302）。試したあと、元の名鑑と確かめの見た目で描き直す（ui.bookCtl.redraw）
  ui.registerSelfTest('選手名鑑：削除は2回押しで、消したあとの一覧は Dopa.save.remove のとおり', function (ctx) {
    if (!some(ctx.root)) return { ok: true, detail: '0人（消す選手がいない）' };
    var stats = ui.bookStats;
    var list = records();
    var savedBefore = list.slice();
    var armedBefore = ui.game.bookArmed;
    var firstMs = stats.firstMs;
    var bad = [];
    var detail = '';
    try {
      var all = cards(ctx.root);
      // 確かめの見た目になっていないカード2枚（いまの確かめを移す → 2回目で消す）
      var free = all.filter(function (n) { return n.getAttribute('data-boxer') !== armedBefore; });
      var a = free[0];
      var b = free[1] || null;
      var renders = stats.listRenders;
      var n1 = counting(function () { a.querySelector('[data-delete]').click(); });
      if (!a.querySelector('[data-delete]').hasAttribute('data-armed') || !a.classList.contains('is-armed')) bad.push('1回押しても確かめの見た目にならない');
      if (ctx.root.querySelectorAll('[data-delete][data-armed]').length !== 1) bad.push('確かめの見た目が ' + ctx.root.querySelectorAll('[data-delete][data-armed]').length + '枚');
      if (n1.summary || n1.remove || stats.listRenders !== renders) bad.push('1回目で一覧を描き直した・summary か remove を呼んだ');
      if (cards(ctx.root).length !== list.length) bad.push('1回目で人数が変わった');
      if (ui.game.bookArmed !== a.getAttribute('data-boxer')) bad.push('game.bookArmed が押したカードでない');
      var target = a;
      if (b) {
        b.querySelector('[data-delete]').click();
        if (a.querySelector('[data-delete]').hasAttribute('data-armed')) bad.push('ほかのカードを押しても前の確かめが外れない');
        target = b;
      }
      var id = target.getAttribute('data-boxer');
      var want = Dopa.save.remove(list, id).records;
      renders = stats.listRenders;
      var n2 = counting(function () { target.querySelector('[data-delete]').click(); });
      if (n2.remove !== 1 || n2.summary !== 1) bad.push('2回目で remove ' + n2.remove + '回・summary ' + n2.summary + '回');
      if (stats.listRenders !== renders + 1) bad.push('2回目で一覧を ' + (stats.listRenders - renders) + '回描き直した');
      if (stats.lastOp !== 'delete' || stats.lastMs > LIMIT_MS) bad.push('削除の描き直しに ' + Math.round(stats.lastMs) + 'ms（' + stats.lastOp + '）');
      var got = ids(cards(ctx.root));
      if (got.indexOf(id) >= 0) bad.push('2回押しても消えない');
      if (got.join(',') !== orderOf(want, 'created', true)) bad.push('消したあとの一覧が Dopa.save.remove の records と違う');
      if (q(ctx.root, '[data-count]') !== ui.bookText.count(want.length)) bad.push('消したあとの人数が「' + q(ctx.root, '[data-count]') + '」');
      if (q(ctx.root, '[data-sum="record"]') !== ui.honorText.recordText(Dopa.save.summary(want).record)) bad.push('消したあとの通算戦績が summary と違う');
      var full = ctx.root.querySelector('[data-full]');
      if (full && full.hidden !== !Dopa.save.isFull(want)) bad.push('消したあとの上限の知らせが isFull と合わない');
      if (ui.game.saved.length !== savedBefore.length) bad.push('game.saved を書き換えた（読み書きしない起動は画面の中だけ）');
      detail = '1枚消して ' + got.length + '人、描き直し ' + Math.round(stats.lastMs * 10) / 10 + 'ms';
    } finally {
      ui.game.saved = savedBefore;
      ui.game.bookArmed = armedBefore;
      ui.bookCtl.redraw();
      ui.bookStats.firstMs = Math.max(ui.bookStats.firstMs, firstMs);
    }
    if (cards(ctx.root).length !== list.length) bad.push('元の名鑑に戻らない');
    if (bad.length) return bad.slice(0, 5).join(' / ');
    return { ok: true, detail: detail };
  }, SCREEN);

  // 削除を保存する（T-302 の完了条件5）：Dopa.ui.store.write をこの項目のあいだだけ差し替えて、書けたとき・書けなかったときを試す。
  // 書けた：write に Dopa.save.remove の records が1回渡り、game.saved がそれに替わり、カードが消え、知らせは出ない。
  // 書けなかった（'failed'）：game.saved は前のまま、カードも消えず、確かめの見た目も外れ、[data-store-notice="failed"] が1つ出る。
  // 試したあと、元の名鑑と確かめの見た目で描き直す
  ui.registerSelfTest('選手名鑑：削除は書けたときだけ名鑑を替え、書けなければ知らせを出す', function (ctx) {
    if (!some(ctx.root)) return { ok: true, detail: '0人（消す選手がいない）' };
    if (!ui.store || typeof ui.store.write !== 'function') return 'Dopa.ui.store.write がありません';
    var store = ui.store;
    var write = store.write;
    var list = records();
    var savedBefore = list.slice();
    var armedBefore = ui.game.bookArmed;
    var firstMs = ui.bookStats.firstMs;
    var bad = [];
    var calls = [];
    function pressTwice(card) {
      var del = card.querySelector('[data-delete]');
      if (!del.hasAttribute('data-armed')) del.click();
      del.click();
    }
    try {
      // 書けた
      store.write = function (recs) { calls.push(recs); return { ok: true, reason: null }; };
      var a = cards(ctx.root)[0];
      var idA = a.getAttribute('data-boxer');
      var want = Dopa.save.remove(list, idA).records;
      pressTwice(a);
      if (calls.length !== 1) bad.push('書けたとき write を ' + calls.length + '回呼んだ');
      else if (rids(calls[0]).join(',') !== rids(want).join(',')) bad.push('write に渡した名鑑が Dopa.save.remove の records と違う');
      if (rids(ui.game.saved).join(',') !== rids(want).join(',')) bad.push('書けたのに game.saved が替わらない');
      if (ids(cards(ctx.root)).indexOf(idA) >= 0) bad.push('書けたのにカードが消えない');
      if (ctx.root.querySelector('[data-store-notice]')) bad.push('書けたのに知らせが出た');
      // 書けなかった
      ui.game.saved = savedBefore.slice();
      ui.game.bookArmed = null;
      ui.bookCtl.redraw();
      calls = [];
      store.write = function (recs) { calls.push(recs); return { ok: false, reason: 'failed' }; };
      var b = cards(ctx.root)[0];
      var idB = b.getAttribute('data-boxer');
      pressTwice(b);
      if (calls.length !== 1) bad.push('書けなかったとき write を ' + calls.length + '回呼んだ');
      if (ui.game.saved.length !== savedBefore.length || rids(ui.game.saved).join(',') !== rids(savedBefore).join(',')) bad.push('書けなかったのに game.saved が替わった');
      if (ids(cards(ctx.root)).indexOf(idB) < 0) bad.push('書けなかったのにカードが消えた');
      if (b.querySelector('[data-delete][data-armed]')) bad.push('書けなかったあと確かめの見た目のまま');
      var notes = ctx.root.querySelectorAll('[data-store-notice]');
      if (notes.length !== 1 || notes[0].getAttribute('data-store-notice') !== 'failed') bad.push('[data-store-notice="failed"] が ' + notes.length + '個');
      else if (text(notes[0]) !== ui.bookText.failed.join('')) bad.push('知らせが「' + text(notes[0]) + '」');
      if (ui.bookStats.lastOp !== 'deleteFailed') bad.push('lastOp が ' + ui.bookStats.lastOp);
    } finally {
      store.write = write;
      ui.game.saved = savedBefore;
      ui.game.bookArmed = armedBefore;
      ui.bookCtl.redraw();
      ui.bookStats.firstMs = Math.max(ui.bookStats.firstMs, firstMs);
    }
    if (cards(ctx.root).length !== list.length) bad.push('元の名鑑に戻らない');
    if (ctx.root.querySelector('[data-store-notice]')) bad.push('描き直しても知らせが残った');
    if (bad.length) return bad.slice(0, 5).join(' / ');
    return { ok: true, detail: '書けた：1人消えた／書けなかった：前のまま・知らせ' };
  }, SCREEN);

  // 見本 book:delete：「削除」を1回押したカードが確かめの見た目（game.bookArmed）
  ui.registerSelfTest('選手名鑑：確かめの見た目のカードが game.bookArmed と同じ', function (ctx) {
    var armed = ui.game.bookArmed;
    var shown = ids(cards(ctx.root).filter(function (n) { return n.classList.contains('is-armed'); }));
    var btns = ctx.root.querySelectorAll('[data-delete][data-armed]');
    if (!armed) return shown.length || btns.length ? '確かめの見た目のカードがある（game.bookArmed は空）' : { ok: true, detail: '確かめなし' };
    if (shown.join(',') !== armed || btns.length !== 1) return '確かめの見た目が ' + shown.join(',') + '（game.bookArmed は ' + armed + '）';
    return { ok: true, detail: q(ctx.root, '[data-boxer="' + armed + '"] [data-name]') + '「' + text(btns[0]) + '」' };
  }, SCREEN);

  // 初めて描く時間（完了条件7）
  ui.registerSelfTest('選手名鑑：初めて描く時間が500ms以内', function () {
    var stats = ui.bookStats;
    if (!stats || typeof stats.firstMs !== 'number') return 'ui.bookStats.firstMs がない';
    var load = ui.presets && typeof ui.presets.lastLoadMs === 'number' ? Math.round(ui.presets.lastLoadMs) + 'ms' : 'なし';
    var detail = stats.cards + '枚を ' + Math.round(stats.firstMs) + 'ms で描いた（summary ' + stats.summaryCalls + '回、見本を作る ' + load + '）';
    return { ok: stats.firstMs <= LIMIT_MS, detail: detail };
  }, SCREEN);
})();
