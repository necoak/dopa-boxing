'use strict';
// 練習（スピン）と試合の画面（T-205）と、期の途中で止まる知らせ（T-206）。
// - 練習の画面（play）：上の帯、リール7本（上段4本・下段3本）、試合の結果、能力の一覧、主ボタン
//   1期＝1タップ（企画書 V2）。ボタン1回で spin を1回送り、練習 → 試合 → 怪我まで進む
// - 止まる知らせ（序列の発表・プロテスト・昇格・怪我・節目・移籍・引退勧告・王座の選択・階級の変更）は、
//   練習の画面の上に重ねて出す（その期の結果を下に残したまま、押す場所は下の1つ）
// リールの止まり方・試合のラウンドの演出は M4（T-401・T-402）。いまは止まった結果を描く。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});
  const h = ui.h;
  const session = ui.session;
  const cfg = () => Dopa.config;

  const NO_FIGHT = {
    retake: 'プロテストの再受験に向けて練習した',
    injury: '怪我で試合に出られなかった',
    hand: '拳を痛めて試合に出られなかった',
    buried: '試合が組まれなかった（上の選手が先）',
  };

  function tierClass(tierKey) {
    return 'tier-' + tierKey;
  }

  // =========================================================================
  // リール7本
  // =========================================================================
  function reels(view) {
    const byAbility = {};
    for (const e of session.termEvents) if (e.type === 'reelStopped') byAbility[e.ability] = e;
    const labelOf = (key) => ui.find(cfg().abilities, key).label;
    const cell = (key) => {
      const e = byAbility[key];
      if (!e) {
        return h('div', { class: 'reel reel-idle', data: { ability: key } }, h('span', { class: 'reel-ab', text: labelOf(key) }), h('span', { class: 'reel-big', text: '？' }));
      }
      const m = e.metric || {};
      const growth = e.growth > 0 ? '+' + (Math.round(e.growth * 10) / 10) : '±0';
      return h(
        'div',
        { class: ['reel', tierClass(e.tier), e.rankUp ? 'reel-rankup' : null], data: { ability: key, tier: e.tier } },
        h('span', { class: 'reel-ab', text: labelOf(key) }),
        h('span', { class: 'reel-metric', text: m.text ? m.label : m.label || '' }),
        h('span', { class: 'reel-big', text: m.text ? m.text : m.tierLabel || '' }),
        h('span', { class: 'reel-growth', text: growth + (m.mark || '') })
      );
    };
    return h(
      'div',
      { class: 'reels' },
      cfg().reelRows.map((row, i) => h('div', { class: 'reel-row reel-row-' + (i + 1) }, row.map(cell)))
    );
  }

  // =========================================================================
  // 試合の結果（その期のイベントから）
  // =========================================================================
  function fightPanel(view) {
    const ev = session.termEvents;
    if (!ev.length) {
      const goal = view.progress && view.progress.nextGoal ? '目標は' + view.progress.nextGoal + '。' : '';
      return h(
        'div',
        { class: 'fight fight-idle' },
        h('p', { class: 'fight-head', text: '入門した' }),
        h('p', { class: 'fight-note', text: goal + '押すと半年（1期）が進み、練習のあと試合を1戦します。' })
      );
    }
    const started = ev.find((e) => e.type === 'fightStarted');
    const result = ev.find((e) => e.type === 'fightResult');
    const rounds = ev.filter((e) => e.type === 'fightRound');
    const notes = [];

    let head = null;
    let main = null;
    let sub = null;
    if (result && result.result === 'noFight') {
      head = h('p', { class: 'fight-head', text: '試合なし' });
      main = h('p', { class: 'fight-result res-none', text: NO_FIGHT[result.reason] || '試合なし' });
    } else if (started && result) {
      const opp = started.opponent;
      head = h(
        'p',
        { class: 'fight-head' },
        h('span', { class: 'fight-kind', text: started.label + ' ' + started.rounds + 'R' }),
        opp ? h('span', { class: 'fight-opp', text: 'vs ' + opp.name + '（' + opp.styleLabel + '・' + opp.strength + '）' }) : null
      );
      const won = /Win$/.test(result.result) || ['nationalWin', 'nationalBest8', 'prefWin', 'prefBest4'].indexOf(result.result) >= 0;
      const lost = /Loss$/.test(result.result) || result.result === 'prefLose';
      main = h(
        'p',
        { class: ['fight-result', won ? 'res-win' : lost ? 'res-lose' : 'res-draw'], data: { result: result.result } },
        result.label,
        result.record && result.rounds && !/^decision|draw/.test(result.result) ? h('span', { class: 'fight-round', text: ' ' + result.rounds + 'R' }) : null
      );
      const parts = [];
      if (result.record) parts.push(ui.recordText(result.record));
      if (result.rankDelta) parts.push('ランキング' + (result.rankDelta > 0 ? '↑' : '↓') + Math.abs(result.rankDelta) + ' → ' + result.rankAfter + '位');
      if (rounds.length) {
        let mine = 0;
        let theirs = 0;
        for (const r of rounds) {
          mine += r.opponent.down || 0;
          theirs += r.own.down || 0;
        }
        if (mine || theirs) parts.push('ダウン 奪' + mine + '・喫' + theirs);
      }
      if (parts.length) sub = h('p', { class: 'fight-sub', text: parts.join('　') });
    }

    for (const e of ev) {
      if (e.type === 'titleWon') notes.push(['gold', e.titleLabel + ' 獲得！']);
      else if (e.type === 'titleDefended') notes.push(['gold', e.titleLabel + ' ' + e.defenses + '度目の防衛']);
      else if (e.type === 'titleLost') notes.push(['bad', e.titleLabel + 'を失った']);
      else if (e.type === 'injury' && e.severity === 'light') notes.push(['bad', '軽傷（' + e.label + '）。次の期の練習が鈍る']);
      else if (e.type === 'zoneEnter') notes.push(['zone', 'ドパゾーン突入！']);
      else if (e.type === 'zoneContinue') notes.push(['zone', 'ドパゾーン ' + e.terms + '期目']);
      else if (e.type === 'zoneEnd') notes.push(['', 'ドパゾーンが終わった']);
      else if (e.type === 'gymLottery') notes.push([e.training > 1 ? 'zone' : e.training < 1 ? 'bad' : '', e.label + '（練習' + ui.times(e.training) + '）']);
      else if (e.type === 'perkGained' && e.from === 'reel') notes.push(['gold', '「' + ui.perkInfo(e.perk).label + '」を習得']);
      else if (e.type === 'declined') notes.push(['bad', '年齢で体が落ちてきた']);
    }
    return h(
      'div',
      { class: 'fight' },
      head,
      main,
      sub,
      notes.length ? h('ul', { class: 'fight-notes' }, notes.map((n) => h('li', { class: n[0] ? 'note-' + n[0] : null, text: n[1] }))) : null
    );
  }

  // =========================================================================
  // 練習の画面
  // =========================================================================
  ui.registerScreen('play', {
    render(view) {
      const acts = Dopa.engine.actions(session.state);
      const canQuit = acts.some((a) => a.type === 'quit');
      const zone = view.zone && view.zone.active;
      const actions = [
        canQuit
          ? ui.button('自分でやめる', {
              small: true,
              action: 'quit',
              confirm: 'もう一度押すと引退（名鑑に残る）',
              key: 'quit',
              onClick: () => ui.dispatch({ type: 'quit' }),
            })
          : null,
        ui.button('練習して試合へ', {
          primary: true,
          action: 'spin',
          sub: '半年（1期）進める',
          onClick: () => ui.dispatch({ type: 'spin' }),
        }),
      ];
      return h(
        'section',
        { class: ['screen', 'screen-play', zone ? 'zone-on' : null] },
        ui.band(view),
        h('div', { class: 'body play-body' }, reels(view), fightPanel(view), ui.abilityList(view)),
        h('footer', { class: 'actions' }, actions)
      );
    },
  });

  // =========================================================================
  // 止まる知らせ
  // =========================================================================
  const next = (label) => ui.button(label || '次へ', { primary: true, action: 'next', onClick: () => ui.dispatch({ type: 'next' }) });
  const current = (view) => view.current || {};

  ui.registerScreen('rankAnnounce', {
    sheet: true,
    render(view) {
      const r = current(view).rank;
      const g = cfg().gymRank;
      const text = {
        ace: 'ジムの一番手。相手を選べ、練習もいちばん良い。級が上がるまでこの立場は動かない。',
        second: 'ジムの二番手。試合はふつうに組まれる。仲間を追い抜けばエースになれる。',
        buried: '上の選手に埋もれている。良い興行と相手が先に回り、試合が組まれない期もある（' + ui.percent(g.buried.noFightRate) + '）。伸びれば抜け出せる。',
      };
      return ui.sheetBody({
        kicker: (view.gym ? view.gym.name : '') + '・序列の発表',
        title: ui.gymRankLabel(r) || '—',
        className: 'rank-' + r,
        body: [h('p', { text: text[r] || '' }), view.gym ? h('p', { class: 'muted', text: 'いまの練習の伸び ' + ui.times(view.gym.trainingRate) }) : null],
        actions: [next('練習へ')],
      });
    },
  });

  const CLASS_FROM_LICENSE = { c: 'C級（4回戦）', b: 'B級（6回戦）', a: 'A級（8〜10回戦）' };

  ui.registerScreen('proTest', {
    sheet: true,
    render(view) {
      const d = current(view);
      const startLabel = (k) => {
        const c = ui.find(cfg().career.classes, k);
        return c ? c.label : CLASS_FROM_LICENSE[k] || k;
      };
      if (d.passed) {
        return ui.sheetBody({
          kicker: 'プロテスト',
          title: d.exempt ? 'アマの実績でテスト免除' : '合格！',
          className: 'good',
          body: [h('p', { text: startLabel(d.startClass) + 'からプロのキャリアが始まる。' }), d.total !== undefined ? h('p', { class: 'muted', text: '総合 ' + d.total }) : null],
          actions: [next('プロの世界へ')],
        });
      }
      return ui.sheetBody({
        kicker: 'プロテスト（' + d.attempts + '回目）',
        title: '不合格',
        className: 'bad',
        body: [
          h('p', { text: '総合 ' + d.total + '（合格の目安 ' + d.need + '）。' }),
          h('p', { text: '受けられるのはあと ' + (d.maxAttempts - d.attempts) + '回。半年練習して受け直せる。' }),
        ],
        actions: [
          ui.button('あきらめて引退する', {
            action: 'answer-no',
            confirm: 'もう一度押すと引退（名鑑に残る）',
            key: 'protest-no',
            onClick: () => ui.dispatch({ type: 'answer', yes: false }),
          }),
          ui.button('もう一度受ける', { primary: true, action: 'answer-yes', onClick: () => ui.dispatch({ type: 'answer', yes: true }) }),
        ],
      });
    },
  });

  ui.registerScreen('promote', {
    sheet: true,
    render(view) {
      const d = current(view);
      if (d.kind === 'class') {
        const to = ui.find(cfg().career.classes, d.to);
        return ui.sheetBody({ kicker: '昇格', title: (to ? to.label : d.to) + 'に昇格！', className: 'good', body: [h('p', { text: '相手が強くなり、ラウンドが長くなる。' })], actions: [next()] });
      }
      if (d.kind === 'ranked') {
        return ui.sheetBody({
          kicker: 'ランキング',
          title: '国内ランカー入り！',
          className: 'good',
          body: [h('p', { text: d.rankPos + '位から。3位以内に入ると王座挑戦の声がかかるようになる。' })],
          actions: [next()],
        });
      }
      const t = ui.find(cfg().career.titles, d.title);
      return ui.sheetBody({
        kicker: '挑戦の声',
        title: (t ? t.label : '') + 'に挑戦！',
        className: 'gold',
        body: [h('p', { text: '次の期は王座戦（12R）。' })],
        actions: [next('王座戦へ')],
      });
    },
  });

  ui.registerScreen('injury', {
    sheet: true,
    render(view) {
      const d = current(view);
      const def = ui.find(cfg().injury.severity, d.severity) || {};
      const lines = [];
      if (def.noFight) lines.push('次の期は試合に出られない。');
      if (def.trainingRate) lines.push('練習の伸びが' + ui.times(def.trainingRate) + 'になる。');
      if (def.rankDelta) lines.push('ランキングが' + Math.abs(def.rankDelta) + 'つ下がる。');
      return ui.sheetBody({
        kicker: '怪我',
        title: (def.label || '') + '（' + (d.label || '') + '）',
        className: 'bad',
        body: [h('p', { text: lines.join('') }), h('p', { class: 'muted', text: '回復力が高いほど怪我をしにくい。' })],
        actions: [next()],
      });
    },
  });

  const MILESTONE_AT = {
    highschoolEnd: '高校の3年間を終えて',
    proTestPass: 'プロになって',
    classB: 'B級に上がって',
    classA: 'A級に上がって',
    ranked: 'ランカーになって',
    titleWin: '王座を獲って',
  };

  ui.registerScreen('milestone', {
    sheet: true,
    render(view) {
      const d = current(view);
      const rows = [];
      if (d.growthType) {
        const g = ui.find(cfg().growthTypes, d.growthType);
        rows.push(h('li', { class: 'ms-growth' }, '成長型が分かった：', h('b', { text: g ? g.label : d.growthType })));
      }
      for (const k of d.overcome || []) rows.push(h('li', { class: 'ms-overcome', text: '「' + ui.perkInfo(k).label + '」を克服した' }));
      for (const k of d.gained || []) {
        const p = ui.perkInfo(k);
        rows.push(h('li', { class: p.kind === 'minus' ? 'ms-minus' : 'ms-gain' }, '開眼：「' + p.label + '」', p.note ? h('span', { class: 'muted', text: ' ' + p.note }) : null));
      }
      for (const r of d.inherited || []) rows.push(h('li', { class: 'ms-gain', text: '先輩 ' + r.from + ' から「' + ui.perkInfo(r.perk).label + '」を受け継いだ' }));
      return ui.sheetBody({ kicker: '節目', title: MILESTONE_AT[d.at] || '節目', body: [h('ul', { class: 'ms-list' }, rows)], actions: [next()] });
    },
  });

  ui.registerScreen('transfer', {
    sheet: true,
    render(view) {
      const d = current(view);
      const gym = ui.find(cfg().gyms, d.gym) || {};
      return ui.sheetBody({
        kicker: 'ジムの移籍',
        title: d.name + 'から声がかかった',
        body: [
          h('p', { text: d.label + '：' + (gym.note || '') }),
          h('p', { class: 'muted', text: '移籍した期は練習の伸びが' + ui.times(cfg().gymTransfer.trainingRate) + 'になる。' }),
        ],
        actions: [
          ui.button('移籍する', { action: 'answer-yes', onClick: () => ui.dispatch({ type: 'answer', yes: true }) }),
          ui.button('いまのジムに残る', { primary: true, action: 'answer-no', onClick: () => ui.dispatch({ type: 'answer', yes: false }) }),
        ],
      });
    },
  });

  // 勧告はトレーナーのせりふとして出す。ジムによって言い方を変える（企画書「トレーナーからの引退勧告」）
  const TRAINER = {
    town: { who: '会長', line: '「よくやった。そろそろ次の人生を考えてもいい頃だ」' },
    rich: { who: '事務局', line: '「契約の見直しにあたり、引退をご検討ください」' },
    spirit: { who: '老会長', line: '「……お前の拳は、もう十分に語った」' },
    science: { who: 'ヘッドコーチ', line: '「データを見る限り、ここが引き際です」' },
    nomad: { who: '会長', line: '「次の興行、お前抜きで組もうと思ってる」' },
  };

  ui.registerScreen('advice', {
    sheet: true,
    render(view) {
      const d = current(view);
      const gymKey = view.gym ? view.gym.key : 'town';
      const t = TRAINER[gymKey] || TRAINER.town;
      const conds = cfg().career.advice.conditions;
      const reasons = (d.reasons || []).map((k) => (k === 'championAge' ? d.note : (ui.find(conds, k) || {}).note)).filter(Boolean);
      const max = cfg().career.advice.maxRefusals;
      const body = [
        h('p', { class: 'quote' }, h('span', { class: 'quote-who', text: t.who }), d.champion ? '「王者のまま、花道を飾らないか」' : t.line),
        reasons.length ? h('ul', { class: 'reasons' }, reasons.map((r) => h('li', { text: r }))) : null,
      ];
      if (!d.champion) body.push(h('p', { text: '続けた場合、王座に届く見込み ' + ui.percent(d.chance) + '。' }));
      body.push(
        h(
          'p',
          { class: 'muted', text: '断った回数 ' + d.refusals + '/' + max + '。断ると練習の伸びが' + ui.times(cfg().training.distrustRate) + 'になる（重なる）。' + (d.champion ? '王者は断ってもジムを離れない。' : max + '回断るとジムを離れて引退。') }
        )
      );
      return ui.sheetBody({
        kicker: '引退勧告',
        title: d.champion ? '勇退の勧め' : 'そろそろ、どうだ',
        body,
        actions: [
          ui.button(d.champion ? '勇退する' : '引退する', {
            action: 'answer-yes',
            confirm: 'もう一度押すと引退（名鑑に残る）',
            key: 'advice-yes',
            onClick: () => ui.dispatch({ type: 'answer', yes: true }),
          }),
          ui.button('断って続ける', { primary: true, action: 'answer-no', onClick: () => ui.dispatch({ type: 'answer', yes: false }) }),
        ],
      });
    },
  });

  ui.registerScreen('titleChoice', {
    sheet: true,
    render(view) {
      const c = view.career;
      const byKey = {};
      for (const ch of view.choices) byKey[ch.key] = ch;
      const actions = [];
      if (byKey.retire) {
        actions.push(
          ui.button('勇退する', { action: 'title-retire', sub: '花道で引退', confirm: 'もう一度押すと勇退', key: 'title-retire', onClick: () => ui.dispatch({ type: 'titleAction', choice: 'retire' }) })
        );
      }
      if (byKey.changeClass) {
        actions.push(ui.button('階級を変える', { action: 'title-changeClass', sub: '王座は返上', onClick: () => ui.dispatch({ type: 'titleAction', choice: 'changeClass' }) }));
      }
      if (byKey.moveUp) {
        actions.push(
          ui.button(byKey.moveUp.label, {
            action: 'title-moveUp',
            sub: 'いまの王座は返上',
            confirm: 'もう一度押すと返上して挑む',
            key: 'title-moveUp',
            onClick: () => ui.dispatch({ type: 'titleAction', choice: 'moveUp' }),
          })
        );
      }
      actions.push(
        ui.button('防衛戦に出る', {
          primary: true,
          action: 'title-defend',
          sub: '通算 ' + c.defenses + '度防衛',
          onClick: () => ui.dispatch({ type: 'titleAction', choice: 'defend' }),
        })
      );
      return ui.sheetBody({
        kicker: '王者の選択',
        title: c.titleLabel + '（' + view.boxer.weightClassLabel + '）',
        className: 'gold',
        body: [h('p', { text: '防衛を重ねるか、返上して上に挑むか。' + (byKey.retire ? '勇退もできる。' : '') }), h('p', { class: 'muted', text: '防衛を重ねるほど挑戦者は強くなる。' })],
        actions,
      });
    },
  });

  const CLASS_CHANGE_AT = { proDebut: 'プロ転向にあたって', promote: '昇格にあたって', titleVacate: '王座を返上して' };

  ui.registerScreen('classChange', {
    sheet: true,
    render(view) {
      const d = current(view);
      const draft = session.draft;
      const now = view.boxer.weightClass;
      const keys = view.choices.map((c) => c.key);
      if (draft.classChangeTo === undefined || keys.indexOf(draft.classChangeTo) < 0) draft.classChangeTo = now;
      const left = cfg().classShift.maxChanges - view.career.classChanges;
      const pick = view.choices.find((c) => c.key === draft.classChangeTo);
      const changing = draft.classChangeTo !== now;
      const vacate = d.at === 'titleVacate';
      return ui.sheetBody({
        kicker: (CLASS_CHANGE_AT[d.at] || '') + '・階級の変更',
        title: '階級を変える？',
        body: [
          h('p', { class: 'muted', text: '変えられるのはあと' + left + '回。変えた期は練習の伸びが' + ui.times(cfg().classShift.changeTrainingRate) + 'になる。' + (vacate ? '王座は返上し、ランキング圏外から入り直す。' : '') }),
          h(
            'div',
            { class: 'cards cards-compact' },
            view.choices.map((c) =>
              ui.weightClassCard(
                c,
                c.key === draft.classChangeTo,
                () => {
                  draft.classChangeTo = c.key;
                  ui.render();
                },
                c.key === now
              )
            )
          ),
        ],
        actions: [
          ui.button(changing ? pick.label + 'に変える' : '別の階級を選んでください', {
            action: 'chooseWeightClass',
            disabled: !changing,
            confirm: vacate && changing ? 'もう一度押すと返上して変える' : null,
            key: 'classChange-' + draft.classChangeTo,
            onClick: () => {
              const to = draft.classChangeTo;
              draft.classChangeTo = undefined;
              ui.dispatch({ type: 'chooseWeightClass', weightClass: to });
            },
          }),
          ui.button(vacate ? 'やめる（防衛を続ける）' : 'いまの階級のまま', {
            primary: true,
            action: 'cancel',
            onClick: () => {
              draft.classChangeTo = undefined;
              ui.dispatch({ type: 'cancel' });
            },
          }),
        ],
      });
    },
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
