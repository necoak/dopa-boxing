'use strict';
// プロテストの画面（T-212。企画書8節「アマ（高校）の大会」、12節「キャリアの進み方」、17節「画面一覧」のプロテスト）。
// プレイ中の画面（360×560 にも1画面で収める）。局面 proTest（docs/api.md 4節）。上の行は見出しだけ（「戻る」はない）。
// 形は知らせの3画面で同じ（見出し、中身、いちばん下に主ボタン。完了条件1）。
//
// - 中身は view.current（エンジンの enqueue('proTest', …) のデータ）をそのまま出す。表示名は Dopa.config から引く（K5）
//   - 合格（passed・exempt でない）：「合格」、総合（current.total）、始まる級（current.startClass → config.career.classes の label）
//   - 免除（exempt）：「免除」、アマの実績（current.license を config.amateur.stages の license と突き合わせた段の label。
//     全国優勝2回の A級は config.amateur.twoNationalWinsLicense）、始まる級
//   - 不合格（passed が false）：「不合格」、総合と合格に必要な総合（current.total・need）、何回目か（attempts／maxAttempts）
//     - current.ask（受け直せる）：「あきらめる」（上の段、2回押し。answer no → 結果カード）、「もう一度受ける」（主ボタン、
//       いちばん下。answer yes → もう1期。完了条件3）
//     - ask でない（受けられる回数を使い切った）：ここで引退することを出し、「次へ」（主ボタン。next → 結果カード）
// - 「次へ」は next（完了条件2）。どの操作も actions にあるときだけボタンを出す

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  const TEXT = {
    head: 'プロテスト',
    verdict: { pass: '合格', exempt: '免除', fail: '不合格' },
    lead: {
      pass: 'プロのライセンスを取りました',
      exempt: 'アマの実績で、テストが免除になりました',
      fail: '総合が合格に届きませんでした',
      last: '受けられる回数を使い切りました',
    },
    total: '総合',
    need: '合格に必要な総合',
    attempts: '受験',
    attemptsOf: (n, max) => n + '回目／' + max + '回まで',
    record: 'アマの実績',
    twoWins: (label) => label + '2回',
    start: 'スタート',
    startFrom: (label) => label + 'から',
    retake: '受け直す期は、練習だけで試合はありません',
    retire: 'ここで引退します',
    giveUp: 'あきらめる',
    giveUpArmed: 'もう一度押すと引退',
    again: 'もう一度受ける',
    next: '次へ',
  };

  // 免除の理由（アマの実績の段の名前）。license は current.license
  function recordLabel(config, license) {
    const am = config.amateur || {};
    const stage = (am.stages || []).filter((s) => s.license === license)[0];
    if (stage) return stage.label;
    if (license && license === am.twoNationalWinsLicense) {
      // 全国優勝2回（いちばん上の段を2回）
      const top = (am.stages || [])[(am.stages || []).length - 1];
      return TEXT.twoWins(top ? top.label : '');
    }
    return null;
  }

  function kindOf(current) {
    if (!current.passed) return 'fail';
    return current.exempt ? 'exempt' : 'pass';
  }

  ui.protestText = { TEXT, recordLabel, kindOf };

  function render(root, ctx) {
    const P = ui.parts;
    const N = ui.notice;
    const game = ctx.game;
    const config = ctx.config;
    if (!game) throw new Error('進行（Dopa.ui.game）が読めていません');
    game.ensure();
    const view = game.view();
    if (view.phase !== 'proTest') throw new Error('プロテストの局面ではありません: ' + view.phase);
    const cur = view.current || {};
    const kind = kindOf(cur);

    const page = P.el('div', 'screen notice protest protest-' + kind);
    page.setAttribute('data-verdict', kind);
    page.appendChild(P.topRow(TEXT.head, null));

    page.appendChild(N.stamp(P, TEXT.verdict[kind], kind));
    const lead = P.el('p', 'notice-lead', kind === 'fail' && !cur.ask ? TEXT.lead.last : TEXT.lead[kind]);
    lead.setAttribute('data-nowrap', '');
    page.appendChild(lead);

    const rows = [];
    if (kind === 'pass') {
      rows.push({ key: 'total', head: TEXT.total, value: String(cur.total) });
    }
    if (kind === 'exempt') {
      rows.push({ key: 'record', head: TEXT.record, value: recordLabel(config, cur.license) || String(cur.license) });
    }
    if (kind === 'fail') {
      rows.push({ key: 'total', head: TEXT.total, value: String(cur.total) });
      rows.push({ key: 'need', head: TEXT.need, value: String(cur.need) });
      rows.push({ key: 'attempts', head: TEXT.attempts, value: TEXT.attemptsOf(cur.attempts, cur.maxAttempts) });
    } else {
      rows.push({ key: 'start', head: TEXT.start, value: TEXT.startFrom(N.classLabel(config, cur.startClass)) });
    }
    page.appendChild(N.facts(P, rows));

    if (kind === 'fail') page.appendChild(N.note(P, cur.ask ? TEXT.retake : TEXT.retire, cur.ask ? 'retake' : 'retire'));

    page.appendChild(P.el('div', 'screen-fill'));

    if (kind === 'fail' && cur.ask) {
      if (game.find({ type: 'answer', yes: false })) {
        const give = P.confirmButton('btn-sub protest-giveup', TEXT.giveUp, TEXT.giveUpArmed, () => game.send({ type: 'answer', yes: false }));
        give.setAttribute('data-action', 'giveup');
        give.setAttribute('data-label', '');
        page.appendChild(give);
      }
      const again = P.button('btn-primary protest-again', TEXT.again, () => game.send({ type: 'answer', yes: true }));
      again.setAttribute('data-primary', '');
      again.setAttribute('data-action', 'retake');
      again.setAttribute('data-label', '');
      page.appendChild(again);
    } else {
      const next = P.button('btn-primary protest-next', TEXT.next, () => game.send({ type: 'next' }));
      next.setAttribute('data-primary', '');
      next.setAttribute('data-action', 'next');
      next.setAttribute('data-label', '');
      page.appendChild(next);
    }

    root.appendChild(page);
  }

  ui.registerScreen('protest', { render, presets: ui.presets ? ui.presets.names('protest') : [] });
})(typeof globalThis !== 'undefined' ? globalThis : this);
