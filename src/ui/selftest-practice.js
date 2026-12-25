'use strict';
// 練習の画面だけの自己テスト（T-208。T-209 で上の帯の状態・怪我の知らせ・DOWN の印・「自分でやめる」を、
// T-210 で計測のない期・ドパゾーン・伸びの内訳・試合なし・当たり年・1画面に収める詰め方を足した。T-223 で、内訳の行の名前を
// config.growthParts、試合なしの理由を config.career.noFightLabels、当たり年の短い言い方を gymLottery の tag と突き合わせる形にし、
// 内訳に添える行〔config.growthExtras〕の項目を足した。T-401 で、リールの演出の途中〔draft.fx・data-fx〕の項目を足し、
// 回っているリール〔data-spin〕は止まったリールの項目から外した。T-423 で、帯の試合に関わる項目の比べる元を帯の値〔bandSource〕に替え、
// 試合のある期の止まったリールの試合前の帯〔data-band-before〕の項目を足した）。検査用の1枚（dist/index.test.html）にだけ入る。
// 全画面に共通の項目は src/ui/selftest.js、登録口は src/ui/testapi.js。
// 正は view（Dopa.ui.game.current() の data.view）・イベント（data.events）・config。画面がそれをそのまま出しているかを見る。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = Dopa.ui,
    text = ui.textOf,
    test = (name, fn) => ui.registerSelfTest(name, fn, { screen: 'practice' }),
    ok = ui.ok,
    NO_STATE = ui.NO_STATE,
    q = ui.q,
    qa = ui.qa;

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

  // 帯の試合に関わる項目の元（T-423）：止まったリール（draft.stopped。進行が描いた止まったリールも同じ）で、その期の fightResult に
  // beforeFight（E35）があるときは beforeFight、ほかは view。期の呼び方・年齢・級・ジム・序列・年齢の印・王座名の前の階級名は
  // いつも view。画面の帯を作る所（screen-practice.js の bandValues）は読まず、ここで data から直に選ぶ
  function bandSource(data) {
    const stopped = !!(data.draft && data.draft.stopped);
    let fight = null;
    for (const ev of data.events || []) if (ev.type === 'fightResult') fight = ev;
    const bf = stopped && fight && fight.beforeFight ? fight.beforeFight : null;
    return {
      before: !!bf,
      name: bf ? 'beforeFight' : 'view',
      career: bf ? bf.career : data.view.career,
      progress: bf ? bf.progress : data.view.progress,
    };
  }

  // 帯の4行目の目標の名前（T-513）：スピンの前は view.goal の label（目標と距離。距離は別の要素）。止まったリールのあいだは
  // 帯の値（bandSource）の progress.nextGoal の名前だけ（試合のある期は試合前の値。T-423）
  function goalNameWant(data, src) {
    const stopped = !!(data.draft && data.draft.stopped);
    if (!stopped && data.view.goal) return { value: data.view.goal.label || '—', from: 'view.goal' };
    return { value: src.progress.nextGoal || '—', from: src.name };
  }

  // 上の帯：期の呼び方・級・ジム・序列が view のまま（序列の名前は config.gymRank）。戦績・王座までの距離と次の目標は帯の値
  // （ふだんは view。試合のある期の止まったリールでは beforeFight。T-423。bandSource）
  test('練習：上の帯が view のまま（戦績・距離・次の目標は帯の値。T-423。スピンの前の目標は view.goal。T-513）', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const v = data.view;
    const src = bandSource(data);
    const root = ctx.root;
    const want = [
      ['期の呼び方', '[data-term-label]', v.boxer.label, 'view'],
      ['級', '[data-class]', v.career.classLabel, 'view'],
      ['ジムの種類', '[data-gym-kind]', v.gym.label, 'view'],
      ['ジムの名前', '[data-gym-name]', v.gym.name, 'view'],
      ['距離の段階', '[data-distance]', src.progress.stage, src.name],
      ['次の目標', '[data-next-goal]', goalNameWant(data, src).value, goalNameWant(data, src).from],
    ];
    for (const [name, sel, value, from] of want) {
      const shown = text(q(root, sel));
      if (!value || shown !== value) return name + 'が「' + shown + '」（' + from + ' は ' + value + '）';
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
    const r = src.career.record;
    const rec = text(q(root, '[data-record]'));
    if (rec.indexOf(r.w + '勝' + r.l + '敗' + r.d + '分') !== 0) return '戦績が「' + rec + '」（' + src.name + ' は ' + r.w + '勝' + r.l + '敗' + r.d + '分）';
    return ok(v.boxer.label + '・' + v.career.classLabel + '・' + v.gym.name + '・' + rec + '・' + src.progress.stage + '（' + src.name + '）');
  });

  // リール7本：並びは config.reelRows（上段4本・下段3本）、能力名は view.abilities の label
  test('練習：リール7本が config.reelRows の並びで能力名つき', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const rows = qa(ctx.root, '[data-reels] .pr-reel-row');
    const want = Dopa.config.reelRows;
    if (rows.length !== want.length) return 'リールの段が ' + rows.length + '段';
    let count = 0;
    for (let i = 0; i < want.length; i++) {
      const reels = qa(rows[i], '.pr-reel');
      const keys = Array.prototype.map.call(reels, (n) => n.getAttribute('data-ability'));
      if (keys.join(',') !== want[i].join(',')) return (i + 1) + '段目が ' + keys.join(',') + '（config は ' + want[i].join(',') + '）';
      for (const n of reels) {
        const ab = data.view.abilities.filter((a) => a.key === n.getAttribute('data-ability'))[0];
        if (!ab || text(q(n, '.pr-reel-name')) !== ab.label) return 'リールの能力名が「' + text(q(n, '.pr-reel-name')) + '」';
      }
      count += reels.length;
    }
    if (count !== Dopa.config.abilityKeys.length) return 'リールが ' + count + '本';
    // 上段と下段の並び（上段が上）
    const top = rows[0].getBoundingClientRect();
    const bottom = rows[1].getBoundingClientRect();
    if (!(top.bottom <= bottom.top + 1)) return '上段が下段より上にありません';
    return ok(want.map((r) => r.length).join('・') + '本');
  });

  // 止まったリール：reelStopped の metric（指標名・計測・印）と伸び growth、役の格（data-tier）。止まっていなければ「？」
  test('練習：止まったリールが reelStopped のまま（指標名・計測・伸び・印・役の格）', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const evs = reelEvents(data);
    const keys = Object.keys(evs);
    const reels = qa(ctx.root, '[data-reels] .pr-reel');
    if (!keys.length) {
      for (const n of reels) {
        if (n.hasAttribute('data-tier') || q(n, '[data-metric]')) return 'スピンの前なのに止まったリールがあります';
      }
      return ok('スピンの前（止まっていない）');
    }
    const tiers = {};
    const fxStage = (q(ctx.root, '.pr[data-step]') || { getAttribute: () => null }).getAttribute('data-fx');
    let spinning = 0;
    for (const n of reels) {
      // 回っているリール（T-401。演出の途中だけ）：役の格・計測・伸び・印を出さない。数は演出の項目が見る
      if (n.hasAttribute('data-spin')) {
        if (!fxStage) return n.getAttribute('data-ability') + ' が回っているのに、演出の途中の目印（data-fx）がありません';
        if (n.hasAttribute('data-tier') || q(n, '[data-metric], [data-metric-label], [data-growth], [data-mark], [data-tier-label]')) return n.getAttribute('data-ability') + ' は回っているのに、役の格か計測が出ています';
        spinning++;
        continue;
      }
      const ev = evs[n.getAttribute('data-ability')];
      if (!ev) return n.getAttribute('data-ability') + ' の結果がありません';
      if (n.getAttribute('data-tier') !== ev.tier) return ev.ability + ' の役の格が ' + n.getAttribute('data-tier') + '（イベントは ' + ev.tier + '）';
      const m = ev.metric;
      if (text(q(n, '[data-metric-label]')) !== m.label) return ev.ability + ' の指標名が「' + text(q(n, '[data-metric-label]')) + '」';
      if (m.text !== null && text(q(n, '[data-metric]')) !== m.text) return ev.ability + ' の計測が「' + text(q(n, '[data-metric]')) + '」（' + m.text + '）';
      const g = text(q(n, '[data-growth]'));
      // 天井に着いていたリール（T-609。atCeiling）は「MAX」（目印 data-max。伸びは 0）
      const gWant = ev.atCeiling ? Dopa.config.ceilings.maxLabel : '+' + Number(Number(ev.growth).toFixed(1));
      if (g !== gWant || !!q(n, '[data-growth][data-max]') !== !!ev.atCeiling) return ev.ability + ' の伸びが「' + g + '」（growth は ' + ev.growth + '・atCeiling は ' + !!ev.atCeiling + '）';
      const mark = text(q(n, '[data-mark]'));
      if (mark !== (m.mark || '')) return ev.ability + ' の印が「' + mark + '」（' + m.mark + '）';
      tiers[ev.tier] = getComputedStyle(q(n, '.pr-reel-window')).backgroundColor + '/' + getComputedStyle(q(n, '.pr-reel-window')).borderTopColor;
    }
    // 役の格ごとに見た目（色）が違う
    const looks = Object.keys(tiers).map((k) => tiers[k]);
    if (new Set(looks).size !== looks.length) return '役の格の見た目が重なっています: ' + JSON.stringify(tiers);
    return ok(Object.keys(tiers).join(',') + (spinning ? '・回っている ' + spinning + '本' : ''));
  });

  // リールの絵柄（T-406）：止まったリールの全部に格の絵（data-reel-art）があり、窓の中に収まり、読み上げない。
  // 絵の印（見えているグローブの数・炎・星・光の筋・グローブの色）は役の格だけで決まり（同じ格なら同じ）、格が違えば違う。
  // 役の格のキーは config.reel.tiers のどれか
  function artVisible(node) {
    if (!node) return false;
    for (let n = node; n && n.nodeType === 1; n = n.parentNode) {
      if (getComputedStyle(n).display === 'none') return false;
      if (n.hasAttribute && n.hasAttribute('data-reel-art')) break;
    }
    const r = node.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }

  function artSignature(art) {
    const gloves = Array.prototype.filter.call(qa(art, '.pr-art-glove'), artVisible);
    const fill = gloves.length ? getComputedStyle(q(gloves[0], '.pr-art-mitt')).fill + '・' + getComputedStyle(q(gloves[0], '.pr-art-cuff')).fill : '-';
    const dashed = gloves.length ? getComputedStyle(q(gloves[0], '.pr-art-mitt')).strokeDasharray : '-';
    return [
      'グローブ' + gloves.length,
      '炎' + (artVisible(q(art, '[data-art-part="flames"]')) ? 1 : 0),
      '星' + Array.prototype.filter.call(qa(art, '[data-art-part="stars"] .pr-art-star'), artVisible).length,
      '光' + (getComputedStyle(art).backgroundImage !== 'none' ? 1 : 0),
      fill + (dashed && dashed !== 'none' ? '・点線' : ''),
    ].join('/');
  }

  test('練習：止まったリールの全部に役の格の絵があり、格が違えば絵の印が違う（T-406）', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const tierKeys = Dopa.config.reel.tiers.map((t) => t.key);
    const byTier = {};
    let count = 0;
    for (const n of qa(ctx.root, '[data-reels] .pr-reel')) {
      const art = q(n, '[data-reel-art]');
      if (!n.hasAttribute('data-tier')) {
        if (art) return n.getAttribute('data-ability') + ' は止まっていないのに絵があります';
        continue;
      }
      const tier = n.getAttribute('data-tier');
      if (tierKeys.indexOf(tier) < 0) return n.getAttribute('data-ability') + ' の役の格 ' + tier + ' が config.reel.tiers にありません';
      if (!art) return n.getAttribute('data-ability') + '（' + tier + '）に絵がありません';
      if (art.getAttribute('aria-hidden') !== 'true') return n.getAttribute('data-ability') + ' の絵が読み上げの対象です';
      const win = q(n, '.pr-reel-window').getBoundingClientRect();
      for (const part of qa(art, '[data-art-part]')) {
        if (!artVisible(part)) continue;
        const r = part.getBoundingClientRect();
        if (r.left < win.left - 0.5 || r.right > win.right + 0.5 || r.top < win.top - 0.5 || r.bottom > win.bottom + 0.5) return n.getAttribute('data-ability') + ' の絵（' + part.getAttribute('data-art-part') + '）が窓からはみ出しています';
      }
      const sig = artSignature(art);
      if (/^グローブ0\/炎0\/星0\/光0\//.test(sig)) return n.getAttribute('data-ability') + '（' + tier + '）の絵が見えていません';
      if (byTier[tier] && byTier[tier] !== sig) return tier + ' の絵が格の中でそろっていません（' + byTier[tier] + ' と ' + sig + '）';
      byTier[tier] = sig;
      count++;
    }
    if (!count) return ok('止まったリールなし');
    const sigs = Object.keys(byTier).map((k) => byTier[k]);
    if (new Set(sigs).size !== sigs.length) return '格の違うリールで絵の印が同じです: ' + JSON.stringify(byTier);
    return ok(count + '本・' + Object.keys(byTier).map((k) => k + '=' + byTier[k].split('/').slice(0, 4).join('')).join('、'));
  });

  // 伸びの行とグローブ（T-505。M4 からの見た目の仕上げの1）：特大以上の窓（config.reel.hugeTierFrom から上の格）で、
  // 伸びの行（data-growth と印）が、見えているグローブ（左右の列の1つずつ）に重ならない（0.5px までは重なりと数えない）
  test('練習：特大以上の窓で、伸びの行が左右のグローブにかからない（T-505）', function (ctx) {
    const tiers = Dopa.config.reel.tiers.map((t) => t.key);
    const from = tiers.indexOf(Dopa.config.reel.hugeTierFrom);
    if (from < 0) return 'config.reel.hugeTierFrom が config.reel.tiers にありません';
    const shown = [];
    for (const n of qa(ctx.root, '[data-reels] .pr-reel[data-tier]')) {
      const tier = n.getAttribute('data-tier');
      if (tiers.indexOf(tier) < from) continue;
      const growth = q(n, '.pr-growth');
      if (!growth) return n.getAttribute('data-ability') + '（' + tier + '）に伸びの行がありません';
      const g = growth.getBoundingClientRect();
      let gloves = 0;
      let gap = Infinity;
      for (const glove of qa(n, '[data-reel-art] .pr-art-glove')) {
        if (!artVisible(glove)) continue;
        gloves++;
        const b = glove.getBoundingClientRect();
        const ix = Math.min(b.right, g.right) - Math.max(b.left, g.left);
        const iy = Math.min(b.bottom, g.bottom) - Math.max(b.top, g.top);
        if (ix > 0.5 && iy > 0.5) {
          return n.getAttribute('data-ability') + '（' + tier + '）の伸びの行「' + text(growth) + '」がグローブ（' + glove.getAttribute('data-art-glove') + '）に ' + ix.toFixed(1) + 'px かかっています';
        }
        if (iy > 0.5) gap = Math.min(gap, -ix);
      }
      if (!gloves) return n.getAttribute('data-ability') + '（' + tier + '）のグローブが見えていません';
      shown.push(tier + '「' + text(growth) + '」' + (gap === Infinity ? '' : 'すき間' + gap.toFixed(1) + 'px'));
    }
    return ok(shown.length ? shown.join('、') : '特大以上の窓なし');
  });

  // 見本 practice:dopa（T-505。D-133 (5)）：ドパ級（config.reel.tiers のいちばん上の格）の窓があり、その窓の絵
  // （グローブ・炎・上の角の星）と伸びの行（reelStopped の growth と印）が見えている
  test('練習：見本 dopa はドパ級の窓の絵と伸びの行が見える（T-505）', function (ctx) {
    if (!ctx.params || ctx.params.preset !== 'dopa') return ok('見本 dopa ではない');
    const data = dataOf();
    if (!data) return NO_STATE;
    const top = Dopa.config.reel.tiers[Dopa.config.reel.tiers.length - 1].key;
    const evs = reelEvents(data);
    const want = Object.keys(evs).filter((k) => evs[k].tier === top);
    if (!want.length) return 'イベントにドパ級のリールがありません';
    const shown = [];
    for (const key of want) {
      const n = q(ctx.root, '[data-reels] .pr-reel[data-ability="' + key + '"]');
      if (!n || n.getAttribute('data-tier') !== top) return key + ' がドパ級の窓になっていません';
      const art = q(n, '[data-reel-art]');
      if (!art) return key + ' に絵がありません';
      const gloves = Array.prototype.filter.call(qa(art, '.pr-art-glove'), artVisible).length;
      const stars = Array.prototype.filter.call(qa(art, '[data-art-part="stars"] .pr-art-star'), artVisible).length;
      if (!gloves || !stars || !artVisible(q(art, '[data-art-part="flames"]'))) return key + ' のドパ級の絵（グローブ ' + gloves + '・星 ' + stars + '・炎）が見えていません';
      const growth = q(n, '.pr-growth');
      const r = growth ? growth.getBoundingClientRect() : null;
      if (!r || r.width < 1 || r.height < 1) return key + ' の伸びの行が見えていません';
      const line = (evs[key].atCeiling ? Dopa.config.ceilings.maxLabel : '+' + String(Number(Number(evs[key].growth).toFixed(1)))) + (evs[key].metric && evs[key].metric.mark ? evs[key].metric.mark : '');
      if (text(growth).replace(/\s/g, '') !== line) return key + ' の伸びの行が「' + text(growth) + '」（イベントは「' + line + '」）';
      shown.push(key + '「' + text(growth) + '」グローブ' + gloves + '・星' + stars);
    }
    return ok(shown.join('、'));
  });

  // 指標名の折れ（T-406。持ち越しの2）：指標名（data-metric-label）は語のまとまりの箱（data-phrase）に分かれ、箱をつなぐと
  // 指標名のまま。どの箱も1行に収まり（語の途中で折れない）、欄の高さからはみ出さない（2行まで）
  function lineCount(node) {
    const range = document.createRange();
    range.selectNodeContents(node);
    const tops = [];
    for (const r of range.getClientRects()) {
      if (r.width < 0.5) continue;
      if (!tops.some((t) => Math.abs(t - r.top) < 2)) tops.push(r.top);
    }
    return tops.length;
  }

  test('練習：指標名が語の途中で折れない（T-406）', function (ctx) {
    const labels = qa(ctx.root, '[data-reels] [data-metric-label]');
    if (!labels.length) return ok('指標名なし');
    const shown = [];
    for (const label of labels) {
      const name = text(label);
      const phrases = qa(label, '[data-phrase]');
      if (!phrases.length) return '指標名「' + name + '」が語のまとまりに分かれていません';
      const joined = Array.prototype.map.call(phrases, (p) => p.textContent).join('');
      if (joined !== label.textContent) return '指標名「' + name + '」の語のまとまりをつなぐと「' + joined + '」';
      for (const p of phrases) {
        if (lineCount(p) !== 1) return '指標名「' + name + '」が語の途中（「' + p.textContent + '」）で折れています';
      }
      if (label.scrollHeight > label.clientHeight + 1) return '指標名「' + name + '」が欄の高さからはみ出しています（' + label.scrollHeight + 'px／' + label.clientHeight + 'px）';
      shown.push(Array.prototype.map.call(phrases, (p) => p.textContent).join('|'));
    }
    return ok(shown.join('、'));
  });

  // 伸び×：growthDetail の parts.total（スピンの前は「×—」）
  test('練習：伸び× が growthDetail の合計', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const shown = text(q(ctx.root, '[data-boost-total]'));
    const d = detailOf(data);
    if (!d) return shown === '×—' || '内訳がないのに「' + shown + '」';
    const want = '×' + Number(Number(d.parts.total).toFixed(2));
    if (shown !== want) return '伸び×が「' + shown + '」（parts.total は ' + d.parts.total + '）';
    return ok('伸び' + shown);
  });

  // 能力一覧：7能力の数値・ランク・前の期からの差が view.abilities のまま
  test('練習：能力一覧が view.abilities のまま', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const items = qa(ctx.root, '[data-abilities] .pr-ab');
    if (items.length !== data.view.abilities.length) return '能力一覧が ' + items.length + '行';
    for (const n of items) {
      const ab = data.view.abilities.filter((a) => a.key === n.getAttribute('data-ability'))[0];
      if (!ab) return '知らない能力 ' + n.getAttribute('data-ability');
      if (text(q(n, '.pr-ab-name')) !== ab.label) return ab.key + ' の名前';
      if (text(q(n, '[data-value]')) !== String(ab.value)) return ab.label + ' の数値が「' + text(q(n, '[data-value]')) + '」（' + ab.value + '）';
      if (text(q(n, '[data-rank-letter]')) !== ab.rank) return ab.label + ' のランクが「' + text(q(n, '[data-rank-letter]')) + '」';
      const d = q(n, '[data-delta]');
      if (Number(d.getAttribute('data-delta')) !== ab.delta) return ab.label + ' の差の目印が ' + d.getAttribute('data-delta') + '（' + ab.delta + '）';
      // 下がった能力（劣化）は DOWN の印（T-209）
      const want = ab.delta > 0 ? '+' + ab.delta : ab.delta < 0 ? 'DOWN' : '';
      if (text(d) !== want) return ab.label + ' の差が「' + text(d) + '」（' + ab.delta + '）';
    }
    return ok(data.view.abilities.map((a) => a.value + a.rank).join(' '));
  });

  // 主ボタン「スピン」がいちばん下。スピンの前・あとのどちらでも1つ
  test('練習：スピンが主ボタンでいちばん下', function (ctx) {
    const primary = ui.primaryOne(ctx.root);
    if (typeof primary === 'string') return primary;
    if (text(primary[0]) !== 'スピン' || primary[0].getAttribute('data-action') !== 'spin') return '主ボタンが「' + text(primary[0]) + '」';
    const below = ui.belowProblem(ctx.root, primary[0], 'スピン');
    if (below) return below;
    return true;
  });

  // ?screen= で直接開いた画面（と見本）は、タップなしで進まない（K3）。止まったリールの見本も止まったまま
  test('練習：直接開いたときは自動で進まない（K3）', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const step = q(ctx.root, '[data-step]');
    if (!step) return 'data-step がありません';
    const stopped = !!(data.draft && data.draft.stopped);
    if (step.getAttribute('data-step') !== (stopped ? 'stopped' : 'ready')) return 'data-step が ' + step.getAttribute('data-step');
    if (!ctx.params || ctx.params.screen !== 'practice') return ok('進行で来た画面（直接開いていない）');
    if (ui.game.live(data)) return '直接開いたのに、進行が描いた data になっています';
    if (q(ctx.root, '[data-auto]')) return '直接開いたのに、自動で進む印があります';
    return ok((stopped ? '止まったリール' : 'スピンの前') + '・待ち時間 ' + ui.timing.wait('practice') + 'ms（進行で来たときだけ）');
  });

  // 押しっぱなし（T-404。docs/api.md 9節「押しっぱなし」）：「スピン」を押し続けても長押しのメニュー・文字の選択・画面の動き
  // （スクロール・拡大）が起きない形（touch-action: none・user-select: none）。?screen= で直接開いた見本では押しっぱなしにならない（K3）
  test('練習：スピンを押し続けられる（長押しのメニュー・文字の選択が出ない。T-404）', function (ctx) {
    const spin = q(ctx.root, '[data-primary][data-action="spin"]');
    if (!spin) return '「スピン」がありません';
    const cs = global.getComputedStyle(spin);
    if (cs.touchAction !== 'none') return 'touch-action が ' + cs.touchAction;
    const select = cs.userSelect || cs.webkitUserSelect;
    if (select !== 'none') return 'user-select が ' + select;
    if (typeof ui.game.holding !== 'function') return 'game.holding がありません';
    if (ctx.params && ctx.params.screen === 'practice' && ui.game.holding()) return '直接開いたのに押しっぱなしになっています';
    // 止まったリールの長さに半分をかけるのは、続けて回した期（draft.auto）で押しっぱなしのときだけ（D-118）。見本は draft.auto を持たない
    if (typeof ui.game.reelHold !== 'function') return 'game.reelHold がありません';
    const data = dataOf();
    if (data && data.draft && data.draft.auto && ctx.params && ctx.params.screen === 'practice') return '見本が続けて回した期（draft.auto）になっています';
    if (ctx.params && ctx.params.screen === 'practice' && ui.game.reelHold(data)) return '直接開いたのに止まったリールに半分をかけます';
    return ok('touch-action none・user-select none・押しっぱなしの倍率 ' + ui.timing.HOLD_RATE + '（' + ui.timing.holdNames().join('・') + '）');
  });

  // ---- T-209 ----

  // 帯の状態：KO・ランカーの順位・連勝・王座名（階級名つき）と通算の防衛の回数が帯の値（ふだんは view。試合のある期の止まったリールでは
  // beforeFight。T-423）のまま、王座名の前の階級名と年齢の印は view のまま。ないものは出ていない
  test('練習：帯の状態（KO・順位・連勝・王座・防衛・年齢の印）が帯の値のまま（T-423）', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const v = data.view;
    const src = bandSource(data);
    const c = src.career;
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
      if (!n || text(n) !== value) return sel + ' が「' + text(n) + '」（' + src.name + ' からは ' + value + '）';
      if (!n.closest('[data-band]')) return sel + ' が帯の外にあります';
      shown.push(value);
    }
    // 王座名は階級名つき
    if (c.title && (!v.boxer.weightClassLabel || text(q(root, '[data-title-name]')).indexOf(v.boxer.weightClassLabel) !== 0)) return '王座名に階級名がありません';
    // 王座の札のキーと防衛の回数の目印も帯の値
    const titleEl = q(root, '[data-title]');
    if (c.title && (!titleEl || titleEl.getAttribute('data-title') !== c.title)) return '王座の札のキーが ' + (titleEl && titleEl.getAttribute('data-title')) + '（' + src.name + ' は ' + c.title + '）';
    const defEl = q(root, '[data-defenses]');
    if (c.title && (!defEl || defEl.getAttribute('data-defenses') !== String(c.defenses))) return '防衛の回数の目印が ' + (defEl && defEl.getAttribute('data-defenses')) + '（' + src.name + ' は ' + c.defenses + '）';
    if (!c.title && titleEl) return '王座の札が出ています（' + src.name + ' は王座なし）';
    return ok((shown.join('・') || '帯の状態なし') + '（' + src.name + '）');
  });

  // 1戦以上して負けのない選手は、帯の色が変わる（企画書8節）。戦績は帯の値（試合のある期の止まったリールでは beforeFight。T-423）
  test('練習：無敗の選手は帯の色が変わる（戦績は帯の値。T-423）', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const r = bandSource(data).career.record;
    const want = r.w + r.l + r.d > 0 && r.l === 0;
    const bandEl = q(ctx.root, '[data-band]');
    if (!bandEl) return '帯がありません';
    if (bandEl.hasAttribute('data-undefeated') !== want) return '無敗の目印が ' + bandEl.hasAttribute('data-undefeated') + '（戦績 ' + r.w + '勝' + r.l + '敗' + r.d + '分）';
    if (!want) return ok('無敗ではない（' + r.w + '勝' + r.l + '敗' + r.d + '分）');
    // 無敗の見た目を外したときと色が違う（いったん外して比べ、すぐ戻す）。
    // 比べるあいだだけ色の移り変わり（transition）を止める。動きを減らす設定（base.css）が transition-duration を
    // 0.001ms に縮めていたころは、transition-property が既定の all のままなので、WebKit では札を外した瞬間に色の移り変わりが
    // 始まり、同じ処理の中で読むと変わる前の色が返った（回23 の差し戻し）。M5 の回14 で base.css を 0s にしたが、
    // 端末やほかの設定の移り変わりに左右されないよう、止めて読むのは残す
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
    return ok(r.w + '勝' + r.l + '敗' + r.d + '分・' + on);
  });

  // ---- T-423 ----

  // 試合のある期の止まったリール（draft.stopped で、その期の fightResult に beforeFight〔E35〕がある）は、帯に data-band-before が立ち、
  // 戦績・KO・順位の札・連勝・距離の段階・次の目標・王座の札・無敗の目印が beforeFight から作ったものと同じ。
  // それ以外（スピンの前・試合のない期・アマの大会の期）は data-band-before がなく、同じ項目が view と同じ。
  // 見本（直接開いたもの）で試合前の値を出すものは、試合の前と後で戦績が違う（基準画像で試合前の値と見分けられる）
  test('練習：試合のある期の止まったリールは、帯が試合前の値（data-band-before。T-423）', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const src = bandSource(data);
    const bands = qa(ctx.root, '[data-band]');
    if (bands.length !== 1) return '帯が ' + bands.length + '本';
    const node = bands[0];
    if (node.hasAttribute('data-band-before') !== src.before) return '試合前の目印 data-band-before が ' + node.hasAttribute('data-band-before') + '（' + src.before + ' のはず）';
    const marked = qa(ctx.root, '[data-band-before]');
    if (marked.length !== (src.before ? 1 : 0)) return 'data-band-before が ' + marked.length + ' か所';
    const c = src.career;
    const p = src.progress;
    const r = c.record;
    const recWant = r.w + '勝' + r.l + '敗' + r.d + '分';
    const rec = text(q(node, '[data-record]'));
    if (rec !== recWant) return '戦績が「' + rec + '」（' + src.name + ' は ' + recWant + '）';
    // [項目, 目印, 出るはずか, 出るはずの文字, 出るはずの目印の値（null なら値を見ない）]
    const want = [
      ['KO の数', '[data-ko]', r.w > 0, `うち${r.ko}KO`, null],
      ['順位の札', '[data-ranking]', !!(c.ranked && !c.title && c.ranking > 0), c.ranking + '位', String(c.ranking)],
      ['連勝', '[data-streak]', c.streak > 1, c.streak + '連勝', String(c.streak)],
      ['距離の段階', '[data-distance]', true, p.stage, null],
      ['次の目標', '[data-next-goal]', true, goalNameWant(data, src).value, null],
      ['王座の札', '[data-title]', !!c.title, null, c.title],
      ['通算防衛', '[data-defenses]', !!c.title, '通算防衛' + c.defenses + '回', String(c.defenses)],
    ];
    for (const [name, sel, on, value, attr] of want) {
      const n = q(node, sel);
      if (!on) {
        if (n) return name + 'が出ています（「' + text(n) + '」。' + src.name + ' にはない）';
        continue;
      }
      if (!n) return name + 'がありません（' + src.name + ' にはある）';
      if (value !== null && text(n) !== value) return name + 'が「' + text(n) + '」（' + src.name + ' は ' + value + '）';
      const key = sel.slice(1, -1);
      if (attr !== null && n.getAttribute(key) !== attr) return name + 'の ' + key + ' が ' + n.getAttribute(key) + '（' + src.name + ' は ' + attr + '）';
    }
    if (c.title) {
      const tn = text(q(node, '[data-title-name]'));
      const v = data.view;
      const tWant = [v.boxer.weightClassLabel, c.titleLabel].filter(Boolean).join(' ');
      if (tn !== tWant) return '王座名が「' + tn + '」（階級名は view、王座名は ' + src.name + ' で ' + tWant + '）';
    }
    const undef = r.w + r.l + r.d > 0 && r.l === 0;
    if (node.hasAttribute('data-undefeated') !== undef) return '無敗の目印が ' + node.hasAttribute('data-undefeated') + '（' + src.name + ' の戦績 ' + recWant + '）';
    if (!src.before) return ok('帯は view（' + recWant + '）');
    const vr = data.view.career.record;
    const after = vr.w + '勝' + vr.l + '敗' + vr.d + '分';
    if (!ui.game.live(data) && after === recWant) return '見本の元の期の試合の前と後で戦績が同じです（試合前の値と見分けられません）';
    return ok('試合前（beforeFight）' + recWant + '・' + p.stage + (undef ? '・無敗' : '') + '（試合のあとは ' + after + '）');
  });

  // 下がった能力（delta が負）に DOWN の印。下がっていない能力にはない
  test('練習：下がった能力に DOWN の印', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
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
    return ok(down.length ? 'DOWN：' + down.join('・') : '下がった能力なし');
  });

  // 怪我の知らせ：view.condition.injury の重さの言い方と、今期の練習の倍率。怪我がなければ知らせはない
  test('練習：怪我の知らせが view.condition.injury のまま', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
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
    return ok(text(n));
  });

  // 「自分でやめる」：actions に quit があり、止まったリールを見せていないときだけ。上の段（帯の中）で2回押し、主ボタンではない
  test('練習：自分でやめるは quit があるときだけ、上の段で2回押し', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const stopped = !!(data.draft && data.draft.stopped);
    const can = (data.actions || []).some((a) => a.type === 'quit');
    const btn = q(ctx.root, '[data-action="quit"]');
    if (!can || stopped) return !btn || '出せないのに「' + text(btn) + '」があります（quit ' + can + '・止まったリール ' + stopped + '）';
    if (!btn) return 'quit があるのに「自分でやめる」がありません';
    if (!btn.hasAttribute('data-confirm')) return '2回押し（data-confirm）になっていません';
    if (btn.hasAttribute('data-primary')) return '主ボタンになっています';
    if (!btn.closest('[data-top-actions]') || !btn.closest('[data-band]')) return '上の段（帯の1行目）にありません';
    const armed = btn.hasAttribute('data-armed');
    // 言い方の出し分け（T-523）：quit を試しにかけた先の引退の形（game.preview の view.ending）が勇退なら勇退の言い方
    const want = quitTexts(data);
    if (!want) return 'quit を試しにかけられません（game.preview が null）';
    if (text(btn) !== (armed ? want.texts[1] : want.texts[0])) return '文字が「' + text(btn) + '」（試しにかけた先は ' + want.ending + '。「' + want.texts[armed ? 1 : 0] + '」のはず）';
    if (btn.getAttribute('data-quit-ending') !== want.ending) return '目印 data-quit-ending が「' + btn.getAttribute('data-quit-ending') + '」（試しにかけた先は ' + want.ending + '）';
    const spin = q(ctx.root, '[data-primary]').getBoundingClientRect();
    if (!(btn.getBoundingClientRect().bottom < spin.top)) return 'スピンより上にありません';
    return ok(text(btn) + '（' + want.ending + '）' + (armed ? '（構えている）' : ''));
  });

  // T-523：「自分でやめる」を試しにかけた先の引退の形と、出すべき言い方（構える前・構えたあと）。勇退の条件は判定し直さず、
  // game.preview の view.ending を見るだけ（画面と同じ作り。K5）。勇退の名前は config.career.endings の honorable の label
  function quitTexts(data) {
    const quit = (data.actions || []).filter((a) => a.type === 'quit')[0];
    const after = quit && ui.game.preview(data, quit);
    if (!after) return null;
    const ending = after.ending || '';
    const honor = ending === 'honorable' ? (Dopa.config.career.endings || []).filter((e) => e.key === 'honorable')[0] : null;
    return { ending: ending, texts: honor ? [honor.label + 'する', '本当に' + honor.label] : ['自分でやめる', '本当にやめる'] };
  }
  // 「自分でやめる」が勇退になる見本（T-523。T-522 のあとの王者〔crowded〕と、王座を失った元王者〔crowded-pinch〕。
  // practice:decline も勇退になるが、止まったリールの見本なのでボタンを出さない）
  const HONOR_QUIT_PRESETS = ['crowded', 'crowded-pinch'];

  // T-523：構える（1回押す）と文字が替わり、幅と高さは変わらない。勇退の言い方のときも、幅と高さは今の「自分でやめる」のボタンと同じ。
  // 見たあとは押す前に戻す（構えの印・文字・寸法の目印）。もう構えてあるボタンは押すと先へ進むので押さない
  test('練習：自分でやめるは構えても幅と高さが変わらず、勇退の言い方でも今のボタンと同じ大きさ', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const btn = q(ctx.root, '[data-action="quit"]');
    const preset = document.documentElement.getAttribute('data-preset') || '';
    if (!btn) return HONOR_QUIT_PRESETS.indexOf(preset) >= 0 ? '勇退になる見本 practice:' + preset + ' に「自分でやめる」がありません' : ok('「自分でやめる」なし');
    const want = quitTexts(data);
    if (!want) return 'quit を試しにかけられません（game.preview が null）';
    if (HONOR_QUIT_PRESETS.indexOf(preset) >= 0 && want.ending !== 'honorable') return '見本 practice:' + preset + ' で、自分でやめた先が勇退ではありません（' + want.ending + '）';
    if (btn.hasAttribute('data-armed')) return ok('構えている（押さない）');
    const label = q(btn, '.pr-quit-label');
    const before = btn.getBoundingClientRect();
    // 今の「自分でやめる」のボタンの大きさ（同じ所に、ふつうの言い方の写しを見えないように置いて測る）
    const ghost = btn.cloneNode(true);
    ghost.classList.remove('pr-quit-fit');
    ghost.removeAttribute('data-action');
    ghost.setAttribute('aria-hidden', 'true');
    q(ghost, '.pr-quit-label').textContent = '自分でやめる';
    ghost.style.position = 'absolute';
    ghost.style.visibility = 'hidden';
    btn.parentNode.appendChild(ghost);
    const plain = ghost.getBoundingClientRect();
    ghost.remove();
    const keep = { text: label.textContent, armedText: label.hasAttribute('data-armed-text'), fitB: btn.getAttribute('data-fit-b') };
    btn.click();
    const armed = btn.hasAttribute('data-armed');
    const after = btn.getBoundingClientRect();
    const armedText = text(btn);
    btn.removeAttribute('data-armed');
    label.textContent = keep.text;
    if (!keep.armedText) label.removeAttribute('data-armed-text');
    if (keep.fitB === null) btn.removeAttribute('data-fit-b');
    else btn.setAttribute('data-fit-b', keep.fitB);
    if (!armed) return '1回押しても構えません';
    if (armedText !== want.texts[1]) return '構えたときの文字が「' + armedText + '」（「' + want.texts[1] + '」のはず）';
    const size = (r) => r.width.toFixed(1) + '×' + r.height.toFixed(1);
    if (Math.abs(after.width - before.width) > 0.5 || Math.abs(after.height - before.height) > 0.5) return '構えると大きさが ' + size(before) + ' → ' + size(after) + 'px';
    if (Math.abs(before.width - plain.width) > 0.5 || Math.abs(before.height - plain.height) > 0.5) return '大きさが ' + size(before) + 'px（今の「自分でやめる」は ' + size(plain) + 'px）';
    return ok(want.texts[0] + '→' + armedText + '・' + size(before) + 'px');
  });

  // 「自分でやめる」が帯のほかの要素（2行目の序列の札など）に重ならず、帯からはみ出さない。タップ領域は 44px 以上（K6・U6）
  test('練習：自分でやめるが帯のほかの要素と重ならない', function (ctx) {
    const btn = q(ctx.root, '[data-action="quit"]');
    if (!btn) return ok('「自分でやめる」なし');
    const bandEl = btn.closest('[data-band]');
    if (!bandEl) return '帯の中にありません';
    const b = btn.getBoundingClientRect();
    const tapMin = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--tap-min')) || 44;
    if (b.width < tapMin - 0.5 || b.height < tapMin - 0.5) return 'タップ領域が ' + b.width.toFixed(1) + '×' + b.height.toFixed(1) + 'px';
    const box = bandEl.getBoundingClientRect();
    if (b.top < box.top - 0.5 || b.bottom > box.bottom + 0.5 || b.left < box.left - 0.5 || b.right > box.right + 0.5) return '帯からはみ出しています';
    let gap = Infinity;
    for (const n of qa(bandEl, '*')) {
      if (n === btn || btn.contains(n) || n.contains(btn)) continue;
      const r = n.getBoundingClientRect();
      if (!(r.width > 0 && r.height > 0)) continue;
      const w = Math.min(b.right, r.right) - Math.max(b.left, r.left);
      const h = Math.min(b.bottom, r.bottom) - Math.max(b.top, r.top);
      if (w > 0 && h > 0) return '「' + text(n).slice(0, 12) + '」に重なっています（横 ' + w.toFixed(1) + 'px・縦 ' + h.toFixed(1) + 'px）';
      if (w > 0) gap = Math.min(gap, -h);
    }
    return ok(b.width.toFixed(0) + '×' + b.height.toFixed(0) + 'px' + (gap < Infinity ? '・下の要素まで ' + gap.toFixed(1) + 'px' : ''));
  });
  // ---- T-210 ----

  const times = (rate) => '×' + Number(Number(rate).toFixed(2));
  const eventOf = (data, type) => (data.events || []).filter((ev) => ev.type === type)[0] || null;
  const shownBox = (n) => {
    if (!n) return null;
    const r = n.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && getComputedStyle(n).visibility !== 'hidden' ? r : null;
  };
  const crosses = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5;

  // 計測のない期（metric.text が null）：計測の数字を出さず、metric.label（config の「自主練」）と役の格の名前（metric.tierLabel。
  // config.reel.tiers の label）と印。計測のある期のリールには役の格の名前を出さない（企画書 V6）
  test('練習：計測のない期は「自主練」と役の格の名前（V6）', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const evs = reelEvents(data);
    let none = 0;
    for (const key of Object.keys(evs)) {
      const ev = evs[key];
      const n = q(ctx.root, '[data-reels] .pr-reel[data-ability="' + key + '"]');
      if (!n) return key + ' のリールがありません';
      if (n.hasAttribute('data-spin')) continue; // 回っているリール（T-401。演出の途中）はまだ何も出さない
      const m = ev.metric;
      if (m.text !== null) {
        if (n.hasAttribute('data-no-metric') || q(n, '[data-tier-label]')) return key + '：計測のある期に役の格の名前が出ています';
        continue;
      }
      none++;
      const tier = Dopa.config.reel.tiers.filter((t) => t.key === ev.tier)[0];
      if (!n.hasAttribute('data-no-metric')) return key + '：計測のない期の目印（data-no-metric）がありません';
      if (q(n, '[data-metric]')) return key + '：計測のない期に計測の数字の欄があります';
      if (text(q(n, '[data-metric-label]')) !== Dopa.config.reelMetrics.noMetricLabel) return key + '：指標名の欄が「' + text(q(n, '[data-metric-label]')) + '」（config は ' + Dopa.config.reelMetrics.noMetricLabel + '）';
      if (!tier || text(q(n, '[data-tier-label]')) !== m.tierLabel || m.tierLabel !== tier.label) return key + '：役の格の名前が「' + text(q(n, '[data-tier-label]')) + '」（' + ev.tier + '）';
      if (!shownBox(q(n, '[data-tier-label]'))) return key + '：役の格の名前が見えていません';
    }
    return ok(none ? '計測のない期 ' + none + '本' : '計測のない期のリールなし');
  });

  // ドパゾーン中（view.zone.active）：「ドパゾーン」の札が見えていて、リールのまわりの見た目が変わる。ゾーンでなければどちらもない
  test('練習：ドパゾーン中は札とリールの見た目で知らせる', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const zone = data.view.zone || {};
    const badge = q(ctx.root, '[data-reels] [data-zone]');
    const reelsEl = q(ctx.root, '[data-reels]');
    const look = getComputedStyle(reelsEl).boxShadow;
    if (!zone.active) {
      if (badge) return 'ゾーンでないのに札「' + text(badge) + '」があります';
      if (look && look !== 'none') return 'ゾーンでないのにリールのまわりが光っています';
      return ok('ゾーンではない');
    }
    const zoneWord = (Dopa.config.growthExtras.filter((x) => x.key === 'zone')[0] || {}).label;
    if (!zoneWord) return 'config.growthExtras に zone の行がありません';
    if (!badge || text(badge) !== zoneWord) return 'ゾーン中なのに「' + zoneWord + '」の札がありません';
    if (badge.getAttribute('data-zone') !== String(zone.terms)) return '札の期数が ' + badge.getAttribute('data-zone') + '（view は ' + zone.terms + '）';
    const b = shownBox(badge);
    if (!b) return '札が見えていません';
    // 札は「伸び×」の上の空きにあり、リールの窓や「伸び×」に重ならない
    for (const n of qa(ctx.root, '[data-reels] .pr-reel-window, [data-reels] [data-boost], [data-reels] .pr-reel-name')) {
      const r = shownBox(n);
      if (r && crosses(b, r)) return '札が「' + text(n).slice(0, 10) + '」に重なっています';
    }
    if (!look || look === 'none') return 'ゾーン中なのにリールのまわりの見た目が変わっていません';
    return ok('ドパゾーン ' + zone.terms + '期目');
  });

  // 伸びの内訳：growthDetail の parts のうち 1.0 でないもの（行の名前と並びは config.growthParts。T-223）と合計。
  // 成長型が判明する前は成長型の行を「？」
  test('練習：伸びの内訳が growthDetail のまま（1.0 でない倍率と合計。成長型が判明する前は「？」）', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const d = detailOf(data);
    const boost = q(ctx.root, '[data-boost]');
    const panel = q(ctx.root, '[data-detail]');
    if (!d) {
      if (panel) return '内訳がないのに内訳の欄があります';
      if (boost && boost.tagName === 'BUTTON') return '内訳がないのに「伸び×」が押せます';
      return ok('スピンの前（内訳なし）');
    }
    if (!boost || boost.tagName !== 'BUTTON' || boost.getAttribute('data-action') !== 'detail') return '「伸び×」が押せるボタンになっていません';
    if (!panel) return '内訳の欄がありません';
    const parts = d.parts;
    const hidden = !data.view.boxer.growthType;
    const defs = Dopa.config.growthParts || [];
    const names = {};
    for (const def of defs) names[def.key] = def.label;
    // parts のキー（total を除く）は、どれも config.growthParts にある（名前のない倍率を黙って落とさない）
    const unnamed = Object.keys(parts).filter((k) => k !== 'total' && !names[k]);
    if (unnamed.length) return 'config.growthParts に名前のない倍率があります：' + unnamed.join(',');
    const want = defs.map((def) => def.key).filter((k) => typeof parts[k] === 'number' && (parts[k] !== 1 || (k === 'growthType' && hidden)));
    const rows = qa(panel, '[data-part]');
    const got = Array.prototype.map.call(rows, (n) => n.getAttribute('data-part'));
    if (got.join(',') !== want.join(',')) return '内訳の行が ' + got.join(',') + '（1.0 でないものは ' + want.join(',') + '）';
    for (const n of rows) {
      const key = n.getAttribute('data-part');
      const rate = text(q(n, '[data-part-rate]'));
      if (text(q(n, '.pr-part-name')) !== names[key]) return key + ' の行の名前が「' + text(q(n, '.pr-part-name')) + '」（config.growthParts は ' + names[key] + '）';
      if (key === 'growthType' && hidden) {
        if (rate !== '？' || text(n).indexOf('×') >= 0) return '成長型が判明する前なのに、成長型の行が「' + text(n) + '」';
        if (q(n, '[data-part-note]')) return '成長型が判明する前なのに、成長型の名前が出ています';
        continue;
      }
      if (rate !== times(parts[key])) return key + ' の倍率が「' + rate + '」（parts は ' + parts[key] + '）';
      if (key === 'growthType' && text(q(n, '[data-part-note]')) !== data.view.boxer.growthTypeLabel) return '成長型の名前が「' + text(q(n, '[data-part-note]')) + '」';
    }
    const total = text(q(panel, '[data-part-total]'));
    if (total.indexOf(times(parts.total)) < 0) return '合計が「' + total + '」（parts.total は ' + parts.total + '）';
    const open = !panel.hasAttribute('hidden');
    if (boost.getAttribute('aria-expanded') !== String(open)) return '「伸び×」の aria-expanded が ' + boost.getAttribute('aria-expanded') + '（開いている: ' + open + '）';
    if (!open) return shownBox(panel) ? '閉じているのに内訳が見えています' : ok('閉じている（' + want.length + '行と合計）');
    // 開いているとき：閉じるボタン（44px 以上）、内訳は表示領域の中で、「伸び×」とスピンを隠さない
    const p = shownBox(panel);
    if (!p) return '開いているのに内訳が見えていません';
    const close = q(panel, '[data-action="close-detail"]');
    const c = shownBox(close);
    const tapMin = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--tap-min')) || 44;
    if (!c || c.width < tapMin - 0.5 || c.height < tapMin - 0.5) return '閉じるボタンがないか小さい';
    if (p.top < ui.area().top - 0.5 || p.bottom > ui.area().bottom + 0.5) return '内訳が表示領域の外にはみ出しています';
    if (crosses(p, boost.getBoundingClientRect())) return '内訳が「伸び×」に重なっています';
    if (crosses(p, q(ctx.root, '[data-primary]').getBoundingClientRect())) return '内訳がスピンに重なっています';
    for (const n of rows) {
      const r = shownBox(n);
      if (!r || r.bottom > p.bottom + 0.5) return '内訳の行が欄の外に出ています（' + n.getAttribute('data-part') + '）';
    }
    return ok(Array.prototype.map.call(rows, text).join('・') + '・' + total);
  });

  // 【動き】「伸び×」を押すと開き、もう一度押すと閉じる。開いて「閉じる」でも閉じる。画面は移らない。終わったら元の状態に戻す
  test('練習：伸びの内訳は「伸び×」で開き、もう一度押すか閉じるで閉じる', function (ctx) {
    const boost = q(ctx.root, 'button[data-boost]');
    const panel = q(ctx.root, '[data-detail]');
    if (!boost) return panel ? '内訳の欄があるのに「伸び×」が押せません' : ok('内訳なし（スピンの前）');
    if (!panel) return '内訳の欄がありません';
    const isOpen = () => !panel.hasAttribute('hidden') && !!shownBox(panel);
    const wrap = q(ctx.root, '[data-step]');
    const first = isOpen();
    const log = [];
    // 開け閉めを繰り返しても、開いた形・閉じた形がそれぞれ同じ（T-701）。閉じたら、開いているあいだだけの2段の行は残らない
    const form = () => [wrap, q(wrap, '[data-abilities]')].map((n) => ['omit', 'fit', 'detail-form', 'ab-wide', 'head-cut'].map((k) => n.getAttribute('data-' + k)).join()).join();
    const fail = (why) => {
      if (isOpen() !== first) boost.click();
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      return why;
    };
    if (first) {
      boost.click();
      if (isOpen()) return fail('開いているときに「伸び×」を押しても閉じません');
      log.push('閉じた');
    }
    boost.click();
    if (!isOpen() || boost.getAttribute('aria-expanded') !== 'true' || !wrap.hasAttribute('data-detail-open')) return fail('「伸び×」を押しても開きません');
    log.push('開いた');
    const openForm = form();
    boost.click();
    if (isOpen() || boost.getAttribute('aria-expanded') !== 'false' || wrap.hasAttribute('data-detail-open')) return fail('もう一度押しても閉じません');
    log.push('閉じた');
    const closedForm = form();
    if (q(wrap, '[data-ab-wide="open"]')) return fail('閉じても開いているときの2段の行が残っています');
    boost.click();
    if (form() !== openForm) return fail('開き直すと形が変わります：' + openForm + ' → ' + form());
    q(panel, '[data-action="close-detail"]').click();
    if (isOpen()) return fail('「閉じる」で閉じません');
    if (form() !== closedForm) return fail('閉じ直すと形が変わります：' + closedForm + ' → ' + form());
    log.push('開いて閉じるで閉じた');
    if (first) boost.click();
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    if (isOpen() !== first) return '元の状態に戻りません';
    if (!wrap.isConnected || ctx.root.getAttribute('data-screen') !== 'practice') return '押しているあいだに画面が移りました';
    return ok(log.join('→'));
  });

  // 試合なし：止まったリールのときはその期の fightResult（noFight と reason）、スピンの前は view.condition.noFight。
  // 「今期は試合なし」と理由（理由のキーで config.career.noFightLabels を引いた言葉。T-223。docs/api.md 7節 E16）
  test('練習：試合のない期は「今期は試合なし」と理由', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const stopped = !!(data.draft && data.draft.stopped);
    const fr = eventOf(data, 'fightResult');
    const reason = stopped ? (fr && fr.result === 'noFight' ? fr.reason : null) : data.view.condition.noFight;
    const n = q(ctx.root, '[data-notices] [data-notice="nofight"]');
    if (!reason) return !n || '試合のない期ではないのに「' + text(n) + '」';
    // T-611：スピンの前の埋もれは、次の試合の場所の予告が言う（自己テスト「次の試合の予告…」が見る）。知らせには出さない
    if (!stopped && reason === 'buried') return !n ? ok('埋もれは次の試合の場所で予告') : 'スピンの前の埋もれなのに知らせ「' + text(n) + '」';
    if (!n || !shownBox(n)) return '試合のない期（' + reason + '）なのに知らせがありません';
    if (text(n).indexOf('今期は' + Dopa.config.career.noFightNextLabels.none) !== 0) return '知らせが「' + text(n) + '」';
    if (n.getAttribute('data-reason') !== reason) return '理由の目印が ' + n.getAttribute('data-reason') + '（' + reason + '）';
    const word = (Dopa.config.career.noFightLabels || {})[reason];
    if (!word) return '理由 ' + reason + ' の言い方が config.career.noFightLabels にありません';
    const shown = text(q(n, '[data-nofight-reason]'));
    if (shown !== word) return '理由が「' + shown + '」（config.career.noFightLabels は ' + word + '）';
    return ok(text(n));
  });

  // 当たり年：その期の gymLottery の短い言い方（tag。T-223。docs/api.md 7節 E17）・練習の倍率（training）・抽選の中身の文（label）。
  // tag は view.gym.lottery の写しとも同じ。抽選がなければ知らせはない
  test('練習：出稽古ジムの当たり年を知らせる', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const lot = eventOf(data, 'gymLottery');
    const n = q(ctx.root, '[data-notices] [data-notice="lottery"]');
    if (!lot) return !n || '抽選がないのに「' + text(n) + '」';
    if (!n || !shownBox(n)) return '当たり年の知らせがありません';
    if (!lot.tag) return 'gymLottery のイベントに tag がありません';
    const copy = data.view.gym && data.view.gym.lottery;
    if (copy && copy.tag !== lot.tag) return 'view.gym.lottery の tag（' + copy.tag + '）がイベント（' + lot.tag + '）と違います';
    const tag = q(n, '[data-lottery-tag]');
    if (text(tag) !== lot.tag) return '短い言い方が「' + text(tag) + '」（' + lot.tag + '）';
    if (!shownBox(tag)) return '短い言い方が見えていません';
    if (text(q(n, '[data-lottery-rate]')) !== times(lot.training)) return '練習の倍率が「' + text(q(n, '[data-lottery-rate]')) + '」（' + lot.training + '）';
    const label = q(n, '[data-lottery-label]');
    if (label && text(label) !== lot.label) return '抽選の中身の文が「' + text(label) + '」（' + lot.label + '）';
    // 短い言い方が先頭（知らせの左端）
    if (text(n).indexOf(lot.tag) !== 0) return '知らせが短い言い方から始まっていません「' + text(n) + '」';
    return ok(text(n));
  });

  // 内訳に添える行（T-223。docs/api.md 7節 E15・D-065）：config.growthExtras の行を、その期のイベントに当たるものがあるときだけ出す。
  // zone はその期のイベントに zoneEnter か zoneContinue があるとき、halved はその期の reelStopped のどれかの halved が真のとき。
  // 名前と効き方は config のまま、並びも config の順。合計に入らないので、倍率の行（data-part）とは別の入れ物で、
  // 区切りの線があり、字の色が倍率の行と違う。開いているときは、内訳の欄の中に見えている
  test('練習：内訳に添える行（ドパゾーン・80以上の半減）は当たるイベントがあるときだけ', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const panel = q(ctx.root, '[data-detail]');
    const d = detailOf(data);
    if (!d) return panel ? '内訳がないのに内訳の欄があります' : ok('内訳なし（スピンの前）');
    if (!panel) return '内訳の欄がありません';
    const evs = data.events || [];
    const facts = {
      zone: evs.some((ev) => ev.type === 'zoneEnter' || ev.type === 'zoneContinue'),
      halved: evs.some((ev) => ev.type === 'reelStopped' && !!ev.halved),
    };
    const defs = Dopa.config.growthExtras || [];
    if (!defs.length) return 'config.growthExtras がありません';
    for (const def of defs) if (!(def.key in facts)) return 'config.growthExtras の ' + def.key + ' を出す条件を、この項目が知りません';
    const want = defs.filter((def) => facts[def.key]);
    const rows = qa(panel, '[data-extra]');
    const got = Array.prototype.map.call(rows, (n) => n.getAttribute('data-extra'));
    if (got.join(',') !== want.map((def) => def.key).join(',')) return '添えの行が「' + got.join(',') + '」（イベントから出るはずのものは「' + want.map((def) => def.key).join(',') + '」）';
    const box = q(panel, '[data-extras]');
    if (!want.length) return box ? '添えの行がないのに入れ物があります' : ok('添えの行なし（ゾーンでも半減でもない期）');
    if (!box) return '添えの行の入れ物（data-extras）がありません';
    if (box.closest('[data-parts]') || q(box, '[data-part]')) return '添えの行が倍率の行と同じ入れ物に入っています';
    for (let i = 0; i < want.length; i++) {
      const n = rows[i];
      if (text(q(n, '[data-extra-label]')) !== want[i].label) return want[i].key + ' の名前が「' + text(q(n, '[data-extra-label]')) + '」（config は ' + want[i].label + '）';
      if (text(q(n, '[data-extra-effect]')) !== want[i].effect) return want[i].key + ' の効き方が「' + text(q(n, '[data-extra-effect]')) + '」（config は ' + want[i].effect + '）';
    }
    // 見分けがつくか：区切りの線と、倍率の行と違う字の色
    const cs = getComputedStyle(box);
    if (!(parseFloat(cs.borderTopWidth) > 0) || cs.borderTopStyle === 'none') return '添えの行の上に区切りの線がありません';
    const partRow = q(panel, '[data-part] .pr-part-name') || q(panel, '[data-part-total] .pr-part-name');
    if (partRow && getComputedStyle(q(rows[0], '[data-extra-label]')).color === getComputedStyle(partRow).color) return '添えの行の字の色が倍率の行と同じです';
    const open = !panel.hasAttribute('hidden');
    if (!open) return ok('閉じている（' + got.join('・') + '）');
    const p = shownBox(panel);
    if (!p) return '開いているのに内訳が見えていません';
    for (const n of rows) {
      const r = shownBox(n);
      if (!r || r.bottom > p.bottom + 0.5 || r.top < p.top - 0.5) return '添えの行が内訳の欄の外に出ています（' + n.getAttribute('data-extra') + '）';
    }
    return ok(Array.prototype.map.call(rows, text).join('・'));
  });

  // 1画面に収める詰め方：収まっている画面には付けない。付けたなら、詰める前は収まっていなかった（外して測り、すぐ戻す）
  test('練習：詰め方（data-fit）は収まらないときだけ', function (ctx) {
    const wrap = q(ctx.root, '[data-step]');
    if (!wrap) return 'data-step がありません';
    const level = wrap.getAttribute('data-fit');
    const doc = document.documentElement;
    // 画面の fitToScreen と同じ測り方（T-515a・D-166 (3)）
    const over = ui.tooTall;
    if (!level) return ok('詰めていない（scrollHeight=' + doc.scrollHeight + '）');
    if (over()) return '詰めても収まっていません（段' + level + '）';
    const cls = ['pr-fit1', 'pr-fit2', 'pr-fit3', 'pr-fit4'].filter((c) => wrap.classList.contains(c));
    const lower = 'pr-fit' + level;
    wrap.classList.remove(lower);
    const before = over();
    wrap.classList.add(lower);
    if (cls.length !== Number(level)) return '段の印が ' + cls.join(',') + '（data-fit は ' + level + '）';
    if (!before) return '段' + level + 'を外しても収まるのに詰めています';
    return ok('段' + level + 'で収まった');
  });

  // ---- T-401 リールの止まり方とドパゾーン（docs/api.md 9節「演出（M4）」）----

  const FX_STAGES = ['reels', 'zone'];
  // 止まり方の分け方（画面の stopKind と同じ考え方。正は config.reel の境目）
  const stopKindOf = (tier) => {
    const tiers = Dopa.config.reel.tiers;
    const at = (key) => tiers.findIndex((t) => t.key === key);
    const i = at(tier);
    if (i >= at(Dopa.config.reel.superFrom)) return 'super';
    if (i >= at(Dopa.config.reel.hugeTierFrom)) return 'huge';
    if (i >= at(Dopa.config.reel.bigTierFrom)) return 'big';
    return 'plain';
  };

  // 演出の段：draft.fx の見本は data-fx が段の名前のまま立ち、段 reels は止まったリールの数が step（並びは config.abilityKeys の
  // 先頭から）、段 zone は1本も止まっていない。draft.fx のない見本と既定の状態には data-fx も回っているリールもない（F1・F3）。
  // 進行が描いた画面（live）は時間で段が進むので、data-fx の値が段の名前のどれかであることだけを見る
  test('練習：演出の段（data-fx）が draft.fx のまま、止まったリールの数が step（T-401）', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const wrap = q(ctx.root, '.pr[data-step]');
    if (!wrap) return 'data-step がありません';
    const fx = data.draft && data.draft.fx;
    const shown = wrap.getAttribute('data-fx');
    const reels = Array.prototype.slice.call(qa(ctx.root, '[data-reels] .pr-reel'));
    const spinning = reels.filter((n) => n.hasAttribute('data-spin'));
    const stoppedKeys = reels.filter((n) => n.hasAttribute('data-tier')).map((n) => n.getAttribute('data-ability'));
    if (!fx) {
      if (ui.game.live(data)) {
        if (shown !== null && FX_STAGES.indexOf(shown) < 0) return '知らない段 ' + shown;
        return ok('進行が描いた画面' + (shown ? '（段 ' + shown + ' の途中）' : ''));
      }
      if (shown !== null) return 'draft.fx のない見本に data-fx="' + shown + '" があります';
      if (wrap.hasAttribute('data-fx-live')) return 'draft.fx のない見本が動いています（data-fx-live）';
      if (spinning.length) return 'draft.fx のない見本に回っているリールが ' + spinning.length + '本あります';
      if (q(ctx.root, '[data-stop], [data-tease], [data-fx-pending], [data-fx-banner]')) return 'draft.fx のない見本に演出の途中の目印があります';
      return ok('演出なし（止まり終えた見た目）');
    }
    if (shown !== fx.stage) return 'data-fx が ' + shown + '（draft.fx.stage は ' + fx.stage + '）';
    if (wrap.hasAttribute('data-fx-live') || wrap.hasAttribute('data-auto')) return '見本なのに動いています';
    const order = Dopa.config.abilityKeys;
    const evs = reelEvents(data);
    if (Object.keys(evs).length !== order.length) return '止まったリールのイベントが ' + Object.keys(evs).length + '本';
    const want = fx.stage === 'reels' ? Number(fx.step) || 0 : 0;
    if (stoppedKeys.length !== want) return '止まったリールが ' + stoppedKeys.length + '本（step は ' + want + '）';
    if (spinning.length !== order.length - want) return '回っているリールが ' + spinning.length + '本（' + (order.length - want) + '本のはず）';
    if (stoppedKeys.slice().sort().join(',') !== order.slice(0, want).slice().sort().join(',')) return '止まったリールが ' + stoppedKeys.join(',') + '（決まった順の先頭 ' + order.slice(0, want).join(',') + ' のはず）';
    // 回っているリールの能力は、差の欄を伏せる（data-fx-pending）。止まったリールの能力は伏せない
    for (const key of order) {
      const row = q(ctx.root, '[data-abilities] .pr-ab[data-ability="' + key + '"]');
      if (!row) return key + ' の能力の行がありません';
      const pending = order.indexOf(key) >= want;
      if (row.hasAttribute('data-fx-pending') !== pending) return key + ' の差の欄の伏せ方が ' + row.hasAttribute('data-fx-pending') + '（回っている: ' + pending + '）';
      if (pending && shownBox(q(row, '[data-delta]'))) return key + ' はまだ回っているのに、差の欄が見えています';
    }
    return ok('段 ' + fx.stage + '・止まった ' + want + '本・回っている ' + spinning.length + '本');
  });

  // 止まり方：段 reels で最後に止まった1本に data-stop（役の格を config.reel の境目で分けた plain・big・huge・super）。
  // ほかに data-stop があるのは、特大以上で先に止まったリールだけ。次に止まるリールが特大以上なら data-tease（予告）
  test('練習：止まった瞬間のリールに、役の格ごとの止まり方（T-401）', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const fx = data.draft && data.draft.fx;
    if (!fx || fx.stage !== 'reels') {
      if (fx && q(ctx.root, '[data-stop]')) return '段 ' + fx.stage + ' に止まり方の目印があります';
      return ok(fx ? '段 ' + fx.stage : '演出なし');
    }
    const order = Dopa.config.abilityKeys;
    const evs = reelEvents(data);
    const step = Number(fx.step) || 0;
    const got = [];
    for (let i = 0; i < order.length; i++) {
      const n = q(ctx.root, '[data-reels] .pr-reel[data-ability="' + order[i] + '"]');
      const kind = stopKindOf(evs[order[i]].tier);
      const big = kind === 'huge' || kind === 'super';
      const mark = n.getAttribute('data-stop');
      if (i < step) {
        const want = i === step - 1 || big ? kind : null;
        if (mark !== want) return order[i] + ' の止まり方が ' + mark + '（' + evs[order[i]].tier + ' は ' + want + ' のはず）';
        if (mark) got.push(order[i] + ':' + mark);
      } else {
        if (mark !== null) return order[i] + ' は回っているのに止まり方の目印があります';
        const tease = i === step && big;
        if (n.hasAttribute('data-tease') !== tease) return order[i] + ' の予告の目印が ' + n.hasAttribute('data-tease') + '（' + tease + ' のはず）';
      }
    }
    // 特大以上の止まり方は、窓のまわりが光る（outline か box-shadow があり、大より下の止まり方と見た目が違う）
    for (const n of qa(ctx.root, '[data-stop="huge"], [data-stop="super"]')) {
      const cs = getComputedStyle(q(n, '.pr-reel-window'));
      if (cs.boxShadow === 'none' && cs.outlineStyle === 'none') return n.getAttribute('data-ability') + ' は特大以上なのに光っていません';
    }
    return ok(got.join('・') || '止まり方の目印なし');
  });

  // 演出の途中でも、リールの窓の大きさと位置は止まり終えた見た目と同じ：7本の窓の高さがそろい、段ごとに上端がそろい、
  // 能力名が見えている。段 zone は「ドパゾーン」の大きな札（config.growthExtras の zone の label）がリールの範囲の中で読め、
  // その期に zoneEnter がある
  test('練習：演出の途中でもリールの大きさと位置がそろい、ゾーンの札が読める（T-401）', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const fx = data.draft && data.draft.fx;
    const rows = qa(ctx.root, '[data-reels] .pr-reel-row');
    const heights = [];
    for (const row of rows) {
      const tops = [];
      for (const w of qa(row, '.pr-reel-window')) {
        const r = w.getBoundingClientRect();
        heights.push(Math.round(r.height * 10) / 10);
        tops.push(Math.round(r.top * 10) / 10);
      }
      if (new Set(tops).size > 1) return '同じ段のリールの窓の上端がそろっていません（' + tops.join(',') + '）';
    }
    if (new Set(heights).size > 1) return 'リールの窓の高さがそろっていません（' + heights.join(',') + '）';
    for (const n of qa(ctx.root, '[data-reels] .pr-reel-name')) if (!shownBox(n)) return 'リールの能力名が見えていません';
    const banner = q(ctx.root, '[data-fx-banner]');
    if (!fx || fx.stage !== 'zone') return banner ? '段 zone でないのに「' + text(banner) + '」の札があります' : ok('窓の高さ ' + heights[0] + 'px');
    if (!(data.events || []).some((ev) => ev.type === 'zoneEnter')) return '段 zone なのに、その期に zoneEnter がありません';
    const zoneWord = (Dopa.config.growthExtras.filter((x) => x.key === 'zone')[0] || {}).label;
    if (!banner || text(banner) !== zoneWord || banner.getAttribute('data-fx-banner') !== 'zone') return 'ゾーンの札が「' + text(banner) + '」（' + zoneWord + ' のはず）';
    const b = shownBox(banner);
    const area = q(ctx.root, '[data-reels]').getBoundingClientRect();
    if (!b) return 'ゾーンの札が見えていません';
    if (b.left < area.left - 0.5 || b.right > area.right + 0.5 || b.top < area.top - 0.5 || b.bottom > area.bottom + 0.5) return 'ゾーンの札がリールの範囲からはみ出しています';
    const word = q(banner, '.pr-zone-flash-word');
    if (word && word.scrollWidth > word.clientWidth + 0.5) return 'ゾーンの札の文字が収まっていません';
    return ok('窓の高さ ' + heights[0] + 'px・' + text(banner));
  });

  // 長さは Dopa.ui.timing の場面 reels・zone（F2）：どちらも動きを減らす設定の値が、ふつうの値より短い
  test('練習：演出の長さは timing の reels・zone で、動きを減らす設定では短い（T-401）', function () {
    const table = ui.timing.table();
    const out = [];
    for (const name of ['reels', 'zone']) {
      const row = table[name];
      if (!row) return 'timing に場面 ' + name + ' がありません';
      if (!(row.normal > 0)) return name + ' のふつうの値が ' + row.normal;
      if (typeof row.reduced !== 'number' || !(row.reduced >= 0 && row.reduced < row.normal)) return name + ' の動きを減らす設定の値が ' + row.reduced + '（' + row.normal + ' より短いはず）';
      out.push(name + ' ' + row.normal + '/' + row.reduced + 'ms');
    }
    return ok(out.join('・'));
  });

  // ---- T-513 目標と距離・道のり・次の試合の予告・ピンチ・前の期のまとめ（D-138・D-139・D-140。docs/api.md 7節 E36〜E40）----
  // 正は view.goal・view.nextFight・view.danger・view.recap と config.outlook。どれもスピンの前だけ出し、止まったリールのあいだは
  // 出さない（決着が分かるため。完了条件6）。入りきらないときに画面が省いたもの（data-omit・data-cut）は、省いてよいものだけか、
  // 戻すと1画面に収まらないかを見る（完了条件9）

  const isReady = (data) => !(data.draft && data.draft.stopped);
  // 見えているか（省いた印 data-cut の中・display:none・大きさ0 でない）
  const seen = (n) => !!n && !n.closest('[data-cut]') && !!shownBox(n) && n.getClientRects().length > 0;
  // 伸びの内訳を開いているあいだは、スピンの上の欄と warn の1行を出さない（CSS。内訳に高さを回す）
  const detailOpen = (root) => !!q(root, '.pr[data-detail-open]');
  const omitsOf = (root) => {
    const w = q(root, '.pr[data-step]');
    return w && w.getAttribute('data-omit') ? w.getAttribute('data-omit').split(/\s+/) : [];
  };
  const outlookWords = () => Dopa.config.outlook || {};
  // 距離の書き方（画面の goalLeftText と同じ決まり。正は view.goal と config.outlook.stepUnits）
  function leftWant(goal) {
    const units = outlookWords().stepUnits || {};
    const steps = goal.steps || [];
    if (steps.length) return 'あと' + steps.map((st) => st.left + (units[st.kind] || '')).join('か') + (goal.more ? 'など' : '');
    if (typeof goal.termsLeft === 'number') return 'あと' + goal.termsLeft + (units.terms || '');
    if (typeof goal.chance === 'number') return goal.comeback ? '' : Math.round(goal.chance * 100) + '%';
    if (typeof goal.nextChoiceIn === 'number') return '選択まで あと' + goal.nextChoiceIn + (units.terms || '');
    return '';
  }
  // 再起戦の札（T-611。view.goal.comeback）：「再起戦 あと1勝」。「再起戦」は config.career.comebackLabel（回17b）
  const COMEBACK_WORD = Dopa.config.career.comebackLabel;
  function comebackWant(goal) {
    const units = outlookWords().stepUnits || {};
    return goal && goal.comeback ? COMEBACK_WORD + ' あと' + goal.comeback.left + (units.wins || '') : '';
  }
  // 出してはいけない語（U9 の評価、傷病名・部位。T-509 で config.injury.labels が消えても見られるよう、決まった語も \u で持つ）
  const BANNED = ['\u8a55\u4fa1', '\u9aa8\u6298', '\u6253\u64b2', '\u808b\u9aa8'];
  function bannedIn(t) {
    const labels = (Dopa.config.injury && Dopa.config.injury.labels) || {};
    const words = BANNED.concat(Object.keys(labels).map((k) => labels[k]).filter((x) => typeof x === 'string' && x));
    return words.filter((w) => t.indexOf(w) >= 0);
  }

  test('練習：帯の4行目に目標と距離（view.goal。止まったリールのあいだは名前だけ。T-513）', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const row = q(ctx.root, '[data-goal-row]');
    if (!row) return '帯の4行目（data-goal-row）がありません';
    if (!seen(q(row, '[data-distance]')) || !seen(q(row, '[data-next-goal]'))) return '段の札か目標の名前が見えていません';
    // 行を増やさない：見えている中身が1行に並ぶ（どれも行の上端から1行分の中）
    const rr = row.getBoundingClientRect();
    for (const n of row.children) {
      const b = seen(n) ? n.getBoundingClientRect() : null;
      if (b && (b.top < rr.top - 0.5 || b.bottom > rr.bottom + 0.5)) return '4行目の「' + text(n) + '」が行の外に出ています';
    }
    if (row.scrollWidth > row.clientWidth + 0.5) return '4行目が幅に収まっていません（' + row.scrollWidth + ' > ' + row.clientWidth + '）';
    const goalEl = q(row, '[data-next-goal]');
    const leftEl = q(row, '[data-goal-left]');
    if (!isReady(data) || !data.view.goal) {
      if (leftEl) return '止まったリールのあいだに距離「' + text(leftEl) + '」が出ています';
      if (goalEl.hasAttribute('data-goal')) return '止まったリールのあいだに目標の種類 data-goal があります';
      return ok('名前だけ「' + text(goalEl) + '」');
    }
    const g = data.view.goal;
    if (goalEl.getAttribute('data-goal') !== g.key) return 'data-goal が ' + goalEl.getAttribute('data-goal') + '（view.goal.key は ' + g.key + '）';
    // 再起戦の札（T-611）：goal.comeback のあいだだけ。幅が足りなければ最後に省く（data-goal-compact 4）
    const cbEl = q(row, '[data-goal-comeback]');
    const cbWant = comebackWant(g);
    if (!cbWant && cbEl) return '再起戦でないのに「' + text(cbEl) + '」';
    if (cbWant) {
      if (!cbEl || text(cbEl) !== cbWant) return '再起戦の札が「' + text(cbEl) + '」（' + cbWant + ' のはず）';
      if (!seen(cbEl) && row.getAttribute('data-goal-compact') !== '4') return '再起戦の札が見えていないのに data-goal-compact が ' + row.getAttribute('data-goal-compact');
    }
    const want = leftWant(g);
    if (!want) return leftEl ? '距離のない目標に「' + text(leftEl) + '」' : ok(text(goalEl) + (cbWant ? ' ' + cbWant + (seen(cbEl) ? '' : '（省いた）') : '（距離なし）'));
    if (!leftEl) return '距離がありません（' + want + ' のはず）';
    if (text(leftEl) !== want) return '距離が「' + text(leftEl) + '」（' + want + ' のはず）';
    const bad = bannedIn(text(row));
    if (bad.length) return '出してはいけない語: ' + bad.join('・');
    const compact = row.getAttribute('data-goal-compact');
    if (!seen(leftEl)) {
      if (compact !== '3' && compact !== '4') return '距離が見えていないのに data-goal-compact が ' + compact;
      leftEl.removeAttribute('data-cut');
      const over = row.scrollWidth > row.clientWidth + 0.5;
      leftEl.setAttribute('data-cut', '');
      if (!over) return '距離を省かなくても幅に収まるのに省いています';
    }
    return ok(text(goalEl) + ' ' + (seen(leftEl) ? want : '（距離は省いた）') + (compact ? '・詰め' + compact : ''));
  });

  test('練習：道のりが view.goal.ladder のまま（高さ640以上。T-513）', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const lad = q(ctx.root, '[data-ladder]');
    const g = data.view.goal;
    if (!isReady(data) || !g) return lad ? '止まったリールのあいだに道のりがあります' : ok('出さない（止まったリール）');
    if (!lad) return '道のり（data-ladder）がありません';
    const omitted = omitsOf(ctx.root).indexOf('ladder') >= 0;
    if (ui.area().height < 640) return seen(lad) ? '高さ ' + ui.area().height + ' で道のりが見えています（640 以上だけ）' : ok('高さ 640 未満で出さない');
    if (detailOpen(ctx.root)) return seen(lad) ? '内訳を開いているのに道のりが見えています' : ok('内訳を開いているあいだは出さない');
    if (!seen(lad)) return omitted ? ok('入りきらないので省いた（data-omit）') : '道のりが見えていないのに data-omit に ladder がありません';
    if (omitted) return '道のりが見えているのに data-omit に ladder があります';
    const steps = qa(lad, '[data-ladder-step]');
    if (steps.length !== g.ladder.length) return '段が ' + steps.length + ' 個（view は ' + g.ladder.length + ' 個）';
    let now = 0;
    for (let i = 0; i < steps.length; i++) {
      const want = g.ladder[i];
      const n = steps[i];
      if (n.getAttribute('data-ladder-step') !== want.key || n.getAttribute('data-state') !== want.state) return (i + 1) + '段目が ' + n.getAttribute('data-ladder-step') + '/' + n.getAttribute('data-state') + '（view は ' + want.key + '/' + want.state + '）';
      if (text(n) !== want.label) return (i + 1) + '段目の名前が「' + text(n) + '」（' + want.label + '）';
      if (!seen(q(n, '.pr-step-bar'))) return (i + 1) + '段目の棒が見えていません';
      if (want.state === 'now') {
        now++;
        if (!seen(q(n, '.pr-step-name'))) return 'いまの段の名前が見えていません';
      }
    }
    if (now !== 1) return 'いまの段が ' + now + ' 個';
    if (lad.scrollWidth > lad.clientWidth + 0.5) return '道のりが幅に収まっていません';
    return ok(g.ladder.map((x) => x.label + ':' + x.state).join(' ') + (lad.getAttribute('data-ladder-short') ? '（名前を省いた ' + lad.getAttribute('data-ladder-short') + '）' : ''));
  });

  test('練習：次の試合の予告が view.nextFight のまま（大一番は金の帯で省かない。T-513）', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const el = q(ctx.root, '[data-next-fight]');
    const nf = data.view.nextFight;
    // T-611：埋もれで試合なしと決まった期（view.condition.noFight が 'buried'）は、次の試合の場所に「試合なし」と理由の予告（省かない）
    const buried = isReady(data) && !nf && data.view.condition && data.view.condition.noFight === 'buried';
    if (buried) {
      if (!el || el.getAttribute('data-next-fight') !== 'none' || el.getAttribute('data-nofight-next') !== 'buried') return '埋もれで試合なしの予告（data-next-fight="none"）がありません';
      if (detailOpen(ctx.root)) return ok('内訳を開いているあいだは出さない');
      if (!seen(el)) return '埋もれで試合なしの予告が見えていません（省かない）';
      // 言葉は config.career.noFightNextLabels（回17b。「試合なし」と「（序列が埋もれ）」）
      const nw = Dopa.config.career.noFightNextLabels;
      if (text(q(el, '[data-next-fight-label]')) !== nw.none) return '予告が「' + text(q(el, '[data-next-fight-label]')) + '」（' + nw.none + ' のはず）';
      if (text(q(el, '[data-nofight-reason]')) !== '（' + nw.buried + '）') return '予告の理由が「' + text(q(el, '[data-nofight-reason]')) + '」（（' + nw.buried + '） のはず）';
      if (q(el, '[data-match-card]')) return '試合なしの予告に対戦カードがあります';
      if (el.scrollWidth > el.clientWidth + 0.5) return '予告が幅に収まっていません';
      return ok(text(el));
    }
    if (!isReady(data) || !nf) return el ? '次の試合の予告が出ています（' + (isReady(data) ? 'view.nextFight が null' : '止まったリールのあいだ') + '）' : ok('出さない');
    if (!el) return '次の試合の予告（data-next-fight）がありません';
    if (el.getAttribute('data-next-fight') !== nf.kind) return 'data-next-fight が ' + el.getAttribute('data-next-fight') + '（' + nf.kind + '）';
    if (text(q(el, '[data-next-fight-label]')) !== nf.label) return '試合の名前が「' + text(q(el, '[data-next-fight-label]')) + '」（' + nf.label + '）';
    const r = q(el, '[data-next-fight-rounds]');
    if (typeof nf.rounds === 'number') {
      if (!r || r.getAttribute('data-next-fight-rounds') !== String(nf.rounds) || text(r) !== nf.rounds + 'R') return 'ラウンドが「' + text(r) + '」（' + nf.rounds + 'R）';
    } else if (r) return 'ラウンドのない試合にラウンド「' + text(r) + '」';
    const stakes = qa(el, '[data-stake]');
    if (stakes.length !== nf.stakes.length) return '懸かるものが ' + stakes.length + ' つ（view は ' + nf.stakes.length + ' つ）';
    for (let i = 0; i < stakes.length; i++) {
      if (stakes[i].getAttribute('data-stake') !== nf.stakes[i].key || text(stakes[i]) !== nf.stakes[i].label) return (i + 1) + 'つ目の懸かるものが「' + text(stakes[i]) + '」（' + nf.stakes[i].label + '）';
    }
    if (stakes.length && seen(el) && !seen(stakes[0])) return '1つ目の懸かるものが見えていません';
    if (el.hasAttribute('data-big') !== !!nf.big) return 'data-big が ' + el.hasAttribute('data-big') + '（view は ' + nf.big + '）';
    if (detailOpen(ctx.root)) return seen(el) ? '内訳を開いているのに予告が見えています' : ok('内訳を開いているあいだは出さない');
    if (nf.big) {
      if (!seen(el)) return '大一番の予告が見えていません（省かない）';
      const tag = q(el, '[data-big-tag]');
      if (!tag || text(tag) !== outlookWords().bigLabel) return '大一番の札が「' + text(tag) + '」（' + outlookWords().bigLabel + '）';
    } else if (!seen(el) && omitsOf(ctx.root).indexOf('fight') < 0) return 'ふつうの試合の予告が見えていないのに data-omit に fight がありません';
    if (el.scrollWidth > el.clientWidth + 0.5) return '予告が幅に収まっていません';
    const bad = bannedIn(text(el));
    if (bad.length) return '出してはいけない語: ' + bad.join('・');
    const cut = qa(el, '[data-cut]').length;
    return ok((nf.big ? '大一番 ' : '') + nf.label + ' ' + nf.stakes.map((x) => x.label).join('・') + (seen(el) ? '' : '（省いた）') + (cut ? '（添えを ' + cut + ' つ省いた）' : ''));
  });

  // ---- T-611：次の試合の小さい対戦カード（view.nextFight.card。docs/api.md 7節 E43）----
  // 相手の名前・スタイル・戦力（自分と相手）・下馬評（比・言葉・色のキー）・解説の一言が view のまま。形は高さ 600 以上で card、
  // それより低い画面と省く順 mc-line のときは line（1行。省き切っても入らなければ data-wrap で2行）。下馬評は省かない
  test('練習：次の試合の対戦カードが view.nextFight.card のまま（T-611）', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const el = q(ctx.root, '[data-next-fight]');
    const nf = data.view.nextFight;
    const mc = el && q(el, '[data-match-card]');
    if (!isReady(data) || !nf || !nf.card) return mc ? '対戦カードのない時に対戦カードがあります' : ok(nf ? 'アマの大会（カードなし）' : '次の試合なし');
    if (!mc) return '対戦カード（data-match-card）がありません';
    if (!seen(el)) return ok('予告ごと省いた・内訳を開いている');
    const card = nf.card;
    const odds = card.odds || {};
    if (mc.getAttribute('data-match-card') !== odds.key) return 'data-match-card が ' + mc.getAttribute('data-match-card') + '（' + odds.key + '）';
    const opp = nf.opponent || {};
    if (text(q(mc, '[data-mc-name="opponent"]')) !== opp.name) return '相手の名前が「' + text(q(mc, '[data-mc-name="opponent"]')) + '」（' + opp.name + '）';
    if (text(q(mc, '[data-mc-style="opponent"]')) !== opp.styleLabel) return '相手のスタイルが「' + text(q(mc, '[data-mc-style="opponent"]')) + '」（' + opp.styleLabel + '）';
    if (q(mc, '[data-mc-name="own"]')) return '自分の名前の側があります（帯にあるので描かない）';
    if (text(q(mc, '[data-power="opponent"]')) !== String(card.opponent.power)) return '相手の戦力が「' + text(q(mc, '[data-power="opponent"]')) + '」（' + card.opponent.power + '）';
    if (text(q(mc, '[data-power="own"]')) !== String(card.own.power)) return '自分の戦力が「' + text(q(mc, '[data-power="own"]')) + '」（' + card.own.power + '）';
    const chip = q(mc, '[data-odds-text]');
    if (text(chip) !== odds.text || text(q(mc, '[data-odds-label]')) !== odds.label) return '下馬評が「' + text(chip) + ' ' + text(q(mc, '[data-odds-label]')) + '」（' + odds.text + ' ' + odds.label + '）';
    if (!chip.parentNode.classList.contains('mc-odds-' + odds.key)) return '下馬評の色が ' + chip.parentNode.className + '（' + odds.key + '）';
    if (!seen(chip) || !seen(q(mc, '[data-odds-label]'))) return '下馬評が見えていません（省かない）';
    if (q(mc, '[data-mc-bars]')) return '練習の対戦カードに3本の棒があります';
    const cm = q(mc, '[data-mc-comment]');
    if (card.commentary && card.commentary.text) {
      if (!cm || text(cm).indexOf(card.commentary.text.replace(/\s+/g, '')) < 0 || cm.getAttribute('data-mc-comment') !== card.commentary.key) return '解説が「' + text(cm) + '」（' + card.commentary.text + '）';
    } else if (cm) return '解説のない時に解説があります';
    const form = el.getAttribute('data-mc-form');
    const short = ui.area().height < 600;
    const want = short || omitsOf(ctx.root).indexOf('mc-line') >= 0 ? 'line' : 'card';
    if (form !== want) return '形が ' + form + '（' + want + ' のはず）';
    if (form === 'line' && cm && seen(cm)) return '1行の形なのに解説が見えています';
    if (form === 'card' && cm && !seen(cm) && omitsOf(ctx.root).indexOf('comment') < 0) return '解説が見えていないのに data-omit に comment がありません';
    if (form === 'line' && !el.hasAttribute('data-wrap')) {
      // 1行：見えている札と名前が、どれも同じ行（行の上端から1行分の中）
      const tops = Array.prototype.slice.call(qa(el, '[data-nowrap]')).filter(seen).map((n) => n.getBoundingClientRect());
      const top = Math.min.apply(null, tops.map((r) => r.top));
      const low = tops.filter((r) => r.top > top + 12);
      if (low.length) return '1行の形なのに2行目があります';
    }
    if (el.scrollWidth > el.clientWidth + 0.5) return '次の試合が幅に収まっていません';
    return ok(form + ' ' + opp.name + ' ' + card.own.power + '-' + card.opponent.power + ' ' + odds.text + ' ' + odds.label + (cm && seen(cm) ? '・解説' : '') + (el.hasAttribute('data-wrap') ? '（2行に折った）' : ''));
  });

  test('練習：ピンチが view.danger のまま（pinch は帯の赤と省かない1行。T-513）', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const bandEl = q(ctx.root, '[data-band]');
    const line = q(ctx.root, '[data-notice="danger"]');
    const wrap = q(ctx.root, '.pr[data-step]');
    const d = data.view.danger;
    if (!isReady(data) || !d) {
      if (bandEl.hasAttribute('data-pinch') || line || wrap.hasAttribute('data-danger')) return '止まったリールのあいだにピンチが出ています';
      return ok('出さない（止まったリール）');
    }
    if (bandEl.hasAttribute('data-pinch') !== (d.level === 'pinch')) return '帯の data-pinch が ' + bandEl.hasAttribute('data-pinch') + '（level は ' + d.level + '）';
    if (wrap.getAttribute('data-danger') !== d.level) return '画面の data-danger が ' + wrap.getAttribute('data-danger') + '（' + d.level + '）';
    if (d.level === 'none' || !d.items.length) return line ? 'ピンチのない期にピンチの1行があります' : ok('なし');
    if (!line) return 'ピンチの1行がありません';
    const top = d.items[0];
    if (line.getAttribute('data-danger-item') !== top.key || line.getAttribute('data-danger-level') !== top.level) return '1行が ' + line.getAttribute('data-danger-item') + '/' + line.getAttribute('data-danger-level') + '（いちばん重いのは ' + top.key + '/' + top.level + '）';
    if (text(q(line, '[data-danger-label]')) !== top.label) return '1行の言葉が「' + text(q(line, '[data-danger-label]')) + '」（' + top.label + '）';
    const tag = q(line, '[data-pinch-tag]');
    if (top.level === 'pinch') {
      if (!seen(line)) return 'pinch の1行が見えていません（省かない）';
      if (!seen(q(line, '[data-danger-label]'))) return 'pinch の言葉が見えていません';
      if (tag && text(tag) !== outlookWords().pinchLabel) return 'ピンチの札が「' + text(tag) + '」（' + outlookWords().pinchLabel + '）';
      if (!tag) return 'ピンチの札がありません';
    } else {
      if (tag) return 'warn の1行にピンチの札があります';
      if (detailOpen(ctx.root)) {
        if (seen(line)) return '内訳を開いているのに warn の1行が見えています';
      } else if (!seen(line) && omitsOf(ctx.root).indexOf('warn') < 0) return 'warn の1行が見えていないのに data-omit に warn がありません';
    }
    const risk = d.items.filter((x) => x.key === 'injuryRisk')[0];
    const extra = q(line, '[data-injury-risk]');
    if (risk && top.key !== 'injuryRisk') {
      if (!extra || text(extra) !== risk.label) return '「怪我をしやすい状態」の札が「' + text(extra) + '」（' + risk.label + '）';
    } else if (extra) return '添えの札が重なって出ています';
    if (line.scrollWidth > line.clientWidth + 0.5) return 'ピンチの1行が幅に収まっていません';
    // 言葉は折れる文（parts.phrases）で、数の前では折らない（「あと｜1期」にしない。T-513 の差し戻し）
    const words = Array.prototype.slice.call(qa(line, '.pr-danger-label .phrase-word')).map(text);
    if (top.key !== 'injuryRisk' && !words.length) return 'ピンチの言葉が折れる文（.phrase-word）になっていません';
    const numHead = words.filter((w) => /^[0-9０-９]/.test(w));
    if (numHead.length) return '数の前で折れる所があります（' + numHead.join('・') + '）';
    const bad = bannedIn(text(line));
    if (bad.length) return '出してはいけない語: ' + bad.join('・');
    return ok(top.level + ' ' + top.label + (seen(line) ? '' : '（省いた）') + (extra && !seen(extra) ? '（添えの札は省いた）' : ''));
  });

  test('練習：前の期のまとめが view.recap のまま（高さ640以上は card、低い画面は line。T-513）', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const el = q(ctx.root, '[data-recap]');
    const r = data.view.recap;
    if (!isReady(data) || !r) return el ? 'まとめが出ています（' + (isReady(data) ? 'view.recap が null' : '止まったリールのあいだ') + '）' : ok('出さない');
    if (!el) return 'まとめ（data-recap）がありません';
    const omits = omitsOf(ctx.root);
    if (detailOpen(ctx.root)) return seen(el) ? '内訳を開いているのにまとめが見えています' : ok('内訳を開いているあいだは出さない');
    if (!seen(el)) return omits.indexOf('recap') >= 0 ? ok('入りきらないので省いた') : 'まとめが見えていないのに data-omit に recap がありません';
    if (omits.indexOf('recap') >= 0) return 'まとめが見えているのに data-omit に recap があります';
    const form = el.getAttribute('data-recap-form');
    const formWant = ui.area().height >= 640 && omits.indexOf('recap-card') < 0 ? 'card' : 'line';
    if (form !== formWant) return '形が ' + form + '（' + formWant + ' のはず。高さ ' + ui.area().height + '）';
    if (text(q(el, '[data-recap-title]')) !== r.label) return '見出しが「' + text(q(el, '[data-recap-title]')) + '」（' + r.label + '）';
    const tot = q(el, '[data-recap-total]');
    for (const k of ['before', 'after', 'delta']) if (!tot || tot.getAttribute('data-' + k) !== String(r.total[k])) return '総合の ' + k + ' が ' + (tot && tot.getAttribute('data-' + k)) + '（' + r.total[k] + '）';
    if (text(tot).indexOf(r.total.before + '→' + r.total.after) < 0) return '総合の前後が「' + text(tot) + '」';
    const fightEl = q(el, '[data-recap-fight]');
    if (!!r.fight !== !!fightEl) return '試合の結果が ' + (fightEl ? 'ある' : 'ない') + '（view は ' + (r.fight ? r.fight.resultLabel : 'なし') + '）';
    if (r.fight && (fightEl.getAttribute('data-recap-fight') !== r.fight.result || text(fightEl).indexOf(r.fight.resultLabel) < 0)) return '試合の結果が「' + text(fightEl) + '」（' + r.fight.resultLabel + '）';
    const titleEvent = r.events.some((ev) => /^title/.test(ev.key));
    const rankWant = !!r.rank && r.rank.before !== r.rank.after && !titleEvent;
    const rankEl = q(el, '[data-recap-rank]');
    if (rankWant !== !!rankEl) return '順位の動きが ' + (rankEl ? 'ある' : 'ない') + '（' + JSON.stringify(r.rank) + '）';
    if (rankEl && (rankEl.getAttribute('data-before') !== String(r.rank.before) || rankEl.getAttribute('data-after') !== String(r.rank.after))) return '順位の動きの値が違います';
    const tops = Array.prototype.map.call(qa(el, '[data-recap-top]'), (n) => n.getAttribute('data-recap-top'));
    if (tops.join(',') !== r.top.map((t) => t.key).join(',')) return '伸びた能力が ' + tops.join(',') + '（' + r.top.map((t) => t.key).join(',') + '）';
    const evs = qa(el, '[data-recap-event]');
    if (evs.length !== r.events.length) return '出来事の札が ' + evs.length + ' つ（' + r.events.length + ' つ）';
    for (let i = 0; i < evs.length; i++) if (evs[i].getAttribute('data-recap-event') !== r.events[i].key || text(evs[i]) !== r.events[i].label) return '出来事の札が「' + text(evs[i]) + '」（' + r.events[i].label + '）';
    if (form === 'card') {
      for (const n of qa(el, '[data-recap-top], [data-recap-event], [data-recap-fight], [data-recap-rank]')) if (!seen(n)) return 'card で「' + text(n) + '」が見えていません';
    }
    if (el.scrollWidth > el.clientWidth + 0.5) return 'まとめが幅に収まっていません';
    const bad = bannedIn(text(el));
    if (bad.length) return '出してはいけない語: ' + bad.join('・');
    return ok(form + ' ' + r.label + ' ' + r.total.before + '→' + r.total.after + '・' + r.events.map((ev) => ev.label).join('・'));
  });

  // 省いたもの（data-omit）を1つずつ戻すと、1画面に収まらなくなる（収まるのに省いていない）。戻してすぐ元に戻す
  test('練習：省いたもの（data-omit）は収まらないときだけ（T-513）', function (ctx) {
    const wrap = q(ctx.root, '.pr[data-step]');
    if (!wrap) return 'data-step がありません';
    const omits = omitsOf(ctx.root);
    // 内訳を開いて行が散るので2段の行にした（data-ab-wide="open"。T-701）：閉じた見た目では ab-compact を省いているので、1段に戻して、
    // ab-compact も省いたものに数えて測る。2段の行なのに data-omit に ab-compact が残っていれば、印が見た目と違う
    const opened = q(wrap, '[data-ab-wide="open"]');
    if (opened) {
      if (omits.indexOf('ab-compact') >= 0) return '2段の行なのに data-omit に ab-compact があります';
      if (wrap.getAttribute('data-detail-form') !== 'stack') return '内訳を開いていないのに data-ab-wide="open" です';
      omits.unshift('ab-compact');
    }
    if (!omits.length) return ok('省いていない');
    // 画面の fitToScreen と同じ測り方（T-517）
    const over = ui.tooTall;
    // 内訳を開いているあいだは、閉じた見た目で測る（画面の fitToScreen と同じ）
    const open = wrap.hasAttribute('data-detail-open');
    if (open) wrap.removeAttribute('data-detail-open');
    if (opened) opened.removeAttribute('data-ab-wide');
    try {
      return omitCheck(wrap, omits, over);
    } finally {
      if (opened) opened.setAttribute('data-ab-wide', 'open');
      if (open) wrap.setAttribute('data-detail-open', '');
    }
  });

  function omitCheck(wrap, omits, over) {
    const OK = ['ab-compact', 'comment', 'ladder', 'recap-card', 'recap', 'ceil-head', 'skills', 'mc-line', 'risk', 'warn', 'fight'];
    if (over()) return '省いても収まっていません';
    const targets = {
      ladder: () => [q(wrap, '[data-ladder]')],
      recap: () => [q(wrap, '[data-recap]')],
      warn: () => [q(wrap, '[data-notice="danger"]')],
      skills: () => [q(wrap, '[data-skills]')],
      comment: () => [q(wrap, '[data-next-fight] [data-mc-comment]')],
      risk: () => [q(wrap, '[data-injury-risk]')],
      fight: () => [q(wrap, '[data-next-fight]')],
    };
    const out = [];
    for (const name of omits) {
      if (OK.indexOf(name) < 0) return '省いてはいけないもの ' + name + ' を省いています';
      const undo = [];
      const uncut = (n) => {
        if (n && n.hasAttribute('data-cut')) {
          n.removeAttribute('data-cut');
          undo.push(() => n.setAttribute('data-cut', ''));
        }
      };
      if (name === 'ab-compact' || name === 'ceil-head') {
        // T-609：能力一覧の2段の行（data-ab-wide）を1段に戻した・伸びしろの見出しの段を出さない（data-head-cut）
        const a = q(wrap, '[data-abilities]');
        const on = name === 'ab-compact';
        if (!a || (on ? a.hasAttribute('data-ab-wide') : !a.hasAttribute('data-head-cut'))) return name + ' の目印が違います';
        if (on) a.setAttribute('data-ab-wide', '');
        else a.removeAttribute('data-head-cut');
        undo.push(() => (on ? a.removeAttribute('data-ab-wide') : a.setAttribute('data-head-cut', '')));
      } else if (name === 'mc-line') {
        // T-611：次の試合の対戦カードを1行（line）にした。card に戻すと越えるか
        const nfEl = q(wrap, '[data-next-fight]');
        if (!nfEl || nfEl.getAttribute('data-mc-form') !== 'line') return 'mc-line を省いたのに対戦カードが line でありません';
        nfEl.setAttribute('data-mc-form', 'card');
        undo.push(() => nfEl.setAttribute('data-mc-form', 'line'));
        for (const n of qa(nfEl, '[data-match-card] [data-cut]')) uncut(n);
      } else if (name === 'recap-card') {
        const r = q(wrap, '[data-recap]');
        if (!r || r.getAttribute('data-recap-form') !== 'line') return 'recap-card を省いたのにまとめが line でありません';
        if (r.hasAttribute('data-cut')) continue; // まとめごと省いたときは recap で見る
        r.setAttribute('data-recap-form', 'card');
        undo.push(() => r.setAttribute('data-recap-form', 'line'));
        for (const n of qa(r, '[data-cut]')) uncut(n);
      } else {
        const list = targets[name]();
        if (!list[0]) return name + ' を省いたのに要素がありません';
        if (!list[0].hasAttribute('data-cut')) return name + ' を省いたのに見えています';
        if (name === 'warn' && list[0].getAttribute('data-danger-level') !== 'warn') return 'pinch の1行を省いています';
        if (name === 'fight' && list[0].hasAttribute('data-big')) return '大一番の予告を省いています';
        list.forEach(uncut);
      }
      uncut(q(wrap, '[data-outlook]'));
      const o = over();
      for (let i = undo.length - 1; i >= 0; i--) undo[i]();
      if (!o) return name + ' を戻しても収まるのに省いています';
      out.push(name);
    }
    return ok('省いた: ' + out.join('・'));
  }

  // 1期＝1タップ（完了条件11）：足した欄（帯の4行目・ピンチの1行・スピンの上の欄）に押せるものを置かない
  // 能力一覧の行の散り（T-701）：上下に隣り合う行（同じ列）の空きが、行の高さ（2行の低いほう）の1倍以下。縦の空きの検査は、地の色のある
  // 欄を丸ごと塗りと数えるので、欄の中の行の散りを見つけられない
  test('練習：能力一覧の行が散っていない（T-701）', function (ctx) {
    let worst = { ratio: 0, text: '行が見えていない' };
    const last = {};
    for (const n of qa(ctx.root, '[data-abilities] .pr-ab')) {
      if (!ui.isShown(n)) continue; // 内訳を重ねて伏せているあいだ（data-detail-form="cover"）
      const r = n.getBoundingClientRect();
      const up = last[Math.round(r.left)];
      last[Math.round(r.left)] = r;
      if (!up) continue;
      const gap = r.top - up.bottom;
      const row = Math.min(r.height, up.height);
      if (gap / row > worst.ratio) worst = { ratio: gap / row, text: '行の空き ' + gap.toFixed(1) + 'px／行の高さ ' + row.toFixed(1) + 'px' };
    }
    return { ok: worst.ratio <= 1, detail: worst.text };
  });

  test('練習：足した欄に押せるものがない（1期＝1タップ。T-513）', function (ctx) {
    const areas = qa(ctx.root, '[data-goal-row], [data-notice="danger"], [data-outlook]');
    for (const a of areas) {
      const btn = q(a, 'button, a, [role="button"], [data-action], input');
      if (btn) return '「' + text(btn) + '」が押せるものになっています';
    }
    return ok(areas.length + ' か所');
  });

  // ---- T-513 の差し戻し（回13 の e2e）：いちばん長い言葉でも、スピンの前の行が横にはみ出さない ----
  // 幅320で、ピンチの1行「王座のないまま26歳になると引退勧告 あと1期」が札と並んで 344px になり、横スクロールが出た
  // （本物の道の期19。見本では届かなかった）。見本の状態によらず確かめるため、いまの画面の行に config から作ったいちばん長い言葉を
  // 差し込み、画面の測り直し（resize。fitRows・fitToScreen をそのまま通す）をかけて、行と文書が横にはみ出さないかを測る。
  // 差し込むのは同じ処理の中だけで、測ったら元の言葉に戻して測り直す（描かれない）。{…} は最大の桁（999）で埋める。
  // 行がその見本にない（次の試合がない・まとめがない・ピンチがない）ものは測れない（detail に出す）。warn のピンチの1行と
  // ふつうの試合の予告は、入りきらなければ省かれる（省かれた行は見えないので数えない）
  const FILL = '999';
  const longest = (list) => list.reduce((a, b) => (Array.from(b).length > Array.from(a).length ? b : a), '');
  const fillAll = (t, vars) => String(t || '').replace(/\{([a-z]+)\}/g, (m, k) => (vars && vars[k] !== undefined ? vars[k] : FILL));
  function longWords(view) {
    const C = Dopa.config;
    const o = C.outlook || {};
    const units = o.stepUnits || {};
    const cls = longest((C.career.classes || []).map((c) => c.label));
    const title = longest((C.career.titles || []).map((t) => t.label));
    const vars = { class: cls, title: title };
    // 期の呼び方（「25歳 秋」など）は、いまの呼び方の数を最大の桁にしたものと、年齢の呼び方の形（エンジンの内部は呼ばない。K5。
    // 言葉の表も持たない）
    const now = String((view && view.boxer && view.boxer.label) || '');
    const parts = now.split(/\s+/);
    const terms = [now.replace(/[0-9]+/g, FILL), FILL + '歳 ' + (parts[parts.length - 1] || '')];
    return {
      danger: Object.keys(o.dangerLabels || {}).map((k) => fillAll(o.dangerLabels[k], vars)),
      stage: longest(C.career.ranking.stages.concat(['王者'])),
      goal: longest(Object.keys(o.goalLabels || {}).map((k) => fillAll(o.goalLabels[k], vars))),
      left: longest(['あと' + FILL + (units.wins || '') + 'か' + FILL + (units.koWins || '') + 'など', '選択まで あと' + FILL + (units.terms || '')]),
      fight: longest((C.fight.kinds || []).map((k) => k.label)),
      stake: longest(Object.keys(o.stakeLabels || {}).map((k) => fillAll(o.stakeLabels[k], vars))),
      recapTitle: fillAll(o.recapTitle, { term: longest(terms) }),
    };
  }

  test('練習：いちばん長い言葉でも行が横にはみ出さない（T-513 の差し戻し）', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    if (!isReady(data)) return ok('止まったリール（足した行を出さない）');
    const root = ctx.root;
    const wrap = q(root, '.pr[data-step]');
    const doc = document.documentElement;
    const W = longWords(data.view);
    const undo = [];
    // 中身を差し替え、戻す手順を積む
    const swap = (node, make) => {
      if (!node) return false;
      const keep = Array.prototype.slice.call(node.childNodes);
      node.replaceChildren.apply(node, make());
      undo.push(() => node.replaceChildren.apply(node, keep));
      return true;
    };
    const swapText = (node, t) => swap(node, () => [document.createTextNode(t)]);
    const refit = () => global.dispatchEvent(new Event('resize'));
    const bad = [];
    const rows = [
      ['帯の4行目', '[data-goal-row]'],
      ['次の試合', '[data-next-fight]'],
      ['まとめ', '[data-recap]'],
      ['ピンチの1行', '[data-notice="danger"]'],
    ];
    const measure = (what) => {
      if (doc.scrollWidth > global.innerWidth) bad.push(what + '：横スクロール（scrollWidth ' + doc.scrollWidth + ' > ' + global.innerWidth + '）');
      const wr = wrap.getBoundingClientRect();
      for (const r of rows) {
        const n = q(root, r[1]);
        if (!seen(n)) continue;
        const b = n.getBoundingClientRect();
        if (n.scrollWidth > n.clientWidth + 0.5) bad.push(what + '：' + r[0] + 'の中身の幅 ' + n.scrollWidth + ' > ' + n.clientWidth);
        else if (b.right > wr.right + 0.5 || b.left < wr.left - 0.5) bad.push(what + '：' + r[0] + 'が画面の外（' + Math.round(b.left) + '〜' + Math.round(b.right) + '）');
      }
    };
    const probed = [];
    try {
      // 帯の4行目・次の試合・まとめ：いちばん長い言葉を全部の行に一度に入れる
      const row = q(root, '[data-goal-row]');
      if (row) {
        swapText(q(row, '[data-distance]'), W.stage);
        swapText(q(row, '[data-next-goal]'), W.goal);
        if (swapText(q(row, '[data-goal-left]'), W.left)) probed.push('距離');
        probed.push('帯の4行目');
      }
      const nf = q(root, '[data-next-fight]');
      if (nf) {
        swapText(q(nf, '[data-next-fight-label]'), W.fight);
        swapText(q(nf, '[data-stake]'), W.stake);
        probed.push('次の試合');
      }
      const rc = q(root, '[data-recap]');
      if (rc) {
        swapText(q(rc, '[data-recap-title]'), W.recapTitle);
        swapText(q(rc, '.pr-recap-values'), FILL + '→' + FILL);
        swapText(q(rc, '.pr-recap-delta'), '+' + FILL);
        probed.push('まとめ');
      }
      // ピンチの1行：言葉を1つずつ入れて測る（札と「怪我をしやすい状態」の札はその見本にあるまま）
      const dl = q(root, '[data-notice="danger"]');
      const label = dl && q(dl, '.pr-danger-label');
      if (label) {
        const keep = Array.prototype.slice.call(label.childNodes);
        let visible = 0;
        for (const t of W.danger) {
          label.replaceChildren.apply(label, Array.prototype.slice.call(ui.parts.phrases(t, null, { joinNumbers: true }).childNodes));
          refit();
          if (seen(dl)) visible++;
          measure('「' + t + '」');
        }
        label.replaceChildren.apply(label, keep);
        probed.push('ピンチの1行（' + visible + '/' + W.danger.length + ' が見えた' + (q(dl, '[data-pinch-tag]') ? '・札' : '') + (q(dl, '[data-injury-risk]') ? '・怪我の札' : '') + '）');
      } else {
        refit();
        measure('長い言葉');
      }
    } finally {
      while (undo.length) undo.pop()();
      refit();
    }
    if (doc.scrollWidth > global.innerWidth) bad.push('戻したあとに横スクロール');
    if (bad.length) return bad.slice(0, 4).join(' / ');
    return ok((probed.length ? probed.join('・') : '足した行なし') + '（幅 ' + global.innerWidth + '）');
  });

  // ---- T-609：伸びしろと MAX・あふれ・必殺技・帯の札・計測の字とグローブ ----
  const stoppedOf = (data) => !!(data.draft && data.draft.stopped);
  const gainedOf = (data) => (data.events || []).filter((ev) => ev.type === 'skillGained');

  // 能力一覧の伸びしろ（E41）：行ごとに ceilingRank の小札。天井（atCeiling）は MAX（ランクの代わり）、下がった能力は伸びしろを出さない
  test('練習：能力一覧の伸びしろが view.abilities の ceilingRank、天井は MAX（T-609）', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    let max = 0;
    for (const ab of data.view.abilities) {
      const row = q(ctx.root, '[data-abilities] .pr-ab[data-ability="' + ab.key + '"]');
      const ceil = row && q(row, '[data-ceil]');
      if (!ceil) return ab.label + ' に伸びしろの欄がありません';
      const down = ab.delta < 0;
      const atMax = !!ab.atCeiling && !down;
      if (ceil.getAttribute('data-ceil') !== ab.ceilingRank) return ab.label + ' の伸びしろが ' + ceil.getAttribute('data-ceil') + '（' + ab.ceilingRank + '）';
      const shown = text(q(ceil, '.pr-ab-ceil-rank'));
      if (shown !== (atMax ? Dopa.config.ceilings.maxLabel : ab.ceilingRank) || ceil.hasAttribute('data-max') !== atMax) return ab.label + ' の伸びしろが「' + shown + '」（atCeiling ' + !!ab.atCeiling + '）';
      // 内訳を開いて能力一覧を伏せているときは見え方を問わない
      if (shownBox(row) && (down ? !!shownBox(ceil) : !shownBox(ceil))) return ab.label + ' の伸びしろの見え方';
      if (/\d/.test(text(ceil))) return ab.label + ' の伸びしろに数';
      if (atMax) max++;
    }
    return ok(data.view.abilities.map((a) => (a.atCeiling ? Dopa.config.ceilings.maxLabel : a.ceilingRank)).join('') + '・MAX ' + max);
  });

  // あふれ（M6-2）：止まったリールのあいだだけ、reelStopped.overflow のあるリールごとに「+N → 行き先の能力」。スピンの前は出さない
  test('練習：あふれの知らせが reelStopped.overflow のまま（T-609）', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const want = stoppedOf(data) ? (data.events || []).filter((ev) => ev.type === 'reelStopped' && ev.overflow) : [];
    const got = qa(ctx.root, '[data-notice="overflow"] [data-overflow]');
    if (got.length !== want.length) return 'あふれが ' + got.length + ' 個（イベントは ' + want.length + '）';
    for (const ev of want) {
      const n = q(ctx.root, '[data-overflow="' + ev.ability + '"]');
      const to = data.view.abilities.filter((a) => a.key === ev.overflow.to)[0];
      if (!n || n.getAttribute('data-overflow-to') !== ev.overflow.to || !to || text(q(n, '.pr-overflow-to')) !== to.label) return ev.ability + ' のあふれの行き先が違います';
      const amount = text(q(n, '.pr-overflow-amount'));
      if (!/^\+\d/.test(amount) || Number(amount.slice(1)) <= 0 || Math.abs(Number(amount.slice(1)) - ev.overflow.amount) > 0.051) return ev.ability + ' のあふれの量が「' + amount + '」（' + ev.overflow.amount + '）';
      if (!seen(n)) return ev.ability + ' のあふれが見えていません';
    }
    return ok(want.length ? Array.prototype.map.call(got, text).join('・') : 'あふれなし');
  });

  // 必殺技（M6-7）：欄は view.skills の順（止まったリールのあいだは、その期に覚えた技を伏せ、「超」は元の技）。
  // 覚えた知らせはスピンの前だけ、その期の skillGained ごと
  test('練習：必殺技の欄と覚えた知らせが view.skills・skillGained のまま（T-609）', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const stopped = stoppedOf(data);
    const gained = gainedOf(data);
    const defs = {};
    for (const d of Dopa.config.skills || []) defs[d.key] = d;
    const want = [];
    for (const sk of data.view.skills || []) {
      const g = stopped ? gained.filter((ev) => ev.skill === sk.key)[0] : null;
      if (!g) want.push(sk.key + ':' + sk.label);
      else if (g.from) want.push(g.from + ':' + defs[g.from].label);
    }
    const chips = Array.prototype.map.call(qa(ctx.root, '[data-skills] [data-skill]'), (n) => n.getAttribute('data-skill') + ':' + text(q(n, '.pr-skill-name')));
    if (chips.join(',') !== want.join(',')) return '必殺技の欄が ' + (chips.join(',') || 'なし') + '（' + (want.join(',') || 'なし') + '）';
    const notes = Array.prototype.map.call(qa(ctx.root, '[data-notice="skill"] [data-skill-gained]'), (n) => n.getAttribute('data-skill-gained') + (n.getAttribute('data-skill-from') || '') + ':' + text(n));
    const nWant = stopped ? [] : gained.map((ev) => ev.skill + (ev.from || '') + ':' + (ev.from ? defs[ev.from].label + '→' + ev.label : ev.label + Dopa.config.skillLabels.learnedSuffix));
    if (notes.join(',').replace(/\s/g, '') !== nWant.join(',')) return '覚えた知らせが ' + (notes.join(',') || 'なし') + '（' + (nWant.join(',') || 'なし') + '）';
    const field = q(ctx.root, '[data-skills]');
    const hid = q(ctx.root, '.pr[data-detail-open]:not([data-detail-form="stack"])');
    if (field && !seen(field) && !hid && omitsOf(ctx.root).indexOf('skills') < 0) return '必殺技の欄が見えず data-omit に skills がない';
    for (const n of qa(ctx.root, '[data-notice="skill"]')) if (!seen(n)) return '覚えた知らせが見えていません';
    return ok((want.join('・') || '技なし') + (nWant.length ? '・知らせ ' + nWant.length : ''));
  });

  // 帯の札（E47。レビュー 2-19）：帯の値（試合のある期の止まったリールは試合前）の王者・ランカー。言葉は config.outlook.badgeLabels
  test('練習：帯の札が career.badge のまま（王者・ランカー。T-609）', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const src = bandSource(data);
    const c = src.career;
    // 試合前の値は E35 の beforeFight.career.badge（回17b でエンジンが足した。D-153）
    if (src.before && c.badge === undefined) return 'fightResult.beforeFight.career に badge がありません';
    const key = ((src.before ? c.badge : data.view.career.badge) || {}).key || null;
    const el = q(ctx.root, '[data-band] [data-badge]');
    if (!key) return el ? '札がないはずなのに「' + text(el) + '」' : ok('札なし');
    if (!el || el.getAttribute('data-badge') !== key || text(el) !== Dopa.config.outlook.badgeLabels[key] || !seen(el)) return '帯の札が「' + text(el) + '」（' + key + '）';
    return ok(text(el) + '（' + src.name + '）');
  });

  // 計測の字とグローブ（宿題 (b)。M5 の回16 の qa）：止まったリールの計測の字（data-metric・data-tier-label）が、見えているグローブにかからない
  test('練習：計測の字が左右のグローブにかからない（T-609）', function (ctx) {
    const out = [];
    for (const n of qa(ctx.root, '[data-reels] .pr-reel[data-tier]')) {
      const m = q(n, '[data-metric], [data-tier-label]');
      if (!m) continue;
      const r = m.getBoundingClientRect();
      for (const g of qa(n, '[data-reel-art] .pr-art-glove')) {
        if (artVisible(g) && crosses(r, g.getBoundingClientRect())) return n.getAttribute('data-ability') + ' の計測「' + text(m) + '」がグローブにかかっています';
      }
      if (m.hasAttribute('data-metric-fit')) out.push(text(m) + ' ' + m.getAttribute('data-metric-fit') + 'px');
    }
    return ok(out.length ? '小さくした: ' + out.join('・') : '小さくした字なし');
  });
})(globalThis);
