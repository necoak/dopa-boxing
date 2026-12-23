// 試合の画面の対戦カードの、8文字の自分の名前の収まり（T-610 の回22c。D-161 (3)・D-162 (2)。共通の完了条件 K8。持ち主：e2e）
// 基準画像は撮らない（見本も足さない。見た目は screens.e2e.mjs の fight の各見本。そちらは見本の名前だけ）。
// 形は flow.e2e.mjs の「flow long name …」と同じ（画像なしで、要素を測る。測り方が効いていることを対照で毎回確かめる）。
//
// - fight long name <見本>：?screen=fight&preset=<見本>&name=long を4つの環境で開き、画面の中の対戦カード
//   （試合の画面の .fi-card と、重ねの中の .fi-preview-mc）の自分の名前（.mc-own .mc-name）を測る。
//   見本 fight（既定）は .fi-card、card（対戦カードの段）と stakes（大一番の予告の段）は重ねの .fi-preview-mc が必ずある。
//   どの環境でも、その環境の大きさに加えて 320×568・360×560・375×812・390×844・430×932 に大きさを変えて開き直し、同じことを見る
//   （WebKit の環境は 390×844 だけなので、WebKit の幅320・375 はここでしか見ない）。
//   見ること：名前が config.create.nameMaxLength 文字（8文字）で、文字数の目印 --mc-len も同じ数・1行（字の外枠の行が1つで、
//   高さが行の高さ1つ分）・字の外枠（Range で測る）が自分の枠（.mc-own）の内・右端が vs（.mc-vs）の左端より手前・
//   切れていない（scrollWidth ≤ clientWidth）・字の大きさが 12px 以上（K8・企画書 U6 の最小）・横スクロールがない。
// - 対照（測り方が効いていること）：同じ名前を3倍の長さ（24文字）にすると落ちること。
//   (a) 字だけを3倍にする（--mc-len は 8 のまま）→ 枠をはみ出すか vs に重なると出る。
//   (b) 字と --mc-len を3倍にする（CSS が字を縮める）→ 字が 12px を下回ると出る。測ったあと元に戻し、戻ったことも見る。
//
// 測った値（字の大きさ・名前の字の幅・枠の幅・vs の左端）は console.log に出す（報告に使う）。
import { test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { PAGE, guard, waitReady } from './support.mjs';

const chars = (s) => Array.from(s || '').length;

// 見本と、必ずある対戦カード
const CASES = [
  { preset: null, need: ['fi-card'] },
  { preset: 'card', need: ['fi-preview-mc'] },
  { preset: 'stakes', need: ['fi-preview-mc'] },
];
// 大きさを変えて開き直す（環境の大きさのあとに。同じ大きさは1回だけ）
const SIZES = [
  { width: 320, height: 568 },
  { width: 360, height: 560 },
  { width: 375, height: 812 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
];

// ページの中で測る。control が真なら、最初の必ずあるカードで対照 (a)(b) も測り、元に戻す
function measure({ need, control }) {
  const app = document.getElementById('app');
  const max = globalThis.Dopa.config.create.nameMaxLength;
  const r2 = (x) => Math.round(x * 10) / 10;
  const one = (card) => {
    const side = card.querySelector('.mc-own');
    const name = side && side.querySelector('.mc-name');
    const vs = card.querySelector('.mc-vs');
    if (!name || !vs) return { missing: true };
    const range = document.createRange();
    range.selectNodeContents(name);
    const rects = Array.from(range.getClientRects()).filter((x) => x.width > 0 && x.height > 0);
    const t = range.getBoundingClientRect();
    const n = name.getBoundingClientRect();
    const s = side.getBoundingClientRect();
    const v = vs.getBoundingClientRect();
    const cs = getComputedStyle(name);
    const fontSize = parseFloat(cs.fontSize);
    const lh = parseFloat(cs.lineHeight);
    return {
      text: name.textContent,
      len: chars(name.textContent),
      mcLen: cs.getPropertyValue('--mc-len').trim(),
      fontSize: r2(fontSize),
      textWidth: r2(t.width),
      textRight: r2(t.right),
      sideLeft: r2(s.left),
      sideRight: r2(s.right),
      sideWidth: r2(s.width),
      vsLeft: r2(v.left),
      rows: new Set(rects.map((x) => Math.round(x.top))).size,
      heightRows: Math.round(n.height / lh),
      clipped: name.scrollWidth > name.clientWidth + 0.5,
      inside: t.left >= s.left - 0.5 && t.right <= s.right + 0.5 && n.left >= s.left - 0.5 && n.right <= s.right + 0.5,
      beforeVs: t.right <= v.left,
      readable: fontSize >= 12,
    };
  };
  const chars = (s) => Array.from(s || '').length;
  const ok = (m) => !m.missing && m.len === max && m.mcLen === String(max) && m.rows === 1 && m.heightRows === 1 && !m.clipped && m.inside && m.beforeVs && m.readable;
  const found = Array.from(app.querySelectorAll('.fi-card, .fi-preview-mc')).filter((c) => c.getClientRects().length > 0);
  const cards = found.map((c) => ({ kind: c.classList.contains('fi-preview-mc') ? 'fi-preview-mc' : 'fi-card', ...one(c) }));
  let ctl = null;
  if (control) {
    const card = found.find((c) => c.classList.contains(need[0]));
    const name = card && card.querySelector('.mc-own .mc-name');
    if (name) {
      const text = name.textContent;
      const style = name.getAttribute('style');
      name.textContent = text + text + text;
      const a = one(card);
      name.style.setProperty('--mc-len', String(chars(name.textContent)));
      const b = one(card);
      name.textContent = text;
      if (style === null) name.removeAttribute('style');
      else name.setAttribute('style', style);
      const back = one(card);
      ctl = {
        a: { len: a.len, fontSize: a.fontSize, fails: !(a.inside && a.beforeVs && !a.clipped) },
        b: { len: b.len, fontSize: b.fontSize, fails: !b.readable, fits: b.inside && b.beforeVs && !b.clipped },
        restored: ok(back),
      };
    }
  }
  return {
    screen: app.getAttribute('data-screen'),
    vp: `${innerWidth}x${innerHeight}`,
    max,
    cards,
    allOk: cards.map(ok),
    control: ctl,
    hscroll: document.documentElement.scrollWidth > innerWidth,
    problems: window.__dopaProblems || ['記録がない（guard を呼んでいない）'],
  };
}

for (const c of CASES) {
  const query = `screen=fight${c.preset ? `&preset=${c.preset}` : ''}&name=long`;
  test(`fight long name ${c.preset || 'fight'}`, async ({ app, browser }) => {
    const net = await guard(browser);
    await app.open(`${PAGE}?${query}`);
    await waitReady(browser);
    const native = await browser.evaluate(() => `${innerWidth}x${innerHeight}`);
    const sizes = [null, ...SIZES.filter((s) => `${s.width}x${s.height}` !== native)];
    const env = (await browser.evaluate(() => navigator.userAgent)).includes('Chrome') ? 'chromium' : 'webkit';
    for (const size of sizes) {
      if (size) {
        await browser.setViewport(size);
        await app.open(`${PAGE}?${query}`);
        await waitReady(browser);
      }
      const r = await browser.evaluate(measure, { need: c.need, control: true });
      const where = `${env} ${r.vp} ${query}`;
      console.log(`fight long name（${where}）：${r.cards.map((m) => `${m.kind} 字 ${m.fontSize}px・名前の幅 ${m.textWidth}・右端 ${m.textRight}・枠 ${m.sideLeft}〜${m.sideRight}（幅 ${m.sideWidth}）・vs の左 ${m.vsLeft}`).join(' ／ ')}` +
        `${r.control ? `｜対照 (a) ${r.control.a.len}文字 字 ${r.control.a.fontSize}px (b) 字 ${r.control.b.fontSize}px` : ''}`);
      expect.soft(r.screen, `${where}：画面`).toBe('fight');
      expect.soft(c.need.every((k) => r.cards.some((m) => m.kind === k)), `${where}：${c.need.join('・')} がない（あるのは ${r.cards.map((m) => m.kind).join('・') || 'なし'}）`).toBe(true);
      const ctl = r.control && { a: [r.control.a.len, r.control.a.fails], b: [r.control.b.len, r.control.b.fails], restored: r.control.restored };
      expect.soft(ctl, `${where}：対照 (a) 字だけ3倍ではみ出しと出る・(b) --mc-len も3倍で 12px 未満と出る・戻したあと元どおり（${JSON.stringify(r.control)}）`).toEqual({
        a: [r.max * 3, true], b: [r.max * 3, true], restored: true,
      });
      r.cards.forEach((m, i) => {
        expect.soft({ len: m.len, mcLen: m.mcLen, rows: m.rows, heightRows: m.heightRows, clipped: m.clipped, inside: m.inside, beforeVs: m.beforeVs, readable: m.readable },
          `${where}：${m.kind} の自分の名前「${m.text}」（${JSON.stringify(m)}）`).toEqual({
          len: r.max, mcLen: String(r.max), rows: 1, heightRows: 1, clipped: false, inside: true, beforeVs: true, readable: true,
        });
        expect.soft(r.allOk[i], `${where}：${m.kind} のまとめ`).toBe(true);
      });
      expect.soft(r.hscroll, `${where}：横スクロール`).toBe(false);
      expect.soft([...r.problems, ...net], `${where}：例外・console.error・外部への通信`).toEqual([]);
    }
  });
}
