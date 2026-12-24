'use strict';
// 階級の変更の画面だけの自己テスト（T-205）。検査用の1枚（dist/index.test.html）にだけ入る。
// 全画面に共通の項目は src/ui/selftest.js、登録口は src/ui/testapi.js。
// 正は view（Dopa.ui.game.current() の data.view）と config。画面がそれをそのまま出しているかを見る。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = Dopa.ui,
    text = ui.textOf,
    test = (name, fn) => ui.registerSelfTest(name, fn, { screen: 'classchange' }),
    ok = ui.ok,
    NO_STATE = ui.NO_STATE,
    q = ui.q,
    qa = ui.qa;

  const viewOf = () => (ui.phaseData('classChange') || {}).view || null;

  // いまの階級に印があり、そのカードは押せない。ほかの階級は押せるボタンで、view.choices の順
  test('階級の変更：いまの階級に印、ほかの階級だけが押せる', function (ctx) {
    const view = viewOf();
    if (!view) return NO_STATE;
    const cards = qa(ctx.root, '[data-weight]');
    if (cards.length !== view.choices.length) return 'カードが ' + cards.length + '枚（view は ' + view.choices.length + '枚）';
    for (let i = 0; i < cards.length; i++) {
      const c = view.choices[i];
      const card = cards[i];
      if (card.getAttribute('data-weight') !== c.key) return (i + 1) + '枚目が ' + card.getAttribute('data-weight') + '（view は ' + c.key + '）';
      if (text(q(card, '.wc-label')) !== c.label) return c.key + ' の階級名が違います';
      const current = c.key === view.boxer.weightClass;
      if (current !== card.hasAttribute('data-current') || current !== !!q(card, '[data-current-mark]')) return c.label + ' のいまの階級の印が違います';
      if (current && (card.tagName === 'BUTTON' || q(card, 'button'))) return 'いまの階級 ' + c.label + ' が押せます';
      if (!current && card.tagName !== 'BUTTON') return c.label + ' が押せるボタンではありません';
      if (c.fit !== card.hasAttribute('data-fit')) return c.label + ' の適性の印が違います';
      if (!c.fit && text(q(card, '[data-penalty]')) !== ui.weightCard.penaltyText(Dopa.config, c)) return c.label + ' のペナルティが違います';
    }
    if (qa(ctx.root, '[data-current]').length !== 1) return 'いまの階級の印が1つではありません';
    return ok('いまの階級は ' + view.boxer.weightClassLabel);
  });

  // 変えた期の練習の倍率は config.classShift.changeTrainingRate、残りの回数は view.career.classChangesLeft
  test('階級の変更：変えた期の練習の倍率と、変えられる残りの回数', function (ctx) {
    const view = viewOf();
    if (!view) return NO_STATE;
    const rate = text(q(ctx.root, '[data-training-rate]'));
    if (rate !== '×' + Dopa.config.classShift.changeTrainingRate) return '練習の倍率が「' + rate + '」';
    const left = view.career.classChangesLeft;
    if (typeof left !== 'number' || left < 0) return 'view.career.classChangesLeft が 0 以上の数ではありません（' + left + '）';
    const remaining = text(q(ctx.root, '[data-remaining]'));
    if (remaining !== left + '回') return '残りの回数が「' + remaining + '」（狙いは ' + left + '回）';
    return ok(rate + '・残り ' + remaining);
  });

  // 王座の返上を伴うときだけ2回押しで、注意の文に王座の名前。そうでないときは2回押しがない
  test('階級の変更：王座の返上を伴うときだけ2回押しと注意', function (ctx) {
    const view = viewOf();
    if (!view) return NO_STATE;
    const vacate = view.current && view.current.at === 'titleVacate';
    const buttons = qa(ctx.root, 'button[data-weight]');
    const confirm = qa(ctx.root, '[data-confirm]');
    const reason = text(q(ctx.root, '[data-reason]'));
    if (!reason) return 'どんなときの変更かの文がありません';
    if (vacate) {
      if (confirm.length !== buttons.length || !buttons.length) return '2回押しのカードが ' + confirm.length + '枚（押せるカードは ' + buttons.length + '枚）';
      if (!view.career.titleLabel || reason.indexOf(view.career.titleLabel) < 0 || reason.indexOf('返上') < 0) return '注意の文に王座の返上がありません：「' + reason + '」';
      if (q(ctx.root, '[data-armed]')) return '開いたときから構えた状態のカードがあります';
      return ok(reason);
    }
    if (confirm.length) return '王座の返上がないのに2回押しがあります';
    if (reason.indexOf('返上') >= 0) return '王座の返上がないのに返上の文があります';
    return ok(reason);
  });

  // 変更の文は語のまとまりの小箱のあいだでだけ折れる（T-506。WebKit の「返上しま/す」。D-169）。王座の返上を伴うときは、
  // 1回目を押して構えたときの文も同じ形かを見て、もとに戻す（押す前の文と構えの印）
  test('階級の変更：文が語の切れ目でだけ折れる（T-506）', function (ctx) {
    const first = ui.phraseFill(ctx.root, '[data-reason]');
    const card = q(ctx.root, 'button[data-confirm]');
    if (typeof first === 'string' || !card) return first;
    const reason = q(ctx.root, '[data-reason]');
    const keep = Array.prototype.slice.call(reason.childNodes);
    card.click();
    const armed = reason.hasAttribute('data-armed-text') ? ui.phraseFill(ctx.root, '[data-reason]') : '1回目で構えませんでした';
    card.removeAttribute('data-armed');
    reason.removeAttribute('data-armed-text');
    reason.replaceChildren.apply(reason, keep);
    return typeof armed === 'string' ? '構えたとき：' + armed : ok(first.detail + '／構えたとき ' + armed.detail);
  });

  // 「変えない」が主ボタンでいちばん下
  test('階級の変更：変えないが主ボタンでいちばん下', function (ctx) {
    const primary = ui.primaryOne(ctx.root);
    if (typeof primary === 'string') return primary;
    if (text(primary[0]) !== '変えない' || primary[0].getAttribute('data-action') !== 'cancel') return '主ボタンが「' + text(primary[0]) + '」';
    const top = primary[0].getBoundingClientRect().top;
    const nodes = Array.prototype.slice.call(qa(ctx.root, '#app *'));
    for (const n of nodes) {
      if (primary[0].contains(n) || n.contains(primary[0])) continue;
      const r = n.getBoundingClientRect();
      if (r.height > 0 && r.bottom > top + 1) return n.tagName.toLowerCase() + '「' + text(n).slice(0, 12) + '」が変えないより下にあります';
    }
    return true;
  });

  // カードのペナルティは語のまとまりの小箱のあいだでだけ折れる（T-506c。weight と同じ部品 ui.weightCard。parts.phrases の行を詰める形）
  test('階級の変更：ペナルティの文が語の切れ目でだけ折れる（T-506c）', (ctx) =>
    q(ctx.root, '.wc-penalty') ? ui.phraseFill(ctx.root, '.wc-penalty') : ok('ペナルティのカードなし'));
})(globalThis);
