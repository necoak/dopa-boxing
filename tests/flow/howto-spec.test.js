'use strict';
// T-217 の完了条件4（「準備中」の受け皿が残っていない。画面のない局面に来ても詰まらず、テストで分かる）と、
// 遊び方の画面が企画書17節の7つの節を持つことの、qa が自分で決めた確かめ（持ち主：qa）。
// 正は docs/backlog.md T-217 と docs/game-design.md（14節の最後の文、12節「引退」の保存の行、17節）。
// 実装の中身に合わせず、「出るはずのもの」を先に決めている。

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..', '..');
const UI = path.join(ROOT, 'src', 'ui');
const read = (p) => fs.readFileSync(p, 'utf8');

// docs/backlog.md M2「画面の名前」の23個（docs/api.md 4節の末尾）
const SCREENS = ['title', 'mode', 'create', 'created', 'weight', 'seniors', 'gym', 'gymrank', 'practice', 'fight', 'protest', 'promote',
  'titlechoice', 'advice', 'injury', 'milestone', 'classchange', 'transfer', 'honor', 'result', 'book', 'savefull', 'howto'];
// docs/api.md 4節の表の局面と、その画面
const PHASES = { mode: 'mode', create: 'create', created: 'created', weightClass: 'weight', seniors: 'seniors', gym: 'gym',
  rankAnnounce: 'gymrank', term: 'practice', proTest: 'protest', promote: 'promote', titleChoice: 'titlechoice', advice: 'advice',
  injury: 'injury', milestone: 'milestone', classChange: 'classchange', transfer: 'transfer', result: 'result' };

function registeredScreens() {
  const names = [];
  for (const f of fs.readdirSync(UI)) {
    if (!/^screen-.*\.js$/.test(f)) continue;
    const m = read(path.join(UI, f)).match(/registerScreen\(\s*'([a-z]+)'/g) || [];
    for (const x of m) names.push(x.match(/'([a-z]+)'/)[1]);
  }
  return names.sort();
}

test('T-217 登録された画面が「画面の名前」の表の23個と同じ（準備中の画面がない）', () => {
  assert.deepEqual(registeredScreens(), SCREENS.slice().sort());
});

test('T-217 「準備中」の受け皿が src と dist に残っていない', () => {
  const targets = [];
  for (const dir of ['src/ui', 'src/styles']) {
    for (const f of fs.readdirSync(path.join(ROOT, dir))) if (/\.(js|css)$/.test(f)) targets.push(path.join(ROOT, dir, f));
  }
  targets.push(path.join(ROOT, 'src', 'index.html'));
  const dist = path.join(ROOT, 'dist', 'index.html');
  if (fs.existsSync(dist)) targets.push(dist);
  for (const f of targets) {
    const code = read(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"])\/\/.*$/gm, '$1');
    assert.ok(!/showPending|pending-body|pending-text|pending-phase|data-screen["']?\s*[,=]\s*["']pending|'pending'/.test(code), path.relative(ROOT, f) + ' に準備中の受け皿の名残');
    assert.ok(!code.includes('準備中'), path.relative(ROOT, f) + ' に「準備中」の文字');
  }
});

test('T-217 局面の表（game.screenOf）が全17局面を登録済みの画面へ結ぶ', () => {
  const sandbox = { Dopa: { ui: {} }, console };
  sandbox.globalThis = sandbox;
  const ctx = vm.createContext(sandbox);
  vm.runInContext(read(path.join(UI, 'game.js')), ctx);
  const game = sandbox.Dopa.ui.game;
  const reg = new Set(registeredScreens());
  for (const [phase, screen] of Object.entries(PHASES)) {
    assert.equal(game.screenOf(phase), screen, phase);
    assert.ok(reg.has(screen), screen + ' が登録されていない');
  }
  assert.equal(game.screenOf('noSuchPhase'), null);
});

// 画面のない局面に来たとき：例外も console.error も出さず、state を捨ててタイトルへ戻し、印を残す。そのあと遊び直せる
test('T-217 画面のない局面に来ても詰まらず、印が残る（game.go）', () => {
  const shows = [];
  const errors = [];
  const ui = {
    show: (name, opts) => shows.push([name, opts && opts.unknown !== undefined ? opts.unknown : null]),
    hasScreen: (name) => SCREENS.includes(name),
    params: { seed: '5' },
  };
  let phase = 'bogusPhase';
  const engine = {
    create: (o) => ({ phase, seed: o.seed }),
    actions: () => [],
    view: (s) => s,
  };
  const sandbox = { Dopa: { ui, engine }, console: { ...console, error: (...a) => errors.push(a) } };
  sandbox.globalThis = sandbox;
  const ctx = vm.createContext(sandbox);
  vm.runInContext(read(path.join(UI, 'game.js')), ctx);
  const game = sandbox.Dopa.ui.game;

  assert.doesNotThrow(() => game.start());
  assert.deepEqual(shows, [['title', 'bogusPhase']], 'title へ戻し、局面の名前を印に残す');
  assert.equal(game.state, null, 'state を捨てる');
  assert.equal(game.lostPhase, 'bogusPhase');
  assert.deepEqual(errors, [], 'console.error を出さない');

  // 次の「はじめる」は新しい state で進める（詰まらない）
  phase = 'mode';
  assert.doesNotThrow(() => game.start());
  assert.deepEqual(shows[1], ['mode', null], '次は mode へ進む（印は付かない）');
  assert.ok(game.state && game.state.phase === 'mode');
});

// 企画書の文から先に決めた「出るはず」：画面の組み立てが config の値を読んでいて、書き写していない（K5・完了条件2）
test('T-217 遊び方の画面は数を config から出し、傷病名・内部の点数を出さない', () => {
  const code = read(path.join(UI, 'screen-howto.js')).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"])\/\/.*$/gm, '$1');
  for (const w of ['評価', '試合力', 'ライン']) assert.ok(!code.includes(w), w + ' を画面に出さない（企画書 U9）');
  assert.ok(!/config\.injury\.labels|injury\.labels/.test(code), '傷病の言い方（injury.labels）を読まない');
  for (const src of ['config.reel.tiers', 'config.modes', 'config.perks', 'config.gyms', 'config.weightClasses', 'config.storage.maxBoxers']) {
    assert.ok(code.includes(src), src + ' から出していない');
  }
  assert.ok(/Dopa\.|ui\.gymText/.test(code));
  // 保存の数（200）や役の確率の数字を直に書いていない
  assert.ok(!/\b(200|44\.2|20\.2)\b/.test(code), '数を書き写している');
  // 企画書14節の最後の文の語
  assert.ok(code.includes('もらえる経験値が少ない') && code.includes('育ち切ると通常よりやや弱いか同じくらい'));
});
