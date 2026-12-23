'use strict';
// 怪我の知らせの画面（企画書9節「怪我」「怪我の重さ」・17節「画面一覧」の怪我の知らせ。T-213）。
// プレイ中の画面（360×560 でも1画面に収める）。知らせの画面の形（Dopa.ui.parts.notice。見出し・中身・いちばん下に主ボタン）。
// 形は2つ（.nt の data-injury-form）：
//   - notice（重い怪我。エンジンの局面 injury）：中身は view.current（待ち行列の先頭のデータ）。
//       怪我の言い方（view.current.label をそのまま。T-222 から「重い怪我」）を大きく、その下に効き方の表
//       （次の期の試合：view.condition.noFight が 'injury' のとき「なし」／次の期の練習の伸び：view.condition.injury.trainingRate／
//        ランキング：その怪我で実際に動いた順位の差 view.current.rankDelta が0でないときだけ「Nつ下がる」。T-225。D-069 (2)・D-073）、
//       回復力の役割の1行（能力の名前は config.abilities の recovery の label。回復力が怪我の確率を下げるのは config.injury.recoveryFactor）。
//       「次へ」（主ボタン、いちばん下）で next をかけて次の画面へ
//   - stop（ドクターストップ。局面 injury に入らずに引退する。局面は result）：spin が返したイベント（injury で effect が 'retire'。
//       Dopa.ui.game.doctorStop）の label（「ドクターストップ」）を出し、ここで引退になること、名鑑に残るか（view.ending を
//       config.career.endings に当てた saved）を出す。飾りのない静かな見た目（企画書9節「専用の静かな演出」）。
//       「次へ」（主ボタン、いちばん下）で game.proceed(data)：同じ状態とイベントのまま本来の局面の画面（結果カード）へ
//       （T-215 までは「準備中」）
// 説明の文（回復力の役割の1行、ドクターストップの引退と名鑑の2行）は Dopa.ui.parts.phrases の折れない箱（ふつうの形。T-412）。
//   WebKit・幅320で語の途中で折れない。行を詰める形にしないのは、ふつうの形でも行の数が増えず、右が大きく余らないため
// 導入の文（札の上の1行）は、怪我をした時（重い怪我は view.current.at、ドクターストップはイベントの at）で出し分ける：
//   'fight' 試合のあと／'training' 練習中（T-225。D-069 (2)）。at がなければ none の文。文は config.injury.introLabels（T-308）。
// 順位を出すのは view.current.rankDelta だけ（10位で動かないとき・ランカーでないとき・王者のときはエンジンが0にする）。
// 動いたあとの順位（view.current.rankAfter）は出さない（D-073：王者のときに出さない約束。行を増やさないため、いつも出さない）。
// 部位の言い方（view.current.note・イベントの note。config.injury.labels）は出さない（D-053・D-066）。傷病名を出さない。
// 軽い怪我ではこの画面を出さない（帯だけ。エンジンが局面 injury を積まない。T-209 の practice の知らせ）。
// 【演出】ドクターストップの静かな演出（T-409。企画書9節「ドクターストップの引退は、専用の静かな演出にする」。docs/api.md 9節
//   「演出（M4）」・docs/backlog.md M4 の F1〜F9）：進行が描いた stop の形の画面で、きっかけ（injury のイベントで effect が retire。
//   Dopa.ui.game.cued(data, 'injury')。spin のあとの寄り道で、同じイベントのまま着く）があるときだけ、段 doctorStop を見せる。
//   地が静かに沈み（入れ物の ::before の暗い層。src/styles/injury.css）、暗い地の上で「ドクターストップ」の札と、引退と名鑑の
//   2行がゆっくり出て、最後に地がもとの静かな見た目に戻る。光らせない・振動しない。段のあいだ入れ物に data-fx="doctorStop"
//   （DOM は足さない。暗い層は CSS の擬似要素なので「主ボタンより下」の検査にかからない）。長さは Dopa.ui.timing の場面 doctorStop
//   （CSS へは --fx-doctor-stop）。動きを減らす設定・setScale(0) では 0 で、演出を出さない。止まる画面：演出の途中で「次へ」を
//   押すと、演出を終えた見た目にして data-fx を外すだけ（画面は移らない。次の1回で進む。F6）。音（Dopa.ui.sound）：演出の始めに
//   低く短い1音 doctorStop（演出のない描き方では描いたときに1回）。重い怪我の知らせ（notice の形）には演出がない
// 【動き】タップなしでは進まない（知らせは読む画面なので止まる）。
//   進行で来る道：重い怪我は、spin のあとの局面 injury（練習の止まったリール → 試合 → game.proceed で局面の画面）。
//   ドクターストップは、試合の画面（screen-fight.js）か、試合のない期の練習の止まったリール（screen-practice.js）が、
//   Dopa.ui.game.doctorStop(data.events) を見て game.proceed(data, { screen: 'injury' }) でこの画面へ寄り道する。
//
// 言葉と数は view・イベント・config から取る（D-059。画面に言葉の表を持たない）。確率・判定を計算し直さない（K5）。
// 【T-515a】縦の配り（高さ 700 以上。D-138 (e)）：選手の1行の下に目標の1行（parts.noticeGoal。ドクターストップでは出さない）、
//   札と項目の表を大きくし、要素の間を高さに合わせて広げる（src/styles/injury.css）
// 状態（data）：src/ui/game.js の { state, view, actions, events }。見本は src/ui/presets.js の表から作る。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  function findKey(list, key) {
    for (const x of list || []) if (x.key === key) return x;
    return null;
  }

  // 倍率の書き方（0.5 → 「×0.5」。小数2桁まで。見せ方の丸めだけ）
  function times(rate) {
    return '×' + String(Number(Number(rate).toFixed(2)));
  }

  function render(root, data, ctx) {
    const el = ui.parts.el;
    const label = ui.parts.label;
    const game = ui.game;
    const config = ctx.config;
    const view = data.view;
    const stopEvent = view.phase === 'injury' ? null : game.doctorStop(data.events);
    const stop = !!stopEvent;
    const hurt = stop ? stopEvent : view.current || {};

    const lead = [
      el('span', { class: 'nt-who', 'data-name': '', text: (view.boxer && view.boxer.name) || '' }),
      el('span', { class: 'nt-where', 'data-term': '', 'data-nowrap': '', text: (view.boxer && view.boxer.label) || '' }),
    ];

    const fact = (name, value, attrs) =>
      el('div', { class: 'nt-fact' }, [label(name, { class: 'nt-fact-name', 'data-nowrap': '' }), el('span', Object.assign({ class: 'nt-fact-value', 'data-nowrap': '', text: value }, attrs || {}))]);

    // 怪我の言い方（重さの label だけ。部位の言い方は出さない）
    const badge = el('div', { class: 'ij-badge' + (stop ? ' ij-badge-stop' : ''), 'data-injury': hurt.severity || '' }, [
      el('span', { class: 'ij-intro', 'data-intro': hurt.at || '', 'data-nowrap': '', text: ui.parts.keyLabel(config.injury.introLabels, hurt.at) }),
      el('span', { class: 'ij-label', 'data-injury-label': '', 'data-nowrap': '', text: hurt.label || '' }),
    ]);
    const body = [badge];

    if (stop) {
      // ここで引退になること、名鑑に残るか（view.ending を config.career.endings に当てる）
      const ending = findKey(config.career.endings, view.ending);
      body.push(
        el('div', { class: 'ij-stop', 'data-ending': view.ending || '' }, [
          el('p', { class: 'ij-stop-line', 'data-retire-note': '' }, [ui.parts.phrases('ここで引退となる')]),
          el('p', { class: 'ij-stop-line', 'data-saved': ending && ending.saved ? 'yes' : 'no' }, [ui.parts.phrases(ending && ending.saved ? 'この選手は名鑑に残る' : 'この選手は名鑑に残らない')]),
        ])
      );
    } else {
      // 効き方：次の期の試合・練習（view.condition）と、ランキング（実際に動いた順位の差 view.current.rankDelta。0なら行を出さない）
      const cond = view.condition || {};
      const facts = [];
      if (cond.noFight === 'injury') facts.push(fact('次の期の試合', 'なし', { 'data-effect': 'noFight' }));
      if (cond.injury && cond.injury.trainingRate !== undefined && cond.injury.trainingRate !== null) {
        facts.push(fact('次の期の' + config.outlook.stripLabels.boost, times(cond.injury.trainingRate), { 'data-effect': 'training', 'data-rate': String(cond.injury.trainingRate) }));
      }
      const delta = Number(hurt.rankDelta) || 0;
      if (delta !== 0) {
        facts.push(fact('ランキング', Math.abs(delta) + (delta < 0 ? 'つ下がる' : 'つ上がる'), { 'data-effect': 'ranking', 'data-rank-delta': String(delta) }));
      }
      if (facts.length) body.push(el('div', { class: 'nt-facts', 'data-facts': '' }, facts));
      // 回復力の役割（能力の名前は config.abilities。回復力が怪我の確率を下げるのは config.injury.recoveryFactor）
      const ability = findKey(config.abilities, 'recovery');
      const now = findKey(view.abilities, 'recovery');
      if (ability && config.injury.recoveryFactor) {
        // 文は折れない箱（T-412）。いまの値（ij-now）は1行の文字なので箱の外に置き、箱とのあいだでだけ折れる（<wbr>。data-phrase-tail）
        const line = [ui.parts.phrases(`${ability.label}を上げるほど、怪我をしにくくなる`)];
        if (now) line.push(el('wbr'), el('span', { class: 'ij-now', 'data-recovery-now': '', 'data-phrase-tail': '', 'data-nowrap': '', text: `（いま ${now.rank} ${now.value}）` }));
        body.push(el('p', { class: 'ij-recovery', 'data-recovery': '' }, line));
      }
    }

    const next = game.find(data, (a) => a.type === 'next');
    const n = ui.parts.notice({
      name: 'injury',
      title: '怪我の知らせ',
      tone: stop ? 'stop' : hurt.severity,
      lead: lead,
      // 目標の1行（T-515a。高さ 700 以上だけ見せる）。ドクターストップ（ここで引退）では出さない
      goal: stop ? null : ui.parts.noticeGoal(view.goal, config),
      body: body,
      primaryText: '次へ',
      primaryAction: 'next',
    });
    n.wrap.setAttribute('data-injury-form', stop ? 'stop' : 'notice');

    // ドクターストップの静かな演出（T-409）。見本は draft.fx の段で止めて描く。進行が描いた画面は、下で play() する
    const fx = stop ? ui.parts.noticeFx(n.wrap, { stage: 'doctorStop', cssVar: '--fx-doctor-stop' }) : null;
    const fxDraft = data.draft && data.draft.fx;
    if (fx && fxDraft && fxDraft.stage === 'doctorStop') fx.show();
    const toll = ui.parts.once(() => {
      if (ui.sound) ui.sound.play('doctorStop');
    });

    // 先へ進むのは1回だけ（画面がもう入れ替わっていたら進まない）
    let done = false;
    n.primary.addEventListener('click', () => {
      if (done || !n.wrap.isConnected) return;
      // 止まる画面（F6）：演出の途中で押したら、演出を終えた見た目にするだけ（画面は移らない。次の1回で進む）
      if (fx && fx.running()) {
        fx.finish();
        toll();
        return;
      }
      if (stop) {
        done = true;
        game.proceed(data);
        return;
      }
      if (!next) return;
      done = true;
      const res = game.act(data, next);
      if (!res.ok) done = false;
    });
    root.appendChild(n.wrap);
    ui.parts.watchLadder(n.wrap); // 目標の欄の道のり（T-515a）

    // 動くのは、進行が描いた画面で、きっかけ（ドクターストップの injury）があるときだけ（F4。見本・描き直しでは動かない）
    if (fx && !fxDraft && game.cued(data, 'injury')) {
      fx.play(() => {});
      toll();
    }
  }

  ui.addScreen('injury', {
    data: ui.presets.defaultFor('injury'),
    presets: ui.presets.forScreen('injury'),
    render: render,
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
