'use strict';
// ジムの移籍の話の画面だけの自己テスト（T-213）。検査用の1枚（dist/index.test.html）にだけ入る。
// 全画面に共通の項目は src/ui/selftest.js、登録口は src/ui/testapi.js。
// 正は view（Dopa.ui.game.current() の data.view。view.current）と config。画面がそれをそのまま出しているかを見る。
// DOM を書き換える確かめ（ボタンを押すなど）はしない（撮る画像が変わるため。押したときの動きは e2e が確かめる）。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  function text(node) {
    return node ? (node.textContent || '').replace(/\s+/g, ' ').trim() : '';
  }

  function findKey(list, key) {
    for (const x of list || []) if (x.key === key) return x;
    return null;
  }

  function dataOf() {
    const data = ui.game.current();
    return data && data.view && data.view.phase === 'transfer' && data.view.current ? data : null;
  }

  // 誘ってきたジム：名前と種類は view.current、★4項目は config.gymStars の名前と順で config.gyms の stars（★がないジムは trainingNote）
  ui.registerSelfTest('移籍の話：誘ってきたジムの名前・種類・★4項目が view と config のまま', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const c = data.view.current;
    const def = findKey(Dopa.config.gyms, c.gym);
    if (!def) return 'ジムが config にありません: ' + c.gym;
    const card = ctx.root.querySelector('[data-offer]');
    if (!card || card.getAttribute('data-offer') !== c.gym) return 'カードの目印が view.current.gym と違います';
    if (text(card.querySelector('[data-gym-name]')) !== c.name) return 'ジムの名前が「' + text(card.querySelector('[data-gym-name]')) + '」（view は ' + c.name + '）';
    if (text(card.querySelector('[data-kind]')) !== c.label) return '種類が view.current.label と違います';
    if (text(card.querySelector('[data-note]')) !== def.note) return 'ひとことが config.gyms の note と違います';
    const items = card.querySelectorAll('[data-star]');
    const want = Dopa.config.gymStars.filter((s) => s.key in def.stars);
    if (items.length !== want.length) return '★の項目が ' + items.length + '個（config から ' + want.length + '個）';
    for (let i = 0; i < want.length; i++) {
      const item = items[i];
      if (item.getAttribute('data-star') !== want[i].key) return '★の並びが config.gymStars と違います';
      if (text(item.querySelector('[data-label]')) !== want[i].label) return '★の項目名が config.gymStars と違います: ' + want[i].key;
      const n = def.stars[want[i].key];
      if (n === null) {
        if (text(item.querySelector('[data-star-word]')) !== def.trainingNote) return '★のないジムの言い方が config.gyms の trainingNote と違います';
      } else {
        const v = item.querySelector('[data-star-count]');
        if (!v || v.getAttribute('data-star-count') !== String(n)) return '★の数が config と違います: ' + want[i].key;
        const on = v.querySelector('.tr-star-on');
        if (!on || text(on) !== '★'.repeat(n)) return '★の数の見た目が違います: ' + want[i].key;
      }
    }
    if (card.matches('button') || card.closest('button')) return 'カードが押せるボタンになっています';
    return { ok: true, detail: c.name + '（' + c.label + '）' };
  }, { screen: 'transfer' });

  // いまのジム（選手の1行。view.gym）と、項目の表：移った期の練習の伸び（config.gymTransfer.trainingRate）、序列（config.gyms の hasRank）、断ったら
  ui.registerSelfTest('移籍の話：練習の伸び・序列・断ったときが config のとおり', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const c = data.view.current;
    const def = findKey(Dopa.config.gyms, c.gym);
    const cur = ctx.root.querySelector('[data-current-gym]');
    if (!cur || cur.getAttribute('data-current-gym') !== data.view.gym.key || text(cur).indexOf(data.view.gym.name) < 0) return 'いまのジムが view.gym と違います';
    const rate = Dopa.config.gymTransfer.trainingRate;
    const tr = ctx.root.querySelector('[data-training-rate]');
    if (!tr || Number(tr.getAttribute('data-training-rate')) !== rate || text(tr).indexOf(String(rate)) < 0) return '練習の伸びが config.gymTransfer.trainingRate と違います（' + text(tr) + '）';
    const rank = ctx.root.querySelector('[data-rank-reset]');
    if (!rank || rank.getAttribute('data-rank-reset') !== (def && def.hasRank ? 'yes' : 'no')) return '序列の行が config.gyms の hasRank と違います';
    if (!ctx.root.querySelector('[data-refuse-note]')) return '断ったときの行がありません';
    const reason = ctx.root.querySelector('[data-reason]');
    if (!reason || reason.getAttribute('data-reason') !== c.at || !text(reason)) return '話が来たわけが view.current.at と違います';
    // 文は config.gymTransfer.reasonLabels の at のキー（ないときは none。T-308。画面に文の表を持たない）
    const labels = Dopa.config.gymTransfer.reasonLabels;
    const wantReason = Object.prototype.hasOwnProperty.call(labels, c.at) ? labels[c.at] : labels.none;
    if (text(reason) !== wantReason) return '話が来たわけが「' + text(reason) + '」（config.gymTransfer.reasonLabels は ' + wantReason + '）';
    return { ok: true, detail: text(tr) + '・序列 ' + text(rank) };
  }, { screen: 'transfer' });

  // ボタン：「断って残る」（answer no）が主ボタンでいちばん下、「移籍する」（answer yes）は2回押しで主ボタンの上
  ui.registerSelfTest('移籍の話：断って残るが主ボタンでいちばん下、移籍するは上の段で2回押し', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const has = (yes) => data.actions.some((a) => a.type === 'answer' && a.yes === yes);
    if (!has(true) || !has(false)) return 'actions に answer の yes・no がありません';
    const primary = ctx.root.querySelectorAll('[data-primary]');
    if (primary.length !== 1) return '主ボタンが ' + primary.length + '個';
    const p = primary[0];
    if (p.getAttribute('data-action') !== 'stay' || text(p) !== '断って残る') return '主ボタンが「' + text(p) + '」';
    const go = ctx.root.querySelector('[data-action="transfer"]');
    if (!go) return '移籍するがありません';
    if (!go.hasAttribute('data-confirm')) return '移籍するが2回押しではありません';
    if (go.hasAttribute('data-primary')) return '移籍するが主ボタンです';
    if (go.getBoundingClientRect().bottom > p.getBoundingClientRect().top + 1) return '移籍するが主ボタンより下にあります';
    if (!ctx.root.querySelector('[data-confirm-note]')) return '2回押しの注意の文がありません';
    if (ctx.root.querySelector('[data-action="back"]')) return '戻るがあります';
    const top = p.getBoundingClientRect().top;
    for (const n of ctx.root.querySelectorAll('#app *')) {
      if (p.contains(n) || n.contains(p)) continue;
      const r = n.getBoundingClientRect();
      if (r.height > 0 && r.bottom > top + 1) return '「' + text(n).slice(0, 12) + '」が主ボタンより下にあります';
    }
    return { ok: true, detail: '主ボタン「' + text(p) + '」・上の段「' + text(go) + '」' };
  }, { screen: 'transfer' });
})(typeof globalThis !== 'undefined' ? globalThis : this);
