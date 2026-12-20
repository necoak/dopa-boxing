'use strict';
// 遊び方の画面だけの自己テスト（T-217）。検査用の1枚（dist/index.test.html）にだけ入る。
// 全画面に共通の項目は src/ui/selftest.js、登録口は src/ui/testapi.js。
// 下のほうの節は最初の1画面に入らず基準画像に写らないので、7つの節が全部あること、表の数が config のままであることをここで見る。
// 数の書き方（%・倍率・伸びの幅）は、画面（Dopa.ui.howto.model）とは別に、ここで config の値から書く（同じ書き方どうしで比べない）。
// 「戻る」→ タイトルの【動き】と二重押しは、押して確かめるので e2e（tests/e2e/）が見る。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  // 傷病の言い方の決まった語（T-505。T-509 の下ごしらえ。D-135 (4)）：config.injury.labels に頼らずに見る語。
  // もとの config.injury.labels の3つの言い方と、骨と打ち身と胸の骨の3語（tests/build/howto.test.js の INJURY_WORDS と同じ6語）。
  // 自己テストは検査用の1枚（dist/index.test.html）に入り、tools/check.mjs の傷病名の検査がかかるので、文字コード（\u）で書く
  // （tools/check.mjs の INJURY_NAMES の上のコメントと同じ決まり）
  const INJURY_WORDS = [
    '\u30ab\u30c3\u30c8\u30fb\u6253\u64b2',
    '\u62f3\u30fb\u808b\u9aa8\u306e\u9aa8\u6298',
    '\u76ee\u30fb\u982d\u90e8\u306e\u602a\u6211',
    '\u9aa8\u6298',
    '\u6253\u64b2',
    '\u808b\u9aa8',
  ];

  function text(node) {
    return node ? (node.textContent || '').replace(/\s+/g, ' ').trim() : '';
  }

  function findKey(list, key) {
    for (const x of list || []) if (x.key === key) return x;
    return null;
  }

  function percent(rate) {
    return Math.round(rate * 1000) / 10 + '%';
  }

  function rowsOf(root, table) {
    return Array.prototype.slice.call(root.querySelectorAll('[data-table="' + table + '"] [data-row]'));
  }

  function cells(row) {
    return Array.prototype.slice.call(row.querySelectorAll('[data-cell]')).map(text);
  }

  // 7つの節（企画書17節「画面一覧」の遊び方の順）。見出しの文は企画書の言い方。怪我の節は、重さの言い方（config）を添えた見出し
  ui.registerSelfTest('遊び方：7つの見出しが全部ある（企画書17節の順）', function (ctx) {
    const C = Dopa.config;
    const stop = C.injury.severity.find((s) => s.retire);
    const want = [
      ['roles', (t) => t === '役の表'],
      ['rates', (t) => t === '倍率の説明'],
      ['perks', (t) => t === '特殊能力の一覧'],
      ['weight', (t) => t === '階級の選び方'],
      ['gyms', (t) => t === 'ジムの違い'],
      ['injury', (t) => t === '怪我と' + stop.label],
      ['save', (t) => t === '保存の注意'],
    ];
    const secs = Array.prototype.slice.call(ctx.root.querySelectorAll('.hw-list [data-section]'));
    if (secs.length !== want.length) return '節が ' + secs.length + '個（' + want.length + '個のはず）';
    const heads = [];
    for (let i = 0; i < want.length; i++) {
      const key = secs[i].getAttribute('data-section');
      const head = text(secs[i].querySelector('[data-heading-text]'));
      if (key !== want[i][0]) return (i + 1) + '番目の節が ' + key + '（' + want[i][0] + ' のはず）';
      if (!want[i][1](head)) return (i + 1) + '番目の見出しが「' + head + '」';
      if (secs[i].children.length < 2) return '「' + head + '」の中身がありません';
      heads.push(head);
    }
    return { ok: true, detail: heads.join('・') };
  }, { screen: 'howto' });

  // 役の表：役の名前・伸び・確率（通常）が config.reel.tiers のまま
  ui.registerSelfTest('遊び方：役の表が config のまま（名前・伸び・確率）', function (ctx) {
    const tiers = Dopa.config.reel.tiers;
    const rows = rowsOf(ctx.root, 'roles');
    if (rows.length !== tiers.length) return '役の行が ' + rows.length + '個（' + tiers.length + '個のはず）';
    for (let i = 0; i < tiers.length; i++) {
      const t = tiers[i];
      const growth = '+' + t.growth[0] + (t.growth[1] !== t.growth[0] ? '〜' + t.growth[1] : '');
      const want = [t.label, growth, percent(t.prob)];
      const got = cells(rows[i]);
      if (rows[i].getAttribute('data-row') !== t.key || got.join('|') !== want.join('|')) return '役の行が「' + got.join('・') + '」（' + want.join('・') + ' のはず）';
    }
    return { ok: true, detail: tiers.map((t) => t.label).join('・') };
  }, { screen: 'howto' });

  // 倍率の説明：行の名前と並びが config.growthParts と config.growthExtras。接待・超接待の文（企画書14節）と能力の上限
  ui.registerSelfTest('遊び方：倍率の行が config のまま、接待・超接待の文がある', function (ctx) {
    const C = Dopa.config;
    const want = C.growthParts.map((p) => p.label).concat(C.growthExtras.map((x) => x.label));
    const got = rowsOf(ctx.root, 'rates').map((r) => cells(r)[0]);
    if (got.join('|') !== want.join('|')) return '倍率の行が「' + got.join('・') + '」';
    for (const x of C.growthExtras) {
      const row = ctx.root.querySelector('[data-table="rates"] [data-row="' + x.key + '"]');
      if (!row || cells(row)[1].indexOf(x.effect) !== 0) return x.label + 'の行に「' + x.effect + '」がありません';
    }
    for (const m of C.modes) {
      const row = ctx.root.querySelector('[data-table="rates"] [data-row="mode"]');
      if (!row || cells(row)[1].indexOf(m.label + '×' + m.growthRate) < 0) return 'モードの行に「' + m.label + '×' + m.growthRate + '」がありません';
    }
    const easy = C.modes.slice(1).map((m) => m.label).join('・');
    const sentence = easy + 'は王座を獲りやすい代わりに、育つ選手は小粒になる';
    const key = ctx.root.querySelector('[data-section="rates"] [data-text="key"]');
    if (!key || text(key).indexOf(sentence) !== 0) return '企画書14節の文がありません：' + text(key);
    for (const m of C.modes) if (text(key).indexOf(m.label + m.abilityCap) < 0) return '能力の上限「' + m.label + m.abilityCap + '」がありません';
    return { ok: true, detail: want.length + '行・' + text(key) };
  }, { screen: 'howto' });

  // 特殊能力の一覧：種類ごと（config.perks.kindLabels）に、名前と説明が config.perks のまま。持てる数
  ui.registerSelfTest('遊び方：特殊能力の一覧が config のまま（種類・名前・説明）', function (ctx) {
    const P = Dopa.config.perks;
    const groups = [['talent', P.talents], ['rare', P.rare], ['minus', P.minus]];
    let n = 0;
    for (const [kind, list] of groups) {
      const g = ctx.root.querySelector('[data-perk-group="' + kind + '"]');
      if (!g) return P.kindLabels[kind] + 'の組がありません';
      if (text(g.querySelector('h3')).indexOf(P.kindLabels[kind]) !== 0) return '組の見出しが「' + text(g.querySelector('h3')) + '」';
      const items = Array.prototype.slice.call(g.querySelectorAll('[data-perk]'));
      if (items.length !== list.length) return P.kindLabels[kind] + 'が ' + items.length + '個（' + list.length + '個のはず）';
      for (let i = 0; i < list.length; i++) {
        const name = text(items[i].querySelector('[data-perk-name]'));
        const note = text(items[i].querySelector('[data-perk-note]'));
        if (items[i].getAttribute('data-perk') !== list[i].key || name !== list[i].label || note !== (list[i].note || '')) return '特殊能力の行が「' + name + '：' + note + '」';
        if (!note) return name + 'の説明がありません';
        n++;
      }
    }
    const lead = text(ctx.root.querySelector('[data-section="perks"] .hw-text'));
    if (lead.indexOf(P.max + 'つまで') < 0) return '持てる数（' + P.max + '）がありません';
    return { ok: true, detail: n + '個' };
  }, { screen: 'howto' });

  // 階級・ジム・怪我の表が config のまま。傷病名（config.injury.labels）と内部の点数の言葉は出さない（D-053・D-066・K9）
  ui.registerSelfTest('遊び方：階級・ジム・怪我が config のまま、傷病名と内部の点数の言葉がない', function (ctx) {
    const C = Dopa.config;
    const root = ctx.root;
    const weights = Array.prototype.slice.call(root.querySelectorAll('[data-weight]'));
    if (weights.map((w) => w.getAttribute('data-weight')).join('|') !== C.weightClasses.map((w) => w.key).join('|')) return '階級の行が config の並びと違います';
    for (let i = 0; i < weights.length; i++) {
      const w = C.weightClasses[i];
      if (text(weights[i].querySelector('.wc-label')) !== w.label || text(weights[i].querySelector('[data-kg]')) !== w.limitKg + 'kg') return '階級の行が「' + text(weights[i]) + '」';
      for (const m of C.weightClassTraits) {
        const meter = weights[i].querySelector('[data-meter="' + m.key + '"]');
        if (!meter || meter.getAttribute('data-value') !== String(w[m.key])) return w.label + 'の' + m.label + 'が config と違います';
      }
    }
    const gyms = Array.prototype.slice.call(root.querySelectorAll('[data-gym]'));
    if (gyms.length !== C.gyms.length) return 'ジムが ' + gyms.length + '個';
    for (let i = 0; i < gyms.length; i++) {
      const g = C.gyms[i];
      if (gyms[i].getAttribute('data-gym') !== g.key || text(gyms[i].querySelector('.hw-gym-name')) !== g.label) return 'ジムの行が「' + text(gyms[i]) + '」';
      for (const s of C.gymStars) {
        const cell = gyms[i].querySelector('[data-star="' + s.key + '"]');
        const n = g.stars[s.key];
        if (!cell) return g.label + 'の' + s.label + 'がありません';
        if (n === null ? text(cell.querySelector('[data-star-word]')) !== g.trainingNote : cell.querySelector('[data-star-count]').getAttribute('data-star-count') !== String(n)) return g.label + 'の' + s.label + 'の★が config と違います';
      }
      if (text(gyms[i].querySelector('[data-gym-note]')) !== g.note) return g.label + 'のひとことが config と違います';
    }
    const sev = rowsOf(root, 'injury');
    if (sev.length !== C.injury.severity.length) return '怪我の重さの行が ' + sev.length + '個';
    for (let i = 0; i < sev.length; i++) {
      const s = C.injury.severity[i];
      const got = cells(sev[i]);
      if (got[0] !== s.label || got[1] !== percent(s.rate) || !got[2]) return '怪我の重さの行が「' + got.join('・') + '」';
    }
    const all = text(root);
    const labels = C.injury.labels || {};
    for (const k of Object.keys(labels)) if (labels[k] && all.indexOf(labels[k]) >= 0) return '傷病の言い方「' + labels[k] + '」が出ています';
    for (const w of INJURY_WORDS) if (all.indexOf(w) >= 0) return '傷病の言い方「' + w + '」が出ています';
    for (const w of ['ライン', '試合力', '評価']) if (all.indexOf(w) >= 0) return '「' + w + '」が出ています';
    const save = text(root.querySelector('[data-section="save"]'));
    if (save.indexOf(C.storage.maxBoxers + '人まで') < 0) return '保存の上限（' + C.storage.maxBoxers + '人）がありません';
    return { ok: true, detail: '階級' + weights.length + '・ジム' + gyms.length + '・重さ' + sev.length };
  }, { screen: 'howto' });

  // 「戻る」が主ボタンで、中だけが動く一覧（.scroll）の外、画面の下に見えている（K1〜K10・企画書 V1）
  ui.registerSelfTest('遊び方：「戻る」が一覧の外のいちばん下にある主ボタン', function (ctx) {
    const root = ctx.root;
    const primary = root.querySelectorAll('[data-primary]');
    if (primary.length !== 1) return '主ボタンが ' + primary.length + '個';
    const p = primary[0];
    if (text(p) !== '戻る' || p.getAttribute('data-action') !== 'title') return '主ボタンが「' + text(p) + '」';
    if (p.closest('.scroll')) return '主ボタンが中で動く一覧の中にあります';
    const list = root.querySelector('.hw-list.scroll');
    if (!list) return '中で動く一覧（.hw-list.scroll）がありません';
    const r = p.getBoundingClientRect();
    if (r.bottom > window.innerHeight + 1 || r.top < list.getBoundingClientRect().bottom - 1) return '主ボタンが一覧の下に見えていません（' + Math.round(r.top) + '〜' + Math.round(r.bottom) + '）';
    if (getComputedStyle(list).overflowY === 'visible') return '一覧が中で動きません（overflow-y: visible）';
    return { ok: true, detail: '一覧の高さ ' + Math.round(list.getBoundingClientRect().height) + 'px・中身 ' + list.scrollHeight + 'px' };
  }, { screen: 'howto' });
  // 説明の文の折れ（T-410。持ち越しの3）：地の文と表の中の文が折れない箱（Dopa.ui.parts.phrases）に分かれ、箱をつなぐと文のまま、
  // 箱（読点・句点の区切りと語のまとまりの小箱）が箱の中で2行に折れていない（1行の幅より長い箱は除く。WebKit・幅320でも）
  ui.registerSelfTest('遊び方：説明の文が折れない箱に分かれ、箱の中で折れていない', function (ctx) {
    var root = ctx.root;
    var texts = Array.prototype.slice.call(root.querySelectorAll('.hw-text, .hw-table-rates .hw-td-1, .hw-table-injury .hw-td-2, [data-perk-note], [data-gym-note]'));
    if (!texts.length) return '説明の文が見つかりません';
    for (var i = 0; i < texts.length; i++) {
      var ph = texts[i].querySelector('.phrases');
      if (!ph) return '折れない箱になっていない文：' + text(texts[i]).slice(0, 20);
      if (ph.textContent !== texts[i].textContent) return '箱をつなぐと文と違います：' + text(texts[i]).slice(0, 20);
    }
    var r = ui.phraseProblems(root);
    if (r.bad.length) return r.bad.slice(0, 5).join(' / ') + (r.bad.length > 5 ? ' ほか' + (r.bad.length - 5) + '件' : '');
    return { ok: true, detail: '文' + texts.length + '・箱' + r.boxes + '（1行より長い箱 ' + r.long + '）' };
  }, { screen: 'howto' });

  // 怪我の表の見出しが3列（重さ・確率・効き方）で、中身の3つと同じ列にそろう（T-410。持ち越しの5）
  ui.registerSelfTest('遊び方：怪我の表の見出しが3列で、中身と同じ列にそろう', function (ctx) {
    var table = ctx.root.querySelector('[data-table="injury"]');
    if (!table) return '怪我の表がありません';
    var heads = Array.prototype.slice.call(table.querySelectorAll('[role="columnheader"]'));
    var got = heads.map(text);
    if (got.join('|') !== '重さ|確率|効き方') return '見出しが「' + got.join('・') + '」';
    var rows = rowsOf(ctx.root, 'injury');
    for (var i = 0; i < rows.length; i++) {
      var cs = Array.prototype.slice.call(rows[i].querySelectorAll('[data-cell]'));
      if (cs.length !== heads.length) return rows[i].getAttribute('data-row') + 'の中身が ' + cs.length + 'つ';
      for (var k = 0; k < heads.length; k++) {
        var h = heads[k].getBoundingClientRect();
        var c = cs[k].getBoundingClientRect();
        if (Math.abs(h.left - c.left) > 1 || Math.abs(h.right - c.right) > 1) return got[k] + 'の列が見出しと中身でずれています（' + Math.round(h.left) + '〜' + Math.round(h.right) + ' と ' + Math.round(c.left) + '〜' + Math.round(c.right) + '）';
        if (Math.abs(c.top - cs[0].getBoundingClientRect().top) > 1) return rows[i].getAttribute('data-row') + 'の' + got[k] + 'が行の1段目にありません';
      }
    }
    return { ok: true, detail: got.join('・') + '・' + rows.length + '行' };
  }, { screen: 'howto' });
})(typeof globalThis !== 'undefined' ? globalThis : this);
