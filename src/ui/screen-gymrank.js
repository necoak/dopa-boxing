'use strict';
// 序列の発表の画面（企画書6節「ジム内の序列」・17節「画面一覧」の序列の発表。T-207）。プレイ中の画面（360×560 でも1画面に収める）。
// 序列のあるジム（config.gyms の hasRank。いまは金満ジムだけ。D-195 (1)）で、段階の最初の期と立場が変わった期に出る（エンジンが局面 rankAnnounce を積む）。
// 上の行に見出し（「戻る」はない）。ジム名といまの級、立場の名前とひとこと（config.gymRank の立場の label・note）、
// その立場の練習と試合への効き方、いちばん下に主ボタン「次へ」。
// - 練習の伸び：view.gym.trainingRate（いまのジムと立場での練習の倍率）
// - 試合の相手：config.gymRank の立場の opponentLabel（相手を選べる・ふつうの相手・不利な相手）。数は出さない（U9）
// - 挑戦の声：view.gym.matchmakingRate（ジムと立場の積。エンジンが挑戦の声に使う値。T-221。D-059）
// - 試合が組まれない期：config.gymRank の立場に noFightRate があるときだけ（埋もれ）。目安の%で
// - エースは級が上がるまで外れない（config.gymRank.aceKeepsUntilClassUp）／ほかの立場は毎期、仲間と比べ直す
// - 【動き】タップなしで次へ進む（docs/backlog.md M2 の PM が決めたこと8）。待ち時間は Dopa.ui.timing の 'gymrank'
//   （src/ui/timing.js。テストは setScale で短くする）。「次へ」を押せばすぐ進む。進むのは、進行が画面を移して描いたとき
//   （Dopa.ui.game.live(data)）だけ。?screen= で直接開いた画面と見本は進まない（K3）
// - 【演出】（T-408。docs/api.md 9節「演出（M4）」。docs/backlog.md M4 の F1〜F9）：進行が描いた画面で、その操作のイベントに
//   rankAnnounced があるとき（前に別の知らせがあって「次へ」で着いたときは、進行が持ち越したきっかけ。Dopa.ui.game.cued。D-120）だけ、立場の札が出る演出（段 announce）を見せてから待ち時間 gymrank を数える。段 announce のあいだは
//   入れ物に data-fx="announce"、効き方の表と決まりの1文は data-fx-pending（visibility で伏せるので場所は取ってあり、出たときに
//   画面がずれない）、札は光の輪と光の筋（.gr-burst。目印 data-fx-scene="announce"）。長さは Dopa.ui.timing の場面 announce
//   （CSS へは CSS 変数 --fx-announce）。動きを減らす設定・setScale(0) では 0 で、演出を出さない。押しっぱなしでも半分にしない
//   （gymrank と同じ。D-117）。タップなしで進む画面なので、演出の途中で押すとすぐ次へ進む（1回だけ。F6）。
//   音（Dopa.ui.sound）：札が出る時に announce。演出のない描き方では、描いたときに announce を1回。振動はしない
//
// 【T-506】立場のひとことと決まりの1文は Dopa.ui.parts.phrases の行を詰める形（phrases-fill）。WebKit は word-break: auto-phrase が
//   効かず「相手/が先に」と語の途中で折れたので、語のまとまりの小箱のあいだでだけ折る（D-169）
// 【T-515a】縦の配り（高さ 700 以上。D-138 (e)）：ジムと級の1行の下に目標の1行（parts.noticeGoal）、立場の札と効き方の表を大きく
//   する（src/styles/gymrank.css）
// 状態（data）：src/ui/game.js の { state, view, actions, events }。立場は view.current.rank（待ち行列の先頭のデータ）。
// 見本は src/ui/presets.js の表から作る。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  // 倍率の書き方（1 → 「×1」、0.95 → 「×0.95」。小数2桁まで）
  function times(rate) {
    return '×' + String(Number(Number(rate).toFixed(2)));
  }

  // 割合の書き方（0.25 → 「25%」）
  function percent(rate) {
    return String(Math.round(rate * 100)) + '%';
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
      el('span', { class: 'gr-rank', 'data-rank-label': '', 'data-nowrap': '', text: row.label || '—' }),
      el('span', { class: 'gr-note', 'data-rank-note': '' }, [ui.parts.phrases(row.note || '', { class: 'phrases-fill' })]),
    ]);

    const fact = (name, value, attrs) =>
      el('div', { class: 'gr-fact' }, [label(name, { class: 'gr-fact-name', 'data-nowrap': '' }), el('span', Object.assign({ class: 'gr-fact-value', 'data-nowrap': '', text: value }, attrs || {}))]);
    const facts = [
      fact(config.outlook.stripLabels.boost, times(view.gym.trainingRate), { 'data-training-rate': '' }),
      fact('試合の相手', row.opponentLabel || '', { 'data-opponent': '' }),
      fact('挑戦の声', times(view.gym.matchmakingRate), { 'data-matchmaking': '' }),
    ];
    if (row.noFightRate) facts.push(fact('試合が組まれない期', percent(row.noFightRate), { 'data-nofight': '' }));
    const effects = el('div', { class: 'gr-facts', 'data-effects': '' }, facts);

    const keep =
      rank === 'ace' && config.gymRank.aceKeepsUntilClassUp ? config.gymRank.ace.label + 'は、級が上がるまで外れない' : '立場は毎期、ジムの仲間と比べ直す';
    const rule = el('p', { class: 'gr-rule', 'data-rule': '' }, [ui.parts.phrases(keep, { class: 'phrases-fill' })]);

    const next = game.find(data, (a) => a.type === 'next');
    const primary = el('button', { type: 'button', class: 'gr-next', 'data-primary': '', 'data-action': 'next' }, [el('span', { 'data-nowrap': '', text: '次へ' })]);
    // 目標の1行（T-515a。ジムと級の1行の下。高さ 700 以上だけ見せる。見た目は src/styles/parts.css の .nt-goal）
    const goal = ui.parts.noticeGoal(view.goal, config);
    const wrap = el('div', { class: 'gr' + (rank ? ' gr-is-' + rank : '') }, [head, where].concat(goal ? [goal] : [], [badge, effects, rule, primary]));

    // 立場の札が出る演出（T-408）。見本は draft.fx の段で止めて描く。進行が描いた画面は、下で play() する
    const fx = announceFx(wrap, badge, [effects, rule]);
    const fxDraft = data.draft && data.draft.fx;
    if (fxDraft && fxDraft.stage === 'announce') fx.show('announce');

    // 進むのは1回だけ。画面がもう入れ替わっていたら（ほかの操作で移った）進まない。演出の途中で押してもすぐ進む（F6）
    let done = false;
    let cancel = null;
    function go() {
      if (done || !next || !wrap.isConnected) return;
      done = true;
      if (cancel) cancel();
      fx.finish();
      game.act(data, next);
    }
    primary.addEventListener('click', go);

    root.appendChild(wrap);
    ui.parts.watchLadder(wrap); // 目標の欄の道のり（T-515a）

    // タップなしで次へ（進行で来たときだけ。?screen= で開いた画面と見本は止まったまま）
    if (next && game.live(data)) {
      wrap.setAttribute('data-auto', '');
      // 押しっぱなし（T-404）でも続けて進む。待ち時間を半分にするかは timing が決める（gymrank は読む文があるので半分にしない）。
      // 演出（T-408）があるときは、札が出終えてから待ち時間 gymrank を数える
      const startWait = () => {
        if (done || !wrap.isConnected) return;
        cancel = ui.timing.after('gymrank', go, { hold: game.holding() });
      };
      // きっかけは game.cued（その画面に来た操作のイベントか、知らせの「次へ」で着いたときに進行が持ち越したもの。D-120）
      const trigger = !fxDraft && game.cued(data, 'rankAnnounced');
      const played = trigger && fx.play(startWait, () => sound('announce'));
      if (trigger && !played) sound('announce');
      if (!played) startWait();
    }
  }

  // 音（T-408。鳴らすかは Dopa.ui.sound が決める。振動はしない）
  function sound(name) {
    if (ui.sound) ui.sound.play(name);
  }

  // 立場の札が出る演出（T-408。docs/api.md 9節「演出（M4）」）。演出のない描き方の上で、段 announce の見た目に切り替える。
  // show('announce') で、その段で止まった見た目にする（見本はこれだけ。時間で動かない）。play() は進行が描いた画面で、
  // Dopa.ui.timing の長さ announce のあいだ段を見せ、終わったら finish() して done() を呼ぶ。finish() は演出のない描き方と
  // 同じ DOM に戻す（F3）。held は札のあとに出す要素（効き方の表と決まりの1文。data-fx-pending で伏せる）
  function announceFx(wrap, badge, held) {
    const el = ui.parts.el;
    let burst = null;
    let timer = null;
    let running = false;

    function show(stage) {
      for (const node of held) node.setAttribute('data-fx-pending', '');
      if (!burst) burst = el('span', { class: 'gr-burst', 'data-fx-scene': 'announce', 'aria-hidden': 'true' });
      if (!burst.parentNode) badge.insertBefore(burst, badge.firstChild);
      wrap.setAttribute('data-fx', stage);
    }

    function finish() {
      if (timer !== null) global.clearTimeout(timer);
      timer = null;
      running = false;
      for (const node of held) node.removeAttribute('data-fx-pending');
      if (burst && burst.parentNode) burst.parentNode.removeChild(burst);
      wrap.removeAttribute('data-fx');
      wrap.removeAttribute('data-fx-live');
      wrap.removeAttribute('style');
    }

    // 長さが 0（動きを減らす設定・setScale(0)）なら演出を出さずに false。cue は札が出る時に1回呼ぶ（音）
    function play(done, cue) {
      const ms = ui.timing.wait('announce');
      if (!(ms > 0)) return false;
      running = true;
      wrap.setAttribute('data-fx-live', '');
      // style 属性の文字で渡す（演出が終わった DOM を、演出のない描き方と同じにするため。fight・practice と同じ）
      wrap.setAttribute('style', '--fx-announce: ' + ms + 'ms');
      show('announce');
      if (typeof cue === 'function') cue();
      timer = global.setTimeout(() => {
        timer = null;
        if (!running || !wrap.isConnected) return;
        finish();
        done();
      }, ms);
      return true;
    }

    return { show: show, play: play, finish: finish, running: () => running };
  }

  ui.addScreen('gymrank', {
    data: ui.presets.defaultFor('gymrank'),
    presets: ui.presets.forScreen('gymrank'),
    render: render,
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
