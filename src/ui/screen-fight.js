'use strict';
// 試合の画面（T-211。企画書8節「試合」「アマ（高校）の大会」「試合の演出」、12節「王座」、17節「画面一覧」の試合・王座戦・防衛戦、V2）。
// プレイ中の画面（360×560 にも1画面で収める）。局面は term のまま（spin が返したイベントから描く。docs/api.md 4節・6節）。
// 上から、上の帯（src/ui/band.js。完了条件2）、試合の種類と相手、ラウンドごとの行、結果、いちばん下に「次へ」（主ボタン）。
//
// - 中身（完了条件1）：最後のスピンのイベント（game.events）の fightStarted・fightRound・fightResult・titleWon・titleDefended・
//   titleLost をそのまま出す。数を計算し直さない（K5）。伸びは表示のためだけに丸め、能力ごとに違えば「最小〜最大」で出す
//   - 種類：fightStarted.label（「6回戦」「国内王座戦」「防衛戦」。アマは大会名「拳聖旗」など）とラウンド数（rounds）。
//     王座が懸かる試合（titleAtStake）は王座名（階級名つき。config.weightClasses と config.career.titles の label）
//   - 相手（プロだけ）：名前、スタイル（styleLabel）、強さの言い方（opponent.strength。数字にしない）。防衛戦は config.labels.defenseOpponent（「指名挑戦者」。L8）
//   - ラウンドの行（プロだけ）：fightRound の round、own.punches（手数）、opponent.landed（被弾）、ダウン（own.down なら「自分」、
//     opponent.down なら「相手」）。7本以上は2列（左が前半、右が後半）に分けて、12R でも 360×560 に収める
//   - 結果：fightResult.label と、終わったラウンド（rounds）。通算の戦績（record）、ランキングの動き（王座の懸からない試合で
//     rankAfter があるとき。rankDelta の向きで「上昇」「後退」「変わらず」）、伸び（growth）
//   - 王座：titleWon は「新王者」、titleDefended は「N度目の防衛」、titleLost は「王座を失った」。王座戦に負けたときは「王座に届かず」
//   - アマ：大会名、結果の段（fightResult.label）、ライセンスの知らせ（fightResult.license があるとき。言い方は config.labels.licenses。L7）、伸び。相手とラウンドの行はない
//   - 内部の点数（試合力など）は出さない（K9。アマの fightResult.rounds の相手の数も出さない）
// - 流れ（完了条件3・4）：練習の画面が、止まったリールを見せ終えたとき（src/ui/screen-practice.js の leave）、最後のスピンの
//   イベントに試合（fightStarted）があれば、進行の game.fightShowing を立ててこの画面へ移る。試合のない期（noFight）は
//   fightStarted がないので、この画面を出さない（完了条件5）。
//   game.fightShowing が立っているとき：
//     ふつうの試合・アマの大会・防衛戦 → src/ui/timing.js の fightShow の時間が経つと、タップなしで game.go()（次の期の練習か、
//       止まる画面）。主ボタンの下に残り時間の細い帯を出す。「次へ」を押せばすぐ進む
//     王座に挑む試合（titleAtStake があり、防衛戦でない） → 結果で止まり、「次へ」（主ボタン）で game.go()
//   ?screen= で開いたとき（ctx.boot）は自動で進まない（K3）。「次へ」は game.go()
// - ラウンドが進む動き、光、振動は M4（完了条件6）

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  const BAND = ui.band.TEXT;
  const TEXT = {
    amateur: 'アマの大会',
    roundsOf: (n) => n + 'R',
    opponent: '相手',
    strength: '強さ',
    head: { round: 'R', punches: '手数', taken: '被弾', down: 'ダウン' },
    down: { own: '自分', opponent: '相手' },
    finish: (n) => n + 'R',
    record: '通算',
    ko: BAND.ko,
    ranking: 'ランキング',
    rankPos: BAND.rankPos,
    rankMove: (d) => (d > 0 ? d + 'つ上昇' : d < 0 ? Math.abs(d) + 'つ後退' : '変わらず'),
    growth: '伸び',
    growthAll: '全能力',
    growthNone: 'なし',
    titleWon: '新王者',
    titleDefended: (n) => n + '度目の防衛',
    titleLost: '王座を失った',
    titleMissed: '王座に届かず',
    license: 'ライセンス',
    next: '次へ',
  };

  // 画面に出す言い方の置き場（config.labels。docs/api.md 7節 L7・L8）
  function labels() {
    const c = Dopa.config;
    return (c && c.labels) || {};
  }

  // 勝ち・負け・分け（見た目の色を分けるだけ。fightResult.result の名前の終わりで見る）
  function outcomeOf(key) {
    const k = String(key || '');
    if (/Win$/.test(k)) return 'win';
    if (/Loss$/.test(k)) return 'loss';
    return 'draw';
  }

  // 伸び（+N）。表示のためだけに小数1桁で丸める
  function growthText(v) {
    return '+' + String(Number(Number(v || 0).toFixed(1)));
  }

  // fightResult.growth（能力ごとの伸び）の見せ方。どれも同じなら「全能力 +N」、違えば「全能力 +A〜+B」、全部0なら「なし」
  function growthLine(growth) {
    const vals = Object.keys(growth || {}).map((k) => Number(Number(growth[k] || 0).toFixed(1)));
    if (!vals.length || vals.every((v) => v === 0)) return TEXT.growthNone;
    const lo = Math.min.apply(null, vals);
    const hi = Math.max.apply(null, vals);
    return TEXT.growthAll + ' ' + (lo === hi ? growthText(lo) : growthText(lo) + '〜' + growthText(hi));
  }

  function find(list, key) {
    return (list || []).filter((x) => x && x.key === key)[0] || null;
  }

  // 王座名（階級名つき）。weightClass と title は王座のイベントか試合の進行の key
  function titleName(config, weightClass, title, titleLabel) {
    const wc = find(config.weightClasses, weightClass);
    const t = find((config.career || {}).titles, title);
    return BAND.title(wc ? wc.label : null, titleLabel || (t ? t.label : title));
  }

  // 最後の操作のイベントから、試合の中身を引く。試合がなければ（試合のない期・練習だけ）null
  function read(events) {
    let started = null;
    let result = null;
    let won = null;
    let defended = null;
    let lost = null;
    const rounds = [];
    (events || []).forEach((e) => {
      if (!e) return;
      if (e.type === 'fightStarted') started = e;
      if (e.type === 'fightRound') rounds.push(e);
      if (e.type === 'fightResult') result = e;
      if (e.type === 'titleWon') won = e;
      if (e.type === 'titleDefended') defended = e;
      if (e.type === 'titleLost') lost = e;
    });
    if (!started || !result || result.result === 'noFight') return null;
    const amateur = started.kind === 'amateur';
    const defense = started.kind === 'defense';
    return {
      started,
      result,
      rounds,
      won,
      defended,
      lost,
      amateur,
      defense,
      // 王座に挑む試合（国内・環太平洋・世界の王座戦）：結果で止まる（完了条件4）
      challenge: !!started.titleAtStake && !defense,
    };
  }

  // ラウンドの行を1列に並べる本数の上限（見た目の数。これを超えたら2列に分ける。ゲームの数値ではない）
  const COLUMN_ROWS = 6;

  ui.fightText = { TEXT, read, outcomeOf, growthLine, growthText, titleName };

  function render(root, ctx) {
    const P = ui.parts;
    const game = ctx.game;
    const config = ctx.config;
    if (!game) throw new Error('進行（Dopa.ui.game）が読めていません');
    game.ensure();
    const fight = read(game.events);
    if (!fight) throw new Error('最後の操作のイベントに試合がありません');
    const view = game.view();
    const live = !ctx.boot && game.fightShowing !== null && game.fightShowing === game.state;
    const s = fight.started;
    const r = fight.result;

    const page = P.el('div', 'screen fight');
    page.setAttribute('data-kind', s.kind);
    page.setAttribute('data-outcome', fight.amateur ? 'amateur' : outcomeOf(r.result));
    if (fight.challenge) page.setAttribute('data-challenge', '');

    // ---- 上の帯（完了条件2） ----
    page.appendChild(ui.band.render(view));

    // ---- 試合の種類と相手 ----
    const head = P.el('section', 'fight-head');
    const kindRow = P.el('div', 'fight-kind-row');
    if (fight.amateur) {
      const k = P.el('span', 'fight-kind fight-kind-ama', TEXT.amateur);
      k.setAttribute('data-label', '');
      k.setAttribute('data-nowrap', '');
      kindRow.appendChild(k);
      const t = P.el('span', 'fight-tour', s.label);
      t.setAttribute('data-tournament', '');
      t.setAttribute('data-nowrap', '');
      kindRow.appendChild(t);
    } else {
      const k = P.el('span', 'fight-kind' + (s.titleAtStake ? ' is-title' : ''), s.label);
      k.setAttribute('data-fight-kind', s.kind);
      k.setAttribute('data-label', '');
      k.setAttribute('data-nowrap', '');
      kindRow.appendChild(k);
      const rn = P.el('span', 'fight-rounds-total', TEXT.roundsOf(s.rounds));
      rn.setAttribute('data-nowrap', '');
      kindRow.appendChild(rn);
      if (s.titleAtStake) {
        const ev = fight.won || fight.defended || fight.lost;
        const name = titleName(config, ev ? ev.weightClass : (view.boxer || {}).weightClass, s.titleAtStake, ev ? ev.titleLabel : null);
        const tn = P.el('span', 'fight-title-name', name);
        tn.setAttribute('data-title-name', '');
        tn.setAttribute('data-nowrap', '');
        kindRow.appendChild(tn);
      }
    }
    head.appendChild(kindRow);

    if (!fight.amateur && s.opponent) {
      const opp = P.el('div', 'fight-opponent');
      opp.setAttribute('data-opponent', '');
      const oh = P.el('span', 'fight-opp-head', fight.defense ? labels().defenseOpponent : TEXT.opponent);
      oh.setAttribute('data-label', '');
      oh.setAttribute('data-nowrap', '');
      if (fight.defense) oh.setAttribute('data-challenger', '');
      opp.appendChild(oh);
      const on = P.el('span', 'fight-opp-name', s.opponent.name);
      on.setAttribute('data-opponent-name', '');
      on.setAttribute('data-nowrap', '');
      opp.appendChild(on);
      const os = P.el('span', 'fight-opp-style', s.opponent.styleLabel);
      os.setAttribute('data-opponent-style', '');
      os.setAttribute('data-nowrap', '');
      opp.appendChild(os);
      const st = P.el('span', 'fight-strength', s.opponent.strength);
      st.setAttribute('data-strength', '');
      st.setAttribute('data-label', '');
      st.setAttribute('data-nowrap', '');
      opp.appendChild(st);
      head.appendChild(opp);
    }
    page.appendChild(head);

    // ---- ラウンドごとの行（プロだけ）。COLUMN_ROWS 本を超えたら2列に分ける（左が前半、右が後半。12R でも 360×560 に収める） ----
    if (!fight.amateur && fight.rounds.length) {
      const table = P.el('div', 'fight-rounds');
      table.setAttribute('data-rounds', String(fight.rounds.length));
      const n = fight.rounds.length;
      const split = n > COLUMN_ROWS ? Math.ceil(n / 2) : n;
      const groups = split < n ? [fight.rounds.slice(0, split), fight.rounds.slice(split)] : [fight.rounds];
      if (groups.length > 1) table.setAttribute('data-split', '');
      groups.forEach((group) => {
        const col = P.el('div', 'fround-col');
        const hr = P.el('div', 'fround fround-head');
        ['round', 'punches', 'taken', 'down'].forEach((k) => {
          const c = P.el('span', 'fround-' + k, TEXT.head[k]);
          c.setAttribute('data-nowrap', '');
          hr.appendChild(c);
        });
        col.appendChild(hr);
        group.forEach((row) => {
          const line = P.el('div', 'fround');
          line.setAttribute('data-round', String(row.round));
          const own = row.own || {};
          const opp = row.opponent || {};
          const cells = [TEXT.roundsOf(row.round), String(own.punches), String(opp.landed)];
          ['round', 'punches', 'taken'].forEach((k, i) => {
            const c = P.el('span', 'fround-' + k, cells[i]);
            c.setAttribute(k === 'round' ? 'data-round-no' : 'data-' + k, '');
            c.setAttribute('data-nowrap', '');
            line.appendChild(c);
          });
          const d = P.el('span', 'fround-down');
          d.setAttribute('data-nowrap', '');
          if (own.down) {
            line.setAttribute('data-down', 'own');
            d.appendChild(P.el('span', 'fdown fdown-own', TEXT.down.own));
          } else if (opp.down) {
            line.setAttribute('data-down', 'opponent');
            d.appendChild(P.el('span', 'fdown fdown-opp', TEXT.down.opponent));
          }
          line.appendChild(d);
          col.appendChild(line);
        });
        table.appendChild(col);
      });
      page.appendChild(table);
    }

    // ---- 結果 ----
    const res = P.el('section', 'fight-result');
    const main = P.el('div', 'fight-result-main');
    if (!fight.amateur) {
      const fr = P.el('span', 'fight-finish', TEXT.finish(r.rounds));
      fr.setAttribute('data-finish-round', String(r.rounds));
      fr.setAttribute('data-nowrap', '');
      main.appendChild(fr);
    }
    const rl = P.el('span', 'fight-result-label', r.label);
    rl.setAttribute('data-result', r.result);
    rl.setAttribute('data-nowrap', '');
    main.appendChild(rl);
    res.appendChild(main);

    // 王座の得失
    let titleText = null;
    let titleKind = null;
    if (fight.won) { titleText = TEXT.titleWon; titleKind = 'won'; }
    else if (fight.defended) { titleText = TEXT.titleDefended(fight.defended.defenses); titleKind = 'defended'; }
    else if (fight.lost) { titleText = TEXT.titleLost; titleKind = 'lost'; }
    else if (fight.challenge) { titleText = TEXT.titleMissed; titleKind = 'missed'; }
    if (titleText) {
      const tl = P.el('div', 'fight-title-result is-' + titleKind, titleText);
      tl.setAttribute('data-title-result', titleKind);
      tl.setAttribute('data-label', '');
      tl.setAttribute('data-nowrap', '');
      res.appendChild(tl);
    }

    const facts = P.el('dl', 'fight-facts');
    function fact(key, name, value, attr) {
      const box = P.el('div', 'fight-fact');
      box.setAttribute('data-fact', key);
      const dt = P.el('dt', 'fight-fact-name', name);
      dt.setAttribute('data-label', '');
      dt.setAttribute('data-nowrap', '');
      box.appendChild(dt);
      const dd = P.el('dd', 'fight-fact-value', value);
      dd.setAttribute('data-nowrap', '');
      if (attr) dd.setAttribute(attr, '');
      box.appendChild(dd);
      facts.appendChild(box);
      return dd;
    }
    if (fight.amateur) {
      if (r.license) fact('license', TEXT.license, (labels().licenses || {})[r.license] || r.license, 'data-license');
    } else if (r.record) {
      const rec = r.record;
      fact('record', TEXT.record, BAND.record(rec) + (rec.w > 0 ? ' ' + TEXT.ko(rec.ko || 0) : ''), 'data-record');
      if (!s.titleAtStake && r.rankAfter > 0) {
        const dd = fact('ranking', TEXT.ranking, TEXT.rankPos(r.rankAfter) + '（' + TEXT.rankMove(r.rankDelta) + '）', 'data-ranking');
        dd.setAttribute('data-rank-delta', String(r.rankDelta || 0));
        if (r.rankDelta < 0) dd.classList.add('is-down');
        if (r.rankDelta > 0) dd.classList.add('is-up');
      }
    }
    fact('growth', TEXT.growth, growthLine(r.growth), 'data-growth');
    res.appendChild(facts);
    page.appendChild(res);

    page.appendChild(P.el('div', 'screen-fill'));

    // ---- 次へ（主ボタン） ----
    let timer = null;
    let done = false;
    const leave = () => {
      if (done) return;
      done = true;
      if (timer !== null) global.clearTimeout(timer);
      timer = null;
      game.fightShowing = null;
      game.go();
    };
    const go = P.button('btn-primary fight-next', TEXT.next, leave);
    go.setAttribute('data-primary', '');
    go.setAttribute('data-action', 'next');
    go.setAttribute('data-label', '');
    page.appendChild(go);

    root.appendChild(page);

    // 練習の流れから来たとき：王座に挑む試合は止まる。ほかは時間が経ったらタップなしで次へ（?screen= では進まない。K3）
    if (live && !fight.challenge) {
      const ms = ui.timing ? ui.timing.ms('fightShow') : null;
      if (ms !== null) {
        page.setAttribute('data-auto-ms', String(ms));
        page.style.setProperty('--fight-auto', ms + 'ms');
        const bar = P.el('div', 'fight-timer');
        bar.setAttribute('aria-hidden', 'true');
        bar.appendChild(P.el('span', 'fight-timer-fill'));
        page.appendChild(bar);
        const at = game.state;
        timer = global.setTimeout(() => {
          timer = null;
          if (!page.isConnected || game.state !== at || game.fightShowing !== at) return;
          leave();
        }, ms);
      }
    }
  }

  ui.registerScreen('fight', { render, presets: ui.presets ? ui.presets.names('fight') : [] });
})(typeof globalThis !== 'undefined' ? globalThis : this);
