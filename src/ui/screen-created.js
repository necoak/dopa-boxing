'use strict';
// 選手作成（抽選の結果）の画面（企画書3節・17節「画面一覧」の選手作成。T-204）。
// 名前、スタイル、天才型の印（天才型のときだけ。金色）、身長とリーチ（cm）、適性階級（階級名）、7能力の数値とランク、総合、
// 特殊能力（名前と説明。マイナス能力は見分けがつく形）、「次へ」（主ボタン、いちばん下）、「戻る」（上の行）。
// - 成長型は出さない（プロテストまで伏せる。view.boxer.growthType は null）
// - 「戻る」は back をかけて入力（create）へ戻る。入れていた名前と選んでいたスタイルは、入力の画面が控えから出し直す
// - 「次へ」は next をかけて次の局面（階級選択）へ
// - 抽選の演出（体格と初期能力、天才型の金色の演出）は M4。M2 は止まった見た目だけ
//
// 状態（data）：src/ui/game.js の { state, view, actions, events }。見本は src/ui/presets.js の表から作る。
// 出す値は view と config から取る（画面で計算し直さない）。〇〇の才の説明だけは view の note が空なので、
// config（perks.talents の能力、reel の「大」の名前、perks.talentBigMultiplier）から文にする（エンジンに note を足す依頼を報告に書いた）

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  function findKey(list, key) {
    for (const x of list || []) if (x.key === key) return x;
    return null;
  }

  // 適性階級を階級名で（config.weightClasses の label）
  function classLabels(config, keys) {
    return keys.map((k) => (findKey(config.weightClasses, k) || { label: k }).label).join('・');
  }

  // 特殊能力の説明。view の note を使い、空のとき（〇〇の才）だけ config から文にする
  function perkNote(config, perk) {
    if (perk.note) return perk.note;
    if (perk.kind !== 'talent') return '';
    const def = findKey(config.perks.talents, perk.key);
    const ability = def ? findKey(config.abilities, def.ability) : null;
    const tier = findKey(config.reel.tiers, config.reel.bigTierFrom);
    if (!ability || !tier) return '';
    return ability.label + 'の' + tier.label + '以上の確率が' + config.perks.talentBigMultiplier + '倍';
  }

  const KIND_LABEL = { talent: '特殊能力', rare: 'レア', minus: 'マイナス' };

  function render(root, data, ctx) {
    const el = ui.parts.el;
    const label = ui.parts.label;
    const game = ui.game;
    const config = ctx.config;
    const view = data.view;
    const boxer = view.boxer;

    const back = game.find(data, (a) => a.type === 'back');
    const head = ui.parts.header('抽選の結果', back ? () => game.act(data, back) : null);

    // 名前とスタイル、天才型の印
    const nameRow = el('div', { class: 'created-name-row' }, [el('span', { class: 'created-name', 'data-name': '', text: boxer.name })]);
    if (boxer.genius) nameRow.appendChild(el('span', { class: 'created-genius', 'data-genius': '', 'data-nowrap': '', 'data-label': '', text: '天才型' }));
    const profile = el('div', { class: 'created-profile' }, [
      nameRow,
      el('div', { class: 'created-style', 'data-style': boxer.style, 'data-nowrap': '', text: boxer.styleLabel }),
    ]);

    // 体格と適性階級
    const fact = (name, value, attrs) =>
      el('div', { class: 'created-fact' }, [label(name, { class: 'created-fact-name', 'data-nowrap': '' }), el('span', Object.assign({ class: 'created-fact-value', 'data-nowrap': '', text: value }, attrs || {}))]);
    const facts = el('div', { class: 'created-facts' }, [
      el('div', { class: 'created-facts-row' }, [
        fact('身長', boxer.height + 'cm', { 'data-height': '' }),
        fact('リーチ', boxer.reach + 'cm', { 'data-reach': '' }),
      ]),
      fact('適性階級', classLabels(config, boxer.fitClasses), { 'data-fit': '' }),
    ]);

    // 7能力と総合
    const grid = el('div', { class: 'created-abilities' });
    for (const a of view.abilities) {
      grid.appendChild(
        el('div', { class: 'created-ability', 'data-ability': a.key }, [
          label(a.label, { class: 'created-ability-name', 'data-nowrap': '' }),
          el('span', { class: 'created-ability-value', 'data-value': '', text: String(a.value) }),
          el('span', { class: 'created-rank created-rank-' + a.rank, 'data-rank': '', text: a.rank }),
        ])
      );
    }
    grid.appendChild(
      el('div', { class: 'created-ability created-total', 'data-total': '' }, [
        label('総合', { class: 'created-ability-name', 'data-nowrap': '' }),
        el('span', { class: 'created-ability-value', 'data-value': '', text: String(view.total) }),
        el('span', { class: 'created-rank created-rank-' + view.totalRank, 'data-rank': '', text: view.totalRank }),
      ])
    );

    const body = [profile, facts, grid];

    // 特殊能力（あれば）
    if (view.perks.length) {
      const perks = el('div', { class: 'created-perks' });
      for (const p of view.perks) {
        perks.appendChild(
          el('div', { class: 'created-perk created-perk-' + p.kind, 'data-perk': p.key, 'data-kind': p.kind }, [
            el('div', { class: 'created-perk-top' }, [
              el('span', { class: 'created-perk-kind', 'data-nowrap': '', text: KIND_LABEL[p.kind] || '' }),
              label(p.label, { class: 'created-perk-name', 'data-nowrap': '' }),
            ]),
            el('div', { class: 'created-perk-note', 'data-note': '', text: perkNote(config, p) }),
          ])
        );
      }
      body.push(perks);
    }

    const next = game.find(data, (a) => a.type === 'next');
    const nextBtn = el('button', { type: 'button', class: 'created-next', 'data-primary': '', 'data-action': 'next' }, [el('span', { 'data-nowrap': '', text: '次へ' })]);
    nextBtn.addEventListener('click', () => {
      if (next) game.act(data, next);
    });

    root.appendChild(el('div', { class: 'created' + (boxer.genius ? ' created-is-genius' : '') }, [head, el('div', { class: 'created-body' }, body), nextBtn]));
  }

  ui.addScreen('created', {
    data: ui.presets.defaultFor('created'),
    presets: ui.presets.forScreen('created'),
    render: render,
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
