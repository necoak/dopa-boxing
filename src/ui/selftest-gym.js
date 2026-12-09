// ジム選択（gym）だけの自己テスト（T-207）。検査用の1枚（dist/index.test.html）にだけ入る。
// 登録口は src/ui/testapi.js、走らせる仕組みと全画面に共通の項目は src/ui/selftest.js。
// 比べる値は、進行（src/ui/game.js の ui.game.context()）がエンジンから読んだ view と Dopa.config（数をここに書かない）。
// 2回押しの1回目を確かめる項目だけは画面を押す。押したあとは、入力の状態（draft.gym）を戻して描き直す（見本の見た目を変えない。
// 2回目は押さない。押すとジムが決まる）。決めたあとの動き（gymrank・次の局面・戻る）は e2e のテストで確かめる。
(function () {
  'use strict';
  var Dopa = (globalThis.Dopa = globalThis.Dopa || {});
  var ui = Dopa.ui;
  var OPTS = { screen: 'gym' };

  function text(node) {
    return node ? (node.textContent || '').replace(/\s+/g, ' ').trim() : '';
  }

  function game() {
    var g = ui.game && ui.game.context();
    if (!g) throw new Error('進行（ui.game.context()）がありません');
    return g;
  }

  function cards(root) {
    return Array.prototype.slice.call(root.querySelectorAll('.gcard[data-gym]'));
  }

  function choice(v, key) {
    return (v.choices || []).filter(function (c) { return c.key === key; })[0] || null;
  }

  function gymDef(key) {
    return Dopa.config.gyms.filter(function (g) { return g.key === key; })[0] || null;
  }

  // 描き直す（入力の状態を saved に戻してから）
  function redraw(saved) {
    game().draft.gym = saved;
    ui.show('gym', { preset: document.documentElement.getAttribute('data-preset') });
  }

  ui.registerSelfTest('カードが3枚。確認の要るカードはいちばん下でなく、いちばん下が主ボタン（町ジムか、確認の要らないジム）', function (ctx) {
    var v = game().view;
    var got = cards(ctx.root);
    var bad = [];
    if (got.length !== v.choices.length || got.length !== Dopa.config.gymSelect.candidates) bad.push('カードが ' + got.length + '枚（view は ' + v.choices.length + '）');
    if (!got.length) return bad.join(' / ') || 'カードがない';
    var last = got[got.length - 1];
    var lastChoice = choice(v, last.getAttribute('data-gym'));
    var town = v.choices.filter(function (c) { var d = gymDef(c.key); return d && d.always; })[0];
    var want = town && !town.needsConfirm ? town.key : (v.choices.filter(function (c) { return !c.needsConfirm; })[0] || {}).key;
    if (!lastChoice || lastChoice.needsConfirm) bad.push('いちばん下が確認の要るカード（' + last.getAttribute('data-gym') + '）');
    if (last.getAttribute('data-gym') !== want) bad.push('いちばん下が ' + last.getAttribute('data-gym') + '（狙いは ' + want + '）');
    var primary = ctx.root.querySelectorAll('[data-primary]');
    if (primary.length !== 1 || primary[0] !== last) bad.push('主ボタンがいちばん下のカード1つではない');
    if (last.hasAttribute('data-confirm')) bad.push('主ボタンのカードが2回押し');
    // いちばん下のカードより下にボタンがない
    var bottom = last.getBoundingClientRect().bottom;
    Array.prototype.forEach.call(ctx.root.querySelectorAll('button'), function (b) {
      if (b !== last && b.getBoundingClientRect().bottom >= bottom - 1) bad.push('いちばん下のカードと同じ高さか下に「' + text(b).slice(0, 10) + '」');
    });
    // 主ボタンでないカードは view.choices の順
    var restWant = v.choices.map(function (c) { return c.key; }).filter(function (k) { return k !== want; }).join(',');
    var restGot = got.slice(0, -1).map(function (n) { return n.getAttribute('data-gym'); }).join(',');
    if (restGot !== restWant) bad.push('上の2枚の並びが ' + restGot + '（view の順は ' + restWant + '）');
    if (bad.length) return bad.join(' / ');
    return { ok: true, detail: got.map(function (n) { return n.getAttribute('data-gym') + (n.hasAttribute('data-confirm') ? '（2回押し）' : ''); }).join('・') + '、主ボタン ' + want };
  }, OPTS);

  ui.registerSelfTest('カードにジム名・種類・ひとこと。★は view.choices の stars のまま。練習の★がないジムは言葉（回復力次第と倍率／毎期抽選）', function (ctx) {
    var v = game().view;
    var bad = [];
    var words = [];
    cards(ctx.root).forEach(function (node) {
      var c = choice(v, node.getAttribute('data-gym'));
      if (!c) { bad.push('view にないカード ' + node.getAttribute('data-gym')); return; }
      if (text(node.querySelector('.gcard-name')) !== c.name) bad.push(c.key + ' のジム名');
      if (text(node.querySelector('.gcard-kind')) !== c.label) bad.push(c.key + ' の種類');
      if (text(node.querySelector('.gcard-note')) !== c.note) bad.push(c.key + ' のひとこと');
      ui.gymView.STARS.forEach(function (s) {
        var cell = node.querySelector('[data-star="' + s.key + '"]');
        var want = c.stars[s.key];
        if (!cell) { bad.push(c.key + ' に ' + s.label + ' がない'); return; }
        if (text(cell.querySelector('.gcard-star-label')) !== s.label) bad.push(c.key + ' の ' + s.label + ' の見出し');
        var st = cell.querySelector('[data-stars]');
        if (typeof want === 'number') {
          if (!st || st.getAttribute('data-stars') !== String(want) || st.querySelectorAll('.gstar-on').length !== want) bad.push(c.key + ' の ' + s.label + ' が★' + (st ? st.getAttribute('data-stars') : 'なし') + '（view は ' + want + '）');
          return;
        }
        // ★がない：練習だけ。根性ジム（回復力で決まる）は「回復力次第」と trainingRate、出稽古ジム（抽選）は「毎期抽選」
        if (st) bad.push(c.key + ' の ' + s.label + ' に★がある（view は null）');
        var def = gymDef(c.key);
        var w = text(cell.querySelector('[data-words]'));
        if (def && def.trainingByRecovery) {
          if (w !== '回復力次第') bad.push(c.key + ' の練習が「' + w + '」');
          var r = text(cell.querySelector('.gcard-star-rate'));
          if (r.indexOf(ui.parts.rate(c.trainingRate)) < 0) bad.push(c.key + ' の練習倍率が「' + r + '」（view は ' + c.trainingRate + '）');
          words.push(c.label + ' ' + w + ' ' + r);
        } else if (def && def.lottery) {
          if (w !== '毎期抽選') bad.push(c.key + ' の練習が「' + w + '」');
          words.push(c.label + ' ' + w);
        } else {
          bad.push(c.key + ' の練習の★がないのに、言葉の決まりがない');
        }
      });
    });
    if (bad.length) return bad.slice(0, 6).join(' / ');
    return { ok: true, detail: words.length ? words.join('、') : '★だけ（言葉のジムなし）' };
  }, OPTS);

  ui.registerSelfTest('序列のあるジムだけに「目安 エース N%・二番手以上 N%」（view の aceChance・secondChance のまま）', function (ctx) {
    var v = game().view;
    var bad = [];
    var seen = [];
    cards(ctx.root).forEach(function (node) {
      var c = choice(v, node.getAttribute('data-gym'));
      if (!c) return;
      var odds = node.querySelector('.gcard-odds');
      if (c.aceChance === null || c.aceChance === undefined) {
        if (odds) bad.push(c.key + '（序列なし）に目安がある');
        return;
      }
      var ace = text(node.querySelector('.gcard-odds-ace'));
      var second = text(node.querySelector('.gcard-odds-second'));
      if (ace !== 'エース ' + ui.parts.pct(c.aceChance) + '%') bad.push(c.key + ' のエースが「' + ace + '」（view は ' + c.aceChance + '）');
      if (second !== '二番手以上 ' + ui.parts.pct(c.secondChance) + '%') bad.push(c.key + ' の二番手以上が「' + second + '」（view は ' + c.secondChance + '）');
      if (text(odds).indexOf('目安') !== 0) bad.push(c.key + ' に「目安」の言葉がない');
      seen.push(c.label + ' ' + ace + '・' + second);
    });
    if (!seen.length) bad.push('目安を出すジムがない（町ジムは必ず序列がある）');
    if (bad.length) return bad.join(' / ');
    return { ok: true, detail: seen.join('、') };
  }, OPTS);

  ui.registerSelfTest('確認の要るカード（needsConfirm）だけが2回押し。確かめの見た目は1回押したジム（draft.gym）だけ', function (ctx) {
    var g = game();
    var v = g.view;
    var bad = [];
    cards(ctx.root).forEach(function (node) {
      var c = choice(v, node.getAttribute('data-gym'));
      if (!c) return;
      if (!!c.needsConfirm !== node.hasAttribute('data-confirm')) bad.push(c.key + ' の2回押しの目印が' + (c.needsConfirm ? 'ない' : 'ある'));
      if (c.needsConfirm !== !!node.querySelector('.gcard-hint')) bad.push(c.key + ' の2回押しの知らせ');
      var armed = node.hasAttribute('data-armed');
      if (armed !== (g.draft.gym === c.key)) bad.push(c.key + ' の確かめの見た目が' + (armed ? 'ある' : 'ない') + '（draft.gym は ' + g.draft.gym + '）');
      if (armed && text(node.querySelector('.gcard-hint')) !== 'もう一度押すと決定') bad.push(c.key + ' の確かめの言葉が「' + text(node.querySelector('.gcard-hint')) + '」');
    });
    if (ctx.root.querySelectorAll('[data-armed]').length > 1) bad.push('確かめの見た目が2枚以上');
    if (bad.length) return bad.join(' / ');
    return { ok: true, detail: '2回押し ' + (v.choices.filter(function (c) { return c.needsConfirm; }).map(function (c) { return c.key; }).join('・') || 'なし') + '、確かめ ' + (g.draft.gym || 'なし') };
  }, OPTS);

  ui.registerSelfTest('「戻る」がある（seniors へ。1期目の前）', function (ctx) {
    var back = ctx.root.querySelector('.page-head button[data-action="back"]');
    if (!back) return '「戻る」がない';
    if (!game().can({ type: 'back' })) return 'actions に back がない';
    return { ok: true, detail: '戻る' };
  }, OPTS);

  // 2回押しの1回目：押しても局面も状態も変わらず、確かめの見た目になる。確認の要るカードが2枚あれば、ほかを押すと確かめが移る。
  // 確かめたあとは入力の状態を戻して描き直す（2回目は押さない）
  ui.registerSelfTest('2回押しの1回目では決まらず、確かめの見た目になる（ほかの確認の要るカードを押すと移る）', function (ctx) {
    var g = game();
    var saved = g.draft.gym;
    var targets = cards(ctx.root).filter(function (n) { return n.hasAttribute('data-confirm') && !n.hasAttribute('data-armed'); });
    if (!targets.length) return { ok: true, detail: '確かめていない確認の要るカードがない（見ない）' };
    var before = JSON.stringify(g.state());
    var bad = [];
    try {
      targets[0].click();
      if (ui.game.phase() !== 'gym') bad.push('1回目で局面が ' + ui.game.phase() + ' になった');
      else {
        if (JSON.stringify(ui.game.context().state()) !== before) bad.push('1回目で状態が変わった');
        if (!targets[0].hasAttribute('data-armed') || text(targets[0].querySelector('.gcard-hint')) !== 'もう一度押すと決定') bad.push('1回目で確かめの見た目にならない');
        if (ui.game.context().draft.gym !== targets[0].getAttribute('data-gym')) bad.push('1回押したジムが入力の状態にない');
        if (targets[1]) {
          targets[1].click();
          if (ui.game.phase() !== 'gym') bad.push('別のカードの1回目で局面が変わった');
          if (targets[0].hasAttribute('data-armed') || !targets[1].hasAttribute('data-armed')) bad.push('確かめが別のカードに移らない');
          if (text(targets[0].querySelector('.gcard-hint')) === 'もう一度押すと決定') bad.push('外れたカードの言葉が戻らない');
        }
      }
    } finally {
      if (ui.game.phase() === 'gym') redraw(saved);
    }
    if (bad.length) return bad.join(' / ');
    return { ok: true, detail: targets.map(function (n) { return n.getAttribute('data-gym'); }).join('→') + ' で確かめの見た目' };
  }, OPTS);
})();
