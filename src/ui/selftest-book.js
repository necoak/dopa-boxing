'use strict';
// 選手名鑑の画面だけの自己テスト（T-216）。検査用の1枚（dist/index.test.html）にだけ入る。
// 全画面に共通の項目は src/ui/selftest.js、登録口は src/ui/testapi.js。
// 正は保存の記録（Dopa.ui.book.current().records。見本は seniorRecords で本物のエンジンが作ったもの）と Dopa.save・config。
// 画面がそれをそのまま出しているか、並べ替えの順が保存の記録の値どおりかを見る。並べ替えの順の確かめは、画面の比べ方
// （最高位は Dopa.save.summary に任せる）とは別に、ここで config の並びから書く（同じ比べ方どうしで比べない）。
// 並べ替えを押すと順が変わる・削除の2回押しで消える・タイトルとの行き来の【動き】は、押して確かめるので e2e（tests/e2e/）が見る。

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

  function stateOf() {
    const st = ui.book && ui.book.current();
    return st && Array.isArray(st.records) ? st : null;
  }

  function recordText(r) {
    return `${r.w}勝${r.l}敗${r.d}分 ${r.ko}KO`;
  }

  // 最高位の高さ（画面とは別に書く：王座に届かなかった2つ〔届かず・ランカー〕の上に、config.career.titles の並び）
  function bestPlace(key) {
    const order = ['none', 'ranked'].concat(Dopa.config.career.titles.map((t) => t.key));
    return order.indexOf(key);
  }

  // 並べ替えのキーごとの「高さ」（大きいほど上に並ぶ）
  function height(key, r) {
    const ranks = Dopa.config.ranks;
    if (key === 'rank') return ranks.length - ranks.findIndex((x) => x.rank === r.rank);
    if (key === 'best') return bestPlace(r.bestTitle);
    if (key === 'defenses') return r.defenses || 0;
    return r.createdAt || 0;
  }

  // 並びが key の順（同じなら作成日の新しい順）になっているか。なっていなければ理由
  function orderProblem(list, key) {
    for (let i = 1; i < list.length; i++) {
      const a = list[i - 1];
      const b = list[i];
      const ha = height(key, a);
      const hb = height(key, b);
      if (ha < hb) return i + '番目（' + a.name + '）と ' + (i + 1) + '番目（' + b.name + '）の ' + key + ' の順が逆';
      if (ha === hb && (a.createdAt || 0) < (b.createdAt || 0)) return i + '番目と ' + (i + 1) + '番目の ' + key + ' が同じで、作成日の新しい順になっていない';
    }
    return '';
  }

  // 通算の記録：Dopa.save.summary の値と同じ（最高位の表示名は Dopa.save.bestTitleLabel）
  ui.registerSelfTest('名鑑：通算の記録が Dopa.save.summary の値と同じ', function (ctx) {
    const st = stateOf();
    if (!st) return '名鑑の状態（Dopa.ui.book.current）が読めません';
    const box = ctx.root.querySelector('[data-summary]');
    if (!st.records.length) return box ? '保存0人なのに通算の記録があります' : { ok: true, detail: '保存0人（通算の記録は出さない）' };
    if (!box) return '通算の記録（data-summary）がありません';
    const s = Dopa.save.summary(st.records);
    const want = {
      titleHolders: s.titleHolders + '人',
      bestTitle: Dopa.save.bestTitleLabel(s.bestTitle),
      defenses: s.defenses + '回',
      record: recordText(s.record),
      bestTotal: String(s.bestTotal),
      bestStreak: s.bestStreak + '連勝',
      honorable: s.honorable + '人',
    };
    const keys = Object.keys(want);
    const cells = box.querySelectorAll('[data-sum]');
    if (cells.length !== keys.length) return '通算の記録の項目が ' + cells.length + 'つ（狙いは ' + keys.length + 'つ）';
    for (const k of keys) {
      const cell = box.querySelector('[data-sum="' + k + '"]');
      if (!cell) return '通算の記録に ' + k + ' がありません';
      const v = text(cell.querySelector('[data-sum-value]'));
      if (v !== want[k]) return '通算の記録の ' + k + ' が「' + v + '」（summary からは「' + want[k] + '」）';
      if (!text(cell.querySelector('[data-label]'))) return '通算の記録の ' + k + ' に項目名がありません';
    }
    if (!want.bestTitle) return '最高位の表示名が空です';
    return { ok: true, detail: keys.map((k) => want[k]).join('・') };
  }, { screen: 'book' });

  // カード：保存の記録の全員が、並べ替えの順に並び、名前・評価ランク・最高位・防衛・戦績・終わり方・王座経験者の印・「削除」が出ている
  ui.registerSelfTest('名鑑：カードが並べ替えの順に並び、項目と「削除」が出ている', function (ctx) {
    const st = stateOf();
    if (!st) return '名鑑の状態（Dopa.ui.book.current）が読めません';
    const config = Dopa.config;
    const cards = Array.prototype.slice.call(ctx.root.querySelectorAll('[data-boxer]'));
    if (!st.records.length) {
      if (cards.length) return '保存0人なのにカードが ' + cards.length + '枚あります';
      return ctx.root.querySelector('[data-empty]') && text(ctx.root.querySelector('[data-empty]')) ? { ok: true, detail: '保存0人の1行' } : '保存0人の1行（data-empty）がありません';
    }
    if (ctx.root.querySelector('[data-empty]')) return '選手がいるのに保存0人の1行があります';
    if (cards.length !== st.records.length) return 'カードが ' + cards.length + '枚（保存は ' + st.records.length + '人）';
    const byId = {};
    for (const r of st.records) byId[r.id] = r;
    const shown = [];
    for (let i = 0; i < cards.length; i++) {
      const c = cards[i];
      const who = (i + 1) + '枚目';
      const r = byId[c.getAttribute('data-boxer')];
      if (!r) return who + 'の id ' + c.getAttribute('data-boxer') + ' が保存の記録にありません';
      if (shown.indexOf(r) >= 0) return who + 'が2回出ています';
      shown.push(r);
      if (text(c.querySelector('[data-name]')) !== r.name) return who + 'の名前が違います';
      const rank = c.querySelector('[data-rank]');
      if (!rank || rank.getAttribute('data-rank') !== r.rank || text(rank) !== r.rank) return who + 'の評価ランクが「' + text(rank) + '」（記録は ' + r.rank + '）';
      const best = c.querySelector('[data-best]');
      const bestLabel = Dopa.save.bestTitleLabel(r.bestTitle);
      if (!best || best.getAttribute('data-best') !== r.bestTitle || !bestLabel || text(best) !== bestLabel) return who + 'の最高位が「' + text(best) + '」（Dopa.save.bestTitleLabel は「' + bestLabel + '」）';
      const champion = !!findKey(config.career.titles, r.bestTitle);
      if (champion !== c.hasAttribute('data-champion') || champion !== !!c.querySelector('[data-champion-mark]')) return who + 'の王座経験者の印が違います（最高位 ' + r.bestTitle + '）';
      const def = c.querySelector('[data-defenses]');
      if (!def || def.getAttribute('data-defenses') !== String(r.defenses || 0) || text(def) !== (r.defenses || 0) + '回') return who + 'の防衛の回数が「' + text(def) + '」（記録は ' + r.defenses + '）';
      if (text(c.querySelector('[data-record]')) !== recordText(r.record)) return who + 'の戦績が「' + text(c.querySelector('[data-record]')) + '」（記録は ' + recordText(r.record) + '）';
      const ending = c.querySelector('[data-ending]');
      const endDef = findKey(config.career.endings, r.ending);
      if (!ending || !endDef || ending.getAttribute('data-ending') !== r.ending || text(ending) !== endDef.label) return who + 'の終わり方が「' + text(ending) + '」（config は ' + (endDef ? endDef.label : r.ending) + '）';
      const del = c.querySelector('[data-action="delete"]');
      if (!del || !del.hasAttribute('data-confirm') || del.getAttribute('data-delete') !== r.id) return who + 'の「削除」が2回押し（data-confirm）になっていません';
      if (del.hasAttribute('data-primary')) return who + 'の「削除」が主ボタンになっています';
    }
    const problem = orderProblem(shown, st.sort);
    if (problem) return problem;
    return { ok: true, detail: cards.length + '枚、並べ替え ' + st.sort };
  }, { screen: 'book' });

  // 並べ替えのボタン：4つ（評価・最高位・防衛回数・作成日）で、いまの並べ替えのボタンだけが選ばれている。
  // 画面の並べ替えの比べ方（Dopa.ui.book.order）を、4つのキーで見本の20人にかけ、ここで書いた順の決まりと突き合わせる
  ui.registerSelfTest('名鑑：並べ替えが4つあり、どのキーでも保存の記録の値の順に並ぶ', function (ctx) {
    const st = stateOf();
    if (!st) return '名鑑の状態（Dopa.ui.book.current）が読めません';
    const want = ['評価', '最高位', '防衛回数', '作成日'];
    const buttons = Array.prototype.slice.call(ctx.root.querySelectorAll('[data-action="sort"]'));
    if (!st.records.length) {
      if (buttons.length) return '保存0人なのに並べ替えのボタンがあります';
    } else {
      if (buttons.map(text).join('・') !== want.join('・')) return '並べ替えのボタンが「' + buttons.map(text).join('・') + '」';
      const on = buttons.filter((b) => b.getAttribute('aria-pressed') === 'true');
      if (on.length !== 1 || on[0].getAttribute('data-sort') !== st.sort || !on[0].hasAttribute('data-sort-active')) return '選ばれている並べ替えのボタンが、いまの並べ替え ' + st.sort + ' と合いません';
    }
    const records = ui.presets.seniorRecords(Dopa.config.storage.maxBoxers);
    const keys = ui.book.SORTS.map((s) => s.key);
    if (keys.join(',') !== 'rank,best,defenses,created') return '並べ替えのキーが ' + keys.join(',');
    for (const key of keys) {
      const list = ui.book.order(records, key);
      if (list.length !== records.length) return key + ' で並べると ' + list.length + '人になります';
      const problem = orderProblem(list, key);
      if (problem) return '見本の20人を ' + key + ' で並べたとき：' + problem;
    }
    // 4つのキーで、少なくとも2つは違う順になる（並べ替えが働いている）
    const orders = keys.map((k) => ui.book.order(records, k).map((r) => r.id).join(','));
    if (new Set(orders).size < keys.length) return '4つのキーのうち同じ順になるものがあります';
    return { ok: true, detail: buttons.length + 'つのボタン、20人で4通りの順' };
  }, { screen: 'book' });

  // 人数と上限：上限（config.storage.maxBoxers）に達しているときだけ知らせがある。人数の表示が保存の人数
  ui.registerSelfTest('名鑑：人数と、上限に達したときの知らせ', function (ctx) {
    const st = stateOf();
    if (!st) return '名鑑の状態（Dopa.ui.book.current）が読めません';
    const max = Dopa.config.storage.maxBoxers;
    const n = st.records.length;
    const full = ctx.root.querySelector('[data-full]');
    if (n >= max && !(full && text(full).indexOf(String(max)) >= 0)) return n + '人（上限 ' + max + '人）なのに、上限の知らせがありません';
    if (n < max && full) return n + '人（上限 ' + max + '人）なのに、上限の知らせがあります';
    const count = ctx.root.querySelector('[data-count]');
    if (n && (!count || count.getAttribute('data-count') !== String(n) || text(count).indexOf(String(n)) !== 0)) return '人数の表示が「' + text(count) + '」（保存は ' + n + '人）';
    if (ctx.params && ctx.params.preset === 'full' && n !== max) return '見本 full が ' + n + '人（狙いは ' + max + '人）';
    if (ctx.params && ctx.params.preset === 'full' && !st.records.some((r) => Array.from(r.name).length === Dopa.config.create.nameMaxLength)) return '見本 full に8文字の名前の選手がいません';
    return { ok: true, detail: n + '人' + (full ? '、上限の知らせあり' : '') };
  }, { screen: 'book' });

  // 削除の2回押し：構えた「削除」は1つだけ。見本 delete では、既定の並び（評価）で先頭のカードを構えていて、文字が替わり、
  // カードが構えた見た目。「削除」のボタンは、構えていてもいなくても同じ大きさ（構えても並びと高さが変わらない）
  ui.registerSelfTest('名鑑：削除の構え（2回押しの1回目）', function (ctx) {
    const st = stateOf();
    if (!st) return '名鑑の状態（Dopa.ui.book.current）が読めません';
    const dels = Array.prototype.slice.call(ctx.root.querySelectorAll('[data-action="delete"]'));
    const armed = dels.filter((d) => d.hasAttribute('data-armed'));
    const isDelete = ctx.params && ctx.params.preset === 'delete';
    if (!isDelete) return armed.length ? '見本 delete でないのに構えた「削除」があります' : { ok: true, detail: '構えなし（' + dels.length + 'つ）' };
    if (armed.length !== 1) return '構えた「削除」が ' + armed.length + 'つ';
    const card = armed[0].closest('[data-boxer]');
    const first = ctx.root.querySelector('[data-boxer]');
    if (card !== first) return '構えたのが先頭のカードではありません';
    if (card.getAttribute('data-boxer') !== st.armed) return '構えたカードの id が名鑑の状態と違います';
    if (!card.hasAttribute('data-armed-card')) return '構えたカードに data-armed-card がありません';
    const note = armed[0].querySelector('[data-armed-text]');
    if (!note || !text(note) || getComputedStyle(note).visibility === 'hidden') return '構えた「削除」の文字（data-armed-text）が見えていません';
    if (ctx.root.querySelectorAll('[data-armed-text]').length !== 1) return 'data-armed-text が1つではありません';
    const size = (d) => {
      const r = d.getBoundingClientRect();
      return Math.round(r.width) + '×' + Math.round(r.height);
    };
    for (const d of dels) if (size(d) !== size(armed[0])) return '構えた「削除」（' + size(armed[0]) + '）とほかの「削除」（' + size(d) + '）の大きさが違います';
    return { ok: true, detail: text(note) + '、' + size(armed[0]) };
  }, { screen: 'book' });

  // 保存が使えないときの1行（T-302）：data.unavailable が真のときだけ data-no-storage が1つあり、文は config.storage.unavailableLabel。
  // 0人の文（data-empty）と一緒に出て、主ボタンや0人の文と重ならず、横にはみ出さない。見本 no-storage はこの形
  ui.registerSelfTest('名鑑：保存が使えないときだけ、その1行（config.storage.unavailableLabel）', function (ctx) {
    const st = stateOf();
    if (!st) return '名鑑の状態（Dopa.ui.book.current）が読めません';
    const notes = ctx.root.querySelectorAll('[data-no-storage]');
    const isPreset = ctx.params && ctx.params.preset === 'no-storage';
    if (isPreset && !(st.unavailable && !st.stored && st.records.length === 0)) return '見本 no-storage が「保存が使えない0人」の形ではありません';
    if (!st.unavailable) return notes.length ? '保存が使えるのに data-no-storage があります' : { ok: true, detail: '保存は使える（1行なし）' };
    if (notes.length !== 1) return 'data-no-storage が ' + notes.length + 'つ';
    const label = Dopa.config.storage.unavailableLabel;
    if (text(notes[0]) !== label) return '1行が「' + text(notes[0]) + '」（config は「' + label + '」）';
    const empty = ctx.root.querySelector('[data-empty]');
    if (!empty) return '0人の文（data-empty）がありません';
    const n = notes[0].getBoundingClientRect();
    const e = empty.getBoundingClientRect();
    const p = ctx.root.querySelector('[data-primary]').getBoundingClientRect();
    if (n.bottom > e.top + 1) return '1行が0人の文に重なっています';
    if (n.bottom > p.top + 1) return '1行が主ボタンに重なっています';
    if (notes[0].scrollWidth > notes[0].clientWidth + 1) return '1行が横にはみ出しています';
    return { ok: true, detail: label };
  }, { screen: 'book' });

  // 削除の失敗の1行（T-415。PO の決定 D-100 (5)）：Dopa.ui.book.current().deleteFailed が真のときだけ data-delete-failed が1つあり、
  // 文は config.storage.deleteFailedLabel（7節 E33）。折れない箱（parts.phrases）で、箱の中で折れていない。通算の記録の下・並べ替えの上
  // （0人なら0人の文の上）にあり、ほかと重ならず、横にはみ出さない。見本 delete-failed は、book:some の5人から既定の並びの先頭の1人が
  // 消えた4人と、この1行
  ui.registerSelfTest('名鑑：削除の失敗のときだけ、その1行（config.storage.deleteFailedLabel）', function (ctx) {
    const st = stateOf();
    if (!st) return '名鑑の状態（Dopa.ui.book.current）が読めません';
    if (typeof st.deleteFailed !== 'boolean') return 'Dopa.ui.book.current() に deleteFailed（真偽値）がありません';
    const lines = ctx.root.querySelectorAll('[data-delete-failed]');
    if (ctx.params && ctx.params.preset === 'delete-failed') {
      if (!st.deleteFailed) return '見本 delete-failed なのに deleteFailed が偽です';
      const some = ui.presets.bookData('some').records;
      const gone = ui.presets.bookData('delete').draft.armed;
      const want = some.filter((r) => r.id !== gone).map((r) => r.id).join(',');
      if (st.records.map((r) => r.id).join(',') !== want) return '見本 delete-failed の選手が、book:some から構えた1人を消した4人ではありません';
      if (ui.book.order(some, ui.book.DEFAULT_SORT)[0].id !== gone) return '消えた選手が、book:some の既定の並びの先頭ではありません';
      if (ctx.root.querySelector('[data-boxer="' + gone + '"]')) return '消えた選手のカードが残っています';
    }
    if (!st.deleteFailed) return lines.length ? '削除の失敗がないのに data-delete-failed があります' : { ok: true, detail: '削除の失敗なし（1行なし）' };
    if (lines.length !== 1) return 'data-delete-failed が ' + lines.length + 'つ';
    const line = lines[0];
    const label = Dopa.config.storage.deleteFailedLabel;
    if (!label || text(line) !== label) return '1行が「' + text(line) + '」（config は「' + label + '」）';
    if (!line.querySelector('.phrases')) return '1行が折れない箱（parts.phrases）になっていません';
    const ph = ui.phraseProblems(line);
    if (ph.bad.length) return ph.bad.slice(0, 3).join(' / ');
    if (line.scrollWidth > line.clientWidth + 1) return '1行が横にはみ出しています';
    const n = line.getBoundingClientRect();
    const p = ctx.root.querySelector('[data-primary]').getBoundingClientRect();
    if (n.bottom > p.top + 1) return '1行が主ボタンに重なっています';
    const sum = ctx.root.querySelector('[data-summary]');
    const sorts = ctx.root.querySelector('.bk-sorts');
    const empty = ctx.root.querySelector('[data-empty]');
    if (st.records.length) {
      if (!sum || !sorts) return '通算の記録か並べ替えがありません';
      if (sum.getBoundingClientRect().bottom > n.top + 1) return '1行が通算の記録の下にありません（重なっています）';
      if (n.bottom > ctx.root.querySelector('.bk-sort-head').getBoundingClientRect().top + 1) return '1行が並べ替えの上にありません（重なっています）';
    } else if (!empty || n.bottom > empty.getBoundingClientRect().top + 1) return '0人の文の上にありません';
    return { ok: true, detail: label + '（' + st.records.length + '人）' };
  }, { screen: 'book' });

  // カードの高さ（T-415。PO の決定 D-100 (9)）：カードの2行目（終わり方の札と、スタイル・階級）がいつも2行（札の下にスタイル・階級）で、
  // どのカードも同じ高さ（幅360の book:full で高さがそろう）。カードの中の項目は横にはみ出さない
  ui.registerSelfTest('名鑑：カードの2行目がいつも2行で、どのカードも同じ高さ', function (ctx) {
    const cards = Array.prototype.slice.call(ctx.root.querySelectorAll('[data-boxer]'));
    if (!cards.length) return { ok: true, detail: 'カードなし' };
    const heights = [];
    for (let i = 0; i < cards.length; i++) {
      const c = cards[i];
      const who = (i + 1) + '枚目（' + text(c.querySelector('[data-name]')) + '）';
      const ending = c.querySelector('[data-ending]');
      const meta = c.querySelector('[data-meta]');
      if (!ending || !meta) return who + 'に終わり方の札かスタイル・階級がありません';
      const e = ending.getBoundingClientRect();
      const m = meta.getBoundingClientRect();
      if (m.top < e.bottom - 1) return who + 'のスタイル・階級が終わり方の札の下の行にありません';
      const row = meta.parentNode;
      if (!row.contains(ending)) return who + 'の札とスタイル・階級が同じ行の箱にありません';
      const box = row.getBoundingClientRect();
      if (m.right > box.right + 1 || e.right > box.right + 1) return who + 'の2行目が横にはみ出しています';
      for (const n of c.querySelectorAll('.bk-top, .bk-meta, .bk-tags, .bk-facts, .bk-skills, .bk-bottom')) {
        if (n.scrollWidth > n.clientWidth + 1) return who + 'の ' + n.className + ' が横にはみ出しています';
      }
      heights.push(Math.round(c.getBoundingClientRect().height * 10) / 10);
    }
    const min = Math.min.apply(null, heights);
    const max = Math.max.apply(null, heights);
    if (max - min > 1) return 'カードの高さがそろっていません（' + min + '〜' + max + 'px）';
    return { ok: true, detail: cards.length + '枚、高さ ' + min + 'px' };
  }, { screen: 'book' });

  // 必殺技と作成モードの印（T-613。M6-1・M6-10）：必殺技は記録の skills を config.skills の label で（鍵のない古い記録・知らないキーは
  // 技なしの「なし」）。印は通常のほかだけで Dopa.save.modeLabel（前の接待 'easy' は config.legacyModes の「旧接待」）
  ui.registerSelfTest('名鑑：必殺技と作成モードの印が保存の記録のまま（古い記録は技なし・旧接待）', function (ctx) {
    const st = stateOf();
    if (!st) return '名鑑の状態が読めません';
    const C = Dopa.config;
    let legacy = 0;
    for (const r of st.records) {
      const c = ctx.root.querySelector('[data-boxer="' + r.id + '"]');
      if (!c) return r.name + 'のカードがありません';
      const keys = (Array.isArray(r.skills) ? r.skills : []).filter((k) => !!findKey(C.skills, k));
      const row = c.querySelector('[data-book-skills]');
      const got = row ? Array.from(row.querySelectorAll('[data-skill]')).map((n) => n.getAttribute('data-skill') + ':' + text(n)).join('|') : null;
      if (got !== keys.map((k) => k + ':' + findKey(C.skills, k).label).join('|')) return r.name + 'の必殺技が「' + got + '」';
      if (!keys.length && text(row.querySelector('[data-skill-none]')) !== 'なし') return r.name + 'に技がないときの「なし」がありません';
      const mark = c.querySelector('[data-book-mode]');
      const want = r.mode === 'normal' ? '' : Dopa.save.modeLabel(r.mode);
      if ((mark ? text(mark) : '') !== want) return r.name + 'の作成モードの印が「' + text(mark) + '」（' + want + '）';
      if (r.mode === 'easy') {
        if (want !== findKey(C.legacyModes, 'easy').label) return '前の接待の印が config.legacyModes の label ではありません';
        legacy++;
      }
    }
    return { ok: true, detail: st.records.length + '人、旧接待 ' + legacy + '人' };
  }, { screen: 'book' });

  // 主ボタン：「タイトルへ戻る」で、いちばん下（ほかのどのボタンより下）。通算の記録とカードの外にある
  ui.registerSelfTest('名鑑：主ボタン「タイトルへ戻る」がいちばん下', function (ctx) {
    const primary = ctx.root.querySelectorAll('[data-primary]');
    if (primary.length !== 1) return '主ボタンが ' + primary.length + '個';
    if (text(primary[0]) !== 'タイトルへ戻る' || primary[0].getAttribute('data-action') !== 'title') return '主ボタンが「' + text(primary[0]) + '」';
    if (primary[0].closest('.scroll')) return '主ボタンが動く箱の中にあります';
    const r = primary[0].getBoundingClientRect();
    if (r.bottom > window.innerHeight + 1) return '主ボタンが画面の下にはみ出しています（' + Math.round(r.bottom) + ' > ' + window.innerHeight + '）';
    const list = ctx.root.querySelector('.bk-list');
    if (list && list.getBoundingClientRect().bottom > r.top + 1) return 'カードの一覧が主ボタンに重なっています';
    return { ok: true, detail: '下端 ' + Math.round(r.bottom) + '／' + window.innerHeight };
  }, { screen: 'book' });

  // 自己テストのページ（?selftest）は本物の保存を読み書きしない（D-089。Dopa.ui.storage.kind が 'local' でない）
  ui.registerSelfTest('名鑑：自己テストのページは本物の保存に触らない（D-089）', function () {
    if (!ui.storage || typeof ui.storage.kind !== 'function') return 'Dopa.ui.storage.kind がありません';
    const kind = ui.storage.kind();
    return kind !== 'local' ? { ok: true, detail: kind } : '?selftest なのに本物の保存を読み書きする設定です';
  }, { screen: 'book' });
})(typeof globalThis !== 'undefined' ? globalThis : this);
