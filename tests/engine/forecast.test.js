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
    const v = traced(st).view; // full(st) と同じ答え（下の「検証」のテストと使い回す）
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
    const v = traced(st).view; // full(st) と同じ答え（下の「検証」のテストと使い回す）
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

// ---- T-729 の検証（qa）で足したもの。実装の中の数え方を信じずに、試した回の始まりと終わりの state を外から記録して、見込みを作り直す ----

// 見込みを最後まで回し、試した回ごとの { yes, start（答える前の state の写し）, end（引退した state） } も返す
const kept = new Map(); // 同じ state は1回だけ試す（時間の節約）
function traced(st) {
  const name = JSON.stringify(st);
  if (!kept.has(name)) kept.set(name, trace(st));
  return kept.get(name);
}
function trace(st) {
  const lives = [];
  const { apply } = Dopa.engine;
  Dopa.engine.apply = (at, a) => {
    // 試す回の途中で出る2つ目の移籍の話（A級への昇格）は、回の始まりではない
    if (at.phase === 'transfer' && (!lives.length || lives[lives.length - 1].end)) lives.push({ yes: a.yes, start: plain({ rng: at.rng, ceilings: at.boxer.ceilings }) });
    const out = apply(at, a);
    if (out.state.phase === 'result') lives[lives.length - 1].end = out.state;
    return out;
  };
  try {
    return { view: full(st), lives };
  } finally {
    Dopa.engine.apply = apply;
  }
}
// 記録した終わりの state から、api.md 7節 E60 の文だけを読んで作る「こうなるはず」
function expected(lives) {
  const TITLES = ['domestic', 'pacific', 'world'];
  const minus = C.perks.minus.map((k) => k.key);
  const value = {
    title: (e) => +TITLES.includes(e.result.bestTitle),
    world: (e) => +(e.result.bestTitle === 'world'),
    total: (e) => e.result.total,
    perks: (e) => e.perks.filter((k) => !minus.includes(k)).length,
    stop: (e) => +(e.ending === 'doctorStop'),
  };
  let score = 0;
  const all = F.rows.map((def) => {
    const [now, offer] = [false, true].map((yes) => {
      const list = lives.filter((x) => x.yes === yes).map((x) => value[def.key](x.end)).sort((a, b) => a - b);
      const mean = list.reduce((a, x) => a + x, 0) / list.length;
      let text;
      if (def.kind === 'band') {
        const [lo, hi] = [0.25, 0.75].map((q) => list[Math.floor((list.length - 1) * q)]); // まん中の半分
        text = lo === hi ? `${lo}` : `${lo}〜${hi}`;
      } else if (mean <= F.few) text = 'ほぼない';
      else {
        const pct = Math.max(1, Math.round(mean / F.roundTo)) * 5; // ちょうど境（0.825 など）は、小数の割り算の向きに合わせる
        text = mean >= F.many || pct >= 100 ? 'ほぼ確実' : `約${pct}%`;
      }
      return { text, value: mean };
    });
    const d = offer.value - now.value;
    const good = def.good ? d : -d;
    const point = good * def.weight * (def.kind === 'rate' ? 100 : 1);
    score += point;
    const better = now.text === offer.text || Math.abs(d) < def.step ? 'same' : good > 0 ? 'offer' : 'now';
    return { row: { key: def.key, label: def.label, kind: def.kind, now, offer, better }, point, say: d > 0 ? def.up : def.down };
  });
  const key = score >= F.adviceAt ? 'offer' : score <= -F.adviceAt ? 'now' : 'same';
  const says = (side) => all.filter((x) => x.row.better === side).sort((a, b) => Math.abs(b.point) - Math.abs(a.point)).map((x) => x.say);
  const [mine, other] = key === 'now' ? ['now', 'offer'] : ['offer', 'now'];
  return { score, key, main: says(mine).slice(0, F.reasonMax), but: says(other)[0], rows: all.map((x) => x.row).filter((r) => !(r.now.text === 'ほぼない' && r.offer.text === 'ほぼない')), all };
}
const near = (rows) => plain(rows).map((r) => ({ ...r, now: { text: r.now.text, value: +r.now.value.toFixed(9) }, offer: { text: r.offer.text, value: +r.offer.value.toFixed(9) } }));

test('E60（検証）：行・おすすめ・理由の文が、試した回の終わりの state から外で作り直したものと同じ', () => {
  const seen = { keys: new Set(), hidden: 0, but: 0, main: 0 };
  // 接待の話（ドクターストップがない）と、弱点を持つ選手も混ぜる
  const weak = plain(STATES[1]);
  weak.perks = [C.perks.minus[0].key, C.perks.minus[1].key];
  for (const st of [...STATES.slice(0, 6), weak]) {
    const { view, lives } = traced(st);
    assert.equal(lives.length, 2 * F.runs);
    const want = expected(lives);
    assert.deepEqual(near(view.rows), near(want.rows));
    if (!want.main.length && want.key !== 'same') continue; // どの行も境に届かないときの言い方は、下のテストが見る
    assert.equal(view.advice.key, want.key, `点 ${want.score}`);
    seen.keys.add(want.key);
    if (want.rows.length < F.rows.length) seen.hidden += 1;
    if (want.main.length) seen.main += 1;
    if (want.but && want.main.length) seen.but += 1;
    const parts = [want.main.join('、'), want.but].filter(Boolean);
    const lead = want.key === 'offer' ? '' : '移ると、';
    assert.equal(view.advice.reason, parts.length ? lead + parts.join('。ただ、') : F.even);
  }
  assert.ok(seen.keys.size >= 2 && seen.hidden && seen.but && seen.main, '確かめになっていない：' + JSON.stringify({ ...seen, keys: [...seen.keys] }));
});

test('E60（検証）：おすすめの境は config の adviceAt と重み weight のとおり（値を替えた写しで、境の両側を見る）', () => {
  const D2 = loadEngine();
  const f = D2.config.gymTransfer.forecast;
  const run = (st) => { const job = D2.engine.forecast(st); job.run(job.total); return plain(job.view().advice); };
  let checked = 0;
  for (const st of STATES.slice(0, 3)) {
    const { score } = expected(traced(st).lives);
    if (Math.abs(score) < 0.5) continue;
    checked += 1;
    const side = score > 0 ? 'offer' : 'now';
    f.adviceAt = Math.abs(score) - 0.01;
    assert.equal(run(st).key, side, `点 ${score}、境 ${f.adviceAt}`);
    f.adviceAt = Math.abs(score) + 0.01;
    assert.equal(run(st).key, 'same', `点 ${score}、境 ${f.adviceAt}`);
    // どの行も「違うとみなす差」に届かなくても、点で決まったなら理由は空でも「好みで」でもない
    const steps = f.rows.map((r) => r.step);
    f.adviceAt = Math.abs(score) - 0.01;
    f.rows.forEach((r) => (r.step = 1e9));
    const a = run(st);
    f.rows.forEach((r, i) => (r.step = steps[i]));
    // （このとき「どちらでも」と言う作りに替えてもよい。そのときの理由は f.even）
    if (a.key === 'same') assert.equal(a.reason, f.even);
    else {
      assert.equal(a.key, side);
      assert.notEqual(a.reason, f.even);
      assert.ok(a.reason && !a.reason.includes('undefined') && a.reason !== f.reasonLead[side], a.reason);
    }
  }
  assert.ok(checked >= 2);
});

test('E60（検証）：試す回の始まり。分かった天井はそのまま、分からない天井は回ごとに引き直して「まだ分からない」に合う高さ、シードは state.rng と salt の流れで、残る・移るは同じ始まり', () => {
  const within = C.ceilings.reveal.within;
  let known = 0;
  let hidden = 0;
  for (const base of STATES.slice(0, 4)) {
    const st = plain(base);
    // 1つは、分かった天井にする（印を付け、引き直しでは出にくい低めの値に）
    const first = C.abilityKeys[0];
    st.boxer.ceilingSeen = { ...(st.boxer.ceilingSeen || {}), [first]: 1 };
    st.boxer.ceilings[first] = Math.ceil(st.abilities[first]) + 3;
    const { lives } = traced(st);
    const seeds = Dopa.rng.create((Dopa.rng.toSeed(st.rng) ^ F.salt) >>> 0);
    const drawn = {};
    for (let i = 0; i < lives.length; i += 2) {
      const [a, b] = [lives[i], lives[i + 1]];
      assert.deepEqual([a.yes, b.yes], [false, true]);
      assert.deepEqual(a.start, b.start, '残る・移るの始まりが違う');
      assert.equal(a.start.rng, seeds.int(0x100000000), 'シードの流れ');
      for (const k of C.abilityKeys) {
        const v = a.start.ceilings[k];
        if (Dopa.boxer.potentialOf(st, k)) {
          assert.equal(v, st.boxer.ceilings[k], k + ' は分かった天井');
          known += 1;
        } else {
          assert.ok(v <= C.abilityCap && (v >= st.abilities[k] + within || v === C.abilityCap), `${k} の天井 ${v}（いま ${st.abilities[k]}）`);
          (drawn[k] = drawn[k] || new Set()).add(v);
          hidden += 1;
        }
      }
    }
    for (const k of Object.keys(drawn)) assert.ok(drawn[k].size > 1 || drawn[k].has(C.abilityCap) || Math.ceil(st.abilities[k] + within) >= 90, k + ' の天井がどの回も同じ');
  }
  assert.ok(known && hidden);
});

// ---- 検証（qa）で見つけた2つの不具合をつかまえるもの ----

// 自動プレイで、シードの最初の（nth 番目の）移籍の話まで進める
function toTransfer(seed, mode, gym) {
  const pick = Dopa.rng.create((seed * 7919) >>> 0);
  let st = Dopa.engine.create({ seed, mode, saved: [] });
  for (;;) {
    if (st.phase === 'result') return null;
    if (st.phase === 'transfer' && st.gym.key === gym) return st;
    if (st.phase === 'gym' && !st.gymCandidates.some((c) => c.key === gym)) { st = plain(st); st.gymCandidates = [{ key: gym, name: Dopa.gym.get(gym).label }]; }
    st = Dopa.engine.apply(st, Dopa.sim.decide(st, { mode, policy: 'mixed', advice: 'accept', gym }, pick)).state;
  }
}

test('E60：理由の文は、左右の字が同じ行（約5%→約5% など）を「近づく」「遠のく」と言わない', () => {
  const F = Dopa.config.gymTransfer.forecast;
  let seen = 0;
  for (const seed of [5533, 5589]) {
    const st = toTransfer(seed, 'veryEasy', 'town');
    if (!st) continue;
    const job = Dopa.engine.forecast(st);
    job.run(job.total);
    const v = job.view();
    seen += 1;
    const said = v.advice.reason.replace(/^移ると、/, '').split(/、|。ただ、/);
    for (const def of F.rows) {
      const row = v.rows.find((r) => r.key === def.key);
      if (row && row.now.text === row.offer.text) assert.ok(!said.includes(def.up) && !said.includes(def.down), `シード ${seed}：「${v.advice.reason}」、行は ${row.label} ${row.now.text}→${row.offer.text}`);
    }
  }
  assert.ok(seen);
});

test('E60：天井のない形の state（Dopa.boxer.ceilingOf は受け付ける形）でも例外を投げない', () => {
  const st = plain(toTransfer(5533, 'veryEasy', 'town'));
  delete st.boxer.ceilings;
  delete st.boxer.ceilingSeen;
  const job = Dopa.engine.forecast(st);
  job.run(1);
});
