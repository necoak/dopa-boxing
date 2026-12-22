'use strict';
// 昇格・ランキングの画面（企画書12節「級と昇格」「ランキング」「王座」・17節「画面一覧」の昇格・ランキング。T-212）。
// プレイ中の画面（360×560 でも1画面に収める）。知らせの画面の形（Dopa.ui.parts.notice。見出し・中身・いちばん下に主ボタン）。
// 中身は view.current（待ち行列の先頭のデータ。エンジンの局面 promote）の kind で3つに分かれる。
//   - class（級の昇格）：上がった級（view.current.to）を大きく、どの級からどの級へ（from → to。config.career.classes の label）。
//     通算の戦績（view.career.record）と、その級の試合（config.career.classes の fight を config.fight.kinds の label に）
//   - ranked（ランカー入り）：国内ランカー（config.career.belowTitleLabels.ranked）と順位（view.current.rankPos）。
//     王座挑戦までの距離（view.progress.stage）と次の目標（view.progress.nextGoal）、挑戦の声がかかる順位
//     （config.career.ranking.challengeFrom。企画書12節「3位以内になると、期の終わりに王座挑戦の抽選」）
//   - challenge（王座挑戦の声）：王座名（階級名つき。view.boxer.weightClassLabel と config.career.titles の label）と、
//     次の期の試合が王座戦になること（config.career.titles の fight を config.fight.kinds の label とラウンド数に）。
//     ランキング（view.career.ranking）と通算の戦績。札の中に下馬評（view.current.odds。T-611。その王座戦の基準の相手との比と言葉と色。
//     相手は次の期に決まるので名前は出さない。D-144 (7)・D-150。目印 data-challenge-odds〔odds.key〕と parts.oddsChip の data-odds-*）
// 主ボタン「次へ」（いちばん下）。【動き】押すと next をかけて次の画面へ（タップなしでは進まない）
// 【演出】昇格の札が上がる（T-409。企画書17節「昇格・ランキング」。docs/api.md 9節「演出（M4）」・docs/backlog.md M4 の F1〜F9）：
//   進行が描いた画面で、きっかけ（級の昇格・ランカー入りは promoted、王座挑戦の声は challengeOffered。重い怪我の知らせのあとに
//   「次へ」で着いたときは、進行が持ち越したきっかけ。Dopa.ui.game.cued。D-120）があるときだけ、段 rise を見せる。札が下から
//   上がってきて止まり、札の後ろを光の筋が上へ抜ける（.pm-lift。目印 data-fx-scene="rise"。札の中で、札の言葉の後ろ）。札が
//   上がりきるまで項目の表は伏せる（visibility なので場所は取ってあり、画面はずれない）。3つの形（class・ranked・challenge）で同じ動き。
//   長さは Dopa.ui.timing の場面 rise（CSS へは --fx-rise）。動きを減らす設定・setScale(0) では 0 で、演出を出さない。止まる画面：
//   演出の途中で「次へ」を押すと、演出を終えた見た目にして data-fx を外すだけ（画面は移らない。次の1回で進む。F6）。
//   音（Dopa.ui.sound）：札が上がり始める時に rise（演出のない描き方では描いたときに1回）。振動はしない
//
// 【T-514】大一番の予告・次の目標・縦の配り（ユーザーの意見 D-138 (a)(b)(e)。D-139・D-140）
//   - 王座挑戦の声（challenge）：次の期の王座戦を大一番の予告として大きくする。札に「大一番」の札（config.outlook.bigLabel。
//     data-big-tag）と、懸かるもの「勝てば王者」（config.outlook.stakeLabels.title。data-stake="title"）を足し、札を金の縁にする
//     （.pm-badge-big。目印 data-big）。王座戦は必ず大一番（config.outlook.bigStakes に title がある）
//   - 級の昇格・ランカー入り（class・ranked）：項目の表の下に、次の目標（view.goal。昇格したあとの値）と距離の欄
//     （parts.goalPanel。名札「次の目標」）。高さ 700 以上は道のり（goal.ladder）も。ランカー入りの「次の目標」の項目
//     （view.progress.nextGoal）はこの欄に替えた（同じ目標を2回出さない）。挑戦の声の確率の目安（%）は出さない（noChance）
//   - 縦の配り（高さ 700 以上。D-138 (e)）：札と項目の表を大きくし、要素の間を広げる。自己テスト「縦の空きが上限以下」（promote 20%）
//
// 言葉と数は view と config から取る（D-059。画面に言葉の表を持たない）。確率・判定を計算し直さない（K5）。
// 挑戦の声の確率の目安（challengeOffered の chance）は出さない（声がかかる確率で、勝つ目安ではないので読み違えるため）。
// 状態（data）：src/ui/game.js の { state, view, actions, events }。見本は src/ui/presets.js の表から作る。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  function findKey(list, key) {
    for (const x of list || []) if (x.key === key) return x;
    return null;
  }

  // 戦績の書き方（N勝N敗N分）と KO（うちNKO。勝ちがあるときだけ）。練習と試合の帯と同じ書き方
  function recordText(record) {
    const r = record || {};
    const ko = r.w ? ` うち${r.ko || 0}KO` : '';
    return (r.w || 0) + '勝' + (r.l || 0) + '敗' + (r.d || 0) + '分' + ko;
  }

  // 試合の種類（config.fight.kinds）の行
  function fightKind(config, key) {
    return findKey(config.fight && config.fight.kinds, key);
  }

  function render(root, data, ctx) {
    const el = ui.parts.el;
    const label = ui.parts.label;
    const game = ui.game;
    const config = ctx.config;
    const view = data.view;
    const c = view.current || {};
    const career = view.career || {};
    const kind = c.kind || '';

    const lead = [
      el('span', { class: 'nt-who', 'data-name': '', text: (view.boxer && view.boxer.name) || '' }),
      el('span', { class: 'nt-where', 'data-term': '', 'data-nowrap': '', text: (view.boxer && view.boxer.label) || '' }),
    ];

    const fact = (name, value, attrs) =>
      el('div', { class: 'nt-fact' }, [label(name, { class: 'nt-fact-name', 'data-nowrap': '' }), el('span', Object.assign({ class: 'nt-fact-value', 'data-nowrap': '', text: value }, attrs || {}))]);

    let title = '';
    let intro = '';
    let main = '';
    let sub = [];
    const facts = [];
    const mainAttrs = { class: 'pm-main', 'data-main': '', 'data-nowrap': '' };

    if (kind === 'class') {
      const from = findKey(config.career.classes, c.from);
      const to = findKey(config.career.classes, c.to);
      title = '昇格';
      intro = '級が上がった';
      main = to ? to.label : '';
      mainAttrs['data-to'] = c.to || '';
      sub = [
        el('span', { class: 'pm-from', 'data-from': c.from || '', 'data-nowrap': '', text: from ? from.label : '' }),
        el('span', { class: 'pm-arrow', 'aria-hidden': 'true', text: '→' }),
        el('span', { class: 'pm-to', 'data-nowrap': '', text: to ? to.label : '' }),
      ];
      const fk = to ? fightKind(config, to.fight) : null;
      facts.push(fact('戦績', recordText(career.record), { 'data-record': '' }));
      if (fk) facts.push(fact('試合', fk.label, { 'data-fight-kind': fk.key }));
    } else if (kind === 'ranked') {
      title = 'ランキング';
      intro = '国内ランキングに入った';
      main = (config.career.belowTitleLabels && config.career.belowTitleLabels.ranked) || '';
      sub = [el('span', { class: 'pm-rank', 'data-rank-pos': String(c.rankPos), 'data-nowrap': '', text: c.rankPos + '位' })];
      const progress = view.progress || {};
      if (progress.stage) facts.push(fact('王座挑戦までの距離', progress.stage, { 'data-distance': '' }));
      // 次の目標は、項目の表の下の目標の欄（view.goal と距離。T-514）に出す。目標の欄がないとき（view.goal が null）だけ、前のとおり項目に
      if (progress.nextGoal && !view.goal) facts.push(fact('次の目標', progress.nextGoal, { 'data-next-goal': '' }));
      facts.push(fact('挑戦の声', config.career.ranking.challengeFrom + '位以内でかかる', { 'data-challenge-from': String(config.career.ranking.challengeFrom) }));
    } else if (kind === 'challenge') {
      const titleDef = findKey(config.career.titles, c.title);
      title = '王座挑戦';
      intro = '王座挑戦の声がかかった';
      // 階級名と王座名は別々の1行の部品にして、狭い幅ではその間で折れる（「ウェルター級 環太平洋王座」が幅320に入らないため）
      main = [view.boxer && view.boxer.weightClassLabel, titleDef && titleDef.label].filter(Boolean);
      mainAttrs['data-title'] = c.title || '';
      const fk = titleDef ? fightKind(config, titleDef.fight) : null;
      if (fk) {
        // 大一番の予告（T-514）：次の期の王座戦と、懸かるもの「勝てば王者」（config.outlook.stakeLabels.title）
        const stakeWord = (config.outlook && config.outlook.stakeLabels && config.outlook.stakeLabels.title) || '';
        sub = [el('span', { class: 'pm-next-fight', 'data-next-fight': fk.key, 'data-nowrap': '', text: '次の期は' + fk.label })];
        if (stakeWord) sub.push(el('span', { class: 'pm-stake', 'data-stake': 'title', 'data-nowrap': '', text: stakeWord }));
        facts.push(fact('次の期の試合', fk.label + ' ' + fk.rounds + 'R', { 'data-next-fight-rounds': String(fk.rounds) }));
      }
      if (career.ranking > 0) facts.push(fact('ランキング', career.ranking + '位', { 'data-ranking': String(career.ranking) }));
      facts.push(fact('戦績', recordText(career.record), { 'data-record': '' }));
    }

    // 大一番（T-514）：王座挑戦の声の札は、次の期の王座戦の予告として「大一番」の札を付けて金の縁にする
    const big = kind === 'challenge';
    const badgeHead = [];
    if (big) badgeHead.push(el('span', { class: 'pm-big-tag', 'data-big-tag': '', 'data-nowrap': '', text: (config.outlook && config.outlook.bigLabel) || '' }));
    const badgeAttrs = { class: 'pm-badge pm-badge-' + kind + (big ? ' pm-badge-big' : ''), 'data-kind': kind };
    if (big) badgeAttrs['data-big'] = '';
    const badgeBody = [
      el('span', { class: 'pm-intro', 'data-intro': '', 'data-nowrap': '', text: intro }),
      Array.isArray(main)
        ? el('span', { class: 'pm-main pm-main-parts', 'data-main': '', 'data-title': mainAttrs['data-title'] }, main.map((t) => el('span', { class: 'pm-main-part', 'data-nowrap': '', text: t })))
        : el('span', Object.assign({ text: main }, mainAttrs)),
      el('div', { class: 'pm-sub', 'data-sub': '' }, sub),
    ];
    // 挑戦の声の下馬評（T-611。docs/api.md 7節 E46 の current.odds。D-144 (7)・D-150）：相手は次の期に決まるので、その王座戦の基準の相手
    // （ゆらぎなし・相性なし）との下馬評だけ。名前は出さない。比と言葉と色は parts.oddsChip（対戦カードと同じ札）
    if (kind === 'challenge' && c.odds) {
      badgeBody.push(
        el('div', { class: 'pm-odds', 'data-challenge-odds': c.odds.key || '' }, [
          label(config.fight.cardLabels.odds, { class: 'pm-odds-name', 'data-nowrap': '' }),
          ui.parts.oddsChip(c.odds),
          el('span', { class: 'pm-odds-note', 'data-nowrap': '', text: '相手は次の期に決まる' }),
        ])
      );
    }
    const badge = el('div', badgeAttrs, badgeHead.concat(badgeBody));

    const factsNode = el('div', { class: 'nt-facts', 'data-facts': '' }, facts);
    // 次の目標と距離（T-514）：級の昇格・ランカー入りだけ（view.goal。昇格したあとの値）。高さ 700 以上は道のりも
    const goalEl = kind === 'class' || kind === 'ranked' ? ui.parts.goalPanel(view.goal, config, { tag: '次の目標', ladder: true, noChance: true, class: 'pm-goal' }) : null;
    const body = [badge, factsNode];
    if (goalEl) body.push(goalEl);
    const n = ui.parts.notice({
      name: 'promote',
      title: title,
      tone: kind,
      lead: lead,
      body: body,
      primaryText: '次へ',
      primaryAction: 'next',
    });
    const next = game.find(data, (a) => a.type === 'next');

    // 札が上がる演出（T-409）。見本は draft.fx の段で止めて描く。進行が描いた画面は、下で play() する
    let lift = null;
    const fx = ui.parts.noticeFx(n.wrap, {
      stage: 'rise',
      cssVar: '--fx-rise',
      enter: (frozen) => {
        lift = el('span', { class: 'pm-lift', 'data-fx-scene': 'rise', 'aria-hidden': 'true' }, [el('span', { class: 'pm-lift-ray' }), el('span', { class: 'pm-lift-ray' }), el('span', { class: 'pm-lift-ray' })]);
        badge.insertBefore(lift, badge.firstChild);
        if (frozen) {
          factsNode.setAttribute('data-fx-pending', '');
          if (goalEl) goalEl.setAttribute('data-fx-pending', '');
        }
      },
      leave: () => {
        if (lift && lift.parentNode) lift.parentNode.removeChild(lift);
        lift = null;
        factsNode.removeAttribute('data-fx-pending');
        if (goalEl) goalEl.removeAttribute('data-fx-pending');
      },
    });
    const fxDraft = data.draft && data.draft.fx;
    if (fxDraft && fxDraft.stage === 'rise') fx.show();
    const fanfare = ui.parts.once(() => {
      if (ui.sound) ui.sound.play('rise');
    });

    n.primary.addEventListener('click', () => {
      // 止まる画面（F6）：演出の途中で押したら、演出を終えた見た目にするだけ（画面は移らない。次の1回で進む）
      if (fx.running()) {
        fx.finish();
        fanfare();
        return;
      }
      if (next) game.act(data, next);
    });
    root.appendChild(n.wrap);
    // 道のりが幅を越えていれば、段の名前を省く（T-514。parts.fitLadder。表示領域の大きさが変わったら測り直す）
    ui.parts.fitLadder(n.wrap);
    if (goalEl && typeof global.addEventListener === 'function') {
      const onResize = () => {
        if (!n.wrap.isConnected) {
          global.removeEventListener('resize', onResize);
          return;
        }
        ui.parts.fitLadder(n.wrap);
      };
      global.addEventListener('resize', onResize);
    }

    // 動くのは、進行が描いた画面で、きっかけ（promoted・challengeOffered）があるときだけ（F4。見本・描き直しでは動かない）
    const cue = kind === 'challenge' ? 'challengeOffered' : 'promoted';
    if (!fxDraft && game.cued(data, cue)) {
      fx.play(() => {});
      fanfare();
    }
  }

  ui.addScreen('promote', {
    data: ui.presets.defaultFor('promote'),
    presets: ui.presets.forScreen('promote'),
    render: render,
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
