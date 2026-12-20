'use strict';
// T-307「保存の記録と結果カードに足す、画面に置いた文を config に（足すだけ。E27〜E31）」のテスト。
// docs/api.md 7節「M3 で足すもの（E27〜E31）」と 8節「M3 で足すもの」。D-059・D-076・D-085・D-086。
// どれも足すだけ（乱数を引かない。乱数の進み方・イベント・state は変えない）。足す前と同じことは、
// tests/engine/text-tables.test.js の T-220 の指紋（tests/helpers/fingerprint.js の toBeforeT307* をかける）で確かめる。

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { loadEngine, engineFiles, ROOT } = require('../helpers/engine.js');
const fp = require('../helpers/fingerprint.js');

const Dopa = loadEngine();
const config = Dopa.config;
const plain = (value) => structuredClone(value);
const J = (value) => JSON.stringify(value);
const HISTORY = ['rankHistory', 'fights', 'injuries'];

// 行から termLabel を除いた写し（並びはそのまま）
function withoutLabel(rows) {
  return rows.map((r) => {
    const copy = Object.assign({}, r);
    delete copy.termLabel;
    return copy;
  });
}

// config.js の一部を書き換えたエンジンを別に読み込む（言葉が元の値から作られていることを確かめる）
function loadWithConfigEdit(edits) {
  const sandbox = { console };
  sandbox.globalThis = sandbox;
  const context = vm.createContext(sandbox);
  for (const file of engineFiles()) {
    let code = fs.readFileSync(file, 'utf8');
    if (path.basename(file) === 'config.js') {
      for (const [from, to] of edits) {
        const before = code;
        code = code.replace(from, to);
        assert.notStrictEqual(code, before, 'config.js に ' + from + ' が見つからない');
      }
    }
    vm.runInContext(code, context, { filename: path.relative(ROOT, file) });
  }
  return sandbox.Dopa;
}

// 引退まで通しプレイした終わりの state（保存される形とドクターストップの両方が出るだけの数）
const ENDS = [];
for (let seed = 1; seed <= 240; seed += 1) ENDS.push({ seed, end: fp.playNoBack(Dopa, seed, []) });

// ---------------------------------------------------------------------------
// E28：期の番号だけから作る期の呼び方（Dopa.career.termLabelOf）
// ---------------------------------------------------------------------------
test('E28：termLabelOf は期の番号だけから作る（高校の期は「高N春／秋」、それより後は「N歳 春／秋」）', () => {
  const c = config.career;
  // 高校の最後の期、プロテストの期（いまは 6〜8）、プロの春と秋
  assert.strictEqual(Dopa.career.termLabelOf(0), '高1春');
  assert.strictEqual(Dopa.career.termLabelOf(1), '高1秋');
  assert.strictEqual(Dopa.career.termLabelOf(c.highschoolTerms - 1), '高3秋');
  assert.strictEqual(Dopa.career.termLabelOf(6), '19歳 春');
  assert.strictEqual(Dopa.career.termLabelOf(7), '19歳 秋');
  assert.strictEqual(Dopa.career.termLabelOf(8), '20歳 春');
  assert.strictEqual(Dopa.career.termLabelOf(25), '28歳 秋');
  // 式（docs/api.md 7節 E28）と全部の期で同じ
  for (let term = 0; term <= 2 * (c.hardRetireAge - c.startAge) + 2; term += 1) {
    const season = term % c.termsPerYear === 0 ? '春' : '秋';
    const want = term < c.highschoolTerms ? '高' + (Math.floor(term / c.termsPerYear) + 1) + season : Dopa.career.ageOf(term) + '歳 ' + season;
    assert.strictEqual(Dopa.career.termLabelOf(term), want, 'term=' + term);
  }
});

test('E28：局面 proTest の期の view.boxer.label は「高4春」のまま（変えない）で、termLabel は年齢の呼び方', () => {
  let checked = 0;
  for (let seed = 1; seed <= 40 && checked < 5; seed += 1) {
    fp.playNoBack(Dopa, seed, [], (before) => {
      if (before.phase !== 'proTest' || before.term < config.career.highschoolTerms) return;
      const view = Dopa.engine.view(before);
      assert.ok(view.boxer.label.startsWith('高'), view.boxer.label); // 持ち越しの11（M3 では直さない。D-085 (5)）
      // 結果の形を、この期の行を足した state から作る（期の番号だけで決まり、級を見ない）
      const st = Dopa.util.clone(before);
      st.history.injuries.push({ term: st.term, severity: 'light', at: 'training' });
      st.career.rankHistory.push({ term: st.term, pos: 0, title: null });
      const result = Dopa.record.toResult(st, st.records);
      const want = Dopa.career.ageOf(st.term) + '歳 ' + (Dopa.career.isSpring(st.term) ? '春' : '秋');
      assert.strictEqual(result.injuries[result.injuries.length - 1].termLabel, want);
      assert.strictEqual(result.rankHistory[result.rankHistory.length - 1].termLabel, want);
      assert.notStrictEqual(want, view.boxer.label);
      checked += 1;
    });
  }
  assert.ok(checked >= 5, 'proTest の局面が見つからない: ' + checked);
});

test('E28：プロの期の行の termLabel は、その期の view.boxer.label と同じ文字', () => {
  let pro = 0;
  let highschool = 0;
  for (let seed = 1; seed <= 120; seed += 1) {
    const labels = {};
    const end = fp.playNoBack(Dopa, seed, [], (before) => {
      if (before.phase === 'term') labels[before.term] = { label: Dopa.engine.view(before).boxer.label, cls: before.career.classKey };
    });
    for (const name of HISTORY) {
      for (const row of end.result[name]) {
        const at = labels[row.term];
        assert.ok(at, 'seed=' + seed + ' の ' + name + ' の期 ' + row.term + ' が通っていない');
        if (at.cls !== 'highschool') {
          assert.strictEqual(row.termLabel, at.label, 'seed=' + seed + ' ' + name + ' ' + J(row));
          pro += 1;
        } else if (row.term < config.career.highschoolTerms) {
          assert.strictEqual(row.termLabel, at.label, 'seed=' + seed + ' ' + name + ' ' + J(row));
          highschool += 1;
        }
      }
    }
  }
  assert.ok(pro > 500 && highschool > 100, J({ pro, highschool }));
});

test('E28：view.result の rankHistory・fights・injuries の全部の行に termLabel があり、state の履歴の行には足さない', () => {
  const seen = { rankHistory: 0, fights: 0, injuries: 0 };
  for (const { seed, end } of ENDS) {
    const view = Dopa.engine.view(end);
    const src = { rankHistory: end.career.rankHistory, fights: end.history.fights, injuries: end.history.injuries };
    for (const name of HISTORY) {
      const rows = view.result[name];
      assert.strictEqual(rows.length, src[name].length, 'seed=' + seed + ' ' + name);
      for (const row of rows) {
        assert.strictEqual(typeof row.termLabel, 'string', 'seed=' + seed + ' ' + name);
        assert.strictEqual(row.termLabel, Dopa.career.termLabelOf(row.term), 'seed=' + seed + ' ' + name);
        // 並びは term・termLabel・ほかの項目（docs/api.md 8節の形）
        assert.deepStrictEqual(Object.keys(row).slice(0, 2), ['term', 'termLabel']);
        seen[name] += 1;
      }
      // termLabel を除けば state の行と同じ。state の行には termLabel がなく、state.result の行は写し
      assert.strictEqual(J(withoutLabel(rows)), J(src[name]), 'seed=' + seed + ' ' + name);
      for (const row of src[name]) assert.ok(!('termLabel' in row), 'state の ' + name + ' の行に termLabel が入った');
      end.result[name].forEach((row, i) => assert.notStrictEqual(row, src[name][i], 'state.result の行が state の行そのもの'));
    }
    // view.result は state.result の写し
    assert.strictEqual(J(view.result), J(end.result));
  }
  assert.ok(seen.rankHistory > 0 && seen.fights > 0 && seen.injuries > 0, J(seen));
});

// ---------------------------------------------------------------------------
// E27：保存の記録に経歴
// ---------------------------------------------------------------------------
test('E27：保存の記録の rankHistory・fights・injuries は、同じ state の view.result の同じ項目と同じ（termLabel を含む）', () => {
  let saved = 0;
  let doctorStop = 0;
  for (const { seed, end } of ENDS) {
    const rec = Dopa.save.toRecord(end);
    if (end.ending === 'doctorStop') {
      assert.strictEqual(rec, null, 'ドクターストップの引退を保存した: seed=' + seed);
      doctorStop += 1;
      continue;
    }
    assert.ok(rec, 'seed=' + seed);
    const view = Dopa.engine.view(end);
    for (const name of HISTORY) {
      assert.ok(Array.isArray(rec[name]), 'seed=' + seed + ' ' + name);
      assert.strictEqual(J(rec[name]), J(view.result[name]), 'seed=' + seed + ' ' + name);
    }
    saved += 1;
  }
  assert.ok(saved > 100 && doctorStop > 0, J({ saved, doctorStop }));
});

test('E27：記録の行は写しで、記録を書き換えても state が変わらない', () => {
  const { end } = ENDS.find((x) => x.end.ending !== 'doctorStop' && x.end.history.fights.length && x.end.history.injuries.length);
  const before = J(end);
  const rec = Dopa.save.toRecord(end);
  for (const name of HISTORY) {
    for (const row of rec[name]) {
      row.term = -1;
      row.termLabel = 'x';
    }
    rec[name].push({ term: 99 });
  }
  assert.strictEqual(J(end), before);
});

test('T-501：記録の gymHistory・inherited も行まで写しで、中身は state と同じ。記録の行を書き換えても state が変わらない（D-088）', () => {
  const rows = { gymHistory: 0, inherited: 0 };
  // 継承（inherited）は先輩を選んだプレイにしか出ないので、先輩を選ぶ通しプレイも足す
  const SAVED = fp.makeSaved(Dopa, 6, 9000).saved;
  const withSeniors = [];
  for (let seed = 1; seed <= 120; seed += 1) withSeniors.push({ seed: 's' + seed, end: fp.playNoBack(Dopa, seed, SAVED) });
  for (const { seed, end } of ENDS.concat(withSeniors)) {
    const rec = Dopa.save.toRecord(end);
    if (!rec) continue;
    const pairs = { gymHistory: end.gym.history, inherited: end.history.inherited };
    for (const name of Object.keys(pairs)) {
      assert.strictEqual(J(rec[name]), J(pairs[name]), 'seed=' + seed + ' ' + name);
      assert.notStrictEqual(rec[name], pairs[name], 'seed=' + seed + ' ' + name + ' の並びが同じオブジェクト');
      rec[name].forEach((row, i) => assert.notStrictEqual(row, pairs[name][i], 'seed=' + seed + ' ' + name + '[' + i + '] が同じオブジェクト'));
      rows[name] += rec[name].length;
    }
    const before = J(end);
    for (const row of rec.gymHistory.concat(rec.inherited)) row.term = -1;
    assert.strictEqual(J(end), before, 'seed=' + seed);
  }
  assert.ok(rows.gymHistory > 0 && rows.inherited > 0, J(rows));
});

test('E27：保存の往復（serialize → parse）で、3つの項目と termLabel も含めて同じ記録に戻る。形の版は 1 のまま', () => {
  const records = ENDS.map((x) => Dopa.save.toRecord(x.end)).filter(Boolean);
  const text = Dopa.save.serialize(records);
  assert.strictEqual(JSON.parse(text).format, 1);
  const back = Dopa.save.parse(text);
  assert.strictEqual(back.broken, 0);
  assert.strictEqual(J(back.records), J(records));
  for (const row of back.records) assert.ok(Dopa.save.isValid(row));
  assert.strictEqual(Dopa.save.summary(back.records).count, records.length);
});

test('E27：3つのない記録（M2 までの形）も parse・isValid・summary が読め、summary は3つを見ない', () => {
  const records = ENDS.map((x) => Dopa.save.toRecord(x.end)).filter(Boolean);
  const old = records.map((r) => {
    const copy = JSON.parse(J(r));
    for (const name of HISTORY) delete copy[name];
    return copy;
  });
  const back = Dopa.save.parse(Dopa.save.serialize(old));
  assert.strictEqual(back.broken, 0);
  assert.strictEqual(back.records.length, old.length);
  for (const row of old) assert.ok(Dopa.save.isValid(row));
  assert.strictEqual(J(Dopa.save.summary(old)), J(Dopa.save.summary(records)));
  // 3つが壊れていても（形の違う値でも）、isValid は見ない
  const odd = JSON.parse(J(records[0]));
  odd.rankHistory = 'x';
  odd.fights = null;
  odd.injuries = 3;
  assert.ok(Dopa.save.isValid(odd));
  // 古い形の記録を先輩に連れていっても最後まで遊べる
  const end = fp.playNoBack(Dopa, 5, old.slice(0, 6));
  assert.strictEqual(end.phase, 'result');
});

// ---------------------------------------------------------------------------
// E29：圏外の言い方
// ---------------------------------------------------------------------------
test('E29：config.career.ranking.unrankedLabel は「圏外」で、stages の先頭から作る', () => {
  assert.strictEqual(config.career.ranking.unrankedLabel, '圏外');
  assert.strictEqual(config.career.ranking.unrankedLabel, config.career.ranking.stages[0]);
  const changed = loadWithConfigEdit([["stages: ['圏外',", "stages: ['ランク外',"]]);
  assert.strictEqual(changed.config.career.ranking.unrankedLabel, 'ランク外');
});

// ---------------------------------------------------------------------------
// E30：画面に置いた文を config に（いまの画面の文と1文字も違わない）
// ---------------------------------------------------------------------------
test('E30：言葉の表が docs/api.md 7節 E30 のとおり', () => {
  assert.deepStrictEqual(plain(config.gymTransfer.reasonLabels), {
    proDebut: 'プロ転向を聞きつけて、誘いが来た',
    classA: '昇格を聞きつけて、誘いが来た',
    none: 'ほかのジムから誘いが来た',
  });
  // キーは config.gymTransfer.offerAt のとる値と none
  assert.deepStrictEqual(plain(Object.keys(config.gymTransfer.reasonLabels).sort()), plain(config.gymTransfer.offerAt.concat('none').sort()));
  assert.deepStrictEqual(plain(config.injury.introLabels), { fight: '試合のあとの診断', training: '練習中の診断', none: '診断の結果' });
  assert.deepStrictEqual(plain(config.career.proTest.resultLabels), { pass: '合格', exempt: '免除', fail: '不合格' });
  assert.deepStrictEqual(plain(config.classShift.penaltyLabels), [
    { key: 'staminaToughnessRate', label: '試合のスタミナ・タフネス', withRate: true },
    { key: 'injuryRate', label: '怪我', withRate: true },
    { key: 'powerRate', label: '試合のパンチ力', withRate: true },
    { key: 'opponentBonus', label: '相手が手ごわくなる', withRate: false },
  ]);
  assert.strictEqual(config.classShift.noPenaltyLabel, 'ペナルティなし');
  // 新しい言葉（D-086）
  assert.deepStrictEqual(plain(config.storage.notSavedLabels), {
    seed: 'シード指定の遊びなので、名鑑に残さない',
    failed: '保存できなかったため、名鑑に残らない',
  });
  assert.strictEqual(config.storage.unavailableLabel, 'ブラウザの保存が使えないため、選手を名鑑に残せない');
});

test('E30：penaltyLabels の key は、ずれのペナルティ（classShift の down・up）の項目名を全部覆う', () => {
  const keys = config.classShift.penaltyLabels.map((p) => p.key);
  for (const row of config.classShift.down.concat(config.classShift.up)) {
    for (const key of Object.keys(row)) if (key !== 'diff') assert.ok(keys.includes(key), key);
  }
});

test('E30：penaltyLabels の能力名は config.abilities から作り、「怪我」は growthParts から引かない', () => {
  const changed = loadWithConfigEdit([
    ["label: 'スタミナ',", "label: '持久力',"],
    ["label: 'パンチ力',", "label: '強打',"],
    ["{ key: 'injury', label: '怪我' }", "{ key: 'injury', label: 'けが' }"],
  ]);
  const labels = changed.config.classShift.penaltyLabels.map((p) => p.label);
  assert.deepStrictEqual(plain(labels), ['試合の持久力・タフネス', '怪我', '試合の強打', '相手が手ごわくなる']);
});

// 画面のファイル（src/ui/。読むだけ）。T-308 で画面が config に切り替わったあとは、元の文がなくなり、
// config の名前を引くようになる。どちらかであることを確かめる（切り替える前は、文が1文字も違わないこと）
const uiText = (name) => fs.readFileSync(path.join(ROOT, 'src', 'ui', name), 'utf8');

test('E30：移籍の話の「話が来たわけ」が screen-transfer.js の reasonText と1文字も違わない', () => {
  const text = uiText('screen-transfer.js');
  const m = text.match(/function reasonText\(at\) \{([\s\S]*?)\n  \}/);
  if (!m) {
    assert.ok(text.includes('reasonLabels'), 'reasonText がなく、config.gymTransfer.reasonLabels も引いていない');
    return;
  }
  const body = m[1];
  const table = {};
  for (const hit of body.matchAll(/if \(at === '(\w+)'\) return '([^']*)';/g)) table[hit[1]] = hit[2];
  const last = body.match(/\n\s*return '([^']*)';\s*$/);
  assert.ok(last, 'reasonText の既定の文が読めない');
  table.none = last[1];
  assert.deepStrictEqual(table, plain(config.gymTransfer.reasonLabels));
});

test('E30：怪我の知らせの導入の文が screen-injury.js の introOf と1文字も違わない', () => {
  const text = uiText('screen-injury.js');
  const m = text.match(/function introOf\(at\) \{([\s\S]*?)\n  \}/);
  if (!m) {
    assert.ok(text.includes('introLabels'), 'introOf がなく、config.injury.introLabels も引いていない');
    return;
  }
  const body = m[1];
  const table = {};
  for (const hit of body.matchAll(/if \(at === '(\w+)'\) return '([^']*)';/g)) table[hit[1]] = hit[2];
  const last = body.match(/\n\s*return '([^']*)';\s*$/);
  assert.ok(last, 'introOf の既定の文が読めない');
  table.none = last[1];
  assert.deepStrictEqual(table, plain(config.injury.introLabels));
});

test('E30：プロテストの結果の札が screen-protest.js の札の言葉の表と1文字も違わない', () => {
  const text = uiText('screen-protest.js');
  const m = text.match(/const word = \{([^}]*)\}\[result\];/);
  if (!m) {
    assert.ok(text.includes('resultLabels'), '札の言葉の表がなく、config.career.proTest.resultLabels も引いていない');
    return;
  }
  const table = {};
  for (const hit of m[1].matchAll(/(\w+): '([^']*)'/g)) table[hit[1]] = hit[2];
  assert.deepStrictEqual(table, plain(config.career.proTest.resultLabels));
});

// screen-weight.js を、画面の部品を最小限に似せたうえで読み込み、Dopa.ui.weightCard.penaltyText を本物で呼ぶ。
// penaltyText の口と出る文字は T-308 のあとも変わらない約束（docs/api.md 7節 E30）なので、切り替えの前後どちらでも通る
function loadPenaltyText() {
  const sandbox = { console };
  sandbox.globalThis = sandbox;
  const context = vm.createContext(sandbox);
  for (const file of engineFiles()) vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: path.relative(ROOT, file) });
  sandbox.Dopa.ui = { addScreen() {}, presets: { defaultFor() {}, forScreen() {} } };
  vm.runInContext(uiText('screen-weight.js'), context, { filename: 'src/ui/screen-weight.js' });
  return { Dopa: sandbox.Dopa, penaltyText: sandbox.Dopa.ui.weightCard.penaltyText };
}

// docs/api.md 7節 E30 の見せ方（画面の側に残すもの）で、config の言葉から文を組み立てる
function penaltyFromConfig(choice) {
  if (choice.fit) return '';
  const parts = [];
  for (const item of config.classShift.penaltyLabels) {
    const v = choice.penalty[item.key];
    if (item.withRate) {
      if (v !== 1) parts.push(item.label + '×' + String(Number(v.toFixed(2))));
    } else if (v > 0) parts.push(item.label);
  }
  return parts.length ? parts.join('・') : config.classShift.noPenaltyLabel;
}

test('E30：ずれのペナルティの言葉が screen-weight.js の penaltyText の出す文と1文字も違わない', () => {
  const { Dopa: UiDopa, penaltyText } = loadPenaltyText();
  const seen = new Set();
  // 階級選択の本物の view.choices（適性・減量・増量の全部の幅）
  for (let seed = 1; seed <= 200; seed += 1) {
    let st = Dopa.engine.create({ seed, mode: 'normal' });
    st = Dopa.engine.apply(st, { type: 'chooseMode', mode: 'normal' }).state;
    st = Dopa.engine.apply(st, { type: 'createBoxer', name: 'ずれ' + seed, style: 'boxer' }).state;
    st = Dopa.engine.apply(st, { type: 'next' }).state;
    for (const c of Dopa.engine.view(st).choices) {
      const got = penaltyText(UiDopa.config, plain(c));
      assert.strictEqual(penaltyFromConfig(plain(c)), got, J(c.penalty));
      seen.add(got);
    }
  }
  // 適性でなく、どの項目も効いていない形（noPenaltyLabel）も
  const none = { fit: false, penalty: { staminaToughnessRate: 1, injuryRate: 1, powerRate: 1, opponentBonus: 0 } };
  assert.strictEqual(penaltyText(UiDopa.config, none), penaltyFromConfig(none));
  assert.strictEqual(penaltyFromConfig(none), 'ペナルティなし');
  // 減量の文と増量の文と、適性の空が出た
  assert.ok(seen.has('') && [...seen].some((s) => s.includes('怪我×')) && [...seen].some((s) => s.includes('相手が手ごわくなる')), J([...seen]));
});

// ---------------------------------------------------------------------------
// E31：Dopa.sim.stats の引退の形ごとの割合
// ---------------------------------------------------------------------------
test('E31：endingRates は config.career.endings の全部のキーを持ち、endings[キー] / n と同じ', () => {
  const rows = Dopa.sim.many({ n: 300, mode: 'normal', policy: 'mixed' });
  const stats = Dopa.sim.stats(rows);
  const keys = plain(config.career.endings.map((e) => e.key));
  assert.deepStrictEqual(Object.keys(stats.endingRates), keys);
  let sum = 0;
  for (const key of keys) {
    assert.strictEqual(stats.endingRates[key], (stats.endings[key] || 0) / stats.n, key);
    sum += stats.endingRates[key];
  }
  assert.ok(Math.abs(sum - 1) < 1e-9, String(sum));
  // いまある項目はそのまま（同じ数）
  assert.strictEqual(stats.doctorStopRate, stats.endingRates.doctorStop);
  assert.strictEqual(stats.advisedRate, stats.endingRates.advised);
  assert.strictEqual(stats.ageLimitRate, stats.endingRates.ageLimit);
  assert.deepStrictEqual(Object.keys(stats), [
    'n', 'titleRate', 'domesticRate', 'pacificRate', 'worldRate', 'spinMedian', 'spinP90', 'spinMax', 'spinMean',
    'ageMedian', 'age34Rate', 'topTotal1', 'topTotal01', 'totalMean', 'endings', 'doctorStopRate', 'advisedRate',
    'ageLimitRate', 'honorableAmongTitled', 'defenseMedian', 'defense10Rate', 'savedRate', 'endingRates',
  ]);
});

test('E31：0件の引退の形も 0 で持ち、rows が空なら全部 0', () => {
  const keys = config.career.endings.map((e) => e.key);
  const empty = Dopa.sim.stats([]);
  assert.deepStrictEqual(plain(empty.endingRates), Object.fromEntries(keys.map((k) => [k, 0])));
  // 1つの形だけの rows
  const only = Dopa.sim.stats([{ spins: 10, age: 20, total: 30, ending: 'quit', defenses: 0 }]);
  for (const key of keys) assert.strictEqual(only.endingRates[key], key === 'quit' ? 1 : 0, key);
});
