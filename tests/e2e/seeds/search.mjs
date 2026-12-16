// 通しのテストのシード探しの道具（T-306。D-079 (2)。持ち主：e2e）
//
// 何をするか
//   through.e2e.mjs の主ボタンだけで通すシード（PRIMARY_SEEDS・PRIMARY_END）と寄り道のシード（DETOURS の seed・end）、
//   flow.e2e.mjs の END は、エンジンの道（同じシードなら同じ道）に結びついている。エンジンの規則や乱数の進み方が変わると、
//   シードの着く引退の形や、寄り道できる所が変わる。この道具は、エンジンを node で主ボタンの道どおりに動かして、
//   (1) シード 1〜300（--to で変える）の着く引退の形と、寄り道（7つ）ができるシードを数え、
//   (2) 下の「選び方」で表を作り直して出し、
//   (3) いまの through.e2e.mjs・flow.e2e.mjs の表と突き合わせる。
//   ブラウザを使わず、外部への通信もしない（エンジンは tests/helpers/engine.js の読み方で src/engine から読む）。数秒で終わる
//
// コマンド（リポジトリの根から）
//   node tests/e2e/seeds/search.mjs                 シード 1〜300 で探し、表を作り直し、いまの表と突き合わせる
//   node tests/e2e/seeds/search.mjs --to 600        探す範囲を 1〜600 にする（珍しい引退の形が足りないとき）
//   node tests/e2e/seeds/search.mjs --seed 13,251   シードごとに、主ボタンだけの道（引退の形・操作の数・寄り道できる所）を出す
//   node tests/e2e/seeds/search.mjs --seed 3 --detour "change class"   その寄り道をしたときの道を出す
//   node tests/e2e/seeds/search.mjs --hold          押しっぱなし（T-404）の道の候補を出す（hold.e2e.mjs の表 HOLD を選ぶとき。下の「押しっぱなし」）
//   node tests/e2e/seeds/search.mjs --cue           知らせのあとに着く序列の発表・継承の瞬間（T-408・D-120）の道の候補を出す
//                                                   （fx-notice.e2e.mjs の表 CUE を選ぶとき。下の「持ち越しで着く所」。--to で範囲を変える）
//   node tests/e2e/seeds/search.mjs --notice        知らせの演出（2）（T-409）の着く所の候補を出す（fx-notice2.e2e.mjs の表 NOTICE を
//                                                   選ぶとき。下の「知らせの演出（2）の着く所」。--to で範囲を変える）
//   終了コード：0 いまの表のまま使える / 1 いまの表がずれた（「突き合わせ」の行に ✗）/ 2 使い方の誤り
//
// 出力の読み方
//   「引退の形ごとのシード」     主ボタンだけで歩いたとき、その引退の形に着くシード（数と、小さい順の先頭）
//   「寄り道できるシード」       主ボタンだけで歩く途中に、その寄り道ができる所を通るシード。「13:proTestFailed@13」は、
//                                シード 13 で 13 回目の操作の前に寄り道でき、寄り道すると proTestFailed で終わる、の意味
//   「作り直した表」             下の「選び方」で選んだ PRIMARY_SEEDS・PRIMARY_END。探し直すときは、これを through.e2e.mjs に写す
//   「突き合わせ」               いまの表の1つずつに ✓（そのシードが表のとおりに着く・寄り道できる）か ✗（ずれた。何に着いたか）。
//                                PRIMARY_SEEDS が作り直した表と違えば ✗。寄り道は「小さい順で何番目の候補か」も出す
//
// 選び方（T-218 の回52 で through.e2e.mjs に固定したときと同じ。D-079 (1)）
//   主ボタンだけで通すシード：環境（PRIMARY_SEEDS のキーの順）ごとに6個、環境のあいだで重ねない。flow.e2e.mjs の SEEDS は使わない。
//     各環境の1個目は年齢上限 ageLimit、2個目はドクターストップ doctorStop、3個目は3回目のプロテスト不合格 proTestFailed
//     （範囲の中に足りなければ doctorStop の続き）、4〜6個目はジムを離れた gymLeft。どれも、その引退の形のシードを小さい順に使う。
//     gymLeft は、環境ごとの4・5個目を環境の順に詰めてから、6個目を環境の順に詰める
//   寄り道のシード：その寄り道ができるシードの候補を小さい順に出す（選ぶのは人。T-218 では、いくつかの寄り道を別々のシードに
//     散らしたので、いちばん小さい候補でないものがある）。突き合わせでは、表のシードで寄り道でき、表の引退の形に着くかを見る
//
// 押しっぱなし（T-404。hold.e2e.mjs の表 HOLD）
//   主ボタンだけの道の、練習の「スピン」の前（局面 term）のそれぞれから押し続けたときの道を primary.mjs の holdFrom で作り、
//   止まる画面ごとに、長い順（spin の数）の候補を「シード:期→spin の数（序列の発表の数・防衛戦の数）」で出す。
//   王座に挑む試合（fight:title）は、その前の押しっぱなしの長さも出す。突き合わせでは、表 HOLD の行がそのとおりの道か（spin の数・
//   止まる画面・止まった期）を見る
//
// 持ち越しで着く所（T-408・D-120。fx-notice.e2e.mjs の表 CUE）
//   primary.mjs の cueWalk で、主ボタンの道（先輩なし。シード 1〜--to）と、先輩を候補の先頭3人まで連れた道（保存した選手は見本の
//   seniorRecords(10)。シード 1〜20）を歩き、着いた操作のイベントにきっかけがないのに序列の発表・受け継いだ節目のまとめに着く所を、
//   手前の局面ごとに「シード@操作の番号」で出す。持ち越したきっかけを着く前に捨てる所（引退）も出す（シード 1〜max(--to, 1200)）。
//   突き合わせでは、表 CUE の行がそのとおりの所か（drop は捨てる所、ほかは持ち越しで着く所）を見る
//
// 知らせの演出（2）の着く所（T-409。fx-notice2.e2e.mjs の表 NOTICE）
//   primary.mjs の noticeWalk で、主ボタンの道（シード 1〜--to）と、寄り道 retire をした道（勇退。シード 1〜20）を歩き、ドクターストップ・
//   勇退・プロテスト（受けて合格・免除・聞かれている不合格・3回目の不合格）・昇格（class・ranked・challenge）に着いた所を、形・きっかけ
//   （direct：着いた操作のイベントにある、carried：持ち越し）・手前の局面ごとに「シード@操作の番号」で出す。
//   突き合わせでは、表 NOTICE の行がそのとおりの所か（形・きっかけ・手前の局面・操作の番号）を見る
//
// 主ボタンの決め方
//   主ボタン（[data-primary]）をどれにするかは画面（src/ui/screen-*.js）が DOM を組みながら決めていて、node から読み込めない。
//   だから primary.mjs に同じ決め方を書き写した。写しが画面とずれたら気づけるように、primary.check.mjs が、ブラウザで本物の
//   主ボタンを押し続けて Dopa.ui.game.act に渡った操作の並びを、primary.mjs で作った並びと1つずつ突き合わせる。
//   画面（src/ui/）が変わったときと、表を探し直したときは、先にこれを回す（npm run e2e の入口の通信止めを通る）：
//     npm run e2e -- --config tests/e2e/seeds/seeds.config.mjs --target chromium-390x844
//   （ここのファイルは名前が *.e2e.mjs でないので、ふだんの npm run e2e には拾われない）
import { cueWalk, engine, engineConfig, holdFrom, noticeWalk, seniorRecords, termState, walk, DETOURS } from './primary.mjs';
import { readTables } from './tables.mjs';

const argv = process.argv.slice(2);
const opt = (name) => {
  const i = argv.indexOf(name);
  if (i < 0) return null;
  const v = argv[i + 1];
  if (v === undefined || v.startsWith('--')) usage(`${name} の値がない`);
  return v;
};
function usage(msg) {
  console.error(`search.mjs: ${msg}\n使い方は tests/e2e/seeds/search.mjs の先頭のコメント`);
  process.exit(2);
}
const known = new Set(['--to', '--seed', '--detour']);
const flags = new Set(['--hold', '--cue', '--notice']);
for (let i = 0; i < argv.length; i += 1) {
  if (flags.has(argv[i])) continue;
  if (!known.has(argv[i])) usage(`知らない引数 ${argv[i]}`);
  i += 1;
}

const E = engine();
const detourName = opt('--detour');
if (detourName && !DETOURS[detourName]) usage(`寄り道の名前は ${Object.keys(DETOURS).map((n) => `"${n}"`).join('・')} のどれか`);

// ---- シードごとの道 ----
const seedArg = opt('--seed');
if (seedArg) {
  for (const s of seedArg.split(',').map((x) => Number(x.trim()))) {
    if (!Number.isSafeInteger(s)) usage(`シードは整数：${seedArg}`);
    const r = walk(E, s, detourName);
    const can = Object.entries(r.can).map(([k, v]) => `${k}@${v}`).join('・') || 'なし';
    console.log(`シード ${s}${detourName ? `（寄り道 ${detourName}：${r.detoured ? 'した' : 'できる所がない'}）` : ''}：${r.ending}、操作 ${r.steps} 回。${detourName ? '歩いた道' : '主ボタンだけの道'}で寄り道できる所：${can}`);
  }
  process.exit(0);
}
if (detourName) usage('--detour は --seed と一緒に使う');

// ---- 押しっぱなしの道の候補（T-404） ----
if (argv.includes('--hold')) {
  const C = engineConfig();
  const to = Number(opt('--to') || 300);
  if (!Number.isSafeInteger(to) || to < 1) usage('--to は 1 以上の整数');
  const byStop = {};
  let titleBefore = {};
  for (let s = 1; s <= to; s += 1) {
    const w = walk(E, s);
    let st = E.create({ seed: s });
    let prev = null;
    for (const a of w.actions) {
      if (st.phase === 'term' && a.type === 'spin') {
        const h = holdFrom(E, C, st);
        const term = E.view(st).boxer.term;
        const gym = h.screens.filter((x) => x === 'gymrank').length;
        // 防衛戦（王座に挑むもの以外の、王者の試合）を越えたか：押しっぱなしの道のエンジンのイベントを数え直す
        let defense = 0;
        let s2 = st;
        for (let i = 0; i < h.spins; i += 1) {
          const r = E.apply(s2, E.actions(s2).find((x) => x.type === 'spin'));
          if (r.events.some((e) => e.type === 'fightStarted' && e.kind === 'defense')) defense += 1;
          s2 = r.state;
          if (s2.phase === 'rankAnnounce') s2 = E.apply(s2, E.actions(s2).find((x) => x.type === 'next')).state;
        }
        (byStop[h.stop] ||= []).push({ seed: s, term, spins: h.spins, gym, defense, end: h.term, prev });
        if (h.stop === 'fight:title') titleBefore[prev] = (titleBefore[prev] || 0) + 1;
      }
      if (st.phase !== 'term' && st.phase !== 'rankAnnounce') prev = st.phase;
      st = E.apply(st, a).state;
    }
  }
  console.log(`押しっぱなしの道の候補（シード 1〜${to} の主ボタンの道の、練習の「スピン」の前のそれぞれから押し続けたとき）`);
  console.log('止まる画面ごと、spin の数の多い順の先頭8個（シード:期→spin の数〔序列の発表 g・防衛戦 d〕→止まった期）');
  const fmt = (c) => `${c.seed}:${c.term}→${c.spins}${c.gym ? ` g${c.gym}` : ''}${c.defense ? ` d${c.defense}` : ''}→${c.end}`;
  for (const [stop, list] of Object.entries(byStop)) {
    const sorted = list.slice().sort((a, b) => b.spins - a.spins || a.seed - b.seed || a.term - b.term);
    console.log(`  ${stop}（${list.length}）：${sorted.slice(0, 8).map(fmt).join('  ')}`);
  }
  const g2 = Object.values(byStop).flat().filter((c) => c.gym >= 2 && c.term === 0).sort((a, b) => a.seed - b.seed);
  console.log(`  序列の発表を2回以上越える、期0からの道（小さいシード順）：${g2.slice(0, 8).map(fmt).join('  ') || 'なし'}`);
  const d = Object.values(byStop).flat().filter((c) => c.defense >= 1 && c.spins >= 2).sort((a, b) => a.seed - b.seed || a.term - b.term);
  console.log(`  防衛戦を越えて2期以上続く道（小さいシード・期の順）：${d.slice(0, 8).map(fmt).join('  ') || 'なし'}`);
  const titles = byStop['fight:title'] || [];
  console.log(`  王座に挑む試合で止まる道 ${titles.length} 個の spin の数：最大 ${titles.length ? Math.max(...titles.map((c) => c.spins)) : '—'}。その前の止まる画面：${Object.entries(titleBefore).map(([k, v]) => `${k} ${v}`).join('・')}`);
  process.exit(0);
}

// ---- 知らせのあとに着く序列の発表・継承の瞬間の道の候補（T-408・D-120） ----
if (argv.includes('--cue')) {
  const to = Number(opt('--to') || 300);
  if (!Number.isSafeInteger(to) || to < 1) usage('--to は 1 以上の整数');
  const groups = {};
  const add = (k, v) => (groups[k] ||= []).push(v);
  let direct = 0;
  for (let s = 1; s <= to; s += 1) {
    const w = cueWalk(E, s);
    direct += w.direct.length;
    for (const c of w.carried) add(`${c.type}（先輩なし）：${c.before} → ${c.arrive}`, `${s}@${c.at}`);
  }
  const recs = seniorRecords(10);
  for (let s = 1; s <= 20; s += 1) {
    const w = cueWalk(E, s, { saved: recs, seniors: 3 });
    for (const c of w.carried) add(`${c.type}（先輩3人。シード 1〜20）：${c.before} → ${c.arrive}`, `${s}@${c.at}`);
  }
  for (let s = 1; s <= Math.max(to, 1200); s += 1) {
    for (const d of cueWalk(E, s).dropped) add(`捨てる所（先輩なし。シード 1〜${Math.max(to, 1200)}）：${d.type}、${d.before} → ${d.arrive}`, `${s}@${d.at}`);
  }
  console.log(`持ち越しで着く所の候補（主ボタンの道。シード 1〜${to}。着いた操作のイベントにきっかけがある所は ${direct} 個）。シード@操作の番号（0 から）`);
  for (const [k, v] of Object.entries(groups)) console.log(`  ${k}（${v.length}）：${v.slice(0, 12).join('  ')}`);
  process.exit(0);
}

// ---- 知らせの演出（2）の着く所の候補（T-409） ----
if (argv.includes('--notice')) {
  const to = Number(opt('--to') || 300);
  if (!Number.isSafeInteger(to) || to < 1) usage('--to は 1 以上の整数');
  const groups = {};
  const add = (k, v) => (groups[k] ||= []).push(v);
  for (let s = 1; s <= to; s += 1) for (const n of noticeWalk(E, s).notices) add(`${n.form}・${n.cue}（主ボタンの道）：${n.before} →`, `${s}@${n.at}`);
  for (let s = 1; s <= 20; s += 1) {
    const w = noticeWalk(E, s, { detour: 'retire' });
    for (const n of w.notices) if (n.form === 'honor') add(`${n.form}・${n.cue}（寄り道 retire。シード 1〜20）：${n.before} →`, `${s}@${n.at}`);
  }
  console.log(`知らせの演出（2）の着く所の候補（シード 1〜${to}）。シード@操作の番号（0 から）`);
  for (const k of Object.keys(groups).sort()) console.log(`  ${k}（${groups[k].length}）：${groups[k].slice(0, 12).join('  ')}`);
  process.exit(0);
}

// ---- 探す ----
const to = Number(opt('--to') || 300);
if (!Number.isSafeInteger(to) || to < 1) usage('--to は 1 以上の整数');
const t0 = Date.now();
const runs = [];
for (let s = 1; s <= to; s += 1) runs.push(walk(E, s));
const tables = readTables();
console.log(`シード 1〜${to} を主ボタンだけで歩いた（${Date.now() - t0}ms）`);

const byEnd = {};
for (const r of runs) (byEnd[r.ending] ||= []).push(r.seed);
console.log('\n引退の形ごとのシード（数：小さい順の先頭20個）');
for (const [k, v] of Object.entries(byEnd)) console.log(`  ${k} ${v.length}：${v.slice(0, 20).join(',')}`);
const PRIMARY_ENDINGS = ['ageLimit', 'doctorStop', 'proTestFailed', 'gymLeft'];
const strange = Object.keys(byEnd).filter((k) => !PRIMARY_ENDINGS.includes(k));
if (strange.length) console.log(`  注意：主ボタンだけで、選び方にない引退の形が出た（${strange.join('・')}）。選び方を見直す`);

// 寄り道の候補（小さい順）。寄り道したときの引退の形も出す
const CANDIDATES = 8;
const detourCands = {};
console.log(`\n寄り道できるシード（小さい順の先頭${CANDIDATES}個。シード:寄り道したときの引退の形@寄り道する操作の番号）`);
for (const name of Object.keys(DETOURS)) {
  const list = [];
  for (const r of runs) {
    if (r.can[name] === undefined) continue;
    const d = walk(E, r.seed, name);
    list.push({ seed: r.seed, end: d.ending, at: r.can[name] });
  }
  detourCands[name] = list;
  console.log(`  ${name}：${list.slice(0, CANDIDATES).map((c) => `${c.seed}:${c.end}@${c.at}`).join('  ') || 'なし'}`);
}

// ---- 作り直した表（選び方は先頭のコメント） ----
const envs = Object.keys(tables.primarySeeds);
const skip = new Set(tables.flowSeeds);
const pool = Object.fromEntries(PRIMARY_ENDINGS.map((k) => [k, (byEnd[k] || []).filter((s) => !skip.has(s))]));
const take = (k) => (pool[k].length ? pool[k].shift() : null);
const proposed = Object.fromEntries(envs.map((e) => [e, []]));
for (const e of envs) proposed[e][0] = take('ageLimit');
for (const e of envs) proposed[e][1] = take('doctorStop');
for (const e of envs) proposed[e][2] = take('proTestFailed');
for (const e of envs) if (proposed[e][2] === null) proposed[e][2] = take('doctorStop');
for (const e of envs) { proposed[e][3] = take('gymLeft'); proposed[e][4] = take('gymLeft'); }
for (const e of envs) proposed[e][5] = take('gymLeft');
const endOf = Object.fromEntries(runs.map((r) => [r.seed, r.ending]));
const short = envs.filter((e) => proposed[e].includes(null));
console.log('\n作り直した表（through.e2e.mjs に写す形）');
console.log('const PRIMARY_SEEDS = {');
for (const e of envs) console.log(`  '${e}': [${proposed[e].map((s) => (s === null ? 'null' : s)).join(', ')}],`);
console.log('};');
const groups = Object.fromEntries(PRIMARY_ENDINGS.map((k) => [k, []]));
for (const e of envs) for (const s of proposed[e]) if (s !== null) (groups[endOf[s]] ||= []).push(s);
console.log('const PRIMARY_END = {');
for (const [k, v] of Object.entries(groups)) if (v.length) console.log(`  ${v.sort((a, b) => a - b).map((s) => `${s}: '${k}'`).join(', ')},`);
console.log('};');
if (short.length) console.log(`  注意：範囲の中にシードが足りない（${short.join('・')}）。--to を大きくする`);

// ---- 突き合わせ ----
const bad = [];
const mark = (ok, line) => {
  console.log(`  ${ok ? '✓' : '✗'} ${line}`);
  if (!ok) bad.push(line);
};
const endingOf = (s) => (endOf[s] !== undefined ? endOf[s] : walk(E, s).ending);
console.log('\n突き合わせ（いまの through.e2e.mjs・flow.e2e.mjs の表）');
const sameSeeds = JSON.stringify(envs.map((e) => tables.primarySeeds[e])) === JSON.stringify(envs.map((e) => proposed[e]));
mark(sameSeeds, `PRIMARY_SEEDS：作り直した表と${sameSeeds ? '同じ' : `違う（いま ${JSON.stringify(tables.primarySeeds)}）`}`);
const endKeys = Object.keys(tables.primaryEnd).map(Number);
const listed = envs.flatMap((e) => tables.primarySeeds[e]);
mark(endKeys.length === listed.length && listed.every((s) => endKeys.includes(s)), `PRIMARY_END のシード（${endKeys.length}個）が PRIMARY_SEEDS（${listed.length}個）と同じ`);
for (const s of endKeys) {
  const got = endingOf(s);
  mark(got === tables.primaryEnd[s], `PRIMARY_END ${s}：表 ${tables.primaryEnd[s]}、主ボタンだけで ${got}`);
}
for (const d of tables.detours) {
  if (!DETOURS[d.name]) {
    mark(false, `DETOURS ${d.name}：primary.mjs の DETOURS にない寄り道（primary.mjs に足す）`);
    continue;
  }
  const r = walk(E, d.seed, d.name);
  const rank = detourCands[d.name].findIndex((c) => c.seed === d.seed);
  const place = rank >= 0 ? `候補の${rank + 1}番目` : d.seed > to ? `範囲（1〜${to}）の外` : '候補にない';
  mark(r.detoured && r.ending === d.end, `DETOURS ${d.name}（シード ${d.seed}）：${r.detoured ? `寄り道でき、${r.ending} に着く` : '寄り道できる所を通らない'}（表 ${d.end}。${place}）`);
}
for (const s of tables.flowSeeds) {
  const got = endingOf(s);
  mark(got === tables.flowEnd[s], `flow.e2e.mjs END ${s}：表 ${tables.flowEnd[s]}、主ボタンだけで ${got}`);
}
// 押しっぱなしの道（T-404。hold.e2e.mjs の HOLD）
{
  const C = engineConfig();
  for (const [name, h] of Object.entries(tables.hold)) {
    const at = termState(E, h.seed, h.term);
    const r = at ? holdFrom(E, C, at.state) : null;
    mark(!!r && r.spins === h.spins && r.stop === h.stop && r.term === h.end, `HOLD ${name}（シード ${h.seed} の期 ${h.term}）：${r ? `spin ${r.spins}・${r.stop}・期 ${r.term}` : 'その期の練習を通らない'}（表 spin ${h.spins}・${h.stop}・期 ${h.end}）`);
  }
}
// 知らせのあとに着く序列の発表・継承の瞬間の道（T-408・D-120。fx-notice.e2e.mjs の CUE）
{
  let recs = null;
  for (const [name, c] of Object.entries(tables.cue)) {
    const saved = c.seniors ? (recs ||= seniorRecords(10)) : [];
    const w = cueWalk(E, c.seed, { saved, seniors: c.seniors });
    const list = name === 'drop' ? w.dropped : w.carried;
    const hit = list.some((x) => x.at === c.at && x.before === c.before && x.arrive === c.arrive);
    mark(hit, `CUE ${name}（シード ${c.seed}・先輩 ${c.seniors}人）：${name === 'drop' ? '捨てる所' : '持ち越しで着く所'} ${JSON.stringify(list.map((x) => `${x.at}:${x.before}→${x.arrive}`))}（表 ${c.at}:${c.before}→${c.arrive}）`);
  }
}
// 知らせの演出（2）の着く所（T-409。fx-notice2.e2e.mjs の NOTICE）
for (const [name, c] of Object.entries(tables.notice)) {
  const w = noticeWalk(E, c.seed, { detour: c.detour || null });
  const hit = w.notices.some((x) => x.at === c.at && x.before === c.before && x.form === c.form && x.cue === c.cue);
  const same = w.notices.filter((x) => x.form === c.form).map((x) => `${x.at}:${x.before}→${x.cue}`);
  mark(hit, `NOTICE ${name}（シード ${c.seed}${c.detour ? `・寄り道 ${c.detour}` : ''}）：${c.form} に着く所 ${JSON.stringify(same)}（表 ${c.at}:${c.before}→${c.cue}）`);
}
// ほかのテストのシード（引退の形は固定していない。プロの期まで行くかだけ）
const pro = walk(E, tables.oneTap.seed).actions.filter((a) => a.type === 'spin').length;
mark(pro > tables.oneTap.terms, `ONE_TAP（シード ${tables.oneTap.seed}）：主ボタンだけの道でスピン ${pro} 回（プロの期で ${tables.oneTap.terms} 回押せるだけ続くかは through one tap が見る）`);
console.log(`  - SAME_SEED（シード ${tables.sameSeed}）：同じシードで2回通すと同じかを見るだけなので、表の値はない`);

console.log(`\n判定：${bad.length ? `いまの表がずれた（✗ が ${bad.length} 個）。作り直した表と寄り道の候補から探し直す` : 'いまの表のまま使える（through.e2e.mjs・flow.e2e.mjs の表の全部が、表のとおりに着く）'}`);
process.exit(bad.length ? 1 : 0);
