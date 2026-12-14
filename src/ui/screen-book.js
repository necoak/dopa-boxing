'use strict';
// 選手名鑑の画面（T-216。企画書12節「引退」の保存の行、15節「記録と称号」、17節「画面一覧」の選手名鑑。D-071・D-072）。
// 上の行は見出しだけ。先頭に通算の記録（Dopa.save.summary の値をそのまま）、上限の知らせ（Dopa.save.isFull のときだけ）、
// 並べ替え4つ（評価・最高位・防衛回数・作成日。部品は src/ui/sortbar.js の ui.sortBar.boxerKeys）、選手のカードの一覧
// （部品は src/ui/boxercard.js）、いちばん下に主ボタン「タイトルへ戻る」（game.toTitle）。
//
// - 名鑑の中身は進行の game.saved（保存した選手の配列。起動のときに Dopa.ui.store.load() で読んだもの。T-302。見本は見本の名鑑）
// - 最初の順は作成日の新しい順。同じボタンをもう一度押すと逆の順（完了条件2。D-072）
// - 「削除」はカードごとの2回押し（data-confirm。完了条件3）。1回目でそのカードが確かめの見た目になり（data-armed。ほかのカードの
//   確かめは外れる）、2回目で消える。消したあとの一覧は Dopa.save.remove の records（画面で配列を組み替えない。T-171）。
//   2回目で Dopa.ui.store.write に消したあとの名鑑を渡し（T-302。本体と控えに書く）、書けたときだけ game.saved を替えてカードを消す。
//   書けなかったら（例外・使えない）、game.saved も localStorage も前のまま、カードも消さず、上の行の下に1行の知らせ
//   （[data-store-notice="failed"]。部品は src/ui/store.js の ui.storeNotice）。読み書きしない起動（見本・?screen=・?seed=。
//   store.write が reason 'off'）では、M2 のとおり画面の中だけで消し、game.saved は書き換えない（自己テストが描き直して元に戻せる）。
//   確かめの見た目のカードの id は進行の game.bookArmed に書く（見本 book:delete が入れる）
// - 一覧（.scroll）だけが中で縦に動き、通算の記録・並べ替え・主ボタンは動かない（完了条件6）
// - 重くしない（完了条件7）：カードは最初に1度だけ作り、id で取っておく。並べ替えと削除は、作ってあるカードを並べ直すだけ
//   （一覧の描き直しは1回の操作で1度）。Dopa.save.summary は初めて描くときと削除のときに1回ずつ、Dopa.save.remove は削除のときに1回
//
// ui.bookStats = { firstMs, lastMs, lastOp, listRenders, cards, summaryCalls, removeCalls }（自己テストと e2e が読む）
//   firstMs：初めて描くのにかかった時間（ms。render の始めから、#app に入れて配置を計算し終えるまで）。
//   lastMs・lastOp：最後の操作（'sort' / 'arm' / 'delete' / 'deleteFailed'〔書けなかった。T-302〕）にかかった時間。listRenders：一覧を並べた回数（最初の1回を含む）。
//   cards：いまのカードの枚数。summaryCalls・removeCalls：この画面が Dopa.save.summary・remove を呼んだ回数
// ui.bookCtl.redraw()：いまの game.saved と game.bookArmed で描き直す（自己テストが、削除を試したあと元に戻すのに使う）

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  const TEXT = {
    head: '選手名鑑',
    count: (n) => n + '人',
    countOf: (max) => '（上限 ' + max + '人）',
    saved: '保存',
    titleWins: '王座獲得数',
    best: '最高位',
    defenses: '通算の防衛',
    record: '通算戦績',
    bestTotal: '最高総合',
    bestStreak: '最長連勝',
    honorable: '勇退',
    times: (n) => n + '回',
    people: (n) => n + '人',
    streak: (n) => n + '連勝',
    full: (max) => '名鑑がいっぱいです（' + max + '人）。上限のまま引退すると、名鑑の1人と入れ替えるかを選べます',
    empty: 'まだ選手がいません',
    // 説明の1行は、読点のあとでだけ折れる（幅320 で「残り／ます」と語の途中で折れないように。T-220 の回の宿題）
    emptyNote: ['ドクターストップ以外で引退した選手が、', 'ここに残ります'],
    del: '削除',
    failed: ['削除を保存できませんでした', '（名鑑は前のまま）'],
    delArmed: ['もう一度', '押すと削除'],
    back: 'タイトルへ戻る',
  };
  ui.bookText = TEXT;

  function now() {
    return global.performance && typeof global.performance.now === 'function' ? global.performance.now() : Date.now();
  }

  // 通算の記録の1項目
  function cell(P, key, head, attr) {
    const box = P.el('div', 'bk-cell bk-cell-' + key);
    const h = P.el('span', 'bk-cell-head', head);
    h.setAttribute('data-nowrap', '');
    box.appendChild(h);
    const v = P.el('span', 'bk-cell-value');
    v.setAttribute('data-label', '');
    v.setAttribute('data-nowrap', '');
    v.setAttribute('data-sum', attr);
    box.appendChild(v);
    return { box, value: v };
  }

  function render(root, ctx) {
    const started = now();
    const P = ui.parts;
    const C = ui.boxerCard;
    const game = ctx.game;
    const config = ctx.config;
    const save = Dopa.save;
    if (!save || typeof save.summary !== 'function' || typeof save.remove !== 'function') throw new Error('保存の入口（Dopa.save）が読めていません');
    const max = (config.storage || {}).maxBoxers;

    // 名鑑の中身（画面の中だけの写し。削除で Dopa.save.remove の records に替わる）
    let records = game && Array.isArray(game.saved) ? game.saved.slice() : [];
    let armed = game && game.bookArmed && records.some((r) => r.id === game.bookArmed) ? game.bookArmed : null;
    if (game) game.bookArmed = armed;

    const stats = { firstMs: null, lastMs: null, lastOp: null, listRenders: 0, cards: records.length, summaryCalls: 0, removeCalls: 0 };
    ui.bookStats = stats;

    const page = P.el('div', 'screen book');
    page.appendChild(P.topRow(TEXT.head));

    // 削除を書けなかったときの知らせ（T-302）。書けなかったときだけ出す
    let failNotice = null;
    function showFailed() {
      if (failNotice) return;
      failNotice = ui.storeNotice.build('failed', TEXT.failed);
      page.insertBefore(failNotice, page.children[1] || null);
    }

    // ---- 通算の記録 ----
    const head = P.el('div', 'bk-summary');
    head.setAttribute('data-summary', '');
    const countRow = P.el('div', 'bk-count-row');
    const countHead = P.el('span', 'bk-count-head', TEXT.saved);
    countHead.setAttribute('data-label', '');
    countRow.appendChild(countHead);
    const count = P.el('span', 'bk-count');
    count.setAttribute('data-count', '');
    count.setAttribute('data-nowrap', '');
    countRow.appendChild(count);
    const countMax = P.el('span', 'bk-count-max', TEXT.countOf(max));
    countMax.setAttribute('data-nowrap', '');
    countRow.appendChild(countMax);
    head.appendChild(countRow);
    const grid = P.el('div', 'bk-grid');
    const cells = {
      titleWins: cell(P, 'titleWins', TEXT.titleWins, 'titleWins'),
      bestTitle: cell(P, 'bestTitle', TEXT.best, 'bestTitle'),
      defenses: cell(P, 'defenses', TEXT.defenses, 'defenses'),
      record: cell(P, 'record', TEXT.record, 'record'),
      bestTotal: cell(P, 'bestTotal', TEXT.bestTotal, 'bestTotal'),
      bestStreak: cell(P, 'bestStreak', TEXT.bestStreak, 'bestStreak'),
      honorable: cell(P, 'honorable', TEXT.honorable, 'honorable'),
    };
    Object.keys(cells).forEach((k) => grid.appendChild(cells[k].box));
    head.appendChild(grid);
    page.appendChild(head);

    const full = P.el('p', 'bk-full', TEXT.full(max));
    full.setAttribute('data-full', '');
    page.appendChild(full);

    const empty = P.el('div', 'bk-empty');
    empty.setAttribute('data-empty', '');
    const line = P.el('p', 'bk-empty-text', TEXT.empty);
    line.setAttribute('data-label', '');
    empty.appendChild(line);
    const note = P.el('p', 'bk-empty-note');
    TEXT.emptyNote.forEach((t) => note.appendChild(P.el('span', 'bk-empty-chunk', t)));
    empty.appendChild(note);
    page.appendChild(empty);

    // ---- 並べ替えと一覧 ----
    const cards = {};
    const dels = {};
    const list = P.el('div', 'scroll bk-list');
    list.setAttribute('data-book-list', '');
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
    const fill = P.el('div', 'screen-fill');
    page.appendChild(fill);

    const back = P.button('btn-primary bk-back', TEXT.back, () => {
      if (game && typeof game.toTitle === 'function') game.toTitle();
      else ui.show('title');
    });
    back.setAttribute('data-primary', '');
    back.setAttribute('data-action', 'toTitle');
    page.appendChild(back);

    // 測る時間に、配置の計算（レイアウト）までを含める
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

    function setText(node, value) {
      node.textContent = value;
    }

    // 通算の記録・人数・上限の知らせ・空の1行（Dopa.save.summary を1回）
    function paintHead() {
      const s = save.summary(records);
      stats.summaryCalls += 1;
      setText(count, TEXT.count(s.count));
      setText(cells.titleWins.value, String(s.titleWins));
      setText(cells.bestTitle.value, C.bestLabel(config, { bestTitle: s.bestTitle }));
      setText(cells.defenses.value, TEXT.times(s.defenses));
      setText(cells.record.value, C.recordText({ record: s.record }));
      setText(cells.bestTotal.value, String(s.bestTotal));
      setText(cells.bestStreak.value, TEXT.streak(s.bestStreak));
      setText(cells.honorable.value, TEXT.people(s.honorable));
      const some = records.length > 0;
      page.classList.toggle('is-empty', !some);
      grid.hidden = !some;
      bar.node.hidden = !some;
      list.hidden = !some;
      empty.hidden = some;
      fill.hidden = some;
      full.hidden = !save.isFull(records);
    }

    function paintArmed(id, on) {
      const card = cards[id];
      const b = dels[id];
      if (!card || !b) return;
      card.classList.toggle('is-armed', on);
      b.textContent = '';
      if (on) {
        b.setAttribute('data-armed', '');
        TEXT.delArmed.forEach((t) => {
          const s = P.el('span', 'bk-del-line', t);
          s.setAttribute('data-nowrap', '');
          b.appendChild(s);
        });
      } else {
        b.removeAttribute('data-armed');
        b.textContent = TEXT.del;
      }
    }

    function press(id) {
      const t = now();
      if (armed !== id) {
        if (armed) paintArmed(armed, false);
        armed = id;
        if (game) game.bookArmed = id;
        paintArmed(id, true);
        flush();
        stats.lastOp = 'arm';
        stats.lastMs = now() - t;
        return;
      }
      const out = save.remove(records, id);
      stats.removeCalls += 1;
      armed = null;
      if (game) game.bookArmed = null;
      if (!out || !out.ok) {
        paintArmed(id, false);
        return;
      }
      // 本体と控えに書く（T-302）。書けたときだけ game.saved を替える。読み書きしない起動（'off'）は画面の中だけ
      const written = ui.store ? ui.store.write(out.records) : { ok: false, reason: 'off' };
      if (written.ok) {
        if (game) game.saved = out.records;
      } else if (written.reason !== 'off') {
        paintArmed(id, false);
        showFailed();
        flush();
        stats.lastOp = 'deleteFailed';
        stats.lastMs = now() - t;
        return;
      }
      records = out.records;
      delete cards[id];
      delete dels[id];
      const keep = list.scrollTop;
      placeCards();
      paintHead();
      list.scrollTop = keep;
      flush();
      stats.lastOp = 'delete';
      stats.lastMs = now() - t;
    }

    records.forEach((r) => {
      const card = C.build(r, config, { tag: 'div' });
      const b = P.button('btn-sub bk-del', TEXT.del, () => press(r.id));
      b.setAttribute('data-confirm', '');
      b.setAttribute('data-delete', r.id);
      card.node.appendChild(b);
      cards[r.id] = card.node;
      dels[r.id] = b;
    });
    placeCards();
    if (armed) paintArmed(armed, true);
    paintHead();

    root.appendChild(page);
    flush();
    stats.firstMs = now() - started;
  }

  ui.bookCtl = {
    redraw() {
      const root = global.document.getElementById('app');
      root.textContent = '';
      render(root, { config: Dopa.config, game: ui.game || null });
    },
  };

  ui.registerScreen('book', { render, presets: ui.presets ? ui.presets.names('book') : [] });
})(typeof globalThis !== 'undefined' ? globalThis : this);
