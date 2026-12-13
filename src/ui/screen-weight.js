'use strict';
// 階級選択の画面（T-205。企画書5節「階級」「適性からのずれ」、17節「画面一覧」の階級選択）。
// 上の行に「戻る」（抽選の結果へ）。身長・リーチと適性階級。階級のカード（view.choices の順＝軽い順）を縦に並べ、
// カードを押すとその階級に決まって次の局面へ進む（1回押し。階級選択は「戻る」で戻れるので取り返せる）。
//
// - カードの中身：階級名、上限体重（limitKg）、適性の印、3つの違い（国内の層 depth、世界の壁 worldWall、KOの出やすさ koRate）、
//   適性でない階級には、ずれのペナルティ（減量か増量か、何に効くか。view.choices の penalty）
// - 3つの違いは、階級どうしで見比べられるように、同じ列に並べた横棒で出す。棒の長さは、その値が config の7階級の中で
//   どのあたりか（いちばん小さい値で短く、いちばん大きい値で長く）。値そのもの（相手の試合力に足す点数）は出さない（企画書 U9・K9）
// - 主ボタン（data-primary）は適性階級のカード。2つあるときは軽いほう（並びの先の方。完了条件2）
// - ペナルティの倍率は view.choices の penalty の値をそのまま出す（K5）。増量の「相手が強くなる」は点数を出さずに言葉で言う
// - カードの部品（ui.weightCards）は、階級の変更の画面（screen-classchange.js）も使う

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  const TEXT = {
    head: '階級選択',
    height: '身長',
    reach: 'リーチ',
    cm: 'cm',
    kg: 'kg',
    fit: '適性階級',
    lead: 'カードを押すと、その階級に決まります',
    cols: { depth: '国内の層', worldWall: '世界の壁', koRate: 'KO' },
    hints: { depth: '長い＝厚い', worldWall: '長い＝高い', koRate: '長い＝多い' },
    mark: { fit: '適性', down: '減量', up: '増量' },
    penaltyNone: 'ずれのペナルティなし',
    effect: 'の効き',
    times: '×',
    injury: '怪我',
    stronger: '相手が強くなる',
    sep: '・',
    gap: '　',
  };
  ui.weightText = TEXT;

  const COLS = ['depth', 'worldWall', 'koRate'];

  function abilityLabel(config, key) {
    const a = (config.abilities || []).filter((x) => x.key === key)[0];
    return a ? a.label : key;
  }

  // 棒の長さ（0〜1）：config の7階級の中での位置。表示のためだけの並べ替えで、ゲームの判定には使わない
  function ratio(config, field, value) {
    const values = (config.weightClasses || []).map((c) => c[field]).filter((v) => typeof v === 'number');
    if (!values.length) return 0;
    const min = Math.min.apply(null, values);
    const max = Math.max.apply(null, values);
    return max > min ? (value - min) / (max - min) : 1;
  }

  // 倍率の見せ方（表示のためだけに小数2桁で丸める。0.8000000001 のような浮動小数のずれを出さない）
  function fmt(v) {
    return String(Number(v.toFixed(2)));
  }

  // 適性の印の種類：fit / down（減量）/ up（増量）
  function markOf(choice) {
    if (choice.fit) return 'fit';
    return choice.diff < 0 ? 'down' : 'up';
  }

  // ずれのペナルティの1行（view.choices の penalty から）。何も下がらなければ「ペナルティなし」
  function penaltyText(config, choice) {
    const p = choice.penalty || {};
    const parts = [];
    if (typeof p.staminaToughnessRate === 'number' && p.staminaToughnessRate !== 1) {
      parts.push(abilityLabel(config, 'stamina') + TEXT.sep + abilityLabel(config, 'toughness') + TEXT.effect + TEXT.times + fmt(p.staminaToughnessRate));
    }
    if (typeof p.injuryRate === 'number' && p.injuryRate !== 1) parts.push(TEXT.injury + TEXT.times + fmt(p.injuryRate));
    if (typeof p.powerRate === 'number' && p.powerRate !== 1) parts.push(abilityLabel(config, 'power') + TEXT.effect + TEXT.times + fmt(p.powerRate));
    if (typeof p.opponentBonus === 'number' && p.opponentBonus > 0) parts.push(TEXT.stronger);
    return parts.length ? parts.join(TEXT.gap) : TEXT.penaltyNone;
  }

  // 3つの違いの列見出しと、その下に棒の読み方（カードの棒の列とそろえる）
  function legend(P) {
    const box = P.el('div', 'wc-legend wc-cols');
    COLS.forEach((k) => {
      const col = P.el('span', 'wc-col');
      const c = P.el('span', 'wc-col-head', TEXT.cols[k]);
      c.setAttribute('data-label', '');
      c.setAttribute('data-nowrap', '');
      col.appendChild(c);
      const how = P.el('span', 'wc-col-hint', TEXT.hints[k]);
      how.setAttribute('data-nowrap', '');
      col.appendChild(how);
      box.appendChild(col);
    });
    return box;
  }

  // カードの中身を node に足す。opts.compact なら3つの違いの棒を出さない（階級の変更の画面）。
  // opts.current なら「いまの階級」の札を出す。戻り値はペナルティの1行（2回押しの文字の差し替えに使う）
  function fillCard(P, config, node, choice, opts) {
    const o = opts || {};
    node.setAttribute('data-class', choice.key);
    const top = P.el('span', 'wc-top');
    const name = P.el('span', 'wc-name', choice.label);
    name.setAttribute('data-label', '');
    name.setAttribute('data-nowrap', '');
    top.appendChild(name);
    const limit = P.el('span', 'wc-limit', choice.limitKg + TEXT.kg);
    limit.setAttribute('data-limit', '');
    limit.setAttribute('data-nowrap', '');
    top.appendChild(limit);
    top.appendChild(P.el('span', 'wc-top-fill'));
    if (o.current) {
      const cur = P.el('span', 'wc-mark mark-current', o.current);
      cur.setAttribute('data-label', '');
      cur.setAttribute('data-nowrap', '');
      cur.setAttribute('data-current-mark', '');
      top.appendChild(cur);
    }
    const kind = markOf(choice);
    const mark = P.el('span', 'wc-mark mark-' + kind, TEXT.mark[kind]);
    mark.setAttribute('data-label', '');
    mark.setAttribute('data-nowrap', '');
    mark.setAttribute('data-mark', kind);
    top.appendChild(mark);
    node.appendChild(top);

    if (!o.compact) {
      const cols = P.el('span', 'wc-cols');
      COLS.forEach((k) => {
        const bar = P.el('span', 'wc-bar');
        bar.setAttribute('data-bar', k);
        bar.setAttribute('aria-label', TEXT.cols[k]);
        bar.style.setProperty('--r', String(ratio(config, k, choice[k])));
        bar.appendChild(P.el('span', 'wc-bar-fill'));
        cols.appendChild(bar);
      });
      node.appendChild(cols);
    }

    const pen = P.el('span', 'wc-penalty' + (choice.fit ? ' is-fit' : ''), penaltyText(config, choice));
    pen.setAttribute('data-penalty', '');
    pen.setAttribute('data-label', '');
    pen.setAttribute('data-nowrap', '');
    node.appendChild(pen);
    return pen;
  }

  ui.weightCards = { TEXT, legend, fillCard, penaltyText, markOf, fmt };

  function render(root, ctx) {
    const P = ui.parts;
    const game = ctx.game;
    const config = ctx.config;
    if (!game) throw new Error('進行（Dopa.ui.game）が読めていません');
    game.ensure();
    const view = game.view();
    if (view.phase !== 'weightClass') throw new Error('階級選択の局面ではありません: ' + view.phase);
    const choices = (view.choices || []).filter((c) => game.find({ type: 'chooseWeightClass', weightClass: c.key }));
    if (!choices.length) throw new Error('選べる階級がありません');

    const page = P.el('div', 'screen weight');
    page.appendChild(P.topRow(TEXT.head, () => game.back()));

    // 身長・リーチと適性階級
    const facts = P.el('dl', 'weight-facts');
    const fitLabels = (view.boxer.fitClasses || []).map((k) => {
      const c = (config.weightClasses || []).filter((x) => x.key === k)[0];
      return c ? c.label : k;
    });
    [
      [TEXT.height, view.boxer.height + TEXT.cm, 'height'],
      [TEXT.reach, view.boxer.reach + TEXT.cm, 'reach'],
      [TEXT.fit, fitLabels.join(TEXT.sep), 'fit'],
    ].forEach(([k, v, attr]) => {
      const row = P.el('div', 'weight-fact weight-fact-' + attr);
      const dt = P.el('dt', '', k);
      dt.setAttribute('data-label', '');
      dt.setAttribute('data-nowrap', '');
      row.appendChild(dt);
      const dd = P.el('dd', '', v);
      dd.setAttribute('data-' + attr, '');
      dd.setAttribute('data-nowrap', '');
      row.appendChild(dd);
      facts.appendChild(row);
    });
    page.appendChild(facts);

    const lead = P.el('p', 'weight-lead', TEXT.lead);
    lead.setAttribute('data-nowrap', '');
    page.appendChild(lead);

    page.appendChild(legend(P));

    // 階級のカード（軽い順）。主ボタンは適性の階級のうち、いちばん軽いもの
    const primary = choices.filter((c) => c.fit)[0] || null;
    const list = P.el('div', 'wc-list');
    choices.forEach((c) => {
      const isPrimary = c === primary;
      const card = P.button('wc-card weight-card ' + (isPrimary ? 'is-primary' : 'btn-sub') + (c.fit ? ' is-fit' : ''), null, () =>
        game.send({ type: 'chooseWeightClass', weightClass: c.key })
      );
      card.setAttribute('data-action', 'chooseWeightClass');
      if (isPrimary) card.setAttribute('data-primary', '');
      fillCard(P, config, card, c);
      list.appendChild(card);
    });
    page.appendChild(list);

    page.appendChild(P.el('div', 'screen-fill'));
    root.appendChild(page);
  }

  ui.registerScreen('weight', { render, presets: ui.presets ? ui.presets.names('weight') : [] });
})(typeof globalThis !== 'undefined' ? globalThis : this);
