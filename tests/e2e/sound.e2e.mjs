// 効果音と振動、音と振動の設定の【動き】（M4 の T-403 の完了条件10。T-403 の検証の回で書いた。持ち主：e2e）
// docs/backlog.md M4 の T-403 の【動き】(1)〜(6) と、docs/api.md 8節「音と振動の設定」・9節「効果音と振動」、D-100 (2)(3)・D-089 を
// 確かめる。基準画像は撮らない（見た目は screens.e2e.mjs の title・title:returning・title:sound-off）。
// 音そのものは聞けないので、Dopa.ui.sound.trace() の記録（{ type: 'sound' | 'vibrate', name, result }）と、ページの読み込みの前
// （init script）に包んだ AudioContext（webkitAudioContext）の作られた回数と navigator.vibrate に渡ったものを見る。
// 包むのは数えるためだけで、元の物をそのまま呼ぶ（ない物は足さない。navigator.vibrate のない WebKit ではないまま）。
// 外部への通信は足さない（guard の通信止めのまま）。
//
// - sound toggle round trip（1）：何も付けない URL のタイトルの切り替え（data-action="sound"）は「あり」（data-sound="on"・
//   aria-pressed="true"・文字は config.sound の言葉）。押すと「なし」になり、画面は移らず（主ボタンは「はじめる」のまま）、
//   本物の localStorage の dopaken.v1.sound が 'off'（ほかのキーは書かない）。読み直しても「なし」、遊び方から戻っても「なし」。
//   押し直すと 'on' で、確かめの音 toggle が1つ記録される（guard の「操作なし」なので 'locked'）。読み直しても「あり」
// - sound off（2）：何も付けない URL で「なし」にして読み直し、guard({ active: true })（最初のタップのあと）で1人の選手を結果カード
//   まで遊ぶ（途中の王座戦の KO勝ちの期だけ演出を動かす）。trace() の result はすべて 'off'、AudioContext は一度も作られず、
//   navigator.vibrate は一度も呼ばれない。記録が空でないこと（音と振動の両方）も見る
// - sound locked（3）：?seed= のページ（設定は既定の「あり」）を guard()（操作なし）で同じように遊ぶ。result はすべて 'locked'、
//   AudioContext は作られず、navigator.vibrate は呼ばれない
// - sound played（3 の対照）：同じページを guard({ active: true }) で遊ぶ。音の result は 'played' か 'unsupported'
//   （Web Audio がない端末は 'unsupported' だけ。'played' があれば AudioContext はちょうど1つ）。振動は navigator.vibrate があれば
//   すべて 'played' で、渡った型が sound.js の型（ko [80,50,160]、title [120,60,120,60,320]）、なければすべて 'unsupported'
// - sound seed（4）：本物の dopaken.v1.sound が 'off' でも、?seed= のページは読まず（「あり」で出る）、切り替えても書かない
//   （本物の localStorage が1文字も変わらない）。ページの中では効く（「なし」にしてスピンすると spin が 'off'）。読み直すと「あり」。
//   口の約束（docs/api.md 8節）も見る：?seed= のページの readSound() は null、writeSound() と setEnabled() は 'seed'。
//   あわせて ?screen=title（ページのメモリ。D-089）も本物を読み書きしない
// - sound unavailable broken・denied・full（5）：localStorage が使えないページ（storage.e2e.mjs の storage unavailable と同じ3通り）で、
//   切り替えが「あり」で出て、押すと「なし」・もう一度で「あり」になり、「なし」でスピンすると spin が 'off'。読み直すと既定の「あり」。
//   例外・Promise の拒否・console.error がない
// - (6) 振動の記録（sound locked・sound off・sound played の歩きで見る）：type が 'vibrate' の記録は、試合の画面（fight）の、
//   KO勝ち（プロの試合で config.fight.results の行の ko が真で outcome が win）か王座戦の勝利（titleWon）の期にだけある。
//   演出なし（setScale(0)）の期は titleWon なら ['title']、KO勝ちなら ['ko']。演出を動かした王座戦の KO勝ちの期は ['ko', 'title']。
//   ほかの期（判定勝ち・防衛の判定勝ち・KO負け・王座戦の負け・アマの大会・試合のない期）と、試合の画面の外にはない
// - sound vibrate tap（6 の続き。dev-ui の申し送り）：演出を動かして、自動で進む KO勝ちの試合を段 rounds の途中で「次へ」で進めると、
//   その期の振動は記録されない（残りを出さない）。王座戦の KO勝ちを段 rounds の途中で押して演出を終えると、振動 title と音 belt が
//   1回ずつだけ（ko は鳴らさない）で、待っても増えない
// - sound fight draw（D-121。T-409 の検証の回で足した）：試合の引き分けの決着の音は T-403 の draw、選手作成の抽選の1項目の音は
//   drawItem（T-408 では sound.js の音の表で draw のキーが2つあり、後ろの抽選の音が勝って、試合の引き分けで抽選の短い音が鳴っていた）。
//   シード 3（?seed=3）の主ボタンの道で、選手作成の「決定」を演出が動く設定・倍率1で押し、27 番目の操作（A級10回戦の引き分け）の
//   「スピン」も演出が動く設定・倍率1で押す。音の名前：created の画面では drawItem（項目の数だけ）と drawDone、試合の画面では決着の
//   draw が1つで drawItem は鳴らない（ほかの画面でも draw・drawItem は鳴らない）。最初のタップのあと（guard({ active: true })）で、
//   発振器（createOscillator）の波形と周波数を数え、鳴らせた端末（result が 'played'）では、試合の draw の音色と抽選の drawItem の
//   音色が違うこと（キーが重なれば同じになる）と、試合の draw が Dopa.ui.sound.play('draw') をじかに鳴らした音色と同じことを見る
// どのテストも、開き直す・読み直す前のページの例外・console.error（window.__dopaProblems）を集めて、最後に空であることを見る
//
// シード 2（?seed=2、何も付けない URL ではシードの差し替え）：tests/e2e/seeds/search.mjs と同じ主ボタンだけの道
// （tests/e2e/seeds/primary.mjs の walk）で、シード 1〜300 のうち、王座戦の KO勝ち・王座戦の判定勝ち・王座に挑まない KO勝ち・
// 防衛の KO勝ち・KO負けの全部がある、いちばん小さいシード（gymLeft、操作62回）。期ごとの試合（主ボタンだけの道。スピンの前の期の数）：
//   アマの大会 6期、王座に挑まない KO・TKO勝ち 11・15・17期目、王座戦の負け（TKO負け）16期目、王座戦の判定勝ち 19期目、
//   防衛の KO・TKO勝ち 21・25・26・32期目、防衛戦の KO負け（王座を失う）27期目、王座戦の KO勝ち 29期目（6ラウンド）。
//   シード 1（fx.e2e.mjs の FIGHT_FROM）は KO負けがないので使わない
// M6 の回18（T-603〜T-607 で道が変わった）：シード 2 は防衛の判定勝ちと王座戦の負けを通らなくなった。同じ決め方（シード 1〜300 の
// 主ボタンの道で、下の checkVibrations の試合の種類〔アマ・KO勝ち・王座戦の KO勝ち・判定勝ち・防衛の KO勝ち・判定勝ち・KO負け・
// 王座戦の負け・判定勝ち〕が全部ある、いちばん小さいシード）で 11 にした（gymLeft、操作75回。最初の王座戦の KO勝ちは 49 番目の操作。
// fx.e2e.mjs の FIGHT_FROM と同じ）。上の期ごとの試合の並びはシード 2 のときのもの
import { test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { PAGE, guard, waitReady } from './support.mjs';
import { engine, engineConfig, stateAfter, walk } from './seeds/primary.mjs';

const SEED = 11; // M6 の回18：2 → 11（上のコメント）
const SOUND_KEY = 'dopaken.v1.sound';
const WALK_TAPS = 200; // 主ボタンを押す回数の上限（シード 11 は操作75回で結果カード）
const VIBRATIONS = { ko: [80, 50, 160], title: [120, 60, 120, 60, 320] }; // sound.js の振動の型（api.md 9節に書く値）

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const motion = (browser) => browser.emulateMedia({ reducedMotion: 'no-preference' });
const setScale = (browser, k) => browser.evaluate((n) => globalThis.Dopa.ui.timing.setScale(n), k);
const problems = (browser) => browser.evaluate(() => window.__dopaProblems || ['記録がない（guard を呼んでいない）']);
const trace = (browser) => browser.evaluate(() => globalThis.Dopa.ui.sound.trace());

// ページの読み込みの前に、AudioContext を作った回数（作ろうとした回数。失敗しても数える）と navigator.vibrate に渡ったものを
// window.__dopaDevices に数える。元の物をそのまま呼ぶ。ない物は足さない
const watchDevices = (browser) => browser.addInitScript(() => {
  const w = window;
  const d = { contexts: 0, vibrate: [], has: {} };
  w.__dopaDevices = d;
  for (const name of ['AudioContext', 'webkitAudioContext']) {
    const Orig = w[name];
    if (typeof Orig !== 'function') continue;
    const Counted = class extends Orig {
      constructor(...a) {
        d.contexts += 1;
        super(...a);
      }
    };
    Object.defineProperty(w, name, { value: Counted, configurable: true, writable: true });
  }
  const nav = w.navigator;
  if (typeof nav.vibrate === 'function') {
    const orig = nav.vibrate;
    Object.defineProperty(nav, 'vibrate', {
      value: function (p) {
        d.vibrate.push(Array.isArray(p) ? p.slice() : p);
        return orig.call(nav, p);
      },
      configurable: true,
      writable: true,
    });
  }
  d.has = { audio: typeof (w.AudioContext || w.webkitAudioContext) === 'function', vibrate: typeof nav.vibrate === 'function' };
});
const devices = (browser) => browser.evaluate(() => window.__dopaDevices || null);

// 新しいゲームのシードを決まった値にする（何も付けない URL で使う。storage.e2e.mjs の fixSeed と同じ）
const fixSeed = (browser, seed) => browser.addInitScript((s) => {
  const c = globalThis.crypto;
  const original = c.getRandomValues.bind(c);
  c.getRandomValues = (a) => {
    if (a instanceof Uint32Array && a.length === 1) {
      a[0] = s;
      return a;
    }
    return original(a);
  };
}, seed);

const realStorage = (browser) => browser.evaluate(() => {
  try {
    const out = {};
    for (let i = 0; i < localStorage.length; i += 1) out[localStorage.key(i)] = localStorage.getItem(localStorage.key(i));
    return out;
  } catch (e) {
    return { error: String(e && e.message) };
  }
});
const setReal = (browser, items) => browser.evaluate((kv) => {
  localStorage.clear();
  for (const [k, v] of Object.entries(kv)) localStorage.setItem(k, v);
  return true;
}, items);

// タイトルの切り替えと画面の様子
const lookTitle = (browser) => browser.evaluate(() => {
  const app = document.getElementById('app');
  const D = globalThis.Dopa;
  const t = app.querySelectorAll('[data-action="sound"]');
  const b = t[0] || null;
  const shown = (n) => {
    const s = getComputedStyle(n);
    const r = n.getBoundingClientRect();
    return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0;
  };
  return {
    screen: app.getAttribute('data-screen'),
    toggles: t.length,
    sound: b ? b.getAttribute('data-sound') : null,
    pressed: b ? b.getAttribute('aria-pressed') : null,
    text: b ? b.textContent.replace(/\s+/g, '') : null,
    primaries: Array.from(app.querySelectorAll('[data-primary]')).filter(shown).map((n) => n.getAttribute('data-action')),
    enabled: D.ui.sound.enabled(),
    kind: D.ui.storage.kind(),
  };
});
const words = (browser) => browser.evaluate(() => {
  const s = globalThis.Dopa.config.sound;
  return { on: (s.label + s.states.on).replace(/\s+/g, ''), off: (s.label + s.states.off).replace(/\s+/g, ''), initial: s.initial };
});
// 切り替えの狙い（v は 'on'・'off'）
const titleWant = (w, v) => ({ screen: 'title', toggles: 1, sound: v, pressed: v === 'on' ? 'true' : 'false', text: w[v], primaries: ['start'], enabled: v === 'on' });
const pick = (x) => ({ screen: x.screen, toggles: x.toggles, sound: x.sound, pressed: x.pressed, text: x.text, primaries: x.primaries, enabled: x.enabled });

// 開き直す・読み直すと window.__dopaProblems は空から始まるので、その前に、いまのページの問題（例外・console.error）を probs に集める
const pageProblems = (browser) => browser.evaluate(() => (globalThis.Dopa ? window.__dopaProblems || ['記録がない（guard を呼んでいない）'] : []));
async function open(app, browser, query, probs) {
  if (probs.opened) probs.push(...(await pageProblems(browser))); // 最初に開く前はページがない
  probs.opened = true;
  await app.open(`${PAGE}${query}`);
  await waitReady(browser);
}
async function reload(browser, probs) {
  probs.push(...(await pageProblems(browser)));
  await browser.reload();
  await waitReady(browser);
}

// 切り替えを押して、data-sound が変わるのを待つ
async function toggle(browser, where) {
  const before = (await lookTitle(browser)).sound;
  await browser.locator('#app [data-action="sound"]').tap();
  const until = Date.now() + 5_000;
  let now = await lookTitle(browser);
  while (now.sound === before && Date.now() < until) {
    await pause(50);
    now = await lookTitle(browser);
  }
  expect(now.sound !== before, `${where}：切り替えを押しても data-sound が「${before}」のまま`).toBe(true);
  return now;
}

// #app が変わるたびに、そのときの画面・期・試合の中身と、前の記録からあとに増えた trace() を1件にする（window.__dopaSoundLog）。
// 演出のない描き方の音と振動は画面を描くのと同じ処理の中で、演出の区切りの音と振動は段を変えるのと同じタイマーの中で出るので、
// その処理のあとに来る MutationObserver の知らせで、増えた記録をそのときの画面に結びつける
const recordSound = (browser) => browser.evaluate(() => {
  const D = globalThis.Dopa;
  const app = document.getElementById('app');
  const log = [];
  let seen = D.ui.sound.trace().length;
  const fightOf = (cur) => {
    const evs = (cur && cur.events) || [];
    const s = evs.find((e) => e.type === 'fightStarted');
    const r = evs.find((e) => e.type === 'fightResult');
    if (!s || !r) return null;
    const row = D.config.fight.results.find((x) => x.key === r.result) || {};
    const pro = !!s.opponent;
    return {
      pro,
      result: r.result,
      koWin: pro && row.ko === true && row.outcome === 'win',
      koLoss: pro && row.ko === true && row.outcome === 'loss',
      challenge: D.config.career.titles.some((t) => t.fight === s.kind),
      titleWon: evs.some((e) => e.type === 'titleWon'),
      titleDefended: evs.some((e) => e.type === 'titleDefended'),
      titleLost: evs.some((e) => e.type === 'titleLost'),
    };
  };
  const note = () => {
    const tr = D.ui.sound.trace();
    const recs = tr.slice(seen);
    seen = tr.length;
    const screen = app.getAttribute('data-screen');
    const cur = D.ui.game.current && D.ui.game.current();
    const term = cur && cur.view && cur.view.boxer ? cur.view.boxer.term : null;
    const last = log[log.length - 1];
    if (last && last.screen === screen && last.term === term && !recs.length) return;
    const fi = app.querySelector('.fi');
    log.push({ screen, term, fight: screen === 'fight' ? fightOf(cur) : null, fx: fi ? fi.getAttribute('data-fx') : null, recs });
  };
  note();
  new MutationObserver(note).observe(app, { attributes: true, childList: true, subtree: true, characterData: true });
  window.__dopaSoundLog = log;
  return true;
});
const readSoundLog = (browser) => browser.evaluate(() => window.__dopaSoundLog || []);

// 主ボタンだけを押して歩く（ページの中で。fx.e2e.mjs の walkTo と同じ歩き方。待ち時間0〔setScale(0)〕で、自動で進む所は待つ）。
// want が 'result' なら結果カードまで。'titleWinKo'・'koWin' なら、その期のスピンの前（practice の ready）で止まる：
//   titleWinKo：王座に挑む試合で titleWon があり、KO・TKO勝ちで、ラウンドが2つ以上ある期
//   koWin：王座に挑まないプロの試合（防衛戦でもない）の KO・TKO勝ちで、ラウンドが2つ以上ある期
const walkTo = (browser, want, max = WALK_TAPS) => browser.evaluate(async ({ want, max }) => {
  const D = globalThis.Dopa;
  const fightOf = (evs) => {
    const s = evs.find((e) => e.type === 'fightStarted');
    const r = evs.find((e) => e.type === 'fightResult');
    if (!s || !r || !s.opponent) return null;
    if (evs.filter((e) => e.type === 'fightRound').length < 2) return null;
    const row = D.config.fight.results.find((x) => x.key === r.result) || {};
    return { koWin: row.ko === true && row.outcome === 'win', challenge: D.config.career.titles.some((t) => t.fight === s.kind), evs };
  };
  const PRED = {
    titleWinKo: (evs) => {
      const f = fightOf(evs);
      return !!f && f.koWin && f.challenge && evs.some((e) => e.type === 'titleWon');
    },
    koWin: (evs) => {
      const f = fightOf(evs);
      return !!f && f.koWin && !f.challenge && !evs.some((e) => e.type === 'titleDefended' || e.type === 'titleLost');
    },
  };
  D.ui.timing.setScale(0);
  const app = document.getElementById('app');
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let last = '';
  let still = 0;
  let taps = 0;
  for (let i = 0; i < max * 40; i++) {
    await sleep(15);
    const html = app.innerHTML;
    if (html !== last) {
      last = html;
      still = 0;
      continue;
    }
    if (++still < 3) continue;
    const screen = app.getAttribute('data-screen');
    if (want === 'result' && screen === 'result') return { ok: true, taps };
    const cur = D.ui.game.current();
    const pr = screen === 'practice' ? app.querySelector('.pr[data-step]') : null;
    if (want !== 'result' && pr && pr.getAttribute('data-step') === 'ready') {
      const spin = cur.actions.find((a) => a.type === 'spin');
      if (spin && PRED[want](D.engine.apply(cur.state, spin).events)) return { ok: true, taps, term: cur.view.boxer.term };
    }
    if (app.querySelector('[data-auto]')) continue;
    if (taps >= max) break;
    const b = app.querySelector('[data-primary]');
    if (!b) return { ok: false, why: `主ボタンがない（${screen}）`, taps };
    b.click();
    taps++;
  }
  return { ok: false, why: `主ボタンを ${taps} 回押しても ${want} に着かない`, taps };
}, { want, max });

// ページの中で、いまの trace() の数を読んでからボタンを押す（同じ処理の中なので、そのあいだに記録が増えない）。押す前の数を返す
const pressInPage = (browser, selector) => browser.evaluate((sel) => {
  const n = globalThis.Dopa.ui.sound.trace().length;
  const b = document.querySelector(sel);
  if (!b) return -1;
  b.click();
  return n;
}, selector);

// いまの fight の .fi の段（data-fx）と画面
const fightNow = (browser) => browser.evaluate(() => {
  const app = document.getElementById('app');
  const fi = app.querySelector('.fi');
  return { screen: app.getAttribute('data-screen'), fx: fi ? fi.getAttribute('data-fx') : null, auto: !!app.querySelector('[data-auto]') };
});
async function waitFor(browser, test, timeoutMs, what) {
  const until = Date.now() + timeoutMs;
  let now = await fightNow(browser);
  while (!test(now) && Date.now() < until) {
    await pause(30);
    now = await fightNow(browser);
  }
  expect(test(now), `${what}（いま ${JSON.stringify(now)}）`).toBe(true);
  return now;
}

// 1人の選手を結果カードまで遊ぶ。王座戦の KO勝ちの期（29期目）だけは演出を動かして（倍率1）スピンし、演出が終わるのを待つ。
// recordSound を先に呼んでおく。返すもの：演出を動かした試合の期
async function playCareer(browser, where) {
  const w1 = await walkTo(browser, 'titleWinKo');
  expect(w1.ok, `${where}：王座戦の KO勝ちの期に着かない：${w1.why}`).toBe(true);
  await motion(browser);
  await setScale(browser, 1);
  const before = (await readSoundLog(browser)).length;
  await browser.locator('#app [data-primary][data-action="spin"]').tap();
  // 王座戦は止まる画面：演出（rounds → ko → belt）が終わって data-fx が外れるのを待つ
  await waitFor(browser, (x) => x.screen === 'fight' && x.fx === 'belt', 30_000, `${where}：王座戦の KO勝ちの演出で段 belt に着かない`);
  await waitFor(browser, (x) => x.screen === 'fight' && !x.fx, 30_000, `${where}：王座戦の KO勝ちの演出が終わらない`);
  await pause(300);
  const fxFight = (await readSoundLog(browser)).slice(before).find((x) => x.screen === 'fight');
  // 結果カードまでは、演出が動く設定のまま walkTo（setScale(0)）で歩く。倍率0では T-408 の演出（抽選・序列の発表・継承）も長さ0で
  // 動かないので、止まる画面（継承のある節目のまとめ）でも1回の押しで進む（T-408 の検証の回で確かめた。演出が残っていても、walkTo は
  // 画面が移るまで押し直すので止まらない）
  const w2 = await walkTo(browser, 'result');
  expect(w2.ok, `${where}：結果カードに着かない：${w2.why}`).toBe(true);
  await pause(200);
  return fxFight ? fxFight.term : null;
}

// (6) 振動の記録を、期ごとの試合の中身に照らす。fullTerm は演出を動かした期
function checkVibrations(log, fullTerm, where) {
  const fights = new Map();
  const outside = [];
  for (const x of log) {
    const vib = x.recs.filter((r) => r.type === 'vibrate').map((r) => r.name);
    if (x.screen === 'fight' && x.fight) {
      const key = x.term;
      if (!fights.has(key)) fights.set(key, { term: x.term, fight: x.fight, vib: [] });
      fights.get(key).vib.push(...vib);
    } else if (vib.length) outside.push(`${x.screen}（${x.term}期目）：${vib.join(',')}`);
  }
  expect.soft(outside, `${where}：試合の画面の外の振動`).toEqual([]);
  const wantOf = (f, full) => (f.titleWon ? (full && f.koWin ? ['ko', 'title'] : ['title']) : f.koWin ? ['ko'] : []);
  const bad = [];
  const kinds = { amateur: 0, koWin: 0, titleKo: 0, titleDecision: 0, defendKo: 0, defendDecision: 0, koLoss: 0, challengeLost: 0, decisionWin: 0 };
  for (const { term, fight: f, vib } of fights.values()) {
    const want = wantOf(f, term === fullTerm);
    if (vib.join() !== want.join()) bad.push(`${term}期目（${f.pro ? 'プロ' : 'アマ'}・${f.result}${f.titleWon ? '・titleWon' : ''}${f.titleDefended ? '・titleDefended' : ''}${f.titleLost ? '・titleLost' : ''}）：振動 [${vib.join(',')}]（[${want.join(',')}] のはず）`);
    if (!f.pro) kinds.amateur++;
    else if (f.titleWon) f.koWin ? kinds.titleKo++ : kinds.titleDecision++;
    else if (f.titleDefended) f.koWin ? kinds.defendKo++ : kinds.defendDecision++;
    else if (f.koWin) kinds.koWin++;
    else if (f.challenge && !f.titleWon) kinds.challengeLost++;
    else if (!f.koLoss && f.result === 'decisionWin') kinds.decisionWin++;
    if (f.koLoss) kinds.koLoss++;
  }
  expect.soft(bad, `${where}：期ごとの振動の記録`).toEqual([]);
  // 歩いた道が、上のコメントのシード 2 の試合を全部通ったか（どの種類も1つ以上。演出を動かした期は王座戦の KO勝ち）
  const missing = Object.entries(kinds).filter(([, n]) => n === 0).map(([k]) => k);
  expect.soft(missing, `${where}：通らなかった試合の種類（${JSON.stringify(kinds)}）`).toEqual([]);
  const full = fullTerm === null ? null : fights.get(fullTerm);
  expect.soft(!!full && full.fight.titleWon && full.fight.koWin, `${where}：演出を動かした期（${fullTerm}）が王座戦の KO勝ちでない`).toBe(true);
  const vibCount = [...fights.values()].reduce((n, x) => n + x.vib.length, 0);
  return { fights: fights.size, vibCount, kinds };
}

// ---- 【動き】(1)：何も付けない URL で切り替え → 読み直しても残る ----
test('sound toggle round trip', { timeout: 120_000 }, async ({ app, browser }) => {
  const net = await guard(browser);
  const probs = [];
  await open(app, browser, '', probs);
  await setReal(browser, {});
  await reload(browser, probs);
  const w = await words(browser);
  expect.soft(w.initial, 'config.sound.initial').toBe('on');
  const t0 = await lookTitle(browser);
  expect.soft({ ...pick(t0), kind: t0.kind }, '開いた直後（本物の保存。何もない）').toEqual({ ...titleWant(w, 'on'), kind: 'local' });
  expect.soft(await realStorage(browser), '開いた直後の本物の localStorage').toEqual({});

  // 「なし」へ：画面は移らず、本物の dopaken.v1.sound だけが 'off'
  const t1 = await toggle(browser, '1回目');
  expect.soft(pick(t1), '1回目に押したあと').toEqual(titleWant(w, 'off'));
  expect.soft(await realStorage(browser), '1回目に押したあとの本物の localStorage').toEqual({ [SOUND_KEY]: 'off' });
  expect.soft(await trace(browser), '「なし」にしたときの記録（音を出さない）').toEqual([]);

  // 読み直しても「なし」
  await reload(browser, probs);
  expect.soft(pick(await lookTitle(browser)), '「なし」で読み直したあと').toEqual(titleWant(w, 'off'));
  // 遊び方から戻っても「なし」（toTitle は titleData の sound）
  await browser.locator('#app [data-action="howto"]').tap();
  await waitFor(browser, (x) => x.screen === 'howto', 5_000, '遊び方が開かない');
  await browser.locator('#app [data-primary][data-action="title"]').tap();
  await waitFor(browser, (x) => x.screen === 'title', 5_000, '遊び方からタイトルへ戻らない');
  expect.soft(pick(await lookTitle(browser)), '遊び方から戻ったタイトル').toEqual(titleWant(w, 'off'));

  // 「あり」へ：本物が 'on'、確かめの音 toggle が1つ（操作なしなので 'locked'）
  const t2 = await toggle(browser, '2回目');
  expect.soft(pick(t2), '2回目に押したあと').toEqual(titleWant(w, 'on'));
  expect.soft(await realStorage(browser), '2回目に押したあとの本物の localStorage').toEqual({ [SOUND_KEY]: 'on' });
  expect.soft(await trace(browser), '「あり」にしたときの記録').toEqual([{ type: 'sound', name: 'toggle', result: 'locked' }]);
  await reload(browser, probs);
  expect.soft(pick(await lookTitle(browser)), '「あり」で読み直したあと').toEqual(titleWant(w, 'on'));
  expect.soft(await realStorage(browser), '読み直したあとの本物の localStorage（読むだけでは変わらない）').toEqual({ [SOUND_KEY]: 'on' });
  expect.soft([...probs, ...(await problems(browser)), ...net]).toEqual([]);
});

// ---- 【動き】(2)：「なし」のとき、遊んでも AudioContext を作らず navigator.vibrate を呼ばない ----
test('sound off', { timeout: 300_000 }, async ({ app, browser }) => {
  const net = await guard(browser, { active: true }); // 最初のタップのあと：止めるのは設定だけ
  const probs = [];
  await watchDevices(browser);
  await fixSeed(browser, SEED);
  await open(app, browser, '', probs);
  await setReal(browser, {});
  await reload(browser, probs);
  const w = await words(browser);
  await toggle(browser, '「なし」へ');
  await reload(browser, probs);
  expect.soft(pick(await lookTitle(browser)), '「なし」で読み直したタイトル').toEqual(titleWant(w, 'off'));
  await recordSound(browser);
  const fullTerm = await playCareer(browser, '「なし」');
  const tr = await trace(browser);
  const d = await devices(browser);
  const results = [...new Set(tr.map((r) => r.result))];
  expect.soft(results, '「なし」で遊んだ記録の result').toEqual(['off']);
  expect.soft({ contexts: d.contexts, vibrate: d.vibrate }, '「なし」で遊んだあとの AudioContext と navigator.vibrate').toEqual({ contexts: 0, vibrate: [] });
  const names = new Set(tr.filter((r) => r.type === 'sound').map((r) => r.name));
  // 歩いた道で必ず通る音（スピン、演出を動かした王座戦の KO勝ちのラウンド、判定勝ち・判定負け、KO勝ち、王座戦の勝利、防衛）
  const missing = ['spin', 'round', 'win', 'lose', 'ko', 'belt', 'defended'].filter((n) => !names.has(n));
  expect.soft(missing, `記録に出なかった音（出たのは ${[...names].join(',')}）`).toEqual([]);
  const v = checkVibrations(await readSoundLog(browser), fullTerm, '「なし」');
  expect.soft(v.vibCount > 0 && tr.filter((r) => r.type === 'vibrate').length === v.vibCount, `振動の記録の数（試合の画面で ${v.vibCount}）`).toBe(true);
  expect.soft([...probs, ...(await problems(browser)), ...net]).toEqual([]);
});

// ---- 【動き】(3)・(6)：最初のタップの前は 'locked' ----
test('sound locked', { timeout: 300_000 }, async ({ app, browser }) => {
  const net = await guard(browser); // 操作なし
  const probs = [];
  await watchDevices(browser);
  await open(app, browser, `?seed=${SEED}`, probs);
  const w = await words(browser);
  expect.soft(pick(await lookTitle(browser)), '?seed= のタイトル（既定の「あり」）').toEqual(titleWant(w, 'on'));
  await toggle(browser, '「なし」へ');
  await toggle(browser, '「あり」へ');
  expect.soft(await trace(browser), '「あり」に戻したときの記録').toEqual([{ type: 'sound', name: 'toggle', result: 'locked' }]);
  await recordSound(browser);
  const fullTerm = await playCareer(browser, '操作なし');
  const tr = await trace(browser);
  const d = await devices(browser);
  expect.soft([...new Set(tr.map((r) => r.result))], '操作なしで遊んだ記録の result').toEqual(['locked']);
  expect.soft({ contexts: d.contexts, vibrate: d.vibrate }, '操作なしで遊んだあとの AudioContext と navigator.vibrate').toEqual({ contexts: 0, vibrate: [] });
  expect.soft(tr.filter((r) => r.type === 'sound').length > 30, `音の記録が少ない（${tr.length} 件）`).toBe(true);
  const v = checkVibrations(await readSoundLog(browser), fullTerm, '操作なし');
  expect.soft(tr.filter((r) => r.type === 'vibrate').length, '振動の記録の数（全部が試合の画面）').toBe(v.vibCount);
  expect.soft([...probs, ...(await problems(browser)), ...net]).toEqual([]);
});

// ---- 【動き】(3) の対照・(6)：最初のタップのあと（guard({ active: true })）は 'played' か 'unsupported' ----
test('sound played', { timeout: 300_000 }, async ({ app, browser }) => {
  const net = await guard(browser, { active: true });
  const probs = [];
  await watchDevices(browser);
  await open(app, browser, `?seed=${SEED}`, probs);
  await recordSound(browser);
  const fullTerm = await playCareer(browser, '操作のあと');
  const tr = await trace(browser);
  const d = await devices(browser);
  const sounds = tr.filter((r) => r.type === 'sound');
  const vibs = tr.filter((r) => r.type === 'vibrate');
  const soundResults = [...new Set(sounds.map((r) => r.result))].sort();
  const vibResults = [...new Set(vibs.map((r) => r.result))].sort();
  expect.soft(sounds.length > 30 && vibs.length > 0, `記録が少ない（音 ${sounds.length}・振動 ${vibs.length}）`).toBe(true);
  // 音：Web Audio がなければ 'unsupported' だけ。あれば 'played'（作るのに失敗した端末は 'unsupported'）で、AudioContext は1つだけ
  if (!d.has.audio) expect.soft({ soundResults, contexts: d.contexts }, 'Web Audio がない：音の result').toEqual({ soundResults: ['unsupported'], contexts: 0 });
  else {
    expect.soft(soundResults.every((x) => x === 'played' || x === 'unsupported'), `音の result が ${soundResults.join(',')}`).toBe(true);
    if (soundResults.includes('played')) expect.soft(d.contexts, '鳴らしたときの AudioContext の数').toBe(1);
  }
  // 振動：navigator.vibrate があればすべて 'played' で、渡った型が sound.js の型。なければすべて 'unsupported'
  if (d.has.vibrate) {
    expect.soft(vibResults, '振動の result').toEqual(['played']);
    expect.soft(d.vibrate, 'navigator.vibrate に渡った型').toEqual(vibs.map((r) => VIBRATIONS[r.name]));
  } else {
    expect.soft({ vibResults, calls: d.vibrate }, 'navigator.vibrate がない：振動の result').toEqual({ vibResults: ['unsupported'], calls: [] });
  }
  const v = checkVibrations(await readSoundLog(browser), fullTerm, '操作のあと');
  expect.soft(vibs.length, '振動の記録の数（全部が試合の画面）').toBe(v.vibCount);
  // 報告のため、この環境で出た result を残す（trace.md に出る）
  console.log(`sound played：Web Audio ${d.has.audio ? 'あり' : 'なし'}・navigator.vibrate ${d.has.vibrate ? 'あり' : 'なし'}、音の result ${soundResults.join(',')}、振動の result ${vibResults.join(',')}、AudioContext ${d.contexts}`);
  expect.soft([...probs, ...(await problems(browser)), ...net]).toEqual([]);
});

// ---- 【動き】(6) の続き：演出の途中で押したとき ----
test('sound vibrate tap', { timeout: 300_000 }, async ({ app, browser }) => {
  const net = await guard(browser);
  const probs = [];
  // (a) 自動で進む KO勝ちの試合：段 rounds の途中で「次へ」→ すぐ次の画面。その期の振動は記録されない
  await open(app, browser, `?seed=${SEED}`, probs);
  const a = await walkTo(browser, 'koWin');
  expect(a.ok, `KO勝ちの期に着かない：${a.why}`).toBe(true);
  await motion(browser);
  await setScale(browser, 2);
  const a0 = (await trace(browser)).length;
  await browser.locator('#app [data-primary][data-action="spin"]').tap();
  await waitFor(browser, (x) => x.screen === 'fight' && x.fx === 'rounds', 30_000, 'KO勝ちの試合の段 rounds に着かない');
  const a1 = await pressInPage(browser, '#app [data-primary][data-action="next"]');
  expect(a1 >= 0, 'KO勝ちの試合に「次へ」がない').toBe(true);
  await waitFor(browser, (x) => x.screen !== 'fight', 5_000, 'KO勝ちの試合で「次へ」を押しても次の画面へ移らない');
  await pause(5_000); // 残りの演出（ラウンド・ko）が出ていたら、この間に記録される
  const aAll = await trace(browser);
  expect.soft(aAll.slice(a0).filter((r) => r.type === 'vibrate'), '自動で進む KO勝ちの試合を途中で進めたときの振動（スピンから）').toEqual([]);
  expect.soft(aAll.slice(a1).filter((r) => r.type === 'sound' && ['round', 'downOpp', 'downOwn', 'win', 'lose', 'draw', 'ko'].includes(r.name)), '自動で進む KO勝ちの試合を途中で進めたあとの試合の音（残りを出さない）').toEqual([]);

  // (b) 王座戦の KO勝ち：段 rounds の途中で押す → 画面は移らず演出を終え、振動 title と音 belt が1回ずつ（ko なし）。待っても増えない
  await open(app, browser, `?seed=${SEED}`, probs);
  const b = await walkTo(browser, 'titleWinKo');
  expect(b.ok, `王座戦の KO勝ちの期に着かない：${b.why}`).toBe(true);
  await motion(browser);
  await setScale(browser, 2);
  await browser.locator('#app [data-primary][data-action="spin"]').tap();
  await waitFor(browser, (x) => x.screen === 'fight' && x.fx === 'rounds', 30_000, '王座戦の段 rounds に着かない');
  // 押す直前の記録の数と押すのを同じ処理の中で行う（段 rounds の音が、数えたあと・押す前に入らないように）
  const b0 = await pressInPage(browser, '#app [data-primary][data-action="next"]');
  expect(b0 >= 0, '王座戦に「次へ」がない').toBe(true);
  await waitFor(browser, (x) => x.screen === 'fight' && !x.fx, 5_000, '王座戦で途中で押しても演出が終わらない');
  await pause(6_000); // 残りの演出（ラウンド・ko・belt）が出ていたら、この間に記録される
  const now = await fightNow(browser);
  expect.soft(now.screen, '王座戦で途中で押したあと（画面は移らない）').toBe('fight');
  const bRecs = (await trace(browser)).slice(b0);
  expect.soft(bRecs.map((r) => `${r.type}:${r.name}`), '王座戦で途中で押したあとの記録（締めくくりの1音と振動 title を1回）').toEqual(['sound:belt', 'vibrate:title']);
  expect.soft([...probs, ...(await problems(browser)), ...net]).toEqual([]);
});

// ---- 【動き】(4)：?seed= のページで切り替えても、本物の dopaken.v1.sound は変わらない ----
test('sound seed', { timeout: 120_000 }, async ({ app, browser }) => {
  const net = await guard(browser);
  const probs = [];
  await open(app, browser, '', probs);
  await setReal(browser, { [SOUND_KEY]: 'off', 'dopaken.v1.last': 'まえの設定' });
  const real = await realStorage(browser);
  const w = await words(browser);
  // ?seed=：本物の 'off' を読まず、既定の「あり」
  await open(app, browser, `?seed=${SEED}`, probs);
  const s0 = await lookTitle(browser);
  expect.soft({ ...pick(s0), kind: s0.kind }, '?seed= のタイトル（本物の「なし」を読まない）').toEqual({ ...titleWant(w, 'on'), kind: 'seed' });
  const s1 = await toggle(browser, '?seed= の1回目');
  expect.soft(pick(s1), '?seed= で1回目に押したあと').toEqual(titleWant(w, 'off'));
  const s2 = await toggle(browser, '?seed= の2回目');
  expect.soft(pick(s2), '?seed= で2回目に押したあと').toEqual(titleWant(w, 'on'));
  expect.soft(await realStorage(browser), '?seed= で2回押したあとの本物の localStorage（変わらない）').toEqual(real);
  // 口の約束（docs/api.md 8節「音と振動の設定」）：?seed= のページでは readSound は null（読まない）、writeSound は 'seed'（書かない）
  expect.soft(await browser.evaluate(() => {
    const st = globalThis.Dopa.ui.storage;
    return { read: st.readSound(), write: st.writeSound('off'), readAfter: st.readSound(), setEnabled: globalThis.Dopa.ui.sound.setEnabled(true) };
  }), '?seed= のページの readSound・writeSound・setEnabled の戻り値').toEqual({ read: null, write: 'seed', readAfter: null, setEnabled: 'seed' });
  // ページの中では効く：「なし」にしてスピンすると spin が 'off'
  await toggle(browser, '?seed= の3回目');
  const t0 = (await trace(browser)).length;
  const r = await walkTo(browser, 'koWin');
  expect(r.ok, `?seed=：最初のスピンの前に着かない：${r.why}`).toBe(true);
  await browser.locator('#app [data-primary][data-action="spin"]').tap();
  await pause(500);
  const spins = (await trace(browser)).slice(t0).filter((x) => x.name === 'spin');
  expect.soft(spins.length > 0 && spins.every((x) => x.result === 'off'), `?seed= で「なし」にして遊んだ spin の記録 ${JSON.stringify(spins.slice(0, 3))}`).toBe(true);
  expect.soft(await realStorage(browser), '?seed= で遊んだあとの本物の localStorage（変わらない）').toEqual(real);
  // 読み直すと既定の「あり」
  await reload(browser, probs);
  expect.soft(pick(await lookTitle(browser)), '?seed= を読み直したタイトル').toEqual(titleWant(w, 'on'));
  // ?screen=title（ページのメモリ。D-089）も本物を読み書きしない
  await open(app, browser, '?screen=title', probs);
  const m0 = await lookTitle(browser);
  expect.soft({ sound: m0.sound, enabled: m0.enabled, kind: m0.kind }, '?screen=title（本物の「なし」を読まない）').toEqual({ sound: 'on', enabled: true, kind: 'memory' });
  await toggle(browser, '?screen=title の1回目');
  await toggle(browser, '?screen=title の2回目');
  expect.soft(await realStorage(browser), '?screen=title で2回押したあとの本物の localStorage（変わらない）').toEqual(real);
  // 何も付けない URL では本物の「なし」のまま
  await open(app, browser, '', probs);
  expect.soft(pick(await lookTitle(browser)), '何も付けない URL のタイトル（本物の「なし」）').toEqual(titleWant(w, 'off'));
  expect.soft([...probs, ...(await problems(browser)), ...net]).toEqual([]);
});

// ---- 【動き】(5)：localStorage が使えなくても切り替えが効き、例外が出ない ----
// storage.e2e.mjs の storage unavailable と同じ3通り（ページの読み込みの前に壊す）
for (const kind of ['broken', 'denied', 'full']) {
  test(`sound unavailable ${kind}`, { timeout: 120_000 }, async ({ app, browser }) => {
    const net = await guard(browser);
    const probs = [];
    await fixSeed(browser, SEED);
    await browser.addInitScript((k) => {
      const fail = (n) => () => {
        throw new DOMException(`わざと使えない（${n}）`, k === 'full' ? 'QuotaExceededError' : 'SecurityError');
      };
      if (k === 'denied') {
        Object.defineProperty(window, 'localStorage', { configurable: true, get: fail('取り出し') });
      } else {
        Storage.prototype.setItem = fail('setItem');
        if (k === 'broken') {
          Storage.prototype.getItem = fail('getItem');
          Storage.prototype.removeItem = fail('removeItem');
        }
      }
    }, kind);
    const where = `localStorage が使えない（${kind}）`;
    await open(app, browser, '', probs);
    const w = await words(browser);
    const t0 = await lookTitle(browser);
    expect.soft({ ...pick(t0), kind: t0.kind }, `${where}：開いた直後`).toEqual({ ...titleWant(w, 'on'), kind: 'local' });
    expect.soft(pick(await toggle(browser, `${where}：1回目`)), `${where}：1回目に押したあと`).toEqual(titleWant(w, 'off'));
    expect.soft(pick(await toggle(browser, `${where}：2回目`)), `${where}：2回目に押したあと`).toEqual(titleWant(w, 'on'));
    expect.soft(pick(await toggle(browser, `${where}：3回目`)), `${where}：3回目に押したあと`).toEqual(titleWant(w, 'off'));
    // 「なし」でスピンすると spin が 'off'
    const before = (await trace(browser)).length;
    const r = await walkTo(browser, 'koWin');
    expect(r.ok, `${where}：KO勝ちの期のスピンの前に着かない：${r.why}`).toBe(true);
    await browser.locator('#app [data-primary][data-action="spin"]').tap();
    await pause(500);
    const spins = (await trace(browser)).slice(before).filter((x) => x.name === 'spin');
    expect.soft(spins.length > 0 && spins.every((x) => x.result === 'off'), `${where}：「なし」で遊んだ spin の記録 ${JSON.stringify(spins.slice(0, 3))}`).toBe(true);
    // 読み直すと既定の「あり」（書けていない）
    await reload(browser, probs);
    expect.soft(pick(await lookTitle(browser)), `${where}：読み直したタイトル`).toEqual(titleWant(w, 'on'));
    expect.soft([...probs, ...(await problems(browser)), ...net], `${where}：例外・console.error・外部への通信`).toEqual([]);
  });
}

// ---- D-121：試合の引き分けの音 draw と、抽選の1項目の音 drawItem ----
// M6 の回18：シード 3 の 27 番目は引き分けでなくなった。シード 1〜300 の主ボタンの道で、プロの試合の引き分けがあるいちばん小さいシード 9
// （39 番目の操作のスピン）にした（node で確かめる）
const DRAW_SEED = 9; // 主ボタンの道の 39 番目の操作（スピン）がプロの試合の引き分け
const DRAW_AT = 39;
test('sound fight draw', { timeout: 180_000 }, async ({ app, browser }) => {
  const net = await guard(browser, { active: true }); // 最初のタップのあと：鳴らせる端末では本当に鳴らす
  const probs = [];
  // 発振器の波形と周波数を数える（元の物をそのまま呼ぶ。ない物は足さない）
  await browser.addInitScript(() => {
    const w = window;
    w.__dopaVoices = [];
    for (const name of ['AudioContext', 'webkitAudioContext']) {
      const C = w[name];
      if (typeof C !== 'function' || !C.prototype || typeof C.prototype.createOscillator !== 'function') continue;
      const orig = C.prototype.createOscillator;
      C.prototype.createOscillator = function () {
        const o = orig.apply(this, arguments);
        const f = o.frequency;
        const set = f.setValueAtTime;
        f.setValueAtTime = function (v) {
          w.__dopaVoices.push(`${o.type}:${v}`);
          return set.apply(this, arguments);
        };
        return o;
      };
    }
  });
  // node の道：DRAW_AT 番目の操作がスピンで、試合の結果の行の outcome が draw
  const E = engine();
  const wk = walk(E, DRAW_SEED);
  const target = stateAfter(E, DRAW_SEED, wk.actions, DRAW_AT);
  const r = E.apply(target, wk.actions[DRAW_AT]);
  const fr = r.events.find((e) => e.type === 'fightResult');
  const row = fr ? engineConfig().fight.results.find((x) => x.key === fr.result) : null;
  expect(!!row && row.outcome === 'draw' && wk.actions[DRAW_AT].type === 'spin', `シード ${DRAW_SEED} の ${DRAW_AT} 番目の操作がスピンで引き分けの試合でない（${fr ? fr.result : 'fightResult なし'}）`).toBe(true);
  await open(app, browser, `?seed=${DRAW_SEED}`, probs);
  // play を包んで、名前・結果・そのとき作った発振器・画面を数える
  await browser.evaluate(() => {
    const D = globalThis.Dopa;
    const play = D.ui.sound.play;
    window.__dopaPlays = [];
    D.ui.sound.play = function (name) {
      const v0 = window.__dopaVoices.length;
      const result = play.apply(this, arguments);
      window.__dopaPlays.push({ name, result, voices: window.__dopaVoices.slice(v0).join(' '), screen: document.getElementById('app').getAttribute('data-screen') });
      return result;
    };
    return true;
  });
  const walkToState = (want, screen) => browser.evaluate(async ({ want, screen }) => {
    const D = globalThis.Dopa;
    D.ui.timing.setScale(0);
    const app = document.getElementById('app');
    const sleep = (t) => new Promise((ok) => setTimeout(ok, t));
    const until = performance.now() + 60_000;
    let taps = 0;
    while (performance.now() < until) {
      let last = null;
      while (performance.now() < until) {
        const auto = !!app.querySelector('[data-auto]');
        const now = app.outerHTML;
        if (!auto && now === last) break;
        last = auto ? null : now;
        await sleep(15);
      }
      const cur = D.ui.game.current();
      if (app.getAttribute('data-screen') === screen && (want === null || JSON.stringify(cur.state) === want)) return { ok: true, taps };
      if (app.getAttribute('data-screen') === 'result' || taps > 80) return { ok: false, why: `${screen} に着かない（${taps} 回押した。いま ${app.getAttribute('data-screen')}）` };
      const b = app.querySelector('[data-primary]');
      if (!b) return { ok: false, why: `主ボタンがない（${app.getAttribute('data-screen')}）` };
      const before = app.outerHTML;
      b.click();
      taps++;
      while (app.outerHTML === before && performance.now() < until) await sleep(5);
    }
    return { ok: false, why: '時間切れ' };
  }, { want, screen });
  // 選手作成の「決定」を演出が動く設定・倍率1で（抽選の演出の drawItem）
  let w = await walkToState(null, 'create');
  expect(w.ok, `選手作成の画面に着かない：${w.why}`).toBe(true);
  await motion(browser);
  await setScale(browser, 1);
  await browser.locator('#app [data-primary][data-action="decide"]').tap();
  await pause(4_500); // 抽選の演出（draw＋genius）が終わるまで
  // 引き分けの期のスピンの前まで歩き、演出が動く設定・倍率1で「スピン」
  w = await walkToState(JSON.stringify(target), 'practice');
  expect(w.ok, `シード ${DRAW_SEED} の ${DRAW_AT} 番目の操作の手前に着かない：${w.why}`).toBe(true);
  await setScale(browser, 1);
  const p0 = await browser.evaluate(() => window.__dopaPlays.length); // ここまでの音（歩いた道のアマの大会などの試合の音も入る）
  await browser.locator('#app [data-primary][data-action="spin"]').tap();
  const until = Date.now() + 30_000;
  let plays = [];
  for (;;) {
    plays = await browser.evaluate(() => window.__dopaPlays.slice());
    const left = plays.slice(p0).some((x) => x.screen === 'fight') && (await browser.evaluate(() => document.getElementById('app').getAttribute('data-screen'))) !== 'fight';
    if (left || Date.now() > until) break;
    await pause(100);
  }
  const fightResult = await browser.evaluate(() => {
    const D = globalThis.Dopa;
    D.ui.timing.setScale(1);
    const before = window.__dopaVoices.length;
    const result = D.ui.sound.play('draw'); // じかに鳴らした draw（比べる元）
    window.__dopaPlays.pop();
    return { result, voices: window.__dopaVoices.slice(before).join(' ') };
  });
  const on = (screen, from = 0) => plays.slice(from).filter((x) => x.screen === screen).map((x) => x.name);
  const items = on('created').filter((n) => n === 'drawItem').length;
  expect.soft({ createdOthers: on('created').filter((n) => n !== 'drawItem' && n !== 'drawDone'), items: items > 0, done: on('created').filter((n) => n === 'drawDone').length }, 'created の音（drawItem が項目の数だけと drawDone。draw は鳴らない）').toEqual({ createdOthers: [], items: true, done: 1 });
  expect.soft({ draw: on('fight', p0).filter((n) => n === 'draw').length, drawItem: on('fight', p0).filter((n) => n === 'drawItem').length }, `引き分けの試合の音（${on('fight', p0).join(',')}）`).toEqual({ draw: 1, drawItem: 0 });
  expect.soft(plays.filter((x) => (x.name === 'draw' && x.screen !== 'fight') || (x.name === 'drawItem' && x.screen !== 'created')).map((x) => `${x.screen}:${x.name}`), 'draw・drawItem がほかの画面で鳴った').toEqual([]);
  // 音色：鳴らせた端末だけ（鳴らせない端末はすべて 'unsupported'）
  const drawPlay = plays.slice(p0).find((x) => x.screen === 'fight' && x.name === 'draw');
  const itemPlay = plays.find((x) => x.name === 'drawItem');
  const results = [...new Set(plays.map((x) => x.result))];
  expect.soft(results.length === 1 && ['played', 'unsupported'].includes(results[0]), `音の result（${results.join(',')}）`).toBe(true);
  if (drawPlay && itemPlay && drawPlay.result === 'played' && itemPlay.result === 'played') {
    expect.soft({ draw: drawPlay.voices !== '', item: itemPlay.voices !== '', differ: drawPlay.voices !== itemPlay.voices, same: drawPlay.voices === fightResult.voices }, `音色（試合の draw：${drawPlay.voices}、抽選の drawItem：${itemPlay.voices}、じかに鳴らした draw：${fightResult.voices}）`).toEqual({ draw: true, item: true, differ: true, same: true });
  }
  expect.soft([...probs, ...(await problems(browser)), ...net]).toEqual([]);
});
