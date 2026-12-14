'use strict';
// 練習（スピン）の画面（企画書2節「スロットの役」「リールの見せ方」・4節・7節・17節「画面一覧」の練習。T-208）。
// プレイ中の画面（360×560 でも1画面に収める）。局面 term の画面。
//
// 画面の作り（上から）
//   上の帯（.pr-band）：期の呼び方（view.boxer.label）・年齢・級（view.career.classLabel）／ジムの種類と名前・序列
//     （序列のあるジムだけ。名前は config.gymRank の立場の label）／戦績／王座までの距離の段階と次の目標（view.progress）
//     - 戦績の行（T-209）：N勝N敗N分 に、勝ちがあれば「うちNKO」（record.ko）。右に、ランカーの順位「N位」
//       （view.career.ranking。ランカーで王座のないとき）と連勝「N連勝」（view.career.streak。2つ以上続いたとき）
//     - .pr-top（帯の1行目の右）：「自分でやめる」（T-209。actions に quit があるときだけ。上の段・2回押し。
//       止まったリールを見せているあいだは出さない）
//     - .pr-band-extra（帯の下の行。T-209）：王座名（階級名つき。view.boxer.weightClassLabel と view.career.titleLabel）と
//       通算の防衛の回数（view.career.defenses）、年齢の印（view.boxer.agingLabel）。どれもなければ高さを取らない
//     - 1戦以上して負けのない選手（view.career.record の l が 0）は、帯の色を変える（data-undefeated。T-209）
//   知らせ（.pr-notices）：T-209 の怪我（view.condition.injury の重さの言い方と、今期の練習の倍率 trainingRate。
//     軽い怪我は画面を増やさず、次の期の帯でここに知らせる）。T-210 の当たり年（gymLottery。T-223 から短い言い方 tag と倍率と
//     抽選の中身の文）と試合なし（「今期は試合なし」と理由）もここ（notices の説明）。なければ高さを取らない
//   リール7本（.pr-reels）：並びは config.reelRows（上段4本・下段3本）。能力名は view.abilities の label
//     - 止まったリール：その期の reelStopped の metric（小さな字の指標名 label、大きな字の計測 text、印 mark）と伸び growth。
//       役の格（tier）ごとに色が違う（data-tier。絵の作り込みは M4）
//     - 計測のない期（埋もれ・試合のない期。metric.text が null。T-210）：計測の数字の代わりに役の格の名前（metric.tierLabel）。
//       指標名の欄は metric.label（「自主練」）。data-no-metric（企画書 V6）
//     - まだ止まっていないリール（イベントに reelStopped がない）：「？」
//     - 下段の4つ目の枠（.pr-boost）：伸びの倍率の合計「伸び×」（growthDetail の parts.total）。スピンのあとは押せるボタン
//       （data-action="detail"）で、押すと伸びの内訳（.pr-detail）が開く（T-210）
//     - ドパゾーン中（view.zone.active。T-210）：「伸び×」の上の空きに「ドパゾーン」の札（data-zone="何期目か"）、
//       リールのまわりを光らせる（.pr-reels-zone）。高さは足さない
//   能力一覧（.pr-abilities）：7能力の数値・ランク・前の期からの差（view.abilities の value・rank・delta）。
//     幅の広い画面は2列（左の列が上段のリール、右の列が下段のリールの能力）、幅320は1列。
//     下がった能力（delta が負。劣化）は差の欄に「DOWN」の印（T-209。企画書13節）。下がった能力があるときだけ、
//     差の欄を広げる（.pr-has-down。ない期の見た目は T-208 のまま）
//     能力一覧は入れ物 .pr-lower（リールとスピンのあいだの残りの高さを埋める）の中。伸びの内訳（T-210）はこの上に重ねて開く
//     （growthDetail の parts のうち 1.0 でないものと合計。成長型が判明する前は成長型の行を「？」。閉じるボタン。
//     T-223 から、倍率の行の下に合計に入らない添えの行〔ドパゾーン・80以上の半減〕。detailPanel の説明）
//   主ボタン「スピン」（いちばん下）
//   1画面に収まらないとき（帯の状態と知らせが重なったとき）だけ、描いたあとに測って詰める（fitToScreen。data-fit。T-210）
//
// 【動き】1期＝1タップ（企画書 V2）
//   - 「スピン」を押すと、game.act(data, spin, { screen: 'practice', draft: { stopped: true } }) で、スピンのあとの状態を
//     （局面が何であっても）まず practice の「止まったリール」（data-step="stopped"）で描く
//   - 止まったリールを見せたら、タップなしで game.proceed(data) で本来の局面の画面へ進む（局面 term なら次の期の practice。
//     止まる局面ならその画面）。待ち時間は Dopa.ui.timing の 'practice'（src/ui/timing.js。
//     動きを減らす設定のときは短い）。見せている途中に「スピン」を押すと、待たずにすぐ進む（スピンはかけない。二重に進まない）
//   - 自動で進むのは、進行が画面を移して描いたとき（Dopa.ui.game.live(data)）だけ。?screen= で直接開いた見本は止まったまま（K3）
//   - 試合のある期（その期のイベントに fightStarted がある。T-211）は、止まったリールのあと、本来の局面の画面の前に
//     game.proceed(data, { screen: 'fight' }) で試合の画面（fight）を挟む。fight から先（次の期の practice か止まる画面）は
//     fight が進める（src/ui/screen-fight.js）。試合のない期（fightStarted がない。noFight の期）は fight を出さない
//   - 「自分でやめる」（T-209）：1回目で構える（data-armed。文字が「本当にやめる」に替わる。幅と高さは変えない）。
//     構えたままもう一度押すと game.act(data, quit) で引退し、結果カード（T-215 までは「準備中」）へ進む。
//     スピンと同じく1回だけ（押したあとに二重に進まない）
//   - 伸びの内訳（T-210）：「伸び×」を押すと開き（aria-expanded・.pr の data-detail-open）、もう一度押すか「閉じる」で閉じる。
//     画面は移らない（画面だけの状態。見本は draft.detail で開いたところを描く）。止まったリールを見せているあいだに開いたら、
//     タップなしで先へ進むのをやめる（data-auto が外れる。先へはスピンで進む）
//
// 【演出】リールの止まり方とドパゾーン（T-401。docs/api.md 9節「演出（M4）」、docs/backlog.md M4 の F1〜F9）
//   - 動くのは、進行が描いた止まったリール（draft.stopped・game.live(data) が真・その期のイベントに reelStopped がある）だけ。
//     ?screen= の見本・既定の状態・スピンの前の練習（前の期の結果が残っているもの）では動かない
//   - 順：その期に zoneEnter があれば、先に段 zone（ゾーンに入る光。リールは7本とも回っている。「ドパゾーン」の大きな札）、
//     続けて段 reels（7本が config.abilityKeys の並び〔上の段の左から〕に1本ずつ止まる）。演出の途中は .pr に data-fx="段"
//   - 長さは Dopa.ui.timing の場面 zone・reels（画面と CSS に長さの数を書かない。CSS には JS から CSS 変数で渡す）。
//     reels の長さを拍に分け、1本が止まるまでの拍の数は timing.reelBeats()（特大以上は溜めて長く）。最後の1本のあとに1拍
//   - 止まり方は役の格で分ける（config.reel の bigTierFrom・hugeTierFrom・superFrom。画面に格の表を持たない）：
//     止まった瞬間のリールに data-stop="plain" | "big" | "huge" | "super"（大より下・大以上・特大以上・超特大以上）。
//     特大以上のリールは、止まる前の溜めの拍に data-tease（予告の光）、止まったあとは段 reels が終わるまで data-stop のまま光る
//   - 回っているリールは data-spin（計測・伸び・印・役の格を出さない）。そのリールの能力の差の欄は止まるまで伏せる
//     （能力一覧の行の data-fx-pending。高さと位置は変えない）
//   - 演出の途中で「スピン」を押すと、すぐ次へ進む（1回だけ）。「伸び×」で内訳を開くと、演出を終えた見た目にして、
//     タップなしで進むのをやめる。自動で進む待ち時間 practice は、演出が終わってから数える（data-auto は最初から立つ）
//   - 動きを減らす設定では、演出の場面の長さが 0（timing）なので演出を出さず、止まり終えた見た目をすぐ描く（setScale(0) も同じ）
//   - 見本は draft.fx（{ stage, step }）で、その段で止まった見た目を描く（時間で動かない。K3）。data-fx は立ったまま
//   - 演出が終わった見た目は、演出のない描き方と同じ（F3）
//
// 言葉と数は view・イベント・config から取る（D-059。画面に言葉の表を持たない）。確率・倍率・合計を計算し直さない（K5）。
// 状態（data）：src/ui/game.js の { state, view, actions, events }（draft.stopped があれば止まったリールを見せているところ、
// draft.detail があれば伸びの内訳を開いたところ）。
// 伸びの内訳の行の名前と並びは config.growthParts、内訳に添える行は config.growthExtras、試合のない理由の言い方は
// config.career.noFightLabels、当たり年の短い言い方は gymLottery の tag（T-223。docs/api.md 7節 E14〜E17）。
// 見本は src/ui/presets.js の表から作る。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  // 倍率の書き方（1.54 → 「×1.54」。小数2桁まで。見せ方の丸めだけ）
  function times(rate) {
    return '×' + String(Number(Number(rate).toFixed(2)));
  }

  // 伸びの書き方（4.62 → 「+4.6」、0 → 「+0」。小数1桁まで。見せ方の丸めだけ）
  function growthText(growth) {
    return '+' + String(Number(Number(growth).toFixed(1)));
  }

  // 前の期からの差の書き方（2 → 「+2」、-1 → 「−1」、0 → 空）
  function deltaText(delta) {
    if (!delta) return '';
    return delta > 0 ? '+' + delta : '−' + Math.abs(delta);
  }

  // 戦績の書き方（N勝N敗N分）
  function recordText(record) {
    const r = record || {};
    return (r.w || 0) + '勝' + (r.l || 0) + '敗' + (r.d || 0) + '分';
  }

  // KO の書き方（うちNKO）。勝ちがないときは出さない（「うち」は勝ちのうちの意味。T-209）
  function koText(record) {
    const r = record || {};
    return r.w ? `うち${r.ko || 0}KO` : '';
  }

  // 1戦以上して負けがないか（企画書8節「無敗の選手は帯の色を変える」。T-209）
  function undefeated(record) {
    const r = record || {};
    return (r.w || 0) + (r.l || 0) + (r.d || 0) > 0 && !r.l;
  }

  // 連勝を出すか。「連勝」は2つ以上続いた勝ちの言い方なので、1つ目の勝ちでは出さない（言葉の決まりで、ゲームの数値ではない）
  function streakShown(streak) {
    return streak > 1;
  }

  // その期のリールの結果（能力のキー → reelStopped）と伸びの内訳。内訳に添える行（T-223。docs/api.md 7節 E15）のために、
  // その期にドパゾーンの中だったか（zoneEnter か zoneContinue があるか）と、80以上の半減がかかったリールがあるか
  // （reelStopped のどれかの halved が真か）。どちらもイベントにある事実を見るだけ（計算しない）
  function spinOf(events) {
    const reels = {};
    let detail = null;
    let zone = false;
    let halved = false;
    for (const ev of events || []) {
      if (ev.type === 'reelStopped') {
        reels[ev.ability] = ev;
        if (ev.halved) halved = true;
      } else if (ev.type === 'growthDetail') detail = ev;
      else if (ev.type === 'zoneEnter' || ev.type === 'zoneContinue') zone = true;
    }
    return { reels: reels, detail: detail, extras: { zone: zone, halved: halved } };
  }

  function abilityOf(view, key) {
    for (const a of view.abilities || []) if (a.key === key) return a;
    return null;
  }

  function hasRank(config, gymKey) {
    for (const g of config.gyms || []) if (g.key === gymKey) return !!g.hasRank;
    return false;
  }

  // 上の帯
  function band(view, config) {
    const el = ui.parts.el;
    const label = ui.parts.label;
    const boxer = view.boxer || {};
    const career = view.career || {};
    const gym = view.gym || {};
    const progress = view.progress || {};

    const when = [el('span', { class: 'pr-term', 'data-term-label': '', 'data-nowrap': '', text: boxer.label || '' })];
    // 年齢。期の呼び方に同じ年齢が入っているとき（プロの「23歳 春」）は重ねて出さない（見せ方だけ）
    const age = boxer.age + '歳';
    if (String(boxer.label || '').indexOf(age) < 0) when.push(el('span', { class: 'pr-age', 'data-age': '', 'data-nowrap': '', text: age }));
    when.push(el('span', { class: 'pr-class', 'data-class': '', 'data-nowrap': '', text: career.classLabel || '' }));
    const row1 = el('div', { class: 'pr-band-row pr-when' }, [el('div', { class: 'pr-when-main' }, when), el('div', { class: 'pr-top', 'data-top-actions': '' })]);

    const gymParts = [
      el('span', { class: 'pr-gym-kind', 'data-gym-kind': '', 'data-nowrap': '', text: gym.label || '' }),
      el('span', { class: 'pr-gym-name', 'data-gym-name': '', 'data-nowrap': '', text: gym.name || '' }),
    ];
    if (gym.rank && hasRank(config, gym.key) && config.gymRank[gym.rank]) {
      gymParts.push(el('span', { class: 'pr-rank pr-rank-' + gym.rank, 'data-rank': gym.rank, 'data-nowrap': '', text: config.gymRank[gym.rank].label }));
    }
    const row2 = el('div', { class: 'pr-band-row pr-gym' }, gymParts);

    const standing = [
      label('戦績', { class: 'pr-band-name', 'data-nowrap': '' }),
      el('span', { class: 'pr-record', 'data-record': '', 'data-nowrap': '', text: recordText(career.record) }),
    ];
    const ko = koText(career.record);
    if (ko) standing.push(el('span', { class: 'pr-ko', 'data-ko': '', 'data-nowrap': '', text: ko }));
    // 右に、ランカーの順位と連勝（T-209）
    const marks = [];
    if (career.ranked && !career.title && career.ranking > 0) {
      marks.push(el('span', { class: 'pr-chip pr-ranking', 'data-ranking': String(career.ranking), 'data-nowrap': '', text: career.ranking + '位' }));
    }
    if (streakShown(career.streak)) {
      marks.push(el('span', { class: 'pr-chip pr-streak', 'data-streak': String(career.streak), 'data-nowrap': '', text: career.streak + '連勝' }));
    }
    if (marks.length) standing.push(el('span', { class: 'pr-standing-marks' }, marks));
    const row3 = el('div', { class: 'pr-band-row pr-standing' }, standing);

    const row4 = el('div', { class: 'pr-band-row pr-progress' }, [
      label('王座まで', { class: 'pr-band-name', 'data-nowrap': '' }),
      el('span', { class: 'pr-distance', 'data-distance': '', 'data-nowrap': '', text: progress.stage || '' }),
      label('次の目標', { class: 'pr-band-name pr-goal-name', 'data-nowrap': '' }),
      el('span', { class: 'pr-goal', 'data-next-goal': '', 'data-nowrap': '', text: progress.nextGoal || '—' }),
    ]);

    // 帯の下の行（T-209）：王座名（階級名つき）と通算の防衛の回数、年齢の印
    const extra = [];
    if (career.title) {
      extra.push(
        el('span', { class: 'pr-chip pr-title', 'data-title': career.title, 'data-nowrap': '' }, [
          el('span', { class: 'pr-title-name', 'data-title-name': '', text: [boxer.weightClassLabel, career.titleLabel].filter(Boolean).join(' ') }),
          el('span', { class: 'pr-defenses', 'data-defenses': String(career.defenses || 0), text: '通算防衛' + (career.defenses || 0) + '回' }),
        ])
      );
    }
    if (boxer.agingLabel) extra.push(el('span', { class: 'pr-chip pr-aging', 'data-aging': '', 'data-nowrap': '', text: boxer.agingLabel }));

    const attrs = { class: 'pr-band', 'data-band': '' };
    if (undefeated(career.record)) {
      attrs.class += ' pr-band-undefeated';
      attrs['data-undefeated'] = '';
    }
    return el('header', attrs, [row1, row2, row3, row4, el('div', { class: 'pr-band-extra', 'data-band-extra': '' }, extra)]);
  }

  function eventOf(events, type) {
    for (const ev of events || []) if (ev.type === type) return ev;
    return null;
  }

  // 知らせ（.pr-notices。帯とリールのあいだ）
  //   - 怪我（T-209）：前の期から持ち越した怪我（view.condition.injury）。重さの言い方と、今期の練習の倍率だけを出す
  //     （部位や傷病の言い方は出さない。D-053）
  //   - 試合なし（T-210）：止まったリールを見せているあいだは、その期の fightResult が noFight なら「今期は試合なし」と理由。
  //     スピンの前は、前もって決まっている view.condition.noFight（E4）。スピンの前に出ている結果は前の期のものなので、
  //     前の期の試合なしは「今期」と言わない（出さない）
  //   - 当たり年（T-210。T-223）：出稽古ジムの抽選（gymLottery）の短い言い方（tag。大当たり・ふつう・外れ）と練習の倍率、
  //     そのあとに抽選の中身の文（label）。幅が足りなければ、文だけが次の行に回る（どれも折れない）。
  //     リールに出ている結果と同じ期の抽選
  function notices(view, config, events, stopped) {
    const el = ui.parts.el;
    const label = ui.parts.label;
    const items = [];
    const lottery = eventOf(events, 'gymLottery');
    if (lottery) {
      const tone = lottery.training > 1 ? ' pr-lottery-up' : lottery.training < 1 ? ' pr-lottery-down' : '';
      items.push(
        el('div', { class: 'pr-notice pr-notice-lottery' + tone, 'data-notice': 'lottery', 'data-lottery': lottery.key || '' }, [
          el('span', { class: 'pr-notice-tag pr-lottery-tag', 'data-lottery-tag': '', 'data-nowrap': '', text: lottery.tag || '' }),
          el('span', { class: 'pr-notice-pair', 'data-nowrap': '' }, [
            label('練習の伸び', { class: 'pr-notice-text', 'data-nowrap': '' }),
            el('span', { class: 'pr-notice-rate', 'data-lottery-rate': '', 'data-nowrap': '', text: times(lottery.training) }),
          ]),
          el('span', { class: 'pr-lottery-text', 'data-lottery-label': '', 'data-nowrap': '', text: lottery.label || '' }),
        ])
      );
    }
    const fight = eventOf(events, 'fightResult');
    const noFight = stopped ? (fight && fight.result === 'noFight' ? fight.reason || '' : null) : (view.condition && view.condition.noFight) || null;
    if (noFight !== null) {
      // 理由の言い方は、理由のキーで config.career.noFightLabels を引く（docs/api.md 7節 E16。怪我は重さの言い方だけ。D-053）
      const noFightLabels = (config.career && config.career.noFightLabels) || {};
      items.push(
        el('div', { class: 'pr-notice pr-notice-nofight', 'data-notice': 'nofight', 'data-reason': noFight }, [
          el('span', { class: 'pr-notice-tag pr-nofight-tag', 'data-nowrap': '', text: '今期は試合なし' }),
          label('理由', { class: 'pr-notice-text', 'data-nowrap': '' }),
          el('span', { class: 'pr-notice-reason', 'data-nofight-reason': '', 'data-nowrap': '', text: noFightLabels[noFight] || '' }),
        ])
      );
    }
    const injury = view.condition && view.condition.injury;
    if (injury) {
      items.push(
        el('div', { class: 'pr-notice pr-notice-injury', 'data-notice': 'injury', 'data-injury': injury.severity || '' }, [
          el('span', { class: 'pr-notice-tag', 'data-injury-label': '', 'data-nowrap': '', text: injury.label || '' }),
          label('今期の練習の伸び', { class: 'pr-notice-text', 'data-nowrap': '' }),
          el('span', { class: 'pr-notice-rate', 'data-injury-rate': '', 'data-nowrap': '', text: times(injury.trainingRate) }),
        ])
      );
    }
    return el('div', { class: 'pr-notices', 'data-notices': '' }, items);
  }

  // 止まり方（T-401）：役の格を config.reel の境目（bigTierFrom・hugeTierFrom・superFrom）と比べて分ける。
  // 'super'（超特大以上）・'huge'（特大以上）・'big'（大以上）・'plain'（それより下）。画面に格の表を持たない
  function stopKind(config, tier) {
    const tiers = (config.reel && config.reel.tiers) || [];
    const at = (key) => tiers.findIndex((t) => t.key === key);
    const i = at(tier);
    if (i < 0) return 'plain';
    if (i >= at(config.reel.superFrom)) return 'super';
    if (i >= at(config.reel.hugeTierFrom)) return 'huge';
    if (i >= at(config.reel.bigTierFrom)) return 'big';
    return 'plain';
  }

  // 回っているリール1本（T-401。演出の途中だけ）。計測・伸び・印・役の格は出さない（まだ止まっていない）
  function spinningReel(view, key) {
    const el = ui.parts.el;
    const ab = abilityOf(view, key);
    return el('div', { class: 'pr-reel pr-reel-spin', 'data-ability': key, 'data-spin': '' }, [
      el('span', { class: 'pr-reel-name', 'data-label': '', 'data-nowrap': '', text: ab ? ab.label : key }),
      el('div', { class: 'pr-reel-window' }, [el('span', { class: 'pr-reel-strip', 'aria-hidden': 'true' })]),
    ]);
  }

  // リール1本
  function reel(view, key, stopped) {
    const el = ui.parts.el;
    const ab = abilityOf(view, key);
    const name = el('span', { class: 'pr-reel-name', 'data-label': '', 'data-nowrap': '', text: ab ? ab.label : key });
    let windowEl;
    const attrs = { class: 'pr-reel', 'data-ability': key };
    if (stopped) {
      const m = stopped.metric || {};
      attrs['data-tier'] = stopped.tier;
      attrs.class += ' pr-tier-' + stopped.tier;
      const growth = [el('span', { class: 'pr-growth-value', 'data-growth': '', text: growthText(stopped.growth) })];
      if (m.mark) growth.push(el('span', { class: 'pr-mark', 'data-mark': '', text: m.mark }));
      // 計測のない期（埋もれ・試合のない期。metric.text が null。T-210）は、計測の数字の代わりに役の格の名前
      // （metric.tierLabel）を出す。指標名の欄には metric.label（「自主練」）が入る（企画書 V6）
      const noMetric = m.text === null || m.text === undefined;
      if (noMetric) attrs['data-no-metric'] = '';
      windowEl = el('div', { class: 'pr-reel-window' }, [
        el('span', { class: 'pr-metric-label', 'data-metric-label': '', text: m.label || '' }),
        noMetric
          ? el('span', { class: 'pr-metric pr-metric-tier', 'data-tier-label': '', 'data-nowrap': '', text: m.tierLabel || '' })
          : el('span', { class: 'pr-metric', 'data-metric': '', 'data-nowrap': '', text: m.text }),
        el('span', { class: 'pr-growth', 'data-nowrap': '' }, growth),
      ]);
    } else {
      attrs.class += ' pr-reel-idle';
      windowEl = el('div', { class: 'pr-reel-window' }, [el('span', { class: 'pr-reel-blank', 'aria-hidden': 'true', text: '？' })]);
    }
    return el('div', attrs, [name, windowEl]);
  }

  // 「ドパゾーン」の言葉（内訳に添える行と同じ config.growthExtras の zone の label。T-223）
  function zoneWordOf(config) {
    return ((config.growthExtras || []).filter((x) => x.key === 'zone')[0] || {}).label || '';
  }

  function reels(view, config, spin) {
    const el = ui.parts.el;
    const rows = config.reelRows.map((keys, i) => {
      const cells = keys.map((key) => reel(view, key, spin.reels[key] || null));
      return el('div', { class: 'pr-reel-row', 'data-row': String(i) }, cells);
    });
    // 下段の空いた枠に「伸び×」（伸びの倍率の合計）。内訳があるとき（スピンのあと）は押せるボタンにして、押すと内訳が開く（T-210）
    const total = spin.detail && spin.detail.parts ? spin.detail.parts.total : null;
    const boostChildren = [
      el('span', { class: 'pr-boost-name', 'data-label': '', 'data-nowrap': '', text: '伸び' }),
      el('span', { class: 'pr-boost-value', 'data-boost-total': '', 'data-nowrap': '', text: typeof total === 'number' ? times(total) : '×—' }),
    ];
    const boost =
      typeof total === 'number'
        ? el('button', { type: 'button', class: 'pr-boost', 'data-boost': '', 'data-action': 'detail', 'aria-expanded': 'false', 'aria-controls': 'pr-detail' }, boostChildren)
        : el('div', { class: 'pr-boost', 'data-boost': '' }, boostChildren);
    rows[rows.length - 1].appendChild(boost);
    // ドパゾーン中（view.zone.active。T-210）：「伸び×」の上の空き（下段の4つ目の列の、能力名の高さ）に「ドパゾーン」の札。
    // 高さを足さない。リールのまわりもゾーンの見た目にする（.pr-reels-zone）
    // 札の言葉は、内訳に添える行と同じ config.growthExtras の zone の label（T-223）
    if (view.zone && view.zone.active) {
      const terms = view.zone.terms || 0;
      const zoneWord = zoneWordOf(config);
      rows[rows.length - 1].appendChild(
        el('span', { class: 'pr-zone-badge', 'data-zone': String(terms), 'data-label': '', 'data-nowrap': '', 'aria-label': zoneWord + ' ' + terms + '期目', text: zoneWord })
      );
    }
    return el('section', { class: 'pr-reels' + (view.zone && view.zone.active ? ' pr-reels-zone' : ''), 'data-reels': '' }, rows);
  }

  // 行の添え書き（その行の中身の名前。view から取れて、期によって変わらないものだけ：成長型の名前とモードの名前）。
  // ジムの名前は帯に出ていて、幅320の2列に収まらないことがある（出稽古ジム）ので添えない
  function partNote(view, key) {
    if (key === 'growthType') return view.boxer.growthTypeLabel || '';
    if (key === 'mode') return view.modeLabel || '';
    return '';
  }

  // 伸びの内訳（T-210。企画書7節・U4）：growthDetail の parts のうち 1.0 でないものと合計。行の名前と並びは config.growthParts
  // （T-223。docs/api.md 7節 E14）。成長型が判明する前（view.boxer.growthType が null）は、成長型の行を倍率ではなく「？」で出す
  // （倍率が 1.0 でも行を出す。出したり消したりすると伏せている成長型がわかる。M2 の「PM が決めたこと」12）。
  // 倍率の行の下に、合計に入らない添えの行（config.growthExtras。T-223。E15・D-065）：その期にドパゾーンの中なら zone の行、
  // 80以上の半減がかかったリールがあれば halved の行。倍率の行と見分けがつくよう、区切りの線の下に、弱い色の字で出す
  // （目印は data-extras〔入れ物〕・data-extra="zone" | "halved"・data-extra-label・data-extra-effect）
  function detailPanel(view, config, parts, extras, open) {
    const el = ui.parts.el;
    const label = ui.parts.label;
    const hidden = !view.boxer.growthType;
    const rows = [];
    for (const def of config.growthParts || []) {
      const key = def.key;
      if (typeof parts[key] !== 'number') continue;
      const masked = key === 'growthType' && hidden;
      if (!masked && parts[key] === 1) continue;
      const note = masked ? '' : partNote(view, key);
      const nameParts = [label(def.label, { class: 'pr-part-name', 'data-nowrap': '' })];
      if (note) nameParts.push(el('span', { class: 'pr-part-note', 'data-part-note': '', 'data-nowrap': '', text: note }));
      rows.push(
        el('div', { class: 'pr-part', 'data-part': key }, [
          el('span', { class: 'pr-part-head' }, nameParts),
          el('span', { class: 'pr-part-rate' + (masked ? ' pr-part-masked' : ''), 'data-part-rate': '', 'data-nowrap': '', text: masked ? '？' : times(parts[key]) }),
        ])
      );
    }
    const extraRows = [];
    for (const def of config.growthExtras || []) {
      if (!extras[def.key]) continue;
      extraRows.push(
        el('div', { class: 'pr-extra', 'data-extra': def.key }, [
          label(def.label, { class: 'pr-extra-name', 'data-extra-label': '', 'data-nowrap': '' }),
          el('span', { class: 'pr-extra-effect', 'data-extra-effect': '', 'data-nowrap': '', text: def.effect }),
        ])
      );
    }
    const close = el('button', { type: 'button', class: 'pr-detail-close', 'data-action': 'close-detail' }, [el('span', { 'data-nowrap': '', text: '閉じる' })]);
    const head = el('div', { class: 'pr-detail-head' }, [
      label('伸びの内訳', { class: 'pr-detail-title', 'data-nowrap': '' }),
      el('span', { class: 'pr-detail-total', 'data-part-total': '', 'data-nowrap': '' }, [
        label('合計', { class: 'pr-part-name', 'data-nowrap': '' }),
        el('span', { class: 'pr-detail-total-value', 'data-nowrap': '', text: times(parts.total) }),
      ]),
      close,
    ]);
    const body = [head, el('div', { class: 'pr-parts', 'data-parts': '' }, rows)];
    if (extraRows.length) body.push(el('div', { class: 'pr-extras', 'data-extras': '' }, extraRows));
    const attrs = { class: 'pr-detail', id: 'pr-detail', 'data-detail': '', role: 'region', 'aria-label': '伸びの内訳' };
    if (!open) attrs.hidden = '';
    return { panel: el('div', attrs, body), close: close };
  }

  // 能力一覧
  function abilities(view, config) {
    const el = ui.parts.el;
    const items = [];
    let down = false;
    for (const keys of config.reelRows) {
      for (const key of keys) {
        const ab = abilityOf(view, key);
        if (!ab) continue;
        // 下がった能力（劣化）は DOWN の印（T-209）。差の数は data-delta に残す
        const attrs = { class: 'pr-ab-delta' + (ab.delta > 0 ? ' pr-up' : ab.delta < 0 ? ' pr-down' : ''), 'data-delta': String(ab.delta || 0), 'data-nowrap': '', text: ab.delta < 0 ? 'DOWN' : deltaText(ab.delta) };
        if (ab.delta < 0) {
          attrs['data-down'] = '';
          attrs['aria-label'] = 'DOWN ' + deltaText(ab.delta);
          down = true;
        }
        items.push(
          el('div', { class: 'pr-ab', 'data-ability': key }, [
            el('span', { class: 'pr-ab-name', 'data-label': '', 'data-nowrap': '', text: ab.label }),
            el('span', { class: 'pr-ab-value', 'data-value': '', 'data-nowrap': '', text: String(ab.value) }),
            el('span', { class: 'pr-ab-rank pr-rank-letter-' + ab.rank, 'data-rank-letter': '', 'data-nowrap': '', text: ab.rank }),
            el('span', attrs),
          ])
        );
      }
    }
    return el('section', { class: 'pr-abilities' + (down ? ' pr-has-down' : ''), 'data-abilities': '' }, items);
  }

  // リールの演出（T-401）。止まり終えた見た目（reels() と abilities() が描いたもの）の上で、段ごとの見た目に切り替える。
  // show(stage, step) で、その段で止まった見た目にする（見本はこれだけ。時間で動かない）。play() は進行が描いた画面で、
  // Dopa.ui.timing の長さで段を進め、終わったら done() を呼ぶ。finish() は止まり終えた見た目に戻す（演出のない描き方と同じ DOM）。
  // ゲームのルールは持たない（止まる順は config.abilityKeys、止まり方の分け方は config.reel の境目、長さは timing）
  // 演出の長さを CSS へ渡す変数（1拍・ゾーンの光・回り始めから止まり終えるまで。src/styles/practice.css が読む）
  const FX_VARS = ['--fx-beat', '--fx-zone', '--fx-spin'];

  function reelFx(view, config, spin, wrap, reelsEl, abilitiesEl) {
    const el = ui.parts.el;
    const keys = (config.abilityKeys || []).filter((k) => spin.reels[k]);
    const stoppedEls = {};
    const spinEls = {};
    for (const k of keys) stoppedEls[k] = reelsEl.querySelector('.pr-reel[data-ability="' + k + '"]');
    let banner = null;
    let timers = [];
    let running = false;

    const put = (key, spinning) => {
      const now = spinning ? spinEls[key] || (spinEls[key] = spinningReel(view, key)) : stoppedEls[key];
      const other = spinning ? stoppedEls[key] : spinEls[key];
      if (other && other.parentNode) other.replaceWith(now);
      now.removeAttribute('data-stop');
      now.removeAttribute('data-tease');
      const row = abilitiesEl.querySelector('.pr-ab[data-ability="' + key + '"]');
      if (row) {
        if (spinning) row.setAttribute('data-fx-pending', '');
        else row.removeAttribute('data-fx-pending');
      }
      return now;
    };
    const isHuge = (key) => {
      const kind = stopKind(config, spin.reels[key].tier);
      return kind === 'huge' || kind === 'super';
    };

    function show(stage, step) {
      const n = stage === 'reels' ? Math.max(0, Math.min(keys.length, Number(step) || 0)) : 0;
      keys.forEach((key, i) => put(key, i >= n));
      // 止まった瞬間のリール（その段で最後に止まった1本）に、格ごとの止まり方。特大以上のリールは、止まったあとも
      // この段が終わるまで光ったまま（ほかのリールが止まっても消えない）
      for (let i = 0; i < n; i++) {
        if (i === n - 1 || isHuge(keys[i])) stoppedEls[keys[i]].setAttribute('data-stop', stopKind(config, spin.reels[keys[i]].tier));
      }
      // 次に止まるリールが特大以上なら、溜めの拍の予告の光
      if (stage === 'reels' && n < keys.length && isHuge(keys[n])) spinEls[keys[n]].setAttribute('data-tease', '');
      // ゾーンに入る光：リールのまわりを強く光らせ、「ドパゾーン」の大きな札を重ねる
      if (stage === 'zone') {
        reelsEl.classList.add('pr-reels-zone-in');
        if (!banner) {
          banner = el('div', { class: 'pr-zone-flash', 'data-fx-banner': 'zone', 'aria-hidden': 'true' }, [
            el('span', { class: 'pr-zone-flash-word', 'data-nowrap': '', text: zoneWordOf(config) }),
          ]);
        }
        if (!banner.parentNode) reelsEl.appendChild(banner);
      } else {
        reelsEl.classList.remove('pr-reels-zone-in');
        if (banner && banner.parentNode) banner.remove();
      }
      wrap.setAttribute('data-fx', stage);
    }

    function stop() {
      for (const id of timers) global.clearTimeout(id);
      timers = [];
      running = false;
    }

    function finish() {
      stop();
      keys.forEach((key) => put(key, false));
      reelsEl.classList.remove('pr-reels-zone-in');
      if (banner && banner.parentNode) banner.remove();
      wrap.removeAttribute('data-fx');
      wrap.removeAttribute('data-fx-live');
      wrap.removeAttribute('style');
    }

    // 進行が描いた画面の演出。長さが 0（動きを減らす設定・setScale(0)）なら演出を出さずに false
    function play(zoneFirst, done) {
      const zoneMs = zoneFirst ? ui.timing.wait('zone') : 0;
      const reelsMs = ui.timing.wait('reels');
      if (!keys.length || (zoneMs <= 0 && reelsMs <= 0)) return false;
      const beats = ui.timing.reelBeats();
      const weights = keys.map((k) => (isHuge(k) ? beats.huge : beats.plain));
      const totalBeats = weights.reduce((a, b) => a + b, 0) + beats.plain;
      const beat = reelsMs / totalBeats;
      running = true;
      wrap.setAttribute('data-fx-live', '');
      // style 属性の文字で渡す（CSSOM の wrap.style で書くと、外したあとにブラウザが空の style 属性を書き戻すことがある。
      // 演出が終わった DOM を、演出のない描き方と同じにするため）
      const lengths = [beat, zoneMs, zoneMs + reelsMs];
      wrap.setAttribute('style', FX_VARS.map((name, i) => name + ': ' + lengths[i] + 'ms').join('; '));
      const at = (ms, fn) => {
        timers.push(
          global.setTimeout(() => {
            if (!running || !wrap.isConnected) return;
            fn();
          }, ms)
        );
      };
      if (zoneMs > 0) show('zone');
      if (reelsMs > 0) {
        if (zoneMs > 0) at(zoneMs, () => show('reels', 0));
        else show('reels', 0);
        let t = 0;
        keys.forEach((key, i) => {
          t += weights[i];
          at(zoneMs + t * beat, () => show('reels', i + 1));
        });
      }
      at(zoneMs + reelsMs, () => {
        finish();
        done();
      });
      return true;
    }

    return { keys: keys, show: show, play: play, finish: finish, stop: stop, running: () => running };
  }

  // 1画面に収まらないときだけ詰める（T-210）。帯の状態（T-209）と知らせ（怪我・試合なし・当たり年）が重なると、
  // 幅320・高さ568や幅360・高さ560で表示領域を越えることがある。描いたあとに高さを測り、越えていれば段1、
  // それでも越えていれば段2の詰め方（CSS の .pr-fit1・.pr-fit2）を付ける。収まっている画面には何も付けない（見た目は変わらない）。
  // 表示領域の大きさが変わったら（端末の向きなど）測り直す。目印は data-fit（"1" か "2"）
  function fitToScreen(wrap) {
    const doc = global.document && global.document.documentElement;
    if (!doc || typeof global.innerHeight !== 'number') return;
    const over = () => doc.scrollHeight > global.innerHeight + 0.5;
    const measure = () => {
      wrap.classList.remove('pr-fit1', 'pr-fit2');
      wrap.removeAttribute('data-fit');
      for (const level of [1, 2]) {
        if (!over()) return;
        wrap.classList.add('pr-fit' + level);
        wrap.setAttribute('data-fit', String(level));
      }
    };
    measure();
    if (typeof global.addEventListener !== 'function') return;
    const onResize = () => {
      if (!wrap.isConnected) {
        global.removeEventListener('resize', onResize);
        return;
      }
      measure();
    };
    global.addEventListener('resize', onResize);
  }

  function render(root, data, ctx) {
    const el = ui.parts.el;
    const game = ui.game;
    const config = ctx.config;
    const view = data.view;
    const spin = spinOf(data.events);
    const stopped = !!(data.draft && data.draft.stopped);

    const action = game.find(data, (a) => a.type === 'spin');
    const primary = el('button', { type: 'button', class: 'pr-spin', 'data-primary': '', 'data-action': 'spin' }, [el('span', { 'data-nowrap': '', text: 'スピン' })]);

    const bandEl = band(view, config);
    const reelsEl = reels(view, config, spin);
    // 能力一覧の入れ物（.pr-lower）は、リールとスピンのあいだの残りの高さを埋める。伸びの内訳（T-210）はこの上に重ねて開く
    // （画面の高さを変えない。「伸び×」とスピンは隠さない）
    const abilitiesEl = abilities(view, config);
    const lower = el('div', { class: 'pr-lower' }, [abilitiesEl]);
    const wrap = el('div', { class: 'pr' + (stopped ? ' pr-is-stopped' : ''), 'data-step': stopped ? 'stopped' : 'ready' }, [
      bandEl,
      notices(view, config, data.events, stopped),
      reelsEl,
      lower,
      primary,
    ]);
    if (view.zone && view.zone.active) wrap.setAttribute('data-zone-active', '');

    let done = false;
    let cancel = null;

    // 演出（T-401）：見本は draft.fx の段で止めて描く。進行が描いた止まったリールは、下で play() する
    const fx = stopped ? reelFx(view, config, spin, wrap, reelsEl, abilitiesEl) : null;
    const fxDraft = data.draft && data.draft.fx;
    if (fx && fx.keys.length && fxDraft && (fxDraft.stage === 'reels' || fxDraft.stage === 'zone')) fx.show(fxDraft.stage, fxDraft.step);

    // 伸びの内訳（T-210）：「伸び×」を押すと開き、もう一度押すか「閉じる」で閉じる。開いているのは画面だけの状態
    // （見本は draft.detail で開いたところを描く）。止まったリールを見せているあいだに開いたら、タップなしで先へ進むのをやめる
    // （内訳を読んでいるあいだに画面が替わらない。先へはスピンで進む）
    const boostBtn = reelsEl.querySelector('button[data-boost]');
    if (boostBtn && spin.detail && spin.detail.parts) {
      const d = detailPanel(view, config, spin.detail.parts, spin.extras, !!(data.draft && data.draft.detail));
      lower.appendChild(d.panel);
      const setOpen = (open) => {
        if (open) d.panel.removeAttribute('hidden');
        else d.panel.setAttribute('hidden', '');
        boostBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
        if (open) wrap.setAttribute('data-detail-open', '');
        else wrap.removeAttribute('data-detail-open');
        if (open && fx && fx.running()) fx.finish();
        if (open && (cancel || wrap.hasAttribute('data-auto'))) {
          if (cancel) cancel();
          cancel = null;
          wrap.removeAttribute('data-auto');
        }
      };
      setOpen(!d.panel.hasAttribute('hidden'));
      boostBtn.addEventListener('click', () => setOpen(d.panel.hasAttribute('hidden')));
      d.close.addEventListener('click', () => {
        setOpen(false);
        if (typeof boostBtn.focus === 'function') boostBtn.focus();
      });
    }

    // 「自分でやめる」（T-209）：actions に quit があるときだけ、帯の1行目の右（上の段）に2回押しで置く。
    // 止まったリールを見せているあいだ（タップなしで次へ進むところ）は出さない
    const quit = stopped ? null : game.find(data, (a) => a.type === 'quit');
    if (quit) {
      const quitLabel = el('span', { class: 'pr-quit-label', 'data-nowrap': '', text: '自分でやめる' });
      const quitBtn = el('button', { type: 'button', class: 'pr-quit', 'data-action': 'quit' }, [quitLabel]);
      // 構えたら文字を替える（同じ文字数なので幅も高さも変わらない）
      const group = ui.parts.confirmGroup(() => {
        quitLabel.textContent = '本当にやめる';
        quitLabel.setAttribute('data-armed-text', '');
      });
      group.add(
        quitBtn,
        () => {
          if (done || !wrap.isConnected) return;
          done = true;
          if (cancel) cancel();
          const res = game.act(data, quit);
          if (!res.ok) done = false;
        },
        true
      );
      bandEl.querySelector('[data-top-actions]').appendChild(quitBtn);
    }
    // 帯の行や知らせが増えたとき（「自分でやめる」・帯の下の行・知らせ）は、幅320で縦を詰める目印（CSS の .pr-dense）
    if (quit || wrap.querySelector('[data-band-extra] > *, [data-notices] > *')) wrap.classList.add('pr-dense');

    // 止まったリールを見せたあと、本来の局面の画面へ（1回だけ。画面がもう入れ替わっていたら進まない）。
    // 試合のある期（fightStarted がある。T-211）は、先に試合の画面 fight へ寄り道する（同じ状態とイベントのまま）
    function afterStop() {
      if (done || !wrap.isConnected) return;
      done = true;
      if (cancel) cancel();
      if (fx) fx.stop();
      // 試合のある期は試合の画面へ。試合のない期にドクターストップになったら、怪我の知らせ（injury:stop の形。T-213）へ
      if (eventOf(data.events, 'fightStarted')) game.proceed(data, { screen: 'fight' });
      else if (game.doctorStop(data.events)) game.proceed(data, { screen: 'injury' });
      else game.proceed(data);
    }

    // スピン（1回だけ。rejected なら押し直せる）
    function spinNow() {
      if (done || !action || !wrap.isConnected) return;
      done = true;
      const res = game.act(data, action, { screen: 'practice', draft: { stopped: true } });
      if (!res.ok) done = false;
    }

    primary.addEventListener('click', stopped ? afterStop : spinNow);
    root.appendChild(wrap);
    fitToScreen(wrap);

    // 止まったリールを見せたら、タップなしで次へ（進行で来たときだけ。?screen= で開いた見本は止まったまま）。
    // リールの演出（T-401）があるときは、演出が終わってから待ち時間 practice を数える（data-auto は最初から立てる）
    if (stopped && game.live(data) && !wrap.hasAttribute('data-detail-open')) {
      wrap.setAttribute('data-auto', '');
      const startWait = () => {
        if (done || !wrap.isConnected || !wrap.hasAttribute('data-auto')) return;
        cancel = ui.timing.after('practice', afterStop);
      };
      const played = !fxDraft && fx && fx.play(!!eventOf(data.events, 'zoneEnter'), startWait);
      if (!played) startWait();
    }
  }

  ui.addScreen('practice', {
    data: ui.presets.defaultFor('practice'),
    presets: ui.presets.forScreen('practice'),
    render: render,
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
