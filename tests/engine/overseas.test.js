'use strict';
// T-708「海外の相手の名前と国」のテスト（M7。docs/api.md 7節 E52。D-188 (4)・D-190 (3)・D-197 (1)）。
// - 海外の表を使う試合：環太平洋・世界の王座戦と防衛戦、その王座を目指すあいだのランキング戦・再起戦、A級の試合と国内王座を
//   目指すあいだのランキング戦・再起戦（約15%）。国内の王座戦・防衛戦、C級・B級は日本人だけ
// - 名前の抽選は2回のまま。日本人になった相手の名前・スタイル・試合力・能力・試合の種・本の乱数は、海外の表がないときと同じ
// - 名前は片仮名と「・」で8文字以内、国名は6文字以内。国ごとに素材が分かれている
// - country は nextBout・fightStarted・view.nextFight の opponent のいちばん後ろ。履歴・結果・保存の記録には入らない

const test = require('node:test');
const assert = require('node:assert');
const { loadEngine } = require('../helpers/engine.js');

const Dopa = loadEngine();
const config = Dopa.config;
const J = (value) => JSON.stringify(value);
const plain = (value) => JSON.parse(J(value));
const MODES = ['normal', 'veryEasy'];
const isForeign = (country) => country !== null && country !== '日本';

// 海外の表のキー（この表は、docs/api.md E52 の「海外の表を使う試合」を手で写したもの）
function expectedTable(kindKey, title) {
  if (kindKey === 'a10') return 'domestic';
  if (kindKey === 'rankingBout') return title;
  if (kindKey === 'defense' || /^title/.test(kindKey)) return title === 'domestic' ? null : title;
  return null;
}

const ctxOf = (kindKey, titleKey) => ({ kindKey, titleKey, weightClass: 'feather', defenses: 0, mode: config.modes[0] });

// その表の、日本人でない相手の素材の全部：[{ country, first, second: [...] }]。1回目の抽選の値を細かく動かし、
// 2回目の抽選に渡された並びをそのまま読む（表の書き方に頼らない）
function overseasRows(kindKey, titleKey) {
  const rows = new Map();
  const N = 60000;
  for (let i = 0; i < N; i += 1) {
    let last = null;
    const rng = {
      next: () => (i + 0.5) / N,
      pick: (list) => {
        last = list;
        return list[0];
      },
      between: () => 0,
    };
    const o = Dopa.fight.makeOpponent(rng, ctxOf(kindKey, titleKey));
    if (!isForeign(o.country)) continue;
    const first = o.name.slice(0, o.name.indexOf('・'));
    rows.set(o.country + '/' + first, { country: o.country, first, second: plain(last) });
  }
  return [...rows.values()];
}

// 通しプレイ（back と quit は使わない）。王座を持ったら半分は上へ。onStep(before, action, out)
function play(D, seed, mode, onStep) {
  const pick = D.rng.create((seed * 2246822519 + 7) >>> 0);
  let st = D.engine.create({ seed, mode, saved: [] });
  for (let steps = 0; st.phase !== 'result'; steps += 1) {
    if (steps > 4000) throw new Error('終わらない（seed=' + seed + '）');
    const usable = D.engine.actions(st).filter((a) => a.type !== 'back' && a.type !== 'quit');
    let action = usable[pick.int(usable.length)];
    if (st.phase === 'mode') action = { type: 'chooseMode', mode };
    else if (st.phase === 'create') action = { type: 'createBoxer', name: 'テスト' + seed, style: D.config.styles[seed % 3].key };
    else if (st.phase === 'seniors') action = { type: 'chooseSeniors', ids: [] };
    else if (st.phase === 'titleChoice' && pick.int(2) === 0) action = usable.find((a) => a.choice === 'moveUp') || action;
    const out = D.engine.apply(st, action);
    if (onStep) onStep(st, action, out);
    st = out.state;
  }
  return st;
}

test('E52：試合の種類と王座で決まる表のとおりに、相手の国が入る（通しプレイ）', () => {
  const seen = {};
  for (const mode of MODES) {
    for (let seed = 1; seed <= 150; seed += 1) {
      play(Dopa, seed, mode, (before, action, out) => {
        const fs = out.events.find((e) => e.type === 'fightStarted');
        if (!fs || !fs.opponent) return; // アマの大会は相手なし
        const c = before.career;
        const title = fs.kind === 'defense' ? c.title : c.targetTitle;
        const table = expectedTable(fs.kind, title);
        const country = fs.opponent.country;
        const row = (seen[fs.kind + '/' + table] = seen[fs.kind + '/' + table] || { n: 0, foreign: 0 });
        row.n += 1;
        if (isForeign(country)) row.foreign += 1;
        const where = 'seed=' + seed + ' ' + fs.kind + ' ' + title;
        if (table === null) assert.strictEqual(country, null, where);
        else if (table === 'domestic') assert.ok(country === null || isForeign(country), where);
        else if (table === 'pacific') assert.strictEqual(typeof country, 'string', where);
        else assert.ok(isForeign(country), where);
        // 名前の形と国が合う（海外の名前だけに「・」がある）
        assert.strictEqual(fs.opponent.name.indexOf('・') > 0, isForeign(country), where + ' ' + fs.opponent.name);
      });
    }
  }
  // どの表の試合も見ていること
  for (const key of ['c4/null', 'b6/null', 'a10/domestic', 'rankingBout/domestic', 'titleDomestic/null', 'defense/null', 'titlePacific/pacific', 'rankingBout/pacific', 'titleWorld/world', 'rankingBout/world'])
    assert.ok(seen[key] && seen[key].n >= 10, key + ' の試合が少ない: ' + J(seen[key]));
  assert.ok(seen['a10/domestic'].foreign > 0 && seen['rankingBout/domestic'].foreign > 0, 'A級・国内のランキング戦に海外の選手が出ない');
});

test('E52：日本人の割合は、環太平洋 30%±3・A級と国内のランキング戦 85%±3・世界 0%（各1万人）', () => {
  assert.deepStrictEqual(plain(config.fight.overseas), { japanShare: { domestic: 0.85, pacific: 0.3, world: 0 } });
  const share = (kindKey, titleKey) => {
    let japan = 0;
    for (let seed = 1; seed <= 10000; seed += 1) if (!isForeign(Dopa.fight.makeOpponent(Dopa.rng.create(seed), ctxOf(kindKey, titleKey)).country)) japan += 1;
    return japan / 10000;
  };
  for (const [kind, title, want] of [
    ['titlePacific', 'pacific', 0.3],
    ['defense', 'pacific', 0.3],
    ['rankingBout', 'pacific', 0.3],
    ['a10', 'domestic', 0.85],
    ['a10', 'pacific', 0.85], // A級は、挑む王座が何でも同じ
    ['rankingBout', 'domestic', 0.85],
    ['titleWorld', 'world', 0],
    ['defense', 'world', 0],
    ['rankingBout', 'world', 0],
    ['titleDomestic', 'domestic', 1],
    ['defense', 'domestic', 1],
    ['c4', 'domestic', 1],
    ['b6', 'domestic', 1],
  ]) {
    const got = share(kind, title);
    assert.ok(want === 0 || want === 1 ? got === want : Math.abs(got - want) <= 0.03, kind + '/' + title + ' の日本人の割合が ' + got);
  }
});

test('E52：名前の抽選はちょうど2回（海外の表を使う試合も使わない試合も、相手作りで引く数が同じ）', () => {
  for (let seed = 1; seed <= 500; seed += 1) {
    const twin = Dopa.rng.create(seed);
    for (let i = 0; i < 4; i += 1) twin.next(); // スタイル・ゆらぎ・名前の2回
    for (const [kind, title] of [['c4', 'domestic'], ['a10', 'domestic'], ['titlePacific', 'pacific'], ['titleWorld', 'world']]) {
      const rng = Dopa.rng.create(seed);
      Dopa.fight.makeOpponent(rng, ctxOf(kind, title));
      assert.strictEqual(rng.save(), twin.save(), 'seed=' + seed + ' ' + kind);
    }
  }
});

test('E52：海外の選手の名前と国のほかは、全員日本人にしたときと全部同じ（日本人の相手の名前も同じ）', () => {
  const D = loadEngine();
  for (const key of Object.keys(D.config.fight.overseas.japanShare)) D.config.fight.overseas.japanShare[key] = 1;
  const dropCountry = (v) => (Array.isArray(v) ? v.map(dropCountry) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k]) => k !== 'country').map(([k, x]) => [k, dropCountry(x)])) : v);
  let foreign = 0;
  for (const mode of MODES) {
    for (let seed = 1; seed <= 30; seed += 1) {
      const names = new Map(); // 海外の名前 → 同じ所の日本人の名前の全部
      const compare = (a, b, where) => {
        if (a === b) return;
        if (typeof a === 'string' && typeof b === 'string') {
          // 違ってよいのは、海外の選手の名前と、それが入った文だけ
          const hit = [...names.keys()].find((n) => a.indexOf(n) >= 0 && [...names.get(n)].some((j) => a.split(n).join(j) === b));
          assert.ok(hit, where + '：' + a + ' / ' + b);
          return;
        }
        assert.ok(a && b && typeof a === 'object' && typeof b === 'object', where + '：' + a + ' / ' + b);
        assert.strictEqual(J(Object.keys(a)), J(Object.keys(b)), where);
        for (const k of Object.keys(a)) compare(a[k], b[k], where + '.' + k);
      };
      const japan = [];
      play(D, seed, mode, (before, action, out) => japan.push(out));
      let i = 0;
      play(Dopa, seed, mode, (before, action, out) => {
        const other = japan[i];
        i += 1;
        const nb = out.state.nextBout && out.state.nextBout.opponent;
        if (nb && isForeign(nb.country)) {
          foreign += 1;
          if (!names.has(nb.name)) names.set(nb.name, new Set());
          names.get(nb.name).add(other.state.nextBout.opponent.name);
        }
        compare(dropCountry(plain(out)), dropCountry(plain(other)), 'seed=' + seed + ' ' + mode + ' 手' + i);
      });
      assert.strictEqual(i, japan.length);
    }
  }
  assert.ok(foreign > 100, '海外の相手が少ない: ' + foreign);
});

test('E52：名前の全部の組が片仮名と「・」で8文字以内、国名は6文字以内、1つの表に1つめ・2つめが20以上、国ごとに素材が分かれる', () => {
  const pacific = overseasRows('titlePacific', 'pacific');
  const world = overseasRows('titleWorld', 'world');
  const domestic = overseasRows('a10', 'domestic');
  const names = (rows) => rows.flatMap((r) => r.second.map((s) => r.country + ' ' + r.first + '・' + s)).sort();
  assert.deepStrictEqual(names(domestic), names(pacific), '来日した選手は環太平洋の表から');
  const inWorld = new Set(names(world));
  assert.ok(names(pacific).every((n) => inWorld.has(n)), '世界の表に環太平洋の国がない');
  assert.ok(new Set(world.map((r) => r.country)).size > new Set(pacific.map((r) => r.country)).size);
  for (const rows of [pacific, world]) {
    assert.ok(new Set(rows.map((r) => r.first)).size >= 20, '1つめの素材が少ない');
    assert.ok(new Set(rows.flatMap((r) => r.second)).size >= 20, '2つめの素材が少ない');
    const secondsOf = {};
    for (const r of rows) {
      assert.ok(r.country.length <= 6 && r.country !== '日本', '国名: ' + r.country);
      // 同じ国の2つめの素材は1つの並び。ほかの国と重ならない
      secondsOf[r.country] = secondsOf[r.country] || J(r.second);
      assert.strictEqual(J(r.second), secondsOf[r.country], r.country);
      for (const s of r.second) {
        const name = r.first + '・' + s;
        assert.match(name, /^[ァ-ヴー]+・[ァ-ヴー]+$/, name);
        assert.ok(name.length <= config.create.nameMaxLength, name + ' が長い');
      }
    }
    const seconds = Object.values(secondsOf).flatMap((t) => JSON.parse(t));
    assert.strictEqual(new Set(seconds).size, seconds.length, '2つめの素材が、国のあいだで重なっている');
    const firsts = rows.map((r) => r.first);
    assert.strictEqual(new Set(firsts).size, firsts.length, '1つめの素材が、国のあいだで重なっている');
  }
});

test('E52：country は相手の項目のいちばん後ろ。3つの所で同じ値。履歴・結果・保存の記録には入らない', () => {
  let checked = 0;
  for (const mode of MODES) {
    for (let seed = 1; seed <= 40; seed += 1) {
      const end = play(Dopa, seed, mode, (before, action, out) => {
        const fs = out.events.find((e) => e.type === 'fightStarted' && e.opponent);
        if (!fs) return;
        const nb = before.nextBout.opponent;
        const nf = Dopa.engine.view(before).nextFight.opponent;
        assert.deepStrictEqual(plain(Object.keys(nb)), ['name', 'style', 'power', 'abilities', 'country']);
        assert.deepStrictEqual(plain(Object.keys(nf)), ['name', 'style', 'styleLabel', 'country']);
        assert.deepStrictEqual(plain(Object.keys(fs.opponent)), ['name', 'style', 'styleLabel', 'strength', 'country']);
        assert.strictEqual(nf.country, nb.country);
        assert.strictEqual(fs.opponent.country, nb.country);
        checked += 1;
      });
      for (const v of [end.history, end.result, Dopa.engine.view(end).result, Dopa.save.toRecord(end)]) assert.ok(J(v || null).indexOf('"country"') < 0, 'seed=' + seed);
    }
  }
  assert.ok(checked > 500, '試合が少ない: ' + checked);
});
