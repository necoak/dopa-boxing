'use strict';
// 移籍の見込みとおすすめ（docs/api.md 7節 E60。D-201。src/engine/forecast.js）。
// 見込みの数は別の実装（下の own。エンジンの apply と自動プレイの選び方だけで回す）と突き合わせる

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine } = require('../helpers/engine.js');

const Dopa = loadEngine();
const C = Dopa.config;
const F = C.gymTransfer.forecast;
const plain = (x) => JSON.parse(JSON.stringify(x));

// 自動プレイの途中で出た移籍の話の局面を集める
function collect(n) {
  const list = [];
  const { apply } = Dopa.engine;
  Dopa.engine.apply = (st, a) => {
    if (st.phase === 'transfer') list.push(plain(st));
    return apply(st, a);
  };
  try {
    for (let seed = 1; list.length < n; seed += 1) Dopa.sim.playOne({ seed, mode: seed % 2 ? 'normal' : 'veryEasy', policy: 'mixed' });
  } finally {
    Dopa.engine.apply = apply;
  }
  return list;
}
const STATES = collect(12);
const full = (st) => {
  const job = Dopa.engine.forecast(st);
  job.run(job.total);
  return plain(job.view());
};

test('E60：移籍の話の局面だけ。ほかの局面では null', () => {
  assert.equal(Dopa.engine.forecast(null), null);
  assert.equal(Dopa.engine.forecast(Dopa.engine.create({ seed: 1, saved: [] })), null);
  const after = Dopa.engine.apply(STATES[0], { type: 'answer', yes: false }).state;
  assert.equal(Dopa.engine.forecast(after), null);
});

test('E60：state も、ゲームの乱数も、config も変えない。同じ state なら、回し方が違っても同じ答え', () => {
  const config = JSON.stringify(C);
  for (const st of STATES.slice(0, 3)) {
    const before = JSON.stringify(st);
    const a = full(st);
    const job = Dopa.engine.forecast(st);
    assert.equal(job.view(), null, '終わる前は null');
    let turns = 0;
    while (!job.run(7)) {
      turns += 1;
      assert.equal(job.done(), turns * 7);
      assert.equal(job.view(), null);
    }
    assert.equal(job.done(), F.runs);
    assert.deepEqual(plain(job.view()), a);
    assert.equal(JSON.stringify(st), before);
  }
  assert.equal(JSON.stringify(C), config);
});

test('E60：分からない伸びしろは漏れない（天井を別の値に替えても、答えは1文字も変わらない）。分かった伸びしろは効く', () => {
  let swapped = 0;
  for (const st of STATES.slice(0, 5)) {
    const other = plain(st);
    const hidden = C.abilityKeys.filter((k) => !Dopa.boxer.potentialOf(st, k));
    for (const k of hidden) other.boxer.ceilings[k] = Math.min(C.abilityCap, Math.ceil(st.abilities[k]) + C.ceilings.reveal.within + 1);
    if (JSON.stringify(other) !== JSON.stringify(st)) swapped += 1;
    assert.deepEqual(full(other), full(st));
  }
  assert.ok(swapped >= 3, '天井を替えられた state が少ない');
});

test('E60：名鑑と記録の中身によらない', () => {
  const st = STATES[0];
  const other = Object.assign(plain(st), { savedList: [{ id: 'x' }], records: { any: 1 } });
  assert.deepEqual(full(other), full(st));
});

test('E60：行の並び・字・良し悪しが config のとおり', () => {
  const T = F.text;
  for (const st of STATES) {
    const v = full(st);
    assert.equal(v.runs, F.runs);
    assert.ok(v.note.includes(String(F.runs)) && !v.note.includes('{'));
    const keys = v.rows.map((r) => r.key);
    assert.deepEqual(keys, Array.from(F.rows, (r) => r.key).filter((k) => keys.includes(k)), '並び');
    for (const def of F.rows) if (!keys.includes(def.key)) assert.equal(def.kind, 'rate', '消えてよいのは、両方「ほぼない」の割合の行だけ');
    for (const r of v.rows) {
      const def = F.rows.find((x) => x.key === r.key);
      assert.equal(r.label, def.label);
      const d = r.offer.value - r.now.value;
      const good = def.good ? d : -d;
      const want = r.now.text === r.offer.text || Math.abs(d) < def.step ? 'same' : good > 0 ? 'offer' : 'now';
      assert.equal(r.better, want, r.key);
      for (const side of [r.now, r.offer]) {
        if (def.kind === 'rate') {
          assert.ok(side.value >= 0 && side.value <= 1);
          const pct = /^約(\d+)%$/.exec(side.text);
          if (side.text === T.few) assert.ok(side.value <= F.few);
          else if (side.text === T.many) assert.ok(side.value >= F.many || side.value >= 1 - F.roundTo / 2 - 1e-9);
          else assert.ok(pct && Number(pct[1]) % 5 === 0 && Number(pct[1]) >= 5 && Number(pct[1]) <= 95 && Math.abs(pct[1] / 100 - side.value) <= 0.03 + 1e-9, side.text + ' ' + side.value);
        } else assert.match(side.text, /^\d+(〜\d+)?$/);
      }
    }
  }
});

test('E60：おすすめは、点の差が境を越えたときだけ。理由には、おすすめの側の良い行が先に来る', () => {
  const seen = new Set();
  for (const st of STATES) {
    const v = full(st);
    const { key, label, reason } = v.advice;
    seen.add(key);
    assert.equal(label, F.advice[key]);
    assert.ok(reason && !/undefined|、、|^。/.test(reason), reason);
    const rate = (k) => {
      const r = v.rows.find((x) => x.key === k);
      return r ? r.offer.value - r.now.value : 0;
    };
    // 出ていない行（両方ほぼない）の分だけ、点はぶれる（それぞれ few 以内）
    const score = F.rows.reduce((a, def) => a + (def.good ? 1 : -1) * rate(def.key) * def.weight * (def.kind === 'rate' ? 100 : 1), 0);
    const slack = 2 * F.few * 100;
    if (key === 'offer') assert.ok(score > F.adviceAt - slack);
    if (key === 'now') assert.ok(score < -F.adviceAt + slack);
    if (key === 'same') assert.ok(Math.abs(score) < F.adviceAt + slack);
    const best = v.rows.filter((r) => r.better === key && F.rows.find((x) => x.key === r.key).weight);
    if (key !== 'same' && best.length) {
      const says = best.map((r) => F.rows.find((x) => x.key === r.key)).flatMap((d) => [d.up, d.down]);
      assert.ok(says.some((s) => reason.startsWith(F.reasonLead[key] + s)), reason);
    }
  }
  assert.ok(seen.size >= 2, 'おすすめが1種類しか出ていない');
});

test('E60：見込みは、同じ局面から本当に引退まで遊んだ割合と合う（別の乱数で、王座と総合）', () => {
  // エンジンの外から：伸びしろが全部分かっている局面だけで、seed を替えて apply で回す
  const own = (st, yes, n) => {
    let title = 0;
    let total = 0;
    for (let i = 0; i < n; i += 1) {
      let at = plain(st);
      at.rng = 7919 * (i + 1);
      at = Dopa.engine.apply(at, { type: 'answer', yes }).state;
      while (at.phase !== 'result') at = Dopa.engine.apply(at, Dopa.sim.decide(at, { policy: 'mixed', advice: 'accept' })).state;
      if (['domestic', 'pacific', 'world'].includes(at.result.bestTitle)) title += 1;
      total += at.result.total;
    }
    return { title: title / n, total: total / n };
  };
  const base = plain(STATES.find((s) => s.mode === 'normal'));
  for (const k of C.abilityKeys) (base.boxer.ceilingSeen = base.boxer.ceilingSeen || {})[k] = 1;
  const v = full(base);
  const of = (k) => v.rows.find((r) => r.key === k) || { now: { value: 0 }, offer: { value: 0 } };
  for (const [side, yes] of [['now', false], ['offer', true]]) {
    const o = own(base, yes, 200);
    assert.ok(Math.abs(o.title - of('title')[side].value) <= 0.15, `王座 ${side} ${o.title} ${of('title')[side].value}`);
    assert.ok(Math.abs(o.total - of('total')[side].value) <= 2.5, `総合 ${side} ${o.total} ${of('total')[side].value}`);
  }
});
