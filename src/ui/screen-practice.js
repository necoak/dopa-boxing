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
//     - 止まったリール（data-step="stopped"）で、その期の fightResult に beforeFight（E35。プロの試合だけ）があるときは、
//       試合に関わる項目（戦績・KO・順位・連勝・王座までの距離の段階と次の目標・王座の札・無敗の色）を beforeFight の値で描き、
//       帯に data-band-before を立てる（T-423。D-111 (2)・D-115。決着は次の fight で出す）。期の呼び方・年齢・級・ジム・序列・
//       年齢の印・王座名の前の階級名は view のまま。帯を作る所（band）は1つで、渡す値（bandValues）だけを替える
//   知らせ（.pr-notices）：T-209 の怪我（view.condition.injury の重さの言い方と、今期の練習の倍率 trainingRate。
//     軽い怪我は画面を増やさず、次の期の帯でここに知らせる）。T-210 の当たり年（gymLottery。T-223 から短い言い方 tag と倍率と
//     抽選の中身の文）と試合なし（「今期は試合なし」と理由）もここ（notices の説明）。なければ高さを取らない
//   リール7本（.pr-reels）：並びは config.reelRows（上段4本・下段3本）。能力名は view.abilities の label
//     - 止まったリール：その期の reelStopped の metric（小さな字の指標名 label、大きな字の計測 text、印 mark）と伸び growth。
//       役の格（tier）ごとに色と絵柄が違う（data-tier。絵柄は T-406：窓の奥にグローブ・光の筋・炎・星。reelArt の説明）。
//       指標名は語のまとまりの箱に分け、語の途中で折らない（T-406。metricPhrases の説明）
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
//   スピンの上の欄（.pr-outlook。T-513）：道のり（高さ 640 以上）・次の試合の予告（大一番は金の帯）・前の期のまとめ（card・line）。
//     スピンの前だけ（止まったリールのあいだは出さない）
//   主ボタン「スピン」（いちばん下）
//   1画面に収まらないとき（帯の状態と知らせが重なったとき）だけ、描いたあとに測って詰める（fitToScreen。data-fit は 1〜4。T-210）
//
// 【T-513】目標・大一番の予告・ピンチ・前の期のまとめ（ユーザーの意見 D-138。D-139・D-140。docs/api.md 7節 E36〜E40）
//   - 帯の4行目：スピンの前は view.goal の目標の言い方と距離（data-goal・data-goal-left）。止まったリールのあいだは帯の値の
//     次の目標の名前だけ。行は増やさず、幅が足りなければ名札・距離の順に省く（data-goal-compact）
//   - ピンチ（view.danger）：pinch は帯の縁を赤く（data-pinch）し、知らせの先頭にいちばん重いものの1行（省かない）。
//     warn は控えめの1行（入らなければ省く）。「怪我をしやすい状態」は札の形（重さの言い方・傷病名・部位は出さない）
//   - 入りきらないときは、道のり → まとめの card を line に → まとめ → warn の1行 → ふつうの試合の予告、の順に省く（data-omit）。
//     pinch の1行と大一番の予告は省かない。詰めたあとに空いた分には、省いたものを戻す
//   - 横にはみ出さない（差し戻し：幅320で、ピンチの1行が札と並んで 344px になり横スクロールが出た）：ピンチの言葉は語のまとまりの
//     あいだで折れる文（parts.phrases）にし、折れるなら「怪我をしやすい状態」の札を省く。帯の4行目・次の試合・まとめの line は、
//     添えものを省き切っても幅を越えるときだけ折り返す（data-wrap）。自己テスト「いちばん長い言葉でも…」と見本 pinch-long が見る
//   - 縦に長い画面（高さ 700 以上。D-138 (e)）：帯・リール・能力一覧（地の色の欄と値の棒）を大きくし、能力一覧の欄が残りの高さを
//     受け取る。リールの窓は残りの高さの一部で大きくする（growReels）。自己テスト「縦の空きが上限以下」（src/ui/selftest.js）が見る
//   - どれも押せるものを置かない（1期＝1タップ。企画書 V2）。押しっぱなしの道と待ち時間は変えない
//
// 【T-609】伸びしろと MAX・あふれ・必殺技・帯の札・言い方（M6。D-142・D-144 (2)(3)(6)(7)。docs/api.md 7節 M6-2・M6-7・E47）
//   - 能力一覧：行に伸びしろ（ceilingRank の小札。数は出さない）。天井は MAX、下がった能力は DOWN（abilities の説明）。見出し「伸びしろ」は
//     2列では右の列の空いた4段目。高さ 700 以上で入りきるときは2段の行（data-ab-wide。2段目に値の棒と「伸びしろ S」）
//   - 止まったリール：天井のリール（atCeiling）は伸びの欄が「MAX」。あふれ（overflow）は知らせの行「あふれ +N → 〇〇」（止まったリールのあいだ）
//   - 必殺技の欄（能力一覧の下。view.skills）と、覚えた期の知らせ（その期の skillGained。スピンの前だけ。止まる画面を足さない）。
//     止まったリールのあいだは、その期に覚えた技を伏せる（試合の決着が分かるので。T-423 と同じ考え）
//   - 帯の1行目に札「王者」「ランカー」（career.badge。レビュー 2-19）。名札「ランキング」・「練習の伸び」（レビュー 2-21）
//   - 宿題：(a) 内訳は高さ 700 以上で中身の高さにして能力一覧を下に見せる（layoutDetail）、(b) 計測の字がグローブにかからない（fitMetrics）、
//     (c) 390 の止まったリールの能力一覧の空きを2段の行で使う。「怪我をしやすい状態」の札は、言葉と並ばなければ次の行に回す
//   - 入りきらないときに省く順（data-omit）：ab-compact → comment → ladder → recap-card → recap → ceil-head → skills → mc-line → risk → warn → fight
//     （comment・mc-line は T-611）
//
// 【T-611】次の試合の小さい対戦カード・埋もれで試合なしの予告・再起戦（M6。D-144 (7)(12)。docs/api.md 7節 M6-6・E43・E47）
//   - 次の試合（.pr-next）に parts.matchCard（相手の名前・スタイル・戦力〔自分と相手〕・下馬評・解説の一言）。高さ 600 以上は card
//     （2行と解説。解説は省く順 comment）、600 未満と省く順 mc-line では line（1行目と並べて1行。nextFightEl の説明）
//   - 埋もれで試合なしと決まった期（view.condition.noFight が 'buried'）は、次の試合の場所に「試合なし（序列が埋もれ）」（省かない）。
//     スピンの前の知らせの「今期は試合なし」には出さない（同じことを2回言わない）
//   - 再起戦のあいだ（view.goal.comeback）は帯の4行目に札「再起戦 あと1勝」（挑戦の声の%は出さない。幅が足りなければ最後に省く）
//
// 【動き】1期＝1タップ（企画書 V2）
//   - 「スピン」を押すと、game.act(data, spin, { screen: 'practice', draft: { stopped: true } }) で、スピンのあとの状態を
//     （局面が何であっても）まず practice の「止まったリール」（data-step="stopped"）で描く
//   - 止まったリールを見せたら、タップなしで game.proceed(data) で本来の局面の画面へ進む（局面 term なら次の期の practice。
//     止まる局面ならその画面）。待ち時間は Dopa.ui.timing の 'practice'（src/ui/timing.js。
//     動きを減らす設定のときは短い）。止まり終えてから守り halt（T-720）が明けたあとに
//     「スピン」を押すと、待たずにすぐ進む（スピンはかけない。二重に進まない）
//   - 自動で進むのは、進行が画面を移して描いたとき（Dopa.ui.game.live(data)）だけ。?screen= で直接開いた見本は止まったまま（K3）
//   - 試合のある期（その期のイベントに fightStarted がある。T-211）は、止まったリールのあと、本来の局面の画面の前に
//     game.proceed(data, { screen: 'fight' }) で試合の画面（fight）を挟む。fight から先（次の期の practice か止まる画面）は
//     fight が進める（src/ui/screen-fight.js）。試合のない期（fightStarted がない。noFight の期）は fight を出さない
//   - 押した瞬間に回す（T-404）：スピンの前の「スピン」は押し始め（pointerdown。マウスは左ボタン）で回す。この押しのあとの click は
//     進行が飲む（game.grip。1回押して離すのは今と同じ1期。二重に回らない）。キーボードとプログラムの click() は click で回す
//   - 押しっぱなし（T-404。docs/api.md 9節「押しっぱなし」）：進行が描いた練習で押し始めたら、game.holding() が真のあいだ、
//     止まったリール → 試合（王座に挑むもの以外）→ 序列の発表 → 次の期の練習、とタップなしで進み、次の期の練習に着いたら
//     描き終えてから続けて回す（data-auto を立てる。このスピンは draft に auto を付ける）。止まったリールの待ち時間 practice と
//     リールの演出 zone・reels の長さは timing.wait(name, { hold: game.reelHold(data) })：半分にするのは続けて回した期（draft.auto）
//     だけで、押し始め（pointerdown）で回した期は指を押したままでも元の長さ（D-118。動きを減らす設定でも同じ。半分にする場面は
//     timing の HOLD_SCENES が決める）。その期の試合・序列の発表は、描く時点の holding() で決める。止まる局面と王座に挑む試合では
//     進行が止める。離すと、いまの期の寄り道は今のまま続き、次の期の練習は「スピン」の前で止まる。?screen= の見本では始めない（K3）
//   - 「自分でやめる」（T-209）：1回目で構える（data-armed。文字が「本当にやめる」に替わる。幅と高さは変えない）。
//     構えたままもう一度押すと game.act(data, quit) で引退し、結果カード（T-215 までは「準備中」）へ進む。
//     T-523：quit を試しにかけた先（game.preview の view.ending）が勇退のときは、言い方を「勇退する」「本当に勇退」にする
//     （勇退の名前は config.career.endings の honorable の label。勇退の条件は画面で判定しない。K5）。ボタンの幅と高さは今の
//     「自分でやめる」と同じ（.pr-quit-fit。構える前後も同じ）。目印 data-quit-ending（試しにかけた先の ending。'quit' か 'honorable'）。
//     押した先は、進行が勇退の画面 honor を挟んで結果カードへ（game.honorable。画面の進行は変えない）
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
//   - 演出の途中で「スピン」を押すと、リールを止め切るだけで進まない（T-720。D-195 (3)）。止まり終えてから（自然に止まった時も）
//     Dopa.ui.timing の守り halt のあいだのタップは捨てる。「伸び×」で内訳を開くと、演出を終えた見た目にして、
//     タップなしで進むのをやめる。自動で進む待ち時間 practice は、演出が終わってから数える（data-auto は最初から立つ）
//   - 動きを減らす設定では、演出の場面の長さが 0（timing）なので演出を出さず、止まり終えた見た目をすぐ描く（setScale(0) も同じ）
//   - 見本は draft.fx（{ stage, step }）で、その段で止まった見た目を描く（時間で動かない。K3）。data-fx は立ったまま
//   - 演出が終わった見た目は、演出のない描き方と同じ（F3）
//
// 【音】（M4 の T-403。docs/api.md 9節「効果音と振動」。鳴らすかは Dopa.ui.sound が決める。見本では鳴らさない）
//   - 「スピン」を押したとき spin。進行が描いた止まったリールの演出で、ゾーンに入る光のとき zone、リールが1本止まるたびに
//     止まり方の格の音（plain：reel、big：reelBig、huge：reelHuge、super：reelSuper）
//   - 演出のない描き方（動きを減らす設定・setScale(0)）は、描いたときに1回だけ、いちばん格の大きい止まり方の音
//     （ゾーンに入った期は先に zone）。演出の途中で押して止め切ったときは、まだ鳴らしていない停止の音のうち、いちばん大きい格の1回だけ（T-720）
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

  // ゲームの用語（T-609 で画面に置き、回17b で config に移した。D-153・D-157 (3)。回17c で画面は config から引く）：
  //   - STAGE_NAME：帯の4行目の段階（view.progress.stage）の名札（config.outlook.stripLabels.stage）
  //   - BOOST_NAME：練習の伸びの倍率の名札（config.outlook.stripLabels.boost。知らせの当たり年・ジムの序列の画面と同じ言葉）
  //   - CEIL_NAME：能力の素質の天井のランク（view.abilities[].ceilingRank）の名前（config.ceilings.label）
  //   - MAX_WORD：天井に着いた能力（atCeiling）の印（config.ceilings.maxLabel）。OVERFLOW_NAME：あふれの札（config.ceilings.overflowLabel）
  //   - SKILL_NAME：必殺技の欄と覚えた期の知らせの札（config.skillLabels.label）。LEARNED：覚えた技のあとに付ける字（learnedSuffix）
  const TERMS = Dopa.config;
  const STAGE_NAME = TERMS.outlook.stripLabels.stage;
  const BOOST_NAME = TERMS.outlook.stripLabels.boost;
  const CEIL_NAME = TERMS.ceilings.label;
  const MAX_WORD = TERMS.ceilings.maxLabel;
  const OVERFLOW_NAME = TERMS.ceilings.overflowLabel;
  const SKILL_NAME = TERMS.skillLabels.label;
  const LEARNED = TERMS.skillLabels.learnedSuffix;
  // 「自分でやめる」のふつうの言い方（構える前・構えたあと。T-209）。勇退になるときの言い方は config.career.endings の honorable の
  // label から作る（T-523）
  const QUIT_TEXTS = ['自分でやめる', '本当にやめる'];

  // 引退の形（config.career.endings の1つ。なければ null）
  function findEnding(config, key) {
    for (const e of (config.career && config.career.endings) || []) if (e && e.key === key) return e;
    return null;
  }

  // 倍率の書き方（1.54 → 「×1.54」。小数2桁まで。見せ方の丸めだけ）
  function times(rate) {
    return '×' + String(Number(Number(rate).toFixed(2)));
  }

  // 伸びの書き方（4.62 → 「+4.6」、0 → 「+0」。小数1桁まで。見せ方の丸めだけ）
  function growthText(growth) {
    return '+' + String(Number(Number(growth).toFixed(1)));
  }

  // あふれの量の書き方（T-609。reelStopped.overflow.amount は小数2桁）：小数1桁まで。1桁で 0 に見えるとき（0.04 など）だけ
  // 小数2桁で出す（「あふれ +0」と出さない。D-152 (1) の L5。量が 0 のときはエンジンが overflow を null にする）。見せ方の丸めだけ
  function overflowText(amount) {
    const one = Number(Number(amount).toFixed(1));
    return '+' + String(one > 0 ? one : Number(Number(amount).toFixed(2)));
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

  // 目標までの距離の書き方（T-513。docs/api.md 7節 E36 の view.goal。D-140 (1)：数で出すのは勝ち数・KO 勝ち数・順位・期の数・
  // 確率の目安だけで、評価の点数と基準は出さない）。値は view.goal のまま並べるだけで、画面で数え直さない（K5）。
  //   - steps（どれか1つを満たせば届く）：「あと2勝か2KO」（数は left、単位は config.outlook.stepUnits）。more が真なら「など」を添える
  //     （数で出していない条件〔評価〕でも届く・評価も要る。評価の言葉と数は出さない）
  //   - termsLeft（プロテストまで）：「あと6期」
  //   - chance（挑戦の声を待つ）：「25%」（期の終わりに挑戦の声がかかる確率の目安。見せ方の丸めだけ）
  //   - nextChoiceIn（王者）：「選択まで あと2期」
  // どれもなければ空（王座戦が決まっている・いちばん上の王座の王者で選択の目安がない、など）。
  // つなぎの字（「あと」「か」「など」「選択まで」）は画面が持つ（docs/api.md 7節「言葉」：つなぎの字と単位の付け方は画面が持ってよい）
  // 書き方は parts.goalLeft（T-514 で試合・昇格の画面と同じ書き方にするため、parts へ出した。決まりは同じ）
  function goalLeftText(goal, config) {
    return ui.parts.goalLeft(goal, config);
  }

  // その期のリールの結果（能力のキー → reelStopped）と伸びの内訳。内訳に添える行（T-223。docs/api.md 7節 E15）のために、
  // その期にドパゾーンの中だったか（zoneEnter か zoneContinue があるか）と、80以上の半減がかかったリールがあるか
  // （reelStopped のどれかの halved が真か）。どちらもイベントにある事実を見るだけ（計算しない）
  function spinOf(events) {
    const reels = {};
    let detail = null;
    let zone = false;
    let halved = false;
    const skills = [];
    for (const ev of events || []) {
      if (ev.type === 'reelStopped') {
        reels[ev.ability] = ev;
        if (ev.halved) halved = true;
      } else if (ev.type === 'growthDetail') detail = ev;
      else if (ev.type === 'zoneEnter' || ev.type === 'zoneContinue') zone = true;
      else if (ev.type === 'skillGained') skills.push(ev);
    }
    // skills（T-609）：その期の終わりに覚えた必殺技（skillGained。docs/api.md 7節 M6-7）。並びはイベントの順
    return { reels: reels, detail: detail, extras: { zone: zone, halved: halved }, skills: skills };
  }

  // 必殺技の欄に出す技（T-609。view.skills。覚えた順）。止まったリールのあいだ（stopped）は、その期の終わりに覚えた技
  // （skillGained）を伏せる：新しく覚えた技は出さず、「超」に上がった技は元の技（from。config.skills の label・line）で出す。
  // メンタルの技は試合の結果（連勝・KO 負けのあとの勝ち）で覚えるので、試合の決着より先に見せない（T-423 の帯と同じ考え）。
  // 写し替えだけで、覚えるかの判定はしない
  function skillsShown(view, config, gained, stopped) {
    const list = (view.skills || []).slice();
    if (!stopped || !gained.length) return list;
    const defs = {};
    for (const d of config.skills || []) defs[d.key] = d;
    const lines = {};
    for (const l of config.skillLines || []) lines[l.key] = l.label;
    const out = [];
    for (const sk of list) {
      const g = gained.filter((ev) => ev.skill === sk.key)[0];
      if (!g) out.push(sk);
      else if (g.from && defs[g.from]) {
        const d = defs[g.from];
        out.push({ key: d.key, label: d.label, line: d.line, lineLabel: lines[d.line] || '', note: d.note });
      }
    }
    return out;
  }

  function abilityOf(view, key) {
    for (const a of view.abilities || []) if (a.key === key) return a;
    return null;
  }

  function hasRank(config, gymKey) {
    for (const g of config.gyms || []) if (g.key === gymKey) return !!g.hasRank;
    return false;
  }

  // 帯の試合に関わる項目（T-423）：fightResult.beforeFight（E35）の career の7項目と progress の stage・nextGoal。
  // 止まったリールで beforeFight があるときだけ、view のこれらを beforeFight のものに替えて帯に渡す（ほかの項目は view のまま）
  const BAND_FIGHT_CAREER = ['record', 'ranked', 'ranking', 'title', 'titleLabel', 'defenses', 'streak'];
  const BAND_FIGHT_PROGRESS = ['stage', 'nextGoal'];

  // 帯に渡す値。before（fightResult.beforeFight）がなければ view そのもの。あれば、期の呼び方・年齢・級・ジム・序列・年齢の印・
  // 王座名の前の階級名（view.boxer・view.gym・view.career.classLabel）は view のまま、試合に関わる項目だけを before の値に替えた写し。
  // 値は写すだけで、画面で足し算・引き算をしない（K5・D-109）
  function bandValues(view, before) {
    if (!before) return view;
    const career = Object.assign({}, view.career);
    const progress = Object.assign({}, view.progress);
    const bc = before.career || {};
    const bp = before.progress || {};
    for (const k of BAND_FIGHT_CAREER) career[k] = bc[k];
    for (const k of BAND_FIGHT_PROGRESS) progress[k] = bp[k];
    // 試合前の帯の札（T-609。E47）：beforeFight（E35）の career.badge（回17b でエンジンが足した。D-153）を写すだけ
    // （試合の決着で札が先に替わって見えないように。T-423 と同じ考え）
    career.badge = bc.badge || null;
    return Object.assign({}, view, { career: career, progress: progress });
  }

  // 上の帯。values は view か、bandValues で試合に関わる項目を試合前の値に替えたもの（同じ形）。before が真なら
  // 目印 data-band-before を立てる（T-423。fight の T-422 と同じ名前・同じ意味）。帯を作る所はここだけ。
  // goal（T-513）：スピンの前は view.goal（4行目に目標と距離）、止まったリールのあいだは null（帯の値の次の目標の名前だけ）。
  // pinch（T-513）：view.danger.level が pinch（スピンの前だけ）なら、帯の縁を赤くする（目印 data-pinch）
  function band(values, config, before, goal, pinch) {
    const el = ui.parts.el;
    const label = ui.parts.label;
    const boxer = values.boxer || {};
    const career = values.career || {};
    const gym = values.gym || {};
    const progress = values.progress || {};

    const when = [el('span', { class: 'pr-term', 'data-term-label': '', 'data-nowrap': '', text: boxer.label || '' })];
    // 年齢。期の呼び方に同じ年齢が入っているとき（プロの「23歳 春」）は重ねて出さない（見せ方だけ）
    const age = boxer.age + '歳';
    if (String(boxer.label || '').indexOf(age) < 0) when.push(el('span', { class: 'pr-age', 'data-age': '', 'data-nowrap': '', text: age }));
    when.push(el('span', { class: 'pr-class', 'data-class': '', 'data-nowrap': '', text: career.classLabel || '' }));
    // 帯の札（T-609。E47 view.career.badge。レビュー 2-19）：王者は「王者」、ランカーは「ランカー」。級（classLabel）は変えずに、そのあとに添える
    if (career.badge && career.badge.label) {
      when.push(el('span', { class: 'pr-badge pr-badge-' + (career.badge.key || ''), 'data-badge': career.badge.key || '', 'data-nowrap': '', text: career.badge.label }));
    }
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

    // 4行目（T-513）：王座までの段階の札と、次の目標。スピンの前（goal があるとき）は view.goal の目標の言い方（label）と距離
    // （goalLeftText）。止まったリールのあいだ（goal が null）は、帯の値の progress.nextGoal の名前だけ（試合前の値。T-423。
    // 距離は決着が分かるので出さない）。行は増やさない：幅が足りなければ、描いたあとに測って名札（次の目標・王座まで）、
    // 距離の順に省く（fitGoalRow）
    const goalText = goal ? goal.label || '—' : progress.nextGoal || '—';
    const goalAttrs = { class: 'pr-goal', 'data-next-goal': '', 'data-nowrap': '', text: goalText };
    if (goal) goalAttrs['data-goal'] = goal.key || '';
    const row4Parts = [
      label(STAGE_NAME, { class: 'pr-band-name pr-stage-name', 'data-nowrap': '' }),
      el('span', { class: 'pr-distance', 'data-distance': '', 'data-nowrap': '', text: progress.stage || '' }),
      label('次の目標', { class: 'pr-band-name pr-goal-name', 'data-nowrap': '' }),
      el('span', goalAttrs),
    ];
    // 再起戦のあいだ（goal.comeback。T-611。E47）は、距離のあとに札「再起戦 あと1勝」（parts.comebackText）。挑戦の声を待つ目標
    // （goal.chance）の%は、再起戦のあいだは抽選がない（0）ので出さず、札だけにする
    const comeback = goal && goal.comeback ? ui.parts.comebackText(goal, config) : '';
    const left = goal && !(comeback && typeof goal.chance === 'number') ? goalLeftText(goal, config) : '';
    if (left) row4Parts.push(el('span', { class: 'pr-goal-left', 'data-goal-left': '', 'data-nowrap': '', text: left }));
    if (comeback) row4Parts.push(el('span', { class: 'pr-comeback', 'data-goal-comeback': String(goal.comeback.left), 'data-nowrap': '', text: comeback }));
    const row4 = el('div', { class: 'pr-band-row pr-progress', 'data-goal-row': '' }, row4Parts);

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
    if (before) attrs['data-band-before'] = '';
    if (pinch) {
      attrs.class += ' pr-band-pinch';
      attrs['data-pinch'] = '';
    }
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
  //     スピンの前は、前もって決まっている view.condition.noFight（E4。埋もれ 'buried' は次の試合の場所の予告が言うので出さない。T-611）。
  //     スピンの前に出ている結果は前の期のものなので、
  //     前の期の試合なしは「今期」と言わない（出さない）
  //   - 当たり年（T-210。T-223）：出稽古ジムの抽選（gymLottery）の短い言い方（tag。大当たり・ふつう・外れ）と練習の倍率、
  //     そのあとに抽選の中身の文（label）。幅が足りなければ、文だけが次の行に回る（どれも折れない）。
  //     リールに出ている結果と同じ期の抽選
  function notices(view, config, events, stopped, spin) {
    const el = ui.parts.el;
    const label = ui.parts.label;
    const items = [];
    // ピンチ（T-513）：スピンの前だけ、知らせの先頭に1行
    const danger = stopped ? null : dangerLine(view, config);
    if (danger) items.push(danger);
    // 必殺技を覚えた（T-609）：スピンの前だけ（止まったリールのあいだは試合の決着が分かるので出さない）。省かない
    const learned = stopped ? null : skillNotice(spin.skills, config);
    if (learned) items.push(learned);
    const lottery = eventOf(events, 'gymLottery');
    if (lottery) {
      const tone = lottery.training > 1 ? ' pr-lottery-up' : lottery.training < 1 ? ' pr-lottery-down' : '';
      items.push(
        el('div', { class: 'pr-notice pr-notice-lottery' + tone, 'data-notice': 'lottery', 'data-lottery': lottery.key || '' }, [
          el('span', { class: 'pr-notice-tag pr-lottery-tag', 'data-lottery-tag': '', 'data-nowrap': '', text: lottery.tag || '' }),
          el('span', { class: 'pr-notice-pair', 'data-nowrap': '' }, [
            label(BOOST_NAME, { class: 'pr-notice-text', 'data-nowrap': '' }),
            el('span', { class: 'pr-notice-rate', 'data-lottery-rate': '', 'data-nowrap': '', text: times(lottery.training) }),
          ]),
          el('span', { class: 'pr-lottery-text', 'data-lottery-label': '', 'data-nowrap': '', text: lottery.label || '' }),
        ])
      );
    }
    const fight = eventOf(events, 'fightResult');
    const noFight = stopped ? (fight && fight.result === 'noFight' ? fight.reason || '' : null) : (view.condition && view.condition.noFight) || null;
    // スピンの前の埋もれ（T-611）は、次の試合の場所の予告（nextFightEl）が言うので、ここには出さない
    if (noFight !== null && !(!stopped && noFight === 'buried')) {
      // 理由の言い方は、理由のキーで config.career.noFightLabels を引く（docs/api.md 7節 E16。怪我は重さの言い方だけ。D-053）
      const noFightLabels = (config.career && config.career.noFightLabels) || {};
      items.push(
        el('div', { class: 'pr-notice pr-notice-nofight', 'data-notice': 'nofight', 'data-reason': noFight }, [
          el('span', { class: 'pr-notice-tag pr-nofight-tag', 'data-nowrap': '', text: '今期は' + NONE_WORDS.none }),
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
          label('今期の' + BOOST_NAME, { class: 'pr-notice-text', 'data-nowrap': '' }),
          el('span', { class: 'pr-notice-rate', 'data-injury-rate': '', 'data-nowrap': '', text: times(injury.trainingRate) }),
        ])
      );
    }
    // あふれ（T-609）：止まったリールのあいだだけ
    const overflow = stopped ? overflowNotice(view, config, spin) : null;
    if (overflow) items.push(overflow);
    return el('div', { class: 'pr-notices', 'data-notices': '' }, items);
  }

  // あふれの知らせ（T-609。企画書3節。docs/api.md 7節 M6-2）：その期の reelStopped のうち overflow（{ to, amount }）のあるもの。
  // 「あふれ +N → 〇〇」（〇〇は行き先の能力の名前。view.abilities の label）。あふれが2つ以上の期は、どのリールのあふれかが
  // 分かるように元の能力の名前を前に添える（「スピード +1.1 → パンチ力」）。量は足さない（K5）。幅が足りなければ次の行に回る。
  // 目印：data-notice="overflow"・data-overflow（元の能力のキー）・data-overflow-to・data-overflow-amount
  function overflowNotice(view, config, spin) {
    const el = ui.parts.el;
    const list = [];
    for (const keys of config.reelRows || []) {
      for (const key of keys) {
        const ev = spin.reels[key];
        if (ev && ev.overflow && ev.overflow.to) list.push(ev);
      }
    }
    if (!list.length) return null;
    const nameOf = (key) => (abilityOf(view, key) || {}).label || key;
    const many = list.length > 1;
    const chips = list.map((ev) => {
      const parts = [];
      if (many) parts.push(el('span', { class: 'pr-overflow-from', 'data-nowrap': '', text: nameOf(ev.ability) }));
      parts.push(el('span', { class: 'pr-overflow-amount', 'data-nowrap': '', text: overflowText(ev.overflow.amount) }));
      parts.push(el('span', { class: 'pr-overflow-arrow', 'aria-hidden': 'true', text: '→' }));
      parts.push(el('span', { class: 'pr-overflow-to', 'data-nowrap': '', text: nameOf(ev.overflow.to) }));
      return el('span', { class: 'pr-overflow', 'data-overflow': ev.ability, 'data-overflow-to': ev.overflow.to, 'data-overflow-amount': String(ev.overflow.amount), 'data-nowrap': '' }, parts);
    });
    return el('div', { class: 'pr-notice pr-notice-overflow', 'data-notice': 'overflow' }, [
      el('span', { class: 'pr-notice-tag pr-overflow-tag', 'data-nowrap': '', text: OVERFLOW_NAME }),
    ].concat(chips));
  }

  // 必殺技を覚えた知らせ（T-609。その期の skillGained。docs/api.md 7節 M6-7。止まる画面を足さない）：札「必殺技」と、
  // 新しく覚えた技は「〇〇を覚えた」、「超」に上がった技は「元の技 → 〇〇」。言葉は skillGained の label と、元の技の
  // config.skills の label。系統（line）で色を分ける。目印：data-notice="skill"・data-skill-gained（技のキー）・data-skill-from・data-skill-line
  function skillNotice(gained, config) {
    if (!gained || !gained.length) return null;
    const el = ui.parts.el;
    const defs = {};
    for (const d of config.skills || []) defs[d.key] = d;
    const chips = gained.map((ev) => {
      const attrs = { class: 'pr-learned pr-line-' + (ev.line || ''), 'data-skill-gained': ev.skill || '', 'data-skill-line': ev.line || '', 'data-nowrap': '' };
      const parts = [];
      if (ev.from) {
        attrs['data-skill-from'] = ev.from;
        parts.push(el('span', { class: 'pr-learned-from', 'data-nowrap': '', text: (defs[ev.from] || {}).label || '' }));
        parts.push(el('span', { class: 'pr-overflow-arrow', 'aria-hidden': 'true', text: '→' }));
        parts.push(el('span', { class: 'pr-learned-name', 'data-nowrap': '', text: ev.label || '' }));
      } else {
        parts.push(el('span', { class: 'pr-learned-name', 'data-nowrap': '', text: ev.label || '' }));
        parts.push(el('span', { class: 'pr-learned-tail', 'data-nowrap': '', text: LEARNED }));
      }
      return el('span', attrs, parts);
    });
    return el('div', { class: 'pr-notice pr-notice-skill', 'data-notice': 'skill' }, [
      el('span', { class: 'pr-notice-tag pr-skill-tag', 'data-nowrap': '', text: SKILL_NAME }),
    ].concat(chips));
  }

  // 必殺技の欄（T-609。企画書17節「下に能力一覧（伸びしろと MAX、必殺技）」）：札「必殺技」と、持っている技（skillsShown）を覚えた順に
  // 系統（line）の色の小札で。技がなければ出さない。その期に覚えた技（スピンの前）は小札を目立たせる（data-skill-new）。
  // 1行（折らない）。幅が足りなければ札「必殺技」を省く（fitRows）。高さが足りなければ欄ごと省く（fitToScreen の skills。省く順は
  // まとめのあと・warn の1行の前）。高さ 700 以上は小札に系統の言葉を添える（skillLines の label）。
  // 目印：data-skills・data-skill（技のキー）・data-skill-line
  function skillsField(list, newKeys) {
    if (!list.length) return null;
    const el = ui.parts.el;
    const chips = list.map((sk) => {
      const attrs = { class: 'pr-skill pr-line-' + (sk.line || ''), 'data-skill': sk.key, 'data-skill-line': sk.line || '', 'data-nowrap': '' };
      if (newKeys.indexOf(sk.key) >= 0) attrs['data-skill-new'] = '';
      return el('span', attrs, [
        el('span', { class: 'pr-skill-line', 'data-nowrap': '', text: sk.lineLabel || '' }),
        el('span', { class: 'pr-skill-name', 'data-nowrap': '', text: sk.label || '' }),
      ]);
    });
    return el('section', { class: 'pr-skills', 'data-skills': '' }, [
      el('span', { class: 'pr-skills-name', 'data-nowrap': '', text: SKILL_NAME }),
      el('span', { class: 'pr-skill-list' }, chips),
    ]);
  }

  // ---- T-513：ピンチ・道のり・次の試合・前の期のまとめ（docs/api.md 7節 E36〜E40。D-138・D-139・D-140）----
  // どれもスピンの前だけ描く（止まったリールのあいだは、その期の決着が分かるので出さない。D-109 と同じ考え。完了条件6）。
  // 値と言葉は view と config.outlook のまま（画面で条件・確率・合計を計算し直さない。K5）。

  // ピンチの1行（view.danger）：items のいちばん重いもの（先頭。エンジンが pinch を先に、同じ段は決まった順に並べる）の label。
  // pinch はピンチの札（config.outlook.pinchLabel）と赤の1行（省かない）。warn は控えめの1行（入らなければ省く。fitToScreen）。
  // 「怪我をしやすい状態」（injuryRisk。重さの言い方・傷病名・部位は出さない）は札の形で出し、いちばん重いものがほかの項目のときは
  // 行の右に札を添える（幅が足りなければ札を省く。fitRows）。目印：data-notice="danger"・data-danger-item・data-danger-level・
  // data-danger-label・data-injury-risk（添えた札）
  function dangerLine(view, config) {
    const el = ui.parts.el;
    const d = view.danger;
    if (!d || d.level === 'none' || !d.items || !d.items.length) return null;
    const top = d.items[0];
    const outlook = config.outlook || {};
    const parts = [];
    if (top.level === 'pinch') parts.push(el('span', { class: 'pr-notice-tag pr-pinch-tag', 'data-pinch-tag': '', 'data-nowrap': '', text: outlook.pinchLabel || '' }));
    if (top.key === 'injuryRisk') {
      parts.push(el('span', { class: 'pr-risk-chip', 'data-danger-label': '', 'data-nowrap': '', text: top.label || '' }));
    } else {
      // 言葉は長いもの（「王座のないまま26歳になると引退勧告 あと1期」）があり、幅320では札と並べて1行に入らない。
      // 省かない1行なので、語のまとまりのあいだで折れる文（parts.phrases）にする（T-513 の差し戻し。横にはみ出さない）。
      // 数の前では折らない（「あと｜1期」にしない。joinNumbers）
      parts.push(ui.parts.phrases(top.label || '', { class: 'pr-danger-label', 'data-danger-label': '' }, { joinNumbers: true }));
      const risk = d.items.filter((x) => x.key === 'injuryRisk')[0];
      if (risk) parts.push(el('span', { class: 'pr-risk-chip pr-risk-extra', 'data-injury-risk': '', 'data-nowrap': '', text: risk.label || '' }));
    }
    return el('div', { class: 'pr-notice pr-danger pr-danger-' + top.level, 'data-notice': 'danger', 'data-danger-item': top.key, 'data-danger-level': top.level }, parts);
  }

  // 道のり（view.goal.ladder）：段を左から並べ、済み・いま・次・先を見た目で分ける（data-state。いまの段がいちばん目立つ）。
  // 高さ 640 以上だけ（fitToScreen が決める。入りきらなければ最初に省く）。幅が足りなければ、済みの段の名前を省いて棒だけにする（fitRows）。
  // 目印：data-ladder・data-ladder-step（段のキー）・data-state
  function ladder(goal) {
    const el = ui.parts.el;
    const steps = (goal && goal.ladder) || [];
    if (!steps.length) return null;
    return el(
      'div',
      { class: 'pr-ladder', 'data-ladder': '' },
      steps.map((s) =>
        el('div', { class: 'pr-step pr-step-' + s.state, 'data-ladder-step': s.key, 'data-state': s.state }, [
          el('span', { class: 'pr-step-bar', 'aria-hidden': 'true' }),
          el('span', { class: 'pr-step-name', 'data-nowrap': '', text: s.label || '' }),
        ])
      )
    );
  }

  // 次の試合（view.nextFight）：種類とラウンドと懸かるもの（stakes の label）。大一番（big）は金の帯で「大一番」の札
  // （config.outlook.bigLabel）を付け、省かない。ふつうの試合は入りきらなければ省く（fitToScreen）。
  // 「負けると引退勧告のおそれ」（adviceRisk）は赤い字（負けられない一戦）。幅が足りなければ、ラウンド、後ろの懸かるものの順に省く（fitRows）。
  // 目印：data-next-fight（試合の種類のキー）・data-big・data-next-fight-label・data-next-fight-rounds・data-stake
  // 【T-611】小さい対戦カード（view.nextFight.card。プロだけ。docs/api.md 7節 E43。企画書8節「試合の前の対戦カード」）：1行目
  //   （.pr-next-row：札・試合名・ラウンド・懸かるもの）の下に parts.matchCard（相手の側だけ＋自分の戦力 ownPower。自分の名前は帯にある）。
  //   形は2つ（.pr-next の data-mc-form。fitToScreen が高さで決める）：card（高さ 600 以上。「VS 相手の名前 スタイル」の行と
  //   「戦力 自分 ［下馬評］ 相手 戦力」の行。解説の一言は入りきれば3行目〔省く順の最初 comment〕）と line（高さ 600 未満。
  //   「VS 名前 スタイル ［下馬評］ 戦力」の1行。幅が足りなければスタイル、相手の戦力の名札の順に省く〔fitRows〕）。
  //   値は view のまま並べる（戦力・下馬評を計算し直さない。K5）。大一番の金の帯の中では白い地の小箱に置く
  // 【T-611】埋もれで試合なしの予告（view.condition.noFight が 'buried'。前の期の終わりに決まる。M6-6）：次の試合の場所に
  //   「次の試合 試合なし（序列が埋もれ）」の行（data-next-fight="none"・data-nofight-next。省かない）。知らせの「今期は試合なし」は
  //   同じことを2回言わないので、スピンの前の埋もれでは出さない（notices）
  const MC_LINE_BELOW = 600;
  const NONE_WORDS = TERMS.career.noFightNextLabels;
  function nextFightEl(view, config) {
    const el = ui.parts.el;
    const label = ui.parts.label;
    const nf = view.nextFight;
    const reason = view.condition && view.condition.noFight;
    if (!nf && reason === 'buried') {
      return el('div', { class: 'pr-next pr-next-none', 'data-next-fight': 'none', 'data-nofight-next': reason }, [
        el('div', { class: 'pr-next-row' }, [
          label('次の試合', { class: 'pr-next-tag', 'data-nowrap': '' }),
          el('span', { class: 'pr-next-label', 'data-next-fight-label': '', 'data-nowrap': '', text: NONE_WORDS.none }),
          el('span', { class: 'pr-next-reason', 'data-nofight-reason': '', 'data-nowrap': '', text: '（' + NONE_WORDS.buried + '）' }),
        ]),
      ]);
    }
    if (!nf) return null;
    const outlook = config.outlook || {};
    const head = nf.big
      ? el('span', { class: 'pr-next-tag pr-big-tag', 'data-big-tag': '', 'data-nowrap': '', text: outlook.bigLabel || '' })
      : label('次の試合', { class: 'pr-next-tag', 'data-nowrap': '' });
    const parts = [head, el('span', { class: 'pr-next-label', 'data-next-fight-label': '', 'data-nowrap': '', text: nf.label || '' })];
    if (typeof nf.rounds === 'number') parts.push(el('span', { class: 'pr-next-rounds', 'data-next-fight-rounds': String(nf.rounds), 'data-nowrap': '', text: nf.rounds + 'R' }));
    const stakes = (nf.stakes || []).map((s) => el('span', { class: 'pr-stake pr-stake-' + s.key, 'data-stake': s.key, 'data-nowrap': '', text: s.label || '' }));
    if (stakes.length) parts.push(el('span', { class: 'pr-stakes' }, stakes));
    const attrs = { class: 'pr-next' + (nf.big ? ' pr-next-big' : ''), 'data-next-fight': nf.kind || '' };
    if (nf.big) attrs['data-big'] = '';
    const children = [el('div', { class: 'pr-next-row' }, parts)];
    if (nf.card) {
      const opp = nf.opponent || {};
      children.push(ui.parts.matchCard(nf.card, { opponent: { name: opp.name, styleLabel: opp.styleLabel }, ownPower: true, bars: false, class: 'pr-mc' }));
      attrs['data-mc-form'] = 'card';
    }
    return el('div', attrs, children);
  }

  // 差の書き方（まとめの総合の差。+4・−1・±0）
  function signed(n) {
    if (n > 0) return '+' + n;
    if (n < 0) return '−' + Math.abs(n);
    return '±0';
  }

  // 前の期のまとめ（view.recap）：見出し（recap.label）、総合の前後と差、いちばん伸びた能力（top）、試合の結果、順位の動き、出来事の札。
  // 形は2つ（data-recap-form）：card（高さ 640 以上。全部）と line（それより低い画面。見出し・総合・試合の結果・順位の1行）。
  // 入りきらなければ card → line → 出さない、の順に省く（fitToScreen）。line で幅が足りなければ、順位・試合の結果の順に省く（fitRows）。
  // 順位の動きは、前後が同じとき（動いていない）と、王座の出来事のある期（王者の順位は画面に出さない内部の値。T-512 の報告）は出さない。
  // 怪我の出来事は重さの言い方だけ（エンジンの label のまま）。目印：data-recap・data-recap-form・data-recap-title・data-recap-total
  // （data-before・data-after・data-delta）・data-recap-top・data-recap-fight（data-outcome）・data-recap-rank・data-recap-event
  function recapEl(view, config) {
    const el = ui.parts.el;
    const label = ui.parts.label;
    const r = view.recap;
    if (!r) return null;
    const total = r.total || {};
    const rankingStages = (config.career && config.career.ranking) || {};
    const posText = (pos) => (pos > 0 ? pos + '位' : rankingStages.unrankedLabel || '');
    const head = el('div', { class: 'pr-recap-head' }, [
      el('span', { class: 'pr-recap-title', 'data-recap-title': '', 'data-nowrap': '', text: r.label || '' }),
      el('span', { class: 'pr-recap-total', 'data-recap-total': '', 'data-before': String(total.before), 'data-after': String(total.after), 'data-delta': String(total.delta), 'data-nowrap': '' }, [
        label('総合', { class: 'pr-recap-name', 'data-nowrap': '' }),
        el('span', { class: 'pr-recap-values', 'data-nowrap': '', text: total.before + '→' + total.after }),
        el('span', { class: 'pr-recap-delta' + (total.delta > 0 ? ' pr-up' : total.delta < 0 ? ' pr-down' : ''), 'data-nowrap': '', text: signed(total.delta) }),
      ]),
    ]);
    const body = [];
    if (r.fight) {
      body.push(
        el('span', { class: 'pr-recap-fight pr-outcome-' + (r.fight.outcome || ''), 'data-recap-fight': r.fight.result || '', 'data-outcome': r.fight.outcome || '', 'data-nowrap': '' }, [
          el('span', { class: 'pr-recap-fight-kind', 'data-nowrap': '', text: r.fight.label || '' }),
          el('span', { class: 'pr-recap-result', 'data-nowrap': '', text: r.fight.resultLabel || '' }),
        ])
      );
    }
    const events = r.events || [];
    const titleEvent = events.some((ev) => /^title/.test(ev.key || ''));
    if (r.rank && r.rank.before !== r.rank.after && !titleEvent) {
      body.push(el('span', { class: 'pr-recap-rank', 'data-recap-rank': '', 'data-before': String(r.rank.before), 'data-after': String(r.rank.after), 'data-nowrap': '', text: posText(r.rank.before) + '→' + posText(r.rank.after) }));
    }
    const tops = (r.top || []).map((t) =>
      el('span', { class: 'pr-recap-top', 'data-recap-top': t.key, 'data-nowrap': '' }, [
        el('span', { class: 'pr-recap-top-name', 'data-nowrap': '', text: t.label || '' }),
        el('span', { class: 'pr-recap-top-delta pr-up', 'data-nowrap': '', text: signed(t.delta) }),
      ])
    );
    const chips = events.map((ev) => el('span', { class: 'pr-recap-event pr-recap-event-' + ev.key, 'data-recap-event': ev.key, 'data-nowrap': '', text: ev.label || '' }));
    const rows = [head];
    if (body.length) rows.push(el('div', { class: 'pr-recap-row pr-recap-main' }, body));
    if (tops.length) rows.push(el('div', { class: 'pr-recap-row pr-recap-tops' }, tops));
    if (chips.length) rows.push(el('div', { class: 'pr-recap-row pr-recap-events' }, chips));
    return el('section', { class: 'pr-recap', 'data-recap': '', 'data-recap-form': 'card' }, rows);
  }

  // スピンの上の欄（T-513。.pr-outlook。data-outlook）：道のり・次の試合・前の期のまとめ。スピンの前だけ。どれもなければ null
  function outlook(view, config) {
    const el = ui.parts.el;
    const parts = [ladder(view.goal), nextFightEl(view, config), recapEl(view, config)].filter(Boolean);
    return parts.length ? el('div', { class: 'pr-outlook', 'data-outlook': '' }, parts) : null;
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

  // 指標名の折れ（T-406。持ち越しの2）：指標名（config.reelMetrics の label と「自主練」）を語のまとまりの箱（.pr-metric-phrase。
  // 箱の中では折れない）に分け、箱と箱のあいだでだけ折れるようにする（「スパーの被弾/率」の1字残り、幅320の「サンドバッ/グ衝撃値」、
  // word-break: auto-phrase の効かない WebKit の「パン/チ数」「有効/打率」を防ぐ）。言葉の表は持たず、字の種類（漢字・カタカナ・
  // ひらがな・数字）の切れ目だけで分ける：
  //   - ひらがな（「の」「が」、送りがな）と記号は前の箱に付ける（「スパーの」「疲労が」）
  //   - 数字は次の字と同じ箱にする（「10秒間の」）
  //   - 1字だけの漢字は、前がカタカナか漢字なら前の箱に付ける（「パンチ数」の「数」を1字で残さない）
  //   - 漢字1字と送りがなの箱のあとの漢字は、同じ箱に付ける（「打ち込み」）
  //   - それ以外の字の種類の切れ目で箱を分ける（「サンドバッグ｜衝撃値」「スパーの｜被弾率」「疲労が｜抜けるまで」）
  // 箱が1行の幅より長いときだけ、箱の中で折れる（.pr-metric-phrase の max-width）。見せ方だけで、ゲームのルールは持たない
  function charKind(ch, prev) {
    if (ch === 'ー' || ch === '々') return prev || 'kanji';
    if (/\p{Script=Han}/u.test(ch)) return 'kanji';
    if (/\p{Script=Katakana}/u.test(ch)) return 'kata';
    if (/\p{Script=Hiragana}/u.test(ch)) return 'hira';
    if (/[0-9０-９A-Za-zＡ-Ｚａ-ｚ]/.test(ch)) return 'alnum';
    return 'other';
  }

  function metricPhrases(text) {
    const runs = [];
    let prev = null;
    for (const ch of Array.from(String(text || ''))) {
      const kind = charKind(ch, prev);
      if (runs.length && runs[runs.length - 1].kind === kind) runs[runs.length - 1].text += ch;
      else runs.push({ kind: kind, text: ch });
      prev = kind;
    }
    const units = [];
    let glue = false;
    for (const run of runs) {
      const last = units[units.length - 1];
      let join = false;
      if (last) {
        const lastRun = last.runs[last.runs.length - 1];
        if (glue || run.kind === 'hira' || run.kind === 'other') join = true;
        else if (run.kind === 'kanji' && Array.from(run.text).length === 1 && (lastRun.kind === 'kata' || lastRun.kind === 'kanji')) join = true;
        else if (run.kind === 'kanji' && last.runs.length === 2 && last.runs[0].kind === 'kanji' && Array.from(last.runs[0].text).length === 1 && lastRun.kind === 'hira') join = true;
      }
      if (join) {
        last.text += run.text;
        last.runs.push(run);
      } else units.push({ text: run.text, runs: [run] });
      glue = run.kind === 'alnum';
    }
    return units.map((u) => u.text);
  }

  // 指標名の欄（.pr-metric-label。data-metric-label）。中に語のまとまりの箱（data-phrase）を並べ、箱と箱のあいだに
  // 折れてよい所の印 <wbr> を置く（どのブラウザでも箱のあいだで折れるように。textContent は指標名のまま）
  function metricLabel(text) {
    const el = ui.parts.el;
    const words = [];
    metricPhrases(text).forEach((part, i) => {
      if (i) words.push(el('wbr'));
      words.push(el('span', { class: 'pr-metric-phrase', 'data-phrase': '', text: part }));
    });
    return el('span', { class: 'pr-metric-label', 'data-metric-label': '' }, [el('span', { class: 'pr-metric-words' }, words)]);
  }

  // リールの絵柄（T-406。企画書2節「リールの絵柄は、役の格がひと目でわかる絵にする（格が上がるほどグローブの数や光、炎が増える）」、
  // 18節「絵柄は CSS と SVG」）。止まったリールの窓の奥（文字の下）に敷く飾り。読み上げない。
  // 部品は役の格によらず同じものを全部置き、どれを見せるか・色・大きさは CSS が役の格のキー（.pr-reel の data-tier）だけで決める
  // （画面に格の表を持たない。src/styles/practice.css の「リールの絵柄」）。部品の目印：
  //   data-reel-art（絵の入れ物。光の筋は入れ物の背景）・data-art-part="gloves-left" | "gloves-right"（左右のグローブの列。
  //   下から data-art-glove="1"〜"3"）・"flames"（下の縁の炎）・"stars"（上の左右の角の星）
  // HTML の解析に任せて SVG の名前空間に入れる（名前空間の URL を成果物に書かない。tools/check.mjs。screen-title.js のリングと同じ）。
  // グローブは 16×18 の枠の中の、こぶし（上）・親指（左）・手首の帯（下）
  const GLOVE_SHAPE =
    '<path class="pr-art-mitt" d="M3 8C3 3.6 5.4 1 8.6 1C12 1 14 3.4 14 7V10.6C14 12 13 13 11.6 13H5.4C4 13 3 12 3 10.6Z"/>' +
    '<path class="pr-art-thumb" d="M4.4 7.4C2.4 6.9 1 8.1 1 9.7C1 11.3 2.3 12.3 4 12.1Z"/>' +
    '<path class="pr-art-knuckle" d="M6 5.2C7.8 4.3 10.4 4.4 12 5.6"/>' +
    '<path class="pr-art-cuff" d="M4.5 13H12.5V16.3C12.5 16.7 12.2 17 11.8 17H5.2C4.8 17 4.5 16.7 4.5 16.3Z"/>' +
    '<path class="pr-art-band" d="M4.5 15H12.5"/>';
  const GLOVE_COLUMN = [1, 2, 3].map((n) => '<g class="pr-art-glove" data-art-glove="' + n + '" transform="translate(0 ' + (3 - n) * 20 + ')">' + GLOVE_SHAPE + '</g>').join('');
  const SVG_ATTRS = ' aria-hidden="true" focusable="false"';
  const STAR = '<svg class="pr-art-star" viewBox="0 0 10 10"' + SVG_ATTRS + '><path d="M5 0L6.2 3.8L10 5L6.2 6.2L5 10L3.8 6.2L0 5L3.8 3.8Z"/></svg>';
  const ART_HTML =
    '<span class="pr-reel-art" data-reel-art="" aria-hidden="true">' +
    '<svg class="pr-art-flames" data-art-part="flames" viewBox="0 0 40 12" preserveAspectRatio="none"' + SVG_ATTRS + '>' +
    '<path class="pr-art-flame-outer" d="M0 12V7C2 8 3 5.5 3 3.5C5 5.5 6 6.5 7 4.5C8 2.5 7 1 8 0C10 3 12 4 12 7C13 6 14 5 14 3C16 5 17 7 18 6C19 5 19 3 20 1.5C22 4 23 6 23 8C24 7 26 6 26 3C28 5 29 7 30 6C31 5 32 3 32 0.5C34 4 35 6 35 8C36 7 37 6 38 4C39 6 40 7 40 7.5V12Z"/>' +
    '<path class="pr-art-flame-inner" d="M0 12V10C2 10 4 8.5 4.5 7C6 8.5 7 9 8.5 6C10 8 11 9 12.5 9C14 9 15 7.5 16 6C17.5 8 19 9 20.5 6.5C22 8.5 23.5 9.5 25 9C26.5 8.5 27 7 28 6C29.5 8.5 31 9 32.5 7C34 9 36 9.5 37 8C38 9 39 10 40 10V12Z"/>' +
    '</svg>' +
    '<span class="pr-art-stars" data-art-part="stars">' + STAR + STAR + '</span>' +
    '<svg class="pr-art-gloves pr-art-left" data-art-part="gloves-left" viewBox="0 0 16 58"' + SVG_ATTRS + '>' + GLOVE_COLUMN + '</svg>' +
    '<svg class="pr-art-gloves pr-art-right" data-art-part="gloves-right" viewBox="0 0 16 58"' + SVG_ATTRS + '>' + GLOVE_COLUMN + '</svg>' +
    '</span>';

  function reelArt() {
    const holder = global.document.createElement('div');
    holder.innerHTML = ART_HTML;
    return holder.firstChild;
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
      if (stopped.atCeiling) attrs['data-at-ceiling'] = '';
      // 天井に着いていたリール（atCeiling。T-609）は伸びの欄を「MAX」にする（伸びは 0。あふれは知らせの行）。目印 data-max
      const growth = [
        stopped.atCeiling
          ? el('span', { class: 'pr-growth-value pr-growth-max', 'data-growth': '', 'data-max': '', text: MAX_WORD })
          : el('span', { class: 'pr-growth-value', 'data-growth': '', text: growthText(stopped.growth) }),
      ];
      if (m.mark) growth.push(el('span', { class: 'pr-mark', 'data-mark': '', text: m.mark }));
      // 計測のない期（埋もれ・試合のない期。metric.text が null。T-210）は、計測の数字の代わりに役の格の名前
      // （metric.tierLabel）を出す。指標名の欄には metric.label（「自主練」）が入る（企画書 V6）
      const noMetric = m.text === null || m.text === undefined;
      if (noMetric) attrs['data-no-metric'] = '';
      windowEl = el('div', { class: 'pr-reel-window' }, [
        reelArt(),
        metricLabel(m.label || ''),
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
      el('span', { class: 'pr-boost-name', 'data-label': '', 'data-nowrap': '', text: BOOST_NAME }),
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

  // 値の棒の長さ（0〜1。値を能力の上限 config.abilityCap で割るだけ。見せ方の割合で、ゲームのルールは持たない）
  function barFill(value, config) {
    const cap = Number(config.abilityCap) || 100;
    return String(Math.max(0, Math.min(1, Number(value) / cap)));
  }

  // 能力一覧
  // T-609（企画書3節「素質の天井」。docs/api.md 7節 M6-2 の E41）：行に伸びしろ（ceilingRank。天井のランクの字。数は出さない）の小札
  // （data-ceil）。天井に着いた能力（atCeiling）は、ランクと伸びしろの2つの欄にまたがる「MAX」の札（data-max。行に data-at-ceiling）。
  // 下がった能力（DOWN）は、伸びしろと差の2つの欄にまたがる「DOWN」（劣化している能力の伸びしろは出さない。行に data-ab-down）。
  // 伸びしろの見出し（data-ceil-head）は、いちばん後ろの能力のあとの1つ（2列では右の列の空いた4段目に入り、高さを足さない。幅320の
  // 1列では8段目で、入りきらなければ出さない。fitToScreen の ceil-head）。高さ 700 以上で入りきるときは、行の2段目（値の棒の右）に
  // 「伸びしろ」の字と小札を出す（見出しは出さない。入りきらなければ1段の形に戻す。fitToScreen の ab-compact）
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
        const row = { class: 'pr-ab', 'data-ability': key };
        if (ab.delta < 0) {
          attrs['data-down'] = '';
          attrs['aria-label'] = 'DOWN ' + deltaText(ab.delta);
          row['data-ab-down'] = '';
          down = true;
        }
        const max = !!ab.atCeiling && !(ab.delta < 0);
        if (max) row['data-at-ceiling'] = '';
        // 伸びしろ（天井のランク）の欄：天井なら MAX。高さ 700 以上で見せる「伸びしろ」の字は中に持ち、CSS が出し分ける
        const ceil = max
          ? el('span', { class: 'pr-ab-ceil pr-ab-max', 'data-ceil': ab.ceilingRank || '', 'data-max': '', 'data-nowrap': '' }, [
              el('span', { class: 'pr-ab-ceil-name', 'data-nowrap': '', text: CEIL_NAME }),
              el('span', { class: 'pr-ab-ceil-rank', 'data-nowrap': '', text: MAX_WORD }),
            ])
          : el('span', { class: 'pr-ab-ceil', 'data-ceil': ab.ceilingRank || '', 'data-nowrap': '' }, [
              el('span', { class: 'pr-ab-ceil-name', 'data-nowrap': '', text: CEIL_NAME }),
              el('span', { class: 'pr-ab-ceil-rank pr-rank-letter-' + (ab.ceilingRank || ''), 'data-nowrap': '', text: ab.ceilingRank || '' }),
            ]);
        items.push(
          el('div', row, [
            el('span', { class: 'pr-ab-name', 'data-label': '', 'data-nowrap': '', text: ab.label }),
            el('span', { class: 'pr-ab-value', 'data-value': '', 'data-nowrap': '', text: String(ab.value) }),
            el('span', { class: 'pr-ab-rank pr-rank-letter-' + ab.rank, 'data-rank-letter': '', 'data-nowrap': '', text: ab.rank }),
            ceil,
            el('span', attrs),
            // 値の棒（T-513。高さ 700 以上だけ見せる。読み上げない）：長さは値を config.abilityCap で割った割合（見せ方だけ）
            el('span', { class: 'pr-ab-bar', 'data-ab-bar': '', 'aria-hidden': 'true', style: '--ab-fill: ' + barFill(ab.value, config) }, [el('span', { class: 'pr-ab-fill' })]),
          ])
        );
      }
    }
    // 伸びしろの見出し：いちばん後ろの能力のあと（2列では右の列の空いた4段目。高さを足さない。幅320の1列では8段目）
    items.push(el('div', { class: 'pr-ab-head', 'data-ceil-head': '', 'aria-hidden': 'true' }, [el('span', { class: 'pr-ab-head-name', 'data-nowrap': '', text: CEIL_NAME })]));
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

    // 進行が描いた画面の演出。長さが 0（動きを減らす設定・setScale(0)）なら演出を出さずに false。
    // cue（省略可）は区切りごとに呼ぶ（T-403 の音）：ゾーンに入る光で cue('zone')、リールが1本止まるたびに cue('stop', そのリールのキー）。
    // hold（T-404・D-118）：長さに HOLD_RATE をかけるか（呼ぶ側が game.reelHold(data) で決める）
    function play(zoneFirst, done, cue, hold) {
      const say = (what, key) => {
        if (typeof cue === 'function') cue(what, key);
      };
      // 押しっぱなしで続けて回した期（draft.auto。T-404・D-118）は、演出の長さにも HOLD_RATE（かける場面は timing が決める）。
      // 押し始めで回した期は、指を押したままでも元の長さ
      const opts = { hold: hold === true };
      const zoneMs = zoneFirst ? ui.timing.wait('zone', opts) : 0;
      const reelsMs = ui.timing.wait('reels', opts);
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
      if (zoneMs > 0) {
        show('zone');
        say('zone');
      }
      if (reelsMs > 0) {
        if (zoneMs > 0) at(zoneMs, () => show('reels', 0));
        else show('reels', 0);
        let t = 0;
        keys.forEach((key, i) => {
          t += weights[i];
          at(zoneMs + t * beat, () => {
            show('reels', i + 1);
            say('stop', key);
          });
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
  // それでも越えていれば段2〜段4の詰め方（CSS の .pr-fit1〜.pr-fit4）を付ける。収まっている画面には何も付けない
  // （見た目は変わらない）。段3は T-513 の差し戻し2：帯の下の行・ピンチの1行・怪我の知らせ・帯の4行目・大一番の予告（どれも省かない）が
  // 重なると、幅320×568 で段2でも数px 越えた（見本 practice:crowded-pinch）。段4はそれより込んだときの備え
  // 表示領域の大きさが変わったら（端末の向きなど）測り直す。目印は data-fit（"1"〜"4"）
  //
  // T-513（D-139 (e)・完了条件2・5・9）：詰める前に、スピンの前の足した欄を高さで選び、入りきらなければ省く。
  //   - 道のり（data-ladder）は高さ 640 以上だけ。前の期のまとめ（data-recap）は高さ 640 以上で card、それより低い画面で line
  //   - 越えていれば、道のり → まとめの card を line に → まとめ → warn のピンチの1行 → ふつうの試合の予告、の順に省き
  //     （省いたものは data-omit に空白区切りで ladder・recap-card・recap・warn・fight）、それでも越えていれば段1〜段4で詰める。
  //     pinch の1行と大一番の予告は省かない
  //   - 1行の中身が行の幅を越えるもの（帯の4行目・次の試合・ピンチの1行・まとめの line・道のり）は、fitRows が行の中の
  //     添えものから省く（省いた要素に data-cut。CSS で見せない）
  //   - 添えものを省き切っても入らない言葉の組み合わせでは、横にはみ出さずに折り返す（T-513 の差し戻し：幅320で、ピンチの1行が
  //     札と並んで 344px になり横スクロールが出た）。帯の4行目・次の試合・まとめの line は、省き切ってもまだ幅を越えるときだけ
  //     data-wrap を付けて折り返す（CSS。入っている行は今までと同じ見た目）。ピンチの1行は言葉が語のまとまりのあいだで折れる文
  //     （parts.phrases）なので、幅を越えずに2行になる。そのときは「入らない」を、言葉が2行目に回ったか（wrapped）で見る
  const CUT = 'data-cut';
  const WRAP = 'data-wrap';
  const overX = (node) => !!node && node.scrollWidth > node.clientWidth + 0.5;
  // 語のまとまりの小箱のどれかが、ほかの小箱の下の端より下から始まっていれば、2行目に回っている
  const wrapped = (node) => {
    const words = node ? node.querySelectorAll('.phrase-word') : [];
    const rects = [];
    for (let i = 0; i < words.length; i++) {
      const r = words[i].getBoundingClientRect();
      if (r.width > 0 && r.height > 0) rects.push(r);
    }
    let bottom = Infinity;
    for (const r of rects) bottom = Math.min(bottom, r.bottom);
    return rects.some((r) => r.top >= bottom - 0.5);
  };
  // 省き切っても幅を越える行だけ折り返す（測る前に外す。折り返したままでは幅を越えたかが測れない）
  const wrapIfOver = (node) => {
    if (node && overX(node)) node.setAttribute(WRAP, '');
  };
  const shown = (node) => !!node && !node.hasAttribute(CUT);
  const cut = (node) => node && node.setAttribute(CUT, '');

  // 行の中を、幅に収まるまで後ろの添えものから省く（T-513）。省く順は行ごとに決まっている。行が収まっていれば何もしない
  function fitRows(wrap) {
    // 帯の1行目（T-609）：帯の札（王者・ランカー）があって幅を越えるときは、級（classLabel）を省く（札のほうが今の立場を言う）
    const when = wrap.querySelector('.pr-when');
    const cls = when && when.querySelector('[data-class]');
    if (cls) {
      cls.removeAttribute(CUT);
      if (when.querySelector('[data-badge]') && (overX(when) || overX(when.querySelector('.pr-when-main')))) cut(cls);
    }
    // 帯の4行目：名札「次の目標」→ 名札「ランキング」（T-609 で「王座まで」から）→ 目標の距離（完了条件9 の省く順の最後。段の札と目標の名前は残す）。
    // 段は data-goal-compact（1〜3）
    const row = wrap.querySelector('[data-goal-row]');
    if (row) {
      row.removeAttribute('data-goal-compact');
      row.removeAttribute(WRAP);
      // 再起戦の札（T-611）は距離のあと（いちばん最後）に省く
      const order = [row.querySelector('.pr-goal-name'), row.querySelector('.pr-stage-name'), row.querySelector('[data-goal-left]'), row.querySelector('[data-goal-comeback]')];
      order.forEach((n) => n && n.removeAttribute(CUT));
      for (let i = 0; i < order.length && overX(row); i++) {
        if (!order[i]) continue;
        cut(order[i]);
        row.setAttribute('data-goal-compact', String(i + 1));
      }
      wrapIfOver(row);
    }
    // 次の試合：ラウンド → 後ろの懸かるもの（1つは残す）
    // （T-611 から1行目 .pr-next-row を測る）。対戦カードの line の形（高さ 600 未満）は、1行目とカードを1行に並べ、
    // ラウンド → スタイル → 相手の戦力 → 懸かるもの（後ろから。1つは残す）→ 札「次の試合」（大一番の札は残す）→ VS と相手の名前、
    // の順に省く。試合の名前・1つ目の懸かるもの・下馬評は省かない（省き切っても幅を越えるときだけ2行に折り返す。data-wrap）
    const nf = wrap.querySelector('[data-next-fight]');
    const nfRow = nf && nf.querySelector('.pr-next-row');
    if (nfRow && shown(nf)) {
      const rounds = nfRow.querySelector('[data-next-fight-rounds]');
      const stakes = Array.prototype.slice.call(nfRow.querySelectorAll('[data-stake]'));
      const mc = nf.querySelector('[data-match-card]');
      const q = (sel) => (mc ? mc.querySelector(sel) : null);
      const mcParts = [q('[data-mc-style]'), q('.mc-power-opponent'), q('.mc-vs'), q('[data-mc-name]')];
      const tag = nfRow.querySelector('.pr-next-tag:not([data-big-tag])');
      [rounds, tag].concat(stakes, mcParts).forEach((n) => n && n.removeAttribute(CUT));
      nfRow.removeAttribute(WRAP);
      nf.removeAttribute(WRAP);
      if (mc && nf.getAttribute('data-mc-form') === 'line') {
        const order = [rounds, mcParts[0], mcParts[1]].concat(stakes.slice(1).reverse(), [tag]);
        for (let i = 0; i < order.length && overX(nf); i++) if (order[i]) cut(order[i]);
        if (overX(nf)) {
          cut(mcParts[2]);
          cut(mcParts[3]);
        }
        wrapIfOver(nf);
        // 2行に折ったときは、カードが2行目に回るので、VS と相手の名前 → 相手の戦力 → スタイルの順に、入るものを戻す
        if (nf.hasAttribute(WRAP)) {
          for (const back of [[mcParts[2], mcParts[3]], [mcParts[1]], [mcParts[0]]]) {
            back.forEach((n) => n && n.removeAttribute(CUT));
            if (overX(nf)) back.forEach(cut);
          }
        }
      } else {
        if (overX(nfRow) && rounds) cut(rounds);
        for (let i = stakes.length - 1; i > 0 && overX(nfRow); i--) cut(stakes[i]);
        wrapIfOver(nfRow);
      }
    }
    // ピンチの1行：添えた「怪我をしやすい状態」の札。言葉と並べて折れるなら、札を次の行に回す（data-risk-wrap。T-609：幅390でも
    // 札が省かれていた〔T-608 の見本 pinch-long〕）。札を省くのは高さが足りないときだけ（fitToScreen の risk）。言葉は省かない
    const dl = wrap.querySelector('[data-notice="danger"]');
    const risk = dl && dl.querySelector('[data-injury-risk]');
    if (risk) {
      dl.removeAttribute('data-risk-wrap');
      if (shown(risk) && (overX(dl) || wrapped(dl))) dl.setAttribute('data-risk-wrap', '');
    }
    // まとめの line：順位 → 試合の結果
    const recap = wrap.querySelector('[data-recap]');
    if (recap) {
      const main = recap.querySelector('.pr-recap-main');
      const parts = [recap.querySelector('[data-recap-rank]'), recap.querySelector('[data-recap-fight]')];
      parts.forEach((n) => n && n.removeAttribute(CUT));
      recap.removeAttribute(WRAP);
      if (recap.getAttribute('data-recap-form') === 'line') {
        for (let i = 0; i < parts.length && overX(recap); i++) if (parts[i]) cut(parts[i]);
        if (main && !main.querySelector('[data-nowrap]:not([' + CUT + '])')) cut(main);
        else if (main) main.removeAttribute(CUT);
        wrapIfOver(recap);
      } else if (main) main.removeAttribute(CUT);
    }
    // 必殺技の欄（T-609）：小札の系統の言葉（高さ 700 以上だけ見せる）→ 札「必殺技」の順に省く。技の名前は省かない
    // （省き切っても幅を越えるときだけ折り返す。data-wrap）
    const sk = wrap.querySelector('[data-skills]');
    if (sk) {
      const list = sk.querySelector('.pr-skill-list');
      const over = () => overX(sk) || overX(list);
      const order = Array.prototype.slice.call(sk.querySelectorAll('.pr-skill-line')).concat([sk.querySelector('.pr-skills-name')]);
      order.forEach((n) => n && n.removeAttribute(CUT));
      sk.removeAttribute(WRAP);
      if (over()) sk.querySelectorAll('.pr-skill-line').forEach(cut);
      if (over()) cut(order[order.length - 1]);
      if (over()) sk.setAttribute(WRAP, '');
    }
    // 道のり：済みの段の名前 → 先の段の名前（棒は残す）。data-ladder-short（1・2）
    const lad = wrap.querySelector('[data-ladder]');
    if (lad && shown(lad)) {
      lad.removeAttribute('data-ladder-short');
      if (overX(lad)) lad.setAttribute('data-ladder-short', '1');
      if (overX(lad)) lad.setAttribute('data-ladder-short', '2');
    }
  }

  // style の1項目を外す（空になったら属性ごと）
  function dropStyle(n, name) {
    n.style.removeProperty(name);
    if (!n.getAttribute('style')) n.removeAttribute('style');
  }

  function fitToScreen(wrap) {
    if (!global.document || typeof global.innerHeight !== 'number') return null;
    // 使える高さ（安全領域を除く。ui.area。T-701）。描いた直後で行の中身が幅を越えているあいだは、スマホの表示が縮んで innerHeight が
    // 大きく出ることがある（幅320で 568 → 703。fitRows が行を詰めると戻る）。ui.area は html の clientHeight と小さいほうを使う（T-513）
    const viewH = () => ui.area().height;
    const over = ui.tooTall;
    const measure = () => {
      // 伸びの内訳を開いているあいだはスピンの上の欄を出さない（CSS）ので、閉じた見た目で測る（同じ処理の中で戻すので描かれない）
      const open = wrap.hasAttribute('data-detail-open');
      if (open) wrap.removeAttribute('data-detail-open');
      measureClosed();
      if (open) wrap.setAttribute('data-detail-open', '');
      layoutDetail(wrap);
    };
    const measureClosed = () => {
      wrap.classList.remove('pr-fit1', 'pr-fit2', 'pr-fit3', 'pr-fit4');
      // 使える高さが変わったときは、前に足した窓の高さを外してから測る（残っていると省きすぎる。T-701）。同じ高さの測り直しは今までどおり
      // 残したまま測る（自己テストが測り直したあとの基準画像を変えないため。直すなら画像の更新と一緒に）
      if (fitH !== (fitH = viewH())) resetGrow();
      wrap.removeAttribute('data-fit');
      wrap.removeAttribute('data-omit');
      // 足した欄（T-513）を高さで選び直す（描き直さずに、見せる・見せないだけを切り替える）
      const tall = viewH() >= TALL_FROM;
      const lad = wrap.querySelector('[data-ladder]');
      const recap = wrap.querySelector('[data-recap]');
      const nf = wrap.querySelector('[data-next-fight]');
      const dl = wrap.querySelector('[data-notice="danger"]');
      const box = wrap.querySelector('[data-outlook]');
      const sk = wrap.querySelector('[data-skills]');
      const abs = wrap.querySelector('[data-abilities]');
      const risk = dl && dl.querySelector('[data-injury-risk]');
      [lad, recap, nf, dl, box, sk, risk].forEach((n) => n && n.removeAttribute(CUT));
      if (lad && !tall) cut(lad);
      // 能力一覧の行の形（T-609）：高さ 700 以上は2段の行（data-ab-wide。2段目に値の棒と伸びしろ）。入りきらなければ1段に戻す（ab-compact）
      if (abs) {
        abs.removeAttribute('data-head-cut');
        if (viewH() >= GROW_FROM) abs.setAttribute('data-ab-wide', '');
        else abs.removeAttribute('data-ab-wide');
      }
      if (recap) recap.setAttribute('data-recap-form', tall ? 'card' : 'line');
      // 次の試合の対戦カード（T-611）：高さ 600 以上は card（2行と解説）、それより低い画面は line（1行）
      const mcComment = nf && nf.querySelector('[data-mc-comment]');
      if (mcComment) mcComment.removeAttribute(CUT);
      const mcForm = (form) => {
        if (nf && nf.hasAttribute('data-mc-form')) nf.setAttribute('data-mc-form', form);
      };
      mcForm(viewH() >= MC_LINE_BELOW ? 'card' : 'line');
      fitRows(wrap);
      // 省く順と、省いたものを戻す仕方
      const card = (on) => {
        recap.setAttribute('data-recap-form', on ? 'card' : 'line');
        fitRows(wrap);
      };
      // T-609：能力一覧の2段の行（ab-compact）をいちばん先に1段へ戻し、伸びしろの見出しの段（ceil-head）と必殺技の欄（skills）は
      // まとめのあと・warn の前に省く
      const mcCard = () => !!nf && shown(nf) && nf.getAttribute('data-mc-form') === 'card';
      const mcSet = (form) => {
        mcForm(form);
        fitRows(wrap);
      };
      // T-611：解説の一言（comment）は能力一覧の2段の行のあと・道のりの前に、対戦カードを1行に（mc-line）は必殺技の欄のあと・risk の前に
      const steps = [
        ['ab-compact', () => !!abs && abs.hasAttribute('data-ab-wide'), () => abs.removeAttribute('data-ab-wide'), () => abs.setAttribute('data-ab-wide', '')],
        ['comment', () => mcCard() && shown(mcComment), () => cut(mcComment), () => mcComment.removeAttribute(CUT)],
        ['ladder', () => shown(lad), () => cut(lad), () => lad.removeAttribute(CUT)],
        ['recap-card', () => !!recap && recap.getAttribute('data-recap-form') === 'card', () => card(false), () => card(true)],
        ['recap', () => shown(recap), () => cut(recap), () => recap.removeAttribute(CUT)],
        ['ceil-head', () => !!abs && !abs.hasAttribute('data-ab-wide') && !abs.hasAttribute('data-head-cut'), () => abs.setAttribute('data-head-cut', ''), () => abs.removeAttribute('data-head-cut')],
        ['skills', () => shown(sk), () => cut(sk), () => sk.removeAttribute(CUT)],
        ['mc-line', () => mcCard(), () => mcSet('line'), () => mcSet('card')],
        ['risk', () => shown(risk) && !!dl && dl.hasAttribute('data-risk-wrap'), () => (cut(risk), fitRows(wrap)), () => (risk.removeAttribute(CUT), fitRows(wrap))],
        ['warn', () => shown(dl) && dl.getAttribute('data-danger-level') === 'warn', () => cut(dl), () => dl.removeAttribute(CUT)],
        ['fight', () => shown(nf) && !nf.hasAttribute('data-big') && !nf.hasAttribute('data-nofight-next'), () => cut(nf), () => nf.removeAttribute(CUT)],
      ];
      const emptyBox = () => {
        if (!box) return;
        if (box.querySelector(':scope > :not([' + CUT + '])')) box.removeAttribute(CUT);
        else cut(box);
      };
      const omitted = [];
      for (const st of steps) {
        if (!over()) break;
        if (!st[1]()) continue;
        st[2]();
        emptyBox();
        omitted.push(st);
      }
      for (const level of [1, 2, 3, 4]) {
        if (!over()) break;
        wrap.classList.add('pr-fit' + level);
        wrap.setAttribute('data-fit', String(level));
      }
      // 詰めたあとに空いた分へ、省いたものを後ろ（大事なほう）から戻してみる（戻して越えるなら省いたまま）
      for (let i = omitted.length - 1; i >= 0; i--) {
        omitted[i][3]();
        emptyBox();
        if (over()) {
          omitted[i][2]();
          emptyBox();
        } else omitted.splice(i, 1);
      }
      if (omitted.length) wrap.setAttribute('data-omit', omitted.map((st) => st[0]).join(' '));
      growReels();
      fitMetrics(wrap);
    };
    // 縦に長い画面（高さ 700 以上。T-513 の (e)）：残った高さの一部（REEL_GROW_SHARE）をリールの窓に回す（2段なので半分ずつ。
    // 1本あたり REEL_GROW_MAX まで。残りは能力一覧の欄が受け取る）。窓の高さは CSS 変数 --reel-grow（.pr-reels の style）で足す。
    // 残りの高さは、能力一覧の欄を広げない形（.pr-measure）にして、スピンの下の端から表示領域の下の端までを測る
    const reelsEl = wrap.querySelector('[data-reels]');
    let fitH = 0;
    const resetGrow = () => {
      if (!reelsEl) return;
      dropStyle(reelsEl, '--reel-grow');
    };
    const growReels = () => {
      if (!reelsEl) return;
      resetGrow();
      if (viewH() < GROW_FROM || over()) return;
      wrap.classList.add('pr-measure');
      const last = wrap.lastElementChild;
      const pad = parseFloat(global.getComputedStyle(wrap).paddingBottom) || 0;
      const spare = last ? ui.area().bottom - (last.getBoundingClientRect().bottom + pad) : 0;
      wrap.classList.remove('pr-measure');
      const grow = Math.floor(Math.min(REEL_GROW_MAX, (spare * REEL_GROW_SHARE) / 2));
      if (grow > 0) reelsEl.style.setProperty('--reel-grow', grow + 'px');
    };
    measure();
    if (typeof global.addEventListener !== 'function') return measure;
    const onResize = () => {
      if (!wrap.isConnected) {
        global.removeEventListener('resize', onResize);
        return;
      }
      measure();
    };
    global.addEventListener('resize', onResize);
    return measure;
  }
  // 窓の計測の字（T-609 の宿題 (b)。M5 の回16 の qa）：役の格の絵のグローブ（窓の左右の下の列）に、計測の字（「240発」など。
  // data-metric・data-tier-label）がかからないようにする。幅360・320の細い窓で、字の幅が左右のグローブの列のあいだより広いと
  // かかった。描いたあと（窓の高さが決まったあと）に測り、かかっていれば字を1px ずつ小さくする（METRIC_MIN まで。目印 data-metric-fit に
  // 小さくした大きさ）。かからない窓は何も付けない（見た目は変わらない）。自己テスト「計測の字が左右のグローブにかからない」が見る
  const METRIC_MIN = 13;
  function gloveRects(win) {
    const out = [];
    for (const g of win.querySelectorAll('[data-reel-art] .pr-art-glove')) {
      let shownNow = true;
      for (let n = g; n && n !== win; n = n.parentNode) {
        if (n.nodeType === 1 && global.getComputedStyle(n).display === 'none') {
          shownNow = false;
          break;
        }
      }
      if (!shownNow) continue;
      const r = g.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) out.push(r);
    }
    return out;
  }
  function crossesAny(r, rects) {
    for (const b of rects) {
      const ix = Math.min(b.right, r.right) - Math.max(b.left, r.left);
      const iy = Math.min(b.bottom, r.bottom) - Math.max(b.top, r.top);
      if (ix > 0.5 && iy > 0.5) return true;
    }
    return false;
  }
  function fitMetrics(wrap) {
    for (const reelEl of wrap.querySelectorAll('[data-reels] .pr-reel[data-tier]')) {
      const metric = reelEl.querySelector('[data-metric], [data-tier-label]');
      const win = reelEl.querySelector('.pr-reel-window');
      if (!metric || !win) continue;
      dropStyle(metric, 'font-size');
      metric.removeAttribute('data-metric-fit');
      const gloves = gloveRects(win);
      if (!gloves.length) continue;
      let size = parseFloat(global.getComputedStyle(metric).fontSize) || 0;
      while (size > METRIC_MIN && crossesAny(metric.getBoundingClientRect(), gloves)) {
        size -= 1;
        metric.style.setProperty('font-size', size + 'px');
        metric.setAttribute('data-metric-fit', String(size));
      }
    }
  }

  // 伸びの内訳の形（T-609 の宿題 (a)。M5 の回16 の qa：390 で内訳の欄が中身のないまま縦に伸びて大きな空の箱に見えた）。
  // 高さ 700 以上で内訳を開いたとき、まず欄を中身の高さにして能力一覧の上に置き、能力一覧はその下に見せる（data-detail-form="stack"。
  // 内訳の高さは CSS 変数 --detail-h で能力一覧の入れ物の上の余白にする）。それで1画面に収まらない（能力一覧が欄からはみ出す）ときは、
  // 今までどおり欄を能力一覧の欄の高さいっぱいに重ね、能力一覧を伏せる（"cover"）。高さ 700 未満は今までどおり（形の目印なし）
  function layoutDetail(wrap) {
    const panel = wrap.querySelector('[data-detail]');
    const lower = wrap.querySelector('.pr-lower');
    wrap.removeAttribute('data-detail-form');
    dropStyle(lower, '--detail-h');
    if (!panel || panel.hasAttribute('hidden') || !wrap.hasAttribute('data-detail-open')) return;
    if (ui.area().height < GROW_FROM) return;
    wrap.setAttribute('data-detail-form', 'stack');
    lower.style.setProperty('--detail-h', Math.ceil(panel.getBoundingClientRect().height) + 'px');
    const abs = wrap.querySelector('[data-abilities]');
    if (ui.tooTall() || abs.scrollHeight > abs.clientHeight + 0.5) {
      wrap.setAttribute('data-detail-form', 'cover');
      dropStyle(lower, '--detail-h');
      return;
    }
    // 能力一覧を1段に詰めたまま（ab-compact）内訳を開くと、スピンの上の欄が消えて欄が伸び、行が散ることがある（T-701）。行の空きが行の
    // 高さを越えたら、開いているあいだだけ2段の行にする（data-ab-wide="open"。空きは5か所あるので、2段にしても必ず入る）。詰めて
    // いないので data-omit から ab-compact を外す。閉じると measureClosed がどちらも決め直す
    const [a, b] = Array.from(wrap.querySelectorAll('.pr-ab'), (n) => n.getBoundingClientRect());
    if (!abs.hasAttribute('data-ab-wide') && b.top - a.bottom > a.height) {
      abs.setAttribute('data-ab-wide', 'open');
      wrap.setAttribute('data-omit', wrap.getAttribute('data-omit').replace(/^ab-compact ?/, ''));
    }
  }

  // 道のりと、まとめの card を出す高さ（T-513 の完了条件2・5：高さ 640 以上。見せ方の決まりで、ゲームの数値ではない）
  const TALL_FROM = 640;
  // リールの窓を残りの高さで大きくする高さ（T-513 の (e)：高さ 700 以上。src/styles/practice.css の @media と同じ値）と、
  // 残りの高さのうち窓に回す割合・1本あたりの上限（見せ方の決まり）
  const GROW_FROM = 700;
  const REEL_GROW_SHARE = 0.6;
  const REEL_GROW_MAX = 56;

  function render(root, data, ctx) {
    const el = ui.parts.el;
    const game = ui.game;
    const config = ctx.config;
    const view = data.view;
    const spin = spinOf(data.events);
    const stopped = !!(data.draft && data.draft.stopped);

    const action = game.find(data, (a) => a.type === 'spin');
    const primary = el('button', { type: 'button', class: 'pr-spin', 'data-primary': '', 'data-action': 'spin' }, [el('span', { 'data-nowrap': '', text: 'スピン' })]);

    // 上の帯（T-423）：止まったリールで、その期の fightResult に beforeFight（E35。プロの試合だけ）があるときは、試合に関わる項目を
    // 試合前の値で描く（決着は次の fight で出す。練習の画面の中では試合後の値に描き直さない。動きを減らす設定・setScale(0)・
    // 内訳を開いたときも同じ）。スピンの前（前の期の試合のイベントが残っていても）・試合のない期・アマの大会の期は view
    const fightRes = stopped ? eventOf(data.events, 'fightResult') : null;
    const beforeFight = (fightRes && fightRes.beforeFight) || null;
    // T-513：スピンの前だけ、帯の4行目に目標と距離（view.goal）、ピンチの赤（view.danger）。止まったリールのあいだは出さない（完了条件6）
    const danger = (!stopped && view.danger) || null;
    const bandEl = band(bandValues(view, beforeFight), config, !!beforeFight, stopped ? null : view.goal || null, !!(danger && danger.level === 'pinch'));
    const reelsEl = reels(view, config, spin);
    // 能力一覧の入れ物（.pr-lower）は、リールとスピンのあいだの残りの高さを埋める。伸びの内訳（T-210）はこの上に重ねて開く
    // （画面の高さを変えない。「伸び×」とスピンは隠さない）
    const abilitiesEl = abilities(view, config);
    // 必殺技の欄（T-609）：能力一覧のすぐ下（入れ物 .pr-lower の中）。止まったリールのあいだは、その期に覚えた技を伏せる（skillsShown）。
    // スピンの前は、その期に覚えた技（skillGained）の小札を目立たせる
    const skillsEl = skillsField(skillsShown(view, config, spin.skills, stopped), stopped ? [] : spin.skills.map((ev) => ev.skill));
    const lower = el('div', { class: 'pr-lower' }, skillsEl ? [abilitiesEl, skillsEl] : [abilitiesEl]);
    // スピンの上の欄（T-513）：道のり・次の試合・前の期のまとめ。スピンの前だけ
    const outlookEl = stopped ? null : outlook(view, config);
    const wrap = el('div', { class: 'pr' + (stopped ? ' pr-is-stopped' : ''), 'data-step': stopped ? 'stopped' : 'ready' }, [
      bandEl,
      notices(view, config, data.events, stopped, spin),
      reelsEl,
      lower,
    ].concat(outlookEl ? [outlookEl] : [], [primary]));
    if (view.zone && view.zone.active) wrap.setAttribute('data-zone-active', '');
    if (danger) wrap.setAttribute('data-danger', danger.level || 'none');

    let done = false;
    let cancel = null;
    // 止め切ってからの守り（T-720。明けたかを返す関数）。リールが回っているあいだと、進行が描いていない見本は null
    let calm = null;
    // 1画面に収める測り直し（T-513：内訳を閉じたとき、スピンの上の欄が戻るので測り直す）
    let refit = null;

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
        if (refit) refit();
        if (open && fx && fx.running()) {
          // 止め切ってからの守りを数え始める。自動の待ち時間は、すぐ下で取り消す（T-720）
          fx.finish();
          startWait();
        }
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
      // T-523：quit を試しにかけた先の引退の形（game.preview の view.ending。勧告の画面の注意の文と同じ作り。勇退の条件は画面で判定しない。K5）。
      // 勇退（config.career.endings の honorable）になるときは「勇退する」「本当に勇退」、ならないときは今のまま「自分でやめる」「本当にやめる」
      const afterQuit = game.preview(data, quit);
      const quitEnding = (afterQuit && afterQuit.ending) || '';
      const honor = quitEnding === 'honorable' ? findEnding(config, quitEnding) : null;
      const texts = honor ? [honor.label + 'する', '本当に' + honor.label] : QUIT_TEXTS;
      const quitLabel = el('span', { class: 'pr-quit-label', 'data-nowrap': '', text: texts[0] });
      const quitBtn = el('button', { type: 'button', class: 'pr-quit', 'data-action': 'quit', 'data-quit-ending': quitEnding }, [quitLabel]);
      // 構えたら文字を替える。ふつうの言い方は同じ文字数なので幅も高さも変わらない。勇退の言い方は文字数が違い、今の「自分でやめる」より
      // 短いので、見えない2つの寸法の文字（::before・::after。ふつうの言い方と、構える前後のもう片方の言い方）を同じ升に重ねて、
      // 幅を今のボタンと同じに保つ（構える前後でも同じ幅。.pr-quit-fit。CSS）
      if (honor) {
        quitBtn.classList.add('pr-quit-fit');
        quitBtn.setAttribute('data-fit-a', QUIT_TEXTS[0]);
        quitBtn.setAttribute('data-fit-b', texts[1]);
      }
      const group = ui.parts.confirmGroup(() => {
        quitLabel.textContent = texts[1];
        quitLabel.setAttribute('data-armed-text', '');
        if (honor) quitBtn.setAttribute('data-fit-b', texts[0]);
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

    // スピン（1回だけ。rejected なら押し直せる）。押したときの音 spin（T-403。鳴らすかは Dopa.ui.sound が決める）。
    // auto（押しっぱなしで続けて回した。T-404・D-118）なら、止まったリールの draft に auto を付ける（その期から半分にする）
    function spinNow(auto) {
      if (done || !action || !wrap.isConnected) return;
      done = true;
      sound('spin');
      const draft = auto === true ? { stopped: true, auto: true } : { stopped: true };
      const res = game.act(data, action, { screen: 'practice', draft: draft });
      if (!res.ok) done = false;
    }

    // 連打の守り（T-702）：別の画面から替わってすぐ（game.entering()）のタップは捨てる。タップなしで進むときと、押しっぱなしで
    // 続けて回すときには効かない。押し始めを捨てたら、その押しの click も飲む（守りが明けたあとに離しても回らない）
    const onTap = (fn) => () => {
      if (!game.entering()) fn();
    };
    if (stopped) {
      // 止まったリール（T-720）：回っているあいだは止め切るだけ。止まり終えてから守りが明けるまでは捨てる
      primary.addEventListener(
        'click',
        onTap(() => {
          if (fx.running()) {
            fx.finish();
            settle();
            startWait();
          } else if (!calm || calm()) afterStop();
        })
      );
    } else {
      // 押した瞬間に回す（T-404）：押し始め（pointerdown。マウスは左ボタンだけ）で回す。この押しのあとの click は進行が飲む
      // （game.grip。二重に回らない）。進行が描いた練習なら、押しっぱなしを始める。click はキーボードとプログラムの押し方のため
      primary.addEventListener('pointerdown', (ev) => {
        if (ev && ev.pointerType === 'mouse' && ev.button !== 0) return;
        if (done || !action || !wrap.isConnected) return;
        const early = game.entering();
        game.grip(ev, primary, !early && game.live(data));
        if (!early) spinNow(false);
      });
      primary.addEventListener('click', onTap(() => spinNow(false)));
    }
    root.appendChild(wrap);
    refit = fitToScreen(wrap);

    // 押しっぱなし（T-404）：進行が描いた次の期の練習に着いたら、タップなしで続けて回す（描き終えてから。離していたら回さない）
    if (!stopped && action && game.live(data) && game.holding()) {
      wrap.setAttribute('data-auto', '');
      Promise.resolve().then(() => {
        if (game.holding() && wrap.isConnected) spinNow(true);
        else wrap.removeAttribute('data-auto');
      });
    }

    // 止まったリールを見せたら、タップなしで次へ（進行で来たときだけ。?screen= で開いた見本は止まったまま）。
    // リールの演出（T-401）があるときは、演出が終わってから待ち時間 practice を数える（data-auto は最初から立てる）
    // まだ停止の音を鳴らしていないリール（止まる順）と、そのうちいちばん格の大きい止まり方の音を1回鳴らす settle（T-403・T-720）
    const silent = fx && fx.keys.slice();
    function settle() {
      const top = STOP_ORDER.find((kind) => silent.some((k) => stopKind(config, spin.reels[k].tier) === kind));
      if (top) sound(REEL_SOUNDS[top]);
    }
    // 止まり終えた時：守りを数え始め、タップなしで進む待ち時間を数える
    function startWait() {
      calm = ui.timing.guard('halt');
      if (done || !wrap.isConnected || !wrap.hasAttribute('data-auto')) return;
      cancel = ui.timing.after('practice', afterStop, { hold: game.reelHold(data) });
    }
    if (stopped && game.live(data) && !wrap.hasAttribute('data-detail-open')) {
      wrap.setAttribute('data-auto', '');
      const zoneIn = !!eventOf(data.events, 'zoneEnter');
      // 音（T-403）：演出の区切りで鳴らす（ゾーンに入る光で zone、リールが1本止まるたびに、その止まり方の格の音）
      const cue = (what, key) => {
        if (key) silent.shift();
        sound(key ? REEL_SOUNDS[stopKind(config, spin.reels[key].tier)] : what);
      };
      const played = !fxDraft && fx && fx.play(zoneIn, startWait, cue, game.reelHold(data));
      // 演出のない描き方（動きを減らす設定・setScale(0)）は、描いたときに1回：いちばん格の大きい止まり方の音（とゾーンに入った期は zone）
      if (!played && !fxDraft && fx && fx.keys.length) {
        if (zoneIn) sound('zone');
        settle();
      }
      if (!played) startWait();
    }
  }

  // 効果音（T-403。docs/api.md 9節「効果音と振動」）。鳴らすかは Dopa.ui.sound が決める（設定・最初のタップ・端末）
  function sound(name) {
    if (ui.sound) ui.sound.play(name);
  }
  // 止まり方の格（stopKind）ごとの音の名前と、格の大きい順
  const REEL_SOUNDS = { plain: 'reel', big: 'reelBig', huge: 'reelHuge', super: 'reelSuper' };
  const STOP_ORDER = ['super', 'huge', 'big', 'plain'];

  ui.addScreen('practice', {
    data: ui.presets.defaultFor('practice'),
    presets: ui.presets.forScreen('practice'),
    render: render,
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
