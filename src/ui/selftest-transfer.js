'use strict';
// ジムの移籍の話の画面だけの自己テスト（T-213）。検査用の1枚（dist/index.test.html）にだけ入る。
// 全画面に共通の項目は src/ui/selftest.js、登録口は src/ui/testapi.js。
// 正は view（Dopa.ui.game.current() の data.view。view.current）と config。画面がそれをそのまま出しているかを見る。
// DOM を書き換える確かめ（ボタンを押すなど）はしない（撮る画像が変わるため。押したときの動きは e2e が確かめる）。
// ただし文の折れの項目（T-506d）だけは、2回押しのボタンを1回押して構えた注意の文を見て、見たあとすぐ押す前に戻す（ui.phraseArmed）。
// 長いジム名の項目（T-521）は、カードの写しを見えない所に置いて測り、すぐ消す（画面のカードそのものは書き換えない）。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = Dopa.ui,
    text = ui.textOf,
    findKey = ui.findKey,
    test = (name, fn) => ui.registerSelfTest(name, fn, { screen: 'transfer' }),
    ok = ui.ok,
    NO_STATE = ui.NO_STATE,
    q = ui.q,
    qa = ui.qa;

  const dataOf = () => ui.phaseData('transfer', true);

  // 誘ってきたジム：名前と種類は view.current、★4項目は config.gymStars の名前と順で config.gyms の stars（★がないジムは trainingNote）
  test('移籍の話：誘ってきたジムの名前・種類・★4項目が view と config のまま', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const c = data.view.current;
    const def = findKey(Dopa.config.gyms, c.gym);
    if (!def) return 'ジムが config にありません: ' + c.gym;
    const card = q(ctx.root, '[data-offer]');
    if (!card || card.getAttribute('data-offer') !== c.gym) return 'カードの目印が view.current.gym と違います';
    if (text(q(card, '[data-gym-name]')) !== c.name) return 'ジムの名前が「' + text(q(card, '[data-gym-name]')) + '」（view は ' + c.name + '）';
    if (text(q(card, '[data-kind]')) !== c.label) return '種類が view.current.label と違います';
    if (text(q(card, '[data-note]')) !== def.note) return 'ひとことが config.gyms の note と違います';
    const items = qa(card, '[data-star]');
    const want = Dopa.config.gymStars.filter((s) => s.key in def.stars);
    if (items.length !== want.length) return '★の項目が ' + items.length + '個（config から ' + want.length + '個）';
    for (let i = 0; i < want.length; i++) {
      const item = items[i];
      if (item.getAttribute('data-star') !== want[i].key) return '★の並びが config.gymStars と違います';
      if (text(q(item, '[data-label]')) !== want[i].label) return '★の項目名が config.gymStars と違います: ' + want[i].key;
      const n = def.stars[want[i].key];
      if (n === null) {
        if (text(q(item, '[data-star-word]')) !== def.trainingNote) return '★のないジムの言い方が config.gyms の trainingNote と違います';
      } else {
        const v = q(item, '[data-star-count]');
        if (!v || v.getAttribute('data-star-count') !== String(n)) return '★の数が config と違います: ' + want[i].key;
        const on = q(v, '.tr-star-on');
        if (!on || text(on) !== '★'.repeat(n)) return '★の数の見た目が違います: ' + want[i].key;
      }
    }
    if (card.matches('button') || card.closest('button')) return 'カードが押せるボタンになっています';
    return ok(c.name + '（' + c.label + '）');
  });

  // ★4項目の欄（T-520）：どの項目も、中身（項目名・★・言葉。文字の箱で測る）の右端が自分の列を越えず、次の列に重ならず、
  // カードの内側（枠と余白の内側）に収まる。練習の★の代わりに言葉の入るジム（根性ジム「回復力次第」・出稽古ジム「毎期抽選」）で
  // 列が中身より細くなる形を見る（共通の「はみ出しなし」は中身の幅を整数で比べるので、1px 未満の差と列の重なりを見ない）
  const STAR_SLACK_PX = 0.5;
  test('移籍の話：★4項目の名前・★・言葉が列とカードに収まる（T-520）', function (ctx) {
    const card = q(ctx.root, '[data-offer]');
    const stars = card && q(card, '[data-stars]');
    if (!stars) return '★の欄がありません';
    const cs = getComputedStyle(card);
    const cr = card.getBoundingClientRect();
    const innerL = cr.left + parseFloat(cs.borderLeftWidth) + parseFloat(cs.paddingLeft);
    const innerR = cr.right - parseFloat(cs.borderRightWidth) - parseFloat(cs.paddingRight);
    const range = document.createRange();
    const bad = [];
    let prevRight = null;
    let room = Infinity;
    for (const item of qa(stars, '[data-star]')) {
      const key = item.getAttribute('data-star');
      const col = item.getBoundingClientRect();
      range.selectNodeContents(item);
      const box = range.getBoundingClientRect();
      room = Math.min(room, innerR - box.right);
      if (box.right > col.right + STAR_SLACK_PX) bad.push(key + ' 中身の右端が列を ' + (box.right - col.right).toFixed(1) + 'px 越える');
      if (box.right > innerR + STAR_SLACK_PX) bad.push(key + ' 中身の右端がカードの内側を ' + (box.right - innerR).toFixed(1) + 'px 越える');
      if (box.left < innerL - STAR_SLACK_PX) bad.push(key + ' 中身の左端がカードの内側より左');
      if (prevRight !== null && col.left < prevRight - STAR_SLACK_PX) bad.push(key + ' 前の列の中身に ' + (prevRight - col.left).toFixed(1) + 'px 重なる');
      prevRight = box.right;
    }
    if (bad.length) return bad.join('、');
    return ok(card.getAttribute('data-offer') + '・カードの右の残り ' + room.toFixed(1) + 'px');
  });

  // 長いジム名（T-521。D-179・D-180）：5つのジムそれぞれのいちばん長い名前（頭2字＋config.gyms の nameSuffixes のいちばん長いもの）と
  // 種類の札で、名前の全部の字がカードの内側に見え、札と重ならない（名前の字の箱の右端 ≦ 札の左端）、字は 17px 以上で1行、省略も隠しもしない。
  // 見本に出る名前に頼らない（見本は1つのジムの1つの名前しか出ない）。撮る画像を変えないよう、カードの写しを同じ幅で見えない所
  // （position:absolute・visibility:hidden）に置いて測り、すぐ消す（selftest.js の文字の幅の測りと同じ考え）。
  // 写しの名前には、画面と同じく文字数（--tr-len）を置く。画面がほんとうに置いているかは、いまのカードの名前の字が同じ名前と札の写しと
  // 同じ大きさかで見る（置き忘れると CSS は 17px にするので、今の大きさの名前でも字が違って気づく）。
  // 頭はエンジン（src/engine/gym.js の PREFIX。外から読めない）のいちばん長い2字に合わせた決まりの字
  const LONG_HEAD = '青嵐';
  const NAME_MIN_PX = 17;
  const NAME_SLACK_PX = 0.5;
  const charLen = (s) => Array.from(s || '').length;
  function longestGymName(def) {
    let best = '';
    for (const s of def.nameSuffixes || []) if (charLen(s) > charLen(best)) best = s;
    return LONG_HEAD + best;
  }
  function measureLongName(card, def, name, kind) {
    const probe = card.cloneNode(true);
    probe.className = 'tr-card tr-card-' + def.key;
    probe.removeAttribute('data-offer');
    probe.setAttribute('aria-hidden', 'true');
    probe.style.cssText = 'position:absolute;left:0;top:0;visibility:hidden;box-sizing:border-box;width:' + card.getBoundingClientRect().width + 'px';
    const n = q(probe, '[data-gym-name]');
    const k = q(probe, '[data-kind]');
    n.textContent = name;
    n.style.setProperty('--tr-len', String(charLen(name)));
    k.textContent = kind;
    card.parentNode.insertBefore(probe, card.nextSibling);
    try {
      const cs = getComputedStyle(probe);
      const pr = probe.getBoundingClientRect();
      const innerL = pr.left + parseFloat(cs.borderLeftWidth) + parseFloat(cs.paddingLeft);
      const innerR = pr.right - parseFloat(cs.borderRightWidth) - parseFloat(cs.paddingRight);
      const range = document.createRange();
      range.selectNodeContents(n);
      const box = range.getBoundingClientRect();
      const lines = Array.from(range.getClientRects()).filter((r) => r.width > 0);
      const kb = k.getBoundingClientRect();
      const ns = getComputedStyle(n);
      const fs = parseFloat(ns.fontSize);
      const bad = [];
      const gap = kb.left - box.right;
      if (gap < -NAME_SLACK_PX) bad.push('札に ' + (-gap).toFixed(1) + 'px 重なる');
      if (box.right > innerR + NAME_SLACK_PX) bad.push('カードの内側を右へ ' + (box.right - innerR).toFixed(1) + 'px 越える');
      if (box.left < innerL - NAME_SLACK_PX) bad.push('カードの内側より左');
      if (fs < NAME_MIN_PX - 0.01) bad.push('字が ' + fs.toFixed(1) + 'px（' + NAME_MIN_PX + 'px より小さい）');
      if (lines.length !== 1 || box.height > fs * 2) bad.push('1行でない');
      if (ns.textOverflow === 'ellipsis' || ns.overflowX !== 'visible') bad.push('省略か隠しがある');
      return { key: def.key, name: name, gap: gap, fs: fs, bad: bad };
    } finally {
      probe.remove();
    }
  }
  test('移籍の話：どのジムのいちばん長い名前もカードに収まり札と重ならない（T-521）', function (ctx) {
    const card = q(ctx.root, '[data-offer]');
    const real = card && q(card, '[data-gym-name]');
    if (!real || !q(card, '[data-kind]')) return 'ジムの名前か種類の札がありません';
    const rows = Dopa.config.gyms.map((def) => measureLongName(card, def, longestGymName(def), def.label));
    const bad = rows.filter((r) => r.bad.length).map((r) => r.key + '「' + r.name + '」' + r.bad.join('・'));
    if (bad.length) return bad.join('、');
    // いまのカードの名前の字が、同じ名前と札の写しと同じ大きさ（画面が写しと同じ形で文字数〔--tr-len〕を置いている）
    const def0 = findKey(Dopa.config.gyms, card.getAttribute('data-offer')) || Dopa.config.gyms[0];
    const same = measureLongName(card, def0, text(real), text(q(card, '[data-kind]')));
    const realFs = parseFloat(getComputedStyle(real).fontSize);
    if (Math.abs(realFs - same.fs) > 0.01) return 'いまのカードの名前の字が ' + realFs.toFixed(2) + 'px（同じ名前の写しは ' + same.fs.toFixed(2) + 'px。--tr-len は「' + real.style.getPropertyValue('--tr-len') + '」）';
    return ok(rows.map((r) => r.key + ' ' + charLen(r.name) + '字 ' + r.fs.toFixed(1) + 'px あき' + r.gap.toFixed(1)).join('・'));
  });

  // いまのジム（選手の1行。view.gym）と、項目の表：移った期の練習の伸び（config.gymTransfer.trainingRate）、序列（config.gyms の hasRank）、断ったら
  test('移籍の話：練習の伸び・序列・断ったときが config のとおり', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const c = data.view.current;
    const def = findKey(Dopa.config.gyms, c.gym);
    const cur = q(ctx.root, '[data-current-gym]');
    if (!cur || cur.getAttribute('data-current-gym') !== data.view.gym.key || text(cur).indexOf(data.view.gym.name) < 0) return 'いまのジムが view.gym と違います';
    const rate = Dopa.config.gymTransfer.trainingRate;
    const tr = q(ctx.root, '[data-training-rate]');
    if (!tr || Number(tr.getAttribute('data-training-rate')) !== rate || text(tr).indexOf(String(rate)) < 0) return '練習の伸びが config.gymTransfer.trainingRate と違います（' + text(tr) + '）';
    const rank = q(ctx.root, '[data-rank-reset]');
    if (!rank || rank.getAttribute('data-rank-reset') !== (def && def.hasRank ? 'yes' : 'no')) return '序列の行が config.gyms の hasRank と違います';
    if (!q(ctx.root, '[data-refuse-note]')) return '断ったときの行がありません';
    const reason = q(ctx.root, '[data-reason]');
    if (!reason || reason.getAttribute('data-reason') !== c.at || !text(reason)) return '話が来たわけが view.current.at と違います';
    // 文は config.gymTransfer.reasonLabels の at のキー（ないときは none。T-308。画面に文の表を持たない）
    const labels = Dopa.config.gymTransfer.reasonLabels;
    const wantReason = Object.prototype.hasOwnProperty.call(labels, c.at) ? labels[c.at] : labels.none;
    if (text(reason) !== wantReason) return '話が来たわけが「' + text(reason) + '」（config.gymTransfer.reasonLabels は ' + wantReason + '）';
    return ok(text(tr) + '・序列 ' + text(rank));
  });

  // ボタン：「断って残る」（answer no）が主ボタンでいちばん下、「移籍する」（answer yes）は2回押しで主ボタンの上
  test('移籍の話：断って残るが主ボタンでいちばん下、移籍するは上の段で2回押し', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const has = (yes) => data.actions.some((a) => a.type === 'answer' && a.yes === yes);
    if (!has(true) || !has(false)) return 'actions に answer の yes・no がありません';
    const primary = ui.primaryOne(ctx.root);
    if (typeof primary === 'string') return primary;
    const p = primary[0];
    if (p.getAttribute('data-action') !== 'stay' || text(p) !== '断って残る') return '主ボタンが「' + text(p) + '」';
    const go = q(ctx.root, '[data-action="transfer"]');
    if (!go) return '移籍するがありません';
    if (!go.hasAttribute('data-confirm')) return '移籍するが2回押しではありません';
    if (go.hasAttribute('data-primary')) return '移籍するが主ボタンです';
    if (go.getBoundingClientRect().bottom > p.getBoundingClientRect().top + 1) return '移籍するが主ボタンより下にあります';
    if (!q(ctx.root, '[data-confirm-note]')) return '2回押しの注意の文がありません';
    if (q(ctx.root, '[data-action="back"]')) return '戻るがあります';
    const below = ui.belowProblem(ctx.root, p, '主ボタン');
    if (below) return below;
    return ok('主ボタン「' + text(p) + '」・上の段「' + text(go) + '」');
  });

  // 誘いの理由（ふつうの形）・ジムのひとこと・2回押しの注意の文（行を詰める形）は、語のまとまりの小箱のあいだでだけ折れる
  // （T-506d。D-172 (2)）。注意の文は「移籍する」を1回押して構えた文も見て、もとに戻す
  test('移籍：理由・ひとこと・注意の文が語の切れ目でだけ折れる（T-506d）', (ctx) =>
    ui.allOk([
      () => ui.phraseText(ctx.root, '.tr-reason'),
      () => ui.phraseFill(ctx.root, '.tr-note'),
      () => ui.phraseFill(ctx.root, '.tr-confirm-note'),
      () => ui.phraseArmed(ctx.root, '.tr-confirm-note', ui.phraseFill),
    ]));
})(globalThis);
