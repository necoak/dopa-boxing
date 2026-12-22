'use strict';
// 回17b（M6。D-153・D-156・D-157）のテスト：
//   1. 伸びしろの細かい段（D-156 (1)。view.abilities[].ceilingRank が、天井80以上で config.ceilings.rankSteps の字 SS・S+・S）
//   2. 特殊能力 noCeiling の名前（D-156 (2)。「伸びしろ無限」→「高みへの伸び」。キーと効きは同じ）
//   3. 画面の言葉を config に置いた（D-153・D-157 (3)）：鍵がそろっていること
// E35 の beforeFight.career.badge（D-153）は tests/engine/before-fight.test.js。指紋は tests/engine/text-tables.test.js の T-220。

const test = require('node:test');
const assert = require('node:assert');
const { loadEngine } = require('../helpers/engine.js');

const Dopa = loadEngine();
const config = Dopa.config;
const J = (value) => JSON.stringify(value);
const keysOf = (obj) => J(Object.keys(obj));

function created(seed, mode, style) {
  let st = Dopa.engine.create({ seed, mode, saved: [] });
  st = Dopa.engine.apply(st, { type: 'chooseMode', mode }).state;
  st = Dopa.engine.apply(st, { type: 'createBoxer', name: '段' + seed, style }).state;
  return st;
}

// ---------------------------------------------------------------------------
// 1. 伸びしろの細かい段
// ---------------------------------------------------------------------------

test('伸びしろの段：切れ目は config.ceilings.rankSteps（SS 95以上・S+ 88〜94・S 80〜87）、80未満は能力のランク（G〜A）', () => {
  const want = { 100: 'SS', 95: 'SS', 94.9: 'S+', 94: 'S+', 88: 'S+', 87.9: 'S', 87: 'S', 80: 'S', 79.9: 'A', 79: 'A', 70: 'A', 69: 'B', 64: 'B', 50: 'C', 0: 'G' };
  for (const [v, r] of Object.entries(want)) assert.strictEqual(Dopa.util.ceilingRankOf(Number(v)), r, 'value=' + v);
  // 80未満は rankOf と同じ（能力のランクの表 config.ranks のまま）
  for (let v = 0; v < 80; v += 0.5) assert.strictEqual(Dopa.util.ceilingRankOf(v), Dopa.util.rankOf(v), 'value=' + v);
});

test('伸びしろの段：rankSteps は上から強い順、最後の min は能力のランクの S の下限と同じ（80未満の字は変えない）', () => {
  const steps = config.ceilings.rankSteps;
  assert.ok(steps.length >= 2);
  for (let i = 1; i < steps.length; i += 1) assert.ok(steps[i - 1].min > steps[i].min, '並びが強い順でない');
  const sRank = config.ranks.find((r) => r.rank === 'S');
  assert.strictEqual(steps[steps.length - 1].min, sRank.min);
  assert.strictEqual(steps[steps.length - 1].rank, 'S');
  // 字は重ならない（段の字どうし、段の字と S より下のランクの字）
  const letters = steps.map((s) => s.rank).concat(config.ranks.filter((r) => r.min < sRank.min).map((r) => r.rank));
  assert.strictEqual(new Set(letters).size, letters.length);
});

test('今の能力のランク（config.ranks の G〜S・view.abilities[].rank）は変えない', () => {
  assert.strictEqual(J(config.ranks.map((r) => [r.rank, r.min])), J([['S', 80], ['A', 70], ['B', 60], ['C', 50], ['D', 40], ['E', 30], ['F', 20], ['G', 0]]));
  for (const mode of ['normal', 'veryEasy']) {
    for (let seed = 1; seed <= 20; seed += 1) {
      const st = created(seed, mode, config.styles[seed % 3].key);
      for (const a of Dopa.engine.view(st).abilities) {
        assert.strictEqual(a.rank, Dopa.util.rankOf(st.abilities[a.key]));
        assert.ok(config.ranks.some((r) => r.rank === a.rank));
      }
    }
  }
});

test('view.abilities[].ceilingRank は判定に使う天井（ceiling）の段の字（選手作成の結果から。プレイの途中も）', () => {
  for (const mode of ['normal', 'veryEasy']) {
    for (let seed = 1; seed <= 12; seed += 1) {
      let st = created(seed, mode, config.styles[seed % 3].key);
      for (let i = 0; i < 40 && st.phase !== 'result'; i += 1) {
        const v = Dopa.engine.view(st);
        for (const a of v.abilities || []) {
          assert.strictEqual(a.ceiling, Dopa.boxer.ceilingOf(st, a.key));
          assert.strictEqual(a.ceilingRank, Dopa.util.ceilingRankOf(a.ceiling), mode + ' seed=' + seed + ' ' + a.key);
        }
        const acts = Dopa.engine.actions(st).filter((x) => x.type !== 'back' && x.type !== 'quit');
        const act = acts.find((x) => x.type === 'spin') || acts[0];
        if (!act) break;
        st = Dopa.engine.apply(st, act).state;
      }
    }
  }
});

test('伸びしろの段：選手作成の結果で、得意の帯は SS・S+、ふつうの帯は S+・S が出る（通常。素質の差が字に出る）', () => {
  const seen = { strong: new Set(), normal: new Set() };
  for (let seed = 1; seed <= 150; seed += 1) {
    for (const style of config.styles) {
      const v = Dopa.engine.view(created(seed, 'normal', style.key));
      for (const a of v.abilities) if (seen[a.band]) seen[a.band].add(a.ceilingRank);
    }
  }
  for (const r of ['SS', 'S+']) assert.ok(seen.strong.has(r), '得意に ' + r + ' がない：' + [...seen.strong]);
  for (const r of ['S+', 'S']) assert.ok(seen.normal.has(r), 'ふつうに ' + r + ' がない：' + [...seen.normal]);
});

// ---------------------------------------------------------------------------
// 2. 特殊能力 noCeiling の名前
// ---------------------------------------------------------------------------

test('特殊能力 noCeiling の名前は「高みへの伸び」（「伸びしろ」を含まない）。キー・効き・評価は同じ', () => {
  const def = Dopa.perk.get('noCeiling');
  assert.strictEqual(def.label, '高みへの伸び');
  assert.strictEqual(def.label.indexOf('伸びしろ'), -1);
  assert.strictEqual(def.note.indexOf('伸びしろ'), -1);
  assert.strictEqual(J(def.effect), J({ ignoreHalfGrowth: true }));
  assert.strictEqual(def.evaluation, 1);
  assert.strictEqual(Dopa.perk.kindOf('noCeiling'), 'rare');
  assert.strictEqual(Dopa.perk.ignoreHalfGrowth(['noCeiling']), true);
  // ほかの特殊能力の名前も「伸びしろ」（素質の天井の名前 config.ceilings.label）を含まない
  for (const p of Dopa.perk.all()) assert.strictEqual(p.label.indexOf(config.ceilings.label), -1, p.key + ' の名前');
  // 名前は重ならない
  const labels = Dopa.perk.all().map((p) => p.label);
  assert.strictEqual(new Set(labels).size, labels.length);
});

test('state.perks のキー noCeiling は、新しい名前で view に出る（保存の記録もキーで持つので、前の版の記録も新しい名前で読める）', () => {
  // 保存の記録に入るのはキー（Dopa.save）。先輩の候補の view の特殊能力の名前は config から引く
  let st = created(5, 'normal', 'boxer');
  st = JSON.parse(J(st));
  st.perks = ['noCeiling'];
  const v = Dopa.engine.view(st);
  assert.strictEqual(J(v.perks.map((p) => [p.key, p.label])), J([['noCeiling', '高みへの伸び']]));
});

// ---------------------------------------------------------------------------
// 3. 画面の言葉を config に（鍵がそろっていること）
// ---------------------------------------------------------------------------

const nonEmpty = (s, where) => assert.ok(typeof s === 'string' && s.length > 0, where + ' が空');

test('言葉：伸びしろ・MAX・あふれ・素質の帯（config.ceilings）', () => {
  nonEmpty(config.ceilings.label, 'ceilings.label');
  nonEmpty(config.ceilings.maxLabel, 'ceilings.maxLabel');
  nonEmpty(config.ceilings.overflowLabel, 'ceilings.overflowLabel');
  assert.strictEqual(keysOf(config.ceilings.bandLabels), keysOf(config.ceilings.bands));
  for (const [k, v] of Object.entries(config.ceilings.bandLabels)) nonEmpty(v, 'ceilings.bandLabels.' + k);
  // 帯の名前は、ジムの抽選の札（tag・label）・成長型の名前・特殊能力の種類の名前と同じ字にしない（D-157 (3)）
  const others = new Set();
  for (const g of config.gyms) for (const l of g.lottery || []) { others.add(l.tag); others.add(l.label); }
  for (const g of config.growthTypes) others.add(g.label);
  for (const v of Object.values(config.perks.kindLabels)) others.add(v);
  for (const v of Object.values(config.ceilings.bandLabels)) assert.ok(!others.has(v), '帯の名前「' + v + '」がほかの言葉と同じ');
  // 伸びしろの字（rankSteps・ranks）と MAX は重ならない
  assert.ok(!config.ceilings.rankSteps.concat(config.ranks).some((r) => r.rank === config.ceilings.maxLabel));
});

test('言葉：必殺技・系統・を覚えた（config.skillLabels）', () => {
  assert.strictEqual(keysOf(config.skillLabels), J(['label', 'lineLabel', 'learnedSuffix']));
  for (const [k, v] of Object.entries(config.skillLabels)) nonEmpty(v, 'skillLabels.' + k);
  // 技の名前・系統の名前と同じ字にしない
  for (const sk of config.skills) assert.notStrictEqual(sk.label, config.skillLabels.label);
  for (const l of config.skillLines) assert.notStrictEqual(l.label, config.skillLabels.lineLabel);
});

test('言葉：ゲージ（体力・スタミナ・メンタル）・ラウンドの印・起きたこと（config.fight.bout）', () => {
  const b = config.fight.bout;
  assert.strictEqual(keysOf(b.gaugeLabels), keysOf(b.start));
  assert.strictEqual(keysOf(b.markLabels), J(['own', 'opponent', 'even']));
  // 起きたことの言い方は、技（skill。技の名前を出す）のほかの happenings の key ごとに、own・opponent
  assert.strictEqual(keysOf(b.happeningLabels), J(b.happeningOrder.filter((k) => k !== 'skill')));
  for (const [k, row] of Object.entries(b.happeningLabels)) {
    assert.strictEqual(keysOf(row), J(['own', 'opponent']), k);
    nonEmpty(row.own, k + '.own');
    nonEmpty(row.opponent, k + '.opponent');
    assert.notStrictEqual(row.own, row.opponent);
  }
  for (const [k, v] of Object.entries(b.gaugeLabels)) nonEmpty(v, 'gaugeLabels.' + k);
  for (const [k, v] of Object.entries(b.markLabels)) nonEmpty(v, 'markLabels.' + k);
  assert.strictEqual(new Set(Object.values(b.markLabels)).size, 3);
});

test('言葉：ラウンドの印と起きたことの鍵が、試合（Dopa.bout.run の rows の winner・happenings）に出る値と同じ', () => {
  const winners = new Set();
  const happened = new Set();
  const rng = Dopa.rng.create(17);
  const all = config.skills.map((sk) => sk.key);
  for (let i = 0; i < 300; i += 1) {
    const power = 55 + (i % 7) * 5;
    const d = (i % 13) - 6;
    const style = config.styles[i % 3].key;
    const res = Dopa.bout.run(Dopa.rng.create(rng.int(4294967296)), {
      rounds: [4, 6, 10, 12][i % 4],
      weightClass: config.weightClasses[i % config.weightClasses.length].key,
      own: { power, abilities: Dopa.bout.opponentAbilities(rng, power, style, 10), skills: i % 2 ? all : [], perks: [], adviceRisk: false },
      opponent: { power: power - d, abilities: Dopa.bout.opponentAbilities(rng, power - d, style, 10), skills: [], perks: [] },
    });
    for (const r of res.rows) {
      winners.add(r.winner);
      for (const h of r.happenings) happened.add(h.key);
    }
  }
  assert.strictEqual(J([...winners].sort()), J(Object.keys(config.fight.bout.markLabels).sort()));
  assert.strictEqual(J([...happened].sort()), J(config.fight.bout.happeningOrder.slice().sort()));
  for (const h of happened) if (h !== 'skill') assert.ok(h in config.fight.bout.happeningLabels, 'happening ' + h + ' の言い方がない');
});

test('言葉：対戦カード（戦力・下馬評・解説・VS・攻守体。config.fight.cardLabels）', () => {
  const c = config.fight.cardLabels;
  assert.strictEqual(keysOf(c), J(['power', 'odds', 'comment', 'vs', 'bars']));
  for (const k of ['power', 'odds', 'comment', 'vs']) nonEmpty(c[k], 'cardLabels.' + k);
  // 棒の名前の鍵は、対戦カードの bars（Dopa.outlook.bars）の鍵と同じ
  const st = created(3, 'normal', 'fighter');
  assert.strictEqual(keysOf(c.bars), keysOf(Dopa.outlook.bars(st.abilities)));
  for (const [k, v] of Object.entries(c.bars)) nonEmpty(v, 'cardLabels.bars.' + k);
});

test('言葉：再起戦・試合なし（序列が埋もれ）・帯の名札（ランキング・練習の伸び）', () => {
  nonEmpty(config.career.comebackLabel, 'career.comebackLabel');
  const nf = config.career.noFightNextLabels;
  assert.strictEqual(keysOf(nf), J(['none', 'buried']));
  nonEmpty(nf.none, 'noFightNextLabels.none');
  // 埋もれの理由は、立場の名前（gymRank.buried.label。noFightLabels.buried と同じ）を含む
  assert.ok(nf.buried.indexOf(config.gymRank.buried.label) >= 0);
  assert.strictEqual(config.career.noFightLabels.buried, config.gymRank.buried.label);
  assert.strictEqual(keysOf(config.outlook.stripLabels), J(['stage', 'boost']));
  for (const [k, v] of Object.entries(config.outlook.stripLabels)) nonEmpty(v, 'outlook.stripLabels.' + k);
});

test('言葉は view に入れない（state・view は回17b の前と同じ形。画面が config から引く）', () => {
  const st = created(7, 'normal', 'boxer');
  const text = J(Dopa.engine.view(st));
  for (const w of [config.skillLabels.learnedSuffix, config.fight.cardLabels.comment, config.career.noFightNextLabels.buried]) {
    assert.strictEqual(text.indexOf(w), -1, '「' + w + '」が view にある');
  }
});
