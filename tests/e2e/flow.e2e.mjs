// 流れのテスト（T-203 で作り、画面のタスクの検証の回ごとに伸ばす。持ち主：e2e）
// 本物のエンジンで、?seed=N の title から主ボタン（[data-primary]）だけを押し続け、通った画面名を記録して、
// 結果カード（result。T-215 から。それまではまだ画面のない局面の「準備中」#app[data-screen-unknown]）に着くまで進む。
// あとの回は ROUTE を伸ばす。T-218 で、シードを増やした通しの流れのテストと寄り道・戻る・同じシードの通しを through.e2e.mjs に足した
// （ここの flow primary seed N は、画面ごとの中身の確かめを持ったまま残す）。
// あわせて、各タスクの完了条件の【動き】を確かめる（T-203：はじめる → mode、mode で選ぶと次へ、mode の戻る → title、
// rejected で画面が変わらない、?seed=N が state.seed に入る。T-204：おまかせ、スタイルの選択、決定 → created、
// created の戻る → create（入力が残る）、空のまま決定、created の次へ → 次の局面、?name=long の名前が1行に収まる。
// T-205：weight でカードを押すと次の局面、weight の戻る → created、classchange の「変えない」は何も失わない、
// いまと違う階級を押すと変わる、王座の返上を伴うときだけ2回押し。T-206：先輩のカードを押すと選ばれ、もう一度で外れる、
// 選べるのは config.seniors.max 人まで、合計は view の値（試しにかけた先の seniorBonus）、主ボタンの言い方、押すと次の局面、
// 戻る → weight、次の局面から戻ると選びかけが残る、0人でも出す、一覧だけが中で動き主ボタンが下に見えたまま。
// T-207：確認の要らないジムは1回で決まり、要るジムは2回押しで構えが移る、序列のあるジムは gymrank・ないジムは次の局面へ、
// gym の戻る → seniors、1期目が始まったら「戻る」はない、gymrank はタップなしで次へ進み押せばすぐ進む、?screen= では進まない。
// T-208：「スピン」1回で止まったリールが出て、タップなしで次の期へ進み view.boxer.term が1つ進む、表示の途中で押しても二重に進まない、
// 動きを減らす設定で待ち時間が短い、?screen= の practice は進まない。T-209：「自分でやめる」は2回押しで結果カードへ進み、
// quit がないときと止まったリールのあいだは出ず、主ボタンだけを押し続けても押されない。T-210：「伸び×」を押すと伸びの内訳が開き、
// もう一度押すか「閉じる」で閉じ、画面は移らない、進行の止まったリールで開くと自動で進まず、開かなければ進む、
// 主ボタンだけを押し続けても内訳は開かない、足した見本は進まない、詰め方 data-fit は収まらないときだけで、大きさが変わると測り直す。
// T-211：「スピン」1回で、止まったリール → 試合 fight → 次の期の practice まで押さずに進む（1期＝1タップ）、fight の「次へ」で
// すぐ進み二重に進まない、王座に挑む試合は止まり「次へ」で進む、試合のない期は fight を出さない、?screen= の fight は進まない、
// 相手の欄に数字がない）。T-212：protest・promote・milestone の「次へ」で次の画面へ進み、?screen= では進まない、
// protest:fail の「もう一度受ける」（主ボタン）→ 次の期の practice（試合なし：再受験）、「あきらめる」（上の段）は2回押しで結果カードへ、
// 主ボタンだけを押し続けても「あきらめる」は押されない。T-213：ドクターストップは、試合のあと（fight）か試合のない期の止まったリールのあとに
// 怪我の知らせ injury（stop の形）を挟み、「次へ」で結果カードへ。重い怪我は injury（notice の形）で「次へ」→ 次の期の practice、
// 軽い怪我では injury を出さない、injury と transfer は自分では進まない、部位の言い方（決まった語 INJURY_WORDS と、まだあれば config.injury.labels・イベントの note）を出さない、
// transfer の「いまのジムに残る」（主ボタン）→ 次の画面でジムはそのまま、「移籍する」（上の段）は2回押しで移る、主ボタンだけでは「移籍する」を押さない。
// T-225：重い怪我の知らせの導入の文は怪我をした時（view.current.at・ドクターストップはイベントの at）で出し分け、ランキングの行は
// view.current.rankDelta が0でないときだけ（動いたあとの順位は出さない）。3回目のプロテスト不合格は、引退の知らせと「次へ」だけで、
// 「次へ」で結果カード（本物の起動でも、もう一度受けるを2回続けて3回目に落ちると着く）。protest・injury の主ボタンと「あきらめる」は、
// 1回押したら画面が替わるまで、もう一度押しても操作をかけない（rejected のときは止めを外す）。
// T-226：transfer の「いまのジムに残る」と「移籍する」（2回目）も、1回押したら画面が替わるまで操作をかけない（rejected のときは止めを外す）。
// 試合の相手の呼び方・アマのライセンスの言い方・結果の色は config から出る（fight:defense は「指名挑戦者」、fight:amateur は「プロテスト免除」）。
// 節目のまとめの時期の名前と並びは config.growthStages で、折れるなら区切りの所（「ランカー／以降」）だけ。
// T-214：王座を獲ったあとの選択 titlechoice の「防衛戦に出る」（主ボタン）→ 次の期の practice（次の期は防衛戦）、「返上して上の王座へ」は
// 2回押しで次の期の practice（次の期は上の王座戦）、「階級を変える」は1回押しで classchange（返上を伴う形。そこで「変えない」なら王座を持ったまま次の期へ）、「勇退する」は2回押しで結果カード（勇退。T-215 までは
// 「準備中」の result）。引退勧告 advice の「断って続ける」（主ボタン）→ 次の画面（断った回数が1つ増える。断ると離れる回は結果カード：ジムを離れた）、
// 「引退する」は2回押しで結果カード（引退勧告を受けた。王者への勧告では勇退）。どれも1回押したら画面が替わるまで操作をかけない
// （rejected のときは止めを外す）。中身（目安・相手の強さ・理由・断った回数・断ったときの練習）は view と config の値どおりで、
// 内部の点数の言葉（試合力・評価・ライン）を出さない。主ボタンだけを押し続けても上の段のボタンは押されない。
// T-215：勇退の2つの道（titlechoice の「勇退する」、王者への勧告 advice:champion の「引退する」）だけ、結果カードの前に勇退の画面 honor を挟み、
// その「次へ」で同じ状態のまま結果カードへ。勇退でない引退（勧告を受ける・離れる勧告を断る・ドクターストップ・3回目の不合格・あきらめる・
// 自分でやめる）は honor を挟まずに結果カード。勇退の画面と結果カードの中身は view.result のまま（その場で自己テストも回す）。
// 結果カードは中の箱だけが縦に動き、ボタン2つは下に見えたまま。「もう一度遊ぶ」→ 新しいゲームの mode、「タイトルへ」→ title。
// honor の「次へ」と結果カードの2つのボタンは、続けて2回押しても1回だけ進む。主ボタンだけの通しの流れは結果カードに着き、
// 「もう一度遊ぶ」で mode に戻る。
// T-216：選手名鑑 book（エンジンの外の画面）。通算の記録は Dopa.save.summary の値、最高位は Dopa.save.bestTitleLabel の値、カードは保存の記録の値どおり。
// 並べ替え4つ（評価・最高位・防衛回数・作成日）は押すと順が変わり、保存の記録の値の順に並ぶ（4通り）。「削除」は2回押しで、構えはほかの
// カードの「削除」で移り、並べ替えで外れ、構えたボタンをもう一度押すとその選手が消える（通算の記録も出し直す。localStorage には触らない）。
// title の「選手名鑑」→ book（M2 は0人）、「タイトルへ戻る」→ title（見本の目印・知らない画面の目印は外れる）。どちらも続けて2回押しても1回だけ移る。
// 一覧だけが中で縦に動き、主ボタンと通算の記録は下・上に見えたまま。
// T-217：遊び方 howto（エンジンの外の画面）。7つの見出しが企画書17節の順で全部あり、表の値（役・倍率・特殊能力・階級・ジム・怪我・保存の上限）は
// config のまま（期待値は e2e の側で config から書く）、傷病の言い方と内部の点数の言葉がない。title の「遊び方」→ howto、「戻る」→ title
// （開き方4通り。見本の目印・知らない画面の目印は外れる）。二重押しは1回だけ（名鑑と合わせても1回）。一覧だけが中で縦に動き、「戻る」は下に見えたまま。
// T-308：結果カードのランキングの推移の全部の札と王座戦・防衛戦の全部の行の頭に、期の呼び方が出ていて、view.result の termLabel と同じ、
// e2e が期の番号から書いた値（docs/api.md 7節 E28）とも同じ、はみ出さない（幅320でも）。圏外の言い方は config.career.ranking.unrankedLabel。
// 「準備中」の受け皿はもうない（listScreens() が「画面の名前」の表〔M2 の22個と M3 の sim。T-305〕の23個、どの局面にも画面がある）。
// 基準画像は撮らない（見た目は screens.e2e.mjs が見る。flow result layout・flow t214 armed fit・flow book layout・flow howto layout は証拠の画像を attempt の screenshots/ に撮る）
import { test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { PAGE, SHORT_SCREENS, SHORT_VIEWPORT, guard, waitReady } from './support.mjs';

// 主ボタンを押し続けて通るはずの画面（順に。同じ画面が続いたら1つに数える）。
// gym の主ボタンのジムに序列があれば（view.choices の aceChance が null でない）、gym のあとに gymrank を通る（T-207）。
// 1期目からは練習（practice。T-208）を通り、そのあとは practice と、試合（fight。T-211。試合のある期だけ）と、序列の発表のし直し（gymrank）と、
// T-212 の知らせ（プロテスト protest・昇格とランキング promote・節目のまとめ milestone）と、昇格のあとの階級の変更（classchange。主ボタンは「変えない」）と、
// T-213 の怪我の知らせ（injury）・移籍の話（transfer。主ボタンは「いまのジムに残る」）だけを通る。
// どのシードも高校の6期のあとプロテスト（protest）を通る。
// 着く「準備中」の局面（phase）はシードごとに違う（T-212 の回33 で4つの環境とも同じ着き先を確かめた：引退勧告 advice、
// 王座を獲ったあとの選択 titleChoice、移籍の話 transfer。T-213 の回35 で transfer に画面ができ、シード42 は「いまのジムに残る」で先へ進んで
// titleChoice に着く。T-214 で titlechoice・advice に画面ができ、主ボタン〔防衛戦に出る・断って続ける〕で先へ進むので、どのシードも
// 結果カード result に着く〔T-215 から本物の画面。それまでは「準備中」〕。引退の形 ending もシードごとに決まる：3回目の勧告を断ってジムを離れた gymLeft か、
// 年齢上限 ageLimit。T-214 の回43 で4つの環境とも同じ着き先を確かめた。勇退ではないので honor は通らない）
const ROUTE = {
  screens: ['title', 'mode', 'create', 'created', 'weight', 'seniors', 'gym'],
  ranked: 'gymrank',
  after: ['practice', 'fight', 'gymrank', 'protest', 'promote', 'milestone', 'classchange', 'injury', 'transfer', 'titlechoice', 'advice'],
};
// M6 の回18（T-603〜T-607 で育ち方・試合・相手が変わった）：シード1 は ageLimit → gymLeft、シード42 は doctorStop に着くようになり
// advice を通らない（この表の確かめ「advice を通る」が成り立たない）。42 の代わりに 55（主ボタンの道で年齢上限 ageLimit に着き、移籍の話
// transfer・titlechoice・advice を通るシードのうち、through.e2e.mjs の PRIMARY_SEEDS が使わないいちばん小さいもの。
// 探し方は search.mjs と、スクラッチパッドの道具〔primary.mjs の walk で、通った局面に transfer と advice があるシードを数えた〕）
const END = { 1: 'gymLeft', 2: 'gymLeft', 3: 'gymLeft', 55: 'ageLimit', 20261212: 'gymLeft' };
const SEEDS = [1, 2, 3, 55, 20261212];
const MAX_STEPS = 200; // 押す回数の上限（着かずに回り続けるのを止める）
const WAIT_MS = 5_000; // 押したあと、#app が描き変わるのを待つ上限

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

// #app の目印と、検査に使うものを読む
const look = (browser) => browser.evaluate(() => {
  const app = document.getElementById('app');
  const shown = (n) => {
    const s = getComputedStyle(n);
    const r = n.getBoundingClientRect();
    return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0;
  };
  const g = globalThis.Dopa && globalThis.Dopa.ui && globalThis.Dopa.ui.game;
  const cur = g && g.current();
  return {
    screen: app.getAttribute('data-screen'),
    unknown: app.getAttribute('data-screen-unknown'),
    primaries: Array.from(app.querySelectorAll('[data-primary]')).filter(shown).length,
    html: app.outerHTML,
    hscroll: document.documentElement.scrollWidth > innerWidth,
    vscroll: Math.max(0, Math.round(document.documentElement.scrollHeight - innerHeight)), // はみ出した px。M5 の回14（flow primary が SHORT_SCREENS の画面で見る）
    vdetail: (() => {
      const fi = app.querySelector('.fi[data-fight]');
      if (!fi) return '';
      return `${fi.getAttribute('data-fight')}・${fi.querySelectorAll('[data-round]').length}R・懸かるもの ${Array.from(fi.querySelectorAll('[data-stake]')).map((n) => n.getAttribute('data-stake')).join('+') || 'なし'}・省いた ${fi.getAttribute('data-omit') || 'なし'}・詰め ${fi.getAttribute('data-fit') || 'なし'}`;
    })(),
    state: cur ? { seed: cur.state.seed, phase: cur.state.phase, mode: cur.state.mode } : null,
    ending: cur ? cur.state.ending || null : null, // 引退の形（T-209 の「自分でやめる」で quit）
    // T-214：いまの王座（view.career.title）と、勧告を断った回数（state.career.refusals）。まだ選手がいなければ null
    title: cur && cur.view && cur.view.career ? cur.view.career.title || null : null,
    refusals: cur && cur.state && cur.state.career ? cur.state.career.refusals : null,
    term: cur && cur.view && cur.view.boxer ? cur.view.boxer.term : null,
    // その画面の data のイベントに試合（fightStarted）があるか（T-211。止まったリールのあと fight を挟むかどうか）
    fought: !!(cur && (cur.events || []).some((e) => e.type === 'fightStarted')),
    // fight の目印（T-211）：アマかプロか、自動で進むか、止まる（王座に挑む試合）か。fight 以外では null
    fight: (() => {
      const fi = app.getAttribute('data-screen') === 'fight' ? app.querySelector('.fi') : null;
      return fi ? { kind: fi.getAttribute('data-fight'), auto: fi.hasAttribute('data-auto'), stop: fi.hasAttribute('data-stop') } : null;
    })(),
    // 「あきらめる」（T-212。プロテストの不合格で聞かれているとき）：出ているか、構えているか、主ボタンになっていないか。なければ null
    giveUp: (() => {
      const q = app.querySelector('[data-action="give-up"]');
      return q ? { armed: q.hasAttribute('data-armed'), primary: q.hasAttribute('data-primary') } : null;
    })(),
    // 「移籍する」（T-213。移籍の話のとき）：出ているか、構えているか、主ボタンになっていないか。なければ null
    transfer: (() => {
      const q = app.querySelector('[data-action="transfer"]');
      return q ? { armed: q.hasAttribute('data-armed'), primary: q.hasAttribute('data-primary') } : null;
    })(),
    // 怪我の知らせ（T-213）：形（notice・stop）と、怪我の言い方の札。injury 以外では null
    injury: (() => {
      const nt = app.getAttribute('data-screen') === 'injury' ? app.querySelector('[data-injury-form]') : null;
      if (!nt) return null;
      const b = app.querySelector('[data-injury]');
      const l = app.querySelector('[data-injury-label]');
      return { form: nt.getAttribute('data-injury-form'), severity: b ? b.getAttribute('data-injury') : null, label: l ? l.textContent : null };
    })(),
    // 怪我の知らせの導入の文とランキングの行（T-225）：導入の文の目印（data-intro）と文字、怪我をした時（重い怪我は view.current.at、
    // ドクターストップはイベントの at）、ランキングの行の目印（data-rank-delta）と文字、view.current の rankDelta・rankAfter。injury 以外では null
    injuryText: (() => {
      if (app.getAttribute('data-screen') !== 'injury') return null;
      const intro = app.querySelector('[data-intro]');
      const rank = app.querySelector('[data-effect="ranking"]');
      const notice = !!(cur && cur.view.phase === 'injury');
      const stopEv = notice || !cur ? null : (cur.events || []).find((e) => e.type === 'injury' && e.effect === 'retire');
      const c = notice ? cur.view.current : null;
      return {
        form: notice ? 'notice' : 'stop',
        at: notice ? c.at : (stopEv ? stopEv.at : null),
        intro: intro ? intro.getAttribute('data-intro') : null,
        introText: intro ? intro.textContent : null,
        rankDelta: c ? c.rankDelta : null,
        rankAfter: c ? c.rankAfter : null,
        rankAttr: rank ? rank.getAttribute('data-rank-delta') : null,
        rankText: rank ? rank.textContent : null,
        text: app.textContent,
      };
    })(),
    // プロテストの形（T-225。data-protest-form：ask・last・pass・fail）。protest 以外では null
    protestForm: (() => {
      const w = app.getAttribute('data-screen') === 'protest' ? app.querySelector('[data-protest-form]') : null;
      return w ? w.getAttribute('data-protest-form') : null;
    })(),
    // その画面の data のイベントの怪我の重さ（T-213。軽い怪我では injury を出さない、の確かめに使う）
    hurt: cur ? (cur.events || []).filter((e) => e.type === 'injury').map((e) => e.severity) : [],
    // 「自分でやめる」（T-209）：出ているか、構えているか、主ボタンになっていないか。なければ null
    quit: (() => {
      const q = app.querySelector('[data-action="quit"]');
      return q ? { armed: q.hasAttribute('data-armed'), primary: q.hasAttribute('data-primary') } : null;
    })(),
    // practice の目印（T-208）：スピンの前（ready）か止まったリールを見せているところ（stopped）か、自動で進むか、止まったリールの数
    practice: (() => {
      const pr = app.getAttribute('data-screen') === 'practice' ? app.querySelector('.pr[data-step]') : null;
      if (!pr) return null;
      return {
        step: pr.getAttribute('data-step'),
        auto: pr.hasAttribute('data-auto'),
        tiers: app.querySelectorAll('[data-reels] [data-tier]').length,
        reels: globalThis.Dopa.config.abilityKeys.length,
      };
    })(),
    // 伸びの内訳（T-210）：「伸び×」のボタンがあるか、内訳が開いているか、「伸び×」が主ボタンになっていないか。practice 以外では null
    detail: (() => {
      if (app.getAttribute('data-screen') !== 'practice') return null;
      const b = app.querySelector('button[data-boost]');
      const d = app.querySelector('[data-detail]');
      return {
        button: !!b,
        open: !!app.querySelector('[data-step][data-detail-open]') || !!(b && b.getAttribute('aria-expanded') === 'true') || !!(d && !d.hidden),
        primary: !!(b && b.hasAttribute('data-primary')),
      };
    })(),
    // gym の主ボタンのジム（キーと、序列があるか）。ほかの画面では null
    gymPrimary: (() => {
      if (app.getAttribute('data-screen') !== 'gym' || !cur || !cur.view.choices) return null;
      const p = app.querySelector('[data-gym][data-primary]');
      const key = p && p.getAttribute('data-gym');
      const c = cur.view.choices.find((x) => x.key === key);
      return { key, ranked: !!c && c.aceChance !== null && c.aceChance !== undefined };
    })(),
    problems: window.__dopaProblems || ['記録がない（guard を呼んでいない）'],
  };
});

// gymrank の待ち時間の倍率（Dopa.ui.timing.setScale。src/ui/timing.js）。ページを開くたびに 1 に戻る
const setScale = (browser, k) => browser.evaluate((n) => globalThis.Dopa.ui.timing.setScale(n), k);

// 押したあと #app が描き変わるまで待つ（変わらなければ最後に読んだものを返す）
async function afterTap(browser, beforeHtml) {
  const until = Date.now() + WAIT_MS;
  let now = await look(browser);
  while (now.html === beforeHtml && Date.now() < until) {
    await pause(50);
    now = await look(browser);
  }
  return now;
}

// 開いて、title が出るまで待つ
async function openTitle(app, browser, query) {
  await app.open(`${PAGE}${query ? `?${query}` : ''}`);
  await waitReady(browser);
  const now = await look(browser);
  expect({ screen: now.screen, unknown: now.unknown }, '開いた直後').toEqual({ screen: 'title', unknown: null });
  return now;
}

// 押して描き変わるのを待つ。描き変わらなければ落とす
async function tap(browser, selector, what) {
  const before = (await look(browser)).html;
  await browser.locator(selector).tap();
  const now = await afterTap(browser, before);
  expect(now.html !== before, `${what}を押しても #app が変わらない`).toBe(true);
  return now;
}

// 主ボタンだけを押し続ける。通った画面名（押す前に出ていた画面）を順に記録し、結果カード（T-215 から）か「準備中」に着いたら止まる。
// gymrank と practice の止まったリールはタップなしでも進むが、ここでは「主ボタンを押せば進む」を確かめるため、
// 待ち時間を100倍にして自動では進ませない（自動で進むことは flow gymrank auto と flow practice auto が見る）。
// practice では、押す前と後の目印と view.boxer.term を記録する（spins。1期＝1タップの確かめに使う）。
// T-211：fight（試合）も待ち時間100倍で自動では進ませず、主ボタン「次へ」で進める。押す前と後を fights に記録する
// T-209：主ボタンだけを押すあいだ、「自分でやめる」（2回押し）は押されない（出ていた回数 quitSeen、構えた回数 quitArmed、
// 主ボタンになっていた回数 quitPrimary を数える。着いた所で ending が null のままであることは呼ぶ側が見る）
async function walk(app, browser, seed) {
  const now = await openTitle(app, browser, `seed=${seed}`);
  await setScale(browser, 100);
  return walkFrom(browser, now, MAX_STEPS);
}

// stopAt（T-213）：押す前の now を受け取り、真を返したらそこで止まる（押さない。end がその画面になる）
async function walkFrom(browser, start, maxSteps, stopAt) {
  let now = start;
  const steps = [];
  const marks = []; // T-213：押す前の画面ごとに { screen, step（practice の段）, hurt（その data のイベントの怪我の重さ）, injury }
  const transfers = { seen: 0, armed: 0, primary: 0 }; // T-213：「移籍する」が出ていた回数、構えた回数、主ボタンだった回数
  const trouble = [];
  const spins = [];
  const fights = [];
  const quits = { seen: 0, armed: 0, primary: 0 };
  const giveUps = { seen: 0, armed: 0, primary: 0 }; // T-212：「あきらめる」が出ていた回数、構えた回数、主ボタンだった回数
  const details = { button: 0, open: 0, primary: 0 }; // T-210：「伸び×」が押せた回数、内訳が開いていた回数、主ボタンだった回数
  // T-214：titlechoice・advice の上の段のボタン（返上して上へ・階級を変える・勇退する・引退する）が出ていた回数、構えた回数、主ボタンだった回数。
  // 中身の食い違い（read214 の bad）と、主ボタンが防衛・断る以外だった画面
  const uppers = { seen: 0, armed: 0, primary: 0 };
  const bad214 = [];
  let gym = null;
  // T-215：結果カード（result）に着いたら止まる（押さない。end が結果カード）。「準備中」（data-screen-unknown）に着いても止まる（呼ぶ側が落とす）
  while (now.unknown === null && now.screen !== 'result') {
    if (stopAt && stopAt(now)) break;
    if (steps.length >= maxSteps) {
      trouble.push(`${maxSteps}回押しても結果カードに着かない`);
      break;
    }
    if (now.quit) {
      quits.seen += 1;
      if (now.quit.armed) quits.armed += 1;
      if (now.quit.primary) quits.primary += 1;
    }
    if (now.transfer) {
      transfers.seen += 1;
      if (now.transfer.armed) transfers.armed += 1;
      if (now.transfer.primary) transfers.primary += 1;
    }
    if (now.giveUp) {
      giveUps.seen += 1;
      if (now.giveUp.armed) giveUps.armed += 1;
      if (now.giveUp.primary) giveUps.primary += 1;
    }
    if (now.detail) {
      if (now.detail.button) details.button += 1;
      if (now.detail.open) details.open += 1;
      if (now.detail.primary) details.primary += 1;
    }
    if (now.screen === null) {
      trouble.push('#app に data-screen も data-screen-unknown もない');
      break;
    }
    steps.push(now.screen);
    marks.push({ screen: now.screen, step: now.practice ? now.practice.step : null, hurt: now.hurt, injury: now.injury, term: now.term, injuryText: now.injuryText, protestForm: now.protestForm, title: now.title, refusals: now.refusals, ending: now.ending });
    if (now.screen === 'titlechoice' || now.screen === 'advice') {
      const k = await read214(browser);
      const m = marks[marks.length - 1];
      m.form = k.form;
      m.adviceRefusals = k.adviceRefusals;
      const at = `期 ${now.term} の ${now.screen}${k.form ? `（${k.form}）` : ''}`;
      bad214.push(...k.bad.map((x) => `${at}：${x}`));
      for (const b of k.subs) {
        uppers.seen += 1;
        if (b.armed) uppers.armed += 1;
        if (b.primary) uppers.primary += 1;
      }
      const want = now.screen === 'titlechoice' ? 'defend' : 'refuse';
      if (k.primary !== want) bad214.push(`${at}：主ボタンが ${k.primary}（${want} のはず）`);
    }
    if (now.gymPrimary) gym = now.gymPrimary;
    if (now.hscroll) trouble.push(`${now.screen}：横スクロールがある`);
    // M5 の回14：1画面に収める約束の画面（support.mjs の SHORT_SCREENS）は縦にもはみ出さない（幅320×568 の差し戻しの直しを通しで確かめる）
    if (now.vscroll > 0 && SHORT_SCREENS.includes(now.screen)) trouble.push(`${now.screen}（期 ${now.term}）：縦に ${now.vscroll}px はみ出している（${now.vdetail}）`);
    if (now.primaries !== 1) {
      trouble.push(`${now.screen}：見えている主ボタンが ${now.primaries}個`);
      break;
    }
    const before = now;
    now = await tap(browser, '#app [data-primary]', `${now.screen} の主ボタン`);
    if (before.practice) {
      spins.push({
        from: before.practice.step,
        term: before.term,
        to: now.practice ? now.practice.step : (now.screen || `unknown:${now.unknown}`),
        termAfter: now.term,
        fought: before.fought,
        auto: now.practice ? now.practice.auto : null,
        tiers: now.practice ? now.practice.tiers : null,
        reels: now.practice ? now.practice.reels : null,
      });
    }
    if (before.fight) {
      fights.push({ term: before.term, fought: before.fought, ...before.fight, to: now.screen || `unknown:${now.unknown}`, termAfter: now.term });
    }
  }
  const screens = steps.filter((s, i) => i === 0 || steps[i - 1] !== s);
  return { steps, screens, end: now, trouble, gym, spins, fights, quits, giveUps, details, marks, transfers, uppers, bad214 };
}

// T-213 の完了条件1・2：主ボタンで歩いた記録（marks）から、怪我の知らせの出方を確かめる。返すのは食い違いの一覧（空なら合っている）。
// 期ごとに、止まったリール（practice:stopped）の data のイベントの怪我の重さを見て、次の期の practice（スピンの前）までに通った画面を調べる：
// - ドクターストップ（severe）：その期の最後の画面（試合のある期は fight、ない期は止まったリール）のすぐあとが injury の stop の形で、
//   そのあとは結果カード result（end。T-215 から本物の画面）
// - 重い怪我（mid）：その期のうちに injury の notice の形を1回通る
// - 軽い怪我（light）だけか、怪我なし：injury を通らない
// どの injury も、札の重さ（data-injury）がその期のイベントの重さと同じ
function injuryRule(r) {
  const bad = [];
  const m = r.marks;
  for (let i = 0; i < m.length; i += 1) {
    if (!(m[i].screen === 'practice' && m[i].step === 'stopped')) continue;
    const sev = m[i].hurt;
    const seg = [];
    for (let j = i + 1; j < m.length && !(m[j].screen === 'practice' && m[j].step === 'ready'); j += 1) seg.push(m[j]);
    const where = `期 ${m[i].term}（怪我：${sev.join('・') || 'なし'}、そのあと：${seg.map((x) => x.screen + (x.injury ? `:${x.injury.form}` : '')).join(' → ') || '（なし）'}${seg.length === m.length - i - 1 ? ` → 着いた所 ${r.end.screen || `unknown:${r.end.unknown}`}` : ''}）`;
    const inj = seg.filter((x) => x.screen === 'injury');
    if (sev.includes('severe')) {
      const k = seg[0] && seg[0].screen === 'fight' ? 1 : 0;
      const ok = seg.length === k + 1 && seg[k].screen === 'injury' && seg[k].injury && seg[k].injury.form === 'stop' && seg[k].injury.severity === 'severe' && r.end.screen === 'result';
      if (!ok) bad.push(`${where}：ドクターストップのあと injury（stop）を挟んで結果カードへ進んでいない`);
    } else if (sev.includes('mid')) {
      if (!(inj.length === 1 && inj[0].injury && inj[0].injury.form === 'notice' && inj[0].injury.severity === 'mid')) bad.push(`${where}：重い怪我の期に injury（notice）を1回通っていない`);
    } else if (inj.length) {
      bad.push(`${where}：軽い怪我か怪我なしの期に injury を通った`);
    }
  }
  return bad;
}

// T-225 の完了条件1・2：怪我の知らせの導入の文とランキングの行が、エンジンの値どおりに出し分けられているか。返すのは食い違いの一覧。
// - 導入の文の目印（data-intro）が怪我をした時（重い怪我は view.current.at、ドクターストップはイベントの at）と同じで、文字は
//   試合のあと（fight）なら「試合のあと」を含み「練習中」を含まない、練習中（training）ならその逆
// - 重い怪我（notice）：ランキングの行は view.current.rankDelta が0でないときだけ。目印は rankDelta、文字は「Nつ下がる」（負のとき）か
//   「Nつ上がる」。動いたあとの順位（rankAfter の「N位」）は出さない。ドクターストップ（stop）にはランキングの行がない
function injuryTextOf(j) {
  const bad = [];
  if (!j) return ['怪我の知らせの目印が読めない'];
  if (j.at !== 'fight' && j.at !== 'training') bad.push(`怪我をした時が ${j.at}`);
  const want = j.at === 'fight' ? '試合のあと' : '練習中';
  const other = j.at === 'fight' ? '練習中' : '試合のあと';
  if (j.intro !== j.at || !j.introText || !j.introText.includes(want) || j.introText.includes(other)) bad.push(`導入の文が「${j.introText}」（目印 ${j.intro}、怪我をした時 ${j.at}）`);
  if (j.form === 'notice') {
    if (typeof j.rankDelta !== 'number') bad.push(`view.current.rankDelta が ${j.rankDelta}`);
    else if (j.rankDelta === 0) {
      if (j.rankAttr !== null || j.rankText !== null) bad.push(`rankDelta が0なのにランキングの行がある（${j.rankText}）`);
    } else {
      const text = `${Math.abs(j.rankDelta)}${j.rankDelta < 0 ? 'つ下がる' : 'つ上がる'}`;
      if (j.rankAttr !== String(j.rankDelta) || !(j.rankText || '').includes(text)) bad.push(`ランキングの行が「${j.rankText}」（目印 ${j.rankAttr}、rankDelta ${j.rankDelta} から「${text}」）`);
    }
    if (typeof j.rankAfter === 'number' && j.text.includes(`${j.rankAfter}位`)) bad.push(`動いたあとの順位（${j.rankAfter}位）が出ている`);
  } else if (j.rankAttr !== null) {
    bad.push('ドクターストップにランキングの行がある');
  }
  return bad;
}
// 主ボタンで歩いた記録（marks）の、通ったすべての injury について injuryTextOf を見る
function injuryTextRule(r) {
  return r.marks.filter((m) => m.screen === 'injury').flatMap((m) => injuryTextOf(m.injuryText).map((x) => `期 ${m.term} の injury（${m.injuryText && m.injuryText.form}）：${x}`));
}

for (const seed of SEEDS) {
  test(`flow primary seed ${seed}`, async ({ app, browser }) => {
    const net = await guard(browser);
    const r = await walk(app, browser, seed);
    expect.soft(r.trouble).toEqual([]);
    expect.soft(r.gym, 'gym を通っていない').not.toBe(null);
    const head = r.gym && r.gym.ranked ? [...ROUTE.screens, ROUTE.ranked] : ROUTE.screens;
    const where = `通った画面（押した順：${r.steps.join(' → ')}。gym の主ボタン：${r.gym && r.gym.key}）`;
    expect.soft(r.screens.slice(0, head.length + 1), where).toEqual([...head, 'practice']);
    const rest = r.screens.slice(head.length + 1);
    expect.soft(rest.filter((s) => !ROUTE.after.includes(s)), `${where}：1期目のあとに ${ROUTE.after.join('・')} 以外の画面`).toEqual([]);
    // T-212：どのシードも高校の6期のあとプロテストを通る（protest の前の期は6期以上）
    expect.soft(rest.includes('protest'), `${where}：protest を通っていない`).toBe(true);
    // T-208 の完了条件6【動き】：practice のスピン前（ready）で主ボタン（スピン）を押すと、止まったリール（stopped。7本に役の格）が出て
    // view.boxer.term が1つ進む。止まったリールで押すと、スピンをかけずに（term はそのまま）次の期の practice か止まる画面へ進む
    const bad = r.spins.filter((x) => (x.from === 'ready'
      ? !(x.to === 'stopped' && x.termAfter === x.term + 1 && x.auto === true && x.tiers === x.reels)
      : !(x.from === 'stopped' && x.to !== 'stopped' && x.termAfter === x.term)));
    expect.soft(bad, 'practice で押したときの移り方（ready → stopped で term が1つ進む／stopped → 次へで term はそのまま）').toEqual([]);
    const terms = r.spins.filter((x) => x.from === 'ready').length;
    expect.soft(terms >= 6 && r.spins.length === terms * 2, `practice で押した回数 ${r.spins.length}（スピン ${terms}回。高校の6期以上で、1期に「スピン」と止まったリールの2回）`).toBe(true);
    // T-211 の完了条件3・5：止まったリールのあと、その期に試合（fightStarted）があれば fight へ、なければ fight を出さない
    const stops = r.spins.filter((x) => x.from === 'stopped');
    expect.soft(stops.filter((x) => (x.to === 'fight') !== x.fought), '止まったリールのあと：試合のある期だけ fight へ（ない期は fight を出さない）').toEqual([]);
    // fight の主ボタン「次へ」で、term はそのまま、fight ではない画面（次の期の practice か止まる画面）へ進む。
    // 待ち時間100倍でも、王座に挑む試合以外は data-auto（自動で進むところ）、王座に挑む試合は data-stop
    expect.soft(r.fights.filter((x) => !(x.fought && x.to !== 'fight' && x.termAfter === x.term && x.auto !== x.stop)), 'fight で「次へ」を押したときの移り方').toEqual([]);
    expect.soft(r.fights.length, `fight を通った回数（止まったリールのあと試合のある期の数 ${stops.filter((x) => x.fought).length}）`).toBe(stops.filter((x) => x.fought).length);
    expect.soft(r.fights.filter((x) => x.kind === 'amateur').length >= 6, `アマの大会の fight が ${r.fights.filter((x) => x.kind === 'amateur').length}回（高校の6期で6回のはず）`).toBe(true);
    // T-215：どのシードも結果カード（result）に着く（勇退ではないので honor を挟まない）。主ボタンは「もう一度遊ぶ」の1つ
    expect.soft({ unknown: r.end.unknown, screen: r.end.screen, primaries: r.end.primaries }, '着いた所').toEqual({
      unknown: null, screen: 'result', primaries: 1,
    });
    expect.soft(r.steps.includes('honor'), `${where}：主ボタンだけで勇退の画面 honor を通った`).toBe(false);
    // T-215 の完了条件2・3・4：着いた結果カードの中身が view.result のまま（readResult と、その場で回した自己テスト）
    const res = await readResult(browser);
    expect.soft(res.bad, `${where}：結果カードの中身（view.result のまま）`).toEqual([]);
    expect.soft(res.ending, `${where}：結果カードの終わり方の目印`).toBe(END[seed]);
    const st = await selftestHere(browser);
    expect.soft({ screen: st.screen, failed: st.failed, own: st.own >= 4 }, `${where}：着いた結果カードで回した自己テスト`).toEqual({ screen: 'result', failed: [], own: true });
    // T-308 の完了条件3【動き】：主ボタンだけで遊び終えた結果カードの、ランキングの推移と王座戦・防衛戦の全部の行に期の呼び方（termRule）
    expect.soft(termRule(await readTermRows(browser), `seed ${seed} の結果カード`), `${where}：結果カードの期の呼び方（T-308）`).toEqual([]);
    expect.soft(r.end.state && r.end.state.phase, '着いた所の局面').toBe('result');
    expect.soft(r.end.state && r.end.state.seed, '?seed= が state.seed に入っている').toBe(seed);
    // T-214：着いた結果カードの引退の形（シードごと。3回目の勧告を断ってジムを離れた gymLeft か、年齢上限 ageLimit）
    expect.soft(r.end.ending, `${where}：着いた所の引退の形`).toBe(END[seed]);
    // T-209：主ボタンだけでは「自分でやめる」を押さない（高校のあいだは出ない。出ても構えず、主ボタンにならない。引退の形が quit にならない）
    expect.soft({ armed: r.quits.armed, primary: r.quits.primary, quit: r.end.ending === 'quit' }, '主ボタンだけを押したときの「自分でやめる」').toEqual({ armed: 0, primary: 0, quit: false });
    // T-214：titlechoice・advice の中身と、主ボタンだけで歩いたときの移り方（rule214）。上の段のボタンは構えず、主ボタンにならない
    expect.soft(r.bad214, `${where}：titlechoice・advice の中身（view・config の値どおり）`).toEqual([]);
    expect.soft(rule214(r), `${where}：titlechoice・advice のあとの移り方`).toEqual([]);
    expect.soft({ armed: r.uppers.armed, primary: r.uppers.primary }, `主ボタンだけを押したときの上の段のボタン（出ていた回数 ${r.uppers.seen}）`).toEqual({ armed: 0, primary: 0 });
    expect.soft(r.screens.includes('advice'), `${where}：advice を通っていない（確かめになっていない）`).toBe(true);
    // T-212：主ボタンだけでは「あきらめる」（プロテストの不合格のとき）を押さない（出ても構えず、主ボタンにならない）
    expect.soft({ armed: r.giveUps.armed, primary: r.giveUps.primary }, `主ボタンだけを押したときの「あきらめる」（出ていた回数 ${r.giveUps.seen}）`).toEqual({ armed: 0, primary: 0 });
    // T-210：主ボタンだけでは伸びの内訳を開かない（「伸び×」は押せるボタンとして何度も出るが、主ボタンにならず、開かない）
    expect.soft({ open: r.details.open, primary: r.details.primary }, '主ボタンだけを押したときの伸びの内訳').toEqual({ open: 0, primary: 0 });
    // T-213：主ボタンだけでは「移籍する」（2回押し）を押さない（移籍の話では「いまのジムに残る」が主ボタン）。怪我の知らせの出方は injuryRule
    expect.soft({ armed: r.transfers.armed, primary: r.transfers.primary }, `主ボタンだけを押したときの「移籍する」（出ていた回数 ${r.transfers.seen}）`).toEqual({ armed: 0, primary: 0 });
    expect.soft(injuryRule(r), `${where}：怪我の知らせの出方`).toEqual([]);
    expect.soft(injuryTextRule(r), `${where}：怪我の知らせの導入の文とランキングの行（T-225）`).toEqual([]);
    expect.soft(r.details.button >= terms, `「伸び×」が押せるボタンだった回数 ${r.details.button}（スピンの回数 ${terms} 以上のはず。確かめになっていない）`).toBe(true);
    expect.soft(r.end.hscroll, '結果カードで横スクロール').toBe(false);
    // T-203 の完了条件4・T-215 の完了条件5：結果カードの「タイトルへ」（上の段）は title へ（T-208 で 1期目が practice になったので、flow weight back から移した）。
    // タイトルからもう一度始めると、create の入力は空から（前のゲームの名前が残らない。T-204）
    if (seed === SEEDS[0]) {
      await tap(browser, '#app button[data-action="title"]:not([data-primary])', '結果カードの「タイトルへ」');
      const t = await look(browser);
      expect.soft({ screen: t.screen, unknown: t.unknown, game: t.state }, '結果カードの「タイトルへ」のあと').toEqual({ screen: 'title', unknown: null, game: null });
      await tap(browser, '#app [data-action="start"]', 'もう一度「はじめる」');
      await tap(browser, '#app button[data-mode="normal"]', 'もう一度「通常」');
      const cr = await readCreate(browser);
      expect.soft({ value: cr.value, pressed: cr.pressed }, '新しいゲームの create').toEqual({ value: '', pressed: cr.styles.slice(0, 1) });
    } else {
      // T-215 の完了条件5（通しの流れ）：主ボタンだけで着いた結果カードの「もう一度遊ぶ」（主ボタン）→ 新しいゲームの mode。
      // 前のゲームの選手と引退の形は残らない。そこから主ボタンを押し続けても、新しいゲームとして title の次の画面から進める
      await tap(browser, '#app [data-primary][data-action="again"]', '結果カードの「もう一度遊ぶ」');
      const a = await readGame(browser);
      expect.soft({ screen: a.screen, phase: a.phase, boxer: a.boxer, ending: a.ending, result: a.result }, `${where}：「もう一度遊ぶ」のあと`).toEqual({ screen: 'mode', phase: 'mode', boxer: null, ending: null, result: null });
      await tap(browser, '#app [data-primary]', '新しいゲームの mode の主ボタン');
      const c = await look(browser);
      expect.soft(c.screen, `${where}：新しいゲームの mode の次`).toBe('create');
    }
    const last = await look(browser);
    expect.soft([...r.end.problems, ...last.problems, ...net]).toEqual([]);
  });
}

// T-203 の完了条件2：?seed=N があればそれを使う。なければ起動のたびに作る
test('flow seed', async ({ app, browser }) => {
  const net = await guard(browser);
  // title の「はじめる」から作ったゲーム
  await openTitle(app, browser, 'seed=12345');
  let now = await tap(browser, '#app [data-action="start"]', '「はじめる」');
  expect.soft({ seed: now.state && now.state.seed, phase: now.state && now.state.phase }, '?seed=12345 から「はじめる」').toEqual({ seed: 12345, phase: 'mode' });
  // ?screen=mode で直接開いた既定の状態も ?seed= を使う
  await app.open(`${PAGE}?screen=mode&seed=777`);
  await waitReady(browser);
  now = await look(browser);
  expect.soft({ screen: now.screen, seed: now.state && now.state.seed }, '?screen=mode&seed=777').toEqual({ screen: 'mode', seed: 777 });
  // ?seed= がなければ、起動のたびに違うシードになる（32ビットの乱数。2回が同じになる見込みは約43億分の1）
  const seeds = [];
  for (let i = 0; i < 2; i++) {
    await openTitle(app, browser, '');
    now = await tap(browser, '#app [data-action="start"]', '「はじめる」');
    seeds.push(now.state && now.state.seed);
  }
  expect.soft(seeds.every((s) => Number.isInteger(s)), `?seed= なしのシード：${seeds.join('、')}`).toBe(true);
  expect.soft(seeds[0] !== seeds[1], `?seed= なしで2回起動して同じシード：${seeds.join('、')}`).toBe(true);
  expect.soft([...now.problems, ...net]).toEqual([]);
});

// T-203 の完了条件3【動き】：title の「はじめる」→ mode。mode の「戻る」→ title。もう一度「はじめる」で mode
test('flow mode back', async ({ app, browser }) => {
  const net = await guard(browser);
  await openTitle(app, browser, 'seed=5');
  let now = await tap(browser, '#app [data-action="start"]', '「はじめる」');
  expect.soft({ screen: now.screen, unknown: now.unknown, phase: now.state && now.state.phase }, '「はじめる」のあと').toEqual({ screen: 'mode', unknown: null, phase: 'mode' });
  now = await tap(browser, '#app button[data-action="back"]', 'mode の「戻る」');
  expect.soft({ screen: now.screen, unknown: now.unknown }, 'mode の「戻る」のあと').toEqual({ screen: 'title', unknown: null });
  now = await tap(browser, '#app [data-action="start"]', '戻ったあとの「はじめる」');
  expect.soft({ screen: now.screen, unknown: now.unknown, seed: now.state && now.state.seed }, '戻ったあとの「はじめる」のあと').toEqual({ screen: 'mode', unknown: null, seed: 5 });
  // ?screen=mode で直接開いた画面の「戻る」も title へ
  await app.open(`${PAGE}?screen=mode`);
  await waitReady(browser);
  now = await tap(browser, '#app button[data-action="back"]', '?screen=mode の「戻る」');
  expect.soft({ screen: now.screen, unknown: now.unknown }, '?screen=mode の「戻る」のあと').toEqual({ screen: 'title', unknown: null });
  expect.soft([...now.problems, ...net]).toEqual([]);
});

// T-203 の完了条件3【動き】：mode で選ぶと次の局面（create）へ進む。どのモードでも、選んだモードが state に入る。
// create の「戻る」→ mode（T-204 で create の画面ができたので、T-203 の「準備中」の受け皿の確かめは flow create decide back へ移した）
// M6（D-142 (1)・D-144 (8)。T-603・T-612）：選べるモードは通常と接待の2つ。キーは normal・veryEasy のまま、veryEasy を「接待」と呼ぶ。
// 前の接待（easy）は config.legacyModes へ移り、モード選択には出ない（カードは2枚で、easy のカードも「超接待」「旧接待」の字もない）
const MODES = [
  { key: 'normal', label: '通常' },
  { key: 'veryEasy', label: '接待' },
];
for (const m of MODES) {
  test(`flow mode choose ${m.key}`, async ({ app, browser, screen }) => {
    const net = await guard(browser);
    await openTitle(app, browser, 'seed=9');
    await tap(browser, '#app [data-action="start"]', '「はじめる」');
    const cards = await browser.evaluate(() => {
      const app = document.getElementById('app');
      return {
        keys: Array.from(app.querySelectorAll('button[data-mode]')).map((b) => b.getAttribute('data-mode')).sort(), // 並びは画面が決める（見ない）
        config: globalThis.Dopa.config.modes.map((x) => `${x.key}:${x.label}`),
        legacy: app.textContent.includes('超接待') || app.textContent.includes('旧接待'),
      };
    });
    expect.soft(cards, 'mode のカード（M6：通常と接待の2つ）').toEqual({ keys: MODES.map((x) => x.key).sort(), config: MODES.map((x) => `${x.key}:${x.label}`), legacy: false });
    const before = (await look(browser)).html;
    await screen.getByRole('button', new RegExp(`^${m.label}`)).tap();
    let now = await afterTap(browser, before);
    expect.soft({ unknown: now.unknown, screen: now.screen, state: now.state }, `「${m.label}」を選んだあと`).toEqual({
      unknown: null, screen: 'create', state: { seed: 9, phase: 'create', mode: m.key },
    });
    now = await tap(browser, '#app button[data-action="back"]', 'create の「戻る」');
    expect.soft({ screen: now.screen, unknown: now.unknown, phase: now.state && now.state.phase }, 'create の「戻る」のあと').toEqual({ screen: 'mode', unknown: null, phase: 'mode' });
    now = await tap(browser, `#app button[data-mode="${m.key}"]`, `もう一度「${m.label}」`);
    expect.soft({ screen: now.screen, mode: now.state && now.state.mode }, `もう一度「${m.label}」を選んだあと`).toEqual({ screen: 'create', mode: m.key });
    expect.soft([...now.problems, ...net]).toEqual([]);
  });
}

// ---- T-204 選手作成（入力・抽選の結果）----

// create の入力欄・スタイル・エンジンの状態を読む
const readCreate = (browser) => browser.evaluate(() => {
  const app = document.getElementById('app');
  const input = app.querySelector('input.create-name-input');
  const styles = Array.from(app.querySelectorAll('[data-style]'));
  const g = globalThis.Dopa.ui.game;
  const cur = g.current();
  return {
    screen: app.getAttribute('data-screen'),
    value: input ? input.value : null,
    styles: styles.map((b) => b.getAttribute('data-style')),
    pressed: styles.filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.getAttribute('data-style')),
    max: globalThis.Dopa.config.create.nameMaxLength,
    // エンジンが作る名前（docs/api.md 3節 suggestName）。「おまかせ」の名前がここから来ていることを確かめる
    suggested: cur ? [0, 1, 2].map((n) => globalThis.Dopa.engine.suggestName(cur.state, n)) : [],
  };
});

// created の名前と、エンジンの状態の選手を読む
const readCreated = (browser) => browser.evaluate(() => {
  const app = document.getElementById('app');
  const name = app.querySelector('[data-name]');
  const cur = globalThis.Dopa.ui.game.current();
  return {
    screen: app.getAttribute('data-screen'),
    unknown: app.getAttribute('data-screen-unknown'),
    name: name ? name.textContent : null,
    boxer: cur && cur.state.boxer ? { name: cur.state.boxer.name, style: cur.state.boxer.style } : null,
    growthType: cur && cur.view.boxer ? cur.view.boxer.growthType : undefined,
  };
});

const chars = (s) => Array.from(s || '').length;

// title → mode（通常）→ create まで進める
async function toCreate(app, browser, seed) {
  await openTitle(app, browser, `seed=${seed}`);
  await tap(browser, '#app [data-action="start"]', '「はじめる」');
  const now = await tap(browser, '#app button[data-mode="normal"]', '「通常」');
  expect({ screen: now.screen, phase: now.state && now.state.phase }, 'mode で「通常」を選んだあと').toEqual({ screen: 'create', phase: 'create' });
  return now;
}

// 完了条件4【動き】：「おまかせ」を押すと入力欄にエンジンの作った名前が入り、押すたびに別の名前になる。
// 完了条件3：入力の前は名前が空で、スタイルは最初から1つ選ばれている
test('flow create suggest', async ({ app, browser }) => {
  const net = await guard(browser);
  await toCreate(app, browser, 11);
  let c = await readCreate(browser);
  expect.soft(c.value, '入力の前の名前').toBe('');
  expect.soft(c.styles.length, 'スタイルの数').toBe(3);
  expect.soft(c.pressed, '最初から選ばれているスタイル（先頭の1つ）').toEqual(c.styles.slice(0, 1));
  const got = [];
  for (let i = 0; i < 3; i++) {
    await browser.locator('#app [data-action="suggest"]').tap();
    c = await readCreate(browser);
    got.push(c.value);
  }
  expect.soft(got, '「おまかせ」を3回押した名前（エンジンの suggestName の 0・1・2 番目）').toEqual(c.suggested.map((n) => Array.from(n).slice(0, c.max).join('')));
  expect.soft(got.every((v) => chars(v) > 0 && chars(v) <= c.max), `「おまかせ」の名前が空か ${c.max} 文字を超える：${got.join('、')}`).toBe(true);
  expect.soft(got[0] !== got[1] && got[1] !== got[2], `押すたびに別の名前にならない：${got.join('、')}`).toBe(true);
  expect.soft(c.pressed, '「おまかせ」でスタイルは変わらない').toEqual(c.styles.slice(0, 1));
  const now = await look(browser);
  expect.soft([...now.problems, ...net]).toEqual([]);
});

// 完了条件3：スタイルを押すと、その1つだけが選ばれた形になる（aria-pressed が移る）
test('flow create style', async ({ app, browser }) => {
  const net = await guard(browser);
  await toCreate(app, browser, 12);
  const { styles } = await readCreate(browser);
  for (const key of [...styles.slice(1), styles[0]]) {
    await browser.locator(`#app [data-style="${key}"]`).tap();
    const c = await readCreate(browser);
    expect.soft(c.pressed, `「${key}」を押したあと選ばれているスタイル`).toEqual([key]);
  }
  const now = await look(browser);
  expect.soft([...now.problems, ...net]).toEqual([]);
});

// 完了条件5【動き】：「決定」→ created（入れた名前と選んだスタイルの選手）。created の「戻る」→ create で、
// 入れていた名前と選んでいたスタイルが残っている。もう一度「決定」→ created。「次へ」→ 次の局面（T-205 から階級選択 weight）。
// 完了条件3：名前は nameMaxLength 文字まで（長く入れても切られる）。完了条件6：成長型は出さない（view.boxer.growthType が null）。
// T-203 の完了条件4（「準備中」の受け皿の「戻る」「タイトルへ」）は、T-205 で受け皿が先へ進んだので flow weight back へ移した
test('flow create decide back', async ({ app, browser }) => {
  const net = await guard(browser);
  await toCreate(app, browser, 13);
  const { styles, max } = await readCreate(browser);
  const style = styles[2];
  const typed = '拳野ドパ太郎丸改造人'; // 架空の名前。上限より長く入れる
  const name = Array.from(typed).slice(0, max).join('');
  await browser.locator('#app input.create-name-input').fill(typed);
  await browser.locator(`#app [data-style="${style}"]`).tap();
  let c = await readCreate(browser);
  expect.soft(c.value, `入力欄の名前（${max} 文字まで）`).toBe(name);
  let now = await tap(browser, '#app [data-action="decide"][data-primary]', '「決定」');
  let d = await readCreated(browser);
  expect.soft({ screen: d.screen, name: d.name, boxer: d.boxer, growthType: d.growthType }, '「決定」のあと').toEqual({
    screen: 'created', name, boxer: { name, style }, growthType: null,
  });
  now = await tap(browser, '#app button[data-action="back"]', 'created の「戻る」');
  c = await readCreate(browser);
  expect.soft({ screen: c.screen, value: c.value, pressed: c.pressed }, 'created の「戻る」のあと').toEqual({ screen: 'create', value: name, pressed: [style] });
  now = await tap(browser, '#app [data-action="decide"][data-primary]', '戻ったあとの「決定」');
  d = await readCreated(browser);
  expect.soft({ screen: d.screen, name: d.name, boxer: d.boxer }, '戻ったあとの「決定」のあと').toEqual({ screen: 'created', name, boxer: { name, style } });
  now = await tap(browser, '#app [data-action="next"][data-primary]', 'created の「次へ」');
  expect.soft({ unknown: now.unknown, screen: now.screen, phase: now.state && now.state.phase }, 'created の「次へ」のあと').toEqual({ unknown: null, screen: 'weight', phase: 'weightClass' });
  now = await look(browser);
  expect.soft([...now.problems, ...net]).toEqual([]);
});

// 完了条件4【動き】：名前が空のまま「決定」してもよい（エンジンが名前を付け、created に出る）
test('flow create empty', async ({ app, browser }) => {
  const net = await guard(browser);
  await toCreate(app, browser, 14);
  const c = await readCreate(browser);
  expect.soft(c.value, '入力の前の名前').toBe('');
  await tap(browser, '#app [data-action="decide"][data-primary]', '空のまま「決定」');
  const d = await readCreated(browser);
  expect.soft(d.screen, '空のまま「決定」のあと').toBe('created');
  expect.soft(chars(d.name) > 0 && chars(d.name) <= c.max, `created の名前「${d.name}」が空か ${c.max} 文字を超える`).toBe(true);
  expect.soft(d.name, 'created の名前とエンジンの選手の名前').toBe(d.boxer && d.boxer.name);
  expect.soft(d.boxer && d.boxer.style, '既定のスタイルで作られる').toBe(c.styles[0]);
  const now = await look(browser);
  expect.soft([...now.problems, ...net]).toEqual([]);
});

// 完了条件2：?name=long で見本の選手の名前が8文字になる。created では名前が1行に収まり、はみ出さず、天才型の印と重ならない。
// create:filled では、8文字の名前が全部入力欄に見える（入力欄の中で切れていない）
const LONG_NAME = [
  { path: 'screen=created&name=long', genius: false },
  { path: 'screen=created&preset=genius&name=long', genius: true },
  { path: 'screen=created&preset=perks', genius: false },
];
for (const t of LONG_NAME) {
  test(`flow long name ${t.path}`, async ({ app, browser }) => {
    const net = await guard(browser);
    await app.open(`${PAGE}?${t.path}`);
    await waitReady(browser);
    const r = await browser.evaluate(() => {
      const app = document.getElementById('app');
      const name = app.querySelector('[data-name]');
      const box = app.querySelector('.created-profile');
      const badge = app.querySelector('[data-genius]');
      const n = name.getBoundingClientRect();
      const b = box.getBoundingClientRect();
      const cs = getComputedStyle(box);
      const g = badge ? badge.getBoundingClientRect() : null;
      const lh = parseFloat(getComputedStyle(name).lineHeight);
      // 対照：名前を3倍の長さにすると、この測り方で「はみ出し」と出ること（測り方が効いているか）。測ったあと元に戻す
      const text = name.textContent;
      name.textContent = text + text + text;
      const m = name.getBoundingClientRect();
      const control = name.scrollWidth > name.clientWidth + 0.5 || m.right > b.right - parseFloat(cs.borderRightWidth) + 0.5 || (g && m.right > g.left + 0.5);
      name.textContent = text;
      return {
        control,
        screen: app.getAttribute('data-screen'),
        text: name.textContent,
        max: globalThis.Dopa.config.create.nameMaxLength,
        lines: Math.round(n.height / lh),
        clipped: name.scrollWidth > name.clientWidth + 0.5,
        insideBox: n.left >= b.left + parseFloat(cs.borderLeftWidth) - 0.5 && n.right <= b.right - parseFloat(cs.borderRightWidth) + 0.5,
        badge: g ? { overlap: n.right > g.left + 0.5, oneRow: Math.abs((g.top + g.bottom) / 2 - (n.top + n.bottom) / 2) < n.height / 2, inside: g.right <= b.right + 0.5 } : null,
        hscroll: document.documentElement.scrollWidth > innerWidth,
      };
    });
    expect.soft(r.screen).toBe('created');
    expect.soft(r.control, '対照：3倍の長さの名前がはみ出しと出ない（測り方が効いていない）').toBe(true);
    expect.soft(chars(r.text), `名前「${r.text}」の文字数`).toBe(r.max);
    expect.soft({ lines: r.lines, clipped: r.clipped, insideBox: r.insideBox, hscroll: r.hscroll }, `名前「${r.text}」の収まり`).toEqual({ lines: 1, clipped: false, insideBox: true, hscroll: false });
    expect.soft(r.badge, '天才型の印').toEqual(t.genius ? { overlap: false, oneRow: true, inside: true } : null);
    const now = await look(browser);
    expect.soft([...now.problems, ...net]).toEqual([]);
  });
}

test('flow long name create filled', async ({ app, browser }) => {
  const net = await guard(browser);
  await app.open(`${PAGE}?screen=create&preset=filled`);
  await waitReady(browser);
  const r = await browser.evaluate(() => {
    const input = document.querySelector('#app input.create-name-input');
    const pressed = Array.from(document.querySelectorAll('#app [data-style]')).filter((b) => b.getAttribute('aria-pressed') === 'true');
    const first = document.querySelector('#app [data-style]');
    return {
      value: input.value,
      max: globalThis.Dopa.config.create.nameMaxLength,
      // 入力欄の中で文字が切れていない（中身の幅が見える幅に収まる）
      fits: input.scrollWidth <= input.clientWidth,
      // 対照：3倍の長さの値では「収まらない」と出ること（測り方が効いているか）。測ったあと元に戻す
      control: (() => {
        const v = input.value;
        input.value = v + v + v;
        const over = input.scrollWidth > input.clientWidth;
        input.value = v;
        return over;
      })(),
      pressed: pressed.map((b) => b.getAttribute('data-style')),
      first: first && first.getAttribute('data-style'),
    };
  });
  expect.soft(chars(r.value), `入力欄の名前「${r.value}」の文字数`).toBe(r.max);
  expect.soft(r.control, '対照：3倍の長さの値が「収まらない」と出ない（測り方が効いていない）').toBe(true);
  expect.soft(r.fits, `入力欄に名前「${r.value}」が全部見えない`).toBe(true);
  expect.soft(r.pressed.length === 1 && r.pressed[0] !== r.first, `選ばれているスタイル（${r.pressed.join('、')}）が1つで、既定（${r.first}）でない`).toBe(true);
  const now = await look(browser);
  expect.soft([...now.problems, ...net]).toEqual([]);
});

// T-203 の完了条件1：rejected が返ったら画面を変えず、例外も console.error も出さない
test('flow rejected', async ({ app, browser }) => {
  const net = await guard(browser);
  await openTitle(app, browser, 'seed=3');
  await tap(browser, '#app [data-action="start"]', '「はじめる」');
  const before = await look(browser);
  const res = await browser.evaluate(() => {
    const g = globalThis.Dopa.ui.game;
    const r = g.act(g.current(), { type: 'spin' });
    return { ok: r.ok, reason: r.reason === undefined ? null : r.reason };
  });
  await pause(300);
  const now = await look(browser);
  expect.soft(res.ok, 'mode で spin をかけた結果').toBe(false);
  expect.soft(typeof res.reason, 'rejected の理由').toBe('string');
  expect.soft(now.html === before.html, 'rejected のあと #app が変わった').toBe(true);
  expect.soft({ screen: now.screen, state: now.state }).toEqual({ screen: 'mode', state: before.state });
  expect.soft([...now.problems, ...net]).toEqual([]);
});

// ---- T-205 階級選択・階級の変更 ----

// 階級のカードとエンジンの状態を読む
const readClass = (browser) => browser.evaluate(() => {
  const app = document.getElementById('app');
  const cur = globalThis.Dopa.ui.game.current();
  const v = cur && cur.view;
  const st = cur && cur.state;
  const reason = app.querySelector('[data-reason]');
  return {
    screen: app.getAttribute('data-screen'),
    unknown: app.getAttribute('data-screen-unknown'),
    phase: st ? st.phase : null,
    at: v && v.current ? v.current.at || null : null,
    weightClass: v && v.boxer ? v.boxer.weightClass : null,
    classChanges: v && v.career ? v.career.classChanges : null,
    title: v && v.career ? v.career.title : null,
    name: v && v.boxer ? v.boxer.name : null,
    abilities: st && st.abilities ? JSON.stringify(st.abilities) : null,
    choices: v && v.choices ? v.choices.map((c) => ({ key: c.key, label: c.label, fit: !!c.fit })) : [],
    cards: Array.from(app.querySelectorAll('[data-weight]')).map((n) => ({
      key: n.getAttribute('data-weight'),
      tag: n.tagName.toLowerCase(),
      primary: n.hasAttribute('data-primary'),
      current: n.hasAttribute('data-current'),
      confirm: n.hasAttribute('data-confirm'),
      armed: n.hasAttribute('data-armed'),
    })),
    reason: reason ? reason.textContent.replace(/\s+/g, ' ').trim() : null,
    html: app.outerHTML,
  };
});

// ?screen=… を開いて準備を待つ
async function openScreen(app, browser, query) {
  await app.open(`${PAGE}?${query}`);
  await waitReady(browser);
  return readClass(browser);
}

// T-205 の完了条件3【動き】：created の「次へ」→ weight。weight の「戻る」→ created（選手はそのまま）。
// weight でカードを押すと次の局面（先輩選択 seniors。T-206 で画面ができた）へ進み、押した階級が選手に入る。
// 完了条件1・2：カードは view.choices の順、主ボタンは適性階級のうち軽いほう（view.choices の順で最初の適性）。
// T-206 の完了条件4・5【動き】：本物のゲーム（保存0人）でも seniors を出す（飛ばさない）。seniors の「戻る」→ weight。
// T-207 の完了条件1・5【動き】：seniors の主ボタン → gym。gym の「戻る」→ seniors。gym の主ボタン（本物のゲームで、町ジムに確認が
// 要る候補。確認の要らないジムがいちばん下で主ボタン）→ 次の局面（1期目 term。T-208 から練習 practice）。1期目が始まったら「戻る」は出ない。
// 序列のあるジムを主ボタンで決めて gymrank の「次へ」で進む形は flow primary が見る。
// T-203 の完了条件4（「準備中」の受け皿の「タイトルへ」と、新しいゲームの create が空から）は、T-208 で受け皿が先へ進んだので flow primary へ移した
test('flow weight back', async ({ app, browser }) => {
  const net = await guard(browser);
  await toCreate(app, browser, 13);
  await tap(browser, '#app [data-action="decide"][data-primary]', '「決定」');
  const made = await readCreated(browser);
  await tap(browser, '#app [data-action="next"][data-primary]', 'created の「次へ」');
  let w = await readClass(browser);
  expect.soft({ screen: w.screen, phase: w.phase }, 'created の「次へ」のあと').toEqual({ screen: 'weight', phase: 'weightClass' });
  expect.soft(w.cards.map((c) => c.key), 'カードの順（view.choices の順）').toEqual(w.choices.map((c) => c.key));
  const firstFit = (w.choices.find((c) => c.fit) || {}).key;
  expect.soft(w.cards.filter((c) => c.primary).map((c) => c.key), '主ボタンのカード（適性のうち軽いほう）').toEqual([firstFit]);
  expect.soft(w.cards.every((c) => c.tag === 'button'), 'カードが全部ボタン').toBe(true);

  await tap(browser, '#app button[data-action="back"]', 'weight の「戻る」');
  const d = await readCreated(browser);
  expect.soft({ screen: d.screen, name: d.name, boxer: d.boxer }, 'weight の「戻る」のあと').toEqual({ screen: 'created', name: made.name, boxer: made.boxer });
  await tap(browser, '#app [data-action="next"][data-primary]', 'もう一度「次へ」');
  w = await readClass(browser);
  expect.soft(w.screen, '戻ったあとの「次へ」のあと').toBe('weight');

  await tap(browser, '#app [data-weight][data-primary]', 'weight の主ボタンのカード');
  let c = await readClass(browser);
  expect.soft({ unknown: c.unknown, screen: c.screen, phase: c.phase, weightClass: c.weightClass }, '主ボタンのカードを押したあと').toEqual({
    unknown: null, screen: 'seniors', phase: 'seniors', weightClass: firstFit,
  });
  let s = await readSeniors(browser);
  expect.soft({ cards: s.cards.length, empty: s.empty, primary: s.primary }, '本物のゲームの seniors（保存0人）').toEqual({ cards: 0, empty: true, primary: '先輩なしで進む' });
  await tap(browser, '#app button[data-action="back"]', 'seniors の「戻る」');
  c = await readClass(browser);
  expect.soft({ screen: c.screen, unknown: c.unknown, phase: c.phase }, 'seniors の「戻る」のあと').toEqual({ screen: 'weight', unknown: null, phase: 'weightClass' });
  await tap(browser, '#app [data-weight][data-primary]', 'もう一度主ボタンのカード');
  await tap(browser, '#app [data-primary][data-action="chooseSeniors"]', '「先輩なしで進む」');
  c = await readClass(browser);
  expect.soft({ unknown: c.unknown, screen: c.screen, phase: c.phase }, '「先輩なしで進む」のあと').toEqual({ unknown: null, screen: 'gym', phase: 'gym' });
  await tap(browser, '#app button[data-action="back"]', 'gym の「戻る」');
  c = await readClass(browser);
  expect.soft({ screen: c.screen, unknown: c.unknown, phase: c.phase }, 'gym の「戻る」のあと').toEqual({ screen: 'seniors', unknown: null, phase: 'seniors' });
  await tap(browser, '#app [data-primary][data-action="chooseSeniors"]', 'もう一度「先輩なしで進む」');
  await setScale(browser, 100); // gymrank を自動で進ませない（「次へ」で進むことを見る）
  // 主ボタンのジム（完了条件1）：町ジムに確認が要らなければ町ジム、要れば確認の要らない最初のジム。いちばん下に置く。
  // gym の候補は、一度引いたら戻っても引き直さない（E13。D-060。T-220 から）。戻ったあとも、上で見た gym と同じ候補（flow gym same candidates が見る）
  let g = await readGym(browser);
  const town = g.choices.find((x) => x.key === 'town');
  const want = town && !town.needsConfirm ? 'town' : (g.choices.find((x) => !x.needsConfirm) || {}).key;
  expect.soft({ screen: g.screen, primary: g.primary, last: (g.cards[g.cards.length - 1] || {}).key }, 'もう一度「先輩なしで進む」のあとの gym の主ボタン').toEqual({ screen: 'gym', primary: want, last: want });
  await tap(browser, '#app [data-gym][data-primary]', `gym の主ボタン（${g.primary}）`);
  if (g.ranked.includes(g.primary)) {
    g = await readGym(browser);
    expect.soft({ screen: g.screen, phase: g.phase, gym: g.gym, back: g.back }, 'gym の主ボタンのあと').toEqual({ screen: 'gymrank', phase: 'rankAnnounce', gym: want, back: false });
    await tap(browser, '#app [data-primary][data-action="next"]', 'gymrank の「次へ」');
  }
  g = await readGym(browser);
  expect.soft({ unknown: g.unknown, screen: g.screen, phase: g.phase, gym: g.gym, term: g.term, back: g.back, backAction: g.backAction }, '主ボタンで決めたあと（1期目の practice。「戻る」は出ない）').toEqual({
    unknown: null, screen: 'practice', phase: 'term', gym: want, term: 0, back: false, backAction: false,
  });
  const now = await look(browser);
  expect.soft([...now.problems, ...net]).toEqual([]);
});

// T-205 の完了条件3【動き】：weight のどのカードを押しても次の局面へ進み、押した階級が選手に入る。
// 見本の表：weight は適性2つでカード4枚、weight:single は適性1つ（ミドル級）でカード2枚
const WEIGHT_PRESETS = [
  { query: 'screen=weight', cards: 4, fits: 2 },
  { query: 'screen=weight&preset=single', cards: 2, fits: 1, fit: 'middle' },
];
for (const t of WEIGHT_PRESETS) {
  test(`flow weight choose ${t.query}`, async ({ app, browser }) => {
    const net = await guard(browser);
    const w = await openScreen(app, browser, t.query);
    const fits = w.choices.filter((c) => c.fit).map((c) => c.key);
    expect.soft({ screen: w.screen, cards: w.cards.length, fits: fits.length }, '開いた画面').toEqual({ screen: 'weight', cards: t.cards, fits: t.fits });
    if (t.fit) expect.soft(fits, '適性の階級').toEqual([t.fit]);
    expect.soft(w.cards.filter((c) => c.primary).map((c) => c.key), '主ボタンのカード（適性のうち軽いほう）').toEqual(fits.slice(0, 1));
    for (const card of w.cards) {
      await openScreen(app, browser, t.query);
      await tap(browser, `#app button[data-weight="${card.key}"]`, `「${card.key}」のカード`);
      const c = await readClass(browser);
      expect.soft({ unknown: c.unknown, screen: c.screen, phase: c.phase, weightClass: c.weightClass }, `「${card.key}」を押したあと`).toEqual({
        unknown: null, screen: 'seniors', phase: 'seniors', weightClass: card.key,
      });
    }
    const now = await look(browser);
    expect.soft([...now.problems, ...net]).toEqual([]);
  });
}

// T-205 の完了条件4・5【動き】（見本 classchange：プロ転向のとき）：いまの階級は印付きで押せない（押しても何も起きない）。
// 「変えない」（cancel）は何も失わない：階級、変えた回数、王座、能力がそのままで次の局面へ。2回押しはない
test('flow classchange cancel', async ({ app, browser }) => {
  const net = await guard(browser);
  const before = await openScreen(app, browser, 'screen=classchange');
  expect.soft({ screen: before.screen, phase: before.phase, at: before.at }, '開いた画面').toEqual({ screen: 'classchange', phase: 'classChange', at: 'proDebut' });
  const current = before.cards.filter((c) => c.current);
  expect.soft(current.map((c) => ({ key: c.key, tag: c.tag })), 'いまの階級のカード（押せない div）').toEqual([{ key: before.weightClass, tag: 'div' }]);
  expect.soft(before.cards.filter((c) => !c.current).every((c) => c.tag === 'button' && !c.confirm), 'いまと違う階級は2回押しでないボタン').toBe(true);
  // いまの階級のカードを押しても何も起きない
  await browser.locator('#app [data-weight][data-current]').tap();
  await pause(300);
  let c = await readClass(browser);
  expect.soft(c.html === before.html && c.phase === 'classChange', 'いまの階級のカードを押したら画面か局面が変わった').toBe(true);
  await tap(browser, '#app [data-primary][data-action="cancel"]', '「変えない」');
  c = await readClass(browser);
  expect.soft(c.phase !== 'classChange' && c.screen !== 'classchange', `「変えない」のあと次の局面へ進まない（${c.phase}）`).toBe(true);
  expect.soft({ weightClass: c.weightClass, classChanges: c.classChanges, title: c.title, abilities: c.abilities }, '「変えない」のあとの選手').toEqual({
    weightClass: before.weightClass, classChanges: before.classChanges, title: before.title, abilities: before.abilities,
  });
  const now = await look(browser);
  expect.soft([...now.problems, ...net]).toEqual([]);
});

// T-205 の完了条件5【動き】（見本 classchange）：いまと違う階級を1回押すと変わる（変えた回数が1つ増え、次の局面へ）
test('flow classchange change', async ({ app, browser }) => {
  const net = await guard(browser);
  const before = await openScreen(app, browser, 'screen=classchange');
  const others = before.cards.filter((c) => !c.current);
  expect.soft(others.length, 'いまと違う階級のカードの数').toBe(before.choices.length - 1);
  for (const card of others) {
    await openScreen(app, browser, 'screen=classchange');
    await tap(browser, `#app button[data-weight="${card.key}"]`, `「${card.key}」のカード`);
    const c = await readClass(browser);
    expect.soft({ left: c.phase !== 'classChange' && c.screen !== 'classchange', weightClass: c.weightClass, classChanges: c.classChanges, title: c.title }, `「${card.key}」を1回押したあと（${c.phase}）`).toEqual({
      left: true, weightClass: card.key, classChanges: before.classChanges + 1, title: before.title,
    });
  }
  const now = await look(browser);
  expect.soft([...now.problems, ...net]).toEqual([]);
});

// 2回押しの1回目（構えた状態）の見た目を測る。構えたカードが見分けられ、注意の文が切れず、画面がずれず、1画面に収まる
const measureArmed = (browser) => browser.evaluate(() => {
  const app = document.getElementById('app');
  const rect = (n) => {
    const r = n.getBoundingClientRect();
    return { top: Math.round(r.top), left: Math.round(r.left), width: Math.round(r.width), height: Math.round(r.height) };
  };
  const look = (n) => {
    const s = getComputedStyle(n);
    return [s.borderTopColor, s.backgroundColor, s.boxShadow, s.outlineStyle, s.outlineColor].join('|');
  };
  const reason = app.querySelector('[data-reason]');
  const primary = app.querySelector('[data-primary]');
  const cards = Array.from(app.querySelectorAll('[data-weight]'));
  const armed = cards.filter((n) => n.hasAttribute('data-armed'));
  const plain = cards.filter((n) => n.tagName === 'BUTTON' && !n.hasAttribute('data-armed'));
  const inView = (n) => {
    const r = n.getBoundingClientRect();
    return r.top >= -0.5 && r.left >= -0.5 && r.bottom <= innerHeight + 0.5 && r.right <= innerWidth + 0.5;
  };
  return {
    viewport: `${innerWidth}x${innerHeight}`,
    layout: { reason: rect(reason), primary: rect(primary), cards: cards.map(rect) },
    armedLook: armed.map(look),
    plainLooks: plain.map(look),
    reasonClipped: reason.scrollWidth > reason.clientWidth + 0.5 || reason.scrollHeight > reason.clientHeight + 0.5,
    hscroll: document.documentElement.scrollWidth > innerWidth,
    vscroll: document.documentElement.scrollHeight > innerHeight,
    outside: [reason, primary, ...cards].filter((n) => !inView(n)).map((n) => n.getAttribute('data-weight') || n.getAttribute('data-action') || 'reason'),
  };
});

// T-205 の完了条件5【動き】（見本 classchange:vacate：王座を返上して階級を変えるとき）：押せるカードは全部2回押し。
// 1回目は局面が変わらず、そのカードに data-armed が立ち、注意の文が「もう一度押すと…」に替わる。別のカードを押すと構えが移る。
// 2回目で変わる（王座がなくなり、押した階級になる）。構えた状態の見た目も確かめる（基準画像にはない。証拠の画像は attempt の screenshots/）。
// 360×640 の環境では 360×560 でも構えた状態が1画面に収まることを確かめる
test('flow classchange vacate', async ({ app, browser }) => {
  const net = await guard(browser);
  const sizes = [null];
  const first = await openScreen(app, browser, 'screen=classchange&preset=vacate');
  const vp = await browser.evaluate(() => `${innerWidth}x${innerHeight}`);
  if (vp === '360x640') sizes.push(SHORT_VIEWPORT);
  expect.soft({ screen: first.screen, phase: first.phase, at: first.at, hasTitle: !!first.title }, '開いた画面').toEqual({ screen: 'classchange', phase: 'classChange', at: 'titleVacate', hasTitle: true });
  const buttons = first.cards.filter((c) => c.tag === 'button');
  expect.soft(buttons.length >= 2 && buttons.every((c) => c.confirm && !c.armed), '押せるカードが全部2回押しで、開いたときは構えていない').toBe(true);
  const [a, b] = buttons;
  const label = (key) => (first.choices.find((c) => c.key === key) || {}).label;

  for (const size of sizes) {
    if (size) await browser.setViewport(size);
    const before = await openScreen(app, browser, 'screen=classchange&preset=vacate');
    const where = size ? `${size.width}x${size.height}` : vp;
    const layout0 = (await measureArmed(browser)).layout;

    // 1回目：画面も局面も変わらず、a が構える
    await tap(browser, `#app button[data-weight="${a.key}"]`, `1回目「${a.key}」`);
    let c = await readClass(browser);
    expect.soft({ screen: c.screen, phase: c.phase, title: c.title, weightClass: c.weightClass }, `${where}：1回目「${a.key}」のあと`).toEqual({
      screen: 'classchange', phase: 'classChange', title: before.title, weightClass: before.weightClass,
    });
    expect.soft(c.cards.filter((x) => x.armed).map((x) => x.key), `${where}：構えたカード`).toEqual([a.key]);
    expect.soft(c.reason.startsWith('もう一度押すと') && c.reason.includes(label(a.key)) && c.reason.includes('返上'), `${where}：注意の文「${c.reason}」`).toBe(true);
    let m = await measureArmed(browser);
    expect.soft(m.layout, `${where}：構えたとき画面がずれた（注意の文・主ボタン・カードの位置と大きさ）`).toEqual(layout0);
    expect.soft(m.plainLooks.every((p) => p !== m.armedLook[0]), `${where}：構えたカードがほかのカードと見分けられない`).toBe(true);
    expect.soft({ reasonClipped: m.reasonClipped, hscroll: m.hscroll, vscroll: m.vscroll, outside: m.outside }, `${where}：構えた状態の収まり`).toEqual({
      reasonClipped: false, hscroll: false, vscroll: false, outside: [],
    });
    await app.screenshot(`vacate-armed-${where}`);

    // 別のカードを押すと構えが移る
    await tap(browser, `#app button[data-weight="${b.key}"]`, `1回目「${b.key}」`);
    c = await readClass(browser);
    expect.soft({ screen: c.screen, phase: c.phase, armed: c.cards.filter((x) => x.armed).map((x) => x.key) }, `${where}：「${b.key}」を押したあと`).toEqual({
      screen: 'classchange', phase: 'classChange', armed: [b.key],
    });
    expect.soft(c.reason.includes(label(b.key)), `${where}：構えが移ったあとの注意の文「${c.reason}」`).toBe(true);
    m = await measureArmed(browser);
    expect.soft(m.layout, `${where}：構えが移ったとき画面がずれた`).toEqual(layout0);

    // 2回目で変わる
    await tap(browser, `#app button[data-weight="${b.key}"]`, `2回目「${b.key}」`);
    c = await readClass(browser);
    expect.soft({ left: c.phase !== 'classChange' && c.screen !== 'classchange', title: c.title, weightClass: c.weightClass, classChanges: c.classChanges }, `${where}：2回目「${b.key}」のあと（${c.phase}）`).toEqual({
      left: true, title: null, weightClass: b.key, classChanges: before.classChanges + 1,
    });
  }

  // 構えたあとでも「変えない」は何も失わない（王座も階級もそのまま）
  const before = await openScreen(app, browser, 'screen=classchange&preset=vacate');
  await tap(browser, `#app button[data-weight="${a.key}"]`, `1回目「${a.key}」`);
  await tap(browser, '#app [data-primary][data-action="cancel"]', '構えたあとの「変えない」');
  const c = await readClass(browser);
  expect.soft(c.phase !== 'classChange' && c.screen !== 'classchange', `構えたあとの「変えない」のあと次の局面へ進まない（${c.phase}）`).toBe(true);
  expect.soft({ title: c.title, weightClass: c.weightClass, classChanges: c.classChanges, abilities: c.abilities }, '構えたあとの「変えない」のあとの選手').toEqual({
    title: before.title, weightClass: before.weightClass, classChanges: before.classChanges, abilities: before.abilities,
  });
  const now = await look(browser);
  expect.soft([...now.problems, ...net]).toEqual([]);
});

// ---- T-206 先輩選択 ----

// 先輩のカード、合計、主ボタンと、エンジンの状態を読む。
// want は、いま選ばれている組を chooseSeniors に試しにかけた先の view.seniorBonus（game.preview。画面が出すべき値）を、
// %の小数1桁にしたもの。got は画面の「合計 +N%」の数
const readSeniors = (browser) => browser.evaluate(() => {
  const app = document.getElementById('app');
  const g = globalThis.Dopa.ui.game;
  const cur = g.current();
  const cfg = globalThis.Dopa.config.seniors;
  const text = (n) => (n ? n.textContent.replace(/\s+/g, ' ').trim() : null);
  const num = (t) => (t === null ? null : Number(t.replace(/[^0-9.]/g, '')));
  const pct = (rate) => Math.round(rate * 1000) / 10;
  const cards = Array.from(app.querySelectorAll('[data-senior]'));
  const ids = cards.filter((n) => n.hasAttribute('data-selected')).map((n) => n.getAttribute('data-senior'));
  const choose = cur && cur.actions ? cur.actions.find((a) => a.type === 'chooseSeniors') : null;
  const after = choose ? g.preview(cur, { type: 'chooseSeniors', ids }) : null;
  const total = app.querySelector('[data-total]');
  const primary = app.querySelectorAll('[data-primary]');
  return {
    screen: app.getAttribute('data-screen'),
    unknown: app.getAttribute('data-screen-unknown'),
    phase: cur ? cur.state.phase : null,
    max: cfg.max,
    // M6（D-142 (4)。docs/api.md 7節 M6-3）：合計の上限はない。config に鍵がなく、画面に上限の目印も「上限」の字もない
    capKey: Object.prototype.hasOwnProperty.call(cfg, 'totalCap'),
    capMark: !!app.querySelector('[data-cap]'),
    capWord: app.textContent.includes('上限'),
    cards: cards.map((n) => ({
      id: n.getAttribute('data-senior'),
      selected: n.hasAttribute('data-selected'),
      pressed: n.getAttribute('aria-pressed'),
      disabled: n.getAttribute('aria-disabled'),
      bonus: num(text(n.querySelector('[data-bonus]'))),
    })),
    ids,
    got: num(text(total)),
    want: after ? pct(after.seniorBonus) : null,
    viewBonus: cur && cur.view ? cur.view.seniorBonus : null,
    chosen: cur && cur.state.seniors ? cur.state.seniors.map((s) => s.id) : null,
    primaries: primary.length,
    primary: primary.length ? text(primary[0]) : null,
    empty: !!app.querySelector('[data-empty]'),
    html: app.outerHTML,
  };
});

const seniorsLabel = (n) => (n ? `先輩${n}人と進む` : '先輩なしで進む');

// 選ばれている組・印・合計・主ボタンの言い方が、want の ids と合っているか（where は失敗のときの見出し）
function expectPicked(s, ids, where) {
  expect.soft(s.ids.slice().sort(), `${where}：選ばれているカード`).toEqual(ids.slice().sort());
  expect.soft(s.cards.every((c) => c.pressed === (c.selected ? 'true' : 'false')), `${where}：aria-pressed が選ばれているかと合わない`).toBe(true);
  const full = ids.length >= s.max;
  expect.soft(
    s.cards.filter((c) => c.disabled === 'true').map((c) => c.id).sort(),
    `${where}：選べないカード（aria-disabled="true"。上限 ${s.max} 人まで選んだときの、選んでいないカード）`,
  ).toEqual(full ? s.cards.filter((c) => !c.selected).map((c) => c.id).sort() : []);
  expect.soft(s.got, `${where}：「合計」が、試しにかけた先の view.seniorBonus（${s.want}%）と違う`).toBe(s.want);
  expect.soft({ capKey: s.capKey, capMark: s.capMark, capWord: s.capWord }, `${where}：合計の上限（M6 でなくした）の鍵・目印・字`).toEqual({ capKey: false, capMark: false, capWord: false });
  expect.soft({ primaries: s.primaries, primary: s.primary }, `${where}：主ボタン`).toEqual({ primaries: 1, primary: seniorsLabel(ids.length) });
}

// 選べないカードを押す（aria-disabled のボタンは locator.tap が「押せるようになる」のを待つので、指の位置で押す）。
// 一覧の中で見える所へ動かしてから、カードの真ん中を押す。真ん中に出ているのがそのカードであることも確かめる
async function pressAt(browser, selector) {
  const p = await browser.evaluate((sel) => {
    const n = document.querySelector(sel);
    n.scrollIntoView({ block: 'center' });
    const r = n.getBoundingClientRect();
    const x = Math.round(r.left + r.width / 2);
    const y = Math.round(r.top + r.height / 2);
    const hit = document.elementFromPoint(x, y);
    return { x, y, hit: !!hit && n.contains(hit) };
  }, selector);
  expect(p.hit, `${selector} の真ん中に別のものが重なっている`).toBe(true);
  await browser.mouse.move(p.x, p.y);
  await browser.mouse.down();
  await browser.mouse.up();
  await pause(300);
}

// T-206 の完了条件3・4【動き】（見本 seniors:full：保存20人、選んでいない）：
// カードを押すと選ばれ（data-selected・aria-pressed="true"）、合計と主ボタンの言い方が変わる。合計はいつも、選んでいる組を
// chooseSeniors に試しにかけた先の view.seniorBonus と同じ（画面で足したり上限をかけたりしない）。
// config.seniors.max 人まで選ぶと、ほかのカードは aria-disabled="true" になり、押しても選ばれない。
// 選んだカードをもう一度押すと外れる。主ボタンを押すと chooseSeniors がかかって次の局面（gym。T-207 で画面ができた）へ進み、
// エンジンの状態に選んだ先輩と合計が入る。そこから「戻る」→ seniors で選びかけが残る（PO の判断）。もう一度「戻る」→ weight
test('flow seniors choose', async ({ app, browser }) => {
  const net = await guard(browser);
  await app.open(`${PAGE}?screen=seniors&preset=full`);
  await waitReady(browser);
  let s = await readSeniors(browser);
  expect.soft({ screen: s.screen, phase: s.phase, cards: s.cards.length, max: s.max }, '開いた画面').toEqual({ screen: 'seniors', phase: 'seniors', cards: 20, max: 3 });
  expectPicked(s, [], '開いたとき');
  const all = s.cards.map((c) => c.id);
  const picks = [all[0], all[2], all[3]];

  // 1人ずつ選ぶ
  const ids = [];
  for (const id of picks) {
    await tap(browser, `#app [data-senior="${id}"]`, `カード ${id}`);
    s = await readSeniors(browser);
    ids.push(id);
    expectPicked(s, ids, `${ids.length}人目 ${id} を押したあと`);
  }
  // 合計は1人ずつのボーナスの和（M6 で上限をなくした。view の値をそのまま出していることは expectPicked が見る。ここは画面の数どうしの筋の確かめ）
  const sum = Math.round(s.cards.filter((c) => c.selected).reduce((a, c) => a + c.bonus, 0) * 10) / 10;
  expect.soft(Math.abs(s.got - sum) <= 0.1, `3人の合計 ${s.got}% が、カードのボーナスの和 ${sum}% と合わない`).toBe(true);

  // 上限まで選んだあと：選んでいないカード（2枚目）を押しても選ばれない。画面も変わらない
  const full = s;
  await pressAt(browser, `#app [data-senior="${all[1]}"]`);
  s = await readSeniors(browser);
  expectPicked(s, ids, `上限のあとで ${all[1]} を押したあと`);
  expect.soft(s.got, '上限のあとで押しても合計が変わった').toBe(full.got);
  // いちばん下のカードも同じ（一覧の中を動かして押す）
  await pressAt(browser, `#app [data-senior="${all[all.length - 1]}"]`);
  s = await readSeniors(browser);
  expectPicked(s, ids, `上限のあとで ${all[all.length - 1]} を押したあと`);

  // 選んだカードをもう一度押すと外れる
  await tap(browser, `#app [data-senior="${picks[1]}"]`, `もう一度 ${picks[1]}`);
  s = await readSeniors(browser);
  const left = [picks[0], picks[2]];
  expectPicked(s, left, `${picks[1]} をもう一度押したあと`);
  const kept = s;

  // 主ボタン → 次の局面（gym）。エンジンに選んだ先輩と合計が入る
  await tap(browser, '#app [data-primary][data-action="chooseSeniors"]', `「${seniorsLabel(2)}」`);
  s = await readSeniors(browser);
  expect.soft({ unknown: s.unknown, screen: s.screen, phase: s.phase }, '主ボタンのあと').toEqual({ unknown: null, screen: 'gym', phase: 'gym' });
  expect.soft((s.chosen || []).slice().sort(), 'エンジンの状態に入った先輩（state.seniors）').toEqual(left.slice().sort());
  expect.soft(Math.round(s.viewBonus * 1000) / 10, '次の局面の view.seniorBonus が、画面に出ていた合計と違う').toBe(kept.got);

  // gym の「戻る」→ seniors。選びかけが残る
  await tap(browser, '#app button[data-action="back"]', 'gym の「戻る」');
  s = await readSeniors(browser);
  expect.soft({ screen: s.screen, unknown: s.unknown, phase: s.phase }, 'gym の「戻る」のあと').toEqual({ screen: 'seniors', unknown: null, phase: 'seniors' });
  expectPicked(s, left, 'gym から戻ったあと');
  expect.soft(s.got, 'gym から戻ったあとの合計').toBe(kept.got);
  // 戻ったあとでも選び直せる（3人目を足すと上限に届く）
  await tap(browser, `#app [data-senior="${picks[1]}"]`, `戻ったあとで ${picks[1]}`);
  s = await readSeniors(browser);
  expectPicked(s, picks, `戻ったあとで ${picks[1]} を押したあと`);
  expect.soft(s.got, '戻ったあとで同じ3人を選んだ合計').toBe(full.got);

  // seniors の「戻る」→ weight
  await tap(browser, '#app button[data-action="back"]', 'seniors の「戻る」');
  const c = await readClass(browser);
  expect.soft({ screen: c.screen, unknown: c.unknown, phase: c.phase }, 'seniors の「戻る」のあと').toEqual({ screen: 'weight', unknown: null, phase: 'weightClass' });
  const now = await look(browser);
  expect.soft([...now.problems, ...net]).toEqual([]);
});

// T-206 の完了条件3（見本 seniors:full）：ボーナスの大きい順に上限の人数まで選んでも、合計は view の値のまま。
// M6（D-142 (4)「同僚連れて行った時の上限は不要」。docs/api.md 7節 M6-3）で合計の上限（前は +15%）をなくした：和が前の上限を超える組でも、
// 合計はカードのボーナスの和そのもの（頭を打たない）。確かめになっているか：選んだ組の和が前の上限 15% を超えている
const OLD_SENIOR_CAP = 15; // 前の config.seniors.totalCap（0.15）の%。M6 で鍵ごと消えたので、確かめの対照としてここに書く
test('flow seniors cap', async ({ app, browser }) => {
  const net = await guard(browser);
  await app.open(`${PAGE}?screen=seniors&preset=full`);
  await waitReady(browser);
  let s = await readSeniors(browser);
  const top = s.cards.slice().sort((a, b) => b.bonus - a.bonus).slice(0, s.max);
  for (const t of top) await tap(browser, `#app [data-senior="${t.id}"]`, `カード ${t.id}`);
  s = await readSeniors(browser);
  expectPicked(s, top.map((t) => t.id), `ボーナスの大きい ${s.max} 人を選んだあと`);
  const sum = Math.round(top.reduce((a, t) => a + t.bonus, 0) * 10) / 10;
  expect.soft(sum > OLD_SENIOR_CAP, `確かめになっているか：ボーナスの大きい ${s.max} 人の和 ${sum}% が前の上限 ${OLD_SENIOR_CAP}% を超える`).toBe(true);
  expect.soft(Math.abs(s.got - sum) <= 0.1, `和 ${sum}% の組の合計 ${s.got}%（上限で頭を打たず、和のまま）`).toBe(true);
  const now = await look(browser);
  expect.soft([...now.problems, ...net]).toEqual([]);
});

// 見本 seniors:full の収まり（見本の表「一覧が中で縦に動く形で、主ボタンが下に見えている。名前が枠に収まる」、K6・K8）：
// ページ全体は縦にも横にも動かず、一覧（[data-list].scroll）だけが中で縦に動く。一覧をいちばん下まで動かしても、
// 合計と主ボタンは画面の下に見えたまま（位置が変わらない）で、いちばん下のカードが一覧の中に見える。
// 主ボタンは画面のいちばん下。どのカードの名前（8文字を含む）も1行で、切れず、カードの中に収まる（対照つき）
test('flow seniors scroll', async ({ app, browser }) => {
  const net = await guard(browser);
  await app.open(`${PAGE}?screen=seniors&preset=full`);
  await waitReady(browser);
  const measure = () => browser.evaluate(() => {
    const app = document.getElementById('app');
    const list = app.querySelector('[data-list]');
    const primary = app.querySelector('[data-primary]');
    const total = app.querySelector('[data-total]');
    const cards = Array.from(app.querySelectorAll('[data-senior]'));
    const box = (n) => {
      const r = n.getBoundingClientRect();
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right) };
    };
    const inView = (n) => {
      const r = n.getBoundingClientRect();
      return r.top >= -0.5 && r.left >= -0.5 && r.bottom <= innerHeight + 0.5 && r.right <= innerWidth + 0.5;
    };
    const l = list.getBoundingClientRect();
    const last = cards[cards.length - 1].getBoundingClientRect();
    // 主ボタンより下に、見えているものがない（主ボタンがいちばん下）。一覧の中のカードは一覧の枠で切られるので数えない
    const below = Array.from(app.querySelectorAll('*')).filter((n) => {
      if (n === primary || primary.contains(n) || n.contains(primary) || list.contains(n)) return false;
      const r = n.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && r.top >= primary.getBoundingClientRect().bottom - 0.5;
    }).length;
    return {
      viewport: `${innerWidth}x${innerHeight}`,
      isScroll: list.classList.contains('scroll'),
      overflowY: getComputedStyle(list).overflowY,
      listScrolls: list.scrollHeight > list.clientHeight + 1,
      scrollTop: list.scrollTop,
      pageV: document.documentElement.scrollHeight > innerHeight,
      pageH: document.documentElement.scrollWidth > innerWidth,
      primary: box(primary),
      total: box(total),
      primaryInView: inView(primary),
      totalInView: inView(total),
      listInView: inView(list),
      lastInList: last.top >= l.top - 0.5 && last.bottom <= l.bottom + 0.5,
      below,
    };
  });
  const m0 = await measure();
  expect.soft({ isScroll: m0.isScroll, scrollable: m0.overflowY === 'auto' || m0.overflowY === 'scroll', listScrolls: m0.listScrolls, scrollTop: m0.scrollTop, lastInList: m0.lastInList }, `${m0.viewport}：一覧が中で縦に動く形（開いたときは上から）`).toEqual({
    isScroll: true, scrollable: true, listScrolls: true, scrollTop: 0, lastInList: false,
  });
  expect.soft({ pageV: m0.pageV, pageH: m0.pageH, primaryInView: m0.primaryInView, totalInView: m0.totalInView, listInView: m0.listInView, below: m0.below }, `${m0.viewport}：ページは動かず、合計と主ボタンが見えている`).toEqual({
    pageV: false, pageH: false, primaryInView: true, totalInView: true, listInView: true, below: 0,
  });
  // 一覧をいちばん下まで動かす（指で動かすのと同じく、一覧の上でホイールを回す）
  const at = await browser.evaluate(() => {
    const r = document.querySelector('#app [data-list]').getBoundingClientRect();
    return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + Math.min(r.height / 2, 100)) };
  });
  await browser.mouse.move(at.x, at.y);
  for (let i = 0; i < 40; i++) await browser.mouse.wheel(0, 400);
  await pause(300);
  const m1 = await measure();
  expect.soft(m1.scrollTop > 0, `${m1.viewport}：ホイールで一覧が動かない`).toBe(true);
  expect.soft({ lastInList: m1.lastInList, pageV: m1.pageV, primaryInView: m1.primaryInView, totalInView: m1.totalInView }, `${m1.viewport}：いちばん下まで動かしたあと`).toEqual({
    lastInList: true, pageV: false, primaryInView: true, totalInView: true,
  });
  expect.soft({ primary: m1.primary, total: m1.total }, `${m1.viewport}：一覧を動かしたら合計か主ボタンが動いた`).toEqual({ primary: m0.primary, total: m0.total });
  await app.screenshot(`seniors-full-bottom-${m1.viewport}`);
  // いちばん下のカードを押せる（動かしたあとでも選べる）
  await tap(browser, '#app [data-senior]:last-of-type', 'いちばん下のカード');
  const s = await readSeniors(browser);
  expect.soft(s.ids, 'いちばん下のカードを押したあと').toEqual([s.cards[s.cards.length - 1].id]);

  // 名前の収まり
  const names = await browser.evaluate(() => {
    const out = [];
    for (const card of document.querySelectorAll('#app [data-senior]')) {
      const name = card.querySelector('[data-name]');
      const n = name.getBoundingClientRect();
      const b = card.getBoundingClientRect();
      const cs = getComputedStyle(card);
      const lh = parseFloat(getComputedStyle(name).lineHeight);
      out.push({
        text: name.textContent,
        lines: Math.round(n.height / lh),
        clipped: name.scrollWidth > name.clientWidth + 0.5,
        inside: n.left >= b.left + parseFloat(cs.borderLeftWidth) - 0.5 && n.right <= b.right - parseFloat(cs.borderRightWidth) + 0.5,
      });
    }
    // 対照：いちばん長い名前を3倍にすると、この測り方で「収まらない」と出ること。測ったあと元に戻す
    const longest = Array.from(document.querySelectorAll('#app [data-senior] [data-name]')).sort((a, b) => Array.from(b.textContent).length - Array.from(a.textContent).length)[0];
    const t = longest.textContent;
    longest.textContent = t + t + t;
    const card = longest.closest('[data-senior]');
    const r = longest.getBoundingClientRect();
    const lh = parseFloat(getComputedStyle(longest).lineHeight);
    const control = longest.scrollWidth > longest.clientWidth + 0.5 || Math.round(r.height / lh) > 1 || r.right > card.getBoundingClientRect().right + 0.5;
    longest.textContent = t;
    return { out, control, max: globalThis.Dopa.config.create.nameMaxLength };
  });
  expect.soft(names.control, '対照：3倍の長さの名前が「収まらない」と出ない（測り方が効いていない）').toBe(true);
  expect.soft(names.out.some((n) => chars(n.text) === names.max), `${names.max} 文字の名前の先輩がいない`).toBe(true);
  expect.soft(names.out.filter((n) => n.lines !== 1 || n.clipped || !n.inside), '名前が1行で枠に収まらないカード').toEqual([]);
  const now = await look(browser);
  expect.soft([...now.problems, ...net]).toEqual([]);
});

// 見本 seniors（保存0人）：先輩がまだいないことの1行と、主ボタン「先輩なしで進む」がいちばん下。カードも合計もない。
// 主ボタン → 次の局面（先輩なし）。完了条件5（0人でも出す）の本物のゲームでの確かめは flow weight back と flow primary
test('flow seniors empty', async ({ app, browser }) => {
  const net = await guard(browser);
  await app.open(`${PAGE}?screen=seniors`);
  await waitReady(browser);
  const s = await readSeniors(browser);
  expect.soft({ screen: s.screen, cards: s.cards.length, empty: s.empty, got: s.got, primaries: s.primaries, primary: s.primary }, '開いた画面').toEqual({
    screen: 'seniors', cards: 0, empty: true, got: null, primaries: 1, primary: '先輩なしで進む',
  });
  const lowest = await browser.evaluate(() => {
    const app = document.getElementById('app');
    const p = app.querySelector('[data-primary]');
    const pb = p.getBoundingClientRect().bottom;
    const back = app.querySelector('button[data-action="back"]');
    return {
      below: Array.from(app.querySelectorAll('*')).filter((n) => !(n === p || p.contains(n) || n.contains(p)) && n.getBoundingClientRect().height > 0 && n.getBoundingClientRect().top >= pb - 0.5).length,
      inView: pb <= innerHeight + 0.5,
      back: !!back,
    };
  });
  expect.soft(lowest, '主ボタンがいちばん下で見えている、「戻る」がある').toEqual({ below: 0, inView: true, back: true });
  await tap(browser, '#app [data-primary][data-action="chooseSeniors"]', '「先輩なしで進む」');
  const after = await readSeniors(browser);
  expect.soft({ unknown: after.unknown, screen: after.screen, phase: after.phase, chosen: after.chosen, viewBonus: after.viewBonus }, '「先輩なしで進む」のあと').toEqual({ unknown: null, screen: 'gym', phase: 'gym', chosen: [], viewBonus: 0 });
  const now = await look(browser);
  expect.soft([...now.problems, ...net]).toEqual([]);
});

// ---- T-207 ジム選択・序列の発表 ----

// gym のカード・gymrank の目印と、エンジンの状態を読む
const readGym = (browser) => browser.evaluate(() => {
  const app = document.getElementById('app');
  const cur = globalThis.Dopa.ui.game.current();
  const v = cur && cur.view;
  const text = (n) => (n ? n.textContent.replace(/\s+/g, ' ').trim() : null);
  const cards = Array.from(app.querySelectorAll('[data-gym]'));
  const gr = app.querySelector('.gr');
  return {
    screen: app.getAttribute('data-screen'),
    unknown: app.getAttribute('data-screen-unknown'),
    phase: cur ? cur.state.phase : null,
    term: v && v.boxer ? v.boxer.term : null,
    gym: v && v.gym ? v.gym.key : null,
    rank: v && v.gym ? v.gym.rank : null,
    back: !!app.querySelector('button[data-action="back"]'),
    backAction: !!(cur && cur.actions && cur.actions.some((a) => a.type === 'back')),
    choices: v && v.choices && app.getAttribute('data-screen') === 'gym' ? v.choices.map((c) => ({ key: c.key, needsConfirm: !!c.needsConfirm })) : [],
    ranked: v && v.choices && app.getAttribute('data-screen') === 'gym' ? v.choices.filter((c) => c.aceChance !== null && c.aceChance !== undefined).map((c) => c.key) : [],
    cards: cards.map((n) => ({
      key: n.getAttribute('data-gym'),
      primary: n.hasAttribute('data-primary'),
      confirm: n.hasAttribute('data-confirm'),
      armed: n.hasAttribute('data-armed'),
      line: text(n.querySelector('[data-confirm-text]')),
      armedText: !!n.querySelector('[data-armed-text]'),
    })),
    primary: (() => {
      const p = app.querySelector('[data-gym][data-primary]');
      return p ? p.getAttribute('data-gym') : null;
    })(),
    auto: !!(gr && gr.hasAttribute('data-auto')),
    rankAttr: (() => {
      const r = app.querySelector('[data-rank]');
      return r ? r.getAttribute('data-rank') : null;
    })(),
    rankLabel: text(app.querySelector('[data-rank-label]')),
    nofight: !!app.querySelector('[data-nofight]'),
    html: app.outerHTML,
  };
});

// gym の候補3つ：view.choices（キーと名前）と、画面のカード（data-gym と名前の文字）を並びのまま読む
const readGymCandidates = (browser) => browser.evaluate(() => {
  const app = document.getElementById('app');
  const cur = globalThis.Dopa.ui.game.current();
  const v = cur && cur.view;
  return {
    screen: app.getAttribute('data-screen'),
    phase: cur ? cur.state.phase : null,
    view: v && v.choices ? v.choices.map((c) => ({ key: c.key, name: c.name })) : [],
    cards: Array.from(app.querySelectorAll('[data-gym]')).map((n) => {
      const name = n.querySelector('[data-gym-name]');
      return { key: n.getAttribute('data-gym'), name: name ? name.textContent.trim() : null };
    }),
  };
});

// T-220 の E13【動き】（docs/api.md 5節。PO の決定 D-060。割り当て表の回19）：ジムの候補（3つのジムと、その名前）は、
// 一度引いたら戻っても引き直さない。本物のゲーム（シード13）で gym を開き、
// (1) gym の「戻る」→ seniors で決め直す、(2) さらに weight まで戻って階級を選び直す、(3) created まで戻って「次へ」から進み直す、
// のどれでも、gym の候補3つ（view.choices のキーと名前と順）が最初と同じ。画面のカードも最初と同じ並びと名前
test('flow gym same candidates', async ({ app, browser }) => {
  const net = await guard(browser);
  await toCreate(app, browser, 13);
  await tap(browser, '#app [data-action="decide"][data-primary]', '「決定」');
  await tap(browser, '#app [data-action="next"][data-primary]', 'created の「次へ」');
  await tap(browser, '#app [data-weight][data-primary]', 'weight の主ボタンのカード');
  await tap(browser, '#app [data-primary][data-action="chooseSeniors"]', '「先輩なしで進む」');
  const first = await readGymCandidates(browser);
  expect.soft({ screen: first.screen, phase: first.phase, count: first.view.length }, '最初の gym').toEqual({ screen: 'gym', phase: 'gym', count: 3 });
  expect.soft(first.view.every((c) => typeof c.name === 'string' && c.name.length > 0), '候補に名前がある').toBe(true);
  const byKey = (list) => list.slice().sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  // カードの並びは view.choices の順で、主ボタンのジムだけいちばん下（T-207）。だから比べるのは中身（キーと名前）
  expect.soft(byKey(first.cards), '最初の gym：カードのキーと名前が view.choices と同じ').toEqual(byKey(first.view));

  const same = (now, where) => {
    expect.soft({ screen: now.screen, phase: now.phase }, `${where}：画面`).toEqual({ screen: 'gym', phase: 'gym' });
    expect.soft(now.view, `${where}：view.choices の候補（キーと名前と順）が最初と同じ`).toEqual(first.view);
    expect.soft(now.cards, `${where}：カードの並びと名前が最初と同じ`).toEqual(first.cards);
  };

  // (1) gym → seniors → gym
  await tap(browser, '#app button[data-action="back"]', 'gym の「戻る」');
  await tap(browser, '#app [data-primary][data-action="chooseSeniors"]', 'もう一度「先輩なしで進む」');
  same(await readGymCandidates(browser), 'seniors で決め直したあと');

  // (2) gym → seniors → weight → seniors → gym
  await tap(browser, '#app button[data-action="back"]', 'gym の「戻る」');
  await tap(browser, '#app button[data-action="back"]', 'seniors の「戻る」');
  await tap(browser, '#app [data-weight][data-primary]', 'もう一度 weight の主ボタンのカード');
  await tap(browser, '#app [data-primary][data-action="chooseSeniors"]', 'もう一度「先輩なしで進む」');
  same(await readGymCandidates(browser), 'weight まで戻って進み直したあと');

  // (3) gym → seniors → weight → created → weight → seniors → gym
  await tap(browser, '#app button[data-action="back"]', 'gym の「戻る」');
  await tap(browser, '#app button[data-action="back"]', 'seniors の「戻る」');
  await tap(browser, '#app button[data-action="back"]', 'weight の「戻る」');
  await tap(browser, '#app [data-action="next"][data-primary]', 'もう一度 created の「次へ」');
  await tap(browser, '#app [data-weight][data-primary]', 'もう一度 weight の主ボタンのカード');
  await tap(browser, '#app [data-primary][data-action="chooseSeniors"]', 'もう一度「先輩なしで進む」');
  same(await readGymCandidates(browser), 'created まで戻って進み直したあと');

  const now = await look(browser);
  expect.soft([...now.problems, ...net]).toEqual([]);
});

// gym の見た目を測る（2回押しの1回目で画面がずれないか、構えたカードが見分けられるか、注意の行が切れないか）
const measureGym = (browser) => browser.evaluate(() => {
  const app = document.getElementById('app');
  const rect = (n) => {
    const r = n.getBoundingClientRect();
    return { top: Math.round(r.top), left: Math.round(r.left), width: Math.round(r.width), height: Math.round(r.height) };
  };
  const look = (n) => {
    const s = getComputedStyle(n);
    return [s.borderTopColor, s.backgroundColor, s.boxShadow, s.outlineStyle, s.outlineColor].join('|');
  };
  const cards = Array.from(app.querySelectorAll('[data-gym]'));
  const lines = Array.from(app.querySelectorAll('[data-confirm-text]'));
  const inView = (n) => {
    const r = n.getBoundingClientRect();
    return r.top >= -0.5 && r.left >= -0.5 && r.bottom <= innerHeight + 0.5 && r.right <= innerWidth + 0.5;
  };
  return {
    layout: cards.map(rect),
    armedLook: cards.filter((n) => n.hasAttribute('data-armed')).map(look),
    plainLooks: cards.filter((n) => !n.hasAttribute('data-armed')).map(look),
    clipped: lines.filter((n) => n.scrollWidth > n.clientWidth + 0.5 || n.scrollHeight > n.clientHeight + 0.5).map((n) => n.closest('[data-gym]').getAttribute('data-gym')),
    hscroll: document.documentElement.scrollWidth > innerWidth,
    vscroll: document.documentElement.scrollHeight > innerHeight,
    outside: cards.filter((n) => !inView(n)).map((n) => n.getAttribute('data-gym')),
  };
});

async function openGym(app, browser, query) {
  await app.open(`${PAGE}?${query}`);
  await waitReady(browser);
  await setScale(browser, 100); // 決めたあと gymrank を自動で進ませない（局面を落ち着いて読む）
  return readGym(browser);
}

const CONFIRM_LINE = '目安が低いので、2回押して決める';

// T-207 の完了条件1・4【動き】（見本 gym:town-confirm：町ジムにも金満ジムにも確認が要る）：
// 確認の要らない出稽古ジムがいちばん下で主ボタン。確認の要る2枚は data-confirm。1回目で画面も局面も変わらず、そのカードに
// data-armed が立ち、注意の行が「もう一度押すと…」（data-armed-text）に替わる。別の確認の要るカードを押すと構えが移り、
// 前のカードの注意の行は元に戻る。2回目で決まる（金満ジム → 序列のあるジムなので gymrank）。構えても画面はずれない
test('flow gym confirm', async ({ app, browser }) => {
  const net = await guard(browser);
  const first = await openGym(app, browser, 'screen=gym&preset=town-confirm');
  const vp = await browser.evaluate(() => `${innerWidth}x${innerHeight}`);
  expect.soft({ screen: first.screen, phase: first.phase }, '開いた画面').toEqual({ screen: 'gym', phase: 'gym' });
  const need = first.choices.filter((c) => c.needsConfirm).map((c) => c.key).sort();
  expect.soft(need, '確認の要るジム（view.choices の needsConfirm）').toEqual(['rich', 'town']);
  const last = first.cards[first.cards.length - 1];
  expect.soft({ key: last && last.key, primary: last && last.primary, confirm: last && last.confirm }, 'いちばん下のカード（確認の要らない出稽古ジムで主ボタン）').toEqual({ key: 'nomad', primary: true, confirm: false });
  expect.soft(first.cards.filter((c) => c.confirm).map((c) => c.key).sort(), 'data-confirm のカード').toEqual(need);
  expect.soft(first.cards.every((c) => !c.armed && !c.armedText), '開いたときは構えていない').toBe(true);
  expect.soft(first.cards.filter((c) => c.confirm).map((c) => c.line), '確認の要るカードの注意の行').toEqual([CONFIRM_LINE, CONFIRM_LINE]);
  const m0 = await measureGym(browser);

  // 1回目：町ジム
  await tap(browser, '#app button[data-gym="town"]', '1回目「町ジム」');
  let g = await readGym(browser);
  expect.soft({ screen: g.screen, phase: g.phase, gym: g.gym }, '1回目「町ジム」のあと（まだ決まらない）').toEqual({ screen: 'gym', phase: 'gym', gym: null });
  expect.soft(g.cards.filter((c) => c.armed).map((c) => c.key), '構えたカード').toEqual(['town']);
  const town = g.cards.find((c) => c.key === 'town');
  expect.soft({ armedText: town.armedText, starts: (town.line || '').startsWith('もう一度押すと') }, `町ジムの注意の行「${town.line}」`).toEqual({ armedText: true, starts: true });
  let m = await measureGym(browser);
  expect.soft(m.layout, `${vp}：構えたとき画面がずれた（カードの位置と大きさ）`).toEqual(m0.layout);
  expect.soft(m.plainLooks.every((p) => p !== m.armedLook[0]), `${vp}：構えたカードがほかのカードと見分けられない`).toBe(true);
  expect.soft({ clipped: m.clipped, hscroll: m.hscroll, vscroll: m.vscroll, outside: m.outside }, `${vp}：構えた状態の収まり`).toEqual({ clipped: [], hscroll: false, vscroll: false, outside: [] });
  await app.screenshot(`gym-town-armed-${vp}`);

  // 別の確認の要るカード（金満ジム）を押すと構えが移り、町ジムの注意の行は元に戻る
  await tap(browser, '#app button[data-gym="rich"]', '1回目「金満ジム」');
  g = await readGym(browser);
  expect.soft({ screen: g.screen, phase: g.phase, armed: g.cards.filter((c) => c.armed).map((c) => c.key) }, '「金満ジム」を押したあと').toEqual({ screen: 'gym', phase: 'gym', armed: ['rich'] });
  const town2 = g.cards.find((c) => c.key === 'town');
  const rich = g.cards.find((c) => c.key === 'rich');
  expect.soft({ line: town2.line, armedText: town2.armedText }, '構えが移ったあとの町ジムの注意の行').toEqual({ line: CONFIRM_LINE, armedText: false });
  expect.soft({ armedText: rich.armedText, starts: (rich.line || '').startsWith('もう一度押すと') }, `金満ジムの注意の行「${rich.line}」`).toEqual({ armedText: true, starts: true });
  m = await measureGym(browser);
  expect.soft(m.layout, `${vp}：構えが移ったとき画面がずれた`).toEqual(m0.layout);

  // 2回目で決まる
  await tap(browser, '#app button[data-gym="rich"]', '2回目「金満ジム」');
  g = await readGym(browser);
  expect.soft({ screen: g.screen, phase: g.phase, gym: g.gym }, '2回目「金満ジム」のあと').toEqual({ screen: 'gymrank', phase: 'rankAnnounce', gym: 'rich' });
  const now = await look(browser);
  expect.soft([...now.problems, ...net]).toEqual([]);
});

// T-207 の完了条件4・5【動き】：どのカードも、確認の要らないものは1回で、要るものは2回で決まり、
// 序列のあるジム（町・金満）は gymrank、ないジム（根性・出稽古）は次の局面（1期目 term。T-208 から練習 practice）へ。決めたジムが view.gym に入る。
// gym:confirm（金満ジムを構えたところから始まる見本）は、金満ジムを1回押せば決まる
const GYM_CHOICES = [
  { query: 'screen=gym', key: 'town', taps: 1, to: 'gymrank' },
  { query: 'screen=gym', key: 'rich', taps: 2, to: 'gymrank' },
  { query: 'screen=gym', key: 'spirit', taps: 1, to: 'term' },
  { query: 'screen=gym&preset=special', key: 'town', taps: 1, to: 'gymrank' },
  { query: 'screen=gym&preset=special', key: 'spirit', taps: 1, to: 'term' },
  { query: 'screen=gym&preset=special', key: 'nomad', taps: 1, to: 'term' },
  { query: 'screen=gym&preset=town-confirm', key: 'nomad', taps: 1, to: 'term' },
  { query: 'screen=gym&preset=town-confirm', key: 'town', taps: 2, to: 'gymrank' },
  { query: 'screen=gym&preset=confirm', key: 'rich', taps: 1, to: 'gymrank' },
  { query: 'screen=gym&preset=confirm', key: 'town', taps: 1, to: 'gymrank' },
];
test('flow gym choose', async ({ app, browser }) => {
  const net = await guard(browser);
  const problems = [];
  for (const t of GYM_CHOICES) {
    const where = `${t.query} の「${t.key}」`;
    const g0 = await openGym(app, browser, t.query);
    const card = g0.cards.find((c) => c.key === t.key);
    expect.soft({ card: !!card, confirm: card && card.confirm && !card.armed }, `${where}：カードと2回押しの印`).toEqual({ card: true, confirm: t.taps === 2 });
    for (let i = 1; i < t.taps; i++) {
      await tap(browser, `#app button[data-gym="${t.key}"]`, `${where} の${i}回目`);
      const g = await readGym(browser);
      expect.soft({ screen: g.screen, phase: g.phase }, `${where}：${i}回目のあと（まだ決まらない）`).toEqual({ screen: 'gym', phase: 'gym' });
    }
    await tap(browser, `#app button[data-gym="${t.key}"]`, `${where} の${t.taps}回目`);
    const g = await readGym(browser);
    const want = t.to === 'gymrank'
      ? { screen: 'gymrank', unknown: null, phase: 'rankAnnounce', gym: t.key }
      : { screen: 'practice', unknown: null, phase: 'term', gym: t.key };
    expect.soft({ screen: g.screen, unknown: g.unknown, phase: g.phase, gym: g.gym }, `${where}：${t.taps}回押したあと`).toEqual(want);
    // 1期目が始まったら（序列の発表でも）「戻る」はない
    expect.soft({ back: g.back, backAction: g.backAction }, `${where}：決めたあとの「戻る」`).toEqual({ back: false, backAction: false });
    problems.push(...(await look(browser)).problems);
  }
  expect.soft([...problems, ...net]).toEqual([]);
});

// T-207 の完了条件5【動き】（見本 gym）：主ボタンは町ジム（序列あり）→ gymrank（エース）。「戻る」→ seniors
test('flow gym back', async ({ app, browser }) => {
  const net = await guard(browser);
  let g = await openGym(app, browser, 'screen=gym');
  expect.soft({ screen: g.screen, primary: g.primary, last: (g.cards[g.cards.length - 1] || {}).key, back: g.back, backAction: g.backAction }, '開いた画面（町ジムがいちばん下で主ボタン）').toEqual({ screen: 'gym', primary: 'town', last: 'town', back: true, backAction: true });
  await tap(browser, '#app [data-gym][data-primary]', '主ボタン（町ジム）');
  g = await readGym(browser);
  expect.soft({ screen: g.screen, phase: g.phase, gym: g.gym, rank: g.rank, rankAttr: g.rankAttr }, '主ボタンのあと').toEqual({ screen: 'gymrank', phase: 'rankAnnounce', gym: 'town', rank: 'ace', rankAttr: 'ace' });
  g = await openGym(app, browser, 'screen=gym');
  await tap(browser, '#app button[data-action="back"]', 'gym の「戻る」');
  g = await readGym(browser);
  expect.soft({ screen: g.screen, unknown: g.unknown, phase: g.phase }, 'gym の「戻る」のあと').toEqual({ screen: 'seniors', unknown: null, phase: 'seniors' });
  const now = await look(browser);
  expect.soft([...now.problems, ...net]).toEqual([]);
});

// #app の画面の移り変わりを、ページの中で時刻つきで記録し始める（待ち時間0では gymrank が一瞬で過ぎるので、外から読むと見落とす）
const recordScreens = (browser) => browser.evaluate(() => {
  const app = document.getElementById('app');
  const log = [];
  const t0 = performance.now();
  const note = () => {
    const name = app.getAttribute('data-screen') || `unknown:${app.getAttribute('data-screen-unknown')}`;
    const gr = app.querySelector('.gr');
    if (!log.length || log[log.length - 1].name !== name) log.push({ name, at: Math.round(performance.now() - t0), auto: !!(gr && gr.hasAttribute('data-auto')) });
  };
  note();
  new MutationObserver(note).observe(app, { attributes: true, childList: true, subtree: true });
  window.__dopaScreens = log;
  return true;
});
const readScreens = (browser) => browser.evaluate(() => window.__dopaScreens.slice());

// 画面の記録が target に着くまで待つ（timeoutMs まで）
async function waitScreen(browser, target, timeoutMs) {
  const until = Date.now() + timeoutMs;
  let log = await readScreens(browser);
  while (log[log.length - 1].name !== target && Date.now() < until) {
    await pause(50);
    log = await readScreens(browser);
  }
  return log;
}

// T-207 の完了条件6【動き】：進行で来た gymrank は、タップなしで次の局面へ進む。
// (1) 待ち時間0（setScale(0)）：gym の主ボタン → gymrank（data-auto が立つ）→ 押さずに 1期目（term）の practice（T-208 から。それまでは「準備中」）
// (2) 待ち時間そのまま（倍率1）：gymrank が出てから、Dopa.ui.timing.wait('gymrank') ミリ秒ほどで、押さずに practice へ。
//     早すぎず（待ち時間の前に進まない）、遅すぎない（待ち時間＋2秒以内）。進むのは1回だけ（1期目のまま、問題が記録されない）
test('flow gymrank auto', async ({ app, browser }) => {
  const net = await guard(browser);
  // (1) 待ち時間0
  await app.open(`${PAGE}?screen=gym`);
  await waitReady(browser);
  await setScale(browser, 0);
  await recordScreens(browser);
  await browser.locator('#app [data-gym][data-primary]').tap();
  let log = await waitScreen(browser, 'practice', WAIT_MS);
  expect.soft(log.map((x) => x.name), '待ち時間0：押さずに通った画面').toEqual(['gym', 'gymrank', 'practice']);
  expect.soft((log.find((x) => x.name === 'gymrank') || {}).auto, '待ち時間0：gymrank に data-auto が立っていない').toBe(true);
  let g = await readGym(browser);
  expect.soft({ unknown: g.unknown, screen: g.screen, phase: g.phase, gym: g.gym, term: g.term, back: g.back }, '待ち時間0：着いた所').toEqual({ unknown: null, screen: 'practice', phase: 'term', gym: 'town', term: 0, back: false });

  // (2) 待ち時間そのまま
  await app.open(`${PAGE}?screen=gym`);
  await waitReady(browser);
  const wait = await browser.evaluate(() => ({ scale: globalThis.Dopa.ui.timing.scale(), ms: globalThis.Dopa.ui.timing.wait('gymrank') }));
  expect.soft(wait.scale, '開き直したあとの倍率').toBe(1);
  expect.soft(wait.ms > 0, `gymrank の待ち時間 ${wait.ms}ms`).toBe(true);
  await recordScreens(browser);
  await browser.locator('#app [data-gym][data-primary]').tap();
  log = await waitScreen(browser, 'practice', wait.ms + 5_000);
  expect.soft(log.map((x) => x.name), '倍率1：押さずに通った画面').toEqual(['gym', 'gymrank', 'practice']);
  const shown = log.find((x) => x.name === 'gymrank');
  const left = log.find((x) => x.name === 'practice');
  const stay = shown && left ? left.at - shown.at : null;
  expect.soft(shown && shown.auto, '倍率1：gymrank に data-auto が立っていない').toBe(true);
  expect.soft(stay !== null && stay >= wait.ms - 50 && stay <= wait.ms + 2_000, `倍率1：gymrank が出ていた長さ ${stay}ms（待ち時間 ${wait.ms}ms から +2秒以内のはず）`).toBe(true);
  await pause(wait.ms + 300); // 進んだあとに、もう一度進まない
  const g2 = await readGym(browser);
  expect.soft({ unknown: g2.unknown, screen: g2.screen, phase: g2.phase, term: g2.term, back: g2.back }, '倍率1：着いたあとも1期目のまま').toEqual({ unknown: null, screen: 'practice', phase: 'term', term: 0, back: false });
  const now = await look(browser);
  expect.soft([...now.problems, ...net]).toEqual([]);
});

// T-207 の完了条件6【動き】：gymrank の「次へ」を押せばすぐ進む（待ち時間を待たない）。押したあと待ち時間が過ぎても、もう一度は進まない
test('flow gymrank next', async ({ app, browser }) => {
  const net = await guard(browser);
  await app.open(`${PAGE}?screen=gym`);
  await waitReady(browser);
  const ms = await browser.evaluate(() => globalThis.Dopa.ui.timing.wait('gymrank'));
  await tap(browser, '#app [data-gym][data-primary]', '主ボタン（町ジム）');
  let g = await readGym(browser);
  expect.soft({ screen: g.screen, auto: g.auto }, '主ボタンのあと').toEqual({ screen: 'gymrank', auto: true });
  await recordScreens(browser);
  await browser.locator('#app [data-primary][data-action="next"]').tap();
  const log = await waitScreen(browser, 'practice', WAIT_MS);
  const left = log.find((x) => x.name === 'practice');
  expect.soft(log.map((x) => x.name), '「次へ」のあと').toEqual(['gymrank', 'practice']);
  expect.soft(left && left.at < ms / 2, `「次へ」を押してから進むまで ${left && left.at}ms（待ち時間 ${ms}ms を待っている）`).toBe(true);
  await pause(ms + 300);
  const g2 = await readGym(browser);
  expect.soft({ unknown: g2.unknown, screen: g2.screen, phase: g2.phase, term: g2.term }, '待ち時間が過ぎたあと（二重に進まない）').toEqual({ unknown: null, screen: 'practice', phase: 'term', term: 0 });
  const now = await look(browser);
  expect.soft([...now.problems, ...net]).toEqual([]);
});

// T-207 の完了条件6・K3（見本 gymrank・gymrank:second・gymrank:buried）：?screen= で開いた gymrank は進まない
// （data-auto がなく、待ち時間より長く待っても画面が変わらない）。立場の目印（data-rank）と「試合が組まれない期」（埋もれだけ）
const RANK_PRESETS = [
  { query: 'screen=gymrank', rank: 'ace', label: 'エース', nofight: false },
  { query: 'screen=gymrank&preset=second', rank: 'second', label: '二番手', nofight: false },
  { query: 'screen=gymrank&preset=buried', rank: 'buried', label: '埋もれ', nofight: true },
];
test('flow gymrank still', async ({ app, browser }) => {
  const net = await guard(browser);
  const problems = [];
  for (const t of RANK_PRESETS) {
    await app.open(`${PAGE}?${t.query}`);
    await waitReady(browser);
    const ms = await browser.evaluate(() => globalThis.Dopa.ui.timing.wait('gymrank'));
    const g0 = await readGym(browser);
    expect.soft({ screen: g0.screen, phase: g0.phase, auto: g0.auto, rank: g0.rank, rankAttr: g0.rankAttr, label: g0.rankLabel, nofight: g0.nofight, back: g0.back }, `${t.query}：開いた画面`).toEqual({
      screen: 'gymrank', phase: 'rankAnnounce', auto: false, rank: t.rank, rankAttr: t.rank, label: t.label, nofight: t.nofight, back: false,
    });
    await pause(ms + 400);
    const g1 = await readGym(browser);
    expect.soft({ screen: g1.screen, phase: g1.phase, same: g1.html === g0.html }, `${t.query}：待ち時間（${ms}ms）より長く待ったあと`).toEqual({ screen: 'gymrank', phase: 'rankAnnounce', same: true });
    problems.push(...(await look(browser)).problems);
  }
  expect.soft([...problems, ...net]).toEqual([]);
});

// ---- T-208 練習（スピン）----

// practice の目印とエンジンの状態を読む
const readPractice = (browser) => browser.evaluate(() => {
  const app = document.getElementById('app');
  const cur = globalThis.Dopa.ui.game.current();
  const v = cur && cur.view;
  const cfg = globalThis.Dopa.config;
  const pr = app.querySelector('.pr[data-step]');
  return {
    screen: app.getAttribute('data-screen'),
    unknown: app.getAttribute('data-screen-unknown'),
    phase: cur ? cur.state.phase : null,
    term: v && v.boxer ? v.boxer.term : null,
    step: pr ? pr.getAttribute('data-step') : null,
    auto: !!(pr && pr.hasAttribute('data-auto')),
    // リールの並び（行ごとの data-ability）と、止まったリールの役の格
    rows: Array.from(app.querySelectorAll('[data-reels] .pr-reel-row')).map((row) => Array.from(row.querySelectorAll('[data-ability]')).map((n) => n.getAttribute('data-ability'))),
    wantRows: cfg.reelRows,
    tiers: Array.from(app.querySelectorAll('[data-reels] [data-tier]')).map((n) => n.getAttribute('data-tier')),
    tierKeys: cfg.reel.tiers.map((t) => t.key),
    reels: cfg.abilityKeys.length,
    primary: (() => {
      const p = app.querySelectorAll('[data-primary]');
      return p.length === 1 ? p[0].getAttribute('data-action') : `${p.length}個`;
    })(),
    html: app.outerHTML,
  };
});

// 進行の移り変わり（画面と、その画面の段：practice は data-step、fight は auto・stop・still）を、ページの中で時刻つきで記録し始める
// （待ち時間0では止まったリールや fight が一瞬で過ぎるので、外から読むと見落とす。T-208 の recordPractice を T-211 で fight も記録する形にした）。
// practice の auto は止まったリールの data-auto。fight の data-auto・data-stop は名前に入る
const recordFlow = (browser) => browser.evaluate(() => {
  const app = document.getElementById('app');
  const log = [];
  const t0 = performance.now();
  const note = () => {
    const screen = app.getAttribute('data-screen');
    const cur = globalThis.Dopa.ui.game.current();
    let step = '-';
    let auto = false;
    if (screen === 'practice') {
      const pr = app.querySelector('.pr[data-step]');
      step = pr ? pr.getAttribute('data-step') : '-';
      auto = !!(pr && pr.hasAttribute('data-auto'));
    } else if (screen === 'fight') {
      const fi = app.querySelector('.fi');
      step = !fi ? '-' : fi.hasAttribute('data-auto') ? 'auto' : fi.hasAttribute('data-stop') ? 'stop' : 'still';
    } else if (screen === 'injury') {
      const nt = app.querySelector('[data-injury-form]'); // T-213：怪我の知らせの形（notice・stop）
      step = nt ? nt.getAttribute('data-injury-form') : '-';
    }
    const name = `${screen || `unknown:${app.getAttribute('data-screen-unknown')}`}:${step}`;
    const term = cur && cur.view && cur.view.boxer ? cur.view.boxer.term : null;
    const fought = !!(cur && (cur.events || []).some((e) => e.type === 'fightStarted'));
    const lastOne = log[log.length - 1];
    if (!lastOne || lastOne.name !== name || lastOne.term !== term) log.push({ name, term, fought, auto, at: Math.round(performance.now() - t0) });
  };
  note();
  new MutationObserver(note).observe(app, { attributes: true, childList: true, subtree: true });
  window.__dopaFlow = log;
  return true;
});
const readFlow = (browser) => browser.evaluate(() => window.__dopaFlow.slice());
// 記録の最後が test(最後の1件) を満たすまで待つ（timeoutMs まで）
async function waitFlow(browser, test, timeoutMs) {
  const until = Date.now() + timeoutMs;
  let log = await readFlow(browser);
  while (!test(log[log.length - 1]) && Date.now() < until) {
    await pause(50);
    log = await readFlow(browser);
  }
  return log;
}
const names = (log) => log.map((x) => `${x.name}@${x.term}`);

async function openPractice(app, browser, query) {
  await app.open(`${PAGE}?${query}`);
  await waitReady(browser);
  return readPractice(browser);
}

// T-208 の完了条件2・6【動き】（見本 practice：高1春、スピンの前）：リールは config.reelRows の並びで7本、まだ止まっていない。
// 「スピン」を1回押すと、止まったリール（data-step="stopped"、7本とも役の格 data-tier、data-auto）が出て、view.boxer.term が1つ進む。
// 止まったリールを見せている途中に押すと、待たずに先へ進み、term は1つ進んだまま（スピンはかからない）。
// T-211 から、高1春は試合（アマの大会）のある期なので、進む先は fight（data-auto）。次の期の practice へは fight が進める（flow fight one tap）。
// そのあと練習の待ち時間が過ぎても、もう一度は進まない（二重に進まない）。表示を長くするため、待ち時間を10倍にする
test('flow practice spin', async ({ app, browser }) => {
  const net = await guard(browser);
  const p0 = await openPractice(app, browser, 'screen=practice');
  expect.soft({ screen: p0.screen, phase: p0.phase, term: p0.term, step: p0.step, auto: p0.auto, tiers: p0.tiers, primary: p0.primary }, '開いた画面（高1春、スピンの前）').toEqual({
    screen: 'practice', phase: 'term', term: 0, step: 'ready', auto: false, tiers: [], primary: 'spin',
  });
  expect.soft(p0.rows, 'リールの並び（config.reelRows）').toEqual(p0.wantRows);
  expect.soft(p0.rows.flat().length, 'リールの数').toBe(p0.reels);
  await setScale(browser, 10);
  const ms = await browser.evaluate(() => globalThis.Dopa.ui.timing.wait('practice'));

  // 1回目：スピン → 止まったリール。term が1つ進む
  await tap(browser, '#app [data-primary][data-action="spin"]', '「スピン」');
  const p1 = await readPractice(browser);
  expect.soft({ screen: p1.screen, step: p1.step, auto: p1.auto, term: p1.term, primary: p1.primary }, '「スピン」を押した直後').toEqual({
    screen: 'practice', step: 'stopped', auto: true, term: p0.term + 1, primary: 'spin',
  });
  expect.soft(p1.tiers.length, '止まったリールの数').toBe(p1.reels);
  expect.soft(p1.tiers.filter((t) => !p1.tierKeys.includes(t)), '知らない役の格').toEqual([]);
  expect.soft(p1.rows, '止まったリールの並び（config.reelRows）').toEqual(p1.wantRows);

  // 2回目（表示の途中）：待たずに試合の fight へ。term はそのまま
  await recordFlow(browser);
  await tap(browser, '#app [data-primary][data-action="spin"]', '止まったリールを見せている途中の「スピン」');
  const p2 = await readFight(browser);
  const log = await readFlow(browser);
  const left = log.find((x) => x.name.startsWith('fight'));
  expect.soft({ screen: p2.screen, phase: p2.phase, fight: p2.fight, auto: p2.auto, term: p2.term }, '表示の途中で押したあと（アマの大会の fight）').toEqual({
    screen: 'fight', phase: 'term', fight: 'amateur', auto: true, term: p0.term + 1,
  });
  expect.soft(left && left.at < ms / 2, `表示の途中で押してから進むまで ${left && left.at}ms（待ち時間 ${ms}ms を待っている）`).toBe(true);

  // 練習の待ち時間が過ぎても、もう一度は進まない（fight の待ち時間は10倍でもっと長いので、fight のまま）
  await pause(ms + 400);
  const p3 = await readFight(browser);
  expect.soft({ screen: p3.screen, term: p3.term, same: p3.html === p2.html }, `練習の待ち時間（${ms}ms）が過ぎたあと（二重に進まない）`).toEqual({
    screen: 'fight', term: p0.term + 1, same: true,
  });
  expect.soft(names(await readFlow(browser)), '押してからの移り変わり').toEqual([`practice:stopped@${p0.term + 1}`, `fight:auto@${p0.term + 1}`]);
  const now = await look(browser);
  expect.soft([...now.problems, ...net]).toEqual([]);
});

// T-208 の完了条件6【動き】：続けて押しても二重に進まない。ページの中で同じボタンを続けて2回 click する（2回目は、1回目で
// 描き変わる前のボタン）。スピンの前で2回 → 止まったリールで term は1つだけ進む。止まったリールで2回 → 先（T-211 から、高1春は
// アマの大会の fight）へ1回だけ進み、term はそのまま（2回目でスピンがかからない。2回目のあとも game.current() が同じ）
test('flow practice double', async ({ app, browser }) => {
  const net = await guard(browser);
  const p0 = await openPractice(app, browser, 'screen=practice');
  await setScale(browser, 100); // 自動で進ませない
  const twice = () => browser.evaluate(() => {
    const g = globalThis.Dopa.ui.game;
    const b = document.querySelector('#app [data-primary][data-action="spin"]');
    b.click();
    const after = g.current();
    b.click();
    return after === g.current();
  });
  expect.soft(await twice(), 'スピンの前で続けて2回押したとき、2回目で描き直した').toBe(true);
  await pause(300);
  const p1 = await readPractice(browser);
  expect.soft({ screen: p1.screen, step: p1.step, term: p1.term, tiers: p1.tiers.length }, 'スピンの前で続けて2回押したあと').toEqual({
    screen: 'practice', step: 'stopped', term: p0.term + 1, tiers: p1.reels,
  });
  expect.soft(await twice(), '止まったリールで続けて2回押したとき、2回目で描き直した').toBe(true);
  await pause(300);
  const p2 = await readFight(browser);
  expect.soft({ screen: p2.screen, phase: p2.phase, fight: p2.fight, term: p2.term }, '止まったリールで続けて2回押したあと（アマの大会の fight）').toEqual({
    screen: 'fight', phase: 'term', fight: 'amateur', term: p0.term + 1,
  });
  const now = await look(browser);
  expect.soft([...now.problems, ...net]).toEqual([]);
});

// T-208 の完了条件6・7【動き】：進行で出た止まったリールは、タップなしで次の期へ進む（1期＝1タップ）。
// T-211 から、高1春〜の高校の期は試合（アマの大会）のある期なので、止まったリールのあとに fight（data-auto）を挟んで次の期へ進む。
// (1) 待ち時間0（setScale(0)）：「スピン」を3回（毎回、次の期の ready を待ってから）押すと、毎回 stopped（data-auto）→ fight（data-auto）→ ready と移り、
//     term が1つずつ進む（押すのは1期に1回だけ）
// (2) 動きを減らす設定（e2e の環境は reducedMotion: 'reduce'）・倍率1：止まったリールが、Dopa.ui.timing.wait('practice') ミリ秒ほど
//     出てから、押さずに fight へ。早すぎず、遅すぎない（待ち時間＋2秒以内）。fight の長さは flow fight auto が見る。進むのは1回だけ
// (3) 動きを減らさない設定（emulateMedia で no-preference）：wait('practice') が (2) より長く、止まったリールもその長さほど出る
// M4（T-401。T-402 の検証の回で直した）：止まったリールの画面は、リールの演出（場面 reels、ゾーンに入る期は zone も）が終わってから
// 待ち時間 practice を数える。出ていた長さは「practice＋reels（ゾーンの期は＋zone）」から +2秒以内（動きを減らす設定では reels・zone が 0）。
// 期にゾーンが入るかは、スピンの前にエンジンの apply でその期のイベント（zoneEnter）を先に読む（Dopa.engine は純粋な関数）
const fxWaitOfSpin = (browser) => browser.evaluate(() => {
  const D = globalThis.Dopa;
  const cur = D.ui.game.current();
  const spin = cur.actions.find((a) => a.type === 'spin');
  const evs = spin ? D.engine.apply(cur.state, spin).events : [];
  const zone = evs.some((e) => e.type === 'zoneEnter');
  return { reels: D.ui.timing.wait('reels'), zone: zone ? D.ui.timing.wait('zone') : 0, zoneEnter: zone };
});
async function autoOnce(browser, where) {
  const ms = await browser.evaluate(() => globalThis.Dopa.ui.timing.wait('practice'));
  const fms = await browser.evaluate(() => globalThis.Dopa.ui.timing.wait('fight'));
  const fx = await fxWaitOfSpin(browser);
  const want = ms + fx.reels + fx.zone;
  const p0 = await readPractice(browser);
  await recordFlow(browser);
  await browser.locator('#app [data-primary][data-action="spin"]').tap();
  const log = await waitFlow(browser, (x) => x.name === 'practice:ready' && x.term === p0.term + 1, want + fms + 5_000);
  const shown = log.find((x) => x.name === 'practice:stopped');
  const left = log.find((x) => x.name === 'fight:auto' && x.term === p0.term + 1);
  const stay = shown && left ? left.at - shown.at : null;
  expect.soft(names(log), `${where}：押さずに通った所`).toEqual([`practice:ready@${p0.term}`, `practice:stopped@${p0.term + 1}`, `fight:auto@${p0.term + 1}`, `practice:ready@${p0.term + 1}`]);
  expect.soft(shown && shown.auto, `${where}：止まったリールに data-auto が立っていない`).toBe(true);
  expect.soft(stay !== null && stay >= want - 50 && stay <= want + 2_000, `${where}：止まったリールが出ていた長さ ${stay}ms（practice ${ms}ms＋reels ${fx.reels}ms＋zone ${fx.zone}ms＝${want}ms から +2秒以内のはず）`).toBe(true);
  return { ms, term: p0.term, fx };
}

test('flow practice auto', async ({ app, browser }) => {
  const net = await guard(browser);
  const problems = [];
  // (1) 待ち時間0：1期＝1タップ
  const p0 = await openPractice(app, browser, 'screen=practice');
  await setScale(browser, 0);
  await recordFlow(browser);
  for (let i = 1; i <= 3; i++) {
    // T-404 から「スピン」は押し始め（pointerdown）で回り、指を離すまでは押しっぱなし。待ち時間0のまま tap すると、WebKit では
    // pointerdown から pointerup までのあいだ（T-408 の検証の回の全部の回しで、1回目の tap が 260ms かかった）に止まったリールと
    // アマの大会が進み切り、次の期の練習で押しっぱなしとして続けて回る（3回押して spin 4回。D-118 のとおりの動き）。
    // through.e2e.mjs の press と同じく、押すあいだだけ倍率を 1 にして、指を離してから 0 に戻す。確かめること（1回押して1期）は変えない
    await setScale(browser, 1);
    await browser.locator('#app [data-primary][data-action="spin"]').tap();
    await setScale(browser, 0);
    await waitFlow(browser, (x) => x.name === 'practice:ready' && x.term === p0.term + i, WAIT_MS);
  }
  const log0 = await readFlow(browser);
  const want = [`practice:ready@${p0.term}`];
  for (let i = 1; i <= 3; i++) want.push(`practice:stopped@${p0.term + i}`, `fight:auto@${p0.term + i}`, `practice:ready@${p0.term + i}`);
  expect.soft(names(log0), '待ち時間0：「スピン」を3回押して通った所').toEqual(want);
  expect.soft(log0.filter((x) => x.name === 'practice:stopped').every((x) => x.auto), '待ち時間0：止まったリールに data-auto が立っていない').toBe(true);
  problems.push(...(await look(browser)).problems);

  // (2) 動きを減らす設定・倍率1
  await openPractice(app, browser, 'screen=practice');
  const reduce = await browser.evaluate(() => ({ media: matchMedia('(prefers-reduced-motion: reduce)').matches, reduced: globalThis.Dopa.ui.timing.reduced(), scale: globalThis.Dopa.ui.timing.scale() }));
  expect.soft(reduce, '動きを減らす設定の環境').toEqual({ media: true, reduced: true, scale: 1 });
  const short = await autoOnce(browser, '動きを減らす設定');
  await pause(short.ms + 300); // 進んだあとに、もう一度進まない
  const p2 = await readPractice(browser);
  expect.soft({ screen: p2.screen, step: p2.step, term: p2.term }, '動きを減らす設定：着いたあと（二重に進まない）').toEqual({ screen: 'practice', step: 'ready', term: short.term + 1 });
  problems.push(...(await look(browser)).problems);

  // (3) 動きを減らさない設定
  await browser.emulateMedia({ reducedMotion: 'no-preference' });
  await openPractice(app, browser, 'screen=practice');
  const full = await browser.evaluate(() => ({ media: matchMedia('(prefers-reduced-motion: reduce)').matches, reduced: globalThis.Dopa.ui.timing.reduced() }));
  expect.soft(full, '動きを減らさない設定に切り替えたあと').toEqual({ media: false, reduced: false });
  const long = await autoOnce(browser, '動きを減らさない設定');
  expect.soft(short.ms > 0 && short.ms < long.ms, `動きを減らす設定の待ち時間 ${short.ms}ms が、減らさない設定の ${long.ms}ms より短くない`).toBe(true);
  problems.push(...(await look(browser)).problems);
  expect.soft([...problems, ...net]).toEqual([]);
});

// T-208 の完了条件6・K3（見本 practice・practice:stopped）：?screen= で開いた practice は進まない
// （data-auto がなく、待ち時間より長く待っても画面が変わらない）。practice:stopped は止まったリール7本、伸び×の数がある
const PRACTICE_PRESETS = [
  { query: 'screen=practice', step: 'ready', stopped: false },
  { query: 'screen=practice&preset=stopped', step: 'stopped', stopped: true },
];
test('flow practice still', async ({ app, browser }) => {
  const net = await guard(browser);
  const problems = [];
  for (const t of PRACTICE_PRESETS) {
    const p0 = await openPractice(app, browser, t.query);
    const ms = await browser.evaluate(() => globalThis.Dopa.ui.timing.wait('practice'));
    expect.soft({ screen: p0.screen, phase: p0.phase, step: p0.step, auto: p0.auto, tiers: p0.tiers.length }, `${t.query}：開いた画面`).toEqual({
      screen: 'practice', phase: 'term', step: t.step, auto: false, tiers: t.stopped ? p0.reels : 0,
    });
    await pause(ms + 400);
    const p1 = await readPractice(browser);
    expect.soft({ screen: p1.screen, step: p1.step, term: p1.term, same: p1.html === p0.html }, `${t.query}：待ち時間（${ms}ms）より長く待ったあと`).toEqual({
      screen: 'practice', step: t.step, term: p0.term, same: true,
    });
    problems.push(...(await look(browser)).problems);
  }
  expect.soft([...problems, ...net]).toEqual([]);
});

// ---- T-209 練習（2）：「自分でやめる」----

// 「自分でやめる」の目印と大きさ、帯の高さ、エンジンの状態を読む
const readQuit = (browser) => browser.evaluate(() => {
  const app = document.getElementById('app');
  const cur = globalThis.Dopa.ui.game.current();
  const pr = app.querySelector('.pr[data-step]');
  const btn = app.querySelector('[data-action="quit"]');
  const band = app.querySelector('[data-band]');
  const spin = app.querySelector('[data-primary]');
  const box = (n) => {
    if (!n) return null;
    const r = n.getBoundingClientRect();
    return { top: Math.round(r.top), bottom: Math.round(r.bottom), width: Math.round(r.width * 10) / 10, height: Math.round(r.height * 10) / 10 };
  };
  return {
    screen: app.getAttribute('data-screen'),
    unknown: app.getAttribute('data-screen-unknown'),
    phase: cur ? cur.state.phase : null,
    ending: cur ? cur.state.ending || null : null,
    term: cur && cur.view && cur.view.boxer ? cur.view.boxer.term : null,
    step: pr ? pr.getAttribute('data-step') : null,
    canQuit: !!(cur && (cur.actions || []).some((a) => a.type === 'quit')),
    quit: btn ? {
      text: btn.textContent.trim(),
      armed: btn.hasAttribute('data-armed'),
      confirm: btn.hasAttribute('data-confirm'),
      primary: btn.hasAttribute('data-primary'),
      top: !!btn.closest('[data-band] [data-top-actions]'),
      box: box(btn),
    } : null,
    band: box(band),
    spin: box(spin),
    primary: spin ? spin.getAttribute('data-action') : null,
    hscroll: document.documentElement.scrollWidth > innerWidth,
    html: app.outerHTML,
  };
});

// T-209 の完了条件5【動き】（見本 practice:ranker：自分でやめられる国内ランカー、スピンの前）：「自分でやめる」は上の段（帯の1行目）にあり、
// 主ボタンではなく2回押し（data-confirm）。1回目で構え（data-armed）、文字が「本当にやめる」に替わり、画面は practice のまま
// （term も局面も変わらない。ボタンの幅・高さと帯の高さも変わらない）。構えたままもう一度押すと、引退（state.ending が quit）して
// 結果カード（T-215 までは「準備中」の result）へ進む。進んだあと待っても、ほかへは進まない
test('flow practice quit', async ({ app, browser }) => {
  const net = await guard(browser);
  await app.open(`${PAGE}?screen=practice&preset=ranker`);
  await waitReady(browser);
  const q0 = await readQuit(browser);
  expect.soft({ screen: q0.screen, phase: q0.phase, step: q0.step, canQuit: q0.canQuit, primary: q0.primary }, '開いた画面（practice:ranker）').toEqual({
    screen: 'practice', phase: 'term', step: 'ready', canQuit: true, primary: 'spin',
  });
  expect.soft(q0.quit && { text: q0.quit.text, armed: q0.quit.armed, confirm: q0.quit.confirm, primary: q0.quit.primary, top: q0.quit.top }, '構える前の「自分でやめる」').toEqual({
    text: '自分でやめる', armed: false, confirm: true, primary: false, top: true,
  });
  expect.soft(!!(q0.quit && q0.spin) && q0.quit.box.bottom <= q0.spin.top, '「自分でやめる」がスピンより上にない').toBe(true);

  // 1回目：構えるだけ
  await tap(browser, '#app [data-action="quit"]', '「自分でやめる」（1回目）');
  const q1 = await readQuit(browser);
  expect.soft({ screen: q1.screen, unknown: q1.unknown, phase: q1.phase, ending: q1.ending, term: q1.term, step: q1.step }, '1回目を押したあと（practice のまま）').toEqual({
    screen: 'practice', unknown: null, phase: 'term', ending: null, term: q0.term, step: 'ready',
  });
  expect.soft(q1.quit && { text: q1.quit.text, armed: q1.quit.armed }, '1回目を押したあとの「自分でやめる」').toEqual({ text: '本当にやめる', armed: true });
  expect.soft(q1.quit && { width: q1.quit.box.width, height: q1.quit.box.height, band: q1.band.height }, '構えてもボタンの幅・高さと帯の高さが変わらない').toEqual(
    q0.quit && { width: q0.quit.box.width, height: q0.quit.box.height, band: q0.band.height },
  );

  // 2回目：引退して結果カード（result。勇退ではないので honor を挟まない）へ
  await tap(browser, '#app [data-action="quit"][data-armed]', '「本当にやめる」（2回目）');
  const q2 = await readQuit(browser);
  expect.soft({ screen: q2.screen, unknown: q2.unknown, phase: q2.phase, ending: q2.ending, quit: q2.quit, hscroll: q2.hscroll }, '2回目を押したあと').toEqual({
    screen: 'result', unknown: null, phase: 'result', ending: 'quit', quit: null, hscroll: false,
  });
  expect.soft((await readResult(browser)).bad, '自分でやめたあとの結果カードの中身（view.result のまま）').toEqual([]);
  await pause(1_000);
  const q3 = await readQuit(browser);
  expect.soft({ screen: q3.screen, same: q3.html === q2.html }, '結果カードに着いたあと（ほかへ進まない）').toEqual({ screen: 'result', same: true });
  const now = await look(browser);
  expect.soft([...now.problems, ...net]).toEqual([]);
});

// T-209 の完了条件5【動き】：構えたあと、同じボタンをページの中で続けて2回 click しても（2回目は、1回目で描き変わる前のボタン）、
// 引退は1回だけ（結果カードに着き、例外や拒否が出ない）
test('flow practice quit double', async ({ app, browser }) => {
  const net = await guard(browser);
  await app.open(`${PAGE}?screen=practice&preset=ranker`);
  await waitReady(browser);
  await tap(browser, '#app [data-action="quit"]', '「自分でやめる」（1回目）');
  const rejected = await browser.evaluate(() => {
    const g = globalThis.Dopa.ui.game;
    const b = document.querySelector('#app [data-action="quit"][data-armed]');
    b.click();
    const after = g.current();
    b.click();
    const again = g.current();
    // 2回目で同じ状態のまま（新しく act していない）
    return { same: after === again, events: (again.events || []).filter((e) => e.type === 'retired' || e.type === 'rejected').map((e) => e.type) };
  });
  await pause(300);
  const q = await readQuit(browser);
  expect.soft({ screen: q.screen, unknown: q.unknown, phase: q.phase, ending: q.ending }, '構えたあと続けて2回押したあと').toEqual({ screen: 'result', unknown: null, phase: 'result', ending: 'quit' });
  expect.soft(rejected, '2回目の click で、もう一度 act していない（引退のイベントは1つ、拒否なし）').toEqual({ same: true, events: ['retired'] });
  const now = await look(browser);
  expect.soft([...now.problems, ...net]).toEqual([]);
});

// T-209 の完了条件5：「自分でやめる」は actions に quit があり、止まったリールを見せていないときだけ出る。
// 見本ごとに、quit が actions にあるか（canQuit）と、出ているか（shown）を確かめる。
// practice（高1春、高校）と practice:stopped（ランク外で前の試合に勝った）は quit がないので出ない。
// practice:decline は自分でやめられるが、止まったリールの見本なので出ない
const QUIT_PRESETS = [
  { query: 'screen=practice', step: 'ready', canQuit: false, shown: false },
  { query: 'screen=practice&preset=stopped', step: 'stopped', canQuit: false, shown: false },
  { query: 'screen=practice&preset=ranker', step: 'ready', canQuit: true, shown: true },
  { query: 'screen=practice&preset=champion', step: 'ready', canQuit: true, shown: true },
  { query: 'screen=practice&preset=undefeated', step: 'ready', canQuit: true, shown: true },
  { query: 'screen=practice&preset=decline', step: 'stopped', canQuit: true, shown: false },
  { query: 'screen=practice&preset=hurt', step: 'ready', canQuit: true, shown: true },
];
test('flow practice quit shown', async ({ app, browser }) => {
  const net = await guard(browser);
  const problems = [];
  for (const t of QUIT_PRESETS) {
    await app.open(`${PAGE}?${t.query}`);
    await waitReady(browser);
    const q = await readQuit(browser);
    expect.soft({ screen: q.screen, step: q.step, canQuit: q.canQuit, shown: !!q.quit }, t.query).toEqual({ screen: 'practice', step: t.step, canQuit: t.canQuit, shown: t.shown });
    problems.push(...(await look(browser)).problems);
  }
  expect.soft([...problems, ...net]).toEqual([]);
});

// T-209 の完了条件5：進行で止まったリールを見せているあいだ（data-step="stopped"）は「自分でやめる」を出さない。
// 見本は practice:undefeated（自分でやめられ、主ボタンで押し進めても数期のあいだ練習が続く）。
// (1) 待ち時間を100倍にして止まったリールに留め、actions に quit があるのに出ていないことを見る。主ボタンで次の期へ進むと、また出る
//     （T-211 から、試合のある期は止まったリールのあとに fight を挟むので、fight の「次へ」も押して次の期へ進む）
// (2) 待ち時間0（setScale(0)）：「スピン」を3回押すあいだの移り変わりを、ページの中で全部記録し、止まったリールのときに
//     一度も「自分でやめる」がなかったこと、スピンの前（ready）では actions の quit のとおりに出ていたことを見る
test('flow practice quit stopped', async ({ app, browser }) => {
  const net = await guard(browser);
  await app.open(`${PAGE}?screen=practice&preset=undefeated`);
  await waitReady(browser);
  await setScale(browser, 100);
  await tap(browser, '#app [data-primary][data-action="spin"]', '「スピン」');
  const s1 = await readQuit(browser);
  expect.soft({ screen: s1.screen, step: s1.step, canQuit: s1.canQuit, shown: !!s1.quit }, '止まったリール（待ち時間100倍）').toEqual({ screen: 'practice', step: 'stopped', canQuit: true, shown: false });
  await tap(browser, '#app [data-primary][data-action="spin"]', '止まったリールの「スピン」');
  const sf = await readQuit(browser);
  expect.soft({ screen: sf.screen, shown: !!sf.quit }, '止まったリールのあと（試合のある期の fight）').toEqual({ screen: 'fight', shown: false });
  if (sf.screen === 'fight') await tap(browser, '#app [data-primary][data-action="next"]', 'fight の「次へ」');
  const s2 = await readQuit(browser);
  expect.soft({ screen: s2.screen, step: s2.step, canQuit: s2.canQuit, shown: !!s2.quit }, '次の期のスピンの前').toEqual({ screen: 'practice', step: 'ready', canQuit: true, shown: true });

  // (2) 待ち時間0
  await app.open(`${PAGE}?screen=practice&preset=undefeated`);
  await waitReady(browser);
  await setScale(browser, 0);
  await browser.evaluate(() => {
    const app = document.getElementById('app');
    const log = [];
    const note = () => {
      const pr = app.querySelector('.pr[data-step]');
      const cur = globalThis.Dopa.ui.game.current();
      log.push({
        screen: app.getAttribute('data-screen') || `unknown:${app.getAttribute('data-screen-unknown')}`,
        step: pr ? pr.getAttribute('data-step') : null,
        term: cur && cur.view && cur.view.boxer ? cur.view.boxer.term : null,
        canQuit: !!(cur && (cur.actions || []).some((a) => a.type === 'quit')),
        quit: !!app.querySelector('[data-action="quit"]'),
      });
    };
    note();
    new MutationObserver(note).observe(app, { attributes: true, childList: true, subtree: true });
    window.__dopaQuit = log;
    return true;
  });
  const term0 = (await readQuit(browser)).term;
  for (let i = 1; i <= 3; i++) {
    const cur = await readQuit(browser);
    if (cur.screen !== 'practice' || cur.step !== 'ready') break;
    await browser.locator('#app [data-primary][data-action="spin"]').tap();
    const until = Date.now() + WAIT_MS;
    let q = await readQuit(browser);
    // fight（T-211。試合のある期の止まったリールのあと）は、待ち時間0で通り過ぎるのを待つ
    while (!((q.screen !== 'practice' && q.screen !== 'fight') || (q.screen === 'practice' && q.step === 'ready' && q.term === term0 + i)) && Date.now() < until) {
      await pause(50);
      q = await readQuit(browser);
    }
  }
  const log = await browser.evaluate(() => window.__dopaQuit.slice());
  const stopped = log.filter((x) => x.screen === 'practice' && x.step === 'stopped');
  const ready = log.filter((x) => x.screen === 'practice' && x.step === 'ready');
  expect.soft(stopped.length > 0 && stopped.some((x) => x.canQuit), '待ち時間0：quit のある止まったリールを記録できていない').toBe(true);
  expect.soft(stopped.filter((x) => x.quit), '待ち時間0：止まったリールなのに「自分でやめる」が出ていた').toEqual([]);
  expect.soft(ready.filter((x) => x.quit !== x.canQuit), '待ち時間0：スピンの前で「自分でやめる」が actions の quit と食い違う').toEqual([]);
  const now = await look(browser);
  expect.soft([...now.problems, ...net]).toEqual([]);
});

// T-209：主ボタンだけを押し続けても「自分でやめる」は押されない。自分でやめられる見本（スピンの前の4つ）から始め、
// それぞれ主ボタンを押し続けて「準備中」か上限まで進む。「自分でやめる」は出ているが、構えず、主ボタンにならず、引退しない
// （どの見本も、数期で、まだ画面のない局面の「準備中」に着くか、40回の上限で止まる。T-214 から、勧告を3回断った見本は結果カード〔T-215 から本物の画面〕に着く）
const QUIT_WALKS = ['ranker', 'champion', 'undefeated', 'hurt'];
test('flow primary from quit presets', async ({ app, browser }) => {
  const net = await guard(browser);
  const problems = [];
  let seen = 0;
  for (const preset of QUIT_WALKS) {
    await app.open(`${PAGE}?screen=practice&preset=${preset}`);
    await waitReady(browser);
    await setScale(browser, 100);
    const r = await walkFrom(browser, await look(browser), 40);
    const where = `${preset}（押した順：${r.steps.join(' → ')}、着いた所：${r.end.screen || `unknown:${r.end.unknown}`}）`;
    expect.soft(r.trouble.filter((x) => !x.includes('結果カードに着かない')), where).toEqual([]);
    expect.soft({ armed: r.quits.armed, primary: r.quits.primary, quit: r.end.ending === 'quit' }, `${where}：主ボタンだけを押したときの「自分でやめる」`).toEqual({ armed: 0, primary: 0, quit: false });
    // T-214 から、主ボタン（断って続ける）で勧告を3回断ると結果カード（ジムを離れた）に着くことがある（見本 undefeated）。
    // 着いたのは、そのときだけ（rule214：結果カードの手前が advice の last の形で、引退の形が gymLeft）。年齢上限は40回では届かない
    expect.soft(r.end.screen === 'result' ? r.end.ending : null, `${where}：結果カードに着いたときの引退の形`).toBe(r.end.screen === 'result' ? 'gymLeft' : null);
    expect.soft(r.end.unknown, `${where}：「準備中」に着いた`).toBe(null);
    expect.soft(r.bad214, `${where}：titlechoice・advice の中身`).toEqual([]);
    expect.soft(rule214(r), `${where}：titlechoice・advice のあとの移り方`).toEqual([]);
    expect.soft({ armed: r.uppers.armed, primary: r.uppers.primary }, `${where}：主ボタンだけを押したときの上の段のボタン`).toEqual({ armed: 0, primary: 0 });
    // T-210：主ボタンだけでは伸びの内訳を開かない
    expect.soft({ open: r.details.open, primary: r.details.primary }, `${where}：主ボタンだけを押したときの伸びの内訳`).toEqual({ open: 0, primary: 0 });
    // T-213：怪我の知らせの出方（重い怪我は notice、軽い怪我では出さない）。主ボタンだけでは「移籍する」を押さない
    expect.soft(injuryRule(r), `${where}：怪我の知らせの出方`).toEqual([]);
    expect.soft({ armed: r.transfers.armed, primary: r.transfers.primary }, `${where}：主ボタンだけを押したときの「移籍する」`).toEqual({ armed: 0, primary: 0 });
    seen += r.quits.seen;
    problems.push(...(await look(browser)).problems);
  }
  expect.soft(seen >= QUIT_WALKS.length, `「自分でやめる」が出ていた回数 ${seen}（見本ごとに1回以上のはず。確かめになっていない）`).toBe(true);
  expect.soft([...problems, ...net]).toEqual([]);
});

// ---- T-210 練習（3）：伸びの内訳 ----

// 伸びの内訳の目印と、エンジンの状態を読む
const readDetail = (browser) => browser.evaluate(() => {
  const app = document.getElementById('app');
  const cur = globalThis.Dopa.ui.game.current();
  const pr = app.querySelector('.pr[data-step]');
  const b = app.querySelector('button[data-boost]');
  const d = app.querySelector('[data-detail]');
  const close = app.querySelector('[data-detail] [data-action="close-detail"]');
  const shown = (n) => {
    if (!n) return false;
    const s = getComputedStyle(n);
    const r = n.getBoundingClientRect();
    return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0;
  };
  return {
    screen: app.getAttribute('data-screen'),
    unknown: app.getAttribute('data-screen-unknown'),
    phase: cur ? cur.state.phase : null,
    term: cur && cur.view && cur.view.boxer ? cur.view.boxer.term : null,
    step: pr ? pr.getAttribute('data-step') : null,
    auto: !!(pr && pr.hasAttribute('data-auto')),
    // 「伸び×」のボタン（data-action="detail"）と、その aria-expanded・主ボタンでないこと
    button: b ? { action: b.getAttribute('data-action'), expanded: b.getAttribute('aria-expanded'), primary: b.hasAttribute('data-primary') } : null,
    // 内訳：hidden か、実際に見えているか、行（data-part）、合計、閉じるボタン
    panel: d ? { hidden: d.hidden, shown: shown(d), parts: Array.from(d.querySelectorAll('[data-part]')).map((n) => n.getAttribute('data-part')), total: !!d.querySelector('[data-part-total]'), close: shown(close) } : null,
    open: !!(pr && pr.hasAttribute('data-detail-open')),
    primary: (() => {
      const p = app.querySelectorAll('[data-primary]');
      return p.length === 1 ? p[0].getAttribute('data-action') : `${p.length}個`;
    })(),
  };
});

// 開閉の状態だけを取り出す（開いているとき：hidden がなく見えていて、aria-expanded が true、.pr に data-detail-open）
const openState = (d) => ({ expanded: d.button && d.button.expanded, hidden: d.panel && d.panel.hidden, shown: d.panel && d.panel.shown, open: d.open });
const OPEN = { expanded: 'true', hidden: false, shown: true, open: true };
const CLOSED = { expanded: 'false', hidden: true, shown: false, open: false };

// T-210 の完了条件3【動き】（見本 practice:detail：内訳を開いたところ。スピンの前で、前の期の結果が残っている）：
// 開いた状態で開く（内訳の行・合計・閉じるボタンが見えている）。「伸び×」を押すと閉じ、もう一度押すと開き、「閉じる」で閉じる。
// どの操作でも、画面は practice のまま、data-step・局面・term は変わらない（エンジンを進めない）。「伸び×」は主ボタンにならず、主ボタンはスピンのまま
test('flow practice detail toggle', async ({ app, browser }) => {
  const net = await guard(browser);
  await app.open(`${PAGE}?screen=practice&preset=detail`);
  await waitReady(browser);
  const d0 = await readDetail(browser);
  const same = (d) => ({ screen: d.screen, unknown: d.unknown, phase: d.phase, term: d.term, step: d.step, auto: d.auto, primary: d.primary });
  const keep = { screen: 'practice', unknown: null, phase: 'term', term: d0.term, step: 'ready', auto: false, primary: 'spin' };
  expect.soft(same(d0), '開いた画面（practice:detail）').toEqual(keep);
  expect.soft(d0.button && { action: d0.button.action, primary: d0.button.primary }, '「伸び×」のボタン').toEqual({ action: 'detail', primary: false });
  expect.soft(openState(d0), '開いた直後（内訳が開いている）').toEqual(OPEN);
  expect.soft(d0.panel && { rows: d0.panel.parts.length >= 5, total: d0.panel.total, close: d0.panel.close }, '内訳の行（5行以上）・合計・閉じるボタン').toEqual({ rows: true, total: true, close: true });

  await browser.locator('#app button[data-boost]').tap();
  const d1 = await readDetail(browser);
  expect.soft(openState(d1), '「伸び×」を押したあと（閉じる）').toEqual(CLOSED);
  expect.soft(same(d1), '「伸び×」を押したあとも practice のまま').toEqual(keep);

  await browser.locator('#app button[data-boost]').tap();
  const d2 = await readDetail(browser);
  expect.soft(openState(d2), 'もう一度「伸び×」を押したあと（開く）').toEqual(OPEN);
  expect.soft(d2.panel && d2.panel.parts, 'もう一度開いた内訳の行が、はじめと同じ').toEqual(d0.panel && d0.panel.parts);
  expect.soft(same(d2), 'もう一度押したあとも practice のまま').toEqual(keep);

  await browser.locator('#app [data-detail] [data-action="close-detail"]').tap();
  const d3 = await readDetail(browser);
  expect.soft(openState(d3), '「閉じる」を押したあと').toEqual(CLOSED);
  expect.soft(same(d3), '「閉じる」を押したあとも practice のまま').toEqual(keep);
  const now = await look(browser);
  expect.soft([...now.problems, ...net]).toEqual([]);
});

// T-210 の完了条件3【動き】（見本 practice：高1春）：スピンの前（前の期の結果がない）は「伸び×」は押せない（ボタンでなく、内訳もない）。
// スピンを押すと「伸び×」が押せるボタンになり、内訳は閉じている。成長型が判明する前なので、開くと成長型の行がある（「？」の行）
test('flow practice detail before spin', async ({ app, browser }) => {
  const net = await guard(browser);
  await app.open(`${PAGE}?screen=practice`);
  await waitReady(browser);
  const d0 = await readDetail(browser);
  expect.soft({ step: d0.step, button: d0.button, panel: d0.panel, open: d0.open }, '高1春のスピンの前').toEqual({ step: 'ready', button: null, panel: null, open: false });
  await setScale(browser, 100); // 自動で進ませない
  await tap(browser, '#app [data-primary][data-action="spin"]', '「スピン」');
  const d1 = await readDetail(browser);
  expect.soft({ step: d1.step, auto: d1.auto, button: d1.button && d1.button.action, ...openState(d1) }, 'スピンの直後').toEqual({ step: 'stopped', auto: true, button: 'detail', ...CLOSED });
  await browser.locator('#app button[data-boost]').tap();
  const d2 = await readDetail(browser);
  expect.soft(openState(d2), 'スピンの直後に「伸び×」を押したあと').toEqual(OPEN);
  expect.soft(d2.panel && d2.panel.parts.includes('growthType'), `成長型が判明する前の内訳に成長型の行がない（行：${d2.panel && d2.panel.parts.join('・')}）`).toBe(true);
  const now = await look(browser);
  expect.soft([...now.problems, ...net]).toEqual([]);
});

// T-210 の完了条件3【動き】：進行で描いた止まったリール（タップなしで次へ進むところ）で内訳を開くと、自動で進まなくなる。
// 開かなければ、待ち時間で自動で進む（対照）。待ち時間は5倍（動きを減らす設定で 600ms×5）にして、開く前に過ぎないようにする。
// T-211 から、高校の期は試合（アマの大会）のある期なので、止まったリールの先は fight（そこから次の期の ready）。
// (1) 開かない：スピン → stopped（data-auto）→ 待ち時間ほどで fight（data-auto）→ 次の期の ready（term は1つ進んだまま）。内訳は閉じたまま
// (2) 開く：スピン → stopped（data-auto）→「伸び×」→ data-auto が外れ、待ち時間＋1.5秒待っても stopped のまま（term も同じ）。
//     スピン（主ボタン）を押すと fight へ進み（スピンはかからない）、fight の「次へ」で次の期の ready。新しい期の内訳は閉じている
// (3) 閉じるボタンで閉じても、自動では進み直さない（先へはスピンで進む。dev-ui の作り：閉じたあとも data-auto は戻らない）
test('flow practice detail stops auto', async ({ app, browser }) => {
  const net = await guard(browser);
  const problems = [];
  const SCALE = 5;

  // (1) 開かない
  await app.open(`${PAGE}?screen=practice`);
  await waitReady(browser);
  await setScale(browser, SCALE);
  const ms = await browser.evaluate(() => globalThis.Dopa.ui.timing.wait('practice'));
  const fms = await browser.evaluate(() => globalThis.Dopa.ui.timing.wait('fight'));
  const a0 = await readDetail(browser);
  await recordFlow(browser);
  await browser.locator('#app [data-primary][data-action="spin"]').tap();
  const logA = await waitFlow(browser, (x) => x.name === 'practice:ready' && x.term === a0.term + 1, ms + fms + 5_000);
  expect.soft(names(logA), '開かない：押さずに通った所').toEqual([`practice:ready@${a0.term}`, `practice:stopped@${a0.term + 1}`, `fight:auto@${a0.term + 1}`, `practice:ready@${a0.term + 1}`]);
  const a1 = await readDetail(browser);
  expect.soft({ step: a1.step, term: a1.term, ...openState(a1) }, '開かない：次の期に着いたところ').toEqual({ step: 'ready', term: a0.term + 1, ...CLOSED });
  problems.push(...(await look(browser)).problems);

  // (2) 開く
  await app.open(`${PAGE}?screen=practice`);
  await waitReady(browser);
  await setScale(browser, SCALE);
  const b0 = await readDetail(browser);
  await tap(browser, '#app [data-primary][data-action="spin"]', '「スピン」');
  const b1 = await readDetail(browser);
  expect.soft({ step: b1.step, auto: b1.auto, term: b1.term }, '開く：スピンの直後（自動で進むところ）').toEqual({ step: 'stopped', auto: true, term: b0.term + 1 });
  await browser.locator('#app button[data-boost]').tap();
  const b2 = await readDetail(browser);
  expect.soft({ step: b2.step, auto: b2.auto, term: b2.term, ...openState(b2) }, '開く：「伸び×」を押した直後（data-auto が外れる）').toEqual({ step: 'stopped', auto: false, term: b0.term + 1, ...OPEN });
  await pause(ms + 1_500);
  const b3 = await readDetail(browser);
  expect.soft({ screen: b3.screen, step: b3.step, auto: b3.auto, term: b3.term, ...openState(b3) }, `開く：待ち時間（${ms}ms）＋1.5秒待ったあと（進まない）`).toEqual({ screen: 'practice', step: 'stopped', auto: false, term: b0.term + 1, ...OPEN });
  await tap(browser, '#app [data-primary][data-action="spin"]', '内訳を開いた止まったリールの「スピン」');
  const bf = await readFight(browser);
  expect.soft({ screen: bf.screen, fight: bf.fight, term: bf.term }, '開く：スピンを押したあと（アマの大会の fight。スピンはかからない）').toEqual({ screen: 'fight', fight: 'amateur', term: b0.term + 1 });
  if (bf.screen === 'fight') await tap(browser, '#app [data-primary][data-action="next"]', 'fight の「次へ」');
  const b4 = await readDetail(browser);
  expect.soft({ screen: b4.screen, phase: b4.phase, step: b4.step, auto: b4.auto, term: b4.term, ...openState(b4) }, '開く：fight の「次へ」を押したあと（次の期のスピンの前。内訳は閉じている）').toEqual({ screen: 'practice', phase: 'term', step: 'ready', auto: false, term: b0.term + 1, ...CLOSED });
  problems.push(...(await look(browser)).problems);

  // (3) 開いて「閉じる」
  await tap(browser, '#app [data-primary][data-action="spin"]', '次の期の「スピン」');
  const c1 = await readDetail(browser);
  expect.soft({ step: c1.step, auto: c1.auto, term: c1.term }, '閉じる：スピンの直後').toEqual({ step: 'stopped', auto: true, term: b0.term + 2 });
  await browser.locator('#app button[data-boost]').tap();
  await browser.locator('#app [data-detail] [data-action="close-detail"]').tap();
  await pause(ms + 1_500);
  const c2 = await readDetail(browser);
  expect.soft({ screen: c2.screen, step: c2.step, auto: c2.auto, term: c2.term, ...openState(c2) }, `閉じる：開いて閉じてから待ち時間（${ms}ms）＋1.5秒（自動では進み直さない）`).toEqual({ screen: 'practice', step: 'stopped', auto: false, term: b0.term + 2, ...CLOSED });
  await tap(browser, '#app [data-primary][data-action="spin"]', '閉じたあとの「スピン」');
  const cf = await readFight(browser);
  expect.soft({ screen: cf.screen, term: cf.term }, '閉じる：スピンを押したあと（fight）').toEqual({ screen: 'fight', term: b0.term + 2 });
  if (cf.screen === 'fight') await tap(browser, '#app [data-primary][data-action="next"]', 'fight の「次へ」');
  const c3 = await readDetail(browser);
  expect.soft({ screen: c3.screen, step: c3.step, term: c3.term }, '閉じる：fight の「次へ」を押したあと').toEqual({ screen: 'practice', step: 'ready', term: b0.term + 2 });
  problems.push(...(await look(browser)).problems);
  expect.soft([...problems, ...net]).toEqual([]);
});

// T-210 の完了条件3【動き】：dev-ui の報告の手順そのまま（ページの中で game.act に spin と { screen: 'practice', draft: { stopped: true } } を渡して、
// 進行で止まったリールを描く）。見本 practice:detail（プロ、成長型が判明している）から。開くと自動で進まず、スピンで先へ
// （T-211 から、この期は試合のある期なので fight。その「次へ」で次の期の ready）
test('flow practice detail act', async ({ app, browser }) => {
  const net = await guard(browser);
  await app.open(`${PAGE}?screen=practice&preset=detail`);
  await waitReady(browser);
  await setScale(browser, 5);
  const ms = await browser.evaluate(() => globalThis.Dopa.ui.timing.wait('practice'));
  const d0 = await readDetail(browser);
  await browser.evaluate(() => {
    const g = globalThis.Dopa.ui.game;
    const cur = g.current();
    const spin = g.find(cur, (a) => a.type === 'spin');
    g.act(cur, spin, { screen: 'practice', draft: { stopped: true } });
    return true;
  });
  const d1 = await readDetail(browser);
  expect.soft({ screen: d1.screen, step: d1.step, auto: d1.auto, term: d1.term, ...openState(d1) }, 'game.act で描いた止まったリール').toEqual({ screen: 'practice', step: 'stopped', auto: true, term: d0.term + 1, ...CLOSED });
  await browser.locator('#app button[data-boost]').tap();
  await pause(ms + 1_500);
  const d2 = await readDetail(browser);
  expect.soft({ screen: d2.screen, step: d2.step, auto: d2.auto, term: d2.term, ...openState(d2) }, `開いてから待ち時間（${ms}ms）＋1.5秒（進まない）`).toEqual({ screen: 'practice', step: 'stopped', auto: false, term: d0.term + 1, ...OPEN });
  await tap(browser, '#app [data-primary][data-action="spin"]', '「スピン」');
  const df = await readFight(browser);
  expect.soft({ screen: df.screen, fight: df.fight, term: df.term }, 'スピンを押したあと（試合の fight）').toEqual({ screen: 'fight', fight: 'pro', term: d0.term + 1 });
  if (df.screen === 'fight') await tap(browser, '#app [data-primary][data-action="next"]', 'fight の「次へ」');
  const d3 = await readDetail(browser);
  expect.soft({ screen: d3.screen, unknown: d3.unknown, step: d3.step, term: d3.term }, 'fight の「次へ」を押したあと（次の期のスピンの前）').toEqual({ screen: 'practice', unknown: null, step: 'ready', term: d0.term + 1 });
  const now = await look(browser);
  expect.soft([...now.problems, ...net]).toEqual([]);
});

// ---- T-223 練習：伸びの内訳に添える行（config.growthExtras。docs/api.md 7節 E15・D-065） ----

// 内訳に添える行を読み、その期のイベントから見込みを作る。見込み：その期のイベントに growthDetail があるときだけ内訳があり、
// zoneEnter か zoneContinue があれば zone の行、reelStopped のどれかの halved が真なら halved の行（並びと言葉は config.growthExtras）。
// 合計に入らないこと：行は倍率の行の入れ物（data-parts）の外にあり、倍率の目印（data-part・data-part-rate）を持たない。
// 合計の数字は growthDetail の parts.total（ゾーン・半減の倍率を掛けない）で、parts.total は倍率の行（total 以外の parts）の積
const readExtras = (browser) => browser.evaluate(() => {
  const app = document.getElementById('app');
  const cfg = globalThis.Dopa.config;
  const cur = globalThis.Dopa.ui.game.current();
  const evs = (cur && cur.events) || [];
  const gd = evs.find((e) => e.type === 'growthDetail') || null;
  const want = {
    zone: evs.some((e) => e.type === 'zoneEnter' || e.type === 'zoneContinue'),
    halved: evs.some((e) => e.type === 'reelStopped' && e.halved),
  };
  const expected = gd ? cfg.growthExtras.filter((x) => want[x.key]).map((x) => ({ key: x.key, label: x.label, effect: x.effect })) : [];
  const d = app.querySelector('[data-detail]');
  const rows = d ? Array.from(d.querySelectorAll('[data-extra]')) : [];
  const text = (n, sel) => { const t = n && n.querySelector(sel); return t ? t.textContent.trim() : null; };
  const num = (t) => (t == null ? null : Number(String(t).replace(/[^0-9.]/g, '')));
  let product = null;
  if (gd) {
    product = 1;
    for (const k of Object.keys(gd.parts)) if (k !== 'total') product *= gd.parts[k];
  }
  const panelShown = !!d && !d.hidden && getComputedStyle(d).display !== 'none';
  const pr = d ? d.getBoundingClientRect() : null;
  const box = d ? d.querySelector('[data-extras]') : null;
  const partsBox = d ? d.querySelector('[data-parts]') : null;
  return {
    hasDetail: !!gd,
    panel: !!d,
    panelShown,
    want,
    expected,
    actual: rows.map((n) => ({ key: n.getAttribute('data-extra'), label: text(n, '[data-extra-label]'), effect: text(n, '[data-extra-effect]') })),
    box: !!box,
    inParts: rows.some((n) => !!n.closest('[data-parts]')),
    partMarks: rows.some((n) => !!n.closest('[data-part]') || !!n.querySelector('[data-part],[data-part-rate],[data-part-total]')),
    partKeys: d ? Array.from(d.querySelectorAll('[data-part]')).map((n) => n.getAttribute('data-part')) : [],
    // 見分けがつく出し方：入れ物の上に区切りの線があり、倍率の行のあと（下）に並ぶ
    divider: box ? getComputedStyle(box).borderTopStyle !== 'none' && parseFloat(getComputedStyle(box).borderTopWidth) > 0 : null,
    below: box && partsBox ? box.getBoundingClientRect().top >= partsBox.getBoundingClientRect().bottom - 0.5 : null,
    // 内訳を開いているときだけ：行が見えていて、内訳と画面の中に収まり、言葉が折れていない（1行の高さ）
    fit: panelShown ? rows.every((n) => {
      const r = n.getBoundingClientRect();
      const lab = n.querySelector('[data-extra-label]').getBoundingClientRect();
      const eff = n.querySelector('[data-extra-effect]').getBoundingClientRect();
      const lh = parseFloat(getComputedStyle(n.querySelector('[data-extra-label]')).fontSize) * 1.9;
      return r.width > 0 && r.height > 0 && r.left >= pr.left - 0.5 && r.right <= pr.right + 0.5 && r.top >= pr.top - 0.5 && r.bottom <= pr.bottom + 0.5
        && r.bottom <= innerHeight + 0.5 && r.right <= innerWidth + 0.5 && lab.height < lh && eff.height < lh && lab.right <= eff.left + 0.5;
    }) : null,
    total: gd ? gd.parts.total : null,
    product,
    shownTotal: d ? num(text(d.parentNode, '[data-detail] [data-part-total]')) : null,
    boostTotal: num(text(app, 'button[data-boost] [data-boost-total]')),
  };
});

const checkExtras = (x, where) => {
  expect.soft(x.panel, `${where}：内訳の入れ物（data-detail）がその期の growthDetail の有無と合わない`).toBe(x.hasDetail);
  expect.soft(x.actual, `${where}：内訳に添える行（data-extra）がその期のイベント（zone=${x.want.zone}、halved=${x.want.halved}）と合わない`).toEqual(x.expected);
  expect.soft({ box: x.box, inParts: x.inParts, partMarks: x.partMarks, extraKeysInParts: x.partKeys.filter((k) => k === 'zone' || k === 'halved') },
    `${where}：添えの行が倍率の行に混ざっている（入れ物 data-extras は行があるときだけ）`).toEqual({ box: x.actual.length > 0, inParts: false, partMarks: false, extraKeysInParts: [] });
  if (x.box) expect.soft({ divider: x.divider, below: x.below }, `${where}：添えの行が区切りの線の下にない`).toEqual({ divider: true, below: true });
  if (x.panelShown && x.actual.length) expect.soft(x.fit, `${where}：開いた内訳の添えの行が見えていない・はみ出している・折れている`).toBe(true);
  if (x.hasDetail) {
    expect.soft(Math.abs(x.product - x.total) < 1e-4, `${where}：parts.total（${x.total}）が倍率の行の積（${x.product}）でない`).toBe(true);
    expect.soft(Math.abs(x.shownTotal - x.total) < 0.006, `${where}：内訳の合計（${x.shownTotal}）が parts.total（${x.total}）でない（添えの行が合計に入っている）`).toBe(true);
    expect.soft(Math.abs(x.boostTotal - x.total) < 0.006, `${where}：「伸び×」（${x.boostTotal}）が parts.total（${x.total}）でない`).toBe(true);
  }
};

// T-210 の K3・K6（足した7見本）：?screen= で開いた見本は進まない（data-auto がなく、待ち時間より長く待っても変わらない）。
// 開いた状態（data-step、内訳の開閉）と、目印（計測なし・ドパゾーン・試合なし・当たり年）を見本の表と突き合わせる。
// 縦に収まっている（スクロールなし）。詰め方（data-fit）は crowded にだけ付き、ほかの見本には付かない。
// 幅390・高さ844（Chromium）では crowded にも付かない。幅320・高さ568 と 360×560 では crowded に付く（詰め方が実際に働いている）
// T-223：見本 detail-extra（内訳を開いた、ドパゾーンと80以上の半減の添えの行が出る）を足した。当たり年の目印は、短い言い方（data-lottery-tag）・
// 倍率・抽選の中身の文（data-lottery-label）の中身をイベント gymLottery と突き合わせる。どの見本でも、内訳に添える行（readExtras）を
// その期のイベントと突き合わせる（checkExtras）
const T210_PRESETS = [
  { preset: 'buried', step: 'stopped', detail: false, mark: 'noMetric' },
  { preset: 'zone', step: 'stopped', detail: false, mark: 'zone' },
  { preset: 'detail', step: 'ready', detail: true, mark: 'detail' },
  { preset: 'detail-hidden', step: 'ready', detail: true, mark: 'hidden' },
  { preset: 'detail-extra', step: 'ready', detail: true, mark: 'extras' },
  { preset: 'nofight', step: 'stopped', detail: false, mark: 'nofight' },
  { preset: 'lottery', step: 'stopped', detail: false, mark: 'lottery' },
  { preset: 'crowded', step: 'ready', detail: false, mark: 'crowded' },
];
const readMarks = (browser) => browser.evaluate(() => {
  const app = document.getElementById('app');
  const cur = globalThis.Dopa.ui.game.current();
  const pr = app.querySelector('.pr[data-step]');
  const reels = Array.from(app.querySelectorAll('[data-reels] [data-tier]'));
  const masked = app.querySelector('[data-detail] [data-part="growthType"] [data-part-rate]');
  return {
    browser: navigator.userAgent.includes('Chrome') ? 'chromium' : 'webkit',
    viewport: `${innerWidth}x${innerHeight}`,
    vscroll: document.documentElement.scrollHeight > innerHeight + 0.5,
    fit: pr ? pr.getAttribute('data-fit') : null,
    html: app.outerHTML,
    noMetric: reels.length > 0 && reels.every((n) => n.hasAttribute('data-no-metric') && n.querySelector('[data-tier-label]') && !n.querySelector('[data-metric]')),
    zone: !!(pr && pr.hasAttribute('data-zone-active')) && !!app.querySelector('[data-reels] [data-zone]') && !!(cur && cur.view.zone && cur.view.zone.active),
    nofight: !!app.querySelector('[data-notice="nofight"] [data-nofight-reason]'),
    // 当たり年（T-223）：短い言い方（tag）・練習の倍率・抽選の中身の文（label）が、その期の gymLottery と同じ。見本 lottery は
    // 大当たり（config の出稽古ジムの抽選で練習の倍率がいちばん高いもの）で、合計（「伸び×」）が1を超える期（D-063 (3)）
    lottery: (() => {
      const n = app.querySelector('[data-notice="lottery"]');
      const ev = ((cur && cur.events) || []).find((e) => e.type === 'gymLottery');
      const gd = ((cur && cur.events) || []).find((e) => e.type === 'growthDetail');
      if (!n || !ev || !gd) return false;
      const list = [];
      for (const g of globalThis.Dopa.config.gyms) for (const x of g.lottery || []) list.push(x);
      const top = list.reduce((a, b) => (b.training > a.training ? b : a), list[0]);
      const text = (sel) => { const t = n.querySelector(sel); return t ? t.textContent.trim() : null; };
      return text('[data-lottery-tag]') === ev.tag && text('[data-lottery-label]') === ev.label && !!text('[data-lottery-rate]')
        && n.getAttribute('data-lottery') === ev.key && ev.key === top.key && ev.tag === top.tag && ev.training > 1 && gd.parts.total > 1;
    })(),
    extras: !!app.querySelector('[data-detail] [data-extra="zone"]') && !!app.querySelector('[data-detail] [data-extra="halved"]'),
    hidden: !!masked && masked.textContent.trim() === '？' && !!(cur && cur.view.boxer.growthType === null),
    shownRate: !!masked && masked.textContent.trim() !== '？' && !!(cur && cur.view.boxer.growthType),
    // 帯と知らせがいちばん多い状態：王座・年齢の印・「自分でやめる」・怪我と試合なしの知らせ・ドパゾーンが同時に出ている
    crowded: !!app.querySelector('[data-band] [data-title]') && !!app.querySelector('[data-band] [data-aging]') && !!app.querySelector('[data-action="quit"]')
      && !!app.querySelector('[data-notice="injury"]') && !!app.querySelector('[data-notice="nofight"]') && !!(pr && pr.hasAttribute('data-zone-active')),
  };
});
test('flow practice t210 presets', async ({ app, browser }) => {
  const net = await guard(browser);
  const problems = [];
  await app.open(`${PAGE}?screen=practice`);
  await waitReady(browser);
  const vp = await browser.evaluate(() => `${innerWidth}x${innerHeight}`);
  const sizes = [null];
  if (vp === '360x640') sizes.push(SHORT_VIEWPORT);
  for (const size of sizes) {
    if (size) await browser.setViewport(size);
    for (const t of T210_PRESETS) {
      const q = `screen=practice&preset=${t.preset}`;
      await app.open(`${PAGE}?${q}`);
      await waitReady(browser);
      const ms = await browser.evaluate(() => globalThis.Dopa.ui.timing.wait('practice'));
      const d0 = await readDetail(browser);
      const m0 = await readMarks(browser);
      const where = `${m0.viewport} ${q}`;
      expect.soft({ screen: d0.screen, phase: d0.phase, step: d0.step, auto: d0.auto, open: openState(d0).open, primary: d0.primary }, `${where}：開いた画面`).toEqual({
        screen: 'practice', phase: 'term', step: t.step, auto: false, open: t.detail, primary: 'spin',
      });
      expect.soft(m0[t.mark === 'detail' ? 'shownRate' : t.mark], `${where}：見本の目印（${t.mark}）`).toBe(true);
      expect.soft(m0.vscroll, `${where}：縦にスクロールがある`).toBe(false);
      checkExtras(await readExtras(browser), where);
      if (t.preset !== 'crowded') expect.soft(m0.fit, `${where}：crowded 以外に詰め方が付いている`).toBe(null);
      else if (m0.browser === 'chromium' && m0.viewport === '390x844') expect.soft(m0.fit, `${where}：幅390・高さ844 で詰め方が付いている`).toBe(null);
      else if (m0.viewport === '320x568' || m0.viewport === '360x560') expect.soft(m0.fit !== null, `${where}：詰め方が付いていない（詰め方を確かめられていない）`).toBe(true);
      await pause(ms + 400);
      const d1 = await readDetail(browser);
      const m1 = await readMarks(browser);
      expect.soft({ screen: d1.screen, step: d1.step, term: d1.term, same: m1.html === m0.html }, `${where}：待ち時間（${ms}ms）より長く待ったあと`).toEqual({
        screen: 'practice', step: t.step, term: d0.term, same: true,
      });
      problems.push(...(await look(browser)).problems);
    }
  }
  expect.soft([...problems, ...net]).toEqual([]);
});

// T-210（詰め方 data-fit）：表示領域の大きさが変わったら測り直す。360×640 の環境だけで回す（ほかの環境では何もしない）。
// crowded を 360×640 で開き、読み込み直さずに 360×560 にすると詰め方が付き、収まる。360×640 に戻すと、開いた直後と同じ段に戻る
test('flow practice crowded resize', async ({ app, browser }) => {
  const net = await guard(browser);
  await app.open(`${PAGE}?screen=practice&preset=crowded`);
  await waitReady(browser);
  const vp = await browser.evaluate(() => `${innerWidth}x${innerHeight}`);
  if (vp !== '360x640') return;
  const m0 = await readMarks(browser);
  await browser.setViewport(SHORT_VIEWPORT);
  await pause(300);
  const m1 = await readMarks(browser);
  expect.soft({ viewport: m1.viewport, fitted: m1.fit !== null, vscroll: m1.vscroll }, '読み込み直さずに 360×560 にしたあと').toEqual({ viewport: '360x560', fitted: true, vscroll: false });
  await browser.setViewport({ width: 360, height: 640 });
  await pause(300);
  const m2 = await readMarks(browser);
  expect.soft({ viewport: m2.viewport, fit: m2.fit, vscroll: m2.vscroll }, '360×640 に戻したあと（開いた直後と同じ）').toEqual({ viewport: '360x640', fit: m0.fit, vscroll: false });
  const now = await look(browser);
  expect.soft([...now.problems, ...net]).toEqual([]);
});

// T-223 の完了条件4・6【動き】（内訳に添える行は、その期のイベントに当たるものがあるときだけ出る）：
// (1) 見本 lottery（大当たりの期のスピンの直後。ドパゾーン中）で「伸び×」を押すと、内訳が開き、添えの行は zone の1行だけ（その期に半減はない）。
//     M6 の回18：T-608 で lottery の期が選び直され（シード11 → 2）、その期には半減もある（80以上の半減がかかったリールがある）。
//     添えの行は、その期のイベントから作った期待（readExtras の want）のとおりで、zone を含む（大当たりはドパゾーンに入る）ことを見る。
//     ゾーンだけ・半減だけ・どちらもない期は (2) が数える
//     もう一度押すと閉じる（T-210 の開閉のまま）。見本 detail-extra（開いたところ）は zone と halved の2行。見本 detail（開いたところ）は
//     添えの行がない（その期にゾーンも半減もない）。どれも、添えの行は合計（「伸び×」と内訳の合計）に入らない（checkExtras）
// (2) 見本 zone・detail・detail-extra・lottery から、ページの中で game.act に spin と { screen: 'practice', draft: { stopped: true } } を渡して
//     （T-210 の flow practice detail act と同じ手順）期を進め、毎期の止まったリールで、添えの行がその期のイベントと合うことを確かめる。
//     zone の行が出る期・halved の行が出る期・どちらも出ない期が、それぞれ1期以上あること（見込みがいつも同じだと、出る・出ないを確かめられない）
test('flow practice t223 extras', async ({ app, browser }) => {
  const net = await guard(browser);
  const problems = [];
  // (1)
  await app.open(`${PAGE}?screen=practice&preset=lottery`);
  await waitReady(browser);
  const l0 = await readExtras(browser);
  const where0 = 'practice:lottery（閉じている）';
  checkExtras(l0, where0);
  const lotKeys = ['zone'].concat(l0.want.halved ? ['halved'] : []);
  expect.soft(!!l0.want.zone, `${where0}：その期のイベントにドパゾーンがある（大当たりはゾーンに入る）`).toBe(true);
  expect.soft({ panelShown: l0.panelShown, keys: l0.actual.map((r) => r.key) }, `${where0}：閉じていて、zone の行（その期に半減があれば halved も）を持つ`).toEqual({ panelShown: false, keys: lotKeys });
  await browser.locator('#app button[data-boost]').tap();
  const l1 = await readExtras(browser);
  const where1 = 'practice:lottery で「伸び×」を押したあと';
  checkExtras(l1, where1);
  expect.soft({ panelShown: l1.panelShown, keys: l1.actual.map((r) => r.key) }, `${where1}：内訳が開き、添えの行は zone（と、その期に半減があれば halved）`).toEqual({ panelShown: true, keys: lotKeys });
  await browser.locator('#app button[data-boost]').tap();
  const l2 = await readExtras(browser);
  expect.soft({ panelShown: l2.panelShown, keys: l2.actual.map((r) => r.key) }, 'practice:lottery でもう一度押したあと：閉じる').toEqual({ panelShown: false, keys: lotKeys });
  problems.push(...(await look(browser)).problems);
  for (const [preset, keys] of [['detail-extra', ['zone', 'halved']], ['detail', []]]) {
    await app.open(`${PAGE}?screen=practice&preset=${preset}`);
    await waitReady(browser);
    const x = await readExtras(browser);
    const where = `practice:${preset}（開いたところ）`;
    checkExtras(x, where);
    expect.soft({ panelShown: x.panelShown, keys: x.actual.map((r) => r.key) }, `${where}：添えの行`).toEqual({ panelShown: true, keys });
    problems.push(...(await look(browser)).problems);
  }
  // (2)
  const seen = { zone: 0, halved: 0, none: 0, terms: 0 };
  for (const preset of ['zone', 'detail', 'detail-extra', 'lottery']) {
    await app.open(`${PAGE}?screen=practice&preset=${preset}`);
    await waitReady(browser);
    await setScale(browser, 50); // 止まったリールのあいだに自動で進まない
    for (let i = 0; i < 12; i += 1) {
      const res = await browser.evaluate(() => {
        const g = globalThis.Dopa.ui.game;
        const cur = g.current();
        const spin = g.find(cur, (a) => a.type === 'spin');
        if (!spin) return { ok: false, phase: cur.state.phase };
        const r = g.act(cur, spin, { screen: 'practice', draft: { stopped: true } });
        return { ok: r.ok, phase: g.current().state.phase };
      });
      if (!res.ok) break;
      const d = await readDetail(browser);
      const x = await readExtras(browser);
      const where = `practice:${preset} から${i + 1}期（term ${d.term}、${res.phase}）`;
      expect.soft({ screen: d.screen, step: d.step }, `${where}：止まったリール`).toEqual({ screen: 'practice', step: 'stopped' });
      checkExtras(x, where);
      seen.terms += 1;
      if (x.want.zone) seen.zone += 1;
      if (x.want.halved) seen.halved += 1;
      if (!x.want.zone && !x.want.halved) seen.none += 1;
    }
    problems.push(...(await look(browser)).problems);
  }
  expect.soft({ zone: seen.zone > 0, halved: seen.halved > 0, none: seen.none > 0 }, `添えの行の出る・出ないの両方を確かめた（${JSON.stringify(seen)}）`).toEqual({ zone: true, halved: true, none: true });
  expect.soft([...problems, ...net]).toEqual([]);
});

// ---- T-211 試合（fight）----

// fight の目印とエンジンの状態を読む。相手の欄の文字（数字がないか）、強さの言い方、ラウンドの行、主ボタンの位置も
const readFight = (browser) => browser.evaluate(() => {
  const app = document.getElementById('app');
  const cur = globalThis.Dopa.ui.game.current();
  const cfg = globalThis.Dopa.config;
  const fi = app.querySelector('.fi');
  const opp = app.querySelector('[data-opponent]');
  const prim = Array.from(app.querySelectorAll('[data-primary]'));
  const box = (n) => (n ? n.getBoundingClientRect() : null);
  const evs = (cur && cur.events) || [];
  const started = evs.find((e) => e.type === 'fightStarted') || null;
  const rows = Array.from(app.querySelectorAll('[data-round-rows] [data-round]'));
  const last = rows.length ? box(rows[rows.length - 1]) : null;
  const pb = prim.length === 1 ? box(prim[0]) : null;
  // 主ボタンが #app の中でいちばん下にあるか（ほかの見えている要素の下端が、主ボタンの上端より下にない）
  const below = pb ? Array.from(app.querySelectorAll('.fi > *')).filter((n) => n !== prim[0] && box(n).height > 0 && box(n).bottom > pb.top + 0.5).length : null;
  return {
    screen: app.getAttribute('data-screen'),
    unknown: app.getAttribute('data-screen-unknown'),
    phase: cur ? cur.state.phase : null,
    term: cur && cur.view && cur.view.boxer ? cur.view.boxer.term : null,
    fight: fi ? fi.getAttribute('data-fight') : null,
    auto: !!(fi && fi.hasAttribute('data-auto')),
    stop: !!(fi && fi.hasAttribute('data-stop')),
    primary: prim.length === 1 ? prim[0].getAttribute('data-action') : `${prim.length}個`,
    primaryLast: below === 0,
    kind: started ? started.kind : null,
    titleFights: cfg.career.titles.map((t) => t.fight),
    opponent: opp ? opp.textContent : null,
    strength: (() => { const s = app.querySelector('[data-strength]'); return s ? s.textContent.trim() : null; })(),
    strengthLabels: cfg.fight.strengthBands.map((b) => b.label),
    wantStrength: started && started.opponent ? started.opponent.strength : null,
    rows: rows.length,
    roundEvents: evs.filter((e) => e.type === 'fightRound').length,
    rowsFit: !!(last && pb) && last.bottom <= pb.top + 0.5 && pb.bottom <= innerHeight + 0.5,
    vscroll: document.documentElement.scrollHeight > innerHeight,
    hscroll: document.documentElement.scrollWidth > innerWidth,
    html: app.outerHTML,
  };
});

// T-211 の完了条件3【動き】（1期＝1タップ。企画書 V2）：見本 practice（高1春）から、待ち時間を 0.05 倍にして「スピン」だけを押す。
// 毎期、押すのは「スピン」1回だけで、practice:ready → 止まったリール（stopped）→ アマの大会の fight（data-auto）→ 次の期の practice:ready と
// 押さずに進み、term が1つずつ進む。高校の6期を終えると、プロテスト（T-212 の protest。T-211 のときは「準備中」の proTest）に着く。
// 押した回数は6回（期の数と同じ）。fight はどの期も試合のある期（その期のイベントに fightStarted）で、data-fight="amateur"
test('flow fight one tap', async ({ app, browser }) => {
  const net = await guard(browser);
  await app.open(`${PAGE}?screen=practice`);
  await waitReady(browser);
  await setScale(browser, 0.05);
  const t0 = (await readPractice(browser)).term;
  await recordFlow(browser);
  let taps = 0;
  for (let i = 1; i <= 12; i += 1) {
    const p = await readPractice(browser);
    if (p.screen !== 'practice' || p.step !== 'ready') break;
    await browser.locator('#app [data-primary][data-action="spin"]').tap();
    taps += 1;
    await waitFlow(browser, (x) => (x.name === 'practice:ready' && x.term === t0 + i) || x.name.startsWith('protest:') || x.name.startsWith('unknown:'), WAIT_MS);
  }
  const log = await readFlow(browser);
  const want = [`practice:ready@${t0}`];
  for (let i = 1; i <= 6; i += 1) want.push(`practice:stopped@${t0 + i}`, `fight:auto@${t0 + i}`, i < 6 ? `practice:ready@${t0 + i}` : `protest:-@${t0 + i}`);
  expect.soft(names(log), '「スピン」だけを押して通った所（1期＝1タップ）').toEqual(want);
  expect.soft(taps, '押した回数（高校の6期）').toBe(6);
  expect.soft(log.filter((x) => x.name.startsWith('fight')).every((x) => x.fought), 'fight は試合のある期だけ').toBe(true);
  const f = await browser.evaluate(() => document.querySelector('#app .fi'));
  expect.soft(f, '着いたあとに fight が残っていない').toBe(null);
  const now = await look(browser);
  expect.soft([...now.problems, ...net]).toEqual([]);
});

// T-211 の完了条件3【動き】（動きを減らす設定・倍率1。e2e の環境は reducedMotion: 'reduce'）：止まったリールが wait('practice') ほど、
// アマの大会の fight が wait('fight') ほど出てから、押さずに次の期の practice へ。早すぎず、遅すぎない（それぞれ待ち時間＋2秒以内）。
// 着いたあと fight の待ち時間が過ぎても、もう一度は進まない。動きを減らさない設定では wait('fight') が長い
test('flow fight auto', async ({ app, browser }) => {
  const net = await guard(browser);
  const problems = [];
  const once = async (where) => {
    await app.open(`${PAGE}?screen=practice`);
    await waitReady(browser);
    const ms = await browser.evaluate(() => ({ practice: globalThis.Dopa.ui.timing.wait('practice'), fight: globalThis.Dopa.ui.timing.wait('fight') }));
    // 止まったリールはリールの演出（reels、ゾーンの期は＋zone）のあとに practice を数える（M4 の T-401）。
    // fight はアマの大会なので演出（round・ko）がなく、wait('fight') だけ（T-402 の完了条件1）
    const fx = await fxWaitOfSpin(browser);
    const sWant = ms.practice + fx.reels + fx.zone;
    const t0 = (await readPractice(browser)).term;
    await recordFlow(browser);
    await browser.locator('#app [data-primary][data-action="spin"]').tap();
    const log = await waitFlow(browser, (x) => x.name === 'practice:ready' && x.term === t0 + 1, sWant + ms.fight + 5_000);
    expect.soft(names(log), `${where}：押さずに通った所`).toEqual([`practice:ready@${t0}`, `practice:stopped@${t0 + 1}`, `fight:auto@${t0 + 1}`, `practice:ready@${t0 + 1}`]);
    const [, s, f, r] = log;
    const stay = s && f ? f.at - s.at : null;
    const fstay = f && r ? r.at - f.at : null;
    expect.soft(stay !== null && stay >= sWant - 50 && stay <= sWant + 2_000, `${where}：止まったリールが出ていた長さ ${stay}ms（practice ${ms.practice}ms＋reels ${fx.reels}ms＋zone ${fx.zone}ms＝${sWant}ms から +2秒以内）`).toBe(true);
    expect.soft(fstay !== null && fstay >= ms.fight - 50 && fstay <= ms.fight + 2_000, `${where}：fight が出ていた長さ ${fstay}ms（待ち時間 ${ms.fight}ms から +2秒以内）`).toBe(true);
    const before = await readPractice(browser);
    await pause(ms.fight + 400);
    const after = await readPractice(browser);
    expect.soft({ screen: after.screen, step: after.step, term: after.term, same: after.html === before.html }, `${where}：着いたあと（二重に進まない）`).toEqual({ screen: 'practice', step: 'ready', term: t0 + 1, same: true });
    problems.push(...(await look(browser)).problems);
    return ms;
  };
  const reduce = await once('動きを減らす設定');
  const red = await browser.evaluate(() => globalThis.Dopa.ui.timing.reduced());
  expect.soft(red, '動きを減らす設定の環境').toBe(true);
  await browser.emulateMedia({ reducedMotion: 'no-preference' });
  const full = await once('動きを減らさない設定');
  expect.soft(reduce.fight > 0 && reduce.fight < full.fight, `動きを減らす設定の fight の待ち時間 ${reduce.fight}ms が、減らさない設定の ${full.fight}ms より短くない`).toBe(true);
  expect.soft([...problems, ...net]).toEqual([]);
});

// T-211 の完了条件3【動き】：自動で進む fight を見せている途中に「次へ」を押すと、待たずに次の期の practice へ進む（term はそのまま）。
// そのあと fight の待ち時間が過ぎても、もう一度は進まない。ページの中で同じ「次へ」を続けて2回 click しても（2回目は描き変わる前のボタン）、
// 進むのは1回だけ（2回目のあとも game.current() が同じ。新しく描き直していない）。待ち時間は10倍
test('flow fight next', async ({ app, browser }) => {
  const net = await guard(browser);
  const toFightAuto = async () => {
    await app.open(`${PAGE}?screen=practice`);
    await waitReady(browser);
    await setScale(browser, 10);
    await tap(browser, '#app [data-primary][data-action="spin"]', '「スピン」');
    await tap(browser, '#app [data-primary][data-action="spin"]', '止まったリールの「スピン」');
    return readFight(browser);
  };
  const f0 = await toFightAuto();
  const ms = await browser.evaluate(() => globalThis.Dopa.ui.timing.wait('fight'));
  expect.soft({ screen: f0.screen, fight: f0.fight, auto: f0.auto, stop: f0.stop, primary: f0.primary, term: f0.term }, '止まったリールのあとの fight').toEqual({
    screen: 'fight', fight: 'amateur', auto: true, stop: false, primary: 'next', term: 1,
  });
  await recordFlow(browser);
  await tap(browser, '#app [data-primary][data-action="next"]', 'fight の「次へ」');
  const p1 = await readPractice(browser);
  const log = await readFlow(browser);
  const left = log.find((x) => x.name === 'practice:ready');
  expect.soft({ screen: p1.screen, step: p1.step, term: p1.term }, '「次へ」を押したあと').toEqual({ screen: 'practice', step: 'ready', term: f0.term });
  expect.soft(left && left.at < ms / 2, `「次へ」を押してから進むまで ${left && left.at}ms（待ち時間 ${ms}ms を待っている）`).toBe(true);
  await pause(ms + 400);
  const p2 = await readPractice(browser);
  expect.soft({ screen: p2.screen, step: p2.step, term: p2.term, same: p2.html === p1.html }, `fight の待ち時間（${ms}ms）が過ぎたあと（二重に進まない）`).toEqual({ screen: 'practice', step: 'ready', term: f0.term, same: true });
  expect.soft(names(await readFlow(browser)), '「次へ」を押してからの移り変わり').toEqual([`fight:auto@${f0.term}`, `practice:ready@${f0.term}`]);

  // 続けて2回 click
  await toFightAuto();
  const twice = await browser.evaluate(() => {
    const g = globalThis.Dopa.ui.game;
    const b = document.querySelector('#app [data-primary][data-action="next"]');
    b.click();
    const after = g.current();
    b.click();
    return { same: after === g.current() };
  });
  await pause(300);
  const p3 = await readPractice(browser);
  expect.soft({ ...twice, screen: p3.screen, step: p3.step, term: p3.term }, 'fight の「次へ」を続けて2回押したあと（進むのは1回）').toEqual({ same: true, screen: 'practice', step: 'ready', term: 1 });
  const now = await look(browser);
  expect.soft([...now.problems, ...net]).toEqual([]);
});

// T-211 の完了条件3・4【動き】：見本の data（試合をした spin の直後の状態とイベント）を、ページの中で game.proceed(data, { screen: 'fight' }) に渡して
// 進行で描いた fight にする（practice の止まったリールのあとと同じ描き方。王座戦は流れのテストでは届かないので、この形で確かめる）。
// 王座に挑む試合（title-win。国内王座戦）は data-stop で止まり（data-auto なし）、fight の待ち時間＋1.5秒待っても動かない。
// 「次へ」（主ボタン、いちばん下）で本来の局面の画面へ進む（王座を獲ったあとの選択 titlechoice。T-214 の前は「準備中」の titleChoice）。続けて2回押しても1回だけ。
// 王座に挑まない試合（防衛戦・ランキング戦の負け・アマの大会・6回戦）は data-auto で、押さずに本来の局面の画面へ進む
const FIGHT_PROCEED = [
  { preset: 'title-win', fight: 'pro', stop: true, to: 'titlechoice' }, // T-214 から王座を獲ったあとの選択の画面（前は「準備中」の titleChoice）
  // M5 の回14：T-501 の titleChoiceEvery 4（D-135 (1)(c)・D-137）と T-505 の見本の作り直し（シード2 の8度目 → 6度目の防衛）で、
  // この防衛戦の期は王座を持ったまま数えた期の区切り（4期ごと）に当たらず、王座の選択（titlechoice）を出し直さない。
  // そのまま次の期の練習へ進むのが規則どおり（engine.js の titleChoice の出し直し。前は titlechoice）
  // M6 の回18：T-608 で見本の作り直し（防衛戦の期が変わった）。いまの期（27期）は王座の選択を出し直す区切りに当たり、titlechoice へ進む
  // （回18 の e2e で、見本の data を進行で描いて「次へ」の先が titlechoice だったのを見た。エンジンの局面のとおり）
  { preset: 'defense', fight: 'pro', stop: false, to: 'titlechoice' },
  { preset: 'ko-loss', fight: 'pro', stop: false, to: 'practice' },
  { preset: 'amateur', fight: 'amateur', stop: false, to: 'practice' },
  { preset: null, fight: 'pro', stop: false, to: 'promote' }, // T-212 から昇格の画面（T-211 のときは「準備中」の promote）
];
test('flow fight proceed', async ({ app, browser }) => {
  const net = await guard(browser);
  const problems = [];
  for (const t of FIGHT_PROCEED) {
    const name = t.preset ? `fight:${t.preset}` : 'fight';
    await app.open(`${PAGE}?screen=fight${t.preset ? `&preset=${t.preset}` : ''}`);
    await waitReady(browser);
    const ms = await browser.evaluate(() => globalThis.Dopa.ui.timing.wait('fight'));
    await recordFlow(browser);
    await browser.evaluate(() => {
      const g = globalThis.Dopa.ui.game;
      g.proceed(g.current(), { screen: 'fight' });
      return true;
    });
    const f0 = await readFight(browser);
    expect.soft({ screen: f0.screen, fight: f0.fight, stop: f0.stop, auto: f0.auto, primary: f0.primary, last: f0.primaryLast, challenge: f0.titleFights.includes(f0.kind) }, `${name} を進行で描いた fight`).toEqual({
      screen: 'fight', fight: t.fight, stop: t.stop, auto: !t.stop, primary: 'next', last: true, challenge: t.stop,
    });
    if (t.stop) {
      await pause(ms + 1_500);
      const f1 = await readFight(browser);
      expect.soft({ screen: f1.screen, stop: f1.stop, same: f1.html === f0.html }, `${name}：待ち時間（${ms}ms）＋1.5秒待ったあと（止まったまま）`).toEqual({ screen: 'fight', stop: true, same: true });
      const twice = await browser.evaluate(() => {
        const g = globalThis.Dopa.ui.game;
        const b = document.querySelector('#app [data-primary][data-action="next"]');
        b.click();
        const after = g.current();
        b.click();
        return after === g.current();
      });
      expect.soft(twice, `${name}：「次へ」を続けて2回押しても進むのは1回`).toBe(true);
    }
    const log = await waitFlow(browser, (x) => !x.name.startsWith('fight'), ms + 5_000);
    const end = log[log.length - 1];
    const dest = end.name.startsWith('practice') ? 'practice' : end.name.replace(/:-$/, '');
    expect.soft({ dest, term: end.term }, `${name}：fight のあと（${names(log).join(' → ')}）`).toEqual({ dest: t.to, term: f0.term });
    if (!t.stop) {
      const shown = log.find((x) => x.name === 'fight:auto');
      const stay = shown ? end.at - shown.at : null;
      expect.soft(stay !== null && stay >= ms - 50 && stay <= ms + 2_000, `${name}：fight が出ていた長さ ${stay}ms（待ち時間 ${ms}ms から +2秒以内）`).toBe(true);
    }
    // 先へ進んだあと、待ち時間が過ぎても、もう一度は描き変わらない（fight に戻らず、ほかへも進まない）
    await pause(ms + 300);
    const full = await readFlow(browser);
    const idx = full.findIndex((x) => !x.name.startsWith('fight'));
    expect.soft(idx >= 0 ? names(full.slice(idx)) : names(full), `${name}：先へ進んだあと（二重に進まない）`).toEqual(idx >= 0 ? [names(full)[idx]] : ['（先へ進んでいない）']);
    problems.push(...(await look(browser)).problems);
  }
  expect.soft([...problems, ...net]).toEqual([]);
});

// T-211 の完了条件5【動き】：試合のない期（その期のイベントに fightStarted がない）は fight を出さない。
// (1) 見本 practice:crowded（重い怪我の次の期で「今期は試合なし」、スピンの前）で「スピン」を押すと、止まったリールのあと fight を通らずに
//     本来の局面（引退勧告 advice。T-214 の前は「準備中」の advice）へ進む
// (2) 見本 practice:nofight（試合なしの期のスピンの直後）の data を、ページの中で game.proceed(data, { screen: 'practice', draft: { stopped: true } }) で
//     進行の止まったリールとして描くと、fight を通らずに次の期の practice:ready へ進む
// (3) 対照：試合のある期の見本 practice:ranker で「スピン」を押すと fight を通る
test('flow fight none', async ({ app, browser }) => {
  const net = await guard(browser);
  const problems = [];
  // (1)
  await app.open(`${PAGE}?screen=practice&preset=crowded`);
  await waitReady(browser);
  await setScale(browser, 0.05);
  const c0 = await readPractice(browser);
  await recordFlow(browser);
  await browser.locator('#app [data-primary][data-action="spin"]').tap();
  const logC = await waitFlow(browser, (x) => x.name.startsWith('unknown:') || x.name.startsWith('advice:') || (x.name === 'practice:ready' && x.term === c0.term + 1), WAIT_MS);
  expect.soft(names(logC), 'practice:crowded で「スピン」（試合のない期）').toEqual([`practice:ready@${c0.term}`, `practice:stopped@${c0.term + 1}`, `advice:-@${c0.term + 1}`]);
  expect.soft(logC.some((x) => x.fought), 'practice:crowded：その期に fightStarted がある（見本が試合なしの期でない）').toBe(false);
  problems.push(...(await look(browser)).problems);
  // (2)
  await app.open(`${PAGE}?screen=practice&preset=nofight`);
  await waitReady(browser);
  await setScale(browser, 0.05);
  const n0 = await readPractice(browser);
  await recordFlow(browser);
  const nf = await browser.evaluate(() => {
    const g = globalThis.Dopa.ui.game;
    const cur = g.current();
    const r = (cur.events || []).find((e) => e.type === 'fightResult');
    g.proceed(cur, { screen: 'practice', draft: { stopped: true } });
    return { fought: (cur.events || []).some((e) => e.type === 'fightStarted'), result: r ? r.result : null };
  });
  expect.soft(nf, 'practice:nofight の期のイベント（試合なし）').toEqual({ fought: false, result: 'noFight' });
  const logN = await waitFlow(browser, (x) => x.name === 'practice:ready', WAIT_MS);
  expect.soft(names(logN), 'practice:nofight を進行の止まったリールとして描いたあと').toEqual([`practice:stopped@${n0.term}`, `practice:ready@${n0.term}`]);
  problems.push(...(await look(browser)).problems);
  // (3)
  await app.open(`${PAGE}?screen=practice&preset=ranker`);
  await waitReady(browser);
  await setScale(browser, 0.05);
  const r0 = await readPractice(browser);
  await recordFlow(browser);
  await browser.locator('#app [data-primary][data-action="spin"]').tap();
  const logR = await waitFlow(browser, (x) => x.name.startsWith('unknown:') || (x.name === 'practice:ready' && x.term === r0.term + 1), WAIT_MS);
  expect.soft(names(logR).slice(0, 3), 'practice:ranker で「スピン」（試合のある期。対照）').toEqual([`practice:ready@${r0.term}`, `practice:stopped@${r0.term + 1}`, `fight:auto@${r0.term + 1}`]);
  problems.push(...(await look(browser)).problems);
  expect.soft([...problems, ...net]).toEqual([]);
});

// T-211 の K3・完了条件1・4・6（見本 fight・amateur・ko-loss・title-win・defense）：?screen= で開いた fight は進まない
// （data-auto がなく、待ち時間より長く待っても画面が変わらない）。王座に挑む試合（title-win）だけ data-stop。
// 主ボタンは「次へ」ひとつで、いちばん下。プロの試合は相手の欄があり、数字がない（強さは config.fight.strengthBands の言い方で、
// イベントの opponent.strength と同じ）。ラウンドの行はイベント fightRound と同じ数（defense は12本）で、行と主ボタンが1画面に収まる。
// アマの大会は相手の欄とラウンドの行がない。360×640 の環境では 360×560 でも確かめる
const FIGHT_PRESETS = [
  { preset: null, fight: 'pro', stop: false, rows: 6 },
  { preset: 'amateur', fight: 'amateur', stop: false, rows: 0 },
  { preset: 'ko-loss', fight: 'pro', stop: false, rows: 9 },
  { preset: 'title-win', fight: 'pro', stop: true, rows: 9 }, // M6 の回18：T-608 の見本の作り直しで 7 → 9
  { preset: 'defense', fight: 'pro', stop: false, rows: 12 },
];
test('flow fight still', async ({ app, browser }) => {
  const net = await guard(browser);
  const problems = [];
  await app.open(`${PAGE}?screen=fight`);
  await waitReady(browser);
  const vp = await browser.evaluate(() => `${innerWidth}x${innerHeight}`);
  const sizes = [null];
  if (vp === '360x640') sizes.push(SHORT_VIEWPORT);
  for (const size of sizes) {
    if (size) await browser.setViewport(size);
    for (const t of FIGHT_PRESETS) {
      const where = `${size ? '360x560' : vp} fight${t.preset ? `:${t.preset}` : ''}`;
      await app.open(`${PAGE}?screen=fight${t.preset ? `&preset=${t.preset}` : ''}`);
      await waitReady(browser);
      const ms = await browser.evaluate(() => globalThis.Dopa.ui.timing.wait('fight'));
      const f0 = await readFight(browser);
      expect.soft({ screen: f0.screen, fight: f0.fight, auto: f0.auto, stop: f0.stop, primary: f0.primary, last: f0.primaryLast, rows: f0.rows, events: f0.roundEvents, vscroll: f0.vscroll, hscroll: f0.hscroll }, `${where}：開いた画面`).toEqual({
        screen: 'fight', fight: t.fight, auto: false, stop: t.stop, primary: 'next', last: true, rows: t.rows, events: t.rows, vscroll: false, hscroll: false,
      });
      if (t.fight === 'pro') {
        expect.soft(/[0-9０-９]/.test(f0.opponent || '0'), `${where}：相手の欄に数字がある（${f0.opponent}）`).toBe(false);
        expect.soft({ strength: f0.strength, known: f0.strengthLabels.includes(f0.strength) }, `${where}：相手の強さの言い方`).toEqual({ strength: f0.wantStrength, known: true });
        expect.soft(f0.rowsFit, `${where}：ラウンドの行と主ボタンが1画面に収まっていない`).toBe(true);
      } else {
        expect.soft({ opponent: f0.opponent, rows: f0.rows }, `${where}：アマの大会に相手の欄とラウンドの行がある`).toEqual({ opponent: null, rows: 0 });
      }
      await pause(ms + 400);
      const f1 = await readFight(browser);
      expect.soft({ screen: f1.screen, term: f1.term, same: f1.html === f0.html }, `${where}：待ち時間（${ms}ms）より長く待ったあと`).toEqual({ screen: 'fight', term: f0.term, same: true });
      problems.push(...(await look(browser)).problems);
    }
  }
  expect.soft([...problems, ...net]).toEqual([]);
});

// ---- T-212 知らせ（1）：プロテスト protest・昇格とランキング promote・節目のまとめ milestone ----

// 知らせの画面の目印と、エンジンの状態を読む。主ボタンと「あきらめる」の位置、注意の文、結果の札も
const readNotice = (browser) => browser.evaluate(() => {
  const app = document.getElementById('app');
  const cur = globalThis.Dopa.ui.game.current();
  const prim = Array.from(app.querySelectorAll('[data-primary]'));
  const pb = prim.length === 1 ? prim[0].getBoundingClientRect() : null;
  const gu = app.querySelector('[data-action="give-up"]');
  const gb = gu ? gu.getBoundingClientRect() : null;
  const note = app.querySelector('[data-giveup-note]');
  const attr = (sel, name) => { const n = app.querySelector(sel); return n ? n.getAttribute(name) : null; };
  return {
    screen: app.getAttribute('data-screen'),
    unknown: app.getAttribute('data-screen-unknown'),
    phase: cur ? cur.state.phase : null,
    term: cur && cur.view && cur.view.boxer ? cur.view.boxer.term : null,
    ending: cur ? cur.state.ending || null : null,
    noFight: cur && cur.view && cur.view.condition ? cur.view.condition.noFight : null,
    fought: !!(cur && (cur.events || []).some((e) => e.type === 'fightStarted')),
    step: attr('.pr[data-step]', 'data-step'),
    primary: prim.length === 1 ? prim[0].getAttribute('data-action') : `${prim.length}個`,
    primaryRect: pb ? [pb.top, pb.bottom, pb.height].map(Math.round).join(',') : null,
    // 「あきらめる」：2回押しの印、構え、主ボタンでないこと、主ボタンより上（上の段）にあること
    giveUp: gu ? { confirm: gu.hasAttribute('data-confirm'), armed: gu.hasAttribute('data-armed'), primary: gu.hasAttribute('data-primary'), above: !!pb && gb.bottom <= pb.top + 0.5 } : null,
    note: note ? { armed: note.hasAttribute('data-armed-text'), text: note.textContent, height: Math.round(note.getBoundingClientRect().height) } : null,
    result: attr('[data-result]', 'data-result'),
    attempts: attr('[data-attempts]', 'data-attempts'),
    kind: attr('[data-kind]', 'data-kind'),
    // T-225：プロテストの形（data-protest-form）、「もう一度受ける」と2回押しのボタンの数、引退の知らせ（data-retire-note・data-saved と文字）、
    // view.current の受けた回数の上限、操作の種類
    form: attr('[data-protest-form]', 'data-protest-form'),
    retry: !!app.querySelector('[data-action="retry"]'),
    confirms: app.querySelectorAll('[data-confirm]').length,
    retire: (() => { const n = app.querySelector('[data-retire-note]'); return n ? { key: n.getAttribute('data-retire-note'), saved: n.getAttribute('data-saved'), text: n.textContent } : null; })(),
    maxAttempts: cur && cur.view && cur.view.current && typeof cur.view.current.maxAttempts === 'number' ? cur.view.current.maxAttempts : null,
    actions: cur && cur.actions ? cur.actions.map((a) => a.type) : null,
    // 押す前の game.current() と同じか（window.__dopaMark に置いたもの。進行が進んでいないことの確かめ）
    same: !!cur && window.__dopaMark === cur,
    html: app.outerHTML,
  };
});
const mark = (browser) => browser.evaluate(() => {
  window.__dopaMark = globalThis.Dopa.ui.game.current();
  return true;
});

// T-212 の完了条件2【動き】・K3：知らせの見本（不合格で聞かれているもの以外）を ?screen= で開くと、主ボタンは「次へ」ひとつで、
// 「あきらめる」はなく、待っても自動では進まない。「次へ」を押すと次の画面へ進む（term はそのまま。そのあと二重に進まない）。
// 進み先：プロテストの合格・免除 → 節目のまとめ（成長型の判明）、級の昇格 → 階級の変更、ランカー入り・王座挑戦の声 → 次の期の練習（スピンの前）、
// 節目のまとめ → 階級の変更（プロの初めの、階級を変えるかの問い）
const NOTICE_NEXT = [
  { screen: 'protest', preset: null, mark: { result: 'pass', kind: null }, to: { screen: 'milestone', phase: 'milestone' } },
  { screen: 'protest', preset: 'exempt', mark: { result: 'exempt', kind: null }, to: { screen: 'milestone', phase: 'milestone' } },
  // M6 の回18：T-608 の見本の作り直しで、promote（既定）の期は節目のまとめも待ち行列にあり、「次へ」の先は milestone（前は classchange）
  { screen: 'promote', preset: null, mark: { result: null, kind: 'class' }, to: { screen: 'milestone', phase: 'milestone' } },
  { screen: 'promote', preset: 'ranked', mark: { result: null, kind: 'ranked' }, to: { screen: 'practice', phase: 'term', step: 'ready' } },
  { screen: 'promote', preset: 'challenge', mark: { result: null, kind: 'challenge' }, to: { screen: 'practice', phase: 'term', step: 'ready' } },
  { screen: 'milestone', preset: null, mark: { result: null, kind: null }, to: { screen: 'classchange', phase: 'classChange' } },
  { screen: 'milestone', preset: 'many', mark: { result: null, kind: null }, to: { screen: 'classchange', phase: 'classChange' } },
];
const STILL_MS = 1_000; // ?screen= で開いた知らせが自動で進まないことを確かめる待ち時間（知らせには待ち時間がない。T-211 の fight より長く待つ必要はない）
test('flow notice next', async ({ app, browser }) => {
  const net = await guard(browser);
  const problems = [];
  for (const t of NOTICE_NEXT) {
    const name = t.preset ? `${t.screen}:${t.preset}` : t.screen;
    await app.open(`${PAGE}?screen=${t.screen}${t.preset ? `&preset=${t.preset}` : ''}`);
    await waitReady(browser);
    const n0 = await readNotice(browser);
    expect.soft({ screen: n0.screen, primary: n0.primary, giveUp: n0.giveUp, result: n0.result, kind: n0.kind }, `${name}：開いた画面`).toEqual({
      screen: t.screen, primary: 'next', giveUp: null, ...t.mark,
    });
    await pause(STILL_MS);
    const n1 = await readNotice(browser);
    expect.soft({ screen: n1.screen, same: n1.html === n0.html }, `${name}：${STILL_MS}ms 待ったあと（自動では進まない）`).toEqual({ screen: t.screen, same: true });
    await mark(browser);
    const before = n1.html;
    await browser.locator('#app [data-primary][data-action="next"]').tap();
    await afterTap(browser, before);
    const n2 = await readNotice(browser);
    const want = { unknown: null, ...t.to, term: n0.term, ending: null, same: false };
    const got = { unknown: n2.unknown, screen: n2.screen, phase: n2.phase, term: n2.term, ending: n2.ending, same: n2.same };
    if (t.to.step) got.step = n2.step;
    expect.soft(got, `${name}：「次へ」を押したあと`).toEqual(want);
    await pause(500);
    const n3 = await readNotice(browser);
    expect.soft({ screen: n3.screen, same: n3.html === n2.html }, `${name}：進んだあと（二重に進まない）`).toEqual({ screen: t.to.screen, same: true });
    problems.push(...(await look(browser)).problems);
  }
  expect.soft([...problems, ...net]).toEqual([]);
});

// 見本 protest:fail（1回目の不合格で、もう一度受けるかを聞かれている）を開いたところ（完了条件3）：結果の札は不合格、受けた回数は1回目。
// 主ボタンは「もう一度受ける」（data-action="retry"）。「あきらめる」は2回押し（data-confirm）で、構えておらず、主ボタンではなく、主ボタンより上の段にある
async function openFail(app, browser, name) {
  await app.open(`${PAGE}?screen=protest&preset=fail`);
  await waitReady(browser);
  const n = await readNotice(browser);
  expect.soft({ screen: n.screen, phase: n.phase, result: n.result, attempts: n.attempts, primary: n.primary, giveUp: n.giveUp, noteArmed: n.note && n.note.armed }, `${name}：開いた protest:fail`).toEqual({
    screen: 'protest', phase: 'proTest', result: 'fail', attempts: '1', primary: 'retry',
    giveUp: { confirm: true, armed: false, primary: false, above: true }, noteArmed: false,
  });
  return n;
}

// T-212 の完了条件3【動き】：「もう一度受ける」（主ボタン）→ もう1期。次の期の practice（スピンの前）に進み、term はそのまま、
// その期は試合がない（view.condition.noFight が再受験 retake）。引退しない。
// その期の「スピン」で、止まったリールのあと fight を通らずに、もう一度プロテスト（protest）へ進む（term が1つ進む）
test('flow protest retry', async ({ app, browser }) => {
  const net = await guard(browser);
  const n0 = await openFail(app, browser, 'もう一度受ける');
  await mark(browser);
  await tap(browser, '#app [data-primary][data-action="retry"]', '「もう一度受ける」');
  const p = await readNotice(browser);
  expect.soft({ screen: p.screen, step: p.step, phase: p.phase, term: p.term, noFight: p.noFight, ending: p.ending, same: p.same }, '「もう一度受ける」を押したあと').toEqual({
    screen: 'practice', step: 'ready', phase: 'term', term: n0.term, noFight: 'retake', ending: null, same: false,
  });
  await setScale(browser, 100);
  await tap(browser, '#app [data-primary][data-action="spin"]', '再受験の期の「スピン」');
  const s = await readNotice(browser);
  expect.soft({ screen: s.screen, step: s.step, term: s.term, fought: s.fought }, '再受験の期の「スピン」のあと（止まったリール、試合なし）').toEqual({ screen: 'practice', step: 'stopped', term: n0.term + 1, fought: false });
  await tap(browser, '#app [data-primary]', '止まったリールの主ボタン');
  const r = await readNotice(browser);
  expect.soft({ screen: r.screen, phase: r.phase, term: r.term }, '再受験の期のあと（もう一度プロテスト）').toEqual({ screen: 'protest', phase: 'proTest', term: n0.term + 1 });
  const now = await look(browser);
  expect.soft([...now.problems, ...net]).toEqual([]);
});

// T-212 の完了条件3【動き】・K7：「あきらめる」（上の段）は2回押し。1回目は構える（data-armed）だけで、進行は進まず（game.current() が同じ）、
// 注意の文が替わる（data-armed-text）。構えても主ボタンの位置と注意の文の高さは変わらない。2回目で結果カード（T-215 までは「準備中」の result）へ進み、
// 引退の形はプロテストに通らなかった（ending が proTestFailed）
test('flow protest give up', async ({ app, browser }) => {
  const net = await guard(browser);
  const n0 = await openFail(app, browser, 'あきらめる');
  await mark(browser);
  await tap(browser, '#app [data-action="give-up"]', '1回目の「あきらめる」');
  const n1 = await readNotice(browser);
  expect.soft({ screen: n1.screen, phase: n1.phase, same: n1.same, ending: n1.ending, giveUp: n1.giveUp, primary: n1.primary, noteArmed: n1.note && n1.note.armed }, '1回目の「あきらめる」のあと（構えただけ）').toEqual({
    screen: 'protest', phase: 'proTest', same: true, ending: null, giveUp: { confirm: true, armed: true, primary: false, above: true }, primary: 'retry', noteArmed: true,
  });
  expect.soft(n1.note && n0.note && n1.note.text !== n0.note.text, `構えても注意の文が替わらない（${n0.note && n0.note.text}）`).toBe(true);
  expect.soft({ primary: n1.primaryRect, note: n1.note && n1.note.height }, '構えたあとの主ボタンの位置と注意の文の高さ（構える前と同じ）').toEqual({ primary: n0.primaryRect, note: n0.note && n0.note.height });
  await tap(browser, '#app [data-action="give-up"]', '2回目の「あきらめる」');
  const n2 = await readNotice(browser);
  expect.soft({ screen: n2.screen, unknown: n2.unknown, phase: n2.phase, ending: n2.ending }, '2回目の「あきらめる」のあと').toEqual({ screen: 'result', unknown: null, phase: 'result', ending: 'proTestFailed' });
  expect.soft((await readResult(browser)).bad, 'あきらめたあとの結果カードの中身（view.result のまま）').toEqual([]);
  const now = await look(browser);
  expect.soft([...now.problems, ...net]).toEqual([]);
});

// T-212 の完了条件3・K7：主ボタンだけを押し続けても「あきらめる」は押されない。見本 protest:fail から主ボタンだけを押し続け、
// 「準備中」か上限まで進む。「あきらめる」は出ているが、構えず、主ボタンにならない。
// 押した最初の1回は「もう一度受ける」で、次の画面は再受験の期の practice（あきらめて結果カードへ行かない）
test('flow primary from protest fail', async ({ app, browser }) => {
  const net = await guard(browser);
  await openFail(app, browser, '主ボタンだけ');
  await setScale(browser, 100);
  const r = await walkFrom(browser, await look(browser), 60);
  const where = `protest:fail から（押した順：${r.steps.join(' → ')}、着いた所：${r.end.unknown}、ending：${r.end.ending}）`;
  expect.soft(r.trouble.filter((x) => !x.includes('結果カードに着かない')), where).toEqual([]);
  expect.soft(r.steps.slice(0, 2), `${where}：最初の2つ`).toEqual(['protest', 'practice']);
  expect.soft({ armed: r.giveUps.armed, primary: r.giveUps.primary }, `${where}：主ボタンだけを押したときの「あきらめる」`).toEqual({ armed: 0, primary: 0 });
  expect.soft(r.giveUps.seen >= 1, `${where}：「あきらめる」が出ていた回数 ${r.giveUps.seen}（確かめになっていない）`).toBe(true);
  const now = await look(browser);
  expect.soft([...now.problems, ...net]).toEqual([]);
});

// ---- T-213 知らせ（2）：怪我の知らせ injury・移籍の話 transfer ----

// 画面に出してはいけない傷病の言い方の決まった語（M5 の回13。T-509 の下ごしらえ。D-135 (3)(4)・D-136 (3)）。
// T-509 で config.injury.labels と怪我のイベント・view.current の note が鍵ごと消えるので、config に頼らずに e2e の側で書く。
// もとの config.injury.labels の3つの言い方（light・mid・severe）と、「骨折」「打撲」「肋骨」
const INJURY_WORDS = ['カット・打撲', '拳・肋骨の骨折', '目・頭部の怪我', '骨折', '打撲', '肋骨'];

// 怪我の知らせの目印と、エンジンの状態を読む。傷病の言い方（決まった語 INJURY_WORDS と、まだあれば config.injury.labels と
// イベント・view.current の note）が #app の文字に出ていないかも見る（notesShown。D-053・D-066。labels・note は T-509 で消える）
const readInjury = (browser) => browser.evaluate((fixed) => {
  const app = document.getElementById('app');
  const cfg = globalThis.Dopa.config;
  const cur = globalThis.Dopa.ui.game.current();
  const view = cur ? cur.view : null;
  const attr = (sel, name) => { const n = app.querySelector(sel); return n ? n.getAttribute(name) : null; };
  const prim = Array.from(app.querySelectorAll('[data-primary]'));
  const pb = prim.length === 1 ? prim[0].getBoundingClientRect() : null;
  const below = pb ? Array.from(app.querySelectorAll('button')).filter((b) => b.getBoundingClientRect().top > pb.top + 0.5).length : null;
  const evs = cur ? (cur.events || []).filter((e) => e.type === 'injury') : [];
  const text = app.textContent;
  const labels = (cfg.injury && cfg.injury.labels) || {};
  const notes = [...fixed, ...Object.values(labels), ...evs.map((e) => e.note), view && view.current ? view.current.note : null].filter(Boolean);
  const severity = attr('[data-injury]', 'data-injury');
  const row = cfg.injury.severity.find((x) => x.key === severity) || null;
  const end = view ? cfg.career.endings.find((x) => x.key === view.ending) : null;
  const label = app.querySelector('[data-injury-label]');
  return {
    screen: app.getAttribute('data-screen'),
    unknown: app.getAttribute('data-screen-unknown'),
    phase: cur ? cur.state.phase : null,
    term: view && view.boxer ? view.boxer.term : null,
    ending: cur ? cur.state.ending || null : null,
    step: attr('.pr[data-step]', 'data-step'),
    noFight: view && view.condition ? view.condition.noFight : null,
    condInjury: view && view.condition && view.condition.injury ? { label: view.condition.injury.label, trainingRate: view.condition.injury.trainingRate } : null,
    ranked: !!(view && view.career && view.career.ranked && !view.career.title),
    form: attr('[data-injury-form]', 'data-injury-form'),
    severity,
    label: label ? label.textContent : null,
    wantLabel: row ? row.label : null,
    wantRankDelta: row && row.rankDelta ? String(row.rankDelta) : null,
    // T-225：その怪我で実際に動いた順位の差（ランキングの行は、これが0でないときだけ）
    viewRankDelta: view && view.phase === 'injury' && view.current ? view.current.rankDelta : null,
    current: view && view.phase === 'injury' && view.current ? { severity: view.current.severity, label: view.current.label } : null,
    events: evs.map((e) => ({ severity: e.severity, label: e.label, effect: e.effect, at: e.at })),
    notesShown: notes.filter((n) => text.includes(n)),
    effects: Array.from(app.querySelectorAll('[data-effect]')).map((n) => n.getAttribute('data-effect')),
    rate: attr('[data-effect="training"]', 'data-rate'),
    rankDelta: attr('[data-effect="ranking"]', 'data-rank-delta'),
    recovery: !!app.querySelector('[data-recovery]'),
    retire: !!app.querySelector('[data-retire-note]'),
    saved: attr('[data-saved]', 'data-saved'),
    wantSaved: end ? (end.saved ? 'yes' : 'no') : null,
    endingAttr: attr('[data-ending]', 'data-ending'),
    primary: prim.length === 1 ? prim[0].getAttribute('data-action') : `${prim.length}個`,
    primaryLast: below === 0,
    same: !!cur && window.__dopaMark === cur,
    html: app.outerHTML,
  };
}, INJURY_WORDS);

// 怪我の知らせの中身が形どおりか（where は失敗のときの見出し）。
// notice（重い怪我。局面 injury）：札は view.current の重さと label（config.injury.severity の label）。次の期の試合なし（view.condition.noFight が injury）、
//   練習の倍率（view.condition.injury.trainingRate）、ランキングの行は view.current.rankDelta が0でないときだけ（T-225。T-213 では
//   「ランカーで王座がなければ config の rankDelta」だったが、10位で動かないときも「1つ下がる」と出ていた。D-069 (2)）。回復力の1行がある。引退の文はない
// stop（ドクターストップ）：札はイベント（injury で effect が retire）の重さと label。ここで引退になること、名鑑に残るか（view.ending を config.career.endings に当てた saved）。
//   効き方の表と回復力の1行はない
// どちらも、部位の言い方を出さず、主ボタンは「次へ」ひとつで、いちばん下
function expectInjury(j, form, where) {
  expect.soft({ screen: j.screen, form: j.form, primary: j.primary, last: j.primaryLast, notesShown: j.notesShown }, `${where}：形・主ボタン・部位の言い方`).toEqual({
    screen: 'injury', form, primary: 'next', last: true, notesShown: [],
  });
  if (form === 'notice') {
    const moved = typeof j.viewRankDelta === 'number' && j.viewRankDelta !== 0;
    const want = ['noFight', 'training', ...(moved ? ['ranking'] : [])];
    expect.soft({
      phase: j.phase, severity: j.severity, label: j.label, effects: j.effects, rate: j.rate, rankDelta: j.rankDelta, recovery: j.recovery, retire: j.retire,
    }, `${where}：重い怪我の知らせの中身`).toEqual({
      phase: 'injury', severity: j.current && j.current.severity, label: j.current && j.current.label, effects: want,
      rate: j.condInjury ? String(j.condInjury.trainingRate) : '（view.condition.injury がない）', rankDelta: moved ? String(j.viewRankDelta) : null, recovery: true, retire: false,
    });
    expect.soft({ severity: j.severity, label: j.label, noFight: j.noFight }, `${where}：重い怪我の札と次の期の試合`).toEqual({ severity: 'mid', label: j.wantLabel, noFight: 'injury' });
  } else {
    const stop = j.events.find((e) => e.effect === 'retire') || null;
    expect.soft({
      phase: j.phase, ending: j.ending, severity: j.severity, label: j.label, effects: j.effects, recovery: j.recovery, retire: j.retire, saved: j.saved, endingAttr: j.endingAttr,
    }, `${where}：ドクターストップの知らせの中身`).toEqual({
      phase: 'result', ending: 'doctorStop', severity: stop && stop.severity, label: stop && stop.label, effects: [], recovery: false, retire: true, saved: j.wantSaved, endingAttr: 'doctorStop',
    });
    expect.soft({ severity: j.severity, label: j.label, saved: j.saved }, `${where}：ドクターストップの札と名鑑`).toEqual({ severity: 'severe', label: j.wantLabel, saved: 'no' });
  }
}

// ?screen= で開いた知らせ・進行で出た知らせが、待っても自動では進まない（待つのは STILL_MS と、練習・試合の待ち時間の長いほう。
// injury と transfer には待ち時間がない。待ち時間の倍率は1に戻してから待つ）
async function expectStill(browser, read, screen, where) {
  const a = await read(browser);
  await setScale(browser, 1);
  const ms = await browser.evaluate(() => Math.max(globalThis.Dopa.ui.timing.wait('practice'), globalThis.Dopa.ui.timing.wait('fight')));
  await pause(Math.max(STILL_MS, ms) + 300);
  const b = await read(browser);
  expect.soft({ screen: b.screen, same: b.html === a.html }, `${where}：${Math.max(STILL_MS, ms) + 300}ms 待ったあと（自動では進まない）`).toEqual({ screen, same: true });
}

// title から画面を押して、見本 injury・injury:stop・transfer と同じ選び方（ファイター、決めた階級、先輩なし、町ジム）で1期目の手前まで進める。
// 名前は「おまかせ」の1つ目（エンジンの suggestName(state, 0)。見本の作り方と同じ名前で、乱数の進み方も同じ）。
// 待ち時間は100倍（gymrank・止まったリール・fight を自動では進ませない）。返すのは町ジムを決めたあとの画面（序列のある町ジムなので gymrank）
// T-225：スタイルとジムを選べるようにした（setupGame。既定はファイター・町ジムで、setupTown はその呼び名）
async function setupTown(app, browser, seed, weightClass) {
  return setupGame(app, browser, seed, weightClass, 'fighter', 'town');
}
async function setupGame(app, browser, seed, weightClass, style, gymKey) {
  await toCreate(app, browser, seed);
  await setScale(browser, 100);
  await browser.locator('#app [data-action="suggest"]').tap();
  await browser.locator(`#app [data-style="${style}"]`).tap();
  await tap(browser, '#app [data-action="decide"][data-primary]', '「決定」');
  await tap(browser, '#app [data-action="next"][data-primary]', 'created の「次へ」');
  let now = await tap(browser, `#app button[data-weight="${weightClass}"]`, `「${weightClass}」のカード`);
  if (now.screen === 'weight') now = await tap(browser, `#app button[data-weight="${weightClass}"]`, `もう一度「${weightClass}」のカード`);
  now = await tap(browser, '#app [data-primary][data-action="chooseSeniors"]', '「先輩なしで進む」');
  now = await tap(browser, `#app [data-gym="${gymKey}"]`, `ジム ${gymKey}`);
  if (now.screen === 'gym') now = await tap(browser, `#app [data-gym="${gymKey}"]`, `もう一度ジム ${gymKey}（確認の2回目）`);
  const st = await browser.evaluate(() => {
    const s = globalThis.Dopa.ui.game.current().state;
    return { seed: s.seed, style: s.boxer.style, weightClass: s.boxer.weightClass };
  });
  expect.soft({ seed: st.seed, style: st.style, weightClass: st.weightClass }, `シード${seed}の選び方`).toEqual({ seed, style, weightClass });
  return now;
}

// 本物の流れ（シードごとに、エンジンを node で回して探した。バランスの値を動かしたら探し直す）。term は怪我の出る期のスピンの前の期
//   シード23・ミニマム級：12期のスピンで、ランキング戦の KO負けのあとドクターストップ（試合のある期。fight のあとに injury:stop）
//   シード3285・フライ級：7期（プロテストの再受験の期で試合なし）のスピンで、練習のドクターストップ（止まったリールのあとに injury:stop）
//   シード2・ミドル級：16期のスピンで、試合のあと重い怪我（fight のあとに injury:notice、「次へ」で次の期の practice）
//   シード1・ライト級：9期のスピンで、練習の軽い怪我（injury を出さずに fight → 次の期の practice）
// M6 の回18（T-603〜T-607 で道が変わった）に探し直した（スクラッチパッドの道具で、setupTown と同じ選び方をエンジンで node から歩き、
// 主ボタンの道の期ごとのスピンの怪我を数えた。形ごとに、それより前に injury を通らず、試合が王座に挑まない〔自動で進む〕いちばん小さいシード。
// 階級は minimum・fly・light・middle。重い怪我・軽い怪我は、そのあと次の期の practice に着くもの）：
//   シード32・ライト級：9期のスピンで、試合の重い怪我のドクターストップ（シード 1〜60 で試合のドクターストップはこれだけ）
//   シード3285・フライ級：表のまま（シード 1〜20000 のフライ級で、練習のドクターストップはこれだけ）
//   シード4・ミドル級：12期のスピンで、試合のあと中くらいの怪我（fight のあとに injury:notice、「次へ」で次の期の practice。1〔ライト・ミドル〕は「次へ」の先が promote）
//   シード5・ミドル級：12期のスピンで、練習の軽い怪我（3・5〔1期〕は、軽い怪我の期のあとが titlechoice・序列の発表で、次の期の practice に着かない）
const HURT_FLOWS = [
  { seed: 32, weightClass: 'light', term: 9, kind: 'stop', fought: true, at: 'fight' },
  { seed: 3285, weightClass: 'fly', term: 7, kind: 'stop', fought: false, at: 'training' },
  { seed: 4, weightClass: 'middle', term: 12, kind: 'notice', fought: true, at: 'fight' },
  { seed: 5, weightClass: 'middle', term: 12, kind: 'light', fought: true, at: 'training' },
];

// T-213 の完了条件1・2【動き】（本物のエンジン。1期＝1タップ）：title から画面を押して町ジムまで決め、主ボタンだけで怪我の出る期の
// スピンの前（practice:ready）まで進む（そこまでに injury を通らない）。そこから待ち時間を 0.05 倍にして「スピン」だけを押すと、
// 押さずに 止まったリール →（試合のある期は fight →）injury（ドクターストップは stop、重い怪我は notice の形）まで進んで止まる。
// 軽い怪我では injury を出さずに次の期の practice へ進む（その期のイベントに軽い怪我がある）。injury は待っても自動では進まない。
// 「次へ」で、ドクターストップは結果カード（T-215 までは「準備中」の result。引退の形 doctorStop）へ、重い怪我は次の期の practice（試合なし）へ
for (const f of HURT_FLOWS) {
  test(`flow injury auto seed ${f.seed}`, async ({ app, browser }) => {
    const net = await guard(browser);
    const start = await setupTown(app, browser, f.seed, f.weightClass);
    const r = await walkFrom(browser, start, 120, (n) => n.screen === 'practice' && n.practice && n.practice.step === 'ready' && n.term === f.term);
    const where = `シード${f.seed}（押した順：${r.steps.join(' → ')}）`;
    expect.soft(r.trouble, where).toEqual([]);
    expect.soft({ screen: r.end.screen, step: r.end.practice && r.end.practice.step, term: r.end.term }, `${where}：怪我の出る期の手前に着いた`).toEqual({ screen: 'practice', step: 'ready', term: f.term });
    expect.soft(r.steps.includes('injury'), `${where}：怪我の出る期の手前までに injury を通った`).toBe(false);
    await setScale(browser, 0.05);
    await recordFlow(browser);
    await browser.locator('#app [data-primary][data-action="spin"]').tap();
    const log = await waitFlow(browser, (x) => x.name.startsWith('injury') || x.name.startsWith('unknown:') || (x.name === 'practice:ready' && x.term === f.term + 1), WAIT_MS);
    // ドクターストップで引退した期は view.boxer.term が進まない（回35 で見た。エンジンは期の終わりの前に引退させる）。ほかは1つ進む
    const t = f.kind === 'stop' ? f.term : f.term + 1;
    const last = f.kind === 'light' ? `practice:ready@${t}` : `injury:${f.kind}@${t}`;
    expect.soft(names(log), `シード${f.seed}：「スピン」だけを押して通った所`).toEqual([`practice:ready@${f.term}`, `practice:stopped@${t}`, ...(f.fought ? [`fight:auto@${t}`] : []), last]);
    if (f.kind === 'light') {
      const p = await readInjury(browser);
      expect.soft(p.events.map((e) => `${e.severity}@${e.at}`), `シード${f.seed}：その期のイベントの怪我（軽い怪我のはず）`).toEqual([`light@${f.at}`]);
      expect.soft(p.condInjury && p.condInjury.label, `シード${f.seed}：次の期の状態の怪我の言い方`).toBe(await browser.evaluate(() => globalThis.Dopa.config.injury.severity.find((x) => x.key === 'light').label));
      expect.soft(log.some((x) => x.name.startsWith('injury')), `シード${f.seed}：軽い怪我で injury が出た`).toBe(false);
    } else {
      const j0 = await readInjury(browser);
      expectInjury(j0, f.kind, `シード${f.seed}`);
      expect.soft(injuryTextOf((await look(browser)).injuryText), `シード${f.seed}：導入の文とランキングの行（T-225）`).toEqual([]);
      expect.soft(j0.events.map((e) => e.at), `シード${f.seed}：怪我の出た所（その期のイベント）`).toEqual([f.at]);
      await expectStill(browser, readInjury, 'injury', `シード${f.seed}`);
      await mark(browser);
      const before = (await readInjury(browser)).html;
      await browser.locator('#app [data-primary][data-action="next"]').tap();
      await afterTap(browser, before);
      const j1 = await readInjury(browser);
      if (f.kind === 'stop') {
        expect.soft({ screen: j1.screen, unknown: j1.unknown, phase: j1.phase, ending: j1.ending, term: j1.term }, `シード${f.seed}：injury:stop の「次へ」のあと`).toEqual({
          screen: 'result', unknown: null, phase: 'result', ending: 'doctorStop', term: t,
        });
        const res = await readResult(browser);
        expect.soft({ bad: res.bad, saved: res.saved }, `シード${f.seed}：ドクターストップのあとの結果カード（view.result のまま、名鑑に残らない）`).toEqual({ bad: [], saved: 'no' });
      } else {
        expect.soft({ screen: j1.screen, step: j1.step, phase: j1.phase, term: j1.term, noFight: j1.noFight, ending: j1.ending, same: j1.same }, `シード${f.seed}：injury:notice の「次へ」のあと`).toEqual({
          screen: 'practice', step: 'ready', phase: 'term', term: t, noFight: 'injury', ending: null, same: false,
        });
      }
      await pause(500);
      const j2 = await readInjury(browser);
      expect.soft({ same: j2.html === j1.html }, `シード${f.seed}：進んだあと（二重に進まない）`).toEqual({ same: true });
    }
    const now = await look(browser);
    expect.soft([...now.problems, ...net]).toEqual([]);
  });
}

// T-213 の完了条件2【動き】（主ボタンで進める道）：ドクターストップの2つのシードを、町ジムを決めたあと主ボタンだけで最後まで押す。
// 試合のある期は fight の「次へ」、ない期は止まったリールの「スピン」（主ボタン）から injury（stop）へ寄り道し、injury の「次へ」で結果カード
// （T-215 までは「準備中」の result）に着く。怪我の知らせの出方は injuryRule（重い怪我・軽い怪我の期も含めて）
test('flow injury stop primary', async ({ app, browser }) => {
  const net = await guard(browser);
  const problems = [];
  for (const f of HURT_FLOWS.filter((x) => x.kind === 'stop')) {
    const start = await setupTown(app, browser, f.seed, f.weightClass);
    const r = await walkFrom(browser, start, 160);
    const where = `シード${f.seed}（押した順：${r.steps.join(' → ')}）`;
    expect.soft(r.trouble, where).toEqual([]);
    expect.soft(r.steps.slice(-3), `${where}：最後の3つ`).toEqual(f.fought ? ['practice', 'fight', 'injury'] : ['practice', 'practice', 'injury']);
    expect.soft(r.marks[r.marks.length - 1].injury, `${where}：最後の injury`).toEqual({ form: 'stop', severity: 'severe', label: await browser.evaluate(() => globalThis.Dopa.config.injury.severity.find((x) => x.key === 'severe').label) });
    expect.soft({ screen: r.end.screen, unknown: r.end.unknown, ending: r.end.ending, term: r.end.term }, `${where}：着いた所（引退した期は term が進まない）`).toEqual({ screen: 'result', unknown: null, ending: 'doctorStop', term: f.term });
    expect.soft(injuryRule(r), `${where}：怪我の知らせの出方`).toEqual([]);
    expect.soft(injuryTextRule(r), `${where}：怪我の知らせの導入の文とランキングの行（T-225）`).toEqual([]);
    expect.soft({ armed: r.transfers.armed, primary: r.transfers.primary }, `${where}：主ボタンだけを押したときの「移籍する」`).toEqual({ armed: 0, primary: 0 });
    problems.push(...(await look(browser)).problems);
  }
  expect.soft([...problems, ...net]).toEqual([]);
});

// T-213 の完了条件1・2【動き】・K3（見本 injury・injury:stop）：?screen= で開いた injury は、形どおりの中身で、待っても自動では進まない。
// 「次へ」（主ボタン、いちばん下）で、injury（重い怪我）は次の画面（次の期の practice。試合なし）へ、injury:stop は結果カード
// （T-215 までは「準備中」の result）へ進む。ページの中で同じ「次へ」を続けて2回 click しても、進むのは1回（2回目のあとも game.current() が同じ）
// T-225：見本ごとの怪我をした時とランキングの行の有無（text）。injury は試合のあとで順位が動く（1つ下がる）、injury:training は練習中で
// 10位のため動かない（行がない）、injury:stop は KO負けの試合のあと（ドクターストップには行がない）
const INJURY_PRESETS = [
  { preset: null, form: 'notice', text: { at: 'fight', ranking: true }, to: { screen: 'practice', unknown: null, phase: 'term', step: 'ready', ending: null } },
  { preset: 'training', form: 'notice', text: { at: 'training', ranking: false }, to: { screen: 'practice', unknown: null, phase: 'term', step: 'ready', ending: null } },
  { preset: 'stop', form: 'stop', text: { at: 'fight', ranking: false }, to: { screen: 'result', unknown: null, phase: 'result', step: null, ending: 'doctorStop' } },
];
test('flow injury next', async ({ app, browser }) => {
  const net = await guard(browser);
  const problems = [];
  for (const t of INJURY_PRESETS) {
    const name = t.preset ? `injury:${t.preset}` : 'injury';
    const url = `${PAGE}?screen=injury${t.preset ? `&preset=${t.preset}` : ''}`;
    await app.open(url);
    await waitReady(browser);
    const j0 = await readInjury(browser);
    expectInjury(j0, t.form, name);
    const jt = (await look(browser)).injuryText;
    expect.soft(injuryTextOf(jt), `${name}：導入の文とランキングの行（T-225）`).toEqual([]);
    expect.soft({ at: jt && jt.at, ranking: !!(jt && jt.rankAttr !== null) }, `${name}：怪我をした時とランキングの行の有無（見本の約束）`).toEqual(t.text);
    await expectStill(browser, readInjury, 'injury', name);
    await mark(browser);
    await tap(browser, '#app [data-primary][data-action="next"]', `${name} の「次へ」`);
    const j1 = await readInjury(browser);
    expect.soft({ screen: j1.screen, unknown: j1.unknown, phase: j1.phase, step: j1.step, ending: j1.ending, term: j1.term, same: j1.same }, `${name}：「次へ」を押したあと`).toEqual({ ...t.to, term: j0.term, same: false });
    if (t.form === 'notice') expect.soft(j1.noFight, `${name}：次の期の試合`).toBe('injury');
    // 続けて2回 click
    await app.open(url);
    await waitReady(browser);
    const twice = await clickTwice(browser, '#app [data-primary][data-action="next"]');
    expect.soft(twice, `${name}：「次へ」を続けて2回押しても進むのは1回`).toEqual({ found: true, moved: true, same: true });
    problems.push(...(await look(browser)).problems);
  }
  expect.soft([...problems, ...net]).toEqual([]);
});

// ---- T-225 重い怪我の知らせの出し分け・3回目のプロテスト不合格・二重押しの止め ----

// ページの中で、selector のボタンを続けて2回 click する（間に描き直しを待たない）。1回目で game.current() が変わり（moved）、
// 2回目のあとも1回目のあとと同じ（same）なら、進んだのは1回だけ。ボタンがなければ found が偽
async function clickTwice(browser, selector) {
  return browser.evaluate((sel) => {
    const g = globalThis.Dopa.ui.game;
    const b = document.querySelector(sel);
    if (!b) return { found: false, moved: false, same: false };
    const before = g.current();
    b.click();
    const after = g.current();
    b.click();
    return { found: true, moved: after !== before, same: after === g.current() };
  }, selector);
}

// 引退の形 proTestFailed の言い方と名鑑に残るか（config.career.endings）と、受けた回数の上限（config.career.proTest.maxAttempts）
const proTestEnd = (browser) => browser.evaluate(() => {
  const cfg = globalThis.Dopa.config;
  const e = cfg.career.endings.find((x) => x.key === 'proTestFailed');
  return { label: e ? e.label : null, saved: e ? !!e.saved : null, max: cfg.career.proTest.maxAttempts };
});

// 3回目の不合格（protest:last の形）を開いたところが約束どおりか（完了条件3）：形の目印 last、結果の札「不合格」、受けた回数が上限、
// 引退の知らせ（引退の形 proTestFailed と、名鑑に残るか。「あきらめる」の注意の文と同じ言い方）、主ボタン「次へ」だけ
// （「もう一度受ける」「あきらめる」と2回押しのボタンはない）、操作は next だけ
async function expectLast(browser, n, where) {
  const e = await proTestEnd(browser);
  const retireText = `ここで引退：${e.label}（${e.saved ? '名鑑に残る' : '名鑑に残らない'}）`;
  expect.soft({
    screen: n.screen, phase: n.phase, form: n.form, result: n.result, attempts: n.attempts, maxAttempts: n.maxAttempts, primary: n.primary,
    giveUp: n.giveUp, retry: n.retry, confirms: n.confirms, actions: n.actions, retire: n.retire,
  }, `${where}：3回目の不合格の画面`).toEqual({
    screen: 'protest', phase: 'proTest', form: 'last', result: 'fail', attempts: String(e.max), maxAttempts: e.max, primary: 'next',
    giveUp: null, retry: false, confirms: 0, actions: ['next'], retire: { key: 'proTestFailed', saved: e.saved ? 'yes' : 'no', text: retireText },
  });
}

// T-225 の完了条件3・4【動き】・K3（見本 protest:last）：?screen= で開いた3回目の不合格は、約束どおりの中身で、待っても自動では進まない。
// 「次へ」（主ボタン）で結果カード（T-215 までは「準備中」の result）へ進み、引退の形はプロテストに通らなかった（ending が proTestFailed）。
// 進んだあと二重に進まない。ページの中で「次へ」を続けて2回 click しても、進むのは1回
test('flow protest last', async ({ app, browser }) => {
  const net = await guard(browser);
  const url = `${PAGE}?screen=protest&preset=last`;
  await app.open(url);
  await waitReady(browser);
  const n0 = await readNotice(browser);
  await expectLast(browser, n0, 'protest:last');
  await expectStill(browser, readNotice, 'protest', 'protest:last');
  await mark(browser);
  await tap(browser, '#app [data-primary][data-action="next"]', 'protest:last の「次へ」');
  const n1 = await readNotice(browser);
  expect.soft({ screen: n1.screen, unknown: n1.unknown, phase: n1.phase, ending: n1.ending, term: n1.term, same: n1.same }, 'protest:last：「次へ」を押したあと').toEqual({
    screen: 'result', unknown: null, phase: 'result', ending: 'proTestFailed', term: n0.term, same: false,
  });
  await pause(500);
  const n2 = await readNotice(browser);
  expect.soft({ same: n2.html === n1.html }, 'protest:last：進んだあと（二重に進まない）').toEqual({ same: true });
  await app.open(url);
  await waitReady(browser);
  expect.soft(await clickTwice(browser, '#app [data-primary][data-action="next"]'), 'protest:last：「次へ」を続けて2回押しても進むのは1回').toEqual({ found: true, moved: true, same: true });
  const now = await look(browser);
  expect.soft([...now.problems, ...net]).toEqual([]);
});

// T-225 の完了条件4【動き】（本物の起動。dev-ui の見本 protest:last と同じ選び方）：?seed=278 の title から画面を押して、
// ボクサーファイター・バンタム級・先輩なし・根性ジムに決め、主ボタンだけを押し続ける。プロテストは「もう一度受ける」（主ボタン）で2回受け直し、
// 3回目に落ちると protest は last の形（ask・ask・last の順）。その「次へ」で結果カード（T-215 までは「準備中」の result。ending が proTestFailed）に着く。
// 3回目の不合格の中身は見本 protest:last と同じ（view.current・選手の名前と期が同じ。見本が本物の流れで届く所にあることの確かめ）。
// 主ボタンだけでは「あきらめる」を押さない
test('flow protest last real', async ({ app, browser }) => {
  const net = await guard(browser);
  const start = await setupGame(app, browser, 278, 'bantam', 'boxerFighter', 'spirit');
  const r = await walkFrom(browser, start, 120, (n) => n.protestForm === 'last');
  const where = `シード278（押した順：${r.steps.join(' → ')}）`;
  expect.soft(r.trouble, where).toEqual([]);
  expect.soft(r.marks.filter((m) => m.screen === 'protest').map((m) => m.protestForm), `${where}：通った protest の形`).toEqual(['ask', 'ask']);
  const n0 = await readNotice(browser);
  await expectLast(browser, n0, where);
  const real = await browser.evaluate(() => { const c = globalThis.Dopa.ui.game.current(); return JSON.stringify({ current: c.view.current, name: c.view.boxer.name, term: c.view.boxer.term }); });
  await mark(browser);
  await tap(browser, '#app [data-primary][data-action="next"]', '3回目の不合格の「次へ」');
  const n1 = await readNotice(browser);
  expect.soft({ screen: n1.screen, unknown: n1.unknown, phase: n1.phase, ending: n1.ending, same: n1.same }, `${where}：3回目の不合格の「次へ」のあと`).toEqual({
    screen: 'result', unknown: null, phase: 'result', ending: 'proTestFailed', same: false,
  });
  // T-215：本物の流れで着いた結果カードが見本 result:protest と同じ（view.result が同じ）で、中身が view.result のまま
  const realRes = await readResult(browser);
  expect.soft(realRes.bad, `${where}：結果カードの中身（view.result のまま）`).toEqual([]);
  expect.soft({ armed: r.giveUps.armed, primary: r.giveUps.primary, seen: r.giveUps.seen }, `${where}：主ボタンだけを押したときの「あきらめる」（聞かれた2回だけ出る）`).toEqual({ armed: 0, primary: 0, seen: 2 });
  expect.soft(injuryRule(r), `${where}：怪我の知らせの出方`).toEqual([]);
  const problems = (await look(browser)).problems;
  await app.open(`${PAGE}?screen=protest&preset=last`);
  await waitReady(browser);
  const preset = await browser.evaluate(() => { const c = globalThis.Dopa.ui.game.current(); return JSON.stringify({ current: c.view.current, name: c.view.boxer.name, term: c.view.boxer.term }); });
  expect.soft(real, `${where}：本物の流れの3回目の不合格が見本 protest:last と同じ`).toBe(preset);
  await app.open(`${PAGE}?screen=result&preset=protest`);
  await waitReady(browser);
  expect.soft(realRes.json, `${where}：本物の流れの結果カード（view.result）が見本 result:protest と同じ`).toBe((await readResult(browser)).json);
  expect.soft([...problems, ...(await look(browser)).problems, ...net]).toEqual([]);
});

// T-225 の完了条件1・2【動き】（本物の起動。見本 injury:training と同じ選び方：シード16・ファイター・ライト級・先輩なし・町ジム）：
// （M6 の回18：T-608 で見本 injury:training がシード16 → 233 になったので、ここも 233。主ボタンの道で最初の injury が10期の練習中の重い怪我）
// 主ボタンだけで、練習中の重い怪我の injury（notice の形）まで進む。導入の文は練習中の文（data-intro が training）で、
// 10位で順位が動かない（view.current.rankDelta が0）のでランキングの行がない。中身は見本 injury:training と同じ。
// 途中で通った injury も含めて、導入の文とランキングの行はエンジンの値どおり（injuryTextRule）。「次へ」で次の期の practice（試合なし）
test('flow injury training real', async ({ app, browser }) => {
  const net = await guard(browser);
  const start = await setupTown(app, browser, 233, 'light');
  const r = await walkFrom(browser, start, 160, (n) => !!(n.injuryText && n.injuryText.form === 'notice' && n.injuryText.at === 'training'));
  const where = `シード233（押した順：${r.steps.join(' → ')}）`;
  expect.soft(r.trouble, where).toEqual([]);
  const now = await look(browser);
  const jt = now.injuryText;
  expect.soft({ screen: now.screen, form: jt && jt.form, at: jt && jt.at, intro: jt && jt.intro, rankDelta: jt && jt.rankDelta, rankAttr: jt && jt.rankAttr }, `${where}：着いた injury`).toEqual({
    screen: 'injury', form: 'notice', at: 'training', intro: 'training', rankDelta: 0, rankAttr: null,
  });
  expect.soft(injuryTextOf(jt), `${where}：導入の文とランキングの行`).toEqual([]);
  expect.soft(injuryTextRule(r), `${where}：途中で通った injury の導入の文とランキングの行`).toEqual([]);
  // injuryRule は、着いた injury の手前で記録が切れるので使わない。代わりに、着く直前が止まったリールで、その期のイベントに重い怪我があることを見る
  // M6 の回18：見本 injury:training（シード233・10期）の期は、練習中の重い怪我のあとも同じ期の試合がある（重い怪我の効き noFight は次の期）。
  // その形では、着く直前はその期の試合（fight）で、その前がその期の止まったリール。どちらもその期のイベントに重い怪我
  const lastMark = r.marks[r.marks.length - 1];
  const fought = !!lastMark && lastMark.screen === 'fight';
  const tail = r.marks.slice(fought ? -2 : -1).map((m) => ({ screen: m.screen, step: m.step, term: m.term, hurt: m.hurt }));
  const t = lastMark ? lastMark.term : null;
  const wantTail = [{ screen: 'practice', step: 'stopped', term: t, hurt: ['mid'] }].concat(fought ? [{ screen: 'fight', step: null, term: t, hurt: ['mid'] }] : []);
  expect.soft(tail, `${where}：着く直前（試合のある期は、止まったリール → 試合）`).toEqual(wantTail);

  expectInjury(await readInjury(browser), 'notice', where);
  const real = await browser.evaluate(() => { const c = globalThis.Dopa.ui.game.current(); return JSON.stringify({ current: c.view.current, name: c.view.boxer.name, term: c.view.boxer.term }); });
  await mark(browser);
  await tap(browser, '#app [data-primary][data-action="next"]', '練習中の重い怪我の「次へ」');
  const j1 = await readInjury(browser);
  expect.soft({ screen: j1.screen, step: j1.step, phase: j1.phase, noFight: j1.noFight, ending: j1.ending, same: j1.same }, `${where}：「次へ」のあと`).toEqual({
    screen: 'practice', step: 'ready', phase: 'term', noFight: 'injury', ending: null, same: false,
  });
  const problems = (await look(browser)).problems;
  await app.open(`${PAGE}?screen=injury&preset=training`);
  await waitReady(browser);
  const preset = await browser.evaluate(() => { const c = globalThis.Dopa.ui.game.current(); return JSON.stringify({ current: c.view.current, name: c.view.boxer.name, term: c.view.boxer.term }); });
  expect.soft(real, `${where}：本物の流れの練習中の重い怪我が見本 injury:training と同じ`).toBe(preset);
  expect.soft([...problems, ...(await look(browser)).problems, ...net]).toEqual([]);
});

// T-225 の完了条件4【動き】：protest の主ボタン（合格・免除の「次へ」、不合格で聞かれているときの「もう一度受ける」、3回目の不合格の「次へ」）と、
// injury の主ボタン（重い怪我・練習中の重い怪我・ドクターストップの「次へ」）は、ページの中で続けて2回 click しても進むのは1回。
// 「あきらめる」（上の段、2回押し）は、続けて3回 click しても、構える → 結果カードへ進む の1回だけで、3回目は操作をかけない
const DOUBLE_PRESETS = [
  { screen: 'protest', preset: null, action: 'next' },
  { screen: 'protest', preset: 'exempt', action: 'next' },
  { screen: 'protest', preset: 'fail', action: 'retry' },
  { screen: 'protest', preset: 'last', action: 'next' },
  { screen: 'injury', preset: null, action: 'next' },
  { screen: 'injury', preset: 'training', action: 'next' },
  { screen: 'injury', preset: 'stop', action: 'next' },
];
test('flow double press', async ({ app, browser }) => {
  const net = await guard(browser);
  const problems = [];
  for (const t of DOUBLE_PRESETS) {
    const name = t.preset ? `${t.screen}:${t.preset}` : t.screen;
    await app.open(`${PAGE}?screen=${t.screen}${t.preset ? `&preset=${t.preset}` : ''}`);
    await waitReady(browser);
    expect.soft(await clickTwice(browser, `#app [data-primary][data-action="${t.action}"]`), `${name}：主ボタン（${t.action}）を続けて2回押しても進むのは1回`).toEqual({ found: true, moved: true, same: true });
    problems.push(...(await look(browser)).problems);
  }
  await app.open(`${PAGE}?screen=protest&preset=fail`);
  await waitReady(browser);
  const thrice = await browser.evaluate(() => {
    const g = globalThis.Dopa.ui.game;
    const b = document.querySelector('#app [data-action="give-up"]');
    if (!b) return null;
    const s0 = g.current();
    b.click();
    const s1 = g.current();
    b.click();
    const s2 = g.current();
    b.click();
    const s3 = g.current();
    return { armedOnly: s1 === s0, moved: s2 !== s1, same: s3 === s2, phase: s3.state.phase, ending: s3.state.ending || null };
  });
  expect.soft(thrice, 'protest:fail：「あきらめる」を続けて3回押す（1回目は構えるだけ、2回目で結果カード、3回目は操作をかけない）').toEqual({
    armedOnly: true, moved: true, same: true, phase: 'result', ending: 'proTestFailed',
  });
  problems.push(...(await look(browser)).problems);
  expect.soft([...problems, ...net]).toEqual([]);
});

// T-225 の完了条件4【動き】：protest の主ボタンで操作が rejected になったときは、止めを外す（もう一度押せば操作をかける）。
// エンジンが rejected を返す場面は見本にないので、Dopa.ui.game.act を1回目だけ { ok: false } を返す形に差し替えて確かめる（画面の止めの確かめ。
// エンジンには触れない。確かめのあと元に戻す）。1回目の click は画面を変えず、2回目の click で本物の act が呼ばれて進む
const REJECT_PRESETS = [
  { preset: 'last', action: 'next', to: 'result' },
  { preset: 'fail', action: 'retry', to: 'term' },
];
test('flow protest rejected unlock', async ({ app, browser }) => {
  const net = await guard(browser);
  const problems = [];
  for (const t of REJECT_PRESETS) {
    await app.open(`${PAGE}?screen=protest&preset=${t.preset}`);
    await waitReady(browser);
    const r = await browser.evaluate((action) => {
      const g = globalThis.Dopa.ui.game;
      const orig = g.act;
      let calls = 0;
      g.act = function (data, a, opts) {
        calls += 1;
        if (calls === 1) return { ok: false, reason: 'e2e の確かめ' };
        return orig.call(this, data, a, opts);
      };
      try {
        const b = document.querySelector(`#app [data-primary][data-action="${action}"]`);
        if (!b) return null;
        const s0 = g.current();
        b.click();
        const s1 = g.current();
        b.click();
        const s2 = g.current();
        return { calls, rejectedStays: s1 === s0, moved: s2 !== s0, phase: s2.state.phase };
      } finally {
        g.act = orig;
      }
    }, t.action);
    expect.soft(r, `protest:${t.preset}：rejected のあと、もう一度押すと進む`).toEqual({ calls: 2, rejectedStays: true, moved: true, phase: t.to });
    problems.push(...(await look(browser)).problems);
  }
  expect.soft([...problems, ...net]).toEqual([]);
});

// 移籍の話の目印と、エンジンの状態を読む。主ボタンと「移籍する」の位置、注意の文も
const readTransfer = (browser) => browser.evaluate(() => {
  const app = document.getElementById('app');
  const cfg = globalThis.Dopa.config;
  const cur = globalThis.Dopa.ui.game.current();
  const view = cur ? cur.view : null;
  const c = view && view.phase === 'transfer' && view.current ? view.current : null;
  const attr = (sel, name) => { const n = app.querySelector(sel); return n ? n.getAttribute(name) : null; };
  const text = (sel) => { const n = app.querySelector(sel); return n ? n.textContent : null; };
  const prim = Array.from(app.querySelectorAll('[data-primary]'));
  const pb = prim.length === 1 ? prim[0].getBoundingClientRect() : null;
  const below = pb ? Array.from(app.querySelectorAll('button')).filter((b) => b.getBoundingClientRect().top > pb.top + 0.5).length : null;
  const tb = app.querySelector('[data-action="transfer"]');
  const tr = tb ? tb.getBoundingClientRect() : null;
  const note = app.querySelector('[data-confirm-note]');
  // T-729（D-201）：左がいまのジム、右が誘ってきたジム。欄ごとに [左右, 種類のキー, 種類の名前, 名前, ひとこと]
  const heads = Array.from(app.querySelectorAll('[data-gym]')).map((n) => [n.getAttribute('data-side'), n.getAttribute('data-gym'), ...['[data-kind]', '[data-gym-name]', '[data-trait]'].map((q) => n.querySelector(q).textContent)]);
  const changes = (side) => Array.from(app.querySelectorAll(`[data-changes="${side}"] [data-change]`)).map((n) => [n.getAttribute('data-change'), n.textContent]);
  const compare = (side) => c.compare.filter((r) => r.better === side).map((r) => [r.key, r.label + r.offer]);
  return {
    screen: app.getAttribute('data-screen'),
    unknown: app.getAttribute('data-screen-unknown'),
    phase: cur ? cur.state.phase : null,
    term: view && view.boxer ? view.boxer.term : null,
    step: attr('.pr[data-step]', 'data-step'),
    gym: view && view.gym ? view.gym.key : null,
    gymName: view && view.gym ? view.gym.name : null,
    condTransfer: view && view.condition ? view.condition.transfer : null,
    condRate: view && view.condition ? view.condition.trainingRate : null,
    wantRate: cfg.gymTransfer.trainingRate,
    current: c ? { at: c.at, gym: c.gym, name: c.name, label: c.label } : null,
    shown: {
      reason: attr('[data-reason]', 'data-reason'),
      class: text('[data-state] [data-class]'),
      record: text('[data-state] [data-record]'),
      abilities: Array.from(app.querySelectorAll('[data-state] [data-ability]')).map((n) => [n.getAttribute('data-ability'), n.querySelector('[data-value]').textContent, n.querySelector('[data-rank]').textContent]),
      heads,
      offerChanges: changes('offer'),
      nowChanges: changes('now'),
    },
    want: c ? {
      reason: c.at,
      class: view.career.classLabel,
      record: globalThis.Dopa.ui.seniorCard.recordText(view.career.record),
      abilities: [['total', String(view.total), view.totalRank], ...view.abilities.map((a) => [a.key, String(a.value), a.rank])],
      heads: [['now', c.now.gym, c.now.label, c.now.name, c.now.trait], ['offer', c.gym, c.label, c.name, c.trait]],
      offerChanges: compare('offer'),
      nowChanges: compare('now'),
    } : null,
    primary: prim.length === 1 ? prim[0].getAttribute('data-action') : `${prim.length}個`,
    primaryLast: below === 0,
    primaryRect: pb ? [pb.top, pb.bottom, pb.height].map(Math.round).join(',') : null,
    move: tb ? { confirm: tb.hasAttribute('data-confirm'), armed: tb.hasAttribute('data-armed'), primary: tb.hasAttribute('data-primary'), above: !!pb && tr.bottom <= pb.top + 0.5 } : null,
    note: note ? { armed: note.hasAttribute('data-armed-text'), text: note.textContent, height: Math.round(note.getBoundingClientRect().height) } : null,
    vscroll: document.documentElement.scrollHeight > innerHeight,
    same: !!cur && window.__dopaMark === cur,
    html: app.outerHTML,
  };
});

// 移籍の話の動きのテストが開く見本：transfer:rich（プロ転向のとき、金満ジムの誘い）。T-729 で既定の見本が根性ジム（序列なし）に
// 替わったので、移ったあとに序列の発表（gymrank）を通るこの見本に替えた（前の既定の見本と同じシード）
const TRANSFER_OPEN = `${PAGE}?screen=transfer&preset=rich`;

// 見込み（E60）が出そろうまで待つ。途中は進み具合の字が変わり続けるので、「押しても画面が変わらない」「待っても変わらない」の確かめが
// 効かない。返すのは、画面に出たおすすめ・行・札と、Dopa.engine.forecast から作った「こうなるはず」
async function readForecast(browser, where, { timeoutMs = 30_000 } = {}) {
  const until = Date.now() + timeoutMs;
  const key = () => browser.evaluate(() => { const n = document.querySelector('#app [data-advice]'); return n ? n.getAttribute('data-advice') : null; });
  let now = await key();
  while (now === 'running' && Date.now() < until) {
    await pause(50);
    now = await key();
  }
  expect(['offer', 'now', 'same'].includes(now), `${where}：見込みが ${timeoutMs / 1000} 秒で出そろわない（data-advice=${now}）`).toBe(true);
  return browser.evaluate(() => {
    const app = document.getElementById('app');
    const D = globalThis.Dopa;
    const job = D.engine.forecast(D.ui.game.current().state);
    job.run(job.total);
    const f = job.view();
    const text = (sel) => { const n = app.querySelector(sel); return n ? n.textContent : null; };
    const side = (r, k) => (r.better === k ? '▲' : '') + r[k].text;
    return {
      shown: {
        advice: app.querySelector('[data-advice]').getAttribute('data-advice'),
        label: text('[data-advice-label]'),
        reason: text('[data-advice-reason]'),
        note: text('[data-forecast-note]'),
        rows: Array.from(app.querySelectorAll('[data-forecast] [data-row]')).map((n) => [n.getAttribute('data-row'), n.getAttribute('data-better'), ...['now', 'offer'].map((k) => n.querySelector(`[data-side="${k}"]`).textContent)]),
        advised: Array.from(app.querySelectorAll('[data-advised]')).map((n) => n.getAttribute('data-action')),
        tags: app.querySelectorAll('[data-advised-tag]').length,
      },
      want: {
        advice: f.advice.key,
        label: f.advice.label,
        reason: f.advice.reason,
        note: f.note,
        rows: f.rows.map((r) => [r.key, r.better, side(r, 'now'), side(r, 'offer')]),
        advised: { offer: ['transfer'], now: ['stay'], same: [] }[f.advice.key],
        tags: f.advice.key === 'same' ? 0 : 1,
      },
    };
  });
}

// 見本 transfer:rich を開き、見込みが出そろったところ（完了条件3・4〜7）：中身は view・config・Dopa.engine.forecast の値。
// 主ボタンは「いまのジムに残る」（data-action="stay"）でいちばん下。「移籍する」は2回押し（data-confirm）で、構えておらず、主ボタンではなく、上の段
async function openTransfer(app, browser, name) {
  await app.open(TRANSFER_OPEN);
  await waitReady(browser);
  const f = await readForecast(browser, name);
  expect.soft(f.shown, `${name}：見込みとおすすめ（Dopa.engine.forecast のまま。E60）`).toEqual(f.want);
  const t = await readTransfer(browser);
  expect.soft({ screen: t.screen, phase: t.phase, primary: t.primary, last: t.primaryLast, move: t.move, noteArmed: t.note && t.note.armed }, `${name}：開いた transfer`).toEqual({
    screen: 'transfer', phase: 'transfer', primary: 'stay', last: true, move: { confirm: true, armed: false, primary: false, above: true }, noteArmed: false,
  });
  expect.soft(t.shown, `${name}：移籍の話の中身（view のまま）`).toEqual(t.want);
  expect.soft({ at: t.current && t.current.at, gym: t.current && t.current.gym }, `${name}：見本の話（プロ転向のときの金満ジム）`).toEqual({ at: 'proDebut', gym: 'rich' });
  return t;
}

// T-213 の完了条件3・K3：?screen= で開いた transfer は待っても自動では進まない
test('flow transfer still', async ({ app, browser }) => {
  const net = await guard(browser);
  await openTransfer(app, browser, '待つ');
  await expectStill(browser, readTransfer, 'transfer', 'transfer');
  const now = await look(browser);
  expect.soft([...now.problems, ...net]).toEqual([]);
});

// T-213 の完了条件3【動き】：「いまのジムに残る」（主ボタン）→ 次の画面（次の期の practice、スピンの前）。ジムは変わらず、移籍した期の状態もない
test('flow transfer stay', async ({ app, browser }) => {
  const net = await guard(browser);
  const t0 = await openTransfer(app, browser, 'いまのジムに残る');
  await mark(browser);
  await tap(browser, '#app [data-primary][data-action="stay"]', '「いまのジムに残る」');
  const t1 = await readTransfer(browser);
  expect.soft({ screen: t1.screen, step: t1.step, phase: t1.phase, term: t1.term, gym: t1.gym, condTransfer: t1.condTransfer, condRate: t1.condRate, same: t1.same }, '「いまのジムに残る」を押したあと').toEqual({
    screen: 'practice', step: 'ready', phase: 'term', term: t0.term, gym: t0.gym, condTransfer: null, condRate: 1, same: false,
  });
  const now = await look(browser);
  expect.soft([...now.problems, ...net]).toEqual([]);
});

// T-213 の完了条件3【動き】・K7：「移籍する」（上の段）は2回押し。1回目は構える（data-armed）だけで、進行は進まず（game.current() が同じ）、
// 注意の文が替わる（data-armed-text）。構えても主ボタンの位置と注意の文の高さは変わらず、縦にあふれない。
// 2回目で移る：序列のある金満ジムなので序列の発表（gymrank）へ進み、view.gym が誘ってきたジムになり、移籍した期の状態
// （view.condition.transfer、練習の倍率 config.gymTransfer.trainingRate）が入る。gymrank の「次へ」で次の期の practice へ（ジムは移ったまま）
test('flow transfer move', async ({ app, browser }) => {
  const net = await guard(browser);
  const t0 = await openTransfer(app, browser, '移籍する');
  await setScale(browser, 100); // 移ったあとの gymrank を自動では進ませない
  await mark(browser);
  await tap(browser, '#app [data-action="transfer"]', '1回目の「移籍する」');
  const t1 = await readTransfer(browser);
  expect.soft({ screen: t1.screen, phase: t1.phase, same: t1.same, gym: t1.gym, move: t1.move, primary: t1.primary, noteArmed: t1.note && t1.note.armed, vscroll: t1.vscroll }, '1回目の「移籍する」のあと（構えただけ）').toEqual({
    screen: 'transfer', phase: 'transfer', same: true, gym: t0.gym, move: { confirm: true, armed: true, primary: false, above: true }, primary: 'stay', noteArmed: true, vscroll: false,
  });
  expect.soft(t1.note && t0.note && t1.note.text !== t0.note.text, `構えても注意の文が替わらない（${t0.note && t0.note.text}）`).toBe(true);
  expect.soft({ primary: t1.primaryRect, note: t1.note && t1.note.height }, '構えたあとの主ボタンの位置と注意の文の高さ（構える前と同じ）').toEqual({ primary: t0.primaryRect, note: t0.note && t0.note.height });
  await tap(browser, '#app [data-action="transfer"]', '2回目の「移籍する」');
  const t2 = await readTransfer(browser);
  expect.soft({ screen: t2.screen, phase: t2.phase, term: t2.term, gym: t2.gym, rate: t2.condTransfer && t2.condTransfer.trainingRate, condRate: t2.condRate, same: t2.same }, '2回目の「移籍する」のあと').toEqual({
    screen: 'gymrank', phase: 'rankAnnounce', term: t0.term, gym: t0.current.gym, rate: t0.wantRate, condRate: t0.wantRate, same: false,
  });
  await tap(browser, '#app [data-primary][data-action="next"]', '移ったあとの gymrank の「次へ」');
  const t3 = await readTransfer(browser);
  expect.soft({ screen: t3.screen, step: t3.step, phase: t3.phase, term: t3.term, gym: t3.gym }, '移ったあとの gymrank の「次へ」のあと').toEqual({
    screen: 'practice', step: 'ready', phase: 'term', term: t0.term, gym: t0.current.gym,
  });
  const now = await look(browser);
  expect.soft([...now.problems, ...net]).toEqual([]);
});

// T-213 の完了条件3・K6・K7（構えた状態の見た目。基準画像にはない。証拠の画像は attempt の screenshots/）：「移籍する」を1回押して構えても、
// ページは縦にも横にもあふれず、主ボタンの位置と注意の文の高さは構える前と同じで、注意の文が欄の中で切れない（scrollHeight が clientHeight 以下）。
// 360×640 の環境では 360×560 でも確かめる
test('flow transfer armed fit', async ({ app, browser }) => {
  const net = await guard(browser);
  const problems = [];
  await app.open(TRANSFER_OPEN);
  await waitReady(browser);
  const vp = await browser.evaluate(() => `${innerWidth}x${innerHeight}`);
  const sizes = [null];
  if (vp === '360x640') sizes.push(SHORT_VIEWPORT);
  const clip = () => browser.evaluate(() => {
    const n = document.querySelector('#app [data-confirm-note]');
    return { clipped: !!n && n.scrollHeight > n.clientHeight + 0.5, hscroll: document.documentElement.scrollWidth > innerWidth };
  });
  for (const size of sizes) {
    if (size) await browser.setViewport(size);
    const where = size ? '360x560' : vp;
    const t0 = await openTransfer(app, browser, where);
    const c0 = await clip();
    await tap(browser, '#app [data-action="transfer"]', `${where}：1回目の「移籍する」`);
    const t1 = await readTransfer(browser);
    const c1 = await clip();
    expect.soft({ armed: t1.move && t1.move.armed, noteArmed: t1.note && t1.note.armed, vscroll: t1.vscroll, primary: t1.primaryRect, note: t1.note && t1.note.height, before: c0, after: c1 }, `${where}：構えた状態の見た目`).toEqual({
      armed: true, noteArmed: true, vscroll: false, primary: t0.primaryRect, note: t0.note && t0.note.height, before: { clipped: false, hscroll: false }, after: { clipped: false, hscroll: false },
    });
    await app.screenshot(`transfer-armed-${where}`);
    problems.push(...(await look(browser)).problems);
  }
  expect.soft([...problems, ...net]).toEqual([]);
});

// T-729 の完了条件6・7【動き】：見込みを試している途中（data-advice="running"）でもボタンは押せて、押せば次の画面へ進み、試すのをやめる
// （少し待っても例外がなく、画面が移籍の話に戻らない）。残るのがおすすめの見本 transfer:stay では、札が主ボタン「いまのジムに残る」に付き、
// 2つのボタンの位置は見込みが出る前と同じ
test('flow transfer running', async ({ app, browser }) => {
  const net = await guard(browser);
  const problems = [];
  await app.open(`${PAGE}?screen=transfer`);
  await waitReady(browser);
  // 試し終わる前に押すため、開き直しと押すのを1つの処理で行う（Dopa.ui.show で同じ data を描き直すと、試すのも始めから）
  const r = await browser.evaluate(() => {
    const ui = globalThis.Dopa.ui;
    const app = document.getElementById('app');
    ui.show('transfer', ui.game.current(), null);
    const before = app.querySelector('[data-advice]').getAttribute('data-advice');
    app.querySelector('[data-primary][data-action="stay"]').click();
    return { before, screen: app.getAttribute('data-screen'), phase: ui.game.current().state.phase };
  });
  expect.soft(r, '試している途中の「いまのジムに残る」').toEqual({ before: 'running', screen: 'practice', phase: 'term' });
  await pause(STILL_MS);
  expect.soft((await readTransfer(browser)).screen, '試している途中で画面が替わったあと').toBe('practice');
  problems.push(...(await look(browser)).problems);

  await app.open(`${PAGE}?screen=transfer&preset=stay`);
  await waitReady(browser);
  const rects = () => browser.evaluate(() => ['stay', 'transfer'].map((k) => { const b = document.querySelector(`#app [data-action="${k}"]`).getBoundingClientRect(); return [b.left, b.top, b.width, b.height].map(Math.round); }));
  const b0 = await rects();
  const f = await readForecast(browser, 'transfer:stay');
  expect.soft(f.shown, 'transfer:stay の見込みとおすすめ').toEqual(f.want);
  expect.soft(f.shown.advised, 'transfer:stay の札のボタン').toEqual(['stay']);
  expect.soft(await rects(), '見込みが出たあとの2つのボタンの位置と大きさ（出る前と同じ）').toEqual(b0);
  problems.push(...(await look(browser)).problems);
  expect.soft([...problems, ...net]).toEqual([]);
});

// T-213 の完了条件3・K7：主ボタンだけを押し続けても「移籍する」は押されない。見本 transfer:rich から主ボタンだけを押し続け、
// 「準備中」か上限まで進む。最初の1回は「いまのジムに残る」で、次の画面は次の期の practice（移籍しない）
test('flow primary from transfer', async ({ app, browser }) => {
  const net = await guard(browser);
  const t0 = await openTransfer(app, browser, '主ボタンだけ');
  await setScale(browser, 100);
  const r = await walkFrom(browser, await look(browser), 60);
  const where = `transfer から（押した順：${r.steps.join(' → ')}、着いた所：${r.end.unknown}）`;
  expect.soft(r.trouble.filter((x) => !x.includes('結果カードに着かない')), where).toEqual([]);
  expect.soft(r.steps.slice(0, 2), `${where}：最初の2つ`).toEqual(['transfer', 'practice']);
  expect.soft({ armed: r.transfers.armed, primary: r.transfers.primary }, `${where}：主ボタンだけを押したときの「移籍する」`).toEqual({ armed: 0, primary: 0 });
  expect.soft(r.transfers.seen >= 1, `${where}：「移籍する」が出ていた回数 ${r.transfers.seen}（確かめになっていない）`).toBe(true);
  const gym = await browser.evaluate(() => { const c = globalThis.Dopa.ui.game.current(); return c && c.state.gym ? c.view.gym.key : null; });
  expect.soft(gym, `${where}：着いた所のジム（移籍していない）`).toBe(t0.gym);
  expect.soft(injuryRule(r), `${where}：怪我の知らせの出方`).toEqual([]);
  const now = await look(browser);
  expect.soft([...now.problems, ...net]).toEqual([]);
});

// ---- T-226 試合・節目・移籍の画面を T-224 の言葉に切り替える ----

// T-226 の完了条件5【動き】：移籍の話の「いまのジムに残る」（主ボタン）と「移籍する」（2回目）は、1回押したら画面が替わるまで、
// もう一度押しても操作をかけない（injury の「次へ」と同じ形）。ページの中で、押す前に取っておいたボタンを続けて click し
// （間に描き直しを待たない。2回目からは描き直しで外れたボタンを押すことになる）、Dopa.ui.game.act が呼ばれた回数を数える
// （数えるだけで、本物の act をそのまま呼ぶ。確かめのあと元に戻す）。並び：
//   stay2       「いまのジムに残る」を2回 → act は1回、次の期の practice（ジムはそのまま）
//   move3       「移籍する」を3回 → 1回目は構えるだけ、2回目で移る（act は1回）、3回目は何もしない
//   armStay2    「移籍する」で構えてから「いまのジムに残る」を2回 → act は1回、ジムはそのまま
//   stayThenMove「いまのジムに残る」のあとに、構えた「移籍する」を押す → act は1回（断ったまま。移らない）
//   moveThenStay「移籍する」2回目のあとに「いまのジムに残る」を押す → act は1回（移ったまま）
const TRANSFER_PRESS = [
  { name: 'stay2', presses: ['stay', 'stay'], acts: 1, phase: 'term', moved: false },
  { name: 'move3', presses: ['transfer', 'transfer', 'transfer'], acts: 1, phase: 'rankAnnounce', moved: true },
  { name: 'armStay2', presses: ['transfer', 'stay', 'stay'], acts: 1, phase: 'term', moved: false },
  { name: 'stayThenMove', presses: ['transfer', 'stay', 'transfer'], acts: 1, phase: 'term', moved: false },
  { name: 'moveThenStay', presses: ['transfer', 'transfer', 'stay'], acts: 1, phase: 'rankAnnounce', moved: true },
];
test('flow transfer double', async ({ app, browser }) => {
  const net = await guard(browser);
  const problems = [];
  for (const t of TRANSFER_PRESS) {
    await app.open(TRANSFER_OPEN);
    await waitReady(browser);
    await setScale(browser, 100); // 移ったあとの gymrank を自動では進ませない
    const r = await browser.evaluate((presses) => {
      const g = globalThis.Dopa.ui.game;
      const orig = g.act;
      let acts = 0;
      g.act = function (...args) {
        acts += 1;
        return orig.apply(this, args);
      };
      try {
        const buttons = {
          stay: document.querySelector('#app [data-primary][data-action="stay"]'),
          transfer: document.querySelector('#app [data-action="transfer"]'),
        };
        if (!buttons.stay || !buttons.transfer) return null;
        const s0 = g.current();
        const gym0 = s0.view.gym.key;
        const offer = s0.view.current.gym;
        const states = [];
        for (const p of presses) {
          buttons[p].click();
          states.push(g.current());
        }
        const end = g.current();
        return { acts, phase: end.state.phase, gym: end.view.gym ? end.view.gym.key : null, gym0, offer, changes: states.map((s, i) => (i === 0 ? s !== s0 : s !== states[i - 1])) };
      } finally {
        g.act = orig;
      }
    }, t.presses);
    expect.soft(r, `${t.name}：ボタンが見つからない`).not.toBe(null);
    if (!r) continue;
    // どの押しで進行が変わったか：操作をかけた押し（stay か、構えたあとの transfer）の最初の1つだけが true
    const want = [];
    let armed = false;
    let fired = false;
    for (const p of t.presses) {
      if (fired) { want.push(false); continue; }
      if (p === 'transfer' && !armed) { armed = true; want.push(false); continue; }
      fired = true;
      want.push(true);
    }
    expect.soft({ acts: r.acts, phase: r.phase, gym: r.gym, changes: r.changes }, `transfer：${t.presses.join(' → ')} と続けて押す`).toEqual({
      acts: t.acts, phase: t.phase, gym: t.moved ? r.offer : r.gym0, changes: want,
    });
    problems.push(...(await look(browser)).problems);
  }
  expect.soft([...problems, ...net]).toEqual([]);
});

// T-226 の完了条件5【動き】：rejected が返ったら（画面は変わらない）止めを外し、もう一度押せば操作をかける。
// エンジンが rejected を返す場面は見本にないので、Dopa.ui.game.act を1回目だけ { ok: false } を返す形に差し替える
// （画面の止めの確かめ。エンジンには触れない。確かめのあと元に戻す）。「いまのジムに残る」は 押す（rejected）→ 押す で進む。
// 「移籍する」は 構える → 押す（rejected。構えは残る）→ 押す で移る
const TRANSFER_REJECT = [
  { name: 'いまのジムに残る', presses: ['stay', 'stay'], phase: 'term', moved: false },
  { name: '移籍する', presses: ['transfer', 'transfer', 'transfer'], phase: 'rankAnnounce', moved: true },
];
test('flow transfer rejected unlock', async ({ app, browser }) => {
  const net = await guard(browser);
  const problems = [];
  for (const t of TRANSFER_REJECT) {
    await app.open(TRANSFER_OPEN);
    await waitReady(browser);
    await setScale(browser, 100);
    const r = await browser.evaluate((presses) => {
      const g = globalThis.Dopa.ui.game;
      const orig = g.act;
      let calls = 0;
      g.act = function (...args) {
        calls += 1;
        if (calls === 1) return { ok: false, reason: 'e2e の確かめ' };
        return orig.apply(this, args);
      };
      try {
        const buttons = {
          stay: document.querySelector('#app [data-primary][data-action="stay"]'),
          transfer: document.querySelector('#app [data-action="transfer"]'),
        };
        if (!buttons.stay || !buttons.transfer) return null;
        const s0 = g.current();
        const offer = s0.view.current.gym;
        const gym0 = s0.view.gym.key;
        const seen = [];
        for (const p of presses) {
          buttons[p].click();
          seen.push(g.current() === s0);
        }
        const end = g.current();
        return { calls, staysUntilLast: seen.slice(0, -1).every(Boolean), movedAtLast: !seen[seen.length - 1], phase: end.state.phase, gym: end.view.gym ? end.view.gym.key : null, offer, gym0 };
      } finally {
        g.act = orig;
      }
    }, t.presses);
    expect.soft(r, `${t.name}：ボタンが見つからない`).not.toBe(null);
    if (!r) continue;
    expect.soft({ calls: r.calls, staysUntilLast: r.staysUntilLast, movedAtLast: r.movedAtLast, phase: r.phase, gym: r.gym }, `transfer の「${t.name}」：rejected のあと、もう一度押すと進む`).toEqual({
      calls: 2, staysUntilLast: true, movedAtLast: true, phase: t.phase, gym: t.moved ? r.offer : r.gym0,
    });
    problems.push(...(await look(browser)).problems);
  }
  expect.soft([...problems, ...net]).toEqual([]);
});

// T-226 の完了条件2・9：試合の画面の言葉と色が config から出る。相手の呼び方は config.fight.kinds の fightStarted.kind の行の
// opponentLabel（防衛戦 defense は「指名挑戦者」、ほかのプロの試合は「相手」）、アマのライセンスの言い方は
// config.amateur.licenseLabels（見本 amateur は全国ベスト8 でプロテスト免除）、結果の色（data-tone）は config の行の outcome
// （プロは config.fight.results を fightResult.result で、アマは config.amateur.stages を fightResult.stage で引く。loss は lose と書く）。
// 言葉そのもの（「指名挑戦者」「プロテスト免除」）も、config の値と画面の両方で確かめる（config の言葉が変わったら、ここも見直す）
const FIGHT_WORDS = [
  { preset: null, role: '相手', license: null },
  { preset: 'amateur', role: null, license: { key: 'testExempt', text: 'プロテスト免除' } },
  { preset: 'ko-loss', role: '相手', license: null },
  { preset: 'title-win', role: '相手', license: null },
  { preset: 'defense', role: '指名挑戦者', license: null },
];
test('flow fight words', async ({ app, browser }) => {
  const net = await guard(browser);
  const problems = [];
  for (const t of FIGHT_WORDS) {
    const name = `fight${t.preset ? `:${t.preset}` : ''}`;
    await app.open(`${PAGE}?screen=fight${t.preset ? `&preset=${t.preset}` : ''}`);
    await waitReady(browser);
    const w = await browser.evaluate(() => {
      const app = document.getElementById('app');
      const cfg = globalThis.Dopa.config;
      const cur = globalThis.Dopa.ui.game.current();
      const evs = (cur && cur.events) || [];
      const started = evs.find((e) => e.type === 'fightStarted') || null;
      const result = evs.find((e) => e.type === 'fightResult') || null;
      const kind = started ? cfg.fight.kinds.find((k) => k.key === started.kind) : null;
      const row = !started || !result ? null : started.opponent ? cfg.fight.results.find((x) => x.key === result.result) : cfg.amateur.stages[result.stage];
      const text = (sel) => { const n = app.querySelector(sel); return n ? n.textContent : null; };
      const lic = app.querySelector('[data-license]');
      return {
        kind: started ? started.kind : null,
        role: text('[data-opponent-role]'),
        configRole: kind ? kind.opponentLabel : null, // アマの大会（kind が amateur）は config.fight.kinds になく、相手の欄もない
        license: lic ? { key: lic.getAttribute('data-license'), text: text('[data-license] [data-license-label]') } : null,
        configLicense: result && result.license ? (cfg.amateur.licenseLabels || {})[result.license] : null,
        tone: (() => { const b = app.querySelector('[data-result-block]'); return b ? b.getAttribute('data-tone') : null; })(),
        outcome: row ? row.outcome : null,
      };
    });
    const wantTone = w.outcome === 'loss' ? 'lose' : w.outcome;
    expect.soft({ role: w.role, configRole: w.configRole, license: w.license, tone: w.tone }, `${name}（試合の種類 ${w.kind}）：相手の呼び方・ライセンス・結果の色`).toEqual({
      role: t.role, configRole: t.role, license: t.license, tone: wantTone,
    });
    if (t.license) expect.soft(w.configLicense, `${name}：config.amateur.licenseLabels の ${t.license.key}`).toBe(t.license.text);
    expect.soft(['win', 'loss', 'draw'].includes(w.outcome), `${name}：config の outcome が win・loss・draw でない（${w.outcome}）`).toBe(true);
    problems.push(...(await look(browser)).problems);
  }
  expect.soft([...problems, ...net]).toEqual([]);
});

// T-226 の完了条件2・7（見本 milestone・milestone:many）：成長型の時期の名前と並びは config.growthStages の順。
// 名前は1行か2行で枠に収まり、折れるなら1語の途中ではなく自然な所（幅のない区切り \u200b の所。「ランカー／以降」）で折れる。
// 倍率は1行。1字ずつの位置（Range の矩形）から行を組み立てて確かめる（WebKit を含む4つの環境。360×640 の環境では 360×560 でも）
test('flow milestone stage names', async ({ app, browser }) => {
  const net = await guard(browser);
  const problems = [];
  await app.open(`${PAGE}?screen=milestone`);
  await waitReady(browser);
  const vp = await browser.evaluate(() => `${innerWidth}x${innerHeight}`);
  const sizes = [null];
  if (vp === '360x640') sizes.push(SHORT_VIEWPORT);
  for (const size of sizes) {
    if (size) await browser.setViewport(size);
    for (const preset of [null, 'many']) {
      const where = `${size ? '360x560' : vp} milestone${preset ? `:${preset}` : ''}`;
      await app.open(`${PAGE}?screen=milestone${preset ? `&preset=${preset}` : ''}`);
      await waitReady(browser);
      const m = await browser.evaluate(() => {
        const app = document.getElementById('app');
        const cfg = globalThis.Dopa.config;
        // 要素の中の文字を1字ずつ測り、行ごとの文字列にする（\u200b は数えない）
        const linesOf = (node) => {
          const tn = node.firstChild;
          if (!tn || tn.nodeType !== 3) return null;
          const s = tn.textContent;
          const lines = [];
          let top = null;
          for (let i = 0; i < s.length; i++) {
            if (s[i] === '\u200b') continue;
            const r = document.createRange();
            r.setStart(tn, i);
            r.setEnd(tn, i + 1);
            const rect = r.getBoundingClientRect();
            if (top === null || rect.top > top + rect.height / 2) {
              lines.push('');
              top = rect.top;
            }
            lines[lines.length - 1] += s[i];
          }
          return lines;
        };
        const cells = Array.from(app.querySelectorAll('[data-stage]'));
        return {
          growthStages: cfg.growthStages.map((s) => ({ key: s.key, label: s.label })),
          cells: cells.map((c) => {
            const name = c.querySelector('[data-stage-name]');
            const rate = c.querySelector('.ms-stage-rate');
            const cb = c.getBoundingClientRect();
            const nb = name ? name.getBoundingClientRect() : null;
            return {
              key: c.getAttribute('data-stage'),
              raw: name ? name.textContent : null,
              lines: name ? linesOf(name) : null,
              rateLines: rate ? linesOf(rate).length : null,
              inside: !!nb && nb.left >= cb.left - 0.5 && nb.right <= cb.right + 0.5 && nb.top >= cb.top - 0.5 && nb.bottom <= cb.bottom + 0.5,
              overflow: !!name && name.scrollWidth > name.clientWidth + 0.5,
            };
          }),
          hscroll: document.documentElement.scrollWidth > innerWidth,
          vscroll: document.documentElement.scrollHeight > innerHeight,
        };
      });
      expect.soft(m.cells.length > 0, `${where}：時期の欄がない`).toBe(true);
      // 並びは config.growthStages の順（成長型の byStage にある時期だけ。全部ある前提で、config の並びと同じ）
      expect.soft(m.cells.map((c) => c.key), `${where}：時期の並び`).toEqual(m.growthStages.map((s) => s.key));
      for (const c of m.cells) {
        const label = (m.growthStages.find((s) => s.key === c.key) || {}).label;
        // 折れてよい所：区切り \u200b の所だけ。行の分け方は、区切りで分けた語を順につないだもの
        const words = c.raw.split('\u200b');
        const okSplits = [];
        const n = words.length;
        for (let mask = 0; mask < 1 << (n - 1); mask++) {
          const ls = [words[0]];
          for (let i = 1; i < n; i++) {
            if (mask & (1 << (i - 1))) ls.push(words[i]);
            else ls[ls.length - 1] += words[i];
          }
          okSplits.push(JSON.stringify(ls));
        }
        const fine = !!c.lines && c.lines.length <= 2 && okSplits.includes(JSON.stringify(c.lines));
        expect.soft({ name: c.raw.replace(/\u200b/g, ''), fine, rateLines: c.rateLines, inside: c.inside, overflow: c.overflow }, `${where} 時期 ${c.key}：名前の行 ${JSON.stringify(c.lines)}`).toEqual({
          name: label, fine: true, rateLines: 1, inside: true, overflow: false,
        });
      }
      // 「ランカー以降」は「ランカー」と「以降」の間でだけ折れてよい（区切りがそこにある）
      const ranked = m.cells.find((c) => c.key === 'ranked');
      if (ranked) expect.soft(ranked.raw, `${where}：ランカー以降の区切り`).toBe('ランカー\u200b以降');
      expect.soft({ hscroll: m.hscroll, vscroll: m.vscroll }, `${where}：はみ出し`).toEqual({ hscroll: false, vscroll: false });
      problems.push(...(await look(browser)).problems);
    }
  }
  expect.soft([...problems, ...net]).toEqual([]);
});

// ---- T-214 王座を獲ったあとの選択 titlechoice・引退勧告 advice ----

// titlechoice・advice の目印と、エンジンの状態（view・config）を読み、中身が値どおりかを確かめる（bad に食い違いを入れる）。
// 確かめること（完了条件1・2・4・5・7、K7、K9）：
//   titlechoice：いまの王座（data-title が view.career.title、名前に階級名と王座名）、通算の防衛の回数（data-defenses）、期（data-term）、
//     次の防衛戦の目安（data-chance が view.choices の defend.chance と同じ。文字は M6 の T-611 から下馬評 defend.odds の比と言葉）、相手の強さ（defend.strength）、
//     相手の呼び方（config.fight.kinds の defense の opponentLabel）、上の王座戦（moveUp があるときだけ。data-up-title が moveUp.title、
//     見出しが config の王座戦の名前、目安が moveUp.chance）、上の段のボタンは view.choices の defend 以外を順に（返上して上へ・階級を変える・
//     勇退する）、返上と勇退だけ2回押し（data-confirm）、主ボタンは「防衛戦に出る」（defend の label）
//   advice：形（data-advice-form：王者への勧告 champion／今回断ると離れる last／言い切る hopeless／ふつう normal）、話す人（data-speaker が
//     view.gym.key、ジムの名前）、せりふの種類（data-line）、言い切りの文（view.current.hopeless のときだけ）、理由（view.current.reasons のキーで
//     config.career.advice.conditions の note。王者への勧告は view.current.note）、続けた場合の見込み（data-chance が view.current.chance。
//     王者への勧告では出さず、受けた先の引退の形を出す）、断った回数（view.current.refusals と config.career.advice.maxRefusals）、
//     断ったときの練習（view.current.trustRateIfRefused・trustRate）か「次に断るとジムを離れて引退」（leavesIfRefused）、
//     王者への勧告では「断ってもジムは離れない」、引退する（2回押し）の注意の文が受けた先の引退の形、主ボタンの言い方
//   どちらも：主ボタンがちょうど1つでいちばん下、上の段のボタンは主ボタンより上で主ボタンではない、内部の点数の言葉（試合力・評価・ライン）がない
const read214 = (browser) => browser.evaluate(() => {
  const app = document.getElementById('app');
  const cfg = globalThis.Dopa.config;
  const g = globalThis.Dopa.ui.game;
  const cur = g.current();
  const view = cur ? cur.view : null;
  const screen = app.getAttribute('data-screen');
  const bad = [];
  const q = (sel) => app.querySelector(sel);
  const attr = (sel, name) => { const n = q(sel); return n ? n.getAttribute(name) : null; };
  const text = (sel) => { const n = q(sel); return n ? n.textContent : null; };
  const same = (what, got, want) => { if (JSON.stringify(got) !== JSON.stringify(want)) bad.push(`${what}：${JSON.stringify(got)}（${JSON.stringify(want)} のはず）`); };
  // 目安は M6 の T-611 から下馬評の形（%の丸めは使わない）
  const endingOf = (action) => {
    if (!action) return null;
    const v = g.preview(cur, action);
    const e = v ? cfg.career.endings.find((x) => x.key === v.ending) : null;
    return e ? { key: e.key, label: e.label, saved: !!e.saved } : null;
  };
  const prim = Array.from(app.querySelectorAll('[data-primary]'));
  const pb = prim.length === 1 ? prim[0].getBoundingClientRect() : null;
  const below = pb ? Array.from(app.querySelectorAll('button')).filter((b) => b.getBoundingClientRect().top > pb.top + 0.5).length : null;
  const subsSel = screen === 'titlechoice' ? '[data-choice]' : '[data-action="retire"]';
  const subs = Array.from(app.querySelectorAll(subsSel)).filter((b) => b.tagName === 'BUTTON').map((b) => {
    const r = b.getBoundingClientRect();
    return { action: b.getAttribute('data-action'), choice: b.getAttribute('data-choice'), confirm: b.hasAttribute('data-confirm'), armed: b.hasAttribute('data-armed'), primary: b.hasAttribute('data-primary'), above: !!pb && r.bottom <= pb.top + 0.5, text: b.textContent, big: r.height >= 44 };
  });
  const noteSel = screen === 'titlechoice' ? '[data-confirm-note]' : '[data-accept-note]';
  const nn = q(noteSel);
  const all = app.textContent;
  for (const w of ['試合力', '評価', 'ライン']) if (all.includes(w)) bad.push(`内部の点数の言葉「${w}」が出ている`);
  if (prim.length !== 1) bad.push(`主ボタンが ${prim.length}個`);
  if (below !== 0) bad.push('主ボタンがいちばん下にない');
  for (const b of subs) {
    if (b.primary) bad.push(`上の段のボタン ${b.action} が主ボタン`);
    if (!b.above) bad.push(`上の段のボタン ${b.action} が主ボタンより上にない`);
    if (!b.big) bad.push(`上の段のボタン ${b.action} の高さが44px未満`);
  }
  if (view && view.boxer) same('期（data-term）', text('[data-term]'), view.boxer.label);
  const out = {
    screen,
    unknown: app.getAttribute('data-screen-unknown'),
    phase: cur ? cur.state.phase : null,
    ending: cur ? cur.state.ending || null : null,
    term: view && view.boxer ? view.boxer.term : null,
    title: view && view.career ? view.career.title || null : null,
    refusals: cur && cur.state.career ? cur.state.career.refusals : null,
    primary: prim.length === 1 ? prim[0].getAttribute('data-action') : `${prim.length}個`,
    primaryText: prim.length === 1 ? prim[0].textContent : null,
    primaryRect: pb ? [pb.top, pb.bottom, pb.height].map(Math.round).join(',') : null,
    subs,
    note: nn ? { armed: nn.hasAttribute('data-armed-text'), text: nn.textContent, height: Math.round(nn.getBoundingClientRect().height), clipped: nn.scrollHeight > nn.clientHeight + 0.5 } : null,
    form: null,
    adviceRefusals: null,
    choices: null,
    vscroll: document.documentElement.scrollHeight > innerHeight,
    hscroll: document.documentElement.scrollWidth > innerWidth,
    same: !!cur && window.__dopaMark === cur,
    html: app.outerHTML,
    bad,
  };
  if (screen === 'titlechoice') {
    if (!view || view.phase !== 'titleChoice') { bad.push(`局面が ${view && view.phase}`); return out; }
    const choices = view.choices || [];
    const by = (k) => choices.find((c) => c.key === k) || null;
    out.choices = choices.map((c) => c.key);
    const career = view.career;
    same('いまの王座（data-title）', attr('[data-title]', 'data-title'), career.title);
    const name = text('[data-title-name]') || '';
    if (!name.includes(career.titleLabel) || !name.includes(view.boxer.weightClassLabel)) bad.push(`王座の名前が「${name}」（${view.boxer.weightClassLabel}・${career.titleLabel} を含むはず）`);
    same('通算の防衛の回数（data-defenses）', attr('[data-defenses]', 'data-defenses'), String(career.defenses));
    const def = by('defend');
    const defKind = cfg.fight.kinds.find((k) => k.key === 'defense');
    const dBox = q('[data-odds="defend"]');
    if (!def || !dBox) bad.push(`防衛の目安：choices の defend ${!!def}、画面 ${!!dBox}`);
    else {
      same('次の防衛戦の目安（data-chance）', dBox.querySelector('[data-chance]') && dBox.querySelector('[data-chance]').getAttribute('data-chance'), String(def.chance));
      // M6 の T-611（D-142 (6)。E46）：目安は%でなく下馬評の形（odds の比と言葉。parts.oddsChip）。札の文字は odds.text ＋ odds.label、
      // 比の欄（data-odds-text）は odds.text、言葉（data-strength）は defend.strength と同じ
      same('次の防衛戦の目安の文字（下馬評）', dBox.querySelector('[data-chance]') && dBox.querySelector('[data-chance]').textContent, def.odds ? `${def.odds.text}${def.odds.label}` : '（view の defend.odds がない）');
      same('次の防衛戦の下馬評の比（data-odds-text）', dBox.querySelector('[data-odds-text]') && dBox.querySelector('[data-odds-text]').textContent, def.odds ? def.odds.text : null);
      if (def.odds && def.odds.label !== def.strength) bad.push(`defend.odds.label「${def.odds.label}」が defend.strength「${def.strength}」と違う`);
      if (/%/.test(dBox.textContent)) bad.push(`次の防衛戦の目安に%が出ている「${dBox.textContent}」`);
      same('次の防衛戦の相手の強さ', dBox.querySelector('[data-strength]') && dBox.querySelector('[data-strength]').textContent, def.strength);
      if (!cfg.fight.strengthBands.some((b) => b.label === def.strength)) bad.push(`defend.strength「${def.strength}」が config.fight.strengthBands にない`);
      same('次の防衛戦の相手の呼び方', dBox.querySelector('[data-opponent-role]') && dBox.querySelector('[data-opponent-role]').textContent, defKind.opponentLabel);
    }
    const up = by('moveUp');
    const uBox = q('[data-odds="moveUp"]');
    if (!!up !== !!uBox) bad.push(`上の王座戦の目安：choices の moveUp ${!!up}、画面 ${!!uBox}`);
    if (up && uBox) {
      same('上の王座（data-up-title）', uBox.getAttribute('data-up-title'), up.title);
      same('上の王座戦の目安（data-chance）', uBox.querySelector('[data-chance]') && uBox.querySelector('[data-chance]').getAttribute('data-chance'), String(up.chance));
      same('上の王座戦の目安の文字（下馬評）', uBox.querySelector('[data-chance]') && uBox.querySelector('[data-chance]').textContent, up.odds ? `${up.odds.text}${up.odds.label}` : '（view の moveUp.odds がない）');
      same('上の王座戦の下馬評の比（data-odds-text）', uBox.querySelector('[data-odds-text]') && uBox.querySelector('[data-odds-text]').textContent, up.odds ? up.odds.text : null);
      if (/%/.test(uBox.textContent)) bad.push(`上の王座戦の目安に%が出ている「${uBox.textContent}」`);
      const t = cfg.career.titles.find((x) => x.key === up.title);
      const k = t && cfg.fight.kinds.find((x) => x.key === t.fight);
      const head = uBox.querySelector('.tc-odd-head');
      same('上の王座戦の見出し', head && head.textContent, k ? k.label : null);
    }
    // 上の段のボタン：defend 以外の choices を、返上して上へ・階級を変える・勇退する の順に
    const order = ['moveUp', 'changeClass', 'retire'];
    const wantSubs = order.filter((k) => by(k)).map((k) => ({
      action: k === 'moveUp' ? 'move-up' : k === 'changeClass' ? 'change-class' : 'retire',
      choice: k,
      confirm: k !== 'changeClass',
      text: k === 'moveUp' ? '返上して上の王座へ' : by(k).label,
    }));
    same('上の段のボタン', subs.map((b) => ({ action: b.action, choice: b.choice, confirm: b.confirm, text: b.text })), wantSubs);
    same('主ボタンの言い方', out.primaryText, def ? def.label : null);
    const anyConfirm = !!(by('moveUp') || by('retire'));
    if (anyConfirm && !nn) bad.push('注意の文（data-confirm-note）がない');
    // 構えているときの注意の文：勇退は受けた先の引退の形（試しにかけた先の view.ending）、返上は上の王座の名前と「次の期に王座戦」
    const armed = subs.find((b) => b.armed);
    if (nn && armed) {
      if (!out.note.armed) bad.push('構えているのに注意の文に data-armed-text がない');
      if (armed.choice === 'retire') {
        const e = endingOf(g.find(cur, (a) => a.type === 'titleAction' && a.choice === 'retire'));
        same('勇退を構えたときの注意の文', nn.textContent, e ? `もう一度押すと、引退する（${e.label}・${e.saved ? '名鑑に残る' : '名鑑に残らない'}）` : null);
      } else if (armed.choice === 'moveUp' && !(nn.textContent.includes(up.label) && nn.textContent.includes('次の期に王座戦') && nn.textContent.includes(career.titleLabel))) {
        bad.push(`返上を構えたときの注意の文が「${nn.textContent}」`);
      }
    } else if (nn && out.note.armed) bad.push('構えていないのに注意の文に data-armed-text がある');
  } else if (screen === 'advice') {
    if (!view || view.phase !== 'advice') { bad.push(`局面が ${view && view.phase}`); return out; }
    const c = view.current;
    const champion = !!c.champion;
    const form = champion ? 'champion' : c.leavesIfRefused ? 'last' : c.hopeless ? 'hopeless' : 'normal';
    out.form = attr('[data-advice-form]', 'data-advice-form');
    out.adviceRefusals = c.refusals;
    same('形（data-advice-form）', out.form, form);
    same('話す人（data-speaker）', attr('[data-speaker]', 'data-speaker'), view.gym.key);
    same('ジムの名前', text('[data-gym-name]'), view.gym.name);
    same('せりふの種類（data-line）', attr('[data-line]', 'data-line'), champion ? 'champion' : 'normal');
    const line = text('[data-line]') || '';
    if (!line) bad.push('せりふがない');
    if (/[0-9０-９]/.test(line)) bad.push(`せりふに数がある「${line}」`);
    same('言い切りの文（view.current.hopeless のときだけ）', text('[data-hopeless]') ? text('[data-hopeless]').includes('もう挑戦の声はかからない') : false, !!c.hopeless);
    const rows = Array.from(app.querySelectorAll('[data-reason]')).map((n) => ({ key: n.getAttribute('data-reason'), text: (n.querySelector('[data-reason-text]') || {}).textContent }));
    const wantRows = champion
      ? [{ key: (c.reasons && c.reasons[0]) || 'champion', text: c.note }]
      : (c.reasons || []).map((k) => ({ key: k, text: (cfg.career.advice.conditions.find((x) => x.key === k) || {}).note }));
    same('勧める理由', rows, wantRows);
    if (wantRows.some((x) => !x.text)) bad.push('理由の文が config にない');
    const ch = q('[data-chance]');
    if (champion) {
      if (ch) bad.push('王者への勧告に続けた場合の見込みが出ている');
      const e = endingOf(g.find(cur, (a) => a.type === 'answer' && a.yes === true));
      same('受けたら（data-accept-ending・data-saved）', [attr('[data-accept-ending]', 'data-accept-ending'), attr('[data-saved]', 'data-saved')], [e && e.key, e && e.saved ? 'yes' : 'no']);
      same('受けた先の引退の形', e && e.key, 'honorable');
      same('断っても', attr('[data-leaves]', 'data-leaves'), 'no');
    } else {
      same('続けた場合の見込み（data-chance）', ch && ch.getAttribute('data-chance'), String(c.chance));
      // M6 の T-611（E46）：見込みは1割刻みの言い方（view.current.chanceText：「2割」「1割未満」「9割超」）。%は出さない
      same('続けた場合の見込みの文字', ch && ch.textContent, `目安 ${c.chanceText}`);
      same('続けた場合の見込みの言い方（data-chance-text）', ch && ch.getAttribute('data-chance-text'), c.chanceText);
      if (!c.chanceText) bad.push('view.current.chanceText がない');
      if (q('[data-accept-ending]')) bad.push('王者でない勧告に「受けたら」が出ている');
    }
    same('断った回数（data-refusals・data-max-refusals）', [attr('[data-refusals]', 'data-refusals'), attr('[data-max-refusals]', 'data-max-refusals')], [String(c.refusals), champion ? '' : String(cfg.career.advice.maxRefusals)]);
    // 文字も値どおり（「N回」で始まり、王者でなければ「M回まで」を含む。流れの中では断ったあとの2回目・3回目の勧告も通る）
    const refText = text('[data-refusals]') || '';
    if (!refText.startsWith(`${c.refusals}回`) || (!champion && !refText.includes(`${cfg.career.advice.maxRefusals}回まで`))) bad.push(`断った回数の文字が「${refText}」`);
    if (c.leavesIfRefused) {
      same('次に断ると（data-leaves）', [attr('[data-leaves]', 'data-leaves'), text('[data-leaves]')], ['yes', 'ジムを離れて引退']);
      if (q('[data-trust-rate]')) bad.push('今回断ると離れるのに、断ったときの練習が出ている');
    } else {
      same('断ったときの練習（data-trust-rate・data-trust-now）', [attr('[data-trust-rate]', 'data-trust-rate'), attr('[data-trust-now]', 'data-trust-now')], [String(c.trustRateIfRefused), String(typeof c.trustRate === 'number' ? c.trustRate : 1)]);
      // 文字も値どおり（断ったあとの倍率。いまの倍率が1でなければ、それも並ぶ。小数4桁まで〔view の桁〕）
      const times = (r) => `×${Number(Number(r).toFixed(4))}`;
      const trustText = text('[data-trust-rate]') || '';
      const now = typeof c.trustRate === 'number' ? c.trustRate : 1;
      if (!trustText.includes(times(c.trustRateIfRefused)) || (now < 1 && !trustText.includes(times(now)))) bad.push(`断ったときの練習の文字が「${trustText}」（${now < 1 ? `${times(now)} と ` : ''}${times(c.trustRateIfRefused)} を含むはず）`);
    }
    same('主ボタンの言い方', out.primaryText, c.leavesIfRefused ? '断ってジムを離れる' : '断って続ける');
    same('引退する（2回押し）', subs.map((b) => ({ action: b.action, confirm: b.confirm, text: b.text })), [{ action: 'retire', confirm: true, text: '引退する' }]);
    const e = endingOf(g.find(cur, (a) => a.type === 'answer' && a.yes === true));
    same('引退するの注意の文（data-accept-note）', attr('[data-accept-note]', 'data-accept-note'), e && e.key);
    // T-522（M5 の回47c。D-182 (1)・D-184 (1)・D-185 (3)）：王者への勧告は勇退。王者でない勧告は、勇退の条件（王座を一度でも獲った
    // かつ〔28歳以上 または 通算の防衛3回以上〕）を満たせば勇退、満たさなければ引退勧告を受けた。条件は state と config だけから計算する
    // （エンジンの関数は呼ばない。年齢は config.career.startAge＋期÷termsPerYear の切り捨て）。前は「王者でなければ advised」だった
    const hr = cfg.career.honorableRetire;
    const sc = cur.state.career;
    const ageNow = cfg.career.startAge + Math.floor(cur.state.term / cfg.career.termsPerYear);
    const honorableNow = cfg.career.titles.some((t) => t.key === sc.bestTitle) && (ageNow >= hr.minAge || sc.defenses >= hr.minDefenses);
    same('受けた先の引退の形', e && e.key, champion || honorableNow ? 'honorable' : 'advised');
    if (nn && e) {
      const tail = `${e.label}${out.note.armed ? '・' : '（'}${e.saved ? '名鑑に残る' : '名鑑に残らない'}）`;
      if (!nn.textContent.includes(tail)) bad.push(`引退するの注意の文が「${nn.textContent}」（${tail} を含むはず）`);
    }
  } else {
    bad.push(`画面が ${screen}（titlechoice か advice のはず）`);
  }
  return out;
});

// 主ボタンで歩いた記録（marks）の titlechoice・advice について、そのあとの移り方を確かめる。返すのは食い違いの一覧
// - titlechoice（主ボタン「防衛戦に出る」）：すぐあとが同じ期の practice のスピンの前で、王座はそのまま（返上・勇退しない）
// - advice（主ボタン「断る」）：last の形（今回断ると離れる）なら、それが最後の画面で、着いた所が結果カード（ジムを離れた gymLeft）。
//   ほかの形なら、すぐあとの画面があり（結果カードではない）、断った回数（state.career.refusals）が1つ増え、引退していない
// - 結果カードの引退の形が gymLeft なら、最後の画面は advice の last の形。勇退（honorable）・引退勧告を受けた（advised）にはならない
function rule214(r) {
  const bad = [];
  const m = r.marks;
  const endName = r.end.screen || `unknown:${r.end.unknown}`;
  const ended = r.end.screen === 'result' || r.end.unknown !== null; // 結果カードか「準備中」に着いた（押して先へ進む画面ではない）
  for (let i = 0; i < m.length; i += 1) {
    const x = m[i];
    const next = m[i + 1] || null;
    const at = `期 ${x.term} の ${x.screen}${x.form ? `（${x.form}）` : ''}（そのあと：${next ? `${next.screen}@${next.term}` : `着いた所 ${endName}`}）`;
    if (x.screen === 'titlechoice') {
      if (!next) { if (ended) bad.push(`${at}：防衛のあと ${endName} に着いた`); continue; }
      if (!(next.screen === 'practice' && next.step === 'ready' && next.term === x.term && next.title === x.title && next.ending === null)) bad.push(`${at}：防衛のあと、同じ期の practice（スピンの前）で王座がそのまま、になっていない（王座 ${x.title} → ${next.title}）`);
    } else if (x.screen === 'advice') {
      if (x.form === 'last') {
        if (next || r.end.screen !== 'result' || r.end.ending !== 'gymLeft') bad.push(`${at}：今回断ると離れる勧告を断ったあと、結果カード（gymLeft）に着いていない（引退の形 ${r.end.ending}）`);
      } else {
        const refusalsAfter = next ? next.refusals : r.end.refusals;
        if (!next && ended) bad.push(`${at}：断ったあと ${endName} に着いた（引退の形 ${r.end.ending}）`);
        if (refusalsAfter !== x.adviceRefusals + 1) bad.push(`${at}：断った回数が ${x.adviceRefusals} → ${refusalsAfter}（1つ増えるはず）`);
        if (next && next.ending !== null) bad.push(`${at}：断ったあとに引退の形 ${next.ending}`);
      }
    }
  }
  if (r.end.ending === 'gymLeft') {
    const lastM = m[m.length - 1];
    if (!(lastM && lastM.screen === 'advice' && lastM.form === 'last')) bad.push(`引退の形が gymLeft なのに、最後の画面が advice の last ではない（${lastM && lastM.screen}）`);
  }
  if (['honorable', 'advised'].includes(r.end.ending)) bad.push(`主ボタンだけで引退の形が ${r.end.ending}`);
  return bad;
}

// 見本を開く（?screen=…&preset=…）。read214 で読み、中身の食い違いがないこと、待っても自動で進まないことを確かめる
async function open214(app, browser, screen, preset, where) {
  await app.open(`${PAGE}?screen=${screen}${preset ? `&preset=${preset}` : ''}`);
  await waitReady(browser);
  const k = await read214(browser);
  expect.soft(k.bad, `${where}：中身（view・config の値どおり）`).toEqual([]);
  expect.soft({ screen: k.screen, vscroll: k.vscroll, hscroll: k.hscroll }, `${where}：開いた画面`).toEqual({ screen, vscroll: false, hscroll: false });
  return k;
}

// 押す前に取っておいたボタンを、ページの中で続けて click する（間に描き直しを待たない）。Dopa.ui.game.act が呼ばれた回数を数える
// （数えるだけで本物の act を呼ぶ。reject を真にすると1回目だけ { ok: false } を返す。確かめのあと元に戻す）。
// 押すたびに game.current() が変わったか（changes）と、終わりの局面・引退の形・王座・断った回数を返す
const press214 = (browser, presses, reject) => browser.evaluate(({ presses, reject }) => {
  const g = globalThis.Dopa.ui.game;
  const orig = g.act;
  let acts = 0;
  g.act = function (...args) {
    acts += 1;
    if (reject && acts === 1) return { ok: false, reason: 'e2e の確かめ' };
    return orig.apply(this, args);
  };
  try {
    const sel = { primary: '#app [data-primary]', moveUp: '#app [data-action="move-up"]', changeClass: '#app [data-action="change-class"]', retire: '#app [data-action="retire"]' };
    const buttons = {};
    for (const p of presses) {
      buttons[p] = buttons[p] || document.querySelector(sel[p]);
      if (!buttons[p]) return { missing: p };
    }
    const s0 = g.current();
    const changes = [];
    let prev = s0;
    for (const p of presses) {
      buttons[p].click();
      const now = g.current();
      changes.push(now !== prev);
      prev = now;
    }
    const end = g.current();
    return {
      acts, changes,
      phase: end.state.phase, ending: end.state.ending || null,
      title: end.view.career ? end.view.career.title || null : null,
      refusals: end.state.career.refusals, refusals0: s0.state.career.refusals, title0: s0.view.career.title || null,
    };
  } finally {
    g.act = orig;
  }
}, { presses, reject: !!reject });

// 見本 titlechoice（国内王者・選択肢4つ）・titlechoice:three（選択肢3つ）・titlechoice:confirm（勇退を構えた）：
// 中身が view（E1）と config の値どおり（read214）。K3：待っても自動で進まない。見本の表の状態（選択肢の数、構え）
const TC_PRESETS = [
  { preset: null, choices: ['defend', 'moveUp', 'changeClass', 'retire'], armed: null },
  { preset: 'three', choices: ['defend', 'moveUp', 'changeClass'], armed: null },
  { preset: 'confirm', choices: ['defend', 'moveUp', 'changeClass', 'retire'], armed: 'retire' },
];
test('flow titlechoice shown', async ({ app, browser }) => {
  const net = await guard(browser);
  const problems = [];
  for (const t of TC_PRESETS) {
    const where = `titlechoice${t.preset ? `:${t.preset}` : ''}`;
    const k = await open214(app, browser, 'titlechoice', t.preset, where);
    expect.soft({ choices: k.choices, armed: (k.subs.find((b) => b.armed) || {}).choice || null, noteArmed: !!(k.note && k.note.armed), primary: k.primary }, `${where}：選択肢と構え`).toEqual({
      choices: t.choices, armed: t.armed, noteArmed: !!t.armed, primary: 'defend',
    });
    await expectStill(browser, read214, 'titlechoice', where);
    problems.push(...(await look(browser)).problems);
  }
  expect.soft([...problems, ...net]).toEqual([]);
});

// T-214 の完了条件3【動き】（見本 titlechoice から）：
//   defend      「防衛戦に出る」（主ボタン）1回 → 次の期の practice（スピンの前）、王座はそのまま。スピンすると次の期の試合は防衛戦（defense）
//   moveUp      「返上して上の王座へ」1回目は構えるだけ（進行は同じ・注意の文が替わる・主ボタンの位置と注意の文の高さは同じ）、
//               2回目 → 次の期の practice（王座は返上して空）。スピンすると次の期の試合は上の王座の王座戦（config.career.titles の fight）
//   changeClass 「階級を変える」1回 → classchange（局面 classChange。返上を伴う形 titleVacate で、王座はまだ持ったまま）。そこで「変えない」→ 王座を持ったまま次の期の practice（その期は防衛戦）
//   retire      「勇退する」1回目は構えるだけ、2回目 → 勇退の画面 honor（T-215 から。局面は result、ending が honorable。その先は flow honor）
//   confirm     見本 titlechoice:confirm（勇退を構えた）で「勇退する」を1回 → 勇退の画面 honor（honorable）
test('flow titlechoice actions', async ({ app, browser }) => {
  const net = await guard(browser);
  const problems = [];
  // defend
  let k0 = await open214(app, browser, 'titlechoice', null, 'defend');
  await setScale(browser, 100);
  await mark(browser);
  await tap(browser, '#app [data-primary][data-action="defend"]', '「防衛戦に出る」');
  let n = await look(browser);
  expect.soft({ screen: n.screen, step: n.practice && n.practice.step, phase: n.state && n.state.phase, term: n.term, title: n.title, ending: n.ending }, '「防衛戦に出る」のあと').toEqual({
    screen: 'practice', step: 'ready', phase: 'term', term: k0.term, title: k0.title, ending: null,
  });
  const fightAfter = async (what) => {
    await tap(browser, '#app [data-primary][data-action="spin"]', `${what}のあとの「スピン」`);
    return browser.evaluate(() => {
      const c = globalThis.Dopa.ui.game.current();
      const st = (c.events || []).find((e) => e.type === 'fightStarted');
      return st ? st.kind : null;
    });
  };
  expect.soft(await fightAfter('防衛'), '防衛のあとの期の試合').toBe('defense');
  problems.push(...(await look(browser)).problems);
  // moveUp
  k0 = await open214(app, browser, 'titlechoice', null, 'moveUp');
  await setScale(browser, 100);
  const upTitle = await browser.evaluate(() => {
    const c = globalThis.Dopa.ui.game.current();
    const up = c.view.choices.find((x) => x.key === 'moveUp');
    const t = globalThis.Dopa.config.career.titles.find((x) => x.key === up.title);
    return { title: up.title, fight: t ? t.fight : null };
  });
  await mark(browser);
  await tap(browser, '#app [data-action="move-up"]', '1回目の「返上して上の王座へ」');
  let k1 = await read214(browser);
  expect.soft({ screen: k1.screen, same: k1.same, armed: (k1.subs.find((b) => b.armed) || {}).choice || null, noteArmed: k1.note && k1.note.armed, primary: k1.primaryRect, noteHeight: k1.note && k1.note.height, clipped: k1.note && k1.note.clipped, vscroll: k1.vscroll }, '1回目の「返上して上の王座へ」のあと（構えただけ）').toEqual({
    screen: 'titlechoice', same: true, armed: 'moveUp', noteArmed: true, primary: k0.primaryRect, noteHeight: k0.note.height, clipped: false, vscroll: false,
  });
  expect.soft(k1.bad, '構えたときの中身').toEqual([]);
  await tap(browser, '#app [data-action="move-up"]', '2回目の「返上して上の王座へ」');
  n = await look(browser);
  expect.soft({ screen: n.screen, step: n.practice && n.practice.step, phase: n.state && n.state.phase, term: n.term, title: n.title, ending: n.ending }, '2回目の「返上して上の王座へ」のあと').toEqual({
    screen: 'practice', step: 'ready', phase: 'term', term: k0.term, title: null, ending: null,
  });
  expect.soft(await fightAfter('返上'), `返上のあとの期の試合（${upTitle.title} の王座戦）`).toBe(upTitle.fight);
  problems.push(...(await look(browser)).problems);
  // changeClass
  k0 = await open214(app, browser, 'titlechoice', null, 'changeClass');
  await mark(browser);
  await tap(browser, '#app [data-action="change-class"]', '「階級を変える」');
  n = await look(browser);
  // 着いた classchange は王座の返上を伴う形（at が titleVacate）で、まだ王座は持ったまま（1回押しでよい理由：次の画面でやめられる）
  const at = await browser.evaluate(() => { const c = globalThis.Dopa.ui.game.current(); return c.view.current ? c.view.current.at || null : null; });
  expect.soft({ screen: n.screen, phase: n.state && n.state.phase, ending: n.ending, at, title: n.title }, '「階級を変える」（1回）のあと').toEqual({ screen: 'classchange', phase: 'classChange', ending: null, at: 'titleVacate', title: k0.title });
  // classchange の「変えない」（主ボタン）でやめると、王座を持ったまま次の期の practice（スピンの前）へ進む
  await tap(browser, '#app [data-primary][data-action="cancel"]', 'classchange の「変えない」');
  n = await look(browser);
  expect.soft({ screen: n.screen, step: n.practice && n.practice.step, phase: n.state && n.state.phase, title: n.title, ending: n.ending }, '「階級を変える」のあと「変えない」').toEqual({
    screen: 'practice', step: 'ready', phase: 'term', title: k0.title, ending: null,
  });
  // やめたら、その期は防衛戦のまま進む（エンジンの onClassChangeCancel。防衛を選んだのと同じ）
  expect.soft(await fightAfter('「変えない」'), '「階級を変える」→「変えない」のあとの期の試合').toBe('defense');
  problems.push(...(await look(browser)).problems);
  // retire
  k0 = await open214(app, browser, 'titlechoice', null, 'retire');
  await mark(browser);
  await tap(browser, '#app [data-action="retire"]', '1回目の「勇退する」');
  k1 = await read214(browser);
  expect.soft({ screen: k1.screen, same: k1.same, armed: (k1.subs.find((b) => b.armed) || {}).choice || null, noteArmed: k1.note && k1.note.armed, primary: k1.primaryRect, noteHeight: k1.note && k1.note.height, clipped: k1.note && k1.note.clipped, vscroll: k1.vscroll }, '1回目の「勇退する」のあと（構えただけ）').toEqual({
    screen: 'titlechoice', same: true, armed: 'retire', noteArmed: true, primary: k0.primaryRect, noteHeight: k0.note.height, clipped: false, vscroll: false,
  });
  expect.soft(k1.bad, '構えたときの中身').toEqual([]);
  await tap(browser, '#app [data-action="retire"]', '2回目の「勇退する」');
  n = await look(browser);
  expect.soft({ screen: n.screen, unknown: n.unknown, phase: n.state && n.state.phase, ending: n.ending }, '2回目の「勇退する」のあと（T-215：結果カードの前に勇退の画面）').toEqual({ screen: 'honor', unknown: null, phase: 'result', ending: 'honorable' });
  problems.push(...(await look(browser)).problems);
  // confirm
  await open214(app, browser, 'titlechoice', 'confirm', 'titlechoice:confirm');
  await mark(browser);
  await tap(browser, '#app [data-action="retire"]', 'titlechoice:confirm の「勇退する」');
  n = await look(browser);
  expect.soft({ screen: n.screen, unknown: n.unknown, phase: n.state && n.state.phase, ending: n.ending }, 'titlechoice:confirm で「勇退する」を1回押したあと（T-215：結果カードの前に勇退の画面）').toEqual({ screen: 'honor', unknown: null, phase: 'result', ending: 'honorable' });
  problems.push(...(await look(browser)).problems);
  expect.soft([...problems, ...net]).toEqual([]);
});

// T-214 の完了条件3【動き】・K7：操作をかけるのは1回だけ（ページの中で、押す前に取っておいたボタンを続けて click する）。
// 構えは組で1つ（返上を構えてから勇退を押すと、勇退に構えが移るだけ）。rejected が返ったら止めを外し、もう一度押せば進む
const TC_PRESS = [
  { name: '防衛を2回', preset: null, presses: ['primary', 'primary'], acts: 1, changes: [true, false], phase: 'term', ending: null, title: 'same' },
  { name: '返上を3回', preset: null, presses: ['moveUp', 'moveUp', 'moveUp'], acts: 1, changes: [false, true, false], phase: 'term', ending: null, title: null },
  { name: '勇退を3回', preset: null, presses: ['retire', 'retire', 'retire'], acts: 1, changes: [false, true, false], phase: 'result', ending: 'honorable', title: 'any' },
  { name: '返上を構えて防衛を2回', preset: null, presses: ['moveUp', 'primary', 'primary'], acts: 1, changes: [false, true, false], phase: 'term', ending: null, title: 'same' },
  { name: '返上を構えて勇退を2回', preset: null, presses: ['moveUp', 'retire', 'retire'], acts: 1, changes: [false, false, true], phase: 'result', ending: 'honorable', title: 'any' },
  { name: '防衛のあとに構えた勇退', preset: 'confirm', presses: ['primary', 'retire'], acts: 1, changes: [true, false], phase: 'term', ending: null, title: 'same' },
  { name: '階級を変えるを2回', preset: null, presses: ['changeClass', 'changeClass'], acts: 1, changes: [true, false], phase: 'classChange', ending: null, title: 'same' },
  { name: '防衛（rejected のあと）', preset: null, presses: ['primary', 'primary'], reject: true, acts: 2, changes: [false, true], phase: 'term', ending: null, title: 'same' },
  { name: '返上（rejected のあと）', preset: null, presses: ['moveUp', 'moveUp', 'moveUp'], reject: true, acts: 2, changes: [false, false, true], phase: 'term', ending: null, title: null },
  { name: '勇退（rejected のあと）', preset: 'confirm', presses: ['retire', 'retire'], reject: true, acts: 2, changes: [false, true], phase: 'result', ending: 'honorable', title: 'any' },
];
test('flow titlechoice double', async ({ app, browser }) => {
  const net = await guard(browser);
  const problems = [];
  for (const t of TC_PRESS) {
    await app.open(`${PAGE}?screen=titlechoice${t.preset ? `&preset=${t.preset}` : ''}`);
    await waitReady(browser);
    await setScale(browser, 100);
    const r = await press214(browser, t.presses, t.reject);
    const title = !r || r.missing ? null : t.title === 'same' ? r.title0 : t.title === 'any' ? r.title : t.title;
    expect.soft(r && { acts: r.acts, changes: r.changes, phase: r.phase, ending: r.ending, title: r.title }, `titlechoice${t.preset ? `:${t.preset}` : ''}：${t.name}（${t.presses.join(' → ')}）`).toEqual({
      acts: t.acts, changes: t.changes, phase: t.phase, ending: t.ending, title,
    });
    problems.push(...(await look(browser)).problems);
  }
  expect.soft([...problems, ...net]).toEqual([]);
});

// 見本 advice（1回目）・advice:last（2回断ったあと）・advice:hopeless（言い切る）・advice:champion（30歳を過ぎた王者）：
// 中身が view（E2）と config の値どおり（read214）。K3：待っても自動で進まない。見本の表の状態（形、断った回数）
const AD_PRESETS = [
  { preset: null, form: 'normal', refusals: 0 },
  { preset: 'last', form: 'last', refusals: 2 },
  { preset: 'hopeless', form: 'hopeless', refusals: 0 },
  // M5 の回13：T-505 で見本のシードが 1→16 になり、1回断ったあとの勧告になった。M6 の回18：T-608 でシード 16→25 になり、1回目の勧告（0回）
  { preset: 'champion', form: 'champion', refusals: 0 },
];
test('flow advice shown', async ({ app, browser }) => {
  const net = await guard(browser);
  const problems = [];
  for (const t of AD_PRESETS) {
    const where = `advice${t.preset ? `:${t.preset}` : ''}`;
    const k = await open214(app, browser, 'advice', t.preset, where);
    expect.soft({ form: k.form, refusals: k.adviceRefusals, primary: k.primary, armed: k.subs.some((b) => b.armed) }, `${where}：形と断った回数`).toEqual({ form: t.form, refusals: t.refusals, primary: 'refuse', armed: false });
    await expectStill(browser, read214, 'advice', where);
    problems.push(...(await look(browser)).problems);
  }
  expect.soft([...problems, ...net]).toEqual([]);
});

// T-214 の完了条件6【動き】：
//   断る（主ボタン）1回 → 次の画面（advice・hopeless・champion は次の期の practice のスピンの前）。断った回数が1つ増え、引退しない。
//     王者への勧告では王座はそのまま。advice:last（今回断るとジムを離れる）は結果カード（result、ending が gymLeft。honor は挟まない）
//   引退する 1回目は構えるだけ（進行は同じ・注意の文が替わる・主ボタンの位置と注意の文の高さは同じ）、2回目 → 結果カード
//     （ending が advised。honor は挟まない）。王者への勧告では勇退の画面 honor（ending が honorable。T-215 から）
const AD_ACTIONS = [
  { preset: null, refuse: 'practice', ending: null, retire: 'advised' },
  { preset: 'last', refuse: 'result', ending: 'gymLeft', retire: 'advised' },
  { preset: 'hopeless', refuse: 'practice', ending: null, retire: 'advised' },
  { preset: 'champion', refuse: 'practice', ending: null, retire: 'honorable' },
];
test('flow advice actions', async ({ app, browser }) => {
  const net = await guard(browser);
  const problems = [];
  for (const t of AD_ACTIONS) {
    const where = `advice${t.preset ? `:${t.preset}` : ''}`;
    let k0 = await open214(app, browser, 'advice', t.preset, `${where}（断る）`);
    await setScale(browser, 100);
    await mark(browser);
    await tap(browser, '#app [data-primary][data-action="refuse"]', `${where} の「${k0.primaryText}」`);
    const n = await look(browser);
    expect.soft({
      to: n.screen || `unknown:${n.unknown}`, step: n.practice ? n.practice.step : null, term: n.term, ending: n.ending,
      refusals: n.refusals, title: t.refuse === 'practice' ? n.title : k0.title,
    }, `${where}：断ったあと`).toEqual({
      to: t.refuse, step: t.refuse === 'practice' ? 'ready' : null, term: k0.term, ending: t.ending, refusals: k0.adviceRefusals + 1, title: k0.title,
    });
    problems.push(...(await look(browser)).problems);
    k0 = await open214(app, browser, 'advice', t.preset, `${where}（引退する）`);
    await mark(browser);
    await tap(browser, '#app [data-action="retire"]', `${where} の1回目の「引退する」`);
    const k1 = await read214(browser);
    expect.soft({ screen: k1.screen, same: k1.same, armed: k1.subs.some((b) => b.armed), noteArmed: k1.note && k1.note.armed, primary: k1.primaryRect, noteHeight: k1.note && k1.note.height, clipped: k1.note && k1.note.clipped, vscroll: k1.vscroll }, `${where}：1回目の「引退する」のあと（構えただけ）`).toEqual({
      screen: 'advice', same: true, armed: true, noteArmed: true, primary: k0.primaryRect, noteHeight: k0.note.height, clipped: false, vscroll: false,
    });
    expect.soft(k1.bad, `${where}：構えたときの中身`).toEqual([]);
    expect.soft(k1.note && k0.note && k1.note.text !== k0.note.text, `${where}：構えても注意の文が替わらない（${k0.note && k0.note.text}）`).toBe(true);
    await tap(browser, '#app [data-action="retire"]', `${where} の2回目の「引退する」`);
    const r = await look(browser);
    // T-215：勇退（王者への勧告）は結果カードの前に勇退の画面 honor、勇退でない引退（advised）は honor を挟まずに結果カード
    expect.soft({ screen: r.screen, unknown: r.unknown, phase: r.state && r.state.phase, ending: r.ending }, `${where}：2回目の「引退する」のあと`).toEqual({ screen: t.retire === 'honorable' ? 'honor' : 'result', unknown: null, phase: 'result', ending: t.retire });
    problems.push(...(await look(browser)).problems);
  }
  expect.soft([...problems, ...net]).toEqual([]);
});

// T-214 の完了条件6【動き】・K7：操作をかけるのは1回だけ。rejected が返ったら止めを外し、もう一度押せば進む
const AD_PRESS = [
  { name: '断るを2回', preset: null, presses: ['primary', 'primary'], acts: 1, changes: [true, false], phase: 'term', ending: null, add: 1 },
  { name: '引退するを3回', preset: null, presses: ['retire', 'retire', 'retire'], acts: 1, changes: [false, true, false], phase: 'result', ending: 'advised', add: 0 },
  { name: '引退するを構えて断るを2回', preset: null, presses: ['retire', 'primary', 'primary'], acts: 1, changes: [false, true, false], phase: 'term', ending: null, add: 1 },
  { name: '断ったあとに構えた引退する', preset: null, presses: ['retire', 'primary', 'retire'], acts: 1, changes: [false, true, false], phase: 'term', ending: null, add: 1 },
  { name: '離れる勧告で断るを2回', preset: 'last', presses: ['primary', 'primary'], acts: 1, changes: [true, false], phase: 'result', ending: 'gymLeft', add: 1 },
  { name: '王者への勧告で引退するを3回', preset: 'champion', presses: ['retire', 'retire', 'retire'], acts: 1, changes: [false, true, false], phase: 'result', ending: 'honorable', add: 0 },
  { name: '断る（rejected のあと）', preset: null, presses: ['primary', 'primary'], reject: true, acts: 2, changes: [false, true], phase: 'term', ending: null, add: 1 },
  { name: '引退する（rejected のあと）', preset: null, presses: ['retire', 'retire', 'retire'], reject: true, acts: 2, changes: [false, false, true], phase: 'result', ending: 'advised', add: 0 },
];
test('flow advice double', async ({ app, browser }) => {
  const net = await guard(browser);
  const problems = [];
  for (const t of AD_PRESS) {
    await app.open(`${PAGE}?screen=advice${t.preset ? `&preset=${t.preset}` : ''}`);
    await waitReady(browser);
    await setScale(browser, 100);
    const r = await press214(browser, t.presses, t.reject);
    expect.soft(r && { acts: r.acts, changes: r.changes, phase: r.phase, ending: r.ending, refusals: r.refusals }, `advice${t.preset ? `:${t.preset}` : ''}：${t.name}（${t.presses.join(' → ')}）`).toEqual({
      acts: t.acts, changes: t.changes, phase: t.phase, ending: t.ending, refusals: r && !r.missing ? r.refusals0 + t.add : null,
    });
    problems.push(...(await look(browser)).problems);
  }
  expect.soft([...problems, ...net]).toEqual([]);
});

// T-214 の完了条件3・6・K7（見本から主ボタンだけ）：見本の titlechoice・titlechoice:three・advice・advice:hopeless・advice:champion から
// 主ボタンだけを押し続ける（40回まで）。titlechoice は防衛して次の期の practice、advice は断って次の画面へ進み、上の段のボタンは押されない。
// 途中の titlechoice・advice の中身も値どおり（read214）で、勧告を3回断ったときだけ結果カード（gymLeft）に着く（rule214）
const WALK_214 = [
  { screen: 'titlechoice', preset: null },
  { screen: 'titlechoice', preset: 'three' },
  { screen: 'advice', preset: null },
  { screen: 'advice', preset: 'hopeless' },
  { screen: 'advice', preset: 'champion' },
];
test('flow primary from t214 presets', async ({ app, browser }) => {
  const net = await guard(browser);
  const problems = [];
  for (const t of WALK_214) {
    await app.open(`${PAGE}?screen=${t.screen}${t.preset ? `&preset=${t.preset}` : ''}`);
    await waitReady(browser);
    await setScale(browser, 100);
    const r = await walkFrom(browser, await look(browser), 40);
    const where = `${t.screen}${t.preset ? `:${t.preset}` : ''} から（押した順：${r.steps.join(' → ')}、着いた所：${r.end.screen || `unknown:${r.end.unknown}`}、引退の形 ${r.end.ending}）`;
    expect.soft(r.trouble.filter((x) => !x.includes('結果カードに着かない')), where).toEqual([]);
    expect.soft(r.steps.slice(0, 2), `${where}：最初の2つ`).toEqual([t.screen, 'practice']);
    expect.soft(r.bad214, `${where}：titlechoice・advice の中身`).toEqual([]);
    expect.soft(rule214(r), `${where}：titlechoice・advice のあとの移り方`).toEqual([]);
    expect.soft({ armed: r.uppers.armed, primary: r.uppers.primary, seen: r.uppers.seen > 0 }, `${where}：主ボタンだけを押したときの上の段のボタン`).toEqual({ armed: 0, primary: 0, seen: true });
    expect.soft(r.end.screen === 'result' ? r.end.ending : null, `${where}：結果カードに着いたときの引退の形`).toBe(r.end.screen === 'result' ? 'gymLeft' : null);
    expect.soft(r.end.unknown, `${where}：「準備中」に着いた`).toBe(null);
    expect.soft(injuryRule(r), `${where}：怪我の知らせの出方`).toEqual([]);
    problems.push(...(await look(browser)).problems);
  }
  expect.soft([...problems, ...net]).toEqual([]);
});

// T-214 の K6・K7（構えた状態の見た目。基準画像は titlechoice:confirm のほかにない。証拠の画像は attempt の screenshots/）：
// 「返上して上の王座へ」（titlechoice）と「引退する」（advice:last・advice:champion。注意の文がいちばん長い）を1回押して構えても、
// 縦にも横にもあふれず、主ボタンの位置と注意の文の高さは構える前と同じで、注意の文が欄の中で切れない。360×640 の環境では 360×560 でも
const ARM_214 = [
  { screen: 'titlechoice', preset: null, button: 'move-up' },
  { screen: 'advice', preset: 'last', button: 'retire' },
  { screen: 'advice', preset: 'champion', button: 'retire' },
];
test('flow t214 armed fit', async ({ app, browser }) => {
  const net = await guard(browser);
  const problems = [];
  await app.open(`${PAGE}?screen=titlechoice`);
  await waitReady(browser);
  const vp = await browser.evaluate(() => `${innerWidth}x${innerHeight}`);
  const sizes = [null];
  if (vp === '360x640') sizes.push(SHORT_VIEWPORT);
  for (const size of sizes) {
    if (size) await browser.setViewport(size);
    const sz = size ? '360x560' : vp;
    for (const t of ARM_214) {
      const where = `${sz} ${t.screen}${t.preset ? `:${t.preset}` : ''}`;
      const k0 = await open214(app, browser, t.screen, t.preset, where);
      await tap(browser, `#app [data-action="${t.button}"]`, `${where}：1回目の ${t.button}`);
      const k1 = await read214(browser);
      expect.soft({ armed: k1.subs.some((b) => b.armed), noteArmed: k1.note && k1.note.armed, vscroll: k1.vscroll, hscroll: k1.hscroll, primary: k1.primaryRect, note: k1.note && k1.note.height, clipped: [k0.note && k0.note.clipped, k1.note && k1.note.clipped] }, `${where}：構えた状態の見た目`).toEqual({
        armed: true, noteArmed: true, vscroll: false, hscroll: false, primary: k0.primaryRect, note: k0.note && k0.note.height, clipped: [false, false],
      });
      expect.soft(k1.bad, `${where}：構えたときの中身`).toEqual([]);
      await app.screenshot(`${t.screen}${t.preset ? `-${t.preset}` : ''}-armed-${sz}`);
      problems.push(...(await look(browser)).problems);
    }
  }
  expect.soft([...problems, ...net]).toEqual([]);
});

// ---- T-215 勇退と、結果カード ----

// 結果カードの目印と、view.result（Dopa.ui.game.current() の data.view.result）を読む。bad は、画面に出ている値が view.result と
// 食い違うものの一覧（足し引きせず、そのまま出ているか。自己テスト selftest-result.js とは別に、e2e の側でも見る）。
// json は view.result をそのまま文字にしたもの（本物の流れと見本の比べ、勇退の画面と結果カードの比べに使う）
const readResult = (browser) => browser.evaluate(() => {
  const app = document.getElementById('app');
  const D = globalThis.Dopa;
  const cur = D.ui.game.current();
  const r = cur && cur.view ? cur.view.result || null : null;
  const t = (n) => (n ? n.textContent.replace(/\s+/g, ' ').trim() : null);
  const q = (s) => app.querySelector(s);
  const fact = (k) => t(q(`[data-fact="${k}"] [data-fact-value]`));
  const bad = [];
  const same = (what, got, want) => {
    if (got !== want) bad.push(`${what}が「${got}」（view.result は「${want}」）`);
  };
  const screen = app.getAttribute('data-screen');
  if (screen === 'result' && r) {
    same('名前', t(q('[data-name]')), r.name);
    same('二つ名の目印', q('[data-nickname]') && q('[data-nickname]').getAttribute('data-nickname'), r.nickname || '');
    if (r.nickname && !(t(q('[data-nickname]')) || '').includes(r.nickname)) bad.push(`二つ名「${r.nickname}」が出ていない`);
    same('評価の札', q('[data-senior-rank]') && q('[data-senior-rank]').getAttribute('data-senior-rank'), r.seniorRank);
    same('作成モードの目印', q('[data-mode]') && q('[data-mode]').getAttribute('data-mode'), r.mode);
    same('天才型の印', !!q('[data-genius]'), !!r.genius);
    same('終わり方の目印', q('[data-ending]') && q('[data-ending]').getAttribute('data-ending'), r.ending);
    same('終わり方', t(q('[data-ending] [data-ending-label]')), r.endingLabel);
    same('名鑑に残るか', q('[data-saved]') && q('[data-saved]').getAttribute('data-saved'), r.saved ? 'yes' : 'no');
    same('スタイル', fact('style'), r.styleLabel);
    same('引退時の年齢', fact('age'), `${r.age}歳`);
    same('通算戦績', fact('record'), D.ui.seniorCard.recordText(r.record));
    same('最高位', fact('best'), r.bestTitleLabel);
    same('通算の防衛', fact('defenses'), `${r.defenses}回`);
    const gyms = r.gymHistory.length > 1 ? r.gymHistory.map((g) => g.name) : [r.gym.name];
    if (!gyms.every((g) => (fact('gym') || '').includes(g))) bad.push(`ジムが「${fact('gym')}」（${gyms.join('・')} を含むはず）`);
    same('ジムの履歴の目印', q('[data-career]').getAttribute('data-gym-history'), r.gymHistory.length > 1 ? String(r.gymHistory.length) : null);
    same('階級の履歴の目印', q('[data-career]').getAttribute('data-class-history'), r.classHistory.length > 1 ? String(r.classHistory.length) : null);
    same('称号', Array.from(app.querySelectorAll('[data-badge]')).map((n) => `${n.getAttribute('data-badge')}:${t(n)}`).join('|'), r.titles.map((x) => `${x.key}:${x.label}`).join('|'));
    same('能力の数', app.querySelectorAll('[data-ability]').length, r.abilities.length);
    same('総合', q('[data-total]') && q('[data-total]').getAttribute('data-total'), String(r.total));
    same('特殊能力', Array.from(app.querySelectorAll('[data-perk]')).map((n) => n.getAttribute('data-perk')).join('|'), r.perks.map((x) => x.key).join('|'));
    same('素質の欄', !!q('[data-nature]'), true);
    same('ランキングの推移', Array.from(app.querySelectorAll('[data-rank-history] [data-step]')).map((n) => `${n.getAttribute('data-pos')}${n.getAttribute('data-title') ? `/${n.getAttribute('data-title')}` : ''}`).join(','), r.rankHistory.map((h) => `${h.pos}${h.title ? `/${h.title}` : ''}`).join(','));
    same('王座戦と防衛戦', Array.from(app.querySelectorAll('[data-title-fight]')).map((n) => n.getAttribute('data-result')).join(','), r.fights.filter((f) => !!f.titleAtStake).map((f) => f.result).join(','));
  } else {
    bad.push(`結果カードではない（画面 ${screen}、view.result ${r ? 'あり' : 'なし'}）`);
  }
  return {
    screen,
    unknown: app.getAttribute('data-screen-unknown'),
    phase: cur ? cur.state.phase : null,
    ending: q('[data-ending]') ? q('[data-ending]').getAttribute('data-ending') : null,
    saved: q('[data-saved]') ? q('[data-saved]').getAttribute('data-saved') : null,
    stateEnding: cur ? cur.state.ending || null : null,
    json: r ? JSON.stringify(r) : null,
    bad,
    html: app.outerHTML,
  };
});

// 勇退の画面の目印と、view.result を読む（bad は食い違いの一覧）
const readHonor = (browser) => browser.evaluate(() => {
  const app = document.getElementById('app');
  const D = globalThis.Dopa;
  const cur = D.ui.game.current();
  const r = cur && cur.view ? cur.view.result || null : null;
  const t = (n) => (n ? n.textContent.replace(/\s+/g, ' ').trim() : null);
  const q = (s) => app.querySelector(s);
  const bad = [];
  const same = (what, got, want) => {
    if (got !== want) bad.push(`${what}が「${got}」（「${want}」のはず）`);
  };
  const screen = app.getAttribute('data-screen');
  const retired = cur ? (cur.events || []).filter((e) => e.type === 'retired').map((e) => e.ending) : [];
  if (screen === 'honor' && r) {
    same('勇退の目印', q('[data-honor]') && q('[data-honor]').getAttribute('data-honor'), r.ending);
    same('札', t(q('[data-ending-label]')), r.endingLabel);
    same('花道の文がある', !!t(q('[data-farewell]')), true);
    same('名前', t(q('[data-name]')), r.name);
    same('最高位', t(q('[data-best]')), r.bestTitleLabel);
    same('最高位の目印', q('[data-best]') && q('[data-best]').getAttribute('data-best'), r.bestTitle);
    same('通算の戦績', t(q('[data-record]')), D.ui.seniorCard.recordText(r.record));
    same('通算の防衛', t(q('[data-defenses]')), `${r.defenses}回`);
    same('引退時の年齢', t(q('[data-age]')), `${r.age}歳`);
    const prim = app.querySelectorAll('[data-primary]');
    same('主ボタン', prim.length === 1 ? prim[0].getAttribute('data-action') : `${prim.length}個`, 'next');
    same('2回押しのボタン', app.querySelectorAll('[data-confirm]').length, 0);
  } else {
    bad.push(`勇退の画面ではない（画面 ${screen}、view.result ${r ? 'あり' : 'なし'}）`);
  }
  return {
    screen,
    unknown: app.getAttribute('data-screen-unknown'),
    phase: cur ? cur.state.phase : null,
    ending: r ? r.ending : null,
    retired,
    json: r ? JSON.stringify(r) : null,
    bad,
    html: app.outerHTML,
  };
});

// いまのゲームの局面と選手（「もう一度遊ぶ」のあとに、前のゲームが残っていないことの確かめに使う）
const readGame = (browser) => browser.evaluate(() => {
  const app = document.getElementById('app');
  const cur = globalThis.Dopa.ui.game.current();
  return {
    screen: app.getAttribute('data-screen'),
    unknown: app.getAttribute('data-screen-unknown'),
    phase: cur ? cur.state.phase : null,
    boxer: cur ? (cur.state.boxer ? cur.state.boxer.name : null) : 'ゲームがない',
    ending: cur ? cur.state.ending || null : 'ゲームがない',
    result: cur && cur.view ? cur.view.result || null : null,
    game: !!cur,
  };
});

// いま出ている画面で自己テスト（Dopa.ui.runSelfTest。検査用の1枚にだけ入る）を回す。進行で着いた画面（?screen= で開いていない）でも、
// その画面だけの項目（勇退・結果カードの自己テスト。名前が「勇退：」「結果カード：」で始まる）が view のまま出ているかを見る
// 全画面に共通の項目「画面が描かれた」は、?screen= の画面名と出ている画面を比べる。進行で着いた画面では食い違うのが正しいので、
// 回すあいだだけ ui.params の画面名を出ている画面名にする（ほかの中身はそのまま。回したあと元に戻す）
const selftestHere = (browser) => browser.evaluate(async () => {
  const ui = globalThis.Dopa.ui;
  const saved = ui.params;
  ui.params = Object.assign({}, saved || {}, { screen: document.getElementById('app').getAttribute('data-screen') });
  let s;
  try {
    s = await ui.runSelfTest();
  } finally {
    ui.params = saved;
  }
  return {
    screen: s.screen,
    failed: s.results.filter((x) => !x.ok).map((x) => `${x.name}: ${x.detail}`),
    own: s.results.filter((x) => x.name.startsWith('勇退：') || x.name.startsWith('結果カード：')).length,
    names: s.results.map((x) => x.name),
  };
});

// ページの中で、game の関数 fn（begin・toTitle・proceed）が呼ばれた回数を数えながら、selector のボタンを続けて n 回 click する
// （間に描き直しを待たない。数えるだけで本物を呼ぶ。確かめのあと元に戻す）
const clickCount = (browser, selector, fn, n) => browser.evaluate(({ selector, fn, n }) => {
  const g = globalThis.Dopa.ui.game;
  const b = document.querySelector(selector);
  if (!b) return { found: false, calls: 0 };
  const orig = g[fn];
  let calls = 0;
  g[fn] = function (...args) {
    calls += 1;
    return orig.apply(this, args);
  };
  try {
    for (let i = 0; i < n; i += 1) b.click();
  } finally {
    g[fn] = orig;
  }
  return { found: true, calls };
}, { selector, fn, n });

// T-215 の完了条件1【動き】：勇退の2つの道（titlechoice の「勇退する」2回押し、advice:champion の「引退する」2回押し）で、
// 結果カードの前に勇退の画面 honor が出る。honor の中身は view.result のまま（その場で自己テストも回す）で、待っても自動では進まない。
// 「次へ」（主ボタン）で、同じ状態のまま結果カードへ（view.result が honor のときと同じ。終わり方は勇退、名鑑に残る）。
// ?screen=honor の見本の「次へ」も結果カードへ進み、着いた view.result は見本 result（既定）と同じ
const HONOR_ROADS = [
  { name: 'titlechoice の「勇退する」', open: 'screen=titlechoice', button: 'retire', presses: 2 },
  { name: 'titlechoice:confirm の「勇退する」', open: 'screen=titlechoice&preset=confirm', button: 'retire', presses: 1 },
  { name: 'advice:champion の「引退する」', open: 'screen=advice&preset=champion', button: 'retire', presses: 2 },
  { name: '見本 honor', open: 'screen=honor', button: null, presses: 0 },
];
test('flow honor', async ({ app, browser }) => {
  const net = await guard(browser);
  const problems = [];
  await app.open(`${PAGE}?screen=result`);
  await waitReady(browser);
  const presetResult = (await readResult(browser)).json;
  for (const road of HONOR_ROADS) {
    await app.open(`${PAGE}?${road.open}`);
    await waitReady(browser);
    for (let i = 1; i <= road.presses; i += 1) await tap(browser, `#app [data-action="${road.button}"]`, `${road.name}（${i}回目）`);
    const h = await readHonor(browser);
    expect.soft({ screen: h.screen, unknown: h.unknown, phase: h.phase, ending: h.ending, retired: h.retired }, `${road.name}のあと`).toEqual({
      screen: 'honor', unknown: null, phase: 'result', ending: 'honorable', retired: road.presses ? ['honorable'] : h.retired,
    });
    expect.soft(h.bad, `${road.name}：勇退の画面の中身（view.result のまま）`).toEqual([]);
    const st = await selftestHere(browser);
    // 勇退の画面だけの自己テストは3つ（T-215 の2つと、T-409 の完了条件3 で足した「勇退：花道の段（data-fx）が draft.fx のまま」。
    // T-409 の検証の回で 2 から 3 に直した）
    expect.soft({ screen: st.screen, failed: st.failed, own: st.own }, `${road.name}：勇退の画面で回した自己テスト`).toEqual({ screen: 'honor', failed: [], own: 3 });
    await expectStill(browser, readHonor, 'honor', road.name);
    await mark(browser);
    await tap(browser, '#app [data-primary][data-action="next"]', `${road.name}：honor の「次へ」`);
    const res = await readResult(browser);
    expect.soft({ screen: res.screen, unknown: res.unknown, phase: res.phase, stateEnding: res.stateEnding, ending: res.ending, saved: res.saved, sameResult: res.json === h.json }, `${road.name}：honor の「次へ」のあと`).toEqual({
      screen: 'result', unknown: null, phase: 'result', stateEnding: 'honorable', ending: 'honorable', saved: 'yes', sameResult: true,
    });
    expect.soft(res.bad, `${road.name}：結果カードの中身（view.result のまま）`).toEqual([]);
    if (road.open === 'screen=honor' || road.open === 'screen=titlechoice') {
      // honor・titlechoice の見本は result（既定）と同じ選手（シード2・ミドル級・町ジム）。勇退して着いた結果カードは見本 result と同じ
      expect.soft(res.json, `${road.name}：着いた view.result が見本 result と同じ`).toBe(presetResult);
    }
    await pause(500);
    expect.soft((await readResult(browser)).html === res.html, `${road.name}：結果カードに着いたあと（ほかへ進まない）`).toBe(true);
    problems.push(...(await look(browser)).problems);
  }
  expect.soft([...problems, ...net]).toEqual([]);
});

// T-215 の完了条件1・6【動き】：勇退でない引退は honor を挟まずに結果カードへ着く。道ごとに、押す前の見本、押すボタン（順に）、着いた引退の形。
// どの道も、着いた結果カードの中身は view.result のまま（その場で自己テストも回す）
const PLAIN_ROADS = [
  { name: 'advice の「引退する」', open: 'screen=advice', presses: ['retire', 'retire'], ending: 'advised', saved: 'yes' },
  { name: 'advice:last で断る', open: 'screen=advice&preset=last', presses: ['refuse'], ending: 'gymLeft', saved: 'yes' },
  { name: 'injury:stop の「次へ」', open: 'screen=injury&preset=stop', presses: ['next'], ending: 'doctorStop', saved: 'no' },
  { name: 'protest:last の「次へ」', open: 'screen=protest&preset=last', presses: ['next'], ending: 'proTestFailed', saved: 'yes' },
  { name: 'protest:fail の「あきらめる」', open: 'screen=protest&preset=fail', presses: ['give-up', 'give-up'], ending: 'proTestFailed', saved: 'yes' },
  { name: 'practice:ranker の「自分でやめる」', open: 'screen=practice&preset=ranker', presses: ['quit', 'quit'], ending: 'quit', saved: null },
];
const T413_SELFTEST = '結果カード：王座戦・防衛戦の行で相手の名前の欄が決めた幅以上（狭いときだけ下の段に回る）';
const T506C_SELFTEST = '結果カード：名鑑に残らないわけの1行が語の切れ目でだけ折れる（T-506c）';
test('flow result without honor', async ({ app, browser }) => {
  const net = await guard(browser);
  const problems = [];
  for (const road of PLAIN_ROADS) {
    await app.open(`${PAGE}?${road.open}`);
    await waitReady(browser);
    await setScale(browser, 100);
    for (let i = 0; i < road.presses.length; i += 1) await tap(browser, `#app [data-action="${road.presses[i]}"]`, `${road.name}（${i + 1}回目 ${road.presses[i]}）`);
    const res = await readResult(browser);
    const want = road.saved ?? (await browser.evaluate((k) => (globalThis.Dopa.config.career.endings.find((e) => e.key === k).saved ? 'yes' : 'no'), road.ending));
    expect.soft({ screen: res.screen, unknown: res.unknown, phase: res.phase, stateEnding: res.stateEnding, ending: res.ending, saved: res.saved }, `${road.name}のあと`).toEqual({
      screen: 'result', unknown: null, phase: 'result', stateEnding: road.ending, ending: road.ending, saved: want,
    });
    expect.soft(res.bad, `${road.name}：結果カードの中身（view.result のまま）`).toEqual([]);
    const st = await selftestHere(browser);
    // 結果カードだけの自己テストは6つ（T-308 で「ランキングの推移と王座戦・防衛戦の行に期の呼び方が出ている」が足されて4つから5つ、
    // T-302 で「保存できなかったときだけ、名鑑に残らないわけの1行（data.saveStatus）」が足されて6つ。T-405 でその項目の名前が
    // 「…名鑑に残らないわけの1行で、緑の「名鑑に残る」は出さない（data.saveStatus）」になった。数は6つのまま。
    // T-413 で「王座戦・防衛戦の行で相手の名前の欄が決めた幅以上（狭いときだけ下の段に回る）」が足されて7つ。T-413 の検証の回で 6 から 7 に直し、
    // 足された項目がその名前で回っていることも見る）
    // M6 の回18：T-613 で結果カードの自己テストが1つ増えた（必殺技の節）。7 → 8。
    // M5 の回41（束C の検証）：T-506c（778075e）で「名鑑に残らないわけの1行が語の切れ目でだけ折れる」が足されて 8 → 9。足された項目がその名前で回っていることも見る
    expect.soft({ screen: st.screen, failed: st.failed, own: st.own, t413: st.names.includes(T413_SELFTEST), t506c: st.names.includes(T506C_SELFTEST) }, `${road.name}：結果カードで回した自己テスト`).toEqual({ screen: 'result', failed: [], own: 9, t413: true, t506c: true });
    problems.push(...(await look(browser)).problems);
  }
  expect.soft([...problems, ...net]).toEqual([]);
});

// ---- T-522・T-523 元王者の勇退（M5 の回47c）----

// 勇退の条件（企画書「防衛と、王座を獲ったあとの選択」。D-003・D-015・D-182 (1)・D-184 (1)）を、いまの state と config だけから計算する。
// エンジンの関数（Dopa.career.canHonorablyRetire など）は呼ばない：王座を一度でも獲った（state.career.bestTitle が config.career.titles のどれか）
// かつ（年齢〔config.career.startAge＋期÷termsPerYear の切り捨て〕が honorableRetire.minAge 以上 または 通算の防衛が minDefenses 以上）。
// いま王座を持っているかは見ない。あわせて、練習の「自分でやめる」と勧告の「引退する」の目印と文字を読む
const readRetire = (browser) => browser.evaluate(() => {
  const app = document.getElementById('app');
  const D = globalThis.Dopa;
  const cfg = D.config;
  const cur = D.ui.game.current();
  const st = cur ? cur.state : null;
  const h = cfg.career.honorableRetire;
  const c = st && st.career ? st.career : null;
  const hadTitle = !!c && cfg.career.titles.some((t) => t.key === c.bestTitle);
  const age = st ? cfg.career.startAge + Math.floor(st.term / cfg.career.termsPerYear) : null;
  const q = app.querySelector('[data-action="quit"]');
  const box = (n) => {
    if (!n) return null;
    const r = n.getBoundingClientRect();
    return { width: Math.round(r.width * 10) / 10, height: Math.round(r.height * 10) / 10 };
  };
  const note = app.querySelector('[data-accept-note]');
  const form = app.querySelector('[data-advice-form]');
  return {
    screen: app.getAttribute('data-screen'),
    unknown: app.getAttribute('data-screen-unknown'),
    phase: st ? st.phase : null,
    ending: st ? st.ending || null : null,
    cond: c ? { title: c.title || null, hadTitle, ok: hadTitle && (age >= h.minAge || c.defenses >= h.minDefenses) } : null,
    age,
    defenses: c ? c.defenses : null,
    quit: q ? { text: q.textContent.trim(), ending: q.getAttribute('data-quit-ending'), armed: q.hasAttribute('data-armed'), confirm: q.hasAttribute('data-confirm'), primary: q.hasAttribute('data-primary'), box: box(q) } : null,
    note: note ? { key: note.getAttribute('data-accept-note'), text: note.textContent.replace(/\s+/g, '') } : null,
    form: form ? form.getAttribute('data-advice-form') : null,
    champion: !!(cur && cur.view && cur.view.current && cur.view.current.champion),
    retire: app.querySelectorAll('[data-action="retire"]').length,
    badges: Array.from(app.querySelectorAll('[data-badge]')).map((n) => `${n.getAttribute('data-badge')}:${n.textContent.trim()}`),
    endingLabel: (() => {
      const n = app.querySelector('[data-ending] [data-ending-label]');
      return n ? n.textContent.trim() : null;
    })(),
  };
});

// 勇退の画面 honor を確かめ、「次へ」で結果カードへ進めて、結果カードの引退の形「勇退」と称号「勇退」を確かめる（flow honor と同じ見方）
async function honorThenResult(browser, where) {
  const h = await readHonor(browser);
  expect.soft({ screen: h.screen, unknown: h.unknown, phase: h.phase, ending: h.ending, retired: h.retired }, `${where}：2回目のあと（結果カードの前に勇退の画面）`).toEqual({
    screen: 'honor', unknown: null, phase: 'result', ending: 'honorable', retired: ['honorable'],
  });
  expect.soft(h.bad, `${where}：勇退の画面の中身（view.result のまま）`).toEqual([]);
  const st = await selftestHere(browser);
  expect.soft({ screen: st.screen, failed: st.failed }, `${where}：勇退の画面で回した自己テスト`).toEqual({ screen: 'honor', failed: [] });
  await tap(browser, '#app [data-primary][data-action="next"]', `${where}：honor の「次へ」`);
  const res = await readResult(browser);
  expect.soft({ screen: res.screen, unknown: res.unknown, phase: res.phase, stateEnding: res.stateEnding, ending: res.ending, saved: res.saved, sameResult: res.json === h.json }, `${where}：honor の「次へ」のあと`).toEqual({
    screen: 'result', unknown: null, phase: 'result', stateEnding: 'honorable', ending: 'honorable', saved: 'yes', sameResult: true,
  });
  expect.soft(res.bad, `${where}：結果カードの中身（view.result のまま）`).toEqual([]);
  const k = await readRetire(browser);
  expect.soft({ endingLabel: k.endingLabel, honorBadge: k.badges.includes('honorable:勇退') }, `${where}：結果カードの引退の形と称号`).toEqual({ endingLabel: '勇退', honorBadge: true });
}

// T-522・T-523【動き】(i)（M5 の回47c）：見本 practice:crowded-pinch（王座を失った元王者。王座なし・27歳・通算の防衛3回。勇退の条件を満たす）で、
// 練習の上の段のボタンは「勇退する」（data-quit-ending が honorable）。1回目で構えて「本当に勇退」（幅と高さは変わらず、画面は practice のまま）、
// 2回目で勇退の画面 honor を挟んで結果カードへ進み、結果の引退の形が「勇退」で称号に「勇退」がある。
// 直す前（1f2d362）は「自分でやめる」のまま、honor を挟まずに結果カード（自分でやめた）へ進むので落ちる
test('flow honor ex-champion quit', async ({ app, browser }) => {
  const net = await guard(browser);
  const where = 'practice:crowded-pinch の上の段のボタン';
  await app.open(`${PAGE}?screen=practice&preset=crowded-pinch`);
  await waitReady(browser);
  const k0 = await readRetire(browser);
  expect.soft({ screen: k0.screen, phase: k0.phase, cond: k0.cond, age: k0.age, defenses: k0.defenses }, `${where}：開いた見本（王座を失った元王者で、state と config から計算した勇退の条件を満たす）`).toEqual({
    screen: 'practice', phase: 'term', cond: { title: null, hadTitle: true, ok: true }, age: 27, defenses: 3,
  });
  expect.soft(k0.quit && { text: k0.quit.text, ending: k0.quit.ending, armed: k0.quit.armed, confirm: k0.quit.confirm, primary: k0.quit.primary }, `${where}：構える前`).toEqual({
    text: '勇退する', ending: 'honorable', armed: false, confirm: true, primary: false,
  });
  await tap(browser, '#app [data-action="quit"]', `${where}（1回目）`);
  const k1 = await readRetire(browser);
  expect.soft({ screen: k1.screen, phase: k1.phase, ending: k1.ending, quit: k1.quit && { text: k1.quit.text, ending: k1.quit.ending, armed: k1.quit.armed } }, `${where}：1回目のあと（構えるだけ）`).toEqual({
    screen: 'practice', phase: 'term', ending: null, quit: { text: '本当に勇退', ending: 'honorable', armed: true },
  });
  expect.soft(k1.quit && k1.quit.box, `${where}：構えても幅と高さが変わらない`).toEqual(k0.quit && k0.quit.box);
  await tap(browser, '#app [data-action="quit"][data-armed]', `${where}（2回目）`);
  await honorThenResult(browser, where);
  expect.soft([...(await look(browser)).problems, ...net]).toEqual([]);
});

// T-522【動き】(ii)（M5 の回47c）：見本 advice:champion（王者への勧告）から主ボタン（断って続ける・スピン・次へ…）だけで進め、王座を失った
// あとのふつうの勧告（王者への勧告でない。data-advice-form が champion 以外）に着く。そこで state と config から計算した勇退の条件を満たし、
// 「引退する」の注意の文が「引退すると：勇退（名鑑に残る）」、1回目で構えると「もう一度押すと、引退する（勇退・名鑑に残る）」、
// 2回目で勇退の画面 honor を挟んで結果カード「勇退」（称号に「勇退」）。直す前（1f2d362）は注意の文が「引退勧告を受けた」で、
// honor を挟まずに結果カード（引退勧告を受けた）へ進むので落ちる
test('flow honor ex-champion advice', async ({ app, browser }) => {
  const net = await guard(browser);
  const where = 'advice:champion から主ボタンで進めた先の、元王者のふつうの勧告';
  await app.open(`${PAGE}?screen=advice&preset=champion`);
  await waitReady(browser);
  await setScale(browser, 100);
  const r = await walkFrom(browser, await look(browser), 120, (n) => n.screen === 'advice' && n.title === null);
  expect.soft(r.trouble, `${where}：主ボタンで進めたあいだ`).toEqual([]);
  expect.soft(r.bad214, `${where}：通った titlechoice・advice の中身`).toEqual([]);
  const k0 = await readRetire(browser);
  expect.soft({ screen: k0.screen, phase: k0.phase, champion: k0.champion, formNotChampion: !!k0.form && k0.form !== 'champion', cond: k0.cond }, `${where}：着いた画面（元王者で、state と config から計算した勇退の条件を満たす）`).toEqual({
    screen: 'advice', phase: 'advice', champion: false, formNotChampion: true, cond: { title: null, hadTitle: true, ok: true },
  });
  expect.soft(k0.note, `${where}：「引退する」の注意の文`).toEqual({ key: 'honorable', text: '引退すると：勇退（名鑑に残る）' });
  await tap(browser, '#app [data-action="retire"]', `${where}：「引退する」（1回目）`);
  const k1 = await readRetire(browser);
  expect.soft({ screen: k1.screen, phase: k1.phase, ending: k1.ending, note: k1.note }, `${where}：1回目のあと（構えるだけ）`).toEqual({
    screen: 'advice', phase: 'advice', ending: null, note: { key: 'honorable', text: 'もう一度押すと、引退する（勇退・名鑑に残る）' },
  });
  await tap(browser, '#app [data-action="retire"]', `${where}：「引退する」（2回目）`);
  await honorThenResult(browser, where);
  expect.soft([...(await look(browser)).problems, ...net]).toEqual([]);
});

// T-522・T-523【動き】(iii)（M5 の回47c）：state と config から計算した勇退の条件を満たさない選手は今のまま。練習の上の段のボタンは
// 「自分でやめる」「本当にやめる」（data-quit-ending が quit）、勧告の注意の文は「引退すると：引退勧告を受けた（名鑑に残る）」で、
// どちらも2回目で honor を挟まずに結果カード（「自分でやめた」「引退勧告を受けた」、称号に「勇退」なし）。
// practice:ranker は王座を獲っていない選手、practice:champion は王座を持っていて条件（28歳以上 または 防衛3回以上）を満たさない選手、
// advice（既定）は王座を獲っていない選手へのふつうの勧告
const PLAIN_RETIRES = [
  { open: 'screen=practice&preset=ranker', button: 'quit', texts: ['自分でやめる', '本当にやめる'], ending: 'quit', label: '自分でやめた', cond: { title: null, hadTitle: false, ok: false } },
  { open: 'screen=practice&preset=champion', button: 'quit', texts: ['自分でやめる', '本当にやめる'], ending: 'quit', label: '自分でやめた', cond: { title: 'domestic', hadTitle: true, ok: false } },
  { open: 'screen=advice', button: 'retire', notes: ['引退すると：引退勧告を受けた（名鑑に残る）', 'もう一度押すと、引退する（引退勧告を受けた・名鑑に残る）'], ending: 'advised', label: '引退勧告を受けた', cond: { title: null, hadTitle: false, ok: false } },
];
test('flow retire without honor condition', async ({ app, browser }) => {
  const net = await guard(browser);
  const problems = [];
  for (const t of PLAIN_RETIRES) {
    const where = t.open;
    await app.open(`${PAGE}?${t.open}`);
    await waitReady(browser);
    const seen = [];
    for (let i = 0; i < 2; i += 1) {
      const k = await readRetire(browser);
      if (i === 0) expect.soft(k.cond, `${where}：state と config から計算した勇退の条件`).toEqual(t.cond);
      seen.push(t.button === 'quit' ? k.quit && { text: k.quit.text, ending: k.quit.ending } : k.note);
      await tap(browser, `#app [data-action="${t.button}"]`, `${where}（${i + 1}回目）`);
    }
    expect.soft(seen, `${where}：1回目・2回目を押す前の言い方`).toEqual(t.button === 'quit' ? t.texts.map((x) => ({ text: x, ending: 'quit' })) : t.notes.map((x) => ({ key: 'advised', text: x })));
    const res = await readResult(browser);
    expect.soft({ screen: res.screen, unknown: res.unknown, phase: res.phase, stateEnding: res.stateEnding, ending: res.ending }, `${where}：2回目のあと（honor を挟まずに結果カード）`).toEqual({
      screen: 'result', unknown: null, phase: 'result', stateEnding: t.ending, ending: t.ending,
    });
    expect.soft(res.bad, `${where}：結果カードの中身（view.result のまま）`).toEqual([]);
    const k = await readRetire(browser);
    expect.soft({ endingLabel: k.endingLabel, honorBadge: k.badges.some((b) => b.startsWith('honorable:')) }, `${where}：結果カードの引退の形と称号`).toEqual({ endingLabel: t.label, honorBadge: false });
    problems.push(...(await look(browser)).problems);
  }
  expect.soft([...problems, ...net]).toEqual([]);
});

// T-215 の完了条件2・3・4・K3（見本 result・result:plain・result:stop・result:protest・result:long）：中身が view.result のまま（readResult）、
// 見本の表の状態（終わり方・名鑑に残るか・作成モード・天才型・プロの戦績・履歴・称号と特殊能力の数）、待っても自動では進まない
const RESULT_PRESETS = [
  { preset: null, ending: 'honorable', saved: 'yes', mode: 'normal', genius: false, check: (r) => r.defenses > 0 && !!r.nickname },
  { preset: 'plain', ending: 'advised', saved: 'yes', mode: 'normal', genius: false, check: (r) => r.defenses === 0 && r.fights.every((f) => !f.titleAtStake) },
  { preset: 'stop', ending: 'doctorStop', saved: 'no', mode: 'normal', genius: false, check: (r) => r.titles.some((x) => x.key === 'regret') },
  { preset: 'protest', ending: 'proTestFailed', saved: 'yes', mode: 'normal', genius: false, check: (r) => r.record.fights === 0 && r.fights.every((f) => !f.titleAtStake) },
  { preset: 'long', ending: 'honorable', saved: 'yes', mode: 'veryEasy', genius: true, check: (r) => Array.from(r.name).length === 8 && !!r.nickname && r.titles.length === 3 && r.perks.length >= 3 && (r.gymHistory.length > 1 || r.classHistory.length > 1) },
];
test('flow result shown', async ({ app, browser }) => {
  const net = await guard(browser);
  const problems = [];
  for (const t of RESULT_PRESETS) {
    const where = `result${t.preset ? `:${t.preset}` : ''}`;
    await app.open(`${PAGE}?screen=result${t.preset ? `&preset=${t.preset}` : ''}`);
    await waitReady(browser);
    const res = await readResult(browser);
    const r = JSON.parse(res.json || 'null');
    const genius = await browser.evaluate(() => !!document.querySelector('#app [data-genius]'));
    const mode = await browser.evaluate(() => { const n = document.querySelector('#app [data-mode]'); return n ? n.getAttribute('data-mode') : null; });
    expect.soft({ screen: res.screen, ending: res.ending, saved: res.saved, mode, genius, state: !!r && t.check(r) }, `${where}：見本の状態`).toEqual({
      screen: 'result', ending: t.ending, saved: t.saved, mode: t.mode, genius: t.genius, state: true,
    });
    expect.soft(res.bad, `${where}：中身（view.result のまま）`).toEqual([]);
    await expectStill(browser, readResult, 'result', where);
    problems.push(...(await look(browser)).problems);
  }
  expect.soft([...problems, ...net]).toEqual([]);
});

// T-215 の完了条件2・K6・K7・K8（見本の5つ）：結果カードは中の箱（[data-card].scroll）だけが縦に動き、ページは動かない（縦も横も）。
// ボタン2つ（[data-foot]）は箱の外の下に見えたまま、主ボタン「もう一度遊ぶ」がいちばん下、「タイトルへ」はその上。タップする所は44px以上。
// 箱をいちばん下まで動かしても、ボタンの位置は変わらず、最後の欄（王座戦と防衛戦）が箱の中に見える。
// 名前・二つ名・称号の小札・特殊能力は、どれも1行で箱の幅に収まる（下のほうは基準画像に写らないので、ここで測る）。
// 証拠の画像（基準画像ではない）：箱を称号の欄・特殊能力の欄まで動かしたところを attempt の screenshots/ に撮る
const readCardLayout = (browser) => browser.evaluate(() => {
  const app = document.getElementById('app');
  const card = app.querySelector('[data-card]');
  const foot = app.querySelector('[data-foot]');
  const again = app.querySelector('[data-foot] [data-action="again"]');
  const title = app.querySelector('[data-foot] [data-action="title"]');
  const box = (n) => {
    if (!n) return null;
    const r = n.getBoundingClientRect();
    return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), height: Math.round(r.height) };
  };
  // 文字の行の数（テキストの行ごとの箱の top の種類）
  const lines = (n) => {
    const range = document.createRange();
    range.selectNodeContents(n);
    return new Set(Array.from(range.getClientRects()).filter((x) => x.width > 0).map((x) => Math.round(x.top))).size;
  };
  const c = card ? card.getBoundingClientRect() : null;
  const items = Array.from(app.querySelectorAll('[data-name], [data-nickname], [data-badge], [data-perk], [data-mode], [data-genius]'))
    .filter((n) => n.textContent.trim() !== '')
    .map((n) => {
      const r = n.getBoundingClientRect();
      return {
        what: `${Array.from(n.attributes).map((a) => a.name).find((a) => ['data-name', 'data-nickname', 'data-badge', 'data-perk', 'data-mode', 'data-genius'].includes(a))}「${n.textContent.trim()}」`,
        lines: lines(n),
        inside: !!c && r.left >= c.left - 0.5 && r.right <= c.right + 0.5,
        clipped: n.scrollWidth > n.clientWidth + 1,
      };
    });
  const lastSec = app.querySelector('[data-title-fights]');
  return {
    vh: innerHeight,
    pageV: document.documentElement.scrollHeight > innerHeight + 1 || window.scrollY !== 0,
    pageH: document.documentElement.scrollWidth > innerWidth,
    overflowY: card ? getComputedStyle(card).overflowY : null,
    scrollable: !!card && card.scrollHeight > card.clientHeight,
    scrollTop: card ? card.scrollTop : null,
    card: box(card),
    foot: box(foot),
    again: box(again),
    title: box(title),
    lastButton: (() => { const b = app.querySelectorAll('button'); return b.length ? b[b.length - 1].getAttribute('data-action') : null; })(),
    footInCard: !!card && !!foot && card.contains(foot),
    lastSec: box(lastSec),
    items,
  };
});
const scrollCard = (browser, to) => browser.evaluate((sel) => new Promise((done) => {
  const card = document.querySelector('#app [data-card]');
  if (sel === 'bottom') card.scrollTop = card.scrollHeight;
  else if (sel === 'top') card.scrollTop = 0;
  else {
    const n = document.querySelector(`#app ${sel}`);
    card.scrollTop += n.getBoundingClientRect().top - card.getBoundingClientRect().top;
  }
  requestAnimationFrame(() => requestAnimationFrame(() => done(card.scrollTop)));
}), to);
test('flow result layout', async ({ app, browser }) => {
  const net = await guard(browser);
  const problems = [];
  for (const t of RESULT_PRESETS) {
    const name = `result${t.preset ? `-${t.preset}` : ''}`;
    await app.open(`${PAGE}?screen=result${t.preset ? `&preset=${t.preset}` : ''}`);
    await waitReady(browser);
    const a = await readCardLayout(browser);
    const where = `${name}（${a.vh}px）`;
    expect.soft({ pageV: a.pageV, pageH: a.pageH, overflowY: ['auto', 'scroll'].includes(a.overflowY), scrollable: a.scrollable, footInCard: a.footInCard, lastButton: a.lastButton }, `${where}：動くのは中の箱だけ`).toEqual({
      pageV: false, pageH: false, overflowY: true, scrollable: true, footInCard: false, lastButton: 'again',
    });
    expect.soft({
      footBelowCard: !!a.foot && !!a.card && a.foot.top >= a.card.bottom - 1,
      footOnScreen: !!a.foot && a.foot.bottom <= a.vh,
      againLowest: !!a.again && !!a.title && a.title.bottom <= a.again.top + 1,
      tall: !!a.again && !!a.title && a.again.height >= 44 && a.title.height >= 44,
    }, `${where}：ボタン2つは箱の外の下に見えたまま`).toEqual({ footBelowCard: true, footOnScreen: true, againLowest: true, tall: true });
    expect.soft(a.items.filter((x) => x.lines !== 1 || !x.inside || x.clipped).map((x) => `${x.what}：${x.lines}行${x.inside ? '' : '・箱からはみ出す'}${x.clipped ? '・切れている' : ''}`), `${where}：名前・二つ名・称号・特殊能力・印が1行で箱に収まる`).toEqual([]);
    for (const [sec, label] of [['[data-honors]', 'honors'], ['[data-perks]', 'perks']]) {
      await scrollCard(browser, sec);
      await app.screenshot(`${name}-${label}-${a.vh}`);
    }
    const top = await scrollCard(browser, 'bottom');
    const b = await readCardLayout(browser);
    expect.soft({
      moved: top > 0, pageV: b.pageV, foot: b.foot, again: b.again,
      lastSecVisible: !!b.lastSec && !!b.card && b.lastSec.bottom <= b.card.bottom + 1 && b.lastSec.top >= b.card.top - 1,
    }, `${where}：箱をいちばん下まで動かしたあと`).toEqual({ moved: true, pageV: false, foot: a.foot, again: a.again, lastSecVisible: true });
    await app.screenshot(`${name}-bottom-${a.vh}`);
    problems.push(...(await look(browser)).problems);
  }
  expect.soft([...problems, ...net]).toEqual([]);
});

// T-215 の完了条件5【動き】・PM が決めたこと6：結果カードの「もう一度遊ぶ」（主ボタン、いちばん下）→ 新しいゲームの mode（前の選手と
// 引退の形は残らない）。「タイトルへ」（上の段）→ title（ゲームを離れる）。どちらも、ページの中で続けて2回 click しても、
// game.begin・game.toTitle が呼ばれるのは1回だけ。勇退の画面の「次へ」も、続けて2回 click して game.proceed が呼ばれるのは1回だけで、結果カードに着く
test('flow result buttons', async ({ app, browser }) => {
  const net = await guard(browser);
  const problems = [];
  for (const t of RESULT_PRESETS) {
    const q = `screen=result${t.preset ? `&preset=${t.preset}` : ''}`;
    await app.open(`${PAGE}?${q}`);
    await waitReady(browser);
    await tap(browser, '#app [data-primary][data-action="again"]', `${q} の「もう一度遊ぶ」`);
    const a = await readGame(browser);
    expect.soft({ screen: a.screen, unknown: a.unknown, phase: a.phase, boxer: a.boxer, ending: a.ending, result: a.result }, `${q}：「もう一度遊ぶ」のあと`).toEqual({
      screen: 'mode', unknown: null, phase: 'mode', boxer: null, ending: null, result: null,
    });
    await app.open(`${PAGE}?${q}`);
    await waitReady(browser);
    await tap(browser, '#app [data-action="title"]:not([data-primary])', `${q} の「タイトルへ」`);
    const b = await readGame(browser);
    expect.soft({ screen: b.screen, unknown: b.unknown, game: b.game }, `${q}：「タイトルへ」のあと`).toEqual({ screen: 'title', unknown: null, game: false });
    problems.push(...(await look(browser)).problems);
  }
  // 二重押し
  const DOUBLE = [
    { open: 'screen=result', selector: '#app [data-primary][data-action="again"]', fn: 'begin', to: 'mode' },
    { open: 'screen=result&preset=long', selector: '#app [data-action="title"]', fn: 'toTitle', to: 'title' },
    { open: 'screen=honor', selector: '#app [data-primary][data-action="next"]', fn: 'proceed', to: 'result' },
  ];
  for (const d of DOUBLE) {
    await app.open(`${PAGE}?${d.open}`);
    await waitReady(browser);
    const c = await clickCount(browser, d.selector, d.fn, 2);
    await pause(300);
    const g = await readGame(browser);
    expect.soft({ ...c, screen: g.screen }, `${d.open}：${d.selector} を続けて2回押す（game.${d.fn} は1回だけ）`).toEqual({ found: true, calls: 1, screen: d.to });
    problems.push(...(await look(browser)).problems);
  }
  expect.soft([...problems, ...net]).toEqual([]);
});

// ---- T-308 結果カードの期の呼び方 ----

// 結果カードのランキングの推移の全部の札と、王座戦・防衛戦の全部の行を読む（期の呼び方の欄 [data-term-label]、行の中身、収まり）。
// 期待値は読まずに、view.result の行（term・termLabel・pos・title・label）と config の数（年表・王座の表示名・圏外の言い方）だけを持ち帰る。
// 期の呼び方の期待値は node の側（termRule）で、期の番号から書く
const readTermRows = (browser) => browser.evaluate(() => {
  const app = document.getElementById('app');
  const D = globalThis.Dopa;
  const C = D.config;
  const cur = D.ui.game.current();
  const r = cur && cur.view ? cur.view.result || null : null;
  const t = (n) => (n ? n.textContent.replace(/\s+/g, ' ').trim() : null);
  const card = app.querySelector('[data-card]');
  const cb = card ? card.getBoundingClientRect() : null;
  const cell = (n) => {
    const b = n.getBoundingClientRect();
    return { text: t(n), term: n.hasAttribute('data-term-label'), clipped: n.scrollWidth > n.clientWidth + 1, width: Math.round(b.width), left: b.left, right: b.right, top: b.top, bottom: b.bottom };
  };
  const row = (n) => {
    const b = n.getBoundingClientRect();
    const cells = Array.from(n.children).map(cell);
    return {
      cells,
      termNodes: n.querySelectorAll('[data-term-label]').length,
      lines: new Set(Array.from(n.children).map((c) => Math.round(c.getBoundingClientRect().top))).size,
      overflow: n.scrollWidth > n.clientWidth + 1,
      inCard: !!cb && b.left >= cb.left - 0.5 && b.right <= cb.right + 0.5,
      cellsInRow: cells.every((c) => c.left >= b.left - 0.5 && c.right <= b.right + 0.5),
      pos: n.getAttribute('data-pos'),
      title: n.getAttribute('data-title'),
    };
  };
  return {
    screen: app.getAttribute('data-screen'),
    viewport: `${innerWidth}x${innerHeight}`,
    width: innerWidth,
    pageH: document.documentElement.scrollWidth > innerWidth,
    steps: Array.from(app.querySelectorAll('[data-rank-history] [data-step]')).map(row),
    fights: Array.from(app.querySelectorAll('[data-title-fight]')).map(row),
    view: r ? {
      rankHistory: r.rankHistory.map((h) => ({ term: h.term, termLabel: h.termLabel, pos: h.pos, title: h.title || null })),
      fights: r.fights.filter((f) => !!f.titleAtStake).map((f) => ({ term: f.term, termLabel: f.termLabel, label: f.label, result: f.result })),
    } : null,
    cfg: {
      startAge: C.career.startAge,
      highschoolTerms: C.career.highschoolTerms,
      termsPerYear: C.career.termsPerYear,
      unrankedLabel: C.career.ranking.unrankedLabel,
      stage0: C.career.ranking.stages[0],
      titles: Object.fromEntries(C.career.titles.map((x) => [x.key, x.label])),
    },
  };
});

// 期の番号 → 期の呼び方（docs/api.md 7節 E28 を e2e の側で書いたもの。エンジンの関数を使わない）：
// 期が config.career.highschoolTerms より小さければ「高{年}{季}」、それ以外は「{年齢}歳 {季}」（歳と季のあいだは半角の空白1つ）。
// 年は floor(期 / termsPerYear) + 1、年齢は startAge + floor(期 / termsPerYear)、季は 期 % termsPerYear が 0 なら「春」、ほかは「秋」
function termLabelOf(term, cfg) {
  const season = term % cfg.termsPerYear === 0 ? '春' : '秋';
  const year = Math.floor(term / cfg.termsPerYear);
  return term < cfg.highschoolTerms ? `高${year + 1}${season}` : `${cfg.startAge + year}歳 ${season}`;
}

// readTermRows の結果から、食い違いの一覧を作る（空なら合っている）。
// - 札・行の数が view と同じ、頭（最初の子）が期の呼び方の欄 [data-term-label]（1行に1つ）
// - 期の呼び方が、view の termLabel と同じで、e2e が期の番号から書いた値とも同じ
// - ランキングの推移の札の中身は「期の呼び方 [王座の表示名] N位」、圏外（pos 0）は config.career.ranking.unrankedLabel
// - 王座戦・防衛戦の行の2つ目の欄は試合の名前（view の label）
// - はみ出さない：欄の文字が切れていない（相手の名前の欄は…で省く作りなので切れてよい。幅は記録する）、行の中に欄が収まる、
//   行が1行（折れない）、行がカードの箱の幅に収まる、ページに横スクロールがない
// - 王座戦と防衛戦の行だけ（T-413・D-123 (1)。T-413 の検証の回で書き直した）：1段目に期・試合・結果が並んで折れていない。
//   2段に折れてよいのは幅360未満（RESULT_WIDE_PX）のときだけで、2段目に回るのは相手の名前（4列目）だけ（1段目より下）。
//   下の段に回った相手の名前は「…」で省かれていない（下の段の幅いっぱいを使うので、全部読める）。幅360以上ではどの行も1行のまま。
//   ランキングの推移の札は、これまでどおりどの幅でも1行
const RESULT_WIDE_PX = 360;
function termRule(x, where) {
  const bad = [];
  if (x.screen !== 'result' || !x.view) return [`${where}：結果カードではない（画面 ${x.screen}、view.result ${x.view ? 'あり' : 'なし'}）`];
  if (x.cfg.unrankedLabel !== '圏外' || x.cfg.unrankedLabel !== x.cfg.stage0) bad.push(`${where}：圏外の言い方 config.career.ranking.unrankedLabel が「${x.cfg.unrankedLabel}」（「圏外」で stages の先頭「${x.cfg.stage0}」と同じはず）`);
  if (x.pageH) bad.push(`${where}：横スクロールがある`);
  const check = (what, rows, list, body) => {
    if (rows.length !== list.length) bad.push(`${where}：${what}が ${rows.length}行（view は ${list.length}）`);
    rows.forEach((n, i) => {
      const v = list[i];
      if (!v) return;
      const at = `${where}：${what}の ${i + 1}行目（期 ${v.term}）`;
      const want = termLabelOf(v.term, x.cfg);
      const head = n.cells[0];
      if (!head || !head.term || n.termNodes !== 1) bad.push(`${at}：頭に期の呼び方の欄がない（欄 ${n.termNodes}個）`);
      else {
        if (v.termLabel !== want) bad.push(`${at}：view の termLabel が「${v.termLabel}」（期の番号からは「${want}」）`);
        if (head.text !== v.termLabel) bad.push(`${at}：期の呼び方が「${head.text}」（view は「${v.termLabel}」）`);
        if (head.text !== want) bad.push(`${at}：期の呼び方が「${head.text}」（期の番号からは「${want}」）`);
      }
      bad.push(...body(n, v).map((s) => `${at}：${s}`));
      const fight = what === '王座戦と防衛戦';
      // 王座戦と防衛戦の行で、相手の名前（4列目）が1段目より下の段に回っているか
      const head3 = n.cells.slice(0, 3);
      const firstBottom = head3.length ? Math.max(...head3.map((c) => c.bottom)) : 0;
      const stacked = fight && n.cells.length === 4 && n.cells[3].top >= firstBottom - 1;
      const cut = n.cells.filter((c, k) => c.clipped && !(fight && k === 3 && !stacked)).map((c) => `「${c.text}」`);
      if (cut.length) bad.push(`${at}：欄の文字が切れている ${cut.join('・')}`);
      if (!fight) {
        if (n.lines !== 1) bad.push(`${at}：行が ${n.lines}段に折れている`);
      } else {
        if (head3.length && Math.max(...head3.map((c) => c.top)) - Math.min(...head3.map((c) => c.top)) > 2) bad.push(`${at}：1段目の期・試合・結果が折れている（1段に並んでいない）`);
        if (n.lines > 2) bad.push(`${at}：行が ${n.lines}段に折れている（2段まで）`);
        else if (n.lines === 2) {
          if (!stacked) bad.push(`${at}：行が 2段に折れているが、2段目に回ったのが相手の名前だけではない`);
          else if (x.width >= RESULT_WIDE_PX) bad.push(`${at}：幅 ${x.width}px（${RESULT_WIDE_PX}以上）なのに行が 2段に折れている（相手の名前が下の段）`);
        }
      }
      if (n.overflow || !n.cellsInRow) bad.push(`${at}：行の中に欄が収まらない`);
      if (!n.inCard) bad.push(`${at}：行がカードの箱からはみ出す`);
    });
  };
  check('ランキングの推移', x.steps, x.view.rankHistory, (n, v) => {
    const out = [];
    const want = `${termLabelOf(v.term, x.cfg)} ${v.title ? `${x.cfg.titles[v.title]} ` : ''}${v.pos > 0 ? `${v.pos}位` : x.cfg.unrankedLabel}`;
    const got = n.cells.map((c) => c.text).join(' ');
    if (got !== want) out.push(`中身が「${got}」（「${want}」のはず）`);
    if (n.pos !== String(v.pos) || (n.title || null) !== v.title) out.push(`目印が pos ${n.pos}・王座 ${n.title}（view は ${v.pos}・${v.title}）`);
    return out;
  });
  check('王座戦と防衛戦', x.fights, x.view.fights, (n, v) => (n.cells.length !== 4 || n.cells[1].text !== v.label ? [`欄が ${n.cells.map((c) => `「${c.text}」`).join('')}（2つ目は試合の名前「${v.label}」のはず）`] : []));
  return bad;
}

// 期の呼び方の期待値の書き方そのものの確かめ（docs/api.md 7節 E28 の例：高校の最初と最後の期、プロテストの期は年齢の呼び方）
const TERM_SAMPLES = [[0, '高1春'], [1, '高1秋'], [5, '高3秋'], [6, '19歳 春'], [7, '19歳 秋'], [8, '20歳 春'], [21, '26歳 秋']];

// T-308 の完了条件3【動き】：結果カードのランキングの推移の全部の札と、王座戦・防衛戦の全部の行の頭に期の呼び方が出ていて、
// view.result の行の termLabel と同じ、e2e が期の番号から書いた値（E28）とも同じ、はみ出さない。圏外の言い方は config.career.ranking.unrankedLabel。
// 見本5つ（本物のエンジンで遊んだ状態）と、勇退・勧告の道で本物の操作で着いた結果カード。幅320の環境のほかでも、幅320×568 に変えて測り直す
// （主ボタンだけで遊び終えた結果カードは flow primary seed N が同じ termRule で見る）
const TERM_ROADS = [
  { name: 'titlechoice の「勇退する」', open: 'screen=titlechoice', presses: ['retire', 'retire', 'next'] },
  { name: 'advice の「引退する」', open: 'screen=advice', presses: ['retire', 'retire'] },
  { name: 'advice:champion の「引退する」', open: 'screen=advice&preset=champion', presses: ['retire', 'retire', 'next'] },
];
test('flow result term labels', async ({ app, browser }) => {
  const net = await guard(browser);
  const problems = [];
  const seen = { steps: 0, unranked: 0, titled: 0, fights: 0, defenses: 0, ages: new Set() };
  const minOpponent = [];
  const tally = (x, where) => {
    seen.steps += x.steps.length;
    seen.unranked += x.view ? x.view.rankHistory.filter((h) => h.pos === 0).length : 0;
    seen.titled += x.view ? x.view.rankHistory.filter((h) => h.title).length : 0;
    seen.fights += x.fights.length;
    for (const n of [...x.steps, ...x.fights]) seen.ages.add(n.cells[0] ? n.cells[0].text : null);
    const w = x.fights.map((n) => (n.cells[3] ? n.cells[3].width : null)).filter((v) => v !== null);
    if (w.length) minOpponent.push(`${where} ${Math.min(...w)}px`);
  };
  const cfg0 = (await (async () => {
    await app.open(`${PAGE}?screen=result`);
    await waitReady(browser);
    return (await readTermRows(browser)).cfg;
  })());
  expect.soft(TERM_SAMPLES.map(([term]) => [term, termLabelOf(term, cfg0)]), '期の呼び方の期待値の書き方（E28 の例）').toEqual(TERM_SAMPLES);
  const vp = await browser.evaluate(() => `${innerWidth}x${innerHeight}`);
  const sizes = vp.startsWith('320x') ? [null] : [null, { width: 320, height: 568 }];
  for (const size of sizes) {
    if (size) await browser.setViewport(size);
    for (const t of RESULT_PRESETS) {
      await app.open(`${PAGE}?screen=result${t.preset ? `&preset=${t.preset}` : ''}`);
      await waitReady(browser);
      const x = await readTermRows(browser);
      const where = `result${t.preset ? `:${t.preset}` : ''}（${x.viewport}）`;
      expect.soft(termRule(x, where), `${where}：期の呼び方`).toEqual([]);
      tally(x, where);
      problems.push(...(await look(browser)).problems);
    }
    for (const road of TERM_ROADS) {
      await app.open(`${PAGE}?${road.open}`);
      await waitReady(browser);
      for (let i = 0; i < road.presses.length; i += 1) await tap(browser, `#app [data-action="${road.presses[i]}"]`, `${road.name}（${i + 1}回目 ${road.presses[i]}）`);
      const x = await readTermRows(browser);
      const where = `${road.name}のあとの結果カード（${x.viewport}）`;
      expect.soft(termRule(x, where), `${where}：期の呼び方`).toEqual([]);
      tally(x, where);
      problems.push(...(await look(browser)).problems);
    }
  }
  // 確かめになっているか：圏外の札・王座のある札・王座戦の行が、どれも1つ以上あった
  expect.soft({ steps: seen.steps > 0, unranked: seen.unranked > 0, titled: seen.titled > 0, fights: seen.fights > 0 }, `確かめた札と行（推移 ${seen.steps}・圏外 ${seen.unranked}・王座 ${seen.titled}・王座の試合 ${seen.fights}。期の呼び方 ${[...seen.ages].join('、')}。相手の名前の欄の最小の幅 ${minOpponent.join('、')}）`).toEqual({
    steps: true, unranked: true, titled: true, fights: true,
  });
  expect.soft([...problems, ...net]).toEqual([]);
});

// ---- T-216 選手名鑑 book ----

// 名鑑の目印と、画面が持つ保存の記録（Dopa.ui.book.current().records）を読む。
// sumBad は、通算の記録の欄が Dopa.save.summary(records) の値（最高位の表示名は Dopa.save.bestTitleLabel）と食い違うものの一覧、
// cardBad は、カードの中身が保存の記録の値（最高位の表示名は Dopa.save.bestTitleLabel、終わり方は config.career.endings）と食い違うものの一覧。
// 書き方（N人・N回・N勝N敗N分 NKO・N連勝）は e2e の側で書く（画面の関数を使わない）
const readBook = (browser) => browser.evaluate(() => {
  const app = document.getElementById('app');
  const D = globalThis.Dopa;
  const t = (n) => (n ? n.textContent.replace(/\s+/g, ' ').trim() : null);
  const book = app.querySelector('.book');
  const st = D.ui.book && D.ui.book.current();
  const records = st && Array.isArray(st.records) ? st.records : null;
  const recordText = (r) => `${r.w}勝${r.l}敗${r.d}分 ${r.ko}KO`;
  const sumBad = [];
  const sum = {};
  for (const cell of app.querySelectorAll('[data-summary] [data-sum]')) sum[cell.getAttribute('data-sum')] = t(cell.querySelector('[data-sum-value]'));
  let want = null;
  if (records && records.length) {
    const s = D.save.summary(records);
    const honor = D.config.career.endings.find((e) => e.key === 'honorable');
    want = {
      titleHolders: `${s.titleHolders}人`,
      bestTitle: D.save.bestTitleLabel(s.bestTitle),
      defenses: `${s.defenses}回`,
      record: recordText(s.record),
      bestTotal: String(s.bestTotal),
      bestStreak: `${s.bestStreak}連勝`,
      honorable: `${s.honorable}人`,
    };
    if (JSON.stringify(Object.keys(sum)) !== JSON.stringify(Object.keys(want))) sumBad.push(`通算の記録の欄が ${Object.keys(sum).join(',')}（${Object.keys(want).join(',')} のはず）`);
    for (const k of Object.keys(want)) if (sum[k] !== want[k]) sumBad.push(`通算の記録の ${k} が「${sum[k]}」（Dopa.save.summary からは「${want[k]}」）`);
    const bestCell = app.querySelector('[data-sum="bestTitle"]');
    if (!bestCell || bestCell.getAttribute('data-best') !== s.bestTitle) sumBad.push(`通算の最高位の目印が ${bestCell && bestCell.getAttribute('data-best')}（summary.bestTitle は ${s.bestTitle}）`);
    if (!want.bestTitle) sumBad.push('Dopa.save.bestTitleLabel が空');
    const hn = app.querySelector('[data-sum="honorable"] [data-label]');
    if (!honor || !t(hn) || !t(hn).startsWith(honor.label)) sumBad.push(`勇退の数の項目名が「${t(hn)}」`);
  } else if (Object.keys(sum).length) {
    sumBad.push('保存0人なのに通算の記録がある');
  }
  const byId = {};
  for (const r of records || []) byId[r.id] = r;
  const cardBad = [];
  const cards = Array.from(app.querySelectorAll('[data-boxer]')).map((c, i) => {
    const id = c.getAttribute('data-boxer');
    const r = byId[id];
    const del = c.querySelector('[data-action="delete"]');
    const box = c.getBoundingClientRect();
    if (!r) cardBad.push(`${i + 1}枚目の id ${id} が保存の記録にない`);
    else {
      const who = `${i + 1}枚目（${r.name}）`;
      const ending = D.config.career.endings.find((e) => e.key === r.ending);
      const champion = D.config.career.titles.some((x) => x.key === r.bestTitle);
      const got = {
        name: t(c.querySelector('[data-name]')),
        rank: c.querySelector('[data-rank]') && c.querySelector('[data-rank]').getAttribute('data-rank'),
        rankText: t(c.querySelector('[data-rank]')),
        best: c.querySelector('[data-best]') && c.querySelector('[data-best]').getAttribute('data-best'),
        bestText: t(c.querySelector('[data-best]')),
        defenses: c.querySelector('[data-defenses]') && c.querySelector('[data-defenses]').getAttribute('data-defenses'),
        defensesText: t(c.querySelector('[data-defenses]')),
        record: t(c.querySelector('[data-record]')),
        ending: c.querySelector('[data-ending]') && c.querySelector('[data-ending]').getAttribute('data-ending'),
        endingText: t(c.querySelector('[data-ending]')),
        champion: c.hasAttribute('data-champion'),
        mark: !!c.querySelector('[data-champion-mark]'),
        del: del ? del.getAttribute('data-delete') : null,
        confirm: !!del && del.hasAttribute('data-confirm'),
        delPrimary: !!del && del.hasAttribute('data-primary'),
      };
      const exp = {
        name: r.name, rank: r.rank, rankText: r.rank, best: r.bestTitle, bestText: D.save.bestTitleLabel(r.bestTitle),
        defenses: String(r.defenses || 0), defensesText: `${r.defenses || 0}回`, record: recordText(r.record),
        ending: r.ending, endingText: ending ? ending.label : '(config にない)', champion, mark: champion,
        del: r.id, confirm: true, delPrimary: false,
      };
      for (const k of Object.keys(exp)) if (got[k] !== exp[k]) cardBad.push(`${who}の ${k} が「${got[k]}」（「${exp[k]}」のはず）`);
    }
    return {
      id,
      name: r ? r.name : null,
      height: Math.round(box.height * 10) / 10,
      armed: !!del && del.hasAttribute('data-armed'),
      armedCard: c.hasAttribute('data-armed-card'),
      armedText: !!c.querySelector('[data-armed-text]'),
    };
  });
  const html = document.documentElement;
  const list = app.querySelector('.bk-list');
  const prim = Array.from(app.querySelectorAll('[data-primary]'));
  return {
    screen: app.getAttribute('data-screen'),
    unknown: app.getAttribute('data-screen-unknown'),
    preset: html.getAttribute('data-preset'),
    boxers: book ? book.getAttribute('data-boxers') : null,
    sorted: book ? book.getAttribute('data-sorted') : null,
    count: app.querySelector('[data-count]') ? app.querySelector('[data-count]').getAttribute('data-count') : null,
    empty: !!app.querySelector('[data-empty]') && !!t(app.querySelector('[data-empty]')),
    full: !!app.querySelector('[data-full]'),
    sorts: Array.from(app.querySelectorAll('[data-action="sort"]')).map((b) => ({ key: b.getAttribute('data-sort'), text: t(b), pressed: b.getAttribute('aria-pressed'), active: b.hasAttribute('data-sort-active') })),
    primaries: prim.length,
    primary: prim.length === 1 ? `${prim[0].getAttribute('data-action')}:${t(prim[0])}` : null,
    armed: app.querySelectorAll('[data-armed]').length,
    armedCards: app.querySelectorAll('[data-armed-card]').length,
    armedTexts: app.querySelectorAll('[data-armed-text]').length,
    stArmed: st ? st.armed : null,
    listHeight: list ? list.scrollHeight : null,
    cards,
    ids: cards.map((c) => c.id),
    sum,
    want,
    sumBad,
    cardBad,
    records: records ? JSON.parse(JSON.stringify(records)) : null,
    game: !!D.ui.game.current(),
    html: app.outerHTML,
  };
});

// 並べ替えの順（e2e の側で、保存の記録の値と config の並びから書く。画面の比べ方 Dopa.ui.book.order は使わない）。
// どれも高い・多い・新しい順で、同じなら作成日（createdAt）の新しい順、それも同じなら保存の順。
// 評価は config.ranks の並び（上が高い）。最高位は「ランカーに届かず（none）＜国内ランカー（ranked）＜ config.career.titles の並び」
const expectedOrder = (browser, records, key) => browser.evaluate(({ records, key }) => {
  const C = globalThis.Dopa.config;
  const best = ['none', 'ranked', ...C.career.titles.map((x) => x.key)];
  const h = (k, r) => {
    if (k === 'rank') return C.ranks.length - C.ranks.findIndex((x) => x.rank === r.rank);
    if (k === 'best') return best.indexOf(r.bestTitle);
    if (k === 'defenses') return r.defenses || 0;
    return r.createdAt || 0;
  };
  return records.map((r, i) => ({ r, i }))
    .sort((a, b) => (h(key, b.r) - h(key, a.r)) || (h('created', b.r) - h('created', a.r)) || (a.i - b.i))
    .map((x) => x.r.id);
}, { records, key });

// localStorage の中身（?screen=book の見本の削除は画面の中だけ。?screen= のページは本物の保存に触らない。D-089。本物の保存の往復は storage.e2e.mjs）
const storageOf = (browser) => browser.evaluate(() => {
  try {
    const out = {};
    for (let i = 0; i < localStorage.length; i += 1) out[localStorage.key(i)] = localStorage.getItem(localStorage.key(i));
    return JSON.stringify(out);
  } catch (e) {
    return `読めない: ${e.message}`;
  }
});

// T-216 の完了条件1・5・6・見本の表（book・book:some・book:full・book:delete）：?screen= で開いた名鑑の中身。
// 画面が持つ記録は見本の作り方（Dopa.ui.presets.seniorRecords。本物のエンジンで作ったもの）のまま。通算の記録は Dopa.save.summary の値、
// 最高位（通算とカード）は Dopa.save.bestTitleLabel の値、カードは保存の記録の値どおり。既定の並びは評価で、その順に並ぶ。
// 上限の知らせは full だけ。book:delete は既定の並びの先頭（岩倉新。M5 の回13：T-505 で先輩の見本のシードが変わり、前の紅林武から替わった。
// M6 の回18：T-608 で先輩の見本のシードが探し直され、静間龍之介〔b206-35061〕から岩倉新〔b105-943466〕に替わった）の「削除」を1回押したところ。待っても自動では進まない
const BOOK_PRESETS = [
  { preset: null, n: 0 },
  { preset: 'some', n: 5 },
  { preset: 'full', n: 20 },
  { preset: 'delete', n: 5 },
];
test('flow book shown', async ({ app, browser }) => {
  const net = await guard(browser);
  const problems = [];
  for (const t of BOOK_PRESETS) {
    const where = `book${t.preset ? `:${t.preset}` : ''}`;
    await app.open(`${PAGE}?screen=book${t.preset ? `&preset=${t.preset}` : ''}`);
    await waitReady(browser);
    const b = await readBook(browser);
    const seed = await browser.evaluate((n) => JSON.stringify(globalThis.Dopa.ui.presets.seniorRecords(n)), t.n);
    const max = await browser.evaluate(() => globalThis.Dopa.config.storage.maxBoxers);
    expect.soft({
      screen: b.screen, unknown: b.unknown, preset: b.preset, boxers: b.boxers, cards: b.cards.length, sorted: b.sorted,
      empty: b.empty, full: b.full, count: b.count, primaries: b.primaries, primary: b.primary, game: b.game,
      sameRecords: JSON.stringify(b.records) === seed,
      sorts: b.sorts.map((s) => `${s.key}:${s.text}:${s.pressed}${s.active ? ':on' : ''}`).join(' '),
    }, `${where}：開いた画面`).toEqual({
      screen: 'book', unknown: null, preset: t.preset, boxers: String(t.n), cards: t.n, sorted: 'rank',
      empty: t.n === 0, full: t.n >= max, count: t.n ? String(t.n) : null, primaries: 1, primary: 'title:タイトルへ戻る', game: false,
      sameRecords: true,
      sorts: t.n ? 'rank:評価:true:on best:最高位:false defenses:防衛回数:false created:作成日:false' : '',
    });
    expect.soft(b.sumBad, `${where}：通算の記録（Dopa.save.summary・Dopa.save.bestTitleLabel の値）`).toEqual([]);
    expect.soft(b.cardBad, `${where}：カードの中身（保存の記録の値）`).toEqual([]);
    if (t.n) expect.soft(b.ids, `${where}：既定の並び（評価）`).toEqual(await expectedOrder(browser, b.records, 'rank'));
    if (t.preset === 'some' || t.preset === 'delete') {
      // 見本の表：王座経験者と王座なしが混ざる（dev-ui の報告：王座経験者3人、王座なし2人）
      const champions = await browser.evaluate(() => document.querySelectorAll('#app [data-boxer][data-champion]').length);
      expect.soft(champions, `${where}：王座経験者の印のカード`).toBe(3);
    }
    if (t.preset === 'full') {
      const longest = Math.max(...b.cards.map((c) => Array.from(c.name || '').length));
      expect.soft(longest, `${where}：いちばん長い名前の文字数`).toBe(await browser.evaluate(() => globalThis.Dopa.config.create.nameMaxLength));
    }
    const armedName = b.cards.filter((c) => c.armed).map((c) => `${c.name}/${c.id}`);
    expect.soft({ armed: b.armed, armedCards: b.armedCards, armedTexts: b.armedTexts, who: armedName, first: b.cards.length ? b.cards[0].armed : false, stArmed: b.stArmed }, `${where}：削除の構え`).toEqual(
      t.preset === 'delete'
        ? { armed: 1, armedCards: 1, armedTexts: 1, who: ['岩倉新/b105-943466'], first: true, stArmed: 'b105-943466' }
        : { armed: 0, armedCards: 0, armedTexts: 0, who: [], first: false, stArmed: null },
    );
    await expectStill(browser, readBook, 'book', where);
    problems.push(...(await look(browser)).problems);
  }
  expect.soft([...problems, ...net]).toEqual([]);
});

// T-216 の完了条件2【動き】：並べ替えのボタンを押すと一覧の順が変わる。押したキーの順（保存の記録の値どおり。expectedOrder）に並び、
// .book[data-sorted] がそのキー、押したボタンだけが aria-pressed="true"・data-sort-active。4つのキーで4通りの順（some も full も）。
// 並べ替えても人数・通算の記録・カードの中身は変わらない。既定（評価）のボタンは、ほかのキーにしてから押し直す
const SORT_KEYS = ['created', 'defenses', 'best', 'rank'];
test('flow book sort', async ({ app, browser }) => {
  const net = await guard(browser);
  const problems = [];
  for (const preset of ['some', 'full']) {
    await app.open(`${PAGE}?screen=book&preset=${preset}`);
    await waitReady(browser);
    const first = await readBook(browser);
    const orders = { rank: first.ids };
    let prev = first.ids;
    for (const key of SORT_KEYS) {
      const where = `book:${preset} の「${key}」`;
      await tap(browser, `#app [data-action="sort"][data-sort="${key}"]`, where);
      const b = await readBook(browser);
      const want = await expectedOrder(browser, first.records, key);
      expect.soft(b.ids, `${where}を押したあとの順（保存の記録の値どおり）`).toEqual(want);
      expect.soft(b.ids.join(',') !== prev.join(','), `${where}を押しても順が変わらない`).toBe(true);
      expect.soft({
        sorted: b.sorted,
        pressed: b.sorts.filter((s) => s.pressed === 'true').map((s) => s.key),
        active: b.sorts.filter((s) => s.active).map((s) => s.key),
        boxers: b.boxers, sum: b.sum, sumBad: b.sumBad, cardBad: b.cardBad, armed: b.armed,
      }, `${where}を押したあと`).toEqual({
        sorted: key, pressed: [key], active: [key], boxers: first.boxers, sum: first.sum, sumBad: [], cardBad: [], armed: 0,
      });
      orders[key] = b.ids;
      prev = b.ids;
    }
    expect.soft(new Set(Object.values(orders).map((o) => o.join(','))).size, `book:${preset}：4つのキーで違う順の数`).toBe(4);
    expect.soft(orders.rank, `book:${preset}：評価に戻すと開いたときの順`).toEqual(first.ids);
    problems.push(...(await look(browser)).problems);
  }
  expect.soft([...problems, ...net]).toEqual([]);
});

// T-216 の完了条件3【動き】・K7：「削除」はカードごとの2回押し。
// - book:some で2枚目の「削除」を1回押す：構え（data-armed）は1つで2枚目のボタン、カードに data-armed-card、文字の印 data-armed-text が1つ。
//   カードは5枚のまま、どのカードの高さも一覧の高さも変わらない
// - 1枚目の「削除」を押すと構えが1枚目へ移る（2枚目の構えは外れる。まだ消えない）
// - 構えた1枚目の「削除」をもう一度押すと、その選手が一覧から消える：.book[data-boxers="4"]・人数4、その id がない、残りの順は
//   評価の順のまま、通算の記録が残った4人の Dopa.save.summary の値に変わる（通算戦績の値も変わる）。構えは残らない
// - 構えてから並べ替えを押すと、構えが外れる（人数はそのまま）
// - book:delete（岩倉新を構えた見本）で構えたボタンを押すと、岩倉新が消える
// - 構えたボタンをページの中で続けて2回 click しても、消えるのは1人だけ
// - どの操作のあとも localStorage は変わらない（見本は stored を持たないので画面の中だけで消す。?screen= のページは本物の保存に触らない。D-089）
test('flow book delete', async ({ app, browser }) => {
  const net = await guard(browser);
  const problems = [];
  await app.open(`${PAGE}?screen=book&preset=some`);
  await waitReady(browser);
  const store0 = await storageOf(browser);
  const a = await readBook(browser);
  const second = a.ids[1];
  const firstId = a.ids[0];
  await tap(browser, `#app [data-boxer="${second}"] [data-action="delete"]`, '2枚目の「削除」（1回目）');
  const b = await readBook(browser);
  expect.soft({
    who: b.cards.filter((c) => c.armed).map((c) => c.id), cards: b.cards.filter((c) => c.armedCard).map((c) => c.id), texts: b.armedTexts,
    boxers: b.boxers, ids: b.ids, heights: b.cards.map((c) => c.height), listHeight: b.listHeight, sum: b.sum, stArmed: b.stArmed,
  }, '2枚目の「削除」を1回押したあと（構えるだけ）').toEqual({
    who: [second], cards: [second], texts: 1, boxers: '5', ids: a.ids, heights: a.cards.map((c) => c.height), listHeight: a.listHeight, sum: a.sum, stArmed: second,
  });
  await tap(browser, `#app [data-boxer="${firstId}"] [data-action="delete"]`, '1枚目の「削除」（構えが移る）');
  const c = await readBook(browser);
  expect.soft({
    who: c.cards.filter((x) => x.armed).map((x) => x.id), cards: c.cards.filter((x) => x.armedCard).map((x) => x.id), texts: c.armedTexts,
    boxers: c.boxers, ids: c.ids, heights: c.cards.map((x) => x.height),
  }, '1枚目の「削除」を押したあと（構えが移る）').toEqual({
    who: [firstId], cards: [firstId], texts: 1, boxers: '5', ids: a.ids, heights: a.cards.map((x) => x.height),
  });
  await tap(browser, `#app [data-boxer="${firstId}"] [data-action="delete"]`, '構えた1枚目の「削除」（2回目）');
  const d = await readBook(browser);
  const left = a.records.filter((r) => r.id !== firstId);
  expect.soft({
    boxers: d.boxers, count: d.count, ids: d.ids, gone: d.ids.includes(firstId), armed: d.armed, armedCards: d.armedCards, stArmed: d.stArmed,
    records: d.records.map((r) => r.id), sorted: d.sorted, recordChanged: d.sum.record !== a.sum.record,
  }, '構えた「削除」をもう一度押したあと（消える）').toEqual({
    boxers: '4', count: '4', ids: await expectedOrder(browser, left, 'rank'), gone: false, armed: 0, armedCards: 0, stArmed: null,
    records: left.map((r) => r.id), sorted: 'rank', recordChanged: true,
  });
  expect.soft(d.sumBad, '消したあとの通算の記録（残った4人の Dopa.save.summary）').toEqual([]);
  expect.soft(d.cardBad, '消したあとのカードの中身').toEqual([]);
  // 構えてから並べ替え → 構えが外れる
  await tap(browser, `#app [data-boxer="${d.ids[0]}"] [data-action="delete"]`, '残った先頭の「削除」（1回目）');
  expect.soft((await readBook(browser)).armed, '構えた数').toBe(1);
  await tap(browser, '#app [data-action="sort"][data-sort="defenses"]', '構えたあとの並べ替え「防衛回数」');
  const e = await readBook(browser);
  expect.soft({ armed: e.armed, armedCards: e.armedCards, armedTexts: e.armedTexts, stArmed: e.stArmed, boxers: e.boxers, sorted: e.sorted }, '構えてから並べ替えを押したあと（構えが外れる）').toEqual({
    armed: 0, armedCards: 0, armedTexts: 0, stArmed: null, boxers: '4', sorted: 'defenses',
  });
  expect.soft(await storageOf(browser), 'book:some で消したあとの localStorage（変わらない）').toBe(store0);
  problems.push(...(await look(browser)).problems);

  // book:delete：構えたボタン（岩倉新）を押すと消える
  await app.open(`${PAGE}?screen=book&preset=delete`);
  await waitReady(browser);
  const store1 = await storageOf(browser);
  const f = await readBook(browser);
  const armedId = f.cards.filter((x) => x.armed).map((x) => x.id)[0];
  expect.soft(armedId, 'book:delete の構えたカード').toBe('b105-943466');
  await tap(browser, '#app [data-action="delete"][data-armed]', 'book:delete の構えた「削除」');
  const g = await readBook(browser);
  expect.soft({ boxers: g.boxers, gone: !g.ids.includes('b105-943466'), names: g.cards.some((x) => x.name === '岩倉新'), armed: g.armed, sumBad: g.sumBad, cardBad: g.cardBad }, 'book:delete で構えた「削除」を押したあと').toEqual({
    boxers: '4', gone: true, names: false, armed: 0, sumBad: [], cardBad: [],
  });
  expect.soft(await storageOf(browser), 'book:delete で消したあとの localStorage（変わらない）').toBe(store1);
  problems.push(...(await look(browser)).problems);

  // 二重押し：構えたボタンを続けて2回 click しても、消えるのは1人
  await app.open(`${PAGE}?screen=book&preset=delete`);
  await waitReady(browser);
  const twice = await browser.evaluate(() => {
    const btn = document.querySelector('#app [data-action="delete"][data-armed]');
    if (!btn) return { found: false };
    btn.click();
    btn.click();
    return { found: true };
  });
  await pause(300);
  const h = await readBook(browser);
  expect.soft({ ...twice, boxers: h.boxers, gone: !h.ids.includes('b105-943466'), sumBad: h.sumBad }, 'book:delete の構えた「削除」を続けて2回 click したあと（消えるのは1人）').toEqual({
    found: true, boxers: '4', gone: true, sumBad: [],
  });
  problems.push(...(await look(browser)).problems);
  expect.soft([...problems, ...net]).toEqual([]);
});

// T-216 の完了条件4・5【動き】：タイトルの「選手名鑑」→ book（どの開き方も保存が空なので0人：選手がまだいないことの1行、人数0。T-302 から本物の起動〔?screen= なし〕は本物の保存を読むが、テストごとに保存は空。保存のある名鑑は storage.e2e.mjs）。
// 名鑑の主ボタン「タイトルへ戻る」→ title。行き来を2回繰り返せる。開き方ごとに：
// - ?screen=title、?screen= なし（本物の起動）、?screen=title&preset=returning（見本の目印 <html data-preset> は名鑑へ移ると外れる）、
//   知らない ?screen=zzz（title に立った data-screen-unknown は名鑑へ移ると外れる）
// - book:some の「タイトルへ戻る」→ title（見本の目印は外れる）
// 名鑑に移ってもエンジンのゲームは作らない（Dopa.ui.game.current() が null）。URL は変わらない
const BOOK_ENTRIES = [
  { open: 'screen=title', preset: null },
  { open: '', preset: null },
  { open: 'screen=title&preset=returning', preset: 'returning' },
  { open: 'screen=zzz', preset: null, unknown: 'zzz' },
];
test('flow book title', async ({ app, browser }) => {
  const net = await guard(browser);
  const problems = [];
  const marksOf = () => browser.evaluate(() => ({
    screen: document.getElementById('app').getAttribute('data-screen'),
    unknown: document.getElementById('app').getAttribute('data-screen-unknown'),
    preset: document.documentElement.getAttribute('data-preset'),
    search: location.search,
  }));
  for (const e of BOOK_ENTRIES) {
    const where = `?${e.open || '（なし）'}`;
    await app.open(`${PAGE}${e.open ? `?${e.open}` : ''}`);
    await waitReady(browser);
    const m0 = await marksOf();
    expect.soft({ screen: m0.screen, unknown: m0.unknown }, `${where}：開いた直後`).toEqual({ screen: 'title', unknown: e.unknown || null });
    if (e.preset === 'returning') expect.soft(m0.preset, `${where}：開いた直後の見本の目印`).toBe('returning');
    for (let round = 1; round <= 2; round += 1) {
      await tap(browser, '#app [data-action="book"]', `${where}：title の「選手名鑑」（${round}回目）`);
      const b = await readBook(browser);
      const m = await marksOf();
      expect.soft({
        screen: b.screen, unknown: b.unknown, preset: b.preset, boxers: b.boxers, empty: b.empty, cards: b.cards.length, sum: Object.keys(b.sum).length,
        sorts: b.sorts.length, primaries: b.primaries, primary: b.primary, game: b.game, search: m.search,
      }, `${where}：「選手名鑑」を押したあと（${round}回目）`).toEqual({
        screen: 'book', unknown: null, preset: null, boxers: '0', empty: true, cards: 0, sum: 0,
        sorts: 0, primaries: 1, primary: 'title:タイトルへ戻る', game: false, search: m0.search,
      });
      if (round === 1) await expectStill(browser, readBook, 'book', `${where}：名鑑`);
      await tap(browser, '#app [data-primary][data-action="title"]', `${where}：名鑑の「タイトルへ戻る」（${round}回目）`);
      const t = await marksOf();
      expect.soft({ screen: t.screen, unknown: t.unknown, preset: t.preset, search: t.search }, `${where}：「タイトルへ戻る」のあと（${round}回目）`).toEqual({
        screen: 'title', unknown: null, preset: null, search: m0.search,
      });
    }
    problems.push(...(await look(browser)).problems);
  }
  // 見本 book:some の「タイトルへ戻る」→ title
  await app.open(`${PAGE}?screen=book&preset=some`);
  await waitReady(browser);
  await tap(browser, '#app [data-primary][data-action="title"]', 'book:some の「タイトルへ戻る」');
  const s = await marksOf();
  expect.soft({ screen: s.screen, unknown: s.unknown, preset: s.preset }, 'book:some の「タイトルへ戻る」のあと').toEqual({ screen: 'title', unknown: null, preset: null });
  problems.push(...(await look(browser)).problems);

  // 二重押し：title の「選手名鑑」を続けて2回 click しても game.openOutside は1回、名鑑の「タイトルへ戻る」を続けて2回 click しても game.toTitle は1回
  const DOUBLE = [
    { open: 'screen=title', selector: '#app [data-action="book"]', fn: 'openOutside', to: 'book' },
    { open: 'screen=book', selector: '#app [data-primary][data-action="title"]', fn: 'toTitle', to: 'title' },
    { open: 'screen=book&preset=some', selector: '#app [data-primary][data-action="title"]', fn: 'toTitle', to: 'title' },
  ];
  for (const d of DOUBLE) {
    await app.open(`${PAGE}?${d.open}`);
    await waitReady(browser);
    const c = await clickCount(browser, d.selector, d.fn, 2);
    await pause(300);
    const m = await marksOf();
    expect.soft({ ...c, screen: m.screen }, `${d.open}：${d.selector} を続けて2回押す（game.${d.fn} は1回だけ）`).toEqual({ found: true, calls: 1, screen: d.to });
    problems.push(...(await look(browser)).problems);
  }
  expect.soft([...problems, ...net]).toEqual([]);
});

// T-216 の完了条件4・見本の表・K6・K7・K8（book:full と book:some）：ページは縦にも横にも動かず、カードの一覧（.bk-list.scroll）だけが中で縦に動く。
// 主ボタン「タイトルへ戻る」は一覧の外の下に見えていて、主ボタンより下に見えるものがない。通算の記録も見えている。
// 一覧をいちばん下まで動かしても、主ボタンと通算の記録の位置は変わらず、いちばん下のカードの下端と「削除」が一覧の中に見える。
// いちばん下のカードの「削除」も押せて構えられる（動かしたあとでも2回押しの1回目が効く）。
// どのカードの名前（8文字を含む）も1行で、切れず、カードの中に収まる（対照つき）。証拠の画像（基準画像ではない）を attempt の screenshots/ に撮る
test('flow book layout', async ({ app, browser }) => {
  const net = await guard(browser);
  const problems = [];
  const measure = () => browser.evaluate(() => {
    const app = document.getElementById('app');
    const list = app.querySelector('.bk-list');
    const primary = app.querySelector('[data-primary]');
    const sum = app.querySelector('[data-summary]');
    const cards = Array.from(app.querySelectorAll('[data-boxer]'));
    const box = (n) => {
      const r = n.getBoundingClientRect();
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right) };
    };
    const inView = (n) => {
      const r = n.getBoundingClientRect();
      return r.top >= -0.5 && r.left >= -0.5 && r.bottom <= innerHeight + 0.5 && r.right <= innerWidth + 0.5;
    };
    const l = list.getBoundingClientRect();
    const last = cards[cards.length - 1].getBoundingClientRect();
    const lastDel = cards[cards.length - 1].querySelector('[data-action="delete"]').getBoundingClientRect();
    const pb = primary.getBoundingClientRect();
    const below = Array.from(app.querySelectorAll('*')).filter((n) => {
      if (n === primary || primary.contains(n) || n.contains(primary) || list.contains(n)) return false;
      const r = n.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && r.top >= pb.bottom - 0.5;
    }).length;
    return {
      viewport: `${innerWidth}x${innerHeight}`,
      isScroll: list.classList.contains('scroll'),
      overflowY: getComputedStyle(list).overflowY,
      listScrolls: list.scrollHeight > list.clientHeight + 1,
      scrollTop: list.scrollTop,
      pageV: document.documentElement.scrollHeight > innerHeight || window.scrollY !== 0,
      pageH: document.documentElement.scrollWidth > innerWidth,
      primary: box(primary),
      sum: box(sum),
      primaryInView: inView(primary),
      sumInView: inView(sum),
      listAbovePrimary: l.bottom <= pb.top + 0.5,
      primaryInList: list.contains(primary),
      lastInList: last.top >= l.top - 0.5 && last.bottom <= l.bottom + 0.5,
      // いちばん下まで動かしたか（scrollTop が端）、いちばん下のカードの下端と「削除」が一覧の枠の中に見えているか
      atEnd: list.scrollTop >= list.scrollHeight - list.clientHeight - 1,
      lastEndInList: last.bottom <= l.bottom + 0.5 && last.bottom > l.top,
      lastDelInList: lastDel.top >= l.top - 0.5 && lastDel.bottom <= l.bottom + 0.5,
      // 情報：一覧の見える高さと、いちばん高いカードの高さ（幅320・高さ568 の20人では、一覧の見える高さがカード1枚より低い）
      listClient: list.clientHeight,
      tallestCard: Math.round(Math.max(...cards.map((c) => c.getBoundingClientRect().height))),
      below,
    };
  });
  for (const preset of ['full', 'some']) {
    await app.open(`${PAGE}?screen=book&preset=${preset}`);
    await waitReady(browser);
    const m0 = await measure();
    const where = `book:${preset}（${m0.viewport}）`;
    expect.soft({
      isScroll: m0.isScroll, scrollable: m0.overflowY === 'auto' || m0.overflowY === 'scroll', scrollTop: m0.scrollTop,
      pageV: m0.pageV, pageH: m0.pageH, primaryInView: m0.primaryInView, sumInView: m0.sumInView, listAbovePrimary: m0.listAbovePrimary,
      primaryInList: m0.primaryInList, below: m0.below,
    }, `${where}：一覧が中で縦に動く形で、ページは動かず、通算の記録と主ボタンが見えている`).toEqual({
      isScroll: true, scrollable: true, scrollTop: 0, pageV: false, pageH: false, primaryInView: true, sumInView: true, listAbovePrimary: true,
      primaryInList: false, below: 0,
    });
    if (preset === 'full') expect.soft({ listScrolls: m0.listScrolls, lastInList: m0.lastInList }, `${where}：20人は一覧に収まらず、中で動く`).toEqual({ listScrolls: true, lastInList: false });
    if (m0.listScrolls) {
      const at = await browser.evaluate(() => {
        const r = document.querySelector('#app .bk-list').getBoundingClientRect();
        return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + Math.min(r.height / 2, 60)) };
      });
      await browser.mouse.move(at.x, at.y);
      for (let i = 0; i < 60; i += 1) await browser.mouse.wheel(0, 400);
      await pause(300);
      const m1 = await measure();
      expect.soft(m1.scrollTop > 0, `${where}：ホイールで一覧が動かない`).toBe(true);
      // いちばん下のカードは、下端と「削除」が一覧の中に見える（カード全体が一度に見えるかは、一覧の見える高さとカードの高さで決まる。
      // 幅320・高さ568 の book:full では一覧の見える高さがいちばん高いカードより低いので、全体は求めない。数は報告に書く）
      expect.soft({ atEnd: m1.atEnd, lastEndInList: m1.lastEndInList, lastDelInList: m1.lastDelInList, pageV: m1.pageV, primary: m1.primary, sum: m1.sum, primaryInView: m1.primaryInView }, `${where}：いちばん下まで動かしたあと（一覧の見える高さ ${m1.listClient}px、いちばん高いカード ${m1.tallestCard}px）`).toEqual({
        atEnd: true, lastEndInList: true, lastDelInList: true, pageV: false, primary: m0.primary, sum: m0.sum, primaryInView: true,
      });
      await app.screenshot(`book-${preset}-bottom-${m1.viewport}`);
      const lastId = await browser.evaluate(() => { const c = document.querySelectorAll('#app [data-boxer]'); return c[c.length - 1].getAttribute('data-boxer'); });
      await tap(browser, `#app [data-boxer="${lastId}"] [data-action="delete"]`, `${where}：いちばん下のカードの「削除」`);
      const b = await readBook(browser);
      expect.soft({ who: b.cards.filter((c) => c.armed).map((c) => c.id), boxers: b.boxers }, `${where}：いちばん下のカードの「削除」を1回押したあと`).toEqual({ who: [lastId], boxers: preset === 'full' ? '20' : '5' });
      const m2 = await measure();
      expect.soft({ atEnd: m2.atEnd, lastDelInList: m2.lastDelInList, primary: m2.primary }, `${where}：構えたあと（一覧の位置と主ボタンはそのまま）`).toEqual({ atEnd: true, lastDelInList: true, primary: m0.primary });
      await app.screenshot(`book-${preset}-armed-last-${m2.viewport}`);
    }
    // 名前の収まり
    const names = await browser.evaluate(() => {
      const out = [];
      for (const card of document.querySelectorAll('#app [data-boxer]')) {
        const name = card.querySelector('[data-name]');
        const n = name.getBoundingClientRect();
        const b = card.getBoundingClientRect();
        const cs = getComputedStyle(card);
        const lh = parseFloat(getComputedStyle(name).lineHeight);
        out.push({
          text: name.textContent,
          lines: Math.round(n.height / lh),
          clipped: name.scrollWidth > name.clientWidth + 0.5,
          inside: n.left >= b.left + parseFloat(cs.borderLeftWidth) - 0.5 && n.right <= b.right - parseFloat(cs.borderRightWidth) + 0.5,
        });
      }
      // 対照：いちばん長い名前を3倍にすると、この測り方で「収まらない」と出ること。測ったあと元に戻す
      const longest = Array.from(document.querySelectorAll('#app [data-boxer] [data-name]')).sort((a, b) => Array.from(b.textContent).length - Array.from(a.textContent).length)[0];
      const t = longest.textContent;
      longest.textContent = t + t + t;
      const card = longest.closest('[data-boxer]');
      const r = longest.getBoundingClientRect();
      const lh = parseFloat(getComputedStyle(longest).lineHeight);
      const control = longest.scrollWidth > longest.clientWidth + 0.5 || Math.round(r.height / lh) > 1 || r.right > card.getBoundingClientRect().right + 0.5;
      longest.textContent = t;
      return { out, control, max: globalThis.Dopa.config.create.nameMaxLength };
    });
    expect.soft(names.control, `${where}：対照：3倍の長さの名前が「収まらない」と出ない（測り方が効いていない）`).toBe(true);
    if (preset === 'full') expect.soft(names.out.some((n) => chars(n.text) === names.max), `${where}：${names.max} 文字の名前の選手がいない`).toBe(true);
    expect.soft(names.out.filter((n) => n.lines !== 1 || n.clipped || !n.inside), `${where}：名前が1行で枠に収まらないカード`).toEqual([]);
    problems.push(...(await look(browser)).problems);
  }
  expect.soft([...problems, ...net]).toEqual([]);
});

// ---- T-217 遊び方 howto と、「準備中」の受け皿を消したこと ----

// 遊び方の節と見出しの文。怪我の節の見出しは D-078 (2) で認めた「怪我とドクターストップ」。
// T-217 では企画書17節「画面一覧」の遊び方の7つの順。M6 の T-612（完了条件5。D-142・D-144）で、モードの違い・素質の天井と伸びしろ・
// 必殺技・試合の4つの節が足され、11 になった（並びは T-612 の実装の順。企画書17節の表は7つのまま）
const HOWTO_SECTIONS = [
  ['modes', 'モードの違い'],
  ['roles', '役の表'],
  ['ceiling', '素質の天井と伸びしろ'],
  ['rates', '倍率の説明'],
  ['perks', '特殊能力の一覧'],
  ['skills', '必殺技'],
  ['fight', '試合'],
  ['weight', '階級の選び方'],
  ['gyms', 'ジムの違い'],
  ['injury', '怪我とドクターストップ'],
  ['save', '保存の注意'],
];
// 企画書14節の文（T-217 の完了条件1。M6 で「接待は王座を獲りやすく、ドクターストップで終わらない。代わりに、育つ選手は小粒になる」に変わり、
// モードの違いの節の、接待の1行の説明〔config.modes の note〕として出る）
const HOWTO_KEY_SENTENCE = '接待は王座を獲りやすく、ドクターストップで終わらない。代わりに、育つ選手は小粒になる';
// 画面に出してはいけない言葉：内部の点数（K9・D-068）と、傷病の言い方（CLAUDE.md「具体的な傷病名を画面に出さない」・D-053・D-066）。
// 傷病の言い方は、決まった語 INJURY_WORDS（config に頼らない。M5 の回13）と、まだあれば config.injury.labels の値（T-509 で消える）と、
// ここに e2e の側で書く言葉
const HOWTO_NG_WORDS = ['試合力', '評価', 'ライン', '骨折', '打撲', 'カット', '肋骨', '頭部', '眼窩', '網膜', '脳', '靭帯', '脱臼', '捻挫', '裂傷'];

// 遊び方の目印と、表の値（config から e2e の側で書いた期待値との食い違い）を読む。Dopa.ui.howto.model は使わない。
// 書き方（確率は0.1%の単位で「20.2%」、伸びは「+2〜3」か「+1」、倍率は「×0.5」）は e2e の側で書く
const readHowto = (browser) => browser.evaluate(({ sections, sentence, ng, fixed }) => {
  const app = document.getElementById('app');
  const C = globalThis.Dopa.config;
  const t = (n) => (n ? n.textContent.replace(/\s+/g, ' ').trim() : '');
  const pct = (r) => `${Math.round(r * 1000) / 10}%`;
  const growth = (g) => (g[0] === g[1] ? `+${g[0]}` : `+${g[0]}〜${g[1]}`);
  const rows = (key) => Array.from(app.querySelectorAll(`[data-table="${key}"] [data-row]`)).map((r) => ({ key: r.getAttribute('data-row'), cells: Array.from(r.querySelectorAll('[data-cell]')).map(t) }));
  const bad = [];
  // 7つの節と見出し
  const secs = Array.from(app.querySelectorAll('.hw-list [data-section]'));
  const heads = secs.map((s) => [s.getAttribute('data-section'), t(s.querySelector('[data-heading-text]'))]);
  // 役の表：役の名前・伸び・確率（通常）が config.reel.tiers のまま。見出しの列は「役・伸び・確率（通常のモード名）」
  const head = Array.from(app.querySelectorAll('[data-table="roles"] [role="columnheader"]')).map(t);
  const wantHead = ['役', '伸び', `確率（${C.modes[0].label}）`];
  if (head.join('|') !== wantHead.join('|')) bad.push(`役の表の見出しが「${head.join('・')}」（${wantHead.join('・')} のはず）`);
  const roles = rows('roles');
  const wantRoles = C.reel.tiers.map((x) => ({ key: x.key, cells: [x.label, growth(x.growth), pct(x.prob)] }));
  if (JSON.stringify(roles) !== JSON.stringify(wantRoles)) bad.push(`役の表が ${JSON.stringify(roles)}（config からは ${JSON.stringify(wantRoles)}）`);
  // 倍率の説明：行の名前と並びが config.growthParts → config.growthExtras。添える行の中身は effect から始まる。モードの行に各モードの伸びの倍率
  const rates = rows('rates');
  const wantRates = [...C.growthParts, ...C.growthExtras].map((x) => `${x.key}:${x.label}`);
  if (rates.map((r) => `${r.key}:${r.cells[0]}`).join('|') !== wantRates.join('|')) bad.push(`倍率の行が ${rates.map((r) => `${r.key}:${r.cells[0]}`).join('|')}（config からは ${wantRates.join('|')}）`);
  for (const r of rates) if (!r.cells[1]) bad.push(`倍率の行「${r.cells[0]}」の中身が空`);
  for (const x of C.growthExtras) {
    const r = rates.find((y) => y.key === x.key);
    if (!r || !r.cells[1].startsWith(x.effect)) bad.push(`倍率の行「${x.label}」が「${r && r.cells[1]}」（「${x.effect}」で始まるはず）`);
  }
  const modeRow = rates.find((r) => r.key === 'mode');
  for (const m of C.modes) if (!modeRow || !modeRow.cells[1].includes(`${m.label}×${m.growthRate}`)) bad.push(`モードの行に「${m.label}×${m.growthRate}」がない`);
  // M6 の T-612：企画書14節の文はモードの違いの節（接待の行）。モードごとの説明が「モード名は＋config.modes の note」のまま。
  // 能力の上限（モードの abilityCap）は M6 でなくなった（鍵がなく、倍率の説明にも上限の数を出さない）
  const keyText = t(app.querySelector('[data-section="modes"] [data-text="key"]'));
  if (!keyText.startsWith(sentence)) bad.push(`企画書14節の文が「${keyText}」`);
  const modeTexts = Array.from(app.querySelectorAll('[data-section="modes"] .hw-text')).map(t);
  for (const m of C.modes) if (!modeTexts.includes(`${m.label}は${m.note}`)) bad.push(`モードの説明「${m.label}は${m.note}」がない（${modeTexts.join('／')}）`);
  const modeHead = Array.from(app.querySelectorAll('[data-table="modes"] [role="columnheader"]')).map(t);
  if (modeHead.join('|') !== ['違い', ...C.modes.map((m) => m.label)].join('|')) bad.push(`モードの違いの表の見出しが「${modeHead.join('・')}」`);
  for (const m of C.modes) if ('abilityCap' in m) bad.push(`モード ${m.key} に能力の上限 abilityCap が残っている`);
  // 特殊能力の一覧：種類ごとの見出しが config.perks.kindLabels、名前と説明が config.perks の talents・rare・minus の並びのまま
  const perkCount = {};
  for (const [kind, list] of [['talent', C.perks.talents], ['rare', C.perks.rare], ['minus', C.perks.minus]]) {
    const g = app.querySelector(`[data-perk-group="${kind}"]`);
    if (!g) {
      bad.push(`特殊能力の組 ${kind} がない`);
      continue;
    }
    if (!t(g.querySelector('[data-label]')).startsWith(C.perks.kindLabels[kind])) bad.push(`特殊能力の組の見出しが「${t(g.querySelector('[data-label]'))}」`);
    const got = Array.from(g.querySelectorAll('[data-perk]')).map((p) => `${p.getAttribute('data-perk')}:${t(p.querySelector('[data-perk-name]'))}:${t(p.querySelector('[data-perk-note]'))}`);
    const want = list.map((p) => `${p.key}:${p.label}:${p.note || ''}`);
    if (got.join('|') !== want.join('|')) bad.push(`特殊能力（${kind}）が ${got.join('|')}（config からは ${want.join('|')}）`);
    for (const p of list) if (!p.note) bad.push(`特殊能力「${p.label}」に config の説明がない`);
    perkCount[kind] = got.length;
  }
  if (!t(app.querySelector('[data-section="perks"] .hw-text')).includes(`${C.perks.max}つまで`)) bad.push(`持てる数（${C.perks.max}）がない`);
  // 階級の選び方：階級の並び・名前・上限の体重、3つの違い（config.weightClassTraits の列）の値が config.weightClasses のまま
  const weights = Array.from(app.querySelectorAll('[data-weight]'));
  const gotW = weights.map((w) => `${w.getAttribute('data-weight')}:${t(w.querySelector('.wc-label'))}:${t(w.querySelector('[data-kg]'))}:${C.weightClassTraits.map((m) => { const e = w.querySelector(`[data-meter="${m.key}"]`); return e ? e.getAttribute('data-value') : '-'; }).join(',')}`);
  const wantW = C.weightClasses.map((w) => `${w.key}:${w.label}:${w.limitKg}kg:${C.weightClassTraits.map((m) => String(w[m.key])).join(',')}`);
  if (gotW.join('|') !== wantW.join('|')) bad.push(`階級の行が ${gotW.join('|')}（config からは ${wantW.join('|')}）`);
  // ジムの違い：ジムの並び・名前・★4項目（★のない練習は trainingNote）・ひとことが config.gyms のまま
  const gyms = Array.from(app.querySelectorAll('[data-gym]'));
  const gotG = gyms.map((g) => `${g.getAttribute('data-gym')}:${t(g.querySelector('.hw-gym-name'))}:${C.gymStars.map((s) => {
    const cell = g.querySelector(`[data-star="${s.key}"]`);
    if (!cell) return '-';
    const n = cell.querySelector('[data-star-count]');
    return n ? n.getAttribute('data-star-count') : t(cell.querySelector('[data-star-word]'));
  }).join(',')}:${t(g.querySelector('[data-gym-note]'))}`);
  const wantG = C.gyms.map((g) => `${g.key}:${g.label}:${C.gymStars.map((s) => (g.stars[s.key] === null ? g.trainingNote : String(g.stars[s.key]))).join(',')}:${g.note || ''}`);
  if (gotG.join('|') !== wantG.join('|')) bad.push(`ジムの行が ${gotG.join('|')}（config からは ${wantG.join('|')}）`);
  // 怪我：重さの行の並び・言い方・内訳の確率が config.injury.severity のまま、効き方の文がある。基本の確率（試合・練習）
  const sev = rows('injury');
  const gotS = sev.map((r) => `${r.key}:${r.cells[0]}:${r.cells[1]}:${r.cells[2] ? 'あり' : '空'}`);
  const wantS = C.injury.severity.map((s) => `${s.key}:${s.label}:${pct(s.rate)}:あり`);
  if (gotS.join('|') !== wantS.join('|')) bad.push(`怪我の重さの行が ${gotS.join('|')}（config からは ${wantS.join('|')}）`);
  const lead = t(app.querySelector('[data-section="injury"] .hw-text'));
  for (const k of ['fight', 'training']) if (!lead.includes(pct(C.injury.base[k]))) bad.push(`怪我の基本の確率（${k}：${pct(C.injury.base[k])}）がない：「${lead}」`);
  // 保存の注意：名鑑に残せる人数
  if (!t(app.querySelector('[data-section="save"]')).includes(`${C.storage.maxBoxers}人まで`)) bad.push(`保存の上限（${C.storage.maxBoxers}人まで）がない`);
  // 画面に出してはいけない言葉
  const all = app.textContent;
  const words = [...new Set([...fixed, ...Object.values((C.injury && C.injury.labels) || {}), ...ng])].filter((w) => all.includes(w));
  const prim = Array.from(app.querySelectorAll('[data-primary]'));
  return {
    screen: app.getAttribute('data-screen'),
    unknown: app.getAttribute('data-screen-unknown'),
    preset: document.documentElement.getAttribute('data-preset'),
    sections: secs.length,
    heads,
    headsOk: JSON.stringify(heads) === JSON.stringify(sections),
    counts: { roles: roles.length, rates: rates.length, perks: perkCount, weights: weights.length, gyms: gyms.length, severity: sev.length },
    bad,
    words,
    primaries: prim.length,
    primary: prim.length === 1 ? `${prim[0].getAttribute('data-action')}:${t(prim[0])}` : null,
    game: !!globalThis.Dopa.ui.game.current(),
    html: app.outerHTML,
  };
}, { sections: HOWTO_SECTIONS, sentence: HOWTO_KEY_SENTENCE, ng: HOWTO_NG_WORDS, fixed: INJURY_WORDS });

// T-217 の完了条件1・2・5・D-078 (2)(3)：?screen=howto の中身。7つの見出しが企画書17節の順で全部あり（4環境とも）、
// 表の値（役の名前・伸び・確率、倍率の行、特殊能力の名前と説明、階級の値、ジムの★、怪我の重さと確率、保存の上限）は config のまま
// （期待値は e2e の側で config から書く。Dopa.ui.howto.model は使わない）。企画書14節の文がある。傷病の言い方と内部の点数の言葉が画面にない。
// 主ボタンは「戻る」1つ。エンジンのゲームは作らない。待っても自動では進まない。
// 見出しは、一覧を動かしてその節を出すと、一覧の枠の中で1行に切れずに見える（下の節は最初の1画面に入らない）
test('flow howto shown', async ({ app, browser }) => {
  const net = await guard(browser);
  await app.open(`${PAGE}?screen=howto`);
  await waitReady(browser);
  const h = await readHowto(browser);
  const C = await browser.evaluate(() => {
    const c = globalThis.Dopa.config;
    return { tiers: c.reel.tiers.length, rates: c.growthParts.length + c.growthExtras.length, perks: { talent: c.perks.talents.length, rare: c.perks.rare.length, minus: c.perks.minus.length }, weights: c.weightClasses.length, gyms: c.gyms.length, severity: c.injury.severity.length };
  });
  expect.soft({ screen: h.screen, unknown: h.unknown, preset: h.preset, primaries: h.primaries, primary: h.primary, game: h.game }, 'howto：開いた画面').toEqual({
    screen: 'howto', unknown: null, preset: null, primaries: 1, primary: 'title:戻る', game: false,
  });
  expect.soft(h.heads, `howto：${HOWTO_SECTIONS.length}つの節と見出し（M6 の T-612 の順）`).toEqual(HOWTO_SECTIONS);
  expect.soft(h.counts, 'howto：表の行の数（config の数）').toEqual({ roles: C.tiers, rates: C.rates, perks: C.perks, weights: C.weights, gyms: C.gyms, severity: C.severity });
  expect.soft(h.bad, 'howto：表の値が config と食い違うもの').toEqual([]);
  expect.soft(h.words, 'howto：画面に出ている傷病の言い方・内部の点数の言葉').toEqual([]);
  // 見出しを1つずつ一覧の中に出して、見えるか（一覧の枠の中、1行、切れない）を測る
  const seen = await browser.evaluate(() => {
    const list = document.querySelector('#app .hw-list');
    const out = [];
    for (const sec of document.querySelectorAll('#app .hw-list [data-section]')) {
      const head = sec.querySelector('[data-heading]');
      const text = sec.querySelector('[data-heading-text]');
      list.scrollTop = Math.max(0, list.scrollTop + head.getBoundingClientRect().top - list.getBoundingClientRect().top - 4);
      const l = list.getBoundingClientRect();
      const r = head.getBoundingClientRect();
      const tr = text.getBoundingClientRect();
      const lh = parseFloat(getComputedStyle(text).lineHeight) || parseFloat(getComputedStyle(head).lineHeight);
      out.push({
        key: sec.getAttribute('data-section'),
        inList: r.top >= l.top - 0.5 && r.bottom <= l.bottom + 0.5 && r.left >= l.left - 0.5 && r.right <= l.right + 0.5,
        lines: Math.round(tr.height / lh),
        clipped: text.scrollWidth > text.clientWidth + 0.5 || head.scrollWidth > head.clientWidth + 0.5,
        visible: getComputedStyle(text).visibility !== 'hidden' && tr.width > 0 && tr.height > 0,
      });
    }
    list.scrollTop = 0;
    return out;
  });
  expect.soft(seen.filter((s) => !s.inList || s.lines !== 1 || s.clipped || !s.visible), 'howto：一覧の中に出しても見えない・1行でない・切れる見出し').toEqual([]);
  expect.soft(seen.map((s) => s.key), 'howto：測った見出し').toEqual(HOWTO_SECTIONS.map((s) => s[0]));
  await expectStill(browser, readHowto, 'howto', 'howto');
  expect.soft([...(await look(browser)).problems, ...net]).toEqual([]);
});

// T-217 の完了条件3【動き】：タイトルの「遊び方」→ howto、遊び方の主ボタン「戻る」→ title。行き来を2回繰り返せる。開き方ごとに：
// - ?screen=title、?screen= なし（本物の起動）、?screen=title&preset=returning（見本の目印 <html data-preset> は遊び方へ移ると外れる）、
//   知らない ?screen=zzz（title に立った data-screen-unknown は遊び方へ移ると外れる）
// - ?screen=howto の「戻る」→ title
// 遊び方に移ってもエンジンのゲームは作らない。URL は変わらない。
// 二重押し：title の「遊び方」を続けて2回 click しても game.openOutside は1回、遊び方の「戻る」を続けて2回 click しても game.toTitle は1回。
// 名鑑と合わせて1回だけ：title の「遊び方」と「選手名鑑」を続けて click しても openOutside は1回（先に押したほうへ移る）
const HOWTO_ENTRIES = [
  { open: 'screen=title', preset: null },
  { open: '', preset: null },
  { open: 'screen=title&preset=returning', preset: 'returning' },
  { open: 'screen=zzz', preset: null, unknown: 'zzz' },
];
test('flow howto title', async ({ app, browser }) => {
  const net = await guard(browser);
  const problems = [];
  const marksOf = () => browser.evaluate(() => ({
    screen: document.getElementById('app').getAttribute('data-screen'),
    unknown: document.getElementById('app').getAttribute('data-screen-unknown'),
    preset: document.documentElement.getAttribute('data-preset'),
    search: location.search,
  }));
  for (const e of HOWTO_ENTRIES) {
    const where = `?${e.open || '（なし）'}`;
    await app.open(`${PAGE}${e.open ? `?${e.open}` : ''}`);
    await waitReady(browser);
    const m0 = await marksOf();
    expect.soft({ screen: m0.screen, unknown: m0.unknown }, `${where}：開いた直後`).toEqual({ screen: 'title', unknown: e.unknown || null });
    if (e.preset === 'returning') expect.soft(m0.preset, `${where}：開いた直後の見本の目印`).toBe('returning');
    for (let round = 1; round <= 2; round += 1) {
      await tap(browser, '#app [data-action="howto"]', `${where}：title の「遊び方」（${round}回目）`);
      const h = await readHowto(browser);
      const m = await marksOf();
      expect.soft({
        screen: h.screen, unknown: h.unknown, preset: h.preset, sections: h.sections, headsOk: h.headsOk, bad: h.bad,
        primaries: h.primaries, primary: h.primary, game: h.game, search: m.search,
      }, `${where}：「遊び方」を押したあと（${round}回目）`).toEqual({
        screen: 'howto', unknown: null, preset: null, sections: HOWTO_SECTIONS.length, headsOk: true, bad: [],
        primaries: 1, primary: 'title:戻る', game: false, search: m0.search,
      });
      if (round === 1) await expectStill(browser, readHowto, 'howto', `${where}：遊び方`);
      await tap(browser, '#app [data-primary][data-action="title"]', `${where}：遊び方の「戻る」（${round}回目）`);
      const t = await marksOf();
      const btns = await browser.evaluate(() => Array.from(document.querySelectorAll('#app button')).map((b) => b.textContent.trim()));
      expect.soft({ screen: t.screen, unknown: t.unknown, preset: t.preset, search: t.search, howto: btns.includes('遊び方') }, `${where}：「戻る」のあと（${round}回目）`).toEqual({
        screen: 'title', unknown: null, preset: null, search: m0.search, howto: true,
      });
    }
    problems.push(...(await look(browser)).problems);
  }
  // 見本 howto の「戻る」→ title
  await app.open(`${PAGE}?screen=howto`);
  await waitReady(browser);
  await tap(browser, '#app [data-primary][data-action="title"]', 'howto の「戻る」');
  const s = await marksOf();
  expect.soft({ screen: s.screen, unknown: s.unknown, preset: s.preset }, 'howto の「戻る」のあと').toEqual({ screen: 'title', unknown: null, preset: null });
  problems.push(...(await look(browser)).problems);

  // 二重押し
  const DOUBLE = [
    { open: 'screen=title', selector: '#app [data-action="howto"]', fn: 'openOutside', to: 'howto' },
    { open: 'screen=howto', selector: '#app [data-primary][data-action="title"]', fn: 'toTitle', to: 'title' },
  ];
  for (const d of DOUBLE) {
    await app.open(`${PAGE}?${d.open}`);
    await waitReady(browser);
    const c = await clickCount(browser, d.selector, d.fn, 2);
    await pause(300);
    const m = await marksOf();
    expect.soft({ ...c, screen: m.screen }, `${d.open}：${d.selector} を続けて2回押す（game.${d.fn} は1回だけ）`).toEqual({ found: true, calls: 1, screen: d.to });
    problems.push(...(await look(browser)).problems);
  }
  // 名鑑と合わせて1回だけ：「遊び方」→「選手名鑑」、「選手名鑑」→「遊び方」の順に続けて click する
  for (const order of [['howto', 'book'], ['book', 'howto']]) {
    await app.open(`${PAGE}?screen=title`);
    await waitReady(browser);
    const c = await browser.evaluate((names) => {
      const g = globalThis.Dopa.ui.game;
      const btns = names.map((n) => document.querySelector(`#app [data-action="${n}"]`));
      if (btns.some((b) => !b)) return { found: false, calls: [] };
      const orig = g.openOutside;
      const calls = [];
      g.openOutside = function (...args) {
        calls.push(args[0]);
        return orig.apply(this, args);
      };
      try {
        for (const b of btns) b.click();
      } finally {
        g.openOutside = orig;
      }
      return { found: true, calls };
    }, order);
    await pause(300);
    const m = await marksOf();
    expect.soft({ ...c, screen: m.screen }, `title の「${order[0]}」と「${order[1]}」を続けて押す（openOutside は先の1回だけ）`).toEqual({ found: true, calls: [order[0]], screen: order[0] });
    problems.push(...(await look(browser)).problems);
  }
  expect.soft([...problems, ...net]).toEqual([]);
});

// T-217 の完了条件3・見本の表・K1〜K10：ページは縦にも横にも動かず、中身の一覧（.hw-list.scroll）だけが中で縦に動く。
// 主ボタン「戻る」は一覧の外の下に見えていて、主ボタンより下に見えるものがない。中身は1画面に収まらない（下の節は動かして見る）。
// 一覧をホイールでいちばん下まで動かしても、主ボタンと見出し「遊び方」の位置は変わらず、最後の節（保存の注意）の下端が一覧の中に見える。
// いちばん下まで動かしたあとでも「戻る」で title へ戻る。証拠の画像（基準画像ではない）を attempt の screenshots/ に撮る
test('flow howto layout', async ({ app, browser }) => {
  const net = await guard(browser);
  const measure = () => browser.evaluate(() => {
    const app = document.getElementById('app');
    const list = app.querySelector('.hw-list');
    const primary = app.querySelector('[data-primary]');
    const title = app.querySelector('h1') || app.querySelector('header');
    const lastSec = Array.from(app.querySelectorAll('[data-section]')).pop();
    const box = (n) => {
      const r = n.getBoundingClientRect();
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right) };
    };
    const inView = (n) => {
      const r = n.getBoundingClientRect();
      return r.top >= -0.5 && r.left >= -0.5 && r.bottom <= innerHeight + 0.5 && r.right <= innerWidth + 0.5;
    };
    const l = list.getBoundingClientRect();
    const pb = primary.getBoundingClientRect();
    const last = lastSec.getBoundingClientRect();
    const below = Array.from(app.querySelectorAll('*')).filter((n) => {
      if (n === primary || primary.contains(n) || n.contains(primary) || list.contains(n)) return false;
      const r = n.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && r.top >= pb.bottom - 0.5;
    }).length;
    return {
      viewport: `${innerWidth}x${innerHeight}`,
      isScroll: list.classList.contains('scroll'),
      overflowY: getComputedStyle(list).overflowY,
      listScrolls: list.scrollHeight > list.clientHeight + 1,
      scrollTop: list.scrollTop,
      atEnd: list.scrollTop >= list.scrollHeight - list.clientHeight - 1,
      pageV: document.documentElement.scrollHeight > innerHeight || window.scrollY !== 0,
      pageH: document.documentElement.scrollWidth > innerWidth,
      primary: box(primary),
      title: title ? box(title) : null,
      titleText: title ? title.textContent.trim() : null,
      primaryInView: inView(primary),
      titleInView: title ? inView(title) : false,
      listAbovePrimary: l.bottom <= pb.top + 0.5,
      primaryInList: list.contains(primary),
      lastSecKey: lastSec.getAttribute('data-section'),
      lastInList: last.top >= l.top - 0.5 && last.bottom <= l.bottom + 0.5,
      lastEndInList: last.bottom <= l.bottom + 0.5 && last.bottom > l.top,
      below,
    };
  });
  await app.open(`${PAGE}?screen=howto`);
  await waitReady(browser);
  const m0 = await measure();
  const where = `howto（${m0.viewport}）`;
  expect.soft({
    isScroll: m0.isScroll, scrollable: m0.overflowY === 'auto' || m0.overflowY === 'scroll', scrollTop: m0.scrollTop, listScrolls: m0.listScrolls,
    pageV: m0.pageV, pageH: m0.pageH, primaryInView: m0.primaryInView, titleInView: m0.titleInView, titleText: m0.titleText,
    listAbovePrimary: m0.listAbovePrimary, primaryInList: m0.primaryInList, below: m0.below, lastSecKey: m0.lastSecKey, lastInList: m0.lastInList,
  }, `${where}：一覧が中で縦に動く形で、ページは動かず、見出しと主ボタンが見えていて、最後の節は最初の1画面に入らない`).toEqual({
    isScroll: true, scrollable: true, scrollTop: 0, listScrolls: true,
    pageV: false, pageH: false, primaryInView: true, titleInView: true, titleText: '遊び方',
    listAbovePrimary: true, primaryInList: false, below: 0, lastSecKey: 'save', lastInList: false,
  });
  const at = await browser.evaluate(() => {
    const r = document.querySelector('#app .hw-list').getBoundingClientRect();
    return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + Math.min(r.height / 2, 60)) };
  });
  await browser.mouse.move(at.x, at.y);
  await browser.mouse.wheel(0, 400);
  await pause(200);
  const mid = await measure();
  expect.soft({ moved: mid.scrollTop > 0, primary: mid.primary, title: mid.title, pageV: mid.pageV }, `${where}：ホイールで1回動かしたあと`).toEqual({ moved: true, primary: m0.primary, title: m0.title, pageV: false });
  for (let i = 0; i < 80; i += 1) await browser.mouse.wheel(0, 400);
  await pause(300);
  const m1 = await measure();
  expect.soft({
    atEnd: m1.atEnd, lastEndInList: m1.lastEndInList, pageV: m1.pageV, pageH: m1.pageH, primary: m1.primary, title: m1.title, primaryInView: m1.primaryInView, below: m1.below,
  }, `${where}：いちばん下まで動かしたあと（主ボタンと見出しの位置は変わらない）`).toEqual({
    atEnd: true, lastEndInList: true, pageV: false, pageH: false, primary: m0.primary, title: m0.title, primaryInView: true, below: 0,
  });
  await app.screenshot(`howto-bottom-${m1.viewport}`);
  await tap(browser, '#app [data-primary][data-action="title"]', `${where}：いちばん下まで動かしたあとの「戻る」`);
  expect.soft((await look(browser)).screen, `${where}：いちばん下まで動かしたあとの「戻る」で着いた画面`).toBe('title');
  expect.soft([...(await look(browser)).problems, ...net]).toEqual([]);
});

// T-217 の完了条件4：「準備中」の受け皿を消した。
// - listScreens() が docs/backlog.md M2「画面の名前」の表の22個と M3「画面の名前（M3 で足すもの）」の表の1個（sim。T-305）を合わせた23個と同じ（並びは問わない）
// - docs/api.md 4節の表のどの局面（phase）にも、登録された画面がある（Dopa.ui.game.screenFor(phase) が listScreens() にある）
// - 「準備中」の受け皿の見た目（.pending の CSS）が1枚に残っていない
// （主ボタンだけで歩く流れのテストは、どのシードでも「準備中」#app[data-screen-unknown] に着かないことを、別に確かめている）
const SCREEN_NAMES_M2 = ['title', 'mode', 'create', 'created', 'weight', 'classchange', 'seniors', 'gym', 'gymrank', 'practice', 'fight', 'protest', 'promote', 'milestone', 'injury', 'transfer', 'titlechoice', 'advice', 'honor', 'result', 'book', 'howto'];
const SCREEN_NAMES_M3 = ['sim'];
const SCREEN_NAMES = [...SCREEN_NAMES_M2, ...SCREEN_NAMES_M3];
const PHASES = ['mode', 'create', 'created', 'weightClass', 'seniors', 'gym', 'rankAnnounce', 'term', 'proTest', 'promote', 'titleChoice', 'advice', 'injury', 'milestone', 'classChange', 'transfer', 'result'];
test('flow no pending', async ({ app, browser }) => {
  const net = await guard(browser);
  await app.open(PAGE);
  await waitReady(browser);
  const r = await browser.evaluate((phases) => {
    const ui = globalThis.Dopa.ui;
    const screens = ui.listScreens();
    const pendingCss = [];
    for (const sheet of Array.from(document.styleSheets)) {
      let rules = [];
      try {
        rules = Array.from(sheet.cssRules || []);
      } catch (e) {
        pendingCss.push(`読めない: ${e.message}`);
      }
      for (const rule of rules) if (rule.selectorText && /\.pending/.test(rule.selectorText)) pendingCss.push(rule.selectorText);
    }
    return {
      screens,
      noScreen: phases.filter((p) => !screens.includes(ui.game.screenFor(p)) || !ui.hasScreen(ui.game.screenFor(p))).map((p) => `${p}→${ui.game.screenFor(p)}`),
      pendingCss,
      pendingEl: document.querySelectorAll('.pending').length,
    };
  }, PHASES);
  expect.soft({ m2: SCREEN_NAMES_M2.length, m3: SCREEN_NAMES_M3.length }, '「画面の名前」の表の数（M2 の表・M3 の表）').toEqual({ m2: 22, m3: 1 });
  expect.soft(r.screens.length, 'listScreens() の数').toBe(23);
  expect.soft([...r.screens].sort(), 'listScreens()（「画面の名前」の表の M2 の22個と M3 の1個）').toEqual([...SCREEN_NAMES].sort());
  expect.soft(r.noScreen, '画面のない局面').toEqual([]);
  expect.soft({ css: r.pendingCss, el: r.pendingEl }, '「準備中」の受け皿の見た目').toEqual({ css: [], el: 0 });
  expect.soft([...(await look(browser)).problems, ...net]).toEqual([]);
});
