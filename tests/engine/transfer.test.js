'use strict';
// M7 の T-729「移籍の見比べ」（docs/api.md 7節 E59。D-198 (6)）と T-730「移籍の中身」（D-200）のテスト。
// 期待値は、エンジンの関数を使わずに config の値からここで計算する。

const test = require('node:test');
const assert = require('node:assert');
const { loadEngine } = require('../helpers/engine.js');
const { walk } = require('../helpers/walk.js');

const Dopa = loadEngine();
const config = Dopa.config;
const J = (value) => JSON.stringify(value);
const copyOf = (value) => structuredClone(value);
const MODES = ['normal', 'veryEasy'];
const SEEDS = Number(process.env.TRANSFER_SEEDS || 1000);
const GYMS = Array.from(config.gyms, (g) => g.key);
const by = Object.fromEntries(config.gyms.map((g) => [g.key, copyOf(g)]));
const T = copyOf(config.gymTransfer);
const W = T.compare;
const KEYS = ['training', 'insight', 'titleCall', 'injury', 'rank', 'home', 'away', 'reveal', 'settle'];

// ---------------------------------------------------------------------------
// 答え（エンジンの関数を使わない）
// ---------------------------------------------------------------------------
const totalOf = (st) => Array.from(config.abilityKeys, (k) => st.abilities[k]).reduce((a, b) => a + b, 0) / 7;
// 仲間 n 人のうち、自分より強い人が0人（エース）・allow 人以下（二番手以上）の見込み
function richChances(st) {
  const def = by.rich.stable;
  const c = st.career;
  const stage = c.classKey === 'highschool' ? 'highschool' : c.ranked || c.title ? 'ranked' : c.classKey === 'a' ? 'a' : 'cb';
  const center = config.gymRank.thresholdByStage[stage] + def.level;
  const beat = 1 / (1 + Math.exp(-(totalOf(st) - center) / Math.max(0.5, def.spread * config.gymRank.spreadToScale)));
  const allow = Math.floor(def.mates * config.gymRank.secondTopRatio);
  // i 人目までで k 人が自分より強い確率を、1人ずつ足して作る
  let dist = [1];
  for (let i = 0; i < def.mates; i += 1) {
    const next = new Array(dist.length + 1).fill(0);
    dist.forEach((p, k) => {
      next[k] += p * beat;
      next[k + 1] += p * (1 - beat);
    });
    dist = next;
  }
  return { ace: dist[0], second: dist.slice(1, allow + 1).reduce((a, b) => a + b, 0), buried: dist.slice(allow + 1).reduce((a, b) => a + b, 0) };
}
// ふだんの練習の倍率。rank は、いまのジムの立場（誘いは null）
function rateOf(key, rank, st) {
  const def = by[key];
  if (key === 'spirit') {
    const t = def.trainingByRecovery;
    return Math.min(t.max, Math.max(t.min, t.base + (st.abilities.recovery - t.at) * t.perPoint));
  }
  if (key === 'nomad') return def.lottery.reduce((sum, r) => sum + r.rate * r.training, 0);
  if (key !== 'rich') return def.training.ace;
  if (rank) return def.training[rank];
  const p = richChances(st);
  return p.ace * def.training.ace + p.second * def.training.second + p.buried * def.training.buried;
}
const times = (n) => '×' + Math.round(n * 100) / 100;
function callOf(key, rank, st) {
  const perk = st.perks.includes('headliner') ? config.perks.rare.find((p) => p.key === 'headliner').effect.matchmaking : 1;
  const chance = Math.min(1, config.career.ranking.challengeRate * by[key].matchmaking * (rank ? config.gymRank[rank].matchmaking : 1) * perk);
  return Dopa.outlook.titleCallOf(chance);
}
function expected(st, to) {
  const from = st.gym.key;
  const rank = st.gym.rank;
  const rows = [];
  // up：大きいほうが良い、down：小さいほうが良い
  const judge = (now, offer, up) => (Math.abs(offer - now) <= 0.05 ? 'same' : offer > now === up ? 'offer' : 'now');
  const push = (key, now, offer, better) => rows.push({ key, label: W.labels[key], now, offer, better });
  const text = (key, r) => (key === 'nomad' ? '平均' : '') + times(rateOf(key, r, st));
  push('training', text(from, rank), to === 'rich' ? '×1〜1.4' : text(to, null), judge(rateOf(from, rank, st), rateOf(to, null, st), true));
  push('insight', times(by[from].insight), times(by[to].insight), judge(by[from].insight, by[to].insight, true));
  const a = callOf(from, rank, st);
  const b = callOf(to, null, st);
  push('titleCall', a.text, b.text, a.text === b.text ? 'same' : b.chance > a.chance ? 'offer' : 'now');
  push('injury', times(by[from].injury), times(by[to].injury), judge(by[from].injury, by[to].injury, false));
  if (from === 'rich') push('rank', { ace: 'エース', second: '二番手', buried: '埋もれ' }[rank], 'なし', null);
  if (to === 'rich') push('rank', 'なし', '決め直し', null);
  if (from === 'town') push('home', '地元開催', 'ふつう', 'now');
  if (to === 'town') push('home', 'ふつう', '地元開催', 'offer');
  if (from === 'town') push('away', '敵地', 'ふつう', 'offer');
  if (to === 'town') push('away', 'ふつう', '敵地', 'now');
  if (from === 'science') push('reveal', '早い', 'ふつう', 'now');
  if (to === 'science') push('reveal', 'ふつう', '早い', 'offer');
  push('settle', '×1', '×0.8', 'now');
  return { rows, call: a };
}

// 誘いを to に替えた写し
function askedBy(st, to) {
  const copy = copyOf(st);
  copy.queue[0].data = { at: copy.queue[0].data.at, gym: to, label: by[to].label, name: '見本ジム' };
  return copy;
}

function checkView(st, where) {
  const before = J(st);
  const cur = Dopa.engine.view(st).current;
  assert.strictEqual(J(st), before, where + ' view が state を変えた');
  assert.deepStrictEqual(Object.keys(cur), ['at', 'gym', 'label', 'name', 'titleCall', 'trait', 'feature', 'now', 'compare'], where);
  const want = expected(st, cur.gym);
  const g = by[st.gym.key];
  assert.strictEqual(J(cur.now), J({ gym: g.key, label: g.label, name: st.gym.name, trait: g.trait, feature: g.feature, titleCall: want.call }), where);
  assert.strictEqual(J(cur.compare), J(want.rows), where);
  for (const row of cur.compare) for (const s of [row.now, row.offer]) assert.ok(typeof s === 'string' && s.length > 0 && s.length <= 9, where + ' ' + s);
  return cur;
}

// ---------------------------------------------------------------------------
test('E59：config.gymTransfer の値と言葉（行の名前は行の順、見出しは better のとる値）', () => {
  assert.deepStrictEqual([T.offerRate, T.trainingRate, T.margin, T.aceRate, T.offerAt], [0.35, 0.8, 0.05, 0.5, ['proDebut', 'classA']]);
  assert.strictEqual(W.same, T.margin, '「同じ」とみなす幅と、誘いの条件の幅は同じ値');
  assert.deepStrictEqual(Object.keys(W.labels), KEYS);
  assert.strictEqual(W.labels.training, config.outlook.stripLabels.boost);
  assert.strictEqual(W.labels.titleCall, config.outlook.titleCall.title);
  assert.deepStrictEqual(W.headings, { offer: '移ると良くなること', now: '移ると悪くなること', same: '同じ', change: '変わること', none: 'なし' });
  assert.strictEqual(new Set(Object.values(W.labels)).size, KEYS.length);
});

test('T-730・E59：全部の移籍の話で、誘いは練習が伸びるジムからだけ。見比べの行が config からの計算と同じ（' + SEEDS + 'シード×2モード）', () => {
  const seen = { offers: 0, richOffer: 0, fromRich: 0, proDebut: 0, classA: 0 };
  const pairs = {};
  for (const mode of MODES) {
    for (let seed = 1; seed <= SEEDS; seed += 1) {
      walk(Dopa, { seed, mode }, (before, action, out) => {
        const st = out.state;
        if (st.phase !== 'transfer') return;
        const where = mode + ':' + seed + ' ' + st.gym.key + '(' + st.gym.rank + ')→' + st.queue[0].data.gym;
        assert.deepStrictEqual(Object.keys(st.queue[0].data), ['at', 'gym', 'label', 'name'], where); // E59 は view だけ
        const cur = checkView(st, where);
        assert.strictEqual(cur.compare[0].key, 'training');
        assert.strictEqual(cur.compare[0].better, 'offer', where + ' ' + J(cur.compare[0]));
        assert.notStrictEqual(st.gym.rank, 'ace', where + ' 金満のエースに話が来た');
        if (cur.gym === 'rich') {
          seen.richOffer += 1;
          assert.ok(richChances(st).ace >= 0.5, where);
        }
        if (st.gym.key === 'rich') seen.fromRich += 1;
        seen[cur.at] += 1;
        seen.offers += 1;
        // 20通りの組：同じ選手で、誘いを残りの4つのジムに替えた形（誘いの条件に合わない組も、見比べの形は同じ決まり）
        for (const to of GYMS) {
          if (to === st.gym.key) continue;
          checkView(askedBy(st, to), where + ' 替えた ' + to);
          pairs[st.gym.key + '→' + to] = (pairs[st.gym.key + '→' + to] || 0) + 1;
        }
      });
    }
  }
  for (const [name, n] of Object.entries(seen)) assert.ok(n > 0, name + ' を1度も通っていない ' + J(seen));
  assert.strictEqual(Object.keys(pairs).length, 20, J(pairs));
});

// 手で作った選手（移籍の話の局面）
function boxerAt(gymKey, rank, abilities, classKey) {
  let st = null;
  for (let seed = 1; !st; seed += 1) {
    walk(Dopa, { seed, mode: 'normal' }, (before, action, out) => {
      if (!st && out.state.phase === 'transfer') st = copyOf(out.state);
    });
  }
  Object.assign(st.gym, { key: gymKey, rank, name: 'いまのジム' });
  for (const k of config.abilityKeys) st.abilities[k] = abilities;
  st.career.classKey = classKey || 'c';
  st.perks = [];
  return st;
}

test('E59：金満のエース・二番手・埋もれ、回復力の端、倍率の差が幅ちょうどの行', () => {
  for (const rank of ['ace', 'second', 'buried']) {
    for (const to of GYMS.filter((k) => k !== 'rich')) {
      const cur = checkView(askedBy(boxerAt('rich', rank, 45), to), rank + '→' + to);
      assert.strictEqual(cur.compare.find((r) => r.key === 'rank').better, null);
    }
  }
  for (const recovery of [0, 27.4, 29.7, 29.8, 30, 32.1, 32.2, 60, 100]) {
    const st = boxerAt('town', null, 40);
    st.abilities.recovery = recovery;
    checkView(askedBy(st, 'spirit'), '回復力 ' + recovery);
  }
  // ×0.8 をやめれば、移った期の行は出ない
  const D = loadEngine();
  D.config.gymTransfer.trainingRate = 1;
  const rows = D.engine.view(askedBy(boxerAt('town', null, 40), 'science')).current.compare;
  assert.deepStrictEqual(Array.from(rows, (r) => r.key), ['training', 'insight', 'titleCall', 'injury', 'home', 'away', 'reveal']);
});

// ---------------------------------------------------------------------------
// T-730：誘うジムの選び方
// ---------------------------------------------------------------------------
// 前の決まり（行き先は今のジム以外から1つ）
function oldOffer(D) {
  return (rng, st, at) => {
    const t = D.config.gymTransfer;
    if (t.offerAt.indexOf(at) < 0) return null;
    if (!rng.chance(t.offerRate)) return null;
    const key = rng.pick(D.config.gyms.filter((g) => g.key !== st.gym.key).map((g) => g.key));
    return { key, label: D.gym.get(key).label, name: D.gym.makeName(rng, key) };
  };
}

test('T-730：手で作った選手に来る誘いは、条件に合うジムの全部で、ほかからは来ない。乱数の数は前の決まりと同じ', () => {
  const cases = [
    ['town', null, 20, ['science']],
    ['town', null, 40, ['spirit', 'science']],
    ['town', null, 60, ['rich', 'spirit', 'science']], // エースの見込みが5割以上
    ['science', null, 30, []],
    ['science', null, 45, ['spirit']],
    ['spirit', null, 20, ['town', 'science', 'nomad']],
    ['spirit', null, 35, []],
    ['nomad', null, 20, ['town', 'science']],
    ['nomad', null, 50, ['town', 'spirit', 'science']], // 金満は、見込みの平均なら伸びるが、エースの見込みが5割に届かない
    ['rich', 'ace', 60, []],
    ['rich', 'second', 30, []],
    ['rich', 'second', 45, ['spirit']],
    ['rich', 'buried', 20, ['town', 'science']],
    ['rich', 'buried', 45, ['town', 'spirit', 'science']],
  ];
  for (const [gym, rank, abilities, want] of cases) {
    const st = boxerAt(gym, rank, abilities);
    const where = gym + ' ' + rank + ' ' + abilities;
    // 条件（D-200）を、答えの側の計算でも確かめる
    const fit = GYMS.filter((k) => k !== gym && rank !== 'ace' && rateOf(k, null, st) - rateOf(gym, rank, st) > 0.05 && (k !== 'rich' || richChances(st).ace >= 0.5));
    assert.deepStrictEqual(fit, want, where);
    const got = {};
    let none = 0;
    for (let seed = 1; seed <= 400; seed += 1) {
      const rng = Dopa.rng.create(seed);
      const old = Dopa.rng.create(seed);
      const offer = Dopa.gym.transferOffer(rng, st, 'proDebut');
      const before = oldOffer(Dopa)(old, st, 'proDebut');
      assert.strictEqual(rng.next(), old.next(), where + ' 引いた乱数の数が違う');
      if (offer) {
        got[offer.key] = (got[offer.key] || 0) + 1;
        assert.strictEqual(offer.label, by[offer.key].label);
        assert.ok(by[offer.key].nameSuffixes.some((s) => offer.name.endsWith(s)), offer.name);
        assert.ok(before);
      } else if (before) none += 1;
    }
    assert.deepStrictEqual(GYMS.filter((k) => got[k]), want, where + ' ' + J(got));
    assert.strictEqual(none > 0, !want.length, where); // 話がなくなるのは、合うジムがないときだけ
    if (want.length) for (const k of want) assert.ok(got[k] > (400 * 0.35) / want.length / 2, where + ' ' + J(got)); // かたよらない
    assert.strictEqual(Dopa.gym.transferOffer(Dopa.rng.create(1), st, 'classB'), null);
  }
  const nomad = boxerAt('nomad', null, 50);
  assert.ok(rateOf('rich', null, nomad) - rateOf('nomad', null, nomad) > 0.05 && richChances(nomad).ace < 0.5, '金満の例が狙いどおりでない');
});

test('T-730：移籍を断る通しプレイ（Dopa.sim）は、前の決まりと1文字も違わない（2モード×3方針）', () => {
  // 手で確かめるときは REFUSE_SEEDS=1000
  const n = Number(process.env.REFUSE_SEEDS || 60);
  const Old = loadEngine();
  Old.gym.transferOffer = oldOffer(Old);
  let offers = 0;
  let changed = 0;
  const counted = Dopa.gym.transferOffer;
  let last = [];
  Dopa.gym.transferOffer = function (...args) {
    const o = counted.apply(this, args);
    if (o) offers += 1;
    last.push(o && o.key);
    return o;
  };
  const was = Old.gym.transferOffer;
  let lastOld = [];
  Old.gym.transferOffer = (...args) => {
    const o = was(...args);
    lastOld.push(o && o.key);
    return o;
  };
  try {
    for (const mode of MODES) {
      for (const policy of ['defend', 'moveUp', 'mixed']) {
        for (let seed = 1; seed <= n; seed += 1) {
          last = [];
          lastOld = [];
          const o = { seed, mode, policy, seniorBonus: 0 };
          assert.strictEqual(J(Dopa.sim.playOne(o)), J(Old.sim.playOne(o)), mode + ' ' + policy + ' ' + seed);
          if (J(last) !== J(lastOld)) changed += 1;
        }
      }
    }
  } finally {
    Dopa.gym.transferOffer = counted;
  }
  assert.ok(offers > 0 && changed > 0, '話が来ていないか、行き先が前の決まりと同じ ' + offers + ' ' + changed);
});
