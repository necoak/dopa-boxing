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

  const abilityCap = 100; // モードごとの上限は modes.abilityCap
  const halfGrowthAt = 80; // 80以上（Sランク）のリールは伸びが半分（「伸びしろ無限」で無効）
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
    { key: 'minimum', label: 'ミニマム級', limitKg: 47.6, depth: 2, koRate: 0.7, domesticWall: 2, pacificWall: 0, worldWall: -4 },
    { key: 'fly', label: 'フライ級', limitKg: 50.8, depth: 2, koRate: 0.8, domesticWall: 2, pacificWall: 0, worldWall: -3 },
    { key: 'bantam', label: 'バンタム級', limitKg: 53.5, depth: 3, koRate: 0.9, domesticWall: 3, pacificWall: 1, worldWall: -2 },
    { key: 'feather', label: 'フェザー級', limitKg: 57.2, depth: 1, koRate: 1.0, domesticWall: 1, pacificWall: 0, worldWall: 0 },
    { key: 'light', label: 'ライト級', limitKg: 61.2, depth: 0, koRate: 1.1, domesticWall: 0, pacificWall: 1, worldWall: 3 },
    { key: 'welter', label: 'ウェルター級', limitKg: 66.7, depth: -2, koRate: 1.2, domesticWall: -2, pacificWall: 2, worldWall: 6 },
    { key: 'middle', label: 'ミドル級', limitKg: 72.6, depth: -3, koRate: 1.3, domesticWall: -3, pacificWall: 3, worldWall: 9 },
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

  // =========================================================================
  // スロットの役（企画書「スロットの役」）
  // =========================================================================
  // prob の合計は 1。補正（モード・天才型・ドパゾーン・特殊能力）を掛けたあとで1回だけ割り戻す
  const reel = {
    tiers: [
      { key: 'none', label: '伸びなし', growth: [0, 0], prob: 0.12 },
      { key: 'small', label: '小', growth: [1, 1], prob: 0.38 },
      { key: 'mid', label: '中', growth: [2, 3], prob: 0.30 },
      { key: 'big', label: '大', growth: [4, 5], prob: 0.13 },
      { key: 'huge', label: '特大', growth: [6, 8], prob: 0.05 },
      { key: 'superHuge', label: '超特大', growth: [10, 12], prob: 0.018 },
      { key: 'dopa', label: 'ドパ級', growth: [15, 20], prob: 0.002 },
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
    initialAbility: { min: 5, max: 25 }, // G か F
    styleBonus: 5, // スタイルごとの2能力に +5
    // 天才型以外の、始めから持つ特殊能力（抽選は別々）
    startPerkRate: 0.3,
    startMinusRate: 0.1,
  };

  // 成長型（企画書「成長型」）。段階ごとの伸びの倍率。プロテストのときに判明する
  const growthTypes = [
    { key: 'early', label: '早熟', rate: 0.30, byStage: { highschool: 1.3, cb: 1.1, a: 0.7, ranked: 0.5 } },
    { key: 'normal', label: '普通', rate: 0.45, byStage: { highschool: 1.0, cb: 1.2, a: 1.0, ranked: 0.8 } },
    { key: 'late', label: '晩成', rate: 0.25, byStage: { highschool: 0.8, cb: 0.9, a: 1.2, ranked: 1.3 } },
  ];

  // =========================================================================
  // ジム（企画書「ジム」）
  // =========================================================================
  // training: 序列ごとの練習の伸び（ace / second / buried）。hasRank が false なら全員 ace 扱い
  // rankThresholdOffset: 序列の基準（段階ごとの基準に足す）
  // insight: 開眼（特殊能力）の倍率。matchmaking: 王座挑戦とランキング戦の声がかかる確率の倍率
  // injury: 怪我の抽選の倍率。evaluation: 評価への補正
  const gyms = [
    {
      key: 'town',
      label: '町ジム',
      nameSuffixes: ['ボクシングジム', 'ジム'],
      always: true, // 候補に必ず1つ出る
      hasRank: true,
      rankThresholdOffset: -5,
      training: { ace: 1.1, second: 1.0, buried: 0.8 },
      insight: 1.0,
      matchmaking: 1.0,
      injury: 1.0,
      evaluation: 0,
      stars: { training: 2, insight: 2, matchmaking: 2, safety: 2 },
      note: '近所の小さなジム。会長はまじめ。全部ふつうの安全な受け皿',
    },
    {
      key: 'rich',
      label: '金満ジム',
      nameSuffixes: ['プロモーション', 'スポーツジム'],
      hasRank: true,
      rankThresholdOffset: 10,
      training: { ace: 1.35, second: 1.0, buried: 0.4 },
      insight: 0.9,
      matchmaking: 1.6,
      injury: 0.7,
      evaluation: 3,
      stars: { training: 3, insight: 2, matchmaking: 3, safety: 3 },
      note: '金があり、スター選手も何人もいる。器具も興行も最高。ただし他の選手に埋もれやすい',
    },
    {
      key: 'spirit',
      label: '根性ジム',
      nameSuffixes: ['拳闘会', '拳友会'],
      hasRank: false,
      // 練習の伸びは回復力で決まる（企画書「根性ジムの練習倍率」）
      trainingByRecovery: { base: 0.9, at: 40, perPoint: 0.010, min: 0.7, max: 1.5 },
      insight: 2.0,
      matchmaking: 0.6,
      injury: 2.0,
      evaluation: 0,
      stars: { training: null, insight: 3, matchmaking: 1, safety: 1 },
      note: '頑固な老会長のジム。金はないが王者も出している。開花が期待できるが、怪我が多くマッチメイクが弱い',
    },
    {
      key: 'science',
      label: '科学ジム',
      nameSuffixes: ['アスリートラボ', 'ボクシングラボ'],
      hasRank: false,
      training: { ace: 1.3, second: 1.3, buried: 1.3 },
      insight: 0.5,
      matchmaking: 0.9,
      injury: 0.6,
      evaluation: 1,
      stars: { training: 3, insight: 1, matchmaking: 2, safety: 3 },
      note: 'データとマシンで作る新興ジム。練習の伸びは最高だが、歴史がなく開花しにくい',
    },
    {
      key: 'nomad',
      label: '出稽古ジム',
      nameSuffixes: ['ボクシングクラブ', '拳闘倶楽部'],
      hasRank: false,
      // 毎期の当たり年の抽選（企画書「出稽古ジムの当たり年」）
      lottery: [
        { key: 'jackpot', label: '名トレーナーが出稽古に来た', rate: 0.15, training: 1.8, enterZone: true },
        { key: 'normal', label: 'ふつうの期', rate: 0.45, training: 1.0 },
        { key: 'miss', label: '会長が興行で大損した', rate: 0.40, training: 0.5 },
      ],
      insight: 2.0,
      matchmaking: 0.7,
      injury: 1.3,
      evaluation: 0,
      stars: { training: null, insight: 3, matchmaking: 1, safety: 2 },
      note: '会長が興行で当てたり大損したりする。毎期「当たり年」の抽選。ギャンブル',
    },
  ];

  const gymSelect = {
    candidates: 3, // 候補の数（town が必ず1つ、残りはランダム）
    confirmBelowRate: 0.2, // エースも二番手も20%未満のジムを選ぶときは確認（2回押し）
  };

  // ジム内の序列（企画書「ジム内の序列」）
  const gymRank = {
    // 段階ごとの基準の総合（ジムの rankThresholdOffset を足す）
    thresholdByStage: { highschool: 30, cb: 45, a: 58, ranked: 68 },
    secondOffset: -8, // エースを外したあと、二番手は「基準 −8」で判定
    // 基準ちょうどで50%、+5で約85%、−5で約15%（ロジスティック）
    logisticScale: 2.86,
    aceKeepsUntilClassUp: true, // エースは一度取れば級が上がるまで外れない
    buried: { opponentBonus: 2, noFightRate: 0.3 }, // 埋もれ：不利な相手、30%で試合が組まれない
    ace: { opponentBonus: -2 }, // エース：相手を選べる
  };

  // ジムの移籍（企画書「ジムの移籍」）
  const gymTransfer = {
    offerAt: ['proDebut', 'classA'], // 移籍の話が来る節目
    offerRate: 0.35,
    trainingRate: 0.8, // 移籍した期の練習の伸び
  };

  // =========================================================================
  // 練習の伸びの倍率（企画書「練習（スロット）の伸びの倍率」）
  // =========================================================================
  const training = {
    distrustRate: 0.9, // 引退勧告を断った回数ごとに掛ける
    injuredNextRate: 0.7, // 軽傷の翌期
    injuredMidRate: 0.5, // 中傷の期
  };

  // =========================================================================
  // 試合（企画書「試合」）
  // =========================================================================
  const fight = {
    // 勝率：試合力の差 0 で50%、+5 で約85%、−5 で約15%
    logisticScale: 2.86,
    opponentJitter: 4, // 相手の試合力の乱数 ±4
    drawRate: 0.05, // 差が小さく判定決着のとき、引き分けになる確率
    drawDiffWindow: 3, // 引き分けが出る試合力の差の幅
    // ラウンド数ごとのスタミナの重み
    staminaWeightByRounds: { 3: 0.5, 4: 0.5, 6: 0.9, 8: 1.2, 10: 1.3, 12: 1.5 },
    // 決着の形：KO の確率は「勝った側のパンチ力 − 負けた側のタフネス」と階級の koRate で決まる
    ko: { base: 0.25, perDiff: 0.01, min: 0.03, max: 0.85, tkoShare: 0.5 },
    // 試合の種類。opponent: 相手の試合力の基準。growth: その年の伸びの倍率
    kinds: [
      { key: 'amaLocal', label: '地区予選', opponent: 20, rounds: 3, growth: 0.8 },
      { key: 'amaNational', label: '全国大会', opponent: [30, 45], rounds: 3, growth: 1.0 },
      { key: 'c4', label: '4回戦', opponent: 40, rounds: 4, growth: 1.0 },
      { key: 'b6', label: '6回戦', opponent: 50, rounds: 6, growth: 1.2 },
      { key: 'a10', label: '10回戦', opponent: 58, rounds: 10, growth: 1.5 },
      { key: 'rankingBout', label: 'ランキング戦', opponent: 65, rounds: 10, growth: 1.6, big: true },
      { key: 'titleDomestic', label: '国内王座戦', opponent: 72, rounds: 12, growth: 2.0, big: true },
      { key: 'titlePacific', label: '環太平洋王座戦', opponent: 80, rounds: 12, growth: 2.0, big: true },
      { key: 'titleWorld', label: '世界王座戦', opponent: 88, rounds: 12, growth: 2.0, big: true },
      { key: 'defense', label: '防衛戦', opponent: null, rounds: 12, growth: 1.8, big: true }, // 基準はその王座の値
    ],
    defenseOpponentPerCount: 1.5, // 防衛戦：相手の試合力に「通算の防衛回数 × 1.5」
    // 結果ごとの伸び（試合の growth を掛ける前）、ランキングの動き、怪我の倍率
    results: [
      { key: 'koWin', label: 'KO勝ち', growth: 4, rankDelta: 2, injuryRate: 0.5 },
      { key: 'tkoWin', label: 'TKO勝ち', growth: 4, rankDelta: 2, injuryRate: 0.5 },
      { key: 'decisionWin', label: '判定勝ち', growth: 2, rankDelta: 1, injuryRate: 0.8 },
      { key: 'draw', label: 'ドロー', growth: 1, rankDelta: 0, injuryRate: 1.0 },
      { key: 'decisionLoss', label: '判定負け', growth: 1, rankDelta: -1, injuryRate: 1.2 },
      { key: 'tkoLoss', label: 'TKO負け', growth: 0, rankDelta: -3, injuryRate: 2.0 },
      { key: 'koLoss', label: 'KO負け', growth: 0, rankDelta: -3, injuryRate: 3.0 },
    ],
  };

  // アマ（高校）の大会（企画書「アマ（高校）の大会」）
  const amateur = {
    tournaments: [
      { key: 'spring', label: '拳聖旗' },
      { key: 'autumn', label: '若鷲杯' },
    ],
    // 段（下から）。growth は全能力の伸び、evaluation は評価、license はプロのライセンス
    stages: [
      { key: 'prefLose', label: '県大会で敗退', growth: 0, evaluation: 0, license: null },
      { key: 'prefBest4', label: '県ベスト4', growth: 1, evaluation: 1, license: null },
      { key: 'prefWin', label: '県優勝（全国出場）', growth: 2, evaluation: 2, license: null },
      { key: 'nationalBest8', label: '全国ベスト8', growth: 4, evaluation: 3, license: 'testExempt' },
      { key: 'nationalWin', label: '全国優勝', growth: 7, evaluation: 5, license: 'classB' },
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
      { key: 'light', label: '軽傷', rate: 0.60, nextTrainingRate: 0.7 },
      { key: 'mid', label: '中傷', rate: 0.33, trainingRate: 0.5, noFight: true, rankDelta: -1 },
      { key: 'severe', label: '重傷', rate: 0.07, retire: 'doctorStop' },
    ],
    severeAfterKoLossMultiplier: 2, // KO負けのあとだけ重傷を2倍
    // 画面に出す言い方（具体的な傷病名は出さない。tools/check.mjs で検査する）
    labels: { light: 'カット・打撲', mid: '拳・肋骨の骨折', severe: '目・頭部の怪我' },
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
    rare: [
      { key: 'trainingDemon', label: '練習の鬼', evaluation: 1, effect: { noneTierRate: 0.5 }, note: '伸びなしの確率が半分' },
      { key: 'bigStage', label: '大舞台の男', evaluation: 1, effect: { bigFightPower: 4 }, note: 'ランキング戦と王座戦で試合力+4' },
      { key: 'ironChin', label: '鉄の顎', evaluation: 1, effect: { koLossRate: 0.5 }, note: 'KO負けとTKO負けの確率が半分' },
      { key: 'oneShot', label: '一発屋', evaluation: 1, effect: { koWinRate: 1.5 }, note: 'KO勝ちの確率が1.5倍' },
      { key: 'zoneBody', label: 'ゾーン体質', evaluation: 1, effect: { zoneRate: 2 }, note: 'ドパゾーンに入る確率が2倍' },
      { key: 'noCeiling', label: '伸びしろ無限', evaluation: 1, effect: { ignoreHalfGrowth: true }, note: '能力80以上でも伸びが半分にならない' },
      { key: 'weightMaster', label: '減量の達人', evaluation: 0.5, effect: { noDownPenalty: true }, note: '階級を下げるペナルティがなくなる' },
      { key: 'headliner', label: '興行の目玉', evaluation: 1, effect: { matchmaking: 1.4, evaluationBonus: 2 }, note: 'マッチメイクが1.4倍。評価がさらに+2' },
      { key: 'gymFace', label: 'ジムの看板', evaluation: 1, effect: { seniorBonus: 0.02 }, note: '先輩になったとき、成長ボーナスが+2%' },
    ],
    minus: [
      { key: 'glassHands', label: 'ガラスの拳', evaluation: -1, effect: { handInjuryRate: 0.08 }, note: '毎期8%で手を痛め、次の期の試合がなくなる' },
      { key: 'chokeUp', label: '本番に弱い', evaluation: -1, effect: { bigFightPower: -4 }, note: 'ランキング戦と王座戦で試合力−4' },
      { key: 'wildSwing', label: '大振り', evaluation: -1, effect: { koWinRate: 1.3, koLossRate: 1.5 }, note: 'KO勝ちが1.3倍、KO負けが1.5倍' },
      { key: 'fragile', label: '傷つきやすい', evaluation: -1, effect: { injuryRate: 1.5 }, note: '怪我の抽選が1.5倍' },
      { key: 'weightTrouble', label: '減量苦', evaluation: -1, effect: { downPenaltyMultiplier: 2 }, note: '階級を下げるペナルティが2倍' },
    ],
    // 開眼の抽選（節目ごと）。克服 → 開眼 → 継承 の順に行う
    insight: { normalRate: 0.15, rareRate: 0.05 },
    overcomeRate: 0.2, // マイナス能力を克服する確率（持っているものごとに別々）
    // 節目（企画書「手に入れ方」）
    milestones: ['highschoolEnd', 'proTestPass', 'classB', 'classA', 'ranked', 'titleWin'],
  };

  // =========================================================================
  // 先輩（企画書「先輩（ジムのチームメイト）」）
  // =========================================================================
  const seniors = {
    max: 3,
    totalCap: 0.15, // 3人合計の上限 +15%
    // 評価ランクごとの1人あたりの成長ボーナス
    bonusByRank: { S: 0.05, A: 0.04, B: 0.03, C: 0.02, D: 0.01, E: 0.01, F: 0.01, G: 0.01 },
    // 相性の倍率
    affinity: [
      { key: 'sameStyleNearClass', label: '同じスタイルで、階級が1つ以内', rate: 1.5 },
      { key: 'sameStyle', label: '同じスタイル', rate: 1.2 },
      { key: 'nearClass', label: 'スタイルが違い、階級が1つ以内', rate: 0.9 },
      { key: 'other', label: 'スタイルも階級も違う', rate: 0.6 },
    ],
    // スパーの質で試合力も上がる：合計のボーナス（%）× 0.2、上限 +3
    fightPowerPerPercent: 0.2,
    fightPowerCap: 3,
    // 評価ランクのもとになる補正（企画書「成長ボーナス」）
    evaluationBonus: {
      byBestTitle: { world: 8, pacific: 5, domestic: 3, ranked: 1, none: 0 },
      perDefense: 1,
      defenseCap: 5,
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
    termsPerYear: 2,
    proStartAge: 18,
    hardRetireAge: 36, // 年齢上限（最後の歯止め）
    // プロテスト
    proTest: { passTotal: 40, maxAttempts: 3 },
    // 級と昇格
    classes: [
      { key: 'c', label: 'C級（4回戦）', fight: 'c4', promote: { wins: 3, koWins: 2 } },
      { key: 'b', label: 'B級（6回戦）', fight: 'b6', promote: { wins: 3, evaluation: 52 } },
      { key: 'a', label: 'A級（8〜10回戦）', fight: 'a10', promote: null },
    ],
    rankedEntry: { evaluation: 62, noLossInLast: 2 }, // 国内ランカー入り
    // ランキング（圏外と1〜10位）
    ranking: {
      entryPosition: 10,
      top: 1,
      challengeFrom: 3, // 3位以内で王座挑戦の抽選に入る
      challengeRate: 0.25, // ジムの matchmaking 倍率を掛ける
      challengeRateAtTop: 0.5, // 1位のとき
      // 画面の上の帯に出す4段階
      stages: ['圏外', 'ランカー', '挑戦圏', '指名挑戦者'],
    },
    // 王座（企画書「王座」）
    titles: [
      { key: 'domestic', label: '国内王座', fight: 'titleDomestic', wall: 'domesticWall', next: 'pacific' },
      { key: 'pacific', label: '環太平洋王座', fight: 'titlePacific', wall: 'pacificWall', next: 'world' },
      { key: 'world', label: '世界王座', fight: 'titleWorld', wall: 'worldWall', next: null },
    ],
    // 勇退の条件（どちらかを満たす）
    honorableRetire: { minAge: 28, minDefenses: 3 },
    // トレーナーからの引退勧告（企画書「トレーナーからの引退勧告」）
    advice: {
      maxRefusals: 3, // 3回断るとジムを離れて引退
      conditions: [
        { key: 'losingStreak', note: '2連敗以上で、評価がその級の基準を下回る', streak: 2 },
        { key: 'noWin', note: '28歳以上で、2期続けて勝ちがない', age: 28, terms: 2 },
        { key: 'oldNoTitle', note: '30歳以上で、王座を保持していない', age: 30 },
        { key: 'declined', note: '劣化で総合がピーク時より15以上下がった', dropFromPeak: 15 },
      ],
      hopelessRate: 0.05, // 2期続けてこの見込み未満なら「もう声はかからない」と言い切る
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
  // 難易度モード（企画書「難易度モード」）
  // =========================================================================
  const modes = [
    {
      key: 'normal',
      label: '通常',
      hugeMultiplier: 1.0,
      zoneRate: 0.12,
      growthRate: 1.0,
      abilityCap: 100,
      opponentOffset: 0,
      injuryRate: 1.0,
      severeInjury: true,
      proTestTotal: 40,
      declineStartAge: 26,
      adviceAgeOffset: 0,
      adviceNoWinTerms: 2,
      geniusRate: 0.02,
      geniusBonus: 10,
      geniusHugeMultiplier: 1.5,
      note: '当たりは控えめだが、いちばん強い選手が作れる',
    },
    {
      key: 'easy',
      label: '接待',
      hugeMultiplier: 1.6,
      zoneRate: 0.20,
      growthRate: 0.8,
      abilityCap: 85,
      opponentOffset: -8,
      injuryRate: 0.7,
      severeInjury: true,
      proTestTotal: 34,
      declineStartAge: 28,
      adviceAgeOffset: 2,
      adviceNoWinTerms: 3,
      geniusRate: 0.02,
      geniusBonus: 10,
      geniusHugeMultiplier: 1.5,
      note: '王座を獲りやすい代わりに、育つ選手は小粒になる',
    },
    {
      key: 'veryEasy',
      label: '超接待',
      hugeMultiplier: 2.5,
      zoneRate: 0.30,
      growthRate: 0.65,
      abilityCap: 75, // S に届かない
      opponentOffset: -12,
      injuryRate: 0.5,
      severeInjury: false, // 重傷（ドクターストップ）が出ない（ユーザーの指示、2026-12-08）
      proTestTotal: 30,
      declineStartAge: 30,
      adviceAgeOffset: 4,
      adviceNoWinTerms: 4,
      geniusRate: 0.20,
      geniusBonus: 5, // 中身は控えめ。画面では同じ「天才型」と表示する
      geniusHugeMultiplier: 1.2,
      note: 'いちばん王座を獲りやすい。ドクターストップで終わらない',
    },
  ];

  // =========================================================================
  // 記録と称号（企画書「記録と称号」）
  // =========================================================================
  // 称号の名前・説明・条件は、この config を正とする（企画書には表を載せない）。
  // cond は engine が読む条件。1つの選手に出る称号は上から順に見て最大3つまで
  const result = {
    maxTitles: 3,
    titles: [
      { key: 'worldChampion', label: '世界王者', note: '世界王座を獲った', cond: { bestTitle: 'world' } },
      { key: 'pacificChampion', label: '環太平洋王者', note: '環太平洋王座を獲った', cond: { bestTitle: 'pacific' } },
      { key: 'domesticChampion', label: '国内王者', note: '国内王座を獲った', cond: { bestTitle: 'domestic' } },
      { key: 'ironChampion', label: '鉄壁の王者', note: '通算で5度以上防衛した', cond: { defenses: 5 } },
      { key: 'longReign', label: '長期政権', note: '通算で10度以上防衛した', cond: { defenses: 10 } },
      { key: 'twoDivision', label: '2階級制覇', note: '別の階級で王座を2つ以上獲った', cond: { titleClasses: 2 } },
      { key: 'undefeated', label: '無敗', note: '1敗もせずに引退した', cond: { losses: 0, minFights: 10 } },
      { key: 'koArtist', label: 'KOアーティスト', note: 'KO勝ちが10以上', cond: { koWins: 10 } },
      { key: 'honorable', label: '勇退', note: '王座を持ったまま自分で引退を選んだ', cond: { ending: 'honorable' } },
      { key: 'unbroken', label: '不屈', note: '引退勧告を断って、そのあと勝った', cond: { refusedAdvice: 1, winAfterRefusal: true } },
      { key: 'lateBloomer', label: '遅咲き', note: '28歳以上で初めて王座を獲った', cond: { firstTitleAge: 28 } },
      { key: 'regret', label: '無念', note: 'ドクターストップで引退した', cond: { ending: 'doctorStop' } },
      { key: 'bestTotal', label: '最高総合更新', note: '名鑑の最高総合を更新した', cond: { recordBestTotal: true } },
      { key: 'bestStreak', label: '連勝記録更新', note: '名鑑の最長連勝を更新した', cond: { recordBestStreak: true } },
    ],
  };

  // =========================================================================
  Dopa.config = {
    version,
    storage,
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
    classShift,
    reel,
    reelMetrics,
    zone,
    create,
    growthTypes,
    gyms,
    gymSelect,
    gymRank,
    gymTransfer,
    training,
    fight,
    amateur,
    injury,
    perks,
    seniors,
    career,
    aging,
    modes,
    result,
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
