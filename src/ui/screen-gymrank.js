'use strict';
// 序列の発表の画面（T-207。企画書6節「ジム内の序列」、17節「画面一覧」の序列の発表）。プレイ中の画面（360×560 にも収める）。
// 局面 rankAnnounce（序列のあるジムで、段階の最初の期と立場が変わった期だけ入る。docs/api.md 4節）。上の行は見出しだけ
// （1期目が始まったあとの画面なので「戻る」は出さない。actions は next だけ）。
//
// - 中身（完了条件6）：ジム名と種類、立場の名前（view.current.rank）、その立場の練習と試合への効き方。
//   練習：view.gym.trainingRate（いまの立場での練習の伸びの倍率）。
//   試合：config.gymRank[立場].opponentBonus の向きで言葉を選ぶ（相手を選べる／ふつう／不利な相手。点数は出さない。U9）。
//   試合が組まれない期の目安：config.gymRank[立場].noFightRate があれば%で出す（埋もれ）。
//   立場の続き方：エースで config.gymRank.aceKeepsUntilClassUp なら「級が上がるまで外れない」、ほかは「毎期決め直す」
// - 自動で進む（完了条件6）：画面を移ってきたとき（ctx.boot が立っていないとき）だけ、CSS の --gymrank-auto の時間が経つと
//   タップなしで next を送る。「次へ」（主ボタン）を押せばすぐ進む。?screen= で開いたとき（ctx.boot）は進まない（K3）。
//   時間は src/styles/gymrank.css の --gymrank-auto（動きを減らす設定では短い値）。自動で進むときは
//   .screen[data-auto-ms] に時間を立て、主ボタンの下に残り時間の細い帯を出す（?screen= では出さない）

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  const TEXT = {
    head: '序列の発表',
    lead: 'ジムの中での立場が決まりました',
    rank: { ace: 'エース', second: '二番手', buried: '埋もれ' },
    say: {
      ace: 'ジムの看板。いい練習といい相手が回ってくる',
      second: 'エースの背中を追う立場',
      buried: 'ほかの選手の陰に隠れている',
    },
    training: '練習の伸び',
    fight: '試合の相手',
    noFight: '試合の数',
    times: '×',
    opponent: { easy: '選べる（楽な相手を組める）', even: 'ふつう', hard: '不利な相手が回る' },
    noFightText: (p) => '組まれない期あり（目安 ' + p + '%）',
    keepAce: 'エースは、級が上がるまで外れません',
    keepOther: '序列は、毎期の総合で決め直します',
    next: '次へ',
  };

  // 倍率（表示のためだけに小数2桁で丸める。1 は「1.0」のように小数1桁は残す）
  function rate(v) {
    const s = String(Number(Number(v).toFixed(2)));
    return s.indexOf('.') < 0 ? s + '.0' : s;
  }

  function pct(v) {
    return String(Math.round((v || 0) * 100));
  }

  // その立場の試合の相手の言い方（config.gymRank[立場].opponentBonus の向き）
  function opponentKind(config, rank) {
    const r = (config.gymRank || {})[rank] || {};
    const b = typeof r.opponentBonus === 'number' ? r.opponentBonus : 0;
    if (b < 0) return 'easy';
    if (b > 0) return 'hard';
    return 'even';
  }

  // 試合が組まれない期の目安（config.gymRank[立場].noFightRate）。なければ null
  function noFightRate(config, rank) {
    const r = (config.gymRank || {})[rank] || {};
    return typeof r.noFightRate === 'number' && r.noFightRate > 0 ? r.noFightRate : null;
  }

  function keepText(config, rank) {
    return rank === 'ace' && (config.gymRank || {}).aceKeepsUntilClassUp ? TEXT.keepAce : TEXT.keepOther;
  }

  // CSS の --gymrank-auto（"1800ms" か "1.8s"）を ms に。読めなければ null（自動では進まない）
  function autoMs(node) {
    try {
      const raw = global.getComputedStyle(node).getPropertyValue('--gymrank-auto').trim();
      const n = parseFloat(raw);
      if (!isFinite(n) || n <= 0) return null;
      return /ms$/.test(raw) ? n : /s$/.test(raw) ? n * 1000 : null;
    } catch (e) {
      return null;
    }
  }

  ui.gymrankText = { TEXT, rate, pct, opponentKind, noFightRate, keepText };

  function render(root, ctx) {
    const P = ui.parts;
    const game = ctx.game;
    const config = ctx.config;
    if (!game) throw new Error('進行（Dopa.ui.game）が読めていません');
    game.ensure();
    const view = game.view();
    if (view.phase !== 'rankAnnounce') throw new Error('序列の発表の局面ではありません: ' + view.phase);
    const rank = view.current && view.current.rank;
    if (!TEXT.rank[rank]) throw new Error('知らない立場です: ' + rank);
    const gym = view.gym || {};

    const page = P.el('div', 'screen gymrank rank-' + rank);
    page.setAttribute('data-rank', rank);
    page.appendChild(P.topRow(TEXT.head, null));

    const where = P.el('p', 'gymrank-gym');
    const name = P.el('span', 'gymrank-gym-name', gym.name);
    name.setAttribute('data-label', '');
    name.setAttribute('data-nowrap', '');
    name.setAttribute('data-gym-name', '');
    where.appendChild(name);
    const kind = P.el('span', 'gymrank-gym-kind', gym.label);
    kind.setAttribute('data-label', '');
    kind.setAttribute('data-nowrap', '');
    kind.setAttribute('data-gym-kind', '');
    where.appendChild(kind);
    page.appendChild(where);

    const lead = P.el('p', 'gymrank-lead', TEXT.lead);
    lead.setAttribute('data-nowrap', '');
    page.appendChild(lead);

    const badge = P.el('p', 'gymrank-badge', TEXT.rank[rank]);
    badge.setAttribute('data-rank-label', '');
    badge.setAttribute('data-label', '');
    badge.setAttribute('data-nowrap', '');
    page.appendChild(badge);

    const say = P.el('p', 'gymrank-say', TEXT.say[rank]);
    say.setAttribute('data-nowrap', '');
    page.appendChild(say);

    // 練習と試合への効き方
    const list = P.el('dl', 'gymrank-effects');
    const row = (head, value, attr) => {
      const r = P.el('div', 'gymrank-effect');
      r.setAttribute('data-effect', attr);
      const dt = P.el('dt', '', head);
      dt.setAttribute('data-label', '');
      dt.setAttribute('data-nowrap', '');
      r.appendChild(dt);
      const dd = P.el('dd', '', value);
      dd.setAttribute('data-label', '');
      dd.setAttribute('data-nowrap', '');
      r.appendChild(dd);
      list.appendChild(r);
    };
    row(TEXT.training, TEXT.times + rate(gym.trainingRate), 'training');
    row(TEXT.fight, TEXT.opponent[opponentKind(config, rank)], 'opponent');
    const nf = noFightRate(config, rank);
    if (nf !== null) row(TEXT.noFight, TEXT.noFightText(pct(nf)), 'noFight');
    page.appendChild(list);

    const keep = P.el('p', 'gymrank-keep', keepText(config, rank));
    keep.setAttribute('data-nowrap', '');
    page.appendChild(keep);

    page.appendChild(P.el('div', 'screen-fill'));

    let timer = null;
    const go = P.button('btn-primary gymrank-next', TEXT.next, () => {
      if (timer !== null) global.clearTimeout(timer);
      timer = null;
      game.send({ type: 'next' });
    });
    go.setAttribute('data-primary', '');
    go.setAttribute('data-action', 'next');
    go.setAttribute('data-label', '');
    page.appendChild(go);

    root.appendChild(page);

    // 自動で進む（画面を移ってきたときだけ。?screen= で開いたときは進まない。K3）
    if (!ctx.boot) {
      const ms = autoMs(page);
      if (ms !== null) {
        page.setAttribute('data-auto-ms', String(ms));
        const bar = P.el('div', 'gymrank-timer');
        bar.setAttribute('aria-hidden', 'true');
        bar.appendChild(P.el('span', 'gymrank-timer-fill'));
        page.appendChild(bar);
        const at = game.state;
        timer = global.setTimeout(() => {
          timer = null;
          if (!page.isConnected || game.state !== at) return;
          game.send({ type: 'next' });
        }, ms);
      }
    }
  }

  ui.registerScreen('gymrank', { render, presets: ui.presets ? ui.presets.names('gymrank') : [] });
})(typeof globalThis !== 'undefined' ? globalThis : this);
