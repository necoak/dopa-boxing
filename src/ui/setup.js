'use strict';
// 始めるまでの画面（T-202〜T-204）：タイトル、モード選択、遊び方、選手作成（入力・抽選の結果）、
// 階級選択、先輩選択、ジム選択。
// 企画書「画面一覧」「始めるまでの『戻る』」。どの画面からも1つ前に戻れる（エンジンの back）。
// 選ぶ画面は、カードを押して選び、いちばん下の主ボタンで決める（企画書 V1）。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});
  const h = ui.h;
  const session = ui.session;
  const cfg = () => Dopa.config;

  // 選ぶカード（ラジオの代わり）。押すと下書きに入れて描き直す
  function choiceCard(opts, children) {
    return h(
      'button',
      {
        type: 'button',
        class: ['card', 'card-choice', opts.selected ? 'card-selected' : null, opts.className || null],
        attrs: { 'aria-pressed': opts.selected ? 'true' : 'false' },
        data: { choice: opts.key },
        on: { click: opts.onClick },
      },
      children
    );
  }
  ui.choiceCard = choiceCard;

  // =========================================================================
  // タイトル
  // =========================================================================
  ui.registerScreen('title', {
    render() {
      const count = session.saved.length;
      const actions = [
        ui.button('遊び方', { action: 'howto', onClick: () => ui.goScreen('howto') }),
        ui.button('選手名鑑', { action: 'roster', sub: count ? count + '人' : 'まだいません', onClick: () => ui.goScreen('roster') }),
        session.last ? ui.button('前回と同じ設定で', { action: 'again', sub: '抽選はやり直す', onClick: () => ui.startAgain() }) : null,
        ui.button('はじめる', { primary: true, action: 'start', onClick: () => ui.startGame() }),
      ];
      return ui.page({
        className: 'screen-title',
        body: [
          h(
            'div',
            { class: 'logo' },
            h('div', { class: 'logo-ring' }, h('span', { class: 'logo-main', text: 'ドパ拳' })),
            h('p', { class: 'logo-sub', text: 'ドーパミン・ボクシング' }),
            h('p', { class: 'logo-lead', text: '高校でジムに入門し、半年に1回スロットを回して、プロの王座を目指す。' })
          ),
          h('p', { class: 'version', text: 'ver ' + cfg().version }),
        ],
        actions,
      });
    },
  });

  // 前回と同じ設定で：モードと名前・スタイルを入れて抽選まで進める（企画書「プレイヤーが決めるもの」）。
  // 階級・先輩・ジムは下書きに入れておき、それぞれの画面で最初から選ばれた形にする
  ui.startAgain = function () {
    const last = session.last;
    ui.startGame();
    if (!last) return;
    session.draft = Object.assign({}, last);
    ui.dispatch({ type: 'chooseMode', mode: last.mode });
    ui.dispatch({ type: 'createBoxer', name: last.name || '', style: last.style });
  };

  // =========================================================================
  // モード選択
  // =========================================================================
  ui.registerScreen('mode', {
    render(view) {
      // いちばん下を「通常」にする（主ボタン。企画書 V1）
      const order = view.choices.slice().reverse();
      const buttons = order.map((m) =>
        ui.button(m.label, {
          primary: m.key === 'normal',
          action: 'mode-' + m.key,
          sub: m.note + '（能力の上限 ' + m.abilityCap + '）',
          className: 'btn-mode',
          onClick: () => ui.dispatch({ type: 'chooseMode', mode: m.key }),
        })
      );
      return ui.page({
        title: 'モードを選ぶ',
        back: () => ui.goTitle(),
        className: 'screen-mode',
        body: [h('p', { class: 'lead', text: '難しさを選びます。あとから変えられません。' })],
        actions: buttons,
      });
    },
  });

  // =========================================================================
  // 遊び方
  // =========================================================================
  ui.registerScreen('howto', {
    render() {
      const c = cfg();
      const section = (title, children) => h('section', { class: 'howto-sec' }, h('h2', { text: title }), children);
      const tierRows = c.reel.tiers.map((t) =>
        h(
          'tr',
          null,
          h('td', { text: t.label }),
          h('td', { text: t.growth[0] === t.growth[1] ? '+' + t.growth[0] : '+' + t.growth[0] + '〜' + t.growth[1] }),
          h('td', { text: ui.percent(t.prob) })
        )
      );
      return ui.page({
        title: '遊び方',
        back: () => ui.goTitle(),
        className: 'screen-howto',
        body: [
          section('流れ', [
            h('p', { text: 'モードを選び、選手を作り、階級・先輩・ジムを決めたら入門。1回押すと半年（1期）が進みます。練習のスロットを回し、試合を1戦します。' }),
            h('p', { text: '高校3年のあとプロテスト。C級・B級・A級と上がり、国内ランカーから王座に挑みます。国内 → 環太平洋 → 世界。' }),
          ]),
          section('スロットの役', [
            h('table', { class: 'table' }, h('thead', null, h('tr', null, h('th', { text: '役' }), h('th', { text: '伸び' }), h('th', { text: '確率' }))), h('tbody', null, tierRows)),
            h('p', { class: 'muted', text: '能力が80以上のリールは伸びが半分になります。ドパゾーン中は特大以上が出やすくなります。' }),
          ]),
          section('ジムの違い', c.gyms.map((g) => h('p', null, h('b', { text: g.label + '：' }), g.note))),
          section('階級の選び方', [
            h('p', { text: '体格で適性の階級が決まり、その前後から選べます。軽い階級は国内が厳しく世界が近い。重い階級は国内が近く世界が遠い。' }),
          ]),
          section('怪我', [
            h('p', { text: '試合と練習で怪我をします。回復力が高いほど怪我をしにくくなります。重い怪我はドクターストップで引退です（超接待では起きません）。' }),
          ]),
          section(
            '特殊能力',
            c.perks.rare.concat(c.perks.minus).map((p) => h('p', null, h('b', { text: p.label + '：' }), p.note || ''))
          ),
          section('保存', [
            h('p', { text: 'ドクターストップ以外で引退した選手は名鑑に残り、次の選手の先輩にできます。' }),
          ]),
        ],
        actions: [ui.button('タイトルへ', { primary: true, action: 'title', onClick: () => ui.goTitle() })],
      });
    },
  });

  // =========================================================================
  // 選手作成（入力）
  // =========================================================================
  ui.registerScreen('create', {
    render(view) {
      const d = session.draft;
      if (!d.style) d.style = cfg().styles[0].key;
      const input = h('input', {
        type: 'text',
        class: 'name-input',
        value: d.name || '',
        attrs: { maxlength: String(cfg().create.nameMaxLength), placeholder: '名前（空ならおまかせ）', 'aria-label': '名前' },
        on: {
          input: (e) => {
            d.name = e.target.value;
          },
        },
      });
      const auto = h('button', {
        type: 'button',
        class: 'btn btn-secondary btn-small btn-auto',
        text: 'おまかせ',
        data: { action: 'randomName' },
        on: {
          click: () => {
            // 架空の名前はエンジンの一覧から引く。シードとは別の乱数（遊びの結果に効かない）
            const rng = Dopa.rng.create(Math.floor(Math.random() * 2147483647) + 1);
            d.name = Dopa.boxer.randomName(rng);
            ui.render();
          },
        },
      });
      const styles = view.choices.map((s) =>
        choiceCard(
          {
            key: s.key,
            selected: d.style === s.key,
            onClick: () => {
              d.style = s.key;
              ui.render();
            },
          },
          [
            h('span', { class: 'card-title', text: s.label }),
            h('span', { class: 'card-note', text: s.note }),
            h('span', { class: 'card-meta', text: '最初から +' + cfg().create.styleBonus + '：' + s.bonus.map((k) => ui.find(cfg().abilities, k).label).join('・') }),
          ]
        )
      );
      return ui.page({
        title: '選手を作る',
        back: ui.backAction(),
        className: 'screen-create',
        body: [
          h('label', { class: 'field-label', text: '名前（全角' + cfg().create.nameMaxLength + '文字まで）' }),
          h('div', { class: 'name-row' }, input, auto),
          h('p', { class: 'field-label', text: 'ファイトスタイル' }),
          h('div', { class: 'cards' }, styles),
          h('p', { class: 'muted', text: '体格・初期能力・成長型・天才型かどうかは抽選で決まります。' }),
        ],
        actions: [
          ui.button('この選手で抽選する', {
            primary: true,
            action: 'createBoxer',
            onClick: () => ui.dispatch({ type: 'createBoxer', name: d.name || '', style: d.style }),
          }),
        ],
      });
    },
  });

  // =========================================================================
  // 選手作成（抽選の結果）
  // =========================================================================
  ui.registerScreen('created', {
    render(view) {
      const b = view.boxer;
      return ui.page({
        title: '抽選の結果',
        back: ui.backAction(),
        className: 'screen-created',
        body: [
          h(
            'div',
            { class: ['card', 'profile', b.genius ? 'profile-genius' : null] },
            b.genius ? h('p', { class: 'genius', text: '天才型！' }) : null,
            h('p', { class: 'profile-name', text: b.name }),
            ui.facts([
              ['スタイル', b.styleLabel],
              ['身長', b.height + 'cm'],
              ['リーチ', b.reach + 'cm'],
              ['適性', b.fitClasses.map(ui.classLabel).join('・')],
              ['成長型', 'プロテストで分かる'],
            ])
          ),
          ui.abilityList(view, { delta: false }),
          h('p', { class: 'field-label', text: '特殊能力' }),
          ui.perkChips(view.perks, { empty: 'なし' }),
        ],
        actions: [ui.button('階級を選ぶ', { primary: true, action: 'next', onClick: () => ui.dispatch({ type: 'next' }) })],
      });
    },
  });

  // =========================================================================
  // 階級選択（と、途中の階級の変更）
  // =========================================================================
  const DEPTH_WORD = (n) => (n > 0 ? '厚い' : n < 0 ? '薄い' : 'ふつう');
  const WALL_WORD = (n) => (n <= -5 ? 'かなり近い' : n < 0 ? '近い' : n === 0 ? 'ふつう' : n < 8 ? '遠い' : 'かなり遠い');
  const KO_WORD = (r) => (r >= 1.2 ? '出やすい' : r <= 0.8 ? '出にくい' : 'ふつう');

  // ずれのペナルティの言い方（エンジンが出した penalty を言葉にするだけ）
  function penaltyText(c) {
    if (c.diff === 0) return '適性ちょうど';
    const p = c.penalty;
    if (c.diff < 0) {
      if (p.staminaToughnessRate === 1 && p.injuryRate === 1) return '減量（ペナルティなし）';
      return '減量：スタミナ・タフネス' + ui.times(p.staminaToughnessRate) + '、怪我' + ui.times(p.injuryRate);
    }
    return '増量：パンチ力' + ui.times(p.powerRate) + '、相手が強くなる';
  }

  ui.weightClassCard = function (c, selected, onClick, current) {
    return choiceCard({ key: c.key, selected, onClick, className: c.fit ? 'card-fit' : null }, [
      h(
        'span',
        { class: 'card-title' },
        c.label,
        h('span', { class: 'card-tag', text: c.limitKg + 'kg' }),
        c.fit ? h('span', { class: 'card-tag tag-fit', text: '適性' }) : null,
        current ? h('span', { class: 'card-tag', text: 'いま' }) : null
      ),
      h('span', { class: 'card-meta', text: '国内の層 ' + DEPTH_WORD(c.depth) + '・世界 ' + WALL_WORD(c.worldWall) + '・KO ' + KO_WORD(c.koRate) }),
      h('span', { class: ['card-note', c.diff ? 'warn' : null], text: penaltyText(c) }),
    ]);
  };

  ui.registerScreen('weightClass', {
    render(view) {
      const d = session.draft;
      const keys = view.choices.map((c) => c.key);
      if (keys.indexOf(d.weightClass) < 0) {
        const fit = view.choices.find((c) => c.fit);
        d.weightClass = fit ? fit.key : keys[0];
      }
      const pick = view.choices.find((c) => c.key === d.weightClass);
      return ui.page({
        title: '階級を選ぶ',
        back: ui.backAction(),
        className: 'screen-weight',
        body: [
          h('p', { class: 'lead', text: '身長' + view.boxer.height + 'cm・リーチ' + view.boxer.reach + 'cm。適性とその前後から選べます。' }),
          h(
            'div',
            { class: 'cards' },
            view.choices.map((c) =>
              ui.weightClassCard(c, c.key === d.weightClass, () => {
                d.weightClass = c.key;
                ui.render();
              })
            )
          ),
          h('p', { class: 'muted', text: '軽い階級は国内が厳しく世界が近い。重い階級は国内が近く世界が遠い。' }),
        ],
        actions: [
          ui.button(pick.label + 'で決める', {
            primary: true,
            action: 'chooseWeightClass',
            onClick: () => ui.dispatch({ type: 'chooseWeightClass', weightClass: d.weightClass }),
          }),
        ],
      });
    },
  });

  // =========================================================================
  // 先輩選択
  // =========================================================================
  ui.registerScreen('seniors', {
    render(view) {
      const d = session.draft;
      const max = cfg().seniors.max;
      const ids = view.choices.map((s) => s.id);
      d.seniors = (d.seniors || []).filter((id) => ids.indexOf(id) >= 0);
      const chosenRows = session.state.savedList.filter((s) => d.seniors.indexOf(s.id) >= 0);
      const total = chosenRows.length ? Dopa.senior.totalBonus(view.boxer.style, view.boxer.weightClass, chosenRows) : 0;
      const cards = view.choices.map((s) => {
        const on = d.seniors.indexOf(s.id) >= 0;
        const full = !on && d.seniors.length >= max;
        return choiceCard(
          {
            key: s.id,
            selected: on,
            className: full ? 'card-dim' : null,
            onClick: () => {
              if (on) d.seniors = d.seniors.filter((x) => x !== s.id);
              else if (!full) d.seniors = d.seniors.concat([s.id]);
              ui.render();
            },
          },
          [
            h(
              'span',
              { class: 'card-title' },
              h('span', { class: 'rank rank-' + s.rank, text: s.rank }),
              ' ' + s.name,
              s.bestTitle === 'domestic' || s.bestTitle === 'pacific' || s.bestTitle === 'world' ? h('span', { class: 'card-tag tag-gold', text: '王座' }) : null
            ),
            h('span', { class: 'card-meta', text: ui.styleLabel(s.style) + '・' + ui.classLabel(s.weightClass) + '・' + ui.bestTitleLabel(s.bestTitle) + (s.defenses ? '・防衛' + s.defenses : '') }),
            h('span', { class: 'card-note', text: s.affinityLabel + '：成長 +' + Math.round(s.bonus * 1000) / 10 + '%' }),
            s.perks.length ? ui.perkChips(s.perks) : null,
          ]
        );
      });
      const label = d.seniors.length ? 'この' + d.seniors.length + '人で決める' : '先輩なしで進む';
      return ui.page({
        title: '先輩を選ぶ',
        back: ui.backAction(),
        className: 'screen-seniors',
        body: [
          h('p', { class: 'lead', text: '名鑑の選手を' + max + '人まで連れていけます。もう一度押すと外れます。' }),
          h('p', { class: 'sum', text: '選んだ ' + d.seniors.length + '/' + max + '人・成長 +' + Math.round(total * 1000) / 10 + '%（合計の上限 +' + Math.round(cfg().seniors.totalCap * 100) + '%）' }),
          cards.length ? h('div', { class: 'cards' }, cards) : h('p', { class: 'empty', text: 'まだ先輩がいません。引退した選手がここに並びます。' }),
        ],
        actions: [
          ui.button(label, {
            primary: true,
            action: 'chooseSeniors',
            onClick: () => ui.dispatch({ type: 'chooseSeniors', ids: d.seniors.slice() }),
          }),
        ],
      });
    },
  });

  // =========================================================================
  // ジム選択
  // =========================================================================
  ui.registerScreen('gym', {
    render(view) {
      const d = session.draft;
      const keys = view.choices.map((c) => c.key);
      if (keys.indexOf(d.gym) < 0) d.gym = keys[0];
      const pick = view.choices.find((c) => c.key === d.gym);
      const lottery = (key) => (ui.find(cfg().gyms, key) || {}).lottery;
      const cards = view.choices.map((g) => {
        let trainingText = ui.stars(g.stars.training);
        if (g.stars.training === null || g.stars.training === undefined) {
          const lot = lottery(g.key);
          trainingText = lot ? '毎期抽選（' + lot.map((l) => ui.times(l.training)).join(' / ') + '）' : '回復力次第（いま' + ui.times(g.trainingRate) + '）';
        }
        return choiceCard(
          {
            key: g.key,
            selected: g.key === d.gym,
            onClick: () => {
              d.gym = g.key;
              ui.render();
            },
          },
          [
            h('span', { class: 'card-title' }, g.name, h('span', { class: 'card-tag', text: g.label })),
            h('span', { class: 'card-note', text: g.note }),
            h(
              'span',
              { class: 'gym-stars' },
              h('span', { text: '練習 ' + trainingText }),
              h('span', { text: '開花 ' + ui.stars(g.stars.insight) }),
              h('span', { text: 'マッチメイク ' + ui.stars(g.stars.matchmaking) }),
              h('span', { text: '安全 ' + ui.stars(g.stars.safety) })
            ),
            g.aceChance !== null
              ? h('span', { class: ['card-meta', g.needsConfirm ? 'warn' : null], text: 'いまの能力なら エース ' + ui.percent(g.aceChance) + '・二番手以上 ' + ui.percent(g.secondChance) })
              : null,
          ]
        );
      });
      return ui.page({
        title: 'ジムを選ぶ',
        back: ui.backAction(),
        className: 'screen-gym',
        body: [h('p', { class: 'lead', text: 'ジムは最後まで変わりません（移籍は限られた機会だけ）。' }), h('div', { class: 'cards' }, cards)],
        actions: [
          ui.button(pick.name + 'に入門する', {
            primary: true,
            action: 'chooseGym',
            // エースも二番手も20%未満のジムは確認する（2回押し。企画書 U8）
            confirm: pick.needsConfirm ? '埋もれやすいジムです。もう一度押すと入門' : null,
            key: 'gym-' + pick.key,
            onClick: () => ui.dispatch({ type: 'chooseGym', gym: d.gym }),
          }),
        ],
      });
    },
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
