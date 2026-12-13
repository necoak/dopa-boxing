'use strict';
// 試合の画面だけの自己テスト（T-211）。検査用の1枚（dist/index.test.html）にだけ入る。
// 全画面に共通の項目は src/ui/selftest.js、登録口は src/ui/testapi.js。
// 正はイベント（Dopa.ui.game.current() の data.events の fightStarted・fightRound・fightResult・titleWon・titleDefended・titleLost）、
// view と config。画面がそれをそのまま出しているかを見る（言葉の表を写さない。D-059）。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  function text(node) {
    return node ? (node.textContent || '').replace(/\s+/g, ' ').trim() : '';
  }

  function eventOf(data, type) {
    for (const ev of data.events || []) if (ev.type === type) return ev;
    return null;
  }

  function dataOf() {
    const data = ui.game.current();
    return data && eventOf(data, 'fightStarted') && eventOf(data, 'fightResult') ? data : null;
  }

  const recordText = (r) => (r.w || 0) + '勝' + (r.l || 0) + '敗' + (r.d || 0) + '分';
  const isChallenge = (started) => Dopa.config.career.titles.some((t) => t.fight === started.kind);
  const findKey = (list, key) => (list || []).filter((x) => x.key === key)[0] || null;

  // 試合の種類（アマは大会名）とラウンド数、相手の名前・スタイル・強さの言い方が fightStarted のまま。強さは数字にしない（K9）
  ui.registerSelfTest('試合：種類と相手が fightStarted のまま（強さは言い方）', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態（試合のイベント）が読めません';
    const s = eventOf(data, 'fightStarted');
    const kind = text(ctx.root.querySelector('[data-kind-label]'));
    if (!s.label || kind !== s.label) return '試合の種類が「' + kind + '」（fightStarted.label は ' + s.label + '）';
    const opp = ctx.root.querySelector('[data-opponent]');
    if (!s.opponent) {
      if (opp) return 'アマの大会なのに相手が出ています';
      if (ctx.root.querySelector('[data-rounds]')) return 'アマの大会なのにラウンド数が出ています';
      const names = Dopa.config.amateur.tournaments.map((t) => t.label);
      if (names.indexOf(kind) < 0) return '大会名「' + kind + '」が config.amateur.tournaments にありません';
      return { ok: true, detail: kind };
    }
    if (text(ctx.root.querySelector('[data-rounds]')) !== s.rounds + 'R') return 'ラウンド数が違います';
    if (!opp) return '相手が出ていません';
    if (text(opp.querySelector('[data-opponent-name]')) !== s.opponent.name) return '相手の名前が違います';
    if (text(opp.querySelector('[data-opponent-style]')) !== s.opponent.styleLabel) return '相手のスタイルが違います';
    const strength = text(opp.querySelector('[data-strength]'));
    if (strength !== s.opponent.strength) return '強さが「' + strength + '」（opponent.strength は ' + s.opponent.strength + '）';
    if (!Dopa.config.fight.strengthBands.some((b) => b.label === strength)) return '強さが config.fight.strengthBands の言い方ではありません';
    if (/\d/.test(text(opp))) return '相手の欄に数字が出ています（内部の点数を出さない。K9）';
    // 相手の呼び方：config.fight.kinds の fightStarted.kind の行の opponentLabel（T-226。E20。防衛戦かを画面で判定しない）
    const kindRow = findKey(Dopa.config.fight.kinds, s.kind);
    if (!kindRow || !kindRow.opponentLabel) return '試合の種類 ' + s.kind + ' の opponentLabel が config.fight.kinds にありません';
    const role = text(opp.querySelector('[data-opponent-role]'));
    if (role !== kindRow.opponentLabel) return '相手の呼び方が「' + role + '」（config.fight.kinds の ' + s.kind + ' は ' + kindRow.opponentLabel + '）';
    return { ok: true, detail: kind + '・' + role + ' ' + s.opponent.name + '・' + strength };
  }, { screen: 'fight' });

  // ラウンドの行が fightRound と同じ数・同じ値（手数 own.punches・被弾 opponent.landed・ダウン）。アマは行がない
  ui.registerSelfTest('試合：ラウンドの行が fightRound のまま', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const rounds = (data.events || []).filter((ev) => ev.type === 'fightRound');
    const rows = ctx.root.querySelectorAll('[data-round]');
    if (!eventOf(data, 'fightStarted').opponent) return rows.length === 0 ? { ok: true, detail: 'アマ：行なし' } : 'アマの大会なのにラウンドの行があります';
    if (rows.length !== rounds.length || !rounds.length) return '行が ' + rows.length + '本（fightRound は ' + rounds.length + '）';
    for (let i = 0; i < rounds.length; i++) {
      const r = rounds[i];
      const row = rows[i];
      if (row.getAttribute('data-round') !== String(r.round)) return i + 1 + '本目のラウンドの番号が違います';
      if (text(row.querySelector('[data-punches]')) !== String(r.own.punches)) return r.round + 'R の手数が違います';
      if (text(row.querySelector('[data-taken]')) !== String(r.opponent.landed)) return r.round + 'R の被弾が違います';
      if (!!row.querySelector('[data-down="opponent"]') !== !!r.opponent.down) return r.round + 'R の相手のダウンが違います';
      if (!!row.querySelector('[data-down="own"]') !== !!r.own.down) return r.round + 'R の自分のダウンが違います';
    }
    return { ok: true, detail: rows.length + '本' };
  }, { screen: 'fight' });

  // 結果の言い方と終わったラウンド、王座のイベント（新王者・N度目の防衛・王座を失った）、ランキングの動き、伸び
  ui.registerSelfTest('試合：結果・王座・ランキング・伸びが fightResult と王座のイベントのまま', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const s = eventOf(data, 'fightStarted');
    const r = eventOf(data, 'fightResult');
    const label = text(ctx.root.querySelector('[data-result-label]'));
    if (!r.label || label !== r.label) return '結果が「' + label + '」（fightResult.label は ' + r.label + '）';
    const fin = ctx.root.querySelector('[data-finish-round]');
    if (s.opponent && (!fin || text(fin) !== r.rounds + 'R')) return '終わったラウンドが違います';
    const won = eventOf(data, 'titleWon');
    const defended = eventOf(data, 'titleDefended');
    const lost = eventOf(data, 'titleLost');
    if (!!won !== !!ctx.root.querySelector('[data-title-won]')) return '新王者の知らせの有無が titleWon と違います';
    if (won && text(ctx.root.querySelector('[data-title-won] [data-title-name]')).indexOf(won.titleLabel) < 0) return '新王者の王座名に ' + won.titleLabel + ' がありません';
    if (!!defended !== !!ctx.root.querySelector('[data-title-defended]')) return '防衛の知らせの有無が titleDefended と違います';
    if (defended && text(ctx.root.querySelector('[data-defenses]')) !== defended.defenses + '度目の防衛') return '防衛の回数が違います';
    if (!!lost !== !!ctx.root.querySelector('[data-title-lost]')) return '王座を失った知らせの有無が titleLost と違います';
    const rank = ctx.root.querySelector('[data-rank-after]');
    if (!!(s.opponent && r.rankDelta) !== !!rank) return 'ランキングの動きの有無が fightResult.rankDelta と違います';
    if (rank && (rank.getAttribute('data-rank-after') !== String(r.rankAfter) || text(rank).indexOf(r.rankAfter + '位') < 0 || text(rank).indexOf(String(Math.abs(r.rankDelta))) < 0)) return 'ランキングの動きが違います';
    // 伸び：fightResult.growth の小さいほうと大きいほう（同じなら1つ）
    const vals = Object.keys(r.growth || {}).map((k) => Number(Number(r.growth[k]).toFixed(1)));
    const lo = Math.min.apply(null, vals);
    const hi = Math.max.apply(null, vals);
    const want = lo === hi ? '+' + lo : '+' + lo + '〜+' + hi;
    const g = text(ctx.root.querySelector('[data-growth-range]'));
    if (g !== want) return '伸びが「' + g + '」（fightResult.growth から ' + want + '）';
    // 色分け：config の行の outcome（プロは config.fight.results を fightResult.result で、アマは config.amateur.stages を
    // fightResult.stage で引く。T-226。E22）。目印 data-tone は loss を lose と書く（docs/api.md 9節）
    const row = s.opponent ? findKey(Dopa.config.fight.results, r.result) : Dopa.config.amateur.stages[r.stage];
    if (!row || !row.outcome) return '結果 ' + (s.opponent ? r.result : 'stage ' + r.stage) + ' の outcome が config にありません';
    const block = ctx.root.querySelector('[data-result-block]');
    const tone = block && block.getAttribute('data-tone');
    if (tone !== (row.outcome === 'loss' ? 'lose' : row.outcome)) return '色分けが ' + tone + '（config の outcome は ' + row.outcome + '）';
    return { ok: true, detail: label + '（' + tone + '）' + (won ? '・新王者' : '') + (defended ? '・' + defended.defenses + '度目の防衛' : '') + (rank ? '・' + text(rank) : '') + '・伸び ' + g };
  }, { screen: 'fight' });

  // アマ：結果の段が config.amateur.stages を上から並べたもので、fightResult.stage の段に印
  ui.registerSelfTest('試合：アマの結果の段が config.amateur.stages のまま', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const ladder = ctx.root.querySelector('[data-ladder]');
    if (eventOf(data, 'fightStarted').opponent) return ladder ? 'プロの試合に結果の段が出ています' : { ok: true, detail: 'プロ：段なし' };
    if (!ladder) return '結果の段が出ていません';
    const r = eventOf(data, 'fightResult');
    const stages = Dopa.config.amateur.stages;
    const shown = Array.from(ladder.querySelectorAll('[data-stage]')).map(text);
    const want = stages.map((s) => s.label).reverse();
    if (shown.join('|') !== want.join('|')) return '段が「' + shown.join('・') + '」';
    const reached = ladder.querySelectorAll('[data-reached]');
    if (reached.length !== 1 || reached[0].getAttribute('data-stage') !== stages[r.stage].key) return '印の段が fightResult.stage と違います';
    const lic = ctx.root.querySelector('[data-license]');
    if (!!lic !== !!(r.license && stages[r.stage].license)) return 'ライセンスの知らせの有無が違います';
    if (lic && lic.getAttribute('data-license') !== r.license) return 'ライセンスのキーが違います';
    // ライセンスの言い方：config.amateur.licenseLabels（T-226。E21）
    if (lic && text(lic.querySelector('[data-license-label]')) !== Dopa.config.amateur.licenseLabels[r.license]) return 'ライセンスの言い方が「' + text(lic.querySelector('[data-license-label]')) + '」（config.amateur.licenseLabels と違います）';
    return { ok: true, detail: text(reached[0]) + (lic ? '・' + text(lic) : '') };
  }, { screen: 'fight' });

  // 上の帯：戦績が view.career.record、順位・距離の段階が view のまま
  ui.registerSelfTest('試合：上の帯（戦績・順位）が view のまま', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const c = data.view.career;
    const rec = text(ctx.root.querySelector('[data-band] [data-record]'));
    if (rec !== recordText(c.record)) return '戦績が「' + rec + '」';
    const ranking = ctx.root.querySelector('[data-band] [data-ranking]');
    const wantRanking = !!(c.ranked && !c.title && c.ranking > 0);
    if (!!ranking !== wantRanking) return '順位の有無が違います';
    if (ranking && text(ranking) !== c.ranking + '位') return '順位が違います';
    const dist = text(ctx.root.querySelector('[data-band] [data-distance]'));
    if (dist !== (data.view.progress && data.view.progress.stage)) return '距離の段階が違います';
    return { ok: true, detail: rec + (ranking ? '・' + text(ranking) : '') + '・' + dist };
  }, { screen: 'fight' });

  // 主ボタン「次へ」がいちばん下。王座に挑む試合だけ止まる印（data-stop）が付き、ほかは付かない
  ui.registerSelfTest('試合：次へが主ボタンでいちばん下、止まるのは王座に挑む試合だけ', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const primary = ctx.root.querySelectorAll('[data-primary]');
    if (primary.length !== 1) return '主ボタンが ' + primary.length + '個';
    if (text(primary[0]) !== '次へ' || primary[0].getAttribute('data-action') !== 'next') return '主ボタンが「' + text(primary[0]) + '」';
    const top = primary[0].getBoundingClientRect().top;
    for (const n of ctx.root.querySelectorAll('#app *')) {
      if (primary[0].contains(n) || n.contains(primary[0])) continue;
      const r = n.getBoundingClientRect();
      if (r.height > 0 && r.bottom > top + 1) return '「' + text(n).slice(0, 12) + '」が次へより下にあります';
    }
    const stop = !!ctx.root.querySelector('[data-stop]');
    const challenge = isChallenge(eventOf(data, 'fightStarted'));
    if (stop !== challenge) return '止まる印が ' + stop + '（王座に挑む試合か: ' + challenge + '）';
    return { ok: true, detail: challenge ? '王座に挑む試合：止まる' : '自動で進む試合' };
  }, { screen: 'fight' });

  // ?screen= で直接開いた画面（と見本）は、タップなしで進まない（K3）
  ui.registerSelfTest('試合：直接開いたときは自動で進まない（K3）', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    if (!ctx.params || ctx.params.screen !== 'fight') return { ok: true, detail: '進行で来た画面（直接開いていない）' };
    if (ui.game.live(data)) return '直接開いたのに、進行が描いた data になっています';
    if (ctx.root.querySelector('[data-auto]')) return '直接開いたのに、自動で進む印があります';
    return { ok: true, detail: '待ち時間 ' + ui.timing.wait('fight') + 'ms（進行で来たときだけ）' };
  }, { screen: 'fight' });
})(typeof globalThis !== 'undefined' ? globalThis : this);
