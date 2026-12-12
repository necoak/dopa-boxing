'use strict';
// 階級の変更の画面（企画書5節「階級の変更」・12節「防衛と、王座を獲ったあとの選択」。T-205）。プレイ中の画面
// （360×560 でも1画面に収める）。
// どんなときの変更か（プロ転向・昇格・王座の返上）、変えた期の練習の伸びの倍率（config.classShift.changeTrainingRate）、
// 変えられる残りの回数、選べる階級のカード（階級選択と同じ中身。Dopa.ui.weightCard）、「変えない」（主ボタン、いちばん下）。
// - いまの階級のカードには「いま」の印を付け、押せない（押せるのは、いまと違う階級だけ）
// - いまと違う階級を押すと chooseWeightClass をかけて変わる。王座の返上を伴うとき（view.current.at が titleVacate）だけ
//   2回押し（data-confirm）。1回目でそのカードに data-armed を立てて注意の文を「もう一度押すと…」に替え、2回目でかける
// - 「変えない」は cancel をかける（何も失わない）
//
// 状態（data）：src/ui/game.js の { state, view, actions, events }。見本は src/ui/presets.js の表から作る。
// 出す値は view と config から取る。残りの回数は config.classShift.maxChanges から view.career.classChanges を引いたもの。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  function findKey(list, key) {
    for (const x of list || []) if (x.key === key) return x;
    return null;
  }

  // どんなときの変更か（view.current.at）
  function reasonText(config, view) {
    const at = view.current && view.current.at;
    if (at === 'proDebut') return 'プロ転向のときは、階級を変えられます';
    if (at === 'promote') {
      const cls = findKey(config.career.classes, view.current.to);
      return (cls ? cls.label + 'に' : '') + '昇格したので、階級を変えられます';
    }
    if (at === 'titleVacate') return '階級を変えると、' + (view.career.titleLabel || '王座') + 'を返上します。変えなければ、王座はそのままです';
    return '階級を変えられます';
  }

  function render(root, data, ctx) {
    const el = ui.parts.el;
    const label = ui.parts.label;
    const game = ui.game;
    const config = ctx.config;
    const view = data.view;
    const vacate = !!(view.current && view.current.at === 'titleVacate');
    const currentKey = view.boxer.weightClass;

    const head = ui.parts.header('階級の変更', null);

    const reason = el('p', { class: 'cc-reason' + (vacate ? ' cc-reason-vacate' : ''), 'data-reason': '', text: reasonText(config, view) });

    const remaining = config.classShift.maxChanges - view.career.classChanges;
    const fact = (name, value, attrs) =>
      el('span', { class: 'cc-fact' }, [label(name, { class: 'cc-fact-name', 'data-nowrap': '' }), el('span', Object.assign({ class: 'cc-fact-value', 'data-nowrap': '', text: value }, attrs))]);
    const facts = el('div', { class: 'cc-facts' }, [
      fact('変えた期の練習', '×' + String(config.classShift.changeTrainingRate), { 'data-training-rate': '' }),
      fact('変えられる残り', remaining + '回', { 'data-remaining': '' }),
    ]);

    // 出せる操作（actions）にある階級だけ。いまの階級は押せないカード（div）にする
    const choices = view.choices.filter((c) => game.find(data, (a) => a.type === 'chooseWeightClass' && a.weightClass === c.key));
    const list = el('div', { class: 'wc-list cc-list' }, [ui.weightCard.columns()]);
    const armedText = (choice) => 'もう一度押すと、' + choice.label + 'に変えて' + (view.career.titleLabel || '王座') + 'を返上します';
    const cards = [];
    for (const c of choices) {
      const current = c.key === currentKey;
      const cls = 'wc-card' + (c.fit ? ' wc-card-fit' : '') + (current ? ' wc-card-current' : '');
      const attrs = { class: cls, 'data-weight': c.key, 'data-diff': String(c.diff) };
      if (c.fit) attrs['data-fit'] = '';
      const body = ui.weightCard.body(config, c, { kg: false, current: current });
      if (current) {
        attrs['data-current'] = '';
        list.appendChild(el('div', attrs, body));
        continue;
      }
      attrs.type = 'button';
      if (vacate) attrs['data-confirm'] = '';
      const card = el('button', attrs, body);
      const action = game.find(data, (a) => a.type === 'chooseWeightClass' && a.weightClass === c.key);
      card.addEventListener('click', () => {
        if (!vacate || card.hasAttribute('data-armed')) {
          game.act(data, action);
          return;
        }
        // 2回押しの1回目：このカードだけを構えた状態にし、注意の文を替える（画面の高さは変えない）
        for (const other of cards) other.removeAttribute('data-armed');
        card.setAttribute('data-armed', '');
        reason.textContent = armedText(c);
        reason.setAttribute('data-armed-text', '');
      });
      cards.push(card);
      list.appendChild(card);
    }

    const cancel = game.find(data, (a) => a.type === 'cancel');
    const keep = el('button', { type: 'button', class: 'cc-keep', 'data-primary': '', 'data-action': 'cancel' }, [el('span', { 'data-nowrap': '', text: '変えない' })]);
    keep.addEventListener('click', () => {
      if (cancel) game.act(data, cancel);
    });

    root.appendChild(el('div', { class: 'cc' + (vacate ? ' cc-is-vacate' : '') }, [head, reason, facts, list, keep]));
  }

  ui.addScreen('classchange', {
    data: ui.presets.defaultFor('classchange'),
    presets: ui.presets.forScreen('classchange'),
    render: render,
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
