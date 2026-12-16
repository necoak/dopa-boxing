'use strict';
// 節目のまとめの画面だけの自己テスト（T-212）。検査用の1枚（dist/index.test.html）にだけ入る。
// 全画面に共通の項目は src/ui/selftest.js、登録口は src/ui/testapi.js。
// 正は view（Dopa.ui.game.current() の data.view。view.current）と config。画面がそれをそのまま出しているかを見る。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  function text(node) {
    return node ? (node.textContent || '').replace(/\s+/g, ' ').trim() : '';
  }

  function dataOf() {
    const data = ui.game.current();
    return data && data.view && data.view.phase === 'milestone' && data.view.current ? data : null;
  }

  function findKey(list, key) {
    for (const x of list || []) if (x.key === key) return x;
    return null;
  }

  function perkDef(key) {
    const p = Dopa.config.perks;
    for (const [kind, list] of [['talent', p.talents], ['rare', p.rare], ['minus', p.minus]]) {
      const def = findKey(list, key);
      if (def) return { def: def, kind: kind };
    }
    return null;
  }

  // 行の数と並び：成長型の判明（あれば先頭）→ 克服 → 開眼 → 継承。view.current のとおり。何もない節目は出ない（V3）
  ui.registerSelfTest('節目のまとめ：行が view.current の4つのとおり（種類ごとに見分けがつく）', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const c = data.view.current;
    const want = [];
    if (c.growthType) want.push('growthType:' + c.growthType);
    for (const k of c.overcome) want.push('overcome:' + k);
    for (const k of c.gained) want.push('gained:' + k);
    for (const x of c.inherited) want.push('inherited:' + x.perk);
    if (!want.length) return '何もない節目が出ています（企画書 V3）';
    const got = Array.from(ctx.root.querySelectorAll('[data-item]')).map((n) => n.getAttribute('data-item') + ':' + (n.getAttribute('data-perk') || (n.querySelector('[data-growth-type]') || { getAttribute: () => '' }).getAttribute('data-growth-type')));
    if (got.join(',') !== want.join(',')) return '行が ' + got.join(',') + '（view.current から ' + want.join(',') + '）';
    // 種類ごとに札の言葉が違う（見分けがつく）
    const tags = {};
    for (const n of ctx.root.querySelectorAll('[data-item]')) {
      const type = n.getAttribute('data-item');
      const tag = text(n.querySelector('[data-tag]'));
      if (!tag) return type + ' の札が空です';
      if (tags[type] !== undefined && tags[type] !== tag) return type + ' の札が行ごとに違います';
      tags[type] = tag;
    }
    const words = Object.keys(tags).map((k) => tags[k]);
    if (new Set(words).size !== words.length) return '種類の違う行に同じ札があります: ' + words.join('・');
    return { ok: true, detail: got.length + '件（' + words.join('・') + '）' };
  }, { screen: 'milestone' });

  // 特殊能力の行：名前・説明・種類が config.perks のまま。継承は先輩の名前（view.current.inherited[].from）
  ui.registerSelfTest('節目のまとめ：特殊能力の名前と説明が config、継承に先輩の名前', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const c = data.view.current;
    const rows = Array.from(ctx.root.querySelectorAll('[data-item][data-perk]'));
    for (const n of rows) {
      const key = n.getAttribute('data-perk');
      const p = perkDef(key);
      if (!p) return '特殊能力が config にありません: ' + key;
      if (text(n.querySelector('[data-perk-label]')) !== p.def.label) return key + ' の名前が「' + text(n.querySelector('[data-perk-label]')) + '」';
      if (text(n.querySelector('[data-perk-note]')) !== (p.def.note || '')) return key + ' の説明が config と違います';
      const kind = n.querySelector('[data-perk-kind]');
      if (!kind || kind.getAttribute('data-perk-kind') !== p.kind || text(kind) !== Dopa.config.perks.kindLabels[p.kind]) return key + ' の種類が「' + text(kind) + '」';
      if (n.getAttribute('data-item') === 'overcome' && p.kind !== 'minus') return key + ' はマイナス能力ではないのに克服の行にあります';
    }
    const inh = Array.from(ctx.root.querySelectorAll('[data-item="inherited"]'));
    if (inh.length !== c.inherited.length) return '継承の行が ' + inh.length + '（view は ' + c.inherited.length + '）';
    for (let i = 0; i < inh.length; i++) {
      const from = inh[i].querySelector('[data-from]');
      if (!from || text(from) !== c.inherited[i].from) return '継承の先輩の名前が「' + text(from) + '」（view は ' + c.inherited[i].from + '）';
      if (from.getAttribute('data-from') !== c.inherited[i].seniorId) return '継承の先輩の目印が view と違います';
    }
    return { ok: true, detail: rows.length + '件' + (inh.length ? '・先輩 ' + c.inherited.map((x) => x.from).join('・') : '') };
  }, { screen: 'milestone' });

  // 成長型の判明：名前が config.growthTypes の label、時期の名前と並びが config.growthStages（T-226。E23）、
  // 時期ごとの倍率が byStage、いちばん伸びる時期に印
  ui.registerSelfTest('節目のまとめ：成長型の名前と、どの時期に伸びる型か（config.growthTypes）', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const key = data.view.current.growthType;
    const node = ctx.root.querySelector('[data-growth-type]');
    if (!key) return node ? '成長型が判明していないのに、成長型の行があります' : { ok: true, detail: '成長型の判明なし' };
    const def = findKey(Dopa.config.growthTypes, key);
    if (!def) return '成長型が config にありません: ' + key;
    if (!node || text(node) !== def.label) return '成長型が「' + text(node) + '」（config は ' + def.label + '）';
    if (data.view.boxer.growthType !== key) return 'view.boxer.growthType と違います';
    const cells = Array.from(ctx.root.querySelectorAll('[data-stage]'));
    const stageDefs = Dopa.config.growthStages.filter((s) => s.key in def.byStage);
    const stages = stageDefs.map((s) => s.key);
    if (stages.length !== Object.keys(def.byStage).length) return 'config.growthTypes の byStage に、config.growthStages にない時期があります';
    if (cells.map((n) => n.getAttribute('data-stage')).join(',') !== stages.join(',')) return '時期の並びが config.growthStages と違います: ' + cells.map((n) => n.getAttribute('data-stage')).join(',');
    for (let i = 0; i < cells.length; i++) {
      const n = cells[i];
      // 名前は config.growthStages の label（折れてよい所の幅のない区切り \u200b は除いて比べる）
      const name = text(n.querySelector('[data-stage-name]')).replace(/\u200b/g, '');
      if (name !== stageDefs[i].label) return '時期 ' + stages[i] + ' の名前が「' + name + '」（config.growthStages は ' + stageDefs[i].label + '）';
      const rate = def.byStage[n.getAttribute('data-stage')];
      if (Number(n.getAttribute('data-stage-rate')) !== rate) return '時期 ' + n.getAttribute('data-stage') + ' の倍率が違います';
      if (text(n).indexOf('×' + Number(rate.toFixed(2))) < 0) return '時期 ' + n.getAttribute('data-stage') + ' の倍率が「' + text(n) + '」';
    }
    const top = Math.max.apply(null, stages.map((s) => def.byStage[s]));
    const peak = cells.filter((n) => n.hasAttribute('data-peak')).map((n) => n.getAttribute('data-stage'));
    const wantPeak = stages.filter((s) => def.byStage[s] === top);
    if (peak.join(',') !== wantPeak.join(',')) return 'いちばん伸びる時期の印が ' + peak.join(',') + '（' + wantPeak.join(',') + '）';
    return { ok: true, detail: def.label + '（いちばん伸びる時期 ' + peak.join('・') + '）' };
  }, { screen: 'milestone' });

  // 主ボタン「次へ」がいちばん下、「戻る」はない
  ui.registerSelfTest('節目のまとめ：次へが主ボタンでいちばん下、戻るはない', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const primary = ctx.root.querySelectorAll('[data-primary]');
    if (primary.length !== 1) return '主ボタンが ' + primary.length + '個';
    const p = primary[0];
    if (text(p) !== '次へ' || p.getAttribute('data-action') !== 'next') return '主ボタンが「' + text(p) + '」';
    if (!data.actions.some((a) => a.type === 'next')) return 'actions に next がありません';
    if (ctx.root.querySelector('[data-action="back"]')) return '戻るがあります';
    const top = p.getBoundingClientRect().top;
    for (const n of ctx.root.querySelectorAll('#app *')) {
      if (p.contains(n) || n.contains(p)) continue;
      const r = n.getBoundingClientRect();
      if (r.height > 0 && r.bottom > top + 1) return '「' + text(n).slice(0, 12) + '」が次へより下にあります';
    }
    return true;
  }, { screen: 'milestone' });
  // 継承の瞬間（T-408。F1・F3）：draft.fx の見本は data-fx="inherit" のまま立ち（動かない）、重ね（data-fx-scene="inherit"）に
  // view.current.inherited の1件ずつ、先輩の顔（SVG）と名前（inherited[].from）と受け継いだ特殊能力の名前（config.perks）が出ている。
  // 重ねは画面の中で、主ボタンより上。draft.fx のない見本と既定の状態には data-fx も重ねもない。進行が描いた画面は data-fx が
  // inherit か、ないか
  ui.registerSelfTest('節目のまとめ：継承の瞬間の段（data-fx）が draft.fx のまま（T-408）', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const wrap = ctx.root.querySelector('.nt');
    if (!wrap) return '画面の入れ物がありません';
    const fx = data.draft && data.draft.fx;
    const stage = wrap.getAttribute('data-fx');
    const scene = ctx.root.querySelector('[data-fx-scene="inherit"]');
    if (!fx) {
      if (ui.game.live(data)) {
        if (stage !== null && stage !== 'inherit') return 'data-fx が知らない段 ' + stage;
        return { ok: true, detail: '進行が描いた画面（段 ' + (stage || 'なし') + '）' };
      }
      if (stage !== null) return 'draft.fx のない見本に data-fx="' + stage + '" があります';
      if (wrap.hasAttribute('data-fx-live') || wrap.hasAttribute('style')) return 'draft.fx のない見本が動いています';
      if (scene) return 'draft.fx のない見本に継承の重ねがあります';
      return { ok: true, detail: '演出なし' };
    }
    if (fx.stage !== 'inherit') return '知らない段 ' + fx.stage;
    if (stage !== 'inherit') return 'data-fx が ' + stage + '（draft.fx.stage は inherit）';
    if (wrap.hasAttribute('data-fx-live')) return '見本なのに動いています';
    const inherited = (data.view.current && data.view.current.inherited) || [];
    if (!inherited.length) return '受け継いだ特殊能力がない節目に段 inherit があります';
    if (!scene) return '継承の重ねがありません';
    const rows = Array.from(scene.querySelectorAll('[data-inherit-row]'));
    if (rows.length !== inherited.length) return '重ねの行が ' + rows.length + '個（受け継いだのは ' + inherited.length + '個）';
    const seen = [];
    for (let i = 0; i < inherited.length; i++) {
      const x = inherited[i];
      const row = rows[i];
      const def = Dopa.config.perks.talents.concat(Dopa.config.perks.rare).find((p) => p.key === x.perk);
      if (!def) return x.perk + ' が config.perks にありません';
      if (text(row.querySelector('[data-inherit-name]')) !== x.from) return (i + 1) + '行目の先輩の名前が「' + text(row.querySelector('[data-inherit-name]')) + '」（' + x.from + '）';
      const perk = row.querySelector('[data-inherit-perk]');
      if (!perk || perk.getAttribute('data-inherit-perk') !== x.perk || text(perk) !== def.label) return (i + 1) + '行目の特殊能力が「' + text(perk) + '」（' + def.label + '）';
      const svg = row.querySelector('[data-face] svg');
      if (!svg || !(svg.getBoundingClientRect().width > 0)) return (i + 1) + '行目に先輩の顔の絵がありません';
      seen.push(x.from + '→' + def.label);
    }
    const p = ctx.root.querySelector('[data-primary]');
    const r = scene.getBoundingClientRect();
    if (p && r.bottom > p.getBoundingClientRect().top + 1) return '重ねが主ボタンにかかっています';
    return { ok: true, detail: '段 inherit：' + seen.join('、') };
  }, { screen: 'milestone' });
})(typeof globalThis !== 'undefined' ? globalThis : this);
