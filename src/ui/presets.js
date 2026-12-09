'use strict';
// 見本の仕組み（T-204。docs/backlog.md の K4）。エンジンの局面の画面の見本を、本物のエンジンで作る。
// 状態を手で書かない。決まったシードと決まった操作の並びを Dopa.engine に渡して、そこまで進めた状態と、
// 最後の操作が返したイベントを画面に渡す（src/ui/game.js の ui.game.open）。
// DOM に触らない。node からも読める（tests/build/presets.test.js がエンジンと src/ui/ を vm に読み込んで、
// 全部の見本が狙った局面と状態に届くことを確かめる）。
//
// ---- 見本の書き方（画面のファイル screen-画面名.js の registerScreen に書く） ----
//
//   Dopa.ui.registerScreen('created', {
//     render,
//     base: { seed: 1, mode: 'normal', steps: [{ type: 'createBoxer', style: 'fighter' }] },   // ?screen=created だけ
//     presets: {
//       genius: {                                       // ?screen=created&preset=genius
//         seed: 34,                                     // シード（Dopa.engine.create の seed）
//         mode: 'normal',                               // モード（最初に chooseMode で選ぶ。null か省くと mode の局面のまま）
//         saved: null,                                  // 保存した選手（create の options.saved）。配列を返す関数。省いてよい
//         steps: [{ type: 'createBoxer', style: 'fighter' }],   // 操作の並び（モードを選んだあと、順に apply する）
//         until: null,                                  // 止める条件（下）。省くと steps が終わったところで止める
//         expect: (view) => view.boxer.genius || '天才型でない',   // 狙った状態（下）
//       },
//     },
//   });
//
//   書ける項目（ほかの名前を書くと例外。書き間違いで黙って違う状態にならないように）
//     seed     整数。必須
//     mode     モードのキー（Dopa.config.modes）。最初の操作として { type: 'chooseMode', mode } を渡す
//     saved    () => [保存した選手の記録, ...]。Dopa.engine.create の options.saved に渡す（T-206 から。記録は
//              本物のエンジンを回して Dopa.save.toRecord で作る。手で書かない。決まったものは src/ui/samples.js の
//              Dopa.ui.samples.saved(n)。例 saved: () => Dopa.ui.samples.saved(5)）
//     steps    操作の配列。要素は操作そのもの（docs/api.md 5節）か、(view, state) => 操作 の関数
//              （候補のジムのように、シードで決まる中身から選ぶとき）。
//              createBoxer で name を省くと、見本の選手の名前を入れる（下の「名前」）
//     until    (view, events, state) => 真偽。steps のあと、これが真になるまで、各局面の主ボタンの操作
//              （autoAction。下）を1つずつ渡す。max 回で届かなければ例外
//     max      until で進める操作の上限（省くと AUTO_MAX）
//     then     until で止めたあとに、順に apply する操作の並び（書き方は steps と同じ。T-205）。
//              王座を獲ったあとの選択で「階級を変える」を選ぶ、のように、主ボタンでない操作で止める局面に入るとき
//     phase    着くはずの局面。省くと画面名から決まる（src/ui/game.js の局面と画面の対応）。
//              fight のように局面と1対1でない画面は書く
//     expect   (view, events, state) => true か、不合格の理由の文字列。着いた状態が狙いどおりかを確かめる。
//              true 以外なら例外（画面は data-ready="error"、tests/build/presets.test.js は不合格）
//     longName true なら、?name=long がなくても選手の名前を8文字（nameMaxLength 文字）にする
//     draft    ({ playerName, view }) => 入力の状態。画面だけが持つ入力（create の名前の欄と選んだスタイル）。
//              エンジンの状態ではないので、ここだけは見本に書く
//
//   名前：createBoxer の name を省いたときに入れる名前は、?name=long（か longName）なら nameMaxLength 文字の決まった
//   架空の名前、それ以外は Dopa.engine.suggestName(state, 0)（エンジンが作る架空の名前）。名前を空にしない
//   （空だとエンジンが乱数で名前を引き、そのあとの乱数の進み方が変わって、?name=long で別の状態に着いてしまう）。
//   名前は表示にしか使われないので、?name=long でも同じ状態に着く（tests/build/presets.test.js が確かめる）
//
//   進める順：mode → steps → until（主ボタンの操作で進める）→ then
//
//   最後の操作のイベント：画面に ctx.game.events として渡るのは、最後に渡した操作が返したイベント。
//   steps も until もない見本（create の既定など）では、最後の操作は chooseMode（モードもなければ []）

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  // until で進める操作の上限（1人の選手が引退まで進むスピン数より十分に大きく）
  const AUTO_MAX = 4000;
  // ?name=long の名前のもと（架空。実在のボクサー名にしない）。nameMaxLength 文字に切って使う
  const LONG_NAME_SOURCE = 'ドーパミン拳太郎';

  const KEYS = ['seed', 'mode', 'saved', 'steps', 'until', 'max', 'then', 'phase', 'expect', 'longName', 'draft'];

  // nameMaxLength 文字ちょうどの名前（もとを繰り返して切る。数を画面のコードに書かない）
  function longName() {
    const max = Dopa.config.create.nameMaxLength;
    let chars = Array.from(LONG_NAME_SOURCE);
    while (chars.length < max) chars = chars.concat(Array.from(LONG_NAME_SOURCE));
    return chars.slice(0, max).join('');
  }

  function has(actions, a) {
    return actions.some((x) => Object.keys(x).every((k) => (x[k] !== null && typeof x[k] === 'object') || x[k] === a[k]));
  }

  // 止める条件まで進めるときの操作：その局面の主ボタン（docs/backlog.md M2「PM が決めたこと」の3と7）。
  // 主ボタンだけを押し続けると結果カードまで着く。始めるまでの局面（mode〜gym）は steps に書く（ここでは選ばない）
  function autoAction(state) {
    const actions = Dopa.engine.actions(state);
    const pick = (a) => (has(actions, a) ? a : null);
    switch (state.phase) {
      case 'term':
        return pick({ type: 'spin' });
      case 'rankAnnounce':
      case 'promote':
      case 'milestone':
      case 'injury':
        return pick({ type: 'next' });
      case 'proTest':
        // 受け直すかを聞かれたら「もう一度受ける」が主ボタン
        return pick({ type: 'answer', yes: true }) || pick({ type: 'next' });
      case 'titleChoice':
        return pick({ type: 'titleAction', choice: 'defend' });
      case 'advice':
      case 'transfer':
        // 引退勧告は「断って続ける」、移籍の話は「断って残る」が主ボタン
        return pick({ type: 'answer', yes: false });
      case 'classChange':
        return pick({ type: 'cancel' });
      default:
        return null;
    }
  }

  function label(screen, preset) {
    return preset ? screen + ':' + preset : screen;
  }

  // 見本を作る。screen は画面名、preset は見本名（null なら既定の状態）。opts.name は ?name= の値。
  // 返す：{ state, events, draft, playerName, steps, saved }（steps は渡した操作の数、saved は create に渡した保存した選手の記録。
  // なければ []）。届かなければ例外
  function build(screen, preset, opts) {
    const o = opts || {};
    const where = '見本 ' + label(screen, preset);
    const recipe = ui.screenRecipe ? ui.screenRecipe(screen, preset) : null;
    if (!recipe) throw new Error(where + ' の作り方がありません（registerScreen の base か presets に書く）');
    for (const k of Object.keys(recipe)) {
      if (KEYS.indexOf(k) < 0) throw new Error(where + ' に知らない項目 ' + k + ' があります（書けるのは ' + KEYS.join('・') + '）');
    }
    if (!Number.isSafeInteger(recipe.seed)) throw new Error(where + ' の seed が整数ではありません');

    const saved = typeof recipe.saved === 'function' ? recipe.saved() : undefined;
    let state = Dopa.engine.create(saved ? { seed: recipe.seed, saved } : { seed: recipe.seed });
    let events = [];
    let count = 0;
    const playerName = o.name === 'long' || recipe.longName ? longName() : Dopa.engine.suggestName(state, 0);

    function apply(action, what) {
      if (!action || typeof action.type !== 'string') throw new Error(where + ' の ' + what + ' が操作の形ではありません');
      const a = action.type === 'createBoxer' && action.name === undefined ? Object.assign({}, action, { name: playerName }) : action;
      const r = Dopa.engine.apply(state, a);
      const rejected = r.events.find((e) => e.type === 'rejected');
      if (rejected) throw new Error(where + ' の ' + what + '（' + a.type + '）が受け付けられません: ' + rejected.reason);
      state = r.state;
      events = r.events;
      count += 1;
    }

    if (recipe.mode) apply({ type: 'chooseMode', mode: recipe.mode }, 'モード');
    (recipe.steps || []).forEach((step, i) => {
      const action = typeof step === 'function' ? step(Dopa.engine.view(state), state) : step;
      apply(action, (i + 1) + '番目の操作');
    });

    if (typeof recipe.until === 'function') {
      const max = recipe.max || AUTO_MAX;
      let n = 0;
      while (!recipe.until(Dopa.engine.view(state), events, state)) {
        if (n >= max) throw new Error(where + ' が止める条件に ' + max + ' 回の操作で届きません（局面 ' + state.phase + '）');
        const action = autoAction(state);
        if (!action) throw new Error(where + ' が止める条件に届く前に、主ボタンで進めない局面 ' + state.phase + ' に着きました');
        apply(action, '止める条件までの ' + (n + 1) + '回目の操作');
        n += 1;
      }
    }

    (recipe.then || []).forEach((step, i) => {
      const action = typeof step === 'function' ? step(Dopa.engine.view(state), state) : step;
      apply(action, '止めたあとの ' + (i + 1) + '番目の操作');
    });

    const want = recipe.phase || (ui.game ? ui.game.screenPhase(screen) : null);
    if (want && state.phase !== want) throw new Error(where + ' が局面 ' + state.phase + ' に着きました（狙いは ' + want + '）');
    const view = Dopa.engine.view(state);
    if (typeof recipe.expect === 'function') {
      const ok = recipe.expect(view, events, state);
      if (ok !== true) throw new Error(where + ' が狙った状態ではありません: ' + (typeof ok === 'string' ? ok : String(ok)));
    }
    const draft = typeof recipe.draft === 'function' ? recipe.draft({ playerName, view }) : null;
    return { state, events, draft, playerName, steps: count, saved: saved || [] };
  }

  ui.presets = { build, autoAction, longName, KEYS: KEYS.slice(), AUTO_MAX };
})(typeof globalThis !== 'undefined' ? globalThis : this);
