'use strict';
// 序列の発表（T-207。企画書6節「ジム内の序列」、17節「画面一覧」の序列の発表）。phase は rankAnnounce。
// プレイ中の画面（360×560 でも1画面に収める）。序列のあるジム（町ジム・金満ジム）で、段階の最初の期と立場が変わった期に出る。
// - 立場の名前（エース・二番手・埋もれ）を大きく出し、3つの立場の並びの中で、いまの立場に印を付ける
// - その立場の練習と試合への効き方：
//     練習の伸び   view.gym.trainingRate（ジムと立場の練習の倍率。エンジンが出した値をそのまま）
//     試合の相手   Dopa.config.gymRank の立場ごとの opponentBonus の符号で言葉を選ぶ（点数は出さない。企画書 U9）
//     試合の機会   埋もれだけ。Dopa.config.gymRank.buried.noFightRate を「N%の期は試合なし」で出す
//     王座挑戦の声 Dopa.config.gymRank の立場ごとの matchmaking（立場の分の倍率をそのまま「（立場の分）」と添えて出す。
//                  ジムのマッチメイクとかけ合わせない〔画面で倍率を計算しない〕）
// - 立場の名前は config にないので、ここに置く（RANK_WORDS。練習の画面の上の帯でも使う。エンジンに足してほしいものとして報告した）
// - タップなしで先へ進む（docs/backlog.md M2「PM が決めたこと」の8）：遊んでこの画面に着いたら、待ち時間
//   （src/ui/timing.js の 'gymrank'）のあとに next を渡す。「次へ」（主ボタン）を押せばすぐ進む（予約は取り消す）。
//   ?screen= で開いたとき（ctx.game.opened）は予約しない（K3）。予約したときは外側の要素に data-auto-next="待ち時間" を立てる。
//   予約は画面を出し直すと取り消される（src/ui/app.js の show が ui.timing.cancelAll を呼ぶ）。念のため、呼ばれたときに
//   状態が予約したときと同じで、局面が rankAnnounce のままのときだけ next を渡す
// - 1期目の前でも「戻る」は出さない（エンジンの rankAnnounce は next だけ）

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  // 立場（view.gym.rank）の名前と、ひとこと。並びは上の立場から
  const RANK_WORDS = {
    ace: { label: 'エース', note: 'ジムの看板。相手を選んでもらえる' },
    second: { label: '二番手', note: 'エースを追う立場。試合はふつうに組まれる' },
    buried: { label: '埋もれ', note: '良い興行と相手は、先に上の選手へ回る' },
  };
  const RANK_ORDER = ['ace', 'second', 'buried'];

  function rankLabel(rank) {
    return RANK_WORDS[rank] ? RANK_WORDS[rank].label : rank;
  }

  // 試合の相手の言葉（opponentBonus の符号で選ぶ。点数は出さない）
  function opponentWords(bonus) {
    if (bonus < 0) return '弱めの相手を選べる';
    if (bonus > 0) return '不利な相手が回ってくる';
    return 'ふつう';
  }

  function row(p, label, value, cls) {
    const r = p.el('div', 'grank-row' + (cls ? ' ' + cls : ''));
    const l = p.el('span', 'grank-row-label', label);
    l.setAttribute('data-label', '');
    l.setAttribute('data-nowrap', '');
    r.appendChild(l);
    const v = p.el('span', 'grank-row-value', value);
    r.appendChild(v);
    return r;
  }

  // 立場の効き方の行（{ key, label, value } の配列）。値は view.gym と Dopa.config.gymRank から
  function effects(view, config) {
    const p = ui.parts;
    const rank = view.gym.rank;
    const def = (config.gymRank && config.gymRank[rank]) || {};
    const out = [
      { key: 'training', label: '練習の伸び', value: p.rate(view.gym.trainingRate) },
      { key: 'opponent', label: '試合の相手', value: opponentWords(def.opponentBonus || 0) },
    ];
    if (typeof def.noFightRate === 'number' && def.noFightRate > 0) {
      out.push({ key: 'noFight', label: '試合の機会', value: p.pct(def.noFightRate) + '%の期は試合なし' });
    }
    out.push({ key: 'matchmaking', label: '王座挑戦の声', value: p.rate(def.matchmaking === undefined ? 1 : def.matchmaking) + '（立場の分）' });
    return out;
  }

  function render(root, ctx) {
    const game = ctx.game;
    if (!game) throw new Error('gymrank の画面に進行（ctx.game）がありません');
    const p = ui.parts;
    const config = ctx.config;
    const view = game.view;
    if (!view.gym || !view.gym.rank) throw new Error('gymrank の画面に序列（view.gym.rank）がありません');
    const rank = view.gym.rank;

    const page = p.page('gymrank');
    page.setAttribute('data-rank', rank);
    page.appendChild(p.head('序列の発表', null));

    // ジム名と種類
    const gym = p.el('p', 'grank-gym');
    const gname = p.el('span', 'grank-gym-name', view.gym.name);
    gname.setAttribute('data-nowrap', '');
    gym.appendChild(gname);
    const gkind = p.el('span', 'grank-gym-kind', view.gym.label);
    gkind.setAttribute('data-label', '');
    gkind.setAttribute('data-nowrap', '');
    gym.appendChild(gkind);
    page.appendChild(gym);

    // 立場の名前（大きく）とひとこと
    const stage = p.el('div', 'grank-stage grank-stage-' + rank);
    const big = p.el('p', 'grank-name', rankLabel(rank));
    big.setAttribute('data-label', '');
    big.setAttribute('data-nowrap', '');
    stage.appendChild(big);
    stage.appendChild(p.el('p', 'grank-note', RANK_WORDS[rank] ? RANK_WORDS[rank].note : ''));
    // 3つの立場の並び（いまの立場に印）
    const ladder = p.el('div', 'grank-ladder');
    RANK_ORDER.forEach((key) => {
      const step = p.el('span', 'grank-step' + (key === rank ? ' grank-step-on' : ''), rankLabel(key));
      step.setAttribute('data-step', key);
      step.setAttribute('data-label', '');
      step.setAttribute('data-nowrap', '');
      if (key === rank) step.setAttribute('aria-current', 'true');
      ladder.appendChild(step);
    });
    stage.appendChild(ladder);
    page.appendChild(stage);

    // 練習と試合への効き方
    const box = p.el('div', 'grank-effects');
    effects(view, config).forEach((e) => {
      const r = row(p, e.label, e.value, 'grank-row-' + e.key);
      r.setAttribute('data-effect', e.key);
      box.appendChild(r);
    });
    page.appendChild(box);

    // 立場の見直し（config.gymRank.aceKeepsUntilClassUp のときは、エースが級の上がるまで外れないことを添える）
    const keep = config.gymRank && config.gymRank.aceKeepsUntilClassUp;
    page.appendChild(p.el('p', 'grank-foot', keep ? '立場は毎期の初めに見直す。エースは級が上がるまで外れない' : '立場は毎期の初めに見直す'));

    // 次へ（主ボタン。いちばん下）
    const menu = p.el('div', 'grank-menu');
    let cancel = null;
    if (game.can({ type: 'next' })) {
      menu.appendChild(
        p.button('次へ', {
          action: 'next',
          cls: 'btn-primary',
          primary: true,
          onClick: () => {
            if (cancel) cancel();
            game.act({ type: 'next' });
          },
        })
      );
      // 遊んで着いたときだけ、タップなしで進む予約をする（?screen= で開いたときはしない。K3）
      if (!game.opened && ui.timing) {
        const at = game.state();
        page.setAttribute('data-auto-next', String(ui.timing.wait('gymrank')));
        cancel = ui.timing.after('gymrank', () => {
          if (game.state() !== at || ui.game.phase() !== 'rankAnnounce') return;
          game.act({ type: 'next' });
        });
      }
    }
    page.appendChild(menu);

    root.appendChild(page);
  }

  ui.gymRankView = { RANK_WORDS, RANK_ORDER, rankLabel, opponentWords, effects };

  // 始めるまでの局面（steps）。選手作成 → 適性の軽いほうの階級 → 先輩なし → gym のジム（序列のあるジム）
  const steps = (gym) => [
    { type: 'createBoxer', style: 'fighter' },
    { type: 'next' },
    (view) => ({ type: 'chooseWeightClass', weightClass: view.choices.find((c) => c.fit).key }),
    { type: 'chooseSeniors', ids: [] },
    { type: 'chooseGym', gym },
  ];

  const expectRank = (rank) => (view) =>
    view.current && view.current.rank === rank && view.gym && view.gym.rank === rank
      ? true
      : '立場が ' + rank + ' ではない（' + JSON.stringify(view.current) + '）';

  ui.registerScreen('gymrank', {
    render,
    // 見本の作り方（src/ui/presets.js）。入門の期（ジムを決めた直後）の発表。狙った立場になるシードを選んだ
    // エース（町ジム）
    base: { seed: 8, mode: 'normal', steps: steps('town'), expect: expectRank('ace') },
    presets: {
      // 二番手（町ジム。ほかの画面の見本と同じシード1の選手）
      second: { seed: 1, mode: 'normal', steps: steps('town'), expect: expectRank('second') },
      // 埋もれ（金満ジム。gym・gym:confirm と同じシード2の選手が、確認の要る金満ジムを選んだ）
      buried: { seed: 2, mode: 'normal', steps: steps('rich'), expect: expectRank('buried') },
    },
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
