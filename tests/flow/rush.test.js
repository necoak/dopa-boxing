'use strict';
// 連打で試合を飛ばさないこと（持ち主：qa。T-702 の完了条件1〜3・6 を、T-720 の完了条件5・8・9 の決まりに直した。D-188 (2)・D-195 (3)）と、
// 知らせ・選ぶ画面と結果カードの14画面が読まれないまま通り過ぎないこと（T-719 の完了条件1・3・5・6・8・10。D-189 (3)・D-193 (2)）。
// T-720 で替わった決まり（前は「途中のタップで決着までスキップ」）：試合はどこを押しても飛ばない（飛ばせるのは「スキップ」だけ）。
// 止まったリールは、途中のタップで止め切るだけで、止まってから 500ms は進まない。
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

// ページの中で動かす。企画書17節 V2（D-188 (2)・D-195 (3)）から先に決めた値：決着は0.8秒は見せる、替わってすぐのタップは
// 受け付けない、主ボタンの場所を連打しても決着までの長さは変わらない、止め切ったリールは 500ms は進まない。
// only があれば、その段だけを確かめる（検出力の確かめを短くする）。段の名前は 'mash'・'auto'・'enter'・'skip'・'reel'
async function inPage(only) {
  const SHOWN_MIN = 800;
  const HALT = 500;
  const SAME = 100; // 「決着まで同じ」の許し（ミリ秒。スキップされると秒の単位で早くなる）
  const { ui, engine: E, config } = globalThis.Dopa;
  const game = ui.game;
  const app = document.getElementById('app');
  const now = () => performance.now();
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const fails = [];
  const done = [];
  const notes = [];
  const check = (ok, what) => {
    done.push(what);
    if (!ok) fails.push(what);
  };
  const runs = (name) => !only || only.includes(name);

  // ---- エンジンで、目当ての期の直前まで進める ----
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
  const fought = (kind, extra) => (ev) => {
    const s = get(ev, 'fightStarted');
    return !!s && !doctor(ev) && kind(s.kind, s) && (!extra || extra(ev));
  };
  const is = (name) => (kind) => kind === name;
  const fightCase = {
    ふつうの試合: () => find(fought(is('c4')), '4回戦'),
    防衛戦: () => find(fought(is('defense'), (ev) => !!get(ev, 'titleDefended')), '防衛戦'),
    世界王座戦: () => find(fought(is('titleWorld')), '世界王座戦'),
    KO負け: () => find(fought((k, s) => !!s.opponent && !/^title/.test(k), (ev) => get(ev, 'fightResult').result === 'koLoss'), 'KO負け'),
    ドクターストップ: () => find((ev) => !!get(ev, 'fightStarted') && !!get(ev, 'fightStarted').opponent && doctor(ev), 'ドクターストップ'),
    アマの大会: () => find(fought(is('amateur')), 'アマの大会'),
  };

  // ---- 画面 ----
  const top = () => app.firstElementChild;
  const fight = () => (top() && top().classList.contains('fi') ? top() : null);
  const primary = () => app.querySelector('[data-primary]');
  const ready = () => app.querySelector('.pr[data-step="ready"] [data-primary]');
  const skipIn = (node) => node.querySelector('[data-action="skip"]');
  const visible = (n) => !!n && getComputedStyle(n).visibility === 'visible';
  const click = (n) => n.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
  const center = (n) => {
    const r = n.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  };
  // 画面のその場所を指で押す（見えない主ボタンの場所なら、下にあるものに当たる）
  const tapAt = ([x, y]) => {
    const n = document.elementFromPoint(x, y);
    if (n) click(n);
  };
  // 主ボタンに指で1回押す（見えていなくても、要素に直接送る。練習の「スピン」は押し始めで回る。ほかは click）
  function tap() {
    const b = primary();
    if (!b) return;
    const [x, y] = center(b);
    const init = { bubbles: true, cancelable: true, pointerId: 9, pointerType: 'touch', button: 0, clientX: x, clientY: y };
    const spin = b === ready();
    b.dispatchEvent(new PointerEvent('pointerdown', init));
    // 「スピン」は押し始めで画面が替わるので、指を離したことは window に届ける（離さないと押しっぱなしになる）
    (b.isConnected ? b : window).dispatchEvent(new PointerEvent('pointerup', init));
    if (b.isConnected && !spin) b.dispatchEvent(new MouseEvent('click', init));
  }
  // 練習の画面（スピンの前）から試合の画面へ
  async function open(c) {
    game.proceed({ state: c.before, events: [] });
    await sleep(350);
    game.proceed({ state: c.res.state, events: c.res.events }, { screen: 'fight' });
    return fight();
  }
  const resultShown = (node) => {
    const label = node.querySelector('[data-result-label]');
    return !!label && !label.closest('[data-fx-pending]') && !['card', 'stakes'].includes(node.getAttribute('data-fx')) && getComputedStyle(label).visibility === 'visible' && label.getBoundingClientRect().height > 0;
  };
  // 決着の字が見えた時、「次へ」が見えた時、試合の画面が消えた時
  function watch(node) {
    const out = { shown: now(), verdict: null, next: null, left: null };
    const next = node.querySelector('[data-primary]');
    const look = () => {
      if (out.left !== null) return;
      if (!node.isConnected) {
        out.left = now();
        mo.disconnect();
        return;
      }
      if (out.verdict === null && resultShown(node)) out.verdict = now();
      if (out.next === null && visible(next)) out.next = now();
    };
    const mo = new MutationObserver(look);
    mo.observe(app, { subtree: true, childList: true, attributes: true });
    look();
    return out;
  }
  const until = async (test, ms) => {
    const end = now() + ms;
    while (!test() && now() < end) await sleep(20);
    return test();
  };

  // (1) 主ボタンの場所を 100ms おきに連打：決着までの長さは何も押さない回と同じ、決着は0.8秒は残る、止まらない
  if (runs('mash')) {
    for (const name of Object.keys(fightCase)) {
      const c = fightCase[name]();
      let node = await open(c);
      const quiet = watch(node);
      await until(() => quiet.verdict !== null, 30000);
      check(quiet.verdict !== null, `何も押さない・${name}：決着が出る`);
      const base = quiet.verdict - quiet.shown;
      node = await open(c);
      const place = center(primary());
      const w = watch(node);
      // 演出のあいだ、「次へ」は見えず、キーボードの焦点も当たらない（アマの大会は演出がないので、守りのあいだだけ）
      const hidden = node.querySelector('[data-primary]');
      hidden.focus();
      check(!visible(hidden) && document.activeElement !== hidden, `${name}：演出のあいだの「次へ」が見える・焦点が当たる`);
      while (w.left === null && now() - w.shown < 30000) {
        if (!node.isConnected) break;
        tapAt(place);
        if (node.isConnected) tap();
        await sleep(100);
      }
      await sleep(0);
      const at = w.verdict === null ? -1 : w.verdict - w.shown;
      const seen = w.verdict === null || w.left === null ? 0 : Math.round(w.left - w.verdict);
      check(w.left !== null, `連打・${name}：試合の画面から先へ進む`);
      check(seen >= SHOWN_MIN - 1, `連打・${name}：決着が${SHOWN_MIN}ms以上見える（${seen}ms）`);
      check(Math.abs(at - base) <= SAME, `連打・${name}：決着までの長さが、何も押さない回と同じ（${Math.round(base)}ms → ${Math.round(at)}ms）`);
      notes.push(`${name} ${Math.round(base)}→${Math.round(at)}・${seen}`);
    }
  }

  // (2) 何も押さなければ、自動で先へ進む
  if (runs('auto')) {
    const node = await open(fightCase['ふつうの試合']());
    const w = watch(node);
    await until(() => w.left !== null, 15000);
    check(w.left !== null && w.left - w.verdict > 2000, '何も押さない：決着を今の長さ見せて、自動で次へ進む');
  }

  // (3) 替わってすぐは何も受け付けない（試合）。途中のタップは何もしない。「スキップ」でだけ決着まで進み、画面は移らない。
  // 「すぐ」は画面を移した直後に押す（機械が遅くても 250ms の境にかからない。境そのものは tests/build/guard.test.js）
  if (runs('enter')) {
    const node = await open(fightCase['ふつうの試合']());
    const before = node.getAttribute('data-fx');
    const same = () => node.isConnected && !!before && node.getAttribute('data-fx') !== null && !resultShown(node);
    tap();
    const b = skipIn(node);
    if (b) click(b);
    check(same() && node.getAttribute('data-fx') === before && (!b || b.isConnected), '試合に替わってすぐのタップは何もしない（スキップも）');
  }
  if (runs('skip')) {
    for (const name of ['ふつうの試合', '世界王座戦']) {
      const node = await open(fightCase[name]());
      const stops = node.hasAttribute('data-stop');
      const place = center(node.querySelector('[data-primary]'));
      await sleep(400);
      const stage = node.getAttribute('data-fx');
      tap();
      tapAt(place);
      click(node);
      check(node.isConnected && node.getAttribute('data-fx') !== null && !resultShown(node) && !!stage, `${name}：400ms のタップで決着まで飛ばない`);
      const b = skipIn(node);
      check(!!b && !!b.getAttribute('aria-label') && b.getBoundingClientRect().width >= 44 && b.getBoundingClientRect().height >= 44, `${name}：スキップがあり、読み上げの名前があって 44px 以上`);
      if (!b) continue;
      b.focus();
      check(document.activeElement === b, `${name}：スキップにキーボードの焦点が当たる`);
      const skipPlace = center(b);
      check(document.elementFromPoint(...skipPlace) === b, `${name}：スキップがいちばん手前`);
      click(b);
      const at = now();
      check(node.isConnected && resultShown(node) && !skipIn(node), `${name}：スキップで決着まで進み、画面は移らず、スキップは消える`);
      if (stops) check(!node.hasAttribute('data-fx'), `${name}：スキップで演出を終えた形になる`);
      // スキップを押した指で続けて押しても、800ms より前に「次へ」は効かない
      while (node.isConnected && now() - at < SHOWN_MIN - 100) {
        tapAt(skipPlace);
        if (node.isConnected) tapAt(place);
        if (node.isConnected) tap();
        await sleep(40);
      }
      check(node.isConnected, `${name}：スキップのあと 800ms より前に進まない`);
      await sleep(Math.max(0, at + SHOWN_MIN + 200 - now()));
      check(node.isConnected ? visible(node.querySelector('[data-primary]')) : !stops, `${name}：決着から1000msで「次へ」が見える`);
      if (node.isConnected) tap();
      check(!node.isConnected, `${name}：決着から1000msのタップは1回で進む`);
    }
  }

  // (4) 試合のあとの練習の画面：替わってすぐはスピンしない
  if (runs('enter')) {
    const node = await open(fightCase['ふつうの試合']());
    await sleep(400);
    const b = skipIn(node);
    if (b) click(b);
    await until(() => !node.isConnected, 6000);
    check(!!ready(), '試合のあとはスピンの前の練習の画面');
    tap();
    check(!!ready(), '練習に替わってすぐのタップでは回らない');
    await sleep(400);
    tap();
    check(!ready(), '練習の400msのタップで回る');
  }

  // (5) 止まったリール：途中のタップは止め切るだけ。止め切ってから（自然に止まった時も）500ms は進まない。「スピン」を実際に押して回す
  if (runs('reel')) {
    const quietTerm = (ev) => !!get(ev, 'reelStopped') && !get(ev, 'fightStarted') && !doctor(ev);
    const reelCase = {
      リール: find((ev) => quietTerm(ev) && !get(ev, 'zoneEnter') && ev.some((e) => e.type === 'reelStopped' && e.tier === config.reel.hugeTierFrom), '大当たりのリール'),
      ドパゾーンのリール: find((ev) => quietTerm(ev) && !!get(ev, 'zoneEnter'), 'ドパゾーンに入る期'),
    };
    for (const name of Object.keys(reelCase)) {
      const c = reelCase[name];
      const spin = async () => {
        game.proceed({ state: c.before, events: [] });
        await sleep(350);
        tap();
        return top();
      };
      const running = (node) => node.hasAttribute('data-fx');
      // 途中のタップは止め切るだけ。そのあと連打しても 500ms は進まず、過ぎた1回で進む
      let node = await spin();
      check(node.getAttribute('data-step') === 'stopped' && running(node), `${name}：スピンで回り始める`);
      await sleep(300);
      tap();
      let at = now();
      check(node.isConnected && !running(node), `${name}：途中のタップは止め切るだけで進まない`);
      while (node.isConnected && now() - at < HALT - 60) {
        tap();
        await sleep(40);
      }
      check(node.isConnected, `${name}：止め切ってから 500ms より前に進まない（途中のタップ）`);
      await sleep(Math.max(0, at + HALT + 40 - now()));
      tap();
      check(!node.isConnected, `${name}：止め切ってから 500ms のあとの1回で進む`);
      // 自然に止まった時も 500ms
      node = await spin();
      await until(() => !running(node), 6000);
      at = now();
      await sleep(300);
      tap();
      check(node.isConnected, `${name}：自然に止まって 300ms のタップでは進まない`);
      await sleep(Math.max(0, at + HALT + 60 - now()));
      tap();
      check(!node.isConnected, `${name}：自然に止まって 500ms のあとの1回で進む`);
      // 回した直後から 100ms おきに連打しても、止まった形は 500ms 以上見える
      node = await spin();
      let stopped = running(node) ? null : now();
      const mo = new MutationObserver(() => {
        if (stopped === null && node.isConnected && !running(node)) stopped = now();
      });
      mo.observe(node, { attributes: true });
      const from = now();
      while (node.isConnected && now() - from < 4000) {
        await sleep(100);
        if (node.isConnected) tap();
        if (stopped === null && node.isConnected && !running(node)) stopped = now();
      }
      mo.disconnect();
      const seen = stopped === null ? 0 : Math.round(now() - stopped);
      check(!node.isConnected && seen >= HALT - 5, `${name}：100ms おきの連打で、止まったリールが 500ms 以上見える（${seen}ms）`);
    }
  }

  return { ok: fails.length === 0, text: (fails.length ? '不合格：' + fails.join(' ／ ') : `rush: ${done.length}件を確かめた`) + (notes.length ? `（決着まで・見えた：${notes.join('、')}）` : '') };
}

// ---------------------------------------------------------------------------
// T-719：知らせ・選ぶ画面と結果カードの14画面。着いてから 500ms のあいだのタップはすべて捨てる（主ボタン・選ぶ札・2回押しの
// 1回目・戻る）。画面の一覧は src/ui/game.js から写さず、完了条件1の文から書く。どの画面も、エンジンで直前まで進めて、
// 実際の操作（game.act）で着く（?screen= の見本には守りがないので使わない）。指は作った click
// ---------------------------------------------------------------------------
// only があれば、その画面だけを確かめる（検出力の確かめを短くする）
async function inNotices(only) {
  const GUARD = 500;
  const { ui, engine: E, config, save } = globalThis.Dopa;
  const game = ui.game;
  const app = document.getElementById('app');
  const now = () => performance.now();
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const fails = [];
  let done = 0;
  const check = (ok, what) => {
    done++;
    if (!ok) fails.push(what);
  };

  // 画面からエンジンへ進む口を数える（守りのあいだは1回も呼ばれないこと）
  let calls = 0;
  for (const name of ['act', 'proceed', 'begin', 'beginLast', 'toTitle', 'openOutside']) {
    const real = game[name];
    game[name] = function () {
      calls++;
      return real.apply(this, arguments);
    };
  }

  // ---- 14画面それぞれの、着く直前の状態と操作をさがす（でたらめな操作。乱数はシード付き） ----
  const WANT = ['gymrank', 'protest', 'promote', 'milestone', 'injury', 'honor', 'gym', 'transfer', 'seniors', 'weight', 'titlechoice', 'advice', 'classchange', 'result'];
  const screenOf = (res) =>
    res.state.phase === 'result' && res.events.some((e) => e.type === 'retired' && e.ending === 'honorable') ? 'honor' : game.screenFor(res.state.phase);
  const found = {};
  let twoInjuries = null;
  const saved = [];
  for (let seed = 1; seed <= 4000 && (WANT.some((n) => !found[n]) || !twoInjuries); seed++) {
    const mode = seed % 2 ? 'normal' : 'veryEasy';
    const list = saved.slice(0, 3);
    let st = E.create({ seed, mode, saved: list });
    const roll = globalThis.Dopa.rng.create(seed * 31 + 5);
    for (let n = 0; st.phase !== 'result' && n < 3000; n++) {
      let a;
      if (st.phase === 'mode') a = { type: 'chooseMode', mode };
      else if (st.phase === 'create') a = { type: 'createBoxer', name: '連打', style: config.styles[seed % 3].key };
      else {
        const usable = E.actions(st).filter((x) => x.type !== 'back' && x.type !== 'quit');
        a = usable[roll.int(usable.length)];
      }
      const res = E.apply(st, a);
      const name = screenOf(res);
      const second = res.state.queue && res.state.queue[0] && res.state.queue[1] && res.state.queue[0].phase === 'injury' && res.state.queue[1].phase === 'injury';
      if (WANT.includes(name) && !found[name] && a.type !== 'createBoxer') found[name] = { state: st, action: a, saved: list };
      if (second && !twoInjuries) twoInjuries = { state: st, action: a, saved: list };
      st = res.state;
    }
    if (st.phase === 'result' && saved.length < 3) {
      const row = save.toRecord(st);
      if (row) saved.push(row);
    }
  }
  for (const n of WANT) check(!!found[n], `${n}：着く形が見つからない`);
  check(!!twoInjuries, '怪我が2つ続く形が見つからない');

  const top = () => app.firstElementChild;
  const primary = () => app.querySelector('[data-primary]');
  const click = (node) => node.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
  const arrive = (c) => game.act({ state: c.state, events: [], saved: c.saved }, c.action);
  // いまの画面の全部の要素を1回ずつ押す。何かが起きたら（エンジンへ進んだ・画面の中身が変わった）その内容を返す
  function tapAll() {
    const before = app.innerHTML;
    const n = calls;
    for (const node of [...app.querySelectorAll('*')]) if (node.isConnected) click(node);
    return calls !== n ? 'エンジンへ進んだ' : app.innerHTML !== before ? '画面の中身が変わった' : '';
  }
  // 着いた直後に呼ぶ。守りのあいだ3回全部押しても何も起きず、明けたあとに勝手に効かないこと
  async function guarded(label, start) {
    const node = top();
    for (const at of [0, 250, 420]) {
      await sleep(Math.max(0, start + at - now()));
      const t = now() - start;
      if (t >= GUARD - 5) continue; // 機械が遅くて境を過ぎた回は数えない
      check(game.entering() === true, `${label}：${at}ms で entering() が偽`);
      const got = tapAll();
      check(got === '', `${label}：${at}ms のタップで${got}`);
      if (got) return;
    }
    await sleep(Math.max(0, start + 700 - now()));
    check(top() === node && !app.querySelector('[data-armed]'), `${label}：守りの中のタップが、明けたあとに効いた`);
    check(game.entering() === false, `${label}：700ms でも entering() が真`);
  }
  // 明けたあと：主ボタンを1回で先へ進む。2回押しの印のあるものは2回。演出の途中の止まる画面（知らせの F6。
  // 入れ物の data-fx がある）は、1回目が演出を終えるだけなので、もう1回。どれも守りを入れる前と同じ回数
  function press(label) {
    const node = top();
    const b = primary();
    check(!!b, `${label}：主ボタンがない`);
    if (!b) return;
    const want = 1 + (b.hasAttribute('data-confirm') ? 1 : 0) + (node.matches('[data-fx]') ? 1 : 0);
    const n = calls;
    for (let i = 0; i < want && top() === node; i++) click(b);
    check(calls > n && top() !== node, `${label}：明けたあとの主ボタン${want}回で進まない`);
  }

  // gymrank はタップなしでも進むので、最後に回す
  for (const name of WANT.filter((x) => x !== 'gymrank').concat('gymrank')) {
    if (!found[name] || (only && !only.includes(name))) continue;
    arrive(found[name]);
    const start = now();
    check(!!primary() || name === 'weight', `${name}：主ボタンがない（着いた画面が違う）`);
    await guarded(name, start);
    press(name);

    // 100ms おきの連打でも 500ms 以上見える
    arrive(found[name]);
    const from = now();
    const node = top();
    while (top() === node && now() - from < 1500) {
      const b = primary();
      if (b) click(b);
      if (top() === node) await sleep(100);
    }
    const seen = Math.round(now() - from);
    check(top() !== node && seen >= GUARD - 1, `${name}：100msおきの連打で ${seen}ms しか見えない・または進まない`);
  }

  // 同じ名前の画面が続くとき：2つめも数え直す。怪我が2つ続く形は、1つめの「次へ」で2つめに着く
  if (twoInjuries && !only) {
    arrive(twoInjuries);
    await sleep(600);
    const first = top();
    click(primary());
    const start = now();
    check(top() !== first && game.current().view.phase === 'injury', '怪我の2つめに着かない');
    await guarded('怪我の2つめ', start);
  }
  if (found.gymrank && !only) {
    arrive(found.gymrank);
    const data = game.current();
    await sleep(600);
    game.proceed(data);
    await guarded('序列の発表の2つめ', now());
  }

  // 押しっぱなしで着いても半分にしない（250ms で明けない）
  if (!only) {
    game.grip({ pointerId: 9 }, document.body, true);
    arrive(found.protest);
    const start = now();
    await guarded('押しっぱなしで着いたプロテスト', start);
    window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 9 }));
  }

  return { ok: fails.length === 0, text: fails.length ? '不合格：' + fails.join(' ／ ') : `notices: ${done}件を確かめた` };
}

// mutate：検査用の1枚の字を書き換える（検出力の確かめ）。fn はページの中で動かす関数
async function run(mutate, fn = inPage, arg = undefined) {
  const b = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'build.mjs')], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(b.status, 0, `ビルドできない：${b.stdout}${b.stderr}`);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dopa-rush-'));
  try {
    const page = path.join(dir, 'page.html');
    const html = fs.readFileSync(PAGE, 'utf8');
    fs.writeFileSync(page, mutate ? mutate(html) : html);
    const script = path.join(dir, 'eval.js');
    fs.writeFileSync(script, `(${fn.toString()})(${arg === undefined ? '' : JSON.stringify(arg)})`);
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

// 検出力（T-720）：どれも上の確かめが落ちる。
// a. 途中のタップで決着までスキップする形（T-720 の前の形）に戻し、入れ替わりの守りと止め切ってからの守りを外した1枚
// b. 止まったリールの途中のタップで、止め切らずに次へ進む形に戻した1枚
test('連打の検出力：守りを外した1枚は不合格になる', async (t) => {
  const cases = [
    {
      marks: [
        ["if(!game.entering()&&!primary.hasAttribute('data-fx-pending'))go()", "if(!game.entering())primary.hasAttribute('data-fx-pending')?fx&&fx.skip():go()"],
        ['enter:250', 'enter:0'],
        ['halt:500}', 'halt:0}'],
      ],
      only: ['mash', 'enter', 'reel'],
      words: ['連打・ふつうの試合：決着までの長さが、何も押さない回と同じ', '練習に替わってすぐのタップでは回らない', 'リール：止め切ってから 500ms より前に進まない', 'リール：自然に止まって 300ms のタップでは進まない'],
    },
    {
      marks: [['if(fx.running()){fx.finish();settle();startWait()}else if(!calm||calm())afterStop()', 'afterStop()']],
      only: ['reel'],
      words: ['リール：途中のタップは止め切るだけで進まない', '自然に止まって 300ms のタップでは進まない'],
    },
  ];
  for (const c of cases) {
    const r = await run(
      (html) =>
        c.marks.reduce((text, [from, to]) => {
          assert.equal(text.split(from).length, 2, `書き換える字（${from}）が検査用の1枚にちょうど1つない。形が変わったら、この確かめも直す`);
          return text.replace(from, () => to);
        }, html),
      inPage,
      c.only
    );
    if (noChrome(r)) return t.skip('Chrome がないので確かめていない（合格ではない）');
    assert.equal(r.status, 1, `不合格にならない\n${r.out.slice(-3000)}`);
    for (const word of c.words) assert.ok(r.out.includes(word), `「${word}」で落ちない\n${r.out.slice(-3000)}`);
  }
});

test('T-719：14画面は着いてから500msのあいだタップを捨て、100msおきの連打でも500ms以上見える', async (t) => {
  const r = await run(null, inNotices);
  if (noChrome(r)) return t.skip('Chrome がないので確かめていない（合格ではない）');
  assert.equal(r.status, 0, r.out.slice(-3000));
  assert.match(r.out, /notices: \d+件を確かめた/, 'ページの中の確かめが走っていない');
});

// 検出力：守り notice の長さを0にした1枚と、守る画面の一覧から引退勧告だけを抜いた1枚は、上の確かめが落ちる
test('T-719 の検出力：守りを外した1枚は不合格になる', async (t) => {
  const cases = [
    { from: 'notice:500', to: 'notice:0', only: ['titlechoice', 'result', 'gymrank'], words: ['gymrank：0ms のタップで', 'titlechoice：0ms のタップで', 'result：0ms のタップで'] },
    { from: "'titlechoice','advice','classchange'", to: "'titlechoice','classchange'", only: ['advice'], words: ['advice：0ms のタップで'] },
  ];
  for (const c of cases) {
    const r = await run((html) => {
      assert.equal(html.split(c.from).length, 2, `書き換える字（${c.from}）が検査用の1枚にちょうど1つない。形が変わったら、この確かめも直す`);
      return html.replace(c.from, c.to);
    }, inNotices, c.only);
    if (noChrome(r)) return t.skip('Chrome がないので確かめていない（合格ではない）');
    assert.equal(r.status, 1, `不合格にならない（${c.to}）\n${r.out.slice(-3000)}`);
    for (const word of c.words) assert.ok(r.out.includes(word), `「${word}」で落ちない（${c.to}）\n${r.out.slice(-3000)}`);
  }
});
