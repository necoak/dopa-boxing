// 試合のゲージとラウンドの行が勝敗と食い違わないかの決まり（bout.e2e.mjs が使う。回19。持ち主：e2e）
// 期待は企画書8節「勝敗の決め方」の3・4、docs/api.md 7節 M6-5、D-152 (1) から作る（画面の計算を写さない）。
// テストの外（node のスクラッチの道具）からも読めるように、ここには import を置かない
//
// b：bout.e2e.mjs の installReader が .fi とイベントから読んだもの。rules：config の式の数（readRules）
// 1試合の食い違いを並べる（空なら食い違いなし）。期待は企画書8節の3・4、docs/api.md 7節 M6-5、D-152 (1) から
export function boutProblems(b, rules) {
  const out = [];
  const say = (m) => out.push(m);
  const row = rules.results.find((r) => r.key === b.events.result);
  if (!row) return [`結果のキー ${b.events.result} が config.fight.results にない`];
  if (b.fx) say(`演出の目印 data-fx="${b.fx}" が残っている（決着まで出そろった画面でない）`);
  // 結果の箱：画面の結果と色（outcome。loss は lose と書く）がイベントと同じ
  if (b.shownResult !== b.events.result) say(`画面の結果 ${b.shownResult} がイベントの ${b.events.result} と違う`);
  const tone = row.outcome === 'loss' ? 'lose' : row.outcome;
  if (b.tone !== tone) say(`結果の箱の色 data-tone=${b.tone}（${row.outcome} なら ${tone}）`);
  // 行：イベントの fightRound と同じ数・順。fightResult.rounds は最後の行の番号
  const n = b.rows.length;
  if (n === 0) return [...out, 'ラウンドの行が1つもない'];
  if (n !== b.events.rows.length) say(`行の数 ${n} がイベントの fightRound の数 ${b.events.rows.length} と違う`);
  if (b.rows.some((r, i) => r.round !== i + 1)) say(`行の番号が 1R から順でない（${b.rows.map((r) => r.round).join(',')}）`);
  if (b.events.rounds !== n) say(`決着のラウンド ${b.events.rounds} が最後の行 ${n}R と違う`);
  if (n > b.planned) say(`行の数 ${n} が予定のラウンド数 ${b.planned} を超える`);
  // 行ごと：画面のダウンはイベントと同じで、ダウンの札がある。印は「当てた数の差 ＋ downWeight × ダウンの差」の点で決まる
  const tot = { ownWon: 0, oppWon: 0, ownDowns: 0, oppDowns: 0, ownLanded: 0, oppLanded: 0 };
  b.rows.forEach((r, i) => {
    const e = b.events.rows[i];
    if (!e) return;
    const at = `${r.round}R`;
    if (r.ownDown !== e.own.down || r.oppDown !== e.opponent.down) say(`${at}：画面のダウン 自分${r.ownDown}・相手${r.oppDown} がイベントの ${e.own.down}・${e.opponent.down} と違う`);
    if ((r.ownDown > 0) !== (r.ownDownTag > 0) || (r.oppDown > 0) !== (r.oppDownTag > 0)) say(`${at}：ダウンの札（自分${r.ownDownTag}・相手${r.oppDownTag}）がダウンの数（${r.ownDown}・${r.oppDown}）と合わない`);
    const score = (e.own.landed - e.opponent.landed) + rules.mark.downWeight * (r.oppDown - r.ownDown);
    const want = Math.abs(score) < rules.mark.evenMargin ? 'even' : score > 0 ? 'own' : 'opponent';
    if (r.winner !== want) say(`${at}：印 ${r.winner} が、当てた数 ${e.own.landed}・${e.opponent.landed} とダウン ${r.ownDown}・${r.oppDown} から決まる ${want} と違う`);
    if (r.winner !== e.winner) say(`${at}：画面の印 ${r.winner} がイベントの ${e.winner} と違う`);
    if (r.winner === 'own') tot.ownWon += 1;
    if (r.winner === 'opponent') tot.oppWon += 1;
    tot.ownDowns += r.ownDown;
    tot.oppDowns += r.oppDown;
    tot.ownLanded += e.own.landed;
    tot.oppLanded += e.opponent.landed;
  });
  // ゲージ：最後の行の体力・スタミナ・メンタル（数の字も同じ）
  const last = b.events.rows[b.events.rows.length - 1];
  const lastRow = b.rows[n - 1];
  for (const key of ['hp', 'stamina', 'mental']) {
    const g = b.gauges[key];
    if (!g) {
      say(`ゲージ ${key} がない`);
      continue;
    }
    if (last && (g.own !== last.own[key] || g.opp !== last.opponent[key])) say(`ゲージ ${key} 自分${g.own}・相手${g.opp} が最後の行の ${last.own[key]}・${last.opponent[key]} と違う`);
    if (g.ownText !== String(g.own) || g.oppText !== String(g.opp)) say(`ゲージ ${key} の数の字 ${g.ownText}・${g.oppText} が値 ${g.own}・${g.opp} と違う`);
  }
  const hp = b.gauges.hp || { own: NaN, opp: NaN };
  if (row.ko) {
    // KO・TKO：最後の行に負けた側のダウン、負けた側の体力は 0。勝った側は、同じ行で倒れていなければ体力が残る
    const lost = row.outcome === 'loss' ? 'own' : 'opp';
    const won = lost === 'own' ? 'opp' : 'own';
    const downOf = (s) => (s === 'own' ? lastRow.ownDown : lastRow.oppDown);
    const who = (s) => (s === 'own' ? '自分' : '相手');
    if (!(downOf(lost) >= 1)) say(`${row.key}：最後の行 ${n}R に${who(lost)}（負けた側）のダウンがない`);
    if (hp[lost] !== 0) say(`${row.key}：${who(lost)}（負けた側）の体力のゲージが ${hp[lost]}（0 のはず）`);
    if (!(hp[won] >= 1) && !(downOf(won) >= 1)) say(`${row.key}：${who(won)}（勝った側）が最後の行で倒れていないのに体力のゲージが ${hp[won]}`);
    const lostDowns = lost === 'own' ? tot.ownDowns : tot.oppDowns;
    if (lostDowns > rules.tkoDowns) say(`${row.key}：負けた側のダウンの合計 ${lostDowns} が ${rules.tkoDowns} を超える（${rules.tkoDowns} つで TKO のはず）`);
  } else {
    // 判定・引き分け：最後まで行く。どちらも体力が残り（1以上）、ダウンは tkoDowns に届かない
    if (n !== b.planned) say(`${row.key}：判定なのに行の数 ${n} が予定のラウンド数 ${b.planned} でない`);
    if (!(hp.own >= 1 && hp.opp >= 1)) say(`${row.key}：判定なのに体力のゲージが 0（自分${hp.own}・相手${hp.opp}）`);
    if (tot.ownDowns >= rules.tkoDowns || tot.oppDowns >= rules.tkoDowns) say(`${row.key}：判定なのにダウンの合計が ${tot.ownDowns}・${tot.oppDowns}（${rules.tkoDowns} つで TKO のはず）`);
    // 取ったラウンドの数 → 奪われたダウンの少ない方 → 当てた数の合計の差が landedMargin 以上なら多い方 → 引き分け
    let cmp = Math.sign(tot.ownWon - tot.oppWon);
    if (cmp === 0) cmp = Math.sign(tot.oppDowns - tot.ownDowns);
    if (cmp === 0 && Math.abs(tot.ownLanded - tot.oppLanded) >= rules.landedMargin) cmp = Math.sign(tot.ownLanded - tot.oppLanded);
    const want = cmp > 0 ? 'win' : cmp < 0 ? 'loss' : 'draw';
    if (row.outcome !== want) say(`${row.key}：取ったラウンド ${tot.ownWon}・${tot.oppWon}、奪われたダウン ${tot.ownDowns}・${tot.oppDowns}、当てた数 ${tot.ownLanded}・${tot.oppLanded} からは ${want}`);
  }
  return out;
}

