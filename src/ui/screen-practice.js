'use strict';
// 練習（スピン）の画面（企画書2節「スロットの役」「リールの見せ方」・4節・7節・17節「画面一覧」の練習。T-208）。
// プレイ中の画面（360×560 でも1画面に収める）。局面 term の画面。
//
// 画面の作り（上から）
//   上の帯（.pr-band）：期の呼び方（view.boxer.label）・年齢・級（view.career.classLabel）／ジムの種類と名前・序列
//     （序列のあるジムだけ。名前は config.gymRank の立場の label）／戦績／王座までの距離の段階と次の目標（view.progress）
//     - .pr-top（帯の1行目の右）：T-209 の「自分でやめる」（上の段・2回押し）を置く場所。いまは空
//     - .pr-band-extra（帯の下の行）：T-209 のランカーの順位・連勝・王座名と防衛の回数・年齢の印を足す場所。いまは空
//   知らせ（.pr-notices）：T-209 の軽傷、T-210 の試合なし・当たり年・ドパゾーンを出す場所。いまは空（高さを取らない）
//   リール7本（.pr-reels）：並びは config.reelRows（上段4本・下段3本）。能力名は view.abilities の label
//     - 止まったリール：その期の reelStopped の metric（小さな字の指標名 label、大きな字の計測 text、印 mark）と伸び growth。
//       役の格（tier）ごとに色が違う（data-tier。絵の作り込みは M4）
//     - まだ止まっていないリール（イベントに reelStopped がない）：「？」
//     - 下段の4つ目の枠（.pr-boost）：伸びの倍率の合計「伸び×」（growthDetail の parts.total）。T-210 で押すと内訳が開く
//   能力一覧（.pr-abilities）：7能力の数値・ランク・前の期からの差（view.abilities の value・rank・delta）。
//     幅の広い画面は2列（左の列が上段のリール、右の列が下段のリールの能力）、幅320は1列
//   主ボタン「スピン」（いちばん下）
//
// 【動き】1期＝1タップ（企画書 V2）
//   - 「スピン」を押すと、game.act(data, spin, { screen: 'practice', draft: { stopped: true } }) で、スピンのあとの状態を
//     （局面が何であっても）まず practice の「止まったリール」（data-step="stopped"）で描く
//   - 止まったリールを見せたら、タップなしで game.proceed(data) で本来の局面の画面へ進む（局面 term なら次の期の practice。
//     止まる局面ならその画面、画面がまだなければ「準備中」）。待ち時間は Dopa.ui.timing の 'practice'（src/ui/timing.js。
//     動きを減らす設定のときは短い）。見せている途中に「スピン」を押すと、待たずにすぐ進む（スピンはかけない。二重に進まない）
//   - 自動で進むのは、進行が画面を移して描いたとき（Dopa.ui.game.live(data)）だけ。?screen= で直接開いた見本は止まったまま（K3）
//   - 試合のある期も、いまは試合の画面（fight。T-211）がないので、止まったリールのあと本来の局面の画面へ進む。
//     T-211 は afterStop の中で、fightStarted のある期に fight を挟む
//
// 言葉と数は view・イベント・config から取る（D-059。画面に言葉の表を持たない）。確率・倍率・合計を計算し直さない（K5）。
// 状態（data）：src/ui/game.js の { state, view, actions, events }（draft.stopped があれば止まったリールを見せているところ）。
// 見本は src/ui/presets.js の表から作る。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  // 倍率の書き方（1.54 → 「×1.54」。小数2桁まで。見せ方の丸めだけ）
  function times(rate) {
    return '×' + String(Number(Number(rate).toFixed(2)));
  }

  // 伸びの書き方（4.62 → 「+4.6」、0 → 「+0」。小数1桁まで。見せ方の丸めだけ）
  function growthText(growth) {
    return '+' + String(Number(Number(growth).toFixed(1)));
  }

  // 前の期からの差の書き方（2 → 「+2」、-1 → 「−1」、0 → 空）
  function deltaText(delta) {
    if (!delta) return '';
    return delta > 0 ? '+' + delta : '−' + Math.abs(delta);
  }

  // 戦績の書き方（N勝N敗N分）
  function recordText(record) {
    const r = record || {};
    return (r.w || 0) + '勝' + (r.l || 0) + '敗' + (r.d || 0) + '分';
  }

  // その期のリールの結果（能力のキー → reelStopped）と伸びの内訳
  function spinOf(events) {
    const reels = {};
    let detail = null;
    for (const ev of events || []) {
      if (ev.type === 'reelStopped') reels[ev.ability] = ev;
      else if (ev.type === 'growthDetail') detail = ev;
    }
    return { reels: reels, detail: detail };
  }

  function abilityOf(view, key) {
    for (const a of view.abilities || []) if (a.key === key) return a;
    return null;
  }

  function hasRank(config, gymKey) {
    for (const g of config.gyms || []) if (g.key === gymKey) return !!g.hasRank;
    return false;
  }

  // 上の帯
  function band(view, config) {
    const el = ui.parts.el;
    const label = ui.parts.label;
    const boxer = view.boxer || {};
    const career = view.career || {};
    const gym = view.gym || {};
    const progress = view.progress || {};

    const when = [el('span', { class: 'pr-term', 'data-term-label': '', 'data-nowrap': '', text: boxer.label || '' })];
    // 年齢。期の呼び方に同じ年齢が入っているとき（プロの「23歳 春」）は重ねて出さない（見せ方だけ）
    const age = boxer.age + '歳';
    if (String(boxer.label || '').indexOf(age) < 0) when.push(el('span', { class: 'pr-age', 'data-age': '', 'data-nowrap': '', text: age }));
    when.push(el('span', { class: 'pr-class', 'data-class': '', 'data-nowrap': '', text: career.classLabel || '' }));
    const row1 = el('div', { class: 'pr-band-row pr-when' }, [el('div', { class: 'pr-when-main' }, when), el('div', { class: 'pr-top', 'data-top-actions': '' })]);

    const gymParts = [
      el('span', { class: 'pr-gym-kind', 'data-gym-kind': '', 'data-nowrap': '', text: gym.label || '' }),
      el('span', { class: 'pr-gym-name', 'data-gym-name': '', 'data-nowrap': '', text: gym.name || '' }),
    ];
    if (gym.rank && hasRank(config, gym.key) && config.gymRank[gym.rank]) {
      gymParts.push(el('span', { class: 'pr-rank pr-rank-' + gym.rank, 'data-rank': gym.rank, 'data-nowrap': '', text: config.gymRank[gym.rank].label }));
    }
    const row2 = el('div', { class: 'pr-band-row pr-gym' }, gymParts);

    const row3 = el('div', { class: 'pr-band-row pr-standing' }, [
      label('戦績', { class: 'pr-band-name', 'data-nowrap': '' }),
      el('span', { class: 'pr-record', 'data-record': '', 'data-nowrap': '', text: recordText(career.record) }),
    ]);

    const row4 = el('div', { class: 'pr-band-row pr-progress' }, [
      label('王座まで', { class: 'pr-band-name', 'data-nowrap': '' }),
      el('span', { class: 'pr-distance', 'data-distance': '', 'data-nowrap': '', text: progress.stage || '' }),
      label('次の目標', { class: 'pr-band-name pr-goal-name', 'data-nowrap': '' }),
      el('span', { class: 'pr-goal', 'data-next-goal': '', 'data-nowrap': '', text: progress.nextGoal || '—' }),
    ]);

    return el('header', { class: 'pr-band', 'data-band': '' }, [row1, row2, row3, row4, el('div', { class: 'pr-band-extra', 'data-band-extra': '' })]);
  }

  // リール1本
  function reel(view, key, stopped) {
    const el = ui.parts.el;
    const ab = abilityOf(view, key);
    const name = el('span', { class: 'pr-reel-name', 'data-label': '', 'data-nowrap': '', text: ab ? ab.label : key });
    let windowEl;
    const attrs = { class: 'pr-reel', 'data-ability': key };
    if (stopped) {
      const m = stopped.metric || {};
      attrs['data-tier'] = stopped.tier;
      attrs.class += ' pr-tier-' + stopped.tier;
      const growth = [el('span', { class: 'pr-growth-value', 'data-growth': '', text: growthText(stopped.growth) })];
      if (m.mark) growth.push(el('span', { class: 'pr-mark', 'data-mark': '', text: m.mark }));
      windowEl = el('div', { class: 'pr-reel-window' }, [
        el('span', { class: 'pr-metric-label', 'data-metric-label': '', text: m.label || '' }),
        el('span', { class: 'pr-metric', 'data-metric': '', 'data-nowrap': '', text: m.text === null || m.text === undefined ? '' : m.text }),
        el('span', { class: 'pr-growth', 'data-nowrap': '' }, growth),
      ]);
    } else {
      attrs.class += ' pr-reel-idle';
      windowEl = el('div', { class: 'pr-reel-window' }, [el('span', { class: 'pr-reel-blank', 'aria-hidden': 'true', text: '？' })]);
    }
    return el('div', attrs, [name, windowEl]);
  }

  function reels(view, config, spin) {
    const el = ui.parts.el;
    const rows = config.reelRows.map((keys, i) => {
      const cells = keys.map((key) => reel(view, key, spin.reels[key] || null));
      return el('div', { class: 'pr-reel-row', 'data-row': String(i) }, cells);
    });
    // 下段の空いた枠に「伸び×」（伸びの倍率の合計。T-210 で押すと内訳が開く）
    const total = spin.detail && spin.detail.parts ? spin.detail.parts.total : null;
    const boost = el('div', { class: 'pr-boost', 'data-boost': '' }, [
      el('span', { class: 'pr-boost-name', 'data-label': '', 'data-nowrap': '', text: '伸び' }),
      el('span', { class: 'pr-boost-value', 'data-boost-total': '', 'data-nowrap': '', text: typeof total === 'number' ? times(total) : '×—' }),
    ]);
    rows[rows.length - 1].appendChild(boost);
    return el('section', { class: 'pr-reels', 'data-reels': '' }, rows);
  }

  // 能力一覧
  function abilities(view, config) {
    const el = ui.parts.el;
    const items = [];
    for (const keys of config.reelRows) {
      for (const key of keys) {
        const ab = abilityOf(view, key);
        if (!ab) continue;
        const delta = deltaText(ab.delta);
        items.push(
          el('div', { class: 'pr-ab', 'data-ability': key }, [
            el('span', { class: 'pr-ab-name', 'data-label': '', 'data-nowrap': '', text: ab.label }),
            el('span', { class: 'pr-ab-value', 'data-value': '', 'data-nowrap': '', text: String(ab.value) }),
            el('span', { class: 'pr-ab-rank pr-rank-letter-' + ab.rank, 'data-rank-letter': '', 'data-nowrap': '', text: ab.rank }),
            el('span', { class: 'pr-ab-delta' + (ab.delta > 0 ? ' pr-up' : ab.delta < 0 ? ' pr-down' : ''), 'data-delta': String(ab.delta || 0), 'data-nowrap': '', text: delta }),
          ])
        );
      }
    }
    return el('section', { class: 'pr-abilities', 'data-abilities': '' }, items);
  }

  function render(root, data, ctx) {
    const el = ui.parts.el;
    const game = ui.game;
    const config = ctx.config;
    const view = data.view;
    const spin = spinOf(data.events);
    const stopped = !!(data.draft && data.draft.stopped);

    const action = game.find(data, (a) => a.type === 'spin');
    const primary = el('button', { type: 'button', class: 'pr-spin', 'data-primary': '', 'data-action': 'spin' }, [el('span', { 'data-nowrap': '', text: 'スピン' })]);

    const wrap = el('div', { class: 'pr' + (stopped ? ' pr-is-stopped' : ''), 'data-step': stopped ? 'stopped' : 'ready' }, [
      band(view, config),
      el('div', { class: 'pr-notices', 'data-notices': '' }),
      reels(view, config, spin),
      abilities(view, config),
      primary,
    ]);

    let done = false;
    let cancel = null;

    // 止まったリールを見せたあと、本来の局面の画面へ（1回だけ。画面がもう入れ替わっていたら進まない）。
    // T-211：fightStarted のある期は、ここで fight を挟む
    function afterStop() {
      if (done || !wrap.isConnected) return;
      done = true;
      if (cancel) cancel();
      game.proceed(data);
    }

    // スピン（1回だけ。rejected なら押し直せる）
    function spinNow() {
      if (done || !action || !wrap.isConnected) return;
      done = true;
      const res = game.act(data, action, { screen: 'practice', draft: { stopped: true } });
      if (!res.ok) done = false;
    }

    primary.addEventListener('click', stopped ? afterStop : spinNow);
    root.appendChild(wrap);

    // 止まったリールを見せたら、タップなしで次へ（進行で来たときだけ。?screen= で開いた見本は止まったまま）
    if (stopped && game.live(data)) {
      wrap.setAttribute('data-auto', '');
      cancel = ui.timing.after('practice', afterStop);
    }
  }

  ui.addScreen('practice', {
    data: ui.presets.defaultFor('practice'),
    presets: ui.presets.forScreen('practice'),
    render: render,
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
