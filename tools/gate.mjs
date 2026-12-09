// 品質ゲートを決まった順に全部回して、1つの表にまとめる（D-044。持ち主：qa）。
// 実装した人も、検証する qa も、状況を集める PMO も、受け入れる PO も、同じこのコマンドの同じ表を見る。
//
//   node tools/gate.mjs                全部（ビルド → テスト → 静的チェック → 画面 → バランス）
//   node tools/gate.mjs --quick        バランス（node tools/sim.mjs。数分かかる）を省く
//   node tools/gate.mjs --only build,test,check,screen,sim   回すものを選ぶ
//   node tools/gate.mjs --shot         画面のゲートを e2e ではなく tools/shot.mjs で回す（実装の担当が自分で確かめるとき。
//                                      e2e は基準画像のない画面を見つけると画像を書き足すので、回すのはテストエージェントに任せる）
//   node tools/gate.mjs --json PATH    結果を JSON でも書く（既定は書かない。置き場は .gate/ を勧める）
//   node tools/gate.mjs --verbose      各コマンドの出力をそのまま流す（既定は不合格のものだけ末尾を出す）
//
// 画面のゲート：e2e の準備ができていれば npm run e2e（基準画像との比較まで）、できていなければ
// node tools/shot.mjs（自己テストとスクリーンショットだけ。比較はしない）に切り替え、表に「e2e は回せない」と出す。
// 終了コード：全部合格なら 0、1つでも不合格なら 1。「回せない」は不合格にしないが、表と最後の行に必ず出す
// （見ていないものを合格と読まないため）。
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const flag = (name) => {
  const i = argv.indexOf(name);
  if (i < 0) return false;
  argv.splice(i, 1);
  return true;
};
const value = (name) => {
  const i = argv.indexOf(name);
  if (i < 0) return null;
  const v = argv[i + 1];
  argv.splice(i, 2);
  return v ?? null;
};
const quick = flag('--quick');
const verbose = flag('--verbose');
const forceShot = flag('--shot');
const jsonPath = value('--json');
const only = value('--only');
if (flag('--help') || argv.length) {
  console.log('使い方: node tools/gate.mjs [--quick] [--shot] [--only build,test,check,screen,sim] [--json PATH] [--verbose]');
  process.exit(argv.length ? 2 : 0);
}

const ALL = ['build', 'test', 'check', 'screen', 'sim'];
const wanted = only ? only.split(',').map((s) => s.trim()) : quick ? ALL.filter((g) => g !== 'sim') : ALL;
const unknown = wanted.filter((g) => !ALL.includes(g));
if (unknown.length) {
  console.error(`知らないゲート: ${unknown.join(', ')}（使えるのは ${ALL.join(', ')}）`);
  process.exit(2);
}

const TAIL_LINES = 40; // 不合格のときに出す出力の末尾の行数
const NOT_READY = 3; // tools/e2e.mjs の「準備が足りない」

function run(cmd, args) {
  const started = Date.now();
  const r = spawnSync(cmd, args, { cwd: root, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: verbose ? ['ignore', 'inherit', 'inherit'] : 'pipe' });
  const out = `${r.stdout || ''}${r.stderr || ''}`;
  return { status: r.status ?? 1, out, seconds: (Date.now() - started) / 1000 };
}
const node = (...args) => run(process.execPath, args);
const pick = (out, re) => {
  const m = out.match(re);
  return m ? m[1] : null;
};
const lastLine = (out, re) => out.split('\n').filter((l) => re.test(l)).pop() || '';

const gates = {
  build() {
    const r = node('tools/build.mjs');
    const size = pick(r.out, /dist\/index\.html: (\d+ バイト（[^）]*）)/);
    return { name: 'ビルド', cmd: 'node tools/build.mjs', ...r, detail: size ? `dist/index.html ${size}` : '' };
  },
  test() {
    const r = node('--test', 'tests/');
    const n = (k) => pick(r.out, new RegExp(`^# ${k} (\\d+)`, 'm'));
    return { name: '単体・通しテスト', cmd: 'node --test tests/', ...r, detail: `${n('pass') ?? '?'}件合格 / ${n('fail') ?? '?'}件不合格（全${n('tests') ?? '?'}件）` };
  },
  check() {
    const r = node('tools/check.mjs');
    return { name: '静的チェック', cmd: 'node tools/check.mjs', ...r, detail: lastLine(r.out, /^結果:/).replace(/^結果:\s*/, '') };
  },
  screen() {
    const ready = forceShot ? { status: -1, out: '' } : node('tools/e2e.mjs', '--check');
    if (ready.status === 0) {
      const r = node('tools/e2e.mjs', '--no-build');
      const tests = lastLine(r.out, /^\s*Tests\s/).trim().replace(/\s+/g, ' ');
      return { name: '画面（e2e）', cmd: 'npm run e2e', ...r, detail: tests };
    }
    const why = forceShot ? '--shot を付けたので回していない' : ready.status === NOT_READY ? (ready.out.split('\n').find((l) => /^e2e: /.test(l)) || '').replace(/^e2e:\s*/, '') : `tools/e2e.mjs --check が ${ready.status} で終わった`;
    const r = node('tools/shot.mjs', '--no-build');
    const shots = lastLine(r.out, /撮影/).trim();
    return {
      name: forceShot ? '画面（shot）' : '画面（shot。e2e は回せない）',
      cmd: 'node tools/shot.mjs',
      ...r,
      detail: `${lastLine(r.out, /^結果:/).replace(/^結果:\s*/, '')}${shots ? `、${shots}` : ''}`,
      notRun: [`e2e（基準画像との比較）：${why || ready.out.trim().split('\n')[0]}`],
    };
  },
  sim() {
    const r = node('tools/sim.mjs');
    return { name: 'バランス', cmd: 'node tools/sim.mjs', ...r, detail: `不変条件 ${lastLine(r.out, /^結果:/).replace(/^結果:\s*/, '')}` };
  },
};

const results = [];
const notRun = [];
for (const key of ALL) {
  if (!wanted.includes(key)) {
    if (!only) notRun.push(`${key}：--quick で省いた`);
    continue;
  }
  process.stderr.write(`[gate] ${key} …\n`);
  const g = gates[key]();
  results.push({ key, name: g.name, cmd: g.cmd, ok: g.status === 0, status: g.status, seconds: g.seconds, detail: g.detail });
  if (g.notRun) notRun.push(...g.notRun);
  if (g.status !== 0 && !verbose) {
    console.log(`\n---- ${g.name}（${g.cmd}）の出力の末尾 ----`);
    console.log(g.out.trimEnd().split('\n').slice(-TAIL_LINES).join('\n'));
    console.log('----');
  }
  // ビルドが通らなければ、あとは回しても意味がない
  if (key === 'build' && g.status !== 0) {
    notRun.push('test・check・screen・sim：ビルドが通らないので回していない');
    break;
  }
}

const rev = run('git', ['rev-parse', '--short', 'HEAD']).out.trim();
const dirty = run('git', ['status', '--porcelain']).out.trim().split('\n').filter(Boolean).length;
console.log(`\n品質ゲート（HEAD ${rev || '?'}${dirty ? `＋未コミットの変更 ${dirty} ファイル` : '、作業ツリーはきれい'}）\n`);
console.log('| ゲート | コマンド | 判定 | 中身 | 秒 |');
console.log('| --- | --- | --- | --- | --- |');
for (const r of results) console.log(`| ${r.name} | \`${r.cmd}\` | ${r.ok ? '合格' : '**不合格**'} | ${r.detail || ''} | ${r.seconds.toFixed(1)} |`);
for (const n of notRun) console.log(`\n回していないもの：${n}`);

const failed = results.filter((r) => !r.ok);
const verdict = failed.length ? `不合格 ${failed.length}件（${failed.map((r) => r.name).join('、')}）` : `回した ${results.length}件はすべて合格${notRun.length ? `（回していないものが ${notRun.length}件ある）` : ''}`;
console.log(`\n結果: ${verdict}`);

if (jsonPath) {
  const p = join(root, jsonPath);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, `${JSON.stringify({ head: rev, dirty, results, notRun, ok: failed.length === 0 }, null, 1)}\n`);
}
process.exit(failed.length ? 1 : 0);
