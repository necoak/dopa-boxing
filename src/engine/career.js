'use strict';
// キャリア（T-108・T-109・T-111）。Dopa.career。
// 企画書「キャリアの進み方」（級と昇格／ランキング／王座／防衛と、王座を獲ったあとの選択／引退）。
// 年齢で打ち切らない（D-003）。引退の形は5つ（勇退・勧告・自分でやめる・ドクターストップ・年齢上限）。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});

  const career = {};

  // 期（0 始まり）→ 年齢。1期＝半年（D-012）
  career.ageOf = function (term) {
    const cfg = Dopa.config.career;
    return cfg.startAge + Math.floor(term / cfg.termsPerYear);
  };

  career.isSpring = function (term) {
    return term % Dopa.config.career.termsPerYear === 0;
  };

  // 期の呼び方の組み立て（下の termLabel と termLabelOf が使う。言い方はここ1か所で作る）。
  // highschool が真なら「高{年}{季}」、偽なら「{年齢}歳 {季}」
  function buildTermLabel(term, highschool) {
    const cfg = Dopa.config.career;
    const season = career.isSpring(term) ? '春' : '秋';
    if (highschool) {
      const year = Math.floor(term / cfg.termsPerYear) + 1;
      return '高' + year + season;
    }
    return career.ageOf(term) + '歳 ' + season;
  }

  // 期の呼び方（画面に出す短い名前。view.boxer.label）。高校かどうかは級で決める
  career.termLabel = function (st) {
    return buildTermLabel(st.term, st.career.classKey === 'highschool');
  };

  // 期の番号だけから作る期の呼び方（docs/api.md 7節 E28。T-307）。結果カードと保存の記録の
  // 履歴の行（rankHistory・fights・injuries）の termLabel。高校かどうかは期の番号で決める
  // （term < config.career.highschoolTerms）ので、局面 proTest の期（高校の最後の期のあと）は年齢の呼び方になる。
  // プロの期では termLabel(st) と同じ文字。state も乱数も使わない
  career.termLabelOf = function (term) {
    return buildTermLabel(term, term < Dopa.config.career.highschoolTerms);
  };

  // 段階（成長型・序列の基準・引退勧告の基準に使う）
  career.stageOf = function (st) {
    if (st.career.classKey === 'highschool') return 'highschool';
    if (st.career.ranked || st.career.title) return 'ranked';
    if (st.career.classKey === 'a') return 'a';
    return 'cb';
  };

  // 計測の物差しの段階（高校 / C級・B級 / A級以降）
  career.metricStageOf = function (st) {
    const stage = career.stageOf(st);
    if (stage === 'highschool') return 'highschool';
    if (stage === 'cb') return 'cb';
    return 'a';
  };

  career.classDef = function (classKey) {
    return Dopa.util.find(Dopa.config.career.classes, classKey);
  };

  career.titleDef = function (key) {
    return Dopa.util.find(Dopa.config.career.titles, key);
  };

  // 評価（企画書「総合と評価」の「評価」）
  career.evaluation = function (st) {
    const cfg = Dopa.config.career.evaluation;
    const abilities = st.abilities;
    const base =
      Dopa.util.total(abilities) * cfg.averageWeight + Dopa.util.topAverage(abilities, cfg.topCount) * cfg.topWeight;
    const rec = st.career.record;
    const raw =
      rec.w * cfg.perWin +
      rec.ko * cfg.perKoWin +
      st.career.streak * cfg.perStreak +
      rec.l * cfg.perLoss +
      st.career.amaEvaluation * cfg.perAmateurStage;
    const record = Dopa.util.clamp(raw, cfg.recordFloor, cfg.recordCap);
    const gymDef = Dopa.gym.get(st.gym.key);
    return base + record + gymDef.evaluation + Dopa.perk.evaluationOf(st.perks) + Dopa.perk.evaluationExtra(st.perks);
  };

  // その期の試合の種類。試合がない期は null（呼ぶ側が決める）
  career.fightKindFor = function (st) {
    if (st.career.classKey === 'highschool') return 'amaLocal'; // アマはトーナメント（Dopa.fight.amateurTournament）
    if (st.career.nextFight) return st.career.nextFight;
    // 王座を持っていれば防衛戦（T-501。PO の決定 D-135 (1)(a)）。前は `st.career.title && st.career.defendChosen` で、
    // 王座を獲った期に30歳を過ぎた王者への勧告が出て titleChoice が積まれず、勧告を断ると defendChosen が false のまま
    // 王座の懸からない試合（rankingBout）を戦う道があった（docs/api.md 4節のずれ）。defendChosen は state に残すが、
    // 試合の種類には効かない
    if (st.career.title) return 'defense';
    if (st.career.ranked) return 'rankingBout';
    return career.classDef(st.career.classKey).fight;
  };

  // 昇格の判定（企画書「級と昇格」）
  career.promotion = function (st) {
    const c = st.career;
    if (c.classKey === 'highschool' || c.ranked || c.title) return null;
    const def = career.classDef(c.classKey);
    if (!def || !def.promote) return null;
    const p = def.promote;
    let ok = false;
    if (p.wins !== undefined && c.classWins >= p.wins) ok = true;
    if (p.koWins !== undefined && c.classKoWins >= p.koWins) ok = true;
    if (p.evaluation !== undefined && career.evaluation(st) >= p.evaluation) ok = true;
    if (!ok) return null;
    const classes = Dopa.config.career.classes;
    const i = classes.findIndex((x) => x.key === c.classKey);
    const next = classes[i + 1];
    return next ? { from: c.classKey, to: next.key } : null;
  };

  // ランカー入りの判定（企画書「級と昇格」）
  career.rankedEntry = function (st) {
    const c = st.career;
    if (c.ranked || c.title || c.classKey !== 'a') return false;
    const cfg = Dopa.config.career.rankedEntry;
    if (career.evaluation(st) < cfg.evaluation) return false;
    const last = c.lastResults.slice(-cfg.noLossInLast);
    for (const key of last) {
      const def = Dopa.fight.result(key);
      if (def && def.rankDelta < 0) return false;
    }
    return true;
  };

  // 再起戦のあいだか（docs/api.md 7節 M6-6。M6 の T-604b）。王座戦（挑戦）に負けたあと、config.career.comebackWins の数だけ
  // プロの試合に勝つまで。古い state には comebackLeft がないので 0 と読む
  career.inComeback = function (st) {
    return (st.career.comebackLeft || 0) > 0;
  };

  // 王座挑戦の抽選の確率（企画書「ランキング」）。再起戦のあいだは 0（抽選しない。M6 の T-604b）
  career.challengeChance = function (st) {
    if (career.inComeback(st)) return 0;
    return baseChallengeChance(st);
  };

  // 再起戦を見ない挑戦の声の確率。続けた場合の見込み（titleHopeChance）は、再起戦のあいだもこちらで測る
  // （再起戦は1勝で明けるので、そのあいだだけ見込みが細いと言い切らない）
  function baseChallengeChance(st) {
    const cfg = Dopa.config.career.ranking;
    const c = st.career;
    if (!c.ranked || c.title || c.nextFight) return 0;
    if (c.rankPos <= 0 || c.rankPos > cfg.challengeFrom) return 0;
    return callChance(st, c.rankPos === cfg.top ? cfg.challengeRateAtTop : cfg.challengeRate, st.gym.key, st.gym.rank);
  }

  // ジムのマッチメイクの強さに、ジム内の序列（上位から優先的に組まれる。D-039）と特殊能力の倍率をかける
  function callChance(st, base, gymKey, rank) {
    return Dopa.util.clamp(base * Dopa.gym.matchmakingRate(gymKey, rank) * Dopa.perk.matchmakingRate(st.perks), 0, 1);
  }

  // そのジム・その序列（なければ null）で2〜3位にいるときの、1期に声がかかる確率（docs/api.md 7節 E50 の「2〜3位の値」。
  // M7 の T-706）。いまの順位と再起戦は見ない
  career.zoneCallChance = function (st, gymKey, rank) {
    return callChance(st, Dopa.config.career.ranking.challengeRate, gymKey, rank);
  };

  // 上の帯に出す「王座までの距離」（企画書 U9。確率の目安で言い、ラインと内部の点数は出さない）
  career.progress = function (st) {
    const cfg = Dopa.config.career.ranking;
    const c = st.career;
    let stage;
    if (c.title) stage = '王者';
    else if (c.nextFight) stage = cfg.stages[3];
    else if (c.ranked && c.rankPos > 0 && c.rankPos <= cfg.challengeFrom) stage = cfg.stages[2];
    else if (c.ranked) stage = cfg.stages[1];
    else stage = cfg.stages[0];
    let nextGoal = null;
    if (c.title) nextGoal = career.titleDef(c.title).next ? career.titleDef(career.titleDef(c.title).next).label : '防衛';
    else if (c.ranked) nextGoal = career.titleDef(c.targetTitle).label;
    else if (c.classKey === 'highschool') nextGoal = 'プロテスト';
    else if (c.classKey === 'a') nextGoal = '国内ランカー';
    else nextGoal = career.classDef(c.classKey) ? '昇格' : null;
    return { stage, nextGoal, chance: Dopa.util.round(career.challengeChance(st), 3) };
  };

  // 勇退できるか（企画書「防衛と、王座を獲ったあとの選択」。D-003・D-015）：王座を一度でも獲った
  // かつ（28歳以上 または 通算の防衛3回以上）。いま王座を持っているかは見ない（T-522。D-182 (1)・D-184 (1)）。
  // 呼ぶ所のうち、titleChoice の出る期・選択肢・view.choices・Dopa.outlook・Dopa.sim の方針は王座を持っている間だけ
  // 通る。元王者が勇退になるのは、自分でやめる（quit）とふつうの勧告を受ける（answer yes）ときだけ（engine.js）
  career.canHonorablyRetire = function (st) {
    const cfg = Dopa.config.career.honorableRetire;
    if (st.career.bestTitle === 'none' || st.career.bestTitle === 'ranked') return false;
    return career.ageOf(st.term) >= cfg.minAge || st.career.defenses >= cfg.minDefenses;
  };

  // 自分でやめられるか（企画書「引退」：ランカー以降、または負けた期の終わり）
  career.canQuit = function (st) {
    if (st.career.classKey === 'highschool') return false;
    if (st.career.ranked || st.career.title) return true;
    const last = st.career.lastResults[st.career.lastResults.length - 1];
    if (!last) return false;
    const def = Dopa.fight.result(last);
    return !!def && def.rankDelta < 0;
  };

  // 引退勧告の条件（企画書「トレーナーからの引退勧告」）。当てはまった条件のキーを返す。
  // 王座を保持している間は勧告されない
  career.adviceReasons = function (st, mode) {
    if (st.career.title) return [];
    if (st.career.classKey === 'highschool') return [];
    const conds = Dopa.util.keyed(Dopa.config.career.advice.conditions);
    const age = career.ageOf(st.term);
    const out = [];

    const base = Dopa.config.career.adviceEvaluationBase[career.stageOf(st)];
    if (st.career.lossStreak >= mode.adviceLosingStreak && career.evaluation(st) < base) out.push('losingStreak'); // 連敗の数はモードごと（D-149 (4)）
    if (age >= conds.noWin.age + mode.adviceAgeOffset && st.career.noWinTerms >= mode.adviceNoWinTerms) out.push('noWin');
    if (age >= conds.oldNoTitle.age + mode.adviceAgeOffset) out.push('oldNoTitle');
    if (st.peakTotal - Dopa.util.total(st.abilities) >= conds.declined.dropFromPeak) out.push('declined');
    return out;
  };

  // 30歳を過ぎた王者への引退勧告（ユーザーの決定、2026-12-08）。
  // ふつうの勧告は王座を保持している間は出ないが、これは王者にだけ出る
  career.championAdviceDue = function (st, mode) {
    const cfg = Dopa.config.career.championAdvice;
    if (!cfg || !st.career.title) return false;
    return career.ageOf(st.term) >= cfg.age + mode.adviceAgeOffset;
  };

  // 続けた場合に王座に届く見込みの目安（勧告の画面に出す。企画書 V8）
  career.titleHopeChance = function (st, mode) {
    const c = st.career;
    if (c.title) return 1;
    if (!c.ranked) {
      // ランカーにも届いていないなら、評価の差から粗く見る
      const need = Dopa.config.career.rankedEntry.evaluation;
      return Dopa.util.round(Dopa.util.logistic(career.evaluation(st) - need, Dopa.config.fight.logisticScale) * 0.3, 3);
    }
    const challenge = baseChallengeChance(st);
    const titleKind = career.titleDef(c.targetTitle).fight;
    const kind = Dopa.fight.kind(titleKind);
    const wc = Dopa.weight.get(st.boxer.weightClass);
    const wall = wc[career.titleDef(c.targetTitle).wall];
    const own = Dopa.fight.ownPower({
      abilities: st.abilities,
      style: st.boxer.style,
      perks: st.perks,
      seniorBonus: st.seniorBonus,
      zoneActive: false,
      shift: st.boxer.shift,
      rounds: kind.rounds,
      big: true,
    }).value;
    // モードの補正（Dopa.fight.modeOffset。M6 の T-604b）と、地元開催・敵地（Dopa.fight.venueOffset。M7 の T-721）は本番の試合と同じ口
    const offset = Dopa.fight.modeOffset(mode, titleKind) + Dopa.fight.venueOffset(st.gym.key, titleKind);
    const win = Dopa.util.logistic(own - (kind.opponent + wall + offset), Dopa.config.fight.logisticScale);
    return Dopa.util.round(Math.max(challenge, 0.01) * win, 3);
  };

  Dopa.career = career;
})(typeof globalThis !== 'undefined' ? globalThis : this);
