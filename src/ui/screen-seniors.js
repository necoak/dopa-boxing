'use strict';
// 先輩選択の画面（企画書11節・17節「画面一覧」の先輩選択。T-206）。縦に動かしてよい画面（カードの一覧だけが中で動く）。
// 上の行に「戻る」と見出し。選べる人数と、自分のスタイル・階級（相性の相手）。保存した選手のカードの一覧（.scroll。中だけが縦に動く）。
// 画面の下に、選んだ先輩の「合計 +N%」と主ボタン（いつも見えている）。
// - カードには、名前、評価ランク、スタイルと階級、最高位、戦績（N勝N敗N分 NKO）、特殊能力、相性、相性をかけたあとのボーナス（%）
// - カードを押すと選ばれ、もう一度押すと外れる。選べるのは config.seniors.max 人まで（その次は選べない。ほかのカードは押しても変わらない）
// - 合計は、選んでいる組を chooseSeniors に試しにかけた先の view.seniorBonus（game.preview。docs/api.md 7節 E3）。画面で足したり上限をかけたりしない。
//   合計の上限の字は M6 の T-612 で消した（上限がなくなった。docs/api.md 7節 M6-3。見本 seniors:uncapped は合計が前の上限 15% を超える形）
// - 主ボタン：選んでいなければ「先輩なしで進む」、選んでいれば「先輩N人と進む」。押すと chooseSeniors をかけて次の局面（ジム選択）へ
// - 「戻る」は back をかけて階級選択へ
// - 「前回と同じ設定で」で始めたゲーム（data.last。T-309）では、前回連れていった先輩のカードに「前回」の印（data-last と、
//   スタイル・階級の行の右端の札）。印を付けるカードは Dopa.ui.game.lastMarks(data) が決める（消えた先輩には付けない）。
//   選ぶのはプレイヤー（印のカードを選んだ状態にしない。合計も変えない）。札はスタイル・階級の行の高さに収め、カードの高さを変えない
// - 説明の1行（lead）、先輩がいないことの1行、相性の言い方は Dopa.ui.parts.phrases の折れない箱（T-411。WebKit・幅320で
//   語の途中で折れない。「練/習」を防ぐ）
// - 保存した選手が0人でも出す（飛ばさない）。そのときは先輩がまだいないことの1行と、主ボタン「先輩なしで進む」だけ
// - 選びかけは画面だけが持つ（エンジンには主ボタンで初めて渡す）。game.memo('seniors') に控え、ジム選択から戻ってきたときに出し直す。
//   見本は data.draft.ids から始める（src/ui/presets.js の seniors:three）
//
// 状態（data）：src/ui/game.js の { state, view, actions, events }（と、あれば saved。この画面は読まない）。見本は src/ui/presets.js の表から作る。
// 出す値は view.choices（docs/api.md 7節。Dopa.senior.describe の形と、E8 の record・bestTitleLabel）・view.seniorBonus・config から取る。
// 戦績は view.choices[].record、最高位の表示名は view.choices[].bestTitleLabel（T-221。D-059）。data.saved は読まない
// （data.saved を持ち越す進行は src/ui/game.js に残る）。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  function findKey(list, key) {
    for (const x of list || []) if (x.key === key) return x;
    return null;
  }

  // 最高位の表示名と、王座経験者か。表示名は呼ぶ側がエンジンから受け取ったもの（先輩選択は view.choices[].bestTitleLabel）を渡す。
  // 王座経験者か（王座のキーか）だけを config.career.titles で見る
  function bestOf(config, key, label) {
    return { label: label || '', champion: !!findKey(config.career.titles, key) };
  }

  // 戦績（N勝N敗N分 NKO）。保存の記録の record から
  function recordText(record) {
    const r = record || {};
    return (r.w || 0) + '勝' + (r.l || 0) + '敗' + (r.d || 0) + '分 ' + (r.ko || 0) + 'KO';
  }

  // 割合の書き方（0.045 → 「+4.5%」、0.06 → 「+6%」。小数の誤差を見せない。単位を%にするだけで計算はしない）
  function percent(rate) {
    return '+' + String(Number((rate * 100).toFixed(1))) + '%';
  }

  // 特殊能力のキー → 表示名と種類（config.perks の talents・rare・minus）
  function perkOf(config, key) {
    const kinds = [
      ['talent', config.perks.talents],
      ['rare', config.perks.rare],
      ['minus', config.perks.minus],
    ];
    for (const [kind, list] of kinds) {
      const def = findKey(list, key);
      if (def) return { key: key, label: def.label, kind: kind };
    }
    return { key: key, label: key, kind: 'talent' };
  }

  // 相性の表示（相性の言い方と倍率。config.seniors.affinity）
  function affinityOf(config, choice) {
    const def = findKey(config.seniors.affinity, choice.affinity);
    return { label: choice.affinityLabel || (def ? def.label : ''), rate: def ? def.rate : null };
  }

  // 主ボタンの言い方
  function primaryText(count) {
    return count ? '先輩' + count + '人と進む' : '先輩なしで進む';
  }

  ui.seniorCard = { bestOf: bestOf, recordText: recordText, percent: percent, perkOf: perkOf, affinityOf: affinityOf, primaryText: primaryText };

  // カード1枚。marked なら「前回」の印（T-309）
  function card(config, choice, marked) {
    const el = ui.parts.el;
    const label = ui.parts.label;
    const best = bestOf(config, choice.bestTitle, choice.bestTitleLabel);
    const aff = affinityOf(config, choice);

    const top = el('span', { class: 'sn-top' }, [
      el('span', { class: 'sn-name', 'data-name': '', text: choice.name }),
      el('span', { class: 'sn-check', 'data-check': '', 'data-nowrap': '', text: '選択中' }),
      el('span', { class: 'sn-rank sn-rank-' + choice.rank }, [
        label('評価', { class: 'sn-rank-name', 'data-nowrap': '' }),
        el('span', { class: 'sn-rank-value', 'data-rank': '', text: choice.rank }),
      ]),
    ]);

    const styleDef = findKey(config.styles, choice.style);
    const classDef = findKey(config.weightClasses, choice.weightClass);
    const metaText = (styleDef ? styleDef.label : choice.style) + '・' + (classDef ? classDef.label : choice.weightClass);
    const meta = marked
      ? el('span', { class: 'sn-meta sn-meta-last' }, [
          el('span', { class: 'sn-meta-text', 'data-meta': '', 'data-nowrap': '', text: metaText }),
          el('span', { class: 'last-mark sn-last-mark', 'data-last-mark': '', 'data-nowrap': '', text: '前回' }),
        ])
      : el('span', { class: 'sn-meta', 'data-meta': '', 'data-nowrap': '', text: metaText });

    const fact = (name, value, attrs) =>
      el('span', { class: 'sn-fact' }, [label(name, { class: 'sn-fact-name', 'data-nowrap': '' }), el('span', Object.assign({ class: 'sn-fact-value', 'data-nowrap': '', text: value }, attrs))]);
    const facts = el('span', { class: 'sn-facts' }, [
      fact('最高位', best.label, { 'data-best': choice.bestTitle }),
      fact('戦績', choice.record ? recordText(choice.record) : '—', { 'data-record': '' }),
    ]);

    const perks = el('span', { class: 'sn-perks', 'data-perks': '' }, [label('特殊能力', { class: 'sn-fact-name', 'data-nowrap': '' })]);
    if (choice.perks.length) {
      for (const key of choice.perks) {
        const p = perkOf(config, key);
        perks.appendChild(el('span', { class: 'sn-perk sn-perk-' + p.kind, 'data-perk': p.key, 'data-kind': p.kind, 'data-nowrap': '', text: p.label }));
      }
    } else {
      perks.appendChild(el('span', { class: 'sn-perk-none', 'data-perk-none': '', 'data-nowrap': '', text: 'なし' }));
    }

    // 相性の言い方は文（「スタイルが違い、階級が1つ以内」）なので折れない箱にする（T-411）。倍率は言い方の最後の小箱の中に入れる
    // （T-506b。D-176 (2)）：1行に入らない幅では、倍率は最後の小箱と一緒に次の行へ回り、倍率だけが行に残らない
    const affLabel = ui.parts.phrases(aff.label);
    if (aff.rate !== null) {
      const words = affLabel.querySelectorAll('.phrase-word');
      const rate = el('span', { class: 'sn-affinity-rate', 'data-nowrap': '', text: '×' + String(aff.rate) });
      if (words.length) words[words.length - 1].appendChild(rate);
      else affLabel.appendChild(rate);
    }
    const bonus = el('span', { class: 'sn-bonus-row' }, [
      label('相性', { class: 'sn-fact-name', 'data-nowrap': '' }),
      el('span', { class: 'sn-affinity', 'data-affinity': choice.affinity }, [el('span', { class: 'sn-affinity-label' }, [affLabel])]),
      el('span', { class: 'sn-bonus', 'data-bonus': '', 'data-nowrap': '', text: percent(choice.bonus) }),
    ]);

    const attrs = { type: 'button', class: 'sn-card' + (best.champion ? ' sn-card-champion' : ''), 'data-senior': choice.id, 'aria-pressed': 'false' };
    if (best.champion) attrs['data-champion'] = '';
    if (marked) attrs['data-last'] = '';
    return el('button', attrs, [top, meta, facts, perks, bonus]);
  }

  function render(root, data, ctx) {
    const el = ui.parts.el;
    const label = ui.parts.label;
    const game = ui.game;
    const config = ctx.config;
    const view = data.view;
    const max = config.seniors.max;

    const back = game.find(data, (a) => a.type === 'back');
    const head = ui.parts.header('先輩を選ぶ', back ? () => game.act(data, back) : null);

    const lead = el('p', { class: 'seniors-lead', 'data-lead': '' }, [ui.parts.phrases('選べるのは' + max + '人まで。選んだ先輩の分だけ、練習の伸びと試合での強さが上がる')]);
    const own = el('p', { class: 'seniors-own' }, [
      label('自分', { class: 'sn-fact-name', 'data-nowrap': '' }),
      el('span', { class: 'seniors-own-value', 'data-own': '', 'data-nowrap': '', text: view.boxer.styleLabel + '・' + view.boxer.weightClassLabel }),
    ]);

    // 選ぶ操作（出せる操作にあるときだけ主ボタンを働かせる）
    const choose = game.find(data, (a) => a.type === 'chooseSeniors');
    const choices = view.choices;
    // 「前回」の印（T-309）。data.last のないゲームと見本では空
    const marks = game.lastMarks(data);
    const known = {};
    for (const c of choices) known[c.id] = true;

    // 選びかけ：見本は draft.ids、そうでなければ控え。保存にない id と、上限を超えた分は捨てる
    const memo = game.memo('seniors');
    const start = data.draft && Array.isArray(data.draft.ids) ? data.draft.ids : memo.ids || [];
    let selected = [];
    for (const id of start) if (known[id] && selected.indexOf(id) < 0 && selected.length < max) selected.push(id);
    memo.ids = selected.slice();

    const primary = el('button', { type: 'button', class: 'seniors-go', 'data-primary': '', 'data-action': 'chooseSeniors' }, [el('span', { 'data-nowrap': '', text: primaryText(0) })]);
    primary.addEventListener('click', () => {
      if (choose) game.act(data, Object.assign({}, choose, { ids: selected.slice() }));
    });

    const body = [head, lead, own];
    const cards = [];
    let totalValue = null;
    if (choices.length) {
      const list = el('div', { class: 'seniors-list scroll', 'data-list': '' });
      for (const c of choices) {
        const node = card(config, c, marks.indexOf(c.id) >= 0);
        node.addEventListener('click', () => toggle(c.id));
        cards.push(node);
        list.appendChild(node);
      }
      body.push(list);
      totalValue = el('span', { class: 'seniors-total-value', 'data-total': '', 'data-nowrap': '', text: percent(0) });
      // 合計の上限の字は出さない（M6 の T-612。先輩の合計の上限はなくなった。D-142 (4)「同僚連れて行った時の上限は不要」。docs/api.md 7節 M6-3）
      const total = el('p', { class: 'seniors-total' }, [label('合計', { class: 'seniors-total-name', 'data-nowrap': '' }), totalValue]);
      body.push(el('div', { class: 'seniors-foot' }, [total, primary]));
    } else {
      body.push(el('p', { class: 'seniors-empty', 'data-empty': '' }, [ui.parts.phrases('まだ先輩がいません。引退した選手が、次から先輩になります')]));
      body.push(el('div', { class: 'seniors-foot' }, [primary]));
    }

    function toggle(id) {
      const at = selected.indexOf(id);
      if (at >= 0) selected.splice(at, 1);
      else if (selected.length < max) selected.push(id);
      else return; // 上限まで選んでいる：選べない
      memo.ids = selected.slice();
      refresh();
    }

    // 選びかけを見た目に写す（描き直さない。一覧の動かした位置を保つ）
    function refresh() {
      const full = selected.length >= max;
      for (const node of cards) {
        const on = selected.indexOf(node.getAttribute('data-senior')) >= 0;
        node.setAttribute('aria-pressed', on ? 'true' : 'false');
        if (on) node.setAttribute('data-selected', '');
        else node.removeAttribute('data-selected');
        if (full && !on) node.setAttribute('aria-disabled', 'true');
        else node.removeAttribute('aria-disabled');
      }
      primary.firstChild.textContent = primaryText(selected.length);
      if (totalValue) {
        const after = choose ? game.preview(data, Object.assign({}, choose, { ids: selected.slice() })) : null;
        totalValue.textContent = percent(after ? after.seniorBonus : view.seniorBonus);
      }
    }

    root.appendChild(el('div', { class: 'seniors' + (choices.length ? '' : ' seniors-is-empty') }, body));
    refresh();
  }

  ui.addScreen('seniors', {
    data: ui.presets.defaultFor('seniors'),
    presets: ui.presets.forScreen('seniors'),
    render: render,
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
