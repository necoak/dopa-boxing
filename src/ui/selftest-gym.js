'use strict';
// ジム選択の画面だけの自己テスト（T-207）。検査用の1枚（dist/index.test.html）にだけ入る。
// 全画面に共通の項目は src/ui/selftest.js、登録口は src/ui/testapi.js。
// 正は view（Dopa.ui.game.current() の data.view）と config。画面がそれをそのまま出しているかを見る。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  function text(node) {
    return node ? (node.textContent || '').replace(/\s+/g, ' ').trim() : '';
  }

  function dataOf() {
    const data = ui.game.current();
    return data && data.view && data.view.phase === 'gym' ? data : null;
  }

  function findKey(list, key) {
    for (const x of list || []) if (x.key === key) return x;
    return null;
  }

  const pct = (rate) => Math.round(rate * 100) + '%';

  // カード3枚が view.choices のジムで、ジム名・種類・ひとこと・★4項目が view のまま。練習の★がないジムは言い方と倍率
  ui.registerSelfTest('ジム選択：カードの中身が view のまま（★と練習の言い方）', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const view = data.view;
    const cards = ctx.root.querySelectorAll('[data-gym]');
    if (cards.length !== view.choices.length || !cards.length) return 'カードが ' + cards.length + '枚（view は ' + view.choices.length + '枚）';
    const words = [];
    for (const card of cards) {
      const c = findKey(view.choices, card.getAttribute('data-gym'));
      if (!c) return 'view にないジムのカード: ' + card.getAttribute('data-gym');
      if (text(card.querySelector('[data-gym-name]')) !== c.name) return c.key + ' のジム名が違います';
      if (text(card.querySelector('[data-kind]')) !== c.label) return c.key + ' の種類が違います';
      if (text(card.querySelector('[data-note]')) !== c.note) return c.key + ' のひとことが違います';
      // ★の項目の名前と並びは config.gymStars。view の stars のキーと同じ組であること
      const items = Dopa.config.gymStars;
      const stars = card.querySelectorAll('[data-star]');
      if (Object.keys(c.stars).slice().sort().join(',') !== items.map((x) => x.key).sort().join(',')) return c.key + ' の view の★のキーが config.gymStars と違います';
      if (stars.length !== items.length) return c.key + ' の★の項目が ' + stars.length + '個（config.gymStars は ' + items.length + '個）';
      for (let i = 0; i < items.length; i++) {
        const k = items[i].key;
        const cell = stars[i];
        if (cell.getAttribute('data-star') !== k) return c.key + ' の★の並びが config.gymStars と違います';
        if (text(cell.querySelector('.gy-star-name')) !== items[i].label) return c.key + ' の★の名前「' + text(cell.querySelector('.gy-star-name')) + '」が config.gymStars の ' + items[i].label + ' と違います';
        const n = c.stars[k];
        if (n === null) {
          const want = c.trainingNote;
          const got = text(cell.querySelector('[data-star-word]'));
          if (!want || got !== want) return c.key + ' の ' + k + ' が「' + got + '」（view の trainingNote は ' + want + '）';
          words.push(c.label + ' ' + got);
        } else {
          if (k === 'training' && c.trainingNote !== null) return c.key + ' は練習の★があるのに view の trainingNote が null ではありません';
          const v = cell.querySelector('[data-star-count]');
          if (!v || v.getAttribute('data-star-count') !== String(n) || text(v.querySelector('.gy-star-on')) !== '★'.repeat(n)) return c.key + ' の ' + k + ' の★が view（' + n + '）と違います';
        }
      }
      const def = findKey(Dopa.config.gyms, c.key);
      const rate = card.querySelector('[data-training-rate]');
      if (def && def.trainingByRecovery) {
        if (!rate || text(rate) !== '×' + Number(c.trainingRate.toFixed(2))) return c.key + ' の練習の倍率が「' + text(rate) + '」（view は ' + c.trainingRate + '）';
      } else if (rate) return c.key + ' に練習の倍率が出ています';
    }
    return { ok: true, detail: words.join('・') || '練習の★はすべて★' };
  }, { screen: 'gym' });

  // 序列のあるジムだけに「エース N%・二番手以上 N%」（aceChance・secondChance をそのまま%に）
  ui.registerSelfTest('ジム選択：序列のあるジムだけに目安の%', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const shown = [];
    for (const c of data.view.choices) {
      const card = ctx.root.querySelector('[data-gym="' + c.key + '"]');
      const chance = card && card.querySelector('[data-chance]');
      if (c.aceChance === null) {
        if (chance) return c.key + '（序列なし）に目安が出ています';
        continue;
      }
      if (!chance) return c.key + ' に目安がありません';
      const ace = text(chance.querySelector('[data-ace]'));
      const second = text(chance.querySelector('[data-second]'));
      if (ace !== pct(c.aceChance) || second !== pct(c.secondChance)) return c.key + ' の目安が エース ' + ace + '・二番手以上 ' + second + '（view は ' + c.aceChance + '・' + c.secondChance + '）';
      // 立場の名前は config.gymRank の ace・second の label（T-308。画面に立場の名前を書かない）
      const R = Dopa.config.gymRank;
      const wantInfo = R.ace.label + ' ' + pct(c.aceChance) + '・' + R.second.label + '以上 ' + pct(c.secondChance);
      if (text(chance.querySelector('.gy-info-value')) !== wantInfo) return c.key + ' の目安の言い方が「' + text(chance.querySelector('.gy-info-value')) + '」（config の立場の名前で ' + wantInfo + '）';
      shown.push(c.label + ' ' + ace + '・' + second);
    }
    return shown.length ? { ok: true, detail: shown.join(' / ') } : '目安がひとつもありません';
  }, { screen: 'gym' });

  // 確認の要るカードだけが2回押し。いちばん下は確認の要らないカードで主ボタン（町ジムに確認が要らなければ町ジム）
  ui.registerSelfTest('ジム選択：確認の要るカードは2回押しで、いちばん下は確認の要らない主ボタン', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const view = data.view;
    for (const c of view.choices) {
      const card = ctx.root.querySelector('[data-gym="' + c.key + '"]');
      if (!!c.needsConfirm !== card.hasAttribute('data-confirm')) return c.key + ' の2回押しの印が view（needsConfirm ' + c.needsConfirm + '）と違います';
      if (!!c.needsConfirm !== !!card.querySelector('[data-confirm-text]')) return c.key + ' の注意の行が違います';
    }
    const cards = Array.prototype.slice.call(ctx.root.querySelectorAll('[data-gym]'));
    const last = cards[cards.length - 1];
    const lowest = cards.reduce((a, b) => (b.getBoundingClientRect().bottom > a.getBoundingClientRect().bottom ? b : a));
    if (lowest !== last) return 'いちばん下に見えるカードが並びの最後ではありません';
    if (!last.hasAttribute('data-primary')) return 'いちばん下のカードが主ボタンではありません';
    if (last.hasAttribute('data-confirm')) return 'いちばん下のカードが2回押しです';
    const town = findKey(view.choices, 'town');
    if (town && !town.needsConfirm && last.getAttribute('data-gym') !== 'town') return '町ジムに確認が要らないのに、いちばん下が ' + last.getAttribute('data-gym');
    for (const node of ctx.root.querySelectorAll('#app *')) {
      if (last.contains(node) || node.contains(last)) continue;
      const r = node.getBoundingClientRect();
      if (r.height > 0 && r.bottom > last.getBoundingClientRect().bottom + 1) return '「' + text(node).slice(0, 12) + '」がいちばん下のカードより下にあります';
    }
    return { ok: true, detail: 'いちばん下は ' + last.getAttribute('data-gym') };
  }, { screen: 'gym' });

  // 構え（data-armed）：見本 gym:confirm は金満ジムだけが構えていて、注意の行が「もう一度押すと」。ほかは構えがない
  ui.registerSelfTest('ジム選択：1回押したカードだけが確かめの見た目', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const armed = ctx.root.querySelectorAll('[data-armed]');
    const want = data.draft && data.draft.armed;
    if (!want) return armed.length ? '押していないのに構えたカードがあります' : { ok: true, detail: '構えなし' };
    if (armed.length !== 1 || armed[0].getAttribute('data-gym') !== want) return '構えたカードが ' + armed.length + '枚（狙いは ' + want + ' の1枚）';
    const line = text(armed[0].querySelector('[data-confirm-text]'));
    if (line.indexOf('もう一度押すと') < 0) return '構えたカードの注意の行が「' + line + '」';
    for (const other of ctx.root.querySelectorAll('[data-confirm-text]')) {
      if (armed[0].contains(other)) continue;
      if (text(other).indexOf('もう一度押すと') >= 0) return 'ほかのカードの注意の行も替わっています';
    }
    return { ok: true, detail: want + '：' + line };
  }, { screen: 'gym' });

  // 「戻る」は back があるときだけ（ジム選択は1期目の前なので、いつもある）
  ui.registerSelfTest('ジム選択：戻るがある', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const hasBack = !!ui.game.find(data, (a) => a.type === 'back');
    const shown = !!ctx.root.querySelector('[data-action="back"]');
    return hasBack === shown || '戻るの有無が出せる操作と違います（back ' + hasBack + '・出ている ' + shown + '）';
  }, { screen: 'gym' });

  // 「前回」の印（T-309）：data.last があるときだけ、前回と同じ種類のジムのカードに印（候補に出なかった種類には付けない）。
  // 印のカードは構えた状態にしない（見本 last は構えなし）。札はほかのカード・説明の行・カードの中の文字に重ならない
  ui.registerSelfTest('ジム選択：「前回」の印は前回と同じ種類のジムのカードだけ（構えない）', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const last = data.last || null;
    const want = [];
    if (last) for (const c of data.view.choices) if (c.key === last.gym && ui.game.find(data, (a) => a.type === 'chooseGym' && a.gym === c.key)) want.push(c.key);
    if ((ctx.params && ctx.params.preset) === 'last') {
      if (want.length !== 1) return '見本 last なのに印を付けるジムが ' + want.length + '枚';
      if (ctx.root.querySelector('[data-armed]')) return '見本 last で構えたカードがあります';
    } else if (last) return '見本 last でないのに data.last があります';
    const cards = Array.prototype.slice.call(ctx.root.querySelectorAll('[data-gym]'));
    const others = Array.prototype.slice.call(ctx.root.querySelectorAll('[data-lead], [data-action="back"]'));
    const armed = data.draft && data.draft.armed;
    const bad = ui.lastMarkProblems(cards.filter((n) => n.getAttribute('data-gym') !== armed), (n) => n.getAttribute('data-gym'), want.filter((k) => k !== armed), others);
    return bad.length ? bad.join(' / ') : { ok: true, detail: want.length ? '印 ' + want.join(',') : '印なし（data.last なし）' };
  }, { screen: 'gym' });
})(typeof globalThis !== 'undefined' ? globalThis : this);
