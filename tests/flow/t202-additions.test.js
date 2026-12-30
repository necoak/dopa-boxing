'use strict';
// T-202「画面が要る値をエンジンに足す」の独立した検証（qa）。
// dev-engine の tests/engine/additions.test.js が見ていない所を、docs/api.md の文から書いて足す。
//  - E1：目安は「大舞台の男」「本番に弱い」（big: true で効く特殊能力）を数える（api.md 7節の E1）。
//    実装の関数（opponentBasePower）を使わず、本番の相手の作り方（makeOpponent）を何度も引いた平均から目安を確かめる
//  - E5：どの候補の名前も、createBoxer の名前の整え方（cleanName）で変わらず、候補を一巡すると重なりがない

const test = require('node:test');
const assert = require('node:assert');
const { loadEngine } = require('../helpers/engine.js');

const Dopa = loadEngine();
const config = Dopa.config;
const plain = (value) => structuredClone(value);

// 王座を獲ったあとの選択（titleChoice）の局面を集める。「防衛戦に出る」を多めに選んで王座を持ち続ける
function collectTitleChoices(seeds, want) {
  const found = [];
  const modes = ['normal', 'veryEasy']; // M6：モードは2つ（easy は veryEasy に読み替える）
  for (const seed of seeds) {
    if (found.length >= want) break;
    const pick = Dopa.rng.create((seed * 2654435761) >>> 0);
    const mode = modes[seed % 2];
    let st = Dopa.engine.create({ seed, mode });
    let guard = 0;
    while (st.phase !== 'result' && guard++ < 4000) {
      const acts = Dopa.engine.actions(st).filter((a) => a.type !== 'back' && a.type !== 'quit');
      let act;
      if (st.phase === 'mode') act = { type: 'chooseMode', mode };
      else if (st.phase === 'advice') act = { type: 'answer', yes: false };
      else if (st.phase === 'titleChoice') {
        found.push(plain(st));
        act = acts.find((a) => a.choice === 'defend');
      } else act = acts[pick.int(acts.length)];
      st = Dopa.engine.apply(st, act).state;
    }
  }
  return found;
}

const titleChoices = collectTitleChoices(Array.from({ length: 80 }, (_, i) => i + 1), 40);

function chanceOf(st, key) {
  return Dopa.engine.view(st).choices.find((c) => c.key === key).chance;
}

test('E1：目安は「大舞台の男」で上がり「本番に弱い」で下がる（防衛戦も上の王座戦も big な試合）', () => {
  assert.ok(titleChoices.length >= 10, 'titleChoice の局面が少ない: ' + titleChoices.length);
  let upChecked = 0;
  for (const st of titleChoices.slice(0, 15)) {
    const base = plain(st);
    base.perks = base.perks.filter((k) => k !== 'bigStage' && k !== 'chokeUp');
    const good = plain(base);
    good.perks.push('bigStage');
    const bad = plain(base);
    bad.perks.push('chokeUp');
    for (const key of ['defend', 'moveUp']) {
      const has = Dopa.engine.view(base).choices.some((c) => c.key === key);
      if (!has) continue;
      if (key === 'moveUp') upChecked += 1;
      const b = chanceOf(base, key);
      const g = chanceOf(good, key);
      const w = chanceOf(bad, key);
      assert.ok(g >= b && b >= w, key + ': ' + g + ' / ' + b + ' / ' + w);
      // 試合力 ±4 は、勝率の目安が 0 や 1 に張りついていない限り動く
      if (b > 0.02 && b < 0.98) assert.ok(g > b && b > w, key + ' の目安が特殊能力で動かない: ' + g + ' / ' + b + ' / ' + w);
    }
  }
  assert.ok(upChecked > 0, 'moveUp が出る局面がない');
});

test('E1：目安は、本番の相手（makeOpponent）の試合力の平均と自分の試合力の差から出した勝率に近い（防衛戦・上の王座戦）', () => {
  const N = 1500;
  let checked = 0;
  let worst = 0;
  let withSkills = 0;
  // 地元開催・敵地（E53。M7 の T-721）：町ジムの選手の国内の防衛（home）と、上の王座への挑戦（away）がどちらも標本に入るように、
  // はじめの12人に、町ジムの選手を先頭から8人足す（序列・補正のないジムだけだと、補正の抜けを見つけられない）
  const venues = { home: 0, away: 0, none: 0 };
  const sample = titleChoices.slice(0, 12).concat(titleChoices.slice(12).filter((st) => st.gym.key === 'town').slice(0, 8));
  for (const st of sample) {
    const c = st.career;
    const mode = Dopa.util.find(config.modes, st.mode);
    const view = Dopa.engine.view(st);
    for (const ch of view.choices) {
      if (ch.key !== 'defend' && ch.key !== 'moveUp') continue;
      const kindKey = ch.key === 'defend' ? 'defense' : Dopa.career.titleDef(ch.title).fight;
      const kind = Dopa.fight.kind(kindKey);
      const own = Dopa.fight.ownPower({
        abilities: st.abilities,
        style: st.boxer.style,
        perks: st.perks,
        seniorBonus: st.seniorBonus,
        zoneActive: false,
        shift: st.boxer.shift,
        rounds: kind.rounds,
        big: !!kind.big,
      }).value;
      const rng = Dopa.rng.create(4242);
      let sum = 0;
      for (let i = 0; i < N; i += 1) {
        sum += Dopa.fight.makeOpponent(rng, {
          kindKey,
          weightClass: st.boxer.weightClass,
          titleKey: ch.key === 'defend' ? c.title : ch.title,
          defenses: c.defenses,
          ranked: c.ranked,
          rankPos: c.rankPos,
          gymKey: st.gym.key,
          gymRank: st.gym.rank,
          shift: st.boxer.shift,
          mode,
        }).power;
      }
      // M6（D-149 (2)・D-150・D-151 (1)）：下馬評・目安は、自分の試合力に「持っている必殺技の数 × 係数」を足して出す
      // （カードの戦力の数と試合を回す値には足さない）。係数は config.fight.oddsPerSkill
      const skills = (st.boxer.skills || []).length;
      const expected = Dopa.util.logistic(own + skills * config.fight.oddsPerSkill - sum / N, config.fight.logisticScale);
      worst = Math.max(worst, Math.abs(expected - ch.chance));
      checked += 1;
      // 画面の言葉（venue）が、本番の相手に入る補正と合う：町の国内は地元開催、町の環太平洋・世界は敵地、ほかのジムは null
      const at = ch.key === 'defend' ? c.title : ch.title;
      const want = st.gym.key !== 'town' ? null : at === 'domestic' ? 'home' : 'away';
      assert.strictEqual(ch.venue ? ch.venue.key : null, want, st.gym.key + ' ' + at + ' の venue');
      venues[want || 'none'] += 1;
      if (skills > 0) {
        // 技の分が入っている（足さない勝率とは違う）
        const plainChance = Dopa.util.logistic(own - sum / N, config.fight.logisticScale);
        if (plainChance > 0.05 && plainChance < 0.95) {
          assert.ok(ch.chance > plainChance + 0.005, '技を持っているのに目安が技の分だけ上がっていない: ' + ch.chance + ' / ' + plainChance);
          withSkills += 1;
        }
      }
    }
  }
  assert.ok(checked >= 12, '確かめた目安が少ない: ' + checked);
  assert.ok(config.fight.oddsPerSkill > 0, '下馬評の技の係数がない');
  assert.ok(venues.home >= 3 && venues.away >= 3 && venues.none >= 3, '地元開催・敵地・ふつうのどれかの標本が少ない: ' + JSON.stringify(venues));
  assert.ok(withSkills > 0, '必殺技を持つ選手の目安を確かめられていない');
  // ゆらぎ（opponentJitter）は左右対称なので、平均は基準に収まる。標本のばらつきぶんだけ許す
  assert.ok(worst < 0.02, '目安と本番の相手から出した勝率が離れている: ' + worst);
});

test('E5：どの候補の名前も、名前の整え方（cleanName）で変わらず、候補を一巡しても重ならない', () => {
  const max = config.create.nameMaxLength;
  const candidates = Dopa.boxer.nameCandidates();
  assert.ok(candidates.length >= 100, '候補が少ない: ' + candidates.length);
  for (const name of candidates) {
    assert.ok(Array.from(name).length <= max, name);
    assert.strictEqual(Dopa.boxer.cleanName(name, Dopa.rng.create(1)), name, '整えると変わる名前: ' + name);
  }
  for (const seed of [1, 2, 3, 99, 20260101]) {
    const seen = new Set();
    for (let n = 0; n < candidates.length; n += 1) seen.add(Dopa.engine.suggestName({ seed }, n));
    assert.strictEqual(seen.size, candidates.length, '一巡で重なる名前がある（seed=' + seed + '）');
    // 一巡のあとも同じ並びに戻る
    assert.strictEqual(Dopa.engine.suggestName({ seed }, candidates.length), Dopa.engine.suggestName({ seed }, 0));
  }
  // 最初の名前が、シードごとに散らばる（毎回同じ名前から始まらない）
  const firsts = new Set();
  for (let seed = 1; seed <= 100; seed += 1) firsts.add(Dopa.engine.suggestName({ seed }, 0));
  assert.ok(firsts.size >= 30, '最初の名前が偏っている: ' + firsts.size);
});

test('E5：おまかせの名前で createBoxer した選手が、そのまま同じ名前で作られる', () => {
  for (let seed = 1; seed <= 30; seed += 1) {
    let st = Dopa.engine.create({ seed });
    st = Dopa.engine.apply(st, { type: 'chooseMode', mode: 'normal' }).state;
    const name = Dopa.engine.suggestName(st, seed);
    const made = Dopa.engine.apply(st, { type: 'createBoxer', name, style: 'boxer' });
    assert.ok(!made.events.some((e) => e.type === 'rejected'));
    assert.strictEqual(made.state.boxer.name, name);
  }
});
