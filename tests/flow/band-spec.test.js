'use strict';
// 練習の上の帯の検査（T-209 の独立検証。qa）。企画書8節・9節・12節・13節の文から期待値を書き、
// 本物のエンジンをランダムな操作で回して、各期（局面 term）の view から帯に出すもの（ui.band.rows）を確かめる。
//
// 企画書から決めた期待：
//   - 1戦以上して負けのない選手の帯だけ、色が変わる（無敗の印）。0戦は無敗にしない（8節）
//   - 王座を保持しているときだけ王座名と防衛の回数を出す。ランキング「N位」は王座がなくランカーのときだけ（12節）
//   - 期の呼び方に年齢が入っている期は、年齢を別に出さない（PO の決定 2026-12-13。「21歳秋　21歳」の重なり）
//   - 怪我は軽傷・中傷の別だけを出し、傷病名は出さない（9節、CLAUDE.md）。帯の言い方に「評価」「試合力」「ライン」を使わない（U9）
//   - 連勝は2以上のときだけ「N連勝」。出す連勝の数は view の値と同じ（画面が数え直さない）
// 帯の描画（DOM）はここでは見ない（e2e が見る）。rows() は DOM に触らない関数。

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { loadEngine } = require('../helpers/engine.js');

const Dopa = loadEngine();
const config = Dopa.config;
const MODE_KEYS = config.modes.map((m) => m.key);

// 帯は言い方を Dopa.config から読む（T-222。序列の立場は config.gymRank の label、次の期に効くことは view.condition の label）。
// 本物のエンジンの config を渡して読み込む（config がないと、言い方を調べる検査が何も調べなくなる）
const sandbox = { console, Dopa: { ui: {}, config } };
sandbox.globalThis = sandbox;
vm.runInContext(
  fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'ui', 'band.js'), 'utf8'),
  vm.createContext(sandbox)
);
const band = sandbox.Dopa.ui.band;

// 画面に出さない傷病名（tools/check.mjs の一覧のうち、帯の言い方に入りうるもの）
const INJURY_NAMES = ['網膜', '硬膜', '脳出血', '脳損傷', '失明', '眼底', 'パンチドランカー', '骨折', '脱臼', '断裂', '打撲', '裂傷'];
const BANNED_WORDS = ['評価', '試合力', 'ライン'];

function textOf(b) {
  const parts = [b.label, b.age, b.classLabel, b.gymKind, b.gymName, b.gymRank, b.record, b.ko, b.streak, b.title, b.defenses, b.rankPos, b.stage, b.nextGoal, b.aging];
  b.conditions.forEach((c) => { parts.push(c.name, c.note); });
  return parts.filter((x) => typeof x === 'string').join(' ');
}

function collect(seeds, maxTerms) {
  const seen = [];
  for (let seed = 1; seed <= seeds; seed += 1) {
    const pick = Dopa.rng.create(Dopa.rng.toSeed(seed) ^ 0x2545f491);
    const mode = pick.pick(MODE_KEYS);
    let st = Dopa.engine.create({ seed, mode });
    let guard = 0;
    let terms = 0;
    while (st.phase !== 'result' && guard < 3000 && terms < maxTerms) {
      guard += 1;
      const acts = Dopa.engine.actions(st);
      if (st.phase === 'term') {
        terms += 1;
        seen.push({ seed, view: Dopa.engine.view(st) });
      }
      let a;
      if (st.phase === 'mode') a = { type: 'chooseMode', mode };
      else {
        const fwd = acts.filter((x) => x.type !== 'back' && x.type !== 'quit');
        a = pick.pick(fwd);
      }
      st = Dopa.engine.apply(st, a).state;
    }
  }
  return seen;
}

const SAMPLES = collect(150, 60);

test('帯：標本が十分ある（高校もプロも、王者も、軽傷も含む）', () => {
  assert.ok(SAMPLES.length > 1500, '標本が少ない: ' + SAMPLES.length);
  const rows = SAMPLES.map((s) => band.rows(s.view));
  assert.ok(rows.some((b) => b.title), '王者の期がない');
  assert.ok(rows.some((b) => b.undefeated), '無敗の期がない');
  assert.ok(rows.some((b) => b.rankPos), 'ランカーの期がない');
  assert.ok(rows.some((b) => b.conditions.length), '次の期に効くことがある期がない');
  assert.ok(rows.some((b) => b.aging), '年齢の印がある期がない');
});

test('帯：無敗は「1戦以上して負けがない」だけ（企画書8節）。0戦は無敗にしない', () => {
  for (const s of SAMPLES) {
    const r = s.view.career.record;
    const fights = r.w + r.l + r.d;
    const b = band.rows(s.view);
    assert.strictEqual(b.undefeated, fights >= 1 && r.l === 0, 'seed=' + s.seed + ' 戦績 ' + JSON.stringify(r));
  }
});

test('帯：王座とランキングの出し分け（企画書12節）', () => {
  for (const s of SAMPLES) {
    const c = s.view.career;
    const b = band.rows(s.view);
    const tag = ' seed=' + s.seed;
    if (c.title) {
      assert.ok(b.title && b.defenses, '王座があるのに王座名と防衛の回数がない' + tag);
      assert.ok(b.title.indexOf(c.titleLabel) >= 0, '王座名が view の titleLabel でない' + tag);
      assert.strictEqual(b.rankPos, null, '王座があるのに「N位」を出した' + tag);
    } else {
      assert.strictEqual(b.title, null, '王座がないのに王座名を出した' + tag);
      assert.strictEqual(b.defenses, null, '王座がないのに防衛の回数を出した' + tag);
      if (c.ranked && c.ranking > 0) assert.strictEqual(b.rankPos, c.ranking + '位', 'ランカーなのに順位が違う' + tag);
      else assert.strictEqual(b.rankPos, null, 'ランカーでないのに順位を出した' + tag);
    }
    if (c.title) assert.ok(b.defenses.indexOf(String(c.defenses || 0)) >= 0, '防衛の回数が view と違う' + tag);
  }
});

test('帯：期の呼び方に年齢が入るなら年齢は出さない。入らないなら出す（PO の決定）', () => {
  let withAge = 0;
  let without = 0;
  for (const s of SAMPLES) {
    const b = band.rows(s.view);
    const age = s.view.boxer.age + '歳';
    if (s.view.boxer.label.indexOf(age) >= 0) {
      withAge += 1;
      assert.strictEqual(b.age, null, '呼び方「' + s.view.boxer.label + '」に年齢があるのに年齢を重ねた seed=' + s.seed);
    } else {
      without += 1;
      assert.strictEqual(b.age, age, '呼び方に年齢がないのに年齢を出さなかった seed=' + s.seed);
    }
  }
  assert.ok(withAge > 0 && without > 0, '両方の場合が標本にない');
});

test('帯：連勝は2以上のときだけ、view の数のまま', () => {
  for (const s of SAMPLES) {
    const b = band.rows(s.view);
    const n = s.view.career.streak;
    if (n > 1) assert.strictEqual(b.streak, n + '連勝', 'seed=' + s.seed);
    else assert.strictEqual(b.streak, null, 'seed=' + s.seed);
  }
});

test('帯：次の期に効くことは view.condition と1対1。怪我は軽傷・中傷の別だけ（傷病名を出さない）', () => {
  let injuries = 0;
  for (const s of SAMPLES) {
    const b = band.rows(s.view);
    assert.strictEqual(b.conditions.length, s.view.condition.length, 'seed=' + s.seed);
    b.conditions.forEach((c, i) => {
      const src = s.view.condition[i];
      assert.strictEqual(c.key, src.key);
      if (src.key === 'injury') {
        injuries += 1;
        assert.strictEqual(c.name, src.label);
        assert.ok(['軽傷', '中傷'].indexOf(c.name) >= 0, '怪我の名前が軽傷・中傷でない: ' + c.name);
      } else {
        // 怪我のほかは config.labels.condition の言い方（api.md 7節 L3）。view の label とも同じ
        assert.ok(config.labels.condition[src.key], '知らない key: ' + src.key);
        assert.strictEqual(c.name, config.labels.condition[src.key], 'seed=' + s.seed);
        assert.strictEqual(src.label, config.labels.condition[src.key], 'view.condition の label が config と違う seed=' + s.seed);
      }
    });
  }
  assert.ok(injuries > 0, '怪我の期が標本にない');
});

test('帯：序列の立場の名前は config.gymRank の label（L2）。序列のないジムには出さない', () => {
  let withRank = 0;
  for (const s of SAMPLES) {
    const b = band.rows(s.view);
    const rank = s.view.gym.rank;
    if (rank && config.gymRank[rank]) {
      withRank += 1;
      assert.strictEqual(b.gymRank, rank, 'seed=' + s.seed);
      assert.strictEqual(band.rankLabel(b.gymRank), config.gymRank[rank].label, 'seed=' + s.seed);
    } else assert.strictEqual(b.gymRank, null, 'seed=' + s.seed);
  }
  assert.ok(withRank > 0, '序列のあるジムの期が標本にない');
  for (const k of ['ace', 'second', 'buried']) assert.strictEqual(band.rankLabel(k), config.gymRank[k].label);
  assert.strictEqual(band.rankLabel('nobody'), null);
});

test('帯：画面に出す言葉に傷病名と「評価」「試合力」「ライン」がない（K9）', () => {
  const all = [];
  for (const s of SAMPLES) all.push(textOf(band.rows(s.view)));
  all.push(JSON.stringify(band.TEXT));
  // 次の期に効くことの言い方は config から。空だと下の検査が何も調べなくなるので、中身があることも確かめる
  assert.ok(Object.keys(band.TEXT.condition).length >= 4, 'band.TEXT.condition が空（config が渡っていない）');
  Object.values(band.TEXT.condition).forEach((t) => all.push(t));
  const joined = all.join('\n');
  for (const w of INJURY_NAMES.concat(BANNED_WORDS)) assert.ok(joined.indexOf(w) < 0, '帯に出る言葉に「' + w + '」がある');
});
