'use strict';
// 画面の待ち時間（T-207）。タップなしで次へ進む画面の待ち時間を、ここ1か所にまとめる（M4 の演出の入口）。
// ゲームの数値ではなく、見せ方の長さ（ミリ秒）。ゲームのルールは持たない。DOM に触らない（node からも読める）。
//
//   Dopa.ui.timing.wait(name, opts)  その場面の待ち時間（ミリ秒。下の表 × 倍率）。知らない名前は例外。
//                                    opts（省略可。T-404）が { hold: true } で、場面が HOLD_SCENES にあれば HOLD_RATE もかける
//   Dopa.ui.timing.after(name, fn, opts)  待ち時間のあとに fn を1回呼ぶ。戻り値は取り消しの関数（呼ぶと fn は呼ばれない）。
//                                    opts は wait と同じ（T-404）
//   Dopa.ui.timing.HOLD_RATE         押しっぱなし（Dopa.ui.game.holding()）のあいだの待ち時間の倍率 0.5（D-100 (4)。T-404）
//   Dopa.ui.timing.holdNames()       HOLD_RATE をかける場面の名前の一覧（T-404）
//   Dopa.ui.timing.setScale(k)       待ち時間の倍率（既定 1）。テストで短くする口（0 で、次の一巡りですぐ）。
//                                    e2e は page.evaluate(() => Dopa.ui.timing.setScale(0)) のように使う
//   Dopa.ui.timing.scale()           いまの倍率
//   Dopa.ui.timing.names()           場面の名前の一覧
//   Dopa.ui.timing.reduced()         動きを減らす設定（prefers-reduced-motion: reduce）か。node では false
//   Dopa.ui.timing.table()           表の値そのもの { 場面: { normal, reduced } }（倍率をかけない。reduced がない場面は null。T-401）
//   Dopa.ui.timing.reelBeats()       場面 reels の中の拍の重み { plain, huge }（1本が止まるまでの拍の数。T-401）
//   Dopa.ui.timing.guard(name, opts, fn)  連打の守り（T-702。D-188 (2)）。呼んだ時から数え始め、守りが明けたかを返す関数を返す
//                                    （明けるまで偽、明けたら真）。fn（省略可。T-720）があれば、明けた時に1回呼ぶ（守りなしなら、その場で）。長さは下の GUARDS。opts が { hold: true } なら HOLD_RATE をかける。
//                                    倍率は 1 までしかかけない（待ち時間を延ばすテストで、押せない時間まで延ばさない。0 なら守りなし）。
//                                    動きを減らす設定でも短くしない（決着の字を読む時間なので）
//     verdict : 決着の守り。試合の決着（勝敗の字）が出てから、主ボタン「次へ」が見えて先へ進めるようになるまで（T-720）
//     enter   : 入れ替わりの守り。別の画面から替わってから、練習・試合の主ボタンと、試合の「スキップ」を受け付けるまで
//     halt    : 止め切ってからの守り（T-720。D-195 (3)）。練習のリールが止まり終えてから、主ボタンで先へ進めるようになるまで。
//     notice  : 知らせ・選ぶ画面と結果カードの守り（T-719。D-189 (3)）。描いてから、その画面のタップを受け付けるまで（画面の一覧は
//               src/ui/game.js の NOTICES。止まって読む画面なので、呼ぶ側は押しっぱなしでも hold を渡さない）
//     守りのあいだのタップは捨てる（あとで勝手に進まない）。何も押さないときの時間は、守りで変わらない
//
// 場面
//   gymrank  : 序列の発表を出してから、次の局面へ進むまで（docs/backlog.md M2 の PM が決めたこと8。押せばすぐ進む）
//   practice : 練習でスピンを押して止まったリールを見せてから、次の期（か止まる画面）へ進むまで（T-208。押せばすぐ進む）
//   fight    : 試合の結果を見せてから、次の期（か止まる画面）へ進むまで（T-211。アマの大会・ふつうの試合・防衛戦。押せばすぐ進む。
//              王座に挑む試合は自動で進まないので使わない）。ラウンドの行を読むので練習より長い
//   --- 演出の場面（M4。docs/api.md 9節「演出（M4）」。画面と CSS に演出の長さの数を書かず、ここから渡す）---
//   reels    : 止まったリールの7本が順に止まり終えるまで（T-401）。練習の待ち時間 practice は、このあとに数える。
//              7本の止まる間（拍）は、この長さを拍の数で割ったもの。特大以上（config.reel.hugeTierFrom 以上）のリールは
//              溜めて REEL_BEATS.huge 拍、ほかは REEL_BEATS.plain 拍で止まる。最後の1本のあとに1拍おいて終わる
//   zone     : ドパゾーンに入った期（zoneEnter）の、ゾーンに入る光（T-401）。リールが止まり始める前に光る
//              （ゾーンはその期の役の確率を変えるので、原因を先に見せる）
//   round    : 試合のラウンドの行が1行出る間隔（T-402）。行は1Rから順に、この間隔で1行ずつ出て、最後の行のあと1間隔おいて
//              決着（結果）が出る（行の数 × round）。試合の待ち時間 fight は、決着が出て演出が終わってから数える
//   ko       : KO勝ち（config.fight.results の行の ko が真で outcome が win）の、決着の光（T-402）。決着が出てから光り終えるまで
//              T-704 で、試合の舞台（src/ui/ring.js）の動きが見えるだけ長くした（round 300 → 450、ko 1000 → 1750）
//   koLoss   : KO・TKO で負けた試合の、自分が倒れる段（T-704。段の名前は ko のまま。光らせず、音 ko も鳴らさない）。決着が出てから
//              ko より短い：決着の守り verdict と同じ長さで、ふつうの試合の増えを2秒以内にする（D-188 (5)）
//   belt     : 王座戦に勝った期（titleWon）の、ベルトを巻く場面（光を含む。T-407）。決着のあと（KO勝ちなら光 ko のあと。D-113）に
//              出し、この長さで終える。王座に挑む試合は止まる画面なので、このあとは自動で進まない
//   defended : 防衛に成功した期（titleDefended）の、防衛の演出（T-407）。決着のあと（KO勝ちなら光 ko のあと）に出す。
//              試合の待ち時間 fight は、このあとに数える
//   draw     : 選手作成の抽選の結果（boxerCreated）で、体格と初期能力の項目が順に出終えるまで（T-408）。項目は身長・リーチ・
//              適性階級・7能力・総合・特殊能力の順に、この長さを項目の数で割った間隔で1つずつ出る（最後の項目のあと1間隔おいて終わる）
//   genius   : 天才型の選手の、金色の演出（T-408）。項目が出終えたあと（段 draw のあと）、「天才型」の札が金色に光り終えるまで
//   announce : 序列の発表（rankAnnounced）の、立場の札が出るまで（T-408）。序列の発表の待ち時間 gymrank は、このあとに数える。
//              押しっぱなしでも半分にしない（gymrank と同じく読む文があるので。D-117。HOLD_SCENES に入れない）
//   inherit  : 節目のまとめで特殊能力を受け継いだ（perkInherited）ときの、継承の瞬間（先輩の名前と顔。T-408）。止まる画面なので、
//              このあとは自動で進まない
//   doctorStop : ドクターストップ（injury のイベントで effect が retire）の静かな演出（T-409）。画面が静かに沈み、言葉が出て、
//              沈んだ地がもとの静かな見た目に戻るまで。光らせない。止まる画面なので、このあとは自動で進まない
//   honor    : 勇退（retired の ending が honorable）の花道（T-409）。花道の光と花びら、花道の文と引退の形、通算の記録が
//              1行ずつ出終えるまで。止まる画面
//   reveal   : プロテストの合格（proTestResult。受けて合格と免除）の、札の前の溜めから合格の札が出るまで（T-409）。
//              溜めはこの長さの前の部分（CSS の keyframes の割合）。不合格は溜めを置かない（screen-protest.js）。止まる画面
//   rise     : 昇格・ランキング・王座挑戦の声（promoted・challengeOffered）の、札が上がるまで（T-409）。止まる画面
//   stakes   : 大一番の試合（fightStarted.big。王座戦・勝てば昇格・勝てばランカー入り）の、ラウンドの前の予告の段（T-514。D-138 (b)）。
//              相手と懸かるものを大きく出してから、ラウンドの行（段 rounds）に移るまで。音は鳴らさない（D-140 (7)）。
//              押しっぱなしでは半分（HOLD_SCENES。昇格のかかった試合は、半分の長さで見せて流す。D-140 (6)）
//              T-610 から、予告の重ねに対戦カード（戦力・下馬評・攻守体の棒・解説の一言）が入るので、読む分だけ長くした（1400 → 2200）
//   card     : 大一番でないプロの試合の、ラウンドの前の対戦カードの段（T-610。D-142 (6)(7)）。両者の名前・スタイル・戦力・下馬評・
//              攻守体の棒・解説の一言を重ねで出してから、ラウンドの行（段 rounds）に移るまで。音は鳴らさない（D-144 (13)）。
//              動きを減らす設定では 0（段を出さない。画面の対戦カードに同じ値がある）。押しっぱなしでは半分
//   skill    : 自分の必殺技が出たラウンドの、技の名前のカットイン（T-610。D-142 (5)）。その行が出たところで重ね、この長さだけ
//              次の行を待つ。音は鳴らさない（D-144 (13)）。動きを減らす設定では 0（出さない。行の字だけ）。押しっぱなしでは半分
//   演出の場面は、動きを減らす設定では 0（演出を出さず、止まり終えた見た目をすぐ描く）
//
// 押しっぱなし（T-404。docs/api.md 9節「押しっぱなし」。D-100 (4)・D-107・D-108・D-114）：「スピン」を押し続けているあいだ、
// 呼ぶ側は wait(name, { hold: Dopa.ui.game.holding() }) で長さを聞く。HOLD_RATE をかけるかは、ここの HOLD_SCENES だけで決める
// （押しっぱなしの道の待ち時間 practice・fight と、同じ道の演出 reels・zone・round・ko・belt・defended・stakes〔T-514〕）。
// ただし練習の止まったリール（reels・zone・practice）は、続けて回した期だけ hold を渡す（Dopa.ui.game.reelHold(data)。D-118：
// 押し始めで回した期は、指を押したままでも元の長さ）。
// 序列の発表 gymrank は読む文があるので、押しっぱなしでも半分にしない（動きを減らす設定で短くしないのと同じ考え）。その札が出る
// 演出 announce も同じく半分にしない（T-408。D-117 にそろえた。変えるなら HOLD_SCENES に1語足すだけ）。
// 倍率（setScale）と動きを減らす設定の値には、そのうえで HOLD_RATE をかける（0 は 0 のまま）
//
// 動きを減らす設定のときは、REDUCED に値のある場面だけ短くする（T-208 の完了条件7。企画書「prefers-reduced-motion の
// ときは演出を短くする」）。序列の発表は読む文があるので短くしない。試合（T-211）は短くする。倍率（setScale）は、どちらの値にもかける。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  // 場面ごとの待ち時間（ミリ秒）
  const WAITS = {
    gymrank: 1800,
    practice: 1600,
    fight: 2400,
    // 演出（M4）
    reels: 1400,
    zone: 900,
    round: 450,
    ko: 1750,
    koLoss: 800,
    belt: 2400,
    defended: 1400,
    draw: 1800,
    genius: 1600,
    announce: 900,
    inherit: 2400,
    doctorStop: 2600,
    honor: 3000,
    reveal: 1800,
    rise: 1400,
    stakes: 2200,
    card: 1800,
    skill: 1000,
  };

  // 動きを減らす設定のときの待ち時間（ミリ秒）。ない場面は WAITS のまま
  const REDUCED = {
    practice: 600,
    fight: 900,
    // 演出（M4）：動きを減らす設定では出さない
    reels: 0,
    zone: 0,
    round: 0,
    ko: 0,
    koLoss: 0,
    belt: 0,
    defended: 0,
    draw: 0,
    genius: 0,
    announce: 0,
    inherit: 0,
    doctorStop: 0,
    honor: 0,
    reveal: 0,
    rise: 0,
    stakes: 0,
    card: 0,
    skill: 0,
  };

  // 押しっぱなしのあいだの倍率と、それをかける場面（T-404）
  const HOLD_RATE = 0.5;
  // T-514 で、大一番の予告の段 stakes を足した（D-140 (6)：押しっぱなしでは半分の長さで見せて流す。止まるのは今までどおり王座に挑む試合だけ）
  // T-610 で、対戦カードの段 card と必殺技のカットイン skill を足した（同じ試合の道の演出なので、押しっぱなしでは半分）
  const HOLD_SCENES = ['practice', 'fight', 'reels', 'zone', 'round', 'ko', 'koLoss', 'belt', 'defended', 'stakes', 'card', 'skill'];

  // 連打の守り（ミリ秒。T-702・T-719・T-720。上の guard）
  const GUARDS = { verdict: 800, enter: 250, notice: 500, halt: 500 };

  // 場面 reels の中の拍の重み（1本が止まるまでの拍の数。見せ方の比で、ゲームの数値ではない）。
  // plain：特大より下の役、huge：特大以上（config.reel.hugeTierFrom 以上）の役。特大以上は1拍溜めてから止める
  const REEL_BEATS = {
    plain: 1,
    huge: 2,
  };

  function reduced() {
    try {
      return !!(typeof global.matchMedia === 'function' && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (e) {
      return false;
    }
  }

  let factor = 1;

  function wait(name, opts) {
    if (!Object.prototype.hasOwnProperty.call(WAITS, name)) throw new Error('timing: 知らない場面です: ' + name);
    const base = reduced() && Object.prototype.hasOwnProperty.call(REDUCED, name) ? REDUCED[name] : WAITS[name];
    const hold = !!(opts && opts.hold) && HOLD_SCENES.indexOf(name) >= 0;
    return base * factor * (hold ? HOLD_RATE : 1);
  }

  function after(name, fn, opts) {
    let done = false;
    const id = global.setTimeout(() => {
      if (done) return;
      done = true;
      fn();
    }, wait(name, opts));
    return function cancel() {
      if (done) return;
      done = true;
      global.clearTimeout(id);
    };
  }

  // 時計は performance.now（端末の時刻合わせで動かない）
  function guard(name, opts, fn) {
    const clock = global.performance || Date;
    const ms = GUARDS[name] * Math.min(factor, 1) * (opts && opts.hold ? HOLD_RATE : 1);
    const until = clock.now() + ms;
    if (fn) ms ? global.setTimeout(fn, ms) : fn();
    return () => clock.now() >= until;
  }

  function setScale(k) {
    const n = Number(k);
    if (!(n >= 0) || !isFinite(n)) throw new Error('timing: 倍率は0以上の数にしてください: ' + k);
    factor = n;
  }

  function table() {
    const out = {};
    for (const name of Object.keys(WAITS)) {
      out[name] = { normal: WAITS[name], reduced: Object.prototype.hasOwnProperty.call(REDUCED, name) ? REDUCED[name] : null };
    }
    return out;
  }

  ui.timing = {
    wait: wait,
    after: after,
    guard: guard,
    setScale: setScale,
    scale: () => factor,
    names: () => Object.keys(WAITS),
    reduced: reduced,
    table: table,
    reelBeats: () => ({ plain: REEL_BEATS.plain, huge: REEL_BEATS.huge }),
    HOLD_RATE: HOLD_RATE,
    holdNames: () => HOLD_SCENES.slice(),
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
