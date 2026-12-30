'use strict';
// M7 の回13i（qa）：ジムの作り直し（T-721）・受け直しの期の言葉（T-727）・先輩の候補の能力（T-724）・移籍の誘い（T-730）の独立な検査。
// docs/decisions.md の D-195・D-198・D-200 と docs/api.md 7節 E53〜E58 の文から期待値を決める。ジムの倍率・補正の数はこのファイルに書く
// （config を期待値にしない）。エンジンは Dopa.engine.apply の操作だけで動かす。tests/engine/ の検査とはシード（6001〜）と方針を変えてある。
//
// 確かめること：
//  1. 通しプレイの全部の手で：例外・行き止まり・はじかれる操作がない、序列は金満ジムだけ、venue は町ジムの王座戦・防衛戦だけ、
//     高校を出たあとの呼び方と級（高4 以上の字が view・イベント・結果・保存のどこにもない）、移籍の誘いの条件、先輩の候補の能力
//  2. 地元開催・敵地の数（国内 −2.5・環太平洋 +0.5・世界 +1.5）が、本番の相手と勝率の目安に1回ずつ入る

const test = require('node:test');
const assert = require('node:assert');
const { loadEngine } = require('../helpers/engine.js');

const Dopa = loadEngine();
const config = Dopa.config;
const J = (value) => JSON.stringify(value);
const copy = (value) => JSON.parse(J(value));
const MODES = ['normal', 'veryEasy'];
const FROM = 6001;
const TO = 6130;

const LATE_SCHOOL = /高\s*(?:[4-9]|[1-9]\d)/; // 「高4」以上
const ABILITIES = ['power', 'speed', 'technique', 'defense', 'stamina', 'toughness', 'recovery'];
const TITLE_OF = { titleDomestic: 'domestic', titlePacific: 'pacific', titleWorld: 'world' };
const TOWN = { domestic: -2.5, pacific: 0.5, world: 1.5 }; // D-195 (1)

// ふだんの練習の倍率（D-195 (1)・企画書6節。出稽古は 大当たり18%・1.9倍、ふつう45%・1.0倍、外れ37%・0.55倍 の平均）
const MARGIN = 0.05;
const rateNow = (gym, st) => {
  if (gym.key === 'town') return 1.1;
  if (gym.key === 'science') return 1.17;
  if (gym.key === 'nomad') return 0.18 * 1.9 + 0.45 + 0.37 * 0.55;
  if (gym.key === 'rich') return { ace: 1.4, second: 1.2, buried: 1.0 }[gym.rank];
  return Math.min(1.9, Math.max(0.75, 1 + (st.abilities.recovery - 25) * 0.021)); // 根性ジムは回復力しだい
};
// 金満ジムに誘われたときの見込み（エース・二番手・埋もれの重み付き平均）
const richOffer = (st) => {
  const at = ['rich', Dopa.util.total(st.abilities), Dopa.career.stageOf(st)];
  const ace = Dopa.gym.aceChance(...at);
  const second = Dopa.gym.secondOrBetterChance(...at) - ace;
  return { ace, rate: 1.4 * ace + 1.2 * second + 1.0 * (1 - ace - second) };
};

// 期の番号から決まる呼び方（企画書「年表」：高1春から1期＝半年。高校は6期。そのあとは年齢）
const labelOf = (term) => (term < 6 ? '高' + (1 + Math.floor(term / 2)) : 16 + Math.floor(term / 2) + '歳 ') + (term % 2 ? '秋' : '春');

let cache = null;
function collect() {
  if (cache) return cache;
  const s = { steps: 0, plays: 0, announce: 0, home: 0, away: 0, offers: {}, retake: {}, failed: 0, seniors: 0, old: 0, setup: [], bad: [] };
  const bad = (name, where, value) => s.bad.push(name + '：' + where + ' ' + J(value === undefined ? null : value));
  const words = (value, where) => {
    const hit = LATE_SCHOOL.exec(J(value));
    if (hit) bad('「高4」以上の字', where, hit[0]);
  };
  const book = []; // 前のプレイで残った選手（先輩の候補になる）
  for (const mode of MODES) {
    for (let seed = FROM; seed <= TO; seed += 1) {
      s.plays += 1;
      const pick = Dopa.rng.create((seed * 40503 + 7) >>> 0);
      const saved = copy(book.slice(-6));
      if (seed % 3 === 0 && saved.length >= 3) {
        // 古い保存データ：必殺技の項目がない・前のモードの名前・能力が1つ欠けている・能力が100を越えている
        delete saved[0].skills;
        saved[1].mode = 'easy';
        delete saved[1].abilities.recovery;
        saved[2].abilities.power = 140.7;
        s.old += 1;
      }
      let st = Dopa.engine.create({ seed, mode, saved });
      const retakeTerms = new Set();
      let steps = 0;
      while (st.phase !== 'result') {
        const where = mode + ':' + seed + ' ' + st.phase + ' 期' + st.term;
        steps += 1;
        s.steps += 1;
        if (steps > 4000) throw new Error('終わらない ' + where);
        const v = Dopa.engine.view(st);
        words(v, where);
        const acts = Dopa.engine.actions(st).filter((a) => a.type !== 'back' && a.type !== 'quit');
        if (!acts.length) throw new Error('行き止まり ' + where);

        if (st.phase === 'gym') {
          for (const c of v.choices) {
            const ranked = c.key === 'rich';
            if ((c.aceChance !== null) !== ranked || (c.secondChance !== null) !== ranked || !!c.titleCall.buried !== ranked) bad('候補の序列', where, c.key);
          }
        }
        if (st.phase === 'seniors') {
          for (const c of v.choices) {
            const from = saved.find((r) => r.id === c.id);
            s.seniors += 1;
            const want = ABILITIES.map((key) => {
              const value = Math.max(0, Math.min(100, Math.floor(from.abilities[key] || 0)));
              return { key, value, rank: Dopa.util.rankOf(value) };
            });
            if (J(c.abilities.map(({ key, value, rank }) => ({ key, value, rank }))) !== J(want)) bad('先輩の能力', where, c.abilities);
          }
        }
        if (st.career && st.gym) {
          if (st.gym.key !== 'rich' && (v.gym.rank !== null || st.phase === 'rankAnnounce')) bad('金満ジムのほかに序列', where, st.gym);
          if (st.phase === 'rankAnnounce') s.announce += 1;
          // 呼び方と級
          if (v.boxer.label !== labelOf(st.term)) bad('期の呼び方', where, v.boxer.label);
          if (st.career.classKey === 'highschool') {
            const want = st.term < 6 ? '高校' : '練習生';
            if (v.career.classLabel !== want || v.goal.ladder[0].label !== want) bad('級の呼び方', where, [v.career.classLabel, v.goal.ladder[0].label]);
            if (st.phase === 'term' && v.condition.noFight === 'retake') retakeTerms.add(st.term);
          } else if (v.career.classLabel === '高校' || v.goal.ladder[0].label !== '高校') bad('プロの級の呼び方', where, v.career.classLabel);
          // 地元開催・敵地
          if (v.nextFight) {
            const title = v.nextFight.kind === 'defense' ? st.career.title : TITLE_OF[v.nextFight.kind];
            const want = st.gym.key === 'town' && title ? (title === 'domestic' ? 'home' : 'away') : null;
            if ((v.nextFight.venue ? v.nextFight.venue.key : null) !== want) bad('venue', where, v.nextFight);
            if (want) s[want] += 1;
          }
        }
        if (st.phase === 'transfer') {
          const cur = v.current;
          const pair = st.gym.key + '→' + cur.gym;
          s.offers[pair] = (s.offers[pair] || 0) + 1;
          const now = rateNow(st.gym, st);
          const offer = cur.gym === 'rich' ? richOffer(st) : { ace: 1, rate: rateNow({ key: cur.gym }, st) };
          if (!(offer.rate > now + MARGIN)) bad('練習が伸びない誘い', where, [pair, now, offer.rate]);
          if (offer.ace < 0.5) bad('エースの見込みが5割に届かない金満の誘い', where, offer);
          if (st.gym.rank === 'ace') bad('金満のエースへの誘い', where, pair);
        }

        let action = acts[pick.int(acts.length)];
        if (st.phase === 'mode') action = { type: 'chooseMode', mode };
        else if (st.phase === 'advice') action = { type: 'answer', yes: pick.int(3) === 0 };
        else if (st.phase === 'proTest' && acts.some((a) => a.type === 'answer')) action = { type: 'answer', yes: true };
        const out = Dopa.engine.apply(st, action);
        if (out.events.some((e) => e.type === 'rejected')) bad('はじかれた', where, action);
        words(out.events, where);
        // 次の期に王座戦・防衛戦が来る手（2 が使う）
        const next = out.state.phase === 'term' && !st.nextBout && out.state.nextBout && out.state.nextBout.opponent ? Dopa.career.fightKindFor(out.state) : null;
        const at = next === 'defense' ? out.state.career.title : TITLE_OF[next];
        if (at && out.state.gym.key === 'town') s.setup.push({ st, action, at, where });
        if (st.phase === 'titleChoice' && st.gym.key === 'town') s.setup.push({ st, choice: true, where });
        st = out.state;
      }
      const where = mode + ':' + seed + ' 引退';
      s.retake[retakeTerms.size] = (s.retake[retakeTerms.size] || 0) + 1;
      if (st.ending === 'proTestFailed') s.failed += 1;
      words(Dopa.engine.view(st), where);
      const record = Dopa.save.toRecord(st);
      if (record) {
        words(record, where);
        const back = Dopa.save.parse(Dopa.save.serialize([record]));
        if (back.broken || J(back.records) !== J([record])) bad('保存して読むと変わる', where);
        book.push(record);
      }
    }
  }
  cache = s;
  return s;
}

test('T-721・T-724・T-727・T-730：通しプレイの全部の手で、序列・地元と敵地・期の呼び方・移籍の誘い・先輩の能力が決まりどおり（130シード×2モード）', () => {
  const s = collect();
  assert.deepStrictEqual(s.bad.slice(0, 10), [], s.bad.length + '件');
  // 空振りしていない
  const offers = Object.values(s.offers).reduce((a, b) => a + b, 0);
  assert.ok(s.steps > 8000 && s.announce > 50 && s.home > 50 && s.away > 20, J([s.steps, s.announce, s.home, s.away]));
  assert.ok(offers > 60 && Object.keys(s.offers).length >= 6, J(s.offers));
  assert.ok(s.seniors > 500 && s.old > 50, J([s.seniors, s.old]));
  // 受け直しを1回・2回した人と、3回目に落ちた人
  assert.ok(s.retake[1] >= 1 && Object.keys(s.retake).some((n) => n >= 2) && s.failed >= 1, J([s.retake, s.failed]));
});

test('T-721：町ジムの補正（国内 −2.5・環太平洋 +0.5・世界 +1.5）は、本番の相手と勝率の目安に1回ずつ入る（補正をなくした写しと比べる）', () => {
  const plain = loadEngine();
  delete plain.config.gyms.find((g) => g.key === 'town').titleVenue;
  const seen = { bout: {}, choice: {} };
  const count = (where, key) => (seen[where][key] = (seen[where][key] || 0) + 1);
  const logit = (p) => Math.log(p / (1 - p)) * config.fight.logisticScale;
  for (const { st, action, at, choice, where } of collect().setup) {
    if (choice) {
      // 王者の選択の目安（下馬評）。小数3桁に丸めた値なので、2割〜8割の所だけを見る
      const a = plain.engine.view(copy(st)).choices;
      for (const c of Dopa.engine.view(st).choices.filter((x) => x.key === 'defend' || x.key === 'moveUp')) {
        const title = c.key === 'defend' ? st.career.title : c.title;
        const p = a.find((x) => x.key === c.key).chance;
        if (p < 0.2 || p > 0.8 || c.chance < 0.2 || c.chance > 0.8) continue;
        assert.ok(Math.abs(logit(p) - logit(c.chance) - TOWN[title]) < 0.1, where + ' ' + title + ' の目安の差 ' + (logit(p) - logit(c.chance)));
        count('choice', title);
      }
      continue;
    }
    const real = Dopa.engine.apply(st, action).state;
    const without = plain.engine.apply(copy(st), copy(action)).state;
    assert.strictEqual(real.rng, without.rng, where + ' 乱数の位置');
    assert.strictEqual(real.nextBout.opponent.name, without.nextBout.opponent.name, where);
    const diff = real.nextBout.opponent.power - without.nextBout.opponent.power;
    assert.ok(Math.abs(diff - TOWN[at]) < 1e-9, where + ' ' + at + ' の相手の差 ' + diff);
    // その相手が、そのまま本番のリングに上がる（始めるときに、もう一度足さない）
    const v = Dopa.engine.view(real).nextFight.card.opponent.power;
    const events = Dopa.engine.apply(real, { type: 'spin' }).events;
    const started = events.find((e) => e.type === 'fightStarted');
    const rounds = (list) => J(list.filter((e) => e.type === 'fightRound' || (e.type === 'fightResult' && e.result)));
    assert.strictEqual(rounds(events), rounds(plain.engine.apply(copy(real), { type: 'spin' }).events), where + ' 試合を始めるときに、もう一度補正が入っている');
    assert.strictEqual(v, Math.round(real.nextBout.opponent.power), where);
    assert.strictEqual(started.card.opponent.power, v, where);
    count('bout', at);
  }
  for (const where of ['bout', 'choice']) for (const key of ['domestic', 'pacific']) assert.ok(seen[where][key] >= 5, where + ' ' + key + ' の標本が少ない ' + J(seen));
  assert.ok(seen.bout.world >= 1, '世界王座の標本がない ' + J(seen));
});
