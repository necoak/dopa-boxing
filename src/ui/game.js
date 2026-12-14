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
//   作るのは game.frame(state, events)。見本も同じ形で作る（T-204 の見本の仕組みはこれに合わせる）。
//
// 画面からの進め方
//   Dopa.ui.game.act(data, action, opts)  data.state に action をかけ、返った状態の局面の画面へ移る。
//                                   rejected が返ったら画面を変えずに { ok: false, reason } を返す（例外も console.error も出さない）。
//                                   opts（省略可。T-208）：{ screen, draft }。screen があれば、返った局面の画面ではなくその画面に描く
//                                   （練習の「止まったリール」：スピンのあと、局面が何であっても先に practice で結果を見せる）。
//                                   draft があれば、描く data に data.draft として足す（practice は { stopped: true }）
//   Dopa.ui.game.proceed(data, opts) data の状態とイベントのまま、その局面の画面へ移る（T-208。act の opts.screen で寄り道した
//                                   画面から、本来の局面の画面へ進む。エンジンの操作はかけない。新しい data は draft を持たない）
//   Dopa.ui.game.find(data, test)   data.actions から test(action) に合う操作を1つ探す（なければ null）
//   Dopa.ui.game.doctorStop(events) events の中のドクターストップ（injury のイベントで effect が 'retire'）を返す（なければ null）。
//                                   T-213。ドクターストップは局面 injury に入らずに引退する（局面は result）ので、spin のあとに
//                                   寄り道する画面（practice の止まったリール・fight）が、これを見て injury の画面（injury:stop の形）を挟む
//   Dopa.ui.game.honorable(events) events の中の勇退（retired のイベントで ending が 'honorable'）を返す（なければ null）。T-215。
//                                   局面 result に着いた操作のイベントにこれがあれば、進行は結果カードの前に勇退の画面 honor を出す
//                                   （titlechoice の「勇退する」、王者への勧告を受けたとき）。honor の「次へ」は
//                                   proceed(data, { screen: 'result' }) で結果カードへ
//   Dopa.ui.game.preview(data, action)  試しにかけた先の view（rejected なら null）。画面は変わらない（先輩選択の合計など）
//   Dopa.ui.game.begin()            新しいゲームを作って、最初の局面（mode）の画面へ（タイトルの「はじめる」）。
//                                   保存した選手（Dopa.ui.storage.load の records）を create の saved と data.saved に渡す（T-302）
//   Dopa.ui.game.toTitle()          タイトルへ戻る（モード選択の「戻る」。エンジンの外へ出る）
//   Dopa.ui.game.openOutside(name, data)  エンジンの外の画面（選手名鑑 book。T-216。遊び方 howto。T-217）を開く（タイトルの「選手名鑑」「遊び方」）。
//                                   data を省けば既定の状態（def.data）。渡せばそれで開く（T-302。タイトルの「選手名鑑」は保存を読んだ data）。
//                                   toTitle と同じく、エンジンの状態を手放し、起動が立てた目印を外してから開く
//   Dopa.ui.game.fixedSeed()        ?seed= が使われるときのシード（整数）。なければ null（T-302。Dopa.ui.storage の noSave が見る）
//   Dopa.ui.game.screenFor(phase)   局面に対応する画面名（docs/api.md 4節の表。画面がまだなくても名前は返す）
//   Dopa.ui.game.current()          最後に frame で作った data（検査用）
//   Dopa.ui.game.live(data)         進行が画面を移して描いた data か（act・begin で来た画面。T-207）。?screen= で直接開いた
//                                   画面の data と見本は false。タップなしで次へ進む画面（gymrank）は、これが真のときだけ進む（K3）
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

  // 前の data から次の data へ持ち越すもの（保存した選手 saved。T-206。保存の結果 saveStatus。T-302）
  function carryOf(data) {
    const out = {};
    if (data && data.saved) out.saved = data.saved;
    if (data && data.saveStatus !== undefined) out.saveStatus = data.saveStatus;
    return out;
  }

  // 状態の局面の画面を描く。carry は前の data から持ち越すもの（carryOf。保存した選手 saved と保存の結果 saveStatus）。
  // opts（act から。T-208）：screen があれば局面の画面の代わりにその画面へ、draft があれば data.draft に足す
  function go(state, events, carry, opts) {
    const data = frame(state, events);
    if (carry && carry.saved) data.saved = carry.saved;
    if (carry && carry.saveStatus !== undefined) data.saveStatus = carry.saveStatus;
    if (opts && opts.draft) data.draft = opts.draft;
    moved.add(data);
    let name = (opts && opts.screen) || screenFor(state.phase);
    // 勇退（T-215）：局面 result に着いた操作のイベントに勇退（retired の ending が honorable）があれば、結果カードの前に
    // 勇退の画面 honor を出す（docs/api.md 4節）。honor の「次へ」は proceed(data, { screen: 'result' }) で結果カードへ
    if (!(opts && opts.screen) && state.phase === 'result' && honorable(events) && ui.hasScreen(HONOR)) name = HONOR;
    // どの局面にも画面がある（T-217）。ないのは作りの誤り（局面の表と画面の登録が食い違っている）
    if (!name || !ui.hasScreen(name)) throw new Error('局面に画面がありません: ' + state.phase);
    clearMarks(doc.getElementById('app'));
    ui.show(name, data, null);
    return data;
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

  function act(data, action, opts) {
    const res = engine().apply(data.state, action);
    const rejected = rejectedOf(res.events);
    if (rejected) return { ok: false, reason: rejected.reason };
    const carry = carryOf(data);
    const status = saveOnResult(data, res.state);
    if (status !== null) carry.saveStatus = status;
    else if (res.state.phase === 'result' && carry.saveStatus === undefined) carry.saveStatus = null;
    go(res.state, res.events, carry, opts);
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
    memos = Object.create(null);
    const saved = savedRecords();
    return go(engine().create({ seed: seedFor(false), saved: saved }), [], { saved: saved });
  }

  function toTitle() {
    last = null;
    memos = Object.create(null);
    clearMarks(doc.getElementById('app'));
    ui.open(TITLE);
  }

  // エンジンの外の画面（選手名鑑 book。T-216。遊び方 howto。T-217）を開く。タイトルの「選手名鑑」「遊び方」から来る。
  // data を省けば既定の状態（def.data。?screen=book と同じ0人）、渡せばそれで開く（T-302。タイトルの「選手名鑑」は保存を読んだ data）。
  // toTitle と同じく、エンジンの状態を手放し、起動が立てた目印（見本・知らない画面）を外してから開く
  function openOutside(name, data) {
    last = null;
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
    toTitle: toTitle,
    openOutside: openOutside,
    screenFor: screenFor,
    seedFor: seedFor,
    fixedSeed: seedParam,
    current: () => last,
    live: (data) => !!data && typeof data === 'object' && moved.has(data),
    memo: memo,
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
