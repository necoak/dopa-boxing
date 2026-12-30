'use strict';
// 試合の画面（企画書8節「試合」「アマ（高校）の大会」「試合の演出」・12節「王座」・17節「画面一覧」の試合・王座戦・防衛戦。T-211）。
// プレイ中の画面（360×560 でも1画面に収める）。局面と1対1ではない画面：局面 term の spin が返したイベント
// （fightStarted・fightRound・fightResult・titleWon・titleDefended・titleLost）から出す（docs/api.md 4節の2つ目の表）。
//
// 画面の作り（上から）
//   上の帯（.fi-band）：戦績（view.career.record。勝ちがあれば「うちNKO」）、右に王座までの距離の段階（view.progress.stage）と
//     ランカーの順位（view.career.ranking。ランカーで王座のないとき）。view は試合のあとの状態。
//     決着を伏せている演出の段 rounds のあいだだけ、同じ作り（band）に fightResult.beforeFight（E35。試合の前の値。形は view の
//     一部と同じ）を渡して描き、帯に data-band-before を立てる（T-422。D-109）。決着とともに view で描き直す
//   見出し（.fi-head）：試合の種類（fightStarted.label。アマは大会名）とラウンド数（fightStarted.rounds。アマは出さない）。
//     王座の懸かった試合は、階級名つきの王座名（view.boxer.weightClassLabel と、titleAtStake の config.career.titles の label）
//   懸かるもの（.fi-stakes。プロだけ。T-514）：見出しの下の1行。ピンチの札は「負けると…」の行（adviceRisk）の前（T-610）
//   対戦カード（.fi-card。プロだけ。T-610。parts.matchCard）：両者の名前・スタイル（自分は view.boxer、相手は fightStarted.opponent。
//     呼び方は config.fight.kinds の opponentLabel。E20）、戦力・攻守体の棒・下馬評（比・言葉・キーの色。練習の前と比が違えば
//     「前 → 今」）・解説の一言（fightStarted.card。E44）。値を計算し直さない（K5）
//   ゲージ（.fi-gauges。プロだけ。T-610）：両者の体力・スタミナ・メンタル（始まりは fightStarted.gauges、ラウンドごとに fightRound の値）
//   ラウンドの行（.fi-rounds。プロだけ）：fightRound ごとに、R・取った側の印（winner）・起きたこと（happenings の先頭と、ほかのダウンと
//     最初の必殺技）。採点・手数・被弾の数は出さない（T-610。幅320 で印と起きたこと2つを入れるため。流れはゲージが出す）
//   結果（.fi-result）：結果の言い方（fightResult.label）と終わったラウンド（fightResult.rounds）、決着のあとの一言（fightResult.comment。
//     E45。T-610）。王座のイベントがあれば
//     新王者（titleWon）・N度目の防衛（titleDefended.defenses）・王座を失った（titleLost）。ランキングが動いたら
//     「ランキング N位」と動いた数（fightResult.rankAfter・rankDelta）。
//     アマは、結果の段（config.amateur.stages の label を下から並べ、fightResult.stage の段に印）と、ライセンスの知らせ
//     （その段がライセンスの段で、fightResult.license があるとき。言い方は config.amateur.licenseLabels。T-226。E21）
//   結果の色分け：fightResult.result で config.fight.results（アマは config.amateur.stages を fightResult.stage で）の行を引いた
//     outcome（win・loss・draw。T-226。E22）。目印 data-tone は loss を lose と書く（docs/api.md 9節）
//   伸び（.fi-growth）：fightResult.growth（能力ごとの伸び）。全部同じなら「全能力 +N」、違えば「全能力 +N〜+M」（見せ方だけ）
//   主ボタン「次へ」（いちばん下）
//
// 【動き】1期＝1タップ（企画書 V2）
//   - 練習の止まったリールのあと、試合のある期は practice が game.proceed(data, { screen: 'fight' }) でこの画面を描く
//     （同じ状態とイベント。src/ui/screen-practice.js の afterStop）
//   - アマの大会・ふつうの試合・防衛戦：結果を見せたら、タップなしで game.proceed(data) で本来の局面の画面へ進む（局面 term なら
//     次の期の practice、止まる局面ならその画面）。待ち時間は Dopa.ui.timing の 'fight'（動きを減らす設定のときは短い）。
//     「次へ」が見えていれば、押すと待たずに進む（1回だけ。二重に進まない）。.fi の data-auto
//   - うっかり飛ばさない（T-720。D-195 (3)。長さは Dopa.ui.timing の guard）：進行が描いた画面の「次へ」は、場所を取ったまま見えず
//     （data-fx-pending。visibility）、click が届いても何も起きない。決着が出てから守り verdict が明けた時（王座に挑む試合は、それに
//     加えて演出が終わった時）に見えて、1回で進む。急ぐ人は、見出しの行の右端の「スキップ」（.fi-skip。data-action="skip"）を押すと、
//     決着まで（王座に挑む試合は演出を終えた形まで）進む。「スキップ」は、演出のあいだ、飛ばす先があるあいだだけある（ふつうの試合・
//     防衛戦は決着が出たら消え、王座に挑む試合は演出が終わったら消える。押したら消える）。この画面に替わってから守り enter の
//     あいだは「スキップ」も効かない。タップなしで進む時間は変わらない。アマの大会と動きを減らす設定は演出がないので「スキップ」もない
//   - 王座に挑む試合（国内・環太平洋・世界の王座戦。fightStarted.kind が config.career.titles の fight のどれか）：結果を出したところで
//     止まり、「次へ」（主ボタン）で進む（docs/backlog.md M2 の PM が決めたこと8）。.fi の data-stop
//   - 試合のあとにドクターストップになった期（Dopa.ui.game.doctorStop(data.events)）は、本来の局面（result）の前に
//     同じ状態とイベントのまま injury の画面（injury:stop の形）へ寄り道する（T-213。game.proceed(data, { screen: 'injury' })）
//   - 自動で進むのは、進行が画面を移して描いたとき（Dopa.ui.game.live(data)）だけ。?screen= で直接開いた見本は止まったまま（K3）
//
// 【演出】（M4 の T-402。docs/api.md 9節「演出（M4）」、docs/backlog.md M4 の F1〜F9）
//   - 動くのは、進行が描いたプロの試合（game.live(data) が真で、その期のイベントに fightRound・fightResult がある）だけ。
//     段 card（ふつうの試合）か stakes（大一番）で対戦カードを重ねて見せ（T-610）→ 段 rounds（ラウンドの行が1Rから1行ずつ出て、
//     ゲージがその行の値に動く。決着と伸びはまだ伏せる。自分の必殺技が出た行では段 skill のカットインを重ねる）→ 決着 →
//     KO勝ちなら段 ko（結果の箱が光る）。段 rounds・ko のあいだは、帯とゲージのあいだに舞台（リングと2人のボクサー。T-704。
//     src/ui/ring.js）を重ねる。KO負けは、光らない段 ko（場面 koLoss）で自分が倒れる
//     演出の途中は .fi に data-fx="段"（進行が描いた画面では data-fx-live も）。終わったら外し、演出のない描き方と同じ DOM に戻す（F3）
//   - 長さは Dopa.ui.timing の場面 round（1行の間隔）・ko（画面と CSS に長さの数を書かない。CSS には JS から CSS 変数で渡す）。
//     動きを減らす設定では長さが 0 なので演出を出さず、結果まで出そろった見た目をすぐ描く（setScale(0) も同じ）
//   - 自動で進む待ち時間 fight は、演出が終わってから数える（data-auto は最初から立つ。D-106 (2)）。演出の途中は
//     「スキップ」でだけ先へ進める（上の【動き】。T-720）
//   - KO勝ちの光は、config.fight.results の fightResult.result の行の ko が真で outcome が win のときだけ（E34。KO勝ち・TKO勝ち）
//   - 見本は draft.fx（{ stage, step }）で、その段で止まった見た目を描く（時間で動かない。K3）。data-fx は立ったまま
//   - 上の帯は、段 rounds のあいだだけ試合前の値（fightResult.beforeFight。E35）で描き、data-band-before を立てる。決着を出す時
//     （段 ko へ移る時・演出が終わる時）と、「スキップ」を押した時（止まる画面は演出を終えた見た目に、ほかは決着まで）に view で
//     描き直して外す。動きを減らす設定・setScale(0) は段 rounds がないので立たない。見本 fight:rounds は立ったまま（T-422。D-109）
//   - アマの大会には演出を付けない（M4 では今のまま）。振動と音は T-403（下の【音と振動】）
//
// 【演出】王座戦の勝利と防衛の成功（M4 の T-407。企画書17節「王座戦」「防衛戦」・8節「王座戦の勝利で画面が光り」）
//   - 王座戦の勝利（titleWon）は、決着のあとに段 belt（ベルトを巻く場面。光を含む。場面 belt）。防衛の成功（titleDefended）は、
//     決着のあとに段 defended（「N度目の防衛」と相手の呼び方。場面 defended）。王座を失った（titleLost）ときは何も出さない
//   - 順は rounds → ko（KO・TKO勝ちのときだけ）→ belt（defended）。KO の光は決着の一部として先に出し、ベルトは締めくくりとして
//     最後に出す（ベルトを優先して KO の光を省かない。PO の決定 D-113）。光とベルトは同じ時に出ないので重ならない
//   - 場面の絵（.fi-cere。目印 data-fx-scene="belt"|"defended"）は、段のあいだだけ画面の入れ物に足す重ね（position:absolute で、
//     ほかの要素の位置を変えない）。上の帯（試合後の値）と主ボタンは重ねの上に見える。段が終わったら取り除き、演出のない
//     描き方と同じ DOM に戻す（F3）。ベルトの絵は SVG（HTML の解析で名前空間に入れる。名前空間の URL を書かない）
//   - 王座戦は止まる画面なので、場面の途中で「スキップ」を押すと演出を終えた見た目にするだけ。防衛戦は自動で進む画面なので、
//     場面の途中でも「次へ」が見えていれば押すと次へ（T-720）。待ち時間 fight は段 defended が終わってから数える（王座戦は自動で進まない）
//   - 帯は、決着を出す前の段（rounds）だけ試合前の値。決着のあとの段 ko・belt・defended は試合後の値（完了条件8。D-109・D-110）
//
// 【音と振動】（M4 の T-403。docs/api.md 9節「効果音と振動」。鳴らすかは Dopa.ui.sound が決める。見本では鳴らさない）
//   - 進行が描いたプロの試合の演出で：ラウンドの行が出るたびに round（ダウンのある行は downOpp・downOwn）、決着が出る時に
//     win・lose・draw（結果の箱の data-tone。KO勝ちは次の ko が決着の音）、KO勝ちの光で ko と振動 ko、ベルトの場面で belt と
//     振動 title、防衛の場面で defended（fightCues。王座を失ったときは場面がないので決着の音だけ）
//   - 演出のない描き方（動きを減らす設定・setScale(0)・アマの大会）は、描いたときに締めくくりの1音と振動を1回（settle）。
//     王座に挑む試合で「スキップ」で演出を終えたときも、まだの締めくくりを1回。自動で進む試合で途中で「次へ」を押したときは鳴らさない
//
// 【T-514】懸かるもの・大一番・勝ち負けの分け・このあと・縦の配り（ユーザーの意見 D-138。D-139・D-140。docs/api.md 7節 E36〜E38）
//   - 懸かるもの（.fi-stakes。data-stakes）：プロの試合の fightStarted.stakes があれば、見出しの下に1行（stakes の label を並べる）。
//     勧告のおそれ（stakes の adviceRisk。負けられない一戦）があれば、その行を赤系にし、先頭にピンチの札（config.outlook.pinchLabel）。
//     目印 data-must-win（行）・data-stake（懸かるもののキー）・data-pinch-tag
//   - 大一番（fightStarted.big）：見出しを大一番の形（金の縁・大きい字。.fi-head-big、目印 data-big）にし、「大一番」の札
//     （config.outlook.bigLabel。data-big-tag）を付ける。王座戦の今の見出し（金の縁）はその一つ
//   - 予告の段 stakes（演出。大一番だけ）：段 rounds の前に、相手と懸かるものを大きく出す重ね（.fi-preview。data-fx-scene="stakes"）。
//     帯は試合前の値（決着の前なので）。長さは Dopa.ui.timing の場面 stakes（動きを減らす設定・setScale(0) では 0 で出さない）。
//     押しっぱなしでは半分（timing の HOLD_SCENES）。止まるのは今までどおり王座に挑む試合だけ（D-140 (6)）。音は足さない（D-140 (7)）
//   - 大一番の結果（data-big-result="win"|"loss"）：懸かったもの（config.outlook.bigStakes にあるもの）に届いたか。届いたかは
//     イベントで見る（王座：titleWon、昇格：promoted の to が懸かった級、ランカー入り：promoted の to が ranked）。届いたら結果の箱を
//     大きくし、懸かったものの札（新王者は今の札、昇格は「昇格」と級の label、ランカー入りは config.outlook.recapEvents.ranked）。
//     届かなければ「〇〇ならず」の札（config.outlook.missed。data-missed）と沈んだ色。ふつうの試合の結果の大きさと色は今のまま
//   - このあと（.gl。data-goal-panel）：決着のあとに view.goal の目標と距離の1行（試合のあとの値。parts.goalPanel）。高さ 700 以上は
//     道のり（goal.ladder）も。決着を伏せている段（stakes・rounds）のあいだは伏せる（data-fx-pending）
//   - 縦の配り（高さ 700 以上。D-138 (e)）：帯・見出し・相手・ラウンドの行・結果を大きくし、ラウンドの表は残りの高さで行を広げる
//     （1行の高さの上限まで。.fi-rounds の --fi-rows）。自己テスト「縦の空きが上限以下」（fight 15%。src/ui/selftest.js）が見る
//   - 1画面に収まらないとき（12R の大一番など）は、描いたあとに測って、道のり → このあとの1行、の順に省き（data-omit）、
//     それでも越えれば段1（.fi-fit1）で詰める（fitToScreen）。懸かるものの1行は省かない
//
// 言葉と数はイベント・view・config から取る（D-059。画面に言葉の表を持たない）。確率・判定・倍率・合計を計算し直さない（K5）。
// 状態（data）：src/ui/game.js の { state, view, actions, events }。見本は src/ui/presets.js の表から作る。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  function eventOf(events, type) {
    for (const ev of events || []) if (ev.type === type) return ev;
    return null;
  }

  function eventsOf(events, type) {
    return (events || []).filter((ev) => ev.type === type);
  }

  // 戦績の書き方（N勝N敗N分）と KO（うちNKO。勝ちがあるときだけ）。practice の帯と同じ書き方
  function recordText(record) {
    const r = record || {};
    return (r.w || 0) + '勝' + (r.l || 0) + '敗' + (r.d || 0) + '分';
  }
  function koText(record) {
    const r = record || {};
    return r.w ? `うち${r.ko || 0}KO` : '';
  }

  // 伸びの書き方（1.2 → 「+1.2」。小数1桁まで。見せ方の丸めだけ）
  function growthText(g) {
    return '+' + String(Number(Number(g).toFixed(1)));
  }

  // 能力ごとの伸びを1行に（全部同じなら「+N」、違えば「+N〜+M」。並べ替えて端を取るだけ）
  function growthRange(growth) {
    const values = Object.keys(growth || {}).map((k) => Number(Number(growth[k]).toFixed(1)));
    if (!values.length) return '';
    const lo = Math.min.apply(null, values);
    const hi = Math.max.apply(null, values);
    return lo === hi ? growthText(lo) : growthText(lo) + '〜' + growthText(hi);
  }

  function findKey(list, key) {
    for (const x of list || []) if (x.key === key) return x;
    return null;
  }

  // 結果の色分け（見た目だけ）：config の行の outcome（win・loss・draw）。目印とクラスは loss を lose と書く（docs/api.md 9節）。
  // プロは config.fight.results を fightResult.result で、アマは config.amateur.stages を fightResult.stage で引く
  function toneOf(config, amateur, result) {
    const row = amateur ? ((config.amateur && config.amateur.stages) || [])[result.stage] : findKey(config.fight.results, result.result);
    const outcome = (row && row.outcome) || 'draw';
    return outcome === 'loss' ? 'lose' : outcome;
  }

  function titleRow(config, key) {
    return findKey(config.career.titles, key);
  }

  // 王座に挑む試合か（試合の種類が、config.career.titles のどれかの王座戦）
  function isTitleChallenge(config, started) {
    if (!started) return false;
    return (config.career.titles || []).some((t) => t.fight === started.kind);
  }

  // 上の帯：戦績と、王座までの距離・順位。values は view（試合のあと）か fightResult.beforeFight（試合の前。E35。同じ形）。
  // before が真なら目印 data-band-before を立てる（T-422）。帯を作る所はここだけで、試合前の値を画面で作らない（K5）
  function band(values, before) {
    const el = ui.parts.el;
    const label = ui.parts.label;
    const career = values.career || {};
    const left = [
      label('戦績', { class: 'fi-band-name', 'data-nowrap': '' }),
      el('span', { class: 'fi-record', 'data-record': '', 'data-nowrap': '', text: recordText(career.record) }),
    ];
    const ko = koText(career.record);
    if (ko) left.push(el('span', { class: 'fi-ko', 'data-ko': '', 'data-nowrap': '', text: ko }));
    const right = [];
    if (career.ranked && !career.title && career.ranking > 0) {
      right.push(el('span', { class: 'fi-chip fi-ranking', 'data-ranking': String(career.ranking), 'data-nowrap': '', text: career.ranking + '位' }));
    }
    const stage = values.progress && values.progress.stage;
    if (stage) right.push(el('span', { class: 'fi-chip fi-distance', 'data-distance': '', 'data-nowrap': '', text: stage }));
    const attrs = { class: 'fi-band', 'data-band': '' };
    if (before) attrs['data-band-before'] = '';
    return el('header', attrs, [
      el('div', { class: 'fi-band-left' }, left),
      el('div', { class: 'fi-band-right' }, right),
    ]);
  }

  // 見出し：試合の種類（アマは大会名）とラウンド数、王座の懸かった試合は階級名つきの王座名
  function head(view, config, started) {
    const el = ui.parts.el;
    const amateur = !started.opponent;
    const big = isBig(started);
    const main = [];
    // 大一番（T-514）：「大一番」の札（config.outlook.bigLabel）を試合の種類の前に
    if (big) main.push(el('span', { class: 'fi-big-tag', 'data-big-tag': '', 'data-nowrap': '', text: (config.outlook && config.outlook.bigLabel) || '' }));
    main.push(el('span', { class: 'fi-kind', 'data-kind': started.kind || '', 'data-kind-label': '', 'data-nowrap': '', text: started.label || '' }));
    if (!amateur && started.rounds) main.push(el('span', { class: 'fi-rounds-count', 'data-rounds': String(started.rounds), 'data-nowrap': '', text: started.rounds + 'R' }));
    const children = [el('div', { class: 'fi-head-main' }, main)];
    const title = started.titleAtStake ? titleRow(config, started.titleAtStake) : null;
    if (title) {
      children.push(
        el('div', { class: 'fi-title-at-stake', 'data-title-at-stake': started.titleAtStake, 'data-nowrap': '', text: [view.boxer && view.boxer.weightClassLabel, title.label].filter(Boolean).join(' ') })
      );
    }
    const attrs = { class: 'fi-head' + (title ? ' fi-head-title' : '') + (big ? ' fi-head-big' : '') };
    if (big) attrs['data-big'] = '';
    return el('div', attrs, children);
  }

  // ---- T-514：懸かるもの・大一番（docs/api.md 7節 E37・E38。D-138 (b)(c)）----
  // 大一番か（fightStarted.big。プロの試合だけ。アマの大会の fightStarted には stakes・big がない）
  function isBig(started) {
    return !!(started && started.opponent && started.big);
  }
  function stakesOf(started) {
    return (started && started.opponent && Array.isArray(started.stakes) && started.stakes) || [];
  }
  // 負けられない一戦（勧告のおそれ。stakes の adviceRisk）
  function mustWin(started) {
    return stakesOf(started).some((s) => s.key === 'adviceRisk');
  }

  // 懸かるものの1行（見出しの下）：stakes の label を並べる。勧告のおそれがあれば赤系の行にし、先頭にピンチの札
  // （config.outlook.pinchLabel。練習の画面のピンチの1行と同じ見た目の札）。懸かるものがなければ null
  function stakesRow(config, started) {
    const el = ui.parts.el;
    const stakes = stakesOf(started);
    if (!stakes.length) return null;
    const outlook = config.outlook || {};
    const big = (outlook.bigStakes || []).slice();
    const risk = mustWin(started);
    const parts = [];
    for (const s of stakes) {
      const item = el('span', { class: 'fi-stake fi-stake-' + s.key + (big.indexOf(s.key) >= 0 ? ' fi-stake-big' : ''), 'data-stake': s.key, 'data-nowrap': '', text: s.label || '' });
      // T-610（宿題 qa の (d)）：ピンチの札は「負けると引退勧告のおそれ」の行（adviceRisk）の前に付け、札と行を1つの折れない組にする
      if (s.key === 'adviceRisk') {
        parts.push(el('span', { class: 'fi-stake-group', 'data-stake-group': s.key, 'data-nowrap': '' }, [el('span', { class: 'fi-pinch-tag', 'data-pinch-tag': '', 'data-nowrap': '', text: outlook.pinchLabel || '' }), item]));
      } else parts.push(item);
    }
    const attrs = { class: 'fi-stakes' + (risk ? ' fi-stakes-risk' : '') + (isBig(started) ? ' fi-stakes-bigfight' : ''), 'data-stakes': '' };
    if (risk) attrs['data-must-win'] = '';
    return el('div', attrs, parts);
  }

  // 大一番の結果（T-514）：懸かったもの（stakes のうち config.outlook.bigStakes にあるもの）に届いたか。届いたかはイベントで見る
  // （画面で判定し直さない）：王座 title は titleWon、昇格 promote は promoted の to が懸かった級（stake.to）、ランカー入り ranked は
  // promoted の to が 'ranked'。{ result: 'win' | 'loss', got: [stake], missed: [stake] } か、大一番でなければ null
  function bigOutcome(config, started, events) {
    if (!isBig(started)) return null;
    const bigKeys = ((config.outlook && config.outlook.bigStakes) || []).slice();
    const promoted = eventsOf(events, 'promoted');
    const reached = (s) => {
      if (s.key === 'title') return !!eventOf(events, 'titleWon');
      if (s.key === 'promote') return promoted.some((ev) => ev.to === s.to);
      if (s.key === 'ranked') return promoted.some((ev) => ev.to === 'ranked');
      return false;
    };
    const stakes = stakesOf(started).filter((s) => bigKeys.indexOf(s.key) >= 0);
    const got = stakes.filter(reached);
    const missed = stakes.filter((s) => !reached(s));
    return { result: got.length ? 'win' : 'loss', got: got, missed: missed };
  }

  // ---- T-610：対戦カード・ゲージ・ラウンドの行（docs/api.md 7節 M6-5・M6-7・E44。企画書8節「試合の前の対戦カード」「試合の演出」）----
  // 言葉は config から（回17b。D-157 (3)）：ラウンドの印（config.fight.bout.markLabels）、起きたこと（happeningLabels）、
  // ゲージの名前（gaugeLabels）、カットインの札（config.skillLabels.label）
  const WORDS = {
    marks: Dopa.config.fight.bout.markLabels,
    happen: Dopa.config.fight.bout.happeningLabels,
    gauges: Dopa.config.fight.bout.gaugeLabels,
    skill: Dopa.config.skillLabels.label,
  };
  const GAUGES = ['hp', 'stamina', 'mental'];

  // 相手の呼び方（config.fight.kinds の試合の種類の行の opponentLabel。E20）
  function roleOf(config, started) {
    const kind = findKey(config.fight.kinds, started.kind);
    return (kind && kind.opponentLabel) || '';
  }

  // 対戦カード（parts.matchCard）。自分は view.boxer の名前とスタイル、相手は fightStarted.opponent。値は fightStarted.card（E44）。
  // 練習の前の下馬評（card.before）と比が違えば「6:4 → 7:3」。opts は parts.matchCard へそのまま（dark・class・bars・commentary）
  function card(view, config, started, opts) {
    const o = started.opponent || {};
    const boxer = view.boxer || {};
    return ui.parts.matchCard(
      started.card,
      Object.assign(
        {
          own: { name: boxer.name || '', styleLabel: boxer.styleLabel || '' },
          opponent: { name: o.name || '', styleLabel: o.styleLabel || '', role: roleOf(config, started) },
          before: started.card && started.card.before,
        },
        opts || {}
      )
    );
  }

  // 必殺技の行（config.skills。M6-7）と系統の言い方（config.skillLines）
  function skillRow(config, key) {
    return findKey(config.skills, key);
  }
  function lineLabel(config, line) {
    const row = findKey(config.skillLines, line);
    return (row && row.label) || '';
  }

  // ゲージの低い印（見た目だけ。しきい値は config：体力はメンタルが下がり始める fight.bout.mental.lowHp、スタミナは
  // スタミナ切れの fight.bout.gassedBelow）
  function lowOf(config, key, value) {
    const bout = (config.fight && config.fight.bout) || {};
    if (key === 'hp') return value <= ((bout.mental && bout.mental.lowHp) || 0);
    if (key === 'stamina') return value < (bout.gassedBelow || 0);
    return false;
  }

  // 両者の体力・スタミナ・メンタルのゲージ（真ん中に名前、左に自分〔右から左へ伸びる〕、右に相手）。
  // set(values, step) で値を入れ替える（values は fightStarted.gauges か fightRound の own・opponent。step は出たラウンドの数）
  function gauges(config) {
    const el = ui.parts.el;
    const label = ui.parts.label;
    const cells = {};
    const rows = GAUGES.map((key) => {
      const c = {
        ownNum: el('span', { class: 'fi-gauge-num', 'data-gauge-own': '', 'data-nowrap': '' }),
        ownFill: el('span', { class: 'fi-gauge-fill' }),
        oppFill: el('span', { class: 'fi-gauge-fill' }),
        oppNum: el('span', { class: 'fi-gauge-num', 'data-gauge-opp': '', 'data-nowrap': '' }),
      };
      cells[key] = c;
      c.row = el('div', { class: 'fi-gauge fi-gauge-' + key, 'data-gauge': key }, [
        c.ownNum,
        el('span', { class: 'fi-gauge-track fi-gauge-track-own', 'aria-hidden': 'true' }, [c.ownFill]),
        label(WORDS.gauges[key], { class: 'fi-gauge-name', 'data-nowrap': '' }),
        el('span', { class: 'fi-gauge-track fi-gauge-track-opp', 'aria-hidden': 'true' }, [c.oppFill]),
        c.oppNum,
      ]);
      return c.row;
    });
    const node = el('section', { class: 'fi-gauges', 'data-gauges': '' }, rows);
    function set(values, step) {
      const v = values || {};
      const own = v.own || {};
      const opp = v.opponent || {};
      for (const key of GAUGES) {
        const c = cells[key];
        const a = Number(own[key]) || 0;
        const b = Number(opp[key]) || 0;
        c.ownNum.textContent = String(a);
        c.oppNum.textContent = String(b);
        c.ownFill.setAttribute('style', '--v: ' + a + '%');
        c.oppFill.setAttribute('style', '--v: ' + b + '%');
        if (lowOf(config, key, a)) c.ownNum.setAttribute('data-low', '');
        else c.ownNum.removeAttribute('data-low');
        if (lowOf(config, key, b)) c.oppNum.setAttribute('data-low', '');
        else c.oppNum.removeAttribute('data-low');
        c.row.setAttribute('data-own', String(a));
        c.row.setAttribute('data-opp', String(b));
      }
      node.setAttribute('data-gauge-step', String(step || 0));
    }
    return { node: node, set: set };
  }

  // ラウンドの行に出す起きたこと：先頭（happenings の先頭）から並べ、ダウンは両者とも、必殺技は最初の1つ、スタミナ切れは
  // ほかに何もないときだけ（先頭は必ず入る。並びはエンジンの happeningOrder のまま。画面で並べ替えない）
  function shownHappenings(r) {
    const list = r.happenings || [];
    const out = [];
    let skill = false;
    for (const h of list) {
      if (h.key === 'down') out.push(h);
      else if (h.key === 'skill' && !skill) {
        out.push(h);
        skill = true;
      }
    }
    if (!out.length && list.length) out.push(list[0]);
    return out;
  }

  // ラウンドの行（プロだけ）：R・印（winner：取った・取られた・五分）・起きたこと（ダウン・必殺技・スタミナ切れ）。採点は出さない。
  // 目印：data-round・data-winner・data-own-down・data-opp-down（その側のダウンの数）・data-happen（キー）・data-side・data-skill
  function rounds(config, events) {
    const el = ui.parts.el;
    const rows = eventsOf(events, 'fightRound');
    const body = rows.map((r) => {
      const own = r.own || {};
      const opp = r.opponent || {};
      const winner = r.winner || 'even';
      const chips = shownHappenings(r).map((h) => {
        const side = h.side || 'own';
        if (h.key === 'skill') {
          const sk = skillRow(config, h.skill) || {};
          return el('span', { class: 'fi-happen fi-happen-skill fi-line-' + (sk.line || ''), 'data-happen': 'skill', 'data-side': side, 'data-skill': h.skill || '', 'data-nowrap': '', text: sk.label || '' });
        }
        const words = WORDS.happen[h.key] || {};
        return el('span', { class: 'fi-happen fi-happen-' + h.key + ' fi-happen-' + side, 'data-happen': h.key, 'data-side': side, 'data-nowrap': '', text: words[side] || '' });
      });
      const attrs = { class: 'fi-row fi-row-' + winner, 'data-round': String(r.round), 'data-winner': winner };
      if (own.down) attrs['data-own-down'] = String(own.down);
      if (opp.down) attrs['data-opp-down'] = String(opp.down);
      return el('div', attrs, [
        el('span', { class: 'fi-row-r', 'data-nowrap': '', text: r.round + 'R' }),
        el('span', { class: 'fi-mark fi-mark-' + winner, 'data-mark': winner, 'data-nowrap': '', text: WORDS.marks[winner] || '' }),
        el('span', { class: 'fi-happens' }, chips),
      ]);
    });
    // --fi-rows（T-514）：表の行の数。高さ 700 以上で、残りの高さに合わせて行を広げる上限に使う（CSS）
    return el('section', { class: 'fi-rounds' + (rows.length > 10 ? ' fi-rounds-long' : ''), 'data-round-rows': String(rows.length), style: '--fi-rows: ' + rows.length }, body);
  }

  // 自分の必殺技が出たラウンド（1から数えた行の番号 → 出た技のキーの並び）。カットインの段 skill に使う
  function skillRounds(events) {
    const out = {};
    eventsOf(events, 'fightRound').forEach((r, i) => {
      const keys = (r.happenings || []).filter((h) => h.key === 'skill' && h.side === 'own').map((h) => h.skill);
      if (keys.length) out[i + 1] = keys;
    });
    return out;
  }

  // 必殺技のカットイン（段 skill の重ね。data-fx-scene="skill"）：「必殺技」の札、技の名前を大きく、系統の言い方。
  // 1つのラウンドに2つ出たら名前を並べる。重ねは段のあいだだけ画面の入れ物に足す（position:absolute。F3）
  function cutin(config, keys) {
    const el = ui.parts.el;
    const first = skillRow(config, keys[0]) || {};
    const names = keys.map((k) => {
      const sk = skillRow(config, k) || {};
      return el('span', { class: 'fi-cutin-name', 'data-cutin-name': k, 'data-nowrap': '', text: sk.label || '' });
    });
    return el('div', { class: 'fi-cutin fi-line-' + (first.line || ''), 'data-fx-scene': 'skill', 'data-cutin-skill': keys.join(' ') }, [
      el('span', { class: 'fi-cutin-band', 'aria-hidden': 'true' }),
      el('span', { class: 'fi-cutin-tag', 'data-nowrap': '' }, [
        el('span', { 'data-nowrap': '', text: WORDS.skill }),
        el('span', { class: 'fi-cutin-line', 'data-nowrap': '', text: lineLabel(config, first.line) }),
      ]),
    ].concat(names));
  }

  // アマの結果の段（config.amateur.stages を下から並べ、fightResult.stage の段に印）
  function ladder(config, result) {
    const el = ui.parts.el;
    const stages = (config.amateur && config.amateur.stages) || [];
    const items = stages.map((s, i) => {
      const attrs = { class: 'fi-step', 'data-stage': s.key, 'data-nowrap': '', text: s.label };
      if (i === result.stage) {
        attrs.class += ' fi-step-reached';
        attrs['data-reached'] = '';
      } else if (i < result.stage) attrs.class += ' fi-step-passed';
      return el('li', attrs);
    });
    return el('ol', { class: 'fi-ladder', 'data-ladder': '' }, items.reverse());
  }

  // 結果
  function resultBlock(view, config, started, result, events) {
    const el = ui.parts.el;
    const label = ui.parts.label;
    const amateur = !started.opponent;
    const tone = toneOf(config, amateur, result);
    const main = [el('span', { class: 'fi-result-label', 'data-result': result.result || '', 'data-result-label': '', 'data-nowrap': '', text: result.label || '' })];
    if (!amateur && result.rounds) main.push(el('span', { class: 'fi-finish', 'data-finish-round': String(result.rounds), 'data-nowrap': '', text: result.rounds + 'R' }));
    const children = [el('div', { class: 'fi-result-main' }, main)];

    const notes = [];
    const won = eventOf(events, 'titleWon');
    const defended = eventOf(events, 'titleDefended');
    const lost = eventOf(events, 'titleLost');
    const titleName = (ev) => [view.boxer && view.boxer.weightClassLabel, ev.titleLabel].filter(Boolean).join(' ');
    if (won) {
      notes.push(
        el('span', { class: 'fi-note fi-note-title', 'data-title-won': won.title, 'data-nowrap': '' }, [
          el('span', { class: 'fi-note-tag', 'data-nowrap': '', text: '新王者' }),
          el('span', { class: 'fi-note-text', 'data-title-name': '', 'data-nowrap': '', text: titleName(won) }),
        ])
      );
    }
    if (defended) {
      notes.push(
        el('span', { class: 'fi-note fi-note-title', 'data-title-defended': defended.title, 'data-nowrap': '' }, [
          el('span', { class: 'fi-note-tag', 'data-defenses': String(defended.defenses), 'data-nowrap': '', text: defended.defenses + '度目の防衛' }),
        ])
      );
    }
    if (lost) {
      notes.push(
        el('span', { class: 'fi-note fi-note-lost', 'data-title-lost': lost.title, 'data-nowrap': '' }, [
          el('span', { class: 'fi-note-text', 'data-title-name': '', 'data-nowrap': '', text: titleName(lost) }),
          el('span', { class: 'fi-note-tag', 'data-nowrap': '', text: 'を失った' }),
        ])
      );
    }
    if (!amateur && result.rankDelta) {
      const up = result.rankDelta > 0;
      notes.push(
        el('span', { class: 'fi-note fi-note-rank' + (up ? ' fi-rank-up' : ' fi-rank-down'), 'data-rank-after': String(result.rankAfter), 'data-rank-delta': String(result.rankDelta), 'data-nowrap': '' }, [
          label('ランキング', { class: 'fi-note-name', 'data-nowrap': '' }),
          el('span', { class: 'fi-note-text', 'data-nowrap': '', text: result.rankAfter + '位' }),
          el('span', { class: 'fi-rank-move', 'data-nowrap': '', text: (up ? '↑' : '↓') + Math.abs(result.rankDelta) }),
        ])
      );
    }
    if (amateur) {
      const stageDef = ((config.amateur && config.amateur.stages) || [])[result.stage];
      const labels = (config.amateur && config.amateur.licenseLabels) || {};
      const word = result.license && stageDef && stageDef.license ? labels[result.license] : null;
      if (word) {
        notes.push(
          el('span', { class: 'fi-note fi-note-license', 'data-license': result.license, 'data-nowrap': '' }, [
            label('プロのライセンス', { class: 'fi-note-name', 'data-nowrap': '' }),
            el('span', { class: 'fi-note-text', 'data-license-label': '', 'data-nowrap': '', text: word }),
          ])
        );
      }
    }
    // 大一番の結果（T-514）：届いた懸かりものの札（新王者は上の札のまま）か、「〇〇ならず」の札（config.outlook.missed）
    const bo = bigOutcome(config, started, events);
    if (bo && bo.result === 'win') {
      for (const s of bo.got) {
        if (s.key === 'promote') {
          const cls = findKey(config.career.classes, s.to);
          notes.unshift(
            el('span', { class: 'fi-note fi-note-title fi-note-got', 'data-big-got': 'promote', 'data-nowrap': '' }, [
              el('span', { class: 'fi-note-tag', 'data-nowrap': '', text: '昇格' }),
              el('span', { class: 'fi-note-text', 'data-got-class': s.to || '', 'data-nowrap': '', text: cls ? cls.label : '' }),
            ])
          );
        } else if (s.key === 'ranked') {
          const word = (config.outlook && config.outlook.recapEvents && config.outlook.recapEvents.ranked) || '';
          notes.unshift(el('span', { class: 'fi-note fi-note-title fi-note-got', 'data-big-got': 'ranked', 'data-nowrap': '' }, [el('span', { class: 'fi-note-tag', 'data-nowrap': '', text: word })]));
        }
      }
    }
    if (bo && bo.missed.length && bo.result === 'loss') {
      const words = (config.outlook && config.outlook.missed) || {};
      for (const s of bo.missed.slice().reverse()) {
        notes.unshift(el('span', { class: 'fi-note fi-note-missed', 'data-missed': s.key, 'data-nowrap': '', text: words[s.key] || '' }));
      }
    }
    if (notes.length) children.push(el('div', { class: 'fi-notes', 'data-result-notes': '' }, notes));
    // 決着のあとの一言（T-610。fightResult.comment。E45。プロだけ。null なら出さない）
    if (!amateur && result.comment && result.comment.text) {
      children.push(el('div', { class: 'fi-after', 'data-after-comment': result.comment.key || '' }, [ui.parts.phrases(result.comment.text, { class: 'fi-after-text' })]));
    }
    if (amateur) children.push(ladder(config, result));
    const attrs = { class: 'fi-result fi-tone-' + tone, 'data-tone': tone, 'data-result-block': '' };
    if (bo) {
      attrs.class += ' fi-big-' + bo.result;
      attrs['data-big-result'] = bo.result;
    }
    return el('section', attrs, children);
  }

  function growthRow(result) {
    const el = ui.parts.el;
    const label = ui.parts.label;
    return el('div', { class: 'fi-growth', 'data-fight-growth': '' }, [
      label('伸び', { class: 'fi-growth-name', 'data-nowrap': '' }),
      el('span', { class: 'fi-growth-scope', 'data-nowrap': '', text: '全能力' }),
      el('span', { class: 'fi-growth-value', 'data-growth-range': '', 'data-nowrap': '', text: growthRange(result.growth) }),
    ]);
  }

  // 試合の演出（T-402。docs/api.md 9節「演出（M4）」）。演出のない描き方（結果まで出そろった見た目）の上で、段ごとの見た目に切り替える。
  // show(stage, step) で、その段で止まった見た目にする（見本はこれだけ。時間で動かない）。play() は進行が描いた画面で、
  // Dopa.ui.timing の長さで段を進め、終わったら done() を呼ぶ。finish() は演出のない描き方と同じ DOM に戻す（F3）。
  //   段 card（T-610。ふつうのプロの試合）：対戦カードの重ね（x.card.node）。ラウンドの行はまだ出さず、ゲージは始まりの値
  //   段 stakes（T-514。大一番だけ）：予告の重ね（x.ahead.node。T-610 から対戦カードを含む。大一番は段 card の代わりにこの段）
  //   段 rounds（step＝出たラウンドの行の数）：行は1Rから順に出る（まだの行は data-fx-pending で畳む）。ゲージは出た行の値
  //     （T-610。step 0 は始まりの値）。決着（結果の箱）と伸びはまだ出さない（data-fx-pending。visibility で伏せるので高さは取って
  //     あり、出たときに画面がずれない）。いちばん新しい行に data-fx-new
  //   段 skill（T-610。step＝自分の必殺技が出た行）：段 rounds の step と同じ見た目に、必殺技のカットインの重ね（x.cutins[step]）
  //   段 ko：決着が出たところで、結果の箱が光る（結果の箱に data-fx-flash="ko"）。KO勝ちだけ（koWin。呼ぶ側が config で決める）
  //   段 belt・defended（T-407）：決着が出たあと（KO勝ちなら段 ko のあと）、場面の絵（scene.node）を画面の入れ物に重ねる。
  //     scene は { stage: 'belt' | 'defended', node }（王座戦の勝利か防衛の成功のときだけ。呼ぶ側がイベントで決める）か null
  //   上の帯：決着を伏せている段（card・stakes・rounds・skill）だけ試合前の値（setBand(true)）、ほかの段と finish() では試合後の値。T-422
  // ゲームのルールは持たない（出す順はイベントの並び、光るかは config.fight.results の行の ko と outcome、長さは timing）
  // 演出の長さを CSS へ渡す変数（src/styles/fight.css が読む。T-407 で belt・defended、T-514 で stakes、T-610 で card・skill を足した）
  const FX_VARS = ['--fx-round', '--fx-ko', '--fx-belt', '--fx-defended', '--fx-stakes', '--fx-card', '--fx-skill'];

  function fightFx(wrap, roundsEl, resultEl, growthEl, koWin, setBand, scene, extra) {
    const rows = roundsEl ? Array.prototype.slice.call(roundsEl.querySelectorAll('[data-round]')) : [];
    // T-514：伏せるものに「このあと」の欄（goal）を足し、大一番の予告の段の重ね（ahead）を受ける。
    // T-610：対戦カードの段の重ね（card）、ゲージ（gauges。{ set }）とその値（values：0 は始まり、k は k 行目のあと）、カットイン（cutins）
    const x = extra || {};
    const held = [resultEl, growthEl, x.goal].filter(Boolean);
    const ahead = x.ahead || null;
    const cardScene = x.card || null;
    const values = x.values || [];
    const cutins = x.cutins || {};
    let timers = [];
    let running = false;
    // 演出の予定 [始めからのミリ秒, すること] と、決着が出る時（T-702。skip が読む）
    let plan = [];
    let verdictAt = 0;
    let cutNode = null;
    // 舞台（T-704）：段 rounds（とその中の skill。構えて待つ）・ko のあいだだけ、帯とゲージのあいだ（見出しと対戦カードの上）に重ねる
    // （見出しの中に入れて、高さだけを測って決める）。
    // x.fell は KO・TKO で倒された側（1 は相手、-1 は自分。ほかの決着は 0）。len は段の長さ（play が入れる）
    let ring = null;
    let len = {};
    // 高さを測って置く。低すぎる所には出さない（見せ方だけの下限）。詰め方の測り直し（fitToScreen の resize）のあとにも置き直す
    // 演出の途中で画面ごと入れ替えられていたら、片付ける
    function placeRing() {
      if (!wrap.isConnected) return drawRing();
      const last = x.gauges.node.previousSibling;
      const height = last.offsetTop + last.offsetHeight - ring.node.parentNode.offsetTop;
      ring.node.style.cssText = height < 110 ? 'display:none' : `height:${height}px`;
    }
    // on が偽なら片付ける（片付いていれば何もしない）
    function drawRing(on, stage, n) {
      if (!on) {
        if (ring) ring.node.remove();
        ring = null;
        return global.removeEventListener('resize', placeRing);
      }
      if (!ring) {
        ring = x.ring();
        wrap.querySelector('.fi-head').appendChild(ring.node);
        global.addEventListener('resize', placeRing);
      }
      placeRing();
      const ms = len[stage] || 1;
      if (stage === 'ko') ring.ko(ms, x.fell);
      else ring.round(ms, n, stage === 'rounds' && x.bouts[n - 1]);
    }

    const mark = (node, name, on, value) => {
      if (on) node.setAttribute(name, value === undefined ? '' : value);
      else node.removeAttribute(name);
    };

    // 重ね（position:absolute。入れ物のいちばん後ろ）を足す・取り除く
    const overlay = (node, on) => {
      if (!node) return;
      if (on && !node.parentNode) wrap.appendChild(node);
      else if (!on && node.parentNode) node.parentNode.removeChild(node);
    };

    function setGauges(n) {
      if (x.gauges && values.length) x.gauges.set(values[Math.max(0, Math.min(values.length - 1, n))], n);
    }

    // still（検査用の1枚の ?fx=）は、動いていない見本にも舞台を出す印。ない見本（draft.fx だけ）には出さない
    function show(stage, step, still) {
      // 決着を伏せている段：予告 stakes・対戦カード card（ラウンドの行もまだ出さない）と rounds・skill
      const pre = stage === 'stakes' || stage === 'card';
      const mid = stage === 'rounds' || stage === 'skill';
      const hidden = pre || mid;
      const n = mid ? Math.max(0, Math.min(rows.length, Number(step) || 0)) : pre ? 0 : rows.length;
      rows.forEach((row, i) => {
        mark(row, 'data-fx-pending', i >= n);
        mark(row, 'data-fx-new', mid && i === n - 1);
      });
      for (const node of held) mark(node, 'data-fx-pending', hidden);
      mark(resultEl, 'data-fx-flash', stage === 'ko' && koWin, 'ko');
      setGauges(n);
      setBand(hidden);
      overlay(scene && scene.node, !!scene && stage === scene.stage);
      overlay(ahead && ahead.node, !!ahead && stage === 'stakes');
      overlay(cardScene && cardScene.node, !!cardScene && stage === 'card');
      const cut = stage === 'skill' ? cutins[n] || null : null;
      if (cutNode !== cut) {
        overlay(cutNode, false);
        cutNode = cut;
        overlay(cutNode, true);
      }
      wrap.setAttribute('data-fx', stage);
      drawRing(wrap.animate && (running || still) && (mid || (stage === 'ko' && x.fell)), stage, n);
    }

    function stop() {
      for (const id of timers) global.clearTimeout(id);
      timers = [];
      running = false;
    }

    function finish() {
      stop();
      drawRing();
      for (const row of rows) {
        row.removeAttribute('data-fx-pending');
        row.removeAttribute('data-fx-new');
      }
      for (const node of held) node.removeAttribute('data-fx-pending');
      resultEl.removeAttribute('data-fx-flash');
      setGauges(rows.length);
      setBand(false);
      overlay(scene && scene.node, false);
      overlay(ahead && ahead.node, false);
      overlay(cardScene && cardScene.node, false);
      overlay(cutNode, false);
      cutNode = null;
      wrap.removeAttribute('data-fx');
      wrap.removeAttribute('data-fx-live');
      wrap.removeAttribute('style');
    }

    // 進行が描いた画面の演出。長さが 0（動きを減らす設定・setScale(0)）なら演出を出さずに false。
    // cue（省略可）は区切りごとに呼ぶ（T-403 の音と振動）：ラウンドの行が出るたびに cue('round', 出た行の数)、決着が出た時に
    // cue('result')、KO の光で cue('ko')、王座戦の勝利・防衛の場面で cue('scene')。対戦カード・カットインに音は足さない（D-144 (13)）
    function play(done, cue) {
      const say = (what, step) => {
        if (typeof cue === 'function') cue(what, step);
      };
      // 押しっぱなし（T-404）のあいだは、演出の長さにも HOLD_RATE（かける場面は timing が決める。王座に挑む試合も、描くあいだは押しっぱなし）
      const opts = { hold: ui.game.holding() };
      const roundMs = rows.length ? ui.timing.wait('round', opts) : 0;
      // KO負け（T-704）は、光らせずに自分が倒れるところだけを短く見せる（場面 koLoss）
      const koMs = x.fell ? ui.timing.wait(koWin ? 'ko' : 'koLoss', opts) : 0;
      const sceneMs = scene ? ui.timing.wait(scene.stage, opts) : 0;
      // 大一番の予告の段（T-514。対戦カードを含む）。押しっぱなしでは半分（timing の HOLD_SCENES）。音は鳴らさない（D-140 (7)）
      const aheadMs = ahead ? ui.timing.wait('stakes', opts) : 0;
      // 対戦カードの段（T-610）：大一番でない試合だけ（大一番は予告の段が対戦カードを持つ）
      const cardMs = !ahead && cardScene ? ui.timing.wait('card', opts) : 0;
      // 必殺技のカットイン（T-610）：自分の技が出た行のあと
      const skillMs = Object.keys(cutins).length ? ui.timing.wait('skill', opts) : 0;
      if (roundMs <= 0 && koMs <= 0 && sceneMs <= 0 && aheadMs <= 0 && cardMs <= 0) return false;
      running = true;
      len = { rounds: roundMs, ko: koMs };
      wrap.setAttribute('data-fx-live', '');
      // style 属性の文字で渡す（演出が終わった DOM を、演出のない描き方と同じにするため。practice の reelFx と同じ）
      const lengths = [roundMs, koWin ? koMs : 0, scene && scene.stage === 'belt' ? sceneMs : 0, scene && scene.stage === 'defended' ? sceneMs : 0, aheadMs, cardMs, skillMs];
      wrap.setAttribute('style', FX_VARS.map((name, i) => name + ': ' + lengths[i] + 'ms').join('; '));
      // t の時に fn を呼ぶ（予定に足す。最後に run でまとめて動かす）
      plan = [];
      const when = (ms, fn) => plan.push([ms, fn]);
      let t = 0;
      // 予告の段（T-514）か対戦カードの段（T-610）：段 rounds の前
      if (aheadMs > 0) {
        show('stakes');
        t = aheadMs;
      } else if (cardMs > 0) {
        show('card');
        t = cardMs;
      }
      if (roundMs > 0) {
        for (let k = 1; k <= rows.length; k++) {
          when(t, () => {
            show('rounds', k);
            say('round', k);
          });
          // 自分の必殺技が出た行は、行が出たところでカットイン（段 skill）を重ね、その長さだけ次の行を待つ
          if (skillMs > 0 && cutins[k]) {
            when(t, () => show('skill', k));
            t += skillMs;
            when(t, () => show('rounds', k));
          }
          t += roundMs;
        }
      }
      // 決着が出る時（段 rounds が終わる時。続く段 ko・belt・defended か、演出の終わり）
      verdictAt = t;
      when(t, () => say('result'));
      if (koMs > 0) {
        when(t, () => {
          show('ko');
          if (koWin) say('ko');
        });
        t += koMs;
      }
      // 王座戦の勝利・防衛の成功の場面（T-407）は、決着（と KO の光）のあとの締めくくり（D-113）
      if (sceneMs > 0) {
        when(t, () => {
          show(scene.stage);
          say('scene');
        });
        t += sceneMs;
      }
      when(t, () => {
        finish();
        done();
      });
      run(0);
      return true;
    }

    // 予定のうち from の時から先を、いま始める（from の時のものは、その場で）
    function run(from) {
      for (const [ms, fn] of plan) {
        const step = () => {
          if (running && wrap.isConnected) fn();
        };
        if (ms > from) timers.push(global.setTimeout(step, ms - from));
        else if (ms === from) step();
      }
    }

    // 決着まで飛ばす（T-702。T-720 からは「スキップ」だけが呼ぶ。決着の前に1回だけ）：まだ出ていない段を飛ばし、決着から先（音・KO の光・場面・待ち時間）は、飛ばさない回と同じに動かす
    function skip() {
      stop();
      running = true;
      run(verdictAt);
    }

    return { show: show, play: play, skip: skip, finish: finish, stop: stop, running: () => running };
  }

  // KO・TKO で倒された側（T-704）：config.fight.results の fightResult.result の行の ko が真なら、outcome が win で相手（KO勝ち。
  // 結果の箱が光る。E34）の 1、loss で自分の -1。ほかの決着と、この表にないアマの大会の結果（config.amateur.stages）は 0
  function fallen(config, result) {
    const row = findKey(config.fight.results, result.result);
    return row && row.ko ? (row.outcome === 'win' ? 1 : -1) : 0;
  }

  // ベルトの絵（T-407。企画書18節「絵柄は CSS と SVG」）。中央の金の板（八角の枠・メダル・星）、左右の小さな板、赤い革の帯と縫い目。
  // 色は CSS（src/styles/fight.css の「王座戦の勝利・防衛の場面」）。読み上げない飾り。HTML の解析に任せて SVG の名前空間に入れる
  // （名前空間の URL を成果物に書かない。tools/check.mjs。screen-practice.js のリールの絵と同じ）
  const BELT_SVG =
    '<svg class="fi-belt-svg" viewBox="0 0 300 120" aria-hidden="true" focusable="false">' +
    '<rect class="fi-belt-strap" x="2" y="42" width="296" height="36" rx="10"/>' +
    '<path class="fi-belt-stitch" d="M10 47.5H290M10 72.5H290"/>' +
    '<circle class="fi-belt-stud" cx="16" cy="60" r="4"/>' +
    '<circle class="fi-belt-stud" cx="86" cy="60" r="4"/>' +
    '<circle class="fi-belt-stud" cx="214" cy="60" r="4"/>' +
    '<circle class="fi-belt-stud" cx="284" cy="60" r="4"/>' +
    '<rect class="fi-belt-side" x="34" y="36" width="42" height="48" rx="9"/>' +
    '<rect class="fi-belt-side" x="224" y="36" width="42" height="48" rx="9"/>' +
    '<circle class="fi-belt-gem" cx="55" cy="60" r="9"/>' +
    '<circle class="fi-belt-gem" cx="245" cy="60" r="9"/>' +
    '<path class="fi-belt-plate" d="M122 3H178L203 28V92L178 117H122L97 92V28Z"/>' +
    '<path class="fi-belt-plate-inner" d="M126 11H174L195 32V88L174 109H126L105 88V32Z"/>' +
    '<circle class="fi-belt-medal" cx="150" cy="60" r="29"/>' +
    '<circle class="fi-belt-ring" cx="150" cy="60" r="23"/>' +
    '<path class="fi-belt-star" d="M150 43L154.1 54.3L166.2 54.7L156.7 62.2L160 73.8L150 67L140 73.8L143.3 62.2L133.8 54.7L145.9 54.3Z"/>' +
    '<path class="fi-belt-shine" d="M127 13H148L109 52V33Z"/>' +
    '</svg>';

  function beltArt() {
    const holder = global.document.createElement('span');
    holder.className = 'fi-cere-art';
    holder.setAttribute('data-belt-art', '');
    holder.setAttribute('aria-hidden', 'true');
    holder.innerHTML = BELT_SVG;
    return holder;
  }

  // 王座戦の勝利・防衛の成功の場面（T-407）。{ stage, node } か null（王座のイベントがないとき。王座を失ったときも null）。
  // 言葉はイベント・view・config から取る：王座の名前は titleWon.titleLabel（titleDefended.titleLabel）、階級名は view.boxer の
  // weightClassLabel、防衛の回数は titleDefended.defenses、相手の呼び方は config.fight.kinds の試合の種類の行の opponentLabel
  function ceremony(view, config, started, events) {
    const el = ui.parts.el;
    const won = eventOf(events, 'titleWon');
    const defended = eventOf(events, 'titleDefended');
    if (!won && !defended) return null;
    const stage = won ? 'belt' : 'defended';
    const weight = (view.boxer && view.boxer.weightClassLabel) || '';
    const rays = el('span', { class: 'fi-cere-rays', 'aria-hidden': 'true' });
    let children;
    if (won) {
      children = [
        rays,
        el('span', { class: 'fi-cere-tag', 'data-nowrap': '', text: '新王者' }),
        beltArt(),
        el('span', { class: 'fi-cere-class', 'data-scene-class': '', 'data-nowrap': '', text: weight }),
        el('span', { class: 'fi-cere-title', 'data-scene-title': won.title, 'data-nowrap': '', text: won.titleLabel || '' }),
      ];
    } else {
      const kind = findKey(config.fight.kinds, started.kind);
      const role = (kind && kind.opponentLabel) || '';
      const opp = started.opponent || {};
      children = [
        rays,
        el('span', { class: 'fi-cere-count', 'data-scene-defenses': String(defended.defenses), 'data-nowrap': '', text: defended.defenses + '度目の防衛' }),
        beltArt(),
        el('span', { class: 'fi-cere-class', 'data-scene-title': defended.title, 'data-nowrap': '', text: [weight, defended.titleLabel].filter(Boolean).join(' ') }),
        el('span', { class: 'fi-cere-opp', 'data-scene-opponent': '' }, [
          el('span', { class: 'fi-cere-role', 'data-scene-opponent-role': '', 'data-nowrap': '', text: role }),
          el('span', { class: 'fi-cere-name', 'data-nowrap': '', text: opp.name || '' }),
        ]),
      ];
    }
    return { stage: stage, node: el('div', { class: 'fi-cere fi-cere-' + stage, 'data-fx-scene': stage }, children) };
  }

  // 大一番の予告の段 stakes の重ね（T-514。D-138 (b)）と、対戦カードの段 card の重ね（T-610。D-142 (6)(7)）。
  // 大一番（big が真）：「大一番」の札（config.outlook.bigLabel）、試合の種類とラウンド数、王座の懸かった試合は階級名つきの王座名、
  // 対戦カード（parts.matchCard の暗い見た目。名前・スタイル・戦力・下馬評・攻守体の棒・解説の一言）、懸かるもの（stakes の label。
  // 勧告のおそれは赤）。大一番でない試合：試合の種類とラウンド数と対戦カードだけ。言葉はイベントと config のまま。
  // 重ねは段のあいだだけ画面の入れ物に足す（position:absolute。ほかの要素の位置を変えない。段が終わったら取り除く。F3）。
  // 戻り値 { stage: 'stakes' | 'card', node }。対戦カードの値がない試合（fightStarted.card がない）は null。
  // 目印：data-fx-scene="stakes"|"card"・data-preview-kind・data-preview-title・data-preview-stake と、対戦カードの目印（parts.matchCard）
  function preview(view, config, started, big) {
    if (!started.opponent || !started.card) return null;
    const el = ui.parts.el;
    const outlook = config.outlook || {};
    const title = big && started.titleAtStake ? titleRow(config, started.titleAtStake) : null;
    const children = [el('span', { class: 'fi-preview-rays', 'aria-hidden': 'true' })];
    if (big) children.push(el('span', { class: 'fi-preview-tag', 'data-nowrap': '', text: outlook.bigLabel || '' }));
    children.push(
      el('span', { class: 'fi-preview-kind', 'data-preview-kind': started.kind || '', 'data-nowrap': '' }, [
        el('span', { class: 'fi-preview-kind-label', 'data-nowrap': '', text: started.label || '' }),
        el('span', { class: 'fi-preview-rounds', 'data-nowrap': '', text: started.rounds ? started.rounds + 'R' : '' }),
      ])
    );
    if (title) {
      children.push(el('span', { class: 'fi-preview-title', 'data-preview-title': started.titleAtStake, 'data-nowrap': '', text: [view.boxer && view.boxer.weightClassLabel, title.label].filter(Boolean).join(' ') }));
    }
    children.push(card(view, config, started, { dark: true, class: 'fi-preview-mc' }));
    if (big) {
      children.push(
        el(
          'span',
          { class: 'fi-preview-stakes' },
          stakesOf(started).map((st) => el('span', { class: 'fi-preview-stake fi-preview-stake-' + st.key, 'data-preview-stake': st.key, 'data-nowrap': '', text: st.label || '' }))
        )
      );
    }
    const stage = big ? 'stakes' : 'card';
    return { stage: stage, node: el('div', { class: 'fi-preview fi-scene-' + stage, 'data-fx-scene': stage }, children) };
  }

  // T-514 で大一番の予告の段 stakes を、T-610 で対戦カードの段 card と必殺技のカットインの段 skill を足した
  const FX_DRAFT_STAGES = ['stakes', 'card', 'rounds', 'skill', 'ko', 'belt', 'defended'];

  // 効果音と振動（T-403。docs/api.md 9節「効果音と振動」）。鳴らすか・振動するかは Dopa.ui.sound が決める（設定・最初のタップ・端末）。
  // 振動は KO勝ち（koWin。E34）と王座戦の勝利（titleWon。scene の段 belt）だけ。ゲームのルールは持たない
  //   cue(what, step)：演出の区切り（fightFx の play が呼ぶ）。round：その行にダウンがあれば downOpp（相手が倒れた）か
  //     downOwn（自分だけが倒れた）、なければ round。result：決着の音（結果の箱の data-tone の win・lose・draw。KO勝ちは
  //     光の音 ko が決着の音なので鳴らさない）。ko：音 ko と振動 ko。scene：音 belt（と振動 title）か defended
  //   settle()：演出のない描き方と、止まる画面で演出を途中で終えたとき。まだ鳴らしていない締めくくりのうち、いちばん大事な
  //     1音（belt・defended > ko > 決着の音）と、まだの振動（title > ko）を1回
  function fightCues(events, resultEl, koWin, scene) {
    const rows = eventsOf(events, 'fightRound');
    const won = !!scene && scene.stage === 'belt';
    const tone = resultEl.getAttribute('data-tone');
    const done = { result: false, ko: false, scene: false };
    const play = (name) => {
      if (ui.sound && name) ui.sound.play(name);
    };
    const shake = (name) => {
      if (ui.sound && name) ui.sound.vibrate(name);
    };
    const toneSound = () => (koWin || TONE_SOUNDS.indexOf(tone) < 0 ? null : tone);

    function cue(what, step) {
      if (what === 'round') {
        const r = rows[step - 1] || {};
        play(r.opponent && r.opponent.down ? 'downOpp' : r.own && r.own.down ? 'downOwn' : 'round');
      } else if (what === 'result') {
        done.result = true;
        play(toneSound());
      } else if (what === 'ko') {
        done.ko = true;
        play('ko');
        shake('ko');
      } else if (what === 'scene' && scene) {
        done.scene = true;
        play(scene.stage);
        if (won) shake('title');
      }
    }

    function settle() {
      const name = scene && !done.scene ? scene.stage : koWin && !done.ko ? 'ko' : !done.result ? toneSound() : null;
      const buzz = won && !done.scene ? 'title' : koWin && !won && !done.ko ? 'ko' : null;
      done.result = done.ko = done.scene = true;
      play(name);
      shake(buzz);
    }

    return { cue: cue, settle: settle };
  }
  // 決着の音の名前（結果の箱の data-tone と同じ名前）
  const TONE_SOUNDS = ['win', 'lose', 'draw'];

  // 1画面に収める（T-514。T-610 で対戦カードの解説と棒を足した）：描いたあとに高さを測り、表示領域を越えていれば、
  // 道のり（このあとの欄の中。高さ 700 以上だけ見せる）→ 対戦カードの解説の一言 → 対戦カードの攻守体の棒 → このあとの1行、の順に
  // 省き（data-omit に空白区切りで ladder・comment・bars・goal。省いた要素に data-cut）、それでも越えていれば段1から順に詰める
  // （.fi-fit1〜.fi-fit3 を重ねて付ける。data-fit="1"〜"3"。練習の画面の段と同じ考え方）。懸かるものの1行と、対戦カードの名前・
  // 戦力・下馬評、ゲージ、ラウンドの行・結果・伸びは省かない（詰めて収める）。詰めたあとに空いた分へ、このあとの1行 → 棒 → 解説 →
  // 道のりの順に戻してみる。収まっている画面には何も付けない。道のりは幅も測る（parts.fitLadder）。表示領域の大きさが変わったら測り直す
  //   段1：すき間・ラウンドの行・結果の箱の上下を詰める
  //   段2（M5 の回14：幅320×568 の、懸かるもの2つの12R の王座戦）：帯・見出し・懸かるもの・対戦カードの上下の余白と、折れた行の間、
  //     結果の言い方と札の行の高さを詰める
  //   段3：ラウンドの行・見出し・懸かるもの・対戦カード・ゲージ・伸びの行の高さを詰め、主ボタンを少し低くする（タップの大きさは保つ）
  const CUT = 'data-cut';
  // 詰め方の段（src/styles/fight.css の .fi-fit1〜.fi-fit3）
  const FIT_LEVELS = [1, 2, 3];
  function fitToScreen(wrap) {
    if (!global.document || typeof global.innerHeight !== 'number') return;
    const over = ui.tooTall;
    const measure = () => {
      FIT_LEVELS.forEach((level) => wrap.classList.remove('fi-fit' + level));
      wrap.removeAttribute('data-fit');
      wrap.removeAttribute('data-omit');
      const goal = wrap.querySelector('[data-goal-panel]');
      const lad = goal && goal.querySelector('[data-goal-ladder]');
      const fixed = wrap.querySelector('.fi-card');
      const comment = fixed && fixed.querySelector('[data-mc-comment]');
      const bars = fixed && fixed.querySelector('[data-mc-bars]');
      // 前に測ったときに省いたものを戻してから、見えているかを読む（測り直しで道のりが省く順から漏れない。T-701）
      [goal, lad, comment, bars].forEach((n) => n && n.removeAttribute(CUT));
      // 省く順（名前 → 要素）
      const order = [
        ['ladder', lad && global.getComputedStyle(lad).display !== 'none' ? lad : null],
        ['comment', comment],
        ['bars', bars],
        ['goal', goal],
      ];
      ui.parts.fitLadder(wrap);
      const omitted = [];
      for (const [name, node] of order) {
        if (!node || !over()) continue;
        node.setAttribute(CUT, '');
        omitted.push(name);
      }
      // 段を lv まで重ねる（0 は詰めない）
      let fit = 0;
      const setFit = (lv) => {
        FIT_LEVELS.forEach((level) => wrap.classList.toggle('fi-fit' + level, level <= lv));
        if (lv) wrap.setAttribute('data-fit', String(lv));
        else wrap.removeAttribute('data-fit');
        fit = lv;
      };
      while (fit < FIT_LEVELS.length && over()) setFit(fit + 1);
      // 空いた分へ戻してみる（このあとの1行 → 棒 → 解説 → 道のり。戻して越えるなら省いたまま）。道のりは、このあとの欄が出ているときだけ
      // （詰めの段で空いた分に道のりが入るなら戻す。回21b）。このあとの1行は、戻して越えるとき、段を足し直して入るなら戻す（T-515a・
      // D-166 (1)：先に省いてから段を足すので、中身が低いと段1 か段なしで止まり、段を足せば入る「このあと」を戻せないことがあった。
      // 目標をいつも見せる〔D-138〕）。どの大きさでも段を足し直す（T-518。D-167 (2)：T-515a では幅350未満・高さ700以上だけだった）。
      // 「このあと」を省くのは、段3 まで詰めても入らないときだけ。入らなければ段も戻す。足し直した段のまま、続く棒・解説・道のりも戻してみる
      for (const [name, node] of order.slice(1).reverse().concat([order[0]])) {
        if (name === 'ladder' && goal && goal.hasAttribute(CUT)) continue;
        if (!node || !node.hasAttribute(CUT)) continue;
        node.removeAttribute(CUT);
        const was = fit;
        while (name === 'goal' && fit < FIT_LEVELS.length && over()) setFit(fit + 1);
        if (over()) {
          setFit(was);
          node.setAttribute(CUT, '');
        } else omitted.splice(omitted.indexOf(name), 1);
      }
      const fitted = fit > 0;
      if (omitted.length) wrap.setAttribute('data-omit', omitted.join(' '));
      return fitted;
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
    const started = eventOf(data.events, 'fightStarted') || { kind: '', label: '', rounds: 0, opponent: null, titleAtStake: null };
    const result = eventOf(data.events, 'fightResult') || { result: '', label: '', growth: {} };
    const amateur = !started.opponent;
    const stop = isTitleChallenge(config, started);

    // 上の帯（T-422）：ふだんは view（試合のあと）。演出の段 rounds のあいだだけ beforeFight（プロの試合の fightResult にだけある。E35）。
    // 描き直しは帯の要素を同じ作りの新しい帯に入れ替えるだけ（同じ値なら何もしない。beforeFight がなければいつも view）
    const beforeFight = amateur ? null : result.beforeFight || null;
    let bandEl = band(view, false);
    const setBand = (before) => {
      const want = !!(before && beforeFight);
      if (want === bandEl.hasAttribute('data-band-before')) return;
      const next = band(want ? beforeFight : view, want);
      if (bandEl.parentNode) bandEl.parentNode.replaceChild(next, bandEl);
      bandEl = next;
    };

    const parts = [bandEl, head(view, config, started)];
    // 懸かるものの1行（T-514）：見出しの下
    const stakesEl = stakesRow(config, started);
    if (stakesEl) parts.push(stakesEl);
    // 対戦カード・ゲージ・ラウンドの行（T-610）。プロの試合だけ（アマの大会は今のまま。fightRound も card も gauges もない）
    const roundsEl = amateur ? null : rounds(config, data.events);
    const roundEvents = eventsOf(data.events, 'fightRound');
    const gaugeBox = amateur ? null : gauges(config);
    // ゲージの値：0 は始まり（fightStarted.gauges）、k は k 行目のラウンドの終わり（fightRound の own・opponent）
    const gaugeValues = amateur ? [] : [started.gauges || {}].concat(roundEvents.map((r) => ({ own: r.own, opponent: r.opponent })));
    if (gaugeBox) gaugeBox.set(gaugeValues[gaugeValues.length - 1], roundEvents.length);
    if (!amateur) {
      if (started.card) parts.push(card(view, config, started, { class: 'fi-card' }));
      parts.push(gaugeBox.node, roundsEl);
    }
    const resultEl = resultBlock(view, config, started, result, data.events);
    const growthEl = growthRow(result);
    parts.push(resultEl, growthEl);
    // このあと（T-514）：view.goal の目標と距離（試合のあとの値）。高さ 700 以上は道のりも（CSS）
    const goalEl = ui.parts.goalPanel(view.goal, config, { tag: 'このあと', ladder: true, class: 'fi-goal' });
    if (goalEl) parts.push(goalEl);

    const primary = el('button', { type: 'button', class: 'fi-next', 'data-primary': '', 'data-action': 'next' }, [el('span', { 'data-nowrap': '', text: '次へ' })]);
    parts.push(primary);

    const attrs = { class: 'fi' + (amateur ? ' fi-amateur' : ' fi-pro') + (stop ? ' fi-is-stop' : '') + (roundEvents.length > 10 ? ' fi-long' : ''), 'data-fight': amateur ? 'amateur' : 'pro' };
    if (stop) attrs['data-stop'] = '';
    const wrap = el('div', attrs, parts);

    // 演出（T-402）：プロの試合だけ（アマの大会は M4 では今のまま）。見本は draft.fx の段で止めて描く。進行が描いた画面は、下で play() する
    // 王座戦の勝利・防衛の成功の場面（T-407）は、ラウンドの演出のあとに続ける
    const scene = amateur ? null : ceremony(view, config, started, data.events);
    const fell = fallen(config, result);
    const koWin = fell > 0;
    // 大一番の予告の段（T-514）か対戦カードの段（T-610）は、ラウンドの演出の前（大一番は予告の段が対戦カードを持つ）
    const big = isBig(started);
    const ahead = amateur || !big ? null : preview(view, config, started, true);
    const cardScene = amateur || big ? null : preview(view, config, started, false);
    // 必殺技のカットイン（T-610）：自分の技が出た行の番号 → 重ね
    const cutins = {};
    if (!amateur) {
      const sr = skillRounds(data.events);
      for (const k of Object.keys(sr)) cutins[k] = cutin(config, sr[k]);
    }
    const fx = amateur
      ? null
      : fightFx(wrap, roundsEl, resultEl, growthEl, koWin, setBand, scene, { goal: goalEl, ahead: ahead, card: cardScene, gauges: gaugeBox, values: gaugeValues, cutins: cutins,
          // 舞台（T-704）：作る関数（段に入ってから作る）、ラウンドのイベント、KO・TKO で倒された側
          ring: () => ui.ring(view.boxer.name, started.opponent.name), bouts: roundEvents, fell: fell });
    const cues = fightCues(data.events, resultEl, koWin, scene);
    const fxDraft = data.draft && data.draft.fx;
    const drawable = (st) => (st === 'stakes' ? !!ahead : st === 'card' ? !!cardScene : st === 'skill' ? !!cutins[fxDraft.step] : true);
    const showDraft = fx && fxDraft && FX_DRAFT_STAGES.indexOf(fxDraft.stage) >= 0 && drawable(fxDraft.stage);

    // 先へ進むのは1回だけ（画面がもう入れ替わっていたら進まない）。進む先は、同じ状態とイベントのままの本来の局面の画面
    let done = false;
    let cancel = null;
    function go() {
      if (done || !wrap.isConnected) return;
      done = true;
      if (cancel) cancel();
      // 段 ko・defended の途中で押して次へ進むときも、演出を終えた見た目にしてから移る（T-422）
      if (fx) fx.finish();
      // 試合のあとにドクターストップになったら、結果カードの前に怪我の知らせ（injury:stop の形。T-213）を挟む
      if (game.doctorStop(data.events)) game.proceed(data, { screen: 'injury' });
      else game.proceed(data);
    }
    // 「次へ」を見せる（T-720）：決着の守りが明けていて（due）、王座に挑む試合は演出も終わっているとき
    let due = false;
    const reveal = () => {
      if (due && !(stop && fx && fx.running())) primary.removeAttribute('data-fx-pending');
    };
    // スキップ（T-720。D-195 (3)。字は T-728。印は CSS で描く）：進行が描いた画面の演出のあいだだけ、見出しに足す（下）
    const skip = el('button', { type: 'button', class: 'fi-skip', 'data-action': 'skip', 'aria-label': '試合をスキップ', text: 'スキップ' });
    skip.addEventListener('click', () => {
      if (game.entering()) return;
      skip.remove();
      if (!stop) return fx.skip();
      fx.finish();
      // 止まる画面で演出を終えたときは、まだ鳴らしていない締めくくりの音と振動を1回（T-403）
      cues.settle();
      onVerdict();
    });
    // 決着の守り（T-702。D-188 (2)）：決着（勝敗の字）が出た時から1回だけ数える。押しっぱなしでは短い（HOLD_RATE）。
    // 王座に挑む試合は押しっぱなしが止まるので、いつも元の長さ
    let verdict = false;
    const onVerdict = () => {
      if (!stop) skip.remove();
      if (verdict) return reveal();
      verdict = true;
      ui.timing.guard('verdict', { hold: !stop && game.holding() }, () => {
        due = true;
        reveal();
      });
    };
    // 主ボタン：見えていないあいだ（click が直接届いても）と、入れ替わりの守りのあいだのタップは捨てる
    primary.addEventListener('click', () => {
      if (!game.entering() && !primary.hasAttribute('data-fx-pending')) go();
    });
    root.appendChild(wrap);
    // 1画面に収める測りは、出そろった見た目で行う（T-610：見本の段も、本物の演出と同じ省き方・詰め方で描く）
    fitToScreen(wrap);
    if (showDraft) fx.show(fxDraft.stage, fxDraft.step, fxDraft.still);

    // タップなしで次へ（進行で来たときだけ。王座に挑む試合は止まる。?screen= で開いた見本は止まったまま）。
    // 演出（T-402）があるときは、決着が出て演出が終わってから待ち時間 fight を数える（data-auto は最初から立てる。D-106 (2)）
    if (game.live(data)) {
      if (!stop) wrap.setAttribute('data-auto', '');
      primary.setAttribute('data-fx-pending', '');
      const startWait = () => {
        // 演出が終わった（王座に挑む試合は、ここで「スキップ」を消して「次へ」を見せる。T-720）
        skip.remove();
        reveal();
        if (stop || done || !wrap.isConnected) return;
        cancel = ui.timing.after('fight', go, { hold: game.holding() });
      };
      const cue = (what, step) => {
        if (what === 'result') onVerdict();
        cues.cue(what, step);
      };
      const trigger = eventOf(data.events, 'fightRound') || eventOf(data.events, 'fightResult');
      if (fx) wrap.querySelector('.fi-head').appendChild(skip);
      const played = !fxDraft && !!trigger && fx && fx.play(startWait, cue);
      // 音と振動（T-403）：演出のない描き方（動きを減らす設定・setScale(0)・アマの大会）は、描いたときに締めくくりの1回
      if (!played && !fxDraft && trigger) cues.settle();
      if (!played) {
        onVerdict();
        startWait();
      }
    }
  }

  ui.addScreen('fight', {
    data: ui.presets.defaultFor('fight'),
    presets: ui.presets.forScreen('fight'),
    render: render,
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
