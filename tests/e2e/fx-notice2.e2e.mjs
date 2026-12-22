// 知らせの演出（2）の【動き】のテスト（M4 の T-409 の F9。T-409 の検証の回で書いた。持ち主：e2e）
// 場面 doctorStop（ドクターストップの静かな演出。injury の stop の形）、honor（勇退の花道）、reveal（プロテストの合格の札。protest）、
// rise（昇格・ランキング・王座挑戦の声の札。promote）。docs/backlog.md M4 の F1〜F9 と T-409 の完了条件1〜4、D-100 (1)・D-120・D-121。
// ふだんの撮影（screens.e2e.mjs）は動きを減らす設定のまま。ここでは browser.emulateMedia({ reducedMotion: 'no-preference' }) で
// 演出が動く設定にして、進行が描いた画面の演出を確かめる。基準画像は撮らない（演出の途中の見た目は、draft.fx の見本
// injury:stop-fade・honor:walk・protest:reveal・promote:rise の基準画像を screens.e2e.mjs が見る。見本が動かないことは
// fx.e2e.mjs の fx presets が見る）。
// 音は、記録を始めるときに Dopa.ui.sound.play・vibrate を包んで、名前と時刻を数える（包むのは数えるためだけで、元の物をそのまま呼ぶ）。
//
// (1) fx notice2 timing：wait('doctorStop')・wait('honor')・wait('reveal')・wait('rise') が、演出が動く設定で table() の normal
//     （2600・3000・1800・1400）、動きを減らす設定で table() の reduced（0）で、reduced < normal。4つとも止まる画面なので
//     holdNames() に入らず、wait(…, { hold: true }) が wait(…) と同じ（D-121 (3)）
// (1)・D-120 本物の道（表 NOTICE。?seed= のタイトルから主ボタンだけ〔勇退は titlechoice の「勇退する」〕で、表の所の手前まで
//     ページの中の click で歩き〔待ち時間0〕、そこから演出が動く設定・倍率1にして、本物の入力〔locator の tap〕で押す）：
//   fx notice2 stop：ドクターストップ（シード9。KO負けの試合のあと）。練習の止まったリール → 試合 → injury の寄り道と進み、injury を
//     描いた最初から入れ物（.nt-injury）に data-fx="doctorStop"・data-fx-live（style は --fx-doctor-stop）。DOM は足さない
//     （data-fx-scene がなく、#app の要素の数が演出のない見た目と同じ）。光らない（data-fx-flash がない）・振動しない。
//     wait('doctorStop') ほどで外れ、#app は同じ data を setScale(0) で描いたものと同じ。止まる画面なので data-auto はなく、待っても
//     移らない。音は doctorStop が1つ（injury を描いた時）だけ
//   fx notice2 honor：勇退（シード2 の titlechoice で「勇退する」を2回押す）。honor の入れ物（.nt-honor）に data-fx="honor"、花道の
//     重ね（.hn-walk。data-fx-scene="honor"）が1つ。重ねの下の要素の場所は終わったあとと同じ。wait('honor') ほどで終わり、
//     #app は setScale(0) と同じ。音は honor が1つ（描いた時）
//   fx notice2 protest pass・exempt：合格（受けて合格・免除）。直接（練習のスピンのあと。着いた操作のイベントに proTestResult）と、
//     持ち越し（節目のまとめ・重い怪我の知らせの「次へ」のあと。D-120）。入れ物（.nt-protest）に data-fx="reveal"、溜めの点
//     （.pt-drum。data-fx-scene="reveal"）が札（.pt-stamp）の中に1つ。札の言葉・項目の表の場所はずっと終わったあとと同じ。
//     wait('reveal') ほどで終わり、#app は setScale(0) と同じ。音 reveal は1つで、溜めのあと（wait('reveal') の 0.4 より後、終わりまで）
//   fx notice2 protest fail：不合格（聞かれている不合格の直接・持ち越し、3回目の不合格）。溜めを置かない（D-121 (2)）：data-fx も
//     演出の目印も一度も立たず、音は revealFail が1つだけ
//   fx notice2 promote direct・carried：級の昇格・ランカー入り・王座挑戦の声。直接（スピン → 試合 → promote）と、重い怪我の知らせの
//     「次へ」のあと（持ち越し。D-120）。入れ物（.nt-promote）に data-fx="rise"、札（.pm-badge）の中に光の筋（.pm-lift。
//     data-fx-scene="rise"）が1つ。wait('rise') ほどで終わり、#app は setScale(0) と同じ。音は rise が1つ（描いた時）
//   どの道も：持ち越しの道では、着いた操作の data のイベントにきっかけがない（持ち越しで着いた）。着いた状態は node の道の1つ先。
//   演出のあと、着いた data そのものの描き直し（Dopa.ui.show）では data-fx が立たず音も鳴らない。持ち越しの道では proceed(current)
//   （新しい data）でも立たない（D-120）。そのあと本物の入力で主ボタンを押すと、node の道の2つ先（ドクターストップ・勇退は、同じ状態の
//   まま結果カードへ）
// (2) fx notice2 tap：止まる画面。見本の data（injury:stop・honor・protest・protest:exempt・promote・promote:ranked・promote:challenge）を
//     進行で描き、演出の途中で本物の入力で主ボタンを押すと、演出を終えた見た目（setScale(0) で描いた #app と同じ）にして data-fx を
//     外すだけで画面は移らず、残りを過ぎても動かない。締めくくりの音は1回だけ（reveal は、溜めの途中で押したら押した時に1回、札の
//     言葉が出たあとに押したら増えない）。次の1回で進む（protest・promote は next を1回かけた状態、injury・honor は同じ状態の結果カード）。
//     ページの中で続けて2回 click すると、1回目は移らず演出を終え、2回目で進む
// (3) fx notice2 off：動きを減らす設定（倍率1）と setScale(0)（演出が動く設定）で、見本の data を進行で描いても data-fx も演出の目印も
//     一度も立たず、どちらも同じ #app。締めくくりの音は1つずつ（演出のない描き方でも、進行が描いた画面では描いたときに鳴らす）。
//     演出のない画面（プロテストの不合格・3回目の不合格、重い怪我の知らせ）は、演出が動く設定・倍率1でも立たない
// (4) 見本は動かない：fx.e2e.mjs の fx presets（FX_PRESETS に injury:stop-fade・honor:walk・protest:reveal・promote:rise を足した）
//
// 表 NOTICE（node tests/e2e/seeds/search.mjs --notice で探し、search.mjs の「突き合わせ」が表のとおりかを見る。各テストの先頭でも、
// node でエンジンを歩き直して〔tests/e2e/seeds/primary.mjs の noticeWalk〕表のとおりかを確かめる）。
// at 番目（0 から）の操作は局面 before の画面の主ボタン（honor は寄り道 retire の「勇退する」）で、それで form の画面に着く。
// cue は、着いた操作のイベントにきっかけがある（direct）か、前の操作のきっかけを持ち越して着いた（carried）か
import { test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { PAGE, guard, waitReady } from './support.mjs';
import { engine, noticeWalk, stateAfter } from './seeds/primary.mjs';

const NOTICE = {
  stop: { seed: 7, at: 50, before: 'term', form: 'doctorStop', cue: 'direct' }, // M6 の回18：シード9 → 7
  honor: { seed: 2, detour: 'retire', at: 29, before: 'titleChoice', form: 'honor', cue: 'direct' }, // M5 の回13：T-501 で 39→38（シードはそのまま）。M6 の回18：38→29
  passDirect: { seed: 5, at: 13, before: 'term', form: 'protest:pass', cue: 'direct' },
  passMilestone: { seed: 4, at: 14, before: 'milestone', form: 'protest:pass', cue: 'carried' },
  passInjury: { seed: 21, at: 15, before: 'injury', form: 'protest:pass', cue: 'carried' },
  exemptDirect: { seed: 2, at: 13, before: 'term', form: 'protest:exempt', cue: 'direct' },
  exemptMilestone: { seed: 19, at: 14, before: 'milestone', form: 'protest:exempt', cue: 'carried' }, // M6 の回18：シード1 → 19
  failDirect: { seed: 27, at: 13, before: 'term', form: 'protest:ask', cue: 'direct' },
  failMilestone: { seed: 13, at: 12, before: 'milestone', form: 'protest:ask', cue: 'carried' },
  failInjury: { seed: 13, at: 15, before: 'injury', form: 'protest:ask', cue: 'carried' },
  failLast: { seed: 13, at: 17, before: 'term', form: 'protest:last', cue: 'direct' },
  classDirect: { seed: 3, at: 20, before: 'term', form: 'promote:class', cue: 'direct' },
  classInjury: { seed: 1, at: 20, before: 'injury', form: 'promote:class', cue: 'carried' }, // M6 の回18：シード78 → 1
  rankedDirect: { seed: 1, at: 32, before: 'term', form: 'promote:ranked', cue: 'direct' }, // M6 の回18：18 → 32（シードはそのまま）
  rankedInjury: { seed: 26, at: 28, before: 'injury', form: 'promote:ranked', cue: 'carried' }, // M6 の回18：シード97 → 26
  challengeDirect: { seed: 2, at: 22, before: 'term', form: 'promote:challenge', cue: 'direct' }, // M6 の回18：シード1 → 2
  challengeInjury: { seed: 61, at: 36, before: 'injury', form: 'promote:challenge', cue: 'carried' }, // M6 の回18：シード15 → 61
};
// 選んだわけ（search.mjs --notice の候補から。シード 1〜300 の主ボタンの道）：
// stop：ドクターストップ（30個。どれも試合のあと。試合のない期の練習のドクターストップは主ボタンの道にない）のうち、dev-ui の挙げた 9
// honor：寄り道 retire ができる道の2番目（dev-ui の挙げた 1・2 のうち、through.e2e.mjs の retire と同じ 2）
// プロテスト：それぞれの形（受けて合格・免除・聞かれている不合格・3回目の不合格）と道（直接・節目のまとめのあと・重い怪我の知らせのあと）の
//   いちばん小さいシード。重い怪我の知らせのあとの合格は 21・210 の2つ、不合格は 13 の1つ。3回目の不合格は直接の3つ（13・137・251）だけ
// 昇格：形（class・ranked・challenge）ごとに、直接のいちばん小さいシードと、重い怪我の知らせのあとのいちばん小さいシード
//   （ranked は 97・166・276 の3つ、challenge は 15・20・33・158・188 の5つだけ）
// M6 の回18（T-603〜T-607 で道が変わった）に search.mjs --notice で探し直した。決め方は上のとおり（形と道ごとのいちばん小さいシード）で、
// 表のとおりでなくなった行だけを選び直した（表のまま着く行は変えない）：stop は 9 がドクターストップに着かなくなり、候補（37個）の
// いちばん小さい 7。honor はシード2 のまま操作の番号 29。exemptMilestone は 1 が直接に着くようになり、節目のまとめのあとの 42個の
// いちばん小さい 19。classInjury は 1（19個のいちばん小さい）、rankedDirect はシード1 のまま 32、rankedInjury は 26（8個のいちばん小さい）、
// challengeDirect は 2（1 は王座挑戦の声に着かない）、challengeInjury は 61（6個のいちばん小さい）
const E = engine();
const PHASE_SCREEN = { term: 'practice', titleChoice: 'titlechoice', milestone: 'milestone', injury: 'injury', proTest: 'protest', promote: 'promote', result: 'result' };
// 形ごとの画面・段・入れ物・CSS 変数・重ねのある所・締めくくりの音・音を鳴らす時（start：描いた時、after：溜めのあと）
const FORMS = {
  doctorStop: { screen: 'injury', stage: 'doctorStop', wrap: '.nt-injury', cssVar: '--fx-doctor-stop', scene: null, sound: 'doctorStop', when: 'start' },
  honor: { screen: 'honor', stage: 'honor', wrap: '.nt-honor', cssVar: '--fx-honor', scene: '.nt-honor > .hn-walk', sound: 'honor', when: 'start' },
  pass: { screen: 'protest', stage: 'reveal', wrap: '.nt-protest', cssVar: '--fx-reveal', scene: '.pt-stamp > .pt-drum', sound: 'reveal', when: 'after' },
  rise: { screen: 'promote', stage: 'rise', wrap: '.nt-promote', cssVar: '--fx-rise', scene: '.pm-badge > .pm-lift', sound: 'rise', when: 'start' },
};
const formOf = (form) => (form === 'doctorStop' ? FORMS.doctorStop : form === 'honor' ? FORMS.honor : form.startsWith('promote:') ? FORMS.rise : FORMS.pass);

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const LATE_MS = 1_500; // 演出の長さ・待ち時間の遅れの許し（タイマーの遅れ。テンポは device-check）。fx.e2e.mjs・fx-notice.e2e.mjs と同じ
const SCENES = ['doctorStop', 'honor', 'reveal', 'rise'];
const NORMAL = { doctorStop: 2600, honor: 3000, reveal: 1800, rise: 1400 }; // dev-ui の報告の値（table() とも比べる）
const MARKS = '[data-fx], [data-fx-live], [data-fx-pending], [data-fx-new], [data-fx-scene], [data-fx-flash]';

const motion = (browser) => browser.emulateMedia({ reducedMotion: 'no-preference' });
const problems = (browser) => browser.evaluate(() => window.__dopaProblems || ['記録がない（guard を呼んでいない）']);
const near = (ms, want) => ms >= want - 50 && ms <= want + LATE_MS;
const moves = (log) => {
  const out = [];
  for (const x of log) if (out[out.length - 1] !== x.screen) out.push(x.screen);
  return out;
};
const stagesOf = (rows) => {
  const out = [];
  for (const x of rows) if (x.wrapFx && out[out.length - 1] !== x.wrapFx) out.push(x.wrapFx);
  return out;
};
const stateNow = (browser) => browser.evaluate(() => JSON.stringify(globalThis.Dopa.ui.game.current().state));
const screenNow = (browser) => browser.evaluate(() => document.getElementById('app').getAttribute('data-screen'));

// #app の移り変わりと音を、ページの中で時刻つきで全部記録し始める（演出の段は数百ミリ秒で変わるので、外から読むと見落とす）。
// 音は Dopa.ui.sound.play・vibrate を包んで数える（元の物をそのまま呼ぶ。包むのは1回だけ）
const record = (browser) => browser.evaluate((MARKS) => {
  const D = globalThis.Dopa;
  const app = document.getElementById('app');
  const rec = { log: [], sounds: [], vibes: [], taps: [] };
  const t0 = performance.now();
  if (!D.ui.sound.__n2) {
    const play = D.ui.sound.play;
    const vibrate = D.ui.sound.vibrate;
    D.ui.sound.play = function (name) {
      if (window.__n2) window.__n2.sounds.push({ name, at: Math.round(performance.now() - window.__n2.t0), screen: app.getAttribute('data-screen') });
      return play.apply(this, arguments);
    };
    D.ui.sound.vibrate = function (name) {
      if (window.__n2) window.__n2.vibes.push({ name, at: Math.round(performance.now() - window.__n2.t0), screen: app.getAttribute('data-screen') });
      return vibrate.apply(this, arguments);
    };
    D.ui.sound.__n2 = true;
  }
  // 要素の置き場所（ページの中の位置と大きさ）。アニメーションの transform に左右されないように offset から足し上げる
  // （演出の段で親に position が付いて offsetParent が変わっても、同じ置き場所なら同じ値。fx-notice.e2e.mjs と同じ）
  const box = (n) => {
    let x = n.offsetLeft;
    let y = n.offsetTop;
    for (let q = n.offsetParent; q; q = q.offsetParent) {
      x += q.offsetLeft + q.clientLeft;
      y += q.offsetTop + q.clientTop;
    }
    return [x, y, n.offsetWidth, n.offsetHeight].join(',');
  };
  const NOTICE_SCREENS = ['injury', 'honor', 'protest', 'promote'];
  const PLACED = '.nt > *:not([data-fx-scene]), .nt [data-facts] > *, .pt-stamp > *:not([data-fx-scene]), .pm-badge > *:not([data-fx-scene])';
  const note = () => {
    const now = performance.now(); // 読み始めの時刻（fx-notice.e2e.mjs と同じわけ）
    const screen = app.getAttribute('data-screen');
    const cur = D.ui.game.current();
    const wrap = app.firstElementChild;
    const notice = NOTICE_SCREENS.includes(screen);
    const s = {
      screen,
      phase: cur && cur.state ? cur.state.phase : null,
      fx: Array.from(app.querySelectorAll('[data-fx]')).map((n) => n.getAttribute('data-fx')),
      wrapFx: wrap ? wrap.getAttribute('data-fx') : null,
      wrapClass: wrap ? wrap.className : null,
      live: app.querySelectorAll('[data-fx-live]').length,
      auto: !!app.querySelector('[data-auto]'),
      stop: !!app.querySelector('[data-stop]'),
      style: wrap ? wrap.getAttribute('style') : null,
      marks: app.querySelectorAll(MARKS).length,
      flash: app.querySelectorAll('[data-fx-flash]').length,
      pending: app.querySelectorAll('[data-fx-pending]').length,
      scenes: Array.from(app.querySelectorAll('[data-fx-scene]')).map((n) => n.getAttribute('data-fx-scene')),
      sceneAt: Array.from(app.querySelectorAll('[data-fx-scene]')).map((n) => `${n.parentElement ? n.parentElement.className : '-'}>${n.className}`),
      nodes: notice ? app.querySelectorAll('*').length : null,
      boxes: notice ? Array.from(app.querySelectorAll(PLACED)).map(box).join('|') : null,
    };
    const key = JSON.stringify(s);
    const lastOne = rec.log[rec.log.length - 1];
    if (lastOne && lastOne.key === key) return;
    rec.log.push({ ...s, key, at: Math.round(now - t0), html: s.marks === 0 ? app.outerHTML : null });
  };
  rec.t0 = t0;
  window.__n2 = rec;
  window.__n2Note = note;
  new MutationObserver(note).observe(app, { attributes: true, childList: true, subtree: true, characterData: true });
  document.addEventListener('click', () => rec.taps.push(Math.round(performance.now() - t0)), true);
  return true;
}, MARKS);
const readLog = (browser) => browser.evaluate(() => (window.__n2 ? window.__n2.log : []).map((x) => { const { key, ...rest } = x; return rest; }));
const readSounds = (browser) => browser.evaluate(() => (window.__n2 ? { sounds: window.__n2.sounds.slice(), vibes: window.__n2.vibes.slice(), taps: window.__n2.taps.slice() } : { sounds: [], vibes: [], taps: [] }));
async function waitLog(browser, test, timeoutMs) {
  const until = Date.now() + timeoutMs;
  let log = await readLog(browser);
  while (!test(log) && Date.now() < until) {
    await pause(40);
    log = await readLog(browser);
  }
  return log;
}

// いまの data を控える（proceed で何度でも同じ data から描き直す）
const keepBase = (browser) => browser.evaluate(() => {
  window.__base = globalThis.Dopa.ui.game.current();
  return true;
});
// 控えた data を倍率 scale で進行で描き（screen があれば、その画面へ寄り道する。injury の stop の形）、描いた直後の #app を返す
const proceedBase = (browser, scale, screen = null) => browser.evaluate(({ k, screen }) => {
  const D = globalThis.Dopa;
  D.ui.timing.setScale(k);
  D.ui.game.proceed(window.__base, screen ? { screen } : undefined);
  return document.getElementById('app').outerHTML;
}, { k: scale, screen });
const waits = (browser) => browser.evaluate((names) => Object.fromEntries(names.map((n) => [n, globalThis.Dopa.ui.timing.wait(n)])), SCENES);

// ---- 演出の記録を照らす（進行が描いた、演出のある画面） ----
// f は FORMS の行、wait はその段の長さ、ref は同じ data を setScale(0) で描いた #app（null なら比べない）、snd は readSounds の結果
function checkFx(log, snd, f, wait, ref, where) {
  const rows = log.filter((x) => x.screen === f.screen);
  expect.soft(rows.length > 0, `${where}：${f.screen} を描いていない`).toBe(true);
  if (!rows.length) return null;
  const first = rows[0];
  expect.soft(stagesOf(rows), `${where}：段の順`).toEqual([f.stage]);
  expect.soft(first.wrapFx, `${where}：${f.screen} を描いた最初の段`).toBe(f.stage);
  // 重ねの置き場所：f.scene（'.親 > .重ね'）の親のクラスと重ねのクラス
  const [wantParent, wantScene] = f.scene ? f.scene.split(' > ').map((x) => x.slice(1)) : [null, null];
  const sceneOk = (list) => (f.scene ? list.length === 1 && list.every((t) => {
    const [parent, cls] = t.split('>');
    return parent.split(' ').includes(wantParent) && cls.split(' ').includes(wantScene);
  }) : list.length === 0);
  for (const x of rows.filter((r) => r.wrapFx)) {
    expect.soft({ wrap: x.wrapClass.split(' ').includes(f.wrap.slice(1)), fx: x.fx, live: x.live, auto: x.auto, style: x.style, scenes: x.scenes, sceneAt: sceneOk(x.sceneAt), pending: x.pending, flash: x.flash }, `${where}：段 ${f.stage} の途中（${x.at}ms。重ね ${x.sceneAt.join(',') || 'なし'}）`).toEqual({
      wrap: true, fx: [f.stage], live: 1, auto: false, style: `${f.cssVar}: ${wait}ms`, scenes: f.scene ? [f.stage] : [], sceneAt: true, pending: 0, flash: 0,
    });
  }
  const endIdx = rows.findIndex((x, i) => i > 0 && !x.wrapFx && rows[i - 1].wrapFx);
  const end = endIdx >= 0 ? rows[endIdx] : null;
  expect.soft(!!end, `${where}：data-fx が外れない`).toBe(true);
  if (!end) return null;
  expect.soft({ fx: end.fx, marks: end.marks, live: end.live, style: end.style, auto: end.auto, same: ref === null ? true : end.html === ref }, `${where}：演出が終わった直後`).toEqual({
    fx: [], marks: 0, live: 0, style: null, auto: false, same: true,
  });
  const fxMs = end.at - first.at;
  expect.soft(near(fxMs, wait), `${where}：演出の長さ ${fxMs}ms（${wait}ms から +${LATE_MS}ms 以内のはず）`).toBe(true);
  // 要素の場所は、演出のあいだずっと終わったあとと同じ（伏せても場所は取ってある。重ねは場所を取らない）
  // 置き場所は offsetLeft・offsetTop（整数に丸めた値）を offsetParent ごとに足し上げる。演出の段で札（.pt-stamp・.pm-badge）に position が
  // 付くと、札の中の要素の offsetParent が札に変わり、丸める所が1つ増えるので、同じ置き場所でも足した値が 1px 違うことがある
  // （T-409 の検証の回で確かめた：promote:ranked の札の言葉は、演出のあいだ 38＋札 301＋枠 3＝342、終わったあと 341。
  // getBoundingClientRect の top は演出の前後とも 341.25〔演出の動きのない最初のコマ〕）。だから 1px までの違いは同じ置き場所とみる
  const diff = (x) => {
    const a = x.boxes.split('|');
    const b = end.boxes.split('|');
    if (a.length !== b.length) return `要素の数 ${a.length}（終わったあと ${b.length}）`;
    return a.map((v, i) => {
      const p = v.split(',').map(Number);
      const q = b[i].split(',').map(Number);
      return p.every((n, k) => Math.abs(n - q[k]) <= 1) ? null : `${i}番目 ${v}（終わったあと ${b[i]}）`;
    }).filter(Boolean).join('・');
  };
  expect.soft(rows.filter((x) => x.at <= end.at && diff(x)).map((x) => `${x.at}ms（${x.wrapFx}）：${diff(x)}`), `${where}：要素の場所が終わったあとと違う記録`).toEqual([]);
  // ドクターストップは DOM を足さない（入れ物の ::before だけ）
  if (!f.scene) expect.soft(rows.filter((x) => x.at <= end.at && x.nodes !== end.nodes).map((x) => `${x.at}ms：要素 ${x.nodes}（終わったあと ${end.nodes}）`), `${where}：演出のあいだに要素の数が違う`).toEqual([]);
  // 止まる画面：終わったあとは待っても変わらない
  expect.soft(log.filter((x) => x.at > end.at).map((x) => `${x.at}ms ${x.screen}:${x.wrapFx}`), `${where}：演出が終わったあとに変わったもの（止まる画面）`).toEqual([]);
  // 音：この画面では締めくくりの1音だけ。振動しない
  // （音の時刻は play を呼んだ時。#app の記録の時刻は MutationObserver が読んだ時なので、描いた時の音は数ミリ秒前に出ることがある）
  const own = snd.sounds.filter((s) => s.screen === f.screen);
  expect.soft(own.map((s) => s.name), `${where}：${f.screen} の音`).toEqual([f.sound]);
  expect.soft(snd.vibes.filter((s) => s.screen === f.screen), `${where}：${f.screen} の振動（しない）`).toEqual([]);
  if (own.length === 1) {
    const t = own[0].at - first.at;
    if (f.when === 'start') expect.soft(t >= -50 && t <= 200, `${where}：音 ${f.sound} が描いてから ${t}ms（描いた時のはず）`).toBe(true);
    else expect.soft(t >= wait * 0.4 && t <= wait + LATE_MS, `${where}：音 ${f.sound} が描いてから ${t}ms（溜めのあと：${wait * 0.4}ms より後、${wait + LATE_MS}ms まで）`).toBe(true);
  }
  return end;
}

// ---- 本物の道（表 NOTICE） ----
function plan(key) {
  const c = NOTICE[key];
  const w = noticeWalk(E, c.seed, { detour: c.detour || null });
  const hit = w.notices.find((x) => x.at === c.at && x.before === c.before && x.form === c.form && x.cue === c.cue);
  return {
    ok: !!hit,
    why: hit ? '' : `表 NOTICE.${key}（シード ${c.seed}${c.detour ? `・寄り道 ${c.detour}` : ''}・${c.at} 番目の操作・${c.before} → ${c.form}・${c.cue}）が、node で歩き直した道（${JSON.stringify(w.notices.filter((x) => x.form === c.form))}）にない。node tests/e2e/seeds/search.mjs --notice で選び直す`,
    actions: w.actions,
    target: JSON.stringify(stateAfter(E, c.seed, w.actions, c.at)),
    after1: JSON.stringify(stateAfter(E, c.seed, w.actions, c.at + 1)),
    after2: c.at + 2 <= w.actions.length ? JSON.stringify(stateAfter(E, c.seed, w.actions, c.at + 2)) : null,
  };
}

// 主ボタンだけを（ページの中の click() で）押して、画面 screen で状態が target（JSON の文字）の所に着くまで歩く。待ち時間0。
// 落ち着いた所（data-auto がなく、#app が変わらない）でだけ押す（fx-notice.e2e.mjs の walkToState と同じ。先輩は連れない）
const walkToState = (browser, { target, screen, max = 80 }) => browser.evaluate(async ({ target, screen, max, ms }) => {
  const D = globalThis.Dopa;
  D.ui.timing.setScale(0);
  const app = document.getElementById('app');
  const sleep = (t) => new Promise((r) => setTimeout(r, t));
  const until = performance.now() + ms;
  const shown = (n) => {
    const s = getComputedStyle(n);
    const r = n.getBoundingClientRect();
    return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0;
  };
  const settle = async () => {
    let last = null;
    while (performance.now() < until) {
      const auto = !!app.querySelector('[data-auto]');
      const now = app.outerHTML;
      if (!auto && now === last) return true;
      last = auto ? null : now;
      await sleep(15);
    }
    return false;
  };
  let taps = 0;
  while (performance.now() < until) {
    if (!(await settle())) break;
    const now = app.getAttribute('data-screen');
    const cur = D.ui.game.current();
    if (now === screen && cur && cur.state && JSON.stringify(cur.state) === target) return { ok: true, taps };
    if (now === 'result') return { ok: false, why: `${screen} に着かずに結果カード（${taps} 回押した）`, taps };
    if (taps >= max) return { ok: false, why: `主ボタンを ${taps} 回押しても ${screen} の表の状態に着かない（いま ${now}）`, taps };
    const prim = Array.from(app.querySelectorAll('[data-primary]')).filter(shown);
    if (prim.length !== 1) return { ok: false, why: `${now}：見えている主ボタンが ${prim.length} 個`, taps };
    const before = app.outerHTML;
    prim[0].click();
    taps++;
    while (app.outerHTML === before && performance.now() < until) await sleep(5);
  }
  return { ok: false, why: `時間切れ（${taps} 回押した所）`, taps };
}, { target, screen, max, ms: 60_000 });

// 描いた画面と data を、描いた順に控える（Dopa.ui.show を包む。fx-notice.e2e.mjs と同じ）
const captureShown = (browser) => browser.evaluate(() => {
  const D = globalThis.Dopa;
  if (!window.__n2Shown) {
    const show = D.ui.show;
    D.ui.show = function wrapped(name, data) {
      window.__n2Shown.push({ name, data });
      return show.apply(this, arguments);
    };
  }
  window.__n2Shown = [];
  return true;
});
// 控えた画面のうち name の最初の data のイベントに type があるか（なければ false、画面を描いていなければ null）
const shownHas = (browser, name, type) => browser.evaluate(({ name, type }) => {
  const row = (window.__n2Shown || []).find((x) => x.name === name);
  return row ? (row.data.events || []).some((e) => e && e.type === type) : null;
}, { name, type });

const CUE_TYPE = { 'protest:pass': 'proTestResult', 'protest:exempt': 'proTestResult', 'protest:ask': 'proTestResult', 'protest:last': 'proTestResult', 'promote:class': 'promoted', 'promote:ranked': 'promoted', 'promote:challenge': 'challengeOffered' };

// 表の所の手前まで歩き、演出が動く設定・倍率1にして、本物の入力で押す。着いた画面の演出（と、演出のない形はその画面）が終わるまで待つ。
// 途中で王座に挑む試合（data-stop）に止まったら、演出のあとに本物の入力で「次へ」を押す（数を返す）
async function arriveBy(app, browser, key, p) {
  const c = NOTICE[key];
  const f = formOf(c.form);
  expect(p.ok, p.why).toBe(true);
  await app.open(`${PAGE}?seed=${c.seed}`);
  await waitReady(browser);
  const w = await walkToState(browser, { target: p.target, screen: PHASE_SCREEN[c.before] });
  expect(w.ok, `シード ${c.seed} の ${c.at} 番目の操作の手前（${c.before}）に着かない：${w.why}`).toBe(true);
  await motion(browser);
  await browser.evaluate(() => { globalThis.Dopa.ui.timing.setScale(1); return true; });
  await captureShown(browser);
  await record(browser);
  if (c.detour === 'retire') {
    // 「勇退する」は2回押し（1回目で構え、2回目でかける）
    await browser.locator('#app [data-action="retire"]').tap();
    await pause(150);
    await browser.locator('#app [data-action="retire"]').tap();
  } else {
    await browser.locator('#app [data-primary]').tap();
  }
  const fxForm = !/^protest:(ask|last)$/.test(c.form);
  const until = Date.now() + 40_000;
  let stopTaps = 0;
  for (;;) {
    const log = await readLog(browser);
    const rows = log.filter((x) => x.screen === f.screen);
    if (fxForm && rows.some((x) => x.wrapFx) && !rows[rows.length - 1].wrapFx) break;
    if (!fxForm && rows.length) break;
    if (Date.now() > until) break;
    const last = log[log.length - 1];
    // 王座に挑む試合は止まる画面：演出が終わって落ち着いたら「次へ」を押す
    if (last && last.screen === 'fight' && last.stop && !last.wrapFx && !last.auto && stopTaps < 2) {
      await pause(300);
      const again = (await readLog(browser)).slice(-1)[0];
      if (again && again.screen === 'fight' && !again.wrapFx) {
        await browser.locator('#app [data-primary]').tap();
        stopTaps++;
      }
    }
    await pause(60);
  }
  await pause(fxForm ? 1_000 : (await waits(browser)).reveal + 800); // 止まる画面：待っても移らない（演出のない形は、溜めの長さを過ぎても立たない）
  return { f, stopTaps };
}

// 着いたあとの共通の確かめ：着いた状態、持ち越し、描き直し、主ボタンで node の道の先へ
async function afterArrive(browser, key, p, f, where) {
  const c = NOTICE[key];
  expect.soft((await stateNow(browser)) === p.after1, `${where}：着いた状態が node の道の1つ先と違う`).toBe(true);
  if (CUE_TYPE[c.form]) {
    const has = await shownHas(browser, f.screen, CUE_TYPE[c.form]);
    expect.soft(has, `${where}：着いた操作の data のイベントの ${CUE_TYPE[c.form]}（${c.cue === 'carried' ? '持ち越しなのでない' : '直接なのである'}）`).toBe(c.cue === 'direct');
  }
  // 描き直し：着いた data そのもの（Dopa.ui.show）。持ち越しの道では proceed(current) も（D-120）
  await record(browser);
  const redraw = await browser.evaluate(({ screen, carried }) => {
    const D = globalThis.Dopa;
    const app = document.getElementById('app');
    const cur = D.ui.game.current();
    const look = () => ({ screen: app.getAttribute('data-screen'), fx: app.querySelectorAll('[data-fx]').length, live: app.querySelectorAll('[data-fx-live]').length });
    D.ui.show(screen, cur, null);
    const a = look();
    let b = null;
    if (carried) {
      D.ui.game.proceed(cur);
      b = look();
    }
    return { a, b };
  }, { screen: f.screen, carried: c.cue === 'carried' });
  await pause(400);
  const rlog = await readLog(browser);
  const rsnd = await readSounds(browser);
  expect.soft({ redraw, fx: rlog.filter((x) => x.fx.length || x.live).length, sounds: rsnd.sounds.map((s) => s.name) }, `${where}：描き直し（data-fx が立たず、音も鳴らない）`).toEqual({
    redraw: { a: { screen: f.screen, fx: 0, live: 0 }, b: c.cue === 'carried' ? { screen: f.screen, fx: 0, live: 0 } : null }, fx: 0, sounds: [],
  });
  // 本物の入力で主ボタン：protest・promote は node の道の2つ先、ドクターストップ・勇退は同じ状態のまま結果カードへ
  await browser.locator('#app [data-primary]').tap();
  await pause(400);
  const after = { screen: await screenNow(browser), state: await stateNow(browser) };
  if (c.form === 'doctorStop' || c.form === 'honor') {
    expect.soft({ screen: after.screen, same: after.state === p.after1 }, `${where}：「次へ」で結果カードへ（同じ状態）`).toEqual({ screen: 'result', same: true });
  } else {
    expect.soft(after.state === p.after2, `${where}：主ボタンのあとの状態が node の道の2つ先と違う（いま ${after.screen}）`).toBe(true);
  }
}

// ふつうの道：演出のある形
async function fxRoute(app, browser, key) {
  const c = NOTICE[key];
  const where = `シード ${c.seed} の ${c.before} のあとの ${c.form}（${c.cue === 'carried' ? '持ち越し' : '直接'}）`;
  const p = plan(key);
  const { f } = await arriveBy(app, browser, key, p);
  const log = await readLog(browser);
  const snd = await readSounds(browser);
  const wait = (await waits(browser))[f.stage];
  // 同じ data を setScale(0) で描いた #app（演出のない描き方）。音はこのあと読まない
  await keepBase(browser);
  const ref = await proceedBase(browser, 0, f.screen === 'injury' ? 'injury' : null);
  await browser.evaluate(() => { globalThis.Dopa.ui.timing.setScale(1); return true; });
  checkFx(log, snd, f, wait, ref, where);
  // 演出のない描き方で描き直したので、いまの data は proceed の新しいもの。状態は同じ
  await afterArrive(browser, key, p, f, where);
  return [...(await problems(browser))].map((x) => `${where}：${x}`);
}

// F9 (1)：演出の場面の長さ。動きを減らす設定（e2e の環境）のほうが小さい（0）。table() の値と同じ。押しっぱなしでも半分にしない（D-121 (3)）
test('fx notice2 timing', async ({ app, browser }) => {
  const net = await guard(browser);
  const read = () => browser.evaluate((names) => {
    const t = globalThis.Dopa.ui.timing;
    const tb = t.table();
    return {
      reduced: t.reduced(),
      wait: Object.fromEntries(names.map((n) => [n, t.wait(n)])),
      hold: Object.fromEntries(names.map((n) => [n, t.wait(n, { hold: true })])),
      table: Object.fromEntries(names.map((n) => [n, tb[n] || null])),
      holdNames: t.holdNames(),
    };
  }, SCENES);
  await app.open(`${PAGE}?screen=injury&preset=stop`);
  await waitReady(browser);
  const reduce = await read();
  await motion(browser);
  const full = await read();
  expect.soft(reduce.reduced, 'e2e の環境は動きを減らす設定').toBe(true);
  expect.soft(full.reduced, 'emulateMedia で演出が動く設定').toBe(false);
  for (const n of SCENES) {
    expect.soft(full.table[n], `table().${n}`).toEqual({ normal: NORMAL[n], reduced: 0 });
    expect.soft(full.wait[n], `演出が動く設定の wait('${n}')`).toBe(full.table[n] ? full.table[n].normal : NaN);
    expect.soft(reduce.wait[n], `動きを減らす設定の wait('${n}')`).toBe(full.table[n] ? full.table[n].reduced : NaN);
    expect.soft(reduce.wait[n] < full.wait[n], `wait('${n}')：動きを減らす設定 ${reduce.wait[n]} < 演出が動く設定 ${full.wait[n]}`).toBe(true);
    expect.soft(full.hold[n], `wait('${n}', { hold: true }) は wait('${n}') と同じ（D-121 (3)）`).toBe(full.wait[n]);
  }
  expect.soft(SCENES.filter((n) => full.holdNames.includes(n)), 'holdNames() に入った T-409 の場面').toEqual([]);
  expect.soft([...(await problems(browser)), ...net]).toEqual([]);
});

// F9 (1)・完了条件1：ドクターストップ（試合のあとの injury の寄り道）
test('fx notice2 stop', { timeout: 180_000 }, async ({ app, browser }) => {
  const net = await guard(browser);
  const probs = await fxRoute(app, browser, 'stop');
  expect.soft([...probs, ...net]).toEqual([]);
});

// F9 (1)：勇退の花道（titlechoice の「勇退する」）
test('fx notice2 honor', { timeout: 180_000 }, async ({ app, browser }) => {
  const net = await guard(browser);
  const probs = await fxRoute(app, browser, 'honor');
  expect.soft([...probs, ...net]).toEqual([]);
});

// F9 (1)・D-120：プロテストの受けて合格（直接・節目のまとめのあと・重い怪我の知らせのあと）
test('fx notice2 protest pass', { timeout: 300_000 }, async ({ app, browser }) => {
  const net = await guard(browser);
  const probs = [];
  for (const key of ['passDirect', 'passMilestone', 'passInjury']) probs.push(...(await fxRoute(app, browser, key)));
  expect.soft([...probs, ...net]).toEqual([]);
});

// F9 (1)・D-120・D-121 (2)：免除は合格と同じ溜め（直接・節目のまとめのあと）
test('fx notice2 protest exempt', { timeout: 240_000 }, async ({ app, browser }) => {
  const net = await guard(browser);
  const probs = [];
  for (const key of ['exemptDirect', 'exemptMilestone']) probs.push(...(await fxRoute(app, browser, key)));
  expect.soft([...probs, ...net]).toEqual([]);
});

// D-121 (2)：不合格は溜めを置かない（data-fx が立たず、revealFail を1回）。聞かれている不合格の直接・持ち越し2つと、3回目の不合格
test('fx notice2 protest fail', { timeout: 360_000 }, async ({ app, browser }) => {
  const net = await guard(browser);
  const probs = [];
  for (const key of ['failDirect', 'failMilestone', 'failInjury', 'failLast']) {
    const c = NOTICE[key];
    const where = `シード ${c.seed} の ${c.before} のあとの ${c.form}（${c.cue === 'carried' ? '持ち越し' : '直接'}）`;
    const p = plan(key);
    const { f } = await arriveBy(app, browser, key, p);
    const log = await readLog(browser);
    const snd = await readSounds(browser);
    const rows = log.filter((x) => x.screen === 'protest');
    expect.soft(rows.length > 0, `${where}：protest を描いていない`).toBe(true);
    expect.soft(rows.filter((x) => x.fx.length || x.marks || x.live).map((x) => `${x.at}ms：data-fx [${x.fx.join(',')}]・目印 ${x.marks}`), `${where}：data-fx か演出の目印が立った`).toEqual([]);
    const first = rows.length ? rows[0].at : 0;
    const own = snd.sounds.filter((s) => s.screen === 'protest');
    expect.soft(own.map((s) => s.name), `${where}：protest の音（revealFail が1つ）`).toEqual(['revealFail']);
    if (own.length === 1) expect.soft(Math.abs(own[0].at - first) <= 200, `${where}：revealFail が描いてから ${own[0].at - first}ms（描いた時のはず）`).toBe(true);
    expect.soft(rows.slice(1).map((x) => `${x.at}ms`), `${where}：描いたあとに変わったもの（止まる画面）`).toEqual([]);
    await afterArrive(browser, key, p, f, where);
    probs.push(...(await problems(browser)).map((x) => `${where}：${x}`));
  }
  expect.soft([...probs, ...net]).toEqual([]);
});

// F9 (1)：昇格・ランカー入り・王座挑戦の声（直接。スピン → 試合 → promote）
test('fx notice2 promote direct', { timeout: 360_000 }, async ({ app, browser }) => {
  const net = await guard(browser);
  const probs = [];
  for (const key of ['classDirect', 'rankedDirect', 'challengeDirect']) probs.push(...(await fxRoute(app, browser, key)));
  expect.soft([...probs, ...net]).toEqual([]);
});

// F9 (1)・D-120：重い怪我の知らせの「次へ」で着いた昇格・ランカー入り・王座挑戦の声（持ち越し）
test('fx notice2 promote carried', { timeout: 300_000 }, async ({ app, browser }) => {
  const net = await guard(browser);
  const probs = [];
  for (const key of ['classInjury', 'rankedInjury', 'challengeInjury']) probs.push(...(await fxRoute(app, browser, key)));
  expect.soft([...probs, ...net]).toEqual([]);
});

// ---- 見本の data を進行で描く（F9 (2)(3)） ----
// [見本の道, 寄り道する画面（injury の stop の形）, 形]
const PRESET_FX = [
  ['screen=injury&preset=stop', 'injury', 'doctorStop'],
  ['screen=honor', null, 'honor'],
  ['screen=protest', null, 'pass'],
  ['screen=protest&preset=exempt', null, 'pass'],
  ['screen=promote', null, 'rise'],
  ['screen=promote&preset=ranked', null, 'rise'],
  ['screen=promote&preset=challenge', null, 'rise'],
];

// 見本の data から、主ボタンの次の状態（protest・promote は next をかけたもの、injury・honor は同じ状態）を作る
const peekNext = (browser) => browser.evaluate(() => {
  const D = globalThis.Dopa;
  const cur = D.ui.game.current();
  const next = cur.actions.find((a) => a.type === 'next');
  return { state: JSON.stringify(cur.state), afterNext: next ? JSON.stringify(D.engine.apply(cur.state, next).state) : null };
});

// F9 (2)・完了条件2：止まる画面。演出の途中で押すと演出を終えるだけで、画面は移らない。次の1回で進む
test('fx notice2 tap', { timeout: 300_000 }, async ({ app, browser }) => {
  const net = await guard(browser);
  await motion(browser);
  const probs = [];
  const cases = PRESET_FX.map(([q, s, form]) => [q, s, form, 1 / 3]);
  cases.push(['screen=protest', null, 'pass', 0.8]); // 札の言葉が出たあと（音 reveal が鳴ったあと）に押す
  for (const [query, via, form, part] of cases) {
    const f = FORMS[form];
    const label = `${query.replace('screen=', '').replace('&preset=', ':')}（${Math.round(part * 100)}% で押す）`;
    await app.open(`${PAGE}?${query}`);
    await waitReady(browser);
    await keepBase(browser);
    const ref = await proceedBase(browser, 0, via);
    await keepBase(browser);
    const pn = await peekNext(browser);
    await pause(100);
    await record(browser);
    await proceedBase(browser, 1, via);
    const wait = (await waits(browser))[f.stage];
    await waitLog(browser, (l) => l.length && l[l.length - 1].wrapFx === f.stage, 5_000);
    await pause(Math.round(wait * part));
    await browser.evaluate(() => { window.__n2Note(); return true; });
    const mid = (await readLog(browser)).slice(-1)[0];
    expect.soft(mid.wrapFx, `${label}：押す前の段`).toBe(f.stage);
    const before = (await readSounds(browser)).sounds.map((s) => s.name);
    await browser.locator('#app [data-primary]').tap();
    await pause(100);
    const a1 = (await readLog(browser)).slice(-1)[0];
    expect.soft({ screen: a1.screen, fx: a1.fx, marks: a1.marks, live: a1.live, style: a1.style, scenes: a1.scenes, same: a1.html === ref }, `${label}：途中で押した直後（演出を終えた見た目）`).toEqual({
      screen: f.screen, fx: [], marks: 0, live: 0, style: null, scenes: [], same: true,
    });
    // 残りの長さを全部過ぎても動かない（タイマーが残って段が戻ったり、音が増えたりしない）
    await pause(wait + 500);
    const a2 = await readLog(browser);
    expect.soft(a2.filter((x) => x.at > a1.at).map((x) => `${x.screen}:${x.wrapFx}`), `${label}：押したあと待つあいだに変わったもの`).toEqual([]);
    const snd = await readSounds(browser);
    const names = snd.sounds.map((s) => s.name);
    expect.soft({ names, vibes: snd.vibes.length }, `${label}：音（${f.sound} が1回だけ。押す前に ${before.join(',') || 'なし'}）`).toEqual({ names: [f.sound], vibes: 0 });
    if (form === 'pass') {
      // 溜めの途中で押したら押した時に鳴り、札の言葉が出たあとなら押す前に鳴っている
      expect.soft(before.length, `${label}：押す前の reveal の数`).toBe(part < 0.5 ? 0 : 1);
    }
    // 次の1回で進む
    await browser.locator('#app [data-primary]').tap();
    await pause(300);
    const a3 = await readLog(browser);
    const now = { screen: await screenNow(browser), state: await stateNow(browser) };
    const want = via || form === 'honor' ? { screen: 'result', state: pn.state } : { screen: now.screen, state: pn.afterNext };
    expect.soft({ moves: moves(a3)[0], screen: now.screen, same: now.state === want.state }, `${label}：次の1回で進む（${moves(a3).join(' → ')}）`).toEqual({ moves: f.screen, screen: want.screen, same: true });
    probs.push(...(await problems(browser)).map((x) => `${label}：${x}`));
  }
  // ページの中で続けて2回 click：1回目は移らず演出を終え、2回目で進む
  for (const [query, via, form] of PRESET_FX.filter((x, i) => [0, 1, 2, 4].includes(i))) {
    const f = FORMS[form];
    const label = `${query.replace('screen=', '').replace('&preset=', ':')}（2回 click）`;
    await app.open(`${PAGE}?${query}`);
    await waitReady(browser);
    await keepBase(browser);
    await record(browser);
    await proceedBase(browser, 1, via);
    await waitLog(browser, (l) => l.length && l[l.length - 1].wrapFx === f.stage, 5_000);
    const twice = await browser.evaluate(() => {
      const g = globalThis.Dopa.ui.game;
      const app = document.getElementById('app');
      const b = app.querySelector('[data-primary]');
      const c0 = g.current();
      const s0 = app.getAttribute('data-screen');
      b.click();
      const s1 = { same: app.getAttribute('data-screen') === s0, fx: app.querySelectorAll('[data-fx]').length, stays: g.current() === c0 };
      b.click();
      return { s1, away: app.getAttribute('data-screen') !== s0 };
    });
    expect.soft(twice, `${label}：段 ${f.stage} の途中で続けて2回 click`).toEqual({ s1: { same: true, fx: 0, stays: true }, away: true });
    const names = (await readSounds(browser)).sounds.map((s) => s.name).filter((n) => n === f.sound);
    expect.soft(names.length, `${label}：音 ${f.sound} の数`).toBe(1);
    probs.push(...(await problems(browser)).map((x) => `${label}：${x}`));
  }
  expect.soft([...probs, ...net]).toEqual([]);
});

// F9 (3)：動きを減らす設定（倍率1）と setScale(0)（演出が動く設定）では、進行で描いても data-fx が一度も立たない。どちらも同じ #app。
// 締めくくりの音は1つずつ。演出のない画面（不合格・3回目の不合格・重い怪我の知らせ）は、演出が動く設定・倍率1でも立たない
test('fx notice2 off', { timeout: 300_000 }, async ({ app, browser }) => {
  const net = await guard(browser);
  const probs = [];
  const CASES = [
    ...PRESET_FX.map(([q, via, form]) => [q, via, FORMS[form].screen, FORMS[form].sound, false]),
    ['screen=protest&preset=fail', null, 'protest', 'revealFail', true],
    ['screen=protest&preset=last', null, 'protest', 'revealFail', true],
    ['screen=injury', null, 'injury', null, true],
    ['screen=injury&preset=training', null, 'injury', null, true],
  ];
  for (const [query, via, screen, closing, plain] of CASES) {
    const got = {};
    for (const mode of plain ? ['reduced', 'scale0', 'motion'] : ['reduced', 'scale0']) {
      await browser.emulateMedia({ reducedMotion: mode === 'reduced' ? 'reduce' : 'no-preference' });
      await app.open(`${PAGE}?${query}`);
      await waitReady(browser);
      await keepBase(browser);
      await record(browser);
      const html = await proceedBase(browser, mode === 'scale0' ? 0 : 1, via);
      await pause(NORMAL.honor + 300);
      const log = await readLog(browser);
      const rows = log.filter((x) => x.screen === screen);
      const where = `${query}（${mode === 'reduced' ? '動きを減らす設定・倍率1' : mode === 'scale0' ? 'setScale(0)' : '演出が動く設定・倍率1'}）`;
      expect.soft(rows.length > 0 && rows.every((x) => !x.fx.length && !x.marks && !x.live), `${where}：data-fx か演出の目印が立った`).toBe(true);
      const snd = await readSounds(browser);
      expect.soft({ names: snd.sounds.map((s) => s.name), vibes: snd.vibes.length }, `${where}：締めくくりの音`).toEqual({ names: closing ? [closing] : [], vibes: 0 });
      got[mode] = html;
      probs.push(...(await problems(browser)).map((x) => `${where}：${x}`));
    }
    expect.soft(Object.values(got).every((h) => h === got.reduced), `${query}：${Object.keys(got).join('・')} の #app が違う`).toBe(true);
  }
  expect.soft([...probs, ...net]).toEqual([]);
});
