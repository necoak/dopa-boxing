'use strict';
// 王座を獲ったあとの選択の画面だけの自己テスト（T-214）。検査用の1枚（dist/index.test.html）にだけ入る。
// 全画面に共通の項目は src/ui/selftest.js、登録口は src/ui/testapi.js。
// 正は view（Dopa.ui.game.current() の data.view。view.choices・view.career）と config。画面がそれをそのまま出しているかを見る。
// DOM を書き換える確かめ（ボタンを押すなど）はしない（撮る画像が変わるため。押したときの動きは e2e が確かめる）。
// ただし文の折れの項目（T-506d）だけは、2回押しのボタンを1回押して構えた注意の文を見て、見たあとすぐ押す前に戻す（ui.phraseArmed）。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = Dopa.ui,
    text = ui.textOf,
    findKey = ui.findKey,
    test = (name, fn) => ui.registerSelfTest(name, fn, { screen: 'titlechoice' }),
    ok = ui.ok,
    NO_STATE = ui.NO_STATE,
    q = ui.q,
    qa = ui.qa;

  const dataOf = () => ui.phaseData('titleChoice');

  // 下馬評の札（T-611。E46 の odds）：data-chance が E1 の chance、比・言葉が odds の text・label、色が odds.key、strength が odds.label。
  // 戻すのは食い違いの理由（合っていれば ''）
  function oddsWrong(box, choice) {
    const odds = choice.odds;
    if (!odds) return 'view に odds がありません';
    const chip = q(box, '[data-chance]');
    if (!chip || chip.getAttribute('data-chance') !== String(choice.chance)) return 'data-chance が ' + (chip && chip.getAttribute('data-chance')) + '（view は ' + choice.chance + '）';
    if (choice.chance !== odds.chance) return 'chance と odds.chance が違います';
    if (text(q(chip, '[data-odds-text]')) !== odds.text) return '比が「' + text(q(chip, '[data-odds-text]')) + '」（' + odds.text + '）';
    if (text(q(chip, '[data-odds-label]')) !== odds.label || choice.strength !== odds.label) return '言葉が「' + text(q(chip, '[data-odds-label]')) + '」（' + odds.label + '）';
    if (!chip.classList.contains('mc-odds-' + odds.key)) return '色が ' + chip.className + '（' + odds.key + '）';
    if (/%/.test(text(box))) return '%が出ています（下馬評の形にした）';
    return '';
  }

  // 防衛が苦しい（T-515b。view.danger の defenseHard）：あれば次の防衛戦の箱に data-danger とピンチの言葉（高さ 700 以上だけ見える）。
  // なければどちらもない
  test('王者の選択：防衛が苦しいときだけ、次の防衛戦の箱をピンチの見た目に（T-515b）', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const hard = ((data.view.danger && data.view.danger.items) || []).filter((x) => x.key === 'defenseHard')[0];
    const box = q(ctx.root, '[data-odds="defend"]');
    const word = q(ctx.root, '[data-danger-label]');
    if (!hard) return box && box.hasAttribute('data-danger') || word ? 'view.danger に defenseHard がないのにピンチの印があります' : ok('defenseHard なし');
    if (!box || box.getAttribute('data-danger') !== 'defenseHard' || !word || text(word) !== hard.label) return '次の防衛戦の箱にピンチの印か言葉がありません';
    const tall = window.innerHeight >= ui.verticalGapFrom;
    if (ui.isShown(word) !== tall) return '高さ ' + window.innerHeight + ' でピンチの言葉が' + (tall ? '見えていません' : '見えています');
    return ok(hard.label);
  });

  // ボタン：view.choices にある選択肢だけ。「防衛戦に出る」が主ボタンでいちばん下、返上して上へと勇退は2回押し、
  // 階級を変えるは1回押し。上の段のボタンは主ボタンより上
  test('王者の選択：ボタンが view.choices のとおり（防衛が主ボタン、返上と勇退は2回押し、階級を変えるは1回押し）', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const keys = data.view.choices.map((c) => c.key);
    const primary = ui.primaryOne(ctx.root);
    if (typeof primary === 'string') return primary;
    const p = primary[0];
    if (p.getAttribute('data-action') !== 'defend' || text(p) !== findKey(data.view.choices, 'defend').label) return '主ボタンが「' + text(p) + '」';
    const want = { moveUp: ['move-up', true], changeClass: ['change-class', false], retire: ['retire', true] };
    const top = p.getBoundingClientRect().top;
    const shown = [];
    for (const key of Object.keys(want)) {
      const b = q(ctx.root, '[data-action="' + want[key][0] + '"]');
      const has = keys.indexOf(key) >= 0 && data.actions.some((a) => a.type === 'titleAction' && a.choice === key);
      if (!!b !== has) return key + ' のボタンの有無が view.choices・actions と違います';
      if (!b) continue;
      if (b.hasAttribute('data-confirm') !== want[key][1]) return key + ' の2回押しの印が違います';
      if (b.hasAttribute('data-primary')) return key + ' が主ボタンです';
      if (b.getBoundingClientRect().bottom > top + 1) return key + ' が主ボタンより下にあります';
      if (!b.closest('[data-upper]')) return key + ' が上の段にありません';
      if (key !== 'moveUp' && text(b) !== findKey(data.view.choices, key).label) return key + ' のボタンの文字が view.choices の label と違います';
      shown.push(text(b));
    }
    if (q(ctx.root, '[data-action="back"]')) return '戻るがあります';
    const below = ui.belowProblem(ctx.root, p, '主ボタン');
    if (below) return below;
    return ok('主ボタン「' + text(p) + '」・上の段「' + shown.join('」「') + '」');
  });

  // いまの王座（階級名つき）と通算の防衛の回数、2つの目安（次の防衛戦・上の王座戦）が view と config のまま
  test('王者の選択：王座と防衛の回数、次の防衛戦と上の王座戦の目安が view と config のまま', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const v = data.view;
    const config = Dopa.config;
    const belt = q(ctx.root, '[data-title]');
    if (!belt || belt.getAttribute('data-title') !== v.career.title) return '王座の目印が view.career.title と違います';
    const name = text(q(belt, '[data-title-name]'));
    if (name !== v.boxer.weightClassLabel + ' ' + v.career.titleLabel) return '王座の名前が「' + name + '」';
    const def = q(belt, '[data-defenses]');
    if (!def || def.getAttribute('data-defenses') !== String(v.career.defenses) || text(def).indexOf(v.career.defenses + '回') < 0) return '防衛の回数が view.career.defenses と違います';

    const defend = findKey(v.choices, 'defend');
    const kind = findKey(config.fight.kinds, 'defense');
    const dc = q(ctx.root, '[data-odds="defend"]');
    if (!dc) return '次の防衛戦の目安がありません';
    if (text(q(dc, '[data-label]')).indexOf(kind.label) < 0) return '次の防衛戦の見出しが config.fight.kinds の label と違います';
    if (text(q(dc, '[data-opponent-role]')) !== kind.opponentLabel) return '相手の呼び方が config.fight.kinds の defense の opponentLabel と違います';
    if (text(q(dc, '[data-strength]')) !== defend.strength) return '相手の強さが view.choices の defend.strength と違います';
    const dr = q(dc, '[data-chance]');
    const dw = oddsWrong(dc, defend);
    if (dw) return '防衛戦の下馬評：' + dw;

    const up = findKey(v.choices, 'moveUp');
    const uc = q(ctx.root, '[data-odds="moveUp"]');
    if (!!up !== !!uc) return '上の王座戦の目安の有無が view.choices と違います';
    let upText = '';
    if (up) {
      const t = findKey(config.career.titles, up.title);
      const fightKind = t && findKey(config.fight.kinds, t.fight);
      if (!fightKind || text(q(uc, '[data-label]')) !== fightKind.label) return '上の王座戦の見出しが config の王座戦の label と違います';
      const ur = q(uc, '[data-chance]');
      const uw = oddsWrong(uc, up);
      if (uw) return '上の王座戦の下馬評：' + uw;
      // 2つが横に並ぶ（企画書12節「並べて出す」）
      const a = dc.getBoundingClientRect();
      const b = uc.getBoundingClientRect();
      if (Math.abs(a.top - b.top) > 1 || b.left < a.right - 1) return '2つの目安が横に並んでいません';
      upText = '・' + fightKind.label + ' ' + text(ur);
    }
    // 「ライン」と内部の点数の言葉は出さない（K9）
    const all = text(q(ctx.root, '#app'));
    for (const w of ['ライン', '試合力', '評価']) if (all.indexOf(w) >= 0) return '「' + w + '」が出ています';
    return ok(name + '・防衛' + v.career.defenses + '回・' + kind.label + ' ' + text(dr) + '（' + defend.strength + '）' + upText);
  });

  // 構えたところ（titlechoice:confirm の draft.armed）：そのボタンに data-armed、注意の文が替わる（data-armed-text）。
  // 構えていないときは、どちらもない
  test('王者の選択：2回押しの構えが見本の draft のとおり', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const want = data.draft && data.draft.armed;
    const armed = qa(ctx.root, '[data-armed]');
    const note = q(ctx.root, '[data-confirm-note]');
    if (!want) {
      if (armed.length) return '構えていないのに data-armed があります';
      if (note && note.hasAttribute('data-armed-text')) return '構えていないのに注意の文が替わっています';
      // 構える前の注意の文は、ある2回押しのボタンだけを言う（T-217。勇退する がないのに「勇退」と言わない）
      if (note) {
        const has = { 返上: !!q(ctx.root, '[data-choice="moveUp"]'), 勇退: !!q(ctx.root, '[data-choice="retire"]') };
        for (const w of Object.keys(has)) if ((text(note).indexOf(w) >= 0) !== has[w]) return '注意の文「' + text(note) + '」と2回押しのボタン（' + w + '）が合っていません';
      }
      return ok('構えなし：' + text(note));
    }
    if (armed.length !== 1 || armed[0].getAttribute('data-choice') !== want) return '構えたボタンが ' + want + ' ではありません';
    if (!note || !note.hasAttribute('data-armed-text') || text(note).indexOf('もう一度押すと') !== 0) return '注意の文が構えた形に替わっていません';
    return ok(text(armed[0]) + '：' + text(note));
  });

  // 2回押しの注意の文は語のまとまりの小箱のあいだでだけ折れる（T-506d。parts.phrases の行を詰める形。D-172 (2)）。
  // 返上して上へ・勇退するを1つずつ1回押して構えた文も見て、もとに戻す（titlechoice:confirm の構えも戻す）
  test('王者の選択：注意の文が語の切れ目でだけ折れる（T-506d）', (ctx) =>
    q(ctx.root, '.tc-note') ? ui.allOk([() => ui.phraseFill(ctx.root, '.tc-note'), () => ui.phraseArmed(ctx.root, '.tc-note', ui.phraseFill)]) : ok('注意の文なし'));
})(globalThis);
