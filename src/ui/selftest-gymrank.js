// 序列の発表（gymrank）だけの自己テスト（T-207）。検査用の1枚（dist/index.test.html）にだけ入る。
// 登録口は src/ui/testapi.js、走らせる仕組みと全画面に共通の項目は src/ui/selftest.js。
// 比べる値は、進行（src/ui/game.js の ui.game.context()）がエンジンから読んだ view と Dopa.config（数をここに書かない）。
// タップなしで進む動き（遊んで着いたとき）は e2e のテストで確かめる。ここでは ?screen= で開いたときに予約がないことと、
// 待ち時間が1か所（src/ui/timing.js）にあることを見る。
(function () {
  'use strict';
  var Dopa = (globalThis.Dopa = globalThis.Dopa || {});
  var ui = Dopa.ui;
  var OPTS = { screen: 'gymrank' };

  function text(node) {
    return node ? (node.textContent || '').replace(/\s+/g, ' ').trim() : '';
  }

  function game() {
    var g = ui.game && ui.game.context();
    if (!g) throw new Error('進行（ui.game.context()）がありません');
    return g;
  }

  ui.registerSelfTest('立場の名前（view.gym.rank）が大きく出て、3つの立場の並びのうち、いまの立場に印がある', function (ctx) {
    var v = game().view;
    var rank = v.gym && v.gym.rank;
    var bad = [];
    var want = ui.gymRankView.rankLabel(rank);
    var page = ctx.root.querySelector('.gymrank');
    if (!page || page.getAttribute('data-rank') !== rank) bad.push('画面の data-rank が ' + (page && page.getAttribute('data-rank')) + '（view は ' + rank + '）');
    if (v.current && v.current.rank !== rank) bad.push('view.current.rank（' + v.current.rank + '）と view.gym.rank が違う');
    if (text(ctx.root.querySelector('.grank-name')) !== want) bad.push('立場の名前が「' + text(ctx.root.querySelector('.grank-name')) + '」（' + want + '）');
    var on = ctx.root.querySelectorAll('.grank-step-on');
    if (on.length !== 1 || on[0].getAttribute('data-step') !== rank) bad.push('並びの印が ' + Array.prototype.map.call(on, function (n) { return n.getAttribute('data-step'); }).join(','));
    var steps = Array.prototype.map.call(ctx.root.querySelectorAll('.grank-step'), function (n) { return n.getAttribute('data-step'); }).join(',');
    if (steps !== ui.gymRankView.RANK_ORDER.join(',')) bad.push('並びが ' + steps);
    if (text(ctx.root.querySelector('.grank-gym-name')) !== v.gym.name || text(ctx.root.querySelector('.grank-gym-kind')) !== v.gym.label) bad.push('ジム名と種類');
    if (bad.length) return bad.join(' / ');
    return { ok: true, detail: v.gym.name + '（' + v.gym.label + '）で ' + want };
  }, OPTS);

  ui.registerSelfTest('練習と試合への効き方（練習は view.gym.trainingRate、試合は config.gymRank の立場の値）', function (ctx) {
    var v = game().view;
    var rank = v.gym.rank;
    var def = Dopa.config.gymRank[rank] || {};
    var bad = [];
    function val(key) {
      return text(ctx.root.querySelector('[data-effect="' + key + '"] .grank-row-value'));
    }
    if (val('training') !== ui.parts.rate(v.gym.trainingRate)) bad.push('練習が「' + val('training') + '」（view は ' + v.gym.trainingRate + '）');
    if (val('opponent') !== ui.gymRankView.opponentWords(def.opponentBonus || 0)) bad.push('試合の相手が「' + val('opponent') + '」');
    if (val('matchmaking') !== ui.parts.rate(def.matchmaking) + '（立場の分）') bad.push('王座挑戦の声が「' + val('matchmaking') + '」（config は ' + def.matchmaking + '）');
    var noFight = ctx.root.querySelector('[data-effect="noFight"]');
    if (def.noFightRate > 0) {
      if (!noFight || val('noFight') !== ui.parts.pct(def.noFightRate) + '%の期は試合なし') bad.push('試合が組まれない期のことが「' + val('noFight') + '」（config は ' + def.noFightRate + '）');
    } else if (noFight) {
      bad.push('試合が組まれない期のことが、' + rank + ' に出ている');
    }
    // 点数を出さない（企画書 U9）：相手の補正の数を出していない
    if (/\d/.test(val('opponent'))) bad.push('試合の相手に数が出ている');
    if (bad.length) return bad.join(' / ');
    return {
      ok: true,
      detail: Array.prototype.map.call(ctx.root.querySelectorAll('[data-effect]'), function (r) { return text(r); }).join('、'),
    };
  }, OPTS);

  ui.registerSelfTest('「次へ」が主ボタンでいちばん下（next）。「戻る」はない', function (ctx) {
    var primary = ctx.root.querySelectorAll('[data-primary]');
    if (primary.length !== 1 || text(primary[0]) !== '次へ') return '主ボタンが「次へ」1つではない';
    if (primary[0].getAttribute('data-action') !== 'next') return '主ボタンの行き先が next でない';
    if (!game().can({ type: 'next' })) return 'actions に next がない';
    var bottom = primary[0].getBoundingClientRect().bottom;
    var below = Array.prototype.slice.call(ctx.root.querySelectorAll('button')).filter(function (b) {
      return b !== primary[0] && b.getBoundingClientRect().bottom >= bottom - 1;
    });
    if (below.length) return '「次へ」と同じ高さか下に ' + below.map(text).join('、');
    if (ctx.root.querySelector('button[data-action="back"]')) return '「戻る」がある';
    return { ok: true, detail: '次への下端 ' + Math.round(bottom) + 'px' };
  }, OPTS);

  ui.registerSelfTest('?screen= で開いたときはタップなしで進まない（予約がない）。待ち時間は src/ui/timing.js の1か所', function (ctx) {
    var g = game();
    var page = ctx.root.querySelector('.gymrank');
    var bad = [];
    if (!ui.timing) return 'ui.timing（src/ui/timing.js）がない';
    var ms = ui.timing.wait('gymrank');
    if (!(ms > 0)) bad.push('待ち時間が ' + ms);
    if (!g.opened) bad.push('?screen= で開いたのに opened が立っていない');
    if (ui.timing.pending() !== 0) bad.push('予約が ' + ui.timing.pending() + '件ある');
    if (page && page.hasAttribute('data-auto-next')) bad.push('data-auto-next が立っている');
    if (ui.game.phase() !== 'rankAnnounce') bad.push('局面が ' + ui.game.phase());
    if (bad.length) return bad.join(' / ');
    return { ok: true, detail: '予約なし（遊んで着いたときの待ち時間 ' + ms + 'ms）' };
  }, OPTS);
})();
