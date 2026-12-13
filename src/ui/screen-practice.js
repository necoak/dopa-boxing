'use strict';
// 練習の画面（T-208・T-209。企画書2節「スロットの役」「リールの見せ方」、4節、7節、8節、9節、12節、13節、17節「画面一覧」の練習）。局面 term。
// プレイ中の画面（360×560 にも1画面で収める）。上から、上の帯（右に「自分でやめる」）、リール7本、「伸び×」、能力一覧、
// いちばん下に「スピン」（主ボタン）。
//
// - 上の帯（T-208 の完了条件1、T-209 の完了条件1・2・4）：src/ui/band.js の ui.band.render(view)。期の呼び方、年齢（呼び方に
//   年齢が入っていない期だけ）、級、ジム、序列、戦績（うちNKO）、連勝、王座名と防衛の回数、ランキング「N位」、距離と次の目標、
//   年齢の印（agingLabel）、次の期に効いていること（view.condition。軽傷は label と今期の練習の倍率）。無敗は帯の色が変わる
// - リール（完了条件2・3）：並びは config.reelRows（上段4本・下段3本）。能力名は view.abilities の label。
//   最後の操作が返したイベント（game.events）に reelStopped があれば、その能力のリールを止まった見た目にする：
//   小さな字で metric.label、大きな字で metric.text、その下に伸び（growth）と印（metric.mark）。役の格（tier）は
//   .preel[data-tier] の色で分ける（絵の作り込みは M4）。reelStopped がなければ「まだ止まっていない」見た目（？）
// - 「自分でやめる」（T-209 の完了条件5）：actions に quit があるときだけ。上の帯の1・2行目の右（画面のいちばん上の段。
//   いちばん下の「スピン」から離す。K7）に置き、2回押し（parts.confirmButton）。2回目で quit を送り、結果カード
//   （T-215 までは「準備中」）へ。2行の文字（「自分で／やめる」）にして、帯の高さをほとんど増やさない
// - 「伸び×」（完了条件4）：growthDetail の parts.total。押すと内訳が開く（T-210 の完了条件3。下）
//
// T-210（リールまわりの状態。企画書2節「リールの見せ方」「ドパゾーン」、6節「出稽古ジムの当たり年」、7節、17節の U4・V6）
// - 計測のない期（reelStopped の metric.text が null。埋もれの期と試合のない期）：計測の数字を出さず、小さな字で metric.label
//   （「自主練」）、大きな字の所に役の格の名前（metric.tierLabel）と印（metric.mark）を出す（例「自主練 特大！」）。伸びは出す
// - 「伸び×」の段（リールと能力一覧のあいだ）の左に、その期の知らせを札で並べる（どれも帯の高さを増やさない。
//   収まらないときだけ2行に折れる）：
//     ドパゾーン（view.zone.active）    「ドパゾーン」の札。あわせてリールの枠の色を変える（.practice-reels[data-zone]）
//     出稽古ジムの当たり年（gymLottery） 「大当たり 練習×1.8」など。当たり年の名前は TEXT.lottery（config にない。報告に書いた）、
//                                       倍率は gymLottery の training。くわしい言い方（label）は title に入れる
//     試合なし（fightResult の result が noFight） 「試合なし」の札と理由（TEXT.noFightReason。reason から引く）。
//       帯の「今期は試合なし」（view.condition の noFight。これから回す期の知らせ）と分けるため、こちらには「今期」を付けない
//       （スピンが返したイベントは、帯が次の期に進んだあとも前の期の結果としてリールのまわりに残るので、「今期」と書くと
//       これから回す期のことに読めてしまう。リール・「伸び×」と同じく、直前のスピンの結果として出す）
// - 「伸び×」はボタン（data-action="detail"）。見た目は22pxの札のまま、上下の負の余白でタップ域を44px にする（段の高さを
//   増やさない。360×560 に収めるため）。押すと内訳がリールの上に重なって開き（.practice-detail）、もう一度押すか「閉じる」で
//   閉じる。開いているかは進行の game.practiceDetail（画面だけの状態。見本 practice:detail が入れる。スピンで閉じる）。
//   内訳の行は growthDetail の parts のうち 1.0 でないもの（並びは TEXT.partOrder）と合計（parts.total）。
//   成長型が判明する前（view.boxer.growthType が null）は、成長型の行をいつも出し、倍率の代わりに「？」を出す
//   （1.0 のときだけ行を消すと、消えたことで成長型が分かってしまうため）。行の名前は TEXT.parts（config にない。報告に書いた）
// - 能力一覧（完了条件5）：view.abilities の value・rank・delta（差が 0 なら出さない）。delta が負の能力には DOWN の印
//   （T-209 の完了条件3）を、差の上に重ねて出す
// - スピン（完了条件6）：spin を送り（game.send の stay。画面はまだ移らない）、止まったリールを見せる。
//   見せている間（game.showing が送ったあとの state）は .screen[data-stage="stopped"][data-busy] で、主ボタンも
//   「自分でやめる」も押しても何もしない（二重に進まない）。src/ui/timing.js の practiceStop の時間が経ったら、タップなしで
//   game.go()：次の期の練習（か止まる画面）へ。次の期の練習でも、前の期の結果がリールに残る（game.events がそのまま）。
//   スピンが返したイベントに試合（fightStarted）があれば、game.go() の代わりに game.fightShowing を立てて試合の画面へ移る
//   （T-211。src/ui/screen-fight.js。試合の画面が見せ終えてから game.go()）。
//   ?screen= で開いたとき（ctx.boot）は自動で進まない（K3）。見本 practice:stopped はスピンの直後の state とイベントで描く
// - 数は view・イベント・config から取る（K5）。伸びと倍率は表示のためだけに丸める（小数1桁・2桁）

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  const BAND = ui.band.TEXT;
  const TEXT = {
    age: BAND.age,
    record: BAND.record,
    rank: BAND.rank,
    unknown: '？',
    rate: '伸び×',
    spin: 'スピン',
    down: 'DOWN',
    // 帯の右に2行で置く（幅320で帯の1・2行目と並べて収めるため）。2回目を押すまで何も起きない
    quit: '自分で\nやめる',
    quitArmed: '本当に\nやめる',
    // T-210
    zone: 'ドパゾーン',
    noFight: '試合なし',
    noFightReason: { buried: '埋もれで組まれず', injury: '怪我で休養', hand: BAND.condition.hand + 'で休養', retake: 'プロテストの受け直し' },
    lottery: { jackpot: '大当たり', normal: 'ふつう', miss: '外れ' },
    lotteryRate: (name, r) => name + ' 練習×' + r,
    detailHead: '伸びの内訳',
    detailClose: '閉じる',
    detailTotal: '合計',
    partOrder: ['growthType', 'gym', 'seniors', 'mode', 'injury', 'classChange', 'transfer', 'age', 'trust'],
    parts: {
      growthType: '成長型',
      gym: 'ジムと序列',
      seniors: '先輩',
      mode: 'モード',
      injury: '怪我',
      classChange: '階級変更',
      transfer: '移籍',
      age: '年齢',
      trust: '信頼',
    },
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

  // 最後の操作が返したイベントから、能力ごとの reelStopped と growthDetail、出稽古ジムの当たり年（gymLottery）、
  // 試合のない期（fightResult の result が noFight）を引く
  function spinResult(events) {
    const reels = {};
    let detail = null;
    let lottery = null;
    let noFight = null;
    (events || []).forEach((e) => {
      if (!e) return;
      if (e.type === 'reelStopped') reels[e.ability] = e;
      if (e.type === 'growthDetail') detail = e;
      if (e.type === 'gymLottery') lottery = e;
      if (e.type === 'fightResult' && e.result === 'noFight') noFight = e;
    });
    return { reels, detail, lottery, noFight, stopped: Object.keys(reels).length > 0 };
  }

  // 内訳の行（T-210 の完了条件3）：parts のうち 1.0 でないもの（TEXT.partOrder の並び。知らない名前は後ろに）。
  // 成長型が判明する前（growthKnown が false）は、成長型の行をいつも出し、値を null（「？」）にする
  function detailRows(parts, growthKnown) {
    const p = parts || {};
    const keys = TEXT.partOrder.concat(Object.keys(p).filter((k) => k !== 'total' && TEXT.partOrder.indexOf(k) < 0));
    const rows = [];
    keys.forEach((k) => {
      if (typeof p[k] !== 'number') return;
      if (k === 'growthType' && !growthKnown) {
        rows.push({ key: k, label: TEXT.parts[k], value: null });
        return;
      }
      if (p[k] === 1) return;
      rows.push({ key: k, label: TEXT.parts[k] || k, value: p[k] });
    });
    return rows;
  }

  // 倍率の表示（「×1.1」。値が null なら「？」）
  function timesText(v) {
    return v === null ? TEXT.unknown : '×' + rateText(v);
  }

  // 指標名を、句の境目でだけ折れるように入れる（T-208 の qa の気づき「サンドバッ／グ衝撃値」）。
  // word-break: auto-phrase だけでは「サンドバッグ衝撃値」が1つの句とみなされ、「サンドバッグ衝／撃値」と折れたため、
  // 字の種類が変わるところ（カタカナ→漢字、ひらがな→カタカナ・漢字、漢字→カタカナ）に <wbr> を入れ、
  // CSS の word-break: keep-all でそこ以外では折らない（src/styles/practice.css。収まらないときだけ語の途中で折る）。
  // ひらがなの前では折らない（送り仮名と「の」「が」を前の語に付ける）。数字・英字のあとでも折らない（「10秒」）。
  // カタカナのあとの1字だけの漢字（「パンチ数」の「数」）の前でも折らない
  function charKind(ch) {
    if (/[\u3041-\u309f]/.test(ch)) return 'h';
    if (/[\u30a0-\u30ff\uff66-\uff9f]/.test(ch)) return 'k';
    if (/[\u3400-\u9fff\u3005]/.test(ch)) return 'c';
    return 'o';
  }

  function phraseBreaks(text) {
    const chars = Array.from(String(text || ''));
    const parts = [];
    let cur = '';
    chars.forEach((ch, i) => {
      if (i > 0) {
        const prev = charKind(chars[i - 1]);
        const kind = charKind(ch);
        // 1字だけの漢字の接尾（「パンチ数」の「数」）は前の語に付ける
        let suffix = false;
        if (kind === 'c' && prev === 'k') suffix = !chars[i + 1] || charKind(chars[i + 1]) !== 'c';
        if (kind !== prev && kind !== 'h' && prev !== 'o' && !suffix) {
          parts.push(cur);
          cur = '';
        }
      }
      cur += ch;
    });
    if (cur) parts.push(cur);
    return parts;
  }

  function fillPhrases(node, text) {
    const doc = node.ownerDocument;
    phraseBreaks(text).forEach((part, i) => {
      if (i > 0) node.appendChild(doc.createElement('wbr'));
      node.appendChild(doc.createTextNode(part));
    });
    return node;
  }

  ui.practiceText = { TEXT, growthText, rateText, deltaText, spinResult, phraseBreaks, detailRows, timesText };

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
    const result = spinResult(game.events);

    const page = P.el('div', 'screen practice');
    page.setAttribute('data-term', String(boxer.term));
    page.setAttribute('data-stage', showing ? 'stopped' : 'ready');

    // ---- 「自分でやめる」（actions に quit があるときだけ。2回押し）。上の帯の1・2行目の右に置く ----
    let quit = null;
    if (game.find({ type: 'quit' })) {
      quit = P.confirmButton('btn-sub practice-quit', TEXT.quit, TEXT.quitArmed, () => {
        if (page.hasAttribute('data-busy') || !game.find({ type: 'quit' })) return;
        game.send({ type: 'quit' });
      });
      quit.setAttribute('data-action', 'quit');
      quit.setAttribute('data-label', '');
    }

    // ---- 上の帯（src/ui/band.js。T-209 で行を足した） ----
    page.appendChild(ui.band.render(view, { aside: quit }));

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
        if (ev && ev.metric && ev.metric.text === null) {
          // 計測のない期（埋もれ・試合のない期。企画書 V6）：「自主練」と役の格の名前と印。伸びは出す
          reel.setAttribute('data-no-metric', '');
          const lb = P.el('span', 'preel-metric-label', ev.metric.label);
          lb.setAttribute('data-metric-label', '');
          reel.appendChild(lb);
          const tier = P.el('span', 'preel-metric preel-tier', (ev.metric.tierLabel || '') + (ev.metric.mark || ''));
          tier.setAttribute('data-tier-label', '');
          tier.setAttribute('data-nowrap', '');
          reel.appendChild(tier);
          const gr = P.el('span', 'preel-growth');
          gr.setAttribute('data-growth', '');
          gr.setAttribute('data-nowrap', '');
          gr.appendChild(P.el('span', 'preel-growth-num', growthText(ev.growth)));
          reel.appendChild(gr);
        } else if (ev && ev.metric) {
          reel.appendChild(fillPhrases(P.el('span', 'preel-metric-label'), ev.metric.label));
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
    // ドパゾーン中（T-210 の完了条件2）：リールの枠の色を変える（札は下の段）
    const zone = !!(view.zone && view.zone.active);
    if (zone) reels.setAttribute('data-zone', '');
    page.appendChild(reels);

    // ---- 「伸び×」の段：左にその期の知らせ（ドパゾーン・当たり年・試合なし）、右に「伸び×」（スピンのあとだけ） ----
    const rateRow = P.el('div', 'practice-rate-row');
    const notes = P.el('div', 'practice-notes');
    if (zone) {
      const z = P.el('span', 'pnote pnote-zone', TEXT.zone);
      z.setAttribute('data-zone', '');
      z.setAttribute('data-label', '');
      z.setAttribute('data-nowrap', '');
      notes.appendChild(z);
    }
    if (result.lottery) {
      const name = TEXT.lottery[result.lottery.key] || result.lottery.label;
      const lt = P.el('span', 'pnote pnote-lottery', TEXT.lotteryRate(name, rateText(result.lottery.training)));
      lt.setAttribute('data-lottery', result.lottery.key);
      lt.setAttribute('data-label', '');
      lt.setAttribute('data-nowrap', '');
      lt.title = result.lottery.label || '';
      notes.appendChild(lt);
    }
    if (result.noFight) {
      const nf = P.el('span', 'pnote-nofight');
      nf.setAttribute('data-nofight', result.noFight.reason || '');
      nf.setAttribute('data-nowrap', '');
      const chip = P.el('span', 'pnote pnote-nofight-head', TEXT.noFight);
      chip.setAttribute('data-label', '');
      nf.appendChild(chip);
      const why = TEXT.noFightReason[result.noFight.reason];
      if (why) nf.appendChild(P.el('span', 'pnote-reason', why));
      notes.appendChild(nf);
    }
    rateRow.appendChild(notes);

    let detailPanel = null;
    if (result.detail && result.detail.parts && typeof result.detail.parts.total === 'number') {
      const parts = result.detail.parts;
      const rate = P.button('practice-rate', '');
      rate.setAttribute('data-action', 'detail');
      rate.setAttribute('data-growth-total', String(parts.total));
      rate.setAttribute('aria-haspopup', 'true');
      const face = P.el('span', 'practice-rate-face', TEXT.rate + rateText(parts.total));
      face.setAttribute('data-label', '');
      face.setAttribute('data-nowrap', '');
      rate.appendChild(face);
      rateRow.appendChild(rate);

      // 内訳（リールの上に重ねる。開いていないときは hidden）
      detailPanel = P.el('div', 'practice-detail');
      detailPanel.setAttribute('data-detail', '');
      detailPanel.setAttribute('role', 'dialog');
      const head = P.el('div', 'pdetail-head');
      const ttl = P.el('span', 'pdetail-title', TEXT.detailHead);
      ttl.setAttribute('data-label', '');
      ttl.setAttribute('data-nowrap', '');
      head.appendChild(ttl);
      const close = P.button('btn-sub pdetail-close', TEXT.detailClose);
      close.setAttribute('data-action', 'detail-close');
      head.appendChild(close);
      detailPanel.appendChild(head);
      const list = P.el('div', 'pdetail-rows');
      detailRows(parts, view.boxer && view.boxer.growthType !== null && view.boxer.growthType !== undefined).forEach((r) => {
        const row = P.el('div', 'pdetail-row');
        row.setAttribute('data-part', r.key);
        const n = P.el('span', 'pdetail-name', r.label);
        n.setAttribute('data-label', '');
        n.setAttribute('data-nowrap', '');
        row.appendChild(n);
        const val = P.el('span', 'pdetail-value' + (r.value === null ? ' is-unknown' : ''), timesText(r.value));
        val.setAttribute('data-part-value', '');
        val.setAttribute('data-nowrap', '');
        row.appendChild(val);
        list.appendChild(row);
      });
      detailPanel.appendChild(list);
      const total = P.el('div', 'pdetail-row pdetail-total');
      total.setAttribute('data-part', 'total');
      const tn = P.el('span', 'pdetail-name', TEXT.detailTotal);
      tn.setAttribute('data-label', '');
      tn.setAttribute('data-nowrap', '');
      total.appendChild(tn);
      const tv = P.el('span', 'pdetail-value', timesText(parts.total));
      tv.setAttribute('data-part-value', '');
      tv.setAttribute('data-nowrap', '');
      total.appendChild(tv);
      detailPanel.appendChild(total);
      reels.appendChild(detailPanel);

      const setOpen = (open) => {
        game.practiceDetail = !!open;
        if (open) detailPanel.removeAttribute('hidden');
        else detailPanel.setAttribute('hidden', '');
        rate.setAttribute('aria-expanded', open ? 'true' : 'false');
        if (open) reels.setAttribute('data-detail-open', '');
        else reels.removeAttribute('data-detail-open');
      };
      rate.addEventListener('click', () => setOpen(detailPanel.hasAttribute('hidden')));
      close.addEventListener('click', () => setOpen(false));
      setOpen(!!game.practiceDetail);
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
      // 前の期からの差。下がった能力（delta が負。劣化など）には DOWN の印を、差の上に重ねて出す（T-209 の完了条件3）
      const cell = P.el('span', 'pab-delta-cell');
      if (a.delta < 0) {
        item.setAttribute('data-down', '');
        const mark = P.el('span', 'pab-down', TEXT.down);
        mark.setAttribute('data-down-mark', '');
        cell.appendChild(mark);
      }
      const d = P.el('span', 'pab-delta' + (a.delta < 0 ? ' is-down' : ''), deltaText(a.delta));
      d.setAttribute('data-delta', String(a.delta || 0));
      cell.appendChild(d);
      item.appendChild(cell);
      list.appendChild(item);
    });
    if ((view.abilities || []).some((a) => a.delta < 0)) list.setAttribute('data-down', '');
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
      if (quit) quit.setAttribute('aria-disabled', 'true');
      const ms = ui.timing ? ui.timing.ms('practiceStop') : null;
      const at = game.state;
      const leave = () => {
        if (!page.isConnected || game.state !== at || game.showing !== at) return;
        game.showing = null;
        // そのスピンに試合があれば試合の画面へ（T-211。試合のない期は fightStarted がないので出さない）。
        // 試合の画面が、見せ終えたら（王座に挑む試合は「次へ」で）game.go() で次の期の練習か止まる画面へ移る
        if (ui.fightText && ui.hasScreen('fight') && ui.fightText.read(game.events)) {
          game.fightShowing = at;
          ui.show('fight');
          return;
        }
        game.go();
      };
      page.setAttribute('data-auto-ms', String(ms === null ? 0 : ms));
      global.setTimeout(leave, ms === null ? 0 : ms);
    }
  }

  ui.registerScreen('practice', { render, presets: ui.presets ? ui.presets.names('practice') : [] });
})(typeof globalThis !== 'undefined' ? globalThis : this);
