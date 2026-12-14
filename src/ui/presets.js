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
//   関数 (view, actions, state)    その時点の view を見て操作を返す。返った操作を1回 apply する（T-207。適性階級を選ぶときなど）
//   { type: 'createBoxer', style } 名前を省くと、おまかせの名前 Dopa.engine.suggestName(state, 0) を入れる
//                                  （?name=long のときは LONG_NAME。名前が空でないので、名前のための乱数は引かない。api.md 3節）
//   { repeat: 操作, times: N }      同じ操作を N 回
//   { repeat: 操作か関数, until(view, state, events), max: N }  until が true になるまで繰り返す（N 回で届かなければ例外）。
//                                  events は最後の操作が返したイベント（T-208。スピンの直後で止める見本が読む）。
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
//   ui.presets.lastLoadMs                 最後の load で見本を作るのにかかった時間（ms）
//   ui.presets.savedBoxers(n)             保存した選手の見本 n 人（T-206。下の「保存した選手の見本」）。T-216・T-220 も使い回す
//   ui.presets.savefullFresh()            保存がいっぱいの画面の、新しく引退した1人（T-220。名鑑のあとの最初の王座経験者）
//
// 見本の行に足せるもの（T-206）
//   saved: () => [...]          先輩に選べる選手を返す関数でもよい（一覧を作るときに200人を作らないため。run のときに呼ぶ）
//   picks: (view) => [id, ...]  先輩選択の画面で、もう選んである先輩（エンジンの外の、画面だけの状態。seniors:three）。
//                               run の戻り値の picks、load で進行の game.seniorPicks に入る
//
//   detail: true                練習の画面で、「伸び×」の内訳を開いた見た目（画面だけの状態。practice:detail。T-210）。
//                               run の戻り値の detail、load で進行の game.practiceDetail に入る
//
//   armed: 'rich'               ジム選択の画面で、1回押して確かめの見た目になっているジム（画面だけの状態。gym:confirm。T-207）。
//                               run の戻り値の armed、load で進行の game.gymArmed に入る。
//                               王座を獲ったあとの選択の画面（T-214。titlechoice:confirm）では、1回押した選択肢の key（'retire'）で、
//                               load で進行の game.titleArmed に入る
//
//   armed: (view, state, saved) => id   関数でもよい（T-216。選手名鑑で「削除」を1回押したカードの id。book:delete）。
//                               load で進行の game.bookArmed に入る
//   book: { count, check }      選手名鑑の見本（T-216）。名鑑の中身（saved）が count() 人で、check(saved) が true か（check が見る）。
//                               名鑑はエンジンの局面を使わないので、局面 mode のまま止める
//
//   savefull: { view, skip }    保存がいっぱいの見本（T-220）。名鑑の中身（saved）は上限の人数で、新しく引退した1人（fresh）は
//                               保存した選手の見本の、名鑑のあとの最初の王座経験者（名鑑と名前が違う。本物のエンジンで作る）。view は
//                               'entry'（入口）か 'list'（一覧）、skip は「保存しないで終える」を1回押した見た目。armed（上の関数の形）で
//                               1回押したカードの id。load で進行の game.savefull（{ record, view, armed, skip }）に入る。
//                               book と同じく、名鑑の人数と形は book: { count, check } で見る。局面 mode のまま止める
//
//   stored: 'failed'            結果カードの、引退の保存の答え（T-306。result:store-failed）。load で進行の game.stored
//                               （{ state, outcome }。src/ui/game.js の storeResult）に入る。状態だけで、localStorage には触らない
//
//   longName: true              名前をいつも LONG_NAME にする（?name=long がなくても。result:long。T-215）。
//                               名前が空でなければ名前のための乱数は引かないので、シードの進み方は変わらない（docs/api.md 3節）
//
// 保存した選手の見本（T-206。docs/backlog.md T-206 の完了条件1・8。D-072）
//   本物のエンジンを決まったシード（1, 2, 3, …）で引退まで回し、Dopa.save.toRecord で作る（手で書かない）。
//   作成日（createdAt。ISO 形式の24文字。エンジンは時刻に触らないので UI が足す。M3 の T-306 で結果カードが足すのと同じ形）は決まった日付で、
//   作った順に1時間ずつ新しくする。ドクターストップ（保存しない引退）と、id が前の選手と同じものは飛ばす。
//   200人を回すのは重い（node で約0.5秒）ので、ページの中で一度だけ作り、作った分を取っておいて使い回す
//   （n 人を求められたら、足りない分だけ回す。seniors:three の5人なら5人分だけ）。本番の1枚には記録を埋め込まない。
//   速くするため、3人に2人はプロになって自分でやめられるようになった期にやめ（短いキャリア）、3人に1人は勧告を受けるまで
//   続ける（王座を獲る選手が出る）。モード・スタイル・階級・ジムはシードで回す。8文字の名前（LONG_NAME）の選手を1人入れる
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

  // ---- 保存した選手の見本（T-206） ----

  // 作成日のもと（決まった日付）と、1人ごとにずらす幅（ミリ秒）
  const POOL_CREATED_FROM = Date.UTC(2026, 10, 1, 9, 0, 0);
  const POOL_CREATED_STEP = 60 * 60 * 1000;
  // モードの並び（シードで回す。通常を多めにする）
  const POOL_MODES = ['normal', 'normal', 'easy', 'normal', 'veryEasy'];
  // 3人に1人（シードがこの数で割り切れる選手）は勧告を受けるまで続ける。ほかはやめられるようになった期にやめる
  const POOL_FULL_EVERY = 3;
  // 8文字の名前にする選手のシード（勧告まで続ける選手で、seniors:full の最初の並び〔ボーナスの高い順〕の上のほうに来るもの）
  const POOL_LONG_NAME_SEED = 204;
  // 回すシードの上限（ドクターストップと id の重なりを飛ばしても届くはずの数。届かなければ例外）
  const POOL_SEED_LIMIT = 1000;
  // 1人のキャリアの操作の上限（終わらないときは例外）
  const POOL_STEP_LIMIT = 3000;

  const pool = { records: [], ids: {}, seed: 0 };

  function pick(list, seed) {
    return list[seed % list.length];
  }

  // シード1つで、選手を作って引退まで回し、引退したときの state を返す
  function retire(seed) {
    const E = engine();
    const styles = (Dopa.config.styles || []).map((s) => s.key);
    const mode = pick(POOL_MODES, seed);
    const full = seed % POOL_FULL_EVERY === 0;
    let state = E.create({ seed, mode });
    for (let i = 0; state.phase !== 'result'; i += 1) {
      if (i >= POOL_STEP_LIMIT) throw new Error('保存した選手の見本：シード ' + seed + ' が引退まで届かない（局面 ' + state.phase + '）');
      const actions = E.actions(state);
      let a;
      switch (state.phase) {
        case 'mode':
          a = { type: 'chooseMode', mode };
          break;
        case 'create':
          a = { type: 'createBoxer', name: seed === POOL_LONG_NAME_SEED ? LONG_NAME : E.suggestName(state, 0), style: pick(styles, seed) };
          break;
        case 'weightClass':
          a = { type: 'chooseWeightClass', weightClass: pick(E.view(state).choices.filter((c) => c.fit), seed).key };
          break;
        case 'seniors':
          a = { type: 'chooseSeniors', ids: [] };
          break;
        case 'gym':
          a = { type: 'chooseGym', gym: pick(E.view(state).choices, seed).key };
          break;
        case 'term':
          a = !full && hasAction(actions, { type: 'quit' }) ? { type: 'quit' } : { type: 'spin' };
          break;
        case 'advice':
          a = { type: 'answer', yes: true };
          break;
        default:
          a = advance()(E.view(state), actions, state);
      }
      const out = E.apply(state, a);
      const rejected = (out.events || []).filter((e) => e && e.type === 'rejected')[0];
      if (rejected) throw new Error('保存した選手の見本：シード ' + seed + ' の ' + a.type + ' がはじかれた: ' + rejected.reason);
      state = out.state;
    }
    return state;
  }

  // 保存した選手の見本 n 人（作った順。作成日の古い順）。作った分は取っておき、足りない分だけ回す
  function savedBoxers(count) {
    const want = Math.max(0, Math.floor(count) || 0);
    while (pool.records.length < want) {
      if (pool.seed >= POOL_SEED_LIMIT) throw new Error('保存した選手の見本：シード ' + POOL_SEED_LIMIT + ' 個で ' + want + '人に届かない');
      pool.seed += 1;
      const record = Dopa.save.toRecord(retire(pool.seed));
      if (!record || pool.ids[record.id]) continue;
      record.createdAt = new Date(POOL_CREATED_FROM + pool.records.length * POOL_CREATED_STEP).toISOString();
      pool.ids[record.id] = true;
      pool.records.push(record);
    }
    return pool.records.slice(0, want);
  }

  // 先輩選択の手前まで（階級はライト級。seed 1・通常・ファイターの適性階級）
  const TO_SENIORS = TO_WEIGHT.concat([{ type: 'chooseWeightClass', weightClass: 'light' }]);

  // ジム選択の手前まで（T-207）。階級は適性階級のうち軽いほう（view.choices の順で最初の適性）、先輩なし
  const fitClass = (view) => ({ type: 'chooseWeightClass', weightClass: (view.choices || []).filter((c) => c.fit)[0].key });
  const TO_GYM = TO_WEIGHT.concat([fitClass, { type: 'chooseSeniors', ids: [] }]);

  // 局面 gym の候補のジムの種類の並び（view.choices の順）
  function gymKeys(view) {
    return (view.choices || []).map((c) => c.key);
  }

  // 序列の発表まで（T-207）。シードと入るジムを決めて、立場を確かめる
  function rankRecipe(preset, seed, gym, rank) {
    return {
      screen: 'gymrank',
      preset,
      seed,
      mode: 'normal',
      steps: TO_GYM.concat([{ type: 'chooseGym', gym }]),
      stop: { phase: 'rankAnnounce' },
      expect: (view) => {
        if (!view.gym || view.gym.key !== gym) return 'ジムが ' + gym + ' でない';
        if (!view.current || view.current.rank !== rank) return '立場が ' + rank + ' でない: ' + (view.current && view.current.rank);
        return true;
      },
    };
  }

  // ボーナスの高い順（同じなら view.choices の後ろのほうが先。画面の最初の並びと同じ考え方）の id
  function byBonus(view) {
    return (view.choices || [])
      .map((c, i) => ({ c, i }))
      .sort((a, b) => b.c.bonus - a.c.bonus || b.i - a.i)
      .map((x) => x.c.id);
  }

  // 練習の見本（T-208）：プロの選手のスピンの直後で、7本とも計測が出ていて、大以上の役を1本以上含み、ドパゾーンの外
  function stoppedPro(view, events) {
    const reels = (events || []).filter((e) => e && e.type === 'reelStopped');
    const tiers = ((Dopa.config.reel || {}).tiers || []).map((t) => t.key);
    const big = tiers.indexOf((Dopa.config.reel || {}).bigTierFrom);
    if (view.phase !== 'term' || view.career.classKey === 'highschool' || view.zone.active) return false;
    if (reels.length !== (Dopa.config.abilityKeys || []).length) return false;
    if (!reels.every((r) => r.metric && r.metric.text)) return false;
    return big >= 0 && reels.some((r) => tiers.indexOf(r.tier) >= big);
  }

  // 最後の操作のイベントに、止まったリールがあるか（スピンの直後か）
  function hasStopped(events) {
    return (events || []).some((e) => e && e.type === 'reelStopped');
  }

  // practice:undefeated の「5戦以上」（見本の表の言い方。ゲームの数値ではない）
  const UNDEFEATED_FIGHTS = 5;

  // 練習の見本（T-209）：町ジム、advance() でキャリアを進め、局面 term で until が true になった最初の期で止める。
  // opts（T-210）：gym（入るジム。省けば町ジム）、mode（省けば通常）、seniors（先輩の人数。保存した選手の見本からボーナスの
  // 高い順に選ぶ。省けば先輩なし）、detail（「伸び×」の内訳を開いた見た目にする。画面だけの状態。進行の game.practiceDetail に入る）
  function termRecipe(preset, seed, until, opts) {
    const o = opts || {};
    const seniors = o.seniors || 0;
    const toGym = seniors
      ? TO_WEIGHT.concat([fitClass, (view) => ({ type: 'chooseSeniors', ids: byBonus(view).slice(0, seniors) })])
      : TO_GYM;
    const recipe = {
      screen: 'practice',
      preset,
      seed,
      mode: o.mode || 'normal',
      steps: toGym.concat([{ type: 'chooseGym', gym: o.gym || 'town' }, { repeat: advance(), until: (view, state, events) => view.phase === 'term' && until(view, state, events), max: 200 }]),
      stop: { phase: 'term' },
      expect: (view, events, state) => until(view, state, events) || '狙った状態でない',
    };
    if (seniors) recipe.saved = () => savedBoxers(seniors);
    if (o.detail) recipe.detail = true;
    return recipe;
  }

  // 最後の操作のイベントのうち、type が同じ最初のもの
  function eventOf(events, type) {
    return (events || []).filter((e) => e && e.type === type)[0] || null;
  }

  function stoppedReels(events) {
    return (events || []).filter((e) => e && e.type === 'reelStopped');
  }

  // 伸びの倍率の内訳（growthDetail の parts）のうち、1.0 でないものの名前（total を除く）
  function partsOff(events) {
    const d = eventOf(events, 'growthDetail');
    if (!d || !d.parts) return [];
    return Object.keys(d.parts).filter((k) => k !== 'total' && d.parts[k] !== 1);
  }

  // practice:detail の「内訳の行がいちばん多い」の数（見本の言い方。ゲームの数値ではない）
  const DETAIL_ROWS = 7;

  // 試合の見本（T-211）：町ジム、advance() でキャリアを進め、スピンが返したイベントが until に当てはまった最初の期で止める。
  // 画面はスピンのあとの state と、そのスピンのイベント（game.events）で描く。phase はスピンのあとの局面
  // （ふつうの試合は term、王座を獲った期は titleChoice など）
  function fightRecipe(preset, seed, phase, until) {
    return {
      screen: 'fight',
      preset,
      seed,
      mode: 'normal',
      steps: TO_GYM.concat([{ type: 'chooseGym', gym: 'town' }, { repeat: advance(), until: (view, state, events) => view.phase === phase && until(view, events), max: 200 }]),
      stop: { phase },
      expect: (view, events) => until(view, events) || '狙った状態でない',
    };
  }

  // 試合のイベント（fightStarted・fightResult・ラウンドの数）
  function fightOf(events) {
    const started = eventOf(events, 'fightStarted');
    const result = eventOf(events, 'fightResult');
    if (!started || !result) return null;
    return { started, result, rounds: (events || []).filter((e) => e && e.type === 'fightRound').length };
  }

  // fight:defense の「行がいちばん多い」（12R の試合。見本の言い方。ゲームの数値ではない）
  const DEFENSE_ROUNDS = 12;

  // 知らせの見本（T-212）：ジム gym に入り、advance() でキャリアを進め、局面 phase で until(view.current, view) が true に
  // なった最初のところで止める。opts.seniors は先輩の人数（保存した選手の見本からボーナスの高い順に選ぶ。termRecipe と同じ）
  function noticeRecipe(screen, preset, seed, gym, phase, until, opts) {
    const o = opts || {};
    const seniors = o.seniors || 0;
    const toGym = seniors
      ? TO_WEIGHT.concat([fitClass, (view) => ({ type: 'chooseSeniors', ids: byBonus(view).slice(0, seniors) })])
      : TO_GYM;
    const hit = (view) => view.phase === phase && !!view.current && until(view.current, view);
    const recipe = {
      screen,
      preset,
      seed,
      mode: 'normal',
      steps: toGym.concat([{ type: 'chooseGym', gym }, { repeat: advance(), until: (view) => hit(view), max: o.max || 200 }]),
      stop: { phase },
      expect: (view) => hit(view) || '狙った状態でない',
    };
    if (seniors) recipe.saved = () => savedBoxers(seniors);
    return recipe;
  }

  // ---- 選手名鑑の見本（T-216） ----
  // book:some・book:delete の人数（見本の表の「5人」。ゲームの数値ではない）
  const BOOK_SOME = 5;

  // 作成日のいちばん新しい選手の id（名鑑の最初の並びの先頭）
  function newest(list) {
    return (list || []).reduce((a, r) => (!a || String(r.createdAt) > String(a.createdAt) ? r : a), null).id;
  }

  // 名鑑の見本の行。count は人数（数か、数を返す関数）、check(list) は名鑑の中身が狙った形か
  function bookRecipe(preset, count, check) {
    const n = () => (typeof count === 'function' ? count() : count);
    return {
      screen: 'book',
      preset,
      seed: 1,
      saved: () => savedBoxers(n()),
      steps: [],
      stop: { phase: 'mode' },
      expect: (view) => view.phase === 'mode' || '局面が mode でない',
      book: { count: n, check: check || null },
    };
  }

  // ---- 保存がいっぱいの見本（T-220） ----
  // 名鑑は上限の人数（Dopa.config.storage.maxBoxers）。新しく引退した1人は savefullFresh（下。作成日は名鑑のどの選手よりも新しい）。
  // opts.view は 'entry' か 'list'、
  // opts.skip は「保存しないで終える」を1回押した見た目、opts.armed は1回押したカードの id を返す関数
  function savefullRecipe(preset, opts) {
    const o = opts || {};
    const max = () => Dopa.config.storage.maxBoxers;
    const recipe = {
      screen: 'savefull',
      preset,
      seed: 1,
      saved: () => savedBoxers(max()),
      steps: [],
      stop: { phase: 'mode' },
      expect: (view) => view.phase === 'mode' || '局面が mode でない',
      book: {
        count: max,
        check: (list) => {
          const titles = (Dopa.config.career.titles || []).map((t) => t.key);
          if (!Dopa.save.isFull(list)) return '名鑑が上限でない';
          if (!list.some((r) => r.name === LONG_NAME)) return '8文字の名前の選手がいない';
          if (!list.some((r) => titles.indexOf(r.bestTitle) >= 0)) return '王座経験者がいない';
          if (!list.some((r) => titles.indexOf(r.bestTitle) < 0)) return '王座なしの選手がいない';
          const fresh = savefullFresh();
          if (!Dopa.save.isValid(fresh)) return '新しい選手の記録の形が正しくない';
          if (!Dopa.save.replace(list, fresh, list[0].id).ok) return '新しい選手と入れ替えられない';
          return true;
        },
      },
      savefull: { view: o.view || 'entry', skip: !!o.skip },
    };
    if (o.armed) recipe.armed = o.armed;
    return recipe;
  }

  // 保存がいっぱいの画面の、新しく引退した1人：名鑑（上限の人数）の次から順に見て、名鑑のだれとも名前が違う、最初の王座経験者
  // （入れ替えに迷う選手。名前が名鑑と同じだと「〇〇が入ります」が紛らわしい）。保存した選手の見本を、見つかるまで足して作る
  function savefullFresh() {
    const max = Dopa.config.storage.maxBoxers;
    const titles = (Dopa.config.career.titles || []).map((t) => t.key);
    const names = {};
    savedBoxers(max).forEach((r) => {
      names[r.name] = true;
    });
    for (let i = max; ; i += 1) {
      const r = savedBoxers(i + 1)[i];
      if (!names[r.name] && titles.indexOf(r.bestTitle) >= 0) return r;
    }
  }

  // 局面 titleChoice の選択肢の並び（T-214）
  function tcKeys(view) {
    return (view.choices || []).map((c) => c.key).join(',');
  }

  // 試合のあとの重傷で、ドクターストップになったスピンのイベントか（T-213。injury:stop）
  function isStop(events) {
    const injury = (events || []).filter((e) => e && e.type === 'injury' && e.effect === 'retire')[0];
    const retired = eventOf(events, 'retired');
    return !!injury && injury.at === 'fight' && !!eventOf(events, 'fightResult') && !!retired && retired.ending === 'doctorStop';
  }

  // 引退まで進める見本（T-215。勇退と結果カード）：ジム gym に入り、操作を選ぶ関数 pick（省けば advance()）でキャリアを進め、
  // 局面 result に届いたところで止める。until(view.result, view, events) が狙った状態か。opts.mode はモード（省けば通常）
  function endRecipe(screen, preset, seed, gym, pick, until, opts) {
    const o = opts || {};
    const step = pick || advance();
    return {
      screen,
      preset,
      seed,
      mode: o.mode || 'normal',
      steps: TO_GYM.concat([{ type: 'chooseGym', gym }, { repeat: step, until: (view) => view.phase === 'result', max: o.max || 400 }]),
      stop: { phase: 'result' },
      expect: (view, events) => (!!view.result && until(view.result, view, events)) || '狙った状態でない',
    };
  }

  // 勇退：王座を獲ったあとの選択で「勇退する」が出たら選ぶ（ほかは advance() と同じ）
  const retireWhenAble = advance({ titleChoice: 'retire' });

  // 移籍の話を受ける（ほかは advance() と同じ）
  function acceptTransfer(view, actions, state) {
    return view.phase === 'transfer' ? { type: 'answer', yes: true } : advance()(view, actions, state);
  }

  // 引退勧告を受ける（ほかは advance() と同じ）
  function acceptAdvice(view, actions, state) {
    return view.phase === 'advice' ? { type: 'answer', yes: true } : advance()(view, actions, state);
  }

  // 王座の言い方の key（config.career.titles）
  function titleKeys() {
    return ((Dopa.config.career || {}).titles || []).map((t) => t.key);
  }

  // 最後の操作のイベントの retired の ending
  function retiredEnding(events) {
    const r = eventOf(events, 'retired');
    return r ? r.ending : null;
  }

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
    // ---- 先輩選択（T-206） ----
    {
      // 保存した選手が0人（先輩がまだいない）
      screen: 'seniors',
      preset: null,
      seed: 1,
      mode: 'normal',
      steps: TO_SENIORS,
      stop: { phase: 'seniors' },
      expect: (view) => ((view.choices || []).length === 0 && view.seniorBonus === 0) || '先輩の候補がいる',
    },
    {
      // 保存5人のうち3人を選んだ（ボーナスの高い順で1・2・4番目）
      screen: 'seniors',
      preset: 'three',
      seed: 1,
      mode: 'normal',
      saved: () => savedBoxers(5),
      steps: TO_SENIORS,
      stop: { phase: 'seniors' },
      picks: (view) => {
        const ids = byBonus(view);
        return [ids[0], ids[1], ids[3]];
      },
      expect: (view) => ((view.choices || []).length === 5 && view.boxer.weightClass === 'light') || '先輩の候補が5人でない',
    },
    {
      // 保存が上限の200人（Dopa.config.storage.maxBoxers）。選んでいない。8文字の名前、王座経験者、王座なしの選手を含む
      screen: 'seniors',
      preset: 'full',
      seed: 1,
      mode: 'normal',
      saved: () => savedBoxers(Dopa.config.storage.maxBoxers),
      steps: TO_SENIORS,
      stop: { phase: 'seniors' },
      expect: (view) => {
        const list = view.choices || [];
        const titles = (Dopa.config.career.titles || []).map((t) => t.key);
        if (list.length !== Dopa.config.storage.maxBoxers) return '先輩の候補が上限の人数でない: ' + list.length;
        if (!list.some((c) => c.name === LONG_NAME)) return '8文字の名前の選手がいない';
        if (!list.some((c) => titles.indexOf(c.bestTitle) >= 0)) return '王座経験者がいない';
        if (!list.some((c) => titles.indexOf(c.bestTitle) < 0)) return '王座なしの選手がいない';
        return true;
      },
    },
    // ---- ジム選択と、序列の発表（T-207） ----
    {
      // 町ジム（確認なし）・金満ジム（確認あり）・科学ジム。町ジムと金満ジムに目安の%
      screen: 'gym',
      preset: null,
      seed: 4,
      mode: 'normal',
      steps: TO_GYM,
      stop: { phase: 'gym' },
      expect: (view) => {
        if (gymKeys(view).join(',') !== 'town,rich,science') return '候補が町ジム・金満ジム・科学ジムでない: ' + gymKeys(view).join(',');
        if (choice(view, 'town').needsConfirm) return '町ジムに確認が要る';
        if (!choice(view, 'rich').needsConfirm) return '金満ジムに確認が要らない';
        return true;
      },
    },
    {
      // 根性ジムと出稽古ジムが候補（練習の★がないジム）
      screen: 'gym',
      preset: 'special',
      seed: 11,
      mode: 'normal',
      steps: TO_GYM,
      stop: { phase: 'gym' },
      expect: (view) => {
        if (gymKeys(view).join(',') !== 'town,spirit,nomad') return '候補が町ジム・根性ジム・出稽古ジムでない: ' + gymKeys(view).join(',');
        if (choice(view, 'spirit').stars.training !== null || choice(view, 'nomad').stars.training !== null) return '練習の★がある';
        if (choice(view, 'town').needsConfirm) return '町ジムに確認が要る';
        return true;
      },
    },
    {
      // gym と同じ選手で、確認の要る金満ジムを1回押した（armed：画面だけの状態。進行の game.gymArmed に入る）
      screen: 'gym',
      preset: 'confirm',
      seed: 4,
      mode: 'normal',
      steps: TO_GYM,
      stop: { phase: 'gym' },
      armed: 'rich',
      expect: (view) => ((choice(view, 'rich') || {}).needsConfirm === true) || '金満ジムに確認が要らない',
    },
    {
      // 町ジムにも確認が要る選手（まれ。2000シードで20）。金満ジムにも要り、出稽古ジムには要らない
      screen: 'gym',
      preset: 'town-confirm',
      seed: 13,
      mode: 'normal',
      steps: TO_GYM,
      stop: { phase: 'gym' },
      expect: (view) => {
        if (gymKeys(view).join(',') !== 'town,rich,nomad') return '候補が町ジム・金満ジム・出稽古ジムでない: ' + gymKeys(view).join(',');
        if (!choice(view, 'town').needsConfirm || !choice(view, 'rich').needsConfirm) return '町ジムと金満ジムに確認が要らない';
        if (choice(view, 'nomad').needsConfirm) return '出稽古ジムに確認が要る';
        return true;
      },
    },
    rankRecipe(null, 8, 'town', 'ace'),
    rankRecipe('second', 1, 'town', 'second'),
    rankRecipe('buried', 3, 'rich', 'buried'),
    // ---- 練習（T-208） ----
    {
      // 高1春、スピンの前（gymrank と同じ選手。町ジムのエース。序列の発表を「次へ」で閉じたところ）
      screen: 'practice',
      preset: null,
      seed: 8,
      mode: 'normal',
      steps: TO_GYM.concat([{ type: 'chooseGym', gym: 'town' }, { type: 'next' }]),
      stop: { phase: 'term' },
      expect: (view) => {
        if (view.boxer.term !== 0) return '1期目でない: ' + view.boxer.term;
        if (view.career.classKey !== 'highschool') return '高校でない';
        if (!view.gym || view.gym.rank !== 'ace') return '序列がエースでない';
        return true;
      },
    },
    {
      // プロの選手のスピンの直後（計測が出る期。大以上の役を1本以上含む）。町ジム、ドパゾーンの外。
      // 最初に当てはまったスピンで止める（シード14：超特大・大・中・小が出る）
      screen: 'practice',
      preset: 'stopped',
      seed: 14,
      mode: 'normal',
      steps: TO_GYM.concat([
        { type: 'chooseGym', gym: 'town' },
        { repeat: advance(), until: (view, state, events) => stoppedPro(view, events), max: 200 },
      ]),
      stop: { phase: 'term' },
      expect: (view, events) => stoppedPro(view, events) || 'プロのスピンの直後で大以上の役を含む期でない',
    },
    // ---- 練習（2）：上の帯の状態と「自分でやめる」（T-209） ----
    // どれも町ジム（序列エース）、適性階級の軽いほう、先輩なしで、advance() でキャリアを進め、条件に当てはまった最初の期で止める
    // （止まるのは局面 term。最後の操作はスピンなので、前の期の結果がリールに残っている）
    termRecipe('ranker', 1, (view, state, events) => {
      // 負けのある国内ランカー（王座なし）で、自分でやめられる期。連勝2以上・KO勝ちあり。年齢の印と次の期に効くことはない
      const c = view.career;
      if (!c.ranked || !(c.ranking > 0) || c.title) return false;
      if (!(c.record.l > 0) || !(c.record.ko > 0) || !(c.streak > 1)) return false;
      if (view.boxer.agingLabel || view.condition.length) return false;
      return hasStopped(events) && !!hasAction(Dopa.engine.actions(state), { type: 'quit' });
    }),
    termRecipe('champion', 1, (view, state, events) => {
      // 国内王座を保持し、1回以上防衛した（年齢の印「ピークを過ぎた」と連勝も出る。帯の文字がいちばん多い局面の1つ）
      const c = view.career;
      return !!c.title && c.defenses > 0 && view.condition.length === 0 && hasStopped(events);
    }),
    termRecipe('undefeated', 2, (view) => {
      // 5戦以上して無敗のプロ（王座なし。年齢の印と次の期に効くことはない）
      const c = view.career;
      return c.classKey !== 'highschool' && c.record.l === 0 && c.record.fights >= UNDEFEATED_FIGHTS && !c.title &&
        !view.boxer.agingLabel && view.condition.length === 0;
    }),
    termRecipe('decline', 2, (view, state, events) => {
      // 劣化が始まった選手のスピンの直後（劣化のイベントがあり、能力一覧に下がった能力がある）
      return !!view.boxer.agingLabel && view.abilities.some((a) => a.delta < 0) && hasStopped(events) &&
        events.some((e) => e && e.type === 'declined') && view.condition.length === 0;
    }),
    termRecipe('hurt', 2, (view) => {
      // 軽傷の次の期（view.condition が軽傷だけ）。シード2は国内王者で「下り坂」、下がった能力もある
      // （帯の行がいちばん多くなる局面：王座の行と、年齢の印・軽傷の行の両方が出る）
      return view.career.classKey !== 'highschool' && view.condition.length === 1 &&
        view.condition[0].key === 'injury' && view.condition[0].severity === 'light';
    }),
    termRecipe('stacked', 21, (view) => {
      // 次の期に効くことが2つ重なり、札と補足がいちばん長い期（中傷の「今期の練習×0.5、今期は試合なし」と、
      // プロテストの「受け直し」「今期は試合なし」）。上の帯の状態の行が幅320〜390で折り返す（T-218 で見つかった不具合の見本）
      const c = view.condition;
      return c.length === 2 && c[0].key === 'injury' && c[0].severity === 'mid' && c[1].key === 'retake';
    }),
    // ---- 練習（3）：リールまわりの状態（T-210） ----
    // どれも advance() でキャリアを進め、条件に当てはまった最初のスピンの直後（局面 term）で止める
    termRecipe('buried', 3, (view, state, events) => {
      // 金満ジムで埋もれの期のスピンの直後（プロ）。試合はあった（試合なしの期と分ける）。7本とも計測の数字がなく、
      // 大以上の役（印つき）を1本以上含む（シード3：特大が出る）
      const reels = stoppedReels(events);
      const fight = eventOf(events, 'fightResult');
      return view.career.classKey !== 'highschool' && reels.length > 0 && reels.every((r) => r.metric && r.metric.text === null) &&
        !!fight && fight.result !== 'noFight' && reels.some((r) => !!r.metric.mark);
    }, { gym: 'rich' }),
    termRecipe('zone', 2, (view, state, events) => {
      // ドパゾーン中のプロのスピンの直後（出稽古ジムの当たり年ではない。シード2：入った期で、超特大が出る）
      return view.career.classKey !== 'highschool' && view.zone.active && hasStopped(events) && !eventOf(events, 'gymLottery') &&
        stoppedReels(events).some((r) => !!r.metric.mark);
    }),
    termRecipe('detail', 8, (view, state, events) => {
      // プロの選手のスピンの直後で、伸びの倍率の内訳に 1.0 でない行がいちばん多い（成長型・ジムと序列・先輩・モード・怪我・
      // 年齢・信頼の7行。接待、先輩3人）。成長型は判明している。「伸び×」を押して内訳を開いた見た目（detail）
      return view.career.classKey !== 'highschool' && view.boxer.growthType !== null && partsOff(events).length >= DETAIL_ROWS;
    }, { mode: 'easy', seniors: 3, detail: true }),
    {
      // 高1春の最初のスピンの直後（成長型がまだ判明していない）。内訳を開いた見た目。成長型の行は「？」
      // （T-210 で足した見本。practice と同じ選手）
      screen: 'practice',
      preset: 'detail-unknown',
      seed: 8,
      mode: 'normal',
      steps: TO_GYM.concat([{ type: 'chooseGym', gym: 'town' }, { type: 'next' }, { type: 'spin' }]),
      stop: { phase: 'term' },
      detail: true,
      expect: (view, events) => {
        if (view.boxer.growthType !== null) return '成長型が判明している';
        if (!eventOf(events, 'growthDetail')) return 'スピンの直後でない';
        return true;
      },
    },
    termRecipe('nofight', 7, (view, state, events) => {
      // 試合が組まれなかった期のスピンの直後（シード7：中傷の次の期で、怪我で休んだ）
      const fight = eventOf(events, 'fightResult');
      return !!fight && fight.result === 'noFight' && hasStopped(events);
    }),
    termRecipe('lottery', 3, (view, state, events) => {
      // 出稽古ジムの大当たりの期のスピンの直後（大当たりなので、ドパゾーンにも入る）
      const lottery = eventOf(events, 'gymLottery');
      return !!lottery && lottery.key === 'jackpot' && hasStopped(events);
    }, { gym: 'nomad' }),
    // ---- 試合（T-211） ----
    fightRecipe(null, 82, 'term', (view, events) => {
      // プロのふつうの試合（6回戦）に判定で勝った期（シード82：ランキングの外）
      const f = fightOf(events);
      return !!f && f.started.kind === 'b6' && f.result.result === 'decisionWin';
    }),
    fightRecipe('amateur', 2, 'term', (view, events) => {
      // アマの大会で、ライセンスの知らせがある期（シード2：全国ベスト8でプロテスト免除）
      const f = fightOf(events);
      return !!f && f.started.kind === 'amateur' && !!f.result.license;
    }),
    fightRecipe('ko-loss', 84, 'term', (view, events) => {
      // ランカーが王座の懸からない試合で KO負けか TKO負けし、ランキングが下がった期（シード84：ランキング戦の7R TKO負け）
      const f = fightOf(events);
      return !!f && !f.started.titleAtStake && (f.result.result === 'koLoss' || f.result.result === 'tkoLoss') &&
        f.result.rankDelta < 0 && f.result.rankAfter > 0;
    }),
    fightRecipe('title-win', 1, 'titleChoice', (view, events) => {
      // 王座戦に勝った期（シード1：国内王座戦の判定勝ち。このあと王座を獲ったあとの選択で止まる）
      const f = fightOf(events);
      return !!f && f.started.kind !== 'defense' && !!eventOf(events, 'titleWon');
    }),
    fightRecipe('defense', 1, 'term', (view, events) => {
      // 防衛戦に 12R の判定で勝った期（シード1：4度目の防衛。このあと練習へ流れる）
      const f = fightOf(events);
      return !!f && f.started.kind === 'defense' && f.result.result === 'decisionWin' && f.rounds === DEFENSE_ROUNDS &&
        !!eventOf(events, 'titleDefended');
    }),
    // ---- 知らせ（1）：プロテスト、昇格・ランキング、節目のまとめ（T-212） ----
    // どれも町ジム・通常・ファイター・適性階級の軽いほうで、advance() でキャリアを進め、当てはまった最初の画面で止める
    noticeRecipe('protest', null, 4, 'town', 'proTest', (c) => {
      // テストを受けて合格（C級から）
      return c.passed === true && !c.exempt && c.startClass === 'c';
    }),
    noticeRecipe('protest', 'exempt', 7, 'town', 'proTest', (c) => {
      // アマの全国優勝で免除（B級から）
      return c.passed === true && c.exempt === true && c.license === 'classB' && c.startClass === 'b';
    }),
    noticeRecipe('protest', 'fail', 13, 'town', 'proTest', (c) => {
      // 不合格で、もう一度受けるかを聞かれている（1回目）
      return c.passed === false && c.ask === true;
    }),
    noticeRecipe('promote', null, 1, 'town', 'promote', (c) => c.kind === 'class' && c.from === 'c' && c.to === 'b'),
    noticeRecipe('promote', 'ranked', 1, 'town', 'promote', (c) => c.kind === 'ranked' && c.rankPos > 0),
    noticeRecipe('promote', 'challenge', 1, 'town', 'promote', (c) => c.kind === 'challenge' && !!c.title),
    noticeRecipe('milestone', null, 1, 'town', 'milestone', (c) => {
      // プロテスト合格のときの成長型の判明だけ（1件）
      return c.at === 'proTestPass' && !!c.growthType && !c.overcome.length && !c.gained.length && !c.inherited.length;
    }),
    noticeRecipe('milestone', 'many', 36, 'town', 'milestone', (c) => {
      // 先輩3人を連れた選手の、克服・開眼・継承がそろった節目（シード36：高校卒業。3件）
      return c.overcome.length > 0 && c.gained.length > 0 && c.inherited.length > 0;
    }, { seniors: 3, max: 400 }),
    // ---- 知らせ（2）：怪我の知らせ、移籍の話（T-213） ----
    // 怪我の言い方は重さ（label）だけを見る。具体的な言い方（note）は画面に出さない（CLAUDE.md、PO の決定）
    noticeRecipe('injury', null, 2, 'town', 'injury', (c, view) => {
      // 中傷（シード2：A級のランカーが試合のあとに中傷。次の期は試合がなく、ランキングが1つ下がる。行がいちばん多い）
      const cond = (view.condition || []).filter((x) => x.key === 'injury')[0];
      return c.severity === 'mid' && !!cond && cond.noFight === true && !!view.career && view.career.ranked === true;
    }),
    {
      // 重傷（シード23：ランカーとの試合で KO負けしたあとの重傷で、ドクターストップ。局面はその場で result になる）
      screen: 'injury',
      preset: 'stop',
      seed: 23,
      mode: 'normal',
      steps: TO_GYM.concat([{ type: 'chooseGym', gym: 'town' }, { repeat: advance(), until: (view, state, events) => isStop(events), max: 200 }]),
      stop: { phase: 'result' },
      expect: (view, events) => (isStop(events) && view.ending === 'doctorStop') || 'ドクターストップでない',
    },
    noticeRecipe('transfer', null, 1, 'town', 'transfer', (c) => {
      // プロ転向のときの移籍の話（シード1：金満ジムから誘い）
      return c.at === 'proDebut' && !!c.gym && !!c.name;
    }),
    // ---- 王座を獲ったあとの選択、引退勧告（T-214） ----
    // 王座を獲ったあとの選択は advance() で防衛を選び続け、引退勧告は断り続けて進める
    noticeRecipe('titlechoice', null, 1, 'town', 'titleChoice', (c, view) => {
      // 国内王者で、勇退の条件も満たす（シード1：防衛3回、27歳。選択肢4つ。最多）
      return view.career.title === 'domestic' && tcKeys(view) === 'defend,moveUp,changeClass,retire';
    }),
    noticeRecipe('titlechoice', 'three', 1, 'town', 'titleChoice', (c, view) => {
      // 勇退の条件を満たさない王者（シード1：王座を獲った期。fight:title-win の「次へ」の先と同じ）
      return view.career.title === 'domestic' && tcKeys(view) === 'defend,moveUp,changeClass';
    }),
    Object.assign(
      noticeRecipe('titlechoice', 'confirm', 1, 'town', 'titleChoice', (c, view) => {
        // titlechoice と同じ選手で、「勇退する」を1回押した（armed：画面だけの状態。進行の game.titleArmed に入る）
        return view.career.title === 'domestic' && tcKeys(view) === 'defend,moveUp,changeClass,retire';
      }),
      { armed: 'retire' }
    ),
    noticeRecipe('advice', null, 20, 'spirit', 'advice', (c) => {
      // 1回目の勧告（シード20・根性ジム：見込み約20%。言い切らない）
      return !c.champion && c.refusals === 0 && !c.hopeless && c.chance > 0 && !c.leavesIfRefused;
    }),
    noticeRecipe('advice', 'last', 26, 'rich', 'advice', (c) => {
      // 2回断ったあとの勧告（シード26・金満ジム）。次に断るとジムを離れて引退
      return !c.champion && c.refusals === 2 && c.leavesIfRefused === true && !c.hopeless;
    }),
    noticeRecipe('advice', 'hopeless', 4, 'science', 'advice', (c) => {
      // 見込みが2期続けて低い（シード4・科学ジム）。「もう挑戦の声はかからない」と言い切る
      return !c.champion && c.hopeless === true && c.refusals === 0;
    }),
    noticeRecipe('advice', 'champion', 2, 'nomad', 'advice', (c) => {
      // 30歳を過ぎた王者への勧告（シード2・出稽古ジム）。理由は年齢と体、受ければ勇退、断ってもジムを離れない
      return c.champion === true && c.refusals === 0 && c.leavesIfRefused === false;
    }),
    // ---- 勇退と、結果カード（T-215） ----
    endRecipe('honor', null, 1, 'town', retireWhenAble, (r, view, events) => {
      // 国内王者が勇退を選んだ（シード1・町ジム：titlechoice と同じ選手が「勇退する」を押した。防衛3回、27歳）
      return r.ending === 'honorable' && retiredEnding(events) === 'honorable' && titleKeys().indexOf(r.bestTitle) >= 0;
    }),
    endRecipe('result', null, 1, 'town', retireWhenAble, (r, view, events) => {
      // 王座経験者が勇退した（honor と同じ選手。勇退の画面の「次へ」の先）
      return r.ending === 'honorable' && retiredEnding(events) === 'honorable' && titleKeys().indexOf(r.bestTitle) >= 0 && r.titles.length > 0;
    }),
    endRecipe('result', 'plain', 20, 'spirit', acceptAdvice, (r) => {
      // 王座に届かず、引退勧告を受けた（シード20・根性ジム：advice と同じ選手が受けた。最高位は国内ランカー）
      return r.ending === 'advised' && titleKeys().indexOf(r.bestTitle) < 0 && r.defenses === 0;
    }),
    endRecipe('result', 'stop', 23, 'town', null, (r, view, events) => {
      // ドクターストップ（シード23：injury:stop と同じ選手。名鑑に残らない、称号「無念」）
      return r.ending === 'doctorStop' && isStop(events) && r.saved === false && r.titles.some((t) => t.key === 'regret');
    }),
    endRecipe('result', 'protest', 14, 'nomad', null, (r, view, events) => {
      // プロテストに3回届かなかった（シード14・出稽古ジム：受け直しを2回して3回目も不合格。プロの戦績なし）
      const ev = eventOf(events, 'proTestResult');
      return r.ending === 'proTestFailed' && r.record.fights === 0 && !!ev && ev.passed === false && ev.attempts === 3;
    }),
    Object.assign(
      endRecipe('result', 'long', 21, 'nomad', acceptTransfer, (r) => {
        // 8文字の名前、二つ名、称号3つ、特殊能力5つ、移籍の履歴（シード21・超接待・出稽古ジム・天才型：移籍の話を受け、
        // 王座を防衛し続け、勧告を断って36歳の年齢上限まで。いちばん文字が多い）
        return !!r.nickname && r.titles.length === 3 && r.perks.length >= 3 && r.gymHistory.length >= 2 && r.genius === true && r.mode === 'veryEasy' && r.name === LONG_NAME;
      }, { mode: 'veryEasy' }),
      { longName: true }
    ),
    // 保存する引退で、書き込みに失敗した（T-306）：result と同じ選手。進行の game.stored に「書けなかった」の状態だけを入れる
    // （localStorage には触らない。見本と ?screen= は読み書きしない）
    Object.assign(
      endRecipe('result', 'store-failed', 1, 'town', retireWhenAble, (r, view, events) => {
        return r.ending === 'honorable' && r.saved === true && retiredEnding(events) === 'honorable' && titleKeys().indexOf(r.bestTitle) >= 0 && r.titles.length > 0;
      }),
      { stored: 'failed' }
    ),
    // ---- 選手名鑑（T-216） ----
    // 名鑑の画面はエンジンの局面を使わない（局面 mode のまま止める）。名鑑の中身は保存した選手の見本（savedBoxers。本物のエンジンで作る）。
    // 進行の game.saved に入り、画面はそれを描く
    bookRecipe(null, 0),
    bookRecipe('some', BOOK_SOME, (list) => {
      const titles = (Dopa.config.career.titles || []).map((t) => t.key);
      if (!list.some((r) => titles.indexOf(r.bestTitle) >= 0)) return '王座経験者がいない';
      if (!list.some((r) => titles.indexOf(r.bestTitle) < 0)) return '王座なしの選手がいない';
      return true;
    }),
    bookRecipe('full', () => Dopa.config.storage.maxBoxers, (list) => {
      if (!Dopa.save.isFull(list)) return '名鑑が上限でない';
      if (!list.some((r) => r.name === LONG_NAME)) return '8文字の名前の選手がいない';
      return true;
    }),
    // 「削除」を1回押した（作成日のいちばん新しい選手〔最初の並びの先頭〕）
    Object.assign(bookRecipe('delete', BOOK_SOME), { armed: (view, state, saved) => newest(saved) }),
    // ---- 保存がいっぱい（T-220） ----
    // 名鑑は上限の200人（book:full と同じ選手）。新しく引退した1人は、そのあとの最初の王座経験者。いまは見本から開くだけ（結果カードからつなぐのは T-306）
    savefullRecipe(null),
    savefullRecipe('list', { view: 'list' }),
    // 一覧で、作成日のいちばん新しい選手（最初の並びの先頭）を1回押した
    savefullRecipe('confirm', { view: 'list', armed: (view, state, saved) => newest(saved) }),
    // 入口で「保存しないで終える」を1回押した
    savefullRecipe('skip', { skip: true }),
  ];

  // 見本を作るのにかかった時間を測る（ui.presets.lastLoadMs。先輩選択の自己テストが報告に出す）
  function clock() {
    return global.performance && typeof global.performance.now === 'function' ? global.performance.now() : Date.now();
  }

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
    const opts = Object.assign({}, options);
    if (recipe.longName) opts.longName = true;
    const E = engine();
    const saved = typeof recipe.saved === 'function' ? recipe.saved() : recipe.saved || null;
    let state = E.create(saved ? { seed: recipe.seed, saved } : { seed: recipe.seed });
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
      if (typeof step === 'function') {
        apply(step(E.view(state), E.actions(state), state));
        continue;
      }
      if (!step.repeat) {
        apply(step);
        continue;
      }
      if (typeof step.until !== 'function') {
        for (let i = 0; i < step.times; i += 1) apply(step.repeat);
        continue;
      }
      let i = 0;
      while (!step.until(E.view(state), state, events)) {
        if (i >= step.max) throw new Error('見本 ' + key(recipe.screen, recipe.preset) + ' が ' + step.max + '回の操作で止める条件に届かない');
        apply(typeof step.repeat === 'function' ? step.repeat(E.view(state), E.actions(state), state) : step.repeat);
        i += 1;
      }
    }
    const view = E.view(state);
    const picks = typeof recipe.picks === 'function' ? recipe.picks(view, state) : null;
    return { state, events, view, seed: recipe.seed, draft, saved: saved ? saved.slice() : [], picks, armed: typeof recipe.armed === 'function' ? recipe.armed(view, state, saved || []) : recipe.armed || null, detail: !!recipe.detail, fresh: recipe.savefull ? savefullFresh() : null };
  }

  function check(recipe, out) {
    // 名鑑の見本（T-216）：名鑑の中身（out.saved）の人数と形
    if (recipe.book) {
      const want = recipe.book.count();
      if ((out.saved || []).length !== want) return '名鑑が ' + (out.saved || []).length + '人（見本は ' + want + '人）';
      const r = recipe.book.check ? recipe.book.check(out.saved) : true;
      if (r !== true) return typeof r === 'string' ? r : '名鑑が狙った形でない';
    }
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
    const started = clock();
    const out = run(recipe, { longName: params.name === 'long' });
    ui.presets.lastLoadMs = clock() - started;
    const problem = check(recipe, out);
    if (problem) throw new Error('見本 ' + key(screen, preset) + ' が狙った状態に届いていない: ' + problem);
    game.state = out.state;
    game.seed = out.seed;
    game.events = out.events;
    game.draft = out.draft ? Object.assign({ suggest: 0 }, out.draft) : null;
    game.saved = out.saved;
    game.seniorPicks = out.picks ? out.picks.slice() : null;
    game.gymArmed = recipe.screen === 'titlechoice' || recipe.screen === 'book' || recipe.screen === 'savefull' ? null : out.armed;
    game.savefull = recipe.savefull ? { record: out.fresh, view: recipe.savefull.view, armed: out.armed, skip: recipe.savefull.skip } : null;
    game.bookArmed = recipe.screen === 'book' ? out.armed : null;
    game.stored = recipe.stored ? { state: out.state, outcome: recipe.stored } : null;
    game.titleArmed = recipe.screen === 'titlechoice' ? out.armed : null;
    game.showing = null;
    game.fightShowing = null;
    game.practiceDetail = out.detail;
    game.stopSeen = null;
    game.honorSeen = null;
    return true;
  }

  ui.presets = {
    LONG_NAME,
    advance,
    savedBoxers,
    savefullFresh,
    list: () => RECIPES.slice(),
    names,
    find,
    run,
    check,
    load,
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
