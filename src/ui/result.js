'use strict';
// 結果カードと選手名鑑（T-207）。
// 結果カード：経歴を能力より上に出す（企画書「画面一覧」）。称号の小札は条件を満たしたときだけ。
// 勇退は花道の演出（通算の戦績と防衛回数をふりかえる）を結果カードの頭に出す。
// 名鑑：先頭に通算の記録（Dopa.save.summary）。王座経験者に印。並べ替えと削除。
// M2 の名鑑はメモリの中だけ（localStorage への保存は M3 の T-302）。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});
  const h = ui.h;
  const session = ui.session;
  const cfg = () => Dopa.config;

  const TITLE_ORDER = ['none', 'ranked', 'domestic', 'pacific', 'world'];
  const isChampion = (bestTitle) => TITLE_ORDER.indexOf(bestTitle) >= TITLE_ORDER.indexOf('domestic');
  const modeLabel = (key) => (ui.find(cfg().modes, key) || {}).label || key;

  // ランキングの推移を短く（「圏外 → 10位 → 3位 → 国内王座」）
  function rankTrail(history) {
    const out = [];
    for (const r of history || []) {
      let t = r.title ? ui.bestTitleLabel(r.title) : r.pos > 0 ? r.pos + '位' : '圏外';
      if (out[out.length - 1] !== t) out.push(t);
    }
    if (out.length > 8) return out.slice(0, 3).concat(['…']).concat(out.slice(-4)).join(' → ');
    return out.join(' → ');
  }

  ui.registerScreen('result', {
    render(view) {
      const r = view.result;
      const honorable = r.ending === 'honorable';
      const titleFights = (r.fights || []).filter((f) => f.titleAtStake);
      const body = [];
      if (honorable) {
        body.push(
          h(
            'div',
            { class: 'hanamichi' },
            h('p', { class: 'hanamichi-kicker', text: '花道' }),
            h('p', { class: 'hanamichi-title', text: r.name + '、勇退' }),
            h('p', { text: ui.recordText(r.record) + '・通算' + r.defenses + '度防衛。リングに一礼して、グローブを置いた。' })
          )
        );
      }
      body.push(
        h(
          'div',
          { class: ['card', 'result-head', isChampion(r.bestTitle) ? 'result-champion' : null] },
          h('p', { class: 'result-nick', text: r.nickname ? '“' + r.nickname + '”' : '' }),
          h('p', { class: 'result-name', text: r.name }),
          h('p', { class: 'result-ending' }, h('span', { class: ['badge', r.ending === 'doctorStop' ? 'badge-bad' : honorable ? 'badge-gold' : null], text: r.endingLabel }), ' ' + r.age + '歳で引退'),
          r.titles && r.titles.length ? h('div', { class: 'chips' }, r.titles.map((t) => h('span', { class: 'chip chip-title', text: t.label, attrs: { title: t.note } }))) : null
        )
      );
      body.push(h('h2', { class: 'sec', text: '経歴' }));
      body.push(
        ui.facts([
          ['最高位', r.bestTitleLabel],
          ['戦績', ui.recordText(r.record)],
          ['防衛', '通算 ' + r.defenses + '回'],
          ['最長連勝', r.bestStreak + '連勝'],
          ['階級', r.classHistory.map(ui.classLabel).join(' → ')],
          ['ジム', r.gymHistory.map((g) => g.name).join(' → ')],
          ['スタイル', r.styleLabel],
          ['ランキング', rankTrail(r.rankHistory) || '—'],
          r.refusals ? ['勧告を断った', r.refusals + '回'] : null,
        ])
      );
      if (titleFights.length) {
        body.push(h('h2', { class: 'sec', text: '王座戦・防衛戦' }));
        body.push(
          h(
            'ul',
            { class: 'fight-list' },
            titleFights.map((f) => h('li', { class: /Win$/.test(f.result) ? 'res-win' : /Loss$/.test(f.result) ? 'res-lose' : null, text: f.label + '：' + f.resultLabel + '（vs ' + f.opponent + '）' }))
          )
        );
      }
      body.push(h('h2', { class: 'sec', text: '能力' }));
      body.push(ui.abilityList({ abilities: r.abilities, total: r.total, totalRank: r.totalRank }, { delta: false }));
      body.push(ui.perkChips(r.perks, { empty: '特殊能力なし' }));
      body.push(
        ui.facts([
          ['成長型', r.growthTypeLabel],
          ['天才型', r.genius ? 'はい' : 'いいえ'],
          ['モード', modeLabel(r.mode)],
          ['期の数', r.terms + '期'],
        ])
      );
      body.push(h('p', { class: ['save-note', r.saved ? null : 'warn'], text: r.saved ? '名鑑に残った（先輩の評価 ' + r.seniorRank + '）' : 'ドクターストップのため名鑑には残らない' }));
      return ui.page({
        title: '結果',
        className: 'screen-result',
        body,
        actions: [
          ui.button('タイトルへ', { action: 'title', onClick: () => ui.goTitle() }),
          ui.button('もう一度遊ぶ', { primary: true, action: 'again', onClick: () => ui.startGame() }),
        ],
      });
    },
  });

  // =========================================================================
  // 選手名鑑
  // =========================================================================
  const SORTS = [
    { key: 'evaluation', label: '評価', cmp: (a, b) => (b.evaluationScore || 0) - (a.evaluationScore || 0) },
    { key: 'title', label: '最高位', cmp: (a, b) => TITLE_ORDER.indexOf(b.bestTitle) - TITLE_ORDER.indexOf(a.bestTitle) || (b.defenses || 0) - (a.defenses || 0) },
    { key: 'defenses', label: '防衛', cmp: (a, b) => (b.defenses || 0) - (a.defenses || 0) },
    { key: 'created', label: '新しい順', cmp: (a, b) => (b.createdOrder || 0) - (a.createdOrder || 0) },
  ];

  ui.registerScreen('roster', {
    render() {
      const list = session.saved.slice();
      const sort = SORTS.find((s) => s.key === session.rosterSort) || SORTS[0];
      list.sort(sort.cmp);
      const sum = Dopa.save.summary(session.saved);
      const body = [
        h(
          'div',
          { class: 'card roster-sum' },
          ui.facts([
            ['選手', sum.count + '人（王座 ' + sum.titleHolders + '人）'],
            ['最高位', ui.bestTitleLabel(sum.bestTitle)],
            ['通算の防衛', sum.defenses + '回'],
            ['通算戦績', ui.recordText(sum.record)],
            ['最高総合', String(sum.bestTotal)],
            ['最長連勝', sum.bestStreak + '連勝'],
            ['勇退', sum.honorable + '人'],
          ])
        ),
      ];
      if (list.length) {
        body.push(
          h(
            'div',
            { class: 'sorts' },
            SORTS.map((s) =>
              h('button', {
                type: 'button',
                class: ['btn', 'btn-small', 'btn-sort', s.key === sort.key ? 'btn-sort-on' : null],
                text: s.label,
                data: { sort: s.key },
                on: {
                  click: () => {
                    session.rosterSort = s.key;
                    ui.render();
                  },
                },
              })
            )
          )
        );
        if (list.length > cfg().storage.maxBoxers) body.push(h('p', { class: 'warn', text: cfg().storage.maxBoxers + '人を超えました。古い選手を消してください。' }));
        body.push(
          h(
            'div',
            { class: 'cards' },
            list.map((rec) =>
              h(
                'div',
                { class: ['card', 'roster-card', isChampion(rec.bestTitle) ? 'roster-champion' : null] },
                h(
                  'p',
                  { class: 'card-title' },
                  h('span', { class: 'rank rank-' + rec.rank, text: rec.rank }),
                  ' ' + (rec.nickname ? '“' + rec.nickname + '” ' : '') + rec.name,
                  isChampion(rec.bestTitle) ? h('span', { class: 'card-tag tag-gold', text: '王座' }) : null
                ),
                h('p', { class: 'card-meta', text: ui.bestTitleLabel(rec.bestTitle) + (rec.defenses ? '・防衛' + rec.defenses : '') + '・' + ui.recordText(rec.record) }),
                h('p', { class: 'card-meta', text: ui.styleLabel(rec.style) + '・' + ui.classLabel(rec.weightClass) + '・' + rec.age + '歳・' + ((ui.find(cfg().career.endings, rec.ending) || {}).label || '') + '・' + modeLabel(rec.mode) }),
                ui.button('削除', {
                  small: true,
                  className: 'btn-delete',
                  action: 'delete',
                  confirm: 'もう一度押すと削除',
                  key: 'delete-' + rec.id,
                  onClick: () => {
                    session.saved = session.saved.filter((x) => x.id !== rec.id);
                    ui.render();
                  },
                })
              )
            )
          )
        );
      } else {
        body.push(h('p', { class: 'empty', text: 'まだ選手がいません。ドクターストップ以外で引退した選手がここに残ります。' }));
      }
      return ui.page({
        title: '選手名鑑',
        back: () => ui.goTitle(),
        className: 'screen-roster',
        body,
        actions: [ui.button('タイトルへ', { primary: true, action: 'title', onClick: () => ui.goTitle() })],
      });
    },
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
