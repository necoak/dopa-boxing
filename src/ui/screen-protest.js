'use strict';
// プロテストの画面（企画書12節「キャリアの進み方」の流れ図・8節「アマ（高校）の大会」・17節「画面一覧」のプロテスト。T-212）。
// プレイ中の画面（360×560 でも1画面に収める）。知らせの画面の形（Dopa.ui.parts.notice。見出し・中身・いちばん下に主ボタン）。
// 中身は view.current（待ち行列の先頭のデータ。エンジンの局面 proTest）から出す。
//   - 結果の札（.pt-stamp）：合格（受けて合格）・免除（アマの実績。view.current.exempt）・不合格（view.current.passed が偽）。
//     札の言葉は config.career.proTest.resultLabels の data-result のキー（T-308）
//   - 合格と免除：始まる級（view.current.startClass を config.career.classes の label に）。免除は理由（アマの実績）も
//   - 不合格：受けた回数（view.current.attempts）と上限（view.current.maxAttempts）。「N回目／M回まで」
//   - 不合格で聞かれているとき（view.current.ask）：
//       「もう一度受ける」（主ボタン、いちばん下。answer yes）。その先の期に試合がないことは、試しにかけた先の view
//       （game.preview。view.condition.noFight）から出す（言い方は config.career.noFightLabels）
//       「あきらめる」（上の段、2回押し。parts.confirmGroup。answer no）。その先の引退の形は、試しにかけた先の view.ending
//       （言い方と名鑑に残るかは config.career.endings の label・saved）。1回目で構えて、上の注意の文を替える（高さは変えない）
//   - 聞かれていないとき：「次へ」（主ボタン、いちばん下。next）
//   - 3回目の不合格（view.current の passed が偽で ask が偽。T-224 の E26・T-225。D-068 (2)・D-072）：聞かれていない不合格。
//       受けた回数のあとに、ここで引退になることと名鑑に残るか（試しに next をかけた先の view.ending を config.career.endings の
//       label・saved に当てる。「あきらめる」の注意の文と同じ言い方）。「次へ」（主ボタン）で next をかけ、結果カードへ
//       （T-215 までは「準備中」）。「もう一度受ける」「あきらめる」は出さない（actions に answer がない）
// 【動き】どのボタンも、押すと game.act で次の画面へ進む（合格・免除は節目のまとめか階級の変更、もう一度受けるは次の期の練習、
//   「あきらめる」（2回目の押し）と3回目の不合格の「次へ」は結果カード）。タップなしでは進まない（知らせは読む画面なので止まる）。
//   主ボタンと上の段のボタンは、1回押して操作をかけたら、画面が替わるまでもう一度押しても操作をかけない
//   （injury の「次へ」と同じ形。rejected が返ったときは止めを外す。T-225）
//
// 言葉は view と config から取る（D-059。画面に言葉の表を持たない）。確率・判定を計算し直さない（K5）。
// 合否の数（総合と、合格に要る総合）は出さない（企画書 U9 の「ライン」と内部の点数に当たるため。17節「合否の演出」）。
// 状態（data）：src/ui/game.js の { state, view, actions, events }。見本は src/ui/presets.js の表から作る。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  function findKey(list, key) {
    for (const x of list || []) if (x.key === key) return x;
    return null;
  }

  // 結果の種類（見た目の分け方）：pass（受けて合格）・exempt（アマの実績で免除）・fail（不合格）
  function resultOf(current) {
    if (!current || !current.passed) return 'fail';
    return current.exempt ? 'exempt' : 'pass';
  }

  function render(root, data, ctx) {
    const el = ui.parts.el;
    const label = ui.parts.label;
    const game = ui.game;
    const config = ctx.config;
    const view = data.view;
    const c = view.current || {};
    const result = resultOf(c);

    const lead = [
      el('span', { class: 'nt-who', 'data-name': '', text: (view.boxer && view.boxer.name) || '' }),
      el('span', { class: 'nt-where', 'data-class': '', 'data-nowrap': '', text: (view.career && view.career.classLabel) || '' }),
    ];

    const word = config.career.proTest.resultLabels[result];
    const intro = result === 'exempt' ? 'プロテストは' : 'プロテストの結果';
    const stamp = el('div', { class: 'pt-stamp pt-stamp-' + result, 'data-result': result }, [
      el('span', { class: 'pt-stamp-lead', 'data-nowrap': '', text: intro }),
      el('span', { class: 'pt-stamp-word', 'data-result-label': '', 'data-nowrap': '', text: word }),
    ]);

    const fact = (name, value, attrs) =>
      el('div', { class: 'nt-fact' }, [label(name, { class: 'nt-fact-name', 'data-nowrap': '' }), el('span', Object.assign({ class: 'nt-fact-value', 'data-nowrap': '', text: value }, attrs || {}))]);
    const facts = [];
    if (result === 'exempt') facts.push(fact('免除の理由', 'アマの実績', { 'data-exempt-reason': c.license || '' }));
    if (c.passed) {
      const cls = findKey(config.career.classes, c.startClass);
      facts.push(fact('始まる級', cls ? cls.label : '', { 'data-start-class': c.startClass || '' }));
    } else {
      facts.push(fact('受けた回数', c.attempts + '回目／' + c.maxAttempts + '回まで', { 'data-attempts': String(c.attempts), 'data-max-attempts': String(c.maxAttempts) }));
    }
    const body = [stamp, el('div', { class: 'nt-facts', 'data-facts': '' }, facts)];

    const retry = game.find(data, (a) => a.type === 'answer' && a.yes === true);
    const giveUp = game.find(data, (a) => a.type === 'answer' && a.yes === false);
    const next = game.find(data, (a) => a.type === 'next');
    const asking = !!(c.ask && retry && giveUp);
    // 3回目の不合格（聞かれていない不合格。ここで引退になる）
    const last = !c.passed && c.ask === false && !!next;

    // 先へ進むのは1回だけ（主ボタンと上の段のボタンで共通。画面がもう入れ替わっていたら進まない。rejected なら止めを外す）
    let done = false;
    let wrap = null;
    const go = (action) => {
      if (done || !action || (wrap && !wrap.isConnected)) return;
      done = true;
      const res = game.act(data, action);
      if (!res.ok) done = false;
    };

    if (last) {
      // ここで引退：試しに next をかけた先の引退の形（view.ending）と、名鑑に残るか（config.career.endings の saved）
      const afterNext = game.preview(data, next);
      const ending = afterNext && findKey(config.career.endings, afterNext.ending);
      const retireText = ending ? 'ここで引退：' + ending.label + '（' + (ending.saved ? '名鑑に残る' : '名鑑に残らない') + '）' : 'ここで引退';
      body.push(
        el('p', {
          class: 'pt-note pt-note-retire',
          'data-retire-note': (ending && ending.key) || '',
          'data-saved': ending && ending.saved ? 'yes' : 'no',
          text: retireText,
        })
      );
    }

    const upper = [];
    let giveUpButton = null;
    if (asking) {
      // もう一度受けた先：次の期に試合がない理由（試しにかけた先の view.condition.noFight）
      const afterRetry = game.preview(data, retry);
      const noFight = afterRetry && afterRetry.condition && afterRetry.condition.noFight;
      const noFightLabel = noFight && config.career.noFightLabels ? config.career.noFightLabels[noFight] : null;
      if (noFightLabel) {
        body.push(el('p', { class: 'pt-note', 'data-retry-note': noFight, text: 'もう一度受けると、次の期は試合がない（' + noFightLabel + '）' }));
      }
      // あきらめた先：引退の形（試しにかけた先の view.ending）
      const afterGiveUp = game.preview(data, giveUp);
      const ending = afterGiveUp && findKey(config.career.endings, afterGiveUp.ending);
      const plainText = ending ? 'あきらめると引退：' + ending.label + '（' + (ending.saved ? '名鑑に残る' : '名鑑に残らない') + '）' : 'あきらめると引退';
      const note = el('p', { class: 'pt-note pt-note-giveup', 'data-giveup-note': (ending && ending.key) || '', text: plainText });
      giveUpButton = el('button', { type: 'button', class: 'nt-sub', 'data-action': 'give-up' }, [el('span', { 'data-nowrap': '', text: 'あきらめる' })]);
      // 2回押しの組。1回目で構えて注意の文を替える（文の欄は2行ぶんの高さを取ってあるので、画面の高さは変わらない）
      const group = ui.parts.confirmGroup(() => {
        note.textContent = 'もう一度押すと、あきらめて引退します';
        note.setAttribute('data-armed-text', '');
      });
      group.add(giveUpButton, () => go(giveUp), true);
      upper.push(note, giveUpButton);
    }

    const n = ui.parts.notice({
      name: 'protest',
      title: 'プロテスト',
      tone: result,
      lead: lead,
      body: body,
      upper: upper,
      primaryText: asking ? 'もう一度受ける' : '次へ',
      primaryAction: asking ? 'retry' : 'next',
    });
    wrap = n.wrap;
    n.wrap.setAttribute('data-protest-form', asking ? 'ask' : last ? 'last' : c.passed ? 'pass' : 'fail');
    const action = asking ? retry : next;
    n.primary.addEventListener('click', () => go(action));
    root.appendChild(n.wrap);
  }

  ui.addScreen('protest', {
    data: ui.presets.defaultFor('protest'),
    presets: ui.presets.forScreen('protest'),
    render: render,
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
