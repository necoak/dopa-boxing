'use strict';
// 階級の変更の画面だけの自己テスト（T-205）。検査用の1枚（dist/index.test.html）にだけ入る。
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
    return data && data.view && data.view.phase === 'classChange' ? data.view : null;
  }

  // いまの階級に印があり、そのカードは押せない。ほかの階級は押せるボタンで、view.choices の順
  ui.registerSelfTest('階級の変更：いまの階級に印、ほかの階級だけが押せる', function (ctx) {
    const view = viewOf();
    if (!view) return '画面の状態が読めません';
    const cards = ctx.root.querySelectorAll('[data-weight]');
    if (cards.length !== view.choices.length) return 'カードが ' + cards.length + '枚（view は ' + view.choices.length + '枚）';
    for (let i = 0; i < cards.length; i++) {
      const c = view.choices[i];
      const card = cards[i];
      if (card.getAttribute('data-weight') !== c.key) return (i + 1) + '枚目が ' + card.getAttribute('data-weight') + '（view は ' + c.key + '）';
      if (text(card.querySelector('.wc-label')) !== c.label) return c.key + ' の階級名が違います';
      const current = c.key === view.boxer.weightClass;
      if (current !== card.hasAttribute('data-current') || current !== !!card.querySelector('[data-current-mark]')) return c.label + ' のいまの階級の印が違います';
      if (current && (card.tagName === 'BUTTON' || card.querySelector('button'))) return 'いまの階級 ' + c.label + ' が押せます';
      if (!current && card.tagName !== 'BUTTON') return c.label + ' が押せるボタンではありません';
      if (c.fit !== card.hasAttribute('data-fit')) return c.label + ' の適性の印が違います';
      if (!c.fit && text(card.querySelector('[data-penalty]')) !== ui.weightCard.penaltyText(Dopa.config, c)) return c.label + ' のペナルティが違います';
    }
    if (ctx.root.querySelectorAll('[data-current]').length !== 1) return 'いまの階級の印が1つではありません';
    return { ok: true, detail: 'いまの階級は ' + view.boxer.weightClassLabel };
  }, { screen: 'classchange' });

  // 変えた期の練習の倍率は config.classShift.changeTrainingRate、残りの回数は view.career.classChangesLeft
  ui.registerSelfTest('階級の変更：変えた期の練習の倍率と、変えられる残りの回数', function (ctx) {
    const view = viewOf();
    if (!view) return '画面の状態が読めません';
    const rate = text(ctx.root.querySelector('[data-training-rate]'));
    if (rate !== '×' + Dopa.config.classShift.changeTrainingRate) return '練習の倍率が「' + rate + '」';
    const left = view.career.classChangesLeft;
    if (typeof left !== 'number' || left < 0) return 'view.career.classChangesLeft が 0 以上の数ではありません（' + left + '）';
    const remaining = text(ctx.root.querySelector('[data-remaining]'));
    if (remaining !== left + '回') return '残りの回数が「' + remaining + '」（狙いは ' + left + '回）';
    return { ok: true, detail: rate + '・残り ' + remaining };
  }, { screen: 'classchange' });

  // 王座の返上を伴うときだけ2回押しで、注意の文に王座の名前。そうでないときは2回押しがない
  ui.registerSelfTest('階級の変更：王座の返上を伴うときだけ2回押しと注意', function (ctx) {
    const view = viewOf();
    if (!view) return '画面の状態が読めません';
    const vacate = view.current && view.current.at === 'titleVacate';
    const buttons = ctx.root.querySelectorAll('button[data-weight]');
    const confirm = ctx.root.querySelectorAll('[data-confirm]');
    const reason = text(ctx.root.querySelector('[data-reason]'));
    if (!reason) return 'どんなときの変更かの文がありません';
    if (vacate) {
      if (confirm.length !== buttons.length || !buttons.length) return '2回押しのカードが ' + confirm.length + '枚（押せるカードは ' + buttons.length + '枚）';
      if (!view.career.titleLabel || reason.indexOf(view.career.titleLabel) < 0 || reason.indexOf('返上') < 0) return '注意の文に王座の返上がありません：「' + reason + '」';
      if (ctx.root.querySelector('[data-armed]')) return '開いたときから構えた状態のカードがあります';
      return { ok: true, detail: reason };
    }
    if (confirm.length) return '王座の返上がないのに2回押しがあります';
    if (reason.indexOf('返上') >= 0) return '王座の返上がないのに返上の文があります';
    return { ok: true, detail: reason };
  }, { screen: 'classchange' });

  // 「変えない」が主ボタンでいちばん下
  ui.registerSelfTest('階級の変更：変えないが主ボタンでいちばん下', function (ctx) {
    const primary = ctx.root.querySelectorAll('[data-primary]');
    if (primary.length !== 1) return '主ボタンが ' + primary.length + '個';
    if (text(primary[0]) !== '変えない' || primary[0].getAttribute('data-action') !== 'cancel') return '主ボタンが「' + text(primary[0]) + '」';
    const top = primary[0].getBoundingClientRect().top;
    const nodes = Array.prototype.slice.call(ctx.root.querySelectorAll('#app *'));
    for (const n of nodes) {
      if (primary[0].contains(n) || n.contains(primary[0])) continue;
      const r = n.getBoundingClientRect();
      if (r.height > 0 && r.bottom > top + 1) return n.tagName.toLowerCase() + '「' + text(n).slice(0, 12) + '」が変えないより下にあります';
    }
    return true;
  }, { screen: 'classchange' });
})(typeof globalThis !== 'undefined' ? globalThis : this);
