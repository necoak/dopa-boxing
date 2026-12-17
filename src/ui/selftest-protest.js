'use strict';
// プロテストの画面だけの自己テスト（T-212。T-225 で3回目の不合格の形を足した）。検査用の1枚（dist/index.test.html）にだけ入る。
// 全画面に共通の項目は src/ui/selftest.js、登録口は src/ui/testapi.js。
// 正は view（Dopa.ui.game.current() の data.view。view.current）と config。画面がそれをそのまま出しているかを見る。
// DOM を書き換える確かめ（ボタンを押すなど）はしない（撮る画像が変わるため。押したときの動きは e2e が確かめる）。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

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

  function dataOf() {
    const data = ui.game.current();
    return data && data.view && data.view.phase === 'proTest' && data.view.current ? data : null;
  }

  function findKey(list, key) {
    for (const x of list || []) if (x.key === key) return x;
    return null;
  }

  // 結果の札：合格・免除・不合格が view.current の passed・exempt のとおり
  ui.registerSelfTest('プロテスト：結果の札が view.current のとおり', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const c = data.view.current;
    const want = !c.passed ? 'fail' : c.exempt ? 'exempt' : 'pass';
    const stamp = ctx.root.querySelector('[data-result]');
    if (!stamp) return '結果の札がありません';
    if (stamp.getAttribute('data-result') !== want) return '札が ' + stamp.getAttribute('data-result') + '（view.current から ' + want + '）';
    const word = text(ctx.root.querySelector('[data-result-label]'));
    if (!word) return '札の言葉が空です';
    // 合格・免除の札に「不合格」が出ていない、不合格の札は「不合格」
    if (want === 'fail' ? word.indexOf('不合格') < 0 : word.indexOf('不合格') >= 0) return '札の言葉が「' + word + '」';
    // 札の言葉は config.career.proTest.resultLabels の data-result のキー（T-308。画面に言葉の表を持たない）
    const label = Dopa.config.career.proTest.resultLabels[want];
    if (word !== label) return '札の言葉が「' + word + '」（config.career.proTest.resultLabels.' + want + ' は ' + label + '）';
    // 合否の数（総合と合格に要る総合）は出さない（企画書 U9）
    const all = text(ctx.root);
    if (c.total !== undefined && all.indexOf(String(c.total)) >= 0 && String(c.total).length > 1) return '総合の数 ' + c.total + ' が出ています';
    if (c.need !== undefined && all.indexOf(String(c.need)) >= 0) return '合格に要る総合 ' + c.need + ' が出ています';
    if (all.indexOf('ライン') >= 0) return '「ライン」という言葉が出ています';
    return { ok: true, detail: want + '「' + word + '」' };
  }, { screen: 'protest' });

  // 合格・免除：始まる級が config.career.classes の label（view.current.startClass）。免除は理由もある
  // 不合格：受けた回数が「N回目／M回まで」（view.current.attempts・maxAttempts）
  ui.registerSelfTest('プロテスト：始まる級か受けた回数が view と config のまま', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const c = data.view.current;
    if (c.passed) {
      const cls = findKey(Dopa.config.career.classes, c.startClass);
      if (!cls) return '始まる級が config にありません: ' + c.startClass;
      const node = ctx.root.querySelector('[data-start-class]');
      if (!node || node.getAttribute('data-start-class') !== c.startClass || text(node) !== cls.label) return '始まる級が「' + text(node) + '」（config は ' + cls.label + '）';
      const reason = ctx.root.querySelector('[data-exempt-reason]');
      if (!!c.exempt !== !!reason) return '免除の理由の有無が view.current.exempt と違います';
      if (reason && reason.getAttribute('data-exempt-reason') !== c.license) return '免除の理由の目印が view.current.license と違います';
      if (ctx.root.querySelector('[data-attempts]')) return '合格なのに受けた回数があります';
      return { ok: true, detail: cls.label + (reason ? '（' + text(reason) + '）' : '') };
    }
    const node = ctx.root.querySelector('[data-attempts]');
    const want = c.attempts + '回目／' + c.maxAttempts + '回まで';
    if (!node || text(node) !== want) return '受けた回数が「' + text(node) + '」（view.current から ' + want + '）';
    if (ctx.root.querySelector('[data-start-class]')) return '不合格なのに始まる級があります';
    return { ok: true, detail: want };
  }, { screen: 'protest' });

  // ボタン：聞かれているとき（view.current.ask）は、主ボタン「もう一度受ける」（answer yes）がいちばん下、
  // 「あきらめる」（answer no）は2回押しで上の段。聞かれていないときは主ボタン「次へ」だけ
  ui.registerSelfTest('プロテスト：ボタンが actions のとおり（もう一度受けるが主ボタン、あきらめるは上の段で2回押し）', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const c = data.view.current;
    const primary = ctx.root.querySelectorAll('[data-primary]');
    if (primary.length !== 1) return '主ボタンが ' + primary.length + '個';
    const p = primary[0];
    const giveUp = ctx.root.querySelector('[data-action="give-up"]');
    const has = (yes) => data.actions.some((a) => a.type === 'answer' && a.yes === yes);
    if (c.ask) {
      if (!has(true) || !has(false)) return 'actions に answer の yes・no がありません';
      if (p.getAttribute('data-action') !== 'retry' || text(p) !== 'もう一度受ける') return '主ボタンが「' + text(p) + '」';
      if (!giveUp) return 'あきらめるがありません';
      if (!giveUp.hasAttribute('data-confirm')) return 'あきらめるが2回押しではありません';
      if (giveUp.hasAttribute('data-primary')) return 'あきらめるが主ボタンです';
      if (giveUp.getBoundingClientRect().bottom > p.getBoundingClientRect().top + 1) return 'あきらめるが主ボタンより下にあります';
      const note = ctx.root.querySelector('[data-giveup-note]');
      if (!note || !text(note)) return 'あきらめた先の注意の文がありません';
      const retry = ctx.root.querySelector('[data-retry-note]');
      if (!retry) return 'もう一度受けた先の文がありません';
      const nf = Dopa.config.career.noFightLabels[retry.getAttribute('data-retry-note')];
      if (!nf || text(retry).indexOf(nf) < 0) return 'もう一度受けた先の文に試合なしの理由（config.career.noFightLabels）がありません';
      const ending = findKey(Dopa.config.career.endings, note.getAttribute('data-giveup-note'));
      if (!ending || text(note).indexOf(ending.label) < 0) return 'あきらめた先の文に引退の形（config.career.endings）がありません';
      return { ok: true, detail: '主ボタン「' + text(p) + '」・上の段「' + text(giveUp) + '」' };
    }
    if (giveUp) return '聞かれていないのに、あきらめるがあります';
    if (p.getAttribute('data-action') !== 'next' || text(p) !== '次へ') return '主ボタンが「' + text(p) + '」';
    if (!data.actions.some((a) => a.type === 'next')) return 'actions に next がありません';
    return { ok: true, detail: '主ボタン「次へ」' };
  }, { screen: 'protest' });

  // 3回目の不合格（view.current の passed が偽で ask が偽。T-225）：受けた回数が上限、ここで引退になることと名鑑に残るか
  // （試しに next をかけた先の view.ending を config.career.endings に当てる）、主ボタン「次へ」だけ（もう一度受ける・あきらめるはない）。
  // ほかの形では、引退の知らせの文がない
  ui.registerSelfTest('プロテスト：3回目の不合格は引退の知らせと「次へ」だけ', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const c = data.view.current;
    const wrap = ctx.root.querySelector('[data-protest-form]');
    if (!wrap) return '形の目印（data-protest-form）がありません';
    const last = !c.passed && c.ask === false;
    const note = ctx.root.querySelector('[data-retire-note]');
    if (!last) {
      if (wrap.getAttribute('data-protest-form') === 'last') return '3回目の不合格ではないのに、形が last です';
      if (note) return '3回目の不合格ではないのに、引退の知らせの文があります';
      return { ok: true, detail: '3回目の不合格ではない（' + wrap.getAttribute('data-protest-form') + '）' };
    }
    if (wrap.getAttribute('data-protest-form') !== 'last') return '形が ' + wrap.getAttribute('data-protest-form') + '（3回目の不合格は last）';
    if (c.attempts !== c.maxAttempts) return '受けた回数 ' + c.attempts + ' が上限 ' + c.maxAttempts + ' ではありません';
    if (c.maxAttempts !== Dopa.config.career.proTest.maxAttempts) return '上限が config.career.proTest.maxAttempts と違います';
    const types = data.actions.map((a) => a.type);
    if (types.length !== 1 || types[0] !== 'next') return 'actions が next だけではありません: ' + types.join(',');
    const after = ui.game.preview(data, data.actions[0]);
    if (!after || after.phase !== 'result' || !after.ending) return '次へ の先が結果カード（局面 result）ではありません';
    const ending = findKey(Dopa.config.career.endings, after.ending);
    if (!ending) return '引退の形が config にありません: ' + after.ending;
    if (!note || note.getAttribute('data-retire-note') !== ending.key) return '引退の知らせの目印が ' + (note && note.getAttribute('data-retire-note')) + '（次へ の先は ' + ending.key + '）';
    if (text(note).indexOf('引退') < 0 || text(note).indexOf(ending.label) < 0) return '引退の知らせの文が「' + text(note) + '」（引退の形は ' + ending.label + '）';
    if (note.getAttribute('data-saved') !== (ending.saved ? 'yes' : 'no')) return '名鑑に残るかが config.career.endings の saved と違います';
    if (text(note).indexOf(ending.saved ? '名鑑に残る' : '名鑑に残らない') < 0) return '名鑑の文が「' + text(note) + '」';
    if (ctx.root.querySelector('[data-action="give-up"]') || ctx.root.querySelector('[data-action="retry"]')) return 'もう一度受ける・あきらめるがあります';
    if (ctx.root.querySelector('[data-confirm]')) return '2回押しのボタンがあります';
    const p = ctx.root.querySelector('[data-primary]');
    if (!p || p.getAttribute('data-action') !== 'next' || text(p) !== '次へ') return '主ボタンが「' + text(p) + '」';
    return { ok: true, detail: text(note) };
  }, { screen: 'protest' });

  // 主ボタンがいちばん下、「戻る」はない
  ui.registerSelfTest('プロテスト：主ボタンがいちばん下、戻るはない', function (ctx) {
    const p = ctx.root.querySelector('[data-primary]');
    if (!p) return '主ボタンがありません';
    if (ctx.root.querySelector('[data-action="back"]')) return '戻るがあります';
    const top = p.getBoundingClientRect().top;
    for (const n of ctx.root.querySelectorAll('#app *')) {
      if (p.contains(n) || n.contains(p)) continue;
      const r = n.getBoundingClientRect();
      if (r.height > 0 && r.bottom > top + 1) return '「' + text(n).slice(0, 12) + '」が主ボタンより下にあります';
    }
    return true;
  }, { screen: 'protest' });
  // 合否の演出（T-409）：見本 protest:reveal は data-fx="reveal" のまま止まり、合格（受けて合格・免除）の札の前の溜め
  // （3つの点 data-fx-scene="reveal" が札の中に見える）で、札の言葉と項目の表はまだ伏せてある（場所は取ってある）。
  // 不合格には段 reveal がない（溜めを置かない）
  ui.registerSelfTest('プロテスト：合否の演出の段（data-fx）が draft.fx のまま（T-409）', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const r = fxStage(ctx, data, 'reveal');
    if (r.done) return r.done;
    if (!data.view.current.passed) return '不合格に段 reveal があります';
    const stamp = ctx.root.querySelector('.pt-stamp');
    const drum = ctx.root.querySelector('[data-fx-scene="reveal"]');
    if (!drum || !stamp || !stamp.contains(drum)) return '札の中に溜めの点がありません';
    // 点は弾む順に濃さが違う（薄い点も数える）。visibility と大きさで見る
    const dots = Array.from(drum.children).filter((d) => getComputedStyle(d).visibility !== 'hidden' && d.getBoundingClientRect().width > 0);
    if (dots.length !== 3) return '溜めの点が ' + dots.length + '個';
    const word = ctx.root.querySelector('[data-result-label]');
    if (!word || shown(word) || getComputedStyle(word).visibility !== 'hidden') return '札の言葉が伏せてありません';
    if (!(word.getBoundingClientRect().height > 0)) return '札の言葉の場所が取ってありません';
    const facts = ctx.root.querySelector('[data-facts]');
    if (!facts || getComputedStyle(facts).visibility !== 'hidden') return '項目の表が伏せてありません';
    const d = drum.getBoundingClientRect();
    const w = word.getBoundingClientRect();
    if (d.top > w.bottom || d.bottom < w.top) return '溜めの点が札の言葉の場所にありません';
    return { ok: true, detail: '段 reveal：溜め（点3つ）、札の言葉と項目の表は伏せてある' };
  }, { screen: 'protest' });

  // 説明の文の折れ（T-412。持ち越しの3）：注意の文（もう一度受けた先・あきらめた先・ここで引退）が折れない箱（Dopa.ui.parts.phrases）に
  // 分かれ、箱をつなぐと文のまま。文の本体は行を詰める形（.phrases-fill。D-122 と同じ形）、終わりの括弧書きは丸ごと1つの箱
  // （ふつうの形。data-phrase-tail）。語のまとまりの小箱が小箱の中で2行に折れていない（1行の幅より長い小箱は除く。「プロ/テスト」を
  // 作らない）。行が欄の幅より手前で折れていない（WebKit の「右が余る」。括弧書きも、前の行に入るのに次の行へ回っていない）。
  // 聞かれている不合格には、あきらめた先の文が、3回目の不合格には、ここで引退の文が要る。合格・免除には注意の文がない
  ui.registerSelfTest('プロテスト：説明の文が折れない箱に分かれ、箱の中で折れず、行の手前で早く折れていない', function (ctx) {
    const root = ctx.root;
    const wrap = root.querySelector('[data-protest-form]');
    if (!wrap) return '画面の入れ物がありません';
    const form = wrap.getAttribute('data-protest-form');
    const texts = Array.prototype.slice.call(root.querySelectorAll('[data-retry-note], [data-giveup-note], [data-retire-note]'));
    if (form === 'ask' && !root.querySelector('[data-giveup-note]')) return 'あきらめた先の文がありません';
    if (form === 'last' && !root.querySelector('[data-retire-note]')) return 'ここで引退の文がありません';
    if ((form === 'pass') !== !texts.length) return form === 'pass' ? '合格・免除に注意の文があります' : '注意の文がありません（' + form + '）';
    for (const t of texts) {
      const ph = Array.prototype.filter.call(t.children, (n) => n.classList.contains('phrases'));
      if (!ph.length) return '折れない箱になっていない文：' + text(t).slice(0, 20);
      if (ph.map((n) => n.textContent).join('') !== t.textContent) return '箱をつなぐと文と違います：' + text(t).slice(0, 20);
      if (!ph[0].classList.contains('phrases-fill') || ph[0].hasAttribute('data-phrase-tail')) return '文の本体が行を詰める形（phrases-fill）になっていない：' + text(t).slice(0, 20);
      if (ph.length > 2) return '箱の並びが ' + ph.length + 'つ（本体と括弧書きの2つまで）：' + text(t).slice(0, 20);
      if (ph[1] && (!ph[1].hasAttribute('data-phrase-tail') || ph[1].classList.contains('phrases-fill') || !/^（.*）$/.test(ph[1].textContent))) return '括弧書きが丸ごと1つの箱（data-phrase-tail）になっていない：' + text(t).slice(0, 20);
    }
    const r = ui.phraseProblems(root);
    const f = ui.phraseFillProblems(root);
    const tl = ui.phraseTailProblems(root);
    const bad = r.bad.concat(f.bad, tl.bad);
    if (bad.length) return bad.slice(0, 5).join(' / ') + (bad.length > 5 ? ' ほか' + (bad.length - 5) + '件' : '');
    return { ok: true, detail: texts.length ? '文' + texts.length + '・箱' + r.boxes + '（1行より長い箱 ' + r.long + '）・行の折れ ' + f.breaks + '・括弧書き ' + tl.tails + '（次の行 ' + tl.wrapped + '）' : '注意の文なし（' + form + '）' };
  }, { screen: 'protest' });
})(typeof globalThis !== 'undefined' ? globalThis : this);
