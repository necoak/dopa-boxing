// 流れのテスト（T-203 から。持ち主：e2e）。画面をまたぐ【動き】の条件を、本物のクリックで確かめる。
// - flow path   ：title から主ボタン（data-primary）を押し続け、通った画面名を記録して、「準備中」の受け皿
//                 （#app[data-screen-unknown]。まだ画面のない局面）に着いたら止まる。道が PATH と同じか。
//                 タップなしで進む画面（外側に data-auto-next。T-207 の gymrank）では押さずに、進むのを待つ（advance）
// - flow back   ：mode の「戻る」→ title（状態を捨てる）。もう一度「はじめる」→ mode（新しいゲーム）
// - flow choose ：mode の3つのボタンのどれを選んでも、次の局面（create の画面）へ進み、選んだモードが状態に入る。
//                 create の「戻る」（エンジンの back）→ mode。「準備中」の主ボタン「タイトルへ」→ title
// - flow seed   ：title から始めたときは ?seed=N があればそのシードを使う。同じシードなら同じ状態、違うシードなら
//                 違う状態。?seed= がなければ起動のたびに作る。?screen= で局面の画面を直接開いたときは、見本の
//                 シードを使い ?seed= を見ない（T-204。開くたびに同じ見た目にする）
// - flow create ：選手作成の【動き】（T-204 の完了条件4・5）。「おまかせ」で入力欄にエンジンの名前が入り、押すたびに
//                 変わる。名前が空のまま「決定」してよい（エンジンが名前を付ける）。「決定」→ created。created の
//                 「戻る」→ create で、入れていた名前と選んでいたスタイルが残る。「次へ」→ 次の局面（weight）
// - flow weight ：階級選択の【動き】（T-205 の完了条件2・3）。主ボタンは適性の軽いほうのカード。どのカードを押しても
//                 次の局面（先輩選択）へ進み、押した階級が選手の階級になる。「戻る」→ created
// - flow seniors ：先輩選択の【動き】（T-206 の完了条件3〜5。本物の起動の道）。保存した選手が0人でも画面が出て（飛ばさない）、
//                 カードはなく、主ボタンは「先輩なしで進む」。「戻る」→ weight。主ボタン → 次の局面（gym）で、ボーナスは 0
// - flow gym    ：ジム選択の【動き】（T-207 の完了条件1・4・5。本物の起動の道）。カードは view.choices と同じ組で、確認の要る
//                 カード（data-confirm）はいちばん下に置かず、いちばん下が主ボタン。「戻る」→ seniors。どのカードも、確認の要らない
//                 カードは1回、要るカードは2回押すと決まり（1回目は確かめの見た目だけで、状態は変わらない）、序列のあるジム
//                 （view.choices の aceChance がある）は gymrank、ないジムは次の局面（term）へ進む。決めたあとは「戻る」が出ない
// - flow gym confirm：確かめの消え方・移り方（T-207 の完了条件4。見本を開く）。?screen=gym で確認の要るカードを1回押してから
//                 確認の要らないカードを押すと、そのジムに決まる（確かめは残らない）。?screen=gym&preset=town-confirm（確認の要る
//                 カードが2枚）で、1枚目を1回押してから2枚目を押すと確かめが2枚目へ移り、2枚目の2回目で決まる。
//                 ?screen=gym&preset=confirm（1回押した見本）は、開いたときに確かめの見た目で、もう1回で決まる
// - flow gymrank auto：序列の発表の【動き】（T-207 の完了条件6。本物の起動の道）。遊んで着いたときは data-auto-next が
//                 Dopa.ui.timing.wait('gymrank') で、待ち時間の半分ではまだ進まず、タップなしで次の局面へ進む。「次へ」を押すと
//                 待たずにすぐ進み、予約は残らない（あとで2回目の next が渡らない）。「戻る」は出ない
// - flow gymrank opened：?screen=gymrank（と見本 second・buried）で開いたときは進まない（K3。data-auto-next なし、予約なし、
//                 待ち時間を過ぎても同じ画面）。「次へ」で次の局面へ
// - flow seniors pick：選び方の【動き】（T-206 の完了条件3・4。保存した選手は M2 の本物の起動では0人なので、見本を開く）。
//                 ?screen=seniors&preset=full（20人、選んでいない）で、カードを押すと選ばれ、もう一度で外れる。
//                 Dopa.config.seniors.max 人まで選べて、その次は選べない（aria-disabled。押しても選ばれない。aria-disabled の
//                 カードは Playwright の click が待ち続けるので、そこだけページの中の click() で押す）。
//                 選ぶたびに「合計 +N%」が変わり、Dopa.engine.seniorBonus(state, 選んだ id) と同じ。主ボタンの言い方が人数どおり。
//                 主ボタン → 次の局面へ進み、view.seniorBonus が選んだ合計と同じ。?screen=seniors&preset=three（5人、3人を
//                 選んだ）も、開いたときの印・合計と、主ボタンで進んだあとの view.seniorBonus を確かめる
// - flow classchange       ：階級の変更の【動き】（T-205 の完了条件4・5。プロ転向のとき）。主ボタンの道には出ないので、
//                 見本 ?screen=classchange を開いて確かめる。いまの階級は押せない。「変えない」（主ボタン、cancel）は
//                 何も失わずに次の局面へ。いまと違う階級は1回押すと変わる（2回押しではない）
// - flow classchange vacate：王座の返上を伴うとき（見本 ?screen=classchange&preset=vacate）。「変えない」は王座も階級も
//                 失わない。カードは2回押し：1回目は確かめの見た目だけで何も変わらず、ほかのカードを押すと確かめが移り、
//                 同じカードの2回目で階級が変わって王座を返上する
// 各歩で、主ボタンがちょうど1つ、横スクロールなし、例外・console.error・外部への通信なしも見る。基準画像は撮らない
// （見た目は screens.e2e.mjs が比べる）。?selftest は付けない（自己テストがボタンを押したり進行に操作を渡したりするので、
// 流れと混ざらないようにする。各画面の自己テストは screens.e2e.mjs が回す）。
//
// タップなしで進む画面があるので、主ボタンで進むところは advance を使う（data-auto-next の画面で press すると、
// 押す直前に画面が進んで次の画面の主ボタンを押してしまうことがある）。待ち時間は Dopa.ui.timing から読み、テストに書かない。
//
// あとの回で伸ばすところ：画面を足したタスクの検証の回で、PATH に通るはずの画面名を足す（着く所が先へ伸びる）。
// 主ボタンで先へ進めない画面（2回押し・入力が要るなど）が道に入ったら、press の前に、その画面での押し方を足す。
// 主ボタンの道に出ない画面（classchange など）は、見本を ?screen=…&preset=… で開いて確かめる（selftest は付けない）。
// 「準備中」は T-217 で消える。そのときは止まる所を result にする（T-218 で通しのテストに仕上げる）。
// 局面と状態は Dopa.ui.game（src/ui/game.js の進行）から読む。エンジンの内部は読まない。
import { test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { PAGE, guard, waitReady } from './support.mjs';

// いま通るはずの道（「準備中:局面」は、まだ画面のない局面の受け皿）
// （SEED の選手は、ジム選択で町ジムに確認が要らず、町ジムが主ボタン。町ジムは序列があるので gymrank を通る）
const PATH = ['title', 'mode', 'create', 'created', 'weight', 'seniors', 'gym', 'gymrank', '準備中:term'];
const SEED = 20261209;
const OTHER_SEED = 20261210;
const MAX_STEPS = 400; // 主ボタンを押す回数の上限（止まらないときの歯止め）
const CHANGE_TIMEOUT_MS = 5_000; // 押してから画面が変わるまでの上限

// いまの画面の様子。label は画面名か「準備中:局面」
async function look(browser) {
  return browser.evaluate(() => {
    const root = document.getElementById('app');
    const screen = root.getAttribute('data-screen');
    const unknown = root.getAttribute('data-screen-unknown');
    const game = globalThis.Dopa.ui.game;
    return {
      label: screen !== null ? screen : unknown !== null ? `準備中:${unknown}` : '(なし)',
      pending: screen === null && unknown !== null,
      phase: game.phase(),
      primary: root.querySelectorAll('[data-primary]').length,
      // タップなしで進む画面の待ち時間（外側の data-auto-next。なければ null）
      autoNext: root.querySelector('[data-auto-next]') ? root.querySelector('[data-auto-next]').getAttribute('data-auto-next') : null,
      sig: `${screen}|${unknown}|${game.phase()}|${root.innerHTML}`,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth,
      ready: document.documentElement.getAttribute('data-ready'),
      problems: window.__dopaProblems || ['記録がない（guard を呼んでいない）'],
    };
  });
}

// 押したあと、画面（#app の中身・目印・局面）が変わるのを待つ
async function waitChange(browser, before) {
  const until = Date.now() + CHANGE_TIMEOUT_MS;
  while (Date.now() < until) {
    const s = await look(browser);
    if (s.sig !== before.sig) return s;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error(`「${before.label}」で押しても ${CHANGE_TIMEOUT_MS / 1000} 秒のあいだ画面が変わらない`);
}

// 1つだけあるはずのボタンを本物のクリックで押し、画面が変わるのを待つ（locator は1つに決まらないと落ちる）
async function press(browser, selector) {
  const before = await look(browser);
  await browser.locator(selector).click();
  return waitChange(browser, before);
}

// 主ボタンの道を1歩進む。タップなしで進む画面（data-auto-next）では押さずに、画面が変わるのを待つ（押すと、押す直前に
// 画面が進んだとき次の画面の主ボタンを押してしまう）。ほかの画面では主ボタンを押す
async function advance(browser) {
  const before = await look(browser);
  if (before.autoNext !== null) return waitChange(browser, before);
  await browser.locator('#app [data-primary]').click();
  return waitChange(browser, before);
}

// 1つだけあるはずのボタンを本物のクリックで押す。画面の変わり方を待たない（入力欄の値やボタンの印だけが変わるとき）
async function tap(browser, selector) {
  await browser.locator(selector).click();
  return look(browser);
}

// 開いて準備を待つ
async function open(app, browser, query) {
  await app.open(query ? `${PAGE}?${query}` : PAGE);
  await waitReady(browser);
  return look(browser);
}

// どの歩でも守ること（主ボタンがちょうど1つ、横スクロールなし、例外・console.error・外部への通信なし）。問題の一覧を返す
function issuesOf(s, net) {
  const out = [];
  if (s.ready !== '1') out.push(`${s.label}: data-ready=${s.ready}`);
  if (s.primary !== 1) out.push(`${s.label}: 主ボタンが ${s.primary}個`);
  if (s.scrollWidth > s.innerWidth) out.push(`${s.label}: 横スクロール（${s.scrollWidth} > ${s.innerWidth}）`);
  for (const p of [...s.problems, ...net]) out.push(`${s.label}: ${p}`);
  return out;
}

const seedOf = (browser) => browser.evaluate(() => {
  const g = globalThis.Dopa.ui.game.context();
  return g ? g.seed : null;
});
const stateOf = (browser) => browser.evaluate(() => {
  const g = globalThis.Dopa.ui.game.context();
  return g ? JSON.stringify(g.state()) : null;
});

// title から主ボタンを押し続け、「準備中」に着いたら止まる。通った画面名（続けて同じ名前は1つにまとめる）と問題を返す
async function walk(app, browser, net, query) {
  let s = await open(app, browser, query);
  const path = [s.label];
  const issues = [...issuesOf(s, net)];
  for (let i = 0; i < MAX_STEPS && !s.pending; i++) {
    s = await advance(browser);
    if (path[path.length - 1] !== s.label) path.push(s.label);
    issues.push(...issuesOf(s, net));
  }
  return { path, issues: [...new Set(issues)], last: s };
}

test('flow path', async ({ app, browser }) => {
  const net = await guard(browser);
  const { path, issues, last } = await walk(app, browser, net, `seed=${SEED}`);
  expect.soft(issues).toEqual([]);
  expect(path).toEqual(PATH);
  expect(last.pending).toBe(true);
  expect(await seedOf(browser)).toBe(SEED); // 歩いたゲームが ?seed= のシードで作られている
});

test('flow back', async ({ app, browser }) => {
  const net = await guard(browser);
  const issues = [];
  let s = await open(app, browser, `seed=${SEED}`);
  expect(s.label).toBe('title');
  s = await press(browser, '#app [data-primary]'); // はじめる
  issues.push(...issuesOf(s, net));
  expect([s.label, s.phase]).toEqual(['mode', 'mode']);

  // 「戻る」は画面の上の行（.page-head）にあり、押すと title。状態を捨てる（進行の局面がなくなる）
  s = await press(browser, '#app .page-head [data-action="back"]');
  issues.push(...issuesOf(s, net));
  expect([s.label, s.phase]).toEqual(['title', null]);

  // もう一度「はじめる」→ mode（新しいゲーム。?seed= があるので同じシード）
  s = await press(browser, '#app [data-primary]');
  issues.push(...issuesOf(s, net));
  expect([s.label, s.phase]).toEqual(['mode', 'mode']);
  expect(await seedOf(browser)).toBe(SEED);
  expect([...new Set(issues)]).toEqual([]);
});

test('flow choose', async ({ app, browser }) => {
  const net = await guard(browser);
  const issues = [];
  await open(app, browser, `seed=${SEED}`);
  await press(browser, '#app [data-primary]'); // はじめる → mode
  // 押すボタンは画面から読む（モードの名前をテストに書かない。並びと中身は mode の自己テストが view と突き合わせる）
  const keys = await browser.evaluate(() => [...document.querySelectorAll('#app button[data-mode]')].map((b) => b.getAttribute('data-mode')));
  expect(keys.length).toBe(3);

  const chosen = [];
  for (const key of keys) {
    let s = await look(browser);
    expect(s.label).toBe('mode');
    s = await press(browser, `#app button[data-mode="${key}"]`);
    issues.push(...issuesOf(s, net));
    const mode = await browser.evaluate(() => globalThis.Dopa.ui.game.context().state().mode);
    chosen.push([key, s.label, s.phase, mode]);

    // create の「戻る」（エンジンの back）→ mode。同じゲームのまま、局面が mode に戻る
    s = await press(browser, '#app .page-head [data-action="back"]');
    issues.push(...issuesOf(s, net));
    expect([s.label, s.phase]).toEqual(['mode', 'mode']);
  }
  expect(chosen).toEqual(keys.map((k) => [k, 'create', 'create', k]));

  // 主ボタンで「準備中」まで進み、その主ボタン「タイトルへ」→ title（状態を捨てる）
  let s = await press(browser, '#app [data-primary]'); // 主ボタンのモード（いちばん下）
  expect(s.label).toBe('create');
  for (let i = 0; i < MAX_STEPS && !s.pending; i++) s = await advance(browser); // 決定 → created、次へ → weight、適性のカード → seniors、先輩なしで進む → gym、町ジム → gymrank、（タップなしで）→ 準備中（PATH と同じ道）
  expect(s.pending).toBe(true);
  s = await press(browser, '#app [data-primary]');
  issues.push(...issuesOf(s, net));
  expect([s.label, s.phase]).toEqual(['title', null]);
  expect([...new Set(issues)]).toEqual([]);
});

test('flow seed', async ({ app, browser }) => {
  const net = await guard(browser);
  const issues = [];

  // title から：?seed=N のシードでゲームが作られ、同じシードなら mode を選んだあとの状態も同じ
  const runFromTitle = async (query) => {
    await open(app, browser, query);
    await press(browser, '#app [data-primary]'); // はじめる → mode
    const seed = await seedOf(browser);
    const s = await press(browser, '#app [data-primary]'); // 主ボタンのモード → create
    issues.push(...issuesOf(s, net));
    return { seed, label: s.label, state: await stateOf(browser) };
  };
  const a = await runFromTitle(`seed=${SEED}`);
  const b = await runFromTitle(`seed=${SEED}`);
  const c = await runFromTitle(`seed=${OTHER_SEED}`);
  expect([a.seed, a.label]).toEqual([SEED, 'create']);
  expect(b.seed).toBe(SEED);
  expect(b.state).toBe(a.state);
  expect(c.seed).toBe(OTHER_SEED);
  expect(c.state === a.state).toBe(false);

  // ?screen= で局面の画面を直接開いたときは、見本のシードを使い ?seed= を見ない（T-204）。
  // ?seed= を付けても付けなくても、違う ?seed= でも、同じシードと同じ状態になる。その見本のシードは ?seed= の値ではない
  // [画面, 局面]（画面名と局面の名前が違うものがある：weight は weightClass、classchange は classChange）
  for (const [screen, phase] of [['mode', 'mode'], ['create', 'create'], ['created', 'created'], ['weight', 'weightClass'], ['classchange', 'classChange'], ['seniors', 'seniors'], ['gym', 'gym'], ['gymrank', 'rankAnnounce']]) {
    const direct = [];
    for (const query of [`screen=${screen}`, `screen=${screen}&seed=${SEED}`, `screen=${screen}&seed=${OTHER_SEED}`]) {
      const d = await open(app, browser, query);
      issues.push(...issuesOf(d, net));
      direct.push({ label: d.label, phase: d.phase, seed: await seedOf(browser), state: await stateOf(browser) });
    }
    expect(direct.map((x) => [x.label, x.phase])).toEqual([[screen, phase], [screen, phase], [screen, phase]]);
    expect(Number.isSafeInteger(direct[0].seed)).toBe(true);
    expect(direct[0].seed === SEED || direct[0].seed === OTHER_SEED).toBe(false);
    expect(direct[1]).toEqual(direct[0]);
    expect(direct[2]).toEqual(direct[0]);
  }

  // ?seed= がなければ起動のたびに作る（整数。2回の起動で違う）
  const e = await runFromTitle('');
  const f = await runFromTitle('');
  expect(Number.isSafeInteger(e.seed)).toBe(true);
  expect(Number.isSafeInteger(f.seed)).toBe(true);
  expect(e.seed === f.seed).toBe(false);
  expect([...new Set(issues)]).toEqual([]);
});

test('flow create', async ({ app, browser }) => {
  const net = await guard(browser);
  const issues = [];
  const inputValue = () => browser.evaluate(() => document.getElementById('create-name-input').value);
  const checkedStyles = () => browser.evaluate(() => [...document.querySelectorAll('#app button[data-style]')]
    .filter((b) => b.getAttribute('aria-checked') === 'true').map((b) => b.getAttribute('data-style')));
  const boxer = () => browser.evaluate(() => {
    const b = globalThis.Dopa.ui.game.context().view.boxer;
    return b ? { name: b.name, style: b.style } : null;
  });
  // エンジンが作る名前の 0〜2 番目（押した回数が n。画面は名前の表を持たない）
  const suggested = () => browser.evaluate(() => [0, 1, 2].map((n) => globalThis.Dopa.engine.suggestName(globalThis.Dopa.ui.game.context().state(), n)));

  // title → mode → create（主ボタンのモード）
  await open(app, browser, `seed=${SEED}`);
  await press(browser, '#app [data-primary]');
  let s = await press(browser, '#app [data-primary]');
  issues.push(...issuesOf(s, net));
  expect([s.label, s.phase]).toEqual(['create', 'create']);

  // 入力欄は空で、名前は nameMaxLength 文字まで。スタイルは最初から1つだけ選ばれている
  expect(await inputValue()).toBe('');
  const limits = await browser.evaluate(() => [document.getElementById('create-name-input').maxLength, globalThis.Dopa.config.create.nameMaxLength]);
  expect(limits[0]).toBe(limits[1]);
  const styles = await browser.evaluate(() => [...document.querySelectorAll('#app button[data-style]')].map((b) => b.getAttribute('data-style')));
  expect(styles.length > 1).toBe(true);
  const first = await checkedStyles();
  expect(first.length).toBe(1);

  // 「おまかせ」：押すたびに、エンジンが作る名前（suggestName の 0, 1, 2 番目）が入力欄に入る。続けて押すと別の名前
  const names = [];
  for (let i = 0; i < 3; i++) {
    s = await tap(browser, '#app [data-action="suggest"]');
    issues.push(...issuesOf(s, net));
    expect(s.label).toBe('create'); // 画面は移らない
    names.push(await inputValue());
  }
  expect(names).toEqual(await suggested());
  for (const n of names) expect(n.length > 0 && Array.from(n).length <= limits[1]).toBe(true);
  expect(names[0] === names[1] || names[1] === names[2]).toBe(false);

  // 既定でないスタイルを選ぶ（印が移り、1つだけ）
  const other = styles.find((k) => k !== first[0]);
  s = await press(browser, `#app button[data-style="${other}"]`);
  issues.push(...issuesOf(s, net));
  expect(await checkedStyles()).toEqual([other]);

  // 「決定」→ created。入力欄の名前と選んだスタイルの選手ができる。成長型は伏せてある
  s = await press(browser, '#app [data-primary]');
  issues.push(...issuesOf(s, net));
  expect([s.label, s.phase]).toEqual(['created', 'created']);
  expect(await boxer()).toEqual({ name: names[2], style: other });
  expect(await browser.evaluate(() => globalThis.Dopa.ui.game.context().view.boxer.growthType)).toBe(null);

  // created の「戻る」→ create。入れていた名前と選んでいたスタイルが残っている
  s = await press(browser, '#app .page-head [data-action="back"]');
  issues.push(...issuesOf(s, net));
  expect([s.label, s.phase]).toEqual(['create', 'create']);
  expect(await inputValue()).toBe(names[2]);
  expect(await checkedStyles()).toEqual([other]);

  // もう一度「決定」→ created、「次へ」→ 次の局面（階級選択）
  s = await press(browser, '#app [data-primary]');
  issues.push(...issuesOf(s, net));
  expect([s.label, s.phase]).toEqual(['created', 'created']);
  expect(await boxer()).toEqual({ name: names[2], style: other });
  s = await press(browser, '#app [data-primary]');
  issues.push(...issuesOf(s, net));
  expect([s.label, s.phase]).toEqual(['weight', 'weightClass']);

  // 名前が空のまま「決定」してよい：新しいゲームで、入力欄を空のまま押すと、エンジンが名前を付けた選手ができる
  await open(app, browser, `seed=${SEED}`);
  await press(browser, '#app [data-primary]');
  s = await press(browser, '#app [data-primary]');
  expect(s.label).toBe('create');
  expect(await inputValue()).toBe('');
  s = await press(browser, '#app [data-primary]');
  issues.push(...issuesOf(s, net));
  expect([s.label, s.phase]).toEqual(['created', 'created']);
  const auto = await boxer();
  expect(typeof auto.name === 'string' && auto.name.length > 0).toBe(true);
  expect([...new Set(issues)]).toEqual([]);
});

// 階級の変更まわりで見る値（view から読む。エンジンの内部は読まない）
const classOf = (browser) => browser.evaluate(() => {
  const ui = globalThis.Dopa.ui;
  const g = ui.game.context();
  const v = g.view;
  const name = ui.game.phaseScreen(v.phase);
  return {
    phase: v.phase,
    // その局面で出るはずの画面の名前（画面のある局面はその画面、ない局面は「準備中:局面」。look の label と比べる）
    phaseLabel: name && ui.hasScreen(name) ? name : `準備中:${v.phase}`,
    at: v.current ? v.current.at || null : null,
    weightClass: v.boxer.weightClass,
    classChanges: v.career ? v.career.classChanges : null,
    title: v.career ? v.career.title : null,
    classChangeTerm: v.condition ? v.condition.classChange : null,
    events: g.events.map((e) => e.type),
    boxer: JSON.stringify(v.boxer),
    career: JSON.stringify(v.career),
  };
});
const cardsOf = (browser) => browser.evaluate(() => [...document.querySelectorAll('#app .wcard[data-weight]')].map((n) => ({
  key: n.getAttribute('data-weight'),
  button: n.tagName === 'BUTTON',
  current: n.hasAttribute('data-current'),
  confirm: n.hasAttribute('data-confirm'),
  armed: n.hasAttribute('data-armed'),
  primary: n.hasAttribute('data-primary'),
})));

test('flow weight', async ({ app, browser }) => {
  const net = await guard(browser);
  const issues = [];
  // title → mode → create → created → weight（主ボタンだけ）
  let s = await open(app, browser, `seed=${SEED}`);
  for (let i = 0; i < 4; i++) s = await press(browser, '#app [data-primary]');
  issues.push(...issuesOf(s, net));
  expect([s.label, s.phase]).toEqual(['weight', 'weightClass']);

  // カードは view.choices の順。主ボタンは適性の最初（軽いほう）。どれも1回押しで決まる
  const choices = await browser.evaluate(() => globalThis.Dopa.ui.game.context().view.choices.map((c) => ({ key: c.key, fit: c.fit })));
  const cards = await cardsOf(browser);
  expect(choices.length >= 2).toBe(true);
  expect(cards.map((c) => c.key)).toEqual(choices.map((c) => c.key));
  expect(cards.filter((c) => c.primary).map((c) => c.key)).toEqual([choices.find((c) => c.fit).key]);
  expect(cards.every((c) => c.button && !c.confirm)).toBe(true);

  // 「戻る」→ created。もう一度「次へ」→ weight
  s = await press(browser, '#app .page-head [data-action="back"]');
  issues.push(...issuesOf(s, net));
  expect([s.label, s.phase]).toEqual(['created', 'created']);
  s = await press(browser, '#app [data-primary]');
  expect([s.label, s.phase]).toEqual(['weight', 'weightClass']);

  // どのカードを押しても、次の局面（先輩選択）へ進み、押した階級が選手の階級になる。
  // 次の局面の「戻る」（エンジンの back）で weight に戻して、次のカードを試す
  for (const c of choices) {
    s = await press(browser, `#app button[data-weight="${c.key}"]`);
    issues.push(...issuesOf(s, net));
    const chosen = await classOf(browser);
    expect([c.key, s.phase, s.label, chosen.weightClass]).toEqual([c.key, 'seniors', chosen.phaseLabel, c.key]);
    s = await press(browser, '#app .page-head [data-action="back"]');
    issues.push(...issuesOf(s, net));
    expect([s.label, s.phase]).toEqual(['weight', 'weightClass']);
  }
  expect([...new Set(issues)]).toEqual([]);
});

test('flow classchange', async ({ app, browser }) => {
  const net = await guard(browser);
  const issues = [];
  let s = await open(app, browser, 'screen=classchange');
  issues.push(...issuesOf(s, net));
  expect([s.label, s.phase]).toEqual(['classchange', 'classChange']);
  const before = await classOf(browser);
  expect(before.at).toBe('proDebut');
  expect(before.classChangeTerm).toBe(false);

  // いまの階級には印があり、押せない（ボタンでない。押しても何も起きない）。ほかの階級は1回押し
  const cards = await cardsOf(browser);
  const current = cards.filter((c) => c.current);
  expect(current.map((c) => [c.key, c.button])).toEqual([[before.weightClass, false]]);
  const others = cards.filter((c) => !c.current);
  expect(others.length >= 1).toBe(true);
  expect(others.every((c) => c.button && !c.confirm && !c.primary)).toBe(true);
  s = await tap(browser, '#app .wcard[data-current]');
  expect([s.label, s.phase]).toEqual(['classchange', 'classChange']);
  expect((await classOf(browser)).boxer).toBe(before.boxer);

  // 「変えない」（主ボタン、cancel）：何も失わずに次の局面へ。選手と経歴は開いたときのまま。今期の練習も下がらない
  expect(await browser.evaluate(() => [...document.querySelectorAll('#app [data-primary]')].map((b) => b.getAttribute('data-action')))).toEqual(['cancel']);
  s = await press(browser, '#app [data-primary]');
  issues.push(...issuesOf(s, net));
  const kept = await classOf(browser);
  expect(kept.phase === 'classChange').toBe(false);
  expect(s.label).toBe(kept.phaseLabel);
  expect([kept.boxer, kept.career, kept.classChangeTerm, kept.events]).toEqual([before.boxer, before.career, false, []]);

  // いまと違う階級を押すと、1回で変わる（王座の返上を伴わないので2回押しではない）。変えた期になり、回数が1つ増える。
  // 次の局面は「変えない」と同じ
  for (const c of others) {
    s = await open(app, browser, 'screen=classchange');
    s = await press(browser, `#app button[data-weight="${c.key}"]`);
    issues.push(...issuesOf(s, net));
    const changed = await classOf(browser);
    expect([c.key, changed.phase, changed.weightClass, changed.classChanges, changed.classChangeTerm, changed.title])
      .toEqual([c.key, kept.phase, c.key, before.classChanges + 1, true, before.title]);
    expect(changed.events).toEqual(['classChanged']);
  }
  expect([...new Set(issues)]).toEqual([]);
});

test('flow classchange vacate', async ({ app, browser }) => {
  const net = await guard(browser);
  const issues = [];
  let s = await open(app, browser, 'screen=classchange&preset=vacate');
  issues.push(...issuesOf(s, net));
  expect([s.label, s.phase]).toEqual(['classchange', 'classChange']);
  const before = await classOf(browser);
  expect(before.at).toBe('titleVacate');
  expect(typeof before.title === 'string' && before.title.length > 0).toBe(true); // 王座を持っている

  // 返上の注意が出て、いまの階級でないカードは全部2回押し（data-confirm）
  expect(await browser.evaluate(() => document.querySelectorAll('#app [data-warning="titleVacate"]').length)).toBe(1);
  const others = (await cardsOf(browser)).filter((c) => !c.current);
  expect(others.length >= 2).toBe(true);
  expect(others.every((c) => c.button && c.confirm && !c.armed)).toBe(true);

  // 「変えない」：王座も階級も失わずに次の局面へ
  s = await press(browser, '#app [data-primary]');
  issues.push(...issuesOf(s, net));
  const kept = await classOf(browser);
  expect(kept.phase === 'classChange').toBe(false);
  expect(s.label).toBe(kept.phaseLabel);
  expect([kept.boxer, kept.career, kept.title, kept.classChangeTerm, kept.events]).toEqual([before.boxer, before.career, before.title, false, []]);

  // 1回目：確かめの見た目になるだけで、局面も階級も王座も変わらない
  const [a, b] = others;
  await open(app, browser, 'screen=classchange&preset=vacate');
  s = await press(browser, `#app button[data-weight="${a.key}"]`); // 見た目（確かめの印）は変わる
  issues.push(...issuesOf(s, net));
  expect([s.label, s.phase]).toEqual(['classchange', 'classChange']);
  expect((await cardsOf(browser)).filter((c) => c.armed).map((c) => c.key)).toEqual([a.key]);
  let now = await classOf(browser);
  expect([now.boxer, now.career, now.events]).toEqual([before.boxer, before.career, []]);

  // ほかのカードを押すと、確かめはそちらへ移る（まだ何も変わらない）
  s = await press(browser, `#app button[data-weight="${b.key}"]`);
  issues.push(...issuesOf(s, net));
  expect([s.label, s.phase]).toEqual(['classchange', 'classChange']);
  expect((await cardsOf(browser)).filter((c) => c.armed).map((c) => c.key)).toEqual([b.key]);
  now = await classOf(browser);
  expect([now.boxer, now.career, now.events]).toEqual([before.boxer, before.career, []]);

  // 同じカードの2回目：階級が変わり、王座を返上する。次の局面は「変えない」と同じ
  s = await press(browser, `#app button[data-weight="${b.key}"]`);
  issues.push(...issuesOf(s, net));
  now = await classOf(browser);
  expect([now.phase, now.weightClass, now.classChanges, now.classChangeTerm, now.title])
    .toEqual([kept.phase, b.key, before.classChanges + 1, true, null]);
  expect(now.events).toEqual(['classChanged', 'titleVacated']);
  expect([...new Set(issues)]).toEqual([]);
});

// 先輩選択で見る値。カードの印は DOM から、選んでいる id は進行の draft.seniors（主ボタンで chooseSeniors に渡す並び）から、
// 合計の正しい値はエンジン（その並びの Dopa.engine.seniorBonus）から、進んだあとの値は view から読む（エンジンの内部は読まない）。
// 選んでいる id がテストの押した並びと同じことは pickIssues が確かめる（evaluate に引数を渡さない形にしてある）
const seniorsOf = (browser) => browser.evaluate(() => {
  const ui = globalThis.Dopa.ui;
  const g = ui.game.context();
  const v = g.view;
  const root = document.getElementById('app');
  const cards = [...root.querySelectorAll('.scard[data-senior]')];
  const primary = [...root.querySelectorAll('[data-primary]')];
  const total = root.querySelector('.seniors-total-value');
  const name = ui.game.phaseScreen(v.phase);
  return {
    phase: v.phase,
    phaseLabel: name && ui.hasScreen(name) ? name : `準備中:${v.phase}`,
    choices: (v.choices || []).map((c) => c.id),
    cards: cards.map((n) => n.getAttribute('data-senior')),
    buttons: cards.every((n) => n.tagName === 'BUTTON'),
    pressed: cards.filter((n) => n.getAttribute('aria-pressed') === 'true').map((n) => n.getAttribute('data-senior')),
    disabled: cards.filter((n) => n.getAttribute('aria-disabled') === 'true').map((n) => n.getAttribute('data-senior')),
    primary: primary.map((b) => (b.textContent || '').trim()),
    total: total ? (total.textContent || '').trim() : null,
    empty: root.querySelectorAll('.seniors-empty').length,
    draft: (g.draft.seniors || []).slice(),
    // 選んでいる並びでの合計（エンジンの値。null は選べない並び）
    want: v.phase === 'seniors' ? globalThis.Dopa.engine.seniorBonus(g.state(), (g.draft.seniors || []).slice()) : null,
    viewBonus: v.seniorBonus,
    max: globalThis.Dopa.config.seniors.max,
  };
});

// 「合計 +N%」の数の形（割合 0〜1 を、小数1桁までの %。末尾の 0 は出さない）。値はエンジンの seniorBonus
const pctOf = (v) => `+${Math.round(v * 1000) / 10}%`;
const NONE_LABEL = '先輩なしで進む';
const cardSel = (id) => `#app button[data-senior=${JSON.stringify(id)}]`;
const sorted = (a) => [...a].sort();

// 選べない印（aria-disabled="true"）のカードの最初か最後を、ページの中の click() で押し、押したカードの id を返す。
// Playwright の locator.click() は aria-disabled の要素を「押せない」とみなして待ち続けるので、ここだけページの中で押す
// （指で触ったときと同じく click は届く。画面がそれを無視するかを見る）。evaluate に引数を渡さないため、最初と最後で分ける
const tapBlockedFirst = (browser) => browser.evaluate(() => {
  const n = document.querySelector('#app .scard[data-senior][aria-disabled="true"]');
  if (!n) return null;
  n.click();
  return n.getAttribute('data-senior');
});
const tapBlockedLast = (browser) => browser.evaluate(() => {
  const all = document.querySelectorAll('#app .scard[data-senior][aria-disabled="true"]');
  const n = all[all.length - 1];
  if (!n) return null;
  n.click();
  return n.getAttribute('data-senior');
});

// 選んでいる id が ids のときに、画面が守るはずのこと（印、選べない印、合計、主ボタンの言い方）。問題の一覧を返す
async function pickIssues(browser, ids, where) {
  const x = await seniorsOf(browser);
  const out = [];
  const at = `${where}（選んだ ${ids.length}人）`;
  if (x.phase !== 'seniors') out.push(`${at}: 局面が ${x.phase}`);
  if (JSON.stringify(sorted(x.pressed)) !== JSON.stringify(sorted(ids))) out.push(`${at}: 選んだ印が ${x.pressed.join(',')}`);
  if (JSON.stringify(sorted(x.draft)) !== JSON.stringify(sorted(ids))) out.push(`${at}: 選んでいる id（draft）が ${x.draft.join(',')}`);
  if (typeof x.want !== 'number') out.push(`${at}: seniorBonus が ${x.want}`);
  else if (x.total !== pctOf(x.want)) out.push(`${at}: 合計が「${x.total}」（seniorBonus は ${x.want}）`);
  // 上限に達したら、選んでいないカードは全部選べない印。達していなければ、選べない印はない
  const rest = x.cards.filter((id) => !ids.includes(id));
  const wantDisabled = ids.length >= x.max ? rest : [];
  if (JSON.stringify(sorted(x.disabled)) !== JSON.stringify(sorted(wantDisabled))) out.push(`${at}: 選べない印が [${x.disabled.join(',')}]`);
  if (x.primary.length !== 1) out.push(`${at}: 主ボタンが ${x.primary.length}個`);
  else if (ids.length === 0 ? x.primary[0] !== NONE_LABEL : !(x.primary[0] !== NONE_LABEL && x.primary[0].includes(`${ids.length}人`))) {
    out.push(`${at}: 主ボタンが「${x.primary[0]}」`);
  }
  return { x, issues: out };
}

test('flow seniors', async ({ app, browser }) => {
  const net = await guard(browser);
  const issues = [];
  // title → mode → create → created → weight → seniors（主ボタンだけ。本物の起動は保存した選手が0人）
  let s = await open(app, browser, `seed=${SEED}`);
  for (let i = 0; i < 5; i++) s = await press(browser, '#app [data-primary]');
  issues.push(...issuesOf(s, net));
  expect([s.label, s.phase]).toEqual(['seniors', 'seniors']);

  // 保存0人でも画面は出る。カードも合計もなく、先輩がまだいないことの1行と「先輩なしで進む」
  let x = await seniorsOf(browser);
  expect([x.choices, x.cards, x.total, x.empty, x.primary]).toEqual([[], [], null, 1, [NONE_LABEL]]);

  // 「戻る」→ weight。もう一度、適性のカード（主ボタン）→ seniors
  s = await press(browser, '#app .page-head [data-action="back"]');
  issues.push(...issuesOf(s, net));
  expect([s.label, s.phase]).toEqual(['weight', 'weightClass']);
  s = await press(browser, '#app [data-primary]');
  issues.push(...issuesOf(s, net));
  expect([s.label, s.phase]).toEqual(['seniors', 'seniors']);

  // 「先輩なしで進む」→ 次の局面（gym）。ボーナスは 0
  s = await press(browser, '#app [data-primary]');
  issues.push(...issuesOf(s, net));
  x = await seniorsOf(browser);
  expect([s.phase, s.label, x.viewBonus]).toEqual(['gym', x.phaseLabel, 0]);
  expect([...new Set(issues)]).toEqual([]);
});

test('flow seniors pick', async ({ app, browser }) => {
  const net = await guard(browser);
  const issues = [];

  // full：保存20人、選んでいない
  let s = await open(app, browser, 'screen=seniors&preset=full');
  issues.push(...issuesOf(s, net));
  expect([s.label, s.phase]).toEqual(['seniors', 'seniors']);
  let x = await seniorsOf(browser);
  expect(x.cards).toEqual(x.choices); // カードは view.choices の順
  expect(x.cards.length > x.max).toBe(true);
  expect(x.buttons).toBe(true);
  expect(x.empty).toBe(0);
  issues.push(...(await pickIssues(browser, [], 'full')).issues);

  // 1枚ずつ max 人まで選ぶ。選ぶたびに印・合計・主ボタンの言い方が変わる
  const ids = [];
  const totals = [];
  for (const id of x.cards.slice(0, x.max)) {
    s = await tap(browser, cardSel(id));
    ids.push(id);
    issues.push(...issuesOf(s, net));
    const r = await pickIssues(browser, ids, 'full');
    issues.push(...r.issues);
    totals.push(r.x.total);
  }
  // 選ぶたびの合計は、毎回その並びの seniorBonus と同じ（上で確かめた）。上限 config.seniors.totalCap に届くと、
  // 次の1人で合計の数は変わらないことがある（full の先頭3人は 2人目で +15% に届く）。数が動くことは最初の1人で見る
  expect(totals[0] === pctOf(0)).toBe(false);

  // 上限に達した：残りは選べない。選べない印のカードを押しても選ばれない（印・合計・主ボタンが変わらない）
  const blocked = x.cards.filter((id) => !ids.includes(id));
  const tappedBlocked = [];
  for (const tapBlocked of [tapBlockedFirst, tapBlockedLast]) {
    const id = await tapBlocked(browser);
    tappedBlocked.push(id);
    s = await look(browser);
    issues.push(...issuesOf(s, net));
    expect([s.label, s.phase]).toEqual(['seniors', 'seniors']);
    issues.push(...(await pickIssues(browser, ids, `full の選べないカード ${id} を押した`)).issues);
  }
  expect(tappedBlocked).toEqual([blocked[0], blocked[blocked.length - 1]]);

  // 選んだカードをもう一度押すと外れる（選べない印も消える）。もう一度押すと、また選ばれる
  const off = ids[1];
  s = await tap(browser, cardSel(off));
  const without = ids.filter((id) => id !== off);
  issues.push(...(await pickIssues(browser, without, `full で ${off} を外した`)).issues);
  s = await tap(browser, cardSel(off));
  const again = [...without, off];
  issues.push(...(await pickIssues(browser, again, `full で ${off} を選び直した`)).issues);

  // 主ボタン → 次の局面。view.seniorBonus が、選んだ並びの seniorBonus（押す前にエンジンに聞いた値）と同じ
  const want = (await seniorsOf(browser)).want;
  s = await press(browser, '#app [data-primary]');
  issues.push(...issuesOf(s, net));
  x = await seniorsOf(browser);
  expect([s.phase === 'seniors', s.label, x.viewBonus]).toEqual([false, x.phaseLabel, want]);

  // full で、選んだあと全部外すと「先輩なしで進む」に戻り、進むとボーナスは 0
  await open(app, browser, 'screen=seniors&preset=full');
  const first = (await seniorsOf(browser)).cards[0];
  s = await tap(browser, cardSel(first));
  issues.push(...(await pickIssues(browser, [first], 'full で1人選んだ')).issues);
  s = await tap(browser, cardSel(first));
  issues.push(...(await pickIssues(browser, [], 'full で1人選んで外した')).issues);
  s = await press(browser, '#app [data-primary]');
  issues.push(...issuesOf(s, net));
  x = await seniorsOf(browser);
  expect([s.phase === 'seniors', s.label, x.viewBonus]).toEqual([false, x.phaseLabel, 0]);

  // three：保存5人、1・3・4枚目を選んだ見本。開いたときに印・選べない印・合計・主ボタンが選んだ3人どおり
  s = await open(app, browser, 'screen=seniors&preset=three');
  issues.push(...issuesOf(s, net));
  x = await seniorsOf(browser);
  const three = [x.choices[0], x.choices[2], x.choices[3]];
  expect(x.cards).toEqual(x.choices);
  expect(three.length).toBe(x.max);
  issues.push(...(await pickIssues(browser, three, 'three')).issues);
  // 選べない印の2枚目を押しても選ばれない。選んだ1枚を外すと、選べない印が消える
  expect(await tapBlockedFirst(browser)).toBe(x.choices[1]);
  issues.push(...(await pickIssues(browser, three, 'three の選べないカードを押した')).issues);
  s = await tap(browser, cardSel(three[0]));
  issues.push(...(await pickIssues(browser, three.slice(1), 'three で1枚目を外した')).issues);
  s = await tap(browser, cardSel(three[0]));
  issues.push(...(await pickIssues(browser, [...three.slice(1), three[0]], 'three で1枚目を選び直した')).issues);
  const wantThree = (await seniorsOf(browser)).want;
  s = await press(browser, '#app [data-primary]');
  issues.push(...issuesOf(s, net));
  x = await seniorsOf(browser);
  expect([s.phase === 'seniors', s.label, x.viewBonus]).toEqual([false, x.phaseLabel, wantThree]);
  expect(wantThree > 0).toBe(true);
  expect([...new Set(issues)]).toEqual([]);
});

// ジム選択と序列の発表で見る値。カードは DOM から、候補と行き先は view から、1回押したジムは進行の draft.gym から読む
// （エンジンの内部は読まない）。ranked は序列のあるジム（view.choices の aceChance がある）
const gymOf = (browser) => browser.evaluate(() => {
  const ui = globalThis.Dopa.ui;
  const g = ui.game.context();
  const v = g.view;
  const root = document.getElementById('app');
  const screen = root.getAttribute('data-screen');
  const unknown = root.getAttribute('data-screen-unknown');
  const name = ui.game.phaseScreen(v.phase);
  const auto = root.querySelector('[data-auto-next]');
  return {
    label: screen !== null ? screen : unknown !== null ? `準備中:${unknown}` : '(なし)',
    phase: v.phase,
    phaseLabel: name && ui.hasScreen(name) ? name : `準備中:${v.phase}`,
    choices: v.phase === 'gym' ? (v.choices || []).map((c) => ({
      key: c.key,
      confirm: !!c.needsConfirm,
      ranked: c.aceChance !== null && c.aceChance !== undefined,
    })) : [],
    cards: [...root.querySelectorAll('.gcard[data-gym]')].map((n) => ({
      key: n.getAttribute('data-gym'),
      button: n.tagName === 'BUTTON',
      confirm: n.hasAttribute('data-confirm'),
      armed: n.hasAttribute('data-armed'),
      primary: n.hasAttribute('data-primary'),
    })),
    draft: g.draft.gym === undefined ? '(なし)' : g.draft.gym,
    gym: v.gym ? v.gym.key : null,
    rank: v.gym ? v.gym.rank : null,
    back: root.querySelectorAll('[data-action="back"]').length,
    canBack: g.can({ type: 'back' }),
    opened: g.opened,
    autoNext: auto ? auto.getAttribute('data-auto-next') : null,
    pending: ui.timing.pending(),
    wait: ui.timing.wait('gymrank'),
    state: JSON.stringify(g.state()),
  };
});
const gymSel = (key) => `#app button[data-gym=${JSON.stringify(key)}]`;
const armedOf = (x) => x.cards.filter((c) => c.armed).map((c) => c.key);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// 決めたジムの行き先（序列のあるジムは gymrank の局面、ないジムは1期目）
const destOf = (choice) => (choice.ranked ? 'rankAnnounce' : 'term');

// title から主ボタンで gym まで（title → mode → create → created → weight → seniors → gym）
async function toGym(app, browser) {
  let s = await open(app, browser, `seed=${SEED}`);
  for (let i = 0; i < 6; i++) s = await press(browser, '#app [data-primary]');
  return s;
}

// カード key で決める（確認の要らないカードは1回、要るカードは2回）。1回目のあとの様子と、決めたあとの様子を返す
async function decide(browser, choice) {
  let armed = null;
  if (choice.confirm) {
    await press(browser, gymSel(choice.key));
    armed = await gymOf(browser);
  }
  await press(browser, gymSel(choice.key));
  return { armed, after: await gymOf(browser) };
}

test('flow gym', async ({ app, browser }) => {
  const net = await guard(browser);
  const issues = [];
  let s = await toGym(app, browser);
  issues.push(...issuesOf(s, net));
  expect([s.label, s.phase]).toEqual(['gym', 'gym']);

  // カードは view.choices と同じ組（3枚）。どれもボタンで、確認の要るものだけ data-confirm。主ボタンはちょうど1枚で
  // いちばん下にあり、確認の要らないカード。確認の要るカードはいちばん下にない
  let x = await gymOf(browser);
  const choices = x.choices;
  expect(choices.length).toBe(3);
  expect(sorted(x.cards.map((c) => c.key))).toEqual(sorted(choices.map((c) => c.key)));
  expect(x.cards.map((c) => [c.key, c.button, c.confirm, c.armed])).toEqual(
    x.cards.map((c) => [c.key, true, choices.find((h) => h.key === c.key).confirm, false]),
  );
  const last = x.cards[x.cards.length - 1];
  expect(x.cards.filter((c) => c.primary).map((c) => c.key)).toEqual([last.key]);
  expect(last.confirm).toBe(false);
  expect(choices.some((c) => c.confirm)).toBe(true); // SEED の候補には確認の要るカードがある（2回押しを本物の道で確かめる）

  // 「戻る」→ seniors。もう一度「先輩なしで進む」→ gym（エンジンは入り直すと候補を引き直す〔src/engine/engine.js の
  // onChooseSeniors〕ので、候補が同じとは限らない。3枚であることだけ見る）
  s = await press(browser, '#app .page-head [data-action="back"]');
  issues.push(...issuesOf(s, net));
  expect([s.label, s.phase]).toEqual(['seniors', 'seniors']);
  s = await press(browser, '#app [data-primary]');
  issues.push(...issuesOf(s, net));
  expect([s.label, s.phase]).toEqual(['gym', 'gym']);
  x = await gymOf(browser);
  expect([x.choices.length, x.cards.length]).toEqual([3, 3]);

  // どのカードも：確認の要らないカードは1回、要るカードは2回で決まる。1回目は確かめの見た目（そのカードだけ data-armed）に
  // なるだけで、局面も状態も変わらない。決めると、序列のあるジムは gymrank、ないジムは次の局面へ。決めたジムが選手のジムになり、
  // 「戻る」は出ない（エンジンも back を受けない）。カードごとに、新しいゲームで gym まで進め直す
  const results = [];
  for (const c of choices) {
    s = await toGym(app, browser);
    const before = await gymOf(browser);
    const { armed, after } = await decide(browser, c);
    if (armed) {
      expect([c.key, armed.label, armed.phase, armedOf(armed), armed.draft]).toEqual([c.key, 'gym', 'gym', [c.key], c.key]);
      expect(armed.state).toBe(before.state);
    }
    issues.push(...issuesOf(await look(browser), net));
    results.push([c.key, after.phase, after.label === after.phaseLabel, after.gym, after.back, after.canBack]);
  }
  expect(results).toEqual(choices.map((c) => [c.key, destOf(c), true, c.key, 0, false]));
  expect([...new Set(issues)]).toEqual([]);
});

test('flow gym confirm', async ({ app, browser }) => {
  const net = await guard(browser);
  const issues = [];

  // ?screen=gym：確認の要るカードを1回押してから、確認の要らないカードを押すと、押したほうのジムに決まる（確かめは残らない）
  let s = await open(app, browser, 'screen=gym');
  issues.push(...issuesOf(s, net));
  let x = await gymOf(browser);
  const confirms = x.choices.filter((c) => c.confirm);
  const frees = x.choices.filter((c) => !c.confirm);
  expect(confirms.length >= 1 && frees.length >= 1).toBe(true);
  for (const free of frees) {
    await open(app, browser, 'screen=gym');
    const before = await gymOf(browser);
    await press(browser, gymSel(confirms[0].key));
    x = await gymOf(browser);
    expect([x.phase, armedOf(x), x.draft]).toEqual(['gym', [confirms[0].key], confirms[0].key]);
    expect(x.state).toBe(before.state);
    await press(browser, gymSel(free.key));
    x = await gymOf(browser);
    issues.push(...issuesOf(await look(browser), net));
    expect([free.key, x.phase, x.label === x.phaseLabel, x.gym, x.draft]).toEqual([free.key, destOf(free), true, free.key, null]);
  }

  // ?screen=gym&preset=town-confirm：確認の要るカードが2枚。1枚目を1回押してから2枚目を押すと、確かめが2枚目へ移る
  // （まだ決まらない）。もう一度1枚目に戻しても移る。同じカードの2回目で決まる
  s = await open(app, browser, 'screen=gym&preset=town-confirm');
  issues.push(...issuesOf(s, net));
  x = await gymOf(browser);
  const start = x;
  const [a, b] = x.choices.filter((c) => c.confirm);
  expect(Boolean(a && b)).toBe(true);
  expect(armedOf(x)).toEqual([]);
  await press(browser, gymSel(a.key));
  x = await gymOf(browser);
  expect([x.phase, armedOf(x), x.draft]).toEqual(['gym', [a.key], a.key]);
  await press(browser, gymSel(b.key));
  x = await gymOf(browser);
  expect([x.phase, armedOf(x), x.draft]).toEqual(['gym', [b.key], b.key]);
  await press(browser, gymSel(a.key));
  x = await gymOf(browser);
  expect([x.phase, armedOf(x), x.draft]).toEqual(['gym', [a.key], a.key]);
  expect(x.state).toBe(start.state); // 確かめが移っても、状態は開いたときのまま
  issues.push(...issuesOf(await look(browser), net));
  await press(browser, gymSel(a.key));
  x = await gymOf(browser);
  issues.push(...issuesOf(await look(browser), net));
  expect([x.phase, x.label === x.phaseLabel, x.gym, x.draft]).toEqual([destOf(a), true, a.key, null]);

  // ?screen=gym&preset=confirm：開いたときに確認の要るカード1枚が確かめの見た目。もう1回押すとそのジムに決まる
  s = await open(app, browser, 'screen=gym&preset=confirm');
  issues.push(...issuesOf(s, net));
  x = await gymOf(browser);
  const armedKey = armedOf(x);
  expect(armedKey.length).toBe(1);
  expect(x.choices.find((c) => c.key === armedKey[0]).confirm).toBe(true);
  expect(x.draft).toBe(armedKey[0]);
  const armedChoice = x.choices.find((c) => c.key === armedKey[0]);
  await press(browser, gymSel(armedChoice.key));
  x = await gymOf(browser);
  issues.push(...issuesOf(await look(browser), net));
  expect([x.phase, x.label === x.phaseLabel, x.gym]).toEqual([destOf(armedChoice), true, armedChoice.key]);
  expect([...new Set(issues)]).toEqual([]);
});

// title から主ボタンで gymrank まで（SEED の選手は町ジムが主ボタンで、町ジムは序列がある）。着いた時刻も返す
async function toGymrank(app, browser) {
  await toGym(app, browser);
  const s = await press(browser, '#app [data-primary]');
  return { s, at: Date.now() };
}

// label の画面から離れるまで待つ（タップなしで進むのを待つ。look の sig と違い、待ち始める前に進んでいても取りこぼさない）
async function waitLeave(browser, label) {
  const until = Date.now() + CHANGE_TIMEOUT_MS;
  while (Date.now() < until) {
    const s = await look(browser);
    if (s.label !== label) return s;
    await sleep(50);
  }
  throw new Error(`「${label}」が ${CHANGE_TIMEOUT_MS / 1000} 秒のあいだ進まない`);
}

test('flow gymrank auto', async ({ app, browser }) => {
  const net = await guard(browser);
  const issues = [];

  // 遊んで着いたとき：タップなしで進む。待ち時間の半分ではまだ進まない（すぐには進まない）
  let { s, at } = await toGymrank(app, browser);
  issues.push(...issuesOf(s, net));
  expect([s.label, s.phase]).toEqual(['gymrank', 'rankAnnounce']);
  const wait = (await gymOf(browser)).wait;
  expect(Number.isFinite(wait) && wait > 0).toBe(true);
  await sleep(Math.max(0, at + wait / 2 - Date.now()));
  let x = await gymOf(browser);
  expect([x.label, x.phase, x.autoNext, x.pending, x.opened, x.back, x.canBack]).toEqual(['gymrank', 'rankAnnounce', String(wait), 1, false, 0, false]);
  s = await waitLeave(browser, 'gymrank');
  issues.push(...issuesOf(s, net));
  x = await gymOf(browser);
  expect([x.phase, s.label === x.phaseLabel, x.pending, x.canBack]).toEqual(['term', true, 0, false]);

  // 「次へ」を押すと待たずにすぐ進む。予約は取り消され、待ち時間を過ぎても2回目の next は渡らない（状態が変わらない）
  ({ s, at } = await toGymrank(app, browser));
  expect([s.label, s.phase]).toEqual(['gymrank', 'rankAnnounce']);
  s = await press(browser, '#app [data-primary]');
  const took = Date.now() - at;
  issues.push(...issuesOf(s, net));
  x = await gymOf(browser);
  expect([x.phase, s.label === x.phaseLabel, x.pending]).toEqual(['term', true, 0]);
  expect(took < wait).toBe(true);
  const pressed = x.state;
  await sleep(wait + 500);
  x = await gymOf(browser);
  expect([x.phase, x.pending, x.state === pressed]).toEqual(['term', 0, true]);
  expect([...new Set(issues)]).toEqual([]);
});

test('flow gymrank opened', async ({ app, browser }) => {
  const net = await guard(browser);
  const issues = [];
  // ?screen=gymrank で開いたときは進まない（K3）。見本ごとに、待ち時間を過ぎても同じ画面・同じ状態。「次へ」で次の局面へ
  for (const [query, rank] of [['screen=gymrank', 'ace'], ['screen=gymrank&preset=second', 'second'], ['screen=gymrank&preset=buried', 'buried']]) {
    let s = await open(app, browser, query);
    issues.push(...issuesOf(s, net));
    let x = await gymOf(browser);
    const opened = x.state;
    expect([query, x.label, x.phase, x.rank, x.autoNext, x.pending, x.opened, x.back, x.canBack])
      .toEqual([query, 'gymrank', 'rankAnnounce', rank, null, 0, true, 0, false]);
    await sleep(x.wait + 500);
    x = await gymOf(browser);
    expect([query, x.label, x.phase, x.state === opened]).toEqual([query, 'gymrank', 'rankAnnounce', true]);
    s = await press(browser, '#app [data-primary]');
    issues.push(...issuesOf(s, net));
    x = await gymOf(browser);
    expect([query, x.phase, s.label === x.phaseLabel]).toEqual([query, 'term', true]);
  }
  expect([...new Set(issues)]).toEqual([]);
});
