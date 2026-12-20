'use strict';
// 試合の画面だけの自己テスト（T-211。T-402 で演出の段〔draft.fx・data-fx〕と KO勝ちの光の項目を、T-422 で帯の試合前の値の項目を、
// T-407 で王座戦の勝利・防衛の場面の項目を足した）。検査用の1枚（dist/index.test.html）にだけ入る。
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

  // 上の帯：戦績・KO・順位・距離の段階が、帯の値（ふだんは view。演出の段 rounds のあいだだけ fightResult.beforeFight。T-422）のまま
  // 帯が試合前の値であるべきか：見本は draft.fx.stage が rounds、進行が描いた画面は data-fx が rounds のとき（どちらも beforeFight があるとき）
  const bandBeforeWanted = (ctx, data) => {
    const r = eventOf(data, 'fightResult');
    if (!eventOf(data, 'fightStarted').opponent || !r.beforeFight) return false;
    // 決着を伏せている段：rounds と、大一番の予告の段 stakes（T-514。決着の前なので試合前の値）
    const hiding = (stage) => stage === 'rounds' || stage === 'stakes';
    if (ui.game.live(data)) {
      const wrap = ctx.root.querySelector('.fi[data-fight]');
      return !!wrap && hiding(wrap.getAttribute('data-fx'));
    }
    const fx = data.draft && data.draft.fx;
    return !!(fx && hiding(fx.stage));
  };
  function checkBand(ctx, values) {
    const c = values.career || {};
    const bands = ctx.root.querySelectorAll('[data-band]');
    if (bands.length !== 1) return '帯が ' + bands.length + '本';
    const rec = text(bands[0].querySelector('[data-record]'));
    if (rec !== recordText(c.record || {})) return '戦績が「' + rec + '」（' + recordText(c.record || {}) + ' のはず）';
    // KO の数（勝ちがあるときだけ出る。言い方は画面のまま、数だけを帯の値と突き合わせる）
    const ko = bands[0].querySelector('[data-ko]');
    const r = c.record || {};
    if (!!ko !== !!r.w) return 'KO の欄の有無が違います（勝ち ' + (r.w || 0) + '）';
    if (ko && (text(ko).match(/\d+/) || [''])[0] !== String(r.ko || 0)) return 'KO の数が「' + text(ko) + '」（' + (r.ko || 0) + ' のはず）';
    const ranking = bands[0].querySelector('[data-ranking]');
    const wantRanking = !!(c.ranked && !c.title && c.ranking > 0);
    if (!!ranking !== wantRanking) return '順位の有無が違います';
    if (ranking && (text(ranking) !== c.ranking + '位' || ranking.getAttribute('data-ranking') !== String(c.ranking))) return '順位が違います';
    const dist = text(bands[0].querySelector('[data-distance]'));
    if (dist !== (values.progress && values.progress.stage)) return '距離の段階が「' + dist + '」（' + (values.progress && values.progress.stage) + ' のはず）';
    return { ok: true, detail: rec + (ko ? '・' + text(ko) : '') + (ranking ? '・' + text(ranking) : '') + '・' + dist };
  }

  ui.registerSelfTest('試合：上の帯（戦績・KO・順位・距離）が帯の値のまま（ふだんは view、段 rounds のあいだは beforeFight。T-422）', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const r = eventOf(data, 'fightResult');
    const before = bandBeforeWanted(ctx, data);
    const node = ctx.root.querySelector('[data-band]');
    if (!node) return '帯がありません';
    if (node.hasAttribute('data-band-before') !== before) return '試合前の目印 data-band-before が ' + node.hasAttribute('data-band-before') + '（' + before + ' のはず）';
    const res = checkBand(ctx, before ? r.beforeFight : data.view);
    if (res !== true && !(res && res.ok)) return (before ? '試合前の帯（beforeFight）：' : '帯（view）：') + res;
    return { ok: true, detail: (before ? '試合前（beforeFight）' : '試合後（view）') + '・' + res.detail };
  }, { screen: 'fight' });

  // 決着を伏せている見本（draft.fx.stage が rounds のプロの試合）は、beforeFight（E35）を持ち、帯が試合前の値（data-band-before）。
  // 見本の元の試合は、試合の前と後で戦績が違う（基準画像で試合前の値と分かる）。段 ko と draft.fx のない見本には目印がない
  ui.registerSelfTest('試合：決着を伏せている段 rounds の見本は、帯が試合前の値（T-422。D-109）', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const fx = data.draft && data.draft.fx;
    const node = ctx.root.querySelector('[data-band]');
    if (!node) return '帯がありません';
    if (ui.game.live(data)) return { ok: true, detail: '進行が描いた画面（上の項目で、段と帯の値を見る）' };
    // T-514：大一番の予告の段 stakes も決着を伏せている段（帯は試合前の値）
    if (!fx || (fx.stage !== 'rounds' && fx.stage !== 'stakes')) {
      if (node.hasAttribute('data-band-before')) return (fx ? '段 ' + fx.stage : '演出のない見本') + 'に試合前の帯の目印があります';
      return { ok: true, detail: (fx ? '段 ' + fx.stage : '演出なし') + '：帯は試合後の値' };
    }
    const r = eventOf(data, 'fightResult');
    if (!r.beforeFight) return '段 ' + fx.stage + ' の見本の fightResult に beforeFight（E35）がありません';
    if (!node.hasAttribute('data-band-before')) return '段 ' + fx.stage + ' の見本の帯に data-band-before がありません';
    const want = recordText(r.beforeFight.career.record);
    const rec = text(node.querySelector('[data-record]'));
    if (rec !== want) return '戦績が「' + rec + '」（beforeFight の ' + want + ' のはず）';
    if (want === recordText(data.view.career.record)) return '見本の元の試合の前と後で戦績が同じです（試合前の値と見分けられません）';
    return { ok: true, detail: rec + '（試合のあとは ' + recordText(data.view.career.record) + '）' };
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

  // ---- 演出（T-402。docs/api.md 9節「演出（M4）」、docs/backlog.md M4 の F1〜F9）----
  // T-514 で大一番の予告の段 stakes を足した
  const FX_STAGES = ['stakes', 'rounds', 'ko', 'belt', 'defended'];
  const FX_MARKS = '[data-fx-pending], [data-fx-new], [data-fx-flash]';
  const shown = (node) => {
    if (!node) return false;
    const cs = getComputedStyle(node);
    if (cs.display === 'none' || cs.visibility === 'hidden') return false;
    const r = node.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const koWinOf = (data) => {
    const s = eventOf(data, 'fightStarted');
    const r = eventOf(data, 'fightResult');
    if (!s.opponent) return false;
    const row = findKey(Dopa.config.fight.results, r.result);
    return !!(row && row.ko === true && row.outcome === 'win');
  };

  // 演出の段：draft.fx の見本は data-fx が段の名前のまま立ち（動かない）、段 rounds は出ている行の数が step（1Rから順）で、
  // 決着（結果の箱）と伸びはまだ出ていない（伏せていて、高さは取ってある）。段 ko はラウンドの行と結果が全部出ている。
  // draft.fx のない見本と既定の状態には data-fx も演出の途中の目印もない（F1・F3）。アマの大会には演出がない。
  // 進行が描いた画面（live）は時間で段が進むので、data-fx の値が段の名前のどれかであることだけを見る
  ui.registerSelfTest('試合：演出の段（data-fx）が draft.fx のまま、出ている行の数が step（T-402）', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const wrap = ctx.root.querySelector('.fi[data-fight]');
    if (!wrap) return '試合の画面の入れ物がありません';
    const fx = data.draft && data.draft.fx;
    const stage = wrap.getAttribute('data-fx');
    const amateur = !eventOf(data, 'fightStarted').opponent;
    if (!fx) {
      if (ui.game.live(data)) {
        if (stage !== null && FX_STAGES.indexOf(stage) < 0) return '知らない段 ' + stage;
        return { ok: true, detail: '進行が描いた画面' + (stage ? '（段 ' + stage + ' の途中）' : '') };
      }
      if (stage !== null) return 'draft.fx のない見本に data-fx="' + stage + '" があります';
      if (wrap.hasAttribute('data-fx-live') || wrap.hasAttribute('style')) return 'draft.fx のない見本が動いています（data-fx-live・style）';
      if (ctx.root.querySelector(FX_MARKS)) return 'draft.fx のない見本に演出の途中の目印があります';
      const rows = ctx.root.querySelectorAll('[data-round]');
      for (const row of rows) if (!shown(row)) return row.getAttribute('data-round') + 'R の行が見えていません';
      if (!shown(ctx.root.querySelector('[data-result-block]'))) return '結果が見えていません';
      return { ok: true, detail: '演出なし（結果まで出そろった見た目）' };
    }
    if (amateur) return 'アマの大会の見本に draft.fx があります（アマには演出を付けない）';
    if (stage !== fx.stage) return 'data-fx が ' + stage + '（draft.fx.stage は ' + fx.stage + '）';
    if (wrap.hasAttribute('data-fx-live') || wrap.hasAttribute('data-auto')) return '見本なのに動いています';
    const rounds = (data.events || []).filter((ev) => ev.type === 'fightRound');
    const rows = Array.prototype.slice.call(ctx.root.querySelectorAll('[data-round]'));
    const visible = rows.filter(shown).map((n) => n.getAttribute('data-round'));
    const want = fx.stage === 'rounds' ? Math.max(0, Math.min(rounds.length, Number(fx.step) || 0)) : fx.stage === 'stakes' ? 0 : rounds.length;
    if (visible.length !== want) return '出ている行が ' + visible.length + '本（' + want + '本のはず）';
    if (visible.join(',') !== rounds.slice(0, want).map((r) => String(r.round)).join(',')) return '出ている行が ' + visible.join(',') + 'R（1Rから順のはず）';
    const block = ctx.root.querySelector('[data-result-block]');
    const growth = ctx.root.querySelector('[data-fight-growth]');
    if (fx.stage === 'rounds' || fx.stage === 'stakes') {
      if (shown(block)) return '段 ' + fx.stage + ' なのに決着（結果）が出ています';
      if (shown(growth)) return '段 ' + fx.stage + ' なのに伸びが出ています';
      if (fx.stage === 'stakes') {
        if (ctx.root.querySelector('[data-fx-flash], [data-fx-new]')) return '段 stakes に光・新しい行の目印があります';
        return { ok: true, detail: '段 stakes・ラウンドの行 0本／' + rounds.length + '本・結果は伏せて高さ ' + Math.round(block.getBoundingClientRect().height) + 'px' };
      }
      // 伏せている結果の箱は高さを取ってある（出たときに画面がずれない）
      if (!(block.getBoundingClientRect().height > 0)) return '伏せている結果の箱の高さがありません（出たときに画面がずれます）';
      const fresh = ctx.root.querySelectorAll('[data-fx-new]');
      if (want > 0 && (fresh.length !== 1 || fresh[0].getAttribute('data-round') !== visible[visible.length - 1])) return 'いちばん新しい行の目印（data-fx-new）が最後に出た行にありません';
      if (ctx.root.querySelector('[data-fx-flash]')) return '段 rounds に KO の光があります';
      return { ok: true, detail: '段 rounds・出た行 ' + want + '本／' + rounds.length + '本・結果は伏せて高さ ' + Math.round(block.getBoundingClientRect().height) + 'px' };
    }
    if (!shown(block) || !shown(growth)) return '段 ' + fx.stage + ' なのに決着か伸びが出ていません';
    if (ctx.root.querySelector('[data-fx-pending], [data-fx-new]')) return '段 ' + fx.stage + ' に伏せた行・新しい行の目印が残っています';
    return { ok: true, detail: '段 ' + fx.stage + '・行 ' + want + '本と決着' };
  }, { screen: 'fight' });

  // KO勝ちの光（段 ko）：光るのは config.fight.results の fightResult.result の行の ko が真で outcome が win のときだけ（E34）。
  // 光っている結果の箱（data-fx-flash="ko"）は金色に光り（box-shadow）、結果の言い方が読める（見えていて、上に何も重ならない）
  ui.registerSelfTest('試合：KO勝ちの光は KO勝ちのときだけで、結果の言い方が読める（T-402）', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const fx = data.draft && data.draft.fx;
    const flash = ctx.root.querySelectorAll('[data-fx-flash]');
    const r = eventOf(data, 'fightResult');
    if (!fx || fx.stage !== 'ko') {
      if (flash.length) return '段 ko でないのに光の目印（data-fx-flash）があります';
      return { ok: true, detail: fx ? '段 ' + fx.stage : '演出なし' };
    }
    if (!koWinOf(data)) return '結果 ' + r.result + ' は KO勝ちではない（config.fight.results の ko と outcome）のに段 ko です';
    if (flash.length !== 1 || !flash[0].hasAttribute('data-result-block') || flash[0].getAttribute('data-fx-flash') !== 'ko') return '光の目印が結果の箱にありません';
    if (getComputedStyle(flash[0]).boxShadow === 'none') return '結果の箱が光っていません';
    const label = flash[0].querySelector('[data-result-label]');
    if (!shown(label) || text(label) !== r.label) return '結果の言い方「' + r.label + '」が見えていません';
    const b = label.getBoundingClientRect();
    const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
    if (!hit || !(label === hit || label.contains(hit))) return '結果の言い方の上に、ほかの要素が重なっています';
    return { ok: true, detail: text(label) + '（' + r.result + '）が光っている' };
  }, { screen: 'fight' });

  // 長さは Dopa.ui.timing の場面 round・ko（F2）：どちらも動きを減らす設定の値が、ふつうの値より短い
  ui.registerSelfTest('試合：演出の長さは timing の round・ko・belt・defended で、動きを減らす設定では短い（T-402・T-407）', function () {
    const table = ui.timing.table();
    const out = [];
    for (const name of ['round', 'ko', 'belt', 'defended']) {
      const row = table[name];
      if (!row) return 'timing に場面 ' + name + ' がありません';
      if (!(row.normal > 0)) return name + ' のふつうの値が ' + row.normal;
      if (typeof row.reduced !== 'number' || !(row.reduced >= 0 && row.reduced < row.normal)) return name + ' の動きを減らす設定の値が ' + row.reduced + '（' + row.normal + ' より短いはず）';
      out.push(name + ' ' + row.normal + '/' + row.reduced + 'ms');
    }
    return { ok: true, detail: out.join('・') };
  }, { screen: 'fight' });

  // ---- 王座戦の勝利・防衛の場面（T-407。docs/api.md 9節「演出（M4）」）----
  // 段 belt（titleWon）・defended（titleDefended）のあいだだけ、場面の重ね（data-fx-scene）が1つある。
  // belt：王座の名前（titleWon.titleLabel）と階級名（view.boxer.weightClassLabel）が読め、ベルトの絵が場面の中でいちばん大きい。
  // defended：「N度目の防衛」（titleDefended.defenses）と、相手の呼び方（config.fight.kinds の opponentLabel）と名前が読める。
  // どちらも、上の帯（試合後の値。data-band-before なし）が重ねの上に見え、重ねは主ボタンにかからない。KO の光は消えている（D-113）。
  // ほかの段・演出のない見本には重ねがない（F3）。王座を失った期（titleLost）には重ねを出さない
  const visibleAt = (node) => {
    const b = node.getBoundingClientRect();
    const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
    return !!hit && (hit === node || node.contains(hit));
  };
  ui.registerSelfTest('試合：王座戦の勝利の場面に王座の名前、防衛の場面に防衛の回数（T-407）', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const wrap = ctx.root.querySelector('.fi[data-fight]');
    if (!wrap) return '試合の画面の入れ物がありません';
    const scenes = ctx.root.querySelectorAll('[data-fx-scene]');
    const stage = wrap.getAttribute('data-fx');
    const won = eventOf(data, 'titleWon');
    const defended = eventOf(data, 'titleDefended');
    const want = stage === 'belt' || stage === 'defended' ? stage : null;
    if (!want) {
      // 大一番の予告の段 stakes の重ね（data-fx-scene="stakes"。T-514）は下の項目で見る
      const others = Array.prototype.filter.call(scenes, (n) => !(stage === 'stakes' && n.getAttribute('data-fx-scene') === 'stakes'));
      if (others.length) return (stage ? '段 ' + stage : '演出のない画面') + 'に場面の重ね（data-fx-scene）があります';
      return { ok: true, detail: (stage ? '段 ' + stage : '演出なし') + '：場面の重ねなし' + (won ? '（王座戦の勝利）' : defended ? '（防衛の成功）' : '') };
    }
    if (eventOf(data, 'titleLost')) return '王座を失った期に段 ' + want + ' があります';
    if (want === 'belt' && !won) return '王座戦の勝利（titleWon）のない期に段 belt があります';
    if (want === 'defended' && !defended) return '防衛の成功（titleDefended）のない期に段 defended があります';
    if (scenes.length !== 1 || scenes[0].getAttribute('data-fx-scene') !== want) return '段 ' + want + ' の場面の重ねが ' + scenes.length + '個';
    const scene = scenes[0];
    if (!shown(scene)) return '場面の重ねが見えていません';
    // 帯は試合後の値で、重ねの上に見える。KO の光は消えている
    const band = ctx.root.querySelector('[data-band]');
    if (!band || band.hasAttribute('data-band-before')) return '決着のあとの段なのに帯が試合前の値（data-band-before）です';
    if (!visibleAt(band)) return '上の帯が場面の重ねに隠れています';
    if (ctx.root.querySelector('[data-fx-flash]')) return '段 ' + want + ' に KO の光が残っています';
    const primary = ctx.root.querySelector('[data-primary]');
    if (scene.getBoundingClientRect().bottom > primary.getBoundingClientRect().top + 1) return '場面の重ねが主ボタンにかかっています';
    const art = scene.querySelector('[data-belt-art] svg');
    if (!art || !shown(art)) return 'ベルトの絵がありません';
    const weight = (data.view.boxer && data.view.boxer.weightClassLabel) || '';
    if (want === 'belt') {
      const title = scene.querySelector('[data-scene-title]');
      if (!title || title.getAttribute('data-scene-title') !== won.title || text(title) !== won.titleLabel) return '王座の名前が「' + text(title) + '」（titleWon.titleLabel は ' + won.titleLabel + '）';
      const cls = scene.querySelector('[data-scene-class]');
      if (!cls || text(cls) !== weight) return '階級名が「' + text(cls) + '」（' + weight + ' のはず）';
      for (const node of [title, cls]) if (!shown(node) || !visibleAt(node)) return '「' + text(node) + '」が読めません（隠れている）';
      // ベルトの絵が場面の中でいちばん大きい（面積）
      const area = (n) => {
        const r = n.getBoundingClientRect();
        return r.width * r.height;
      };
      const big = area(art);
      for (const n of scene.children) {
        if (n.hasAttribute('data-belt-art') || n.classList.contains('fi-cere-rays')) continue;
        if (area(n) >= big) return '「' + text(n).slice(0, 12) + '」がベルトの絵より大きい';
      }
      return { ok: true, detail: weight + ' ' + text(title) + '・ベルト ' + Math.round(art.getBoundingClientRect().width) + '×' + Math.round(art.getBoundingClientRect().height) + 'px' };
    }
    const count = scene.querySelector('[data-scene-defenses]');
    if (!count || count.getAttribute('data-scene-defenses') !== String(defended.defenses) || text(count) !== defended.defenses + '度目の防衛') return '防衛の回数が「' + text(count) + '」（titleDefended.defenses は ' + defended.defenses + '）';
    const started = eventOf(data, 'fightStarted');
    const kind = findKey(Dopa.config.fight.kinds, started.kind);
    const role = scene.querySelector('[data-scene-opponent-role]');
    if (!kind || !role || text(role) !== kind.opponentLabel) return '相手の呼び方が「' + text(role) + '」（config.fight.kinds の ' + started.kind + ' は ' + (kind && kind.opponentLabel) + '）';
    const opp = scene.querySelector('[data-scene-opponent]');
    if (!opp || text(opp).indexOf(started.opponent.name) < 0) return '相手の名前「' + started.opponent.name + '」がありません';
    const title = scene.querySelector('[data-scene-title]');
    if (!title || title.getAttribute('data-scene-title') !== defended.title || text(title).indexOf(defended.titleLabel) < 0) return '王座の名前「' + defended.titleLabel + '」がありません';
    for (const node of [count, role, title]) if (!shown(node) || !visibleAt(node)) return '「' + text(node) + '」が読めません（隠れている）';
    return { ok: true, detail: text(count) + '・' + text(role) + ' ' + started.opponent.name };
  }, { screen: 'fight' });

  // ---- 懸かるもの・大一番・勝ち負けの分け・このあと・予告の段（T-514。ユーザーの意見 D-138。docs/api.md 7節 E36〜E38）----
  // 正は fightStarted の stakes・big、イベント（titleWon・promoted）、view.goal と config.outlook（言葉の表を写さない。D-059）
  const bigKeysOf = () => (Dopa.config.outlook && Dopa.config.outlook.bigStakes) || [];
  const stakesOfEv = (s) => (s && s.opponent && Array.isArray(s.stakes) ? s.stakes : []);

  // 懸かるものの1行：fightStarted.stakes の label が並んだ順のまま（なければ行がない）。アマの大会にはない。
  // 大一番（big）なら見出しに data-big と「大一番」の札（config.outlook.bigLabel）、そうでなければどちらもない。
  // 勧告のおそれ（adviceRisk）があるときだけ、行に data-must-win とピンチの札（config.outlook.pinchLabel）
  ui.registerSelfTest('試合：懸かるものの1行と大一番の見出しが fightStarted の stakes・big のまま（T-514）', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const s = eventOf(data, 'fightStarted');
    const stakes = stakesOfEv(s);
    const row = ctx.root.querySelectorAll('[data-stakes]');
    if (!s.opponent && (s.stakes !== undefined || s.big !== undefined)) return 'アマの大会の fightStarted に stakes・big があります（E38）';
    if (s.opponent && (!Array.isArray(s.stakes) || typeof s.big !== 'boolean')) return 'プロの試合の fightStarted に stakes・big がありません（E38）';
    if (!stakes.length) {
      if (row.length) return '懸かるもののない試合に懸かるものの行があります';
    } else {
      if (row.length !== 1) return '懸かるものの行が ' + row.length + '本';
      const items = Array.from(row[0].querySelectorAll('[data-stake]'));
      const got = items.map((n) => n.getAttribute('data-stake') + ':' + text(n)).join('|');
      const want = stakes.map((x) => x.key + ':' + x.label).join('|');
      if (got !== want) return '懸かるものが「' + got + '」（fightStarted.stakes は ' + want + '）';
      for (const n of items) if (!shown(n)) return '「' + text(n) + '」が見えていません';
      // 見出しの下（見出しのすぐ次の要素）
      const head = ctx.root.querySelector('.fi-head');
      if (!head || head.nextElementSibling !== row[0]) return '懸かるものの行が見出しのすぐ下にありません';
      const risk = stakes.some((x) => x.key === 'adviceRisk');
      if (row[0].hasAttribute('data-must-win') !== risk) return '負けられない一戦の印 data-must-win が ' + row[0].hasAttribute('data-must-win') + '（勧告のおそれ ' + risk + '）';
      const tag = row[0].querySelector('[data-pinch-tag]');
      if (!!tag !== risk) return 'ピンチの札の有無が勧告のおそれと違います';
      if (tag && text(tag) !== Dopa.config.outlook.pinchLabel) return 'ピンチの札が「' + text(tag) + '」（config.outlook.pinchLabel は ' + Dopa.config.outlook.pinchLabel + '）';
    }
    const head = ctx.root.querySelector('.fi-head');
    const bigTag = ctx.root.querySelector('.fi-head [data-big-tag]');
    const big = !!(s.opponent && s.big);
    if (!head || head.hasAttribute('data-big') !== big) return '見出しの大一番の印 data-big が ' + (head && head.hasAttribute('data-big')) + '（fightStarted.big は ' + big + '）';
    if (!!bigTag !== big) return '「大一番」の札の有無が fightStarted.big と違います';
    if (bigTag && text(bigTag) !== Dopa.config.outlook.bigLabel) return '「大一番」の札が「' + text(bigTag) + '」';
    // big は stakes に config.outlook.bigStakes のどれかがあるとき（E37）
    if (s.opponent && big !== stakes.some((x) => bigKeysOf().indexOf(x.key) >= 0)) return 'fightStarted.big と stakes（config.outlook.bigStakes）が合いません';
    return { ok: true, detail: (stakes.length ? stakes.map((x) => x.label).join('・') : '懸かるものなし') + (big ? '（大一番）' : '') };
  }, { screen: 'fight' });

  // 大一番の結果：data-big-result は大一番の試合だけ。懸かったもの（config.outlook.bigStakes にあるもの）に届いたか（王座は titleWon、
  // 昇格は promoted の to が stake.to、ランカー入りは promoted の to が ranked）で win・loss。win は届いた札（昇格は級の label、
  // ランカー入りは config.outlook.recapEvents.ranked。王座は今の「新王者」の札）、loss は届かなかったものの「〇〇ならず」
  // （config.outlook.missed）の札。ふつうの試合には印も札もない
  ui.registerSelfTest('試合：大一番の結果（届いた札・「〇〇ならず」の札）がイベントと config.outlook のまま（T-514）', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const s = eventOf(data, 'fightStarted');
    const block = ctx.root.querySelector('[data-result-block]');
    if (!block) return '結果の箱がありません';
    const mark = block.getAttribute('data-big-result');
    const missedEls = Array.from(ctx.root.querySelectorAll('[data-missed]'));
    const gotEls = Array.from(ctx.root.querySelectorAll('[data-big-got]'));
    if (!(s.opponent && s.big)) {
      if (mark !== null || missedEls.length || gotEls.length) return 'ふつうの試合に大一番の結果の印か札があります';
      return { ok: true, detail: 'ふつうの試合（結果の大きさと色は今のまま）' };
    }
    const events = data.events || [];
    const promoted = events.filter((ev) => ev.type === 'promoted');
    const reached = (x) =>
      x.key === 'title' ? !!eventOf(data, 'titleWon') : x.key === 'promote' ? promoted.some((ev) => ev.to === x.to) : x.key === 'ranked' ? promoted.some((ev) => ev.to === 'ranked') : false;
    const bigStakes = stakesOfEv(s).filter((x) => bigKeysOf().indexOf(x.key) >= 0);
    const got = bigStakes.filter(reached);
    const want = got.length ? 'win' : 'loss';
    if (mark !== want) return 'data-big-result が ' + mark + '（' + want + ' のはず）';
    if (want === 'win') {
      if (missedEls.length) return '届いたのに「ならず」の札があります';
      const wantGot = got.filter((x) => x.key !== 'title').map((x) => x.key).join('|');
      if (gotEls.map((n) => n.getAttribute('data-big-got')).join('|') !== wantGot) return '届いた札が ' + gotEls.map((n) => n.getAttribute('data-big-got')).join('|') + '（' + wantGot + ' のはず）';
      for (const n of gotEls) {
        const key = n.getAttribute('data-big-got');
        if (key === 'promote') {
          const x = got.filter((y) => y.key === 'promote')[0];
          const cls = findKey(Dopa.config.career.classes, x.to);
          if (!cls || text(n.querySelector('[data-got-class]')) !== cls.label) return '昇格の札の級が「' + text(n.querySelector('[data-got-class]')) + '」';
        } else if (key === 'ranked' && text(n) !== Dopa.config.outlook.recapEvents.ranked) return 'ランカー入りの札が「' + text(n) + '」';
      }
      if (got.some((x) => x.key === 'title') && !ctx.root.querySelector('[data-title-won]')) return '王座に届いたのに新王者の札がありません';
      return { ok: true, detail: '届いた：' + got.map((x) => x.key).join('・') };
    }
    if (gotEls.length) return '届かなかったのに届いた札があります';
    const wantMissed = bigStakes.map((x) => x.key + ':' + Dopa.config.outlook.missed[x.key]).join('|');
    const shownMissed = missedEls.map((n) => n.getAttribute('data-missed') + ':' + text(n)).join('|');
    if (shownMissed !== wantMissed) return '「ならず」の札が「' + shownMissed + '」（' + wantMissed + ' のはず）';
    return { ok: true, detail: '届かなかった：' + missedEls.map(text).join('・') };
  }, { screen: 'fight' });

  // このあと：view.goal があれば、目標の言い方（goal.label）と距離（view.goal と config.outlook.stepUnits から。画面の parts.goalLeft と
  // 同じ決まりをここに書いて突き合わせる）。道のりは goal.ladder の段と状態のまま。決着を伏せている段（stakes・rounds）では伏せる。
  // view.goal がなければ欄がない
  const goalLeftWant = (goal) => {
    const units = Dopa.config.outlook.stepUnits;
    if (goal.steps && goal.steps.length) return 'あと' + goal.steps.map((x) => x.left + (units[x.kind] || '')).join('か') + (goal.more ? 'など' : '');
    if (typeof goal.termsLeft === 'number') return 'あと' + goal.termsLeft + units.terms;
    if (typeof goal.chance === 'number') return Math.round(goal.chance * 100) + '%';
    if (typeof goal.nextChoiceIn === 'number') return '選択まで あと' + goal.nextChoiceIn + units.terms;
    return '';
  };
  ui.goalPanelCheck = function (root, goal, opts) {
    const o = opts || {};
    const panels = root.querySelectorAll('[data-goal-panel]');
    if (!goal) return panels.length ? 'view.goal がないのに目標の欄があります' : { ok: true, detail: '目標の欄なし（view.goal なし）' };
    if (panels.length !== 1) return '目標の欄が ' + panels.length + '個';
    const p = panels[0];
    const labelEl = p.querySelector('[data-goal]');
    if (!labelEl || labelEl.getAttribute('data-goal') !== goal.key || text(labelEl) !== goal.label) return '目標が「' + text(labelEl) + '」（view.goal.label は ' + goal.label + '）';
    let want = goalLeftWant(goal);
    if (o.noChance && typeof goal.chance === 'number' && !(goal.steps && goal.steps.length) && typeof goal.termsLeft !== 'number') want = '';
    const leftEl = p.querySelector('[data-goal-left]');
    if (text(leftEl) !== want) return '距離が「' + text(leftEl) + '」（' + (want || 'なし') + ' のはず）';
    const lad = p.querySelector('[data-goal-ladder]');
    const steps = Array.from(p.querySelectorAll('[data-ladder-step]')).map((n) => n.getAttribute('data-ladder-step') + ':' + n.getAttribute('data-state') + ':' + text(n));
    const wantSteps = (goal.ladder || []).map((x) => x.key + ':' + x.state + ':' + x.label);
    if (lad && steps.join('|') !== wantSteps.join('|')) return '道のりが「' + steps.join('|') + '」';
    // 道のりは高さ 700 以上だけ見せる（それより低い画面では1行だけ）
    const tall = Math.min(window.innerHeight, document.documentElement.clientHeight || window.innerHeight) >= 700;
    if (lad && !p.hasAttribute('data-cut') && !lad.hasAttribute('data-cut') && shown(p) && shown(lad) !== tall) return '道のりの見え方が高さ（700 以上で見せる）と合いません';
    if (/点|評価/.test(text(p))) return '目標の欄に評価の言葉か点数が出ています（U9）';
    return { ok: true, detail: goal.label + (want ? ' ' + want : '') + (lad && shown(lad) ? '・道のり ' + wantSteps.length + '段' : '') };
  };
  ui.registerSelfTest('試合：このあとの1行が view.goal の目標と距離（決着を伏せている段では伏せる。T-514）', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const goal = data.view.goal || null;
    const res = ui.goalPanelCheck(ctx.root, goal);
    if (res !== true && !(res && res.ok)) return res;
    const p = ctx.root.querySelector('[data-goal-panel]');
    if (!p) return res;
    const wrap = ctx.root.querySelector('.fi[data-fight]');
    const stage = wrap && wrap.getAttribute('data-fx');
    const hiding = stage === 'rounds' || stage === 'stakes';
    if (hiding && shown(p)) return '段 ' + stage + '（決着の前）なのに、このあとの欄が見えています';
    if (!hiding && !p.hasAttribute('data-cut') && !shown(p)) return 'このあとの欄が見えていません';
    // 名札は「このあと」、伸びの下
    const growth = ctx.root.querySelector('[data-fight-growth]');
    if (!growth || p.previousElementSibling !== growth) return 'このあとの欄が伸びのすぐ下にありません';
    return { ok: true, detail: res.detail + (hiding ? '（段 ' + stage + ' で伏せている）' : '') + (p.hasAttribute('data-cut') ? '（入りきらず省いた）' : '') };
  }, { screen: 'fight' });

  // 大一番の予告の段 stakes：大一番の試合だけ。段 stakes の見本は、重ね（data-fx-scene="stakes"）が1つあり、「大一番」の札・試合の種類と
  // ラウンド数・王座名（王座の懸かった試合）・相手の呼び方と名前・懸かるもの（fightStarted.stakes の label の順）が読め、上の帯は
  // 試合前の値で重ねの上に見え、重ねは主ボタンにかからない。ほかの段・演出のない見本には重ねがない（F3）。
  // 長さは timing の場面 stakes（動きを減らす設定では 0。ふつうより短い）で、押しっぱなしでは半分（HOLD_SCENES。D-140 (6)）
  ui.registerSelfTest('試合：大一番の予告の段 stakes は大一番だけ、相手と懸かるものが読める（T-514）', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const t = ui.timing.table().stakes;
    if (!t || !(t.normal > 0) || typeof t.reduced !== 'number' || !(t.reduced >= 0 && t.reduced < t.normal)) return 'timing の場面 stakes の値が ' + JSON.stringify(t);
    if (ui.timing.holdNames().indexOf('stakes') < 0) return '場面 stakes が押しっぱなしの半分（HOLD_SCENES）にありません';
    const s = eventOf(data, 'fightStarted');
    const wrap = ctx.root.querySelector('.fi[data-fight]');
    const stage = wrap && wrap.getAttribute('data-fx');
    const scenes = ctx.root.querySelectorAll('[data-fx-scene="stakes"]');
    const fx = data.draft && data.draft.fx;
    if (stage !== 'stakes') {
      if (scenes.length) return (stage ? '段 ' + stage : '演出のない画面') + 'に予告の重ねがあります';
      return { ok: true, detail: (stage ? '段 ' + stage : '演出なし') + '・timing stakes ' + t.normal + '/' + t.reduced + 'ms' };
    }
    if (!(s.opponent && s.big)) return '大一番でない試合に段 stakes があります';
    if (fx && fx.stage !== 'stakes') return 'data-fx が stakes（draft.fx.stage は ' + fx.stage + '）';
    if (scenes.length !== 1) return '予告の重ねが ' + scenes.length + '個';
    const sc = scenes[0];
    if (!shown(sc)) return '予告の重ねが見えていません';
    const tag = sc.querySelector('.fi-preview-tag');
    if (!tag || text(tag) !== Dopa.config.outlook.bigLabel) return '「大一番」の札が「' + text(tag) + '」';
    const kind = sc.querySelector('[data-preview-kind]');
    if (!kind || kind.getAttribute('data-preview-kind') !== s.kind || text(kind) !== s.label + s.rounds + 'R') return '試合の種類が「' + text(kind) + '」';
    const title = sc.querySelector('[data-preview-title]');
    if (!!title !== !!s.titleAtStake) return '王座名の有無が titleAtStake と違います';
    if (title) {
      const row = findKey(Dopa.config.career.titles, s.titleAtStake);
      const want = [data.view.boxer.weightClassLabel, row && row.label].filter(Boolean).join(' ');
      if (text(title) !== want) return '王座名が「' + text(title) + '」（' + want + ' のはず）';
    }
    const opp = sc.querySelector('[data-preview-opponent]');
    const kindRow = findKey(Dopa.config.fight.kinds, s.kind);
    if (!opp || text(opp) !== ((kindRow && kindRow.opponentLabel) || '') + s.opponent.name) return '相手が「' + text(opp) + '」';
    const st = Array.from(sc.querySelectorAll('[data-preview-stake]')).map((n) => n.getAttribute('data-preview-stake') + ':' + text(n)).join('|');
    const wantSt = stakesOfEv(s).map((x) => x.key + ':' + x.label).join('|');
    if (st !== wantSt) return '懸かるものが「' + st + '」（' + wantSt + ' のはず）';
    for (const n of [tag, kind, opp].concat(Array.from(sc.querySelectorAll('[data-preview-stake]')))) if (!visibleAt(n)) return '「' + text(n) + '」が読めません（隠れている）';
    const band = ctx.root.querySelector('[data-band]');
    if (!band || !band.hasAttribute('data-band-before')) return '段 stakes なのに帯が試合前の値（data-band-before）ではありません';
    if (!visibleAt(band)) return '上の帯が予告の重ねに隠れています';
    const primary = ctx.root.querySelector('[data-primary]');
    if (sc.getBoundingClientRect().bottom > primary.getBoundingClientRect().top + 1) return '予告の重ねが主ボタンにかかっています';
    return { ok: true, detail: text(kind) + '・' + text(opp) + '・' + stakesOfEv(s).map((x) => x.label).join('・') + '・timing stakes ' + t.normal + '/' + t.reduced + 'ms' };
  }, { screen: 'fight' });

  // ---- 1画面に収める詰め方と省いたもの（T-514。M5 の回14 の差し戻し：幅320×568 の、懸かるもの2つの12R の王座戦で段2・3を足した）----
  // 画面の fitToScreen と同じ測り方（表示領域の高さは innerHeight と html の clientHeight の小さいほう）
  const fitOver = () => {
    const doc = document.documentElement;
    return doc.scrollHeight > Math.min(window.innerHeight, doc.clientHeight || window.innerHeight) + 0.5;
  };
  const FIT_CLASSES = ['fi-fit1', 'fi-fit2', 'fi-fit3'];

  // 収まっている画面には付けない。付けたなら、いちばん上の段を外すと収まらない（外して測り、すぐ戻す）。段の印は段の数だけ重ねる
  ui.registerSelfTest('試合：詰め方（data-fit）は収まらないときだけ、段を重ねる（M5 の回14）', function (ctx) {
    const wrap = ctx.root.querySelector('.fi[data-fight]');
    if (!wrap) return '試合の画面（.fi[data-fight]）がありません';
    const level = wrap.getAttribute('data-fit');
    const cls = FIT_CLASSES.filter((c) => wrap.classList.contains(c));
    if (!level) return cls.length ? '詰めていないのに段の印 ' + cls.join(',') + ' があります' : { ok: true, detail: '詰めていない' };
    if (fitOver()) return '詰めても収まっていません（段' + level + '）';
    if (cls.join(',') !== FIT_CLASSES.slice(0, Number(level)).join(',')) return '段の印が ' + cls.join(',') + '（data-fit は ' + level + '）';
    const top = 'fi-fit' + level;
    wrap.classList.remove(top);
    const before = fitOver();
    wrap.classList.add(top);
    if (!before) return '段' + level + 'を外しても収まるのに詰めています';
    return { ok: true, detail: '段' + level + 'で収まった' + (wrap.getAttribute('data-omit') ? '（省いたもの ' + wrap.getAttribute('data-omit') + '）' : '') };
  }, { screen: 'fight' });

  // 省いてよいのは、このあとの欄の道のり（ladder）と、このあとの欄（goal）だけ。省いたものは data-cut で隠れていて、戻すと収まらない
  // （戻して測り、すぐ戻す）。懸かるもの・相手・ラウンドの行・結果・伸び・主ボタンは省かない（詰めて収める）
  ui.registerSelfTest('試合：省いたもの（data-omit）はこのあとの欄だけで、収まらないときだけ（M5 の回14）', function (ctx) {
    const wrap = ctx.root.querySelector('.fi[data-fight]');
    if (!wrap) return '試合の画面（.fi[data-fight]）がありません';
    const cutKeep = Array.from(wrap.querySelectorAll('[data-cut]')).filter((n) => !n.matches('[data-goal-panel], [data-goal-ladder]'));
    if (cutKeep.length) return '省いてはいけないもの（' + cutKeep.map((n) => n.className).join('・') + '）に data-cut があります';
    const keep = ['[data-band]', '.fi-stakes', '.fi-opp', '[data-fight-growth]', '[data-primary]'];
    for (const sel of keep) {
      const n = wrap.querySelector(sel);
      if (n && wrap.getAttribute('data-fx') !== 'stakes' && !shown(n) && !(sel === '[data-fight-growth]' && n.hasAttribute('data-fx-pending'))) return sel + ' が見えていません';
    }
    const omits = wrap.getAttribute('data-omit') ? wrap.getAttribute('data-omit').split(/\s+/) : [];
    if (!omits.length) return { ok: true, detail: '省いていない' };
    const goal = wrap.querySelector('[data-goal-panel]');
    const lad = goal && goal.querySelector('[data-goal-ladder]');
    const of = { goal: goal, ladder: lad };
    for (const name of omits) {
      if (!(name in of)) return '省いてはいけないもの ' + name + ' を省いています';
      if (!of[name] || !of[name].hasAttribute('data-cut')) return name + ' を省いたのに data-cut がありません';
    }
    if (fitOver()) return '省いても収まっていません';
    const out = [];
    for (const name of omits) {
      // 道のりは、このあとの欄の中なので、欄ごと戻して測る
      const list = name === 'ladder' ? [goal, lad] : [goal];
      const undo = list.filter((n) => n && n.hasAttribute('data-cut'));
      undo.forEach((n) => n.removeAttribute('data-cut'));
      const over = fitOver();
      undo.forEach((n) => n.setAttribute('data-cut', ''));
      if (!over) return name + ' を戻しても収まるのに省いています';
      out.push(name);
    }
    return { ok: true, detail: '省いた ' + out.join('・') + '（戻すと収まらない）' };
  }, { screen: 'fight' });
})(typeof globalThis !== 'undefined' ? globalThis : this);
