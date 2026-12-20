'use strict';
// 怪我の知らせの画面だけの自己テスト（T-213。T-225 で、ランキングの行と導入の文の出し分けを足した）。検査用の1枚（dist/index.test.html）にだけ入る。
// 全画面に共通の項目は src/ui/selftest.js、登録口は src/ui/testapi.js。
// 正は view（Dopa.ui.game.current() の data.view。重い怪我は view.current・view.condition）と、ドクターストップは
// data.events の injury のイベント（effect が 'retire'）、config。画面がそれをそのまま出しているかを見る。
// DOM を書き換える確かめ（ボタンを押すなど）はしない（撮る画像が変わるため。押したときの動きは e2e が確かめる）。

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

  // 演出の段（data-fx）の共通の確かめ（T-409。F1・F3。milestone の継承の瞬間と同じ見方）：draft.fx のない見本と既定の状態には
  // data-fx・data-fx-live・style がない。進行が描いた画面は data-fx が段の名前か、ない。draft.fx の見本は data-fx が段の名前のまま
  // 立ち、動いていない（data-fx-live がない）。見本のときは null を返し、ほかは結果を返す
  function fxStage(ctx, data, name) {
    const wrap = ctx.root.querySelector('.nt');
    if (!wrap) return { done: '画面の入れ物がありません' };
    const fx = data.draft && data.draft.fx;
    const stage = wrap.getAttribute('data-fx');
    if (!fx) {
      if (ui.game.live(data)) {
        if (stage !== null && stage !== name) return { done: 'data-fx が知らない段 ' + stage };
        return { done: { ok: true, detail: '進行が描いた画面（段 ' + (stage || 'なし') + '）' } };
      }
      if (stage !== null) return { done: 'draft.fx のない見本に data-fx="' + stage + '" があります' };
      if (wrap.hasAttribute('data-fx-live') || wrap.hasAttribute('style')) return { done: 'draft.fx のない見本が動いています' };
      if (ctx.root.querySelector('[data-fx-scene], [data-fx-pending]')) return { done: 'draft.fx のない見本に演出の要素があります' };
      return { done: { ok: true, detail: '演出なし' } };
    }
    if (fx.stage !== name) return { done: '知らない段 ' + fx.stage };
    if (stage !== name) return { done: 'data-fx が ' + stage + '（draft.fx.stage は ' + name + '）' };
    if (wrap.hasAttribute('data-fx-live')) return { done: '見本なのに動いています' };
    return { wrap: wrap };
  }

  // 見えているか（visibility と opacity。祖先の opacity も見る）
  function shown(node) {
    if (!node) return false;
    const cs = getComputedStyle(node);
    if (cs.visibility === 'hidden' || cs.display === 'none') return false;
    for (let n = node; n && n.nodeType === 1; n = n.parentElement) if (parseFloat(getComputedStyle(n).opacity) < 0.99) return false;
    const r = node.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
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
    for (const w of INJURY_WORDS) if (all.indexOf(w) >= 0) return '傷病の言い方「' + w + '」が出ています';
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
  // ドクターストップの静かな演出（T-409）：見本 injury:stop-fade は data-fx="doctorStop" のまま止まり、暗い地（入れ物の ::before）の上で
  // 「ドクターストップ」の札と引退・名鑑の2行が見えて読める。光らせない（札と言葉に影・光がない）。重い怪我の知らせには段がない
  ui.registerSelfTest('怪我の知らせ：ドクターストップの静かな演出の段（data-fx）が draft.fx のまま（T-409）', function (ctx) {
    const s = stateOf();
    if (!s) return '画面の状態が読めません';
    const r = fxStage(ctx, s.data, 'doctorStop');
    if (r.done) return r.done;
    if (s.form !== 'stop') return 'ドクターストップでない画面に段 doctorStop があります';
    const veil = getComputedStyle(r.wrap, '::before');
    if (!veil || veil.content === 'none' || veil.position !== 'absolute') return '沈んだ地（::before）がありません';
    const label = ctx.root.querySelector('[data-injury-label]');
    if (!shown(label) || text(label) !== s.hurt.label) return '札の言葉「' + text(label) + '」が見えません';
    const lines = Array.from(ctx.root.querySelectorAll('.ij-stop-line'));
    if (lines.length !== 2 || !lines.every(shown)) return '引退と名鑑の2行が見えません';
    for (const n of [ctx.root.querySelector('.ij-badge'), label].concat(lines)) {
      const cs = getComputedStyle(n);
      if ((cs.boxShadow && cs.boxShadow !== 'none') || (cs.textShadow && cs.textShadow !== 'none')) return '光っています（' + text(n).slice(0, 8) + '）';
    }
    return { ok: true, detail: '段 doctorStop：' + text(label) + '・' + lines.map(text).join('・') };
  }, { screen: 'injury' });

  // 説明の文の折れ（T-412。持ち越しの3）：回復力の役割の1行（重い怪我）と、引退と名鑑の2行（ドクターストップ）が折れない箱
  // （Dopa.ui.parts.phrases のふつうの形）に分かれ、箱をつなぐと文のまま（回復力の1行は、箱のあとにいまの値 [data-recovery-now] を足すと
  // 1行のまま）。箱（読点・句点の区切りと語のまとまりの小箱）が箱の中で2行に折れていない（1行の幅より長い箱は除く）。
  // 行が欄の幅より手前で折れていない（いまの値 data-phrase-tail も、前の行に入るのに次の行へ回っていない）
  ui.registerSelfTest('怪我の知らせ：説明の文が折れない箱に分かれ、箱の中で折れず、行の手前で早く折れていない', function (ctx) {
    const root = ctx.root;
    const wrap = root.querySelector('[data-injury-form]');
    if (!wrap) return '画面の入れ物がありません';
    const form = wrap.getAttribute('data-injury-form');
    const texts = Array.prototype.slice.call(root.querySelectorAll(form === 'stop' ? '.ij-stop-line' : '[data-recovery]'));
    if (texts.length !== (form === 'stop' ? 2 : 1)) return '説明の文の数が ' + texts.length + '（' + form + '）';
    for (const t of texts) {
      const ph = t.querySelector('.phrases');
      if (!ph) return '折れない箱になっていない文：' + text(t).slice(0, 20);
      const now = t.querySelector('[data-recovery-now]');
      if (ph.textContent + (now ? now.textContent : '') !== t.textContent) return '箱をつなぐと文と違います：' + text(t).slice(0, 20);
      if (now && (ph.contains(now) || !now.hasAttribute('data-phrase-tail'))) return 'いまの値が折れない箱のあとの1つの箱（data-phrase-tail）になっていません';
    }
    const r = ui.phraseProblems(root);
    const f = ui.phraseFillProblems(root);
    const tl = ui.phraseTailProblems(root);
    const bad = r.bad.concat(f.bad, tl.bad);
    if (bad.length) return bad.slice(0, 5).join(' / ') + (bad.length > 5 ? ' ほか' + (bad.length - 5) + '件' : '');
    return { ok: true, detail: form + '：文' + texts.length + '・箱' + r.boxes + '（1行より長い箱 ' + r.long + '）・行の折れ ' + f.breaks + (tl.tails ? '・いまの値 ' + (tl.wrapped ? '次の行' : '同じ行') : '') };
  }, { screen: 'injury' });
})(typeof globalThis !== 'undefined' ? globalThis : this);
