// 結果カードの王座戦・防衛戦の行の形（T-413 の完了条件1・3、見本の表。D-123。T-413 の検証の回で書いた。持ち主：e2e）
// 王座戦の行は結果カードの最初の1画面より下にあるので、result の基準画像には写らない（D-123 (2)）。基準画像は撮らない。
// ここでは、result の全部の見本（targets.json の screen が result のもの）を開き、カードの箱をいちばん下まで動かして、描かれた形を測る。
//
// 見ること（行ごと。行 = [data-title-fight]、4つの欄は 期・試合・結果・相手の名前）：
//   - 期・試合・結果の3つの欄が1行目に並び、どれも「…」で省かれていない（はみ出していない）
//   - 相手の名前が下の段に回った行（名前の欄の上端が1行目の下端より下）：名前の欄は行の枠の中で、名前の字は「…」なしで全部出ていて、
//     右寄せ（字の右端が行の中身の右端にそろう）
//   - 幅360未満（D-123 (1)）：どの行も、相手の名前の欄の幅が 5em（名前の欄の字の大きさの5倍。--res-opponent-min とは別に求める）以上で、
//     名前の字が「…」なしで全部出ている（見本の表「相手の名前が『…』で2文字ほどまで縮まず読める」）。
//     幅360未満で見たどこかの見本に、下の段に回った行が1つ以上ある（直した形が見本で働いていること。320 で「環太平洋王座戦」の行）
//   - 幅360以上：どの行も1行のまま（下の段に回った行がない）
//   - 1行のままの行（幅を問わない）は、直す前の並び（grid の auto auto auto 1fr、gap 8px、名前の欄の min-width 0。T-308 の result.css）と
//     4つの欄の位置と大きさ、行の高さが 0.5px の内で同じ（「幅360以上は今のまま」。その場で直す前の並びを一時的に当てて測り、戻す）
//   - 自己テストの「相手の名前の欄が決めた幅以上」の項目が合格で、detail の行の数と下の段の数が、ここで測ったものと同じ
// 測り方そのものが働くことも毎回確かめる（同じページに、2em の欄に入れた相手の名前の欄の写しを置き、「…」で省かれていると見えること）。
// WebKit（iPhone の見え方の代わり）は、環境の 390×844 に加えて 360×640 と 320×568 にも広げ直して見る。広げ直した大きさでは
// screens.e2e.mjs が回らないので、自己テストと横スクロールもここで見る。
// 証拠の画像：王座戦の行のある見本ごと・大きさごとに、最初の王座戦の行を画面の真ん中に動かして撮る（比べない）。
// 置き場は .e2e/results/<このテスト>/attempt-1/screenshots/result-fights-<見本>-<ブラウザ>-<幅x高さ>.png
import { test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { guard, loadTargets, readSelftest } from './support.mjs';

const PRESETS = loadTargets().filter((t) => t.screen === 'result');
const WEBKIT_MORE = [{ width: 360, height: 640 }, { width: 320, height: 568 }];
const WIDE_PX = 360; // D-123 (1)：幅360未満だけ名前を下の段に回す
const MIN_EM = 5; // D-123 (1)：相手の名前の欄を 5em より狭くしない
const SELFTEST_NAME = '相手の名前の欄が決めた幅以上';
// 直す前の並び（T-308 の result.css の .res-fight と .res-fight-opponent。比べるために一時的に当てる）
const OLD_CSS = '.res-fight{display:grid!important;grid-template-columns:auto auto auto 1fr!important;gap:8px!important}.res-fight-opponent{min-width:0!important;flex:none!important}';

// ページの中で行の形を測る
const measure = (browser, args) => browser.evaluate(({ oldCss, minEm, selftestName }) => {
  const rows = Array.from(document.querySelectorAll('[data-title-fight]'));
  const box = (e) => {
    const r = e.getBoundingClientRect();
    return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height };
  };
  // 字の描かれた範囲（「…」で省かれても、字の並びは全部の長さで置かれる）
  const textBox = (e) => {
    const rg = document.createRange();
    rg.selectNodeContents(e);
    return rg.getBoundingClientRect();
  };
  // 「…」で省かれている・はみ出している：中身の幅が欄の幅より広い、または字の範囲が欄の右端・左端を越える
  const clipped = (e) => {
    const b = e.getBoundingClientRect();
    const t = textBox(e);
    return e.scrollWidth > e.clientWidth || t.right > b.right + 0.5 || t.left < b.left - 0.5;
  };

  // 測り方の確かめ：2em の欄に入れた名前の欄の写しは省かれる
  let probeClipped = null;
  const sample = document.querySelector('.res-fight-opponent');
  if (sample) {
    const holder = document.createElement('div');
    holder.style.cssText = 'position:absolute;left:0;top:0;width:2em;visibility:hidden';
    const copy = sample.cloneNode(true);
    copy.textContent = '長い名前の相手';
    copy.style.display = 'block';
    copy.style.minWidth = '0';
    holder.appendChild(copy);
    document.body.appendChild(holder);
    probeClipped = clipped(copy);
    holder.remove();
  }

  const read = () => rows.map((row) => {
    const cells = Array.from(row.children);
    const rb = box(row);
    const cs = getComputedStyle(row);
    return {
      row: rb,
      contentRight: rb.right - parseFloat(cs.paddingRight) - parseFloat(cs.borderRightWidth),
      cells: cells.map(box),
      cls: cells.map((c) => c.className),
    };
  });

  const now = read();
  const out = rows.map((row, i) => {
    const cells = Array.from(row.children);
    const opp = row.querySelector('.res-fight-opponent');
    const m = now[i];
    const firstBottom = Math.max(...m.cells.slice(0, 3).map((c) => c.bottom));
    const o = opp ? box(opp) : null;
    const t = opp ? textBox(opp) : null;
    return {
      text: cells.map((c) => c.textContent).join(' / '),
      n: cells.length,
      fourthIsOpponent: cells[3] === opp,
      firstLineTops: m.cells.slice(0, 3).map((c) => c.top),
      firstClipped: cells.slice(0, 3).map(clipped),
      stacked: o ? o.top >= firstBottom - 1 : false,
      opp: o,
      oppText: t ? { left: t.left, right: t.right, width: t.width } : null,
      oppClipped: opp ? clipped(opp) : null,
      oppMin: opp ? parseFloat(getComputedStyle(opp).fontSize) * minEm : null,
      row: m.row,
      contentRight: m.contentRight,
      cells: m.cells,
    };
  });

  // 直す前の並びを一時的に当てて測り、戻す
  const style = document.createElement('style');
  style.textContent = oldCss;
  document.head.appendChild(style);
  const old = read();
  style.remove();
  document.body.getBoundingClientRect();

  const pre = document.getElementById('selftest-result');
  const st = pre && pre.textContent ? JSON.parse(pre.textContent) : null;
  const own = st ? st.results.filter((x) => x.name.includes(selftestName)).map((x) => ({ ok: x.ok, detail: String(x.detail) })) : [];

  return {
    rows: out,
    old: old.map((m) => ({ row: m.row, cells: m.cells })),
    probeClipped,
    own,
    viewport: `${innerWidth}x${innerHeight}`,
    width: innerWidth,
    webkit: !/Chrome\//.test(navigator.userAgent),
    scrollWidth: document.documentElement.scrollWidth,
  };
}, args);

const near = (a, b, eps = 0.5) => Math.abs(a - b) <= eps;

test('result title fight rows', async ({ app, browser }) => {
  expect(PRESETS.length, 'targets.json に result の見本がない').toBeGreaterThan(0);
  const net = await guard(browser);
  await app.open(PRESETS[0].path);
  await readSelftest(browser);
  const webkit = await browser.evaluate(() => !/Chrome\//.test(navigator.userAgent));
  const sizes = [null, ...(webkit ? WEBKIT_MORE : [])];
  const problems = [];
  const notes = [];
  for (const size of sizes) {
    if (size) await browser.setViewport(size);
    let total = 0;
    let stackedAll = 0;
    let width = 0;
    for (const t of PRESETS) {
      await app.open(t.path);
      const st = await readSelftest(browser);
      problems.push(...st.problems);
      // カードの箱（[data-card]。中だけが縦に動く）をいちばん下まで動かしてから測る（王座戦の行は最初の1画面より下にある。D-123 (2)）
      const scrolled = await browser.evaluate(() => new Promise((done) => {
        const card = document.querySelector('#app [data-card]');
        if (!card) return done(null);
        card.scrollTop = card.scrollHeight;
        requestAnimationFrame(() => requestAnimationFrame(() => done({ top: card.scrollTop, max: card.scrollHeight - card.clientHeight })));
      }));
      expect.soft(scrolled && Math.abs(scrolled.top - scrolled.max) <= 1, `${t.name}：カードの箱をいちばん下まで動かせた（${JSON.stringify(scrolled)}）`).toBe(true);
      const r = await measure(browser, { oldCss: OLD_CSS, minEm: MIN_EM, selftestName: SELFTEST_NAME });
      width = r.width;
      const where = `${r.webkit ? 'webkit' : 'chromium'} ${r.viewport} ${t.name}`;
      expect.soft(st.failed, `${where}：自己テストの不合格`).toEqual([]);
      expect.soft(st.scrollWidth, `${where}：横スクロール`).toBeLessThanOrEqual(st.innerWidth);
      if (r.rows.length) expect.soft(r.probeClipped, `${where}：測り方の確かめ（2em の欄の名前が省かれて見える）`).toBe(true);
      const narrow = r.width < WIDE_PX;
      let stacked = 0;
      const bad = [];
      r.rows.forEach((x, i) => {
        const at = `${i + 1}行目「${x.text}」`;
        if (x.n !== 4 || !x.fourthIsOpponent) {
          bad.push(`${at}：4列目が相手の名前の欄でない（欄${x.n}）`);
          return;
        }
        if (Math.max(...x.firstLineTops) - Math.min(...x.firstLineTops) > 2) bad.push(`${at}：期・試合・結果が1行に並んでいない`);
        x.firstClipped.forEach((c, k) => { if (c) bad.push(`${at}：${k + 1}列目が省かれている・はみ出している`); });
        if (x.stacked) {
          stacked++;
          if (!narrow) bad.push(`${at}：幅 ${r.width}px（${WIDE_PX}以上）なのに名前が下の段に回っている`);
          if (x.opp.left < x.row.left - 0.5 || x.opp.right > x.row.right + 0.5 || x.opp.bottom > x.row.bottom + 0.5) bad.push(`${at}：下の段の名前の欄が行の枠からはみ出す`);
          if (x.oppClipped) bad.push(`${at}：下の段の名前が「…」で省かれている（字の幅 ${x.oppText.width.toFixed(1)}px・欄 ${x.opp.width.toFixed(1)}px）`);
          if (!near(x.oppText.right, x.contentRight, 1)) bad.push(`${at}：下の段の名前が右寄せでない（字の右端 ${x.oppText.right.toFixed(1)}・行の中身の右端 ${x.contentRight.toFixed(1)}）`);
        } else {
          // 1行のまま：直す前の並びと同じ
          const o = r.old[i];
          const diff = [];
          if (!near(o.row.height, x.row.height)) diff.push(`行の高さ ${o.row.height.toFixed(1)}→${x.row.height.toFixed(1)}`);
          x.cells.forEach((c, k) => {
            const p = o.cells[k];
            const rel = (v, base) => v - base;
            if (!near(rel(c.left, x.row.left), rel(p.left, o.row.left)) || !near(c.width, p.width) || !near(rel(c.top, x.row.top), rel(p.top, o.row.top)) || !near(c.height, p.height)) {
              diff.push(`${k + 1}列目 左${rel(p.left, o.row.left).toFixed(1)}→${rel(c.left, x.row.left).toFixed(1)}・幅${p.width.toFixed(1)}→${c.width.toFixed(1)}・上${rel(p.top, o.row.top).toFixed(1)}→${rel(c.top, x.row.top).toFixed(1)}`);
            }
          });
          if (diff.length) bad.push(`${at}：1行のままなのに直す前の並びと違う（${diff.join('、')}）`);
        }
        if (narrow) {
          if (x.opp.width + 0.5 < x.oppMin) bad.push(`${at}：名前の欄が ${x.opp.width.toFixed(1)}px（${MIN_EM}em = ${x.oppMin.toFixed(1)}px より狭い）`);
          if (x.oppClipped) bad.push(`${at}：名前が「…」で省かれている（字の幅 ${x.oppText.width.toFixed(1)}px・欄 ${x.opp.width.toFixed(1)}px）`);
        }
      });
      expect.soft(bad, `${where}：王座戦の行の形`).toEqual([]);
      total += r.rows.length;
      stackedAll += stacked;
      // 自己テストの読み（detail の「N行・下の段 M行」）と、ここで測ったものの突き合わせ
      if (r.rows.length) {
        expect.soft(r.own.length, `${where}：自己テストに「${SELFTEST_NAME}」の項目がない`).toBe(1);
        const d = r.own[0] ? r.own[0].detail : '';
        expect.soft(d, `${where}：自己テストの行の数・下の段の数が、測ったものと食い違う`).toContain(`${r.rows.length}行・下の段 ${stacked}行`);
      }
      notes.push(`${where}：行 ${r.rows.length}・下の段 ${stacked}${r.rows.filter((x) => x.stacked).map((x) => `（${x.text}）`).join('')}・名前の欄の最小 ${r.rows.length ? Math.min(...r.rows.map((x) => x.opp.width)).toFixed(1) : '-'}px・省かれた名前 ${r.rows.filter((x) => x.oppClipped).length}`);
      // 証拠の画像（比べない）：最初の王座戦の行を画面の真ん中に動かして撮る
      if (r.rows.length) {
        await browser.evaluate(() => { document.querySelector('[data-title-fight]').scrollIntoView({ block: 'center' }); return true; });
        await browser.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(true)))));
        await app.screenshot(`result-fights-${t.preset || 'default'}-${r.webkit ? 'webkit' : 'chromium'}-${r.viewport}`);
      }
      expect.soft(r.scrollWidth, `${where}：動かしたあとの横スクロール`).toBeLessThanOrEqual(r.width);
    }
    const label = `${webkit ? 'webkit' : 'chromium'} 幅${width}`;
    expect.soft(total, `${label}：王座戦の行のある見本がない`).toBeGreaterThan(0);
    if (width < WIDE_PX) expect.soft(stackedAll, `${label}：幅${WIDE_PX}未満で名前が下の段に回った行が見本に1つもない`).toBeGreaterThan(0);
    else expect.soft(stackedAll, `${label}：幅${WIDE_PX}以上で名前が下の段に回った行がある`).toBe(0);
  }
  console.log(`王座戦の行の測り：\n${notes.join('\n')}`);
  expect.soft([...problems, ...net]).toEqual([]);
});
