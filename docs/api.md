# ドパ拳 エンジンとUIの約束

更新日：2026-12-26（M7 の回13n：PM が、PO の決定 D-198〔ユーザーの意見その5、T-721 の返事〕に合わせて、E58〔受け直しの期の呼び方〕・E59〔移籍の見比べ〕を7節に「まだ」と書き、E52 と T-720 を実装〔ee7ffa4〕に、E53〜E55 を実装〔fcd301f。検証は回13i〕に合わせて直し、9節の「連打の守り」を済んだ形にし、T-725 で足す部品 `parts.abilityBand`・`parts.sheet` の予定を書いた。D-199）。前の更新日：2026-12-26（M7 の回13p：PM が、D-195〔ユーザーの意見その4〕の約束 E53〜E57〔地元開催と敵地、ジムの値と言葉、科学ジムの早見え、秘めた力、先輩の候補の能力〕を7節に「まだ実装していない」と書き、E48〜E51 と T-719 を実装〔2a1b91c・735f5ce・9433b33〕に合わせて済んだ形にし、9節の「連打の守り」に T-720 の予定の形を書いた。D-196）。前の更新日：2026-12-26（M7 の回10p：PM が、D-190 とシニアPM の答え〔`docs/reviews/2026-12-25-senior-pm-m7.md`〕に合わせて、M7 で足す E48〜E52 と T-717 で外す項目の約束を、7節の「M7 で足すもの」に書いた〔まだ実装していない〕。9節に、T-701・T-702・T-704 で入ったもの〔安全領域・連打の守り・試合の舞台〕を済んだ形で、T-719 の守り 500ms を予定で書いた。D-192）。前の更新日：2026-12-25（M7 の計画：PM が、頭の T-522 の予定を済んだ形にし、4節 honor・7節 E24・9節 practice の `quit` を実装〔49b5177〕に合わせ、M7 で足す予定の E48〜E52 を頭に書いた。D-187）。前の更新日：2026-12-24（M5 の回47a の前：PM が、PO の決定 D-182 を受けて T-522 の約束の予定を頭に書き〔D-183〕、4節の honor の来る道に印を付け、`rankAnnounce` の説明を実装どおりに直した）。前の更新日：2026-12-24（M5 の回45：PM が、宿題の「PM（M6 の回35）」の 2026-12-20〜21 の行〔T-603・T-604a・T-604b・T-605・T-606・D-149・回10b・回10c・T-609〕、「PM（M5 の回32）」の残りの2行〔T-513 の目印・つなぎの字・`data-omit`・recap の順位、fight・practice の `data-fit` の段、動きを減らす設定の移り変わり〕、「PM（回45 の api.md）」の行〔回37・38・39・39b・44a〕と、束A・B・C で足した口と目印を、実装〔HEAD 33813dd の `src/engine/`・`src/ui/`・`src/styles/`〕を読んで名前を合わせて書いた：7節の新しい「M6 の細部（回45）」、M6-2 の `ceilingRank` の字の書きぶり、M6-7 の `skillGained` の位置、M6-8 の下馬評の技の分と `hopeless` の期の数〔config の `hopelessWarnTerms` 3〕、E39 の `defenseHard`、M6-9 の `Dopa.sim` の行と 9.5節の `options.watch`、9節の「共通の部品」〔`parts.notice` の `goal`・`parts.goalPanel`・`noticeGoal`・`watchLadder`、`parts.phrases` の送りがなの決まり・`joinNumbers`・M5 で小箱にした文の表・seniors の倍率の形〕、「知らせの画面の形」の `goal`、「説明の文の折れの検査の道具」〔`ui.phraseFill`・`phraseText`・`phraseArmed`・`allOk`〕、自己テストの共通の道具〔`ui.ok`・`NO_STATE`・`q`・`qa`〕、「縦の空きの検査」、practice の `data-fit` を "1"〜"4" に、新しい「M5 と M6 の T-609 で入った画面の目印（回45）」と動きを減らす設定の移り変わり。どれも足すだけか、済んだ形への書き直しで、約束を変えたものはない）。その前の更新日：2026-12-23（M5 の残りの回24 の前：PM が、宿題の「PM（M6 の回35）」のうち 2026-12-22〜23 の行を書いた〔M6 の注を実装済みに直した、7節 M6-1 の `cleanLast`、M6-2 の伸びしろの段と画面の言葉の鍵と「高みへの伸び」、M6-5 の起きたことの出し方〔D-160 (2)〕とダウンの順、M6-6 の `c4`・`b6`、M6-7 の画面の読み方、E35 の `badge`、9節の「M6 で入った画面の目印」〕。D-164。2026-12-21 の行〔T-604b・T-605・T-606・D-149・回10b・回10c・T-609〕は回43 の記録で書く。その前に、2026-12-20 の M6 の回3：PM が、PO の決定 D-144 とシニアPM の返事を受けて、M6 で変える約束を「M6 で変える（まだ実装していない。2026-12-20 時点）」と時点つきで書いた〔冒頭のまとめ、7節の「M6 で変えるもの（M6-1〜M6-10。E41〜E47）」、3節・6節・7節 E1・E3・E4・E37・E39・8節・9.5節の注〕。あわせて、M5 の T-512 で決まった細部〔宿題の (a)〜(h)〕を 7節 E36〜E40 のあとに書き、E36〜E40 の見出しを実装済みにした。D-145。その前に、M6 の計画：PM が、M6 で変える予定の場所だけを冒頭の「M6 で変える予定」に書いた〔中身は M6 の回3。D-143〕。その前に、M5 の回8 のあとの組み直し：PM が、ユーザーの意見と決定 D-138 を受けて、view とイベントに足すもの E36〜E40〔`view.goal`・`view.nextFight`・`fightStarted` の `stakes`・`big`・`view.danger`・`view.recap`。言葉としきい値は `config.outlook`〕を「T-512 で足す（まだ実装していない）」と時点つきで書いた〔冒頭の「M5 の回8 のあとで書いたもの」、6節 `fightStarted`、7節の view の形と「M5 で足すもの」〕。D-139。その前に、同じ日の M5 の割り当て表の回7：PM が、PO の決定 D-135 を受けて、M5 で変える約束を「まだ実装していない」と時点つきで書いた〔冒頭の「M5 の回7 で書いたもの」、4節の `titleChoice` の出る期と `rankingBout` のずれの注、6節 `fightResult` の防衛戦の引き分けと `injury` の `note`、7節 E18・E25 の `config.injury.labels`・`note`、`view.result` の `rankHistory`〕。D-136。その前に、2026-12-19 の M4 の記録〔M4 の割り当て表の回60〕：PM が、M4 で入ったものを実物のとおりに書き足し、M4 の書きぶりを済んだ形にした〔冒頭の「M4 の記録で書いたもの」、7節 E32〜E35・8節の見出し、9節の「待ち時間」の演出の14場面の値、「演出（M4）」の持ち越すきっかけと演出の中の目印の表、「効果音と振動」の26個の名前、「押しっぱなし」、「共通の部品」の `parts.phrases`・`noticeFx`・`once`、折れの検査の道具、画面ごとの目印の M4 の行、V1 の absolute の枝のテスト〕。意味を変えたのは D-113 の写しの1か所。D-128。その前に、2026-12-15（M4 の T-407 のあと、T-403 の前に PM が、PO の返事 D-111 (2) を受けて 9節の「演出（M4）」に練習の帯の行、practice の目印に `data-band-before`〔T-423〕、7節 E35 の注に返事を書いた。足すだけ。D-115。その前に、M4 の T-402 のあと、T-407 の前に PM が、PO の決定 D-109 を受けて 7節に E35 `fightResult.beforeFight`〔T-421〕、6節の `fightResult` の行、9節の「演出（M4）」と fight の目印に `data-band-before`〔T-422〕を書いた。足すだけ。D-110。その前に、2026-12-14 に M4 の割り当て表の回4 で PM が、M4 の約束を書いた：T-405 で入ったものを済んだ形に、7節に E32〜E34〔T-414〕、8節に音と振動の設定の口〔T-403〕、9節に演出・効果音と振動・押しっぱなし・`parts.phrases`・名鑑の削除の失敗の1行・新しい見本と目印。足すだけ。D-103。その前に、M3 の記録〔M3 の割り当て表の回24〕で PM が、T-309・T-305 で入ったものを書き、M3 の書きぶりを済んだ形にした。D-097。その前に、M3 の T-302 のあと、T-309 の前に PM が宿題を片付けた：T-307・T-308・T-302 で入ったものを済んだ形に、PO の決定 D-089 を 8節・9節に写した。D-090〜D-092。その前に、2026-12-13 に M3 の割り当て表の回4 で PM が追記。M2 の記録〔割り当て表の回55〕で PM が追記。T-226 のあと、T-213 のあと、T-210 のあと、T-207 のあと、T-203 のあと、M2 の回3、M1 でも PM が追記。初版は M0 で PO が置いた））

**M7 で足すもの・外すもの（2026-12-26 の回13n に PM が書き直した。D-187・D-190・D-192・D-195・D-196・D-198・D-199。形と決めの正は、7節の「M7 で足すもの（E48〜E59）と T-717 で外すもの」。タスクは `docs/backlog.md` の M7）**：

| 番号 | 中身 | タスク | いま |
| --- | --- | --- | --- |
| E48 | `view.abilities[].potential` | T-705 | 実装済み（2a1b91c） |
| E49 | 対戦カードの両者の `abilities` | T-706 | 実装済み（735f5ce） |
| E50 | `view.career.titleCall`、局面 `rankAnnounce` の `before`・`titleCall`・`titleCallBefore` | T-706 | 実装済み（735f5ce） |
| E51 | ジムの候補と移籍の `titleCall`・`trait` | T-706 | 実装済み（735f5ce）。値と言葉は E54 で変わる |
| E52 | 相手の `country` | T-708 | 実装済み（ee7ffa4） |
| E53 | 地元開催と敵地 `venue` | T-721 | 実装は入った（fcd301f）。検証は回13i |
| E54 | ジムの値と言葉（町の序列なし、`trait`、`feature`） | T-721 | 実装は入った（fcd301f）。検証は回13i |
| E55 | 科学ジムの、伸びしろの早見え | T-721 | 実装は入った（fcd301f）。検証は回13i |
| E56 | 秘めた力 `view.hiddenPower` ほか | T-723 | **まだ** |
| E57 | 先輩の候補の `abilities` | T-724 | **まだ** |
| E58 | プロテストを受け直す期の呼び方（`view.boxer.label`・`view.career.classLabel`・道のりの1段目） | T-727 | **まだ**。値の言葉が変わる（下の「約束の変更」） |
| E59 | 移籍の見比べ（局面 `transfer` の `now`・`compare`） | T-729 | **まだ** |

- **約束の変更**：`view.abilities[]` の `ceiling`・`ceilingRank`・`atCeiling`・`band` を **T-717（M7 の回17b）で外す**。T-709（回17）で画面が読まなくなるまでは今のまま残る。もう1つ、**町ジムの序列がなくなる**（E54。D-195 (1)）。もう1つ、**プロテストを受け直す期の言葉が変わる**（E58。PO の決定 D-198 (5)。「高4春」→「19歳 春」、「高校」→「練習生」。キーと計算は変えない）
- 画面の側：連打の守り（T-702・T-719・T-720 で入った）は9節の「連打の守り」。T-725 で足す部品 `parts.abilityBand`・`parts.sheet` は9節の「能力の帯とシート」

**M5 の T-522・T-523 で変えたもの（実装済み。2026-12-25、49b5177。D-182〜D-185。書いたのは M7 の計画の PM）**：

- **勇退の条件は「王座を一度でも獲った かつ（28歳以上 または 通算の防衛3回以上）」**（企画書 D-003・D-015。前は王座を保持しているときだけ）。判定はエンジンの内部（`Dopa.career.canHonorablyRetire`）で、画面は判定し直さない（K5）
- **5節の操作の結果**（形と鍵は同じ）：局面 `term` の `{ type: 'quit' }` は、勇退の条件を満たしていれば `retired` の `ending` が `'honorable'`（王座の有無を問わない）、なければ `'quit'`。局面 `advice` の `{ type: 'answer', yes: true }` は、王者への勧告なら `'honorable'`、ふつうの勧告でも条件を満たしていれば `'honorable'`、なければ `'advised'`。3回目に断ってジムを離れるのは `'gymLeft'`
- **変えていないもの**：titlechoice を出す期と選択肢、7節 E36 の `view.goal.honorable`（王座を持っている間だけ）、`Dopa.outlook` の次の選択までの期の数、`Dopa.sim` の方針
- **画面の側**：4節の `honor` は、`retired` の `ending` が `'honorable'` なら、どの操作から来ても `result` の前に出る（来る道は4つ）。練習の「自分でやめる」は `game.preview` で受けた先を見て言い方を変える（9節 practice の `data-quit-ending`）
- **言葉だけ変えたもの**：勧告の理由3つ（7節 E24）と、`config.result.titles` の `honorable`（「勇退」）の `note`「王座を獲ったあと、花道を選んで引退した」（`view.result.titles` に写る）
- **エースが外れるのは移籍のときだけ**（一度エースになれば、移籍するまで外れない。D-184 (5)）。`config.gymRank.aceKeepsUntilClassUp` のコメントも、企画書も、この動きに合わせた

**M6 で変えた（実装済み。2026-12-23 に M6 が完了した〔T-603〜T-614。D-163〕。書いたのは M6 の回3 の PM。D-142・D-144・D-145）**：M6「試合と育成の作り直し」（`docs/backlog.md` の M6 の節）で、次の約束を変え・足した。**中身は 7節の「M6 で変えたもの（M6-1〜M6-10。E41〜E47）」にまとめて書いた**。各節の該当する所には「M6 で変えた」の短い注を置いた。**M6 の注と M6-1〜M6-10 が、各節の古い書きぶりより優先する**（細部の書き足しの残り〔2026-12-20〜21 の宿題の行〕は、M5 の回45 で 7節の「M6 の細部（回45）」に書いた）。実装はエンジンの T-603〜T-607（M6 の割り当て表の回5〜10）、画面が使うのは T-608〜T-613（回12〜17）。済んだ形に直すのは M5・M6 の記録（回35）。

- 意味を変えるもの（シニアPM に相談し、PO が決めた。D-144）：3節・5節の `mode`（`normal` と `veryEasy`〔名前は「接待」〕の2つ。`easy` は `config.legacyModes` に移し、`veryEasy` に読み替える。モードの `abilityCap` を消す）と 9.5節の `rowsByMode`（M6-1）、6節の `fightRound`（手数・当てた数・ダウンを名前も意味も残して**勝敗の元**にし、体力・スタミナ・メンタル・ラウンドの印・起きたことを足す。M6-5）、`fightStarted.opponent.strength` の言葉と切れ目（下馬評の帯から引く向きのある5語。キー5つは残す）と 7節 E1 の勝率の目安（下馬評と同じ作り。M6-8）、7節 E3 の `seniorBonus`（`config.seniors.totalCap`・`fightPowerCap` を消す。M6-3）、6節・7節 E18 の怪我の `note` と `config.injury.labels`（M5 の「T-509 で消す」を M6 の T-603 で消す。M6-4）、7節 E4 の `noFight`（`'buried'` が前もって決まる）と E37 `view.nextFight`（相手・対戦カード、埋もれの期は `null`。M6-6・M6-8）、6節の「相手の試合力の数は入らない」（対戦カードに戦力の数が入る。D-142 (6)。M6-8）、7節 E39 の `danger` の出し方（M6-8）、相手の試合力のモードの補正（一律の `opponentOffset` を試合の種類ごとの `opponentOffsetByKind` に。M6-6）
- 足すもの：素質の天井（`state.boxer.ceilings`、`view.abilities` の `ceiling`・`ceilingRank`・`atCeiling`・`band`、`reelStopped` の `atCeiling`・`overflow`・`floored`。M6-2）、相手を前に決める `state.nextBout`・再起戦（M6-6）、必殺技（`config.skills`・`state.boxer.skills`・`skillGained`・`view.skills`・結果カードと保存の記録の `skills`。M6-7）、対戦カード・下馬評・解説・決着のあとの一言（E43〜E46）、帯の札 `career.badge`・目標の免除と再起戦（E47）、`Dopa.save.modeLabel`（M6-1）
- 指紋：取り直しの決まり（段・変わらないはずの範囲・`MODES`・本の乱数を config によらない形に）は `docs/backlog.md` M6 の「指紋の取り直しの共通の決まり」

M1 で足したもの（PM 承認。`docs/decisions.md` D-030）：phase `injury`、`term` での `quit`、イベント8種、view のいくつかの項目、`Dopa.save.summary`、`Dopa.sim` の入口。**消したもの・意味を変えたものはない**ので、M2 がこの約束で作った画面はそのまま動きます。

M2 で足したもの（PM 承認。`docs/decisions.md` D-052）：画面が要る値（7節の「M2 で足したもの」の E1〜E4、3節の `Dopa.engine.suggestName`〔E5〕。実装は T-202）、局面と画面名の対応（4節）、画面の登録口と目印（9節の `Dopa.ui.addScreen`・`show`・`params`、`<html data-preset>`、`#app[data-preset-unknown]`。実装は T-201 で済んでいる）。**ここでも、消したもの・意味を変えたものはない。**

M2 の T-203 のあとで足したもの（PM 承認。`docs/decisions.md` D-056・D-057）：実装に合わせて書き足した文（4節の `titleChoice` が出る期、7節の E2 と E4 の高校の期）、T-203 で入った画面の進行と目印（9節の `Dopa.ui.hasScreen`・`open`・`game`・`parts`、目印 `data-label`、主ボタンがちょうど1つ、「準備中」の受け皿）。エンジンの動きは変えていない（どれも、いまの実装をそのまま書いた）。**消したもの・意味を変えたものはない。**

M2 の T-207 のあとで足したもの（PM 承認。`docs/decisions.md` D-058〜D-060）：

- T-204〜T-207 で画面の側に入ったもの（9節。実装は済んでいる）：見本の仕組み `Dopa.ui.presets`、`game.memo`・`game.live`、`data.draft`・`data.saved`、2回押しの約束（`data-armed`）と `parts.confirmGroup`、待ち時間 `Dopa.ui.timing`、画面どうしの部品 `Dopa.ui.weightCard`・`seniorCard`、階級の画面の目印、読み込みの順。8節に保存の記録の `createdAt`
- 画面が言葉の表や引き算を持たずに済むように、エンジンに足すもの（7節の E6〜E12、5節の E13。T-220 で実装し、T-221 で画面を切り替えた）。〇〇の才の説明は、空だった `perks[].note` を埋める（欄の意味は変えない）
- ジムの候補は、戻っても引き直さない（5節の E13。PO の決定。戻らずに進むプレイの乱数の進み方は変えない）

**ここでも、消したもの・意味を変えたものはない。**

M2 の T-210 のあとで足したもの（PM 承認。`docs/decisions.md` D-064〜D-066）：

- T-208〜T-210・T-220・T-221 で入ったもの（実装は済んでいる）：9節の `game.act` の `opts`・`game.proceed`、practice の `data.draft`、待ち時間の場面 `practice` と `timing.reduced()`、practice の目印、`weightCard.columns(config)`・`seniorCard.bestOf(config, key, label)`（T-221 で口が変わった。`weightCard.METERS` はなくなった）。8節の `Dopa.record.bestTitleLabel`（エンジンの中の口）。6節の `reelStopped` の `halved` と、計測のない期の `metric`（M1 から入っていたが書いていなかった）。7節 E8 の `record` に `fights` も入ること
- 練習の画面が言葉の表を持たずに済むように、エンジンに足すもの（7節の E14〜E19。T-222 で実装し、T-223 で画面を切り替えた）：伸びの内訳の行の名前と並び、内訳に添えるゾーンと半減の行、試合なしの理由の言い方、出稽古ジムの抽選結果の短い言い方（`gymLottery` のイベントに `tag` を足す）、名鑑のための `Dopa.save.bestTitleLabel`
- 怪我の重さの言い方を言い換える（7節 E18。PO の決定 D-063 (2) を受けて PM が言葉を決めた。D-066）。`config.injury.severity` の `label` の**文字だけ**を変え、置き場所・キー・効き方は変えない。約束の形（`label` は `config.injury.severity` の `label`）は変わらない

**ここでも、消したもの・意味を変えたものはない**（`weightCard.METERS` は 9節に書いていた画面どうしの部品の中身で、T-221 で画面の担当が `columns(config)` に替えた。エンジンとの境目の約束ではない）。

M2 の T-213 のあとで足したもの（PM 承認。`docs/decisions.md` D-070〜D-072）：

- T-211〜T-213・T-223 で入ったもの（実装は済んでいる）：9節の `game.proceed(data, opts)` の `opts`、`game.doctorStop(events)` とドクターストップの寄り道、待ち時間の場面 `fight`、`parts.notice`（知らせの画面の形）、fight・protest・promote・milestone・injury・transfer の目印、practice の目印の足し（内訳の添えの行、当たり年の札）。6節のイベント表の `titleWon`・`titleDefended`・`titleLost` の `titleLabel`（M1 から出ていた）と、`fightStarted`・`fightResult`・`injury` の実物に合わせた細部。4節と 7節 E4 の怪我の言い方を T-222 の言葉（軽い怪我・重い怪我・ドクターストップ）に
- 試合と知らせの画面が仮に持っている言葉（D-067〜D-069）をエンジンの側に置くもの（7節の E20〜E25。T-224 で実装し、T-225・T-226 で画面を切り替えた）：防衛戦の相手の呼び方、アマのライセンスの言い方、試合の結果の勝ち・負け・引き分けの印、成長型の時期の名前、特殊能力の説明3つと勧告の理由1つの言い換え（文字だけ）、重い怪我の局面の `at`・`rankDelta`・`rankAfter`
- **3回目のプロテスト不合格で、引退を「次へ」まで遅らせる（7節 E26。T-224 で実装し、T-225 で画面に出した）。** これだけは、イベントの並びが変わる（3回目に落ちた期の `spin` が返すイベントから `retired` がなくなり、局面 `proTest` の「次へ」が `retired` を返す）。変わるのは3回目に落ちるプレイだけで、ほかのプレイのイベントと乱数の進み方は変えない（4節・7節 E26）

**消したもの・意味を変えたものはない**（E24 は言葉の文字だけを変える。E26 は局面 `proTest` の新しい場合〔聞かれていない不合格〕を足し、`retired` を出す時を遅らせる。`retired` の中身と、引退の形〔`proTestFailed`〕は変わらない）。

M2 の T-226 のあとで書いたもの（PM 承認。`docs/decisions.md` D-074・D-075）：

- T-224〜T-226 で入ったもの（実装は済んでいる）：7節 E20〜E26 を済んだ形に（「画面がやめたもの」の担当のタスクの番号も直した）。7節 E25 の王者の重い怪我（`rankDelta` は 0、`rankAfter` は画面に出さない内部の順位）と、4節・7節 E26 の、同じ期に重い怪我があるときの待ち行列 `[injury, proTest]`。9節の目印：injury の `data-intro` とランキングの行の出し方、protest の `data-protest-form`・`data-retire-note`・`data-saved`、milestone の `data-stage-name`、transfer と protest の「操作をかけるのは1回だけ」
- 王者が重い怪我をしても内部の順位（`state.career.rankPos`）を動かさない（D-073。**T-227 で直した**）。E25 の「王者のときは `rankDelta` が 0」に、内部の順位と `rankAfter` を合わせる直しで、約束の意味は変えない（7節 E25）

**消したもの・意味を変えたものはない。**

M2 の記録（割り当て表の回55。M2 を閉じたあと）で書いたもの（PM 承認。`docs/decisions.md` D-081）：

- T-227 で入ったもの（実装は済んでいる）：7節 E25 を直した形に（王者の重い怪我では順位が動かず、`rankAfter` は怪我の前の順位）。6節 `fightResult`：防衛戦では試合の結果で順位を動かさない（`rankDelta` は 0、`rankAfter` は試合の前の順位。PO の決定。D-076）
- T-214〜T-217 で画面の側に入ったもの（実装は済んでいる）：9節の `game.honorable(events)`・`game.openOutside(name)`、勇退の寄り道（局面 `result` の前に `honor`）、`Dopa.ui.book`・`Dopa.ui.howto.model(config)`・`Dopa.ui.presets.bookData`、titlechoice・advice・honor・result・book・howto の目印と見本、「操作をかけるのは1回だけ」の画面の足し、2回押しの見本の構え（`data.draft.armed`）、共通の自己テスト V1 の数え方（`.scroll` の箱で切って見る。D-077 (3)）
- 「準備中」の受け皿の記述を消した（T-217 で受け皿ごと消えた。いまは、どの局面にも画面があり、画面のない局面に進むと進行が例外を投げる）。「T-215 までは準備中」の書き方も、済んだ形に直した
- 実物に合わせて書き足したもの（M1 から入っていたが書いていなかった。エンジンの動きは変えていない）：7節の view の実物の項目（`boxer`・`career` の足りない項目）と、`view.result` の中身（結果カードの形）。8節：保存の記録に入っていないもの（D-076 (3)。M3 で決める）と、結果カードの称号の比べる相手（`create` の `saved`）。4節：王座を獲った期に30歳を過ぎた王者への勧告が出ると、その期の `titleChoice` が積まれない（HEAD からあるずれ。M5 の T-501 で直す）。6節：防衛戦の引き分けで王座を失う（HEAD からある動き。M5 の T-501 で決める。D-076 (2)）

**消したもの・意味を変えたものはない**（「準備中」の受け皿は 9節に書いていた画面の側の暫定の作りで、T-217 の完了条件で消すと決めていた。エンジンとの境目の約束ではない）。

M3 で足したもの（M3 の割り当て表の回4 で書いた。PM 承認。`docs/decisions.md` D-086。PO の返事 D-085 を受けて書いた。実装のタスクを各項目に書いた。**どれも実装した（M3 は 2026-12-14 に閉じた。D-096）：エンジンの分〔E27〜E31〕は T-307、画面の側の保存の読み書き・保存の時・名鑑の開き方は T-302、前回の設定は T-309、`?sim` は T-305**）：

- エンジンに足したもの（7節の「M3 で足したもの」の E27〜E31。T-307 で実装した。T-308 が E28〜E30 の画面の言葉を、T-302 が E27 の記録と E30 の `config.storage` を使い、T-305 が E31 を使う）：保存の記録に経歴（ランキングの推移・全試合・怪我の履歴）、結果カードと保存の記録の履歴の行に期の呼び方 `termLabel`、圏外の言い方、画面に残っている「キーごとに決まった文」4つ（移籍の話の「話が来たわけ」、怪我の知らせの導入の文、プロテストの結果の札、階級のずれのペナルティの項目の言い方）、保存できなかったときの言い方（新しい言葉）、`Dopa.sim.stats` に引退の形ごとの割合
- 画面の側に入れたもの（8節の「保存の読み書き」「保存の時と画面への渡し方」、9節の「`?sim` の画面」。T-302 で保存の読み書き・保存の時・名鑑の開き方、T-309 で前回の設定、T-305 で `?sim` を実装した）：保存の読み書きの1か所 `Dopa.ui.storage`（`src/ui/storage.js`）、`game.begin` が保存を読んで渡すこと、局面 `result` に着いたときの保存と `data.saveStatus`、名鑑の開き方（タイトルからは保存を読み、`?screen=book` は0人のまま）、前回の設定（`dopaken.v1.last`）と `game.beginLast`・`data.last`・「前回」の印、`?sim` と `Dopa.ui.params.sim`、画面 `sim` と `Dopa.ui.sim`、見本と目印
- 効果音の設定（`dopaken.v1.sound`）は M4 の T-403 で使う（D-085 (4)。キーの名前は 8節のまま）

**消したもの・意味を変えたものはない**（E27〜E31 は足すだけで、乱数の進み方・イベント・state〔`state.result` に `termLabel` が入るのを除く〕を変えない。`game.openOutside` は省略できる引数を1つ足すだけで、省いたときの動きは今と同じ。局面 `proTest` の `view.boxer.label`「高4春」は直さない〔D-085 (5)。M5 の T-502〕）。

M3 の T-302 のあと（T-309 の前）で書いたもの（PM。`docs/decisions.md` D-090・D-091）：

- T-307・T-308・T-302 で入ったもの（実装は済んでいる。どれも、いまの実装をそのまま書いた）：7節 E27〜E31 と `view.result` の表を済んだ形に、E28 の作り方のエンジンの中の口 `Dopa.career.termLabelOf(term)`・`Dopa.record.withTermLabels(rows)`（画面は呼ばない）、保存の記録の大きさ（D-088）。9節の `parts.keyLabel(labels, key)`、`game.fixedSeed()`、`Dopa.ui.storage.kind()` と入れ物の `create`、`Dopa.ui.book.current()` の `stored`・`unavailable`、見本の書き付けの `saveStatus` と `build` の戻り値、`bookData` の `no-storage`、見本 `result:not-saved`・`book:no-storage`、名鑑の D-089 の自己テスト。8節の「保存の読み書き」「保存の時と、画面への渡し方」を、T-302 の実物に合わせて済んだ形に
- **PO の決定 D-089（保存を読み書きする URL の決まり）を 8節・9節に写した。** これは約束の意味の変更（PO の決定の写し。D-091）：(1) 8節の「`Dopa.ui.storage` そのものは、ページの `localStorage` を backend にした入れ物」を、「URL の引数で読み書きする先を選ぶ入れ物」に変えた。何も付けない起動（`?name=` など知らない引数だけのときも）だけが本物の localStorage、`?screen=`・`?preset=`・`?selftest` のときはそのページの中だけの入れ物（メモリ）、`?seed=` のときは本物を読まず（0人として遊ぶ）書かない。(2) `?seed=` は、これまで「書かない」だけで本物の保存を読んでいた（`game.begin` が先輩選択に渡し、タイトルの名鑑も読んでいた）が、読まなくなった。前回の設定も読まず書かない。(3) `?screen=` の見本と既定の状態で保存しない決まりは変わらない（`game.live` が偽）が、`?screen=` などのページで進行が動かした流れの保存は、本物ではなくページのメモリに書く

**消したものはない。意味を変えたものは、上の D-089 の写しの (1)〜(3) だけ**（PO の決定。エンジンの値・乱数の進み方は変えていない。いまの実装〔T-302〕はもう D-089 の形で、qa が D-089 と照らして合格を出している。`docs/qa/log.md` の 2026-12-14 の T-302 の行）。

M3 の記録（割り当て表の回24。M3 を閉じたあと）で書いたもの（PM。`docs/decisions.md` D-097）：

- T-309 で入ったもの（実装は済んでいる。どれも、いまの実装をそのまま書いた）：8節「保存の時と、画面への渡し方」の前回の設定の箇条を済んだ形に（値は `game.lastOf(view)` で作る、`beginLast` が局面 `created` に着かないときも `begin()` と同じ、抽選の結果から「戻る」で選手作成に戻ると前回の名前とスタイルが入っている、印は出せる操作にもあるときだけ）。8節の `Dopa.ui.storage.cleanLast(last)`（形の検査だけ。ページの入れ物だけが持つ）。9節の `game.lastOf`・`game.lastMarks`・`game.titleData`、`game.toTitle()` がタイトルを `ui.show('title', game.titleData(), null)` で描くこと、`data.last` と見本の書き付けの `last`・`build` の戻り値の `last`、weight・seniors・gym の札 `data-last-mark`（文字「前回」。置き場所は D-094 (2)）と見本の中身（`seniors:last` の消えた先輩。D-094 (3)）、title の行、「前回」の印の自己テストの共通の道具 `Dopa.ui.lastMarkProblems`
- T-305 で入ったもの（実装は済んでいる）：9節「`?sim` の画面」を済んだ形に（`Dopa.ui.sim` の口 `COUNTS`・`DEFAULT_COUNT`・`PRESET_COUNT`・`SEED0`・`POLICY`・`CHUNK`・`tables`・`format`・`run`・`current`・`data`、目印の全部、見本 `sim:done` は各モード40人、回しているあいだの `Dopa.ui.screenBusy`）。`Dopa.ui.params.sim` と URL の `?sim` の行。2節の `Dopa.sim` の行に、画面の側で使ってよいのは `src/ui/screen-sim.js` の `many`・`stats` だけ（K5 の例外。PO の決定 D-095 (1)）
- 書き方の直し：9節「画面の登録」の読み込みの順に `storage.js`（T-302 から `timing.js` と `game.js` のあいだ）と、画面のファイルの最後が `screen-sim.js` であること。「画面を移すとき」のタイトルの描き方（T-309 から `titleData()` で描く）

**消したもの・意味を変えたものはない**（T-309・T-305 は回4 の約束どおりに作られ、qa が約束と照らして合格を出している。`docs/qa/log.md` の 2026-12-14 の T-309・T-305 の行。D-095 (1) の K5 の例外は PO の決定で、`src/ui/` のほかのファイルが `Dopa.sim` を使えないことは変わらない）。

M4 で足したもの（M4 の割り当て表の回4 で書いた。PM 承認。`docs/decisions.md` D-103。PO の返事 D-100 を受けて書いた。**どれも実装した**〔M4 の記録で済んだ形に直した。D-128〕。実装のタスクを各項目に書いた）：

- T-405 で入ったもの（実装は済んでいる）：9節 result の `data-saved` は終わり方の行 `.res-end[data-ending]` に置く。保存できなかった（`saveStatus` が `'seed'`・`'failed'`）ときは緑の「この選手は名鑑に残る」を出さず `data-save-note` の1行だけ（D-096 (2)）。8節 `data.saveStatus` の書き足し
- エンジン（config）に足したもの（7節の「M4 で足したもの」の E32〜E34。T-414 で実装した）：音と振動の設定の言い方と既定 `config.sound`、名鑑の削除の失敗の1行 `config.storage.deleteFailedLabel`、試合の結果が KO（TKO を含む）で決まったかの印 `config.fight.results[].ko`。**乱数・イベント・state・view は変えない**
- 画面の側に入れたもの（実装は済んでいる。8節の「音と振動の設定」、9節の「演出（M4）」「効果音と振動」「押しっぱなし」と目印・見本の足し）：演出の段 `data.draft.fx` と目印 `data-fx`、`Dopa.ui.timing` の演出の場面・`wait(name, opts)` の `hold`・`HOLD_RATE`・`table()`（T-401〜T-409・T-404）、`Dopa.ui.sound`（`src/ui/sound.js`。T-403）、`Dopa.ui.storage.readSound`・`writeSound`（T-403）、タイトルの data の `sound` と切り替え `data-action="sound"`（T-403）、`game.holding()`（T-404）、`parts.phrases`（T-410）、名鑑の `data-delete-failed` と `Dopa.ui.book.current()` の `deleteFailed`・見本 `book:delete-failed`（T-415）、演出の見本15個（各タスク）

**消したもの・意味を変えたものはない**（E32〜E34 は config に足すだけ。`config.fight.results` の行には項目 `ko` を足すだけで、ほかの項目と行の並びは変えない。`game.titleData()` の戻り値と `Dopa.ui.timing.wait` の引数は足すだけで、省いたときの動きは今と同じ。演出は「演出が終わった見た目は今と同じ」〔9節「演出（M4）」〕なので、`draft.fx` のない見本の見た目は変わらない。見た目を変える見本は `docs/backlog.md` M4 の各タスクに書いた）。

M4 の T-402 のあとで足したもの（2026-12-15。PM 承認。`docs/decisions.md` D-110。PO の決定 D-109 を受けて書いた。**どれも実装した**〔T-421・T-422・T-423。M4 の記録で済んだ形に直した。D-128〕）：

- エンジンに足したもの（7節の E35。T-421 で実装した）：プロの試合の `fightResult` に、試合の前の帯の値 `beforeFight`（`view.career` の一部と `view.progress` と同じ形）。試合の演出で決着を伏せているあいだ、上の帯が試合のあとの戦績・順位・王座の札を出して勝ち負けが分かってしまうのを、画面が引き算をせずに直すため。**乱数を引かない。乱数の進み方・ほかのイベント・state・view は変えない**
- 画面の側に入れたもの（9節「演出（M4）」と fight の目印。T-422 で実装し、T-407 も使った）：決着を出す前の段（`rounds` など）のあいだだけ、帯を `beforeFight` で描き、帯に目印 `data-band-before` を立てる。決着とともに試合後の値（`view`）に戻す
- 画面の側に入れたもの（2026-12-15 に T-407 のあとで足した。PO の返事 D-111 (2)。D-115。9節「演出（M4）」の練習の帯の行と practice の目印。T-423 で実装した）：練習の画面の止まったリールでも、その期にプロの試合があれば、帯の試合に関わる項目を `beforeFight` で描き、帯に `data-band-before` を立てる（期の呼び方・年齢・級・ジム・序列は `view` のまま）。見た目が変わるのは、practice の止まったリールでプロの試合のある期の見本8つ

**消したもの・意味を変えたものはない**（`fightResult` に項目を1つ足すだけ。帯は「演出が終わった見た目は今と同じ」で、終わった見た目の帯は今までどおり `view` で描く。変わるのは段 rounds の途中の帯だけ〔見本 `fight:rounds`〕。T-423 の練習の帯も、止まったリールの時点の帯の値を替えるだけで、スピンの前の帯と終わった fight の帯は今のまま〔見本は practice の止まったリールの8つ〕）。

M4 の記録（割り当て表の回60。M4 を閉じたあと）で書いたもの（PM。`docs/decisions.md` D-128）：

- M4 の書きぶりを済んだ形に：上の「M4 で足したもの」「M4 の T-402 のあとで足したもの」、6節 `fightResult` の `beforeFight`、7節 E32〜E35 の見出しと「画面の切り替え」、8節「音と振動の設定」、9節の `Dopa.ui.timing`・`Dopa.ui.book`・`Dopa.ui.storage`・`Dopa.ui.sound` の行、`game.titleData()`・`game.holding()`、`parts.phrases`、`BOOK_PRESETS`、「待ち時間」「演出（M4）」「効果音と振動」「押しっぱなし」、画面ごとの目印の「M4 で足す」の行、V1 の数え方の「T-416 で qa が足す」、`?sim` の画面の「T-410 で直す」
- T-401〜T-416・T-421〜T-423 で画面の側に入ったもの（実装は済んでいる。各タスクの dev-ui の報告〔宿題の表の「PM（M4 の回60）」の18行〕を、いまの実装と照らして書いた。どれも qa が合格を出したもの）：9節「待ち時間」の演出の14場面の値（`normal`/`reduced`）と `holdNames()`・`reelBeats()`、「演出（M4）」の持ち越すきっかけ（`game.cued`。D-120）と演出の中の目印の表（CSS 変数を含む）、「効果音と振動」の26個の名前と鳴らす所・演出のない描き方の締めくくりの1音・振動の型・切り替えの確かめの音 `toggle`、「押しっぱなし」の口（`game.grip`・`game.reelHold`、`draft.auto`）と D-117・D-118・D-119 の書き分け、T-404 の qa が挙げた6点、「共通の部品」の `parts.phrases`（ふつうの形・行を詰める形〔D-122〕・終わりの箱 `data-phrase-tail`）・`parts.noticeFx`・`parts.once` と折れの検査の道具3つ、画面ごとの目印（practice の止まり方と絵と指標名の箱、fight・created・gymrank・milestone・injury・honor・protest・promote の演出、title の `data-sound-state`、book の削除の失敗の1行と消す時〔D-126〕、created の星 `data-fx-star`、mode の説明、result の相手の名前の段〔D-123〕、weight・gym の「前回」の札の余白と `lastMarkProblems` の書き足し）、V1 の `position:absolute` の枝の検出のテスト（T-416）
- PO の決定の写し：D-113（王座戦・防衛戦に KO・TKO で勝った期は、KO の光とベルトの場面を両方出し、順は rounds → ko → belt〔防衛は defended〕）で、9節「演出（M4）」の「ベルトの場面を優先する」の行を直した。D-106 (2)（`data-auto` は演出の途中から立つ）、D-117（`gymrank` は半分にしない）、D-118（半分は続けて回した期から）、D-119（`announce` は半分にしない）、D-121（抽選の1項目の音は `drawItem`）、D-126（削除の失敗の1行を消す時）も書いた

**消したもの・意味を変えたものは、D-113 の写しの1か所だけ**（回4 の約束の「ベルトの場面を優先する（光とベルトが重なって読めなくならない）」を、「両方を順に出す」に。PO の決定で、T-407 はその形で作られ qa が合格を出した。エンジンの値・乱数の進み方は変えていない。ほかは、回4 と D-110・D-115 の約束どおりに作られたものを、実物のとおりに書き足した。D-106 (2) の `data-auto` の意味を広げたのは PO が T-401 で認めたもので、目印の名前と、タップなしで進む道にいることを表す意味は同じ）。

M5 の回7 で書いたもの（PM。`docs/decisions.md` D-136。PO の決定 D-135 を受けて書いた。**どれもまだ実装していない**。実装のタスクと回を各項目に書いた。済んだ形に直すのは M5 の記録〔M5 の割り当て表の回24〕）：

- **T-501（M5 の割り当て表の回8）で、規則の形と値を変える**（PO の決定 D-135 (1)。`docs/backlog.md` M5 の T-501 の持ち越し3・4・5・10）：(a) 王座を持っている期のプロの試合は、いつも防衛戦にする（`Dopa.career.fightKindFor` が `state.career.title` だけを見る。返上して上に挑む王座戦〔`nextFight`〕が先なのは変えない。`state.career.defendChosen` は state に残すが、試合の種類には効かなくなる）。4節の `rankingBout` のずれの道がなくなる。(b) 防衛戦の引き分けは王座を守り、防衛1回に数える（`titleDefended` を出し `defenses` が1つ増える。`titleLost` は出さない）。6節 `fightResult`。(c) `config.career.titleChoiceEvery` を 2→4（4節の `titleChoice` の出る期）。(d) `config.fight.kinds` の `titleDomestic` の `opponent` を 73→74、`config.modes` の `easy` の `opponentOffset` を −4→−3（値だけ。7節 E20 の表の値）
- **T-509（回12）で、`config.injury.labels` と `injury` のイベントの `note` を鍵ごと消す**（PO の決定 D-133 (3)・D-135 (3)。回5 でシニアPM に相談した）。消すのは、`injury` のイベントの `note`、局面 `injury` の待ち行列のデータと `view.current` の `note`、`config.injury.labels`。保存の記録（`state.history.injuries`・7節 E27 の `injuries`）は `term`・`severity`・`at`（と E28 の `termLabel`）だけで `note` を持たないので、保存の形は変わらない。乱数の引く順は変わらない。画面は `note` を出していない（D-053）ので、見た目は変わらない。6節・7節 E18・E25

**消すもの・意味を変えるもの**（どれも PO の決定。D-135）：(a) 4節の「王座を持っていても `rankingBout` を戦う道」をなくす。(b) 6節の「防衛戦の引き分けは王座を失う」を「守り、防衛1回に数える」に。T-509 の `note` と `config.injury.labels` を消す（シニアPM に相談した）。(c)(d) は値だけで、約束の形は変わらない。

M5 の回8 のあとで書いたもの（PM。`docs/decisions.md` D-139。ユーザーの意見と決定 D-138〔山谷感とわかりやすさ：目標をいつも見せる・大一番をはっきり・ピンチ・期のまとめ〕を受けて書いた。**どれもまだ実装していない**。実装は T-512〔M5 の割り当て表の回10。dev-engine〕、画面が使うのは T-513〔回11〕・T-514〔回12〕・T-515〔回21〕。済んだ形に直すのは M5 の記録〔回32〕）：

- **T-512 で、画面がルールを持たずに目標・大一番・ピンチ・前の期のまとめを描けるように、view とイベントに足す**（7節の「M5 で足すもの」の E36〜E40）：`view.goal`（いまの目標とそこまでの距離、道のり）、`view.nextFight`（次の期の試合と懸かるもの）、プロの試合の `fightStarted` に `stakes`・`big`（その試合に懸かるもの）、`view.danger`（ピンチ）、`view.recap`（前の期のまとめ）。言葉としきい値は新しい置き場所 `config.outlook`。評価の点数と基準は入れない（企画書 U9）。怪我は重さの言い方も使わず「しやすさ」の段だけ（傷病名・部位を出さない）
- 画面の側（T-513〜T-516）で入るもの（目印、演出の段 `stakes`、縦の空きの検査）は、dev-ui が名前を決めて報告し、回32 の PM が 9節に書く

**消したもの・意味を変えたものはない**（足すだけ。**乱数を引かない。乱数の進み方・state・イベントの並び・ほかの項目・操作は変えない**。`fightStarted` には項目を2つ、いちばん後ろに足すだけ。指紋は取り直さず、足す前の形に戻す道具〔`toBeforeT512*`〕で T-501 のあとの値と同じことを確かめる）。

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
| `Dopa.sim` | 多数回の自動プレイ（`?sim` と `tools/sim.mjs` が使う）。画面の側（`src/ui/`）で使ってよいのは、`?sim` の画面 `src/ui/screen-sim.js` の `Dopa.sim.many`・`Dopa.sim.stats` だけ（M3 の T-305。PO の決定 D-095 (1)。ほかのファイルとほかの口は K5 のまま使わない。`tests/static/ui-engine-use.test.js` が見る） | dev-engine |
| `Dopa.ui` | 画面 | dev-ui |

## 3. エンジンの入口

```js
Dopa.engine.create(options) -> state
Dopa.engine.apply(state, action) -> { state, events }
Dopa.engine.view(state) -> view        // 画面が読むための、平らにした形
Dopa.engine.actions(state) -> [action] // いま出せる操作（UI はこれでボタンを出す）
Dopa.engine.suggestName(state, n) -> name // 「おまかせ」の名前（M2 で追加。下の節）
Dopa.engine.forecast(state) -> job | null // 移籍の見込みとおすすめ（M7 の T-729 で追加。7節 E60）
```

- `apply` は渡された `state` を**書き換えない**。新しい `state` を返す
- 出せない操作を渡したら `{ state, events: [{ type: 'rejected', reason }] }` を返す（例外は投げない）
- `view` は画面のための読み取り専用の形。`state` を直接読んでもよいが、画面が使う値は `view` にそろえる

### create の options

| 名前 | 中身 |
| --- | --- |
| `seed` | 整数。省いたら呼び出し側が決める（UI は起動時に作る。`?seed=` があればそれ） |
| `mode` | `'normal'` / `'easy'` / `'veryEasy'`（**M6 で変える**：`'normal'` / `'veryEasy'` の2つ。`'easy'` を渡すと `'veryEasy'` として扱う。7節「M6-1」） |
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
| `proTest` | プロテスト | `protest` | `next`（再受験するかを聞くときは `answer`。T-224 から、3回目の不合格は聞かずに `next` で引退する。7節 E26） |
| `promote` | 昇格・ランカー入り・挑戦の声 | `promote` | `next` |
| `titleChoice` | 王座を獲ったあとの選択 | `titlechoice` | `titleAction` |
| `advice` | 引退勧告 | `advice` | `answer`（`accept` / `refuse`） |
| `injury` | 怪我の知らせ（重い怪我のときだけ。軽い怪我は帯だけ。ドクターストップはこの局面に入らない。下の表） | `injury` | `next` |
| `milestone` | 節目のまとめ（克服・開眼・継承） | `milestone` | `next` |
| `classChange` | 階級の変更 | `classchange` | `chooseWeightClass`、`cancel` |
| `transfer` | ジムの移籍の話 | `transfer` | `answer` |
| `result` | 結果カード | `result` | `finish` |

局面（phase）と1対1でない画面（M2 で追加）。

| 画面名 | 画面 | いつ出すか |
| --- | --- | --- |
| `title` | タイトル | エンジンを作る前。`?screen=` がないとき、知らない画面名のとき（9節） |
| `fight` | 試合（アマの大会、ふつうの試合、王座戦、防衛戦） | phase `term` の `spin` が返した `fightStarted`〜`fightResult` などのイベントから出す |
| `injury` | ドクターストップ（`injury:stop` の形） | ドクターストップは phase `injury` に入らずに引退する（局面は `result`）。`spin` が返した `injury`（`effect: 'retire'`）・`retired` のイベントから出す。練習の止まったリール（試合のない期）か試合の画面（試合のある期）から寄り道する（9節「ドクターストップの寄り道」） |
| `honor` | 勇退 | `retired` のイベントの `ending` が `honorable` のとき、`result` の前に出す。進行が、局面 `result` に着いた操作のイベントを `game.honorable(events)` で見て描く。来る道は4つ：titlechoice の「勇退する」、30歳を過ぎた王者への勧告を受けたとき、勇退の条件を満たした選手の「自分でやめる」〔`quit`〕、同じくふつうの勧告を受けたとき〔`answer yes`〕（後の2つは T-522。D-182・D-184）。「次へ」は `game.proceed(data, { screen: 'result' })`（エンジンの操作はかけない。9節。M2 の T-215） |
| `book` | 選手名鑑 | エンジンの外（`Dopa.save` が読んだ記録）。タイトルの「選手名鑑」から `game.openOutside('book')`。M2 は保存を読まないので、本物の起動では0人（読み込みは M3 の T-302。9節。M2 の T-216） |
| `howto` | 遊び方 | エンジンの外（config だけで決まる）。タイトルの「遊び方」から `game.openOutside('howto')`（9節。M2 の T-217） |

- **何も起きなかった節目のまとめは出さない**（企画書 V3）。`milestone` は、克服・開眼・継承・成長型の判明のどれかがあるときだけ入る
- `rankAnnounce` は、入門のとき・移籍したときと、立場が変わった期だけ入る（序列のあるジムだけ。段階が変わっても立場が同じなら入らない。2026-12-24 に実装どおりに直した。D-183。前の書き方は「段階の最初の期と立場が変わった期」）
- 止まる画面は `state.queue`（待ち行列）に積む。`state.phase` は待ち行列の先頭で、空なら `term`。いまの画面に出す中身は `view.current`（待ち行列の先頭のデータ）に入る
- `titleChoice` は毎期は出さない（企画書 V2）。出るのは、期の終わりに王座を持っていて、次のどれかに当たる期（D-041 を D-056 で実装に合わせた）。それ以外の期は「防衛を続ける」とみなして `spin` で流す
    - 王座を獲った期（失って取り戻した期、返上して上の王座を獲った期を含む）
    - 勇退の条件を新しく満たした期
    - 王座を持って終えた期の数（`state.career.titleTerms`）が `config.career.titleChoiceEvery`（2。**T-501 で 4 に変える。まだ実装していない**。D-135 (1)(c)）の倍数になった期。数えるのは防衛の回数ではなく期の数（引き分けで回数が増えなくても道が開く。T-501 からは防衛戦の引き分けも防衛1回に数えるが、期の数で数えるのは変えない）。王座が変わっても、失っても0に戻さない通算で、30歳を過ぎた王者への勧告（D-040）が出た期は数えない。初めての王座では獲った期で1になるので、王座を持ったまま次の期を終えると、その期にも続けて出る（いまの2のとき。T-501 で4にしたあとは、獲った期の次に倍数で出るのは `titleTerms` が4になった期〔獲った期から数えて4期目〕で、続けて出るのは勇退の条件を新しく満たした期と重なったときだけになる。T-511 の測りでは、2期以上続けて出る王座経験者が 93.7% から 9.7% に減る。「防衛を続ける」を選んだあと次に出るまでは、いまの最大2期から最大4期になる）
    - 上の3つが重なっても1回だけ出る。ただし続く期に別々に当たると、2〜4期続けて出ることがある
    - 実装のずれ（HEAD からある。M2 の記録で書いた。直すのは M5 の T-501。`docs/backlog.md` M2 の「PO の判断が要ること」の9 (1)）：王座を獲った期に30歳を過ぎた王者への勧告（D-040）が出ると、その期は勧告を積んで終わり、`titleChoice` を積まない。勧告を断ると、次の期は「防衛を続ける」とみなされず、王座を持ったまま王座の懸からない試合（`rankingBout`）を戦う（勧告の出る期が続くと2期以上続く）。このとき王者の内部の順位と `rankHistory` の `pos` が1位以外になることがある。上の「それ以外の期は『防衛を続ける』とみなす」と合わないのは、この道だけ。**T-501 でこの道をなくす（まだ実装していない。PO の決定 D-135 (1)(a)）**：T-501 から、王座を持っている期のプロの試合はいつも防衛戦（`Dopa.career.fightKindFor` が `defendChosen` を見ない。返上して上に挑む王座戦〔`nextFight`〕が先なのは変えない）。勧告を断った次の期も防衛戦を戦い、王者の内部の順位と `rankHistory` の王座のある行の `pos` は1のまま。titlechoice で「階級変更」を選んでいまの階級を渡すと `defendChosen` が false のまま `rankingBout` になる道（画面からは通れない。T-511 の報告）も、同じく閉じる
- `proTest` の中身（`view.current`）は3つの形：合格（`passed: true`。アマの実績の免除は `exempt: true` と `license`）、不合格で再受験を聞く（`passed: false`、`ask: true`。操作は `answer`）、**3回目の不合格（`passed: false`、`ask: false`。操作は `next`。T-224 から。7節 E26）**。合格の形は `startClass`、不合格の形は `attempts`（何回目か）・`maxAttempts` を持つ。`total`・`need`（総合と、合格に要る総合）も入っているが、画面は出さない（企画書 U9 の「ライン」に当たる。17節「合否の演出」）
- 3回目に落ちた期に重い怪我（練習中）もあると、待ち行列は `[injury, proTest]`（怪我は期の中で積み、プロテストは期の終わりに積むので、この順。序列の比べ直しで立場が変われば、その後ろに `rankAnnounce`）。重い怪我の知らせの「次へ」で 3回目の不合格の `proTest` に進み、その「次へ」で引退して局面 `result` になる（後ろの画面は出さない。7節 E26。M2 の T-226 のあとで書いた。PM が通しプレイで確かめた：ふつうのモードのシード2500）
- 局面 `proTest` では、`view.boxer.label`（期の呼び方）が高校の次の期を指す（「高4春」になる。高校の6期を終えたあと、級がまだ高校のため）。画面は使わない（protest は `view.career.classLabel` を出す）。**練習・怪我の画面には出ていた（ユーザーの意見その5）。T-727 で「19歳 春」の形に直す（E58）**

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

### back（戻る）とジムの候補（E13。M2 の T-207 のあとで追加。T-220 で実装した。D-060）

- `back` は、1つ前の局面に来たときの状態に戻す（企画書17節「始めるまでの『戻る』」）
- **ジムの候補（3つのジムと、その名前）は、一度引いたら、戻っても引き直さない。** ジム選択から先輩選択へ戻って進み直しても、さらに前（階級選択、選手作成）へ戻って進み直しても、同じ候補が同じ順で出る。候補を引くのは、そのゲームで初めて先輩選択を決めたときの1回だけ（PO の決定。それまでの実装は、先輩選択を決めるたびに引き直していた）
- 戻らずに進むプレイでは、候補を引く時と乱数の進み方は変わらない（同じシードと同じ操作の並びなら、T-220 の前と同じイベントと状態）
- ジム選択から先輩選択へ戻り、同じ先輩を選んで進み直したときは、1期目からのゲームが、戻らなかったときと同じになる
- 選手作成の抽選（体格・初期能力など）は、これまでどおり、抽選の結果から戻って「決定」し直すと引き直す（変えるかは PO の判断。`docs/backlog.md` M2 の「PO の判断が要ること」の6）
- 新しいゲーム（`create`）では、候補は新しく引く

## 6. イベント（events）

UI は events を順に演出します。エンジンは、演出に要る値をすべて events に入れます（UI が計算し直さない）。

| type | 主な中身 |
| --- | --- |
| `reelStopped` | `ability`、`tier`、`growth`、`before`、`after`、`metric`（指標の名前・数字・単位）、`rankUp`、`halved`。**M6 で `atCeiling`・`overflow`・`floored` を足す**（7節「M6-2」） |
| `growthDetail` | その期の伸びの内訳（ジムと序列、成長型、モード、先輩、ゾーン、怪我、階級変更、年齢、半減、上限） |
| `zoneEnter` / `zoneContinue` / `zoneEnd` | — |
| `gymLottery` | 出稽古ジムの当たり年（`key`、`label`、`training`。T-222 から `tag`〔7節 E17〕） |
| `rankAnnounced` | `rank`（`ace` / `second` / `buried`）、`chance`（確率の目安） |
| `fightStarted` | `kind`、`rounds`、`opponent`（名前・スタイル・強さの見た目）、`titleAtStake`、M5 の T-512 から（プロの試合だけ）`stakes`・`big`（その試合に懸かるもの。7節 E38。T-512 で実装した）。**M6 で `gauges`・`card` を足す**（7節「M6-5」・E44） |
| `fightRound` | `round`、`own`、`opponent`（手数・被弾・ダウン）。**M6 で変えた（実装済み）**：手数・当てた数・ダウンは名前も意味も残して**勝敗の元**にし、`hp`・`stamina`・`mental`・`winner`・`happenings` を足す（7節「M6-5」） |
| `fightResult` | `result`、`rounds`、`growth`、`record`（通算戦績）、`rankDelta`、`rankAfter`、`beforeFight`（プロの試合だけ。試合の前の帯の値。M4 の T-421 で足した。7節 E35） |
| `titleWon` / `titleLost` / `titleDefended` | `title`、`titleLabel`（王座の表示名。`config.career.titles` の `label`。M1 から出ていた。M2 の T-213 のあとで書いた）、`weightClass`、`defenses` |
| `injury` | `severity`、`label`、`effect`。**M6 で `note` を消す**（7節「M6-4」） |
| `perkGained` / `perkOvercome` / `perkInherited` | `perk`、`from`（継承のとき先輩） |
| `declined` | `changes`（能力ごとの下がり幅） |
| `promoted` | `from`、`to` |
| `challengeOffered` | `title`、`chance` |
| `adviceOffered` | `reason`、`chance`、`refusals` |
| `retired` | `ending`、`saved`（保存するかどうか） |
| `rejected` | `reason` |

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

実物に合わせた細部（M2 の T-210 のあとで書いた。M1 から入っていたもの。D-064）：

- `reelStopped` の `halved`：そのリールに「80以上の半減」（`config.halfGrowthAt` 以上の能力は伸びが `config.halfGrowthRate` 倍。「高みへの伸び」〔M6 の回17b で「伸びしろ無限」から名前を替えた。キー `noCeiling` は同じ。D-158 (2)〕で無効）がかかったか。スピンの前の値で決める。`growth` は半減をかけたあとの伸び
- `reelStopped` の `metric`：計測の出る期は `{ label, text, unit, mark, … }`（`label` は小さな字の指標名、`text` は大きな字の計測、`mark` は大以上で「！」・超特大以上で「！！」）。計測のない期（埋もれの期・試合のない期）は `text` が `null` で、`label` が `config.reelMetrics.noMetricLabel`（「自主練」）、`tierLabel` が役の格の名前（企画書 V6）
- `growthDetail` は `{ parts }`。`parts` は、1本のリールの伸びに全部のリールで同じだけかかる倍率と、その積：`{ growthType, gym, seniors, mode, injury, classChange, transfer, age, trust, total }`（この順。`total` は小数4桁）。出稽古ジムの当たり年の倍率は `gym` に入る。**ゾーンと「80以上の半減」は `parts` に入らない**（ゾーンは役の格の確率を変えるもので伸びの倍率ではない。半減はリールごとに違い、`reelStopped` の `halved` に出る）。行の名前と並びは 7節 E14、ゾーンと半減の行は E15（T-222）
- `gymLottery` の `label` は抽選の中身の文（「名トレーナーが出稽古に来た」など）。短い言い方（大当たり・ふつう・外れ）は T-222 で `tag` に入る（7節 E17）
- `injury` の `label` は重さの言い方（`config.injury.severity` の `label`。T-222 で言葉を変えた。7節 E18）、`note` は `config.injury.labels` の部位の言い方で、**画面には出さない**（D-053・D-066）。**`note` と `config.injury.labels` は M6 の T-603 で鍵ごと消した（PO の決定 D-133 (3)・D-135 (3)。D-066 の「内部に残す」を改めた。7節「M6-4」）**

実物に合わせた細部（M2 の T-213 のあとで書いた。M1 から入っていたもの。D-070）：

- `fightStarted`：プロは `kind`（`config.fight.kinds` のキー）・`label`・`rounds`・`titleAtStake`（王座戦と防衛戦は王座のキー、ほかは `null`）・`opponent`（`name`・`style`・`styleLabel`・`strength`。`strength` は `config.fight.strengthBands` の `label`。相手の試合力の数は入らない）。**アマの大会は `kind: 'amateur'`、`label` は大会名（`config.amateur.tournaments` の `label`）、`opponent: null`**。王座に挑む試合（国内・環太平洋・世界の王座戦）かどうかは、`kind` が `config.career.titles` のどれかの `fight` と同じかで見る（防衛戦の `kind` は `defense`。画面は config を引くだけで、判定を持たない）
    - **M6 で変えた（実装済み。2026-12-23）**：プロの `fightStarted` のいちばん後ろに `gauges`（T-604a）と `card`（対戦カード。戦力の数が入る。上の「相手の試合力の数は入らない」は D-142 (6) で改める。T-606）を足し、`opponent.strength` は下馬評の帯の言葉になる（7節「M6-5」「M6-8」）
- `fightResult`：プロは `result`（`config.fight.results` のキー）・`label`・`rounds`（終わったラウンド）・`growth`（能力ごとの伸び）・`record`（通算戦績）・`rankDelta`（ランキングの動き。上がると正）・`rankAfter`（動いたあとの順位。ランカーでなければ0）・`streak`、M4 の T-421 から `beforeFight`（試合の前の帯の値。いちばん後ろに足す。7節 E35）。**防衛戦（`kind: 'defense'`）では、試合の結果で順位を動かさない：`rankDelta` は 0、`rankAfter` は試合の前の順位**（T-227。PO の決定。D-076。それまでは負けた防衛戦で順位が下がり、そのあとの `titleLost` で1位に戻していた）。防衛戦の引き分けは、負けと同じく王座を失う（`titleLost`。HEAD からある動き。企画書に引き分けの扱いがない。D-076 (2)）。**T-501 で、防衛戦の引き分けは王座を守り、防衛1回に数える形に変える（まだ実装していない。PO の決定 D-135 (1)(b)）**：引き分けた防衛戦のあとは、勝ったときと同じく `titleDefended`（`defenses` が1つ増える）を出し、`titleLost` は出さない。順位はいまと同じく動かない（`rankDelta` は 0、`rankAfter` は試合の前の順位）。戦績の引き分け（`record.d`）はいまと同じく1つ増える。**アマは `result`（`config.amateur.stages` のキー）・`label`・`stage`（段の番号。下から0）・`growth`・`record: null`・`license`（その時点までに得た、いちばん良いプロのライセンスのキー。なければ `null`）・`rounds`（回戦ごとの内部の値。相手の試合力を含むので、画面は出さない）**。試合のない期は `result: 'noFight'` と `reason`（7節 E16 のキー）
- `injury`：`severity`・`label`・`note`・`at`（`'fight'` 試合のあと／`'training'` 練習中）・`effect`（`'retire'` ドクターストップ／`'noFight'` 重い怪我／`'training'` 軽い怪我）。ドクターストップは同じ `spin` のイベントに `retired` が続く。**`note` は M6 の T-603 で消した（D-135 (3)。7節「M6-4」）**。消したあとの鍵は、並びの順に `type`・`severity`・`label`・`at`・`effect`
    - **M6 で変えた（実装済み。2026-12-23）**：`note` と `config.injury.labels` は T-509 でなく **M6 の T-603** で消す（7節「M6-4」）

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
  // M2 の T-207 のあとで足したもの（T-220 で実装。下の「E6〜E12」）
  // perks[].note（〇〇の才も説明が入る）、career.classChangesLeft、gym.matchmakingRate、
  // choices の中身（seniors に record・bestTitleLabel、gym に trainingNote）
  // M2 の T-210 のあとで足したもの（T-222 で実装。下の「E14〜E19」）
  // gym.lottery の tag（出稽古ジムの抽選結果の短い言い方）。ほかは config と Dopa.save に足した
  // M2 の T-213 のあとで足したもの（T-224 で実装。下の「E20〜E26」）
  // current（phase が injury）に at・rankDelta・rankAfter。ほかは config に足した
  // M3 で足したもの（T-307 で実装した。下の「E27〜E31」）
  // result の rankHistory・fights・injuries の行に termLabel。ほかは config・Dopa.save・Dopa.sim に足した
  // M5 で足したもの（T-512 で実装した。下の「E36〜E40」）
  // M6 で変えたもの（実装済み。下の「M6-1〜M6-10」）：abilities[] の天井、skills、
  // nextFight の opponent・card、career.badge、goal の exempt・comeback。choices（局面 mode）から abilityCap を消す
  // goal（目標と距離・道のり）、nextFight（次の期の試合と懸かるもの）、danger（ピンチ）、recap（前の期のまとめ）
}
```

実物の view には、上の形のほかに次の項目も入っている（M1 から。M2 の記録で、実物の `src/engine/engine.js` の `view` に合わせて書いた。足したものではない）：

- `boxer`：`styleLabel`、`weightClassLabel`（階級の表示名。titlechoice のいまの王座の見出しが使う）、`fitClasses`（適性の階級の配列。上の形の `fitClass` は書き方の誤りで、実物はこの名前）、`genius`、`growthType`・`growthTypeLabel`（判明するまで `null`）、`agingLabel`（年齢の印）
- `career`：`ranked`、`titleLabel`（持っている王座の表示名。`config.career.titles` の `label`。なければ `null`）、`bestTitle`、`bestStreak`、`refusals`、`classChanges`、`classChangesLeft`（E7）、`evaluation`（内部の点数。**画面は出さない**。企画書 U9）
- `result`：下の「view.result（結果カード）」

- 確率は、エンジンが出した**目安の数字**を view に入れる。UI は「ライン」という言葉と内部の点数を出さない（企画書 U9）
- 成長型は、判明するまで view で `null` にする

### M2 で足したもの（E1〜E4。T-202 で実装。D-052）

どれも足すだけ。**イベントは変えない**（`adviceOffered` などの中身もそのまま）。値を作るときに `state.rng` から乱数を引かない。

#### E1：`choices`（phase が `titleChoice`）に、勝率の目安と相手の強さ

（**M6 で変えた**。実装済み（2026-12-23）。7節「M6-8」の E46・「M6-6」：`odds` を足し、`chance`・`strength` は下馬評と同じ作り〔`strength` は下馬評の帯の言葉〕。モードの補正は試合の種類ごと〔`Dopa.fight.modeOffset`〕）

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

（**M6 で変えた**。実装済み（2026-12-23）。7節「M6-3」：`config.seniors.totalCap`・`fightPowerCap` を消し、相性をかけた合計そのまま。下の「頭を打ったあと」は改める）

選んだ先輩の成長ボーナスの合計（相性をかけ、`config.seniors.totalCap` で頭を打ったあと。`0.15` なら +15%）。練習の伸びと試合力に効いているのと同じ値。先輩を選ぶ前と、0人を選んだときは `0`。

先輩選択の画面は、選ぼうとしている組を `Dopa.engine.apply(state, { type: 'chooseSeniors', ids })` に試しにかけ、返った state の `view` で読む（`apply` は渡した state を変えない）。画面で合計や上限を計算しない。

#### E4：`condition`

（**M6 で変えた**。実装済み（2026-12-23）。7節「M6-6」：`noFight` に `'buried'`〔前の期の終わりに埋もれで試合なしと決まった期〕を足す。下の「埋もれは前もってわからず、ここには入れない」は改める）

この期（次に `spin` する期）の練習と試合に、前の期から持ち越して効いているもの。いつも入っている（何もない期は、下の4つが全部 `null`・`trainingRate` が `1`）。

```js
condition: {
  injury: { severity, label, trainingRate } | null,  // 前の期の怪我（軽い怪我・重い怪我）。label は config.injury.severity の label
  noFight: 'injury' | 'hand' | 'retake' | null,      // この期に試合がないと前もって決まっている理由
  classChange: { trainingRate } | null,              // 階級を変えた期（config.classShift.changeTrainingRate）
  transfer: { trainingRate } | null,                 // 移籍した期（config.gymTransfer.trainingRate）
  trainingRate                                       // 上の3つの倍率の積（ジム・年齢・信頼などは含まない）
}
```

- `noFight`：`injury` は重い怪我のあと、`hand` はガラスの拳、`retake` はプロテストの再受験の期。**高校の期（再受験の期を除く）は、重い怪我・ガラスの拳があっても `null`**（高校の期は、怪我やガラスの拳があってもアマの大会に出る。重い怪我の練習の 0.5 倍は `injury` と `trainingRate` に入る。D-054 (1)）。ジムで埋もれて試合が組まれない期（25%）は、期の中で抽選するので前もってわからず、ここには入れない（`spin` の `fightResult` の `reason: 'buried'` で出る）
- 軽い怪我の次の期に `injury` が入り、その次の期（何もなければ）は `null` に戻る。重い怪我の次の期も同じ（`noFight` も `'injury'`）。ドクターストップは引退するので次の期がない
- 怪我の言い方は T-222 から「軽い怪我」「重い怪我」「ドクターストップ」（7節 E18。もとは軽傷・中傷・重傷。D-066）

### M2 の T-207 のあとで足したもの（E6〜E12。T-220 で実装し、T-221 で画面を切り替えた。D-059）

画面（T-204〜T-207）が、言葉の表（キーから表示名・ひとことを引く表）を自分で持ったり、エンジンの規則を引き算や掛け算でもう一度持ったりしていたものを、エンジンの側に移す。どれも足すだけ。**イベントは変えない。値を作るときに乱数を引かない。state は変えない**（足すのは config と view だけ）。

置き場所の決め方（D-059）：キーごとに決まっている言葉（表示名・ひとこと）は、ほかの表示名（`label`）と同じく `Dopa.config` に置き、画面は config から引く（K5 で認めている読み方）。状態で決まる値と文は view に入れる。

| # | 足したもの | 中身 | 画面がやめたもの（T-221 で済んだ） |
| --- | --- | --- | --- |
| E6 | `config.perks.talents[].note`（→ `view.perks[].note`） | 〇〇の才の説明。文は「{能力名}の{大の役名}以上の確率が{倍率}倍」（例「パンチ力の大以上の確率が1.3倍」。能力名は `config.abilities`、大の役名は `config.reel.tiers` の `config.reel.bigTierFrom`、倍率は `config.perks.talentBigMultiplier`）。config の中でこの3つから作り、数を2か所に書かない。`view.perks` は今の作りのまま定義の `note` を写すので、〇〇の才も説明が入る（ほかの特殊能力の説明は変わらない） | `screen-created.js` の `perkNote` の組み立て |
| E6 | `config.perks.kindLabels` | 特殊能力の種類の表示名 `{ talent: '特殊能力', rare: 'レア', minus: 'マイナス' }`（キーは `view.perks[].kind`） | `screen-created.js` の `KIND_LABEL` |
| E7 | `view.career.classChangesLeft` | 階級を変えられる残りの回数（`config.classShift.maxChanges` − 通算の変更回数。0 より小さくしない） | `screen-classchange.js` の引き算 |
| E8 | `view.choices`（phase が `seniors`）に `record`・`bestTitleLabel` | `record`：その先輩の保存の記録の `record` の写し（`w`・`l`・`d`・`ko` を含む。保存の記録にある `fights` も入る）。`bestTitleLabel`：最高位の表示名（王座なら `config.career.titles` の `label`、王座に届かなければ下の `config.career.belowTitleLabels`）。結果カードの `view.result.bestTitleLabel` と同じ言い方。`state.seniors` には足さない（view だけ） | `screen-seniors.js` の `BEST_BELOW_TITLE` と、`data.saved` を id で引く戦績 |
| E8 | `config.career.belowTitleLabels` | 王座に届かなかった最高位の言い方 `{ ranked: '国内ランカー', none: 'ランカーに届かず' }`。結果カード（`src/engine/record.js` の `bestTitleLabel`）もここから引く（出る言葉は変わらない） | — |
| E9 | `config.gymRank.ace`・`second`・`buried` に `label`・`note`・`opponentLabel` | 立場の名前（エース・二番手・埋もれ）、ひとこと、試合の相手の言い方（相手を選べる・ふつうの相手・不利な相手）。文は T-207 の画面にあるものと同じ | `screen-gymrank.js` の `RANK_LABELS`・`RANK_NOTES`・`opponentText` |
| E10 | `config.gymStars` | ジムの★4項目の名前と順 `[{ key: 'training', label: '練習' }, { key: 'insight', label: '開花' }, { key: 'matchmaking', label: 'マッチメイク' }, { key: 'safety', label: '安全' }]`（キーは `view.choices[].stars` のキー） | `screen-gym.js` の `STAR_LABELS` |
| E10 | `config.gyms[].trainingNote`（→ `view.choices[].trainingNote`、phase が `gym`） | 練習の★がないジムの言い方。根性ジム「回復力次第」、出稽古ジム「毎期抽選」。`view.choices` には、`stars.training` が `null` のジムでだけ config の `trainingNote` を、ほかは `null` を入れる | `screen-gym.js` の `trainingWord` |
| E11 | `view.gym.matchmakingRate` | 挑戦の声（王座挑戦とランキング戦の声）がかかる倍率のうち、ジムと立場のぶん（`config.gyms` の `matchmaking` × `config.gymRank` の立場の `matchmaking`。序列のないジムは立場のぶんが 1）。小数3桁。エンジンが挑戦の声に使う値と同じ（特殊能力の倍率は入れない。`trainingRate` がジムと立場だけなのと同じ）。例：金満ジムの埋もれは 1.6 × 0.45 = 0.72 | `screen-gymrank.js` の「挑戦の声」（いまは立場の倍率だけを出していて、同じ画面の練習の伸び〔ジムと立場の積〕とそろっていない） |
| E12 | `config.weightClassTraits` | 階級選択の3つの違いの名前と列の順 `[{ key: 'depth', label: '国内の層' }, { key: 'worldWall', label: '世界の壁' }, { key: 'koRate', label: 'KO' }]`（キーは `view.choices` の項目名） | `screen-weight.js` の `METERS` の言葉 |

- E6 の `note`：これまで〇〇の才は `''` だった。説明の欄を埋めるだけで、欄の意味は変えない
- 文と言葉は、T-207 までの画面に出ていたものと同じにする（画面を view と config に切り替えても、基準画像が変わらないように。変わるのは E11 の数だけ）

### M2 の T-210 のあとで足したもの（E14〜E19。T-222 で実装し、T-223 で画面を切り替えた。D-065・D-066）

練習の画面（T-210）が仮に持っている言葉（伸びの内訳の行の名前、試合なしの理由のうち再受験の言い方）と、まだどこにもない言葉（出稽古ジムの抽選結果の短い言い方「大当たり」）を、エンジンの側に置く（D-062）。置き場所の決め方は E6〜E12 と同じ（キーごとに決まっている言葉は config、状態で決まるものは view とイベント）。どれも足すだけ。**乱数を引かない。乱数の進み方は変えない**。イベントに足すのは E17 の `tag` だけ。E18 は言葉の文字だけを変える（下の表）。画面の切り替えは T-223。

| # | 足したもの | 中身 | 画面がやめたもの（T-223 で済んだ） |
| --- | --- | --- | --- |
| E14 | `config.growthParts` | 伸びの内訳の行の名前と並び `[{ key, label }]`。キーと並びは `growthDetail` の `parts` のキー（`total` を除く）と同じ：`growthType` 成長型、`gym` ジムと序列、`seniors` 先輩、`mode` モード、`injury` 怪我、`classChange` 階級変更、`transfer` 移籍、`age` 年齢、`trust` 信頼（T-210 の画面の仮の名前と同じ言葉。企画書7節の表の行の名前） | `screen-practice.js` の `partName` |
| E15 | `config.growthExtras` | 伸びの内訳に、倍率の行の下に添える2行 `[{ key, label, effect }]`。合計（`parts.total`）には入らない。`zone`：`label` は「ドパゾーン」、`effect` は「特大以上×2.5」（役の格の名前は `config.reel.tiers` の `config.reel.hugeTierFrom`、倍率は `config.zone.hugeMultiplier`）。`halved`：`label` は「80以上の半減」（`config.halfGrowthAt`）、`effect` は「×0.5」（`config.halfGrowthRate`）。どちらの文も config の中でこれらの値から作り、数を2か所に書かない。画面が行を出すのは、`zone` はその期のイベントに `zoneEnter` か `zoneContinue` があるとき、`halved` はその期の `reelStopped` のどれかの `halved` が真のとき（どちらもイベントにある事実を見るだけで、計算はしない） | —（新しい行） |
| E16 | `config.career.noFightLabels` | 試合なしの理由の言い方。キーは `fightResult`（`result: 'noFight'`）の `reason` と `view.condition.noFight` のとる値の全部：`buried`（`config.gymRank.buried.label` と同じ言葉）、`injury`（`config.injury.severity` の `noFight` の行の `label` と同じ言葉。E18 のあとは「重い怪我」）、`hand`（「ガラスの拳」。`config.perks` の `glassHands` の `label` と同じ言葉）、`retake`（「プロテストの再受験」。新しい言葉）。`retake` 以外は config の中でそれぞれの元の値から引いて作り、言葉を2か所に書かない | `screen-practice.js` の `noFightReason` の組み立て（再受験の仮の言葉、`severity` の `noFight` の行を探す、`perks` からガラスの拳を探す） |
| E17 | `config.gyms` の出稽古ジム（`nomad`）の `lottery[].tag` と、`gymLottery` のイベントの `tag` | 抽選結果の短い言い方。`jackpot` は「大当たり」、`normal` は「ふつう」、`miss` は「外れ」。`gymLottery` のイベントに `tag` を足す（`key`・`label`・`training` はそのまま）。`state.gym.lottery` と `view.gym.lottery` の写しにも同じ `tag` が入る | `gymLottery` の `label` だけの知らせ（T-210 では「大当たり」の文字が出せなかった。D-062） |
| E18 | `config.injury.severity` の `label`（言葉の文字だけを変える） | `light`「軽傷」→「**軽い怪我**」、`mid`「中傷」→「**重い怪我**」、`severe`「重傷」→「**ドクターストップ**」。キー・確率・効き方・`config.injury.labels`（部位の言い方。画面に出さない）は変えない（`config.injury.labels` は T-509 で消す。まだ実装していない。D-135 (3)）。この `label` は、`injury` のイベントの `label`、`injury` の局面の `view.current.label`、`view.condition.injury.label`（E4）、E16 の `injury` に出る | 画面は今も `label` をそのまま出しているので、やめるものはない（出る言葉が変わる） |
| E19 | `Dopa.save.bestTitleLabel(key) -> string` | 最高位のキー（保存の記録の `bestTitle`、`Dopa.save.summary` の `bestTitle`）から表示名を返す。中身は 8節の `Dopa.record.bestTitleLabel` と同じ（王座なら `config.career.titles` の `label`、`ranked` は `config.career.belowTitleLabels.ranked`、ほかは `none`）。state も乱数も使わない。名鑑（T-216）が、保存の記録を画面に出すときに使う（画面が使ってよいエンジンの名前は 2節の `Dopa.save` の中にある。保存の形は変えない） | —（T-216 が最初から使う） |

- E18 は、出る言葉が変わるだけで、約束の形（`label` は `config.injury.severity` の `label`）は変わらない。乱数・効き方・イベントの並びは変わらない。言い換えの理由：「中傷」は「理由 中傷」のように並ぶと悪口の意味にも読める（D-063 (2)）。三段の重さが言葉だけでわかり、部位・傷病名を出さない（D-053）形にそろえた。いちばん重いものは画面に「ドクターストップ」とだけ出す決まり（`CLAUDE.md`）なので、`severe` の `label` をその言葉にした（D-066）
- `config.injury.labels`（部位の言い方）と `injury` のイベントの `note` は、内部に残す。**画面には出さない**（D-053。T-213 の怪我の知らせも `label` だけを出す）。**M6 の T-603 で両方を鍵ごと消した（7節「M6-4」）**：PO の決定 D-133 (3)・D-135 (3)（D-066 の「内部に残す」と D-053 (1) の後ろを改めた）。画面に出さないのに、dist に傷病の言い方（「骨折」「打撲」「肋骨」）が残るため。消すのは `injury` のイベント、局面 `injury` の待ち行列のデータと `view.current` の `note`、`config.injury.labels`。消したあと、qa が `tools/check.mjs` の傷病名の検査に「骨折」「打撲」「肋骨」を足す（M5 の割り当て表の回13）
- E15 の行は、倍率の行と見分けがつくように出す（合計に入らないため）。成長型が判明する前の「？」（M2 の「PM が決めたこと」12）は変えない

### M2 の T-213 のあとで足したもの（E20〜E26。T-224 で実装し、T-225・T-226 で画面を切り替えた。D-071・D-072・D-074）

試合と知らせの画面（T-211〜T-213）が仮に持っていた言葉（`screen-fight.js` の `PROVISIONAL`、`screen-milestone.js` の `PROVISIONAL.stages`。T-226 で消した）と、画面が出し分けに要るのにエンジンが出していなかった値を、エンジンの側に置いた（D-067〜D-069）。置き場所の決め方は E6〜E19 と同じ（キーごとに決まっている言葉は config、状態で決まるものは view）。E20〜E25 は足すだけ。**乱数を引かない。乱数の進み方は変えない。イベントは変えない**（E25 は局面の中身〔待ち行列のデータと `view.current`〕に足し、`injury` のイベントには足さない）。E24 は言葉の文字だけを変える（E18 と同じ扱い）。**E26 だけは、3回目のプロテスト不合格のプレイで、イベントの並びが変わる**（下の E26）。画面の切り替えは T-225（E25・E26）と T-226（E20〜E23）で済んだ。

| # | 足したもの | 中身 | 画面がやめたもの |
| --- | --- | --- | --- |
| E20 | `config.fight.kinds[].opponentLabel` | 試合の相手の呼び方。プロの試合の種類（`c4`・`b6`・`a10`・`rankingBout`・`titleDomestic`・`titlePacific`・`titleWorld`・`defense`）の全部に置く。`defense` は「指名挑戦者」、ほかは「相手」。アマの種類（`amaLocal`・`amaNational`）は `null`（アマの大会は相手を出さない）。画面は `fightStarted.kind` の行の `opponentLabel` を出す（防衛戦かどうかを画面で判定しない）。注意：上の帯の距離の段階の「指名挑戦者」（`config.career.ranking.stages`。自分が次の挑戦者だという意味）とは、字面が同じで意味が違う。**元の値から引かずに別に書く**（どちらかを変えたとき、もう一方を連れて変えないため） | T-226 で済んだ：`screen-fight.js` の `PROVISIONAL.challenger` と、防衛戦かを決める組み立て（`titleAtStake && !isTitleChallenge`）。`titleAtStake`・`isTitleChallenge` は、止まる判定（王座に挑む試合）と王座名の見出しにだけ残る。T-214 で済んだ：titlechoice の次の防衛戦の相手の呼び方（9節 titlechoice の `data-opponent-role`）も `defense` の行の `opponentLabel` から引く |
| E21 | `config.amateur.licenseLabels` | アマの大会で得たプロのライセンスの言い方。キーは `fightResult.license` と `config.amateur.stages[].license`・`twoNationalWinsLicense` のとる値の全部：`testExempt`「プロテスト免除」、`classB`「B級（6回戦）から」、`classA`「A級（8〜10回戦）から」。`classB`・`classA` は `config.career.classes` の `label` に「から」を付けて config の中で作る（級の名前を2か所に書かない） | T-226 で済んだ：`screen-fight.js` の `PROVISIONAL.license` |
| E22 | `config.fight.results[].outcome`、`config.amateur.stages[].outcome` | 結果の勝ち負けの印 `'win'`・`'loss'`・`'draw'`。プロ：`koWin`・`tkoWin`・`decisionWin` は `win`、`draw` は `draw`、`decisionLoss`・`tkoLoss`・`koLoss` は `loss`。アマ：`prefLose` は `loss`、ほかの段は `win`（1つでも勝ち上がった。T-211 の画面の色分けと同じ）。画面は `fightResult.result` のキーで config の行を引いて、色を決める。`fightResult` のイベントには足さない | T-226 で済んだ：`screen-fight.js` の `toneOf`（キーの終わりの `Win`・`Loss` で決める所）と、アマの `stage > 0` で決める所 |
| E23 | `config.growthStages` | 成長型の時期の名前と並び `[{ key, label }]`：`highschool` 高校、`cb` C級・B級、`a` A級、`ranked` ランカー以降（企画書3節「成長型」の表の列の名前。T-212 の画面の仮の言葉と同じ）。キーと並びは `config.growthTypes[].byStage` のキーと同じ。言葉に幅のない区切りなどの見せ方の印は入れない（狭い幅での折れ方は画面が決める） | T-226 で済んだ：`screen-milestone.js` の `PROVISIONAL.stages`（並びも config の順。折れ方は画面が決める：9節 milestone の `data-stage-name`） |
| E24 | `config.perks` の `bigStage`・`chokeUp`・`headliner` の `note`、`config.career.advice.conditions` の `losingStreak` の `note`（**言葉の文字だけを変える**） | 内部の点数（試合力・評価）の言葉を使わない言い方にする（企画書 U9。D-068 (1)）。キー・`evaluation`・`effect`・効き方は変えない。言葉は PM の案を PO がそのまま決めた（`docs/backlog.md` M2 の「PO の判断が要ること」の8。2026-12-13 の PO の返事）：`bigStage`「ランキング戦と王座戦で、実力以上の力が出る」、`chokeUp`「ランキング戦と王座戦で、実力を出し切れない」、`headliner`「マッチメイクが1.4倍。昇格とランカー入りでも目に留まりやすい」（1.4 は `effect.matchmaking` から config の中で作り、数を2か所に書かない）、`losingStreak`「2連敗以上で、その級で通用する力が見えない」（**T-522 で言い換えた。今の言葉は `losingStreak`「連敗が続き、その級で通用する力が見えない」、`noWin`「年齢を重ね、勝てない期が続いている」、`oldNoTitle`「年齢を重ね、王座を持っていない」。モードで変わる数を持たない。`losingStreak` の `streak` は消した。連敗の数は `config.modes[].adviceLosingStreak`**）。これらの `note` は `view.perks[].note`（選手作成の結果、節目のまとめ）と、引退勧告の理由（T-214 から advice が `view.current.reasons` のキーで引く。9節 advice の `data-reason-text`）に出る | —（画面は `note` をそのまま出しているので、出る言葉が T-224 で変わった。先輩選択の説明の文の「試合力」は T-226 で画面が言い換えた） |
| E25 | `view.current`（phase が `injury`）と、待ち行列のデータに `at`・`rankDelta`・`rankAfter` | `at`：`'fight'`（試合のあと）か `'training'`（練習中）。`injury` のイベントの `at` と同じ。`rankDelta`：その怪我で**実際に**動いた順位の差（上がると正なので、下がると負。`fightResult.rankDelta` と同じ向き）。10位で下がれないとき、ランカーでないとき、王者のときは `0`。`rankAfter`：動いたあとの順位（ランカーでなければ `null`。次の画面の `view.career.ranking` と同じ）。**王者のとき**（怪我をした時に王座を持っている）の `rankAfter` は、画面に出さない内部の順位（`state.career.rankPos`）。王者の順位は怪我で動かない（`rankDelta` が 0）ので、`rankAfter` も怪我の前の順位のまま。**T-227 で直した**（D-073・D-075）：T-224〜T-226 の実装では、王者の重い怪我でも内部の順位が1つ下がり（`rankPos` が 1→2）、`rankAfter` にその値が入っていた（`drawInjury` のずれ）。T-227 から、王者の重い怪我では内部の順位が動かず、`rankAfter` は怪我の前の順位（ふつうは1）で、その後の `view.career.ranking`、王座を持ったまま戦った試合の `fightResult.rankDelta`・`rankAfter`、`rankHistory` も合う。画面は、王者のときの `rankAfter` を出さない（injury は T-225 から `rankAfter` をいつも出さない）。既存の `severity`・`label`・`note` はそのまま（`note` は T-509 で消す。まだ実装していない。D-135 (3)）。ドクターストップは局面 `injury` に入らないので、これは重い怪我だけに入る | T-225 で済んだ：`screen-injury.js` の、config の `rankDelta` から「Nつ下がる」を作る所（実際に動かないときも出ていた。D-069 (2)）と、ランカーで王座がないかを画面で見る所。導入の文は `at` で出し分ける（9節 injury の `data-intro`） |
| E26 | 3回目のプロテスト不合格：引退を「次へ」まで遅らせる（**イベントの並びが変わる**） | 下の箇条 | T-225 で済んだ：protest の3回目の不合格の形（「不合格」「N回目／N回まで」、ここで引退になることと名鑑に残るか、「次へ」。9節 protest の `data-protest-form="last"`。D-068 (2)）。T-224 の前は、画面に出ないまま結果カードへ進んでいた |

E26 の変わり方（3回目のプロテストに落ちたプレイだけ。ほかのプレイは、イベント・乱数の進み方・state・view・`actions` が T-224 の前と同じ）：

- 3回目に落ちた期の `spin`：待ち行列に `proTest` の `{ passed: false, ask: false, attempts, maxAttempts, total, need }`（`attempts` と `maxAttempts` は `config.career.proTest.maxAttempts`。いまは3） を積み、`proTestResult` のイベントはこれまでどおり出す。**`retired` のイベントは出さない**。期の終わりのまとめは、2回目に落ちた期と同じに進む（期が1つ進み、序列のあるジムは序列を比べ直す。比べ直しで立場が変われば `rankAnnounced` も出て、`rankAnnounce` が `proTest` の後ろに積まれる）。局面は `proTest`、出せる操作は `next` だけ。`view.ending` は `null`
- その `next`：`retired`（`ending: 'proTestFailed'`、`label`、`saved: true`）を返し、局面は `result`（待ち行列は空になる。後ろに積まれた画面は出さない）。`view.result` はこのときに作る。2回目の不合格で「あきらめる」（`answer` の `yes: false`）を選んだときと同じ作り方になる（期は進んだあとの値。T-224 の前は、3回目に落ちた期のまま作っていたので、引退の年齢などが半年ずれることがある）
- 引退の形（`proTestFailed`）、保存するか（する）、1ゲームで `retired` がちょうど1回なことは変わらない
- 同じ期に重い怪我（練習中）もあると、待ち行列は `[injury, proTest]`（その後ろに `rankAnnounce` が積まれることもある）。重い怪我の知らせの `next` で `proTest` に進み、その `next` で上のとおり引退する（4節。M2 の T-226 のあとで書いた）
- 画面（T-225 から）：練習の止まったリールのあと、`game.proceed` で局面 `proTest` の画面（protest の3回目の不合格の形 `data-protest-form="last"`）に着き、「次へ」で結果カード `result` へ進む（T-215 から。それまでは「準備中」だった）

### M3 で足したもの（E27〜E31。T-307 で実装した。T-308・T-302・T-305 が画面で使う。D-085・D-086・D-090）

保存の記録に経歴を入れ（D-085 (1)）、結果カードと保存の記録の履歴の行に期の呼び方を足し、画面に残っている「キーごとに決まった文」を config に置く（D-059・D-083 (1)）。`?sim` の画面のために、引退の形ごとの割合を `Dopa.sim.stats` に足す。置き場所の決め方は E6〜E26 と同じ（キーごとに決まっている言葉は config、状態で決まるものは view）。

どれも足すだけ。**乱数を引かない。乱数の進み方・イベント・state は変えない**（足すのは config、`view.result`〔と、同じものが入る `state.result`〕、`Dopa.save.toRecord` の記録、`Dopa.sim.stats` の戻り値だけ）。言葉は、いまの画面に出ている文と**1文字も違わない**ものにする（T-308 で画面を config に切り替えても、基準画像が変わらないように。いまの画面にない新しい言葉は、E30 の `config.storage` の2つだけ）。元の値（能力名、`stages` など）から config の中で作れるものは作り、言葉を2か所に書かない。

| # | 足すもの | 中身 | 画面の切り替え |
| --- | --- | --- | --- |
| E27 | `Dopa.save.toRecord` の記録に `rankHistory`・`fights`・`injuries` | 引退の時の `view.result` の同じ名前の項目と同じ中身（`state.career.rankHistory`・`state.history.fights`・`state.history.injuries` の行の写しに、E28 の `termLabel` を足したもの）。行は写しにして、state の配列や行をそのまま入れない（記録を書き換えても state が変わらない）。毎期の序列は入れない（エンジンが持っていない。D-085 (1)。企画書18節の表との突き合わせは M5 の T-502）。`isValid`・`summary` は3つを見ない（**3つのない記録＝M2 までの形の記録も、これまでどおり読める**）。`serialize`・`parse` はほかの項目と同じく残す。形の版（`save.js` の `FORMAT`）は 1 のまま。保存しない引退（ドクターストップ）は今までどおり `null` | T-302 の保存がこの記録を書く。名鑑・先輩選択は M3 では3つを出さない |
| E28 | `view.result` の `rankHistory[]`・`fights[]`・`injuries[]` の全部の行に `termLabel`（E27 の記録の同じ項目にも入る） | その行の期（`term`）の呼び方。**期の番号だけから作る**：`term` が `config.career.highschoolTerms` より小さければ「高{年}{季}」（年は `floor(term / termsPerYear) + 1`）、それ以外は「{`Dopa.career.ageOf(term)`}歳 {季}」（季は `term % termsPerYear` が 0 なら「春」、ほかは「秋」。歳と季のあいだは半角の空白1つ）。プロの期では、その期の `view.boxer.label` と同じ文字になる。局面 `proTest`（高校の最後の期のあとのプロテストと再受験の期。いまは期 6〜8）の `view.boxer.label` は級で決まって「高4春」のようになる（4節、M3 の持ち越しの11。M3 では直さない。D-085 (5)。**T-727 で直す。E58**）が、`termLabel` は期の番号で決めるので、その期は「19歳 春」のような年齢の呼び方になる（ずれを持ち込まない）。`fights[].label`（試合・大会の名前）とは別の項目。`toResult` の中で作り、state の履歴（`state.career.rankHistory` など）の行には足さない | T-308：結果カードのランキングの推移と、王座戦・防衛戦の行に出す |
| E29 | `config.career.ranking.unrankedLabel` | 圏外の言い方「圏外」。`config.career.ranking.stages` の先頭と同じ言葉で、config の中で `stages` の先頭から作る（2か所に書かない） | T-308：結果カードのランキングの推移の `pos` 0（いまは画面が `stages[0]` を引いている） |
| E30 | `config.gymTransfer.reasonLabels` | 移籍の話の「話が来たわけ」。`{ proDebut: 'プロ転向を聞きつけて、誘いが来た', classA: '昇格を聞きつけて、誘いが来た', none: 'ほかのジムから誘いが来た' }`。キーは `view.current.at`（phase `transfer`。`config.gymTransfer.offerAt` のとる値）。`at` がないとき・知らない値のときは `none` | T-308：`screen-transfer.js` の `reasonText` を消す |
| E30 | `config.injury.introLabels` | 怪我の知らせの導入の文。`{ fight: '試合のあとの診断', training: '練習中の診断', none: '診断の結果' }`。キーは重い怪我の `view.current.at`、ドクターストップの `injury` のイベントの `at`（7節 E25）。ないときは `none` | T-308：`screen-injury.js` の `introOf` を消す |
| E30 | `config.career.proTest.resultLabels` | プロテストの結果の札。`{ pass: '合格', exempt: '免除', fail: '不合格' }`。キーは protest の札の `data-result` の値（9節 protest） | T-308：`screen-protest.js` の札の言葉の表を消す |
| E30 | `config.classShift.penaltyLabels`・`config.classShift.noPenaltyLabel` | 階級のずれのペナルティの項目の言い方。`penaltyLabels` は配列 `[{ key, label, withRate }]` で、並びは画面に出す順（いまの `penaltyText` と同じ）：`{ key: 'staminaToughnessRate', label: '試合のスタミナ・タフネス', withRate: true }`、`{ key: 'injuryRate', label: '怪我', withRate: true }`、`{ key: 'powerRate', label: '試合のパンチ力', withRate: true }`、`{ key: 'opponentBonus', label: '相手が手ごわくなる', withRate: false }`。`key` は `view.choices[].penalty`（階級選択・階級の変更）の項目名。能力名（スタミナ・タフネス・パンチ力）は `config.abilities` の `label` から config の中で作る。「怪我」は `config.growthParts` の `injury` と字面が同じで意味が違う（あちらは伸びの倍率の行の名前）ので、**引かずに別に書く**（E20 の `opponentLabel` と同じ扱い）。`noPenaltyLabel` は「ペナルティなし」（適性でない階級で、どの項目も効いていないとき）。画面の側に残すのは見せ方だけ：`withRate` が真の項目は値が 1 でないときに `label` のあとへ「×{値}」を付けて出し、偽の項目は値が 0 より大きいときに `label` だけを出す。項目どうしは「・」でつなぐ。適性の階級（`fit`）では何も出さない | T-308：`screen-weight.js` の `penaltyText` のつなぎの言葉（`Dopa.ui.weightCard.penaltyText` の口と出る文字は変えない） |
| E30 | `config.storage.notSavedLabels`・`config.storage.unavailableLabel` | 保存できなかったときの言い方（**新しい言葉**。いまの画面にはない。PM が決めた。D-086。PO が変えてよい）。`notSavedLabels` は `{ seed: 'シード指定の遊びなので、名鑑に残さない', failed: '保存できなかったため、名鑑に残らない' }`（キーは 8節の `data.saveStatus` の `'seed'`・`'failed'`）。`unavailableLabel` は「ブラウザの保存が使えないため、選手を名鑑に残せない」（名鑑で、保存が使えないとき） | T-302：結果カードの `data-save-note`、名鑑の `data-no-storage`（9節） |
| E31 | `Dopa.sim.stats(rows)` の戻り値に `endingRates` | 引退の形ごとの割合 `{ 引退の形のキー: 割合 }`。`config.career.endings` の全部のキーを持つ（0件の形も 0）。割合は `endings[キー] / n`（ほかの率と同じく丸めない）。`rows` が空なら全部 0。いまある `endings`・`doctorStopRate`・`advisedRate` などはそのまま。`tools/sim.mjs` の表は変えない | T-305：`sim` の画面の引退の形の割合（画面で割り算しない） |

- E28 の作り方は、エンジンの中で1か所（T-307 で入った。D-090）。どれもエンジンの内部の口で、2節の表にないので**画面は呼ばない**（K5。画面は `termLabel` の値を出す）：

```js
Dopa.career.termLabelOf(term) -> string        // src/engine/career.js。期の番号だけから作る期の呼び方（上の E28 の式）。state も乱数も使わない
Dopa.record.withTermLabels(rows) -> rows       // src/engine/record.js。履歴の行の写しに termLabel を足した配列（並びは term・termLabel・ほかの項目）
```

- E28 の口：`termLabelOf` と、`view.boxer.label` を作る `Dopa.career.termLabel(state)`（級で高校かを決める。**T-727〔E58〕からは期の番号で決め、`termLabelOf` と同じ文字になる**）は、同じ組み立て（`career.js` の中の1つの関数）を通る。だからプロの期では同じ文字になる
- E28 の口：`withTermLabels` は `toResult`（`view.result`・`state.result`）と `Dopa.save.toRecord`（E27 の記録）の両方が使う。行は1段の写し（`Object.assign`）で、state の履歴の行には足さない
- E30 の `none` のキーは「値がないとき」の言い方（E8 の `belowTitleLabels.none` と同じ使い方）。画面は `parts.keyLabel(labels, key)`（9節「共通の部品」）で引く
- E27 の3つの項目は、名鑑の1人あたりの記録を大きくする（全試合の行が入るため）。上限 `config.storage.maxBoxers` 人を超えても保存する決まり（8節）なので、localStorage の容量を超えたときは書き込みが例外になり、`Dopa.ui.storage.add` が `'failed'` を返す（8節「保存の読み書き」）。**測った値（T-307・T-303 の qa。D-088）**：`serialize` の文字数は1人あたり中央値約4,700字・最大約9,200字（M2 の形は約800字）、上限20人で最大約177,000字（UTF-8 で約20万バイト）。ブラウザの保存の容量の目安（約5MB）より十分小さいので、上限20人と3つの項目はこのまま（PO の決定 D-088）
- `Dopa.save.toRecord` の `gymHistory`・`inherited` の行は、いまは state と同じオブジェクト（配列だけの浅い写し）。E27 の約束の外で実害はないが、M5 で行も写す形にする（D-088。`docs/backlog.md` の宿題の表）

### M4 で足したもの（E32〜E34。T-414 で実装した。T-403・T-415・T-402 が画面で使う。D-100・D-103）

M4 の画面が使う言葉と印のうち、キーごとに決まったもの（D-059）を config に置く。演出で出す見せ方の文（「KO」の大きな文字、ベルトの場面の添え書きなど）は、M4 でも画面が持つ（PO の決定 D-100 (8) と同じ扱い。キーで引く言葉〔役の格・王座・結果・立場の名前〕は今ある config の `label` を使う）。

どれも足すだけ。**乱数を引かない。乱数の進み方・イベント・state・view は変えない**（足すのは config だけ）。E32・E33 は新しい言葉（いまの画面にない。PM が決めた。D-104。PO が変えてよい）。

| # | 足すもの | 中身 | 画面の切り替え |
| --- | --- | --- | --- |
| E32 | `config.sound` | 音と振動の設定（企画書18節 `dopaken.v1.sound`。PO の決定 D-100 (2)(3)：タイトルに切り替えを1つ、既定は「あり」）。`{ label: '音と振動', states: { on: 'あり', off: 'なし' }, initial: 'on' }`。`label` は設定の名前（タイトルの切り替えの文字）、`states` は保存する値（`'on'`・`'off'`。8節「音と振動の設定」）ごとの言い方、`initial` は保存がない・読めないときの値 | T-403：タイトルの切り替え（9節 title の `data-action="sound"`）と `Dopa.ui.sound` の既定 |
| E33 | `config.storage.deleteFailedLabel` | 名鑑の「削除」で保存への書き込みが失敗したときの1行（PO の決定 D-100 (5)）：「保存から消せなかったため、名鑑を開き直すとこの選手が戻る」。`notSavedLabels`・`unavailableLabel`（E30）と同じ所に置く | T-415：名鑑の `data-delete-failed`（9節 book） |
| E34 | `config.fight.results` の全部の行に `ko` | その結果が KO（TKO を含む）で決まったか（真偽値）。`koWin`・`tkoWin`・`tkoLoss`・`koLoss` が `true`、`decisionWin`・`draw`・`decisionLoss` が `false`。ほかの項目（`key`・`label`・`growth`・`rankDelta`・`injuryRate`・`outcome`）と行の並びは変えない | T-402：「KO勝ちの光」は `fightResult.result` の行の `ko` が真で `outcome` が `'win'` のとき（企画書8節。画面に結果のキーの表を持たない）。アマの大会（`config.amateur.stages`）には足さない（光らない） |

- 3つとも config の読み取りだけで使う（K5）。`config.fight.results` を読むいまの画面（fight・result の色分け〔`outcome`〕と、その自己テスト）の見た目と合否は変わらない
- 演出で新しくキーで引く言葉が要ると分かったら、画面の担当が「エンジンに足してほしいもの」として報告し、PM がここに足して dev-engine のタスクにする（D-059）

### M4 の T-402 のあとで足したもの（E35。T-421 で実装した。T-422・T-407・T-423 が画面で使う。D-109・D-110・D-115）

試合の演出（T-402 の段 `rounds`、T-407 の王座戦・防衛戦）で決着を伏せているあいだ、上の帯（9節 fight の `data-band`）が試合のあとの戦績・KO数・順位・王座の札（距離の段階の「王者」）を出していて、勝ち負けが分かってしまう（T-402 の e2e・qa。device-check 28 の (7)）。PO の決定 D-109：企画書8節の「帯に常に出す」は守り、帯を隠さず、演出のあいだだけ試合前の値を出す。画面が試合のあとの値から引き算で戻すとルールを持つことになる（K5）ので、エンジンが試合前の値を `fightResult` に入れる。

足すだけ。**乱数を引かない。乱数の進み方・ほかのイベント・state・view・操作は変えない**（足すのは `fightResult` のイベントの項目1つだけ。`state.history.fights` と保存の記録〔E27〕には足さない）。

| # | 足すもの | 中身 | 画面の切り替え |
| --- | --- | --- | --- |
| E35 | プロの試合の `fightResult` に `beforeFight` | その試合を始める前（`fightStarted` を積む前）の帯の値。形は `view` の一部と同じ：`{ career: { record: { w, l, d, ko, fights }, ranked, ranking, title, titleLabel, defenses, streak, badge }, progress: { stage, nextGoal, chance } }`（`badge` は M6 の回17b で `career` のいちばん後ろに足した8項目目。`view.career.badge`〔E47〕と同じ作り。D-153）。`career` の各項目は `view.career` の同じ名前の項目と同じ作り方（`ranking` は内部の順位 `rankPos`、`title` は王座のキーか `null`、`titleLabel` はその表示名か `null`）、`progress` は `view.progress` と同じ作り（`Dopa.career.progress(state)`）を、試合の前の state で作る。スピンの中で試合より前に起きること（出稽古ジムの当たり年、ドパゾーン、リール）はこれらの値を変えないので、`career` の7項目と `progress.stage`・`nextGoal` は、その `spin` の直前の `view` の同じ項目と同じ。写しで、state の物を共有しない。いちばん後ろに足す（既存の項目と並びは変えない）。**アマの大会の `fightResult` と、試合のない期（`result: 'noFight'`）には入れない**（帯の値が試合で変わらない） | T-422：fight の帯を、決着を出す前の段（`rounds`）のあいだだけ `beforeFight` で描く（9節「演出（M4）」、目印 `data-band-before`）。T-407：王座戦・防衛戦の演出の決着の前も同じ。帯を作る所は1つのまま、`view` の代わりに `beforeFight` を渡す |

- 試合のあとの値は、今までどおり `view`（その `spin` のあとの state。期の終わりのまとめ〔昇格・ランカー入り・挑戦の声・怪我で順位が下がる、など〕も入った値）。`fightResult.record`（試合の直後の通算戦績）とは別の項目で、どちらも変えない
- 指紋（`tests/helpers/fingerprint.js`）は取り直さず、イベントの写しから `beforeFight` を除いてから測る（T-222・T-227 と同じ）
- 練習の画面の帯（スピンのあとの止まったリールの時点で試合のあとの値を出している）にも使えるように、試合の画面の帯では使わない項目（`streak`・`titleLabel`・`defenses`・`nextGoal`）も入れた。練習の画面を直すかは PO の判断（`docs/backlog.md` M4 の「PO の判断が要ること（M4。D-110 の組み直しで出たもの）」の10）→ **PO の返事 D-111 (2)：直す**。M4 の T-423 で、練習の止まったリールの帯の試合に関わる項目を `beforeFight` で描いた（9節「演出（M4）」の練習の帯の行。エンジンの足しはない。D-115）

### M5 で足したもの（E36〜E40。T-512 で実装した〔39be42d。M6 の回3 で見出しを直した。細部は下の「T-512 で決まった細部」〕。T-513・T-514・T-515 が画面で使う。D-138・D-139）

ユーザーの意見（D-138）：「何をしているかわからないから、まだ進まないのか」「山谷感がない」。画面にいまの目標とそこまでの距離、次の試合に懸かるもの、危ない状態、前の期に起きたことを出し続ける。どれも**いま起きていること（今の規則と state）を見せるだけ**で、規則は変えない。画面が条件・確率・合計を計算し直すと画面がルールを持つことになる（K5）ので、エンジンが値と言葉を出す。

足すだけ。**乱数を引かない**（`state.rng` から引かない。view を何回呼んでも乱数の位置は同じ）。**state に項目を足さない**（`state.history`・`state.career`・`state.prevAbilities`・`state.peakTotal` などの今ある値から作る。足さないと作れないものがあれば、T-512 は作らずに報告し、PM がこの約束を直す）。乱数の進み方・イベントの並び・ほかの項目・操作は変えない。保存の記録（8節・E27）には入れない。

**U9**（企画書17節）：距離は、勝ち数・KO 勝ち数・順位・期の数・確率の目安（挑戦の声。`progress.chance` と同じもの）で出す。**評価の点数と基準（`adviceEvaluationBase`・`rankedEntry.evaluation`・`classes[].promote.evaluation`）は、どの項目にも入れない**（評価を条件に使う所は、真偽か `more` だけ）。この読み方は PO の判断（`docs/backlog.md` M5 の「PO の判断が要ること（M5。D-138）」の1）。

**言葉**：新しい言葉は `config.outlook` に置く（下の各表の「言葉」。PM が決めた。暫定。PO が変えてよい）。級・王座・試合の結果・重さの言い方は今の config の `label` から引き、2か所に書かない。項目の `label`（数を入れた出来上がりの文）はエンジンが作る。距離の数（`steps` の `left` など）は数のまま出し、つなぎの字（「あと」など）と単位の付け方は画面が持ってよい（M4 の D-100 (8) と同じ扱い。単位の言葉は `config.outlook.stepUnits`）。

| # | 足すもの | 中身 | 画面の切り替え |
| --- | --- | --- | --- |
| E36 | `view.goal` | いまの目標とそこまでの距離。`view.career` があるとき（局面 `result` では `null`）。`{ key, label, steps, more, termsLeft, chance, nextChoiceIn, honorable, deadline, ladder }`。**`key`**：`'proTest'`（高校）・`'promote'`（C級・B級）・`'ranked'`（A級でランカーでない）・`'challengeZone'`（ランカーで順位が `ranking.challengeFrom` より下）・`'challenge'`（挑戦圏で、挑戦の声を待つ）・`'titleFight'`（王座戦が決まっている。`career.nextFight`）・`'moveUp'`（王者で上の王座がある）・`'defend'`（いちばん上の王座の王者）。**`label`**：目標の言い方（言葉：proTest「プロテスト」、promote「{級の label}に昇格」、ranked「国内ランカー入り」、challengeZone「挑戦圏（{challengeFrom}位以内）」、challenge「王座挑戦の声」、titleFight「{王座の label}を獲る」、moveUp「{上の王座の label}へ」、defend「防衛を重ねる」）。**`steps`**：数えられる距離の並び `[{ kind, have, need, left }]`。並んだときは**どれか1つ**を満たせば届く。`kind` は `'wins'`（その級での勝ち。`career.classWins`）・`'koWins'`（その級での KO・TKO 勝ち。`classKoWins`）・`'noLoss'`（ランカー入りの「直近N戦に負けがない」の、いま続いている数）・`'rank'`（いまの順位 `have`、`need` は `challengeFrom`）。`left` は届くまでの数（`wins`・`koWins`・`noLoss` は `need − have`、`rank` は `have − need`）で、いつも1以上（届いていれば期の終わりの判定で次の段に進んでいる）。ない目標は `[]`。**`more`**：数で出していない条件（評価）でも届く・評価も要るときに `true`（B級の昇格、ランカー入り）。**`termsLeft`**：`proTest` のとき、プロテストまでの期の数（いまの期を含む。高1春で6）。ほかは `null`。**`chance`**：`challenge` のとき、期の終わりに挑戦の声がかかる確率の目安（`progress.chance` と同じ値）。ほかは `null`。**`nextChoiceIn`**：王者のとき、次に `titleChoice` が出るまでの期の数の目安（`titleTerms` が `config.career.titleChoiceEvery` の倍数になるまで。勇退の条件を新しく満たす期などで早まる）。ほかは `null`。**`honorable`**：王者のとき `{ met, defensesLeft, yearsLeft }`（勇退の条件〔`config.career.honorableRetire`〕を満たしているか、防衛であと何回、年齢であと何年。満たしていれば両方0）。ほかは `null`。**`deadline`**：王座のないプロのとき、勧告の条件「王座のないまま N 歳」（`advice.conditions` の `oldNoTitle` の `age` ＋ モードの `adviceAgeOffset`）までの `{ age, termsLeft }`（`termsLeft` は、その条件に当たる期の終わりまでの期の数。0 はもう当たっている）。高校では `null`。王座を獲ったことのある選手でも、いま王座がなければ出す。王者は `null`。**`ladder`**：道のり `[{ key, label, state }]`。`key` は `'highschool'`・`'c'`・`'b'`・`'a'`・`'ranked'`・`'challenge'`・`'domestic'`・`'pacific'`・`'world'`（この順）、`label` は短い言い方（言葉：高校・C級・B級・A級・ランカー・挑戦圏・国内王座・環太平洋・世界。級と王座は今の `label` から作ってもよい）、`state` は `'done'`（もう通った段。王座は `bestTitle` まで）・`'now'`（いまの段）・`'next'`（次の段）・`'later'` | T-513：練習の帯の「次の目標」の行（距離）と、高さ 640 以上の道のり。T-514：試合の決着のあと・昇格の画面の目標の1行。T-515：知らせの画面の目標の1行（高さ 700 以上） |
| E37 | `view.nextFight` | 次の `spin` でする試合。**局面 `term` のときだけ**（ほかは `null`）。試合がないと前もって決まっている期（`view.condition.noFight` が `null` でない）も `null`。`{ kind, label, rounds, titleAtStake, stakes, big }`：`kind`・`label`・`rounds`・`titleAtStake` は、その `spin` の `fightStarted` と同じ作り（`Dopa.career.fightKindFor`。アマは `kind: 'amateur'`・大会名・`rounds: null`）。**`stakes`**：その試合に懸かるもの `[{ key, label, … }]`（この順に並べる）：`'title'`（王座戦。`{ title }`。言葉「勝てば王者」）、`'defense'`（防衛戦。`{ defenses }` は勝つか引き分けたときの通算の防衛の回数。言葉「勝てば{N}度目の防衛」）、`'promote'`（`{ to, koOnly }`。この試合に勝てば〔`koOnly` なら KO・TKO で勝てば〕期の終わりに `to` の級に昇格する。言葉「勝てば{級}に昇格」「KOで勝てば{級}に昇格」）、`'ranked'`（勝てば期の終わりにランカー入りする。言葉「勝てばランカー入り」）、`'challengeZone'`（`{ koOnly }`。勝てば順位が挑戦圏に入る見込み。言葉「勝てば挑戦圏」「KOで勝てば挑戦圏」）、`'adviceRisk'`（`{ reasons }`。負けると〔勝てないと〕期の終わりに勧告の条件 `losingStreak`・`noWin` に当たるおそれ。言葉「負けると引退勧告のおそれ」）。**`promote`・`ranked` は、勝てば必ず（ドクターストップの期を除く）そうなるときだけ立てる**（届くかが評価や劣化に左右されるなら立てない）。`title`・`defense`・`challengeZone`・`adviceRisk` は今の値からの見込み。アマの大会は `[]`。**`big`**：`stakes` に `config.outlook.bigStakes`（`['title', 'promote', 'ranked']`）のどれかがある | T-513：スピンの前の「次の試合」と大一番の予告 **M6 で変えた（実装済み。2026-12-23）**：`opponent`・`card` を足す。序列が埋もれで試合なしと決まった期は `null`（7節「M6-6」・E43） |
| E38 | プロの試合の `fightStarted` に `stakes`・`big` | その試合を始める時の `stakes`・`big`（E37 と同じ作り。その `spin` の直前の `view.nextFight` の `stakes`・`big` と同じ）。いちばん後ろに足す（既存の項目と並びは変えない）。**アマの大会の `fightStarted` には入れない**。`state.history.fights` と保存の記録には足さない。大一番に負けたときの言葉（「{懸かったもの}ならず」：title「王座ならず」、promote「昇格ならず」、ranked「ランカー入りならず」）は `config.outlook.missed` | T-514：見出しの下の懸かるもの、大一番の予告の段 `stakes`、勝ち負けで分けた結果 |
| E39 | `view.danger` | ピンチ。`view.career` があるとき（局面 `result` では `null`）。`{ level, items }`。`items` は `[{ key, level, label, … }]`（`level` は `'warn'`・`'pinch'`。`pinch` を先に、同じ `level` は下の順）。`level` は `items` のいちばん重いもの（なければ `'none'`）。`key`：`'adviceOnLoss'`（pinch。王座のないプロで、次の試合に負けると〔勝てないと〕期の終わりに勧告の条件 `losingStreak` か `noWin` に当たる。`{ reasons }`。条件1の評価は真偽にだけ使う。言葉「次に負けると引退勧告のおそれ」）、`'deadline'`（E36 の `deadline`。`termsLeft` が `config.outlook.deadlineWarnTerms`〔4〕以下で warn、1以下で pinch。`{ age, termsLeft }`。言葉「王座のないまま{age}歳になると引退勧告 あと{N}期」、0 は「毎期、引退勧告が来る」）、`'refusals'`（勧告を断ったことがある。`{ refusals, left }`。`left` が1で pinch、ほかは warn。言葉「勧告をあと{N}回断るとジムを離れる」）、`'hopeless'`（warn。王座のないプロで、期の終わりの見込みが `hopelessRate` 未満の期が続いている〔`career.lowHopeTerms` が1以上〕。言葉「挑戦の見込みが細い」）、`'declining'`（warn。総合がピークから `config.outlook.declineWarn` 以上下がった。`{ drop, limit }`〔`limit` は勧告の条件4の `dropFromPeak`〕。言葉「ピークから総合が{N}下がった」）、`'defenseHard'`（warn。王者で、次の防衛戦の勝率の目安〔技を足す前の勝率（`Dopa.outlook.fightDiff`・`winChance`）。M6 の回10c で E1 の `chance` に技の数×`oddsPerSkill` が入ったので「E1 の `defend` の `chance` と同じ作り」から書き直した。D-150・D-151 (1)。回45〕が `config.outlook.defenseHardRate`〔0.5〕未満。`{ chance }`。言葉「防衛が苦しくなってきた」）、`'injuryRisk'`（warn。怪我をしやすい状態：今の怪我の確率の式〔`Dopa.injury.chance`。練習と試合。試合の結果の倍率は入れない〕の値が `config.outlook.injuryRiskAt` 以上。確率の数・重さの言い方・部位・傷病名は入れない。しきい値は T-512 が分布を測って、期のおよそ上位2割で立つ値にする。言葉「怪我をしやすい状態」）。ピンチの札の言葉「ピンチ」 | T-513：練習の帯の赤（pinch）といちばん重い1行。T-514：試合の「負けられない一戦」（E38 の `adviceRisk`）。T-515：勧告・王者の選択の強調 **M6 で変えた（実装済み。2026-12-23）**：`hopeless`・`injuryRisk`・`declining` の出し方（7節「M6-8」の「警告の出し方を変える」） |
| E40 | `view.recap` | 前の期のまとめ。**局面 `term` で、前の期があるときだけ**（1期目とほかの局面は `null`）。`{ term, termLabel, total, top, fight, rank, events }`：`term`・`termLabel` はまとめる期（いまの期の1つ前。`termLabel` は E28 と同じ作り）。`total` は `{ before, after, delta }`（その期の初めと終わりの総合。画面の総合と同じ切り捨て。`delta` は `after − before`）。`top` はその期にいちばん伸びた能力2つまで `[{ key, label, delta }]`（`delta` が正のものだけ。`view.abilities` の `delta` と同じ値）。`fight` はその期の試合（`state.history.fights` のその期の行。`{ kind, label, result, resultLabel, outcome }`。`outcome` は `config.fight.results`〔アマは `config.amateur.stages`〕の行の `outcome`）か、試合がなければ `null`。`rank` は、その期の初めと終わりの少なくとも一方でランカーなら `{ before, after }`（`career.rankHistory` から。圏外は0）、どちらも圏外なら `null`。`events` はその期に起きたことの札 `[{ key, label }]`（state から分かるものだけ：`'promoted'`〔級が上がった〕・`'ranked'`〔ランカー入り〕・`'challenge'`〔挑戦の声〕・`'titleWon'`・`'titleDefended'`・`'titleLost'`・`'injury'`〔重さの言い方だけ〕など。どれを入れたかは T-512 が報告する。言葉は今の config の言葉か `config.outlook.recapEvents`）。まとめの見出しの言葉「{期の呼び方}のまとめ」 | T-513：スピンの前の「前の期のまとめ」 |

- 指紋（`tests/helpers/fingerprint.js`）は取り直さず、`toBeforeT512*` で view の4項目と `fightStarted` の2項目を除いてから測る（T-222・T-421 と同じ）
- 正しさの確かめ（T-512 のテスト）：`nextFight` と次の `fightStarted` が合う、`promote`・`ranked` が立った試合に勝てば必ずそうなる（ドクターストップを除く）、`steps` が state と config に合う、`deadline` の `termsLeft` が0の期の終わりに（挑戦の声がかからなければ）勧告が出る、`recap` が `history` と合う、view を呼んでも乱数の位置が変わらない（`docs/backlog.md` M5 の T-512 の完了条件）
- 画面が新しくキーで引く言葉が要ると分かったら、画面の担当が「エンジンに足してほしいもの」として報告し、PM がここに足して dev-engine のタスクにする（D-059）

#### T-512 で決まった細部（M6 の回3 で PM が書いた。T-512 の報告〔2026-12-20〕で dev-engine が決めた所。宿題の「PM（M5 の回32）」の (a)〜(h)。D-145）

- (a) E37：アマの大会の `view.nextFight` は `rounds: null`（大会の `fightStarted` は `rounds` に大会のラウンド数を持つ。E37 の「`fightStarted` と同じ作り」の例外）
- (b) E40：`recap` に `label`（まとめの見出しの出来上がりの文。言葉は `config.outlook.recapTitle`「{期の呼び方}のまとめ」）がある
- (c) E39 `refusals`：王座を持っている間は出さない（王者は断ってもジムを離れない）。`left` は最小1（王者のあいだに断った分で `maxRefusals` に届いていても、次に断ればジムを離れるので1）
- (d) E36 `deadline.termsLeft`：いまの期を含めて数える。0 は「この期の終わりから勧告の条件に当たる」
- (e) E36 `nextChoiceIn`：防衛の回数が今のままとしてなぞった目安。実際に `titleChoice` が出るのは、この期の数より遅くならない（勇退の条件を新しく満たす期などで早まることがある）
- (f) E36 `key: 'ranked'`：直近 N 戦に負けがなければ `steps` は `[]` で `more` は `true`（数で見せる条件は満たしていて、残りは評価だけ。U9）
- (g) E40 `recap.events`：入れるのは `promoted`・`ranked`・`challenge`・`titleWon`・`titleDefended`・`titleLost`・`injury`・`zone`・`declined`（この順）。入れないもの：試合のない期にかかった挑戦の声（state から見分けられない）、高校からプロに入ったこと（昇格に数えない）、王座のある期のランカー入り。同じ期に怪我が2つあれば `injury` が2つ入る（M5 の回16 の qa の所見のとおり）。`declined` は劣化の年齢の期に毎期入る（**M6 で、実際に下がった期だけに変える**。M6-8）
- (h) 内部の口 `Dopa.outlook`（`src/engine/outlook.js`）：E36〜E40 と、E1 の勝率の目安の作り（`fightDiff`・`winChance`）を持つ。2節の表にない（エンジンの内部）。画面は呼ばない（K5。`tests/static/ui-engine-use.test.js`）
- 埋もれ：序列が「埋もれ」の期は、`view.nextFight` が `null` でなくても試合がないことがある（スピンのときに25%で決まる。印は足さない）。**M6 の T-604b で、前の期の終わりに決まる形に変える**（M6-6）

### M6 で変えたもの（M6-1〜M6-10。E41〜E47。**実装済み。2026-12-23 に M6 が完了〔D-163〕**。M6 の回3 で PM が書き、2026-12-23 に宿題の一部を書き足した。D-142・D-144・D-145・D-164）

M6「試合と育成の作り直し」で変えた約束と足した約束（実装済み。この節が、ほかの節の古い書きぶりより優先する）。実装のタスクは各項目の見出しに書いた（`docs/backlog.md` M6 の完了条件）。数はすべて `src/engine/config.js`、言葉も config（D-059）。下の config の鍵の名前は始めの形で、実装の担当が変えるときは報告し、PM がここを直す（意味を変えるときは PM の承認）。画面は確率・勝率・下馬評・合計を計算し直さない（K5）。

共通の決まり：

- **本の乱数（`state.rng`）から引く数を config の値によらない形にする**：試合と相手は1試合に種1つ（そこから作る子の乱数）、天井と必殺技の抽選はシードから作る別の流れ（`state` に乱数の位置を足さない）
- 足す項目は、イベントと view の**いちばん後ろ**に足す（既存の項目の並びは変えない）
- view を何回呼んでも乱数の位置は変わらない（E36〜E40 と同じ）

#### M6-1 モードを2つに（3節・5節・7節・8節・9.5節。T-603。画面は T-612・T-613。D-144 (8)）

- `config.modes` は `normal`（`label`「通常」）と `veryEasy`（`label`「接待」）の2つ。接待の中身は今の超接待を引き継ぐ。モードごとの `abilityCap` は消す（全体の `config.abilityCap` 100 は残す。能力の上限は素質の天井〔M6-2〕）
- `config.legacyModes`：`[{ key: 'easy', label: '旧接待', replacedBy: 'veryEasy' }]`。選べない。モードの値（成長・相手など）は持たない
- `Dopa.engine.create({ mode })` と操作 `chooseMode` に `'easy'` を渡すと、`'veryEasy'` として扱う（`state.mode` は `'veryEasy'`。読み替えは1か所で、`legacyModes` の `replacedBy` を引く）。新しいゲームの `state.mode` が `'easy'` になることはない
- `view.modeLabel` は「通常」「接待」。局面 `mode` の `view.choices` は `[{ key, label, note }]` の2つ（`abilityCap` はなくなる）
- 名前を引く口（足す）：`Dopa.save.modeLabel(key) -> string`。`config.modes` → `config.legacyModes` の順に `label` を引き、どちらにもなければ空文字。画面（名鑑・結果カード）が呼んでよい口（`Dopa.save.bestTitleLabel` と同じ扱い）。古い `easy` の記録は「旧接待」
- 保存の記録の形は変えない（`mode` はそのまま。古い `easy` の記録も読める。`senior.evaluationScore` の `record.mode === 'normal'` の扱いも変えない）
- 画面の「前回と同じ設定で」：`Dopa.ui.storage.cleanLast` は、`mode` のキーの検査の**前に** `legacyModes` の `replacedBy` で読み替える（`easy` が残っていれば接待で始める。T-612）。画面は `Dopa.util.resolveMode` などエンジンの内部を呼べない（K5）ので、**`cleanLast` は `config.legacyModes` を自分で引く**（読み替えの決まりは config の `replacedBy` の1か所。画面から呼べる口はエンジンに足さない。PM が決めた。D-164）
- `Dopa.sim`：`options.mode` の `'easy'` も読み替える。`?sim` の `rowsByMode` は `{ normal, veryEasy }`

#### M6-2 素質の天井（4節・6節・7節。T-603。画面は T-609・T-612。D-144 (2)(3)）

- `state.boxer.ceilings`：7能力の素の天井 `{ power, speed, technique, defense, stamina, toughness, recovery }`（整数。帯の抽選＋成長型・天才型・モードの補正。〇〇の才の +5 は入れない。上限 `config.abilityCap`、初期の能力を下回らない）。選手作成の最後に別の流れで引く。**作成の結果（体格・初期能力・成長型・天才型・特殊能力・id）とジムの候補は、同じシードで今と同じ**
- 判定と画面に使う天井＝素の天井＋持っている〇〇の才の +5（上限100）
- `config.ceilings`（始めの形）：`bands`（`strong`・`normal`・`weakish`・`weak` の帯 `[下, 上]`）、`rates`（帯ごとの伸びの倍率）、`byStyle`（スタイルごとに7能力の帯）、`growthType`（早熟・晩成の補正）、`talent`（+5）、`overflowRate`（0.5）、`floors`（役のキー → 最低の伸び。特大1・超特大2・ドパ級3）、`salt`。天才型の補正とモードの補正は `config.modes[]`（`ceilingGenius`・`ceilingOffset`）
- `view.abilities[]` に足す：`ceiling`（判定に使う天井。**画面は数を出さない**）、`ceilingRank`（天井のランクの字。「伸びしろ」。`config.ranks` の行は `rank` の字を持ち、`label` はない。字の引き方は下の「`ceilingRank` の段」。回45 で書き直した）、`atCeiling`（値が天井以上）、`band`（帯のキー）。局面 `created` から入る
- `reelStopped` に足す：`atCeiling`（スピンの前の値が天井以上で、伸びが0。画面は「MAX」）、`overflow`（`{ to, amount }` か `null`。あふれの行き先の能力と量〔回した先の80以上の半減をかけたあと〕）、`floored`（特大以上の下限が効いたか）。`growth` はそのリールの能力の伸び（天井で止めたあと）、`after` はあふれを含まない。**あふれは7本のリールのあとに足す**ので、`to` の能力のリールの `after` にも入らない。`view.abilities[].delta` はあふれ込み
- 試合の伸びが天井の能力に当たった分は捨てる（`fightResult.growth` は天井で止めたあと）
- 80以上の半減（`halved`）は今のまま。特殊能力 `noCeiling`（M6 の回17b で名前を「伸びしろ無限」から「**高みへの伸び**」に替えた。キーと効きは同じ。D-156 (2)・D-158 (2)）は半減しないが天井で止まる
- 保存の記録に天井は足さない（結果カードにも出さない。D-157 (1)）
- **`ceilingRank` の段**（M6 の回17b。D-156 (1)・D-158 (1)）：判定に使う天井を切り捨てた値が80以上なら `config.ceilings.rankSteps`（SS 95以上・S+ 88〜94・S 80〜87）の字、80未満なら `config.ranks` の字（能力のランクと同じ表）。字の一覧と強さの順は `rankSteps` → `ranks` の順。`view.abilities[].rank`（今の能力のランク G〜S）は変えない。引く口はエンジンの内部の `Dopa.util.ceilingRankOf(value)`（画面は呼ばない。view の字を描く）
- **画面の言葉の鍵**（M6 の回17b。D-153・D-157 (3)。画面は config から引く。D-059）：`config.ceilings` の `label`（「伸びしろ」）・`maxLabel`（「MAX」）・`overflowLabel`（「あふれ」）・`bandLabels`（素質の帯：`strong` 得意・`normal` 標準・`weakish` 苦手寄り・`weak` 苦手。D-158 (3)）、`config.skillLabels`（`label` 必殺技・`lineLabel` 系統・`learnedSuffix` を覚えた）、`config.fight.bout` の `gaugeLabels`（体力・スタミナ・メンタル）・`markLabels`（取った・取られた・五分）・`happeningLabels`（`down`・`gassed` の `own`・`opponent` ごとの言い方。`skill` は技の名前を出すので持たない）、`config.fight.cardLabels`（戦力・下馬評・解説・VS と棒の攻・守・体）、`config.career` の `comebackLabel`（再起戦）・`noFightNextLabels`（`none` 試合なし・`buried` 序列が埋もれ）、`config.outlook.stripLabels`（`stage` ランキング・`boost` 練習の伸び）。見出し・ボタン・説明文などの画面の言葉は画面に置いたまま（D-157 (3)）

#### M6-3 先輩の上限を消す（7節 E3。T-603。画面は T-612。D-142 (4)）

- `config.seniors.totalCap`・`fightPowerCap` を鍵ごと消す。E3 の `seniorBonus` は「相性をかけた合計そのまま」（上限で頭を打たない）。試合力の上がりは `seniorBonus × 100 × config.seniors.fightPowerPerPercent`（上限なし）。連れていける人数（`config.seniors.max` 3）は今のまま

#### M6-4 怪我の `note` と `config.injury.labels` を消す（6節・7節 E18。T-603。D-133 (3)・D-135 (3)・D-143）

- 6節の「T-509 で消す」を **T-603 で消す**に改める（T-509 は M6 に吸収）。`config.injury.labels` と、イベント `injury` と `view.current`（局面 `injury`）の `note` を鍵ごと消す。消したあとのイベント `injury` の鍵は、並びの順に `type`・`severity`・`label`・`at`・`effect`。`toBeforeT509*` は作らない（指紋は T-603 の段の1つめで取り直す）

#### M6-5 試合をラウンドで回す（6節 `fightStarted`・`fightRound`・`fightResult`。T-604a。画面は T-610。D-144 (1)）

```js
{ type: 'fightRound', round,
  own:      { punches, landed, down, hp, stamina, mental },
  opponent: { punches, landed, down, hp, stamina, mental },
  winner,       // 'own' | 'opponent' | 'even'（そのラウンドを取った側。五分は even）
  happenings }  // [{ key, side, skill? }]（そのラウンドに起きたこと）
```

- `punches`（手数）・`landed`（当てた数。`punches` 以下の整数）・`down`（そのラウンドにその側が奪われたダウンの数。0以上の整数）は、**名前も意味も今のまま**。「勝敗に効かない見せ方」から「**勝敗の元**」に変わる（`config.fight.roundShow` はなくなる）
- `hp`・`stamina`・`mental`：そのラウンドの終わりの両者の体力・スタミナ・メンタル（0〜100の整数）。KO・TKO の最後の行では、負けた側の `hp` は 0
- **ラウンドの印**：点 ＝（`own.landed` − `opponent.landed`）＋ `config.fight.bout.mark.downWeight` ×（`opponent.down` − `own.down`）。点の絶対値が `mark.evenMargin` 未満なら `winner` は `'even'`、正なら `'own'`、負なら `'opponent'`。**これだけで決まる**（ほかの値で決めない。テストで計算し直して100%一致）
- **決着**：ダウンから立てなければ KO（`koWin`・`koLoss`）。1試合のダウンが `config.fight.bout.down.tkoDowns`（3）に達するか、体力が0になったら TKO（`tkoWin`・`tkoLoss`。体力0はそのラウンドのダウン1つに数える）。KO・TKO の試合は、最後の `fightRound` に負けた側の `down` が1以上で、`fightResult.rounds` はその行の `round`。最後まで行けば判定：取ったラウンドの数（`winner` の数）→ 奪われたダウンの合計の少ない方 → `landed` の合計の差が `config.fight.bout.decision.landedMargin` 以上なら多い方 → 引き分け
- `happenings`：起きたことの並び。`key` は `'down'`（`side` がダウンを奪われた）、`'skill'`（`side` の必殺技が出た。`skill` に `config.skills` のキー。M6-7）、`'gassed'`（`side` のスタミナが `config.fight.bout.gassedBelow` 未満に初めて落ちた）。`side` は `'own'`・`'opponent'`。並びは config の順（始めは `down` → `skill` → `gassed`、同じ `key` は `own` が先）。**画面はラウンドの行に、起きたことを全部（両者のダウン・必殺技）出す。行に収まらないときは優先の順で**（PO の決定 D-160 (2)。始めの「先頭の1つ」を改めた。札は重ねない）。何もなければ `[]`
- **ダウンの順と決着の分け方**（実装〔`src/engine/bout.js`〕のとおり。M6 の回20 の qa の宿題。D-159 (1)）：ダウンの抽選 → 立てないかの抽選（KO の判定）→ 超タフネス（立って体力を戻す。**そのダウンで `tkoDowns` に届く3度目のダウンでは出さず、抽選もしない**）→ 体力0 の判定 → 不死鳥（KO・TKO で負けになる所で立ち上がる。**3度目のダウンでは出さず、抽選もしない**）→ 体力0 で、そのラウンドにまだダウンがなければダウン1つに数える → 決着：立てなければ **KO**（3度目のダウンで立てないときも KO で、TKO ではない）、立ったが体力0 なら TKO、どちらでもなく1試合のダウンが `tkoDowns` に届けば TKO。両者が同じラウンドに倒れたら、体力の少ない方の負け（同じなら自分の負け）
- `fightStarted`（プロ）のいちばん後ろに `gauges`：`{ own: { hp, stamina, mental }, opponent: { hp, stamina, mental } }`（始まりの値。上り調子などで `mental` が変わる）
- `fightResult` の `result`（`config.fight.results` のキー）・`rounds`・`record` などは今のまま。勝ち負けは上の決まりから決まる
- 1試合で本の乱数から引くのは種の1回だけ（相手の能力と試合の中身は子の乱数）。T-604b から、その種は前の期の終わりに引く（M6-6）
- 相手の能力：試合力とスタイルから作る形（`config.fight.bout.opponentShape`）。100を超えてよい（対戦カードの棒は100で切る。E43）
- 強さの釣り合い：試合力の差ごとの勝率が `logistic(差, config.fight.logisticScale)` から各点±5ポイント以内（T-604a の較正のテスト）
- **アマの大会は今のまま**（`fightRound` を出さない。`fightStarted` の `gauges` もない）

#### M6-6 相手を前に決める・埋もれ・再起戦・試合の種類ごとの補正（4節・7節 E1・E4・E37。T-604b。画面は T-611。D-144 (4)(5)(7)(12)）

- `state.nextBout`（足す。**画面は読まない**。view を通す）：`{ key, seed, buried, opponent }`。`opponent` は `{ name, style, power, abilities }`（`power` はゆらぎ込みの試合力）か、アマの大会・試合なしなら `null`。`engine.apply` の最後で、局面が `term` になり、相手を決める材料（試合の種類・階級・挑む王座・防衛回数・順位・ジム・序列・階級のずれ・モード。`key`）が前と違えば（初めてなら）本の乱数から種を1つ引いて作る。1期に1回。スピンの試合はこの相手と種で回す。期の終わりで消す
- `buried`：序列が「埋もれ」の期の試合なし（25%）を、ここで決める。立った期は、7節 E4 の `view.condition.noFight` が `'buried'`（**E4 の「埋もれは前もってわからず、ここには入れない」を改める**）、E37 の `view.nextFight` が `null`、スピンの `fightResult` は今と同じ `result: 'noFight'`・`reason: 'buried'`。予告が外れる期はない
- E37 `view.nextFight` に `opponent`：プロは `{ name, style, styleLabel }`、アマの大会は `null`。**次の `fightStarted` の `opponent` の `name`・`style` と同じ**。対戦カードの数は E43
- **再起戦**：`config.career.comebackWins`（始めの値1。0で切る）。王座戦（挑戦。防衛戦でない）に負けたら、`state.career.comebackLeft` にその数を入れ、プロの試合に勝つたびに1減らす。0になるまで挑戦の声の抽選をしない（`challengeOffered` は出ない。`progress.chance` は0）
- **試合の種類ごとのモードの補正**：`config.modes[].opponentOffset`（一律）を `opponentOffsetByKind`（`{ c4, b6, rankingBout, titleDomestic, titlePacific, titleWorld, defense }`。始めの値は接待 −4／−12／−6／−4／−4〔`c4`・`b6` はなし〕、通常は全部0）に替えた。**M6 の回10b（D-149）で C級の4回戦 `c4`・B級の6回戦 `b6` の鍵を足した**：接待の値は今 `c4` −6・`b6` −3・`rankingBout` 0・`titleDomestic` −11・`titlePacific` −6・`titleWorld` −3.25（M7 の T-721 で −2.5 から。D-198 (3)）・`defense` 0（通常は全部0。正は `src/engine/config.js`。鍵がない種類は0）。引く口 `Dopa.fight.modeOffset(mode, kindKey)`。本番の試合・挑戦の声の見込み（`Dopa.career.titleHopeChance`）・E1 の勝率の目安・下馬評（E43〜E46）が同じ口を使う
- 相手の試合力の基準（始めの値）：環太平洋王座戦 85・世界王座戦 95（`config.fight.kinds`）、階級の壁は縮めた値（`config.weightClasses` の `pacificWall`・`worldWall`）。最後の値は T-607

#### M6-7 必殺技（6節・7節・8節。T-605〔発動の作りは T-604a〕。画面は T-609・T-610・T-613。D-144 (6)）

- `config.skills`：11の技 `[{ key, label, line, note, upgradeOf, learn, …発動の条件と効き方, uses }]`。`line` は `'attack'`・`'guard'`・`'mental'`（系統。言い方は `config.skillLines`：攻撃・守り・メンタル）。`note` は説明（内部の点数の言葉を使わない。D-068）。`upgradeOf` は「超」の元の技のキー。`config.skillLearn`：系統の基本の率、帯の係数、能力の項の形、連勝の数など
- `state.boxer.skills`：持っている技のキーの配列（覚えた順。系統ごとに1つ、3つまで。「超」に上がると元のキーを置き換える）。古い state・記録にはないので、ないときは `[]` と読む
- イベント `skillGained`（足す）：`{ skill, label, line, lineLabel, from }`（`from` は「超」に上がったときの元の技のキー、新しく覚えたときは `null`）。プロの期の終わりに、空いている系統ごとに1回の抽選（別の流れ）で当たったとき。メンタルの系統は、その期に出来事（連勝が `skillLearn` の数に達した・KO 負けの次の試合に勝った・勧告を断った）があったときだけ抽選する。期の終わりのイベントの中の位置は、劣化（`declined`）のあと、節目の進み（`promoted`・`challengeOffered`・`titleChoice`・`adviceOffered`・`rankAnnounced` など）の前。くわしくは下の「M6 の細部（回45）」の M6-7（T-605 の報告。回45 で書き直した）
- `view.skills`（足す）：`[{ key, label, line, lineLabel, note }]`（覚えた順）
- `view.result.skills`（足す）：`[{ key, label, line }]`。保存の記録（8節）に `skills`（キーの配列）を足す。古い記録は `[]` と読む。**名鑑（画面）は `Dopa.skill` を呼べない（K5）ので、`config.skills` で同じ読み方をする**（記録の `skills` が配列でなければ `[]`、`config.skills` にないキーは出さない。T-613 の報告。宿題で直した）
- 試合：持っている技は M6-5 のラウンドの計算の中で発動し、`fightRound.happenings` に `{ key: 'skill', side: 'own', skill }` が入る。1つの技は1試合に `uses` 回まで。**相手は必殺技を持たない**（M6）

#### M6-8 対戦カード・下馬評・解説・警告（6節・7節 E1・E2・E36・E39。T-606。画面は T-609〜T-611。D-144 (7)(11)）

どれも足すだけで、**乱数を引かず、state を変えない**。

**下馬評**（`odds`）の形と作り方（E43〜E46 で同じ）：

```js
odds: { chance, tenths, text, key, label }
```

- `chance`：勝率の目安（0〜1、小数3桁。引き分けは数えない）＝ `logistic(自分の試合力 ＋ 技の数 × config.fight.oddsPerSkill − 相手の試合力, config.fight.logisticScale)`（技の分は M6 の回10b・回10c で足した。D-149 (2)・D-150・D-151 (1)。**対戦カードの戦力の数 `power` には足さない**。E1・E46 の下馬評も同じ作り。警告〔`defenseHard`・`hopeless`〕と挑戦の声の見込み〔`Dopa.career.titleHopeChance`〕は技を足さない勝率のまま。回45 で書き直した）
- `tenths`：`chance × 10` を四捨五入した整数（0〜10）
- `text`：`tenths` が 0 なら「1割未満」、10 なら「9割超」、ほかは「7:3」の形（自分:相手）。言葉は `config.fight.oddsText`
- `key`・`label`：`config.fight.strengthBands` の行（キーは今の5つ `clear`・`favored`・`even`・`tough`・`wall` のまま。**言葉と切れ目を替える**：`fromTenths` 9 以上＝圧倒的に有利、7＝有利、4＝互角、2＝不利、0＝圧倒的に不利。`tenths` に上から当てる）。画面はキーで色を分ける
- `fightStarted.opponent.strength` は、その試合の `card.odds.label`（**意味が変わる**：試合力の差の帯から、下馬評の帯へ）

| # | 足すもの | 中身 | 画面 |
| --- | --- | --- | --- |
| E41 | `view.abilities[]` の天井（**T-717〔M7 の回17b〕で外す**。代わりは E48 の `potential`） | M6-2 | T-609・T-612 |
| E42 | `view.skills`・`view.result.skills` | M6-7 | T-609・T-613 |
| E43 | `view.nextFight` の `opponent`・`card` | `opponent` は M6-6。`card`（プロだけ。アマの大会は `null`）：`{ own: { power, bars }, opponent: { power, bars }, odds, commentary }`。`power` は試合力の整数（四捨五入）。自分は今の能力（ゾーンなし。相手のスタイルの相性は入れる）、相手は `state.nextBout.opponent.power`。`bars` は `{ attack, defense, body }`（攻＝パンチ力・スピード、守＝テクニック・ディフェンス、体＝スタミナ・タフネスの平均。整数、100で切る）。`commentary` は `{ key, text }`（解説の一言。`config.commentary` の文の表から規則で選ぶ。材料はスタイルの相性・いちばん差のある棒・ラウンド数とスタミナ・E37 の `stakes`・下馬評・自分の必殺技）。**`card.opponent` の `power`・`bars` は、次の `fightStarted.card.opponent` と同じ** | T-611（練習の「次の試合」） |
| E44 | `fightStarted.card`（プロだけ。いちばん後ろ） | E43 と同じ形で、自分は**練習のあと・ゾーン込み**の試合力（この試合を回す値）。`before` を足す：そのスピンの直前の `view.nextFight.card.odds`（練習の前の下馬評。画面が「4:6 → 6:4」と動きを見せる）。伸びの期待値の式は入れない | T-610 |
| E45 | `fightResult.comment`（プロだけ。いちばん後ろ） | 決着のあとの一言 `{ key, text }` か `null`。キー：`'upset'`（下馬評の `tenths` 3以下で勝った、7以上で負けた）、`'skill'`（決着のラウンドに自分の必殺技）、`'koRound'`（KO・TKO のラウンド）、`'close'`（判定で取ったラウンドの差が1以下）。当てる順と文は `config.commentary` | T-610 |
| E46 | 王者の選択・勧告・挑戦の声の見込みの言い方 | E1 の `defend`・`moveUp` に `odds`（相手は未定なので相性なし。`chance` は `odds.chance` と同じ値、`strength` は `odds.label`）。**E1 の `strength` の意味が変わる**（下馬評の帯へ）。E2 の `current`（局面 `advice`）に `chanceText`（`current.chance` の1割刻みの言い方：「1割未満」「3割」「9割超」。言葉は `config.fight.oddsText`）。局面 `promote` の挑戦の声の `current` に `odds`（その王座戦の基準の相手〔ゆらぎなし・相性なし〕との下馬評。名前は入れない。相手は前の期の終わりに決まるので、この時はまだない） | T-611 |
| E47 | 帯の札・目標 | `view.career.badge`：王者は `{ key: 'champion', label: '王者' }`、ランカーは `{ key: 'ranked', label: 'ランカー' }`、ほかは `null`（`classLabel` は変えない。言葉は `config.outlook`）。E36 `view.goal` に `exempt`（`key` が `'proTest'` で、アマの実績でプロテストが免除になる `career.license` を持っているとき `true`。`label` は `config.outlook` の免除の言い方）と `comeback`（再起戦のあいだ `{ left }`、ほかは `null`） | T-609・T-611 |

**警告の出し方を変える**（E39 `view.danger`。意味を変える。D-144 (11)）：

- `hopeless`：王座戦が決まっている期（`career.nextFight`）、連勝が `config.outlook.hopelessQuietStreak`（2）以上の期、プロの最初の `hopelessQuietProTerms`（4）期（いまの期を含めて数える）には出さない。それ以外で、見込みが `hopelessRate` 未満の期が `hopelessWarnTerms` 期続いたとき（`career.lowHopeTerms` がその数以上）だけ出す（始めは2期。M6 の T-607 で3期にした。値は config が正。回45 で書き直した）
- `injuryRisk`：しきい値をモード別に（`config.outlook.injuryRiskAtByMode`。各モードで出る期が15%以下になる値を T-606 が測って決める）
- `declining`：その期に劣化で能力が実際に下がったときだけ（E40 の recap の `declined` も同じ）
- 目安：練習の帯に注意かピンチが出る期が25%以下（不変条件 I21）

#### M6-9 `Dopa.sim`（9.5節。T-603〜T-607）

- `options.mode` は `'normal'`・`'veryEasy'`（`'easy'` は読み替え）。`rowsByMode` は `{ normal, veryEasy }`
- 行（`playOne` の戻り）に足したもの（不変条件 I10・I18〜I23 の測りに使う。どれもいちばん後ろに、この順。回45 で書き直した）：
    - T-603：`style`、`peakAbilities`（キャリアの中の能力ごとの最高。画面と同じ切り捨て）、`finalAbilities`（引退時の能力。切り捨て）、`peakPower`（山の能力とスタイルの重みだけの12回戦の試合力。特殊能力・先輩・ゾーン・階級のずれなし。小数2桁）、`reels`・`zeroReels`・`atCeilingReels`・`hugeReels`・`hugeUnder1`（リールの数え）
    - T-604a：`results`（プロの試合の決着の数。`config.fight.results` のキーごと）
    - T-605：`skills`（引退時の必殺技のキー。覚えた順）、`proFights`（プロの試合の数）、`skillFights`（技を持って戦った試合の数）、`skillFightUses`（その試合で出た技の数）、`skillUsesByKey`（技ごとの出た数）
    - T-606：`odds`（プロの試合ごとの `[試合の種類, fightStarted の下馬評の tenths, chance, 'win' | 'loss' | 'draw']`）、`warnings`（`options.watch` が真のときだけ。局面 `term` の期の警告の数え `{ terms, proTerms, dangerTerms, proDangerTerms, pinchTerms, titleFightTerms, titleFightHopeless, byKey }`。ほかは `null`）
    - M7 の T-706：`titleCalls`（`{ terms, chance, hits, all }`。`terms` は声の抽選がある期〔スピンの前の `view.career.titleCall.inRange`〕の数、`chance` はその期の見込みの和、`hits` はそのうち声がかかった期の数、`all` は声がかかった期の全部〔その期の試合で3位以内に入った期も数える〕。参考の行だけで、合否にしない）
    - M7 の T-705：`potentialKnown`（引退のときに分かっていた能力の数。0〜7）、`potentialFirstSpin`（最初に分かったスピンの番号。1から。1つも分からなければ `null`）
- `Dopa.sim.stats` のいまの項目は変えない（`?sim` の画面が読む。M6 の数は `tools/sim.mjs` で見る。D-157 (2)）

#### M6-10 保存（8節。T-603・T-605）

- 保存の記録の形は変えない。足すのは `skills`（M6-7）だけ。天井は足さない
- `Dopa.save.modeLabel(key)`（M6-1）
- 古い記録（`mode: 'easy'`、`skills` のない記録）を読んでも、名鑑・先輩選択・`summary` が動く

#### M6 の細部（回45）（M5 の回45 で PM が書いた。宿題の「PM（M6 の回35）」の 2026-12-20〜21 の行〔T-603・T-604a・T-604b・T-605・T-606・D-149・回10b・回10c〕。実装〔HEAD 33813dd の `src/engine/`〕を node で読んで名前を合わせた）

上の M6-1〜M6-10 の書き足し。どれも実装済みで、足すだけか、済んだ形への書き直し（意味を変えたものは、各項目に書いた PO の決定のとおり）。数はすべて `src/engine/config.js` が正（下の値は 2026-12-24 の値）。`Dopa.util`・`Dopa.bout`・`Dopa.skill`・`Dopa.outlook`・`Dopa.fight` はエンジンの内部の口で、**画面は呼ばない**（K5。`tests/static/ui-engine-use.test.js`）。

**M6-1・M6-2（T-603）**

- 読み替えの口は `Dopa.util.resolveMode(key)`：`config.modes` にあればそのキー、`config.legacyModes` にあればその `replacedBy`、どちらにもなければ `null`
- `ceilingRank` は字（G〜S と `rankSteps` の SS・S+）。`config.ranks` の行は `{ rank, min, note }` で `label` はない（M6-2 の書きぶりを直した）。口は `Dopa.util.ceilingRankOf(value)`（`rankSteps` → `Dopa.util.rankOf` の順）
- `config.ceilings` の鍵：`salt`・`bands`（帯のキー → `[下, 上]`）・`rates`・`byStyle`・`growthType`・`talent`・`overflowRate`・`floors`・`rankSteps`・画面の言葉（`label`・`maxLabel`・`overflowLabel`・`bandLabels`）。モードの補正 `ceilingOffset`・天才型の補正 `ceilingGenius` は `config.modes[]` の鍵
- あふれの行き先：天井に着いていない能力のうち、天井までの残りがいちばん大きい能力。残りが同じなら `config.abilityKeys` の並びで前の能力。出す量（小数2桁）が0なら `overflow` は `null`（D-152 (1)。能力に足す値は変えない）

**M6-5 試合（T-604a）**

- 内部の口 `Dopa.bout`：`run`（ラウンドで回す1試合）・`opponentAbilities`（試合力とスタイルから相手の7能力の形）・`composite`・`skill`。画面は使わない
- `config.fight.bout` の鍵：`start`・`gaugeMax`・`formScaleByRounds`・`roundSd`・`mentalPerPoint`・`staminaLow`・`staminaPenaltyPerPoint`・`punches`・`landed`・`damage`・`down`・`stamina`・`gassedBelow`・`mark`・`decision`・`mental`・`happeningOrder`（`['down', 'skill', 'gassed']`）・画面の言葉（`gaugeLabels`・`markLabels`・`happeningLabels`）・`opponentShape`・`opponentAbilityJitter`。試合の種の幅は `config.fight.boutSeedRange`
- **消した config の鍵**：`config.fight.roundShow`・`ko`・`drawRate`・`drawDiffWindow`（勝敗はラウンドの計算から決まる）
- 体力が 0 より大きければ、`fightRound` の行の `hp` は1以上に切り上げる（D-152 (1)。体力 0 と出て試合が続くことはない）
- 必殺技 `config.skills` の行の形：`key`・`label`・`line`・`upgradeOf`・`uses`・`when`（発動の場面）と効き方の値（`base`・`perMental`・`cost`・`staminaAtLeast`・`rating`・`punches` など、技ごと）・`note`・`learn`（M6-7）。技のキーは `rapid`・`rapidPlus`・`fullSwing`・`fullSwingPlus`・`counter`（攻撃）、`lightStep`・`ironWall`・`superTough`（守り）、`rising`・`lastStand`・`phoenix`（メンタル）。フルスイングは外れても出たことに数え、`happenings` の `skill` に入る

**M6-6 相手・埋もれ・再起戦・補正（T-604b、D-149・回10b）**

- `state.nextBout` の書き方：局面 `term` のプロの期だけ持つ（高校の期と、局面が `term` でないときは鍵ごとない）。試合なしと前もって分かっている期（再受験・重い怪我・ガラスの拳）は `{ key, seed: null, buried: false, opponent: null }` で、本の乱数を引かない。埋もれで試合なしと決まった期は `{ key, seed: null, buried: true, opponent: null }`。`key` は相手を決める材料（試合の種類・階級・挑む王座・防衛回数・順位・ジム・序列・階級のずれ・モード・前もって分かっている試合なしの理由）の JSON 文字列で、同じなら引き直さない
- E4 `view.condition.noFight` の `'buried'` は局面 `term` のときだけ（`state.nextBout.buried` を読む）。`engine.apply` を通っていない state（`nextBout` のない局面 `term`）では `view.nextFight.opponent` は `null`（スピンのときに決める）
- 再起戦：負けだけで始まり、引き分けは数えない。`state.career.comebackLeft` は王座戦に負けたときに初めて作る（`config.career.comebackWins` が 0 なら作らない。古い state は 0 と読む）。再起戦のあいだの見込み（E2 の勧告の見込みと `lowHopeTerms`）は、再起戦を見ない挑戦の確率（`Dopa.career.titleHopeChance`）で測る
- `Dopa.fight.modeOffset(mode, kindKey)` の `mode` は、モードの定義（`config.modes` の行）でもキーでも受ける（キーの `'easy'` は読み替える）
- **釣り合う相手**（D-149 (1)。D-144 (5) の「マッチメイクは入れない」を改めた。回10b）：`config.fight.matchedOpponentByKind`（試合の種類 → `{ weight, bias }`。いまは `rankingBout` だけ `weight` 0.85・`bias` 0.25〔D-151 (3)〕、ほかは 0）。ゆらぎを足す前の相手の試合力 B に `weight ×（自分の試合力 ＋ bias − B）` を足す。自分の試合力は相手を決める時点（前の期の終わり）の `Dopa.outlook.cardOwnPower`（ゾーン・相性なし）を `Dopa.fight.opponentBasePower` の ctx の `ownPower` で渡す。乱数は引かない。口 `Dopa.fight.matchedOpponent(kindKey)`（表にない種類と `weight` 0 は `null`）。相手の試合力の内訳 `parts` に `match`（`state.nextBout` は内訳を持たない）
- **連敗の勧告の数をモードごとに**（D-149 (4)。回10b）：`config.modes[].adviceLosingStreak`（通常 2・接待 3）。勧告の条件 `losingStreak` と E39 の `adviceOnLoss`・E37 の `adviceRisk` が読む

**M6-7 必殺技（T-605）**

- 6節 `skillGained` の位置：期の終わりの `declined` のあと、`promoted`・`challengeOffered`・`titleChoice`・`adviceOffered`・`rankAnnounced` などの前。並びは系統の順（`attack` → `guard` → `mental`）。プロの期だけで、ドクターストップの期には出ない
- 勧告を断ったときは `state.career.skillEvents` に `'refused'` を控え、次のプロの期の終わりの抽選で使って鍵ごと消す。連勝の出来事（`streak`）は「その期に勝って連勝がちょうど `streakAt`」、KO 負けからの出来事（`koComeback`）は「前のプロの試合が `koLosses`（`koLoss`・`tkoLoss`）で、その期に勝った」
- `config.skillLines` は `[{ key, label }]`（攻撃・守り・メンタル）。`config.skillLearn`：`salt`・`lineRates`（系統の基本の率）・`upgradeRate`・`bandRates`（素質の帯の係数）・`abilityTerm`（`atMin`・`perPoint`・`max`）・`streakAt`・`koLosses`。技の `learn` は `{ abilities, min, weight }`（能力の項）か `{ event, weight }`（`event` は `streak`・`refused`・`koComeback`）
- 内部の口 `Dopa.skill`：`get`・`lineLabel`・`keysOf`・`keysOfRecord`・`viewOf`・`rngFor`・`eventsOf`・`noteRefusal`・`draw`・`eventOf`
- 上り調子（`rising`）は試合の始めに確率で出る。超タフネス（`superTough`）は立ったあと、その試合の出来に `rating` を足す（D-148）

**M6-8 対戦カード・下馬評・解説・警告（T-606、D-149・回10b・回10c）**

- E43 `commentary.key`：`comeback`・`matchup`・`staminaLow`・`staminaHigh`・`attackUp`・`attackDown`・`defenseUp`・`defenseDown`・`bodyUp`・`bodyDown`・`skill`・`favored`・`even`・`tough`。`text` は「1文目（E37 の `stakes` の先頭があればその言い方、なければ下馬評の言い方）＋2文目（見所）」。`config.commentary` の形：`lead`（`stakes`・`odds` ごとの1文目）・`order`（見所の規則を当てる順 `comeback`・`stamina`・`bar`・`matchup`・`skill`・`odds`）・`points`（見所の文）・しきい値（`comebackTenthsAtMost`・`staminaRounds`・`staminaGap`・`barGap`）・E45 の `afterOrder`・`after`・しきい値（`upsetWinAtMost`・`upsetLossAtLeast`・`closeRoundsAtMost`）
- E45 の決め方：`skill` は KO・TKO で勝ったときだけ、`koRound` は勝ち負けで文を分ける（`after` の `koWin`・`koLoss`）、`close` は引き分けを含む（`closeWin`・`closeLoss`・`closeDraw`）。`upset` も勝ち負けで分ける（`upsetWin`・`upsetLoss`）
- E43 の棒 `bars` は切り捨ての整数（100で切る）。アマの大会の `view.nextFight` は `card: null`
- E46：E1 の `moveUp` にも `strength`（`odds.label`）。E1 の `chance`・`odds` と、挑戦の声（局面 `promote`）の `odds` にも技の数×`oddsPerSkill` が入る（中は `Dopa.outlook.fightOdds`。D-150・D-151 (1)。E1 の「`chance` は `odds.chance` と同じ値」は守る）
- E39：`config.outlook.injuryRiskAt` を消し、モード別の `injuryRiskAtByMode`（通常 0.16・接待 0.08）。`hopeless` の期の数は上の「警告の出し方を変える」の `hopelessWarnTerms`・`hopelessQuietStreak`・`hopelessQuietProTerms`（プロの期はいまの期を含めて数える）。`declining` は「前の期に実際に下がった」かつ「ピークから `declineWarn` 以上下がった」。`defenseHard` は技を足す前の勝率（E39 の表）
- `config.fight.strengthBands[]` の `from` を消し `fromTenths`（下馬評の `tenths` に上から当てる）
- 内部の口 `Dopa.outlook` に足した関数：`tenthsOf`・`odds`・`oddsOfDiff`・`oddsTextOf`・`chanceTextOf`・`bandOf`・`bars`・`cardOwnPower`・`card`・`commentary`・`afterComment`・`injuryRiskAt`・`proTermOf`・`declinedLastTerm`（T-606）、`oddsSkillBonus`（回10b）、`fightOdds`（回10c）。`config.fight.oddsPerSkill`（0.5）

**M6-9 `Dopa.sim`**：行に足したものは上の M6-9、`options.watch` は 9.5節。

### M7 で足すもの（E48〜E59）と T-717 で外すもの（**E48〜E52 は実装済み**〔2a1b91c・735f5ce・ee7ffa4〕。**E53〜E55 は実装が入り、検証は回13i**〔fcd301f〕。**E56〜E59 と T-717 は、まだ実装していない**。D-188・D-190・D-192・D-195・D-196・D-198・D-199）

もとはシニアPM の答え（E48〜E52 は `docs/reviews/2026-12-25-senior-pm-m7.md`、E53〜E57 は `docs/reviews/2026-12-26-senior-pm-feedback-4.md`）。E58・E59 は `docs/reviews/2026-12-26-user-feedback-5.md`。共通の決まり（E54 の値の変わりだけは例外で、その節に書く）：

- 足す項目は、その入れ物の**いちばん後ろ**に、下に書いた順で足す。今ある項目の値・意味・並びは変えない（外すのは T-717 の4つだけ。言葉の値が変わるのは E58 の3つだけ）
- 本の乱数も子の乱数も、引く数と順を変えない。view を何回呼んでも state と乱数の位置は変わらない
- 数・境・言葉はすべて `src/engine/config.js`（E52 の名前の表だけは、今の相手の名前と同じ `src/engine/fight.js`）。言葉は始めの案で、dev-engine が変えたら報告する。下の config の項目名を変えるときも報告する（PM がここを直す）
- 画面は条件や確率を計算し直さない（K5）。言葉は view の文字列か config から引く

#### E48 `view.abilities[].potential`（T-705 で実装済み。画面は T-709）

```js
potential: null                    // まだ分からない（画面は config.ceilings.unknownLabel「？」）
potential: { rank, max, fresh }    // 分かった
```

- **分かる条件**（能力ごと）：`Dopa.boxer.ceilingOf(st, key) − st.abilities[key] <= config.ceilings.reveal.within`、または `st.abilities[key] >= config.ceilings.reveal.from`。どちらも state の小数のまま比べる（切り捨てない）。`config.ceilings.reveal` は `{ within: 10, from: 80 }`（D-188 (3)）
- **一度分かったら分かったまま**：劣化で値が下がっても、〇〇の才で天井が動いても `null` に戻らない
- `rank`：いまの天井の字（`Dopa.util.ceilingRankOf(Dopa.boxer.ceilingOf(st, key))`。M6-2 の `ceilingRank` と同じ字）。`max`：いまの値が天井以上か（M6-2 の `atCeiling` と同じ真偽。劣化で下がれば偽に戻る）
- `fresh`：**直前のスピンで分かったあいだだけ `true`**。次のスピンが終わると `false`。スピンのあとの知らせの画面・次の期のスピンの前の練習・（そのスピンで引退したら）結果でも `true` のまま
- **印**：`state.boxer` に、能力のキー → 分かったときの `state.spins` の値、の入れ物 `state.boxer.ceilingSeen` を持つ。入れ物は最初の1つが分かったときに作り、**選手作成では作らない**。`fresh` は「印の値がいまの `state.spins` と同じ」
- **印を見直すのは1か所**：操作 `spin` の終わり（`runTerm` のあと。ドクターストップで早く抜ける道も通る所）。ほかの操作では能力が変わらないので見直さない
- 内部の口（画面は呼ばない）：印を見直す `Dopa.boxer.noteCeilings(st)`、`potential` を作る `Dopa.boxer.potentialOf(st, key)`（`null` か `{ rank, max, fresh }`）
- 印がない state（テストが手で作るもの）でも落ちない。印がなくても、いま条件を満たす能力は分かった扱いで `fresh` は `false`
- リールの `atCeiling` が `true` だった能力は、その操作のあと必ず `null` でない。あふれの行き先（`overflow.to`）は、分かるとは限らない
- **`null` の能力の天井は、`potential` のどこからも分からない**：`state.boxer.ceilings` のその能力を `config.abilityCap` に替えても、7つの `potential` は同じ
- 保存の記録・`view.result`・イベントには足さない
- config に足す言葉（`config.ceilings`）：`unknownLabel`「？」、`freshLabel`「上限が見えた」（分かった期の印）。`label`・`maxLabel` は今のまま使う
- `Dopa.sim.playOne` の行に足す：`potentialKnown`（引退のときに分かっていた能力の数。0〜7）、`potentialFirstSpin`（最初に分かったスピンの番号。1から。1つも分からなければ `null`）。`Dopa.sim.stats` と `?sim` の画面の行は変えない

#### E49 対戦カードの両者の能力（T-706 で実装済み。画面は T-714）

- `Dopa.outlook.card` が作る `own` と `opponent` に `abilities` を足す（`{ power, bars, abilities }`）。だから `view.nextFight.card` と `fightStarted.card` の両方に出る

```js
abilities: [{ key, label, value, rank }]   // 7つ。順は config.abilityKeys（view.abilities と同じ）
```

- `value` は `Dopa.util.show`（切り捨て。`view.abilities[].value` と同じ丸め）で、0〜`config.abilityCap` に収める（相手の能力は100を超えることがある）。`rank` はその `value` のランクの字（`Dopa.util.rankOf`）
- 自分の値：`view.nextFight.card` は今の能力（`view.abilities` の `value`・`rank` と同じ）。`fightStarted.card` は**練習のあと・試合の前**の値（試合の伸びは入らない）
- 相手の値：`state.nextBout.opponent.abilities` から作る。`view.nextFight.card.opponent.abilities` と、次の `fightStarted.card.opponent.abilities` は同じ
- **伸びしろに関わる値（`potential`・`ceiling` など）は入れない**
- **`fightResult.beforeFight` には足さない**（E35 は今のまま。D-190 (2)）
- アマの大会は今のまま `card` がない（`view.nextFight.card` は `null`、`fightStarted` に `card` なし）
- 試合の画面の `view.abilities` は試合の**あと**の値なので、画面は決着の前に `view.abilities` を出さず、`fightStarted.card` の `abilities` を出す

#### E50 王座戦の声の見込み `titleCall`（T-706 で実装済み。画面は T-710a・T-711）

**共通の形**（E50・E51 で同じ）：

```js
{ chance, text, key, label }
```

- `chance`：1期に王座挑戦の声がかかる確率（0〜1、小数3桁。`Dopa.util.round(値, 3)`）
- `text`：画面にそのまま置ける1割刻みの言い方。`Dopa.outlook.tenthsOf(chance)` が 1〜9 なら `config.outlook.titleCall.about`「約{n}割」、0 なら `config.fight.oddsText.under`「1割未満」、10 なら `config.fight.oddsText.over`「9割超」（「約9割超」とは言わない）
- `key`・`label`：`config.outlook.titleCall.bands` に、同じ `tenthsOf(chance)` を上から当てる（`text` と段が食い違わない）。始めの値：`{ key: 'easy', label: '組みやすい', fromTenths: 5 }`、`{ key: 'normal', label: 'ふつう', fromTenths: 4 }`、`{ key: 'hard', label: '組みにくい', fromTenths: 0 }`
- 見出しの言葉は `config.outlook.titleCall.title`「王座戦の声」
- **「2〜3位の値」**：`config.career.ranking.challengeRate × ジムの倍率 × 特殊能力の倍率（Dopa.perk.matchmakingRate）` を 0〜1 に収めたもの。再起戦は見ない。「序列込み」のときのジムの倍率は `Dopa.gym.matchmakingRate(ジム, 序列)`、「序列なし」のときは `config.gyms[].matchmaking` そのまま。目安（特殊能力なし・序列なし）：町 0.40・金満 0.64・根性 0.32・科学 0.36・出稽古 0.32（E54 から。前は 0.28。「興行の目玉」があれば 0.448）

**`view.career.titleCall`**：`{ inRange, chance, text, key, label }` か `null`。

- `null` になるとき：高校（`classKey` が `'highschool'`）、王座を持っている、王座への挑戦が決まっている（`state.career.nextFight` がある）、引退のあと（`state.ending` がある、または局面 `result`）。それ以外のプロは、C級・B級・A級でも `null` にしない
- `inRange`：いまの順位のままなら、この期の終わりに声の抽選がある。`view.progress.chance > 0` と同じ（再起戦のあいだは3位以内でも `false`）
- `chance`：`inRange` なら `view.progress.chance` と同じ値（1位は `challengeRateAtTop`）。そうでなければ、いまのジム・いまの序列・いまの特殊能力での「2〜3位の値」（序列込み）
- 抽選は試合のあと（期の終わり）の順位で行うので、スピンの前の `chance` は目安。実際に声がかかった割合とは合わない（根性ジムで 40.4% と 48.0%。シニアPM の測り）。合否の条件にしない

**局面 `rankAnnounce` の `view.current`**（今は `{ rank }`）：`{ rank, before, titleCall, titleCallBefore }`。

- `before`：前の立場（`'ace'`・`'second'`・`'buried'`）。入門と移籍の発表は `null`。待ち行列のデータ（`state.queue[].data`）に持つのはこれだけ
- `titleCall`：発表された立場 `rank` での、いまのジムの「2〜3位の値」（序列込み）を共通の形で。**高校の期でも出す**（序列の発表の約7割は高校の期で、そのとき `view.career.titleCall` は `null`）
- `titleCallBefore`：同じ計算を `before` の立場でしたもの。`before` が `null` なら `null`
- 2つは同じ条件（2〜3位）で計算するので、そのまま比べてよい。いまの順位が1位でも、ここでは「2〜3位の値」
- **移籍を受けると、待ち行列に残っている前のジムの `rankAnnounce` を捨ててから、新しいジムの判定をする**（ほかの知らせは残す。D-193 (1)）。だから、移籍のあとに前のジムの立場は発表されない
- 王座を持っているときは2つとも `null`。`rank` がいまの `view.gym.rank` と違うときも2つとも `null`（上の直しで、いまは起きない形。備えとして残す）
- どちらも view で足す。`state.queue` には入れない

#### E51 ジムの候補と移籍の `titleCall`・`trait`（T-706 で実装済み。画面は T-712。**値と言葉は E54 で変わる**）

- 局面 `gym` の `view.choices[]` と、局面 `transfer` の `view.current`（移籍の候補は `view.choices` ではない）に、`titleCall`・`trait` の順で足す。どちらも view で足し、`state.queue`・`state.gymCandidates` には入れない

```js
titleCall: { chance, text, key, label, buried }   // chance はそのジムの「2〜3位の値」（序列なし。特殊能力の倍率は入れる）
buried: { chance, text, key, label }              // 序列のあるジム（hasRank）だけ。立場が埋もれのときの「2〜3位の値」。ほかは null
trait: string                                     // ひとことの特徴。config.gyms[].trait
```

- `trait` のいまの言葉（E54 で替える）：町「くせがなく安定」、金満「興行に強い。埋もれに注意」、根性「開花も怪我も多い」、科学「安定して伸びる。開花は少ない」、出稽古「毎期が運だめし」。5つとも違い、14文字以内。今の `note`・`stars` は残す
- 移籍の画面で今のジムと並べるときは、今のジムは `view.career.titleCall`（いまの序列込み）と `config.gyms` の `trait` を使う

#### E52 相手の国 `country` と、海外の相手の名前（T-708 で実装済み〔ee7ffa4〕。画面は T-710a・T-714）

- **足す所**：`state.nextBout.opponent`（中の項目）、`fightStarted.opponent`、`view.nextFight.opponent` のいちばん後ろに `country`（表示の字）。**試合の履歴（`state.history.fights`・`view.result.fights`）と保存の記録には足さない**（名前だけが入る）
- **値**：下の「海外の表を使う試合」なら必ず文字列（日本人の相手は「日本」）。A級と国内を目指すランキング戦・再起戦は、海外の選手のときだけ文字列で、日本人なら `null`。ほかの試合は `null`（鍵はある）。アマの大会は今のまま `opponent` が `null`
- **海外の表を使う試合**は、次の王座の鍵で決める：防衛戦（`defense`）は持っている王座 `career.title`、王座戦（`title*`）とランキング戦（`rankingBout`。再起戦も同じ種類）は挑む王座 `career.targetTitle`。鍵が `pacific` なら環太平洋の表、`world` なら世界の表。**A級の試合と、挑む王座が `domestic` のランキング戦・再起戦**は、`japanShare.domestic`（0.85）が日本の名前の表、残りが環太平洋の表の海外の国（D-197 (1)）。国内の王座戦・国内王座の防衛戦と、C級・B級の試合は、今の日本の名前の表（変えない）
- **日本人の割合**：`config.fight.overseas.japanShare`。始めの値は `{ domestic: 0.85, pacific: 0.3, world: 0 }`（D-188 (4)・D-197 (1)）
- **抽選**：名前に使う子の乱数は、**今と同じちょうど2回**（`rng.pick` 2回分。`rng.chance` などを足さない）。1回目で「日本人か・国・1つめの素材」を決め、2回目で「その国の2つめの素材」を決める。日本人なら今の日本の姓と名の表を使う。スタイル・試合力・能力の形・試合の種・本の乱数は、変える前と同じ
- **字**：国名は**6文字以内**（「フィリピン」「インドネシア」が入る。オーストラリアは「豪州」）。名前は片仮名と「・」で8文字以内（K8）
- どの表を使うかの口：`Dopa.fight.overseasTable(kindKey, titleKey)` → `'domestic'`（A級と、国内王座を目指すランキング戦・再起戦）・`'pacific'`・`'world'` か、海外の選手が出ない試合なら `null`。`titleKey` は、防衛戦なら持っている王座、ほかは挑む王座。返る値は `japanShare` のキーと同じ
- 国ごとに素材を分け、名前と国がちぐはぐにならない。実装した表は、環太平洋が8か国392組、世界が18か国868組。環太平洋の表と世界の表は、同じ国を共有してよい（世界は環太平洋の国も含む）

#### E53 地元開催と敵地 `venue`（T-721。実装は入った〔fcd301f〕。検証は回13i。画面は T-711・T-713・T-714）

町ジムだけの決まり（D-195 (1)）。王座戦と防衛戦の相手の試合力に、懸かっている王座ごとの補正を足す。

```js
venue: { key, label }   // key は 'home'（地元開催）か 'away'（敵地）
venue: null             // 補正のない試合
```

- **config**：ジムの行に、王座のキー → 補正の表 `titleVenue` を足す。始めの値は、町だけ `{ domestic: -2.5, pacific: 0.5, world: 1.5 }`。ほかの4つのジムは表を持たない。言葉は `config.fight.venues`：`home`「地元開催」、`away`「敵地」。**数は画面に出さない**
- **決まり方**：補正が負なら `home`、正なら `away`、0か表がなければ `null`。だから、値を0にすれば（案B）、画面から言葉も自動で消える
- **掛かる試合**：王座戦（`title*`）は挑む王座、防衛戦（`defense`）は持っている王座で決める。**ランキング戦・再起戦・C級・B級・A級・アマには掛けない**（`null`）
- **同じ値を通す所**：本番の相手作り（`Dopa.fight.opponentBasePower`。渡すものに `gymKey` を足し、戻り値の `parts` に `venue`）、勝率の目安と下馬評（`Dopa.outlook.fightDiff` と、それを使う `odds`・`danger`・`titleChoice`）、続けた場合の見込み（`Dopa.career.titleHopeChance`）。3つが食い違わない
- **出す所**（それぞれの入れ物のいちばん後ろ）：
    - `view.nextFight.venue`、`fightStarted.venue`（アマも鍵はあり、`null`）。2つは同じ値
    - 局面 `promote` の `view.current.venue`：`kind` が `'challenge'` のときだけ、挑む王座で決まる値。ほかの `kind` は鍵なし
    - 局面 `titleChoice` の `view.choices[]` の `defend`（持っている王座）と `moveUp`（次の王座）の行の、いちばん後ろ（`moveUp` は `strength` の後ろ）。`changeClass`・`retire` の行は鍵なし
- 移籍で町に入る・町から出ると、次の試合の `venue` もそのジムの値になる（相手は今と同じく引き直す）
- 試合の履歴・`view.result`・保存の記録には足さない

#### E54 ジムの値と言葉（T-721。実装は入った〔fcd301f〕。検証は回13i。画面は T-711・T-712・T-716・T-729）

**値の変更**（始めの値のまま。D-195 (1)。合わせ込みで動いたのは、下の接待の世界王座戦の下駄だけ）。乱数の進み方と結果は変わる。

| ジム | 変える値（いま → 新しい始めの値） |
| --- | --- |
| 町 `town` | `hasRank` を `false` に、`stable` を外す。練習は一律 1.10。怪我 1 → 0.85。E53 の表 |
| 金満 `rich` | 仲間の強さ `stable.level` +10 → +7 |
| 根性 `spirit` | 開花 `insight` 2.0 → 2.5 |
| 科学 `science` | 値は同じ。E55 の境を足す |
| 出稽古 `nomad` | 当たり年：大当たり 18%・1.9倍、ふつう 45%・1.0倍、外れ 37%・0.55倍（前は 15%・1.8、45%・1.0、40%・0.5）。開花 2.0 → 1.5、怪我 1.3 → 1.1、マッチメイク 0.7 → 0.8 |

- 序列のないジム（町・科学）の `config.gyms[].training` は `{ ace }` だけを持つ（`second`・`buried` は使わないので消した。値は同じ）
- 一緒に動いた値：接待の `config.modes[].opponentOffsetByKind.titleWorld` は −2.5 → **−3.25**（合わせ込み1回。D-198 (3)）

- **序列は金満ジムだけのものになる**：町にいるあいだ `view.gym.rank`・`rankLabel` は `null`、局面 `rankAnnounce` は町では出ない（入門・移籍・期の途中とも）。ジムの候補の `aceChance`・`secondChance` は町で `null`、E51 の `titleCall.buried` も町で `null`。仲間を引く乱数も町では引かない
- **言葉**（始めの案。`trait` は14文字以内で5つとも違う）：

| ジム | `trait` | `feature`（新しい項目。そのジムだけのこと。1行26文字以内） |
| --- | --- | --- |
| 町 | 国内は地元、世界は敵地 | 国内王座戦は地元開催。環太平洋と世界は敵地 |
| 金満 | エースなら世界が近い | ジムの中で序列が付く。エースは相手を選べる |
| 根性 | 特殊能力がよく付く | 回復力が高いほど、練習がよく伸びる |
| 科学 | いちばん伸びて怪我が少ない | 伸びしろと秘めた力が、ほかのジムより早く分かる |
| 出稽古 | 当たり年は大きく伸びる | 毎期の練習が当たり外れ。大当たりはドパゾーンへ |

- `feature` は `config.gyms[].feature`。局面 `gym` の `view.choices[]` と、局面 `transfer` の `view.current` の、`trait` のすぐ後ろに足す（1つの文字列）
- 町の `note`「近所の小さなジム。会長はまじめ。全部ふつうの安全な受け皿」は、新しい中身に合わせて直す（「近所の小さなジム。会長はまじめ。怪我が少なく、国内では頼れる」）。★は、出稽古の `insight` を3 → 2、町の `safety` を2 → 3（怪我 0.9 の金満が3なので）。ほかの★は変えない
- 案B に落としたとき（E53 の値が全部0）は、町の `trait`・`feature`・`note` から「地元」「敵地」を外す。言葉は PM が決め直す

#### E55 科学ジムの、伸びしろの早見え（T-721。実装は入った〔fcd301f〕。検証は回13i。画面は T-709）

- 科学の行に `reveal: { within: 25 }` を足す（`config.gyms[]`）。科学ジムにいるあいだの `spin` の終わりの見直し（`noteCeilings`）だけ、残りの境に、共通の `config.ceilings.reveal.within`（10）の代わりにこの値を使う。`from`（80）は同じ
- 印のない能力をいまの条件で見る道（`potentialOf`）は**共通の境のまま**。だから、入門や移籍をしただけでは分からず、次のスピンの終わりに分かる
- 一度分かったものは、移籍してほかのジムに移っても分かったまま。漏れの決まりは E48 のまま
- 情報だけ。乱数・能力・試合は変わらない

#### E56 秘めた力 `view.hiddenPower`（T-723。画面は T-710b・T-711・T-716）

生まれつき、レアの特殊能力を1つ眠らせて持つ選手がいる（D-195 (5)）。新しい能力名は作らない。

- **config**（`config.hiddenPower`）：候補 `perks`（`bigStage`・`ironChin`・`oneShot`・`zoneBody`・`noCeiling`・`trainingDemon`。この順）、目覚めの確率 `awaken` 0.35、根性ジムの倍率を掛けたあとの上限 `awakenMax` 0.6、言葉（下）。持って生まれる割合は `config.modes[]`（通常 0.12・接待 0.20）
- **乱数**：天井・必殺技と同じ、種から作る別の流れ。本の乱数の位置と、ほかの別の流れは変わらない。**持たない選手は、操作・イベント・state・view とも、足す前と同じ**（`view.hiddenPower` と、下の `hidden` の鍵を除く）
- **持って生まれる人**：天才型は除く。生まれつき同じ特殊能力を持っていれば、候補の並びで次の、持っていないものにする
- **state**：持つ人だけ `state.boxer` に入れ物を1つ持つ（名前は dev-engine）。**持たない人には鍵を作らない**

`view.hiddenPower`（`view` のいちばん後ろ。全部の局面にある）：

```js
null                                        // 持っていない。または、持っているがまだ気配がない（2つは区別できない）
{ state: 'sensed',   label, text }          // 気配がある。label「秘めた力」、text「？？？」。中身のキーは入れない
{ state: 'awakened', label, key, name, note }  // 目覚めた。key・name・note は特殊能力のもの
```

- **気配**：プロテストの合格・免除のとき。科学ジムは、入門したとき（移籍で入ったときも）。局面 `proTest` の合格・免除の `view.current` に `hidden`（真偽。その知らせで気配が分かったか、もう分かっているか）。文は config（案「何かを秘めている……」）。持たない人は `false`
- **目覚めの抽選**：気配のあとの節目（`config` の特殊能力の節目のうち、プロテスト合格より後ろのもの：B級・A級・ランカー入り・王座）ごとに1回。確率は `awaken`。根性ジムだけ `insight` の倍率を掛け、`awakenMax` で止める。ほかのジムは倍率を掛けない。加えて、**KO・TKO で負けた試合の次の期の終わり**に1回（同じ期に節目があれば、合わせて1回）
- **順**：節目の今の処理（克服 → 開眼 → 継承）のあと。目覚めたら局面 `milestone` を積み、`view.current.awakened` に `{ key, name, note }`。節目の知らせがもうあれば、そこに足す。目覚めていない知らせには鍵なし
- **目覚めたとき**：`state.perks` に入り、効きは今の特殊能力と同じ。**上限の5つに数えない**（だから最大6つ。開眼・継承の空きも、数えない5つで見る）。次のスピンはドパゾーンになる（出稽古の当たり年と同じ強制突入の口。もうゾーンなら今の決まりのまま）
- 眠っている力を、開眼や継承で先に得たとき：本人には何も言わず、眠っている中身を候補の並びで次の、持っていないものに替える。全部持っていれば、目覚めない
- **イベント**：`hiddenSensed`（`{ type }` だけ。中身を入れない）、`hiddenAwakened`（`{ type, key, name }`）。目覚めでは `perkGained` を出さない
- **結果**：`view.result.hidden`（いちばん後ろ）：持たない人は `null`。持つ人は `{ awakened, key, name, note, text }`。眠ったままなら `text` は「眠ったまま」。**気配の前に引退した人にも明かす**（D-197 (3)）
- **保存の記録**：持つ人だけ `hidden: { key, awakened }`。持たない人と古い記録には鍵がなく、読むときは「なし」として扱う。`isValid` は、鍵がなくても・知らない `key` でも落とさない
- **漏れない**（局面 `result` の前まで）：
    - 目覚める前の state の中身を、別の候補に替えても `JSON.stringify(view)` が1文字も変わらない
    - 気配の前の state から入れ物を丸ごと消しても、`JSON.stringify(view)` が1文字も変わらない
    - イベントにも、目覚めるまで中身のキー・名前が出ない
- `Dopa.sim.playOne` の行に `hidden`（`null` か `{ key, sensed, awakened, awakenedTerm }`）を足す

#### E57 先輩の候補の能力（T-724。画面は T-725）

- 局面 `seniors` の `view.choices[]` のいちばん後ろに `abilities: [{ key, label, value, rank }]`（E49 と同じ形。7つ、順は `config.abilityKeys`）。値は保存の記録の `abilities` から作り、丸めと範囲は E49 と同じ
- 画面は `data.saved` を読まず、これだけを読む。乱数・state・イベント・保存の記録は変えない

#### E58 プロテストを受け直す期の呼び方（T-727。約束の変更。D-198 (5)）

高校は3年（`config.career.highschoolTerms` の6期）までで、そのあとは卒業している。級のキーは、プロになるまで `'highschool'` のまま（**変えない**）。変えるのは、期の番号（`state.term`）が `highschoolTerms` 以上で、級のキーがまだ `'highschool'` のあいだの**言葉だけ**。

| 項目 | いま | 新しい値 |
| --- | --- | --- |
| `view.boxer.label` | 「高4春」「高4秋」「高5春」 | 「19歳 春」「19歳 秋」「20歳 春」。`Dopa.career.termLabelOf(term)`（E28）といつも同じ文字 |
| `view.career.classLabel` | 「高校」 | 「練習生」（`config.career.traineeLabel`） |
| `view.goal.ladder[0].label` | 「高校」 | 「練習生」（同じ config）。`key`・`state` は変えない。プロになったあとの1段目は、今のまま「高校」（済んだ段） |

- 当たるのは受け直しの期だけではない。高3の秋の期の終わりに出る知らせ（重い怪我・高3の終わりの節目・プロテストの合否）は、期の番号がもう6なので、**1回目のプロテストから**「19歳 春」「練習生」になる
- 変えないもの：`view.career.classKey`、成長型の時期・計測の物差し・序列の基準（どれも高校の段階のまま）、`view.goal.key`、`view.condition.noFight` の `'retake'` とその言葉、`config.growthStages`・`config.outlook.ladderLabels` の言葉、乱数・state・イベント・保存の記録
- 「高{4以上}」は、view・イベント・結果・保存の記録のどこにも出ない

#### E59 移籍の見比べ（T-729 の画面のため。エンジンは回13g3。D-198 (6)）

局面 `transfer` の `view.current` のいちばん後ろに、この順で足す（view だけ。`state.queue` には入れない）。

```js
now: { gym, label, name, trait, feature, titleCall }   // いまのジム。titleCall は、いまの序列での「2〜3位の値」（E50 の計算。共通の形。buried なし）
compare: [{ key, label, now, offer, better }]          // 見比べの行。now・offer は画面にそのまま置ける短い字（9文字以内）
better: 'offer' | 'now' | 'same' | null                // 誘いが良い・いまが良い・同じ・違うが良し悪しは言えない
```

行は、この順で並べる。上の4つはいつもある。ほかは、どちらかのジムに当てはまるときだけ：

| `key` | 比べる値 | `better` の決め方 |
| --- | --- | --- |
| `training` | 練習の伸びの倍率（ふだん。0.8 を掛けない）。根性はいまの回復力、出稽古は抽選の平均、金満のいまのジムはいまの序列、金満の誘いはエース・二番手・埋もれの見込みで重みを付けた平均で比べ、字は幅（「×1〜1.4」） | 大きいほうが良い |
| `insight` | 特殊能力の付きやすさ（`insight`） | 大きいほうが良い |
| `titleCall` | 王座戦の声（`text`） | `chance` が大きいほうが良い。`text` が同じなら `same` |
| `injury` | 怪我のしやすさ（`injury`） | 小さいほうが良い |
| `rank` | 序列（いまの立場／「なし」／「決め直し」） | いつも `null`（両方なしなら行ごとなし） |
| `home` | 国内の王座戦（「地元開催」／「ふつう」） | 補正（E53）が小さいほうが良い |
| `away` | 環太平洋・世界の王座戦（「敵地」／「ふつう」） | 同じ |
| `reveal` | 伸びしろの分かり方（「早い」／「ふつう」） | 早いほうが良い |
| `settle` | 移った期だけの練習（「×1」／「×0.8」）。`config.gymTransfer.trainingRate` が1なら行ごとなし | いまが良い |

- 「同じ」とみなす幅と、行の名前・見出しの言葉（「移ると良くなること」「移ると悪くなること」「同じ」「変わること」、1つもないときの言葉）は `config.gymTransfer.compare`。画面は、良し悪しを計算し直さない（K5）
- 乱数を引かない（金満の見込みは、ジムの候補の `aceChance`・`secondChance` と同じ計算）。移籍の抽選・誘い先・効き目は変えない
- **移籍の中身（0.8 や誘いの条件）を変えるかは、PO の決定待ち**（`docs/backlog.md` の T-730）。変わっても、この形のまま値だけが動く作りにする

#### E60 移籍の見込みとおすすめ（T-729。D-201）

```js
const job = Dopa.engine.forecast(state);  // 局面が transfer でなければ null
job.total                                 // 試す回の数（config.gymTransfer.forecast.runs）
job.run(n) -> boolean                     // n 回試す。全部終わったら真（途中で何回に分けても答えは同じ）
job.done() -> 回                          // 済んだ回
job.view() -> 見込み | null               // 終わるまで null
// 見込み
{
  runs, note,                             // 回数と、ことわりの文
  advice: { key: 'offer' | 'now' | 'same', label, reason },   // おすすめ：移る・残る・どちらでも
  rows: [{ key, label, kind: 'rate' | 'band', now: { text, value }, offer: { text, value }, better: 'offer' | 'now' | 'same' }],
}
```

- 1回＝いまの選手の写しで、答え（残る・移る）のあと、引退までを自動プレイ（`Dopa.sim.decide`。方針は `forecast.policy`＝ふつうの遊び方・勧告は受ける・このあとの移籍は断る）で最後まで回したもの。残る・移るは同じ回に同じシードを使う
- **state を変えない。ゲームの乱数を進めない**：シードは `state.rng ^ salt` から作る別の流れ。同じ state なら同じ答え（読み直しても変わらない）。名鑑と記録の中身にもよらない
- **分からない伸びしろは漏れない**：`Dopa.boxer.potentialOf` が null の能力の天井は、試す回ごとに引き直す（「まだ分からない」ことは見えているので、残りが `ceilings.reveal.within` 以上になるようにする）。天井を別の値に替えても、答えは1文字も変わらない
- `rows` は `forecast.rows` の並び：`title`（王座に届く）・`world`（世界王座に届く）・`total`（引退時の総合）・`perks`（特殊能力の数。弱点は数えない）・`stop`（ドクターストップ）。`rate` の字は「約N%」（5%刻み。`few` 以下は「ほぼない」、`many` 以上は「ほぼ確実」）、`band` の字はまん中の半分の幅（「70〜76」）。両方とも「ほぼない」の割合の行は出さない。`value` は丸める前の平均
- `better`：字が同じか、差が `step` 未満なら `same`
- おすすめ：行ごとに「移る − 残る」の良いほうの差 × `weight`（割合は pt）を足し、`adviceAt` 以上なら `offer`、`−adviceAt` 以下なら `now`、あいだは `same`。おすすめの側に良い行（`better`）が1つもないときも `same`（小さな差の足し合わせだけでは勧めない）。理由は、おすすめの側の良い行を効いた順に `reasonMax` 個までと、「ただ、」のあとに反対の側の行を1つ
- 重い（400人ぶんの残りの人生。開発機で 0.3〜3秒）ので `view` には入れない。画面が小分けに回す

#### T-717 で外すもの（約束の変更。**M7 の回17b**。D-190 (1)）

- `view.abilities[]` から `ceiling`・`ceilingRank`・`atCeiling`・`band` を外す（E41・M6-2 の「`view.abilities[]` に足す」の行）。外したあとの鍵の並びは `key`・`label`・`value`・`rank`・`delta`・`potential`
- 外す時期：T-709（回17。画面が `potential` だけを読むようになる）のあと。**それまでは、4つとも今の値のまま残す**（T-705・T-706・T-708 では触らない）
- 残すもの：イベント `reelStopped.atCeiling`・`overflow`・`floored`、`state.boxer.ceilings`、エンジンの内部の口（`Dopa.boxer.ceilingOf`・`bandOf`、`Dopa.util.ceilingRankOf`）、`config.ceilings`（遊び方の、スタイルごとの帯の表が使う。D-190 (7)）
- 外したあと：分からない天井を別の値に替えても、`JSON.stringify(Dopa.engine.view(state))` は1文字も変わらない

### view.result（結果カード。M1 の T-114 で入った形を、M2 の記録で実物に合わせて書いた）

局面が `result` のとき（引退したとき）に入る。エンジンが引退の時に1回だけ作り（`src/engine/record.js` の `toResult`）、`state.result` にも同じものが入る。画面（`result`・`honor`）は値をそのまま出し、年齢・順位・戦績を足し引きしない（ドクターストップで引退した期は `view.boxer.term` が進まないので、`view.boxer` からは作らない。T-215）。

| 項目 | 中身 |
| --- | --- |
| `name`・`nickname` | 名前と二つ名（二つ名がなければ空） |
| `style`・`styleLabel`・`weightClass`・`weightClassLabel` | スタイルと、引退時の階級 |
| `classHistory` | 階級の履歴（キーの配列。最初に選んだ階級から順に、変えるたびに足す） |
| `gym`・`gymHistory` | 引退時のジム `{ key, label, name }` と、移籍の履歴（`{ key, name, term }` の配列。入門したジムが先頭。移籍がなければ1つ） |
| `age`・`terms` | 引退時の年齢と、スピンした期の数 |
| `total`・`totalRank`・`abilities` | 総合とそのランク、全能力（`{ key, label, value, rank }`） |
| `perks` | 特殊能力（`{ key, label, kind }`） |
| `growthType`・`growthTypeLabel`・`genius` | 成長型（結果カードでは判明していなくても出す）と天才型か |
| `record`・`bestStreak` | 通算戦績（`w`・`l`・`d`・`ko`・`fights`）と最長連勝 |
| `bestTitle`・`bestTitleLabel`・`defenses`・`titleClasses` | 最高位のキーと表示名（8節）、通算の防衛回数、王座を獲った階級 |
| `rankHistory` | ランキングの推移 `[{ term, termLabel, pos, title }]`（ランキングが動いた時の記録。`pos` は順位、圏外は 0。`title` はその時に持っていた王座のキーか `null`）。`termLabel` は期の呼び方（M3 の T-307 で足した。7節 E28。結果カードのランキングの推移が出す〔T-308〕）。王座のある行の `pos` は、ふつうは 1（4節の `rankingBout` のずれの道では1位以外もありうる）。T-501 でずれの道をなくしたあとは、いつも1（まだ実装していない。D-135 (1)(a)。T-501 の完了条件で確かめる） |
| `fights` | 全試合 `[{ term, termLabel, kind, label, result, resultLabel, … }]`。プロは `opponent`（名前）・`opponentStyle`・`rounds`・`titleAtStake`（王座戦・防衛戦は王座のキー、ほかは `null`）も。アマは `kind: 'amateur'`・`label` は大会名。`termLabel` は期の呼び方（M3 の T-307 で足した。7節 E28。結果カードの王座戦・防衛戦の行が出す〔T-308〕） |
| `injuries` | 怪我の履歴 `[{ term, termLabel, severity, at }]`（結果カードは出さない。`termLabel` は M3 の T-307 で足した。7節 E28） |
| `refusals` | 引退勧告を断った回数 |
| `ending`・`endingLabel`・`saved` | 引退の形のキーと表示名（`config.career.endings`）、名鑑に残る形か |
| `mode` | 作成モードのキー |
| `seniorRank` | 先輩としての評価ランク（名鑑・先輩選択の札と同じ） |
| `seniorsUsed`・`inheritedPerks` | 連れていった先輩（`{ id, name }`）と、受け継いだ特殊能力 |
| `titles` | 称号の小札（`{ key, label, … }`。条件を満たしたものだけ。最大 `config.result.maxTitles`）。「最高総合更新」「連勝記録更新」は、`create` に渡した `saved` の記録の最高総合・最長連勝と比べる（8節） |

## 8. 保存

（**M6 で変えた**。実装済み（2026-12-23）。7節「M6-10」：保存の記録に `skills` を足す。天井は足さない。`Dopa.save.modeLabel` を足す。ほかの形は変えない）

```js
Dopa.save.toRecord(state) -> record | null   // 保存しない引退なら null
Dopa.save.serialize(records) -> string
Dopa.save.parse(string) -> { records, broken }
Dopa.save.summary(records) -> { count, titleHolders, defenses, bestTitle, bestTotal, bestStreak, honorable, record }
```

`Dopa.save.summary` は名鑑の先頭に出す通算の記録（企画書「記録と称号」）。M1 で追加。

最高位の表示名（M2 の T-220 で入り、T-210 のあとで書いた。D-064・D-065）：

```js
Dopa.record.bestTitleLabel(key) -> string   // エンジンの中の口（T-220）。画面は呼ばない
Dopa.save.bestTitleLabel(key) -> string     // 画面が呼んでよい口（T-222 で足す。7節 E19）。中身は上と同じ
```

- `key` は最高位のキー（`state.career.bestTitle`、保存の記録の `bestTitle`、`summary` の `bestTitle`）：王座のキー（`domestic`・`pacific`・`world`）なら `config.career.titles` の `label`、`ranked` なら `config.career.belowTitleLabels.ranked`（「国内ランカー」）、それ以外は `config.career.belowTitleLabels.none`（「ランカーに届かず」）
- 結果カード（`view.result.bestTitleLabel`）と先輩選択（`view.choices[].bestTitleLabel`。7節 E8）は、エンジンが `Dopa.record.bestTitleLabel` で作った値を view に入れる。名鑑（T-216）は保存の記録を画面に出すので、view を通らず `Dopa.save.bestTitleLabel` を呼ぶ。どれも同じところ（`config.career`）から引くので、言い方がそろう
- `Dopa.record` は 2節の表にない（エンジンの内部）。画面（`src/ui/`）は呼ばない（K5。`tests/static/ui-engine-use.test.js`）

- 保存するのは、ドクターストップ以外で引退した選手（企画書「引退」）
- キーは `dopaken.v1`。効果音の設定は `dopaken.v1.sound`、前回の設定は `dopaken.v1.last`、控えは `dopaken.v1.bak`（キーの名前は `config.storage`。効果音の設定を使うのは M4 の T-403。D-085 (4)。読み書きの口は下の「M4 で足したもの」の「音と振動の設定」）
- 読み書きは UI 側で必ず try/catch に包む。使えなくても遊べる（`CLAUDE.md`）
- `?seed=` 付きの URL で開いたときは、本物の保存を読まず、書かない（M3 の T-302 から。前回の設定も同じ）。`?screen=`・`?preset=`・`?selftest` のときは、本物の代わりにそのページの中だけの入れ物（メモリ）を読み書きする。URL に何も付けない起動だけが本物の localStorage を読み書きする（PO の決定 D-089。下の「保存の読み書き」の「読み書きする先」）
- 保存の記録の `createdAt`：作成日時（ミリ秒の整数。M2 の T-206 で追加）。エンジンは時刻に触らないので、**UI が `toRecord` の結果に足す**。エンジンは書かない（`serialize`・`parse` はほかの項目と同じく残す。`isValid`・`summary` は見ない）。名鑑の「作成日」の並べ替え（T-216）が使う。M2 の見本では決まった日時（`Dopa.ui.presets.seniorRecords`）、本物の保存では進行が保存の時に `Date.now()` を足す（M3 の T-302 から。下の「保存の時」）

M2 の記録で書いたもの（実物に合わせた。エンジンの動きは変えていない）：

- **M2 の画面は保存しない**（localStorage に触らない）。結果カードは `view.result.saved`（名鑑に残る形か）を出すだけ、名鑑（T-216）は見本の記録か0人で出し、「削除」は画面の中だけで消す。読み書きは M3 の T-302（→ T-302 で入った。下の「M3 で足したもの」）
- 名鑑は、通算の記録を `Dopa.save.summary(records)`、最高位の表示名を `Dopa.save.bestTitleLabel(key)` で出す（画面で数え直さない。T-216）。王座獲得の数は `summary.titleHolders`（王座に届いた選手の人数。D-077 (1)）
- 保存の記録（`toRecord` の形）には、`view.result` の `rankHistory`・`fights`・`injuries` は入っていない（企画書18節「保存する選手データ」の経歴の「毎期の序列・全試合の結果・ランキングの推移・怪我の履歴」も入っていない）。入れるかは M3 の保存の形で決める（D-076 (3)。T-227 の完了条件の「`toRecord` の記録の `rankHistory`」は書き方の誤りだった）。→ **入れると決まった**（D-085 (1)。毎期の序列は入れない）。T-307 で `rankHistory`・`fights`・`injuries` を足した（7節 E27）
- 結果カードの称号「最高総合更新」「連勝記録更新」は、`create` に渡した `saved`（保存した選手の記録）の最高総合・最長連勝と比べる（`state.records`。`create` のときに `Dopa.save.summary` で作る）。**M2 の本物の起動は `saved` を渡さないので、どの結果カードにもこの2つが出る**（ドクターストップの選手にも）。M3 の T-302 で `game.begin` が保存を読んで渡せば、比べる相手ができる（下の「保存の時と画面への渡し方」）。→ **T-302 で直った**（何も付けない起動では保存した選手と比べる。`?seed=` のページは本物の保存を読まないので0人と比べる〔M2 の本物の起動と同じ〕。`?screen=` などのページは、そのページのメモリに保存した選手と比べる。D-089）

### M3 で足したもの（D-085・D-086・D-089・D-091。保存の記録の形は T-307、保存の読み書きと保存の時は T-302、前回の設定は T-309 で実装した〔口 `readLast`・`writeLast` は T-302 で入り、T-309 から進行とタイトルが使う〕）

保存の記録の形（T-307 で足した。7節 E27・E28）：

```js
// Dopa.save.toRecord(state) の記録に足した項目（どれも view.result の同じ名前の項目と同じ中身）
rankHistory: [{ term, termLabel, pos, title }],
fights:      [{ term, termLabel, kind, label, result, resultLabel, ... }],
injuries:    [{ term, termLabel, severity, at }],
```

- 3つのない記録（M2 までの形）も読める。`isValid`・`summary` は3つを見ない。形の版は 1 のまま（7節 E27）
- 画面は、記録に3つがあるとは限らないものとして読む（M3 の名鑑・先輩選択は3つを出さない）

#### 保存の読み書き（`src/ui/storage.js`、`Dopa.ui.storage`。M3 の T-302 で入れた。前回の設定の口 `readLast`・`writeLast` も T-302 で入れ、T-309 から使う。`cleanLast` は T-309 で足した）

**localStorage に触るのは、画面の側のこの1か所だけ**（取り出すこと〔`window.localStorage` を読むこと〕も含む）。ほかの `src/ui/` のファイル（進行 `game.js` も、画面も）は `Dopa.ui.storage` を通す（`tests/build/storage.test.js` が検査する。T-310 でも qa が grep で確かめる）。DOM に触らず、node からも読める（`tests/build/storage.test.js` で、localStorage に似せたものを渡して試す）。

```js
Dopa.ui.storage.load() -> { records, broken, ok }        // dopaken.v1 を読む
Dopa.ui.storage.add(record) -> 'saved' | 'seed' | 'failed' // 1件足して書く
Dopa.ui.storage.remove(id) -> boolean                    // その id の記録を消して書く。書けたら true
Dopa.ui.storage.readLast() -> last | null                // dopaken.v1.last を読む（T-309 からタイトルと進行が使う）
Dopa.ui.storage.writeLast(last) -> 'saved' | 'seed' | 'failed' // dopaken.v1.last に書く（T-309 から進行が使う）
Dopa.ui.storage.create(backend, opts) -> 入れ物           // 上の5つの口と create を持つ入れ物。テストと、ページの入れ物を作るため
Dopa.ui.storage.kind() -> 'local' | 'memory' | 'seed'    // ページの入れ物がいま読み書きする先（D-089。下）。テストと自己テストが見る
Dopa.ui.storage.cleanLast(last) -> last | null          // last の形の検査（T-309）。形が正しければ写し、違えば null。読み書きはしない
```

- `backend`：`getItem`・`setItem`・`removeItem` を持つもの（localStorage と同じ形）。`null`（や `getItem`・`setItem` が関数でないもの）なら「使えない」。`opts`：`{ noSave }`（真なら書かない）。`noSave` は関数でもよく、そのときは書くたびに呼んで真偽を見る（ページの入れ物が使う。起動のあとで URL の引数が読まれるため）
- `create` が返す入れ物も `create` を持つ（`Dopa.ui.storage.create(...)` と同じもの）。`kind` と `cleanLast` を持つのはページの入れ物 `Dopa.ui.storage` だけ
- 読み書きは全部 try/catch に包む。どの口も例外を外へ出さず、`console.error` も出さない（使えなくても遊べる。`CLAUDE.md`）
- `load()`：使えない・読みで例外なら `{ records: [], broken: 0, ok: false }`。読めたら `Dopa.save.parse` の結果に `ok: true` を足したもの（何も保存されていなければ0人）。`broken` が1以上なら、元の文字列を `dopaken.v1.bak` に写す（前の控えは上書きする。写すのに失敗しても、読めた記録で続ける）。**読むだけでは `dopaken.v1` を書き換えない**
- `add(record)`：`noSave` なら書かずに `'seed'`。`id` のない記録は `'failed'`。そうでなければ `load()` し、使えなければ `'failed'`。同じ `id` の記録がもうあれば、書かずに `'saved'`（二重に保存しない）。なければ読めた記録の末尾に足して `Dopa.save.serialize` で書く（書く直前に読み直すので、ほかのタブが書き足した記録も残る。読めなかった記録はここで落ちる。控えは `load()` が取った）。**上限 `config.storage.maxBoxers` を超えても書く**（名鑑の上限の知らせで削除を促す）。書けたら `'saved'`、書き込みで例外（容量の超過を含む）なら `'failed'`
- `remove(id)`：`load()` して、その `id` を除いた記録を書く。書けたら `true`、使えない・例外なら `false`（`noSave` でも消す。消すのはプレイヤーが名鑑で選んだことなので。`?seed=` のページではメモリの入れ物から消すだけ。下）
- `readLast()`：`dopaken.v1.last` を JSON として読み、下の `last` の形が正しいときだけ、その写し（決まった6つの項目だけ）を返す。ない・壊れている・形が違う・使えないときは `null`
- `writeLast(last)`：`noSave` なら書かずに `'seed'`。`last` の形が正しくなければ書かずに `'failed'`。書けたら `'saved'`（書くのは決まった6つの項目だけ）、使えない・例外なら `'failed'`
- `last` の形：`{ mode, name, style, weightClass, gym, seniors }`。`mode` は `config.modes` のキー、`name` は空でない文字列（`config.create.nameMaxLength` 文字まで）、`style` は `config.styles` のキー、`weightClass` は `config.weightClasses` のキー、`gym` はジムの種類のキー（`config.gyms` のキー。ジムの名前ではない）、`seniors` は先輩の id の配列（0〜`config.seniors.max` 個。空でよい。どれも空でない文字列）。どれかが合わなければ `readLast()` は `null`
- `cleanLast(last)`（M3 の T-309 で足した）：上の `last` の形の検査だけをする口（`readLast`・`writeLast` と同じ検査）。正しければ決まった6つの項目だけの写し、違えば `null`。読み書きはせず、例外を外へ出さない。進行の `game.beginLast` が「形が違う」を見るのに使う

#### 読み書きする先（PO の決定 D-089。T-302 で入れた。`Dopa.ui.storage.kind()`）

ページの入れ物 `Dopa.ui.storage` は、読み書きする先を URL の引数で選ぶ（読み書きのたびに `kind()` で見る。起動のあとで URL の引数が読まれるため）。**本物の localStorage を読み書きするのは、URL に何も付けない本物の起動だけ**。利用者の保存を、開発と検査のページで汚さない。

| `kind()` | どんなとき | 読み書きする先 |
| --- | --- | --- |
| `'local'` | URL に `?seed=`・`?screen=`・`?preset=`・`?selftest` のどれも付かない（`?name=` など、ほかの引数だけのときも。PO の返事 2026-12-14） | 本物の localStorage。**取り出すこと自体も try/catch に包む**（設定によっては取り出すだけで例外を投げるブラウザがある）。取り出しは読み書きのたびに行い、使えなければその読み書きが失敗になる |
| `'memory'` | `?screen=`・`?preset=`・`?selftest` のどれかが付く。または `?seed=` が付いていても整数として読めない（`abc`・空・`1.5` など。シードが使われない。PO の返事 2026-12-14） | そのページの中だけの入れ物（メモリ。ページに1つ。閉じれば消える）。ページの中の流れ（引退 → 保存 → タイトルから名鑑・先輩選択に出る）はそのまま試せる。本物の保存は読みも書きもしない |
| `'seed'` | `?seed=` のシードが使われる（9節「画面の進行」のシードの決まりで整数として読めた。`game.fixedSeed()` が `null` でない）。`?screen=` などと一緒でもこちら | メモリの入れ物＋`noSave`。**本物の保存を読まない**（0人として遊ぶ。同じシードなら、どの端末でも同じ結果カードになるように）。**書かない**（`add`・`writeLast` は `'seed'`。結果カードに seed の1行）。`load()` は `{ records: [], broken: 0, ok: true }`（「使えない」ではない。名鑑に `data-no-storage` は出ない）、`readLast()` は `null`（前回の設定も読まない） |

- `?seed=` は、M3 の回4 の約束では「書かない」だけで、本物の保存は読む書き方だった。D-089 で「読まない」になった（意味の変更。PO の決定の写し。D-091）
- `?screen=` で開いた見本と既定の状態は、`kind()` によらず保存しない（下の「保存の時」。`game.live` が偽）。`kind()` が決めるのは、進行が動かした流れ（`act`・`begin` で来た画面）が読み書きする先
- e2e で本物の保存（読み直しても残る）を確かめるときは、何も付けない URL で開く（D-089 (3)。シードを固めたいときは URL の `?seed=` ではなく、ページの読み込みの前に乱数の元を差し替える。T-304 の `tests/e2e/storage.e2e.mjs` のやり方）
- 自己テスト：名鑑の画面だけに「自己テストのページは本物の保存に触らない（D-089）」の項目がある（`?selftest` で `kind()` が `'local'` でない。`src/ui/selftest-book.js`）。全画面に共通の項目は変えていない（PO の返事 2026-12-14）

#### 保存の時と、画面への渡し方（`Dopa.ui.game`。T-302 と T-309 で入れた）

- **`game.begin()`**（T-302）：`Dopa.ui.storage.load()` の `records` を `Dopa.engine.create` の `saved` と `data.saved` に渡す（先輩選択に保存した選手が出る。結果カードの称号「最高総合更新」「連勝記録更新」は保存した選手の記録と比べる。M3 の持ち越しの7）。読めないときは空の配列。読む先は上の `kind()`（`?seed=` のページは0人、`?screen=` などのページはそのページのメモリ）
- **保存の時**（T-302）：`game.act` で局面 `result` に着き（かける前の局面は `result` でない）、かける前の `data` が `game.live(data)` で真で、`view.result.saved` が真なら、その操作のあと1回だけ、`Dopa.save.toRecord(state)` に `createdAt`（`Date.now()`。8節の上）を足して `Dopa.ui.storage.add` に渡す。勇退で `honor` を挟むときも、ドクターストップの寄り道を挟む道でも、局面 `result` に着いた `act` のあとで保存し、`game.proceed` は保存しない（`saveStatus` を持ち越すだけ）。「次へ」「もう一度遊ぶ」「タイトルへ」を待たない（結果カードでタブを閉じても残る。D-084 (4)）。`?screen=` で開いた見本と既定の状態（`live` でない `data`）から局面 `result` に着いた操作では保存しない。書く先は上の `kind()`
- **`data.saveStatus`**（T-302）：上の `add` の戻り値（`'saved'`・`'seed'`・`'failed'` のどれか）。進行が局面 `result` の `data` に入れ、同じ状態のまま移る画面（`honor` → `result`）へ持ち越す。保存しなかったとき（見本・既定の状態、名鑑に残らない引退〔ドクターストップ〕）は `null`。結果カードは、`view.result.saved` が真で `saveStatus` が `'seed'` か `'failed'` のときだけ、名鑑に残らないわけの1行を出す（目印は 9節 result の `data-save-note`）。**このときは「この選手は名鑑に残る」の文の代わりに、その1行だけを出す**（M4 の T-405。PO の決定 D-096 (2)。それまでは両方が並んでいた）。`'saved'` と `null` は今の見た目のまま。見本は書き付けの `saveStatus` で渡す（9節「見本の仕組み」。`result:not-saved` は `'failed'`）
- **名鑑の開き方**（T-302）：`game.openOutside(name, data)` の `data` は省略できる（省けば今までどおり `def.data`。**`?screen=book` の既定は0人のまま**。K3）。タイトルの「選手名鑑」は、`load()` の結果から作った data で開く：`ok` が真なら `{ records, stored: true }`、偽なら `{ records: [], stored: false, unavailable: true }`（`?seed=` のページは `ok` が真の0人なので `stored: true` の0人）。名鑑の「削除」の2回目は、`data.stored` が真のときだけ `Dopa.ui.storage.remove(id)` も呼ぶ（見本と既定の状態では、今までどおり画面の中だけで消す。`remove` が `false` でも画面からは消す。M3 では知らせがなかった。**M4 の T-415 から、`false` のときは名鑑の上に1行 `data-delete-failed` で知らせる**〔PO の決定 D-100 (5)。文は 7節 E33〕）。`data.unavailable` が真なら、保存が使えないことの1行を出す（目印は 9節 book の `data-no-storage`）。名鑑の画面が持つ状態は `Dopa.ui.book.current()` の `stored`・`unavailable` で読める（9節の表）
- **前回の設定を書く時**（T-309）：`chooseGym` が通った `act` のあと1回（ゲームを始めたとき。そのあとの局面は `rankAnnounce` か `term`）、`Dopa.ui.storage.writeLast(last)`。値は、その時の `view` から `game.lastOf(view)` で作る（`view.mode`、`view.boxer` の `name`・`style`・`weightClass`、ジムの種類のキー `view.gym.key`、連れていく先輩の id `view.seniors[].id`。作れなければ書かない）。保存の時と同じく、かける前の `data` が `game.live` で真のときだけ書く（`?screen=` で開いた見本・既定の状態〔`gym:last` など〕からかけた `chooseGym` では書かない。D-092）。書く先は上の `kind()`：何も付けない起動は本物、`?screen=`・`?preset=`・`?selftest` のページはそのページのメモリ、`?seed=` では書かない（`writeLast` が `'seed'` を返す）
- **`game.beginLast(last)`**（T-309）：タイトルの「前回と同じ設定で」。新しいシード（`begin` と同じ決まり）と保存した選手（`begin` と同じ）でゲームを作り、`{ type: 'chooseMode', mode: last.mode }` と `{ type: 'createBoxer', name: last.name, style: last.style }` をかけて、局面 `created` の画面へ移る（抽選は毎回やり直す。企画書3節）。かけた操作が `rejected` のとき、2つをかけても局面が `created` でないとき、`last` が `null` か形が違う（`Dopa.ui.storage.cleanLast(last)` が `null`）ときは、`begin()` と同じ最初の局面（`mode`）の画面へ移る（例外も `console.error` も出さない。D-092・D-093）。局面 `created` に着いたときは、画面だけが持つ入力の控え `game.memo('create')` に前回の名前とスタイルを入れる（抽選の結果から「戻る」で選手作成に戻ると、入力欄に前回の名前とスタイルが入っている）
- **`data.last`**（T-309）：`beginLast` で始めたゲームでは、進行が `data.last` に `last` を入れ、`act`・`proceed` が次の画面の `data` へ持ち越す（`data.saved`・`data.saveStatus` と同じ）。`begin()` で始めたゲームは持たない（PM が決めた。D-087）。見本（`weight:last`・`seniors:last`・`gym:last`）は書き付けで `data.last` を渡す（書き付けの項目 `last`。T-309 で決まった。9節「見本の仕組み」）
- **「前回」の印**（T-309）：階級選択（`weight`）・先輩選択（`seniors`）・ジム選択（`gym`）は、`data.last` があり、前回と同じものがいまの `view.choices` にあり、それを選ぶ操作が `actions` にもあるときだけ、そのカードに印を付ける（どのカードかは `game.lastMarks(data)` が決める。9節「画面の進行」）（階級は `last.weightClass`、先輩は `last.seniors` の id、ジムは `last.gym` の種類のキー）。選んだ状態にはしない（選ぶのはプレイヤー。D-085 (2)）。消えた先輩、候補に出なかったジムの種類、選べない階級には付けない（目印は 9節の `data-last`）
- **タイトルの「前回と同じ設定で」**（T-309）：`?screen=` なしの起動と `game.toTitle()` でタイトルを描くときは、`readLast()` が読めたときだけ `hasLast: true` にする（ボタンが出る）。読む先は上の `kind()`（`?seed=` のページは読まないので出ない。`?selftest` だけのページや `?screen=` などのページから `toTitle()` で戻ったタイトルは、そのページのメモリに書いた前回の設定があるときだけ出る）。タイトルの data は `game.titleData()`（`{ hasLast }`）が作り、`toTitle()` は `Dopa.ui.show('title', game.titleData(), null)` で描く。`?screen=title` の既定は `hasLast: false`、見本 `title:returning` は `hasLast: true`（M2 のまま。見た目を変えない）。押したら `game.beginLast(Dopa.ui.storage.readLast())`（見本 `title:returning` で押したとき、ページのメモリに前回の設定がなければ `readLast()` は `null` なので、`begin()` と同じ `mode` の画面へ。例外を出さない。D-092）

### M4 で足したもの（音と振動の設定。T-403 で実装した。D-100 (2)(3)・D-103）

#### 音と振動の設定（`dopaken.v1.sound`。`Dopa.ui.storage` に口を足す）

効果音と振動を出すかの設定（1つの切り替えで両方。PO の決定 D-100 (3)）。読み書きは、ほかの保存と同じく `Dopa.ui.storage` の1か所（localStorage に触るのは `src/ui/storage.js` だけ。`tests/static/ui-storage-only.test.js`）。設定をページの中で持って使うのは `Dopa.ui.sound`（9節「効果音と振動」）で、画面と進行はこの2つの口を直接呼ばない。

```js
Dopa.ui.storage.readSound() -> 'on' | 'off' | null               // dopaken.v1.sound を読む（T-403）
Dopa.ui.storage.writeSound(value) -> 'saved' | 'seed' | 'failed' // dopaken.v1.sound に書く（T-403）
```

- 保存する中身は文字の `'on'` か `'off'`（JSON にしない。キーの名前は `config.storage.soundKey`）。値の言い方と既定は `config.sound`（7節 E32）
- `readSound()`：`'on'`・`'off'` ならそれを返す。ない・ほかの値・使えない・例外のときは `null`（`Dopa.ui.sound` は `null` なら `config.sound.initial` を使う）
- `writeSound(value)`：`noSave`（`kind()` が `'seed'`）なら書かずに `'seed'`。`value` が `'on'`・`'off'` でなければ書かずに `'failed'`。書けたら `'saved'`、使えない・例外なら `'failed'`
- 読み書きする先は、ほかの保存と同じ `kind()`（8節「読み書きする先」。D-089）：何も付けない起動は本物、`?screen=`・`?preset=`・`?selftest` のページはそのページのメモリ、`?seed=` のページは**読まず**（`readSound()` は `null`）**書かない**（`'seed'`）。`?seed=` のページでも、タイトルの切り替えはそのページの中では効く（`Dopa.ui.sound` が持つ。読み直すと既定に戻る）
- `create(backend, opts)` が返す入れ物も `readSound`・`writeSound` を持つ（テストのため。`tests/build/storage.test.js` などで試す）
- どの口も例外を外へ出さず、`console.error` も出さない（使えなくても遊べる。`CLAUDE.md`）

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
| `#app[data-screen-unknown="値"]` | 知らない `?screen=` が来たとき。`title` を描いて立てる。`?screen=` がないときも `title` を描く（このときは立てない）。（M2 の T-203〜T-216 では、進行がまだ画面のない局面に進んだときにも立てていた〔「準備中」の受け皿〕。T-217 で受け皿ごと消した。下の「画面の進行」） |
| `<html data-preset="見本名">` | 見本を読み込んで描いたとき（M2 で追加）。既定の状態（見本なし）、知らない見本、知らない画面のときは立てない。`tools/shot.mjs` と e2e が読む |
| `#app[data-preset-unknown="値"]` | 知っている画面に、知らない `?preset=` が来たとき（M2 で追加）。その画面の既定の状態を描いて立てる。知らない画面のときは見本を見ないので立てない |
| `Dopa.ui.addScreen(名前, def)` | 画面の登録口（M2 で追加。下の「画面の登録」） |
| `Dopa.ui.show(名前, data, 見本名)` | 画面を切り替える口（M2 で追加。T-203 の進行が使う） |
| `Dopa.ui.params` | 起動のときに読んだ URL の引数（M2 で追加）。`{ screen, preset, seed, name, selftest, sim }`（`sim` は M3 の T-305 で足した。`selftest` と同じく真偽値〔`?sim` があれば値を見ずに真〕。下の「URL の引数」） |
| `Dopa.ui.hasScreen(名前)` | その画面が登録されているか（M2 の T-203 で追加。進行が、局面に画面があるかを見る） |
| `Dopa.ui.open(名前)` | 画面を既定の状態（`def.data`）で開く（M2 の T-203 で追加。見本は使わない。登録のない名前は例外） |
| `Dopa.ui.game` | 画面の進行（M2 の T-203 で追加。下の「画面の進行」） |
| `Dopa.ui.parts` | 画面に共通の部品（M2 の T-203 で追加。下の「共通の部品」） |
| `Dopa.ui.presets` | 見本の仕組み（M2 の T-204 で追加。下の「見本の仕組み」） |
| `Dopa.ui.timing` | 画面の待ち時間（M2 の T-207 で追加。下の「待ち時間」）。M4 で演出の場面、`wait(name, opts)` の `hold`、`HOLD_RATE`、`holdNames()`、`table()`、`reelBeats()` を足した（T-401〜T-409・T-404。下の「待ち時間」の「M4 で足したもの」と「演出（M4）」） |
| `Dopa.ui.weightCard`・`Dopa.ui.seniorCard` | 画面どうしで使い回す部品（M2 の T-205・T-206 で追加。下の「画面どうしの部品」） |
| `Dopa.ui.book` | 選手名鑑の口（M2 の T-216 で追加。`src/ui/screen-book.js`）。`SORTS`（並べ替えのキーとボタンの言い方 `[{ key, label }]`：`rank` 評価・`best` 最高位・`defenses` 防衛回数・`created` 作成日。表示の並びもこの順）、`DEFAULT_SORT`（`'rank'`）、`order(records, key)`（並べ替えた写しを返す。どれも多い・高い・新しい順、同じなら作成日の新しい順、それも同じなら元の順。最高位の上下は2人を `Dopa.save.summary` にかけて決め、画面に最高位の順の表を持たない）、`current()`（いま描いている名鑑の状態 `{ records, sort, armed, stored, unavailable }`。自己テストが読む。`stored`〔保存を読んで開いたか。真なら「削除」で保存からも消す〕と `unavailable`〔保存が使えないか。真なら `data-no-storage` の1行〕は M3 の T-302 で足した。M4 の T-415 で `deleteFailed`〔保存から消せなかった削除があったか。真なら `data-delete-failed` の1行〕を足した） |
| `Dopa.ui.howto` | 遊び方の口（M2 の T-217 で追加。`src/ui/screen-howto.js`）。`model(config)`：中身の形（節の配列 `[{ key, title, blocks }]`）を返す。DOM に触らず node からも読める（`tests/build/howto.test.js`）。表の数と名前はどれも config から引く（下の「画面ごとの目印」の howto） |
| `Dopa.ui.storage` | 保存の読み書きの1か所（M3 の T-302 で入れた。`src/ui/storage.js`）。`load`・`add`・`remove`・`readLast`・`writeLast`・`create`・`kind`。8節の「保存の読み書き」と「読み書きする先」（D-089）。M4 の T-403 で `readSound`・`writeSound` を足した（8節「音と振動の設定」） |
| `Dopa.ui.sound` | 効果音と振動の1か所（M4 の T-403 で入れた。`src/ui/sound.js`）。下の「効果音と振動」 |
| `Dopa.ui.sim` | `?sim` の画面の口（M3 の T-305 で入れた。`src/ui/screen-sim.js`）。`COUNTS`・`DEFAULT_COUNT`・`PRESET_COUNT`・`SEED0`・`POLICY`・`CHUNK`・`tables`・`format`・`run`・`current`・`data`。下の「`?sim` の画面」 |

### 画面の登録（`src/ui/app.js`。M2 の T-201 で追加）

```js
Dopa.ui.addScreen('画面名', {
  render: function (root, data, ctx) { ... },          // 必須。#app（空にしてある）の中に描く
  data: function (ctx) { return 既定の状態; },          // 省略可。?screen=画面名 だけで開いたときの状態
  presets: { '見本名': function (ctx) { return 状態; } }, // 省略可。?screen=画面名&preset=見本名 の状態
});
Dopa.ui.show(name, data, preset)   // #app を空にし、data-screen を立てて、render(root, data, ctx) を呼ぶ
Dopa.ui.params                     // { screen, preset, seed, name, selftest, sim }（sim は M3 の T-305）
```

- 画面名は英小文字だけ、見本名は英小文字とハイフン（先頭は英小文字）。守らない、`render` がない、見本が関数でない、同じ画面名を2回登録する、のどれも読み込みのときに例外になる
- `ctx` は `{ screen, preset, params: Dopa.ui.params, config: Dopa.config }`。`preset` は見本で開いたときの見本名、ほかは `null`
- `listScreens()` は `addScreen` を呼んだ順（`src/ui/order.json` の読み込みの順）。`listPresets()` は、その順の画面ごとに `presets` のキーの順
- `data` と見本の関数は、開くたびに同じ状態を返す（時刻・固定していない乱数を使わない）。`data` がなければ `render` に `null` を渡す
- `show` と `open` は `data-screen` だけを立て直す。`data-ready`・`data-preset`・`data-screen-unknown`・`data-preset-unknown` は、起動（`Dopa.ui.start`。読み込みが終わったあと1回）が立てたまま。進行（`Dopa.ui.game`）が画面を移すときは、進行が `data-preset`・`data-preset-unknown`・`data-screen-unknown` を外してから描く（下の「画面の進行」）
- `params` の `screen`・`preset`・`seed`・`name` は URL の文字列そのまま（ないときは `null`。`seed` も数にしていない）、`selftest` と `sim` は真偽値（引数があれば値を見ずに真）。自己テストの `ctx.params` にも同じものが渡る
- 画面のファイルは `src/ui/screen-画面名.js`、画面の自己テストは `src/ui/selftest-画面名.js`、CSS は `src/styles/画面名.css`（D-051）。進行は `src/ui/game.js`、共通の部品は `src/ui/parts.js` と `src/styles/parts.css`（T-203。D-057）、見本の仕組みは `src/ui/presets.js`（T-204）、待ち時間は `src/ui/timing.js`（T-207。D-058）、効果音と振動は `src/ui/sound.js`（M4 の T-403）
- 読み込みの順は `src/ui/order.json`：`testapi.js` → `selftest.js` → `app.js` → `parts.js` → `timing.js` → `storage.js`（M3 の T-302 から） → `sound.js`（M4 の T-403 から） → `game.js` → `presets.js` → 画面のファイル（`screen-*.js`。いまは `screen-sim.js` が最後） → 画面の自己テスト（`selftest-*.js`）。画面のファイルどうしでは、部品を出す画面が先（`screen-weight.js` が `screen-classchange.js` より先）。CSS は `src/styles/order.json`：`base.css` → `parts.css` → 画面の CSS

### 画面の進行（`src/ui/game.js`。M2 の T-203 で追加）

ゲームの進行を1か所で持つ。エンジンの状態を持ち、画面からの操作を `Dopa.engine.apply` に渡し、返った状態の phase で画面を選ぶ（4節の表）。使うエンジンの名前は2節と3節のものだけ。

エンジンの局面を描く画面が受け取る状態（`data`）は、全部この形。見本も同じ形で作る。

```js
{ state, view, actions, events }
// state   : エンジンの状態。画面は直接読まず、進めるときに game.act へそのまま返す
// view    : Dopa.engine.view(state)。画面はこれを描く
// actions : Dopa.engine.actions(state)。この中にない操作のボタンは出さない
// events  : この状態に来たときの操作が返したイベント（起動直後や既定の状態は []）
// --- あるときだけ（M2 の T-204・T-206 で追加。D-058）---
// draft   : 見本だけが持つ、画面の入力の初めの値（エンジンの状態に入らない入力）。
//           create は { name, style }、seniors は { ids }（選びかけの先輩）、gym は { armed }（1回押して構えたカードのジムのキー）、
//           titlechoice は { armed }（1回押して構えたボタンの選択肢のキー。'retire' か 'moveUp'。M2 の T-214 で追加）、
//           practice は { stopped, detail }（M2 の T-208・T-210 で追加。stopped：スピンの直後の止まったリールを見せているところ。
//           進行が act の opts.draft で入れる。detail：伸びの内訳を開いたところ。見本だけ）
// saved   : create に渡した保存した選手（Dopa.save の記録の配列）。game.act が次の画面の data へ持ち越す。
//           M3 の T-302 から begin が保存（Dopa.ui.storage.load の records。読めないときは空の配列）を読んで入れる
//           （M2 の本物の起動では保存を読まないのでなかった）
// --- M3 で足したもの（8節の「保存の時と、画面への渡し方」）---
// saveStatus : 局面 result に着いたときの保存の結果（'saved' / 'seed' / 'failed'。保存しなかったら null）。T-302 で入れた。
//              act・proceed が次の画面の data へ持ち越す（honor → result）。見本は書き付けの saveStatus で渡す
// last       : 前回の設定（{ mode, name, style, weightClass, gym, seniors }。game.beginLast で始めたゲームだけ。act・proceed が持ち越す）。
//              T-309 で入れた。階級選択・先輩選択・ジム選択が「前回」の印に読む（game.lastMarks）。見本は書き付けの last で渡す
// --- M4 で足したもの（下の「演出（M4）」「押しっぱなし」）---
// draft.fx   : 見本だけが持つ、演出の段 { stage, step }（演出の途中で止めた見た目を描く。step は省略可）。進行は入れない
//              （進行が描いた画面は、演出を動かして、終わった見た目に着く）。practice は draft.stopped と一緒に書く
// draft.auto : practice だけ。押しっぱなしで次の期の練習に着き、タップなしで続けて回した期の止まったリール（T-404）。
//              進行が act の opts.draft で { stopped: true, auto: true } として入れる。見本は持たない（下の「押しっぱなし」）
```

| 口 | 中身 |
| --- | --- |
| `game.frame(state, events)` | 上の `data` を作る（`events` を省いたら `[]`）。作った `data` は `game.current()` でも読める |
| `game.act(data, action, opts)` | `data.state` に `action` をかけ、返った状態の局面の画面へ移って `{ ok: true }` を返す。`rejected` が返ったら画面を変えずに `{ ok: false, reason }` を返す（例外も `console.error` も出さない）。`opts`（省略可。M2 の T-208 で追加）は `{ screen, draft }`：`screen` があれば、返った局面の画面ではなくその画面に描く（練習の「止まったリール」：スピンのあと、局面が何であっても先に `practice` で結果を見せる）。`draft` があれば、描く `data` に `data.draft` として足す（practice は `{ stopped: true }`） |
| `game.proceed(data, opts)` | `data` の状態とイベントのまま、その局面の画面へ移る（M2 の T-208 で追加）。`act` の `opts.screen` で寄り道した画面から、本来の局面の画面へ進む。エンジンの操作はかけない（乱数も進まない）。新しい `data` は `draft` を持たず、`game.live` が真。`{ ok: true }` を返す。`opts`（省略可。M2 の T-211 で追加）は `act` と同じ `{ screen, draft }`：`screen` があれば、同じ状態とイベントのまま、局面の画面ではなくその画面へもう1つ寄り道する（練習の止まったリール → 試合 `fight`、止まったリールか試合 → ドクターストップの `injury`） |
| `game.doctorStop(events)` | `events` の中のドクターストップ（`injury` のイベントで `effect` が `'retire'`）を返す。なければ `null`（M2 の T-213 で追加）。イベントにある事実を見るだけで、重さから引退かを判定し直さない。下の「ドクターストップの寄り道」 |
| `game.honorable(events)` | `events` の中の勇退（`retired` のイベントで `ending` が `'honorable'`）を返す。なければ `null`（M2 の T-215 で追加）。イベントにある事実を見るだけで、勇退の条件を判定し直さない。進行が、局面 `result` に着いた操作のあとにこれを見て、結果カードの前に `honor` を描く（下の箇条） |
| `game.find(data, test)` | `data.actions` から `test(action)` が真になる操作を1つ返す（なければ `null`）。ボタンを出すかどうかはこれで決める |
| `game.preview(data, action)` | 試しにかけた先の `view` を返す（`rejected` なら `null`）。画面も状態も変わらない（先輩選択の合計など。7節 E3） |
| `game.begin()` | 新しいゲームを作り（シードは下）、最初の局面（`mode`）の画面へ移る。タイトルの「はじめる」。M3 の T-302 から、保存した選手を `create` の `saved` と `data.saved` に渡す（8節「保存の時と、画面への渡し方」。読む先は 8節の `kind()`） |
| `game.beginLast(last)` | 「前回と同じ設定で」（M3 の T-309 で入れた）。前回のモード・名前・スタイルで抽選の結果（局面 `created`）まで進め、`data.last` に `last` を入れる。`last` が `null`・形が違う（`Dopa.ui.storage.cleanLast` が `null`）・操作が `rejected`・`created` に着かないときは `begin()` と同じ（例外を出さない）。8節「保存の時と、画面への渡し方」 |
| `game.lastOf(view)` | その `view` から前回の設定（8節の `last` の形）を作る（M3 の T-309 で追加）。`chooseGym` のあとの view を渡す（`view.mode`、`view.boxer` の `name`・`style`・`weightClass`、`view.gym.key`、`view.seniors[].id`）。`view.boxer` か `view.gym` がなければ `null`。進行が前回の設定を書くときに使う |
| `game.lastMarks(data)` | その `data` の画面で「前回」の印を付けるカードのキーの配列（M3 の T-309 で追加）。局面 `weightClass` は階級のキー、`seniors` は先輩の id、`gym` はジムの種類のキー。`data.last` があり、前回と同じものが `view.choices` にあって、それを選ぶ操作が `actions` にもあるものだけ（消えた先輩・選べない階級・候補に出なかったジムの種類には付けない）。`data.last` がない・ほかの局面なら `[]`。weight・seniors・gym の画面が使う |
| `game.titleData()` | タイトルの data `{ hasLast }`（M3 の T-309 で追加）。`Dopa.ui.storage.readLast()` が読めたときだけ `hasLast` が真（読む先は 8節の `kind()`）。`toTitle()` と、`?screen=` なしで起動したタイトル（`title` の `def.data`）が使う。M4 の T-403 で `sound`（`'on'`・`'off'`。`Dopa.ui.sound.enabled()` が真なら `'on'`）を足した（`{ hasLast, sound }`。下の「効果音と振動」） |
| `game.holding()` | 練習の「スピン」が押しっぱなしになっているか（M4 の T-404 で入れた。下の「押しっぱなし」）。押しっぱなしのあいだ、進行と画面は自動で進む待ち時間と演出の長さを `Dopa.ui.timing.wait(name, { hold: game.holding() })` で聞き、次の期の練習に着いたら練習の画面が続けて回す。止まる画面を描いたら偽（指を離して押し直すまで偽のまま）。王座に挑む試合は、描くあいだ（演出の長さを聞くとき）は真 |
| `game.reelHold(data)` | 練習の止まったリールの演出（`reels`・`zone`）と待ち時間 `practice` に `HOLD_RATE` をかけるか（M4 の T-404 で入れた。PO の決定 D-118）。`data.draft.auto` が真（続けて回した期）で、いま `holding()` が真のときだけ真。押し始め（`pointerdown`）で回した期は、指を押したままでも偽（元の長さ） |
| `game.grip(ev, node, on)` | 練習の「スピン」の押し始め（`pointerdown`）で練習の画面が呼ぶ（M4 の T-404 で入れた）。この押しのあとの本物の click を1回飲む印を立て、`on` が真（進行が描いた練習。`game.live`）なら押しっぱなしを始める。`node` はその「スピン」（指が離れたか・枠の外へ出たかを `node` と `window` の両方で見る） |
| `game.cued(data, type)` | 演出のきっかけがあるか（M4 の T-408 で入れた。PO の決定 D-120。下の「演出（M4）」の「持ち越すきっかけ」）。`data` が live で、`data.events` に `type` のイベントがあるか、待ち行列を進めてその画面に着いたときに持ち越したきっかけが `type` なら真。同じ `data` では1回だけ真（2回目からは偽。同じ data の描き直しでは動かない） |
| `game.toTitle()` | エンジンの外へ出て、`title` を開く（`game.current()` は `null` に戻る）。M3 の T-309 から、`Dopa.ui.show('title', game.titleData(), null)` で描く（前回の設定が読めれば「前回と同じ設定で」が出る。M2 は既定の状態 `def.data`）。局面に `back` がない画面の「戻る」（`mode`）、結果カードの「タイトルへ」、名鑑の「タイトルへ戻る」、遊び方の「戻る」 |
| `game.openOutside(name)` | エンジンの外の画面（`book`・`howto`）を既定の状態（`def.data`）で開く（M2 の T-216 で追加、T-217 で howto も）。`toTitle` と同じく、エンジンの状態を手放し（`game.current()` は `null`）、`memo` を空にし、起動が立てた目印（`data-preset`・`data-preset-unknown`・`data-screen-unknown`）を外してから開く。タイトルの「選手名鑑」「遊び方」が使う。M3 の T-302 で、省略できる2つ目の引数 `data` を足した（`openOutside(name, data)`。渡せば `def.data` の代わりにそれで開く〔`Dopa.ui.show(name, data, null)`。登録のない名前は例外〕。タイトルの「選手名鑑」は保存を読んだ data を渡す。8節「保存の時と、画面への渡し方」） |
| `game.screenFor(phase)` | 局面に対応する画面名（4節の表。画面がまだ登録されていなくても名前を返す。知らない局面は `null`） |
| `game.fresh(preset)` | 新しいゲームの最初の状態（`Dopa.engine.create({ seed })`）。`preset` が真なら、下の「決まったシード」を使う。画面の `data`（`?screen=` で開いたときの既定の状態）は `game.frame(game.fresh(true), [])` で作る |
| `game.seedFor(preset)` | 新しいゲームのシード（下） |
| `game.fixedSeed()` | `?seed=` のシードが使われるときのシード（整数）。使われない（ない・整数として読めない）ときは `null`（M3 の T-302 で追加。`Dopa.ui.storage.kind()` が `'seed'` かを決めるのに見る。8節「読み書きする先」） |
| `game.current()` | 最後に `frame` で作った `data`（検査用） |
| `game.live(data)` | その `data` が、進行が画面を移して描いたもの（`act`・`begin` で来た画面）なら真（M2 の T-207 で追加）。`?screen=` で直接開いた画面の既定の状態と見本は偽。**タップなしで次へ進む画面（`gymrank`、あとの `fight` など）は、これが真のときだけ自動で進む**（K3：`?screen=` で開いた画面は先へ進まない） |
| `game.memo(name)` | 画面だけが持つ入力の控え（`name` ごとの素のオブジェクト。M2 の T-204 で追加）。エンジンの状態に入らない入力を、「戻る」で戻ってきたときに出し直すために使う。`begin`・`toTitle`・`openOutside` で空に戻る。いま使っている名前：`'create'`（入力欄の名前とスタイル）、`'seniors'`（選びかけの先輩の `ids`。ジム選択から戻ったときも残す。PO の判断） |

- シード：`?seed=N` が安全な範囲の整数（負も可）として読めればそれを使う（`game.fixedSeed()`）。読めなければ（`abc`・空・`1.5` など）ないものとする（このとき保存は、本物ではなくそのページのメモリ。8節「読み書きする先」。D-089）。ないときは、`?screen=` で直接開いた画面の既定の状態（`fresh(true)`）は決まったシード（`game.js` の `PRESET_SEED`。見本を固定する印で、ゲームの数値ではない。D-055 (2)）、それ以外（`begin`）は起動のたびに作る（`crypto.getRandomValues`。使えなければ `Math.random`）。`Dopa.ui.params.seed` は文字列のまま
- 画面を移すとき（`act`・`proceed`・`begin`・`toTitle`・`openOutside`）は、起動が立てた `<html data-preset>`・`#app[data-preset-unknown]`・`#app[data-screen-unknown]` を外す（進行で移った先は、もう見本でも知らない画面でもない）。そのあと、局面の画面は `Dopa.ui.show(画面名, data, null)` で、タイトルは `Dopa.ui.show('title', game.titleData(), null)` で（M3 の T-309 から。M2 は `Dopa.ui.open('title')`）、エンジンの外の画面は `Dopa.ui.open(画面名)`（`openOutside` に data を渡したときは `Dopa.ui.show(画面名, data, null)`）で描く
- **勇退の寄り道**（M2 の T-215 で追加）：`act`・`proceed` で局面 `result` に着き、その操作のイベントに `game.honorable(events)` があれば、局面の画面（`result`）の前に `honor` を描く（`opts.screen` があるときは見ない）。`honor` の「次へ」は `game.proceed(data, { screen: 'result' })`（同じ状態とイベントのまま結果カードへ。エンジンの操作はかけない）。勇退でない引退（勧告を受けた、ジムを離れた、自分でやめた、あきらめた、3回目の不合格、ドクターストップ）は `honor` を挟まない
- **どの局面にも画面がある**（M2 の T-217 で「準備中」の受け皿を消した。T-203〜T-216 のあいだは、画面のない局面に進むと `data-screen-unknown="局面の名前"` を立てて「準備中」を出していた）。局面に画面が登録されていなければ、進行は例外を投げる（局面の表と画面の登録の食い違い。作りの誤り）。`listScreens()` は `docs/backlog.md` M2 の「画面の名前」の表の22個と、M3 の T-305 で足した `sim` の23個（`docs/backlog.md` M3 の「画面の名前」。`sim` はエンジンの局面のない画面で、進行は描かない）

#### 1期＝1タップの寄り道（M2 の T-208・T-211・T-213 で入った。D-064・D-070）

`spin` 1回のあと、エンジンの局面は次の期の `term` か止まる局面になっている。画面は、同じ状態とイベントのまま、次の順に寄り道してから局面の画面へ進む（どれもエンジンの操作はかけない）。

1. 練習の止まったリール：`game.act(data, spin, { screen: 'practice', draft: { stopped: true } })`。局面が何であっても、先に `practice` で結果を見せる
2. 試合（その期に `fightStarted` があるとき）：`game.proceed(data, { screen: 'fight' })`。試合のない期は出さない
3. **ドクターストップの寄り道**：その期のイベントに `game.doctorStop(events)` があれば、`game.proceed(data, { screen: 'injury' })`。試合のある期は試合の画面から、試合のない期（練習中の怪我）は止まったリールから。`injury` はドクターストップの形（`data-injury-form="stop"`）で描き、「次へ」で `game.proceed(data)`（局面 `result` の画面 `result`。ドクターストップは勇退ではないので `honor` を挟まない）
4. 局面の画面：`game.proceed(data)`（局面 `term` なら次の期の `practice`、止まる局面ならその画面）

- 止まったリールと、王座に挑む試合以外の試合は、待ち時間（下の「待ち時間」の `practice`・`fight`）のあとタップなしで進む。押せばすぐ進む（1回だけ。二重に進まない）。王座に挑む試合は結果で止まり、「次へ」で進む
- 自動で進むのは `game.live(data)` が真のときだけ（`?screen=` で開いた見本は止まったまま。K3）
- M4 から（T-401・T-402・T-407・T-408）：止まったリール・試合・序列の発表は、画面の演出（下の「演出（M4）」）が終わってから、待ち時間（`practice`・`fight`・`gymrank`）を数える（序列の発表の `gymrank` は段 `announce` のあと。T-408）。演出の途中で押してもすぐ進む（1回だけ）。目印 `data-auto` は、演出の途中も含めて、タップなしで進む道にいるあいだ立つ（PO の決定 D-106 (2)。T-401 から）
- M4 の T-404 から：「スピン」の押しっぱなしで、この寄り道を止める画面まで続けて進む（下の「押しっぱなし」）。1期＝1タップは変わらない（押しっぱなしは、押し始めの1タップで何期も進む）

### 共通の部品（`src/ui/parts.js`。M2 の T-203 で追加）

どの画面からも `Dopa.ui.parts` で使う。ゲームのルールは持たない。見た目は `src/styles/parts.css`。

| 口 | 中身 |
| --- | --- |
| `parts.el(tag, attrs, children)` | 要素を作る。`attrs` の `text` は `textContent`、ほかは属性。`children` は要素の配列 |
| `parts.label(text, attrs)` | ラベル・項目名の `span`（`data-label` を付ける） |
| `parts.backButton(onTap)` | 画面の上の行に置く「戻る」（主ボタンではない。`data-action="back"`） |
| `parts.header(title, onBack)` | 画面の上の行（「戻る」と見出し。見出しは `data-label`・`data-nowrap`）。`onBack` がなければ「戻る」を出さない |
| `parts.confirmGroup(onArm)` | 2回押しの組（M2 の T-207 で追加。T-205 の階級の変更の中から出した。いま使っている画面：gym・classchange・practice〔自分でやめる〕・protest〔あきらめる〕・transfer〔移籍する〕、T-214 から titlechoice〔返上して上へ・勇退する〕と advice〔引退する〕、T-216 から book〔削除〕）。下の「2回押し」 |
| `parts.notice(opts)` | 知らせの画面の形（M2 の T-212 で追加。protest・promote・milestone・injury・transfer、T-214 から titlechoice・advice、T-215 から honor が使う）。下の「知らせの画面の形」。M5 の T-515a で `opts.goal`（目標の1行。`parts.noticeGoal` の戻り）を足した |
| `parts.goalPanel(goal, config, opts)` | 目標の欄（M5 の T-514 で入れた。回45 で書いた）。`goal`（`view.goal`。7節 E36）が `null` なら `null`。`section.gl[data-goal-panel]` の中に、名札（`opts.tag`。「このあと」「次の目標」など。`.gl-tag`）、目標の言い方 `data-goal`（目標のキー。文字は `goal.label`）、距離 `data-goal-left`（`parts.goalLeft(goal, config, opts)` の文字。空なら置かない）、`opts.ladder` が真なら道のり `data-goal-ladder`（段 `data-ladder-step`〔段のキー〕・`data-state`〔`done`・`now`・`next`・`later`〕。高さ 700 以上だけ見せる。CSS `src/styles/parts.css` の `.gl-*`）。`opts.class` は入れ物に足すクラス、`opts.noChance` は `goalLeft` にそのまま渡す（挑戦の声の%を出さない）。使う画面：fight の「このあと」（`.fi-goal`）、promote の「次の目標」（昇格とランカー入り）、`parts.noticeGoal` |
| `parts.noticeGoal(goal, config, opts)` | 知らせの画面の目標の1行（M5 の T-515a で入れた。回45 で書いた）。`parts.goalPanel(goal, config, { tag: '次の目標', ladder: true, class: 'nt-goal', …opts })` に目印 `data-notice-goal` を足したもの。欄ごと**高さ 700 以上だけ見せる**（CSS の `.nt-goal`。それより低い画面の見た目は変えない）。`parts.notice` の `goal` に渡すと、選手の1行（`lead`）の下・`body` の上に入る。引退に向かう画面では画面の側で渡さない。使う画面と渡し方：milestone・transfer・titlechoice・gymrank・classchange（`view.goal`）、injury（ドクターストップの形では渡さない）、protest（3回目の不合格では渡さない。それ以外は、押した先〔もう一度受ける・次へ〕を `game.preview` にかけた先の `view.goal`）、advice（今回断るとジムを離れる形〔`last`〕では渡さない。ほかは `opts.noChance`、言い切りの形〔`hopeless`〕は `opts.tag` を「断って続けるなら」にする。PO の決定 D-170 (3)） |
| `parts.watchLadder(wrap)` | 画面に入れたあと、入れ物の中の道のり（`data-goal-ladder`）の幅を `parts.fitLadder` で測り、表示領域の大きさが変わったら測り直す（入れ物が外れたら止める）。M5 の T-515a で入れた（回45 で書いた）。`parts.noticeGoal` を使う画面が `root.appendChild` のあとに呼ぶ |
| `parts.keyLabel(labels, key)` | キーごとに決まった言葉の表（config の `reasonLabels`・`introLabels` など。D-059・7節 E30）から `key` の言葉を引く（M3 の T-308 で追加。D-090）。`key` がない（`undefined`・`null`）・`'none'`・表に自分の項目として持っていない値（`toString`・`__proto__` なども）のときは表の `none` の言葉、表に `none` がなければ空文字（表そのものがないときも空文字）。ゲームのルールは持たない（引くだけ）。いま使っている画面：transfer（`config.gymTransfer.reasonLabels`）と injury（`config.injury.introLabels`）。protest の札は `none` のない表 `config.career.proTest.resultLabels` を `data-result` のキーで直接引く |
| `parts.noticeFx(wrap, opts)` | 知らせの画面（止まる画面）の演出の1つの段の進め方（M4 の T-409 で入れた。T-408 の継承の瞬間と同じ形を、injury・honor・protest・promote で使う）。`opts` は `{ stage, cssVar, enter(frozen), leave() }`（`stage` は段の名前で `data-fx` の値・`Dopa.ui.timing` の場面の名前、`cssVar` は長さを渡す CSS 変数の名前〔`--fx-…`〕、`enter` は段の DOM を足す〔`frozen` は見本で止めて描くとき真〕、`leave` はそれを外して演出のない描き方と同じ DOM に戻す。どちらも省略可）。戻り値の `show()`（見本：段で止めた見た目にして `data-fx` を立てる）、`play(done)`（進行が描いた画面：`timing.wait(stage)` のあいだ演出を見せ、終わったら `finish()` して `done()`。長さが 0 なら何もせず `false`）、`finish()`（演出を終えた見た目にする。`data-fx`・`data-fx-live`・入れ物の `style` を外す。演出の途中で押したとき）、`running()`。入れ物の `style` 属性は演出のあいだだけ長さの CSS 変数を持つ |
| `parts.once(fn)` | `fn` を1回だけ呼ぶ関数を返す（M4 の T-409 で入れた。演出の締めくくりの音を1回だけ鳴らす） |
| `parts.goalLeft`・`parts.comebackText`・`parts.fitLadder`・`parts.matchCard`・`parts.oddsChip` | M5・M6 で入れた部品（`goalLeft`・`fitLadder` は M5 の T-514、`matchCard` は T-610、`comebackText`・`oddsChip` は T-611）。中身は下の「M6 で入った画面の目印」の表の「部品」の行と、`parts.js` の注 |
| `parts.phrases(text, attrs)` | 説明の文を、読点・句点（「、」「。」）のあとで区切った折れない箱に分けた `span` を返す（M4 の T-410 で入れた。持ち越しの3）。外側は `span.phrases`（`attrs` は外側の属性。`text` は使わない）。読点・句点の箱は `.phrase`（`display:inline-block`。次の字が行の頭に来てはいけない字〔「、」「。」「）」「」」「・」「ー」、小さい字、「%」など〕なら区切らない）。箱の中は語のまとまりの小箱 `.phrase-word`（これも折れない箱。言葉の表を持たず、字の種類で分ける：ひらがなと行の頭に来てはいけない字は前の小箱に付け、ひらがな・閉じ括弧・中黒・コロン・読点・句点のあとで分け、開き括弧の前で分けて次の字と同じ小箱にする。「」『』の中と、漢字・カタカナ・数字の並びの中では分けない）。箱と箱、小箱と小箱のあいだに `<wbr>`（`textContent` は文のまま）。箱と箱のあいだでだけ折れ、箱が1行の幅より長いときだけ小箱のあいだで折れる。**行を詰める形**（M4 の T-411。PO の決定 D-122 (1)）：`attrs.class` に `phrases-fill` を足すと、分け方は同じまま、読点・句点の箱を折れてよい箱（`display: inline`）にし、小箱のあいだで折る（行の数を増やせない狭い欄で、箱の区切りだけで折ると行が欄の幅より手前で終わるとき。gym の説明の1行とジムのひとこと、protest の注意の文の本体）。**終わりの箱**（M4 の T-412）：文の終わりに丸ごと置きたい短い文（protest の括弧書き「（名鑑に残る）」、injury の回復力の1行のいまの値「（いま A 72）」）は、画面の側で、本体の `phrases` のあとに `<wbr>` をはさんで目印 `data-phrase-tail` の折れない箱を1つ置く。見た目は `src/styles/parts.css` の `.phrase`・`.phrase-word`・`.phrases-fill`。advice の `.ad-phrase`（T-217）は替えていない（基準画像が変わるため）。使う画面：howto・sim（T-410。sim の `.sm-end-name`・`.sm-end-title` の中も）、gym〔行を詰める形〕・seniors〔ふつうの形〕（T-411）、protest〔本体は行を詰める形〕・injury〔ふつうの形〕（T-412）、mode の説明 `.mode-card-note`〔ふつうの形。`word-break: auto-phrase` をやめた〕と book の削除の失敗の1行（T-415）。検査の道具は下の「画面側の目印」の「説明の文の折れの検査の道具」。小箱の分け方が送りがなの付いた複合語（「受け｜皿」）を割る件は M5 に回した（PO の決定 D-125。`docs/backlog.md` M5 の持ち越し「見た目の仕上げ（M4 から）」の2。分け方の決まりは D-124 (3)）→ **M5 の T-506b で送りがなの決まりを入れた**（下の「`parts.phrases` の M5 の書き足し」）。練習の指標名の箱（`data-phrase`。T-406）はこの部品ではなく practice の中の作り（下の「画面ごとの目印」の practice） |

**`parts.phrases` の M5 の書き足し**（回45 で PM が書いた。実装 `src/ui/parts.js` のとおり。宿題の「PM（回45 の api.md）」の回37・38・39 の行）：

- 呼び方は `parts.phrases(text, attrs, opts)`。**`opts.joinNumbers`**（M5 の T-513 の差し戻しで入れた）：数で始まる語の小箱を前の小箱に付ける（「あと｜1期」「あと｜2回断ると」のように数の前で折らない）。省けば今までの分け方。使う所：practice のピンチの1行 `.pr-danger-label`
- **送りがなの決まり**（M5 の T-506b。D-124 (3)・D-172 (2)・D-175）：「前に漢字のない1字の漢字＋助詞でない1字のひらがな」のあとの漢字の前では、小箱を分けない。助詞は「の・が・を・に・は・と・も・で・へ・や」。「前に漢字のない」は、その漢字が文の頭か、漢字でない字のあと。例：「受け皿」「効き方」「選び方」「回し終えると」「比べ直す」は分けない、「能力の｜才」（「の」は助詞）・「出場し｜続ける」（「場」の前に漢字がある）は分ける。同じ決まりで「連体形＋名詞」（1字の漢字＋1字のひらがな＋漢字）もつながる。例の正は `tests/build/phrases.test.js`
- **M5 で `parts.phrases` にした文**（形は「詰める」＝ `phrases-fill`、「ふつう」＝ `phrases` だけ。T-506c・T-506d の文の CSS からは `word-break: auto-phrase` を外した。語の途中で折れないのは小箱で守る）：

| タスク | 画面と入れ物 | 形 |
| --- | --- | --- |
| T-513 | practice のピンチの1行 `.pr-danger-label`（`joinNumbers`） | ふつう |
| T-515b | titlechoice の防衛が苦しいの言葉 `.tc-odd-danger`（`data-danger-label`） | ふつう |
| T-610 | fight の決着のあとの一言 `.fi-after-text`（`data-after-comment` の中） | ふつう |
| T-506 | gymrank の立場のひとこと `.gr-note`・決まりの1文 `.gr-rule`、classchange のどんなときの変更 `.cc-reason`（構えたときの文も）、book の上限の知らせ `.bk-full` | 詰める |
| T-506c | create のスタイルの特徴 `.create-style-note`、created の特殊能力の説明 `.created-perk-note`、weight の凡例 `.weight-legend`、weight と classchange のペナルティ `.wc-penalty`（`Dopa.ui.weightCard`）、result の名鑑に残らないわけ `.res-save-note`、book の保存が使えない1行 `.bk-no-storage` | 詰める |
| T-506c | book の0人の文の2行 `.bk-empty-line`（2つの文を別の行のまま。T-217） | ふつう |
| T-506d | milestone の特殊能力の説明 `.ms-note`、transfer のひとこと `.tr-note`・注意の文 `.tr-confirm-note`（構えたときの文も）、titlechoice の注意の文 `.tc-note`（構えたときの文も）、advice の注意の文 `.ad-note`（構えたときの文も） | 詰める |
| T-506d | transfer の話が来たわけ `.tr-reason`、advice の言い切り `.ad-hopeless`・理由 `.ad-reason-text`、honor の花道の文 `.hn-farewell` | ふつう |

- 替えていないもの：advice のせりふ `.ad-line` は前の `.ad-phrase`（T-217）のまま。result の階級とジムの履歴 `.res-fact-wrap` は名前ごとの箱 `.res-chip`（T-217）のまま
- seniors の相性の倍率（T-506b。PO の決定 D-176 (2)）：倍率 `.sn-affinity-rate`（`data-nowrap`。「×0.9」など）は、相性の言い方 `.sn-affinity-label .phrases` の**最後の `.phrase-word` の中**に置く（`textContent` は「言い方＋×倍率」）。1行に入らない幅では、倍率は最後の小箱と一緒に次の行へ回り、倍率だけが行に残らない。カードの高さは増やさない。倍率のない相性（`rate` が `null`）は置かない。seniors の自己テストは22件（全画面に共通の15件と、画面の7件。T-506b で「相性の倍率が言い方の最後の小箱と一緒に並び、倍率だけが行に残らない」を足した）
- 検査の道具は下の「画面側の目印」の「説明の文の折れの検査の道具」（`ui.phraseFill`・`ui.phraseText`・`ui.phraseArmed`）
- **中黒の決まり**（M7 の T-708 の回13d2）：片仮名と片仮名のあいだの「・」のあとでは小箱を分けない（海外の相手の名前「レナト・オカンポ」を折らない）。ほかの「・」（「高校・C級」）のあとでは今までどおり分ける

#### 能力の帯とシート（`parts.abilityBand`・`parts.sheet`。M7 の T-725 で足す。**まだ**。D-198 (5)・D-199）

T-725（先輩の確認）で最小の形を作り、T-710b（能力のシート）と T-711〜T-714 が使い回す。先輩に関わる言葉・ボタン・条件を部品の中に書かない。

```js
parts.abilityBand(abilities, { title, small })   // 7能力の小さな帯。要素を返す
// abilities は [{ key, label, value, rank }]（view.abilities・E49・E57 のどれでも。余分な項目は読まない）
// title はだれの能力かの見出し（省略可）。small は狭い所の2行の形

const s = parts.sheet({ name, title, body, foot, guard, dismiss, onClose })   // 重ね出し（モーダル）
s.open(); s.close(); s.isOpen(); s.node
// body は中身（ここだけが縦に動く）、foot はいつも見える下の段（合計とボタン）
// guard が真なら、開いた時から notice の守り（500ms）のあいだ、シートの中のタップを捨てる
// dismiss が真なら、閉じるボタンと外側のタップでも閉じる（T-710b で使う。T-725 は偽。作るのは T-710b でよい）
```

- どちらも `state` に触らない。`null` の値（分からない伸びしろなど）は受け取らない・書かない
- シート：`role="dialog"`・`aria-modal`・見出しで名前。開くと焦点が中へ、Esc で閉じると開いたボタンへ戻る。後ろの画面は押せず、送れない。安全領域の中に収まる。開いているあいだ、主ボタン `data-primary` はシートの中の1つだけが見える扱い（「主ボタンがちょうど1つ」の自己テストが、開いた形でも成り立つ）
- 自動の進みと押しっぱなしを止めるのは T-710b で足す（先輩の画面は自動で進まない）
- 目印：帯 `data-ability-band`（中に `data-ability`）、シート `data-sheet="名前"`・後ろの幕 `data-sheet-backdrop`

#### 2回押し（`parts.confirmGroup`。M2 の T-205 で入り、T-207 で共通の部品にした。D-058）

企画書 V1「取り返せない選択は2回押し」。どれを2回押しにするかは、画面が view を見て決める（部品はゲームのルールを持たない）。

```js
const group = Dopa.ui.parts.confirmGroup(onArm);   // onArm(button)：構えたときに画面が呼ばれる（注意の文を替えるなど）
group.add(button, fire, confirm)  // ボタンを組に入れる。confirm が真なら data-confirm を付ける
group.arm(button)                 // 押さずに構えた状態にする（見本で「1回押したところ」を描く。onArm も呼ぶ）
group.disarm()                    // 組の構えを全部外す
group.armed()                     // 構えているボタン（なければ null）
```

- `confirm` でないボタンは、1回押すとすぐ `fire()`（操作をかける）
- `confirm` のボタン（`data-confirm`）は、1回目で `data-armed` が立つ（局面も画面も移らない。`onArm(button)` が呼ばれる）。構えているボタンをもう一度押すと `fire()`
- 組のほかの `confirm` のボタンを押すと、構えが移る（前のボタンの `data-armed` は外れる）。確認の要らないボタンを押せば、その操作がかかる
- **構えても画面の高さを変えない**。注意の文を替えるときは、画面の側で高さを取っておく。替えた注意の文には `data-armed-text` を付ける。構えが別のボタンに移ったら、前のボタンの注意の文は元に戻す（注意の文が画面に1つだけのときは、移った先の文に替える）
- `data-confirm` のボタンは、いちばん下の行に置かない（下の「画面側の目印」）
- 見本の「1回押したところ」は、画面が `data.draft.armed` を読んで `group.arm(button)` で構える（gym:confirm・gym:town-confirm はジムのキー、titlechoice:confirm は選択肢のキー `'retire'`〔T-214〕、book:delete は構えた選手の id〔T-216。名鑑の既定の並びで先頭に来る選手〕）

#### 知らせの画面の形（`parts.notice`。M2 の T-212 で追加。D-070）

```js
const n = Dopa.ui.parts.notice({ name, title, tone, lead, goal, body, upper, primaryText, primaryAction });
// goal：目標の1行（parts.noticeGoal の戻り。省略可。M5 の T-515a で足した。高さ 700 以上だけ見える）
n.wrap      // 画面の入れ物（.nt と .nt-<name>。tone があれば .nt-tone-<tone>）。#app に入れるのは画面の側
n.primary   // いちばん下の主ボタン（data-primary。data-action は primaryAction〔省くと next〕）。押したときの動きは画面の側で付ける
```

- 並び（上から）：見出し（`parts.header`。「戻る」はない）→ `lead`（選手の名前と級などの1行。`data-lead`。省略可）→ `goal`（目標の1行 `data-notice-goal`。省略可。M5 の T-515a。上の「共通の部品」の `parts.noticeGoal`）→ `body`（中身。`data-body`。上下のまん中）→ `upper`（主ボタンの上の段のボタンと注意の文。`data-upper`。省略可。2回押しのボタンはここに置く。企画書 V1）→ 主ボタン
- ゲームのルールは持たない（中身は画面が view と config から作って渡す）。見た目は `src/styles/parts.css` の `.nt-*`（中の事実の行 `.nt-facts`・`.nt-fact` も共通）
- 知らせは読む画面なので、タップなしでは進まない
- **操作をかけるのは1回だけ**（injury の「次へ」は T-213、protest の主ボタンと上の段のボタンは T-225、transfer の「断って残る」と「移籍する」の2回目は T-226、titlechoice と advice の主ボタンと上の段のボタン〔2回押しは2回目〕は T-214、honor の「次へ」は T-215）：一度 `game.act`・`game.proceed` をかけたら、画面が替わるまでもう一度押しても操作をかけない。画面がもう入れ替わっていたら（入れ物が `#app` から外れていたら）何もしない。`rejected`（`{ ok: false }`）が返ったら、画面は変わらないので止めを外す（もう一度押せば操作をかける）。2回押しの1回目（構えるだけ）は操作ではないので数えない。e2e の流れのテスト（`flow double press`・`flow transfer double`・`flow protest rejected unlock`・`flow transfer rejected unlock`）が確かめる
- 知らせの画面の形を使わない画面にも、同じ「1回だけ」の止めがある（M2 の T-215〜T-217）：結果カードの「もう一度遊ぶ」と「タイトルへ」（どちらか1回）、名鑑の「タイトルへ戻る」、遊び方の「戻る」、名鑑の「削除」の2回目（もう消えたカードでは何もしない）。e2e の流れのテスト（`flow titlechoice double`・`flow advice double`・`flow honor`・`flow result buttons`・`flow book delete`・`flow book title`・`flow howto title`）が確かめる

#### 見本の仕組み（`src/ui/presets.js`。M2 の T-204 で追加。D-058）

K4（見本は、本物のエンジンに決まったシードと操作の並びを渡して作る。状態を手で書かない）の仕組み。**DOM に触らず、node からも読める**（`tests/build/presets.test.js` が vm で読む。`frame`・`forScreen`・`defaultFor` だけは `Dopa.ui.game` を使う）。届かない書き付けは、作るときに例外になる。

```js
Dopa.ui.presets.define(画面名, 見本名 | null, 書き付け)  // 見本を1つ書く（null は ?screen=画面名 だけで開く既定の状態）
Dopa.ui.presets.build(画面名, 見本名, opts) -> { state, events, draft, saved, saveStatus, last, steps }  // saveStatus は M3 の T-302、last は T-309 で足した（書き付けになければ null）
Dopa.ui.presets.frame(画面名, 見本名, ctx) -> data         // 画面に渡す data（game.frame の形。draft・saved・saveStatus・last があれば足す）
Dopa.ui.presets.forScreen(画面名) -> { 見本名: (ctx) => data }  // addScreen の presets に渡す（書いた順）
Dopa.ui.presets.defaultFor(画面名) -> (ctx) => data            // addScreen の data に渡す
Dopa.ui.presets.list() -> [{ key, screen, preset, spec }]     // 表の全部（テストが読む）
Dopa.ui.presets.longName(state) -> 8文字の名前                 // suggestName の名前をつないで nameMaxLength 文字で切る
Dopa.ui.presets.LONG                                          // draft.name に書くと8文字の名前に置き換える印
Dopa.ui.presets.seniorRecords(n) -> [record]                  // 見本の「保存した選手」（下）
Dopa.ui.presets.SENIOR_PLANS                                  // その作り方の表
Dopa.ui.presets.bookData(見本名 | null) -> { records, draft?, stored?, unavailable? }  // 名鑑の見本の data（M2 の T-216 で追加。下）
Dopa.ui.presets.BOOK_PRESETS                                  // 名鑑の名前のある見本 ['some', 'full', 'delete', 'no-storage']（no-storage は M3 の T-302 で足した。M4 の T-415 で 'delete-failed' を足した）
```

書き付けの形：

| 項目 | 中身 |
| --- | --- |
| `seed` | 整数。省くと呼び出し側のシード（画面では `game.seedFor(true)`。`?seed=` があればそれ）。**書き付けにシードがある見本は `?seed=` に従わない** |
| `mode` | 省略可。あれば最初に `{ type: 'chooseMode', mode }` をかける |
| `saved` | 省略可。`Dopa.engine.create` の `saved`（配列か、配列を返す関数。関数なら開くときに呼ぶ） |
| `steps` | 操作の並び。1つずつ `Dopa.engine.apply` にかける（`rejected` が返ったら例外）。`createBoxer` で `name` を省くと `suggestName(state, 0)` の名前（8文字の見本では8文字の名前）。繰り返しは `{ repeat: 操作 \| (view, actions) => 操作, until: (view, events) => 真偽, max: 回数 }`（`max` 回で届かなければ例外） |
| `until` | 止める条件。`{ phase: '局面' }` か `(view, events) => 真偽`。最後に着いていなければ例外 |
| `expect` | 省略可。狙った状態か（`(view, events) => true \| '理由'`）。違えば例外 |
| `longName` | 省略可。真なら選手の名前を8文字にする（`?name=long` と同じ。名前はいつも渡すので、乱数の進み方は変わらない） |
| `draft` | 省略可。画面だけが持つ入力（`data.draft`）。オブジェクトか、`(view, events) => オブジェクト`。`name` に `LONG` を書くと8文字の名前。M4 から、演出の途中の見本は `fx: { stage, step }` を書く（下の「演出（M4）」） |
| `saveStatus` | 省略可（M3 の T-302 で追加）。画面に渡す `data.saveStatus`（8節「保存の時と、画面への渡し方」）。見本は本物の保存をしないので、保存できなかった形を見せるときに書く（`result:not-saved` は `result` の既定と同じ書き付けに `saveStatus: 'failed'`） |
| `last` | 省略可（M3 の T-309 で追加）。画面に渡す `data.last`（前回の設定。8節の `last` の形）。オブジェクトか、`(view, events) => オブジェクト`（止めたあとの view とイベントから作る）。作るたびに写しを渡す（`seniors` の配列も写す）。「前回と同じ設定で」で始めたゲームの形を見せるときに書く：`weight:last`（`weight` と同じ選手で前回の階級がウェルター級）、`seniors:last`（`seniors:full` と同じ20人で、前回の先輩が1人目〔8文字の名前〕・3人目と、もう保存にいない id〔消えた先輩。印が付かないことを見本で見せる。D-094 (3)〕）、`gym:last`（`gym` と同じ候補で前回のジムの種類が根性ジム） |

- 時刻・固定していない乱数を使わない。同じ書き付けとシードなら、何度作っても同じ状態（K3）
- 見本の「保存した選手」：`seniorRecords(n)` は、`SENIOR_PLANS`（決まったシード・スタイル・進め方の表）で本物のエンジンを引退まで回し、`Dopa.save.toRecord` で作った記録の先頭 n 件（上限 `config.storage.maxBoxers`）。作成日時 `createdAt`（8節）は決まった日時を1件ごとに1日ずつ進めたもの。1ページの中では1回だけ作って控え、呼ぶたびに写しを返す。先輩選択（T-206）と名鑑（T-216）が同じものを使う
- 名鑑の見本（T-216）：名鑑はエンジンの局面のない画面なので、上の書き付け（エンジンの操作の並び）には入れず、`bookData` で作る。data の形は `{ records: [保存の記録], draft: { armed, sort } | なし }`（`draft.sort` は並べ替えのキー。省けば評価）。`book`（既定）は0人、`book:some` は `seniorRecords(5)`（王座経験者3人と王座なし2人）、`book:full` は上限の `config.storage.maxBoxers` 人（8文字の名前を含む）、`book:delete` は `book:some` の5人で、既定の並びの先頭の選手を構えたところ、`book:no-storage`（M3 の T-302）は `{ records: [], stored: false, unavailable: true }`（保存が使えないときの0人）。`stored`・`unavailable` は 8節「名鑑の開き方」。`book:delete-failed`（M4 の T-415）は、`book:some` の5人から既定の並びの先頭の1人を消した4人と、削除の失敗の1行（`draft: { deleteFailed: true }`）
- 演出の途中の見本（M4）：書き付けの `draft` に `fx: { stage, step }` を書く（下の「演出（M4）」の表の15個）。`fx` のない見本は、演出が終わった見た目
- バランスの値を動かすと、見本のシードが別の状態に着くことがある（そのときは `tests/build/presets.test.js` が落ちる。シードを探し直す。`docs/backlog.md` M2 の申し送り）

#### 待ち時間（`src/ui/timing.js`。M2 の T-207 で追加。D-058）

タップなしで次へ進む画面の待ち時間（見せ方の長さ。ゲームの数値ではない）を、**`src/ui/timing.js` の1か所にまとめる**（M4 の演出の入口）。DOM に触らず、node からも読める。

```js
Dopa.ui.timing.wait(name) -> ミリ秒     // その場面の待ち時間（表の値 × 倍率）。知らない名前は例外
Dopa.ui.timing.after(name, fn) -> cancel // 待ち時間のあとに fn を1回呼ぶ。cancel() を呼ぶと fn は呼ばれない
Dopa.ui.timing.setScale(k)              // 待ち時間の倍率（既定 1。0 以上の数。0 なら次の一巡りですぐ）。ほかは例外
Dopa.ui.timing.scale() -> k             // いまの倍率
Dopa.ui.timing.names() -> [name]        // 場面の名前の一覧
Dopa.ui.timing.reduced() -> 真偽         // 動きを減らす設定（prefers-reduced-motion: reduce）か。node では false（M2 の T-208 で追加）
```

- 場面：`gymrank`（序列の発表を出してから次へ進むまで。1800ms。押せばすぐ進む）、`practice`（練習でスピンを押して止まったリールを見せてから、次の期か止まる画面へ進むまで。1600ms、動きを減らす設定では 600ms。押せばすぐ進む。M2 の T-208 で追加）、`fight`（試合の結果を見せてから、次の期か止まる画面へ進むまで。2400ms、動きを減らす設定では 900ms。押せばすぐ進む。アマの大会・ふつうの試合・防衛戦。王座に挑む試合は自動で進まないので使わない。M2 の T-211 で追加）
- 動きを減らす設定のときは、短い値を持つ場面だけ短くする（いまは `practice` と `fight`。序列の発表は読む文があるので短くしない）。`setScale` の倍率はどちらの値にもかかる
- **e2e は `setScale` で待ち時間を短く・長くして確かめる**（例：`page.evaluate(() => Dopa.ui.timing.setScale(0))`）
- 自動で進むのは、`game.live(data)` が真のときだけ（上の「画面の進行」）

M4 で足したもの（T-401〜T-409 が演出の場面を、T-404 が `hold` を足した。D-103。**演出の長さも、このファイルの1か所に置く**。画面のファイルと CSS のファイルに演出の長さの数を書かない。CSS のアニメーションの長さは、この値を JS から CSS 変数〔下の「演出（M4）」の目印の表〕で渡す）：

```js
Dopa.ui.timing.wait(name, opts) -> ミリ秒       // opts は省略可。{ hold: true } で、場面が holdNames() にあれば HOLD_RATE もかける（T-404）
Dopa.ui.timing.after(name, fn, opts) -> cancel  // opts は wait と同じ（T-404）
Dopa.ui.timing.HOLD_RATE                        // 0.5（押しっぱなしのあいだの待ち時間の倍率。PO の決定 D-100 (4)）
Dopa.ui.timing.holdNames() -> [name]            // HOLD_RATE をかける場面の名前の一覧（T-404。下の表）
Dopa.ui.timing.table() -> { 場面: { normal, reduced } }  // 表の値そのもの（倍率をかけない。reduced がない場面は null。T-401）。テストが読む
Dopa.ui.timing.reelBeats() -> { plain: 1, huge: 2 }       // 場面 reels の中の拍の重み（1本が止まるまでの拍の数。T-401。D-106 (3)）
```

- 演出の場面（どれも動きを減らす設定の短い値 `reduced` を持ち、`reduced` は `normal` より小さい。M4 の完了条件「`prefers-reduced-motion` で演出が短くなる」）。**動きを減らす設定では、演出の場面はどれも 0**（演出を出さず、終わった見た目をすぐ描く。PO の決定 D-106 (1)・D-114 (1)）。値は各タスクの dev-ui が決めて報告し、qa が F2 と照らして合格を出したもの（ミリ秒。倍率をかける前）：

| 場面 | 画面 | タスク | `normal` | `reduced` | `hold` | 長さの中身 |
| --- | --- | --- | --- | --- | --- | --- |
| `reels` | practice | T-401 | 1400 | 0 | かける（続けて回した期だけ。D-118） | 7本が順に止まり終えるまで。拍に分け、1本が止まるまでの拍の数は `reelBeats()`（特大以上〔`config.reel.hugeTierFrom` 以上〕は溜めて2拍、ほかは1拍）。最後の1本のあとに1拍おいて終わる |
| `zone` | practice | T-401 | 900 | 0 | かける（同上） | ドパゾーンに入る光（リールが止まり始める前。段の順は zone → reels。D-106 (3)） |
| `round` | fight | T-402 | 450（T-704 で 300 から） | 0 | かける | ラウンドの行が1行出る間隔。行は1R から順に出て、最後の行のあと1間隔おいて決着が出る（段 rounds の長さは行の数 × round） |
| `ko` | fight | T-402 | 1750（T-704 で 1000 から） | 0 | かける | KO勝ちの光（決着が出てから光り終えるまで） |
| `koLoss` | fight | T-704 | 800 | 0 | かける | KO・TKO で負けた試合の、自分が倒れる段（段の名前は `ko` のまま。光も集中線も出さず、音 `ko` も鳴らさない） |
| `belt` | fight | T-407 | 2400 | 0 | かける（D-114 (2)） | ベルトを巻く場面（光を含む。決着のあと、KO勝ちなら光 ko のあと。D-113） |
| `defended` | fight | T-407 | 1400 | 0 | かける（D-114 (2)） | 防衛の演出（決着のあと、KO勝ちなら光 ko のあと） |
| `draw` | created | T-408 | 1800 | 0 | かけない | 体格と初期能力の項目（身長・リーチ・適性階級・7能力・総合・特殊能力の順）が、この長さを項目の数で割った間隔で1つずつ出終えるまで（最後の項目のあと1間隔） |
| `genius` | created | T-408 | 1600 | 0 | かけない | 天才型の金色（段 draw のあと、「天才型」の札が金色に光り終えるまで） |
| `announce` | gymrank | T-408 | 900 | 0 | かけない（D-119 (1)） | 立場の札が出るまで（`gymrank` の待ち時間は、このあとに数える） |
| `inherit` | milestone | T-408 | 2400 | 0 | かけない | 継承の瞬間（先輩の名前と顔） |
| `doctorStop` | injury | T-409 | 2600 | 0 | かけない（D-121 (3)） | ドクターストップの静かな演出（画面が静かに沈み、言葉が出て、もとの静かな見た目に戻るまで。光らせない） |
| `honor` | honor | T-409 | 3000 | 0 | かけない（D-121 (3)） | 勇退の花道（花道の光と花びら、花道の文と引退の形、通算の記録が1行ずつ出終えるまで） |
| `reveal` | protest | T-409 | 1800 | 0 | かけない（D-121 (3)） | プロテストの合格（受けて合格・免除）の、札の前の溜めから合格の札が出るまで（溜めは前の部分。不合格は溜めを置かない。D-121 (2)） |
| `rise` | promote | T-409 | 1400 | 0 | かけない（D-121 (3)） | 昇格・ランキング・王座挑戦の声の札が上がるまで |

- `hold` をかける場面（`holdNames()`。timing.js の `HOLD_SCENES`）は `practice`・`fight`・`reels`・`zone`・`round`・`ko`・`belt`・`defended` の8つと、あとで足した `stakes`・`card`・`skill`・`koLoss`（押しっぱなしの道の待ち時間と、同じ道の演出。PO の決定 D-100 (4)・D-107・D-108・D-114 (2)）。`gymrank` と `announce` は読む文があるのでかけない（D-117 (1)・D-119 (1)。変えるなら `HOLD_SCENES` に1語足すだけ。M5 で device-check を見て決める）。止まる画面の演出（`draw`・`genius`・`inherit`・`doctorStop`・`honor`・`reveal`・`rise`）もかけない。練習の止まったリール（`reels`・`zone`・`practice`）は、続けて回した期だけ `hold` を渡す（`game.reelHold(data)`。D-118）。`hold` がない・偽なら今と同じ値
- 倍率（`setScale`）と動きを減らす設定の値には、そのうえで `HOLD_RATE` をかける（0 は 0 のまま）
- いまの場面（`gymrank` 1800〔`reduced` なし〕・`practice` 1600/600・`fight` 2400/900）の値と、動きを減らす設定の扱い（序列の発表は短くしない）は変えていない
- 確かめ：`tests/build/presets.test.js` が場面ごとに `reduced >= 0 && reduced < normal` を見る（T-420 の qa がわざと壊して落ちることを確かめた）。e2e の演出のテスト（`fx`・`fx-notice`・`fx-notice2`・`hold`・`sound` の5ファイル）が、演出が動く設定と動きを減らす設定で `wait()` が `table()` の値と同じで後者が小さいことを確かめる

#### 連打の守り（`timing.guard`・`game.entering()`。M7 の T-702〔2532dd5〕・T-719〔9433b33〕・T-720〔ee7ffa4〕で入れた。D-188 (2)・D-189・D-195 (3)・D-196）

勢いの連打で、試合や知らせを見ないまま通り過ぎないようにする。守りのあいだのタップは捨てる（あとで勝手に進まない）。**何も押さないときの時間と、必要なタップの数は変わらない**。

- `Dopa.ui.timing.guard(name, opts, fn)`：呼んだ時から数え、守りが明けたら真を返す関数を返す。`fn`（省略可）は、守りが明けた時に1回呼ばれる（守りが0ならその場で）。長さ（ミリ秒）は `timing.js` の1か所：

| 名前 | 長さ | 数え始め |
| --- | --- | --- |
| `verdict` | 800 | 試合の決着の字が出てから |
| `enter` | 250 | 別の画面から替わってから（練習と試合） |
| `notice` | 500 | 知らせと選ぶ画面・結果カードが描かれてから |
| `halt` | 500 | リールを止め切ってから（自然に止まった時も） |

- `{ hold: true }` は `HOLD_RATE` 倍。動きを減らす設定でも短くしない。`setScale` の倍率は1までしかかけない（0 なら守りなし）。`names()`・`table()` には入らない。押しっぱなしで半分になるのは、`enter` と、ふつうの試合・防衛戦の `verdict` だけ（王座に挑む試合の `verdict`・`notice`・`halt` は半分にしない）
- `Dopa.ui.game.entering()`：入れ替わりの守りのあいだか（`enter`・`notice`）。`enter` は画面の名前が変わったときに数え始め、同じ画面の描き直し（スピンの前 ⇔ 止まったリール）では数え直さない。`?screen=` で直接開いた画面には守りがない。e2e は、着いてすぐ押す所で、これが偽になるまで待つ

**試合**（進行が描いたプロの試合）：

- 演出が動いているあいだ、最下段の主ボタン「次へ」（`.fi-next`）は `data-fx-pending` が付き、**場所を取ったまま見えず、押せない**（`click` が届いても何も起きない）。画面のほかの所を押しても進まない
- **飛ばすボタン** `data-action="skip"`（`.fi-skip`）：見出しの行の右端（押せる範囲44px 以上、字は13px 以上）。演出が動いているあいだだけある。ふつうの試合・防衛戦は決着の段へ、王座に挑む試合は演出を終えた形へ進む。画面は移らない。ふつうの試合・防衛戦は決着が出た時に、王座に挑む試合は演出が終わった時に、押したらその時に消える。入れ替わりの守り `enter` のあいだは効かない
- **字は「スキップ」、読み上げの名前は「試合をスキップ」**（T-728 で「早送り」から替える。D-198 (5)。**まだ**）。字の右に、CSS で描いた先へ飛ぶ印（`aria-hidden`。文字の「▶」は端末で絵文字になることがあるので使わない）。テストは字ではなく `data-action="skip"` で探す
- 「次へ」が出るのは、`verdict` の守りが明けた時。王座に挑む試合は、それに加えて演出が終わった時。1回で進む。アマの大会と、動きを減らす設定は演出がないので、飛ばすボタンもなく、「次へ」は描かれて 800ms で出る

**止まったリール**：演出のあいだのタップは、リールを止め切るだけ（まだ鳴っていない停止の音は、いちばん大きい格の1回だけ）。`halt` の守りが明けてから、1回で進む。守りのあいだ、ボタンの見た目は変えない。自動の待ちは止め切った時から数える。

**知らせと選ぶ画面・結果カード**（T-719。D-189 (3)・D-190 (4)・D-192・D-193 (2)）：

- 守り `notice` が効く画面（14）は `src/ui/game.js` の `NOTICES` の1か所：`gymrank`・`protest`・`promote`・`milestone`・`injury`・`honor`・`gym`・`transfer`・`seniors`・`weight`・`titlechoice`・`advice`・`classchange`・`result`。画面のファイルには書かない
- 効く操作：その画面のすべてのタップ。進行が、守りのあいだの `click` を window の capture で捨てる（押した瞬間ではなく、離して `click` になった時に見る）。中を送る操作は止めない
- 数え始め：進行がその画面を描くたび。**同じ名前の画面が続くときも数え直す**。`toTitle`・`openOutside` で出た先には持ち越さない
- 押しっぱなしの道（タップなしの進み）は変えない

#### 画面どうしの部品（M2 の T-205・T-206 で追加。D-058）

ある画面のファイルが出し、ほかの画面も使う部品。ゲームのルールは持たない。出す画面のファイルを、使う画面より先に読み込む（`src/ui/order.json`）。

| 口 | 置き場所 | 中身 |
| --- | --- | --- |
| `Dopa.ui.weightCard` | `screen-weight.js`（`screen-classchange.js` も使う） | 階級のカードの中身。`columns(config)`（列の見出し。列の名前と順は `config.weightClassTraits`。T-221 で `columns()` と `METERS` から替わった）、`body(config, choice, { kg, current })`（階級名・札・3つの違いのバー〔列は `config.weightClassTraits`〕・ずれのペナルティ）、`penaltyText(config, choice)`、`koText(rate)`、`position(config, key, value)`（全階級の中の位置 0〜1） |
| `Dopa.ui.seniorCard` | `screen-seniors.js`（名鑑 T-216 が `bestOf`・`recordText`、勇退 honor と結果カード result〔T-215〕が `recordText` を使う） | 先輩のカードの言い方。`bestOf(config, key, label)`（`{ label, champion }`。`label` は呼ぶ側が渡す最高位の表示名〔先輩選択は `view.choices[].bestTitleLabel`、名鑑は `Dopa.save.bestTitleLabel(key)`〕、`champion` は `key` が王座か。T-221 で引数が替わった）、`recordText(record)`（N勝N敗N分 NKO）、`percent(rate)`、`perkOf(config, key)`、`affinityOf(config, choice)`、`primaryText(count)` |

#### 安全領域（M7 の T-701 で入れた〔682fd93〕。D-187 (1)・D-189 (1)）

- `env(safe-area-inset-*)` を書くのは `src/styles/base.css` の `#app` だけ
- 使える縦の範囲は `Dopa.ui.area()` → `{ top, bottom, height, view }`（`top`・`bottom` は表示領域の上端からの位置、`height` は安全領域を引いた高さ、`view` は表示領域の高さ）。ページが縦に越えているかは `Dopa.ui.tooTall()`。画面のファイルは `innerHeight` を直接測らない
- 画面の CSS で高さに使ってよい書き方は、`vh`・`dvh`・`(min-height: Npx)`・`(max-height: Npx)` だけ（`src/ui/app.js` がここから安全領域の分を引く。ほかの書き方は `tests/build/safe-area.test.js` が落とす）
- 安全領域を与えて撮る口：`node tools/shot.mjs --safe 上,下`（例 `59,34`）
- practice：`data-ab-wide="open"` は、内訳を開いて行が散るあいだだけの2段の行。そのとき `data-omit` に `ab-compact` は入らない（空文字のことがある）

#### 試合の舞台（`src/ui/ring.js`。M7 の T-704 で入れた試作〔2a0b884〕。D-191。T-714・T-715 で作り直す）

- `Dopa.ui.ring(own, opponent)`（名前2つ）→ `{ node, round(ms, n, r), ko(ms, z) }`。`r` は `fightRound` のイベント、`z` は 1（相手が倒れる）か −1（自分が倒れる）
- 段 `rounds`・`skill`・`ko` のあいだだけ、`.fi-head` の中に `.rg`（`node`）を出し、段が終わると取り除く。止まった形には残らない。KO負けも段 `ko` を通る（長さは `koLoss`）。アマの大会と、動きを減らす設定では出さない。置く高さが 110px に足りなければ隠す
- **舞台いっぱいの白い光は、KO勝ちの決着の1回だけ**（D-191。見るのは `tests/flow/ring.test.js`）
- 段の途中の形を撮る口：検査用の1枚だけ `?fx=段:step:百分率`、`node tools/shot.mjs --fx 段:step:百分率`

### 演出（M4。T-401・T-402・T-407・T-408・T-409。D-100・D-103・D-104。T-422・T-423 の帯も。M4 の記録で済んだ形にした。D-128）

M4 の完了条件（`docs/dev-plan.md` 4節）「各演出の状態のスクリーンショットがある」「`prefers-reduced-motion` で演出が短くなる」「1期＝1タップが成り立っている」を、K3（見本は動かない）と e2e の許容0画素のまま満たすための決まり。演出のタスクの完了条件は `docs/backlog.md` M4 の「演出のタスクの共通の決まり（F1〜F9）」。

- **演出が終わった見た目は、今の見た目と同じ**：`draft.fx` のない見本と既定の状態は、演出が終わった見た目を描く（いまの基準画像のまま。見た目を変えるのは `docs/backlog.md` M4 の割り当て表の「見た目を変える画面」に書いたものだけ）
- **演出の段 `data.draft.fx`**：見本だけが持つ `{ stage, step }`（`stage` は段の名前〔下の表〕、`step` は段の中の進み〔省略可。表に書いたものだけ使う〕）。画面はこれを読み、その段で止まった見た目を描く（時間で動かない。K3）。見本の書き付けの `draft` に書く（9節「見本の仕組み」。practice は `draft: { stopped: true, fx: {…} }`）。進行（`game.act`・`proceed`）は `fx` を入れない
- **目印 `data-fx="段の名前"`**：画面の入れ物（`#app` の直下の、画面の外側の要素）に、演出の途中を見せているあいだ立てる。`draft.fx` の見本では立ったまま、進行が描いた画面では演出が終わったら外す。演出のない画面と、演出が終わった画面には立たない
- **動くのは進行が描いた画面だけ**：演出を動かすのは、`game.live(data)` が真で、その画面に来た操作のイベント（`data.events`）に、下の表の「きっかけ」があるとき。序列の発表・継承の瞬間・プロテスト・昇格は、きっかけのイベントを出した操作のあと、待ち行列を進めて（知らせの画面の「次へ」で）その画面に着いたときも動く（PO の決定 D-120。下の「持ち越すきっかけ」。画面は `game.cued(data, type)` で聞く）。`?screen=` で開いた見本と既定の状態、「戻る」で戻ってきた画面、同じ画面の描き直しでは動かない。終わらない動き（無限のアニメーション）を入れない
- **長さ**：`Dopa.ui.timing` の演出の場面（上の「待ち時間」の M4 の表）。動きを減らす設定（`timing.reduced()`）では短い値。`setScale(0)` なら次の一巡りで終わる（e2e が使う）
- **押したとき**（上の「連打の守り」が先に効く）：試合は、飛ばすボタン（`data-action="skip"`）だけが先へ進める。止まったリールは、途中のタップでは止め切るだけ（T-720）。序列の発表では、演出の途中で押すとすぐ次へ進む（1回だけ。二重に進まない）。止まる知らせの画面では、演出の途中で押すと演出を終えた見た目にして `data-fx` を外すだけで、画面は移らない（次の1回で進む）。押しっぱなし（下）のあいだは、止まる画面で止まる
- **自動で進む待ち時間は、演出が終わってから数える**（上の「1期＝1タップの寄り道」）
- **音と振動**：演出の区切りで `Dopa.ui.sound.play(名前)` を呼ぶ（下の「効果音と振動」。T-401・T-402・T-407 の分は T-403 がつないだ。T-408・T-409 は自分でつないだ）。振動は KO勝ちと王座戦の勝利だけ
- 画面のゲームのルールは増やさない：何を見せるかはイベントと config で決まっている（`docs/backlog.md` M4 の持ち越しの18）。演出の順と長さだけを画面が持つ。足りない事実があれば「エンジンに足してほしいもの」

| 画面 | きっかけ（`data.events` の中） | 段（`draft.fx.stage`。`step`） | 場面（`timing`） | 演出の途中の見本 | タスク |
| --- | --- | --- | --- | --- | --- |
| `practice` | `reelStopped`（止まったリール `draft.stopped`）・`zoneEnter` | `reels`（`step`＝止まったリールの本数 0〜6）・`zone` | `reels`・`zone` | `practice:spinning`（`reels`、3本が目安）・`practice:big-stop`（`reels`、特大以上が止まった瞬間）・`practice:zone-in`（`zone`） | T-401 |
| `fight` | `fightRound`・`fightResult`（KO勝ちの光は `config.fight.results` の行の `ko` が真で `outcome` が `'win'`。7節 E34） | `rounds`（`step`＝出たラウンドの行の数）・`ko` | `round`・`ko` | `fight:rounds`（2R まで）・`fight:ko-win` | T-402 |
| `fight` | `titleWon`・`titleDefended` | `belt`・`defended` | `belt`・`defended` | `fight:belt`・`fight:defended` | T-407 |
| `created` | `boxerCreated` | `draw`（`step`＝出た項目の数）・`genius` | `draw`・`genius` | `created:drawing`・`created:genius-gold` | T-408 |
| `gymrank` | `rankAnnounced`（`data.events` の中、または持ち越し。D-120） | `announce` | `announce` | `gymrank:announce` | T-408 |
| `milestone` | `perkInherited`（`data.events` の中、または持ち越し。`view.current.inherited` がある節目だけ。D-120） | `inherit` | `inherit` | `milestone:inherit` | T-408 |
| `injury`（ドクターストップの形） | `injury`（`effect: 'retire'`） | `doctorStop` | `doctorStop` | `injury:stop-fade` | T-409 |
| `honor` | `retired`（`ending: 'honorable'`） | `honor` | `honor` | `honor:walk` | T-409 |
| `protest` | `proTestResult`（同上。持ち越しは T-409 から。不合格は溜めを置かず演出なし。D-121 (2)） | `reveal` | `reveal` | `protest:reveal` | T-409 |
| `promote` | `promoted`・`challengeOffered`（promote の画面が読んでいるイベント。持ち越しは T-409 から） | `rise` | `rise` | `promote:rise` | T-409 |

- **持ち越すきっかけ**（M4 の T-408・T-409。PO の決定 D-120。`src/ui/game.js` の「持ち越すきっかけ」）：エンジンは序列の発表（`rankAnnounced`）・継承（`perkInherited`）などのイベントを、待ち行列にその画面を積んだ操作のときに出す。前に別の知らせがあると、その画面には知らせの「次へ」で着き、着いた操作のイベントにきっかけがない。そこで進行が、きっかけを当たる局面に着くまで持ち越す。対応：`rankAnnounced` → 局面 `rankAnnounce`（gymrank）、`perkInherited` → `milestone`（`view.current.inherited` がある節目だけ）、`proTestResult` → `proTest`（protest）、`promoted` → `promote`（kind が class・ranked）、`challengeOffered` → `promote`（kind が challenge）。`act` のたびに、(1) 着いた局面が対応の局面で、操作が `back` でなければ、持ち越していた同じきっかけを1つ下ろして描く data に付ける（`game.cued` が読む）、(2) 操作のイベントにきっかけがあり、着いた局面がそれに当たる画面でなければ持ち越す、(3) 当たる局面が待ち行列（`view.queue`）にもうないきっかけは捨てる。`proceed` は持ち越しを変えない。`begin`・`beginLast`・`toTitle`・`openOutside` で空にする。保存には入れない。選手作成の抽選（`boxerCreated`）は決定のすぐあとに着くので持ち越さない（created は `data.events` を見る）。ドクターストップと勇退は、きっかけを出した操作の data のまま寄り道で着くので持ち越さない
- **演出の中の目印**（各タスクの dev-ui が決めて報告し、qa が合格を出したもの。どれも演出のあいだだけ立ち、演出が終わった DOM は演出のない描き方と同じ〔F3〕。長さの CSS 変数は、演出のあいだだけ入れ物の `style` 属性で渡す）：

| 画面 | 入れ物 | 演出の中の目印 | 長さの CSS 変数 | タスク |
| --- | --- | --- | --- | --- |
| `practice` | `.pr` に `data-fx="zone" \| "reels"`・`data-fx-live`（進行が動かしているあいだ） | 回っているリール `data-spin`（計測・伸び・印・役の格を出さない）。止まった瞬間のリール `data-stop="plain" \| "big" \| "huge" \| "super"`（大より下・大以上・特大以上・超特大以上。境目は `config.reel` の `bigTierFrom`・`hugeTierFrom`・`superFrom`。画面に格の表を持たない）。特大以上のリールの止まる前の溜めの拍に `data-tease`（予告の光。止まったあとは段 reels が終わるまで `data-stop` のまま光る）。能力一覧の行の差の欄は止まるまで `data-fx-pending`（高さと位置は変えない）。ゾーンの札 `data-fx-banner="zone"`。7本は `config.abilityKeys` の並び（上の段の左から）に1本ずつ止まる。`data-auto` は演出の途中から立つ（D-106 (2)） | `--fx-beat`（1拍）・`--fx-zone`（ゾーンの光）・`--fx-spin`（回り始めから止まり終えるまで） | T-401 |
| `fight` | `.fi` に `data-fx="rounds" \| "ko" \| "belt" \| "defended"`・`data-fx-live` | ラウンドの行のまだ出ていないもの `data-fx-pending`、いちばん新しい行 `data-fx-new`。結果の箱と伸びは決着まで `data-fx-pending`。KO勝ちの光 `data-fx-flash="ko"`（プロの試合で、`fightResult.result` の行の `ko`〔7節 E34〕が真かつ `outcome` が `'win'` のときだけ）。ベルト・防衛の重ね `data-fx-scene`（中にベルトの絵 `data-belt-art`〔aria-hidden〕、`data-scene-title`〔王座名〕・`data-scene-class`〔階級〕・`data-scene-defenses`〔「N度目の防衛」〕・`data-scene-opponent`・`data-scene-opponent-role`〔指名挑戦者など〕）。帯の `data-band-before`（下の行） | `--fx-round`・`--fx-ko`・`--fx-belt`・`--fx-defended` | T-402・T-407・T-422 |
| `created` | 入れ物に `data-fx="draw" \| "genius"`・`data-fx-live` | 抽選の項目 `data-draw-item`（値は `data-draw-value`）。まだの項目は `data-fx-pending`（値は「？」に伏せ、特殊能力は行ごと伏せる。visibility で場所は取ってある）、いちばん新しい項目に `data-fx-new`。天才型の札（`[data-genius]`）も段 draw のあいだ伏せる。金色の重ね `data-fx-scene="genius"`（金色の枠・光の帯・札の光）と星 `data-fx-star`（1つずつの小さな SVG。名前の字・「天才型」の札・スタイルの字の箱を描いたあとに測り、重ならない所〔名前と札のあいだに1つ、スタイルの右の帯に残り〕に、名前の枠の縁の内側に置く。最大4つ、入らなければ枠の右下に小さな星を1つ〔0にしない〕。星の大きさと間は `screen-created.js` の定数〔画面の飾りの寸法。config に置かない〕。T-415 で4か所の固定から替えた） | `--fx-draw-item`（1項目の間隔）・`--fx-genius` | T-408・T-415 |
| `gymrank` | `data-fx="announce"`・`data-fx-live` | 効き方の表と決まりの1文は札のあとまで `data-fx-pending`（visibility で伏せる。場所は取ってある）。札の光の輪と光の筋 `data-fx-scene="announce"`（`.gr-burst`） | `--fx-announce` | T-408 |
| `milestone` | `data-fx="inherit"`・`data-fx-live` | 継承の場面 `data-fx-scene`（中に、受け継いだ数 `data-inherit-count`、先輩ごとの行 `data-inherit-row`・`data-inherit-from`〔先輩の id〕・`data-inherit-name`〔名前〕・`data-inherit-perk`〔特殊能力〕・顔の絵 `data-face`） | `--fx-inherit` | T-408 |
| `injury`（ドクターストップの形） | `data-fx="doctorStop"`・`data-fx-live`（`parts.noticeFx`） | 静かに沈む地は入れ物の `::before`（`src/styles/injury.css`。光らせない） | `--fx-doctor-stop` | T-409 |
| `honor` | `data-fx="honor"`・`data-fx-live`（`parts.noticeFx`） | 花道の光と花びら `.hn-walk[data-fx-scene="honor"]`（入れ物の中、中身の後ろ）。花道の文 → 引退の形 → 通算の記録の順に出す行のまだのものは `data-fx-pending`（見本は通算の記録が前の半分〔切り上げ〕まで出たところ） | `--fx-honor` | T-409 |
| `protest` | `data-fx="reveal"`・`data-fx-live`（`parts.noticeFx`） | 札の前の溜め `.pt-drum[data-fx-scene="reveal"]`、まだの札は `data-fx-pending`。不合格は溜めを置かない（`data-fx` が立たず、音 `revealFail` を1回） | `--fx-reveal` | T-409 |
| `promote` | `data-fx="rise"`・`data-fx-live`（`parts.noticeFx`） | 札が上がる残像の帯 `.pm-lift[data-fx-scene="rise"]`、まだの札は `data-fx-pending` | `--fx-rise` | T-409 |

- **王座戦・防衛戦に KO・TKO で勝った期は、KO の光とベルト（防衛）の場面を両方出す**。順は rounds → ko → belt（防衛は defended）。KO の光は決着の一部、ベルトはそのあとの締めくくり（PO の決定 D-113。M4 の記録でこの行を直した〔回4 は「ベルトの場面を優先する」と書いていた〕。D-128）。王座を失った（`titleLost`）ときは光らせず、ベルトを出さない。KO の光のあとのベルトの長さ（合わせて約3.4秒）は device-check で見て、長ければ M5 で ko を短くする案を検討する（D-114 (2)）
- **試合の帯は、決着を出す前は試合前の値**（PO の決定 D-109。T-422 で入れ、T-407 も使った）：fight の段 `rounds`（T-407 は決着の前に段を足していないので、王座戦・防衛戦も段 `rounds`）を描くあいだだけ、帯 `[data-band]` を `fightResult.beforeFight`（7節 E35）の値で描き、帯に目印 `data-band-before` を立てる（見本 `fight:rounds` では立ったまま）。決着（結果の箱）を出す時に `view` の値で描き直し、`data-band-before` を外す。決着のあとの段（`ko`・`belt`・`defended`）と終わった見た目、演出のない描き方（動きを減らす設定、`setScale(0)`、演出の途中で押して終えたとき）は `view` の値。`beforeFight` のない試合（アマの大会・試合のない期）は今までどおり `view`。帯を作る所は1つで、画面は試合前の値を計算しない。新しい timing の場面はない
- **練習の帯も、試合のある期の止まったリールのあいだは試合前の値**（PO の返事 D-111 (2)。M4 の T-423 で入れた。D-115）：practice の止まったリール（`data-step="stopped"`。T-401 の段 `reels`・`zone` の途中と、止まり終えたあとの待ちを含む）で、その期の `fightResult` に `beforeFight` があるときだけ、帯の試合に関わる項目（戦績・KO の数・順位の札・連勝・王座までの距離の段階と次の目標・王座の札・無敗の色）を `beforeFight` で描き、帯に `data-band-before` を立てる。期の呼び方・年齢・級・ジムの種類と名前・序列・年齢の印・王座名の前の階級名は今までどおり `view`。止まったリールのあいだは、動きを減らす設定・`setScale(0)`・内訳を開いたときも試合前の値のまま（練習の画面の中では試合後の値に描き直さない。試合後の値は次の fight の画面の決着で出る）。スピンの前（`data-step="ready"`）・試合のない期・アマの大会の期は `view` で、`data-band-before` は立たない。帯を作る所は1つで、画面は試合前の値を計算しない（T-422 と同じ作り）。新しい timing の場面はない。`data-band-before` が立つのは、fight の決着を出す前の段と、この練習の止まったリールだけ

### 効果音と振動（`src/ui/sound.js`、`Dopa.ui.sound`。M4 の T-403 で入れた。D-100 (2)(3)・D-103）

企画書18節「効果音は Web Audio でその場で鳴らす」、8節「KO勝ちと王座戦の勝利で…対応端末では振動させる」。効果音と振動の入口は、この1か所（PM が決めたこと〔M4〕の7）。外部の音のファイル、`<audio>`、data URL の音を使わない。音の高さ・長さ・振動の型は `sound.js` の中に置く（見せ方の値で、ゲームの数値ではない。`Dopa.ui.timing` と同じ扱い）。読み込みの順は `storage.js` のあと、`game.js` の前。

```js
Dopa.ui.sound.NAMES -> [名前]                 // 効果音の名前の一覧（26個。どの名前をどこで鳴らすかは下の表）
Dopa.ui.sound.enabled() -> 真偽                // いまの設定（音と振動。ページの中で1つ）。読み込みのとき Dopa.ui.storage.readSound() で決める（null なら config.sound.initial）
Dopa.ui.sound.setEnabled(on) -> 'saved' | 'seed' | 'failed'  // 設定を変え、Dopa.ui.storage.writeSound に書く（戻り値はその結果）。書けなくてもページの中の設定は変わる
Dopa.ui.sound.play(name)                       // 効果音を1つ鳴らす。鳴らせないときは何もしない（例外も console.error も出さない。知らない名前だけは例外）
Dopa.ui.sound.vibrate(name)                    // 振動（'ko'：KO勝ち、'title'：王座戦の勝利 の2つだけ。ほかの名前は例外）
Dopa.ui.sound.trace() -> [{ type, name, result }]  // 検査用：読み込みからの play・vibrate の記録の写し（type は 'sound'・'vibrate'）。時刻は入れない。新しいほうから 20000 件まで
```

- `result`：`'played'`（鳴らした・`navigator.vibrate` に渡した）、`'off'`（設定が「なし」）、`'locked'`（最初のタップの前）、`'unsupported'`（Web Audio・`navigator.vibrate` がない、作るのに失敗した）
- **設定が「なし」なら、音を作らず（AudioContext を作らない）、振動もしない**（PO の決定 D-100 (3)：1つの切り替えで両方）
- **最初のタップより前は鳴らさない**：`navigator.userActivation` があればその `hasBeenActive` が偽のあいだ、なければページで最初の `pointerdown`・`keydown` の前は、AudioContext を作らず `'locked'`（ブラウザの決まり。e2e の `guard` はこれを「操作なし」に固定する。対照は `guard({ active: true })`）。AudioContext は鳴らせるようになって最初に鳴らすときに1つだけ作る
- 振動は `navigator.vibrate` があるときだけ。KO勝ち（7節 E34）と王座戦の勝利（`titleWon`）だけで呼ぶ（企画書8節）
- 画面と進行は、演出の区切りと主ボタンで `play` を呼ぶだけ（鳴らすかは `sound.js` が決める）。ゲームのルールは持たない
- 止まっている AudioContext（`suspended`）は、鳴らすときとタップのたびに起こす（`resume`。iPhone などはタップの中でないと起きない）。T-404 から、指を離したとき（`pointerup`・`touchend`・`click`）にも起こす。AudioContext を「最初の click で作る」に変えるかは M5 で決める（PO の決定 D-117 (2)。device-check 30）
- 音の名前と鳴らす所（M4 の T-403・T-408・T-409 で dev-ui が決め、qa が合格を出したもの。どれも進行が描いた画面〔きっかけのあるとき〕で鳴らし、見本では鳴らさない）：

| 名前 | 鳴らす所 | タスク |
| --- | --- | --- |
| `spin` | 練習の「スピン」を押したとき | T-403 |
| `reel`・`reelBig`・`reelHuge`・`reelSuper` | 止まったリールの演出で、リールが1本止まる（止まり方の格 plain・big・huge・super。段 reels） | T-403 |
| `zone` | ドパゾーンに入る光（段 zone） | T-403 |
| `round` | 試合のラウンドの行が1行出る（ダウンのない行。段 rounds） | T-403 |
| `downOpp`・`downOwn` | 相手がダウンした行（自分のダウンが同じ行にあってもこちら）・自分だけがダウンした行 | T-403 |
| `win`・`lose`・`draw` | 決着が出る（結果の箱の `data-tone` が win〔KO勝ちの光のないとき〕・lose・draw）。`draw` は試合の引き分け（D-121 (1)） | T-403 |
| `ko` | KO勝ちの光（段 ko）。あわせて振動 `ko` | T-403 |
| `belt` | 王座戦の勝利のベルトの場面（段 belt）。あわせて振動 `title` | T-403 |
| `defended` | 防衛の成功の場面（段 defended） | T-403 |
| `toggle` | タイトルの「音と振動」を「あり」にしたとき（鳴ることを確かめられるように。完了条件の外で dev-ui が足し、PO が受け入れた） | T-403 |
| `drawItem`・`drawDone` | 選手作成の抽選の結果で項目が1つ出る（段 draw）・項目が出そろった（天才型でない選手の締めくくり）。試合の引き分けの `draw` と名前を分けた（PO の決定 D-121 (1)。`tests/build` に音の表のキーの重なりを見つけるテストがある） | T-408・T-409 |
| `genius` | 天才型の金色の演出（段 genius。天才型の締めくくり） | T-408 |
| `announce` | 序列の発表で立場の札が出る（段 announce） | T-408 |
| `inherit` | 継承の瞬間（段 inherit） | T-408 |
| `doctorStop` | ドクターストップの静かな演出の始め（段 doctorStop。低く短い1音） | T-409 |
| `honor` | 勇退の花道の始め（段 honor） | T-409 |
| `reveal`・`revealFail` | プロテストの合格（受けて合格・免除）の札が出る時（溜めのあと。段 reveal）・不合格（溜めを置かず、描いたときに1回） | T-409 |
| `rise` | 昇格・ランキング・王座挑戦の声の札が上がる始め（段 rise） | T-409 |

- **演出のない描き方でも締めくくりの1音**：動きを減らす設定・`setScale(0)` でも、進行が描いた画面では、いちばん大事な1音（と振動）を描いたときに1回鳴らす（練習：いちばん格の大きい止まり方の音〔ゾーンに入った期は先に `zone`〕。試合：`belt` > `defended` > `ko` > 決着の音。抽選の結果：`genius` か `drawDone`。序列の発表：`announce`。継承：`inherit`。知らせの演出〔T-409〕はその段の音）。演出の途中で押して先へ進んだときは残りの音を鳴らさない（止まる画面の演出〔T-409〕は、まだ鳴らしていなければ押したときに鳴らす。`parts.once`）。アマの大会も演出のない描き方
- 振動の型（ミリ秒。振る・止める・振る…。`navigator.vibrate` に渡す）：`ko` は `[80, 50, 160]`、`title` は `[120, 60, 120, 60, 320]`。T-408・T-409 の演出には振動を足していない（F7）
- タイトルの切り替え（9節 title の目印）：data の `sound`（`'on'`・`'off'`）を出し、押すと表示と逆の値で `setEnabled` を呼んで切り替えの見た目だけを替える（画面を移さない）。`?screen=title` の既定と見本 `title:returning` は `sound: config.sound.initial`、見本 `title:sound-off` は `sound: 'off'`（見本は開くたびに同じ。K3）。`?screen=` なしの起動と `toTitle()` は `game.titleData()` の `sound`。切り替えの中のいまの言い方（`config.sound.states` の「あり」「なし」）の要素に目印 `data-sound-state`。設定の保存は 8節「音と振動の設定」（`dopaken.v1.sound` に `'on'`・`'off'`）

### 押しっぱなし（M4 の T-404。企画書17節「押し続けると次の期も続けて回る」・V2「押し続けの連続は試合を越える」。D-100 (4)・D-103。M4 の記録で済んだ形にした。D-128）

- **押した瞬間に回る**：練習の「スピン」は押し始め（`pointerdown`）で回す（そのとき練習の画面が `game.grip(ev, node, on)` を呼ぶ）。1回押して離すのは今と同じ1期（`click` で2回目を回さない。二重に回らない）
- **押しっぱなし**：指が「スピン」に触れたまま（`game.holding()` が真）のあいだ、止まったリール → 試合（アマの大会・ふつうの試合・防衛戦）→ 序列の発表 → 次の期の練習、と自動で進み、次の期の練習に着いたら、タップなしで続けて回す（その期のスピンに `draft.auto`。上の「画面の進行」の data の注）
- **待ち時間は半分。ただし続けて回した期から**（PO の決定 D-118）：押しっぱなしのあいだ、自動で進む待ち時間と同じ道の演出は `Dopa.ui.timing.wait(name, { hold: … })` で `HOLD_RATE` 0.5 をかける（場面は上の「待ち時間」の `holdNames()`：`practice`・`fight`・`reels`・`zone`・`round`・`ko`・`belt`・`defended`）。練習の止まったリール（`reels`・`zone`・`practice`）は、続けて回した期（`draft.auto`）だけ半分にする（`game.reelHold(data)`）。押し始めで回した期の止まったリールは、指を押したままでも元の長さ（動きを減らす設定でも同じ。1回押して離すのは今と同じ1期、を守るため）。その期の後の場面（試合・序列の発表）は、描く時点の `holding()` で決める（1回押しなら、その時点では離れている）。序列の発表の `gymrank` と `announce` は半分にしない（読む文があるため。D-117 (1)・D-119 (1)）
- **必ず止まる**：描いた画面が、押しっぱなしの道（practice・fight・gymrank）にないとき（止まる局面：プロテスト・昇格・王座を獲ったあとの選択・引退勧告・節目のまとめ・重い怪我・移籍の話・階級の変更・ドクターストップ・勇退・結果カード）と、`#app` の直下の入れ物に `data-stop` が立っているとき（王座に挑む試合）、押しっぱなしを止める（`holding()` は偽。指を離して押し直すまで偽のまま、次の期の練習でも回らない）。王座に挑む試合は、描くあいだ（演出の長さを聞くとき）は `holding()` が真なので、ベルトなどの演出も半分になる
- **押したことにしない**：`grip` を呼んだ押しのあとは、次の `pointerdown`・`keydown` まで、本物の click（`isTrusted`）を1回飲む（`window` の capture で止める）。押し始めで回したあとの click が、描き直した画面（止まったリールの「スピン」や、止まる画面のボタン）を押したことにならない。プログラムの `click()`（`isTrusted` が偽）は飲まない
- **離す**：その押しの `pointerup`・`pointercancel`・`touchend`・`touchcancel`（`window` と押した node の両方で見る。押した node が画面から外れても、iPhone などはその node にだけ届くことがあるため）、指が押し始めの「スピン」の枠の外へ出る、ページが隠れる（`visibilitychange`）・フォーカスを失う（`blur`）、`begin`・`toTitle`・`openOutside`、のどれかで押しっぱなしは終わる。いまの期の寄り道（止まったリールの自動で進む待ち）は今のまま続き、次の期の練習は「スピン」の前（`data-step="ready"`）で止まる
- `?screen=` の見本では、押しっぱなしでも先へ進まない（K3。`grip` の `on` が偽）
- 押しっぱなしのあいだは、長押しのメニュー（`contextmenu`）と文字の選択（`selectstart`）を止める。CSS は `.pr-spin` の `touch-action`・`user-select`・`-webkit-touch-callout`（`src/styles/practice.css`）。実機の手ざわりは device-check 31〜36
- e2e の通しのテスト（`through.e2e.mjs`）の `press()` は、「スピン」を押すあいだだけ倍率を1にする（倍率0のときの、押しの click を飲む仕組みとの取り合いの手当て。確かめる中身は同じ。T-404 の qa が確かめた）

### 画面側の目印（自己テストが読む）

| 目印 | 中身 |
| --- | --- |
| `data-primary` | その画面でふつうに進む主ボタン（企画書 V1）。**どの画面にも、見えているものがちょうど1つ**（全画面に共通の自己テスト「主ボタンがちょうど1つある」。M2 の T-203 で追加） |
| `data-confirm` | 2回押しのボタン（引退する・勇退する・返上する・削除・確認の要るジムなど）。押せるボタンに付ける。いちばん下の行に置かない（上の「2回押し」） |
| `data-armed` | 2回押しのボタンを1回押して構えたところ（M2 の T-205 で追加）。組の中で立つのは1つだけ。立っても画面の高さは変わらない |
| `data-armed-text` | 構えたときに替えた注意の文（M2 の T-205 で追加）。構えが別のボタンに移ったら、前のボタンの文からは外れる |
| `data-nowrap` | 1行で見せる文字（能力名など）。折れたら不合格 |
| `data-name` | 選手の名前。`"clip"` は末尾を「…」で省いてよい小さな枠 |
| `data-label` | ラベルと項目名（能力名、カードの見出し、項目名、ボタンの文字など）。その要素と子孫のうち文字を持つ見えている要素は、CSS の `--fs-label`（13px）以上（企画書 U6。全画面に共通の自己テスト「ラベルと項目名が13px以上（U6）」。M2 の T-203 で追加）。`button` と `[role="button"]` は、目印がなくても同じに見る |
| `data-allow-overflow` / `data-allow-scroll` | はみ出し／縦に1画面の検査から外す（意図したものだけ） |
| `.scroll`（クラス） | 中だけが縦に動く箱（縦に動いてよい画面 `seniors`・`result`・`book`・`howto` が使う。`docs/backlog.md` M2 の「画面の名前」の「縦」）。箱の中の要素は「縦に1画面に収まる」で比べない（箱そのものは比べる）。V1 は箱の枠で切って見る（下） |
| CSS の `--tap-min`・`--fs-min`・`--fs-label` | タップする場所の最小（44px）、文字の最小（12px。企画書 U6）、ラベルと項目名の文字の最小（13px。企画書 U6。M2 の T-203 で追加） |

全画面に共通の自己テスト「いちばん下のボタンが主ボタン（V1）」の数え方（`src/ui/selftest.js`。M2 の T-216・T-217 で変えた。D-077 (3)）：

- 見るのは、見えていて押せるボタン（`button`・`[role="button"]`）のうち、表示領域に入っているもの。そのうち、いちばん下の行にあるものが `data-confirm` なら不合格（主ボタン自身は数えない）
- `.scroll` の箱の中のボタンは、箱の枠で切って見る（T-216）：箱の外にはみ出して丸ごと隠れているもの（箱の下の主ボタンの裏にあって指が届かないもの）は数えない。一部が見えていれば、見えている部分の下端で比べる
- 箱で切るのは、箱が本当に中身を切っているときだけ（T-217）：箱の計算された `overflow-y` が `visible` なら切らない（`.scroll` は目印のクラスで、overflow は各画面の CSS が持つため）。ボタンから箱までの祖先に `position:fixed` があれば切らない。`position:absolute` なら、基準の祖先（`position` が `static` でないいちばん近い祖先）が箱そのものか箱の中にあるときだけ切る
- 検出力のテスト：`tests/flow/selftest-power.test.js`（title）と `tests/flow/selftest-power-scroll.test.js`（book:some。箱の中の「削除」がいちばん下になる、箱の外の最下段の2回押し、`.scroll` の中の `position:fixed` の2回押し、overflow が効いていない `.scroll`）。`position:absolute` の枝（M4 の T-416 で qa が足した。`docs/backlog.md` M4 の持ち越しの6）：book:some の `.bk-list.scroll` で、基準の祖先が箱の外（箱を `position:static`）なら箱で切らずに数える（いちばん下の行の2回押しで落ちる。画面のいちばん下・箱の下端ちょうどの2つ）、基準の祖先が箱そのもの（`relative`）か箱の中の入れ物（高さ0の `relative`）なら箱で切って見る（落ちる形・合う形と、主ボタンを隠して箱の下端ちょうどの境目を効かせる形）。注入ごとに `offsetParent` が箱の外か中かを確かめる（崩れたらテストが落ちる）

「前回」の印の自己テストの共通の道具（`src/ui/selftest.js`。M3 の T-309 で追加。検査用の1枚にだけ入る。全画面に共通の項目ではなく、weight・seniors・gym の画面の自己テストが呼ぶ）：

- `Dopa.ui.lastMarkProblems(cards, keyOf, want, others) -> [問題の文]`（M4 の T-413 で見ることを1つ足した）：`cards` はカードの要素の配列、`keyOf(card)` はカードのキー、`want` は印があるべきキーの配列（画面の自己テストが `data.last` と view・actions から作る）、`others` は重なりを見るほかの要素（列の見出しなど）。見ること：印のカード（`[data-last]`）が `want` とちょうど同じ、印のカードに札（`[data-last-mark]`、文字は「前回」）が1つだけで、印のないカードに札がない、印のカードが選んだ状態・構えた状態（`[data-selected]`・`[data-armed]`・`aria-pressed="true"`）でない、札が見えていてカードの左右の内側にあり、ほかのカード・`others`・カードの中の文字を持つ要素と重ならない。札の上端と、上にあって札と左右が重なるカード（1つ前のカード）の下端のすき間が0より大きい（T-413。持ち越しの14）。空の配列なら合格

説明の文の折れの検査の道具（`src/ui/selftest.js`。M4 の T-410〜T-412。画面の自己テストが `parts.phrases` を使う文に使う。全画面に共通の項目ではない）：

- `Dopa.ui.phraseProblems(root) -> { bad, boxes, long }`（T-410）：`root` の中の折れない箱（`.phrase`・`.phrase-word`）が、箱の中で2行に折れていないか（1行の幅より長い箱〔`long` に数える〕は小箱のあいだで折れてよい）。行を詰める形（`.phrases-fill`）の読点・句点の箱は、`display: inline` であることだけを見る（T-411）
- `Dopa.ui.phraseFillProblems(root) -> { bad, texts, breaks }`（T-411。持ち越しの4）：文ごとに折れない箱を並びの順に見て、行の頭に来た箱が1つ前の行の残りに入ったはずなのに次の行へ回っていないか（欄の幅より手前で折れていないか）。行が変わったかは、縦の重なりで比べる（低いほうの箱の高さの半分より重なれば同じ行。T-412 の差し戻しで、上端の差で比べるのをやめた）
- `Dopa.ui.phraseTailProblems(root) -> { bad, tails, wrapped }`（T-412）：終わりの箱（`data-phrase-tail`）が、前の行の残りに入るのに次の行へ回っていないか（箱そのものが2行に折れているときは数えない）
- M5 で足した道具（回45 で書いた。どれも問題の文〔文字列〕か `ui.ok(detail)` を返す。中は共通の `phraseCheck(root, sel, fill)`。`src/ui/selftest.js`）：
    - `Dopa.ui.phraseFill(root, sel)`（M5 の T-506。T-506b で語の小箱の確かめを足した。D-174 (3)）：`sel` に当たる要素（1つ以上。なければ不合格）がどれも、中に行を詰める形の `.phrases.phrases-fill` を1つ持ち、その文字が要素の文字と同じか。**語の小箱の確かめ**（内部の `wordCoverage`）：`.phrase-word` が1つ以上あり、小箱をつなぐと文のままで（小箱の外に字がない）、小箱の分け方が `parts.phrases` の決まりと同じ（同じ文を `parts.phrases(text)` か `parts.phrases(text, null, { joinNumbers: true })` にかけた分け方のどちらかと一致。外側だけ `phrases-fill` で中が素の文字の文や、1つの小箱に文をまるごと入れた文を通さない）。最後に `ui.phraseProblems(root)`（小箱の中で折れていないか）。`phraseFillProblems`（早く折れたか）は見ない（gymrank・classchange の文は `text-wrap: pretty` でわざと手前で折るため）
    - `Dopa.ui.phraseText(root, sel)`（M5 の T-506c）：同じ確かめを、ふつうの形（`.phrases` で `phrases-fill` でない）の文に当てる
    - `Dopa.ui.phraseArmed(root, noteSel, check)`（M5 の T-506d）：2回押しのボタン（`button[data-confirm]`）を1つずつ1回押して構え、替わった注意の文（`noteSel`。`data-armed-text` が立つこと）を `check`（`ui.phraseFill` か `ui.phraseText`）で見る。見たあとは押す前に戻す（注意の文の中身、`data-armed-text`、ボタンの `data-armed`）。もう構えてあるボタンは押すと先へ進むので、押す前に全部のボタンの構えの印を外す（titlechoice:confirm）。注意の文か2回押しのボタンがなければ合格（「2回押しなし」）
    - `Dopa.ui.allOk(checks)`（M5 の T-506d）：確かめの関数の並びを順に回し、最初の問題の文か、合格の `detail` を「／」でつないだ `ui.ok` を返す
    - 使う画面の自己テスト：`phraseFill` は book（`.bk-full`・`.bk-no-storage`）・create・created・weight・classchange・result・gymrank・milestone・transfer（`.tr-note`・`.tr-confirm-note`）・titlechoice（`.tc-note`）・advice（`.ad-note`）、`phraseText` は book（`.bk-empty-line`）・transfer（`.tr-reason`）・advice（`.ad-hopeless`・`.ad-reason-text`）・honor（`.hn-farewell`）、`phraseArmed` は transfer・titlechoice・advice の注意の文

自己テストの共通の道具（`src/ui/selftest.js`。M5 の T-614d で入れた。回45 で書いた。検査用の1枚にだけ入る）：`Dopa.ui.ok(detail)`（合格の戻り値 `{ ok: true, detail }`）、`Dopa.ui.NO_STATE`（進行の data や view が読めないときの不合格の理由の文「画面の状態が読めません」）、`Dopa.ui.q(root, sel)`（`root.querySelector(sel)`）、`Dopa.ui.qa(root, sel)`（`root.querySelectorAll(sel)`）。画面の自己テストはこれを読んで使う（前は各ファイルに同じものを書いていた）

**縦の空きの検査**（`src/ui/selftest.js`。全画面に共通の項目「縦の空きが上限以下（高さ700以上。D-138 (e)）」。M5 の T-513 で入れ、T-514〜T-516b・T-518 で表を足した。PO の決定 D-140 (5)・D-141・D-167 (1)・D-168 (2)・D-170 (2)。回45 で書いた）：

- 表示領域の高さが `VGAP_FROM`（700）以上のとき、画面の中のいちばん大きい縦の空き（何も描かれていない横の帯の高さ）が、画面の高さ×上限以下か。700 未満は「対象外」として合格
- 上限：`VGAP_LIMITS`（画面の名前 → 割合。practice・fight は 0.15、promote・protest・milestone・injury・gymrank・honor・transfer・advice・titlechoice・classchange・mode・create・created・weight・seniors・gym は 0.2）。表にない画面は `VGAP_DEFAULT`（0.2。T-516b。あとで足す画面も既定で検査される）。外す画面は `VGAP_SKIP` の5つだけ（`result`・`book`・`howto`・`sim`・`title`。上限を決めず「対象外」で合格）。満たせない画面は上限を緩めずに報告する
- 演出の途中の見本 `VGAP_MID_EFFECT`（`'画面:見本'` の名前で5つ：`fight:rounds`・`promote:rise`・`protest:reveal`・`gymrank:announce`・`honor:walk`）は、これから出る中身を visibility で伏せて場所を取っているので外す（空きは測り「対象外（演出の途中）」として出す）。外すのは名前で書いた見本だけ（印や条件で広く外さない）。足す条件：伏せた項目を出し切った同じ見本が、高さ 700 以上の10の大きさで上限以下であることを dev-ui が測って報告する（D-167 (1)・D-170 (2)）。`tests/static/guards.test.js` が表の中身を見張る
- 測り方 `Dopa.ui.verticalGaps(root) -> { gaps: [{ top, bottom, size }]（大きい順）, height, spans }`：`root` の中の見えている要素のうち描かれているもの（自分の文字を持つ要素、svg・img・canvas・input・button などの置き換えの要素、地の色か地の絵を持つ要素、左右の枠の線は箱の高さ全部・上下の枠の線はその太さだけ）の縦の範囲を集め、表示領域の上端から下端までの覆われていない帯を空きとして数える。`root` の直下の画面の入れ物（`.nt`・`.fi`・`.pr` など）の地の色・地の絵は画面の地なので数えない。`VGAP_DECOR`（`.hn-walk`・`.hn-aisle`・`.hn-petal`。勇退の花道の背景の飾り。T-518）の地の色・地の絵も数えない（文字と線は数える）。影・疑似要素・outline・見えていないもの・`opacity: 0` は数えない
- 表を読む口（画面の自己テストと e2e が値を2か所に書かないため）：`Dopa.ui.verticalGapLimit(screen)`（上限の割合。`VGAP_SKIP` の画面は `null`）、`Dopa.ui.verticalGapFrom`（700）、`Dopa.ui.verticalGapMidEffect()`（`VGAP_MID_EFFECT` の写し）
- 先輩がいないときの seniors の点線の枠（`.seniors-empty`。一覧の高さいっぱい）は、枠線を塗りと数えるので空きは小さく出る（約3.6%。枠の中は空き）。空の状態の見せ方としてこのまま許す（PO の決定 D-173 (1)。実機の見え方は `docs/qa/device-check.md`）

画面ごとの目印（その画面の自己テストと e2e が読む。M2 の T-205 で追加。D-058）：

| 画面 | 目印 | 中身 |
| --- | --- | --- |
| `weight`・`classchange` | カードの `data-weight="階級のキー"`・`data-fit`・`data-diff` | 階級のカード（`view.choices` の1つ）。`data-fit` は適性の階級、`data-diff` はずれ（`view.choices[].diff`） |
| `classchange` | `data-current` | いまの階級のカード（押せない。ボタンにしない） |
| `classchange` | `data-reason` | どんなときの変更か（プロ転向・昇格・王座の返上）の文。返上を伴うときに構えると、文が替わり `data-armed-text` が付く |
| `classchange` | `data-training-rate` | 変えた期の練習の倍率（`config.classShift.changeTrainingRate`） |
| `classchange` | `data-remaining` | 変えられる残りの回数（T-221 から `view.career.classChangesLeft`） |
| `practice` | `.pr` の `data-step` | `ready`（スピンの前）か `stopped`（スピンの直後の止まったリールを見せているところ。`data.draft.stopped`）。M2 の T-208 で追加 |
| `practice` | `.pr` の `data-auto` | 止まったリールを見せたあと、タップなしで次へ進む待ちに入っているとき（`game.live(data)` が真で、内訳を開いていないときだけ）。T-208 |
| `practice` | `data-action="spin"`（主ボタン）・`data-action="detail"`（「伸び×」）・`data-action="close-detail"`（内訳を閉じる）・`data-action="quit"`（自分でやめる） | 操作のボタン。`quit` は 2回押しで、`actions` に `quit` があり、止まったリールでないときだけ出す（帯の1行目の右、`data-top-actions` の中）。`quit` のボタンの `data-quit-ending` は、`game.preview` で受けた先の引退の形（`quit`・`honorable`）。`honorable` のときだけ、言い方が「自分でやめる」「本当にやめる」から「勇退する」「本当に勇退」に変わり、幅を今のボタンと同じに保つ寸法の文字 `.pr-quit-fit`（`data-fit-a`・`data-fit-b`）を持つ。T-208〜T-210、T-523 |
| `practice` | 帯 `data-band`、帯の1行目の右 `data-top-actions`、帯の下の行 `data-band-extra` | 上の帯（T-208・T-209）。帯の下の行は、王座名と年齢の印がないときは中身が空で高さを取らない |
| `practice` | 帯の中：`data-term-label`・`data-age`・`data-class`・`data-gym-kind`・`data-gym-name`・`data-rank="立場のキー"`（序列のあるジムだけ）・`data-distance`・`data-next-goal` | 期の呼び方、年齢、級、ジムの種類と名前、序列、王座までの距離の段階と次の目標。T-208 |
| `practice` | 戦績：`data-record`・`data-ko`（勝ちがあるとき「うちNKO」）・`data-ranking="順位"`（ランカーで王座がないとき）・`data-streak="連勝の数"`（2つ以上） | T-209 |
| `practice` | 王座：`data-title="王座のキー"`・`data-title-name`（階級名つき）・`data-defenses="通算の防衛の回数"`。年齢の印：`data-aging`。劣化：能力一覧の差の欄の `data-down`（`data-delta` に差の数） | T-209 |
| `practice` | 無敗：帯の `data-undefeated`（1戦以上して負けがないとき） | T-209 |
| `practice` | 帯 `data-band` の `data-band-before`：止まったリール（`data-step="stopped"`）で、その期の `fightResult` に `beforeFight`（7節 E35）があり、帯の試合に関わる項目（`data-record`・`data-ko`・`data-ranking`・`data-streak`・`data-distance`・`data-next-goal`・王座の札〔`data-title`・`data-title-name`・`data-defenses`〕・`data-undefeated`）を試合前の値で描いているとき（fight と同じ名前・同じ意味。上の「演出（M4）」の練習の帯の行。M4 の T-423 で足した） | T-423（D-111 (2)・D-115） |
| `practice` | 知らせ：入れ物 `data-notices`、1つずつ `data-notice="injury" \| "nofight" \| "lottery"`。怪我は `data-injury="重さのキー"`・`data-injury-label`・`data-injury-rate`。試合なしは `data-reason="理由のキー"`・`data-nofight-reason`（中身は `config.career.noFightLabels[理由のキー]`。T-223 から）。当たり年は `data-lottery="抽選のキー"`・`data-lottery-tag`（`gymLottery` の `tag` の札。大当たり・ふつう・外れ。T-223 で追加）・`data-lottery-rate`（練習の倍率）・`data-lottery-label`（T-223 から、抽選の中身の文〔`gymLottery` の `label`〕）。当たり年の知らせの並びは、札 → 倍率 → 文（幅が足りなければ文だけが次の行に回る） | T-209（怪我）・T-210（試合なし・当たり年）・T-223。知らせがなければ入れ物は空で高さを取らない |
| `practice` | リール：`data-reels`、段 `data-row`、1本 `data-ability="能力のキー"`・`data-tier="役の格のキー"`、計測 `data-metric-label`・`data-metric`・`data-growth`・`data-mark`、計測のない期の `data-no-metric` と `data-tier-label` | T-208・T-210 |
| `practice` | 「伸び×」`data-boost`・`data-boost-total`、ドパゾーンの札 `data-zone="何期目か"`、`.pr` の `data-zone-active` | T-208・T-210 |
| `practice` | 伸びの内訳：`data-detail`（パネル。閉じているときは `hidden`）、`.pr` の `data-detail-open`、`data-parts`、行 `data-part="倍率のキー"`（並びは `config.growthParts` の順。T-223 から）・`data-part-rate`・`data-part-note`、合計 `data-part-total` | T-210・T-223 |
| `practice` | 内訳の添えの行（7節 E15。合計に入らない）：入れ物 `data-extras`（`data-detail` の中、`data-parts` の外。行があるときだけ置く）、行 `data-extra="zone" \| "halved"`（並びは `config.growthExtras` の順）・`data-extra-label`・`data-extra-effect`。`zone` はその期のイベントに `zoneEnter` か `zoneContinue` があるとき、`halved` はその期の `reelStopped` のどれかの `halved` が真のときだけ | T-223 |
| `practice` | `.pr` の `data-fit="1"`〜`"4"` | 1画面に収まらないときだけ、描いたあとに測って詰めた段（T-210 で "1"・"2"。M5 の回13 で段3・4 を足した〔`.pr-fit1`〜`.pr-fit4` を重ねて付ける〕。回45 で実装に合わせて書き直した）。収まっていれば付かない。省く順と詰めたあとに戻す仕方は下の「M5 と M6 の T-609 で入った画面の目印（回45）」の practice |
| `fight` | `.fi` の `data-fight="amateur" \| "pro"`・`data-stop`（王座に挑む試合。結果で止まる）・`data-auto`（タップなしで進む待ちに入っているとき。`game.live(data)` が真で、`data-stop` でないときだけ） | T-211 |
| `fight` | 帯 `data-band`：`data-record`・`data-ko`・`data-ranking="順位"`（ランカーで王座がないとき）・`data-distance` 。決着を出す前の演出の段のあいだ、帯が試合前の値（7節 E35 `fightResult.beforeFight`）を出しているとき `data-band-before`（M4 の T-422 で足した。上の「演出（M4）」） | T-211（practice の帯と同じ目印の名前）、`data-band-before` は T-422 |
| `fight` | 見出し：`data-kind="試合の種類"`・`data-kind-label`・`data-rounds="ラウンド数"`（プロだけ）・`data-title-at-stake="王座のキー"`（王座の懸かった試合） | T-211 |
| `fight` | 相手（プロだけ）：`data-opponent`、`data-opponent-role`（呼び方。T-226 から `config.fight.kinds` の `fightStarted.kind` の行の `opponentLabel`）・`data-opponent-name`・`data-opponent-style`・`data-strength`。**M6 の T-610 から、この目印は対戦カード（`parts.matchCard`）の相手の側の中に入る**（下の「M6 で入った画面の目印」） | T-211・T-610 |
| `fight` | ラウンドの行（プロだけ）：入れ物 `data-round-rows="行の数"`、行 `data-round="N"`。**M6 の T-610 で `data-punches`・`data-taken`・`data-down` を消し、`data-winner` などに替えた**（下の「M6 で入った画面の目印」） | T-211・T-610 |
| `fight` | 結果：`data-result-block`・`data-tone="win" \| "lose" \| "draw"`（色分け。T-226 から config の `outcome` で決める〔プロは `fightResult.result` で `config.fight.results`、アマは段で `config.amateur.stages` の行を引く〕。`loss` は `lose` と書く）・`data-result="結果のキー"`・`data-result-label`・`data-finish-round`（プロだけ）。知らせ `data-result-notes`：`data-title-won`・`data-title-defended`（中に `data-defenses`）・`data-title-lost`・`data-title-name`、`data-rank-after`・`data-rank-delta`、`data-license="ライセンスのキー"`・`data-license-label`（アマ。T-226 から `config.amateur.licenseLabels`）。アマの段 `data-ladder`、段 `data-stage="段のキー"`・届いた段に `data-reached` | T-211 |
| `fight` | 伸び：`data-fight-growth`・`data-growth-range`。主ボタン `data-action="next"` | T-211 |
| 知らせの画面（`parts.notice`） | `data-lead`・`data-body`・`data-upper`（上の「知らせの画面の形」）。事実の行の入れ物 `data-facts` | T-212 |
| `protest` | 結果の札 `data-result="pass" \| "exempt" \| "fail"`・`data-result-label`。`data-start-class="級のキー"`（合格）・`data-exempt-reason="ライセンスのキー"`（免除）・`data-attempts`・`data-max-attempts`（不合格）。聞かれているとき：`data-retry-note="試合なしの理由のキー"`（もう一度受けた先の期に試合がないこと。`game.preview` の `view.condition.noFight`）・`data-giveup-note="引退の形のキー"`（あきらめた先。`game.preview` の `view.ending`）・`data-action="give-up"`（2回押し）・主ボタン `data-action="retry"`。聞かれていないとき：主ボタン `data-action="next"`。lead の `data-class`（級）。`.nt` の `data-protest-form="ask" \| "last" \| "pass" \| "fail"`（聞かれている不合格／3回目の不合格〔`passed` が偽で `ask` が偽、`next` が出せる〕／合格と免除／不合格でそのどれでもない受け皿〔いまのエンジンでは出ない〕）。3回目の不合格（`last`）：ここで引退になることと名鑑に残るかの1行 `data-retire-note="引退の形のキー"`・`data-saved="yes" \| "no"`（`game.preview(data, next)` の `view.ending` を `config.career.endings` に当てる。「あきらめる」の注意の文と同じ言い方）、主ボタン「次へ」（`data-action="next"`）。主ボタンと上の段のボタンは、操作をかけるのは1回だけ（上の「知らせの画面の形」） | T-212。3回目の不合格の形は T-225 |
| `promote` | 札 `data-kind="class" \| "ranked" \| "challenge"`・`data-intro`・`data-main`（`data-to`・`data-title`）・`data-from`・`data-sub`（`data-rank-pos`・`data-next-fight`）。事実：`data-record`・`data-fight-kind`・`data-distance`・`data-next-goal`・`data-challenge-from`・`data-next-fight-rounds`・`data-ranking`。lead の `data-term` | T-212 |
| `milestone` | 入れ物 `data-items="件数"`、1件 `data-item="growthType" \| "overcome" \| "gained" \| "inherited"`・札 `data-tag`。成長型：`data-growth-type`・`data-growth-label`・`data-stages`・時期 `data-stage="時期のキー"`・`data-stage-rate`・いちばん伸びる時期に `data-peak`。特殊能力：`data-perk="キー"`・`data-perk-label`・`data-perk-kind`・`data-perk-note`。継承の先輩 `data-from="先輩の id"`。lead の `data-class`。時期の名前 `data-stage-name`（中身は `config.growthStages` の `label`、並びも config の順。カタカナのあとに漢字が続く所にだけ幅のない区切り〔`\u200b`〕を画面が入れ、狭い幅ではそこで折れてよい：「ランカー／以降」。比べるときは区切りを除く） | T-212。時期の名前は T-226 |
| `injury` | `.nt` の `data-injury-form="notice" \| "stop"`。札 `data-injury="重さのキー"`・`data-injury-label`。notice：効き方 `data-effect="noFight" \| "training" \| "ranking"`（`training` に `data-rate`、`ranking` に `data-rank-delta`）、回復力の行 `data-recovery`・`data-recovery-now`。stop：`data-ending`・`data-retire-note`・`data-saved="yes" \| "no"`。lead の `data-term`。導入の文（札の上の1行）`data-intro="fight" \| "training"`（重い怪我は `view.current.at`、ドクターストップはイベントの `at`。`at` がなければ空で「診断の結果」）。notice の `ranking` の行は `view.current.rankDelta` が0でないときだけ出し、`data-rank-delta` は `rankDelta` そのもの（いまは下がるだけなので負。文は「Nつ下がる」）。動いたあとの順位（`view.current.rankAfter`）は出さない（王者のときの値は画面に出さない内部の順位なので。7節 E25・D-073） | T-213。導入の文の出し分けとランキングの行の出し方は T-225 |
| `transfer` | M7 の T-729 で作り直した（D-201）。lead の `data-name`・`data-age`。`data-reason="話が来たとき"`（`proDebut` \| `classA`。高さ 760 以上）。いまの状態 `data-state`：`data-class`・`data-record`、`data-ability="total \| 能力のキー"`（中に `data-value`・`data-rank`）。おすすめ `data-advice="running \| offer \| now \| same \| failed"`（`failed` は見込みを出せなかったとき。ボタンは押せる）・`data-advice-label`・`data-advice-reason`（試している途中は「済んだ回 / 全部の回」）。ジムの欄2つ `data-gym="ジムのキー"`・`data-side="now \| offer"`（中に `data-kind`・`data-gym-name`・`data-trait`）。見込み `data-forecast`、行 `data-row="行のキー"`・`data-better`（良いほうの字の頭に「▲」）、ことわり `data-forecast-note`。`data-changes="offer \| now"`（良くなること・悪くなること。中に `data-change="E59 の行のキー"`。高さ 700 以上）。上の段：`data-confirm-note`・`data-action="transfer"`（2回押し）。主ボタン `data-action="stay"`（「いまのジムに残る」）。おすすめのほうのボタンに `data-advised` と札 `data-advised-tag`。見込みは画面が `job.run` を小分けに回し（`ui.screenBusy`）、そのあいだもボタンは押せる。画面が替わったらやめる。操作をかけるのは1回だけ | T-213。作り直しは T-729 |
| `titlechoice` | lead の `data-term`。いまの王座 `data-title="王座のキー"`・`data-title-name`（階級名つき。`view.boxer.weightClassLabel` と `view.career.titleLabel`）・`data-defenses="通算の防衛の回数"`。目安の入れ物 `data-odds-list`、1つずつ `data-odds="defend" \| "moveUp"`（moveUp は `view.choices` にあるときだけ。`data-up-title="挑む王座のキー"`）、`data-opponent-role`（`config.fight.kinds` の `defense` の行の `opponentLabel`。E20）・`data-strength`（`defend.strength`）・`data-chance`（E1 の `chance` そのもの。文字は%に丸め、0 と 1 の端は「1%未満」「99%超」）。上の段：注意の文 `data-confirm-note`（2回押しのボタンのあるものだけを言う。構えると文が替わり `data-armed-text`。勇退は試しにかけた先の `view.ending` を `config.career.endings` に当てて、引退の形と名鑑に残るかを言う）、入れ物 `data-subs`、ボタン `data-action="move-up" \| "change-class" \| "retire"`・`data-choice="選択肢のキー"`（move-up と retire は2回押し、change-class は1回押し。どれも `view.choices` と `actions` にあるときだけ）。主ボタン「防衛戦に出る」`data-action="defend"`。操作をかけるのは1回だけ | T-214。注意の文の出し分けは T-217 |
| `advice` | `.nt` の `data-advice-form="champion" \| "last" \| "hopeless" \| "normal"`（王者への勧告／今回断るとジムを離れる／言い切り／ふつう。この順で決める）。lead の `data-term`。せりふ：`data-bubble`、話す人 `data-speaker="ジムの種類のキー"`・`data-gym-name`、`data-line="normal" \| "champion"`（せりふの文は画面が持つ。ジムの種類ごと×ふつうと王者。数と内部の点数の言葉は入れない）、言い切り `data-hopeless`（`view.current.hopeless` のときだけ）。理由：入れ物 `data-reasons`、1つずつ `data-reason="理由のキー"`・`data-reason-text`（`config.career.advice.conditions` の `note`。王者への勧告は `view.current.note`）。事実 `data-facts`：王者でないときは `data-chance`（`view.current.chance`）、王者のときは `data-accept-ending`・`data-saved`（試しに受けた先の `view.ending` を `config.career.endings` に当てる）。`data-refusals`・`data-max-refusals`（王者は空）。今回断るとジムを離れるときは `data-leaves="yes"`、そうでなければ `data-trust-rate`（`trustRateIfRefused`）・`data-trust-now`（`trustRate`）、王者はさらに `data-leaves="no"`。上の段：`data-accept-note="引退の形のキー"`（構えると文が替わり `data-armed-text`）、「引退する」`data-action="retire"`（2回押し。`answer` の `yes: true`）。主ボタン `data-action="refuse"`（`yes: false`。今回断るとジムを離れるときの文字は「断ってジムを離れる」）。せりふと理由の文は、読点・句点のあとで区切った折れない箱（`.ad-phrase`）に分ける（言葉の途中で折れないように。見せ方だけ。T-217）。操作をかけるのは1回だけ | T-214。理由の文の区切りは T-217 |
| `honor` | `.nt` は tone `gold`。見出しは `view.result.endingLabel`。lead の `data-name`・`data-term`。札 `data-honor="引退の形のキー"`・`data-farewell`（花道の文。画面が持つ）・`data-ending-label`。事実 `data-facts`：`data-best="最高位のキー"`・`data-record`・`data-defenses`・`data-age`（どれも `view.result` の値そのまま）。主ボタン「次へ」`data-action="next"`（`game.proceed(data, { screen: 'result' })`。1回だけ） | T-215 |
| `result` | 中だけが縦に動く箱 `data-card`（`.scroll`）。下の行 `data-foot`：「タイトルへ」`data-action="title"`（上の段。`game.toTitle()`）、主ボタン「もう一度遊ぶ」`data-action="again"`（`game.begin()`）。どちらか1回だけ。名前 `data-name`・二つ名 `data-nickname="二つ名"`（ないときは `data-no-nickname`）・作成モード `data-mode="モードのキー"`・天才型 `data-genius`（そのときだけ）・評価ランク `data-senior-rank`。終わり方 `data-ending="引退の形のキー"`・`data-ending-label`・`data-saved="yes" \| "no"`（`view.result.saved`。M2 は実際には保存しない。M4 の T-405 から、`data-saved` は終わり方の行 `.res-end[data-ending]` に置く〔それまでは緑の文 `.res-saved` に付いていた。意味は変えていない〕）。経歴 `data-career`（階級の履歴が2つ以上なら `data-class-history="数"`、移籍があれば `data-gym-history="数"`）、行 `data-fact="style" \| "weight" \| "gym" \| "age" \| "record" \| "best" \| "defenses"`・値 `data-fact-value`（階級とジムの履歴は名前ごとの折れない箱 `.res-chip`。T-217）。称号 `data-honors`・`data-badges="数"`・`data-badge="称号のキー"`（なければ `data-badge-none`）。ここまでが最初の1画面（390×844）。下は箱を動かして読む：能力 `data-abilities="数"`・`data-total`・`data-ability="能力のキー"`・`data-rank`・`data-value`、特殊能力 `data-perks="数"`・`data-perk`・`data-kind`（なければ `data-perk-none`）、素質 `data-nature`（`data-fact="growth" \| "genius"`）、ランキングの推移 `data-rank-history="行の数"`・行 `data-step="何番目か"`・`data-pos="順位"`（そのまま出す。0 は圏外で `config.career.ranking.stages` の先頭の言葉）・王座のある行は `data-title`、王座戦と防衛戦 `data-title-fights="数"`・行 `data-title-fight`・`data-kind`・`data-result`・`data-tone`（config の `outcome`。fight と同じ）（なければ `data-fight-none`）。注意：`data-step` は practice の `.pr` の `data-step` と名前が同じで意味が違う | T-215。見出しの言い方（特殊能力・成長型）と `.res-chip` は T-217 |
| `book` | `.book` の `data-boxers="人数"`・`data-sorted="並べ替えのキー"`。0人：`data-empty`（2つの文を別の行に。T-217）。1人以上：通算の記録 `data-summary`、1つずつ `data-sum="titleHolders" \| "bestTitle" \| "defenses" \| "record" \| "bestTotal" \| "bestStreak" \| "honorable"`・`data-sum-value`（値は `Dopa.save.summary` そのまま。最高位は `data-best`）。上限の知らせ `data-full`（`config.storage.maxBoxers` 人以上のとき）。並べ替え：`data-count="人数"`、ボタン `data-action="sort"`・`data-sort="キー"`（`Dopa.ui.book.SORTS`）・選んでいるものに `data-sort-active` と `aria-pressed="true"`。一覧 `data-list`（`.scroll`）、カード `data-boxer="選手の id"`（王座経験者は `data-champion` と印 `data-champion-mark`）、`data-name`・`data-rank`（評価ランク）・`data-ending`・`data-meta`（スタイルと階級）・`data-fact="best" \| "defenses" \| "record"`（`data-best`・`data-defenses`・`data-record`）、「削除」`data-action="delete"`・`data-delete="選手の id"`（2回押し。構えるとカードに `data-armed-card`、ボタンの「もう一度で削除」に `data-armed-text`。並べ替えを押すと構えは外れる。M2 は画面の中だけで消す）。主ボタン「タイトルへ戻る」`data-action="title"`（1回だけ） | T-216。0人の文の行分けは T-217 |
| `howto` | `.howto` の `data-sections="節の数"`（7。**M6 の T-612 から11**：下の「M6 で入った画面の目印」）。中だけが縦に動く一覧 `data-list`（`.scroll`）。節 `data-section="roles" \| "rates" \| "perks" \| "weight" \| "gyms" \| "injury" \| "save"`（企画書17節の順）、見出し `data-heading`・`data-heading-text`。地の文 `data-text`（目立たせる文は `"key"`）。表 `data-table="roles" \| "rates" \| "injury"`、行 `data-row="config のキー"`、セル `data-cell="列の番号"`。特殊能力 `data-perk-groups`・`data-perk-group="種類のキー"`・`data-perk`・`data-kind`・`data-perk-name`・`data-perk-note`。階級 `data-weights`・`data-weight="階級のキー"`・`data-kg`・`data-meter="列のキー"`・`data-value`（階級選択と同じ `Dopa.ui.weightCard` の目盛り）。ジム `data-gyms`・`data-gym="ジムのキー"`・`data-stars`・`data-star`・`data-star-count`（練習の★がないジムは `data-star-word`）・`data-gym-note`。中身は `Dopa.ui.howto.model(config)`（表の数と名前は config から。地の文のつなぎの言葉は画面が持つ。D-078 (7)）。主ボタン「戻る」`data-action="title"`（1回だけ） | T-217 |
| `result`（M3 の T-302 で足した） | 名鑑に残らないわけの1行 `data-save-note="seed" \| "failed"`（`view.result.saved` が真で、`data.saveStatus` が `'seed'`〔`?seed=` で保存しない〕か `'failed'`〔保存が使えない・書けなかった〕のときだけ。`data-saved="yes"` はそのまま〔名鑑に残る形の選手〕）。**このときは緑の「この選手は名鑑に残る」を出さず、この1行だけ**（M4 の T-405。PO の決定 D-096 (2)。`'seed'` の形は見本がないので `tests/build/result-save.test.js` が見る）。最初の1画面（390×844）に入れる。文は `config.storage.notSavedLabels` の `saveStatus` のキーの言葉（7節 E30）。見本 `result:not-saved`（`result` の既定と同じ選手で `saveStatus` が `'failed'`）。自己テスト `selftest-result.js` が、`saveStatus` が `'seed'`・`'failed'` のときだけ1行あり、そのとき緑の文がないことを見る（T-405） | T-302・T-405 |
| `book`（M3 の T-302 で足した） | 保存が使えないことの1行 `data-no-storage`（`data.unavailable` が真のときだけ。0人の文 `data-empty` の上に出る。文は `config.storage.unavailableLabel`。7節 E30）。見本 `book:no-storage`。自己テスト `selftest-book.js`：`unavailable` のときだけ1行、`?selftest` のページで `Dopa.ui.storage.kind()` が `'local'` でない（D-089。名鑑の画面だけの項目） | T-302 |
| `weight`・`seniors`・`gym`（M3 の T-309 で足した） | 「前回」の印：カードに `data-last`（`game.lastMarks(data)` のキーのカードだけ。`data.last` があり、そのカードが前回と同じ階級・先輩・ジムの種類で、選ぶ操作が `actions` にあるとき。8節「保存の時と、画面への渡し方」）。印のカードの中に札 `data-last-mark`（文字「前回」。`data-nowrap`）がちょうど1つ。札の置き場所：weight と gym はカードの上の縁に重ねる、seniors はスタイル・階級の行の右端（幅320で横に足す幅がないため。PO の決定 D-094 (2)。置き場所の違いはそのまま。M4 の T-413 で、weight・gym の札のあるカードの上に 8px の余白 `--last-mark-room` を足した〔PO の決定 D-100 (9) の案(a)。下の「weight・gym（M4 の T-413 で足した）」の行〕）。印の文字は画面が持つ（D-094 (1)。M4 でも config に移さない。D-100 (8)）。印のあるカードも選んだ状態にしない（`weight`・`gym` は構えない、`seniors` は選んだ先輩に入れない）。見本（D-085 (2)）：`weight:last`（前回の階級のカード1枚にだけ印）、`seniors:last`（保存した選手が出ている先輩選択で、前回連れていった先輩のカードにだけ印。合計は0のまま）、`gym:last`（前回と同じ種類のジムのカードにだけ印。2回押しの構えはない）。`data.last` のない既定と見本には印を出さない。自己テスト：各画面の「「前回」の印は…」の項目が、共通の道具 `Dopa.ui.lastMarkProblems`（上）で見る | T-309 |
| `title` | 「前回と同じ設定で」`data-action="last"`（M2 から。`hasLast` が真のときだけ出す。M3 の T-309 から、`?screen=` なしの起動と `toTitle()` の `hasLast` は `game.titleData()`、押すと `game.beginLast(Dopa.ui.storage.readLast())`。`?screen=title` の既定は出さず、見本 `title:returning` は出す。主ボタンは「はじめる」のまま） | T-201・T-309 |
| `sim`（M3 の T-305 で足した） | 下の「`?sim` の画面」の目印 | T-305 |
| 演出のある画面（M4 で足した） | 画面の入れ物の `data-fx="段の名前"`（演出の途中を見せているあいだ。`draft.fx` の見本では立ったまま）と `data-fx-live`（進行が演出を動かしているあいだ）。演出の中の要素の目印と長さの CSS 変数は、上の「演出（M4）」の「演出の中の目印」の表 | T-401・T-402・T-407・T-408・T-409 |
| `title`（M4 の T-403 で足した） | 「音と振動」の切り替え `data-action="sound"`・`data-sound="on" \| "off"`・`aria-pressed`（`"on"` なら `"true"`）、中のいまの言い方の要素 `data-sound-state`。文字は `config.sound.label` と `config.sound.states` の言葉（7節 E32）。主ボタンではない（主ボタンは「はじめる」のまま、いちばん下）。2回押しではない。押しても画面は移らない（上の「効果音と振動」）。見本 `title:sound-off` | T-403 |
| `book`（M4 の T-415 で足した） | 削除の失敗の1行 `p.bk-delete-failed[data-delete-failed][role=status]`（名鑑の「削除」の2回目で `Dopa.ui.storage.remove(id)` が `false` を返したとき。文は `config.storage.deleteFailedLabel`〔7節 E33〕を `parts.phrases` のふつうの形で。カードは今までどおり画面から消す）。置き場所は通算の記録の下・並べ替えの上（0人になったら0人の文の上）。`data.stored` が偽（見本・既定）のときは `remove` を呼ばないので出ない。**消す時**（PO の決定 D-126）：名鑑を出しているあいだは出したまま（並べ替え・構え・次の削除〔成功しても〕では消さない）、名鑑を開き直すと消える。`Dopa.ui.book.current()` の `deleteFailed`（真偽値）。見本 `book:delete-failed`（`draft: { deleteFailed: true }`）。カードの2行目（終わり方の札とスタイル・階級 `.bk-meta`）はいつも2行（札の下にスタイル・階級）で、幅によらずどのカードも同じ高さ（PO の決定 D-100 (9)）。自己テスト：1行の文と置き場所、カードの高さがそろう | T-415（D-126） |
| `practice`（M4 の T-401・T-406 で足した） | 止まったリールの演出の目印は上の「演出（M4）」の表。リールの絵柄（T-406）：止まったリールの窓の奥に敷く飾り `data-reel-art`（aria-hidden。光の筋は入れ物の背景）、部品 `data-art-part="gloves-left" \| "gloves-right" \| "flames" \| "stars"`（左右のグローブの列は下から `data-art-glove="1"`〜`"3"`）。部品は役の格によらず同じものを全部置き、どれを見せるか・色・大きさは CSS が `.pr-reel` の `data-tier` だけで決める（画面に格の表を持たない。SVG は名前空間の URL を書かない）。指標名の欄 `data-metric-label` の中は語のまとまりの箱 `data-phrase`（箱と箱のあいだに `<wbr>`。`textContent` は指標名のまま）：作るのは `screen-practice.js` の `metricPhrases(text)`・`metricLabel(text)`（字の種類の切れ目で分け、「打ち込み」のような送りがなの複合語は分けない。「10秒間の｜パンチ数」）。箱が1行の幅より長いときだけ箱の中で折れる。自己テストに2項目（絵が役の格で決まる、指標名が箱の中で折れていない） | T-401・T-406 |
| `created`（M4 の T-408・T-415 で足した） | 抽選の演出と天才型の金色の目印は上の「演出（M4）」の表。星 `data-fx-star`（T-415）。自己テスト（`selftest-created.js`）：段 genius で、星の箱が名前の字・「天才型」の札・スタイルの字の箱と重ならず、名前の枠の内側にある（見本の名前と `?name=long` の8文字の両方） | T-408・T-415 |
| `mode`（M4 の T-415 で足した） | カードの説明 `.mode-card-note[data-note]` の中は `parts.phrases` のふつうの形（`src/styles/mode.css` の `word-break: auto-phrase`・`text-wrap: pretty` をやめた。言葉は `view.choices` の `note` のまま）。自己テスト（`selftest-mode.js`）：説明の文が折れない箱の中で2行に折れていない（`Dopa.ui.phraseProblems`）、主ボタン（通常）がいちばん下で1画面に収まる | T-415 |
| `howto`・`sim`（M4 の T-410 で足した） | 地の文と説明の文は `parts.phrases`（ふつうの形）。howto の怪我の表は「重さ・確率・効き方」の3列。sim：王座の名前の共通の終わりの字の前の切れ目 `.sm-col-part`、回す前の空の進み具合の棒は点線の溝、終わり方の名前と王座 `.sm-end-name`・`.sm-end-title` の中も `parts.phrases`。自己テストに `Dopa.ui.phraseProblems` の項目 | T-410 |
| `gym`・`seniors`（M4 の T-411 で足した） | gym の説明の1行とジムのひとことは `parts.phrases` の行を詰める形（`phrases-fill`。PO の決定 D-122 (1)：ふつうの形では幅320×568 で1画面に収まらないため）、seniors の説明の文はふつうの形。自己テストに `Dopa.ui.phraseProblems` と `Dopa.ui.phraseFillProblems`（欄の幅より手前で折れていないか。持ち越しの4） | T-411 |
| `protest`・`injury`（M4 の T-412 で足した） | protest の注意の文は、本体が `parts.phrases` の行を詰める形で、終わりの括弧書き（「（名鑑に残る）」など）を `data-phrase-tail` の折れない箱に。injury の回復力の1行は本体がふつうの形で、終わりのいまの値（「（いま A 72）」）を `data-phrase-tail` に。自己テストに `Dopa.ui.phraseProblems`・`phraseFillProblems`・`phraseTailProblems` | T-412 |
| `result`（M4 の T-413 で足した） | 王座戦と防衛戦の行 `data-title-fight`（並びは期・試合・結果・相手の名前）：幅360未満（`@media (max-width: 359px)`）のときだけ、相手の名前の欄が `--res-opponent-min`（5em。`src/styles/result.css`。幅360以上は 0px）より狭くなる行だけ、相手の名前を行の下の段に回し、段の幅いっぱいを使う（PO の決定 D-100 (9) の案1、D-123 (1)）。幅360以上の見た目は今のまま。王座戦の行は最初の1画面より下なので基準画像は変わらない（D-123 (2)）。自己テスト：相手の名前の欄が決めた幅以上 | T-413（D-123） |
| `weight`・`gym`（M4 の T-413 で足した） | 「前回」の札のあるカードだけ、上に余白 `--last-mark-room`（8px。`src/styles/base.css`）を足す（`.wc-card-last`・`.gy-card-last`。PO の決定 D-100 (9) の案(a)、D-123 (3)）。札のないカードの間隔と、seniors の札の置き場所は今のまま。自己テストは `Dopa.ui.lastMarkProblems` の「札の上端と1つ前のカードの下端のすき間が0より大きい」（上） | T-413 |

#### M6 で入った画面の目印（2026-12-23、M5 の残りの回24 の前に PM が書いた。宿題の「PM（M6 の回35）」の 2026-12-22〜23 の行。D-164）

実装（T-610〜T-613、回17c・回21b・回22b）のとおりに書いた。M6 の練習の画面の T-609 の目印（`data-badge`・`data-ceil` など。2026-12-21 の行）と、M5 の T-513〜T-518 の目印・段 `stakes` は、M5 の回45 で下の「M5 と M6 の T-609 で入った画面の目印（回45）」に、縦の空きの検査は上の「縦の空きの検査」に書いた。

| 画面 | 目印 | 中身 |
| --- | --- | --- |
| 部品 `parts.matchCard(card, opts)`（T-610。T-611 も使う） | `section.mc`：`data-match-card`（`odds.key`）、側 `data-mc-side="own" \| "opponent"`・`data-mc-name`・`data-mc-style`、相手の側 `data-opponent`（中に `data-opponent-role`・`data-opponent-name`・`data-opponent-style`）、戦力 `data-power="own" \| "opponent"`、棒 `data-mc-bars`・`data-bar="attack" \| "defense" \| "body"`・`data-bar-own`・`data-bar-opp`、下馬評 `data-mc-odds`（`odds.key`）・`data-odds-before`（練習の前の下馬評と比が違うとき「6:4 → 7:3」）・`data-odds-text`・`data-odds-label`（`data-strength` も）、解説 `data-mc-comment`（`commentary.key`） | `card` は `fightStarted.card` か `view.nextFight.card`（7節 E43・E44）。値は並べるだけ（K5）。`opts`：`own`・`opponent`（`{ name, styleLabel, role }`。`own` を省くと相手の側だけ）、`before`、`bars`・`commentary`（描くか。既定 true）、`ownPower`（自分の側を描かずに自分の戦力だけ。練習の「次の試合」。T-611）、`dark`・`class`。名前の span に CSS 変数 `--mc-len`（名前の文字数。D-162） |
| 部品（T-611） | `parts.oddsChip(odds, before, attrs)`（下馬評の札。比と言葉。% は出さない）、`parts.comebackText(goal, config)`（再起戦の言い方）、`parts.goalLeft`（目標までの残り。再起戦の言い方を含む）、`parts.fitLadder(root)`（道のりの幅を測って `data-ladder-short="1" \| "2"`） | |
| `fight`（T-610・回21b・回22b） | 対戦カード `.fi-card`（`parts.matchCard`）。ゲージ `data-gauges`・`data-gauge-step`・`data-gauge="hp" \| "stamina" \| "mental"`・`data-own`・`data-opp`・`data-gauge-own`・`data-gauge-opp`・`data-low`。ラウンドの行 `data-round`・`data-winner="own" \| "opponent" \| "even"`・`data-mark`・`data-own-down`・`data-opp-down`（その側のダウンの数）・起きたこと `data-happen`（キー）・`data-side`・`data-skill`（行に起きたことを全部。収まらないときは優先の順。D-160 (2)）。決着のあとの一言 `data-after-comment`。懸かるものの組 `data-stake-group="adviceRisk"`。省いたもの `data-omit`（空白区切りで `ladder`・`comment`・`bars`・`goal`。省いた要素に `data-cut`）。演出の段 `data-fx` に `card`・`skill`、`data-fx-scene`、必殺技のカットイン `data-cutin-skill`・`data-cutin-name`、長さの CSS 変数 `--fx-stakes`・`--fx-card`・`--fx-skill` | **消した**：`data-preview-opponent`（相手は重ねの中の対戦カード）、行の `data-punches`・`data-taken`・`data-down`。待ち時間（`src/ui/timing.js`）：`card` 1800ms／動きを減らす設定 0、`skill` 1000／0、`stakes` 2200。押しっぱなしの表 `holdNames`。**1画面に収める**（`data-fit`）：省く順は 道のり → 解説 → 棒 → このあとの1行、それでも越えれば段1〜3（`.fi-fit1`〜`.fi-fit3`）で詰め、空いた分へ このあとの1行 → 棒 → 解説 → 道のり の順に戻す（道のりは最後に戻す。回21b）。高さ 700 以上の詰めの段はすき間も詰める（段1 6px・段2 4px・段3 3px、上下の余白も。CSS 変数 `--fi-gap`・`--fi-pb`・`--fi-next-h`）。表示領域の高さは `min(innerHeight, clientHeight)`。自分の名前の字の大きさは「今の大きさ」と「枠÷文字数−1px」の小さい方（`@supports (min())` の中。D-162）。対戦カードの真ん中の列の 39px は「下馬評」3字ぶんで、字数を変えるときは直す |
| `practice`（T-611） | 次の試合の行 `.pr-next-row`、対戦カードの形 `data-mc-form="card" \| "line"`（高さ 600 以上は card、600 未満と省く順 `mc-line` では line）、省き切っても幅を越えるときだけ2行に折り返す `data-wrap`、自分の側なしの対戦カード（`data-power="own"`。`opts.ownPower`）、試合なしの期 `data-next-fight="none"`・`data-nofight-next`・`data-nofight-reason`、再起戦の目標 `data-goal-comeback`、目標の短い形 `data-goal-compact`（段4 まで）。省く順に `comment`・`mc-line` を足した | スピンの前の埋もれ（試合なし）は知らせ（`data-notices`）に出さず、次の試合の行で言う。**次の試合の1行の相手の名前は、幅320×568（D-155 (3)）と 360×560 で懸かるものがあるとき（D-160 (3)）省いてよい**（下馬評は残す）。解説の一言は高さが足りないと省く（試合の画面の対戦カードで必ず読める。D-155 (2)） |
| `promote`（T-611） | 挑戦の声の下馬評 `data-challenge-odds`（7節 E46 の `current.odds`） | |
| `titlechoice`（T-611） | `data-chance` は下馬評の札（比と言葉。**% は出さない**。D-150）、`data-strength`（`odds.label`） | 上の表の titlechoice の行の「`data-chance`（E1 の `chance` そのもの。文字は%に丸め）」を改める |
| `advice`（T-611） | `data-chance-text`（`current.chanceText`。「3割」の形） | |
| `mode`（T-612） | カードは2つ（通常・接待）。`mode-card-cap`（能力の上限の札）を消した | |
| `created`（T-612・回17c） | 伸びしろの札（`data-ceil`。`view.abilities[].ceilingRank` の字）と凡例 | |
| `seniors`（T-612） | 合計の上限の字を消した（M6-3） | |
| `howto`（T-612） | `data-sections` は11：`modes`・`roles`・`ceiling`・`rates`・`perks`・`skills`・`fight`・`weight`・`gyms`・`injury`・`save`（この順） | |
| `result`（T-613） | 必殺技 `data-skills`（数）・`data-skill`（キー）・`data-skill-line`、ないとき `data-skill-none` | 伸びしろは出さない（D-157 (1)） |
| `book`（T-613） | モードの札 `data-book-mode`、必殺技 `data-book-skills`（数）・`data-skill`・`data-skill-line`、ないとき `data-skill-none` | 古い記録の `skills` は `config.skills` で読む（7節 M6-7） |

#### M5 と M6 の T-609 で入った画面の目印（回45）（M5 の回45 で PM が書いた。宿題の「PM（M5 の回32）」の2行、「PM（M6 の回35）」の T-609 の行、「PM（回45 の api.md）」の行。実装〔HEAD 33813dd の `src/ui/`・`src/styles/`〕のとおり）

ここに書いた目印の言葉と値は、どれも view・イベント・config のまま（画面で条件・確率・合計を計算し直さない。K5）。省く・詰めるの仕方は見せ方だけで、ゲームのルールは持たない。

| 画面 | 目印 | 中身 |
| --- | --- | --- |
| `practice` 帯（T-513・T-609・T-611） | 帯の4行目 `data-goal-row`：段の名札（`config.outlook.stripLabels.stage`「ランキング」）・`data-distance`・名札「次の目標」・目標 `data-next-goal`（スピンの前は `view.goal.label` で `data-goal`〔目標のキー〕を立てる。止まったリールのあいだは帯の値の `progress.nextGoal` の名前だけで、距離を出さない）・距離 `data-goal-left`（`parts.goalLeft`）・再起戦の札 `data-goal-comeback`。帯の1行目の札 `data-badge="champion" \| "ranked"`（`view.career.badge`。E47）。ピンチ（`view.danger.level` が `pinch`）のとき帯に `data-pinch`（縁を赤く） | 行は増やさない。4行目が幅を越えたら、名札「次の目標」→ 名札「ランキング」→ 距離 → 再起戦の札の順に省く（`data-goal-compact="1"`〜`"4"`）。それでも越えれば2行に折り返す（`data-wrap`）。1行目は札があって幅を越えるときだけ級 `data-class` を省く。**つなぎの字**（「あと」「か」「など」「選択まで」）と単位の付け方は画面が持つ（7節「M5 で足したもの」の「言葉」の決まりのまま。宿題の「つなぎの字『選択まで』を config に置くか」は、画面に置いたまま〔`parts.goalLeft`〕とした。単位の言葉は `config.outlook.stepUnits`） |
| `practice` 知らせ（T-513・T-609） | 入れ物 `data-notices` の中に、ピンチの1行 `data-notice="danger"`（`data-danger-item`〔いちばん重い項目のキー〕・`data-danger-level`・札 `data-pinch-tag`〔pinch のとき。`config.outlook.pinchLabel`〕・言葉 `data-danger-label`〔`parts.phrases` のふつうの形＋`joinNumbers`。`injuryRisk` がいちばん重いときは札の形〕・添えた札 `data-injury-risk`〔いちばん重いものがほかの項目で `injuryRisk` もあるとき〕。札が言葉と並んで折れるときは行に `data-risk-wrap` を立てて札を次の行へ）、あふれ `data-notice="overflow"`（1つずつ `data-overflow="リールの能力のキー"`・`data-overflow-to`・`data-overflow-amount`。止まったリールのあいだ）、必殺技を覚えた `data-notice="skill"`（1つずつ `data-skill-gained="技のキー"`・`data-skill-line`・「超」に上がったときは `data-skill-from="元の技のキー"`。スピンの前だけ） | pinch の1行は省かない。warn の1行は入らなければ省く（下の省く順の `warn`）。止まったリールのあいだは、ピンチ・その期に覚えた技を出さない（決着が分かるため） |
| `practice` スピンの上の欄（T-513・T-611） | 入れ物 `data-outlook`（スピンの前だけ）。道のり `data-ladder`（段 `data-ladder-step="段のキー"`・`data-state`。高さ 640 以上だけ）。次の試合 `data-next-fight="試合の種類のキー"`・大一番 `data-big`・札 `data-big-tag`（`config.outlook.bigLabel`）・`data-next-fight-label`・`data-next-fight-rounds`・懸かるもの `data-stake`（対戦カードの形は上の「M6 で入った画面の目印」の practice）。前の期のまとめ `data-recap`・形 `data-recap-form="card" \| "line"`（card は高さ 640 以上）・見出し `data-recap-title`・総合 `data-recap-total`（`data-before`・`data-after`・`data-delta`）・いちばん伸びた能力 `data-recap-top="能力のキー"`・試合 `data-recap-fight="結果のキー"`（`data-outcome`）・順位 `data-recap-rank`（`data-before`・`data-after`）・出来事の札 `data-recap-event="キー"` | **まとめの順位を出さない条件**：前後の順位が同じとき（動いていない）と、その期の出来事に王座（`titleWon`・`titleDefended`・`titleLost`）があるとき（王者の順位は画面に出さない内部の値。T-512 の報告）。圏外は `config.career.ranking.unrankedLabel`。line の形で幅を越えたら、順位 → 試合の結果の順に省く。大一番の予告と、埋もれで試合なしの行（`data-nofight-next`）は省かない |
| `practice` 能力一覧と必殺技の欄（T-513・T-609） | 能力の行 `data-ability`：ランクの字 `data-rank-letter`、伸びしろの小札 `data-ceil="伸びしろの字"`（`view.abilities[].ceilingRank`。数は出さない）、天井の能力は行に `data-at-ceiling` と札 `data-max`（ランクと伸びしろの2つの欄にまたがる「MAX」。`config.ceilings.maxLabel`）、下がった能力は行に `data-ab-down`（伸びしろと差の2つの欄にまたがる「DOWN」。差の欄の `data-down` は今のまま）、値の棒 `data-ab-bar`（高さ 700 以上だけ見せる。長さは値÷`config.abilityCap`）。伸びしろの見出し `data-ceil-head`（いちばん後ろの能力のあとの1つ。省いたときは一覧に `data-head-cut`）。高さ 700 以上で入りきるときの2段の行は一覧に `data-ab-wide`。必殺技の欄 `data-skills`（1つずつ `data-skill="技のキー"`・`data-skill-line`。その期に覚えた技は `data-skill-new`）。止まったリールの天井のリールは `data-at-ceiling` と伸びの欄の `data-max`（「MAX」） | 止まったリールのあいだは、その期に覚えた技を伏せる |
| `practice` 1画面に収める（T-210・T-513・T-609・T-611） | `.pr` の `data-omit`（空白区切りで、省いたものの名前）。省いた要素に `data-cut`。詰めた段 `data-fit="1"`〜`"4"` | **省く順**：`ab-compact`（2段の行を1段に）→ `comment`（対戦カードの解説）→ `ladder` → `recap-card`（まとめを line に）→ `recap` → `ceil-head` → `skills` → `mc-line`（対戦カードを1行に）→ `risk`（添えた札）→ `warn` → `fight`（ふつうの試合の予告。大一番と埋もれの行は省かない）。それでも越えれば段1〜4 で詰め、詰めたあとに空いた分へ、省いたものを後ろ（大事なほう）から戻してみる（戻して越えるなら省いたまま）。表示領域の高さは `min(innerHeight, clientHeight)` |
| `practice` そのほかの測り（T-513・T-609） | 計測の字がリールの絵のグローブにかかるときだけ、字を1pxずつ縮めた大きさ `data-metric-fit="字の大きさ"`（計測の要素に）。伸びの内訳を高さ 700 以上で開いたときの形 `.pr` の `data-detail-form="stack" \| "cover"`（stack：内訳を中身の高さにして能力一覧の上に置く。高さは `.pr-lower` の CSS 変数 `--detail-h`。それで収まらなければ cover：今までどおり能力一覧の欄いっぱいに重ねる）。縦に長い画面（高さ 700 以上）は、残りの高さの一部をリールの窓に回す（`.pr-reels` の CSS 変数 `--reel-grow`） | 高さ 700 未満は `data-detail-form` を立てない |
| `fight`（T-514・T-518） | 懸かるものの1行 `data-stakes`（1つずつ `data-stake`。勧告のおそれ〔`adviceRisk`〕があれば行に `data-must-win` で、ピンチの札 `data-pinch-tag` と「負けると引退勧告のおそれ」を1つの折れない組 `data-stake-group="adviceRisk"` にする）。大一番は見出しに `data-big`・札 `data-big-tag`。大一番の予告の段 `stakes`（演出。重ね `.fi-preview`・`data-fx-scene="stakes"`、`data-preview-kind`・`data-preview-title`・`data-preview-stake`）。大一番の結果 `data-big-result="win" \| "loss"`（結果の箱に）、届いた懸かりものの札 `data-big-got="promote" \| "ranked"`（昇格は `data-got-class`。新王者は今の `data-title-won`）、届かなかったら「〇〇ならず」の札 `data-missed="懸かったもののキー"`（`config.outlook.missed`）。このあとの1行は `parts.goalPanel`（`.fi-goal`。名札「このあと」、高さ 700 以上は道のり） | 届いたかはイベントで見る（王座は `titleWon`、昇格は `promoted` の `to` が懸かった級、ランカー入りは `promoted` の `to` が `ranked`）。懸かるものの1行は省かない。**1画面に収める**の省く順と戻す順は上の「M6 で入った画面の目印」の fight（`data-omit` は `ladder`・`comment`・`bars`・`goal`。M5 の回14 の「`ladder`・`goal` だけ」は M6 で足して今の形）。**段の足し直し**（T-515a・T-518。D-167 (2)）：このあとの1行は、戻して越えるときに段を足し直して入るなら戻す（どの大きさでも。省くのは段3 まで詰めても入らないときだけで、そのときは段も戻す）。足し直した段のまま、続く棒・解説・道のりも戻してみる |
| `promote`（T-514） | 王座への挑戦の声で、札に `data-big`・`data-big-tag`（王座戦はいつも大一番）。昇格とランカー入りの「次の目標」は `parts.goalPanel`（`.pm-goal`。`noChance`） | |
| 知らせの画面と classchange・gymrank（T-515a・T-515b） | 目標の1行 `data-notice-goal`（`parts.noticeGoal`。高さ 700 以上だけ見せる。上の「共通の部品」）。milestone の倍率の棒 `.ms-stage-bar`（中の `.ms-stage-fill` の長さは CSS 変数 `--ms-rate`〔その時期の倍率÷いちばん大きい倍率〕。高さ 700 以上で、節目が成長型の判明1件〔`data-items="1"`〕のときだけ見せる。`aria-hidden`）。titlechoice の防衛が苦しいとき（`view.danger` に `defenseHard`）は次の防衛戦の箱に `data-danger="defenseHard"` と言葉 `data-danger-label`。advice の言い切りの形（`data-advice-form="hopeless"`）の目標の欄は、名札を「次の目標」から「**断って続けるなら**」にする（PO の決定 D-170 (3)） | 目標の欄の自己テストは `ui.goalPanelCheck(root, goal, opts)`（`src/ui/selftest-fight.js`。fight・promote・知らせの画面が使う）：`view.goal` があれば欄がちょうど1つで、目標・距離・道のりが view のまま、道のりは高さ 700 以上だけ見え、評価の言葉と点数を出さない。`view.goal` がなければ欄がない。知らせの画面の目標の1行の項目（`src/ui/selftest-protest.js` に8画面〔protest・milestone・injury・gymrank・honor・advice・titlechoice・classchange。transfer は T-729 で外した〕分をまとめて置く）は、引退に向かう画面（honor、ドクターストップ、3回目の不合格、advice の `last`）では欄がないこと、ほかは画面が渡すはずの目標（protest は押した先を `game.preview` にかけた `view.goal`、ほかは `view.goal`）を読み、あれば欄があって `ui.goalPanelCheck` に合い高さ 700 以上だけ見えること、なければ欄がないことを見る（T-518 で、欄がないときに目標を見ずに合格していた甘さを直した） |
| `seniors`（T-506b・D-173） | 相性の倍率 `.sn-affinity-rate` は相性の言い方の最後の `.phrase-word` の中（上の「`parts.phrases` の M5 の書き足し」）。先輩がいないときの空の文 `.seniors-empty`（`data-empty`）は、高さ 700 以上で一覧の高さいっぱいの点線の枠（上の「縦の空きの検査」の最後の項） | |
| `transfer`（T-521。D-179〜D-181。形は T-729 で替えた） | ジムの名前 `.tr-name`（`data-gym-name`）は半分の幅の入れ物 `.tr-name-box`（`container-type: inline-size`）の中で、`style="--tr-len:N"`（文字数）を使い `max(13px, min(17px, calc(100cqw / var(--tr-len, 99) - 1px)))`。省略記号・切り落とし・2行は使わない。★4項目の欄（T-520）は T-729 でなくなった | 自己テスト「移籍の話：どのジムのいちばん長い名前も欄に1行で収まる（T-521）」と `tests/e2e/transfer-long-gym.e2e.mjs` |

**動きを減らす設定の移り変わり**（M5 の回14 の差し戻しの直し。宿題の「PM（M5 の回32）」の (d)。回45 で書いた）：`src/styles/base.css` の `@media (prefers-reduced-motion: reduce)` で、`transition-duration: 0s`・`transition-delay: 0s`（`animation-duration` は 0.001ms のまま）。0.001ms にすると、WebKit で描いた直後に測る値が移り変わる前の値になる（画面の測り〔省く・詰める〕が狂う）ため。

見本（`listPresets()`）は、開くたびに同じ見た目になるようにする（乱数を固定し、時刻や終わらないアニメーションを入れない）。e2e が基準画像と許容0画素で比べる（D-042）。

### URL の引数

| 引数 | 中身 |
| --- | --- |
| `?screen=名前` | その画面を直接開く（M3 の T-302 から、保存はそのページの中だけの入れ物〔メモリ〕を読み書きし、本物の localStorage に触らない。D-089。8節「読み書きする先」） |
| `?preset=名前` | その画面の見本（保存は `?screen=` と同じくメモリ。D-089） |
| `?seed=N` | 乱数のシードを固定する（整数として読めたとき。9節「画面の進行」のシード）。M3 の T-302 から、本物の保存を**読まず**（0人として遊ぶ）**書かない**（名鑑への保存も前回の設定も。`Dopa.ui.storage.kind()` が `'seed'`、`add`・`writeLast` は `'seed'`）。整数として読めない値（`abc`・空・`1.5`）はシードを使わず、保存はメモリ。D-089。8節「読み書きする先」 |
| `?selftest` | 画面内の自己テストを走らせる（保存は `?screen=` と同じくメモリ。D-089） |
| `?sim` | 同じエンジンで数万人分を回し、結果を出す（M3 の T-305 で入れた）。`?sim` があれば（値は見ない）`sim` の画面を開き、`Dopa.ui.params.sim` が真。`?screen=` もあるときは `?screen=` に従う（`src/ui/app.js`：開く画面は `?screen=` の画面、なければ `?sim` で `sim`、どちらもなければ `title`）。下の「`?sim` の画面」 |
| `?name=long` | 選手の名前を8文字の見本にする（名前の折れの確認）。この引数だけなら、保存は本物の localStorage のまま（D-089。PO の返事 2026-12-14）。M7 の T-708 から、見本の試合の相手の名前も8文字（「レナト・オカンポ」）にする（検査用の1枚だけ。`src/ui/selftest-names.js`。乱数・数字・操作は変わらない） |

**本物の localStorage を読み書きするのは、`?seed=`・`?screen=`・`?preset=`・`?selftest` のどれも付かない起動だけ**（PO の決定 D-089。8節「読み書きする先」）。`?sim` はこの4つに入っていない（`?sim` だけのページの `kind()` は `'local'`）が、`sim` の画面は保存に触らず（`Dopa.ui.storage`・localStorage・`Dopa.ui.game` を使わない）、`sim` から進行でゲームやタイトルに入る道もない（T-305 で作らなかった。qa が e2e で Storage の読み書きが0回であることを確かめた）ので、この決まりとぶつからない。道を作るときは、この決まりとの関係を先に決める

### `?sim` の画面（`sim`。M3 の T-305 で入れた。D-085 (7)・D-086・D-095）

企画書18節「`?sim` で同じコードで数万人分を回し、モード別・階級別・ジム別の王座獲得率を表示する」。開発とバランスを見るための隠しの入口で、タイトルからは開かない。エンジンの局面のない画面で、保存（`Dopa.ui.storage`・localStorage）にも進行（`Dopa.ui.game`）にも触らない。

- 開き方：`?sim`（`Dopa.ui.params.sim`）か `?screen=sim`（既定の状態）。`listScreens()` は23個。縦に動いてよい画面（表の入れ物が中だけ縦に動く箱 `.scroll`。`SHORT_SCREENS` には入れない）
- 人数（モードごと）：1000・5000・20000 から選ぶ。既定は 5000（D-085 (7)）。人数の候補と既定は、画面の側（`Dopa.ui.sim.COUNTS`・`Dopa.ui.sim.DEFAULT_COUNT`）に置く。ゲームの数値ではなく、測る道具の設定なので config には置かない（`Dopa.ui.timing` の待ち時間と同じ扱い。D-086）。シードはいつも `SEED0`（1）から（同じ人数なら同じ表。D-095 (4)）
- 回し方：`config.modes` の順に、各モード `Dopa.sim.many({ n, seed0, mode, policy: 'mixed' })`（`policy` は 9.5節の「若いうちは上へ、年がいったら勇退」。ほかの `options` は省く）。固まらないように `CHUNK`（20）人ずつ `seed0` を `SEED0 + そのモードで回した人数` にずらして呼び（`many({ n: 100, seed0: 1 })` と `many({ n: 100, seed0: 101 })` をつなげたものは、`many({ n: 200, seed0: 1 })` と同じ行になる）、1回ごとに `setTimeout(…, 0)` で手を離して進み具合を描き直す。画面を離れたら（描き直した・入れ物が外れた）止めて、`run` の Promise は `null` で解決する。回しているあいだは `Dopa.ui.screenBusy` に Promise を置く（共通の自己テストは、それが解決するまで〔8秒まで〕待ってから測る。`src/ui/selftest.js`）
- 表（3つ）：モード別（`config.modes` の行。`Dopa.sim.stats(そのモードの行)`）、階級別・ジム別（ふつうのモード〔`normal`〕の行を `row.weightClass`・`row.gym` で分けて、組ごとに `Dopa.sim.stats`。並びは `config.weightClasses`・`config.gyms` の順。人数0の組は出さない。見出しは「階級別（通常）」のようにモードの名前を添える）。列：人数（`n`）、王座獲得率（`titleRate`）、最高位の内訳（`domesticRate`・`pacificRate`・`worldRate`。列の見出しは `config.career.titles` の `label`）、スピン数の中央値（`spinMedian`。見出しは「スピン中央値」。D-095 (2)）。モード別の表の下に、引退の形の割合（7節 E31 の `endingRates`。行は `config.career.endings` の全部の形、列はモード、名前は `label`）
- **率を画面で計算し直さない**：出すのは `Dopa.sim.stats` の値だけ（行を分けるのは表を作るためで、率の計算は `stats` がする）。画面の側の計算は見せ方の丸めだけ（`format`）
- 画面の言葉（見出し「バランス検証」、説明の1行、「人数（モードごと）」、表の見出し、進み具合の文など）は画面が持つ（開発の道具の画面のため、M3 では認める。D-095 (3)。M4 でも config に移さない。PO の決定 D-100 (8)）
- 主ボタンは「回す」（`data-primary`・`data-action="run"`）。回しているあいだも主ボタンはちょうど1つ（押せない形〔`disabled`・`aria-disabled="true"`〕にし、文字は「回しています」）。人数のボタンも回しているあいだは押せない
- 見本：既定 `sim`（回す前。既定の人数 5000 が選ばれている。表はなく、`data-sim-empty` の1行）、`sim:done`（各モード `PRESET_COUNT`〔40〕人を `SEED0` から、同じ道〔`many` を `CHUNK` ずつ〕で手を離さずに回し終えた表。開くたびに同じ。K3）

`Dopa.ui.sim` の口（`src/ui/screen-sim.js`。DOM に触らない口は node からも読める。`tests/build/sim.test.js`）：

```js
Dopa.ui.sim.COUNTS          // [1000, 5000, 20000]
Dopa.ui.sim.DEFAULT_COUNT   // 5000
Dopa.ui.sim.PRESET_COUNT    // 40（見本 sim:done の人数。ふつうのモードの40人で、階級7つ・ジム5つの組がどれも1人以上になる）
Dopa.ui.sim.SEED0           // 1
Dopa.ui.sim.POLICY          // 'mixed'
Dopa.ui.sim.CHUNK           // 20（1回の手番で回す人数）
Dopa.ui.sim.tables(rowsByMode, config?) -> { columns, mode, weight, gym }
  // rowsByMode：{ normal: rows, easy: rows, veryEasy: rows }（Dopa.sim.many の行）。config を省けば Dopa.config
  // columns：[{ key, label, parts?, kind }]（titleRate・domesticRate・pacificRate・worldRate・spinMedian。parts は狭い列で折る切れ目）
  // mode：{ key: 'mode', title, rows: [行], endings: { title, modes: [{ key, label }], rows: [{ key, label, rates: { モード: 割合 } }] } }
  // weight・gym：{ key, title, rows: [行] }。行は { key, label, n, titleRate, domesticRate, pacificRate, worldRate, spinMedian }（stats の値のまま）
Dopa.ui.sim.format(kind, value) -> 文字  // 見せ方だけ。'rate' は%・小数1桁（「34.5%」）、'count' は3桁区切りと「人」（「5,000人」）、'median' は数のまま
Dopa.ui.sim.run(n) -> Promise<rowsByMode | null>  // いま開いている sim の画面で回す（主ボタンと同じ道。n を省けば選んでいる人数）。
                                                   // 回している途中ならその Promise。画面が開いていなければ reject。e2e が小さい人数で動きを確かめる入口
Dopa.ui.sim.current() -> { count, status, done, total, mode, n, rowsByMode } | null  // いまの画面の状態（検査用。status は 'idle'・'running'・'done'）
Dopa.ui.sim.data(preset) -> data  // 画面に渡す状態（null は既定 { count: 5000 }、'done' は見本 sim:done）。addScreen の data・presets と同じもの
```

目印（e2e と自己テストが読む）：

| 目印 | 中身 |
| --- | --- |
| `.sm` の `data-sim-state` | 画面の状態 `idle`（回す前）・`running`・`done` |
| `data-sim-count="人数"` | 人数のボタン（3つ）。選んでいるものに `aria-pressed="true"`。回しているあいだは `disabled` |
| `data-sim-progress` | 進み具合（`role="status"`）。`data-sim-done`（回し終えた人数）・`data-sim-total`（人数×モードの数）。文は `data-sim-progress-text`（回す前は案内、回しているあいだは「モード名　N / M人」、回し終えたら「モードごとにN人を回し終えました」） |
| `data-sim-list` | 表の入れ物（`.scroll`）。回し終えるまでは `data-sim-empty`（「表は回し終えると出ます」）の1行だけ |
| `data-sim-table="mode" \| "weight" \| "gym"` | 表。`data-sim-rows="行の数"`。列の見出しの行 `data-sim-cols`、見出し1つずつ `data-sim-col="列のキー"` |
| `data-sim-row="キー"` | 行（モード・階級・ジムのキー）。人数は `data-sim-cell="n"`、値は `data-sim-cell="列のキー"`。どのセルも `data-value` に `stats` の値そのもの（文字は `format` の丸め） |
| `data-sim-endings` | 引退の形の割合の入れ物（モード別の表の中）。列の見出し `data-sim-col="モードのキー"`、行 `data-sim-ending="引退の形のキー"`、値 `data-sim-cell="モードのキー"`（`data-value` は `endingRates` の値そのもの） |

- 自己テスト（`src/ui/selftest-sim.js`。7項目）：人数のボタン3つと押された形、主ボタン「回す」、表の有無と3つの表、表の値が `Dopa.ui.sim.tables` と同じ（`data-value` と%の文字）、名前が config の `label`、最初の1画面（390×844）に見出し・人数のボタン・モード別の表の頭が見える、進み具合が状態と合う
- テスト：`tests/build/sim.test.js`（node の `Dopa.sim.many`・`stats` の値と `tables` と画面の値の突き合わせ、小分けとつなぎ、タイトルに入口がない）、e2e の `tests/e2e/sim.e2e.mjs`（`sim run small`・`sim preset done`・`sim buttons`・`sim no entry`・`sim done layout`。期待値は `tables` を使わず `many`・`stats` から作る）
- 本番の人数の時間（node の測り。T-305 の qa）：1000人×3モードで約10秒、5000人で約43秒、20000人は約3分の見込み。小分けの人数と進み具合の出し方は変えない（PO の決定 D-100 (7)。M4 の T-410 で直したのは文の折れと、回す前の空の棒の見た目だけ）

## 9.5 バランス検証の入口（M1 で追加）

（**M6 で変えた**。実装済み（2026-12-23）。7節「M6-9」：`mode` は `normal`・`veryEasy`〔`easy` は読み替え〕、`rowsByMode` は `{ normal, veryEasy }`）

```js
Dopa.sim.playOne(options) -> summary     // 1人分の自動プレイ
Dopa.sim.many(options) -> [summary]      // n 人分
Dopa.sim.stats(rows) -> stats            // 王座獲得率、スピン数、引退の形などのまとめ
Dopa.sim.topShare(rows, p, test) -> ...  // 上位の帯での割合（I8 に使う）
```

`options` は `seed` / `mode` / `policy` / `advice` / `seniorBonus` / `style` / `weightClass` / `gym`。M6 の T-606 で `watch` を足した（真なら、局面 `term` の期ごとに view を作って警告を数え、行の `warnings` に入れる。遅くなるので測るときだけ。省けば `warnings` は `null`。7節 M6-9。回45 で書いた）。

- `policy`：`'defend'`（防衛を続けて、勇退の条件を満たしたら勇退）／`'moveUp'`（必ず返上して上へ）／`'mixed'`（若いうちは上へ、年がいったら勇退）
- `advice`：`'accept'`（勧告をすべて受ける）／`'refuse'`（3回とも断る）
- ブラウザの `?sim` と `tools/sim.mjs` が同じこのコードを使う（`docs/dev-plan.md` 8節）
- `Dopa.sim.stats` の戻り値に、引退の形ごとの割合 `endingRates` を足した（M3 の T-307。7節 E31。`?sim` の画面〔T-305〕が使う。いまある項目は変えていない）

## 10. 変えるとき

この約束を変えるときは、PM の承認が要ります（`CLAUDE.md`）。変えたら、この文書と `docs/decisions.md` の両方を直してから、エンジンとUIの担当に伝えます。
