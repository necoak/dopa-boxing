'use strict';
// 階級の変更（T-205。企画書5節「階級の変更」、12節「防衛と、王座を獲ったあとの選択」）。phase は classChange。
// プレイ中の画面（360×560 でも1画面に収める）。出るのは、プロ転向のとき・各級の昇格のとき・王座を返上して変えるとき
// （view.current.at が proDebut・promote・titleVacate）。
// - 選べる階級のカード（view.choices の順＝軽い順。カードの部品は screen-weight.js の ui.weightCards）。いまの階級の
//   カードには印を付け、押せないようにする（同じ階級を選ぶのは「変えない」と同じではない〔王座のときに防衛の扱いが違う〕ので、
//   「変えない」は cancel のボタン1つにまとめる）
// - 変えたときの影響：変えた期の練習の倍率（Dopa.config.classShift.changeTrainingRate）と、変えられる残りの回数
//   （Dopa.config.classShift.maxChanges から view.career.classChanges を引いた数。view に残りの回数がないので、ここで引く。
//   エンジンに足してほしいものとして報告した）
// - 王座の返上を伴うとき（view.current.at が titleVacate）だけ、カードを2回押しにする（data-confirm）。1回目で確かめの
//   見た目になり、2回目で決まる。ほかのカードを押すと確かめは移る。カードは「変えない」より上（いちばん下の行に置かない）
// - 「変えない」（cancel）が主ボタンで、いちばん下。何も失わない

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  function lead(view) {
    const cur = view.current || {};
    if (cur.at === 'titleVacate') return '王座を返上して、階級を変えられます';
    if (cur.at === 'promote') return (view.career && view.career.classLabel ? view.career.classLabel + 'への昇格で、' : '昇格で、') + '階級を変えられます';
    return 'プロ転向にあたって、階級を変えられます';
  }

  function infoRow(p, label, value, cls) {
    const row = p.el('div', 'cc-info-row' + (cls ? ' ' + cls : ''));
    const l = p.el('span', 'cc-info-label', label);
    l.setAttribute('data-label', '');
    l.setAttribute('data-nowrap', '');
    row.appendChild(l);
    const v = p.el('span', 'cc-info-value', value);
    row.appendChild(v);
    return row;
  }

  function render(root, ctx) {
    const game = ctx.game;
    if (!game) throw new Error('classchange の画面に進行（ctx.game）がありません');
    const p = ui.parts;
    const config = ctx.config;
    const view = game.view;
    const boxer = view.boxer;
    if (!boxer) throw new Error('classchange の画面に選手（view.boxer）がありません');
    const shift = config.classShift;
    const vacate = !!(view.current && view.current.at === 'titleVacate');

    const page = p.page('classchange');
    page.appendChild(p.head('階級の変更', null));
    page.appendChild(p.el('p', 'cc-lead', lead(view)));

    // 変えたときの影響と、残りの回数
    const info = p.el('div', 'cc-info');
    info.appendChild(infoRow(p, '変えた期', '練習の伸び×' + shift.changeTrainingRate, 'cc-info-rate'));
    const used = view.career ? view.career.classChanges : 0;
    info.appendChild(infoRow(p, '残り', (shift.maxChanges - used) + '回（1プレイで' + shift.maxChanges + '回まで）', 'cc-info-left'));
    page.appendChild(info);

    // 王座の返上の注意
    if (vacate) {
      const warn = p.el('p', 'cc-warn');
      warn.setAttribute('data-warning', 'titleVacate');
      const title = view.career && view.career.titleLabel ? view.career.titleLabel : '王座';
      const strong = p.el('span', 'cc-warn-main', '変えると、' + title + 'を返上します');
      strong.setAttribute('data-nowrap', '');
      warn.appendChild(strong);
      warn.appendChild(p.el('span', 'cc-warn-note', '階級のカードは2回押すと決まります'));
      page.appendChild(warn);
    }

    // カード（軽い順）。いまの階級は印だけで押せない
    const list = p.el('div', 'wcard-list cc-list');
    const cards = [];
    let armed = null;
    function arm(key) {
      armed = key;
      cards.forEach((c) => {
        const on = c.key === key;
        c.node.classList.toggle('wcard-armed', on);
        if (on) c.node.setAttribute('data-armed', '');
        else c.node.removeAttribute('data-armed');
        const hint = c.node.querySelector('.wcard-badge-armed');
        if (on && !hint) {
          const b = p.el('span', 'wcard-badge wcard-badge-armed', 'もう一度押すと決定');
          b.setAttribute('data-label', '');
          b.setAttribute('data-nowrap', '');
          c.node.querySelector('.wcard-badges').appendChild(b);
        } else if (!on && hint) {
          hint.remove();
        }
      });
    }
    (view.choices || []).forEach((c) => {
      const current = c.key === boxer.weightClass;
      const can = game.can({ type: 'chooseWeightClass', weightClass: c.key });
      if (!current && !can) return;
      const node = ui.weightCards.card(c, config, {
        tag: current ? 'div' : 'button',
        current,
        confirm: vacate && !current,
        // 360×560 と幅320に収めるため、3つの違いと上限体重は出さない（階級選択で見比べたもの。階級名・印・ペナルティを出す）
        metrics: false,
        kg: false,
        onClick: current
          ? null
          : () => {
              if (vacate && armed !== c.key) {
                arm(c.key);
                return;
              }
              game.act({ type: 'chooseWeightClass', weightClass: c.key });
            },
      });
      cards.push({ key: c.key, node });
      list.appendChild(node);
    });
    page.appendChild(list);

    // 変えない（主ボタン。いちばん下）
    const menu = p.el('div', 'cc-menu');
    if (game.can({ type: 'cancel' })) {
      menu.appendChild(p.button('変えない', { action: 'cancel', cls: 'btn-primary', primary: true, onClick: () => game.act({ type: 'cancel' }) }));
    }
    page.appendChild(menu);

    root.appendChild(page);
  }

  // 始めるまでの局面（steps）。選手作成 → 適性の軽いほうの階級 → 先輩なし → 候補の先頭のジム
  const START = [
    { type: 'createBoxer', style: 'fighter' },
    { type: 'next' },
    (view) => ({ type: 'chooseWeightClass', weightClass: view.choices.find((c) => c.fit).key }),
    { type: 'chooseSeniors', ids: [] },
    (view) => ({ type: 'chooseGym', gym: view.choices[0].key }),
  ];

  ui.registerScreen('classchange', {
    render,
    // 見本の作り方（src/ui/presets.js）。weight の既定と同じ選手（適性がライト級・ウェルター級。選べる階級が4つ）
    base: {
      // プロ転向のとき（プロテストに受かったあと）
      seed: 1,
      mode: 'normal',
      steps: START,
      until: (view) => view.phase === 'classChange',
      expect: (view) =>
        view.current && view.current.at === 'proDebut' && view.choices.length === 4 && view.career.classChanges === 0
          ? true
          : 'プロ転向で選べる階級4つではない（' + JSON.stringify(view.current) + '・' + view.choices.length + '）',
    },
    presets: {
      // 王座を返上して階級を変えるとき（王座を獲ったあとの選択で「階級を変える」）
      vacate: {
        seed: 1,
        mode: 'normal',
        steps: START,
        until: (view) => view.phase === 'titleChoice',
        then: [{ type: 'titleAction', choice: 'changeClass' }],
        expect: (view) =>
          view.current && view.current.at === 'titleVacate' && view.career.title && view.choices.length === 4
            ? true
            : '王座を返上して変える局面ではない（' + JSON.stringify(view.current) + '）',
      },
    },
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
