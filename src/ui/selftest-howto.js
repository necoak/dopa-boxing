// 遊び方の画面だけの自己テスト（T-217）。検査用の1枚（dist/index.test.html）にだけ入る。
// 登録口は src/ui/testapi.js、走らせる仕組みと全画面に共通の項目は src/ui/selftest.js。
// 画面の値は Dopa.config から取り、数をここに書かない。下のほうの節は基準画像に写らないので、ここで中身を確かめる（完了条件5）。
// 「戻る」を押す項目は、ui.show を一時だけ差し替えて、移らずに行き先だけを見る（スクリーンショットは自己テストのあとに撮る）。
(function () {
  'use strict';
  var Dopa = (globalThis.Dopa = globalThis.Dopa || {});
  var ui = (Dopa.ui = Dopa.ui || {});
  var SCREEN = { screen: 'howto' };

  function text(node) {
    return (node && node.textContent ? node.textContent : '').replace(/\s+/g, ' ').trim();
  }

  function all(root, sel) {
    return Array.prototype.slice.call(root.querySelectorAll(sel));
  }

  function sec(root, key) {
    return root.querySelector('[data-howto="' + key + '"]');
  }

  // 7つの見出しが、企画書17節の言葉と順で、全部ある（完了条件1・5）
  ui.registerSelfTest('遊び方：7つの見出しがそろっている', function (ctx) {
    var T = ui.howtoText;
    if (!T || !T.heads || T.heads.length !== 7) return 'ui.howtoText.heads が7つではありません';
    var want = ['役の表', '倍率の説明', '特殊能力の一覧', '階級の選び方', 'ジムの違い', '怪我', '保存の注意'];
    var got = all(ctx.root, '[data-howto] > h2').map(text);
    if (got.join('|') !== want.join('|')) return '見出しが [' + got.join('・') + ']（求めるのは [' + want.join('・') + ']）';
    var empty = all(ctx.root, '[data-howto]').filter(function (s) { return s.children.length < 2; }).map(function (s) { return s.getAttribute('data-howto'); });
    if (empty.length) return '中身のない節: ' + empty.join('・');
    return { ok: true, detail: got.join('・') };
  }, SCREEN);

  // 役の表：config.reel.tiers の行が、名前の順に全部ある。確率は%（完了条件2）
  ui.registerSelfTest('遊び方：役の表が config と同じ', function (ctx) {
    var tiers = Dopa.config.reel.tiers;
    var rows = all(ctx.root, '[data-reel-table] tbody tr');
    if (rows.length !== tiers.length) return '役の行が ' + rows.length + '個（config は ' + tiers.length + '個）';
    var bad = [];
    rows.forEach(function (tr, i) {
      var cells = all(tr, 'td').map(text);
      var t = tiers[i];
      if (cells[0] !== t.label) bad.push(i + '行目の役「' + cells[0] + '」≠「' + t.label + '」');
      if (cells[1].indexOf('+' + t.growth[0]) !== 0) bad.push(t.label + 'の伸び「' + cells[1] + '」');
      var p = parseFloat(cells[2]);
      if (!/%$/.test(cells[2]) || Math.abs(p - t.prob * 100) > 0.05) bad.push(t.label + 'の確率「' + cells[2] + '」');
    });
    return bad.length ? bad.slice(0, 5).join(' / ') : { ok: true, detail: rows.length + '行' };
  }, SCREEN);

  // 特殊能力の一覧：config.perks の通常・レア・マイナスの名前が全部ある（完了条件2）
  ui.registerSelfTest('遊び方：特殊能力が config と同じ', function (ctx) {
    var perks = Dopa.config.perks;
    var want = [].concat(perks.talents, perks.rare, perks.minus);
    var got = all(sec(ctx.root, 'perk'), '[data-perk]');
    if (got.length !== want.length) return '特殊能力が ' + got.length + '個（config は ' + want.length + '個）';
    var bad = want.filter(function (p, i) {
      var row = got[i];
      return row.getAttribute('data-perk') !== p.key || text(row.querySelector('dt')) !== p.label || text(row.querySelector('dd')) !== p.note;
    }).map(function (p) { return p.label; });
    return bad.length ? '名前か説明が違う: ' + bad.join('・') : { ok: true, detail: want.length + '個' };
  }, SCREEN);

  // 階級・ジム：config の階級と、ジムの★4項目がそろっている（完了条件2）
  ui.registerSelfTest('遊び方：階級とジムの★が config と同じ', function (ctx) {
    var C = Dopa.config;
    var rows = all(ctx.root, '[data-weight-table] tbody tr').map(function (tr) { return text(tr.querySelector('td')); });
    var classes = C.weightClasses.map(function (w) { return w.label; });
    if (rows.join('|') !== classes.join('|')) return '階級が [' + rows.join('・') + ']';
    var bad = [];
    C.gyms.forEach(function (g) {
      var card = sec(ctx.root, 'gym').querySelector('[data-gym="' + g.key + '"]');
      if (!card) { bad.push(g.label + 'がない'); return; }
      Object.keys(g.stars).forEach(function (k) {
        var v = g.stars[k];
        var cell = card.querySelector('[data-star="' + k + '"]');
        if (!cell) { bad.push(g.label + 'の' + k + 'がない'); return; }
        if (typeof v === 'number') {
          var s = cell.querySelector('[data-stars]');
          if (!s || s.getAttribute('data-stars') !== String(v) || s.querySelectorAll('.gym-s.on').length !== v) bad.push(g.label + 'の' + k + 'の★');
        } else if (!text(cell.querySelector('[data-stars-word]'))) {
          bad.push(g.label + 'の' + k + 'の言葉がない');
        }
      });
    });
    return bad.length ? bad.slice(0, 5).join(' / ') : { ok: true, detail: classes.length + '階級・' + C.gyms.length + 'ジム' };
  }, SCREEN);

  // 決まった文：接待・超接待の文（企画書14節）、保存の人数（config.storage.maxBoxers）と入れ替え（企画書12節）
  ui.registerSelfTest('遊び方：モードの文と保存の注意がある', function (ctx) {
    var C = Dopa.config;
    var bad = [];
    var mode = text(ctx.root.querySelector('[data-mode-note]'));
    var want = C.modes[1].label + '・' + C.modes[2].label + 'は王座を獲りやすい代わりに、もらえる経験値が少ない。育ち切ると通常よりやや弱いか同じくらい';
    if (mode !== want) bad.push('モードの文が「' + mode + '」');
    var save = text(ctx.root.querySelector('[data-save-notes]'));
    var max = C.storage.maxBoxers;
    if (save.indexOf('保存は' + max + '人まで') < 0) bad.push('保存の人数（' + max + '人）がない');
    if (save.indexOf('入れ替え') < 0) bad.push('上限のときの入れ替えがない');
    if (save.indexOf('ドクターストップ') < 0) bad.push('ドクターストップは保存されない、がない');
    return bad.length ? bad.join(' / ') : { ok: true, detail: '保存は' + max + '人まで' };
  }, SCREEN);

  // 怪我：軽傷・中傷・重傷の別とドクターストップだけで、具体的な傷病の言い方（config.injury.labels）を出さない（CLAUDE.md）
  ui.registerSelfTest('遊び方：怪我の節に傷病名がない', function (ctx) {
    var I = Dopa.config.injury;
    var all_ = text(ctx.root);
    var shown = Object.keys(I.labels || {}).map(function (k) { return I.labels[k]; }).filter(function (t) { return t && all_.indexOf(t) >= 0; });
    if (shown.length) return '傷病の言い方が出ている: ' + shown.join('・');
    var names = all(sec(ctx.root, 'injury'), '[data-severity] dt').map(text);
    var want = I.severity.map(function (s) { return s.label; });
    if (names.join('|') !== want.join('|')) return '重さが [' + names.join('・') + ']';
    if (text(sec(ctx.root, 'injury')).indexOf('ドクターストップ') < 0) return 'ドクターストップがない';
    return { ok: true, detail: names.join('・') };
  }, SCREEN);

  // 「戻る」：主ボタンで、画面の下に見えたまま（中身の箱だけが動く）。押すと title へ（完了条件3）
  ui.registerSelfTest('遊び方：「戻る」が主ボタンで下に見え、行き先が title', function (ctx) {
    var primary = all(ctx.root, '[data-primary]');
    if (primary.length !== 1) return '主ボタンが ' + primary.length + '個';
    var b = primary[0];
    if (text(b) !== '戻る') return '主ボタンが「' + text(b) + '」';
    var body = ctx.root.querySelector('[data-howto-body]');
    if (!body || !body.classList.contains('scroll')) return '中身の箱（.scroll）がありません';
    var r = b.getBoundingClientRect();
    var vh = window.innerHeight || document.documentElement.clientHeight;
    if (r.bottom > vh + 1 || r.top < 0) return '「戻る」が画面の外（' + Math.round(r.top) + '〜' + Math.round(r.bottom) + '、高さ ' + vh + '）';
    var others = all(ctx.root, 'button').filter(function (x) { return x !== b && x.getBoundingClientRect().bottom > r.top + 1; });
    if (others.length) return '「戻る」より下にボタンがある';
    // 中身を下まで動かしても「戻る」は動かない
    var top0 = r.top;
    var keep = body.scrollTop;
    body.scrollTop = body.scrollHeight;
    var moved = Math.abs(b.getBoundingClientRect().top - top0) > 1;
    var scrolled = body.scrollTop > 0;
    body.scrollTop = keep;
    if (moved) return '中身を動かすと「戻る」も動いた';
    var show = ui.show;
    var calls = [];
    ui.show = function (name) { calls.push(name); };
    try {
      b.click();
    } finally {
      ui.show = show;
    }
    if (calls.length !== 1 || calls[0] !== 'title') return 'ui.show の呼び出しが [' + calls.join(', ') + ']（求めるのは [title]）';
    return { ok: true, detail: '下 ' + Math.round(r.bottom) + '/' + vh + (scrolled ? '・中身が動く' : '・中身は1画面に収まる') };
  }, SCREEN);
})();
