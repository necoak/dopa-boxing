// 結果カードの画面だけの自己テスト（T-215）。検査用の1枚（dist/index.test.html）にだけ入る。
// 画面の値は進行（Dopa.ui.game）の view.result・イベントと Dopa.config から取り、数をここに書かない。
// 結果カードの下のほう（全能力、特殊能力、成長型、ランキングの推移、王座戦と防衛戦の結果）は基準画像に写らないので、
// ここで「項目が全部ある」を確かめる（docs/backlog.md T-215）。
(function () {
  'use strict';
  var Dopa = (globalThis.Dopa = globalThis.Dopa || {});
  var ui = (Dopa.ui = Dopa.ui || {});
  var SCREEN = { screen: 'result' };

  function text(node) {
    return (node.textContent || '').replace(/\s+/g, ' ').trim();
  }

  function q(root, sel) {
    var n = root.querySelector(sel);
    return n ? text(n) : null;
  }

  function all(root, sel) {
    return Array.prototype.slice.call(root.querySelectorAll(sel));
  }

  function find(list, key) {
    return (list || []).filter(function (x) { return x && x.key === key; })[0] || null;
  }

  // 上の部分：名前・二つ名・印・終わり方・名鑑に残るか・経歴・称号
  ui.registerSelfTest('結果カード：名前、終わり方、経歴、称号が view.result のとおり', function (ctx) {
    var R = ui.resultText;
    var cfg = Dopa.config;
    var r = ui.game.view().result || {};
    var root = ctx.root;
    var bad = [];
    if (q(root, '[data-name]') !== r.name) bad.push('名前が「' + q(root, '[data-name]') + '」');
    if (r.nickname ? q(root, '[data-nickname]') !== '“' + r.nickname + '”' : root.querySelector('[data-nickname]')) bad.push('二つ名が違う');
    if (q(root, '[data-ending]:not(.rc-body)') !== r.endingLabel) bad.push('終わり方が「' + q(root, '.rc-stamp') + '」');
    var saved = root.querySelector('[data-saved]');
    var failed = !!ui.game.stored && ui.game.stored.outcome === 'failed';
    if (failed) {
      if (saved) bad.push('書けなかったのに「' + text(saved) + '」が出ている');
    } else if (!saved || saved.getAttribute('data-saved') !== (r.saved ? 'yes' : 'no') || text(saved) !== (r.saved ? R.TEXT.saved : R.TEXT.notSaved)) bad.push('名鑑に残るかどうかが違う');
    var markMode = !!root.querySelector('[data-mark="mode"]');
    if (markMode !== R.modeMark(cfg, r)) bad.push('作成モードの印が違う');
    if (markMode && q(root, '[data-mark="mode"]') !== find(cfg.modes, r.mode).label) bad.push('作成モードの印の言い方が違う');
    if (!!root.querySelector('[data-mark="genius"]') !== !!r.genius) bad.push('天才型の印が違う');
    var wc = (r.classHistory && r.classHistory.length ? r.classHistory : [r.weightClass]).map(function (k) { return find(cfg.weightClasses, k).label; });
    var gyms = (r.gymHistory && r.gymHistory.length ? r.gymHistory : [r.gym]).map(function (g) { return g.name; });
    var want = {
      style: [r.styleLabel],
      'class': wc,
      gym: gyms,
      age: [R.TEXT.ageOf(r.age)],
      record: [ui.honorText.recordText(r.record)],
      best: [r.bestTitleLabel],
      defenses: [R.TEXT.times(r.defenses)],
      mode: [find(cfg.modes, r.mode).label],
    };
    Object.keys(want).forEach(function (k) {
      var got = all(root, '[data-sec="career"] [data-fact="' + k + '"] .rc-fact-item').map(text).map(function (s) { return s.replace(/^→ /, ''); });
      if (got.join('|') !== want[k].join('|')) bad.push(k + ' が「' + got.join(' → ') + '」（' + want[k].join(' → ') + '）');
    });
    var titles = all(root, '[data-title]').map(text);
    if (titles.join('|') !== (r.titles || []).map(function (t) { return t.label; }).join('|')) bad.push('称号が「' + titles.join('・') + '」');
    return bad.length ? bad.join(' / ') : { ok: true, detail: r.endingLabel + '、称号' + titles.length + '個' };
  }, SCREEN);

  // 下のほう：能力・特殊能力・素質・ランキングの推移・王座戦と防衛戦・プロテスト（基準画像に写らない部分）
  ui.registerSelfTest('結果カード：下のほうの項目が全部ある', function (ctx) {
    var R = ui.resultText;
    var cfg = Dopa.config;
    var r = ui.game.view().result || {};
    var root = ctx.root;
    var bad = [];
    if (q(root, '[data-total] .rc-total-value') !== String(r.total) || q(root, '[data-total] .rc-rank') !== r.totalRank) bad.push('総合が違う');
    var abs = all(root, '[data-ability]');
    if (abs.length !== (r.abilities || []).length || abs.length !== (cfg.abilityKeys || []).length) bad.push('能力の数が ' + abs.length);
    (r.abilities || []).forEach(function (a) {
      var li = root.querySelector('[data-ability="' + a.key + '"]');
      if (!li || q(li, '.rc-ab-name') !== a.label || q(li, '.rc-ab-value') !== String(a.value) || q(li, '.rc-rank') !== a.rank) bad.push(a.label + ' が違う');
    });
    var perks = all(root, '[data-perk]').map(text);
    if (perks.join('|') !== (r.perks || []).map(function (p) { return p.label; }).join('|')) bad.push('特殊能力が「' + perks.join('・') + '」');
    if (!(r.perks || []).length && !root.querySelector('[data-sec="perks"] .rc-none')) bad.push('特殊能力の「なし」がない');
    if (q(root, '[data-sec="talent"] [data-fact="growth"] dd') !== r.growthTypeLabel) bad.push('成長型が違う');
    if (q(root, '[data-sec="talent"] [data-fact="genius"] dd') !== (r.genius ? R.TEXT.geniusYes : R.TEXT.none)) bad.push('天才型が違う');
    var steps = all(root, '[data-step]').map(text);
    var wantSteps = R.rankSteps(cfg, r).map(function (s) { return s.text; });
    if (steps.join('|') !== wantSteps.join('|')) bad.push('ランキングの推移が ' + steps.length + '個（' + wantSteps.length + '）');
    // 順位のない期は config.labels.unranked（「圏外」）
    (r.rankHistory || []).forEach(function (h, i) {
      if (!h.title && !h.pos && steps[i] !== cfg.labels.unranked) bad.push((i + 1) + '番目の推移が「' + steps[i] + '」（config は「' + cfg.labels.unranked + '」）');
    });
    var fights = all(root, '[data-fight]');
    var wantFights = R.titleFights(r);
    if (fights.length !== wantFights.length) bad.push('王座戦と防衛戦が ' + fights.length + '個（' + wantFights.length + '）');
    wantFights.forEach(function (f, i) {
      if (fights[i] && (q(fights[i], '.rc-fight-kind') !== f.label || q(fights[i], '.rc-fight-result').indexOf(f.resultLabel) !== 0)) bad.push((i + 1) + '番目の試合が違う');
    });
    if (!wantFights.length && !root.querySelector('[data-sec="titleFights"] .rc-none')) bad.push('王座戦の「なし」がない');
    // プロテストの欄は view.result.proTest（L16）のとおり（プロテストに届かなかった選手だけ）
    var pt = r.ending === 'proTestFailed' ? r.proTest : null;
    if (!!pt !== !!root.querySelector('[data-sec="protest"]')) bad.push('プロテストの節の有無が違う');
    if (pt) {
      if (q(root, '[data-fact="protestTotal"] dd') !== String(pt.total)) bad.push('プロテストの総合が違う（view.result.proTest.total は ' + pt.total + '）');
      if (q(root, '[data-fact="protestNeed"] dd') !== String(pt.need)) bad.push('合格に必要な総合が違う（view.result.proTest.need は ' + pt.need + '）');
      if (pt.taken > 0 && q(root, '[data-fact="protestAttempts"] dd') !== R.TEXT.times(pt.taken)) bad.push('受けた回数が違う（view.result.proTest.taken は ' + pt.taken + '）');
      if ((ctx.params.preset || '') === 'protest' && !(pt.taken > 0)) bad.push('result:protest に受けた回数がない');
    }
    // 経歴が能力より上（完了条件2）
    var career = root.querySelector('[data-sec="career"]');
    var ab = root.querySelector('[data-sec="abilities"]');
    if (!career || !ab || !(career.compareDocumentPosition(ab) & Node.DOCUMENT_POSITION_FOLLOWING)) bad.push('経歴が能力より上にない');
    ['abilities', 'perks', 'talent', 'ranking', 'titleFights'].forEach(function (k) { if (!root.querySelector('[data-sec="' + k + '"]')) bad.push('節 ' + k + ' がない'); });
    return bad.length ? bad.join(' / ') : { ok: true, detail: '能力' + abs.length + '、特殊能力' + perks.length + '、推移' + steps.length + '、王座戦' + fights.length + (pt ? '、プロテスト' : '') };
  }, SCREEN);

  // 引退の保存（T-306）：書けなかったとき（見本 store-failed）だけ、終わり方の所に [data-store-notice="failed"] が1つ（文は ui.storeNotice.TEXT）。
  // ほかの見本と ?screen=result では出ない。見本と ?screen= は読み書きしない（game.stored の outcome は 'off' か、見本が入れた 'failed'）
  ui.registerSelfTest('結果カード：書けなかったときの知らせ', function (ctx) {
    var root = ctx.root;
    var bad = [];
    var preset = ctx.params.preset || '';
    var stored = ui.game.stored || {};
    var notices = all(root, '[data-store-notice]');
    var want = preset === 'store-failed';
    if (want !== (stored.outcome === 'failed')) bad.push('game.stored の outcome が ' + stored.outcome);
    if (!want && stored.outcome !== 'off') bad.push('見本で読み書きした（outcome ' + stored.outcome + '）');
    if (want) {
      var n = root.querySelector('.rc-end [data-store-notice="failed"]');
      if (notices.length !== 1 || !n) bad.push('終わり方の所に知らせがない（' + notices.length + '個）');
      else if (text(n).replace(/ /g, '') !== ui.storeNotice.TEXT.failed.join('')) bad.push('知らせが「' + text(n) + '」');
      if (root.querySelector('[data-saved]')) bad.push('「選手名鑑に残ります」が残っている');
    } else if (notices.length) bad.push('知らせが出ている（' + notices[0].getAttribute('data-store-notice') + '）');
    return bad.length ? bad.join(' / ') : { ok: true, detail: want ? '書けなかった：知らせ1つ' : '知らせなし' };
  }, SCREEN);

  // 傷病名・内部の点数を出さない（K9）。ドクターストップは「ドクターストップ」と「無念」だけ
  ui.registerSelfTest('結果カード：傷病名と内部の点数を出さない', function (ctx) {
    var all0 = text(ctx.root);
    var bad = [];
    var labels = (Dopa.config.injury || {}).labels || {};
    Object.keys(labels).forEach(function (k) { if (labels[k] && all0.indexOf(labels[k]) >= 0) bad.push('具体的な言い方「' + labels[k] + '」'); });
    (ui.game.events || []).forEach(function (e) { if (e && e.type === 'injury' && e.note && all0.indexOf(e.note) >= 0) bad.push('怪我の言い方「' + e.note + '」'); });
    ['試合力', '評価', 'ライン', '重傷', '中傷', '軽傷'].forEach(function (w) { if (all0.indexOf(w) >= 0) bad.push('「' + w + '」が出ている'); });
    return bad.length ? bad.join(' / ') : { ok: true, detail: '出ていない' };
  }, SCREEN);

  // ボタン：「タイトルへ」（上の段）と「もう一度遊ぶ」（主ボタン、いちばん下）。どちらも中の箱の外で、画面の下に見えている
  ui.registerSelfTest('結果カード：ボタン2つが下に見えたまま', function (ctx) {
    var root = ctx.root;
    var bad = [];
    var btns = all(root, 'button');
    var p = root.querySelector('[data-primary]');
    var home = root.querySelector('[data-action="title"]');
    if (btns.length !== 2) bad.push('ボタンが ' + btns.length + '個');
    if (!p || p.getAttribute('data-action') !== 'again' || text(p) !== ui.resultText.TEXT.again) bad.push('主ボタンが「もう一度遊ぶ」でない');
    if (!home || home.hasAttribute('data-primary')) bad.push('「タイトルへ」がない');
    if (p && home) {
      var pr = p.getBoundingClientRect();
      var hr = home.getBoundingClientRect();
      if (!(hr.bottom <= pr.top + 1)) bad.push('「タイトルへ」が主ボタンより上の段にない');
      if (pr.bottom > window.innerHeight + 1 || hr.top < 0) bad.push('ボタンが画面の外');
      if (p.closest('.scroll') || home.closest('.scroll')) bad.push('ボタンが中の箱の中にある');
    }
    var body = root.querySelector('.rc-body.scroll');
    if (!body) bad.push('中の箱（.scroll）がない');
    if (!ui.game.find({ type: 'finish' })) bad.push('actions に finish がない');
    return bad.length ? bad.join(' / ') : { ok: true, detail: '中の箱 ' + (body ? body.scrollHeight + '/' + body.clientHeight : '-') + 'px' };
  }, SCREEN);
})();
