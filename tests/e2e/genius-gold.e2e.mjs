// 天才型の金の星の置き場所の【動き】（T-415 の完了条件4 (3)・6。D-124 (2)。持ち主：e2e）
// 基準画像は撮らない（見た目は screens.e2e.mjs の created:genius-gold。そちらは見本の名前だけ）。
//
// - created genius gold long name：?screen=created&preset=genius-gold&name=long&selftest（8文字の名前）を4つの環境で開き、
//   自己テストが全部合格し、その中に完了条件6 の項目（「天才型の金の星が名前の字・札・スタイルにかからず…」）が合格で入っている。
//   それとは別に、e2e の側でも星（[data-fx-star]）を測る：1つ以上あり、どの星も名前の字（Range で測る文字の外枠）・「天才型」の札・
//   スタイルの字と重ならず、名前の枠の内側（縁の線の内側）にあり、星どうしも重ならない。名前は config.create.nameMaxLength 文字で1行
// - created genius gold：同じことを、見本の名前（?name なし）でも
//
// 対照：測り方が効いていること（星の1つを札の上に動かすと「札にかかる」と出る。測ったあと元に戻す）を毎回確かめる
import { test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { PAGE, guard, readSelftest } from './support.mjs';

const SELFTEST_NAME = '抽選の結果：天才型の金の星が名前の字・札・スタイルにかからず、名前の枠の内側にある（T-415）';
const chars = (s) => Array.from(s).length;

const CASES = [
  { title: 'created genius gold long name', query: 'screen=created&preset=genius-gold&name=long&selftest', long: true },
  { title: 'created genius gold', query: 'screen=created&preset=genius-gold&selftest', long: false },
];

for (const c of CASES) {
  test(c.title, async ({ app, browser }) => {
    const net = await guard(browser);
    await app.open(`${PAGE}?${c.query}`);
    const st = await readSelftest(browser);
    expect.soft(st.failed, `${c.query}：自己テスト`).toEqual([]);
    expect.soft(st.scrollWidth, `${c.query}：横スクロール`).toBeLessThanOrEqual(st.innerWidth);
    const mine = await browser.evaluate((name) => {
      const pre = document.getElementById('selftest-result');
      const all = pre && pre.textContent ? JSON.parse(pre.textContent).results : [];
      return all.filter((x) => x.name === name).map((x) => ({ ok: x.ok, detail: x.detail }));
    }, SELFTEST_NAME);
    expect.soft(mine.length === 1 && mine[0].ok === true && /^星 \d+つ（名前「/.test(String(mine[0].detail)), `${c.query}：完了条件6 の自己テストが1つ、合格で、段 genius の星を測った（${JSON.stringify(mine)}）`).toBe(true);

    const r = await browser.evaluate(async () => {
      const app = document.getElementById('app');
      const wrap = app.querySelector('.created');
      const profile = app.querySelector('.created-profile');
      const nameNode = profile.querySelector('[data-name]');
      const badgeNode = profile.querySelector('[data-genius]');
      const styleNode = profile.querySelector('[data-style]');
      const textRect = (n) => {
        const range = document.createRange();
        range.selectNodeContents(n);
        const x = range.getBoundingClientRect();
        return x.width > 0 && x.height > 0 ? x : n.getBoundingClientRect();
      };
      // WebKit は、SVG の箱の left・top を変えたあと、次の描画まで getBoundingClientRect が前の位置のまま（Chromium はすぐ変わる）。
      // 動かしたあとと戻したあとは2フレーム待ってから測る
      const frames = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      const hit = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
      const p = profile.getBoundingClientRect();
      const inner = { left: p.left + profile.clientLeft, top: p.top + profile.clientTop, right: p.left + profile.clientLeft + profile.clientWidth, bottom: p.top + profile.clientTop + profile.clientHeight };
      const avoid = { name: textRect(nameNode), badge: badgeNode.getBoundingClientRect(), style: textRect(styleNode) };
      const problems = (stars) => {
        const out = [];
        stars.forEach((s, i) => {
          const b = s.getBoundingClientRect();
          if (!(b.width > 0 && b.height > 0)) out.push(`${i + 1}つ目：大きさ0`);
          for (const [k, a] of Object.entries(avoid)) if (hit(b, a)) out.push(`${i + 1}つ目：${k}にかかる`);
          if (b.left < inner.left - 0.5 || b.top < inner.top - 0.5 || b.right > inner.right + 0.5 || b.bottom > inner.bottom + 0.5) out.push(`${i + 1}つ目：枠の外`);
          for (let j = 0; j < i; j++) if (hit(b, stars[j].getBoundingClientRect())) out.push(`${i + 1}つ目：${j + 1}つ目と重なる`);
        });
        return out;
      };
      const stars = Array.from(app.querySelectorAll('[data-fx-star]'));
      const found = problems(stars);
      // 対照：1つ目の星を札の真ん中に動かすと「札にかかる」と出る（測ったあと元に戻す）
      let control = null;
      if (stars.length) {
        const s = stars[0];
        const keep = { left: s.style.left, top: s.style.top };
        const layer = s.parentNode.getBoundingClientRect(); // 星の left・top は重ねの星の層（.created-gold-stars）から測る
        const b = avoid.badge;
        s.style.left = `${(b.left + b.right) / 2 - layer.left - 2}px`;
        s.style.top = `${(b.top + b.bottom) / 2 - layer.top - 2}px`;
        await frames();
        control = problems([s]).some((x) => x.includes('badgeにかかる'));
        s.style.left = keep.left;
        s.style.top = keep.top;
        await frames();
      }
      const lh = parseFloat(getComputedStyle(nameNode).lineHeight);
      return {
        screen: app.getAttribute('data-screen'),
        fx: wrap && wrap.getAttribute('data-fx'),
        scene: !!app.querySelector('[data-fx-scene="genius"]'),
        name: nameNode.textContent,
        max: globalThis.Dopa.config.create.nameMaxLength,
        nameLines: Math.round(nameNode.getBoundingClientRect().height / lh),
        stars: stars.length,
        found,
        control,
        after: problems(stars),
        problems: window.__dopaProblems || ['記録がない（guard を呼んでいない）'],
      };
    });
    expect.soft({ screen: r.screen, fx: r.fx, scene: r.scene }, `${c.query}：段 genius の見本`).toEqual({ screen: 'created', fx: 'genius', scene: true });
    if (c.long) expect.soft(chars(r.name), `${c.query}：名前「${r.name}」の文字数`).toBe(r.max);
    expect.soft(r.nameLines, `${c.query}：名前「${r.name}」が1行`).toBe(1);
    expect.soft(r.stars >= 1, `${c.query}：星が1つ以上（${r.stars}）`).toBe(true);
    expect.soft(r.control, `${c.query}：対照（星を札の上に動かすと「札にかかる」と出る）`).toBe(true);
    expect.soft(r.found, `${c.query}：星が名前の字・札・スタイルにかからず、名前の枠の内側にある（名前「${r.name}」、星 ${r.stars}つ）`).toEqual([]);
    expect.soft(r.after, `${c.query}：対照のあと元に戻した`).toEqual([]);
    expect.soft([...st.problems, ...r.problems, ...net], `${c.query}：例外・console.error・外部への通信`).toEqual([]);
  });
}
