// through.e2e.mjs・flow.e2e.mjs に固定したシードの表を、ファイルの文字から読む部品（T-306。持ち主：e2e）。
// テストのファイルは import すると test() を登録してしまうので、読み込まずに文字から取り出す。
// 読めなければ（書き方が変わったら）例外にする（空の表で「全部一致」と出さないため）
import { readFileSync } from 'node:fs';

const THROUGH = new URL('../through.e2e.mjs', import.meta.url);
const FLOW = new URL('../flow.e2e.mjs', import.meta.url);
const HOLD = new URL('../hold.e2e.mjs', import.meta.url); // T-404
const FX_NOTICE = new URL('../fx-notice.e2e.mjs', import.meta.url); // T-408・D-120
const FX_NOTICE2 = new URL('../fx-notice2.e2e.mjs', import.meta.url); // T-409

// `const NAME = { ... };` か `const NAME = [ ... ];` の中身を取り出して値にする（中身は数・文字列・配列・素のオブジェクトだけ）
function literal(src, name, file) {
  const m = src.match(new RegExp(`^const ${name} = ([\\[{][\\s\\S]*?[\\]}]);$`, 'm'));
  if (!m) throw new Error(`${file} の ${name} が読めない（書き方が変わったら tests/e2e/seeds/tables.mjs を直す）`);
  return new Function(`return (${m[1]});`)();
}

export function readTables() {
  const through = readFileSync(THROUGH, 'utf8');
  const flow = readFileSync(FLOW, 'utf8');
  const primarySeeds = literal(through, 'PRIMARY_SEEDS', 'through.e2e.mjs');
  const primaryEnd = literal(through, 'PRIMARY_END', 'through.e2e.mjs');
  // DETOURS は関数を含むので、各項目の頭の行（name・what・seed・end）だけを読む
  const detours = [...through.matchAll(/^\s*name: '([^']+)', what: '([^']*)', seed: (\d+), end: '([^']+)',$/gm)].map((m) => ({
    name: m[1], what: m[2], seed: Number(m[3]), end: m[4],
  }));
  const at = through.indexOf('const DETOURS = [');
  const count = at < 0 ? 0 : (through.slice(at, through.indexOf('\n];', at)).match(/^ {2}\{$/gm) || []).length;
  if (!detours.length || detours.length !== count) throw new Error(`through.e2e.mjs の DETOURS が読めない（項目 ${count} 個、読めたのは ${detours.length} 個）`);
  const oneTap = literal(through, 'ONE_TAP', 'through.e2e.mjs');
  const sameSeed = Number((through.match(/^const SAME_SEED = (\d+);$/m) || [])[1]);
  const flowSeeds = literal(flow, 'SEEDS', 'flow.e2e.mjs');
  const flowEnd = literal(flow, 'END', 'flow.e2e.mjs');
  // 押しっぱなしの道の表（T-404。hold.e2e.mjs の HOLD。{ 名前: { seed, term, spins, stop, end } }）
  const hold = literal(readFileSync(HOLD, 'utf8'), 'HOLD', 'hold.e2e.mjs');
  // 知らせのあとに着く序列の発表・継承の瞬間の道の表（T-408・D-120。fx-notice.e2e.mjs の CUE。{ 名前: { seed, seniors, at, before, arrive } }）
  const cue = literal(readFileSync(FX_NOTICE, 'utf8'), 'CUE', 'fx-notice.e2e.mjs');
  // 知らせの演出（2）の着く所の表（T-409。fx-notice2.e2e.mjs の NOTICE。{ 名前: { seed, detour?, at, before, form, cue } }）
  const notice = literal(readFileSync(FX_NOTICE2, 'utf8'), 'NOTICE', 'fx-notice2.e2e.mjs');
  return { primarySeeds, primaryEnd, detours, oneTap, sameSeed, flowSeeds, flowEnd, hold, cue, notice };
}
