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
// - 注意の文（もう一度受けた先・あきらめた先と構えたときの文・ここで引退）は Dopa.ui.parts.phrases の折れない箱（T-412）。本体は
//   行を詰める形（class 'phrases-fill'。D-122 と同じ形）、終わりの括弧書きは丸ごと1つの箱（data-phrase-tail）。下の noteText
// 【動き】どのボタンも、押すと game.act で次の画面へ進む（合格・免除は節目のまとめか階級の変更、もう一度受けるは次の期の練習、
//   「あきらめる」（2回目の押し）と3回目の不合格の「次へ」は結果カード）。タップなしでは進まない（知らせは読む画面なので止まる）。
//   主ボタンと上の段のボタンは、1回押して操作をかけたら、画面が替わるまでもう一度押しても操作をかけない
//   （injury の「次へ」と同じ形。rejected が返ったときは止めを外す。T-225）
//
// 【演出】合否の演出（T-409。企画書17節「プロテスト：合否の演出」。docs/api.md 9節「演出（M4）」・docs/backlog.md M4 の F1〜F9）：
//   進行が描いた画面で、きっかけ proTestResult があるとき（高3の終わりの節目のまとめや重い怪我の知らせのあとに「次へ」で着いた
//   ときは、進行が持ち越したきっかけ。Dopa.ui.game.cued。D-120）だけ動かす。
//   - 合格（受けて合格・免除）：段 reveal。札の前に溜め（札の言葉の場所に3つの点 .pt-drum。目印 data-fx-scene="reveal"）を置き、
//     溜めのあと札の言葉が押されたように出て、札のまわりに輪が広がり、項目の表が出る。溜めのあいだ、札の言葉と項目の表は伏せる
//     （visibility なので場所は取ってあり、出たときに画面がずれない）。音 reveal は札の言葉が出る時（その動きの animationstart。
//     鳴らないまま終わった・押して終えたときは、そのときに1回）
//   - 不合格（聞かれている不合格・3回目の不合格）：溜めを置かない（data-fx は立たない）。見出しの色と主ボタンの「もう一度受ける」で
//     札より先に結果が分かってしまい、溜めが見せかけになるため。描いたときに低い音 revealFail を1回だけ鳴らす
//   長さは Dopa.ui.timing の場面 reveal（CSS へは --fx-reveal。溜めの割合は CSS の keyframes）。動きを減らす設定・setScale(0) では 0 で、
//   演出を出さない（音は描いたときに1回）。止まる画面：演出の途中で主ボタンを押すと、演出を終えた見た目にして data-fx を外すだけ
//   （画面は移らない。次の1回で進む。F6）。振動はしない
//
// 言葉は view と config から取る（D-059。画面に言葉の表を持たない）。確率・判定を計算し直さない（K5）。
// 合否の数（総合と、合格に要る総合）は出さない（企画書 U9 の「ライン」と内部の点数に当たるため。17節「合否の演出」）。
// 【T-515a】縦の配り（高さ 700 以上。D-138 (e)）：選手の1行の下に目標の1行（parts.noticeGoal。主ボタンで進んだ先の view.goal を
//   game.preview で引く。3回目の不合格では出さない）、結果の札と項目の表を大きくし、要素の間を高さに合わせて広げる（src/styles/protest.css）
// 状態（data）：src/ui/game.js の { state, view, actions, events }。見本は src/ui/presets.js の表から作る。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  function findKey(list, key) {
    for (const x of list || []) if (x.key === key) return x;
    return null;
  }

  // 主ボタンで進んだ先の目標（試しにかけた先の view.goal。T-515a）
  function goalAfter(game, data, action) {
    const after = action ? game.preview(data, action) : null;
    return (after && after.goal) || null;
  }

  // 結果の種類（見た目の分け方）：pass（受けて合格）・exempt（アマの実績で免除）・fail（不合格）
  function resultOf(current) {
    if (!current || !current.passed) return 'fail';
    return current.exempt ? 'exempt' : 'pass';
  }

  // 注意の文（もう一度受けた先・あきらめた先・ここで引退）は折れない箱（T-412。持ち越しの3）。WebKit・幅320で語の途中で折れない
  // （「プロ/テスト」を作らない）。文の本体は行を詰める形（phrases-fill。D-122 と同じ形。語のまとまりの小箱のあいだで折れ、行が
  // 欄の幅まで詰まる）。終わりの括弧書き（「（プロテストの再受験）」「（名鑑に残る）」）は丸ごと1つの折れない箱（ふつうの形）にして、
  // 本体のあとに置き、あいだでだけ折れる（data-phrase-tail。本体の行に入らないときは、括弧書きが丸ごと次の行へ回る）。
  // 読点・句点の箱が丸ごと折れない形だけでは「もう一度受けると、｜次の期は…」の1行目で折れて右が大きく余り、
  // 行を詰める形だけでは「（プロテストの｜再受験）」「（名鑑に｜残る）」と括弧の中で折れるため
  // 返す：子の並び（p の中身）
  function noteText(head, tail) {
    const out = [ui.parts.phrases(head, { class: 'phrases-fill' })];
    if (tail) out.push(ui.parts.el('wbr'), ui.parts.phrases(tail, { 'data-phrase-tail': '' }));
    return out;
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
    const wordNode = el('span', { class: 'pt-stamp-word', 'data-result-label': '', 'data-nowrap': '', text: word });
    const stamp = el('div', { class: 'pt-stamp pt-stamp-' + result, 'data-result': result }, [
      el('span', { class: 'pt-stamp-lead', 'data-nowrap': '', text: intro }),
      wordNode,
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
    const factsNode = el('div', { class: 'nt-facts', 'data-facts': '' }, facts);
    const body = [stamp, factsNode];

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
      const retireNodes = ending ? noteText('ここで引退：' + ending.label, '（' + (ending.saved ? '名鑑に残る' : '名鑑に残らない') + '）') : noteText('ここで引退');
      body.push(
        el('p', {
          class: 'pt-note pt-note-retire',
          'data-retire-note': (ending && ending.key) || '',
          'data-saved': ending && ending.saved ? 'yes' : 'no',
        }, retireNodes)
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
        body.push(el('p', { class: 'pt-note', 'data-retry-note': noFight }, noteText('もう一度受けると、次の期は試合がない', '（' + noFightLabel + '）')));
      }
      // あきらめた先：引退の形（試しにかけた先の view.ending）
      const afterGiveUp = game.preview(data, giveUp);
      const ending = afterGiveUp && findKey(config.career.endings, afterGiveUp.ending);
      const giveUpNodes = ending ? noteText('あきらめると引退：' + ending.label, '（' + (ending.saved ? '名鑑に残る' : '名鑑に残らない') + '）') : noteText('あきらめると引退');
      const note = el('p', { class: 'pt-note pt-note-giveup', 'data-giveup-note': (ending && ending.key) || '' }, giveUpNodes);
      giveUpButton = el('button', { type: 'button', class: 'nt-sub', 'data-action': 'give-up' }, [el('span', { 'data-nowrap': '', text: 'あきらめる' })]);
      // 2回押しの組。1回目で構えて注意の文を替える（文の欄は2行ぶんの高さを取ってあるので、画面の高さは変わらない）
      const group = ui.parts.confirmGroup(() => {
        note.textContent = '';
        noteText('もう一度押すと、あきらめて引退します').forEach((n) => note.appendChild(n));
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
      // 目標の1行（T-515a。高さ 700 以上だけ見せる）。この画面の view.goal はプロテストそのもの（あと0期）なので、主ボタンで進んだ先
      // （試しにかけた先の view.goal。もう一度受けた先・合格して次へ進んだ先）の目標を出す。3回目の不合格（ここで引退）では出さない
      goal: last ? null : ui.parts.noticeGoal(goalAfter(game, data, asking ? retry : next), config),
      body: body,
      upper: upper,
      primaryText: asking ? 'もう一度受ける' : '次へ',
      primaryAction: asking ? 'retry' : 'next',
    });
    wrap = n.wrap;
    n.wrap.setAttribute('data-protest-form', asking ? 'ask' : last ? 'last' : c.passed ? 'pass' : 'fail');
    const action = asking ? retry : next;

    // 合否の演出（T-409）。合格（受けて合格・免除）だけ段 reveal。見本は draft.fx の段で止めて描く。進行が描いた画面は、下で play() する
    const fx = c.passed ? revealFx(n.wrap, stamp, wordNode, factsNode) : null;
    const fxDraft = data.draft && data.draft.fx;
    if (fx && fxDraft && fxDraft.stage === 'reveal') fx.show();
    const stampSound = ui.parts.once(() => {
      if (ui.sound) ui.sound.play(c.passed ? 'reveal' : 'revealFail');
    });
    // 札の言葉が出る動き（溜めのあと）が始まった時に鳴らす
    wordNode.addEventListener('animationstart', (ev) => {
      if (ev && ev.animationName === 'pt-fx-word') stampSound();
    });

    n.primary.addEventListener('click', () => {
      // 止まる画面（F6）：演出の途中で押したら、演出を終えた見た目にするだけ（画面は移らない。次の1回で進む）
      if (fx && fx.running()) {
        fx.finish();
        stampSound();
        return;
      }
      go(action);
    });
    root.appendChild(n.wrap);
    ui.parts.watchLadder(n.wrap); // 目標の欄の道のり（T-515a）

    // 動くのは、進行が描いた画面で、きっかけ proTestResult があるときだけ（F4。見本・「戻る」・描き直しでは動かない）
    if (!fxDraft && game.cued(data, 'proTestResult')) {
      const played = fx && fx.play(stampSound);
      if (!played) stampSound();
    }
  }

  // 合格の札が出る演出（T-409。段 reveal）。溜めの点（.pt-drum。data-fx-scene="reveal"）を札の言葉の場所に重ね、札の言葉と項目の表を
  // 伏せる（data-fx-pending。見本で止めた見た目だけ。動くときは CSS の keyframes が溜めのあいだ伏せる）。終わったら外す（F3）
  function revealFx(wrap, stamp, wordNode, factsNode) {
    const el = ui.parts.el;
    let drum = null;
    return ui.parts.noticeFx(wrap, {
      stage: 'reveal',
      cssVar: '--fx-reveal',
      enter: (frozen) => {
        drum = el('span', { class: 'pt-drum', 'data-fx-scene': 'reveal', 'aria-hidden': 'true' }, [
          el('span', { class: 'pt-drum-dot' }),
          el('span', { class: 'pt-drum-dot' }),
          el('span', { class: 'pt-drum-dot' }),
        ]);
        stamp.appendChild(drum);
        if (frozen) {
          wordNode.setAttribute('data-fx-pending', '');
          factsNode.setAttribute('data-fx-pending', '');
        }
      },
      leave: () => {
        if (drum && drum.parentNode) drum.parentNode.removeChild(drum);
        drum = null;
        wordNode.removeAttribute('data-fx-pending');
        factsNode.removeAttribute('data-fx-pending');
      },
    });
  }

  ui.addScreen('protest', {
    data: ui.presets.defaultFor('protest'),
    presets: ui.presets.forScreen('protest'),
    render: render,
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
