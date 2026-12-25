'use strict';
// 連打で試合を飛ばさないこと（持ち主：qa。T-702 の完了条件1〜3・6。D-188 (2)）。
//
// 画面のゲート（shot の既定と tools/check.mjs）は動きを減らす設定で止まった形を見るだけで、試合の画面の「次へ」と練習の
// 「スピン」の守りを外しても、どれも通る（T-702 の検証で確かめた）。ここでは検査用の1枚を動きを減らさずに開き、
// 100ms おきの連打と、守りの中のタップを実際に当てる。指は作った PointerEvent と click（本物の指ではない）。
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
const NO_CHROME = 2; // tools/shot.mjs の「Chrome がない・道具の失敗」

// ページの中で動かす。企画書17節 V2 と D-188 (2) から先に決めた値：決着は0.8秒は見せる、替わってすぐのタップは受け付けない
async function inPage() {
  const SHOWN_MIN = 800;
  const { ui, engine: E, config } = globalThis.Dopa;
  const game = ui.game;
  const app = document.getElementById('app');
  const now = () => performance.now();
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const fails = [];
  const done = [];
  const check = (ok, what) => {
    done.push(what);
    if (!ok) fails.push(what);
  };

  // ---- エンジンで、目当ての試合の直前まで進める ----
  function pick(st, acts) {
    const f = acts.filter((a) => a.type !== 'back' && a.type !== 'quit' && a.type !== 'cancel');
    if (st.phase === 'titleChoice') return f.find((a) => a.choice === 'moveUp') || f.find((a) => a.choice === 'defend') || f[0];
    if (st.phase === 'advice' || st.phase === 'transfer') return f.find((a) => a.yes === false) || f[0];
    if (st.phase === 'proTest') return f.find((a) => a.type === 'answer') ? { type: 'answer', yes: true } : f[0];
    return f[0];
  }
  function findFight(pred) {
    for (let seed = 1; seed <= 300; seed++) {
      for (const mode of config.modes) {
        let st = E.create({ seed });
        for (let n = 0; st.phase !== 'result' && n < 3000; n++) {
          const acts = E.actions(st);
          const res = E.apply(st, st.phase === 'mode' ? acts.find((a) => a.mode === mode.key) : pick(st, acts));
          const started = res.events.find((e) => e.type === 'fightStarted');
          const doctor = res.events.some((e) => e.type === 'injury' && e.effect === 'retire');
          if (started && !doctor && pred(started.kind, res.events)) return { before: st, res };
          st = res.state;
        }
      }
    }
    throw new Error('目当ての試合が見つからない');
  }
  const has = (events, type) => events.some((e) => e.type === type);
  const cases = {
    ふつうの試合: findFight((kind) => kind === 'c4'),
    防衛戦: findFight((kind, ev) => kind === 'defense' && has(ev, 'titleDefended')),
    世界王座戦: findFight((kind) => kind === 'titleWorld'),
    アマの大会: findFight((kind) => kind === 'amateur'),
  };

  // ---- 画面 ----
  const fight = () => (app.firstElementChild && app.firstElementChild.classList.contains('fi') ? app.firstElementChild : null);
  const primary = () => app.querySelector('[data-primary]');
  const ready = () => app.querySelector('.pr[data-step="ready"] [data-primary]');
  // 指で1回押す（練習の「スピン」は押し始めで回る。ほかは click）
  function tap() {
    const b = primary();
    if (!b) return;
    const r = b.getBoundingClientRect();
    const init = { bubbles: true, cancelable: true, pointerId: 9, pointerType: 'touch', button: 0, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 };
    const spin = b === ready();
    b.dispatchEvent(new PointerEvent('pointerdown', init));
    if (b.isConnected) b.dispatchEvent(new PointerEvent('pointerup', init));
    if (b.isConnected && !spin) b.dispatchEvent(new MouseEvent('click', init));
  }
  // 練習の画面（スピンの前）から試合の画面へ
  async function open(c) {
    game.proceed({ state: c.before, events: [] });
    await sleep(350);
    game.proceed({ state: c.res.state, events: c.res.events }, { screen: 'fight' });
  }
  const resultShown = (node) => {
    const label = node.querySelector('[data-result-label]');
    return !!label && !label.closest('[data-fx-pending]') && getComputedStyle(label).visibility === 'visible' && label.getBoundingClientRect().height > 0;
  };
  // 決着の字が見えた時と、試合の画面が消えた時
  function watch(node) {
    const out = { shown: now(), verdict: null, left: null };
    const mo = new MutationObserver(() => {
      if (out.left !== null) return;
      if (!node.isConnected) {
        out.left = now();
        mo.disconnect();
      } else if (out.verdict === null && resultShown(node)) out.verdict = now();
    });
    mo.observe(app, { subtree: true, childList: true, attributes: true });
    if (resultShown(node)) out.verdict = now();
    return out;
  }

  // (1) 100ms おきの連打：決着は見える、0.8秒は残る、止まらない
  for (const [name, c] of Object.entries(cases)) {
    await open(c);
    const node = fight();
    const w = watch(node);
    const end = now() + 6000;
    while (w.left === null && now() < end) {
      tap();
      await sleep(100);
    }
    const seen = w.verdict === null || w.left === null ? 0 : Math.round(w.left - w.verdict);
    check(w.left !== null, `連打・${name}：試合の画面から先へ進む`);
    check(seen >= SHOWN_MIN - 1, `連打・${name}：決着が${SHOWN_MIN}ms以上見える（${seen}ms）`);
    // 途中のタップで決着まで早送りする（アマの大会には演出がない）。はじめのタップが受け付けられるのは250msを過ぎてから
    if (name !== 'アマの大会') check(w.verdict !== null && w.verdict - w.shown < 1500, `連打・${name}：途中のタップで決着まで早送りする`);
  }

  // (2) 何も押さなければ、自動で先へ進む
  {
    await open(cases['ふつうの試合']);
    const w = watch(fight());
    const end = now() + 15000;
    while (w.left === null && now() < end) await sleep(50);
    check(w.left !== null && w.left - w.verdict > 2000, '何も押さない：決着を今の長さ見せて、自動で次へ進む');
  }

  // (3) 替わってすぐのタップは受け付けない（試合）。決着の前のタップは、次の画面へは進まない。
  // 「すぐ」は画面を移した直後に押す（機械が遅くても 250ms の境にかからない。境そのものは tests/build/guard.test.js）
  {
    await open(cases['ふつうの試合']);
    const node = fight();
    const before = node.getAttribute('data-fx');
    tap();
    check(node.isConnected && !!before && node.getAttribute('data-fx') === before && !resultShown(node), '試合に替わってすぐのタップは何もしない');
    await sleep(400);
    tap();
    check(node.isConnected && resultShown(node), '試合の400msのタップは決着まで早送りして、次の画面へは進まない');
    // 決着の守り：500ms は進まない、1000ms は1回で進む
    await sleep(500);
    tap();
    check(node.isConnected, '決着から500msのタップは進まない');
    await sleep(500);
    tap();
    check(!node.isConnected, '決着から1000msのタップは1回で進む');
  }

  // (4) 試合のあとの練習の画面：替わってすぐはスピンしない
  {
    check(!!ready(), '試合のあとはスピンの前の練習の画面');
    tap();
    check(!!ready(), '練習に替わってすぐのタップでは回らない');
    await sleep(400);
    tap();
    check(!ready(), '練習の400msのタップで回る');
  }

  return { ok: fails.length === 0, text: fails.length ? '不合格：' + fails.join(' ／ ') : `rush: ${done.length}件を確かめた` };
}

// mutate：検査用の1枚の字を書き換える（検出力の確かめ）
async function run(mutate) {
  const b = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'build.mjs')], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(b.status, 0, `ビルドできない：${b.stdout}${b.stderr}`);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dopa-rush-'));
  try {
    const page = path.join(dir, 'page.html');
    const html = fs.readFileSync(PAGE, 'utf8');
    fs.writeFileSync(page, mutate ? mutate(html) : html);
    const script = path.join(dir, 'eval.js');
    fs.writeFileSync(script, `(${inPage.toString()})()`);
    // 出力はファイルで受ける（long-name.test.js と同じ）
    const log = path.join(dir, 'shot.log');
    const fd = fs.openSync(log, 'w');
    let status;
    try {
      status = await new Promise((resolve, reject) => {
        const args = [SHOT, 'title', '--no-presets', '--no-extra', '--sizes', '390x844', '--motion', 'normal', '--eval', script, '--dist', page, '--out', path.join(dir, 'shots')];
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

test('連打しても決着は0.8秒見える。替わってすぐのタップは受け付けない。押さなければ自動で進む', async (t) => {
  const r = await run();
  if (noChrome(r)) return t.skip('Chrome がないので確かめていない（合格ではない）');
  assert.equal(r.status, 0, r.out.slice(-3000));
  assert.match(r.out, /rush: \d+件を確かめた/, 'ページの中の確かめが走っていない');
});

// 検出力：試合の「次へ」を、途中のタップで次へ進む形に戻し、練習の入れ替わりの守りを外した1枚では、上の確かめが落ちる
test('連打の検出力：守りを外した1枚は不合格になる', async (t) => {
  const marks = [
    ['return fx.skip()', 'return go()'],
    ['enter:250', 'enter:0'],
  ];
  const r = await run((html) =>
    marks.reduce((text, [from, to]) => {
      assert.equal(text.split(from).length, 2, `書き換える字（${from}）が検査用の1枚にちょうど1つない。形が変わったら、この確かめも直す`);
      return text.replace(from, to);
    }, html)
  );
  if (noChrome(r)) return t.skip('Chrome がないので確かめていない（合格ではない）');
  assert.equal(r.status, 1, `不合格にならない\n${r.out.slice(-3000)}`);
  for (const word of ['連打・ふつうの試合：決着が800ms以上見える', '練習に替わってすぐのタップでは回らない']) {
    assert.ok(r.out.includes(word), `「${word}」で落ちない\n${r.out.slice(-3000)}`);
  }
});
