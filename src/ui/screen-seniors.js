'use strict';
// 先輩選択（T-206。企画書11節「先輩（ジムのチームメイト）」、17節「画面一覧」の先輩選択）。phase は seniors。
// 保存した選手のカード一覧。カードに、名前、評価ランク、最高位、戦績（N勝N敗N分 NKO）、特殊能力、相性、
// 相性をかけたあとのボーナス（%）。下に「合計 +N%」と主ボタン。
// - カードを押すと選ばれ、もう一度押すと外れる。選べるかどうかはエンジンに聞く：
//   Dopa.engine.seniorBonus(state, 選んでいる id ＋ その id) が null なら選べない（人数の上限、重なり。docs/api.md 3節 E3）。
//   人数の上限を画面で数えない（Dopa.config.seniors.max は「N人まで選べる」の言葉にだけ使う）
// - 「合計 +N%」は Dopa.engine.seniorBonus(state, ids) の値をそのまま出す（相性と上限 config.seniors.totalCap をかけたあと。
//   上限の計算を画面でしない）。カードごとのボーナスは view.choices の bonus（相性をかけたあと）をそのまま出す
// - 戦績は、このゲームの create に渡した保存した選手の記録（ctx.game.saved。Dopa.save の形）の record を出す
//   （view.choices に戦績がない。docs/api.md への追加の候補として報告に書いた）
// - 選んでいる途中の id は、画面だけが持つ入力の状態（ctx.game.draft.seniors）。主ボタンで chooseSeniors に渡す
// - 主ボタンは画面の下に見えたまま（一覧は中の箱 .scroll だけが縦に動く。企画書17節「縦」の画面）。
//   選んでいなければ「先輩なしで進む」、選んでいれば「先輩N人と進む」。「戻る」は上の行（weight に戻る。エンジンの back）
// - 保存した選手が0人でも出す（飛ばさない。docs/backlog.md M2「PM が決めたこと」の5）
// 選ぶたびに画面を描き直さない（一覧の箱の縦の位置が先頭に戻るので）。カードの印、合計、主ボタンの言葉だけを書き換える。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  // 最高位の言葉。王座は Dopa.config.career.titles の label。王座に届かなかった2つ（ranked・none）は config に言葉がないので、
  // 結果カード（エンジンの view.result の bestTitleLabel）と同じ言葉をここに置く
  const BEST_WORDS = { ranked: '国内ランカー', none: 'ランカーに届かず' };

  // 割合（0〜1）を「N%」の数に。小数1桁まで（末尾の 0 は出さない）。表示の形を整えるだけで、値は計算しない
  function pct(v) {
    return String(Math.round(v * 1000) / 10);
  }

  function find(list, key) {
    return (list || []).find((x) => x.key === key) || null;
  }

  function titleDef(config, key) {
    return find(config.career.titles, key);
  }

  function bestLabel(config, key) {
    const def = titleDef(config, key);
    if (def) return def.label;
    return BEST_WORDS[key] || key;
  }

  // 特殊能力のキー → { label, minus }（config.perks の3つの表から引く）
  function perkInfo(config, key) {
    const groups = [['talents', false], ['rare', false], ['minus', true]];
    for (const g of groups) {
      const def = find(config.perks[g[0]], key);
      if (def) return { label: def.label, minus: g[1] };
    }
    return { label: key, minus: false };
  }

  function recordText(rec) {
    if (!rec) return '—';
    return rec.w + '勝' + rec.l + '敗' + rec.d + '分 ' + rec.ko + 'KO';
  }

  function row(p, label, cls) {
    const r = p.el('span', 'scard-row' + (cls ? ' ' + cls : ''));
    const l = p.el('span', 'scard-label', label);
    l.setAttribute('data-label', '');
    l.setAttribute('data-nowrap', '');
    r.appendChild(l);
    const v = p.el('span', 'scard-value');
    r.appendChild(v);
    return { row: r, value: v };
  }

  // カード1枚（押せる。aria-pressed で選んでいるかを示す）。choice は view.choices の1件、rec は保存した選手の記録
  function card(choice, rec, config, onClick) {
    const p = ui.parts;
    const node = p.button(null, { action: 'senior', onClick });
    node.className = 'btn scard' + (titleDef(config, choice.bestTitle) ? ' scard-champ' : '');
    node.setAttribute('data-senior', choice.id);
    node.setAttribute('aria-pressed', 'false');

    // 1行目：選んだ印、名前、評価ランク
    const top = p.el('span', 'scard-top');
    top.appendChild(p.el('span', 'scard-check'));
    const name = p.el('span', 'scard-name', choice.name);
    name.setAttribute('data-name', 'fit');
    top.appendChild(name);
    const rank = p.el('span', 'scard-rank');
    const rankLabel = p.el('span', 'scard-rank-label', '評価');
    rankLabel.setAttribute('data-label', '');
    rankLabel.setAttribute('data-nowrap', '');
    rank.appendChild(rankLabel);
    const rankValue = p.el('span', 'scard-rank-value', choice.rank);
    rankValue.setAttribute('data-nowrap', '');
    rank.appendChild(rankValue);
    top.appendChild(rank);
    node.appendChild(top);

    // スタイルと階級（相性の手がかり）
    const style = find(config.styles, choice.style);
    const wc = find(config.weightClasses, choice.weightClass);
    const sub = p.el('span', 'scard-sub', (style ? style.label : choice.style) + '・' + (wc ? wc.label : choice.weightClass));
    sub.setAttribute('data-nowrap', '');
    node.appendChild(sub);

    // 最高位（王座は金色。防衛した回数があれば添える）
    const best = row(p, '最高位', 'scard-best');
    const bestText = p.el('span', 'scard-best-value', bestLabel(config, choice.bestTitle) + (choice.defenses > 0 ? '（防衛' + choice.defenses + '）' : ''));
    bestText.setAttribute('data-nowrap', '');
    best.value.appendChild(bestText);
    node.appendChild(best.row);

    // 戦績
    const record = row(p, '戦績', 'scard-record');
    const recText = p.el('span', 'scard-record-value', recordText(rec && rec.record));
    recText.setAttribute('data-nowrap', '');
    record.value.appendChild(recText);
    node.appendChild(record.row);

    // 特殊能力（なければ「なし」。マイナス能力は色で見分ける）
    const perks = row(p, '特殊能力', 'scard-perks');
    if (!choice.perks || !choice.perks.length) {
      perks.value.appendChild(p.el('span', 'scard-perk scard-perk-none', 'なし'));
    } else {
      choice.perks.forEach((key) => {
        const info = perkInfo(config, key);
        const it = p.el('span', 'scard-perk' + (info.minus ? ' scard-perk-minus' : ''), info.label);
        it.setAttribute('data-perk', key);
        it.setAttribute('data-nowrap', '');
        perks.value.appendChild(it);
      });
    }
    node.appendChild(perks.row);

    // 相性（言葉と倍率）と、相性をかけたあとのボーナス
    const aff = row(p, '相性', 'scard-aff');
    const affDef = find(config.seniors.affinity, choice.affinity);
    const affText = p.el('span', 'scard-aff-value', choice.affinityLabel + (affDef ? ' ×' + affDef.rate : ''));
    aff.value.appendChild(affText);
    const bonus = p.el('span', 'scard-bonus', '+' + pct(choice.bonus) + '%');
    bonus.setAttribute('data-nowrap', '');
    aff.row.appendChild(bonus);
    node.appendChild(aff.row);
    return node;
  }

  function render(root, ctx) {
    const game = ctx.game;
    if (!game) throw new Error('seniors の画面に進行（ctx.game）がありません');
    const p = ui.parts;
    const config = ctx.config;
    const view = game.view;
    const choices = view.choices || [];
    const saved = game.saved || [];
    const draft = game.draft;

    // 選んでいる id（画面だけが持つ入力）。エンジンが受け付けない並びになっていたら空から始める
    if (!Array.isArray(draft.seniors) || Dopa.engine.seniorBonus(game.state(), draft.seniors) === null) draft.seniors = [];

    const page = p.page('seniors');
    const back = game.can({ type: 'back' }) ? p.backButton(() => game.act({ type: 'back' })) : null;
    page.appendChild(p.head('先輩選択', back));

    const lead = p.el('p', 'seniors-lead', config.seniors.max + '人まで選べる。練習の伸びにボーナスが付く');
    page.appendChild(lead);

    const cards = [];
    if (!choices.length) {
      const empty = p.el('div', 'seniors-empty');
      const mark = p.el('p', 'seniors-empty-mark', 'まだ先輩がいません');
      mark.setAttribute('data-label', '');
      empty.appendChild(mark);
      empty.appendChild(p.el('p', 'seniors-empty-note', '引退した選手は名鑑に残り、次の選手の先輩に選べます'));
      page.appendChild(empty);
    } else {
      const list = p.el('div', 'seniors-list scroll');
      choices.forEach((c) => {
        const rec = saved.find((s) => s.id === c.id) || null;
        const node = card(c, rec, config, () => toggle(c.id));
        cards.push(node);
        list.appendChild(node);
      });
      page.appendChild(list);
    }

    // 下：合計と主ボタン
    const foot = p.el('div', 'seniors-foot');
    let totalValue = null;
    let countValue = null;
    if (choices.length) {
      const total = p.el('div', 'seniors-total');
      const tl = p.el('span', 'seniors-total-label', '合計');
      tl.setAttribute('data-label', '');
      tl.setAttribute('data-nowrap', '');
      total.appendChild(tl);
      totalValue = p.el('span', 'seniors-total-value');
      totalValue.setAttribute('data-nowrap', '');
      total.appendChild(totalValue);
      countValue = p.el('span', 'seniors-total-note');
      countValue.setAttribute('data-nowrap', '');
      total.appendChild(countValue);
      foot.appendChild(total);
    }
    const primary = p.button('', {
      action: 'seniors',
      cls: 'btn-primary',
      primary: true,
      onClick: () => game.act({ type: 'chooseSeniors', ids: draft.seniors.slice() }),
    });
    foot.appendChild(primary);
    page.appendChild(foot);
    root.appendChild(page);

    // 選んだ印・選べない印・合計・主ボタンの言葉を、いまの選び方に合わせる
    function refresh() {
      const state = game.state();
      const ids = draft.seniors;
      cards.forEach((node) => {
        const id = node.getAttribute('data-senior');
        const on = ids.indexOf(id) >= 0;
        node.setAttribute('aria-pressed', on ? 'true' : 'false');
        node.classList.toggle('scard-on', on);
        const blocked = !on && Dopa.engine.seniorBonus(state, ids.concat([id])) === null;
        if (blocked) node.setAttribute('aria-disabled', 'true');
        else node.removeAttribute('aria-disabled');
        node.classList.toggle('scard-blocked', blocked);
      });
      if (totalValue) {
        const sum = Dopa.engine.seniorBonus(state, ids);
        totalValue.textContent = '+' + pct(sum === null ? 0 : sum) + '%';
        countValue.textContent = ids.length + '/' + config.seniors.max + '人・上限 +' + pct(config.seniors.totalCap) + '%';
      }
      primary.textContent = ids.length ? '先輩' + ids.length + '人と進む' : '先輩なしで進む';
    }

    function toggle(id) {
      const ids = draft.seniors;
      if (ids.indexOf(id) >= 0) {
        draft.seniors = ids.filter((x) => x !== id);
      } else {
        const next = ids.concat([id]);
        // 選べるかはエンジンに聞く（人数の上限・重なり）。選べなければ何もしない
        if (Dopa.engine.seniorBonus(game.state(), next) === null) return;
        draft.seniors = next;
      }
      refresh();
    }

    refresh();
  }

  ui.seniorsView = { pct, bestLabel, perkInfo, recordText };

  // seniors:three の保存した選手の人数（docs/backlog.md T-206 の見本の表。book:some と同じ5人）
  const SOME = 5;

  // 見本の主人公：created・weight の既定と同じ選手（シード1、ファイター）で、適性の軽いほう（ライト級）を選んだところ
  const STEPS = [
    { type: 'createBoxer', style: 'fighter' },
    { type: 'next' },
    (view) => ({ type: 'chooseWeightClass', weightClass: view.choices.find((c) => c.fit).key }),
  ];

  ui.registerScreen('seniors', {
    render,
    // 保存0人（M2 の本物の起動と同じ）。先輩がまだいないことの1行と「先輩なしで進む」
    base: {
      seed: 1,
      mode: 'normal',
      steps: STEPS,
      expect: (view) => (view.choices.length === 0 ? true : '保存した選手が ' + view.choices.length + '人'),
    },
    presets: {
      // 保存5人（王座経験者と王座なしが混ざる）、3人を選んだ（上限に達して、残りの2枚は選べない）
      three: {
        seed: 1,
        mode: 'normal',
        saved: () => ui.samples.saved(SOME),
        steps: STEPS,
        // 選ぶのは1・3・4枚目（国内王座、勇退した国内王座、王座なし）。合計が上限に届かない組み合わせ。2枚目は8文字の名前
        draft: ({ view }) => ({ seniors: [view.choices[0].id, view.choices[2].id, view.choices[3].id] }),
        expect: (view) => (view.choices.length === SOME ? true : '保存した選手が ' + view.choices.length + '人'),
      },
      // 保存20人（上限 config.storage.maxBoxers）、選んでいない。8文字の名前の選手、王座経験者、王座なしを含む
      full: {
        seed: 1,
        mode: 'normal',
        saved: () => ui.samples.saved(),
        steps: STEPS,
        expect: (view) => (view.choices.length === Dopa.config.storage.maxBoxers ? true : '保存した選手が ' + view.choices.length + '人'),
      },
    },
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
