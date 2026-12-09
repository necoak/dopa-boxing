'use strict';
// ジム選択（T-207。企画書6節「ジム」「ジム選択の画面」、17節「画面一覧」のジム選択）。phase は gym。
// ジムのカード3枚。カードに、ジム名、種類、ひとこと、★4項目（練習・開花・マッチメイク・安全）、
// 序列のあるジムには「目安 エース N%・二番手以上 N%」。
// - ★は view.choices の stars をそのまま出す。★の最大（空の★を何個描くか）は Dopa.config.gyms の stars の最大
//   （見た目の物差し。ゲームの数ではない）。練習の★がない（stars.training が null）ジムは、言葉で出す：
//   練習の伸びが回復力で決まるジム（config.gyms の trainingByRecovery がある＝根性ジム）は「回復力次第」と
//   いまの回復力での練習倍率（view.choices の trainingRate）、毎期抽選のジム（config.gyms の lottery がある＝出稽古ジム）は「毎期抽選」
// - 目安は view.choices の aceChance・secondChance をそのまま出す（null のジムは序列がないので出さない）。
//   金満ジムはいまの config ではいつも 0% になる（M5 で見る既知の件。D-048 (4)）が、値をそのまま出す
// - 並び（企画書 V1、docs/backlog.md M2「PM が決めたこと」の7）：確認の要るカード（needsConfirm）をいちばん下に置かない。
//   町ジム（config.gyms の always）に確認が要らなければ町ジムがいちばん下で主ボタン。町ジムにも確認が要れば、
//   確認の要らないジム（view.choices の順で最初のもの）がいちばん下で主ボタン。ほかのカードは view.choices の順のまま上に並べる
// - 確認の要るカードは2回押し（data-confirm）。1回目で確かめの見た目（data-armed、「もう一度押すと決定」）になり、2回目で決まる。
//   ほかのカードを押すと確かめは消える（確認の要るカードなら確かめが移り、要らないカードならそのジムに決まる）。
//   1回押したジムは画面だけが持つ入力の状態（ctx.game.draft.gym）に置く（見本 gym:confirm はこれで作る）
// - 決めると chooseGym。序列のあるジムは序列の発表（gymrank）、ないジムは1期目（practice）へ（進む先はエンジンの phase が決める）。
//   「戻る」は上の行（seniors に戻る。エンジンの back。1期目が始まったらこの画面には来ない）

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  // ★4項目（view.choices の stars のキー）と見出し（企画書6節「ジム選択の画面」の列の名前）
  const STARS = [
    { key: 'training', label: '練習' },
    { key: 'insight', label: '開花' },
    { key: 'matchmaking', label: 'マッチメイク' },
    { key: 'safety', label: '安全' },
  ];

  function gymDef(config, key) {
    return (config.gyms || []).find((g) => g.key === key) || null;
  }

  // ★の最大（config.gyms の stars の最大。空の★を描く数を決めるだけ）
  function starMax(config) {
    let max = 0;
    (config.gyms || []).forEach((g) => {
      Object.keys(g.stars || {}).forEach((k) => {
        const v = g.stars[k];
        if (typeof v === 'number' && v > max) max = v;
      });
    });
    return max;
  }

  // 練習の★がないジムの言葉（ジムの決まりは config.gyms から読む。どちらでもなければ null）
  function trainingWords(config, choice) {
    const def = gymDef(config, choice.key);
    if (def && def.trainingByRecovery) return { kind: 'recovery', text: '回復力次第', rate: choice.trainingRate };
    if (def && def.lottery) return { kind: 'lottery', text: '毎期抽選', rate: null };
    return null;
  }

  // 主ボタン（いちばん下）にするカードのキー：町ジムに確認が要らなければ町ジム、要れば確認の要らない最初のジム
  function primaryKey(config, choices) {
    const town = choices.find((c) => {
      const def = gymDef(config, c.key);
      return def && def.always;
    });
    if (town && !town.needsConfirm) return town.key;
    const free = choices.find((c) => !c.needsConfirm);
    return free ? free.key : null;
  }

  // 画面の並び（主ボタンのカードをいちばん下へ。ほかは view.choices の順）
  function ordered(config, choices) {
    const key = primaryKey(config, choices);
    const rest = choices.filter((c) => c.key !== key);
    const last = choices.filter((c) => c.key === key);
    return rest.concat(last);
  }

  function stars(p, max, n) {
    const box = p.el('span', 'gstars');
    box.setAttribute('data-stars', String(n));
    box.setAttribute('aria-label', '★' + n);
    for (let i = 0; i < max; i += 1) box.appendChild(p.el('span', i < n ? 'gstar gstar-on' : 'gstar gstar-off', '★'));
    return box;
  }

  // カード1枚。opts: { primary, max, onClick }
  function card(choice, config, opts) {
    const p = ui.parts;
    const o = opts || {};
    const node = p.button(null, { action: 'gym', primary: o.primary, confirm: !!choice.needsConfirm, onClick: o.onClick });
    node.className = 'btn gcard gcard-' + choice.key + (o.primary ? ' gcard-primary' : '') + (choice.needsConfirm ? ' gcard-confirm' : '');
    node.setAttribute('data-gym', choice.key);

    // 1行目：ジム名と種類
    const top = p.el('span', 'gcard-top');
    const name = p.el('span', 'gcard-name', choice.name);
    name.setAttribute('data-label', '');
    name.setAttribute('data-nowrap', '');
    top.appendChild(name);
    const kind = p.el('span', 'gcard-kind', choice.label);
    kind.setAttribute('data-label', '');
    kind.setAttribute('data-nowrap', '');
    top.appendChild(kind);
    node.appendChild(top);

    // ひとこと
    node.appendChild(p.el('span', 'gcard-note', choice.note));

    // ★4項目（練習の★がないジムは言葉）
    const grid = p.el('span', 'gcard-stars');
    STARS.forEach((s) => {
      const v = choice.stars ? choice.stars[s.key] : null;
      const words = s.key === 'training' && (v === null || v === undefined) ? trainingWords(config, choice) : null;
      const cell = p.el('span', 'gcard-star' + (words ? ' gcard-star-words' : ''));
      cell.setAttribute('data-star', s.key);
      const l = p.el('span', 'gcard-star-label', s.label);
      l.setAttribute('data-label', '');
      l.setAttribute('data-nowrap', '');
      cell.appendChild(l);
      if (words) {
        // 言葉と、（回復力次第なら）いまの練習倍率を縦に重ねる（幅320でも列の幅に入る）
        const box = p.el('span', 'gcard-star-words-box');
        const w = p.el('span', 'gcard-star-text', words.text);
        w.setAttribute('data-words', words.kind);
        w.setAttribute('data-nowrap', '');
        box.appendChild(w);
        if (words.rate !== null && words.rate !== undefined) {
          const r = p.el('span', 'gcard-star-rate', 'いま' + p.rate(words.rate));
          r.setAttribute('data-nowrap', '');
          box.appendChild(r);
        }
        cell.appendChild(box);
      } else if (typeof v === 'number') {
        cell.appendChild(stars(p, o.max, v));
      }
      grid.appendChild(cell);
    });
    node.appendChild(grid);

    // 序列の目安（序列のあるジムだけ。view の値をそのまま）
    if (choice.aceChance !== null && choice.aceChance !== undefined) {
      const odds = p.el('span', 'gcard-odds');
      const l = p.el('span', 'gcard-odds-label', '目安');
      l.setAttribute('data-label', '');
      l.setAttribute('data-nowrap', '');
      odds.appendChild(l);
      const ace = p.el('span', 'gcard-odds-item gcard-odds-ace', 'エース ' + p.pct(choice.aceChance) + '%');
      ace.setAttribute('data-nowrap', '');
      odds.appendChild(ace);
      const second = p.el('span', 'gcard-odds-item gcard-odds-second', '二番手以上 ' + p.pct(choice.secondChance) + '%');
      second.setAttribute('data-nowrap', '');
      odds.appendChild(second);
      node.appendChild(odds);
    }

    // 確認の要るカードの知らせ（1回目のあとは「もう一度押すと決定」に変わる）
    if (choice.needsConfirm) {
      const hint = p.el('span', 'gcard-hint', '埋もれやすい。2回押すと決定');
      hint.setAttribute('data-label', '');
      hint.setAttribute('data-nowrap', '');
      node.appendChild(hint);
    }
    return node;
  }

  function render(root, ctx) {
    const game = ctx.game;
    if (!game) throw new Error('gym の画面に進行（ctx.game）がありません');
    const p = ui.parts;
    const config = ctx.config;
    const view = game.view;
    const choices = view.choices || [];
    const draft = game.draft;
    const max = starMax(config);

    // 1回押したジム（画面だけが持つ入力）。確認の要るカードでなければ持たない
    if (!choices.some((c) => c.key === draft.gym && c.needsConfirm)) draft.gym = null;

    const page = p.page('gym');
    const back = game.can({ type: 'back' })
      ? p.backButton(() => {
          draft.gym = null;
          game.act({ type: 'back' });
        })
      : null;
    page.appendChild(p.head('ジム選択', back));

    const list = p.el('div', 'gcard-list');
    const cards = [];
    const first = primaryKey(config, choices);
    ordered(config, choices).forEach((c) => {
      const can = game.can({ type: 'chooseGym', gym: c.key });
      if (!can) return;
      const node = card(c, config, {
        primary: c.key === first,
        max,
        onClick: () => {
          if (c.needsConfirm && draft.gym !== c.key) {
            arm(c.key);
            return;
          }
          draft.gym = null;
          game.act({ type: 'chooseGym', gym: c.key });
        },
      });
      cards.push({ key: c.key, node });
      list.appendChild(node);
    });
    page.appendChild(list);
    root.appendChild(page);

    // 確かめの見た目を key のカードだけに付ける（null なら全部外す）
    function arm(key) {
      draft.gym = key;
      cards.forEach((c) => {
        const on = c.key === key;
        c.node.classList.toggle('gcard-armed', on);
        if (on) c.node.setAttribute('data-armed', '');
        else c.node.removeAttribute('data-armed');
        const hint = c.node.querySelector('.gcard-hint');
        if (hint) hint.textContent = on ? 'もう一度押すと決定' : '埋もれやすい。2回押すと決定';
      });
    }

    if (draft.gym) arm(draft.gym);
  }

  ui.gymView = { STARS, starMax, trainingWords, primaryKey, ordered };

  // 始めるまでの局面（steps）。選手作成 → 適性の軽いほうの階級 → 先輩なし
  const STEPS = [
    { type: 'createBoxer', style: 'fighter' },
    { type: 'next' },
    (view) => ({ type: 'chooseWeightClass', weightClass: view.choices.find((c) => c.fit).key }),
    { type: 'chooseSeniors', ids: [] },
  ];

  const keysOf = (view) => view.choices.map((c) => c.key).join(',');
  const find = (view, key) => view.choices.find((c) => c.key === key) || null;

  ui.registerScreen('gym', {
    render,
    // 見本の作り方（src/ui/presets.js）。主人公はほかの画面の見本と同じ作り（ファイター、適性の軽いほう、先輩なし）。
    // 候補はシードで決まる（町ジムが必ず1つ、残り2つは抽選）ので、狙った候補が出るシードを選んだ
    // 町ジムと金満ジムを含む候補（町ジムに確認は要らない。金満ジムは確認が要る）
    base: {
      seed: 2,
      mode: 'normal',
      steps: STEPS,
      expect: (view) =>
        find(view, 'town') && !find(view, 'town').needsConfirm && find(view, 'rich') && find(view, 'rich').needsConfirm
          ? true
          : '町ジム（確認なし）と金満ジム（確認あり）の候補ではない（' + keysOf(view) + '）',
    },
    presets: {
      // 根性ジムと出稽古ジムが候補（練習の★がない2つ）
      special: {
        seed: 11,
        mode: 'normal',
        steps: STEPS,
        expect: (view) =>
          find(view, 'spirit') && find(view, 'nomad') && find(view, 'spirit').stars.training === null && find(view, 'nomad').stars.training === null
            ? true
            : '根性ジムと出稽古ジムの候補ではない（' + keysOf(view) + '）',
      },
      // 確認の要る金満ジムを1回押した（既定と同じ候補。1回押したのは画面だけが持つ入力の状態）
      confirm: {
        seed: 2,
        mode: 'normal',
        steps: STEPS,
        draft: ({ view }) => ({ gym: view.choices.find((c) => c.key === 'rich' && c.needsConfirm).key }),
        expect: (view) => (find(view, 'rich') && find(view, 'rich').needsConfirm ? true : '確認の要る金満ジムがない（' + keysOf(view) + '）'),
      },
      // 町ジムにも確認が要る選手（まれ。2000シードで20）。確認の要らないジムがいちばん下
      'town-confirm': {
        seed: 13,
        mode: 'normal',
        steps: STEPS,
        expect: (view) =>
          find(view, 'town') && find(view, 'town').needsConfirm && view.choices.some((c) => !c.needsConfirm)
            ? true
            : '町ジムに確認が要る候補ではない（' + keysOf(view) + '）',
      },
    },
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
