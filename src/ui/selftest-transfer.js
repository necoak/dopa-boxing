'use strict';
// ジムの移籍の話の画面だけの自己テスト（T-213。M7 の T-729 で画面と一緒に作り直した）。検査用の1枚（dist/index.test.html）にだけ入る。
// 全画面に共通の項目は src/ui/selftest.js、登録口は src/ui/testapi.js。
// 正は view（Dopa.ui.game.current() の data.view。view.current）と Dopa.engine.forecast と config。画面がそれをそのまま出しているかを見る。
// DOM を書き換える確かめ（ボタンを押すなど）はしない（撮る画像が変わるため。押したときの動きは e2e が確かめる）。
// ただし文の折れの項目（T-506d）だけは、2回押しのボタンを1回押して構えた注意の文を見て、見たあとすぐ押す前に戻す（ui.phraseArmed）。
// 長いジム名の項目（T-521）は、ジムの欄の写しを見えない所に置いて測り、すぐ消す（画面そのものは書き換えない）。
// 見込みは画面が小分けに回す（ui.screenBusy）。自己テストはそれが終わってから始まる。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = Dopa.ui,
    text = ui.textOf,
    test = (name, fn) => ui.registerSelfTest(name, fn, { screen: 'transfer' }),
    ok = ui.ok,
    NO_STATE = ui.NO_STATE,
    q = ui.q,
    qa = ui.qa;

  const dataOf = () => ui.phaseData('transfer', true);

  test('移籍の話：いまの状態（級・戦績・総合と7能力）が view のまま', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const v = data.view;
    const box = q(ctx.root, '[data-state]');
    if (!box) return 'いまの状態の欄がありません';
    if (text(q(box, '[data-class]')) !== v.career.classLabel) return '級が「' + text(q(box, '[data-class]')) + '」';
    if (text(q(box, '[data-record]')) !== ui.seniorCard.recordText(v.career.record)) return '戦績が「' + text(q(box, '[data-record]')) + '」';
    const want = [['total', v.total, v.totalRank]].concat(v.abilities.map((a) => [a.key, a.value, a.rank]));
    const got = qa(box, '[data-ability]').map((n) => [n.getAttribute('data-ability'), text(q(n, '[data-value]')), text(q(n, '[data-rank]'))]);
    if (JSON.stringify(got) !== JSON.stringify(want.map((w) => [w[0], String(w[1]), w[2]]))) return '総合・能力が view と違います: ' + JSON.stringify(got);
    if (text(q(ctx.root, '[data-age]')) !== v.boxer.label) return '年齢が view.boxer.label と違います';
    return ok(text(q(box, '[data-class]')) + '・総合 ' + v.total);
  });

  test('移籍の話：左がいまのジム、右が誘ってきたジム（種類・名前・ひとことが view のまま）', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const c = data.view.current;
    const heads = qa(ctx.root, '[data-gym]');
    if (heads.length !== 2) return 'ジムの欄が ' + heads.length + '個';
    const want = [['now', c.now], ['offer', c]];
    for (let i = 0; i < 2; i++) {
      const [side, g] = want[i];
      const n = heads[i];
      if (n.getAttribute('data-side') !== side || n.getAttribute('data-gym') !== g.gym) return side + ' のジムが違います';
      if (text(q(n, '[data-kind]')) !== g.label || text(q(n, '[data-gym-name]')) !== g.name || text(q(n, '[data-trait]')) !== g.trait) return side + ' の種類・名前・ひとことが view と違います: ' + text(n);
    }
    if (!(heads[0].getBoundingClientRect().right <= heads[1].getBoundingClientRect().left + 0.5)) return '左右に並んでいません';
    return ok(c.now.name + ' → ' + c.name);
  });

  test('移籍の話：見込みとおすすめが Dopa.engine.forecast のまま（E60）', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const job = Dopa.engine.forecast(data.state);
    job.run(job.total);
    const f = job.view();
    const box = q(ctx.root, '[data-advice]');
    if (!box) return 'おすすめの欄がありません';
    if (box.getAttribute('data-advice') !== f.advice.key) return 'おすすめが ' + box.getAttribute('data-advice') + '（見込みは ' + f.advice.key + '）';
    if (text(q(box, '[data-advice-label]')) !== f.advice.label || text(q(box, '[data-advice-reason]')) !== f.advice.reason) return 'おすすめの言葉が違います: ' + text(box);
    const rows = qa(ctx.root, '[data-row]');
    if (rows.map((r) => r.getAttribute('data-row')).join() !== f.rows.map((r) => r.key).join()) return '行が違います: ' + rows.length;
    for (let i = 0; i < rows.length; i++) {
      const r = f.rows[i];
      if (rows[i].getAttribute('data-better') !== r.better) return r.key + ' の良し悪しが違います';
      if (text(q(rows[i], '.tr-row-name')) !== r.label) return r.key + ' の名前が違います';
      for (const side of ['now', 'offer']) {
        const got = text(q(rows[i], '[data-side="' + side + '"]'));
        const want = (r.better === side ? '▲' : '') + r[side].text;
        if (got !== want) return r.key + ' の ' + side + ' が「' + got + '」（' + want + '）';
      }
    }
    const tags = qa(ctx.root, '[data-advised]').map((n) => n.getAttribute('data-action')).join();
    const want = { offer: 'transfer', now: 'stay', same: '' }[f.advice.key];
    if (tags !== want) return 'おすすめの印のボタンが「' + tags + '」（' + want + '）';
    return ok(f.advice.label + '（' + f.advice.reason + '）');
  });

  test('移籍の話：良くなること・悪くなることが view.current.compare のまま（高さ700以上だけ見える）', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const got = [];
    for (const side of ['offer', 'now']) {
      const box = q(ctx.root, '[data-changes="' + side + '"]');
      if (!box) return side + ' の欄がありません';
      const want = data.view.current.compare.filter((r) => r.better === side);
      const items = qa(box, '[data-change]');
      if (items.map((n) => n.getAttribute('data-change')).join() !== want.map((r) => r.key).join()) return side + ' の項目が違います';
      for (let i = 0; i < want.length; i++) if (text(items[i]) !== want[i].label + want[i].offer) return want[i].key + ' が「' + text(items[i]) + '」';
      if (ui.isShown(box) !== ui.area().height >= ui.verticalGapFrom) return '高さ ' + ui.area().height + ' で' + (ui.isShown(box) ? '見えています' : '見えていません');
      got.push(want.length);
    }
    return ok('良くなる ' + got[0] + '・悪くなる ' + got[1]);
  });

  // 長いジム名（T-521。D-179・D-180）：5つのジムそれぞれのいちばん長い名前（頭2字＋config.gyms の nameSuffixes のいちばん長いもの）が、
  // 半分の幅の欄に1行で全部見え（はみ出さない・省略しない・隠さない）、13px 以上。見本に出る名前に頼らない。
  // 頭はエンジン（src/engine/gym.js の PREFIX。外から読めない）のいちばん長い2字に合わせた決まりの字
  const LONG_HEAD = '青嵐';
  const SLACK_PX = 0.5;
  test('移籍の話：どのジムのいちばん長い名前も欄に1行で収まる（T-521）', function (ctx) {
    const col = q(ctx.root, '[data-side="offer"][data-gym]');
    if (!col) return 'ジムの欄がありません';
    const out = [];
    for (const def of Dopa.config.gyms) {
      const long = LONG_HEAD + def.nameSuffixes.reduce((a, b) => (Array.from(b).length > Array.from(a).length ? b : a), '');
      const probe = col.cloneNode(true);
      probe.removeAttribute('data-gym');
      probe.setAttribute('aria-hidden', 'true');
      probe.style.cssText = 'position:absolute;left:0;top:0;visibility:hidden;width:' + col.getBoundingClientRect().width + 'px';
      const n = q(probe, '[data-gym-name]');
      n.textContent = long;
      n.style.setProperty('--tr-len', String(Array.from(long).length));
      q(probe, '[data-kind]').textContent = def.label;
      q(probe, '[data-trait]').textContent = def.trait;
      col.parentNode.appendChild(probe);
      try {
        const right = probe.getBoundingClientRect().right;
        const range = document.createRange();
        for (const sel of ['[data-gym-name]', '[data-kind]', '[data-trait]']) {
          const node = q(probe, sel);
          range.selectNodeContents(node);
          const b = range.getBoundingClientRect();
          if (b.right > right + SLACK_PX) return def.key + ' の' + sel + 'が ' + (b.right - right).toFixed(1) + 'px はみ出します';
        }
        const fs = parseFloat(getComputedStyle(n).fontSize);
        if (fs < 13 - 0.01) return def.key + ' の名前が ' + fs + 'px';
        out.push(def.key + ' ' + fs.toFixed(1) + 'px');
      } finally {
        probe.remove();
      }
    }
    return ok(out.join('・'));
  });

  // ボタン：「いまのジムに残る」（answer no）が主ボタンの場所（いちばん下）、「移籍する」（answer yes）は2回押しでその上。大きさは同じ
  test('移籍の話：残るがいちばん下、移籍するは上の段で2回押し。2つは同じ大きさ', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const has = (yes) => data.actions.some((a) => a.type === 'answer' && a.yes === yes);
    if (!has(true) || !has(false)) return 'actions に answer の yes・no がありません';
    const primary = ui.primaryOne(ctx.root);
    if (typeof primary === 'string') return primary;
    const p = primary[0];
    const word = (b) => text(b.firstElementChild);
    if (p.getAttribute('data-action') !== 'stay' || word(p) !== 'いまのジムに残る') return '主ボタンが「' + text(p) + '」';
    const go = q(ctx.root, '[data-action="transfer"]');
    if (!go || word(go) !== '移籍する') return '移籍するがありません';
    if (!go.hasAttribute('data-confirm')) return '移籍するが2回押しではありません';
    if (go.hasAttribute('data-primary')) return '移籍するが主ボタンです';
    const [a, b] = [go.getBoundingClientRect(), p.getBoundingClientRect()];
    if (a.bottom > b.top + 1) return '移籍するが主ボタンより下にあります';
    if (Math.abs(a.width - b.width) > 1 || Math.abs(a.height - b.height) > 1) return '2つのボタンの大きさが違います';
    if (!q(ctx.root, '[data-confirm-note]')) return '2回押しの注意の文がありません';
    if (q(ctx.root, '[data-action="back"]')) return '戻るがあります';
    return ui.belowProblem(ctx.root, p, '主ボタン') || ok('主ボタン「' + text(p) + '」・上の段「' + text(go) + '」');
  });

  // おすすめの理由と2回押しの注意の文は、語のまとまりの小箱のあいだでだけ折れる（T-506d。D-172 (2)）。注意の文は構えた文も見て、もとに戻す
  test('移籍：理由・注意の文が語の切れ目でだけ折れる（T-506d）', (ctx) =>
    ui.allOk([
      () => ui.phraseFill(ctx.root, '.tr-advice-reason'),
      () => ui.phraseFill(ctx.root, '.tr-confirm-note'),
      () => ui.phraseArmed(ctx.root, '.tr-confirm-note', ui.phraseFill),
    ]));
})(globalThis);
