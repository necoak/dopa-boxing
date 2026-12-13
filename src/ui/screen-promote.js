'use strict';
// 昇格・ランキングの画面（T-212。企画書12節「級と昇格」「ランキング」「王座」、17節「画面一覧」の昇格・ランキング）。
// プレイ中の画面（360×560 にも1画面で収める）。局面 promote（docs/api.md 4節）。上の行は見出しだけ（「戻る」はない）。
// 形は知らせの3画面で同じ（見出し、中身、いちばん下に主ボタン「次へ」。完了条件1・2）。
//
// - 中身は view.current（エンジンの enqueue('promote', …) のデータ）の kind で分ける。表示名は Dopa.config から引く（K5）
//   - class（級の昇格）：current.from → current.to（config.career.classes の label）。次の試合（昇格先の級の fight →
//     config.fight.kinds の label と rounds）
//   - ranked（ランカー入り）：「国内ランカー」（config.career.bestTitleLabels.ranked。L1）と順位（current.rankPos）。王座挑戦の声がかかる順位
//     （config.career.ranking.challengeFrom）の1行
//   - challenge（王座挑戦の声）：王座名（階級名つき。view.boxer.weightClass と current.title。階級名と王座の名前の2段）。次の期が王座戦になること
//     （王座の fight → config.fight.kinds の label と rounds）。挑戦の抽選の確率（イベントの chance）は勝率ではないので出さない

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  const TEXT = {
    head: { class: '昇格', ranked: 'ランカー入り', challenge: '王座挑戦' },
    lead: {
      class: '級が上がりました',
      ranked: '国内ランキングに入りました',
      challenge: '王座挑戦の声がかかりました',
    },
    arrow: '↓',
    rankPos: (n) => n + '位',
    nextFight: '次の試合',
    nextTerm: '次の期',
    fightOf: (label, rounds) => label + '（' + rounds + 'R）',
    challengeFrom: (n) => n + '位以内に上がると、王座挑戦の抽選に入ります',
    titleNext: '次の期は、この王座を懸けた試合です',
    next: '次へ',
  };

  function fightText(config, key) {
    const k = ui.notice.fightKind(config, key);
    return k ? TEXT.fightOf(k.label, k.rounds) : null;
  }

  ui.promoteText = { TEXT, fightText };

  function render(root, ctx) {
    const P = ui.parts;
    const N = ui.notice;
    const game = ctx.game;
    const config = ctx.config;
    if (!game) throw new Error('進行（Dopa.ui.game）が読めていません');
    game.ensure();
    const view = game.view();
    if (view.phase !== 'promote') throw new Error('昇格・ランキングの局面ではありません: ' + view.phase);
    const cur = view.current || {};
    const kind = cur.kind;
    if (!TEXT.head[kind]) throw new Error('知らない昇格の種類です: ' + kind);

    const page = P.el('div', 'screen notice promote promote-' + kind);
    page.setAttribute('data-kind', kind);
    page.appendChild(P.topRow(TEXT.head[kind], null));

    const lead = P.el('p', 'notice-lead', TEXT.lead[kind]);
    lead.setAttribute('data-nowrap', '');
    page.appendChild(lead);

    const rows = [];
    if (kind === 'class') {
      const move = P.el('div', 'promote-move');
      const from = P.el('p', 'promote-from', N.classLabel(config, cur.from));
      from.setAttribute('data-from', cur.from);
      from.setAttribute('data-label', '');
      from.setAttribute('data-nowrap', '');
      move.appendChild(from);
      const arrow = P.el('p', 'promote-arrow', TEXT.arrow);
      arrow.setAttribute('aria-hidden', 'true');
      move.appendChild(arrow);
      move.appendChild(N.stamp(P, N.classLabel(config, cur.to), 'class'));
      move.lastChild.setAttribute('data-to', cur.to);
      page.appendChild(move);
      const def = N.find((config.career || {}).classes, cur.to);
      const ft = def ? fightText(config, def.fight) : null;
      if (ft) rows.push({ key: 'fight', head: TEXT.nextFight, value: ft });
    }
    if (kind === 'ranked') {
      const badge = P.el('div', 'promote-ranked');
      const name = P.el('p', 'promote-ranker', ((config.career || {}).bestTitleLabels || {}).ranked || '');
      name.setAttribute('data-ranker', '');
      name.setAttribute('data-label', '');
      name.setAttribute('data-nowrap', '');
      badge.appendChild(name);
      badge.appendChild(N.stamp(P, TEXT.rankPos(cur.rankPos), 'ranked'));
      badge.lastChild.setAttribute('data-rank-pos', String(cur.rankPos));
      page.appendChild(badge);
    }
    if (kind === 'challenge') {
      // 王座名は2段（階級名／王座の名前）。いちばん長い「ウェルター級 環太平洋王座」でも幅320に収めるため
      const wc = N.find(config.weightClasses, (view.boxer || {}).weightClass);
      const def0 = N.find((config.career || {}).titles, cur.title);
      const belt = N.stamp(P, '', 'challenge');
      belt.setAttribute('data-title-name', '');
      if (wc) {
        belt.appendChild(P.el('span', 'promote-belt-class', wc.label));
        belt.appendChild(global.document.createTextNode(' '));
      }
      belt.appendChild(P.el('span', 'promote-belt-title', def0 ? def0.label : String(cur.title)));
      page.appendChild(belt);
      const def = N.find((config.career || {}).titles, cur.title);
      const ft = def ? fightText(config, def.fight) : null;
      if (ft) rows.push({ key: 'fight', head: TEXT.nextTerm, value: ft });
    }
    if (rows.length) page.appendChild(N.facts(P, rows));

    if (kind === 'ranked') {
      const from = (config.career && config.career.ranking && config.career.ranking.challengeFrom) || null;
      if (from) page.appendChild(N.note(P, TEXT.challengeFrom(from), 'challenge-from'));
    }
    if (kind === 'challenge') page.appendChild(N.note(P, TEXT.titleNext, 'title-next'));

    page.appendChild(P.el('div', 'screen-fill'));

    const next = P.button('btn-primary promote-next', TEXT.next, () => game.send({ type: 'next' }));
    next.setAttribute('data-primary', '');
    next.setAttribute('data-action', 'next');
    next.setAttribute('data-label', '');
    page.appendChild(next);

    root.appendChild(page);
  }

  ui.registerScreen('promote', { render, presets: ui.presets ? ui.presets.names('promote') : [] });
})(typeof globalThis !== 'undefined' ? globalThis : this);
