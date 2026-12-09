'use strict';
// 階級選択（T-205。企画書5節「階級」「適性からのずれ」、17節「画面一覧」の階級選択）。phase は weightClass。
// 身長・リーチと適性階級、選べる階級のカード（view.choices の順＝軽い順）。カードには階級名、上限体重、
// 階級ごとの3つの違い（国内の層、世界の壁、KOの出やすさ）、適性の印か、ずれのペナルティ（減量か増量か、何に効くか）。
// - 主ボタンは適性階級のカード（2つあるときは軽いほう＝view.choices で先に来る fit のもの）。カードは軽い順のまま並べる
//   （進むボタンが複数ある画面なので、主ボタンをいちばん下に動かさない。docs/backlog.md K7）
// - カードを押すと chooseWeightClass。「戻る」は上の行（created に戻る。エンジンの back）
// - 値は全部 view.choices から出す（limitKg・depth・worldWall・koRate・fit・diff・penalty）。ペナルティの倍率は
//   view.choices の penalty（エンジンが特殊能力〔減量の達人・減量苦〕まで入れて出した値）をそのまま出す。
//   config.classShift から計算し直さない
// - 3つの違いは、言葉（符号で「厚い・ふつう・薄い」など）と、7階級の中での位置を示す横棒で見比べられるようにする。
//   横棒の長さは、Dopa.config.weightClasses の同じ項目の最小〜最大の中の位置（見た目の物差し。ゲームの数ではない）。
//   国内の層と世界の壁は試合の相手に足す点数なので、点数そのものは出さない（企画書 U9：内部の点数を出さない）
//
// カードの部品は ui.weightCards に置き、階級の変更（screen-classchange.js）でも使う。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  // 3つの違いの言葉（値の符号で選ぶ。数は書かない）
  const WORDS = {
    depth: { plus: '厚い', zero: 'ふつう', minus: '薄い' },
    worldWall: { plus: '高い', zero: 'ふつう', minus: '低い' },
  };
  // 列の見出し（並びは画面の左から）
  const METRICS = [
    { key: 'depth', label: '国内の層' },
    { key: 'worldWall', label: '世界の壁' },
    { key: 'koRate', label: 'KOの出やすさ' },
  ];

  function signWord(words, v) {
    if (v > 0) return words.plus;
    if (v < 0) return words.minus;
    return words.zero;
  }

  function abilityLabel(config, key) {
    const def = config.abilities.find((a) => a.key === key);
    return def ? def.label : key;
  }

  // 7階級の中での位置（0〜1）。横棒の長さにだけ使う
  function position(config, key, v) {
    const values = config.weightClasses.map((w) => w[key]);
    const min = Math.min.apply(null, values);
    const max = Math.max.apply(null, values);
    if (!(max > min)) return 0;
    return (v - min) / (max - min);
  }

  function metricText(choice, key) {
    // 倍率は小数1桁以上で出す（1 は「1.0倍」。企画書5節の表の書き方）
    if (key === 'koRate') return (Number.isInteger(choice.koRate) ? choice.koRate.toFixed(1) : String(choice.koRate)) + '倍';
    return signWord(WORDS[key], choice[key]);
  }

  // ずれのペナルティの項目（言葉の配列）。view.choices の penalty から作る（倍率は penalty の値そのまま）
  function penaltyItems(config, choice) {
    const pen = choice.penalty || {};
    const out = [];
    if (choice.diff < 0) {
      if (pen.staminaToughnessRate !== undefined && pen.staminaToughnessRate !== 1) {
        out.push('試合で' + abilityLabel(config, 'stamina') + '・' + abilityLabel(config, 'toughness') + '×' + pen.staminaToughnessRate);
      }
      if (pen.injuryRate !== undefined && pen.injuryRate !== 1) out.push('怪我しやすさ×' + pen.injuryRate);
    } else if (choice.diff > 0) {
      if (pen.powerRate !== undefined && pen.powerRate !== 1) out.push('試合で' + abilityLabel(config, 'power') + '×' + pen.powerRate);
      if (pen.opponentBonus) out.push('相手が強くなる');
    }
    return out;
  }

  function badge(p, cls, text) {
    const b = p.el('span', 'wcard-badge ' + cls, text);
    b.setAttribute('data-label', '');
    b.setAttribute('data-nowrap', '');
    return b;
  }

  // 3つの違いの列の見出し（カードの列と同じ並び。カードより上に1回だけ出す）
  function legend() {
    const p = ui.parts;
    const row = p.el('div', 'wcard-legend');
    METRICS.forEach((m) => {
      const l = p.el('span', 'wcard-legend-item', m.label);
      l.setAttribute('data-label', '');
      l.setAttribute('data-nowrap', '');
      row.appendChild(l);
    });
    return row;
  }

  // カード1枚。opts: { tag（'button' か 'div'）, primary, confirm, current（いまの階級）, metrics（3つの違いを出すか）,
  //                   kg（上限体重を出すか。省くと出す）, onClick }
  function card(choice, config, opts) {
    const p = ui.parts;
    const o = opts || {};
    const isButton = o.tag !== 'div';
    const node = isButton ? p.button(null, { action: 'weight', primary: o.primary, confirm: o.confirm, onClick: o.onClick }) : p.el('div', '');
    node.className = (isButton ? 'btn ' : '') + 'wcard' + (o.primary ? ' wcard-primary' : '') + (choice.fit ? ' wcard-fit' : ' wcard-shift') + (o.current ? ' wcard-current' : '');
    node.setAttribute('data-weight', choice.key);
    node.setAttribute('data-fit', choice.fit ? '1' : '0');
    if (o.current) node.setAttribute('data-current', '');

    // 1行目：階級名、上限体重、印（いまの階級、適性、減量・増量）
    const top = p.el('span', 'wcard-top');
    const name = p.el('span', 'wcard-name', choice.label);
    name.setAttribute('data-label', '');
    name.setAttribute('data-nowrap', '');
    top.appendChild(name);
    if (o.kg !== false) {
      const kg = p.el('span', 'wcard-kg', choice.limitKg + 'kgまで');
      kg.setAttribute('data-nowrap', '');
      top.appendChild(kg);
    }
    const badges = p.el('span', 'wcard-badges');
    if (o.current) badges.appendChild(badge(p, 'wcard-badge-current', 'いまの階級'));
    if (choice.fit) badges.appendChild(badge(p, 'wcard-badge-fit', '適性'));
    else badges.appendChild(badge(p, 'wcard-badge-shift', choice.diff < 0 ? '減量' : '増量'));
    top.appendChild(badges);
    node.appendChild(top);

    // 2行目：3つの違い（言葉と横棒）
    if (o.metrics) {
      const row = p.el('span', 'wcard-metrics');
      METRICS.forEach((m) => {
        const cell = p.el('span', 'wcard-metric wcard-metric-' + m.key);
        cell.setAttribute('data-metric', m.key);
        const v = p.el('span', 'wcard-metric-value', metricText(choice, m.key));
        v.setAttribute('data-nowrap', '');
        cell.appendChild(v);
        const bar = p.el('span', 'wcard-bar');
        const fill = p.el('span', 'wcard-bar-fill');
        // 棒の長さは CSS（weight.css の .wcard-bar-fill）が --pos（0〜1）から決める
        fill.style.setProperty('--pos', String(position(config, m.key, choice[m.key])));
        bar.appendChild(fill);
        cell.appendChild(bar);
        row.appendChild(cell);
      });
      node.appendChild(row);
    }

    // 3行目：ずれのペナルティ（適性でない階級だけ）
    if (!choice.fit) {
      const items = penaltyItems(config, choice);
      const row = p.el('span', 'wcard-penalty');
      row.setAttribute('data-penalty', choice.diff < 0 ? 'down' : 'up');
      if (!items.length) {
        row.appendChild(p.el('span', 'wcard-penalty-item', 'ペナルティなし'));
      } else {
        items.forEach((t) => {
          const it = p.el('span', 'wcard-penalty-item', t);
          it.setAttribute('data-nowrap', '');
          row.appendChild(it);
        });
      }
      node.appendChild(row);
    }
    return node;
  }

  ui.weightCards = { card, legend, penaltyItems, metricText, METRICS };

  function render(root, ctx) {
    const game = ctx.game;
    if (!game) throw new Error('weight の画面に進行（ctx.game）がありません');
    const p = ui.parts;
    const config = ctx.config;
    const view = game.view;
    const boxer = view.boxer;
    if (!boxer) throw new Error('weight の画面に選手（view.boxer）がありません');

    const page = p.page('weight');
    const back = game.can({ type: 'back' }) ? p.backButton(() => game.act({ type: 'back' })) : null;
    page.appendChild(p.head('階級選択', back));

    // 身長・リーチと適性階級
    const info = p.el('div', 'weight-info');
    const body = p.el('span', 'weight-info-item');
    const bodyLabel = p.el('span', 'weight-info-label', '身長・リーチ');
    bodyLabel.setAttribute('data-label', '');
    body.appendChild(bodyLabel);
    const bodyValue = p.el('span', 'weight-info-value', boxer.height + 'cm・' + boxer.reach + 'cm');
    bodyValue.setAttribute('data-nowrap', '');
    body.appendChild(bodyValue);
    info.appendChild(body);
    const fit = p.el('span', 'weight-info-item');
    const fitLabel = p.el('span', 'weight-info-label', '適性');
    fitLabel.setAttribute('data-label', '');
    fit.appendChild(fitLabel);
    const fitNames = (view.choices || []).filter((c) => c.fit).map((c) => c.label);
    const fitValue = p.el('span', 'weight-info-value', fitNames.join('・'));
    fitValue.setAttribute('data-nowrap', '');
    fit.appendChild(fitValue);
    info.appendChild(fit);
    page.appendChild(info);

    // カード（軽い順）。主ボタンは適性の最初（軽いほう）
    const choices = (view.choices || []).filter((c) => game.can({ type: 'chooseWeightClass', weightClass: c.key }));
    const firstFit = choices.find((c) => c.fit);
    const primaryKey = firstFit ? firstFit.key : choices.length ? choices[0].key : null;
    const list = p.el('div', 'wcard-list');
    list.appendChild(legend());
    choices.forEach((c) => {
      list.appendChild(
        card(c, config, {
          primary: c.key === primaryKey,
          metrics: true,
          onClick: () => game.act({ type: 'chooseWeightClass', weightClass: c.key }),
        })
      );
    });
    page.appendChild(list);

    root.appendChild(page);
  }

  ui.registerScreen('weight', {
    render,
    // 見本の作り方（src/ui/presets.js）。選手作成の「次へ」の直後（局面 weightClass）
    base: {
      // 適性階級が2つ（ライト級・ウェルター級）。選べる階級が4つ（最多）。created の既定と同じ選手
      seed: 1,
      mode: 'normal',
      steps: [{ type: 'createBoxer', style: 'fighter' }, { type: 'next' }],
      expect: (view) => {
        const fit = view.choices.filter((c) => c.fit).length;
        return fit === 2 && view.choices.length === 4 ? true : '適性 ' + fit + '・選べる ' + view.choices.length;
      },
    },
    presets: {
      // 適性階級が1つ（ミドル級）。選べる階級が2つ（最少）
      single: {
        seed: 2,
        mode: 'normal',
        steps: [{ type: 'createBoxer', style: 'fighter' }, { type: 'next' }],
        expect: (view) => {
          const fit = view.choices.filter((c) => c.fit).map((c) => c.key);
          return fit.join(',') === 'middle' && view.choices.length === 2 ? true : '適性 ' + fit.join(',') + '・選べる ' + view.choices.length;
        },
      },
    },
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
