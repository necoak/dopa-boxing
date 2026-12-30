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
//     saved: [...] | function () { return [...]; },
//                            // 省略可。Dopa.engine.create の saved（先輩に選べる保存した選手）。関数なら作るときに呼ぶ
//                            // （保存した選手はエンジンを引退まで回して作るので、読み込みのときではなく開くときに作る。T-206）
//     steps: [操作, ...],    // 操作の並び。1つずつ Dopa.engine.apply にかける（rejected が返ったら例外）
//                            //   - 操作のオブジェクト（docs/api.md 5節）。createBoxer で name を省くと、
//                            //     Dopa.engine.suggestName(state, 0) の名前を入れる（8文字の見本では8文字の名前）
//                            //   - 繰り返し { repeat: 操作 | function (view, actions) { return 操作; },
//                            //               until: function (view, events) { return 真偽; }, max: 回数 }
//                            //     until が真になるまで repeat をかける。max 回で届かなければ例外
//     until: { phase: '局面' } | function (view, events) { ... },  // 止める条件。最後にここへ着いていなければ例外
//     expect: function (view, events) { return true | '理由'; },    // 省略可。狙った状態か（届いても違えば例外）
//     longName: true,        // 省略可。選手の名前を8文字にする（?name=long と同じ）
//     draft: { name, style } | function (view, events) { return { ... }; },
//                            // 省略可。画面だけが持つ入力（選手作成の入力欄、先輩選択の選びかけ ids など）。
//                            // name に LONG を書くと8文字の名前。関数なら、止めたあとの view とイベントから作る（T-206）
//     saveStatus: 'failed',  // 省略可。画面に渡す data.saveStatus（局面 result に着いたときの保存の結果。T-302。
//                            // docs/api.md 8節）。見本は本物の保存をしないので、保存できなかった形を見せるときに書く
//     last: { mode, name, style, weightClass, gym, seniors } | function (view, events) { return { ... }; },
//                            // 省略可。画面に渡す data.last（前回の設定。T-309。docs/api.md 8節）。「前回と同じ設定で」で始めた
//                            // ゲームの形を見せるときに書く（weight:last・seniors:last・gym:last）。関数なら、止めたあとの view とイベントから作る
//   });
//
// 作った結果：build(画面名, 見本名, opts) -> { state, events, draft, saved, saveStatus, last, steps }（last は T-309。書き付けになければ null）
//   - state  : 最後の操作のあとのエンジンの状態。events : 最後の操作が返したイベント（操作がなければ []）
//   - saved  : create に渡した保存した選手（Dopa.save.toRecord の形の配列。なければ []）
//   - 画面には frame(画面名, 見本名, ctx) で { state, view, actions, events }（src/ui/game.js の data。draft があれば足す。
//     saved があれば data.saved に足す。進行（game.act）が次の画面へ持ち越す）を渡す
//   - opts は { seed: 省いたときのシード, longName: 真偽 }
//
// 8文字の名前（docs/api.md 9節「?name=long」）：画面に名前の表を持たないので、Dopa.engine.suggestName の名前を
// 頭からつないで config.create.nameMaxLength 文字で切る。見本の操作では名前をいつも渡すので（空にしない）、
// 8文字にしても乱数の進み方は変わらない（docs/api.md 3節 suggestName の注意）。tests/build/presets.test.js が確かめる。
//
// 時刻・固定していない乱数を使わない。同じ書き付けとシードなら、何度作っても同じ状態になる（K3）。
//
// 見本の「保存した選手」（T-206。名鑑 T-216 も同じものを使う）：seniorRecords(n) -> [record]
//   本物のエンジンを、下の表 SENIOR_PLANS の決まったシード・スタイル・進め方で引退まで回し、Dopa.save.toRecord で作る
//   （手で書かない）。作成日時（createdAt。エンジンは時刻に触らないので UI が足す。docs/api.md 8節）は、
//   SENIOR_CREATED_FROM から1件ごとに1日ずつ進めた決まった日時（ミリ秒）。先頭ほど古い。
//   n 件は表の先頭から n 件（5人の見本は20人の見本の先頭5人と同じ選手）。上限は config.storage.maxBoxers（20）。
//   1ページの中では1回だけ作って控え、呼ぶたびに写し（JSON の写し）を返す。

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

    const saved = typeof spec.saved === 'function' ? spec.saved() : spec.saved || [];
    let state = e.create({ seed: seed, saved: saved });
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
      draft = Object.assign({}, typeof spec.draft === 'function' ? spec.draft(view, events) : spec.draft);
      if (draft.name === LONG) draft.name = longName(state);
    }
    const saveStatus = spec.saveStatus !== undefined ? spec.saveStatus : null;
    let last = null;
    if (spec.last) {
      last = Object.assign({}, typeof spec.last === 'function' ? spec.last(view, events) : spec.last);
      if (Array.isArray(last.seniors)) last.seniors = last.seniors.slice();
    }
    return { state: state, events: events, draft: draft, saved: saved, saveStatus: saveStatus, last: last, steps: count };
  }

  // 画面に渡す data（src/ui/game.js の { state, view, actions, events }。draft があれば足す）。ブラウザで画面のファイルが使う
  function frame(screen, preset, ctx) {
    const params = (ctx && ctx.params) || ui.params || {};
    const built = build(screen, preset, { seed: ui.game.seedFor(true), longName: params.name === 'long' });
    const data = ui.game.frame(built.state, built.events);
    if (built.draft) data.draft = built.draft;
    if (built.saved.length) data.saved = built.saved;
    if (built.saveStatus !== null) data.saveStatus = built.saveStatus;
    if (built.last) data.last = built.last;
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

  // =========================================================================
  // 見本の「保存した選手」（T-206。名鑑 T-216 も同じものを使う）
  // =========================================================================

  // 引退まで回す進め方（見本の選手を作るためだけ。ルールは持たない。出せる操作から選ぶ）
  //   retire : 勇退できるときは勇退、できなければ防衛。引退勧告は受ける
  //   climb  : 上の王座へ挑めるときは返上して挑む。ほかは retire と同じ
  //   refuse : 勇退せずに防衛を続け、引退勧告は断る（断り続けるとジムを離れる。年齢上限まで行くこともある）
  //   どれも、プロテストの再受験は受け、移籍の話は断り、階級の変更は「変えない」
  function retirePolicy(kind) {
    return function (view, actions) {
      const pick = (test) => {
        for (const a of actions) if (test(a)) return a;
        return null;
      };
      const yes = view.phase === 'proTest' || (view.phase === 'advice' && kind !== 'refuse');
      return (
        pick((a) => a.type === 'spin') ||
        pick((a) => a.type === 'next') ||
        (kind === 'climb' ? pick((a) => a.type === 'titleAction' && a.choice === 'moveUp') : null) ||
        (kind !== 'refuse' ? pick((a) => a.type === 'titleAction' && a.choice === 'retire') : null) ||
        pick((a) => a.type === 'titleAction' && a.choice === 'defend') ||
        pick((a) => a.type === 'cancel') ||
        pick((a) => a.type === 'answer' && a.yes === yes)
      );
    };
  }

  // 保存した選手の表（先頭から使う）。シードは node で探した（docs/backlog.md M2 の申し送り：バランスの値を動かしたら探し直す。
  // tests/build/presets.test.js が、全員が保存される引退をし、狙った最高位と引退の形になることを確かめる）。
  // 階級は適性のうち軽いほう、先輩なし、ジムは最初の候補。モードは通常。シードは見本の選手（1・2・14・266）と重ねない（選手の id を分ける）。
  // 先頭5人（seniors:three・book:some）：8文字の名前の勇退した環太平洋王者、勇退した国内王者、ランカー、王座なし、年齢の上限まで続けた国内王者。
  // 2人目は seniors:three の相性がばらけるように、ライト級のボクサー（階級が1つ以内）。4人目はスタイルも階級も離れた選手。
  // 特殊能力5つは5・16人目、なしは4人目など、マイナス能力は18人目。5人目は評価 S（book:delete の構え〔先頭5人で評価がいちばん高く、いちばん新しい〕）。
  // M7 の T-722 で 1・2・3・4・5・6・9・10・11・13・18・19人目を探し直した（T-721 のジムの作り直しと T-730 で、最高位か引退の形が変わったため。
  // 前は 165・148・126・101・105・142・106・119・104・134・100・115）。1・7・15人目は評価 S（seniors:uncapped）
  // 2人目（前は148）は、必殺技3つの札が幅360の名鑑のカードからはみ出すので替えた。10人目も、技の札が短い選手にした（T-722 の報告）
  const SENIOR_PLANS = [
    { seed: 317, style: 'fighter', policy: 'climb', longName: true, bestTitle: 'pacific', ending: 'honorable' },
    { seed: 321, style: 'boxer', policy: 'retire', bestTitle: 'domestic', ending: 'honorable' },
    { seed: 111, style: 'fighter', policy: 'retire', bestTitle: 'ranked', ending: 'advised' },
    { seed: 117, style: 'boxerFighter', policy: 'retire', bestTitle: 'none', ending: 'advised' },
    { seed: 109, style: 'boxerFighter', policy: 'refuse', bestTitle: 'domestic', ending: 'ageLimit' },
    { seed: 138, style: 'boxer', policy: 'climb', bestTitle: 'pacific', ending: 'advised' },
    { seed: 102, style: 'fighter', policy: 'retire', bestTitle: 'domestic', ending: 'honorable' },
    { seed: 118, style: 'boxer', policy: 'retire', bestTitle: 'ranked', ending: 'advised' },
    { seed: 128, style: 'boxerFighter', policy: 'retire', bestTitle: 'none', ending: 'advised' },
    { seed: 160, style: 'boxer', policy: 'refuse', bestTitle: 'domestic', ending: 'gymLeft' },
    { seed: 120, style: 'fighter', policy: 'retire', bestTitle: 'ranked', ending: 'advised' },
    { seed: 204, style: 'fighter', policy: 'retire', bestTitle: 'ranked', ending: 'advised' },
    { seed: 171, style: 'boxerFighter', policy: 'refuse', bestTitle: 'none', ending: 'gymLeft' },
    { seed: 198, style: 'fighter', policy: 'retire', bestTitle: 'none', ending: 'advised' },
    { seed: 114, style: 'fighter', policy: 'retire', bestTitle: 'domestic', ending: 'honorable' },
    { seed: 116, style: 'boxerFighter', policy: 'climb', bestTitle: 'pacific', ending: 'advised' },
    { seed: 130, style: 'boxer', policy: 'retire', bestTitle: 'none', ending: 'advised' },
    { seed: 135, style: 'fighter', policy: 'refuse', bestTitle: 'ranked', ending: 'gymLeft' },
    { seed: 107, style: 'fighter', policy: 'retire', bestTitle: 'domestic', ending: 'honorable' },
    { seed: 103, style: 'boxerFighter', policy: 'refuse', bestTitle: 'ranked', ending: 'gymLeft' },
  ];

  // 作成日時の起点（2026-11-01 12:00 UTC）と間隔（1日）。見本を固定する印で、ゲームの数値ではない
  const SENIOR_CREATED_FROM = Date.UTC(2026, 10, 1, 12, 0, 0);
  const SENIOR_CREATED_STEP = 24 * 60 * 60 * 1000;
  // 引退まで回す操作の上限（届かなければ例外）
  const SENIOR_MAX_STEPS = 400;

  // 表の1行を、引退まで回して保存の形にする
  function retireRecord(plan, index) {
    const e = engine();
    let state = e.create({ seed: plan.seed });
    let count = 0;
    function step(action) {
      if (!action) throw new Error('保存した選手 ' + plan.seed + ' の ' + (count + 1) + '番目に出せる操作がありません（局面 ' + state.phase + '）');
      const res = e.apply(state, action);
      const rejected = rejectedOf(res.events);
      if (rejected) throw new Error('保存した選手 ' + plan.seed + ' の ' + (count + 1) + '番目の操作 ' + action.type + ' が通りません（' + rejected.reason + '）');
      state = res.state;
      count++;
    }
    step({ type: 'chooseMode', mode: plan.mode || 'normal' });
    step({ type: 'createBoxer', name: plan.longName ? longName(state) : e.suggestName(state, 0), style: plan.style });
    step({ type: 'next' });
    step({ type: 'chooseWeightClass', weightClass: e.view(state).boxer.fitClasses[0] });
    step({ type: 'chooseSeniors', ids: [] });
    step({ type: 'chooseGym', gym: e.view(state).choices[0].key });
    const policy = retirePolicy(plan.policy);
    while (!state.ending) {
      if (count >= SENIOR_MAX_STEPS) throw new Error('保存した選手 ' + plan.seed + ' が ' + SENIOR_MAX_STEPS + '回の操作で引退しません');
      step(policy(e.view(state), e.actions(state)));
    }
    const record = Dopa.save.toRecord(state);
    if (!record) throw new Error('保存した選手 ' + plan.seed + ' が保存されない引退（' + state.ending + '）をしました');
    record.createdAt = SENIOR_CREATED_FROM + index * SENIOR_CREATED_STEP;
    return record;
  }

  let seniorCache = null;

  function seniorRecords(n) {
    const max = Dopa.config.storage.maxBoxers;
    const count = n === undefined ? max : n;
    if (!(count >= 0 && count <= SENIOR_PLANS.length)) throw new Error('見本の保存した選手は ' + SENIOR_PLANS.length + '人までです: ' + n);
    if (!seniorCache) seniorCache = [];
    for (let i = seniorCache.length; i < count; i++) seniorCache.push(retireRecord(SENIOR_PLANS[i], i));
    return JSON.parse(JSON.stringify(seniorCache.slice(0, count)));
  }

  ui.presets = {
    define: define,
    build: build,
    frame: frame,
    forScreen: forScreen,
    defaultFor: defaultFor,
    list: list,
    longName: longName,
    LONG: LONG,
    seniorRecords: seniorRecords,
    SENIOR_PLANS: SENIOR_PLANS,
  };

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
  const CREATED_PLAIN = {
    seed: 1,
    mode: 'normal',
    steps: [{ type: 'createBoxer', style: 'fighter' }],
    until: { phase: 'created' },
    expect: (view) => (!view.boxer.genius && view.perks.length === 0) || '天才型か、特殊能力があります',
  };
  define('created', null, CREATED_PLAIN);
  // 天才型（レアの特殊能力1つ）
  const CREATED_GENIUS = {
    seed: 266,
    mode: 'normal',
    steps: [{ type: 'createBoxer', style: 'boxer' }],
    until: { phase: 'created' },
    expect: (view) => (view.boxer.genius && view.perks.length === 1 && view.perks[0].kind === 'rare') || '天才型でないか、レアの特殊能力1つではありません',
  };
  define('created', 'genius', CREATED_GENIUS);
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
  // 抽選の演出の途中（T-408。書き付けの draft.fx で止めた見た目。時間で動かない。K3）。
  // drawing：created（既定）と同じ選手の段 draw。出た項目は6つ（身長・リーチ・適性階級と、能力の上の3つ。残りの能力と総合はまだ）
  define('created', 'drawing', Object.assign({}, CREATED_PLAIN, { draft: { fx: { stage: 'draw', step: 6 } } }));
  // genius-gold：created:genius と同じ天才型の選手の段 genius（項目が出そろい、「天才型」の札が金色に光る）
  define('created', 'genius-gold', Object.assign({}, CREATED_GENIUS, { draft: { fx: { stage: 'genius' } } }));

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
  // 「前回と同じ設定で」で始めたゲーム（T-309。data.last）：weight と同じ選手で、前回の階級がウェルター級（適性のうち重いほう。
  // 主ボタンのライト級ではないカード）。印はそのカード1枚にだけ付き、どのカードも選んだ状態ではない
  define('weight', 'last', {
    seed: 1,
    mode: 'normal',
    steps: [{ type: 'createBoxer', style: 'fighter' }, { type: 'next' }],
    until: { phase: 'weightClass' },
    last: (view) => ({ mode: view.mode, name: view.boxer.name, style: view.boxer.style, weightClass: 'welter', gym: 'town', seniors: [] }),
    expect: (view) => {
      const welter = view.choices.filter((c) => c.key === 'welter')[0];
      const primary = view.choices.filter((c) => c.fit)[0];
      return (view.choices.length === 4 && !!welter && welter.fit && primary && primary.key !== 'welter') || 'ウェルター級が、主ボタンでない適性のカードではありません';
    },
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

  // ---- 先輩選択 seniors（T-206）----
  // weight（シード1・ファイター）の選手がライト級を選んだところ。保存した選手は seniorRecords（上）。
  // 王座経験者（最高位が国内王座以上）。見本の狙いの判定だけに使う
  const championOf = (c) => Dopa.config.career.titles.some((t) => t.key === c.bestTitle);
  const SETUP_SENIORS = SETUP_LIGHT.slice(0, 3);

  // 保存0人（M2 の本物の起動もこの形。保存の読み込みは M3）
  define('seniors', null, {
    seed: 1,
    mode: 'normal',
    steps: SETUP_SENIORS,
    until: { phase: 'seniors' },
    expect: (view) => view.choices.length === 0 || '保存した選手が ' + view.choices.length + '人',
  });
  // 保存5人のうち3人を選んだところ（選びかけは画面だけが持つので draft.ids）。
  // 選ぶのは1・2・4人目：8文字の名前の勇退した環太平洋王者（同じスタイル）、勇退した国内王者（階級が1つ以内）、王座なし（スタイルも階級も違う）
  define('seniors', 'three', {
    seed: 1,
    mode: 'normal',
    saved: () => seniorRecords(5),
    steps: SETUP_SENIORS,
    until: { phase: 'seniors' },
    draft: (view) => ({ ids: [0, 1, 3].map((i) => view.choices[i].id) }),
    expect: (view) => {
      if (view.choices.length !== 5) return '保存した選手が ' + view.choices.length + '人（狙いは5人）';
      const picked = [0, 1, 3].map((i) => view.choices[i]);
      if (!championOf(picked[0]) || !championOf(picked[1]) || championOf(picked[2])) return '選んだ3人に、王座経験者2人と王座なし1人がそろっていません';
      if (new Set(picked.map((c) => c.affinity)).size !== 3) return '選んだ3人の相性がばらけていません';
      return true;
    },
  });
  // 保存20人（上限）。選んでいない。8文字の名前の選手、王座経験者、王座なしの選手を含む
  define('seniors', 'full', {
    seed: 1,
    mode: 'normal',
    saved: () => seniorRecords(Dopa.config.storage.maxBoxers),
    steps: SETUP_SENIORS,
    until: { phase: 'seniors' },
    expect: (view) => {
      const max = Dopa.config.storage.maxBoxers;
      if (view.choices.length !== max) return '保存した選手が ' + view.choices.length + '人（狙いは ' + max + '人）';
      if (!view.choices.some((c) => Array.from(c.name).length === Dopa.config.create.nameMaxLength)) return '8文字の名前の選手がいません';
      if (!view.choices.some(championOf) || view.choices.every(championOf)) return '王座経験者と王座なしの選手がそろっていません';
      return true;
    },
  });
  // 合計の上限がない（M6 の T-612。D-142 (4)。docs/api.md 7節 M6-3）：seniors:full と同じ20人から、評価 S の3人を選んだところ。
  // 選ぶのは表の1・15・7人目（8文字の名前の環太平洋王者・国内王者・ジムの看板を持つ国内王者。どれも同じスタイル）で、
  // 3人が一覧の最初の画面に見えるように、保存の並びの先頭に置く（ほかの17人はそのあとに表の順）。
  // 合計（試しにかけた先の view.seniorBonus）が前の上限 15% を超える（tests/build/presets.test.js が確かめる）。
  // いちばん合計が大きい組の1つで、合計の字が長くなる形
  const UNCAPPED_SENIORS = [0, 14, 6];
  define('seniors', 'uncapped', {
    seed: 1,
    mode: 'normal',
    saved: () => {
      const all = seniorRecords(Dopa.config.storage.maxBoxers);
      return UNCAPPED_SENIORS.map((i) => all[i]).concat(all.filter((r, i) => UNCAPPED_SENIORS.indexOf(i) < 0));
    },
    steps: SETUP_SENIORS,
    until: { phase: 'seniors' },
    draft: (view) => ({ ids: view.choices.slice(0, UNCAPPED_SENIORS.length).map((c) => c.id) }),
    expect: (view) => {
      const max = Dopa.config.storage.maxBoxers;
      if (view.choices.length !== max) return '保存した選手が ' + view.choices.length + '人（狙いは ' + max + '人）';
      const picked = view.choices.slice(0, UNCAPPED_SENIORS.length);
      if (!picked.every((c) => c.rank === 'S')) return '選んだ3人の評価が ' + picked.map((c) => c.rank).join('・') + '（狙いは S が3人）';
      return true;
    },
  });
  // 「前回と同じ設定で」で始めたゲーム（T-309。data.last）：seniors:full と同じ20人で、選んでいない（合計は0のまま）。
  // 前回連れていった先輩は1人目（8文字の名前の環太平洋王者）と3人目と、もう保存にいない人（消えた先輩。印は付かない）
  const LAST_GONE_SENIOR = 'gone-senior';
  define('seniors', 'last', {
    seed: 1,
    mode: 'normal',
    saved: () => seniorRecords(Dopa.config.storage.maxBoxers),
    steps: SETUP_SENIORS,
    until: { phase: 'seniors' },
    last: (view) => ({
      mode: view.mode,
      name: view.boxer.name,
      style: view.boxer.style,
      weightClass: view.boxer.weightClass,
      gym: 'town',
      seniors: [view.choices[0].id, view.choices[2].id, LAST_GONE_SENIOR],
    }),
    expect: (view) => {
      const max = Dopa.config.storage.maxBoxers;
      if (view.choices.length !== max) return '保存した選手が ' + view.choices.length + '人（狙いは ' + max + '人）';
      if (Array.from(view.choices[0].name).length !== Dopa.config.create.nameMaxLength) return '1人目が8文字の名前ではありません';
      if (view.choices.some((c) => c.id === LAST_GONE_SENIOR)) return '消えた先輩の id が保存にいます';
      return true;
    },
  });

  // ---- ジム選択 gym・序列の発表 gymrank（T-207）----
  // シードは node で探した（バランスの値を動かしたら探し直す。tests/build/presets.test.js が落ちる）。
  // どの見本も、ファイター・適性のうち軽い階級・先輩なしでジム選択まで進めた選手。ジムの候補は先輩選択のあとの乱数で決まる
  const toGym = (weightClass) => [
    { type: 'createBoxer', style: 'fighter' },
    { type: 'next' },
    { type: 'chooseWeightClass', weightClass: weightClass },
    { type: 'chooseSeniors', ids: [] },
  ];
  const gymKeys = (view) => view.choices.map((c) => c.key);
  const gymOf = (view, key) => {
    for (const c of view.choices) if (c.key === key) return c;
    return null;
  };

  // 町ジム・金満ジム・根性ジムが候補。町ジムに確認は要らず、金満ジムには要る（金満ジムの目安は誰でも0%。D-048 (4)）
  const GYM_TOWN_RICH = { seed: 34, weightClass: 'light' };
  const expectTownRich = (view) => {
    const keys = gymKeys(view);
    if (keys.length !== 3 || keys.indexOf('town') < 0 || keys.indexOf('rich') < 0 || keys.indexOf('spirit') < 0) return '候補が ' + keys.join('・') + '（狙いは町ジム・金満ジム・根性ジム）';
    if (gymOf(view, 'town').needsConfirm || !gymOf(view, 'rich').needsConfirm) return '町ジムに確認が要るか、金満ジムに確認が要りません';
    return true;
  };
  define('gym', null, {
    seed: GYM_TOWN_RICH.seed,
    mode: 'normal',
    steps: toGym(GYM_TOWN_RICH.weightClass),
    until: { phase: 'gym' },
    expect: expectTownRich,
  });
  // 根性ジムと出稽古ジムが候補（練習の★がないジム2つ）
  define('gym', 'special', {
    seed: 11,
    mode: 'normal',
    steps: toGym('light'),
    until: { phase: 'gym' },
    expect: (view) => {
      const keys = gymKeys(view).slice().sort().join(',');
      if (keys !== 'nomad,spirit,town') return '候補が ' + keys + '（狙いは町ジム・根性ジム・出稽古ジム）';
      if (gymOf(view, 'spirit').stars.training !== null || gymOf(view, 'nomad').stars.training !== null) return '根性ジムか出稽古ジムに練習の★があります';
      return gymOf(view, 'town').needsConfirm ? '町ジムに確認が要ります' : true;
    },
  });
  // gym と同じ候補で、確認の要る金満ジムを1回押したところ（構えは画面だけが持つので draft.armed）
  define('gym', 'confirm', {
    seed: GYM_TOWN_RICH.seed,
    mode: 'normal',
    steps: toGym(GYM_TOWN_RICH.weightClass),
    until: { phase: 'gym' },
    draft: { armed: 'rich' },
    expect: expectTownRich,
  });
  // 町ジム・金満ジム・出稽古ジムが候補。確認が要るのは金満ジムだけで、ほかの2つには要らない（T-207。T-722 で狙いを替えた：
  // 町ジムに序列がなくなり〔D-195 (1)〕、「町ジムにも確認が要る」選手はどのシードでも作れない。名前は基準画像とテストのために残した）
  define('gym', 'town-confirm', {
    seed: 13,
    mode: 'normal',
    steps: toGym('light'),
    until: { phase: 'gym' },
    expect: (view) => {
      const keys = gymKeys(view).slice().sort().join(',');
      if (keys !== 'nomad,rich,town') return '候補が ' + keys + '（狙いは町ジム・金満ジム・出稽古ジム）';
      if (!gymOf(view, 'rich').needsConfirm) return '金満ジムに確認が要りません';
      return gymOf(view, 'town').needsConfirm || gymOf(view, 'nomad').needsConfirm ? '町ジムか出稽古ジムに確認が要ります' : true;
    },
  });
  // 「前回と同じ設定で」で始めたゲーム（T-309。data.last）：gym と同じ候補で、前回のジムの種類が根性ジム（主ボタンでない、
  // 確認の要らないカード）。2回押しの構えはない
  define('gym', 'last', {
    seed: GYM_TOWN_RICH.seed,
    mode: 'normal',
    steps: toGym(GYM_TOWN_RICH.weightClass),
    until: { phase: 'gym' },
    last: (view) => ({ mode: view.mode, name: view.boxer.name, style: view.boxer.style, weightClass: view.boxer.weightClass, gym: 'spirit', seniors: [] }),
    expect: (view) => {
      const town = expectTownRich(view);
      if (town !== true) return town;
      return gymOf(view, 'spirit').needsConfirm ? '根性ジムに確認が要ります' : true;
    },
  });

  // 序列の発表：ジムを決めた直後（入門の期の初め）か、立場が変わった期
  const rankIs = (rank) => (view) => {
    const got = view.current && view.current.rank;
    return (got === rank && view.gym.rank === rank) || '立場が ' + got + '（狙いは ' + rank + '）';
  };
  // 序列があるのは金満ジムだけ（D-195 (1)。T-722 で4つとも金満ジムに）。入門のときは、ほぼ全員が埋もれから始まる（400シードで二番手1人・
  // エース0人）ので、エースと二番手は立場が上がった期の発表で見せる
  const toRank = (seed, weightClass, rank, extra) =>
    Object.assign(
      {
        seed: seed,
        mode: 'normal',
        steps: toGym(weightClass).concat([
          { type: 'chooseGym', gym: 'rich' },
          { repeat: advance, until: (view) => view.phase === 'rankAnnounce' && view.gym.rank === rank, max: 20 },
        ]),
        until: { phase: 'rankAnnounce' },
        expect: rankIs(rank),
      },
      extra || {}
    );
  // gym と同じ選手が金満ジムに入り、高3春にエースになった
  define('gymrank', null, toRank(GYM_TOWN_RICH.seed, GYM_TOWN_RICH.weightClass, 'ace'));
  // 高2秋に二番手になった（ミドル級の選手）
  define('gymrank', 'second', toRank(2, 'middle', 'second'));
  // gym と同じ選手が金満ジムに決めた直後（入門の期の初め）で、埋もれ
  define('gymrank', 'buried', toRank(GYM_TOWN_RICH.seed, GYM_TOWN_RICH.weightClass, 'buried'));
  // 立場の札が出る途中（T-408。段 announce。gymrank〔既定〕と同じ、エースになった期）
  define('gymrank', 'announce', toRank(GYM_TOWN_RICH.seed, GYM_TOWN_RICH.weightClass, 'ace', { draft: { fx: { stage: 'announce' } } }));

  // ---- 練習 practice（T-208）----
  // シードは node で探した（バランスの値を動かしたら探し直す。tests/build/presets.test.js が落ちる）。
  // スピンの前の見本は、イベントにリールがない（まだ止まっていない見た目）。スピンの直後の見本は、最後の操作がスピンで、
  // 画面だけが持つ「止まったリールを見せているところ」を draft.stopped で描く（進行では、スピンを押すと game.act が
  // practice に draft { stopped: true } を付けて描く。直接開いた見本は自動で進まない。K3）
  const reelsOf = (events) => (events || []).filter((ev) => ev.type === 'reelStopped');
  const tierIndex = (key) => Dopa.config.reel.tiers.findIndex((t) => t.key === key);

  // gymrank と同じ選手（シード34・ファイター・ライト級）が金満ジムに入り、序列の発表（埋もれ）から次へ進んだ高1春
  define('practice', null, {
    seed: GYM_TOWN_RICH.seed,
    mode: 'normal',
    steps: toGym(GYM_TOWN_RICH.weightClass).concat([{ type: 'chooseGym', gym: 'rich' }, { type: 'next' }]),
    until: { phase: 'term' },
    expect: (view, events) => {
      if (view.boxer.term !== 0 || view.career.classKey !== 'highschool') return '高1春ではありません（' + view.boxer.label + '）';
      if (reelsOf(events).length) return 'スピンのあとです';
      if (!view.gym.rank) return '序列がありません';
      return true;
    },
  });
  // プロの選手のスピンの直後。計測が出る期（7本とも計測の数字がある）で、大以上の役を含む。
  // 見た目の幅のため、「！」の役（大・特大）と「！！」の役（超特大以上）と伸びなしを1本ずつ以上含む期まで進める。
  // T-209・T-210 の帯とリールまわりの状態（ランカー・王座・無敗・劣化・怪我・ドパゾーン・当たり年）は含まない期にする。
  // シード111のファイターがミドル級で町ジムに入り、スピンを続けた（プロ転向の階級の変更は「変えない」）。22歳春の A級で、級の名前がいちばん長い（T-722 でシード5から）
  const stoppedPro = (view, events) => {
    if (view.phase !== 'term' || !view.career || view.career.classKey === 'highschool') return false;
    const reels = reelsOf(events);
    if (reels.length !== Dopa.config.abilityKeys.length) return false;
    if (reels.some((r) => !r.metric || r.metric.text === null)) return false;
    return reels.some((r) => tierIndex(r.tier) >= tierIndex(Dopa.config.reel.bigTierFrom));
  };
  const stoppedShowcase = (view, events) => {
    if (!stoppedPro(view, events)) return false;
    const tiers = reelsOf(events).map((r) => tierIndex(r.tier));
    const big = tierIndex(Dopa.config.reel.bigTierFrom);
    const sup = tierIndex(Dopa.config.reel.superFrom);
    if (!tiers.some((t) => t >= sup) || !tiers.some((t) => t >= big && t < sup) || tiers.indexOf(0) < 0) return false;
    const c = view.career;
    if (c.ranked || c.title || c.record.l === 0 || view.boxer.agingLabel || view.zone.active || view.condition.injury) return false;
    if (events.some((ev) => ev.type === 'gymLottery')) return false;
    return view.abilities.every((ab) => ab.delta >= 0) && view.abilities.some((ab) => ab.delta > 0);
  };
  define('practice', 'stopped', {
    seed: 111,
    mode: 'normal',
    steps: toGym('middle').concat([{ type: 'chooseGym', gym: 'town' }, { repeat: advance, until: stoppedShowcase, max: 80 }]),
    until: { phase: 'term' },
    draft: { stopped: true },
    expect: (view, events) => {
      if (!stoppedShowcase(view, events)) return 'プロの計測が出る期で、！・！！・伸びなしを含むスピンの直後ではありません';
      if (!events.some((ev) => ev.type === 'growthDetail')) return '伸びの内訳がありません';
      return true;
    },
  });

  // ---- 練習 practice の上の帯の状態と「自分でやめる」（T-209）----
  // シードは node で探した（バランスの値を動かしたら探し直す。tests/build/presets.test.js が落ちる）。
  // どの見本も、ファイター・適性のうち軽い階級・先輩なし・町ジムで、advance（上）で進め、狙った状態に初めて着いた期で止める。
  // スピンの前の見本は、最後の操作がスピン（前の期の結果がリールに残っている。進行でスピンのあとに着く練習と同じ形）。
  // T-210 のリールまわりの状態（ドパゾーン・当たり年・試合なし・階級変更や移籍の期）は含まない期にする
  const afterSpin = (view, events) => view.phase === 'term' && reelsOf(events).length === Dopa.config.abilityKeys.length;
  const quiet = (view, events) =>
    !view.zone.active && !events.some((ev) => ev.type === 'gymLottery') && !view.condition.noFight && !view.condition.classChange && !view.condition.transfer;
  // 止める条件は view と events しか受け取らないので、自分でやめられるか（actions に quit があるか）は
  // tests/build/presets.test.js と画面の自己テストで確かめる
  const rankerShowcase = (view, events) => {
    if (!afterSpin(view, events) || !quiet(view, events)) return false;
    const c = view.career;
    return c.ranked && !c.title && c.record.l > 0 && c.record.ko > 0 && c.streak > 1 && !view.boxer.agingLabel && !view.condition.injury;
  };
  const championShowcase = (view, events) => {
    if (!afterSpin(view, events) || !quiet(view, events)) return false;
    const c = view.career;
    return !!c.title && c.defenses > 0 && c.record.l > 0 && !view.boxer.agingLabel && !view.condition.injury;
  };
  const undefeatedShowcase = (view, events) => {
    if (!afterSpin(view, events) || !quiet(view, events)) return false;
    const c = view.career;
    return c.classKey !== 'highschool' && c.record.w + c.record.d >= 5 && c.record.l === 0 && !c.title && !view.boxer.agingLabel && !view.condition.injury;
  };
  const declineShowcase = (view, events) => {
    if (!afterSpin(view, events) || !quiet(view, events)) return false;
    return !!view.boxer.agingLabel && events.some((ev) => ev.type === 'declined') && view.abilities.some((ab) => ab.delta < 0) && !view.condition.injury;
  };
  const hurtShowcase = (view, events) => {
    if (!afterSpin(view, events) || !quiet(view, events)) return false;
    const injury = view.condition.injury;
    return !!injury && injury.severity === 'light' && view.career.classKey !== 'highschool' && !view.career.title && !view.boxer.agingLabel;
  };
  const toPractice = (seed, weightClass, until, max, extra) =>
    Object.assign(
      {
        seed: seed,
        mode: 'normal',
        steps: toGym(weightClass).concat([{ type: 'chooseGym', gym: 'town' }, { repeat: advance, until: until, max: max }]),
        until: { phase: 'term' },
        expect: (view, events) => until(view, events) || '狙った状態ではありません',
      },
      extra || {}
    );

  // 負けのある国内ランカー（シード3・ミドル級。25歳春、4勝7敗 うち1KO・5位。T-721 のあとも同じシードで届く）。スピンの前、自分でやめられる
  define('practice', 'ranker', toPractice(3, 'middle', rankerShowcase, 80));
  // 国内王座を保持している（シード2・ミドル級。25歳秋、12勝1敗・通算防衛4回。距離の段階は「王者」。T-722 でシード78から）
  define('practice', 'champion', toPractice(2, 'middle', championShowcase, 80));
  // 5戦以上して無敗のプロ（シード99・バンタム級。22歳春、6勝0敗・ランカー8位。T-722 でシード29から）。帯の色が変わる
  define('practice', 'undefeated', toPractice(99, 'bantam', undefeatedShowcase, 80));
  // 劣化が始まった選手のスピンの直後（シード129・バンタム級。33歳春で「下り坂」。4つの能力が下がった。T-722 でシード117から探し直した：
  // T-721 のあと、シード117は2つしか下がらない期で止まり、劣化の見た目が薄くなったため。狙い〔declineShowcase〕は変えていない。
  // 王座を持ったまま年を重ねた選手。王座のない選手は、劣化で能力が下がる前に引退勧告を断りきれずに離れる）
  define('practice', 'decline', toPractice(129, 'bantam', declineShowcase, 120, { draft: { stopped: true } }));
  // 軽い怪我の次の期、スピンの前（シード24・ライト級。24歳春、A級。T-722 でシード15から）。帯の下に怪我の知らせ
  define('practice', 'hurt', toPractice(24, 'light', hurtShowcase, 80));

  // ---- 練習 practice のリールまわりの状態（T-210）----
  // シードは node で探した（バランスの値を動かしたら探し直す。tests/build/presets.test.js が落ちる）。
  // どの見本も、ファイター・先輩なしで advance（上）で進め、狙った状態に初めて着いた期で止める。
  // T-209 の帯の状態（王座・劣化）は含まない期にする。見本ごとに、狙い以外のリールまわりの状態も含まない期にする
  const fightResultOf = (events) => events.filter((ev) => ev.type === 'fightResult')[0] || null;
  const noFightOf = (events) => {
    const r = fightResultOf(events);
    return r && r.result === 'noFight' ? r : null;
  };
  const lotteryOf = (events) => events.filter((ev) => ev.type === 'gymLottery')[0] || null;
  const pro = (view) => view.career.classKey !== 'highschool';
  const plainBand = (view) => !view.career.title && !view.boxer.agingLabel;
  const growthPartsOf = (events) => {
    const d = events.filter((ev) => ev.type === 'growthDetail')[0];
    return d ? d.parts : null;
  };
  const toPracticeAt = (gym, seed, weightClass, until, max, extra) =>
    Object.assign(toPractice(seed, weightClass, until, max), {
      steps: toGym(weightClass).concat([{ type: 'chooseGym', gym: gym }, { repeat: advance, until: until, max: max }]),
    }, extra || {});

  // 埋もれの期のスピンの直後：7本とも計測の数字がなく「自主練」と役の格の名前（特大以上を含む）。試合は組まれた期
  const buriedShowcase = (view, events) => {
    if (!afterSpin(view, events) || !quiet(view, events) || noFightOf(events) || !pro(view) || !plainBand(view)) return false;
    const reels = reelsOf(events);
    if (view.career.ranked || view.condition.injury || reels.some((r) => !r.metric || r.metric.text !== null)) return false;
    return reels.some((r) => tierIndex(r.tier) >= tierIndex('huge'));
  };
  // シード61・ミドル級が金満ジムに入り、C級の20歳春に埋もれた期（T-608 でシード3から）
  define('practice', 'buried', toPracticeAt('rich', 61, 'middle', buriedShowcase, 80, { draft: { stopped: true } }));

  // ドパゾーン中のスピンの直後（計測が出る期。特大以上を含む）。出稽古ジムの当たり年・試合なし・怪我は含まない
  const zoneShowcase = (view, events) => {
    if (!afterSpin(view, events) || !view.zone.active || lotteryOf(events) || noFightOf(events) || !pro(view) || !plainBand(view)) return false;
    const c = view.condition;
    if (c.noFight || c.injury || c.classChange || c.transfer || view.career.ranked || !view.career.record.l) return false;
    const reels = reelsOf(events);
    if (reels.some((r) => !r.metric || r.metric.text === null)) return false;
    return reels.some((r) => tierIndex(r.tier) >= tierIndex('huge'));
  };
  // シード17・ライト級・町ジム（23歳春、ドパゾーン1期目。T-722 でシード14から）。無敗の帯の色（T-209）と見分けがつくよう、負けのある期
  define('practice', 'zone', toPracticeAt('town', 17, 'light', zoneShowcase, 80, { draft: { stopped: true } }));

  // 「伸び×」を押して内訳を開いたところ（開いているのは画面だけの状態なので draft.detail）。スピンの前（前の期の結果が残っている）。
  // 成長型が判明したプロで、1.0 でない倍率が5つ以上（行がいちばん多い見本）。接待モードにして、モードの行も出す
  const detailShowcase = (view, events) => {
    if (!afterSpin(view, events) || !quiet(view, events) || noFightOf(events) || !pro(view) || !plainBand(view)) return false;
    const parts = growthPartsOf(events);
    if (!view.boxer.growthType || !parts) return false;
    return Object.keys(parts).filter((k) => k !== 'total' && parts[k] !== 1).length >= 5;
  };
  // シード916・ミドル級・町ジム・接待（26歳春、A級。倍率の行が5つ以上）。
  // T-608 でシード37から探し直し、モードを easy（M6 でなくなった。読み替えに頼らない）から veryEasy（いまの接待）にした
  define('practice', 'detail', toPracticeAt('town', 916, 'middle', detailShowcase, 80, { mode: 'veryEasy', draft: { detail: true } }));
  // 成長型が判明する前（高校）に内訳を開いたところ。成長型の行は倍率ではなく「？」（M2 の「PM が決めたこと」12）。
  // practice と同じ選手（シード34・ライト級・金満ジム）が1回スピンした高1秋
  const detailHiddenShowcase = (view, events) =>
    afterSpin(view, events) && quiet(view, events) && !pro(view) && view.boxer.growthType === null && !!growthPartsOf(events);
  define('practice', 'detail-hidden', toPracticeAt('rich', GYM_TOWN_RICH.seed, GYM_TOWN_RICH.weightClass, detailHiddenShowcase, 10, { draft: { detail: true } }));
  // 内訳に、合計に入らない添えの行（ドパゾーンと80以上の半減。config.growthExtras。T-223）が2行とも出るところ。
  // その期がドパゾーンの中（zoneEnter か zoneContinue）で、80以上の半減がかかったリールがある。スピンの前（detail と同じ形）。
  // 成長型が判明したプロで、当たり年・試合なし・怪我・階級変更・移籍の期ではない。接待モードにして、倍率の行も4つ出す
  const zoneOf = (events) => events.some((ev) => ev.type === 'zoneEnter' || ev.type === 'zoneContinue');
  const halvedOf = (events) => reelsOf(events).some((r) => r.halved);
  const detailExtraShowcase = (view, events) => {
    if (!afterSpin(view, events) || lotteryOf(events) || noFightOf(events) || !pro(view) || !plainBand(view)) return false;
    const c = view.condition;
    if (!view.boxer.growthType || c.injury || c.noFight || c.classChange || c.transfer || !growthPartsOf(events)) return false;
    return zoneOf(events) && halvedOf(events);
  };
  // シード80・ミドル級・町ジム・接待（21歳秋、A級。倍率の4行と、ドパゾーン・80以上の半減。T-722 でシード11から）
  define('practice', 'detail-extra', toPracticeAt('town', 80, 'middle', detailExtraShowcase, 80, { mode: 'veryEasy', draft: { detail: true } }));

  // 試合が組まれなかった期のスピンの直後（理由は前の期の重い怪我）。計測の数字も出ない（企画書 V6）
  const noFightShowcase = (view, events) => {
    const nf = noFightOf(events);
    return afterSpin(view, events) && !!nf && nf.reason === 'injury' && !view.zone.active && !lotteryOf(events) && plainBand(view);
  };
  // シード1・ミドル級・町ジム（23歳秋、A級。T-722 でシード10から）
  define('practice', 'nofight', toPracticeAt('town', 1, 'middle', noFightShowcase, 120, { draft: { stopped: true } }));

  // 1回目のプロテストに落ちて、もう一度受けると答えたあとの、受け直しの期のスピンの前（T-727。D-198 (5)）：高校を出ているので、期の呼び方は
  // 「19歳 春」、級は「練習生」（config.career.traineeLabel）。次の目標はプロテスト。シード13・ライト級・町ジム
  define('practice', 'retake', Object.assign(toPracticeAt('town', 13, 'light', (view) => view.phase === 'term' && view.condition.noFight === 'retake', 40), {
    expect: (view) => {
      const career = Dopa.config.career;
      if (view.condition.noFight !== 'retake') return 'プロテストを受け直す期ではありません';
      if (view.career.classLabel !== career.traineeLabel) return '級が「' + view.career.classLabel + '」（' + career.traineeLabel + ' ではない）';
      if (view.boxer.label.indexOf(view.boxer.age + '歳') !== 0) return '期の呼び方が「' + view.boxer.label + '」';
      return true;
    },
  }));

  // 出稽古ジムの大当たりの期のスピンの直後（大当たりはドパゾーンにも入る）。試合は組まれた期。
  // 伸びの倍率の合計（「伸び×」）が1を超える期（大当たりなのに合計が1を下回ると読み違えるので。D-063 (3)。T-223 で選び直した）
  const lotteryShowcase = (view, events) => {
    const lot = lotteryOf(events);
    if (!afterSpin(view, events) || !lot || lot.key !== 'jackpot' || noFightOf(events) || !pro(view) || !plainBand(view)) return false;
    const parts = growthPartsOf(events);
    return !view.condition.injury && !view.condition.noFight && !!parts && parts.total > 1;
  };
  // シード1・ウェルター級・出稽古ジム（20歳秋、A級。T-722 でシード2から）
  define('practice', 'lottery', toPracticeAt('nomad', 1, 'welter', lotteryShowcase, 80, { draft: { stopped: true } }));

  // 帯と知らせがいちばん多い状態（足した見本。幅320・高さ560でも1画面に収まるかを見る）：王座を持ち、年齢の印があり、
  // 「自分でやめる」が出せて、重い怪我の次の期（怪我の知らせと「今期は試合なし」）で、ドパゾーン中。スピンの前
  // （怪我の知らせの画面から次へ進んだところなので、リールはまだ止まっていない）
  const crowdedShowcase = (view) => {
    const c = view.condition;
    return view.phase === 'term' && !!view.career.title && !!view.boxer.agingLabel && !!c.injury && c.noFight === 'injury' && view.zone.active;
  };
  // シード26・ウェルター級・町ジム（29歳秋、国内王者、下り坂。T-722 でシード507から。重い怪我〔mid〕の次の期を選んだ）
  define('practice', 'crowded', toPracticeAt('town', 26, 'welter', crowdedShowcase, 80));

  // ---- 練習 practice の演出の途中（T-401。docs/api.md 9節「演出（M4）」）----
  // 演出の途中で止めた見た目は、書き付けの draft.fx（{ stage, step }）で描く（時間で動かない。K3）。
  // spinning と big-stop は同じ期（同じ状態）の、止まった本数だけが違う2枚：プロの計測が出る期で、上の段の左から3本は
  // 大より下の役（止まっても目立たない）、4本目から6本目のどこかに超特大以上の役がある。帯は practice:stopped と同じ形
  // （ランカー・王座・年齢の印・ドパゾーン・怪我・当たり年なし、負けあり、劣化なし）。
  // シード295・ミドル級・町ジム（23歳秋、A級。小・中・小・大・超特大・小・超特大。T-722 でシード4から）
  const firstFrom = (events, fromKey) => reelsOf(events).findIndex((r) => tierIndex(r.tier) >= tierIndex(fromKey));
  const fxReelsShowcase = (view, events) => {
    if (!stoppedPro(view, events)) return false;
    const c = view.career;
    if (c.ranked || c.title || c.record.l === 0 || view.boxer.agingLabel || view.zone.active || view.condition.injury) return false;
    if (events.some((ev) => ev.type === 'gymLottery' || ev.type === 'zoneEnter' || ev.type === 'zoneContinue')) return false;
    if (!view.abilities.every((ab) => ab.delta >= 0)) return false;
    const big = firstFrom(events, Dopa.config.reel.bigTierFrom);
    const sup = firstFrom(events, Dopa.config.reel.superFrom);
    return big >= 3 && sup >= 3 && sup <= Dopa.config.abilityKeys.length - 2;
  };
  const fxReels = (draft) => ({
    seed: 295,
    mode: 'normal',
    steps: toGym('middle').concat([{ type: 'chooseGym', gym: 'town' }, { repeat: advance, until: fxReelsShowcase, max: 80 }]),
    until: { phase: 'term' },
    draft: draft,
    expect: (view, events) => fxReelsShowcase(view, events) || '左から3本が大より下で、4〜6本目に超特大以上がある期ではありません',
  });
  // 7本のうち左から3本が止まり、残りの4本が回っているところ（段 reels、3本目は目立たない止まり方）
  define('practice', 'spinning', fxReels({ stopped: true, fx: { stage: 'reels', step: 3 } }));
  // 超特大以上のリールが止まった瞬間（段 reels。その1本までが止まり、その1本が格ごとの止まり方で光る）
  define('practice', 'big-stop', fxReels((view, events) => ({ stopped: true, fx: { stage: 'reels', step: firstFrom(events, Dopa.config.reel.superFrom) + 1 } })));
  // ドパゾーンに入った期（zoneEnter）の、ゾーンに入る光の途中（段 zone。リールはまだ1本も止まっていない）。
  // practice:zone と同じ期（シード17・ライト級・町ジム、23歳春、ドパゾーン1期目）
  define('practice', 'zone-in', toPracticeAt('town', 17, 'light', zoneShowcase, 80, {
    draft: { stopped: true, fx: { stage: 'zone' } },
    expect: (view, events) => (zoneShowcase(view, events) && events.some((ev) => ev.type === 'zoneEnter')) || 'ドパゾーンに入った期のスピンの直後ではありません',
  }));

  // ---- 練習 practice のドパ級の窓（T-505。D-133 (5)）----
  // ドパ級（config.reel.tiers のいちばん上の格）の窓の絵（左右3つずつのグローブ・大きな炎・上の角の星・強い光の筋）と伸びの行が
  // 見える、スピンの直後。計測が出る期のプロ。シードは node で探した（バランスの値を動かしたら探し直す。tests/build/presets.test.js が落ちる）。
  // シード321・ライト級・町ジム（23歳春。ドパゾーン・王座・怪我・年齢の印なし。T-722 でシード33から：T-721 のあと、シード33は
  // 28歳の王者〔下り坂〕の期で止まるようになったため）
  const dopaTierKey = () => Dopa.config.reel.tiers[Dopa.config.reel.tiers.length - 1].key;
  const dopaShowcase = (view, events) => {
    if (!afterSpin(view, events) || !pro(view)) return false;
    const reels = reelsOf(events);
    if (reels.some((r) => !r.metric || r.metric.text === null)) return false;
    return reels.some((r) => r.tier === dopaTierKey());
  };
  define('practice', 'dopa', toPracticeAt('town', 321, 'light', dopaShowcase, 120, {
    draft: { stopped: true },
    expect: (view, events) => dopaShowcase(view, events) || 'ドパ級の窓のある、計測が出る期のスピンの直後ではありません',
  }));

  // ---- 練習 practice の目標・大一番の予告・ピンチ・前の期のまとめ（T-513。D-138・D-139）----
  // どれもスピンの前（view.phase が term。最後の操作がスピンなら前の期の結果がリールに残っている）。シードは node で探した
  // （advance で進め、狙った状態に初めて着いた期で止める。バランスの値を動かしたら探し直す。tests/build/presets.test.js が落ちる）
  const termReady = (view) => view.phase === 'term';
  const stakeOf = (view, key) => (view.nextFight && view.nextFight.stakes ? view.nextFight.stakes.filter((s) => s.key === key)[0] : null) || null;
  // 次の期が王座戦（目標が「王座を獲る」で、次の試合が大一番の王座戦）。指名挑戦者
  const bigFightShowcase = (view) => termReady(view) && !!view.goal && view.goal.key === 'titleFight' && !!view.nextFight && view.nextFight.big && !!stakeOf(view, 'title') && view.progress.stage === Dopa.config.career.ranking.stages[3];
  // シード5・ウェルター級・町ジム（25歳秋、指名挑戦者。次は国内王座戦〔勝てば王者〕。T-608 でシード3から）
  define('practice', 'bigfight', toPracticeAt('town', 5, 'welter', bigFightShowcase, 80, {
    expect: (view) => bigFightShowcase(view) || '次の期が王座戦（大一番）のスピンの前ではありません',
  }));
  // 勝てば昇格の試合の前：C級で勝ちが2つ（あと1勝で B級）、次の試合に「勝てば B級に昇格」（KO でなくてよい）が懸かる大一番
  const promoteBoutShowcase = (view) => {
    if (!termReady(view) || view.career.classKey !== 'c' || !view.nextFight || !view.nextFight.big) return false;
    const st = stakeOf(view, 'promote');
    const wins = view.goal && view.goal.steps.filter((s) => s.kind === 'wins')[0];
    return !!st && !st.koOnly && !!wins && wins.have === 2;
  };
  // シード20・ミドル級・町ジム（20歳春、C級。その級での勝ち2つ・KO 勝ち1つ。promote と同じ選手。T-722 でシード4から）
  define('practice', 'promote-bout', toPracticeAt('town', 20, 'middle', promoteBoutShowcase, 80, {
    expect: (view) => promoteBoutShowcase(view) || 'C級で勝ち2つの、勝てば昇格の試合の前ではありません',
  }));
  // ピンチがいちばん多い状態：次に負けると勧告のおそれ（pinch）と、勧告の年齢まであと1〜2期・勧告をあと1回断るとジムを離れる
  // （pinch が3つ）。warn も2つ（見込みが細い・怪我をしやすい状態）
  const pinchShowcase = (view) => {
    if (!termReady(view) || !view.danger || view.danger.level !== 'pinch') return false;
    const items = view.danger.items;
    const has = (key) => items.some((x) => x.key === key);
    const dl = items.filter((x) => x.key === 'deadline')[0];
    return has('adviceOnLoss') && has('refusals') && !!dl && dl.termsLeft >= 1 && dl.termsLeft <= 2 && items.filter((x) => x.level === 'pinch').length >= 3;
  };
  // シード432・ウェルター級・金満ジム（25歳秋、埋もれ・圏外。3勝5敗。T-608 でシード40から）
  define('practice', 'pinch', toPracticeAt('rich', 432, 'welter', pinchShowcase, 80, {
    expect: (view) => pinchShowcase(view) || 'ピンチ（勧告のおそれ・勧告の年齢まで あと1〜2期・断るとジムを離れる）が重なったスピンの前ではありません',
  }));
  // ピンチの言葉がいちばん長い状態（T-513 の差し戻し）：いちばん重いものが「王座のないまま{age}歳になると引退勧告 あと{n}期」の pinch で、
  // 「怪我をしやすい状態」の札も並び、次の試合は大一番（省かない）。幅320で、ピンチの1行が札と並んで横にはみ出したのと同じ形
  const pinchLongShowcase = (view) => {
    if (!termReady(view) || !view.danger || view.danger.level !== 'pinch' || !view.nextFight || !view.nextFight.big) return false;
    const items = view.danger.items;
    return items[0].key === 'deadline' && items[0].termsLeft >= 1 && items.some((x) => x.key === 'injuryRisk');
  };
  // シード213・フライ級・根性ジム（25歳秋。勧告の年齢まで あと1期・怪我をしやすい状態。次は大一番）。
  // T-608 でシード7・町ジムから探し直した：M6 の警告の整理で、町ジムのファイターでは「勧告の年齢まで」がいちばん重い期に
  // 「怪我をしやすい状態」が並ばなくなった（全階級・300シードで0）。怪我の多い根性ジムにした
  define('practice', 'pinch-long', toPracticeAt('spirit', 213, 'fly', pinchLongShowcase, 80, {
    expect: (view) => pinchLongShowcase(view) || '勧告の年齢まで あと1期の pinch に「怪我をしやすい状態」が並び、次が大一番のスピンの前ではありません',
  }));
  // 前の期のまとめがいちばん長い状態：試合の結果、順位の動き（圏外→ランカー）、出来事の札が3つ（ランカー入り・怪我2つ）
  const recapShowcase = (view) => {
    if (!termReady(view) || !view.recap) return false;
    const r = view.recap;
    const keys = r.events.map((ev) => ev.key);
    return !!r.fight && !!r.rank && r.rank.before !== r.rank.after && r.events.length >= 3 && keys.indexOf('ranked') >= 0 && keys.indexOf('injury') >= 0 && r.top.length === Dopa.config.outlook.recapTop;
  };
  // シード751・ミドル級・出稽古ジム（19歳秋。前の期のまとめに試合・圏外→10位・ランカー入り・怪我2つ・ドパゾーン。T-722 でシード151から）
  define('practice', 'recap', toPracticeAt('nomad', 751, 'middle', recapShowcase, 80, {
    expect: (view) => recapShowcase(view) || '前の期のまとめに、試合・順位の動き・ランカー入りと怪我を含む3つ以上の出来事がそろったスピンの前ではありません',
  }));
  // 縦にいちばん込んだスピンの前（T-513 の差し戻し2）：帯の下の行（年齢の印）・ピンチの1行・怪我の知らせ・帯の4行目・大一番の予告
  // （どれも省かない）が重なる。幅320×568 で段2まで詰めても 2〜5px はみ出した期（シード1の35歳秋など）と同じ形。段3（.pr-fit3）が要る
  const crowdedPinchShowcase = (view) =>
    termReady(view) && !!view.danger && view.danger.level === 'pinch' && !!(view.boxer.agingLabel || view.career.title) && !!view.condition.injury && !!view.nextFight && view.nextFight.big;
  // シード86・フライ級・町ジム（27歳秋、ピークを過ぎた・指名挑戦者。次に負けると引退勧告のおそれ・毎期勧告。軽い怪我。次は国内王座戦。T-608 でシード8から）
  define('practice', 'crowded-pinch', toPracticeAt('town', 86, 'fly', crowdedPinchShowcase, 120, {
    expect: (view) => crowdedPinchShowcase(view) || '年齢の印か王座・pinch・怪我・大一番の予告が重なったスピンの前ではありません',
  }));

  // ---- 練習 practice の伸びしろと MAX・あふれ・必殺技（T-609。企画書3節・10.5節。docs/api.md 7節 M6-2・M6-7）----
  // max：天井に着いたリールが「MAX」で、あふれ（reelStopped.overflow）が2つある期のスピンの直後（計測が出るプロ。ゾーン・当たり年・
  // 王座・年齢の印・怪我なし）。シード33・ライト級・根性ジム（24歳春。スピード・タフネスのあふれがパンチ力へ。テクニックも天井）
  const maxShowcase = (view, events) =>
    afterSpin(view, events) && pro(view) && plainBand(view) && !view.zone.active && !lotteryOf(events) && !view.condition.injury &&
    reelsOf(events).every((r) => r.metric && r.metric.text !== null) && reelsOf(events).filter((r) => r.overflow).length >= 2;
  define('practice', 'max', toPracticeAt('spirit', 33, 'light', maxShowcase, 120, {
    draft: { stopped: true },
    expect: (view, events) => maxShowcase(view, events) || 'あふれが2つある、計測が出る期のスピンの直後ではありません',
  }));
  // skill-gained：その期の終わりに必殺技を覚えた（skillGained）次の期のスピンの前で、技が3つ（名前の長い超フルスイングを含む）。
  // シード197・フライ級・町ジム・接待（28歳春。超フルスイング・超タフネス・上り調子。T-722 でシード12から）
  const skillShowcase = (view, events) => termReady(view) && events.some((ev) => ev.type === 'skillGained') && view.skills.length >= 3;
  define('practice', 'skill-gained', toPracticeAt('town', 197, 'fly', skillShowcase, 120, {
    mode: 'veryEasy',
    expect: (view, events) => skillShowcase(view, events) || '必殺技を覚えた期のスピンの前（技3つ）ではありません',
  }));

  // ---- 練習 practice の次の試合の予告（T-611。企画書8節「試合の前の対戦カード」・12節。docs/api.md 7節 M6-6・E43・E47）----
  // buried-nofight：序列が埋もれで、前の期の終わりに試合なしと決まった期（view.condition.noFight が 'buried'）のスピンの前。
  // 次の試合の場所に「試合なし（序列が埋もれ）」の予告。シード5・ミドル級・金満ジム（21歳秋、C級。怪我・ドパゾーンなし）
  const buriedNoFightShowcase = (view) => termReady(view) && view.condition.noFight === 'buried' && !view.nextFight && !view.condition.injury && !view.zone.active;
  define('practice', 'buried-nofight', toPracticeAt('rich', 5, 'middle', buriedNoFightShowcase, 80, {
    expect: (view) => buriedNoFightShowcase(view) || '埋もれで試合なしと決まった期のスピンの前ではありません',
  }));
  // comeback：王座戦に負けたあとの再起戦のあいだ（view.goal.comeback）で、挑戦圏にいて目標が「王座挑戦の声」のスピンの前。
  // 帯の4行目に「再起戦 あと1勝」（挑戦の声の%は出さない）。シード124・ミドル級・町ジム（24歳秋、A級。次はランキング戦。T-722 でシード16から）
  const comebackShowcase = (view) =>
    termReady(view) && !!view.goal && !!view.goal.comeback && view.goal.key === 'challenge' && !!view.nextFight && !!view.nextFight.card && !view.condition.noFight && !view.condition.injury;
  define('practice', 'comeback', toPracticeAt('town', 124, 'middle', comebackShowcase, 80, {
    expect: (view) => comebackShowcase(view) || '再起戦のあいだで、目標が王座挑戦の声のスピンの前ではありません',
  }));

  // ---- 試合 fight（T-211）----
  // シードは node で探した（バランスの値を動かしたら探し直す。tests/build/presets.test.js が落ちる）。
  // どの見本も、ファイター・先輩なし・町ジムで advance（上）で進め、狙った試合をした spin の直後（最後の操作が spin）で止める。
  // 試合の画面は局面と1対1ではない（spin が返したイベントから出す）ので、止める条件は局面ではなく、その期のイベント。
  // 局面は試合のあとの本来の局面（term・promote・titleChoice など）のまま。直接開いた見本は自動で進まない（K3）
  const fightStartedOf = (events) => events.filter((ev) => ev.type === 'fightStarted')[0] || null;
  const titleFightKinds = () => Dopa.config.career.titles.map((t) => t.fight);
  const fightOf = (kind, test) => (view, events) => {
    const started = fightStartedOf(events);
    const result = fightResultOf(events);
    if (!started || !result || (kind && started.kind !== kind)) return false;
    return test(started, result, events, view);
  };
  const toFight = (seed, weightClass, until, max) => ({
    seed: seed,
    mode: 'normal',
    steps: toGym(weightClass).concat([{ type: 'chooseGym', gym: 'town' }, { repeat: advance, until: until, max: max }]),
    until: until,
  });

  // プロのふつうの試合（6回戦）に判定で勝った。ダウンのあるラウンドを含む（シード488・ライト級。20歳秋、B級、3勝0敗で A級へ昇格。
  // T-722 でシード112から：fight:rounds の出ている2行にダウンが要るので、1R にダウンのある試合を選んだ。下馬評が
  // 「9:1 → 9割超 圧倒的に有利」の試合は、対戦カードの札が幅360・390で両側の戦力に重なるので避けた〔T-722 の報告〕）
  const fightShowcase = fightOf('b6', (started, result, events) =>
    !started.titleAtStake && result.result === 'decisionWin' && events.some((ev) => ev.type === 'fightRound' && (ev.own.down || ev.opponent.down)));
  define('fight', null, toFight(488, 'light', fightShowcase, 80));

  // アマの大会で「全国ベスト8」（プロテスト免除のライセンスが付く段）。相手とラウンドの行はない（シード2・ミドル級。高校、拳聖旗）
  const amateurShowcase = fightOf('amateur', (started, result) => !started.opponent && result.result === 'nationalBest8' && !!result.license);
  define('fight', 'amateur', toFight(2, 'middle', amateurShowcase, 20));

  // ランカーが、王座の懸からない試合で KO負けか TKO負けして、ランキングが下がった
  // （シード69・ミドル級。24歳春、ランキング戦の9Rに KO負け、順位が3つ下がって8位。T-722 でシード91から：早い回で終わる試合は
  // ラウンドの行が少なく、幅390 の縦の空きが上限を越えるので、もとの見本と同じ9R まで行く試合を選んだ）
  const koLossShowcase = fightOf(null, (started, result) =>
    !!started.opponent && !started.titleAtStake && (result.result === 'koLoss' || result.result === 'tkoLoss') && result.rankDelta < 0);
  define('fight', 'ko-loss', toFight(69, 'middle', koLossShowcase, 80));

  // 国内王座戦に勝った（王座に挑む試合なので、結果を出したところで止まる。シード2・ミドル級。8RにKO勝ち）
  const titleWinShowcase = fightOf(null, (started, result, events) =>
    started.kind === titleFightKinds()[0] && events.some((ev) => ev.type === 'titleWon'));
  define('fight', 'title-win', toFight(2, 'middle', titleWinShowcase, 80));

  // 防衛戦に12Rの判定で勝った（ラウンドの行がいちばん多い）。3度目以上の防衛で、ダウンのあるラウンドを含む
  // （シード84・ミドル級。30歳春、6度目の防衛。T-722 でシード2から：T-721 のあと、シード2には12Rの判定でダウンのある防衛戦がない）
  const defenseShowcase = fightOf('defense', (started, result, events) => {
    const defended = events.filter((ev) => ev.type === 'titleDefended')[0];
    return result.result === 'decisionWin' && result.rounds === started.rounds && !!defended && defended.defenses >= 3 &&
      events.some((ev) => ev.type === 'fightRound' && (ev.own.down || ev.opponent.down));
  });
  define('fight', 'defense', toFight(84, 'middle', defenseShowcase, 200));

  // ---- 試合 fight の演出の途中（T-402。docs/api.md 9節「演出（M4）」）----
  // 演出の途中で止めた見た目は、書き付けの draft.fx（{ stage, step }）で描く（時間で動かない。K3）。
  // rounds：fight（既定）と同じ試合（シード488・ライト級。6回戦の判定勝ち、1R にダウン）の、ラウンドの行が2行出たところ
  // （段 rounds。決着と伸びはまだ伏せている）
  define('fight', 'rounds', Object.assign(toFight(488, 'light', fightShowcase, 80), { draft: { fx: { stage: 'rounds', step: 2 } } }));
  // ko-win：王座の懸からないプロの試合に KO勝ちし、ランキングが上がった。決着の前のラウンドにも相手のダウンがある
  // （シード1・ミドル級。25歳春、ランキング戦の8Rに KO勝ち、順位が3つ上がって7位。T-722 でシード5から）。段 ko（決着の光の途中）
  const koWinShowcase = fightOf(null, (started, result, events) =>
    !!started.opponent && !started.titleAtStake && result.result === 'koWin' && result.rankDelta > 0 &&
    events.some((ev) => ev.type === 'fightRound' && ev.round < result.rounds && ev.opponent.down));
  define('fight', 'ko-win', Object.assign(toFight(1, 'middle', koWinShowcase, 80), { draft: { fx: { stage: 'ko' } } }));

  // ---- 試合 fight の王座戦の勝利・防衛の演出の途中（T-407。docs/api.md 9節「演出（M4）」）----
  // belt：fight:title-win と同じ試合（シード2・ミドル級。国内王座戦の8RにKO勝ち）の、ベルトを巻く場面（段 belt）。
  // KO・TKO勝ちの王座戦なので、本物のプレイでは光（段 ko）のあとに出る（D-113）
  define('fight', 'belt', Object.assign(toFight(2, 'middle', titleWinShowcase, 80), { draft: { fx: { stage: 'belt' } } }));
  // defended：fight:defense と同じ試合（シード84・ミドル級。6度目の防衛、12Rの判定勝ち）の、防衛の演出（段 defended）
  define('fight', 'defended', Object.assign(toFight(84, 'middle', defenseShowcase, 200), { draft: { fx: { stage: 'defended' } } }));

  // ---- 試合 fight の懸かるもの・大一番・負けられない一戦（T-514。D-138 (b)(c)。docs/api.md 7節 E38）----
  // シードは node で探した（toFight と同じ進め方。バランスの値を動かしたら探し直す。tests/build/presets.test.js が落ちる）
  const stakeKeys = (started) => (started.stakes || []).map((s) => s.key);
  const outcomeOf = (result) => {
    const row = Dopa.config.fight.results.filter((r) => r.key === result.result)[0];
    return row ? row.outcome : null;
  };
  // stakes：fight:title-win と同じ試合（シード2・ミドル級。国内王座戦の8RにKO勝ち。大一番）の、ラウンドの前の予告の段
  // （相手と懸かるもの「勝てば王者」を大きく出したところ。ラウンドの行・決着はまだ出ていない。帯は試合前の値）
  define('fight', 'stakes', Object.assign(toFight(2, 'middle', titleWinShowcase, 80), { draft: { fx: { stage: 'stakes' } } }));
  // promote-win：勝てば昇格の試合（大一番）に勝って昇格した（シード20・ミドル級。20歳秋、C級の4回戦で3RにKO勝ち、B級へ。T-722 でシード2から。
  // promote〔既定〕と同じ昇格の期）
  const promoteWinShowcase = fightOf(null, (started, result, events) =>
    !!started.opponent && started.big === true && stakeKeys(started).indexOf('promote') >= 0 && outcomeOf(result) === 'win' && events.some((ev) => ev.type === 'promoted'));
  define('fight', 'promote-win', toFight(20, 'middle', promoteWinShowcase, 80));
  // big-loss：王座戦（大一番）に負けた（シード10・ミドル級。23歳秋、国内王座戦に12Rの判定負け。「王座ならず」。T-722 でシード5から）
  const bigLossShowcase = fightOf(null, (started, result) =>
    !!started.opponent && started.big === true && stakeKeys(started).indexOf('title') >= 0 && outcomeOf(result) === 'loss');
  define('fight', 'big-loss', toFight(10, 'middle', bigLossShowcase, 80));
  // pinch：負けられない一戦（懸かるものに勧告のおそれ。大一番ではない）に負けた（シード26・ライト級〔T-722 でシード47から〕。26歳春、ランキング戦に
  // 10Rの判定負け。懸かるものは「勝てば挑戦圏」と「負けると引退勧告のおそれ」の2つ。このあと勧告の知らせ）
  const pinchFightShowcase = fightOf(null, (started, result) => {
    const keys = stakeKeys(started);
    return !!started.opponent && !started.big && keys.indexOf('adviceRisk') >= 0 && keys.length >= 2 && outcomeOf(result) === 'loss';
  });
  define('fight', 'pinch', toFight(26, 'light', pinchFightShowcase, 80));
  // crowded-stakes：いちばん込み合う試合（M5 の回14 の差し戻し。T-514 の8）。懸かるものが2つ（「勝てば王者」と「負けると引退勧告の
  // おそれ」）の大一番の国内王座戦で、12R まで行に出て（12R の TKO勝ち）、ダウンのある行が2つ、相手の名前が4文字、新王者の札
  // （シード78・ミドル級。30歳春、王座の奪い返し。勝ったあとの局面は王者の選択 titleChoice。T-722 でシード413から）。
  // 幅320×568 で、懸かるものと相手が2行に折れ、結果の箱が大きくなる形
  const crowdedStakesShowcase = fightOf(null, (started, result, events) => {
    const keys = stakeKeys(started);
    return !!started.opponent && started.big === true && keys.indexOf('title') >= 0 && keys.indexOf('adviceRisk') >= 0 &&
      events.filter((ev) => ev.type === 'fightRound').length >= 12 && events.some((ev) => ev.type === 'titleWon');
  });
  define('fight', 'crowded-stakes', toFight(78, 'middle', crowdedStakesShowcase, 80));

  // ---- 試合 fight の対戦カード・必殺技・番狂わせ・ゲージ（T-610。D-142 (5)〜(8)。docs/api.md 7節 M6-5・M6-7・E44・E45）----
  // シードは node で探した（toFight と同じ進め方。バランスの値を動かしたら探し直す。tests/build/presets.test.js が落ちる）
  const roundsOf = (events) => events.filter((ev) => ev.type === 'fightRound');
  // card：fight（既定）と同じ試合（シード488・ライト級。6回戦の判定勝ち）の、ラウンドの前の対戦カードの段（段 card。大一番でない
  // ふつうの試合。両者の名前・スタイル・戦力・下馬評・攻守体の棒・解説の一言。ラウンドの行と決着はまだ）
  define('fight', 'card', Object.assign(toFight(488, 'light', fightShowcase, 80), { draft: { fx: { stage: 'card' } } }));
  // skill：自分の必殺技が出たラウンドのカットイン（段 skill）。大一番でない試合で、技がその行の起きたことの先頭に出て、
  // その行が2行目以降・最後の2行より前（シード1・ミドル級。ランキング戦の8R に TKO勝ち）
  const skillRowOf = (events) => {
    const rows = roundsOf(events);
    for (let i = 1; i < rows.length - 1; i++) {
      const h = rows[i].happenings || [];
      if (h.length && h[0].key === 'skill' && h[0].side === 'own') return i + 1;
    }
    return 0;
  };
  const skillShowcaseFight = fightOf(null, (started, result, events) => !!started.opponent && !started.big && !started.titleAtStake && skillRowOf(events) > 0);
  define('fight', 'skill', Object.assign(toFight(1, 'middle', skillShowcaseFight, 80), { draft: { fx: { stage: 'skill', step: 3 } } }));
  // upset：番狂わせ（下馬評で不利のまま勝った。決着のあとの一言 fightResult.comment の key が upset）。演出のない見た目
  // （シード44・ミドル級。19歳秋、6回戦の判定勝ち）
  const upsetShowcase = fightOf(null, (started, result) => !!started.opponent && !!result.comment && result.comment.key === 'upset' && outcomeOf(result) === 'win');
  define('fight', 'upset', toFight(44, 'middle', upsetShowcase, 80));
  // gauges-low：体力・スタミナが減った終盤（演出のない見た目。ゲージは最後の行の終わりの値）。大一番でない10R 以上の試合で、
  // 最後の行の終わりに自分の体力が30以下・スタミナがスタミナ切れの線（config.fight.bout.gassedBelow）未満、相手のスタミナも線未満・体力50以下
  // （シード1160・ウェルター級。22歳秋、ランキング戦の10R 判定負け。T-722 でシード50から）
  const lowShowcase = fightOf(null, (started, result, events) => {
    const rows = roundsOf(events);
    if (started.big || rows.length < 10) return false;
    const r = rows[rows.length - 1];
    const gassed = Dopa.config.fight.bout.gassedBelow;
    return r.own.hp <= 30 && r.own.stamina < gassed && r.opponent.stamina < gassed && r.opponent.hp <= 50;
  });
  define('fight', 'gauges-low', toFight(1160, 'welter', lowShowcase, 80));

  // ---- 知らせ（1）：プロテスト protest・昇格とランキング promote・節目のまとめ milestone（T-212）----
  // シードは node で探した（バランスの値を動かしたら探し直す。tests/build/presets.test.js が落ちる）。
  // どの見本も、ファイター・適性のうち軽い階級・町ジムで advance（上）で進め、狙った局面に初めて着いたところで止める
  // （milestone:many だけは先輩を連れる）。知らせの中身は view.current（待ち行列の先頭のデータ）
  const toNotice = (seed, weightClass, phase, test, max) => ({
    seed: seed,
    mode: 'normal',
    steps: toGym(weightClass).concat([{ type: 'chooseGym', gym: 'town' }, { repeat: advance, until: (view) => view.phase === phase && test(view.current, view) === true, max: max }]),
    until: { phase: phase },
    expect: (view) => test(view.current, view),
  });

  // プロテストを受けて合格（アマの実績の免除ではない）。C級（4回戦）から始まる（シード21・バンタム級。高3秋のスピンの直後。T-722 でシード12から）
  const PROTEST_PASS = toNotice(21, 'bantam', 'proTest', (c) => (c.passed && !c.exempt && c.startClass === 'c') || '受けて合格ではありません', 20);
  define('protest', null, PROTEST_PASS);
  // 合格の札が出る途中（T-409。段 reveal。protest〔既定〕と同じ受けて合格）：札の前の溜め（札の言葉と項目の表はまだ伏せてある）
  define('protest', 'reveal', Object.assign({}, PROTEST_PASS, { draft: { fx: { stage: 'reveal' } } }));
  // アマの実績で免除。全国優勝で B級（6回戦）から始まる（シード7・ミニマム級）
  define('protest', 'exempt', toNotice(7, 'minimum', 'proTest', (c) => (c.passed && c.exempt && c.license === 'classB' && c.startClass === 'b') || '全国優勝の免除（B級から）ではありません', 20));
  // 不合格で、もう一度受けるかを聞かれている（1回目。シード13・ライト級）
  define('protest', 'fail', toNotice(13, 'light', 'proTest', (c) => (!c.passed && c.ask === true && c.attempts === 1) || '1回目の不合格で、聞かれているところではありません', 20));

  // 3回目の不合格（聞かれていない不合格。T-225。T-224 の E26）：ここで引退になる。操作は next だけで、その先は結果カード
  // （シード278・ボクサーファイター・バンタム級・根性ジム。もう一度受けるを2回続けて、3回目に落ちた高校の次の期。
  // 怪我・試合なし・序列の発表は重ならない。シードは T-224 の報告の候補から node で選んだ）
  const lastProTest = (view) =>
    (view.phase === 'proTest' && !view.current.passed && view.current.ask === false && view.current.attempts === view.current.maxAttempts) ||
    '3回目の不合格（聞かれていない不合格）ではありません';
  define('protest', 'last', {
    seed: 278,
    mode: 'normal',
    steps: [
      { type: 'createBoxer', style: 'boxerFighter' },
      { type: 'next' },
      { type: 'chooseWeightClass', weightClass: 'bantam' },
      { type: 'chooseSeniors', ids: [] },
      { type: 'chooseGym', gym: 'spirit' },
      { repeat: advance, until: (view) => lastProTest(view) === true || view.phase === 'result', max: 30 },
    ],
    until: { phase: 'proTest' },
    expect: lastProTest,
  });

  // 級の昇格（C級 → B級）。fight:promote-win と同じ期（シード20・ミドル級。20歳秋、3勝0敗 うち2KO。T-722 でシード2から：T-721 のあと、
  // シード2は全国ベスト8の免除で A級から始まり、C級を通らない）
  const PROMOTE_CLASS = toNotice(20, 'middle', 'promote', (c) => (c.kind === 'class' && c.from === 'c' && c.to === 'b') || 'C級からB級への昇格ではありません', 40);
  define('promote', null, PROMOTE_CLASS);
  // 昇格の札が上がる途中（T-409。段 rise。promote〔既定〕と同じ C級 → B級）
  define('promote', 'rise', Object.assign({}, PROMOTE_CLASS, { draft: { fx: { stage: 'rise' } } }));
  // 国内ランカー入り（10位から。fight:title-win と同じ選手〔シード2・ミドル級〕の20歳春）
  define('promote', 'ranked', toNotice(2, 'middle', 'promote', (c) => (c.kind === 'ranked' && c.rankPos === Dopa.config.career.ranking.entryPosition) || 'ランカー入りではありません', 60));
  // 国内王座への挑戦の声（同じ選手の22歳春、ランキング1位。次の期の国内王座戦は fight:title-win）
  define('promote', 'challenge', toNotice(2, 'middle', 'promote', (c) => (c.kind === 'challenge' && c.title === Dopa.config.career.titles[0].key) || '国内王座への挑戦の声ではありません', 80));

  // 節目のまとめで1件だけ：プロテスト合格のときの成長型の判明（克服・開眼・継承はない。同じ選手の19歳春、早熟）
  const milestoneCount = (c) => c.overcome.length + c.gained.length + c.inherited.length + (c.growthType ? 1 : 0);
  define('milestone', null, toNotice(2, 'middle', 'milestone', (c) =>
    (c.at === 'proTestPass' && !!c.growthType && milestoneCount(c) === 1) || 'プロテスト合格の成長型の判明だけではありません', 30));
  // 3件以上（いちばん多い見本）：先輩を3人連れた選手（seniors:three と同じ保存5人の、1・2・3人目）が出稽古ジムに入り、
  // プロテスト合格の節目で、克服・開眼・継承（2人から）・成長型の判明の5件がそろった（シード12749・ミドル級。20歳春。T-722 で
  // シード142・ライト級から：克服・開眼・継承がそろう節目はまれなので、そろわない節目は「次へ」で送る。4件だと幅430で縦の空きが上限を越える）
  const MILESTONE_MANY = {
    seed: 12749,
    mode: 'normal',
    saved: () => seniorRecords(5),
    steps: [
      { type: 'createBoxer', style: 'fighter' },
      { type: 'next' },
      { type: 'chooseWeightClass', weightClass: 'middle' },
      // 先輩の id は保存した選手（seniorRecords）の id。先輩選択のカードの並び（view.choices）から取る
      { repeat: (view) => ({ type: 'chooseSeniors', ids: [0, 1, 2].map((i) => view.choices[i].id) }), until: (view) => view.phase !== 'seniors', max: 1 },
      { type: 'chooseGym', gym: 'nomad' },
      {
        repeat: advance,
        until: (view) => view.phase === 'milestone' && view.current.overcome.length > 0 && view.current.gained.length > 0 && view.current.inherited.length > 0,
        max: 60,
      },
    ],
    until: { phase: 'milestone' },
    expect: (view) => {
      const c = view.current;
      if (view.seniors.length !== 3) return '先輩が ' + view.seniors.length + '人';
      if (!c.overcome.length || !c.gained.length || !c.inherited.length) return '克服・開眼・継承がそろっていません';
      if (milestoneCount(c) < 3) return '件数が ' + milestoneCount(c);
      return true;
    },
  };
  define('milestone', 'many', MILESTONE_MANY);
  // 継承の瞬間（T-408。段 inherit）：milestone:many と同じ節目。先輩2人から1つずつ受け継いだところに、
  // 先輩の名前と顔、受け継いだ特殊能力の重ねが出ている（書き付けの draft.fx で止めた見た目。K3）
  define('milestone', 'inherit', Object.assign({}, MILESTONE_MANY, { draft: { fx: { stage: 'inherit' } } }));

  // ---- 知らせ（2）：怪我の知らせ injury・移籍の話 transfer（T-213）----
  // シードは node で探した（バランスの値を動かしたら探し直す。tests/build/presets.test.js が落ちる）。
  // どの見本も、ファイター・先輩なし・町ジムで advance（上。移籍の話は断る）で進め、狙った状態に初めて着いたところで止める。

  // 重い怪我（mid）の知らせ。プロのランカーで、次の期は試合がない（シード30・ミドル級。24歳春、A級、ランキング10位。T-722 でシード10から）
  define('injury', null, toNotice(30, 'middle', 'injury', (c, view) =>
    (c.severity === 'mid' && view.career.classKey !== 'highschool' && view.career.ranked && !view.career.title && view.condition.noFight === 'injury') ||
    'プロのランカーの重い怪我（次の期は試合なし）ではありません', 40));

  // ドクターストップ（severe）。KO負けの試合のあとに出た（シード594・ミニマム級。22歳秋、A級。10回戦の8R に KO負け。T-722 でシード2127から）。
  // ドクターストップは局面 injury に入らずに引退する（局面は result）。画面は spin のイベント（injury の effect が retire）から
  // injury の画面を描く（進行では、試合の画面のあとに Dopa.ui.game.doctorStop を見て寄り道する）。止める条件は局面ではなくイベント
  const doctorStopOf = (events) => (events || []).filter((ev) => ev.type === 'injury' && ev.effect === 'retire')[0] || null;
  const stopShowcase = (view, events) => {
    const hurt = doctorStopOf(events);
    const result = fightResultOf(events);
    return view.phase === 'result' && view.ending === 'doctorStop' && !!hurt && hurt.at === 'fight' && !!result && result.result === 'koLoss';
  };
  const INJURY_STOP = {
    seed: 594,
    mode: 'normal',
    steps: toGym('minimum').concat([{ type: 'chooseGym', gym: 'town' }, { repeat: advance, until: (view, events) => view.phase === 'result' || stopShowcase(view, events), max: 60 }]),
    until: stopShowcase,
    expect: (view, events) => stopShowcase(view, events) || 'KO負けの試合のあとのドクターストップではありません',
  };
  define('injury', 'stop', INJURY_STOP);
  // ドクターストップの静かな演出の途中（T-409。段 doctorStop。injury:stop と同じ状態）：地が沈みきって、暗い地の上で
  // 「ドクターストップ」の札と引退・名鑑の2行が読める（書き付けの draft.fx で止めた見た目。K3）
  define('injury', 'stop-fade', Object.assign({}, INJURY_STOP, { draft: { fx: { stage: 'doctorStop' } } }));

  // 練習中の重い怪我（T-225。導入の文が試合のあとと違う）。ランキング10位で、下がれないので順位は動かない（view.current.rankDelta が0。
  // ランキングの行が出ない形。D-069 (2)）。次の期は試合がない（シード706・ライト級。23歳秋、A級。T-722 でシード233から。動いたあとの順位〔rankAfter〕がいまの順位の10位と同じ期を選んだ）
  define('injury', 'training', toNotice(706, 'light', 'injury', (c, view) =>
    (c.severity === 'mid' && c.at === 'training' && c.rankDelta === 0 && view.career.classKey !== 'highschool' && view.career.ranked && !view.career.title &&
      view.condition.noFight === 'injury') ||
    '練習中の重い怪我（10位で順位が動かない）ではありません', 40));

  // 移籍の話（M7 の T-729 で選び直した。いまのジムはどれも町ジム・ライト級）。見込みとおすすめ（Dopa.engine.forecast）は state から決まる。
  // 既定：プロ転向のとき、根性ジムから。おすすめは「移る」で、見込みの行が5つとも出る（シード112。19歳春）
  const toTransfer = (seed, at, gym) =>
    toNotice(seed, 'light', 'transfer', (c) => (c.at === at && c.gym === gym) || at + ' のときの ' + gym + ' からの移籍の話ではありません', 20);
  define('transfer', null, toTransfer(112, 'proDebut', 'spirit'));
  // A級への昇格のとき、根性ジムから（シード10。19歳秋）
  define('transfer', 'spirit', toTransfer(10, 'classA', 'spirit'));
  // おすすめが「残る」：A級への昇格のとき、科学ジムから（シード75）
  define('transfer', 'stay', toTransfer(75, 'classA', 'science'));
  // 序列のある金満ジムから：プロ転向のとき（シード292。19歳春。金満ジムの話は、エースの見込みが高い選手にだけ来る。D-200）
  define('transfer', 'rich', toTransfer(292, 'proDebut', 'rich'));

  // ---- 王座を獲ったあとの選択 titlechoice・引退勧告 advice（T-214）----
  // シードは node で探した（バランスの値を動かしたら探し直す。tests/build/presets.test.js が落ちる）。
  // どの見本も、ファイター・先輩なしで advance（上。王座を獲ったあとの選択は防衛と同じ道〔階級を変える → 変えない〕、
  // 引退勧告と移籍の話は断る）で進め、狙った局面に初めて着いたところで止める。
  // どの見本も、王座を持っている間に重い怪我をした期を通らない（T-227 で王者の重い怪我の順位の扱いが変わるため。
  // tests/build/presets.test.js が確かめる）
  const toStop = (seed, weightClass, gym, test, max, extra) =>
    Object.assign(
      {
        seed: seed,
        mode: 'normal',
        steps: toGym(weightClass).concat([{ type: 'chooseGym', gym: gym }, { repeat: advance, until: (view) => test(view) === true || view.phase === 'result', max: max }]),
        until: (view) => test(view) === true,
        expect: test,
      },
      extra || {}
    );
  const choiceKeys = (view) => view.choices.map((c) => c.key).join(',');
  // 国内王者で、勇退の条件も満たす（選択肢4つ。最多）。fight:title-win・defense と同じ選手（シード2・ミドル級・町ジム）の24歳春、
  // 通算の防衛3回
  const titleChoiceFour = (view) =>
    (view.phase === 'titleChoice' && view.career.title === Dopa.config.career.titles[0].key && choiceKeys(view) === 'defend,moveUp,changeClass,retire') ||
    '国内王者で選択肢が4つ（防衛・返上して上へ・階級を変える・勇退）ではありません';
  define('titlechoice', null, toStop(2, 'middle', 'town', titleChoiceFour, 200));
  // 勇退の条件を満たさない王者（選択肢3つ。勇退がない）。同じ選手が国内王座を獲った期（22歳秋、防衛0回）
  const titleChoiceThree = (view) =>
    (view.phase === 'titleChoice' && view.career.title === Dopa.config.career.titles[0].key && choiceKeys(view) === 'defend,moveUp,changeClass') ||
    '国内王者で選択肢が3つ（勇退がない）ではありません';
  define('titlechoice', 'three', toStop(2, 'middle', 'town', titleChoiceThree, 200));
  // titlechoice と同じ状態で、「勇退する」を1回押して構えたところ（構えは画面だけが持つので draft.armed）
  define('titlechoice', 'confirm', toStop(2, 'middle', 'town', titleChoiceFour, 200, { draft: { armed: 'retire' } }));

  // 引退勧告の見本は、トレーナーのせりふの言い方が分かれるように、ジムの種類を見本ごとに変えた（町・根性・金満・科学）
  const adviceOf = (test, why) => (view) => (view.phase === 'advice' && test(view.current)) || why;
  // 1回目の勧告（断った回数0、言い切らない）。シード4・ミドル級・町ジムの26歳秋（T-722 でシード26から）。理由は年齢と王座
  const adviceFirst = adviceOf((c) => !c.champion && c.refusals === 0 && !c.hopeless && !c.leavesIfRefused, '1回目の勧告（言い切らない）ではありません');
  define('advice', null, toStop(4, 'middle', 'town', adviceFirst, 200));
  // 2回断ったあとの勧告（次に断るとジムを離れて引退）。理由が2つ（いちばん文字が多い）で、言い切らない（シード77・バンタム級・根性ジム。27歳）
  const adviceLast = adviceOf(
    (c) => !c.champion && c.refusals === Dopa.config.career.advice.maxRefusals - 1 && c.leavesIfRefused && !c.hopeless && c.reasons.length >= 2,
    '2回断ったあとの勧告（理由2つ、言い切らない）ではありません'
  );
  define('advice', 'last', toStop(77, 'bantam', 'spirit', adviceLast, 200));
  // 見込みが2期続けて低い（「もう挑戦の声はかからない」と言い切る）1回目の勧告（シード30・ミドル級・金満ジム。26歳秋。T-722 でシード5から）
  const adviceHopeless = adviceOf((c) => !c.champion && c.hopeless && c.refusals === 0, '言い切る1回目の勧告ではありません');
  define('advice', 'hopeless', toStop(30, 'middle', 'rich', adviceHopeless, 200));
  // 30歳を過ぎた王者への勧告（受ければ勇退。断ってもジムを離れない）。国内王者で通算の防衛6回（シード25・ミドル級・科学ジム。30歳秋。T-608 でシード16から）。
  // T-505 でシード1から探し直した：T-501 の値の直しで、シード1は王座に届かないまま27歳でジムを離れるようになった
  const adviceChampion = adviceOf((c) => !!c.champion && !c.leavesIfRefused && !c.hopeless, '王者への勧告ではありません');
  define('advice', 'champion', toStop(25, 'middle', 'science', adviceChampion, 200));

  // ---- 勇退 honor・結果カード result（T-215）----
  // シードは node で探した（バランスの値を動かしたら探し直す。tests/build/presets.test.js が落ちる）。
  // どれも引退して局面 result に着いたところ（結果カードの中身は view.result）。見本は本物の保存をしない（live でないので進行も保存しない。T-302）。
  // 引退の操作を最後にかけた見本は、その操作のイベント（retired）を持つ（honor は勇退の retired を見て出す）
  const retiredOf = (events) => (events || []).filter((ev) => ev.type === 'retired')[0] || null;
  const endedAs = (ending, test, why) => (view, events) => {
    if (view.phase !== 'result' || !view.result) return '局面が ' + view.phase + '（狙いは result）';
    if (view.result.ending !== ending) return '引退の形が ' + view.result.ending + '（狙いは ' + ending + '）';
    const r = test ? test(view.result, view, events) : true;
    return r === true ? true : r || why;
  };
  // 狙った局面に着くまで advance で進め（toStop と同じ道）、最後に引退の操作を1つかける
  const toEnd = (seed, weightClass, gym, test, max, last, until) => ({
    seed: seed,
    mode: 'normal',
    steps: toGym(weightClass).concat([{ type: 'chooseGym', gym: gym }, { repeat: advance, until: (view) => test(view) === true || view.phase === 'result', max: max }, last]),
    until: until,
    expect: until,
  });
  const champion = (key) => Dopa.config.career.titles.some((t) => t.key === key);

  // 勇退：titlechoice と同じ選手（シード2・ミドル級・町ジム。24歳春の国内王者、通算の防衛3回）が「勇退する」を選んだ
  const honorShowcase = endedAs('honorable', (r, view, events) => {
    const ev = retiredOf(events);
    if (!ev || ev.ending !== 'honorable') return '最後の操作のイベントに勇退の retired がありません';
    if (!champion(r.bestTitle) || !(r.defenses > 0) || !r.saved) return '王座経験者で防衛があり、名鑑に残る勇退ではありません';
    return true;
  });
  define('honor', null, toEnd(2, 'middle', 'town', titleChoiceFour, 200, { type: 'titleAction', choice: 'retire' }, honorShowcase));
  // 勇退の花道の途中（T-409。段 honor。honor〔既定〕と同じ勇退）：花道の光と花びら、花道の文と引退の形が出て、通算の記録が
  // 前の半分まで出たところ（残りは場所を取ったまま伏せてある。書き付けの draft.fx で止めた見た目。K3）
  define('honor', 'walk', Object.assign(toEnd(2, 'middle', 'town', titleChoiceFour, 200, { type: 'titleAction', choice: 'retire' }, honorShowcase), { draft: { fx: { stage: 'honor' } } }));
  // 結果カードの既定：honor と同じ状態（王座経験者が勇退した。称号は勇退・国内王者など。二つ名あり）
  const resultDefault = toEnd(2, 'middle', 'town', titleChoiceFour, 200, { type: 'titleAction', choice: 'retire' }, honorShowcase);
  define('result', null, resultDefault);
  // 王座に届かず、引退勧告を受けた（advice:hopeless と同じ選手。シード30・ミドル級・金満ジム。26歳秋、最高位は国内ランカー、防衛0回）
  define(
    'result',
    'plain',
    toEnd(30, 'middle', 'rich', adviceHopeless, 200, { type: 'answer', yes: true }, endedAs('advised', (r) =>
      (!champion(r.bestTitle) && r.defenses === 0 && r.saved && !r.fights.some((f) => f.titleAtStake)) || '王座に届かない（王座戦も防衛もない）勧告の引退ではありません'))
  );
  // ドクターストップ（injury:stop と同じ状態。シード594・ミニマム級・町ジム。22歳秋、KO負けの試合のあと）。称号「無念」、名鑑に残らない
  define('result', 'stop', {
    seed: 594,
    mode: 'normal',
    steps: toGym('minimum').concat([{ type: 'chooseGym', gym: 'town' }, { repeat: advance, until: (view, events) => view.phase === 'result' || stopShowcase(view, events), max: 60 }]),
    until: stopShowcase,
    expect: endedAs('doctorStop', (r) => (!r.saved && r.titles.some((t) => t.key === 'regret')) || '名鑑に残らず、称号「無念」のあるドクターストップではありません'),
  });
  // プロテストに通らなかった（protest:last と同じ選手。シード278・ボクサーファイター・バンタム級・根性ジム。3回目の不合格の「次へ」）。
  // プロの戦績がない（アマの大会だけ）
  define('result', 'protest', {
    seed: 278,
    mode: 'normal',
    steps: [
      { type: 'createBoxer', style: 'boxerFighter' },
      { type: 'next' },
      { type: 'chooseWeightClass', weightClass: 'bantam' },
      { type: 'chooseSeniors', ids: [] },
      { type: 'chooseGym', gym: 'spirit' },
      { repeat: advance, until: (view) => lastProTest(view) === true || view.phase === 'result', max: 30 },
      { type: 'next' },
    ],
    until: { phase: 'result' },
    expect: endedAs('proTestFailed', (r) => (r.record.fights === 0 && r.saved && r.rankHistory.every((h) => !h.pos)) || 'プロの戦績のない、名鑑に残る不合格の引退ではありません'),
  });
  // いちばん文字が多い結果カード：8文字の名前、二つ名、称号3つ、特殊能力3つ以上、移籍の履歴、接待（M6 の前の超接待）で作った天才型（作成モードと天才型の印）。
  // シード266・ボクサーファイター・ミドル級・町ジムの接待（veryEasy）。移籍の話は受け、王座を獲ったら勇退できるときに勇退する（できなければ防衛）。
  // 引退勧告とプロテストの再受験は受け、階級の変更は「変えない」
  function honorPolicy(view, actions) {
    const pick = (test) => {
      for (const a of actions) if (test(a)) return a;
      return null;
    };
    return (
      pick((a) => a.type === 'spin') ||
      pick((a) => a.type === 'next') ||
      pick((a) => a.type === 'titleAction' && a.choice === 'retire') ||
      pick((a) => a.type === 'titleAction' && a.choice === 'defend') ||
      pick((a) => a.type === 'cancel') ||
      pick((a) => a.type === 'answer' && a.yes === true)
    );
  }
  define('result', 'long', {
    seed: 266,
    mode: 'veryEasy',
    longName: true,
    steps: [
      { type: 'createBoxer', style: 'boxerFighter' },
      { type: 'next' },
      { type: 'chooseWeightClass', weightClass: 'middle' },
      { type: 'chooseSeniors', ids: [] },
      { type: 'chooseGym', gym: 'town' },
      { repeat: honorPolicy, until: (view) => view.phase === 'result', max: 200 },
    ],
    until: { phase: 'result' },
    expect: endedAs('honorable', (r) => {
      if (Array.from(r.name).length !== Dopa.config.create.nameMaxLength) return '名前が8文字ではありません（' + r.name + '）';
      if (!r.nickname) return '二つ名がありません';
      if (r.titles.length !== Dopa.config.result.maxTitles) return '称号が ' + r.titles.length + 'つ';
      if (r.perks.length < 3) return '特殊能力が ' + r.perks.length + 'つ';
      if (!(r.gymHistory.length > 1 || r.classHistory.length > 1)) return '移籍・階級の変更の履歴がありません';
      if (!r.genius || r.mode !== 'veryEasy') return '接待の天才型ではありません';
      return true;
    }),
  });

  // 必殺技を3つ持った選手（T-613）：シード105・ファイター・ミニマム級・町ジムの通常（T-722 でシード333から）。勇退できるときに勇退（retirePolicy の retire）。
  // 攻撃・守り・メンタルが1つずつで、「超」の付く技（超フルスイング）がある
  define('result', 'skills', {
    seed: 105,
    mode: 'normal',
    steps: toGym('minimum').concat([{ type: 'chooseGym', gym: 'town' }, { repeat: retirePolicy('retire'), until: (view) => view.phase === 'result', max: 400 }]),
    until: { phase: 'result' },
    expect: endedAs('honorable', (r) => {
      const lines = r.skills.map((k) => k.line).sort().join(',');
      if (lines !== 'attack,guard,mental') return '必殺技の系統が ' + lines + '（狙いは3つ）';
      if (!r.skills.some((k) => /Plus$/.test(k.key))) return '「超」の付く技がありません';
      return true;
    }),
  });

  // 保存できなかった結果カード（T-302。D-085 (3)）：result の既定と同じ選手（名鑑に残る形）で、data.saveStatus が 'failed'
  // （保存が使えない・書けなかった）。終わり方の行は「名鑑に残る」のまま、その下に名鑑に残らないわけの1行が出る
  define('result', 'not-saved', Object.assign({}, resultDefault, { saveStatus: 'failed' }));

  // ---- 選手名鑑 book（T-216）----
  // エンジンの局面のない画面（タイトルから開く）。画面の状態はエンジンの state ではなく、保存した選手の記録の配列
  // （Dopa.save.toRecord の形と、UI が足す createdAt）。記録は上の seniorRecords（本物のエンジンを引退まで回して作ったもの。
  // 手で書かない。作成日時は決まった日時）なので、上の define の表（エンジンの操作の並び）には入れず、ここで作る。
  //   book        : 保存0人（?screen=book の既定。タイトルからは保存を読んだ data で開く。T-302）
  //   book:some   : 5人（seniorRecords(5)。先輩選択の seniors:three と同じ5人。王座経験者3人〔環太平洋1・国内2。うち勇退2。T-522 で1人目が勧告から勇退に〕と王座なし2人）
  //   book:full   : 20人（上限 config.storage.maxBoxers。8文字の名前の選手を含む）
  //   book:no-storage : 保存が使えない（T-302。D-085 (3)）。0人で、data.unavailable が真（保存が使えないことの1行が出る）。
  //                 タイトルから開いて localStorage が使えなかったときと同じ形 { records: [], stored: false, unavailable: true }
  //   book:delete : book:some の5人で、1人の「削除」を1回押して構えたところ（draft.armed は構えた選手の id）。
  //                 構えるのは、名鑑の既定の並び（評価）で先頭に来る選手（BOOK_ARMED 番目。評価 S の3人のうち作成日がいちばん新しい）。
  //                 先頭に来ることは、名鑑の画面の自己テストが確かめる
  //   book:delete-failed : 削除の失敗（T-415。D-100 (5)）。book:some の5人から、book:delete で構えた選手（既定の並びの先頭。BOOK_ARMED 番目）を
  //                 消した4人で、draft.deleteFailed が真（保存から消せなかったことの1行が出る。config.storage.deleteFailedLabel）。
  //                 保存を読んで開いた名鑑で「削除」の2回目の Dopa.ui.storage.remove(id) が false だったあとと同じ見た目
  // data の形：{ records: [記録], draft: { armed, deleteFailed } | なし, stored, unavailable }（stored・unavailable は T-302。docs/api.md 8節
  // 「名鑑の開き方」。見本と既定の状態は stored を持たないので、「削除」は画面の中だけで消える）。tests/build/book.test.js が node で確かめる
  //   book:legacy : 古い記録がまざった名鑑（T-613。M6-1・M6-10）。seniorRecords(4) の2人目を前の接待（mode 'easy'。「旧接待」）の
  //                 必殺技のない記録（skills の鍵がない。M6 の前の保存の形）に、4人目も skills の鍵のない記録にし、5人目に接待（veryEasy）の
  //                 本物の選手（LEGACY_VERY_EASY）を足した5人
  const BOOK_PRESETS = ['some', 'full', 'delete', 'no-storage', 'delete-failed', 'legacy'];
  const BOOK_ARMED = 4;
  // book:legacy の接待の選手：シード301・ボクサー・ライト級・町ジム。勇退（国内王者・天才型・必殺技2つ）
  const LEGACY_VERY_EASY = { seed: 301, style: 'boxer', policy: 'retire', mode: 'veryEasy' };

  function bookData(preset) {
    const max = Dopa.config.storage.maxBoxers;
    if (!preset) return { records: [] };
    if (preset === 'some') return { records: seniorRecords(5) };
    if (preset === 'full') return { records: seniorRecords(max) };
    if (preset === 'delete') {
      const records = seniorRecords(5);
      return { records: records, draft: { armed: records[BOOK_ARMED].id } };
    }
    if (preset === 'no-storage') return { records: [], stored: false, unavailable: true };
    if (preset === 'delete-failed') {
      const records = seniorRecords(5);
      const gone = records[BOOK_ARMED].id;
      return { records: records.filter((r) => r.id !== gone), draft: { deleteFailed: true } };
    }
    if (preset === 'legacy') {
      const records = seniorRecords(4);
      records[1].mode = 'easy';
      delete records[1].skills;
      delete records[3].skills;
      records.push(retireRecord(LEGACY_VERY_EASY, 4));
      return { records: records };
    }
    throw new Error('名鑑の見本がありません: ' + preset);
  }

  ui.presets.bookData = bookData;
  ui.presets.BOOK_PRESETS = BOOK_PRESETS;
})(typeof globalThis !== 'undefined' ? globalThis : this);
