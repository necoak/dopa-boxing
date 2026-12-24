'use strict';
// 選手名鑑の画面（企画書15節「記録と称号」・17節「画面一覧」の選手名鑑。T-216）。エンジンの局面のない画面（タイトルから開く）。
// 縦に動いてよい画面（docs/backlog.md M2 の PM が決めたこと2）。選手のカードの一覧（.bk-list.scroll）だけが中で縦に動き、
// 画面の下の主ボタン「タイトルへ戻る」はいつも見えている（企画書 V1）。
// 並び（上から）：
//   1. 見出し「選手名鑑」（「戻る」はない。戻るのは主ボタン）
//   2. 通算の記録（企画書15節の7つ）：王座獲得数・最高位・通算の防衛回数・通算戦績（N勝N敗N分 NKO）・最高総合・最長連勝・勇退の数。
//      値は Dopa.save.summary(records) をそのまま出す（画面で数え直さない）。最高位の表示名は Dopa.save.bestTitleLabel(key)
//      （docs/api.md 8節・7節 E19。画面に最高位の言葉の表を持たない）。王座獲得数は summary.titleHolders（王座に届いた選手の数）
//   3. 上限（config.storage.maxBoxers）に達しているときだけ、その知らせ
//   4. 「並べ替え」と人数、並べ替えのボタン4つ（評価・最高位・防衛回数・作成日。押すと一覧の順が変わる。既定は評価）
//   5. 選手のカードの一覧：名前、王座経験者の印（最高位が王座のキー。config.career.titles）、評価のランクの札（保存の記録の rank）、
//      終わり方（config.career.endings の label）と作成モードの印（通常のほかだけ。Dopa.save.modeLabel。前の接待の記録は「旧接待」。T-613）、
//      スタイルと階級、最高位（Dopa.save.bestTitleLabel）、防衛の回数、必殺技（記録の skills を config.skills の label で。
//      鍵のない古い記録・知らないキーは技なし〔Dopa.skill.keysOfRecord と同じ読み方〕。なければ「なし」。いつも1行。T-613）、戦績、「削除」
//   6. 主ボタン「タイトルへ戻る」（いちばん下）→ タイトル（Dopa.ui.game.toTitle。1回だけ）
// 保存0人のときは、2〜5 の代わりに選手がまだいないことの1行だけを出す（?screen=book の既定はこの形）。
// 保存が使えないとき（data.unavailable。T-302）は、その上に保存が使えないことの1行（config.storage.unavailableLabel。data-no-storage）。
// 削除の失敗（T-415。PO の決定 D-100 (5)）：「削除」の2回目で Dopa.ui.storage.remove(id) が false を返したら（保存から消せなかった）、
//   カードは今までどおり画面から消し、通算の記録の下（並べ替えの上）に1行（config.storage.deleteFailedLabel。7節 E33。data-delete-failed）。
//   0人になったときは0人の文の上。1行は、名鑑を出しているあいだ出したまま（並べ替え・次の削除・構えでは消さない。消せなかった選手は
//   次の削除が保存から消せても戻るので、1行の言うことは名鑑を閉じるまで正しい）。名鑑を開き直すと消える（data.draft にないので）。
//   見本は draft.deleteFailed（book:delete-failed）
// カードの2行目（終わり方の札と、スタイル・階級）はいつも2行（札の下にスタイル・階級）。幅によらずどのカードも同じ高さ（T-415。D-100 (9)）。
//
// 並べ替え（どれも多い・高い・新しい順。同じなら作成日の新しい順、それも同じなら保存の順）：保存の記録の値をそのまま比べる。
//   評価   : 保存の記録の rank を config.ranks の並び（上が高い）で比べる
//   最高位 : 2人の記録を Dopa.save.summary にかけ、通算の最高位（summary.bestTitle）になったほうを上とする
//            （最高位の上下の決まりをエンジンに任せる。画面に最高位の順の表を持たない）
//   防衛回数 : 保存の記録の defenses
//   作成日 : 保存の記録の createdAt（UI が足す作成日時。docs/api.md 8節）。ないものはいちばん古い扱い
// 削除：カードごとの「削除」は2回押し（Dopa.ui.parts.confirmGroup。docs/backlog.md M2 の PM が決めたこと7）。
//   1回目で構える（ボタンの文字が「もう一度で削除」に替わり、カードが赤い枠になる。高さは変わらない）。構えたボタンをもう一度押すと、
//   その選手が一覧から消え、通算の記録と人数も消えたあとの記録で出し直す。ほかのカードの「削除」を押すと構えが移る。
//   並べ替えを押すと構えは外れる。data.stored が真（タイトルから保存を読んで開いた。T-302）なら、消すときに
//   Dopa.ui.storage.remove(id) で保存からも消す（false が返っても画面からは消す）。見本と既定の状態（stored がない）は画面の中だけで消す。
//   localStorage には触らない（触るのは Dopa.ui.storage だけ）。
//
// 状態（data）：{ records: [保存の記録（Dopa.save.toRecord の形と createdAt）], draft: { armed, sort, deleteFailed } | なし, stored, unavailable }
//   既定（?screen=book）は保存0人。タイトルの「選手名鑑」は保存を読んだ data（読めたら { records, stored: true }、
//   使えなければ { records: [], stored: false, unavailable: true }。docs/api.md 8節「名鑑の開き方」）。
//   見本は src/ui/presets.js の bookData（記録は seniorRecords。本物のエンジンで作ったもの）。
//   draft.armed は「削除」を1回押して構えた選手の id（book:delete）、draft.sort は並べ替えのキー（省けば評価）、
//   draft.deleteFailed は削除の失敗の1行を出した形（book:delete-failed。T-415）
// 画面が持つ状態（いまの記録・並べ替え・構え・stored・unavailable・deleteFailed）は Dopa.ui.book.current() で読める（自己テストが読む）。
// 言葉と数は config と Dopa.save から取る（D-059）。内部の点数（評価の数・試合力）と「ライン」は出さない（K9。評価のランクの札は出す）。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  function findKey(list, key) {
    for (const x of list || []) if (x.key === key) return x;
    return null;
  }

  // 並べ替えのキーとボタンの言い方（表示の並びもこの順。企画書17節）
  const SORTS = [
    { key: 'rank', label: '評価' },
    { key: 'best', label: '最高位' },
    { key: 'defenses', label: '防衛回数' },
    { key: 'created', label: '作成日' },
  ];
  const DEFAULT_SORT = 'rank';

  // 評価のランクの高さ（config.ranks の並びで上ほど高い。知らないランクはいちばん低い）
  function rankPlace(config, rank) {
    const i = config.ranks.findIndex((r) => r.rank === rank);
    return i < 0 ? config.ranks.length : i;
  }

  // 最高位の上下：2人を Dopa.save.summary にかけ、通算の最高位になったほうが上（正なら a が上）
  function bestCompare(a, b) {
    if (a.bestTitle === b.bestTitle) return 0;
    const top = Dopa.save.summary([a, b]).bestTitle;
    if (top === a.bestTitle) return 1;
    if (top === b.bestTitle) return -1;
    return 0;
  }

  // 正なら a が上（先に並ぶ）
  function compareBy(config, key, a, b) {
    if (key === 'rank') return rankPlace(config, b.rank) - rankPlace(config, a.rank);
    if (key === 'best') return bestCompare(a, b);
    if (key === 'defenses') return (a.defenses || 0) - (b.defenses || 0);
    return (a.createdAt || 0) - (b.createdAt || 0);
  }

  // 並べ替えた写し（元の配列は変えない）
  function order(config, records, key) {
    const list = (records || []).map((r, i) => ({ r: r, i: i }));
    list.sort((x, y) => compareBy(config, key, y.r, x.r) || compareBy(config, 'created', y.r, x.r) || x.i - y.i);
    return list.map((x) => x.r);
  }

  // いま出している名鑑の状態（自己テストが読む）
  let current = null;

  ui.book = {
    SORTS: SORTS,
    DEFAULT_SORT: DEFAULT_SORT,
    order: (records, key) => order(Dopa.config, records, key),
    current: () => current,
  };

  function render(root, data, ctx) {
    const el = ui.parts.el;
    const label = ui.parts.label;
    const config = ctx.config;
    const card = ui.seniorCard;
    const max = config.storage.maxBoxers;
    const draft = (data && data.draft) || {};

    const stored = !!(data && data.stored);
    const unavailable = !!(data && data.unavailable);
    const st = {
      records: JSON.parse(JSON.stringify((data && data.records) || [])),
      sort: findKey(SORTS, draft.sort) ? draft.sort : DEFAULT_SORT,
      armed: draft.armed || null,
      stored: stored, // 保存を読んで開いたか（真なら「削除」で保存からも消す。T-302）
      unavailable: unavailable, // 保存が使えないか（真なら data-no-storage の1行。T-302）
      deleteFailed: !!draft.deleteFailed, // 保存から消せなかった削除があったか（真なら data-delete-failed の1行。T-415）
    };
    current = st;

    const wrap = el('div', { class: 'book' });
    let done = false; // 「タイトルへ戻る」は1回だけ

    // 通算の記録（Dopa.save.summary の値をそのまま）
    function summaryBlock() {
      const s = Dopa.save.summary(st.records);
      const honorable = findKey(config.career.endings, 'honorable');
      const cell = (key, name, value, attrs) =>
        el('div', Object.assign({ class: 'bk-sum-cell bk-sum-' + key, 'data-sum': key }, attrs || {}), [
          label(name, { class: 'bk-sum-name', 'data-nowrap': '' }),
          el('span', { class: 'bk-sum-value', 'data-sum-value': '', 'data-nowrap': '', text: value }),
        ]);
      return el('section', { class: 'bk-sum', 'data-summary': '' }, [
        el('h2', { class: 'bk-sum-head', 'data-label': '', 'data-nowrap': '', text: '通算の記録' }),
        el('div', { class: 'bk-sum-grid' }, [
          cell('titleHolders', '王座獲得', s.titleHolders + '人'),
          cell('bestTitle', '最高位', Dopa.save.bestTitleLabel(s.bestTitle), { 'data-best': s.bestTitle }),
          cell('defenses', '通算の防衛', s.defenses + '回'),
          cell('record', '通算戦績', card.recordText(s.record)),
          cell('bestTotal', '最高総合', String(s.bestTotal)),
          cell('bestStreak', '最長連勝', s.bestStreak + '連勝'),
          cell('honorable', (honorable ? honorable.label : '') + 'の数', s.honorable + '人'),
        ]),
      ]);
    }

    // 選手のカード1枚。del は「削除」のボタン
    function boxerCard(r, group) {
      const best = card.bestOf(config, r.bestTitle, Dopa.save.bestTitleLabel(r.bestTitle));
      const ending = findKey(config.career.endings, r.ending);
      const styleDef = findKey(config.styles, r.style);
      const classDef = findKey(config.weightClasses, r.weightClass);

      const top = el('div', { class: 'bk-top' }, [el('span', { class: 'bk-name', 'data-name': '', text: r.name })]);
      if (best.champion) top.appendChild(el('span', { class: 'bk-belt', 'data-champion-mark': '', 'data-nowrap': '', text: '王座経験' }));
      top.appendChild(
        el('span', { class: 'bk-rank bk-rank-' + r.rank }, [
          label('評価', { class: 'bk-rank-name', 'data-nowrap': '' }),
          el('span', { class: 'bk-rank-value', 'data-rank': r.rank, 'data-nowrap': '', text: r.rank }),
        ])
      );

      const tags = el('div', { class: 'bk-tags' }, [el('span', { class: 'bk-ending bk-ending-' + r.ending, 'data-ending': r.ending, 'data-nowrap': '', text: ending ? ending.label : r.ending })]);
      const modeText = r.mode === 'normal' ? '' : Dopa.save.modeLabel(r.mode);
      if (modeText) tags.appendChild(el('span', { class: 'bk-mode bk-mode-' + r.mode, 'data-book-mode': r.mode, 'data-nowrap': '', text: modeText }));
      const meta = el('div', { class: 'bk-meta' }, [
        tags,
        el('span', { class: 'bk-style', 'data-meta': '', 'data-nowrap': '', text: (styleDef ? styleDef.label : r.style) + '・' + (classDef ? classDef.label : r.weightClass) }),
      ]);

      const fact = (key, name, value, attrs) =>
        el('span', { class: 'bk-fact', 'data-fact': key }, [
          label(name, { class: 'bk-fact-name', 'data-nowrap': '' }),
          el('span', Object.assign({ class: 'bk-fact-value', 'data-nowrap': '', text: value }, attrs || {})),
        ]);
      const facts = el('div', { class: 'bk-facts' }, [
        fact('best', '最高位', best.label, { 'data-best': r.bestTitle }),
        fact('defenses', '防衛', (r.defenses || 0) + '回', { 'data-defenses': String(r.defenses || 0) }),
      ]);

      // 必殺技（覚えた順。目印 data-book-skills〔数〕・data-skill〔キー〕・data-skill-line）
      const owned = (Array.isArray(r.skills) ? r.skills : []).map((k) => findKey(config.skills, k)).filter(Boolean);
      const skillRow = el('div', { class: 'bk-skills', 'data-book-skills': String(owned.length) }, [label(config.skillLabels.label, { class: 'bk-fact-name', 'data-nowrap': '' })]);
      for (const d of owned) skillRow.appendChild(el('span', { class: 'bk-skill res-line-' + d.line, 'data-skill': d.key, 'data-skill-line': d.line, 'data-nowrap': '', text: d.label }));
      if (!owned.length) skillRow.appendChild(el('span', { class: 'bk-fact-value', 'data-skill-none': '', 'data-nowrap': '', text: 'なし' }));

      const del = el('button', { type: 'button', class: 'bk-del', 'data-action': 'delete', 'data-delete': r.id }, [
        el('span', { class: 'bk-del-plain', 'data-nowrap': '', text: '削除' }),
        el('span', { class: 'bk-del-armed', 'data-nowrap': '', text: 'もう一度で削除' }),
      ]);
      const bottom = el('div', { class: 'bk-bottom' }, [fact('record', '戦績', card.recordText(r.record), { 'data-record': '' }), del]);

      const attrs = { class: 'bk-card' + (best.champion ? ' bk-card-champion' : ''), 'data-boxer': r.id };
      if (best.champion) attrs['data-champion'] = '';
      const node = el('div', attrs, [top, meta, facts, skillRow, bottom]);
      group.add(
        del,
        () => {
          if (!del.isConnected) return; // もう消えたカード（二重に消さない）
          remove(r.id);
        },
        true
      );
      return { node: node, del: del };
    }

    function remove(id) {
      // 保存を読んで開いたときだけ、保存からも消す（T-302。消せなくても画面からは消す）。消せなかったら1行で知らせる（T-415）
      if (stored && ui.storage && ui.storage.remove(id) === false) st.deleteFailed = true;
      st.records = st.records.filter((r) => r.id !== id);
      st.armed = null;
      draw(true);
    }

    // 画面を描き直す。keepScroll なら一覧の動かした位置を保つ（削除のとき）。並べ替えでは先頭へ戻す
    function draw(keepScroll) {
      const oldList = wrap.querySelector('.bk-list');
      const scrollTop = keepScroll && oldList ? oldList.scrollTop : 0;
      wrap.textContent = '';
      const count = st.records.length;
      wrap.setAttribute('data-boxers', String(count));
      wrap.setAttribute('data-sorted', st.sort);
      wrap.className = 'book' + (count ? '' : ' book-is-empty');

      const body = [ui.parts.header('選手名鑑', null)];
      // 削除の失敗の1行（T-415。data-delete-failed）。選手がいれば通算の記録の下、0人なら0人の文の上
      const failedLine = () => el('p', { class: 'bk-delete-failed', 'data-delete-failed': '', role: 'status' }, [ui.parts.phrases(config.storage.deleteFailedLabel)]);
      let list = null;
      if (count) {
        body.push(summaryBlock());
        if (st.deleteFailed) body.push(failedLine());
        if (count >= max) {
          // 折れない小箱の行を詰める形（T-506。WebKit で「は」が行の頭に来ない）
          body.push(el('p', { class: 'bk-full', 'data-full': '' }, [ui.parts.phrases('上限の' + max + '人に達しています。いらない選手は「削除」で消せます', { class: 'phrases-fill' })]));
        }
        const sortRow = el('div', { class: 'bk-sorts', role: 'group' });
        for (const s of SORTS) {
          const on = s.key === st.sort;
          const b = el('button', { type: 'button', class: 'bk-sort', 'data-action': 'sort', 'data-sort': s.key, 'aria-pressed': on ? 'true' : 'false' }, [
            el('span', { 'data-nowrap': '', text: s.label }),
          ]);
          if (on) b.setAttribute('data-sort-active', '');
          b.addEventListener('click', () => {
            if (!b.isConnected) return;
            st.sort = s.key;
            st.armed = null;
            draw(false);
          });
          sortRow.appendChild(b);
        }
        body.push(
          el('div', { class: 'bk-sort-head' }, [
            label('並べ替え', { class: 'bk-sort-name', 'data-nowrap': '' }),
            el('span', { class: 'bk-count', 'data-count': String(count), 'data-nowrap': '', text: count + '人（上限' + max + '人）' }),
          ])
        );
        body.push(sortRow);

        // 構えたボタンの印：構えた「削除」の文字（もう一度で削除）に data-armed-text、カードに data-armed-card
        const dels = [];
        const group = ui.parts.confirmGroup((button) => {
          st.armed = button.getAttribute('data-delete');
          for (const d of dels) {
            const on = d === button;
            const cardNode = d.closest('.bk-card');
            const text = d.querySelector('.bk-del-armed');
            if (on) {
              cardNode.setAttribute('data-armed-card', '');
              text.setAttribute('data-armed-text', '');
            } else {
              cardNode.removeAttribute('data-armed-card');
              text.removeAttribute('data-armed-text');
            }
          }
        });
        list = el('div', { class: 'bk-list scroll', 'data-list': '' });
        const byId = {};
        for (const r of order(config, st.records, st.sort)) {
          const c = boxerCard(r, group);
          dels.push(c.del);
          byId[r.id] = c.del;
          list.appendChild(c.node);
        }
        body.push(list);
        if (st.armed && byId[st.armed]) group.arm(byId[st.armed]);
        else st.armed = null;
      } else {
        // 保存が使えないときの1行（T-302。data-no-storage）。0人の文の上に出す
        // 文は parts.phrases の行を詰める形（T-506c。WebKit の「選手｜を名鑑に」を作らない。D-174 (3)）
        if (unavailable) body.push(el('p', { class: 'bk-no-storage', 'data-no-storage': '' }, [ui.parts.phrases(config.storage.unavailableLabel, { class: 'phrases-fill' })]));
        if (st.deleteFailed) body.push(failedLine());
        // 2つの文を別の行に（T-217。word-break: auto-phrase の効かない WebKit で「が」が行頭に来ないように。文字はつないだまま）。
        // 行ごとに parts.phrases のふつうの形（T-506c。収まらなければ読点のあとで折り、語の途中では折らない）
        body.push(
          el('p', { class: 'bk-empty', 'data-empty': '' }, [
            el('span', { class: 'bk-empty-line' }, [ui.parts.phrases('まだ選手がいません。')]),
            el('span', { class: 'bk-empty-line' }, [ui.parts.phrases('引退した選手が、ここに残ります')]),
          ])
        );
      }

      const back = el('button', { type: 'button', class: 'bk-back', 'data-primary': '', 'data-action': 'title' }, [el('span', { 'data-nowrap': '', text: 'タイトルへ戻る' })]);
      back.addEventListener('click', () => {
        if (done || !wrap.isConnected) return;
        done = true;
        ui.game.toTitle();
      });
      body.push(el('div', { class: 'bk-foot' }, [back]));
      for (const n of body) wrap.appendChild(n);
      if (list && scrollTop) list.scrollTop = scrollTop;
    }

    draw(false);
    root.appendChild(wrap);
  }

  ui.addScreen('book', {
    data: function () {
      return ui.presets.bookData(null);
    },
    presets: (function () {
      const out = {};
      for (const name of ui.presets.BOOK_PRESETS) out[name] = () => ui.presets.bookData(name);
      return out;
    })(),
    render: render,
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
