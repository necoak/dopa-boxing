'use strict';
// 王座を獲ったあとの選択の画面（企画書12節「防衛と、王座を獲ったあとの選択」・17節「画面一覧」と V1。T-214）。
// プレイ中の画面（360×560 でも1画面に収める）。知らせの画面の形（Dopa.ui.parts.notice。見出し・中身・上の段・いちばん下に主ボタン）。
// 中身は view（エンジンの局面 titleChoice）から出す。選択肢は view.choices にあるものだけ（T-202 の E1）。
//   - いまの王座（階級名つき。view.boxer.weightClassLabel と view.career.titleLabel）と通算の防衛の回数（view.career.defenses）
//   - 2つの目安を並べる（企画書12節「上の王座戦の勝率の目安と、次の防衛戦の勝率の目安を並べて出す」）：
//       次の防衛戦：相手の呼び方（config.fight.kinds の defense の行の opponentLabel。E20）、相手の強さ（choices の defend.strength）、
//         勝率の目安（defend.chance）
//       上の王座戦（moveUp があるときだけ）：試合の名前（moveUp.title の王座の fight を config.fight.kinds の label に）、
//         勝率の目安（moveUp.chance）
//     勝率は「目安」として%で出す（企画書 U9。画面で計算しない。丸めるだけ）
//   - ボタン（docs/backlog.md M2 の PM が決めたこと7・企画書 V1）：
//       「防衛戦に出る」（主ボタン、いちばん下。titleAction defend）
//       「返上して上の王座へ」（上の段、2回押し。titleAction moveUp）
//       「階級を変える」（上の段、1回押し。次の画面〔階級の変更〕でやめられるため。titleAction changeClass）
//       「勇退する」（上の段、2回押し。titleAction retire）
//     ボタンの文字は view.choices の label（防衛・階級を変える・勇退）。返上して上へだけは、企画書の言い方「返上して上の王座へ」
//     （view の moveUp.label は「〇〇王座に挑む」で、返上を伴うことが読めないため。挑む王座の名前は上の目安の見出しに出す）
//     2回押しは parts.confirmGroup。1回目で構えて、上の注意の文を替える（文の欄は2行ぶんの高さを取ってあるので、画面の高さは変わらない）。
//     勇退の先の引退の形と名鑑に残るかは、試しにかけた先の view.ending を config.career.endings に当てる（protest の「あきらめる」と同じ形）
// 【動き】防衛 → 次の期の練習。返上して上へ → 次の期の練習（その期が王座戦）。階級を変える → classchange。
//   勇退 → 結果カードの前の勇退の画面（T-215 までは「準備中」）。どれも game.act で進む。タップなしでは進まない。
//   操作をかけるのは1回だけ（injury・protest・transfer と同じ形。rejected が返ったら止めを外す）
// titlechoice:confirm は data.draft.armed（構えたボタンの選択肢のキー。'retire' か 'moveUp'）から始める。
//
// 言葉と数は view と config から取る（D-059・D-071。画面に言葉の表を持たない）。確率・判定を計算し直さない（K5）。
// 内部の点数（試合力・評価）と「ライン」は出さない（K9）。
// 状態（data）：src/ui/game.js の { state, view, actions, events }。見本は src/ui/presets.js の表から作る。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  function findKey(list, key) {
    for (const x of list || []) if (x.key === key) return x;
    return null;
  }

  // 目安の%（見せ方の丸めだけ。0 と 1 の端は「未満」「超」で言い、0%・100% と言い切らない）
  function percent(rate) {
    if (typeof rate !== 'number') return '—';
    const n = Math.round(rate * 100);
    if (n < 1 && rate > 0) return '1%未満';
    if (n >= 100 && rate < 1) return '99%超';
    return n + '%';
  }

  // 王座のキー → その王座戦の試合の名前（config.career.titles の fight を config.fight.kinds の label に）
  function titleFightLabel(config, titleKey) {
    const t = findKey(config.career.titles, titleKey);
    const kind = t && findKey(config.fight.kinds, t.fight);
    return kind ? kind.label : (t && t.label) || '';
  }

  function render(root, data, ctx) {
    const el = ui.parts.el;
    const label = ui.parts.label;
    const game = ui.game;
    const config = ctx.config;
    const view = data.view;
    const career = view.career || {};
    const choices = view.choices || [];
    const defend = findKey(choices, 'defend');
    const moveUp = findKey(choices, 'moveUp');
    const change = findKey(choices, 'changeClass');
    const retire = findKey(choices, 'retire');
    const actionOf = (key) => game.find(data, (a) => a.type === 'titleAction' && a.choice === key);
    const weightLabel = (view.boxer && view.boxer.weightClassLabel) || '';

    const lead = [
      el('span', { class: 'nt-who', 'data-name': '', text: (view.boxer && view.boxer.name) || '' }),
      el('span', { class: 'nt-where', 'data-term': '', 'data-nowrap': '', text: (view.boxer && view.boxer.label) || '' }),
    ];

    // いまの王座と防衛の回数
    const belt = el('div', { class: 'tc-belt', 'data-title': career.title || '' }, [
      label('いまの王座', { class: 'tc-belt-lead', 'data-nowrap': '' }),
      el('span', { class: 'tc-belt-name', 'data-title-name': '', 'data-nowrap': '', text: weightLabel + ' ' + (career.titleLabel || '') }),
      el('span', { class: 'tc-belt-defenses', 'data-defenses': String(career.defenses || 0), 'data-nowrap': '', text: '通算の防衛 ' + (career.defenses || 0) + '回' }),
    ]);

    // 2つの目安（次の防衛戦・上の王座戦）。勝率の目安は名前の下に大きく
    const rateBlock = (chance) =>
      el('span', { class: 'tc-odd-rate' }, [
        label('勝率の目安', { class: 'tc-odd-rate-name', 'data-nowrap': '' }),
        el('span', { class: 'tc-odd-rate-value', 'data-chance': String(chance), 'data-nowrap': '', text: percent(chance) }),
      ]);
    const defenseKind = findKey(config.fight.kinds, 'defense');
    const odds = el('div', { class: 'tc-odds' + (moveUp ? '' : ' tc-odds-single'), 'data-odds-list': '' });
    if (defend) {
      odds.appendChild(
        el('div', { class: 'tc-odd tc-odd-defend', 'data-odds': 'defend' }, [
          label('次の' + ((defenseKind && defenseKind.label) || ''), { class: 'tc-odd-head', 'data-nowrap': '' }),
          el('span', { class: 'tc-odd-sub', 'data-opponent-role': '', 'data-nowrap': '', text: (defenseKind && defenseKind.opponentLabel) || '' }),
          el('span', { class: 'tc-odd-strength', 'data-strength': '', 'data-nowrap': '', text: defend.strength || '—' }),
          rateBlock(defend.chance),
        ])
      );
    }
    if (moveUp) {
      odds.appendChild(
        el('div', { class: 'tc-odd tc-odd-up', 'data-odds': 'moveUp', 'data-up-title': moveUp.title || '' }, [
          label(titleFightLabel(config, moveUp.title), { class: 'tc-odd-head', 'data-nowrap': '' }),
          el('span', { class: 'tc-odd-sub', 'data-nowrap': '', text: 'いまの王座を' }),
          el('span', { class: 'tc-odd-strength', 'data-nowrap': '', text: '返上して挑む' }),
          rateBlock(moveUp.chance),
        ])
      );
    }

    const body = [belt, odds];

    // 先へ進むのは1回だけ（どのボタンでも共通。画面がもう入れ替わっていたら進まない。rejected なら止めを外す）
    let done = false;
    let wrap = null;
    const go = (action) => {
      if (done || !action || (wrap && !wrap.isConnected)) return;
      done = true;
      const res = game.act(data, action);
      if (!res.ok) done = false;
    };

    // 上の段：注意の文と、返上して上へ（2回押し）・階級を変える（1回押し）・勇退する（2回押し）
    const upper = [];
    const moveUpAction = moveUp && actionOf('moveUp');
    const changeAction = change && actionOf('changeClass');
    const retireAction = retire && actionOf('retire');
    const anyConfirm = !!(moveUpAction || retireAction);
    // 2回押しのボタンのあるものだけを言う（T-217。勇退する がない titlechoice:three では「返上は、…」）
    const confirmNames = [];
    if (moveUpAction) confirmNames.push('返上');
    if (retireAction) confirmNames.push('勇退');
    const plainNote = anyConfirm ? confirmNames.join('と') + 'は、2回押して決める' : '';
    const note = el('p', { class: 'tc-note', 'data-confirm-note': '', text: plainNote });
    // 構えたボタンごとの注意の文（勇退の先の引退の形は、試しにかけた先の view.ending）
    const armedText = (key) => {
      if (key === 'moveUp') return 'もう一度押すと、' + (career.titleLabel || '王座') + 'を返上して' + (moveUp.label || '') + '（次の期に王座戦）';
      const after = retireAction && game.preview(data, retireAction);
      const ending = after && findKey(config.career.endings, after.ending);
      if (!ending) return 'もう一度押すと、引退します';
      return 'もう一度押すと、引退する（' + ending.label + '・' + (ending.saved ? '名鑑に残る' : '名鑑に残らない') + '）';
    };
    const group = ui.parts.confirmGroup((button) => {
      note.textContent = armedText(button.getAttribute('data-choice'));
      note.setAttribute('data-armed-text', '');
    });
    const button = (key, action, text, confirm) => {
      const b = el('button', { type: 'button', class: 'nt-sub tc-sub tc-sub-' + key, 'data-action': key === 'moveUp' ? 'move-up' : key === 'changeClass' ? 'change-class' : key, 'data-choice': key }, [
        el('span', { 'data-nowrap': '', text: text }),
      ]);
      group.add(b, () => go(action), confirm);
      return b;
    };
    const byKey = {};
    const rows = el('div', { class: 'tc-subs', 'data-subs': '' });
    if (moveUpAction) rows.appendChild((byKey.moveUp = button('moveUp', moveUpAction, '返上して上の王座へ', true)));
    if (changeAction) rows.appendChild((byKey.changeClass = button('changeClass', changeAction, change.label, false)));
    if (retireAction) rows.appendChild((byKey.retire = button('retire', retireAction, retire.label, true)));
    if (anyConfirm) upper.push(note);
    if (rows.children.length) upper.push(rows);

    const n = ui.parts.notice({
      name: 'titlechoice',
      title: '王者の選択',
      lead: lead,
      body: body,
      upper: upper,
      primaryText: (defend && defend.label) || '',
      primaryAction: 'defend',
    });
    wrap = n.wrap;
    n.primary.addEventListener('click', () => go(defend && actionOf('defend')));
    root.appendChild(n.wrap);

    // 見本の「1回押したところ」（titlechoice:confirm）
    const armed = data.draft && data.draft.armed;
    if (armed && byKey[armed] && byKey[armed].hasAttribute('data-confirm')) group.arm(byKey[armed]);
  }

  ui.addScreen('titlechoice', {
    data: ui.presets.defaultFor('titlechoice'),
    presets: ui.presets.forScreen('titlechoice'),
    render: render,
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
