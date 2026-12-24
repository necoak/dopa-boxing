'use strict';
// 先輩選択の画面だけの自己テスト（T-206）。検査用の1枚（dist/index.test.html）にだけ入る。
// 全画面に共通の項目は src/ui/selftest.js、登録口は src/ui/testapi.js。
// 正は view（Dopa.ui.game.current() の data.view。戦績は view.choices[].record、最高位は bestTitleLabel）と config。画面がそれをそのまま出しているかを見る。
// 選ぶ・外す・上限・合計が変わる【動き】は、押して確かめる必要があるので e2e（tests/e2e/）が見る。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = Dopa.ui,
    text = ui.textOf,
    test = (name, fn) => ui.registerSelfTest(name, fn, { screen: 'seniors' }),
    ok = ui.ok,
    NO_STATE = ui.NO_STATE,
    q = ui.q,
    qa = ui.qa;

  const dataOf = () => ui.phaseData('seniors');

  // 割合の書き方（画面とは別に書く。0.045 → +4.5%）
  function pct(rate) {
    return '+' + String(Math.round(rate * 1000) / 10) + '%';
  }

  // カードが view.choices の順にそろい、7項目（名前・評価ランク・最高位・戦績・特殊能力・相性・ボーナス）が出ている
  test('先輩選択：カードが保存した選手の順に並び、7項目が出ている', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const choices = data.view.choices;
    const cards = qa(ctx.root, '[data-senior]');
    if (cards.length !== choices.length) return 'カードが ' + cards.length + '枚（view は ' + choices.length + '人）';
    const titles = Dopa.config.career.titles;
    let belowSeen = 0;
    for (let i = 0; i < cards.length; i++) {
      const c = choices[i];
      const card = cards[i];
      const who = (i + 1) + '枚目';
      if (card.getAttribute('data-senior') !== c.id) return who + 'の id が ' + card.getAttribute('data-senior') + '（view は ' + c.id + '）';
      if (text(q(card, '[data-name]')) !== c.name) return who + 'の名前が違います';
      if (text(q(card, '[data-rank]')) !== c.rank) return who + 'の評価ランクが「' + text(q(card, '[data-rank]')) + '」（view は ' + c.rank + '）';
      const best = q(card, '[data-best]');
      if (!best || best.getAttribute('data-best') !== c.bestTitle || !text(best)) return who + 'の最高位がありません';
      if (!c.bestTitleLabel || text(best) !== c.bestTitleLabel) return who + 'の最高位が「' + text(best) + '」（view は ' + c.bestTitleLabel + '）';
      const title = titles.filter((t) => t.key === c.bestTitle)[0];
      if (title && c.bestTitleLabel !== title.label) return who + 'の最高位の表示名 ' + c.bestTitleLabel + ' が config の王座名 ' + title.label + ' と違います';
      // 王座に届かない最高位（ranked・none）は config.career.belowTitleLabels の言葉（T-308。T-221 の qa の小さな課題）
      if (!title) {
        const below = Dopa.config.career.belowTitleLabels;
        const want = Object.prototype.hasOwnProperty.call(below, c.bestTitle) ? below[c.bestTitle] : below.none;
        if (c.bestTitleLabel !== want || text(best) !== want) return who + 'の最高位「' + text(best) + '」（' + c.bestTitle + '）が config の王座に届かない言い方 ' + want + ' と違います';
        belowSeen++;
      }
      if (!!title !== card.hasAttribute('data-champion')) return who + 'の王座経験者の印が違います';
      const r = c.record;
      if (!r) return who + 'の戦績が view.choices[].record にありません';
      const want = r.w + '勝' + r.l + '敗' + r.d + '分 ' + r.ko + 'KO';
      if (text(q(card, '[data-record]')) !== want) return who + 'の戦績が「' + text(q(card, '[data-record]')) + '」（view は ' + want + '）';
      const perks = Array.prototype.map.call(qa(card, '[data-perk]'), (n) => n.getAttribute('data-perk'));
      if (perks.join(',') !== c.perks.join(',')) return who + 'の特殊能力が ' + perks.join(',') + '（view は ' + c.perks.join(',') + '）';
      if (!c.perks.length && !q(card, '[data-perk-none]')) return who + 'に特殊能力が「なし」と出ていません';
      for (const n of qa(card, '[data-perk]')) if (!text(n) || text(n) === n.getAttribute('data-perk')) return who + 'の特殊能力 ' + n.getAttribute('data-perk') + ' の名前が出ていません';
      const aff = q(card, '[data-affinity]');
      if (!aff || aff.getAttribute('data-affinity') !== c.affinity || text(aff).indexOf(c.affinityLabel) !== 0) return who + 'の相性が「' + text(aff) + '」（view は ' + c.affinityLabel + '）';
      if (text(q(card, '[data-bonus]')) !== pct(c.bonus)) return who + 'のボーナスが「' + text(q(card, '[data-bonus]')) + '」（view は ' + pct(c.bonus) + '）';
    }
    return ok(cards.length + '枚（王座に届かない最高位 ' + belowSeen + '枚）');
  });

  // 選びかけ（見本は data.draft.ids）に印があり、合計は試しにかけた先の view.seniorBonus、主ボタンは人数を入れた言い方
  test('先輩選択：選んだカードに印、合計は view の値、主ボタンの言い方', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const ids = data.draft && Array.isArray(data.draft.ids) ? data.draft.ids : [];
    const on = Array.prototype.map.call(qa(ctx.root, '[data-senior][data-selected]'), (n) => n.getAttribute('data-senior'));
    if (on.slice().sort().join(',') !== ids.slice().sort().join(',')) return '選んだカードが ' + on.join(',') + '（狙いは ' + ids.join(',') + '）';
    for (const n of qa(ctx.root, '[data-senior]')) {
      const pressed = n.hasAttribute('data-selected') ? 'true' : 'false';
      if (n.getAttribute('aria-pressed') !== pressed) return n.getAttribute('data-senior') + ' の aria-pressed が違います';
    }
    const primary = ui.primaryOne(ctx.root);
    if (typeof primary === 'string') return primary;
    const label = text(primary[0]);
    const wantLabel = ids.length ? '先輩' + ids.length + '人と進む' : '先輩なしで進む';
    if (label !== wantLabel) return '主ボタンが「' + label + '」（狙いは ' + wantLabel + '）';
    if (!data.view.choices.length) return ok(label);
    const after = ui.game.preview(data, { type: 'chooseSeniors', ids: ids });
    if (!after) return '選んだ組が試しにかけられません';
    const total = text(q(ctx.root, '[data-total]'));
    if (total !== pct(after.seniorBonus)) return '合計が「' + total + '」（view は ' + pct(after.seniorBonus) + '）';
    const full = ids.length >= Dopa.config.seniors.max;
    for (const n of qa(ctx.root, '[data-senior]')) {
      const disabled = n.getAttribute('aria-disabled') === 'true';
      if (disabled !== (full && !n.hasAttribute('data-selected'))) return n.getAttribute('data-senior') + ' の「選べない」の印が違います';
    }
    return ok('合計 ' + total + '・' + label);
  });

  // 合計の上限がない（M6 の T-612。D-142 (4)。docs/api.md 7節 M6-3）：画面に上限の字がなく、選びかけの合計（view.seniorBonus）が
  // 選んだカードのボーナス（view.choices[].bonus）の和そのもの（頭を打っていない）。見本 uncapped では和が前の上限 15% を超えている
  test('先輩選択：合計に上限の字がなく、選んだカードのボーナスの和のまま', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    if (q(ctx.root, '[data-cap]') || text(ctx.root).indexOf('上限') >= 0) return '上限の字が出ています';
    if (!data.view.choices.length) return ok('先輩なし');
    const ids = data.draft && Array.isArray(data.draft.ids) ? data.draft.ids : [];
    let sum = 0;
    for (const id of ids) sum += data.view.choices.filter((c) => c.id === id)[0].bonus;
    const after = ui.game.preview(data, { type: 'chooseSeniors', ids: ids });
    if (!after) return '選んだ組が試しにかけられません';
    if (Math.abs(after.seniorBonus - sum) > 0.0005) return '合計 ' + after.seniorBonus + ' が選んだカードの和 ' + Math.round(sum * 1e4) / 1e4 + ' と違います（頭を打っている）';
    if ((ctx.params && ctx.params.preset) === 'uncapped' && !(after.seniorBonus > 0.15)) return '見本 uncapped の合計 ' + pct(after.seniorBonus) + ' が前の上限 +15% を超えていません';
    return ok('合計 ' + pct(after.seniorBonus) + '（' + ids.length + '人の和）');
  });

  // 一覧は中で縦に動く箱。主ボタンは画面の下に見えていて、いちばん下にある。0人のときは先輩がいないことの1行
  test('先輩選択：主ボタンが画面の下に見えている（一覧は中で動く）', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const primary = q(ctx.root, '[data-primary]');
    if (!primary) return '主ボタンがありません';
    const r = primary.getBoundingClientRect();
    if (r.top < 0 || r.bottom > window.innerHeight + 1) return '主ボタンが表示領域の外（' + Math.round(r.top) + '〜' + Math.round(r.bottom) + '）';
    for (const n of qa(ctx.root, '#app *')) {
      if (primary.contains(n) || n.contains(primary) || (n.parentElement && n.parentElement.closest('.scroll'))) continue;
      const b = n.getBoundingClientRect();
      if (b.height > 0 && b.bottom > r.bottom + 1) return n.tagName.toLowerCase() + '「' + text(n).slice(0, 12) + '」が主ボタンより下にあります';
    }
    if (data.view.choices.length) {
      const list = q(ctx.root, '[data-list]');
      if (!list || !list.classList.contains('scroll')) return '一覧が中で動く箱（.scroll）ではありません';
      if (list.getBoundingClientRect().bottom > r.top + 1) return '一覧が主ボタンに重なっています';
      return ok('一覧の高さ ' + Math.round(list.clientHeight) + 'px・中身 ' + list.scrollHeight + 'px');
    }
    const empty = q(ctx.root, '[data-empty]');
    if (!text(empty)) return '先輩がまだいないことの1行がありません';
    if (q(ctx.root, '[data-total]')) return '0人なのに合計が出ています';
    return ok(text(empty));
  });

  // 「前回」の印（T-309）：data.last があるときだけ、前回連れていった先輩のうち、いまの候補にいる人のカードに印（消えた先輩には
  // 付けない）。印のカードは選んだ状態にしない（見本 last は選びかけなし。合計は0のまま）。札はカードの中の文字に重ならない
  test('先輩選択：「前回」の印は前回の先輩のカードだけ（選んだ状態にしない）', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const last = data.last || null;
    const ids = last && Array.isArray(last.seniors) ? last.seniors : [];
    const want = data.view.choices.filter((c) => ids.indexOf(c.id) >= 0).map((c) => c.id);
    if ((ctx.params && ctx.params.preset) === 'last') {
      if (want.length < 1) return '見本 last なのに印を付ける先輩がいません';
      if (want.length === ids.length) return '見本 last に、消えた先輩（いまの候補にいない id）がありません';
      if (q(ctx.root, '[data-senior][data-selected]')) return '見本 last で選んだカードがあります';
      if (text(q(ctx.root, '[data-total]')) !== pct(0)) return '見本 last の合計が ' + text(q(ctx.root, '[data-total]'));
    } else if (last) return '見本 last でないのに data.last があります';
    const cards = Array.prototype.slice.call(qa(ctx.root, '[data-senior]'));
    // 選びかけの印は選んだ人だけに付く（印のカードは選びかけに入れない）。見本 three などの選びかけは別の項目が見る
    const draft = data.draft && Array.isArray(data.draft.ids) ? data.draft.ids : [];
    const bad = ui.lastMarkProblems(cards.filter((n) => draft.indexOf(n.getAttribute('data-senior')) < 0), (n) => n.getAttribute('data-senior'), want.filter((id) => draft.indexOf(id) < 0), []);
    return bad.length ? bad.join(' / ') : ok(want.length ? '印 ' + want.length + '人（前回の ' + ids.length + '人のうち）' : '印なし（data.last なし）');
  });

  // 説明の文の折れ（T-411。持ち越しの3）：説明の1行（lead）・先輩がまだいないことの1行・相性の言い方が折れない箱
  // （Dopa.ui.parts.phrases）に分かれ、箱をつなぐと文のまま。箱（読点・句点の区切りと語のまとまりの小箱）が箱の中で2行に折れて
  // いない（1行の幅より長い箱は除く。「練/習」を作らない）。行が欄の幅より手前で折れていない
  test('先輩選択：説明の文が折れない箱に分かれ、箱の中で折れず、行の手前で早く折れていない', function (ctx) {
    const root = ctx.root;
    const texts = Array.prototype.slice.call(qa(root, '[data-lead], [data-empty], .sn-affinity-label'));
    if (!texts.length) return '説明の文が見つかりません';
    for (const t of texts) {
      const ph = q(t, '.phrases');
      if (!ph) return '折れない箱になっていない文：' + text(t).slice(0, 20);
      if (ph.textContent !== t.textContent) return '箱をつなぐと文と違います：' + text(t).slice(0, 20);
    }
    const r = ui.phraseProblems(root);
    const f = ui.phraseFillProblems(root);
    const bad = r.bad.concat(f.bad);
    if (bad.length) return bad.slice(0, 5).join(' / ') + (bad.length > 5 ? ' ほか' + (bad.length - 5) + '件' : '');
    return ok('文' + texts.length + '・箱' + r.boxes + '（1行より長い箱 ' + r.long + '）・行の折れ ' + f.breaks);
  });
  // 相性の倍率（T-506b。D-176 (2)）：倍率（×1.5 など。config.seniors.affinity の rate）は言い方の最後の語の小箱の中にあり、
  // 小箱の前の字と同じ行に並ぶ（倍率だけが行に残らない）。言い方と倍率を1行に並べた幅が欄に入るときは1行のまま
  // （早く折れない）、入らないときも2行まで（カードの高さを増やさない）
  test('先輩選択：相性の倍率が言い方の最後の小箱と一緒に並び、倍率だけが行に残らない（T-506b）', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const affs = qa(ctx.root, '.sn-affinity');
    if (!data.view.choices.length) return affs.length ? '先輩がいないのに相性の欄があります' : ok('先輩なし');
    let rates = 0, twoLines = 0;
    for (let i = 0; i < affs.length; i++) {
      const a = affs[i];
      const who = (i + 1) + '枚目';
      const def = Dopa.config.seniors.affinity.find((d) => d.key === a.getAttribute('data-affinity'));
      const rate = q(a, '.sn-affinity-rate');
      if (!def || def.rate === null || def.rate === undefined) {
        if (rate && text(rate)) return who + 'の相性に倍率がないはずなのに「' + text(rate) + '」';
        continue;
      }
      if (!rate || text(rate) !== '×' + String(def.rate)) return who + 'の倍率が「' + (rate ? text(rate) : 'なし') + '」（config は ×' + def.rate + '）';
      const words = qa(a, '.phrase-word');
      const last = words[words.length - 1];
      if (!last || rate.closest('.phrase-word') !== last) return who + 'の倍率が言い方の最後の小箱の中にありません';
      // 倍率の直前の字（最後の小箱の、倍率の前の文字）と倍率が同じ行か
      let before = null;
      for (let n = rate.previousSibling; n; n = n.previousSibling) if (n.nodeType === 3 && n.nodeValue.trim()) { before = n; break; }
      if (!before) return who + 'の倍率の前に言い方の字がありません';
      const range = document.createRange();
      range.setStart(before, before.nodeValue.length - 1);
      range.setEnd(before, before.nodeValue.length);
      const br = range.getBoundingClientRect();
      const rr = rate.getBoundingClientRect();
      if (Math.min(br.bottom, rr.bottom) - Math.max(br.top, rr.top) <= Math.min(br.height, rr.height) / 2) return who + 'の倍率「' + text(rate) + '」が言い方の最後の字と違う行にあります';
      // 行の数：1行に並べた幅が欄に入るなら1行、入らないなら2行まで
      const cs = getComputedStyle(a);
      const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.35;
      const lines = Math.round(a.getBoundingClientRect().height / lh);
      const probe = a.cloneNode(true);
      probe.style.cssText = 'position:absolute;left:0;top:0;visibility:hidden;white-space:nowrap;display:inline-block;width:auto;max-width:none';
      a.parentElement.appendChild(probe);
      const need = probe.getBoundingClientRect().width;
      probe.remove();
      const room = a.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
      if (need <= room - 1 && lines > 1) return who + 'の相性が1行に入るのに ' + lines + '行（並べた幅 ' + Math.round(need) + 'px ≦ 欄 ' + Math.round(room) + 'px）';
      if (lines > 2) return who + 'の相性が ' + lines + '行';
      rates += 1;
      if (lines > 1) twoLines += 1;
    }
    return ok('倍率 ' + rates + '（2行 ' + twoLines + '）');
  });
})(globalThis);
