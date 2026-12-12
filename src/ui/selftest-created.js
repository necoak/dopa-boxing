'use strict';
// 選手作成（抽選の結果）の画面だけの自己テスト（T-204）。検査用の1枚（dist/index.test.html）にだけ入る。
// 全画面に共通の項目は src/ui/selftest.js、登録口は src/ui/testapi.js。
// 正は view（Dopa.ui.game.current() の data.view）と config。画面がそれをそのまま出しているかを見る。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  function text(node) {
    return node ? (node.textContent || '').replace(/\s+/g, ' ').trim() : '';
  }

  function findKey(list, key) {
    for (const x of list || []) if (x.key === key) return x;
    return null;
  }

  function viewOf() {
    const data = ui.game.current();
    return data && data.view && data.view.boxer ? data.view : null;
  }

  // 名前・スタイル・身長とリーチ（cm）・適性階級（階級名）
  ui.registerSelfTest('抽選の結果：名前、スタイル、身長とリーチ、適性階級が出ている', function (ctx) {
    const view = viewOf();
    if (!view) return '画面の状態が読めません';
    const b = view.boxer;
    if (text(ctx.root.querySelector('[data-name]')) !== b.name) return '名前が「' + text(ctx.root.querySelector('[data-name]')) + '」（view は「' + b.name + '」）';
    if (text(ctx.root.querySelector('.created-style')) !== b.styleLabel) return 'スタイルが違います';
    if (text(ctx.root.querySelector('[data-height]')) !== b.height + 'cm') return '身長が違います';
    if (text(ctx.root.querySelector('[data-reach]')) !== b.reach + 'cm') return 'リーチが違います';
    const fit = b.fitClasses.map((k) => findKey(Dopa.config.weightClasses, k).label).join('・');
    if (text(ctx.root.querySelector('[data-fit]')) !== fit) return '適性階級が「' + text(ctx.root.querySelector('[data-fit]')) + '」（狙いは「' + fit + '」）';
    return { ok: true, detail: b.name + ' ' + b.styleLabel + ' ' + b.height + 'cm ' + fit };
  }, { screen: 'created' });

  // 7能力の数値とランク、総合
  ui.registerSelfTest('抽選の結果：7能力の数値とランクが view のとおり', function (ctx) {
    const view = viewOf();
    if (!view) return '画面の状態が読めません';
    const rows = ctx.root.querySelectorAll('[data-ability]');
    if (rows.length !== Dopa.config.abilities.length || view.abilities.length !== rows.length) return '能力の行が ' + rows.length + '個';
    for (const a of view.abilities) {
      const row = ctx.root.querySelector('[data-ability="' + a.key + '"]');
      if (!row) return a.label + ' がありません';
      if (text(row.querySelector('.created-ability-name')) !== a.label) return a.key + ' の名前が違います';
      if (text(row.querySelector('[data-value]')) !== String(a.value)) return a.label + ' の数値が違います';
      if (text(row.querySelector('[data-rank]')) !== a.rank) return a.label + ' のランクが違います';
    }
    const total = ctx.root.querySelector('[data-total]');
    if (!total || text(total.querySelector('[data-value]')) !== String(view.total) || text(total.querySelector('[data-rank]')) !== view.totalRank) return '総合が違います';
    return true;
  }, { screen: 'created' });

  // 成長型は出さない（プロテストまで伏せる）。天才型の印は天才型のときだけ
  ui.registerSelfTest('抽選の結果：成長型を出さず、天才型の印は天才型のときだけ', function (ctx) {
    const view = viewOf();
    if (!view) return '画面の状態が読めません';
    if (view.boxer.growthType !== null) return 'view.boxer.growthType が null ではありません（伏せているはず）';
    const all = text(ctx.root);
    if (all.indexOf('成長型') >= 0) return '「成長型」の文字が出ています';
    for (const g of Dopa.config.growthTypes) if (all.indexOf(g.label) >= 0) return '成長型の「' + g.label + '」が出ています';
    const badge = ctx.root.querySelector('[data-genius]');
    if (view.boxer.genius && (!badge || text(badge) !== '天才型')) return '天才型なのに印がありません';
    if (!view.boxer.genius && badge) return '天才型でないのに印があります';
    return { ok: true, detail: view.boxer.genius ? '天才型' : '天才型でない' };
  }, { screen: 'created' });

  // 特殊能力は view の全部が名前と説明つきで出て、マイナス能力は印（data-kind="minus"）で見分けがつく
  ui.registerSelfTest('抽選の結果：特殊能力の名前と説明、マイナス能力の見分け', function (ctx) {
    const view = viewOf();
    if (!view) return '画面の状態が読めません';
    const rows = ctx.root.querySelectorAll('[data-perk]');
    if (rows.length !== view.perks.length) return '特殊能力の行が ' + rows.length + '個（view は ' + view.perks.length + '個）';
    const seen = [];
    for (const p of view.perks) {
      const row = ctx.root.querySelector('[data-perk="' + p.key + '"]');
      if (!row) return p.label + ' がありません';
      if (text(row.querySelector('.created-perk-name')) !== p.label) return p.key + ' の名前が違います';
      if (!p.note) return p.label + ' の説明が view で空です';
      if (text(row.querySelector('[data-note]')) !== p.note) return p.label + ' の説明が view と違います';
      const kindLabel = Dopa.config.perks.kindLabels[p.kind];
      if (!kindLabel || text(row.querySelector('.created-perk-kind')) !== kindLabel) return p.label + ' の種類の名前が config.perks.kindLabels と違います';
      if (row.getAttribute('data-kind') !== p.kind) return p.label + ' の種類の印が違います';
      seen.push(p.label + '（' + p.kind + '）');
    }
    const minus = ctx.root.querySelectorAll('[data-kind="minus"]');
    if (minus.length) {
      const other = ctx.root.querySelector('[data-perk]:not([data-kind="minus"])');
      if (other && getComputedStyle(other).borderColor === getComputedStyle(minus[0]).borderColor) return 'マイナス能力の枠の色がほかと同じです';
    }
    return { ok: true, detail: seen.join('、') || 'なし' };
  }, { screen: 'created' });

  // 「次へ」が主ボタンでいちばん下。「戻る」は上の行で主ボタンではない
  ui.registerSelfTest('抽選の結果：次へが主ボタンでいちばん下、戻るは上の行', function (ctx) {
    const primary = ctx.root.querySelectorAll('[data-primary]');
    if (primary.length !== 1) return '主ボタンが ' + primary.length + '個';
    if (text(primary[0]) !== '次へ') return '主ボタンが「' + text(primary[0]) + '」';
    const top = primary[0].getBoundingClientRect().top;
    const nodes = Array.prototype.slice.call(ctx.root.querySelectorAll('#app *'));
    for (const n of nodes) {
      if (primary[0].contains(n) || n.contains(primary[0])) continue;
      const r = n.getBoundingClientRect();
      if (r.height > 0 && r.bottom > top + 1) return describe(n) + ' が次へより下にあります';
    }
    const back = ctx.root.querySelector('button[data-action="back"]');
    if (!back) return '「戻る」がありません';
    if (back.hasAttribute('data-primary')) return '「戻る」が主ボタンになっています';
    if (back.getBoundingClientRect().bottom > ctx.root.querySelector('[data-name]').getBoundingClientRect().top + 1) return '「戻る」が名前より上にありません';
    return true;
  }, { screen: 'created' });

  function describe(n) {
    return n.tagName.toLowerCase() + (n.className && typeof n.className === 'string' ? '.' + n.className.split(/\s+/)[0] : '') + '「' + text(n).slice(0, 12) + '」';
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
