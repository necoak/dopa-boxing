'use strict';
// ゲームの進行（T-203）。エンジンの状態を1か所で持ち、局面（phase）で画面を選ぶ。
// UI はゲームのルールを持たない（CLAUDE.md「コードの決まり」）。使うエンジンの名前は docs/api.md 2節のものだけ
// （Dopa.engine の create・apply・view・actions。K5）。
//
// 画面が受け取る状態（data。エンジンの局面を描く画面は全部この形）
//   { state, view, actions, events }
//   - state   : エンジンの状態（画面は直接読まない。進めるときに game.act へそのまま返す）
//   - view    : Dopa.engine.view(state)。画面はこれを描く
//   - actions : Dopa.engine.actions(state)。この中にない操作のボタンは出さない
//   - events  : この状態に来たときの操作が返したイベント（起動直後や見本の既定は []）
//   - saved   : （あれば）create に渡した保存した選手（Dopa.save の記録の配列。T-206）。エンジンの view にない
//               保存の中身（先輩のカードの戦績など）を画面が読む。act が次の画面の data へ持ち越す。
//               begin が保存（Dopa.ui.storage.load）を読んで入れる（T-302。読めないときは空の配列）
//   - saveStatus : （あれば）局面 result に着いたときの保存の結果（'saved' / 'seed' / 'failed'。保存しなかったら null）。T-302。
//               act・proceed が次の画面の data へ持ち越す（honor → result）
//   - last    : （あれば）前回の設定（{ mode, name, style, weightClass, gym, seniors }。T-309）。game.beginLast で始めたゲームだけが持ち、
//               act・proceed が次の画面の data へ持ち越す。階級選択・先輩選択・ジム選択が「前回」の印を付けるのに読む（game.lastMarks）。
//               見本は書き付けの last で渡す（src/ui/presets.js）
//   作るのは game.frame(state, events)。見本も同じ形で作る（T-204 の見本の仕組みはこれに合わせる）。
//
// 画面からの進め方
//   Dopa.ui.game.act(data, action, opts)  data.state に action をかけ、返った状態の局面の画面へ移る。
//                                   rejected が返ったら画面を変えずに { ok: false, reason } を返す（例外も console.error も出さない）。
//                                   opts（省略可。T-208）：{ screen, draft }。screen があれば、返った局面の画面ではなくその画面に描く
//                                   （練習の「止まったリール」：スピンのあと、局面が何であっても先に practice で結果を見せる）。
//                                   draft があれば、描く data に data.draft として足す（practice は { stopped: true }。押しっぱなしで
//                                   続けて回した期は { stopped: true, auto: true }。T-404・D-118）
//   Dopa.ui.game.proceed(data, opts) data の状態とイベントのまま、その局面の画面へ移る（T-208。act の opts.screen で寄り道した
//                                   画面から、本来の局面の画面へ進む。エンジンの操作はかけない。新しい data は draft を持たない）
//   Dopa.ui.game.find(data, test)   data.actions から test(action) に合う操作を1つ探す（なければ null）
//   Dopa.ui.game.doctorStop(events) events の中のドクターストップ（injury のイベントで effect が 'retire'）を返す（なければ null）。
//                                   T-213。ドクターストップは局面 injury に入らずに引退する（局面は result）ので、spin のあとに
//                                   寄り道する画面（practice の止まったリール・fight）が、これを見て injury の画面（injury:stop の形）を挟む
//   Dopa.ui.game.honorable(events) events の中の勇退（retired のイベントで ending が 'honorable'）を返す（なければ null）。T-215。
//                                   局面 result に着いた操作のイベントにこれがあれば、進行は結果カードの前に勇退の画面 honor を出す
//                                   （来る道は4つ：titlechoice の「勇退する」、王者への勧告を受けたとき、勇退の条件を満たした選手が
//                                   ふつうの勧告を受けたとき・練習の「自分でやめる」〔言い方は「勇退する」。T-523〕。T-522）。honor の「次へ」は
//                                   proceed(data, { screen: 'result' }) で結果カードへ
//   Dopa.ui.game.preview(data, action)  試しにかけた先の view（rejected なら null）。画面は変わらない（先輩選択の合計など）
//   Dopa.ui.game.begin()            新しいゲームを作って、最初の局面（mode）の画面へ（タイトルの「はじめる」）。
//                                   保存した選手（Dopa.ui.storage.load の records）を create の saved と data.saved に渡す（T-302）
//   Dopa.ui.game.beginLast(last)    「前回と同じ設定で」（T-309）。新しいシードと保存した選手（begin と同じ）でゲームを作り、
//                                   chooseMode（last.mode）と createBoxer（last.name・last.style）をかけて、抽選の結果（局面 created）の画面へ。
//                                   data.last に last を入れる。last が null・形が違う（Dopa.ui.storage.cleanLast が null）・操作が rejected の
//                                   ときは begin() と同じ（mode の画面。例外も console.error も出さない。D-092・D-093）
//   Dopa.ui.game.lastOf(view)       その view から前回の設定（last の形）を作る（T-309。chooseGym のあとの view。作れなければ null）
//   Dopa.ui.game.lastMarks(data)    その data の画面で「前回」の印を付けるカードのキーの配列（T-309。weightClass は階級のキー、
//                                   seniors は先輩の id、gym はジムの種類のキー。data.last がない・ほかの局面なら []）
//   Dopa.ui.game.titleData()        タイトルの data（{ hasLast, sound }。Dopa.ui.storage.readLast() が読めたときだけ hasLast が真。T-309。
//                                   sound は音と振動の設定 'on'・'off'〔Dopa.ui.sound.enabled()。T-403〕）
//   Dopa.ui.game.toTitle()          タイトルへ戻る（モード選択の「戻る」。エンジンの外へ出る）。前回の設定を読んで描く（titleData。T-309）
//   Dopa.ui.game.openOutside(name, data)  エンジンの外の画面（選手名鑑 book。T-216。遊び方 howto。T-217）を開く（タイトルの「選手名鑑」「遊び方」）。
//                                   data を省けば既定の状態（def.data）。渡せばそれで開く（T-302。タイトルの「選手名鑑」は保存を読んだ data）。
//                                   toTitle と同じく、エンジンの状態を手放し、起動が立てた目印を外してから開く
//   Dopa.ui.game.fixedSeed()        ?seed= が使われるときのシード（整数）。なければ null（T-302。Dopa.ui.storage の noSave が見る）
//   Dopa.ui.game.screenFor(phase)   局面に対応する画面名（docs/api.md 4節の表。画面がまだなくても名前は返す）
//   Dopa.ui.game.current()          最後に frame で作った data（検査用）
//   Dopa.ui.game.live(data)         進行が画面を移して描いた data か（act・begin で来た画面。T-207）。?screen= で直接開いた
//                                   画面の data と見本は false。タップなしで次へ進む画面（gymrank）は、これが真のときだけ進む（K3）
//   Dopa.ui.game.cued(data, type)   演出のきっかけ（T-408・D-120。下の「持ち越すきっかけ」）。data が live で、data.events に type の
//                                   イベントがあるか、待ち行列を進めてその画面に着いたときに持ち越したきっかけが type なら真。
//                                   同じ data では1回だけ真（2回目からは偽。同じ data の描き直しでは動かない）
//   Dopa.ui.game.holding()          練習の「スピン」が押しっぱなしになっているか（T-404。下の「押しっぱなし」）
//   Dopa.ui.game.reelHold(data)     練習の止まったリールの演出（reels・zone）と待ち時間 practice に HOLD_RATE をかけるか（T-404・D-118）。
//                                   data.draft.auto（押しっぱなしで次の期の練習に着いて、タップなしで続けて回した期）が真で、いま
//                                   holding() のときだけ真。押し始め（pointerdown）で回した期は、指を押したままでも偽（元の長さ）
//   Dopa.ui.game.grip(ev, node, on) 練習の「スピン」の押し始め（pointerdown）で呼ぶ（T-404）。この押しの click を飲む印を立て、
//                                   on が真なら押しっぱなしを始める（node はその「スピン」。指が離れたかを node と window で見る）
//   Dopa.ui.game.entering()         入れ替わりの守りのあいだか（T-702。D-188 (2)）。別の画面から替わって描いてから timing の守り enter の
//                                   あいだ真。練習・試合の主ボタンは、真のあいだに押されたタップを捨てる（ボタンの見た目は変えない）。
//                                   同じ画面の描き直し（スピンの前 ⇔ 止まったリール）では数え直さない。
//                                   知らせ・選ぶ画面と結果カード（下の NOTICES の14画面。T-719。D-189 (3)）では、守り notice のあいだ真。
//                                   進行が描くたびに数え直し（同じ名前の画面が続いても）、押しっぱなしでも半分にしない。
//                                   そのあいだの click は、どのボタンのものも window の capture で捨てる（画面のファイルは何もしない。
//                                   指で送るスクロールは click ではないので止まらない）。?screen= で直接開いた画面には守りがない
//   Dopa.ui.game.memo(name)         画面だけが持つ入力の控え（name ごとの素のオブジェクト。T-204）。
//                                   エンジンの状態に入らない入力（選手作成の入力欄の名前・スタイルなど）を、「戻る」で
//                                   戻ってきたときに出し直すために使う。begin と toTitle で空に戻る（新しいゲームは空から）
//
// シード（docs/api.md 3節「create の options」）：?seed=N（整数）があればそれ、なければ起動のたびに作る。
// ?screen= で直接開いた画面の既定の状態は、開くたびに同じ見た目にするため、?seed= がなければ PRESET_SEED を使う。
//
// どの局面にも画面がある（T-217 で「準備中」の受け皿を消した）。画面のない局面に進んだら、それは作りの誤りなので例外にする。
//
// 保存の時（T-302。docs/api.md 8節「保存の時と、画面への渡し方」）：act で局面 result に着き（かける前は result でない）、
// かける前の data が game.live で、view.result.saved が真なら、その操作のあと1回だけ Dopa.save.toRecord(state) に
// createdAt（Date.now()）を足して Dopa.ui.storage.add に渡す。結果は data.saveStatus。勇退で honor を挟んでも、
// ドクターストップの寄り道（practice → fight → injury）を挟んでも、局面に着いた act のあとで保存し、proceed は保存しない
// （saveStatus を持ち越すだけ）。?screen= で開いた見本と既定の状態（live でない data）から局面 result に着いた操作では保存しない。
// 同じ id は Dopa.ui.storage.add が二重に保存しない。localStorage には触らない（触るのは Dopa.ui.storage だけ）。
//
// 押しっぱなし（T-404。docs/api.md 9節「押しっぱなし」。企画書17節・V2。D-100 (4)）：
// - 練習の「スピン」は押し始め（pointerdown）で回す（screen-practice.js）。そのとき grip(ev, node, on) を呼ぶ。on（進行が描いた
//   練習〔game.live〕のとき真）なら押しっぱなしを始め、holding() が真になる。押しっぱなしのあいだ、自動で進む画面（止まったリール・
//   王座に挑むもの以外の試合・序列の発表）は待ち時間と演出の長さを Dopa.ui.timing.wait(name, { hold: holding() }) で聞き、
//   次の期の練習に着いたら練習の画面が続けて回す。どの場面を半分にするかは timing の HOLD_SCENES だけが決める
// - 止まる：go で描いた画面が、押しっぱなしの道（HOLD_SCREENS：practice・fight・gymrank）にないとき、または画面の入れ物
//   （#app の直下）に data-stop が立っているとき（王座に挑む試合）、押しっぱなしを止める（halted。holding() は偽。指を離すまで
//   止まったまま。もう一度押すまで、次の期の練習で回らない）。王座に挑む試合は、描くあいだ（演出の長さを聞くとき）は holding() が真
// - 半分にするのは、続けて回した期から（D-118）：押し始め（pointerdown）で回した期の止まったリールは、指を押したままでも、
//   リールの演出（reels・zone）と待ち時間 practice を元の長さにする（1回押して離すのは今と同じ1期。動きを減らす設定でも同じ）。
//   練習の画面は、続けて回した期のスピンに draft.auto を付け、止まったリールの長さを reelHold(data) で聞く。その期の試合・
//   序列の発表など後の場面は、描く時点の holding() で決める（1回押しなら、その時点では離れている）
// - 離す：その押しの pointerup・pointercancel（window と押した node の両方で見る。押した node が画面から外れても、
//   iPhone などはその node にだけ届くことがあるため。touchend・touchcancel も同じ）、指が押し始めの「スピン」の枠の外へ出る、
//   ページが隠れる（visibilitychange）・フォーカスを失う（blur）、begin・toTitle・openOutside で、押しっぱなしは終わる
// - 押したことにしない：grip を呼んだ押しのあとは、次の pointerdown・keydown まで、本物の click（isTrusted）を1回飲む
//   （window の capture で止める）。押し始めで回したあとの click が、描き直した画面（止まったリールの「スピン」や、止まる画面の
//   ボタン）を押したことにならない。プログラムの click()（isTrusted が偽）は飲まない
// - 押しっぱなしのあいだは、長押しのメニュー（contextmenu）と文字の選択（selectstart）を止める。CSS は .pr-spin の
//   touch-action・user-select・-webkit-touch-callout（src/styles/practice.css）
//
// 持ち越すきっかけ（T-408。PO の決定 D-120。docs/api.md 9節「演出（M4）」）：
// - エンジンは、序列の発表（rankAnnounced）と継承（perkInherited）のイベントを、待ち行列にその画面（rankAnnounce・milestone）を
//   積んだ操作のときに出す。前に別の知らせ（protest・injury・promote など）があると、その画面には知らせの「次へ」で着き、
//   着いた操作のイベントにきっかけがない。そこで進行が、きっかけをそれに当たる画面に着くまで持ち越す（CUES の表）
// - act のたびに（settleCues）：(1) 着いた局面が表の局面で（継承は view.current.inherited があるときだけ）、操作が back でなければ、
//   持ち越していた同じきっかけを1つ下ろして、描く data に付ける（cued が読む）。(2) 操作のイベントにきっかけがあって、着いた局面が
//   それに当たる画面でなければ（後ろに積まれている）、持ち越す。(3) 当たる局面が待ち行列（view.queue）にもうないきっかけは捨てる
//   （3回目のプロテスト不合格で引退したときなど）
// - proceed（同じ状態とイベントのままの寄り道）は持ち越しを変えない。begin・beginLast・toTitle・openOutside で空に戻す
//   （新しいゲームとタイトルへ戻ったときに、古いきっかけが残って別の画面で動かない）。保存（localStorage）には入れない
// - ?screen= の見本・既定の状態は live でないので動かない（cued が偽）。「戻る」で戻ってきた画面は、操作が back で、
//   持ち越しを下ろさない。同じ data の描き直しは、cued が同じ data で1回だけ真なので動かない
// - 選手作成の抽選（boxerCreated）は、決定のすぐあとに着くので持ち越さない（D-120。screen-created.js は data.events を見る）
// - T-409 で表に、プロテストの合否（proTestResult → proTest）と、昇格・ランキング（promoted → promote の kind class・ranked）・
//   王座挑戦の声（challengeOffered → promote の kind challenge）を足した。ドクターストップ（injury の effect retire）と勇退
//   （retired の ending honorable）は、きっかけを出した操作の data のまま（proceed・go の寄り道）着くので表に入れない
//
// 前回の設定を書く時（T-309。docs/api.md 8節「前回の設定を書く時」）：chooseGym が通った act のあと1回（ゲームを始めたとき）、
// かける前の data が game.live のときだけ、その時の view から作った last（lastOf）を Dopa.ui.storage.writeLast に渡す。
// ?screen= で開いた見本・既定の状態（gym:last など）からかけた chooseGym では書かない（saveOnResult と同じ決まり。D-092）。
// 書く先は Dopa.ui.storage が URL で決める（何も付けない起動は本物、?screen= などはページのメモリ、?seed= は書かない。D-089）。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});
  const doc = global.document;

  // 局面 → 画面名（docs/api.md 4節の表、docs/backlog.md M2「画面の名前」）
  const PHASE_SCREEN = {
    mode: 'mode',
    create: 'create',
    created: 'created',
    weightClass: 'weight',
    seniors: 'seniors',
    gym: 'gym',
    rankAnnounce: 'gymrank',
    term: 'practice',
    proTest: 'protest',
    promote: 'promote',
    titleChoice: 'titlechoice',
    advice: 'advice',
    injury: 'injury',
    milestone: 'milestone',
    classChange: 'classchange',
    transfer: 'transfer',
    result: 'result',
  };

  // エンジンの外の画面（タイトル）
  const TITLE = 'title';
  // 局面と1対1でない画面：勇退（docs/api.md 4節。retired の ending が honorable のとき、result の前に出す。T-215）
  const HONOR = 'honor';
  // 勇退の引退の形のキー（config.career.endings のキー。イベントにある事実を見るだけで、勇退かを判定し直さない）
  const HONORABLE = 'honorable';

  // ?screen= で直接開いた画面の既定の状態に使うシード（?seed= がないとき）。ゲームの数値ではなく、見本を固定するための印
  const PRESET_SEED = 1;

  let last = null;
  // 進行が画面を移して描いた data（live）。?screen= で開いた画面と見本は入らない
  const moved = new WeakSet();
  // 画面だけが持つ入力の控え（memo）。begin・toTitle で空に戻す
  let memos = Object.create(null);

  // 持ち越すきっかけ（T-408・D-120。上の「持ち越すきっかけ」）。type はきっかけのイベント、phase はそれに当たる画面の局面。
  // fits（省略可）は、その局面の画面のうち、きっかけに当たるものか（継承は受け継いだもの view.current.inherited がある節目のまとめ）
  // T-409 で、プロテストの合否（proTestResult）と、昇格・ランキング（promoted）・王座挑戦の声（challengeOffered）を足した
  // （高3の終わりの節目のまとめ・重い怪我の知らせのあとに「次へ」で着くプロテスト、重い怪我の知らせのあとに着く昇格がある。
  // エンジンは1つの操作で promote・proTest をそれぞれ高々1つしか積まない）。ドクターストップ（injury の retire）と勇退（retired）は、
  // きっかけを出した操作の data（proceed で同じイベントのまま）に着くので持ち越さない
  const kindIs = (kinds) => (view) => !!(view && view.current && kinds.indexOf(view.current.kind) >= 0);
  const CUES = [
    { type: 'rankAnnounced', phase: 'rankAnnounce' },
    { type: 'perkInherited', phase: 'milestone', fits: (view) => !!(view && view.current && view.current.inherited && view.current.inherited.length) },
    { type: 'proTestResult', phase: 'proTest' },
    { type: 'promoted', phase: 'promote', fits: kindIs(['class', 'ranked']) },
    { type: 'challengeOffered', phase: 'promote', fits: kindIs(['challenge']) },
  ];
  // 持ち越しているきっかけ [{ type, phase }]（ページのメモリだけ。保存しない）
  let pendingCues = [];
  // 描いた data に付けた、持ち越したきっかけ（data → [type]）と、cued が真を返した type（data → { type: true }）
  const carriedCues = new WeakMap();
  const usedCues = new WeakMap();

  // 押しっぱなし（T-404）。続けて進む道の画面（ここにない画面を描いたら止まる）
  const HOLD_SCREENS = ['practice', 'fight', 'gymrank'];
  // いまの押しっぱなし { id: pointerId, node, rect, halted, off }。なければ null
  let hold = null;
  // grip を呼んだ押しの click を飲むか（次の pointerdown・keydown で下ろす）
  let swallow = false;
  // 描くたびに守り notice を数え、明けるまで click を全部捨てる画面（T-719。知らせ・選ぶ画面と結果カード）
  const NOTICES = ['gymrank', 'protest', 'promote', 'milestone', 'injury', HONOR, 'gym', 'transfer', 'seniors', 'weight', 'titlechoice', 'advice', 'classchange', 'result'];
  // 入れ替わりの守り（T-702。明けたかを返す関数。まだ画面を移していなければ null）と、進行が最後に描いた画面
  let entered = null;
  let shown = null;

  function engine() {
    return Dopa.engine;
  }

  // ?seed=N を整数として読む。なければ（整数でなければ）null
  function seedParam() {
    const raw = ui.params && ui.params.seed;
    if (raw === null || raw === undefined || !/^-?\d+$/.test(String(raw).trim())) return null;
    const n = Number(String(raw).trim());
    return Number.isSafeInteger(n) ? n : null;
  }

  // 起動のたびに作るシード（32ビットの符号なし整数）
  function randomSeed() {
    const c = global.crypto;
    if (c && typeof c.getRandomValues === 'function') return c.getRandomValues(new Uint32Array(1))[0];
    return Math.floor(Math.random() * 0x100000000) >>> 0;
  }

  // 新しいゲームのシード。preset が真なら、?seed= がなくても決まったシードにする
  function seedFor(preset) {
    const fixed = seedParam();
    if (fixed !== null) return fixed;
    return preset ? PRESET_SEED : randomSeed();
  }

  function frame(state, events) {
    const e = engine();
    last = { state: state, view: e.view(state), actions: e.actions(state), events: events || [] };
    return last;
  }

  // 新しいゲームの最初の状態（局面 mode）。preset は ?screen= で直接開いたときの既定の状態か
  function fresh(preset) {
    return engine().create({ seed: seedFor(preset) });
  }

  function screenFor(phase) {
    return PHASE_SCREEN[phase] || null;
  }

  function rejectedOf(events) {
    for (const ev of events || []) if (ev && ev.type === 'rejected') return ev;
    return null;
  }

  // 起動が立てた目印（見本・知らない画面）を外す。進行で画面が移ったら、もう見本でも知らない画面でもない
  function clearMarks(root) {
    root.removeAttribute('data-screen-unknown');
    root.removeAttribute('data-preset-unknown');
    doc.documentElement.removeAttribute('data-preset');
  }

  // 前の data から次の data へ持ち越すもの（保存した選手 saved。T-206。保存の結果 saveStatus。T-302。前回の設定 last。T-309）
  function carryOf(data) {
    const out = {};
    if (data && data.saved) out.saved = data.saved;
    if (data && data.saveStatus !== undefined) out.saveStatus = data.saveStatus;
    if (data && data.last) out.last = data.last;
    return out;
  }

  // 状態の局面の画面を描く。carry は前の data から持ち越すもの（carryOf。保存した選手 saved と保存の結果 saveStatus）。
  // opts（act から。T-208）：screen があれば局面の画面の代わりにその画面へ、draft があれば data.draft に足す
  // step は act がかけた操作（act から来たときだけ。持ち越すきっかけを決める。settleCues）
  function go(state, events, carry, opts, step) {
    const data = frame(state, events);
    if (step) {
      const cues = settleCues(step, data);
      if (cues.length) carriedCues.set(data, cues);
    }
    if (carry && carry.saved) data.saved = carry.saved;
    if (carry && carry.saveStatus !== undefined) data.saveStatus = carry.saveStatus;
    if (carry && carry.last) data.last = carry.last;
    if (opts && opts.draft) data.draft = opts.draft;
    moved.add(data);
    let name = (opts && opts.screen) || screenFor(state.phase);
    // 勇退（T-215）：局面 result に着いた操作のイベントに勇退（retired の ending が honorable）があれば、結果カードの前に
    // 勇退の画面 honor を出す（docs/api.md 4節）。honor の「次へ」は proceed(data, { screen: 'result' }) で結果カードへ
    if (!(opts && opts.screen) && state.phase === 'result' && honorable(events) && ui.hasScreen(HONOR)) name = HONOR;
    // どの局面にも画面がある（T-217）。ないのは作りの誤り（局面の表と画面の登録が食い違っている）
    if (!name || !ui.hasScreen(name)) throw new Error('局面に画面がありません: ' + state.phase);
    const root = doc.getElementById('app');
    clearMarks(root);
    ui.show(name, data, null);
    // 描き終えてから数える（描くのに時間がかかっても、見えてからの長さを守る）
    if (NOTICES.includes(name)) entered = ui.timing.guard('notice');
    else if (shown !== name) entered = ui.timing.guard('enter', { hold: holding() });
    shown = name;
    haltIfStop(name, root);
    return data;
  }

  // ---- 持ち越すきっかけ（T-408・D-120。上の説明） ----

  function hasEvent(events, type) {
    for (const ev of events || []) if (ev && ev.type === type) return true;
    return false;
  }

  // act のたびに持ち越しを決める。描く data に付ける、持ち越していたきっかけ（type の配列）を返す
  function settleCues(action, data) {
    const out = [];
    const phase = data.state && data.state.phase;
    for (const cue of CUES) {
      const here = phase === cue.phase && (!cue.fits || cue.fits(data.view));
      if (here && !(action && action.type === 'back')) {
        for (let i = 0; i < pendingCues.length; i++) {
          if (pendingCues[i].type !== cue.type) continue;
          pendingCues.splice(i, 1);
          if (out.indexOf(cue.type) < 0) out.push(cue.type);
          break;
        }
      }
      if (!here && hasEvent(data.events, cue.type)) pendingCues.push({ type: cue.type, phase: cue.phase });
    }
    const ahead = (data.view && data.view.queue) || [];
    pendingCues = pendingCues.filter((p) => ahead.indexOf(p.phase) >= 0);
    return out;
  }

  function dropCues() {
    pendingCues = [];
  }

  // 演出のきっかけがあるか（同じ data では1回だけ真）。live でない data（見本・既定の状態）は偽
  function cued(data, type) {
    if (!data || typeof data !== 'object' || !moved.has(data)) return false;
    let used = usedCues.get(data);
    if (used && used[type]) return false;
    const carried = carriedCues.get(data);
    if (!hasEvent(data.events, type) && !(carried && carried.indexOf(type) >= 0)) return false;
    if (!used) usedCues.set(data, (used = {}));
    used[type] = true;
    return true;
  }

  // ---- 押しっぱなし（T-404。上の説明） ----

  function holding() {
    return !!hold && !hold.halted;
  }

  function entering() {
    return !!entered && !entered();
  }

  // 止まったリールの長さに HOLD_RATE をかけるか（D-118）：続けて回した期（draft.auto）で、いま押しっぱなしのときだけ
  function reelHold(data) {
    return !!(data && data.draft && data.draft.auto) && holding();
  }

  // 描いた画面が押しっぱなしの道にない（止まる局面）か、王座に挑む試合（入れ物の data-stop）なら止める
  function haltIfStop(name, root) {
    if (!hold || hold.halted) return;
    const top = root && root.firstElementChild;
    if (HOLD_SCREENS.indexOf(name) < 0 || (top && top.hasAttribute('data-stop'))) hold.halted = true;
  }

  // 押しっぱなしを終える（指を離した・外へ出た・ページが隠れた・画面の外へ出た）。飲む印（swallow）は残す
  function release() {
    if (!hold) return;
    const h = hold;
    hold = null;
    if (h.off) h.off();
  }

  // 指が押し始めの「スピン」の枠の外にあるか
  function outside(h, ev) {
    const r = h.rect;
    if (!r || typeof ev.clientX !== 'number' || typeof ev.clientY !== 'number') return false;
    return ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom;
  }

  // その押しの事か（pointerId が同じ。pointerId のない事〔touchend・touchcancel〕は、押した node に来たものだけを受けるので同じとみなす）
  function samePointer(h, ev) {
    return !ev || typeof ev.pointerId !== 'number' || ev.pointerId === h.id;
  }

  function grip(ev, node, on) {
    swallow = true;
    release();
    if (!on || !node) return false;
    const h = { id: ev && typeof ev.pointerId === 'number' ? ev.pointerId : null, node: node, rect: null, halted: false, off: null };
    try {
      h.rect = node.getBoundingClientRect();
    } catch (e) {
      h.rect = null;
    }
    const end = (ev) => {
      if (hold === h && samePointer(h, ev)) release();
    };
    const move = (ev) => {
      if (hold === h && samePointer(h, ev) && outside(h, ev)) release();
    };
    const types = { pointerup: end, pointercancel: end, touchend: end, touchcancel: end, pointermove: move };
    for (const t of Object.keys(types)) node.addEventListener(t, types[t]);
    h.off = () => {
      for (const t of Object.keys(types)) node.removeEventListener(t, types[t]);
    };
    hold = h;
    return true;
  }

  // window で見るもの（読み込みのときに1回だけ付ける）
  function watchPage() {
    if (typeof global.addEventListener !== 'function') return;
    const opts = true; // capture
    global.addEventListener(
      'pointerdown',
      () => {
        swallow = false;
      },
      opts
    );
    global.addEventListener(
      'keydown',
      () => {
        swallow = false;
      },
      opts
    );
    global.addEventListener(
      'click',
      (ev) => {
        if (!ev) return;
        if (swallow && ev.isTrusted) swallow = false;
        else if (!entering() || !NOTICES.includes(shown)) return; // 知らせ・選ぶ画面の守り（T-719）
        ev.preventDefault();
        ev.stopImmediatePropagation();
      },
      opts
    );
    const end = (ev) => {
      if (hold && samePointer(hold, ev)) release();
    };
    global.addEventListener('pointerup', end, opts);
    global.addEventListener('pointercancel', end, opts);
    global.addEventListener(
      'pointermove',
      (ev) => {
        if (hold && samePointer(hold, ev) && outside(hold, ev)) release();
      },
      opts
    );
    global.addEventListener('blur', () => release());
    if (doc && typeof doc.addEventListener === 'function') {
      doc.addEventListener('visibilitychange', () => {
        if (doc.visibilityState === 'hidden') release();
      });
    }
    // 押しっぱなしのあいだは、長押しのメニューと文字の選択を出さない
    const quiet = (ev) => {
      if (hold && ev && typeof ev.preventDefault === 'function') ev.preventDefault();
    };
    global.addEventListener('contextmenu', quiet, opts);
    global.addEventListener('selectstart', quiet, opts);
  }
  try {
    watchPage();
  } catch (e) {
    // 付けられなくても遊べる（押しっぱなしにならないだけ）
  }

  function find(data, test) {
    for (const a of (data && data.actions) || []) if (test(a)) return a;
    return null;
  }

  // 局面 result に着いたときの保存（T-302）。保存しなかったら null、したら Dopa.ui.storage.add の戻り値
  function saveOnResult(before, state) {
    if (!state || state.phase !== 'result') return null;
    if (before.state && before.state.phase === 'result') return null; // もう着いていた（着いた操作のあとで1回だけ）
    if (!moved.has(before)) return null; // ?screen= で開いた見本・既定の状態からは保存しない
    let view;
    try {
      view = engine().view(state);
    } catch (e) {
      return null;
    }
    if (!view || !view.result || !view.result.saved) return null; // 名鑑に残らない引退（ドクターストップ）
    let record = null;
    try {
      record = Dopa.save.toRecord(state);
    } catch (e) {
      record = null;
    }
    if (!record || !ui.storage) return 'failed';
    record.createdAt = Date.now();
    return ui.storage.add(record);
  }

  // その view から前回の設定（docs/api.md 8節の last の形）を作る（T-309）。chooseGym のあとの view（選手・ジムが決まっている）。
  // モードは view.mode、名前・スタイル・階級は view.boxer、ジムは種類のキー view.gym.key（ジムの名前ではない）、先輩は view.seniors の id。
  // 作れなければ null
  function lastOf(view) {
    if (!view || !view.boxer || !view.gym) return null;
    const seniors = [];
    for (const s of view.seniors || []) if (s && typeof s.id === 'string') seniors.push(s.id);
    return {
      mode: view.mode,
      name: view.boxer.name,
      style: view.boxer.style,
      weightClass: view.boxer.weightClass,
      gym: view.gym.key,
      seniors: seniors,
    };
  }

  // chooseGym が通った act のあとに前回の設定を書く（T-309）。かける前の data が live のときだけ。書いたら writeLast の戻り値、
  // 書かなかったら null
  function writeLastOnStart(before, action, state) {
    if (!action || action.type !== 'chooseGym') return null;
    if (!moved.has(before)) return null; // ?screen= で開いた見本・既定の状態からは書かない
    if (!ui.storage || typeof ui.storage.writeLast !== 'function') return null;
    try {
      const made = lastOf(engine().view(state));
      return made ? ui.storage.writeLast(made) : null;
    } catch (e) {
      return null;
    }
  }

  // 「前回」の印を付けるカードのキー（T-309。docs/api.md 8節「「前回」の印」）。data.last があり、前回と同じものがいまの
  // view.choices にあって、出せる操作（actions）にもあるときだけ。選んだ状態にするかどうかとは関係しない（選ぶのはプレイヤー）。
  //   階級選択（weightClass）：last.weightClass の階級のキー（選べない階級には付けない）
  //   先輩選択（seniors）：last.seniors の id のうち、いまの先輩の候補にいる人（消えた先輩には付けない）
  //   ジム選択（gym）：last.gym の種類のキー（候補に出なかった種類には付けない）
  // それ以外の局面と、data.last のない data は []
  function lastMarks(data) {
    const prev = data && data.last;
    const view = data && data.view;
    if (!prev || !view || !Array.isArray(view.choices)) return [];
    const can = (test) => !!find(data, test);
    const out = [];
    if (view.phase === 'weightClass') {
      for (const c of view.choices) {
        if (c.key === prev.weightClass && can((a) => a.type === 'chooseWeightClass' && a.weightClass === c.key)) out.push(c.key);
      }
    } else if (view.phase === 'seniors') {
      const ids = Array.isArray(prev.seniors) ? prev.seniors : [];
      if (can((a) => a.type === 'chooseSeniors')) for (const c of view.choices) if (ids.indexOf(c.id) >= 0 && out.indexOf(c.id) < 0) out.push(c.id);
    } else if (view.phase === 'gym') {
      for (const c of view.choices) {
        if (c.key === prev.gym && can((a) => a.type === 'chooseGym' && a.gym === c.key)) out.push(c.key);
      }
    }
    return out;
  }

  function act(data, action, opts) {
    const res = engine().apply(data.state, action);
    const rejected = rejectedOf(res.events);
    if (rejected) return { ok: false, reason: rejected.reason };
    writeLastOnStart(data, action, res.state);
    const carry = carryOf(data);
    const status = saveOnResult(data, res.state);
    if (status !== null) carry.saveStatus = status;
    else if (res.state.phase === 'result' && carry.saveStatus === undefined) carry.saveStatus = null;
    go(res.state, res.events, carry, opts, action);
    return { ok: true };
  }

  // 寄り道した画面（act の opts.screen）から、同じ状態とイベントのまま本来の局面の画面へ（T-208）。
  // opts（T-211）があれば、同じ状態とイベントのまま、もう1つ別の画面へ寄り道する（練習の止まったリール → 試合 fight）
  function proceed(data, opts) {
    go(data.state, data.events, carryOf(data), opts);
    return { ok: true };
  }

  // ドクターストップのイベント（T-213）。イベントにある事実を見るだけ（重さから引退かを判定し直さない）
  function doctorStop(events) {
    for (const ev of events || []) if (ev && ev.type === 'injury' && ev.effect === 'retire') return ev;
    return null;
  }

  // 勇退のイベント（T-215）。retired のイベントで ending が honorable のものを返す（なければ null）。
  // イベントにある事実を見るだけ（勇退の条件を判定し直さない）
  function honorable(events) {
    for (const ev of events || []) if (ev && ev.type === 'retired' && ev.ending === HONORABLE) return ev;
    return null;
  }

  function preview(data, action) {
    const res = engine().apply(data.state, action);
    return rejectedOf(res.events) ? null : engine().view(res.state);
  }

  function memo(name) {
    if (!memos[name]) memos[name] = {};
    return memos[name];
  }

  // 保存した選手（Dopa.ui.storage.load の records。読めないときは空の配列。T-302）
  function savedRecords() {
    try {
      const got = ui.storage ? ui.storage.load() : null;
      return got && Array.isArray(got.records) ? got.records : [];
    } catch (e) {
      return [];
    }
  }

  // 新しいゲームを作って最初の局面（mode）の画面へ。保存した選手を create の saved と data.saved に渡す（T-302）
  function begin() {
    release();
    dropCues();
    memos = Object.create(null);
    const saved = savedRecords();
    return go(engine().create({ seed: seedFor(false), saved: saved }), [], { saved: saved });
  }

  // 前回の設定から始める（T-309。タイトルの「前回と同じ設定で」）。新しいシードと保存した選手（begin と同じ）でゲームを作り、
  // 前回のモードを選び、前回の名前とスタイルで選手を作って、抽選の結果（局面 created）の画面へ。抽選は毎回やり直す（企画書3節）。
  // last が null・形が違う・かけた操作が rejected のときは begin() と同じ（mode の画面。例外も console.error も出さない。D-092・D-093）
  function beginLast(given) {
    let clean = null;
    try {
      clean = ui.storage && typeof ui.storage.cleanLast === 'function' ? ui.storage.cleanLast(given) : null;
    } catch (e) {
      clean = null;
    }
    if (!clean) return begin();
    const saved = savedRecords();
    const e = engine();
    let state = e.create({ seed: seedFor(false), saved: saved });
    let events = [];
    for (const action of [
      { type: 'chooseMode', mode: clean.mode },
      { type: 'createBoxer', name: clean.name, style: clean.style },
    ]) {
      const res = e.apply(state, action);
      if (rejectedOf(res.events)) return begin();
      state = res.state;
      events = res.events;
    }
    if (state.phase !== 'created') return begin();
    release();
    dropCues();
    memos = Object.create(null);
    // 抽選の結果から「戻る」で選手作成へ戻ったとき、前回の名前とスタイルを出し直す（screen-create.js の控え）
    const create = memo('create');
    create.name = clean.name;
    create.style = clean.style;
    return go(state, events, { saved: saved, last: clean });
  }

  // タイトルの data（T-309）。前回の設定が読めたときだけ hasLast が真（ボタン「前回と同じ設定で」が出る）。
  // 読む先は Dopa.ui.storage が URL で決める（?seed= のページは読まないので出ない。D-089）。
  // sound（T-403）は音と振動の設定 'on'・'off'（Dopa.ui.sound.enabled()。ページの中で1つ。読めなければ config.sound.initial）
  function titleData() {
    let has = false;
    try {
      has = !!(ui.storage && typeof ui.storage.readLast === 'function' && ui.storage.readLast());
    } catch (e) {
      has = false;
    }
    let sound = Dopa.config.sound.initial;
    try {
      if (ui.sound && typeof ui.sound.enabled === 'function') sound = ui.sound.enabled() ? 'on' : 'off';
    } catch (e) {
      sound = Dopa.config.sound.initial;
    }
    return { hasLast: has, sound: sound };
  }

  function toTitle() {
    release();
    dropCues();
    last = entered = shown = null;
    memos = Object.create(null);
    clearMarks(doc.getElementById('app'));
    if (!ui.hasScreen(TITLE)) throw new Error('画面が登録されていません: ' + TITLE);
    ui.show(TITLE, titleData(), null);
  }

  // エンジンの外の画面（選手名鑑 book。T-216。遊び方 howto。T-217）を開く。タイトルの「選手名鑑」「遊び方」から来る。
  // data を省けば既定の状態（def.data。?screen=book と同じ0人）、渡せばそれで開く（T-302。タイトルの「選手名鑑」は保存を読んだ data）。
  // toTitle と同じく、エンジンの状態を手放し、起動が立てた目印（見本・知らない画面）を外してから開く
  function openOutside(name, data) {
    release();
    dropCues();
    last = entered = shown = null;
    memos = Object.create(null);
    clearMarks(doc.getElementById('app'));
    if (data === undefined) ui.open(name);
    else {
      if (!ui.hasScreen(name)) throw new Error('画面が登録されていません: ' + name);
      ui.show(name, data, null);
    }
  }

  ui.game = {
    frame: frame,
    fresh: fresh,
    act: act,
    proceed: proceed,
    find: find,
    doctorStop: doctorStop,
    honorable: honorable,
    preview: preview,
    begin: begin,
    beginLast: beginLast,
    lastOf: lastOf,
    lastMarks: lastMarks,
    titleData: titleData,
    toTitle: toTitle,
    openOutside: openOutside,
    screenFor: screenFor,
    seedFor: seedFor,
    fixedSeed: seedParam,
    current: () => last,
    live: (data) => !!data && typeof data === 'object' && moved.has(data),
    cued: cued,
    memo: memo,
    holding: holding,
    reelHold: reelHold,
    entering: entering,
    grip: grip,
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
