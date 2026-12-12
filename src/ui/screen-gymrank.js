'use strict';
// 序列の発表の画面（企画書6節「ジム内の序列」・17節「画面一覧」の序列の発表。T-207）。プレイ中の画面（360×560 でも1画面に収める）。
// 序列のあるジム（町ジム・金満ジム）で、段階の最初の期と立場が変わった期に出る（エンジンが局面 rankAnnounce を積む）。
// 上の行に見出し（「戻る」はない）。ジム名といまの級、立場の名前（エース・二番手・埋もれ）、その立場の練習と試合への効き方、
// いちばん下に主ボタン「次へ」。
// - 練習の伸び：view.gym.trainingRate（いまのジムと立場での練習の倍率）
// - 試合の相手：config.gymRank の立場の opponentBonus の向き（下げる＝相手を選べる、0＝ふつう、上げる＝不利な相手）。数は出さない（U9）
// - 挑戦の声：config.gymRank の立場の matchmaking（立場による声のかかりやすさの倍率）
// - 試合が組まれない期：config.gymRank の立場に noFightRate があるときだけ（埋もれ）。目安の%で
// - エースは級が上がるまで外れない（config.gymRank.aceKeepsUntilClassUp）／ほかの立場は毎期、仲間と比べ直す
// - 【動き】タップなしで次へ進む（docs/backlog.md M2 の PM が決めたこと8）。待ち時間は Dopa.ui.timing の 'gymrank'
//   （src/ui/timing.js。テストは setScale で短くする）。「次へ」を押せばすぐ進む。進むのは、進行が画面を移して描いたとき
//   （Dopa.ui.game.live(data)）だけ。?screen= で直接開いた画面と見本は進まない（K3）
//
// 状態（data）：src/ui/game.js の { state, view, actions, events }。立場は view.current.rank（待ち行列の先頭のデータ）。
// 見本は src/ui/presets.js の表から作る。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  // 立場の名前（エンジンの rank のキー → 画面の言い方。企画書6節「ジム内の序列」）
  const RANK_LABELS = { ace: 'エース', second: '二番手', buried: '埋もれ' };
  // 立場のひとこと
  const RANK_NOTES = { ace: 'ジムのいちばん手。いい興行と相手が先に回ってくる', second: 'エースの次。ふつうに試合が組まれる', buried: 'ほかの選手に埋もれた。良い興行は先に上へ回る' };

  // 倍率の書き方（1 → 「×1」、0.95 → 「×0.95」。小数2桁まで）
  function times(rate) {
    return '×' + String(Number(Number(rate).toFixed(2)));
  }

  // 割合の書き方（0.25 → 「25%」）
  function percent(rate) {
    return String(Math.round(rate * 100)) + '%';
  }

  // 試合の相手の言い方（相手の強さへの補正の向きだけを言う。数は出さない）
  function opponentText(bonus) {
    if (bonus < 0) return '相手を選べる';
    if (bonus > 0) return '不利な相手';
    return 'ふつうの相手';
  }

  function rankOf(view) {
    return (view.current && view.current.rank) || (view.gym && view.gym.rank) || null;
  }

  function render(root, data, ctx) {
    const el = ui.parts.el;
    const label = ui.parts.label;
    const game = ui.game;
    const config = ctx.config;
    const view = data.view;
    const rank = rankOf(view);
    const row = (rank && config.gymRank[rank]) || {};

    const head = ui.parts.header('ジム内の序列', null);

    const where = el('p', { class: 'gr-where' }, [
      el('span', { class: 'gr-gym', 'data-gym-name': '', 'data-nowrap': '', text: view.gym.name }),
      el('span', { class: 'gr-class', 'data-class': '', 'data-nowrap': '', text: view.career.classLabel }),
    ]);

    const badge = el('div', { class: 'gr-badge gr-badge-' + rank, 'data-rank': rank || '' }, [
      el('span', { class: 'gr-badge-lead', 'data-nowrap': '', text: 'ジムでの立場は' }),
      el('span', { class: 'gr-rank', 'data-rank-label': '', 'data-nowrap': '', text: RANK_LABELS[rank] || '—' }),
      el('span', { class: 'gr-note', 'data-rank-note': '', text: RANK_NOTES[rank] || '' }),
    ]);

    const fact = (name, value, attrs) =>
      el('div', { class: 'gr-fact' }, [label(name, { class: 'gr-fact-name', 'data-nowrap': '' }), el('span', Object.assign({ class: 'gr-fact-value', 'data-nowrap': '', text: value }, attrs || {}))]);
    const facts = [
      fact('練習の伸び', times(view.gym.trainingRate), { 'data-training-rate': '' }),
      fact('試合の相手', opponentText(row.opponentBonus || 0), { 'data-opponent': '' }),
      fact('挑戦の声', times(row.matchmaking === undefined ? 1 : row.matchmaking), { 'data-matchmaking': '' }),
    ];
    if (row.noFightRate) facts.push(fact('試合が組まれない期', percent(row.noFightRate), { 'data-nofight': '' }));
    const effects = el('div', { class: 'gr-facts', 'data-effects': '' }, facts);

    const keep =
      rank === 'ace' && config.gymRank.aceKeepsUntilClassUp ? 'エースは、級が上がるまで外れない' : '立場は毎期、ジムの仲間と比べ直す';
    const rule = el('p', { class: 'gr-rule', 'data-rule': '', text: keep });

    const next = game.find(data, (a) => a.type === 'next');
    const primary = el('button', { type: 'button', class: 'gr-next', 'data-primary': '', 'data-action': 'next' }, [el('span', { 'data-nowrap': '', text: '次へ' })]);
    const wrap = el('div', { class: 'gr' + (rank ? ' gr-is-' + rank : '') }, [head, where, badge, effects, rule, primary]);

    // 進むのは1回だけ。画面がもう入れ替わっていたら（ほかの操作で移った）進まない
    let done = false;
    let cancel = null;
    function go() {
      if (done || !next || !wrap.isConnected) return;
      done = true;
      if (cancel) cancel();
      game.act(data, next);
    }
    primary.addEventListener('click', go);

    root.appendChild(wrap);

    // タップなしで次へ（進行で来たときだけ。?screen= で開いた画面と見本は止まったまま）
    if (next && game.live(data)) {
      wrap.setAttribute('data-auto', '');
      cancel = ui.timing.after('gymrank', go);
    }
  }

  ui.addScreen('gymrank', {
    data: ui.presets.defaultFor('gymrank'),
    presets: ui.presets.forScreen('gymrank'),
    render: render,
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
