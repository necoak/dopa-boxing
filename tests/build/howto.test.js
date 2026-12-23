'use strict';
// 遊び方の画面と、画面の登録の仕上げ（T-217。docs/backlog.md M2 の T-217 の完了条件2・4）。
// UI のファイル（自己テストを除く。src/ui/order.json の順）とエンジンを document のない vm に読み込んで、
//   - listScreens() が「画面の名前」の表（docs/backlog.md M2 の22個と、M3 で足した sim。T-305 から23個）と同じ
//   - エンジンのどの局面（docs/api.md 4節の表）にも、登録した画面がある（「準備中」の受け皿を消した）
//   - 遊び方の中身（Dopa.ui.howto.model）が7つの節で、表の数字と名前を config から出している（config を変えると中身が変わる）
// を確かめる。画面に出ているか（DOM）は、遊び方の画面の自己テスト（src/ui/selftest-howto.js）が見る。

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { engineFiles, ROOT } = require('../helpers/engine.js');

const UI_DIR = path.join(ROOT, 'src', 'ui');

function load() {
  const sandbox = { console };
  sandbox.globalThis = sandbox;
  const context = vm.createContext(sandbox);
  const ui = JSON.parse(fs.readFileSync(path.join(UI_DIR, 'order.json'), 'utf8')).filter((n) => !/^selftest/.test(n));
  for (const file of [...engineFiles(), ...ui.map((n) => path.join(UI_DIR, n))]) {
    vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: path.relative(ROOT, file) });
  }
  return sandbox.Dopa;
}

const plain = (x) => JSON.parse(JSON.stringify(x));

// 傷病の言い方の決まった語（T-505。T-509 の下ごしらえ。D-135 (4)）：config.injury.labels に頼らずに見る語。
// もとの config.injury.labels の3つの言い方と「骨折」「打撲」「肋骨」。自己テスト（src/ui/selftest-howto.js・selftest-injury.js）の
// INJURY_WORDS と同じ6語（自己テストの側は dist に入るので文字コードで書いている。このファイルは dist に入らない）
const INJURY_WORDS = ['カット・打撲', '拳・肋骨の骨折', '目・頭部の怪我', '骨折', '打撲', '肋骨'];

// docs/backlog.md M2「画面の名前（22個）」の表と、M3「画面の名前（M3 で足すもの）」の表（T-305 の sim）の行（画面名と局面の欄）
function screenTable() {
  const md = fs.readFileSync(path.join(ROOT, 'docs', 'backlog.md'), 'utf8');
  const rows = [];
  for (const head of ['### 画面の名前（22個）', '### 画面の名前（M3 で足すもの）']) {
    const at = md.indexOf(head);
    assert.ok(at >= 0, `docs/backlog.md に「${head.slice(4)}」の表がない`);
    let inTable = false;
    for (const line of md.slice(at).split('\n').slice(1)) {
      if (/^#/.test(line)) break;
      // 見出しの下の最初の表だけを読む（M3 の節は、表のあとに同じ形の「見本の名前」の表が続く）
      if (/^\|/.test(line)) inTable = true;
      else if (inTable) break;
      const m = line.match(/^\| `([a-z]+)` \| [^|]* \| ([^|]*) \|/);
      if (m) rows.push({ screen: m[1], phase: m[2].trim() });
    }
  }
  return rows;
}

// docs/api.md 4節の局面の表の phase
function phases() {
  const md = fs.readFileSync(path.join(ROOT, 'docs', 'api.md'), 'utf8');
  const at = md.indexOf('## 4. 局面');
  assert.ok(at >= 0, 'docs/api.md に4節の局面の表がない');
  // 節の最初の表（phase の列の表）だけを読む。そのあとの「局面と1対1でない画面」の表は画面名の表なので読まない
  const out = [];
  let inTable = false;
  for (const line of md.slice(at).split('\n').slice(1)) {
    if (/^## /.test(line)) break;
    if (/^\| phase \|/.test(line)) { inTable = true; continue; }
    if (inTable && !/^\|/.test(line)) break;
    const m = inTable && line.match(/^\| `([A-Za-z]+)` \|/);
    if (m) out.push(m[1]);
  }
  return out;
}

// model の中の文字を全部つなぐ
function allText(sections) {
  return JSON.stringify(plain(sections));
}

test('T-217・T-305：listScreens() が「画面の名前」の表の23個（M2 の22個と M3 の sim）と同じ（足りない・余る画面がない）', () => {
  const Dopa = load();
  const want = screenTable().map((r) => r.screen);
  assert.equal(want.length, 23, '「画面の名前」の表が読めていない');
  assert.ok(want.includes('sim'), 'M3 の「画面の名前」の表が読めていない');
  assert.deepEqual([...plain(Dopa.ui.listScreens())].sort(), [...want].sort());
  assert.ok(Dopa.ui.hasScreen('howto'));
});

test('T-217：エンジンのどの局面にも画面がある（「準備中」の受け皿がない）', () => {
  const Dopa = load();
  const list = phases();
  assert.ok(list.length >= 17, `局面の表が読めていない（${list.length}個）`);
  for (const phase of list) {
    const name = Dopa.ui.game.screenFor(phase);
    assert.ok(name && Dopa.ui.hasScreen(name), `局面 ${phase} の画面（${name}）が登録されていない`);
  }
  const game = fs.readFileSync(path.join(UI_DIR, 'game.js'), 'utf8').replace(/\/\/.*$/gm, '');
  assert.ok(!/準備中|function pending/.test(game), 'game.js に「準備中」の受け皿が残っている');
  for (const css of ['parts.css']) assert.ok(!/\.pending/.test(fs.readFileSync(path.join(ROOT, 'src', 'styles', css), 'utf8')), `${css} に .pending が残っている`);
});

// M6 の T-612：企画書17節の7つの節に、モードの違い（modes）・素質の天井と伸びしろ（ceiling）・必殺技（skills）・試合（fight）を足して11
test('T-217・T-612：遊び方は11の節（企画書17節の7つの順に、M6 で足した4つ）で、見本は既定だけ', () => {
  const Dopa = load();
  const sections = Dopa.ui.howto.model(Dopa.config);
  assert.deepEqual(plain(sections.map((s) => s.key)), ['modes', 'roles', 'ceiling', 'rates', 'perks', 'skills', 'fight', 'weight', 'gyms', 'injury', 'save']);
  for (const s of sections) {
    assert.ok(s.title, `${s.key} に見出しがない`);
    assert.ok(s.blocks.length > 0, `${s.key} に中身がない`);
  }
  assert.deepEqual(plain(Dopa.ui.listPresets().filter((p) => p.screen === 'howto')), []);
});

test('T-217・T-612：役の表・特殊能力・階級・ジム・怪我・モード・素質・必殺技・下馬評の表は config のまま（行の数と並び）', () => {
  const Dopa = load();
  const C = Dopa.config;
  const sections = Dopa.ui.howto.model(C);
  const block = (key, type) => sections.find((s) => s.key === key).blocks.find((b) => b.type === type);
  assert.deepEqual(plain(block('roles', 'table').rows.map((r) => r.key)), plain(C.reel.tiers.map((t) => t.key)));
  assert.deepEqual(plain(block('rates', 'table').rows.map((r) => r.key)), plain([...C.growthParts, ...C.growthExtras].map((p) => p.key)));
  const perks = block('perks', 'perks').groups;
  assert.deepEqual(plain(perks.map((g) => g.label)), plain([C.perks.kindLabels.talent, C.perks.kindLabels.rare, C.perks.kindLabels.minus]));
  assert.deepEqual(plain(perks.flatMap((g) => g.items.map((p) => [p.label, p.note]))), plain([...C.perks.talents, ...C.perks.rare, ...C.perks.minus].map((p) => [p.label, p.note])));
  assert.deepEqual(plain(block('weight', 'weights').rows.map((r) => r.key)), plain(C.weightClasses.map((w) => w.key)));
  assert.deepEqual(plain(block('gyms', 'gyms').rows.map((g) => [g.key, g.stars])), plain(C.gyms.map((g) => [g.key, g.stars])));
  assert.deepEqual(plain(block('injury', 'table').rows.map((r) => r.cells[0])), plain(C.injury.severity.map((s) => s.label)));
  // T-612
  const modes = block('modes', 'table');
  assert.deepEqual(plain(modes.head.slice(1)), plain(C.modes.map((m) => m.label)), 'モードの表の列はモードの数');
  for (const r of modes.rows) assert.equal(r.cells.length, C.modes.length + 1, `モードの表の ${r.key} の行`);
  assert.deepEqual(plain(block('ceiling', 'table').rows.map((r) => r.key)), plain(Object.keys(C.ceilings.bands)));
  const styles = sections.find((s) => s.key === 'ceiling').blocks.filter((b) => b.type === 'table')[1];
  assert.deepEqual(plain(styles.rows.map((r) => r.key)), plain(C.styles.map((st) => st.key)));
  const skills = block('skills', 'skills').groups;
  assert.deepEqual(plain(skills.map((g) => g.line)), plain(C.skillLines.map((l) => l.key)));
  assert.deepEqual(plain(skills.flatMap((g) => g.items.map((k) => [k.key, k.label, k.note]))), plain(C.skillLines.flatMap((l) => C.skills.filter((k) => k.line === l.key).map((k) => [k.key, k.label, k.note]))));
  assert.equal(skills.flatMap((g) => g.items).length, C.skills.length, '必殺技は全部');
  assert.deepEqual(plain(block('fight', 'odds').rows.map((r) => [r.key, r.label])), plain(C.fight.strengthBands.map((b) => [b.key, b.label])));
});

test('T-217：表の数字と名前は config から出す（config を変えると、遊び方の中身も変わる）', () => {
  const Dopa = load();
  const C = plain(Dopa.config);
  // 変える前に出ていない値にする
  C.reel.tiers[0].prob = 0.321;
  C.reel.tiers[3].growth = [7, 9];
  C.reel.tiers[1].label = '小さめ';
  C.modes[1].growthRate = 0.77;
  // T-612（M6）：モードの abilityCap と seniors.totalCap はなくなった（T-603）。代わりに、M6 で足した節の値を変える
  C.modes[1].note = '試しのモードの説明';
  C.modes[1].ceilingOffset = -7;
  C.modes[0].declineStartAge = 27;
  C.ceilings.bands.strong = [91, 99];
  C.ceilings.rates.weak = 0.65;
  C.ceilings.overflowRate = 0.4;
  C.ceilings.floors.dopa = 4;
  C.skills[0].label = '試しの技';
  C.skills[0].learn.min = 57;
  C.skillLearn.streakAt = 4;
  C.fight.bout.mark.downWeight = 9;
  C.fight.bout.down.tkoDowns = 4;
  C.fight.strengthBands[1].label = '試しの有利';
  C.career.comebackWins = 2;
  C.legacyModes[0].label = '試しの旧モード';
  C.storage.maxBoxers = 17;
  C.perks.max = 4;
  C.perks.rare[0].note = '試しの説明';
  C.gyms[0].note = '試しのひとこと';
  C.gyms[0].stars.training = 1;
  C.injury.severity[0].rate = 0.55;
  C.injury.base.fight = 0.12;
  C.classShift.maxChanges = 5;
  C.seniors.max = 4;
  const sections = Dopa.ui.howto.model(C);
  const table = (key) => sections.find((s) => s.key === key).blocks.find((b) => b.type === 'table');
  const roles = table('roles').rows;
  assert.equal(roles[0].cells[2], '32.1%');
  assert.equal(roles[3].cells[1], '+7〜9');
  assert.equal(roles[1].cells[0], '小さめ');
  const rates = table('rates').rows;
  assert.ok(rates.find((r) => r.key === 'mode').cells[1].includes(C.modes[1].label + '×0.77'));
  assert.ok(rates.find((r) => r.key === 'seniors').cells[1].includes('4人まで'));
  const modesTable = table('modes').rows;
  assert.deepEqual(plain(modesTable.find((r) => r.key === 'ceiling').cells.slice(1)), ['+2', '−7']);
  assert.equal(modesTable.find((r) => r.key === 'decline').cells[1], '27歳');
  const bands = table('ceiling').rows;
  assert.deepEqual(plain(bands[0].cells.slice(1)), ['91〜99', '×1.1']);
  assert.equal(bands.find((r) => r.key === 'weak').cells[2], '×0.65');
  const text = allText(sections);
  for (const want of [
    '17人まで', '1人4つまで', '試しの説明', '試しのひとこと', '（12%）', '1プレイで5回まで',
    C.modes[1].label + 'は試しのモードの説明', '×0.4で回る', 'ドパ級+4', '試しの技', '57以上', '4連勝した期', '当てた数の9発ぶん', 'ダウンが4つ', '試しの有利', '2勝するまで', '「試しの旧モード」',
  ]) {
    assert.ok(text.includes(want), `config を変えたのに「${want}」が出ていない`);
  }
  assert.equal(table('injury').rows[0].cells[1], '55%');
  const gym = sections.find((s) => s.key === 'gyms').blocks.find((b) => b.type === 'gyms').rows[0];
  assert.equal(gym.stars.training, 1);
});

// M6 の T-612：企画書14節の文は「接待は王座を獲りやすく、ドクターストップで終わらない。代わりに、育つ選手は小粒になる」になった
// （モードの違いの節。config.modes の note から）。能力の上限（前の abilityCap）と先輩の合計の上限は出さない
test('T-217・T-612：接待の文（企画書14節）があり、能力の上限・先輩の上限・傷病名・内部の点数の言葉がない', () => {
  const Dopa = load();
  const C = Dopa.config;
  const sections = Dopa.ui.howto.model(C);
  const text = allText(sections);
  const easy = C.modes.find((m) => m.key === 'veryEasy');
  assert.equal(easy.label, '接待');
  assert.ok(text.includes('接待は王座を獲りやすく、ドクターストップで終わらない。代わりに、育つ選手は小粒になる'), '企画書14節の文がない');
  for (const w of ['能力の上限', '最大+', 'undefined', 'NaN', '超接待']) assert.ok(!text.includes(w), `「${w}」が出ている`);
  const labels = C.injury.labels || {};
  for (const k of Object.keys(labels)) assert.ok(!text.includes(labels[k]), `傷病の言い方「${labels[k]}」が出ている`);
  for (const w of INJURY_WORDS) assert.ok(!text.includes(w), `傷病の言い方「${w}」が出ている`);
  for (const w of ['ライン', '試合力', '評価']) assert.ok(!text.includes(w), `「${w}」が出ている`);
});

// T-505（T-509 の下ごしらえ。D-135 (4)）：config.injury.labels がなくなっても（T-509 で消す）、遊び方の中身は作れて、
// 決まった語（INJURY_WORDS）の検査は空にならない
test('T-505：config.injury.labels がなくても遊び方の中身が作れ、傷病の言い方の決まった語が出ていない', () => {
  const Dopa = load();
  const C = JSON.parse(JSON.stringify(Dopa.config));
  delete C.injury.labels;
  const text = allText(Dopa.ui.howto.model(C));
  assert.ok(INJURY_WORDS.length >= 6, '決まった語が空');
  for (const w of INJURY_WORDS) assert.ok(!text.includes(w), `傷病の言い方「${w}」が出ている`);
});

// 自己テストの決まった語（文字コードで書いたもの）が、このファイルの INJURY_WORDS と同じ6語で、ふつうの文字を書いていない
test('T-505：遊び方と怪我の知らせの自己テストの決まった語が INJURY_WORDS と同じで、文字コードで書いてある', () => {
  for (const name of ['selftest-howto.js', 'selftest-injury.js']) {
    const src = fs.readFileSync(path.join(UI_DIR, name), 'utf8');
    const m = /const INJURY_WORDS = (\[[^\]]*\]);/.exec(src);
    assert.ok(m, `${name} に INJURY_WORDS がない`);
    assert.deepEqual(plain(vm.runInNewContext(m[1])), INJURY_WORDS, `${name} の決まった語`);
    for (const w of INJURY_WORDS) assert.ok(!src.includes(w), `${name} に「${w}」をふつうの文字で書いている（dist の検査に当たる）`);
  }
});
