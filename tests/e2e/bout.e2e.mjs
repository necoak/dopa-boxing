// 試合のゲージとラウンドの行が勝敗と食い違わない（M6 の【動き】。回19 で書いた。持ち主：e2e）
// docs/backlog.md M6 の「M6 の検証の回（回18〜22）の決まり」の【動き】「ゲージと行が勝敗と食い違わない（KO・TKO 負けなら最後の行に
// 自分のダウン、判定勝ちなら取ったラウンドが多いか同数でダウン・当てた数で上回る）」を、画面に描いた試合で確かめる。
// 期待は企画書8節「勝敗の決め方」の3・4（ラウンドの印は当てた数の差とダウンの差だけ。ダウンから立てなければ KO、ダウン3つか体力0で TKO、
// 最後まで行けば判定：取ったラウンドの数 → 奪われたダウンの少ない方 → 当てた数の合計。並べば引き分け）と、docs/api.md 7節 M6-5
// （印の式、KO・TKO の最後の行は負けた側の体力が 0）、D-152 (1)（体力が残っていれば1以上と出す。0 は KO・TKO の決着の行の負けた側だけ）から作る。
// 画面の言葉の表や画面の計算を写さない（式の数 downWeight・evenMargin・tkoDowns・landedMargin は config から読む。数は config が正）。
// 基準画像は撮らない（見た目は screens.e2e.mjs）。
//
// 画面から読むもの（docs/api.md 9節の fight の目印。src/ui/screen-fight.js）：ラウンドの行 [data-round]（data-winner・data-own-down・
// data-opp-down、起きたことの札 [data-happen="down"][data-side]）、ゲージ [data-gauge]（data-own・data-opp と数の字 [data-gauge-own]・
// [data-gauge-opp]）、結果の箱 [data-result-block]（data-tone）と結果 [data-result]。当てた数（landed）は画面に出さない（T-610）ので、
// その期の fightRound のイベントから読む（判定の3番目の比べと、行の印の計算し直しにだけ使う）
//
// - bout presets：fight の見本のうち、演出の途中でない（.fi に data-fx がない）プロの試合を全部（targets.json から）
// - bout walk：?seed= のシードを、title から主ボタンだけで結果カードまで歩き（モード選択だけは半分のシードで「接待」を押す）、
//   進行が描いた試合を全部（Dopa.ui.show を包んで、描いた直後の .fi を読む）。待ち時間0（setScale(0)）・動きを減らす設定なので、
//   描いた直後に全部の行と決着が出ている。環境ごとに別のシード。勝ち方・負け方（KO・TKO・判定）を一通り見たかも確かめる
import { test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { PAGE, guard, loadTargets, waitReady } from './support.mjs';
import { boutProblems } from './bout-rules.mjs';

// 環境ごとのシード（主ボタンの道。前半は通常、後半は接待）。どれも結果カードまで着く（着かなければ落ちる）
const WALK_SEEDS = {
  'chromium-390x844': { normal: [201, 202, 203, 204], veryEasy: [205, 206, 207, 208] },
  'chromium-360x640': { normal: [211, 212, 213, 214], veryEasy: [215, 216, 217, 218] },
  'chromium-320x568': { normal: [221, 222, 223, 224], veryEasy: [225, 226, 227, 228] },
  'webkit-390x844': { normal: [231, 232, 233, 234], veryEasy: [235, 236, 237, 238] },
};
const MAX_TAPS = 400;
const WAIT_MS = 5_000;

const envName = (browser) => browser.evaluate(() => `${/Chrome\//.test(navigator.userAgent) ? 'chromium' : 'webkit'}-${innerWidth}x${innerHeight}`);

// 確かめに使う config の数（式の数だけ。勝ち負けの決まりはテストの側で書く）
const readRules = (browser) => browser.evaluate(() => {
  const c = globalThis.Dopa.config.fight;
  return {
    results: c.results.map((r) => ({ key: r.key, outcome: r.outcome, ko: r.ko })),
    mark: { downWeight: c.bout.mark.downWeight, evenMargin: c.bout.mark.evenMargin },
    tkoDowns: c.bout.down.tkoDowns,
    landedMargin: c.bout.decision.landedMargin,
  };
});

// ページの中に、描いた試合の .fi を読む関数を置く（presets と walk で同じもの）
const installReader = (browser) => browser.evaluate(() => {
  window.__dopaReadBout = (app, data) => {
    const fi = app.querySelector('.fi[data-fight]');
    const evs = (data && data.events) || [];
    const started = evs.find((e) => e.type === 'fightStarted') || null;
    const result = evs.find((e) => e.type === 'fightResult') || null;
    const rounds = evs.filter((e) => e.type === 'fightRound');
    const num = (n, a) => (n && n.hasAttribute(a) ? Number(n.getAttribute(a)) : 0);
    const side = (x) => (x ? { landed: x.landed, down: x.down, hp: x.hp, stamina: x.stamina, mental: x.mental } : null);
    const gauges = {};
    if (fi) {
      for (const g of fi.querySelectorAll('[data-gauge]')) {
        const own = g.querySelector('[data-gauge-own]');
        const opp = g.querySelector('[data-gauge-opp]');
        gauges[g.getAttribute('data-gauge')] = {
          own: num(g, 'data-own'), opp: num(g, 'data-opp'),
          ownText: own ? own.textContent.trim() : null, oppText: opp ? opp.textContent.trim() : null,
        };
      }
    }
    const resultNode = fi ? fi.querySelector('[data-result]') : null;
    const block = fi ? fi.querySelector('[data-result-block]') : null;
    return {
      term: data && data.view && data.view.boxer ? data.view.boxer.term : null,
      kind: started ? started.kind : null,
      pro: !!(started && started.opponent),
      // 王座に挑む試合（config.career.titles の fight と同じ種類。企画書17節「王座戦」：結果を出したところで止まる）
      title: !!(started && globalThis.Dopa.config.career.titles.some((x) => x.fight === started.kind)),
      planned: started ? started.rounds : null,
      fx: fi ? fi.getAttribute('data-fx') : 'no .fi',
      rows: fi ? Array.from(fi.querySelectorAll('[data-round]')).map((n) => ({
        round: Number(n.getAttribute('data-round')),
        winner: n.getAttribute('data-winner'),
        ownDown: num(n, 'data-own-down'),
        oppDown: num(n, 'data-opp-down'),
        ownDownTag: n.querySelectorAll('[data-happen="down"][data-side="own"]').length,
        oppDownTag: n.querySelectorAll('[data-happen="down"][data-side="opponent"]').length,
      })) : [],
      gauges,
      shownResult: resultNode ? resultNode.getAttribute('data-result') : null,
      tone: block ? block.getAttribute('data-tone') : null,
      events: {
        result: result ? result.result : null,
        rounds: result ? result.rounds : null,
        rows: rounds.map((r) => ({ round: r.round, winner: r.winner, own: side(r.own), opponent: side(r.opponent) })),
      },
    };
  };
  return true;
});

// ---- fight の見本（演出の途中でないプロの試合） ----
test('bout presets', { timeout: 120_000 }, async ({ app, browser }) => {
  const net = await guard(browser);
  const presets = loadTargets().filter((t) => t.screen === 'fight');
  expect(presets.length > 10, `targets.json の fight の見本 ${presets.length}`).toBe(true);
  const seen = [];
  const skipped = [];
  const probs = [];
  let rules = null;
  for (const t of presets) {
    const label = t.preset ? `fight:${t.preset}` : 'fight';
    await app.open(`${PAGE}?screen=fight${t.preset ? `&preset=${t.preset}` : ''}`);
    await waitReady(browser);
    if (!rules) rules = await readRules(browser);
    await installReader(browser);
    const b = await browser.evaluate(() => window.__dopaReadBout(document.getElementById('app'), globalThis.Dopa.ui.game.current()));
    if (!b.pro || b.fx) {
      skipped.push(`${label}（${b.pro ? `演出の途中 ${b.fx}` : 'アマ'}）`);
      continue;
    }
    seen.push(`${label}:${b.events.result}`);
    expect.soft(boutProblems(b, rules), `${label}（${b.kind}・${b.events.result}・${b.rows.length}R）`).toEqual([]);
    probs.push(...(await browser.evaluate(() => window.__dopaProblems || [])).map((x) => `${label}：${x}`));
  }
  console.log(`bout presets：見た ${seen.length}（${seen.join('、')}）、外した ${skipped.join('、')}`);
  // 勝ち（KO・TKO と判定）と負け（KO・TKO と判定）を見本で一通り見ている
  const kinds = new Set(seen.map((s) => s.split(':').pop()));
  expect.soft(['koWin', 'tkoWin', 'decisionWin', 'decisionLoss', 'koLoss'].filter((k) => !kinds.has(k)), `見本で見ていない結果（見た：${[...kinds].join('・')}）`).toEqual([]);
  expect.soft([...probs, ...net]).toEqual([]);
});

// ---- 主ボタンで歩いた本物の試合 ----
// ページの中で、title から結果カードまで主ボタン（モード選択だけは mode）を押し続ける。押すのはページの中の click()
// （1回押すと1回進む。hold.e2e.mjs の hold tap once）。押したあとは、タップなしで進む所（[data-auto]）がなく、#app が
// 15ms あけて2回続けて同じになるまで待つ。描いた試合（Dopa.ui.show の 'fight'）は描いた直後に読む
const walkAll = (browser, mode, maxTaps, waitMs) => browser.evaluate(async ({ mode: pick, max, ms }) => {
  const D = globalThis.Dopa;
  const app = document.getElementById('app');
  const sleep = (t) => new Promise((r) => setTimeout(r, t));
  const fights = [];
  const original = D.ui.show;
  D.ui.show = function show(name, data) {
    const r = original.apply(this, arguments);
    if (name === 'fight') fights.push(window.__dopaReadBout(app, data));
    return r;
  };
  D.ui.timing.setScale(0);
  const shown = (n) => {
    const s = getComputedStyle(n);
    const r = n.getBoundingClientRect();
    return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0;
  };
  const settle = async () => {
    const until = performance.now() + ms;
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
  const trouble = [];
  const settled = [];
  while (taps < max) {
    if (!(await settle())) {
      trouble.push(`${app.getAttribute('data-screen')} で ${ms}ms 待っても落ち着かない`);
      break;
    }
    const screen = app.getAttribute('data-screen');
    if (screen === 'result') break;
    // 落ち着いた所が試合の画面なら控える（止まるのは王座に挑む試合だけのはず。ほかの試合はタップなしで次へ進む）
    if (screen === 'fight') {
      const fi = app.querySelector('.fi[data-fight]');
      const c = D.ui.game.current();
      settled.push({ term: c && c.view && c.view.boxer ? c.view.boxer.term : null, stop: !!(fi && fi.hasAttribute('data-stop')) });
    }
    let b = null;
    if (screen === 'mode') b = app.querySelector(`[data-mode="${pick}"]`);
    else {
      const prim = Array.from(app.querySelectorAll('[data-primary]')).filter(shown);
      if (prim.length !== 1) {
        trouble.push(`${screen} で見えている主ボタンが ${prim.length}個`);
        break;
      }
      b = prim[0];
    }
    if (!b) {
      trouble.push(`${screen} で押すボタンがない`);
      break;
    }
    const before = app.outerHTML;
    b.click();
    taps += 1;
    const until = performance.now() + ms;
    while (app.outerHTML === before && performance.now() < until) await sleep(10);
    if (app.outerHTML === before) {
      trouble.push(`${screen} で押しても #app が変わらない`);
      break;
    }
  }
  const cur = D.ui.game.current();
  return { fights, settled, taps, trouble, screen: app.getAttribute('data-screen'), mode: cur && cur.view ? cur.view.mode : null, ending: cur && cur.state ? cur.state.ending || null : null };
}, { mode, max: maxTaps, ms: waitMs });

test('bout walk', { timeout: 300_000 }, async ({ app, browser }) => {
  const net = await guard(browser);
  await app.open(PAGE);
  await waitReady(browser);
  const env = await envName(browser);
  const seeds = WALK_SEEDS[env];
  expect(seeds, `環境 ${env} のシードがない`).toBeTruthy();
  const count = {};
  let total = 0;
  let titles = 0;
  let rules = null;
  const probs = [];
  for (const mode of ['normal', 'veryEasy']) {
    for (const seed of seeds[mode]) {
      await app.open(`${PAGE}?seed=${seed}`);
      await waitReady(browser);
      if (!rules) rules = await readRules(browser);
      await installReader(browser);
      const w = await walkAll(browser, mode, MAX_TAPS, WAIT_MS);
      const where = `シード ${seed}（${mode}）`;
      expect.soft({ trouble: w.trouble, screen: w.screen, mode: w.mode }, `${where}：結果カードまで歩けた（${w.taps}回押した）`).toEqual({ trouble: [], screen: 'result', mode });
      const pro = w.fights.filter((f) => f.pro);
      // 王座に挑む試合は結果で止まり（data-stop。主ボタンで進む）、ほかの試合はタップなしで次へ進む（1期＝1タップ）
      expect.soft(w.settled, `${where}：落ち着いた試合の画面（王座に挑む試合だけ。止まる印つき）`).toEqual(pro.filter((f) => f.title).map((f) => ({ term: f.term, stop: true })));
      titles += pro.filter((f) => f.title).length;
      expect.soft(pro.length > 0, `${where}：プロの試合を1つも描いていない`).toBe(true);
      for (const f of pro) {
        total += 1;
        count[f.events.result] = (count[f.events.result] || 0) + 1;
        expect.soft(boutProblems(f, rules), `${where} 期 ${f.term}（${f.kind}・${f.events.result}・${f.rows.length}R）`).toEqual([]);
      }
      // アマの大会はラウンドの行とゲージを出さない（企画書8節の8）
      for (const f of w.fights.filter((x) => !x.pro)) {
        expect.soft({ rows: f.rows.length, gauges: Object.keys(f.gauges).length }, `${where} 期 ${f.term}（アマ ${f.kind}）`).toEqual({ rows: 0, gauges: 0 });
      }
      probs.push(...(await browser.evaluate(() => window.__dopaProblems || [])).map((x) => `${where}：${x}`));
    }
  }
  expect.soft(titles > 0, `${env}：王座に挑む試合を1つも描いていない`).toBe(true);
  console.log(`bout walk（${env}）：プロの試合 ${total}・うち王座に挑む試合 ${titles}（${Object.entries(count).map(([k, v]) => `${k} ${v}`).join('・')}）`);
  // 勝ち方・負け方を一通り見ている（引き分けはまれなので数えない。D-152 (2)）
  expect.soft(['koWin', 'tkoWin', 'decisionWin', 'decisionLoss', 'tkoLoss', 'koLoss'].filter((k) => !count[k]), `${env}：見ていない結果（${JSON.stringify(count)}）`).toEqual([]);
  expect.soft([...probs, ...net]).toEqual([]);
});
