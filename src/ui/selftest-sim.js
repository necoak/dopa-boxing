// ?sim の画面の自己テスト（T-305）。検査用の1枚（dist/index.test.html）にだけ入る。
// 見るもの：人数のボタン（Dopa.ui.sim.COUNTS の3つ、選んでいる1つに aria-pressed）、主ボタン「回す」、
// 回す前は表がなく、回し終えたら表が3つ（モード別・階級別・ジム別）、表の値が Dopa.ui.sim.tables の値と同じ（data-value と文字）、
// 名前が config の label、最初の1画面に見出し・人数のボタン・モード別の表の頭が見える、進み具合が回し終えた形。
// node で同じ設定の Dopa.sim を回した値との突き合わせは tests/build/sim.test.js。
(function () {
  'use strict';
  var Dopa = (globalThis.Dopa = globalThis.Dopa || {});
  var ui = (Dopa.ui = Dopa.ui || {});
  var EPS = 1;

  function all(root, sel) {
    return Array.prototype.slice.call(root.querySelectorAll(sel));
  }

  function text(node) {
    return (node.textContent || '').replace(/\s+/g, ' ').trim();
  }

  ui.registerSelfTest('sim：人数のボタンが3つで、選んでいる1つだけが押された形', function (ctx) {
    var sim = ui.sim;
    var cur = sim.current();
    var buttons = all(ctx.root, '[data-sim-count]');
    var got = buttons.map(function (b) { return Number(b.getAttribute('data-sim-count')); });
    if (got.join(',') !== sim.COUNTS.join(',')) return '人数のボタンが [' + got.join(',') + ']（狙いは [' + sim.COUNTS.join(',') + ']）';
    var pressed = buttons.filter(function (b) { return b.getAttribute('aria-pressed') === 'true'; });
    if (pressed.length !== 1) return '押された形のボタンが ' + pressed.length + '個';
    if (Number(pressed[0].getAttribute('data-sim-count')) !== cur.count) return '押された形が ' + pressed[0].getAttribute('data-sim-count') + '（選んでいるのは ' + cur.count + '）';
    if (!ctx.root.ownerDocument.documentElement.hasAttribute('data-preset') && cur.count !== sim.DEFAULT_COUNT) return '既定の人数が ' + cur.count;
    for (var i = 0; i < buttons.length; i++) {
      if (text(buttons[i]) !== sim.format('count', got[i])) return 'ボタンの文字が「' + text(buttons[i]) + '」';
    }
    return { ok: true, detail: got.join('・') + '、選んでいるのは ' + cur.count };
  }, { screen: 'sim' });

  ui.registerSelfTest('sim：主ボタンが「回す」で、回していないときは押せる', function (ctx) {
    var p = all(ctx.root, '[data-primary]');
    if (p.length !== 1) return '主ボタンが ' + p.length + '個';
    if (p[0].getAttribute('data-action') !== 'run') return 'data-action が ' + p[0].getAttribute('data-action');
    if (text(p[0]) !== '回す') return '主ボタンの文字が「' + text(p[0]) + '」';
    if (p[0].disabled) return '主ボタンが押せない形';
    return true;
  }, { screen: 'sim' });

  ui.registerSelfTest('sim：回す前は表がなく、回し終えたら表が3つ（モード別・階級別・ジム別）', function (ctx) {
    var cur = ui.sim.current();
    var tables = all(ctx.root, '[data-sim-table]').map(function (t) { return t.getAttribute('data-sim-table'); });
    var state = ctx.root.querySelector('.sm').getAttribute('data-sim-state');
    if (state !== cur.status) return '.sm の data-sim-state が ' + state + '（状態は ' + cur.status + '）';
    if (cur.status === 'idle') {
      if (tables.length) return '回す前なのに表がある: ' + tables.join(',');
      if (!ctx.root.querySelector('[data-sim-empty]')) return '表がないことの1行がない';
      return { ok: true, detail: '回す前（表なし）' };
    }
    if (cur.status !== 'done') return '状態が ' + cur.status;
    if (tables.join(',') !== 'mode,weight,gym') return '表が [' + tables.join(',') + ']';
    return { ok: true, detail: tables.join('・') };
  }, { screen: 'sim' });

  ui.registerSelfTest('sim：表の値が Dopa.ui.sim.tables と同じ（data-value と%の文字）', function (ctx) {
    var sim = ui.sim;
    var cur = sim.current();
    if (cur.status !== 'done') return { ok: true, detail: '回す前（表なし）' };
    var t = sim.tables(cur.rowsByMode);
    var bad = [];
    var count = 0;
    ['mode', 'weight', 'gym'].forEach(function (part) {
      var sec = ctx.root.querySelector('[data-sim-table="' + part + '"]');
      var rows = all(sec, '[data-sim-row]');
      var want = t[part].rows;
      var keys = rows.map(function (r) { return r.getAttribute('data-sim-row'); });
      if (keys.join(',') !== want.map(function (r) { return r.key; }).join(',')) bad.push(part + ' の行が [' + keys.join(',') + ']');
      var cols = all(sec, '[data-sim-cols] [data-sim-col]').map(function (c) { return text(c); });
      if (cols.join('|') !== t.columns.map(function (c) { return c.label; }).join('|')) bad.push(part + ' の列の見出しが [' + cols.join('|') + ']');
      want.forEach(function (w, i) {
        var row = rows[i];
        if (!row) return;
        var name = row.querySelector('.sm-name');
        if (!name || text(name) !== w.label) bad.push(part + ':' + w.key + ' の名前が「' + (name ? text(name) : '') + '」（狙いは「' + w.label + '」）');
        [{ key: 'n', kind: 'count' }].concat(t.columns).forEach(function (c) {
          var cell = row.querySelector('[data-sim-cell="' + c.key + '"]');
          count++;
          if (!cell) { bad.push(part + ':' + w.key + ' に ' + c.key + ' がない'); return; }
          if (Number(cell.getAttribute('data-value')) !== w[c.key]) bad.push(part + ':' + w.key + ':' + c.key + ' の data-value が ' + cell.getAttribute('data-value') + '（狙いは ' + w[c.key] + '）');
          if (text(cell) !== sim.format(c.kind, w[c.key])) bad.push(part + ':' + w.key + ':' + c.key + ' の文字が「' + text(cell) + '」');
          if (c.kind === 'rate' && !/^\d{1,3}\.\d%$/.test(text(cell))) bad.push(part + ':' + w.key + ':' + c.key + ' が%の形でない「' + text(cell) + '」');
        });
      });
    });
    // 引退の形の割合（endingRates）
    var e = t.mode.endings;
    var endRows = all(ctx.root, '[data-sim-table="mode"] [data-sim-ending]');
    if (endRows.map(function (r) { return r.getAttribute('data-sim-ending'); }).join(',') !== e.rows.map(function (r) { return r.key; }).join(',')) bad.push('引退の形の行の並びが違う');
    e.rows.forEach(function (w, i) {
      var row = endRows[i];
      if (!row) return;
      if (text(row.querySelector('.sm-end-name')) !== w.label) bad.push('引退の形 ' + w.key + ' の名前が違う');
      e.modes.forEach(function (m) {
        var cell = row.querySelector('[data-sim-cell="' + m.key + '"]');
        count++;
        if (!cell) { bad.push('引退の形 ' + w.key + ' に ' + m.key + ' がない'); return; }
        if (Number(cell.getAttribute('data-value')) !== w.rates[m.key]) bad.push('引退の形 ' + w.key + ':' + m.key + ' の data-value が違う');
        if (text(cell) !== sim.format('rate', w.rates[m.key])) bad.push('引退の形 ' + w.key + ':' + m.key + ' の文字が「' + text(cell) + '」');
      });
    });
    if (bad.length) return bad.slice(0, 5).join(' / ') + (bad.length > 5 ? ' ほか' + (bad.length - 5) + '件' : '');
    return { ok: true, detail: count + 'マス' };
  }, { screen: 'sim' });

  ui.registerSelfTest('sim：名前が config の label（モード・引退の形・階級・ジム）', function (ctx) {
    var C = Dopa.config;
    var cur = ui.sim.current();
    if (cur.status !== 'done') return { ok: true, detail: '回す前（表なし）' };
    var bad = [];
    var modeNames = all(ctx.root, '[data-sim-table="mode"] [data-sim-row] .sm-name').map(text);
    if (modeNames.join(',') !== C.modes.map(function (m) { return m.label; }).join(',')) bad.push('モードの名前が [' + modeNames.join(',') + ']');
    var endCols = all(ctx.root, '[data-sim-endings] .sm-end-col').map(text);
    if (endCols.join(',') !== C.modes.map(function (m) { return m.label; }).join(',')) bad.push('引退の形の列が [' + endCols.join(',') + ']');
    var endNames = all(ctx.root, '[data-sim-ending] .sm-end-name').map(text);
    if (endNames.join(',') !== C.career.endings.map(function (e) { return e.label; }).join(',')) bad.push('引退の形の名前が [' + endNames.join(',') + ']');
    var label = function (list, key) { for (var i = 0; i < list.length; i++) if (list[i].key === key) return list[i].label; return null; };
    all(ctx.root, '[data-sim-table="weight"] [data-sim-row]').forEach(function (r) {
      if (text(r.querySelector('.sm-name')) !== label(C.weightClasses, r.getAttribute('data-sim-row'))) bad.push('階級 ' + r.getAttribute('data-sim-row') + ' の名前が違う');
    });
    all(ctx.root, '[data-sim-table="gym"] [data-sim-row]').forEach(function (r) {
      if (text(r.querySelector('.sm-name')) !== label(C.gyms, r.getAttribute('data-sim-row'))) bad.push('ジム ' + r.getAttribute('data-sim-row') + ' の名前が違う');
    });
    return bad.length ? bad.join(' / ') : true;
  }, { screen: 'sim' });

  ui.registerSelfTest('sim：最初の1画面に見出し・人数のボタン・モード別の表の頭が見える', function (ctx) {
    var cur = ui.sim.current();
    var list = ctx.root.querySelector('[data-sim-list]');
    if (!list) return '表の入れ物（data-sim-list）がない';
    if (!list.classList.contains('scroll')) return '表の入れ物が .scroll でない';
    var lb = list.getBoundingClientRect();
    var bad = [];
    var inView = function (node, name) {
      if (!node) { bad.push(name + ' がない'); return; }
      var r = node.getBoundingClientRect();
      if (r.top < -EPS || r.bottom > window.innerHeight + EPS || r.height <= 0) bad.push(name + ' が表示領域の外（' + Math.round(r.top) + '〜' + Math.round(r.bottom) + '）');
    };
    inView(ctx.root.querySelector('.parts-head-title'), '見出し');
    all(ctx.root, '[data-sim-count]').forEach(function (b) { inView(b, '人数のボタン ' + b.getAttribute('data-sim-count')); });
    inView(ctx.root.querySelector('[data-sim-progress]'), '進み具合');
    if (cur.status === 'done') {
      if (list.scrollTop !== 0) bad.push('表の入れ物が最初から動いている（scrollTop=' + list.scrollTop + '）');
      var sec = ctx.root.querySelector('[data-sim-table="mode"]');
      [sec && sec.querySelector('.sm-head'), sec && sec.querySelector('[data-sim-cols]'), sec && sec.querySelector('[data-sim-row]')].forEach(function (n, i) {
        var name = ['モード別の見出し', 'モード別の列の見出し', 'モード別の1行目'][i];
        if (!n) { bad.push(name + ' がない'); return; }
        var r = n.getBoundingClientRect();
        if (r.top < lb.top - EPS || r.bottom > lb.bottom + EPS) bad.push(name + ' が最初の1画面に見えない（' + Math.round(r.top) + '〜' + Math.round(r.bottom) + '、箱 ' + Math.round(lb.top) + '〜' + Math.round(lb.bottom) + '）');
      });
    }
    return bad.length ? bad.join(' / ') : { ok: true, detail: '表の箱 ' + Math.round(lb.top) + '〜' + Math.round(lb.bottom) };
  }, { screen: 'sim' });

  ui.registerSelfTest('sim：進み具合が状態と合う（回し終えた見本は各 PRESET_COUNT 人、シードは SEED0 から）', function (ctx) {
    var sim = ui.sim;
    var cur = sim.current();
    var p = ctx.root.querySelector('[data-sim-progress]');
    if (!p) return '進み具合（data-sim-progress）がない';
    var done = Number(p.getAttribute('data-sim-done'));
    var total = Number(p.getAttribute('data-sim-total'));
    if (done !== cur.done || total !== cur.total) return '進み具合の目印が ' + done + '/' + total + '（状態は ' + cur.done + '/' + cur.total + '）';
    if (cur.status === 'idle') return done === 0 && total === 0 ? { ok: true, detail: '回す前' } : '回す前なのに ' + done + '/' + total;
    if (done !== total) return '回し終えたのに ' + done + '/' + total;
    var bad = [];
    var preset = ctx.root.ownerDocument.documentElement.getAttribute('data-preset');
    Dopa.config.modes.forEach(function (m) {
      var rows = cur.rowsByMode[m.key] || [];
      if (rows.length !== cur.n) bad.push(m.key + ' が ' + rows.length + '人');
      if (preset === 'done' && rows.length !== sim.PRESET_COUNT) bad.push(m.key + ' が見本の人数でない');
      for (var i = 0; i < rows.length; i++) {
        if (rows[i].seed !== sim.SEED0 + i || rows[i].mode !== m.key || rows[i].policy !== sim.POLICY) { bad.push(m.key + ' の ' + i + '人目の seed・mode・policy が違う'); break; }
      }
    });
    return bad.length ? bad.join(' / ') : { ok: true, detail: done + '/' + total + '（各' + cur.n + '人）' };
  }, { screen: 'sim' });
  // 説明の文の折れ（T-410。持ち越しの3・15 (1)）：説明の1行・表がないことの1行・引退の形の名前が折れない箱（Dopa.ui.parts.phrases）、
  // 王座の列の見出しが切れ目の箱（.sm-col-part）に分かれ、箱が箱の中で2行に折れていない（1行の幅より長い箱は除く。WebKit・幅320でも）
  ui.registerSelfTest('sim：説明の文と引退の形の名前が折れない箱に分かれ、箱の中で折れていない', function (ctx) {
    var root = ctx.root;
    var texts = all(root, '.sm-lead, [data-sim-empty], .sm-end-name, .sm-end-title');
    if (!texts.length) return '説明の文が見つかりません';
    for (var i = 0; i < texts.length; i++) {
      var ph = texts[i].querySelector('.phrases');
      if (!ph || ph.textContent !== texts[i].textContent) return '折れない箱になっていない文：' + text(texts[i]);
    }
    var parts = all(root, '.sm-col-part');
    var bad = [];
    for (var j = 0; j < parts.length; j++) {
      var cs = getComputedStyle(parts[j]);
      var line = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.25;
      if (cs.display !== 'inline-block') bad.push('列の見出しの箱「' + text(parts[j]) + '」の display が ' + cs.display);
      else if (parts[j].getBoundingClientRect().height > line * 1.5 + 1) bad.push('列の見出しの箱「' + text(parts[j]) + '」が折れた');
    }
    var cols = all(root, '[data-sim-col="pacificRate"]');
    for (var k = 0; k < cols.length; k++) if (!cols[k].querySelector('.sm-col-part')) bad.push('王座の列の見出しに切れ目の箱がない：' + text(cols[k]));
    var r = ui.phraseProblems(root);
    bad = bad.concat(r.bad);
    if (bad.length) return bad.slice(0, 5).join(' / ') + (bad.length > 5 ? ' ほか' + (bad.length - 5) + '件' : '');
    return { ok: true, detail: '文' + texts.length + '・箱' + r.boxes + '（1行より長い箱 ' + r.long + '）・列の見出しの箱' + parts.length };
  }, { screen: 'sim' });

  // 回す前の進み具合の棒が「まだ回していない」と分かる形（T-410。持ち越しの15 (3)）：回す前は棒の溝が点線の模様（背景の画像）で、
  // 伸びる部分の幅が0。回し終えたあとは模様がない
  ui.registerSelfTest('sim：回す前の進み具合の棒が、まだ回していない形', function (ctx) {
    var cur = ui.sim.current();
    var bar = ctx.root.querySelector('.sm-bar');
    var fill = ctx.root.querySelector('.sm-bar-fill');
    if (!bar || !fill) return '進み具合の棒がありません';
    var img = getComputedStyle(bar).backgroundImage;
    if (cur.status === 'idle') {
      if (!img || img === 'none') return '回す前なのに棒の溝に模様がありません';
      if (fill.getBoundingClientRect().width > 0.5) return '回す前なのに棒が伸びています';
      return { ok: true, detail: '回す前（点線の溝）' };
    }
    if (img && img !== 'none') return cur.status + ' なのに棒の溝が回す前の模様のまま';
    return { ok: true, detail: cur.status };
  }, { screen: 'sim' });
})();
