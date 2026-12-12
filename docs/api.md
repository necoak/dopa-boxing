# ドパ拳 エンジンとUIの約束

更新日：2026-12-12（M2 の T-203 のあとで PM が追記。M2 の回3、M1 でも PM が追記。初版は M0 で PO が置いた）

M1 で足したもの（PM 承認。`docs/decisions.md` D-030）：phase `injury`、`term` での `quit`、イベント8種、view のいくつかの項目、`Dopa.save.summary`、`Dopa.sim` の入口。**消したもの・意味を変えたものはない**ので、M2 がこの約束で作った画面はそのまま動きます。

M2 で足したもの（PM 承認。`docs/decisions.md` D-052）：画面が要る値（7節の「M2 で足したもの」の E1〜E4、3節の `Dopa.engine.suggestName`〔E5〕。実装は T-202）、局面と画面名の対応（4節）、画面の登録口と目印（9節の `Dopa.ui.addScreen`・`show`・`params`、`<html data-preset>`、`#app[data-preset-unknown]`。実装は T-201 で済んでいる）。**ここでも、消したもの・意味を変えたものはない。**

M2 の T-203 のあとで足したもの（PM 承認。`docs/decisions.md` D-056・D-057）：実装に合わせて書き足した文（4節の `titleChoice` が出る期、7節の E2 と E4 の高校の期）、T-203 で入った画面の進行と目印（9節の `Dopa.ui.hasScreen`・`open`・`game`・`parts`、目印 `data-label`、主ボタンがちょうど1つ、「準備中」の受け皿）。エンジンの動きは変えていない（どれも、いまの実装をそのまま書いた）。**消したもの・意味を変えたものはない。**

エンジン（`src/engine/`）とUI（`src/ui/`）が同時に作れるように、両者の境目を決めます。M2 はこの約束に沿った仮のエンジンで画面を作り、M3 で本物とつなぎます。（→ M1 でエンジンが先にできたので、M2 から本物のエンジンで画面を作る。`docs/decisions.md` D-048 (3)）

## 1. 原則

- エンジンは**純粋な関数**。状態と操作を受け取り、新しい状態とイベントを返す。DOM、`localStorage`、`Date.now()`、`Math.random()` に触らない
- 乱数はシード付き。**同じシードと同じ操作の並びなら、必ず同じ結果になる**
- UIは**ゲームのルールを持たない**。状態とイベントを描くだけ。確率の計算や判定をUI側でやり直さない
- 状態は JSON にできる素の値だけ（関数・クラス・`undefined`・循環参照を入れない）
- 数値はすべて `src/engine/config.js`（`Dopa.config`）から読む

## 2. 名前空間

モジュールではなく、`globalThis.Dopa` に登録する普通のスクリプト（`docs/dev-plan.md` 8節）。

| 名前 | 中身 | 持ち主 |
| --- | --- | --- |
| `Dopa.config` | ゲームの数値 | dev-engine |
| `Dopa.rng` | シード付き乱数 | dev-engine |
| `Dopa.engine` | 状態と操作 | dev-engine |
| `Dopa.save` | 保存の形（文字列にする／読む） | dev-engine |
| `Dopa.sim` | 多数回の自動プレイ（`?sim` と `tools/sim.mjs` が使う） | dev-engine |
| `Dopa.ui` | 画面 | dev-ui |

## 3. エンジンの入口

```js
Dopa.engine.create(options) -> state
Dopa.engine.apply(state, action) -> { state, events }
Dopa.engine.view(state) -> view        // 画面が読むための、平らにした形
Dopa.engine.actions(state) -> [action] // いま出せる操作（UI はこれでボタンを出す）
Dopa.engine.suggestName(state, n) -> name // 「おまかせ」の名前（M2 で追加。下の節）
```

- `apply` は渡された `state` を**書き換えない**。新しい `state` を返す
- 出せない操作を渡したら `{ state, events: [{ type: 'rejected', reason }] }` を返す（例外は投げない）
- `view` は画面のための読み取り専用の形。`state` を直接読んでもよいが、画面が使う値は `view` にそろえる

### create の options

| 名前 | 中身 |
| --- | --- |
| `seed` | 整数。省いたら呼び出し側が決める（UI は起動時に作る。`?seed=` があればそれ） |
| `mode` | `'normal'` / `'easy'` / `'veryEasy'` |
| `saved` | 先輩に選べる選手の配列（`Dopa.save` が読んだもの）。省いたら空 |

### suggestName（M2 で追加。E5。T-202 で実装）

```js
Dopa.engine.suggestName(state, n) -> name   // 例：'雷堂隼人'
```

選手作成（入力）の「おまかせ」で、入力欄に入れる架空の名前を返す（企画書3節）。

- 名前は、造語の姓とよくある名の組み合わせ。候補は、名前を空で `createBoxer` したときにエンジンが引くものと同じ（`src/engine/boxer.js`）
- `n` は0以上の整数（UI が「おまかせ」を押した回数を渡す）。読むのは `state.seed` と `n` だけ。**同じ `state.seed` と同じ `n` なら必ず同じ名前**、`n` と `n + 1` は必ず違う名前
- 長さは `config.create.nameMaxLength`（8文字）以内
- **`state` を変えず、`state.rng` から乱数を引かない**。呼んでも呼ばなくても、そのあとの `apply` の結果は変わらない
- UI は返った名前を `createBoxer` の `name` に入れて渡す。注意：名前を空で `createBoxer` すると、エンジンが乱数で名前を引くぶん、そのあとの乱数の進み方（選手の id と、それより後の抽選）が、名前を渡したときと変わる。体格・初期能力・成長型・特殊能力は名前より先に引くので、どちらでも同じ

## 4. 局面（phase）

`state.phase` が、いまどの画面かを表します。UI は phase で画面を選びます。

| phase | 画面 | 画面名（`Dopa.ui`。M2 で追加） | 出せる操作 |
| --- | --- | --- | --- |
| `mode` | モード選択 | `mode` | `chooseMode`、`back` |
| `create` | 選手作成（入力） | `create` | `createBoxer`、`back` |
| `created` | 選手作成（抽選の結果） | `created` | `next`、`back` |
| `weightClass` | 階級選択 | `weight` | `chooseWeightClass`、`back` |
| `seniors` | 先輩選択 | `seniors` | `chooseSeniors`、`back` |
| `gym` | ジム選択 | `gym` | `chooseGym`、`back` |
| `rankAnnounce` | 序列の発表 | `gymrank` | `next` |
| `term` | 練習（スピン） | `practice`（試合は `fight`。下の表） | `spin`、`quit`（自分でやめられるときだけ） |
| `proTest` | プロテスト | `protest` | `next`（再受験するかを聞くときは `answer`） |
| `promote` | 昇格・ランカー入り・挑戦の声 | `promote` | `next` |
| `titleChoice` | 王座を獲ったあとの選択 | `titlechoice` | `titleAction` |
| `advice` | 引退勧告 | `advice` | `answer`（`accept` / `refuse`） |
| `injury` | 怪我の知らせ（中傷・重傷のときだけ。軽傷は帯だけ） | `injury` | `next` |
| `milestone` | 節目のまとめ（克服・開眼・継承） | `milestone` | `next` |
| `classChange` | 階級の変更 | `classchange` | `chooseWeightClass`、`cancel` |
| `transfer` | ジムの移籍の話 | `transfer` | `answer` |
| `result` | 結果カード | `result` | `finish` |

局面（phase）と1対1でない画面（M2 で追加）。

| 画面名 | 画面 | いつ出すか |
| --- | --- | --- |
| `title` | タイトル | エンジンを作る前。`?screen=` がないとき、知らない画面名のとき（9節） |
| `fight` | 試合（アマの大会、ふつうの試合、王座戦、防衛戦） | phase `term` の `spin` が返した `fightStarted`〜`fightResult` などのイベントから出す |
| `injury` | 重傷（ドクターストップ） | 重傷は phase `injury` に入らずに引退する。`spin` が返した `injury`・`retired` のイベントから出す |
| `honor` | 勇退 | `retired` のイベントの `ending` が `honorable` のとき、`result` の前に出す |
| `book` | 選手名鑑 | エンジンの外（`Dopa.save` が読んだ記録） |
| `howto` | 遊び方 | エンジンの外 |

- **何も起きなかった節目のまとめは出さない**（企画書 V3）。`milestone` は、克服・開眼・継承・成長型の判明のどれかがあるときだけ入る
- `rankAnnounce` は、段階の最初の期と立場が変わった期だけ入る（序列のあるジムだけ）
- 止まる画面は `state.queue`（待ち行列）に積む。`state.phase` は待ち行列の先頭で、空なら `term`。いまの画面に出す中身は `view.current`（待ち行列の先頭のデータ）に入る
- `titleChoice` は毎期は出さない（企画書 V2）。出るのは、期の終わりに王座を持っていて、次のどれかに当たる期（D-041 を D-056 で実装に合わせた）。それ以外の期は「防衛を続ける」とみなして `spin` で流す
    - 王座を獲った期（失って取り戻した期、返上して上の王座を獲った期を含む）
    - 勇退の条件を新しく満たした期
    - 王座を持って終えた期の数（`state.career.titleTerms`）が `config.career.titleChoiceEvery`（2）の倍数になった期。数えるのは防衛の回数ではなく期の数（引き分けで回数が増えなくても道が開く）。王座が変わっても、失っても0に戻さない通算で、30歳を過ぎた王者への勧告（D-040）が出た期は数えない。初めての王座では獲った期で1になるので、王座を持ったまま次の期を終えると、その期にも続けて出る
    - 上の3つが重なっても1回だけ出る。ただし続く期に別々に当たると、2〜4期続けて出ることがある

## 5. 操作（action）

```js
{ type: 'chooseMode', mode: 'normal' }
{ type: 'createBoxer', name: '〇〇', style: 'fighter' }
{ type: 'chooseWeightClass', weightClass: 'bantam' }
{ type: 'chooseSeniors', ids: ['...', '...'] }       // 0〜3人
{ type: 'chooseGym', gym: 'spirit' }
{ type: 'spin' }                                      // 1期を進める（練習 → 試合 → 怪我）
{ type: 'titleAction', choice: 'defend' | 'moveUp' | 'changeClass' | 'retire' }
{ type: 'answer', yes: true }                         // 再受験する／勧告を受ける／移籍する
{ type: 'quit' }                                      // 自分でやめる
{ type: 'next' }
{ type: 'cancel' }
{ type: 'back' }                                      // 1期目が始まるまでだけ
{ type: 'finish' }
```

**1期＝1タップ**（企画書 V2）。`spin` 1回で、練習のスピン → 試合 → 怪我の抽選まで進み、次の期の `term` に戻ります。止まるのは、階級変更・昇格・王座戦・王座を獲ったあとの選択・引退勧告・節目・ゲームの終わりだけです。王座を保持して防衛を続ける期は `spin` で流れます。

## 6. イベント（events）

UI は events を順に演出します。エンジンは、演出に要る値をすべて events に入れます（UI が計算し直さない）。

| type | 主な中身 |
| --- | --- |
| `reelStopped` | `ability`、`tier`、`growth`、`before`、`after`、`metric`（指標の名前・数字・単位）、`rankUp` |
| `growthDetail` | その期の伸びの内訳（ジムと序列、成長型、モード、先輩、ゾーン、怪我、階級変更、年齢、半減、上限） |
| `zoneEnter` / `zoneContinue` / `zoneEnd` | — |
| `gymLottery` | 出稽古ジムの当たり年（`key`、`label`、`training`） |
| `rankAnnounced` | `rank`（`ace` / `second` / `buried`）、`chance`（確率の目安） |
| `fightStarted` | `kind`、`rounds`、`opponent`（名前・スタイル・強さの見た目）、`titleAtStake` |
| `fightRound` | `round`、`own`、`opponent`（手数・被弾・ダウン） |
| `fightResult` | `result`、`rounds`、`growth`、`record`（通算戦績）、`rankDelta`、`rankAfter` |
| `titleWon` / `titleLost` / `titleDefended` | `title`、`weightClass`、`defenses` |
| `injury` | `severity`、`label`、`effect` |
| `perkGained` / `perkOvercome` / `perkInherited` | `perk`、`from`（継承のとき先輩） |
| `declined` | `changes`（能力ごとの下がり幅） |
| `promoted` | `from`、`to` |
| `challengeOffered` | `title`、`chance` |
| `adviceOffered` | `reason`、`chance`、`refusals` |
| `retired` | `ending`、`saved`（保存するかどうか） |
| `rejected` | `reason` |
| `titleDefended` | `title`、`titleLabel`、`weightClass`、`defenses` |

M1 で足したイベント（どれも新しい知らせで、既存のものの意味は変えていない）。

| type | 主な中身 |
| --- | --- |
| `boxerCreated` | `name`、`style`、`height`、`reach`、`genius`、`fitClasses`、`perks` |
| `proTestResult` | `passed`、`exempt`、`license`、`startClass`、`total`、`need`、`attempts` |
| `transferred` | `gym`、`name` |
| `adviceRefused` | `refusals` |
| `titleVacated` | `title`、`to`（返上して挑む上の王座。階級変更のときは null） |
| `classChanged` | `from`、`to`、`changes`（通算の変更回数） |
| `declined` | `changes`（劣化で下がった能力ごとの幅） |
| `finished` | （結果カードで `finish` を押したとき） |

## 7. view（画面が読む形）

```js
{
  phase, mode, version,
  boxer: { name, style, weightClass, fitClass, height, reach, age, term, label },
  abilities: [{ key, label, value, rank, delta }],   // delta は前の期からの差
  perks: [{ key, label, note, kind }],
  gym: { key, label, name, rank, trainingRate },
  career: { classKey, classLabel, ranking, title, defenses, record: { w, l, d, ko }, streak },
  progress: { stage, nextGoal, chance },             // 上の帯に出す「王座までの距離」
  zone: { active, terms },
  seniors: [{ id, name, bonus, affinity }],
  choices: [...],                                    // いまの画面の選択肢（カードなど）
  result: { ... },                                   // phase === 'result' のとき
  // M1 で足したもの
  modeLabel,                                         // モードの表示名
  total, totalRank,                                  // 総合（切り捨て）とそのランク
  queue: [phase, ...],                               // これから出る画面の並び
  current,                                           // いまの画面のデータ（待ち行列の先頭）
  ending,                                            // 引退の形（引退していなければ null）
  // M2 で足したもの（T-202。下の「M2 で足したもの」。choices と current は中身を足した）
  seniorBonus,                                       // E3：選んだ先輩の成長ボーナスの合計
  condition                                          // E4：この期に効いている状態
}
```

- 確率は、エンジンが出した**目安の数字**を view に入れる。UI は「ライン」という言葉と内部の点数を出さない（企画書 U9）
- 成長型は、判明するまで view で `null` にする

### M2 で足したもの（E1〜E4。T-202 で実装。D-052）

どれも足すだけ。**イベントは変えない**（`adviceOffered` などの中身もそのまま）。値を作るときに `state.rng` から乱数を引かない。

#### E1：`choices`（phase が `titleChoice`）に、勝率の目安と相手の強さ

| `key` | 足す項目 | 中身 |
| --- | --- | --- |
| `defend` | `chance` | 次の防衛戦の勝率の目安（0〜1、小数3桁） |
| `defend` | `strength` | 次の防衛戦の相手の強さの言い方。`config.fight.strengthBands` の `label` のどれか（`fightStarted` の `opponent.strength` と同じ言い方） |
| `moveUp` | `chance` | 返上して挑む上の王座戦の勝率の目安（0〜1、小数3桁） |

既存の項目（`defend` の `defenses`、`moveUp` の `title` など）はそのまま。

目安の作り方（乱数を引かない）：

- 自分の試合力：`Dopa.fight.ownPower` に、いまの能力・スタイル・特殊能力・先輩のボーナス・階級のずれ、その試合のラウンド数、`big: true` を渡す。ゾーンは入れない（次の期まで続くとは限らない）。相手のスタイルの相性は入れない（相手はまだ決まっていない）
- 相手の試合力：本番の試合の相手の試合力（`Dopa.fight.opponentPower`）から、ゆらぎ（`config.fight.opponentJitter`）だけを除いたもの。防衛戦は、その王座の基準＋階級の壁＋**いまの通算の防衛回数**×`config.fight.defenseOpponentPerCount`。上の王座戦は、その王座戦の基準＋上の王座の階級の壁。ジム内の序列・階級のずれ・モードの補正は、本番の試合と同じに入れる
- 勝率の目安＝`logistic(自分 − 相手, config.fight.logisticScale)`（引き分けは数えない）。相手の強さ＝`自分 − 相手` を `strengthBands` に上から当てたもの
- 防衛の回数が多いほど、`defend` の `chance` は下がる（ほかが同じなら）

#### E2：`current`（phase が `advice`）に、言い切りと、断ったときの影響

| 足す項目 | 中身 |
| --- | --- |
| `hopeless` | 「もう挑戦の声はかからない」と言い切るか。期の終わりの見込み（`Dopa.career.titleHopeChance`。`current.chance` と同じ値）が、**今期と前の期の2期続けて** `config.career.advice.hopelessRate` 未満なら `true`。見込みは勧告が出なかった期も含めて毎期の終わりに測る。王者への勧告（`champion: true`）では必ず `false`。**高校の期にも測る**（高校の最後の期とプロの最初の期で「2期続けて」になりうる。D-057） |
| `trustRate` | いまの練習の倍率のうち、信頼のぶん（`config.training.distrustRate` の「断った回数」乗。小数4桁） |
| `trustRateIfRefused` | 断ったあとの信頼の倍率（`distrustRate` の「断った回数＋1」乗。小数4桁） |
| `leavesIfRefused` | 今回断るとジムを離れて引退になるか（断った回数＋1 が `config.career.advice.maxRefusals` 以上）。王者への勧告では必ず `false`（王者は断ってもジムを離れない） |

既存の項目（`reasons`、`chance`、`refusals`、王者への勧告の `champion`・`note`）はそのまま。

#### E3：`seniorBonus`

選んだ先輩の成長ボーナスの合計（相性をかけ、`config.seniors.totalCap` で頭を打ったあと。`0.15` なら +15%）。練習の伸びと試合力に効いているのと同じ値。先輩を選ぶ前と、0人を選んだときは `0`。

先輩選択の画面は、選ぼうとしている組を `Dopa.engine.apply(state, { type: 'chooseSeniors', ids })` に試しにかけ、返った state の `view` で読む（`apply` は渡した state を変えない）。画面で合計や上限を計算しない。

#### E4：`condition`

この期（次に `spin` する期）の練習と試合に、前の期から持ち越して効いているもの。いつも入っている（何もない期は、下の4つが全部 `null`・`trainingRate` が `1`）。

```js
condition: {
  injury: { severity, label, trainingRate } | null,  // 前の期の怪我（軽傷・中傷）。label は config.injury.severity の label
  noFight: 'injury' | 'hand' | 'retake' | null,      // この期に試合がないと前もって決まっている理由
  classChange: { trainingRate } | null,              // 階級を変えた期（config.classShift.changeTrainingRate）
  transfer: { trainingRate } | null,                 // 移籍した期（config.gymTransfer.trainingRate）
  trainingRate                                       // 上の3つの倍率の積（ジム・年齢・信頼などは含まない）
}
```

- `noFight`：`injury` は中傷のあと、`hand` はガラスの拳、`retake` はプロテストの再受験の期。**高校の期（再受験の期を除く）は、中傷・ガラスの拳があっても `null`**（高校の期は、怪我やガラスの拳があってもアマの大会に出る。中傷の練習の 0.5 倍は `injury` と `trainingRate` に入る。D-054 (1)）。ジムで埋もれて試合が組まれない期（25%）は、期の中で抽選するので前もってわからず、ここには入れない（`spin` の `fightResult` の `reason: 'buried'` で出る）
- 軽傷の次の期に `injury` が入り、その次の期（何もなければ）は `null` に戻る

## 8. 保存

```js
Dopa.save.toRecord(state) -> record | null   // 保存しない引退なら null
Dopa.save.serialize(records) -> string
Dopa.save.parse(string) -> { records, broken }
Dopa.save.summary(records) -> { count, titleHolders, defenses, bestTitle, bestTotal, bestStreak, honorable, record }
```

`Dopa.save.summary` は名鑑の先頭に出す通算の記録（企画書「記録と称号」）。M1 で追加。

- 保存するのは、ドクターストップ以外で引退した選手（企画書「引退」）
- キーは `dopaken.v1`。効果音の設定は `dopaken.v1.sound`、前回の設定は `dopaken.v1.last`、控えは `dopaken.v1.bak`
- 読み書きは UI 側で必ず try/catch に包む。使えなくても遊べる（`CLAUDE.md`）
- `?seed=` 付きの URL で開いたときは保存しない

## 9. 画面の約束（tools/shot.mjs と e2e と品質ゲートが読む）

| 約束 | 中身 |
| --- | --- |
| `Dopa.ui.listScreens()` | 撮れる画面の名前の配列 |
| `Dopa.ui.listPresets()` | 見本の配列（`{ screen, preset }`）。`?screen=X&preset=名前` で開ける |
| `Dopa.ui.registerSelfTest(名前, fn, { screen })` | 自己テストの項目を足す登録口（`src/ui/testapi.js`。本番の1枚にも入る）。`fn(ctx)` は `true` / `false` / 文字列（不合格の理由）/ `{ ok, detail }` を返す。Promise でもよい。`screen` を付けるとその画面のときだけ動く |
| `Dopa.ui.runSelfTest()` | 登録された項目を走らせる（`src/ui/selftest*.js`。検査用の `dist/index.test.html` にだけ入り、本番の1枚には入らない）。全画面に共通の項目は `src/ui/selftest.js` |
| `<html data-ready="1">` | 起動が終わったら立てる。失敗したら `data-ready="error"` と `data-error` |
| `<html data-selftest="running" / "pass" / "fail">` | `?selftest` のとき。項目が0件でも `fail` |
| `<pre id="selftest-result">` | 自己テストの結果の JSON（`{ screen, viewport: { width, height }, passed, failed, results: [{ name, ok, detail }] }`） |
| `#app[data-screen="名前"]` | いま出ている画面 |
| `#app[data-screen-unknown="値"]` | 知らない `?screen=` が来たとき。`title` を描いて立てる。`?screen=` がないときも `title` を描く（このときは立てない）。進行が、まだ画面のない局面に進んだときも、局面の名前を入れて立てる（「準備中」の受け皿。このときは `data-screen` を外す。下の「画面の進行」。M2 の T-203 で追加、T-217 で受け皿ごと消える） |
| `<html data-preset="見本名">` | 見本を読み込んで描いたとき（M2 で追加）。既定の状態（見本なし）、知らない見本、知らない画面のときは立てない。`tools/shot.mjs` と e2e が読む |
| `#app[data-preset-unknown="値"]` | 知っている画面に、知らない `?preset=` が来たとき（M2 で追加）。その画面の既定の状態を描いて立てる。知らない画面のときは見本を見ないので立てない |
| `Dopa.ui.addScreen(名前, def)` | 画面の登録口（M2 で追加。下の「画面の登録」） |
| `Dopa.ui.show(名前, data, 見本名)` | 画面を切り替える口（M2 で追加。T-203 の進行が使う） |
| `Dopa.ui.params` | 起動のときに読んだ URL の引数（M2 で追加）。`{ screen, preset, seed, name, selftest }` |
| `Dopa.ui.hasScreen(名前)` | その画面が登録されているか（M2 の T-203 で追加。進行が、局面に画面があるかを見る） |
| `Dopa.ui.open(名前)` | 画面を既定の状態（`def.data`）で開く（M2 の T-203 で追加。見本は使わない。登録のない名前は例外） |
| `Dopa.ui.game` | 画面の進行（M2 の T-203 で追加。下の「画面の進行」） |
| `Dopa.ui.parts` | 画面に共通の部品（M2 の T-203 で追加。下の「共通の部品」） |

### 画面の登録（`src/ui/app.js`。M2 の T-201 で追加）

```js
Dopa.ui.addScreen('画面名', {
  render: function (root, data, ctx) { ... },          // 必須。#app（空にしてある）の中に描く
  data: function (ctx) { return 既定の状態; },          // 省略可。?screen=画面名 だけで開いたときの状態
  presets: { '見本名': function (ctx) { return 状態; } }, // 省略可。?screen=画面名&preset=見本名 の状態
});
Dopa.ui.show(name, data, preset)   // #app を空にし、data-screen を立てて、render(root, data, ctx) を呼ぶ
Dopa.ui.params                     // { screen, preset, seed, name, selftest }
```

- 画面名は英小文字だけ、見本名は英小文字とハイフン（先頭は英小文字）。守らない、`render` がない、見本が関数でない、同じ画面名を2回登録する、のどれも読み込みのときに例外になる
- `ctx` は `{ screen, preset, params: Dopa.ui.params, config: Dopa.config }`。`preset` は見本で開いたときの見本名、ほかは `null`
- `listScreens()` は `addScreen` を呼んだ順（`src/ui/order.json` の読み込みの順）。`listPresets()` は、その順の画面ごとに `presets` のキーの順
- `data` と見本の関数は、開くたびに同じ状態を返す（時刻・固定していない乱数を使わない）。`data` がなければ `render` に `null` を渡す
- `show` と `open` は `data-screen` だけを立て直す。`data-ready`・`data-preset`・`data-screen-unknown`・`data-preset-unknown` は、起動（`Dopa.ui.start`。読み込みが終わったあと1回）が立てたまま。進行（`Dopa.ui.game`）が画面を移すときは、進行が `data-preset`・`data-preset-unknown`・`data-screen-unknown` を外してから描く（下の「画面の進行」）
- `params` の `screen`・`preset`・`seed`・`name` は URL の文字列そのまま（ないときは `null`。`seed` も数にしていない）、`selftest` は真偽値。自己テストの `ctx.params` にも同じものが渡る
- 画面のファイルは `src/ui/screen-画面名.js`、画面の自己テストは `src/ui/selftest-画面名.js`、CSS は `src/styles/画面名.css`（D-051）。進行は `src/ui/game.js`、共通の部品は `src/ui/parts.js` と `src/styles/parts.css`（T-203。D-057）
- 読み込みの順は `src/ui/order.json`：`testapi.js` → `selftest.js` → `app.js` → `parts.js` → `game.js` → 画面のファイル（`screen-*.js`） → 画面の自己テスト（`selftest-*.js`）。CSS は `src/styles/order.json`：`base.css` → `parts.css` → 画面の CSS

### 画面の進行（`src/ui/game.js`。M2 の T-203 で追加）

ゲームの進行を1か所で持つ。エンジンの状態を持ち、画面からの操作を `Dopa.engine.apply` に渡し、返った状態の phase で画面を選ぶ（4節の表）。使うエンジンの名前は2節と3節のものだけ。

エンジンの局面を描く画面が受け取る状態（`data`）は、全部この形。見本も同じ形で作る。

```js
{ state, view, actions, events }
// state   : エンジンの状態。画面は直接読まず、進めるときに game.act へそのまま返す
// view    : Dopa.engine.view(state)。画面はこれを描く
// actions : Dopa.engine.actions(state)。この中にない操作のボタンは出さない
// events  : この状態に来たときの操作が返したイベント（起動直後や既定の状態は []）
```

| 口 | 中身 |
| --- | --- |
| `game.frame(state, events)` | 上の `data` を作る（`events` を省いたら `[]`）。作った `data` は `game.current()` でも読める |
| `game.act(data, action)` | `data.state` に `action` をかけ、返った状態の局面の画面へ移って `{ ok: true }` を返す。`rejected` が返ったら画面を変えずに `{ ok: false, reason }` を返す（例外も `console.error` も出さない） |
| `game.find(data, test)` | `data.actions` から `test(action)` が真になる操作を1つ返す（なければ `null`）。ボタンを出すかどうかはこれで決める |
| `game.preview(data, action)` | 試しにかけた先の `view` を返す（`rejected` なら `null`）。画面も状態も変わらない（先輩選択の合計など。7節 E3） |
| `game.begin()` | 新しいゲームを作り（シードは下）、最初の局面（`mode`）の画面へ移る。タイトルの「はじめる」 |
| `game.toTitle()` | エンジンの外へ出て、`title` を既定の状態で開く（`game.current()` は `null` に戻る）。局面に `back` がない画面の「戻る」（`mode`） |
| `game.screenFor(phase)` | 局面に対応する画面名（4節の表。画面がまだ登録されていなくても名前を返す。知らない局面は `null`） |
| `game.fresh(preset)` | 新しいゲームの最初の状態（`Dopa.engine.create({ seed })`）。`preset` が真なら、下の「決まったシード」を使う。画面の `data`（`?screen=` で開いたときの既定の状態）は `game.frame(game.fresh(true), [])` で作る |
| `game.seedFor(preset)` | 新しいゲームのシード（下） |
| `game.current()` | 最後に `frame` で作った `data`（検査用） |

- シード：`?seed=N` が安全な範囲の整数（負も可）として読めればそれを使う。読めなければないものとする。ないときは、`?screen=` で直接開いた画面の既定の状態（`fresh(true)`）は決まったシード（`game.js` の `PRESET_SEED`。見本を固定する印で、ゲームの数値ではない。D-055 (2)）、それ以外（`begin`）は起動のたびに作る（`crypto.getRandomValues`。使えなければ `Math.random`）。`Dopa.ui.params.seed` は文字列のまま
- 画面を移すとき（`act`・`begin`・`toTitle`）は、起動が立てた `<html data-preset>`・`#app[data-preset-unknown]`・`#app[data-screen-unknown]` を外す（進行で移った先は、もう見本でも知らない画面でもない）。そのあと、局面の画面は `Dopa.ui.show(画面名, data, null)` で、タイトルは `Dopa.ui.open('title')` で描く
- 「準備中」の受け皿（暫定。T-217 で消える）：局面に画面がまだ登録されていなければ、`#app` の `data-screen` を外し、`data-screen-unknown="局面の名前"` を立てて「準備中」を出す。`listScreens()` には入らず、主ボタンを置かない（流れのテストは `data-screen-unknown` で止まる）。「戻る」（局面に `back` があるとき）と「タイトルへ」だけを置く

### 共通の部品（`src/ui/parts.js`。M2 の T-203 で追加）

どの画面からも `Dopa.ui.parts` で使う。ゲームのルールは持たない。見た目は `src/styles/parts.css`。

| 口 | 中身 |
| --- | --- |
| `parts.el(tag, attrs, children)` | 要素を作る。`attrs` の `text` は `textContent`、ほかは属性。`children` は要素の配列 |
| `parts.label(text, attrs)` | ラベル・項目名の `span`（`data-label` を付ける） |
| `parts.backButton(onTap)` | 画面の上の行に置く「戻る」（主ボタンではない。`data-action="back"`） |
| `parts.header(title, onBack)` | 画面の上の行（「戻る」と見出し。見出しは `data-label`・`data-nowrap`）。`onBack` がなければ「戻る」を出さない |

### 画面側の目印（自己テストが読む）

| 目印 | 中身 |
| --- | --- |
| `data-primary` | その画面でふつうに進む主ボタン（企画書 V1）。**どの画面にも、見えているものがちょうど1つ**（全画面に共通の自己テスト「主ボタンがちょうど1つある」。M2 の T-203 で追加）。「準備中」の受け皿は画面ではないので置かない |
| `data-confirm` | 2回押しのボタン（引退する・勇退する・返上する・削除など）。いちばん下の行に置かない |
| `data-nowrap` | 1行で見せる文字（能力名など）。折れたら不合格 |
| `data-name` | 選手の名前。`"clip"` は末尾を「…」で省いてよい小さな枠 |
| `data-label` | ラベルと項目名（能力名、カードの見出し、項目名、ボタンの文字など）。その要素と子孫のうち文字を持つ見えている要素は、CSS の `--fs-label`（13px）以上（企画書 U6。全画面に共通の自己テスト「ラベルと項目名が13px以上（U6）」。M2 の T-203 で追加）。`button` と `[role="button"]` は、目印がなくても同じに見る |
| `data-allow-overflow` / `data-allow-scroll` | はみ出し／縦に1画面の検査から外す（意図したものだけ） |
| CSS の `--tap-min`・`--fs-min`・`--fs-label` | タップする場所の最小（44px）、文字の最小（12px。企画書 U6）、ラベルと項目名の文字の最小（13px。企画書 U6。M2 の T-203 で追加） |

見本（`listPresets()`）は、開くたびに同じ見た目になるようにする（乱数を固定し、時刻や終わらないアニメーションを入れない）。e2e が基準画像と許容0画素で比べる（D-042）。

### URL の引数

| 引数 | 中身 |
| --- | --- |
| `?screen=名前` | その画面を直接開く |
| `?preset=名前` | その画面の見本 |
| `?seed=N` | 乱数のシードを固定する（このとき保存しない） |
| `?selftest` | 画面内の自己テストを走らせる |
| `?sim` | 同じエンジンで数万人分を回し、結果を出す |
| `?name=long` | 選手の名前を8文字の見本にする（名前の折れの確認） |

## 9.5 バランス検証の入口（M1 で追加）

```js
Dopa.sim.playOne(options) -> summary     // 1人分の自動プレイ
Dopa.sim.many(options) -> [summary]      // n 人分
Dopa.sim.stats(rows) -> stats            // 王座獲得率、スピン数、引退の形などのまとめ
Dopa.sim.topShare(rows, p, test) -> ...  // 上位の帯での割合（I8 に使う）
```

`options` は `seed` / `mode` / `policy` / `advice` / `seniorBonus` / `style` / `weightClass` / `gym`。

- `policy`：`'defend'`（防衛を続けて、勇退の条件を満たしたら勇退）／`'moveUp'`（必ず返上して上へ）／`'mixed'`（若いうちは上へ、年がいったら勇退）
- `advice`：`'accept'`（勧告をすべて受ける）／`'refuse'`（3回とも断る）
- ブラウザの `?sim` と `tools/sim.mjs` が同じこのコードを使う（`docs/dev-plan.md` 8節）

## 10. 変えるとき

この約束を変えるときは、PM の承認が要ります（`CLAUDE.md`）。変えたら、この文書と `docs/decisions.md` の両方を直してから、エンジンとUIの担当に伝えます。
