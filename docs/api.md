# ドパ拳 エンジンとUIの約束

更新日：2026-12-14（M3 の計画で PM が追記：8節「M3 で足したもの」〔UI 側の読み書きの入口 `Dopa.ui.store`、控え、壊れたデータ、いつ書くか、前回の設定と効果音の設定の形〕、9節「M3 で足したもの」〔`game.savefull.dest`・`game.last`・`game.lastSendMs`・保存の知らせ・画面 `sim`〕、9.5節〔`Dopa.sim.batch`・`breakdown`、`config.simPage`〕。その前：2026-12-13 M2 の記録〔回41〕で PM が直した：6節の書き間違い〔王者の順位、防衛戦に負けたときの rankAfter、L16〕、7節に L14b〔labels.unranked〕、9節に T-216・T-220・T-217 の画面の約束〔bookArmed・savefull・lostPhase・show の unknown・toTitle の unknown・見本の行の armed の関数形と book・savefull、sortBar・boxerCard。showPending を消した〕。M2 の宿題の回で PM が追記：画面に出す言い方、view の足りない値、T-201〜T-215 の画面の約束。M2 の回3 で PM が追記：T-202 の E1〜E5、画面名、画面の登録口。T-173 で保存の上限を200人に。M1.6 の結果を実装に合わせて PM が追記。M1.6 の issue 対応で PM が追記。M1 で PM が追記。初版は M0 で PO が置いた）

M2 で足したもの（PM。`docs/decisions.md` D-073〜D-075。M2 の回3）：入口 `Dopa.engine.suggestName`（3節。E5）、局面の表の画面名の列（4節）、view の `seniorBonus`（E3）・`condition`（E4）、局面 `titleChoice` の選択肢の `chance`・`strength`（E1）、局面 `advice` の `view.current` の `hopeless`・`trustRate`・`trustRateIfRefused`・`leavesIfRefused`（E2。7節）、`<html data-preset>` と画面の登録口 `Dopa.ui.registerScreen`（9節）。これも**足すだけ**で、消したもの・意味を変えたもの・乱数の引く順を変えたものはない。エンジン側（E1〜E5）を実装するのは T-202（`docs/backlog.md` M2）。9節の画面の登録口は T-201 で dev-ui が作ったものを写した。

M2 の宿題で足したもの（PM。`docs/decisions.md` D-088〜D-090。実装は T-221（dev-engine）、画面の差し替えは T-222（dev-ui））：画面に出す言い方を config に（7節「画面に出す言い方（config）」の L1〜L14）、view とイベントの足りない値（6節・7節「M2 の宿題で足したもの」の L15〜L19）、作成日 `createdAt` と記録に足す項目（8節）、T-201〜T-215 で dev-ui が作った画面の約束（9節「M2 の画面の約束」）、書かれていなかった view の名前と、読み違えやすい値の注記（6節・7節）。これも**足すだけ・広げるだけ**で、消したもの・意味を変えたもの・乱数の引く順を変えたものはない（state の `setupHistory` の写しの中身だけは軽くする。内部の記録で、画面は読まない）。

M1.6 で足したもの（PM 承認。`docs/decisions.md` D-060。issue #2〜#5）：操作 `reroll`、イベント `boxerRerolled`、`boxerCreated` の `reels`・`reroll`、view の `reroll`・`gacha`、モードの選択肢の `growthRate`、`Dopa.save` の `isFull`・`add`・`replace`・`remove`。これも**足すだけ**で、消したもの・意味を変えたものはない。各節の「M1.6 で足したもの」に書いた。実装するのは T-170〜T-172（`docs/backlog.md`）。

M1.6 の結果で足したもの（PM。PO の決定 D-065・D-066、`docs/decisions.md` D-068・D-069）：拒否の理由 `modeLocked`、モードの選択肢の `usesReroll`・`locked`、引き直す前の決め直しの扱い（5節）、`Dopa.save` の細かい決まり（8節）。これも**足すだけ・広げるだけ**で、既存の名前は消していない。

T-173 で変えた値（ユーザーの指示。`docs/decisions.md` D-071）：保存の上限 `Dopa.config.storage.maxBoxers` を50から200に、大きさの目安を200人・800,000文字以下に（8節）。入口の名前・形・返り値は変えていない。

M1 で足したもの（PM 承認。`docs/decisions.md` D-030）：phase `injury`、`term` での `quit`、イベント8種、view のいくつかの項目、`Dopa.save.summary`、`Dopa.sim` の入口。**消したもの・意味を変えたものはない**ので、M2 がこの約束で作った画面はそのまま動きます。

エンジン（`src/engine/`）とUI（`src/ui/`）が同時に作れるように、両者の境目を決めます。M2 はこの約束に沿った仮のエンジンで画面を作り、M3 で本物とつなぎます。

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
| `Dopa.sim` | 多数回の自動プレイ（`?sim` と `tools/sim.mjs` が使う。画面は `src/ui/screen-sim.js` から `batch`・`breakdown` だけ。9.5節、M3） | dev-engine |
| `Dopa.ui` | 画面 | dev-ui |

## 3. エンジンの入口

```js
Dopa.engine.create(options) -> state
Dopa.engine.apply(state, action) -> { state, events }
Dopa.engine.view(state) -> view        // 画面が読むための、平らにした形
Dopa.engine.actions(state) -> [action] // いま出せる操作（UI はこれでボタンを出す）
```

- `apply` は渡された `state` を**書き換えない**。新しい `state` を返す
- 出せない操作を渡したら `{ state, events: [{ type: 'rejected', reason }] }` を返す（例外は投げない）
- `view` は画面のための読み取り専用の形。`state` を直接読んでもよいが、画面が使う値は `view` にそろえる

### M2 で足したもの：おまかせの名前（`suggestName`。E5、T-202）

```js
Dopa.engine.suggestName(state, n) -> string   // 選手作成の「おまかせ」に入れる架空の名前
```

- 企画書3節「『おまかせ』を押すと架空の名前が入る」。画面は「おまかせ」を押すたびに `n` を 0, 1, 2, … と1つずつ増やして呼び、返った名前を入力欄に入れる。画面は名前の表を持たない
- **状態も乱数も変えない**：渡した `state` を書き換えず、`state.rng` も進めない。呼んでも呼ばなくても、そのあとの `apply` の結果（抽選の結果、イベント、乱数の進み方）は同じ
- 同じ `state.seed` と同じ `n` なら同じ名前（局面によらない）。**隣り合う `n`（`n` と `n + 1`）では必ず違う名前**（押すたびに別の名前になる。企画書3節）
- 名前は `Dopa.config.create.nameMaxLength`（8）文字以内で、選手を作るときのおまかせの名前（名前を空で `createBoxer` したとき）と同じ作り方（造語の姓とよくある名）。実在の名前を出さない（`tools/check.mjs`）
- `n` は 0 以上の整数。それ以外を渡したら 0 とみなす。`state` は `Dopa.engine.create` が返したものならどの局面でもよい
- 返った名前を入れて `createBoxer` すると、名前が空でないので、名前のための乱数は引かない（5節「名前が空なら、おまかせの名前のために乱数を引く」の逆）。これは名前を手で入れたときと同じ

### create の options

| 名前 | 中身 |
| --- | --- |
| `seed` | 整数。省いたら呼び出し側が決める（UI は起動時に作る。`?seed=` があればそれ） |
| `mode` | `'normal'` / `'easy'` / `'veryEasy'` |
| `saved` | 先輩に選べる選手の配列（`Dopa.save` が読んだもの）。省いたら空 |

## 4. 局面（phase）

`state.phase` が、いまどの画面かを表します。UI は phase で画面を選びます。

| phase | 画面 | 画面名（M2。9節の `#app[data-screen]`） | 出せる操作 |
| --- | --- | --- | --- |
| `mode` | モード選択 | `mode` | `chooseMode`（選べないモードは出さない。M1.6、D-066）、`back` |
| `create` | 選手作成（入力） | `create` | `createBoxer`（記録と違うモードで残り0なら `modeLocked`。M1.6、D-066）、`back` |
| `created` | 選手作成（抽選の結果。ガチャの目） | `created` | `next`、`reroll`（引き直しが残っているときだけ。M1.6）、`back` |
| `weightClass` | 階級選択 | `weight` | `chooseWeightClass`、`back` |
| `seniors` | 先輩選択 | `seniors` | `chooseSeniors`、`back` |
| `gym` | ジム選択 | `gym` | `chooseGym`、`back` |
| `rankAnnounce` | 序列の発表 | `gymrank` | `next` |
| `term` | 練習（スピン） | `practice`（`spin` が返した試合のイベントは `fight` で見せる） | `spin`、`quit`（自分でやめられるときだけ） |
| `proTest` | プロテスト | `protest` | `next`（再受験するかを聞くときは `answer`） |
| `promote` | 昇格・ランカー入り・挑戦の声 | `promote` | `next` |
| `titleChoice` | 王座を獲ったあとの選択 | `titlechoice` | `titleAction` |
| `advice` | 引退勧告 | `advice` | `answer`（`accept` / `refuse`） |
| `injury` | 怪我の知らせ（中傷・重傷のときだけ。軽傷は帯だけ） | `injury`（重傷は、`spin` が返した `injury`・`retired` のイベントから出す） | `next` |
| `milestone` | 節目のまとめ（克服・開眼・継承） | `milestone` | `next` |
| `classChange` | 階級の変更 | `classchange` | `chooseWeightClass`、`cancel` |
| `transfer` | ジムの移籍の話 | `transfer` | `answer` |
| `result` | 結果カード | `result`（`retired` の `ending` が `honorable` なら、その前に `honor`） | `finish` |

- 画面名の列は M2 で足した（`docs/backlog.md` M2「画面の名前」。PM が決めた）。局面のない画面は `title`（タイトル）、`honor`（勇退）、`savefull`（保存がいっぱい）、`book`（選手名鑑）、`howto`（遊び方）の5つで、全部で23個

- **何も起きなかった節目のまとめは出さない**（企画書 V3）。`milestone` は、克服・開眼・継承・成長型の判明のどれかがあるときだけ入る
- `rankAnnounce` は、段階の最初の期と立場が変わった期だけ入る（序列のあるジムだけ）
- 止まる画面は `state.queue`（待ち行列）に積む。`state.phase` は待ち行列の先頭で、空なら `term`。いまの画面に出す中身は `view.current`（待ち行列の先頭のデータ）に入る
- `titleChoice` は毎期は出さない（企画書 V2）。王座を獲った期と、勇退の条件を満たした期に出る。それ以外の期は「防衛を続ける」とみなして `spin` で流す
- 局面 `mode` で、もう選手を引いていて（抽選の記録がある）、記録と**別のモード**を選ぶと引き直しを1回使う。引き直しの残りが0なら、そのモードの `chooseMode` は `actions` に出ず、渡すと `rejected`（`reason: 'modeLocked'`）。局面 `create` の `createBoxer` も同じ守りで `modeLocked` を返す（M1.6、D-066。5節）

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
{ type: 'reroll' }                                    // M1.6。created で、初期値を引き直す（残りがあるときだけ）
```

**1期＝1タップ**（企画書 V2）。`spin` 1回で、練習のスピン → 試合 → 怪我の抽選まで進み、次の期の `term` に戻ります。止まるのは、階級変更・昇格・王座戦・王座を獲ったあとの選択・引退勧告・節目・ゲームの終わりだけです。王座を保持して防衛を続ける期は `spin` で流れます。

### M1.6 で足したもの：引き直し（`reroll`。企画書3節「初期値のガチャと引き直し」、T-172）

- 出せるのは局面 `created` で、残りが1回以上のときだけ（`actions` に出る）。残り0で渡すと `rejected`（`reason: 'noRerollLeft'`）、ほかの局面では `rejected`（`notAllowed`）
- 名前・スタイル・モードはそのまま。体格・7能力・成長型・天才型・最初から持つ特殊能力を、1回目と同じ抽選で、いまの乱数から引き直す。名前は引き直さない。局面は `created` のまま
- 回数の上限は `Dopa.config.create.rerollMax`（3）。1つの state（`Dopa.engine.create` で作ったもの）の中で数え、`back` で戻っても戻らない。0 に戻るのは新しい state を作ったときだけ（画面ではタイトルまで戻ったとき）
- **戻っても引き直しにはならない**（D-065。D-061 を広げた）：引き直す前でも後でも、`back` で `create`（や `mode`）へ戻って同じモードで `createBoxer` し直すと、**記録した結果**（引き直す前なら1回目、引き直したあとなら最後に引いた結果）が出る。抽選の乱数も id の乱数も引かない。名前とスタイルは決め直したもので、スタイルの+5 と、天才型の分・上限はかけ直す。新しく抽選するのは、`Dopa.engine.create` で作った新しい state の最初の `createBoxer` だけ。1人の選手で出る抽選の結果は「1回目＋引き直し3回」まで
- **抽選の結果は、引いたときのモードに結びつく**（D-066）：`mode` まで戻って記録と**別のモード**を選び、`createBoxer` すると、記録を捨てて、いまの乱数からそのモードで新しく引く。これは**引き直しを1回使う**：イベントは `boxerRerolled` → `boxerCreated` →（特殊能力があれば）`perkGained`、`used` が1増える。id は変わらない。残りが0なら、別のモードの `chooseMode` は `actions` に出ず `rejected`（`modeLocked`）。画面は `view.choices` の `usesReroll`・`locked` で見せる（7節）
- 決め直すときに名前が空なら、おまかせの名前のために乱数を引く（抽選の乱数は引かない）。同じシードでも、名前が空かどうかで以降の乱数が変わる
- 引き直しの記録は `state.reroll = { used, last }`（`last.mode` は引いたときのモード）。これは state の内部の記録で、画面は読まない。画面は `view.reroll` と `view.gacha` を読む（D-069）
- **引き直さず、`created` より前に戻って決め直さなければ、乱数の進み方も結果も M1.6 の前と同じ**。バランスの測定（`Dopa.sim`）は引き直さない1回目の抽選で測る

## 6. イベント（events）

UI は events を順に演出します。エンジンは、演出に要る値をすべて events に入れます（UI が計算し直さない）。

| type | 主な中身 |
| --- | --- |
| `reelStopped` | `ability`、`tier`、`growth`、`before`、`after`、`metric`（指標の名前・数字・単位）、`rankUp` |
| `growthDetail` | その期の伸びの内訳 `parts`（key は下の「読み違えやすい値」。ゾーン・半減・上限は入らない） |
| `zoneEnter` / `zoneContinue` / `zoneEnd` | — |
| `gymLottery` | 出稽古ジムの当たり年（`key`、`label`、`training`） |
| `rankAnnounced` | `rank`（`ace` / `second` / `buried`）、`chance`（確率の目安） |
| `fightStarted` | `kind`、`rounds`、`opponent`（名前・スタイル・強さの見た目）、`titleAtStake` |
| `fightRound` | `round`、`own`、`opponent`（手数・被弾・ダウン） |
| `fightResult` | `result`、`rounds`、`growth`、`record`（通算戦績）、`rankDelta`、`rankAfter` |
| `titleWon` / `titleLost` / `titleDefended` | `title`、`weightClass`、`defenses` |
| `injury` | `severity`、`label`、`effect` |
| `perkGained` / `perkOvercome` / `perkInherited` | `perk`、`from`（継承のとき先輩。選手作成で持ったときは `'create'`。引き直し・決め直しでも `'create'`） |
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

M1.6 で足したイベントと項目（T-172）。

| type | 主な中身 |
| --- | --- |
| `boxerRerolled` | `used`、`left`、`max`（引き直したあとの回数）。このあとに `boxerCreated` と、特殊能力があれば `perkGained`（`from: 'create'`）が続く。`reroll` の操作のときと、記録と別のモードで `createBoxer` したとき（D-066）に出る |
| `boxerCreated`（足した項目） | `reels`（ガチャの目。形は7節の `view.gacha.reels` と同じ）、`reroll`（`{ max, used, left }`）。1回目の抽選でも引き直しでも付く |

### 読み違えやすい値（M2 の宿題で書いた。T-202・T-210・T-211 の報告から）

- **`growthDetail` の `parts`**（上の表の説明を直す）：key は `growthType`（成長型の時期の倍率）・`gym`（ジムと序列。出稽古ジムは当たり年を含む）・`seniors`（1＋先輩の合計）・`mode`（モードの経験値の倍率）・`injury`・`classChange`・`transfer`（どれも、その期に効かなければ 1）・`age`（年齢）・`trust`（勧告を断った分）と、それらをかけた `total`（小数4桁）。ゾーン、半減（`halfGrowthAt`）、上限は parts に**入らない**（ゾーンは役の格、半減と上限は能力ごとの伸びで効く）。表示名は `Dopa.config.labels.growthParts`、並びは `labels.growthPartOrder`（7節 L4）
- **成長型が判明する前も** `parts.growthType` と `parts.total` には成長型の倍率が入っている。画面は成長型の行を「？」で出す（T-210）。`total` から割り算で型が推せる小さな漏れは、M5 で見る（D-082）
- **`fightResult` の `license`**（アマの大会）：その大会で取ったライセンスとは限らず、**それまでで最もよいライセンス**（`career.license`）。その大会で新しく取ったかを画面で言うときは、前の期の値と比べず、言い方を「ライセンス：〇〇」にとどめる
- **アマの `fightResult` の `rounds`** に、相手の試合力（内部の点数）が入っている。画面は出さない（企画書 U9。M5 で消すかを見る）
- **王座を懸けた試合（`fightStarted` の `titleAtStake` が null でない）の `fightResult` の `rankDelta`・`rankAfter`** は、王座の得失の**前**の値。王者の順位（`rankPos`）は `config.career.ranking.top`（1）で、0 ではない。防衛戦に負けたときの `rankAfter` は、その順位（1）に `rankDelta` が乗った値になる（王座を失ったことは入っていない）。そのあと続く `titleLost` の `rankAfter`（L19）が、王座を失ったあとの順位（`config.career.ranking.top`＝1）で、防衛戦に負けたあとの順位はこちらを読む。（M2 の記録で直した：前は「王者は順位 0」と書いていたが誤り。T-221 の dev-engine が見つけた）画面は王座を懸けた試合ではランキングの行を出さない（T-211）
- **`injury` の `at`**：`'fight'`（試合のあと）／`'training'`（練習のあと）。`label`・`note` は具体的な傷病の言い方なので画面に出さない（D-085。出すのは軽傷・中傷の別とドクターストップだけ）
- **`proTestResult`** の `attempts` は**不合格の回数**（合格した回は数えない）。3回目の不合格では、その場で `retired`（`proTestFailed`）が続き、局面 `proTest` の「もう一度受けるか」は出ない。結果カードは `view.result.proTest`（L16）を読む

### M2 の宿題で足したもの（イベント。T-221）

| type | 足す項目 |
| --- | --- |
| `gymLottery` | `short`：当たり年の短い名前（`Dopa.config.gyms` の出稽古ジムの `lottery` の `short`。L5） |
| `fightResult`（`result` が `noFight` のとき） | `reasonLabel`：`reason`（`buried`・`injury`・`hand`・`retake`）の言い方（`Dopa.config.labels.noFightReason`。L6） |
| `titleLost` | `rankAfter`：王座を失ったあとの順位（L19） |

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
  ending                                             // 引退の形（引退していなければ null）
}
```

- 確率は、エンジンが出した**目安の数字**を view に入れる。UI は「ライン」という言葉と内部の点数を出さない（企画書 U9）
- 成長型は、判明するまで view で `null` にする

### M1.6 で足したもの（T-170・T-172）

```js
{
  reroll: { max, used, left },     // 引き直しの回数。どの局面でもある（選手を作る前は used 0）
  gacha: { reels: [...] } | null,  // 局面が created のときだけ。ほかは null
}
```

`gacha.reels` は9本。並びは、体格1本 → 7能力（`Dopa.config.abilityKeys` の順）→ 素質1本。画面は配列の順に左から並べる（止まる順も同じ。企画書「左から順に止まる」）。

```js
{ key: 'physique', kind: 'physique', height: 172, reach: 175, reachKind: 'long', fitClasses: ['feather', 'light'], gold: false }
{ key: 'power', kind: 'ability', label: 'パンチ力', value: 18, rank: 'G', gold: false }   // 7本。value と rank は view.abilities と同じ
{ key: 'talent', kind: 'talent', faces: ['genius'], perks: [{ key, label, note, kind }], gold: true }
```

- 能力の目の `value` は、スタイル・リーチ・天才型の分を足したあとの初期値（`view.abilities` の `value` と同じ丸め）。`rank` もそれと同じ
- 体格の目の `reachKind` は `'long'` / `'short'` / `'even'`。`fitClasses` は `view.boxer.fitClasses` と同じ（表示名は `Dopa.config.weightClasses` から引く）
- 素質の目の `faces` は `'genius'`（天才型）／`'perk'`（特殊能力）／`'minus'`（マイナス能力）／`'none'`（なし）の並び。天才型は `['genius']`（レアの特殊能力は `perks` に入る）。天才型でない選手は、特殊能力とマイナス能力を両方持てば `['perk', 'minus']`、どちらもなければ `['none']`。`perks` の形は `view.perks` と同じ
- `gold` は、素質の目で、天才型かレアの特殊能力を持つときだけ true。ほかの目はいつも false
- **成長型の手がかりを入れない**（成長型はプロテストまで伏せる）

モード選択の選択肢（局面が `mode` の `view.choices`）は `{ key, label, note, abilityCap, growthRate, usesReroll, locked }`。M1.6 で `growthRate`（経験値の基礎の倍率。`Dopa.config.modes` の値。通常 1.0）を足した。`abilityCap` は残すが、M1.6 からはどのモードも100（企画書14節。画面には出さない）。

- `usesReroll`（T-172、D-066）：そのモードを選んで決め直すと、引き直しを1回使う（もう選手を引いていて、引いたときと別のモード）。まだ選手を引いていない state と、引いたときと同じモードでは false
- `locked`（T-172、D-066）：`usesReroll` が true で、引き直しの残りが0。そのモードは選べない（`actions` に `chooseMode` が出ない）。画面は、選べないことが分かる見た目で出す（押せるボタンにしない）

### M2 で足したもの（T-202。E1〜E4、D-073）

どれも view を作るときに計算して入れるだけで、**乱数を引かない**。足すために state に記録を足すのはよい（E2 の数え方など）が、イベントの並びと中身、乱数の進み方、いまある state の項目は変えない。

```js
{
  seniorBonus: 0.135,   // E3。選んだ先輩の成長ボーナスの合計（上限をかけたあと）
  condition: [...],     // E4。次の spin で進む期に効いている状態。何もなければ []
}
```

**E3 `view.seniorBonus`**（企画書11節・17節「3人の合計」）

- 選んだ先輩の成長ボーナスの合計に、上限 `Dopa.config.seniors.totalCap`（+15%）をかけたもの。0.135 なら +13.5%。小数4桁に丸める（練習の伸びの計算に使っている値と同じ）
- 先輩を選ぶ前（局面 `seniors` まで）と、先輩なしで決めたときは 0。どの局面にもある
- 先輩選択の画面で「いま選んでいる人の合計」を出すときは、`apply(state, { type: 'chooseSeniors', ids })` を試しにかけて、返った state の `view(...).seniorBonus` を読む（`apply` は渡した state を書き換えないので、試した state は捨ててよい）。上限の計算を画面でしない
- 1人ずつの値は、いまの `view.choices`（局面 `seniors`）と `view.seniors` の `bonus`（相性をかけたあと。上限はかけていない）

**E4 `view.condition`**（企画書9節「軽傷は帯だけで知らせる」。練習の画面の上の帯が読む）

- **次の `spin` で進む期**に効くと決まっているものの配列。並びは下の表の順。何もない期は `[]`。キャリアが始まる前（局面 `term` より前）も `[]`
- 局面 `term` の画面で読む。期の途中で決まるもの（埋もれの期に試合が組まれないこと、出稽古ジムの当たり年、ドパゾーン）は入らない（`spin` のイベントで出る）

| `key` | いつ入るか | 中身 |
| --- | --- | --- |
| `injury` | 前の期の怪我（軽傷・中傷）が、次の期に効く | `severity`（`'light'` / `'mid'`）、`label`（`Dopa.config.injury.severity` の `label`。「軽傷」「中傷」）、`trainingRate`（その期の練習の伸びの倍率。軽傷 0.7、中傷 0.5）、`noFight`（中傷なら true） |
| `hand` | 「ガラスの拳」で、次の期の試合がない | `noFight: true` |
| `retake` | プロテストを受け直す期で、試合がない | `noFight: true` |
| `classChange` | 階級を変えたあとの最初の期 | `trainingRate`（`Dopa.config.classShift.changeTrainingRate`） |
| `transfer` | ジムを移籍したあとの最初の期 | `trainingRate`（`Dopa.config.gymTransfer.trainingRate`） |

- どの要素にも `key` がある。`trainingRate` と `noFight` は、表にない要素では省く（`noFight` を省いたら false、`trainingRate` を省いたら 1 と読む）
- `trainingRate` は、次の `spin` の `growthDetail` に出る同じ名前の倍率（`injury`・`classChange`・`transfer`）と同じ値
- 怪我の具体的な言い方（イベント `injury` の `note`）は入れない。画面は `label` だけを出す（`CLAUDE.md`「怪我は具体的な傷病名を画面に出さない」）

**E1 局面 `titleChoice` の選択肢**（企画書12節「防衛と、王座を獲ったあとの選択」・17節）

いまの `view.choices` の `defend`・`moveUp` に、次の2つを足す。`changeClass`・`retire` は変えない。

| 選択肢 | 足すもの |
| --- | --- |
| `defend` | `chance`：次の防衛戦の勝率の目安（0〜1、小数3桁）。`strength`：その相手の強さの言い方 |
| `moveUp` | `chance`：上の王座戦（`title` の王座。挑戦の抽選はなく、次の期がそのまま王座戦）の勝率の目安（0〜1、小数3桁）。`strength`：その相手の強さの言い方 |

- `strength` は、試合のイベント `fightStarted` の `opponent.strength` と同じ言い方（`Dopa.config.fight.strengthBands` の `label` のどれか）
- 目安は**乱数を引かずに**出す：相手の試合力は、その試合の相手の真ん中の値（相手を作るときのばらつきを除く。防衛戦は通算の防衛回数の分 `Dopa.config.fight.defenseOpponentPerCount` を足す。モードの割引も同じ）、自分の試合力はいまの能力・特殊能力・先輩・階級のずれで出す（ドパゾーンと相手のスタイルの相性は入れない。引退勧告の見込み `career.titleHopeChance` の勝ちの部分と同じ考え方）。引き分けは分けない
- 同じ選手なら、通算の防衛回数が多いほど `defend` の `chance` は下がる（増えはしない）
- 画面は「目安」として % で出す。試合力そのもの（内部の点数）は view に入れない（企画書 U9）

**E2 局面 `advice` の `view.current`**（企画書12節「トレーナーからの引退勧告」）

いまの `view.current`（`reasons`、`chance`、`refusals`、王者への勧告なら `champion`・`note`）に、次の4つを足す。

| 名前 | 中身 |
| --- | --- |
| `hopeless` | true なら「もう挑戦の声はかからない」と言い切る。続けた場合の見込み（`chance` と同じ `career.titleHopeChance`）が、**この期とその前の期の2期続けて** `Dopa.config.career.advice.hopelessRate`（5%）未満のとき true。王者への勧告（`champion`）では、いつも false |
| `trustRate` | いまの練習の信頼の倍率（`Dopa.config.training.distrustRate` の、断った回数乗。断っていなければ 1） |
| `trustRateIfRefused` | 今回断ったあとの倍率（`distrustRate` の、断った回数＋1 乗）。王者への勧告でも、断れば下がる（いまの作りのとおり） |
| `leavesIfRefused` | true なら、今回断るとジムを離れて引退する（断った回数＋1 が `Dopa.config.career.advice.maxRefusals` 以上）。王者への勧告では、いつも false（王者は断ってもジムを離れない） |

- 「2期続けて」の数え方：プロになったあとの**毎期の終わり**に見込みを見て、5%未満の期が続いた数を数える（勧告が出なかった期も数える。5%以上の期で0に戻る）。数えるための記録は state に足してよい（D-073）。見込みの計算は乱数を引かない
- 倍率は小数4桁に丸める

**E1〜E4 の注記**（T-202 の qa が挙げた点。M2 の宿題で書いた）

- E4：高校の期（プロテストの受け直しでない）は、怪我の `noFight` はいつも false で、`hand` も入らない（アマの大会は必ずある）
- E4：怪我が2つ重なった期は、`label` が「軽傷」で `trainingRate` 0.7 なのに `noFight` が true、がありうる。画面は試合があるかを `label` でなく `noFight` で出し分ける
- E1：相手の目安には、序列（`config.gymRank` の `opponentBonus`）と階級のずれの補正を入れる。挑戦の抽選（`titleHopeChance` の挑戦の部分）は入れない
- E1：`moveUp` の目安は、実際の勝率より低く出る（期の伸びとドパゾーンを入れない約束のため）。画面は「目安」と言う。M5 で見直す
- E2：「2期続けて」の数は `Dopa.config.career.advice.hopelessTerms`（2）。画面はこの数を出すときも config から取る

### 書かれていなかった view の名前（T-202〜T-215 の画面がもう使っているもの。M2 の宿題で書いた）

| 名前 | 中身 |
| --- | --- |
| `boxer.styleLabel`・`weightClassLabel` | スタイル・階級の表示名（階級を選ぶ前は `weightClassLabel` が null） |
| `boxer.fitClasses`・`genius` | 適性階級の key の配列、天才型か |
| `boxer.growthType`・`growthTypeLabel` | 成長型（判明するまで null） |
| `boxer.agingLabel` | 年齢の印（「ピークを過ぎた」「下り坂」など。`Dopa.config.aging` から。印のない年齢は null） |
| `gym.lottery` | 出稽古ジムのいまの当たり年（`gymLottery` と同じ形）か null |
| `career.titleLabel` | いまの王座の表示名（王座なしは null）。階級名は `boxer.weightClassLabel` と組み合わせる |
| `career.ranked`・`bestTitle`・`bestStreak`・`refusals`・`classChanges` | ランカーか、最高位の key（`none`・`ranked`・王座の key）、最長連勝、勧告を断った回数、階級を変えた回数 |
| `career.evaluation` | 評価（**内部の点数**。画面に出さない。企画書 U9） |
| `result.fights` | 試合の記録の配列（`term`、`kind`、`label`、`result`、`resultLabel`、`opponent`、`opponentStyle`、`rounds`、`titleAtStake`） |
| `result.bestTitleLabel`・`endingLabel`・`growthTypeLabel`・`weightClassLabel`・`seniorsUsed`・`titles` | 結果カードの表示名と、連れた先輩（`{ id, name }`）、称号（`{ key, label, note }`） |

- **局面 `classChange` の `view.current`**（T-205 で足した）：`at`（`'proDebut'`・`'promote'`・`'titleVacate'` など、階級を変えられるきっかけ）、`left`（あと何回変えられるか）、`max`（`Dopa.config.classShift.maxChanges`）、`toLabel`（`at` が `'promote'` のときだけ、昇格先の級の表示名）。画面は `max − 変えた回数` を引き算しない
- **称号の「最高総合更新」「連勝記録更新」**（`result.titles`）は、名鑑の記録（`create` の `saved` から作る `state.records`）と比べる。M2 は名鑑が空なので、全員に付く。M3（T-302）で本物の名鑑を渡すまでの仮

### 画面に出す言い方（config。M2 の宿題で足した。T-221）

画面（`src/ui/`）は、ここの言い方を `Dopa.config` から読み、自分で持たない（K5）。値は、T-221 の時点で画面が持っていた言い方と1文字も違わない（T-222 で差し替えても、見た目が変わらないように）。新しい置き場 `Dopa.config.labels` は表示名だけの入れ物で、ゲームの計算には使わない。

| # | 置き場 | 中身（key → 言い方） |
| --- | --- | --- |
| L1 | `career.bestTitleLabels` | 王座に届かなかった最高位の表示名：`none` → 「ランカーに届かず」、`ranked` → 「国内ランカー」。王座は `career.titles` の `label`。エンジンの `bestTitleLabel`（結果カード・L18）と、A級の次の目標（`progress.nextGoal`）もここから作る |
| L2 | `gymRank.ace`・`second`・`buried` の `label` | ジムの序列の立場：「エース」「二番手」「埋もれ」 |
| L3 | `labels.condition` | `view.condition` の言い方：`hand` → 「拳の不調」（具体的な傷病名ではないので可。D-080）、`retake` → 「受け直し」、`classChange` → 「階級変更」、`transfer` → 「移籍」。`injury` は `Dopa.config.injury.severity` の `label`（軽傷・中傷）のまま。エンジンが `view.condition` の各要素に `label` として入れる（L15） |
| L4 | `labels.growthParts`・`labels.growthPartOrder` | 伸びの内訳の行の名前：`growthType` → 「成長型」、`gym` → 「ジムと序列」、`seniors` → 「先輩」、`mode` → 「モード」、`injury` → 「怪我」、`classChange` → 「階級変更」、`transfer` → 「移籍」、`age` → 「年齢」、`trust` → 「信頼」。並びは `['growthType', 'gym', 'seniors', 'mode', 'injury', 'classChange', 'transfer', 'age', 'trust']` |
| L5 | `gyms` の出稽古ジム（`nomad`）の `lottery` の各要素の `short` | 当たり年の短い名前：`jackpot` → 「大当たり」、`normal` → 「ふつう」、`miss` → 「外れ」。イベント `gymLottery` と `view.gym.lottery` にも `short` として入る |
| L6 | `labels.noFightReason` | 試合のない期の理由：`buried` → 「埋もれで組まれず」、`injury` → 「怪我で休養」、`hand` → 「拳の不調で休養」、`retake` → 「プロテストの受け直し」。`fightResult` の `reasonLabel` に入る |
| L7 | `labels.licenses` | ライセンス：`testExempt` → 「プロテスト免除」、`classB` → 「B級から始められる」、`classA` → 「A級から始められる」 |
| L8 | `labels.defenseOpponent` | 防衛戦の相手の呼び方：「指名挑戦者」 |
| L9 | `labels.milestones` | 節目の名前（`perks.milestones` の key）：`highschoolEnd` → 「高校卒業」、`proTestPass` → 「プロテスト合格」、`classB` → 「B級昇格」、`classA` → 「A級昇格」、`ranked` → 「ランカー入り」、`titleWin` → 「王座獲得」 |
| L10 | `growthTypes` の各要素の `note`、`labels.growthStages` | 成長型の1行：`early` → 「高校で伸び、A級から伸びが落ちる型」、`normal` → 「C級・B級でいちばん伸びる型」、`late` → 「A級とランカーで巻き返す型」。時期（`byStage` の key）の並びと名前：`[{ key: 'highschool', label: '高校' }, { key: 'cb', label: 'C級・B級' }, { key: 'a', label: 'A級' }, { key: 'ranked', label: 'ランカー' }]` |
| L11 | `labels.twoNationalWins` | A級ライセンスの理由：「全国優勝2回」 |
| L12 | `labels.transferAt` | 移籍の話のきっかけ（局面 `transfer` の `view.current.at`）：`proDebut` → 「プロ転向」、`classA` → 「A級昇格」 |
| L13 | `labels.injury` | 怪我の知らせの決まった1行：`lead` → 「次の期に響く怪我をしました」、`recovery` → 「回復力を上げるほど、怪我をしにくくなります」、`stopNote` → 「選手の体を守るための判断です」 |
| L14 | `career.advice.conditions` の各要素の `text`、`labels.advice` | ふつうの勧告の理由の、画面に出せる言い方（「評価」の語と、モードでずれる年齢の数を入れない。いまの `note` は内部の説明として残す）：`losingStreak` → 「負けが込み、級の中で遅れを取っている」、`noWin` → 「勝ちから遠ざかっている」、`oldNoTitle` → 「王座に届かないまま、年齢を重ねた」、`declined` → 「体の衰えで、力が落ちてきた」。画面は `view.current.reasons` の key で引く（T-222 では出さない。出すかは PO が決める）。決まった言い方 `labels.advice`：`hopeless` → 「もう挑戦の声はかからない」、`championStays` → 「ジムは離れない」、`leavesNext` → 「次に断ると、ジムを離れて引退になります」 |
| L14b | `labels.unranked` | 順位のない期の言い方：「圏外」。結果カードのランキングの推移（`view.result.rankHistory`。L16）で使う（M2 の記録で、この表にも書いた。前は L16 の行にだけあった） |

- 数を含む言い方（「N回断ると…」「N位」など）は、ひな形を画面に置き、数を view・config から入れる（数そのものを画面に書かない）
- 画面だけの飾りの文（トレーナーのせりふ5種類、序列の発表のひとこと、見出し、ボタンの文字）は、これまでどおり `src/ui/` に置いてよい（T-214 の完了条件4）
- 演出の時間（`gymrank` が自動で進むまでの時間など）は config に置かない。画面の待ち時間の1か所（`src/ui/timing.js`）か CSS 変数に置く（D-089）

### M2 の宿題で足したもの（view。T-221）

どれも view・記録を作るときに入れるだけで、**乱数を引かない**。

| # | 名前 | 中身 |
| --- | --- | --- |
| L15 | `view.condition` の各要素の `label` | L3 の言い方（`injury` は「軽傷」「中傷」） |
| L15 | 局面 `injury` の `view.current.at` | `'fight'` / `'training'`（イベント `injury` の `at` と同じ） |
| L16 | `view.result.proTest` | `{ taken, passed, exempt, total, need }` か null。`taken` は受けた回数（合格した回を含む。免除は 0）、`passed`・`exempt` は真偽、`total` は最後に受けたときの総合（免除は null）、`need` は合格に必要な総合（`Dopa.config.modes` の `proTestTotal`）。高校のうちに引退してプロテストに届かなかった選手は null。保存の記録にも同じ形で入る（8節） |
| L16 | `view.result.rankHistory` の各要素の `label` | その期の呼び方（`view.boxer.label` と同じ言い方。「高3秋」「24歳 春」）。順位のない期の言い方は `Dopa.config.labels.unranked`（「圏外」） |
| L17 | `view.result.bestTitleWeightClass`・`bestTitleWeightClassLabel` | 最高位の王座を獲った階級の key と表示名。最高位が王座でなければ null。画面は「階級名 王座名」と組み合わせる（上の帯の王座名と同じ）。保存の記録にも `bestTitleWeightClass` が入る（8節） |
| L18 | 局面 `seniors` の `view.choices` の各要素 | いまの項目に足す：`record`（`{ w, l, d, ko }`）、`createdAt`（記録の作成日。8節。なければ null）、`bestTitleLabel`（L1 の作り方）、`bestTitleWeightClass`・`bestTitleWeightClassLabel`（記録になければ null）、`perksDetail`（`[{ key, label, note, kind }]`。`view.perks` と同じ形）。画面は保存した選手の配列を id で引かない |
| L19 | `titleLost` の `rankAfter` | 6節。王座を失ったあとの順位（`config.career.ranking.top`） |
| L19 | state の `setupHistory` | 局面ごとの写しに、保存した選手の配列（`savedList`）を持たない（200人で約77万文字になっていた）。`back` で戻ったあとも、局面 `seniors` の `view.choices` はいまと同じ。1期目が始まって戻れなくなったら、`savedList` を空にしてよい（使う所がなければ）。内部の記録で、画面は読まない |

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

### M1.6 で足したもの：保存の上限と入れ替え（企画書12節「引退」、T-171）

```js
Dopa.save.isFull(records) -> boolean                    // 件数が Dopa.config.storage.maxBoxers（200。T-173、D-071）以上なら true
Dopa.save.add(records, record) -> { ok, records, reason }
Dopa.save.replace(records, record, removeId) -> { ok, records, removed, reason }
Dopa.save.remove(records, id) -> { ok, records, removed, reason }
```

- どれも純粋な関数。渡した配列と中の記録を書き換えず、`records` にはいつも新しい配列を返す（失敗のときは、渡したものと同じ中身の新しい配列）。localStorage には触らない（書くのは UI。M3 の T-302）
- `add`：名鑑が上限でなければ、末尾に足して `ok: true`
- `replace`：`removeId` の選手を消し、残りの順を保ったまま、新しい選手を末尾に足す（件数は変わらない）。名鑑が上限でなくても動く。`removed` は消した記録
- `remove`：`id` の選手を消す（名鑑の削除。残りの順を保つ）。`removed` は消した記録
- 成功のときは `ok: true`、`reason: null`。`add` の返り値に `removed` はない。`replace`・`remove` が失敗したときの `removed` は null
- `records` に null・undefined を渡したら、空の名鑑として扱う
- 失敗のときは `ok: false` と `reason`。`reason` は次のどれか

| reason | いつ | 返す関数 |
| --- | --- | --- |
| `noRecord` | `record` が null（保存しない引退）か、形が正しくない（`Dopa.save.isValid` が false） | `add`・`replace` |
| `full` | 名鑑が上限 | `add` |
| `duplicateId` | 同じ `id` の選手が、名鑑（`replace` では消す選手を除いた残り）にもういる | `add`・`replace` |
| `noRemoveId` | `removeId`・`id` が空か、文字列でない | `replace`・`remove` |
| `notFound` | `removeId`・`id` の選手が名鑑にいない | `replace`・`remove` |

- 理由が重なったときに返す順（先に当てはまったものを返す。T-171、D-068）：`add` は `noRecord` → `full` → `duplicateId`。`replace` は `noRecord` → `noRemoveId` → `notFound` → `duplicateId`。`remove` は `noRemoveId` → `notFound`
- `replace` で、消す選手と同じ `id` の新しい選手は入れ替えてよい（`duplicateId` は消したあとの残りで見る）
- `parse` は、上限（200人）を超えるデータも切り捨てずに全部返す（そのとき `isFull` は true。入れ替えで減らせる）
- 大きさの目安：長いキャリアの選手200人の `serialize` が800,000文字以下、1人4,000文字以下（D-064 を D-071 で読み替えた。T-173 のテストで確かめる。実測は長い順200人で約23万文字、1人の最大 約1,300文字）
- 上限のまま引退したときの流れ（UI）：結果カードのあとに「保存がいっぱい」の画面を出し、消す選手を選んで `replace`、または保存しないで終える。決めるまでは名鑑を書き換えない（企画書12節）

### M2 の宿題で足したもの：作成日と、記録に足す項目

- **作成日 `createdAt`**：記録（`toRecord` が返したもの）に、**UI が**足す。形は `Date.prototype.toISOString()` の24文字（例 `"2026-12-13T09:30:00.000Z"`）。エンジンは時刻に触らないので作らない（`toRecord` の `createdTerm` は期の数で、作成日ではない）。並べ替え「作成日」はこの文字列の大小で比べてよい。なければ（古い記録）null として扱い、いちばん古いとみなす。見本の記録には決まった日付を入れる（T-206）
- エンジンは `createdAt` を書き換えず、そのまま通す（局面 `seniors` の `view.choices` の `createdAt`。7節 L18）
- T-221 で `toRecord` に足す項目：`bestTitleWeightClass`（7節 L17）、`proTest`（7節 L16）。どちらも、ない古い記録を `isValid` で落とさない（null として読む）。大きさの目安（1人4,000文字以下）は変えない

### M3 で足したもの：保存の読み書き（UI 側。T-302・T-306・T-307。`docs/decisions.md` D-098〜D-100）

localStorage にさわるのは `src/ui/store.js` の `Dopa.ui.store` だけ（エンジンは触らない。1節）。ほかの画面のファイルは `localStorage` を書かない。

```js
Dopa.ui.store.enabled() -> boolean           // この起動で読み書きするか。URL に ?seed=・?screen=・?sim のどれかがあれば false
Dopa.ui.store.load() -> { records, status, broken, from }
                                              // 起動のときに1回呼ぶ。status：'ok' / 'off'（読み書きしない起動）/ 'unavailable'（使えない）/ 'broken'（読めないデータがあった）
                                              // broken：読めなかった件数（本体）。from：'main' / 'bak' / 'none'
Dopa.ui.store.write(records) -> { ok, reason } // 名鑑を書く。reason：null / 'off' / 'unavailable' / 'failed'（例外。容量超えを含む）
Dopa.ui.store.readLast() -> last | null       // 前回の設定。形が正しくなければ null
Dopa.ui.store.writeLast(last) -> { ok, reason }
Dopa.ui.store.readSound() -> boolean          // 効果音。既定は true（読めないときも true）。画面は M4 の T-403
Dopa.ui.store.writeSound(on) -> { ok, reason }
Dopa.ui.store.status                          // いまの状態（load の status。書けなかったあとは 'failed' にしてよい）
Dopa.ui.store.stats -> { readMs, writeMs, chars }   // 最後の読み込み・書き込みの ms と文字数（e2e が読む）
```

- キーは `Dopa.config.storage` の `key`（本体）・`backupKey`（控え）・`lastKey`（前回の設定）・`soundKey`（効果音）。`src/ui/` にキーの文字を書かない
- どの関数も例外を外へ出さない（`localStorage` を読むだけで例外になる環境を含む）。`enabled()` が false の起動では、localStorage を1度も読まず書かない（`load` は `{ records: [], status: 'off', broken: 0, from: 'none' }`、書く関数は `{ ok: false, reason: 'off' }`）
- **読む**（D-099）：本体を `Dopa.save.parse`。`broken` が 0 ならそれ。1以上なら控えも読み、控えの `broken` が 0 で件数が本体の読めた件数より多ければ控え、そうでなければ本体の読めた分。上限（200人）を超えても切り捨てない
- **書く**（D-099）：本体に `Dopa.save.serialize(records)` を書き、通ったら控えに同じ文字列を書く。本体で例外なら控えは書かず `failed`。起動のときに本体が読めなかった（`broken` が1以上）なら、その起動のあいだは控えを書き換えない。控えの書き込みだけが失敗したときは `ok: true`（本体は書けた）
- **いつ書くか**（D-098）：(1) 上限でない引退は、結果カードに初めて着いたとき（勇退なら `honor` のあと）に `Dopa.save.add`。同じ選手を2回足さない（`duplicateId` は書かない）。(2) 上限のときは、`savefull` で入れ替え（`replace`）を決めたときだけ。「保存しないで終える」と、決める前に閉じたときは書かない。(3) 名鑑の削除（`remove`）を決めたとき。(4) 前回の設定は、1期目が始まったとき（`chooseGym` が通ったとき）。どれも、書けたときだけ `game.saved` を替える
- 書けなかったとき・使えないとき・読めなかったときは、画面に1行の知らせ `[data-store-notice="failed" / "off" / "broken"]` を出す（9節）。使えないときは名鑑0人で遊べる（画面の中だけの名鑑は作らない）
- **前回の設定の形**（`lastKey` に JSON。D-100）：`{ format: 1, mode, name, style, weightClass, gym, seniors: [id, ...] }`。`mode`・`style`・`weightClass`・`gym` は `Dopa.config` の `modes`・`styles`・`weightClasses`・`gyms` にある key、`name` は `Dopa.config.create.nameMaxLength` 文字以内の文字列、`seniors` は文字列の配列（`Dopa.config.seniors.max` 人まで）。どれかが違えば `readLast` は null
- **効果音の設定の形**（`soundKey`）：文字列 `'on'` / `'off'`。それ以外は on
- 記録の `createdAt`（M2 の宿題で足したもの）は、(1) では結果カードに着いたとき、(2) では `savefull` に入るときに UI が足す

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
| `#app[data-screen-unknown="値"]` | 知らない `?screen=` が来たとき（`title` を出して立てる）。M2 の途中では、まだ画面のない局面に進んだときの「準備中」の受け皿も立てる（T-203。T-217 で消す） |
| `<html data-preset="見本名">` | 登録済みの見本を開いたときだけ立てる（M2 で約束に書いた。`tools/shot.mjs` と e2e が読む）。見本のない `?screen=画面` と、その画面に登録のない `?preset=` では立てない（知らない見本名は、その画面の既定の見た目を出す。画面は `?screen=` が正しければ変えず、`data-screen-unknown` も立てない） |

### 画面の足し方（M2。dev-ui のタスクどうしの約束。T-201 で作った）

```js
Dopa.ui.registerScreen(名前, {
  render(root, ctx) { ... },   // root は #app。描き終えたら戻る。例外を投げたら data-ready="error"
  presets: ['見本名', ...],     // 名前のある見本。なければ省く
});
// ctx = { screen, preset, params, config, game, boot }
//   screen：画面名。preset：登録済みの見本名か null。params：Dopa.ui.params（下）。config：Dopa.config
//   game・boot は T-203 で足した（下の「M2 の画面の約束」）
```

- 入口は `src/ui/app.js`。画面は `src/ui/screen-画面名.js` で `registerScreen` を呼ぶ（`src/ui/order.json` で `app.js` より後ろに置く。起動は DOMContentLoaded のあと）。同じ名前を2回登録すると例外
- `listScreens()` は登録の順。`listPresets()` は画面ごとに、登録の順で `{ screen, preset }` を並べる
- `Dopa.ui.params` は URL の引数の写し：`{ screen, preset, seed, name, selftest }`（`screen`・`preset`・`seed`・`name` は文字列か null、`selftest` は真偽）。自己テストの `ctx.params` もこれ
- `?screen=` がないときと知らない名前のときに出す画面は `title`
- ファイルの置き方（画面の見た目 `src/styles/画面名.css`、画面だけの自己テスト `src/ui/selftest-画面名.js` など）は `docs/backlog.md` M2「ファイルの置き方」。T-203 からの進行の土台（エンジンの状態を持ち、phase で画面を選ぶ）が `registerScreen` の形を広げるときは、足すだけにして、この節を PM が直す

### 画面側の目印（自己テストが読む）

| 目印 | 中身 |
| --- | --- |
| `data-primary` | その画面でふつうに進む主ボタン（企画書 V1） |
| `data-confirm` | 2回押しのボタン（引退する・勇退する・返上する・削除など）。いちばん下の行に置かない |
| `data-nowrap` | 1行で見せる文字（能力名など）。折れたら不合格 |
| `data-name` | 選手の名前。`"clip"` は末尾を「…」で省いてよい小さな枠 |
| `data-allow-overflow` / `data-allow-scroll` | はみ出し／縦に1画面の検査から外す（意図したものだけ） |
| CSS の `--tap-min`・`--fs-min` | タップする場所の最小（44px）と、文字の最小（12px。企画書 U6） |

見本（`listPresets()`）は、開くたびに同じ見た目になるようにする（乱数を固定し、時刻や終わらないアニメーションを入れない）。e2e が基準画像と許容0画素で比べる（D-042）。

### M2 の画面の約束（T-201〜T-220 で dev-ui が作ったもの。T-215 までを M2 の宿題で、T-216・T-220・T-217 の分を M2 の記録で写した。正は `src/ui/app.js`・`game.js`・`presets.js`・`selftest.js` の先頭のコメント）

**`registerScreen` の ctx（上の「画面の足し方」を広げた）**：`ctx = { screen, preset, params, config, game, boot }`。

- `game`：進行 `Dopa.ui.game`（`src/ui/game.js`。T-203）。エンジンの状態を1か所で持ち、`start()`・`ensure()`・`view()`・`actions()`・`find(match)`・`send(action, { stay })`・`back()`・`toTitle(opts)`・`go()`・`screenOf(phase)`・`suggestName(n)` を持つ。`send` は `rejected` のとき state も画面も変えず `{ ok: false, reason, events }` を返す。最後の操作のイベントは `game.events`
- `game` が持つ**画面だけの状態**（エンジンの外。操作が通ったとき・新しい state・タイトルへ戻るときに捨てる）：`draft`（選手作成の書きかけ `{ name, style, suggest }`）、`saved`（`create` に渡す保存した選手。M2 は見本だけが入れる。M3 の T-302 で localStorage から）、`seniorPicks`、`gymArmed`、`titleArmed`、`practiceDetail`、`showing`、`fightShowing`。T-216 で足した `bookArmed`（選手名鑑で「削除」を1回押して確かめの見た目のカードの id）、T-220 で足した `savefull`（保存がいっぱいの画面の状態 `{ record, view, armed, skip }`。`record` は新しく引退した選手の記録、`view` は `'entry'`（入口）か `'list'`（一覧）、`armed` は一覧で1回押したカードの id か null、`skip` は「保存しないで終える」を1回押したか。M2 では見本だけが入れる。結果カードからつなぐのは M3 の T-302）
- `game.lostPhase`（T-217）：画面のない局面に来たときの、その局面の名前。`go()` が画面のない局面に来たら、例外も console.error も出さずに state を捨てて `toTitle({ unknown: 局面の名前 })` でタイトルへ戻し、ここに名前を残す（新しい state を作っても消さない）。上の画面だけの状態とちがい、捨てない
- `boot`：URL から開いた起動のときだけ true（`ui.show` で移った先では立たない）。`?screen=` で開いた画面が自動で先へ進まない（K3）ための目印

**画面の移り変わり**（T-203）

| 約束 | 中身 |
| --- | --- |
| `Dopa.ui.show(画面名)` | ボタンから別の画面へ移る。URL は変えない。移った先では `<html data-preset>` を外し、`#app[data-screen]` を移った先の名前にする。自己テストは起動のときだけ走る |
| `Dopa.ui.show(画面名, { unknown: 値 })` | 移った先の `#app` に `data-screen-unknown="値"` を立てる（T-217）。進行が画面のない局面に来たときにタイトルへ戻して、その局面の名前を残すのに使う。e2e の流れのテストはこの目印で落ちる |
| `game.toTitle({ unknown: 局面の名前 })` | state を捨ててタイトルへ戻し、`ui.show('title', { unknown })` で目印を立てる（T-217）。引数なしの `toTitle()` はこれまでどおり |
| （消した）`Dopa.ui.showPending` | 「準備中」の受け皿。T-217 で消した。`#app[data-screen="pending"]` も立たない。画面のない局面は上の `toTitle({ unknown })` で扱う |

**見本の行（`src/ui/presets.js` の RECIPES。T-204〜T-215）**：`screen`、`preset`、`seed`、`mode`、`saved`（配列か、配列を返す関数。200人の見本を一覧のときに作らないため）、`steps`、`stop`、`expect`、`draft`、`picks`（先輩選択で選んである id）、`detail`（伸びの内訳を開いた見た目）、`armed`（1回押して確かめの見た目のジム、または王座のあとの選択肢の key）、`longName`（名前をいつも8文字の見本にする）。T-216・T-220 で足したもの：`armed` は関数 `(view, state, saved) => id` でもよい（選手名鑑で「削除」を1回押したカードの id。`book:delete`、`savefull:confirm`）。`book: { count, check }`（名鑑の中身 `saved` が `count()` 人で、`check(saved)` が true か。`book`・`savefull` の見本が使う）。`savefull: { view, skip }`（保存がいっぱいの見本。`view` は `'entry'` か `'list'`。局面 `mode` のまま止める）。load で、関数の `armed` は `game.bookArmed`（`book`）か `game.savefull.armed`（`savefull`）に入る。`ui.presets.savedBoxers(n)` が保存した選手の見本 n 人を作る（T-216・T-220 も使い回す）。

**画面どうしで使い回す部品（T-206・T-216・T-220）**：

- `ui.sortBar`（`src/ui/sortbar.js`）：並べ替えのボタンの列。`ui.sortBar.create({ keys, initial, onChange })` が `{ node, state(), order(items), press(key) }` を返す。押し直すと逆の順。`ui.sortBar.order(items, keyDef, desc)` は DOM なしで並べる。`ui.sortBar.boxerKeys(config, get)` は保存した選手の並べ替え4つ（評価・最高位・防衛回数・作成日。T-216 で先輩選択から移した。`get(item)` が保存の記録の形を返す。先輩選択は `(it) => it.choice`、名鑑は `(r) => r`）。目印は `button[data-sort="key"]`・`aria-pressed`・`data-dir`・`[data-sort-dir]`
- `ui.boxerCard`（`src/ui/boxercard.js`）：保存した選手のカード。`ui.boxerCard.build(record, config, { tag })` が `{ node, body }` を返す（`tag` は `'div'`〔名鑑〕か `'button'`〔保存がいっぱいの押して選ぶカード〕）。中身は保存の記録と config の言い方だけ。目印は `.bx-card[data-boxer="id"]`・`data-name`・`data-champ`・`data-rank`・`data-best`・`data-record`・`data-ending`・`data-created`・`data-mode`。最高位の階級名（L17）は M2 では出さない（D-094）見本は本物のエンジンで作り、状態を手で書かない（K4）

**画面側の目印（上の表に足すもの）**

| 目印 | 中身 |
| --- | --- |
| `data-label` | ラベルと項目名（能力名、カードの見出し、ボタンの文字）。13px（`--fs-label`）以上（T-203。企画書 U6）。ボタンがじかに持つ文字は目印がなくてもラベルとして見る。説明・注記（12px でよいもの）には付けない |
| `.scroll` | 中だけが縦に動く箱（`seniors`・`result` など。「縦」が○の画面）。箱の中の要素は「縦に1画面に収まる」で比べない |
| `Dopa.ui.screenBusy`・`screenSettle` | 画面が分けて計算している途中／短い間だけ見た目が変わっている途中なら、終わると解決する Promise。自己テストはそれを待つ |

### M3 で足したもの（画面の約束。T-302・T-306・T-307・T-305。`docs/decisions.md` D-098〜D-101）

| 約束 | 中身 |
| --- | --- |
| `game.saved` | 起動のときに `Dopa.ui.store.load()` の `records` を入れる（読み書きしない起動では空のまま。見本は M2 のとおり見本が入れる）。書けたときだけ替わる（8節「M3 で足したもの」） |
| `game.savefull` に足すもの | `dest`：結果カードで押したボタンの行き先 `'mode'`（もう一度遊ぶ）/ `'title'`（タイトルへ）。入れ替えか「保存しないで終える」を決めたら、ここへ進む（M2 の「いつも `title`」を変えた。T-306） |
| `game.last` | 前回の設定（`store.readLast()` の値か null）。`title` の「前回と同じ設定で」、`weight`・`gym` の「前回」の印、`seniors` の最初の選択に使う（T-307）。見本は状態だけを入れる |
| `game.lastSendMs` | 最後の `game.send` にかかった ms（e2e が読む。T-302） |
| `[data-store-notice="off" / "broken" / "failed"]` | 保存の知らせの1行（使えない／読めなかった／書けなかった）。`title`・`result`・`book` と、`savefull` のあとの行き先に出る |
| `[data-last]` | 「前回と同じ設定で」のときの、前回の階級・ジムのカードの印（T-307） |
| 画面 `sim`（24個目） | `?sim` で開く結果の表（T-305。D-101）。`listScreens()` に入れ、見本 `sim:running` を持つ。`?screen=sim` は `Dopa.config.simPage.presetCount` 人・`presetSeed` で回した決まった表。縦に動いてよい画面。タイトルからはつながない |

`?sim` の読み方：ほかに `?screen=` がなければ画面 `sim` を開き、`Dopa.config.simPage.count` 人を回す。`?screen=` があればそちらが先。`?sim` のときは保存を読み書きしない。

### URL の引数

| 引数 | 中身 |
| --- | --- |
| `?screen=名前` | その画面を直接開く |
| `?preset=名前` | その画面の見本 |
| `?seed=N` | 乱数のシードを固定する（このとき保存を読まず書かない。M3 で `?screen=` と `?sim` も同じ。8節「M3 で足したもの」） |
| `?selftest` | 画面内の自己テストを走らせる |
| `?sim` | 同じエンジンで数千人分を回し、結果の表を出す（画面 `sim`。M3 の T-305。保存を読み書きしない） |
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

### M3 で足したもの：`?sim` の画面のための入口（T-310。実装は dev-engine、使うのは T-305 の `src/ui/screen-sim.js`。D-101）

```js
Dopa.sim.batch({ seed, start, count }) -> [summary]   // start 番目から count 人分。i 人目は seed と i だけで決まる
Dopa.sim.breakdown(rows) -> { total, byMode, byWeightClass, byGym }
// total・各行：{ key, label, n, titleRate, worldRate, doctorStopRate, medianSpins }
//   total の key は 'all'。率は 0〜1。label は config の言い方。byMode は config.modes の順、byWeightClass・byGym も config の順
```

- `batch` は、i 人目のモードを `config.modes` の順にくり返す（通常・接待・超接待・通常…）。ほかの options は `tools/sim.mjs` の基準の集合と同じ（先輩なし、`policy`・`advice` は基準の集合の値）。`start` を分けて回しても、まとめて回しても同じ行になる
- 足すだけ：`playOne`・`many`・`stats`・`topShare` の結果と、乱数の引く順を変えない
- `Dopa.config.simPage = { count, chunk, presetCount, presetSeed }`：ブラウザの `?sim` で回す人数、1かたまりの人数、見本（`?screen=sim`）で回す人数とシード。値は T-310 で dev-engine が測って決める（`presetCount` 人が node で2秒以内）
- 画面（`src/ui/`）が使ってよい `Dopa.sim` の名前は `batch`・`breakdown` だけ（2節。`src/ui/screen-sim.js`・`selftest-sim.js` から）

## 10. 変えるとき

この約束を変えるときは、PM の承認が要ります（`CLAUDE.md`）。変えたら、この文書と `docs/decisions.md` の両方を直してから、エンジンとUIの担当に伝えます。
