'use strict';
// M7 の T-706「対戦カードの7能力、王座戦の声の見込み、ジムの特徴」のテスト。
// docs/api.md 7節 E49（card の own・opponent の abilities）・E50（view.career.titleCall、局面 rankAnnounce の
// before・titleCall・titleCallBefore）・E51（局面 gym の choices と局面 transfer の current の titleCall・trait）。D-190・D-192・D-193。
// 指紋（足した項目を除けば前と同じ）は tests/engine/text-tables.test.js・additions.test.js で見る。

const test = require('node:test');
const assert = require('node:assert');
const { loadEngine } = require('../helpers/engine.js');

const Dopa = loadEngine();
const config = Dopa.config;
const J = (value) => JSON.stringify(value);
const copyOf = (value) => JSON.parse(J(value));
const MODES = ['normal', 'veryEasy'];
const PLAY_SEEDS = 120; // 通しプレイ（モードごと）。1000シードは T-706 の実装のときに、この数だけを 500 に変えて回した

const CALL_KEYS = ['chance', 'text', 'key', 'label'];
const HEADLINER = 1.4; // 特殊能力「興行の目玉」の倍率（企画書「特殊能力」）
const RATES = { town: 1.0, rich: 1.6, spirit: 0.8, science: 0.9, nomad: 0.8 }; // 企画書「ジム」のマッチメイク（出稽古は M7 の T-721 で 0.7 から）
const BY_RANK = { ace: 1.0, second: 0.95, buried: 0.45 }; // 企画書「ジム内の序列」（D-039）
const round3 = (x) => Math.round(x * 1000) / 1000;

// 「2〜3位の値」を、エンジンの関数を使わずに計算する（docs/api.md 7節 E50）
function zone(st, gymKey, rank) {
  const perk = st.perks.includes('headliner') ? HEADLINER : 1;
  return round3(Math.min(1, 0.4 * (RATES[gymKey] * (rank ? BY_RANK[rank] : 1)) * perk));
}

// 確率 → 共通の形（言葉と境も直に書く）
function callOf(chance) {
  const tenths = Math.floor((Math.round(chance * 1000) + 50) / 100);
  const text = tenths === 0 ? '1割未満' : tenths === 10 ? '9割超' : '約' + tenths + '割';
  const band = tenths >= 5 ? ['easy', '組みやすい'] : tenths >= 4 ? ['normal', 'ふつう'] : ['hard', '組みにくい'];
  return { chance, text, key: band[0], label: band[1] };
}

// 通しプレイ。back は使わず、quit はまれに選ぶ。onStep(before, action, out)
function play(seed, mode, onStep) {
  const pick = Dopa.rng.create((seed * 2654435769) >>> 0);
  let st = Dopa.engine.create({ seed, mode, saved: [] });
  for (let steps = 0; st.phase !== 'result'; steps += 1) {
    if (steps > 4000) throw new Error('終わらない（seed=' + seed + '）');
    const usable = Dopa.engine.actions(st).filter((a) => a.type !== 'back' && (a.type !== 'quit' || pick.int(80) === 0));
    let action;
    if (st.phase === 'mode') action = { type: 'chooseMode', mode };
    else if (st.phase === 'create') action = { type: 'createBoxer', name: '見込み' + seed, style: config.styles[seed % 3].key };
    else if (st.phase === 'seniors') action = { type: 'chooseSeniors', ids: [] };
    else action = usable[pick.int(usable.length)];
    const out = Dopa.engine.apply(st, action);
    assert.ok(!out.events.some((e) => e.type === 'rejected'), 'はじかれた: ' + st.phase + ' / ' + action.type);
    onStep(st, action, out);
    st = out.state;
  }
  return st;
}

test('config：王座戦の声の言葉と段、ジムのひとこと（5つとも違い、14文字以内）', () => {
  assert.deepStrictEqual(copyOf(config.outlook.titleCall), {
    title: '王座戦の声',
    about: '約{n}割',
    bands: [
      { key: 'easy', label: '組みやすい', fromTenths: 5 },
      { key: 'normal', label: 'ふつう', fromTenths: 4 },
      { key: 'hard', label: '組みにくい', fromTenths: 0 },
    ],
  });
  const traits = config.gyms.map((g) => g.trait);
  assert.strictEqual(new Set(traits).size, 5);
  for (const t of traits) assert.ok(typeof t === 'string' && t.length > 0 && t.length <= 14, String(t));
});

test('titleCallOf：確率 0〜1 の千分率の全部で、text と段が同じ1割刻みから決まる', () => {
  for (let k = 0; k <= 1000; k += 1) assert.deepStrictEqual(copyOf(Dopa.outlook.titleCallOf(k / 1000)), callOf(k / 1000), String(k));
  assert.deepStrictEqual(Object.keys(Dopa.outlook.titleCallOf(0.4)), CALL_KEYS);
  assert.strictEqual(Dopa.outlook.titleCallOf(0.95).text, '9割超');
  assert.strictEqual(Dopa.outlook.titleCallOf(0.049).text, '1割未満');
});

test('E49：カードの能力は切り捨てて 0〜100、ランクは収めた値の字、伸びしろの項目はない', () => {
  const rows = Dopa.outlook.abilitiesOf({ power: 123.4, speed: 100, technique: 79.99, defense: 80, stamina: 0.5, toughness: -3 });
  assert.deepStrictEqual(copyOf(rows.map((r) => r.value)), [100, 100, 79, 80, 0, 0, 0]);
  assert.deepStrictEqual(copyOf(rows.map((r) => r.key)), copyOf(config.abilityKeys));
  for (const r of rows) {
    assert.deepStrictEqual(Object.keys(r), ['key', 'label', 'value', 'rank']);
    assert.strictEqual(r.rank, Dopa.util.rankOf(r.value));
    assert.strictEqual(r.label, config.abilities.find((a) => a.key === r.key).label);
  }
});

test('E50・E51：ジムの候補の見込みは、町0.40・金満0.64・根性0.32・科学0.36・出稽古0.32（特殊能力なし。出稽古は M7 の T-721 で0.28から）、埋もれは序列のあるジムだけ', () => {
  const got = {};
  const withPerk = {};
  for (let seed = 1; seed <= 40; seed += 1) {
    play(seed, 'normal', (before, action, out) => {
      if (out.state.phase !== 'gym' || before.phase === 'gym') return;
      const st = copyOf(out.state);
      for (const [perks, box] of [[[], got], [['headliner'], withPerk]]) {
        st.perks = perks;
        for (const c of Dopa.engine.view(st).choices) box[c.key] = c;
      }
    });
  }
  const chances = (box, f) => Object.fromEntries(config.gyms.map((g) => [g.key, f(box[g.key].titleCall)]));
  assert.deepStrictEqual(chances(got, (t) => t.chance), { town: 0.4, rich: 0.64, spirit: 0.32, science: 0.36, nomad: 0.32 });
  assert.deepStrictEqual(chances(got, (t) => t.label), { town: 'ふつう', rich: '組みやすい', spirit: '組みにくい', science: 'ふつう', nomad: '組みにくい' });
  assert.deepStrictEqual(chances(got, (t) => t.buried && t.buried.chance), { town: null, rich: 0.288, spirit: null, science: null, nomad: null });
  assert.deepStrictEqual(chances(withPerk, (t) => t.chance), { town: 0.56, rich: 0.896, spirit: 0.448, science: 0.504, nomad: 0.448 });
  for (const g of config.gyms) {
    const c = got[g.key];
    assert.deepStrictEqual(Object.keys(c).slice(-3), ['titleCall', 'trait', 'feature']); // feature は E54（M7 の T-721）
    assert.deepStrictEqual(Object.keys(c.titleCall), CALL_KEYS.concat('buried'));
    assert.strictEqual(c.trait, g.trait);
    assert.strictEqual(c.feature, g.feature);
    assert.strictEqual(c.note, g.note);
    assert.deepStrictEqual(copyOf(c.stars), copyOf(g.stars));
  }
});

test('通しプレイの全部の手：カードの7能力・声の見込み・序列の発表・移籍（' + PLAY_SEEDS + 'シード×2モード）', () => {
  const seen = { pro: 0, amateur: 0, trained: 0, capped: 0, inRange: 0, top: 0, comeback: 0, outRange: 0, highschool: 0, champion: 0, decided: 0, ended: 0, headliner: 0, announce: 0, announceHigh: 0, first: 0, moved: 0, transfer: 0, transferRanked: 0 };
  const run = Dopa.bout.run;
  let boutOwn = null;
  Dopa.bout.run = function (rng, ctx) {
    boutOwn = copyOf(ctx.own.abilities);
    return run.apply(this, arguments);
  };
  try {
    for (const mode of MODES) {
      for (let seed = 1; seed <= PLAY_SEEDS; seed += 1) {
        play(seed, mode, (before, action, out) => {
          const st = out.state;
          const where = mode + ':' + seed + ' 期' + st.term + ' ' + action.type;
          const text = J(st);
          const v = Dopa.engine.view(st);
          assert.strictEqual(J(st), text, where + ' view が state を変えた');

          // E49
          const card = v.nextFight && v.nextFight.card;
          if (card) {
            assert.deepStrictEqual(Object.keys(card.own), ['power', 'bars', 'abilities'], where);
            assert.deepStrictEqual(Object.keys(card.opponent), ['power', 'bars', 'abilities'], where);
            assert.deepStrictEqual(copyOf(card.own.abilities), copyOf(v.abilities.map((a) => ({ key: a.key, label: a.label, value: a.value, rank: a.rank }))), where);
          }
          const started = out.events.find((e) => e.type === 'fightStarted');
          if (started && !started.card) {
            seen.amateur += 1;
            assert.strictEqual(started.kind, 'amateur', where);
          } else if (started) {
            seen.pro += 1;
            const show = (abilities) => config.abilities.map((a) => {
              const value = Math.max(0, Math.min(100, Math.floor(abilities[a.key])));
              return { key: a.key, label: a.label, value, rank: Dopa.util.rankOf(value) };
            });
            const next = Dopa.engine.view(before).nextFight.card;
            assert.deepStrictEqual(copyOf(started.card.own.abilities), copyOf(show(boutOwn)), where);
            assert.strictEqual(J(started.card.opponent.abilities), J(next.opponent.abilities), where);
            assert.strictEqual(J(next.opponent.abilities), J(show(before.nextBout.opponent.abilities)), where);
            if (J(next.own.abilities) !== J(started.card.own.abilities)) seen.trained += 1;
            if (Object.values(before.nextBout.opponent.abilities).some((x) => x > 100)) seen.capped += 1;
          }
          for (const e of out.events) {
            if (e.type === 'fightResult' && e.beforeFight) assert.deepStrictEqual(Object.keys(e.beforeFight), ['career', 'progress'], where);
          }
          if (!st.career) return;

          // E50：view.career.titleCall
          const c = st.career;
          const call = v.career.titleCall;
          assert.strictEqual(Object.keys(v.career).pop(), 'titleCall');
          const none = c.classKey === 'highschool' ? 'highschool' : c.title ? 'champion' : c.nextFight ? 'decided' : st.ending ? 'ended' : null;
          if (none) {
            seen[none] += 1;
            assert.strictEqual(call, null, where);
          } else {
            const inRange = v.progress.chance > 0;
            assert.deepStrictEqual(copyOf(call), Object.assign({ inRange }, callOf(inRange ? v.progress.chance : zone(st, st.gym.key, st.gym.rank))), where);
            assert.deepStrictEqual(Object.keys(call), ['inRange'].concat(CALL_KEYS));
            seen[inRange ? 'inRange' : 'outRange'] += 1;
            if (inRange && c.rankPos === 1) seen.top += 1;
            if (inRange && c.rankPos > 1) assert.strictEqual(call.chance, zone(st, st.gym.key, st.gym.rank), where);
            if (c.comebackLeft > 0 && c.ranked && c.rankPos <= 3) {
              seen.comeback += 1;
              assert.strictEqual(inRange, false, where);
            }
            if (st.perks.includes('headliner')) seen.headliner += 1;
          }

          // E50：待ち行列に足すのは before だけ。before は、積んだ手の前の立場（入門・移籍の発表は null）
          for (const q of st.queue) {
            if (q.phase === 'rankAnnounce') assert.deepStrictEqual(Object.keys(q.data), ['rank', 'before'], where);
            if (q.phase === 'transfer') assert.deepStrictEqual(Object.keys(q.data), ['at', 'gym', 'label', 'name'], where);
          }
          if (out.events.some((e) => e.type === 'rankAnnounced')) {
            const data = st.queue[st.queue.length - 1].data;
            if (action.type === 'chooseGym' || action.type === 'answer') {
              seen.first += 1;
              assert.strictEqual(data.before, null, where);
            } else {
              seen.moved += 1;
              assert.strictEqual(data.before, before.gym.rank, where);
              assert.ok(data.before && data.before !== data.rank, where);
            }
          }
          if (st.phase === 'rankAnnounce') {
            seen.announce += 1;
            const cur = v.current;
            const data = st.queue[0].data;
            assert.deepStrictEqual(Object.keys(cur), ['rank', 'before', 'titleCall', 'titleCallBefore'], where);
            assert.strictEqual(cur.before, data.before, where);
            const show = !c.title && cur.rank === st.gym.rank;
            if (c.classKey === 'highschool' && cur.titleCall) seen.announceHigh += 1;
            assert.deepStrictEqual(copyOf(cur.titleCall), show ? callOf(zone(st, st.gym.key, cur.rank)) : null, where);
            assert.deepStrictEqual(copyOf(cur.titleCallBefore), show && cur.before ? callOf(zone(st, st.gym.key, cur.before)) : null, where);
          }

          // E51：移籍の候補
          // 金満ジムからの誘いは、エースの見込みが5割以上の選手にしか来ない（M7 の T-730）ので、誘いを金満に替えた state も見る
          for (const gymKey of st.phase === 'transfer' ? new Set([st.queue[0].data.gym, st.gym.key === 'rich' ? st.queue[0].data.gym : 'rich']) : []) {
            const asked = copyOf(st);
            Object.assign(asked.queue[0].data, { gym: gymKey, label: Dopa.gym.get(gymKey).label });
            const cur = Dopa.engine.view(asked).current;
            const ranked = cur.gym === 'rich'; // 町の序列は M7 の T-721 でなくした
            assert.deepStrictEqual(Object.keys(cur), ['at', 'gym', 'label', 'name', 'titleCall', 'trait', 'feature', 'now', 'compare'], where);
            assert.deepStrictEqual(
              copyOf(cur.titleCall),
              Object.assign(callOf(zone(st, cur.gym, null)), { buried: ranked ? callOf(zone(st, cur.gym, 'buried')) : null }),
              where
            );
            assert.strictEqual(cur.trait, config.gyms.find((g) => g.key === cur.gym).trait, where);
            assert.strictEqual(cur.feature, config.gyms.find((g) => g.key === cur.gym).feature, where);
            seen.transfer += 1;
            if (ranked) seen.transferRanked += 1;
          }
        });
      }
    }
  } finally {
    Dopa.bout.run = run;
  }
  // 空振りしていない（どの形も通っている。王者のときの発表はまれなので、次のテストで state を作って見る）
  for (const [name, n] of Object.entries(seen)) assert.ok(n > 0, name + ' を1度も通っていない ' + J(seen));
});

test('E50：王者のときと、発表の立場がいまの立場と違うときは、発表の見込みを2つとも出さない', () => {
  let base = null;
  for (let seed = 1; !base; seed += 1) {
    play(seed, 'normal', (before, action, out) => {
      if (!base && out.state.phase === 'rankAnnounce' && out.state.queue[0].data.before && out.state.career.classKey !== 'highschool') base = out.state;
    });
  }
  const current = (change) => {
    const st = copyOf(base);
    change(st);
    return Dopa.engine.view(st).current;
  };
  assert.ok(current(() => {}).titleCall && current(() => {}).titleCallBefore);
  for (const change of [
    (st) => { st.career.title = 'domestic'; },
    (st) => { st.gym.rank = null; },
    (st) => { st.gym.rank = st.queue[0].data.before; },
  ]) {
    const cur = current(change);
    assert.strictEqual(cur.titleCall, null);
    assert.strictEqual(cur.titleCallBefore, null);
    assert.strictEqual(cur.before, base.queue[0].data.before);
  }
  // 前の立場を持たない（T-706 より前の形の）待ち行列でも落ちない
  const old = current((st) => { delete st.queue[0].data.before; });
  assert.strictEqual(old.before, null);
  assert.strictEqual(old.titleCallBefore, null);
  assert.ok(old.titleCall);
});

test('Dopa.sim.playOne：titleCalls は、挑戦圏の期の数・見込みの和・声がかかった期・声の全部。stats の項目は変えない', () => {
  const rows = [];
  for (const mode of MODES) for (let seed = 1; seed <= 60; seed += 1) rows.push(Dopa.sim.playOne({ seed, mode }));
  const sum = (key) => rows.reduce((a, r) => a + r.titleCalls[key], 0);
  for (const r of rows) {
    const t = r.titleCalls;
    assert.deepStrictEqual(Object.keys(t), ['terms', 'chance', 'hits', 'all']);
    assert.ok(t.hits <= t.terms && t.hits <= t.all && t.chance <= t.terms, J(t));
  }
  assert.ok(sum('hits') > 0 && sum('all') > sum('hits') && sum('chance') > 0);
  assert.ok(!Object.keys(Dopa.sim.stats(rows)).some((k) => /call/i.test(k)));
});

// ---------------------------------------------------------------------------
// D-193 (1)：移籍を受けたら、前のジムの序列の発表を出さない。移籍の話のあとに、同じ期の終わりの比べ直しで前のジムの発表が積まれる形
// （約600人に2人）は自然に当たるまで回すと長いので、移籍の話が出た state の待ち行列の後ろに、同じ形で積んで作る
// ---------------------------------------------------------------------------
test('移籍を受けると前のジムの序列の発表は消え、新しいジムの発表とほかの知らせは残る。断れば何も消えない', () => {
  const seen = { ranked: 0, plain: 0, declined: 0 };
  const other = (st) => [
    { phase: 'milestone', data: { at: 'classA', overcome: [], gained: [], inherited: [], growthType: null } },
    { phase: 'promote', data: { kind: 'challenge', title: st.career.targetTitle } },
  ];
  for (let seed = 1; seed <= 60; seed += 1) {
    play(seed, MODES[seed % 2], (before, action, out) => {
      if (out.state.phase !== 'transfer') return;
      // 金満ジムからの誘いはまれなので（M7 の T-730）、金満にいない選手には、誘いを金満に替えた形も見る
      for (const toRich of out.state.gym.key === 'rich' ? [false] : [false, true]) check(out.state, 'seed=' + seed, toRich);
    });
  }
  function check(from, where, toRich) {
    const base = copyOf(from);
    if (toRich) base.queue[0].data.gym = 'rich';
    const [milestone, promote] = other(base);
    const old = { phase: 'rankAnnounce', data: { rank: 'buried', before: 'second' } };
    const head = base.queue[0];
    const ranked = Dopa.gym.get(head.data.gym).hasRank;

    // 当たっていた形（移籍の話 → 前のジムの発表）
    let st = copyOf(base);
    st.queue = [head, old];
    let got = Dopa.engine.apply(st, { type: 'answer', yes: true });
    assert.deepStrictEqual(copyOf(got.state.queue), ranked ? [{ phase: 'rankAnnounce', data: { rank: got.state.gym.rank, before: null } }] : [], where);
    assert.strictEqual(got.state.phase, ranked ? 'rankAnnounce' : 'term', where);
    assert.strictEqual(got.state.gym.key, head.data.gym, where);
    assert.strictEqual(got.events.filter((e) => e.type === 'rankAnnounced').length, ranked ? 1 : 0, where);
    if (ranked) assert.ok(Dopa.engine.view(got.state).current.titleCall, where);
    seen[ranked ? 'ranked' : 'plain'] += 1;

    // 前後にほかの知らせがあっても、消えるのは前のジムの発表だけ（順も同じ）。乱数の位置は発表があってもなくても同じ
    st = copyOf(base);
    st.queue = [head, milestone, old, promote];
    const mixed = Dopa.engine.apply(st, { type: 'answer', yes: true });
    assert.deepStrictEqual(copyOf(mixed.state.queue.slice(0, 2)), [milestone, promote], where);
    assert.deepStrictEqual(copyOf(mixed.state.queue.slice(2)), copyOf(got.state.queue), where);
    st.queue = [head, milestone, promote];
    const clean = Dopa.engine.apply(st, { type: 'answer', yes: true });
    assert.strictEqual(J(clean.state), J(mixed.state), where);
    assert.strictEqual(J(clean.events), J(mixed.events), where);

    // 断ったら、いまのジムの発表なのでそのまま出す
    st.queue = [head, milestone, old, promote];
    got = Dopa.engine.apply(st, { type: 'answer', yes: false });
    assert.deepStrictEqual(copyOf(got.state.queue), [milestone, old, promote], where);
    seen.declined += 1;
  }
  for (const [name, n] of Object.entries(seen)) assert.ok(n > 0, name + ' を1度も通っていない');
});
