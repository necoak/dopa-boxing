'use strict';
// 選手作成（抽選の結果）の画面（T-204。企画書3節「初期値のガチャと引き直し」、17節「画面一覧」の選手作成）。
// 名前、スタイル、適性階級、止まったガチャのリール9本（体格1、7能力、素質1）、持っている特殊能力の名前と説明、
// 「引き直す（残りN回）」（2回押し。主ボタンのすぐ上の段）、いちばん下に「次へ」（主ボタン）。上の行に「戻る」（入力へ）。
//
// - リールは view.gacha.reels の並び（体格 → 7能力 → 素質）で、3列に左から右、上から下へ並べる（止まる順も同じ。api.md 7節）。
//   体格の目は身長とリーチ、能力の目は数値とランク、素質の目は faces（天才型・特殊能力・マイナス能力・なし）。gold の目は金色。
//   リールが回る動きと止まる順の演出は M4（T-401）。ここでは止まった目だけを出す
// - 成長型は出さない（プロテストまで伏せる。view.boxer.growthType は null）
// - 適性階級は view.boxer.fitClasses を Dopa.config.weightClasses の label で出す
// - 「引き直す」は actions に reroll があるときだけ出す。残りは view.reroll.left。前の結果に戻れないので2回押し（K7、D-063）。
//   使い切ったら、ボタンの代わりに使い切ったことの1行を出す
// - 数は view と config の値をそのまま出す（K5）

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  const TEXT = {
    head: '抽選の結果',
    style: 'スタイル',
    fit: '適性階級',
    physique: '体格',
    talent: '素質',
    cm: 'cm',
    reach: 'リーチ',
    faces: { genius: '天才型', perk: '特殊能力', minus: 'マイナス能力', none: 'なし' },
    kinds: { rare: 'レア', talent: '特殊能力', minus: 'マイナス' },
    reroll: (left) => '引き直す（残り' + left + '回）',
    rerollArmed: 'もう一度押すと引き直す',
    rerollDone: '引き直しは使い切りました',
    next: '次へ',
  };
  ui.createdText = TEXT;

  function classLabel(config, key) {
    const c = (config.weightClasses || []).filter((x) => x.key === key)[0];
    return c ? c.label : key;
  }

  function cell(P, reel, label) {
    const box = P.el('div', 'reel reel-' + reel.kind + (reel.gold ? ' is-gold' : ''));
    box.setAttribute('data-reel', reel.key);
    if (reel.gold) box.setAttribute('data-gold', '');
    const head = P.el('span', 'reel-label', label);
    head.setAttribute('data-label', '');
    head.setAttribute('data-nowrap', '');
    box.appendChild(head);
    return box;
  }

  function physiqueCell(P, reel) {
    const box = cell(P, reel, TEXT.physique);
    const main = P.el('span', 'reel-main');
    main.setAttribute('data-nowrap', '');
    const h = P.el('span', 'reel-value', String(reel.height));
    h.setAttribute('data-height', '');
    main.appendChild(h);
    main.appendChild(P.el('span', 'reel-unit', TEXT.cm));
    box.appendChild(main);
    const sub = P.el('span', 'reel-sub', TEXT.reach + ' ' + reel.reach + TEXT.cm);
    sub.setAttribute('data-reach', '');
    sub.setAttribute('data-label', '');
    sub.setAttribute('data-nowrap', '');
    box.appendChild(sub);
    return box;
  }

  function abilityCell(P, reel) {
    const box = cell(P, reel, reel.label);
    const main = P.el('span', 'reel-main');
    main.setAttribute('data-nowrap', '');
    const v = P.el('span', 'reel-value', String(reel.value));
    v.setAttribute('data-value', '');
    main.appendChild(v);
    const r = P.el('span', 'reel-rank rank-' + reel.rank, reel.rank);
    r.setAttribute('data-rank', '');
    main.appendChild(r);
    box.appendChild(main);
    return box;
  }

  function talentCell(P, reel) {
    const box = cell(P, reel, TEXT.talent);
    const faces = P.el('span', 'reel-faces' + (reel.faces.length > 1 ? ' is-many' : ''));
    reel.faces.forEach((f) => {
      const face = P.el('span', 'reel-face face-' + f, TEXT.faces[f] || f);
      face.setAttribute('data-face', f);
      face.setAttribute('data-nowrap', '');
      faces.appendChild(face);
    });
    box.appendChild(faces);
    return box;
  }

  function perkRow(P, perk) {
    const row = P.el('li', 'created-perk kind-' + perk.kind);
    row.setAttribute('data-perk', perk.key);
    const top = P.el('span', 'created-perk-top');
    const tag = P.el('span', 'created-perk-kind', TEXT.kinds[perk.kind] || '');
    tag.setAttribute('data-label', '');
    tag.setAttribute('data-nowrap', '');
    top.appendChild(tag);
    const name = P.el('span', 'created-perk-name', perk.label);
    name.setAttribute('data-label', '');
    name.setAttribute('data-nowrap', '');
    top.appendChild(name);
    row.appendChild(top);
    if (perk.note) {
      const note = P.el('span', 'created-perk-note', perk.note);
      note.setAttribute('data-nowrap', '');
      row.appendChild(note);
    }
    return row;
  }

  function render(root, ctx) {
    const P = ui.parts;
    const game = ctx.game;
    const config = ctx.config;
    if (!game) throw new Error('進行（Dopa.ui.game）が読めていません');
    game.ensure();
    const view = game.view();
    if (view.phase !== 'created') throw new Error('選手作成（抽選の結果）の局面ではありません: ' + view.phase);
    const reels = view.gacha && Array.isArray(view.gacha.reels) ? view.gacha.reels : [];
    if (!reels.length) throw new Error('ガチャの目（view.gacha.reels）がありません');

    const page = P.el('div', 'screen created');
    page.appendChild(P.topRow(TEXT.head, () => game.back()));

    // 名前・スタイル・適性階級
    const who = P.el('div', 'created-who');
    const name = P.el('p', 'created-name', view.boxer.name);
    name.setAttribute('data-name', '');
    who.appendChild(name);
    const facts = P.el('dl', 'created-facts');
    [
      [TEXT.style, view.boxer.styleLabel, 'style'],
      [TEXT.fit, (view.boxer.fitClasses || []).map((k) => classLabel(config, k)).join('・'), 'fit'],
    ].forEach(([k, v, attr]) => {
      const dt = P.el('dt', '', k);
      dt.setAttribute('data-label', '');
      facts.appendChild(dt);
      const dd = P.el('dd', '', v);
      dd.setAttribute('data-' + attr, '');
      dd.setAttribute('data-nowrap', '');
      facts.appendChild(dd);
    });
    who.appendChild(facts);
    page.appendChild(who);

    // リール9本
    const grid = P.el('div', 'created-reels');
    reels.forEach((reel) => {
      if (reel.kind === 'physique') grid.appendChild(physiqueCell(P, reel));
      else if (reel.kind === 'talent') grid.appendChild(talentCell(P, reel));
      else grid.appendChild(abilityCell(P, reel));
    });
    page.appendChild(grid);

    // 特殊能力（素質の目の perks）
    const talent = reels.filter((r) => r.kind === 'talent')[0];
    const perks = talent && Array.isArray(talent.perks) ? talent.perks : [];
    if (perks.length) {
      const list = P.el('ul', 'created-perks');
      perks.forEach((p) => list.appendChild(perkRow(P, p)));
      page.appendChild(list);
    }

    page.appendChild(P.el('div', 'screen-fill'));

    // 引き直す（主ボタンのすぐ上の段）
    if (game.find({ type: 'reroll' })) {
      const reroll = P.confirmButton('btn-sub created-reroll', TEXT.reroll(view.reroll.left), TEXT.rerollArmed, () => game.send({ type: 'reroll' }));
      reroll.setAttribute('data-action', 'reroll');
      reroll.setAttribute('data-label', '');
      page.appendChild(reroll);
    } else {
      const done = P.el('p', 'created-reroll-done', TEXT.rerollDone);
      done.setAttribute('data-reroll-done', '');
      page.appendChild(done);
    }

    const next = P.button('btn-primary created-next', TEXT.next, () => game.send({ type: 'next' }));
    next.setAttribute('data-primary', '');
    next.setAttribute('data-action', 'next');
    next.setAttribute('data-label', '');
    page.appendChild(next);

    root.appendChild(page);
  }

  ui.registerScreen('created', { render, presets: ui.presets ? ui.presets.names('created') : [] });
})(typeof globalThis !== 'undefined' ? globalThis : this);
