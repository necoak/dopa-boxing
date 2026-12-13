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
      const goal = ctx.root.querySelector('[data-next-goal]');
      if (!goal || text(goal) !== view.progress.nextGoal) return '次の目標が「' + text(goal) + '」';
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
})(typeof globalThis !== 'undefined' ? globalThis : this);
