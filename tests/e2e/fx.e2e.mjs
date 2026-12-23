// 演出の【動き】のテスト（M4 の F9。T-401 から。持ち主：e2e）
// ふだんの撮影（screens.e2e.mjs）は動きを減らす設定（e2e.config.mjs の reducedMotion: 'reduce'）のまま。ここでは
// browser.emulateMedia({ reducedMotion: 'no-preference' }) で演出が動く設定にして、進行が描いた画面の演出を確かめる。
// 基準画像は撮らない（演出の途中の見た目は、draft.fx の見本の基準画像を screens.e2e.mjs が見る）。
//
// T-401 リールの止まり方とドパゾーン（場面 reels・zone。docs/api.md 9節「演出（M4）」、docs/backlog.md M4 の F1〜F9 と
// T-401 の完了条件1〜4、D-106）：
// (1) fx practice timing：Dopa.ui.timing.wait('reels')・wait('zone') が、動きを減らす設定で減らさない設定より小さい（D-106 (1) で 0）。
//     table() の値と同じ
// (1) fx practice reels：超特大以上の役がありゾーンに入らない期のスピン。.pr に data-fx="reels" が立ち、止まったリール（data-tier）の数が
//     0 から 7 まで1本ずつ増え、止まる順は config.abilityKeys。止まった瞬間のリールの data-stop は config.reel の境目
//     （bigTierFrom・hugeTierFrom・superFrom）で分けた plain・big・huge・super で、特大以上は段が終わるまで残る。次に止まるのが
//     特大以上なら data-tease。回っているリールの能力の差の欄は data-fx-pending。終わると data-fx が外れ、演出の目印が残らず、
//     #app が演出なし（同じ期を setScale(0) で描いたもの）と同じ。演出の長さは wait('reels') ほど。待ち時間 practice はそのあとに数える
// (1) fx practice zone：ゾーンに入る期（zoneEnter）のスピン。段は zone → reels の順。zone のあいだはリールが1本も止まらず、
//     「ドパゾーン」の札（data-fx-banner="zone"）が出る。終わった #app は演出なしと同じ。長さは wait('zone') + wait('reels') ほど
// (2) fx practice tap：演出の途中（段 reels・段 zone）で主ボタン「スピン」を押すと、すぐ次（試合のある期は fight）へ進み、
//     view.boxer.term は1つだけ進む（二重に進まない）。続けて2回 click しても1回だけ。「伸び×」を押すと演出を終えた見た目にして、
//     タップなしで進むのをやめる（data-auto が外れる）
// (3) fx practice off：動きを減らす設定と setScale(0) では data-fx が一度も立たず、止まったリールは最初から7本とも止まっている。
//     動きを減らす設定・setScale(0)・演出を見終えたあとの #app は同じ
// (4) fx presets：?screen= の見本は動かない。draft.fx の見本（FX_PRESETS）は data-fx が段の名前のまま立ち、待っても変わらない
//     （data-fx-live・data-auto がない）。ほかの見本（targets.json の全部）には data-fx が立たない
// いまの流れのテスト（flow.e2e.mjs の flow practice spin・flow fight one tap など）は変えずに通す
// （T-402 の検証の回で、fx practice reels は超特大以上〔config.reel.superFrom〕の役がある期を選ぶようにした。特大どまりだと
// 超特大の境目〔data-stop="super"〕のずれを見逃す）
//
// T-402 試合のラウンド演出と KO勝ちの光（場面 round・ko。docs/backlog.md M4 の F1〜F9 と T-402 の完了条件1〜5、D-108）：
// (1) fx fight timing：wait('round')・wait('ko') が、演出が動く設定で 300・1000、動きを減らす設定で 0（D-108 (3)）。table() と同じ
// (1) fx fight ko-win・fx fight decision：シード1のタイトルから主ボタンだけで歩き、スピンの前にエンジンの apply でその期の fightResult を読んで、
//     王座に挑まないプロの試合の KO勝ちの期（config.fight.results の行の ko が真で outcome が win）と判定勝ちの期（ko が偽で win）まで歩き、
//     演出が動く設定（倍率1）でスピンする。fight を描いた最初から .fi に data-fx="rounds" と data-fx-live（style に --fx-round・--fx-ko）。
//     見えている行（[data-round]:not([data-fx-pending])。CSS でも display が none でない行）が 1R から1本ずつ増え、いちばん新しい行に
//     data-fx-new、そのあいだ結果の箱と伸びは data-fx-pending（visibility で伏せる）。KO勝ちの期だけ続けて data-fx="ko" と結果の箱の
//     data-fx-flash="ko"。判定勝ちの期は一度も光らない。演出の長さは 行の数×round（KO勝ちは＋ko）ほどで、終わると data-fx が外れ、
//     演出の目印が残らず、.fi が同じ期を setScale(0) で描いたものと同じ（どちらも進行が描いた画面なので data-auto が立っている）。
//     待ち時間 fight は演出が終わってから数える
// (1) fx fight results：fight の見本（draft.fx のないもの）の data を、演出が動く設定でページの中から game.proceed(data, { screen: 'fight' })
//     に渡して進行で描く。プロの試合は段 rounds から始まり、光る（data-fx-flash="ko"）のは config で KO勝ちの試合だけ（KO負けは光らない）。
//     アマの大会は data-fx が一度も立たない
// (2) fx fight tap：王座に挑む試合以外は、演出の途中（段 rounds・段 ko）で「次へ」を押すとすぐ次の画面へ（term はそのまま）、
//     続けて2回 click しても1回だけ。王座に挑む試合（data-stop。見本 fight:title-win）は、途中で押すと演出を終えた見た目
//     （setScale(0) で描いたものと同じ .fi）にして data-fx を外すだけで画面は移らず、待っても動かず、次の1回で進む
// (3) fx fight off：動きを減らす設定と setScale(0) では data-fx が一度も立たず、どちらも同じ .fi
// (4) fx presets：fight:rounds・fight:ko-win は data-fx が段の名前のまま動かない（data-fx-live・data-auto なし）。ほかの fight の見本には立たない
//
// T-422 試合の演出のあいだ、帯を試合前の値で描く（fx fight band ...。T-402 の節の終わり。くわしくはその節の頭のコメント）
// T-407 王座戦の勝利（ベルト）と防衛の成功の演出（fx fight scene ...。T-422 の節のあと。くわしくはその節の頭のコメント）。
// T-423 練習の画面の帯で、試合のある期の止まったリールのあいだ試合前の値を出す（fx practice band ...。ファイルの終わり。くわしくはその節の頭のコメント）。
// T-408 知らせの演出（1）（場面 draw・genius・announce・inherit）の【動き】は fx-notice.e2e.mjs。ここでは fx presets の FX_PRESETS に
// 見本 created:drawing・created:genius-gold・gymrank:announce・milestone:inherit を足し、待つ長さに created・gymrank・milestone の場面を足した
// T-409 知らせの演出（2）（場面 doctorStop・honor・reveal・rise）の【動き】は fx-notice2.e2e.mjs。ここでは fx presets の FX_PRESETS に
// 見本 injury:stop-fade・honor:walk・protest:reveal・promote:rise を足し、待つ長さに injury・honor・protest・promote の場面を足した。
// この4つの画面は、draft.fx のない見本も待っても変わらないことを見る（NOTICE_FX_SCREENS）
// T-402 の fx fight results・fx fight ko-win などは、段の順・style の CSS 変数・長さに場面 belt・defended を入れた（D-113。walkTo に
// 王座のイベントで分けた探し方 titleWinKo・titleWinDecision・defendKo・defendDecision・titleLost を足した。ほかの探し方は変えていない）
//
// T-514 大一番の予告の段 stakes（M5 の回14 で足した。docs/backlog.md M5 の T-514 の完了条件2・9・10、D-140 (6)(7)）：
// 大一番の試合（プロの試合の fightStarted.big が真。王座戦・勝てば昇格・勝てばランカー入り）だけ、段 rounds の前に段 stakes がある。
// 段の順・style の CSS 変数（--fx-stakes）・長さ・帯の見方を、どのテストもテストの側で fightStarted.big から作る（画面の isBig を写さない）：
// - 段の順は（大一番なら stakes →）rounds →（KO勝ちなら ko →）（王座の場面なら belt・defended）。演出の長さは stakes の分だけ長い
// - 段 stakes のあいだ：ラウンドの行は1本も見えず、結果・伸び・「このあと」の欄（T-514 の4。data-goal-panel。view.goal があるときだけある）は
//   伏せたまま（data-fx-pending と visibility）、ページに予告の重ね（[data-fx-scene="stakes"]）がちょうど1つ。重ねの中身（試合の種類・
//   相手の名前・懸かるもののキー）は fightStarted のとおり。帯は試合前の値（data-band-before。T-514 の9）。段 rounds に入ると重ねは消える
// - 「このあと」の欄は、段 rounds のあいだも伏せる（決着を出す前。T-514 の4）。伏せているもの（held）は result・growth・goal
// - 動きを減らす設定と setScale(0) では段 stakes も重ねも一度も出ない。wait('stakes') は 1400・0（T-514 の2）
// - 段 stakes の途中で押したとき（F6）：王座に挑む試合（fight:title-win の data）は演出を終えた見た目（setScale(0) の .fi と同じ）にするだけで
//   画面は移らず、次の1回で進む。昇格のかかった試合（fight:promote-win の data。自動で進む）は、すぐ次の画面へ1回だけ（fx fight tap の (e)(f)）
// - 見本 fight:stakes（draft.fx の段 stakes）は動かず、帯は試合前の値（FX_PRESETS・fx fight band presets・fx fight scene presets）
// 王座の場面の重ね（belt・defended）と予告の重ね（stakes）は、記録の上で分けて数える（recordScene の scenes は王座の場面だけ、ahead は予告だけ）
//
// M6 の回19（【動き】。docs/backlog.md M6 の「M6 の検証の回の決まり」）：fx fight off に見本 fight:card・fight:skill を足し、
// 動きを減らす設定と setScale(0) で、対戦カードの段の重ねもカットインも出ず（段 card・skill の長さ 0 は fx fight timing）、対戦カードは
// 試合の画面の中に1つ出たまま（相手の名前）、必殺技は行の中の札（技の名前）だけになることを見る
import { test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { PAGE, guard, loadTargets, waitReady } from './support.mjs';

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const WALK_TAPS = 120; // 狙った期を探して主ボタンを押す回数の上限
const LATE_MS = 1_500; // 演出の長さ・待ち時間の遅れの許し（タイマーの遅れ。テンポは device-check）

// draft.fx の見本と、その段（docs/api.md 9節「演出（M4）」の表）。演出のタスクごとに足す
const FX_PRESETS = {
  'practice-spinning': 'reels',
  'practice-big-stop': 'reels',
  'practice-zone-in': 'zone',
  'fight-rounds': 'rounds', // T-402
  'fight-ko-win': 'ko', // T-402
  'fight-belt': 'belt', // T-407
  'fight-defended': 'defended', // T-407
  'fight-stakes': 'stakes', // T-514（M5 の回14）
  'fight-card': 'card', // T-610（M6。対戦カードの段）
  'fight-skill': 'skill', // T-610（M6。必殺技のカットインの段）
  'created-drawing': 'draw', // T-408
  'created-genius-gold': 'genius', // T-408
  'gymrank-announce': 'announce', // T-408
  'milestone-inherit': 'inherit', // T-408
  'injury-stop-fade': 'doctorStop', // T-409
  'honor-walk': 'honor', // T-409
  'protest-reveal': 'reveal', // T-409
  'promote-rise': 'rise', // T-409
};
// 知らせの演出（2）の画面（T-409）。draft.fx のない見本も、待っても変わらないことを見る（practice・fight と同じ扱い）
const NOTICE_FX_SCREENS = ['injury', 'honor', 'protest', 'promote'];

const motion = (browser) => browser.emulateMedia({ reducedMotion: 'no-preference' });
const setScale = (browser, k) => browser.evaluate((n) => globalThis.Dopa.ui.timing.setScale(n), k);

async function open(app, browser, query) {
  await app.open(`${PAGE}?${query}`);
  await waitReady(browser);
}

// 期の探し方（ページの中で、エンジンの apply でスピンの結果を先に読む。Dopa.engine は純粋な関数なので状態は変わらない）
// huge：ゾーンに入らず、特大以上（config.reel.hugeTierFrom 以上）の役が2本目以降にあり、大より下の役もある期
// super：huge のうち、特大以上の役に超特大以上（config.reel.superFrom 以上）があり、その全部が2本目以降にある期（T-402 の検証の回）
// zone：ゾーンに入る期（zoneEnter）
// koWin・decision：王座に挑まないプロの試合（fightStarted に opponent があり、kind が config.career.titles の fight でない）で、
//   ラウンドが2つ以上あり、fightResult.result の config.fight.results の行が KO勝ち（ko が真で outcome が win）・判定勝ち（ko が偽で win）の期
// titleWin：王座に挑む試合（kind が config.career.titles の fight）で、ラウンドが2つ以上あり、outcome が win の期（T-422）
// 主ボタンだけを押して、狙った期のスピンの前（practice の ready）まで進む。待ち時間0（setScale(0)）で、自動で進む所は待つ
const walkTo = (browser, want, max) => browser.evaluate(async ({ want, max }) => {
  const D = globalThis.Dopa;
  const tiers = D.config.reel.tiers.map((t) => t.key);
  const at = (k) => tiers.indexOf(k);
  const reelsOf = (evs) => evs.filter((e) => e.type === 'reelStopped');
  const PRED = {
    huge: (evs) => {
      if (evs.some((e) => e.type === 'zoneEnter')) return false;
      const r = reelsOf(evs);
      const order = D.config.abilityKeys;
      const idx = (e) => order.indexOf(e.ability);
      const huge = r.filter((e) => at(e.tier) >= at(D.config.reel.hugeTierFrom));
      return r.length === order.length && huge.length > 0 && huge.every((e) => idx(e) > 0) && r.some((e) => at(e.tier) < at(D.config.reel.bigTierFrom));
    },
    zone: (evs) => evs.some((e) => e.type === 'zoneEnter') && reelsOf(evs).length === D.config.abilityKeys.length,
  };
  PRED.super = (evs) => {
    if (!PRED.huge(evs)) return false;
    const order = D.config.abilityKeys;
    const sup = reelsOf(evs).filter((e) => at(e.tier) >= at(D.config.reel.superFrom));
    return sup.length > 0 && sup.every((e) => order.indexOf(e.ability) > 0);
  };
  const proFight = (evs, ko) => {
    const s = evs.find((e) => e.type === 'fightStarted');
    const r = evs.find((e) => e.type === 'fightResult');
    if (!s || !r || !s.opponent) return false;
    if (D.config.career.titles.some((t) => t.fight === s.kind)) return false;
    if (evs.filter((e) => e.type === 'fightRound').length < 2) return false;
    const row = D.config.fight.results.find((x) => x.key === r.result);
    return !!row && row.outcome === 'win' && row.ko === ko;
  };
  PRED.koWin = (evs) => proFight(evs, true);
  PRED.decision = (evs) => proFight(evs, false);
  // M6 の回18（T-610）：skillFight は、王座に挑まないプロの試合で、ラウンドが2つ以上あり、自分の必殺技が出た行（fightRound の
  // happenings の key skill・side own）がある期（勝ち負けは問わない）
  PRED.skillFight = (evs) => {
    const s = evs.find((e) => e.type === 'fightStarted');
    const r = evs.find((e) => e.type === 'fightResult');
    if (!s || !r || !s.opponent) return false;
    if (D.config.career.titles.some((t) => t.fight === s.kind)) return false;
    const rows = evs.filter((e) => e.type === 'fightRound');
    return rows.length >= 2 && rows.some((e) => (e.happenings || []).some((h) => h.key === 'skill' && h.side === 'own'));
  };
  // titleWin（T-422 の検証の回で足した）：王座に挑む試合（kind が config.career.titles の fight）で、ラウンドが2つ以上あり、勝つ期
  PRED.titleWin = (evs) => {
    const s = evs.find((e) => e.type === 'fightStarted');
    const r = evs.find((e) => e.type === 'fightResult');
    if (!s || !r || !s.opponent) return false;
    if (!D.config.career.titles.some((t) => t.fight === s.kind)) return false;
    if (evs.filter((e) => e.type === 'fightRound').length < 2) return false;
    const row = D.config.fight.results.find((x) => x.key === r.result);
    return !!row && row.outcome === 'win';
  };
  // T-407 の検証の回で足した：王座のイベント（titleWon・titleDefended・titleLost）があり、ラウンドが2つ以上ある期を、
  // KO・TKO勝ち（config.fight.results の行の ko が真で outcome が win）か判定勝ち（ko が偽で win）かで分ける（ko が null なら分けない）
  const titleFight = (evs, type, ko) => {
    const s = evs.find((e) => e.type === 'fightStarted');
    const r = evs.find((e) => e.type === 'fightResult');
    if (!s || !r || !s.opponent || !evs.some((e) => e.type === type)) return false;
    if (evs.filter((e) => e.type === 'fightRound').length < 2) return false;
    if (ko === null) return true;
    const row = D.config.fight.results.find((x) => x.key === r.result);
    return !!row && row.outcome === 'win' && row.ko === ko;
  };
  PRED.titleWinKo = (evs) => titleFight(evs, 'titleWon', true);
  PRED.titleWinDecision = (evs) => titleFight(evs, 'titleWon', false);
  PRED.defendKo = (evs) => titleFight(evs, 'titleDefended', true);
  PRED.defendDecision = (evs) => titleFight(evs, 'titleDefended', false);
  PRED.titleLost = (evs) => titleFight(evs, 'titleLost', null);
  // T-423 の検証の回で足した：zoneFight はゾーンに入り（zoneEnter）、その期の fightResult に beforeFight（E35。プロの試合だけ）がある期。
  // amateur はアマの大会の期（fightStarted に opponent がない）。noFight は試合のない期（fightResult.result が 'noFight'）
  PRED.zoneFight = (evs) => evs.some((e) => e.type === 'zoneEnter') && evs.some((e) => e.type === 'fightResult' && e.beforeFight);
  PRED.amateur = (evs) => evs.some((e) => e.type === 'fightStarted' && !e.opponent) && evs.some((e) => e.type === 'fightResult');
  PRED.noFight = (evs) => evs.some((e) => e.type === 'fightResult' && e.result === 'noFight');
  D.ui.timing.setScale(0);
  const app = document.getElementById('app');
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let last = '';
  let still = 0;
  let taps = 0;
  const passed = [];
  for (let i = 0; i < max * 40; i++) {
    await sleep(15);
    const html = app.innerHTML;
    if (html !== last) {
      last = html;
      still = 0;
      continue;
    }
    if (++still < 3) continue;
    const screen = app.getAttribute('data-screen');
    const cur = D.ui.game.current();
    const pr = screen === 'practice' ? app.querySelector('.pr[data-step]') : null;
    if (pr && pr.getAttribute('data-step') === 'ready') {
      const spin = cur.actions.find((a) => a.type === 'spin');
      if (spin && PRED[want](D.engine.apply(cur.state, spin).events)) {
        return { ok: true, taps, term: cur.view.boxer.term, passed };
      }
    }
    if (app.querySelector('[data-auto]')) continue; // 自動で進む所は待つ
    if (taps >= max) break;
    const b = app.querySelector('[data-primary]');
    if (!b) return { ok: false, why: `主ボタンがない（${screen}）`, taps, passed };
    if (passed[passed.length - 1] !== screen) passed.push(screen);
    b.click();
    taps++;
  }
  return { ok: false, why: `主ボタンを ${taps} 回押しても狙った期（${want}）に着かない`, taps, passed };
}, { want, max });

// 演出の移り変わりを、ページの中で時刻つきで全部記録し始める（演出の段は数百ミリ秒で変わるので、外から読むと見落とす）。
// #app が変わるたびに1件（同じ中身が続いたら1件）。html は practice の止まったリールで、演出の目印がないときだけ持つ
const record = (browser) => browser.evaluate(() => {
  const D = globalThis.Dopa;
  const app = document.getElementById('app');
  const log = [];
  const t0 = performance.now();
  const note = () => {
    // 時刻は記録の入口でとる（下の測り＝getBoundingClientRect・elementFromPoint・outerHTML は、描いたばかりの画面では配置の計算を
    // 起こし、WebKit で 30〜70ms かかることがある。測り終えてからとると、その回だけ遅れ、段の始まりが早く見えた。M6 の回22c）
    const seen = performance.now();
    const screen = app.getAttribute('data-screen');
    const cur = D.ui.game.current();
    const pr = screen === 'practice' ? app.querySelector('.pr[data-step]') : null;
    const s = {
      screen,
      step: pr ? pr.getAttribute('data-step') : null,
      term: cur && cur.view && cur.view.boxer ? cur.view.boxer.term : null,
      fx: pr ? pr.getAttribute('data-fx') : null,
      anyFx: app.querySelectorAll('[data-fx]').length,
      live: !!(pr && pr.hasAttribute('data-fx-live')),
      auto: !!app.querySelector('[data-auto]'),
      style: !!(pr && pr.hasAttribute('style')),
      stopped: Array.from(app.querySelectorAll('[data-reels] .pr-reel[data-tier]')).map((n) => n.getAttribute('data-ability')),
      spin: app.querySelectorAll('[data-reels] [data-spin]').length,
      stops: Array.from(app.querySelectorAll('[data-reels] [data-stop]')).map((n) => `${n.getAttribute('data-ability')}:${n.getAttribute('data-stop')}`),
      tease: Array.from(app.querySelectorAll('[data-reels] [data-tease]')).map((n) => n.getAttribute('data-ability')),
      pending: Array.from(app.querySelectorAll('[data-abilities] [data-fx-pending]')).map((n) => n.getAttribute('data-ability')),
      banner: Array.from(app.querySelectorAll('[data-fx-banner]')).map((n) => `${n.getAttribute('data-fx-banner')}:${n.textContent}`),
      zoneIn: !!app.querySelector('.pr-reels-zone-in'),
    };
    const key = JSON.stringify(s);
    const lastOne = log[log.length - 1];
    if (lastOne && lastOne.key === key) return;
    const quiet = s.step === 'stopped' && !s.anyFx && !s.live && !s.spin && !s.stops.length && !s.tease.length && !s.pending.length && !s.banner.length;
    log.push({ ...s, key, at: Math.round(seen - t0), html: quiet ? app.outerHTML : null });
  };
  note();
  new MutationObserver(note).observe(app, { attributes: true, childList: true, subtree: true, characterData: true });
  window.__dopaFx = log;
  return true;
});
const readLog = (browser) => browser.evaluate(() => (window.__dopaFx || []).map((x) => { const { key, ...rest } = x; return rest; }));
async function waitLog(browser, test, timeoutMs) {
  const until = Date.now() + timeoutMs;
  let log = await readLog(browser);
  while (!test(log) && Date.now() < until) {
    await pause(50);
    log = await readLog(browser);
  }
  return log;
}

// いまの画面の状態（スピンの前）と、そのスピンの結果を先に読む
const peek = (browser) => browser.evaluate(() => {
  const D = globalThis.Dopa;
  const cur = D.ui.game.current();
  const spin = cur.actions.find((a) => a.type === 'spin');
  const evs = spin ? D.engine.apply(cur.state, spin).events : [];
  const tiers = D.config.reel.tiers.map((t) => t.key);
  const at = (k) => tiers.indexOf(k);
  const r = D.config.reel;
  // 止まり方の分け方は、テストの側で config の境目から書く（画面の stopKind を写さない）
  const kind = (tier) => (at(tier) >= at(r.superFrom) ? 'super' : at(tier) >= at(r.hugeTierFrom) ? 'huge' : at(tier) >= at(r.bigTierFrom) ? 'big' : 'plain');
  const reels = {};
  for (const e of evs) if (e.type === 'reelStopped') reels[e.ability] = { tier: e.tier, kind: kind(e.tier) };
  return {
    screen: document.getElementById('app').getAttribute('data-screen'),
    term: cur.view.boxer.term,
    order: D.config.abilityKeys.slice(),
    reels,
    zone: evs.some((e) => e.type === 'zoneEnter'),
    fight: evs.some((e) => e.type === 'fightStarted'),
    wait: { reels: D.ui.timing.wait('reels'), zone: D.ui.timing.wait('zone'), practice: D.ui.timing.wait('practice') },
    reduced: D.ui.timing.reduced(),
    zoneWord: (D.config.growthExtras.filter((x) => x.key === 'zone')[0] || {}).label,
  };
});

const problems = (browser) => browser.evaluate(() => window.__dopaProblems || ['記録がない（guard を呼んでいない）']);
// 2つの文字の最初に違う所の前後（落ちたときの切り分け用。M5 の回14）
function firstDiff(a, b) {
  if (a === b) return '同じ';
  if (!a || !b) return `片方がない（${!!a}・${!!b}）`;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i += 1;
  return `${i}文字目から：「${a.slice(Math.max(0, i - 60), i + 60)}」と「${b.slice(Math.max(0, i - 60), i + 60)}」`;
}

// 演出の記録を、F9 (1) と T-401 の完了条件1・2 に照らす。where は見出し、p は peek（スピンの前に読んだもの）
function checkReels(log, p, where) {
  const spun = log.filter((x) => x.screen === 'practice' && x.step === 'stopped' && x.term === p.term + 1);
  expect.soft(spun.length > 0, `${where}：止まったリールが出ていない`).toBe(true);
  if (!spun.length) return null;
  const first = spun[0];
  const fxRows = spun.filter((x) => x.fx);
  const stages = [];
  for (const x of fxRows) if (stages[stages.length - 1] !== x.fx) stages.push(x.fx);
  // 段の順：zone のある期は zone → reels、ない期は reels だけ
  expect.soft(stages, `${where}：段の順`).toEqual(p.zone ? ['zone', 'reels'] : ['reels']);
  // 描いた最初から演出の途中（止まり終えた見た目が一瞬も先に出ない）
  expect.soft({ fx: first.fx, stopped: first.stopped.length, spin: first.spin, live: first.live, auto: first.auto }, `${where}：止まったリールを描いた最初`).toEqual({
    fx: p.zone ? 'zone' : 'reels', stopped: 0, spin: p.order.length, live: true, auto: true,
  });
  // zone の段：1本も止まらず、ゾーンの札が出ている
  for (const x of fxRows.filter((r) => r.fx === 'zone')) {
    expect.soft({ stopped: x.stopped.length, spin: x.spin, banner: x.banner, zoneIn: x.zoneIn, pending: x.pending.length }, `${where}：段 zone の途中（${x.at}ms）`).toEqual({
      stopped: 0, spin: p.order.length, banner: [`zone:${p.zoneWord}`], zoneIn: true, pending: p.order.length,
    });
  }
  // reels の段：止まった数が 0 から 7 まで1本ずつ増え、順は config.abilityKeys
  const reelRows = fxRows.filter((r) => r.fx === 'reels');
  const counts = [];
  for (const x of reelRows) if (counts[counts.length - 1] !== x.stopped.length) counts.push(x.stopped.length);
  expect.soft(counts, `${where}：段 reels の止まったリールの数の移り変わり`).toEqual(p.order.map((_, i) => i).concat(p.order.length));
  const bad = [];
  for (const x of reelRows) {
    const n = x.stopped.length;
    const want = p.order.slice(0, n);
    if (x.stopped.slice().sort().join() !== want.slice().sort().join()) bad.push(`${x.at}ms：止まったのが ${x.stopped.join(',')}（${want.join(',')} のはず）`);
    if (x.spin !== p.order.length - n) bad.push(`${x.at}ms：回っているリールが ${x.spin} 本（${p.order.length - n} 本のはず）`);
    // 止まり方：最後に止まった1本と、先に止まった特大以上
    const wantStops = want.filter((k, i) => i === n - 1 || p.reels[k].kind === 'huge' || p.reels[k].kind === 'super').map((k) => `${k}:${p.reels[k].kind}`);
    if (x.stops.slice().sort().join() !== wantStops.slice().sort().join()) bad.push(`${x.at}ms：止まり方が ${x.stops.join(',') || 'なし'}（${wantStops.join(',') || 'なし'} のはず）`);
    // 予告：次に止まるリールが特大以上のときだけ
    const next = p.order[n];
    const wantTease = next && (p.reels[next].kind === 'huge' || p.reels[next].kind === 'super') ? [next] : [];
    if (x.tease.join() !== wantTease.join()) bad.push(`${x.at}ms：予告が ${x.tease.join(',') || 'なし'}（${wantTease.join(',') || 'なし'} のはず）`);
    // 回っているリールの能力の差の欄は伏せる
    if (x.pending.slice().sort().join() !== p.order.slice(n).sort().join()) bad.push(`${x.at}ms：差の欄を伏せた能力が ${x.pending.join(',') || 'なし'}（${p.order.slice(n).join(',') || 'なし'} のはず）`);
    if (x.banner.length) bad.push(`${x.at}ms：段 reels にゾーンの札 ${x.banner.join(',')}`);
  }
  expect.soft(bad, `${where}：段 reels の途中の目印`).toEqual([]);
  // 終わり：data-fx が外れ、演出の目印が残らない
  const endIdx = spun.findIndex((x, i) => i > 0 && !x.fx && spun[i - 1].fx);
  const end = endIdx >= 0 ? spun[endIdx] : null;
  expect.soft(!!end, `${where}：data-fx が外れない`).toBe(true);
  if (!end) return null;
  expect.soft({ fx: end.fx, anyFx: end.anyFx, live: end.live, style: end.style, auto: end.auto, stopped: end.stopped.length, spin: end.spin, stops: end.stops, tease: end.tease, pending: end.pending, banner: end.banner, zoneIn: end.zoneIn }, `${where}：演出が終わった直後`).toEqual({
    fx: null, anyFx: 0, live: false, style: false, auto: true, stopped: p.order.length, spin: 0, stops: [], tease: [], pending: [], banner: [], zoneIn: false,
  });
  // 演出の長さ（zone + reels）ほどで終わる
  const fxMs = end.at - first.at;
  const wantMs = (p.zone ? p.wait.zone : 0) + p.wait.reels;
  expect.soft(fxMs >= wantMs - 50 && fxMs <= wantMs + LATE_MS, `${where}：演出の長さ ${fxMs}ms（${wantMs}ms から +${LATE_MS}ms 以内のはず）`).toBe(true);
  // 終わったあと、止まったリールの画面のまま待ち時間 practice を数えてから進む（演出が終わってから数える）
  const left = log.find((x) => x.at > end.at && !(x.screen === 'practice' && x.step === 'stopped' && x.term === p.term + 1));
  if (left) {
    const stay = left.at - end.at;
    expect.soft(stay >= p.wait.practice - 50 && stay <= p.wait.practice + LATE_MS, `${where}：演出が終わってから進むまで ${stay}ms（待ち時間 practice ${p.wait.practice}ms から +${LATE_MS}ms 以内のはず）`).toBe(true);
    expect.soft({ screen: left.screen, term: left.term }, `${where}：進んだ先`).toEqual({ screen: p.fight ? 'fight' : left.screen, term: p.term + 1 });
  }
  return { end, left };
}

// F9 (1)：演出の場面の長さ。動きを減らす設定（e2e の環境）のほうが小さい（D-106 (1) で 0）。table() の値と同じ
test('fx practice timing', async ({ app, browser }) => {
  const net = await guard(browser);
  const read = () => browser.evaluate(() => {
    const t = globalThis.Dopa.ui.timing;
    return { reduced: t.reduced(), reels: t.wait('reels'), zone: t.wait('zone'), table: { reels: t.table().reels, zone: t.table().zone } };
  });
  await open(app, browser, 'screen=practice');
  const reduce = await read();
  await motion(browser);
  await open(app, browser, 'screen=practice');
  const full = await read();
  expect.soft({ reduce: reduce.reduced, full: full.reduced }, '動きを減らす設定か').toEqual({ reduce: true, full: false });
  for (const name of ['reels', 'zone']) {
    expect.soft(full[name] > 0 && reduce[name] < full[name], `${name}：動きを減らす設定 ${reduce[name]}ms が、減らさない設定 ${full[name]}ms より小さくない`).toBe(true);
    expect.soft({ normal: full[name], reduced: reduce[name] }, `${name}：wait と table() が同じ`).toEqual(full.table[name]);
  }
  expect.soft([...(await problems(browser)), ...net]).toEqual([]);
});

// 歩き始める所。super は見本 practice から歩くと最初の選手のうちに着かず、結果カードの先の新しいゲーム（毎回違うシード）に入るので、
// シードを決めたタイトルから歩く（シード1は1期目で着く。T-402 の検証の回で確かめた）
const WALK_FROM = { huge: 'screen=practice', super: 'seed=1', zone: 'screen=practice' };

// 狙った期まで歩いて、演出が動く設定（倍率1）でスピンし、記録を返す。スピンの前に読んだもの p も返す
async function spinWithFx(app, browser, want) {
  await motion(browser);
  await open(app, browser, WALK_FROM[want]);
  const w = await walkTo(browser, want, WALK_TAPS);
  expect(w.ok, `狙った期（${want}）に着かない：${w.why}（通った画面 ${(w.passed || []).join('→')}）`).toBe(true);
  await setScale(browser, 1);
  const p = await peek(browser);
  await record(browser);
  await browser.locator('#app [data-primary][data-action="spin"]').tap();
  const total = (p.zone ? p.wait.zone : 0) + p.wait.reels + p.wait.practice;
  const log = await waitLog(browser, (l) => l.some((x) => x.term === p.term + 1 && !(x.screen === 'practice' && x.step === 'stopped')), total + 5_000);
  return { p, log, w };
}

// 同じ期まで歩いて、演出なし（setScale(0)）でスピンしたときの止まったリールの #app
async function spinWithoutFx(app, browser, want) {
  await open(app, browser, WALK_FROM[want]);
  const w = await walkTo(browser, want, WALK_TAPS);
  expect(w.ok, `狙った期（${want}）に着かない（2回目）：${w.why}`).toBe(true);
  await setScale(browser, 0);
  const p = await peek(browser);
  await record(browser);
  await browser.locator('#app [data-primary][data-action="spin"]').tap();
  const log = await waitLog(browser, (l) => l.some((x) => x.term === p.term + 1 && !(x.screen === 'practice' && x.step === 'stopped')), 5_000);
  return { p, log };
}

for (const want of ['super', 'zone']) {
  test(`fx practice ${want === 'super' ? 'reels' : 'zone'}`, async ({ app, browser }) => {
    const net = await guard(browser);
    const { p, log } = await spinWithFx(app, browser, want);
    expect.soft({ reduced: p.reduced, zone: p.zone, reels: Object.keys(p.reels).length }, `スピンの前（${p.term}期目）`).toEqual({ reduced: false, zone: want === 'zone', reels: p.order.length });
    if (want === 'super') expect.soft(Object.values(p.reels).some((r) => r.kind === 'super'), '超特大以上の役がない').toBe(true);
    const got = checkReels(log, p, `${p.term + 1}期目（${want}）`);
    const probs = await problems(browser);

    // 終わった見た目は、同じ期を演出なしで描いたものと同じ
    const off = await spinWithoutFx(app, browser, want);
    expect.soft(off.p.term, '演出なしで歩いた期').toBe(p.term);
    const offRows = off.log.filter((x) => x.screen === 'practice' && x.step === 'stopped');
    expect.soft(offRows.every((x) => !x.fx && !x.anyFx && !x.spin), '演出なし（setScale(0)）で data-fx か回っているリールが出た').toBe(true);
    const offHtml = offRows.length ? offRows[0].html : null;
    expect.soft(!!(got && got.end && got.end.html) && got.end.html === offHtml, '演出が終わった #app が、演出なしの #app と違う').toBe(true);
    expect.soft([...probs, ...(await problems(browser)), ...net]).toEqual([]);
  });
}

// F9 (2)・T-401 の完了条件2：演出の途中で押すとすぐ次へ、1回だけ
// 見本 practice（高1春、スピンの前。アマの大会のある期）。倍率2で演出を長くし、段 reels の途中（止まったリールが1〜6本）で押す
test('fx practice tap', async ({ app, browser }) => {
  const net = await guard(browser);
  const probs = [];
  await motion(browser);

  // (a) 段 reels の途中で主ボタン「スピン」→ すぐ fight。term は1つだけ進み、そのあと二重に進まない
  await open(app, browser, 'screen=practice');
  await setScale(browser, 2);
  const p = await peek(browser);
  await record(browser);
  await browser.locator('#app [data-primary][data-action="spin"]').tap();
  const mid = await waitLog(browser, (l) => { const x = l[l.length - 1]; return x.fx === 'reels' && x.stopped.length >= 1; }, 5_000);
  const midRow = mid[mid.length - 1];
  expect.soft(midRow.fx === 'reels' && midRow.stopped.length >= 1 && midRow.stopped.length < p.order.length, `段 reels の途中に着かない（${JSON.stringify({ fx: midRow.fx, stopped: midRow.stopped.length })}）`).toBe(true);
  const tapAt = midRow.at;
  await browser.locator('#app [data-primary][data-action="spin"]').tap();
  // 倍率2の演出と練習の待ち時間を全部過ぎ、fight の待ち時間（倍率2）で次の期の practice まで進むのを見る
  await pause(p.wait.reels + p.wait.practice + 500);
  const log = await waitLog(browser, (l) => l.some((x) => x.screen === 'practice' && x.step === 'ready' && x.term === p.term + 1), 10_000);
  await pause(500);
  const all = await readLog(browser);
  const moves = [];
  for (const x of all) {
    const name = `${x.screen}:${x.step || '-'}@${x.term}`;
    if (moves[moves.length - 1] !== name) moves.push(name);
  }
  expect.soft(moves, '段 reels の途中で押してからの移り変わり').toEqual([`practice:ready@${p.term}`, `practice:stopped@${p.term + 1}`, `fight:-@${p.term + 1}`, `practice:ready@${p.term + 1}`]);
  const toFight = all.find((x) => x.screen === 'fight');
  expect.soft(!!toFight && toFight.at - tapAt < p.wait.reels / 4, `途中で押してから fight まで ${toFight ? toFight.at - tapAt : '-'}ms（すぐ進んでいない）`).toBe(true);
  expect.soft(Math.max(...all.map((x) => x.term)), 'term は1つだけ進む').toBe(p.term + 1);
  probs.push(...(await problems(browser)));

  // (b) 段 reels の途中で、続けて2回 click しても1回だけ進む
  await open(app, browser, 'screen=practice');
  await setScale(browser, 2);
  await record(browser);
  await browser.locator('#app [data-primary][data-action="spin"]').tap();
  await waitLog(browser, (l) => l[l.length - 1].fx === 'reels', 5_000);
  const twice = await browser.evaluate(() => {
    const g = globalThis.Dopa.ui.game;
    const b = document.querySelector('#app [data-primary][data-action="spin"]');
    b.click();
    const after = g.current();
    b.click();
    return { same: after === g.current(), term: after.view.boxer.term };
  });
  await pause(300);
  const t2 = await readLog(browser);
  expect.soft({ same: twice.same, term: twice.term, now: t2[t2.length - 1].screen, max: Math.max(...t2.map((x) => x.term)) }, '演出の途中で続けて2回押したあと').toEqual({ same: true, term: p.term + 1, now: 'fight', max: p.term + 1 });
  probs.push(...(await problems(browser)));

  // (c) 段 zone の途中で主ボタン → すぐ次へ、term は1つだけ
  await open(app, browser, 'screen=practice');
  const w = await walkTo(browser, 'zone', WALK_TAPS);
  expect(w.ok, `ゾーンに入る期に着かない：${w.why}`).toBe(true);
  await setScale(browser, 2);
  const z = await peek(browser);
  await record(browser);
  await browser.locator('#app [data-primary][data-action="spin"]').tap();
  const zl = await waitLog(browser, (l) => l[l.length - 1].fx === 'zone', 5_000);
  expect.soft(zl[zl.length - 1].fx, '段 zone に着かない').toBe('zone');
  const zAt = zl[zl.length - 1].at;
  await browser.locator('#app [data-primary][data-action="spin"]').tap();
  await pause(z.wait.zone + z.wait.reels + z.wait.practice + 300);
  const zall = await readLog(browser);
  const next = zall.find((x) => x.at > zAt && !(x.screen === 'practice' && x.step === 'stopped'));
  expect.soft(!!next && next.term === z.term + 1 && next.at - zAt < z.wait.zone / 2, `段 zone の途中で押したあと、すぐ次へ進まない（${next ? `${next.screen}@${next.term} ${next.at - zAt}ms` : 'なし'}）`).toBe(true);
  expect.soft(zall.filter((x) => x.at > zAt && x.screen === 'practice' && x.step === 'stopped').length, '段 zone の途中で押したあと、止まったリールに戻った').toBe(0);
  expect.soft(Math.max(...zall.map((x) => x.term)), '段 zone の途中で押したあと、term は1つだけ進む').toBe(z.term + 1);
  probs.push(...(await problems(browser)));

  // (d) 演出の途中で「伸び×」を押すと、演出を終えた見た目にして、タップなしで進むのをやめる（画面は移らない）
  await open(app, browser, 'screen=practice');
  await setScale(browser, 2);
  await record(browser);
  await browser.locator('#app [data-primary][data-action="spin"]').tap();
  await waitLog(browser, (l) => l[l.length - 1].fx === 'reels', 5_000);
  await browser.locator('#app button[data-boost]').tap();
  await pause(100);
  const dNow = (await readLog(browser)).slice(-1)[0];
  expect.soft({ fx: dNow.fx, live: dNow.live, auto: dNow.auto, stopped: dNow.stopped.length }, '演出の途中で「伸び×」を押した直後（演出を終えた見た目）').toEqual({
    fx: null, live: false, auto: false, stopped: p.order.length,
  });
  await pause(p.wait.reels + p.wait.practice + 500);
  const dl = await readLog(browser);
  const dLast = dl[dl.length - 1];
  expect.soft({ screen: dLast.screen, step: dLast.step, term: dLast.term, fx: dLast.fx, live: dLast.live, auto: dLast.auto, stopped: dLast.stopped.length, spin: dLast.spin }, '演出の途中で「伸び×」を押して待ったあと').toEqual({
    screen: 'practice', step: 'stopped', term: p.term + 1, fx: null, live: false, auto: false, stopped: p.order.length, spin: 0,
  });
  probs.push(...(await problems(browser)));
  expect.soft([...probs, ...net]).toEqual([]);
});

// F9 (3)・D-106 (1)：動きを減らす設定と setScale(0) では演出が出ない。止まり終えた見た目は、演出を見終えたあとと同じ
test('fx practice off', async ({ app, browser }) => {
  const net = await guard(browser);
  const probs = [];
  const htmls = {};
  const spinOnce = async (label, scale) => {
    await open(app, browser, 'screen=practice');
    if (scale !== null) await setScale(browser, scale);
    const p = await peek(browser);
    await record(browser);
    await browser.locator('#app [data-primary][data-action="spin"]').tap();
    const log = await waitLog(browser, (l) => l.some((x) => x.term === p.term + 1 && !(x.screen === 'practice' && x.step === 'stopped')), (p.wait.zone + p.wait.reels + p.wait.practice) * Math.max(scale || 1, 1) + 5_000);
    const rows = log.filter((x) => x.screen === 'practice' && x.step === 'stopped');
    probs.push(...(await problems(browser)));
    return { p, log, rows };
  };

  // 動きを減らす設定（e2e の環境のまま）・倍率1
  const r = await spinOnce('reduce', null);
  expect.soft({ reduced: r.p.reduced, reels: r.p.wait.reels, zone: r.p.wait.zone }, '動きを減らす設定').toEqual({ reduced: true, reels: 0, zone: 0 });
  expect.soft(r.rows.length > 0 && r.rows.every((x) => !x.fx && !x.anyFx && !x.live && x.spin === 0 && x.stopped.length === r.p.order.length), '動きを減らす設定：data-fx が立つか、止まっていないリールがある').toBe(true);
  htmls.reduce = r.rows.length ? r.rows[0].html : null;

  // 演出が動く設定・setScale(0)
  await motion(browser);
  const z = await spinOnce('scale0', 0);
  expect.soft({ reduced: z.p.reduced, reels: z.p.wait.reels }, '演出が動く設定・setScale(0)').toEqual({ reduced: false, reels: 0 });
  expect.soft(z.rows.length > 0 && z.rows.every((x) => !x.fx && !x.anyFx && !x.live && x.spin === 0 && x.stopped.length === z.p.order.length), 'setScale(0)：data-fx が立つか、止まっていないリールがある').toBe(true);
  htmls.scale0 = z.rows.length ? z.rows[0].html : null;

  // 演出が動く設定・倍率1（演出を見終えたあと）
  const f = await spinOnce('motion', 1);
  const got = checkReels(f.log, f.p, '見本 practice のスピン（演出が動く設定）');
  htmls.motion = got && got.end ? got.end.html : null;

  // M5 の回14：違うときに、最初に違う所の前後を出す（落ちたときの切り分け用。見る中身は変えない）
  expect.soft(!!htmls.reduce && htmls.reduce === htmls.scale0, `動きを減らす設定と setScale(0) の止まったリールの #app が違う（${firstDiff(htmls.reduce, htmls.scale0)}）`).toBe(true);
  expect.soft(!!htmls.motion && htmls.motion === htmls.scale0, `演出を見終えた #app と、演出なしの #app が違う（${firstDiff(htmls.motion, htmls.scale0)}）`).toBe(true);
  expect.soft([...probs, ...net]).toEqual([]);
});

// F9 (4)：?screen= の見本は動かない。draft.fx の見本は data-fx が段の名前のまま、ほかの見本には data-fx が立たない（演出が動く設定で）
// M5 の回14：draft.fx の fight の見本の待つ長さに段 stakes（1400ms）が入り、見本 fight:stakes・practice の2つが増えて、既定の120秒を
// 越えるようになった（chromium-390x844 で時間切れ）。見る中身は変えず、時間の上限だけを ほかの長いテストと同じ 240 秒にした
test('fx presets', { timeout: 240_000 }, async ({ app, browser }) => {
  const net = await guard(browser);
  await motion(browser);
  const targets = loadTargets();
  const names = targets.map((t) => t.name);
  expect.soft(Object.keys(FX_PRESETS).filter((n) => !names.includes(n)), 'targets.json にない draft.fx の見本').toEqual([]);
  const bad = [];
  const read = () => browser.evaluate(() => {
    const app = document.getElementById('app');
    return {
      fx: Array.from(app.querySelectorAll('[data-fx]')).map((n) => n.getAttribute('data-fx')),
      live: app.querySelectorAll('[data-fx-live]').length,
      auto: app.querySelectorAll('[data-auto]').length,
      html: app.outerHTML,
      // その画面の演出と待ち時間を全部足した長さ（fight の行は多くても12R）
      wait: (() => {
        const t = globalThis.Dopa.ui.timing;
        const screen = document.getElementById('app').getAttribute('data-screen');
        if (screen === 'fight') {
          // belt・defended は T-407、stakes は T-514。M6 の T-610：段 card（大一番でない試合。stakes と片方だけ）と、自分の必殺技が出た行ごとの段 skill。
          // 行の数と技の出た行の数は、見本の data のイベントから数える
          const evs = (globalThis.Dopa.ui.game.current() || {}).events || [];
          const rows = evs.filter((e) => e.type === 'fightRound');
          const skillRows = rows.filter((e) => (e.happenings || []).some((h) => h.key === 'skill' && h.side === 'own')).length;
          return Math.max(t.wait('stakes'), t.wait('card')) + t.wait('round') * rows.length + t.wait('skill') * skillRows + t.wait('ko') + t.wait('belt') + t.wait('defended') + t.wait('fight');
        }
        if (screen === 'created') return t.wait('draw') + t.wait('genius'); // T-408
        if (screen === 'gymrank') return t.wait('announce') + t.wait('gymrank'); // T-408
        if (screen === 'milestone') return t.wait('inherit'); // T-408
        if (screen === 'injury') return t.wait('doctorStop'); // T-409
        if (screen === 'honor') return t.wait('honor'); // T-409
        if (screen === 'protest') return t.wait('reveal'); // T-409
        if (screen === 'promote') return t.wait('rise'); // T-409
        return t.wait('reels') + t.wait('zone') + t.wait('practice');
      })(),
    };
  });
  const probs = [];
  for (const t of targets) {
    await app.open(t.path.replace(/&selftest$/, ''));
    await waitReady(browser);
    const a = await read();
    const want = FX_PRESETS[t.name] ? [FX_PRESETS[t.name]] : [];
    if (a.fx.join() !== want.join()) bad.push(`${t.name}：data-fx が [${a.fx.join(',')}]（[${want.join(',')}] のはず）`);
    if (a.live) bad.push(`${t.name}：data-fx-live がある（動いている）`);
    if (t.screen !== 'practice' && t.screen !== 'fight' && !NOTICE_FX_SCREENS.includes(t.screen) && !FX_PRESETS[t.name]) continue;
    // practice・fight と draft.fx の見本は、待っても変わらない（draft.fx の見本は演出と待ち時間を全部過ぎても）
    await pause(FX_PRESETS[t.name] ? a.wait + 300 : 300);
    const b = await read();
    if (b.html !== a.html) bad.push(`${t.name}：待つと #app が変わる（動いている）`);
    if (FX_PRESETS[t.name] && a.auto) bad.push(`${t.name}：data-auto がある`);
    probs.push(...(await problems(browser)).map((x) => `${t.name}：${x}`));
  }
  expect.soft(bad, '見本の data-fx').toEqual([]);
  expect.soft([...probs, ...net]).toEqual([]);
});

// ================================================================================================
// T-402 試合のラウンド演出と KO勝ちの光（場面 round・ko）
// ================================================================================================
// 狙った試合の期まで歩く出発点。シードを決めたタイトルから（見本 practice:ranker から歩くと、その選手の現役のうちに狙った期がないとき、
// 結果カードの先で毎回違うシードの新しいゲームに入り、1回目と2回目（演出なし）で着く期が変わる。T-402 の検証の回で確かめた）
// M6 の回18：T-603〜T-607 で道が変わり、シード1 は王座に挑まなくなった（titleWin・defendKo などに着かない）。walkTo の狙いの全部
// （huge・super・zone・koWin・decision・titleWin・titleWinKo・titleWinDecision・defendKo・defendDecision・titleLost・zoneFight・amateur・
// noFight と、T-610 の段 skill を見る skillFight）に、主ボタンの道の操作 68 回目までに着くいちばん小さいシード 11 にした
// （スクラッチパッドの道具で、シード 1〜40 の主ボタンの道を walkTo の PRED と同じ決め方で数えた。下の「シード1」の説明は M5 までの道のもの）
const FIGHT_FROM = 'seed=11';
const FX_MARKS = '[data-fx], [data-fx-live], [data-fx-pending], [data-fx-new], [data-fx-flash]';

// fight の演出の移り変わりを、ページの中で時刻つきで全部記録し始める（record の fight 版。同じ window.__dopaFx に書くので readLog・waitLog が使える）。
// html は fight の .fi の outerHTML（演出の目印の有無にかかわらず持つ）。
// first が偽なら、いまの画面を記録せず、次に #app が変わったときから記録する（見本の画面を proceed で描き直す前の1件を入れない）
const recordFight = (browser, { first = true } = {}) => browser.evaluate(({ MARKS, first }) => {
  const D = globalThis.Dopa;
  const app = document.getElementById('app');
  const log = [];
  const t0 = performance.now();
  const note = () => {
    // 時刻は記録の入口でとる（下の測り＝getBoundingClientRect・elementFromPoint・outerHTML は、描いたばかりの画面では配置の計算を
    // 起こし、WebKit で 30〜70ms かかることがある。測り終えてからとると、その回だけ遅れ、段の始まりが早く見えた。M6 の回22c）
    const seen = performance.now();
    const screen = app.getAttribute('data-screen');
    const cur = D.ui.game.current();
    const fi = screen === 'fight' ? app.querySelector('.fi[data-fight]') : null;
    const pr = screen === 'practice' ? app.querySelector('.pr[data-step]') : null;
    const q = (sel) => (fi ? Array.from(fi.querySelectorAll(sel)) : []);
    // T-514：「このあと」の欄（data-goal-panel）は goal と呼ぶ
    const nameOf = (n) => (n.hasAttribute('data-result-block') ? 'result' : n.hasAttribute('data-fight-growth') ? 'growth' : n.hasAttribute('data-goal-panel') ? 'goal' : n.className);
    const block = fi ? fi.querySelector('[data-result-block]') : null;
    const growth = fi ? fi.querySelector('[data-fight-growth]') : null;
    const goalPanel = fi ? fi.querySelector('[data-goal-panel]') : null;
    // 予告の重ね（T-514。段 stakes のあいだだけ）。ページの中の数と、.fi の中の重ねの中身（試合の種類・懸かるもののキー・相手の名前が出ているか）
    const aheadNode = fi ? fi.querySelector('[data-fx-scene="stakes"]') : null;
    const cardNode = fi ? fi.querySelector('[data-fx-scene="card"]') : null;
    const cutinNode = fi ? fi.querySelector('[data-fx-scene="skill"]') : null;
    const s = {
      screen,
      step: pr ? pr.getAttribute('data-step') : null,
      term: cur && cur.view && cur.view.boxer ? cur.view.boxer.term : null,
      kind: fi ? fi.getAttribute('data-fight') : null,
      fx: fi ? fi.getAttribute('data-fx') : null,
      marks: fi ? fi.querySelectorAll(MARKS).length + (fi.matches(MARKS) ? 1 : 0) : 0,
      live: !!(fi && fi.hasAttribute('data-fx-live')),
      auto: !!(fi && fi.hasAttribute('data-auto')),
      stop: !!(fi && fi.hasAttribute('data-stop')),
      style: fi ? fi.getAttribute('style') : null,
      rows: q('[data-round]').length,
      shown: q('[data-round]:not([data-fx-pending])').map((n) => Number(n.getAttribute('data-round'))),
      cssShown: q('[data-round]').filter((n) => getComputedStyle(n).display !== 'none').map((n) => Number(n.getAttribute('data-round'))),
      fresh: q('[data-fx-new]').map((n) => n.getAttribute('data-round') || nameOf(n)),
      held: q('[data-fx-pending]:not([data-round])').map(nameOf),
      hidden: [block, growth, goalPanel].filter((n) => n && getComputedStyle(n).visibility === 'hidden').map(nameOf),
      flash: q('[data-fx-flash]').map((n) => `${nameOf(n)}:${n.getAttribute('data-fx-flash')}`),
      goal: !!goalPanel,
      aheads: document.querySelectorAll('[data-fx-scene="stakes"]').length,
      // M6 の T-610：相手の名前は重ねの中の対戦カード（parts.matchCard）の data-opponent-name（前の data-preview-opponent はなくなった）
      ahead: aheadNode ? {
        kind: (aheadNode.querySelector('[data-preview-kind]') || { getAttribute: () => null }).getAttribute('data-preview-kind'),
        stakes: Array.from(aheadNode.querySelectorAll('[data-preview-stake]')).map((n) => n.getAttribute('data-preview-stake')),
        opponent: (aheadNode.querySelector('[data-opponent-name]') || { textContent: '' }).textContent,
      } : null,
      // M6 の T-610：対戦カードの段 card の重ね（大一番でないプロの試合）と、必殺技のカットインの段 skill の重ね
      cards: document.querySelectorAll('[data-fx-scene="card"]').length,
      card: cardNode ? {
        kind: (cardNode.querySelector('[data-preview-kind]') || { getAttribute: () => null }).getAttribute('data-preview-kind'),
        opponent: (cardNode.querySelector('[data-opponent-name]') || { textContent: '' }).textContent,
        matchCard: !!cardNode.querySelector('[data-match-card]'),
      } : null,
      cutins: document.querySelectorAll('[data-fx-scene="skill"]').length,
      cutin: cutinNode ? cutinNode.getAttribute('data-cutin-skill') : null,
    };
    const key = JSON.stringify(s);
    const lastOne = log[log.length - 1];
    if (lastOne && lastOne.key === key) return;
    log.push({ ...s, key, at: Math.round(seen - t0), html: fi ? fi.outerHTML : null });
  };
  if (first) note();
  new MutationObserver(note).observe(app, { attributes: true, childList: true, subtree: true, characterData: true });
  window.__dopaFx = log;
  // 押した時刻（click がページに届いた時刻。log の at と同じ物差し）。T-403 の検証の回で足した（fx fight tap。T-407 の recordScene と同じ測り方）
  window.__dopaFxTaps = [];
  // n は押した時までに記録した数（押す前の変化の知らせは、押す処理より前に届いている）
  app.addEventListener('click', () => window.__dopaFxTaps.push({ at: Math.round(performance.now() - t0), n: log.length }), true);
  return true;
}, { MARKS: FX_MARKS, first });
const readTaps = (browser) => browser.evaluate(() => window.__dopaFxTaps || []);
// 押してから次の画面までの時間（押した時刻は、記録を始めてから最初の click がページに届いた時刻）。押した時の段（押す前の最後の記録の data-fx）も返す
function afterTap(all, taps) {
  const tap = taps.length ? taps[0] : null;
  const at = tap ? tap.at : null;
  const away = all.find((x) => x.screen !== 'fight');
  const last = tap && tap.n > 0 ? all[tap.n - 1] : null;
  return { at, away, fxAtTap: last ? last.fx : null, ms: away && at !== null ? away.at - at : null };
}

// いまの画面の data のイベント（またはスピンの前ならスピンの結果）から、試合の事実と長さを読む。
// KO勝ちかは config.fight.results の行の ko と outcome から（テストの側で書く。画面の isKoWin を写さない）
const peekFight = (browser, { spin }) => browser.evaluate((useSpin) => {
  const D = globalThis.Dopa;
  const cur = D.ui.game.current();
  let evs = cur.events || [];
  if (useSpin) {
    const a = cur.actions.find((x) => x.type === 'spin');
    evs = a ? D.engine.apply(cur.state, a).events : [];
  }
  const s = evs.find((e) => e.type === 'fightStarted') || null;
  const r = evs.find((e) => e.type === 'fightResult') || null;
  const row = r ? D.config.fight.results.find((x) => x.key === r.result) : null;
  const pro = !!(s && s.opponent);
  const t = D.ui.timing;
  return {
    screen: document.getElementById('app').getAttribute('data-screen'),
    term: cur.view.boxer.term,
    pro,
    stop: !!(s && D.config.career.titles.some((x) => x.fight === s.kind)),
    result: r ? r.result : null,
    label: r ? r.label : null,
    koWin: pro && !!row && row.ko === true && row.outcome === 'win',
    rounds: evs.filter((e) => e.type === 'fightRound').map((e) => e.round),
    zone: evs.some((e) => e.type === 'zoneEnter'),
    // 王座戦の勝利・防衛の成功の場面（T-407。テストの側でイベントから決める）
    scene: evs.some((e) => e.type === 'titleWon') ? 'belt' : evs.some((e) => e.type === 'titleDefended') ? 'defended' : null,
    // 大一番（T-514。プロの試合の fightStarted.big）と、予告の重ねに出るはずのもの（テストの側でイベントから作る）
    big: pro && !!s.big,
    ahead: pro && s.big ? { kind: s.kind, stakes: (s.stakes || []).map((x) => x.key), opponent: s.opponent.name } : null,
    // M6 の T-610：対戦カードの値（fightStarted.card）があるか。大一番でないプロの試合は段 card、大一番は段 stakes の重ねが対戦カードを持つ。
    // 自分の必殺技が出たラウンド（1から数えた行の番号と技のキー。段 skill のカットイン。相手は技を持たない）
    hasCard: pro && !!s.card,
    card: pro && !s.big && !!s.card ? { kind: s.kind, opponent: s.opponent.name } : null,
    skills: evs.filter((e) => e.type === 'fightRound').map((e, i) => ({ row: i + 1, keys: (e.happenings || []).filter((h) => h.key === 'skill' && h.side === 'own').map((h) => h.skill) })).filter((x) => x.keys.length),
    // 試合のあとの view.goal があるか（このあとの欄 data-goal-panel が描かれるはず。T-514 の4）
    goal: useSpin ? !!D.engine.view(D.engine.apply(cur.state, cur.actions.find((x) => x.type === 'spin')).state).goal : !!(cur.view && cur.view.goal),
    reduced: t.reduced(),
    wait: { reels: t.wait('reels'), zone: t.wait('zone'), practice: t.wait('practice'), round: t.wait('round'), ko: t.wait('ko'), belt: t.wait('belt'), defended: t.wait('defended'), fight: t.wait('fight'), stakes: t.wait('stakes'), card: t.wait('card'), skill: t.wait('skill') },
  };
}, spin);

// 伏せているはずのもの（段 stakes・rounds のあいだ）：結果の箱・伸びと、試合のあとの view.goal があれば「このあと」の欄（T-514 の4）
const heldWant = (p) => ['result', 'growth'].concat(p.goal ? ['goal'] : []);
// 段 stakes の長さ（大一番だけ。ないときは 0）
const stakesMs = (p) => (p.big ? p.wait.stakes : 0);
// M6 の T-610（D-142 (5)(6)(7)・D-144 (13)。回18 の宿題「ふつうのプロの試合は段 card から始まり、技のある試合は段 skill が挟まる。
// .fi の CSS 変数が7つ」）。どれもテストの側で fightStarted と fightRound から作る（画面の作りを写さない）：
// - 段 card：大一番でないプロの試合の、段 rounds の前の対戦カードの重ね（[data-fx-scene="card"]）。長さ wait('card')。大一番は段 stakes の重ねが対戦カードを持つ
// - 段 skill：自分の必殺技が出た行（fightRound の happenings の key skill・side own）が出たところでカットイン（[data-fx-scene="skill"]。
//   data-cutin-skill は技のキーを空白でつないだもの）を重ね、wait('skill') だけ次の行を待つ。段 skill のあと、同じ行の段 rounds に戻る
// - .fi の style の CSS 変数は7つ（--fx-round・--fx-ko・--fx-belt・--fx-defended・--fx-stakes・--fx-card・--fx-skill）。--fx-skill は技の出た行があるときだけ wait('skill')
const cardMs = (p) => (p.card ? p.wait.card : 0);
const skillVar = (p) => (p.skills && p.skills.length ? p.wait.skill : 0);
const skillsMs = (p) => (p.skills ? p.skills.length : 0) * p.wait.skill;
const preMs = (p) => stakesMs(p) + cardMs(p);
const firstStage = (p) => (p.big ? 'stakes' : p.card ? 'card' : 'rounds');
const stageList = (p) => (p.big ? ['stakes'] : p.card ? ['card'] : []).concat(['rounds'], ...(p.skills || []).map(() => ['skill', 'rounds']), p.koWin ? ['ko'] : [], p.scene ? [p.scene] : []);
const fxStyleOf = (p) => `--fx-round: ${p.wait.round}ms; --fx-ko: ${p.koWin ? p.wait.ko : 0}ms; --fx-belt: ${p.scene === 'belt' ? p.wait.belt : 0}ms; --fx-defended: ${p.scene === 'defended' ? p.wait.defended : 0}ms; --fx-stakes: ${stakesMs(p)}ms; --fx-card: ${cardMs(p)}ms; --fx-skill: ${skillVar(p)}ms`;

// fight の演出の記録を、F9 (1) と T-402 の完了条件1〜3 に照らす。p は peekFight。term は fight の期
// 返すのは、演出が終わった直後の1件（end）と、fight を出たあとの1件（left）
function checkFight(log, p, term, where) {
  const fights = log.filter((x) => x.screen === 'fight' && x.term === term);
  expect.soft(fights.length > 0, `${where}：fight が出ていない`).toBe(true);
  if (!fights.length) return null;
  const n = p.rounds.length;
  const first = fights[0];
  const fxRows = fights.filter((x) => x.fx);
  const stages = [];
  for (const x of fxRows) if (stages[stages.length - 1] !== x.fx) stages.push(x.fx);
  // T-407 から、王座戦の勝利・防衛の成功は最後に段 belt・defended が続く（D-113。中身は fx fight scene ... が見る）
  const sceneLen = p.scene ? p.wait[p.scene] : 0;
  const aheadLen = stakesMs(p); // T-514：大一番の予告の段 stakes（段 rounds の前）
  const cardLen = cardMs(p); // T-610：大一番でない試合の対戦カードの段 card（段 rounds の前）
  const skillLen = skillsMs(p); // T-610：必殺技のカットインの段 skill の和
  const held = heldWant(p).join();
  expect.soft(p.pro ? p.hasCard : true, `${where}：プロの試合の fightStarted に対戦カード（card）がない`).toBe(true);
  expect.soft(stages, `${where}：段の順（大一番 ${p.big}・対戦カード ${!!p.card}・技の出た行 ${(p.skills || []).map((x) => x.row).join(',') || 'なし'}・KO勝ち ${p.koWin}・場面 ${p.scene}）`).toEqual(stageList(p));
  // 「このあと」の欄は、試合のあとの view.goal があるときだけある（T-514 の4）
  expect.soft(fights.filter((x) => x.goal !== p.goal).map((x) => `${x.at}ms：このあとの欄 ${x.goal}`), `${where}：このあとの欄（view.goal ${p.goal}）`).toEqual([]);
  // 描いた最初から段 rounds の1行目（大一番は段 stakes、ふつうのプロの試合は段 card で、行は0本）。結果まで出そろった見た目が一瞬も先に出ない
  const pre = p.big || !!p.card;
  expect.soft({ fx: first.fx, live: first.live, auto: first.auto, stop: first.stop, shown: first.shown, held: first.held, flash: first.flash, rows: first.rows, style: first.style }, `${where}：fight を描いた最初`).toEqual({
    fx: firstStage(p), live: true, auto: !p.stop, stop: p.stop, shown: pre ? [] : p.rounds.slice(0, 1), held: heldWant(p), flash: [], rows: n,
    style: fxStyleOf(p),
  });
  // 段 stakes（大一番だけ。T-514 の2）・段 card（大一番でないプロの試合。T-610）：行は1本も見えず、結果・伸び・このあとは伏せたまま、光らない。
  // ページにその段の重ねがちょうど1つ、中身は fightStarted のとおり。ほかの段と演出の終わりには重ねがない
  const aheadRows = fxRows.filter((x) => x.fx === 'stakes');
  const cardRows = fxRows.filter((x) => x.fx === 'card');
  const abad = [];
  for (const x of aheadRows.concat(cardRows)) {
    const st = x.fx;
    if (x.shown.length || x.cssShown.length) abad.push(`${x.at}ms：段 ${st} で行が見えている ${x.shown.join(',')}／${x.cssShown.join(',')}`);
    if (x.held.join() !== held) abad.push(`${x.at}ms：段 ${st} で伏せているのが ${x.held.join(',') || 'なし'}（${held} のはず）`);
    if (x.hidden.join() !== held) abad.push(`${x.at}ms：段 ${st} で visibility で隠れているのが ${x.hidden.join(',') || 'なし'}（${held} のはず）`);
    if (x.flash.length) abad.push(`${x.at}ms：段 ${st} で光っている ${x.flash.join(',')}`);
    if (!x.live || x.auto !== !p.stop) abad.push(`${x.at}ms：段 ${st} で data-fx-live ${x.live}・data-auto ${x.auto}`);
    if (x.aheads !== (st === 'stakes' ? 1 : 0) || x.cards !== (st === 'card' ? 1 : 0) || x.cutins) abad.push(`${x.at}ms：段 ${st} で、ページの予告の重ね ${x.aheads}・対戦カードの重ね ${x.cards}・カットイン ${x.cutins}`);
    if (st === 'stakes') {
      const a = x.ahead;
      if (!a || !p.ahead || a.kind !== p.ahead.kind || a.stakes.join() !== p.ahead.stakes.join() || !a.opponent.includes(p.ahead.opponent)) abad.push(`${x.at}ms：予告の重ねの中身が ${JSON.stringify(a)}（${JSON.stringify(p.ahead)} のはず）`);
    } else {
      const c = x.card;
      if (!c || !p.card || c.kind !== p.card.kind || !c.opponent.includes(p.card.opponent) || !c.matchCard) abad.push(`${x.at}ms：対戦カードの重ねの中身が ${JSON.stringify(c)}（${JSON.stringify(p.card)} と対戦カード〔data-match-card〕のはず）`);
    }
  }
  for (const x of fights.filter((r) => r.fx !== 'stakes')) if (x.aheads) abad.push(`${x.at}ms（段 ${x.fx}）：予告の重ねが ${x.aheads} 個（0 のはず）`);
  for (const x of fights.filter((r) => r.fx !== 'card')) if (x.cards) abad.push(`${x.at}ms（段 ${x.fx}）：対戦カードの重ねが ${x.cards} 個（0 のはず）`);
  expect.soft(aheadRows.length > 0, `${where}：段 stakes が出たか（大一番 ${p.big}）`).toBe(p.big);
  expect.soft(cardRows.length > 0, `${where}：段 card が出たか（大一番でないプロの試合 ${!!p.card}）`).toBe(!!p.card);
  expect.soft(abad, `${where}：段 stakes・card の目印と重ね`).toEqual([]);
  // 段 skill（T-610）：技の出た行まで見えていて（新しい行の目印はその行）、結果・伸び・このあとは伏せたまま、光らない。
  // ページにカットインの重ねがちょうど1つで、data-cutin-skill がその行の技のキー。段 skill の外にはカットインがない
  const skillRows = fxRows.filter((x) => x.fx === 'skill');
  const kbad = [];
  for (const x of skillRows) {
    const k = x.shown.length;
    const at = (p.skills || []).find((y) => y.row === k);
    if (!at) kbad.push(`${x.at}ms：段 skill で見えている行が ${x.shown.join(',')}R（技の出た行 ${(p.skills || []).map((y) => y.row).join(',')} のどれかまでのはず）`);
    else if (x.cutin !== at.keys.join(' ')) kbad.push(`${x.at}ms：${k}行目のカットインの技が「${x.cutin}」（「${at.keys.join(' ')}」のはず）`);
    if (x.shown.join() !== p.rounds.slice(0, k).join()) kbad.push(`${x.at}ms：段 skill で見えている行が ${x.shown.join(',')}R`);
    if (x.held.join() !== held || x.hidden.join() !== held) kbad.push(`${x.at}ms：段 skill で伏せているのが ${x.held.join(',') || 'なし'}／${x.hidden.join(',') || 'なし'}（${held} のはず）`);
    if (x.flash.length) kbad.push(`${x.at}ms：段 skill で光っている ${x.flash.join(',')}`);
    if (x.cutins !== 1 || x.aheads || x.cards) kbad.push(`${x.at}ms：段 skill で、カットイン ${x.cutins}・予告の重ね ${x.aheads}・対戦カードの重ね ${x.cards}`);
  }
  for (const x of fights.filter((r) => r.fx !== 'skill')) if (x.cutins) kbad.push(`${x.at}ms（段 ${x.fx}）：カットインが ${x.cutins} 個（0 のはず）`);
  const skillSeen = [...new Set(skillRows.map((x) => x.shown.length))];
  expect.soft(skillSeen, `${where}：段 skill が出た行（技の出た行 ${(p.skills || []).map((y) => y.row).join(',') || 'なし'}）`).toEqual((p.skills || []).map((y) => y.row));
  expect.soft(kbad, `${where}：段 skill の目印とカットイン`).toEqual([]);
  // 段 rounds：見えている行が 1R から1本ずつ増える。新しい行の目印、結果と伸び（とこのあと）は伏せたまま、光らない
  const roundRows = fxRows.filter((x) => x.fx === 'rounds');
  const counts = [];
  for (const x of roundRows) if (counts[counts.length - 1] !== x.shown.length) counts.push(x.shown.length);
  expect.soft(counts, `${where}：段 rounds の見えている行の数の移り変わり`).toEqual(p.rounds.map((_, i) => i + 1));
  const bad = [];
  for (const x of roundRows) {
    const k = x.shown.length;
    if (x.shown.join() !== p.rounds.slice(0, k).join()) bad.push(`${x.at}ms：見えている行が ${x.shown.join(',')}R（${p.rounds.slice(0, k).join(',')}R のはず）`);
    if (x.cssShown.join() !== x.shown.join()) bad.push(`${x.at}ms：CSS で見えている行 ${x.cssShown.join(',')} と目印 ${x.shown.join(',')} が違う`);
    if (x.fresh.join() !== String(p.rounds[k - 1])) bad.push(`${x.at}ms：いちばん新しい行の目印が ${x.fresh.join(',') || 'なし'}（${p.rounds[k - 1]} のはず）`);
    if (x.held.join() !== held) bad.push(`${x.at}ms：伏せているのが ${x.held.join(',') || 'なし'}（${held} のはず）`);
    if (x.hidden.join() !== held) bad.push(`${x.at}ms：visibility で隠れているのが ${x.hidden.join(',') || 'なし'}（${held} のはず）`);
    if (x.flash.length) bad.push(`${x.at}ms：段 rounds で光っている ${x.flash.join(',')}`);
    if (!x.live || x.auto !== !p.stop) bad.push(`${x.at}ms：data-fx-live ${x.live}・data-auto ${x.auto}`);
  }
  expect.soft(bad, `${where}：段 rounds の途中の目印`).toEqual([]);
  // 段 ko（KO勝ちだけ）：行は全部見え、結果と伸びが出て、結果の箱が光る
  const koRows = fxRows.filter((x) => x.fx === 'ko');
  for (const x of koRows) {
    expect.soft({ shown: x.shown, cssShown: x.cssShown, fresh: x.fresh, held: x.held, hidden: x.hidden, flash: x.flash, live: x.live }, `${where}：段 ko（${x.at}ms）`).toEqual({
      shown: p.rounds, cssShown: p.rounds, fresh: [], held: [], hidden: [], flash: ['result:ko'], live: true,
    });
  }
  expect.soft(fights.filter((x) => x.flash.length).length > 0, `${where}：KO の光（data-fx-flash）が出たか（KO勝ち ${p.koWin}）`).toBe(p.koWin);
  // 終わり：data-fx が外れ、演出の目印と style が残らない
  const endIdx = fights.findIndex((x, i) => i > 0 && !x.fx && fights[i - 1].fx);
  const end = endIdx >= 0 ? fights[endIdx] : null;
  expect.soft(!!end, `${where}：data-fx が外れない`).toBe(true);
  if (!end) return null;
  expect.soft({ fx: end.fx, marks: end.marks, live: end.live, style: end.style, auto: end.auto, stop: end.stop, shown: end.shown, cssShown: end.cssShown, hidden: end.hidden, aheads: end.aheads, cards: end.cards, cutins: end.cutins }, `${where}：演出が終わった直後`).toEqual({
    fx: null, marks: 0, live: false, style: null, auto: !p.stop, stop: p.stop, shown: p.rounds, cssShown: p.rounds, hidden: [], aheads: 0, cards: 0, cutins: 0,
  });
  // 長さ：（大一番は stakes、ふつうのプロの試合は card ＋）行の数×round（＋技の出た行×skill）（KO勝ちは＋ko）。段 rounds は段 stakes・card のあと、段 ko は行が出そろってから
  const fxMs = end.at - first.at;
  const wantMs = aheadLen + cardLen + n * p.wait.round + skillLen + (p.koWin ? p.wait.ko : 0) + sceneLen;
  expect.soft(fxMs >= wantMs - 50 && fxMs <= wantMs + LATE_MS, `${where}：演出の長さ ${fxMs}ms（${aheadLen ? `${aheadLen}ms＋` : ''}${cardLen ? `${cardLen}ms＋` : ''}${n}行×${p.wait.round}ms${skillLen ? `＋${skillLen}ms` : ''}${p.koWin ? `＋${p.wait.ko}ms` : ''}${sceneLen ? `＋${sceneLen}ms` : ''}＝${wantMs}ms から +${LATE_MS}ms 以内のはず）`).toBe(true);
  if (roundRows.length && (aheadLen || cardLen)) {
    const roundAt = roundRows[0].at - first.at;
    expect.soft(roundAt >= aheadLen + cardLen - 50 && roundAt <= aheadLen + cardLen + LATE_MS, `${where}：段 rounds が始まったのが ${roundAt}ms（段 ${aheadLen ? 'stakes' : 'card'} ${aheadLen + cardLen}ms のあとのはず）`).toBe(true);
  }
  if (koRows.length) {
    const koAt = koRows[0].at - first.at;
    const koWant = aheadLen + cardLen + n * p.wait.round + skillLen;
    expect.soft(koAt >= koWant - 50 && koAt <= koWant + LATE_MS, `${where}：段 ko が始まったのが ${koAt}ms（${koWant}ms のはず）`).toBe(true);
  }
  // 自動で進む試合は、演出が終わってから待ち時間 fight を数えて進む
  const left = log.find((x) => x.at > end.at && !(x.screen === 'fight' && x.term === term));
  if (!p.stop) {
    expect.soft(!!left, `${where}：fight から進まない`).toBe(true);
    if (left) {
      const stay = left.at - end.at;
      expect.soft(stay >= p.wait.fight - 50 && stay <= p.wait.fight + LATE_MS, `${where}：演出が終わってから進むまで ${stay}ms（待ち時間 fight ${p.wait.fight}ms から +${LATE_MS}ms 以内のはず）`).toBe(true);
      expect.soft(left.term, `${where}：fight のあと term`).toBe(term);
    }
  }
  return { end, left };
}

// F9 (1)：場面 round・ko の長さ（D-108 (3)：300/0・1000/0）。table() と同じ
test('fx fight timing', async ({ app, browser }) => {
  const net = await guard(browser);
  const read = () => browser.evaluate(() => {
    const t = globalThis.Dopa.ui.timing;
    return { reduced: t.reduced(), round: t.wait('round'), ko: t.wait('ko'), stakes: t.wait('stakes'), card: t.wait('card'), skill: t.wait('skill'), table: { round: t.table().round, ko: t.table().ko, stakes: t.table().stakes, card: t.table().card, skill: t.table().skill } };
  });
  await open(app, browser, 'screen=fight');
  const reduce = await read();
  await motion(browser);
  await open(app, browser, 'screen=fight');
  const full = await read();
  expect.soft({ reduce: reduce.reduced, full: full.reduced }, '動きを減らす設定か').toEqual({ reduce: true, full: false });
  expect.soft({ round: full.round, ko: full.ko }, '演出が動く設定の長さ').toEqual({ round: 300, ko: 1000 });
  expect.soft({ round: reduce.round, ko: reduce.ko }, '動きを減らす設定の長さ').toEqual({ round: 0, ko: 0 });
  // T-514 の2：大一番の予告の段 stakes は、演出が動く設定で 1400、動きを減らす設定で 0（出さない）
  // M6 の T-610：予告の重ねに対戦カードが入るので 1400 → 2200（src/ui/timing.js の stakes の説明。docs/backlog.md 宿題「PM（M6 の回35）」の待ち時間の表）
  expect.soft({ normal: full.stakes, reduced: reduce.stakes }, '段 stakes の長さ（T-514。M6 の T-610 で 2200）').toEqual({ normal: 2200, reduced: 0 });
  // M6 の T-610：対戦カードの段 card は 1800、必殺技のカットインの段 skill は 1000。どちらも動きを減らす設定では 0（出さない）
  expect.soft({ normal: full.card, reduced: reduce.card }, '段 card の長さ（T-610）').toEqual({ normal: 1800, reduced: 0 });
  expect.soft({ normal: full.skill, reduced: reduce.skill }, '段 skill の長さ（T-610）').toEqual({ normal: 1000, reduced: 0 });
  for (const name of ['round', 'ko', 'stakes', 'card', 'skill']) expect.soft({ normal: full[name], reduced: reduce[name] }, `${name}：wait と table() が同じ`).toEqual(full.table[name]);
  expect.soft([...(await problems(browser)), ...net]).toEqual([]);
});

// 狙った試合の期まで歩き、倍率 scale でスピンして、fight を出るまでの記録を返す
async function spinToFight(app, browser, want, scale) {
  await open(app, browser, FIGHT_FROM);
  const w = await walkTo(browser, want, WALK_TAPS);
  expect(w.ok, `狙った期（${want}）に着かない：${w.why}（通った画面 ${(w.passed || []).join('→')}）`).toBe(true);
  await setScale(browser, scale);
  const p = await peekFight(browser, { spin: true });
  await recordFight(browser);
  await browser.locator('#app [data-primary][data-action="spin"]').tap();
  const total = (p.wait.zone + p.wait.reels + p.wait.practice + p.wait.stakes + p.wait.card + p.rounds.length * p.wait.round + skillsMs(p) + p.wait.ko + p.wait.fight) * Math.max(scale, 1);
  const log = await waitLog(browser, (l) => { const i = l.findIndex((x) => x.screen === 'fight'); return i >= 0 && l.slice(i).some((x) => x.screen !== 'fight'); }, total + 5_000);
  return { p, log, w };
}

// F9 (1)・T-402 の完了条件1〜3・5：KO勝ちの期と判定勝ちの期（本物のエンジンで、スピンの前に読んだ fightResult で選ぶ）
// M6 の回18（T-610）：自分の必殺技が出る王座に挑まないプロの試合の期（skillFight。段 card → rounds → skill → rounds …）を足した
for (const [name, want] of [['ko-win', 'koWin'], ['decision', 'decision'], ['skill', 'skillFight']]) {
  test(`fx fight ${name}`, async ({ app, browser }) => {
    const net = await guard(browser);
    await motion(browser);
    const { p, log } = await spinToFight(app, browser, want, 1);
    // skillFight は勝ち負けを問わない（KO勝ちかは p のまま）。技の出た行があることを見る
    const koWant = want === 'koWin' ? true : want === 'decision' ? false : p.koWin;
    expect.soft({ reduced: p.reduced, pro: p.pro, stop: p.stop, koWin: p.koWin, many: p.rounds.length >= 2, card: !!p.card, skills: want === 'skillFight' ? p.skills.length > 0 : true }, `スピンの前（${p.term}期目。結果 ${p.result}）`).toEqual({
      reduced: false, pro: true, stop: false, koWin: koWant, many: true, card: !p.big, skills: true,
    });
    const got = checkFight(log, p, p.term + 1, `${p.term + 1}期目の試合（${p.result}・${p.rounds.length}R）`);
    const probs = await problems(browser);

    // 終わった .fi は、同じ期を演出なし（setScale(0)）で描いたものと同じ。演出なしでは data-fx も演出の目印も一度も立たない
    const off = await spinToFight(app, browser, want, 0);
    expect.soft({ term: off.p.term, result: off.p.result }, '演出なしで歩いた期').toEqual({ term: p.term, result: p.result });
    const offRows = off.log.filter((x) => x.screen === 'fight');
    expect.soft(offRows.length > 0 && offRows.every((x) => !x.fx && x.marks === 0 && !x.live && x.style === null && x.aheads === 0 && x.cards === 0 && x.cutins === 0), '演出なし（setScale(0)）で data-fx か演出の目印か予告・対戦カード・カットインの重ねが出た').toBe(true);
    const offHtml = offRows.length ? offRows[0].html : null;
    expect.soft(!!offRows.length && offRows[0].auto, '演出なしの fight に data-auto がない（進行が描いた画面のはず）').toBe(true);
    expect.soft(!!(got && got.end && got.end.html) && got.end.html === offHtml, '演出が終わった .fi が、演出なしの .fi と違う').toBe(true);
    expect.soft([...probs, ...(await problems(browser)), ...net]).toEqual([]);
  });
}

// 見本の data を、ページの中で game.proceed(data, { screen: 'fight' }) に渡して進行で描く（flow fight proceed と同じ形）。
// 記録は proceed で描き直したときから（見本の画面の1件は入れない。描いた最初から見る）
async function proceedFight(app, browser, preset, scale) {
  await open(app, browser, `screen=fight${preset ? `&preset=${preset}` : ''}`);
  await setScale(browser, scale);
  const p = await peekFight(browser, { spin: false });
  await recordFight(browser, { first: false });
  await browser.evaluate(() => {
    const g = globalThis.Dopa.ui.game;
    g.proceed(g.current(), { screen: 'fight' });
    return true;
  });
  return p;
}

// T-402 の完了条件1・2：fight の見本（draft.fx のないもの）を進行で描くと、光るのは KO勝ちだけ。アマの大会には演出がない
// T-514（M5 の回14）：大一番の見本 fight:promote-win（勝てば昇格。自動で進む）・fight:big-loss（王座戦の負け。止まる）と、
// 負けられない一戦の fight:pinch（大一番でない）を足した。段 stakes が大一番だけに出て、ほかの試合には出ないことを両方の側で見る
const FIGHT_DATA = [null, 'amateur', 'ko-loss', 'title-win', 'defense', 'ko-win', 'promote-win', 'big-loss', 'pinch'];
test('fx fight results', async ({ app, browser }) => {
  const net = await guard(browser);
  await motion(browser);
  const probs = [];
  const seen = { koWin: 0, other: 0, big: 0, bigAuto: 0, notBig: 0 };
  for (const preset of FIGHT_DATA) {
    const label = preset ? `fight:${preset}` : 'fight';
    const p = await proceedFight(app, browser, preset, 1);
    const total = p.wait.stakes + p.wait.card + p.rounds.length * p.wait.round + skillsMs(p) + p.wait.ko + p.wait.belt + p.wait.defended + p.wait.fight;
    // 自動で進む試合は fight を出るまで、王座に挑む試合（止まる）は演出が終わるまで待つ
    const log = await waitLog(browser, (l) => (p.stop ? l.some((x) => x.fx) && !l[l.length - 1].fx : l.some((x) => x.screen !== 'fight')), total + 5_000);
    if (!p.pro) {
      const f = log.filter((x) => x.screen === 'fight');
      expect.soft(f.length > 0 && f.every((x) => !x.fx && x.marks === 0 && !x.live), `${label}：アマの大会で data-fx か演出の目印が立った`).toBe(true);
    } else {
      checkFight(log, p, p.term, `${label}（${p.result}・${p.rounds.length}R${p.big ? '・大一番' : ''}）`);
      seen[p.koWin ? 'koWin' : 'other']++;
      seen[p.big ? 'big' : 'notBig']++;
      if (p.big && !p.stop) seen.bigAuto++;
    }
    probs.push(...(await problems(browser)).map((x) => `${label}：${x}`));
  }
  // 光る試合と光らない試合の両方を見ている（KO負けの ko-loss は光らない側）
  expect.soft(seen.koWin > 0 && seen.other > 0, `光る・光らないの両方を見ていない（${JSON.stringify(seen)}）`).toBe(true);
  // 大一番（段 stakes あり）とそうでない試合の両方、大一番のうち自動で進む試合（昇格のかかった試合）を見ている（T-514 の2・9）
  expect.soft(seen.big > 0 && seen.notBig > 0 && seen.bigAuto > 0, `大一番・大一番でない・自動で進む大一番を見ていない（${JSON.stringify(seen)}）`).toBe(true);
  expect.soft([...probs, ...net]).toEqual([]);
});

// F9 (2)・T-402 の完了条件3：演出の途中で「次へ」を押したとき
test('fx fight tap', async ({ app, browser }) => {
  const net = await guard(browser);
  await motion(browser);
  const probs = [];
  const tapNext = () => browser.locator('#app [data-primary][data-action="next"]').tap();
  const moves = (log) => {
    const out = [];
    for (const x of log) {
      const name = `${x.screen}@${x.term}`;
      if (out[out.length - 1] !== name) out.push(name);
    }
    return out;
  };

  // (a) 王座に挑まない試合（fight：既定の見本。6回戦の判定勝ち）：段 rounds の途中で押すと、すぐ次の画面へ（term はそのまま）。二重に進まない
  {
    const p = await proceedFight(app, browser, null, 2);
    // M6 の T-610：ふつうのプロの試合は段 card のあとに段 rounds（待つ上限に段 card の長さを足す）
    const mid = await waitLog(browser, (l) => { const x = l[l.length - 1]; return x.fx === 'rounds' && x.shown.length >= 2; }, cardMs(p) + 5_000);
    const m = mid[mid.length - 1];
    expect.soft({ fx: m.fx, mid: m.shown.length >= 2 && m.shown.length < p.rounds.length, stop: m.stop }, 'fight：段 rounds の途中').toEqual({ fx: 'rounds', mid: true, stop: false });
    await tapNext();
    await pause(p.rounds.length * p.wait.round + p.wait.fight + 500);
    const all = await readLog(browser);
    const t = afterTap(all, await readTaps(browser));
    const away = t.away;
    // 押した時刻（click がページに届いた時刻）から測る。段に入った時刻から測ると、テストが段を見つけて押すまでの時間
    // （ブラウザとの往復。WebKit で重いときに数百ミリ秒）が入り、すぐ進んだかを測れない（T-403 の検証の回で直した。1回 503ms で落ちた）
    expect.soft(t.fxAtTap, 'fight：押した時の段').toBe('rounds');
    expect.soft(t.ms !== null && t.ms < p.wait.round, `fight：段 rounds の途中で押してから次の画面まで ${t.ms ?? '-'}ms（段に入ってから ${away ? away.at - m.at : '-'}ms。すぐ進んでいない）`).toBe(true);
    expect.soft(moves(all), 'fight：段 rounds の途中で押してからの移り変わり（1回だけ）').toEqual([`fight@${p.term}`, `${away ? away.screen : '?'}@${p.term}`]);
    probs.push(...(await problems(browser)));
  }

  // (b) 王座に挑まない試合（fight:ko-win）：段 ko の途中で押すと、すぐ次の画面へ
  {
    const p = await proceedFight(app, browser, 'ko-win', 1);
    expect.soft({ koWin: p.koWin, stop: p.stop }, 'fight:ko-win の data').toEqual({ koWin: true, stop: false });
    const mid = await waitLog(browser, (l) => l[l.length - 1].fx === 'ko', cardMs(p) + p.rounds.length * p.wait.round + skillsMs(p) + 5_000); // M6：段 card・skill の分も待つ
    const m = mid[mid.length - 1];
    expect.soft({ fx: m.fx, flash: m.flash }, 'fight:ko-win：段 ko の途中').toEqual({ fx: 'ko', flash: ['result:ko'] });
    await tapNext();
    await pause(p.wait.ko + p.wait.fight + 500);
    const all = await readLog(browser);
    const t = afterTap(all, await readTaps(browser));
    const away = t.away;
    expect.soft(t.fxAtTap, 'fight:ko-win：押した時の段').toBe('ko');
    expect.soft(t.ms !== null && t.ms < p.wait.ko / 2, `fight:ko-win：段 ko の途中で押してから次の画面まで ${t.ms ?? '-'}ms（段に入ってから ${away ? away.at - m.at : '-'}ms。すぐ進んでいない）`).toBe(true);
    console.log(`fx fight tap (b)：段 ko に入ってから押すまで ${t.at !== null ? t.at - m.at : '-'}ms、押してから次の画面まで ${t.ms ?? '-'}ms`);
    expect.soft(moves(all), 'fight:ko-win：段 ko の途中で押してからの移り変わり（1回だけ）').toEqual([`fight@${p.term}`, `${away ? away.screen : '?'}@${p.term}`]);
    probs.push(...(await problems(browser)));
  }

  // (c) 段 rounds の途中で、続けて2回 click しても1回だけ進む
  {
    const p = await proceedFight(app, browser, 'ko-win', 2);
    await waitLog(browser, (l) => l[l.length - 1].fx === 'rounds', cardMs(p) + 5_000); // M6：段 card のあとに段 rounds
    const twice = await browser.evaluate(() => {
      const g = globalThis.Dopa.ui.game;
      const b = document.querySelector('#app [data-primary][data-action="next"]');
      const before = g.current();
      b.click();
      const after = g.current();
      b.click();
      return { moved: before !== after, same: after === g.current(), screen: document.getElementById('app').getAttribute('data-screen') };
    });
    await pause(p.rounds.length * p.wait.round + p.wait.ko + p.wait.fight + 500); // p.wait は倍率2をかけた値
    const all = await readLog(browser);
    expect.soft(twice, '段 rounds の途中で続けて2回押したあと').toEqual({ moved: true, same: true, screen: all.find((x) => x.screen !== 'fight')?.screen ?? 'fight 以外' });
    expect.soft(moves(all).length, `段 rounds の途中で続けて2回押したあとの移り変わり ${moves(all).join(' → ')}`).toBe(2);
    probs.push(...(await problems(browser)));
  }

  // (d) 王座に挑む試合（fight:title-win。data-stop）：途中で押すと演出を終えた見た目にして data-fx を外すだけ。画面は移らず、
  //     待っても動かず（タイマーが残らない）、次の1回で進む。終えた見た目は、演出なし（setScale(0)）で描いた .fi と同じ
  {
    const off = await proceedFight(app, browser, 'title-win', 0);
    await pause(300);
    const offLog = await readLog(browser);
    const offFight = offLog.filter((x) => x.screen === 'fight');
    expect.soft(offFight.length > 0 && offFight.every((x) => !x.fx && x.marks === 0), 'fight:title-win（setScale(0)）で data-fx か演出の目印が出た').toBe(true);
    const offHtml = offFight.length ? offFight[offFight.length - 1].html : null;

    const p = await proceedFight(app, browser, 'title-win', 2);
    expect.soft({ stop: p.stop, term: p.term }, 'fight:title-win の data（王座に挑む試合）').toEqual({ stop: true, term: off.term });
    const mid = await waitLog(browser, (l) => { const x = l[l.length - 1]; return x.fx === 'rounds' && x.shown.length >= 2; }, p.wait.stakes + 5_000); // T-514：大一番は段 stakes のあとに段 rounds
    const m = mid[mid.length - 1];
    expect.soft({ fx: m.fx, stop: m.stop, auto: m.auto, live: m.live }, 'fight:title-win：段 rounds の途中').toEqual({ fx: 'rounds', stop: true, auto: false, live: true });
    await tapNext();
    await pause(100);
    const a1 = (await readLog(browser)).slice(-1)[0];
    expect.soft({ screen: a1.screen, term: a1.term, fx: a1.fx, marks: a1.marks, live: a1.live, style: a1.style, shown: a1.shown, flash: a1.flash, same: a1.html === offHtml }, 'fight:title-win：途中で押した直後（演出を終えた見た目）').toEqual({
      screen: 'fight', term: p.term, fx: null, marks: 0, live: false, style: null, shown: p.rounds, flash: [], same: true,
    });
    // 演出と待ち時間 fight を全部過ぎても動かない（演出のタイマーが残って data-fx が戻ったり、自動で進んだりしない）
    await pause(p.rounds.length * p.wait.round + p.wait.ko + p.wait.belt + p.wait.fight + 500); // p.wait は倍率2をかけた値。belt は T-407（場面のタイマーも残らない）
    const a2 = await readLog(browser);
    expect.soft(a2.filter((x) => x.at > a1.at).map((x) => `${x.screen}:${x.fx}`), 'fight:title-win：押したあと待つあいだに変わったもの').toEqual([]);
    await tapNext();
    await pause(300);
    const a3 = await readLog(browser);
    const away = a3.find((x) => x.screen !== 'fight');
    expect.soft({ screen: away ? away.screen : null, term: away ? away.term : null, moves: moves(a3).length }, 'fight:title-win：次の1回で進む').toEqual({ screen: 'titlechoice', term: p.term, moves: 2 });
    probs.push(...(await problems(browser)));
  }

  // (e) T-514 の2（F6）：王座に挑む試合（fight:title-win。大一番で止まる）で、予告の段 stakes の途中で押すと、演出を終えた見た目
  //     （setScale(0) で描いた .fi と同じ。予告の重ねも消える）にするだけで画面は移らず、待っても動かず、次の1回で titlechoice へ
  {
    const off = await proceedFight(app, browser, 'title-win', 0);
    await pause(300);
    const offFight = (await readLog(browser)).filter((x) => x.screen === 'fight');
    expect.soft(offFight.length > 0 && offFight.every((x) => !x.fx && x.marks === 0 && x.aheads === 0), 'fight:title-win（setScale(0)）で data-fx か予告の重ねが出た').toBe(true);
    const offHtml = offFight.length ? offFight[offFight.length - 1].html : null;

    const p = await proceedFight(app, browser, 'title-win', 1);
    expect.soft({ stop: p.stop, big: p.big, term: p.term }, 'fight:title-win の data（王座に挑む大一番）').toEqual({ stop: true, big: true, term: off.term });
    const mid = await waitLog(browser, (l) => l.length > 0 && l[l.length - 1].fx === 'stakes', 5_000);
    const m = mid[mid.length - 1];
    expect.soft({ fx: m.fx, stop: m.stop, auto: m.auto, live: m.live, aheads: m.aheads, shown: m.shown }, 'fight:title-win：段 stakes の途中').toEqual({ fx: 'stakes', stop: true, auto: false, live: true, aheads: 1, shown: [] });
    await tapNext();
    await pause(100);
    const a1 = (await readLog(browser)).slice(-1)[0];
    const taps = await readTaps(browser);
    const t = afterTap(await readLog(browser), taps);
    expect.soft(t.fxAtTap, 'fight:title-win：押した時の段').toBe('stakes');
    expect.soft({ screen: a1.screen, term: a1.term, fx: a1.fx, marks: a1.marks, live: a1.live, style: a1.style, aheads: a1.aheads, shown: a1.shown, same: a1.html === offHtml }, 'fight:title-win：段 stakes の途中で押した直後（演出を終えた見た目）').toEqual({
      screen: 'fight', term: p.term, fx: null, marks: 0, live: false, style: null, aheads: 0, shown: p.rounds, same: true,
    });
    await pause(p.wait.stakes + p.wait.card + skillsMs(p) + p.rounds.length * p.wait.round + p.wait.ko + p.wait.belt + p.wait.fight + 500);
    const a2 = await readLog(browser);
    expect.soft(a2.filter((x) => x.at > a1.at).map((x) => `${x.screen}:${x.fx}:${x.aheads}`), 'fight:title-win：段 stakes の途中で押したあと待つあいだに変わったもの').toEqual([]);
    await tapNext();
    await pause(300);
    const a3 = await readLog(browser);
    const away = a3.find((x) => x.screen !== 'fight');
    expect.soft({ screen: away ? away.screen : null, term: away ? away.term : null, moves: moves(a3).length }, 'fight:title-win：段 stakes の途中で押したあと、次の1回で進む').toEqual({ screen: 'titlechoice', term: p.term, moves: 2 });
    probs.push(...(await problems(browser)).map((x) => `fight:title-win（段 stakes）：${x}`));
  }

  // (f) T-514 の2・9（F6）：昇格のかかった試合（fight:promote-win。大一番で、自動で進む）で、段 stakes の途中で押すと、すぐ次の画面へ1回だけ
  //     （term はそのまま）。予告の重ねは移った先に残らない
  {
    const p = await proceedFight(app, browser, 'promote-win', 1);
    expect.soft({ stop: p.stop, big: p.big }, 'fight:promote-win の data（自動で進む大一番）').toEqual({ stop: false, big: true });
    const mid = await waitLog(browser, (l) => l.length > 0 && l[l.length - 1].fx === 'stakes', 5_000);
    const m = mid[mid.length - 1];
    expect.soft({ fx: m.fx, stop: m.stop, auto: m.auto, aheads: m.aheads }, 'fight:promote-win：段 stakes の途中').toEqual({ fx: 'stakes', stop: false, auto: true, aheads: 1 });
    await tapNext();
    await pause(p.wait.stakes + p.wait.card + skillsMs(p) + p.rounds.length * p.wait.round + p.wait.ko + p.wait.fight + 500);
    const all = await readLog(browser);
    const t = afterTap(all, await readTaps(browser));
    expect.soft(t.fxAtTap, 'fight:promote-win：押した時の段').toBe('stakes');
    expect.soft(t.ms !== null && t.ms < p.wait.stakes / 2, `fight:promote-win：段 stakes の途中で押してから次の画面まで ${t.ms ?? '-'}ms（すぐ進んでいない）`).toBe(true);
    expect.soft(moves(all), 'fight:promote-win：段 stakes の途中で押してからの移り変わり（1回だけ）').toEqual([`fight@${p.term}`, `${t.away ? t.away.screen : '?'}@${p.term}`]);
    expect.soft(await browser.evaluate(() => document.querySelectorAll('[data-fx-scene]').length), 'fight:promote-win：移った先に重ねが残った').toBe(0);
    probs.push(...(await problems(browser)).map((x) => `fight:promote-win（段 stakes）：${x}`));
  }
  expect.soft([...probs, ...net]).toEqual([]);
});

// F9 (3)：動きを減らす設定と setScale(0) では、進行が描いた試合でも data-fx が一度も立たない。どちらも同じ .fi
test('fx fight off', async ({ app, browser }) => {
  const net = await guard(browser);
  const probs = [];
  // T-514 の2：大一番（title-win・promote-win）でも、段 stakes と予告の重ねは一度も出ない
  // M6 の回19（【動き】）：対戦カードの見本 card と、自分の必殺技が出る見本 skill も。動きを減らす設定では、段 card の重ねも
  // カットインも一度も出ず、必殺技は行の中の字（[data-happen="skill"][data-side="own"] の札）だけ（企画書8節「試合の演出」）
  for (const preset of ['ko-win', null, 'title-win', 'promote-win', 'card', 'skill']) {
    const label = preset ? `fight:${preset}` : 'fight';
    const htmls = {};
    for (const mode of ['reduce', 'scale0']) {
      if (mode === 'scale0') await motion(browser);
      const p = await proceedFight(app, browser, preset, mode === 'scale0' ? 0 : 1);
      expect.soft({ reduced: p.reduced, round: p.wait.round, ko: p.wait.ko, stakes: p.wait.stakes, card: p.wait.card, skill: p.wait.skill }, `${label}（${mode}）の長さ`).toEqual({ reduced: mode === 'reduce', round: 0, ko: 0, stakes: 0, card: 0, skill: 0 });
      await pause(200);
      const f = (await readLog(browser)).filter((x) => x.screen === 'fight' && x.term === p.term);
      // M6 の T-610：段 card の対戦カードの重ねと、段 skill のカットインも一度も出ない
      expect.soft(f.length > 0 && f.every((x) => !x.fx && x.marks === 0 && !x.live && x.style === null && x.aheads === 0 && x.cards === 0 && x.cutins === 0), `${label}（${mode}）：data-fx か演出の目印か予告・対戦カード・カットインの重ねが立った`).toBe(true);
      expect.soft(f.length ? f[0].shown : null, `${label}（${mode}）：最初から全部の行が見えている`).toEqual(p.rounds);
      htmls[mode] = f.length ? f[0].html : null;
      // 対戦カードの段を出さなくても、カード（両者の名前・下馬評）は試合の画面の中に1つ出ている（段が短いだけで、カードは省かない）
      // 自動で進む試合は読むころには次の画面にいるので、記録した最初の .fi（html）から読む
      const cardIn = await browser.evaluate((html) => {
        const box = document.createElement('template');
        box.innerHTML = html || '';
        const mc = box.content.querySelectorAll('[data-match-card]');
        const name = mc.length === 1 ? mc[0].querySelector('[data-mc-side="opponent"] [data-mc-name]') : null;
        return { count: mc.length, opponent: name ? name.textContent.trim() : null };
      }, htmls[mode]);
      expect.soft(cardIn, `${label}（${mode}）：試合の画面の中の対戦カード`).toEqual({ count: 1, opponent: (p.card || p.ahead || {}).opponent });
      if (mode === 'reduce' && preset === 'skill') {
        // 必殺技の行：カットインは出ず、その行に技の札（名前は config.skills の label）がある
        const want = p.skills.map((x) => ({ row: x.row, keys: x.keys.slice(0, 1) }));
        const got = await browser.evaluate((html) => {
          const C = globalThis.Dopa.config;
          const box = document.createElement('template');
          box.innerHTML = html || '';
          return Array.from(box.content.querySelectorAll('[data-round]')).map((n) => {
            const tags = Array.from(n.querySelectorAll('[data-happen="skill"][data-side="own"]'));
            return { row: Number(n.getAttribute('data-round')), keys: tags.map((t) => t.getAttribute('data-skill')), ok: tags.every((t) => { const k = C.skills.find((x) => x.key === t.getAttribute('data-skill')); return !!k && t.textContent.trim() === k.label; }) };
          }).filter((x) => x.keys.length);
        }, htmls[mode]);
        expect.soft(want.length > 0, `${label}：見本に自分の必殺技が出る行がない`).toBe(true);
        expect.soft(got, `${label}（${mode}）：必殺技は行の中の字だけ（技の札と名前）`).toEqual(want.map((x) => ({ ...x, ok: true })));
      }
      probs.push(...(await problems(browser)).map((x) => `${label}（${mode}）：${x}`));
    }
    // 新しいページを開くたびに emulateMedia は残るので、次の見本のために動きを減らす設定へ戻す
    await browser.emulateMedia({ reducedMotion: 'reduce' });
    expect.soft(!!htmls.reduce && htmls.reduce === htmls.scale0, `${label}：動きを減らす設定と setScale(0) の .fi が違う`).toBe(true);
  }
  expect.soft([...probs, ...net]).toEqual([]);
});

// ================================================================================================
// T-422 試合の演出のあいだ、帯を試合前の値で描く（D-109・D-110。docs/backlog.md M4 の T-422 の完了条件1〜6、docs/api.md 7節 E35）
// ================================================================================================
// (1) fx fight band decision・fx fight band ko-win：シード1のタイトルから主ボタンだけで歩き、王座に挑まないプロの試合の判定勝ち・KO勝ちの期
//     （fx fight decision・ko-win と同じ期）を演出が動く設定（倍率1）でスピンする。戦績が試合の前と後で違うこと（前提）を確かめ、
//     fight の段 rounds（data-fx="rounds"）のあいだは帯に data-band-before があり、戦績・KO の数・順位の札・距離の段階が
//     fightResult.beforeFight（E35）の値、段 ko と演出の終わりのあとは data-band-before がなく view（試合のあと）の値。
//     帯の値は試合前 → 試合後の1回だけ変わり、戻らない。fight と、試合のある期の practice の止まったリール（.pr[data-step="stopped"] で、
//     その期の fightResult に beforeFight がある。T-423）の外に data-band-before は立たない（T-423 の検証の回で、D-111 (2)・D-115 の仕様の
//     変更に合わせて「fight の外（practice など）に立たない」から書き直した。試合のある期の practice の止まったリールでは、ちょうど1つ）
// (2) fx fight band title-win：王座に挑む試合（config.career.titles の fight）で勝つ期。シードは node tests/e2e/seeds/search.mjs の
//     「寄り道できるシード」の retire（勇退）の列の先頭のシード1（retire は王座を持って titlechoice に着いたときだけできるので、その列の
//     シードは主ボタンだけの道で王座に挑んで勝つ。シード1は T-402 の FIGHT_FROM と同じで、最初の王座戦〔国内王座〕が22期目・
//     主ボタン39回目の7回戦の TKO勝ち。試合の前は1位〔順位の札〕・指名挑戦者、あとは王座あり〔順位の札なし〕・王者。T-422 の検証の回で
//     確かめた）。段 rounds のあいだ data-distance が試合前の段階で「王者」（view の段階）でなく、順位の札も試合前のまま、
//     決着のあと（段 ko・演出の終わり）は view の値（「王者」、順位の札なし）。止まる画面なので、演出が終わっても画面は移らない
// (3) fx fight band tap：演出の途中で押したとき。王座に挑む試合（見本 fight:title-win の data を進行で描く）は、段 rounds の途中で押すと
//     data-fx と一緒に data-band-before が外れて帯が試合後の値になり、画面は移らず、待っても戻らない。自動で進む試合（見本 fight の
//     data）は、段 rounds の途中で押すと次の画面へ移り、移る前の fight（外れた .fi）の帯はもう試合後の値で data-band-before がない
// (3) fx fight band off：動きを減らす設定と setScale(0) では、進行が描いた試合でも data-band-before が一度も立たず、帯は試合後の値
// (4) fx fight band presets：?screen=fight&preset=rounds は帯に data-band-before が立ったまま（試合前の値。演出と待ち時間を全部過ぎても
//     変わらない）。ほかの fight の見本には立たない（帯は view の値）
// (5) いまの flow・fx のテストは変えずに通す（walkTo に王座に挑んで勝つ期の探し方 titleWin を足しただけ。ほかの探し方は変えていない）

// 帯の値の見方（テストの側で書く。画面の言葉の表を写さない）：戦績・KO は文の中の数だけ、順位は data-ranking、距離の段階は文
// 帯の値（beforeFight か view の career・progress）から、帯に出るはずのものを作る。順位の札は「ランカーで王座がないとき」、
// KO の数は「勝ちがあるとき」（docs/api.md 9節の fight の目印・企画書8節）
function bandWant(v) {
  const c = (v && v.career) || {};
  const r = c.record || {};
  return {
    record: [r.w || 0, r.l || 0, r.d || 0],
    ko: r.w ? [r.ko || 0] : null,
    ranking: c.ranked && !c.title && c.ranking > 0 ? c.ranking : null,
    distance: (v && v.progress && v.progress.stage) || null,
  };
}
const bandVals = (b) => (b ? { record: b.record, ko: b.ko, ranking: b.ranking, distance: b.distance } : null);

// 帯の移り変わりを、ページの中で時刻つきで全部記録し始める（recordFight と同じ作り。window.__dopaBand に書く）。
// first が偽なら、いまの画面を記録せず、次に #app が変わったときから記録する
const recordBand = (browser, { first = true } = {}) => browser.evaluate((first) => {
  const D = globalThis.Dopa;
  const app = document.getElementById('app');
  const nums = (n) => (n ? (n.textContent.match(/\d+/g) || []).map(Number) : null);
  // root の中の帯を読む（root は .fi。外れた .fi でも読める）
  const bandOf = (root) => {
    const all = root.querySelectorAll('[data-band]');
    if (all.length !== 1) return { count: all.length };
    const n = all[0];
    const rk = n.querySelector('[data-ranking]');
    const dist = n.querySelector('[data-distance]');
    return {
      count: 1,
      before: n.hasAttribute('data-band-before'),
      record: nums(n.querySelector('[data-record]')),
      ko: nums(n.querySelector('[data-ko]')),
      ranking: rk ? Number(rk.getAttribute('data-ranking')) : null,
      rankingText: nums(rk),
      distance: dist ? dist.textContent : null,
    };
  };
  window.__bandOf = bandOf;
  const log = [];
  const t0 = performance.now();
  const note = () => {
    // 時刻は記録の入口でとる（下の測り＝getBoundingClientRect・elementFromPoint・outerHTML は、描いたばかりの画面では配置の計算を
    // 起こし、WebKit で 30〜70ms かかることがある。測り終えてからとると、その回だけ遅れ、段の始まりが早く見えた。M6 の回22c）
    const seen = performance.now();
    const screen = app.getAttribute('data-screen');
    const cur = D.ui.game.current();
    const fi = screen === 'fight' ? app.querySelector('.fi[data-fight]') : null;
    const pr = screen === 'practice' ? app.querySelector('.pr[data-step]') : null;
    const s = {
      screen,
      term: cur && cur.view && cur.view.boxer ? cur.view.boxer.term : null,
      fx: fi ? fi.getAttribute('data-fx') : null,
      shown: fi ? fi.querySelectorAll('[data-round]:not([data-fx-pending])').length : 0,
      anyBefore: document.querySelectorAll('[data-band-before]').length,
      band: fi ? bandOf(fi) : null,
      // T-423 の検証の回で足した：試合のある期の practice の止まったリール（.pr[data-step="stopped"] で、いまの data のその期の
      // fightResult に beforeFight〔E35〕がある）か。ここでは帯に data-band-before が立つ（D-111 (2)・D-115）
      prFight: !!(pr && pr.getAttribute('data-step') === 'stopped' && cur && (cur.events || []).some((e) => e.type === 'fightResult' && e.beforeFight)),
    };
    const key = JSON.stringify(s);
    const lastOne = log[log.length - 1];
    if (lastOne && lastOne.key === key) return;
    log.push({ ...s, key, at: Math.round(seen - t0) });
  };
  if (first) note();
  new MutationObserver(note).observe(app, { attributes: true, childList: true, subtree: true, characterData: true });
  window.__dopaBand = log;
  return true;
}, first);
const readBand = (browser) => browser.evaluate(() => (window.__dopaBand || []).map((x) => { const { key, ...rest } = x; return rest; }));
async function waitBand(browser, test, timeoutMs) {
  const until = Date.now() + timeoutMs;
  let log = await readBand(browser);
  while (!test(log) && Date.now() < until) {
    await pause(50);
    log = await readBand(browser);
  }
  return log;
}

// 試合の前と後の帯の値を読む。spin が真ならスピンの結果（エンジンの apply。状態は変わらない）、偽ならいまの画面の data から
const peekBand = (browser, { spin }) => browser.evaluate((useSpin) => {
  const D = globalThis.Dopa;
  const cur = D.ui.game.current();
  let evs = cur.events || [];
  let view = cur.view;
  if (useSpin) {
    const a = cur.actions.find((x) => x.type === 'spin');
    const r = D.engine.apply(cur.state, a);
    evs = r.events;
    view = D.engine.view(r.state);
  }
  const s = evs.find((e) => e.type === 'fightStarted') || null;
  const r = evs.find((e) => e.type === 'fightResult') || null;
  const row = r ? D.config.fight.results.find((x) => x.key === r.result) : null;
  const pick = (v) => (v ? JSON.parse(JSON.stringify({ career: v.career, progress: v.progress })) : null);
  const t = D.ui.timing;
  return {
    term: cur.view.boxer.term,
    pro: !!(s && s.opponent),
    stop: !!(s && D.config.career.titles.some((x) => x.fight === s.kind)),
    kind: s ? s.kind : null,
    result: r ? r.result : null,
    win: !!row && row.outcome === 'win',
    koWin: !!(s && s.opponent) && !!row && row.ko === true && row.outcome === 'win',
    rounds: evs.filter((e) => e.type === 'fightRound').length,
    hasBefore: !!(r && r.beforeFight),
    before: pick(r && r.beforeFight),
    after: pick(view),
    big: !!(s && s.opponent && s.big), // T-514：大一番（段 stakes がある）
    // M6 の T-610：段 card（大一番でないプロの試合の対戦カード）と段 skill（自分の必殺技が出た行。peekFight と同じ作り）
    hasCard: !!(s && s.opponent && s.card),
    card: s && s.opponent && !s.big && s.card ? { kind: s.kind, opponent: s.opponent.name } : null,
    skills: evs.filter((e) => e.type === 'fightRound').map((e, i) => ({ row: i + 1, keys: (e.happenings || []).filter((h) => h.key === 'skill' && h.side === 'own').map((h) => h.skill) })).filter((x) => x.keys.length),
    reduced: t.reduced(),
    wait: { reels: t.wait('reels'), zone: t.wait('zone'), practice: t.wait('practice'), round: t.wait('round'), ko: t.wait('ko'), belt: t.wait('belt'), defended: t.wait('defended'), fight: t.wait('fight'), stakes: t.wait('stakes'), card: t.wait('card'), skill: t.wait('skill') },
  };
}, spin);

// 決着を出す前の段（帯が試合前の値の段）：大一番の予告の段 stakes（T-514 の9）と段 rounds（T-422）
// M6 の T-610：段 card（対戦カード）と段 skill（カットイン）も決着を伏せている段なので、帯は試合前の値（screen-fight.js の show の hidden）
const BEFORE_STAGES = ['stakes', 'card', 'rounds', 'skill'];

// 帯の記録を、T-422 の完了条件1・6 に照らす。p は peekBand。term は fight の期。
// 段 stakes・rounds のあいだは試合前の値と目印、それ以外（段 ko・演出の終わりのあと）は試合後の値で目印なし
function checkBand(log, p, term, where) {
  const before = bandWant(p.before);
  const after = bandWant(p.after);
  const fights = log.filter((x) => x.screen === 'fight' && x.term === term);
  expect.soft(fights.length > 0, `${where}：fight が出ていない`).toBe(true);
  if (!fights.length) return null;
  expect.soft(fights[0].fx, `${where}：fight を描いた最初の段（大一番 ${p.big}・対戦カード ${!!p.card}）`).toBe(firstStage(p));
  expect.soft(fights.some((x) => x.fx === 'stakes'), `${where}：段 stakes が出たか（大一番 ${p.big}）`).toBe(p.big);
  expect.soft(fights.some((x) => x.fx === 'card'), `${where}：段 card が出たか（大一番でないプロの試合 ${!!p.card}）`).toBe(!!p.card);
  const bad = [];
  for (const x of fights) {
    const inRounds = BEFORE_STAGES.includes(x.fx);
    const want = inRounds ? before : after;
    if (!x.band || x.band.count !== 1) { bad.push(`${x.at}ms：帯が ${x.band ? x.band.count : 0} 本`); continue; }
    if (x.band.before !== inRounds) bad.push(`${x.at}ms（段 ${x.fx}）：data-band-before が ${x.band.before}（${inRounds} のはず）`);
    if (JSON.stringify(bandVals(x.band)) !== JSON.stringify(want)) bad.push(`${x.at}ms（段 ${x.fx}）：帯が ${JSON.stringify(bandVals(x.band))}（${inRounds ? '試合前' : '試合後'}の ${JSON.stringify(want)} のはず）`);
    if (x.band.ranking !== null && JSON.stringify(x.band.rankingText) !== JSON.stringify([x.band.ranking])) bad.push(`${x.at}ms：順位の札の文 ${x.band.rankingText} と data-ranking ${x.band.ranking} が違う`);
    if (x.anyBefore !== (x.band.before ? 1 : 0)) bad.push(`${x.at}ms：ページの data-band-before が ${x.anyBefore} 個`);
  }
  expect.soft(bad, `${where}：帯の値と目印`).toEqual([]);
  // 帯は試合前 → 試合後の1回だけ変わる（戻らない）。段 rounds と、そのあと（段 ko か演出の終わり）の両方を見ている
  const seq = [];
  for (const x of fights) if (x.band && seq[seq.length - 1] !== x.band.before) seq.push(x.band.before);
  expect.soft(seq, `${where}：帯の目印 data-band-before の移り変わり`).toEqual([true, false]);
  // fight と、試合のある期の practice の止まったリールの外には立たない（D-111 (2)・D-115 で仕様が変わったので、T-423 の検証の回で
  // 「fight の外には立たない」から書き直した）。試合のある期の practice の止まったリールでは、ページの data-band-before はちょうど1つ（練習の帯）
  const outside = log.filter((x) => x.screen !== 'fight' && !x.prFight && x.anyBefore);
  expect.soft(outside.map((x) => `${x.at}ms ${x.screen}`), `${where}：fight と試合のある期の practice の止まったリールの外の data-band-before`).toEqual([]);
  const prRows = log.filter((x) => x.prFight);
  expect.soft(prRows.filter((x) => x.anyBefore !== 1).map((x) => `${x.at}ms ${x.screen}：${x.anyBefore} 個`), `${where}：試合のある期の practice の止まったリールの data-band-before（1つのはず）`).toEqual([]);
  return { fights, before, after };
}

// 狙った試合の期まで歩き、倍率 scale でスピンして、帯の記録を返す。止まる画面（王座に挑む試合）は演出が終わるまで、ほかは fight を出るまで待つ
async function spinToBand(app, browser, want, scale) {
  await open(app, browser, FIGHT_FROM);
  const w = await walkTo(browser, want, WALK_TAPS);
  expect(w.ok, `狙った期（${want}）に着かない：${w.why}（通った画面 ${(w.passed || []).join('→')}）`).toBe(true);
  await setScale(browser, scale);
  const p = await peekBand(browser, { spin: true });
  await recordBand(browser);
  await browser.locator('#app [data-primary][data-action="spin"]').tap();
  const total = (p.wait.zone + p.wait.reels + p.wait.practice + p.wait.stakes + p.wait.card + skillsMs(p) + p.rounds * p.wait.round + p.wait.ko + p.wait.belt + p.wait.defended + p.wait.fight) * Math.max(scale, 1);
  const log = await waitBand(browser, (l) => {
    const i = l.findIndex((x) => x.screen === 'fight');
    if (i < 0) return false;
    const f = l.slice(i);
    return p.stop ? f.some((x) => x.fx) && !f[f.length - 1].fx : f.some((x) => x.screen !== 'fight');
  }, total + 5_000);
  return { p, log, w };
}

// T-422 の【動き】(1)：戦績の変わるプロの試合（王座に挑まない）。判定勝ち（段 rounds だけ）と KO勝ち（段 rounds → ko）
for (const [name, want] of [['decision', 'decision'], ['ko-win', 'koWin']]) {
  test(`fx fight band ${name}`, async ({ app, browser }) => {
    const net = await guard(browser);
    await motion(browser);
    const { p, log } = await spinToBand(app, browser, want, 1);
    expect.soft({ reduced: p.reduced, pro: p.pro, stop: p.stop, koWin: p.koWin, hasBefore: p.hasBefore }, `スピンの前（${p.term}期目。結果 ${p.result}）`).toEqual({
      reduced: false, pro: true, stop: false, koWin: want === 'koWin', hasBefore: true,
    });
    // 前提：試合の前と後で戦績が違う（帯の値が変わるのが見える試合）
    expect.soft(JSON.stringify(bandWant(p.before).record) !== JSON.stringify(bandWant(p.after).record), `戦績が試合の前と後で同じ（${JSON.stringify(bandWant(p.before).record)}）`).toBe(true);
    const got = checkBand(log, p, p.term + 1, `${p.term + 1}期目の試合（${p.result}・${p.rounds}R）`);
    // KO勝ちは、段 ko に移った時に試合後の値になっている（決着を出す時）
    if (got && want === 'koWin') {
      const ko = got.fights.find((x) => x.fx === 'ko');
      expect.soft(ko ? { before: ko.band.before, vals: bandVals(ko.band) } : null, '段 ko に移った時の帯').toEqual({ before: false, vals: got.after });
    }
    expect.soft([...(await problems(browser)), ...net]).toEqual([]);
  });
}

// T-422 の【動き】(2)：王座に挑む試合で勝つ期（シード1の22期目の国内王座戦。上の (2) のわけ）
test('fx fight band title-win', async ({ app, browser }) => {
  const net = await guard(browser);
  await motion(browser);
  const { p, log } = await spinToBand(app, browser, 'titleWin', 1);
  const before = bandWant(p.before);
  const after = bandWant(p.after);
  expect.soft({ reduced: p.reduced, pro: p.pro, stop: p.stop, win: p.win, hasBefore: p.hasBefore, titleBefore: p.before && p.before.career.title, titleAfter: !!(p.after && p.after.career.title) }, `スピンの前（${p.term}期目。${p.kind}・結果 ${p.result}）`).toEqual({
    reduced: false, pro: true, stop: true, win: true, hasBefore: true, titleBefore: null, titleAfter: true,
  });
  // 前提：試合の前は順位の札があり、距離の段階が試合のあと（王座を獲った段階「王者」）と違う。試合のあとは順位の札がない
  expect.soft({ rankingBefore: before.ranking !== null, rankingAfter: after.ranking, sameDistance: before.distance === after.distance }, `帯の値（前 ${JSON.stringify(before)}・後 ${JSON.stringify(after)}）`).toEqual({
    rankingBefore: true, rankingAfter: null, sameDistance: false,
  });
  const got = checkBand(log, p, p.term + 1, `${p.term + 1}期目の王座戦（${p.result}・${p.rounds}R）`);
  if (got) {
    // 段 stakes（T-514 の9。王座戦は大一番）と段 rounds のあいだは「王者」（試合後の段階）を一度も出さない。決着のあとは出す
    const rounds = got.fights.filter((x) => BEFORE_STAGES.includes(x.fx));
    expect.soft(got.fights.some((x) => x.fx === 'stakes') && rounds.length > 0 && rounds.every((x) => x.band.distance === before.distance && x.band.distance !== after.distance && x.band.ranking === before.ranking), `段 stakes・rounds の距離の段階・順位の札（${[...new Set(rounds.map((x) => `${x.fx}:${x.band.distance}/${x.band.ranking}`))].join(',')}）`).toBe(true);
    const last = got.fights[got.fights.length - 1];
    expect.soft({ fx: last.fx, before: last.band.before, distance: last.band.distance, ranking: last.band.ranking }, '演出が終わったあと').toEqual({ fx: null, before: false, distance: after.distance, ranking: null });
    // 止まる画面：演出が終わっても、待ち時間 fight を過ぎても画面は移らず、帯も戻らない
    await pause(p.wait.fight + 500);
    const more = (await readBand(browser)).filter((x) => x.at > last.at);
    expect.soft(more.map((x) => `${x.screen}:${x.fx}:${x.band && x.band.before}`), '演出が終わったあと待つあいだに変わったもの').toEqual([]);
  }
  expect.soft([...(await problems(browser)), ...net]).toEqual([]);
});

// 見本の data を、進行で描き直す（proceedFight の帯の版。記録は proceed で描き直したときから）
async function proceedBand(app, browser, preset, scale) {
  await open(app, browser, `screen=fight${preset ? `&preset=${preset}` : ''}`);
  await setScale(browser, scale);
  const p = await peekBand(browser, { spin: false });
  await recordBand(browser, { first: false });
  await browser.evaluate(() => {
    const g = globalThis.Dopa.ui.game;
    g.proceed(g.current(), { screen: 'fight' });
    return true;
  });
  return p;
}

// T-422 の【動き】(3)：演出の途中で押したとき
test('fx fight band tap', async ({ app, browser }) => {
  const net = await guard(browser);
  await motion(browser);
  const probs = [];
  const tapNext = () => browser.locator('#app [data-primary][data-action="next"]').tap();
  const midRounds = (l) => { const x = l[l.length - 1]; return !!x && x.screen === 'fight' && x.fx === 'rounds' && x.shown >= 2; };

  // (a) 王座に挑む試合（fight:title-win の data。止まる画面）：段 rounds の途中で押すと、data-fx と一緒に data-band-before が外れ、
  //     帯が試合後の値になる。画面は移らず、待っても戻らない
  {
    const p = await proceedBand(app, browser, 'title-win', 2);
    const before = bandWant(p.before);
    const after = bandWant(p.after);
    expect.soft({ stop: p.stop, hasBefore: p.hasBefore, differ: JSON.stringify(before) !== JSON.stringify(after) }, 'fight:title-win の data').toEqual({ stop: true, hasBefore: true, differ: true });
    // T-514 の9：大一番の予告の段 stakes のあいだも帯は試合前の値
    const ahead = await waitBand(browser, (l) => { const x = l[l.length - 1]; return !!x && x.screen === 'fight' && x.fx === 'stakes'; }, 5_000);
    const s0 = ahead[ahead.length - 1];
    expect.soft({ fx: s0.fx, before: s0.band && s0.band.before, anyBefore: s0.anyBefore, vals: bandVals(s0.band) }, 'fight:title-win：段 stakes の帯').toEqual({ fx: 'stakes', before: true, anyBefore: 1, vals: before });
    const mid = await waitBand(browser, midRounds, p.wait.stakes + 5_000);
    const m = mid[mid.length - 1];
    expect.soft({ fx: m.fx, before: m.band && m.band.before, vals: bandVals(m.band) }, 'fight:title-win：段 rounds の途中の帯').toEqual({ fx: 'rounds', before: true, vals: before });
    await tapNext();
    await pause(100);
    const a1 = (await readBand(browser)).slice(-1)[0];
    expect.soft({ screen: a1.screen, term: a1.term, fx: a1.fx, before: a1.band && a1.band.before, anyBefore: a1.anyBefore, vals: bandVals(a1.band) }, 'fight:title-win：途中で押した直後').toEqual({
      screen: 'fight', term: p.term, fx: null, before: false, anyBefore: 0, vals: after,
    });
    await pause(p.wait.stakes + p.wait.card + skillsMs(p) + p.rounds * p.wait.round + p.wait.ko + p.wait.belt + p.wait.fight + 500); // p.wait は倍率2をかけた値。belt は T-407、stakes は T-514
    const a2 = (await readBand(browser)).filter((x) => x.at > a1.at);
    expect.soft(a2.map((x) => `${x.screen}:${x.fx}:${x.band && x.band.before}`), 'fight:title-win：押したあと待つあいだに変わったもの').toEqual([]);
    probs.push(...(await problems(browser)).map((x) => `fight:title-win：${x}`));
  }

  // (b) 自動で進む試合（fight の data。6回戦の判定勝ち）：段 rounds の途中で押すと次の画面へ移る。移る前に帯は試合後の値になり、
  //     data-band-before は外れている（外れた .fi で見る）。移った先にも立たない
  {
    const p = await proceedBand(app, browser, null, 2);
    const before = bandWant(p.before);
    const after = bandWant(p.after);
    expect.soft({ stop: p.stop, hasBefore: p.hasBefore, differ: JSON.stringify(before) !== JSON.stringify(after) }, 'fight の data').toEqual({ stop: false, hasBefore: true, differ: true });
    const mid = await waitBand(browser, midRounds, 5_000);
    const m = mid[mid.length - 1];
    expect.soft({ fx: m.fx, before: m.band && m.band.before, vals: bandVals(m.band) }, 'fight：段 rounds の途中の帯').toEqual({ fx: 'rounds', before: true, vals: before });
    await browser.evaluate(() => { window.__fiOld = document.querySelector('#app .fi[data-fight]'); return true; });
    await tapNext();
    await pause(300);
    const gone = await browser.evaluate(() => {
      const old = window.__fiOld;
      return {
        screen: document.getElementById('app').getAttribute('data-screen'),
        connected: old.isConnected,
        fx: old.getAttribute('data-fx'),
        band: window.__bandOf(old),
        anyBefore: document.querySelectorAll('[data-band-before]').length,
      };
    });
    expect.soft({ moved: gone.screen !== 'fight', connected: gone.connected, fx: gone.fx, before: gone.band.before, vals: bandVals(gone.band), anyBefore: gone.anyBefore }, 'fight：途中で押して移ったあと（外れた .fi の帯）').toEqual({
      moved: true, connected: false, fx: null, before: false, vals: after, anyBefore: 0,
    });
    await pause(p.rounds * p.wait.round + p.wait.fight + 500);
    const all = await readBand(browser);
    expect.soft(all.filter((x) => x.screen !== 'fight' && x.anyBefore).map((x) => `${x.at}ms ${x.screen}`), 'fight：移った先の data-band-before').toEqual([]);
    probs.push(...(await problems(browser)).map((x) => `fight：${x}`));
  }
  expect.soft([...probs, ...net]).toEqual([]);
});

// T-422 の【動き】(3)：動きを減らす設定と setScale(0) では、進行が描いた試合でも data-band-before が一度も立たず、帯は試合後の値
test('fx fight band off', async ({ app, browser }) => {
  const net = await guard(browser);
  const probs = [];
  for (const preset of [null, 'ko-win', 'title-win']) {
    const label = preset ? `fight:${preset}` : 'fight';
    for (const mode of ['reduce', 'scale0']) {
      if (mode === 'scale0') await motion(browser);
      const p = await proceedBand(app, browser, preset, mode === 'scale0' ? 0 : 1);
      expect.soft({ reduced: p.reduced, round: p.wait.round, hasBefore: p.hasBefore }, `${label}（${mode}）`).toEqual({ reduced: mode === 'reduce', round: 0, hasBefore: true });
      await pause(200);
      const f = (await readBand(browser)).filter((x) => x.screen === 'fight' && x.term === p.term);
      expect.soft(f.length > 0, `${label}（${mode}）：fight が出ていない`).toBe(true);
      const bad = f.filter((x) => x.anyBefore || !x.band || x.band.before || JSON.stringify(bandVals(x.band)) !== JSON.stringify(bandWant(p.after)));
      expect.soft(bad.map((x) => `${x.at}ms：${JSON.stringify(x.band)}・data-band-before ${x.anyBefore} 個`), `${label}（${mode}）：試合後の値（${JSON.stringify(bandWant(p.after))}）でない帯か data-band-before`).toEqual([]);
      probs.push(...(await problems(browser)).map((x) => `${label}（${mode}）：${x}`));
    }
    await browser.emulateMedia({ reducedMotion: 'reduce' });
  }
  expect.soft([...probs, ...net]).toEqual([]);
});

// T-422 の【動き】(4)：?screen= の見本。fight:rounds は data-band-before が立ったまま（試合前の値）で動かない。ほかの fight の見本には立たない
test('fx fight band presets', async ({ app, browser }) => {
  const net = await guard(browser);
  await motion(browser);
  const targets = loadTargets().filter((t) => t.screen === 'fight');
  expect.soft(targets.map((t) => t.name), 'fight の見本に fight-rounds がある').toContain('fight-rounds');
  const bad = [];
  const probs = [];
  const read = () => browser.evaluate(() => {
    const fi = document.querySelector('#app .fi[data-fight]');
    const t = globalThis.Dopa.ui.timing;
    return {
      band: fi && window.__bandOf ? window.__bandOf(fi) : null,
      anyBefore: document.querySelectorAll('[data-band-before]').length,
      html: fi ? fi.querySelector('[data-band]').outerHTML : null,
      wait: Math.max(t.wait('stakes'), t.wait('card')) + (t.wait('round') + t.wait('skill')) * 12 + t.wait('ko') + t.wait('fight'),
    };
  });
  for (const t of targets) {
    await app.open(t.path.replace(/&selftest$/, ''));
    await waitReady(browser);
    const p = await peekBand(browser, { spin: false });
    await recordBand(browser); // __bandOf を入れる
    const a = await read();
    // 帯が試合前の値の見本：段 rounds の fight:rounds と、段 stakes の fight:stakes（T-514 の9。M5 の回14 で足した）。
    // M6 の T-610：段 card の fight:card と段 skill の fight:skill も、決着を伏せている段なので試合前の値（BEFORE_STAGES）
    const isRounds = ['fight-rounds', 'fight-stakes', 'fight-card', 'fight-skill'].includes(t.name);
    const want = bandWant(isRounds ? p.before : p.after);
    if (!a.band || a.band.before !== isRounds) bad.push(`${t.name}：data-band-before が ${a.band && a.band.before}（${isRounds} のはず）`);
    if (a.anyBefore !== (isRounds ? 1 : 0)) bad.push(`${t.name}：ページの data-band-before が ${a.anyBefore} 個`);
    if (JSON.stringify(bandVals(a.band)) !== JSON.stringify(want)) bad.push(`${t.name}：帯が ${JSON.stringify(bandVals(a.band))}（${isRounds ? '試合前' : '試合後'}の ${JSON.stringify(want)} のはず）`);
    if (isRounds) {
      if (JSON.stringify(bandWant(p.before)) === JSON.stringify(bandWant(p.after))) bad.push(`${t.name}：試合の前と後で帯の値が同じ`);
      // 演出と待ち時間を全部過ぎても変わらない（K3）
      await pause(a.wait + 300);
      const b = await read();
      if (b.html !== a.html) bad.push(`${t.name}：待つと帯が変わる`);
    }
    probs.push(...(await problems(browser)).map((x) => `${t.name}：${x}`));
  }
  expect.soft(bad, 'fight の見本の帯').toEqual([]);
  expect.soft([...probs, ...net]).toEqual([]);
});

// ================================================================================================
// T-407 王座戦の勝利（ベルト）と防衛の成功の演出（場面 belt・defended。D-113・D-114）
// ================================================================================================
// docs/backlog.md M4 の F1〜F9 と T-407 の完了条件1〜5・8。シードはどれも T-402・T-422 と同じ FIGHT_FROM（シード1）。
// node でエンジンを主ボタンだけの道で歩かせて（tests/e2e/seeds/primary.mjs の walk と同じ道）王座のイベントで分けると、シード1は
// 1人の現役のうちに、王座戦の TKO勝ち（22期目・7R）→ 防衛戦で王座を失う（24期目・12Rの判定負け）→ 王座戦の判定勝ち（25期目・12R）
// → 防衛戦の TKO勝ち（26期目・12R。1度目）→ 防衛戦の判定勝ち（28期目・12R。3度目）が、主ボタン66回以内（WALK_TAPS の中）にそろう。
// 1つのシードで5つの期を見るので、どの期も同じ選手の道の上にある（探し直すときは walkTo の PRED を見る）。
// (1) fx fight scene timing：wait('belt')・wait('defended') が、演出が動く設定で 2400・1400、動きを減らす設定で 0（D-114 (1)）。table() と同じ
// (1) fx fight scene title-win-ko・title-win-decision・defended-ko・defended-decision：その期まで歩き、演出が動く設定（倍率1）でスピンする。
//     .fi の data-fx は rounds →（KO・TKO勝ちだけ）ko → belt（王座戦）か defended（防衛戦）→ なし の順（D-113）。重ね（[data-fx-scene]）は
//     ページの中に、段 belt・defended のあいだだけ1つ（ほかの段と終わったあとは0）。重ねのあいだは行が全部見え、結果の箱が出ていて、
//     KO の光（data-fx-flash）は消えている（光と重ならない）。重ねの中身：ベルトは王座の名前（titleWon.titleLabel・data-scene-title）・
//     階級名・ベルトの絵（data-belt-art の SVG）、防衛は「N度目の防衛」（titleDefended.defenses）・王座の名前・相手の呼び方
//     （config.fight.kinds の defense の opponentLabel）と相手の名前。主ボタンと帯は重ねの上で押せる・見える（elementFromPoint）。
//     長さ：ko は 行の数×round、場面は その＋ko、終わりは その＋場面。style の CSS 変数は4つ（--fx-round・--fx-ko・--fx-belt・--fx-defended）。
//     帯（完了条件5・8）：段 rounds のあいだは data-band-before で試合前の値（王座戦は「王者」でない）、ko・belt・defended と終わりは試合後の値。
//     王座戦は止まる画面なので、場面が終わっても、待ち時間 fight を過ぎても画面は移らない。防衛戦は場面が終わってから待ち時間 fight を
//     数えて自動で進む。終わった .fi は、同じ期を setScale(0) で描いたものと同じ
// (1) fx fight scene title-lost：防衛戦で王座を失う期（titleLost）は、段は rounds だけで、重ねが一度も出ない
// (2) fx fight scene tap：王座戦（見本 fight:title-win の data を進行で描く）は、段 belt の途中で押すと演出を終えた見た目
//     （setScale(0) で描いた .fi と同じ）にして重ねを外すだけで、画面は移らず、待っても動かず、次の1回で titlechoice へ。
//     段 belt の途中で続けて3回 click しても、進むのは1回だけ（1回目で演出を終え、2回目で進み、3回目は何もしない）。
//     防衛戦（シード1の28期目を本物の道で）は、段 defended の途中で押すとすぐ次の画面へ1回だけ進み、view.boxer.term はスピンの1つだけ
//     進む。段 defended の途中で続けて2回 click しても1回だけ（見本 fight:defense の data）
// (2) fx fight scene tap ko（T-407 の検証の回の引き継ぎで足した）：KO・TKO で勝つ王座戦・防衛戦で、場面の前の段 ko の途中で押したとき。
//     王座戦は演出を終えた見た目にするだけで、あとからベルトの重ねが出ない。防衛戦はすぐ次へ1回だけ進み、防衛の重ねが出ない
// (3) fx fight scene off：動きを減らす設定と setScale(0) では、王座戦・防衛戦（見本 fight:title-win・fight:defense の data）を進行で
//     描いても data-fx も重ねも一度も出ない。どちらも同じ .fi
// (4) fx fight scene presets：見本 fight:belt・fight:defended は data-fx が段の名前のまま、重ねが1つ立っている（動かないことは、FX_PRESETS に
//     足したので fx presets が、演出と待ち時間を全部過ぎても #app が変わらないことで見る）。重ねの中身は見本の data のイベントと同じで、
//     主ボタンと帯は重ねの上。ほかの fight の見本には重ねがない

// fight の重ねと帯を、ページの中で時刻つきで全部記録し始める（recordFight と同じ作り。同じ window.__dopaFx に書くので readLog・waitLog が使える）
const recordScene = (browser, { first = true } = {}) => browser.evaluate(({ MARKS, first }) => {
  const D = globalThis.Dopa;
  const app = document.getElementById('app');
  const nums = (n) => (n ? (n.textContent.match(/\d+/g) || []).map(Number) : null);
  const bandOf = (root) => {
    const all = root.querySelectorAll('[data-band]');
    if (all.length !== 1) return { count: all.length };
    const n = all[0];
    const rk = n.querySelector('[data-ranking]');
    const dist = n.querySelector('[data-distance]');
    return {
      count: 1,
      before: n.hasAttribute('data-band-before'),
      record: nums(n.querySelector('[data-record]')),
      ko: nums(n.querySelector('[data-ko]')),
      ranking: rk ? Number(rk.getAttribute('data-ranking')) : null,
      distance: dist ? dist.textContent : null,
    };
  };
  // 要素の真ん中で、いちばん上に見えているのがその要素（かその中）か
  const onTop = (n) => {
    if (!n) return null;
    const r = n.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !!e && (e === n || n.contains(e));
  };
  const sceneOf = (sc) => {
    if (!sc) return null;
    const one = (sel) => sc.querySelector(sel);
    const text = (sel) => (one(sel) ? one(sel).textContent : null);
    const r = sc.getBoundingClientRect();
    return {
      stage: sc.getAttribute('data-fx-scene'),
      title: one('[data-scene-title]') ? one('[data-scene-title]').getAttribute('data-scene-title') : null,
      titleText: text('[data-scene-title]'),
      cls: text('[data-scene-class]'),
      defenses: one('[data-scene-defenses]') ? one('[data-scene-defenses]').getAttribute('data-scene-defenses') : null,
      count: text('[data-scene-defenses]'),
      role: text('[data-scene-opponent-role]'),
      opponent: text('[data-scene-opponent]'),
      art: sc.querySelectorAll('[data-belt-art] svg').length,
      inView: r.width > 0 && r.height > 0 && r.left >= -1 && r.right <= innerWidth + 1,
    };
  };
  const log = [];
  const t0 = performance.now();
  const note = () => {
    // 時刻は記録の入口でとる（下の測り＝getBoundingClientRect・elementFromPoint・outerHTML は、描いたばかりの画面では配置の計算を
    // 起こし、WebKit で 30〜70ms かかることがある。測り終えてからとると、その回だけ遅れ、段の始まりが早く見えた。M6 の回22c）
    const seen = performance.now();
    const screen = app.getAttribute('data-screen');
    const cur = D.ui.game.current();
    const fi = screen === 'fight' ? app.querySelector('.fi[data-fight]') : null;
    const q = (sel) => (fi ? Array.from(fi.querySelectorAll(sel)) : []);
    const s = {
      screen,
      term: cur && cur.view && cur.view.boxer ? cur.view.boxer.term : null,
      fx: fi ? fi.getAttribute('data-fx') : null,
      marks: fi ? fi.querySelectorAll(MARKS).length + (fi.matches(MARKS) ? 1 : 0) : 0,
      live: !!(fi && fi.hasAttribute('data-fx-live')),
      auto: !!(fi && fi.hasAttribute('data-auto')),
      stop: !!(fi && fi.hasAttribute('data-stop')),
      style: fi ? fi.getAttribute('style') : null,
      shown: q('[data-round]:not([data-fx-pending])').length,
      held: q('[data-fx-pending]:not([data-round])').length,
      flash: q('[data-fx-flash]').map((n) => n.getAttribute('data-fx-flash')),
      // 王座の場面の重ね（belt・defended）と、大一番の予告の重ね（stakes。T-514）は分けて数える
      // 王座の場面の重ね（belt・defended）だけを数える。予告（stakes）と、M6 の T-610 の対戦カード（card）・カットイン（skill）の重ねは別に数える
      scenes: document.querySelectorAll('[data-fx-scene]:not([data-fx-scene="stakes"]):not([data-fx-scene="card"]):not([data-fx-scene="skill"])').length,
      scene: fi ? sceneOf(fi.querySelector('[data-fx-scene]:not([data-fx-scene="stakes"]):not([data-fx-scene="card"]):not([data-fx-scene="skill"])')) : null,
      cards: document.querySelectorAll('[data-fx-scene="card"]').length,
      cutins: document.querySelectorAll('[data-fx-scene="skill"]').length,
      aheads: document.querySelectorAll('[data-fx-scene="stakes"]').length,
      primaryOnTop: fi ? onTop(fi.querySelector('[data-primary]')) : null,
      bandOnTop: fi ? onTop(fi.querySelector('[data-band]')) : null,
      band: fi ? bandOf(fi) : null,
    };
    const key = JSON.stringify(s);
    const lastOne = log[log.length - 1];
    if (lastOne && lastOne.key === key) return;
    log.push({ ...s, key, at: Math.round(seen - t0), html: fi ? fi.outerHTML : null });
  };
  window.__sceneNote = note; // 段の途中で、変化を待たずにもう1件とる（重ねのアニメーションの途中の重なり方を見る）
  // 押した時刻（記録と同じ時計）。ページに click が届いた瞬間をとる（外から読んだ時刻だと、locator.tap の待ちのぶん遅れる。
  // T-407 の検証の回の引き継ぎで足した：防衛戦の「押してから次の画面まで」を、最後の記録の時刻から測っていて、tap の待ちで 508ms と出た）
  window.__sceneTaps = [];
  if (!window.__sceneTapHook) {
    window.__sceneTapHook = true;
    document.addEventListener('click', () => { if (window.__sceneT0 !== undefined) window.__sceneTaps.push(Math.round(performance.now() - window.__sceneT0)); }, true);
  }
  window.__sceneT0 = t0;
  if (first) note();
  new MutationObserver(note).observe(app, { attributes: true, childList: true, subtree: true, characterData: true });
  window.__dopaFx = log;
  return true;
}, { MARKS: FX_MARKS, first });

// いまの画面の data のイベント（spin が真ならスピンの結果。エンジンの apply で、状態は変わらない）から、王座の場面の事実と長さを読む。
// 場面があるかと、その段の名前は、テストの側でイベントから決める（titleWon なら belt、titleDefended なら defended、ほかはなし）
const peekScene = (browser, { spin }) => browser.evaluate((useSpin) => {
  const D = globalThis.Dopa;
  const cur = D.ui.game.current();
  let evs = cur.events || [];
  let view = cur.view;
  if (useSpin) {
    const a = cur.actions.find((x) => x.type === 'spin');
    const r = D.engine.apply(cur.state, a);
    evs = r.events;
    view = D.engine.view(r.state);
  }
  const ev = (type) => evs.find((e) => e.type === type) || null;
  const s = ev('fightStarted');
  const r = ev('fightResult');
  const row = r ? D.config.fight.results.find((x) => x.key === r.result) : null;
  const won = ev('titleWon');
  const defended = ev('titleDefended');
  const lost = ev('titleLost');
  const kind = s ? D.config.fight.kinds.find((k) => k.key === s.kind) : null;
  const pick = (v) => (v ? JSON.parse(JSON.stringify({ career: v.career, progress: v.progress })) : null);
  const t = D.ui.timing;
  return {
    screen: document.getElementById('app').getAttribute('data-screen'),
    term: cur.view.boxer.term,
    pro: !!(s && s.opponent),
    stop: !!(s && D.config.career.titles.some((x) => x.fight === s.kind)),
    kind: s ? s.kind : null,
    result: r ? r.result : null,
    koWin: !!(s && s.opponent) && !!row && row.ko === true && row.outcome === 'win',
    rounds: evs.filter((e) => e.type === 'fightRound').map((e) => e.round),
    won: won ? { title: won.title, titleLabel: won.titleLabel } : null,
    defended: defended ? { title: defended.title, titleLabel: defended.titleLabel, defenses: defended.defenses } : null,
    lost: lost ? { title: lost.title } : null,
    scene: won ? 'belt' : defended ? 'defended' : null,
    role: kind ? kind.opponentLabel : null,
    opponent: s && s.opponent ? s.opponent.name : null,
    weight: view && view.boxer ? view.boxer.weightClassLabel : null,
    before: pick(r && r.beforeFight),
    after: pick(view),
    big: !!(s && s.opponent && s.big), // T-514：大一番（段 stakes がある）
    // M6 の T-610：段 card（大一番でないプロの試合の対戦カード）と段 skill（自分の必殺技が出た行。peekFight と同じ作り）
    hasCard: !!(s && s.opponent && s.card),
    card: s && s.opponent && !s.big && s.card ? { kind: s.kind, opponent: s.opponent.name } : null,
    skills: evs.filter((e) => e.type === 'fightRound').map((e, i) => ({ row: i + 1, keys: (e.happenings || []).filter((h) => h.key === 'skill' && h.side === 'own').map((h) => h.skill) })).filter((x) => x.keys.length),
    reduced: t.reduced(),
    wait: { reels: t.wait('reels'), zone: t.wait('zone'), practice: t.wait('practice'), round: t.wait('round'), ko: t.wait('ko'), belt: t.wait('belt'), defended: t.wait('defended'), fight: t.wait('fight'), stakes: t.wait('stakes'), card: t.wait('card'), skill: t.wait('skill') },
  };
}, spin);

// 段の名前の並び（同じ段が続くものは1つに）
const stagesOf = (rows) => {
  const out = [];
  for (const x of rows) if (x.fx && out[out.length - 1] !== x.fx) out.push(x.fx);
  return out;
};
// 場面 belt・defended のどちらかの長さ（ないときは 0）
const sceneMs = (p) => (p.scene ? p.wait[p.scene] : 0);
// M6 の T-610：.fi の style の CSS 変数は7つ（fxStyleOf。--fx-card・--fx-skill が増えた）
const fxStyle = (p) => fxStyleOf(p);

// 重ねの中身として見えるべきもの（テストの側でイベントと config から作る）
function sceneWant(p) {
  if (p.scene === 'belt') return { stage: 'belt', title: p.won.title, titleText: p.won.titleLabel, cls: p.weight, defenses: null, count: null, role: null, opponent: null, art: 1, inView: true };
  return {
    stage: 'defended', title: p.defended.title, titleText: [p.weight, p.defended.titleLabel].filter(Boolean).join(' '), cls: null,
    defenses: String(p.defended.defenses), count: `${p.defended.defenses}度目の防衛`, role: p.role, opponent: `${p.role}${p.opponent}`, art: 1, inView: true,
  };
}

// 記録を、F9 (1) と T-407 の完了条件1・2・5・8 に照らす。p は peekScene。term は fight の期。返すのは演出が終わった直後の1件（end）など
function checkScene(log, p, term, where) {
  const fights = log.filter((x) => x.screen === 'fight' && x.term === term);
  expect.soft(fights.length > 0, `${where}：fight が出ていない`).toBe(true);
  if (!fights.length) return null;
  const n = p.rounds.length;
  const first = fights[0];
  const want = stageList(p); // M6 の T-610：（stakes か card →）rounds →（技の出た行ごとに skill → rounds）→ ko → 場面
  expect.soft(stagesOf(fights), `${where}：段の順（大一番 ${p.big}・対戦カード ${!!p.card}・技の出た行 ${(p.skills || []).map((x) => x.row).join(',') || 'なし'}・KO勝ち ${p.koWin}・場面 ${p.scene}）`).toEqual(want);
  expect.soft({ fx: first.fx, live: first.live, auto: first.auto, stop: first.stop, style: first.style, scenes: first.scenes, aheads: first.aheads, cards: first.cards }, `${where}：fight を描いた最初`).toEqual({
    fx: firstStage(p), live: true, auto: !p.stop, stop: p.stop, style: fxStyle(p), scenes: 0, aheads: p.big ? 1 : 0, cards: p.card ? 1 : 0,
  });
  const before = bandWant(p.before);
  const after = bandWant(p.after);
  const bad = [];
  for (const x of fights) {
    const on = !!p.scene && x.fx === p.scene;
    if (x.scenes !== (on ? 1 : 0)) bad.push(`${x.at}ms（段 ${x.fx}）：ページの重ね（data-fx-scene）が ${x.scenes} 個（${on ? 1 : 0} のはず）`);
    if (!on && x.scene) bad.push(`${x.at}ms（段 ${x.fx}）：.fi に重ね ${x.scene.stage} がある`);
    // 予告の重ね（T-514）は段 stakes のあいだだけ1つ（王座の場面の重ねと同時に出ない）
    if (x.aheads !== (x.fx === 'stakes' ? 1 : 0)) bad.push(`${x.at}ms（段 ${x.fx}）：予告の重ねが ${x.aheads} 個（${x.fx === 'stakes' ? 1 : 0} のはず）`);
    // M6 の T-610：対戦カードの重ねは段 card のあいだだけ、カットインは段 skill のあいだだけ1つ
    if (x.cards !== (x.fx === 'card' ? 1 : 0)) bad.push(`${x.at}ms（段 ${x.fx}）：対戦カードの重ねが ${x.cards} 個（${x.fx === 'card' ? 1 : 0} のはず）`);
    if (x.cutins !== (x.fx === 'skill' ? 1 : 0)) bad.push(`${x.at}ms（段 ${x.fx}）：カットインが ${x.cutins} 個（${x.fx === 'skill' ? 1 : 0} のはず）`);
    // 帯：決着を出す前の段 stakes（T-514 の9）・rounds だけ試合前の値（完了条件8）
    const inRounds = BEFORE_STAGES.includes(x.fx);
    const bw = inRounds ? before : after;
    if (!x.band || x.band.count !== 1) bad.push(`${x.at}ms：帯が ${x.band ? x.band.count : 0} 本`);
    else {
      if (x.band.before !== inRounds) bad.push(`${x.at}ms（段 ${x.fx}）：data-band-before が ${x.band.before}（${inRounds} のはず）`);
      if (JSON.stringify(bandVals(x.band)) !== JSON.stringify(bw)) bad.push(`${x.at}ms（段 ${x.fx}）：帯が ${JSON.stringify(bandVals(x.band))}（${inRounds ? '試合前' : '試合後'}の ${JSON.stringify(bw)} のはず）`);
    }
    // 主ボタンは、どの段でも押せる（重ねがかぶらない）
    if (x.primaryOnTop !== true) bad.push(`${x.at}ms（段 ${x.fx}）：主ボタンの真ん中に別の要素が重なっている`);
    if (x.bandOnTop !== true) bad.push(`${x.at}ms（段 ${x.fx}）：帯の真ん中に別の要素が重なっている`);
  }
  expect.soft(bad, `${where}：重ねと帯`).toEqual([]);
  // 帯は試合前 → 試合後の1回だけ変わる
  const seq = [];
  for (const x of fights) if (x.band && seq[seq.length - 1] !== x.band.before) seq.push(x.band.before);
  expect.soft(seq, `${where}：帯の目印 data-band-before の移り変わり`).toEqual([true, false]);
  // 場面の段：行は全部見え、結果は出ていて、光は消えている。中身はイベントと config のとおり
  const sceneRows = p.scene ? fights.filter((x) => x.fx === p.scene) : [];
  expect.soft(sceneRows.length > 0, `${where}：段 ${p.scene} が出たか`).toBe(!!p.scene);
  for (const x of sceneRows) {
    expect.soft({ shown: x.shown, held: x.held, flash: x.flash, live: x.live, auto: x.auto, scene: x.scene }, `${where}：段 ${p.scene}（${x.at}ms）`).toEqual({
      shown: n, held: 0, flash: [], live: true, auto: !p.stop, scene: sceneWant(p),
    });
  }
  // 終わり：data-fx が外れ、演出の目印・style・重ねが残らない
  const endIdx = fights.findIndex((x, i) => i > 0 && !x.fx && fights[i - 1].fx);
  const end = endIdx >= 0 ? fights[endIdx] : null;
  expect.soft(!!end, `${where}：data-fx が外れない`).toBe(true);
  if (!end) return null;
  expect.soft({ fx: end.fx, marks: end.marks, live: end.live, style: end.style, auto: end.auto, stop: end.stop, scenes: end.scenes, aheads: end.aheads, cards: end.cards, cutins: end.cutins, shown: end.shown }, `${where}：演出が終わった直後`).toEqual({
    fx: null, marks: 0, live: false, style: null, auto: !p.stop, stop: p.stop, scenes: 0, aheads: 0, cards: 0, cutins: 0, shown: n,
  });
  // 長さ：（大一番は段 rounds が stakes のあと）段 ko は 行の数×round、場面は その＋ko、終わりは その＋場面
  const startOf = (stage) => { const x = fights.find((r) => r.fx === stage); return x ? x.at - first.at : null; };
  const within = (ms, wantMs) => ms !== null && ms >= wantMs - 50 && ms <= wantMs + LATE_MS;
  if (p.big || p.card) expect.soft(within(startOf('rounds'), preMs(p)), `${where}：段 rounds が始まったのが ${startOf('rounds')}ms（段 ${p.big ? 'stakes' : 'card'} ${preMs(p)}ms のあとのはず）`).toBe(true);
  const koAt = preMs(p) + n * p.wait.round + skillsMs(p); // M6 の T-610：段 card と段 skill の分
  const sceneAt = koAt + (p.koWin ? p.wait.ko : 0);
  const total = sceneAt + sceneMs(p);
  if (p.koWin) expect.soft(within(startOf('ko'), koAt), `${where}：段 ko が始まったのが ${startOf('ko')}ms（${koAt}ms のはず）`).toBe(true);
  if (p.scene) expect.soft(within(startOf(p.scene), sceneAt), `${where}：段 ${p.scene} が始まったのが ${startOf(p.scene)}ms（${sceneAt}ms のはず）`).toBe(true);
  expect.soft(within(end.at - first.at, total), `${where}：演出の長さ ${end.at - first.at}ms（${preMs(p) ? `${preMs(p)}ms＋` : ''}${n}行×${p.wait.round}ms${skillsMs(p) ? `＋${skillsMs(p)}ms` : ''}${p.koWin ? `＋${p.wait.ko}ms` : ''}${p.scene ? `＋${sceneMs(p)}ms` : ''}＝${total}ms から +${LATE_MS}ms 以内のはず）`).toBe(true);
  // 自動で進む試合（防衛戦）は、演出が終わってから待ち時間 fight を数えて進む
  const left = log.find((x) => x.at > end.at && !(x.screen === 'fight' && x.term === term));
  if (!p.stop) {
    expect.soft(!!left, `${where}：fight から進まない`).toBe(true);
    if (left) {
      const stay = left.at - end.at;
      expect.soft(within(stay, p.wait.fight), `${where}：演出が終わってから進むまで ${stay}ms（待ち時間 fight ${p.wait.fight}ms から +${LATE_MS}ms 以内のはず）`).toBe(true);
      expect.soft(left.term, `${where}：fight のあと term`).toBe(term);
    }
  } else {
    expect.soft(left ? `${left.screen}@${left.term}` : null, `${where}：止まる画面なのに進んだ`).toBe(null);
  }
  return { end, left, fights };
}

// F9 (1)：場面 belt・defended の長さ（D-114 (1)：2400/0・1400/0）。table() と同じ
test('fx fight scene timing', async ({ app, browser }) => {
  const net = await guard(browser);
  const read = () => browser.evaluate(() => {
    const t = globalThis.Dopa.ui.timing;
    return { reduced: t.reduced(), belt: t.wait('belt'), defended: t.wait('defended'), table: { belt: t.table().belt, defended: t.table().defended } };
  });
  await open(app, browser, 'screen=fight');
  const reduce = await read();
  await motion(browser);
  await open(app, browser, 'screen=fight');
  const full = await read();
  expect.soft({ reduce: reduce.reduced, full: full.reduced }, '動きを減らす設定か').toEqual({ reduce: true, full: false });
  expect.soft({ belt: full.belt, defended: full.defended }, '演出が動く設定の長さ').toEqual({ belt: 2400, defended: 1400 });
  expect.soft({ belt: reduce.belt, defended: reduce.defended }, '動きを減らす設定の長さ').toEqual({ belt: 0, defended: 0 });
  for (const name of ['belt', 'defended']) expect.soft({ normal: full[name], reduced: reduce[name] }, `${name}：wait と table() が同じ`).toEqual(full.table[name]);
  expect.soft([...(await problems(browser)), ...net]).toEqual([]);
});

// 狙った期まで歩き、倍率 scale でスピンして、記録を返す。止まる画面（王座戦）は演出が終わるまで、ほかは fight を出るまで待つ
async function spinToScene(app, browser, want, scale) {
  await open(app, browser, FIGHT_FROM);
  const w = await walkTo(browser, want, WALK_TAPS);
  expect(w.ok, `狙った期（${want}）に着かない：${w.why}（通った画面 ${(w.passed || []).join('→')}）`).toBe(true);
  await setScale(browser, scale);
  const p = await peekScene(browser, { spin: true });
  await recordScene(browser);
  await browser.locator('#app [data-primary][data-action="spin"]').tap();
  const total = (p.wait.zone + p.wait.reels + p.wait.practice + p.wait.stakes + p.wait.card + skillsMs(p) + p.rounds.length * p.wait.round + p.wait.ko + sceneMs(p) + p.wait.fight) * Math.max(scale, 1);
  const log = await waitLog(browser, (l) => {
    const i = l.findIndex((x) => x.screen === 'fight');
    if (i < 0) return false;
    const f = l.slice(i);
    return p.stop ? f.some((x) => x.fx) && !f[f.length - 1].fx : f.some((x) => x.screen !== 'fight');
  }, total + 5_000);
  return { p, log, w };
}

// F9 (1)・T-407 の完了条件1・2・5・8：王座戦・防衛戦に勝つ期（KO・TKO勝ちと判定勝ち）。上の節の頭のわけで、どれもシード1
const SCENE_WALKS = [
  ['title-win-ko', 'titleWinKo', 'belt', true],
  ['title-win-decision', 'titleWinDecision', 'belt', false],
  ['defended-ko', 'defendKo', 'defended', true],
  ['defended-decision', 'defendDecision', 'defended', false],
];
for (const [name, want, stage, ko] of SCENE_WALKS) {
  test(`fx fight scene ${name}`, async ({ app, browser }) => {
    const net = await guard(browser);
    await motion(browser);
    const { p, log } = await spinToScene(app, browser, want, 1);
    const before = bandWant(p.before);
    const after = bandWant(p.after);
    expect.soft({ reduced: p.reduced, pro: p.pro, stop: p.stop, koWin: p.koWin, scene: p.scene, many: p.rounds.length >= 2, hasBefore: !!p.before }, `スピンの前（${p.term}期目。${p.kind}・結果 ${p.result}）`).toEqual({
      reduced: false, pro: true, stop: stage === 'belt', koWin: ko, scene: stage, many: true, hasBefore: true,
    });
    // 前提：帯の値が試合の前と後で違う（戦績は必ず変わる。王座戦は距離の段階も「王者」に変わり、順位の札がなくなる）
    expect.soft(JSON.stringify(before.record) !== JSON.stringify(after.record), `戦績が試合の前と後で同じ（${JSON.stringify(before.record)}）`).toBe(true);
    if (stage === 'belt') {
      expect.soft({ rankingBefore: before.ranking !== null, rankingAfter: after.ranking, changed: before.distance !== after.distance }, `王座戦の帯の値（前 ${JSON.stringify(before)}・後 ${JSON.stringify(after)}）`).toEqual({ rankingBefore: true, rankingAfter: null, changed: true });
    }
    const got = checkScene(log, p, p.term + 1, `${p.term + 1}期目の${p.kind}（${p.result}・${p.rounds.length}R）`);
    if (got && stage === 'belt') {
      // 段 stakes（T-514 の9）・rounds のあいだは「王者」（試合後の段階）を一度も出さない
      const rounds = got.fights.filter((x) => BEFORE_STAGES.includes(x.fx));
      expect.soft(rounds.length > 0 && rounds.every((x) => x.band && x.band.distance === before.distance && x.band.distance !== after.distance), `段 rounds の距離の段階（${[...new Set(rounds.map((x) => x.band && x.band.distance))].join(',')}）`).toBe(true);
      // 止まる画面：演出が終わっても、待ち時間 fight を過ぎても画面は移らない
      await pause(p.wait.fight + 500);
      const more = (await readLog(browser)).filter((x) => x.at > got.end.at);
      expect.soft(more.map((x) => `${x.screen}:${x.fx}:${x.scenes}`), '演出が終わったあと待つあいだに変わったもの').toEqual([]);
    }
    const probs = await problems(browser);

    // 終わった .fi は、同じ期を演出なし（setScale(0)）で描いたものと同じ。演出なしでは data-fx も重ねも一度も出ない
    const off = await spinToScene(app, browser, want, 0);
    expect.soft({ term: off.p.term, result: off.p.result }, '演出なしで歩いた期').toEqual({ term: p.term, result: p.result });
    const offRows = off.log.filter((x) => x.screen === 'fight');
    expect.soft(offRows.length > 0 && offRows.every((x) => !x.fx && x.marks === 0 && !x.live && x.style === null && x.scenes === 0 && x.aheads === 0), '演出なし（setScale(0)）で data-fx か重ねが出た').toBe(true);
    expect.soft(!!(got && got.end.html) && offRows.length > 0 && got.end.html === offRows[0].html, '演出が終わった .fi が、演出なしの .fi と違う').toBe(true);
    expect.soft([...probs, ...(await problems(browser)), ...net]).toEqual([]);
  });
}

// T-407 の完了条件1：王座を失う期（防衛戦の負け。titleLost）は、光らせず、重ねを一度も出さない
test('fx fight scene title-lost', async ({ app, browser }) => {
  const net = await guard(browser);
  await motion(browser);
  const { p, log } = await spinToScene(app, browser, 'titleLost', 1);
  expect.soft({ reduced: p.reduced, pro: p.pro, kind: p.kind, lost: !!p.lost, scene: p.scene, koWin: p.koWin }, `スピンの前（${p.term}期目。結果 ${p.result}）`).toEqual({
    reduced: false, pro: true, kind: 'defense', lost: true, scene: null, koWin: false,
  });
  const got = checkScene(log, p, p.term + 1, `${p.term + 1}期目の防衛戦（${p.result}・${p.rounds.length}R。王座を失う）`);
  if (got) expect.soft(got.fights.filter((x) => x.scenes || x.flash.length).map((x) => `${x.at}ms ${x.fx}`), '重ねか光が出た').toEqual([]);
  expect.soft([...(await problems(browser)), ...net]).toEqual([]);
});

// F9 (2)・T-407 の完了条件3：場面の途中で「次へ」を押したとき
test('fx fight scene tap', async ({ app, browser }) => {
  const net = await guard(browser);
  await motion(browser);
  const probs = [];
  const tapNext = () => browser.locator('#app [data-primary][data-action="next"]').tap();
  const moves = (log) => {
    const out = [];
    for (const x of log) {
      const name = `${x.screen}@${x.term}`;
      if (out[out.length - 1] !== name) out.push(name);
    }
    return out;
  };
  // 見本の data を進行で描き直す（proceedFight の重ねの版。記録は proceed で描き直したときから）
  const proceed = async (preset, scale) => {
    await open(app, browser, `screen=fight&preset=${preset}`);
    await setScale(browser, scale);
    const p = await peekScene(browser, { spin: false });
    await recordScene(browser, { first: false });
    await browser.evaluate(() => {
      const g = globalThis.Dopa.ui.game;
      g.proceed(g.current(), { screen: 'fight' });
      return true;
    });
    return p;
  };
  // 場面の段に入ってから、その長さの3分の1ほど待ち（重ねのアニメーションの途中）、もう1件とって返す
  const midScene = async (p) => {
    const until = p.wait.zone + p.wait.reels + p.wait.practice + p.wait.stakes + p.wait.card + skillsMs(p) + p.rounds.length * p.wait.round + p.wait.ko + 5_000; // スピンからでも足りる長さ（stakes は T-514）
    await waitLog(browser, (l) => l.length > 0 && l[l.length - 1].fx === p.scene, until);
    await pause(Math.round(sceneMs(p) / 3));
    await browser.evaluate(() => { window.__sceneNote(); return true; });
    const l = await readLog(browser);
    return l[l.length - 1];
  };

  // (a) 王座戦（fight:title-win の data。止まる画面）：段 belt の途中で押すと、演出を終えた見た目にして重ねを外すだけ。画面は移らず、
  //     待っても動かず、次の1回で titlechoice へ。終えた見た目は、演出なし（setScale(0)）で描いた .fi と同じ
  {
    await proceed('title-win', 0);
    await pause(300);
    const offFight = (await readLog(browser)).filter((x) => x.screen === 'fight');
    expect.soft(offFight.length > 0 && offFight.every((x) => !x.fx && x.marks === 0 && x.scenes === 0), 'fight:title-win（setScale(0)）で data-fx か重ねが出た').toBe(true);
    const offHtml = offFight.length ? offFight[offFight.length - 1].html : null;

    const p = await proceed('title-win', 1);
    expect.soft({ stop: p.stop, scene: p.scene, koWin: p.koWin }, 'fight:title-win の data（王座戦の TKO勝ち）').toEqual({ stop: true, scene: 'belt', koWin: true });
    const m = await midScene(p);
    expect.soft({ fx: m.fx, scenes: m.scenes, stage: m.scene && m.scene.stage, primaryOnTop: m.primaryOnTop, bandOnTop: m.bandOnTop, stop: m.stop }, 'fight:title-win：段 belt の途中').toEqual({
      fx: 'belt', scenes: 1, stage: 'belt', primaryOnTop: true, bandOnTop: true, stop: true,
    });
    await tapNext();
    await pause(100);
    const a1 = (await readLog(browser)).slice(-1)[0];
    expect.soft({ screen: a1.screen, term: a1.term, fx: a1.fx, marks: a1.marks, live: a1.live, style: a1.style, scenes: a1.scenes, same: a1.html === offHtml }, 'fight:title-win：段 belt の途中で押した直後（演出を終えた見た目）').toEqual({
      screen: 'fight', term: p.term, fx: null, marks: 0, live: false, style: null, scenes: 0, same: true,
    });
    // 場面の残りと待ち時間 fight を全部過ぎても動かない（タイマーが残って重ねが戻ったり、自動で進んだりしない）
    await pause(sceneMs(p) + p.wait.fight + 500);
    const a2 = await readLog(browser);
    expect.soft(a2.filter((x) => x.at > a1.at).map((x) => `${x.screen}:${x.fx}:${x.scenes}`), 'fight:title-win：押したあと待つあいだに変わったもの').toEqual([]);
    await tapNext();
    await pause(300);
    const a3 = await readLog(browser);
    const away = a3.find((x) => x.screen !== 'fight');
    expect.soft({ screen: away ? away.screen : null, term: away ? away.term : null, moves: moves(a3) }, 'fight:title-win：次の1回で進む').toEqual({ screen: 'titlechoice', term: p.term, moves: [`fight@${p.term}`, `titlechoice@${p.term}`] });
    probs.push(...(await problems(browser)).map((x) => `fight:title-win：${x}`));
  }

  // (b) 王座戦：段 belt の途中で、ページの中で続けて3回 click しても、進むのは1回だけ（1回目で演出を終え、2回目で titlechoice へ）
  {
    const p = await proceed('title-win', 1);
    await midScene(p);
    const clicks = await browser.evaluate(() => {
      const g = globalThis.Dopa.ui.game;
      const app = document.getElementById('app');
      const b = app.querySelector('[data-primary][data-action="next"]');
      const at = () => ({ screen: app.getAttribute('data-screen'), fx: (app.querySelector('.fi') || { getAttribute: () => null }).getAttribute('data-fx'), scenes: document.querySelectorAll('[data-fx-scene]').length });
      const c0 = g.current();
      b.click();
      const s1 = at();
      const c1 = g.current();
      b.click();
      const s2 = at();
      const c2 = g.current();
      b.click();
      const c3 = g.current();
      return { s1, s2, firstStays: c0 === c1, secondMoves: c1 !== c2, thirdSame: c2 === c3, s3: at() };
    });
    expect.soft(clicks, 'fight:title-win：段 belt の途中で続けて3回 click').toEqual({
      s1: { screen: 'fight', fx: null, scenes: 0 }, s2: { screen: 'titlechoice', fx: null, scenes: 0 }, firstStays: true, secondMoves: true, thirdSame: true, s3: { screen: 'titlechoice', fx: null, scenes: 0 },
    });
    await pause(sceneMs(p) + p.wait.fight + 500);
    const all = await readLog(browser);
    expect.soft(moves(all), 'fight:title-win：3回 click したあとの移り変わり（1回だけ）').toEqual([`fight@${p.term}`, `titlechoice@${p.term}`]);
    probs.push(...(await problems(browser)).map((x) => `fight:title-win（3回）：${x}`));
  }

  // (c) 防衛戦（本物の道。シード1の28期目の判定勝ち。自動で進む画面）：段 defended の途中で押すと、すぐ次の画面へ1回だけ。
  //     view.boxer.term はスピンの1つだけ進む（fight と次の画面は同じ期）
  {
    await open(app, browser, FIGHT_FROM);
    const w = await walkTo(browser, 'defendDecision', WALK_TAPS);
    expect(w.ok, `狙った期（defendDecision）に着かない：${w.why}`).toBe(true);
    await setScale(browser, 1);
    const p = await peekScene(browser, { spin: true });
    expect.soft({ stop: p.stop, scene: p.scene }, `防衛戦の期（${p.term + 1}期目。${p.result}）`).toEqual({ stop: false, scene: 'defended' });
    await recordScene(browser);
    await browser.locator('#app [data-primary][data-action="spin"]').tap();
    const m = await midScene(p);
    expect.soft({ screen: m.screen, term: m.term, fx: m.fx, scenes: m.scenes, primaryOnTop: m.primaryOnTop, bandOnTop: m.bandOnTop, auto: m.auto }, '防衛戦：段 defended の途中').toEqual({
      screen: 'fight', term: p.term + 1, fx: 'defended', scenes: 1, primaryOnTop: true, bandOnTop: true, auto: true,
    });
    const markAt = (await readLog(browser)).slice(-1)[0].at;
    await tapNext();
    await pause(sceneMs(p) + p.wait.fight + 500);
    const all = await readLog(browser);
    const tapAt = (await browser.evaluate(() => window.__sceneTaps.slice())).find((ms) => ms >= markAt); // 段の途中で押した時刻（ページに click が届いた時）
    expect.soft(tapAt !== undefined, '押した時刻がとれない').toBe(true);
    const away = all.find((x) => x.at >= tapAt && x.screen !== 'fight');
    expect.soft(!!away && away.at - tapAt < sceneMs(p) / 2, `防衛戦：段 defended の途中で押してから次の画面まで ${away ? away.at - tapAt : '-'}ms（すぐ進んでいない）`).toBe(true);
    // スピンで期が1つ進み（止まったリールから）、そのあとは同じ期のまま（押して1回だけ移る）
    expect.soft(moves(all), '防衛戦：スピンから、段 defended の途中で押したあとまでの移り変わり（1回だけ進む）').toEqual([`practice@${p.term}`, `practice@${p.term + 1}`, `fight@${p.term + 1}`, `${away ? away.screen : '?'}@${p.term + 1}`]);
    expect.soft(all.filter((x) => x.screen !== 'fight' && x.scenes).length, '防衛戦：移った先に重ねが残った').toBe(0);
    probs.push(...(await problems(browser)).map((x) => `防衛戦：${x}`));
  }

  // (d) 防衛戦（fight:defense の data）：段 defended の途中で、続けて2回 click しても1回だけ進む
  {
    const p = await proceed('defense', 1);
    expect.soft({ stop: p.stop, scene: p.scene }, 'fight:defense の data').toEqual({ stop: false, scene: 'defended' });
    await midScene(p);
    const twice = await browser.evaluate(() => {
      const g = globalThis.Dopa.ui.game;
      const b = document.querySelector('#app [data-primary][data-action="next"]');
      const before = g.current();
      b.click();
      const after = g.current();
      b.click();
      return { moved: before !== after, same: after === g.current(), screen: document.getElementById('app').getAttribute('data-screen'), scenes: document.querySelectorAll('[data-fx-scene]').length };
    });
    await pause(sceneMs(p) + p.wait.fight + 500);
    const all = await readLog(browser);
    const away = all.find((x) => x.screen !== 'fight');
    expect.soft(twice, 'fight:defense：段 defended の途中で続けて2回 click したあと').toEqual({ moved: true, same: true, screen: away ? away.screen : 'fight 以外', scenes: 0 });
    expect.soft(moves(all), 'fight:defense：2回 click したあとの移り変わり（1回だけ）').toEqual([`fight@${p.term}`, `${away ? away.screen : '?'}@${p.term}`]);
    probs.push(...(await problems(browser)).map((x) => `fight:defense：${x}`));
  }
  expect.soft([...probs, ...net]).toEqual([]);
});

// F9 (2)・T-407 の完了条件2・3（T-407 の検証の回の引き継ぎで足した）：KO・TKO で勝った王座戦・防衛戦で、場面の前の段 ko の途中で押したとき。
// 場面のタイマーは段 ko のあいだに待っているので、押したあとにベルト・防衛の重ねが遅れて出てこないことを見る。倍率2で回す
// （段 ko が 2000ms。押すまでの待ちで段 ko を過ぎないように）。押した時刻は、ページに click が届いた時（recordScene の __sceneTaps）。
// (a) 王座戦（fight:title-win の data。7R の TKO勝ち。止まる画面）：段 ko の途中で押すと、演出を終えた見た目（setScale(0) で描いた .fi と同じ）に
//     するだけで画面は移らず、ko・belt・fight の長さを全部過ぎても重ねが一度も出ず動かない。次の1回で titlechoice へ
// (b) 防衛戦（本物の道。シード1の防衛戦の TKO勝ちの期〔walkTo の defendKo〕。自動で進む画面）：段 ko の途中で押すと、すぐ次の画面へ1回だけ進み、
//     そのあと重ねがどこにも出ない
test('fx fight scene tap ko', async ({ app, browser }) => {
  const net = await guard(browser);
  await motion(browser);
  const probs = [];
  const tapNext = () => browser.locator('#app [data-primary][data-action="next"]').tap();
  const moves = (log) => {
    const out = [];
    for (const x of log) {
      const name = `${x.screen}@${x.term}`;
      if (out[out.length - 1] !== name) out.push(name);
    }
    return out;
  };
  const proceed = async (preset, scale) => {
    await open(app, browser, `screen=fight&preset=${preset}`);
    await setScale(browser, scale);
    const p = await peekScene(browser, { spin: false });
    await recordScene(browser, { first: false });
    await browser.evaluate(() => {
      const g = globalThis.Dopa.ui.game;
      g.proceed(g.current(), { screen: 'fight' });
      return true;
    });
    return p;
  };
  // 段 ko に入ってから、その長さの3分の1ほど待ち、もう1件とって返す
  const midKo = async (p) => {
    const until = p.wait.zone + p.wait.reels + p.wait.practice + p.wait.stakes + p.wait.card + skillsMs(p) + p.rounds.length * p.wait.round + 5_000; // stakes は T-514
    await waitLog(browser, (l) => l.length > 0 && l[l.length - 1].fx === 'ko', until);
    await pause(Math.round(p.wait.ko / 3));
    await browser.evaluate(() => { window.__sceneNote(); return true; });
    const l = await readLog(browser);
    return l[l.length - 1];
  };

  // (a) 王座戦：段 ko の途中で押す
  {
    await proceed('title-win', 0);
    await pause(300);
    const offFight = (await readLog(browser)).filter((x) => x.screen === 'fight');
    const offHtml = offFight.length ? offFight[offFight.length - 1].html : null;

    const p = await proceed('title-win', 2); // 倍率2（p.wait は倍率をかけた値）。段 ko のあいだに確実に押せるように
    expect.soft({ stop: p.stop, scene: p.scene, koWin: p.koWin }, 'fight:title-win の data（王座戦の TKO勝ち）').toEqual({ stop: true, scene: 'belt', koWin: true });
    const m = await midKo(p);
    expect.soft({ fx: m.fx, scenes: m.scenes, flash: m.flash, stop: m.stop }, 'fight:title-win：段 ko の途中').toEqual({ fx: 'ko', scenes: 0, flash: ['ko'], stop: true });
    await tapNext();
    await pause(100);
    const a1 = (await readLog(browser)).slice(-1)[0];
    expect.soft({ screen: a1.screen, term: a1.term, fx: a1.fx, marks: a1.marks, live: a1.live, style: a1.style, scenes: a1.scenes, same: !!offHtml && a1.html === offHtml }, 'fight:title-win：段 ko の途中で押した直後（演出を終えた見た目）').toEqual({
      screen: 'fight', term: p.term, fx: null, marks: 0, live: false, style: null, scenes: 0, same: true,
    });
    await pause(p.wait.ko + sceneMs(p) + p.wait.fight + 500);
    const a2 = await readLog(browser);
    expect.soft(a2.filter((x) => x.at > a1.at).map((x) => `${x.screen}:${x.fx}:${x.scenes}`), 'fight:title-win：段 ko の途中で押したあと待つあいだに変わったもの（ベルトが遅れて出ない）').toEqual([]);
    await tapNext();
    await pause(300);
    const a3 = await readLog(browser);
    const away = a3.find((x) => x.screen !== 'fight');
    expect.soft({ screen: away ? away.screen : null, moves: moves(a3) }, 'fight:title-win：段 ko の途中で押したあと、次の1回で進む').toEqual({ screen: 'titlechoice', moves: [`fight@${p.term}`, `titlechoice@${p.term}`] });
    expect.soft(a3.filter((x) => x.scenes).length, 'fight:title-win：段 ko の途中で押したあとに重ねが出た').toBe(0);
    probs.push(...(await problems(browser)).map((x) => `fight:title-win（段 ko）：${x}`));
  }

  // (b) 防衛戦の TKO勝ち（本物の道）：段 ko の途中で押す
  {
    await open(app, browser, FIGHT_FROM);
    const w = await walkTo(browser, 'defendKo', WALK_TAPS);
    expect(w.ok, `狙った期（defendKo）に着かない：${w.why}`).toBe(true);
    await setScale(browser, 2); // 倍率2（p.wait は倍率をかけた値）。段 ko のあいだに確実に押せるように
    const p = await peekScene(browser, { spin: true });
    expect.soft({ stop: p.stop, scene: p.scene, koWin: p.koWin }, `防衛戦の期（${p.term + 1}期目。${p.result}）`).toEqual({ stop: false, scene: 'defended', koWin: true });
    await recordScene(browser);
    await browser.locator('#app [data-primary][data-action="spin"]').tap();
    const m = await midKo(p);
    expect.soft({ screen: m.screen, term: m.term, fx: m.fx, scenes: m.scenes, auto: m.auto }, '防衛戦：段 ko の途中').toEqual({ screen: 'fight', term: p.term + 1, fx: 'ko', scenes: 0, auto: true });
    const markAt = (await readLog(browser)).slice(-1)[0].at;
    await tapNext();
    await pause(p.wait.ko + sceneMs(p) + p.wait.fight + 500);
    const all = await readLog(browser);
    const tapAt = (await browser.evaluate(() => window.__sceneTaps.slice())).find((ms) => ms >= markAt); // 段の途中で押した時刻（ページに click が届いた時）
    expect.soft(tapAt !== undefined, '押した時刻がとれない').toBe(true);
    const away = all.find((x) => x.at >= tapAt && x.screen !== 'fight');
    expect.soft(!!away && away.at - tapAt < p.wait.ko / 2, `防衛戦：段 ko の途中で押してから次の画面まで ${away ? away.at - tapAt : '-'}ms（すぐ進んでいない）`).toBe(true);
    expect.soft(moves(all), '防衛戦：スピンから、段 ko の途中で押したあとまでの移り変わり（1回だけ進む）').toEqual([`practice@${p.term}`, `practice@${p.term + 1}`, `fight@${p.term + 1}`, `${away ? away.screen : '?'}@${p.term + 1}`]);
    expect.soft(all.filter((x) => x.scenes).map((x) => `${x.at}ms ${x.screen}:${x.fx}`), '防衛戦：段 ko の途中で押したあとに重ねが出た').toEqual([]);
    probs.push(...(await problems(browser)).map((x) => `防衛戦（段 ko）：${x}`));
  }
  expect.soft([...probs, ...net]).toEqual([]);
});

// F9 (3)：動きを減らす設定と setScale(0) では、王座戦・防衛戦を進行で描いても data-fx も重ねも一度も出ない。どちらも同じ .fi
test('fx fight scene off', async ({ app, browser }) => {
  const net = await guard(browser);
  const probs = [];
  for (const preset of ['title-win', 'defense']) {
    const label = `fight:${preset}`;
    const htmls = {};
    for (const mode of ['reduce', 'scale0']) {
      if (mode === 'scale0') await motion(browser);
      await open(app, browser, `screen=fight&preset=${preset}`);
      await setScale(browser, mode === 'scale0' ? 0 : 1);
      const p = await peekScene(browser, { spin: false });
      expect.soft({ reduced: p.reduced, scene: p.scene, belt: p.wait.belt, defended: p.wait.defended, ko: p.wait.ko, round: p.wait.round }, `${label}（${mode}）`).toEqual({
        reduced: mode === 'reduce', scene: preset === 'title-win' ? 'belt' : 'defended', belt: 0, defended: 0, ko: 0, round: 0,
      });
      await recordScene(browser, { first: false });
      await browser.evaluate(() => {
        const g = globalThis.Dopa.ui.game;
        g.proceed(g.current(), { screen: 'fight' });
        return true;
      });
      await pause(300);
      const f = (await readLog(browser)).filter((x) => x.screen === 'fight' && x.term === p.term);
      expect.soft(f.length > 0 && f.every((x) => !x.fx && x.marks === 0 && !x.live && x.style === null && x.scenes === 0 && !x.scene && x.aheads === 0), `${label}（${mode}）：data-fx か重ねが出た`).toBe(true);
      htmls[mode] = f.length ? f[0].html : null;
      probs.push(...(await problems(browser)).map((x) => `${label}（${mode}）：${x}`));
    }
    await browser.emulateMedia({ reducedMotion: 'reduce' });
    expect.soft(!!htmls.reduce && htmls.reduce === htmls.scale0, `${label}：動きを減らす設定と setScale(0) の .fi が違う`).toBe(true);
  }
  expect.soft([...probs, ...net]).toEqual([]);
});

// F9 (4)：見本 fight:belt・fight:defended は、data-fx が段の名前のまま、重ねが1つ立っている（動かないことは fx presets が見る）。重ねの中身は見本の data のとおり。
// ほかの fight の見本には重ねがない（演出が動く設定で）
test('fx fight scene presets', async ({ app, browser }) => {
  const net = await guard(browser);
  await motion(browser);
  const targets = loadTargets().filter((t) => t.screen === 'fight');
  const names = targets.map((t) => t.name);
  expect.soft(['fight-belt', 'fight-defended'].filter((x) => !names.includes(x)), 'targets.json にない見本').toEqual([]);
  const bad = [];
  const probs = [];
  for (const t of targets) {
    await app.open(t.path.replace(/&selftest$/, ''));
    await waitReady(browser);
    const p = await peekScene(browser, { spin: false });
    await recordScene(browser);
    const a = (await readLog(browser)).slice(-1)[0];
    const stage = { 'fight-belt': 'belt', 'fight-defended': 'defended' }[t.name] || null;
    if (a.scenes !== (stage ? 1 : 0)) bad.push(`${t.name}：重ねが ${a.scenes} 個（${stage ? 1 : 0} のはず）`);
    // T-514（M5 の回14）：予告の重ねは見本 fight:stakes だけ（data-fx が stakes のまま。中身は fx fight results などが進行の画面で見る）
    const isAhead = t.name === 'fight-stakes';
    if (a.aheads !== (isAhead ? 1 : 0)) bad.push(`${t.name}：予告の重ねが ${a.aheads} 個（${isAhead ? 1 : 0} のはず）`);
    if (isAhead && (a.fx !== 'stakes' || a.live || a.auto || !p.big || a.primaryOnTop !== true || a.bandOnTop !== true)) bad.push(`${t.name}：data-fx ${a.fx}・data-fx-live ${a.live}・data-auto ${a.auto}・大一番 ${p.big}・主ボタン ${a.primaryOnTop}・帯 ${a.bandOnTop}（stakes・なし・なし・true・true・true のはず）`);
    // M6 の T-610：対戦カードの重ねは見本 fight:card だけ（段 card のまま）、カットインは見本 fight:skill だけ（段 skill のまま）
    const isCard = t.name === 'fight-card';
    const isCutin = t.name === 'fight-skill';
    if (a.cards !== (isCard ? 1 : 0)) bad.push(`${t.name}：対戦カードの重ねが ${a.cards} 個（${isCard ? 1 : 0} のはず）`);
    if (a.cutins !== (isCutin ? 1 : 0)) bad.push(`${t.name}：カットインが ${a.cutins} 個（${isCutin ? 1 : 0} のはず）`);
    if (isCard && (a.fx !== 'card' || a.live || a.auto || p.big || !p.card || a.primaryOnTop !== true || a.bandOnTop !== true)) bad.push(`${t.name}：data-fx ${a.fx}・data-fx-live ${a.live}・data-auto ${a.auto}・大一番 ${p.big}・対戦カード ${!!p.card}・主ボタン ${a.primaryOnTop}・帯 ${a.bandOnTop}（card・なし・なし・false・true・true・true のはず）`);
    if (isCutin && (a.fx !== 'skill' || a.live || a.auto || !(p.skills && p.skills.length) || a.primaryOnTop !== true || a.bandOnTop !== true)) bad.push(`${t.name}：data-fx ${a.fx}・data-fx-live ${a.live}・data-auto ${a.auto}・技の出た行 ${JSON.stringify(p.skills)}・主ボタン ${a.primaryOnTop}・帯 ${a.bandOnTop}（skill・なし・なし・ある・true・true のはず）`);
    if (stage) {
      if (a.fx !== stage || a.live || a.auto) bad.push(`${t.name}：data-fx ${a.fx}・data-fx-live ${a.live}・data-auto ${a.auto}（${stage}・なし・なし のはず）`);
      if (p.scene !== stage) bad.push(`${t.name}：見本の data のイベントの場面が ${p.scene}（${stage} のはず）`);
      else if (JSON.stringify(a.scene) !== JSON.stringify(sceneWant(p))) bad.push(`${t.name}：重ねの中身が ${JSON.stringify(a.scene)}（${JSON.stringify(sceneWant(p))} のはず）`);
      if (a.primaryOnTop !== true || a.bandOnTop !== true) bad.push(`${t.name}：主ボタン ${a.primaryOnTop}・帯 ${a.bandOnTop} の上に別の要素が重なっている`);
      // 演出と待ち時間を全部過ぎても変わらない（重ねを含む #app の全部）ことは、fx presets が見る（FX_PRESETS に足し、待つ長さに belt・defended を足した）
    }
    probs.push(...(await problems(browser)).map((x) => `${t.name}：${x}`));
  }
  expect.soft(bad, 'fight の見本の重ね').toEqual([]);
  expect.soft([...probs, ...net]).toEqual([]);
});

// ================================================================================================
// T-423 練習の画面の帯で、試合のある期の止まったリールのあいだ試合前の値を出す（D-111 (2)・D-115。docs/backlog.md M4 の T-423 の
// 完了条件1〜8、docs/api.md 9節「演出（M4）」の練習の帯の行と practice の目印 data-band-before、7節 E35）
// ================================================================================================
// シードはどれも T-402・T-422・T-407 と同じ FIGHT_FROM（シード1）。node でエンジンを主ボタンだけの道で歩かせると（tests/e2e/seeds/primary.mjs の
// walk と同じ道）、シード1は1人の現役のうちに次の期がそろう（T-423 の検証の回で確かめた。探し直すときは walkTo の PRED を見る）：
//   アマの大会（0期目から）、プロの初戦の判定勝ち（6期目。0勝0敗 → 1勝0敗〔無敗の色が付く〕、順位の札なし → 10位、距離の段階と次の目標も変わる）、
//   ゾーンに入る期の判定勝ち（7期目。1勝0敗 → 2勝0敗、2連勝の札が付く、10位 → 8位）、KO勝ち（19期目。8勝5敗うち0KO → 9勝5敗うち1KO、2位 → 1位。
//   この期のスピンの前の練習は、18期目の試合〔判定負け〕から自動で戻ったもので、data のイベントに前の期の beforeFight が残っている）、
//   王座戦の TKO勝ち（22期目。node tests/e2e/seeds/search.mjs の「寄り道できるシード」の retire の列の先頭がシード1で、retire は王座を持って
//   titlechoice に着いたときだけできるので、主ボタンだけの道で王座に挑んで勝つ。T-422 の (2) と同じ期。試合の前は1位・指名挑戦者、あとは王座あり・王者）、
//   試合のない期（23期目）、防衛戦の TKO勝ち（26期目。1度目の防衛。T-407 の fx fight scene defended-ko と同じ期。通算防衛0回 → 1回）
// (1) fx practice band decision・ko-win・zone：判定勝ち・KO勝ち・ゾーンに入る期を、演出が動く設定（倍率1）でスピンする。practice の止まったリールの
//     あいだずっと（段 reels・zone の途中と、止まり終えたあとの待ち）帯に data-band-before があり（ページにちょうど1つ）、試合に関わる項目
//     （戦績・KO・順位の札・連勝の札・距離の段階・次の目標・王座の札・無敗の色）が beforeFight の値、期の呼び方・年齢・級・ジムの種類と名前・序列・
//     年齢の印が view の値で、帯は描き直されない。続く fight の段 rounds まで試合前の値、決着（段 ko か演出の終わり）で試合後の値。スピンの前の練習から
//     fight の決着のあとまで、帯の値は試合前 → 試合後の1回だけ変わり、戻らない。fight のあとの練習（スピンの前）には立たず、帯は試合後の値
// (2) fx practice band title-win：王座戦で勝つ期。止まったリールのあいだ、距離の段階が「王者」（view の段階）でなく試合前の段階、王座の札がなく、
//     順位の札が試合前のまま
// (3) fx practice band defended：防衛戦で勝つ期。止まったリールのあいだ、王座の札の通算防衛の回数が試合前の数（data-defenses と文の数）
// (4) fx practice band none：アマの大会の期・試合のない期は、止まったリールでも data-band-before が一度も立たず、帯は view の値。
//     スピンの前（data-step="ready"）は、前の期の試合のイベント（beforeFight のある fightResult）が data に残っていても立たず、帯は view の値
// (5) fx practice band off：動きを減らす設定と setScale(0) でも、試合のある期の止まったリールは data-band-before が立ち試合前の値（立っている時間が
//     短くても記録に残る）。view.boxer.term は1つだけ進む。fight には立たない（T-422 の fx fight band off と同じ）。判定勝ちの期と王座戦で勝つ期
// (6) fx practice band tap：止まったリールの途中で押したとき。(a) 段 reels の途中、(b) 止まり終えたあとの待ちで続けて2回 click、のどちらも fight へ
//     1回だけ進み（fight の画面を描いたのは1回）、外れた練習の帯は試合前の値のまま（試合後の値に描き直されない）、fight は段 rounds の試合前の値から。
//     (c) 段 reels の途中で「伸び×」を押して自動で進むのが止まっても、待っても試合前の値のまま。次の1回で fight へ1回だけ
// (7) fx practice band presets：?screen= の見本（targets.json の全部）。data-band-before が立つのは fight:rounds と practice の8つ（PR_BEFORE_PRESETS）
//     だけ。8つは、その見本の data が止まったリールでその期の fightResult に beforeFight を持ち、帯が試合前の値（試合の前と後で値が違う）で、
//     演出と待ち時間を全部過ぎても変わらない（K3）。ほかの practice の見本の帯は view の値
// (8) いまの flow・fx のテストは通す。T-422 の checkBand の「fight の外に立たない」は、D-111 (2) の形に書き直した（T-422 の節の頭のコメント）。
//     walkTo に探し方 zoneFight・amateur・noFight を足しただけで、ほかの探し方は変えていない

// 帯が試合前の値を出す practice の見本（docs/backlog.md M4 の T-423 の表。tests/build/presets.test.js の T-423 の見本のテストと同じ9つ。
// M5 の回13：T-505 で足した practice:dopa〔止まったリールで、その期に試合がある〕を足した。
// M6 の回18：T-609 で足した practice:max〔止まったリールで、その期に試合がある。fightResult に beforeFight〕を足した）
const PR_BEFORE_PRESETS = ['practice-stopped', 'practice-decline', 'practice-buried', 'practice-zone', 'practice-lottery', 'practice-spinning', 'practice-big-stop', 'practice-zone-in', 'practice-dopa', 'practice-max'];

// 帯に出るはずのもの（テストの側で書く。画面の言葉の表を写さない）。v は試合に関わる項目の元（beforeFight か view の career・progress）、
// vb は view のままの項目（peekPr の vb）。順位の札は「ランカーで王座がないとき」、KO は「勝ちがあるとき」、連勝の札は「2つ以上続いたとき」、
// 王座の札は「王座があるとき」で、王座名の前に view の階級名、無敗の色は「1戦以上して負けがないとき」（docs/api.md 9節の practice の目印・企画書8節）。
// 次の目標（[data-next-goal]）は、スピンの前（ready が真）で view.goal があれば目標の言い方 view.goal.label、止まったリールのあいだと
// view.goal のないときは progress.nextGoal の名前（T-513 の4行目。M5 の回13 で直した。前はいつも progress.nextGoal）
function prWant(v, vb, { ready = false } = {}) {
  const c = (v && v.career) || {};
  const r = c.record || {};
  const g = (v && v.progress) || {};
  return {
    record: [r.w || 0, r.l || 0, r.d || 0],
    ko: r.w ? [r.ko || 0] : null,
    ranking: c.ranked && !c.title && c.ranking > 0 ? c.ranking : null,
    streak: c.streak > 1 ? c.streak : null,
    distance: g.stage || '',
    nextGoal: ready && v && v.goal ? v.goal.label || '—' : g.nextGoal || '—',
    title: c.title || null,
    titleName: c.title ? [vb.weight, c.titleLabel].filter(Boolean).join(' ') : null,
    defenses: c.title ? String(c.defenses || 0) : null,
    undefeated: (r.w || 0) + (r.l || 0) + (r.d || 0) > 0 && !r.l,
  };
}
const viewWant = (vb) => ({ termLabel: vb.termLabel, age: vb.age, cls: vb.cls, gymKind: vb.gymKind, gymName: vb.gymName, rank: vb.rank, aging: vb.aging });
const prPart = (b) => (b ? { record: b.record, ko: b.ko, ranking: b.ranking, streak: b.streak, distance: b.distance, nextGoal: b.nextGoal, title: b.title, titleName: b.titleName, defenses: b.defenses, undefeated: b.undefeated } : null);
const viewPart = (b) => (b ? { termLabel: b.termLabel, age: b.age, cls: b.cls, gymKind: b.gymKind, gymName: b.gymName, rank: b.rank, aging: b.aging } : null);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// 札の文の数と目印の値が合うか
function prTexts(b, at) {
  const bad = [];
  if (b.ranking !== null && !same(b.rankingText, [b.ranking])) bad.push(`${at}：順位の札の文 ${b.rankingText} と data-ranking ${b.ranking} が違う`);
  if (b.streak !== null && !same(b.streakText, [b.streak])) bad.push(`${at}：連勝の札の文 ${b.streakText} と data-streak ${b.streak} が違う`);
  if (b.defenses !== null && !same(b.defensesText, [Number(b.defenses)])) bad.push(`${at}：通算防衛の文 ${b.defensesText} と data-defenses ${b.defenses} が違う`);
  return bad;
}

// practice と fight の帯の移り変わりを、ページの中で時刻つきで全部記録し始める（recordBand と同じ作り。window.__dopaPr に書く）。
// 帯は全部の項目を読む（fight の帯にない項目は null）。prN・fiN は、それまでに描かれた .pr・.fi の数（描き直し・二重に進んだのを見る）
const recordPr = (browser, { first = true } = {}) => browser.evaluate((first) => {
  const D = globalThis.Dopa;
  const app = document.getElementById('app');
  const nums = (n) => (n ? (n.textContent.match(/\d+/g) || []).map(Number) : null);
  const bandOf = (root) => {
    const all = root.querySelectorAll('[data-band]');
    if (all.length !== 1) return { count: all.length };
    const n = all[0];
    const one = (sel) => n.querySelector(sel);
    const text = (sel) => (one(sel) ? one(sel).textContent : null);
    const attr = (sel, a) => (one(sel) ? one(sel).getAttribute(a) : null);
    return {
      count: 1,
      before: n.hasAttribute('data-band-before'),
      record: nums(one('[data-record]')),
      ko: nums(one('[data-ko]')),
      ranking: one('[data-ranking]') ? Number(attr('[data-ranking]', 'data-ranking')) : null,
      streak: one('[data-streak]') ? Number(attr('[data-streak]', 'data-streak')) : null,
      distance: text('[data-distance]'),
      nextGoal: text('[data-next-goal]'),
      title: attr('[data-title]', 'data-title'),
      titleName: text('[data-title-name]'),
      defenses: attr('[data-defenses]', 'data-defenses'),
      undefeated: n.hasAttribute('data-undefeated'),
      rankingText: nums(one('[data-ranking]')),
      streakText: nums(one('[data-streak]')),
      defensesText: nums(one('[data-defenses]')),
      termLabel: text('[data-term-label]'),
      age: text('[data-age]'),
      cls: text('[data-class]'),
      gymKind: text('[data-gym-kind]'),
      gymName: text('[data-gym-name]'),
      rank: attr('[data-rank]', 'data-rank'),
      aging: text('[data-aging]'),
      html: n.outerHTML,
    };
  };
  window.__prBandOf = bandOf;
  const prNodes = new Set();
  const fiNodes = new Set();
  const log = [];
  const t0 = performance.now();
  const note = () => {
    // 時刻は記録の入口でとる（下の測り＝getBoundingClientRect・elementFromPoint・outerHTML は、描いたばかりの画面では配置の計算を
    // 起こし、WebKit で 30〜70ms かかることがある。測り終えてからとると、その回だけ遅れ、段の始まりが早く見えた。M6 の回22c）
    const seen = performance.now();
    const screen = app.getAttribute('data-screen');
    const cur = D.ui.game.current();
    const pr = screen === 'practice' ? app.querySelector('.pr[data-step]') : null;
    const fi = screen === 'fight' ? app.querySelector('.fi[data-fight]') : null;
    if (pr) prNodes.add(pr);
    if (fi) fiNodes.add(fi);
    const root = pr || fi;
    const s = {
      screen,
      term: cur && cur.view && cur.view.boxer ? cur.view.boxer.term : null,
      step: pr ? pr.getAttribute('data-step') : null,
      fx: root ? root.getAttribute('data-fx') : null,
      auto: !!app.querySelector('[data-auto]'),
      detail: !!(pr && pr.hasAttribute('data-detail-open')),
      reels: pr ? pr.querySelectorAll('[data-reels] .pr-reel[data-tier]').length : 0,
      evBefore: !!(cur && (cur.events || []).some((e) => e.type === 'fightResult' && e.beforeFight)),
      anyBefore: document.querySelectorAll('[data-band-before]').length,
      prN: prNodes.size,
      fiN: fiNodes.size,
      band: root ? bandOf(root) : null,
    };
    const key = JSON.stringify(s);
    const lastOne = log[log.length - 1];
    if (lastOne && lastOne.key === key) return;
    log.push({ ...s, key, at: Math.round(seen - t0) });
  };
  if (first) note();
  new MutationObserver(note).observe(app, { attributes: true, childList: true, subtree: true, characterData: true });
  window.__dopaPr = log;
  return true;
}, first);
const readPr = (browser) => browser.evaluate(() => (window.__dopaPr || []).map((x) => { const { key, ...rest } = x; return rest; }));
async function waitPr(browser, test, timeoutMs) {
  const until = Date.now() + timeoutMs;
  let log = await readPr(browser);
  while (!test(log) && Date.now() < until) {
    await pause(50);
    log = await readPr(browser);
  }
  return log;
}

// いまの画面の data（spin が真ならスピンの結果。エンジンの apply で、状態は変わらない）から、帯の試合前と試合後の値と、view のままの項目を読む
const peekPr = (browser, { spin }) => browser.evaluate((useSpin) => {
  const D = globalThis.Dopa;
  const cur = D.ui.game.current();
  let evs = cur.events || [];
  let view = cur.view;
  if (useSpin) {
    const a = cur.actions.find((x) => x.type === 'spin');
    const r = D.engine.apply(cur.state, a);
    evs = r.events;
    view = D.engine.view(r.state);
  }
  const s = evs.find((e) => e.type === 'fightStarted') || null;
  const r = evs.find((e) => e.type === 'fightResult') || null;
  const row = r ? D.config.fight.results.find((x) => x.key === r.result) : null;
  // goal は view にだけある（T-512 の view.goal。beforeFight にはない）。帯の次の目標の期待値（prWant の ready）に使う
  const pick = (v) => (v ? JSON.parse(JSON.stringify({ career: v.career, progress: v.progress, goal: v.goal ? { label: v.goal.label } : null })) : null);
  const b = view.boxer || {};
  const g = view.gym || {};
  const gymRow = (D.config.gyms || []).find((x) => x.key === g.key);
  const age = `${b.age}歳`;
  const t = D.ui.timing;
  return {
    term: cur.view.boxer.term,
    pro: !!(s && s.opponent),
    amateur: !!(s && !s.opponent),
    noFight: !!(r && r.result === 'noFight'),
    stop: !!(s && D.config.career.titles.some((x) => x.fight === s.kind)),
    kind: s ? s.kind : null,
    result: r ? r.result : null,
    win: !!row && row.outcome === 'win',
    koWin: !!(s && s.opponent) && !!row && row.ko === true && row.outcome === 'win',
    rounds: evs.filter((e) => e.type === 'fightRound').length,
    zone: evs.some((e) => e.type === 'zoneEnter'),
    scene: evs.some((e) => e.type === 'titleWon') ? 'belt' : evs.some((e) => e.type === 'titleDefended') ? 'defended' : null,
    big: !!(s && s.opponent && s.big), // T-514：大一番（fight の最初の段が stakes）
    // M6 の T-610：段 card（大一番でないプロの試合の対戦カード）と段 skill（自分の必殺技が出た行。peekFight と同じ作り）
    hasCard: !!(s && s.opponent && s.card),
    card: s && s.opponent && !s.big && s.card ? { kind: s.kind, opponent: s.opponent.name } : null,
    skills: evs.filter((e) => e.type === 'fightRound').map((e, i) => ({ row: i + 1, keys: (e.happenings || []).filter((h) => h.key === 'skill' && h.side === 'own').map((h) => h.skill) })).filter((x) => x.keys.length),
    hasBefore: !!(r && r.beforeFight),
    before: pick(r && r.beforeFight),
    after: pick(view),
    // view のままの項目（期の呼び方に同じ年齢が入っているときは年齢を重ねて出さない。序列はそのジムに序列があるときだけ）
    vb: {
      termLabel: b.label || '',
      age: String(b.label || '').indexOf(age) < 0 ? age : null,
      cls: (view.career || {}).classLabel || '',
      gymKind: g.label || '',
      gymName: g.name || '',
      rank: g.rank && gymRow && gymRow.hasRank && D.config.gymRank[g.rank] ? g.rank : null,
      aging: b.agingLabel || null,
      weight: b.weightClassLabel || null,
    },
    reduced: t.reduced(),
    wait: { reels: t.wait('reels'), zone: t.wait('zone'), practice: t.wait('practice'), round: t.wait('round'), ko: t.wait('ko'), belt: t.wait('belt'), defended: t.wait('defended'), fight: t.wait('fight'), stakes: t.wait('stakes'), card: t.wait('card'), skill: t.wait('skill') },
  };
}, spin);

// 狙った期まで歩き、倍率 scale でスピンして、記録を返す。止まる画面（王座戦）は fight の演出が終わるまで（演出のない設定では fight を描くまで）、
// ほかは fight を出るまで待つ
async function spinPr(app, browser, want, scale) {
  await open(app, browser, FIGHT_FROM);
  const w = await walkTo(browser, want, WALK_TAPS);
  expect(w.ok, `狙った期（${want}）に着かない：${w.why}（通った画面 ${(w.passed || []).join('→')}）`).toBe(true);
  await setScale(browser, scale);
  const p = await peekPr(browser, { spin: true });
  await recordPr(browser);
  await browser.locator('#app [data-primary][data-action="spin"]').tap();
  const noFx = p.wait.round === 0;
  const total = (p.wait.zone + p.wait.reels + p.wait.practice + p.wait.stakes + p.wait.card + skillsMs(p) + p.rounds * p.wait.round + p.wait.ko + p.wait.belt + p.wait.defended + p.wait.fight) * Math.max(scale, 1);
  await waitPr(browser, (l) => {
    const i = l.findIndex((x) => x.screen === 'fight');
    if (i < 0) return false;
    const f = l.slice(i);
    return p.stop ? (noFx || f.some((x) => x.fx)) && !f[f.length - 1].fx : f.some((x) => x.screen !== 'fight');
  }, total + 5_000);
  await pause(300); // fight を出た先が落ち着くまで
  return { p, log: await readPr(browser), w };
}

// 記録を、T-423 の完了条件1〜4 と【動き】(1)(5) に照らす。p は peekPr（スピンの前に spin: true で読んだもの）。fx は演出が動くはずか。
// 返すのは、止まったリールの行（stopped）、fight の行（fights）、fight を出たあとの行（left）
function checkPr(log, p, where, { fx = true } = {}) {
  const t1 = p.term + 1;
  const want = prWant(p.before, p.vb);
  const vw = viewWant(p.vb);
  const stopped = log.filter((x) => x.screen === 'practice' && x.step === 'stopped' && x.term === t1);
  expect.soft(stopped.length > 0, `${where}：止まったリールが出ていない`).toBe(true);
  if (!stopped.length) return null;
  const bad = [];
  for (const x of stopped) {
    const at = `${x.at}ms（止まったリール・段 ${x.fx || 'なし'}）`;
    if (!x.band || x.band.count !== 1) { bad.push(`${at}：帯が ${x.band ? x.band.count : 0} 本`); continue; }
    if (!x.band.before) bad.push(`${at}：帯に data-band-before がない`);
    if (x.anyBefore !== 1) bad.push(`${at}：ページの data-band-before が ${x.anyBefore} 個`);
    if (!x.evBefore) bad.push(`${at}：data のその期の fightResult に beforeFight がない`);
    if (!same(prPart(x.band), want)) bad.push(`${at}：試合に関わる項目が ${JSON.stringify(prPart(x.band))}（試合前の ${JSON.stringify(want)} のはず）`);
    if (!same(viewPart(x.band), vw)) bad.push(`${at}：期の呼び方などが ${JSON.stringify(viewPart(x.band))}（view の ${JSON.stringify(vw)} のはず）`);
    bad.push(...prTexts(x.band, at));
  }
  expect.soft(bad, `${where}：止まったリールの帯`).toEqual([]);
  // 止まったリールのあいだ、帯は描き直されない（同じ1つの帯のまま）
  expect.soft([...new Set(stopped.map((x) => x.band && x.band.html))].length, `${where}：止まったリールのあいだの帯の中身の数`).toBe(1);
  // 段：演出が動く設定では段 reels（ゾーンに入る期は zone → reels）の途中と、止まり終えたあとの待ち（data-fx なし・data-auto あり）の両方を見ている
  expect.soft(stagesOf(stopped), `${where}：止まったリールの段`).toEqual(fx ? (p.zone ? ['zone', 'reels'] : ['reels']) : []);
  if (fx) {
    const lastFx = stopped.map((x) => !!x.fx).lastIndexOf(true);
    expect.soft(stopped.slice(lastFx + 1).some((x) => !x.fx && x.auto), `${where}：止まり終えたあとの待ち（data-fx なし・data-auto あり）を見ていない`).toBe(true);
  }
  // fight：段 stakes（大一番だけ。T-514 の9）・rounds のあいだは試合前の値と目印、それ以外は試合後の値で目印なし（T-422 と同じ）
  const fb = bandWant(p.before);
  const fa = bandWant(p.after);
  const fights = log.filter((x) => x.screen === 'fight' && x.term === t1);
  expect.soft(fights.length > 0, `${where}：fight が出ていない`).toBe(true);
  if (!fights.length) return { stopped, fights, left: [] };
  expect.soft(fights[0].fx, `${where}：fight を描いた最初の段（大一番 ${p.big}・対戦カード ${!!p.card}）`).toBe(fx ? firstStage(p) : null); // M6 の T-610：ふつうのプロの試合は段 card から
  const fbad = [];
  for (const x of fights) {
    const inRounds = BEFORE_STAGES.includes(x.fx);
    if (!x.band || x.band.count !== 1) { fbad.push(`${x.at}ms：fight の帯が ${x.band ? x.band.count : 0} 本`); continue; }
    if (x.band.before !== inRounds) fbad.push(`${x.at}ms（段 ${x.fx}）：data-band-before が ${x.band.before}（${inRounds} のはず）`);
    if (!same(bandVals(x.band), inRounds ? fb : fa)) fbad.push(`${x.at}ms（段 ${x.fx}）：帯が ${JSON.stringify(bandVals(x.band))}（${inRounds ? '試合前' : '試合後'}の ${JSON.stringify(inRounds ? fb : fa)} のはず）`);
    if (x.anyBefore !== (x.band.before ? 1 : 0)) fbad.push(`${x.at}ms：ページの data-band-before が ${x.anyBefore} 個`);
  }
  expect.soft(fbad, `${where}：fight の帯`).toEqual([]);
  // スピンの前の練習から fight の最後の行まで：画面は practice（スピンの前・止まったリール）と fight だけ、view.boxer.term は1つだけ進み、
  // 帯の値は試合前 → 試合後の1回だけ変わり（戻らない）、目印は なし → あり（止まったリールと段 rounds）→ なし
  const endIdx = log.map((x) => x.screen === 'fight' && x.term === t1).lastIndexOf(true);
  const span = log.slice(0, endIdx + 1);
  const path = [];
  for (const x of span) { const k = `${x.screen}:${x.step || '-'}@${x.term}`; if (path[path.length - 1] !== k) path.push(k); }
  expect.soft(path, `${where}：スピンから fight の終わりまでの画面`).toEqual([`practice:ready@${p.term}`, `practice:stopped@${t1}`, `fight:-@${t1}`]);
  const vals = [];
  const marks = [];
  for (const x of span) {
    if (!x.band || x.band.count !== 1) continue;
    const v = JSON.stringify(bandVals(x.band));
    if (vals[vals.length - 1] !== v) vals.push(v);
    if (marks[marks.length - 1] !== x.band.before) marks.push(x.band.before);
  }
  expect.soft(vals, `${where}：スピンの前から fight の終わりまでの帯の値（戦績・KO・順位・距離の段階）の移り変わり`).toEqual([JSON.stringify(fb), JSON.stringify(fa)]);
  expect.soft(marks, `${where}：スピンの前から fight の終わりまでの data-band-before の移り変わり`).toEqual([false, true, false]);
  // fight を出たあと：data-band-before は立たない。練習（スピンの前）に戻ったら、帯は試合後の値
  const left = log.slice(endIdx + 1);
  const lbad = [];
  for (const x of left) {
    if (x.anyBefore) lbad.push(`${x.at}ms ${x.screen}：data-band-before が ${x.anyBefore} 個`);
    if (x.screen === 'practice') {
      if (x.step !== 'ready') lbad.push(`${x.at}ms：fight のあとの練習が ${x.step}`);
      if (x.band && !same(prPart(x.band), prWant(p.after, p.vb, { ready: true }))) lbad.push(`${x.at}ms：fight のあとの練習の帯が ${JSON.stringify(prPart(x.band))}（試合後の ${JSON.stringify(prWant(p.after, p.vb, { ready: true }))} のはず）`);
    }
  }
  expect.soft(lbad, `${where}：fight を出たあと`).toEqual([]);
  return { stopped, fights, left };
}

// 【動き】(1)：戦績の変わるプロの試合（王座に挑まない）。期ごとに、試合の前と後で違うはずの項目（前提。上の節の頭のわけ）
// M6 の回18：FIGHT_FROM がシード11 になり、プロの初めの試合は4回戦（順位に関わらない）。前提の項目を道に合わせて分け直した。
// 3つの合わせ（record・ko・undefeated・ranking・distance・nextGoal・streak）は前と同じ7つ（スクラッチパッドの道具で、シード11 の主ボタンの道の
// プロの試合ごとに、試合の前と後で違う帯の項目を数えた）：decision は6期目のプロの初戦（4回戦の判定勝ち。0勝0敗 → 1勝0敗、無敗の色が付く）、
// ko-win は12期目（10回戦の KO勝ち。順位の札なし → ランカー、距離の段階と次の目標も変わる。この期はゾーンにも入る）、zone は8期目（4回戦の判定勝ち。連勝の札が付く）。
// 4つ目はその期がゾーンに入るか（前は zone の walk だけが真。シード11 の ko-win の期はゾーンに入るので、walk ごとに書く）
const PR_WALKS = [
  ['decision', 'decision', ['record', 'ko', 'undefeated'], false],
  ['ko-win', 'koWin', ['record', 'ko', 'ranking', 'distance', 'nextGoal'], true],
  ['zone', 'zoneFight', ['record', 'streak'], true],
];
for (const [name, want, differ, zoneWant] of PR_WALKS) {
  test(`fx practice band ${name}`, async ({ app, browser }) => {
    const net = await guard(browser);
    await motion(browser);
    const { p, log } = await spinPr(app, browser, want, 1);
    expect.soft({ reduced: p.reduced, pro: p.pro, stop: p.stop, hasBefore: p.hasBefore, zone: p.zone }, `スピンの前（${p.term}期目。${p.kind}・結果 ${p.result}）`).toEqual({
      reduced: false, pro: true, stop: false, hasBefore: true, zone: zoneWant,
    });
    const b = prWant(p.before, p.vb);
    const a = prWant(p.after, p.vb);
    expect.soft(differ.filter((k) => same(b[k], a[k])), `前提：試合の前と後で違うはずの項目のうち同じもの（前 ${JSON.stringify(b)}・後 ${JSON.stringify(a)}）`).toEqual([]);
    checkPr(log, p, `${p.term + 1}期目（${p.kind}・${p.result}）`, { fx: true });
    expect.soft([...(await problems(browser)), ...net]).toEqual([]);
  });
}

// 【動き】(2)：王座戦で勝つ期（シード1の22期目の国内王座戦。上の節の頭のわけ）
test('fx practice band title-win', async ({ app, browser }) => {
  const net = await guard(browser);
  await motion(browser);
  const { p, log } = await spinPr(app, browser, 'titleWin', 1);
  const b = prWant(p.before, p.vb);
  const a = prWant(p.after, p.vb);
  expect.soft({ reduced: p.reduced, pro: p.pro, stop: p.stop, win: p.win, hasBefore: p.hasBefore, titleBefore: b.title, titleAfter: !!a.title }, `スピンの前（${p.term}期目。${p.kind}・結果 ${p.result}）`).toEqual({
    reduced: false, pro: true, stop: true, win: true, hasBefore: true, titleBefore: null, titleAfter: true,
  });
  // 前提：試合の前は順位の札があり、距離の段階が試合のあと（王座を獲った段階「王者」）と違う。試合のあとは順位の札がない
  expect.soft({ rankingBefore: b.ranking !== null, rankingAfter: a.ranking, sameDistance: b.distance === a.distance }, `帯の値（前 ${JSON.stringify(b)}・後 ${JSON.stringify(a)}）`).toEqual({
    rankingBefore: true, rankingAfter: null, sameDistance: false,
  });
  const got = checkPr(log, p, `${p.term + 1}期目の王座戦（${p.result}）`, { fx: true });
  if (got) {
    const bad = got.stopped.filter((x) => !x.band || x.band.distance !== b.distance || x.band.distance === a.distance || x.band.title !== null || x.band.titleName !== null || x.band.ranking !== b.ranking);
    expect.soft(bad.map((x) => `${x.at}ms：距離の段階 ${x.band && x.band.distance}・王座の札 ${x.band && x.band.title}・順位の札 ${x.band && x.band.ranking}`), `止まったリールで「王者」・王座の札を先に出していない（試合前の ${b.distance}・王座なし・${b.ranking}位のはず）`).toEqual([]);
  }
  expect.soft([...(await problems(browser)), ...net]).toEqual([]);
});

// 【動き】(3)：防衛戦で勝つ期（シード1の26期目。1度目の防衛）
test('fx practice band defended', async ({ app, browser }) => {
  const net = await guard(browser);
  await motion(browser);
  const { p, log } = await spinPr(app, browser, 'defendKo', 1);
  const b = prWant(p.before, p.vb);
  const a = prWant(p.after, p.vb);
  expect.soft({ reduced: p.reduced, pro: p.pro, stop: p.stop, scene: p.scene, hasBefore: p.hasBefore, title: !!b.title && b.title === a.title, more: Number(a.defenses) === Number(b.defenses) + 1 }, `スピンの前（${p.term}期目。${p.kind}・結果 ${p.result}。通算防衛 ${b.defenses} → ${a.defenses}）`).toEqual({
    reduced: false, pro: true, stop: false, scene: 'defended', hasBefore: true, title: true, more: true,
  });
  const got = checkPr(log, p, `${p.term + 1}期目の防衛戦（${p.result}）`, { fx: true });
  if (got) {
    const bad = got.stopped.filter((x) => !x.band || x.band.title !== b.title || x.band.defenses !== b.defenses || !same(x.band.defensesText, [Number(b.defenses)]));
    expect.soft(bad.map((x) => `${x.at}ms：王座の札 ${x.band && x.band.title}・通算防衛 ${x.band && x.band.defenses}（文 ${x.band && x.band.defensesText}）`), `止まったリールの通算防衛の回数（試合前の ${b.defenses} 回のはず）`).toEqual([]);
  }
  expect.soft([...(await problems(browser)), ...net]).toEqual([]);
});

// 【動き】(4)：beforeFight のないとき（アマの大会の期・試合のない期・スピンの前）は data-band-before が立たず、帯は view の値
test('fx practice band none', async ({ app, browser }) => {
  const net = await guard(browser);
  await motion(browser);
  const probs = [];
  for (const [label, want] of [['アマの大会の期', 'amateur'], ['試合のない期', 'noFight']]) {
    await open(app, browser, FIGHT_FROM);
    const w = await walkTo(browser, want, WALK_TAPS);
    expect(w.ok, `狙った期（${want}）に着かない：${w.why}`).toBe(true);
    await setScale(browser, 1);
    const p = await peekPr(browser, { spin: true });
    expect.soft({ hasBefore: p.hasBefore, amateur: p.amateur, noFight: p.noFight, reduced: p.reduced }, `${label}（${p.term}期目のスピン。結果 ${p.result}）`).toEqual({
      hasBefore: false, amateur: want === 'amateur', noFight: want === 'noFight', reduced: false,
    });
    await recordPr(browser);
    await browser.locator('#app [data-primary][data-action="spin"]').tap();
    const total = (p.wait.zone + p.wait.reels + p.wait.practice + p.wait.fight) + 5_000;
    const log = await waitPr(browser, (l) => {
      const i = l.findIndex((x) => x.screen === 'practice' && x.step === 'stopped');
      return i >= 0 && l.slice(i).some((x) => !(x.screen === 'practice' && x.step === 'stopped'));
    }, total);
    await pause(300);
    const all = await readPr(browser);
    const stopped = all.filter((x) => x.screen === 'practice' && x.step === 'stopped' && x.term === p.term + 1);
    expect.soft(stopped.length > 0 && stopped.some((x) => x.fx), `${label}：演出の動く止まったリールが出ていない`).toBe(true);
    expect.soft(all.filter((x) => x.anyBefore).map((x) => `${x.at}ms ${x.screen}:${x.step}`), `${label}：data-band-before が立った`).toEqual([]);
    const bad = [];
    for (const x of stopped) {
      const at = `${x.at}ms（段 ${x.fx || 'なし'}）`;
      if (!x.band || x.band.count !== 1) { bad.push(`${at}：帯が ${x.band ? x.band.count : 0} 本`); continue; }
      if (x.evBefore) bad.push(`${at}：data のその期の fightResult に beforeFight がある`);
      if (!same(prPart(x.band), prWant(p.after, p.vb))) bad.push(`${at}：帯が ${JSON.stringify(prPart(x.band))}（view の ${JSON.stringify(prWant(p.after, p.vb))} のはず）`);
      if (!same(viewPart(x.band), viewWant(p.vb))) bad.push(`${at}：期の呼び方などが ${JSON.stringify(viewPart(x.band))}（view の ${JSON.stringify(viewWant(p.vb))} のはず）`);
      bad.push(...prTexts(x.band, at));
    }
    expect.soft(bad, `${label}：止まったリールの帯`).toEqual([]);
    probs.push(...(await problems(browser)).map((x) => `${label}：${x}`));
  }

  // スピンの前：シード1の19期目のスピンの前の練習は、18期目の試合（判定負け）から自動で戻ったもので、data のイベントに前の期の
  // beforeFight が残っている。それでも data-band-before は立たず、帯は view の値
  {
    await open(app, browser, FIGHT_FROM);
    const w = await walkTo(browser, 'koWin', WALK_TAPS);
    expect(w.ok, `狙った期（koWin）に着かない：${w.why}`).toBe(true);
    const p = await peekPr(browser, { spin: false });
    await recordPr(browser);
    const now = (await readPr(browser)).slice(-1)[0];
    expect.soft({ screen: now.screen, step: now.step, evBefore: now.evBefore, anyBefore: now.anyBefore, before: now.band && now.band.before, differ: !same(prWant(p.before, p.vb), prWant(p.after, p.vb)) }, `スピンの前（${p.term}期目。前の期の試合の beforeFight が data に残っていて、その値は view と違う）`).toEqual({
      screen: 'practice', step: 'ready', evBefore: true, anyBefore: 0, before: false, differ: true,
    });
    expect.soft({ fight: prPart(now.band), view: viewPart(now.band) }, 'スピンの前の帯（view の値）').toEqual({ fight: prWant(p.after, p.vb, { ready: true }), view: viewWant(p.vb) });
    probs.push(...(await problems(browser)).map((x) => `スピンの前：${x}`));
  }
  expect.soft([...probs, ...net]).toEqual([]);
});

// 【動き】(5)：動きを減らす設定と setScale(0)。判定勝ちの期（6期目）と王座戦で勝つ期（22期目）
test('fx practice band off', async ({ app, browser }) => {
  const net = await guard(browser);
  const probs = [];
  for (const [name, want] of [['判定勝ちの期', 'decision'], ['王座戦で勝つ期', 'titleWin']]) {
    for (const mode of ['reduce', 'scale0']) {
      if (mode === 'scale0') await motion(browser);
      const label = `${name}（${mode}）`;
      const { p, log } = await spinPr(app, browser, want, mode === 'scale0' ? 0 : 1);
      expect.soft({ reduced: p.reduced, reels: p.wait.reels, zone: p.wait.zone, round: p.wait.round, hasBefore: p.hasBefore, stop: p.stop }, label).toEqual({
        reduced: mode === 'reduce', reels: 0, zone: 0, round: 0, hasBefore: true, stop: want === 'titleWin',
      });
      checkPr(log, p, `${label}・${p.term + 1}期目`, { fx: false });
      expect.soft(log.filter((x) => x.fx).map((x) => `${x.at}ms ${x.screen}:${x.fx}`), `${label}：data-fx が立った`).toEqual([]);
      expect.soft(Math.max(...log.map((x) => x.term)), `${label}：view.boxer.term は1つだけ進む`).toBe(p.term + 1);
      probs.push(...(await problems(browser)).map((x) => `${label}：${x}`));
    }
    await browser.emulateMedia({ reducedMotion: 'reduce' });
  }
  expect.soft([...probs, ...net]).toEqual([]);
});

// 【動き】(6)：止まったリールの途中で押したとき（倍率2。シード1の判定勝ちの期〔6期目〕と KO勝ちの期〔19期目〕）
test('fx practice band tap', async ({ app, browser }) => {
  const net = await guard(browser);
  await motion(browser);
  const probs = [];
  const tapSpin = () => browser.locator('#app [data-primary][data-action="spin"]').tap();
  const moves = (log) => {
    const out = [];
    for (const x of log) { const k = `${x.screen}:${x.step || '-'}@${x.term}`; if (out[out.length - 1] !== k) out.push(k); }
    return out;
  };
  const start = async (want) => {
    await open(app, browser, FIGHT_FROM);
    const w = await walkTo(browser, want, WALK_TAPS);
    expect(w.ok, `狙った期（${want}）に着かない：${w.why}`).toBe(true);
    await setScale(browser, 2);
    const p = await peekPr(browser, { spin: true });
    await recordPr(browser);
    await tapSpin();
    return p;
  };
  // 押す前の .pr を覚えておき、押したあとに（外れた .pr の）帯を読む
  const keepPr = () => browser.evaluate(() => { window.__prOld = document.querySelector('#app .pr[data-step]'); return true; });
  const oldPr = () => browser.evaluate(() => { const o = window.__prOld; return { connected: o.isConnected, band: window.__prBandOf(o) }; });
  // 押したあと：fight へ1回だけ進み、練習の帯は試合前の値のまま描き直されず、fight は段 rounds の試合前の値から
  const after = async (p, label) => {
    await pause(300);
    const all = await readPr(browser);
    const o = await oldPr();
    const want = prWant(p.before, p.vb);
    expect.soft(moves(all), `${label}：スピンから押したあとまでの画面`).toEqual([`practice:ready@${p.term}`, `practice:stopped@${p.term + 1}`, `fight:-@${p.term + 1}`]);
    expect.soft({ connected: o.connected, before: o.band.before, vals: prPart(o.band) }, `${label}：押して外れた練習の帯`).toEqual({ connected: false, before: true, vals: want });
    const prRows = all.filter((x) => x.screen === 'practice' && x.term === p.term + 1);
    expect.soft(prRows.filter((x) => !x.band || !x.band.before || !same(prPart(x.band), want)).map((x) => `${x.at}ms：${JSON.stringify(x.band && prPart(x.band))}`), `${label}：止まったリールのあいだに試合前の値でない帯`).toEqual([]);
    const f = all.filter((x) => x.screen === 'fight');
    const last = all[all.length - 1];
    expect.soft({ prN: last.prN, fiN: last.fiN, fx: f.length ? f[0].fx : null, before: f.length ? f[0].band.before : null, vals: f.length ? bandVals(f[0].band) : null }, `${label}：fight（描いたのは1回。段 rounds〔大一番は段 stakes。T-514〕の試合前の値から）`).toEqual({
      prN: 2, fiN: 1, fx: firstStage(p), before: true, vals: bandWant(p.before), // M6 の T-610：ふつうのプロの試合は段 card から
    });
    probs.push(...(await problems(browser)).map((x) => `${label}：${x}`));
  };

  // (a) 段 reels の途中（止まったリールが2本以上）で主ボタンを押す
  {
    const p = await start('decision');
    const mid = await waitPr(browser, (l) => { const x = l[l.length - 1]; return !!x && x.screen === 'practice' && x.step === 'stopped' && x.fx === 'reels' && x.reels >= 2; }, 10_000);
    const m = mid[mid.length - 1];
    expect.soft({ fx: m.fx, before: m.band && m.band.before, vals: m.band && prPart(m.band) }, '(a) 段 reels の途中の帯').toEqual({ fx: 'reels', before: true, vals: prWant(p.before, p.vb) });
    await keepPr();
    await tapSpin();
    await after(p, '(a) 段 reels の途中で押す');
  }

  // (b) 止まり終えたあとの待ち（data-fx なし・data-auto あり）で、ページの中で続けて2回 click する
  {
    const p = await start('koWin');
    const q = await waitPr(browser, (l) => { const x = l[l.length - 1]; return !!x && x.screen === 'practice' && x.step === 'stopped' && !x.fx && x.auto && l.some((y) => y.step === 'stopped' && y.fx); }, 15_000);
    const m = q[q.length - 1];
    expect.soft({ fx: m.fx, auto: m.auto, before: m.band && m.band.before, vals: m.band && prPart(m.band) }, '(b) 止まり終えたあとの待ちの帯').toEqual({ fx: null, auto: true, before: true, vals: prWant(p.before, p.vb) });
    await keepPr();
    await browser.evaluate(() => {
      const b = document.querySelector('#app [data-primary][data-action="spin"]');
      b.click();
      b.click();
      return true;
    });
    await after(p, '(b) 止まり終えたあとの待ちで続けて2回 click');
  }

  // (c) 段 reels の途中で「伸び×」を押す：演出を終え、自動で進むのをやめる。待っても試合前の値のまま。次の1回で fight へ
  {
    const p = await start('decision');
    await waitPr(browser, (l) => { const x = l[l.length - 1]; return !!x && x.step === 'stopped' && x.fx === 'reels'; }, 10_000);
    await keepPr();
    await browser.locator('#app button[data-boost]').tap();
    await pause(100);
    const d = (await readPr(browser)).slice(-1)[0];
    expect.soft({ screen: d.screen, step: d.step, fx: d.fx, auto: d.auto, detail: d.detail, before: d.band && d.band.before, anyBefore: d.anyBefore, vals: d.band && prPart(d.band), view: d.band && viewPart(d.band) }, '(c) 「伸び×」を押した直後').toEqual({
      screen: 'practice', step: 'stopped', fx: null, auto: false, detail: true, before: true, anyBefore: 1, vals: prWant(p.before, p.vb), view: viewWant(p.vb),
    });
    await pause(p.wait.reels + p.wait.practice + 500);
    const dl = await readPr(browser);
    expect.soft(dl.filter((x) => x.at > d.at).map((x) => `${x.at}ms ${x.screen}:${x.step}:${x.band && x.band.before}`), '(c) 「伸び×」を押したあと待つあいだに変わったもの').toEqual([]);
    await tapSpin();
    await after(p, '(c) 「伸び×」で止めたあと押す');
  }
  expect.soft([...probs, ...net]).toEqual([]);
});

// 【動き】(7)：?screen= の見本。data-band-before が立つのは fight:rounds（と stakes・card・skill）と PR_BEFORE_PRESETS の practice だけ。8つは試合前の値で動かない。ほかの practice の見本は view の値
test('fx practice band presets', async ({ app, browser }) => {
  const net = await guard(browser);
  await motion(browser);
  const targets = loadTargets();
  const names = targets.map((t) => t.name);
  const FIGHT_BEFORE = ['fight-rounds', 'fight-stakes', 'fight-card', 'fight-skill']; // M6 の T-610：段 card・skill の見本も試合前の値
  expect.soft(PR_BEFORE_PRESETS.concat(FIGHT_BEFORE).filter((n) => !names.includes(n)), 'targets.json にない見本').toEqual([]);
  const bad = [];
  const probs = [];
  for (const t of targets) {
    await app.open(t.path.replace(/&selftest$/, ''));
    await waitReady(browser);
    const isBefore = PR_BEFORE_PRESETS.includes(t.name);
    const n = await browser.evaluate(() => document.querySelectorAll('[data-band-before]').length);
    const wantN = isBefore || FIGHT_BEFORE.includes(t.name) ? 1 : 0; // fight:stakes は T-514 の9（M5 の回14）、fight:card・skill は T-610（M6）
    if (n !== wantN) bad.push(`${t.name}：data-band-before が ${n} 個（${wantN} のはず）`);
    if (t.screen === 'practice') {
      const p = await peekPr(browser, { spin: false });
      await recordPr(browser);
      const a = (await readPr(browser)).slice(-1)[0];
      const cond = a.step === 'stopped' && a.evBefore;
      if (cond !== isBefore) bad.push(`${t.name}：止まったリールで、その期の fightResult に beforeFight があるか ${cond}（${isBefore} のはず）`);
      if (!a.band || a.band.count !== 1) bad.push(`${t.name}：帯が ${a.band ? a.band.count : 0} 本`);
      else {
        if (a.band.before !== isBefore) bad.push(`${t.name}：帯の data-band-before が ${a.band.before}（${isBefore} のはず）`);
        const want = prWant(isBefore ? p.before : p.after, p.vb, { ready: a.step === 'ready' });
        if (!same(prPart(a.band), want)) bad.push(`${t.name}：帯が ${JSON.stringify(prPart(a.band))}（${isBefore ? '試合前' : 'view'}の ${JSON.stringify(want)} のはず）`);
        if (!same(viewPart(a.band), viewWant(p.vb))) bad.push(`${t.name}：期の呼び方などが ${JSON.stringify(viewPart(a.band))}（view の ${JSON.stringify(viewWant(p.vb))} のはず）`);
        bad.push(...prTexts(a.band, t.name));
        if (isBefore) {
          if (same(prWant(p.before, p.vb), prWant(p.after, p.vb))) bad.push(`${t.name}：試合の前と後で帯の値が同じ`);
          // 演出と待ち時間を全部過ぎても変わらない（K3）
          await pause(p.wait.reels + p.wait.zone + p.wait.practice + 300);
          const b = await browser.evaluate(() => { const n = document.querySelector('#app [data-band]'); return n ? n.outerHTML : null; });
          if (b !== a.band.html) bad.push(`${t.name}：待つと帯が変わる`);
        }
      }
    }
    probs.push(...(await problems(browser)).map((x) => `${t.name}：${x}`));
  }
  expect.soft(bad, '見本の帯の data-band-before と値').toEqual([]);
  expect.soft([...probs, ...net]).toEqual([]);
});
