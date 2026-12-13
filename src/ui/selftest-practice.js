// 練習の画面だけの自己テスト（T-208・T-209・T-210）。検査用の1枚（dist/index.test.html）にだけ入る。
// 画面の値は進行（Dopa.ui.game）の view と最後のイベント（game.events）と Dopa.config から取り、数をここに書かない。
(function () {
  'use strict';
  var Dopa = (globalThis.Dopa = globalThis.Dopa || {});
  var ui = (Dopa.ui = Dopa.ui || {});
  var SCREEN = { screen: 'practice' };

  function text(node) {
    return (node.textContent || '').replace(/\s+/g, ' ').trim();
  }

  function q(root, sel) {
    var n = root.querySelector(sel);
    return n ? text(n) : null;
  }

  // 上の帯（T-208 の完了条件1。年齢は、期の呼び方に年齢が入っていない期だけ出す：PO の決定 2026-12-13）
  ui.registerSelfTest('練習：上の帯（期・年齢・級・ジム・序列・戦績・距離・次の目標）', function (ctx) {
    var T = ui.practiceText.TEXT;
    var B = ui.band.TEXT;
    var v = ui.game.view();
    var bad = [];
    var r = v.career.record;
    var want = {
      '[data-term-label]': v.boxer.label,
      '[data-class]': v.career.classLabel,
      '[data-gym-kind]': v.gym.label,
      '[data-gym-name]': v.gym.name,
      '[data-record]': T.record(r) + (r.w > 0 ? B.ko(r.ko) : ''),
      '[data-stage-label]': v.progress.stage,
      '[data-next-goal]': v.progress.nextGoal,
    };
    Object.keys(want).forEach(function (sel) {
      if (q(ctx.root, sel) !== String(want[sel])) bad.push(sel + ' が「' + q(ctx.root, sel) + '」（view は「' + want[sel] + '」）');
    });
    var age = q(ctx.root, '[data-age]');
    var ageInLabel = String(v.boxer.label).indexOf(T.age(v.boxer.age)) >= 0;
    if (ageInLabel && age !== null) bad.push('期の呼び方に年齢が入っているのに、年齢を別に出している');
    if (!ageInLabel && age !== T.age(v.boxer.age)) bad.push('年齢が「' + age + '」（view は ' + v.boxer.age + '）');
    var rk = ctx.root.querySelector('[data-gym-rank]');
    if (v.gym.rank && (!rk || text(rk) !== Dopa.config.gymRank[v.gym.rank].label)) bad.push('序列が出ていない');
    if (!v.gym.rank && rk) bad.push('序列のないジムに序列が出ている');
    if (!ctx.params.preset) {
      if (q(ctx.root, '[data-stage-label]') !== '圏外' || q(ctx.root, '[data-next-goal]') !== 'プロテスト') bad.push('practice の距離と次の目標が「圏外」「プロテスト」でない');
      if (age === null) bad.push('practice（高1春）に年齢が出ていない');
    }
    return bad.length ? bad.join(' / ') : { ok: true, detail: v.boxer.label + (age ? '、' + age : '') + '、' + v.career.classLabel + '、' + v.progress.stage + '→' + v.progress.nextGoal };
  }, SCREEN);

  // 上の帯の状態（T-209 の完了条件1・2・4）：ランキング、連勝、王座名と防衛の回数、年齢の印、無敗の色、軽傷の知らせ
  ui.registerSelfTest('練習：帯の状態（N位・連勝・王座・年齢の印・無敗の色・軽傷）', function (ctx) {
    var B = ui.band.TEXT;
    var v = ui.game.view();
    var c = v.career;
    var bad = [];
    var band = ctx.root.querySelector('.practice-band');
    if (!band) return '帯がない';
    function expectText(sel, want, what) {
      var got = q(ctx.root, sel);
      if (want === null && got !== null) bad.push(what + ' が出ている（「' + got + '」）');
      if (want !== null && got !== want) bad.push(what + ' が「' + got + '」（view からは「' + want + '」）');
    }
    expectText('[data-rank-pos]', !c.title && c.ranked && c.ranking > 0 ? B.rankPos(c.ranking) : null, 'ランキング');
    expectText('[data-streak]', c.streak > 1 ? B.streak(c.streak) : null, '連勝');
    expectText('[data-title]', c.title ? B.title(v.boxer.weightClassLabel, c.titleLabel) : null, '王座名');
    expectText('[data-defenses]', c.title ? B.defenses(c.defenses) : null, '防衛の回数');
    expectText('[data-aging]', v.boxer.agingLabel || null, '年齢の印');
    var r = c.record;
    var unbeaten = (r.w + r.l + r.d) > 0 && r.l === 0;
    if (unbeaten !== band.hasAttribute('data-undefeated')) bad.push('無敗の印（data-undefeated）が view と合わない');
    // 次の期に効いていること（view.condition）。怪我は label（軽傷・中傷）だけで、具体的な言い方を出さない
    var conds = ctx.root.querySelectorAll('[data-condition]');
    if (conds.length !== (v.condition || []).length) bad.push('次の期に効くことが ' + conds.length + '個（view は ' + (v.condition || []).length + '個）');
    (v.condition || []).forEach(function (cd, i) {
      var n = conds[i];
      if (!n) return;
      if (n.getAttribute('data-condition') !== cd.key) bad.push((i + 1) + '番目の状態が ' + n.getAttribute('data-condition'));
      if (cd.key === 'injury') {
        if (q(n, '.band-condition-name') !== cd.label) bad.push('怪我の言い方が「' + q(n, '.band-condition-name') + '」（view は「' + cd.label + '」）');
        if (typeof cd.trainingRate === 'number' && cd.trainingRate !== 1 && text(n).indexOf(B.trainingRate(cd.trainingRate)) < 0) bad.push('怪我の知らせに今期の練習の倍率がない');
      } else {
        // 怪我のほかは config.labels.condition の言い方（L3）
        var wantCond = Dopa.config.labels.condition[cd.key];
        if (q(n, '.band-condition-name') !== wantCond) bad.push(cd.key + ' の言い方が「' + q(n, '.band-condition-name') + '」（config は「' + wantCond + '」）');
      }
    });
    // 見本ごとに、見えるべきもの（docs/backlog.md T-209 の見本の表）
    var preset = ctx.params.preset;
    var ranker = ctx.root.querySelector('[data-rank-pos]');
    if (preset === 'ranker') {
      if (!ranker) bad.push('practice:ranker に「N位」がない');
      if (['ランカー', '挑戦圏'].indexOf(v.progress.stage) < 0) bad.push('practice:ranker の距離が「' + v.progress.stage + '」');
      if (!(r.l > 0) || !q(ctx.root, '[data-ko]')) bad.push('practice:ranker に負けか「うちNKO」がない');
    }
    if (preset === 'champion' && (!c.title || !q(ctx.root, '[data-title]') || v.progress.stage !== '王者')) bad.push('practice:champion に王座名か「王者」がない');
    if (preset === 'undefeated') {
      if (!band.hasAttribute('data-undefeated') || !q(ctx.root, '[data-streak]')) bad.push('practice:undefeated の帯の色か連勝がない');
      var plain = document.createElement('header');
      plain.className = 'practice-band';
      plain.style.position = 'absolute';
      plain.style.visibility = 'hidden';
      ctx.root.appendChild(plain);
      var differs = getComputedStyle(plain).backgroundColor !== getComputedStyle(band).backgroundColor;
      plain.remove();
      if (!differs) bad.push('無敗の帯の色が、ふだんの帯と同じ');
    }
    if (preset === 'decline' && !q(ctx.root, '[data-aging]')) bad.push('practice:decline に年齢の印がない');
    if (preset === 'hurt') {
      var inj = ctx.root.querySelector('[data-condition="injury"]');
      if (!inj || q(inj, '.band-condition-name') !== '軽傷') bad.push('practice:hurt に軽傷の知らせがない');
    }
    var all = text(band);
    return bad.length ? bad.join(' / ') : { ok: true, detail: all.slice(0, 60) };
  }, SCREEN);

  // 上の帯の状態の行が、状態がいちばん重なった期でも横にはみ出さない（T-218 で見つかった不具合。幅320〜390）。
  // いまの view に、view.condition の全部の種類（怪我は補足がいちばん長い severity）と、年齢の印を足した帯を、
  // いまの帯のすぐ後ろに同じ幅で置いて測り、すぐ外す。言い方と倍率は config から取る（ここに書かない）。
  // 試合の画面（selftest-fight.js）も同じ帯を使うので、この関数を呼ぶ
  // 年齢の印の言い方はエンジンの中にあり、画面からは view でしか読めないので、印の出ている見本（practice:champion。
  // 「ピークを過ぎた」）の view から取る（1枚のページで1回だけ）
  var agingCache;
  function longAgingLabel() {
    if (agingCache === undefined) {
      try {
        agingCache = ui.presets.run(ui.presets.find('practice', 'champion')).view.boxer.agingLabel || null;
      } catch (e) {
        agingCache = null;
      }
    }
    return agingCache;
  }

  ui.bandStressProblems = function (root) {
    var band = root.querySelector('.practice-band');
    if (!band) return ['帯がない'];
    var cfg = Dopa.config;
    var said = cfg.labels.condition;
    var conds = [];
    var inj = cfg.injury.severity.filter(function (s) { return typeof s.trainingRate === 'number' && s.noFight; })[0] ||
      cfg.injury.severity.filter(function (s) { return !s.retire; })[0];
    if (inj) conds.push({ key: 'injury', severity: inj.key, label: inj.label, trainingRate: inj.trainingRate || inj.nextTrainingRate, noFight: !!inj.noFight });
    conds.push({ key: 'hand', noFight: true, label: said.hand });
    conds.push({ key: 'retake', noFight: true, label: said.retake });
    conds.push({ key: 'classChange', trainingRate: cfg.classShift.changeTrainingRate, label: said.classChange });
    conds.push({ key: 'transfer', trainingRate: cfg.gymTransfer.trainingRate, label: said.transfer });
    var v = ui.game.view();
    var aging = v.boxer.agingLabel || longAgingLabel();
    var fake = Object.assign({}, v, { boxer: Object.assign({}, v.boxer, { agingLabel: aging }), condition: conds });
    var node = ui.band.render(fake);
    band.parentNode.insertBefore(node, band.nextSibling);
    var bad = [];
    try {
      var box = node.getBoundingClientRect();
      var parts = node.querySelectorAll('*');
      for (var i = 0; i < parts.length; i++) {
        var r = parts[i].getBoundingClientRect();
        if (r.width === 0 && r.height === 0) continue;
        if (r.left < box.left - 0.5 || r.right > box.right + 0.5) bad.push((parts[i].className || parts[i].tagName) + ' が帯の外（' + Math.round(r.left) + '〜' + Math.round(r.right) + '、帯は ' + Math.round(box.left) + '〜' + Math.round(box.right) + '）');
      }
      if (node.scrollWidth > node.clientWidth + 0.5) bad.push('帯の中身の幅 ' + node.scrollWidth + ' > ' + node.clientWidth);
      var sw = document.documentElement.scrollWidth;
      if (sw > window.innerWidth) bad.push('横スクロール（' + sw + ' > ' + window.innerWidth + '）');
      ui.nowrapProblems(node).forEach(function (p) { bad.push('折れた: ' + p); });
      if (node.querySelectorAll('[data-condition]').length !== conds.length) bad.push('状態が ' + node.querySelectorAll('[data-condition]').length + '個（足したのは ' + conds.length + '個）');
    } finally {
      node.remove();
    }
    return bad;
  };

  ui.registerSelfTest('練習：状態がいちばん重なった帯も横にはみ出さない', function (ctx) {
    var bad = ui.bandStressProblems(ctx.root);
    // practice:stacked（状態が2つ重なり、札と補足がいちばん長い期）は、本物の帯の状態の行が折り返している
    if (ctx.params.preset === 'stacked') {
      var v = ui.game.view();
      if ((v.condition || []).length < 2) bad.push('practice:stacked の状態が ' + (v.condition || []).length + '個');
    }
    return bad.length ? bad.join(' / ') : { ok: true, detail: '状態5つと年齢の印、幅 ' + window.innerWidth };
  }, SCREEN);

  // DOWN の印（T-209 の完了条件3）：delta が負の能力にだけ出る
  ui.registerSelfTest('練習：下がった能力に DOWN の印', function (ctx) {
    var T = ui.practiceText.TEXT;
    var v = ui.game.view();
    var bad = [];
    var down = 0;
    v.abilities.forEach(function (a) {
      var n = ctx.root.querySelector('.practice-abilities .pab[data-ability="' + a.key + '"]');
      if (!n) return;
      var mark = n.querySelector('[data-down-mark]');
      if (a.delta < 0) {
        down++;
        if (!mark || text(mark) !== T.down) bad.push(a.label + '（' + a.delta + '）に DOWN の印がない');
      } else if (mark) {
        bad.push(a.label + '（' + a.delta + '）に DOWN の印がある');
      }
    });
    if (ctx.params.preset === 'decline' && down === 0) bad.push('practice:decline に下がった能力がない');
    return bad.length ? bad.join(' / ') : { ok: true, detail: 'DOWN ' + down + '個' };
  }, SCREEN);

  // 「自分でやめる」（T-209 の完了条件5）：actions に quit があるときだけ。上の段（スピンより上）で2回押し
  ui.registerSelfTest('練習：「自分でやめる」は quit があるときだけ、上の段で2回押し', function (ctx) {
    var bad = [];
    var has = !!ui.game.find({ type: 'quit' });
    var btn = ctx.root.querySelector('[data-action="quit"]');
    if (has && !btn) bad.push('actions に quit があるのに「自分でやめる」がない');
    if (!has && btn) bad.push('actions に quit がないのに「自分でやめる」がある');
    if (btn) {
      if (!btn.hasAttribute('data-confirm')) bad.push('「自分でやめる」が2回押し（data-confirm）でない');
      if (btn.hasAttribute('data-primary')) bad.push('「自分でやめる」が主ボタン');
      var spin = ctx.root.querySelector('[data-action="spin"]');
      if (spin && btn.getBoundingClientRect().bottom > spin.getBoundingClientRect().top) bad.push('「自分でやめる」がスピンより上にない');
      // 1回押すだけでは何も起きない（局面も state も変わらない）
      var before = ui.game.state;
      btn.click();
      if (ui.game.state !== before) bad.push('1回押しただけで state が変わった');
      if (!btn.hasAttribute('data-armed')) bad.push('1回押しても確かめの見た目にならない');
      // 元の見た目に戻す（描き直さずに、2回目を押さない）
      btn.removeAttribute('data-armed');
      btn.textContent = ui.practiceText.TEXT.quit;
      // 止まったリールを見せている間（data-busy。ボタンは aria-disabled）は、1回押しても確かめの見た目にならない。
      // ?screen= で開くと見せている間にならないので、見せている間と同じ印をボタンに付けて押し、元に戻す
      var page = ctx.root.querySelector('.screen.practice');
      if (page && page.hasAttribute('data-busy') && btn.getAttribute('aria-disabled') !== 'true') bad.push('見せている間なのに「自分でやめる」が aria-disabled でない');
      var hadDisabled = btn.getAttribute('aria-disabled');
      btn.setAttribute('aria-disabled', 'true');
      var stateBusy = ui.game.state;
      btn.click();
      if (ui.game.state !== stateBusy) bad.push('見せている間に押して state が変わった');
      if (btn.hasAttribute('data-armed')) bad.push('見せている間の1回目で確かめの見た目になった');
      if (btn.textContent !== ui.practiceText.TEXT.quit) bad.push('見せている間の1回目で文字が替わった');
      btn.removeAttribute('data-armed');
      btn.textContent = ui.practiceText.TEXT.quit;
      if (hadDisabled === null) btn.removeAttribute('aria-disabled');
      else btn.setAttribute('aria-disabled', hadDisabled);
    }
    if (ctx.params.preset === 'ranker' && !btn) bad.push('practice:ranker に「自分でやめる」がない');
    if (!ctx.params.preset && btn) bad.push('practice（高1春）に「自分でやめる」がある');
    return bad.length ? bad.join(' / ') : { ok: true, detail: btn ? '出ている（2回押し）' : '出ていない（quit なし）' };
  }, SCREEN);

  // リール7本（完了条件2・3）
  ui.registerSelfTest('練習：リール7本の並びと、止まったリールの計測・伸び・印・役の格', function (ctx) {
    var R = ui.practiceText;
    var rows = Dopa.config.reelRows || [];
    var labels = {};
    ui.game.view().abilities.forEach(function (a) { labels[a.key] = a.label; });
    var result = R.spinResult(ui.game.events);
    var bad = [];
    var lines = ctx.root.querySelectorAll('.preel-row');
    if (lines.length !== rows.length) bad.push('リールの段が ' + lines.length + '（config は ' + rows.length + '）');
    var total = 0;
    rows.forEach(function (row, i) {
      var line = lines[i];
      if (!line) return;
      var reels = line.querySelectorAll('.preel');
      var keys = Array.prototype.map.call(reels, function (n) { return n.getAttribute('data-ability'); });
      if (keys.join(',') !== row.join(',')) bad.push((i + 1) + '段目の並びが ' + keys.join(','));
      Array.prototype.forEach.call(reels, function (reel) {
        total++;
        var key = reel.getAttribute('data-ability');
        if (q(reel, '.preel-name') !== labels[key]) bad.push(key + ' の能力名がない');
        var ev = result.reels[key];
        if (!ev) {
          if (reel.hasAttribute('data-tier')) bad.push(key + ' はスピンの前なのに役の格がある');
          return;
        }
        if (reel.getAttribute('data-tier') !== ev.tier) bad.push(key + ' の役の格が ' + reel.getAttribute('data-tier'));
        if (q(reel, '.preel-metric-label') !== ev.metric.label) bad.push(key + ' の指標名が違う');
        if (q(reel, '.preel-growth-num') !== R.growthText(ev.growth)) bad.push(key + ' の伸びが違う');
        if (ev.metric.text === null) {
          // 計測のない期（T-210 の完了条件1。企画書 V6）：数字を出さず、「自主練」と役の格の名前と印
          if (reel.querySelector('[data-metric]')) bad.push(key + ' は計測のない期なのに計測の数字がある');
          if (q(reel, '[data-tier-label]') !== (ev.metric.tierLabel || '') + (ev.metric.mark || '')) bad.push(key + ' の役の格の名前と印が「' + q(reel, '[data-tier-label]') + '」');
          return;
        }
        if (q(reel, '[data-metric]') !== ev.metric.text) bad.push(key + ' の計測の数字が「' + q(reel, '[data-metric]') + '」');
        if ((q(reel, '[data-mark]') || '') !== (ev.metric.mark || '')) bad.push(key + ' の印が違う');
      });
    });
    if (total !== (Dopa.config.abilityKeys || []).length) bad.push('リールが ' + total + '本');
    if (ctx.params.preset === 'stopped') {
      if (!result.stopped) bad.push('practice:stopped にスピンの結果がない');
      if (!ctx.root.querySelector('[data-mark]')) bad.push('practice:stopped に「！」がない');
      // 役の格が違えば見た目（背景の色）が違う
      var bg = {};
      Array.prototype.forEach.call(ctx.root.querySelectorAll('.preel[data-tier]'), function (n) {
        bg[n.getAttribute('data-tier')] = getComputedStyle(n).backgroundColor;
      });
      var tiers = Object.keys(bg);
      var colors = tiers.map(function (t) { return bg[t]; });
      if (colors.filter(function (c, i) { return colors.indexOf(c) === i; }).length !== tiers.length) bad.push('役の格の見た目が分かれていない: ' + JSON.stringify(bg));
    }
    if (!ctx.params.preset && result.stopped) bad.push('practice（スピンの前）に止まったリールがある');
    return bad.length ? bad.join(' / ') : { ok: true, detail: total + '本' + (result.stopped ? '、止まった' : '、まだ止まっていない') };
  }, SCREEN);

  // 「伸び×」と能力一覧（完了条件4・5）
  ui.registerSelfTest('練習：「伸び×」と能力一覧（数値・ランク・差）', function (ctx) {
    var R = ui.practiceText;
    var v = ui.game.view();
    var result = R.spinResult(ui.game.events);
    var bad = [];
    var rate = q(ctx.root, '[data-growth-total] .practice-rate-face');
    if (result.detail) {
      if (rate !== R.TEXT.rate + R.rateText(result.detail.parts.total)) bad.push('「伸び×」が「' + rate + '」（parts.total は ' + result.detail.parts.total + '）');
    } else if (rate !== null) {
      bad.push('スピンの前に「伸び×」が出ている');
    }
    var items = ctx.root.querySelectorAll('.practice-abilities .pab');
    if (items.length !== v.abilities.length) bad.push('能力一覧が ' + items.length + '個');
    var withDelta = 0;
    v.abilities.forEach(function (a, i) {
      var n = items[i];
      if (!n) return;
      if (n.getAttribute('data-ability') !== a.key || q(n, '.pab-name') !== a.label) bad.push((i + 1) + '番目が ' + a.label + ' でない');
      if (q(n, '[data-value]') !== String(a.value)) bad.push(a.label + ' の数値が違う');
      if (q(n, '[data-rank]') !== a.rank) bad.push(a.label + ' のランクが違う');
      if (q(n, '[data-delta]') !== R.deltaText(a.delta)) bad.push(a.label + ' の差が違う');
      if (a.delta) withDelta++;
    });
    if (ctx.params.preset === 'stopped' && withDelta === 0) bad.push('practice:stopped に前の期からの差がない');
    return bad.length ? bad.join(' / ') : { ok: true, detail: (rate || '伸び× なし') + '、差のある能力 ' + withDelta };
  }, SCREEN);

  // ---- T-210：リールまわりの状態 ----

  // 計測のない期（完了条件1）：見本 practice:buried・practice:nofight は7本とも計測の数字がなく「自主練」と役の格
  ui.registerSelfTest('練習：計測のない期は「自主練」と役の格（V6）', function (ctx) {
    var result = ui.practiceText.spinResult(ui.game.events);
    var keys = Object.keys(result.reels);
    var none = keys.filter(function (k) { return result.reels[k].metric.text === null; });
    var bad = [];
    var shown = ctx.root.querySelectorAll('.preel[data-no-metric]').length;
    if (shown !== none.length) bad.push('計測のないリールが ' + shown + '本（イベントは ' + none.length + '本）');
    var label = (Dopa.config.reelMetrics || {}).noMetricLabel;
    none.forEach(function (k) {
      var reel = ctx.root.querySelector('.preel[data-ability="' + k + '"]');
      if (reel && q(reel, '[data-metric-label]') !== label) bad.push(k + ' に「' + label + '」がない');
    });
    var preset = ctx.params.preset;
    if ((preset === 'buried' || preset === 'nofight') && (none.length !== keys.length || keys.length === 0)) bad.push('practice:' + preset + ' に計測の数字が出ている');
    if (preset === 'buried') {
      if (!ctx.root.querySelector('.preel[data-no-metric] [data-tier-label]') || !/！/.test(text(ctx.root.querySelector('.practice-reels')))) bad.push('practice:buried に役の格の名前と印（「特大！」など）がない');
      if (ctx.root.querySelector('[data-nofight]')) bad.push('practice:buried に「試合なし」が出ている（試合のあった埋もれの期のはず）');
    }
    if (preset === 'stopped' && none.length) bad.push('practice:stopped に計測のないリールがある');
    return bad.length ? bad.join(' / ') : { ok: true, detail: '計測なし ' + none.length + '本 / ' + keys.length + '本' };
  }, SCREEN);

  // ドパゾーン（完了条件2）：view.zone.active のときだけ、札「ドパゾーン」とリールの枠の色
  ui.registerSelfTest('練習：ドパゾーン中の印', function (ctx) {
    var T = ui.practiceText.TEXT;
    var active = !!ui.game.view().zone.active;
    var chip = ctx.root.querySelector('.pnote-zone[data-zone]');
    var reels = ctx.root.querySelector('.practice-reels');
    var bad = [];
    if (active && (!chip || text(chip) !== T.zone)) bad.push('ドパゾーン中なのに「' + T.zone + '」の札がない');
    if (!active && chip) bad.push('ドパゾーンの外なのに札がある');
    if (reels && active !== reels.hasAttribute('data-zone')) bad.push('リールの枠の印（data-zone）が view と合わない');
    if (active && reels && getComputedStyle(reels).boxShadow === 'none') bad.push('ドパゾーン中なのにリールの枠の見た目が変わらない');
    if ((ctx.params.preset === 'zone' || ctx.params.preset === 'lottery') && !active) bad.push('practice:' + ctx.params.preset + ' がドパゾーン中でない');
    return bad.length ? bad.join(' / ') : { ok: true, detail: active ? 'ゾーン中' : 'ゾーンの外' };
  }, SCREEN);

  function jackpotShort() {
    var nomad = Dopa.config.gyms.filter(function (g) { return g.key === 'nomad'; })[0];
    var j = nomad ? nomad.lottery.filter(function (l) { return l.key === 'jackpot'; })[0] : null;
    return j ? j.short : '(config に大当たりがない)';
  }

  // 試合なし（完了条件4）と出稽古ジムの当たり年（完了条件5）：スピンが返したイベントのとおり
  ui.registerSelfTest('練習：試合なしと理由、出稽古ジムの当たり年', function (ctx) {
    var R = ui.practiceText;
    var T = R.TEXT;
    var result = R.spinResult(ui.game.events);
    var bad = [];
    var nf = ctx.root.querySelector('[data-nofight]');
    if (result.noFight) {
      if (!nf) bad.push('fightResult が noFight なのに「' + T.noFight + '」がない');
      else {
        if (q(nf, '.pnote-nofight-head') !== T.noFight) bad.push('「' + T.noFight + '」の札がない');
        // 理由の言い方は config.labels.noFightReason（L6）。イベントの reasonLabel と同じであること
        var why = Dopa.config.labels.noFightReason[result.noFight.reason];
        if (result.noFight.reasonLabel !== why) bad.push('イベントの reasonLabel が config の言い方と違う');
        if (!why || q(nf, '.pnote-reason') !== why) bad.push('理由が「' + q(nf, '.pnote-reason') + '」（reason は ' + result.noFight.reason + '）');
      }
    } else if (nf) {
      bad.push('試合のあった期に「' + T.noFight + '」がある');
    }
    var lt = ctx.root.querySelector('[data-lottery]');
    if (result.lottery) {
      // 当たり年の名前は config の出稽古ジムの lottery の short（L5）
      var nomadLot = (Dopa.config.gyms.filter(function (g) { return g.key === 'nomad'; })[0] || {}).lottery || [];
      var lotDef = nomadLot.filter(function (l) { return l.key === result.lottery.key; })[0];
      var want = lotDef ? T.lotteryRate(lotDef.short, R.rateText(result.lottery.training)) : null;
      if (!lotDef) bad.push('当たり年 ' + result.lottery.key + ' が config にない');
      if (!lt || text(lt) !== want) bad.push('当たり年が「' + (lt ? text(lt) : '') + '」（イベントからは「' + want + '」）');
    } else if (lt) {
      bad.push('出稽古ジムの当たり年のない期に知らせがある');
    }
    var preset = ctx.params.preset;
    if (preset === 'nofight' && !nf) bad.push('practice:nofight に「' + T.noFight + '」がない');
    if (preset === 'lottery' && (!lt || lt.getAttribute('data-lottery') !== 'jackpot' || text(lt).indexOf(jackpotShort()) < 0)) bad.push('practice:lottery に「' + jackpotShort() + '」の知らせがない');
    return bad.length ? bad.join(' / ') : { ok: true, detail: (nf ? text(nf) : '試合なしでない') + '、' + (lt ? text(lt) : '当たり年なし') };
  }, SCREEN);

  // 伸びの内訳（完了条件3）：parts のうち 1.0 でないものと合計。成長型が判明する前は成長型の行が「？」。
  // 「伸び×」を押すと開き、もう一度押すか「閉じる」で閉じる（確かめたあと、開いていた／閉じていた見た目に戻す）
  ui.registerSelfTest('練習：「伸び×」を押すと内訳（1.0 でない倍率と合計）が開き、閉じられる', function (ctx) {
    var R = ui.practiceText;
    var T = R.TEXT;
    var v = ui.game.view();
    var result = R.spinResult(ui.game.events);
    var btn = ctx.root.querySelector('[data-action="detail"]');
    var panel = ctx.root.querySelector('[data-detail]');
    var bad = [];
    if (!result.detail) {
      if (btn || panel) bad.push('スピンの前に「伸び×」か内訳がある');
      return bad.length ? bad.join(' / ') : { ok: true, detail: 'スピンの前（内訳なし）' };
    }
    if (!btn || !panel) return '「伸び×」のボタンか内訳がない';
    var parts = result.detail.parts;
    var known = v.boxer.growthType !== null;
    var want = Object.keys(parts).filter(function (k) { return k !== 'total' && (parts[k] !== 1 || (k === 'growthType' && !known)); });
    var rows = panel.querySelectorAll('.pdetail-rows [data-part]');
    var got = Array.prototype.map.call(rows, function (n) { return n.getAttribute('data-part'); });
    if (got.slice().sort().join(',') !== want.slice().sort().join(',')) bad.push('内訳の行が ' + got.join(',') + '（1.0 でないものは ' + want.join(',') + '）');
    Array.prototype.forEach.call(rows, function (n) {
      var k = n.getAttribute('data-part');
      var wantVal = k === 'growthType' && !known ? T.unknown : R.timesText(parts[k]);
      if (q(n, '[data-part-value]') !== wantVal) bad.push(k + ' の倍率が「' + q(n, '[data-part-value]') + '」（' + wantVal + '）');
      // 行の名前は config.labels.growthParts（L4）
      var wantName = Dopa.config.labels.growthParts[k];
      if (!q(n, '.pdetail-name') || (wantName && q(n, '.pdetail-name') !== wantName)) bad.push(k + ' の行の名前が「' + q(n, '.pdetail-name') + '」（config は「' + wantName + '」）');
    });
    // 行の並びは config.labels.growthPartOrder（L4）
    var order = Dopa.config.labels.growthPartOrder;
    var known2 = got.filter(function (k) { return order.indexOf(k) >= 0; });
    var sorted = known2.slice().sort(function (x, y) { return order.indexOf(x) - order.indexOf(y); });
    if (known2.join(',') !== sorted.join(',')) bad.push('内訳の並びが ' + known2.join(',') + '（config の並びは ' + sorted.join(',') + '）');
    if (q(panel, '[data-part="total"] [data-part-value]') !== R.timesText(parts.total)) bad.push('合計が違う');
    if (!panel.querySelector('[data-action="detail-close"]')) bad.push('閉じるボタンがない');
    // 開いているかは game.practiceDetail のとおり
    var open = !panel.hasAttribute('hidden');
    if (open !== !!ui.game.practiceDetail) bad.push('内訳の開け閉めが game.practiceDetail と合わない');
    if (btn.getAttribute('aria-expanded') !== (open ? 'true' : 'false')) bad.push('「伸び×」の aria-expanded が開け閉めと合わない');
    var preset = ctx.params.preset;
    if ((preset === 'detail' || preset === 'detail-unknown') && !open) bad.push('practice:' + preset + ' で内訳が開いていない');
    if (preset !== 'detail' && preset !== 'detail-unknown' && open) bad.push('内訳を開いていない見本で内訳が開いている');
    if (preset === 'detail-unknown' && (known || !panel.querySelector('[data-part="growthType"] .is-unknown'))) bad.push('practice:detail-unknown の成長型の行が「？」でない');
    if (preset === 'detail' && !known) bad.push('practice:detail の成長型が判明していない');
    // 【動き】押して開く・もう一度押して閉じる・閉じるボタンで閉じる。最後に元の見た目に戻す
    var state = ui.game.state;
    function isOpen() { return !panel.hasAttribute('hidden'); }
    // 押す所のうち、ほかの物（内訳の板など）に隠れている高さ（px）：左右のまん中の縦の線の上を1pxごとに押してみる
    // （上下の端の1pxに満たない端数の行と、画面の外の行は数えない）
    function coveredPx(el) {
      var b = el.getBoundingClientRect();
      var x = Math.round((b.left + b.right) / 2);
      var n = 0;
      for (var y = Math.ceil(b.top); y < Math.floor(b.bottom); y++) {
        if (y < 0 || y >= window.innerHeight) continue;
        var hit = document.elementFromPoint(x, y);
        if (!hit || !el.contains(hit)) n++;
      }
      return n;
    }
    var closeBtn = panel.querySelector('[data-action="detail-close"]');
    if (open) btn.click();
    if (isOpen()) bad.push('開いているときに「伸び×」を押しても閉じない');
    var hidClosed = coveredPx(btn);
    if (hidClosed) bad.push('閉じているとき「伸び×」の押す所が ' + hidClosed + 'px 隠れている');
    btn.click();
    if (!isOpen()) bad.push('「伸び×」を押しても開かない');
    else if (panel.getBoundingClientRect().height <= 0) bad.push('開いた内訳が見えない');
    else {
      var hidOpen = coveredPx(btn);
      if (hidOpen) bad.push('内訳を開くと「伸び×」の押す所が ' + hidOpen + 'px 隠れる（内訳の板の下）');
      var hidClose = coveredPx(closeBtn);
      if (hidClose) bad.push('「閉じる」の押す所が ' + hidClose + 'px 隠れている');
    }
    btn.click();
    if (isOpen()) bad.push('もう一度押しても閉じない');
    btn.click();
    panel.querySelector('[data-action="detail-close"]').click();
    if (isOpen()) bad.push('「閉じる」を押しても閉じない');
    if (open) btn.click();
    if (isOpen() !== open) bad.push('元の見た目に戻らない');
    if (ui.game.state !== state) bad.push('開け閉めで state が変わった');
    return bad.length ? bad.join(' / ') : { ok: true, detail: got.length + '行（' + got.join(',') + '）、合計 ' + R.timesText(parts.total) + (open ? '、開いている' : '') };
  }, SCREEN);

  // 「スピン」が主ボタンでいちばん下。?screen= で開いたときは自動で進まない（K3）。内部の点数を出さない（U9）
  ui.registerSelfTest('練習：「スピン」が主ボタンで、?screen= では自動で進まない', function (ctx) {
    var bad = [];
    var p = ctx.root.querySelector('[data-primary]');
    if (!p || p.getAttribute('data-action') !== 'spin') bad.push('主ボタンが「スピン」でない');
    if (!ui.game.find({ type: 'spin' })) bad.push('actions に spin がない');
    if (ctx.root.querySelector('[data-busy]') || ctx.root.querySelector('[data-auto-ms]')) bad.push('?screen= で開いたのに自動で進む印がある');
    if (ui.game.view().phase !== 'term') bad.push('局面が term でない');
    var all = text(ctx.root);
    ['試合力', '評価', 'ライン'].forEach(function (w) { if (all.indexOf(w) >= 0) bad.push('「' + w + '」が出ている'); });
    return bad.length ? bad.join(' / ') : { ok: true, detail: '自動で進まない' };
  }, SCREEN);
})();
