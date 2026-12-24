'use strict';
// 階級選択の画面（企画書5節・17節「画面一覧」の階級選択。T-205）。
// 身長とリーチ、選べる階級のカード（view.choices の順＝軽い順）。カードには階級名と上限体重、
// 階級ごとの3つの違い（国内の層・世界の壁・KOの出やすさ）を、列をそろえたバーで見比べられる形で出す。
// 適性の階級には「適性」の印。適性でない階級には「減量」「増量」の札と、ずれのペナルティ（何に何倍効くか）。
// - 主ボタンは適性階級のカード（2つあるときは軽いほう）。カードを押すと chooseWeightClass をかけて次の局面（先輩選択）へ
// - 「戻る」は画面の上の行で、back をかけて選手作成（抽選の結果）へ
// - 「前回と同じ設定で」で始めたゲーム（data.last。T-309）では、前回の階級のカードに「前回」の印（data-last と、カードの上の縁に
//   重ねた札）。印を付けるカードは Dopa.ui.game.lastMarks(data) が決める（選べない階級には付けない）。選ぶのはプレイヤー
//   （印のカードを主ボタンにも、選んだ状態にもしない）。札はカードの外側の余白（カードの間の隙間と上の余白）に置くので、
//   カードの高さと並びは変わらない
//
// 状態（data）：src/ui/game.js の { state, view, actions, events }。見本は src/ui/presets.js の表から作る。
// 出す値は view.choices と config から取る（画面で計算し直さない）。3つの違いの列の名前と順は config.weightClassTraits
// （key は view.choices の項目名。T-221。D-059）。バーの長さは、その値を config.weightClasses の
// 全階級の最小〜最大の中に置いた位置（見比べるための目盛り。ゲームの数値ではない）。
//
// カードの中身（階級名・札・バー・ペナルティ）は、階級の変更の画面（screen-classchange.js）でも使うので、
// Dopa.ui.weightCard に置く（このファイルが先に読まれる。src/ui/order.json）。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  // 倍率の書き方（0.9 → 「×0.9」。小数の誤差を見せない）
  function times(rate) {
    return '×' + String(Number(rate.toFixed(2)));
  }

  // KOの出やすさの倍率の書き方（1 → 「1.0倍」、0.9 → 「0.9倍」。企画書5節の表の書き方）
  function koText(rate) {
    const n = Number(rate.toFixed(2));
    return (Number.isInteger(n) ? n.toFixed(1) : String(n)) + '倍';
  }

  // その値の、全階級の中での位置（0〜1）。全階級が同じ値なら 1
  function position(config, key, value) {
    const values = config.weightClasses.map((c) => c[key]);
    const min = Math.min.apply(null, values);
    const max = Math.max.apply(null, values);
    return max > min ? (value - min) / (max - min) : 1;
  }

  // ずれの札（適性・減量・増量）
  function tagOf(choice) {
    if (choice.fit) return { kind: 'fit', text: '適性' };
    return choice.diff < 0 ? { kind: 'down', text: '減量' } : { kind: 'up', text: '増量' };
  }

  // ずれのペナルティの文（view.choices の penalty をそのまま言葉にする）。適性なら空。
  // 項目の言葉と並びは config.classShift.penaltyLabels、どれも効いていないときは noPenaltyLabel（docs/api.md 7節 E30。T-308）。
  // 画面に残すのは見せ方だけ：withRate の項目は値が 1 でないときに「label×値」、ほかは値が 0 より大きいときに label だけ。「・」でつなぐ
  function penaltyText(config, choice) {
    if (choice.fit) return '';
    const p = choice.penalty;
    const parts = [];
    for (const item of config.classShift.penaltyLabels) {
      const v = p[item.key];
      if (item.withRate) {
        if (v !== 1) parts.push(item.label + times(v));
      } else if (v > 0) parts.push(item.label);
    }
    return parts.length ? parts.join('・') : config.classShift.noPenaltyLabel;
  }

  // 列の見出し（カードのバーと同じ列。名前と順は config.weightClassTraits）
  function columns(config) {
    const el = ui.parts.el;
    const row = el('div', { class: 'wc-columns', 'aria-hidden': 'true' }, [el('span', { class: 'wc-columns-blank' })]);
    for (const m of config.weightClassTraits) row.appendChild(ui.parts.label(m.label, { class: 'wc-column', 'data-column': m.key, 'data-nowrap': '' }));
    return row;
  }

  // カードの中身。opts: { kg: 上限体重を出すか, current: いまの階級か }
  function cardBody(config, choice, opts) {
    const el = ui.parts.el;
    const o = opts || {};
    const tag = tagOf(choice);
    const sub = el('span', { class: 'wc-sub' });
    if (o.current) sub.appendChild(el('span', { class: 'wc-tag wc-tag-current', 'data-current-mark': '', 'data-nowrap': '', text: 'いま' }));
    sub.appendChild(el('span', Object.assign({ class: 'wc-tag wc-tag-' + tag.kind, 'data-tag': tag.kind, 'data-nowrap': '', text: tag.text }, choice.fit ? { 'data-fit-mark': '' } : {})));
    if (o.kg) sub.appendChild(el('span', { class: 'wc-kg', 'data-kg': '', 'data-nowrap': '', text: choice.limitKg + 'kg' }));

    const nodes = [
      el('span', { class: 'wc-name' }, [ui.parts.label(choice.label, { class: 'wc-label', 'data-nowrap': '' }), sub]),
    ];
    for (const m of config.weightClassTraits) {
      const value = choice[m.key];
      const meter = el('span', { class: 'wc-meter', 'data-meter': m.key, 'data-value': String(value), style: '--f:' + position(config, m.key, value) }, [
        el('span', { class: 'wc-bar' }, [el('span', { class: 'wc-fill' })]),
      ]);
      if (m.key === 'koRate') meter.appendChild(el('span', { class: 'wc-meter-value', 'data-nowrap': '', text: koText(value) }));
      nodes.push(meter);
    }
    const penalty = penaltyText(config, choice);
    // ペナルティの文は parts.phrases の行を詰める形（T-506c。WebKit で語の途中で折らない。classchange のカードも同じ部品）
    if (penalty) nodes.push(el('span', { class: 'wc-penalty', 'data-penalty': '' }, [ui.parts.phrases(penalty, { class: 'phrases-fill' })]));
    return nodes;
  }

  ui.weightCard = { columns: columns, body: cardBody, penaltyText: penaltyText, koText: koText, position: position };

  function render(root, data, ctx) {
    const el = ui.parts.el;
    const label = ui.parts.label;
    const game = ui.game;
    const config = ctx.config;
    const view = data.view;
    const boxer = view.boxer;

    const back = game.find(data, (a) => a.type === 'back');
    const head = ui.parts.header('階級を選ぶ', back ? () => game.act(data, back) : null);

    const fact = (name, value, attrs) =>
      el('span', { class: 'weight-fact' }, [label(name, { class: 'weight-fact-name', 'data-nowrap': '' }), el('span', Object.assign({ class: 'weight-fact-value', 'data-nowrap': '', text: value }, attrs))]);
    const facts = el('div', { class: 'weight-facts' }, [fact('身長', boxer.height + 'cm', { 'data-height': '' }), fact('リーチ', boxer.reach + 'cm', { 'data-reach': '' })]);

    // 出せる操作（actions）にある階級だけ。主ボタンは適性のうち最初（軽い順なので軽いほう）
    const choices = view.choices.filter((c) => game.find(data, (a) => a.type === 'chooseWeightClass' && a.weightClass === c.key));
    const primary = choices.filter((c) => c.fit)[0] || null;
    // 「前回」の印（T-309）。data.last のないゲームと見本では空
    const marks = game.lastMarks(data);

    const list = el('div', { class: 'wc-list' }, [columns(config)]);
    for (const c of choices) {
      const action = game.find(data, (a) => a.type === 'chooseWeightClass' && a.weightClass === c.key);
      const attrs = { type: 'button', class: 'wc-card' + (c.fit ? ' wc-card-fit' : '') + (c === primary ? ' wc-card-primary' : ''), 'data-weight': c.key, 'data-diff': String(c.diff) };
      if (c.fit) attrs['data-fit'] = '';
      if (c === primary) attrs['data-primary'] = '';
      const marked = marks.indexOf(c.key) >= 0;
      if (marked) {
        attrs['data-last'] = '';
        attrs.class += ' wc-card-last';
      }
      const body = cardBody(config, c, { kg: true });
      if (marked) body.push(el('span', { class: 'last-mark wc-last-mark', 'data-last-mark': '', 'data-nowrap': '', text: '前回' }));
      const card = el('button', attrs, body);
      card.addEventListener('click', () => game.act(data, action));
      list.appendChild(card);
    }

    // バーの読み方は parts.phrases の行を詰める形（T-506c。WebKit の「世界の壁｜が高く」「世界｜の壁が」を作らない。D-174 (3)）
    const legend = el('p', { class: 'weight-legend', 'data-legend': '' }, [ui.parts.phrases('バーが長いほど、国内の層が厚く、世界の壁が高く、KOが出やすい', { class: 'phrases-fill' })]);

    // 身長とリーチ・カード・バーの読み方は、親指の届く下寄せにまとめる（モード選択と同じ）
    root.appendChild(el('div', { class: 'weight' }, [head, el('div', { class: 'weight-body' }, [facts, list, legend])]));
  }

  ui.addScreen('weight', {
    data: ui.presets.defaultFor('weight'),
    presets: ui.presets.forScreen('weight'),
    render: render,
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
