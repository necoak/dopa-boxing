# ドパ拳 エンジンとUIの約束

更新日：2026-12-12（T-173 で保存の上限を200人に。M1.6 の結果を実装に合わせて PM が追記。M1.6 の issue 対応で PM が追記。M1 で PM が追記。初版は M0 で PO が置いた）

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
| `Dopa.sim` | 多数回の自動プレイ（`?sim` と `tools/sim.mjs` が使う） | dev-engine |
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

### create の options

| 名前 | 中身 |
| --- | --- |
| `seed` | 整数。省いたら呼び出し側が決める（UI は起動時に作る。`?seed=` があればそれ） |
| `mode` | `'normal'` / `'easy'` / `'veryEasy'` |
| `saved` | 先輩に選べる選手の配列（`Dopa.save` が読んだもの）。省いたら空 |

## 4. 局面（phase）

`state.phase` が、いまどの画面かを表します。UI は phase で画面を選びます。

| phase | 画面 | 出せる操作 |
| --- | --- | --- |
| `mode` | モード選択 | `chooseMode`（選べないモードは出さない。M1.6、D-066）、`back` |
| `create` | 選手作成（入力） | `createBoxer`（記録と違うモードで残り0なら `modeLocked`。M1.6、D-066）、`back` |
| `created` | 選手作成（抽選の結果。ガチャの目） | `next`、`reroll`（引き直しが残っているときだけ。M1.6）、`back` |
| `weightClass` | 階級選択 | `chooseWeightClass`、`back` |
| `seniors` | 先輩選択 | `chooseSeniors`、`back` |
| `gym` | ジム選択 | `chooseGym`、`back` |
| `rankAnnounce` | 序列の発表 | `next` |
| `term` | 練習（スピン） | `spin`、`quit`（自分でやめられるときだけ） |
| `proTest` | プロテスト | `next`（再受験するかを聞くときは `answer`） |
| `promote` | 昇格・ランカー入り・挑戦の声 | `next` |
| `titleChoice` | 王座を獲ったあとの選択 | `titleAction` |
| `advice` | 引退勧告 | `answer`（`accept` / `refuse`） |
| `injury` | 怪我の知らせ（中傷・重傷のときだけ。軽傷は帯だけ） | `next` |
| `milestone` | 節目のまとめ（克服・開眼・継承） | `next` |
| `classChange` | 階級の変更 | `chooseWeightClass`、`cancel` |
| `transfer` | ジムの移籍の話 | `answer` |
| `result` | 結果カード | `finish` |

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
| `growthDetail` | その期の伸びの内訳（ジムと序列、成長型、モード、先輩、ゾーン、怪我、階級変更、年齢、半減、上限） |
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
| `#app[data-screen-unknown="値"]` | 知らない `?screen=` が来たとき |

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
