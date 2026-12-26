'use strict';
// M7 の T-721「ジムの作り直し」（D-195 (1)・D-197。docs/api.md 7節 E53・E54・E55）のテスト。
// 町の序列がない、地元開催と敵地（venue）、勝率の目安・下馬評・続けた場合の見込み・本番の相手に同じ補正が1回ずつ、
// 科学ジムの早見え、ジムの値と言葉。

const test = require('node:test');
const assert = require('node:assert');
const { loadEngine } = require('../helpers/engine.js');

const Dopa = loadEngine();
const config = Dopa.config;
const copyOf = (value) => structuredClone(value);
const J = (value) => JSON.stringify(value);
const MODES = ['normal', 'veryEasy'];
// 通しプレイ（モードごと）。実装のときに GYM_SEEDS=1000 でも回した。M7 の T-730 で町ジムからの誘いが減ったので、100人から200人にした
const PLAY_SEEDS = Number(process.env.GYM_SEEDS || 200);
const VENUE_KEYS = { domestic: 'home', pacific: 'away', world: 'away' };
const LABELS = { home: '地元開催', away: '敵地' };

// 通しプレイ。back と quit は使わない。奇数のシードは町ジムに入る。移籍・王座の選択は無作為。onStep(before, action, out)
function play(seed, mode, onStep) {
  const pick = Dopa.rng.create((seed * 2654435769 + 7) >>> 0);
  let st = Dopa.engine.create({ seed, mode, saved: [] });
  for (let steps = 0; st.phase !== 'result'; steps += 1) {
    if (steps > 4000) throw new Error('終わらない（seed=' + seed + '）');
    const usable = Dopa.engine.actions(st).filter((a) => a.type !== 'back' && a.type !== 'quit');
    let action;
    if (st.phase === 'mode') action = { type: 'chooseMode', mode };
    else if (st.phase === 'create') action = { type: 'createBoxer', name: '作り直し' + seed, style: config.styles[seed % 3].key };
    else if (st.phase === 'seniors') action = { type: 'chooseSeniors', ids: [] };
    else if (st.phase === 'gym' && seed % 2) action = { type: 'chooseGym', gym: 'town' };
    else action = usable[pick.int(usable.length)];
    const out = Dopa.engine.apply(st, action);
    assert.ok(!out.events.some((e) => e.type === 'rejected'), 'はじかれた: ' + st.phase + ' / ' + action.type);
    onStep(st, action, out);
    st = out.state;
  }
  return st;
}

// エンジンの関数を使わない答え：懸かっている王座（なければ null）
const titleOf = (kind, held) => ({ titleDomestic: 'domestic', titlePacific: 'pacific', titleWorld: 'world', defense: held }[kind] || null);
const venueOf = (gym, title) => (gym === 'town' && title ? { key: VENUE_KEYS[title], label: LABELS[VENUE_KEYS[title]] } : null);

test('E54：ジムの値（D-195 (1) の表）', () => {
  const by = Object.fromEntries(config.gyms.map((g) => [g.key, copyOf(g)]));
  assert.strictEqual(by.town.hasRank, false);
  assert.ok(!('stable' in by.town));
  assert.strictEqual(Dopa.gym.trainingRate('town', null, { recovery: 50 }, null), 1.1);
  assert.strictEqual(by.town.injury, 0.85);
  assert.strictEqual(by.town.matchmaking, 1);
  assert.strictEqual(by.rich.stable.level, 7);
  assert.strictEqual(by.spirit.insight, 2.5);
  assert.deepStrictEqual([by.nomad.insight, by.nomad.injury, by.nomad.matchmaking], [1.5, 1.1, 0.8]);
  assert.deepStrictEqual(by.nomad.lottery.map((r) => [r.key, r.rate, r.training]), [['jackpot', 0.18, 1.9], ['normal', 0.45, 1], ['miss', 0.37, 0.55]]);
  assert.deepStrictEqual(by.science.reveal, { within: 25 });
  // 地元開催・敵地の表と早見えの境は、それぞれ1つのジムだけが持つ。国内は負（地元）、環太平洋と世界は正（敵地）
  assert.deepStrictEqual(config.gyms.filter((g) => g.titleVenue).map((g) => g.key).join(), 'town');
  assert.deepStrictEqual(config.gyms.filter((g) => g.reveal).map((g) => g.key).join(), 'science');
  assert.deepStrictEqual(Object.keys(by.town.titleVenue), ['domestic', 'pacific', 'world']);
  assert.ok(by.town.titleVenue.domestic < 0 && by.town.titleVenue.pacific > 0 && by.town.titleVenue.world > 0);
  assert.deepStrictEqual(copyOf(config.fight.venues), LABELS);
});

test('E54：言葉は trait が14文字以内で5つとも違い、feature は26文字以内で5つとも違う', () => {
  assert.deepStrictEqual(Object.fromEntries(config.gyms.map((g) => [g.key, [g.trait, g.feature]])), {
    town: ['国内は地元、世界は敵地', '国内王座戦は地元開催。環太平洋と世界は敵地'],
    rich: ['エースなら世界が近い', 'ジムの中で序列が付く。エースは相手を選べる'],
    spirit: ['特殊能力がよく付く', '回復力が高いほど、練習がよく伸びる'],
    science: ['いちばん伸びて怪我が少ない', '伸びしろと秘めた力が、ほかのジムより早く分かる'],
    nomad: ['当たり年は大きく伸びる', '毎期の練習が当たり外れ。大当たりはドパゾーンへ'],
  });
  for (const [field, max] of [['trait', 14], ['feature', 26]]) {
    const words = Array.from(config.gyms, (g) => g[field]);
    assert.strictEqual(new Set(words).size, 5, field);
    for (const w of words) assert.ok(w.length > 0 && w.length <= max, field + ' ' + w.length + '文字: ' + w);
  }
  assert.strictEqual(config.gyms.find((g) => g.key === 'town').note, '近所の小さなジム。会長はまじめ。怪我が少なく、国内では頼れる');
  // ★は、出稽古の開花が2、町の安全が3
  assert.strictEqual(config.gyms.find((g) => g.key === 'nomad').stars.insight, 2);
  assert.strictEqual(config.gyms.find((g) => g.key === 'town').stars.safety, 3);
});

test('通しプレイの全部の手：町の序列がない・venue の形・次の試合と試合の始まりが同じ（' + PLAY_SEEDS + 'シード×2モード）', () => {
  const seen = { town: 0, townIn: 0, richRank: 0, richAnnounce: 0, home: 0, away: 0, homeDefense: 0, awayDefense: 0, none: 0, otherTitle: 0, promote: 0, choice: 0, amateur: 0 };
  for (const mode of MODES) {
    for (let seed = 1; seed <= PLAY_SEEDS; seed += 1) {
      play(seed, mode, (before, action, out) => {
        const st = out.state;
        const where = mode + ':' + seed + ' 期' + st.term + ' ' + action.type;
        const v = Dopa.engine.view(st);
        // 移籍・ジム選択の埋もれの見込みは、序列のある金満ジムだけ
        if (st.phase === 'gym') for (const c of v.choices) assert.strictEqual(!!c.titleCall.buried, c.key === 'rich', where);
        if (st.phase === 'transfer') assert.strictEqual(!!v.current.titleCall.buried, v.current.gym === 'rich', where);
        if (!st.gym || !st.career) return;
        const gym = st.gym.key;
        const announced = out.events.some((e) => e.type === 'rankAnnounced') || st.phase === 'rankAnnounce';
        if (gym !== 'rich') {
          assert.strictEqual(v.gym.rank, null, where);
          assert.ok(!announced, where + ' 金満ジムのほかで序列の知らせが出た');
          assert.strictEqual(Dopa.gym.aceChance(gym, 0, 'a'), 1);
        } else {
          assert.ok(v.gym.rank, where);
          seen.richRank += 1;
          if (announced) seen.richAnnounce += 1;
        }
        if (gym === 'town') {
          seen.town += 1;
          if (before.gym && before.gym.key !== 'town') seen.townIn += 1;
        }

        // 次の試合
        const nf = v.nextFight;
        if (nf) {
          const title = nf.kind === 'amateur' ? null : titleOf(nf.kind, st.career.title);
          assert.deepStrictEqual(copyOf(nf.venue), venueOf(gym, title), where);
          assert.strictEqual(Object.keys(nf).pop(), 'venue');
          if (nf.venue) {
            seen[nf.venue.key] += 1;
            if (nf.kind === 'defense') seen[nf.venue.key + 'Defense'] += 1;
          } else if (nf.kind === 'amateur') seen.amateur += 1;
          else if (title) seen.otherTitle += 1;
          else seen.none += 1;
        }
        const started = out.events.find((e) => e.type === 'fightStarted');
        if (started) {
          assert.ok('venue' in started, where);
          assert.deepStrictEqual(copyOf(started.venue), copyOf(Dopa.engine.view(before).nextFight.venue), where);
        }
        // 挑戦の声と、王者の選択
        if (st.phase === 'promote' && v.current.kind === 'challenge') {
          seen.promote += 1;
          assert.deepStrictEqual(copyOf(v.current.venue), venueOf(gym, v.current.title || st.career.targetTitle), where);
        }
        if (st.phase === 'titleChoice') {
          seen.choice += 1;
          for (const c of v.choices) {
            if (c.key === 'defend') assert.deepStrictEqual(copyOf(c.venue), venueOf(gym, st.career.title), where);
            else if (c.key === 'moveUp') assert.deepStrictEqual(copyOf(c.venue), venueOf(gym, c.title), where);
            else assert.ok(!('venue' in c), where);
          }
        }
      });
    }
  }
  for (const [name, n] of Object.entries(seen)) assert.ok(n > 0, name + ' を1度も通っていない ' + J(seen));
});

test('E53：補正は、本番の相手・勝率の目安（下馬評も）・続けた場合の見込みに、同じだけ1回ずつ入る（大きな数に替えた写しで比べる）', () => {
  const BIG = { domestic: -20, pacific: 13, world: 27 };
  const withTable = (table) => {
    const D = loadEngine();
    D.config.gyms.find((g) => g.key === 'town').titleVenue = table;
    return D;
  };
  const zero = withTable({ domestic: 0, pacific: 0, world: 0 });
  const big = withTable(BIG);
  const seen = {};
  const count = (key) => { seen[key] = (seen[key] || 0) + 1; };
  const scale = config.fight.logisticScale;
  for (const mode of MODES) {
    for (let seed = 1; seed <= 120; seed += 1) {
      play(seed, mode, (before, action, out) => {
        const st = out.state;
        if (!st.career || !st.gym || st.phase === 'result') return;
        const town = st.gym.key === 'town';
        const modeRow = (D) => D.config.modes.find((m) => m.key === st.mode);
        // 1. 本番の相手：同じ state から同じ手を進めると、次の試合の相手の試合力だけが補正の分ずれる（乱数の位置・名前・スタイルは同じ）
        const kind = st.nextBout && st.nextBout.key ? Dopa.career.fightKindFor(st) : null;
        if (kind && st.nextBout.opponent && before.term !== undefined) {
          const a = zero.engine.apply(copyOf(before), copyOf(action)).state;
          const b = big.engine.apply(copyOf(before), copyOf(action)).state;
          // 前の試合（今の手の中の試合）は nextBout に決まっているので、途中は同じ
          assert.strictEqual(a.rng, b.rng);
          if (a.nextBout && a.nextBout.opponent && J(a.career) === J(b.career)) {
            const title = titleOf(kind, a.career.title);
            const offset = town && title ? BIG[title] : 0;
            // 手の中で決め直さなかった相手（前からの nextBout）は、どちらの写しでも同じ
            const redrawn = J(before.nextBout) !== J(st.nextBout);
            const diff = b.nextBout.opponent.power - a.nextBout.opponent.power;
            assert.ok(Math.abs(diff - (redrawn ? offset : 0)) < 1e-9, mode + ':' + seed + ' ' + kind + ' ' + diff);
            assert.strictEqual(a.nextBout.opponent.name, b.nextBout.opponent.name);
            assert.strictEqual(a.nextBout.opponent.style, b.nextBout.opponent.style);
            if (redrawn) count('bout:' + (offset ? kind : 'なし'));
          }
        }
        // 2. 勝率の目安（ピンチ・王者の選択・挑戦の声）と下馬評
        const kinds = st.career.title ? ['defense'] : ['titleDomestic', 'titlePacific', 'titleWorld'];
        for (const k of kinds) {
          const title = titleOf(k, st.career.title);
          const offset = town ? BIG[title] : 0;
          const d0 = zero.outlook.fightDiff(st, k, modeRow(zero));
          const d1 = big.outlook.fightDiff(st, k, modeRow(big));
          assert.ok(Math.abs(d0 - d1 - offset) < 1e-9, mode + ':' + seed + ' 目安 ' + k);
          const odds = big.outlook.fightOdds(st, k, modeRow(big)).chance;
          assert.strictEqual(odds, Dopa.util.round(Dopa.util.logistic(d0 - offset + zero.outlook.oddsSkillBonus(st), scale), 3));
          if (offset) count('odds:' + k);
        }
        // 3. 続けた場合の見込み（ランカーで王座のないとき）
        if (st.career.ranked && !st.career.title && town) {
          const title = st.career.targetTitle;
          const kindKey = Dopa.career.titleDef(title).fight;
          const base = zero.fight.opponentBasePower({ kindKey, weightClass: st.boxer.weightClass, titleKey: title, mode: modeRow(zero) }).value;
          const own = zero.fight.ownPower({
            abilities: st.abilities, style: st.boxer.style, perks: st.perks, seniorBonus: st.seniorBonus, zoneActive: false,
            shift: st.boxer.shift, rounds: zero.fight.kind(kindKey).rounds, big: true,
          }).value;
          const c = copyOf(st);
          delete c.career.comebackLeft;
          const call = Math.max(c.career.nextFight ? 0 : Dopa.career.challengeChance(c), 0.01);
          for (const [D, offset] of [[zero, 0], [big, BIG[title]]]) {
            assert.strictEqual(D.career.titleHopeChance(st, modeRow(D)), Dopa.util.round(call * Dopa.util.logistic(own - base - offset, scale), 3), mode + ':' + seed + ' 見込み');
          }
          count('hope:' + title);
        }
      });
    }
  }
  for (const key of ['bout:titleDomestic', 'bout:defense', 'bout:titlePacific', 'bout:titleWorld', 'bout:なし', 'odds:defense', 'odds:titleDomestic', 'odds:titlePacific', 'odds:titleWorld', 'hope:domestic']) {
    assert.ok(seen[key] > 0, key + ' を1度も通っていない ' + J(seen));
  }
});

test('E55：科学ジムは残り25から天井が分かる（ほかのジムは共通の境）。数はエンジンの値だけで決まる', () => {
  const common = config.ceilings.reveal;
  const st = Dopa.engine.create({ seed: 1, mode: 'normal', saved: [] });
  let base = null;
  play(1, 'normal', (before, action, out) => {
    if (!base && out.state.phase === 'term' && out.state.career) base = copyOf(out.state);
  });
  assert.ok(st && base);
  const key = config.abilityKeys[0];
  const seenAt = (gym, left) => {
    const s = copyOf(base);
    s.gym.key = gym;
    delete s.boxer.ceilingSeen;
    for (const k of config.abilityKeys) s.abilities[k] = 0;
    s.abilities[key] = Dopa.boxer.ceilingOf(s, key) - left;
    if (s.abilities[key] >= common.from) return null; // 天井が低くないと、もう1つの条件（値の境）で分かってしまう
    Dopa.boxer.noteCeilings(s);
    return !!(s.boxer.ceilingSeen && s.boxer.ceilingSeen[key] !== undefined);
  };
  assert.ok(common.within < 25);
  for (const g of config.gyms) {
    const early = g.key === 'science';
    assert.strictEqual(seenAt(g.key, 25), early, g.key + ' 残り25');
    assert.strictEqual(seenAt(g.key, 25.01), false, g.key + ' 残り25.01');
    assert.strictEqual(seenAt(g.key, common.within), true, g.key + ' 残り' + common.within);
  }
});
