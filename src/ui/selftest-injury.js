'use strict';
// 怪我の知らせの画面だけの自己テスト（T-213。T-225 で、ランキングの行と導入の文の出し分けを足した）。検査用の1枚（dist/index.test.html）にだけ入る。
// 全画面に共通の項目は src/ui/selftest.js、登録口は src/ui/testapi.js。
// 正は view（Dopa.ui.game.current() の data.view。重い怪我は view.current・view.condition）と、ドクターストップは
// data.events の injury のイベント（effect が 'retire'）、config。画面がそれをそのまま出しているかを見る。
// DOM を書き換える確かめ（ボタンを押すなど）はしない（撮る画像が変わるため。押したときの動きは e2e が確かめる）。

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

  // 画面の状態と、どちらの形か（notice：局面 injury／stop：ドクターストップのイベント）
  function stateOf() {
    const data = ui.game.current();
    if (!data || !data.view) return null;
    if (data.view.phase === 'injury' && data.view.current) return { data: data, form: 'notice', hurt: data.view.current };
    const stop = (data.events || []).filter((ev) => ev.type === 'injury' && ev.effect === 'retire')[0];
    if (stop) return { data: data, form: 'stop', hurt: stop };
    return null;
  }

  // 怪我の言い方：view.current（ドクターストップはイベント）の label そのまま。部位の言い方（note・config.injury.labels）は出ない
  ui.registerSelfTest('怪我の知らせ：怪我の言い方が label のまま、部位の言い方は出ない', function (ctx) {
    const s = stateOf();
    if (!s) return '画面の状態が読めません';
    const wrap = ctx.root.querySelector('[data-injury-form]');
    if (!wrap || wrap.getAttribute('data-injury-form') !== s.form) return '形が ' + (wrap && wrap.getAttribute('data-injury-form')) + '（状態から ' + s.form + '）';
    const node = ctx.root.querySelector('[data-injury-label]');
    if (!node || !s.hurt.label || text(node) !== s.hurt.label) return '怪我の言い方が「' + text(node) + '」（label は ' + s.hurt.label + '）';
    const row = findKey(Dopa.config.injury.severity, s.hurt.severity);
    if (!row || row.label !== s.hurt.label) return 'label が config.injury.severity の label と違います';
    const badge = ctx.root.querySelector('[data-injury]');
    if (!badge || badge.getAttribute('data-injury') !== s.hurt.severity) return '重さの目印が view と違います';
    const all = text(ctx.root);
    const labels = Dopa.config.injury.labels || {};
    for (const k of Object.keys(labels)) if (labels[k] && all.indexOf(labels[k]) >= 0) return '部位の言い方「' + labels[k] + '」が出ています';
    if (s.hurt.note && all.indexOf(s.hurt.note) >= 0) return '部位の言い方（note）が出ています';
    return { ok: true, detail: s.form + '「' + text(node) + '」' };
  }, { screen: 'injury' });

  // 重い怪我の効き方：次の期の試合（view.condition.noFight）、練習の伸び（view.condition.injury.trainingRate）、
  // ランキング（view.current.rankDelta が0でないときだけ。数と向きは rankDelta から。T-225）。回復力の1行（config.abilities の名前）
  // ドクターストップ：効き方の表はなく、引退と名鑑に残るか（config.career.endings の saved）
  ui.registerSelfTest('怪我の知らせ：効き方が view と config のとおり（ドクターストップは引退と名鑑）', function (ctx) {
    const s = stateOf();
    if (!s) return '画面の状態が読めません';
    const view = s.data.view;
    const effect = (k) => ctx.root.querySelector('[data-effect="' + k + '"]');
    if (s.form === 'stop') {
      if (ctx.root.querySelector('[data-effect]')) return 'ドクターストップに効き方の表があります';
      const box = ctx.root.querySelector('[data-ending]');
      if (!box || box.getAttribute('data-ending') !== view.ending) return '引退の形の目印が view.ending と違います';
      const ending = findKey(Dopa.config.career.endings, view.ending);
      if (!ending) return '引退の形が config にありません: ' + view.ending;
      if (!ctx.root.querySelector('[data-retire-note]')) return '引退になることの文がありません';
      const saved = ctx.root.querySelector('[data-saved]');
      if (!saved || saved.getAttribute('data-saved') !== (ending.saved ? 'yes' : 'no')) return '名鑑に残るかが config.career.endings の saved と違います';
      if (text(saved).indexOf(ending.saved ? '残る' : '残らない') < 0) return '名鑑の文が「' + text(saved) + '」';
      return { ok: true, detail: text(box) };
    }
    const cond = view.condition || {};
    const noFight = effect('noFight');
    if ((cond.noFight === 'injury') !== !!noFight) return '次の期の試合の行の有無が view.condition.noFight と違います';
    const training = effect('training');
    const rate = cond.injury && cond.injury.trainingRate;
    if (rate === undefined || rate === null) {
      if (training) return '練習の伸びの行があります（view.condition.injury がない）';
    } else {
      if (!training || Number(training.getAttribute('data-rate')) !== rate) return '練習の伸びが view.condition.injury.trainingRate と違います';
      if (text(training).indexOf(String(Number(Number(rate).toFixed(2)))) < 0) return '練習の伸びの数が「' + text(training) + '」';
    }
    const delta = s.hurt.rankDelta;
    if (typeof delta !== 'number') return 'view.current.rankDelta がありません';
    const ranking = effect('ranking');
    if ((delta !== 0) !== !!ranking) return 'ランキングの行の有無が view.current.rankDelta（' + delta + '）と違います';
    if (ranking) {
      if (Number(ranking.getAttribute('data-rank-delta')) !== delta) return 'ランキングの行の目印が view.current.rankDelta と違います';
      const want = Math.abs(delta) + (delta < 0 ? 'つ下がる' : 'つ上がる');
      if (text(ranking) !== want) return 'ランキングの行が「' + text(ranking) + '」（view.current.rankDelta から「' + want + '」）';
    }
    // 動いたあとの順位（rankAfter）は出さない（D-073 の「王者のときは出さない」を、いつも出さない形で守る）
    if (typeof s.hurt.rankAfter === 'number' && text(ctx.root).indexOf(s.hurt.rankAfter + '位') >= 0) return '動いたあとの順位（' + s.hurt.rankAfter + '位）が出ています';
    const ability = findKey(Dopa.config.abilities, 'recovery');
    const rec = ctx.root.querySelector('[data-recovery]');
    if (!ability || !rec || text(rec).indexOf(ability.label) !== 0) return '回復力の役割の1行がない（能力の名前は config.abilities）';
    return { ok: true, detail: [noFight, training, ranking].filter(Boolean).map(text).join('・') };
  }, { screen: 'injury' });

  // 導入の文：怪我をした時（重い怪我は view.current.at、ドクターストップはイベントの at）で出し分ける。
  // 試合のあと（fight）と練習中（training）で違う文。at の値も目印 data-intro に出る（T-225）
  ui.registerSelfTest('怪我の知らせ：導入の文が怪我をした時（at）で違う', function (ctx) {
    const s = stateOf();
    if (!s) return '画面の状態が読めません';
    const at = s.hurt.at;
    if (at !== 'fight' && at !== 'training') return '怪我をした時（at）が ' + at;
    const node = ctx.root.querySelector('[data-intro]');
    if (!node) return '導入の文がありません';
    if (node.getAttribute('data-intro') !== at) return '導入の文の目印が ' + node.getAttribute('data-intro') + '（at は ' + at + '）';
    const words = text(node);
    if (!words) return '導入の文が空です';
    // 試合のあとの文と練習中の文を取り違えていない（どちらの文にも、もう一方の時の言い方が入っていない）
    const want = at === 'fight' ? '試合のあと' : '練習中';
    const other = at === 'fight' ? '練習中' : '試合のあと';
    if (words.indexOf(want) < 0 || words.indexOf(other) >= 0) return '導入の文が「' + words + '」（at は ' + at + '）';
    // 文は config.injury.introLabels の at のキー（T-308。画面に文の表を持たない）
    const label = Dopa.config.injury.introLabels[at];
    if (words !== label) return '導入の文が「' + words + '」（config.injury.introLabels.' + at + ' は ' + label + '）';
    return { ok: true, detail: at + '「' + words + '」' };
  }, { screen: 'injury' });

  // 主ボタン「次へ」がちょうど1つでいちばん下、「戻る」はない。重い怪我は actions に next がある
  ui.registerSelfTest('怪我の知らせ：主ボタン「次へ」がいちばん下、戻るはない', function (ctx) {
    const s = stateOf();
    if (!s) return '画面の状態が読めません';
    const primary = ctx.root.querySelectorAll('[data-primary]');
    if (primary.length !== 1) return '主ボタンが ' + primary.length + '個';
    const p = primary[0];
    if (text(p) !== '次へ' || p.getAttribute('data-action') !== 'next') return '主ボタンが「' + text(p) + '」';
    if (s.form === 'notice' && !s.data.actions.some((a) => a.type === 'next')) return 'actions に next がありません';
    if (ctx.root.querySelector('[data-action="back"]')) return '戻るがあります';
    if (ctx.root.querySelector('[data-confirm]')) return '2回押しのボタンがあります';
    const top = p.getBoundingClientRect().top;
    for (const n of ctx.root.querySelectorAll('#app *')) {
      if (p.contains(n) || n.contains(p)) continue;
      const r = n.getBoundingClientRect();
      if (r.height > 0 && r.bottom > top + 1) return '「' + text(n).slice(0, 12) + '」が主ボタンより下にあります';
    }
    return true;
  }, { screen: 'injury' });
})(typeof globalThis !== 'undefined' ? globalThis : this);
