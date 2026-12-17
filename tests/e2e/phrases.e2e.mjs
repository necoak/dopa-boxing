// 説明の文が語の途中で折れない（T-410 の完了条件と見本の表。T-410 の検証の回で書いた。持ち主：e2e）
// T-411 の検証の回で、gym（5つの見本）・seniors（4つの見本）を足し、gym の「行を詰める形」（.phrases-fill。D-122）が
// 欄の幅より手前で折れて右が余っていないかの確かめ（下の「行を詰める形の右の余り」）を足した。
// 基準画像は撮らない（見た目は screens.e2e.mjs の howto・sim・sim:done・gym・seniors）。
// 書き始めは T-410 の検証の1代目の e2e（コンテナの作り直しで止まった）。2代目が中身を確かめ、自己テストの不合格と横スクロールの確かめを足して置いた。
//
// 画面の自己テスト（Dopa.ui.phraseProblems）は「折れない箱が箱の中で折れていない」を見るが、1行より長い箱は数えない。
// ここでは、実際に描かれた文の1字ずつの位置（Range の矩形）から行の変わり目を求め、変わり目の前後の字が語の途中でないかを、
// 画面の部品（Dopa.ui.parts.phrases の分け方）を使わずに確かめる。WebKit（iPhone の見え方の代わり）では、環境の 390×844 に加えて、
// 360×640 と 320×568 にも広げ直して見る（企画書の幅と、崩さない下限の V10）。
//
// 語の途中とみなす変わり目（a｜b）：
//   - b が行の頭に来てはいけない字（、。）」・ー 小さい字 % など）
//   - b がひらがなで、a が読点・句点・閉じ括弧・中黒・コロンでない（送りがな・助詞を前の語から離さない。「通らなかっ｜た」）
//   - a が開き括弧
//   - 同じ折れない箱（.phrase-word・.sm-col-part）の中で、a と b がどちらも漢字・どちらもカタカナ・どちらも数字か英字
//     （「その能｜力」「ランカ｜ー」「環太平｜洋」。箱と箱の境の漢字どうし〔「環太平洋｜王座」〕は、画面が決めた切れ目なのでよい）
//   - 見本の表に名前の出た語（FORBIDDEN）をまたぐ
// 行を詰める形の右の余り（T-411。持ち越しの4。D-122）：外側の箱が .phrases-fill の文では、行の変わり目ごとに、
//   次の行の頭の折れない小箱（行の頭の字を含む、同じ箱の字の並び）が、前の行の残り（欄の中身の右端 − 前の行のいちばん右の字の右端）に
//   入るのに次の行へ回っていたら「右が余る」とする。欄は、文の外側から上へたどって最初の inline でない要素の中身の幅。
//   画面の自己テスト（Dopa.ui.phraseFillProblems）とは別に、描かれた字の矩形から求める（小箱が2行にまたがるときは数えない）
// 測り方そのものが働くことも、毎回確かめる（同じページに、細い欄に入れた長い文を一時的に置き、行の変わり目が見つかること）。
// WebKit の広げ直した大きさでは screens.e2e.mjs が回らないので、自己テストと横スクロールもここで見て、証拠の画像を attempt の screenshots/ に撮る（比べない）。
// 下の howto injury table columns は、howto の基準画像に写らない怪我の表の3列のそろいを測る。
import { test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { guard, pathOf, readSelftest } from './support.mjs';

// 見る画面（T-410 で折れない箱にしたもの。T-411 で gym・seniors を足した。T-412 で protest・injury を足す）
const SCREENS = [
  { screen: 'howto', preset: null },
  { screen: 'sim', preset: null },
  { screen: 'sim', preset: 'done' },
  { screen: 'gym', preset: null },
  { screen: 'gym', preset: 'special' },
  { screen: 'gym', preset: 'confirm' },
  { screen: 'gym', preset: 'town-confirm' },
  { screen: 'gym', preset: 'last' },
  { screen: 'seniors', preset: null },
  { screen: 'seniors', preset: 'three' },
  { screen: 'seniors', preset: 'full' },
  { screen: 'seniors', preset: 'last' },
];
// 行を詰める形（.phrases-fill）の文があるはずの画面（D-122 (1)。gym の説明の1行とジムのひとこと）
const FILL_SCREENS = ['gym'];
// 見本の表（docs/backlog.md の T-410・T-411）に、語の途中の折れとして名前の出た語（「受け皿」は T-411 の dev-ui の報告と D-122 (2)：
// 小箱の分け方は「受け｜皿」を割るので、行の変わり目がそこに来ていないかを見る）
const FORBIDDEN = ['能力', 'ランカー', 'ボーナス', '環太平洋', '通らなかった', 'ふつう', '練習', '受け皿'];
// WebKit で広げ直して見る大きさ（環境の 390×844 のあと）
const WEBKIT_MORE = [{ width: 360, height: 640 }, { width: 320, height: 568 }];
// 箱として見る要素（文の外側と、王座の列の見出しの切れ目）
const SCOPE = '.phrases, [data-sim-col]';

// ページの中で、SCOPE の要素ごとに行の変わり目を求めて、語の途中のものを返す。probe は測り方の確かめ
const scan = (browser, args) => browser.evaluate(({ scope, forbidden }) => {
  const KANJI = /[\p{Script=Han}々〆]/u;
  const KATA = /[\p{Script=Katakana}ー]/u;
  const HIRA = /\p{Script=Hiragana}/u;
  const ALNUM = /[0-9A-Za-z０-９Ａ-Ｚａ-ｚ]/;
  const NO_START = /[、。，．,.)）」』】〕・：:；;！？!?%％×ーぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶ々〜~]/;
  const OPEN = /[（(「『【〔]/;
  const AFTER = /[)）」』】〕・：:、。]/;
  const kind = (ch) => (KANJI.test(ch) ? 'kanji' : KATA.test(ch) ? 'kata' : ALNUM.test(ch) ? 'alnum' : 'other');
  const leaf = (node) => node.parentElement.closest('.phrase-word, .sm-col-part, .phrase') || node.parentElement;

  // 要素の中の字を、描かれた位置と、入っている箱と一緒に並べる（幅のない字・描かれていない字は除く）
  function chars(root) {
    const out = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const s = n.data;
      for (let i = 0; i < s.length; i++) {
        const code = s.codePointAt(i);
        const len = code > 0xffff ? 2 : 1;
        range.setStart(n, i);
        range.setEnd(n, i + len);
        const r = range.getBoundingClientRect();
        if (r.width > 0 && r.height > 0 && !/\s/.test(s[i])) out.push({ ch: s.slice(i, i + len), top: r.top, h: r.height, left: r.left, right: r.right, box: leaf(n) });
        i += len - 1;
      }
    }
    return out;
  }

  // 行の変わり目の位置（字の並びの添え字。その字から次の行）
  function breaks(cs) {
    const at = [];
    for (let i = 1; i < cs.length; i++) if (cs[i].top > cs[i - 1].top + cs[i - 1].h * 0.5) at.push(i);
    return at;
  }

  function why(a, b, sameBox) {
    if (NO_START.test(b.ch)) return '行の頭に来てはいけない字';
    if (HIRA.test(b.ch) && !AFTER.test(a.ch)) return 'ひらがなの前';
    if (OPEN.test(a.ch)) return '開き括弧のあと';
    const k = kind(a.ch);
    if (sameBox && k !== 'other' && k === kind(b.ch)) return '同じ箱の中の' + (k === 'kanji' ? '漢字' : k === 'kata' ? 'カタカナ' : '数字・英字') + 'どうし';
    return null;
  }

  // 測り方の確かめ：細い欄（3字ぶん）に入れた長い文は、何行にも分かれる
  const probe = document.createElement('div');
  probe.style.cssText = 'position:absolute;left:0;top:0;width:3em;visibility:hidden;font-size:16px;line-height:1.5';
  probe.textContent = '環太平洋王座決定戦のテスト';
  document.body.appendChild(probe);
  const probeBreaks = breaks(chars(probe)).length;
  probe.remove();

  // 欄の中身の右端：文の外側から上へたどって、最初の inline でない要素
  function roomRight(root) {
    let c = root;
    while (c && c !== document.body) {
      const d = getComputedStyle(c).display;
      if (!d.startsWith('inline') && d !== 'contents') break;
      c = c.parentElement;
    }
    const cs = getComputedStyle(c);
    return c.getBoundingClientRect().right - parseFloat(cs.paddingRight) - parseFloat(cs.borderRightWidth);
  }

  // 行を詰める形の右の余り（上の説明）。見つけたものを返す
  function fillCheck(root, cs, at, text) {
    const found = [];
    const right = roomRight(root);
    let start = 0;
    for (const i of at) {
      const a = cs[i - 1];
      const b = cs[i];
      const lineRight = Math.max(...cs.slice(start, i).map((c) => c.right));
      start = i;
      if (a.box === b.box) continue; // 小箱の中の折れ（語の途中の折れの確かめが見る）
      let j = i;
      while (j + 1 < cs.length && cs[j + 1].box === b.box && Math.abs(cs[j + 1].top - b.top) < b.h * 0.5) j += 1;
      if (j + 1 < cs.length && cs[j + 1].box === b.box) continue; // 小箱が2行にまたがる（1行より長い）
      const unit = cs[j].right - b.left;
      if (lineRight + unit <= right - 1) {
        found.push(`「${text.slice(Math.max(0, i - 8), i)}／${text.slice(i, i + 8)}」（前の行の残り ${Math.round(right - lineRight)}px に次の小箱 ${Math.round(unit)}px が入る）`);
      }
    }
    return found;
  }

  let fillProbeFound = 0;
  // 右の余りの測り方の確かめ：広い欄（10字ぶん）で、2つ目の小箱を <br> で次の行へ回すと、右の余りが1つ見つかる
  const fillProbe = document.createElement('div');
  fillProbe.style.cssText = 'position:absolute;left:0;top:0;width:10em;visibility:hidden;font-size:16px;line-height:1.5';
  fillProbe.innerHTML = '<span class="phrases phrases-fill"><span class="phrase-word">ふつうの</span><br><span class="phrase-word">受け皿</span></span>';
  document.body.appendChild(fillProbe);
  {
    const root = fillProbe.firstChild;
    const cs = chars(root);
    fillProbeFound = fillCheck(root, cs, breaks(cs), cs.map((c) => c.ch).join('')).length;
  }
  fillProbe.remove();

  const fillBad = [];
  let fillTexts = 0;
  let fillBreaks = 0;
  const bad = [];
  let blocks = 0;
  let total = 0;
  let multi = 0;
  for (const root of document.querySelectorAll(scope)) {
    if (root.parentElement && root.parentElement.closest(scope)) continue; // 外側の箱で見る
    const cs = chars(root);
    if (!cs.length) continue;
    blocks += 1;
    const text = cs.map((c) => c.ch).join('');
    const at = breaks(cs);
    total += at.length;
    if (at.length) multi += 1;
    if (root.classList.contains('phrases-fill')) {
      fillTexts += 1;
      fillBreaks += at.length;
      fillBad.push(...fillCheck(root, cs, at, text));
    }
    for (const i of at) {
      const a = cs[i - 1];
      const b = cs[i];
      let reason = why(a, b, a.box === b.box);
      if (!reason) {
        const word = forbidden.find((w) => {
          for (let s = Math.max(0, i - w.length + 1); s < i; s++) if (text.startsWith(w, s)) return true;
          return false;
        });
        if (word) reason = '「' + word + '」をまたぐ';
      }
      if (reason) bad.push(`「${text.slice(Math.max(0, i - 8), i)}／${text.slice(i, i + 8)}」（${reason}）`);
    }
  }
  return { probeBreaks, blocks, total, multi, bad, fillProbeFound, fillTexts, fillBreaks, fillBad, viewport: `${innerWidth}x${innerHeight}`, webkit: !/Chrome\//.test(navigator.userAgent) };
}, args);

test('phrases no mid-word break', async ({ app, browser }) => {
  const net = await guard(browser);
  await app.open(pathOf(SCREENS[0]));
  await readSelftest(browser);
  const webkit = await browser.evaluate(() => !/Chrome\//.test(navigator.userAgent));
  const sizes = [null, ...(webkit ? WEBKIT_MORE : [])];
  const problems = [];
  for (const size of sizes) {
    if (size) await browser.setViewport(size);
    for (const t of SCREENS) {
      await app.open(pathOf(t));
      const st = await readSelftest(browser);
      problems.push(...st.problems);
      const r = await scan(browser, { scope: SCOPE, forbidden: FORBIDDEN });
      const where = `${r.webkit ? 'webkit' : 'chromium'} ${r.viewport} ${t.screen}${t.preset ? ':' + t.preset : ''}`;
      // 広げ直した大きさでは screens.e2e.mjs が回らないので、自己テスト（Dopa.ui.phraseProblems を含む）と横スクロールもここで見る
      expect.soft(st.failed, `${where}：自己テストの不合格`).toEqual([]);
      expect.soft(st.scrollWidth, `${where}：横スクロール`).toBeLessThanOrEqual(st.innerWidth);
      expect.soft(r.probeBreaks, `${where}：測り方の確かめ（細い欄の長い文に行の変わり目が見つかる）`).toBeGreaterThan(2);
      expect.soft(r.blocks, `${where}：折れない箱の文が見つからない`).toBeGreaterThan(0);
      expect.soft(r.bad, `${where}：語の途中の折れ（文${r.blocks}・2行以上の文${r.multi}・変わり目${r.total}）`).toEqual([]);
      expect.soft(r.fillProbeFound, `${where}：右の余りの測り方の確かめ（<br> で回した小箱が見つかる）`).toBe(1);
      if (FILL_SCREENS.includes(t.screen)) expect.soft(r.fillTexts, `${where}：行を詰める形（.phrases-fill）の文が見つからない`).toBeGreaterThan(0);
      expect.soft(r.fillBad, `${where}：行を詰める形の文が欄の幅より手前で折れて右が余る（文${r.fillTexts}・変わり目${r.fillBreaks}）`).toEqual([]);
      // 証拠の画像（比べない）。WebKit の広げ直した大きさは基準画像がないので、目で見られるように撮る。sim:done は引退の形の表まで送って撮る
      if (size) {
        const name = `${t.screen}${t.preset ? '-' + t.preset : ''}-${where.split(' ')[1]}`;
        await app.screenshot(`phrases-${name}`);
        if (t.preset === 'done') {
          await browser.evaluate(() => { const e = document.querySelector('[data-sim-endings]'); if (e) e.scrollIntoView({ block: 'center' }); return true; });
          await app.screenshot(`phrases-${name}-endings`);
        }
      }
    }
  }
  expect.soft([...problems, ...net]).toEqual([]);
});

// 遊び方の怪我の表（T-410 の見本の表の howto：見出しが3列〔重さ・確率・効き方〕にそろう）。
// howto の基準画像は1画面目だけで怪我の表が写らないので、ここで列の位置を測る：見出しが3つ、どの行も中身が3つ、
// 見出しと中身の同じ列の左右の端が1画素の内でそろい、列が左から重ならずに並ぶ。証拠の画像を attempt の screenshots/ に撮る（比べない）
const injuryColumns = (browser) => browser.evaluate(() => {
  const table = document.querySelector('[data-table="injury"]');
  if (!table) return null;
  table.scrollIntoView({ block: 'center' });
  const box = (e) => {
    const r = e.getBoundingClientRect();
    return { left: Math.round(r.left), right: Math.round(r.right), text: e.textContent.trim() };
  };
  const head = [...table.querySelectorAll('.hw-thead > .hw-th')].map(box);
  const rows = [...table.querySelectorAll('.hw-tr[data-row]')].map((r) => ({ key: r.dataset.row, cells: [...r.querySelectorAll(':scope > .hw-td')].map(box) }));
  return { head, rows, viewport: `${innerWidth}x${innerHeight}`, webkit: !/Chrome\//.test(navigator.userAgent) };
});

test('howto injury table columns', async ({ app, browser }) => {
  const net = await guard(browser);
  await app.open(pathOf({ screen: 'howto', preset: null }));
  const problems = [...(await readSelftest(browser)).problems];
  const webkit = await browser.evaluate(() => !/Chrome\//.test(navigator.userAgent));
  const sizes = [null, ...(webkit ? WEBKIT_MORE : [])];
  for (const size of sizes) {
    if (size) {
      await browser.setViewport(size);
      await app.open(pathOf({ screen: 'howto', preset: null }));
      problems.push(...(await readSelftest(browser)).problems);
    }
    const t = await injuryColumns(browser);
    expect(t, '怪我の表（[data-table="injury"]）がない').not.toBeNull();
    const where = `${t.webkit ? 'webkit' : 'chromium'} ${t.viewport}`;
    expect.soft(t.head.map((h) => h.text), `${where}：怪我の表の見出し`).toEqual(['重さ', '確率', '効き方']);
    expect.soft(t.rows.length, `${where}：怪我の表の行の数`).toBeGreaterThan(0);
    const off = [];
    for (const r of t.rows) {
      if (r.cells.length !== t.head.length) {
        off.push(`${r.key}：中身が${r.cells.length}つ`);
        continue;
      }
      r.cells.forEach((c, i) => {
        const h = t.head[i];
        if (Math.abs(c.left - h.left) > 1 || Math.abs(c.right - h.right) > 1) off.push(`${r.key} の${i + 1}列目（${c.text}）：${c.left}〜${c.right}、見出し「${h.text}」は ${h.left}〜${h.right}`);
      });
    }
    for (let i = 1; i < t.head.length; i++) if (t.head[i].left < t.head[i - 1].right - 1) off.push(`見出しの${i}列目と${i + 1}列目が重なる`);
    expect.soft(off, `${where}：怪我の表の列がそろわない`).toEqual([]);
    await app.screenshot(`howto-injury-${where.replace(' ', '-')}`);
  }
  expect.soft([...problems, ...net]).toEqual([]);
});
