'use strict';
// 保存がいっぱいの画面（T-220。企画書12節「引退」の保存の行〔上限のときの入れ替え〕、17節「画面一覧」の保存がいっぱい。D-063・D-072）。
// 保存が上限のまま引退したときだけ、結果カードのあとに出す（T-306：結果カードの「もう一度遊ぶ」「タイトルへ」から。
// どちらを押したかは game.savefull.dest〔'mode' / 'title'〕。見本から開いたときは dest がなく、title とみる）。
//
// 画面は2つの形（進行の game.savefull.view）：
//   'entry' 入口：見出し、名鑑が上限（Dopa.config.storage.maxBoxers 人）に達していることの知らせ、新しい選手の要点（カードの部品
//           src/ui/boxercard.js）、上の段に「保存しないで終える」（2回押し）、いちばん下に主ボタン「消す選手を選ぶ」（一覧へ）
//   'list'  一覧：消す選手の知らせ（一覧の外。確かめの見た目のときは消す選手の名前と新しい選手の名前）、並べ替え4つ
//           （T-216 と同じ部品 ui.sortBar.boxerKeys。最初は作成日の新しい順、押し直すと逆）、名鑑の選手のカード（押して選ぶ
//           button。data-confirm）、いちばん下に主ボタン「選ばずに戻る」（入口へ）
//
// - カードは2回押し：1回目でそのカードが確かめの見た目（data-armed。ほかのカードの確かめは外れる）になり、知らせに消す選手の名前が出る。
//   2回目で決まる（T-306。game.decideSavefull〔src/ui/game.js〕）：新しい名鑑は Dopa.save.replace（画面で配列を組み替えない。1回だけ呼ぶ）。
//   それを Dopa.ui.store.write（src/ui/store.js。本体と控え）で書き、書けたときだけ game.saved を替え、行き先へ進む
//   （'mode' はもう一度遊ぶ、'title' はタイトル）。書けなかったら行き先の画面の上に [data-store-notice="failed"] の1行。
//   読み書きしない起動（見本・?screen=。store.write が 'off'）では書かず、game.saved も替えずに行き先へ（M2 と同じ見た目と動き）
// - 「保存しないで終える」は2回押し：1回目は確かめの見た目（新しい選手が名鑑に残らないこと）になるだけ。2回目で何も書かずに行き先へ
//   （game.skipSavefull）
// - 書くのは「決めたとき」だけ。入口・一覧・確かめの見た目では書かない（決める前に閉じたら、前の名鑑のまま。企画書12節）
// - 一覧（.scroll）だけが中で縦に動き、知らせ・並べ替え・主ボタンは動かない（完了条件7）
// - 重くしない（完了条件8）：カードは一覧を開いたときに1度だけ作り、id で取っておく。並べ替えは並べ直すだけ（一覧の描き直しは
//   1回の操作で1度）。確かめの見た目は、前のカードと押したカードの2枚と知らせだけを塗り替える（一覧は描き直さない）
//
// ui.savefullStats = { firstMs, lastMs, lastOp, listRenders, cards, replaceCalls, result }（自己テストと e2e が読む）
//   firstMs：初めて描くのにかかった時間（ms。render の始めから、#app に入れて配置を計算し終えるまで。入口と一覧のそれぞれで測る）。
//   lastMs・lastOp：最後の操作（'sort' / 'arm' / 'replace'）にかかった時間。listRenders：一覧を並べた回数（最初の1回を含む）。
//   cards：いまのカードの枚数。replaceCalls：この画面が Dopa.save.replace を呼んだ回数。
//   result：決まったときの { ok, reason, count, removedId, addedId, write }（write は store.write の答え：'ok' / 'off' / 'unavailable' /
//   'failed'。e2e が確かめに使う）
// ui.savefullCtl.redraw()：いまの game.savefull と game.saved で描き直す（入口と一覧の切り替えと、自己テストが元に戻すのに使う）

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  const TEXT = {
    head: '保存がいっぱい',
    listHead: '消す選手を選ぶ',
    full: (max) => '名鑑が上限の' + max + '人に達しています',
    fullNote: '名鑑の1人を消すと、新しい選手を保存できます',
    fresh: '新しい選手',
    skip: '保存しないで終える',
    skipArmed: ['もう一度押すと', '保存しないで終える'],
    skipNote: '新しい選手は名鑑に残りません',
    pick: '消す選手を選ぶ',
    back: '選ばずに戻る',
    choose: '消す選手を1人選んでください',
    swapNew: (name) => '空いたところに「' + name + '」が入ります',
    armedHead: '消す選手',
    armedNote: (name) => 'もう一度押すと決まり、「' + name + '」が入ります',
    del: '消す',
    delArmed: ['もう一度', '押すと消す'],
  };
  ui.savefullText = TEXT;

  function now() {
    return global.performance && typeof global.performance.now === 'function' ? global.performance.now() : Date.now();
  }

  function stateOf(game) {
    const s = (game && game.savefull) || {};
    return { record: s.record || null, view: s.view === 'list' ? 'list' : 'entry', armed: s.armed || null, skip: !!s.skip, dest: s.dest === 'mode' ? 'mode' : 'title' };
  }

  function write(game, patch) {
    if (!game) return;
    game.savefull = Object.assign({}, game.savefull || {}, patch);
  }

  function lines(P, node, list, cls) {
    node.textContent = '';
    list.forEach((t) => {
      const s = P.el('span', cls, t);
      s.setAttribute('data-nowrap', '');
      node.appendChild(s);
    });
  }

  function redraw() {
    const root = global.document.getElementById('app');
    root.textContent = '';
    render(root, { config: Dopa.config, game: ui.game || null });
  }

  // 「保存しないで終える」の2回目：何も書かずに行き先へ（T-306）
  function skipOut(game) {
    if (game && typeof game.skipSavefull === 'function') game.skipSavefull();
    else ui.show('title');
  }

  // ---- 入口 ----
  function renderEntry(root, ctx, st, stats, started) {
    const P = ui.parts;
    const C = ui.boxerCard;
    const game = ctx.game;
    const max = (ctx.config.storage || {}).maxBoxers;
    const page = P.el('div', 'screen savefull sf-entry');
    page.appendChild(P.topRow(TEXT.head));

    const full = P.el('div', 'sf-full');
    full.setAttribute('data-full', '');
    const fullText = P.el('p', 'sf-full-text', TEXT.full(max));
    fullText.setAttribute('data-label', '');
    full.appendChild(fullText);
    full.appendChild(P.el('p', 'sf-full-note', TEXT.fullNote));
    page.appendChild(full);

    if (st.record) {
      const box = P.el('div', 'sf-fresh');
      box.setAttribute('data-fresh', '');
      const h = P.el('p', 'sf-fresh-head', TEXT.fresh);
      h.setAttribute('data-label', '');
      box.appendChild(h);
      box.appendChild(C.build(st.record, ctx.config, { tag: 'div' }).node);
      page.appendChild(box);
    }

    page.appendChild(P.el('div', 'screen-fill'));

    const skip = P.button('btn-sub sf-skip', null, () => {
      if (!stateOf(game).skip) {
        write(game, { skip: true });
        paintSkip(true);
        return;
      }
      write(game, { skip: false });
      skipOut(game);
    });
    skip.setAttribute('data-confirm', '');
    skip.setAttribute('data-action', 'skip');
    const skipNote = P.el('p', 'sf-skip-note', TEXT.skipNote);
    skipNote.setAttribute('data-skip-note', '');
    function paintSkip(on) {
      if (on) {
        skip.setAttribute('data-armed', '');
        lines(P, skip, TEXT.skipArmed, 'sf-skip-line');
      } else {
        skip.removeAttribute('data-armed');
        skip.textContent = TEXT.skip;
      }
      skipNote.hidden = !on;
    }
    paintSkip(st.skip);
    page.appendChild(skipNote);
    page.appendChild(skip);

    const go = P.button('btn-primary sf-go', TEXT.pick, () => {
      write(game, { view: 'list', skip: false, armed: null });
      redraw();
    });
    go.setAttribute('data-primary', '');
    go.setAttribute('data-action', 'pick');
    page.appendChild(go);

    root.appendChild(page);
    stats.cards = 0;
    stats.layout = page.offsetHeight; // 測る時間に配置の計算を含める
    stats.firstMs = now() - started;
  }

  // ---- 一覧 ----
  function renderList(root, ctx, st, stats, started) {
    const P = ui.parts;
    const C = ui.boxerCard;
    const game = ctx.game;
    const config = ctx.config;
    const save = Dopa.save;
    if (!save || typeof save.replace !== 'function') throw new Error('保存の入口（Dopa.save）が読めていません');
    const records = game && Array.isArray(game.saved) ? game.saved.slice() : [];
    const byId = {};
    records.forEach((r) => {
      byId[r.id] = r;
    });
    let armed = st.armed && byId[st.armed] ? st.armed : null;
    write(game, { armed });
    const freshName = st.record ? st.record.name : '';

    const page = P.el('div', 'screen savefull sf-list-page');
    page.appendChild(P.topRow(TEXT.listHead));

    // 消す選手の知らせ（一覧の外。一覧を動かしても見える）
    const info = P.el('div', 'sf-info');
    info.setAttribute('data-pick-info', '');
    const infoHead = P.el('p', 'sf-info-head');
    infoHead.setAttribute('data-label', '');
    const infoName = P.el('span', 'sf-info-name');
    infoName.setAttribute('data-remove-name', '');
    const infoNote = P.el('p', 'sf-info-note');
    infoNote.setAttribute('data-fresh-name', freshName);
    info.appendChild(infoHead);
    info.appendChild(infoNote);
    page.appendChild(info);

    function paintInfo() {
      info.classList.toggle('is-armed', !!armed);
      infoHead.textContent = '';
      if (armed) {
        const h = P.el('span', 'sf-info-label', TEXT.armedHead);
        h.setAttribute('data-nowrap', '');
        infoHead.appendChild(h);
        infoName.textContent = byId[armed].name;
        infoHead.appendChild(infoName);
        infoNote.textContent = TEXT.armedNote(freshName);
      } else {
        infoHead.textContent = TEXT.choose;
        infoNote.textContent = TEXT.swapNew(freshName);
      }
    }

    const cards = {};
    const marks = {};
    const list = P.el('div', 'scroll sf-list');
    list.setAttribute('data-savefull-list', '');
    const bar = ui.sortBar.create({
      keys: ui.sortBar.boxerKeys(config, (r) => r),
      initial: { key: 'created', desc: true },
      onChange: () => {
        const t = now();
        placeCards();
        list.scrollTop = 0;
        flush();
        stats.lastOp = 'sort';
        stats.lastMs = now() - t;
      },
    });
    page.appendChild(bar.node);
    page.appendChild(list);

    const back = P.button('btn-primary sf-back', TEXT.back, () => {
      write(game, { view: 'entry', armed: null, skip: false });
      redraw();
    });
    back.setAttribute('data-primary', '');
    back.setAttribute('data-action', 'back');
    page.appendChild(back);

    function flush() {
      return page.offsetHeight + list.scrollHeight;
    }

    function placeCards() {
      const frag = global.document.createDocumentFragment();
      bar.order(records).forEach((r) => frag.appendChild(cards[r.id]));
      list.textContent = '';
      list.appendChild(frag);
      stats.listRenders += 1;
      stats.cards = records.length;
    }

    function paintArmed(id, on) {
      const card = cards[id];
      if (!card) return;
      card.classList.toggle('is-armed', on);
      if (on) {
        card.setAttribute('data-armed', '');
        lines(P, marks[id], TEXT.delArmed, 'sf-mark-line');
      } else {
        card.removeAttribute('data-armed');
        marks[id].textContent = TEXT.del;
      }
    }

    function press(id) {
      const t = now();
      if (armed !== id) {
        if (armed) paintArmed(armed, false);
        armed = id;
        write(game, { armed: id });
        paintArmed(id, true);
        paintInfo();
        flush();
        stats.lastOp = 'arm';
        stats.lastMs = now() - t;
        return;
      }
      // 2回目で決まる（T-306。game.decideSavefull：Dopa.save.replace の名鑑を書き、行き先へ進む）。先に確かめを外しておく
      write(game, { armed: null });
      stats.replaceCalls += 1;
      stats.lastOp = 'replace';
      const out = game.decideSavefull(id);
      stats.lastMs = now() - t;
      stats.result = {
        ok: !!(out && out.ok),
        reason: out ? out.reason : null,
        count: out && out.records ? out.records.length : null,
        removedId: out && out.removed ? out.removed.id : null,
        addedId: st.record ? st.record.id : null,
        write: out ? out.write : null,
      };
      if (!out || !out.ok) write(game, { armed: id });
    }

    records.forEach((r) => {
      const card = C.build(r, config, { tag: 'button' });
      card.node.classList.add('sf-card');
      card.node.setAttribute('data-confirm', '');
      card.node.addEventListener('click', () => press(r.id));
      const mark = P.el('span', 'sf-mark', TEXT.del);
      mark.setAttribute('data-pick-mark', '');
      card.node.appendChild(mark);
      cards[r.id] = card.node;
      marks[r.id] = mark;
    });
    placeCards();
    if (armed) paintArmed(armed, true);
    paintInfo();

    root.appendChild(page);
    flush();
    stats.firstMs = now() - started;
  }

  function render(root, ctx) {
    const started = now();
    const st = stateOf(ctx.game);
    const stats = { view: st.view, firstMs: null, lastMs: null, lastOp: null, listRenders: 0, cards: 0, replaceCalls: 0, result: null };
    ui.savefullStats = stats;
    root.setAttribute('data-savefull-view', st.view);
    if (st.view === 'list') renderList(root, ctx, st, stats, started);
    else renderEntry(root, ctx, st, stats, started);
  }

  ui.savefullCtl = { redraw };

  ui.registerScreen('savefull', { render, presets: ui.presets ? ui.presets.names('savefull') : [] });
})(typeof globalThis !== 'undefined' ? globalThis : this);
