'use strict';
// 練習の画面だけの自己テスト（T-208）。検査用の1枚（dist/index.test.html）にだけ入る。
// 全画面に共通の項目は src/ui/selftest.js、登録口は src/ui/testapi.js。
// 正は view（Dopa.ui.game.current() の data.view）・イベント（data.events）・config。画面がそれをそのまま出しているかを見る。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  function text(node) {
    return node ? (node.textContent || '').replace(/\s+/g, ' ').trim() : '';
  }

  function dataOf() {
    const data = ui.game.current();
    return data && data.view && data.view.boxer && data.view.abilities && data.view.abilities.length ? data : null;
  }

  function reelEvents(data) {
    const out = {};
    for (const ev of data.events || []) if (ev.type === 'reelStopped') out[ev.ability] = ev;
    return out;
  }

  function detailOf(data) {
    for (const ev of data.events || []) if (ev.type === 'growthDetail') return ev;
    return null;
  }

  const q = (root, sel) => root.querySelector(sel);

  // 上の帯：期の呼び方・級・ジム・序列・戦績・王座までの距離と次の目標が view のまま（序列の名前は config.gymRank）
  ui.registerSelfTest('練習：上の帯が view のまま', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const v = data.view;
    const root = ctx.root;
    const want = [
      ['期の呼び方', '[data-term-label]', v.boxer.label],
      ['級', '[data-class]', v.career.classLabel],
      ['ジムの種類', '[data-gym-kind]', v.gym.label],
      ['ジムの名前', '[data-gym-name]', v.gym.name],
      ['距離の段階', '[data-distance]', v.progress.stage],
      ['次の目標', '[data-next-goal]', v.progress.nextGoal || '—'],
    ];
    for (const [name, sel, value] of want) {
      const shown = text(q(root, sel));
      if (!value || shown !== value) return name + 'が「' + shown + '」（view は ' + value + '）';
    }
    // 年齢：別に出ているか、期の呼び方に入っている
    const age = v.boxer.age + '歳';
    const ageShown = text(q(root, '[data-age]'));
    if (ageShown !== age && text(q(root, '[data-term-label]')).indexOf(age) < 0) return '年齢（' + age + '）が出ていません';
    // 序列：序列のあるジムだけ、config.gymRank の立場の label
    const gymDef = Dopa.config.gyms.filter((g) => g.key === v.gym.key)[0];
    const rankEl = q(root, '[data-rank]');
    if (gymDef && gymDef.hasRank) {
      const row = Dopa.config.gymRank[v.gym.rank];
      if (!row || !rankEl || text(rankEl) !== row.label || rankEl.getAttribute('data-rank') !== v.gym.rank) return '序列が「' + text(rankEl) + '」（立場は ' + v.gym.rank + '）';
    } else if (rankEl) {
      return '序列のないジムに序列が出ています';
    }
    const r = v.career.record;
    const rec = text(q(root, '[data-record]'));
    if (rec.indexOf(r.w + '勝' + r.l + '敗' + r.d + '分') !== 0) return '戦績が「' + rec + '」';
    return { ok: true, detail: v.boxer.label + '・' + v.career.classLabel + '・' + v.gym.name + '・' + rec + '・' + v.progress.stage };
  }, { screen: 'practice' });

  // リール7本：並びは config.reelRows（上段4本・下段3本）、能力名は view.abilities の label
  ui.registerSelfTest('練習：リール7本が config.reelRows の並びで能力名つき', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const rows = ctx.root.querySelectorAll('[data-reels] .pr-reel-row');
    const want = Dopa.config.reelRows;
    if (rows.length !== want.length) return 'リールの段が ' + rows.length + '段';
    let count = 0;
    for (let i = 0; i < want.length; i++) {
      const reels = rows[i].querySelectorAll('.pr-reel');
      const keys = Array.prototype.map.call(reels, (n) => n.getAttribute('data-ability'));
      if (keys.join(',') !== want[i].join(',')) return (i + 1) + '段目が ' + keys.join(',') + '（config は ' + want[i].join(',') + '）';
      for (const n of reels) {
        const ab = data.view.abilities.filter((a) => a.key === n.getAttribute('data-ability'))[0];
        if (!ab || text(n.querySelector('.pr-reel-name')) !== ab.label) return 'リールの能力名が「' + text(n.querySelector('.pr-reel-name')) + '」';
      }
      count += reels.length;
    }
    if (count !== Dopa.config.abilityKeys.length) return 'リールが ' + count + '本';
    // 上段と下段の並び（上段が上）
    const top = rows[0].getBoundingClientRect();
    const bottom = rows[1].getBoundingClientRect();
    if (!(top.bottom <= bottom.top + 1)) return '上段が下段より上にありません';
    return { ok: true, detail: want.map((r) => r.length).join('・') + '本' };
  }, { screen: 'practice' });

  // 止まったリール：reelStopped の metric（指標名・計測・印）と伸び growth、役の格（data-tier）。止まっていなければ「？」
  ui.registerSelfTest('練習：止まったリールが reelStopped のまま（指標名・計測・伸び・印・役の格）', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const evs = reelEvents(data);
    const keys = Object.keys(evs);
    const reels = ctx.root.querySelectorAll('[data-reels] .pr-reel');
    if (!keys.length) {
      for (const n of reels) {
        if (n.hasAttribute('data-tier') || n.querySelector('[data-metric]')) return 'スピンの前なのに止まったリールがあります';
      }
      return { ok: true, detail: 'スピンの前（止まっていない）' };
    }
    const tiers = {};
    for (const n of reels) {
      const ev = evs[n.getAttribute('data-ability')];
      if (!ev) return n.getAttribute('data-ability') + ' の結果がありません';
      if (n.getAttribute('data-tier') !== ev.tier) return ev.ability + ' の役の格が ' + n.getAttribute('data-tier') + '（イベントは ' + ev.tier + '）';
      const m = ev.metric;
      if (text(n.querySelector('[data-metric-label]')) !== m.label) return ev.ability + ' の指標名が「' + text(n.querySelector('[data-metric-label]')) + '」';
      if (m.text !== null && text(n.querySelector('[data-metric]')) !== m.text) return ev.ability + ' の計測が「' + text(n.querySelector('[data-metric]')) + '」（' + m.text + '）';
      const g = text(n.querySelector('[data-growth]'));
      if (g !== '+' + Number(Number(ev.growth).toFixed(1))) return ev.ability + ' の伸びが「' + g + '」（growth は ' + ev.growth + '）';
      const mark = text(n.querySelector('[data-mark]'));
      if (mark !== (m.mark || '')) return ev.ability + ' の印が「' + mark + '」（' + m.mark + '）';
      tiers[ev.tier] = getComputedStyle(n.querySelector('.pr-reel-window')).backgroundColor + '/' + getComputedStyle(n.querySelector('.pr-reel-window')).borderTopColor;
    }
    // 役の格ごとに見た目（色）が違う
    const looks = Object.keys(tiers).map((k) => tiers[k]);
    if (new Set(looks).size !== looks.length) return '役の格の見た目が重なっています: ' + JSON.stringify(tiers);
    return { ok: true, detail: Object.keys(tiers).join(',') };
  }, { screen: 'practice' });

  // 伸び×：growthDetail の parts.total（スピンの前は「×—」）
  ui.registerSelfTest('練習：伸び× が growthDetail の合計', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const shown = text(q(ctx.root, '[data-boost-total]'));
    const d = detailOf(data);
    if (!d) return shown === '×—' || '内訳がないのに「' + shown + '」';
    const want = '×' + Number(Number(d.parts.total).toFixed(2));
    if (shown !== want) return '伸び×が「' + shown + '」（parts.total は ' + d.parts.total + '）';
    return { ok: true, detail: '伸び' + shown };
  }, { screen: 'practice' });

  // 能力一覧：7能力の数値・ランク・前の期からの差が view.abilities のまま
  ui.registerSelfTest('練習：能力一覧が view.abilities のまま', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const items = ctx.root.querySelectorAll('[data-abilities] .pr-ab');
    if (items.length !== data.view.abilities.length) return '能力一覧が ' + items.length + '行';
    for (const n of items) {
      const ab = data.view.abilities.filter((a) => a.key === n.getAttribute('data-ability'))[0];
      if (!ab) return '知らない能力 ' + n.getAttribute('data-ability');
      if (text(n.querySelector('.pr-ab-name')) !== ab.label) return ab.key + ' の名前';
      if (text(n.querySelector('[data-value]')) !== String(ab.value)) return ab.label + ' の数値が「' + text(n.querySelector('[data-value]')) + '」（' + ab.value + '）';
      if (text(n.querySelector('[data-rank-letter]')) !== ab.rank) return ab.label + ' のランクが「' + text(n.querySelector('[data-rank-letter]')) + '」';
      const d = n.querySelector('[data-delta]');
      if (Number(d.getAttribute('data-delta')) !== ab.delta) return ab.label + ' の差の目印が ' + d.getAttribute('data-delta') + '（' + ab.delta + '）';
      const want = ab.delta > 0 ? '+' + ab.delta : ab.delta < 0 ? '−' + Math.abs(ab.delta) : '';
      if (text(d) !== want) return ab.label + ' の差が「' + text(d) + '」（' + ab.delta + '）';
    }
    return { ok: true, detail: data.view.abilities.map((a) => a.value + a.rank).join(' ') };
  }, { screen: 'practice' });

  // 主ボタン「スピン」がいちばん下。スピンの前・あとのどちらでも1つ
  ui.registerSelfTest('練習：スピンが主ボタンでいちばん下', function (ctx) {
    const primary = ctx.root.querySelectorAll('[data-primary]');
    if (primary.length !== 1) return '主ボタンが ' + primary.length + '個';
    if (text(primary[0]) !== 'スピン' || primary[0].getAttribute('data-action') !== 'spin') return '主ボタンが「' + text(primary[0]) + '」';
    const top = primary[0].getBoundingClientRect().top;
    for (const n of ctx.root.querySelectorAll('#app *')) {
      if (primary[0].contains(n) || n.contains(primary[0])) continue;
      const r = n.getBoundingClientRect();
      if (r.height > 0 && r.bottom > top + 1) return '「' + text(n).slice(0, 12) + '」がスピンより下にあります';
    }
    return true;
  }, { screen: 'practice' });

  // ?screen= で直接開いた画面（と見本）は、タップなしで進まない（K3）。止まったリールの見本も止まったまま
  ui.registerSelfTest('練習：直接開いたときは自動で進まない（K3）', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const step = q(ctx.root, '[data-step]');
    if (!step) return 'data-step がありません';
    const stopped = !!(data.draft && data.draft.stopped);
    if (step.getAttribute('data-step') !== (stopped ? 'stopped' : 'ready')) return 'data-step が ' + step.getAttribute('data-step');
    if (!ctx.params || ctx.params.screen !== 'practice') return { ok: true, detail: '進行で来た画面（直接開いていない）' };
    if (ui.game.live(data)) return '直接開いたのに、進行が描いた data になっています';
    if (q(ctx.root, '[data-auto]')) return '直接開いたのに、自動で進む印があります';
    return { ok: true, detail: (stopped ? '止まったリール' : 'スピンの前') + '・待ち時間 ' + ui.timing.wait('practice') + 'ms（進行で来たときだけ）' };
  }, { screen: 'practice' });
})(typeof globalThis !== 'undefined' ? globalThis : this);
