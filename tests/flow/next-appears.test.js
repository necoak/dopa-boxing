'use strict';
// 試合の「次へ」がいつまでも出ない道がないこと（持ち主：qa。T-720。D-195 (3)）。
//
// T-720 で「次へ」は演出のあいだ隠れるので、出し忘れると遊びが止まる。ここでは検査用の1枚を開き、進行が描いた試合で、
// ふつうでない道を通しても「次へ」が出て1回で進み（または自動で進み）、「スキップ」が残らないことを見る：
// - スキップを、対戦カード・予告・ラウンド・KO の光・ベルトの場面の、それぞれの段で押す
// - 演出の途中で画面の大きさが変わる（resize）
// - ほかのアプリへ移って戻る（ページが隠れ、タイマーがまとめて遅れて届く）
// - 動きを減らす設定（スキップはなく、「次へ」は 800ms で出る）
// - 画面を指で押して、試合を30回続けて通す（スキップと「次へ」だけで進む）
// 指は作った PointerEvent と click（本物の指ではない）。時計の遅れは setTimeout の書き換えと、処理の塞ぎで代える。
// Chrome がない環境では skip（合格ではない）。

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const PAGE = path.join(ROOT, 'dist', 'index.test.html');
const SHOT = path.join(ROOT, 'tools', 'shot.mjs');
const NO_CHROME = 2;

// ページの中で動かす。reduced が真なら、動きを減らす設定の側だけを見る。only が真なら、スキップの段だけ（検出力の確かめを短くする）
async function inPage(reduced, only) {
  // 「次へ」は決着から 800ms。出るまでの待ちの上限は、それに時計の遅れの許しを足した値
  const WAIT = 1600;
  const { ui, engine: E, config } = globalThis.Dopa;
  const game = ui.game;
  const app = document.getElementById('app');
  const now = () => performance.now();
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const fails = [];
  const notes = [];
  let done = 0;
  const check = (ok, what) => {
    done++;
    if (!ok) fails.push(what);
  };

  function pick(st, acts) {
    const f = acts.filter((a) => a.type !== 'back' && a.type !== 'quit' && a.type !== 'cancel');
    if (st.phase === 'titleChoice') return f.find((a) => a.choice === 'moveUp') || f.find((a) => a.choice === 'defend') || f[0];
    if (st.phase === 'advice' || st.phase === 'transfer') return f.find((a) => a.yes === false) || f[0];
    if (st.phase === 'proTest') return f.find((a) => a.type === 'answer') ? { type: 'answer', yes: true } : f[0];
    return f[0];
  }
  function find(pred, what) {
    for (let seed = 1; seed <= 600; seed++) {
      for (const mode of config.modes) {
        let st = E.create({ seed });
        for (let n = 0; st.phase !== 'result' && n < 3000; n++) {
          const acts = E.actions(st);
          const res = E.apply(st, st.phase === 'mode' ? acts.find((a) => a.mode === mode.key) : pick(st, acts));
          if (pred(res.events)) return { before: st, res };
          st = res.state;
        }
      }
    }
    throw new Error('目当ての期が見つからない：' + what);
  }
  const get = (ev, type) => ev.find((e) => e.type === type);
  const doctor = (ev) => ev.some((e) => e.type === 'injury' && e.effect === 'retire');
  const fought = (pred) => (ev) => !!get(ev, 'fightStarted') && !doctor(ev) && pred(get(ev, 'fightStarted').kind, ev);
  const koWinTitle = () => find(fought((k, ev) => /^title/.test(k) && !!get(ev, 'titleWon') && get(ev, 'fightResult').result === 'koWin'), '王座戦のKO勝ち');
  const c4 = () => find(fought((k) => k === 'c4'), '4回戦');
  const amateur = () => find(fought((k) => k === 'amateur'), 'アマの大会');

  const top = () => app.firstElementChild;
  const fight = () => (top() && top().classList.contains('fi') ? top() : null);
  const click = (n) => n.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
  const skipIn = (node) => node.querySelector('[data-action="skip"]');
  const nextIn = (node) => node.querySelector('[data-primary]');
  const visible = (n) => !!n && getComputedStyle(n).visibility === 'visible';
  const until = async (test, ms) => {
    const end = now() + ms;
    while (!test() && now() < end) await sleep(20);
    return test();
  };
  async function open(c) {
    game.proceed({ state: c.before, events: [] });
    await sleep(350);
    game.proceed({ state: c.res.state, events: c.res.events }, { screen: 'fight' });
    return fight();
  }
  // 「次へ」が出るのを待ち、「スキップ」が残らないこと・1回で進むことを見る。自動で進んだ試合はそれでよい
  async function finishes(node, label) {
    const stops = node.hasAttribute('data-stop');
    await until(() => !node.isConnected || visible(nextIn(node)), WAIT);
    if (!node.isConnected) return check(!stops, `${label}：止まる画面が勝手に進んだ`);
    check(visible(nextIn(node)), `${label}：「次へ」が出ない`);
    check(!skipIn(node), `${label}：「次へ」が出たのに「スキップ」が残る`);
    click(nextIn(node));
    check(!node.isConnected, `${label}：「次へ」が1回で進まない`);
  }
  // ページが隠れて、ms のあいだ何も動けず（タイマーは戻ってからまとめて届く）、戻る
  function away(ms) {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new Event('blur'));
    const end = now() + ms;
    while (now() < end);
    delete document.visibilityState;
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new Event('focus'));
  }

  if (reduced) {
    check(ui.timing.reduced(), '動きを減らす設定で開いていない');
    for (const [name, c] of [['王座戦', koWinTitle()], ['4回戦', c4()], ['アマの大会', amateur()]]) {
      const node = await open(c);
      const t0 = now();
      check(!skipIn(node), `動きを減らす・${name}：スキップがある`);
      check(!visible(nextIn(node)), `動きを減らす・${name}：描いた直後に「次へ」が見える`);
      await until(() => visible(nextIn(node)), WAIT);
      const at = now() - t0;
      check(at >= 798 && at <= 950, `動きを減らす・${name}：「次へ」が 800ms で出ない（${Math.round(at)}ms）`);
      await finishes(node, `動きを減らす・${name}`);
    }
    return { ok: fails.length === 0, text: fails.length ? '不合格：' + fails.join(' ／ ') : `next-appears(reduced): ${done}件を確かめた` };
  }

  // (1) スキップを、それぞれの段で押す。王座戦の KO 勝ちは card/stakes・rounds・ko・belt を全部通る
  for (const stage of ['stakes', 'rounds', 'ko', 'belt']) {
    const node = await open(koWinTitle());
    await until(() => node.getAttribute('data-fx') === stage && !game.entering(), 20000);
    const b = skipIn(node);
    check(node.getAttribute('data-fx') === stage && !!b, `スキップの段 ${stage}：その段にスキップがない`);
    if (b) click(b);
    check(!node.hasAttribute('data-fx') && !skipIn(node), `スキップの段 ${stage}：演出が終わらない・スキップが残る`);
    await finishes(node, `スキップの段 ${stage}`);
  }
  {
    const node = await open(c4());
    await until(() => node.getAttribute('data-fx') === 'card' && !game.entering(), 5000);
    const b = skipIn(node);
    check(!!b, 'スキップの段 card：スキップがない');
    if (b) click(b);
    await finishes(node, 'スキップの段 card');
  }

  if (only) return { ok: fails.length === 0, text: fails.length ? '不合格：' + fails.join(' ／ ') : `next-appears: ${done}件を確かめた` };

  // (2) 演出の途中で画面の大きさが変わる（resize を何度も送る）。スキップしない道と、する道
  for (const [name, c, press] of [['王座戦', koWinTitle(), false], ['4回戦', c4(), false], ['王座戦のスキップ', koWinTitle(), true]]) {
    const node = await open(c);
    for (let i = 0; i < 8 && node.isConnected; i++) {
      window.dispatchEvent(new Event('resize'));
      await sleep(150);
    }
    if (press && skipIn(node)) click(skipIn(node));
    window.dispatchEvent(new Event('resize'));
    await until(() => !node.isConnected || !node.hasAttribute('data-fx'), 20000);
    window.dispatchEvent(new Event('resize'));
    await finishes(node, `画面の大きさが変わる・${name}`);
  }

  // (3) ほかのアプリへ移って戻る：演出の途中で隠れ、戻るまで何も動けない。戻ったあと、自動で進むか「次へ」が出る
  for (const [name, c] of [['王座戦', koWinTitle()], ['4回戦', c4()]]) {
    const node = await open(c);
    await sleep(600);
    away(11000);
    await until(() => !node.isConnected || !node.hasAttribute('data-fx'), 20000);
    await finishes(node, `隠れて戻る・${name}`);
  }
  // 時計がいつも遅れる端末（タイマーが 700ms まで遅れて届く。順は入れ替わる）
  {
    const real = window.setTimeout;
    let n = 0;
    window.setTimeout = (fn, ms, ...rest) => real.call(window, fn, (ms || 0) + [0, 700, 250, 500][n++ % 4], ...rest);
    for (const [name, c] of [['王座戦', koWinTitle()], ['4回戦', c4()]]) {
      const node = await open(c);
      await until(() => !node.isConnected || !node.hasAttribute('data-fx'), 30000);
      await until(() => !node.isConnected || visible(nextIn(node)), WAIT + 1400);
      await finishes(node, `時計が遅れる・${name}`);
    }
    window.setTimeout = real;
  }

  // (4) 指で押して試合を30回続けて通す。試合は「スキップ」と「次へ」、練習は「スピン」。ほかの画面はエンジンの操作で進める
  {
    let seed = 7;
    const start = () => game.proceed({ state: E.create({ seed: seed++, mode: 'veryEasy' }), events: [] });
    let fights = 0;
    let stops = 0;
    let skipped = 0;
    let seenFight = null;
    let since = 0;
    let steps = 0;
    start();
    const t0 = now();
    while (fights < 30 && now() - t0 < 200000 && steps++ < 20000) {
      await sleep(40);
      const node = top();
      if (fight()) {
        if (seenFight !== node) {
          seenFight = node;
          since = now();
          fights++;
          if (node.hasAttribute('data-stop')) stops++;
        }
        const b = skipIn(node);
        if (b && !game.entering()) {
          click(b);
          skipped++;
        }
        if (visible(nextIn(node))) click(nextIn(node));
        if (node.isConnected && now() - since > 4000) {
          check(false, `30試合：${fights}試合目で「次へ」が出ない・進まない（${node.getAttribute('data-fx')}）`);
          break;
        }
        continue;
      }
      if (node.classList.contains('pr')) {
        const b = app.querySelector('[data-primary]');
        if (game.entering()) continue;
        if (node.getAttribute('data-step') === 'ready') {
          const r = b.getBoundingClientRect();
          const init = { bubbles: true, cancelable: true, pointerId: 9, pointerType: 'touch', button: 0, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 };
          b.dispatchEvent(new PointerEvent('pointerdown', init));
          window.dispatchEvent(new PointerEvent('pointerup', init));
        } else click(b);
        continue;
      }
      const data = game.current();
      if (data.state.phase === 'result') {
        start();
        continue;
      }
      const acts = E.actions(data.state);
      game.act(data, data.state.phase === 'mode' ? acts.find((a) => a.mode === 'veryEasy') : pick(data.state, acts));
    }
    check(fights >= 30, `30試合：${fights}試合までしか進まない（${Math.round((now() - t0) / 1000)}秒。画面 ${app.getAttribute('data-screen')}）`);
    check(skipped >= 10, `30試合：スキップを押せた試合が少ない（${skipped}）`);
    notes.push(`${fights}試合・うち止まる${stops}・スキップ${skipped}`);
  }

  return { ok: fails.length === 0, text: (fails.length ? '不合格：' + fails.join(' ／ ') : `next-appears: ${done}件を確かめた`) + `（${notes.join('、')}）` };
}

async function run(motion, mutate, only) {
  const b = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'build.mjs')], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(b.status, 0, `ビルドできない：${b.stdout}${b.stderr}`);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dopa-next-'));
  try {
    const page = path.join(dir, 'page.html');
    const html = fs.readFileSync(PAGE, 'utf8');
    fs.writeFileSync(page, mutate ? mutate(html) : html);
    const script = path.join(dir, 'eval.js');
    fs.writeFileSync(script, `(${inPage.toString()})(${motion === 'reduce'}, ${!!only})`);
    const log = path.join(dir, 'shot.log');
    const fd = fs.openSync(log, 'w');
    let status;
    try {
      status = await new Promise((resolve, reject) => {
        const args = [SHOT, 'title', '--no-presets', '--no-extra', '--sizes', '390x844', '--motion', motion, '--eval', script, '--dist', page, '--out', path.join(dir, 'shots')];
        const child = spawn(process.execPath, args, { cwd: ROOT, stdio: ['ignore', fd, fd] });
        child.on('error', reject);
        child.on('exit', (code) => resolve(typeof code === 'number' ? code : -1));
      });
    } finally {
      fs.closeSync(fd);
    }
    return { status, out: fs.readFileSync(log, 'utf8') };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const noChrome = (r) => r.status === NO_CHROME && /Chrome が見つかりません/.test(r.out);

test('T-720：スキップの段・resize・隠れて戻る・時計の遅れ・30試合のどれでも、「次へ」が出て進み、スキップが残らない', async (t) => {
  const r = await run('normal');
  if (noChrome(r)) return t.skip('Chrome がないので確かめていない（合格ではない）');
  assert.equal(r.status, 0, r.out.slice(-3000));
  assert.match(r.out, /next-appears: \d+件を確かめた/, 'ページの中の確かめが走っていない');
});

test('T-720：動きを減らす設定ではスキップがなく、「次へ」は 800ms で出て1回で進む', async (t) => {
  const r = await run('reduce');
  if (noChrome(r)) return t.skip('Chrome がないので確かめていない（合格ではない）');
  assert.equal(r.status, 0, r.out.slice(-3000));
  assert.match(r.out, /next-appears\(reduced\): \d+件を確かめた/, 'ページの中の確かめが走っていない');
});

// 検出力：スキップを押したあとに「次へ」を出し忘れる1枚（止まる画面で onVerdict を呼ばず、演出の終わりの知らせもない）は落ちる
test('T-720 の「次へ」の出し忘れの検出力：スキップのあと出さない1枚は不合格になる', async (t) => {
  const r = await run('normal', (html) => {
    const from = 'cues.settle();onVerdict()});';
    assert.equal(html.split(from).length, 2, `書き換える字（${from}）が検査用の1枚にちょうど1つない。形が変わったら、この確かめも直す`);
    return html.replace(from, 'cues.settle()});');
  }, true);
  if (noChrome(r)) return t.skip('Chrome がないので確かめていない（合格ではない）');
  assert.equal(r.status, 1, `不合格にならない\n${r.out.slice(-3000)}`);
  assert.ok(r.out.includes('スキップの段 stakes：「次へ」が出ない'), `「次へ」が出ない、で落ちない\n${r.out.slice(-3000)}`);
});
