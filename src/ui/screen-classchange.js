'use strict';
// 階級の変更の画面（T-205。企画書5節「階級の変更」、12節「防衛と、王座を獲ったあとの選択」）。プレイ中の画面（360×560 にも収める）。
// 上の行は見出しだけ（局面 classChange に back はない）。どの時点の変更か（view.current.at：プロ転向・昇格・王座の返上）、
// 昇格のときは昇格先の級（view.current.toLabel）、王座の返上を伴うときはその注意、
// 変えた期の練習への影響（Dopa.config.classShift.changeTrainingRate）と変えられる残りの回数（view.current.left・max）、
// 階級のカード（view.choices の順＝軽い順。いまの階級に印）、いちばん下に「変えない」（cancel。主ボタン）。
//
// - いまと違う階級のカードを押すと変わる（chooseWeightClass）。王座の返上を伴うとき（view.current.at が titleVacate）だけ
//   2回押し（data-confirm。1回目でカードの下の1行が確かめの文に替わる。ほかのカードを押すと前のカードの確かめは戻る）
// - いまの階級のカードは押せる札にしない（選んでも「変えない」と同じなので）。「いまの階級」の札を出す
// - 変えられる回数が残っていなければ、ほかの階級も押せる札にせず、その1行を出す（エンジンがはじくため）
// - 「変えない」は何も失わない（エンジンの cancel）
// - カードの中身は階級選択と同じ部品（ui.weightCards。screen-weight.js）。この画面では3つの違いの棒を省いて詰める

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  const TEXT = {
    head: '階級の変更',
    at: {
      proDebut: 'プロ転向にあわせて、階級を変えられます',
      promote: '昇格にあわせて、階級を変えられます',
      titleVacate: '王座を返上して、階級を変えられます',
    },
    atOther: '階級を変えられます',
    // 昇格先の級名（view.current.toLabel）があるときは2行に分ける（「A級（8〜10回戦）」まで入れると幅320で1行に入らない）
    promoteTo: (label) => [label + 'への昇格にあわせて、', '階級を変えられます'],
    vacate: (title) => '階級を変えると、' + title + 'を返上します',
    vacateKeep: '「変えない」なら王座はそのまま',
    titleFallback: '王座',
    effectHead: '変えた期は、練習の伸びが',
    effectTail: 'になります',
    times: '×',
    leftHead: '変えられるのは、',
    leftValue: (left, max) => 'あと' + left + '回（1プレイで' + max + '回まで）',
    noneLeft: 'もう階級は変えられません',
    current: 'いまの階級',
    armed: 'もう一度押すと、王座を返上して変える',
    cancel: '変えない',
  };
  ui.classchangeText = TEXT;

  function render(root, ctx) {
    const P = ui.parts;
    const W = ui.weightCards;
    const game = ctx.game;
    const config = ctx.config;
    if (!game) throw new Error('進行（Dopa.ui.game）が読めていません');
    if (!W) throw new Error('階級のカードの部品（ui.weightCards）が読めていません');
    game.ensure();
    const view = game.view();
    if (view.phase !== 'classChange') throw new Error('階級の変更の局面ではありません: ' + view.phase);
    const at = view.current && view.current.at;
    const vacate = at === 'titleVacate';
    const shift = config.classShift;
    // 変えられる残りの回数と1プレイの上限は、エンジンの view.current.left・max をそのまま出す（画面で引き算しない。K5）
    const left = view.current.left;
    const max = view.current.max;

    const page = P.el('div', 'screen classchange');
    page.appendChild(P.topRow(TEXT.head, null));

    const toLabel = at === 'promote' ? view.current.toLabel : null;
    const lead = P.el('p', 'cc-lead');
    lead.setAttribute('data-at', at || '');
    if (toLabel) {
      // 昇格先の級名入り（2行。それぞれ1行で見せる）
      lead.setAttribute('data-to', view.current.to || '');
      TEXT.promoteTo(toLabel).forEach((line) => {
        const span = P.el('span', 'cc-lead-line', line);
        span.setAttribute('data-nowrap', '');
        lead.appendChild(span);
      });
    } else {
      lead.textContent = TEXT.at[at] || TEXT.atOther;
      lead.setAttribute('data-nowrap', '');
    }
    page.appendChild(lead);

    // 王座の返上を伴うときの注意
    if (vacate) {
      const warn = P.el('div', 'cc-warn');
      warn.setAttribute('data-vacate', '');
      const title = (view.career && view.career.titleLabel) || TEXT.titleFallback;
      const main = P.el('p', 'cc-warn-main', TEXT.vacate(title));
      main.setAttribute('data-label', '');
      main.setAttribute('data-nowrap', '');
      warn.appendChild(main);
      const keep = P.el('p', 'cc-warn-sub', TEXT.vacateKeep);
      keep.setAttribute('data-nowrap', '');
      warn.appendChild(keep);
      page.appendChild(warn);
    }

    // 練習への影響と残りの回数（1行ずつの文。数の所に data-effect・data-left）
    const facts = P.el('div', 'cc-facts');
    [
      [TEXT.effectHead, TEXT.times + shift.changeTrainingRate, TEXT.effectTail, 'effect'],
      left > 0 ? [TEXT.leftHead, TEXT.leftValue(left, max), '', 'left'] : ['', TEXT.noneLeft, '', 'left'],
    ].forEach(([head, v, tail, attr]) => {
      const row = P.el('p', 'cc-fact');
      row.setAttribute('data-label', '');
      row.setAttribute('data-nowrap', '');
      if (head) row.appendChild(global.document.createTextNode(head));
      const val = P.el('span', 'cc-fact-value', v);
      val.setAttribute('data-' + attr, '');
      row.appendChild(val);
      if (tail) row.appendChild(global.document.createTextNode(tail));
      facts.appendChild(row);
    });
    page.appendChild(facts);

    // 階級のカード（軽い順）
    const list = P.el('div', 'wc-list cc-list');
    const armable = [];
    (view.choices || []).forEach((c) => {
      const isCurrent = c.key === view.boxer.weightClass;
      const open = !isCurrent && left > 0 && !!game.find({ type: 'chooseWeightClass', weightClass: c.key });
      if (!open) {
        const card = P.el('div', 'wc-card cc-card is-static' + (isCurrent ? ' is-current' : ' is-locked'));
        if (isCurrent) card.setAttribute('data-current', '');
        else card.setAttribute('aria-disabled', 'true');
        W.fillCard(P, config, card, c, { compact: true, current: isCurrent ? TEXT.current : null });
        list.appendChild(card);
        return;
      }
      const card = P.button('btn-sub wc-card cc-card');
      card.setAttribute('data-action', 'chooseWeightClass');
      const pen = W.fillCard(P, config, card, c, { compact: true });
      const penText = pen.textContent;
      if (!vacate) {
        card.addEventListener('click', () => game.send({ type: 'chooseWeightClass', weightClass: c.key }));
      } else {
        // 2回押し（王座の返上は取り返せない。K7）。1回目はカードの下の1行を確かめの文に替える
        card.setAttribute('data-confirm', '');
        const disarm = () => {
          card.removeAttribute('data-armed');
          pen.textContent = penText;
        };
        armable.push({ card, disarm });
        card.addEventListener('click', () => {
          if (!card.hasAttribute('data-armed')) {
            armable.forEach((x) => x.disarm());
            card.setAttribute('data-armed', '');
            pen.textContent = TEXT.armed;
            return;
          }
          disarm();
          game.send({ type: 'chooseWeightClass', weightClass: c.key });
        });
      }
      list.appendChild(card);
    });
    page.appendChild(list);

    page.appendChild(P.el('div', 'screen-fill'));

    const cancel = P.button('btn-primary cc-cancel', TEXT.cancel, () => game.send({ type: 'cancel' }));
    cancel.setAttribute('data-primary', '');
    cancel.setAttribute('data-action', 'cancel');
    cancel.setAttribute('data-label', '');
    page.appendChild(cancel);

    root.appendChild(page);
  }

  ui.registerScreen('classchange', { render, presets: ui.presets ? ui.presets.names('classchange') : [] });
})(typeof globalThis !== 'undefined' ? globalThis : this);
