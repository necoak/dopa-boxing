'use strict';
// 見本の仕組み（T-204。docs/backlog.md M2 の K4）。DOM に触らない。node からも読める（tests/build/presets.test.js）。
//
// エンジンの状態を使う画面の見本は、状態を手で書かず、本物のエンジンに「決まったシードと決まった操作の並び」を渡して作る。
// 見本1つは次の形の「書き付け（spec）」で書き、このファイルの下の表（define）に置く。画面のファイルは
// Dopa.ui.presets.forScreen('画面名') と defaultFor('画面名') で、この表から見本と既定の状態を受け取る
// （表と listPresets() がずれない）。
//
//   define('画面名', '見本名' | null, {
//     seed: 整数,            // 省略可。省いたら呼び出し側のシード（画面では game.seedFor(true)。?seed= があればそれ）
//     mode: 'normal',        // 省略可。あれば最初に { type: 'chooseMode', mode } をかける
//     saved: [...],          // 省略可。Dopa.engine.create の saved（先輩に選べる保存した選手）
//     steps: [操作, ...],    // 操作の並び。1つずつ Dopa.engine.apply にかける（rejected が返ったら例外）
//                            //   - 操作のオブジェクト（docs/api.md 5節）。createBoxer で name を省くと、
//                            //     Dopa.engine.suggestName(state, 0) の名前を入れる（8文字の見本では8文字の名前）
//                            //   - 繰り返し { repeat: 操作 | function (view, actions) { return 操作; },
//                            //               until: function (view, events) { return 真偽; }, max: 回数 }
//                            //     until が真になるまで repeat をかける。max 回で届かなければ例外
//     until: { phase: '局面' } | function (view, events) { ... },  // 止める条件。最後にここへ着いていなければ例外
//     expect: function (view, events) { return true | '理由'; },    // 省略可。狙った状態か（届いても違えば例外）
//     longName: true,        // 省略可。選手の名前を8文字にする（?name=long と同じ）
//     draft: { name, style },// 省略可。画面だけが持つ入力（選手作成の入力欄など）。name に LONG を書くと8文字の名前
//   });
//
// 作った結果：build(画面名, 見本名, opts) -> { state, events, draft }
//   - state  : 最後の操作のあとのエンジンの状態。events : 最後の操作が返したイベント（操作がなければ []）
//   - 画面には frame(画面名, 見本名, ctx) で { state, view, actions, events }（src/ui/game.js の data。draft があれば足す）を渡す
//   - opts は { seed: 省いたときのシード, longName: 真偽 }
//
// 8文字の名前（docs/api.md 9節「?name=long」）：画面に名前の表を持たないので、Dopa.engine.suggestName の名前を
// 頭からつないで config.create.nameMaxLength 文字で切る。見本の操作では名前をいつも渡すので（空にしない）、
// 8文字にしても乱数の進み方は変わらない（docs/api.md 3節 suggestName の注意）。tests/build/presets.test.js が確かめる。
//
// 時刻・固定していない乱数を使わない。同じ書き付けとシードなら、何度作っても同じ状態になる（K3）。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  // draft.name に書くと、8文字の名前に置き換える印
  const LONG = '@long';

  // 書き付けの表。キーは '画面名' か '画面名:見本名'
  const table = Object.create(null);
  const keys = [];

  function keyOf(screen, preset) {
    return preset ? screen + ':' + preset : screen;
  }

  function define(screen, preset, spec) {
    const key = keyOf(screen, preset);
    if (table[key]) throw new Error('見本の書き付けが2回あります: ' + key);
    if (!spec || !Array.isArray(spec.steps)) throw new Error('見本の書き付けに steps がありません: ' + key);
    if (!spec.until) throw new Error('見本の書き付けに until（止める条件）がありません: ' + key);
    table[key] = Object.assign({ screen: screen, preset: preset || null }, spec);
    keys.push(key);
  }

  function engine() {
    return Dopa.engine;
  }

  // 8文字の名前。suggestName の名前を頭からつなぎ、nameMaxLength 文字で切る
  function longName(state) {
    const max = Dopa.config.create.nameMaxLength;
    let chars = [];
    for (let n = 0; chars.length < max; n++) chars = chars.concat(Array.from(engine().suggestName(state, n)));
    return chars.slice(0, max).join('');
  }

  function rejectedOf(events) {
    for (const ev of events || []) if (ev && ev.type === 'rejected') return ev;
    return null;
  }

  // 止める条件・狙った状態の判定を { ok, detail } にそろえる
  function judge(test, view, events) {
    if (typeof test === 'function') {
      const r = test(view, events);
      if (r === true) return { ok: true, detail: '' };
      return { ok: false, detail: typeof r === 'string' ? r : '条件に合いません' };
    }
    if (test && test.phase) {
      return view.phase === test.phase ? { ok: true, detail: '' } : { ok: false, detail: '局面が ' + view.phase + '（狙いは ' + test.phase + '）' };
    }
    return { ok: false, detail: '条件の書き方が違います' };
  }

  function build(screen, preset, opts) {
    const key = keyOf(screen, preset);
    const spec = table[key];
    if (!spec) throw new Error('見本の書き付けがありません: ' + key);
    const o = opts || {};
    const e = engine();
    const long = !!(spec.longName || o.longName);
    const seed = spec.seed !== undefined ? spec.seed : o.seed;
    if (seed === undefined || seed === null) throw new Error('見本のシードが決まっていません: ' + key);

    let state = e.create({ seed: seed, saved: spec.saved || [] });
    let events = [];
    let count = 0;

    function step(action) {
      let a = action;
      if (a.type === 'createBoxer' && (a.name === undefined || long)) {
        a = Object.assign({}, a, { name: long ? longName(state) : e.suggestName(state, 0) });
      }
      const res = e.apply(state, a);
      const rejected = rejectedOf(res.events);
      if (rejected) throw new Error('見本 ' + key + ' の ' + (count + 1) + '番目の操作 ' + a.type + ' が通りません（' + rejected.reason + '）');
      state = res.state;
      events = res.events;
      count++;
    }

    if (spec.mode) step({ type: 'chooseMode', mode: spec.mode });
    for (const s of spec.steps) {
      if (s && s.repeat) {
        const max = s.max;
        if (!(max > 0)) throw new Error('見本 ' + key + ' の繰り返しに max がありません');
        let done = false;
        for (let i = 0; i < max; i++) {
          if (s.until(e.view(state), events)) {
            done = true;
            break;
          }
          step(typeof s.repeat === 'function' ? s.repeat(e.view(state), e.actions(state)) : s.repeat);
        }
        if (!done && !s.until(e.view(state), events)) throw new Error('見本 ' + key + ' の繰り返しが ' + max + '回で止める条件に届きません');
      } else {
        step(s);
      }
    }

    const view = e.view(state);
    const reached = judge(spec.until, view, events);
    if (!reached.ok) throw new Error('見本 ' + key + ' が止める条件に届きません: ' + reached.detail);
    if (spec.expect) {
      const want = judge(spec.expect, view, events);
      if (!want.ok) throw new Error('見本 ' + key + ' が狙った状態になりません: ' + want.detail);
    }

    let draft = null;
    if (spec.draft) {
      draft = Object.assign({}, spec.draft);
      if (draft.name === LONG) draft.name = longName(state);
    }
    return { state: state, events: events, draft: draft, steps: count };
  }

  // 画面に渡す data（src/ui/game.js の { state, view, actions, events }。draft があれば足す）。ブラウザで画面のファイルが使う
  function frame(screen, preset, ctx) {
    const params = (ctx && ctx.params) || ui.params || {};
    const built = build(screen, preset, { seed: ui.game.seedFor(true), longName: params.name === 'long' });
    const data = ui.game.frame(built.state, built.events);
    if (built.draft) data.draft = built.draft;
    return data;
  }

  // 画面の addScreen に渡す presets（{ 見本名: function (ctx) { ... } }）。表に書いた順
  function forScreen(screen) {
    const out = {};
    for (const key of keys) {
      const spec = table[key];
      if (spec.screen !== screen || !spec.preset) continue;
      const name = spec.preset;
      out[name] = (ctx) => frame(screen, name, ctx);
    }
    return out;
  }

  // 画面の addScreen に渡す data（?screen=画面名 だけで開いたときの既定の状態）
  function defaultFor(screen) {
    if (!table[screen]) throw new Error('既定の状態の書き付けがありません: ' + screen);
    return (ctx) => frame(screen, null, ctx);
  }

  // 表の全部（tests/build/presets.test.js が読む）
  function list() {
    return keys.map((key) => ({ key: key, screen: table[key].screen, preset: table[key].preset, spec: table[key] }));
  }

  ui.presets = { define: define, build: build, frame: frame, forScreen: forScreen, defaultFor: defaultFor, list: list, longName: longName, LONG: LONG };

  // =========================================================================
  // 書き付けの表（画面ごと。画面と見本の名前は docs/backlog.md M2 の「画面の名前」とタスクの見本の表）
  // =========================================================================

  // ---- 選手作成（入力）create（T-204）----
  // 入力の前。シードは省く（見た目はシードによらない。「おまかせ」の名前だけが ?seed= で変わる）
  define('create', null, {
    mode: 'normal',
    steps: [],
    until: { phase: 'create' },
  });
  // 8文字の名前を入れ、既定でない（先頭でない）スタイルを選んだ
  define('create', 'filled', {
    mode: 'normal',
    steps: [],
    until: { phase: 'create' },
    draft: { name: LONG, style: 'boxer' },
    expect: (view) => (view.choices.length > 1 && view.choices[0].key !== 'boxer' && view.choices.some((c) => c.key === 'boxer')) || '選んだスタイルが既定（先頭）と同じか、ありません',
  });

  // ---- 選手作成（抽選の結果）created（T-204）----
  // シードは node で探した（docs/backlog.md M2 の申し送り：バランスの値を動かしたら探し直す。tests/build/presets.test.js が落ちる）
  // 特殊能力のない選手（天才型でない、特殊能力もマイナス能力もない）
  define('created', null, {
    seed: 1,
    mode: 'normal',
    steps: [{ type: 'createBoxer', style: 'fighter' }],
    until: { phase: 'created' },
    expect: (view) => (!view.boxer.genius && view.perks.length === 0) || '天才型か、特殊能力があります',
  });
  // 天才型（レアの特殊能力1つ）
  define('created', 'genius', {
    seed: 266,
    mode: 'normal',
    steps: [{ type: 'createBoxer', style: 'boxer' }],
    until: { phase: 'created' },
    expect: (view) => (view.boxer.genius && view.perks.length === 1 && view.perks[0].kind === 'rare') || '天才型でないか、レアの特殊能力1つではありません',
  });
  // 8文字の名前で、通常の特殊能力とマイナス能力を両方持つ（いちばん文字が多い状態。スタイル名も最長）
  define('created', 'perks', {
    seed: 14,
    mode: 'normal',
    longName: true,
    steps: [{ type: 'createBoxer', style: 'boxerFighter' }],
    until: { phase: 'created' },
    expect: (view) => {
      if (view.boxer.genius) return '天才型です';
      const kinds = view.perks.map((p) => p.kind).sort().join(',');
      if (kinds !== 'minus,talent') return '特殊能力が ' + (kinds || 'なし') + '（狙いは通常1つとマイナス1つ）';
      if (Array.from(view.boxer.name).length !== Dopa.config.create.nameMaxLength) return '名前が ' + view.boxer.name;
      return true;
    },
  });

  // ---- 階級選択 weight・階級の変更 classchange（T-205）----
  // シードは node で探した（バランスの値を動かしたら探し直す。tests/build/presets.test.js が落ちる）。
  // weight と classchange は、created（シード1・ファイター）と同じ選手（適性がライト級・ウェルター級。選べる階級が4つ）

  // 局面を先へ進める操作を、出せる操作（actions）から1つ選ぶ（見本の操作の並びを作るためだけ。ルールは持たない）。
  // 練習はスピン、知らせは次へ、王座を獲ったあとの選択は「階級を変える」（なければ防衛）、階級の変更は「変えない」、
  // プロテストの再受験は受ける、移籍・勧告は断る
  function advance(view, actions) {
    const pick = (test) => {
      for (const a of actions) if (test(a)) return a;
      return null;
    };
    return (
      pick((a) => a.type === 'spin') ||
      pick((a) => a.type === 'next') ||
      pick((a) => a.type === 'titleAction' && a.choice === 'changeClass') ||
      pick((a) => a.type === 'titleAction' && a.choice === 'defend') ||
      pick((a) => a.type === 'cancel') ||
      pick((a) => a.type === 'answer' && a.yes === (view.phase === 'proTest'))
    );
  }

  // created（シード1）の選手で、ライト級・先輩なし・町ジムに決めるまで
  const SETUP_LIGHT = [
    { type: 'createBoxer', style: 'fighter' },
    { type: 'next' },
    { type: 'chooseWeightClass', weightClass: 'light' },
    { type: 'chooseSeniors', ids: [] },
    { type: 'chooseGym', gym: 'town' },
  ];

  // 適性階級が2つの選手（選べる階級が4つ。最多）
  define('weight', null, {
    seed: 1,
    mode: 'normal',
    steps: [{ type: 'createBoxer', style: 'fighter' }, { type: 'next' }],
    until: { phase: 'weightClass' },
    expect: (view) => {
      const fit = view.choices.filter((c) => c.fit).length;
      return (view.boxer.fitClasses.length === 2 && view.choices.length === 4 && fit === 2) || '適性 ' + fit + '・カード ' + view.choices.length + '枚（狙いは適性2・カード4枚）';
    },
  });
  // 適性階級が1つ（ミドル級。選べる階級が2つ。最少）
  define('weight', 'single', {
    seed: 2,
    mode: 'normal',
    steps: [{ type: 'createBoxer', style: 'boxer' }, { type: 'next' }],
    until: { phase: 'weightClass' },
    expect: (view) =>
      (view.boxer.fitClasses.length === 1 && view.boxer.fitClasses[0] === 'middle' && view.choices.length === 2 && view.choices.filter((c) => c.fit).length === 1) ||
      '適性 ' + view.boxer.fitClasses.join('・') + '・カード ' + view.choices.length + '枚（狙いはミドル級だけ・カード2枚）',
  });

  // プロ転向のとき（いまの階級はライト級。変えられる残りは上限のまま。カード4枚）
  define('classchange', null, {
    seed: 1,
    mode: 'normal',
    steps: SETUP_LIGHT.concat([{ repeat: advance, until: (view) => view.phase === 'classChange', max: 60 }]),
    until: { phase: 'classChange' },
    expect: (view) =>
      (view.current.at === 'proDebut' && view.boxer.weightClass === 'light' && view.career.classChanges === 0 && view.choices.length === 4) ||
      '変更の機会 ' + view.current.at + '・いまの階級 ' + view.boxer.weightClass + '・変えた回数 ' + view.career.classChanges,
  });
  // 王座を返上して階級を変えるとき（プロ転向でウェルター級に変えたあと、国内王座を獲って「階級を変える」を選んだ。カード4枚）
  define('classchange', 'vacate', {
    seed: 1,
    mode: 'normal',
    steps: SETUP_LIGHT.concat([
      { repeat: advance, until: (view) => view.phase === 'classChange', max: 60 },
      { type: 'chooseWeightClass', weightClass: 'welter' },
      { repeat: advance, until: (view) => view.phase === 'classChange' && view.current.at === 'titleVacate', max: 200 },
    ]),
    until: { phase: 'classChange' },
    expect: (view) =>
      (view.current.at === 'titleVacate' && !!view.career.title && view.boxer.weightClass === 'welter' && view.career.classChanges === 1 && view.choices.length === 4) ||
      '変更の機会 ' + view.current.at + '・王座 ' + view.career.title + '・いまの階級 ' + view.boxer.weightClass + '・変えた回数 ' + view.career.classChanges,
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
