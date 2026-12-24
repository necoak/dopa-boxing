'use strict';
// 勇退の画面だけの自己テスト（T-215）。検査用の1枚（dist/index.test.html）にだけ入る。
// 全画面に共通の項目は src/ui/selftest.js、登録口は src/ui/testapi.js。
// 正は view.result（Dopa.ui.game.current() の data.view.result）と data.events（勇退の retired）。画面がそれをそのまま出しているかを見る。
// DOM を書き換える確かめ（ボタンを押すなど）はしない（撮る画像が変わるため。押したときの動きは e2e が確かめる）。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = Dopa.ui,
    fxStage = ui.ntFxStage,
    shown = ui.isShown,
    text = ui.textOf,
    test = (name, fn) => ui.registerSelfTest(name, fn, { screen: 'honor' }),
    ok = ui.ok,
    q = ui.q,
    qa = ui.qa;

  function resultOf() {
    const data = ui.game.current();
    return data && data.view && data.view.result ? data : null;
  }

  // 勇退のイベントがある局面 result（honor は勇退のときだけ出す画面）。見出しと札は引退の形の表示名（view.result.endingLabel）
  test('勇退：勇退の retired がある結果で、見出しと札が引退の形の表示名', function (ctx) {
    const data = resultOf();
    if (!data) return '画面の状態（view.result）が読めません';
    const r = data.view.result;
    const ev = ui.game.honorable(data.events);
    if (!ev) return 'イベントに勇退の retired がありません';
    if (data.view.phase !== 'result' || r.ending !== ev.ending) return '局面か引退の形が違います（' + data.view.phase + '・' + r.ending + '）';
    const row = (Dopa.config.career.endings || []).filter((e) => e.key === r.ending)[0];
    if (!row || row.label !== r.endingLabel) return 'view.result.endingLabel が config.career.endings の label と違います';
    const head = q(ctx.root, '.parts-head-title');
    if (text(head) !== r.endingLabel) return '見出しが「' + text(head) + '」';
    const big = q(ctx.root, '[data-ending-label]');
    if (text(big) !== r.endingLabel) return '札が「' + text(big) + '」';
    if (!text(q(ctx.root, '[data-farewell]'))) return '花道の文がありません';
    return ok(r.endingLabel);
  });

  // ふりかえり：最高位・通算の戦績・通算の防衛・引退時の年齢が view.result のまま。主ボタンは「次へ」でいちばん下
  test('勇退：最高位・戦績・防衛・年齢が view.result のまま、主ボタンは次へ', function (ctx) {
    const data = resultOf();
    if (!data) return '画面の状態（view.result）が読めません';
    const r = data.view.result;
    const best = q(ctx.root, '[data-best]');
    if (!best || text(best) !== r.bestTitleLabel || best.getAttribute('data-best') !== r.bestTitle) return '最高位が「' + text(best) + '」（' + r.bestTitleLabel + '）';
    const rec = q(ctx.root, '[data-record]');
    if (text(rec) !== ui.seniorCard.recordText(r.record)) return '戦績が「' + text(rec) + '」';
    const def = q(ctx.root, '[data-defenses]');
    if (!def || def.getAttribute('data-defenses') !== String(r.defenses) || text(def).indexOf(String(r.defenses)) !== 0) return '防衛の回数が「' + text(def) + '」（' + r.defenses + '）';
    const age = q(ctx.root, '[data-age]');
    if (!age || age.getAttribute('data-age') !== String(r.age) || text(age).indexOf(String(r.age)) !== 0) return '年齢が「' + text(age) + '」（' + r.age + '）';
    const name = q(ctx.root, '[data-name]');
    if (text(name) !== r.name) return '名前が「' + text(name) + '」';
    const primary = qa(ctx.root, '[data-primary]');
    if (primary.length !== 1 || primary[0].getAttribute('data-action') !== 'next') return '主ボタンが「次へ」ではありません';
    if (q(ctx.root, '[data-confirm]')) return '2回押しのボタンがあります';
    return ok(text(best) + '・' + text(rec) + '・' + text(def) + '・' + text(age));
  });
  // 勇退の花道（T-409）：見本 honor:walk は data-fx="honor" のまま止まり、花道（data-fx-scene="honor"）が中身の後ろにあり、
  // 花道の文と引退の形が見え、通算の記録は前の半分（切り上げ）だけが見えて残りは伏せてある（場所は取ってある）
  test('勇退：花道の段（data-fx）が draft.fx のまま（T-409）', function (ctx) {
    const data = resultOf();
    if (!data) return '画面の状態（view.result）が読めません';
    const r = fxStage(ctx, data, 'honor');
    if (r.done) return r.done;
    const scene = q(ctx.root, '[data-fx-scene="honor"]');
    if (!scene) return '花道がありません';
    if (getComputedStyle(scene).zIndex !== '-1') return '花道が中身の後ろにありません';
    if (!shown(q(ctx.root, '[data-farewell]'))) return '花道の文が見えません';
    if (!shown(q(ctx.root, '[data-ending-label]'))) return '引退の形が見えません';
    const rows = Array.from(qa(ctx.root, '[data-facts] > .nt-fact'));
    const want = Math.ceil(rows.length / 2);
    const seen = rows.filter(shown).length;
    if (seen !== want) return '見えている通算の記録が ' + seen + '行（' + rows.length + '行の前の半分は ' + want + '行）';
    for (let i = 0; i < rows.length; i++) if (shown(rows[i]) !== i < want) return (i + 1) + '行目の出方が順になっていません';
    return ok('段 honor：通算の記録 ' + seen + '/' + rows.length + '行');
  });

  // 花道の文は語のまとまりの小箱のあいだでだけ折れる（T-506d。parts.phrases のふつうの形。折れるなら読点のあと）
  test('花道：花道の文が語の切れ目でだけ折れる（T-506d）', (ctx) => ui.phraseText(ctx.root, '.hn-farewell'));
})(globalThis);
