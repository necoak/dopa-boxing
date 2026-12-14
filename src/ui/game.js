'use strict';
// ゲームの進行（T-203）。エンジンの状態を1か所で持ち、画面からの操作をエンジンに渡し、返った phase で画面を選ぶ。
// UI はゲームのルールを持たない（CLAUDE.md「コードの決まり」）。ここで使うエンジンの名前は docs/api.md 2節・3節の
// Dopa.engine.create / apply / view / actions だけ（K5）。確率・判定・倍率をここで計算しない。
//
// 使い方（画面のファイルから。Dopa.ui.game。registerScreen の ctx.game も同じもの）
//   game.start()            新しい state を作り（シードは下）、その phase の画面へ移る（title の「はじめる」）
//   game.ensure()           state がなければ作る（?screen=画面 で直接開いたとき、画面の render から呼ぶ）。移らない
//   game.view()             Dopa.engine.view(state)
//   game.actions()          Dopa.engine.actions(state)。画面は、ここにある操作のボタンだけを出す
//   game.find(match)        actions のうち、match（{ type, mode など }）の項目がすべて同じ最初の操作。なければ null
//   game.send(action)       Dopa.engine.apply に渡す。rejected が返ったら state も画面も変えず、例外も console.error も出さずに
//                           { ok: false, reason, events } を返す。通ったら state を替えて、新しい phase の画面へ移り、
//                           { ok: true, events } を返す（events は game.events にも残す。あとの画面が演出に使う）
//   game.send(action, { stay: true })  通ったときも画面を移らない（T-208。練習で、止まったリールを見せてから移るため。
//                           移るのは、画面が game.go() を呼んだとき）
//   game.back()             「戻る」。actions に back があればエンジンに渡す。なければ（モード選択 = 始めるまでの最初の画面）
//                           state を捨ててタイトルへ（企画書17節「始めるまでの『戻る』」：タイトル → モード選択 → …）
//   game.toTitle()          state を捨ててタイトルへ。次に「はじめる」を押すと新しい state（引き直しの回数も 0 に戻る。docs/api.md 5節）。
//                           game.toTitle({ unknown: 局面の名前 }) は、タイトルの #app に data-screen-unknown を立てる（go() の画面のない局面）
//   game.screenOf(phase)    phase → 画面名（docs/api.md 4節の表）。表にない phase は null
//   game.go()               いまの phase の画面へ移る。画面のない phase（ありえない局面）なら下の「画面のない局面」
//   game.suggestName(n)     Dopa.engine.suggestName(state, n)。選手作成の「おまかせ」（T-204。state も乱数も変えない）
//   game.draft              選手作成の入力の書きかけ { name, style, suggest }（エンジンの外の、画面だけの状態。T-204）。
//                           抽選の結果から「戻る」で入力に戻ったときに、入れていた名前と選んでいたスタイルを残すために持つ。
//                           新しい state を作るとき（start / ensure）とタイトルへ戻るときに捨てる。suggest は次の「おまかせ」の n
//   game.saved              保存した選手の名鑑（Dopa.engine.create の saved に渡す配列。T-206）。起動のときに src/ui/app.js が
//                           Dopa.ui.store.load() の records を入れる（T-302。読み書きしない起動 ?seed=・?screen= などでは空のまま。
//                           見本は src/ui/presets.js が見本の名鑑を入れる）。書けたときだけ替わる（名鑑の削除。T-302）。
//                           選手名鑑・保存がいっぱいの画面はこれをそのまま描く。先輩選択の画面は view.choices を描き、戦績と作成日を
//                           出すのにこれを id で引く。新しい state を作るとき・タイトルへ戻るときも捨てない
//   game.lastSendMs         最後の game.send にかかった ms（エンジンの apply と、次の画面を描き終えるまで。e2e が読む。T-302）
//   game.seniorPicks        先輩選択の画面で選んでいる先輩の id の並び（エンジンの外の、画面だけの状態。T-206）。見本が入れ、
//                           画面が選ぶたびに書く。操作が通ったとき（別の局面へ移る・戻る）、新しい state を作るとき、タイトルへ戻るときに捨てる
//                           （企画書17節「戻った先は、最初に来たときと同じ状態」）
//   game.gymArmed           ジム選択の画面で、1回押して確かめの見た目になっているジムの種類（エンジンの外の、画面だけの状態。T-207）。
//                           見本（gym:confirm）が入れ、画面が押すたびに書く。捨てるときは seniorPicks と同じ
//   game.bookArmed         選手名鑑の画面で、「削除」を1回押して確かめの見た目になっているカードの id（エンジンの外の、画面だけの状態。
//                           T-216）。見本（book:delete）が入れ、画面が押すたびに書く。捨てるときは gymArmed と同じ
//   game.savefull           保存がいっぱいの画面の状態（エンジンの外の、画面だけの状態。T-220）：{ record（新しく引退した選手の記録）,
//                           view（'entry' 入口 / 'list' 一覧）, armed（一覧で1回押したカードの id か null）, skip（「保存しないで終える」を
//                           1回押したか） }。見本（savefull:*）と、結果カードの2つのボタン（名鑑が上限のとき。T-306）が入れる。
//                           画面が押すたびに書く。捨てるときは gymArmed と同じ
//                           M3 の T-306 で dest（結果カードで押したボタンの行き先 'mode' / 'title'）を足した。下の「引退の保存」
//   game.titleArmed         王座を獲ったあとの選択の画面で、1回押して確かめの見た目になっている選択肢の key（'moveUp' / 'retire'。
//                           エンジンの外の、画面だけの状態。T-214）。見本（titlechoice:confirm）だけが入れる。捨てるときは gymArmed と同じ
//   game.showing           練習の画面で、スピンのあと止まったリールを見せている state（エンジンの外の、画面だけの状態。T-208）。
//                           見せ終えたら null に戻して game.go() で次の期（か止まる画面）へ移る。send・新しい state・タイトルへ戻るときに捨てる
//   game.fightShowing      試合の画面を、練習のスピンの流れの中で見せている state（エンジンの外の、画面だけの状態。T-211）。
//                           練習の画面が止まったリールを見せ終えたとき、最後のスピンのイベントに試合（fightStarted）があれば
//                           これを立てて試合の画面へ移る。試合の画面は、これが立っているときだけ時間で次へ進む（王座に挑む試合は
//                           止まる）。見せ終えたら null に戻して game.go()。捨てるときは showing と同じ
//   game.practiceDetail    練習の画面で、「伸び×」の内訳を開いているか（エンジンの外の、画面だけの状態。T-210）。見本（practice:detail）が
//                           入れ、画面が開け閉めするたびに書く。捨てるときは showing と同じ（スピンで閉じる）
//   game.stopSeen          ドクターストップの知らせ（怪我の知らせの画面の重傷の形。T-213）を見せ終えた state（エンジンの外の、画面だけの状態）。
//                           局面が result で、最後の操作のイベントに ending が doctorStop の retired があれば、go() は結果カードの前に
//                           怪我の知らせ（injury）を出す。その画面の「次へ」がこれにいまの state を入れて go() を呼ぶと、結果カード（T-215）へ移る。
//                           send・新しい state・タイトルへ戻るときに捨てる
//   game.honorSeen         勇退の画面（T-215）を見せ終えた state（エンジンの外の、画面だけの状態）。局面が result で、最後の操作の
//                           イベントに ending が honorable の retired があれば、go() は結果カードの前に勇退の画面（honor）を出す。
//                           その画面の「次へ」がこれにいまの state を入れて go() を呼ぶと、結果カードへ移る。捨てるときは stopSeen と同じ
//   game.peek(action)       action を試しにかけた state の view を返す（state は変えない。apply は渡した state を書き換えない）。
//                           はじかれたら null。先輩選択の「合計 +N%」に使う（docs/api.md 7節 E3）
//
// 引退の保存（T-306。docs/api.md 8節「M3 で足したもの」の「いつ書くか」、D-098）。ルールは Dopa.save（toRecord・isFull・add・replace）、
// 読み書きは Dopa.ui.store（src/ui/store.js）。ここは呼ぶ順を決めるだけで、名鑑の配列を組み替えない
//   game.storeResult()      結果カードが描くたびに呼ぶ。いまの state で1回目だけ動き、2回目からは前の答えを返す（同じ選手を2回足さない）。
//                           読み書きしない起動（store.enabled() が false。?seed= など）・保存しない引退（view.result.saved が false）では
//                           何もしない。名鑑が上限（Dopa.save.isFull）なら書かずに 'full'。そうでなければ Dopa.save.add の名鑑を
//                           store.write で書き、書けたときだけ game.saved を替える。答えは game.stored = { state, outcome } に残す。
//                           outcome：'saved'（書けた）/ 'failed'（書けなかった。使えないときも）/ 'full'（上限。書かない）/
//                           'off'（読み書きしない起動）/ 'none'（保存しない引退。add が通らなかったときも）
//   game.stored             上の答え（エンジンの外の、画面だけの状態）。見本 result:store-failed は状態だけを入れる（{ state, outcome: 'failed' }）。
//                           新しい state を作るとき・タイトルへ戻るときに捨てる
//   game.retireRecord()     いまの state の記録（Dopa.save.toRecord に createdAt を足したもの）。保存しない引退なら null
//   game.leaveResult(dest)  結果カードの「もう一度遊ぶ」（dest 'mode'）・「タイトルへ」（dest 'title'）。storeResult が 'full' なら、
//                           game.savefull に { record, view: 'entry', armed: null, skip: false, dest } を入れて savefull へ。
//                           そうでなければ行き先へ（game.goTo）
//   game.decideSavefull(id) 保存がいっぱいの一覧で2回押したとき：Dopa.save.replace の名鑑を store.write で書き、書けたときだけ game.saved を
//                           替え、行き先へ進む（書けなかったら行き先の画面に [data-store-notice="failed"]）。
//                           返り値 { ok, reason, records, removed, write }（replace が通らなければ進まない。write は書いた答えの reason か 'ok'）
//   game.skipSavefull()     「保存しないで終える」の2回目：何も書かずに行き先へ進む
//   game.goTo(dest, notice) 行き先へ進む。'mode' は finish が送れれば送ってから game.start()、ほかは game.toTitle()。
//                           notice があれば、移った先の画面に保存の知らせの1行（ui.storeNotice.place）
//
// 見本（T-204）：?screen=画面&preset=見本 で開いたときは、src/ui/presets.js の ui.presets.load が、決まったシードと
// 操作の並びで作った state・events・draft をここに入れてから画面を描く（ensure() は state があれば作り直さない）。
//
// シード（T-203 の完了条件2）：?seed=N（整数）があればそれ。なければ start / ensure で state を作るたびに新しく作る。
// 整数でない ?seed= は、ないものとして扱う。
//
// 画面のない局面（T-217。M2 の途中の「準備中」の受け皿は、全部の局面に画面がそろったので消した）：phase に対応する画面が
// ないとき（エンジンに新しい局面が増えたのに画面の表 SCREEN_OF を足し忘れた、など。ふつうは起きない）は、例外にも console.error にも
// せずに state を捨ててタイトルへ戻し（game.toTitle）、#app[data-screen-unknown="局面の名前"] を立てる（src/ui/app.js の
// ui.show の opts.unknown）。遊ぶ人は詰まらずにやり直せ、e2e の流れのテスト（data-screen-unknown を見る）では落ちて分かる。
// 戻った先が分かるよう、最後に来た画面のない局面の名前を game.lostPhase に残す（新しい state を作っても消さない）。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  // phase → 画面名（docs/api.md 4節の表。docs/backlog.md M2「画面の名前」）
  const SCREEN_OF = {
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

  function clock() {
    return global.performance && typeof global.performance.now === 'function' ? global.performance.now() : Date.now();
  }

  // 起動のたびに作るシード（32ビットの符号なし整数）。乱数はここで1回だけ使い、エンジンには seed として渡す
  function freshSeed() {
    try {
      if (global.crypto && typeof global.crypto.getRandomValues === 'function') {
        return global.crypto.getRandomValues(new Uint32Array(1))[0];
      }
    } catch (e) {
      // 使えなければ下へ
    }
    return Math.floor(Math.random() * 0x100000000) >>> 0;
  }

  // ?seed=N（整数）を読む。なければ null
  function seedParam() {
    const raw = ui.params && typeof ui.params.seed === 'string' ? ui.params.seed.trim() : '';
    if (!/^-?\d+$/.test(raw)) return null;
    const n = Number(raw);
    return Number.isSafeInteger(n) ? n : null;
  }

  function engine() {
    if (!Dopa.engine || typeof Dopa.engine.create !== 'function') throw new Error('エンジン（Dopa.engine）が読めていません');
    return Dopa.engine;
  }

  // match の項目がすべて action と同じか（ids のような配列は中身で比べる）
  function same(a, b) {
    if (Array.isArray(a) || Array.isArray(b)) {
      return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => x === b[i]);
    }
    return a === b;
  }

  function matches(action, match) {
    return Object.keys(match).every((k) => same(action[k], match[k]));
  }

  const game = {
    state: null,
    seed: null,
    events: [],
    draft: null,
    saved: [],
    lastSendMs: null,
    seniorPicks: null,
    gymArmed: null,
    bookArmed: null,
    savefull: null,
    stored: null,
    titleArmed: null,
    showing: null,
    fightShowing: null,
    practiceDetail: false,
    stopSeen: null,
    honorSeen: null,

    // 新しい state を作る（シードは ?seed= か、作るたびに新しく）
    newState() {
      const fixed = seedParam();
      game.seed = fixed === null ? freshSeed() : fixed;
      game.state = engine().create(game.saved && game.saved.length ? { seed: game.seed, saved: game.saved } : { seed: game.seed });
      game.events = [];
      game.draft = null;
      game.seniorPicks = null;
      game.gymArmed = null;
      game.bookArmed = null;
      game.savefull = null;
      game.stored = null;
      game.titleArmed = null;
      game.showing = null;
      game.fightShowing = null;
      game.practiceDetail = false;
      game.stopSeen = null;
      game.honorSeen = null;
      return game.state;
    },

    ensure() {
      if (!game.state) game.newState();
      return game.state;
    },

    start() {
      game.newState();
      game.go();
    },

    view() {
      return engine().view(game.ensure());
    },

    actions() {
      return engine().actions(game.ensure());
    },

    suggestName(n) {
      return engine().suggestName(game.ensure(), n);
    },

    find(match) {
      const list = game.actions();
      for (const a of list) if (matches(a, match)) return a;
      return null;
    },

    send(action, opts) {
      const started = clock();
      const out = engine().apply(game.ensure(), action);
      const events = (out && out.events) || [];
      const rejected = events.find((e) => e && e.type === 'rejected');
      if (rejected) {
        game.lastSendMs = clock() - started;
        return { ok: false, reason: rejected.reason, events };
      }
      game.state = out.state;
      game.events = events;
      game.seniorPicks = null;
      game.gymArmed = null;
      game.bookArmed = null;
      game.savefull = null;
      game.titleArmed = null;
      game.showing = null;
      game.fightShowing = null;
      game.practiceDetail = false;
      game.stopSeen = null;
      game.honorSeen = null;
      if (!(opts && opts.stay)) game.go();
      game.lastSendMs = clock() - started;
      return { ok: true, events };
    },

    peek(action) {
      const out = engine().apply(game.ensure(), action);
      const events = (out && out.events) || [];
      if (events.some((e) => e && e.type === 'rejected')) return null;
      return engine().view(out.state);
    },

    back() {
      if (game.state && game.find({ type: 'back' })) return game.send({ type: 'back' });
      game.toTitle();
      return { ok: true, events: [] };
    },

    toTitle(opts) {
      game.state = null;
      game.seed = null;
      game.events = [];
      game.draft = null;
      game.seniorPicks = null;
      game.gymArmed = null;
      game.bookArmed = null;
      game.savefull = null;
      game.stored = null;
      game.titleArmed = null;
      game.showing = null;
      game.fightShowing = null;
      game.practiceDetail = false;
      game.stopSeen = null;
      game.honorSeen = null;
      ui.show('title', opts && opts.unknown ? { unknown: opts.unknown } : null);
    },

    retireRecord() {
      const st = game.ensure();
      const base = st.phase === 'result' ? Dopa.save.toRecord(st) : null;
      if (!base) return null;
      return Object.assign({}, base, { createdAt: new Date().toISOString() });
    },

    storeResult() {
      const st = game.ensure();
      if (game.stored && game.stored.state === st) return game.stored;
      const out = { state: st, outcome: 'none' };
      game.stored = out;
      const store = ui.store;
      if (!store || !store.enabled()) {
        out.outcome = 'off';
        return out;
      }
      const res = st.phase === 'result' ? engine().view(st).result : null;
      if (!res || !res.saved) return out;
      const saved = Array.isArray(game.saved) ? game.saved : [];
      if (Dopa.save.isFull(saved)) {
        out.outcome = 'full';
        return out;
      }
      const record = game.retireRecord();
      const added = record ? Dopa.save.add(saved, record) : null;
      if (!added || !added.ok) return out;
      const written = store.write(added.records);
      if (written.ok) {
        game.saved = added.records;
        out.outcome = 'saved';
      } else out.outcome = written.reason === 'off' ? 'off' : 'failed';
      return out;
    },

    leaveResult(dest) {
      const to = dest === 'mode' ? 'mode' : 'title';
      if (game.storeResult().outcome === 'full') {
        const record = game.retireRecord();
        if (record) {
          game.savefull = { record, view: 'entry', armed: null, skip: false, dest: to };
          ui.show('savefull');
          return;
        }
      }
      game.goTo(to, null);
    },

    decideSavefull(removeId) {
      const sf = game.savefull || {};
      const before = Array.isArray(game.saved) ? game.saved : [];
      const out = Dopa.save.replace(before, sf.record || null, removeId);
      if (!out || !out.ok) return { ok: false, reason: out ? out.reason : null, records: null, removed: null, write: null };
      const written = ui.store ? ui.store.write(out.records) : { ok: false, reason: 'off' };
      if (written.ok) game.saved = out.records;
      game.goTo(sf.dest, !written.ok && written.reason !== 'off' ? 'failed' : null);
      return { ok: true, reason: null, records: out.records, removed: out.removed, write: written.ok ? 'ok' : written.reason };
    },

    skipSavefull() {
      game.goTo((game.savefull || {}).dest, null);
    },

    goTo(dest, notice) {
      if (dest === 'mode') {
        if (game.state && game.find({ type: 'finish' })) game.send({ type: 'finish' }, { stay: true });
        game.start();
      } else game.toTitle();
      if (notice && ui.storeNotice && typeof ui.storeNotice.place === 'function') ui.storeNotice.place(notice);
    },

    screenOf(phase) {
      return Object.prototype.hasOwnProperty.call(SCREEN_OF, phase) ? SCREEN_OF[phase] : null;
    },

    go() {
      const phase = game.ensure().phase;
      // ドクターストップ（T-213）：結果カードの前に、怪我の知らせ（重傷の形）を1回だけ出す
      if (phase === 'result' && game.stopSeen !== game.state && ui.hasScreen('injury') && ui.injuryText && ui.injuryText.stopOf(game.events)) {
        ui.show('injury');
        return;
      }
      // 勇退（T-215）：結果カードの前に、勇退の画面を1回だけ出す
      if (phase === 'result' && game.honorSeen !== game.state && ui.hasScreen('honor') && ui.honorText && ui.honorText.honorOf(game.events)) {
        ui.show('honor');
        return;
      }
      const screen = game.screenOf(phase);
      if (screen && ui.hasScreen(screen)) {
        ui.show(screen);
        return;
      }
      // 画面のない局面（上の「画面のない局面」）
      game.lostPhase = String(phase);
      game.toTitle({ unknown: game.lostPhase });
    },
  };

  ui.game = game;
})(typeof globalThis !== 'undefined' ? globalThis : this);
