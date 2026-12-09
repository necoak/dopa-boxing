# ドパ拳 エンジンとUIの約束

更新日：2026-12-09（M2 の回3 で PM が追記。M1 でも PM が追記。初版は M0 で PO が置いた）

M1 で足したもの（PM 承認。`docs/decisions.md` D-030）：phase `injury`、`term` での `quit`、イベント8種、view のいくつかの項目、`Dopa.save.summary`、`Dopa.sim` の入口。**消したもの・意味を変えたものはない**ので、M2 がこの約束で作った画面はそのまま動きます。

M2 で足したもの（PM 承認。`docs/decisions.md` D-052）：画面が要る値5件（E1〜E5。3節・7節の ★）、局面と画面名の対応（4節）、画面の登録口と見本の目印（9節）。**ここでも消したもの・意味を変えたものはない。** 印 ★ の付いた項目が M2 で足したもの。

エンジン（`src/engine/`）とUI（`src/ui/`）が同時に作れるように、両者の境目を決めます。M2 からは、画面を本物のエンジンにつないで作ります（`docs/backlog.md` の M2 の節）。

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

// M2 で足した入口（★。どちらも state を書き換えず、state.rng も進めない）
Dopa.engine.suggestName(state, n) -> string          // ★E5 「おまかせ」の名前
Dopa.engine.seniorBonus(state, ids) -> number | null // ★E3 先輩を ids にしたときの成長ボーナスの合計
```

- `apply` は渡された `state` を**書き換えない**。新しい `state` を返す
- 出せない操作を渡したら `{ state, events: [{ type: 'rejected', reason }] }` を返す（例外は投げない）
- `view` は画面のための読み取り専用の形。`state` を直接読んでもよいが、画面が使う値は `view` にそろえる

### M2 で足した入口（★）

| 入口 | 約束 |
| --- | --- |
| `suggestName(state, n)`（E5） | 選手作成の「おまかせ」で入力欄に入れる架空の名前を返す。`n` は0以上の整数（UI は押した回数を渡す）。**`state.seed` と `n` だけで決まる**（同じなら同じ名前）。**`n` と `n + 1` では必ず違う名前。** 名前の表は、`createBoxer` に空の名前を渡したときと同じもの（`src/engine/boxer.js`）。`Dopa.config.create.nameMaxLength` 文字以内。state も `state.rng` も変えないので、呼んでも呼ばなくても、そのあとの選手の抽選は同じ。どの phase でも呼べる（UI は `create` で使う） |
| `seniorBonus(state, ids)`（E3） | phase が `seniors` のとき、先輩を `ids`（0〜`Dopa.config.seniors.max` 人）にしたら付く成長ボーナスの合計を返す。相性をかけ、上限 `Dopa.config.seniors.totalCap` をかけたあとの値で、**同じ `ids` で `chooseSeniors` をしたあとの `state.seniorBonus` と同じ値**（小数4桁）。`ids` が空なら 0。`chooseSeniors` が `rejected` を返す `ids`（多すぎる、重なり、知らない id）と、phase が `seniors` でないときは `null`。UI は選ぶたびにこれを呼んで「合計 +N%」を出す（上限の計算を画面でしない） |

### create の options

| 名前 | 中身 |
| --- | --- |
| `seed` | 整数。省いたら呼び出し側が決める（UI は起動時に作る。`?seed=` があればそれ） |
| `mode` | `'normal'` / `'easy'` / `'veryEasy'` |
| `saved` | 先輩に選べる選手の配列（`Dopa.save` が読んだもの）。省いたら空 |

## 4. 局面（phase）

`state.phase` が、いまどの画面かを表します。UI は phase で画面を選びます。

| phase | 画面 | 画面名 ★ | 出せる操作 |
| --- | --- | --- | --- |
| `mode` | モード選択 | `mode` | `chooseMode`、`back` |
| `create` | 選手作成（入力） | `create` | `createBoxer`、`back` |
| `created` | 選手作成（抽選の結果） | `created` | `next`、`back` |
| `weightClass` | 階級選択 | `weight` | `chooseWeightClass`、`back` |
| `seniors` | 先輩選択 | `seniors` | `chooseSeniors`、`back` |
| `gym` | ジム選択 | `gym` | `chooseGym`、`back` |
| `rankAnnounce` | 序列の発表 | `gymrank` | `next` |
| `term` | 練習（スピン） | `practice` | `spin`、`quit`（自分でやめられるときだけ） |
| `proTest` | プロテスト | `protest` | `next`（再受験するかを聞くときは `answer`） |
| `promote` | 昇格・ランカー入り・挑戦の声 | `promote` | `next` |
| `titleChoice` | 王座を獲ったあとの選択 | `titlechoice` | `titleAction` |
| `advice` | 引退勧告 | `advice` | `answer`（`accept` / `refuse`） |
| `injury` | 怪我の知らせ（中傷・重傷のときだけ。軽傷は帯だけ） | `injury` | `next` |
| `milestone` | 節目のまとめ（克服・開眼・継承） | `milestone` | `next` |
| `classChange` | 階級の変更 | `classchange` | `chooseWeightClass`、`cancel` |
| `transfer` | ジムの移籍の話 | `transfer` | `answer` |
| `result` | 結果カード | `result` | `finish` |

**画面名**（★。`Dopa.ui.listScreens()` の名前、`?screen=` の値。英小文字だけ）は、M2 で全部で22個（`docs/backlog.md` の M2 の節「画面の名前」）。上の表の17個のほかに、局面と1対1でない画面が5つある。

| 画面名 | 画面 | いつ出すか |
| --- | --- | --- |
| `title` | タイトル | エンジンの前（`create` の前）。phase はない |
| `fight` | 試合（アマの大会、ふつうの試合、王座戦、防衛戦） | phase `term` で `spin` が返したイベント（`fightStarted`・`fightRound`・`fightResult`・`titleWon`・`titleDefended`・`titleLost`）から出す。試合のない期は出さない |
| `honor` | 勇退 | `retired` のイベントの `ending` が `honorable` のとき、`result` の前に出す |
| `book` | 選手名鑑 | エンジンの外（`Dopa.save` で読んだ記録を出す） |
| `howto` | 遊び方 | エンジンの外（`Dopa.config` を出す） |

重傷（ドクターストップ）は、`spin` が返した `injury`・`retired` のイベントから `injury` の画面の見本 `injury:stop` の形で出す（phase `injury` には入らない）。

- **何も起きなかった節目のまとめは出さない**（企画書 V3）。`milestone` は、克服・開眼・継承・成長型の判明のどれかがあるときだけ入る
- `rankAnnounce` は、段階の最初の期と立場が変わった期だけ入る（序列のあるジムだけ）
- 止まる画面は `state.queue`（待ち行列）に積む。`state.phase` は待ち行列の先頭で、空なら `term`。いまの画面に出す中身は `view.current`（待ち行列の先頭のデータ）に入る
- `titleChoice` は毎期は出さない（企画書 V2）。王座を獲った期と、勇退の条件を満たした期に出る。それ以外の期は「防衛を続ける」とみなして `spin` で流す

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
  // M2 で足したもの（★）
  seniorBonus,                                       // ★E3 いま効いている先輩の成長ボーナスの合計
  condition                                          // ★E4 今期（次の spin）に効くことが決まっている状態
}
```

- 確率は、エンジンが出した**目安の数字**を view に入れる。UI は「ライン」という言葉と内部の点数を出さない（企画書 U9）
- 成長型は、判明するまで view で `null` にする

### M2 で足した項目（★。T-202 で dev-engine が足す）

どれも足すだけ。足しても、同じシードと同じ操作の並びなら、イベントの並びと中身、乱数の進み方、state（足した項目を除く）は足す前と同じ。値を作るのに乱数を引かない。

**E1：`view.choices`（phase が `titleChoice`）**

```js
[
  { key: 'defend', label, defenses, winChance /*★*/, strength /*★*/ },
  { key: 'moveUp', label, title, winChance /*★*/, strength /*★*/ },  // 上の王座があるときだけ
  { key: 'changeClass', label },                                      // 変えられるときだけ
  { key: 'retire', label },                                           // 勇退の条件を満たすときだけ
]
```

| 項目 | 中身 |
| --- | --- |
| `winChance` | 次の期にその試合（`defend` は次の防衛戦、`moveUp` は上の王座戦）をしたときに勝つ見込みの目安。0〜1、小数3桁。自分の試合力から相手の試合力を引いた差を `Dopa.config.fight.logisticScale` のロジスティックに通す（`Dopa.career.titleHopeChance` の勝ちの部分と同じ作り。引き分けは数えない）。相手の試合力は、その試合の基準（防衛戦はいまの王座の王座戦の基準。上の王座戦はその王座戦の基準）＋その王座の階級の壁＋（防衛戦だけ）通算の防衛回数 × `defenseOpponentPerCount`＋ジム内の序列・階級のずれ・モードの補正。**乱れ（`opponentJitter`）と、相手のスタイルの相性は入れない**（相手はまだ決まっていない）。自分の試合力は大きな試合として測り、ドパゾーンは入れない。防衛の回数が多いほど `defend` の目安は下がる |
| `strength` | 相手の強さの言い方。`Dopa.config.fight.strengthBands` の `label` のどれか。`winChance` と同じ「自分 − 相手」で選ぶ（`fightStarted` の `opponent.strength` と同じ物差し） |

**E2：`view.current`（phase が `advice`）**

```js
{ reasons, chance, refusals, champion, note,   // M1 からあるもの（champion・note は王者への勧告だけ）
  hopeless /*★*/, refuseTrainingRate /*★*/, leavesIfRefused /*★*/ }
```

| 項目 | 中身 |
| --- | --- |
| `hopeless` | `true` なら、画面は「もう挑戦の声はかからない」と言い切る（企画書12節）。王座を保持していないプロの選手について、**勧告を出すかどうかに関わらず毎期の終わりに**、勧告の `chance` と同じ見込みの目安（`Dopa.career.titleHopeChance`、小数3桁）を測り、`Dopa.config.career.advice.hopelessRate` 未満の期が続いた数を state に持つ。その数が `Dopa.config.career.advice.hopelessTerms`（★ config に足す。企画書の「2期続けて」の 2）以上で勧告を出すとき `true`。見込みが基準以上の期、王座を保持している期、高校の期は数を0に戻す。その期の数を数えてから、その期の勧告を判定する（勧告の出た期を「続いた期」の2期目に数える）。王者への勧告では `false` |
| `refuseTrainingRate` | 今回断ったあとの練習の倍率（信頼）。`Dopa.config.training.distrustRate` の（`refusals` + 1）乗、小数3桁。王者への勧告でも同じ（断った回数と練習の下がり方は、ふつうの勧告と同じ） |
| `leavesIfRefused` | 今回断るとジムを離れて引退になるなら `true`（王者への勧告でなく、`refusals` + 1 が `Dopa.config.career.advice.maxRefusals` 以上）。王者への勧告では `false` |

**E3：`view.seniorBonus`**

いま効いている先輩の成長ボーナスの合計（`state.seniorBonus` と同じ。先輩を選ぶ前と、先輩なしは 0）。選んでいる途中の合計は、3節の `Dopa.engine.seniorBonus(state, ids)` で読む。

**E4：`view.condition`**

```js
condition: null | {                       // 1期目が始まる前（ジムを決める前）は null
  injury: null | { severity, label, note, trainingRate },
  noFight: null | 'injury' | 'hand' | 'retake',
  classChange: boolean,
  transfer: boolean,
}
```

次の `spin`（今期）に効くことが、もう決まっている状態。前の期の終わり（`spin` の最後）や、階級の変更・移籍の操作で決まる。`spin` の中で引く抽選（埋もれの期に試合が組まれない、など）は入らない。何もない期は `{ injury: null, noFight: null, classChange: false, transfer: false }`。

| 項目 | 中身 |
| --- | --- |
| `injury` | 前の期の怪我が今期に効いているとき。`severity` は `light` か `mid`（重傷は引退なので来ない）、`label`・`note` は `injury` のイベントと同じ言い方（傷病名ではない）、`trainingRate` は今期の練習の倍率（怪我の分だけ）。**軽傷は画面を出さないので、帯はこれを読んで知らせる**（企画書9節） |
| `noFight` | 今期は試合が組まれないと決まっている理由。`fightResult` の `reason` と同じ言葉：`injury`（中傷）、`hand`（ガラスの拳）、`retake`（プロテストの受け直し）。決まっていなければ `null` |
| `classChange` | 今期は階級を変えた期（練習 × `Dopa.config.classShift.changeTrainingRate`） |
| `transfer` | 今期は移籍した期（練習 × `Dopa.config.gymTransfer.trainingRate`） |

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
| `#app[data-screen-unknown="値"]` | 知らない `?screen=` が来たとき。画面は `title` を出す |
| `<html data-preset="見本名">` ★ | 見本（`?preset=`）で開いたとき立てる。見本なしでは立てない（`tools/shot.mjs` と e2e が読む） |
| `<html data-preset-unknown="値">` ★ | 知っている画面に、その画面にない `?preset=` が来たとき。画面は既定の状態（`?screen=` だけと同じ）で出す。T-204 から全画面に共通の自己テストがこれを不合格にする。知らない `?screen=` のときは `?preset=` を見ない（立てない） |
| `Dopa.ui.params` ★ | URL の引数を読んだもの：`{ screen, preset, seed, name, selftest }`（`selftest` は真偽、ほかは文字列か null）。自己テストの `ctx.params` |

### 画面の登録口（★。T-201 で dev-ui が決めた）

```js
Dopa.ui.registerScreen('画面名', {
  render(root, ctx) { ... },          // root は #app（空にしてから呼ぶ）。DOM を足すだけ
  presets: { '見本名': { ... } },     // なくてよい。書いた順に listPresets() に並ぶ
});
// ctx = { screen, preset, props, params, config }
//   screen：画面名、preset：見本名か null、props：見本の中身（見本でなければ {}）、
//   params：Dopa.ui.params、config：Dopa.config
```

- 入口は `src/ui/app.js`。描くのは読み込みが全部済んでから（`DOMContentLoaded` のあと）。同じ名前を2回登録すると例外
- 置き方（約束ではなく dev-ui の決まり。あとのタスクはこれに合わせる）：画面は `src/ui/screen-画面名.js`、見た目は `src/styles/画面名.css`、その画面だけの自己テストは `src/ui/selftest-画面名.js`。外側の要素は `<section class="screen 画面名">`。ボタンの行き先は `data-action`（`start`・`book`・`howto`・`again` など）
- 見本の中身（`props`）の作り方は T-204 で変わる（決まったシードと操作の並びから作る。`docs/backlog.md` の K4）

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
