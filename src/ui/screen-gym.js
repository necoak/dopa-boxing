'use strict';
// ジム選択の画面（企画書6節「ジム選択の画面」・17節「画面一覧」のジム選択。T-207）。始めるまでの画面（縦に1画面に収める）。
// 上の行に「戻る」と見出し。ジムのカード3枚（ジム名、種類、ひとこと、★4項目：練習・開花・マッチメイク・安全、目安の行）。
// - ★は view.choices の stars をそのまま出す（★の数の上限は config.gyms の★の最大）。項目の名前と並びは config.gymStars。
//   練習の★がないジム（stars.training が null）は、view.choices の trainingNote（根性ジム「回復力次第」・出稽古ジム「毎期抽選」）。
//   根性ジム（config のジムに trainingByRecovery がある）は、いまの回復力での練習の倍率（view の trainingRate）も出す
// - 序列のあるジム（aceChance が null でない）は「エース N%・二番手以上 N%」の目安（aceChance・secondChance をそのまま%に。
//   立場の名前は config.gymRank の ace・second の label。T-308）
// - 確認の要るカード（needsConfirm）は2回押し（data-confirm。ui.parts.confirmGroup）。1回目でそのカードを構えて（data-armed）
//   カードの中の注意の行を「もう一度押すと…」に替え、2回目で決まる。ほかの確認の要るカードを押すと構えが移る
// - 確認の要るカードはいちばん下に置かない。町ジムに確認が要らなければ町ジムが、要れば確認の要らない最初のジムが、
//   いちばん下で主ボタン（data-primary）。ほかのカードは view.choices の順で上に並べる
// - 決めると chooseGym をかけて、序列のあるジムは序列の発表（gymrank）、ないジムは次の局面へ（進行が局面で画面を選ぶ）
// - 「戻る」は back をかけて先輩選択へ（1期目が始まったら back がないので出ない）
// - 「前回と同じ設定で」で始めたゲーム（data.last。T-309）では、前回と同じ種類のジムのカードに「前回」の印（data-last と、カードの
//   上の縁に重ねた札）。印を付けるカードは Dopa.ui.game.lastMarks(data) が決める（候補に出なかった種類には付けない）。
//   選ぶのはプレイヤー（印のカードを構えた状態にしない。主ボタンの決め方も変えない）。札はカードの外側の余白に置くので、
//   カードの高さと並びは変わらない
// - ひとことの説明（lead）とジムのひとこと（note）は Dopa.ui.parts.phrases の折れない箱の、行を詰める形（class 'phrases-fill'。
//   語のまとまりの小箱のあいだで折る。T-411）。語の途中で折れず、WebKit でも行が欄の幅より手前で折れない。カードの高さは変わらない
//
// 状態（data）：src/ui/game.js の { state, view, actions, events }。見本は src/ui/presets.js の表から作る。
// gym:confirm は data.draft.armed（構えたカードのジムのキー）から始める。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  function findKey(list, key) {
    for (const x of list || []) if (x.key === key) return x;
    return null;
  }

  // ★の数の上限（config.gyms の★の最大。画面に数を書かない）
  function starMax(config) {
    let max = 0;
    for (const g of config.gyms) for (const k of Object.keys(g.stars || {})) if (g.stars[k] > max) max = g.stars[k];
    return max;
  }

  // 割合の書き方（0.846 → 「85%」）。目安を%にするだけで計算はしない
  function percent(rate) {
    return String(Math.round(rate * 100)) + '%';
  }

  // 倍率の書き方（0.874 → 「×0.87」。小数2桁まで）
  function times(rate) {
    return '×' + String(Number(rate.toFixed(2)));
  }

  // いちばん下に置くカード（主ボタン）
  function bottomOf(choices) {
    const town = findKey(choices, 'town');
    if (town && !town.needsConfirm) return town;
    for (const c of choices) if (!c.needsConfirm) return c;
    return null;
  }

  const CONFIRM_TEXT = '目安が低いので、2回押して決める';
  const ARMED_TEXT = 'もう一度押すと、このジムに決まる';

  // カード1枚の中身
  function cardBody(config, choice, max) {
    const el = ui.parts.el;
    const label = ui.parts.label;
    const def = findKey(config.gyms, choice.key);

    const top = el('span', { class: 'gy-top' }, [
      el('span', { class: 'gy-name', 'data-gym-name': '', 'data-nowrap': '', text: choice.name }),
      label(choice.label, { class: 'gy-kind gy-kind-' + choice.key, 'data-kind': '', 'data-nowrap': '' }),
    ]);
    // ひとことは折れない箱の行を詰める形（T-411。持ち越しの3・4。語のまとまりのあいだでだけ折れ、行が欄の幅まで詰まる。
    // 読点・句点の区切りだけで折ると、幅360・320で行が増えて縦に1画面に収まらない）
    const note = el('span', { class: 'gy-note', 'data-note': '' }, [ui.parts.phrases(choice.note, { class: 'phrases-fill' })]);

    const stars = el('span', { class: 'gy-stars', 'data-stars': '' });
    // ★4項目の名前と並びは config.gymStars（キーは view.choices の stars のキー）
    for (const item of config.gymStars) {
      const key = item.key;
      if (!(key in choice.stars)) continue;
      const n = choice.stars[key];
      const value =
        n === null
          ? el('span', { class: 'gy-star-word', 'data-star-word': '', 'data-nowrap': '', text: choice.trainingNote || '—' })
          : el('span', { class: 'gy-star-value', 'data-star-count': String(n), 'data-nowrap': '', 'aria-label': n + '/' + max }, [
              el('span', { class: 'gy-star-on', text: '★'.repeat(n) }),
              el('span', { class: 'gy-star-off', text: '★'.repeat(Math.max(0, max - n)) }),
            ]);
      stars.appendChild(el('span', { class: 'gy-star', 'data-star': key }, [label(item.label, { class: 'gy-star-name', 'data-nowrap': '' }), value]));
    }

    // 目安の行：序列のあるジムは目安、根性ジムはいまの練習の倍率、ほかは序列なし
    let info;
    if (choice.aceChance !== null && choice.aceChance !== undefined) {
      info = el('span', { class: 'gy-info', 'data-chance': '' }, [
        label('目安', { class: 'gy-info-name', 'data-nowrap': '' }),
        el('span', { class: 'gy-info-value', 'data-nowrap': '' }, [
          el('span', { text: config.gymRank.ace.label + ' ' }),
          el('b', { 'data-ace': '', text: percent(choice.aceChance) }),
          el('span', { text: '・' + config.gymRank.second.label + '以上 ' }),
          el('b', { 'data-second': '', text: percent(choice.secondChance) }),
        ]),
      ]);
    } else if (def && def.trainingByRecovery) {
      info = el('span', { class: 'gy-info', 'data-recovery-rate': '' }, [
        label('練習', { class: 'gy-info-name', 'data-nowrap': '' }),
        el('span', { class: 'gy-info-value', 'data-nowrap': '' }, [el('span', { text: 'いまの回復力で ' }), el('b', { 'data-training-rate': '', text: times(choice.trainingRate) })]),
      ]);
    } else {
      info = el('span', { class: 'gy-info', 'data-norank': '' }, [
        label('序列', { class: 'gy-info-name', 'data-nowrap': '' }),
        el('span', { class: 'gy-info-value', 'data-nowrap': '', text: 'なし' }),
      ]);
    }

    const body = [top, note, stars, info];
    if (choice.needsConfirm) body.push(el('span', { class: 'gy-confirm', 'data-confirm-text': '', 'data-nowrap': '', text: CONFIRM_TEXT }));
    return body;
  }

  function render(root, data, ctx) {
    const el = ui.parts.el;
    const game = ui.game;
    const config = ctx.config;
    const view = data.view;
    const max = starMax(config);

    const back = game.find(data, (a) => a.type === 'back');
    const head = ui.parts.header('ジムを選ぶ', back ? () => game.act(data, back) : null);

    // 出せる操作（actions）にあるジムだけ
    const choices = view.choices.filter((c) => game.find(data, (a) => a.type === 'chooseGym' && a.gym === c.key));
    const bottom = bottomOf(choices);
    const ordered = choices.filter((c) => c !== bottom);
    if (bottom) ordered.push(bottom);

    // 2回押しの組。構えたカードの注意の行を替え、ほかの確認の行は元に戻す
    const notes = [];
    const group = ui.parts.confirmGroup((card) => {
      for (const n of notes) {
        n.textContent = CONFIRM_TEXT;
        n.removeAttribute('data-armed-text');
      }
      const line = card.querySelector('[data-confirm-text]');
      if (line) {
        line.textContent = ARMED_TEXT;
        line.setAttribute('data-armed-text', '');
      }
    });

    const list = el('div', { class: 'gy-list', 'data-list': '' });
    const byKey = {};
    // 「前回」の印（T-309）。data.last のないゲームと見本では空
    const marks = game.lastMarks(data);
    for (const c of ordered) {
      const attrs = { type: 'button', class: 'gy-card gy-card-' + c.key, 'data-gym': c.key, 'data-action': 'chooseGym' };
      if (c === bottom) attrs['data-primary'] = '';
      const marked = marks.indexOf(c.key) >= 0;
      if (marked) {
        attrs['data-last'] = '';
        attrs.class += ' gy-card-last';
      }
      const body = cardBody(config, c, max);
      if (marked) body.push(el('span', { class: 'last-mark gy-last-mark', 'data-last-mark': '', 'data-nowrap': '', text: '前回' }));
      const card = el('button', attrs, body);
      const line = card.querySelector('[data-confirm-text]');
      if (line) notes.push(line);
      const action = game.find(data, (a) => a.type === 'chooseGym' && a.gym === c.key);
      group.add(card, () => game.act(data, action), !!c.needsConfirm);
      byKey[c.key] = card;
      list.appendChild(card);
    }

    // 見本（gym:confirm）：1回押したところから始める
    const armed = data.draft && data.draft.armed;
    if (armed && byKey[armed] && byKey[armed].hasAttribute('data-confirm')) group.arm(byKey[armed]);

    const lead = el('p', { class: 'gy-lead', 'data-lead': '' }, [ui.parts.phrases('入門するジムを選ぶ。ジムは、原則として最後まで変わらない', { class: 'phrases-fill' })]);

    root.appendChild(el('div', { class: 'gy' }, [head, lead, list]));
  }

  ui.addScreen('gym', {
    data: ui.presets.defaultFor('gym'),
    presets: ui.presets.forScreen('gym'),
    render: render,
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
