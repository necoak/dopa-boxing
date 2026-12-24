// 移籍の話のカードの、長いジム名の収まり（T-521 の回44b。D-179・D-180・D-181。持ち主：e2e）
// 基準画像は撮らない（見本も足さない。見た目は screens.e2e.mjs の transfer・transfer:spirit）。形は long-name.e2e.mjs と同じ
// （環境の大きさのあとに大きさを変えて開き直し、画像なしで要素を測る。測り方が効いていることを対照で毎回確かめる）。
//
// - transfer long gym <見本> <名前>：?screen=transfer（と preset=spirit）を、ふつうの名前と8文字の選手名（name=long）で
//   4つの環境で開き、その環境の大きさに加えて 320×568・360×800・375×812・390×844・414×896・430×932 に大きさを変えて開き直す
//   （WebKit の環境は 390×844 だけなので、WebKit の 360×800・375×812 などはここでしか見ない）。
//   どの大きさでも、誘ってきたジムを5つ（config.gyms。town・rich・spirit・science・nomad）の、それぞれいちばん長い名前
//   （頭2字「青嵐」＋その種類の nameSuffixes のいちばん長いもの）と種類の札（config.gyms の label）にした view を
//   画面そのもの（Dopa.ui.show）に描かせて測る。自己テストの写しに頼らない（直す前の版〔0542a4d〕でも同じ測りが働く）。
//   頭の2字は決まりの字（エンジンの src/engine/gym.js の PREFIX は外から読めない。CJK の字はどれも同じ幅）。
//   見ること（T-521 の完了条件2）：名前の字（Range）が全部カードの内側（縁と内側の余白の内）・字の右端が札の左端より手前
//   （重ならない。あき ≥ 0）・1行・字が 17px 以上・字がそのまま（省略しない）・名前から カードまでの overflow が visible でない入れ物に
//   切られていない（隠さない）・横スクロールがない。いまのジム（上の段の「いま ◯◯」。.tr-current。完了条件3）も、いちばん長い名前
//   （10字）で、上の段の内・選手の名前の右・1行で、選手の名前が切れていない（scrollWidth ≤ clientWidth）こと。
// - 対照（測り方が効いていること）：出稽古ジムの名前を3倍（30字）にすると、札に重なるかカードをはみ出すと出ること。
//   測ったあと元の data で描き直し、元の名前に戻ったことも見る。
// - dev-ui の自己テストの項目「移籍の話：どのジムのいちばん長い名前もカードに収まり札と重ならない（T-521）」も、同じ大きさで回して合格を見る
//   （?selftest。ほかの項目の不合格はここでは数えず console.log に出す。ほかの項目は screens.e2e.mjs とゲートが見る）。
//
// 測った値（ジムごとの字の大きさ・名前と札のあき・カードの右の残り）は console.log に出す（報告に使う）。
import { test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { PAGE, guard, readSelftest, waitReady } from './support.mjs';

const ITEM = '移籍の話：どのジムのいちばん長い名前もカードに収まり札と重ならない（T-521）';

const PRESETS = [null, 'spirit'];
const NAMES = [null, 'long'];
// 大きさを変えて開き直す（環境の大きさのあとに。同じ大きさは1回だけ）
const SIZES = [
  { width: 320, height: 568 },
  { width: 360, height: 800 },
  { width: 375, height: 812 },
  { width: 390, height: 844 },
  { width: 414, height: 896 },
  { width: 430, height: 932 },
];

// ページの中で測る。5つのジムのいちばん長い名前を画面に描かせて測り、対照を測り、元の data で描き直す
async function measure({ head, minPx }) {
  const Dopa = globalThis.Dopa;
  const ui = Dopa.ui;
  const config = Dopa.config;
  const app = document.getElementById('app');
  const preset = document.documentElement.getAttribute('data-preset') || null;
  const r1 = (x) => Math.round(x * 10) / 10;
  const len = (s) => Array.from(s || '').length;
  const frame = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(true))));
  const longest = (def) => head + (def.nameSuffixes || []).reduce((a, s) => (len(s) > len(a) ? s : a), '');
  const longestAll = config.gyms.map(longest).reduce((a, s) => (len(s) > len(a) ? s : a), '');
  const rangeOf = (node) => {
    const range = document.createRange();
    range.selectNodeContents(node);
    return { box: range.getBoundingClientRect(), rows: new Set(Array.from(range.getClientRects()).filter((x) => x.width > 0 && x.height > 0).map((x) => Math.round(x.top))).size };
  };
  const innerOf = (node) => {
    const cs = getComputedStyle(node);
    const b = node.getBoundingClientRect();
    return {
      left: b.left + parseFloat(cs.borderLeftWidth) + parseFloat(cs.paddingLeft),
      right: b.right - parseFloat(cs.borderRightWidth) - parseFloat(cs.paddingRight),
    };
  };
  // 名前の字が、名前から stop（含まない）までの、はみ出しを切る入れ物に切られていないか
  const unclipped = (node, box, stop) => {
    for (let p = node; p && p !== stop; p = p.parentElement) {
      const cs = getComputedStyle(p);
      if (cs.overflowX === 'visible' && cs.textOverflow !== 'ellipsis') continue;
      const b = p.getBoundingClientRect();
      if (box.left < b.left - 0.5 || box.right > b.right + 0.5) return false;
    }
    return true;
  };

  const one = (key, want) => {
    const card = app.querySelector('[data-offer]');
    const n = card && card.querySelector('[data-gym-name]');
    const k = card && card.querySelector('[data-kind]');
    if (!n || !k) return { key, missing: true };
    const t = rangeOf(n);
    const kb = k.getBoundingClientRect();
    const inner = innerOf(card);
    const ns = getComputedStyle(n);
    const fontSize = parseFloat(ns.fontSize);
    // いまのジム（上の段）と選手の名前
    const cur = app.querySelector('.tr-current');
    const who = app.querySelector('.nt-who');
    const lead = cur && cur.parentElement;
    const c = cur && rangeOf(cur);
    const lb = lead && innerOf(lead);
    const wb = who && who.getBoundingClientRect();
    return {
      key,
      text: n.textContent,
      kind: k.textContent,
      fontSize: r1(fontSize),
      gap: r1(kb.left - t.box.right),
      room: r1(inner.right - t.box.right),
      textWidth: r1(t.box.width),
      sameText: n.textContent === want,
      rows: t.rows,
      inside: t.box.left >= inner.left - 0.5 && t.box.right <= inner.right + 0.5,
      beforeKind: t.box.right <= kb.left,
      readable: fontSize >= minPx - 0.01,
      notHidden: ns.textOverflow !== 'ellipsis' && unclipped(n, t.box, card),
      current: cur ? {
        text: cur.textContent,
        rows: c.rows,
        room: r1(lb.right - c.box.right),
        inside: c.box.right <= lb.right + 0.5 && c.box.right <= innerWidth,
        afterWho: !wb || c.box.left >= wb.right - 0.5,
        whoClipped: !!who && who.scrollWidth > who.clientWidth + 0.5,
      } : null,
    };
  };

  const data = ui.game && ui.game.current();
  const real = app.querySelector('[data-offer] [data-gym-name]');
  const original = real ? real.textContent : null;
  if (!data || !data.view || !data.view.current) return { missing: 'Dopa.ui.game.current() に移籍の話の view がない', vp: `${innerWidth}x${innerHeight}` };
  const draw = async (def, name) => {
    const view = Object.assign({}, data.view, {
      current: Object.assign({}, data.view.current, { gym: def.key, label: def.label, name }),
      gym: Object.assign({}, data.view.gym, { name: longestAll }),
    });
    ui.show('transfer', Object.assign({}, data, { view }), preset);
    await frame();
  };

  const rows = [];
  let hscroll = false;
  for (const def of config.gyms) {
    const name = longest(def);
    await draw(def, name);
    rows.push(one(def.key, name));
    hscroll = hscroll || document.documentElement.scrollWidth > innerWidth;
  }
  // 対照：出稽古ジム（いちばん長い名前の種類）の名前を3倍にすると、札に重なるかカードをはみ出すと出る
  const big = config.gyms.reduce((a, d) => (len(longest(d)) > len(longest(a)) ? d : a), config.gyms[0]);
  const triple = longest(big).repeat(3);
  await draw(big, triple);
  const ctl = one(big.key, triple);
  // 元の data で描き直す
  ui.show('transfer', data, preset);
  await frame();
  const back = app.querySelector('[data-offer] [data-gym-name]');
  return {
    vp: `${innerWidth}x${innerHeight}`,
    screen: app.getAttribute('data-screen'),
    preset,
    longestAll,
    rows,
    hscroll,
    control: { key: big.key, len: len(triple), fails: !(ctl.inside && ctl.beforeKind), gap: ctl.gap, room: ctl.room, fontSize: ctl.fontSize },
    restored: !!back && back.textContent === original,
    problems: window.__dopaProblems || ['記録がない（guard を呼んでいない）'],
  };
}

for (const preset of PRESETS) {
  for (const name of NAMES) {
    const query = `screen=transfer${preset ? `&preset=${preset}` : ''}${name ? `&name=${name}` : ''}`;
    test(`transfer long gym ${preset || 'transfer'} ${name || 'normal'}`, async ({ app, browser }) => {
      const net = await guard(browser);
      await app.open(`${PAGE}?${query}&selftest`);
      await waitReady(browser);
      const native = await browser.evaluate(() => `${innerWidth}x${innerHeight}`);
      const sizes = [null, ...SIZES.filter((s) => `${s.width}x${s.height}` !== native)];
      const env = (await browser.evaluate(() => navigator.userAgent)).includes('Chrome') ? 'chromium' : 'webkit';
      for (const size of sizes) {
        if (size) {
          await browser.setViewport(size);
          await app.open(`${PAGE}?${query}&selftest`);
          await waitReady(browser);
        }
        // dev-ui の自己テストの項目（自己テストが終わってから測る。自己テストは画面を元のままに戻す）
        const st = await readSelftest(browser);
        const where0 = `${env} ${st.innerWidth}x${st.innerHeight} ${query}`;
        const mine = await browser.evaluate((item) => {
          const pre = document.getElementById('selftest-result');
          const all = pre && pre.textContent ? JSON.parse(pre.textContent).results : [];
          const x = all.find((r) => r.name === item);
          return x ? { ok: x.ok, detail: x.detail } : null;
        }, ITEM);
        const others = st.failed.filter((f) => !f.startsWith(`${ITEM}:`));
        if (others.length) console.log(`transfer long gym（${where0}）：ほかの自己テストの不合格（ここでは数えない）：${others.join(' ／ ')}`);
        expect.soft(mine, `${where0}：自己テストの項目「${ITEM}」が合格（${JSON.stringify(mine)}）`).toEqual({ ok: true, detail: mine && mine.detail });

        const r = await browser.evaluate(measure, { head: '青嵐', minPx: 17 });
        const where = `${env} ${r.vp} ${query}`;
        if (r.missing) {
          expect.soft(r.missing, `${where}：測れない`).toBe(null);
          continue;
        }
        console.log(`transfer long gym（${where}）：${r.rows.map((m) => `${m.key}「${m.text}」字 ${m.fontSize}px・札とのあき ${m.gap}・カードの右の残り ${m.room}`).join(' ／ ')}` +
          `｜いま「${r.rows[0].current && r.rows[0].current.text}」上の段の右の残り ${r.rows[0].current && r.rows[0].current.room}` +
          `｜対照 ${r.control.key} ${r.control.len}字 字 ${r.control.fontSize}px・あき ${r.control.gap}・残り ${r.control.room}`);
        expect.soft(r.screen, `${where}：画面`).toBe('transfer');
        expect.soft(r.rows.map((m) => m.key), `${where}：5つのジム`).toEqual(['town', 'rich', 'spirit', 'science', 'nomad']);
        for (const m of r.rows) {
          expect.soft({ sameText: m.sameText, rows: m.rows, inside: m.inside, beforeKind: m.beforeKind, readable: m.readable, notHidden: m.notHidden },
            `${where}：${m.key} のいちばん長い名前「${m.text}」と札「${m.kind}」（${JSON.stringify(m)}）`).toEqual({
            sameText: true, rows: 1, inside: true, beforeKind: true, readable: true, notHidden: true,
          });
          const c = m.current;
          expect.soft(c && { rows: c.rows, inside: c.inside, afterWho: c.afterWho, whoClipped: c.whoClipped },
            `${where}：${m.key} の話のときの上の段「${c && c.text}」（${JSON.stringify(c)}）`).toEqual({ rows: 1, inside: true, afterWho: true, whoClipped: false });
        }
        expect.soft({ len: r.control.len, fails: r.control.fails, restored: r.restored },
          `${where}：対照（名前3倍で札に重なるかはみ出すと出る）と、元の data で描き直して元の名前に戻る（${JSON.stringify(r.control)}）`).toEqual({
          len: Array.from(r.longestAll).length * 3, fails: true, restored: true,
        });
        expect.soft(r.hscroll, `${where}：横スクロール`).toBe(false);
        expect.soft([...r.problems, ...net], `${where}：例外・console.error・外部への通信`).toEqual([]);
      }
    });
  }
}
