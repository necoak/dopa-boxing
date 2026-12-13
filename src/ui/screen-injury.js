'use strict';
// 怪我の知らせの画面（T-213。企画書9節「怪我」「怪我の重さ」、17節「画面一覧」の怪我の知らせ）。
// プレイ中の画面（360×560 にも1画面で収める）。上の行は見出しだけ（「戻る」はない）。形は知らせの画面と同じ（src/ui/notice.js）。
//
// 怪我の言い方（CLAUDE.md「怪我は『ドクターストップ』と出し、具体的な傷病名を画面に出さない」。PO の決定、2026-12-13）：
//   出すのは重さの言い方（label。「中傷」「重傷」）と、重傷なら「ドクターストップ」だけ。view.current とイベントの note
//   （部位などの具体的な言い方）は読まない・出さない
//
// 2つの形
// - 中傷（局面 injury。docs/api.md 4節。軽傷はエンジンがこの局面を出さず、練習の画面の帯だけで知らせる）
//   - 札：view.current.label（「中傷」）
//   - 効き方：view.condition（E4）の key 'injury' の要素から。次の期の試合（noFight が true なら「なし」。高校の期は
//     アマの大会があるので false になり、行を出さない）、練習（trainingRate）
//   - ランキング：ランカーなら（view.career.ranked）、config.injury.severity の rankDelta の分だけ後退したことと、いまの順位
//   - 回復力が怪我を防ぐことの1行（config.labels.injury.recovery。L13）。導入の1行は config.labels.injury.lead
//   - 「次へ」は next
// - 重傷（ドクターストップ。完了条件2）：エンジンは重傷でその場で引退させ、局面は result になる（docs/api.md 4節）。
//   最後の操作のイベント（game.events）に retired（ending が doctorStop）があれば、進行（src/ui/game.js の go）が、
//   結果カードの前にこの画面を出す（練習 → 試合の画面のあと）。飾りのない静かな見た目
//   - 札：retired.label（「ドクターストップ」）。怪我の重さは injury イベントの label（「重傷」）
//   - 導入の「試合で／練習で」は injury イベントの at で選ぶ（下の TEXT.stop.lead）
//   - ここで引退になること、名鑑に残らないこと（retired.saved が false のとき）。結びの1行は config.labels.injury.stopNote（L13）
//   - 「次へ」：進行の game.stopSeen にいまの state を入れて game.go()（結果カードへ。T-215）

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  const TEXT = {
    head: '怪我の知らせ',
    fight: '次の期の試合',
    fightNone: 'なし',
    training: '次の期の練習',
    trainingRate: (r) => '伸び ×' + r,
    ranking: 'ランキング',
    rankDown: (n, pos) => n + 'つ後退して' + pos + '位',
    next: '次へ',
    stop: {
      lead: { fight: '試合で重い怪我を負いました', training: '練習で重い怪我を負いました' },
      leadPlain: '重い怪我を負いました',
      injury: '怪我',
      career: 'キャリア',
      retire: 'ここで引退',
      book: '選手名鑑',
      notSaved: '残りません',
    },
  };

  // 怪我の知らせの決まった1行（config.labels.injury。docs/api.md 7節 L13）
  function lines() {
    const c = Dopa.config;
    return (c && c.labels && c.labels.injury) || {};
  }

  // 倍率（表示のためだけに小数2桁で丸める。1 は「1.0」）
  function rate(v) {
    const s = String(Number(Number(v).toFixed(2)));
    return s.indexOf('.') < 0 ? s + '.0' : s;
  }

  // ドクターストップのイベント（最後の操作のイベントに、ending が doctorStop の retired があるとき）。
  // { retired, injury（重傷の injury イベント。なければ null） }。なければ null
  function stopOf(events) {
    const list = events || [];
    const retired = list.filter((e) => e && e.type === 'retired' && e.ending === 'doctorStop')[0];
    if (!retired) return null;
    const injury = list.filter((e) => e && e.type === 'injury' && e.effect === 'retire').pop() || null;
    return { retired, injury };
  }

  // 中傷の効き方の行（{ key, head, value } の並び）
  function midRows(config, view) {
    const cur = view.current || {};
    const cond = (view.condition || []).filter((c) => c && c.key === 'injury')[0] || null;
    const rows = [];
    if (cond && cond.noFight) rows.push({ key: 'fight', head: TEXT.fight, value: TEXT.fightNone });
    if (cond && typeof cond.trainingRate === 'number' && cond.trainingRate !== 1) {
      rows.push({ key: 'training', head: TEXT.training, value: TEXT.trainingRate(rate(cond.trainingRate)) });
    }
    const def = ui.notice.find((config.injury || {}).severity, cur.severity);
    const career = view.career || {};
    if (def && typeof def.rankDelta === 'number' && def.rankDelta !== 0 && career.ranked && career.ranking > 0) {
      rows.push({ key: 'ranking', head: TEXT.ranking, value: TEXT.rankDown(Math.abs(def.rankDelta), career.ranking) });
    }
    return rows;
  }

  ui.injuryText = { TEXT, rate, stopOf, midRows };

  function nextButton(P, cls, onClick) {
    const next = P.button('btn-primary ' + cls, TEXT.next, onClick);
    next.setAttribute('data-primary', '');
    next.setAttribute('data-action', 'next');
    next.setAttribute('data-label', '');
    return next;
  }

  function renderStop(root, P, game, stop) {
    const N = ui.notice;
    const page = P.el('div', 'screen notice injury injury-stop');
    page.setAttribute('data-injury', 'stop');
    page.appendChild(P.topRow(TEXT.head, null));

    page.appendChild(N.stamp(P, stop.retired.label, 'stop'));
    const at = stop.injury ? stop.injury.at : null;
    const lead = P.el('p', 'notice-lead', TEXT.stop.lead[at] || TEXT.stop.leadPlain);
    lead.setAttribute('data-nowrap', '');
    page.appendChild(lead);

    const rows = [];
    if (stop.injury) rows.push({ key: 'injury', head: TEXT.stop.injury, value: stop.injury.label });
    rows.push({ key: 'career', head: TEXT.stop.career, value: TEXT.stop.retire });
    if (!stop.retired.saved) rows.push({ key: 'book', head: TEXT.stop.book, value: TEXT.stop.notSaved });
    page.appendChild(N.facts(P, rows));
    page.appendChild(N.note(P, lines().stopNote, 'stop'));

    page.appendChild(P.el('div', 'screen-fill'));
    const at0 = game.state;
    page.appendChild(
      nextButton(P, 'injury-next', () => {
        game.stopSeen = at0;
        game.go();
      })
    );
    root.appendChild(page);
  }

  function render(root, ctx) {
    const P = ui.parts;
    const N = ui.notice;
    const game = ctx.game;
    const config = ctx.config;
    if (!game) throw new Error('進行（Dopa.ui.game）が読めていません');
    game.ensure();
    const view = game.view();
    const stop = view.phase === 'result' ? stopOf(game.events) : null;
    if (stop) {
      renderStop(root, P, game, stop);
      return;
    }
    if (view.phase !== 'injury') throw new Error('怪我の知らせの局面ではありません: ' + view.phase);
    const cur = view.current || {};

    const page = P.el('div', 'screen notice injury injury-' + String(cur.severity));
    page.setAttribute('data-injury', String(cur.severity));
    page.appendChild(P.topRow(TEXT.head, null));

    page.appendChild(N.stamp(P, cur.label, 'injury'));
    const lead = P.el('p', 'notice-lead', lines().lead);
    lead.setAttribute('data-nowrap', '');
    page.appendChild(lead);

    const rows = midRows(config, view);
    if (rows.length) page.appendChild(N.facts(P, rows));
    page.appendChild(N.note(P, lines().recovery, 'recovery'));

    page.appendChild(P.el('div', 'screen-fill'));
    page.appendChild(nextButton(P, 'injury-next', () => game.send({ type: 'next' })));
    root.appendChild(page);
  }

  ui.registerScreen('injury', { render, presets: ui.presets ? ui.presets.names('injury') : [] });
})(typeof globalThis !== 'undefined' ? globalThis : this);
