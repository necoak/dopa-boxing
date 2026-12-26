'use strict';
// 試合の舞台（リングと2人のボクサー。持ち主：qa。T-704 の完了条件1〜4）。
//
// 画面のゲート（shot）は動きを減らす設定で止まった形を見るだけなので、舞台は一度も出ない。ここでは検査用の1枚を動きを減らさずに
// 開き、本物の試合を通して、画面に出た絵をそのまま測る（絵の作り方は見ない）：
//   ・舞台は段 rounds・skill・ko のあいだだけ出て、段が終わると消える
//   ・倒れて見える側（縦より横が長い）が、そのラウンドの fightRound の down と、決着の負けた側に合う
//   ・舞台いっぱいの白い光は、1秒のあいだに3回まで（光の点滅の一般の目安。WCAG 2.3.1）。押しっぱなしでも
//   ・KO負けで自分が倒れる段は光らない（docs/backlog.md T-704 の「PO の決定」：光・音なし）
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

// ページの中で動かす。plays は [試合の形, 押し方] の並び
async function inPage(plays) {
  const { ui, engine: E, config } = globalThis.Dopa;
  const game = ui.game;
  const app = document.getElementById('app');
  const now = () => performance.now();
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // ---- エンジンで、目当ての試合の直前まで進める ----
  function pick(st, acts) {
    const f = acts.filter((a) => a.type !== 'back' && a.type !== 'quit' && a.type !== 'cancel');
    if (st.phase === 'titleChoice') return f.find((a) => a.choice === 'moveUp') || f.find((a) => a.choice === 'defend') || f[0];
    if (st.phase === 'advice' || st.phase === 'transfer') return f.find((a) => a.yes === false) || f[0];
    if (st.phase === 'proTest') return f.find((a) => a.type === 'answer') ? { type: 'answer', yes: true } : f[0];
    return f[0];
  }
  const rowsOf = (ev) => ev.filter((e) => e.type === 'fightRound');
  const resultOf = (ev) => ev.find((e) => e.type === 'fightResult').result;
  const downed = (r) => r.own.down || r.opponent.down;
  const WANT = {
    判定: (ev) => /^decision/.test(resultOf(ev)) && rowsOf(ev).some(downed),
    // ダウンが3ラウンド続いて決まる勝ち（押しっぱなしで光がいちばん詰まる形）
    続くダウンで勝ち: (ev) =>
      /^t?ko(Win)$|^koWin$/.test(resultOf(ev)) && rowsOf(ev).length >= 3 && rowsOf(ev).slice(-3).every(downed) &&
      !rowsOf(ev).some((r) => (r.happenings || []).some((h) => h.key === 'skill' && h.side === 'own')),
    KO負け: (ev) => /^(ko|tko)Loss$/.test(resultOf(ev)),
  };
  function findFight(want) {
    for (let seed = 1; seed <= 400; seed++) {
      for (const mode of config.modes) {
        let st = E.create({ seed });
        for (let n = 0; st.phase !== 'result' && n < 3000; n++) {
          const acts = E.actions(st);
          const res = E.apply(st, st.phase === 'mode' ? acts.find((a) => a.mode === mode.key) : pick(st, acts));
          const started = res.events.find((e) => e.type === 'fightStarted');
          const doctor = res.events.some((e) => e.type === 'injury' && e.effect === 'retire');
          if (started && started.gauges && !doctor && WANT[want](res.events)) return { before: st, res };
          st = res.state;
        }
      }
    }
    throw new Error('目当ての試合が見つからない：' + want);
  }

  // ---- 舞台いっぱいの白い光 ----
  const whiteSheets = (root) =>
    Array.from(root.querySelectorAll('svg path, svg rect')).filter((p) => {
      if (getComputedStyle(p).fill !== 'rgb(255, 255, 255)') return false;
      const b = p.getBBox();
      return b.width >= 300 && b.height >= 170;
    });
  const opacityOf = (node) => {
    let v = 1;
    for (let n = node; n && n.tagName !== 'svg'; n = n.parentElement) v *= +getComputedStyle(n).opacity;
    return v;
  };
  const BRIGHT = 0.25; // 暗い舞台の上で、明るさが1割より大きく上がる濃さ
  let log = null;
  const animate = Element.prototype.animate;
  Element.prototype.animate = function (frames, opts) {
    const a = animate.call(this, frames, opts);
    const from = Array.isArray(frames) && frames[0] ? Number(frames[0].opacity) : 0;
    if (log && from >= BRIGHT && this.closest('.rg') && (this.matches('path, rect') || this.querySelector('path, rect'))) {
      const sheet = whiteSheets(this.closest('.rg')).some((p) => p === this || this.contains(p));
      if (sheet) {
        const rec = { at: now() + ((opts && opts.delay) || 0), cancelled: Infinity };
        const cancel = a.cancel.bind(a);
        a.cancel = () => {
          rec.cancelled = Math.min(rec.cancelled, now());
          cancel();
        };
        log.sheets.push(rec);
      }
    }
    return a;
  };

  const fight = () => (app.firstElementChild && app.firstElementChild.classList.contains('fi') ? app.firstElementChild : null);

  async function play(want, how, c) {
    log = null;
    game.proceed({ state: c.before, events: [] });
    await sleep(350);
    log = { sheets: [] };
    if (how === '押しっぱなし') {
      // 練習の「スピン」を押したままにして、そのまま試合に入る
      const b = app.querySelector('.pr[data-step="ready"] [data-primary]');
      if (!b) throw new Error('スピンの前の画面でない：' + want);
      const r = b.getBoundingClientRect();
      b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', button: 0, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }));
      for (let i = 0; i < 2000 && !fight(); i++) await sleep(4);
    } else {
      game.proceed({ state: c.res.state, events: c.res.events }, { screen: 'fight' });
    }
    const node = fight();
    if (!node) throw new Error('試合の画面にならない：' + want);
    const rows = rowsOf(c.res.events);
    const result = resultOf(c.res.events);
    const out = { want, how, result, held: how === '押しっぱなし' ? game.holding() : false, seen: 0, problems: [], flashes: [], koStageAt: null };
    const problem = (s) => {
      if (!out.problems.includes(s) && out.problems.length < 12) out.problems.push(s);
    };
    const lay = { rounds: {}, ko: {} };
    const rafSheets = [];
    let bright = false;
    const t0 = now();
    await new Promise((done) => {
      const frame = () => {
        const t = now();
        if (!node.isConnected || t - t0 > 20000) return done();
        const stage = node.getAttribute('data-fx') || 'なし';
        const rings = document.querySelectorAll('.rg');
        if (rings.length > 1) problem('舞台が2つ');
        const ring = rings[0];
        if (ring && !['rounds', 'skill', 'ko'].includes(stage)) problem('段の外に舞台（' + stage + '）');
        if (ring && getComputedStyle(ring).display !== 'none') {
          out.seen++;
          const now2 = whiteSheets(ring).some((p) => opacityOf(p) >= BRIGHT);
          if (now2 && !bright) rafSheets.push(t);
          bright = now2;
          const box = (side) => ring.querySelector('.' + side + ' > g > .j').getBoundingClientRect();
          const own = box('own');
          const opp = box('opp');
          const lying = (b) => b.height < b.width * 0.75; // 立った形は縦が横以上、倒れきった形は横が縦の2倍近く
          const key = stage === 'ko' ? 'ko' : 'rounds';
          const n = stage === 'ko' ? 0 : parseInt(ring.querySelector('b').textContent, 10);
          if (stage === 'ko' && out.koStageAt === null) out.koStageAt = t;
          let seen = lay[key][n];
          if (!seen) {
            // そのラウンド（決着）の終わりの形も測る：倒れきった形は次のラウンドまで1〜2フレームしかなく、機械が遅いと撮りこぼす
            const moving = ring.getAnimations({ subtree: true });
            const at = moving.map((a) => a.currentTime);
            for (const a of moving) a.currentTime = a.effect.getComputedTiming().endTime;
            seen = lay[key][n] = { own: lying(box('own')), opp: lying(box('opp')) };
            moving.forEach((a, i) => (a.currentTime = at[i]));
          }
          seen.own = seen.own || lying(own);
          seen.opp = seen.opp || lying(opp);
          if (!lying(own) && !lying(opp) && !(own.left < opp.left)) problem('自分が左にいない');
        } else bright = false;
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
    // 押しっぱなしは、次の画面へ移ったら指を離す
    if (how === '押しっぱなし') window.dispatchEvent(new Event('blur'));
    await sleep(100);
    if (document.querySelector('.rg')) problem('画面を移ったあとに舞台が残る');
    if (document.getAnimations().some((a) => a.effect && a.effect.target && a.effect.target.closest('.rg'))) problem('舞台の動きが残る');
    if (!out.seen) problem('舞台が一度も出ない');
    rows.forEach((r, i) => {
      const s = lay.rounds[i + 1];
      if (!s) return problem(i + 1 + 'R の舞台が出ていない');
      if (s.own !== !!r.own.down) problem(i + 1 + 'R：自分のダウン ' + !!r.own.down + ' に、絵は ' + s.own);
      if (s.opp !== !!r.opponent.down) problem(i + 1 + 'R：相手のダウン ' + !!r.opponent.down + ' に、絵は ' + s.opp);
    });
    const ko = /^(ko|tko)(Win|Loss)$/.exec(result);
    if (ko) {
      const s = lay.ko[0];
      if (!s) problem('決着で舞台が出ていない');
      else if (s.own !== (ko[2] === 'Loss') || s.opp !== (ko[2] === 'Win')) problem('決着で倒れる側が違う：' + result + ' に、絵は 自分' + s.own + '・相手' + s.opp);
    } else if (lay.ko[0]) problem('KO でないのに決着の舞台');
    // 光の時刻：動きの登録から取ったもの（出る前に取り消したものは除く）。1フレームより短い光も数えるため。
    // 別の作り（CSS の動きなど）に変わっても数えられるように、画面で見えた回数とも比べて多いほうを使う
    const planned = log.sheets.filter((s) => s.cancelled > s.at + 8).map((s) => s.at);
    const max1s = (l) => l.reduce((m, a, i) => Math.max(m, l.slice(i).filter((x) => x - a < 1000).length), 0);
    out.flashMax1s = Math.max(max1s(planned), max1s(rafSheets));
    out.flashes = planned.map((x) => Math.round(x - t0));
    out.koStageFlash = out.koStageAt === null ? 0 : planned.filter((x) => x >= out.koStageAt - 20).length + 0;
    out.koStageAt = out.koStageAt === null ? null : Math.round(out.koStageAt - t0);
    log = null;
    return out;
  }

  const found = {};
  const results = [];
  for (const [want, how] of plays) {
    found[want] = found[want] || findFight(want);
    results.push(await play(want, how, found[want]));
  }
  Element.prototype.animate = animate;
  return { ok: true, text: 'RING:' + JSON.stringify(results) };
}

// mutate：検査用の1枚の字を書き換える（検出力の確かめ）
async function run(plays, mutate) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dopa-ring-'));
  try {
    const page = path.join(dir, 'page.html');
    const html = fs.readFileSync(PAGE, 'utf8');
    fs.writeFileSync(page, mutate ? mutate(html) : html);
    const script = path.join(dir, 'eval.js');
    fs.writeFileSync(script, `(${inPage.toString()})(${JSON.stringify(plays)})`);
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
    const out = fs.readFileSync(log, 'utf8');
    const m = /^RING:(.*)$/m.exec(out);
    return { status, out, results: m ? JSON.parse(m[1]) : null };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const noChrome = (r) => r.status === NO_CHROME && /Chrome が見つかりません/.test(r.out);

const PLAYS = [
  ['判定', 'ふつう'],
  ['続くダウンで勝ち', 'ふつう'],
  ['続くダウンで勝ち', '押しっぱなし'],
  ['KO負け', 'ふつう'],
];
let real = null;
function realRun() {
  if (!real) {
    const b = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'build.mjs')], { cwd: ROOT, encoding: 'utf8' });
    assert.equal(b.status, 0, `ビルドできない：${b.stdout}${b.stderr}`);
    real = run(PLAYS);
  }
  return real;
}
async function results(t) {
  const r = await realRun();
  if (noChrome(r)) {
    t.skip('Chrome がないので確かめていない（合格ではない）');
    return null;
  }
  assert.ok(r.results && r.results.length === PLAYS.length, 'ページの中の確かめが走っていない\n' + r.out.slice(-3000));
  return r.results;
}

test('試合の舞台：段のあいだだけ出て、倒れる側がイベントと合う', async (t) => {
  const list = await results(t);
  if (!list) return;
  for (const r of list) assert.deepEqual(r.problems, [], `${r.want}・${r.how}（${r.result}）`);
  assert.equal(list[2].held, true, '押しっぱなしのまま試合に入っていない');
});

test('試合の舞台：白い光は1秒に3回まで（押しっぱなしでも）', async (t) => {
  const list = await results(t);
  if (!list) return;
  for (const r of list) assert.ok(r.flashMax1s <= 3, `${r.want}・${r.how}：1秒に ${r.flashMax1s} 回（時刻 ${r.flashes.join(', ')}ms）`);
});

test('試合の舞台：KO負けの段は光らない', async (t) => {
  const list = await results(t);
  if (!list) return;
  const r = list[3];
  assert.equal(r.koStageFlash, 0, `${r.result}：決着の段で ${r.koStageFlash} 回光る（段の始まり ${r.koStageAt}ms、光 ${r.flashes.join(', ')}ms）`);
});

// 検出力：決着で倒れる側を逆にした1枚と、段が終わっても舞台を残す1枚では、上の確かめが落ちる
test('試合の舞台の検出力：倒れる側を逆にする・舞台を残す、で問題が出る', async (t) => {
  const marks = [
    ["ko(ms,z){start(ms,'');", "ko(ms,z){z=-z;start(ms,'');"],
    ['if(ring)ring.node.remove();ring=null', 'ring=null'],
  ];
  await realRun();
  const r = await run([['続くダウンで勝ち', 'ふつう'], ['判定', 'ふつう']], (html) =>
    marks.reduce((text, [from, to]) => {
      assert.equal(text.split(from).length, 2, `書き換える字（${from}）が検査用の1枚にちょうど1つない。形が変わったら、この確かめも直す`);
      return text.replace(from, to);
    }, html)
  );
  if (noChrome(r)) return t.skip('Chrome がないので確かめていない（合格ではない）');
  assert.ok(r.results, r.out.slice(-3000));
  const all = r.results.flatMap((x) => x.problems).join(' ／ ');
  assert.match(all, /決着で倒れる側が違う/);
  assert.match(all, /段の外に舞台/);
});
