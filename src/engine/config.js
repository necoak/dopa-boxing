'use strict';
// ドパ拳のゲームの数値（T-005）。企画書 docs/game-design.md の表と1対1で対応させる。
// コードに数値を直書きしない（CLAUDE.md「コードの決まり」）。どの表から来た値かをコメントに書く。
//
// 値はほぼすべて仮（企画書 0節）。M1 の終わりに node tools/sim.mjs で測り、
// 不変条件 I1〜I17（docs/dev-plan.md）を満たすまでこのファイルの値だけを動かす。
// 規則の形（式そのもの）を変えるときはPOの判断が要る。
//
// モジュールではなく普通のスクリプト。globalThis.Dopa に登録する（docs/dev-plan.md 8節）。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});

  // =========================================================================
  // 基本
  // =========================================================================
  const version = '0.1'; // 企画書「概要・コンセプト」。タイトル画面に「ver 0.1」と出す

  // 保存（企画書「技術方針」）
  const storage = {
    key: 'dopaken.v1',
    soundKey: 'dopaken.v1.sound',
    lastKey: 'dopaken.v1.last',
    backupKey: 'dopaken.v1.bak',
    maxBoxers: 20, // 超えたら古い順に削除を促す（超えても保存はする）
    // 保存できなかったときの言い方（docs/api.md 7節 E30。T-307。D-086。PM が決めた新しい言葉。PO が変えてよい）。
    // notSavedLabels のキーは結果カードの data.saveStatus（'seed'・'failed'）。結果カードの data-save-note が出す
    notSavedLabels: {
      seed: 'シード指定の遊びなので、名鑑に残さない',
      failed: '保存できなかったため、名鑑に残らない',
    },
    // 名鑑で、ブラウザの保存が使えないときの1行（名鑑の data-no-storage）
    unavailableLabel: 'ブラウザの保存が使えないため、選手を名鑑に残せない',
    // 名鑑の「削除」で保存への書き込みが失敗したときの1行（docs/api.md 7節 E33。T-414。PO の決定 D-100 (5)。
    // PM が決めた新しい言葉。D-104 (7)・D-105 (4)）。名鑑の data-delete-failed が出す
    deleteFailedLabel: '保存から消せなかったため、名鑑を開き直すとこの選手が戻る',
  };

  // 音と振動の設定（企画書18節「実装方針とMVPスコープ」の dopaken.v1.sound。docs/api.md 7節 E32。T-414。PO の決定 D-100 (2)(3)。
  // 言葉は PM が決めた。D-104 (7)・D-105 (4)）。label は設定の名前（タイトルの切り替えの文字）、
  // states は保存する値（'on'・'off'。保存のキーは storage.soundKey）ごとの言い方、
  // initial は保存がない・読めないときの値（既定は「あり」）
  const sound = {
    label: '音と振動',
    states: { on: 'あり', off: 'なし' },
    initial: 'on',
  };

  // =========================================================================
  // 能力（企画書「能力値システム」）
  // =========================================================================
  // ランクの下限。数値 0〜100 を G〜S の8段階で見せる
  const ranks = [
    { rank: 'S', min: 80, note: '世界レベル' },
    { rank: 'A', min: 70, note: '日本トップ' },
    { rank: 'B', min: 60, note: '国内ランカー' },
    { rank: 'C', min: 50, note: 'A級ボクサー' },
    { rank: 'D', min: 40, note: 'B級ボクサー' },
    { rank: 'E', min: 30, note: '4回戦ボーイ' },
    { rank: 'F', min: 20, note: 'アマの経験者' },
    { rank: 'G', min: 0, note: '未経験' },
  ];

  // 7能力（リール7本）。order が画面の並び（上段4本・下段3本）
  const abilities = [
    { key: 'power', label: 'パンチ力', note: '一発の威力。KO決着の出やすさ' },
    { key: 'speed', label: 'スピード', note: '手数と足。先手を取る' },
    { key: 'technique', label: 'テクニック', note: '当て勘、カウンター、判定の印象' },
    { key: 'defense', label: 'ディフェンス', note: '被弾を減らす。怪我も減る' },
    { key: 'stamina', label: 'スタミナ', note: '後半ラウンドの維持。長い試合で重い' },
    { key: 'toughness', label: 'タフネス', note: '顎の強さ。ダウンとKO負けを防ぐ' },
    { key: 'recovery', label: '回復力', note: '怪我をしにくさと治りの早さ' },
  ];
  const abilityKeys = abilities.map((a) => a.key);
  const reelRows = [
    ['power', 'speed', 'technique', 'defense'],
    ['stamina', 'toughness', 'recovery'],
  ];

  const abilityCap = 100; // 全体の上限。能力ごとの上限は素質の天井（下の ceilings。M6 の T-603 でモードごとの上限を消した）
  const halfGrowthAt = 80; // 80以上（Sランク）のリールは伸びが半分（特殊能力 noCeiling「高みへの伸び」で無効）
  const halfGrowthRate = 0.5;

  // =========================================================================
  // ファイトスタイル（企画書「ファイトスタイル」）
  // =========================================================================
  // weights: 試合力を合成する重み。bonus: 初期能力に +5 される2つ
  const styles = [
    {
      key: 'fighter',
      label: 'ファイター',
      weights: { power: 3, toughness: 2, stamina: 2, technique: 1, speed: 1, defense: 1, recovery: 0 },
      bonus: ['power', 'toughness'],
      injuryRate: 1.2, // 被弾が多く怪我も多い
      note: 'KO勝ちが出やすい。被弾が多く怪我も多い',
    },
    {
      key: 'boxer',
      label: 'ボクサー',
      weights: { speed: 3, technique: 3, defense: 2, stamina: 1, power: 1, toughness: 0, recovery: 0 },
      bonus: ['speed', 'technique'],
      injuryRate: 0.8,
      note: '判定勝ちが多い。怪我が少ない。KOが出にくい',
    },
    {
      key: 'boxerFighter',
      label: 'ボクサーファイター',
      weights: { power: 2, speed: 2, technique: 2, defense: 2, stamina: 2, toughness: 1, recovery: 0 },
      bonus: ['technique', 'stamina'],
      injuryRate: 1.0,
      note: 'まんべんなく、相性の有利不利が小さい',
    },
  ];

  // スタイルの相性（じゃんけん。試合力への補正）。自分 → 不利になる相手
  const styleMatchup = {
    penalty: -2, // 不利な相手と当たったときの自分の試合力への補正
    weakTo: { fighter: 'boxer', boxer: 'boxerFighter', boxerFighter: 'fighter' },
  };

  // =========================================================================
  // 体格と階級（企画書「体格と適性階級」「階級」）
  // =========================================================================
  const physique = {
    height: { min: 155, max: 185 }, // cm
    reachOffset: { min: -8, max: 8 }, // 身長 ± 8cm
    // リーチが長いほどテクニック・ディフェンスに、短いほどパンチ力・タフネスに +2〜4
    reachBonus: { threshold: 3, min: 2, max: 4, long: ['technique', 'defense'], short: ['power', 'toughness'] },
    // 身長の帯 → 適性階級（キー。先に書いたものが優先）
    fitByHeight: [
      { maxHeight: 160, classes: ['minimum', 'fly'] },
      { maxHeight: 168, classes: ['bantam', 'feather'] },
      { maxHeight: 175, classes: ['light', 'welter'] },
      { maxHeight: 185, classes: ['middle'] },
    ],
  };

  // 階級。order が軽い順。depth: 国内の層（相手の試合力に足す）
  // koRate: KOの出やすさの倍率。domesticWall / worldWall: 王座戦の相手の試合力に足す
  const weightClasses = [
    // worldWall と pacificWall の幅は T-117 で広げた（D-028）。企画書の値では、
    // 重い階級の「国内の層が薄い・KOが出やすい」という有利さが世界の壁を打ち消して、
    // I4 の「世界王座の獲得率は軽い階級が高い」が逆に出た。
    // M6 の T-604b で縮めた（企画書5節。D-144 (4)。主な設計 E）：世界は T-117 の壁（−9・−8・−6・−1・5・10・14）を3で割って丸め、
    // 環太平洋は T-117 の壁（−2・−2・−1・0・2・4・6）を2で割って丸めた（Math.round。−0.5 は 0）。
    // 王座戦の相手の基準を環太平洋 85・世界 95 に下げたのと組み（下の fight.kinds）。最後の合わせは T-607
    { key: 'minimum', label: 'ミニマム級', limitKg: 47.6, depth: 1, koRate: 0.7, domesticWall: 2, pacificWall: -1, worldWall: -3 },
    { key: 'fly', label: 'フライ級', limitKg: 50.8, depth: 1, koRate: 0.8, domesticWall: 2, pacificWall: -1, worldWall: -3 },
    { key: 'bantam', label: 'バンタム級', limitKg: 53.5, depth: 1, koRate: 0.9, domesticWall: 2, pacificWall: 0, worldWall: -2 },
    { key: 'feather', label: 'フェザー級', limitKg: 57.2, depth: 1, koRate: 1.0, domesticWall: 1, pacificWall: 0, worldWall: 0 },
    { key: 'light', label: 'ライト級', limitKg: 61.2, depth: 0, koRate: 1.1, domesticWall: 0, pacificWall: 1, worldWall: 2 },
    { key: 'welter', label: 'ウェルター級', limitKg: 66.7, depth: -1, koRate: 1.2, domesticWall: -1, pacificWall: 2, worldWall: 3 },
    { key: 'middle', label: 'ミドル級', limitKg: 72.6, depth: -1, koRate: 1.3, domesticWall: -1, pacificWall: 3, worldWall: 5 },
  ];

  // 階級選択で比べる3つの違いの名前と列の順（企画書「階級」の表の列。docs/api.md 7節 E12。T-220）。
  // key は weightClasses の項目名で、階級選択の view.choices にも同じ名前で入る
  const weightClassTraits = [
    { key: 'depth', label: '国内の層' },
    { key: 'worldWall', label: '世界の壁' },
    { key: 'koRate', label: 'KO' },
  ];

  // 適性からのずれ（企画書「適性からのずれ」）。down は減量、up は増量
  const classShift = {
    selectableRange: 1, // 選べるのは適性 ±1 階級
    maxChanges: 3, // 1プレイで階級を変えられる回数
    changeTrainingRate: 0.8, // 変えた期の練習の伸び
    down: [
      { diff: 1, staminaToughnessRate: 0.9, injuryRate: 1.2 },
      { diff: 2, staminaToughnessRate: 0.8, injuryRate: 1.5 },
    ],
    up: [
      { diff: 1, powerRate: 0.9, opponentBonus: 2 },
      { diff: 2, powerRate: 0.8, opponentBonus: 4 },
    ],
  };
  // ずれのペナルティの項目の言い方（docs/api.md 7節 E30。T-307。D-059・D-083）。並びは画面に出す順。
  // key は階級選択・階級の変更の view.choices[].penalty の項目名。withRate が真の項目は、値が 1 でないときに
  // label のあとへ「×{値}」を付けて出し、偽の項目は値が 0 より大きいときに label だけを出す（見せ方は画面の側）。
  // 能力名は abilities の label から作る。「怪我」は growthParts の injury と字面が同じで意味が違う
  // （あちらは伸びの倍率の行の名前）ので、引かずに別に書く
  classShift.penaltyLabels = (function () {
    const label = (key) => abilities.find((a) => a.key === key).label;
    return [
      { key: 'staminaToughnessRate', label: '試合の' + label('stamina') + '・' + label('toughness'), withRate: true },
      { key: 'injuryRate', label: '怪我', withRate: true },
      { key: 'powerRate', label: '試合の' + label('power'), withRate: true },
      { key: 'opponentBonus', label: '相手が手ごわくなる', withRate: false },
    ];
  })();
  // 適性でない階級で、どの項目も効いていないときの言い方
  classShift.noPenaltyLabel = 'ペナルティなし';

  // =========================================================================
  // スロットの役（企画書「スロットの役」）
  // =========================================================================
  // prob の合計は 1。補正（モード・天才型・ドパゾーン・特殊能力）を掛けたあとで1回だけ割り戻す
  const reel = {
    // T-117 の実測で下げた値（D-026）。企画書の初期値（ドパ球から借りたもの）では、
    // リール7本・期の上限なしのため総合が上限に張り付いた（1プレイで +90 以上）。
    tiers: [
      { key: 'none', label: '伸びなし', growth: [0, 0], prob: 0.202 },
      { key: 'small', label: '小', growth: [1, 1], prob: 0.442 },
      { key: 'mid', label: '中', growth: [2, 3], prob: 0.24 },
      { key: 'big', label: '大', growth: [3, 4], prob: 0.075 },
      { key: 'huge', label: '特大', growth: [5, 6], prob: 0.028 },
      { key: 'superHuge', label: '超特大', growth: [8, 10], prob: 0.012 },
      { key: 'dopa', label: 'ドパ級', growth: [13, 16], prob: 0.001 },
    ],
    bigTierFrom: 'big', // 「大以上（+4以上）」。〇〇の才が効く境目
    hugeTierFrom: 'huge', // 「特大以上」。モードとゾーンの倍率が効く境目
    superFrom: 'superHuge', // 「超特大以上」。光る演出と、才の習得抽選（20%）
    talentFromReelRate: 0.2, // 超特大以上のリールで、その能力の「〇〇の才」を得る確率
  };

  // リールの見せ方（企画書「リールの見せ方（能力ごとの「今期の計測」）」）
  // steps は役の7段と同じ並び。kind: count は段階ごとの物差し（stageScale）をかける。
  // rate と days はかけない。lowerIsBetter は小さいほど良い指標
  const reelMetrics = {
    stageScale: { highschool: 0.6, cb: 0.8, a: 1.0 }, // 高校 / C級・B級 / A級以降
    byAbility: {
      power: { label: 'サンドバッグ衝撃値', unit: '', kind: 'count', steps: [420, 480, 540, 610, 690, 780, 880] },
      speed: { label: '10秒間のパンチ数', unit: '発', kind: 'count', steps: [22, 26, 30, 35, 40, 46, 53] },
      technique: { label: 'スパーの有効打率', unit: '', kind: 'rate', steps: [0.18, 0.22, 0.26, 0.30, 0.35, 0.40, 0.45] },
      defense: { label: 'スパーの被弾率', unit: '', kind: 'rate', lowerIsBetter: true, steps: [0.32, 0.28, 0.24, 0.20, 0.16, 0.12, 0.08] },
      stamina: { label: '連続スパー', unit: 'R', kind: 'count', steps: [3, 5, 7, 9, 11, 13, 15] },
      toughness: { label: '打ち込み耐久', unit: '発', kind: 'count', steps: [60, 90, 130, 180, 240, 310, 400] },
      recovery: { label: '疲労が抜けるまで', unit: '日', kind: 'days', lowerIsBetter: true, steps: [9, 7, 6, 5, 4, 3, 2] },
    },
    // 能力ランクで1段ずらす（企画書 V4 の学び）。伸びの量と印は役のままで、ずらしの影響を受けない
    rankShift: { upFrom: 70, downTo: 39, up: 1, down: -1 },
    // 出ていない期（埋もれ・試合が組まれない期）は計測を出さず、役の格の名前で出す
    noMetricLabel: '自主練',
  };

  // =========================================================================
  // ドパゾーン（企画書「ドパゾーン」）
  // =========================================================================
  const zone = {
    enterRate: 0.12, // モードごとの値は modes.zoneRate
    hugeMultiplier: 2.5, // ゾーン中の特大以上の確率
    fightPowerBonus: 3, // ゾーン中の試合の試合力
    continueRate: 0.5,
    maxTerms: 3,
  };

  // =========================================================================
  // 選手作成（企画書「選手作成」）
  // =========================================================================
  const create = {
    nameMaxLength: 8, // 全角8文字まで
    // 「おまかせ」の名前（Dopa.engine.suggestName。docs/api.md 3節、T-202 の E5）。
    // state.seed にこの値を XOR したものを、名前の並べ替え専用の乱数の種にする
    // （state.rng には触らない）。ゲームの数値ではなく、乱数の系列を分けるための印
    suggestNameSalt: 0x6e616d65,
    initialAbility: { min: 5, max: 25 }, // G か F
    styleBonus: 5, // スタイルごとの2能力に +5
    // 天才型以外の、始めから持つ特殊能力（抽選は別々）
    startPerkRate: 0.3,
    startMinusRate: 0.1,
  };

  // 成長型（企画書「成長型」）。段階ごとの伸びの倍率。プロテストのときに判明する
  const growthTypes = [
    // byStage は T-117 で入れ替えた。高校とC級・B級を厚く、ランカー以降を薄くしないと、
    // 王座に届くのが28歳より後になり、I12（スピン数）と I15（防衛回数）が外れる
    { key: 'early', label: '早熟', rate: 0.30, byStage: { highschool: 1.7, cb: 1.4, a: 0.7, ranked: 0.35 } },
    { key: 'normal', label: '普通', rate: 0.45, byStage: { highschool: 1.4, cb: 1.5, a: 1.0, ranked: 0.55 } },
    { key: 'late', label: '晩成', rate: 0.25, byStage: { highschool: 1.0, cb: 1.0, a: 1.4, ranked: 1.1 } },
  ];

  // 成長型の時期の名前と並び（企画書3節「成長型」の表の列。docs/api.md 7節 E23。T-224）。
  // key と並びは growthTypes の byStage のキーと同じ。狭い幅での折れ方は画面が決める（見せ方の印は入れない）
  const growthStages = [
    { key: 'highschool', label: '高校' },
    { key: 'cb', label: 'C級・B級' },
    { key: 'a', label: 'A級' },
    { key: 'ranked', label: 'ランカー以降' },
  ];

  // =========================================================================
  // ジム（企画書「ジム」）
  // =========================================================================
  // training: 序列ごとの練習の伸び（ace / second / buried）。hasRank が false なら全員 ace 扱い
  // stable: ジム内の「同じ級の仲間」（D-039。人数・強さの中心・ばらつき）
  // insight: 開眼（特殊能力）の倍率。matchmaking: 王座挑戦とランキング戦の声がかかる確率の倍率
  // injury: 怪我の抽選の倍率。evaluation: 評価への補正
  // trait: ひとことの特徴（14文字以内。docs/api.md 7節 E51・E54。候補と移籍の画面が今のジムと並べる）
  // feature: そのジムだけのこと（26文字以内。E54。M7 の T-721）
  // titleVenue: 地元開催と敵地（E53。王座のキー → 王座戦・防衛戦の相手の試合力の補正。負が地元開催、正が敵地。ないジムは補正なし）
  const gyms = [
    {
      key: 'town',
      label: '町ジム',
      nameSuffixes: ['ボクシングジム', 'ジム'],
      always: true, // 候補に必ず1つ出る
      // 序列はない（D-195 (1)。M7 の T-721。前は仲間3人〔中心は基準−8〕で、引退時に99%がエースになり、王座戦を含む全試合で相手 −2 が付いた）
      hasRank: false,
      training: { ace: 1.1 }, // 一律（序列のないジムは ace だけを使う。Dopa.gym.trainingRate）
      titleVenue: { domestic: -2.5, pacific: 0.5, world: 1.5 },
      insight: 1.0,
      matchmaking: 1.0,
      injury: 0.85, // M7 の T-721 で 1.0 から下げた（D-195 (1)）
      evaluation: 0,
      stars: { training: 2, insight: 2, matchmaking: 2, safety: 3 },
      note: '近所の小さなジム。会長はまじめ。怪我が少なく、国内では頼れる',
      trait: '国内は地元、世界は敵地',
      feature: '国内王座戦は地元開催。環太平洋と世界は敵地',
    },
    {
      key: 'rich',
      label: '金満ジム',
      nameSuffixes: ['プロモーション', 'スポーツジム'],
      hasRank: true,
      // ジム内の「同じ級の仲間」（D-039）。mates 人、強さの中心は段階の基準 + level、
      // ばらつきは ±spread の三角分布。自分より強い仲間の数で序列が決まる
      // 所属が多く、しかも強い。エースは遠いが、埋もれても練習そのものは良い（D-039）
      stable: { mates: 7, level: 7, spread: 10 }, // level は M7 の T-721 で 10 から下げた（埋もれを減らす。D-195 (1)）
      training: { ace: 1.4, second: 1.2, buried: 1.0 },
      insight: 0.9,
      matchmaking: 1.6,
      injury: 0.7,
      evaluation: 3,
      stars: { training: 3, insight: 2, matchmaking: 3, safety: 3 },
      note: '金があり、スター選手も何人もいる。器具も興行も最高。ただし他の選手に埋もれやすい',
      trait: 'エースなら世界が近い',
      feature: 'ジムの中で序列が付く。エースは相手を選べる',
    },
    {
      key: 'spirit',
      label: '根性ジム',
      nameSuffixes: ['拳闘会', '拳友会'],
      hasRank: false,
      // 練習の伸びは回復力で決まる（企画書「根性ジムの練習倍率」）
      // T-117 で傾きを急にし、始まりを上げた（I6）。企画書の値では、入門時の回復力が
      // 15前後なので練習倍率が下限の0.7に張り付き、回復力が伸びないまま終わる悪循環になった。
      // 怪我とマッチメイクも、2.0 と 0.6 では王座にまったく届かなかったので緩めた
      trainingByRecovery: { base: 1.0, at: 25, perPoint: 0.021, min: 0.75, max: 1.9 },
      insight: 2.5, // M7 の T-721 で 2.0 から上げた（D-195 (1)）
      matchmaking: 0.8,
      injury: 1.4,
      evaluation: 0,
      stars: { training: null, insight: 3, matchmaking: 1, safety: 1 },
      // 練習の★がないときの言い方（docs/api.md 7節 E10。T-220。view.choices[].trainingNote）
      trainingNote: '回復力次第',
      note: '頑固な老会長のジム。金はないが王者も出している。開花が期待できるが、怪我が多くマッチメイクが弱い',
      trait: '特殊能力がよく付く',
      feature: '回復力が高いほど、練習がよく伸びる',
    },
    {
      key: 'science',
      label: '科学ジム',
      nameSuffixes: ['アスリートラボ', 'ボクシングラボ'],
      hasRank: false,
      // T-117 で 1.3 から 1.15 に下げた（I6：根性ジムが5ジム中最高にならなかった）。M6 の T-607 で 1.15 から 1.17 にした
      // （I7：1.15 では科学ジムと町ジムの差が帯によって 2.7pt〔3pt 未満〕に落ちるシードがあった。1.2 では科学ジムが全体で町ジムより +9pt と開きすぎ、
      // 回復力60以上で根性ジムとの差も 4pt まで詰まる）
      training: { ace: 1.17 },
      insight: 0.5,
      matchmaking: 0.9,
      injury: 0.6,
      evaluation: 1,
      // 伸びしろの早見え（docs/api.md 7節 E55。D-195 (1)。M7 の T-721）：このジムにいるあいだ、スピンの終わりの見直しで使う残りの境
      // （共通は ceilings.reveal の within 10）。情報だけで、乱数・能力・試合は変わらない
      reveal: { within: 25 },
      stars: { training: 3, insight: 1, matchmaking: 2, safety: 3 },
      note: 'データとマシンで作る新興ジム。練習の伸びは最高だが、歴史がなく開花しにくい',
      trait: 'いちばん伸びて怪我が少ない',
      feature: '伸びしろと秘めた力が、ほかのジムより早く分かる',
    },
    {
      key: 'nomad',
      label: '出稽古ジム',
      nameSuffixes: ['ボクシングクラブ', '拳闘倶楽部'],
      hasRank: false,
      // 毎期の当たり年の抽選（企画書「出稽古ジムの当たり年」）
      // label は抽選の中身の文、tag は抽選結果の短い言い方（docs/api.md 7節 E17。T-222。
      // gymLottery のイベントと state.gym.lottery・view.gym.lottery に写す）
      // 大当たりと外れは M7 の T-721 で 15%・1.8倍と40%・0.5倍から変えた（練習の平均 0.92 → 1.00倍。D-195 (1)）
      lottery: [
        { key: 'jackpot', label: '名トレーナーが出稽古に来た', tag: '大当たり', rate: 0.18, training: 1.9, enterZone: true },
        { key: 'normal', label: 'ふつうの期', tag: 'ふつう', rate: 0.45, training: 1.0 },
        { key: 'miss', label: '会長が興行で大損した', tag: '外れ', rate: 0.37, training: 0.55 },
      ],
      // 開花・マッチメイク・怪我は M7 の T-721 で 2.0・0.7・1.3 から変えた（D-195 (1)）
      insight: 1.5,
      matchmaking: 0.8,
      injury: 1.1,
      evaluation: 0,
      stars: { training: null, insight: 2, matchmaking: 1, safety: 2 },
      // 練習の★がないときの言い方（docs/api.md 7節 E10。T-220。view.choices[].trainingNote）
      trainingNote: '毎期抽選',
      note: '会長が興行で当てたり大損したりする。毎期「当たり年」の抽選。ギャンブル',
      trait: '当たり年は大きく伸びる',
      feature: '毎期の練習が当たり外れ。大当たりはドパゾーンへ',
    },
  ];

  const gymSelect = {
    candidates: 3, // 候補の数（town が必ず1つ、残りはランダム）
    confirmBelowRate: 0.2, // エースも二番手も20%未満のジムを選ぶときは確認（2回押し）
  };

  // ジムの★4項目の名前と並び（企画書「ジム」の表の列。docs/api.md 7節 E10。T-220）。
  // key は gyms[].stars と view.choices[].stars のキー。並びは gyms[].stars のキーの順と同じ
  const gymStars = [
    { key: 'training', label: '練習' },
    { key: 'insight', label: '開花' },
    { key: 'matchmaking', label: 'マッチメイク' },
    { key: 'safety', label: '安全' },
  ];

  // ジム内の序列（企画書「ジム内の序列」）
  const gymRank = {
    // 段階ごとの、同じ級にいる選手の総合の中心（ジムの stable.level を足す）
    // T-117 で下げた（I5）。入門時（高1春）の総合は17前後なので、企画書の 30 では
    // どのジムでも全員が埋もれになり、序列の選び分けが成り立たなかった
    // T-117 の実測（段階ごとの総合の中央値：高校25.7 / C級B級43.2 / A級55.9 / ランカー71.4）に
    // そろえた。企画書の 30/45/58/68 は高校の中央値より高く、どのジムでも高校の前半が
    // 全員埋もれになっていた
    thresholdByStage: { highschool: 26, cb: 43, a: 56, ranked: 71 },
    // D-039：序列はジム内の同じ級の仲間との順位で決める。仲間の上位この割合までが二番手
    secondTopRatio: 0.7,
    // 画面の目安を出すときに、三角分布の半幅をロジスティックの傾きに直す係数
    spreadToScale: 0.25,
    // T-117 で緩めた（基準ちょうどで50%、+5で約73%、−5で約27%）。
    // 2.86 では ±5 で 85% / 15% になり、序列が総合の数点でほぼ決まってしまう
    logisticScale: 4.5,
    aceKeepsUntilClassUp: true, // 一度エースになれば、移籍するまで外れない
    // 埋もれ：良い興行と良い相手が先に上位へ回る（練習の崖ではなくマッチメイクの後回し。D-039）
    // label・note・opponentLabel は画面に出す立場の名前、ひとこと、試合の相手の言い方
    // （docs/api.md 7節 E9。T-220）。opponentLabel は opponentBonus の向き（負・0・正）に合わせる
    buried: {
      opponentBonus: 2,
      noFightRate: 0.25,
      matchmaking: 0.45,
      label: '埋もれ',
      note: 'ほかの選手に埋もれた。良い興行は先に上へ回る',
      opponentLabel: '不利な相手',
    },
    second: {
      opponentBonus: 0,
      matchmaking: 0.95,
      label: '二番手',
      note: 'エースの次。ふつうに試合が組まれる',
      opponentLabel: 'ふつうの相手',
    },
    // エース：相手を選べる
    ace: {
      opponentBonus: -2,
      matchmaking: 1.0,
      label: 'エース',
      note: 'ジムのいちばん手。いい興行と相手が先に回ってくる',
      opponentLabel: '相手を選べる',
    },
  };

  // ジムの移籍（企画書「ジムの移籍」）
  const gymTransfer = {
    offerAt: ['proDebut', 'classA'], // 移籍の話が来る節目
    offerRate: 0.35,
    trainingRate: 0.8, // 移籍した期の練習の伸び
    // 誘うジムの条件（D-200。M7 の T-730）：ふだんの練習の倍率が、いまのジムより margin を越えて高い（compare.same と同じ値）。
    // 序列のあるジムは、エースの見込みが aceRate 以上のときだけ
    margin: 0.05,
    aceRate: 0.5,
    // 移籍の話の「話が来たわけ」（docs/api.md 7節 E30。T-307。D-059・D-083）。キーは phase transfer の
    // view.current.at（offerAt のとる値）。at がないとき・知らない値のときは none
    reasonLabels: {
      proDebut: 'プロ転向を聞きつけて、誘いが来た',
      classA: '昇格を聞きつけて、誘いが来た',
      none: 'ほかのジムから誘いが来た',
    },
    // 移籍の見比べ（docs/api.md 7節 E59。M7 の T-729。D-198 (6)）。same は「同じ」とみなす幅（倍率の差がこの値以下）。
    // labels は行の名前（並びは行の順）、headings は見出し（キーは行の better。change は better が null の行、none は1つもないときと、序列がないときの値）、
    // ほかは値の字（average は出稽古の抽選の平均の頭。後ろに倍率が付く）
    compare: {
      same: 0.05,
      labels: {
        training: '練習の伸び',
        insight: '特殊能力の付きやすさ',
        titleCall: '王座戦の声',
        injury: '怪我のしやすさ',
        rank: '序列',
        home: '国内の王座戦',
        away: '環太平洋・世界の王座戦',
        reveal: '伸びしろの分かり方',
        settle: 'この期だけの練習',
      },
      headings: { offer: '移ると良くなること', now: '移ると悪くなること', same: '同じ', change: '変わること', none: 'なし' },
      average: '平均',
      redo: '決め直し',
      usual: 'ふつう',
      early: '早い',
    },
    // 残った場合と移った場合の見込み（docs/api.md 7節 E60。D-201）。いまの選手から引退までを、残る・移るでそれぞれ runs 回、
    // 自動プレイの「ふつうの遊び方」（policy）で試して数える。乱数は state の乱数から作る別の流れ（salt）で、ゲームの乱数は進めない。
    //   rows     : 見込みの行（並びは画面の並び）。kind は rate（割合）・band（まん中の半分の幅）。step は、違うとみなす差（rate は割合、band は平均の差）。
    //              weight はおすすめの点（1点＝王座に届く割合 1pt ぶん）への重み（rate は 100 倍してから、band は平均の差に掛ける）。
    //              up・down は、移ると増える・減るときの言い方、good は多いほうが良いか
    //   band     : 幅の両端（小さいほうからの割合）
    //   roundTo  : 割合の丸め。few 以下は text.few、many 以上は text.many
    //   adviceAt : おすすめの点の差がこれ以上なら「移る」、これ以下（負）なら「残る」。あいだは「どちらでも」
    forecast: {
      runs: 200,
      salt: 0x5bd1e995,
      policy: { policy: 'mixed', advice: 'accept' },
      band: [0.25, 0.75],
      roundTo: 0.05,
      few: 0.02,
      many: 0.98,
      adviceAt: 4,
      rows: [
        { key: 'title', label: '王座に届く', kind: 'rate', good: true, step: 0.03, weight: 1, up: '王座に届きやすくなる', down: '王座から遠のく' },
        { key: 'world', label: '世界王座に届く', kind: 'rate', good: true, step: 0.03, weight: 1, up: '世界王座が近づく', down: '世界王座から遠のく' },
        { key: 'total', label: '引退時の総合', kind: 'band', good: true, step: 1, weight: 1.5, up: 'もっと伸びる', down: '伸びが小さくなる' },
        { key: 'perks', label: '特殊能力の数', kind: 'band', good: true, step: 0.3, weight: 0, up: '特殊能力が増える', down: '特殊能力が減る' },
        { key: 'stop', label: 'ドクターストップ', kind: 'rate', good: false, step: 0.02, weight: 1, up: 'ドクターストップが増える', down: 'ドクターストップが減る' },
      ],
      text: { few: 'ほぼない', many: 'ほぼ確実', about: '約', percent: '%', range: '〜' },
      // おすすめ（key は offer〔移る〕・now〔残る〕・same〔どちらでも〕）。文は reasonLead ＋ 主な理由（reasonMax 個まで）＋ but ＋ 反対の理由1つ。
      // even は、どちらの理由もないときの文
      advice: { offer: '移るのがおすすめ', now: '残るのがおすすめ', same: 'どちらでも大きな差はない' },
      reasonLead: { offer: '', now: '移ると、', same: '移ると、' },
      reasonMax: 2,
      join: '、',
      but: '。ただ、',
      even: '好みで選んでよい',
      // 画面の言葉：見出し・左右の列の頭・試している途中・ことわり（{n} は回数）
      head: { now: '残ると', offer: '移ると' },
      running: 'この先を試しています',
      failed: '見込みを出せなかった', // 試している途中に例外が出たとき（ボタンは押せる）
      advised: 'おすすめ', // おすすめのボタンの札
      note: 'それぞれ引退まで{n}回試した見込み。実際はぶれる',
    },
  };

  // =========================================================================
  // 練習の伸びの倍率（企画書「練習（スロット）の伸びの倍率」）
  // =========================================================================
  const training = {
    distrustRate: 0.9, // 引退勧告を断った回数ごとに掛ける
    injuredNextRate: 0.7, // 軽い怪我の翌期
    injuredMidRate: 0.5, // 重い怪我の期
  };

  // 伸びの内訳の行の名前と並び（企画書7節「練習（スロット）の伸びの倍率」の表の行。docs/api.md 7節 E14。T-222）。
  // key と並びは growthDetail のイベントの parts のキー（total を除く）と同じ
  const growthParts = [
    { key: 'growthType', label: '成長型' },
    { key: 'gym', label: 'ジムと序列' },
    { key: 'seniors', label: '先輩' },
    { key: 'mode', label: 'モード' },
    { key: 'injury', label: '怪我' },
    { key: 'classChange', label: '階級変更' },
    { key: 'transfer', label: '移籍' },
    { key: 'age', label: '年齢' },
    { key: 'trust', label: '信頼' },
  ];

  // 伸びの内訳の、倍率の行の下に添える2行（docs/api.md 7節 E15。T-222。D-065）。合計（parts.total）には入らない。
  // zone：ドパゾーン中の特大以上の確率（役の格の名前は reel.tiers の reel.hugeTierFrom、倍率は zone.hugeMultiplier）。
  // halved：80以上の半減（halfGrowthAt・halfGrowthRate）。文はここで元の値から作り、数を2か所に書かない
  const growthExtras = (function () {
    const hugeTier = reel.tiers.find((t) => t.key === reel.hugeTierFrom);
    return [
      { key: 'zone', label: 'ドパゾーン', effect: hugeTier.label + '以上×' + zone.hugeMultiplier },
      { key: 'halved', label: halfGrowthAt + '以上の半減', effect: '×' + halfGrowthRate },
    ];
  })();

  // =========================================================================
  // 試合（企画書「試合」）
  // =========================================================================
  const fight = {
    // 勝率：試合力の差 0 で50%、+5 で約85%、−5 で約15%
    logisticScale: 2.86,
    opponentJitter: 4, // 相手の試合力の乱数 ±4
    // ラウンド数ごとのスタミナの重み
    staminaWeightByRounds: { 3: 0.5, 4: 0.5, 6: 0.9, 8: 1.2, 10: 1.3, 12: 1.5 },
    // ラウンドで回す試合（企画書8節「勝敗の決め方」。docs/api.md 7節 M6-5。M6 の T-604a）。
    // 元は T-602 の試作（docs/backlog.md M6「回1・回2 の測りの数」の T-602）。ラウンドの中の順は
    // 出来 → 両者の手数と当てた数 → 被弾 → ダウン → スタミナ → ラウンドの印 → メンタル。
    // 値は T-604a の較正（試合力の差ごとの勝率を logistic(差, logisticScale) に各点±5ポイント）で合わせた。
    // 長いので、下の fight.bout に分けて置く。boutSeedRange は、1試合に本の乱数から1回だけ引く種の範囲（0 以上これ未満の整数）
    boutSeedRange: 4294967296,
    // 試合の種類。opponent: 相手の試合力の基準。growth: その年の伸びの倍率。
    // opponentLabel: 試合の画面で相手を呼ぶ言い方（docs/api.md 7節 E20。T-224。D-071 (1)）。プロの全種類に置き、
    // 防衛戦だけ「指名挑戦者」。アマの大会は相手を出さないので null。上の帯の距離の段階の「指名挑戦者」
    // （career.ranking.stages。自分が次の挑戦者だという意味）とは字面が同じで意味が違うので、元の値から引かずに別に書く
    kinds: [
      { key: 'amaLocal', label: '地区予選', opponent: 20, rounds: 3, growth: 0.8, opponentLabel: null },
      { key: 'amaNational', label: '全国大会', opponent: [30, 45], rounds: 3, growth: 1.0, opponentLabel: null },
      { key: 'c4', label: '4回戦', opponent: 40, rounds: 4, growth: 1.0, opponentLabel: '相手' },
      { key: 'b6', label: '6回戦', opponent: 50, rounds: 6, growth: 1.2, opponentLabel: '相手' },
      { key: 'a10', label: '10回戦', opponent: 58, rounds: 10, growth: 1.5, opponentLabel: '相手' },
      { key: 'rankingBout', label: 'ランキング戦', opponent: 65, rounds: 10, growth: 1.6, big: true, opponentLabel: '相手' },
      // opponent は T-117 で上げた。国内は I1（25〜35%）、環太平洋と世界は I10
      // （世界王座が10万人で5〜200人）に合わせるため。
      // titleDomestic は T-501 で 73 から 74 にした（PO の決定 D-135 (1)(d)）。73 では I1 が 34.7%（上限35%）で、
      // 別のシードの組で 35.77% の不合格が出た（T-511）。74 で 33.7%。
      // M6 の T-607 で 74 から 77 にした（M6 の試合・天井・必殺技のあと、74 では I1 が 36.4%〔別のシードの組 36.5%〕。
      // 合わせ1 の 76 では 34.7%〔上限35%まで 0.3pt〕。77 で 32.3%、勧告の引退は 65.7%〔I14 の上限70%〕。78 では勧告が 68%）
      // M6 の回10c（T-607 の2回目）で 77 から 76 に戻した（釣り合う相手のずらし +0.25 を入れたぶん、I14 の勧告を69%以下に保つため。
      // 77 のままでは勧告 68.0%／別のシードの組 68.8%、76 で 66.1%／67.6%、I1 は 30.1%／29.2%）。接待は modes[].opponentOffsetByKind の
      // titleDomestic を −12 から −11 にして、接待の国内王座戦の相手は前と同じ 65
      { key: 'titleDomestic', label: '国内王座戦', opponent: 76, rounds: 12, growth: 2.0, big: true, opponentLabel: '相手' },
      // titlePacific・titleWorld は M6 の T-604b で 92・114 から 85・95 に下げた（企画書8節。D-144 (4)。主な設計 E）。
      // 階級の壁を縮めたのと組み。接待の補正は modes[].opponentOffsetByKind。最後の合わせは T-607
      { key: 'titlePacific', label: '環太平洋王座戦', opponent: 85, rounds: 12, growth: 2.0, big: true, opponentLabel: '相手' },
      { key: 'titleWorld', label: '世界王座戦', opponent: 95, rounds: 12, growth: 2.0, big: true, opponentLabel: '相手' },
      // 基準はその王座の値
      { key: 'defense', label: '防衛戦', opponent: null, rounds: 12, growth: 1.8, big: true, opponentLabel: '指名挑戦者' },
    ],
    // 海外の相手（企画書8節「相手の名前と国」。docs/api.md 7節 E52。D-188 (4)・D-190 (3)・D-197 (1)。M7 の T-708）。
    // japanShare は日本人の相手の割合。pacific・world は、その王座の王座戦・防衛戦と、それを目指すあいだのランキング戦・再起戦。
    // domestic は A級の試合と、国内王座を目指すあいだのランキング戦・再起戦。国内の王座戦・防衛戦とC級・B級は全員日本人（表にない）。
    // 名前の素材と国名は src/engine/fight.js
    overseas: { japanShare: { domestic: 0.85, pacific: 0.3, world: 0 } },
    // 地元開催と敵地の言葉（docs/api.md 7節 E53。D-195 (1)。M7 の T-721）。補正の値はジムの titleVenue（負なら home、正なら away）
    venues: { home: '地元開催', away: '敵地' },
    defenseOpponentPerCount: 1.5, // 防衛戦：相手の試合力に「通算の防衛回数 × 1.5」
    // 釣り合う相手（企画書8節「相手の決め方」。D-149 (1)。M6 の回10b）。試合の種類のキー → { weight（重み）, bias（ずらし） }。
    // ゆらぎを足す前の相手の試合力 B に weight ×（自分の試合力 ＋ bias − B）を足す。自分の試合力は相手を決める時点
    // （前の期の終わり）の Dopa.outlook.cardOwnPower（ゾーン・相性なし）。乱数は引かない。表にない種類と weight 0 は足さない。
    // ランキング戦だけ値を持つ（王座戦は今までどおり全部の差が効く。防衛戦は混ぜない＝0）。
    // 企画書の「マッチメイク」はジムの倍率の名前なので、この口の名前には使わない
    matchedOpponentByKind: {
      c4: { weight: 0, bias: 0 },
      b6: { weight: 0, bias: 0 },
      a10: { weight: 0, bias: 0 },
      // 始めの値は重み0.8・ずらし0（D-149 (1)）。回10c（T-607 の2回目）で 0.85・+0.25 にした（D-149 (6) の幅 0.7〜0.85・0〜+1 の中。
      // I20 の接待の「9割以上」を28%以下に：0.8・0 で 29.4%、0.85・0 で 27.9%、0.85・+0.25 で 26.3%。+0.5 では I1 が 28.8%・I21 の接待が 23.8%）
      rankingBout: { weight: 0.85, bias: 0.25 },
      titleDomestic: { weight: 0, bias: 0 },
      titlePacific: { weight: 0, bias: 0 },
      titleWorld: { weight: 0, bias: 0 },
      defense: { weight: 0, bias: 0 },
    },
    // 下馬評に技（企画書8節「試合の前の対戦カード」。D-149 (2)。M6 の回10b）：下馬評（対戦カードの odds）を出すときだけ、
    // 自分の試合力に「持っている必殺技の数 × この値」を足す。カードに出す戦力の数と、試合を回す値は変えない
    oddsPerSkill: 0.5, // 始めの値（D-149 (2)）
    // 相手の強さの見た目（企画書8節「試合の前の対戦カード」の下馬評の5語。D-144 (7)。docs/api.md 7節 M6-8。M6 の T-606）。
    // 下馬評の帯 tenths（勝率の目安 × 10 を四捨五入した 0〜10）が fromTenths 以上なら、その帯。上から順に見る。
    // キーは M2 からの5つのまま（画面が色を分ける：緑・薄い緑・灰・橙・赤）。M6 の T-606 で、言葉と切れ目を
    // 試合力の差の帯（from 6・2・−2・−6）から下馬評の帯に替えた（9:1以上・7:3と8:2・4:6〜6:4・2:8と3:7・1:9以下）
    strengthBands: [
      { key: 'clear', label: '圧倒的に有利', fromTenths: 9 },
      { key: 'favored', label: '有利', fromTenths: 7 },
      { key: 'even', label: '互角', fromTenths: 4 },
      { key: 'tough', label: '不利', fromTenths: 2 },
      { key: 'wall', label: '圧倒的に不利', fromTenths: 0 },
    ],
    // 下馬評の言い方（docs/api.md 7節 M6-8・E46。M6 の T-606）。under：tenths が 0、over：tenths が 10、
    // ratio：ほかの帯（{own} は自分の tenths、{opp} は 10 − tenths。「7:3」）、tenths：1割刻みの割合（勧告の見込みの chanceText。「3割」）
    oddsText: { under: '1割未満', over: '9割超', ratio: '{own}:{opp}', tenths: '{n}割' },
    // 対戦カードの言葉（D-153・D-157 (3)。回17b。画面は config から引く）：power は戦力の数の名札、odds は下馬評の名札、
    // comment は解説の一言の名札、vs は両者のあいだの字、bars は攻・守・体の棒（fightStarted.card の bars のキー）の名前
    cardLabels: { power: '戦力', odds: '下馬評', comment: '解説', vs: 'VS', bars: { attack: '攻', defense: '守', body: '体' } },
    // 結果ごとの伸び（試合の growth を掛ける前）、ランキングの動き、怪我の倍率。
    // outcome は勝ち負けの印 win・loss・draw（docs/api.md 7節 E22。T-224。画面が結果の色を決めるのに引く。
    // fightResult のイベントには入れない）
    // ko はその結果が KO（TKO を含む）で決まったかの印（docs/api.md 7節 E34。T-414。D-104 (4)・D-105 (3)）。
    // 画面が「KO勝ちの光」（ko が真で outcome が win）を結果のキーの表を持たずに決めるのに引く。エンジンは使わない
    // growth は T-117 で下げた（企画書の +4/+2/+1 では、毎期1戦 × 20期で総合が上限に届く）。
    // rankDelta は T-117 で上げた（10位から3位以内まで上がるのに時間がかかりすぎ、
    // 王座戦が28歳より後になって I12・I15 が外れた）
    results: [
      { key: 'koWin', label: 'KO勝ち', growth: 1.2, rankDelta: 3, injuryRate: 0.5, outcome: 'win', ko: true },
      { key: 'tkoWin', label: 'TKO勝ち', growth: 1.2, rankDelta: 3, injuryRate: 0.5, outcome: 'win', ko: true },
      { key: 'decisionWin', label: '判定勝ち', growth: 0.6, rankDelta: 2, injuryRate: 0.8, outcome: 'win', ko: false },
      { key: 'draw', label: 'ドロー', growth: 0.3, rankDelta: 0, injuryRate: 1.0, outcome: 'draw', ko: false },
      { key: 'decisionLoss', label: '判定負け', growth: 0.3, rankDelta: -1, injuryRate: 1.2, outcome: 'loss', ko: false },
      { key: 'tkoLoss', label: 'TKO負け', growth: 0, rankDelta: -3, injuryRate: 2.0, outcome: 'loss', ko: true },
      { key: 'koLoss', label: 'KO負け', growth: 0, rankDelta: -3, injuryRate: 3.0, outcome: 'loss', ko: true },
    ],
  };

  // ラウンドで回す試合の値（企画書8節「勝敗の決め方」の1〜6。docs/api.md 7節 M6-5）。数はすべて仮（T-607 で動かしてよい。
  // 動かしたら tests/engine/bout.test.js の較正のテストを通す）。どれも本の乱数の進み方を変えない（試合は子の乱数で回す）
  fight.bout = {
    // ゲージの始まり（体力・スタミナ・メンタル。どれも 0〜100）
    start: { hp: 100, stamina: 100, mental: 50 },
    gaugeMax: 100,

    // 1. ラウンドの出来（rating）＝ 試合力 ＋ 調子 ＋ メンタル − スタミナの不足 ＋ 必殺技 ＋ ラウンドのゆらぎ
    // 調子：試合ごとに両者が1回引く（ロジスティック分布の尺度）。試合の勝率の曲線の形を作る主なゆらぎ。
    // ラウンド数で回数が違うので、勝率の曲線をラウンド数によらずそろえるため、ラウンド数ごとに置く（表にない数は近いもの）
    formScaleByRounds: { 3: 1.21, 4: 1.21, 6: 1.48, 8: 1.58, 10: 1.69, 12: 1.79 },
    roundSd: 3.0, // ラウンドのゆらぎ（一様4つの和。ほぼ正規）の標準偏差
    mentalPerPoint: 0.06, // 出来 += (メンタル − 50) × これ（メンタル100で +3）
    staminaLow: 40, // スタミナがこれ未満だと出来と手数が落ちる
    staminaPenaltyPerPoint: 0.12, // 出来 −= (staminaLow − スタミナ) × これ

    // 2. 手数（punches）＝ (base ＋ (スピード − 50) × perSpeed ＋ ゆらぎ ±jitter) × スタミナの減り（staminaLow 未満で1点につき lowStaminaRate 減る）。最低 min
    punches: { base: 40, perSpeed: 0.1, jitter: 3, min: 5, lowStaminaRate: 0.01 },
    // 当てた数（landed）＝ 手数 × 当たる率（四捨五入。手数以下）。当たる率 ＝ base × exp(出来の差 / scale)（min〜max）
    landed: { base: 0.3, scale: 18, min: 0.03, max: 0.8 },

    // 3. 被弾（体力の減り）＝ ラウンド数ごとの基準 × (当てた数 ÷ landedRef) × (1 + (攻める側のパンチ力 − 受ける側のタフネス) × powerPerPoint)。
    // 短い試合ほど1ラウンドが濃い（KO の割合をラウンド数によらずそろえる）
    damage: { baseByRounds: { 3: 6, 4: 6, 6: 4.2, 8: 3.2, 10: 2.6, 12: 2.3 }, landedRef: 12, powerPerPoint: 0.004, powerMin: 0.3, max: 40 },
    // 4. ダウン：ラウンド数ごとの基準 × (被弾 ÷ 被弾の基準)^damagePower × (1 + hpWeight × (1 − 体力/100)) × 階級の koRate × 特殊能力の倍率
    // （鉄の顎・大振りの koLossRate、一発屋・大振りの koWinRate。企画書8節の4）。上限 max。
    // ダウンしたら体力 −hpLoss。立てない（KO）確率 ＝ koOnDown × (1 + koHpWeight × (1 − 体力/100))
    // × (1 + (倒した側のパンチ力 − 倒れた側のタフネス) × koPowerPerPoint〔最低 koPowerMin〕) × koRate（上限 koMax）。
    // 1試合のダウンが tkoDowns に達するか、体力が0になったら TKO（体力0はそのラウンドのダウン1つに数える）
    down: { baseByRounds: { 3: 0.102, 4: 0.102, 6: 0.0598, 8: 0.043, 10: 0.031, 12: 0.0254 }, damagePower: 1.4, hpWeight: 1.5, max: 0.6, hpLoss: 20, koOnDown: 0.08, koHpWeight: 2.5, koPowerPerPoint: 0.02, koPowerMin: 0.3, koMax: 0.9, tkoDowns: 3 },
    // 5. スタミナ：ラウンドごとに drainBase ＋ 手数 × perPunch − (スタミナの能力 − 50) × drainPerAbility（最低 drainMin）と、被弾 × damageDrain 減る。
    // インターバルで recoverBase ＋ (回復力 − 50) × recoverPerAbility 戻る
    stamina: { drainBase: 7, perPunch: 0.1, drainPerAbility: 0.08, drainMin: 3, recoverBase: 3, recoverPerAbility: 0.05, damageDrain: 0.2 },
    gassedBelow: 20, // スタミナがこれ未満に初めて落ちたラウンドに happenings の 'gassed'

    // 6. ラウンドの印（企画書8節の3。docs/api.md 7節 M6-5）：点 ＝ (自分の当てた数 − 相手の当てた数) ＋ downWeight × (相手のダウン − 自分のダウン)。
    // 点の絶対値が evenMargin 未満なら五分（even）、正なら自分（own）、負なら相手（opponent）。これだけで決まる
    mark: { downWeight: 10, evenMargin: 2 },
    // 判定：取ったラウンドの数 → 奪われたダウンの少ない方 → 当てた数の合計の差が landedMargin 以上なら多い方 → 引き分け
    decision: { landedMargin: 5 },

    // 7. メンタル：ラウンドを取る・ダウンを奪うと上がり、取られる・ダウン・体力の少なさ（lowHp 未満）で下がる。必殺技が出ると skill
    mental: { roundWin: 6, roundLose: -6, downScored: 10, downTaken: -12, lowHp: 30, lowHpDrop: -3, skill: 6 },
    // happenings の並び（docs/api.md 7節 M6-5。同じ key は own が先）
    happeningOrder: ['down', 'skill', 'gassed'],
    // 画面の言葉（D-153・D-157 (3)。回17b。画面は config から引く）：
    //   gaugeLabels はゲージ（start のキー）の名前。stamina は能力の「スタミナ」（abilities）と字が同じだが、ゲージの名前なので別に書く
    //   markLabels はラウンドの印（fightRound の winner：own・opponent・even）の言い方
    //   happeningLabels は起きたこと（happenings の key。skill は技の名前を出すので持たない）の、side ごとの言い方
    gaugeLabels: { hp: '体力', stamina: 'スタミナ', mental: 'メンタル' },
    markLabels: { own: '取った', opponent: '取られた', even: '五分' },
    happeningLabels: { down: { own: 'ダウン', opponent: '相手ダウン' }, gassed: { own: 'スタミナ切れ', opponent: '相手スタミナ切れ' } },

    // 相手の能力の形（docs/api.md 7節 M6-5 の opponentShape）：試合力とスタイルの重みから作る。重み3 は +shape[3]、重み0 は +shape[0]。
    // そのあと、合成（スタイルの重み）が相手の試合力にそろうよう全体をずらす。ゆらぎ ±opponentAbilityJitter。100 を超えてよい
    opponentShape: { 3: 7, 2: 2, 1: -5, 0: -9 },
    opponentAbilityJitter: 3,
  };

  // 必殺技（企画書10.5節。docs/api.md 7節 M6-7。発動と効き方は M6 の T-604a、覚え方・説明は T-605）。
  // line は系統（attack・guard・mental）。upgradeOf は「超」の元の技。uses は1試合の上限。
  // 発動：when の条件を満たしたラウンドで、chance ＝ base ＋ (メンタル − 50) × perMental の確率（試作の値）。
  //   rush      ：スタミナが staminaAtLeast 以上 → 出来 +rating、手数 +punches
  //   swing     ：相手の体力が oppHpAtMost 以下 → hit の確率で当たる（出来 +rating、体力を hitDamage 削り、ダウンの確率を downChance 以上に）。
  //               外すとスタミナ −missCost、出来 −missRating
  //   counter   ：劣勢（体力かメンタルが相手より下）→ 出来 +rating、体力を counterDamage 削る
  //   dodge     ：そのラウンドの出来の差が trigger 未満（相手が上回る）→ 相手の当てた数 × takenRate
  //   guard     ：体力が hpAtMost 以下か、前のラウンドを取られた → 相手の当てた数 × takenRate
  //   rise      ：ダウンしたとき → 立って（KO にならない）体力 +recoverHp、そのあとその試合の出来 +rating（D-148）。
  //               3度目のダウン（そのダウンで down.tkoDowns に届く）では出さず、抽選もしない（D-159 (1)）
  //   start     ：試合の始め → メンタル +mental
  //   desperate ：体力が hpAtMost 以下か、負けると引退勧告のおそれ → 出来 +rating
  //   revive    ：KO・TKO で負けになる所 → 立って体力を reviveHp に、メンタル +mental、そのあとの出来 +rating。
  //               3度目のダウン（そのダウンで down.tkoDowns に届く）では出さず、抽選もしない（3ダウンの TKO は防げない。D-159 (1)）
  // cost は出たときのスタミナの減り。数はすべて仮（T-607 で動かす）。T-604a で試作から変えたのは背水の陣の発動
  // （試作の体力4割以下・0.15 では、T-604a の被弾の値で1試合の発動が0.00回だったので、体力8割以下・0.25 にした）。
  // M6 の T-605 で、不変条件 I22（技1つで差0の相手に勝率+3〜+9pt、3つで+20pt以下、1試合の発動0.5〜1.5回）に合わせて
  // 値を動かした（tests/helpers/skill-effect.js で測る）：上り調子は必ず出る形から確率 0.4・メンタル +8→+22
  // （3つの組の発動が2回を超えていた）、高速パンチ・超高速パンチは出る率を下げて出来を上げ、フルスイング・超フルスイングは
  // 当たり・削り・出来を上げて外れの損を減らし、軽快ステップ・鉄壁ガードは被弾の減りを大きく、背水の陣・不死鳥は効きを上げた。
  // 超タフネスは値だけでは+3pt に届かない（体力の戻りを100にしても+2.2pt）ので、D-148 で効き方を「立ったあと、その試合の出来 +rating」にした
  // note は説明（画面に出す。内部の点数の言葉〔試合力・評価〕を使わない。D-068）。
  // learn は覚える条件（M6 の T-605。下の skillLearn と組で使う）：
  //   abilities：元の能力（2つなら低い方の値と、その能力の帯で見る）、min：候補になる下限（「超」は上の段に上がるしきい値）、
  //   weight：同じ系統で候補が2つ以上のときの重み（帯の係数と能力の項もかける）、
  //   event：メンタルの技の出来事（streak 連勝が skillLearn.streakAt に達した／koComeback KO・TKO 負けの次の試合に勝った／
  //   refused 引退勧告を断った）
  const skills = [
    { key: 'rapid', label: '高速パンチ', line: 'attack', upgradeOf: null, uses: 2, when: 'rush', base: 0.06, perMental: 0.003, cost: 8, staminaAtLeast: 50, rating: 20, punches: 8,
      note: 'スタミナが半分以上あるラウンドで、手数を一気に増やして攻め立てる（1試合2回まで）', learn: { abilities: ['speed'], min: 55, weight: 1 } },
    { key: 'rapidPlus', label: '超高速パンチ', line: 'attack', upgradeOf: 'rapid', uses: 2, when: 'rush', base: 0.06, perMental: 0.003, cost: 8, staminaAtLeast: 50, rating: 22, punches: 12,
      note: '高速パンチの上の段。手数がさらに増える（1試合2回まで）', learn: { abilities: ['speed'], min: 85, weight: 1 } },
    { key: 'fullSwing', label: 'フルスイング', line: 'attack', upgradeOf: null, uses: 2, when: 'swing', base: 0.1, perMental: 0.003, cost: 2, oppHpAtMost: 90, hit: 0.75, rating: 20, hitDamage: 24, downChance: 0.8, missCost: 8, missRating: 0,
      note: '相手の体力が減ってきたら、大振りの一撃を狙う。当たればダウンを奪いやすく、外すとスタミナを大きく失う（1試合2回まで）', learn: { abilities: ['power'], min: 55, weight: 1 } },
    { key: 'fullSwingPlus', label: '超フルスイング', line: 'attack', upgradeOf: 'fullSwing', uses: 2, when: 'swing', base: 0.105, perMental: 0.003, cost: 2, oppHpAtMost: 90, hit: 0.75, rating: 22, hitDamage: 28, downChance: 0.85, missCost: 8, missRating: 0,
      note: 'フルスイングの上の段。当たりやすく、当たればさらにダウンを奪いやすい（1試合2回まで）', learn: { abilities: ['power'], min: 85, weight: 1 } },
    { key: 'counter', label: '必殺カウンター', line: 'attack', upgradeOf: null, uses: 2, when: 'counter', base: 0.12, perMental: 0.003, cost: 5, rating: 12, counterDamage: 12,
      note: '押されているときに、相手の大きい一発に合わせて打ち返す（1試合2回まで）', learn: { abilities: ['technique'], min: 60, weight: 1 } },
    { key: 'lightStep', label: '軽快ステップ', line: 'guard', upgradeOf: null, uses: 2, when: 'dodge', base: 0.12, perMental: 0.003, cost: 5, trigger: -2, takenRate: 0.2,
      note: '相手に押されたラウンドで、足を使って被弾を大きく減らす（1試合2回まで）', learn: { abilities: ['speed', 'defense'], min: 65, weight: 1 } },
    { key: 'ironWall', label: '鉄壁ガード', line: 'guard', upgradeOf: null, uses: 2, when: 'guard', base: 0.17, perMental: 0.003, cost: 4, hpAtMost: 60, takenRate: 0.15,
      note: '体力が減ったときや、前のラウンドを取られたあとに、守りを固めて被弾を減らす（1試合2回まで）', learn: { abilities: ['defense'], min: 66, weight: 1 } },
    { key: 'superTough', label: '超タフネス', line: 'guard', upgradeOf: null, uses: 1, when: 'rise', base: 1, perMental: 0, cost: 0, recoverHp: 35, rating: 2,
      note: 'ダウンしても、KO にならずに立ち上がって体力を少し取り戻し、そのあとは気迫で持ち直す（1試合1回。3度目のダウンは除く。ダウンのしにくさは特殊能力の鉄の顎）', learn: { abilities: ['toughness'], min: 66, weight: 1 } },
    { key: 'rising', label: '上り調子', line: 'mental', upgradeOf: null, uses: 1, when: 'start', base: 0.4, perMental: 0, cost: 0, mental: 22,
      note: '試合によって、気持ちが乗った状態で入り、メンタルが高い所から始まる（1試合1回）', learn: { event: 'streak', weight: 1 } },
    { key: 'lastStand', label: '背水の陣', line: 'mental', upgradeOf: null, uses: 2, when: 'desperate', base: 0.3, perMental: 0.003, cost: 4, hpAtMost: 80, rating: 15,
      note: '体力が減ったときや、負けると引退が近づく試合で、攻めが強くなる（1試合2回まで）', learn: { event: 'refused', weight: 1 } },
    { key: 'phoenix', label: '不死鳥', line: 'mental', upgradeOf: null, uses: 1, when: 'revive', base: 1, perMental: 0, cost: 0, reviveHp: 60, mental: 25, rating: 10,
      note: 'KO・TKO で負けになる所で、一度だけ立ち上がり、気持ちを取り戻す（1試合1回。3度目のダウンは防げない）', learn: { event: 'koComeback', weight: 1 } },
  ];
  // 必殺技の画面の言葉（D-153・D-157 (3)。回17b。画面は config から引く）：label は必殺技そのものの呼び方（欄・知らせ・カットインの札）、
  // lineLabel は系統（skillLines）の呼び方、learnedSuffix は覚えた技の名前のあとに付ける字（「高速パンチを覚えた」）
  const skillLabels = { label: '必殺技', lineLabel: '系統', learnedSuffix: 'を覚えた' };
  // 必殺技の系統の言い方（docs/api.md 7節 M6-7）。並びは覚える抽選の順
  const skillLines = [
    { key: 'attack', label: '攻撃' },
    { key: 'guard', label: '守り' },
    { key: 'mental', label: 'メンタル' },
  ];
  // 必殺技の覚え方（企画書10.5節。D-144 (6)「系統に合わせた確率」。docs/api.md 7節 M6-7。M6 の T-605）。
  // プロの期の終わりに、系統（skillLines の順）ごとに1回だけ抽選する。乱数は本の乱数（state.rng）から引かず、
  // シードと期の数から作る別の流れ（salt）で引く（指紋の決まり d。state に乱数の位置を足さない）。
  // - 空いている攻撃・守り：候補は learn.min 以上の技。当たる率 ＝ lineRates[系統] × 帯の係数 × 能力の項（候補のうち最大）。
  //   当たったら、重み（learn.weight × 帯の係数 × 能力の項）で1つ選ぶ
  // - 持っている技に「超」があり（upgradeOf）、元の能力が「超」の learn.min 以上：
  //   当たる率 ＝ lineRates[系統] × upgradeRate × 帯の係数 × 能力の項（「超」の learn.min から測る）。当たったら上の段に替わる
  // - 空いているメンタル：その期に出来事（learn.event）があったときだけ。当たる率 ＝ lineRates.mental（帯と能力の項なし）。
  //   候補はその期の出来事に当たる技で、重みで1つ
  // 帯の係数：元の能力のスタイルの帯（ceilings.byStyle）ごと。能力の項 ＝ atMin ＋ (能力 − 下限) × perPoint（上限 max）。
  // 能力は画面と同じ切り捨ての値で見る。1人3つまで（系統ごとに1つ）。同じ系統で別の技に当たっても替えない。
  // 値は M6 の T-605 で不変条件 I22（引退時の技の数の中央値 接待2以上・通常1以上、3つ持ち25%以下、0個は接待で10%以下）に
  // 合わせた。接待には「プロの試合2つで勧告を受けて引退する」選手が約9%いて技を覚えようがないので、攻撃の下限を低くし率を高くした
  const skillLearn = {
    salt: 0x736b696c,
    // guard は回10c（T-607 の2回目）で 0.09 から 0.065 にした（I22 の接待の3つ持ちを24%以下に：0.09 で 26.1%〔別のシードの組 25.8%〕、
    // 接待の連敗の数を3にしたあと 27.1%、0.065 で 22.4%〔22.0%〕。通常の中央値は2から1になる〔目安は1以上〕。発動 0.61→0.59 回）
    lineRates: { attack: 0.3, guard: 0.065, mental: 0.22 },
    upgradeRate: 0.5,
    bandRates: { strong: 1.5, normal: 1.0, weakish: 0.7, weak: 0.5 },
    abilityTerm: { atMin: 0.5, perPoint: 0.05, max: 1.5 },
    streakAt: 3, // 連勝がこの数に達した期（ちょうどこの数になった期）に、メンタルの抽選
    koLosses: ['koLoss', 'tkoLoss'], // 「KO 負け」に数える試合の結果
  };

  // アマ（高校）の大会（企画書「アマ（高校）の大会」）
  const amateur = {
    tournaments: [
      { key: 'spring', label: '拳聖旗' },
      { key: 'autumn', label: '若鷲杯' },
    ],
    // トーナメントの各回戦の相手の試合力。勝つたびに次の段へ上がる（段 = 勝った回戦の数）。
    // stages が5段（0勝〜4勝）なので、回戦は4つ。
    // 企画書「アマの段ごとの確率は、相手の試合力との差から出す」
    roundOpponents: [20, 28, 36, 45],
    logisticScale: 4, // 1回戦ごとの勝率（差0で50%、+4で約73%）
    // 段（下から）。growth は全能力の伸び、evaluation は評価、license はプロのライセンス。
    // outcome は勝ち負けの印（docs/api.md 7節 E22。T-224）。1つでも勝ち上がった段は win、県大会で敗退だけ loss
    stages: [
      { key: 'prefLose', label: '県大会で敗退', growth: 0, evaluation: 0, license: null, outcome: 'loss' },
      { key: 'prefBest4', label: '県ベスト4', growth: 1, evaluation: 1, license: null, outcome: 'win' },
      { key: 'prefWin', label: '県優勝（全国出場）', growth: 2, evaluation: 2, license: null, outcome: 'win' },
      { key: 'nationalBest8', label: '全国ベスト8', growth: 4, evaluation: 3, license: 'testExempt', outcome: 'win' },
      { key: 'nationalWin', label: '全国優勝', growth: 7, evaluation: 5, license: 'classB', outcome: 'win' },
    ],
    twoNationalWinsLicense: 'classA', // 全国優勝2回で A級から始められる
  };

  // =========================================================================
  // 怪我（企画書「怪我」）
  // =========================================================================
  const injury = {
    base: { fight: 0.10, training: 0.03 },
    // 回復力の係数 = 1.0 − (回復力 − 20) × 0.008（下限 0.3）
    recoveryFactor: { at: 20, perPoint: 0.008, min: 0.3 },
    // 怪我したときの重さの内訳
    severity: [
      // 重傷は T-117 で 7% → 4% に下げた（D-027）。1プレイで怪我を1.5回ほど引くので、
      // 7% だとドクターストップでの引退が10%を超え、I9（3〜8%）を外れる
      // label は画面に出す重さの言い方（docs/api.md 7節 E18。T-222。D-066。もとは軽傷・中傷・重傷。
      // 「中傷」が悪口の意味にも読めるため言い換えた。D-063 (2)）。部位・傷病名は含めない（D-053）
      { key: 'light', label: '軽い怪我', rate: 0.63, nextTrainingRate: 0.7 },
      { key: 'mid', label: '重い怪我', rate: 0.33, trainingRate: 0.5, noFight: true, rankDelta: -1 },
      { key: 'severe', label: 'ドクターストップ', rate: 0.04, retire: 'doctorStop' },
    ],
    severeAfterKoLossMultiplier: 2, // KO負けのあとだけ重傷を2倍
    // 部位の言い方（labels）と injury のイベントの note は M6 の T-603 で鍵ごと消した（T-509 の2・3。docs/api.md 7節 M6-4）
    // 怪我の知らせの導入の文（docs/api.md 7節 E30。T-307。D-059・D-083）。キーは重い怪我の view.current.at、
    // ドクターストップの injury のイベントの at（E25）。ないときは none
    introLabels: { fight: '試合のあとの診断', training: '練習中の診断', none: '診断の結果' },
  };

  // =========================================================================
  // 特殊能力（企画書「特殊能力」）
  // =========================================================================
  const perks = {
    max: 5, // 持てるのは5つまで
    talentBigMultiplier: 1.3, // 〇〇の才：その能力の大以上の確率
    // 通常（〇〇の才）。能力ごとに1種、計7種
    talents: [
      { key: 'talentPower', label: '剛打の才', ability: 'power', evaluation: 0.5 },
      { key: 'talentSpeed', label: '速打の才', ability: 'speed', evaluation: 0.5 },
      { key: 'talentTechnique', label: '妙技の才', ability: 'technique', evaluation: 0.5 },
      { key: 'talentDefense', label: '防護の才', ability: 'defense', evaluation: 0.5 },
      { key: 'talentStamina', label: '持久の才', ability: 'stamina', evaluation: 0.5 },
      { key: 'talentToughness', label: '頑健の才', ability: 'toughness', evaluation: 0.5 },
      { key: 'talentRecovery', label: '快復の才', ability: 'recovery', evaluation: 0.5 },
    ],
    // 鉄の顎・一発屋・大振りの note は M6 の T-605 で、ラウンドの中のダウンの起きやすさにかかる今の形（bout.js。M6 の T-604a）に
    // 合わせて言い直した（前は「KO負けとTKO負けの確率が半分」など。docs/backlog.md M6 の宿題 dev-engine の (c)）
    rare: [
      { key: 'trainingDemon', label: '練習の鬼', evaluation: 1, effect: { noneTierRate: 0.5 }, note: '伸びなしの確率が半分' },
      { key: 'bigStage', label: '大舞台の男', evaluation: 1, effect: { bigFightPower: 4 }, note: 'ランキング戦と王座戦で、実力以上の力が出る' },
      { key: 'ironChin', label: '鉄の顎', evaluation: 1, effect: { koLossRate: 0.5 }, note: '試合でダウンする確率が半分' },
      { key: 'oneShot', label: '一発屋', evaluation: 1, effect: { koWinRate: 1.5 }, note: '試合で相手からダウンを奪う確率が1.5倍' },
      { key: 'zoneBody', label: 'ゾーン体質', evaluation: 1, effect: { zoneRate: 2 }, note: 'ドパゾーンに入る確率が2倍' },
      // 名前は回17b で「伸びしろ無限」から替えた（D-156 (2)。素質の天井の「伸びしろ」と紛れるため）。キーと効きは同じ（保存の記録はキーで読む）
      { key: 'noCeiling', label: '高みへの伸び', evaluation: 1, effect: { ignoreHalfGrowth: true }, note: '能力80以上でも伸びが半分にならない（素質の天井では止まる）' },
      { key: 'weightMaster', label: '減量の達人', evaluation: 0.5, effect: { noDownPenalty: true }, note: '階級を下げるペナルティがなくなる' },
      { key: 'headliner', label: '興行の目玉', evaluation: 1, effect: { matchmaking: 1.4, evaluationBonus: 2 } }, // note は下で effect.matchmaking から作る（E24）
      { key: 'gymFace', label: 'ジムの看板', evaluation: 1, effect: { seniorBonus: 0.02 }, note: '先輩になったとき、成長ボーナスが+2%' },
    ],
    minus: [
      { key: 'glassHands', label: 'ガラスの拳', evaluation: -1, effect: { handInjuryRate: 0.08 }, note: '毎期8%で手を痛め、次の期の試合がなくなる' },
      { key: 'chokeUp', label: '本番に弱い', evaluation: -1, effect: { bigFightPower: -4 }, note: 'ランキング戦と王座戦で、実力を出し切れない' },
      { key: 'wildSwing', label: '大振り', evaluation: -1, effect: { koWinRate: 1.3, koLossRate: 1.5 }, note: 'ダウンを奪う確率が1.3倍、ダウンする確率が1.5倍' },
      { key: 'fragile', label: '傷つきやすい', evaluation: -1, effect: { injuryRate: 1.5 }, note: '怪我の抽選が1.5倍' },
      { key: 'weightTrouble', label: '減量苦', evaluation: -1, effect: { downPenaltyMultiplier: 2 }, note: '階級を下げるペナルティが2倍' },
    ],
    // 開眼の抽選（節目ごと）。克服 → 開眼 → 継承 の順に行う
    insight: { normalRate: 0.15, rareRate: 0.05 },
    overcomeRate: 0.2, // マイナス能力を克服する確率（持っているものごとに別々）
    // 節目（企画書「手に入れ方」）
    milestones: ['highschoolEnd', 'proTestPass', 'classB', 'classA', 'ranked', 'titleWin'],
    // 特殊能力の種類の表示名（キーは view.perks[].kind。docs/api.md 7節 E6。T-220）
    kindLabels: { talent: '特殊能力', rare: 'レア', minus: 'マイナス' },
  };

  // 特殊能力の説明のうち、内部の点数（試合力・評価）の言葉を使わない言い方にしたもの（docs/api.md 7節 E24。T-224。
  // D-068 (1)。企画書 U9）。大舞台の男・本番に弱いは上の表に直に書いた（+4・−4 は試合力の点数そのものなので数を出さない）。
  // 興行の目玉の倍率は effect.matchmaking から作り、数を2か所に書かない
  (function () {
    const headliner = perks.rare.find((p) => p.key === 'headliner');
    headliner.note = 'マッチメイクが' + headliner.effect.matchmaking + '倍。昇格とランカー入りでも目に留まりやすい';
  })();

  // 〇〇の才の説明（docs/api.md 7節 E6。T-220）。「{能力名}の{大の役名}以上の確率が{倍率}倍」。
  // 能力名は abilities、大の役名は reel.tiers の reel.bigTierFrom、倍率は perks.talentBigMultiplier から作り、
  // 数を2か所に書かない（view.perks[].note はここを写す）
  (function () {
    const bigTier = reel.tiers.find((t) => t.key === reel.bigTierFrom);
    for (const t of perks.talents) {
      const ability = abilities.find((a) => a.key === t.ability);
      t.note = ability.label + 'の' + bigTier.label + '以上の確率が' + perks.talentBigMultiplier + '倍';
    }
  })();

  // =========================================================================
  // 先輩（企画書「先輩（ジムのチームメイト）」）
  // =========================================================================
  const seniors = {
    max: 3,
    // 3人合計の上限（前の totalCap 0.15）と試合力の上限（前の fightPowerCap 3）は M6 の T-603 で鍵ごと消した
    // （企画書11節。ユーザーの意見 D-142 (4)「同僚連れて行った時の上限は不要」。docs/api.md 7節 M6-3）
    // 評価ランクごとの1人あたりの成長ボーナス
    bonusByRank: { S: 0.05, A: 0.04, B: 0.03, C: 0.02, D: 0.01, E: 0.01, F: 0.01, G: 0.01 },
    // 相性の倍率
    affinity: [
      { key: 'sameStyleNearClass', label: '同じスタイルで、階級が1つ以内', rate: 1.5 },
      { key: 'sameStyle', label: '同じスタイル', rate: 1.2 },
      { key: 'nearClass', label: 'スタイルが違い、階級が1つ以内', rate: 0.9 },
      { key: 'other', label: 'スタイルも階級も違う', rate: 0.6 },
    ],
    // スパーの質で試合力も上がる：合計のボーナス（%）× 0.2（上限なし。M6 の T-603）
    fightPowerPerPercent: 0.2,
    // 評価ランクのもとになる補正（企画書「成長ボーナス」）
    evaluationBonus: {
      // world は T-117 で 8 から下げた（I11：世界と国内の差を8以内にする）
      // 3つの王座の補正は T-117 でそろえた（I11）。世界 8 / 環太平洋 5 / 国内 3 では、
      // 世界まで行った選手の引退時の総合の高さと重なって、国内との差が8を超えた。
      // ルートの違いは「引退時の総合」と「通算の防衛回数」で付ける
      byBestTitle: { world: 4, pacific: 4, domestic: 4, ranked: -2, none: -5 },
      // perDefense と defenseCap は T-117 で大きく上げた（I11）。企画書の「1回ごとに+1、
      // 上限+5」では、返上して世界まで行った選手の引退時の総合の高さに国内王者が追いつけず、
      // 3ルートの評価の差が8を超えた。防衛を重ねた国内王者も、同じくらい良い先輩になる形にする
      perDefense: 4,
      defenseCap: 16,
      honorableRetire: 3, // 勇退した
    },
    // 特殊能力の継承
    inherit: { base: 0.15, sameStyle: 0.10, worldChampion: 0.05, perSeniorPerRun: 1 },
  };

  // =========================================================================
  // キャリア（企画書「キャリアの進み方」）
  // =========================================================================
  const career = {
    // 年表（企画書「年表」）。1期＝半年
    startAge: 16,
    highschoolTerms: 6, // 高校3年 × 2期
    // 高校を出たあと、プロになる前の級の言葉（企画書4節。docs/api.md 7節 E58。M7 の T-727。D-198 (5)）
    traineeLabel: '練習生',
    termsPerYear: 2,
    proStartAge: 18,
    hardRetireAge: 36, // 年齢上限（最後の歯止め）
    // プロテスト
    // resultLabels：プロテストの結果の札（docs/api.md 7節 E30。T-307。D-059・D-083）。キーは protest の札の data-result
    proTest: { passTotal: 40, maxAttempts: 3, resultLabels: { pass: '合格', exempt: '免除', fail: '不合格' } },
    // 級と昇格
    classes: [
      { key: 'c', label: 'C級（4回戦）', fight: 'c4', promote: { wins: 3, koWins: 2 } },
      { key: 'b', label: 'B級（6回戦）', fight: 'b6', promote: { wins: 3, evaluation: 52 } },
      { key: 'a', label: 'A級（8〜10回戦）', fight: 'a10', promote: null },
    ],
    rankedEntry: { evaluation: 62, noLossInLast: 2 }, // 国内ランカー入り（企画書のまま）
    // 評価の点数（企画書「総合と評価」）。
    // 全能力の平均 ×0.5 ＋ 上位2能力の平均 ×0.5 ＋ 戦績の実績 ＋ ジムの注目度 ＋ 特殊能力
    evaluation: {
      averageWeight: 0.5,
      topCount: 2,
      topWeight: 0.5,
      perWin: 0.5,
      perKoWin: 0.3,
      perStreak: 0.4,
      perLoss: -0.8,
      perAmateurStage: 1.0, // アマの段の評価（amateur.stages[].evaluation）をそのまま足す倍率
      recordCap: 12, // 戦績の実績の上限
      recordFloor: -8, // 戦績の実績の下限
    },
    // 引退勧告の条件1「評価がその級の基準を下回る」の基準（段階ごと）
    adviceEvaluationBase: { highschool: 0, cb: 44, a: 56, ranked: 62 },
    // ランキング（圏外と1〜10位）
    ranking: {
      entryPosition: 10,
      top: 1,
      challengeFrom: 3, // 3位以内で王座挑戦の抽選に入る
      // M6 の回10b で 0.25・0.5 から 0.4・0.7 にした（D-149 (5)。釣り合う相手を入れたぶん、I1・I2・I14 を戻すため）
      challengeRate: 0.4, // ジムの matchmaking 倍率を掛ける
      challengeRateAtTop: 0.7, // 1位のとき
      // 相手の試合力は、上位に行くほど強くなる（企画書「勝敗の決め方」の「ランキング」の項）
      // 10位で +1×perStep、1位で +10×perStep
      opponentPerStep: 0.8,
      // 画面の上の帯に出す4段階
      stages: ['圏外', 'ランカー', '挑戦圏', '指名挑戦者'],
    },
    // 王座（企画書「王座」）
    titles: [
      { key: 'domestic', label: '国内王座', fight: 'titleDomestic', wall: 'domesticWall', next: 'pacific' },
      { key: 'pacific', label: '環太平洋王座', fight: 'titlePacific', wall: 'pacificWall', next: 'world' },
      { key: 'world', label: '世界王座', fight: 'titleWorld', wall: 'worldWall', next: null },
    ],
    // 王座に届かなかった最高位の言い方（bestTitle が 'ranked' / 'none'）。結果カードと
    // 先輩選択の bestTitleLabel がここから引く（docs/api.md 7節 E8。T-220）
    belowTitleLabels: { ranked: '国内ランカー', none: 'ランカーに届かず' },
    // 試合なしの理由の言い方（docs/api.md 7節 E16。T-222。D-065）。キーは fightResult（result: 'noFight'）の
    // reason と view.condition.noFight のとる値。retake 以外は元の言葉（立場の名前、試合のなくなる
    // 怪我の重さの言い方、ガラスの拳の名前）から引き、言葉を2か所に書かない
    noFightLabels: {
      buried: gymRank.buried.label,
      injury: injury.severity.find((s) => s.noFight).label,
      hand: perks.minus.find((p) => p.key === 'glassHands').label,
      retake: 'プロテストの再受験',
    },
    // 次の試合の場所の「試合なし」の予告（D-153・D-157 (3)。回17b。M6 の T-611 の練習の画面の「次の試合 試合なし（序列が埋もれ）」。
    // 画面は config から引く）：none は試合がないことの言い方、buried は埋もれで試合がないときの理由の言い方（立場の名前 gymRank.buried から作る）
    noFightNextLabels: { none: '試合なし', buried: '序列が' + gymRank.buried.label },
    // 王座を持っている間、王座を持って終えた期の数（career.titleTerms）で何期ごとに
    // 選択（防衛／返上して上へ／階級／勇退）を出し直すか（D-056。防衛の回数ではなく期の数で数える）。
    // 0 なら出し直さない。毎期は聞かない（企画書 V2）が、0 にすると道が閉じる。
    // T-501 で 2 から 4 にした（PO の決定 D-135 (1)(c)）。2 だと初めての王座で獲った期と次の期に続けて出て
    // （王座経験者の 93.7%）、聞く回数が多かった。4 で 9.7%（T-511 の測り）。不変条件は変わらない
    titleChoiceEvery: 4,
    // 再起戦（企画書8節。D-144 (4)。docs/api.md 7節 M6-6。M6 の T-604b）：王座戦（挑戦。防衛戦でない）に負けたら、
    // プロの試合にこの数だけ勝つまで挑戦の声の抽選をしない（state.career.comebackLeft）。0 で切る。測りは T-607
    comebackWins: 1,
    // 再起戦のあいだの呼び方（D-153・D-157 (3)。回17b。帯の札「再起戦 あと1勝」の名前。画面は config から引く）
    comebackLabel: '再起戦',
    // 勇退の条件（どちらかを満たす）
    honorableRetire: { minAge: 28, minDefenses: 3 },
    // トレーナーからの引退勧告（企画書「トレーナーからの引退勧告」）
    advice: {
      maxRefusals: 3, // 3回断るとジムを離れて引退
      conditions: [
        // losingStreak の note は T-224 で、内部の点数（評価）の言葉を使わない言い方にした（docs/api.md 7節 E24。D-068 (1)）
        // 連敗の数は M6 の回10b からモードごとの modes[].adviceLosingStreak で読む（D-149 (4)。noWin の terms と adviceNoWinTerms と同じ形）。
        // losingStreak・noWin・oldNoTitle の note は T-522 で、モードで変わる数（連敗の数・年齢・期の数）を持たない言い方にした
        // （D-182 (3)・D-184 (3)。前は「2連敗以上で、…」「25歳以上で、2期続けて勝ちがない」「26歳以上で、王座を保持していない」で、
        // 接待でも通常の数が出ていた）。oldNoTitle は王座を失った元王者にも出るので「王座を持っていない」の向き。
        // losingStreak の streak（前の note の「2連敗」の元の値。どこからも読まれていなかった）は T-522 で消した
        { key: 'losingStreak', note: '連敗が続き、その級で通用する力が見えない' },
        // 年齢は T-117 で 28→26、30→28 に下げた。28歳・30歳では1プレイが25スピンを超え、
        // I12（中央値16〜22）と I13（引退年齢の中央値26〜30）を外れる
        { key: 'noWin', note: '年齢を重ね、勝てない期が続いている', age: 25, terms: 2 },
        { key: 'oldNoTitle', note: '年齢を重ね、王座を持っていない', age: 26 },
        { key: 'declined', note: '劣化で総合がピーク時より15以上下がった', dropFromPeak: 15 },
      ],
      hopelessRate: 0.05, // 2期続けてこの見込み未満なら「もう声はかからない」と言い切る
      hopelessTerms: 2, // 上の「2期続けて」の期の数（T-202 の E2。今期を含む）
    },
    // 30歳を過ぎた王者への引退勧告（ユーザーの決定、2026-12-08）。
    // 成績が落ちたからではなく、年齢と体のためにトレーナーが声をかける。
    // 受ければ「勇退」（花道）として扱い、ふつうの勧告（advised）にはしない。
    // every は何年ごとに声をかけるか（毎期は聞かない）
    championAdvice: {
      age: 30,
      everyYears: 1,
      note: '年齢と体のため、そろそろ潮時だとトレーナーが勧める',
    },
    // 引退の形（保存するかどうか）。ドクターストップだけ保存しない
    endings: [
      { key: 'honorable', label: '勇退', saved: true },
      { key: 'advised', label: '引退勧告を受けた', saved: true },
      { key: 'quit', label: '自分でやめた', saved: true },
      { key: 'gymLeft', label: 'ジムを離れた', saved: true },
      { key: 'proTestFailed', label: 'プロテストに通らなかった', saved: true },
      { key: 'ageLimit', label: '年齢上限', saved: true },
      { key: 'doctorStop', label: 'ドクターストップ', saved: false },
    ],
  };

  // 圏外の言い方（docs/api.md 7節 E29。T-307）。結果カードのランキングの推移の pos 0。
  // ranking.stages の先頭と同じ言葉なので、そこから作る（言葉を2か所に書かない）
  career.ranking.unrankedLabel = career.ranking.stages[0];

  // アマの大会で得たプロのライセンスの言い方（docs/api.md 7節 E21。T-224）。キーは amateur.stages[].license と
  // amateur.twoNationalWinsLicense のとる値（fightResult.license）。classB・classA は career.classes の label に
  // 「から」を付けて作り、級の名前を2か所に書かない（career は amateur より後で決まるので、ここで足す）
  amateur.licenseLabels = {
    testExempt: 'プロテスト免除',
    classB: career.classes.find((c) => c.key === 'b').label + 'から',
    classA: career.classes.find((c) => c.key === 'a').label + 'から',
  };

  // 年齢と劣化（企画書「年齢と劣化」）
  // 劣化はテクニックに効かせない（技術は落ちにくいという設定）
  const aging = {
    declineStartAge: 26, // モードごとの値は modes.declineStartAge
    byAge: [
      { from: 16, trainingRate: 1.0, decline: null },
      { from: 26, trainingRate: 0.9, decline: null },
      { from: 28, trainingRate: 0.7, decline: { speed: -1, stamina: -1 } },
      { from: 30, trainingRate: 0.5, decline: { speed: -2, stamina: -2, recovery: -2, power: -1, defense: -1, toughness: -1 } },
      { from: 32, trainingRate: 0.3, decline: { speed: -2, stamina: -2, recovery: -2, power: -2, toughness: -2, defense: -1 } },
      { from: 34, trainingRate: 0.2, decline: { speed: -3, stamina: -3, recovery: -3, power: -3, toughness: -3, defense: -3 } },
    ],
    noDecline: ['technique'],
  };

  // =========================================================================
  // 素質の天井（企画書3節「素質の天井」・7節。D-142 (2)・D-144 (2)(3)。docs/api.md 7節 M6-2。T-603）
  // 値は T-601 の推奨の組 R（docs/backlog.md M6 の「回1・回2 の測りの数」）。最後の合わせは T-607
  // =========================================================================
  const ceilings = {
    // 別の流れの乱数（Dopa.rng.create(seed ^ salt)）で、選手作成の最後に7つ引く。本の乱数（state.rng）からは引かない
    salt: 0x6365696c,
    // 天井の帯 [下, 上]（帯の中で整数を1つ抽選）。企画書3節：得意 92〜100、ふつう 80〜90、苦手寄り 68〜78、苦手 64〜76
    bands: { strong: [92, 100], normal: [80, 90], weakish: [68, 78], weak: [64, 76] },
    // 帯ごとの伸びの倍率（練習と試合の伸びの両方。企画書7節の「素質」）。
    // M6 の T-607 で苦手寄りを 0.9 から 0.85 にした（苦手寄りはファイターだけが使う。I18 の通常のファイターが 15.01〔下限15〕で、
    // ほかのシードの組では 14.6〜14.8 と下回った。0.85 で 16.1〜16.5。帯も 66〜76 に下げると 16.8〜17.2 になるが、
    // I19 の接待の最高−最低の中央値が別のシードの組で 30〔上限〕に着いたので、帯は動かさない）
    rates: { strong: 1.1, normal: 1.0, weakish: 0.85, weak: 0.75 },
    // スタイルごとの7能力の帯（企画書3節の表）
    byStyle: {
      fighter: { power: 'strong', toughness: 'normal', stamina: 'normal', recovery: 'normal', technique: 'weakish', speed: 'weakish', defense: 'weakish' },
      boxer: { speed: 'strong', technique: 'strong', defense: 'normal', recovery: 'normal', stamina: 'weak', power: 'weak', toughness: 'weak' },
      boxerFighter: { technique: 'strong', stamina: 'strong', power: 'normal', speed: 'normal', defense: 'normal', toughness: 'weak', recovery: 'weak' },
    },
    growthType: { early: -3, normal: 0, late: 3 }, // 成長型の補正（早熟 −3、晩成 +3）
    talent: 5, // 〇〇の才を持っている間、その能力の天井 +5（あとで覚えたときも、その時から）
    // 天井までの残りがこれより小さければ「着いた」とみなす（D-198 (4)。能力は小数の足し算なので、72.99999999999999 のような端数が残る）
    eps: 1e-9,
    // 天井に着いていたリールの「素の伸び×倍率の合計」（帯の倍率と半減の前）のこの割合を、
    // 天井までの残りがいちばん大きい能力へ回す（あふれ。7本のリールのあとに足す）
    overflowRate: 0.5,
    // 特大以上の当たりの下限（役のキー → 最低の伸び。倍率をかけたあと。天井の手前だけ）
    floors: { huge: 1, superHuge: 2, dopa: 3 },
    // 伸びしろの細かい段（D-156 (1)。docs/api.md 7節 M6-2 の ceilingRank。回17b）。判定に使う天井（画面と同じ切り捨て）が
    // min 以上なら、その字。上から順に見る。どれにも当たらなければ ranks（能力のランク G〜A）の字。今の能力のランク（ranks）は変えない。
    // 字の一覧は、ここの字と、ranks のうち min がここの最後の min より小さいもの（SS・S+・S・A・B・…・G の順に強い）。
    // 選手作成の結果（モードごとに7能力×3スタイル×3000人。回17b の測り）：通常 得意 SS 83%・S+ 17%、ふつう SS 4%・S+ 43%・S 51%・A 3%、
    // 接待 得意 SS 26%・S+ 64%・S 10%、ふつう S+ 6%・S 58%・A 36%
    rankSteps: [
      { rank: 'SS', min: 95 },
      { rank: 'S+', min: 88 },
      { rank: 'S', min: 80 },
    ],
    // 天井が分かる境（企画書3節「素質の天井」。D-188 (3)。docs/api.md 7節 E48。T-705）：天井までの残りが within 以内、
    // または値が from 以上（どちらも小数のまま比べる）。実機の感想で変えてよい
    reveal: { within: 10, from: 80 },
    // 画面の言葉（D-153・D-157 (3)。回17b。画面は config から引く）：label は天井のランクの名前「伸びしろ」、maxLabel は天井に着いた能力
    // （atCeiling）の印、overflowLabel はあふれ（reelStopped.overflow）の札、bandLabels は素質の帯（bands のキー）の名前。
    // 帯の normal は企画書3節では「ふつう」だが、ジムの抽選の札（gyms の lottery の tag「ふつう」）と同じ字になるので「標準」と言う
    label: '伸びしろ',
    maxLabel: 'MAX',
    overflowLabel: 'あふれ',
    bandLabels: { strong: '得意', normal: '標準', weakish: '苦手寄り', weak: '苦手' },
    // view.abilities[].potential の言葉（E48。T-705）：unknownLabel はまだ分からない天井（null）、freshLabel は分かった期の印（fresh）
    unknownLabel: '？',
    freshLabel: '上限が見えた',
  };

  // =========================================================================
  // 難易度モード（企画書14節「難易度モード」。M6 の T-603 で通常と接待の2つにした。D-142 (1)・D-144 (8)。
  // キーは normal・veryEasy のまま、veryEasy を「接待」と呼ぶ。前の接待（easy）は下の legacyModes に移した）
  // =========================================================================
  const modes = [
    {
      key: 'normal',
      label: '通常',
      hugeMultiplier: 1.0,
      zoneRate: 0.12,
      growthRate: 1.0,
      ceilingOffset: 2, // 素質の天井の補正（企画書3節・14節。D-144 (2)）
      ceilingGenius: 5, // 天才型の天井の補正（企画書3節）
      // 相手の試合力の補正（試合の種類のキー → 値。表にない種類は 0）。M6 の T-604b で一律の opponentOffset から替えた
      // （企画書14節。D-144 (4)(5)。docs/api.md 7節 M6-6）。引く口は Dopa.fight.modeOffset
      opponentOffsetByKind: { rankingBout: 0, titleDomestic: 0, titlePacific: 0, titleWorld: 0, defense: 0 },
      injuryRate: 1.0,
      severeInjury: true,
      proTestTotal: 28, // T-117 で 40 から下げた（役の確率を下げたぶん、18歳の総合が上がらない）
      declineStartAge: 26,
      adviceAgeOffset: 0,
      adviceNoWinTerms: 2,
      // 勧告の条件 losingStreak の連敗の数（企画書「トレーナーからの引退勧告」。D-149 (4)。M6 の回10b で口を足した。
      // 前は career.advice.conditions の losingStreak.streak〔2〕を両モードで読んでいた）
      adviceLosingStreak: 2,
      geniusRate: 0.02,
      geniusBonus: 10,
      geniusHugeMultiplier: 1.5,
      note: '当たりは控えめだが、いちばん強い選手が作れる',
    },
    {
      key: 'veryEasy',
      label: '接待', // M6 の T-603 で「超接待」から改めた（D-144 (8)）
      hugeMultiplier: 2.5,
      zoneRate: 0.30,
      // M6 の T-603 で 0.9 → 0.8（企画書14節。T-601 の組 R。D-144 (2)）。能力の上限（75）は消し、小粒さは素質の天井で作る
      growthRate: 0.8,
      ceilingOffset: -4, // 素質の天井の補正（企画書3節・14節。D-144 (2)）
      ceilingGenius: 0, // 接待の天才型は天井を上げない（企画書3節。T-601：+5 では I3 が不合格）
      // 相手の試合力の補正（試合の種類のキー → 値）。M6 の T-604b で一律の −12 から替えた（企画書14節。D-144 (4)(5)）。
      // 接待の下駄は上に行くほど小さく、世界の相手はどのモードでもほぼ同じ。最後の合わせは T-607
      // M6 の回10b で D-149 (3)(4)(5) の始めの値にした（前は rankingBout −4・titleWorld −4・defense −4、c4・b6 はなし）：
      // 4回戦 −6・6回戦 −3（接待の20歳引退を減らす）、ランキング戦 0（釣り合う相手を入れた）、世界 −2、防衛 0
      // 回10c（T-607 の2回目）：国内 −12 → −11（国内王座戦の相手を 77→76 にしたぶん。接待の国内王座戦の相手は 65 のまま）、
      // 世界 −2 → −2.5（D-149 (3) の幅の端。I10 の主〔接待のオールA以上の世界35%以上〕を保つため。釣り合う相手・技の率・連敗の数のあと、
      // −2 では別のシードの組で 33.9%）
      // M7 の T-721 の合わせ込み：世界 −2.5 → −3.25（町ジムの世界が敵地になり、I10 の主〔接待のオールA以上の世界35%以上〕が
      // 33.7% に下がったため。D-195 (1)）。D-149 (3) の幅（−2〜−2.5）と D-151 (2)（−3 にはしない）は、ここだけ PO が替えた（D-198 (3)）
      opponentOffsetByKind: { c4: -6, b6: -3, rankingBout: 0, titleDomestic: -11, titlePacific: -6, titleWorld: -3.25, defense: 0 },
      injuryRate: 0.5,
      severeInjury: false, // 重傷（ドクターストップ）が出ない（ユーザーの指示、2026-12-08）
      proTestTotal: 20, // T-117 で 30 から下げた（役の確率を下げたぶん、18歳の総合が上がらない）
      declineStartAge: 30,
      adviceAgeOffset: 4,
      adviceNoWinTerms: 4,
      // 勧告の条件 losingStreak の連敗の数（D-149 (4)。M6 の回10b で口を足した。値の合わせは回10c：
      // 接待の20歳以下の引退が5%を超えるか I2 が82%を割るなら3にしてよい）。回10c で 2 から 3 にした
      // （2 のままでは接待の20歳以下の引退が 5.8%〔別のシードの組 5.3%〕で5%を超えた。3 で 2.3%〔2.0%〕、I2 は 82.0%→84.1%）
      adviceLosingStreak: 3,
      geniusRate: 0.20,
      geniusBonus: 5, // 中身は控えめ。画面では同じ「天才型」と表示する
      geniusHugeMultiplier: 1.2,
      note: '王座を獲りやすく、ドクターストップで終わらない。代わりに、育つ選手は小粒になる',
    },
  ];

  // 前のモード（docs/api.md 7節 M6-1）。選べない。モードの値（成長・相手など）は持たない。
  // 古い記録の名前（Dopa.save.modeLabel）と、create・chooseMode・Dopa.sim の読み替え（Dopa.util.resolveMode）に使う
  const legacyModes = [{ key: 'easy', label: '旧接待', replacedBy: 'veryEasy' }];

  // =========================================================================
  // 記録と称号（企画書「記録と称号」）
  // =========================================================================
  // 称号の名前・説明・条件は、この config を正とする（企画書には表を載せない）。
  // cond は engine が読む条件。1つの選手に出る称号は上から順に見て最大3つまで
  const result = {
    maxTitles: 3,
    // 二つ名（企画書「記録と称号」）。連勝やKO率に応じて自動で付く。
    // 上から順に見て、最初に当たったものを使う。当たらなければ二つ名なし
    nicknames: [
      { key: 'thunder', label: '雷電', cond: { koRate: 0.7, minFights: 8 } },
      { key: 'gale', label: '疾風', cond: { streak: 10 } },
      { key: 'wall', label: '鉄壁', cond: { ability: 'defense', min: 75 } },
      { key: 'anvil', label: '不倒', cond: { ability: 'toughness', min: 75 } },
      { key: 'blade', label: '妙手', cond: { ability: 'technique', min: 75 } },
      { key: 'furnace', label: '不屈', cond: { refusedAdvice: 1 } },
      { key: 'veteran', label: '歴戦', cond: { minFights: 25 } },
    ],
    titles: [
      { key: 'worldChampion', label: '世界王者', note: '世界王座を獲った', cond: { bestTitle: 'world' } },
      { key: 'pacificChampion', label: '環太平洋王者', note: '環太平洋王座を獲った', cond: { bestTitle: 'pacific' } },
      { key: 'domesticChampion', label: '国内王者', note: '国内王座を獲った', cond: { bestTitle: 'domestic' } },
      { key: 'ironChampion', label: '鉄壁の王者', note: '通算で5度以上防衛した', cond: { defenses: 5 } },
      { key: 'longReign', label: '長期政権', note: '通算で10度以上防衛した', cond: { defenses: 10 } },
      { key: 'twoDivision', label: '2階級制覇', note: '別の階級で王座を2つ以上獲った', cond: { titleClasses: 2 } },
      { key: 'undefeated', label: '無敗', note: '1敗もせずに引退した', cond: { losses: 0, minFights: 10 } },
      { key: 'koArtist', label: 'KOアーティスト', note: 'KO勝ちが10以上', cond: { koWins: 10 } },
      // note は T-522 で、王座を持ったままに限らない言い方にした（元王者の自分でやめる・勧告を受けるも勇退。D-182 (1)。前は「王座を持ったまま自分で引退を選んだ」）
      { key: 'honorable', always: true, label: '勇退', note: '王座を獲ったあと、花道を選んで引退した', cond: { ending: 'honorable' } },
      { key: 'unbroken', label: '不屈', note: '引退勧告を断って、そのあと勝った', cond: { refusedAdvice: 1, winAfterRefusal: true } },
      { key: 'lateBloomer', label: '遅咲き', note: '28歳以上で初めて王座を獲った', cond: { firstTitleAge: 28 } },
      { key: 'regret', always: true, label: '無念', note: 'ドクターストップで引退した', cond: { ending: 'doctorStop' } },
      { key: 'bestTotal', label: '最高総合更新', note: '名鑑の最高総合を更新した', cond: { recordBestTotal: true } },
      { key: 'bestStreak', label: '連勝記録更新', note: '名鑑の最長連勝を更新した', cond: { recordBestStreak: true } },
    ],
  };

  // =========================================================================
  // 目標・次の試合・ピンチ・前の期のまとめ（docs/api.md 7節 E36〜E40。T-512。D-138〜D-140）
  // =========================================================================
  // 画面が「いま何を目指しているか」「次の試合に何が懸かるか」「危ない状態」「前の期に起きたこと」を、
  // ルールを持たずに描けるように、エンジンが view に出す値の言葉としきい値。言葉は docs/api.md E36〜E40 の表のもの
  // （PM が決めた。暫定。PO が変えてよい）。{…} はエンジンが値を入れる所。級・王座・試合の結果・重さの言い方は
  // 今の config の label から引き、ここに書かない。評価の点数と基準は、どの言葉にもしきい値にも入れない（企画書 U9。D-140 (1)）
  const outlook = {
    // E36 view.goal の label（目標の言い方）。{class} は次の級の label、{n} は ranking.challengeFrom、{title} は王座の label
    goalLabels: {
      proTest: 'プロテスト',
      // アマの実績でプロテストが免除になるとき（goal.exempt が true。docs/api.md 7節 E47。M6 の T-606。M5 の回14 の宿題）
      proTestExempt: 'プロテスト免除',
      promote: '{class}に昇格',
      ranked: '国内ランカー入り',
      challengeZone: '挑戦圏（{n}位以内）',
      challenge: '王座挑戦の声',
      titleFight: '{title}を獲る',
      moveUp: '{title}へ',
      defend: '防衛を重ねる',
    },
    // E47 view.career.badge の label（王者・ランカー。M6 の T-606）
    badgeLabels: { champion: '王者', ranked: 'ランカー' },
    // 練習の画面の上の帯の名札（D-153・D-157 (3)。M6 の T-609 のレビュー 2-21。回17b。画面は config から引く）：
    // stage は帯の4行目の段階（view.progress.stage）の名札、boost は練習の伸びの倍率の名札（ジムの序列の画面・怪我の知らせとも同じ言葉）
    stripLabels: { stage: 'ランキング', boost: '練習の伸び' },
    // E36 goal.steps の kind ごとの単位（距離の数のあとに画面が付ける字。つなぎの「あと」は画面が持つ。D-100 (8) と同じ扱い）。
    // terms は goal.termsLeft・deadline.termsLeft・nextChoiceIn に付ける
    stepUnits: { wins: '勝', koWins: 'KO', noLoss: '戦', rank: '位', terms: '期' },
    // E36 goal.ladder の短い言い方。級は career.classes の label の括弧の前、ランカー・挑戦圏は ranking.stages、
    // 国内王座は titles の label から作る（下で足す）。環太平洋・世界は王座の label を短くした言い方で、ここにだけ置く
    ladderLabels: { highschool: '高校', pacific: '環太平洋', world: '世界' },
    // E37・E38 の stakes の label。{n} は通算の防衛の回数、{class} は昇格先の級の label。
    // promoteKo・challengeZoneKo は koOnly が真のときの言い方
    stakeLabels: {
      title: '勝てば王者',
      defense: '勝てば{n}度目の防衛',
      promote: '勝てば{class}に昇格',
      promoteKo: 'KOで勝てば{class}に昇格',
      ranked: '勝てばランカー入り',
      challengeZone: '勝てば挑戦圏',
      challengeZoneKo: 'KOで勝てば挑戦圏',
      adviceRisk: '負けると引退勧告のおそれ',
    },
    // 大一番（E37・E38 の big）にする懸かるもの
    bigStakes: ['title', 'promote', 'ranked'],
    // 大一番の札の言葉
    bigLabel: '大一番',
    // E38：大一番に負けた（勝てなかった）ときの言葉「{懸かったもの}ならず」
    missed: { title: '王座ならず', promote: '昇格ならず', ranked: 'ランカー入りならず' },
    // E39 view.danger の label。{age} は勧告の年齢、{n} は期の数・回数・下がった総合
    dangerLabels: {
      adviceOnLoss: '次に負けると引退勧告のおそれ',
      deadline: '王座のないまま{age}歳になると引退勧告 あと{n}期',
      deadlineNow: '毎期、引退勧告が来る',
      refusals: '勧告をあと{n}回断るとジムを離れる',
      hopeless: '挑戦の見込みが細い',
      declining: 'ピークから総合が{n}下がった',
      defenseHard: '防衛が苦しくなってきた',
      injuryRisk: '怪我をしやすい状態',
    },
    // ピンチの札の言葉（danger.level が pinch のとき）
    pinchLabel: 'ピンチ',
    // deadline：勧告の年齢まで「あと何期」から warn にするか、pinch にするか（termsLeft がこの値以下）
    // M6 の T-607 で deadlineWarnTerms を 4 から 2 にした（I21：練習の帯に注意かピンチが出る期を25%以下に。4 では通常の
    // deadline だけで 17.0% の期に出ていた。2 で 9.3%）
    deadlineWarnTerms: 2,
    deadlinePinchTerms: 1,
    // refusals：断れる残りの回数がこの値以下で pinch（ほかは warn）
    refusalsPinchLeft: 1,
    // defenseHard：次の防衛戦の勝率の目安（E1 の defend の chance と同じ作り）がこの値未満で warn
    defenseHardRate: 0.5,
    // declining：総合がピークからこの値以上下がり、かつ前の期に劣化で能力が実際に下がったとき warn（勧告の条件4 の dropFromPeak は 15）。
    // 「実際に下がった」は、劣化の年齢の期に、劣化のかかる能力のどれかが期の初めより下がった（画面と同じ切り捨て。M6 の T-606。D-144 (11)）
    declineWarn: 5,
    // injuryRisk：その期の怪我の確率（Dopa.injury.chance の練習と、試合のある期は試合〔結果の倍率は入れない〕を
    // 合わせた「どちらかで怪我をする」確率）がこの値以上で warn。確率の数・重さの言い方・部位は view に入れない。
    // M6 の T-606 でモード別にした（D-144 (11)。docs/api.md 7節 M6-8）。各モードで立つ期が15%以下になる値。
    // T-606 の測り（各モード4000人の I12 と同じ通し〔先輩なし・勧告は受ける〕の局面 term の期。通常 76568・接待 87375）：
    // 値の分布は通常 中央値 0.062・90%点 0.130、接待 中央値 0.033・90%点 0.065。立つ期は 通常 0.125 で 11.6%、接待 0.062 で 12.5%
    // （T-512 の 0.07 では 通常 44.0%・接待 6.7%）
    // M6 の T-607 で 0.125・0.062 から 0.16・0.08 にした（I21。立つ期は 通常 11.6% → 2.8%、接待 12.5% → 2.9%。
    // 合わせ1 の 0.15・0.075 では通常の I21 が 24.2%〔上限25%まで 0.8pt〕）
    injuryRiskAtByMode: { normal: 0.16, veryEasy: 0.08 },
    // hopeless（挑戦の見込みが細い。M6 の T-606。D-144 (11)。docs/api.md 7節 M6-8）：見込みが hopelessRate 未満の期が
    // hopelessWarnTerms 期続いたときだけ出す。王座戦が決まっている期、連勝が hopelessQuietStreak 以上の期、
    // プロの最初の hopelessQuietProTerms 期（いまの期を含めて数える）には出さない
    // M6 の T-607 で 2 から 3 にした（I21。通常の hopeless が出る期 14.2% → 12.4%）
    hopelessWarnTerms: 3,
    hopelessQuietStreak: 2,
    hopelessQuietProTerms: 4,
    // E40 view.recap の見出し「{期の呼び方}のまとめ」と、いちばん伸びた能力の数
    recapTitle: '{term}のまとめ',
    recapTop: 2,
    // E40 recap.events の label。{class} は昇格先の級の label、{title} は王座の label。
    // injury は重さの言い方（injury.severity の label）、zone はドパゾーンの言い方（growthExtras）から引く（下で足す）
    recapEvents: {
      promoted: '{class}に昇格',
      ranked: 'ランカー入り',
      challenge: '王座挑戦の声',
      titleWon: '{title}を獲った',
      titleDefended: '{title}を防衛',
      titleLost: '{title}を失った',
      declined: '劣化',
    },
    // E50・E51 王座戦の声の見込み titleCall（docs/api.md 7節。M7 の T-706）。title は見出し、about は1割刻みの言い方（{n} は 1〜9。
    // 0 と 10 は fight.oddsText の under・over）。bands は段：同じ1割刻みの数（Dopa.outlook.tenthsOf）を上から当てる
    titleCall: {
      title: '王座戦の声',
      about: '約{n}割',
      bands: [
        { key: 'easy', label: '組みやすい', fromTenths: 5 },
        { key: 'normal', label: 'ふつう', fromTenths: 4 },
        { key: 'hard', label: '組みにくい', fromTenths: 0 },
      ],
    },
  };

  // =========================================================================
  // 解説の一言と決着のあとの一言（企画書8節「試合の前の対戦カード」。D-144 (7)。docs/api.md 7節 E43〜E45。M6 の T-606）
  // =========================================================================
  // 乱数を引かず、state の値から規則で選ぶ（同じ state なら同じ文）。{…} はエンジンが値を入れる所。
  // {odds} は下馬評の言い方（fight.oddsText。「7:3」「1割未満」）、{skill} は必殺技の label、{style} は相手のスタイルの label、
  // {opponent} は相手の名前、{n} はラウンド・防衛の回数、{class} は昇格先の級の label。内部の点数の言葉（試合力・評価）は使わない（D-068）
  const commentary = {
    // 解説の1文目（前置き）：その試合の懸かるもの（stakes の先頭）が lead.stakes にあればその文、なければ下馬評の帯（strengthBands のキー）の文
    lead: {
      stakes: {
        title: '王座がかかる一戦、下馬評は{odds}。',
        defense: '{n}度目の防衛戦、下馬評は{odds}。',
        promote: '勝てば{class}に昇格、下馬評は{odds}。',
        ranked: '勝てばランカー入り、下馬評は{odds}。',
        challengeZone: '勝てば挑戦圏、下馬評は{odds}。',
        adviceRisk: '負ければ後がない一戦、下馬評は{odds}。',
      },
      odds: {
        clear: '下馬評は{odds}の大本命。',
        favored: '下馬評は{odds}で有利。',
        even: '下馬評は{odds}の互角。',
        tough: '下馬評は{odds}で分が悪い。',
        wall: '下馬評は{odds}、大きな壁。',
      },
    },
    // 解説の2文目（見所）：order の順に条件を見て、最初に当たったもの。commentary.key はこの見所のキー
    //   comeback：下馬評の tenths が comebackTenthsAtMost 以下で、自分が必殺技を持つ（攻撃の技を先に）
    //   matchup：自分のスタイルが相手のスタイルに不利（styleMatchup.weakTo）
    //   stamina：ラウンド数が staminaRounds 以上で、スタミナ（100で切る）の差が staminaGap 以上
    //   bar：攻・守・体の棒のいちばん大きい差（同じなら攻・守・体の順）が barGap 以上
    //   skill：自分が必殺技を持つ（覚えた順の1つ目）
    //   odds：どれにも当たらない（tenths が 7 以上で favored、3 以下で tough、ほかは even）
    order: ['comeback', 'stamina', 'bar', 'matchup', 'skill', 'odds'],
    comebackTenthsAtMost: 3,
    staminaRounds: 10,
    staminaGap: 12,
    barGap: 8,
    points: {
      comeback: '{skill}で流れを変えたい。',
      matchup: '相手の{style}は相性の悪いタイプ、気は抜けない。',
      staminaLow: '長丁場、スタミナで劣るぶん前半が勝負。',
      staminaHigh: '長丁場になるほど、スタミナで勝るこちらが有利。',
      attackUp: '攻めの強さで上回る、打ち合いに持ち込みたい。',
      attackDown: '相手の攻めは強烈、守りで凌げるか。',
      defenseUp: '守りの堅さで上回る、空振りを誘いたい。',
      defenseDown: '相手の守りは堅い、手数で崩せるか。',
      bodyUp: '打たれ強さで上回る、粘り合いに持ち込みたい。',
      bodyDown: '相手は打たれ強い、決定打をどう当てるか。',
      skill: '{skill}がどこで出るかが見所。',
      favored: '実力どおりに戦えば勝てる相手。',
      even: '力は拮抗、出だしが鍵。',
      tough: '真っ向勝負では分が悪い。',
    },
    // 決着のあとの一言（fightResult.comment）：afterOrder の順に条件を見て、最初に当たったもの。当たらなければ null
    //   upset：対戦カードの下馬評の tenths が upsetWinAtMost 以下で勝った・upsetLossAtLeast 以上で負けた
    //   skill：KO・TKO で勝ち、決着のラウンドに自分の必殺技が出た
    //   koRound：KO・TKO の決着（勝ち負けで文を分ける）
    //   close：判定（引き分けを含む）で、取ったラウンドの数の差が closeRoundsAtMost 以下
    afterOrder: ['upset', 'skill', 'koRound', 'close'],
    upsetWinAtMost: 3,
    upsetLossAtLeast: 7,
    closeRoundsAtMost: 1,
    after: {
      upsetWin: '下馬評{odds}を覆す番狂わせ。',
      upsetLoss: '下馬評{odds}の本命が、まさかの敗戦。',
      skill: '{skill}が決め手になった。',
      koWin: '{n}回、{opponent}を仕留めた。',
      koLoss: '{n}回、{opponent}の前に沈んだ。',
      closeWin: '僅差の判定をものにした。',
      closeLoss: '僅差の判定に泣いた。',
      closeDraw: '一歩も譲らず、引き分け。',
    },
  };

  // 道のりの短い言い方のうち、今の config の言葉から作れるもの（言葉を2か所に書かない）
  (function () {
    for (const c of career.classes) outlook.ladderLabels[c.key] = c.label.split('（')[0];
    outlook.ladderLabels.ranked = career.ranking.stages[1];
    outlook.ladderLabels.challenge = career.ranking.stages[2];
    outlook.ladderLabels.domestic = career.titles.find((t) => t.key === 'domestic').label;
    outlook.recapEvents.zone = growthExtras.find((g) => g.key === 'zone').label;
  })();

  // =========================================================================
  Dopa.config = {
    version,
    storage,
    sound,
    ranks,
    abilities,
    abilityKeys,
    reelRows,
    abilityCap,
    halfGrowthAt,
    halfGrowthRate,
    styles,
    styleMatchup,
    physique,
    weightClasses,
    weightClassTraits,
    classShift,
    reel,
    reelMetrics,
    zone,
    create,
    growthTypes,
    growthStages,
    gyms,
    gymSelect,
    gymStars,
    gymRank,
    gymTransfer,
    training,
    growthParts,
    growthExtras,
    fight,
    skills,
    skillLabels,
    skillLines,
    skillLearn,
    amateur,
    injury,
    perks,
    seniors,
    career,
    aging,
    ceilings,
    modes,
    legacyModes,
    result,
    outlook,
    commentary,
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
