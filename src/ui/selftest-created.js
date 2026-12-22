'use strict';
// 選手作成（抽選の結果）の画面だけの自己テスト（T-204）。検査用の1枚（dist/index.test.html）にだけ入る。
// 全画面に共通の項目は src/ui/selftest.js、登録口は src/ui/testapi.js。
// 正は view（Dopa.ui.game.current() の data.view）と config。画面がそれをそのまま出しているかを見る。
// T-408 で抽選の演出の段（draft.fx・data-fx）の項目を足した。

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

  // 伸びしろ（M6 の T-612。企画書3節「素質の天井」。docs/api.md 7節 M6-2 の E41）：7能力それぞれに、いまのランクの札の右へ
  // 伸びしろの札（view.abilities[].ceilingRank の字。天井に着いた能力は config.ceilings.maxLabel）。数（ceiling）は出さない（札の字は
  // 伸びしろの段の字〔config.ceilings.rankSteps の字と、config.ranks のうち min がその最後の min より小さいもの。D-158 (1)〕か MAX だけ）。札はランクの札と同じ行の高さに並び、ランクの札の右にくっついている。総合には伸びしろの札がない。
  // 凡例（ランク・伸びしろ）が能力の欄の中にある
  ui.registerSelfTest('抽選の結果：7能力の伸びしろが view の ceilingRank のとおりで、数は出さない（T-612）', function (ctx) {
    const view = viewOf();
    if (!view) return '画面の状態が読めません';
    const ce = Dopa.config.ceilings;
    const steps = ce.rankSteps;
    const letters = steps.map((s) => s.rank).concat(Dopa.config.ranks.filter((r) => r.min < steps[steps.length - 1].min).map((r) => r.rank));
    const seen = [];
    for (const a of view.abilities) {
      if (letters.indexOf(a.ceilingRank) < 0) return a.label + ' の view.abilities[].ceilingRank が ' + a.ceilingRank + '（伸びしろの段の字ではない）';
      const row = ctx.root.querySelector('[data-ability="' + a.key + '"]');
      const ceil = row && row.querySelector('[data-ceil]');
      if (!ceil) return a.label + ' に伸びしろの札がありません';
      const want = a.atCeiling ? ce.maxLabel : a.ceilingRank;
      if (text(ceil) !== want || ceil.getAttribute('data-ceil') !== want) return a.label + ' の伸びしろが「' + text(ceil) + '」（view は ' + want + '）';
      if (ceil.hasAttribute('data-max') !== !!a.atCeiling) return a.label + ' の MAX の印が違います';
      if (typeof a.ceiling === 'number' && text(row).indexOf(String(a.ceiling)) >= 0 && String(a.ceiling) !== String(a.value)) return a.label + ' の行に天井の数 ' + a.ceiling + ' が出ています';
      const rk = row.querySelector('[data-rank]').getBoundingClientRect();
      const cb = ceil.getBoundingClientRect();
      if (Math.abs(cb.left - rk.right) > 1 || Math.abs(cb.top - rk.top) > 1 || Math.abs(cb.bottom - rk.bottom) > 1) return a.label + ' の伸びしろの札がランクの札の右にくっついていません';
      seen.push(a.label + want);
    }
    if (ctx.root.querySelector('[data-total] [data-ceil]')) return '総合に伸びしろの札があります';
    const legend = ctx.root.querySelector('.created-abilities [data-legend]');
    if (!legend || text(legend).indexOf('ランク') < 0 || text(legend).indexOf(ce.label) < 0) return '札の見方（ランク・伸びしろ）がありません';
    return { ok: true, detail: seen.join(' ') };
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

  // 抽選の演出の段（T-408。F1・F3）：draft.fx の見本は data-fx が段の名前のまま立ち（動かない）、段 draw は出ている項目の数が step
  // （DOM の順に前から）。まだの項目も場所は取ってある（高さがある）。段 genius は全部の項目と天才型の札が出て、金色の重ねがある。
  // draft.fx のない見本と既定の状態には data-fx も演出の途中の目印もない。進行が描いた画面（live）は時間で段が進むので、
  // data-fx の値が段の名前のどれかであることだけを見る
  const FX_MARKS = '[data-fx-pending], [data-fx-new], [data-fx-scene]';
  ui.registerSelfTest('抽選の結果：演出の段（data-fx）が draft.fx のまま、出ている項目の数が step（T-408）', function (ctx) {
    const data = ui.game.current();
    if (!data || !data.view || !data.view.boxer) return '画面の状態が読めません';
    const wrap = ctx.root.querySelector('.created');
    if (!wrap) return '画面の入れ物がありません';
    const fx = data.draft && data.draft.fx;
    const stage = wrap.getAttribute('data-fx');
    const items = Array.prototype.slice.call(ctx.root.querySelectorAll('[data-draw-item]'));
    if (!fx) {
      if (ui.game.live(data)) {
        if (stage !== null && ['draw', 'genius'].indexOf(stage) < 0) return 'data-fx が知らない段 ' + stage;
        return { ok: true, detail: '進行が描いた画面（段 ' + (stage || 'なし') + '）' };
      }
      if (stage !== null) return 'draft.fx のない見本に data-fx="' + stage + '" があります';
      if (wrap.hasAttribute('data-fx-live') || wrap.hasAttribute('style')) return 'draft.fx のない見本が動いています（data-fx-live・style）';
      if (ctx.root.querySelector(FX_MARKS)) return 'draft.fx のない見本に演出の途中の目印があります';
      return { ok: true, detail: '演出なし（項目 ' + items.length + '個）' };
    }
    if (stage !== fx.stage) return 'data-fx が ' + stage + '（draft.fx.stage は ' + fx.stage + '）';
    if (wrap.hasAttribute('data-fx-live')) return '見本なのに動いています';
    const want = fx.stage === 'draw' ? Math.max(0, Math.min(items.length, Number(fx.step) || 0)) : items.length;
    const shown = items.filter((n) => !n.hasAttribute('data-fx-pending'));
    if (shown.length !== want) return '出ている項目が ' + shown.length + '個（step は ' + fx.step + '）';
    for (let i = 0; i < items.length; i++) {
      if (items[i].hasAttribute('data-fx-pending') !== (i >= want)) return (i + 1) + '番目の項目の出方が順になっていません';
      if (!(items[i].getBoundingClientRect().height > 0)) return (i + 1) + '番目の項目の場所が取ってありません';
    }
    const badge = ctx.root.querySelector('[data-genius]');
    const gold = ctx.root.querySelector('[data-fx-scene="genius"]');
    if (fx.stage === 'draw') {
      if (want > 0 && ctx.root.querySelectorAll('[data-fx-new]').length !== 1) return 'いちばん新しい項目の目印（data-fx-new）が1つではありません';
      if (want > 0 && !items[want - 1].hasAttribute('data-fx-new')) return 'いちばん新しい項目の目印が最後に出た項目にありません';
      if (badge && !badge.hasAttribute('data-fx-pending')) return '段 draw で天才型の札が出ています';
      if (gold) return '段 draw に金色の重ねがあります';
      // まだの項目の値は伏せてある（文字が透明）
      for (const n of items.slice(want)) {
        for (const v of n.querySelectorAll('[data-draw-value]')) {
          if (getComputedStyle(v).color !== 'rgba(0, 0, 0, 0)' && getComputedStyle(n).visibility !== 'hidden') return 'まだの項目の値が見えています: ' + text(v);
        }
      }
      return { ok: true, detail: '段 draw：' + want + '/' + items.length + '個' };
    }
    if (fx.stage === 'genius') {
      if (!data.view.boxer.genius) return '天才型でないのに段 genius です';
      if (!badge || badge.hasAttribute('data-fx-pending')) return '天才型の札が出ていません';
      if (!gold) return '金色の重ねがありません';
      if (ctx.root.querySelector('[data-fx-new]')) return '段 genius に新しい項目の目印があります';
      return { ok: true, detail: '段 genius：項目 ' + items.length + '個と天才型の札' };
    }
    return '知らない段 ' + fx.stage;
  }, { screen: 'created' });

  // 天才型の金の星の置き場所（T-415。T-408 の qa の気づき。D-124 (2)）：段 genius の重ねの星（[data-fx-star]）が1つ以上あり、
  // どの星の箱も、名前の字の箱（文字そのものの外枠。Range で測る）・「天才型」の札の箱・スタイルの字の箱と重ならず、名前の枠の内側
  // （縁の線の内側）にある。名前の長さによらない（?name=long の8文字の名前でも同じ項目）。段 genius でない画面は星がないことだけを見る
  function textRect(node) {
    const range = document.createRange();
    range.selectNodeContents(node);
    const r = range.getBoundingClientRect();
    return r.width > 0 && r.height > 0 ? r : node.getBoundingClientRect();
  }
  function overlap(a, b) {
    return a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
  }
  const px = (r) => Math.round(r.left) + ',' + Math.round(r.top) + '〜' + Math.round(r.right) + ',' + Math.round(r.bottom);
  ui.registerSelfTest('抽選の結果：天才型の金の星が名前の字・札・スタイルにかからず、名前の枠の内側にある（T-415）', function (ctx) {
    const wrap = ctx.root.querySelector('.created');
    if (!wrap) return '画面の入れ物がありません';
    const stars = Array.prototype.slice.call(ctx.root.querySelectorAll('[data-fx-star]'));
    if (wrap.getAttribute('data-fx') !== 'genius') return stars.length ? '段 genius でないのに星があります' : { ok: true, detail: '段 genius でない（星なし）' };
    if (!stars.length) return '段 genius なのに星がありません';
    const profile = ctx.root.querySelector('.created-profile');
    const nameNode = profile && profile.querySelector('[data-name]');
    const badgeNode = profile && profile.querySelector('[data-genius]');
    const styleNode = profile && profile.querySelector('[data-style]');
    if (!nameNode || !badgeNode || !styleNode) return '名前・天才型の札・スタイルのどれかがありません';
    const p = profile.getBoundingClientRect();
    const inner = { left: p.left + profile.clientLeft, top: p.top + profile.clientTop, right: p.left + profile.clientLeft + profile.clientWidth, bottom: p.top + profile.clientTop + profile.clientHeight };
    const avoid = [
      { what: '名前の字', r: textRect(nameNode) },
      { what: '天才型の札', r: badgeNode.getBoundingClientRect() },
      { what: 'スタイルの字', r: textRect(styleNode) },
    ];
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i].getBoundingClientRect();
      const who = (i + 1) + 'つ目の星（' + px(s) + '）';
      if (!(s.width > 0 && s.height > 0)) return who + 'の大きさが0です';
      for (const a of avoid) if (overlap(s, a.r)) return who + 'が' + a.what + '（' + px(a.r) + '）にかかっています';
      if (s.left < inner.left - 0.5 || s.top < inner.top - 0.5 || s.right > inner.right + 0.5 || s.bottom > inner.bottom + 0.5) return who + 'が名前の枠の内側（' + px(inner) + '）からはみ出しています';
      for (let j = 0; j < i; j++) if (overlap(s, stars[j].getBoundingClientRect())) return who + 'が ' + (j + 1) + 'つ目の星と重なっています';
    }
    return { ok: true, detail: '星 ' + stars.length + 'つ（名前「' + text(nameNode) + '」）' };
  }, { screen: 'created' });

  function describe(n) {
    return n.tagName.toLowerCase() + (n.className && typeof n.className === 'string' ? '.' + n.className.split(/\s+/)[0] : '') + '「' + text(n).slice(0, 12) + '」';
  }

  // 値の抜け（M6 の T-612）：画面の文字に undefined・NaN・null などが出ていない（道具は src/ui/selftest.js の ui.holeProblems）
  ui.registerSelfTest('抽選の結果：値の抜け（undefined・NaN など）が文字に出ていない', function (ctx) {
    return ui.holeResult(ctx.root);
  }, { screen: 'created' });
})(typeof globalThis !== 'undefined' ? globalThis : this);
