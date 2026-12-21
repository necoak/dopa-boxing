'use strict';
// 必殺技を覚える（M6 の T-605）。Dopa.skill。
// 企画書10.5節「必殺技」。docs/api.md 6節 skillGained、7節 M6-7。D-144 (6)「系統に合わせた確率」。
// 試合の中の発動と効き方は bout.js（M6 の T-604a）。ここは覚える抽選と、view・結果カードの形だけ。
// 乱数は本の乱数（state.rng）から引かない。シードと期の数から作る別の流れで引く（指紋の決まり d）。
// 数はすべて config.skills の learn と config.skillLearn。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});

  const skill = {};

  const cfg = () => Dopa.config;

  skill.get = function (key) {
    return Dopa.util.find(cfg().skills, key);
  };

  skill.lineLabel = function (line) {
    const def = Dopa.util.find(cfg().skillLines, line);
    return def ? def.label : '';
  };

  // 持っている技のキー（覚えた順）。古い state にはないので、ないときは []
  skill.keysOf = function (st) {
    return (st && st.boxer && Array.isArray(st.boxer.skills) ? st.boxer.skills : []).slice();
  };

  // 保存の記録・古い記録の技のキー（docs/api.md 7節 M6-7・8節）。ないか形が違えば []。知らないキーは落とす
  skill.keysOfRecord = function (row) {
    if (!row || !Array.isArray(row.skills)) return [];
    return row.skills.filter((key) => typeof key === 'string' && !!skill.get(key));
  };

  // view.skills の1行（docs/api.md 7節 E42）
  skill.viewOf = function (key) {
    const def = skill.get(key);
    if (!def) return { key, label: key, line: null, lineLabel: '', note: '' };
    return { key, label: def.label, line: def.line, lineLabel: skill.lineLabel(def.line), note: def.note || '' };
  };

  // 覚える抽選の別の流れ（シードと期の数から作る。state に乱数の位置を足さない）
  skill.rngFor = function (seed, term) {
    const salt = cfg().skillLearn.salt;
    return Dopa.rng.create(Dopa.rng.toSeed(Dopa.rng.toSeed(seed) + ':' + salt + ':' + term));
  };

  // 元の能力の値（画面と同じ切り捨て。2つなら低い方）と、その能力の帯の係数
  function sourceOf(st, learn) {
    let key = null;
    let value = Infinity;
    for (const k of learn.abilities || []) {
      const v = Dopa.util.show(st.abilities[k] || 0);
      if (v < value) {
        value = v;
        key = k;
      }
    }
    if (key === null) return null;
    const band = Dopa.boxer.bandOf(st.boxer.style, key);
    const rate = cfg().skillLearn.bandRates[band];
    return { key, value, band: rate === undefined ? 1 : rate };
  }

  // 能力の項 ＝ atMin ＋ (能力 − 下限) × perPoint（上限 max）。下限より下なら 0（候補にならない）
  function abilityTerm(value, min) {
    if (value < min) return 0;
    const t = cfg().skillLearn.abilityTerm;
    return Math.min(t.max, t.atMin + (value - min) * t.perPoint);
  }

  // 攻撃・守りの技1つの重み（帯の係数 × 能力の項）。候補にならなければ 0
  function scoreOf(st, def) {
    const src = sourceOf(st, def.learn || {});
    if (!src) return 0;
    return src.band * abilityTerm(src.value, def.learn.min);
  }

  // その期のメンタルの出来事（docs/api.md 7節 M6-7）。fight は runProFight の結果のキー（試合がなければ null）、
  // prevResult はその試合の前のプロの試合の結果のキー。勧告を断ったことは state.career.skillEvents に控えてある
  skill.eventsOf = function (st, fight, prevResult) {
    const learn = cfg().skillLearn;
    const out = [];
    const won = !!fight && /Win$/.test(fight);
    if (won && st.career.streak === learn.streakAt) out.push('streak');
    if (won && prevResult && learn.koLosses.indexOf(prevResult) >= 0) out.push('koComeback');
    for (const e of st.career.skillEvents || []) if (out.indexOf(e) < 0) out.push(e);
    return out;
  };

  // 引退勧告を断ったことを控える（次のプロの期の終わりのメンタルの抽選に使う）。
  // 控えはその抽選のあとで消す（state.career.skillEvents は控えがあるあいだだけある）
  skill.noteRefusal = function (st) {
    const list = st.career.skillEvents || [];
    if (list.indexOf('refused') < 0) list.push('refused');
    st.career.skillEvents = list;
  };

  // プロの期の終わりの抽選（engine.runTerm から1期に1回）。系統（config.skillLines の順）ごとに1回。
  // state.boxer.skills を書き換え、覚えた・上がった技を [{ skill, from }] で返す
  skill.draw = function (st, events) {
    const config = cfg();
    const learn = config.skillLearn;
    const rng = skill.rngFor(st.seed, st.term);
    const have = skill.keysOf(st);
    const gained = [];
    for (const lineDef of config.skillLines) {
      const line = lineDef.key;
      const ownedKey = have.find((k) => {
        const d = skill.get(k);
        return d && d.line === line;
      });
      const rate = learn.lineRates[line] || 0;
      if (ownedKey) {
        // 「超」に上がる抽選（持っている技に上の段があり、元の能力が上の段のしきい値以上のとき）
        const up = config.skills.find((d) => d.upgradeOf === ownedKey);
        if (!up) continue;
        const score = scoreOf(st, up);
        if (score <= 0) continue;
        if (rng.chance(rate * learn.upgradeRate * score)) {
          have[have.indexOf(ownedKey)] = up.key;
          gained.push({ skill: up.key, from: ownedKey });
        }
        continue;
      }
      let cands;
      let p;
      if (line === 'mental') {
        cands = config.skills
          .filter((d) => d.line === line && !d.upgradeOf && d.learn && d.learn.event && events.indexOf(d.learn.event) >= 0)
          .map((d) => ({ def: d, w: d.learn.weight }));
        if (!cands.length) continue;
        p = rate;
      } else {
        cands = config.skills
          .filter((d) => d.line === line && !d.upgradeOf && d.learn)
          .map((d) => {
            const sc = scoreOf(st, d);
            return { def: d, sc, w: d.learn.weight * sc };
          })
          .filter((c) => c.sc > 0);
        if (!cands.length) continue;
        p = rate * Math.max.apply(null, cands.map((c) => c.sc));
      }
      if (!rng.chance(p)) continue;
      const got = cands.length === 1 ? cands[0] : rng.weighted(cands, (c) => c.w);
      have.push(got.def.key);
      gained.push({ skill: got.def.key, from: null });
    }
    st.boxer.skills = have;
    return gained;
  };

  // skillGained のイベント（docs/api.md 6節）
  skill.eventOf = function (row) {
    const def = skill.get(row.skill);
    return { type: 'skillGained', skill: row.skill, label: def.label, line: def.line, lineLabel: skill.lineLabel(def.line), from: row.from };
  };

  Dopa.skill = skill;
})(typeof globalThis !== 'undefined' ? globalThis : this);
