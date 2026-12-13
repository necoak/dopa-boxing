'use strict';
// 練習の画面（T-208。企画書2節「スロットの役」「リールの見せ方」、4節、7節、17節「画面一覧」の練習）。局面 term。
// プレイ中の画面（360×560 にも1画面で収める）。上から、上の帯、リール7本、「伸び×」、能力一覧、いちばん下に「スピン」（主ボタン）。
//
// - 上の帯（完了条件1）：期の呼び方（view.boxer.label）、年齢（age）、級（career.classLabel）、ジムの種類と名前（gym.label・name）、
//   序列（gym.rank。あるジムだけ）、戦績（career.record の w・l・d）、王座までの距離の段階と次の目標（view.progress の stage・nextGoal）
// - リール（完了条件2・3）：並びは config.reelRows（上段4本・下段3本）。能力名は view.abilities の label。
//   最後の操作が返したイベント（game.events）に reelStopped があれば、その能力のリールを止まった見た目にする：
//   小さな字で metric.label、大きな字で metric.text、その下に伸び（growth）と印（metric.mark）。役の格（tier）は
//   .preel[data-tier] の色で分ける（絵の作り込みは M4）。reelStopped がなければ「まだ止まっていない」見た目（？）
// - 「伸び×」（完了条件4）：growthDetail の parts.total。押して開く内訳は T-210
// - 能力一覧（完了条件5）：view.abilities の value・rank・delta（差が 0 なら出さない）
// - スピン（完了条件6）：spin を送り（game.send の stay。画面はまだ移らない）、止まったリールを見せる。
//   見せている間（game.showing が送ったあとの state）は .screen[data-stage="stopped"][data-busy] で、主ボタンは押しても何もしない
//   （二重に進まない）。src/ui/timing.js の practiceStop の時間が経ったら、タップなしで game.go()：次の期の練習（か止まる画面）へ。
//   次の期の練習でも、前の期の結果がリールに残る（game.events がそのまま）。
//   スピンが返したイベントに試合（fightStarted など）があっても、試合の画面はまだ出さない（T-211 でつなぐ）。
//   ?screen= で開いたとき（ctx.boot）は自動で進まない（K3）。見本 practice:stopped はスピンの直後の state とイベントで描く
// - 数は view・イベント・config から取る（K5）。伸びと倍率は表示のためだけに丸める（小数1桁・2桁）

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  const TEXT = {
    age: (n) => n + '歳',
    record: (r) => r.w + '勝' + r.l + '敗' + r.d + '分',
    rank: { ace: 'エース', second: '二番手', buried: '埋もれ' },
    stageHead: '距離',
    goalHead: '次の目標',
    unknown: '？',
    rate: '伸び×',
    spin: 'スピン',
  };

  // 伸び（+N）。表示のためだけに小数1桁で丸める（整数なら小数を付けない）
  function growthText(v) {
    return '+' + String(Number(Number(v || 0).toFixed(1)));
  }

  // 倍率（小数2桁で丸める。整数なら「1.0」のように小数1桁は残す）
  function rateText(v) {
    const s = String(Number(Number(v).toFixed(2)));
    return s.indexOf('.') < 0 ? s + '.0' : s;
  }

  function deltaText(d) {
    if (!d) return '';
    return d > 0 ? '+' + d : '−' + Math.abs(d);
  }

  // 最後の操作が返したイベントから、能力ごとの reelStopped と growthDetail を引く
  function spinResult(events) {
    const reels = {};
    let detail = null;
    (events || []).forEach((e) => {
      if (!e) return;
      if (e.type === 'reelStopped') reels[e.ability] = e;
      if (e.type === 'growthDetail') detail = e;
    });
    return { reels, detail, stopped: Object.keys(reels).length > 0 };
  }

  ui.practiceText = { TEXT, growthText, rateText, deltaText, spinResult };

  function render(root, ctx) {
    const P = ui.parts;
    const game = ctx.game;
    const config = ctx.config;
    if (!game) throw new Error('進行（Dopa.ui.game）が読めていません');
    game.ensure();
    const view = game.view();
    // 止まったリールを見せている間は、スピンのあとの局面が term でなくてもこの画面を描く（見せ終えたら移る）
    const showing = !ctx.boot && game.showing !== null && game.showing === game.state;
    if (!showing && view.phase !== 'term') throw new Error('練習の局面ではありません: ' + view.phase);

    const boxer = view.boxer || {};
    const career = view.career || {};
    const gym = view.gym || {};
    const progress = view.progress || {};
    const result = spinResult(game.events);

    const page = P.el('div', 'screen practice');
    page.setAttribute('data-term', String(boxer.term));
    page.setAttribute('data-stage', showing ? 'stopped' : 'ready');

    // ---- 上の帯 ----
    const band = P.el('header', 'practice-band');
    const r1 = P.el('div', 'band-row');
    const label = P.el('span', 'band-term', boxer.label);
    label.setAttribute('data-term-label', '');
    label.setAttribute('data-label', '');
    label.setAttribute('data-nowrap', '');
    r1.appendChild(label);
    const age = P.el('span', 'band-item', TEXT.age(boxer.age));
    age.setAttribute('data-age', '');
    age.setAttribute('data-nowrap', '');
    r1.appendChild(age);
    const cls = P.el('span', 'band-item', career.classLabel);
    cls.setAttribute('data-class', '');
    cls.setAttribute('data-nowrap', '');
    r1.appendChild(cls);
    band.appendChild(r1);

    const r2 = P.el('div', 'band-row');
    const kind = P.el('span', 'band-chip band-gym-kind', gym.label);
    kind.setAttribute('data-gym-kind', '');
    kind.setAttribute('data-label', '');
    kind.setAttribute('data-nowrap', '');
    r2.appendChild(kind);
    const gname = P.el('span', 'band-item band-gym-name', gym.name);
    gname.setAttribute('data-gym-name', '');
    gname.setAttribute('data-nowrap', '');
    r2.appendChild(gname);
    if (gym.rank && TEXT.rank[gym.rank]) {
      const rk = P.el('span', 'band-chip band-rank rank-' + gym.rank, TEXT.rank[gym.rank]);
      rk.setAttribute('data-gym-rank', gym.rank);
      rk.setAttribute('data-label', '');
      rk.setAttribute('data-nowrap', '');
      r2.appendChild(rk);
    }
    band.appendChild(r2);

    const r3 = P.el('div', 'band-row');
    const rec = P.el('span', 'band-item band-record', TEXT.record(career.record || { w: 0, l: 0, d: 0 }));
    rec.setAttribute('data-record', '');
    rec.setAttribute('data-nowrap', '');
    r3.appendChild(rec);
    const stage = P.el('span', 'band-progress');
    stage.appendChild(P.el('span', 'band-head', TEXT.stageHead));
    const st = P.el('span', 'band-chip band-stage', progress.stage);
    st.setAttribute('data-stage-label', '');
    st.setAttribute('data-label', '');
    stage.appendChild(st);
    stage.setAttribute('data-nowrap', '');
    r3.appendChild(stage);
    const goal = P.el('span', 'band-progress');
    goal.appendChild(P.el('span', 'band-head', TEXT.goalHead));
    const gl = P.el('span', 'band-goal', progress.nextGoal);
    gl.setAttribute('data-next-goal', '');
    gl.setAttribute('data-label', '');
    goal.appendChild(gl);
    goal.setAttribute('data-nowrap', '');
    r3.appendChild(goal);
    band.appendChild(r3);
    page.appendChild(band);

    // ---- リール7本（config.reelRows の並び） ----
    const labels = {};
    (view.abilities || []).forEach((a) => { labels[a.key] = a.label; });
    const reels = P.el('div', 'practice-reels');
    reels.setAttribute('data-stopped', result.stopped ? '1' : '0');
    (config.reelRows || []).forEach((row) => {
      const line = P.el('div', 'preel-row');
      line.style.setProperty('--reel-cols', String(row.length));
      row.forEach((key) => {
        const ev = result.reels[key] || null;
        const reel = P.el('div', 'preel');
        reel.setAttribute('data-ability', key);
        if (ev) reel.setAttribute('data-tier', ev.tier);
        const name = P.el('span', 'preel-name', labels[key]);
        name.setAttribute('data-label', '');
        name.setAttribute('data-nowrap', '');
        reel.appendChild(name);
        if (ev && ev.metric) {
          reel.appendChild(P.el('span', 'preel-metric-label', ev.metric.label));
          const num = P.el('span', 'preel-metric', ev.metric.text);
          num.setAttribute('data-metric', '');
          num.setAttribute('data-nowrap', '');
          reel.appendChild(num);
          const gr = P.el('span', 'preel-growth');
          gr.setAttribute('data-growth', '');
          gr.setAttribute('data-nowrap', '');
          gr.appendChild(P.el('span', 'preel-growth-num', growthText(ev.growth)));
          if (ev.metric.mark) {
            const mark = P.el('span', 'preel-mark', ev.metric.mark);
            mark.setAttribute('data-mark', '');
            gr.appendChild(mark);
          }
          reel.appendChild(gr);
          reel.title = ev.metric.tierLabel || '';
        } else {
          reel.appendChild(P.el('span', 'preel-metric-label', ''));
          const q = P.el('span', 'preel-metric preel-unknown', TEXT.unknown);
          q.setAttribute('data-nowrap', '');
          reel.appendChild(q);
          reel.appendChild(P.el('span', 'preel-growth', ''));
        }
        line.appendChild(reel);
      });
      reels.appendChild(line);
    });
    page.appendChild(reels);

    // ---- 「伸び×」（スピンのあとだけ） ----
    const rateRow = P.el('div', 'practice-rate-row');
    if (result.detail && result.detail.parts && typeof result.detail.parts.total === 'number') {
      const rate = P.el('span', 'practice-rate', TEXT.rate + rateText(result.detail.parts.total));
      rate.setAttribute('data-growth-total', String(result.detail.parts.total));
      rate.setAttribute('data-label', '');
      rate.setAttribute('data-nowrap', '');
      rateRow.appendChild(rate);
    }
    page.appendChild(rateRow);

    // ---- 能力一覧 ----
    const list = P.el('div', 'practice-abilities');
    (view.abilities || []).forEach((a) => {
      const item = P.el('div', 'pab');
      item.setAttribute('data-ability', a.key);
      const n = P.el('span', 'pab-name', a.label);
      n.setAttribute('data-label', '');
      n.setAttribute('data-nowrap', '');
      item.appendChild(n);
      const v = P.el('span', 'pab-value', String(a.value));
      v.setAttribute('data-value', '');
      item.appendChild(v);
      const rk = P.el('span', 'pab-rank rank-' + a.rank, a.rank);
      rk.setAttribute('data-rank', '');
      rk.setAttribute('data-label', '');
      item.appendChild(rk);
      const d = P.el('span', 'pab-delta' + (a.delta < 0 ? ' is-down' : ''), deltaText(a.delta));
      d.setAttribute('data-delta', String(a.delta || 0));
      item.appendChild(d);
      list.appendChild(item);
    });
    page.appendChild(list);

    page.appendChild(P.el('div', 'screen-fill'));

    // ---- スピン（主ボタン） ----
    let sent = false;
    const spin = P.button('btn-primary practice-spin', TEXT.spin, () => {
      if (sent || page.hasAttribute('data-busy')) return;
      if (!game.find({ type: 'spin' })) return;
      sent = true;
      const out = game.send({ type: 'spin' }, { stay: true });
      if (!out.ok) {
        sent = false;
        return;
      }
      game.showing = game.state;
      ui.show('practice');
    });
    spin.setAttribute('data-primary', '');
    spin.setAttribute('data-action', 'spin');
    spin.setAttribute('data-label', '');
    page.appendChild(spin);

    root.appendChild(page);

    // 止まったリールを見せている間：押しても進まない。時間が経ったら次の期（か止まる画面）へ
    if (showing) {
      page.setAttribute('data-busy', '');
      spin.setAttribute('aria-disabled', 'true');
      const ms = ui.timing ? ui.timing.ms('practiceStop') : null;
      const at = game.state;
      const leave = () => {
        if (!page.isConnected || game.state !== at || game.showing !== at) return;
        game.showing = null;
        game.go();
      };
      page.setAttribute('data-auto-ms', String(ms === null ? 0 : ms));
      global.setTimeout(leave, ms === null ? 0 : ms);
    }
  }

  ui.registerScreen('practice', { render, presets: ui.presets ? ui.presets.names('practice') : [] });
})(typeof globalThis !== 'undefined' ? globalThis : this);
