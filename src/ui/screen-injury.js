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
// 導入の文（札の上の1行）は、怪我をした時（重い怪我は view.current.at、ドクターストップはイベントの at）で出し分ける：
//   'fight' 試合のあと／'training' 練習中（T-225。D-069 (2)）。at がなければ「診断の結果」。
// 順位を出すのは view.current.rankDelta だけ（10位で動かないとき・ランカーでないとき・王者のときはエンジンが0にする）。
// 動いたあとの順位（view.current.rankAfter）は出さない（D-073：王者のときに出さない約束。行を増やさないため、いつも出さない）。
// 部位の言い方（view.current.note・イベントの note。config.injury.labels）は出さない（D-053・D-066）。傷病名を出さない。
// 軽い怪我ではこの画面を出さない（帯だけ。エンジンが局面 injury を積まない。T-209 の practice の知らせ）。
// 【動き】タップなしでは進まない（知らせは読む画面なので止まる）。
//   進行で来る道：重い怪我は、spin のあとの局面 injury（練習の止まったリール → 試合 → game.proceed で局面の画面）。
//   ドクターストップは、試合の画面（screen-fight.js）か、試合のない期の練習の止まったリール（screen-practice.js）が、
//   Dopa.ui.game.doctorStop(data.events) を見て game.proceed(data, { screen: 'injury' }) でこの画面へ寄り道する。
//
// 言葉と数は view・イベント・config から取る（D-059。画面に言葉の表を持たない）。確率・判定を計算し直さない（K5）。
// 状態（data）：src/ui/game.js の { state, view, actions, events }。見本は src/ui/presets.js の表から作る。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  function findKey(list, key) {
    for (const x of list || []) if (x.key === key) return x;
    return null;
  }

  // 導入の文（怪我をした時。'fight' 試合のあと／'training' 練習中。なければ「診断の結果」）
  function introOf(at) {
    if (at === 'fight') return '試合のあとの診断';
    if (at === 'training') return '練習中の診断';
    return '診断の結果';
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
      el('span', { class: 'ij-intro', 'data-intro': hurt.at || '', 'data-nowrap': '', text: introOf(hurt.at) }),
      el('span', { class: 'ij-label', 'data-injury-label': '', 'data-nowrap': '', text: hurt.label || '' }),
    ]);
    const body = [badge];

    if (stop) {
      // ここで引退になること、名鑑に残るか（view.ending を config.career.endings に当てる）
      const ending = findKey(config.career.endings, view.ending);
      body.push(
        el('div', { class: 'ij-stop', 'data-ending': view.ending || '' }, [
          el('p', { class: 'ij-stop-line', 'data-retire-note': '', text: 'ここで引退となる' }),
          el('p', { class: 'ij-stop-line', 'data-saved': ending && ending.saved ? 'yes' : 'no', text: ending && ending.saved ? 'この選手は名鑑に残る' : 'この選手は名鑑に残らない' }),
        ])
      );
    } else {
      // 効き方：次の期の試合・練習（view.condition）と、ランキング（実際に動いた順位の差 view.current.rankDelta。0なら行を出さない）
      const cond = view.condition || {};
      const facts = [];
      if (cond.noFight === 'injury') facts.push(fact('次の期の試合', 'なし', { 'data-effect': 'noFight' }));
      if (cond.injury && cond.injury.trainingRate !== undefined && cond.injury.trainingRate !== null) {
        facts.push(fact('次の期の練習の伸び', times(cond.injury.trainingRate), { 'data-effect': 'training', 'data-rate': String(cond.injury.trainingRate) }));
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
        const line = [el('span', { text: `${ability.label}を上げるほど、怪我をしにくくなる` })];
        if (now) line.push(el('span', { class: 'ij-now', 'data-recovery-now': '', 'data-nowrap': '', text: `（いま ${now.rank} ${now.value}）` }));
        body.push(el('p', { class: 'ij-recovery', 'data-recovery': '' }, line));
      }
    }

    const next = game.find(data, (a) => a.type === 'next');
    const n = ui.parts.notice({
      name: 'injury',
      title: '怪我の知らせ',
      tone: stop ? 'stop' : hurt.severity,
      lead: lead,
      body: body,
      primaryText: '次へ',
      primaryAction: 'next',
    });
    n.wrap.setAttribute('data-injury-form', stop ? 'stop' : 'notice');

    // 先へ進むのは1回だけ（画面がもう入れ替わっていたら進まない）
    let done = false;
    n.primary.addEventListener('click', () => {
      if (done || !n.wrap.isConnected) return;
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
  }

  ui.addScreen('injury', {
    data: ui.presets.defaultFor('injury'),
    presets: ui.presets.forScreen('injury'),
    render: render,
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
