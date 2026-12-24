'use strict';
// 引退勧告の画面（企画書12節「トレーナーからの引退勧告」・17節「画面一覧」と V1。D-040。T-214）。
// プレイ中の画面（360×560 でも1画面に収める）。知らせの画面の形（Dopa.ui.parts.notice。見出し・中身・上の段・いちばん下に主ボタン）。
// 中身は view.current（待ち行列の先頭のデータ。エンジンの局面 advice。T-202 の E2）から出す。
//   - トレーナーのせりふ：ジムの種類（view.gym.key）ごとに言い方を変える（企画書「根性ジムの老会長、金満ジムの事務的な通達など」）。
//     せりふの文は下の LINES（5種類 × ふつうの勧告と王者への勧告）。数と内部の点数の言葉は入れない（K9）
//   - 言い切り（view.current.hopeless）：「もう挑戦の声はかからない」をせりふの下に強く出す（企画書・ドパ球 V8）
//   - 勧める理由：view.current.reasons のキーで config.career.advice.conditions の note を引く。王者への勧告は view.current.note
//     （理由の文を画面に書かない。D-071・E24）
//   - 項目の表：
//       続けた場合の見込み（王者への勧告では出さない）：view.current.chanceText（1割刻みの言い方。T-611。E46。%は出さない）
//       受けたら（王者への勧告だけ）：試しに受けた先の view.ending（勇退）を config.career.endings に当てる
//         （ふつうの勧告でも、勇退の条件を満たした元王者は受けた先が勇退になる〔T-522〕。この行は出さず、上の注意の文が「勇退」になる）
//       断った回数：view.current.refusals（王者でない勧告は「／config.career.advice.maxRefusals 回まで」も）
//       断ったときの練習：view.current.trustRateIfRefused（いまの倍率 trustRate が1でなければ「いま → 断ったあと」）。
//         今回断るとジムを離れる（view.current.leavesIfRefused）ときは、代わりに「次に断ると：ジムを離れて引退」
//       断っても（王者への勧告だけ）：ジムは離れない
//   - ボタン：「断って続ける」（主ボタン、いちばん下。answer no。今回断るとジムを離れるときは「断ってジムを離れる」）。
//     「引退する」（上の段、2回押し。parts.confirmGroup。answer yes）。上の注意の文は、試しに受けた先の view.ending
//     （引退の形と名鑑に残るか。config.career.endings）。1回目で構えて文を替える（文の欄は2行ぶんの高さを取ってあるので、
//     画面の高さは変わらない）
// 【動き】断る → 次の画面（待ち行列の次か次の期の練習。3回目はジムを離れて結果カード）。引退する → 結果カード
//   （受けた先が勇退のとき〔王者への勧告と、T-522 で勇退の条件を満たした元王者へのふつうの勧告〕は、結果カードの前の勇退の画面。
//   勇退の画面へ来る道は4つ〔titlechoice・王者への勧告・ふつうの勧告・練習の「自分でやめる」〕。src/ui/screen-honor.js）。どれも game.act で進む。タップなしでは進まない。
//   操作をかけるのは1回だけ（injury・protest・transfer と同じ形。rejected が返ったら止めを外す）
//
// 言葉と数は view と config から取る（D-059・D-071。せりふの文のほかに言葉の表を持たない）。確率・判定を計算し直さない（K5）。
// 内部の点数（試合力・評価）と「ライン」は出さない（K9）。
// 【T-515b】縦の配り（高さ 700 以上。D-138 (e)(c)）：選手の1行の下に目標の1行（parts.noticeGoal。断ると引退になる勧告では出さない）、
//   吹き出しと項目の表を大きくし、勧める理由と断ったときの影響の行（ad-fact-refuse）をピンチの見た目（練習の帯の赤と同じ系統）で
//   強調する。要素の間を高さに合わせて広げる（src/styles/advice.css）
// 状態（data）：src/ui/game.js の { state, view, actions, events }。見本は src/ui/presets.js の表から作る。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  // トレーナーのせりふ（ジムの種類ごと。who は話す人、normal はふつうの勧告、champion は30歳を過ぎた王者への勧告）。
  // 画面に置いてよい文（docs/backlog.md M2 の T-214 の完了条件4・7）。数と内部の点数の言葉は入れない
  const LINES = {
    town: {
      who: '会長',
      normal: 'ここまでよく頑張った。体が動くうちに、次の人生を考えてもいいころだ',
      champion: 'ベルトを持ったまま身を引くのも、立派な終わり方だと思う',
    },
    rich: {
      who: 'ジムの事務局',
      normal: 'ジムの方針として、引退をお勧めします。ご検討ください',
      champion: '王者のうちの引退を、ジムとしてお勧めします。花道はご用意します',
    },
    spirit: {
      who: '老会長',
      normal: 'もう十分やった。拳を下ろす潮時ってもんがある',
      champion: 'ベルトを巻いたまま去れ。それがいちばんの花道だ',
    },
    science: {
      who: 'トレーナー',
      normal: 'データを見る限り、ここから上を目指すのは難しい。引退を提案する',
      champion: '体のデータは下り坂を示している。王者のまま退くのが合理的だ',
    },
    nomad: {
      who: '会長',
      normal: 'いろんな選手を見てきたが、お前はもう十分戦った。そろそろどうだ',
      champion: '当たり年も外れ年も見てきた。王者で終われるなら上出来だ',
    },
  };
  const FALLBACK = { who: 'トレーナー', normal: 'そろそろ、引退を考えてみないか', champion: '王者のまま身を引くのも、ひとつの道だ' };

  function findKey(list, key) {
    for (const x of list || []) if (x.key === key) return x;
    return null;
  }

  // 倍率の書き方（0.9 → 「×0.9」。小数4桁まで〔view の trustRate と同じ桁〕。見せ方の丸めだけ）
  function times(rate) {
    return '×' + String(Number(Number(rate).toFixed(4)));
  }

  // せりふを読点・句点のあとで区切り、区切りの中では折らない（狭い幅で「潮｜時」「ト｜レーナー」のように言葉の途中で
  // 折れないように。word-break: auto-phrase の効かない WebKit でも同じに折れる。見せ方だけ）。
  // 理由の文（T-217 からこの形）は T-506d で parts.phrases のふつうの形に移した（読点のあとで折るのは同じ。中を語のまとまりの小箱に）
  function phrases(sentence) {
    return sentence.split(/(?<=[。、])/).map((part) => ui.parts.el('span', { class: 'ad-phrase', text: part }));
  }

  function render(root, data, ctx) {
    const el = ui.parts.el;
    const label = ui.parts.label;
    const game = ui.game;
    const config = ctx.config;
    const view = data.view;
    const c = view.current || {};
    const champion = !!c.champion;
    const gymKey = (view.gym && view.gym.key) || '';
    const line = LINES[gymKey] || FALLBACK;

    const lead = [
      el('span', { class: 'nt-who', 'data-name': '', text: (view.boxer && view.boxer.name) || '' }),
      el('span', { class: 'nt-where', 'data-term': '', 'data-nowrap': '', text: (view.boxer && view.boxer.label) || '' }),
    ];

    // トレーナーのせりふ（言い切りはせりふの下に強く）
    const speech = [
      el('div', { class: 'ad-speaker', 'data-speaker': gymKey }, [
        label(line.who, { class: 'ad-who', 'data-nowrap': '' }),
        el('span', { class: 'ad-gym', 'data-gym-name': '', text: (view.gym && view.gym.name) || '' }),
      ]),
      el('p', { class: 'ad-line', 'data-line': champion ? 'champion' : 'normal' }, phrases('「' + (champion ? line.champion : line.normal) + '」')),
    ];
    // 言い切りは短い1行なので parts.phrases のふつうの形（T-506d。「」の中は分けない決まりなので小箱は1つ。1行に入る長さ）
    if (c.hopeless) speech.push(el('p', { class: 'ad-hopeless', 'data-hopeless': '' }, [ui.parts.phrases('「もう挑戦の声はかからない」')]));
    const bubble = el('div', { class: 'ad-bubble' + (champion ? ' ad-bubble-champion' : ''), 'data-bubble': '' }, speech);

    // 勧める理由（config.career.advice.conditions の note。王者への勧告は view.current.note）
    const reasons = el('div', { class: 'ad-reasons', 'data-reasons': '' });
    const reasonRow = (key, text) =>
      el('div', { class: 'ad-reason', 'data-reason': key }, [label('理由', { class: 'ad-reason-tag', 'data-nowrap': '' }), el('span', { class: 'ad-reason-text', 'data-reason-text': '' }, [ui.parts.phrases(text)])]);
    if (champion) {
      reasons.appendChild(reasonRow((c.reasons && c.reasons[0]) || 'champion', c.note || ''));
    } else {
      for (const key of c.reasons || []) {
        const cond = findKey(config.career.advice.conditions, key);
        if (cond) reasons.appendChild(reasonRow(key, cond.note));
      }
    }

    const accept = game.find(data, (a) => a.type === 'answer' && a.yes === true);
    const refuse = game.find(data, (a) => a.type === 'answer' && a.yes === false);
    // 受けた先の引退の形（試しにかけた先の view.ending。王者への勧告は勇退。ふつうの勧告も、勇退の条件を満たしていれば勇退〔T-522〕。
    // 条件は画面で判定しない）
    const afterAccept = accept && game.preview(data, accept);
    const ending = afterAccept && findKey(config.career.endings, afterAccept.ending);
    const endingText = ending ? ending.label + '（' + (ending.saved ? '名鑑に残る' : '名鑑に残らない') + '）' : '';

    // 項目の表
    // row：行に足すクラス（断ったときの影響の行は ad-fact-refuse。高さ 700 以上でピンチの見た目。T-515b）
    const fact = (name, value, attrs, row) =>
      el('div', { class: 'nt-fact' + (row ? ' ' + row : '') }, [label(name, { class: 'nt-fact-name', 'data-nowrap': '' }), el('span', Object.assign({ class: 'nt-fact-value', 'data-nowrap': '', text: value }, attrs || {}))]);
    const facts = [];
    if (champion) {
      facts.push(fact('受けたら', endingText, { 'data-accept-ending': (ending && ending.key) || '', 'data-saved': ending && ending.saved ? 'yes' : 'no' }));
    } else {
      // 見込みは1割刻みの言い方（T-611。E46 の current.chanceText：「2割」「1割未満」「9割超」。下馬評と同じ刻み）
      facts.push(fact('続けた場合の見込み', '目安 ' + (c.chanceText || ''), { 'data-chance': String(c.chance), 'data-chance-text': c.chanceText || '' }));
    }
    const max = config.career.advice.maxRefusals;
    facts.push(
      fact('断った回数', champion ? c.refusals + '回' : c.refusals + '回／' + max + '回まで', {
        'data-refusals': String(c.refusals),
        'data-max-refusals': champion ? '' : String(max),
      }, 'ad-fact-refuse')
    );
    if (c.leavesIfRefused) {
      facts.push(fact('次に断ると', 'ジムを離れて引退', { class: 'nt-fact-value ad-leaves', 'data-leaves': 'yes' }, 'ad-fact-refuse'));
    } else {
      const now = typeof c.trustRate === 'number' ? c.trustRate : 1;
      const value = now < 1 ? times(now) + ' → ' + times(c.trustRateIfRefused) : times(c.trustRateIfRefused);
      facts.push(fact('断ったときの練習', value, { 'data-trust-rate': String(c.trustRateIfRefused), 'data-trust-now': String(now) }, 'ad-fact-refuse'));
      if (champion) facts.push(fact('断っても', 'ジムは離れない', { 'data-leaves': 'no' }));
    }

    const body = [bubble, reasons, el('div', { class: 'nt-facts ad-facts', 'data-facts': '' }, facts)];

    // 先へ進むのは1回だけ（主ボタンと上の段のボタンで共通。画面がもう入れ替わっていたら進まない。rejected なら止めを外す）
    let done = false;
    let wrap = null;
    const go = (action) => {
      if (done || !action || (wrap && !wrap.isConnected)) return;
      done = true;
      const res = game.act(data, action);
      if (!res.ok) done = false;
    };

    const upper = [];
    if (accept) {
      const plainText = ending ? '引退すると：' + endingText : '引退すると、ここでキャリアが終わる';
      // 注意の文は parts.phrases の行を詰める形（T-506d。構えたときの文も同じ形。欄は2行ぶんの高さ）
      const says = (t) => [ui.parts.phrases(t, { class: 'phrases-fill' })];
      const note = el('p', { class: 'ad-note', 'data-accept-note': (ending && ending.key) || '' }, says(plainText));
      const button = el('button', { type: 'button', class: 'nt-sub', 'data-action': 'retire' }, [el('span', { 'data-nowrap': '', text: '引退する' })]);
      // 2回押しの組。1回目で構えて注意の文を替える（文の欄は2行ぶんの高さを取ってあるので、画面の高さは変わらない）
      const group = ui.parts.confirmGroup(() => {
        note.replaceChildren(...says('もう一度押すと、引退する' + (ending ? '（' + ending.label + '・' + (ending.saved ? '名鑑に残る' : '名鑑に残らない') + '）' : '')));
        note.setAttribute('data-armed-text', '');
      });
      group.add(button, () => go(accept), true);
      upper.push(note, button);
    }

    const form = champion ? 'champion' : c.leavesIfRefused ? 'last' : c.hopeless ? 'hopeless' : 'normal';
    const n = ui.parts.notice({
      name: 'advice',
      title: '引退勧告',
      tone: champion ? 'champion' : c.hopeless ? 'hopeless' : '',
      lead: lead,
      // 目標の1行（T-515b。高さ 700 以上だけ見せる）。断ると引退になる勧告（leavesIfRefused）では出さない。
      // 挑戦の声の確率は出さない（この画面は「続けた場合の見込み」を1割刻みで出すので、2つの数を並べない）。
      // 見込みのない勧告（hopeless の形）は、言い切り「もう挑戦の声はかからない」と並ぶので、見出しを「断って続けるなら」にする
      // （T-518。D-170 (3)。目標の言い方と距離は変えない）
      goal: form === 'last' ? null : ui.parts.noticeGoal(view.goal, config, form === 'hopeless' ? { noChance: true, tag: '断って続けるなら' } : { noChance: true }),
      body: body,
      upper: upper,
      primaryText: c.leavesIfRefused ? '断ってジムを離れる' : '断って続ける',
      primaryAction: 'refuse',
    });
    wrap = n.wrap;
    n.wrap.setAttribute('data-advice-form', form);
    n.primary.addEventListener('click', () => go(refuse));
    root.appendChild(n.wrap);
    ui.parts.watchLadder(n.wrap); // 目標の欄の道のり（T-515b）
  }

  ui.addScreen('advice', {
    data: ui.presets.defaultFor('advice'),
    presets: ui.presets.forScreen('advice'),
    render: render,
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
