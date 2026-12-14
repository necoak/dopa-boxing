'use strict';
// 結果カードの画面（T-215。企画書12節「引退」、15節「記録と称号」、17節「画面一覧」の結果カード）。
// 局面 result（docs/api.md 4節）。「縦」が○の画面：中の箱（.scroll）だけが縦に動き、ボタン2つは画面の下に見えたまま。
// 中身はすべて view.result（docs/api.md 7節。エンジンの Dopa.record.toResult）から出す。表示名は view.result と Dopa.config から引く（K5）。
//
// 並び（上から。経歴を能力より上に置く。完了条件2）
//   1. 名前（data-name）と二つ名（nickname）、作成モード（接待・超接待のときだけ印。config.modes の label）と天才型の印（genius）
//   2. 終わり方の札（endingLabel）と、名鑑に残るかどうか（saved。M2 では実際の保存はしない。完了条件3）
//   3. 経歴：スタイル、階級（classHistory。変更があれば並べる）、ジム（gymHistory。移籍があれば並べる）、引退時の年齢、
//      通算戦績、最高位（bestTitleLabel）、通算の防衛の回数、作成モード
//   4. 称号の小札（titles。あるときだけ）
//   5. プロテストに届かなかった選手（ending が proTestFailed）だけ：プロテストの総合と受けた回数（PO の決定、2026-12-13）。
//      どれも view.result.proTest（L16）から：総合（total。最後に受けたときの総合）、合格に必要な総合（need）、
//      受けた回数（taken）。イベント proTestResult は読まない
//   6. 能力：総合（total・totalRank）、全能力（abilities）
//   7. 特殊能力（perks）、素質：成長型（growthTypeLabel）、天才型
//   8. ランキングの推移（rankHistory。圏外（config.labels.unranked）・N位・王座）
//   9. 王座戦と防衛戦の結果（fights のうち titleAtStake のあるもの）
// ボタン：「タイトルへ」（上の段）→ title。「もう一度遊ぶ」（主ボタン、いちばん下）→ finish を送ってから新しいゲーム（mode）。完了条件5
// 引退の保存（T-306）：描くたびに game.storeResult()（src/ui/game.js）を呼ぶ。いまの state で1回目だけ名鑑に足して書く（上限でない、
// 保存する引退、読み書きする起動のとき）。書けなかったら（outcome 'failed'）「選手名鑑に残ります」の所を保存の知らせ
// [data-store-notice="failed"]（「保存できませんでした（名鑑は前のまま）」。文は src/ui/store.js の ui.storeNotice.TEXT）にする。
// 2つのボタンは game.leaveResult(行き先) を呼ぶ：名鑑が上限なら savefull へ（行き先を game.savefull.dest に）、そうでなければ行き先へ
// 傷病名を出さない（ドクターストップは終わり方の札「ドクターストップ」と称号「無念」だけ。injuries は読まない。K9）

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  const TEXT = {
    head: '結果カード',
    saved: '選手名鑑に残ります',
    notSaved: '選手名鑑には残りません',
    genius: '天才型',
    career: '経歴',
    style: 'スタイル',
    weightClass: '階級',
    gym: 'ジム',
    age: '引退時の年齢',
    ageOf: (n) => n + '歳',
    record: '通算戦績',
    best: '最高位',
    defenses: '通算の防衛',
    times: (n) => n + '回',
    mode: '作成モード',
    titles: '称号',
    protest: 'プロテスト',
    protestTotal: '最後の総合',
    protestNeed: '合格に必要な総合',
    protestAttempts: '受けた回数',
    abilities: '能力',
    total: '総合',
    perks: '特殊能力',
    none: 'なし',
    talent: '素質',
    growth: '成長型',
    geniusYes: 'あり',
    ranking: 'ランキングの推移',
    rankPos: (n) => n + '位',
    titleFights: '王座戦と防衛戦',
    rounds: (n) => n + 'R',
    toTitle: 'タイトルへ',
    again: 'もう一度遊ぶ',
  };

  function find(list, key) {
    return (list || []).filter((x) => x && x.key === key)[0] || null;
  }

  function label(list, key) {
    const d = find(list, key);
    return d ? d.label : String(key);
  }

  function recordText(rec) {
    return ui.honorText ? ui.honorText.recordText(rec) : '';
  }

  // プロテストに届かなかった選手の、総合・合格に必要な総合・受けた回数（PO の決定）。それ以外の終わり方は null
  function protestOf(res) {
    if (!res || res.ending !== 'proTestFailed' || !res.proTest) return null;
    const p = res.proTest;
    return {
      total: typeof p.total === 'number' ? p.total : res.total,
      need: typeof p.need === 'number' ? p.need : null,
      attempts: typeof p.taken === 'number' && p.taken > 0 ? p.taken : null,
    };
  }

  // 作成モードの印を出すか（通常のモードには出さない。完了条件4「接待・超接待」）
  function modeMark(config, res) {
    const first = (config.modes || [])[0];
    return !!res && !!first && res.mode !== first.key;
  }

  // ランキングの推移の札（{ kind, text }。kind は unranked / rank / title）
  function rankSteps(config, res) {
    return (res.rankHistory || []).map((r) => {
      if (r.title) return { kind: 'title', text: label((config.career || {}).titles, r.title) };
      if (!r.pos) return { kind: 'unranked', text: (config.labels || {}).unranked };
      return { kind: 'rank', text: TEXT.rankPos(r.pos) };
    });
  }

  // 王座戦と防衛戦（titleAtStake のある試合）
  function titleFights(res) {
    return (res.fights || []).filter((f) => f && f.titleAtStake);
  }

  ui.resultText = { TEXT, protestOf, modeMark, rankSteps, titleFights };

  // ---- 部品 ----

  function section(P, key, head) {
    const s = P.el('section', 'rc-sec');
    s.setAttribute('data-sec', key);
    const h = P.el('h2', 'rc-sec-head', head);
    h.setAttribute('data-label', '');
    h.setAttribute('data-nowrap', '');
    s.appendChild(h);
    return s;
  }

  // 事実の行。value が配列なら、項目ごとに1行で見せる札にして折り返して並べる（階級やジムの履歴）
  function facts(P, rows) {
    const list = P.el('dl', 'rc-facts');
    rows.forEach((r) => {
      const row = P.el('div', 'rc-fact');
      row.setAttribute('data-fact', r.key);
      const dt = P.el('dt', '', r.head);
      dt.setAttribute('data-label', '');
      dt.setAttribute('data-nowrap', '');
      row.appendChild(dt);
      const dd = P.el('dd', '');
      const items = Array.isArray(r.value) ? r.value : [r.value];
      items.forEach((v, i) => {
        const span = P.el('span', 'rc-fact-item', (i > 0 ? '→ ' : '') + v);
        span.setAttribute('data-nowrap', '');
        dd.appendChild(span);
      });
      row.appendChild(dd);
      list.appendChild(row);
    });
    return list;
  }

  function chip(P, cls, text, attr, value) {
    const c = P.el('span', 'rc-chip ' + cls, text);
    c.setAttribute('data-nowrap', '');
    if (attr) c.setAttribute(attr, value);
    return c;
  }

  function head(P, config, res, failed) {
    const box = P.el('div', 'rc-head');
    const marks = P.el('div', 'rc-marks');
    if (res.nickname) {
      const nick = P.el('span', 'rc-nick', '“' + res.nickname + '”');
      nick.setAttribute('data-nickname', '');
      nick.setAttribute('data-nowrap', '');
      marks.appendChild(nick);
    }
    marks.appendChild(P.el('span', 'rc-marks-fill'));
    if (modeMark(config, res)) marks.appendChild(chip(P, 'rc-mark rc-mark-mode', label(config.modes, res.mode), 'data-mark', 'mode'));
    if (res.genius) marks.appendChild(chip(P, 'rc-mark rc-mark-genius', TEXT.genius, 'data-mark', 'genius'));
    if (marks.children.length > 1) box.appendChild(marks);

    const name = P.el('p', 'rc-name', res.name);
    name.setAttribute('data-name', '');
    box.appendChild(name);

    const end = P.el('div', 'rc-end');
    const stamp = P.el('span', 'rc-stamp rc-stamp-' + res.ending, res.endingLabel);
    stamp.setAttribute('data-ending', res.ending);
    stamp.setAttribute('data-label', '');
    stamp.setAttribute('data-nowrap', '');
    end.appendChild(stamp);
    if (failed && ui.storeNotice) {
      const n = ui.storeNotice.build('failed');
      n.classList.add('rc-store-failed');
      end.appendChild(n);
    } else {
      const saved = P.el('span', 'rc-saved' + (res.saved ? '' : ' is-not'), res.saved ? TEXT.saved : TEXT.notSaved);
      saved.setAttribute('data-saved', res.saved ? 'yes' : 'no');
      saved.setAttribute('data-nowrap', '');
      end.appendChild(saved);
    }
    box.appendChild(end);
    return box;
  }

  function careerRows(config, res) {
    const classes = (res.classHistory && res.classHistory.length ? res.classHistory : [res.weightClass]).map((k) => label(config.weightClasses, k));
    const gyms = (res.gymHistory && res.gymHistory.length ? res.gymHistory : [res.gym]).map((g) => g.name);
    return [
      { key: 'style', head: TEXT.style, value: res.styleLabel },
      { key: 'class', head: TEXT.weightClass, value: classes },
      { key: 'gym', head: TEXT.gym, value: gyms },
      { key: 'age', head: TEXT.age, value: TEXT.ageOf(res.age) },
      { key: 'record', head: TEXT.record, value: recordText(res.record) },
      { key: 'best', head: TEXT.best, value: res.bestTitleLabel },
      { key: 'defenses', head: TEXT.defenses, value: TEXT.times(res.defenses) },
      { key: 'mode', head: TEXT.mode, value: label(config.modes, res.mode) },
    ];
  }

  function abilities(P, res) {
    const s = section(P, 'abilities', TEXT.abilities);
    const total = P.el('p', 'rc-total');
    total.setAttribute('data-total', '');
    const tl = P.el('span', 'rc-total-label', TEXT.total);
    tl.setAttribute('data-label', '');
    total.appendChild(tl);
    total.appendChild(P.el('span', 'rc-total-value', String(res.total)));
    total.appendChild(P.el('span', 'rc-rank rc-rank-' + res.totalRank, res.totalRank));
    s.appendChild(total);
    const grid = P.el('ul', 'rc-abilities');
    (res.abilities || []).forEach((a) => {
      const li = P.el('li', 'rc-ab');
      li.setAttribute('data-ability', a.key);
      const n = P.el('span', 'rc-ab-name', a.label);
      n.setAttribute('data-label', '');
      n.setAttribute('data-nowrap', '');
      li.appendChild(n);
      li.appendChild(P.el('span', 'rc-ab-value', String(a.value)));
      li.appendChild(P.el('span', 'rc-rank rc-rank-' + a.rank, a.rank));
      grid.appendChild(li);
    });
    s.appendChild(grid);
    return s;
  }

  function chips(P, list, cls, attr) {
    const row = P.el('div', 'rc-chips');
    list.forEach((x) => row.appendChild(chip(P, cls + (x.kind ? ' is-' + x.kind : ''), x.text, attr, x.key || x.kind || '')));
    return row;
  }

  function render(root, ctx) {
    const P = ui.parts;
    const game = ctx.game;
    const config = ctx.config;
    if (!game) throw new Error('進行（Dopa.ui.game）が読めていません');
    game.ensure();
    const view = game.view();
    const res = view.result;
    if (view.phase !== 'result' || !res) throw new Error('結果カードの局面ではありません: ' + view.phase);
    const stored = game.storeResult();

    const page = P.el('div', 'screen result');
    page.appendChild(P.topRow(TEXT.head, null));

    const body = P.el('div', 'scroll rc-body');
    body.setAttribute('data-ending', res.ending);
    body.appendChild(head(P, config, res, stored.outcome === 'failed'));

    const career = section(P, 'career', TEXT.career);
    career.appendChild(facts(P, careerRows(config, res)));
    body.appendChild(career);

    if (res.titles && res.titles.length) {
      const t = section(P, 'titles', TEXT.titles);
      t.appendChild(chips(P, res.titles.map((x) => ({ key: x.key, text: x.label })), 'rc-title', 'data-title'));
      body.appendChild(t);
    }

    const pt = protestOf(res);
    if (pt) {
      const s = section(P, 'protest', TEXT.protest);
      const rows = [{ key: 'protestTotal', head: TEXT.protestTotal, value: String(pt.total) }];
      if (pt.need !== null && pt.need !== undefined) rows.push({ key: 'protestNeed', head: TEXT.protestNeed, value: String(pt.need) });
      if (pt.attempts !== null) rows.push({ key: 'protestAttempts', head: TEXT.protestAttempts, value: TEXT.times(pt.attempts) });
      s.appendChild(facts(P, rows));
      body.appendChild(s);
    }

    body.appendChild(abilities(P, res));

    const perks = section(P, 'perks', TEXT.perks);
    if (res.perks && res.perks.length) perks.appendChild(chips(P, res.perks.map((p) => ({ key: p.key, kind: p.kind, text: p.label })), 'rc-perk', 'data-perk'));
    else perks.appendChild(P.el('p', 'rc-none', TEXT.none));
    body.appendChild(perks);

    const talent = section(P, 'talent', TEXT.talent);
    talent.appendChild(
      facts(P, [
        { key: 'growth', head: TEXT.growth, value: res.growthTypeLabel },
        { key: 'genius', head: TEXT.genius, value: res.genius ? TEXT.geniusYes : TEXT.none },
      ])
    );
    body.appendChild(talent);

    const ranking = section(P, 'ranking', TEXT.ranking);
    const steps = rankSteps(config, res);
    if (steps.length) {
      const row = P.el('div', 'rc-chips rc-steps');
      steps.forEach((x, i) => {
        if (i > 0) row.appendChild(P.el('span', 'rc-step-arrow', '→'));
        row.appendChild(chip(P, 'rc-step is-' + x.kind, x.text, 'data-step', x.kind));
      });
      ranking.appendChild(row);
    } else ranking.appendChild(P.el('p', 'rc-none', TEXT.none));
    body.appendChild(ranking);

    const tf = section(P, 'titleFights', TEXT.titleFights);
    const fights = titleFights(res);
    if (fights.length) {
      const list = P.el('ol', 'rc-fights');
      fights.forEach((f) => {
        const outcome = ui.fightText ? ui.fightText.outcomeOf(f.result) : 'draw';
        const li = P.el('li', 'rc-fight is-' + outcome);
        li.setAttribute('data-fight', f.kind);
        const k = P.el('span', 'rc-fight-kind', f.label);
        k.setAttribute('data-nowrap', '');
        li.appendChild(k);
        const r = P.el('span', 'rc-fight-result', f.resultLabel + ' ' + TEXT.rounds(f.rounds));
        r.setAttribute('data-nowrap', '');
        li.appendChild(r);
        list.appendChild(li);
      });
      tf.appendChild(list);
    } else tf.appendChild(P.el('p', 'rc-none', TEXT.none));
    body.appendChild(tf);

    page.appendChild(body);

    const actions = P.el('div', 'rc-actions');
    const home = P.button('btn-sub rc-title-btn', TEXT.toTitle, () => game.leaveResult('title'));
    home.setAttribute('data-action', 'title');
    home.setAttribute('data-label', '');
    actions.appendChild(home);
    const again = P.button('btn-primary rc-again', TEXT.again, () => game.leaveResult('mode'));
    again.setAttribute('data-primary', '');
    again.setAttribute('data-action', 'again');
    again.setAttribute('data-label', '');
    actions.appendChild(again);
    page.appendChild(actions);
    root.appendChild(page);
  }

  ui.registerScreen('result', { render, presets: ui.presets ? ui.presets.names('result') : [] });
})(typeof globalThis !== 'undefined' ? globalThis : this);
