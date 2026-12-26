'use strict';
// 結果カードの画面だけの自己テスト（T-215）。検査用の1枚（dist/index.test.html）にだけ入る。
// 全画面に共通の項目は src/ui/selftest.js、登録口は src/ui/testapi.js。
// 正は view.result（Dopa.ui.game.current() の data.view.result）と config。画面がそれをそのまま出しているかを見る。
// カードの下のほう（能力・特殊能力・素質・ランキングの推移・王座戦と防衛戦）は最初の1画面に入らず基準画像に写らないので、
// ここで「項目が全部ある」を確かめる（docs/backlog.md M2 の T-215）。
// DOM を書き換える確かめ（ボタンを押す・箱を動かすなど）はしない（撮る画像が変わるため。押したときの動きは e2e が確かめる）。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = Dopa.ui,
    text = ui.textOf,
    findKey = ui.findKey,
    test = (name, fn) => ui.registerSelfTest(name, fn, { screen: 'result' }),
    ok = ui.ok,
    q = ui.q,
    qa = ui.qa;

  function resultOf() {
    const data = ui.game.current();
    return data && data.view && data.view.phase === 'result' && data.view.result ? data.view.result : null;
  }

  function factValue(root, key) {
    return text(q(root, '[data-fact="' + key + '"] [data-fact-value]'));
  }

  // 名前・二つ名・終わり方・名鑑・作成モード・天才型・評価の札が view.result のまま
  test('結果カード：名前・二つ名・終わり方・名鑑・作成モード・天才型が view.result のまま', function (ctx) {
    const r = resultOf();
    if (!r) return '画面の状態（view.result）が読めません';
    const C = Dopa.config;
    if (text(q(ctx.root, '[data-name]')) !== r.name) return '名前が view と違います';
    const nick = q(ctx.root, '[data-nickname]');
    if (!nick || nick.getAttribute('data-nickname') !== (r.nickname || '')) return '二つ名の目印が view と違います';
    if (r.nickname && text(nick).indexOf(r.nickname) < 0) return '二つ名「' + r.nickname + '」が出ていません';
    const end = q(ctx.root, '[data-ending]');
    const ending = findKey(C.career.endings, r.ending);
    if (!end || end.getAttribute('data-ending') !== r.ending || !ending || ending.label !== r.endingLabel) return '終わり方の目印か label が違います';
    if (text(q(ctx.root, '[data-ending-label]')) !== r.endingLabel) return '終わり方が「' + text(q(ctx.root, '[data-ending-label]')) + '」';
    // 目印 data-saved は終わり方の行（data-ending）に1つだけ（T-405）
    const savedAll = qa(ctx.root, '[data-saved]');
    const saved = savedAll[0];
    if (savedAll.length !== 1 || saved !== end) return '目印 data-saved が終わり方の行に1つだけではありません（' + savedAll.length + 'つ）';
    if (saved.getAttribute('data-saved') !== (r.saved ? 'yes' : 'no') || r.saved !== !!ending.saved) return '名鑑に残るかが view・config と違います';
    const mode = q(ctx.root, '[data-mode]');
    if (!mode || mode.getAttribute('data-mode') !== r.mode || !text(mode) || text(mode) !== Dopa.save.modeLabel(r.mode)) return '作成モードが「' + text(mode) + '」';
    if (!!q(ctx.root, '[data-genius]') !== !!r.genius) return '天才型の印が view と違います';
    const rank = q(ctx.root, '[data-senior-rank]');
    if (!rank || rank.getAttribute('data-senior-rank') !== r.seniorRank) return '評価の札が view と違います';
    const line = q(saved, '.res-saved') || q(saved, '[data-save-note]');
    return ok(r.endingLabel + '・' + text(line) + '・' + text(mode) + (r.genius ? '・天才型' : ''));
  });

  // 必殺技（T-613）：view.result.skills のまま（覚えた順・系統の言葉）。なければ「なし」。称号の下・能力の上
  test('結果カード：必殺技が view.result.skills のまま（覚えた順・系統）で、称号と能力のあいだ', function (ctx) {
    const r = resultOf();
    if (!r) return '画面の状態（view.result）が読めません';
    const sec = q(ctx.root, '[data-skills]');
    if (!sec || sec.getAttribute('data-skills') !== String(r.skills.length)) return '必殺技の節がないか、数が view と違います';
    const got = Array.from(qa(sec, '[data-skill]')).map((n) => n.getAttribute('data-skill') + ':' + n.getAttribute('data-skill-line') + ':' + Array.from(n.children).map(text).join(' ')).join('|');
    const want = r.skills.map((k) => k.key + ':' + k.line + ':' + findKey(Dopa.config.skillLines, k.line).label + ' ' + k.label).join('|');
    if (got !== want) return '必殺技が「' + got + '」（' + want + '）';
    if (!r.skills.length && text(q(sec, '[data-skill-none]')) !== 'なし') return '技がないときの「なし」がありません';
    const prev = sec.previousElementSibling;
    const next = sec.nextElementSibling;
    if (!prev || !prev.hasAttribute('data-honors') || !next || !next.hasAttribute('data-abilities')) return '必殺技の節が称号と能力のあいだにありません';
    return ok(r.skills.length ? r.skills.map((k) => k.label).join('・') : 'なし');
  });

  // 経歴：スタイル・階級（履歴）・ジム（履歴）・引退時の年齢・通算戦績・最高位・通算の防衛が view.result のまま（画面で足し引きしない）
  test('結果カード：経歴が view.result のまま（階級とジムの履歴を含む）', function (ctx) {
    const r = resultOf();
    if (!r) return '画面の状態（view.result）が読めません';
    const C = Dopa.config;
    const root = ctx.root;
    if (factValue(root, 'style') !== r.styleLabel) return 'スタイルが「' + factValue(root, 'style') + '」';
    const classes = (r.classHistory.length ? r.classHistory : [r.weightClass]).map((k) => findKey(C.weightClasses, k).label);
    if (factValue(root, 'weight') !== classes.join(' → ')) return '階級が「' + factValue(root, 'weight') + '」（' + classes.join('・') + '）';
    if (classes[classes.length - 1] !== r.weightClassLabel) return '階級の履歴の最後が引退時の階級と違います';
    const gym = factValue(root, 'gym');
    if (r.gymHistory.length > 1) {
      if (gym !== r.gymHistory.map((g) => g.name).join(' → ')) return 'ジムの履歴が「' + gym + '」';
      if (r.gymHistory[r.gymHistory.length - 1].name !== r.gym.name) return 'ジムの履歴の最後が引退時のジムと違います';
    } else if (gym.indexOf(r.gym.name) !== 0 || gym.indexOf(r.gym.label) < 0) return 'ジムが「' + gym + '」';
    if (factValue(root, 'age') !== r.age + '歳') return '年齢が「' + factValue(root, 'age') + '」（' + r.age + '）';
    if (factValue(root, 'record') !== ui.seniorCard.recordText(r.record)) return '戦績が「' + factValue(root, 'record') + '」';
    if (factValue(root, 'best') !== r.bestTitleLabel) return '最高位が「' + factValue(root, 'best') + '」';
    if (factValue(root, 'defenses') !== r.defenses + '回') return '防衛が「' + factValue(root, 'defenses') + '」';
    return ok(classes.join('→') + '・' + gym + '・' + factValue(root, 'record'));
  });

  // 項目が全部ある：称号・能力（総合と7つ）・特殊能力・素質・ランキングの推移・王座戦と防衛戦（下のほうは基準画像に写らない）
  test('結果カード：称号・能力・特殊能力・素質・ランキングの推移・王座戦と防衛戦が全部ある', function (ctx) {
    const r = resultOf();
    if (!r) return '画面の状態（view.result）が読めません';
    const C = Dopa.config;
    const root = ctx.root;
    const badges = Array.from(qa(root, '[data-badge]'));
    if (badges.map(text).join('|') !== r.titles.map((t) => t.label).join('|')) return '称号が「' + badges.map(text).join('・') + '」';
    const abilities = Array.from(qa(root, '[data-ability]'));
    if (abilities.length !== C.abilityKeys.length || abilities.length !== r.abilities.length) return '能力が ' + abilities.length + 'つ';
    for (let i = 0; i < abilities.length; i++) {
      const a = r.abilities[i];
      const node = abilities[i];
      if (node.getAttribute('data-ability') !== a.key || Array.from(node.children).map(text).join(' ') !== a.label + ' ' + a.rank + ' ' + a.value) return '能力「' + text(node) + '」が view と違います';
    }
    const total = q(root, '[data-total]');
    if (!total || total.getAttribute('data-total') !== String(r.total) || Array.from(total.children).map(text).slice(1).join(' ') !== r.totalRank + ' ' + r.total) return '総合が「' + text(total) + '」';
    const perks = Array.from(qa(root, '[data-perk]'));
    if (perks.map((p) => p.getAttribute('data-perk') + ':' + text(p)).join('|') !== r.perks.map((p) => p.key + ':' + p.label).join('|')) return '特殊能力が view と違います';
    if (!r.perks.length && !q(root, '[data-perk-none]')) return '特殊能力がないときの「なし」がありません';
    if (factValue(root, 'growth') !== r.growthTypeLabel) return '成長の型が「' + factValue(root, 'growth') + '」';
    if (!factValue(root, 'genius')) return '天才型の行がありません';
    const steps = Array.from(qa(root, '[data-rank-history] [data-step]'));
    if (steps.length !== r.rankHistory.length) return 'ランキングの推移が ' + steps.length + '行（view は ' + r.rankHistory.length + '）';
    for (let i = 0; i < steps.length; i++) {
      const h = r.rankHistory[i];
      const node = steps[i];
      // 期の呼び方（行の termLabel）、pos はそのまま（足し引きしない）。0 は圏外の言い方、王座のある行は王座の表示名を添える
      if (node.getAttribute('data-pos') !== String(h.pos)) return 'ランキングの推移の ' + (i + 1) + '行目の pos が違います';
      const want = h.termLabel + ' ' + (h.title ? findKey(C.career.titles, h.title).label + ' ' : '') + (h.pos > 0 ? h.pos + '位' : C.career.ranking.unrankedLabel);
      const got = Array.from(node.children).map(text).join(' ');
      if (got !== want) return 'ランキングの推移の ' + (i + 1) + '行目が「' + got + '」（' + want + '）';
    }
    const fights = r.fights.filter((f) => !!f.titleAtStake);
    const rows = Array.from(qa(root, '[data-title-fight]'));
    if (rows.length !== fights.length) return '王座戦と防衛戦が ' + rows.length + '行（view は ' + fights.length + '）';
    for (let i = 0; i < rows.length; i++) {
      const f = fights[i];
      const cells = Array.from(rows[i].children).map(text);
      if (rows[i].getAttribute('data-result') !== f.result || cells[0] !== f.termLabel || cells[1] !== f.label || cells.join(' ').indexOf(f.resultLabel) < 0) return '王座戦と防衛戦の ' + (i + 1) + '行目が「' + cells.join(' ') + '」';
      const row = findKey(C.fight.results, f.result);
      const tone = row && row.outcome === 'loss' ? 'lose' : row && row.outcome;
      if (rows[i].getAttribute('data-tone') !== tone) return '王座戦と防衛戦の ' + (i + 1) + '行目の色分けが config の outcome と違います';
    }
    if (!fights.length && !q(root, '[data-fight-none]')) return '王座戦と防衛戦がないときの「なし」がありません';
    return ok('称号' + badges.length + '・能力' + abilities.length + '・特殊能力' + perks.length + '・推移' + steps.length + '・王座の試合' + rows.length);
  });

  // 期の呼び方（T-308。docs/api.md 7節 E28）：ランキングの推移と王座戦・防衛戦の全部の行の頭に、行の termLabel がそのまま出ている。
  // 呼び方は view の値を出すだけ（画面で期の番号から作らない）。view の行に termLabel がないのも落とす
  test('結果カード：ランキングの推移と王座戦・防衛戦の行に期の呼び方が出ている', function (ctx) {
    const r = resultOf();
    if (!r) return '画面の状態（view.result）が読めません';
    const root = ctx.root;
    const steps = Array.from(qa(root, '[data-rank-history] [data-step]'));
    const fights = r.fights.filter((f) => !!f.titleAtStake);
    const rows = Array.from(qa(root, '[data-title-fight]'));
    const check = (what, nodes, list) => {
      if (nodes.length !== list.length) return what + 'が ' + nodes.length + '行（view は ' + list.length + '）';
      for (let i = 0; i < nodes.length; i++) {
        const want = list[i].termLabel;
        if (typeof want !== 'string' || !want) return what + 'の ' + (i + 1) + '行目の view に termLabel がありません';
        const term = q(nodes[i], '[data-term-label]');
        if (!term || nodes[i].firstElementChild !== term) return what + 'の ' + (i + 1) + '行目の頭に期の呼び方の欄がありません';
        if (text(term) !== want) return what + 'の ' + (i + 1) + '行目の期の呼び方が「' + text(term) + '」（view は ' + want + '）';
        const box = term.getBoundingClientRect();
        if (term.scrollWidth > Math.ceil(box.width) + 1) return what + 'の ' + (i + 1) + '行目の期の呼び方がはみ出しています';
      }
      return '';
    };
    const bad = check('ランキングの推移', steps, r.rankHistory) || check('王座戦と防衛戦', rows, fights);
    if (bad) return bad;
    const first = (list) => (list.length ? list[0].termLabel + '〜' + list[list.length - 1].termLabel : 'なし');
    return ok('推移 ' + steps.length + '行（' + first(r.rankHistory) + '）・王座の試合 ' + rows.length + '行（' + first(fights) + '）');
  });

  // 王座戦・防衛戦の行の相手の名前の欄（T-413。持ち越しの12。PO の決定 D-100 (9) の案1）：どの行も、相手の名前の欄（4列目）の幅が
  // 決めた幅（CSS 変数 --res-opponent-min。result.css。幅360未満は 5em、幅360以上は 0）以上。幅360未満では決めた幅が0より大きい。
  // 残りの幅がそれより狭い行（幅320前後の長い組み合わせ）だけ、相手の名前が行の下の段に回る。下の段に回ったときは、
  // 期・試合・結果（1行目）より下で、行の枠の中。幅360以上（WIDE_PX）では、5文字までの名前の行は1行のまま（見た目を変えない。完了条件1）で、
  // 6文字以上（海外の相手。T-708 の回13d2）は残りの幅に収まらない行だけ下の段に回る。名前が切れないことは selftest-names.js。
  // 期・試合・結果の欄は横にはみ出さない
  const WIDE_PX = 360;
  test('結果カード：王座戦・防衛戦の行で相手の名前の欄が決めた幅以上（狭いときだけ下の段に回る）', function (ctx) {
    const r = resultOf();
    if (!r) return '画面の状態（view.result）が読めません';
    const rows = Array.from(qa(ctx.root, '[data-title-fight]'));
    if (!rows.length) return ok('王座の試合なし');
    let min = null;
    let stacked = 0;
    let narrowest = Infinity;
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const cells = Array.from(row.children);
      const opp = q(row, '.res-fight-opponent');
      if (cells.length !== 4 || cells[3] !== opp) return (i + 1) + '行目の4列目が相手の名前の欄ではありません';
      const want = parseFloat(getComputedStyle(opp).minWidth);
      if (!(want >= 0)) return '相手の名前の欄の決めた幅（--res-opponent-min）が読めません（min-width ' + getComputedStyle(opp).minWidth + '）';
      if (window.innerWidth < WIDE_PX && !(want > 0)) return '幅 ' + window.innerWidth + 'px（' + WIDE_PX + '未満）なのに相手の名前の欄の決めた幅が ' + want + 'px';
      if (min === null) min = want;
      const o = opp.getBoundingClientRect();
      if (o.width + 0.5 < want) return (i + 1) + '行目の相手の名前の欄が ' + Math.round(o.width) + 'px（決めた幅 ' + Math.round(want) + 'px より狭い）';
      narrowest = Math.min(narrowest, o.width);
      const box = row.getBoundingClientRect();
      if (o.left < box.left - 1 || o.right > box.right + 1 || o.bottom > box.bottom + 1) return (i + 1) + '行目の相手の名前の欄が行の枠からはみ出しています';
      const first = cells.slice(0, 3).map((n) => n.getBoundingClientRect());
      for (let k = 0; k < 3; k++) {
        if (first[k].right > box.right + 1 || cells[k].scrollWidth > Math.ceil(first[k].width) + 1) return (i + 1) + '行目の ' + (k + 1) + '列目がはみ出しています';
        if (Math.abs(first[k].top - first[0].top) > 2) return (i + 1) + '行目の期・試合・結果が1行に並んでいません';
      }
      const down = o.top >= first[0].bottom - 1;
      if (down) {
        stacked++;
        // 幅360以上で下の段に回ってよいのは、6文字以上（海外の相手。T-708）で、残りの幅に名前が収まらない行だけ
        const range = document.createRange();
        range.selectNodeContents(opp);
        const room = o.right - first[2].right - parseFloat(getComputedStyle(row).columnGap);
        const fits = range.getBoundingClientRect().width <= room;
        if (window.innerWidth >= WIDE_PX && (fits || Array.from(opp.textContent).length <= 5)) return '幅 ' + window.innerWidth + 'px（' + WIDE_PX + '以上）なのに ' + (i + 1) + '行目の相手の名前が下の段に回っています';
      } else if (o.left < first[2].right - 1) return (i + 1) + '行目の相手の名前の欄が結果の欄に重なっています';
    }
    return ok(rows.length + '行・下の段 ' + stacked + '行・名前の欄の最小 ' + Math.round(narrowest) + 'px（決めた幅 ' + Math.round(min) + 'px）');
  });

  // 保存できなかったときの1行（T-302・T-405）：view.result.saved が真で data.saveStatus が 'seed' か 'failed' のときだけ、
  // data-save-note（値は saveStatus）が1つあり、文は config.storage.notSavedLabels のそのキーの言葉。そのときは緑の
  // 「この選手は名鑑に残る」（.res-saved）を出さない（D-096 (2)。並べると読んで矛盾する。出ていたら落とす）。目印 data-saved は yes のまま。
  // それ以外（'saved'・null、名鑑に残らない形）は 1行がなく、終わり方の行に「名鑑に残る／残らない」の1つ（.res-saved）がある。
  // 最初の1画面（カードの箱の見えている所）に入り、横にはみ出さない。
  // 'seed' の形は見本がないので、node のテスト tests/build/result-save.test.js が作り物の data と DOM で確かめる
  const SAVED_TEXT = 'この選手は名鑑に残る';
  const LOST_TEXT = 'この選手は名鑑に残らない';
  test('結果カード：保存できなかったときだけ、名鑑に残らないわけの1行で、緑の「名鑑に残る」は出さない（data.saveStatus）', function (ctx) {
    const data = ui.game.current();
    const r = resultOf();
    if (!data || !r) return '画面の状態（view.result）が読めません';
    const status = data.saveStatus === undefined ? null : data.saveStatus;
    if ([null, 'saved', 'seed', 'failed'].indexOf(status) < 0) return 'data.saveStatus が知らない値: ' + status;
    const isPreset = ctx.params && ctx.params.preset === 'not-saved';
    if (isPreset && !(status === 'failed' && r.saved)) return '見本 not-saved が「名鑑に残る形で saveStatus が failed」ではありません';
    const want = r.saved && (status === 'seed' || status === 'failed');
    const end = q(ctx.root, '[data-ending]');
    if (!end) return '終わり方の行がありません';
    const notes = qa(ctx.root, '[data-save-note]');
    const lines = qa(ctx.root, '.res-saved');
    const cardText = text(q(ctx.root, '[data-card]'));
    if (!want) {
      if (notes.length) return 'saveStatus が ' + status + '（名鑑に残る形: ' + r.saved + '）なのに data-save-note があります';
      const wantText = r.saved ? SAVED_TEXT : LOST_TEXT;
      if (lines.length !== 1 || !end.contains(lines[0]) || text(lines[0]) !== wantText) return '終わり方の行に「' + wantText + '」が1つではありません';
      return ok('saveStatus ' + status + '（1行なし・' + wantText + '）');
    }
    if (lines.length || cardText.indexOf(SAVED_TEXT) >= 0) return '保存できなかった（' + status + '）のに「' + SAVED_TEXT + '」が出ています';
    if (notes.length !== 1) return 'data-save-note が ' + notes.length + 'つ';
    const note = notes[0];
    if (!end.contains(note)) return '1行が終わり方の行の中にありません';
    if (note.getAttribute('data-save-note') !== status) return 'data-save-note が「' + note.getAttribute('data-save-note') + '」（狙いは ' + status + '）';
    const label = Dopa.config.storage.notSavedLabels[status];
    if (!label || text(note) !== label) return '1行が「' + text(note) + '」（config は「' + label + '」）';
    if (end.getAttribute('data-saved') !== 'yes') return '目印 data-saved が yes ではありません（名鑑に残る形の選手）';
    const box = q(ctx.root, '.scroll').getBoundingClientRect();
    const n = note.getBoundingClientRect();
    if (n.top < box.top - 1 || n.bottom > box.bottom + 1 || n.bottom > ui.area().bottom) return '1行が最初の1画面に入っていません（bottom=' + Math.round(n.bottom) + '）';
    if (note.scrollWidth > note.clientWidth + 1) return '1行が横にはみ出しています';
    return ok(status + '：' + label + '（「' + SAVED_TEXT + '」なし）');
  });

  // 並びとボタン：経歴が能力より上。カードは中の箱（.scroll）で動き、ボタン2つは箱の外の下に見えたまま。
  // 主ボタン「もう一度遊ぶ」がいちばん下、「タイトルへ」はその上。2回押しのボタンはない
  test('結果カード：経歴が能力より上、カードは中で動き、ボタン2つは下に見えたまま', function (ctx) {
    const root = ctx.root;
    const career = q(root, '[data-career]');
    const abilities = q(root, '[data-abilities]');
    if (!career || !abilities) return '経歴か能力がありません';
    if (!(career.compareDocumentPosition(abilities) & Node.DOCUMENT_POSITION_FOLLOWING)) return '経歴が能力より下にあります';
    const box = q(root, '.scroll');
    if (!box || !box.contains(career) || !box.contains(abilities)) return 'カードが中の箱（.scroll）に入っていません';
    const primary = qa(root, '[data-primary]');
    if (primary.length !== 1 || primary[0].getAttribute('data-action') !== 'again') return '主ボタンが「もう一度遊ぶ」ではありません';
    const title = q(root, '[data-action="title"]');
    if (!title) return '「タイトルへ」がありません';
    if (box.contains(primary[0]) || box.contains(title)) return 'ボタンが中の箱の中にあります';
    const p = primary[0].getBoundingClientRect();
    const t = title.getBoundingClientRect();
    if (p.bottom > ui.area().bottom + 1 || t.top < 0) return 'ボタンが画面の下に見えていません（bottom=' + Math.round(p.bottom) + '）';
    if (!(t.bottom <= p.top + 1)) return '「タイトルへ」が主ボタンの上にありません';
    if (q(root, '[data-confirm]')) return '2回押しのボタンがあります';
    return ok('主ボタンの下端 ' + Math.round(p.bottom) + ' / ' + ui.area().bottom);
  });

  // 名鑑に残らないわけの1行は語のまとまりの小箱のあいだでだけ折れる（T-506c。parts.phrases の行を詰める形。D-172 (2)）。
  // 1行は保存できなかった・シード指定のときだけ出る（見本 not-saved）
  test('結果カード：名鑑に残らないわけの1行が語の切れ目でだけ折れる（T-506c）', (ctx) =>
    q(ctx.root, '.res-save-note') ? ui.phraseFill(ctx.root, '.res-save-note') : ok('1行なし'));
})(globalThis);
