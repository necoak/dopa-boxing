'use strict';
// 引退勧告の画面（T-214。企画書12節「トレーナーからの引退勧告」、17節「画面一覧」・V1、D-040）。
// プレイ中の画面（360×560 にも1画面で収める）。局面 advice（docs/api.md 4節）。上の行は見出しだけ（「戻る」はない）。
//
// - トレーナーのせりふ（完了条件4）：ジムの種類（view.gym.key）ごとに言い方を変える（5種類。下の LINES。数は入れない）。
//   王者への勧告（view.current.champion。D-040）は、年齢と体を理由にした別のせりふ
// - 中身は view.current（E2）から出す（画面で計算しない。K5）
//   - ふつうの勧告：続けた場合の見込み（current.chance を%の目安で）、言い切り（current.hopeless なら
//     「もう挑戦の声はかからない」）、断った回数（current.refusals ／ config.career.advice.maxRefusals 回まで）、
//     断ったときの練習（current.trustRate → current.trustRateIfRefused）、次に断るとジムを離れるか（current.leavesIfRefused）
//   - 王者への勧告：理由（current.note。年齢と体）、受ければ勇退になること（config.career.endings の honorable の label）、
//     断ってもジムを離れないこと、断ったときの練習
//   - 勧告の理由（current.reasons）は、ふつうの勧告では出さない（画面に出せる言い方 config.career.advice.conditions の text は
//     T-221 で足されたが、出すかは PO が決める。T-222 では出さない）
//   - 決まった言い方（言い切り・ジムを離れない・次に断ると離れる）は config.labels.advice（L14）
// - ボタン（完了条件4）：「引退する」（上の段、2回押し。answer yes）、「断って続ける」（主ボタン、いちばん下。answer no）。
//   次に断るとジムを離れるときは、主ボタンの文字を「断ってジムを離れる」にする
// - 【動き】（完了条件6）：進行（src/ui/game.js）が返った phase で画面を選ぶ。断る → 次の画面（3回目はジムを離れて result）。
//   引退する → result（王者への勧告では ending が honorable。結果カードの前に勇退の画面 honor。T-215）

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  // ジムの種類ごとの、話す人とせりふ（normal：ふつうの勧告、champion：王者への勧告）
  const LINES = {
    town: {
      who: '会長',
      normal: 'よくここまで頑張った。体のことも、この先のことも考えて、そろそろ区切りをつけてもいいんじゃないか',
      champion: '王者のまま、きれいに終われるのは幸せなことだ。体が動くうちに、花道を考えてみないか',
    },
    rich: {
      who: '担当者',
      normal: 'ジムとして、今期をもって引退をお勧めする方針となりました。ご検討ください',
      champion: '年齢と体調を踏まえ、王者のまま勇退する案を、ジムとしてご提案いたします',
    },
    spirit: {
      who: '老会長',
      normal: 'わしは誰よりお前を見てきた。だから言う。もう十分じゃ、グローブを置け',
      champion: 'ベルトを巻いたまま去るのも王者の意地じゃ。体が悲鳴を上げる前に、花道を飾らんか',
    },
    science: {
      who: 'トレーナー',
      normal: 'データを見る限り、伸びしろは小さくなっています。ここで引退するのも合理的な判断です',
      champion: '体の数値に年齢の影響が出始めています。王座を保ったまま退くのが最善だと考えます',
    },
    nomad: {
      who: '会長',
      normal: '勝負は引き際が肝心だ。ここで降りるのも、立派な賭け方だぜ',
      champion: '勝ち逃げほど気持ちのいいものはない。ベルトを持ったまま、ここで上がらないか',
    },
  };
  const LINE_DEFAULT = 'town';

  const TEXT = {
    head: '引退勧告',
    speaker: (gym, who) => (gym ? gym + 'の' : '') + who,
    chance: '王座に届く見込み',
    chanceValue: (p) => '目安 ' + p,
    percent: (p) => p + '%',
    under: '1%未満',
    refusals: '断った回数',
    refusalsOf: (n, max) => n + '回／' + max + '回まで',
    refusalsPlain: (n) => n + '回',
    trust: '断ったら練習',
    trustValue: (a, b) => '伸び ×' + a + ' → ×' + b,
    accept: '受けると',
    stay: '断っても',
    limit: (max) => max + '回断ると、ジムを離れて引退になります',
    retire: '引退する',
    retireArmed: 'もう一度押すと引退',
    retireArmedChampion: 'もう一度押すと勇退',
    refuse: '断って続ける',
    refuseLeave: '断ってジムを離れる',
  };

  // 勧告の決まった言い方（config.labels.advice。docs/api.md 7節 L14）
  function lines() {
    const c = Dopa.config;
    return (c && c.labels && c.labels.advice) || {};
  }

  // 目安の%（表示のためだけに整数へ丸める。0 より大きく 1% に届かないときは「1%未満」）
  function pct(v) {
    const n = Math.round((v || 0) * 100);
    if (n === 0 && v > 0) return TEXT.under;
    return TEXT.percent(n);
  }

  // 倍率（表示のためだけに小数2桁で丸める。1 は「1.0」）
  function rate(v) {
    const s = String(Number(Number(v).toFixed(2)));
    return s.indexOf('.') < 0 ? s + '.0' : s;
  }

  function lineOf(view) {
    const key = view.gym && LINES[view.gym.key] ? view.gym.key : LINE_DEFAULT;
    const def = LINES[key];
    const champion = !!(view.current && view.current.champion);
    return { key, who: def.who, text: champion ? def.champion : def.normal };
  }

  // 事実の行（{ key, head, value } の並び）
  function rows(config, view) {
    const cur = view.current || {};
    const max = ((config.career || {}).advice || {}).maxRefusals;
    const out = [];
    const trust = { key: 'trust', head: TEXT.trust, value: TEXT.trustValue(rate(cur.trustRate), rate(cur.trustRateIfRefused)) };
    if (cur.champion) {
      const end = ui.notice.find((config.career || {}).endings, 'honorable');
      out.push({ key: 'accept', head: TEXT.accept, value: end ? end.label : '' });
      out.push({ key: 'stay', head: TEXT.stay, value: lines().championStays });
      out.push(trust);
      out.push({ key: 'refusals', head: TEXT.refusals, value: TEXT.refusalsPlain(cur.refusals || 0) });
      return out;
    }
    out.push({ key: 'chance', head: TEXT.chance, value: TEXT.chanceValue(pct(cur.chance)) });
    out.push({ key: 'refusals', head: TEXT.refusals, value: TEXT.refusalsOf(cur.refusals || 0, max) });
    out.push(trust);
    return out;
  }

  ui.adviceText = { TEXT, LINES, pct, rate, lineOf, rows };

  function speech(P, view) {
    const line = lineOf(view);
    const box = P.el('div', 'adv-speech');
    box.setAttribute('data-line', line.key);
    const who = P.el('p', 'adv-who', TEXT.speaker(view.gym && view.gym.name, line.who));
    who.setAttribute('data-speaker', '');
    who.setAttribute('data-label', '');
    who.setAttribute('data-nowrap', '');
    box.appendChild(who);
    const said = P.el('p', 'adv-said', line.text);
    said.setAttribute('data-said', '');
    box.appendChild(said);
    return box;
  }

  function render(root, ctx) {
    const P = ui.parts;
    const N = ui.notice;
    const game = ctx.game;
    const config = ctx.config;
    if (!game) throw new Error('進行（Dopa.ui.game）が読めていません');
    game.ensure();
    const view = game.view();
    if (view.phase !== 'advice') throw new Error('引退勧告の局面ではありません: ' + view.phase);
    const cur = view.current || {};
    const champion = !!cur.champion;
    const max = ((config.career || {}).advice || {}).maxRefusals;

    const page = P.el('div', 'screen notice advice');
    if (champion) page.setAttribute('data-champion', '');
    page.appendChild(P.topRow(TEXT.head, null));
    page.appendChild(speech(P, view));

    if (champion && cur.note) {
      const reason = P.el('p', 'adv-reason', cur.note);
      reason.setAttribute('data-reason', '');
      page.appendChild(reason);
    }

    page.appendChild(N.facts(P, rows(config, view)));

    if (!champion && cur.hopeless) {
      const h = P.el('p', 'adv-hopeless', lines().hopeless);
      h.setAttribute('data-hopeless', '');
      h.setAttribute('data-label', '');
      h.setAttribute('data-nowrap', '');
      page.appendChild(h);
    }
    if (!champion) {
      if (cur.leavesIfRefused) {
        const n = N.note(P, lines().leavesNext, 'leaves');
        n.classList.add('adv-leaves');
        page.appendChild(n);
      } else if (typeof max === 'number') {
        page.appendChild(N.note(P, TEXT.limit(max), 'limit'));
      }
    }

    page.appendChild(P.el('div', 'screen-fill'));

    if (game.find({ type: 'answer', yes: true })) {
      const armed = champion ? TEXT.retireArmedChampion : TEXT.retireArmed;
      const go = P.confirmButton('btn-sub adv-retire', TEXT.retire, armed, () => game.send({ type: 'answer', yes: true }));
      go.setAttribute('data-action', 'retire');
      go.setAttribute('data-label', '');
      page.appendChild(go);
    }
    const stay = P.button('btn-primary adv-refuse', cur.leavesIfRefused ? TEXT.refuseLeave : TEXT.refuse, () =>
      game.send({ type: 'answer', yes: false })
    );
    stay.setAttribute('data-primary', '');
    stay.setAttribute('data-action', 'refuse');
    stay.setAttribute('data-label', '');
    page.appendChild(stay);

    root.appendChild(page);
  }

  ui.registerScreen('advice', { render, presets: ui.presets ? ui.presets.names('advice') : [] });
})(typeof globalThis !== 'undefined' ? globalThis : this);
