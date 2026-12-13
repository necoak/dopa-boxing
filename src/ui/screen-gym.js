'use strict';
// ジム選択の画面（T-207。企画書6節「ジム」「ジム選択の画面」、17節「画面一覧」のジム選択）。
// 上の行に「戻る」（先輩選択へ。actions に back があるときだけ）。候補のジムのカード3枚（view.choices）。
// カードを押すとそのジムに入門する（chooseGym）。序列のあるジムは序列の発表（gymrank）へ、ないジムは次の局面へ（進行が選ぶ）。
//
// - カードの中身（完了条件2・3）：ジム名（name）、種類（label）、ひとこと（note）、★4項目（stars の training・insight・
//   matchmaking・safety をそのまま）。練習の★がないジム（stars.training が null）は、config のジムの定義で言い方を選ぶ：
//   練習倍率が回復力で決まるジム（trainingByRecovery。根性ジム）は「回復力次第」と、いまの回復力での練習倍率（view の trainingRate）、
//   毎期抽選のジム（lottery。出稽古ジム）は「毎期抽選」。序列のあるジム（aceChance が null でない）は「エース N%・二番手以上 N%」の目安
// - ★の数の上限は config のジムの★のいちばん大きい値（画面に数を書かない。K5）
// - 並び（完了条件1）：確認の要るカード（needsConfirm）をいちばん下に置かない。いちばん下は主ボタンのカードで、町ジム（config の
//   always のジム）に確認が要らなければ町ジム、要れば確認の要らない最初のジム。ほかは view.choices の順のまま上に並べる
// - 2回押し（完了条件4）：確認の要るカードは data-confirm。1回目で data-armed を立て、ひとことの行を確かめの文に替える。
//   2回目で決まる。ほかのカードを押すと確かめは消える（確認の要らないカードならそのまま決まる）。
//   確かめているジムは進行の game.gymArmed に書く（見本 gym:confirm はここに 'rich' を入れて開く）

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  const TEXT = {
    head: 'ジム選択',
    lead: 'カードを押すと、そのジムに入門します',
    stars: { training: '練習', insight: '開花', matchmaking: 'マッチメイク', safety: '安全' },
    byRecovery: '回復力次第',
    recoveryRate: 'いまの回復力で、練習の伸び ',
    lottery: '毎期抽選',
    chanceHead: '目安',
    ace: 'エース ',
    second: '二番手以上 ',
    sep: '・',
    percent: '%',
    times: '×',
    star: '★',
    armed: 'エースも二番手も遠いジムです。もう一度押すと入門します',
  };

  const STAR_KEYS = ['training', 'insight', 'matchmaking', 'safety'];

  function gymDef(config, key) {
    return (config.gyms || []).filter((g) => g.key === key)[0] || null;
  }

  // ★の数の上限（config のジムの★のいちばん大きい値）
  function starMax(config) {
    let max = 0;
    (config.gyms || []).forEach((g) => {
      STAR_KEYS.forEach((k) => {
        const v = g.stars ? g.stars[k] : null;
        if (typeof v === 'number' && v > max) max = v;
      });
    });
    return max;
  }

  // 目安の%（表示のためだけに整数へ丸める）
  function pct(v) {
    return String(Math.round((v || 0) * 100));
  }

  // 倍率（表示のためだけに小数2桁で丸める。1 は「1.0」のように小数1桁は残す）
  function rate(v) {
    const s = String(Number(Number(v).toFixed(2)));
    return s.indexOf('.') < 0 ? s + '.0' : s;
  }

  // 練習の★がないジムの言い方の種類：'recovery'（回復力次第）/ 'lottery'（毎期抽選）/ null（★がある）
  function trainingKind(config, choice) {
    if (choice.stars && typeof choice.stars.training === 'number') return null;
    const def = gymDef(config, choice.key) || {};
    if (def.trainingByRecovery) return 'recovery';
    if (def.lottery) return 'lottery';
    return null;
  }

  function chanceText(choice) {
    return TEXT.chanceHead + ' ' + TEXT.ace + pct(choice.aceChance) + TEXT.percent + TEXT.sep + TEXT.second + pct(choice.secondChance) + TEXT.percent;
  }

  // いちばん下に置くカード（主ボタン）：町ジム（always）に確認が要らなければ町ジム、要れば確認の要らない最初のジム
  function primaryOf(config, choices) {
    const always = choices.filter((c) => (gymDef(config, c.key) || {}).always)[0] || null;
    if (always && !always.needsConfirm) return always;
    return choices.filter((c) => !c.needsConfirm)[0] || null;
  }

  // 並び：主ボタンのカードをいちばん下へ。ほかは view.choices の順
  function ordered(config, choices) {
    const primary = primaryOf(config, choices);
    const rest = choices.filter((c) => c !== primary);
    return primary ? rest.concat([primary]) : rest;
  }

  function starRow(P, config, choice) {
    const max = starMax(config);
    const grid = P.el('span', 'gym-stars');
    STAR_KEYS.forEach((k) => {
      const cell = P.el('span', 'gym-star');
      cell.setAttribute('data-star', k);
      const head = P.el('span', 'gym-star-head', TEXT.stars[k]);
      head.setAttribute('data-label', '');
      head.setAttribute('data-nowrap', '');
      cell.appendChild(head);
      const v = choice.stars ? choice.stars[k] : null;
      const kind = k === 'training' ? trainingKind(config, choice) : null;
      if (typeof v === 'number') {
        const val = P.el('span', 'gym-star-val');
        val.setAttribute('data-stars', String(v));
        val.setAttribute('data-nowrap', '');
        val.setAttribute('aria-label', TEXT.stars[k] + ' ' + v + '/' + max);
        for (let i = 0; i < max; i += 1) val.appendChild(P.el('span', i < v ? 'gym-s on' : 'gym-s', TEXT.star));
        cell.appendChild(val);
      } else {
        const word = P.el('span', 'gym-star-word', kind === 'recovery' ? TEXT.byRecovery : kind === 'lottery' ? TEXT.lottery : '');
        word.setAttribute('data-stars-word', kind || '');
        word.setAttribute('data-label', '');
        word.setAttribute('data-nowrap', '');
        cell.appendChild(word);
      }
      grid.appendChild(cell);
    });
    return grid;
  }

  // カードの中身を node に足す。戻り値はひとことの行（2回押しの文字の差し替えに使う）
  function fillCard(P, config, node, choice) {
    node.setAttribute('data-gym', choice.key);
    const top = P.el('span', 'gym-top');
    const name = P.el('span', 'gym-name', choice.name);
    name.setAttribute('data-label', '');
    name.setAttribute('data-nowrap', '');
    name.setAttribute('data-gym-name', '');
    top.appendChild(name);
    top.appendChild(P.el('span', 'gym-top-fill'));
    const kind = P.el('span', 'gym-kind', choice.label);
    kind.setAttribute('data-label', '');
    kind.setAttribute('data-nowrap', '');
    kind.setAttribute('data-gym-kind', '');
    top.appendChild(kind);
    node.appendChild(top);

    const note = P.el('span', 'gym-note', choice.note);
    note.setAttribute('data-gym-note', '');
    node.appendChild(note);

    node.appendChild(starRow(P, config, choice));

    const tk = trainingKind(config, choice);
    if (choice.aceChance !== null && choice.aceChance !== undefined) {
      const line = P.el('span', 'gym-chance' + (choice.needsConfirm ? ' is-low' : ''), chanceText(choice));
      line.setAttribute('data-chance', '');
      line.setAttribute('data-label', '');
      line.setAttribute('data-nowrap', '');
      node.appendChild(line);
    } else if (tk === 'recovery') {
      const line = P.el('span', 'gym-chance gym-rate', TEXT.recoveryRate + TEXT.times + rate(choice.trainingRate));
      line.setAttribute('data-rate', '');
      line.setAttribute('data-label', '');
      line.setAttribute('data-nowrap', '');
      node.appendChild(line);
    }
    return note;
  }

  ui.gymCards = { TEXT, STAR_KEYS, starMax, pct, rate, trainingKind, chanceText, primaryOf, ordered };

  // 移籍の話の画面（T-213。src/ui/screen-transfer.js）が、誘ってきたジムの★4項目を同じ形で出すのに使う
  ui.gymText = { TEXT, STAR_KEYS, gymDef, starMax, starRow };

  function render(root, ctx) {
    const P = ui.parts;
    const game = ctx.game;
    const config = ctx.config;
    if (!game) throw new Error('進行（Dopa.ui.game）が読めていません');
    game.ensure();
    const view = game.view();
    if (view.phase !== 'gym') throw new Error('ジム選択の局面ではありません: ' + view.phase);
    const choices = (view.choices || []).filter((c) => game.find({ type: 'chooseGym', gym: c.key }));
    if (!choices.length) throw new Error('選べるジムがありません');

    const page = P.el('div', 'screen gym');
    page.appendChild(P.topRow(TEXT.head, game.find({ type: 'back' }) ? () => game.back() : null));

    const lead = P.el('p', 'gym-lead', TEXT.lead);
    lead.setAttribute('data-nowrap', '');
    page.appendChild(lead);

    const primary = primaryOf(config, choices);
    const list = P.el('div', 'gym-list');
    const armable = [];
    const disarmAll = () => armable.forEach((x) => x.disarm());

    ordered(config, choices).forEach((c) => {
      const isPrimary = c === primary;
      const card = P.button('gym-card ' + (isPrimary ? 'is-primary' : 'btn-sub'));
      card.setAttribute('data-action', 'chooseGym');
      if (isPrimary) card.setAttribute('data-primary', '');
      const note = fillCard(P, config, card, c);
      const decide = () => game.send({ type: 'chooseGym', gym: c.key });

      if (!c.needsConfirm) {
        card.addEventListener('click', () => {
          disarmAll();
          decide();
        });
        list.appendChild(card);
        return;
      }

      // 2回押し（確認の要るジム。K7）。1回目はひとことの行を確かめの文に替える
      card.setAttribute('data-confirm', '');
      const noteText = note.textContent;
      const arm = () => {
        card.setAttribute('data-armed', '');
        note.textContent = TEXT.armed;
        note.setAttribute('data-armed-text', '');
        game.gymArmed = c.key;
      };
      const disarm = () => {
        card.removeAttribute('data-armed');
        note.textContent = noteText;
        note.removeAttribute('data-armed-text');
        if (game.gymArmed === c.key) game.gymArmed = null;
      };
      armable.push({ disarm });
      card.addEventListener('click', () => {
        if (!card.hasAttribute('data-armed')) {
          disarmAll();
          arm();
          return;
        }
        disarm();
        decide();
      });
      if (game.gymArmed === c.key) arm();
      list.appendChild(card);
    });
    page.appendChild(list);

    page.appendChild(P.el('div', 'screen-fill'));
    root.appendChild(page);
  }

  ui.registerScreen('gym', { render, presets: ui.presets ? ui.presets.names('gym') : [] });
})(typeof globalThis !== 'undefined' ? globalThis : this);
