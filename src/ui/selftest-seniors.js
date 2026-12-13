// 先輩選択の画面だけの自己テスト（T-206）。検査用の1枚（dist/index.test.html）にだけ入る。
// 登録口は src/ui/testapi.js、走らせる仕組みと全画面に共通の項目は src/ui/selftest.js。
// 画面の値は進行（Dopa.ui.game）の view・保存の記録（game.saved）と Dopa.config から取り、数をここに書かない
// （500ms は docs/backlog.md T-206 の完了条件7 の線）。
// 押す・並べ替える項目は、試したあと必ず元の見た目（選んだ先輩、並び、一覧の位置）に戻す（スクリーンショットは自己テストのあとに撮る）。
(function () {
  'use strict';
  var Dopa = (globalThis.Dopa = globalThis.Dopa || {});
  var ui = (Dopa.ui = Dopa.ui || {});
  var SCREEN = { screen: 'seniors' };
  // 完了条件7：初めて描くのと、1回の操作の描き直しが、それぞれこの時間（ms）以内
  var LIMIT_MS = 500;

  function text(node) {
    return (node && node.textContent ? node.textContent : '').replace(/\s+/g, ' ').trim();
  }

  function q(root, sel) {
    var n = root.querySelector(sel);
    return n ? text(n) : null;
  }

  function now() {
    return performance.now();
  }

  function cards(root) {
    return Array.prototype.slice.call(root.querySelectorAll('[data-senior]'));
  }

  function list(root) {
    return root.querySelector('[data-senior-list]');
  }

  // 画面と同じ形の項目（{ choice, rec }）を view.choices の順で
  function items() {
    var game = ui.game;
    var byId = {};
    (game.saved || []).forEach(function (r) { byId[r.id] = r; });
    return (game.view().choices || []).map(function (c) { return { choice: c, rec: byId[c.id] || null }; });
  }

  function keyDef(key) {
    return ui.seniorsCards.sortKeys(Dopa.config).filter(function (k) { return k.key === key; })[0];
  }

  function ids(nodes) {
    return nodes.map(function (n) { return n.getAttribute('data-senior'); });
  }

  // いまの選び方の合計を、画面を通さずにエンジンで出す（chooseSeniors を試しにかけた view の seniorBonus）
  function expectedTotal(picks) {
    var game = ui.game;
    if (!picks.length) return game.view().seniorBonus;
    var out = Dopa.engine.apply(game.state, { type: 'chooseSeniors', ids: picks });
    return Dopa.engine.view(out.state).seniorBonus;
  }

  // Dopa.engine.apply・view を呼んだ回数を数えながら fn を走らせる
  function counting(fn) {
    var E = Dopa.engine;
    var apply = E.apply;
    var view = E.view;
    var n = { apply: 0, view: 0 };
    E.apply = function () { n.apply += 1; return apply.apply(E, arguments); };
    E.view = function () { n.view += 1; return view.apply(E, arguments); };
    try {
      fn();
    } finally {
      E.apply = apply;
      E.view = view;
    }
    return n;
  }

  // カードの中身（完了条件2）：名前、評価ランク、最高位、戦績、特殊能力、相性、相性をかけたあとのボーナスが view・保存の記録のとおり
  ui.registerSelfTest('先輩選択：カードの中身が view と保存の記録のとおり', function (ctx) {
    var C = ui.seniorsCards;
    var all = items();
    var got = cards(ctx.root);
    var bad = [];
    if (got.length !== all.length) bad.push('カードが ' + got.length + '枚（view は ' + all.length + '人）');
    // 特殊能力の名前と最高位の名前は config から（画面は view.choices の perksDetail・bestTitleLabel を出す。L1・L18）
    var perks = {};
    ['talents', 'rare', 'minus'].forEach(function (kind) { (Dopa.config.perks[kind] || []).forEach(function (p) { perks[p.key] = p; }); });
    function bestName(key) {
      var t = Dopa.config.career.titles.filter(function (x) { return x.key === key; })[0];
      return t ? t.label : Dopa.config.career.bestTitleLabels[key === 'ranked' ? 'ranked' : 'none'];
    }
    var byId = {};
    got.forEach(function (n) { byId[n.getAttribute('data-senior')] = n; });
    all.forEach(function (it) {
      var c = it.choice;
      var n = byId[c.id];
      if (!n) { bad.push(c.id + ' のカードがない'); return; }
      if (q(n, '[data-name]') !== c.name) bad.push(c.id + ' の名前が違う');
      if (q(n, '[data-rank]') !== c.rank) bad.push(c.id + ' の評価ランクが違う');
      if (q(n, '[data-best]') !== bestName(c.bestTitle)) bad.push(c.id + ' の最高位が「' + q(n, '[data-best]') + '」');
      if (c.bestTitleLabel !== bestName(c.bestTitle)) bad.push(c.id + ' の view の bestTitleLabel が config と違う');
      // 戦績は view.choices の record。保存の記録（game.saved）とも同じであること（画面は保存の記録を引かない）
      var r = c.record;
      var sr = it.rec && it.rec.record;
      if (!r) bad.push(c.id + ' の view に戦績がない');
      else if (q(n, '[data-record]') !== r.w + '勝' + r.l + '敗' + r.d + '分 ' + r.ko + 'KO') bad.push(c.id + ' の戦績が「' + q(n, '[data-record]') + '」');
      if (!sr) bad.push(c.id + ' の保存の記録がない');
      else if (r && [r.w, r.l, r.d, r.ko].join(',') !== [sr.w, sr.l, sr.d, sr.ko].join(',')) bad.push(c.id + ' の view の戦績が保存の記録と違う');
      if ((it.rec && typeof it.rec.createdAt === 'string' ? it.rec.createdAt : null) !== c.createdAt) bad.push(c.id + ' の view の作成日が保存の記録と違う');
      var shown = Array.prototype.slice.call(n.querySelectorAll('[data-perk]')).map(function (p) { return p.getAttribute('data-perk') + '=' + text(p); });
      var want = (c.perks || []).map(function (k) { return k + '=' + (perks[k] ? perks[k].label : '?'); });
      if (shown.join(',') !== want.join(',')) bad.push(c.id + ' の特殊能力が ' + (shown.join(',') || 'なし'));
      if (!want.length && !n.querySelector('.sc-perks-none')) bad.push(c.id + ' に「特殊能力なし」がない');
      var aff = n.querySelector('[data-affinity]');
      if (!aff || aff.getAttribute('data-affinity') !== c.affinity || text(aff).indexOf(c.affinityLabel) < 0) bad.push(c.id + ' の相性が違う');
      if (q(n, '[data-affinity-rate]') !== '×' + C.affinityRate(Dopa.config, c.affinity)) bad.push(c.id + ' の相性の倍率が違う');
      if (q(n, '[data-bonus]') !== C.signedPct(c.bonus)) bad.push(c.id + ' のボーナスが「' + q(n, '[data-bonus]') + '」（view は ' + c.bonus + '）');
    });
    var all2 = text(ctx.root);
    ['試合力', 'ライン'].forEach(function (w) { if (all2.indexOf(w) >= 0) bad.push('「' + w + '」が出ている'); });
    if (bad.length) return bad.slice(0, 5).join(' / ') + (bad.length > 5 ? ' ほか' + (bad.length - 5) + '件' : '');
    return { ok: true, detail: got.length + '枚' };
  }, SCREEN);

  // 並べ替えのボタンが5つ（評価・最高位・防衛回数・作成日・ボーナス）で、最初はボーナスの高い順（完了条件9）
  ui.registerSelfTest('先輩選択：並べ替えが5つで、最初はボーナスの高い順', function (ctx) {
    var all = items();
    if (!all.length) {
      return ctx.root.querySelector('[data-sort-bar]') ? '先輩がいないのに並べ替えがある' : { ok: true, detail: '先輩なし（並べ替えを出さない）' };
    }
    var keys = Array.prototype.slice.call(ctx.root.querySelectorAll('[data-sort-bar] [data-sort]')).map(function (b) { return b.getAttribute('data-sort'); });
    if (keys.join(',') !== 'rank,best,defenses,created,bonus') return '並べ替えのボタンが ' + keys.join(',');
    var on = ctx.root.querySelectorAll('[data-sort-bar] [aria-pressed="true"]');
    if (on.length !== 1 || on[0].getAttribute('data-sort') !== 'bonus' || on[0].getAttribute('data-dir') !== 'desc') return 'いまの並べ替えがボーナスの高い順でない';
    var want = ui.sortBar.order(all, keyDef('bonus'), true).map(function (it) { return it.choice.id; });
    var got = ids(cards(ctx.root));
    if (want.join(',') !== got.join(',')) return 'カードの並びがボーナスの高い順でない';
    var bonus = cards(ctx.root).map(function (n) { return parseFloat(q(n, '[data-bonus]').replace('+', '')); });
    for (var i = 1; i < bonus.length; i++) if (bonus[i] > bonus[i - 1]) return (i + 1) + '枚目のボーナスが前より高い';
    return { ok: true, detail: '先頭 ' + q(cards(ctx.root)[0], '[data-name]') + ' ' + bonus[0] + '%' };
  }, SCREEN);

  // 選んだ印・合計・選んだ先輩の名前・主ボタンの文字（完了条件3・4）。合計は chooseSeniors を試しにかけた view の seniorBonus
  ui.registerSelfTest('先輩選択：選んだ印と「合計 +N%」と主ボタンの文字', function (ctx) {
    var C = ui.seniorsCards;
    var T = ui.seniorsText;
    var picks = (ui.game.seniorPicks || []).slice();
    var bad = [];
    var marked = ids(cards(ctx.root).filter(function (n) { return n.classList.contains('is-picked') && n.getAttribute('aria-pressed') === 'true'; }));
    if (marked.slice().sort().join(',') !== picks.slice().sort().join(',')) bad.push('印のあるカードが ' + marked.length + '枚（選んでいるのは ' + picks.length + '人）');
    var total = expectedTotal(picks);
    if (q(ctx.root, '[data-total]') !== C.signedPct(total)) bad.push('合計が「' + q(ctx.root, '[data-total]') + '」（view は ' + total + '）');
    var names = Array.prototype.slice.call(ctx.root.querySelectorAll('[data-picked] [data-picked-id]')).map(function (n) { return n.getAttribute('data-picked-id'); });
    if (names.join(',') !== picks.join(',')) bad.push('選んだ先輩の名前の欄が ' + (names.join(',') || 'なし'));
    var primary = ctx.root.querySelector('[data-primary]');
    var want = picks.length ? T.go(picks.length) : T.goNone;
    if (!primary || text(primary) !== want) bad.push('主ボタンが「' + text(primary) + '」（求めるのは「' + want + '」）');
    if (!ctx.root.querySelector('[data-action="back"]')) bad.push('「戻る」がない');
    if (bad.length) return bad.join(' / ');
    return { ok: true, detail: picks.length + '人、合計 ' + C.signedPct(total) + '、主ボタン「' + want + '」' };
  }, SCREEN);

  // 保存した選手が0人：先輩がまだいないことの1行と「先輩なしで進む」（完了条件5）
  ui.registerSelfTest('先輩選択：先輩がいないときの1行', function (ctx) {
    var n = items().length;
    var empty = ctx.root.querySelector('[data-empty]');
    if (n === 0) {
      if (!empty || text(empty).indexOf(ui.seniorsText.empty) < 0) return '先輩がいないことの1行がない';
      if (list(ctx.root)) return '先輩がいないのに一覧がある';
      return { ok: true, detail: '「' + ui.seniorsText.empty + '」' };
    }
    return empty ? '先輩がいるのに「いない」の1行がある' : { ok: true, detail: n + '人' };
  }, SCREEN);

  // 一覧だけが中で縦に動き、見出し・並べ替え・合計・主ボタンは表示領域の中（完了条件4・6）。
  // 一覧を一番下まで動かすと、最後のカードが一覧の枠の中に見えて、その真ん中を押すとそのカードに当たる。試したあと一番上に戻す
  ui.registerSelfTest('先輩選択：一覧だけが縦に動き、一番下のカードまで届く', function (ctx) {
    var box = list(ctx.root);
    var bad = [];
    var fixed = [ctx.root.querySelector('.screen-top'), ctx.root.querySelector('[data-sort-bar]'), ctx.root.querySelector('[data-summary]'), ctx.root.querySelector('[data-primary]')];
    fixed.forEach(function (n) {
      if (!n) return;
      var r = n.getBoundingClientRect();
      if (r.top < -1 || r.bottom > window.innerHeight + 1) bad.push(text(n).slice(0, 10) + ' が表示領域の外');
    });
    if (!ctx.root.querySelector('[data-primary]')) bad.push('主ボタンがない');
    if (!box) return bad.length ? bad.join(' / ') : { ok: true, detail: '一覧なし（先輩がいない）' };
    if (!box.classList.contains('scroll')) bad.push('一覧に .scroll がない');
    var oy = getComputedStyle(box).overflowY;
    if (oy !== 'auto' && oy !== 'scroll') bad.push('一覧の overflow-y が ' + oy);
    var all = cards(ctx.root);
    var last = all[all.length - 1];
    var before = box.scrollTop;
    var moves = box.scrollHeight > box.clientHeight + 1;
    box.scrollTop = box.scrollHeight;
    var lr = last.getBoundingClientRect();
    var br = box.getBoundingClientRect();
    if (lr.top < br.top - 1 || lr.bottom > br.bottom + 1) bad.push('一番下まで動かしても最後のカードが枠の外（' + Math.round(lr.top) + '〜' + Math.round(lr.bottom) + '、枠 ' + Math.round(br.top) + '〜' + Math.round(br.bottom) + '）');
    var hit = document.elementFromPoint((lr.left + lr.right) / 2, (lr.top + lr.bottom) / 2);
    if (!hit || hit.closest('[data-senior]') !== last) bad.push('最後のカードの真ん中を押しても、そのカードに当たらない');
    fixed.forEach(function (n) {
      if (!n) return;
      var r = n.getBoundingClientRect();
      if (r.top < -1 || r.bottom > window.innerHeight + 1) bad.push('一覧を動かすと ' + text(n).slice(0, 10) + ' が動く');
    });
    box.scrollTop = before;
    if (bad.length) return bad.join(' / ');
    return { ok: true, detail: all.length + '枚、' + (moves ? '中で動く（高さ ' + box.clientHeight + ' / 中身 ' + box.scrollHeight + '）' : '全部が枠に収まる') };
  }, SCREEN);

  // カードを押して選ぶ・もう一度押して外す（完了条件3・7）：合計が view のとおりに変わる。一覧は描き直さず（カードの並びと要素が同じ）、
  // apply・view は合計のための数回だけ。それぞれ500ms以内。上限まで選んでいれば、ほかのカードを押しても選べない。試したあと元に戻す
  ui.registerSelfTest('先輩選択：押して選ぶ・外す（描き直しは軽く、合計が変わる）', function (ctx) {
    var C = ui.seniorsCards;
    var max = Dopa.config.seniors.max;
    var all = cards(ctx.root);
    if (!all.length) return { ok: true, detail: '先輩なし（押すカードがない）' };
    var stats = ui.seniorsStats;
    var startPicks = (ui.game.seniorPicks || []).slice();
    var startIds = ids(all).join(',');
    var startTotal = q(ctx.root, '[data-total]');
    var renders = stats.listRenders;
    var bad = [];
    var times = [];
    var calls = [];

    function press(card) {
      var n = counting(function () { card.click(); });
      calls.push(n.apply + '/' + n.view);
      if (n.apply > 1 || n.view > 2) bad.push('1回の操作で apply ' + n.apply + '回・view ' + n.view + '回');
      times.push(Math.round(stats.lastMs * 10) / 10);
      if (stats.lastMs > LIMIT_MS) bad.push('描き直しに ' + Math.round(stats.lastMs) + 'ms');
    }

    // 上限まで選んでいれば、選んでいないカードは押しても選べない
    if (startPicks.length >= max) {
      var other = all.filter(function (n) { return startPicks.indexOf(n.getAttribute('data-senior')) < 0; })[0];
      if (other) {
        if (other.getAttribute('aria-disabled') !== 'true') bad.push('上限なのに選んでいないカードが押せる見た目');
        other.click();
        if ((ui.game.seniorPicks || []).length !== startPicks.length || other.classList.contains('is-picked')) bad.push('上限を超えて選べた');
      }
    }
    // 選ぶ → 外す（選んでいなければ一番上の選んでいないカード、上限なら最後に選んだカードを外してから選び直す）
    var target;
    if (startPicks.length < max) {
      target = all.filter(function (n) { return startPicks.indexOf(n.getAttribute('data-senior')) < 0; })[0];
      press(target);
      var picked = ui.game.seniorPicks || [];
      if (!target.classList.contains('is-picked') || picked.indexOf(target.getAttribute('data-senior')) < 0) bad.push('押しても選ばれない');
      if (q(ctx.root, '[data-total]') !== C.signedPct(expectedTotal(picked))) bad.push('選んだあとの合計が view と違う');
      press(target);
      if (target.classList.contains('is-picked')) bad.push('もう一度押しても外れない');
    } else {
      var lastId = startPicks[startPicks.length - 1];
      target = all.filter(function (n) { return n.getAttribute('data-senior') === lastId; })[0];
      press(target);
      if (target.classList.contains('is-picked')) bad.push('もう一度押しても外れない');
      if (q(ctx.root, '[data-total]') !== C.signedPct(expectedTotal(ui.game.seniorPicks || []))) bad.push('外したあとの合計が view と違う');
      press(target);
      if (!target.classList.contains('is-picked')) bad.push('押しても選ばれない');
    }
    if ((ui.game.seniorPicks || []).join(',') !== startPicks.join(',')) bad.push('元の選び方に戻らない');
    if (q(ctx.root, '[data-total]') !== startTotal) bad.push('元の合計に戻らない');
    if (stats.listRenders !== renders) bad.push('押しただけで一覧を ' + (stats.listRenders - renders) + '回並べ直した');
    if (ids(cards(ctx.root)).join(',') !== startIds) bad.push('押しただけでカードの並びが変わった');
    if (cards(ctx.root)[0] !== all[0]) bad.push('押しただけでカードの要素が作り直された');
    if (bad.length) return bad.join(' / ');
    return { ok: true, detail: '描き直し ' + times.join('・') + 'ms、apply/view ' + calls.join('・') };
  }, SCREEN);

  // 並べ替え（完了条件9・7）：押すとその値の高い順（作成日は新しい順）、押し直すとちょうど逆の順。選んだ印と合計は残る。
  // 1回の操作で一覧を並べ直すのは1度で、500ms以内。最後にボーナスの高い順に戻す
  ui.registerSelfTest('先輩選択：並べ替え（押し直すと逆、選んだ印と合計は残る）', function (ctx) {
    var all = items();
    if (!all.length) return { ok: true, detail: '先輩なし' };
    var stats = ui.seniorsStats;
    var buttons = {};
    Array.prototype.slice.call(ctx.root.querySelectorAll('[data-sort-bar] [data-sort]')).forEach(function (b) { buttons[b.getAttribute('data-sort')] = b; });
    var picksBefore = (ui.game.seniorPicks || []).join(',');
    var markedBefore = cards(ctx.root).filter(function (n) { return n.classList.contains('is-picked'); }).length;
    var totalBefore = q(ctx.root, '[data-total]');
    var bad = [];
    var times = [];
    var calls = [];
    function press(key) {
      var renders = stats.listRenders;
      var n = counting(function () { buttons[key].click(); });
      calls.push(n.apply + n.view);
      if (n.apply > 0 || n.view > 1) bad.push(key + ' の並べ替えで apply ' + n.apply + '回・view ' + n.view + '回');
      if (stats.listRenders !== renders + 1) bad.push(key + ' で一覧を ' + (stats.listRenders - renders) + '回並べ直した');
      times.push(Math.round(stats.lastMs * 10) / 10);
      if (stats.lastMs > LIMIT_MS) bad.push(key + ' の並べ直しに ' + Math.round(stats.lastMs) + 'ms');
    }
    function orderOf(key, desc) {
      return ui.sortBar.order(all, keyDef(key), desc).map(function (it) { return it.choice.id; }).join(',');
    }
    ['rank', 'best', 'defenses', 'created', 'bonus'].forEach(function (key) {
      if (!buttons[key]) { bad.push(key + ' のボタンがない'); return; }
      if (key !== 'bonus') {
        press(key);
        var desc = ids(cards(ctx.root));
        if (desc.join(',') !== orderOf(key, true)) bad.push(key + ' を押しても高い順にならない');
        if (buttons[key].getAttribute('data-dir') !== 'desc') bad.push(key + ' の向きの目印が desc でない');
        press(key);
        var asc = ids(cards(ctx.root));
        if (asc.join(',') !== desc.slice().reverse().join(',')) bad.push(key + ' を押し直しても逆の順にならない');
        if (buttons[key].getAttribute('data-dir') !== 'asc') bad.push(key + ' の向きの目印が asc でない');
      } else {
        press('bonus');
        press('bonus');
        if (ids(cards(ctx.root)).join(',') !== orderOf('bonus', false)) bad.push('ボーナスを押し直しても低い順にならない');
        press('bonus');
        if (ids(cards(ctx.root)).join(',') !== orderOf('bonus', true)) bad.push('ボーナスの高い順に戻らない');
      }
      if (cards(ctx.root).filter(function (n) { return n.classList.contains('is-picked'); }).length !== markedBefore) bad.push(key + ' で選んだ印が変わった');
      if (q(ctx.root, '[data-total]') !== totalBefore) bad.push(key + ' で合計が変わった');
    });
    if ((ui.game.seniorPicks || []).join(',') !== picksBefore) bad.push('並べ替えで選び方が変わった');
    var lb = list(ctx.root);
    if (lb && lb.scrollTop !== 0) bad.push('並べ替えたあと一覧が一番上にない');
    if (bad.length) return bad.slice(0, 5).join(' / ');
    var worst = Math.max.apply(null, times);
    return { ok: true, detail: times.length + '回、いちばん長い並べ直し ' + worst + 'ms' };
  }, SCREEN);

  // 初めて描く時間（完了条件7）と、ページを開いてからここまでの時間（完了条件8 の報告用。見本の200人を作る時間を含む）
  ui.registerSelfTest('先輩選択：初めて描く時間が500ms以内', function () {
    var stats = ui.seniorsStats;
    if (!stats || typeof stats.firstMs !== 'number') return 'ui.seniorsStats.firstMs がない';
    var load = ui.presets && typeof ui.presets.lastLoadMs === 'number' ? Math.round(ui.presets.lastLoadMs) + 'ms' : 'なし';
    var detail = stats.cards + '枚を ' + Math.round(stats.firstMs) + 'ms で描いた（見本を作る ' + load + '、ページを開いてから ' + Math.round(now()) + 'ms）';
    return { ok: stats.firstMs <= LIMIT_MS, detail: detail };
  }, SCREEN);
})();
