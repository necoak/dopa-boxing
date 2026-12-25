'use strict';
// 試合の画面だけの自己テスト（T-211。T-402 で演出の段〔draft.fx・data-fx〕と KO勝ちの光の項目を、T-422 で帯の試合前の値の項目を、
// T-407 で王座戦の勝利・防衛の場面の項目を足した）。検査用の1枚（dist/index.test.html）にだけ入る。
// 全画面に共通の項目は src/ui/selftest.js、登録口は src/ui/testapi.js。
// 正はイベント（Dopa.ui.game.current() の data.events の fightStarted・fightRound・fightResult・titleWon・titleDefended・titleLost）、
// view と config。画面がそれをそのまま出しているかを見る（言葉の表を写さない。D-059）。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = Dopa.ui,
    text = ui.textOf,
    test = (name, fn) => ui.registerSelfTest(name, fn, { screen: 'fight' }),
    ok = ui.ok,
    NO_STATE = ui.NO_STATE,
    q = ui.q,
    qa = ui.qa;

  function eventOf(data, type) {
    for (const ev of data.events || []) if (ev.type === type) return ev;
    return null;
  }

  function dataOf() {
    const data = ui.game.current();
    return data && eventOf(data, 'fightStarted') && eventOf(data, 'fightResult') ? data : null;
  }

  // ?fx=段[:step[:百分率]]（T-704。検査用の1枚だけ）：試合の見本を、演出の段で止めた形で描き直す（見本の draft.fx と同じ形）。
  // 百分率があれば、舞台（src/ui/ring.js）もその時刻で止めて出す（動きの長さは1ミリ秒）。例 ?screen=fight&preset=ko-win&fx=ko::50
  document.addEventListener('DOMContentLoaded', () => {
    const f = (new URLSearchParams(location.search).get('fx') || '').split(':');
    const data = ui.game.current();
    if (!f[0] || !ui.params || ui.params.screen !== 'fight' || !data) return;
    data.draft = Object.assign({}, data.draft, { fx: { stage: f[0], step: Number(f[1]) || 0, still: !!f[2] } });
    ui.show('fight', data, ui.params.preset);
    const ring = document.querySelector('.rg');
    if (ring) {
      // 舞台は枠で切る絵（overflow: hidden）なので、共通の「はみ出し」からは外し、枠そのものを下の項目（T-704）で見る
      ring.setAttribute('data-allow-overflow', '');
      for (const a of ring.getAnimations({ subtree: true })) {
        a.pause();
        a.currentTime = Number(f[2]) / 100;
      }
    }
  });

  // 決着を伏せている段（T-402 の rounds、T-514 の stakes、T-610 の card・skill）
  const HIDING = ['rounds', 'stakes', 'card', 'skill'];
  const recordText = (r) => (r.w || 0) + '勝' + (r.l || 0) + '敗' + (r.d || 0) + '分';
  const isChallenge = (started) => Dopa.config.career.titles.some((t) => t.fight === started.kind);
  const findKey = (list, key) => (list || []).filter((x) => x.key === key)[0] || null;

  // 試合の種類（アマは大会名）とラウンド数、相手の名前・スタイル・呼び方が fightStarted のまま。強さは対戦カードの下馬評の言い方
  // （opponent.strength は card.odds.label と同じ。M6-8）。T-610 から相手は対戦カード（.fi-card。parts.matchCard）の中
  test('試合：種類と相手が fightStarted のまま（強さは下馬評の言い方）', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態（試合のイベント）が読めません';
    const s = eventOf(data, 'fightStarted');
    const kind = text(q(ctx.root, '.fi-head [data-kind-label]'));
    if (!s.label || kind !== s.label) return '試合の種類が「' + kind + '」（fightStarted.label は ' + s.label + '）';
    const opp = q(ctx.root, '.fi-card [data-opponent]');
    if (!s.opponent) {
      if (q(ctx.root, '[data-opponent], [data-match-card]')) return 'アマの大会なのに相手か対戦カードが出ています';
      if (q(ctx.root, '[data-rounds]')) return 'アマの大会なのにラウンド数が出ています';
      const names = Dopa.config.amateur.tournaments.map((t) => t.label);
      if (names.indexOf(kind) < 0) return '大会名「' + kind + '」が config.amateur.tournaments にありません';
      return ok(kind);
    }
    if (text(q(ctx.root, '.fi-head [data-rounds]')) !== s.rounds + 'R') return 'ラウンド数が違います';
    if (!opp) return '相手が出ていません';
    if (text(q(opp, '[data-opponent-name]')) !== s.opponent.name) return '相手の名前が違います';
    if (text(q(opp, '[data-opponent-style]')) !== s.opponent.styleLabel) return '相手のスタイルが違います';
    const strength = text(q(ctx.root, '.fi-card [data-strength]'));
    if (strength !== s.opponent.strength) return '強さが「' + strength + '」（opponent.strength は ' + s.opponent.strength + '）';
    if (!Dopa.config.fight.strengthBands.some((b) => b.label === strength)) return '強さが config.fight.strengthBands の言い方ではありません';
    // 相手の呼び方：config.fight.kinds の fightStarted.kind の行の opponentLabel（T-226。E20。防衛戦かを画面で判定しない）
    const kindRow = findKey(Dopa.config.fight.kinds, s.kind);
    if (!kindRow || !kindRow.opponentLabel) return '試合の種類 ' + s.kind + ' の opponentLabel が config.fight.kinds にありません';
    const role = text(q(opp, '[data-opponent-role]'));
    if (role !== kindRow.opponentLabel) return '相手の呼び方が「' + role + '」（config.fight.kinds の ' + s.kind + ' は ' + kindRow.opponentLabel + '）';
    return ok(kind + '・' + role + ' ' + s.opponent.name + '・' + strength);
  });

  // 対戦カード（T-610。E44。D-142 (6)(7)）：プロの試合には対戦カードが1枚（.fi-card）。自分の名前とスタイルは view.boxer、
  // 戦力・攻守体の棒・下馬評（比と言葉とキー）・解説の一言は fightStarted.card のまま（計算し直さない。K5）。練習の前の下馬評
  // （card.before）は比が違うときだけ「前 → 今」で出る。解説と棒は入りきらないときだけ省いてよい（data-cut）
  test('試合：対戦カードが fightStarted.card のまま（戦力・攻守体・下馬評・解説。T-610）', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const s = eventOf(data, 'fightStarted');
    const cards = qa(ctx.root, '.fi-card');
    if (!s.opponent) return cards.length ? 'アマの大会に対戦カードがあります' : ok('アマ：対戦カードなし');
    if (!s.card) return 'プロの試合の fightStarted に card（E44）がありません';
    if (cards.length !== 1) return '対戦カードが ' + cards.length + '枚';
    const mc = cards[0];
    const c = s.card;
    const boxer = data.view.boxer || {};
    if (text(q(mc, '[data-mc-name="own"]')) !== boxer.name) return '自分の名前が「' + text(q(mc, '[data-mc-name="own"]')) + '」';
    if (text(q(mc, '[data-mc-style="own"]')) !== boxer.styleLabel) return '自分のスタイルが違います';
    for (const side of ['own', 'opponent']) {
      const p = text(q(mc, '[data-power="' + side + '"]'));
      if (p !== String(c[side].power)) return (side === 'own' ? '自分の' : '相手の') + '戦力が「' + p + '」（card は ' + c[side].power + '）';
    }
    const odds = q(mc, '[data-mc-odds]');
    if (!odds || odds.getAttribute('data-mc-odds') !== c.odds.key || mc.getAttribute('data-match-card') !== c.odds.key) return '下馬評のキーが ' + (odds && odds.getAttribute('data-mc-odds')) + '（card.odds.key は ' + c.odds.key + '）';
    if (text(q(odds, '[data-odds-text]')) !== c.odds.text) return '下馬評の比が「' + text(q(odds, '[data-odds-text]')) + '」（' + c.odds.text + '）';
    if (text(q(odds, '[data-odds-label]')) !== c.odds.label) return '下馬評の言葉が「' + text(q(odds, '[data-odds-label]')) + '」（' + c.odds.label + '）';
    const bf = q(odds, '[data-odds-before]');
    const wantBefore = !!(c.before && c.before.text && c.before.text !== c.odds.text);
    if (!!bf !== wantBefore) return '練習の前の下馬評の有無が違います（card.before ' + (c.before && c.before.text) + '）';
    if (bf && text(bf) !== c.before.text) return '練習の前の下馬評が「' + text(bf) + '」（' + c.before.text + '）';
    const bars = q(mc, '[data-mc-bars]');
    if (!bars) return '攻守体の棒がありません';
    for (const k of ['attack', 'defense', 'body']) {
      const row = q(bars, '[data-bar="' + k + '"]');
      if (!row) return '棒 ' + k + ' がありません';
      if (text(q(row, '[data-bar-own]')) !== String(c.own.bars[k]) || text(q(row, '[data-bar-opp]')) !== String(c.opponent.bars[k])) return '棒 ' + k + ' の数が card の bars と違います';
    }
    const cm = q(mc, '[data-mc-comment]');
    if (!!cm !== !!(c.commentary && c.commentary.text)) return '解説の一言の有無が card.commentary と違います';
    if (cm && (cm.getAttribute('data-mc-comment') !== c.commentary.key || text(cm).replace(/\s+/g, '').indexOf(c.commentary.text.replace(/\s+/g, '')) < 0)) return '解説の一言が「' + text(cm) + '」（' + c.commentary.text + '）';
    for (const n of [q(mc, '[data-power="own"]'), q(mc, '[data-power="opponent"]'), odds]) if (n.hasAttribute('data-cut') || !shown(n)) return '戦力か下馬評が見えていません';
    const cut = [bars, cm].filter((n) => n && n.hasAttribute('data-cut')).map((n) => (n === bars ? '棒' : Dopa.config.fight.cardLabels.comment));
    return ok('戦力 ' + c.own.power + ' 対 ' + c.opponent.power + '・下馬評 ' + (wantBefore ? c.before.text + '→' : '') + c.odds.text + ' ' + c.odds.label + (cut.length ? '（省いた：' + cut.join('・') + '）' : ''));
  });

  // ラウンドの行（T-610。M6-5）：fightRound と同じ数・順で、取った側の印（winner）、その側のダウンの数、起きたことの先頭
  // （happenings[0]。必殺技は config.skills の label）。採点・手数・被弾の数は出さない（行に R の数のほかの数字がない）。アマは行がない
  test('試合：ラウンドの行が fightRound のまま（印・ダウン・起きたこと）', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const rounds = (data.events || []).filter((ev) => ev.type === 'fightRound');
    const rows = qa(ctx.root, '.fi-rounds [data-round]');
    if (!eventOf(data, 'fightStarted').opponent) return rows.length === 0 ? ok('アマ：行なし') : 'アマの大会なのにラウンドの行があります';
    if (rows.length !== rounds.length || !rounds.length) return '行が ' + rows.length + '本（fightRound は ' + rounds.length + '）';
    let skills = 0;
    for (let i = 0; i < rounds.length; i++) {
      const r = rounds[i];
      const row = rows[i];
      if (row.getAttribute('data-round') !== String(r.round)) return i + 1 + '本目のラウンドの番号が違います';
      if (row.getAttribute('data-winner') !== r.winner || !q(row, '[data-mark="' + r.winner + '"]')) return r.round + 'R の印が ' + row.getAttribute('data-winner') + '（winner は ' + r.winner + '）';
      // 印と起きたことの言葉は config.fight.bout の markLabels・happeningLabels（回17b）
      const bw = Dopa.config.fight.bout;
      if (text(q(row, '[data-mark]')) !== bw.markLabels[r.winner]) return r.round + 'R の印が「' + text(q(row, '[data-mark]')) + '」（' + bw.markLabels[r.winner] + '）';
      if ((row.getAttribute('data-own-down') || '0') !== String(r.own.down || 0)) return r.round + 'R の自分のダウンが違います';
      if ((row.getAttribute('data-opp-down') || '0') !== String(r.opponent.down || 0)) return r.round + 'R の相手のダウンが違います';
      const hs = Array.from(qa(row, '[data-happen]'));
      const h0 = (r.happenings || [])[0];
      if (!h0) {
        if (hs.length) return r.round + 'R に起きたことのない行に札があります';
      } else {
        const f = hs[0];
        if (!f || f.getAttribute('data-happen') !== h0.key || f.getAttribute('data-side') !== h0.side) return r.round + 'R の起きたことの先頭が ' + (f && f.getAttribute('data-happen')) + '（happenings[0] は ' + h0.key + '・' + h0.side + '）';
        if (h0.key === 'skill') {
          const sk = findKey(Dopa.config.skills, h0.skill);
          if (!sk || f.getAttribute('data-skill') !== h0.skill || text(f).indexOf(sk.label) < 0) return r.round + 'R の必殺技が「' + text(f) + '」（' + (sk && sk.label) + '）';
        }
      }
      for (const f of hs) {
        const k = f.getAttribute('data-happen');
        if (!(r.happenings || []).some((h) => h.key === k && h.side === f.getAttribute('data-side') && (k !== 'skill' || h.skill === f.getAttribute('data-skill')))) return r.round + 'R の札 ' + k + ' が happenings にありません';
        if (k === 'skill') skills++;
        else if (text(f) !== (bw.happeningLabels[k] || {})[f.getAttribute('data-side')]) return r.round + 'R の札 ' + k + ' の言葉が「' + text(f) + '」';
      }
      if (/\d/.test(text(row).replace(/^\d+R/, ''))) return r.round + 'R の行に数（採点・手数・被弾）が出ています';
    }
    return ok(rows.length + '本' + (skills ? '・必殺技の札 ' + skills : ''));
  });

  // ---- ゲージ（T-610。M6-5。D-142 (8)）----
  // 両者の体力・スタミナ・メンタル。出している値：演出のない見た目は最後の fightRound の値、段 card・stakes は始まり（fightStarted.gauges）、
  // 段 rounds・skill は出た行（step）の終わりの値。数と棒の長さ（--v）が同じ値。低い印（data-low）は config のしきい値
  // （体力 fight.bout.mental.lowHp 以下、スタミナ fight.bout.gassedBelow 未満）。アマにはない
  const GAUGE_KEYS = ['hp', 'stamina', 'mental'];
  const gaugeWant = (data, stage, step) => {
    const s = eventOf(data, 'fightStarted');
    const rounds = (data.events || []).filter((ev) => ev.type === 'fightRound');
    const atRow = (n) => (n <= 0 ? s.gauges : { own: rounds[n - 1].own, opponent: rounds[n - 1].opponent });
    if (stage === 'card' || stage === 'stakes') return { v: atRow(0), n: 0 };
    if (stage === 'rounds' || stage === 'skill') {
      const n = Math.max(0, Math.min(rounds.length, Number(step) || 0));
      return { v: atRow(n), n: n };
    }
    return { v: atRow(rounds.length), n: rounds.length };
  };
  const lowWant = (key, value) => {
    const b = Dopa.config.fight.bout;
    if (key === 'hp') return value <= b.mental.lowHp;
    if (key === 'stamina') return value < b.gassedBelow;
    return false;
  };
  test('試合：両者のゲージ（体力・スタミナ・メンタル）が段の値のまま（T-610）', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const s = eventOf(data, 'fightStarted');
    const box = qa(ctx.root, '[data-gauges]');
    if (!s.opponent) return box.length ? 'アマの大会にゲージがあります' : ok('アマ：ゲージなし');
    if (!s.gauges) return 'プロの試合の fightStarted に gauges がありません';
    if (box.length !== 1) return 'ゲージが ' + box.length + '組';
    if (!shown(box[0])) return 'ゲージが見えていません';
    const wrap = q(ctx.root, '.fi[data-fight]');
    const stage = wrap.getAttribute('data-fx');
    if (ui.game.live(data) && stage) return ok('進行が描いた画面（段 ' + stage + ' の途中。値は時間で変わる）');
    const fx = data.draft && data.draft.fx;
    const want = gaugeWant(data, stage, fx && fx.step);
    if (box[0].getAttribute('data-gauge-step') !== String(want.n)) return 'ゲージの段が ' + box[0].getAttribute('data-gauge-step') + '（' + want.n + ' 行目の値のはず）';
    const out = [];
    for (const key of GAUGE_KEYS) {
      const row = q(box[0], '[data-gauge="' + key + '"]');
      if (!row) return 'ゲージ ' + key + ' がありません';
      if (text(q(row, '.fi-gauge-name')) !== Dopa.config.fight.bout.gaugeLabels[key]) return 'ゲージ ' + key + ' の名前が「' + text(q(row, '.fi-gauge-name')) + '」';
      for (const side of ['own', 'opponent']) {
        const v = want.v[side][key];
        const num = q(row, side === 'own' ? '[data-gauge-own]' : '[data-gauge-opp]');
        if (text(num) !== String(v)) return (side === 'own' ? '自分の ' : '相手の ') + key + ' が「' + text(num) + '」（' + v + ' のはず）';
        const fill = q(row, side === 'own' ? '.fi-gauge-track-own .fi-gauge-fill' : '.fi-gauge-track-opp .fi-gauge-fill');
        if (!fill || (fill.getAttribute('style') || '').indexOf('--v: ' + v + '%') < 0) return key + ' の棒の長さが値と違います';
        if (num.hasAttribute('data-low') !== lowWant(key, v)) return key + ' の低い印が ' + num.hasAttribute('data-low') + '（値 ' + v + '）';
      }
      out.push(want.v.own[key] + '/' + want.v.opponent[key]);
    }
    return ok((want.n ? want.n + 'R の終わり' : '始まり') + '・' + out.join('・'));
  });

  // ゲージと行が勝敗と食い違わない（T-610。M6-5 の決着の決まり）：画面に出た印とダウンと最後のゲージが、fightResult と合う。
  // KO・TKO（config.fight.results の ko）は、最後の行で負けた側のダウンが1以上で、行の数が fightResult.rounds。勝った側の体力は0でない。
  // 判定は、取った印の数の多い側が勝ち（同じ数ならダウン・当てた数で決まるので見ない）
  test('試合：ゲージと行が勝敗と食い違わない（T-610）', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const s = eventOf(data, 'fightStarted');
    if (!s.opponent) return ok('アマ：行なし');
    const r = eventOf(data, 'fightResult');
    const row = findKey(Dopa.config.fight.results, r.result);
    if (!row) return '結果 ' + r.result + ' が config.fight.results にありません';
    const rows = Array.from(qa(ctx.root, '.fi-rounds [data-round]'));
    const rounds = (data.events || []).filter((ev) => ev.type === 'fightRound');
    const last = rounds[rounds.length - 1];
    if (!last) return 'fightRound がありません';
    if (rows.length !== r.rounds) return '行が ' + rows.length + '本（fightResult.rounds は ' + r.rounds + '）';
    const loser = row.outcome === 'win' ? 'opponent' : row.outcome === 'loss' ? 'own' : null;
    if (row.ko) {
      if (!loser) return 'KO・TKO の結果に勝ち負けがありません';
      const attr = loser === 'own' ? 'data-own-down' : 'data-opp-down';
      if (!(Number(rows[rows.length - 1].getAttribute(attr)) >= 1)) return '決着の行に負けた側のダウンが出ていません';
      const winner = loser === 'own' ? 'opponent' : 'own';
      if (!(last[winner].hp > 0)) return '勝った側の体力が 0 です';
      return ok(r.label + '・決着の ' + last.round + 'R に' + (loser === 'own' ? '自分の' : '相手の') + 'ダウン・体力 ' + last.own.hp + '/' + last.opponent.hp);
    }
    const own = rows.filter((n) => n.getAttribute('data-winner') === 'own').length;
    const opp = rows.filter((n) => n.getAttribute('data-winner') === 'opponent').length;
    if (own > opp && row.outcome !== 'win') return '取ったラウンドが多い（' + own + '対' + opp + '）のに ' + r.label;
    if (opp > own && row.outcome !== 'loss') return '取られたラウンドが多い（' + own + '対' + opp + '）のに ' + r.label;
    if (last.own.hp <= 0 || last.opponent.hp <= 0) return '判定まで行ったのに体力が 0 の側があります';
    return ok(r.label + '・取った ' + own + '／取られた ' + opp);
  });

  // 決着のあとの一言（T-610。E45）：fightResult.comment があれば結果の箱の中に key と文のまま、null なら出さない。アマにはない
  test('試合：決着のあとの一言が fightResult.comment のまま（T-610）', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const s = eventOf(data, 'fightStarted');
    const r = eventOf(data, 'fightResult');
    const nodes = qa(ctx.root, '[data-after-comment]');
    const want = s.opponent && r.comment && r.comment.text ? r.comment : null;
    if (!want) return nodes.length ? '一言のない試合に決着のあとの一言があります' : ok('一言なし');
    if (nodes.length !== 1) return '決着のあとの一言が ' + nodes.length + '個';
    const n = nodes[0];
    if (!n.closest('[data-result-block]')) return '決着のあとの一言が結果の箱の中にありません';
    if (n.getAttribute('data-after-comment') !== want.key) return '一言のキーが ' + n.getAttribute('data-after-comment') + '（' + want.key + '）';
    if (text(n).replace(/\s+/g, '') !== want.text.replace(/\s+/g, '')) return '一言が「' + text(n) + '」（' + want.text + '）';
    return ok(want.key + '：' + text(n));
  });

  // 結果の言い方と終わったラウンド、王座のイベント（新王者・N度目の防衛・王座を失った）、ランキングの動き、伸び
  test('試合：結果・王座・ランキング・伸びが fightResult と王座のイベントのまま', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const s = eventOf(data, 'fightStarted');
    const r = eventOf(data, 'fightResult');
    const label = text(q(ctx.root, '[data-result-label]'));
    if (!r.label || label !== r.label) return '結果が「' + label + '」（fightResult.label は ' + r.label + '）';
    const fin = q(ctx.root, '[data-finish-round]');
    if (s.opponent && (!fin || text(fin) !== r.rounds + 'R')) return '終わったラウンドが違います';
    const won = eventOf(data, 'titleWon');
    const defended = eventOf(data, 'titleDefended');
    const lost = eventOf(data, 'titleLost');
    if (!!won !== !!q(ctx.root, '[data-title-won]')) return '新王者の知らせの有無が titleWon と違います';
    if (won && text(q(ctx.root, '[data-title-won] [data-title-name]')).indexOf(won.titleLabel) < 0) return '新王者の王座名に ' + won.titleLabel + ' がありません';
    if (!!defended !== !!q(ctx.root, '[data-title-defended]')) return '防衛の知らせの有無が titleDefended と違います';
    if (defended && text(q(ctx.root, '[data-defenses]')) !== defended.defenses + '度目の防衛') return '防衛の回数が違います';
    if (!!lost !== !!q(ctx.root, '[data-title-lost]')) return '王座を失った知らせの有無が titleLost と違います';
    const rank = q(ctx.root, '[data-rank-after]');
    if (!!(s.opponent && r.rankDelta) !== !!rank) return 'ランキングの動きの有無が fightResult.rankDelta と違います';
    if (rank && (rank.getAttribute('data-rank-after') !== String(r.rankAfter) || text(rank).indexOf(r.rankAfter + '位') < 0 || text(rank).indexOf(String(Math.abs(r.rankDelta))) < 0)) return 'ランキングの動きが違います';
    // 伸び：fightResult.growth の小さいほうと大きいほう（同じなら1つ）
    const vals = Object.keys(r.growth || {}).map((k) => Number(Number(r.growth[k]).toFixed(1)));
    const lo = Math.min.apply(null, vals);
    const hi = Math.max.apply(null, vals);
    const want = lo === hi ? '+' + lo : '+' + lo + '〜+' + hi;
    const g = text(q(ctx.root, '[data-growth-range]'));
    if (g !== want) return '伸びが「' + g + '」（fightResult.growth から ' + want + '）';
    // 色分け：config の行の outcome（プロは config.fight.results を fightResult.result で、アマは config.amateur.stages を
    // fightResult.stage で引く。T-226。E22）。目印 data-tone は loss を lose と書く（docs/api.md 9節）
    const row = s.opponent ? findKey(Dopa.config.fight.results, r.result) : Dopa.config.amateur.stages[r.stage];
    if (!row || !row.outcome) return '結果 ' + (s.opponent ? r.result : 'stage ' + r.stage) + ' の outcome が config にありません';
    const block = q(ctx.root, '[data-result-block]');
    const tone = block && block.getAttribute('data-tone');
    if (tone !== (row.outcome === 'loss' ? 'lose' : row.outcome)) return '色分けが ' + tone + '（config の outcome は ' + row.outcome + '）';
    return ok(label + '（' + tone + '）' + (won ? '・新王者' : '') + (defended ? '・' + defended.defenses + '度目の防衛' : '') + (rank ? '・' + text(rank) : '') + '・伸び ' + g);
  });

  // アマ：結果の段が config.amateur.stages を上から並べたもので、fightResult.stage の段に印
  test('試合：アマの結果の段が config.amateur.stages のまま', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const ladder = q(ctx.root, '[data-ladder]');
    if (eventOf(data, 'fightStarted').opponent) return ladder ? 'プロの試合に結果の段が出ています' : ok('プロ：段なし');
    if (!ladder) return '結果の段が出ていません';
    const r = eventOf(data, 'fightResult');
    const stages = Dopa.config.amateur.stages;
    const shown = Array.from(qa(ladder, '[data-stage]')).map(text);
    const want = stages.map((s) => s.label).reverse();
    if (shown.join('|') !== want.join('|')) return '段が「' + shown.join('・') + '」';
    const reached = qa(ladder, '[data-reached]');
    if (reached.length !== 1 || reached[0].getAttribute('data-stage') !== stages[r.stage].key) return '印の段が fightResult.stage と違います';
    const lic = q(ctx.root, '[data-license]');
    if (!!lic !== !!(r.license && stages[r.stage].license)) return 'ライセンスの知らせの有無が違います';
    if (lic && lic.getAttribute('data-license') !== r.license) return 'ライセンスのキーが違います';
    // ライセンスの言い方：config.amateur.licenseLabels（T-226。E21）
    if (lic && text(q(lic, '[data-license-label]')) !== Dopa.config.amateur.licenseLabels[r.license]) return 'ライセンスの言い方が「' + text(q(lic, '[data-license-label]')) + '」（config.amateur.licenseLabels と違います）';
    return ok(text(reached[0]) + (lic ? '・' + text(lic) : ''));
  });

  // 上の帯：戦績・KO・順位・距離の段階が、帯の値（ふだんは view。演出の段 rounds のあいだだけ fightResult.beforeFight。T-422）のまま
  // 帯が試合前の値であるべきか：見本は draft.fx.stage が rounds、進行が描いた画面は data-fx が rounds のとき（どちらも beforeFight があるとき）
  const bandBeforeWanted = (ctx, data) => {
    const r = eventOf(data, 'fightResult');
    if (!eventOf(data, 'fightStarted').opponent || !r.beforeFight) return false;
    // 決着を伏せている段：rounds と、大一番の予告の段 stakes（T-514）、対戦カードの段 card と必殺技のカットイン skill（T-610）
    const hiding = (stage) => HIDING.indexOf(stage) >= 0;
    if (ui.game.live(data)) {
      const wrap = q(ctx.root, '.fi[data-fight]');
      return !!wrap && hiding(wrap.getAttribute('data-fx'));
    }
    const fx = data.draft && data.draft.fx;
    return !!(fx && hiding(fx.stage));
  };
  function checkBand(ctx, values) {
    const c = values.career || {};
    const bands = qa(ctx.root, '[data-band]');
    if (bands.length !== 1) return '帯が ' + bands.length + '本';
    const rec = text(q(bands[0], '[data-record]'));
    if (rec !== recordText(c.record || {})) return '戦績が「' + rec + '」（' + recordText(c.record || {}) + ' のはず）';
    // KO の数（勝ちがあるときだけ出る。言い方は画面のまま、数だけを帯の値と突き合わせる）
    const ko = q(bands[0], '[data-ko]');
    const r = c.record || {};
    if (!!ko !== !!r.w) return 'KO の欄の有無が違います（勝ち ' + (r.w || 0) + '）';
    if (ko && (text(ko).match(/\d+/) || [''])[0] !== String(r.ko || 0)) return 'KO の数が「' + text(ko) + '」（' + (r.ko || 0) + ' のはず）';
    const ranking = q(bands[0], '[data-ranking]');
    const wantRanking = !!(c.ranked && !c.title && c.ranking > 0);
    if (!!ranking !== wantRanking) return '順位の有無が違います';
    if (ranking && (text(ranking) !== c.ranking + '位' || ranking.getAttribute('data-ranking') !== String(c.ranking))) return '順位が違います';
    const dist = text(q(bands[0], '[data-distance]'));
    if (dist !== (values.progress && values.progress.stage)) return '距離の段階が「' + dist + '」（' + (values.progress && values.progress.stage) + ' のはず）';
    return ok(rec + (ko ? '・' + text(ko) : '') + (ranking ? '・' + text(ranking) : '') + '・' + dist);
  }

  test('試合：上の帯（戦績・KO・順位・距離）が帯の値のまま（ふだんは view、段 rounds のあいだは beforeFight。T-422）', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const r = eventOf(data, 'fightResult');
    const before = bandBeforeWanted(ctx, data);
    const node = q(ctx.root, '[data-band]');
    if (!node) return '帯がありません';
    if (node.hasAttribute('data-band-before') !== before) return '試合前の目印 data-band-before が ' + node.hasAttribute('data-band-before') + '（' + before + ' のはず）';
    const res = checkBand(ctx, before ? r.beforeFight : data.view);
    if (res !== true && !(res && res.ok)) return (before ? '試合前の帯（beforeFight）：' : '帯（view）：') + res;
    return ok((before ? '試合前（beforeFight）' : '試合後（view）') + '・' + res.detail);
  });

  // 決着を伏せている見本（draft.fx.stage が rounds のプロの試合）は、beforeFight（E35）を持ち、帯が試合前の値（data-band-before）。
  // 見本の元の試合は、試合の前と後で戦績が違う（基準画像で試合前の値と分かる）。段 ko と draft.fx のない見本には目印がない
  test('試合：決着を伏せている段 rounds の見本は、帯が試合前の値（T-422。D-109）', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const fx = data.draft && data.draft.fx;
    const node = q(ctx.root, '[data-band]');
    if (!node) return '帯がありません';
    if (ui.game.live(data)) return ok('進行が描いた画面（上の項目で、段と帯の値を見る）');
    // T-514：大一番の予告の段 stakes も、T-610：対戦カードの段 card・カットイン skill も決着を伏せている段（帯は試合前の値）
    if (!fx || HIDING.indexOf(fx.stage) < 0) {
      if (node.hasAttribute('data-band-before')) return (fx ? '段 ' + fx.stage : '演出のない見本') + 'に試合前の帯の目印があります';
      return ok((fx ? '段 ' + fx.stage : '演出なし') + '：帯は試合後の値');
    }
    const r = eventOf(data, 'fightResult');
    if (!r.beforeFight) return '段 ' + fx.stage + ' の見本の fightResult に beforeFight（E35）がありません';
    if (!node.hasAttribute('data-band-before')) return '段 ' + fx.stage + ' の見本の帯に data-band-before がありません';
    const want = recordText(r.beforeFight.career.record);
    const rec = text(q(node, '[data-record]'));
    if (rec !== want) return '戦績が「' + rec + '」（beforeFight の ' + want + ' のはず）';
    if (want === recordText(data.view.career.record)) return '見本の元の試合の前と後で戦績が同じです（試合前の値と見分けられません）';
    return ok(rec + '（試合のあとは ' + recordText(data.view.career.record) + '）');
  });

  // 主ボタン「次へ」がいちばん下。王座に挑む試合だけ止まる印（data-stop）が付き、ほかは付かない
  test('試合：次へが主ボタンでいちばん下、止まるのは王座に挑む試合だけ', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const primary = ui.primaryOne(ctx.root);
    if (typeof primary === 'string') return primary;
    if (text(primary[0]) !== '次へ' || primary[0].getAttribute('data-action') !== 'next') return '主ボタンが「' + text(primary[0]) + '」';
    const below = ui.belowProblem(ctx.root, primary[0], '次へ');
    if (below) return below;
    const stop = !!q(ctx.root, '[data-stop]');
    const challenge = isChallenge(eventOf(data, 'fightStarted'));
    if (stop !== challenge) return '止まる印が ' + stop + '（王座に挑む試合か: ' + challenge + '）';
    return ok(challenge ? '王座に挑む試合：止まる' : '自動で進む試合');
  });

  // ?screen= で直接開いた画面（と見本）は、タップなしで進まない（K3）
  test('試合：直接開いたときは自動で進まない（K3）', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    if (!ctx.params || ctx.params.screen !== 'fight') return ok('進行で来た画面（直接開いていない）');
    if (ui.game.live(data)) return '直接開いたのに、進行が描いた data になっています';
    if (q(ctx.root, '[data-auto]')) return '直接開いたのに、自動で進む印があります';
    return ok('待ち時間 ' + ui.timing.wait('fight') + 'ms（進行で来たときだけ）');
  });

  // ---- 演出（T-402。docs/api.md 9節「演出（M4）」、docs/backlog.md M4 の F1〜F9）----
  // T-514 で大一番の予告の段 stakes を、T-610 で対戦カードの段 card と必殺技のカットインの段 skill を足した
  const FX_STAGES = ['stakes', 'card', 'rounds', 'skill', 'ko', 'belt', 'defended'];
  const FX_MARKS = '[data-fx-pending], [data-fx-new], [data-fx-flash]';
  const shown = (node) => {
    if (!node) return false;
    const cs = getComputedStyle(node);
    if (cs.display === 'none' || cs.visibility === 'hidden') return false;
    const r = node.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  // KO・TKO で倒された側（config.fight.results の ko と outcome。T-704）。ほかの決着は null
  const fallenOf = (data) => {
    const row = findKey(Dopa.config.fight.results, eventOf(data, 'fightResult').result);
    return row && row.ko ? (row.outcome === 'win' ? 'opponent' : 'own') : null;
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
  test('試合：演出の段（data-fx）が draft.fx のまま、出ている行の数が step（T-402）', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const wrap = q(ctx.root, '.fi[data-fight]');
    if (!wrap) return '試合の画面の入れ物がありません';
    const fx = data.draft && data.draft.fx;
    const stage = wrap.getAttribute('data-fx');
    const amateur = !eventOf(data, 'fightStarted').opponent;
    if (!fx) {
      if (ui.game.live(data)) {
        if (stage !== null && FX_STAGES.indexOf(stage) < 0) return '知らない段 ' + stage;
        return ok('進行が描いた画面' + (stage ? '（段 ' + stage + ' の途中）' : ''));
      }
      if (stage !== null) return 'draft.fx のない見本に data-fx="' + stage + '" があります';
      if (wrap.hasAttribute('data-fx-live') || wrap.hasAttribute('style')) return 'draft.fx のない見本が動いています（data-fx-live・style）';
      if (q(ctx.root, FX_MARKS)) return 'draft.fx のない見本に演出の途中の目印があります';
      const rows = qa(ctx.root, '[data-round]');
      for (const row of rows) if (!shown(row)) return row.getAttribute('data-round') + 'R の行が見えていません';
      if (!shown(q(ctx.root, '[data-result-block]'))) return '結果が見えていません';
      return ok('演出なし（結果まで出そろった見た目）');
    }
    if (amateur) return 'アマの大会の見本に draft.fx があります（アマには演出を付けない）';
    if (stage !== fx.stage) return 'data-fx が ' + stage + '（draft.fx.stage は ' + fx.stage + '）';
    if (wrap.hasAttribute('data-fx-live') || wrap.hasAttribute('data-auto')) return '見本なのに動いています';
    const rounds = (data.events || []).filter((ev) => ev.type === 'fightRound');
    const rows = Array.prototype.slice.call(qa(ctx.root, '[data-round]'));
    const visible = rows.filter(shown).map((n) => n.getAttribute('data-round'));
    const pre = fx.stage === 'stakes' || fx.stage === 'card';
    const mid = fx.stage === 'rounds' || fx.stage === 'skill';
    const want = mid ? Math.max(0, Math.min(rounds.length, Number(fx.step) || 0)) : pre ? 0 : rounds.length;
    if (visible.length !== want) return '出ている行が ' + visible.length + '本（' + want + '本のはず）';
    if (visible.join(',') !== rounds.slice(0, want).map((r) => String(r.round)).join(',')) return '出ている行が ' + visible.join(',') + 'R（1Rから順のはず）';
    const block = q(ctx.root, '[data-result-block]');
    const growth = q(ctx.root, '[data-fight-growth]');
    if (pre || mid) {
      if (shown(block)) return '段 ' + fx.stage + ' なのに決着（結果）が出ています';
      if (shown(growth)) return '段 ' + fx.stage + ' なのに伸びが出ています';
      if (pre) {
        if (q(ctx.root, '[data-fx-flash], [data-fx-new]')) return '段 ' + fx.stage + ' に光・新しい行の目印があります';
        return ok('段 ' + fx.stage + '・ラウンドの行 0本／' + rounds.length + '本・結果は伏せて高さ ' + Math.round(block.getBoundingClientRect().height) + 'px');
      }
      // 伏せている結果の箱は高さを取ってある（出たときに画面がずれない）
      if (!(block.getBoundingClientRect().height > 0)) return '伏せている結果の箱の高さがありません（出たときに画面がずれます）';
      const fresh = qa(ctx.root, '[data-fx-new]');
      if (want > 0 && (fresh.length !== 1 || fresh[0].getAttribute('data-round') !== visible[visible.length - 1])) return 'いちばん新しい行の目印（data-fx-new）が最後に出た行にありません';
      if (q(ctx.root, '[data-fx-flash]')) return '段 ' + fx.stage + ' に KO の光があります';
      return ok('段 ' + fx.stage + '・出た行 ' + want + '本／' + rounds.length + '本・結果は伏せて高さ ' + Math.round(block.getBoundingClientRect().height) + 'px');
    }
    if (!shown(block) || !shown(growth)) return '段 ' + fx.stage + ' なのに決着か伸びが出ていません';
    if (q(ctx.root, '[data-fx-pending], [data-fx-new]')) return '段 ' + fx.stage + ' に伏せた行・新しい行の目印が残っています';
    return ok('段 ' + fx.stage + '・行 ' + want + '本と決着');
  });

  // KO勝ちの光（段 ko）：光るのは config.fight.results の fightResult.result の行の ko が真で outcome が win のときだけ（E34）。
  // 光っている結果の箱（data-fx-flash="ko"）は金色に光り（box-shadow）、結果の言い方が読める（見えていて、上に何も重ならない）
  test('試合：KO勝ちの光は KO勝ちのときだけで、結果の言い方が読める（T-402）', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const fx = data.draft && data.draft.fx;
    const flash = qa(ctx.root, '[data-fx-flash]');
    const r = eventOf(data, 'fightResult');
    if (!fx || fx.stage !== 'ko') {
      if (flash.length) return '段 ko でないのに光の目印（data-fx-flash）があります';
      return ok(fx ? '段 ' + fx.stage : '演出なし');
    }
    // KO負けの段 ko（T-704。?fx=ko で開いたとき）は光らない
    if (fallenOf(data) === 'own') return flash.length ? 'KO負けなのに光の目印（data-fx-flash）があります' : ok('KO負け：光らない');
    if (!koWinOf(data)) return '結果 ' + r.result + ' は KO勝ちではない（config.fight.results の ko と outcome）のに段 ko です';
    if (flash.length !== 1 || !flash[0].hasAttribute('data-result-block') || flash[0].getAttribute('data-fx-flash') !== 'ko') return '光の目印が結果の箱にありません';
    if (getComputedStyle(flash[0]).boxShadow === 'none') return '結果の箱が光っていません';
    const label = q(flash[0], '[data-result-label]');
    if (!shown(label) || text(label) !== r.label) return '結果の言い方「' + r.label + '」が見えていません';
    const b = label.getBoundingClientRect();
    const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
    if (!hit || !(label === hit || label.contains(hit))) return '結果の言い方の上に、ほかの要素が重なっています';
    return ok(text(label) + '（' + r.result + '）が光っている');
  });

  // 試合の舞台（T-704。src/ui/ring.js）：出てよいのは、進行が動かしている演出か ?fx= の見本の、段 rounds・skill・ko だけ（1つだけ）。
  // 帯とゲージのあいだに収まり、主ボタンにかからない。自分は左・相手は右。倒れて終わるのは倒された側だけ（段 ko）
  test('試合：舞台は演出の段のあいだだけで、帯・ゲージ・主ボタンに重ならない（T-704）', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const wrap = q(ctx.root, '.fi[data-fight]');
    const rings = qa(document, '.rg');
    const stage = wrap.getAttribute('data-fx');
    const fx = data.draft && data.draft.fx;
    const may = ['rounds', 'skill', 'ko'].indexOf(stage) >= 0 && (wrap.hasAttribute('data-fx-live') || !!(fx && fx.still));
    if (!may) return rings.length ? (stage ? '段 ' + stage : '演出のない見た目') + 'に舞台があります' : ok('舞台なし');
    if (stage === 'ko' && !fallenOf(data)) return rings.length ? 'KO・TKO でないのに段 ko に舞台があります' : ok('KO・TKO でない：舞台なし');
    if (rings.length !== 1) return '舞台が ' + rings.length + '個';
    const ring = rings[0];
    if (getComputedStyle(ring).display === 'none') return ok('置く高さがないので出さない');
    const b = ring.getBoundingClientRect();
    const band = q(ctx.root, '[data-band]').getBoundingClientRect();
    const gauges = q(ctx.root, '.fi-gauges').getBoundingClientRect();
    const primary = q(ctx.root, '[data-primary]').getBoundingClientRect();
    if (b.top < band.bottom - 0.5) return '舞台が帯に重なっています';
    if (b.bottom > gauges.top + 0.5) return '舞台がゲージに重なっています';
    if (b.bottom > primary.top) return '舞台が主ボタンに重なっています';
    if (b.left < -0.5 || b.right > document.documentElement.clientWidth + 0.5) return '舞台が横にはみ出しています';
    if (getComputedStyle(ring).overflow !== 'hidden') return '舞台が枠で切れていません';
    const names = Array.prototype.map.call(qa(ring, 'span'), text).join('/');
    const want = data.view.boxer.name + '/' + eventOf(data, 'fightStarted').opponent.name;
    if (names !== want) return '名前が「' + names + '」（' + want + ' のはず）';
    const mid = (sel) => {
      const r = q(ring, sel + ' > g > .j').getBoundingClientRect();
      return r.left + r.width / 2;
    };
    if (!(mid('.own') < mid('.opp'))) return '自分が左にいません';
    return ok('段 ' + stage + '：' + Math.round(b.width) + '×' + Math.round(b.height) + 'px・ゲージまで ' + (gauges.top - b.bottom).toFixed(1) + 'px');
  });

  // 長さは Dopa.ui.timing の場面 round・ko（F2）：どちらも動きを減らす設定の値が、ふつうの値より短い
  test('試合：演出の長さは timing の round・ko・koLoss・belt・defended で、動きを減らす設定では短い（T-402・T-407）', function () {
    const table = ui.timing.table();
    const out = [];
    for (const name of ['round', 'ko', 'koLoss', 'belt', 'defended']) {
      const row = table[name];
      if (!row) return 'timing に場面 ' + name + ' がありません';
      if (!(row.normal > 0)) return name + ' のふつうの値が ' + row.normal;
      if (typeof row.reduced !== 'number' || !(row.reduced >= 0 && row.reduced < row.normal)) return name + ' の動きを減らす設定の値が ' + row.reduced + '（' + row.normal + ' より短いはず）';
      out.push(name + ' ' + row.normal + '/' + row.reduced + 'ms');
    }
    return ok(out.join('・'));
  });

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
  test('試合：王座戦の勝利の場面に王座の名前、防衛の場面に防衛の回数（T-407）', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const wrap = q(ctx.root, '.fi[data-fight]');
    if (!wrap) return '試合の画面の入れ物がありません';
    const scenes = qa(ctx.root, '[data-fx-scene]');
    const stage = wrap.getAttribute('data-fx');
    const won = eventOf(data, 'titleWon');
    const defended = eventOf(data, 'titleDefended');
    const want = stage === 'belt' || stage === 'defended' ? stage : null;
    if (!want) {
      // 大一番の予告の段 stakes（T-514）・対戦カードの段 card・カットインの段 skill（T-610）の重ねは下の項目で見る
      const others = Array.prototype.filter.call(scenes, (n) => !(['stakes', 'card', 'skill'].indexOf(stage) >= 0 && n.getAttribute('data-fx-scene') === stage));
      if (others.length) return (stage ? '段 ' + stage : '演出のない画面') + 'に場面の重ね（data-fx-scene）があります';
      return ok((stage ? '段 ' + stage : '演出なし') + '：場面の重ねなし' + (won ? '（王座戦の勝利）' : defended ? '（防衛の成功）' : ''));
    }
    if (eventOf(data, 'titleLost')) return '王座を失った期に段 ' + want + ' があります';
    if (want === 'belt' && !won) return '王座戦の勝利（titleWon）のない期に段 belt があります';
    if (want === 'defended' && !defended) return '防衛の成功（titleDefended）のない期に段 defended があります';
    if (scenes.length !== 1 || scenes[0].getAttribute('data-fx-scene') !== want) return '段 ' + want + ' の場面の重ねが ' + scenes.length + '個';
    const scene = scenes[0];
    if (!shown(scene)) return '場面の重ねが見えていません';
    // 帯は試合後の値で、重ねの上に見える。KO の光は消えている
    const band = q(ctx.root, '[data-band]');
    if (!band || band.hasAttribute('data-band-before')) return '決着のあとの段なのに帯が試合前の値（data-band-before）です';
    if (!visibleAt(band)) return '上の帯が場面の重ねに隠れています';
    if (q(ctx.root, '[data-fx-flash]')) return '段 ' + want + ' に KO の光が残っています';
    const primary = q(ctx.root, '[data-primary]');
    if (scene.getBoundingClientRect().bottom > primary.getBoundingClientRect().top + 1) return '場面の重ねが主ボタンにかかっています';
    const art = q(scene, '[data-belt-art] svg');
    if (!art || !shown(art)) return 'ベルトの絵がありません';
    const weight = (data.view.boxer && data.view.boxer.weightClassLabel) || '';
    if (want === 'belt') {
      const title = q(scene, '[data-scene-title]');
      if (!title || title.getAttribute('data-scene-title') !== won.title || text(title) !== won.titleLabel) return '王座の名前が「' + text(title) + '」（titleWon.titleLabel は ' + won.titleLabel + '）';
      const cls = q(scene, '[data-scene-class]');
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
      return ok(weight + ' ' + text(title) + '・ベルト ' + Math.round(art.getBoundingClientRect().width) + '×' + Math.round(art.getBoundingClientRect().height) + 'px');
    }
    const count = q(scene, '[data-scene-defenses]');
    if (!count || count.getAttribute('data-scene-defenses') !== String(defended.defenses) || text(count) !== defended.defenses + '度目の防衛') return '防衛の回数が「' + text(count) + '」（titleDefended.defenses は ' + defended.defenses + '）';
    const started = eventOf(data, 'fightStarted');
    const kind = findKey(Dopa.config.fight.kinds, started.kind);
    const role = q(scene, '[data-scene-opponent-role]');
    if (!kind || !role || text(role) !== kind.opponentLabel) return '相手の呼び方が「' + text(role) + '」（config.fight.kinds の ' + started.kind + ' は ' + (kind && kind.opponentLabel) + '）';
    const opp = q(scene, '[data-scene-opponent]');
    if (!opp || text(opp).indexOf(started.opponent.name) < 0) return '相手の名前「' + started.opponent.name + '」がありません';
    const title = q(scene, '[data-scene-title]');
    if (!title || title.getAttribute('data-scene-title') !== defended.title || text(title).indexOf(defended.titleLabel) < 0) return '王座の名前「' + defended.titleLabel + '」がありません';
    for (const node of [count, role, title]) if (!shown(node) || !visibleAt(node)) return '「' + text(node) + '」が読めません（隠れている）';
    return ok(text(count) + '・' + text(role) + ' ' + started.opponent.name);
  });

  // ---- 懸かるもの・大一番・勝ち負けの分け・このあと・予告の段（T-514。ユーザーの意見 D-138。docs/api.md 7節 E36〜E38）----
  // 正は fightStarted の stakes・big、イベント（titleWon・promoted）、view.goal と config.outlook（言葉の表を写さない。D-059）
  const bigKeysOf = () => (Dopa.config.outlook && Dopa.config.outlook.bigStakes) || [];
  const stakesOfEv = (s) => (s && s.opponent && Array.isArray(s.stakes) ? s.stakes : []);

  // 懸かるものの1行：fightStarted.stakes の label が並んだ順のまま（なければ行がない）。アマの大会にはない。
  // 大一番（big）なら見出しに data-big と「大一番」の札（config.outlook.bigLabel）、そうでなければどちらもない。
  // 勧告のおそれ（adviceRisk）があるときだけ、行に data-must-win とピンチの札（config.outlook.pinchLabel）
  test('試合：懸かるものの1行と大一番の見出しが fightStarted の stakes・big のまま（T-514）', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const s = eventOf(data, 'fightStarted');
    const stakes = stakesOfEv(s);
    const row = qa(ctx.root, '[data-stakes]');
    if (!s.opponent && (s.stakes !== undefined || s.big !== undefined)) return 'アマの大会の fightStarted に stakes・big があります（E38）';
    if (s.opponent && (!Array.isArray(s.stakes) || typeof s.big !== 'boolean')) return 'プロの試合の fightStarted に stakes・big がありません（E38）';
    if (!stakes.length) {
      if (row.length) return '懸かるもののない試合に懸かるものの行があります';
    } else {
      if (row.length !== 1) return '懸かるものの行が ' + row.length + '本';
      const items = Array.from(qa(row[0], '[data-stake]'));
      const got = items.map((n) => n.getAttribute('data-stake') + ':' + text(n)).join('|');
      const want = stakes.map((x) => x.key + ':' + x.label).join('|');
      if (got !== want) return '懸かるものが「' + got + '」（fightStarted.stakes は ' + want + '）';
      for (const n of items) if (!shown(n)) return '「' + text(n) + '」が見えていません';
      // 見出しの下（見出しのすぐ次の要素）
      const head = q(ctx.root, '.fi-head');
      if (!head || head.nextElementSibling !== row[0]) return '懸かるものの行が見出しのすぐ下にありません';
      const risk = stakes.some((x) => x.key === 'adviceRisk');
      if (row[0].hasAttribute('data-must-win') !== risk) return '負けられない一戦の印 data-must-win が ' + row[0].hasAttribute('data-must-win') + '（勧告のおそれ ' + risk + '）';
      const tag = q(row[0], '[data-pinch-tag]');
      if (!!tag !== risk) return 'ピンチの札の有無が勧告のおそれと違います';
      if (tag && text(tag) !== Dopa.config.outlook.pinchLabel) return 'ピンチの札が「' + text(tag) + '」（config.outlook.pinchLabel は ' + Dopa.config.outlook.pinchLabel + '）';
    }
    const head = q(ctx.root, '.fi-head');
    const bigTag = q(ctx.root, '.fi-head [data-big-tag]');
    const big = !!(s.opponent && s.big);
    if (!head || head.hasAttribute('data-big') !== big) return '見出しの大一番の印 data-big が ' + (head && head.hasAttribute('data-big')) + '（fightStarted.big は ' + big + '）';
    if (!!bigTag !== big) return '「大一番」の札の有無が fightStarted.big と違います';
    if (bigTag && text(bigTag) !== Dopa.config.outlook.bigLabel) return '「大一番」の札が「' + text(bigTag) + '」';
    // big は stakes に config.outlook.bigStakes のどれかがあるとき（E37）
    if (s.opponent && big !== stakes.some((x) => bigKeysOf().indexOf(x.key) >= 0)) return 'fightStarted.big と stakes（config.outlook.bigStakes）が合いません';
    return ok((stakes.length ? stakes.map((x) => x.label).join('・') : '懸かるものなし') + (big ? '（大一番）' : ''));
  });

  // 大一番の結果：data-big-result は大一番の試合だけ。懸かったもの（config.outlook.bigStakes にあるもの）に届いたか（王座は titleWon、
  // 昇格は promoted の to が stake.to、ランカー入りは promoted の to が ranked）で win・loss。win は届いた札（昇格は級の label、
  // ランカー入りは config.outlook.recapEvents.ranked。王座は今の「新王者」の札）、loss は届かなかったものの「〇〇ならず」
  // （config.outlook.missed）の札。ふつうの試合には印も札もない
  test('試合：大一番の結果（届いた札・「〇〇ならず」の札）がイベントと config.outlook のまま（T-514）', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const s = eventOf(data, 'fightStarted');
    const block = q(ctx.root, '[data-result-block]');
    if (!block) return '結果の箱がありません';
    const mark = block.getAttribute('data-big-result');
    const missedEls = Array.from(qa(ctx.root, '[data-missed]'));
    const gotEls = Array.from(qa(ctx.root, '[data-big-got]'));
    if (!(s.opponent && s.big)) {
      if (mark !== null || missedEls.length || gotEls.length) return 'ふつうの試合に大一番の結果の印か札があります';
      return ok('ふつうの試合（結果の大きさと色は今のまま）');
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
          if (!cls || text(q(n, '[data-got-class]')) !== cls.label) return '昇格の札の級が「' + text(q(n, '[data-got-class]')) + '」';
        } else if (key === 'ranked' && text(n) !== Dopa.config.outlook.recapEvents.ranked) return 'ランカー入りの札が「' + text(n) + '」';
      }
      if (got.some((x) => x.key === 'title') && !q(ctx.root, '[data-title-won]')) return '王座に届いたのに新王者の札がありません';
      return ok('届いた：' + got.map((x) => x.key).join('・'));
    }
    if (gotEls.length) return '届かなかったのに届いた札があります';
    const wantMissed = bigStakes.map((x) => x.key + ':' + Dopa.config.outlook.missed[x.key]).join('|');
    const shownMissed = missedEls.map((n) => n.getAttribute('data-missed') + ':' + text(n)).join('|');
    if (shownMissed !== wantMissed) return '「ならず」の札が「' + shownMissed + '」（' + wantMissed + ' のはず）';
    return ok('届かなかった：' + missedEls.map(text).join('・'));
  });

  // このあと：view.goal があれば、目標の言い方（goal.label）と距離（view.goal と config.outlook.stepUnits から。画面の parts.goalLeft と
  // 同じ決まりをここに書いて突き合わせる。opts.noChance は挑戦の声の%を出さない形で、再起戦の残りは出す）。道のりは goal.ladder の段と状態のまま。決着を伏せている段（stakes・rounds）では伏せる。
  // view.goal がなければ欄がない
  const goalLeftWant = (goal) => {
    const units = Dopa.config.outlook.stepUnits;
    if (goal.steps && goal.steps.length) return 'あと' + goal.steps.map((x) => x.left + (units[x.kind] || '')).join('か') + (goal.more ? 'など' : '');
    if (typeof goal.termsLeft === 'number') return 'あと' + goal.termsLeft + units.terms;
    // 再起戦のあいだ（goal.comeback。T-611）は挑戦の声の%の代わりに「再起戦 あと1勝」（「再起戦」は config.career.comebackLabel）
    if (typeof goal.chance === 'number') return goal.comeback ? Dopa.config.career.comebackLabel + ' あと' + goal.comeback.left + units.wins : Math.round(goal.chance * 100) + '%';
    if (typeof goal.nextChoiceIn === 'number') return '選択まで あと' + goal.nextChoiceIn + units.terms;
    return '';
  };
  ui.goalPanelCheck = function (root, goal, opts) {
    const o = opts || {};
    const panels = qa(root, '[data-goal-panel]');
    if (!goal) return panels.length ? 'view.goal がないのに目標の欄があります' : ok('目標の欄なし（view.goal なし）');
    if (panels.length !== 1) return '目標の欄が ' + panels.length + '個';
    const p = panels[0];
    const labelEl = q(p, '[data-goal]');
    if (!labelEl || labelEl.getAttribute('data-goal') !== goal.key || text(labelEl) !== goal.label) return '目標が「' + text(labelEl) + '」（view.goal.label は ' + goal.label + '）';
    let want = goalLeftWant(goal);
    if (o.noChance && typeof goal.chance === 'number' && !goal.comeback && !(goal.steps && goal.steps.length) && typeof goal.termsLeft !== 'number') want = '';
    const leftEl = q(p, '[data-goal-left]');
    if (text(leftEl) !== want) return '距離が「' + text(leftEl) + '」（' + (want || 'なし') + ' のはず）';
    const lad = q(p, '[data-goal-ladder]');
    const steps = Array.from(qa(p, '[data-ladder-step]')).map((n) => n.getAttribute('data-ladder-step') + ':' + n.getAttribute('data-state') + ':' + text(n));
    const wantSteps = (goal.ladder || []).map((x) => x.key + ':' + x.state + ':' + x.label);
    if (lad && steps.join('|') !== wantSteps.join('|')) return '道のりが「' + steps.join('|') + '」';
    // 道のりは高さ 700 以上だけ見せる（それより低い画面では1行だけ）
    const tall = ui.area().height >= 700;
    if (lad && !p.hasAttribute('data-cut') && !lad.hasAttribute('data-cut') && shown(p) && shown(lad) !== tall) return '道のりの見え方が高さ（700 以上で見せる）と合いません';
    if (/点|評価/.test(text(p))) return '目標の欄に評価の言葉か点数が出ています（U9）';
    return ok(goal.label + (want ? ' ' + want : '') + (lad && shown(lad) ? '・道のり ' + wantSteps.length + '段' : ''));
  };
  test('試合：このあとの1行が view.goal の目標と距離（決着を伏せている段では伏せる。T-514）', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const goal = data.view.goal || null;
    const res = ui.goalPanelCheck(ctx.root, goal);
    if (res !== true && !(res && res.ok)) return res;
    const p = q(ctx.root, '[data-goal-panel]');
    if (!p) return res;
    const wrap = q(ctx.root, '.fi[data-fight]');
    const stage = wrap && wrap.getAttribute('data-fx');
    const hiding = HIDING.indexOf(stage) >= 0;
    if (hiding && shown(p)) return '段 ' + stage + '（決着の前）なのに、このあとの欄が見えています';
    if (!hiding && !p.hasAttribute('data-cut') && !shown(p)) return 'このあとの欄が見えていません';
    // 名札は「このあと」、伸びの下
    const growth = q(ctx.root, '[data-fight-growth]');
    if (!growth || p.previousElementSibling !== growth) return 'このあとの欄が伸びのすぐ下にありません';
    return ok(res.detail + (hiding ? '（段 ' + stage + ' で伏せている）' : '') + (p.hasAttribute('data-cut') ? '（入りきらず省いた）' : ''));
  });

  // 大一番の予告の段 stakes：大一番の試合だけ。段 stakes の見本は、重ね（data-fx-scene="stakes"）が1つあり、「大一番」の札・試合の種類と
  // ラウンド数・王座名（王座の懸かった試合）・相手の呼び方と名前・懸かるもの（fightStarted.stakes の label の順）が読め、上の帯は
  // 試合前の値で重ねの上に見え、重ねは主ボタンにかからない。ほかの段・演出のない見本には重ねがない（F3）。
  // 長さは timing の場面 stakes（動きを減らす設定では 0。ふつうより短い）で、押しっぱなしでは半分（HOLD_SCENES。D-140 (6)）
  test('試合：大一番の予告の段 stakes は大一番だけ、相手と懸かるものが読める（T-514）', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const t = ui.timing.table().stakes;
    if (!t || !(t.normal > 0) || typeof t.reduced !== 'number' || !(t.reduced >= 0 && t.reduced < t.normal)) return 'timing の場面 stakes の値が ' + JSON.stringify(t);
    if (ui.timing.holdNames().indexOf('stakes') < 0) return '場面 stakes が押しっぱなしの半分（HOLD_SCENES）にありません';
    const s = eventOf(data, 'fightStarted');
    const wrap = q(ctx.root, '.fi[data-fight]');
    const stage = wrap && wrap.getAttribute('data-fx');
    const scenes = qa(ctx.root, '[data-fx-scene="stakes"]');
    const fx = data.draft && data.draft.fx;
    if (stage !== 'stakes') {
      if (scenes.length) return (stage ? '段 ' + stage : '演出のない画面') + 'に予告の重ねがあります';
      return ok((stage ? '段 ' + stage : '演出なし') + '・timing stakes ' + t.normal + '/' + t.reduced + 'ms');
    }
    if (!(s.opponent && s.big)) return '大一番でない試合に段 stakes があります';
    if (fx && fx.stage !== 'stakes') return 'data-fx が stakes（draft.fx.stage は ' + fx.stage + '）';
    if (scenes.length !== 1) return '予告の重ねが ' + scenes.length + '個';
    const sc = scenes[0];
    if (!shown(sc)) return '予告の重ねが見えていません';
    const tag = q(sc, '.fi-preview-tag');
    if (!tag || text(tag) !== Dopa.config.outlook.bigLabel) return '「大一番」の札が「' + text(tag) + '」';
    const kind = q(sc, '[data-preview-kind]');
    if (!kind || kind.getAttribute('data-preview-kind') !== s.kind || text(kind) !== s.label + s.rounds + 'R') return '試合の種類が「' + text(kind) + '」';
    const title = q(sc, '[data-preview-title]');
    if (!!title !== !!s.titleAtStake) return '王座名の有無が titleAtStake と違います';
    if (title) {
      const row = findKey(Dopa.config.career.titles, s.titleAtStake);
      const want = [data.view.boxer.weightClassLabel, row && row.label].filter(Boolean).join(' ');
      if (text(title) !== want) return '王座名が「' + text(title) + '」（' + want + ' のはず）';
    }
    // 相手は重ねの中の対戦カード（T-610。parts.matchCard）：呼び方・名前、下馬評の言葉
    const opp = q(sc, '[data-match-card] [data-opponent]');
    const kindRow = findKey(Dopa.config.fight.kinds, s.kind);
    if (!opp || text(q(opp, '[data-opponent-role]')) !== ((kindRow && kindRow.opponentLabel) || '') || text(q(opp, '[data-opponent-name]')) !== s.opponent.name) return '相手が「' + text(opp) + '」';
    if (text(q(sc, '[data-match-card] [data-odds-label]')) !== s.card.odds.label) return '予告の下馬評が「' + text(q(sc, '[data-match-card] [data-odds-label]')) + '」';
    const st = Array.from(qa(sc, '[data-preview-stake]')).map((n) => n.getAttribute('data-preview-stake') + ':' + text(n)).join('|');
    const wantSt = stakesOfEv(s).map((x) => x.key + ':' + x.label).join('|');
    if (st !== wantSt) return '懸かるものが「' + st + '」（' + wantSt + ' のはず）';
    for (const n of [tag, kind, q(opp, '[data-opponent-name]')].concat(Array.from(qa(sc, '[data-preview-stake]')))) if (!visibleAt(n)) return '「' + text(n) + '」が読めません（隠れている）';
    const band = q(ctx.root, '[data-band]');
    if (!band || !band.hasAttribute('data-band-before')) return '段 stakes なのに帯が試合前の値（data-band-before）ではありません';
    if (!visibleAt(band)) return '上の帯が予告の重ねに隠れています';
    const primary = q(ctx.root, '[data-primary]');
    if (sc.getBoundingClientRect().bottom > primary.getBoundingClientRect().top + 1) return '予告の重ねが主ボタンにかかっています';
    return ok(text(kind) + '・' + text(opp) + '・' + stakesOfEv(s).map((x) => x.label).join('・') + '・timing stakes ' + t.normal + '/' + t.reduced + 'ms');
  });

  // ---- 対戦カードの段 card・必殺技のカットイン skill・ピンチの札の位置（T-610。D-142 (5)(6)(7)、D-144 (13)、宿題 qa の (d)）----
  // 長さは timing の場面 card・skill（動きを減らす設定では 0。ふつうより短い）で、押しっぱなしでは半分（HOLD_SCENES）。
  // 大一番の予告 stakes は対戦カードを含むので、段 card は大一番でないプロの試合だけ
  test('試合：対戦カードの段 card は大一番でないプロの試合だけ、カードが読める（T-610）', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const out = [];
    for (const name of ['card', 'skill']) {
      const t = ui.timing.table()[name];
      if (!t || !(t.normal > 0) || t.reduced !== 0) return 'timing の場面 ' + name + ' の値が ' + JSON.stringify(t) + '（動きを減らす設定では 0）';
      if (ui.timing.holdNames().indexOf(name) < 0) return '場面 ' + name + ' が押しっぱなしの半分（HOLD_SCENES）にありません';
      out.push(name + ' ' + t.normal + '/' + t.reduced + 'ms');
    }
    const s = eventOf(data, 'fightStarted');
    const wrap = q(ctx.root, '.fi[data-fight]');
    const stage = wrap && wrap.getAttribute('data-fx');
    const scenes = qa(ctx.root, '[data-fx-scene="card"]');
    if (stage !== 'card') {
      if (scenes.length) return (stage ? '段 ' + stage : '演出のない画面') + 'に対戦カードの重ねがあります';
      return ok((stage ? '段 ' + stage : '演出なし') + '・' + out.join('・'));
    }
    if (!s.opponent || s.big || !s.card) return '大一番かアマの大会（か card のない試合）に段 card があります';
    if (scenes.length !== 1) return '対戦カードの重ねが ' + scenes.length + '個';
    const sc = scenes[0];
    if (!shown(sc)) return '対戦カードの重ねが見えていません';
    const kind = q(sc, '[data-preview-kind]');
    if (!kind || text(kind) !== s.label + s.rounds + 'R') return '試合の種類が「' + text(kind) + '」';
    if (q(sc, '.fi-preview-tag, [data-preview-stake]')) return '大一番でない試合の重ねに「大一番」の札か懸かるものがあります';
    const mc = q(sc, '[data-match-card]');
    if (!mc || mc.getAttribute('data-match-card') !== s.card.odds.key) return '重ねに対戦カード（下馬評のキー ' + s.card.odds.key + '）がありません';
    const reads = [q(mc, '[data-opponent-name]'), q(mc, '[data-mc-name="own"]'), q(mc, '[data-power="own"]'), q(mc, '[data-power="opponent"]'), q(mc, '[data-odds-text]')];
    for (const n of reads) if (!n || !visibleAt(n)) return '「' + text(n) + '」が読めません（隠れている）';
    if (text(q(mc, '[data-power="opponent"]')) !== String(s.card.opponent.power)) return '重ねの相手の戦力が違います';
    if (s.card.commentary && !q(mc, '[data-mc-comment]')) return '重ねに解説の一言がありません';
    const band = q(ctx.root, '[data-band]');
    if (!band || !band.hasAttribute('data-band-before')) return '段 card なのに帯が試合前の値（data-band-before）ではありません';
    if (!visibleAt(band)) return '上の帯が対戦カードの重ねに隠れています';
    const primary = q(ctx.root, '[data-primary]');
    if (sc.getBoundingClientRect().bottom > primary.getBoundingClientRect().top + 1) return '対戦カードの重ねが主ボタンにかかっています';
    return ok(text(kind) + '・' + s.opponent.name + '・' + s.card.odds.text + '・' + out.join('・'));
  });

  // カットイン：段 skill の見本は、出た行（step）の自分の必殺技（happenings の key が skill で side が own）の名前（config.skills の label）が
  // 大きく読め、「必殺技」の札と系統（config.skillLines）がある。重ねは1つで主ボタンにかからない。ほかの段にはない
  test('試合：必殺技のカットインは段 skill だけ、出た技の名前が読める（T-610）', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const wrap = q(ctx.root, '.fi[data-fight]');
    const stage = wrap && wrap.getAttribute('data-fx');
    const scenes = qa(ctx.root, '[data-fx-scene="skill"]');
    if (stage !== 'skill') return scenes.length ? (stage ? '段 ' + stage : '演出のない画面') + 'にカットインがあります' : ok((stage ? '段 ' + stage : '演出なし') + '：カットインなし');
    if (scenes.length !== 1) return 'カットインが ' + scenes.length + '個';
    const fx = data.draft && data.draft.fx;
    if (ui.game.live(data) && !fx) return ok('進行が描いた画面（段 skill の途中）');
    const rounds = (data.events || []).filter((ev) => ev.type === 'fightRound');
    const r = rounds[(Number(fx && fx.step) || 0) - 1];
    if (!r) return '段 skill の step ' + (fx && fx.step) + ' の行がありません';
    const keys = (r.happenings || []).filter((h) => h.key === 'skill' && h.side === 'own').map((h) => h.skill);
    if (!keys.length) return r.round + 'R に自分の必殺技が出ていないのに段 skill です';
    const sc = scenes[0];
    const names = Array.from(qa(sc, '[data-cutin-name]'));
    if (names.map((n) => n.getAttribute('data-cutin-name')).join(' ') !== keys.join(' ')) return 'カットインの技が ' + names.map((n) => n.getAttribute('data-cutin-name')).join(' ') + '（' + keys.join(' ') + ' のはず）';
    for (const n of names) {
      const sk = findKey(Dopa.config.skills, n.getAttribute('data-cutin-name'));
      if (!sk || text(n) !== sk.label) return '技の名前が「' + text(n) + '」（' + (sk && sk.label) + '）';
      if (!shown(n) || !visibleAt(n)) return '技の名前「' + text(n) + '」が読めません';
      if (parseFloat(getComputedStyle(n).fontSize) < 24) return '技の名前が大きくありません（' + getComputedStyle(n).fontSize + '）';
    }
    const first = findKey(Dopa.config.skills, keys[0]);
    const line = findKey(Dopa.config.skillLines, first.line);
    if (!line || text(q(sc, '.fi-cutin-line')) !== line.label) return '系統の言い方が「' + text(q(sc, '.fi-cutin-line')) + '」';
    const primary = q(ctx.root, '[data-primary]');
    if (sc.getBoundingClientRect().bottom > primary.getBoundingClientRect().top + 1) return 'カットインが主ボタンにかかっています';
    // その行は出ていて、いちばん新しい行（data-fx-new）
    const row = q(ctx.root, '.fi-rounds [data-round="' + r.round + '"]');
    if (!row || !row.hasAttribute('data-fx-new')) return r.round + 'R の行がいちばん新しい行になっていません';
    return ok(r.round + 'R・' + names.map(text).join('・') + '（' + line.label + '）');
  });

  // ピンチの札の位置（宿題 qa の (d)）：札は「負けると…」の行（stakes の adviceRisk）のすぐ前で、札と行は1つの折れない組
  // （data-stake-group="adviceRisk"）。ほかの懸かるもの（「勝てば王者」など）には付かない
  test('試合：ピンチの札は「負けると…」の行（adviceRisk）に付く（T-610。宿題 qa の (d)）', function (ctx) {
    const data = dataOf();
    if (!data) return NO_STATE;
    const tags = qa(ctx.root, '.fi-stakes [data-pinch-tag]');
    const risk = stakesOfEv(eventOf(data, 'fightStarted')).some((x) => x.key === 'adviceRisk');
    if (!risk) return tags.length ? '勧告のおそれのない試合にピンチの札があります' : ok('ピンチの札なし');
    if (tags.length !== 1) return 'ピンチの札が ' + tags.length + '個';
    const tag = tags[0];
    const next = tag.nextElementSibling;
    if (!next || next.getAttribute('data-stake') !== 'adviceRisk') return 'ピンチの札のすぐ後ろが「負けると…」の行ではありません';
    const group = tag.parentElement;
    if (!group || group.getAttribute('data-stake-group') !== 'adviceRisk' || !group.hasAttribute('data-nowrap')) return '札と「負けると…」の行が1つの組になっていません';
    const tb = tag.getBoundingClientRect();
    const nb = next.getBoundingClientRect();
    if (Math.abs(tb.top + tb.height / 2 - (nb.top + nb.height / 2)) > 4 || tb.right > nb.left + 1) return '札と「負けると…」が同じ行に並んでいません';
    return ok(text(tag) + ' ' + text(next));
  });

  // ---- 1画面に収める詰め方と省いたもの（T-514。M5 の回14 の差し戻し：幅320×568 の、懸かるもの2つの12R の王座戦で段2・3を足した）----
  // 画面の fitToScreen と同じ測り方
  const fitOver = ui.tooTall;
  const FIT_CLASSES = ['fi-fit1', 'fi-fit2', 'fi-fit3'];
  // 詰め方と省き方は、出そろった見た目で測って決める（演出の段も、本物の演出と同じ省き方・詰め方のまま。T-610）。
  // 演出の途中の見本は、畳んだ行・伏せたもの（data-fx-pending）をいったん開いて測り、すぐ戻す
  const fullLook = (wrap, fn) => {
    const pend = Array.from(qa(wrap, '[data-fx-pending]'));
    pend.forEach((n) => n.removeAttribute('data-fx-pending'));
    try {
      return fn();
    } finally {
      pend.forEach((n) => n.setAttribute('data-fx-pending', ''));
    }
  };

  // 収まっている画面には付けない。付けたなら、いちばん上の段を外すと収まらない（外して測り、すぐ戻す）。段の印は段の数だけ重ねる
  test('試合：詰め方（data-fit）は収まらないときだけ、段を重ねる（M5 の回14）', function (ctx) {
    const wrap = q(ctx.root, '.fi[data-fight]');
    if (!wrap) return '試合の画面（.fi[data-fight]）がありません';
    const level = wrap.getAttribute('data-fit');
    const cls = FIT_CLASSES.filter((c) => wrap.classList.contains(c));
    if (!level) return cls.length ? '詰めていないのに段の印 ' + cls.join(',') + ' があります' : ok('詰めていない');
    if (fitOver()) return '詰めても収まっていません（段' + level + '）';
    if (cls.join(',') !== FIT_CLASSES.slice(0, Number(level)).join(',')) return '段の印が ' + cls.join(',') + '（data-fit は ' + level + '）';
    const top = 'fi-fit' + level;
    const before = fullLook(wrap, () => {
      if (fitOver()) return 'full';
      wrap.classList.remove(top);
      const over = fitOver();
      wrap.classList.add(top);
      return over;
    });
    if (before === 'full') return '出そろった見た目で収まっていません（段' + level + '）';
    if (!before) return '段' + level + 'を外しても収まるのに詰めています';
    return ok('段' + level + 'で収まった' + (wrap.getAttribute('data-omit') ? '（省いたもの ' + wrap.getAttribute('data-omit') + '）' : ''));
  });

  // 省いてよいのは、このあとの欄の道のり（ladder）と、このあとの欄（goal）と、対戦カードの解説の一言（comment）と攻守体の棒（bars）だけ
  // （T-610 で comment・bars を足した）。省いたものは data-cut で隠れていて、戻すと収まらない（戻して測り、すぐ戻す。このあとの欄は段3 で。T-518）。
  // 懸かるもの・対戦カードの名前と戦力と下馬評・ゲージ・ラウンドの行・結果・伸び・主ボタンは省かない（詰めて収める）
  test('試合：省いたもの（data-omit）はこのあとの欄と対戦カードの解説・棒だけで、収まらないときだけ（M5 の回14・T-610）', function (ctx) {
    const wrap = q(ctx.root, '.fi[data-fight]');
    if (!wrap) return '試合の画面（.fi[data-fight]）がありません';
    const cutKeep = Array.from(qa(wrap, '[data-cut]')).filter((n) => !n.matches('[data-goal-panel], [data-goal-ladder], .fi-card [data-mc-comment], .fi-card [data-mc-bars]'));
    if (cutKeep.length) return '省いてはいけないもの（' + cutKeep.map((n) => n.className).join('・') + '）に data-cut があります';
    const keep = ['[data-band]', '.fi-stakes', '.fi-card [data-mc-side="opponent"]', '.fi-card [data-mc-odds]', '[data-gauges]', '[data-fight-growth]', '[data-primary]'];
    for (const sel of keep) {
      const n = q(wrap, sel);
      if (n && wrap.getAttribute('data-fx') !== 'stakes' && !shown(n) && !(sel === '[data-fight-growth]' && n.hasAttribute('data-fx-pending'))) return sel + ' が見えていません';
    }
    const omits = wrap.getAttribute('data-omit') ? wrap.getAttribute('data-omit').split(/\s+/) : [];
    if (!omits.length) return ok('省いていない');
    const goal = q(wrap, '[data-goal-panel]');
    const lad = goal && q(goal, '[data-goal-ladder]');
    const of = { goal: goal, ladder: lad, comment: q(wrap, '.fi-card [data-mc-comment]'), bars: q(wrap, '.fi-card [data-mc-bars]') };
    for (const name of omits) {
      if (!(name in of)) return '省いてはいけないもの ' + name + ' を省いています';
      if (!of[name] || !of[name].hasAttribute('data-cut')) return name + ' を省いたのに data-cut がありません';
    }
    if (fitOver()) return '省いても収まっていません';
    if (fullLook(wrap, fitOver)) return '出そろった見た目で、省いても収まっていません';
    const out = [];
    for (const name of omits) {
      // 道のりは、このあとの欄の中なので、欄ごと戻して測る。このあとの欄は、ほかの省けるものを省き、段3 まで詰めて測る
      // （T-518。「このあと」は段を足し直して入るなら戻す。省くのは段3 でも入らないときだけ）
      const top = name === 'goal';
      const list = name === 'ladder' ? [goal, lad] : [of[name]];
      const undo = list.filter((n) => n && n.hasAttribute('data-cut'));
      const cut = top ? [lad, of.comment, of.bars].filter((n) => n && !n.hasAttribute('data-cut')) : [];
      const cls = top ? FIT_CLASSES.filter((c) => !wrap.classList.contains(c)) : [];
      const over = fullLook(wrap, () => {
        undo.forEach((n) => n.removeAttribute('data-cut'));
        cut.forEach((n) => n.setAttribute('data-cut', ''));
        cls.forEach((c) => wrap.classList.add(c));
        const o = fitOver();
        cls.forEach((c) => wrap.classList.remove(c));
        cut.forEach((n) => n.removeAttribute('data-cut'));
        undo.forEach((n) => n.setAttribute('data-cut', ''));
        return o;
      });
      if (!over) return name + (top ? ' を段3 まで詰めれば戻しても収まるのに省いています' : ' を戻しても収まるのに省いています');
      out.push(name);
    }
    return ok('省いた ' + out.join('・') + '（戻すと収まらない' + (out.indexOf('goal') < 0 ? '' : '。このあとは段3 でも') + '）');
  });

  // ラウンドの行の札（印・起きたこと）は、その行の中に収まり、上下の行に重ならない（回21b。D-160 (2)：起きたことを2つ以上
  // 並べてよいが、札は重ねない）。出ている行だけを見る（畳んだ行は display:none）。どのサイズ・詰め方の段でも
  test('試合：ラウンドの行の札が行からはみ出さず、上下で重ならない（回21b）', function (ctx) {
    const rows = Array.from(qa(ctx.root, '.fi-rounds .fi-row')).filter(shown);
    if (!rows.length) return ok('ラウンドの行なし');
    const chips = [];
    let min = Infinity;
    for (const row of rows) {
      const rr = row.getBoundingClientRect();
      for (const c of qa(row, '.fi-mark, .fi-happen')) {
        if (!shown(c)) continue;
        const r = c.getBoundingClientRect();
        const sp = Math.min(r.top - rr.top, rr.bottom - r.bottom);
        min = Math.min(min, sp);
        if (sp < -0.5) return row.getAttribute('data-round') + 'R の札「' + c.textContent + '」が行から ' + (-sp).toFixed(1) + 'px はみ出しています（札 ' + r.height.toFixed(1) + 'px／行 ' + rr.height.toFixed(1) + 'px）';
        chips.push({ round: row.getAttribute('data-round'), r: r, text: c.textContent });
      }
    }
    for (const a of chips) {
      for (const b of chips) {
        if (a.round === b.round) continue;
        const v = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
        const h = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
        if (v > 0.5 && h > 0.5) return a.round + 'R の札「' + a.text + '」と ' + b.round + 'R の札「' + b.text + '」が ' + v.toFixed(1) + 'px 重なっています';
      }
    }
    return ok('行 ' + rows.length + '・札 ' + chips.length + '（行の端までの残りの最小 ' + (chips.length ? min.toFixed(1) : '-') + 'px）');
  });

  // 場面の幕（ベルト・防衛の .fi-cere、予告・対戦カードの .fi-preview）の下の端は、主ボタンの上のすき間ちょうど（幕と主ボタンの
  // あいだから下の中身がのぞかない。詰め方の段・高さの段で、すき間と主ボタンの高さが変わっても。回21b）
  test('試合：場面の幕の下の端が主ボタンのすぐ上（下の中身がのぞかない。回21b）', function (ctx) {
    const wrap = q(ctx.root, '.fi[data-fight]');
    const veil = wrap && q(wrap, ':scope > .fi-cere, :scope > .fi-preview');
    if (!veil) return ok('幕なし');
    const next = q(wrap, '[data-primary]');
    const gap = parseFloat(getComputedStyle(wrap).rowGap) || 0;
    const d = next.getBoundingClientRect().top - veil.getBoundingClientRect().bottom;
    if (Math.abs(d - gap) > 0.5) return '幕の下の端から主ボタンまで ' + d.toFixed(1) + 'px（すき間は ' + gap + 'px）';
    return ok('幕と主ボタンのあいだ ' + d.toFixed(1) + 'px');
  });
})(globalThis);
