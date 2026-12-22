'use strict';
// 昇格・ランキングの画面だけの自己テスト（T-212）。検査用の1枚（dist/index.test.html）にだけ入る。
// 全画面に共通の項目は src/ui/selftest.js、登録口は src/ui/testapi.js。
// 正は view（Dopa.ui.game.current() の data.view。view.current）と config。画面がそれをそのまま出しているかを見る。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  function text(node) {
    return node ? (node.textContent || '').replace(/\s+/g, ' ').trim() : '';
  }

  // 演出の段（data-fx）の共通の確かめ（T-409。F1・F3。milestone の継承の瞬間と同じ見方）：draft.fx のない見本と既定の状態には
  // data-fx・data-fx-live・style がない。進行が描いた画面は data-fx が段の名前か、ない。draft.fx の見本は data-fx が段の名前のまま
  // 立ち、動いていない（data-fx-live がない）。見本のときは null を返し、ほかは結果を返す
  function fxStage(ctx, data, name) {
    const wrap = ctx.root.querySelector('.nt');
    if (!wrap) return { done: '画面の入れ物がありません' };
    const fx = data.draft && data.draft.fx;
    const stage = wrap.getAttribute('data-fx');
    if (!fx) {
      if (ui.game.live(data)) {
        if (stage !== null && stage !== name) return { done: 'data-fx が知らない段 ' + stage };
        return { done: { ok: true, detail: '進行が描いた画面（段 ' + (stage || 'なし') + '）' } };
      }
      if (stage !== null) return { done: 'draft.fx のない見本に data-fx="' + stage + '" があります' };
      if (wrap.hasAttribute('data-fx-live') || wrap.hasAttribute('style')) return { done: 'draft.fx のない見本が動いています' };
      if (ctx.root.querySelector('[data-fx-scene], [data-fx-pending]')) return { done: 'draft.fx のない見本に演出の要素があります' };
      return { done: { ok: true, detail: '演出なし' } };
    }
    if (fx.stage !== name) return { done: '知らない段 ' + fx.stage };
    if (stage !== name) return { done: 'data-fx が ' + stage + '（draft.fx.stage は ' + name + '）' };
    if (wrap.hasAttribute('data-fx-live')) return { done: '見本なのに動いています' };
    return { wrap: wrap };
  }

  // 見えているか（visibility と opacity。祖先の opacity も見る）
  function shown(node) {
    if (!node) return false;
    const cs = getComputedStyle(node);
    if (cs.visibility === 'hidden' || cs.display === 'none') return false;
    for (let n = node; n && n.nodeType === 1; n = n.parentElement) if (parseFloat(getComputedStyle(n).opacity) < 0.99) return false;
    const r = node.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }

  function dataOf() {
    const data = ui.game.current();
    return data && data.view && data.view.phase === 'promote' && data.view.current ? data : null;
  }

  function findKey(list, key) {
    for (const x of list || []) if (x.key === key) return x;
    return null;
  }

  // 札：view.current.kind ごとに、出るはずの言葉が config と view のまま
  ui.registerSelfTest('昇格・ランキング：札の中身が view.current と config のまま', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const C = Dopa.config;
    const view = data.view;
    const c = view.current;
    const badge = ctx.root.querySelector('[data-kind]');
    if (!badge || badge.getAttribute('data-kind') !== c.kind) return '札の種類が ' + (badge && badge.getAttribute('data-kind')) + '（view.current.kind は ' + c.kind + '）';
    const main = text(ctx.root.querySelector('[data-main]'));
    if (c.kind === 'class') {
      const from = findKey(C.career.classes, c.from);
      const to = findKey(C.career.classes, c.to);
      if (!from || !to) return '級が config にありません';
      if (main !== to.label) return '上がった級が「' + main + '」（config は ' + to.label + '）';
      const f = ctx.root.querySelector('[data-from]');
      if (!f || f.getAttribute('data-from') !== c.from || text(f) !== from.label) return 'もとの級が「' + text(f) + '」（config は ' + from.label + '）';
      const fk = findKey(C.fight.kinds, to.fight);
      const kindNode = ctx.root.querySelector('[data-fight-kind]');
      if (!fk || !kindNode || text(kindNode) !== fk.label) return 'その級の試合が「' + text(kindNode) + '」';
      return { ok: true, detail: from.label + ' → ' + to.label };
    }
    if (c.kind === 'ranked') {
      if (main !== C.career.belowTitleLabels.ranked) return '「' + main + '」（config.career.belowTitleLabels.ranked は ' + C.career.belowTitleLabels.ranked + '）';
      const pos = ctx.root.querySelector('[data-rank-pos]');
      if (!pos || text(pos) !== c.rankPos + '位') return '順位が「' + text(pos) + '」（view.current.rankPos は ' + c.rankPos + '）';
      const dist = ctx.root.querySelector('[data-distance]');
      if (!dist || text(dist) !== view.progress.stage) return '王座挑戦までの距離が「' + text(dist) + '」（view.progress.stage は ' + view.progress.stage + '）';
      // 次の目標：view.goal があれば項目の表の下の目標の欄（T-514。下の項目で見る）で、項目の「次の目標」はない。なければ前のとおり項目に
      const goal = ctx.root.querySelector('[data-next-goal]');
      if (view.goal) {
        if (goal) return '目標の欄があるのに、項目の「次の目標」も出ています（同じ目標を2回出さない）';
      } else if (!goal || text(goal) !== view.progress.nextGoal) return '次の目標が「' + text(goal) + '」';
      const from = ctx.root.querySelector('[data-challenge-from]');
      if (!from || text(from).indexOf(C.career.ranking.challengeFrom + '位') !== 0) return '挑戦の声の順位が「' + text(from) + '」';
      // 確率の目安（view.progress.chance）は出さない（声がかかる確率で、勝つ目安ではない）
      if (/%/.test(text(ctx.root))) return '%の数が出ています';
      return { ok: true, detail: main + ' ' + text(pos) };
    }
    if (c.kind === 'challenge') {
      const t = findKey(C.career.titles, c.title);
      if (!t) return '王座が config にありません: ' + c.title;
      const want = [view.boxer.weightClassLabel, t.label].filter(Boolean).join(' ');
      const parts = Array.from(ctx.root.querySelectorAll('[data-main] .pm-main-part')).map(text).join(' ');
      if (parts !== want) return '王座名が「' + parts + '」（' + want + '）';
      const shown = parts;
      const fk = findKey(C.fight.kinds, t.fight);
      const next = ctx.root.querySelector('[data-next-fight]');
      if (!fk || !next || next.getAttribute('data-next-fight') !== fk.key || text(next).indexOf(fk.label) < 0) return '次の期の王座戦が「' + text(next) + '」';
      const rounds = ctx.root.querySelector('[data-next-fight-rounds]');
      if (!rounds || text(rounds) !== fk.label + ' ' + fk.rounds + 'R') return '次の期の試合が「' + text(rounds) + '」';
      if (/%/.test(text(ctx.root))) return '%の数が出ています（挑戦の声の確率は出さない）';
      return { ok: true, detail: shown + '・' + text(rounds) };
    }
    return '知らない種類: ' + c.kind;
  }, { screen: 'promote' });

  // 主ボタン「次へ」がいちばん下、「戻る」はない
  ui.registerSelfTest('昇格・ランキング：次へが主ボタンでいちばん下、戻るはない', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const primary = ctx.root.querySelectorAll('[data-primary]');
    if (primary.length !== 1) return '主ボタンが ' + primary.length + '個';
    const p = primary[0];
    if (text(p) !== '次へ' || p.getAttribute('data-action') !== 'next') return '主ボタンが「' + text(p) + '」';
    if (!data.actions.some((a) => a.type === 'next')) return 'actions に next がありません';
    if (ctx.root.querySelector('[data-action="back"]')) return '戻るがあります';
    const top = p.getBoundingClientRect().top;
    for (const n of ctx.root.querySelectorAll('#app *')) {
      if (p.contains(n) || n.contains(p)) continue;
      const r = n.getBoundingClientRect();
      if (r.height > 0 && r.bottom > top + 1) return '「' + text(n).slice(0, 12) + '」が次へより下にあります';
    }
    return true;
  }, { screen: 'promote' });
  // 札が上がる（T-409）：見本 promote:rise は data-fx="rise" のまま止まり、札の中に光の筋（data-fx-scene="rise"）があり、札の言葉は
  // 見えて読める（光の筋より前）。項目の表は伏せてある（場所は取ってある）。札は主ボタンより上
  ui.registerSelfTest('昇格・ランキング：札が上がる段（data-fx）が draft.fx のまま（T-409）', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const r = fxStage(ctx, data, 'rise');
    if (r.done) return r.done;
    const badge = ctx.root.querySelector('.pm-badge');
    const lift = ctx.root.querySelector('[data-fx-scene="rise"]');
    if (!lift || !badge || !badge.contains(lift)) return '札の中に光の筋がありません';
    const main = ctx.root.querySelector('[data-main]');
    if (!shown(main) || !text(main)) return '札の言葉が見えません';
    if (Number(getComputedStyle(main).zIndex) <= Number(getComputedStyle(lift).zIndex)) return '札の言葉が光の筋より前にありません';
    const facts = ctx.root.querySelector('[data-facts]');
    if (!facts || getComputedStyle(facts).visibility !== 'hidden') return '項目の表が伏せてありません';
    const p = ctx.root.querySelector('[data-primary]');
    if (p && badge.getBoundingClientRect().bottom > p.getBoundingClientRect().top - 1) return '札が主ボタンにかかっています';
    return { ok: true, detail: '段 rise：' + text(main) };
  }, { screen: 'promote' });

  // ---- 大一番の予告・次の目標（T-514。ユーザーの意見 D-138 (a)(b)。docs/api.md 7節 E36）----
  // 王座挑戦の声（challenge）：札が大一番の形（data-big）で「大一番」の札（config.outlook.bigLabel）と懸かるもの「勝てば王者」
  // （config.outlook.stakeLabels.title。data-stake="title"）が読める。目標の欄はない。
  // 級の昇格・ランカー入り（class・ranked）：大一番の印はなく、項目の表の下に目標の欄（view.goal の目標と距離。挑戦の声の確率は
  // 出さない。道のりは高さ 700 以上だけ）。中身の突き合わせは selftest-fight.js の ui.goalPanelCheck（同じ決まり）
  ui.registerSelfTest('昇格・ランキング：挑戦の声は大一番の予告、昇格・ランカー入りは次の目標と距離（T-514）', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const C = Dopa.config;
    const c = data.view.current;
    const badge = ctx.root.querySelector('[data-kind]');
    const bigTag = ctx.root.querySelector('[data-big-tag]');
    const stake = ctx.root.querySelector('[data-stake]');
    if (c.kind === 'challenge') {
      if (!badge || !badge.hasAttribute('data-big')) return '挑戦の声の札に大一番の印 data-big がありません';
      if (!bigTag || text(bigTag) !== C.outlook.bigLabel) return '「大一番」の札が「' + text(bigTag) + '」（config.outlook.bigLabel は ' + C.outlook.bigLabel + '）';
      if (!stake || stake.getAttribute('data-stake') !== 'title' || text(stake) !== C.outlook.stakeLabels.title) return '懸かるものが「' + text(stake) + '」（config.outlook.stakeLabels.title は ' + C.outlook.stakeLabels.title + '）';
      for (const n of [bigTag, stake]) if (!shown(n) && !ctx.root.querySelector('.nt[data-fx]')) return '「' + text(n) + '」が見えていません';
      if (ctx.root.querySelector('[data-goal-panel]')) return '挑戦の声の画面に目標の欄があります';
      // T-611：下馬評（view.current.odds。王座の基準の相手。名前は出さない。E46）。比・言葉・色が odds のまま
      const odds = c.odds;
      const box = ctx.root.querySelector('[data-challenge-odds]');
      if (!odds) return box ? 'view に odds がないのに下馬評があります' : 'view.current.odds がありません';
      if (!box || box.getAttribute('data-challenge-odds') !== odds.key) return '下馬評（data-challenge-odds）が ' + (box && box.getAttribute('data-challenge-odds')) + '（' + odds.key + '）';
      if (text(box.querySelector('[data-odds-text]')) !== odds.text || text(box.querySelector('[data-odds-label]')) !== odds.label) return '下馬評が「' + text(box) + '」（' + odds.text + ' ' + odds.label + '）';
      if (!box.querySelector('.mc-odds-' + odds.key)) return '下馬評の色のキーが ' + odds.key + ' でありません';
      if (box.querySelector('[data-name], [data-opponent-name]')) return '挑戦の声の下馬評に相手の名前があります';
      if (!shown(box) && !ctx.root.querySelector('.nt[data-fx]')) return '下馬評が見えていません';
      return { ok: true, detail: text(bigTag) + '・' + text(stake) + '・下馬評 ' + odds.text + ' ' + odds.label };
    }
    if ((badge && badge.hasAttribute('data-big')) || bigTag || stake) return c.kind + ' の札に大一番の印か懸かるものがあります';
    if (typeof ui.goalPanelCheck !== 'function') return '目標の欄の確かめ（ui.goalPanelCheck）が読めません';
    const res = ui.goalPanelCheck(ctx.root, data.view.goal || null, { noChance: true });
    if (res !== true && !(res && res.ok)) return res;
    const p = ctx.root.querySelector('[data-goal-panel]');
    if (p) {
      const facts = ctx.root.querySelector('[data-facts]');
      if (!facts || p.previousElementSibling !== facts) return '目標の欄が項目の表のすぐ下にありません';
      if (/%/.test(text(p))) return '目標の欄に%の数が出ています（挑戦の声の確率は出さない）';
      const fxOn = !!ctx.root.querySelector('.nt[data-fx]');
      if (!fxOn && !shown(p)) return '目標の欄が見えていません';
    }
    return res;
  }, { screen: 'promote' });
})(typeof globalThis !== 'undefined' ? globalThis : this);
