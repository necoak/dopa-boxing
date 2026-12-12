'use strict';
// 練習の画面だけの自己テスト（T-208。T-209 で上の帯の状態・怪我の知らせ・DOWN の印・「自分でやめる」を足した）。検査用の1枚（dist/index.test.html）にだけ入る。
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
      // 下がった能力（劣化）は DOWN の印（T-209）
      const want = ab.delta > 0 ? '+' + ab.delta : ab.delta < 0 ? 'DOWN' : '';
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

  // ---- T-209 ----

  // 帯の状態：KO・ランカーの順位・連勝・王座名（階級名つき）と通算の防衛の回数・年齢の印が view のまま。ないものは出ていない
  ui.registerSelfTest('練習：帯の状態（KO・順位・連勝・王座・防衛・年齢の印）が view のまま', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const v = data.view;
    const c = v.career;
    const root = ctx.root;
    const shown = [];
    // [目印, 出るはずか, 出るはずの文字]
    const want = [
      ['[data-ko]', c.record.w > 0, `うち${c.record.ko}KO`],
      ['[data-ranking]', !!(c.ranked && !c.title && c.ranking > 0), c.ranking + '位'],
      ['[data-streak]', c.streak > 1, c.streak + '連勝'],
      ['[data-title-name]', !!c.title, [v.boxer.weightClassLabel, c.titleLabel].filter(Boolean).join(' ')],
      ['[data-defenses]', !!c.title, '通算防衛' + c.defenses + '回'],
      ['[data-aging]', !!v.boxer.agingLabel, v.boxer.agingLabel],
    ];
    for (const [sel, on, value] of want) {
      const n = q(root, sel);
      if (!on) {
        if (n) return sel + ' が出ています（「' + text(n) + '」）';
        continue;
      }
      if (!n || text(n) !== value) return sel + ' が「' + text(n) + '」（view からは ' + value + '）';
      if (!n.closest('[data-band]')) return sel + ' が帯の外にあります';
      shown.push(value);
    }
    // 王座名は階級名つき
    if (c.title && (!v.boxer.weightClassLabel || text(q(root, '[data-title-name]')).indexOf(v.boxer.weightClassLabel) !== 0)) return '王座名に階級名がありません';
    return { ok: true, detail: shown.join('・') || '帯の状態なし' };
  }, { screen: 'practice' });

  // 1戦以上して負けのない選手は、帯の色が変わる（企画書8節）
  ui.registerSelfTest('練習：無敗の選手は帯の色が変わる', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const r = data.view.career.record;
    const want = r.w + r.l + r.d > 0 && r.l === 0;
    const bandEl = q(ctx.root, '[data-band]');
    if (!bandEl) return '帯がありません';
    if (bandEl.hasAttribute('data-undefeated') !== want) return '無敗の目印が ' + bandEl.hasAttribute('data-undefeated') + '（戦績 ' + r.w + '勝' + r.l + '敗' + r.d + '分）';
    if (!want) return { ok: true, detail: '無敗ではない（' + r.w + '勝' + r.l + '敗' + r.d + '分）' };
    // 無敗の見た目を外したときと色が違う（いったん外して比べ、すぐ戻す）。
    // 比べるあいだだけ色の移り変わり（transition）を止める。動きを減らす設定（base.css）は transition-duration だけを
    // 縮めて transition-property は既定の all のままなので、WebKit では札を外した瞬間に色の移り変わりが始まり、
    // 同じ処理の中で読むと変わる前の色が返る（回23 の差し戻し）。止めておけば、外した状態の色そのものが読める
    const look = () => getComputedStyle(bandEl).backgroundColor + '/' + getComputedStyle(bandEl).borderLeftColor;
    const on = look();
    const before = bandEl.style.getPropertyValue('transition-property');
    const beforePriority = bandEl.style.getPropertyPriority('transition-property');
    bandEl.style.setProperty('transition-property', 'none', 'important');
    look(); // 止めた状態を先に効かせる
    bandEl.classList.remove('pr-band-undefeated');
    const off = look();
    const running = typeof bandEl.getAnimations === 'function' ? bandEl.getAnimations().length : 0;
    bandEl.classList.add('pr-band-undefeated');
    const back = look(); // 戻した色を効かせてから、移り変わりの設定を元に戻す
    if (before) bandEl.style.setProperty('transition-property', before, beforePriority);
    else bandEl.style.removeProperty('transition-property');
    if (running) return '比べるあいだに帯の動きが ' + running + ' 個動いています';
    if (back !== on) return '無敗の札を戻したあとの色が「' + back + '」（はじめは ' + on + '）';
    if (on === off) return '無敗の帯の色がふつうの帯と同じ（' + on + '）';
    return { ok: true, detail: r.w + '勝' + r.l + '敗' + r.d + '分・' + on };
  }, { screen: 'practice' });

  // 下がった能力（delta が負）に DOWN の印。下がっていない能力にはない
  ui.registerSelfTest('練習：下がった能力に DOWN の印', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const down = [];
    for (const ab of data.view.abilities) {
      const d = q(ctx.root, '[data-abilities] .pr-ab[data-ability="' + ab.key + '"] [data-delta]');
      if (!d) return ab.label + ' の差の欄がありません';
      if (d.hasAttribute('data-down') !== ab.delta < 0) return ab.label + ' の DOWN の印が ' + d.hasAttribute('data-down') + '（delta は ' + ab.delta + '）';
      if (ab.delta < 0) {
        if (text(d) !== 'DOWN') return ab.label + ' の印が「' + text(d) + '」';
        down.push(ab.label);
      }
    }
    return { ok: true, detail: down.length ? 'DOWN：' + down.join('・') : '下がった能力なし' };
  }, { screen: 'practice' });

  // 怪我の知らせ：view.condition.injury の重さの言い方と、今期の練習の倍率。怪我がなければ知らせはない
  ui.registerSelfTest('練習：怪我の知らせが view.condition.injury のまま', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const injury = data.view.condition && data.view.condition.injury;
    const n = q(ctx.root, '[data-notices] [data-notice="injury"]');
    if (!injury) return !n || '怪我がないのに知らせ「' + text(n) + '」';
    if (!n) return '怪我（' + injury.label + '）の知らせがありません';
    if (text(q(n, '[data-injury-label]')) !== injury.label) return '怪我の言い方が「' + text(q(n, '[data-injury-label]')) + '」（view は ' + injury.label + '）';
    const rate = '×' + Number(Number(injury.trainingRate).toFixed(2));
    if (text(q(n, '[data-injury-rate]')) !== rate) return '練習の倍率が「' + text(q(n, '[data-injury-rate]')) + '」（view は ' + injury.trainingRate + '）';
    // 帯とリールのあいだ（上の帯のすぐ下）
    const bandEl = q(ctx.root, '[data-band]').getBoundingClientRect();
    const reelsEl = q(ctx.root, '[data-reels]').getBoundingClientRect();
    const r = n.getBoundingClientRect();
    if (!(r.top >= bandEl.bottom - 1 && r.bottom <= reelsEl.top + 1)) return '知らせが帯とリールのあいだにありません';
    return { ok: true, detail: text(n) };
  }, { screen: 'practice' });

  // 「自分でやめる」：actions に quit があり、止まったリールを見せていないときだけ。上の段（帯の中）で2回押し、主ボタンではない
  ui.registerSelfTest('練習：自分でやめるは quit があるときだけ、上の段で2回押し', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const stopped = !!(data.draft && data.draft.stopped);
    const can = (data.actions || []).some((a) => a.type === 'quit');
    const btn = q(ctx.root, '[data-action="quit"]');
    if (!can || stopped) return !btn || '出せないのに「' + text(btn) + '」があります（quit ' + can + '・止まったリール ' + stopped + '）';
    if (!btn) return 'quit があるのに「自分でやめる」がありません';
    if (!btn.hasAttribute('data-confirm')) return '2回押し（data-confirm）になっていません';
    if (btn.hasAttribute('data-primary')) return '主ボタンになっています';
    if (!btn.closest('[data-top-actions]') || !btn.closest('[data-band]')) return '上の段（帯の1行目）にありません';
    const armed = btn.hasAttribute('data-armed');
    if (text(btn) !== (armed ? '本当にやめる' : '自分でやめる')) return '文字が「' + text(btn) + '」';
    const spin = q(ctx.root, '[data-primary]').getBoundingClientRect();
    if (!(btn.getBoundingClientRect().bottom < spin.top)) return 'スピンより上にありません';
    return { ok: true, detail: text(btn) + (armed ? '（構えている）' : '') };
  }, { screen: 'practice' });

  // 「自分でやめる」が帯のほかの要素（2行目の序列の札など）に重ならず、帯からはみ出さない。タップ領域は 44px 以上（K6・U6）
  ui.registerSelfTest('練習：自分でやめるが帯のほかの要素と重ならない', function (ctx) {
    const btn = q(ctx.root, '[data-action="quit"]');
    if (!btn) return { ok: true, detail: '「自分でやめる」なし' };
    const bandEl = btn.closest('[data-band]');
    if (!bandEl) return '帯の中にありません';
    const b = btn.getBoundingClientRect();
    const tapMin = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--tap-min')) || 44;
    if (b.width < tapMin - 0.5 || b.height < tapMin - 0.5) return 'タップ領域が ' + b.width.toFixed(1) + '×' + b.height.toFixed(1) + 'px';
    const box = bandEl.getBoundingClientRect();
    if (b.top < box.top - 0.5 || b.bottom > box.bottom + 0.5 || b.left < box.left - 0.5 || b.right > box.right + 0.5) return '帯からはみ出しています';
    let gap = Infinity;
    for (const n of bandEl.querySelectorAll('*')) {
      if (n === btn || btn.contains(n) || n.contains(btn)) continue;
      const r = n.getBoundingClientRect();
      if (!(r.width > 0 && r.height > 0)) continue;
      const w = Math.min(b.right, r.right) - Math.max(b.left, r.left);
      const h = Math.min(b.bottom, r.bottom) - Math.max(b.top, r.top);
      if (w > 0 && h > 0) return '「' + text(n).slice(0, 12) + '」に重なっています（横 ' + w.toFixed(1) + 'px・縦 ' + h.toFixed(1) + 'px）';
      if (w > 0) gap = Math.min(gap, -h);
    }
    return { ok: true, detail: b.width.toFixed(0) + '×' + b.height.toFixed(0) + 'px' + (gap < Infinity ? '・下の要素まで ' + gap.toFixed(1) + 'px' : '') };
  }, { screen: 'practice' });
})(typeof globalThis !== 'undefined' ? globalThis : this);
