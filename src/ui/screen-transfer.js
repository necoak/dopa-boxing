'use strict';
// ジムの移籍の話の画面（企画書6節「ジムの移籍」「ジム選択の画面」・17節。画面一覧には行がない。T-213）。
// プレイ中の画面（360×560 でも1画面に収める）。知らせの画面の形（Dopa.ui.parts.notice。見出し・中身・上の段・いちばん下に主ボタン）。
// 中身は view.current（待ち行列の先頭のデータ。エンジンの局面 transfer）：{ at, gym, label, name }。
//   - 選手の1行：名前と、いまのジム（view.gym.name）
//   - 話が来たわけ（view.current.at。proDebut はプロ転向、classA は A級への昇格）。文は config.gymTransfer.reasonLabels の at のキー（ないときは none）
//   - 誘ってきたジムのカード（押せない）：名前（view.current.name）、種類（view.current.label）、ひとこと（config.gyms の note）、
//     ★4項目（項目の名前と並びは config.gymStars、★の数は config.gyms の stars。練習の★がないジムは config.gyms の trainingNote）。
//     ★の数の上限は config.gyms の★の最大（ジム選択の画面と同じ）
//   - 項目の表：移った期の練習の伸び（config.gymTransfer.trainingRate）、序列（誘ってきたジムが序列のある
//     ジム〔config.gyms の hasRank〕なら「決め直し」、ないなら「なし」）、断ったら（何も失わない）
//   - ボタン：「断って残る」（主ボタン、いちばん下。answer no）。「移籍する」（上の段、2回押し。parts.confirmGroup。answer yes）。
//     1回目で構えて、上の注意の文を替える（文の欄は2行ぶんの高さを取ってあるので、画面の高さは変わらない）
// 【動き】どちらを押しても game.act で次の画面へ進む（待ち行列の次の画面か、次の期の練習）。タップなしでは進まない。
//   操作をかけるのは1回だけ（T-226）：「断って残る」か「移籍する」（2回目）で一度かけたら、画面が替わるまでもう一度押しても
//   かけない。画面がもう入れ替わっていたら何もしない。rejected が返ったら（画面は変わらない）止めを外す（injury の「次へ」と同じ形）
//
// 言葉と数は view と config から取る（D-059。画面に言葉の表を持たない）。確率・判定を計算し直さない（K5）。
// 【T-515b】縦の配り（高さ 700 以上。D-138 (e)）：選手の1行の下に目標の1行（parts.noticeGoal）、ジムのカードと項目の表を大きくし、
//   要素の間を高さに合わせて広げる（src/styles/transfer.css）
// 状態（data）：src/ui/game.js の { state, view, actions, events }。見本は src/ui/presets.js の表から作る。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  function findKey(list, key) {
    for (const x of list || []) if (x.key === key) return x;
    return null;
  }

  // ★の数の上限（config.gyms の★の最大。画面に数を書かない。ジム選択の画面と同じ）
  function starMax(config) {
    let max = 0;
    for (const g of config.gyms) for (const k of Object.keys(g.stars || {})) if (g.stars[k] > max) max = g.stars[k];
    return max;
  }

  // 倍率の書き方（0.8 → 「×0.8」。小数2桁まで。見せ方の丸めだけ）
  function times(rate) {
    return '×' + String(Number(Number(rate).toFixed(2)));
  }

  // 誘ってきたジムのカード（押せない）
  function gymCard(config, c, def) {
    const el = ui.parts.el;
    const label = ui.parts.label;
    const max = starMax(config);
    const stars = el('div', { class: 'tr-stars', 'data-stars': '' });
    const own = (def && def.stars) || {};
    for (const item of config.gymStars) {
      if (!(item.key in own)) continue;
      const n = own[item.key];
      const value =
        n === null
          ? el('span', { class: 'tr-star-word', 'data-star-word': '', 'data-nowrap': '', text: (def && def.trainingNote) || '—' })
          : el('span', { class: 'tr-star-value', 'data-star-count': String(n), 'data-nowrap': '', 'aria-label': n + '/' + max }, [
              el('span', { class: 'tr-star-on', text: '★'.repeat(n) }),
              el('span', { class: 'tr-star-off', text: '★'.repeat(Math.max(0, max - n)) }),
            ]);
      stars.appendChild(el('div', { class: 'tr-star', 'data-star': item.key }, [label(item.label, { class: 'tr-star-name', 'data-nowrap': '' }), value]));
    }
    return el('div', { class: 'tr-card tr-card-' + (c.gym || ''), 'data-offer': c.gym || '' }, [
      el('div', { class: 'tr-top' }, [
        // 名前は入れ物（.tr-name-box）に入れ、文字数（--tr-len）を置く。CSS が字を「入れ物の幅÷文字数」まで縮める（T-521。
        // 出稽古ジムの10字の名前が札の下に隠れないように。手本は対戦カードの --mc-len）
        el('span', { class: 'tr-name-box' }, [
          el('span', { class: 'tr-name', 'data-gym-name': '', 'data-nowrap': '', style: '--tr-len:' + (Array.from(c.name || '').length || 1), text: c.name || '' }),
        ]),
        label(c.label || '', { class: 'tr-kind', 'data-kind': '', 'data-nowrap': '' }),
      ]),
      // ひとことは parts.phrases の行を詰める形（T-506d。WebKit で「器具も興｜行も」のように語の途中で折らない。D-172 (2)）
      el('p', { class: 'tr-note', 'data-note': '' }, [ui.parts.phrases((def && def.note) || '', { class: 'phrases-fill' })]),
      stars,
    ]);
  }

  function render(root, data, ctx) {
    const el = ui.parts.el;
    const label = ui.parts.label;
    const game = ui.game;
    const config = ctx.config;
    const view = data.view;
    const c = view.current || {};
    const def = findKey(config.gyms, c.gym);

    const lead = [
      el('span', { class: 'nt-who', 'data-name': '', text: (view.boxer && view.boxer.name) || '' }),
      el('span', { class: 'nt-where tr-current', 'data-current-gym': (view.gym && view.gym.key) || '', 'data-nowrap': '', text: 'いま ' + ((view.gym && view.gym.name) || '') }),
    ];

    const fact = (name, value, attrs) =>
      el('div', { class: 'nt-fact' }, [label(name, { class: 'nt-fact-name', 'data-nowrap': '' }), el('span', Object.assign({ class: 'nt-fact-value', 'data-nowrap': '', text: value }, attrs || {}))]);

    const facts = [
      fact('移った期の' + config.outlook.stripLabels.boost, times(config.gymTransfer.trainingRate), { 'data-training-rate': String(config.gymTransfer.trainingRate) }),
      fact('序列', def && def.hasRank ? '決め直し' : 'なし', { 'data-rank-reset': def && def.hasRank ? 'yes' : 'no' }),
      fact('断ったら', '何も失わない', { 'data-refuse-note': '' }),
    ];

    const body = [
      // 誘いの理由は短い1行なので parts.phrases のふつうの形（T-506d。読点のあとで折る。中は語のまとまりの小箱）
      el('p', { class: 'tr-reason', 'data-reason': c.at || '' }, [ui.parts.phrases(ui.parts.keyLabel(config.gymTransfer.reasonLabels, c.at))]),
      gymCard(config, c, def),
      el('div', { class: 'nt-facts tr-facts', 'data-facts': '' }, facts),
    ];

    const go = game.find(data, (a) => a.type === 'answer' && a.yes === true);
    const stay = game.find(data, (a) => a.type === 'answer' && a.yes === false);

    // 操作をかけるのは1回だけ（画面がもう入れ替わっていたら何もしない。rejected なら止めを外す）。wrap は下で作る
    let done = false;
    let wrap = null;
    function answer(action) {
      if (done || !action || (wrap && !wrap.isConnected)) return;
      done = true;
      const res = game.act(data, action);
      if (!res.ok) done = false;
    }

    const upper = [];
    if (go) {
      // 注意の文は、企画書にもエンジンにもない規則を足さない言い方にする（D-069 (1)）
      // 注意の文は parts.phrases の行を詰める形（T-506d。構えたときの文も同じ形。欄は2行ぶんの高さ）
      const says = (t) => [ui.parts.phrases(t, { class: 'phrases-fill' })];
      const note = el('p', { class: 'tr-confirm-note', 'data-confirm-note': '' }, says('移るとジムが変わる。2回押して決める'));
      const button = el('button', { type: 'button', class: 'nt-sub', 'data-action': 'transfer' }, [el('span', { 'data-nowrap': '', text: '移籍する' })]);
      // 2回押しの組。1回目で構えて注意の文を替える（文の欄は2行ぶんの高さを取ってあるので、画面の高さは変わらない）
      const group = ui.parts.confirmGroup(() => {
        note.replaceChildren(...says('もう一度押すと、' + (c.name || '') + 'に移る'));
        note.setAttribute('data-armed-text', '');
      });
      group.add(button, () => answer(go), true);
      upper.push(note, button);
    }

    const n = ui.parts.notice({
      name: 'transfer',
      title: '移籍の話',
      lead: lead,
      // 目標の1行（T-515b。高さ 700 以上だけ見せる。どちらを選んでも目標は同じ）
      goal: ui.parts.noticeGoal(view.goal, config),
      body: body,
      upper: upper,
      primaryText: '断って残る',
      primaryAction: 'stay',
    });
    wrap = n.wrap;
    n.primary.addEventListener('click', () => answer(stay));
    root.appendChild(n.wrap);
    ui.parts.watchLadder(n.wrap); // 目標の欄の道のり（T-515b）
  }

  ui.addScreen('transfer', {
    data: ui.presets.defaultFor('transfer'),
    presets: ui.presets.forScreen('transfer'),
    render: render,
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
