'use strict';
// 試合とリールを、うっかり飛ばさない（T-720。D-195 (3)）。検査用の1枚を動きを減らさずに開き、進行が描いた画面で確かめる：
// - 試合：演出のあいだ「次へ」は見えず、押しても（隠れた要素に click が直接届いても）何も起きない。「スキップ」があり、押すと決着まで
//   （王座に挑む試合は演出を終えた形まで）進み、画面は移らない。決着から 800ms で「次へ」が出て1回で進む
// - 主ボタンの場所を 100ms おきに連打しても、決着までの長さが何も押さない回と同じ
// - 演出が終わったあとの DOM は、演出なしで描いたものと同じ
// - アマの大会には「スキップ」がなく、「次へ」は 800ms で出る
// - 「スキップ」の見た目（回13e3）：字は 13px 以上（ボタンの文字の下限。K8・企画書 U6）、見える札の中に収まり、押せる範囲は 44px 以上で、
//   ほかの字に重ならない。見本にはスキップが出ない（共通の自己テストが見ない）ので、本物の演出のあいだずっと、大きさと長い名前を変えて見る
// - 止まったリール：途中のタップは止め切るだけ（まだの停止の音は、いちばん大きい格の1回だけ）。止め切ってから 500ms は進まない
// 見本（?screen=）の側は、共通の自己テストとスクリーンショットが見る。Chrome がない環境では skip（合格ではない）。

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const SHOT = path.join(ROOT, 'tools', 'shot.mjs');

// ページの中で動かす。want は確かめる試合の名前の並び。looks は「スキップ」の見た目だけを見る（名前は8文字どうし）
async function inPage(want, looks) {
  const VERDICT = 800;
  const REELS = 500;
  const LATE = 90; // 時計の遅れの許し（ミリ秒）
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

  // ---- エンジンで、目当ての期を探す ----
  function pick(st, acts) {
    const f = acts.filter((a) => a.type !== 'back' && a.type !== 'quit' && a.type !== 'cancel');
    if (st.phase === 'titleChoice') return f.find((a) => a.choice === 'moveUp') || f.find((a) => a.choice === 'defend') || f[0];
    if (st.phase === 'advice' || st.phase === 'transfer') return f.find((a) => a.yes === false) || f[0];
    if (st.phase === 'proTest') return f.find((a) => a.type === 'answer') ? { type: 'answer', yes: true } : f[0];
    return f[0];
  }
  const get = (ev, type) => ev.find((e) => e.type === type);
  const kindIs = (ev, kind) => get(ev, 'fightStarted') && get(ev, 'fightStarted').kind === kind;
  const doctor = (ev) => ev.some((e) => e.type === 'injury' && e.effect === 'retire');
  const resultIs = (ev, re) => get(ev, 'fightResult') && re.test(get(ev, 'fightResult').result);
  const pro = (ev) => get(ev, 'fightStarted') && get(ev, 'fightStarted').opponent;
  const huge = (ev) => ev.some((e) => e.type === 'reelStopped' && e.tier === config.reel.hugeTierFrom);
  const WANT = {
    判定の試合: (ev) => kindIs(ev, 'c4') && !doctor(ev) && resultIs(ev, /^decision/),
    KO勝ち: (ev) => kindIs(ev, 'b6') && !doctor(ev) && resultIs(ev, /^koWin$/),
    KO負け: (ev) => pro(ev) && !kindIs(ev, 'titleDomestic') && !doctor(ev) && resultIs(ev, /^koLoss$/),
    防衛戦: (ev) => kindIs(ev, 'defense') && !doctor(ev) && get(ev, 'titleDefended'),
    世界王座戦の勝ち: (ev) => kindIs(ev, 'titleWorld') && !doctor(ev) && get(ev, 'titleWon'),
    世界王座戦の負け: (ev) => kindIs(ev, 'titleWorld') && !doctor(ev) && !get(ev, 'titleWon'),
    ドクターストップ: (ev) => pro(ev) && doctor(ev),
    アマの大会: (ev) => kindIs(ev, 'amateur') && !doctor(ev),
    リール: (ev) => huge(ev) && !get(ev, 'fightStarted') && !get(ev, 'zoneEnter') && !doctor(ev),
    ゾーンのリール: (ev) => get(ev, 'reelStopped') && get(ev, 'zoneEnter') && !get(ev, 'fightStarted') && !doctor(ev),
  };
  function find(name) {
    for (let seed = 1; seed <= 600; seed++) {
      for (const mode of config.modes) {
        let st = E.create({ seed });
        for (let n = 0; st.phase !== 'result' && n < 3000; n++) {
          const acts = E.actions(st);
          const res = E.apply(st, st.phase === 'mode' ? acts.find((a) => a.mode === mode.key) : pick(st, acts));
          if (WANT[name](res.events)) return { before: st, res };
          st = res.state;
        }
      }
    }
    throw new Error('目当ての期が見つからない：' + name);
  }

  // ---- 画面 ----
  const top = () => app.firstElementChild;
  const primary = () => app.querySelector('[data-primary]');
  const skipOf = (node) => node.querySelector('[data-action="skip"]');
  const visible = (n) => !!n && getComputedStyle(n).visibility === 'visible';
  const resultShown = (node) => visible(node.querySelector('[data-result-label]')) && !['card', 'stakes'].includes(node.getAttribute('data-fx'));
  const press = (node) => node.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
  // 画面のその場所を指で押す（見えない主ボタンの場所なら、下にあるものに当たる）
  function tapAt(x, y) {
    const n = document.elementFromPoint(x, y);
    if (n) press(n);
  }
  async function open(c) {
    game.proceed({ state: c.before, events: [] });
    await sleep(300);
    game.proceed({ state: c.res.state, events: c.res.events }, { screen: 'fight' });
    return top();
  }
  // 決着の字・「次へ」が見えた時、演出が終わった時、画面が消えた時（始めからのミリ秒）と、途中の形の食い違い
  function watch(node) {
    const out = { t0: now(), verdict: null, next: null, end: null, left: null, gone: null, odd: new Set() };
    const next = node.querySelector('[data-primary]');
    const place = JSON.stringify(next.getBoundingClientRect());
    const look = () => {
      if (out.left !== null) return;
      const t = now() - out.t0;
      if (!node.isConnected) return (out.left = t), mo.disconnect();
      if (out.verdict === null && resultShown(node)) out.verdict = t;
      if (out.end === null && !node.hasAttribute('data-fx')) out.end = t;
      if (out.next === null && visible(next)) out.next = t;
      if (out.gone === null && !skipOf(node)) out.gone = t;
      if (out.end !== null && skipOf(node)) out.odd.add('演出が終わったのにスキップが残る');
      if (JSON.stringify(next.getBoundingClientRect()) !== place) out.odd.add('主ボタンの場所が動いた');
    };
    const mo = new MutationObserver(look);
    mo.observe(app, { subtree: true, childList: true, attributes: true });
    look();
    return out;
  }
  const until = async (test, ms) => {
    const end = now() + ms;
    while (!test() && now() < end) await sleep(10);
    return test();
  };
  const near = (a, b) => a !== null && b !== null && a >= b - 2 && a <= b + LATE;

  // 「スキップ」の見た目の問題（今の1コマ）
  function skipLookProblems(node, b) {
    const out = ui.labelSizeProblems(node, 13).bad.filter((s) => s.includes('fi-skip'));
    const cs = getComputedStyle(b);
    if (!(parseFloat(cs.fontSize) >= 13)) out.push('字が ' + cs.fontSize);
    const box = b.getBoundingClientRect();
    if (box.width < 44 || box.height < 44) out.push(`押せる範囲が ${box.width}×${box.height}`);
    if (box.left < 0 || box.right > innerWidth) out.push('画面の外に出ている');
    // 見える札（透明な縁の内側）に字が収まる
    const pill = { left: box.left + b.clientLeft, top: box.top + b.clientTop };
    pill.right = pill.left + b.clientWidth;
    pill.bottom = pill.top + b.clientHeight;
    const textRect = (n) => {
      const range = document.createRange();
      range.selectNodeContents(n);
      return range.getBoundingClientRect();
    };
    const t = textRect(b);
    if (t.left < pill.left || t.right > pill.right || t.top < pill.top || t.bottom > pill.bottom) out.push('字が札からはみ出す');
    // 舞台・重ね・カットイン・決着の字に札が重ならない（その場所で実際に見えている字だけ）
    b.style.visibility = 'hidden';
    for (const n of node.querySelectorAll('*')) {
      if (n === b || !Array.from(n.childNodes).some((x) => x.nodeType === 3 && x.nodeValue.trim())) continue;
      const g = textRect(n);
      const hit = { left: Math.max(g.left, pill.left), right: Math.min(g.right, pill.right), top: Math.max(g.top, pill.top), bottom: Math.min(g.bottom, pill.bottom) };
      if (hit.right - hit.left < 0.5 || hit.bottom - hit.top < 3) continue; // 3px は字の箱の下の余白
      const seen = document.elementFromPoint((hit.left + hit.right) / 2, (hit.top + hit.bottom) / 2);
      if (seen === n && visible(n)) out.push(`「${n.textContent}」に重なる`);
    }
    b.style.visibility = '';
    return out;
  }
  if (looks) {
    for (const name of want) {
      const found = find(name);
      const swap = [[found.res.state.boxer.name, 'ジョナサン・リー'], [get(found.res.events, 'fightStarted').opponent.name, 'レナト・オカンポ']];
      const long = (v) => JSON.parse(swap.reduce((s, [a, b]) => s.split(a).join(b), JSON.stringify(v)));
      const c = { before: long(found.before), res: long(found.res) };
      const node = await open(c);
      const stages = new Set();
      const bad = new Set();
      let n = 0;
      for (let b = skipOf(node); b && node.isConnected; b = skipOf(node)) {
        const stage = node.getAttribute('data-fx');
        stages.add(stage);
        for (const s of skipLookProblems(node, b)) bad.add(`${name}：スキップ（段 ${stage}）：${s}`);
        n++;
        await sleep(60);
      }
      check(n > 20 && stages.has('rounds') && (stages.has('card') || stages.has('stakes')), `${name}：スキップを見ていない（${n}回・${Array.from(stages)}）`);
      check(!bad.size, Array.from(bad).join(' ／ '));
      notes.push(`${name} ${n}回・段 ${Array.from(stages).join(',')}`);
    }
    return { ok: fails.length === 0, text: (fails.length ? '不合格：' + fails.join(' ／ ') : `skip: ${done}件を確かめた`) + `（${notes.join('、')}）` };
  }

  for (const name of want.filter((n) => !/リール$/.test(n))) {
    const c = find(name);
    const amateur = name === 'アマの大会';
    // (1) 何も押さない
    let node = await open(c);
    const stops = node.hasAttribute('data-stop');
    const quiet = watch(node);
    await until(() => quiet.next !== null, 30000);
    if (amateur) check(near(quiet.next, VERDICT), `${name}：次へが 800ms で出ない（${quiet.next}）`);
    else check(near(quiet.next, stops ? Math.max(quiet.verdict + VERDICT, quiet.end) : quiet.verdict + VERDICT), `${name}：次へが出る時が違う（決着 ${quiet.verdict}・終わり ${quiet.end}・次へ ${quiet.next}）`);
    await until(() => quiet.end !== null, 10000);
    if (amateur) check(!skipOf(node), `${name}：スキップがある`);
    else {
      for (const s of quiet.odd) check(false, `${name}：${s}`);
      // スキップは、ふつうの試合では決着まで、王座に挑む試合では演出が終わるまである
      check(near(quiet.gone, (stops ? quiet.end : quiet.verdict) - 20), `${name}：スキップの消える時が違う（${quiet.gone}）`);
    }
    // 演出が終わった DOM は、演出なしで描いたものと同じ（自動で進む印 data-auto のほか）
    const html = node.outerHTML.replace(' data-auto=""', '');
    if (stops) {
      await sleep(2800);
      check(node.isConnected, `${name}：止まる画面が自動で進んだ`);
      press(primary());
      check(!node.isConnected, `${name}：次へが1回で進まない`);
    } else {
      check(await until(() => quiet.left !== null, 4000), `${name}：自動で進まない`);
      check(near(quiet.left, quiet.end + ui.timing.wait('fight')), `${name}：自動で進む時が違う（終わり ${quiet.end}・進んだ ${quiet.left}）`);
    }
    ui.show('fight', { state: c.res.state, view: E.view(c.res.state), actions: E.actions(c.res.state), events: c.res.events }, null);
    check(top().outerHTML === html, `${name}：演出が終わった DOM が、演出なしと違う`);

    // (2) 主ボタンの場所を 100ms おきに連打し、隠れた「次へ」にも click を直接送り、ほかの所も押す
    node = await open(c);
    const r = primary().getBoundingClientRect();
    const hidden = primary();
    const mash = watch(node);
    while (mash.left === null && now() - mash.t0 < 30000) {
      if (!node.isConnected) break;
      tapAt(r.left + r.width / 2, r.top + r.height / 2);
      if (node.isConnected && !visible(hidden)) {
        press(hidden);
        press(node);
        press(node.querySelector('.fi-result'));
      }
      await sleep(100);
    }
    if (!amateur) check(Math.abs(mash.verdict - quiet.verdict) <= LATE, `${name}：連打で決着までの長さが変わった（${quiet.verdict} → ${mash.verdict}）`);
    check(mash.next !== null && mash.left - (amateur ? 0 : mash.verdict) >= VERDICT - 2, `${name}：連打で決着が 800ms 見えない（${mash.left - mash.verdict}）`);
    notes.push(`${name} 決着${Math.round(quiet.verdict)}→${Math.round(mash.verdict)}・見えた${Math.round(mash.left - mash.verdict)}`);
    if (amateur) continue;

    // (3) スキップ：替わってすぐは効かない。押すと決着（王座に挑む試合は演出を終えた形）。続けて押しても 800ms は進まない
    node = await open(c);
    const w = watch(node);
    const b = skipOf(node);
    const box = b.getBoundingClientRect();
    check(box.width >= 44 && box.height >= 44 && !!b.getAttribute('aria-label'), `${name}：スキップの大きさか読み上げの名前`);
    const stage = node.getAttribute('data-fx');
    press(b);
    check(b.isConnected && node.getAttribute('data-fx') === stage, `${name}：替わってすぐのスキップが効いた`);
    await until(() => !game.entering(), 1000);
    const at = now() - w.t0;
    press(b);
    check(node.isConnected && resultShown(node) && !skipOf(node), `${name}：スキップで決着にならない`);
    if (stops) check(!node.hasAttribute('data-fx'), `${name}：スキップで演出が終わらない`);
    while (node.isConnected && now() - w.t0 < at + 3000) {
      tapAt(box.left + box.width / 2, box.top + box.height / 2);
      if (node.isConnected) tapAt(r.left + r.width / 2, r.top + r.height / 2);
      await sleep(40);
    }
    check(near(w.next, at + VERDICT) && w.left !== null && w.left >= at + VERDICT - 2, `${name}：スキップのあと次へが 800ms で出ない（${w.next - at}）`);
  }

  // ---- 止まったリール ----
  const sounds = [];
  const play = ui.sound.play;
  ui.sound.play = function (n) {
    sounds.push(n);
    return play.apply(this, arguments);
  };
  const stopsHeard = () => sounds.filter((n) => /^reel/.test(n));
  for (const name of want.filter((n) => /リール$/.test(n))) {
    const c = find(name);
    const zone = name !== 'リール';
    const reel = async () => {
      game.proceed({ state: c.before, events: [] });
      await sleep(300);
      sounds.length = 0;
      game.proceed({ state: c.res.state, events: c.res.events }, { screen: 'practice', draft: { stopped: true } });
      return top();
    };
    const total = (zone ? ui.timing.wait('zone') : 0) + ui.timing.wait('reels');
    // 途中のタップ：止め切るだけ。音は残りのうちいちばん大きい格の1回。500ms は進まず、過ぎたら1回で進む
    for (const cut of [zone ? 400 : 100, total - 300]) {
      const node = await reel();
      const t0 = now();
      await sleep(cut);
      const before = stopsHeard();
      press(primary());
      const at = now();
      check(node.isConnected && !node.hasAttribute('data-fx') && !node.hasAttribute('data-fx-live'), `${name}：${cut}ms のタップでリールが止め切らない・先へ進んだ`);
      check(stopsHeard().length === before.length + 1, `${name}：${cut}ms のタップの停止の音が ${stopsHeard().length - before.length}回`);
      if (!before.length && !zone) check(/^reel(Huge|Super)$/.test(stopsHeard()[0]), `${name}：いちばん大きい格の音でない（${stopsHeard()[0]}）`);
      while (now() - at < REELS - 30) {
        press(primary());
        await sleep(40);
      }
      check(node.isConnected, `${name}：止め切ってから 500ms より前に進んだ`);
      await sleep(Math.max(0, at + REELS + 30 - now()));
      press(primary());
      check(!node.isConnected, `${name}：500ms のあとの1回で進まない`);
      check(now() - t0 < cut + REELS + 200, `${name}：止め切るのに時間がかかりすぎ`);
    }
    // 途中で止め切ったあと何も押さない：自動の待ちは止め切った時から
    {
      const node = await reel();
      await sleep(300);
      press(primary());
      const at = now();
      await until(() => !node.isConnected, 4000);
      check(near(now() - at, ui.timing.wait('practice')), `${name}：止め切ってからの自動の待ちが ${now() - at}ms`);
    }
    // 自然に止まった時：500ms は進まない。何も押さない長さは今のまま
    {
      const node = await reel();
      const t0 = now();
      await until(() => !node.hasAttribute('data-fx'), 6000);
      const at = now();
      check(near(at - t0, total), `${name}：止まり終えるまでが ${at - t0}ms`);
      await sleep(300);
      press(primary());
      check(node.isConnected, `${name}：自然に止まって 300ms で進んだ`);
      await sleep(230);
      press(primary());
      check(!node.isConnected, `${name}：自然に止まって 500ms のあとの1回で進まない`);
    }
    {
      const node = await reel();
      const t0 = now();
      await until(() => !node.isConnected, 9000);
      check(near(now() - t0, total + ui.timing.wait('practice')), `${name}：何も押さない長さが ${now() - t0}ms`);
    }
  }

  return { ok: fails.length === 0, text: (fails.length ? '不合格：' + fails.join(' ／ ') : `skip: ${done}件を確かめた`) + `（${notes.join('、')}）` };
}

async function run(want, mutate, looks) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dopa-skip-'));
  try {
    const b = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'build.mjs')], { cwd: ROOT, encoding: 'utf8' });
    assert.equal(b.status, 0, `ビルドできない：${b.stdout}${b.stderr}`);
    const page = path.join(dir, 'page.html');
    const html = fs.readFileSync(path.join(ROOT, 'dist', 'index.test.html'), 'utf8');
    fs.writeFileSync(page, mutate ? mutate(html) : html);
    const script = path.join(dir, 'eval.js');
    fs.writeFileSync(script, `(${inPage.toString()})(${JSON.stringify(want)}, ${!!looks})`);
    const args = [SHOT, 'title', '--no-presets', '--no-extra', '--sizes', (looks && looks.sizes) || '390x844', ...(looks && looks.safe ? ['--safe', looks.safe] : []), '--motion', 'normal', '--eval', script, '--dist', page, '--out', path.join(dir, 'shots')];
    return await new Promise((resolve, reject) => {
      const child = spawn(process.execPath, args, { cwd: ROOT });
      let out = '';
      for (const s of [child.stdout, child.stderr]) s.on('data', (d) => (out += d));
      child.on('error', reject);
      child.on('close', (status) => resolve({ status, out }));
    });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
const noChrome = (r) => r.status === 2 && /Chrome が見つかりません/.test(r.out);

test('T-720：試合は「スキップ」でだけ飛ばせ、「次へ」は決着から 800ms で出る。リールの途中のタップは止め切るだけで、500ms は進まない', async (t) => {
  const r = await run(['判定の試合', '世界王座戦の勝ち', 'アマの大会', 'リール']);
  if (noChrome(r)) return t.skip('Chrome がないので確かめていない（合格ではない）');
  assert.equal(r.status, 0, r.out.slice(-3000));
  assert.match(r.out, /skip: \d+件を確かめた/, 'ページの中の確かめが走っていない');
});

test('T-720 の検出力：「次へ」を隠さない1枚・止め切ってからの守りのない1枚は不合格になる', async (t) => {
  const r = await run(['アマの大会', 'リール'], (html) => {
    for (const [from, to] of [["primary.setAttribute('data-fx-pending','')", '0'], ['halt:500}', 'halt:0}']]) {
      assert.equal(html.split(from).length, 2, `書き換える字（${from}）が検査用の1枚にちょうど1つない`);
      html = html.replace(from, to);
    }
    return html;
  });
  if (noChrome(r)) return t.skip('Chrome がないので確かめていない（合格ではない）');
  assert.equal(r.status, 1, `不合格にならない\n${r.out.slice(-3000)}`);
  for (const word of ['次へが 800ms で出ない', '500ms より前に進んだ']) assert.ok(r.out.includes(word), `「${word}」で落ちない\n${r.out.slice(-3000)}`);
});

const LOOK_SIZES = '390x844,360x640,360x560,320x568';
test('「スキップ」の字は 13px 以上で札に収まり、押せる範囲は 44px 以上、演出のどの段でもほかの字に重ならない（名前は8文字どうし）', async (t) => {
  for (const [looks, pages] of [[{ sizes: LOOK_SIZES }, 4], [{ sizes: '393x852', safe: '59,34' }, 1]]) {
    const r = await run(['世界王座戦の勝ち', 'KO勝ち'], null, looks);
    if (noChrome(r)) return t.skip('Chrome がないので確かめていない（合格ではない）');
    assert.equal(r.status, 0, r.out.slice(-3000));
    assert.equal((r.out.match(/skip: \d+件を確かめた/g) || []).length, pages, `ページの中の確かめが走っていない\n${r.out.slice(-3000)}`);
  }
});

test('「スキップ」の見た目の検出力：字が 12px の1枚・字が札より大きい1枚は不合格になる', async (t) => {
  for (const [size, word] of [['var(--fs-min)', '12px'], ['20px', '字が札からはみ出す']]) {
    const r = await run(['KO勝ち'], (html) => {
      const rule = /(\.fi-skip\s*\{[^}]*font-size:\s*)var\(--fs-label\)/g;
      assert.equal((html.match(rule) || []).length, 1, 'スキップの字の大きさの指定が検査用の1枚にちょうど1つない');
      return html.replace(rule, `$1${size}`);
    }, { sizes: '360x640' });
    if (noChrome(r)) return t.skip('Chrome がないので確かめていない（合格ではない）');
    assert.equal(r.status, 1, `不合格にならない\n${r.out.slice(-3000)}`);
    assert.ok(r.out.includes(word), `「${word}」で落ちない\n${r.out.slice(-3000)}`);
  }
});
