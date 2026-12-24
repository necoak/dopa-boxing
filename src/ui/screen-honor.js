'use strict';
// 勇退の画面（企画書12節「引退」の勇退・17節「画面一覧」の勇退。T-215）。
// プレイ中の画面（360×560 でも1画面に収める）。知らせの画面の形（Dopa.ui.parts.notice。見出し・中身・いちばん下に主ボタン）。
// 局面と1対1でない画面（docs/api.md 4節）：局面 result に着いた操作のイベントに勇退（retired の ending が honorable）があるとき、
// 進行（src/ui/game.js の go）が結果カードの前にこの画面を出す。来る道は4つ（T-522 で2つから4つに。D-182 (1)・D-184 (1)）：
//   - titlechoice の「勇退する」（2回押しの2回目。titleAction retire）
//   - advice の王者への勧告を「引退する」（2回押しの2回目。answer yes）
//   - advice のふつうの勧告を「引退する」で、勇退の条件を満たしているとき（王座を失った元王者。2回押しの2回目。answer yes）
//   - practice の「自分でやめる」で、勇退の条件を満たしているとき（ボタンの言い方は「勇退する」。2回押しの2回目。quit。T-523）
//   どの道かは画面で判定しない（エンジンが返した retired の ending を見るだけ）
// 中身は view.result（エンジンが引退のときに作った結果カードの形）からそのまま出す（年齢・戦績などを画面で足し引きしない）：
//   - 見出しは引退の形の表示名（view.result.endingLabel。config.career.endings の label）
//   - 花道の文（画面の言い方。数は入れない）と、引退の形の札
//   - ふりかえり：最高位（view.result.bestTitleLabel）、通算の戦績（N勝N敗N分 NKO。Dopa.ui.seniorCard.recordText）、
//     通算の防衛の回数（view.result.defenses）、引退時の年齢（view.result.age）
//   - 「次へ」（主ボタン、いちばん下）で game.proceed(data, { screen: 'result' })：同じ状態とイベントのまま結果カードへ
//     （エンジンの操作はかけない）。操作をかけるのは1回だけ（画面がもう入れ替わっていたら何もしない）
// タップなしでは進まない。
// 【演出】勇退の花道（T-409。企画書17節「勇退：花道の演出」。docs/api.md 9節「演出（M4）」・docs/backlog.md M4 の F1〜F9）：
//   進行が描いた画面で、きっかけ（勇退の retired。局面 result に着いた操作のイベントで、その data のまま着く。Dopa.ui.game.cued）
//   があるときだけ、段 honor を見せる。中身の後ろに花道（奥から手前へ広がる光の道）と舞う花びら（.hn-walk。目印
//   data-fx-scene="honor"。入れ物の中に閉じ、中身の後ろ）を敷き、花道の文 → 引退の形 → 通算の記録（最高位・戦績・防衛・年齢）の順に
//   1行ずつ出す。見本（draft.fx）は、通算の記録が前の半分（切り上げ）まで出たところで止めた見た目（残りは data-fx-pending。
//   visibility なので場所は取ってあり、画面はずれない）。長さは Dopa.ui.timing の場面 honor（CSS へは --fx-honor）。
//   動きを減らす設定・setScale(0) では 0 で、演出を出さない。止まる画面：演出の途中で「次へ」を押すと、演出を終えた見た目にして
//   data-fx を外すだけ（画面は移らない。次の1回で進む。F6）。音（Dopa.ui.sound）：花道の始めに honor（演出のない描き方では
//   描いたときに1回）。振動はしない
//
// 言葉と数は view・config から取る（D-059。画面に言葉の表を持たない）。内部の点数（試合力・評価）は出さない（K9）。
// 【T-515a】縦の配り（高さ 700 以上。D-138 (e)）：札とふりかえりの表を大きくし、要素の間を高さに合わせて広げる（目標の1行は、
//   引退の画面なので出さない。src/styles/honor.css）
// 状態（data）：src/ui/game.js の { state, view, actions, events }。見本は src/ui/presets.js の表から作る。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  function render(root, data) {
    const el = ui.parts.el;
    const label = ui.parts.label;
    const game = ui.game;
    const view = data.view;
    const r = view.result || {};

    const lead = [
      el('span', { class: 'nt-who', 'data-name': '', text: r.name || (view.boxer && view.boxer.name) || '' }),
      el('span', { class: 'nt-where', 'data-term': '', 'data-nowrap': '', text: (view.boxer && view.boxer.label) || '' }),
    ];

    const fact = (name, value, attrs) =>
      el('div', { class: 'nt-fact' }, [label(name, { class: 'nt-fact-name', 'data-nowrap': '' }), el('span', Object.assign({ class: 'nt-fact-value', 'data-nowrap': '', text: value }, attrs || {}))]);

    // 花道の札：引退の形の表示名を大きく、その上に花道の文
    const badge = el('div', { class: 'hn-badge', 'data-honor': r.ending || '' }, [
      // 花道の文は短い1行なので parts.phrases のふつうの形（T-506d。折れるなら読点のあと）
      el('span', { class: 'hn-farewell', 'data-farewell': '' }, [ui.parts.phrases('拍手に送られて、リングを降りる')]),
      el('span', { class: 'hn-ending', 'data-ending-label': '', 'data-nowrap': '', text: r.endingLabel || '' }),
    ]);

    const facts = el('div', { class: 'nt-facts', 'data-facts': '' }, [
      fact('最高位', r.bestTitleLabel || '', { 'data-best': r.bestTitle || '' }),
      fact('通算の戦績', ui.seniorCard.recordText(r.record), { 'data-record': '' }),
      fact('通算の防衛', (r.defenses || 0) + '回', { 'data-defenses': String(r.defenses || 0) }),
      fact('引退時の年齢', r.age + '歳', { 'data-age': String(r.age) }),
    ]);

    const n = ui.parts.notice({
      name: 'honor',
      title: r.endingLabel || '',
      tone: 'gold',
      lead: lead,
      body: [badge, facts],
      primaryText: '次へ',
      primaryAction: 'next',
    });

    // 勇退の花道（T-409）。見本は draft.fx の段で止めて描く。進行が描いた画面は、下で play() する
    let scene = null;
    const rows = Array.from(facts.children);
    const fx = ui.parts.noticeFx(n.wrap, {
      stage: 'honor',
      cssVar: '--fx-honor',
      enter: (frozen) => {
        const petals = [];
        for (let i = 0; i < PETALS; i++) petals.push(el('span', { class: 'hn-petal' }));
        scene = el('div', { class: 'hn-walk', 'data-fx-scene': 'honor', 'aria-hidden': 'true' }, [el('span', { class: 'hn-aisle' })].concat(petals));
        n.wrap.insertBefore(scene, n.wrap.firstChild);
        // 見本で止めたところ：通算の記録は前の半分（切り上げ）まで出ている
        if (frozen) for (let i = Math.ceil(rows.length / 2); i < rows.length; i++) rows[i].setAttribute('data-fx-pending', '');
      },
      leave: () => {
        if (scene && scene.parentNode) scene.parentNode.removeChild(scene);
        scene = null;
        for (const row of rows) row.removeAttribute('data-fx-pending');
      },
    });
    const fxDraft = data.draft && data.draft.fx;
    if (fxDraft && fxDraft.stage === 'honor') fx.show();
    const applause = ui.parts.once(() => {
      if (ui.sound) ui.sound.play('honor');
    });

    // 先へ進むのは1回だけ（画面がもう入れ替わっていたら進まない）。エンジンの操作はかけないので rejected はない
    let done = false;
    n.primary.addEventListener('click', () => {
      if (done || !n.wrap.isConnected) return;
      // 止まる画面（F6）：演出の途中で押したら、演出を終えた見た目にするだけ（画面は移らない。次の1回で進む）
      if (fx.running()) {
        fx.finish();
        applause();
        return;
      }
      done = true;
      game.proceed(data, { screen: 'result' });
    });
    root.appendChild(n.wrap);

    // 動くのは、進行が描いた画面で、きっかけ（勇退の retired）があるときだけ（F4。見本・描き直しでは動かない）
    if (!fxDraft && game.honorable(data.events) && game.cued(data, 'retired')) {
      fx.play(() => {});
      applause();
    }
  }

  // 花びらの数（見せ方だけ。位置と色は src/styles/honor.css の nth-child）
  const PETALS = 10;

  ui.addScreen('honor', {
    data: ui.presets.defaultFor('honor'),
    presets: ui.presets.forScreen('honor'),
    render: render,
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
