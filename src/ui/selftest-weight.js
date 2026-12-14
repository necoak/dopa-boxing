'use strict';
// 階級選択の画面だけの自己テスト（T-205）。検査用の1枚（dist/index.test.html）にだけ入る。
// 全画面に共通の項目は src/ui/selftest.js、登録口は src/ui/testapi.js。
// 正は view（Dopa.ui.game.current() の data.view）と config。画面がそれをそのまま出しているかを見る。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  function text(node) {
    return node ? (node.textContent || '').replace(/\s+/g, ' ').trim() : '';
  }

  function viewOf() {
    const data = ui.game.current();
    return data && data.view && data.view.phase === 'weightClass' ? data.view : null;
  }

  function cardsOf(root) {
    return Array.prototype.slice.call(root.querySelectorAll('[data-weight]'));
  }

  // カードは view.choices の順（軽い順）で、階級名と上限体重が出ている。身長とリーチも出ている
  ui.registerSelfTest('階級選択：カードが view の順で、階級名と上限体重、身長とリーチ', function (ctx) {
    const view = viewOf();
    if (!view) return '画面の状態が読めません';
    const cards = cardsOf(ctx.root);
    if (cards.length !== view.choices.length) return 'カードが ' + cards.length + '枚（view は ' + view.choices.length + '枚）';
    for (let i = 0; i < cards.length; i++) {
      const c = view.choices[i];
      if (cards[i].getAttribute('data-weight') !== c.key) return (i + 1) + '枚目が ' + cards[i].getAttribute('data-weight') + '（view は ' + c.key + '）';
      if (text(cards[i].querySelector('.wc-label')) !== c.label) return c.key + ' の階級名が違います';
      if (text(cards[i].querySelector('[data-kg]')) !== c.limitKg + 'kg') return c.label + ' の上限体重が違います';
      if (cards[i].tagName !== 'BUTTON') return c.label + ' が押せるボタンではありません';
    }
    for (let i = 1; i < cards.length; i++) {
      if (cards[i].getBoundingClientRect().top < cards[i - 1].getBoundingClientRect().bottom - 1) return 'カードが上から順に並んでいません';
    }
    if (text(ctx.root.querySelector('[data-height]')) !== view.boxer.height + 'cm') return '身長が違います';
    if (text(ctx.root.querySelector('[data-reach]')) !== view.boxer.reach + 'cm') return 'リーチが違います';
    return { ok: true, detail: view.choices.map((c) => c.label).join('・') };
  }, { screen: 'weight' });

  // 3つの違いのバー：値が view のとおりで、全階級の中の大きさの順にバーが長い（見比べられる）
  ui.registerSelfTest('階級選択：国内の層・世界の壁・KOのバーが、値の大きさの順に長い', function (ctx) {
    const view = viewOf();
    if (!view) return '画面の状態が読めません';
    // 列の名前と順は config.weightClassTraits
    const meters = Dopa.config.weightClassTraits;
    const order = Array.prototype.map.call(ctx.root.querySelectorAll('[data-column]'), (n) => n.getAttribute('data-column'));
    if (order.join(',') !== meters.map((m) => m.key).join(',')) return '列の並びが ' + order.join(',') + '（config.weightClassTraits は ' + meters.map((m) => m.key).join(',') + '）';
    for (const m of meters) {
      const heads = ctx.root.querySelectorAll('[data-column="' + m.key + '"]');
      if (heads.length !== 1 || text(heads[0]) !== m.label) return '列の見出し「' + m.label + '」がありません';
      const rows = [];
      for (const c of view.choices) {
        const node = ctx.root.querySelector('[data-weight="' + c.key + '"] [data-meter="' + m.key + '"]');
        if (!node) return c.label + ' の「' + m.label + '」のバーがありません';
        if (Number(node.getAttribute('data-value')) !== c[m.key]) return c.label + ' の「' + m.label + '」の値が view と違います';
        const fill = node.querySelector('.wc-fill').getBoundingClientRect();
        const head = heads[0].getBoundingClientRect();
        const box = node.getBoundingClientRect();
        if (Math.abs(box.left + box.width / 2 - (head.left + head.width / 2)) > 2) return c.label + ' の「' + m.label + '」が列の見出しの真下にありません';
        rows.push({ value: c[m.key], width: fill.width, label: c.label });
      }
      for (const a of rows) {
        for (const b of rows) {
          if (a.value > b.value && !(a.width > b.width)) return m.label + '：' + a.label + '（' + a.value + '）のバーが ' + b.label + '（' + b.value + '）より長くありません';
          if (a.value === b.value && Math.abs(a.width - b.width) > 0.5) return m.label + '：同じ値のバーの長さが違います';
        }
      }
    }
    for (const c of view.choices) {
      const ko = ctx.root.querySelector('[data-weight="' + c.key + '"] [data-meter="koRate"] .wc-meter-value');
      if (text(ko) !== ui.weightCard.koText(c.koRate) || parseFloat(text(ko)) !== c.koRate) return c.label + ' のKOの倍率が「' + text(ko) + '」';
    }
    return true;
  }, { screen: 'weight' });

  // 適性の印は適性のカードにだけ。適性でないカードには減量・増量の札と、ずれのペナルティ
  ui.registerSelfTest('階級選択：適性の印と、適性でない階級のずれのペナルティ', function (ctx) {
    const view = viewOf();
    if (!view) return '画面の状態が読めません';
    const seen = [];
    for (const c of view.choices) {
      const card = ctx.root.querySelector('[data-weight="' + c.key + '"]');
      const tag = card.querySelector('[data-tag]');
      const penalty = card.querySelector('[data-penalty]');
      if (c.fit) {
        if (!card.hasAttribute('data-fit') || !card.querySelector('[data-fit-mark]') || text(tag) !== '適性') return c.label + ' に適性の印がありません';
        if (penalty) return '適性の ' + c.label + ' にペナルティが出ています';
        seen.push(c.label + '：適性');
        continue;
      }
      if (card.hasAttribute('data-fit') || card.querySelector('[data-fit-mark]')) return '適性でない ' + c.label + ' に適性の印があります';
      const want = c.diff < 0 ? '減量' : '増量';
      if (text(tag) !== want) return c.label + ' の札が「' + text(tag) + '」（狙いは「' + want + '」）';
      if (!penalty || text(penalty) !== ui.weightCard.penaltyText(Dopa.config, c)) return c.label + ' のペナルティが「' + text(penalty) + '」';
      // 項目の言葉は config.classShift.penaltyLabels（効いている項目だけ、並びのまま）か noPenaltyLabel（T-308）
      const on = Dopa.config.classShift.penaltyLabels.filter((it) => (it.withRate ? c.penalty[it.key] !== 1 : c.penalty[it.key] > 0));
      if (!on.length ? text(penalty) !== Dopa.config.classShift.noPenaltyLabel : on.some((it) => text(penalty).indexOf(it.label) < 0)) return c.label + ' のペナルティ「' + text(penalty) + '」が config.classShift.penaltyLabels の言葉と違います';
      if (c.diff < 0 && c.penalty.staminaToughnessRate !== 1 && text(penalty).indexOf(String(c.penalty.staminaToughnessRate)) < 0) return c.label + ' のペナルティに倍率がありません';
      if (c.diff > 0 && c.penalty.powerRate !== 1 && text(penalty).indexOf(String(c.penalty.powerRate)) < 0) return c.label + ' のペナルティに倍率がありません';
      seen.push(c.label + '：' + text(penalty));
    }
    if (ctx.root.querySelectorAll('[data-fit]').length !== view.choices.filter((c) => c.fit).length) return '適性の印の数が違います';
    return { ok: true, detail: seen.join(' / ') };
  }, { screen: 'weight' });

  // 主ボタンは適性のカード（2つあるときは軽いほう）。「戻る」は上の行
  ui.registerSelfTest('階級選択：主ボタンは適性のうち軽いほう、戻るは上の行', function (ctx) {
    const view = viewOf();
    if (!view) return '画面の状態が読めません';
    const primary = ctx.root.querySelectorAll('[data-primary]');
    if (primary.length !== 1) return '主ボタンが ' + primary.length + '個';
    const want = view.choices.filter((c) => c.fit)[0];
    if (!want || primary[0].getAttribute('data-weight') !== want.key) return '主ボタンが ' + primary[0].getAttribute('data-weight') + '（狙いは ' + (want && want.key) + '）';
    const back = ctx.root.querySelector('button[data-action="back"]');
    if (!back) return '「戻る」がありません';
    if (back.hasAttribute('data-primary')) return '「戻る」が主ボタンになっています';
    if (back.getBoundingClientRect().bottom > cardsOf(ctx.root)[0].getBoundingClientRect().top + 1) return '「戻る」がカードより上にありません';
    if (ctx.root.querySelector('[data-confirm]')) return '2回押しのボタンがあります（階級選択は取り返せる）';
    return { ok: true, detail: '主ボタンは ' + want.label };
  }, { screen: 'weight' });

  // 「前回」の印（T-309）：data.last があるときだけ、前回の階級のカード1枚に印（選べない階級には付けない）。主ボタンは適性の
  // 軽いほうのまま（印で主ボタンを動かさない）。札はほかのカード・列の見出し・カードの中の文字に重ならない。見本 last では印が1枚
  ui.registerSelfTest('階級選択：「前回」の印は前回の階級のカードだけ（選んだ状態にしない）', function (ctx) {
    const data = ui.game.current();
    const view = viewOf();
    if (!view || !data) return '画面の状態が読めません';
    const last = data.last || null;
    const want = [];
    if (last) for (const c of view.choices) if (c.key === last.weightClass && ui.game.find(data, (a) => a.type === 'chooseWeightClass' && a.weightClass === c.key)) want.push(c.key);
    if ((ctx.params && ctx.params.preset) === 'last' && want.length !== 1) return '見本 last なのに印を付ける階級が ' + want.length + '枚';
    if ((ctx.params && ctx.params.preset) !== 'last' && last) return '見本 last でないのに data.last があります';
    const cards = cardsOf(ctx.root);
    const others = Array.prototype.slice.call(ctx.root.querySelectorAll('[data-column], [data-height], [data-reach]'));
    const bad = ui.lastMarkProblems(cards, (n) => n.getAttribute('data-weight'), want, others);
    const primary = ctx.root.querySelector('[data-primary]');
    const fit = view.choices.filter((c) => c.fit && ui.game.find(data, (a) => a.type === 'chooseWeightClass' && a.weightClass === c.key))[0];
    if (fit && (!primary || primary.getAttribute('data-weight') !== fit.key)) bad.push('主ボタンが適性の軽いほうではありません');
    return bad.length ? bad.join(' / ') : { ok: true, detail: want.length ? '印 ' + want.join(',') : '印なし（data.last なし）' };
  }, { screen: 'weight' });
})(typeof globalThis !== 'undefined' ? globalThis : this);
