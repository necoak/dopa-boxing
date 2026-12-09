'use strict';
// 選手作成（抽選の結果）（T-204。企画書3節、17節「画面一覧」の選手作成）。phase は created。
// 名前、スタイル、身長とリーチ（cm）、適性階級（階級名）、成長型（伏せる）、7能力の数値とランク、特殊能力、
// 天才型なら金色の印。主ボタン「次へ」（いちばん下）、「戻る」（上の行。create に戻り、入れていた名前とスタイルが残る）。
// - 成長型は出さない（プロテストまで伏せる。view.boxer.growthType が null。企画書3節）。「？」とだけ出す
// - 特殊能力は view.perks の label と note。マイナス能力は印と色で見分ける（kind が minus）
// - 値は全部 view から出す。階級名は Dopa.config.weightClasses の label（view.boxer.fitClasses はキーだけ）
// 抽選の演出（体格と初期能力が決まっていく動き、天才型の金色の演出）は M4。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  // 特殊能力の種類の札の言葉（kind は view.perks。talent・rare・minus）
  const KIND_LABELS = { talent: '特殊能力', rare: 'レア', minus: 'マイナス' };

  function classLabel(config, key) {
    const def = config.weightClasses.find((w) => w.key === key);
    return def ? def.label : key;
  }

  // 〇〇の才の説明。エンジンの view.perks の note が空（config の talents に note がない）ので、
  // config の項目（ability・talentBigMultiplier、役の bigTierFrom）を並べた言い方で出す。
  // エンジンが note を入れるようになったら、それを使う（ここは note が空のときだけ）
  function perkNote(config, perk) {
    if (perk.note) return perk.note;
    if (perk.kind !== 'talent') return '';
    const def = config.perks.talents.find((t) => t.key === perk.key);
    const ability = def ? config.abilities.find((a) => a.key === def.ability) : null;
    const tier = config.reel.tiers.find((t) => t.key === config.reel.bigTierFrom);
    if (!ability || !tier) return '';
    return ability.label + 'で' + tier.label + '以上が出る確率が' + config.perks.talentBigMultiplier + '倍';
  }

  function fact(p, label, value, cls) {
    const box = p.el('div', 'created-fact' + (cls ? ' ' + cls : ''));
    const l = p.el('span', 'created-fact-label', label);
    l.setAttribute('data-label', '');
    l.setAttribute('data-nowrap', '');
    box.appendChild(l);
    const v = p.el('span', 'created-fact-value', value);
    v.setAttribute('data-nowrap', '');
    box.appendChild(v);
    return box;
  }

  function render(root, ctx) {
    const game = ctx.game;
    if (!game) throw new Error('created の画面に進行（ctx.game）がありません');
    const p = ui.parts;
    const config = ctx.config;
    const view = game.view;
    const boxer = view.boxer;
    if (!boxer) throw new Error('created の画面に選手（view.boxer）がありません');

    const page = p.page('created');
    const back = game.can({ type: 'back' }) ? p.backButton(() => game.act({ type: 'back' })) : null;
    page.appendChild(p.head('抽選の結果', back));

    // ---- 名前と体格 ----
    const card = p.el('div', 'created-card' + (boxer.genius ? ' created-card-genius' : ''));
    const top = p.el('div', 'created-top');
    const name = p.el('span', 'created-name', boxer.name);
    name.setAttribute('data-name', 'fit');
    top.appendChild(name);
    if (boxer.genius) {
      const badge = p.el('span', 'created-genius', '天才型');
      badge.setAttribute('data-label', '');
      badge.setAttribute('data-nowrap', '');
      top.appendChild(badge);
    }
    card.appendChild(top);

    // 項目名と値の表（1行ずつ）：スタイル、身長とリーチ、適性階級、成長型
    const facts = p.el('div', 'created-facts');
    facts.appendChild(fact(p, 'スタイル', boxer.styleLabel, 'created-fact-style'));
    facts.appendChild(fact(p, '身長・リーチ', boxer.height + 'cm・' + boxer.reach + 'cm', 'created-fact-body'));
    facts.appendChild(fact(p, '適性階級', (boxer.fitClasses || []).map((k) => classLabel(config, k)).join('・'), 'created-fact-class'));
    // 成長型は伏せる（プロテストでわかる）。view.boxer.growthTypeLabel は判明するまで null
    facts.appendChild(fact(p, '成長型', boxer.growthTypeLabel || '？（プロテストでわかる）', 'created-fact-growth'));
    card.appendChild(facts);
    page.appendChild(card);

    // ---- 能力 ----
    const abBox = p.el('div', 'created-abilities');
    const abHead = p.el('div', 'created-sub');
    const abTitle = p.el('span', 'created-sub-title', '能力');
    abTitle.setAttribute('data-label', '');
    abHead.appendChild(abTitle);
    const total = p.el('span', 'created-total');
    const totalLabel = p.el('span', 'created-total-label', '総合');
    totalLabel.setAttribute('data-label', '');
    total.appendChild(totalLabel);
    total.appendChild(p.el('span', 'created-total-value', view.total));
    total.appendChild(p.el('span', 'rank rank-' + String(view.totalRank).toLowerCase(), view.totalRank));
    abHead.appendChild(total);
    abBox.appendChild(abHead);

    const list = p.el('ul', 'created-ability-list');
    (view.abilities || []).forEach((a) => {
      const li = p.el('li', 'created-ability');
      li.setAttribute('data-ability', a.key);
      const l = p.el('span', 'created-ability-label', a.label);
      l.setAttribute('data-label', '');
      l.setAttribute('data-nowrap', '');
      li.appendChild(l);
      li.appendChild(p.el('span', 'created-ability-value', a.value));
      li.appendChild(p.el('span', 'rank rank-' + String(a.rank).toLowerCase(), a.rank));
      list.appendChild(li);
    });
    abBox.appendChild(list);
    page.appendChild(abBox);

    // ---- 特殊能力 ----
    const perkBox = p.el('div', 'created-perks');
    const perkHead = p.el('div', 'created-sub');
    const perkTitle = p.el('span', 'created-sub-title', '特殊能力');
    perkTitle.setAttribute('data-label', '');
    perkHead.appendChild(perkTitle);
    perkBox.appendChild(perkHead);
    const perks = view.perks || [];
    if (!perks.length) {
      perkBox.appendChild(p.el('p', 'created-none', 'なし'));
    } else {
      const ul = p.el('ul', 'created-perk-list');
      perks.forEach((perk) => {
        const li = p.el('li', 'created-perk created-perk-' + perk.kind);
        li.setAttribute('data-kind', perk.kind);
        li.setAttribute('data-perk', perk.key);
        const head = p.el('div', 'created-perk-head');
        const kind = p.el('span', 'created-perk-kind', KIND_LABELS[perk.kind] || perk.kind);
        kind.setAttribute('data-label', '');
        kind.setAttribute('data-nowrap', '');
        head.appendChild(kind);
        const pl = p.el('span', 'created-perk-name', perk.label);
        pl.setAttribute('data-label', '');
        pl.setAttribute('data-nowrap', '');
        head.appendChild(pl);
        li.appendChild(head);
        const note = perkNote(config, perk);
        if (note) li.appendChild(p.el('p', 'created-perk-note', note));
        ul.appendChild(li);
      });
      perkBox.appendChild(ul);
    }
    page.appendChild(perkBox);

    // ---- 次へ（主ボタン。いちばん下） ----
    const menu = p.el('div', 'created-menu');
    menu.appendChild(p.button('次へ', { action: 'next', cls: 'btn-primary', primary: true, onClick: () => game.act({ type: 'next' }) }));
    page.appendChild(menu);

    root.appendChild(page);
  }

  const kinds = (view) => view.perks.map((x) => x.kind).join(',');

  ui.registerScreen('created', {
    render,
    // 見本の作り方（src/ui/presets.js）。どれも通常モードで、選手作成の「決定」の直後（局面 created）。
    // 天才型は通常モードで約2%（config.modes の geniusRate）なので、シードを探して決めた（T-204）
    base: {
      // 特殊能力のない選手
      seed: 1,
      mode: 'normal',
      steps: [{ type: 'createBoxer', style: 'fighter' }],
      expect: (view) => (!view.boxer.genius && view.perks.length === 0 ? true : '特殊能力がある（' + kinds(view) + '）か天才型'),
    },
    presets: {
      // 天才型。レアの特殊能力1つ
      genius: {
        seed: 34,
        mode: 'normal',
        steps: [{ type: 'createBoxer', style: 'fighter' }],
        expect: (view) => (view.boxer.genius && kinds(view) === 'rare' ? true : '天才型でレア1つではない（' + kinds(view) + '）'),
      },
      // 8文字の名前で、通常の特殊能力とマイナス能力を両方持つ
      perks: {
        seed: 14,
        mode: 'normal',
        longName: true,
        steps: [{ type: 'createBoxer', style: 'boxer' }],
        expect: (view) => (!view.boxer.genius && kinds(view) === 'talent,minus' ? true : '才能とマイナスの2つではない（' + kinds(view) + '）'),
      },
    },
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
