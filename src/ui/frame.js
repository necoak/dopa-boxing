'use strict';
// 画面の共通の部品（T-201）：上の帯、能力の一覧、特殊能力の札。
// 企画書「画面構成・UI」：上に年齢・級・ジム・序列・戦績・ランキング、下に能力一覧。
// 上の帯にはランキングと「王座挑戦までの距離」を4段階で出す（U9。確率の目安で言い、「ライン」とその数は出さない）。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});
  const h = ui.h;

  const RANK_LABEL = { ace: 'エース', second: '二番手', buried: '埋もれ' };
  ui.gymRankLabel = (rank) => RANK_LABEL[rank] || null;

  // 上の帯。無敗の選手は帯の色を変える（企画書「試合の演出」）。王者は金色
  ui.band = function (view) {
    if (!view || !view.boxer) return null;
    const b = view.boxer;
    const c = view.career;
    const undefeated = c && c.record.fights > 0 && c.record.l === 0;
    const champion = c && c.title;
    const rank = view.gym ? ui.gymRankLabel(view.gym.rank) : null;
    const goal = view.progress;

    const row1 = h(
      'div',
      { class: 'band-row' },
      h('span', { class: 'band-name', text: b.name }),
      h('span', { class: 'band-term', text: b.label || '' })
    );
    const row2 = h(
      'div',
      { class: 'band-row band-sub' },
      h('span', { text: b.weightClassLabel || '' }),
      c ? h('span', { text: c.classLabel }) : null,
      view.gym ? h('span', { class: 'band-gym', text: view.gym.name + (rank ? '・' + rank : '') }) : null,
      b.agingLabel ? h('span', { class: 'band-aging', text: b.agingLabel }) : null
    );
    const row3 = c
      ? h(
          'div',
          { class: 'band-row band-record' },
          h('span', { class: 'band-rec', text: ui.recordText(c.record) }),
          c.streak >= 2 ? h('span', { class: 'band-streak', text: c.streak + '連勝' }) : null,
          undefeated && c.record.fights >= 3 ? h('span', { class: 'band-undefeated', text: '無敗' }) : null
        )
      : null;
    let goalText = null;
    if (goal) {
      const parts = [];
      if (c && c.title) parts.push(c.titleLabel + ' ' + (c.defenses ? c.defenses + '度防衛' : '保持'));
      else if (c && c.ranked && c.ranking > 0) parts.push(goal.stage + ' ' + c.ranking + '位');
      else parts.push(goal.stage);
      if (goal.nextGoal) parts.push('目標：' + goal.nextGoal);
      if (goal.chance > 0 && !(c && c.title)) parts.push('声がかかる見込み ' + ui.percent(goal.chance));
      goalText = h('div', { class: 'band-row band-goal' }, parts.map((t) => h('span', { text: t })));
    }
    return h(
      'div',
      { class: ['band', undefeated ? 'band-undefeated-mode' : null, champion ? 'band-champion' : null] },
      row1,
      row2,
      row3,
      goalText
    );
  };

  // 能力の一覧。2列。delta は前の期からの差（view.abilities[].delta）
  ui.abilityList = function (view, opts) {
    const o = opts || {};
    if (!view || !view.abilities || !view.abilities.length) return null;
    const items = view.abilities.map((a) =>
      h(
        'div',
        { class: 'ab', data: { ability: a.key } },
        h('span', { class: 'ab-label', text: a.label }),
        h('span', { class: 'rank rank-' + a.rank, text: a.rank }),
        h('span', { class: 'ab-value', text: String(a.value) }),
        o.delta !== false && a.delta ? h('span', { class: ['ab-delta', a.delta > 0 ? 'up' : 'down'], text: ui.signed(a.delta) }) : h('span', { class: 'ab-delta' })
      )
    );
    items.push(
      h(
        'div',
        { class: 'ab ab-total' },
        h('span', { class: 'ab-label', text: '総合' }),
        h('span', { class: 'rank rank-' + view.totalRank, text: view.totalRank }),
        h('span', { class: 'ab-value', text: String(view.total) }),
        h('span', { class: 'ab-delta' })
      )
    );
    return h('div', { class: 'ab-list' }, items);
  };

  // 特殊能力の札
  ui.perkChips = function (perks, opts) {
    const o = opts || {};
    if (!perks || !perks.length) return o.empty ? h('p', { class: 'muted', text: o.empty }) : null;
    return h(
      'div',
      { class: 'chips' },
      perks.map((p) => {
        const info = typeof p === 'string' ? ui.perkInfo(p) : p;
        return h('span', { class: ['chip', 'chip-' + info.kind], text: info.label, attrs: info.note ? { title: info.note } : {} });
      })
    );
  };

  // ★の並び（ジム選択）
  ui.stars = function (n) {
    if (n === null || n === undefined) return null;
    let s = '';
    for (let i = 0; i < 3; i += 1) s += i < n ? '★' : '☆';
    return s;
  };

  // 見出しと値の小さな表（dl）
  ui.facts = function (rows) {
    return h(
      'dl',
      { class: 'facts' },
      rows.filter(Boolean).map((r) => h('div', { class: 'fact' }, h('dt', { text: r[0] }), h('dd', { text: r[1] })))
    );
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
