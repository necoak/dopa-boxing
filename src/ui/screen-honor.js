'use strict';
// 勇退の画面（T-215。企画書12節「引退」の勇退、17節「画面一覧」の勇退：花道の演出。通算の戦績と防衛回数をふりかえる）。
// プレイ中の画面（360×560 にも1画面で収める）。上の行は見出しだけ（「戻る」はない）。形は知らせの画面と同じ（src/ui/notice.js）。
//
// いつ出るか（完了条件1）：勇退を選んだとき（王座を獲ったあとの選択の「勇退する」、王者への勧告を受けた）だけ。
//   エンジンはその場で引退させ、局面は result になる（docs/api.md 4節）。最後の操作のイベント（game.events）に retired
//   （ending が honorable）があれば、進行（src/ui/game.js の go）が、結果カードの前にこの画面を出す
// 中身は view.result（docs/api.md 7節）から出す：選手の名前、終わり方の札（retired.label）、最高位（bestTitleLabel）、
//   通算の戦績（record）、通算の防衛の回数（defenses）、引退時の年齢（age）、称号「勇退」（result.titles の key が honorable）
// 「次へ」（主ボタン）：進行の game.honorSeen にいまの state を入れて game.go()（結果カードへ）

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  const TEXT = {
    head: '勇退',
    lead: '王者のまま、自分の足でリングを去ります',
    best: '最高位',
    record: '通算の戦績',
    defenses: '通算の防衛',
    times: (n) => n + '回',
    age: '引退時の年齢',
    ageOf: (n) => n + '歳',
    title: (label) => '称号「' + label + '」が贈られます',
    next: '次へ',
  };

  // 通算の戦績の言い方（結果カードと同じ）
  function recordText(rec) {
    const r = rec || {};
    return (r.w || 0) + '勝' + (r.l || 0) + '敗' + (r.d || 0) + '分（' + (r.ko || 0) + 'KO）';
  }

  // 勇退のイベント（最後の操作のイベントに、ending が honorable の retired があるとき）。なければ null
  function honorOf(events) {
    return (events || []).filter((e) => e && e.type === 'retired' && e.ending === 'honorable')[0] || null;
  }

  ui.honorText = { TEXT, honorOf, recordText };

  function render(root, ctx) {
    const P = ui.parts;
    const N = ui.notice;
    const game = ctx.game;
    if (!game) throw new Error('進行（Dopa.ui.game）が読めていません');
    game.ensure();
    const view = game.view();
    const res = view.result;
    const retired = honorOf(game.events);
    if (view.phase !== 'result' || !res || view.ending !== 'honorable') throw new Error('勇退の局面ではありません: ' + view.phase + ' / ' + view.ending);

    const page = P.el('div', 'screen notice honor');
    page.appendChild(P.topRow(TEXT.head, null));

    const name = P.el('p', 'honor-name', res.name);
    name.setAttribute('data-name', '');
    page.appendChild(name);
    page.appendChild(N.stamp(P, retired ? retired.label : res.endingLabel, 'honor'));
    const lead = P.el('p', 'notice-lead', TEXT.lead);
    lead.setAttribute('data-nowrap', '');
    page.appendChild(lead);

    page.appendChild(
      N.facts(P, [
        { key: 'best', head: TEXT.best, value: res.bestTitleLabel },
        { key: 'record', head: TEXT.record, value: recordText(res.record) },
        { key: 'defenses', head: TEXT.defenses, value: TEXT.times(res.defenses) },
        { key: 'age', head: TEXT.age, value: TEXT.ageOf(res.age) },
      ])
    );
    const title = (res.titles || []).filter((t) => t && t.key === 'honorable')[0];
    if (title) page.appendChild(N.note(P, TEXT.title(title.label), 'title'));

    page.appendChild(P.el('div', 'screen-fill'));
    const at = game.state;
    const next = P.button('btn-primary honor-next', TEXT.next, () => {
      game.honorSeen = at;
      game.go();
    });
    next.setAttribute('data-primary', '');
    next.setAttribute('data-action', 'next');
    next.setAttribute('data-label', '');
    page.appendChild(next);
    root.appendChild(page);
  }

  ui.registerScreen('honor', { render, presets: ui.presets ? ui.presets.names('honor') : [] });
})(typeof globalThis !== 'undefined' ? globalThis : this);
