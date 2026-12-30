'use strict';
// 移籍の見込み（docs/api.md 7節 E60。D-201。M7 の T-729）。Dopa.engine.forecast。
//
// 移籍の話の局面から、「いまのジムに残る」と「移る」を、それぞれ引退まで何回も自動プレイで試して、王座に届く割合などを数え、
// どちらがおすすめかを言う。数・言葉・境は config.gymTransfer.forecast。
//   - 渡した state は変えない。ゲームの乱数（state.rng）も進めない：試す回ごとのシードは、state.rng と salt から作る別の流れ。
//     同じ state なら、いつ呼んでも同じ答え
//   - まだ分かっていない伸びしろ（素質の天井）は使わない：試す回ごとに引き直す。だから、答えから伸びしろは漏れない（E48 と同じ約束）
//   - 残る・移るは、同じ回に同じシードと同じ引き直しを使う（運のぶれを、なるべくそろえる）
//   - 重いので view には入れない。画面が小分けに回す：
//       const job = Dopa.engine.forecast(state);   // 局面が transfer でなければ null
//       while (!job.run(10)) { ... }               // 10回ずつ。全部終わったら真
//       job.view();                                // 終わったら { runs, note, head, advice, rows }。終わる前は null

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});

  // 試す回の始めの state：名鑑と記録は試合に関わらないので外し、分からない天井を引き直す
  function draft(state, seed) {
    const config = Dopa.config;
    const st = Dopa.util.clone(Object.assign({}, state, { savedList: [], records: null }));
    st.rng = seed;
    const { style, growthType, genius } = st.boxer;
    const mode = config.modes.find((m) => m.key === st.mode);
    const rolled = Dopa.boxer.rollCeilings(seed, { mode, style, growthType, genius, abilities: st.abilities });
    for (const key of config.abilityKeys) {
      if (Dopa.boxer.potentialOf(state, key)) continue;
      // 「まだ分からない」こと自体は見えているので、残りが分かる境より大きい天井にする
      const floor = Math.ceil(st.abilities[key] + config.ceilings.reveal.within);
      st.boxer.ceilings[key] = Math.min(config.abilityCap, Math.max(rolled[key], floor));
    }
    return st;
  }

  // 1回ぶん：答え（yes が移る）のあと、引退まで
  function play(st, yes, policy) {
    const { apply } = Dopa.engine;
    let at = apply(st, { type: 'answer', yes }).state;
    while (at.phase !== 'result') at = apply(at, Dopa.sim.decide(at, policy)).state;
    const best = at.result.bestTitle;
    return {
      title: +(Dopa.config.career.titles.some((t) => t.key === best)),
      world: +(best === 'world'),
      total: at.result.total,
      perks: at.perks.filter((k) => !Dopa.perk.isMinus(k)).length,
      stop: +(at.ending === 'doctorStop'),
    };
  }

  const mean = (rows, key) => rows.reduce((a, r) => a + r[key], 0) / rows.length;

  // 画面にそのまま置ける短い字
  function textOf(f, row, rows, value) {
    const t = f.text;
    if (row.kind === 'rate') {
      const step = Math.max(1, Math.round(value / f.roundTo)) * f.roundTo;
      if (value <= f.few) return t.few;
      if (value >= f.many || step >= 1) return t.many;
      return t.about + Math.round(step * 100) + t.percent;
    }
    const sorted = rows.map((r) => r[row.key]).sort((a, b) => a - b);
    const [lo, hi] = f.band.map((p) => Dopa.sim.percentile(sorted, p));
    return lo === hi ? String(lo) : lo + t.range + hi;
  }

  // おすすめと理由。良し悪しの行（better）と、点の差（移る − 残る）から
  function adviceOf(f, rows, score) {
    const key = score >= f.adviceAt ? 'offer' : score <= -f.adviceAt ? 'now' : 'same';
    const says = (list) => list.sort((a, b) => Math.abs(b.score) - Math.abs(a.score)).map((r) => r.say);
    const order = (side) => says(rows.filter((r) => r.better === side));
    let [plus, minus] = key === 'now' ? [order('now'), order('offer')] : [order('offer'), order('now')];
    // どの行も境に届かず、点を足し合わせて決まったとき：いちばん効いた行を理由にする
    if (key !== 'same' && !plus.length) plus = says(rows.filter((r) => r.score * score > 0)).slice(0, 1);
    const main = plus.slice(0, f.reasonMax);
    const parts = main.length ? [main.join(f.join)].concat(minus.slice(0, 1)) : minus.slice(0, 1);
    const reason = parts.length ? f.reasonLead[key] + parts.join(f.but) : f.even;
    return { key, label: f.advice[key], reason };
  }

  function summarize(f, now, offer) {
    let score = 0;
    const rows = f.rows.map((row) => {
      const [a, b] = [mean(now, row.key), mean(offer, row.key)];
      const [ta, tb] = [textOf(f, row, now, a), textOf(f, row, offer, b)];
      const d = b - a;
      const good = row.good ? d : -d;
      const point = good * row.weight * (row.kind === 'rate' ? 100 : 1);
      score += point;
      // 字が同じなら、違いは言わない
      const better = ta === tb || Math.abs(d) < row.step ? 'same' : good > 0 ? 'offer' : 'now';
      return { key: row.key, label: row.label, kind: row.kind, now: { text: ta, value: a }, offer: { text: tb, value: b }, better, score: point, say: d > 0 ? row.up : row.down };
    });
    const advice = adviceOf(f, rows, score);
    return {
      runs: now.length,
      note: f.note.replace('{n}', now.length),
      advice,
      // 両方とも「ほぼない」行は出さない（接待のドクターストップなど）
      rows: rows
        .filter((r) => !(r.now.text === f.text.few && r.offer.text === f.text.few))
        .map(({ key, label, kind, now: n, offer: o, better }) => ({ key, label, kind, now: n, offer: o, better })),
    };
  }

  Dopa.engine.forecast = function (state) {
    if (!state || state.phase !== 'transfer') return null;
    const f = Dopa.config.gymTransfer.forecast;
    const seeds = Dopa.rng.create((Dopa.rng.toSeed(state.rng) ^ f.salt) >>> 0);
    const now = [];
    const offer = [];
    let out = null;
    return {
      total: f.runs,
      done: () => now.length,
      run(count) {
        for (let i = 0; i < count && now.length < f.runs; i += 1) {
          const st = draft(state, seeds.int(0x100000000));
          now.push(play(st, false, f.policy));
          offer.push(play(st, true, f.policy));
        }
        return now.length >= f.runs;
      },
      view() {
        if (now.length < f.runs) return null;
        return out || (out = summarize(f, now, offer));
      },
    };
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
