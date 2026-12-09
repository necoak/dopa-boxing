'use strict';
// ゲームの進行（T-203）。エンジンの状態を持つのはこのファイルだけ。
// Dopa.engine.create で作った状態を持ち、画面からの操作を Dopa.engine.apply に渡し、返った状態の phase で画面を選ぶ。
// UI はゲームのルールを持たない（CLAUDE.md）。ここでも判定や計算はせず、エンジンの返したものを画面に渡すだけ。
// 使うエンジン側の名前は docs/api.md 2節にあるものだけ（Dopa.engine.create・apply・view・actions）。
//
// 画面からの使い方（エンジンの局面の画面の render(root, ctx) に ctx.game として渡る）
//   ctx.game.view      Dopa.engine.view(state)（画面に出す値は全部ここから。数を画面のコードに書かない）
//   ctx.game.actions   Dopa.engine.actions(state)（いま出せる操作。ここにない操作のボタンは出さない）
//   ctx.game.events    直前の操作が返したイベント（演出に使う。起動直後は []）
//   ctx.game.seed      このゲームのシード
//   ctx.game.can(a)    操作 a が actions にあるか（type と、actions 側の文字・数・真偽の項目が同じものがあれば true）
//   ctx.game.act(a)    操作 a を apply に渡す。受け付けられたら状態を替えて、新しい phase の画面を出し直す
//                      （{ ok: true, events } を返す）。rejected が返ったら、画面も状態も変えずに
//                      { ok: false, reason } を返す（例外も console.error も出さない）
//   ctx.game.state()   いまの状態（3節の suggestName・seniorBonus のように state を渡す入口に使う。書き換えない）
//   Dopa.ui.game.quit('title')   状態を捨てて、エンジンの外の画面へ移る（mode の「戻る」→ title）
//   Dopa.ui.game.start()         新しいゲームを始める（title の「はじめる」）
//
// 局面 → 画面名の対応は下の PHASE_SCREENS（docs/api.md 4節の表と同じ）。画面を足すタスクは、
// 画面を registerScreen で登録するだけでよい（対応はもう書いてある）。登録された画面がない局面に進んだら、
// 「準備中」の受け皿を出す（#app[data-screen-unknown="局面の名前"]。listScreens() には入れない。T-217 で消す）。
// 局面と1対1でない画面（fight・honor）は、それを作るタスクがここに足す（events を見て、phase の画面の前に挟む）。
//
// シード：?seed=N（整数）があればそれ。なければ start のたびに作る（このファイルだけが Math.random を使う。エンジンは使わない）。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  // 局面（state.phase）→ 画面名（docs/api.md 4節）
  const PHASE_SCREENS = {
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
  const SCREEN_PHASES = {};
  Object.keys(PHASE_SCREENS).forEach((phase) => {
    SCREEN_PHASES[PHASE_SCREENS[phase]] = phase;
  });

  // いまのゲーム（{ state, events }）。エンジンの前と外の画面では null
  let current = null;

  // ?seed=N の N（整数のときだけ）。なければ null
  function seedFromParams() {
    const raw = ui.params && ui.params.seed;
    if (raw === null || raw === undefined) return null;
    const text = String(raw).trim();
    if (!/^-?\d+$/.test(text)) return null;
    const n = Number(text);
    return Number.isSafeInteger(n) ? n : null;
  }

  // 起動のたびに作るシード（32ビットの符号なし整数）
  function makeSeed() {
    const c = global.crypto;
    if (c && typeof c.getRandomValues === 'function') return c.getRandomValues(new Uint32Array(1))[0];
    return Math.floor(Math.random() * 0x100000000) >>> 0;
  }

  function newGame() {
    const seed = seedFromParams();
    current = { state: Dopa.engine.create({ seed: seed === null ? makeSeed() : seed }), events: [] };
  }

  // 操作 a が actions にあるか。actions 側の項目のうち、文字・数・真偽のものだけを比べる
  // （chooseSeniors の ids のように、actions が形だけを示す配列の項目は比べない）
  function canIn(actions, a) {
    if (!a || typeof a.type !== 'string') return false;
    return actions.some((x) => {
      if (x.type !== a.type) return false;
      return Object.keys(x).every((k) => {
        const v = x[k];
        if (v !== null && typeof v === 'object') return true;
        return a[k] === v;
      });
    });
  }

  // 画面に渡す進行（render のたびに作る。view・actions はその時点の状態のもの）
  function context() {
    if (!current) return null;
    const state = current.state;
    const actions = Dopa.engine.actions(state);
    return {
      view: Dopa.engine.view(state),
      actions,
      events: current.events.slice(),
      seed: state.seed,
      can: (a) => canIn(actions, a),
      act,
      state: () => current && current.state,
    };
  }

  // いまの phase の画面を出す。画面がまだなければ「準備中」の受け皿
  function showPhase() {
    const phase = current.state.phase;
    const screen = PHASE_SCREENS[phase];
    if (screen && ui.hasScreen(screen)) ui.show(screen);
    else renderPending(phase);
  }

  function act(action) {
    if (!current) return { ok: false, reason: 'noGame' };
    if (!action || typeof action.type !== 'string') return { ok: false, reason: 'badAction' };
    const r = Dopa.engine.apply(current.state, action);
    const rejected = r.events.find((e) => e.type === 'rejected');
    if (rejected) return { ok: false, reason: rejected.reason };
    current = { state: r.state, events: r.events };
    showPhase();
    return { ok: true, events: r.events.slice() };
  }

  // 「準備中」の受け皿（まだ画面のない局面。T-217 で消す）。
  // 「戻る」はエンジンの back が出せるときだけ。主ボタンは「タイトルへ」（状態を捨ててタイトルに戻る）
  function renderPending(phase) {
    const p = ui.parts;
    const root = ui.clearForPending(phase);
    const page = p.page('pending');
    const back = canIn(Dopa.engine.actions(current.state), { type: 'back' }) ? p.backButton(() => act({ type: 'back' })) : null;
    page.appendChild(p.head('準備中', back));
    const body = p.el('div', 'pending-body');
    body.appendChild(p.el('p', 'pending-mark', 'この先の画面は準備中です'));
    body.appendChild(p.el('p', 'pending-note', '局面: ' + phase));
    page.appendChild(body);
    const menu = p.el('div', 'pending-menu');
    menu.appendChild(p.button('タイトルへ', { action: 'title', cls: 'btn-primary', primary: true, onClick: () => quit('title') }));
    page.appendChild(menu);
    root.appendChild(page);
  }

  function start() {
    newGame();
    showPhase();
  }

  function quit(screen) {
    current = null;
    ui.show(screen);
  }

  // ?screen= でエンジンの局面の画面を直接開いたとき（src/ui/app.js の起動から呼ばれる）。新しいゲームを作り、
  // その画面の局面にいることを確かめる。いま作れるのは最初の局面（mode）だけ。
  // ほかの局面の状態は、T-204 の見本の仕組み（決まったシードと操作の並び）でここに足す
  function open(screen) {
    newGame();
    const want = SCREEN_PHASES[screen];
    if (current.state.phase !== want) {
      throw new Error('画面 ' + screen + '（局面 ' + want + '）を直接開く状態の作り方がまだありません');
    }
  }

  ui.game = {
    start,
    quit,
    open,
    act,
    context,
    // 局面 → 画面名（なければ null）と、その逆
    phaseScreen: (phase) => PHASE_SCREENS[phase] || null,
    screenPhase: (screen) => SCREEN_PHASES[screen] || null,
    isEngineScreen: (screen) => Object.prototype.hasOwnProperty.call(SCREEN_PHASES, screen),
    // いまの局面（ゲームがなければ null）
    phase: () => (current ? current.state.phase : null),
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
