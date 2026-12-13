'use strict';
// 見本の仕組み（T-204。docs/backlog.md M2 の K4）。DOM に触らない。node からも読める（tests/build/presets.test.js）。
//
// 見本1つを「画面、見本名、シード、モード、保存した選手（あれば）、操作の並び、止める条件」で書き、
// 本物のエンジン（Dopa.engine の create・apply・view・actions・suggestName）に渡して、そこまで進めた state と、
// 最後の操作が返したイベントを作る。エンジンの状態を手で書かない。同じ見本は、何度作っても同じ state になる
// （シードを固定し、時刻も固定していない乱数も使わない）。
//
// 見本の書き方（RECIPES の1行）
//   {
//     screen: 'created',          画面名（docs/backlog.md M2「画面の名前」）
//     preset: 'genius',           見本名。null はその画面の既定（?screen=画面 だけで開く状態）
//     seed: 12,                   Dopa.engine.create に渡すシード
//     mode: 'normal',             選手を引くモード。局面 mode にいるうちに、最初の操作として chooseMode を足す（省けば足さない）
//     saved: [...],               先輩に選べる選手（Dopa.engine.create の saved。省けば空）
//     steps: [...],               操作の並び（下）
//     stop: { phase: 'created' }, 止める条件：最後の state の phase。届かなければ例外
//     expect(view, events, state) 狙った状態か：true か、違うときは理由の文字列。届かなければ例外
//     draft: { name, style },     入力の画面の書きかけ（エンジンの外の、画面だけの状態。create:filled など）
//   }
//
// 操作の並び（steps）の1つは、次のどれか
//   { type: 'next' } など         その操作を1回 apply する（docs/api.md 5節の形）
//   { type: 'createBoxer', style } 名前を省くと、おまかせの名前 Dopa.engine.suggestName(state, 0) を入れる
//                                  （?name=long のときは LONG_NAME。名前が空でないので、名前のための乱数は引かない。api.md 3節）
//   { repeat: 操作, times: N }      同じ操作を N 回
//   { repeat: 操作か関数, until(view, state), max: N }  until が true になるまで繰り返す（N 回で届かなければ例外）。
//                                  関数なら (view, actions, state) を受け取り、操作を返す（あとのタスクが、練習を進めるときなどに使う）
//   どの操作も、はじかれたら（rejected）例外にする（狙った局面に届かない見本を作らない）
//
// 使い方
//   ui.presets.list()                     見本の一覧（RECIPES の写し）
//   ui.presets.names(screen)              その画面の名前のある見本名（registerScreen の presets に渡す）
//   ui.presets.find(screen, preset)       見本（preset が null なら既定）。なければ null
//   ui.presets.run(recipe, opts)          { state, events, view, seed, draft }。opts.longName が true なら名前を LONG_NAME にする
//   ui.presets.check(recipe, out)         止める条件と expect を見る。合えば null、違えば理由の文字列
//   ui.presets.load(screen, preset)       見本を作って進行（ui.game）に入れる。見本がなければ false（ブラウザだけ。app.js が呼ぶ）
//   ui.presets.advance(opts)              キャリアを先へ進める操作を選ぶ関数（T-205）。steps の { repeat: advance(), until, max } に渡す。
//                                         練習は spin、知らせは next、受け直しは受ける、移籍と勧告は断る、王座のあとは防衛、階級の変更は変えない。
//                                         opts.titleChoice で王座を獲ったあとの選択を替える（classchange:vacate は 'changeClass'）
//
// あとのタスクが見本を足すとき：RECIPES に1行足し、画面のファイルの registerScreen で presets: ui.presets.names('画面名') を渡す。
// tests/build/presets.test.js が、全部の見本が止める条件と expect に届くかを確かめる（config を変えて届かなくなれば落ちる）。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  // ?name=long と、8文字の名前の見本で使う名前（架空。docs/api.md 9節）
  const LONG_NAME = '獅子堂院轟龍太郎';

  function engine() {
    if (!Dopa.engine || typeof Dopa.engine.create !== 'function') throw new Error('エンジン（Dopa.engine）が読めていません');
    return Dopa.engine;
  }

  function reels(view) {
    return view.gacha && Array.isArray(view.gacha.reels) ? view.gacha.reels : [];
  }

  function talent(view) {
    return reels(view).filter((r) => r.kind === 'talent')[0] || null;
  }

  function sameFaces(view, faces) {
    const t = talent(view);
    return !!t && t.faces.join(',') === faces.join(',');
  }

  function choice(view, key) {
    return (view.choices || []).filter((c) => c.key === key)[0] || null;
  }

  function hasAction(actions, match) {
    return (actions || []).filter((a) => Object.keys(match).every((k) => a[k] === match[k]))[0] || null;
  }

  // キャリアを先へ進める操作を選ぶ（T-205。steps の { repeat: advance(...), until, max } に渡す）。
  // 止まる画面では、いちばんふつうの選び方をする：練習は spin、知らせは next、プロテストの受け直しは「受ける」、
  // 移籍の話と引退勧告は「断る」、王座を獲ったあとの選択は「防衛戦に出る」、階級の変更は「変えない」。
  // opts.titleChoice を渡すと、王座を獲ったあとの選択でその操作を選ぶ（actions にあるときだけ）
  function advance(opts) {
    const o = opts || {};
    return function (view, actions) {
      switch (view.phase) {
        case 'term':
          return { type: 'spin' };
        case 'proTest':
          return hasAction(actions, { type: 'next' }) || { type: 'answer', yes: true };
        case 'transfer':
        case 'advice':
          return { type: 'answer', yes: false };
        case 'titleChoice':
          return (o.titleChoice && hasAction(actions, { type: 'titleAction', choice: o.titleChoice })) || { type: 'titleAction', choice: 'defend' };
        case 'classChange':
          return { type: 'cancel' };
        default:
          return { type: 'next' };
      }
    };
  }

  // 局面 classChange の、どの時点の階級の変更か（view.current.at）
  function classChangeAt(view, at) {
    return view.phase === 'classChange' && !!view.current && view.current.at === at;
  }

  // 階級選択の手前まで（モード → 選手作成 → 抽選の結果 → 次へ）
  const TO_WEIGHT = [{ type: 'createBoxer', style: 'fighter' }, { type: 'next' }];

  // 見本の一覧。シードは、狙った状態に届くものを node でエンジンを回して探した（T-204 の報告に書いた）
  const RECIPES = [
    {
      screen: 'create',
      preset: null,
      seed: 1,
      mode: 'normal',
      steps: [],
      stop: { phase: 'create' },
      expect: (view) => (view.choices || []).length > 0 || 'スタイルの選択肢がない',
    },
    {
      screen: 'create',
      preset: 'filled',
      seed: 1,
      mode: 'normal',
      steps: [],
      stop: { phase: 'create' },
      draft: { name: LONG_NAME, style: 'boxerFighter' },
      expect: (view) => !!choice(view, 'boxerFighter') || 'スタイル boxerFighter がない',
    },
    {
      screen: 'created',
      preset: null,
      seed: 1,
      mode: 'normal',
      steps: [{ type: 'createBoxer', style: 'fighter' }],
      stop: { phase: 'created' },
      expect: (view) => {
        if (!sameFaces(view, ['none'])) return '素質の目が「なし」でない';
        if (view.reroll.used !== 0) return '引き直しを使っている';
        return true;
      },
    },
    {
      screen: 'created',
      preset: 'genius',
      seed: 724,
      mode: 'normal',
      steps: [{ type: 'createBoxer', style: 'fighter' }],
      stop: { phase: 'created' },
      expect: (view) => {
        const t = talent(view);
        if (!sameFaces(view, ['genius'])) return '素質の目が「天才型」でない';
        if (!t.gold) return '素質の目が金色でない';
        if (t.perks.length !== 1) return 'レアの特殊能力が1つでない';
        return true;
      },
    },
    {
      screen: 'created',
      preset: 'perks',
      seed: 14,
      mode: 'normal',
      steps: [{ type: 'createBoxer', name: LONG_NAME, style: 'fighter' }],
      stop: { phase: 'created' },
      expect: (view) => {
        if (!sameFaces(view, ['perk', 'minus'])) return '素質の目が「特殊能力」「マイナス能力」でない';
        if (talent(view).perks.length !== 2) return '特殊能力が2つでない';
        if (view.boxer.name !== LONG_NAME) return '名前が8文字の見本でない';
        return true;
      },
    },
    {
      screen: 'created',
      preset: 'rerolled',
      seed: 1,
      mode: 'normal',
      steps: [{ type: 'createBoxer', style: 'fighter' }, { type: 'reroll' }],
      stop: { phase: 'created' },
      expect: (view) => (view.reroll.used === 1 && view.reroll.left === view.reroll.max - 1) || '引き直しが1回でない',
    },
    {
      screen: 'created',
      preset: 'no-reroll',
      seed: 1,
      mode: 'normal',
      steps: [{ type: 'createBoxer', style: 'fighter' }, { repeat: { type: 'reroll' }, times: 3 }],
      stop: { phase: 'created' },
      expect: (view, events, state) => {
        if (view.reroll.left !== 0) return '引き直しが残っている';
        if (engine().actions(state).some((a) => a.type === 'reroll')) return 'actions に reroll がある';
        return true;
      },
    },
    {
      screen: 'mode',
      preset: 'drawn',
      seed: 1,
      mode: 'normal',
      steps: [{ type: 'createBoxer', style: 'fighter' }, { type: 'back' }, { type: 'back' }],
      stop: { phase: 'mode' },
      expect: (view) => {
        const n = choice(view, 'normal');
        if (!n || n.usesReroll || n.locked) return '通常に印がある';
        const others = (view.choices || []).filter((c) => c.key !== 'normal');
        if (!others.length || !others.every((c) => c.usesReroll && !c.locked)) return '接待・超接待が「引き直しを1回使う」でない';
        return true;
      },
    },
    {
      screen: 'mode',
      preset: 'locked',
      seed: 1,
      mode: 'veryEasy',
      steps: [
        { type: 'createBoxer', style: 'fighter' },
        { repeat: { type: 'reroll' }, times: 3 },
        { type: 'back' },
        { type: 'back' },
      ],
      stop: { phase: 'mode' },
      expect: (view, events, state) => {
        const v = choice(view, 'veryEasy');
        if (!v || v.usesReroll || v.locked) return '超接待に印がある';
        const others = (view.choices || []).filter((c) => c.key !== 'veryEasy');
        if (!others.length || !others.every((c) => c.locked)) return '通常・接待が選べないになっていない';
        const modes = engine().actions(state).filter((a) => a.type === 'chooseMode').map((a) => a.mode);
        if (modes.join(',') !== 'veryEasy') return 'actions の chooseMode が超接待だけでない: ' + modes.join(',');
        return true;
      },
    },
    // ---- 階級選択と、階級の変更（T-205） ----
    {
      // 適性階級が2つ（ライト級・ウェルター級）で、選べる階級が4つ（最多）
      screen: 'weight',
      preset: null,
      seed: 1,
      mode: 'normal',
      steps: TO_WEIGHT,
      stop: { phase: 'weightClass' },
      expect: (view) => {
        if ((view.boxer.fitClasses || []).length !== 2) return '適性階級が2つでない';
        if ((view.choices || []).length !== 4) return '選べる階級が4つでない';
        if (view.choices.filter((c) => c.fit).length !== 2) return '適性の階級が2枚でない';
        return true;
      },
    },
    {
      // 適性階級が1つ（ミドル級）で、選べる階級が2つ（最少）
      screen: 'weight',
      preset: 'single',
      seed: 2,
      mode: 'normal',
      steps: TO_WEIGHT,
      stop: { phase: 'weightClass' },
      expect: (view) => {
        if ((view.boxer.fitClasses || []).join(',') !== 'middle') return '適性階級がミドル級だけでない';
        if ((view.choices || []).length !== 2) return '選べる階級が2つでない';
        return true;
      },
    },
    {
      // プロ転向のときの階級の変更（ライト級で始め、ジムは町ジム。練習を進めてプロ転向まで）
      screen: 'classchange',
      preset: null,
      seed: 1,
      mode: 'normal',
      steps: TO_WEIGHT.concat([
        { type: 'chooseWeightClass', weightClass: 'light' },
        { type: 'chooseSeniors', ids: [] },
        { type: 'chooseGym', gym: 'town' },
        { repeat: advance(), until: (view) => classChangeAt(view, 'proDebut'), max: 60 },
      ]),
      stop: { phase: 'classChange' },
      expect: (view) => {
        if (!classChangeAt(view, 'proDebut')) return 'プロ転向のときの階級の変更でない';
        if (view.boxer.weightClass !== 'light') return 'いまの階級がライト級でない';
        if ((view.choices || []).length !== 4) return '選べる階級が4つでない';
        if (view.career.classChanges !== 0) return 'もう階級を変えている';
        return true;
      },
    },
    {
      // 昇格のときの階級の変更（接待。ライト級で始め、ジムは町ジム。プロ転向のときは変えずに進め、昇格まで）。
      // 昇格先が A級（8〜10回戦）のもの＝昇格先の級名（view.current.toLabel）がいちばん長いもの
      screen: 'classchange',
      preset: 'promote',
      seed: 10,
      mode: 'easy',
      steps: TO_WEIGHT.concat([
        { type: 'chooseWeightClass', weightClass: 'light' },
        { type: 'chooseSeniors', ids: [] },
        { type: 'chooseGym', gym: 'town' },
        { repeat: advance(), until: (view) => classChangeAt(view, 'promote'), max: 200 },
      ]),
      stop: { phase: 'classChange' },
      expect: (view) => {
        if (!classChangeAt(view, 'promote')) return '昇格のときの階級の変更でない';
        if (view.current.to !== 'a') return '昇格先が A級でない';
        if (!view.current.toLabel) return '昇格先の級名（view.current.toLabel）がない';
        if (!(view.current.left > 0)) return '階級を変える回数が残っていない';
        return true;
      },
    },
    {
      // 王座を返上して階級を変えるとき（超接待。ライト級で国内王座を獲り、王座を獲ったあとの選択で「階級を変える」）
      screen: 'classchange',
      preset: 'vacate',
      seed: 1,
      mode: 'veryEasy',
      steps: TO_WEIGHT.concat([
        { type: 'chooseWeightClass', weightClass: 'light' },
        { type: 'chooseSeniors', ids: [] },
        { type: 'chooseGym', gym: 'town' },
        { repeat: advance({ titleChoice: 'changeClass' }), until: (view) => classChangeAt(view, 'titleVacate'), max: 120 },
      ]),
      stop: { phase: 'classChange' },
      expect: (view) => {
        if (!classChangeAt(view, 'titleVacate')) return '王座を返上して階級を変えるときでない';
        if (!view.career.title) return '王座を持っていない';
        return true;
      },
    },
  ];

  function key(screen, preset) {
    return screen + ':' + (preset || '');
  }

  function find(screen, preset) {
    const want = key(screen, preset);
    return RECIPES.filter((r) => key(r.screen, r.preset) === want)[0] || null;
  }

  function names(screen) {
    return RECIPES.filter((r) => r.screen === screen && r.preset).map((r) => r.preset);
  }

  // 操作の名前を埋める（createBoxer の名前）
  function fill(action, state, opts) {
    const a = Object.assign({}, action);
    if (a.type === 'createBoxer' && a.name === undefined) a.name = opts.longName ? LONG_NAME : engine().suggestName(state, 0);
    if (a.type === 'createBoxer' && opts.longName) a.name = LONG_NAME;
    return a;
  }

  function run(recipe, options) {
    const opts = options || {};
    const E = engine();
    let state = E.create(recipe.saved ? { seed: recipe.seed, saved: recipe.saved } : { seed: recipe.seed });
    let events = [];
    let draft = recipe.draft ? Object.assign({}, recipe.draft) : null;
    if (draft && opts.longName) draft.name = LONG_NAME;
    let count = 0;

    function apply(action) {
      const a = fill(action, state, opts);
      const out = E.apply(state, a);
      const rejected = (out.events || []).filter((e) => e && e.type === 'rejected')[0];
      count += 1;
      if (rejected) throw new Error('見本 ' + key(recipe.screen, recipe.preset) + ' の ' + count + '番目の操作 ' + a.type + ' がはじかれた: ' + rejected.reason);
      state = out.state;
      events = out.events || [];
      if (a.type === 'createBoxer') draft = { name: a.name, style: a.style };
    }

    if (recipe.mode && state.phase === 'mode') apply({ type: 'chooseMode', mode: recipe.mode });
    for (const step of recipe.steps || []) {
      if (!step.repeat) {
        apply(step);
        continue;
      }
      if (typeof step.until !== 'function') {
        for (let i = 0; i < step.times; i += 1) apply(step.repeat);
        continue;
      }
      let i = 0;
      while (!step.until(E.view(state), state)) {
        if (i >= step.max) throw new Error('見本 ' + key(recipe.screen, recipe.preset) + ' が ' + step.max + '回の操作で止める条件に届かない');
        apply(typeof step.repeat === 'function' ? step.repeat(E.view(state), E.actions(state), state) : step.repeat);
        i += 1;
      }
    }
    return { state, events, view: E.view(state), seed: recipe.seed, draft };
  }

  function check(recipe, out) {
    if (recipe.stop && recipe.stop.phase && out.state.phase !== recipe.stop.phase) {
      return '局面が ' + out.state.phase + '（止める条件は ' + recipe.stop.phase + '）';
    }
    if (typeof recipe.expect === 'function') {
      const r = recipe.expect(out.view, out.events, out.state);
      if (r !== true) return typeof r === 'string' ? r : '狙った状態でない';
    }
    return null;
  }

  function load(screen, preset) {
    const recipe = find(screen, preset);
    const game = ui.game;
    if (!recipe || !game) return false;
    const params = ui.params || {};
    const out = run(recipe, { longName: params.name === 'long' });
    const problem = check(recipe, out);
    if (problem) throw new Error('見本 ' + key(screen, preset) + ' が狙った状態に届いていない: ' + problem);
    game.state = out.state;
    game.seed = out.seed;
    game.events = out.events;
    game.draft = out.draft ? Object.assign({ suggest: 0 }, out.draft) : null;
    return true;
  }

  ui.presets = {
    LONG_NAME,
    advance,
    list: () => RECIPES.slice(),
    names,
    find,
    run,
    check,
    load,
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
