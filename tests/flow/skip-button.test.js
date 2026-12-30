'use strict';
// 試合の「スキップ」の見た目（持ち主：qa。T-720。K8・企画書 U6「ボタンの文字は13px以上」）。
//
// 「スキップ」は演出が動いているあいだだけ出る。見本（?screen=）には出ないので、共通の自己テストも画面の撮影も見ない
// （回13e は、字が 12px のまま全部のゲートを通った）。ここでは検査用の1枚を開き、進行が描いた試合を実際の速さで見て、
// スキップが出ているあいだ約 50ms ごとに次を確かめる：
// - 字が 13px 以上（共通の ui.labelSizeProblems と、計算後の字の大きさの両方）
// - 押せる範囲が縦横 44px 以上で、安全領域の内側にあり、まん中・四辺の近く・四隅の内側を指で押すとスキップに届く（画面が替わって 250ms のあとから）
// - 見える札の下に、ほかの字（名前・ラウンド・ゲージ・帯・予告）が見えていない
// 試合は3つ（王座戦のKO勝ち・4回戦・KO負け）。自分の名前は8文字の見本、王座戦の相手は海外の8文字。
// 指は作った座標の当たり判定（本物の指ではない）。Chrome がない環境では skip（合格ではない）。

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

// ページの中で動かす
async function inPage() {
  const MIN_FONT = 13; // ボタンの文字の下限（U6）
  const MIN_HIT = 44;
  const { ui, engine: E, config } = globalThis.Dopa;
  const game = ui.game;
  const app = document.getElementById('app');
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const get = (ev, type) => ev.find((e) => e.type === type);

  function pick(st, acts) {
    const f = acts.filter((a) => a.type !== 'back' && a.type !== 'quit' && a.type !== 'cancel');
    if (st.phase === 'titleChoice') return f.find((a) => a.choice === 'moveUp') || f.find((a) => a.choice === 'defend') || f[0];
    if (st.phase === 'advice' || st.phase === 'transfer') return f.find((a) => a.yes === false) || f[0];
    if (st.phase === 'proTest') return f.find((a) => a.type === 'answer') ? { type: 'answer', yes: true } : f[0];
    return f[0];
  }
  function find(pred, what) {
    for (let seed = 1; seed <= 900; seed++) {
      for (const mode of config.modes) {
        let st = E.create({ seed });
        for (let n = 0; st.phase !== 'result' && n < 3000; n++) {
          const acts = E.actions(st);
          const res = E.apply(st, st.phase === 'mode' ? acts.find((a) => a.mode === mode.key) : pick(st, acts));
          const f = get(res.events, 'fightStarted');
          if (f && !res.events.some((e) => e.type === 'injury' && e.effect === 'retire') && pred(f, res.events)) return { before: st, res };
          st = res.state;
        }
      }
    }
    throw new Error('目当ての試合が見つからない：' + what);
  }
  // 自分の名前を8文字の見本にする（名前の字だけ）
  function longOwn(c) {
    const name = c.res.state.boxer.name;
    const swap = (v) => JSON.parse(JSON.stringify(v).split(name).join('ジョナサン・リー'));
    return { before: swap(c.before), res: swap(c.res) };
  }
  const cases = [
    ['王座戦のKO勝ち', find((f, ev) => /^title/.test(f.kind) && Array.from(f.opponent.name).length === 8 && !!get(ev, 'titleWon') && get(ev, 'fightResult').result === 'koWin', '王座戦のKO勝ち')],
    ['4回戦', find((f) => f.kind === 'c4', '4回戦')],
    ['KO負け', find((f, ev) => f.kind !== 'amateur' && get(ev, 'fightResult').result === 'koLoss', 'KO負け')],
  ].map(([label, c]) => [label, longOwn(c)]);

  // 安全領域の上下（:root の下で env() を読む）
  const probe = document.body.appendChild(document.createElement('div'));
  probe.style.cssText = 'position:fixed;top:0;left:0;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)';
  const safe = () => {
    const a = ui.area ? ui.area() : null;
    if (a && typeof a.top === 'number') return { top: a.top, bottom: a.bottom };
    const cs = getComputedStyle(probe);
    return { top: parseFloat(cs.paddingTop) || 0, bottom: innerHeight - (parseFloat(cs.paddingBottom) || 0) };
  };

  const shown = (n) => {
    for (let p = n; p && p !== app; p = p.parentElement) {
      const cs = getComputedStyle(p);
      if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) return false;
    }
    return true;
  };
  function problems(node, b) {
    const out = [];
    for (const s of ui.labelSizeProblems(node, MIN_FONT).bad) if (s.includes('fi-skip')) out.push(s);
    const size = parseFloat(getComputedStyle(b).fontSize);
    if (!(size >= MIN_FONT)) out.push(`字が ${size}px`);
    const box = b.getBoundingClientRect();
    if (box.width < MIN_HIT || box.height < MIN_HIT) out.push(`押せる範囲が ${box.width}×${box.height}`);
    const area = safe();
    if (box.left < 0 || box.right > innerWidth || box.top < area.top - 0.5 || box.bottom > area.bottom + 0.5) out.push(`安全領域の外（上 ${box.top}）`);
    if (!game.entering()) {
      // まん中、四辺の近く、四隅の内側（角は丸い〔半径18px〕ので、角そのものは指の当たりに入らない）
      const at = [[0.5, 0.5], [0.5, 0.05], [0.5, 0.95], [0.05, 0.5], [0.95, 0.5], [0.2, 0.2], [0.8, 0.2], [0.2, 0.8], [0.8, 0.8]];
      for (const [fx, fy] of at) {
        const hit = document.elementFromPoint(box.left + box.width * fx, box.top + box.height * fy);
        if (hit !== b) out.push(`(${fx},${fy}) を押すとスキップでなく ${hit && (hit.className || hit.tagName)} に届く`);
      }
    }
    // 見える札（透明な縁の内側）の下に、ほかの字が見えていないか。札を一時的に隠して、重なる所のいちばん手前を読む
    const pill = { left: box.left + b.clientLeft, top: box.top + b.clientTop };
    pill.right = pill.left + b.clientWidth;
    pill.bottom = pill.top + b.clientHeight;
    b.style.visibility = 'hidden';
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    for (let t = walker.nextNode(); t; t = walker.nextNode()) {
      const host = t.parentElement;
      if (host === b || !t.nodeValue.trim() || !shown(host)) continue;
      const range = document.createRange();
      range.selectNodeContents(t);
      for (const r of range.getClientRects()) {
        const x0 = Math.max(r.left, pill.left);
        const x1 = Math.min(r.right, pill.right);
        const y0 = Math.max(r.top, pill.top);
        const y1 = Math.min(r.bottom, pill.bottom);
        if (x1 - x0 < 1 || y1 - y0 < 3) continue; // 3px は字の箱の上下の余白
        const hit = document.elementFromPoint((x0 + x1) / 2, (y0 + y1) / 2);
        if (hit && (hit === host || host.contains(hit))) out.push(`「${t.nodeValue.trim()}」に重なる（${Math.round(x1 - x0)}×${Math.round(y1 - y0)}px）`);
      }
    }
    b.style.visibility = '';
    return out;
  }

  const fails = [];
  const notes = [];
  for (const [label, c] of cases) {
    game.proceed({ state: c.before, events: [] });
    await sleep(350);
    game.proceed({ state: c.res.state, events: c.res.events }, { screen: 'fight' });
    const node = app.firstElementChild;
    const bad = new Set();
    const stages = new Set();
    let n = 0;
    for (let b = node.querySelector('[data-action="skip"]'); b && node.isConnected; b = node.querySelector('[data-action="skip"]')) {
      const stage = node.getAttribute('data-fx');
      stages.add(stage);
      for (const s of problems(node, b)) bad.add(`段 ${stage}：${s}`);
      n++;
      await sleep(50);
    }
    if (n <= 20 || !stages.has('rounds')) fails.push(`${label}：スキップを見ていない（${n}回・${Array.from(stages)}）`);
    if (bad.size) fails.push(`${label}：${Array.from(bad).join('・')}`);
    notes.push(`${label} ${n}回・段 ${Array.from(stages).join(',')}`);
  }
  probe.remove();
  return { ok: fails.length === 0, text: (fails.length ? '不合格：' + fails.join(' ／ ') : `skip-button: ${cases.length}試合を確かめた`) + `（${innerWidth}x${innerHeight}・${notes.join('、')}）` };
}

async function run(sizes, safe, mutate) {
  const b = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'build.mjs')], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(b.status, 0, `ビルドできない：${b.stdout}${b.stderr}`);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dopa-skipbtn-'));
  try {
    const page = path.join(dir, 'page.html');
    const html = fs.readFileSync(PAGE, 'utf8');
    fs.writeFileSync(page, mutate ? mutate(html) : html);
    const script = path.join(dir, 'eval.js');
    fs.writeFileSync(script, `(${inPage.toString()})()`);
    const args = [SHOT, 'title', '--no-presets', '--no-extra', '--sizes', sizes, ...(safe ? ['--safe', safe] : []), '--motion', 'normal', '--eval', script, '--dist', page, '--out', path.join(dir, 'shots')];
    return await new Promise((resolve, reject) => {
      const child = spawn(process.execPath, args, { cwd: ROOT });
      let out = '';
      child.stdout.on('data', (d) => (out += d));
      child.stderr.on('data', (d) => (out += d));
      child.on('error', reject);
      child.on('exit', (status) => resolve({ status, out }));
    });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const noChrome = (r) => r.status === NO_CHROME && /Chrome が見つかりません/.test(r.out);
const passed = (r, pages) => assert.equal((r.out.match(/skip-button: 3試合を確かめた/g) || []).length, pages, `ページの中の確かめが走っていない\n${r.out.slice(-3000)}`);

test('T-720：進行が描いた試合の「スキップ」は、字が13px以上・押せる範囲が44px以上で手前にあり、ほかの字に重ならない', async (t) => {
  for (const [sizes, safe, pages] of [['390x844,320x568,360x560,344x882', null, 4], ['393x852', '59,34', 1]]) {
    const r = await run(sizes, safe);
    if (noChrome(r)) return t.skip('Chrome がないので確かめていない（合格ではない）');
    assert.equal(r.status, 0, r.out.slice(-3000));
    passed(r, pages);
  }
});

// 検出力：字を 12px（回13e で差し戻した形の var(--fs-min)）に戻した1枚、押せる範囲を小さくした1枚、舞台の名前の行まで上げた1枚は落ちる
test('T-720 の「スキップ」の検出力：字が12px・押せる範囲が44pxに足りない・字に重なる1枚は不合格になる', async (t) => {
  const font = await run('360x640', null, (html) => {
    const rule = /(\.fi-skip\s*\{[^}]*font-size:\s*)var\(--fs-label\)/g;
    assert.equal((html.match(rule) || []).length, 1, 'スキップの字の大きさの指定が検査用の1枚にちょうど1つない。形が変わったら、この確かめも直す');
    return html.replace(rule, '$1var(--fs-min)');
  });
  if (noChrome(font)) return t.skip('Chrome がないので確かめていない（合格ではない）');
  assert.equal(font.status, 1, `不合格にならない\n${font.out.slice(-3000)}`);
  assert.ok(font.out.includes('字が 12px') && font.out.includes('button.fi-skip'), `12px で落ちない\n${font.out.slice(-3000)}`);
  const small = await run('360x640', null, (html) => html.replace('</style>', '.fi-skip{height:40px!important;min-height:0!important}</style>'));
  assert.equal(small.status, 1, `不合格にならない\n${small.out.slice(-3000)}`);
  assert.ok(small.out.includes('押せる範囲が'), `押せる範囲で落ちない\n${small.out.slice(-3000)}`);
  const over = await run('360x640', null, (html) => html.replace('</style>', '.fi-skip{top:0!important}</style>'));
  assert.equal(over.status, 1, `不合格にならない\n${over.out.slice(-3000)}`);
  assert.ok(over.out.includes('に重なる'), `字への重なりで落ちない\n${over.out.slice(-3000)}`);
});
