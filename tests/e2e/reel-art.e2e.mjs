// リールの絵柄と指標名の折れの【動き】のテスト（T-406。持ち主：e2e）
// 見本の見た目は screens.e2e.mjs の基準画像と自己テストが見る。ここでは、本物のエンジンでスピンした練習の画面
// （?screen=practice から主ボタンだけで期を進める）で、完了条件1・2・4 をテストの側の期待で確かめる。
//
// (1) reel-art spin：何期かスピンして、止まったリールのたびに
//     - 止まったリール（data-tier）は7本で、data-tier はスピンの前にエンジン（Dopa.engine.apply）で読んだ reelStopped の tier と同じ。
//       役の格のキーは config.reel.tiers のどれか
//     - 全部のリールに絵（data-reel-art）があり、読み上げない（aria-hidden="true"）。見えている部品は窓（.pr-reel-window）の中
//     - 絵の印（見えているグローブの数・炎・星・光の筋・グローブの色と線）は、同じ格なら同じ、格が違えば違う（期をまたいで集める）
//     - 指標名（data-metric-label）は reelStopped の metric.label のまま。行の切れ目は語のまとまり（data-phrase）の境目だけで、
//       持ち越しの2で名指しされた語（WORDS）は1行の中に収まる。欄の高さからはみ出さない
//     360×640 の環境では、360×560 でも同じことを確かめる（SHORT_VIEWPORT）
// (2) reel-art tiers：本物のスピンでは出にくい格（ドパ級は1本 0.1%）も、止まったリールの data-tier を config.reel.tiers の
//     7つに順に差し替えて絵の印を読む（絵が data-tier だけで決まることの確かめ）。7つとも違い、格が上がるほど部品が減らない
//     （企画書2節「格が上がるほどグローブの数や光、炎が増える」）。ドパ級がいちばん多い
// (3) reel-art motion：演出が動く設定（T-401 の場面 reels）のスピンでも、止まり終えた絵の印が格のとおり
// 演出の【動き】（T-401）は fx.e2e.mjs、流れは flow.e2e.mjs が見る（変えない）
import { test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { PAGE, SHORT_VIEWPORT, guard, waitReady } from './support.mjs';

const SPINS = 8; // 本物のスピンで確かめる期の数（1期に7本。伸びなし〜大はほぼ出る）
const WALK_TAPS = 40; // 次のスピンの前まで主ボタンを押す回数の上限

// 持ち越しの2（docs/backlog.md）と T-406 の完了条件2で、途中で折れていたと名指しされた語。指標名に出るなら1行に収まる
const WORDS = ['サンドバッグ', '衝撃値', 'パンチ数', '有効打率', '被弾率', 'スパー', '打ち込み', '耐久', '疲労', '抜ける', '連続'];

async function open(app, browser, query) {
  await app.open(`${PAGE}?${query}`);
  await waitReady(browser);
}

// ページの中で：絵の印と指標名の行を読む関数を window に置く（スピンの直後に MutationObserver の中から同期で読むため）
const install = (browser) => browser.evaluate(() => {
  const w = window;
  const shown = (node, stop) => {
    if (!node) return false;
    for (let n = node; n && n.nodeType === 1; n = n.parentNode) {
      if (getComputedStyle(n).display === 'none' || getComputedStyle(n).visibility === 'hidden') return false;
      if (n === stop) break;
    }
    const r = node.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  // 絵の印。テストの側で数える（画面の自己テストの関数は使わない）
  w.__artSig = (art) => {
    if (!art) return null;
    const gloves = Array.from(art.querySelectorAll('[data-art-glove]')).filter((g) => shown(g, art));
    const mitt = gloves.length ? gloves[0].querySelector('path') : null;
    const cs = mitt ? getComputedStyle(mitt) : null;
    const parts = {
      gloves: gloves.length,
      flames: shown(art.querySelector('[data-art-part="flames"]'), art) ? 1 : 0,
      stars: Array.from(art.querySelectorAll('[data-art-part="stars"] svg')).filter((s) => shown(s, art)).length,
      light: getComputedStyle(art).backgroundImage !== 'none' ? 1 : 0,
    };
    return { ...parts, color: cs ? `${cs.fill}|${cs.stroke}|${cs.strokeDasharray}` : '-' };
  };
  // 指標名の行：1字ずつの位置から行に分ける（縦の中心が前の行の上下の中にあれば同じ行）
  w.__labelLines = (label) => {
    const lines = [];
    const walker = document.createTreeWalker(label, NodeFilter.SHOW_TEXT);
    for (let t = walker.nextNode(); t; t = walker.nextNode()) {
      const chars = Array.from(t.data);
      let off = 0;
      for (const ch of chars) {
        const range = document.createRange();
        range.setStart(t, off);
        range.setEnd(t, off + ch.length);
        off += ch.length;
        const rects = Array.from(range.getClientRects()).filter((r) => r.width > 0.1 || r.height > 0.1);
        const r = rects.length ? rects[rects.length - 1] : range.getBoundingClientRect();
        const mid = (r.top + r.bottom) / 2;
        const last = lines[lines.length - 1];
        if (last && mid >= last.top && mid <= last.bottom) last.text += ch;
        else lines.push({ text: ch, top: r.top, bottom: r.bottom });
      }
    }
    return lines.map((l) => l.text);
  };
  w.__readReels = () => {
    const app = document.getElementById('app');
    return Array.from(app.querySelectorAll('[data-reels] .pr-reel')).map((n) => {
      const art = n.querySelector('[data-reel-art]');
      const win = n.querySelector('.pr-reel-window');
      const label = n.querySelector('[data-metric-label]');
      const wr = win ? win.getBoundingClientRect() : null;
      const out = [];
      if (art && wr) {
        for (const part of art.querySelectorAll('[data-art-part], [data-art-glove]')) {
          if (!shown(part, art)) continue;
          const r = part.getBoundingClientRect();
          if (r.left < wr.left - 0.5 || r.right > wr.right + 0.5 || r.top < wr.top - 0.5 || r.bottom > wr.bottom + 0.5) out.push(part.getAttribute('data-art-part') || `glove${part.getAttribute('data-art-glove')}`);
        }
      }
      return {
        ability: n.getAttribute('data-ability'),
        tier: n.getAttribute('data-tier'),
        art: !!art,
        hidden: art ? art.getAttribute('aria-hidden') : null,
        sig: art ? w.__artSig(art) : null,
        outside: out,
        label: label ? label.textContent : null,
        phrases: label ? Array.from(label.querySelectorAll('[data-phrase]')).map((p) => p.textContent) : [],
        lines: label ? w.__labelLines(label) : [],
        overflow: label ? label.scrollHeight - label.clientHeight : 0,
      };
    });
  };
  return true;
});

// 主ボタンだけで、次の期のスピンの前（practice の ready）まで進む。待ち時間0（setScale(0)）で、自動で進む所は待つ
const walkToReady = (browser, max) => browser.evaluate(async (max) => {
  const D = globalThis.Dopa;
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
    const pr = app.getAttribute('data-screen') === 'practice' ? app.querySelector('.pr[data-step]') : null;
    if (pr && pr.getAttribute('data-step') === 'ready') return { ok: true, taps };
    if (app.querySelector('[data-auto]')) continue;
    if (taps >= max) break;
    const b = app.querySelector('[data-primary]');
    if (!b) return { ok: false, why: `主ボタンがない（${app.getAttribute('data-screen')}）`, taps };
    b.click();
    taps++;
  }
  return { ok: false, why: `主ボタンを ${taps} 回押してもスピンの前に着かない`, taps };
}, max);

// スピンの前にエンジンで結果を読み、スピンして、止まったリールを描いた最初（演出なし）の #app をその場で読む
const spinAndRead = (browser) => browser.evaluate(async () => {
  const D = globalThis.Dopa;
  const cur = D.ui.game.current();
  const spin = cur.actions.find((a) => a.type === 'spin');
  if (!spin) return { ok: false, why: 'スピンの操作がない' };
  const evs = D.engine.apply(cur.state, spin).events;
  const want = {};
  for (const e of evs) if (e.type === 'reelStopped') want[e.ability] = { tier: e.tier, label: e.metric ? e.metric.label : null };
  const term = cur.view.boxer.term;
  const app = document.getElementById('app');
  let got = null;
  const look = () => {
    if (got) return;
    const pr = app.getAttribute('data-screen') === 'practice' ? app.querySelector('.pr[data-step]') : null;
    const now = D.ui.game.current();
    if (!pr || pr.getAttribute('data-step') !== 'stopped' || now.view.boxer.term !== term + 1) return;
    if (app.querySelector('[data-fx]')) return;
    got = window.__readReels();
  };
  const mo = new MutationObserver(look);
  mo.observe(app, { attributes: true, childList: true, subtree: true, characterData: true });
  const b = app.querySelector('[data-primary][data-action="spin"]');
  if (!b) { mo.disconnect(); return { ok: false, why: 'スピンのボタンがない' }; }
  b.click();
  look();
  for (let i = 0; i < 200 && !got; i++) await new Promise((r) => setTimeout(r, 10));
  mo.disconnect();
  return got ? { ok: true, term: term + 1, want, reels: got, tiers: D.config.reel.tiers.map((t) => t.key), order: D.config.abilityKeys.slice() } : { ok: false, why: '止まったリールの画面が描かれない' };
});

const problems = (browser) => browser.evaluate(() => window.__dopaProblems || ['記録がない（guard を呼んでいない）']);

// 指標名の行の切れ目が、語のまとまりの境目だけで、WORDS が1行に収まるか
function labelBreaks(reel) {
  const bad = [];
  const text = reel.label || '';
  if (reel.lines.join('') !== text) bad.push(`行をつなぐと「${reel.lines.join('')}」（「${text}」のはず）`);
  if (reel.phrases.join('') !== text) bad.push(`語のまとまりをつなぐと「${reel.phrases.join('|')}」`);
  const bounds = new Set();
  let at = 0;
  for (const p of reel.phrases) bounds.add((at += Array.from(p).length));
  let cut = 0;
  const cuts = [];
  for (const l of reel.lines.slice(0, -1)) cuts.push((cut += Array.from(l).length));
  for (const c of cuts) if (!bounds.has(c)) bad.push(`語のまとまりの途中で折れた（${reel.lines.join('／')}。まとまり ${reel.phrases.join('|')}）`);
  const chars = Array.from(text);
  for (const word of WORDS) {
    const wl = Array.from(word).length;
    for (let i = 0; i + wl <= chars.length; i++) {
      if (chars.slice(i, i + wl).join('') !== word) continue;
      if (cuts.some((c) => c > i && c < i + wl)) bad.push(`「${word}」が途中で折れた（${reel.lines.join('／')}）`);
    }
  }
  if (reel.lines.length > 2) bad.push(`${reel.lines.length}行（${reel.lines.join('／')}）`);
  if (reel.overflow > 1) bad.push(`欄の高さから ${reel.overflow}px はみ出す`);
  return bad;
}

const sigKey = (s) => (s ? `グローブ${s.gloves}/炎${s.flames}/星${s.stars}/光${s.light}/${s.color}` : 'なし');

test('reel-art spin', async ({ app, browser }) => {
  const net = await guard(browser);
  await open(app, browser, 'screen=practice');
  const size = await browser.evaluate(() => ({ w: innerWidth, h: innerHeight }));
  const views = [null];
  if (size.w === 360 && size.h === 640) views.push(SHORT_VIEWPORT);
  const probs = [];
  for (const vp of views) {
    const where0 = vp ? `${vp.width}×${vp.height}` : `${size.w}×${size.h}`;
    if (vp) await browser.setViewport(vp);
    await open(app, browser, 'screen=practice');
    await install(browser);
    const byTier = {};
    const seen = new Set();
    const labels = new Set();
    const bad = [];
    for (let i = 0; i < SPINS; i++) {
      const w = await walkToReady(browser, WALK_TAPS);
      expect(w.ok, `${where0}：${i + 1}回目のスピンの前に着かない：${w.why}`).toBe(true);
      const r = await spinAndRead(browser);
      expect(r.ok, `${where0}：${i + 1}回目のスピン：${r.why}`).toBe(true);
      const where = `${where0}・${r.term}期目`;
      const stopped = r.reels.filter((x) => x.tier !== null);
      expect.soft(stopped.map((x) => x.ability), `${where}：止まったリール`).toEqual(r.order);
      for (const x of r.reels) {
        const want = r.want[x.ability];
        if (!want) { bad.push(`${where} ${x.ability}：エンジンの reelStopped がない`); continue; }
        if (x.tier !== want.tier) bad.push(`${where} ${x.ability}：data-tier が ${x.tier}（エンジンは ${want.tier}）`);
        if (!r.tiers.includes(x.tier)) bad.push(`${where} ${x.ability}：役の格 ${x.tier} が config.reel.tiers にない`);
        if (!x.art) { bad.push(`${where} ${x.ability}（${x.tier}）：絵がない`); continue; }
        if (x.hidden !== 'true') bad.push(`${where} ${x.ability}：絵の aria-hidden が ${x.hidden}`);
        if (x.outside.length) bad.push(`${where} ${x.ability}：絵の部品 ${x.outside.join(',')} が窓の外`);
        const s = x.sig;
        if (!s || s.gloves + s.flames + s.stars + s.light === 0) bad.push(`${where} ${x.ability}（${x.tier}）：絵の部品が1つも見えない`);
        const key = sigKey(s);
        if (byTier[x.tier] && byTier[x.tier] !== key) bad.push(`${where}：${x.tier} の絵の印が期・リールで違う（${byTier[x.tier]} と ${key}）`);
        byTier[x.tier] = byTier[x.tier] || key;
        seen.add(x.tier);
        if (x.label !== want.label) bad.push(`${where} ${x.ability}：指標名が「${x.label}」（エンジンは「${want.label}」）`);
        for (const b of labelBreaks(x)) bad.push(`${where} ${x.ability} の指標名「${x.label}」：${b}`);
        labels.add(x.lines.join('／'));
      }
    }
    expect.soft(bad, `${where0}：止まったリールの絵と指標名`).toEqual([]);
    // 格が違えば絵の印が違う（本物のスピンで出た格のあいだで）
    const keys = Object.keys(byTier);
    const dup = keys.filter((a, i) => keys.some((b, j) => j < i && byTier[a] === byTier[b]));
    expect.soft(dup, `${where0}：ほかの格と絵の印が同じ格（${JSON.stringify(byTier)}）`).toEqual([]);
    expect.soft(seen.size >= 3, `${where0}：本物のスピンで出た格が ${[...seen].join(',')} だけ（${SPINS}期）`).toBe(true);
    expect.soft(labels.size >= 7, `${where0}：確かめた指標名が ${labels.size} 種類（${[...labels].join('、')}）`).toBe(true);
    probs.push(...(await problems(browser)));
  }
  expect.soft([...probs, ...net]).toEqual([]);
});

test('reel-art tiers', async ({ app, browser }) => {
  const net = await guard(browser);
  await open(app, browser, 'screen=practice');
  await install(browser);
  const w = await walkToReady(browser, WALK_TAPS);
  expect(w.ok, `スピンの前に着かない：${w.why}`).toBe(true);
  // 止まったリールを描いた画面で、自動で進まないように待ち時間を長くしてから止まったリールを1本ずつ差し替える
  await browser.evaluate(() => globalThis.Dopa.ui.timing.setScale(1000));
  await browser.evaluate(() => document.querySelector('#app [data-primary][data-action="spin"]').click());
  const got = await browser.evaluate(async () => {
    const D = globalThis.Dopa;
    const app = document.getElementById('app');
    for (let i = 0; i < 300; i++) {
      const pr = app.querySelector('.pr[data-step="stopped"]');
      if (pr && !app.querySelector('[data-fx]') && app.querySelectorAll('[data-reels] .pr-reel[data-tier]').length === D.config.abilityKeys.length) break;
      await new Promise((r) => setTimeout(r, 10));
    }
    const reels = Array.from(app.querySelectorAll('[data-reels] .pr-reel[data-tier]'));
    if (!reels.length) return { ok: false, why: '止まったリールがない' };
    const tiers = D.config.reel.tiers.map((t) => t.key);
    const out = {};
    // どのリールでも同じになるか（上段の1本目と下段の1本目）
    // 差し替えは、data-tier を変えた写しを元の場所に置いて読む（描いたあとの要素の属性を書き換えると、WebKit は
    // SVG の中に受け継ぐ色の変数を描き直さないことがある。画面は止まったリールを毎回作り直すので、写しで同じ条件にする）
    for (const reel of [reels[0], reels[reels.length - 1]]) {
      const row = {};
      for (const k of tiers) {
        const copy = reel.cloneNode(true);
        copy.setAttribute('data-tier', k);
        reel.replaceWith(copy);
        row[k] = window.__artSig(copy.querySelector('[data-reel-art]'));
        copy.replaceWith(reel);
      }
      out[reel.getAttribute('data-ability')] = row;
    }
    D.ui.timing.setScale(0);
    return { ok: true, tiers, out };
  });
  expect(got.ok, got.why).toBe(true);
  const rows = Object.entries(got.out);
  expect.soft(rows.length, '差し替えたリールの数').toBe(2);
  const [a, b] = rows;
  expect.soft(Object.fromEntries(got.tiers.map((k) => [k, sigKey(b[1][k])])), `${b[0]} と ${a[0]} で絵の印が違う（絵は data-tier だけで決まるはず）`).toEqual(Object.fromEntries(got.tiers.map((k) => [k, sigKey(a[1][k])])));
  const sigs = got.tiers.map((k) => sigKey(a[1][k]));
  const dup = got.tiers.filter((k, i) => sigs.indexOf(sigs[i]) !== i);
  expect.soft(dup, `ほかの格と絵の印が同じ格（${got.tiers.map((k, i) => `${k}=${sigs[i]}`).join('、')}）`).toEqual([]);
  // 格が上がるほど部品（グローブ・炎・星・光の筋）が減らない。いちばん上の格がいちばん多く、いちばん下より多い
  const count = got.tiers.map((k) => { const s = a[1][k]; return s.gloves + s.flames + s.stars + s.light; });
  const down = got.tiers.filter((k, i) => i > 0 && count[i] < count[i - 1]);
  expect.soft(down, `格が上がって部品が減った格（${got.tiers.map((k, i) => `${k}=${count[i]}`).join('、')}）`).toEqual([]);
  expect.soft(count[count.length - 1] > count[0] && count[count.length - 1] === Math.max(...count), `いちばん上の格の部品が多くない（${count.join(',')}）`).toBe(true);
  expect.soft([...(await problems(browser)), ...net]).toEqual([]);
});

// (3) reel-art motion：演出が動く設定（T-401 の場面 reels）でスピンし、演出が終わって止まり終えた画面の絵の印が、
//     同じ格を新しく描いたもの（data-tier を付けた写し）と同じ（演出の途中から止まった見た目に移っても、絵が前の格のまま残らない）
test('reel-art motion', async ({ app, browser }) => {
  const net = await guard(browser);
  await browser.emulateMedia({ reducedMotion: 'no-preference' });
  await open(app, browser, 'screen=practice');
  await install(browser);
  const got = await browser.evaluate(async () => {
    const D = globalThis.Dopa;
    D.ui.timing.setScale(1);
    const cur = D.ui.game.current();
    const term = cur.view.boxer.term;
    const app = document.getElementById('app');
    let sawFx = false;
    let reels = null;
    const look = () => {
      if (reels) return;
      if (app.querySelector('[data-fx]')) { sawFx = true; return; }
      const pr = app.querySelector('.pr[data-step="stopped"]');
      if (!sawFx || !pr || D.ui.game.current().view.boxer.term !== term + 1) return;
      reels = window.__readReels();
      // 同じ格を新しく描いたもの：止まったリールの写しを data-tier を付け直して置き、絵の印を読む
      for (const r of reels) {
        const n = app.querySelector(`[data-reels] .pr-reel[data-ability="${r.ability}"]`);
        const copy = n.cloneNode(true);
        copy.removeAttribute('data-tier');
        copy.setAttribute('data-tier', r.tier);
        n.replaceWith(copy);
        r.fresh = window.__artSig(copy.querySelector('[data-reel-art]'));
        copy.replaceWith(n);
      }
    };
    const mo = new MutationObserver(look);
    mo.observe(app, { attributes: true, childList: true, subtree: true, characterData: true });
    app.querySelector('[data-primary][data-action="spin"]').click();
    const until = Date.now() + D.ui.timing.wait('zone') + D.ui.timing.wait('reels') + 5_000;
    while (!reels && Date.now() < until) await new Promise((r) => setTimeout(r, 20));
    mo.disconnect();
    return { sawFx, reels, reduced: D.ui.timing.reduced() };
  });
  expect.soft({ reduced: got.reduced, sawFx: got.sawFx, reels: got.reels ? got.reels.length : 0 }, '演出が動く設定のスピン').toEqual({ reduced: false, sawFx: true, reels: 7 });
  const bad = (got.reels || []).filter((r) => r.tier === null || !r.art || sigKey(r.sig) !== sigKey(r.fresh)).map((r) => `${r.ability}（${r.tier}）：${sigKey(r.sig)}（新しく描くと ${sigKey(r.fresh)}）`);
  expect.soft(bad, '演出のあと、止まったリールの絵の印が格と合わない').toEqual([]);
  expect.soft([...(await problems(browser)), ...net]).toEqual([]);
});
