'use strict';
// 効果音と振動の1か所（M4 の T-403。企画書18節「効果音は Web Audio でその場で鳴らす」、8節「KO勝ちと王座戦の勝利で…
// 対応端末では振動させる」。docs/api.md 9節「効果音と振動」。PO の決定 D-100 (2)(3)）。Dopa.ui.sound。
// 効果音と振動の入口はここだけ。画面と進行は、演出の区切りと主ボタンで play(名前) を呼ぶだけ（鳴らすかはここが決める）。
// 外部の音のファイル、<audio>、data URL の音を使わない。音はその場で発振器（OscillatorNode）と雑音から作る。
// 音の高さ・長さ・振動の型は、このファイルの中（見せ方の値で、ゲームの数値ではない。Dopa.ui.timing と同じ扱い）。
// ゲームのルールは持たない。localStorage には触らない（設定の読み書きは Dopa.ui.storage の readSound・writeSound）。
// 読み込みの順は storage.js のあと、game.js の前（src/ui/order.json）。DOM には触らない（node からも読める。tests/build/sound.test.js）。
//
//   Dopa.ui.sound.NAMES                 効果音の名前の一覧（下の SOUNDS のキー）
//   Dopa.ui.sound.enabled()             いまの設定（音と振動。ページの中で1つ）。最初に聞かれたときに Dopa.ui.storage.readSound() で
//                                       決める（null なら config.sound.initial）
//   Dopa.ui.sound.setEnabled(on)        設定を変え、Dopa.ui.storage.writeSound に書く（戻り値はその結果 'saved'・'seed'・'failed'）。
//                                       書けなくてもページの中の設定は変わる
//   Dopa.ui.sound.play(name)            効果音を1つ鳴らす。鳴らせないときは何もしない（例外も console.error も出さない。
//                                       知らない名前だけは例外）
//   Dopa.ui.sound.vibrate(name)         振動（'ko'：KO勝ち、'title'：王座戦の勝利 の2つだけ。ほかの名前は例外）
//   Dopa.ui.sound.trace()               検査用：読み込みからの play・vibrate の記録の写し [{ type: 'sound' | 'vibrate', name, result }]。
//                                       時刻は入れない。新しいほうから TRACE_MAX 件まで（超えたら古いものから捨てる）
//
// result：'played'（鳴らした・navigator.vibrate に渡した）、'off'（設定が「なし」）、'locked'（最初のタップの前）、
//         'unsupported'（Web Audio・navigator.vibrate がない、作るのに失敗した）。見る順は off → locked → unsupported
// - 設定が「なし」なら、音を作らず（AudioContext を作らない）、振動もしない（1つの切り替えで両方。D-100 (3)）
// - 最初のタップより前は鳴らさない：navigator.userActivation があればその hasBeenActive が偽のあいだ、なければページで最初の
//   pointerdown・keydown の前は、AudioContext を作らず 'locked'（ブラウザの決まり。e2e の guard はこれを「操作なし」に固定する）
// - AudioContext は、鳴らせるようになって最初に鳴らすときに1つだけ作る。止まっている（suspended）ときは、鳴らすときと
//   タップのたびに起こす（resume。iPhone などはタップの中でないと起きないため）
//
// 名前と鳴らす所（T-403 で dev-ui が決めた。M4 の記録で PM が docs/api.md 9節に書く）
//   spin       練習の「スピン」を押したとき（screen-practice.js の spinNow）
//   reel       止まったリールの演出で、リールが1本止まる（止まり方の格 plain。T-401 の段 reels）
//   reelBig    同じく、格 big（config.reel.bigTierFrom 以上）のリールが止まる
//   reelHuge   同じく、格 huge（config.reel.hugeTierFrom 以上。特大）のリールが止まる
//   reelSuper  同じく、格 super（config.reel.superFrom 以上）のリールが止まる
//   zone       ドパゾーンに入る光（T-401 の段 zone）
//   round      試合のラウンドの行が1行出る（ダウンのない行。T-402 の段 rounds）
//   downOpp    相手がダウンした行が出る（自分のダウンが同じ行にあっても、こちら）
//   downOwn    自分だけがダウンした行が出る
//   win        決着が出る（勝ち。KO勝ちの光のないとき。結果の箱の data-tone が win）
//   lose       決着が出る（負け。data-tone が lose）
//   draw       決着が出る（引き分け。data-tone が draw）
//   ko         KO勝ちの光（T-402 の段 ko）。あわせて振動 'ko'
//   belt       王座戦の勝利のベルトの場面（T-407 の段 belt）。あわせて振動 'title'
//   defended   防衛の成功の場面（T-407 の段 defended）
//   toggle     タイトルの「音と振動」を「あり」にしたとき（鳴ることを確かめられるように）
//   --- T-408 で足した（知らせの演出（1）。dev-ui が決めた。M4 の記録で PM が docs/api.md 9節に書く）---
//   drawItem   抽選の結果で、体格と初期能力の項目が1つ出る（screen-created.js の段 draw。試合の引き分けの draw と
//              名前を分けた。D-121）
//   drawDone   項目が出そろった（天才型でない選手の締めくくり。天才型は genius が締めくくり）
//   genius     天才型の金色の演出（screen-created.js の段 genius）
//   announce   序列の発表で、立場の札が出る（screen-gymrank.js の段 announce）
//   inherit    継承の瞬間（screen-milestone.js の段 inherit）
//   演出のない描き方（動きを減らす設定・setScale(0)）でも、進行が描いた画面ではいちばん大事な1音（と振動）を描いたときに鳴らす
//   （練習：いちばん格の大きい止まり方〔とゾーンに入った期は zone〕。試合：belt > defended > ko > 決着の音。
//   抽選の結果：genius か drawDone。序列の発表：announce。継承：inherit）。T-408 の音の振動は足していない（KO勝ちと王座戦の
//   勝利だけ。F7）
//   --- T-409 で足した（知らせの演出（2）。dev-ui が決めた。M4 の記録で PM が docs/api.md 9節に書く）---
//   doctorStop  ドクターストップの静かな演出の始め（screen-injury.js の段 doctorStop）。低く短い1音
//   honor       勇退の花道の始め（screen-honor.js の段 honor）
//   reveal      プロテストの合格（受けて合格・免除）の札が出る時（溜めのあと。screen-protest.js の段 reveal）
//   revealFail  プロテストの不合格（溜めを置かない。進行が描いたときに1回）
//   rise        昇格・ランキング・王座挑戦の声の札が上がる始め（screen-promote.js の段 rise）
//   どれも、進行が描いた画面（きっかけのあるとき）で1回だけ。演出のない描き方（動きを減らす設定・setScale(0)）では描いたときに、
//   演出の途中で押して終えたときは、まだ鳴らしていなければそのときに鳴らす。振動は足していない（KO勝ちと王座戦の勝利だけ。F7）

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  // 全体の音量（0〜1）。端末の音量に掛かる
  const MASTER = 0.5;

  // 音の型。1つの音は、音色の並び。音色は
  //   { wave, f, to, at, len, vol }  発振器（wave：sine・square・triangle・sawtooth。f から to〔省略で f のまま〕へ len 秒で動く）
  //   { noise: 帯の中心の周波数, at, len, vol }  雑音（パンチの当たり・ベルの打ち始め）
  // at は鳴らし始めからの秒、len は長さの秒、vol は大きさ（0〜1）
  const SOUNDS = {
    spin: [{ wave: 'square', f: 220, to: 660, at: 0, len: 0.09, vol: 0.12 }],
    reel: [
      { wave: 'triangle', f: 880, at: 0, len: 0.06, vol: 0.2 },
      { noise: 3000, at: 0, len: 0.03, vol: 0.08 },
    ],
    reelBig: [
      { wave: 'square', f: 660, at: 0, len: 0.07, vol: 0.12 },
      { wave: 'square', f: 990, at: 0.06, len: 0.12, vol: 0.12 },
    ],
    reelHuge: [
      { wave: 'square', f: 523, at: 0, len: 0.08, vol: 0.12 },
      { wave: 'square', f: 659, at: 0.07, len: 0.08, vol: 0.12 },
      { wave: 'square', f: 784, at: 0.14, len: 0.24, vol: 0.13 },
    ],
    reelSuper: [
      { wave: 'square', f: 523, at: 0, len: 0.07, vol: 0.12 },
      { wave: 'square', f: 659, at: 0.06, len: 0.07, vol: 0.12 },
      { wave: 'square', f: 784, at: 0.12, len: 0.07, vol: 0.12 },
      { wave: 'square', f: 1047, at: 0.18, len: 0.36, vol: 0.13 },
      { wave: 'sine', f: 2093, at: 0.18, len: 0.36, vol: 0.06 },
    ],
    zone: [
      { wave: 'sawtooth', f: 200, to: 1200, at: 0, len: 0.5, vol: 0.08 },
      { wave: 'sine', f: 1200, at: 0.4, len: 0.4, vol: 0.12 },
    ],
    round: [
      { wave: 'sine', f: 150, to: 70, at: 0, len: 0.12, vol: 0.35 },
      { noise: 900, at: 0, len: 0.05, vol: 0.12 },
    ],
    downOpp: [
      { wave: 'sine', f: 130, to: 50, at: 0, len: 0.22, vol: 0.45 },
      { noise: 700, at: 0, len: 0.1, vol: 0.18 },
      { wave: 'square', f: 880, at: 0.14, len: 0.12, vol: 0.1 },
    ],
    downOwn: [
      { wave: 'sine', f: 120, to: 45, at: 0, len: 0.26, vol: 0.45 },
      { noise: 500, at: 0, len: 0.12, vol: 0.18 },
      { wave: 'triangle', f: 440, to: 220, at: 0.12, len: 0.3, vol: 0.14 },
    ],
    win: [
      { wave: 'square', f: 523, at: 0, len: 0.1, vol: 0.11 },
      { wave: 'square', f: 659, at: 0.1, len: 0.1, vol: 0.11 },
      { wave: 'square', f: 784, at: 0.2, len: 0.26, vol: 0.12 },
    ],
    lose: [
      { wave: 'triangle', f: 392, to: 330, at: 0, len: 0.25, vol: 0.18 },
      { wave: 'triangle', f: 262, at: 0.24, len: 0.4, vol: 0.18 },
    ],
    draw: [
      { wave: 'triangle', f: 440, at: 0, len: 0.14, vol: 0.18 },
      { wave: 'triangle', f: 440, at: 0.18, len: 0.18, vol: 0.18 },
    ],
    ko: [
      { noise: 2500, at: 0, len: 0.08, vol: 0.2 },
      { wave: 'square', f: 1047, at: 0, len: 0.6, vol: 0.08 },
      { wave: 'square', f: 1319, at: 0, len: 0.6, vol: 0.07 },
      { wave: 'sine', f: 220, at: 0, len: 0.8, vol: 0.25 },
    ],
    belt: [
      { wave: 'square', f: 523, at: 0, len: 0.12, vol: 0.11 },
      { wave: 'square', f: 659, at: 0.12, len: 0.12, vol: 0.11 },
      { wave: 'square', f: 784, at: 0.24, len: 0.12, vol: 0.11 },
      { wave: 'square', f: 1047, at: 0.36, len: 0.8, vol: 0.1 },
      { wave: 'square', f: 1319, at: 0.36, len: 0.8, vol: 0.08 },
      { wave: 'square', f: 1568, at: 0.36, len: 0.8, vol: 0.07 },
    ],
    defended: [
      { wave: 'square', f: 659, at: 0, len: 0.1, vol: 0.11 },
      { wave: 'square', f: 784, at: 0.1, len: 0.1, vol: 0.11 },
      { wave: 'square', f: 988, at: 0.2, len: 0.5, vol: 0.1 },
      { wave: 'square', f: 1319, at: 0.2, len: 0.5, vol: 0.07 },
    ],
    toggle: [{ wave: 'sine', f: 880, at: 0, len: 0.08, vol: 0.2 }],
    // T-408（知らせの演出（1））。抽選の1項目は drawItem（試合の引き分けの draw と分ける。D-121）
    drawItem: [
      { wave: 'triangle', f: 1175, at: 0, len: 0.04, vol: 0.14 },
      { noise: 4000, at: 0, len: 0.02, vol: 0.05 },
    ],
    drawDone: [
      { wave: 'triangle', f: 784, at: 0, len: 0.1, vol: 0.16 },
      { wave: 'triangle', f: 1047, at: 0.08, len: 0.22, vol: 0.16 },
    ],
    genius: [
      { wave: 'sine', f: 1047, at: 0, len: 0.5, vol: 0.12 },
      { wave: 'sine', f: 1319, at: 0.08, len: 0.5, vol: 0.11 },
      { wave: 'sine', f: 1568, at: 0.16, len: 0.5, vol: 0.1 },
      { wave: 'sine', f: 2093, at: 0.24, len: 0.7, vol: 0.09 },
      { wave: 'triangle', f: 2637, at: 0.32, len: 0.6, vol: 0.05 },
    ],
    announce: [
      { wave: 'sine', f: 140, to: 80, at: 0, len: 0.12, vol: 0.3 },
      { noise: 1200, at: 0, len: 0.04, vol: 0.1 },
      { wave: 'triangle', f: 659, at: 0.1, len: 0.3, vol: 0.14 },
    ],
    inherit: [
      { wave: 'sine', f: 392, at: 0, len: 0.9, vol: 0.12 },
      { wave: 'sine', f: 494, at: 0.12, len: 0.8, vol: 0.11 },
      { wave: 'sine', f: 587, at: 0.24, len: 0.8, vol: 0.1 },
      { wave: 'triangle', f: 784, at: 0.36, len: 0.7, vol: 0.08 },
    ],
    // T-409（知らせの演出（2））
    // ドクターストップ：低く短い1音（静かな演出。光らせず、振動しない。企画書9節）
    doctorStop: [{ wave: 'sine', f: 110, to: 98, at: 0, len: 0.45, vol: 0.22 }],
    // 勇退の花道：拍手のような雑音のふくらみと、やわらかい和音
    honor: [
      { noise: 2200, at: 0, len: 0.5, vol: 0.06 },
      { noise: 1800, at: 0.18, len: 0.6, vol: 0.06 },
      { wave: 'sine', f: 523, at: 0.1, len: 1.2, vol: 0.1 },
      { wave: 'sine', f: 659, at: 0.22, len: 1.1, vol: 0.09 },
      { wave: 'sine', f: 784, at: 0.34, len: 1.0, vol: 0.08 },
    ],
    // プロテストの合格の札が出る（溜めのあと。受けて合格・免除）
    reveal: [
      { noise: 900, at: 0, len: 0.06, vol: 0.16 },
      { wave: 'square', f: 659, at: 0.02, len: 0.12, vol: 0.1 },
      { wave: 'square', f: 988, at: 0.12, len: 0.4, vol: 0.1 },
      { wave: 'square', f: 1319, at: 0.12, len: 0.4, vol: 0.06 },
    ],
    // プロテストの不合格（溜めを置かない。描いたときに低い2音）
    revealFail: [
      { wave: 'triangle', f: 247, at: 0, len: 0.18, vol: 0.16 },
      { wave: 'triangle', f: 196, at: 0.16, len: 0.32, vol: 0.16 },
    ],
    // 昇格・ランキング・王座挑戦の声で、札が上がる（上がっていく分散和音）
    rise: [
      { wave: 'triangle', f: 392, at: 0, len: 0.12, vol: 0.14 },
      { wave: 'triangle', f: 523, at: 0.09, len: 0.12, vol: 0.14 },
      { wave: 'triangle', f: 659, at: 0.18, len: 0.12, vol: 0.14 },
      { wave: 'square', f: 784, at: 0.27, len: 0.36, vol: 0.09 },
    ],
  };

  // 振動の型（ミリ秒。振る・止める・振る…。navigator.vibrate に渡す）
  const VIBRATIONS = {
    ko: [80, 50, 160],
    title: [120, 60, 120, 60, 320],
  };

  // 音の立ち上がり（秒）・消えきる大きさ・止めるまでの余り（秒）・雑音の長さ（秒）
  const ATTACK = 0.008;
  const FLOOR = 0.0001;
  const TAIL = 0.03;
  const NOISE_LEN = 0.5;
  // trace の記録の上限（長く遊んでも増え続けない）
  const TRACE_MAX = 20000;

  const NAMES = Object.keys(SOUNDS);

  let setting = null; // 'on' | 'off'（最初に聞かれたときに決める）
  let touched = false; // userActivation のない端末で、ページで最初の pointerdown・keydown があったか
  let context = null; // AudioContext（1つだけ）
  let master = null;
  let noiseBuffer = null;
  const records = [];

  function initial() {
    try {
      const v = Dopa.config && Dopa.config.sound ? Dopa.config.sound.initial : null;
      return v === 'off' ? 'off' : 'on';
    } catch (e) {
      return 'on';
    }
  }

  function current() {
    if (setting === null) {
      let saved = null;
      try {
        saved = ui.storage && typeof ui.storage.readSound === 'function' ? ui.storage.readSound() : null;
      } catch (e) {
        saved = null;
      }
      setting = saved === 'on' || saved === 'off' ? saved : initial();
    }
    return setting;
  }

  function nav() {
    try {
      return global.navigator || null;
    } catch (e) {
      return null;
    }
  }

  // 最初のタップのあとか（ブラウザの決まり：それまでは音を作らない）
  function activated() {
    try {
      const n = nav();
      const ua = n && n.userActivation;
      if (ua && typeof ua.hasBeenActive === 'boolean') return ua.hasBeenActive;
    } catch (e) {
      // 読めなければ、下のタップの目印で決める
    }
    return touched;
  }

  function note(type, name, result) {
    records.push({ type: type, name: name, result: result });
    if (records.length > TRACE_MAX) records.splice(0, records.length - TRACE_MAX);
    return result;
  }

  // 止まっている AudioContext を起こす（Promise の拒否を外へ出さない）
  function wake() {
    try {
      if (context && context.state === 'suspended' && typeof context.resume === 'function') {
        const p = context.resume();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
    } catch (e) {
      // 起こせなくても続ける
    }
  }

  // AudioContext を1つだけ作る。作れなければ null
  function audio() {
    if (context) return context;
    const Ctor = global.AudioContext || global.webkitAudioContext;
    if (typeof Ctor !== 'function') return null;
    try {
      context = new Ctor();
      master = context.createGain();
      master.gain.value = MASTER;
      master.connect(context.destination);
    } catch (e) {
      context = null;
      master = null;
    }
    return context;
  }

  // 雑音の元（決まった並びの数で作る。鳴らすたびに同じ音）
  function noise(ctx) {
    if (noiseBuffer) return noiseBuffer;
    const length = Math.max(1, Math.floor(ctx.sampleRate * NOISE_LEN));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let x = 0x2545f491;
    for (let i = 0; i < length; i++) {
      x ^= x << 13;
      x ^= x >>> 17;
      x ^= x << 5;
      data[i] = ((x >>> 0) / 0xffffffff) * 2 - 1;
    }
    noiseBuffer = buffer;
    return buffer;
  }

  function envelope(ctx, start, len, vol) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(FLOOR, start);
    g.gain.linearRampToValueAtTime(vol, start + ATTACK);
    g.gain.exponentialRampToValueAtTime(FLOOR, start + len);
    g.connect(master);
    return g;
  }

  function voice(ctx, part, now) {
    const start = now + part.at;
    const g = envelope(ctx, start, part.len, part.vol);
    if (part.noise) {
      const src = ctx.createBufferSource();
      src.buffer = noise(ctx);
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = part.noise;
      src.connect(band);
      band.connect(g);
      src.start(start);
      src.stop(start + part.len + TAIL);
      return;
    }
    const osc = ctx.createOscillator();
    osc.type = part.wave;
    osc.frequency.setValueAtTime(part.f, start);
    if (part.to) osc.frequency.exponentialRampToValueAtTime(part.to, start + part.len);
    osc.connect(g);
    osc.start(start);
    osc.stop(start + part.len + TAIL);
  }

  function play(name) {
    if (!Object.prototype.hasOwnProperty.call(SOUNDS, name)) throw new Error('sound: 知らない効果音です: ' + name);
    try {
      if (current() !== 'on') return note('sound', name, 'off');
      if (!activated()) return note('sound', name, 'locked');
      const ctx = audio();
      if (!ctx) return note('sound', name, 'unsupported');
      wake();
      const now = ctx.currentTime;
      for (const part of SOUNDS[name]) voice(ctx, part, now);
      return note('sound', name, 'played');
    } catch (e) {
      return note('sound', name, 'unsupported');
    }
  }

  function vibrate(name) {
    if (!Object.prototype.hasOwnProperty.call(VIBRATIONS, name)) throw new Error('sound: 知らない振動です: ' + name);
    try {
      if (current() !== 'on') return note('vibrate', name, 'off');
      if (!activated()) return note('vibrate', name, 'locked');
      const n = nav();
      if (!n || typeof n.vibrate !== 'function') return note('vibrate', name, 'unsupported');
      n.vibrate(VIBRATIONS[name].slice());
      return note('vibrate', name, 'played');
    } catch (e) {
      return note('vibrate', name, 'unsupported');
    }
  }

  function setEnabled(on) {
    setting = on ? 'on' : 'off';
    try {
      if (context && setting === 'off' && typeof context.suspend === 'function') {
        const p = context.suspend();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } else if (setting === 'on') wake();
    } catch (e) {
      // 止められなくても設定は変わる
    }
    try {
      return ui.storage && typeof ui.storage.writeSound === 'function' ? ui.storage.writeSound(setting) : 'failed';
    } catch (e) {
      return 'failed';
    }
  }

  // userActivation のない端末のための、最初のタップの目印。タップのたびに、止まっている AudioContext を起こす
  try {
    if (typeof global.addEventListener === 'function') {
      const mark = () => {
        touched = true;
        if (setting !== 'off') wake();
      };
      global.addEventListener('pointerdown', mark, true);
      global.addEventListener('keydown', mark, true);
      // 指を離したときも起こす（T-404）。タッチでは押し始め（pointerdown）はブラウザの「操作」に数えられず、離したとき
      // （pointerup・touchend・click）に数えられる。iPhone などは、止まった AudioContext をそのときにしか起こせない。
      // 「スピン」を押し始めで回すようになったので、押し始めで作った AudioContext をここで起こす（作らない。起こすだけ）
      const lift = () => {
        if (setting !== 'off') wake();
      };
      global.addEventListener('pointerup', lift, true);
      global.addEventListener('touchend', lift, true);
      global.addEventListener('click', lift, true);
    }
  } catch (e) {
    // 目印が付けられなくても遊べる（音は鳴らないまま）
  }

  ui.sound = {
    NAMES: NAMES.slice(),
    enabled: () => current() === 'on',
    setEnabled: setEnabled,
    play: play,
    vibrate: vibrate,
    trace: () => records.map((r) => ({ type: r.type, name: r.name, result: r.result })),
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
