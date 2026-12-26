'use strict';
// 状態と操作（T-101 と M1 全体）。Dopa.engine。
// docs/api.md 3〜7節の約束どおりに、状態と操作を受け取って新しい状態とイベントを返す。
//
// - apply は渡された state を書き換えない（入口で深いコピーを取る）
// - 出せない操作は例外を投げず { type: 'rejected', reason } を返す
// - 乱数はシード付き。state.rng は 32bit の整数1つ（JSON にできる）
// - 1期＝1タップ。spin 1回で 練習 → 試合 → 怪我 まで進む（docs/api.md 5節）
// - 止まる画面は state.queue（待ち行列）に積む。何も起きなかった節目は積まない（企画書 V3）

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});

  const engine = {};

  const LICENSE_ORDER = [null, 'testExempt', 'classB', 'classA'];
  const TITLE_ORDER = ['none', 'ranked', 'domestic', 'pacific', 'world'];

  function cfg() {
    return Dopa.config;
  }

  function modeOf(st) {
    return Dopa.util.find(cfg().modes, Dopa.util.resolveMode(st.mode)) || cfg().modes[0];
  }

  function u() {
    return Dopa.util;
  }

  function betterLicense(a, b) {
    return LICENSE_ORDER.indexOf(a) >= LICENSE_ORDER.indexOf(b) ? a : b;
  }

  function betterTitle(a, b) {
    return TITLE_ORDER.indexOf(a) >= TITLE_ORDER.indexOf(b) ? a : b;
  }

  function licenseToClass(license) {
    if (license === 'classA') return 'a';
    if (license === 'classB') return 'b';
    return 'c';
  }

  function titleKeyOfFight(fightKey) {
    const def = cfg().career.titles.find((t) => t.fight === fightKey);
    return def ? def.key : null;
  }

  // =========================================================================
  // create
  // =========================================================================
  engine.create = function (options) {
    const o = options || {};
    const config = cfg();
    const seed = o.seed === undefined || o.seed === null ? 1 : o.seed;
    const savedList = Array.isArray(o.saved) ? o.saved.slice() : [];
    const summary = Dopa.save.summary(savedList);

    return {
      version: config.version,
      seed,
      rng: Dopa.rng.toSeed(seed),
      // 'easy'（前の接待）は 'veryEasy' に読み替える（docs/api.md 7節 M6-1）
      mode: Dopa.util.resolveMode(o.mode) || config.modes[0].key,
      phase: 'mode',
      setupHistory: [],
      savedList,
      records: { bestTotal: summary.bestTotal, bestStreak: summary.bestStreak },
      boxer: null,
      abilities: null,
      perks: [],
      peakTotal: 0,
      gym: null,
      gymCandidates: [],
      seniors: [],
      seniorBonus: 0,
      inheritedFrom: {},
      zone: { active: false, terms: 0 },
      term: 0,
      spins: 0,
      pending: emptyPending(),
      career: null,
      queue: [],
      ending: null,
      result: null,
      history: { terms: [], fights: [], injuries: [], inherited: [] },
    };
  };

  function emptyPending() {
    return {
      trainingRate: 1,
      noFight: false,
      handInjury: false,
      classChangeTerm: false,
      transferTerm: false,
      injuryLabel: null,
      // 前の期の怪我の重さ（'light' / 'mid'。T-202 の E4 で足した。view.condition が読む）
      injurySeverity: null,
    };
  }

  function newCareer() {
    return {
      classKey: 'highschool',
      license: null,
      retake: false,
      proTestAttempts: 0,
      nationalWins: 0,
      amaEvaluation: 0,
      ranked: false,
      rankPos: 0,
      rankHistory: [],
      title: null,
      targetTitle: cfg().career.titles[0].key,
      bestTitle: 'none',
      defenses: 0,
      titleWins: 0,
      titleClasses: [],
      firstTitleAge: null,
      defendChosen: false,
      nextFight: null,
      titleChoiceMark: null,
      titleTerms: 0,
      championAdviceMark: null,
      record: { w: 0, l: 0, d: 0, ko: 0, fights: 0 },
      streak: 0,
      bestStreak: 0,
      classWins: 0,
      classKoWins: 0,
      lossStreak: 0,
      noWinTerms: 0,
      lastResults: [],
      refusals: 0,
      winAfterRefusal: false,
      classChanges: 0,
      // 期の終わりの見込み（Dopa.career.titleHopeChance）が config.career.advice.hopelessRate
      // 未満の期が、いま何期続いているか（T-202 の E2 で足した。勧告の言い切りに使う）
      lowHopeTerms: 0,
    };
  }

  // =========================================================================
  // apply
  // =========================================================================
  engine.apply = function (state, action) {
    const st = u().clone(state);
    const events = [];
    const rng = Dopa.rng.create(st.rng);
    handle(st, action || {}, events, rng);
    prepareNextBout(st, rng);
    st.rng = rng.save();
    return { state: st, events };
  };

  // =========================================================================
  // 次の期の試合を前の期の終わりに決める（docs/api.md 7節 M6-6。M6 の T-604b。D-144 (7)(12)）
  // =========================================================================
  // 相手を決める材料（試合の種類・階級・挑む王座・防衛回数・順位・ジム・序列・階級のずれ・モード、
  // 前もって分かっている試合なしの理由）。これが前に決めたときと同じなら引き直さない
  function nextBoutKey(st) {
    const c = st.career;
    const kindKey = Dopa.career.fightKindFor(st);
    return JSON.stringify([
      kindKey,
      st.boxer.weightClass,
      kindKey === 'defense' ? c.title : c.targetTitle,
      c.defenses,
      c.ranked ? c.rankPos : 0,
      st.gym.key,
      st.gym.rank,
      st.boxer.shift || null,
      st.mode,
      knownNoFight(st),
    ]);
  }

  // 期の始めより前に分かっている、プロの期の試合なしの理由（埋もれを除く。runTerm と buildCondition と同じ順）
  function knownNoFight(st) {
    const p = st.pending || {};
    if (st.career.retake) return 'retake';
    if (p.noFight) return 'injury';
    if (p.handInjury) return 'hand';
    return null;
  }

  // engine.apply の最後に1か所だけ呼ぶ。局面が term（スピンを待つ）でプロの期なら、材料が前と違えば（初めてなら）
  // 本の乱数から種を1つ引き、その種から作る子の乱数で、埋もれの試合なし（序列が埋もれのとき。config.gymRank.buried.noFightRate）、
  // 相手（名前・スタイル・ゆらぎ込みの試合力・能力の形）、試合の種を決めて state.nextBout に持つ。
  // term で出せる操作（spin・quit）は材料を変えないので、1期に引くのは1回。スピンの試合はこの相手と種で回す。
  // 局面が term でないとき・高校の期・試合なしが前もって分かっている期は引かない（高校とプロテストまでの乱数は今までと同じ）。
  // 局面が term でなくなったら（スピンのあと・引退）消す
  function prepareNextBout(st, rng) {
    if (st.phase !== 'term' || !st.career || st.ending || st.career.classKey === 'highschool') {
      delete st.nextBout;
      return;
    }
    const key = nextBoutKey(st);
    if (st.nextBout && st.nextBout.key === key) return;
    if (knownNoFight(st)) {
      st.nextBout = { key, seed: null, buried: false, opponent: null };
      return;
    }
    const config = cfg();
    const r = Dopa.rng.create(rng.int(config.fight.boutSeedRange));
    if (st.gym.rank === 'buried' && r.chance(config.gymRank.buried.noFightRate)) {
      st.nextBout = { key, seed: null, buried: true, opponent: null };
      return;
    }
    const kindKey = Dopa.career.fightKindFor(st);
    const kind = Dopa.fight.kind(kindKey);
    const opp = Dopa.fight.makeOpponent(r, {
      kindKey,
      weightClass: st.boxer.weightClass,
      titleKey: kindKey === 'defense' ? st.career.title : st.career.targetTitle,
      defenses: st.career.defenses,
      ranked: st.career.ranked,
      rankPos: st.career.rankPos,
      gymKey: st.gym.key,
      gymRank: st.gym.rank,
      shift: st.boxer.shift,
      mode: modeOf(st),
      // 釣り合う相手（D-149 (1)。M6 の回10b）：相手を決める時点（前の期の終わり）の自分の試合力。ゾーン・相性なし。
      // 重みのある種類（ランキング戦）のときだけ計算する（乱数は引かない）
      ownPower: Dopa.fight.matchedOpponent(kindKey) ? Dopa.outlook.cardOwnPower(st, kindKey, null, false) : undefined,
    });
    const abilities = Dopa.bout.opponentAbilities(r, opp.power, opp.style, kind.rounds);
    st.nextBout = {
      key,
      seed: r.int(config.fight.boutSeedRange),
      buried: false,
      // country は国名か null（docs/api.md 7節 E52。M7 の T-708）。いちばん後ろ
      opponent: { name: opp.name, style: opp.style, power: opp.power, abilities, country: opp.country },
    };
  }

  function reject(events, reason) {
    events.push({ type: 'rejected', reason });
  }

  function snapshot(st) {
    const copy = u().clone(st);
    copy.setupHistory = [];
    return copy;
  }

  function pushSnapshot(st) {
    st.setupHistory.push(snapshot(st));
  }

  function goBack(st, events) {
    const prev = st.setupHistory.pop();
    if (!prev) {
      reject(events, 'noPrevious');
      return;
    }
    const history = st.setupHistory;
    // 一度引いたジムの候補は、戻っても捨てずに持ち越す（docs/api.md 5節 E13。D-060。T-220）
    const gymDraw = st.gymDraw;
    for (const key of Object.keys(st)) delete st[key];
    Object.assign(st, u().clone(prev));
    st.setupHistory = history;
    if (gymDraw) st.gymDraw = gymDraw;
  }

  // 待ち行列の先頭を捨てて、次の画面に進む
  function popQueue(st) {
    st.queue.shift();
    advance(st);
  }

  function advance(st) {
    if (st.ending) {
      st.phase = 'result';
      return;
    }
    st.phase = st.queue.length ? st.queue[0].phase : 'term';
  }

  function enqueue(st, phase, data) {
    st.queue.push({ phase, data: data || {} });
  }

  function front(st) {
    return st.queue.length ? st.queue[0] : null;
  }

  function handle(st, action, events, rng) {
    const type = action.type;
    if (type === 'back') {
      if (st.career) {
        reject(events, 'alreadyStarted');
        return;
      }
      goBack(st, events);
      return;
    }

    switch (st.phase) {
      case 'mode':
        if (type === 'chooseMode') return onChooseMode(st, action, events);
        break;
      case 'create':
        if (type === 'createBoxer') return onCreateBoxer(st, action, events, rng);
        break;
      case 'created':
        if (type === 'next') {
          pushSnapshot(st);
          st.phase = 'weightClass';
          return;
        }
        break;
      case 'weightClass':
        if (type === 'chooseWeightClass') return onChooseWeightClass(st, action, events, rng);
        break;
      case 'seniors':
        if (type === 'chooseSeniors') return onChooseSeniors(st, action, events, rng);
        break;
      case 'gym':
        if (type === 'chooseGym') return onChooseGym(st, action, events, rng);
        break;
      case 'term':
        if (type === 'spin') {
          runTerm(st, events, rng);
          // 天井が分かった印（docs/api.md 7節 E48。T-705）。見直すのはここだけ（runTerm が早く抜ける道も通る）
          Dopa.boxer.noteCeilings(st);
          return;
        }
        if (type === 'quit') {
          if (!Dopa.career.canQuit(st)) {
            reject(events, 'cannotQuit');
            return;
          }
          // 勇退の条件（Dopa.career.canHonorablyRetire。王座の有無を問わない）を満たしていれば勇退（花道）。
          // 判定は操作をかけた時点の state で見る（T-522。D-182 (1)・D-184 (1)）
          retire(st, events, Dopa.career.canHonorablyRetire(st) ? 'honorable' : 'quit');
          return;
        }
        break;
      case 'rankAnnounce':
      case 'promote':
      case 'milestone':
      case 'injury':
        if (type === 'next') return popQueue(st);
        break;
      case 'proTest':
        return onProTest(st, action, events, rng);
      case 'transfer':
        if (type === 'answer') return onTransfer(st, action, events, rng);
        break;
      case 'advice':
        if (type === 'answer') return onAdvice(st, action, events);
        break;
      case 'titleChoice':
        if (type === 'titleAction') return onTitleAction(st, action, events, rng);
        break;
      case 'classChange':
        if (type === 'chooseWeightClass') return onClassChange(st, action, events);
        if (type === 'cancel') return onClassChangeCancel(st);
        break;
      case 'result':
        if (type === 'finish') {
          events.push({ type: 'finished' });
          return;
        }
        break;
      default:
        break;
    }
    reject(events, 'notAllowed');
  }

  // =========================================================================
  // 設定の段階（モード選択 → ジム選択）
  // =========================================================================
  function onChooseMode(st, action, events) {
    // 'easy'（前の接待）は 'veryEasy' として扱う（docs/api.md 7節 M6-1）
    const key = u().resolveMode(action.mode);
    if (!key) {
      reject(events, 'unknownMode');
      return;
    }
    pushSnapshot(st);
    st.mode = key;
    st.phase = 'create';
  }

  function onCreateBoxer(st, action, events, rng) {
    if (!u().find(cfg().styles, action.style)) {
      reject(events, 'unknownStyle');
      return;
    }
    pushSnapshot(st);
    const mode = modeOf(st);
    const rolled = Dopa.boxer.roll(rng, { name: action.name, style: action.style, mode });
    st.boxer = {
      id: 'b' + st.seed + '-' + rng.int(1000000),
      name: rolled.name,
      style: rolled.style,
      height: rolled.height,
      reach: rolled.reach,
      reachKind: rolled.reachKind,
      fitClasses: rolled.fitClasses,
      growthType: rolled.growthType,
      growthTypeKnown: false,
      genius: rolled.genius,
      weightClass: null,
      classHistory: [],
      shift: { diff: 0, staminaToughnessRate: 1, injuryRate: 1, powerRate: 1, opponentBonus: 0 },
    };
    st.abilities = rolled.abilities;
    st.perks = rolled.perks;
    // 素質の天井（docs/api.md 7節 M6-2）。別の流れで引くので、本の乱数の位置と作成の結果は天井を入れる前と同じ
    st.boxer.ceilings = Dopa.boxer.rollCeilings(st.seed, {
      style: rolled.style,
      growthType: rolled.growthType,
      genius: rolled.genius,
      mode,
      abilities: rolled.abilities,
    });
    // 必殺技（docs/api.md 7節 M6-7。M6 の T-605）。持っている技のキー（覚えた順）。覚えるのはプロの期の終わり
    st.boxer.skills = [];
    st.peakTotal = u().total(st.abilities);
    st.phase = 'created';
    events.push({
      type: 'boxerCreated',
      name: st.boxer.name,
      style: st.boxer.style,
      height: st.boxer.height,
      reach: st.boxer.reach,
      genius: st.boxer.genius,
      fitClasses: st.boxer.fitClasses.slice(),
      perks: st.perks.slice(),
    });
    for (const key of st.perks) events.push({ type: 'perkGained', perk: key, from: 'create' });
  }

  function onChooseWeightClass(st, action, events, rng) {
    const selectable = Dopa.weight.selectable(st.boxer.fitClasses);
    if (selectable.indexOf(action.weightClass) < 0) {
      reject(events, 'notSelectableClass');
      return;
    }
    pushSnapshot(st);
    setWeightClass(st, action.weightClass);
    st.phase = 'seniors';
  }

  function setWeightClass(st, key) {
    st.boxer.weightClass = key;
    st.boxer.shift = Dopa.weight.shift(st.boxer.fitClasses, key, st.perks);
    if (st.boxer.classHistory[st.boxer.classHistory.length - 1] !== key) st.boxer.classHistory.push(key);
  }

  function onChooseSeniors(st, action, events, rng) {
    const ids = Array.isArray(action.ids) ? action.ids : [];
    if (ids.length > cfg().seniors.max) {
      reject(events, 'tooManySeniors');
      return;
    }
    const seen = {};
    const chosen = [];
    for (const id of ids) {
      if (seen[id]) {
        reject(events, 'duplicateSenior');
        return;
      }
      seen[id] = true;
      const row = st.savedList.find((s) => s.id === id);
      if (!row) {
        reject(events, 'unknownSenior');
        return;
      }
      chosen.push(row);
    }
    pushSnapshot(st);
    st.seniors = chosen.map((s) => Dopa.senior.describe(st.boxer.style, st.boxer.weightClass, s));
    st.seniorBonus = u().round(Dopa.senior.totalBonus(st.boxer.style, st.boxer.weightClass, chosen), 4);
    // ジムの候補は、そのゲームで初めて先輩選択を決めたときに1回だけ引く（docs/api.md 5節 E13。D-060）。
    // 引いた候補は st.gymDraw（画面が読まない内部の項目）に控え、戻っても goBack が持ち越すので、
    // 戻って入り直しても引き直さない。戻らずに進むプレイでは、引く時と乱数の進み方は T-220 の前と同じ
    if (!st.gymDraw) {
      st.gymDraw = Dopa.gym.candidates(rng).map((key) => ({ key, name: Dopa.gym.makeName(rng, key) }));
    }
    st.gymCandidates = u().clone(st.gymDraw);
    st.phase = 'gym';
  }

  function onChooseGym(st, action, events, rng) {
    const found = st.gymCandidates.find((c) => c.key === action.gym);
    if (!found) {
      reject(events, 'notCandidateGym');
      return;
    }
    st.gym = {
      key: found.key,
      name: found.name,
      rank: null,
      lottery: null,
      history: [{ key: found.key, name: found.name, term: 0 }],
    };
    st.career = newCareer();
    st.setupHistory = [];
    // 1期目が始まると戻れないので、ジムの候補の控え（E13）はもう要らない
    delete st.gymDraw;
    st.queue = [];
    judgeGymRank(st, events, rng, true);
    advance(st);
  }

  // 序列の判定（期の初めに。企画書「ジム内の序列」）
  function judgeGymRank(st, events, rng, announce) {
    const gymDef = Dopa.gym.get(st.gym.key);
    if (!gymDef.hasRank) {
      st.gym.rank = null;
      return;
    }
    const stage = Dopa.career.stageOf(st);
    const total = u().total(st.abilities);
    const before = st.gym.rank;
    // 序列は、ジム内の同じ級の仲間との順位（D-039）。仲間は specific な人たちなので、
    // 顔ぶれ（強さ）を引き直すのは級が上がったときと移籍したときだけ。
    // そのうえで毎期、いまの総合と比べ直す。伸びれば追い抜けるし、劣化すれば抜かれる
    if (st.gym.rankStage !== stage || st.gym.rankGym !== st.gym.key || !st.gym.mates) {
      st.gym.mates = Dopa.gym.drawMates(rng, st.gym.key, stage);
      st.gym.rankStage = stage;
      st.gym.rankGym = st.gym.key;
    }
    const keepAce = before === 'ace' && cfg().gymRank.aceKeepsUntilClassUp;
    st.gym.rank = keepAce ? 'ace' : Dopa.gym.rankAmong(st.gym.key, total, st.gym.mates);
    if (announce || before !== st.gym.rank) {
      // before は前の立場（入門・移籍の発表は null。docs/api.md 7節 E50。M7 の T-706）
      enqueue(st, 'rankAnnounce', { rank: st.gym.rank, before });
      events.push({
        type: 'rankAnnounced',
        rank: st.gym.rank,
        chance: u().round(Dopa.gym.aceChance(st.gym.key, total, stage), 3),
      });
    }
  }

  // =========================================================================
  // 練習の伸びの倍率（企画書「練習（スロット）の伸びの倍率」）
  // =========================================================================
  function trainingMultipliers(st, mode, stage) {
    const config = cfg();
    const parts = {};
    let total = 1;

    parts.growthType = u().find(config.growthTypes, st.boxer.growthType).byStage[stage];
    total *= parts.growthType;

    parts.gym = Dopa.gym.trainingRate(st.gym.key, st.gym.rank, st.abilities, st.gym.lottery);
    total *= parts.gym;

    parts.seniors = 1 + st.seniorBonus;
    total *= parts.seniors;

    parts.mode = mode.growthRate;
    total *= parts.mode;

    parts.injury = st.pending.trainingRate;
    total *= parts.injury;

    parts.classChange = st.pending.classChangeTerm ? config.classShift.changeTrainingRate : 1;
    total *= parts.classChange;

    parts.transfer = st.pending.transferTerm ? config.gymTransfer.trainingRate : 1;
    total *= parts.transfer;

    parts.age = Dopa.aging.trainingRate(Dopa.career.ageOf(st.term), mode);
    total *= parts.age;

    parts.trust = Math.pow(config.training.distrustRate, st.career.refusals);
    total *= parts.trust;

    parts.total = u().round(total, 4);
    return { total, parts };
  }

  // 全能力に同じだけ足す（試合の伸び）。帯の倍率、80以上の半減、素質の天井がかかる。
  // 天井に着いている能力に当たった分は捨てる（あふれにしない。docs/api.md 7節 M6-2）
  function addToAll(st, amount, mode) {
    const config = cfg();
    const ignoreHalf = Dopa.perk.ignoreHalfGrowth(st.perks);
    const changes = {};
    for (const key of config.abilityKeys) {
      let g = amount * Dopa.boxer.growthRateOf(st, key);
      const before = st.abilities[key];
      if (!ignoreHalf && before >= config.halfGrowthAt) g *= config.halfGrowthRate;
      const cap = Dopa.boxer.ceilingOf(st, key);
      st.abilities[key] = Dopa.boxer.roomOf(st, key) ? u().clamp(before + g, 0, cap) : cap;
      changes[key] = u().round(st.abilities[key] - before, 2);
    }
    return changes;
  }

  // =========================================================================
  // 1期を進める（spin）
  // =========================================================================
  function runTerm(st, events, rng) {
    const config = cfg();
    // 次の期の試合は前の apply の最後に決めてある（prepareNextBout）。材料が同じなら何もしない。
    // それより前に作った state（nextBout のない局面 term）でも回せるように、ここでも呼ぶ
    prepareNextBout(st, rng);
    const mode = modeOf(st);
    const stage = Dopa.career.stageOf(st);
    const metricStage = Dopa.career.metricStageOf(st);
    const gymDef = Dopa.gym.get(st.gym.key);
    // 必殺技を覚える抽選はプロの期だけ（M6 の T-605）。期の始めの級で決める
    const proTerm = st.career.classKey !== 'highschool';
    // E38（docs/api.md 7節。T-512）：プロの試合に懸かるもの。練習で能力が伸びる前の state から作るので、
    // スピンの直前の view.nextFight の stakes・big と同じになる。乱数を引かず、state を変えない
    const stakesBefore = st.career.classKey !== 'highschool' ? Dopa.outlook.stakes(st, mode) : null;
    // E44（docs/api.md 7節。M6 の T-606）：練習の前の下馬評（スピンの直前の view.nextFight.card.odds と同じ）。
    // 練習で能力が伸びる前・ゾーンを決める前の state から作る。乱数を引かず、state を変えない
    const cardBefore = stakesBefore ? Dopa.outlook.card(st, mode, stakesBefore) : null;
    st.spins += 1;
    // 画面が「前の期からの差」を描けるように、スピンの前の能力を控える（docs/api.md 7節）
    st.prevAbilities = u().clone(st.abilities);

    // 1. 出稽古ジムの当たり年
    let lottery = null;
    if (gymDef.lottery) {
      lottery = Dopa.gym.drawLottery(rng, st.gym.key);
      st.gym.lottery = lottery;
      // tag は T-222 で足した（docs/api.md 7節 E17）
      events.push({ type: 'gymLottery', key: lottery.key, label: lottery.label, training: lottery.training, tag: lottery.tag });
    } else {
      st.gym.lottery = null;
    }

    // 2. ドパゾーン
    const z = Dopa.slot.zoneStep(rng, st.zone, mode, st.perks, !!(lottery && lottery.enterZone));
    st.zone = z.zone;
    if (z.event) events.push({ type: z.event, terms: st.zone.terms });

    // 3. その期に試合があるか（計測の見せ方にも効くので、スロットの前に決める）。埋もれの試合なしは、
    // 前の期の終わりに state.nextBout で決めてある（M6 の T-604b。docs/api.md 7節 M6-6）
    let noFightReason = knownNoFight(st);
    if (!noFightReason && st.nextBout && st.nextBout.buried) noFightReason = 'buried';
    // 高校の期で序列が埋もれのときは、前と同じ所で埋もれの抽選を1回引いて捨てる（高校の期は試合なしにならず、
    // 計測も序列が埋もれなので出さない。結果は使わないが、高校の期の乱数の進み方を T-604b の前と同じにするため）
    if (!noFightReason && stage === 'highschool' && st.gym.rank === 'buried') rng.chance(config.gymRank.buried.noFightRate);
    const showMetric = !(st.gym.rank === 'buried' || noFightReason);

    // 4. 練習のスロット（リール7本）
    const mult = trainingMultipliers(st, mode, stage);
    const ignoreHalf = Dopa.perk.ignoreHalfGrowth(st.perks);
    const superFrom = Dopa.slot.tierIndex(config.reel.superFrom);
    const cc = config.ceilings;
    const overflows = []; // 天井に着いていたリールのあふれ（7本のリールのあとに足す）
    for (const key of config.abilityKeys) {
      const before = st.abilities[key];
      const tier = Dopa.slot.drawTier(rng, {
        mode,
        genius: st.boxer.genius,
        zoneActive: st.zone.active,
        perks: st.perks,
        abilityKey: key,
      });
      const raw = Dopa.slot.rawGrowth(rng, tier);
      // 素質の帯の倍率（企画書7節。docs/api.md 7節 M6-2）
      let growth = raw * mult.total * Dopa.boxer.growthRateOf(st, key);
      // 80以上（Sランク）のリールは伸びが半分。スピンの前の値で決める
      const halved = !ignoreHalf && before >= config.halfGrowthAt;
      if (halved) growth *= config.halfGrowthRate;
      // 素質の天井：スピンの前に天井に着いていたら伸び0（MAX）で、あふれを控える。
      // 天井の手前なら、特大以上の当たりに下限（倍率をかけたあと）。どちらも天井で止める
      const cap = Dopa.boxer.ceilingOf(st, key);
      const atCeiling = !Dopa.boxer.roomOf(st, key);
      let floored = false;
      if (atCeiling) {
        growth = 0;
      } else if (cc.floors[tier.key] !== undefined && growth < cc.floors[tier.key]) {
        growth = cc.floors[tier.key];
        floored = true;
      }
      // 着いていれば天井の値（足し算の端数で天井のすぐ下にいたら、天井にそろえる。出す伸びは0。D-198 (4)）
      const after = atCeiling ? cap : u().clamp(before + growth, 0, cap);
      st.abilities[key] = after;
      const reelEvent = {
        type: 'reelStopped',
        ability: key,
        tier: tier.key,
        growth: u().round(after - before, 2),
        before: u().show(before),
        after: u().show(after),
        metric: showMetric ? Dopa.slot.metric(key, tier.key, before, metricStage) : Dopa.slot.noMetric(tier.key),
        rankUp: u().rankOf(after) !== u().rankOf(before),
        halved,
        // M6 の T-603（docs/api.md 6節・7節 M6-2）。overflow は7本のリールのあとに入れる
        atCeiling,
        overflow: null,
        floored,
      };
      events.push(reelEvent);
      if (atCeiling && raw > 0 && cc.overflowRate > 0) overflows.push({ reel: reelEvent, amount: raw * mult.total * cc.overflowRate });
      // 超特大以上のリールは、その能力の「〇〇の才」を得る抽選
      if (Dopa.slot.tierIndex(tier.key) >= superFrom) {
        const got = Dopa.perk.fromReel(rng, key, st.perks);
        if (got) {
          st.perks.push(got);
          events.push({ type: 'perkGained', perk: got, from: 'reel' });
        }
      }
    }
    // あふれ（企画書3節。docs/api.md 7節 M6-2）：天井に着いていないうち、天井までの残りがいちばん大きい能力へ回す
    // （同じ残りなら config.abilityKeys の前の能力）。回した先が80以上なら半減（noCeiling「高みへの伸び」は半減しない）。
    // 天井で止める。全部が天井なら回さない（overflow は null のまま）
    for (const ov of overflows) {
      let to = null;
      let room = 0;
      for (const k of config.abilityKeys) {
        const r = Dopa.boxer.ceilingOf(st, k) - st.abilities[k];
        if (r > room) {
          room = r;
          to = k;
        }
      }
      if (!to) continue;
      // 残りがいちばん大きい能力も着いているなら、全部が着いている：回さない（端数の分だけ天井にそろえる）
      const left = Dopa.boxer.roomOf(st, to);
      const b0 = st.abilities[to];
      let amount = ov.amount;
      if (!ignoreHalf && b0 >= config.halfGrowthAt) amount *= config.halfGrowthRate;
      st.abilities[to] = Math.min(b0 + amount, Dopa.boxer.ceilingOf(st, to));
      // 出す量が0（小数2桁で0）なら、行き先なしと同じく null と出す（D-152 (1)）。能力に足す値は変えない（出す値だけ）
      const shown = u().round(st.abilities[to] - b0, 2);
      ov.reel.overflow = left && shown > 0 ? { to, amount: shown } : null;
    }
    events.push({ type: 'growthDetail', parts: mult.parts });

    // 5. 試合
    let fightResultKey = null;
    if (stage === 'highschool' && !st.career.retake) {
      runAmateur(st, events, rng, mode);
    } else if (!noFightReason) {
      fightResultKey = runProFight(st, events, rng, mode, stakesBefore || [], cardBefore ? cardBefore.odds : null);
    } else {
      st.career.noWinTerms += 1;
      events.push({ type: 'fightResult', result: 'noFight', reason: noFightReason });
    }

    // ピークの総合（引退勧告の条件4に使う）
    const total = u().total(st.abilities);
    if (total > st.peakTotal) st.peakTotal = total;

    // 6. 怪我の抽選（試合のあと → 練習のあと）
    const nextPending = emptyPending();
    let stopped = false;
    if (fightResultKey) {
      stopped = drawInjury(st, events, rng, mode, 'fight', fightResultKey, nextPending);
    }
    if (!stopped) stopped = drawInjury(st, events, rng, mode, 'training', null, nextPending);
    if (stopped) {
      finishTermBookkeeping(st, nextPending, mode, events, rng, true);
      return;
    }

    // 7. 劣化（期の終わりに引く）
    const decline = Dopa.aging.decline(Dopa.career.ageOf(st.term), mode);
    if (decline) {
      const changes = {};
      for (const key of Object.keys(decline)) {
        const before = st.abilities[key];
        st.abilities[key] = u().clamp(before + decline[key], 0, config.abilityCap);
        changes[key] = u().round(st.abilities[key] - before, 2);
      }
      events.push({ type: 'declined', changes });
    }

    // 8. ガラスの拳（次の期の試合がなくなる）
    if (st.perks.indexOf('glassHands') >= 0) {
      const rate = u().find(config.perks.minus, 'glassHands').effect.handInjuryRate;
      if (rng.chance(rate)) nextPending.handInjury = true;
    }

    // 8.5 必殺技を覚える（企画書10.5節。docs/api.md 6節 skillGained・7節 M6-7。M6 の T-605）。プロの期の終わりに、
    // 系統ごとに1回の抽選。別の流れの乱数で引くので、本の乱数の位置は変わらない。イベントは劣化（declined）のあと、
    // 節目の進み（promoted・challengeOffered・titleChoice・adviceOffered など）の前
    if (proTerm) {
      const lr = st.career.lastResults;
      const prev = fightResultKey && lr.length >= 2 ? lr[lr.length - 2] : null;
      const learned = Dopa.skill.draw(st, Dopa.skill.eventsOf(st, fightResultKey, prev));
      delete st.career.skillEvents;
      for (const row of learned) events.push(Dopa.skill.eventOf(row));
    }

    // 9. 節目の進み（プロテスト・昇格・ランカー入り・挑戦の抽選・王座の選択・引退勧告）
    progressEndOfTerm(st, events, rng, mode);

    // 10. 期の終わりの見込みを測る（T-202 の E2。乱数は引かない）。
    // 勧告が出なかった期も含めて毎期測る。勧告が出た期は、勧告の chance と同じ値になる
    // （勧告は期の終わりの進みの最後に出し、ここまでの間に状態は変わらない。序列の判定より前に測る）
    noteHope(st, mode);

    finishTermBookkeeping(st, nextPending, mode, events, rng, false);
  }

  function noteHope(st, mode) {
    const c = st.career;
    const hope = Dopa.career.titleHopeChance(st, mode);
    c.lowHopeTerms = hope < cfg().career.advice.hopelessRate ? (c.lowHopeTerms || 0) + 1 : 0;
  }

  function finishTermBookkeeping(st, nextPending, mode, events, rng, stopped) {
    // この期の試合の相手と種は使い終えた。次の期の相手は、この apply の最後（局面が term なら）で決め直す（M6 の T-604b）
    delete st.nextBout;
    st.history.terms.push({
      term: st.term,
      age: Dopa.career.ageOf(st.term),
      classKey: st.career.classKey,
      gymRank: st.gym.rank,
      total: u().show(u().total(st.abilities)),
    });
    st.pending = nextPending;
    if (st.ending) {
      finish(st, events);
      return;
    }
    // 期を進める
    st.term += 1;
    // 年齢上限（36歳の春。最後の歯止め）
    if (Dopa.career.ageOf(st.term) >= cfg().career.hardRetireAge) {
      retire(st, events, 'ageLimit');
      return;
    }
    if (!stopped) judgeGymRank(st, events, rng, false);
    advance(st);
  }

  // =========================================================================
  // アマ（高校）の大会
  // =========================================================================
  function runAmateur(st, events, rng, mode) {
    const config = cfg();
    const kind = Dopa.fight.kind('amaLocal');
    const tour = config.amateur.tournaments[st.term % config.amateur.tournaments.length];
    const own = Dopa.fight.ownPower({
      abilities: st.abilities,
      style: st.boxer.style,
      perks: st.perks,
      seniorBonus: st.seniorBonus,
      zoneActive: st.zone.active,
      shift: st.boxer.shift,
      rounds: kind.rounds,
      big: false,
    });
    events.push({
      type: 'fightStarted',
      kind: 'amateur',
      label: tour.label,
      rounds: kind.rounds,
      titleAtStake: null,
      opponent: null,
      venue: null, // E53（M7 の T-721）：アマはいつも null
    });
    const t = Dopa.fight.amateurTournament(rng, own.value);
    const growth = t.def.growth * kind.growth * mode.growthRate;
    const changes = addToAll(st, growth, mode);
    st.career.amaEvaluation += t.def.evaluation;
    if (t.def.key === 'nationalWin') st.career.nationalWins += 1;
    if (t.def.license) st.career.license = betterLicense(st.career.license, t.def.license);
    if (st.career.nationalWins >= 2) st.career.license = betterLicense(st.career.license, config.amateur.twoNationalWinsLicense);
    st.history.fights.push({
      term: st.term,
      kind: 'amateur',
      label: tour.label,
      result: t.def.key,
      resultLabel: t.def.label,
    });
    events.push({
      type: 'fightResult',
      result: t.def.key,
      label: t.def.label,
      stage: t.stage,
      growth: changes,
      rounds: t.rounds,
      record: null,
      license: st.career.license,
    });
  }

  // =========================================================================
  // プロの試合
  // =========================================================================
  // E47（docs/api.md 7節。M6 の T-606）：帯の札。王者・ランカー、ほかは null（言葉は config.outlook.badgeLabels）。
  // view.career.badge と E35 の beforeFight.career.badge が使う。毎回新しい物を返す
  function badgeOf(c) {
    const labels = cfg().outlook.badgeLabels;
    if (c.title) return { key: 'champion', label: labels.champion };
    if (c.ranked && c.classKey !== 'highschool') return { key: 'ranked', label: labels.ranked };
    return null;
  }

  // E35（docs/api.md 7節。T-421）：試合を始める前（fightStarted を積む前）の帯の値。
  // career の各項目は view.career の同じ名前の項目と、progress は view.progress と同じ作り方で作る。
  // 写しにして state の物を共有しない。乱数を引かない
  // 回17b（D-153）で career のいちばん後ろに badge（view.career.badge と同じ作り。E47）を足した
  function beforeFightOf(st) {
    const c = st.career;
    return {
      career: {
        record: Object.assign({}, c.record),
        ranked: c.ranked,
        ranking: c.rankPos,
        title: c.title,
        titleLabel: c.title ? Dopa.career.titleDef(c.title).label : null,
        defenses: c.defenses,
        streak: c.streak,
        badge: badgeOf(c),
      },
      progress: Object.assign({}, Dopa.career.progress(st)),
    };
  }

  function runProFight(st, events, rng, mode, stakes, oddsBefore) {
    const config = cfg();
    // E35：試合の前の帯の値（state を変える前、乱数を引く前に取る）
    const beforeFight = beforeFightOf(st);
    const kindKey = Dopa.career.fightKindFor(st);
    const kind = Dopa.fight.kind(kindKey);
    const isTitleFight = /^title/.test(kindKey);
    const titleAtStake = kindKey === 'defense' ? st.career.title : isTitleFight ? titleKeyOfFight(kindKey) : null;

    // 相手は前の期の終わりに決めてある（state.nextBout。M6 の T-604b。docs/api.md 7節 M6-6）
    const nb = st.nextBout;
    const opponent = {
      name: nb.opponent.name,
      style: nb.opponent.style,
      styleLabel: Dopa.boxer.style(nb.opponent.style).label,
      power: nb.opponent.power,
    };
    const own = Dopa.fight.ownPower({
      abilities: st.abilities,
      style: st.boxer.style,
      perks: st.perks,
      seniorBonus: st.seniorBonus,
      zoneActive: st.zone.active,
      shift: st.boxer.shift,
      rounds: kind.rounds,
      big: !!kind.big,
      opponentStyle: opponent.style,
    });

    // E44（docs/api.md 7節。M6 の T-606）：対戦カード。自分はこの試合を回す値（練習のあと・ゾーン込み）。
    // 乱数を引かず、state を変えない。opponent.strength は下馬評の帯の言葉（6節。意味が M6 で変わった）
    const card = Dopa.outlook.card(st, mode, stakes, own.value);
    card.before = oddsBefore || null;
    const started = {
      type: 'fightStarted',
      kind: kindKey,
      label: kind.label,
      rounds: kind.rounds,
      titleAtStake,
      opponent: {
        name: opponent.name,
        style: opponent.style,
        styleLabel: opponent.styleLabel,
        strength: card.odds.label,
        // E52（M7 の T-708）：相手の国名か null。いちばん後ろに足す。state.history.fights と保存の記録には足さない
        country: nb.opponent.country || null,
      },
      // E38（T-512）：その試合に懸かるものと大一番か。いちばん後ろに足す。state.history.fights と保存の記録には足さない
      stakes: u().clone(stakes),
      big: Dopa.outlook.isBig(stakes),
    };
    events.push(started);

    // 試合の中身（docs/api.md 7節 M6-5・M6-6）：本の乱数からは引かない。前の期の終わりに1回だけ引いた種から作った
    // 相手の能力の形と試合の種（state.nextBout）で回す（試合の値を変えても、本の乱数の進み方は変わらない）
    const brng = Dopa.rng.create(nb.seed);
    const oppAbilities = nb.opponent.abilities;
    const outcome = Dopa.bout.run(brng, {
      rounds: kind.rounds,
      weightClass: st.boxer.weightClass,
      own: {
        power: own.value,
        abilities: st.abilities,
        // 必殺技（docs/api.md 7節 M6-7）。覚えるのは T-605。ないか空なら発動しない
        skills: st.boxer.skills || [],
        perks: st.perks,
        adviceRisk: stakes.some((x) => x.key === 'adviceRisk'),
      },
      // 相手は必殺技と特殊能力を持たない（M6）
      opponent: { power: opponent.power, abilities: oppAbilities, skills: [], perks: [] },
    });
    // fightStarted のいちばん後ろに gauges（両者の始まりの値。上り調子などでメンタルが変わる）と card（M6 の T-606）
    started.gauges = outcome.gauges;
    started.card = card;
    // E53（M7 の T-721）：地元開催・敵地か null。前の期の終わりに決めた view.nextFight.venue と同じ（ジムは期の中で変わらない）
    started.venue = Dopa.outlook.venue(st, kindKey);
    for (const row of outcome.rows) {
      events.push({ type: 'fightRound', round: row.round, own: row.own, opponent: row.opponent, winner: row.winner, happenings: row.happenings });
    }

    const resultDef = Dopa.fight.result(outcome.key);
    const c = st.career;

    // 戦績
    c.record.fights += 1;
    if (outcome.won) {
      c.record.w += 1;
      if (outcome.key === 'koWin' || outcome.key === 'tkoWin') {
        c.record.ko += 1;
        c.classKoWins += 1;
      }
      c.classWins += 1;
      c.streak += 1;
      if (c.streak > c.bestStreak) c.bestStreak = c.streak;
      c.lossStreak = 0;
      c.noWinTerms = 0;
      if (c.refusals > 0) c.winAfterRefusal = true;
      // 再起戦（docs/api.md 7節 M6-6。M6 の T-604b）：プロの試合に勝つたびに1減らす
      if (c.comebackLeft > 0) c.comebackLeft -= 1;
    } else if (outcome.lost) {
      c.record.l += 1;
      c.streak = 0;
      c.lossStreak += 1;
      c.noWinTerms += 1;
    } else {
      c.record.d += 1;
      c.streak = 0;
      c.noWinTerms += 1;
    }
    c.lastResults.push(outcome.key);
    if (c.lastResults.length > 5) c.lastResults.shift();

    // ランキングの動き。防衛戦では試合の結果で順位を動かさない（王者の順位は画面に出さない内部の値で、
    // 負ければ下の titleLost で1位に戻す。T-227：docs/backlog.md M2 の「PO の判断が要ること」の9 (2)）。
    // fightResult.rankDelta は 0、rankAfter はいまの順位
    let rankDelta = 0;
    if (kindKey !== 'defense' && c.ranked && c.rankPos > 0) {
      const before = c.rankPos;
      c.rankPos = u().clamp(c.rankPos - resultDef.rankDelta, config.career.ranking.top, config.career.ranking.entryPosition);
      rankDelta = before - c.rankPos;
    }

    // 伸び
    const growth = resultDef.growth * kind.growth * mode.growthRate;
    const changes = addToAll(st, growth, mode);

    st.history.fights.push({
      term: st.term,
      kind: kindKey,
      label: kind.label,
      result: outcome.key,
      resultLabel: resultDef.label,
      opponent: opponent.name,
      opponentStyle: opponent.style,
      rounds: Math.min(outcome.finishRound, kind.rounds),
      titleAtStake,
    });

    events.push({
      type: 'fightResult',
      result: outcome.key,
      label: resultDef.label,
      rounds: Math.min(outcome.finishRound, kind.rounds),
      growth: changes,
      record: Object.assign({}, c.record),
      rankDelta,
      rankAfter: c.rankPos,
      streak: c.streak,
      // E35（T-421）：試合の前の帯の値。いちばん後ろに足す。state.history.fights と保存の記録には足さない
      beforeFight,
      // E45（docs/api.md 7節。M6 の T-606）：決着のあとの一言か null。いちばん後ろに足す。乱数を引かない
      comment: Dopa.outlook.afterComment({ odds: card.odds, outcome, rows: outcome.rows, opponentName: opponent.name }),
    });

    // 王座の得失
    if (isTitleFight) {
      c.nextFight = null;
      const titleKey = titleAtStake;
      if (outcome.won) {
        c.title = titleKey;
        c.bestTitle = betterTitle(c.bestTitle, titleKey);
        c.titleWins += 1;
        c.defendChosen = false;
        c.titleChoiceMark = null;
        if (c.titleClasses.indexOf(st.boxer.weightClass) < 0) c.titleClasses.push(st.boxer.weightClass);
        if (c.firstTitleAge === null) c.firstTitleAge = Dopa.career.ageOf(st.term);
        c.ranked = true;
        c.rankPos = config.career.ranking.top;
        events.push({
          type: 'titleWon',
          title: titleKey,
          titleLabel: Dopa.career.titleDef(titleKey).label,
          weightClass: st.boxer.weightClass,
          defenses: c.defenses,
        });
        runMilestone(st, events, rng, 'titleWin');
      } else {
        c.targetTitle = titleKey;
        // 再起戦（docs/api.md 7節 M6-6。M6 の T-604b）：王座戦（挑戦）に負けたら、config.career.comebackWins の数だけ
        // プロの試合に勝つまで挑戦の声の抽選をしない。引き分けは負けに数えない。0 なら切る（state に項目を作らない）
        if (outcome.lost && config.career.comebackWins > 0) c.comebackLeft = config.career.comebackWins;
      }
    } else if (kindKey === 'defense') {
      // 引き分けも王座を守り、防衛1回に数える（T-501。PO の決定 D-135 (1)(b)）。前は `outcome.won` で、
      // 防衛戦の引き分けは負けと同じく王座を失っていた（D-076 (2)）
      if (!outcome.lost) {
        c.defenses += 1;
        events.push({
          type: 'titleDefended',
          title: c.title,
          titleLabel: Dopa.career.titleDef(c.title).label,
          weightClass: st.boxer.weightClass,
          defenses: c.defenses,
        });
      } else {
        const lost = c.title;
        c.title = null;
        c.targetTitle = lost;
        c.defendChosen = false;
        c.titleChoiceMark = null;
        c.rankPos = config.career.ranking.top;
        events.push({
          type: 'titleLost',
          title: lost,
          titleLabel: Dopa.career.titleDef(lost).label,
          weightClass: st.boxer.weightClass,
          defenses: c.defenses,
        });
      }
    }
    return outcome.key;
  }

  // =========================================================================
  // 怪我
  // =========================================================================
  function drawInjury(st, events, rng, mode, at, resultKey, nextPending) {
    const hurt = Dopa.injury.draw(rng, {
      at,
      gymKey: st.gym.key,
      styleKey: st.boxer.style,
      resultKey,
      shift: st.boxer.shift,
      abilities: st.abilities,
      mode,
      perks: st.perks,
    });
    if (!hurt) return false;
    st.history.injuries.push({ term: st.term, severity: hurt.severity, at });
    events.push({
      type: 'injury',
      severity: hurt.severity,
      label: hurt.label,
      at,
      effect: hurt.retire ? 'retire' : hurt.noFight ? 'noFight' : 'training',
    });
    if (hurt.retire) {
      retire(st, events, 'doctorStop');
      return true;
    }
    if (hurt.nextTrainingRate) nextPending.trainingRate = hurt.nextTrainingRate;
    if (hurt.noFight) nextPending.noFight = true;
    const rankBefore = st.career.rankPos;
    // 王座を持っている間は、重い怪我で順位を動かさない（D-073。T-227。docs/api.md 7節 E25）
    if (hurt.rankDelta && !st.career.title && st.career.ranked && st.career.rankPos > 0) {
      st.career.rankPos = u().clamp(
        st.career.rankPos - hurt.rankDelta,
        cfg().career.ranking.top,
        cfg().career.ranking.entryPosition
      );
    }
    nextPending.injuryLabel = hurt.label;
    nextPending.injurySeverity = hurt.severity;
    // 重い怪我（mid）は1画面出す（企画書「怪我の知らせ」。軽い怪我は帯だけ。ドクターストップは上で引退になる）
    if (hurt.severity !== 'light') {
      // at・rankDelta・rankAfter は T-224 で足した（docs/api.md 7節 E25。D-069 (2)）。injury のイベントには足さない。
      // rankDelta は実際に動いた順位の差（上がると正。fightResult.rankDelta と同じ向き）。10位で下がれないとき、
      // ランカーでないときは 0。王者は順位が動かないので 0（T-227 の前は内部の rankPos だけが動いていた。D-073）。
      // rankAfter は動いたあとの順位（view.career.ranking と同じ。ランカーでなければ null。王者は怪我の前の順位）
      const c = st.career;
      enqueue(st, 'injury', {
        severity: hurt.severity,
        label: hurt.label,
        at,
        rankDelta: c.ranked && !c.title ? rankBefore - c.rankPos : 0,
        rankAfter: c.ranked ? c.rankPos : null,
      });
    }
    return false;
  }

  // =========================================================================
  // 節目（克服 → 開眼 → 継承）。何も起きなければ画面を出さない（企画書 V3）
  // =========================================================================
  function runMilestone(st, events, rng, at, extra) {
    const out = Dopa.perk.milestone(rng, {
      perks: st.perks,
      gymKey: st.gym.key,
      seniors: st.seniors,
      inheritedFrom: st.inheritedFrom,
      ownStyle: st.boxer.style,
    });
    st.perks = out.perks;
    st.inheritedFrom = out.inheritedFrom;
    for (const key of out.overcome) events.push({ type: 'perkOvercome', perk: key });
    for (const key of out.gained) events.push({ type: 'perkGained', perk: key, from: at });
    for (const row of out.inherited) {
      events.push({ type: 'perkInherited', perk: row.perk, from: row.from });
      st.history.inherited.push({ perk: row.perk, from: row.from, seniorId: row.seniorId });
    }
    const revealed = !!(extra && extra.revealGrowthType);
    const anything = out.overcome.length || out.gained.length || out.inherited.length || revealed;
    if (!anything) return;
    enqueue(st, 'milestone', {
      at,
      overcome: out.overcome,
      gained: out.gained,
      inherited: out.inherited,
      growthType: revealed ? st.boxer.growthType : null,
    });
  }

  // =========================================================================
  // 期の終わりの進み
  // =========================================================================
  function progressEndOfTerm(st, events, rng, mode) {
    const config = cfg();
    const c = st.career;
    noteRank(st);

    // 高校の終わり → プロテスト
    if (c.classKey === 'highschool') {
      if (c.retake || st.term + 1 >= config.career.highschoolTerms) {
        if (!c.retake) runMilestone(st, events, rng, 'highschoolEnd');
        doProTest(st, events, rng, mode);
      }
      return;
    }

    // 昇格
    const promo = Dopa.career.promotion(st);
    if (promo) {
      c.classKey = promo.to;
      c.classWins = 0;
      c.classKoWins = 0;
      enqueue(st, 'promote', { kind: 'class', from: promo.from, to: promo.to });
      events.push({ type: 'promoted', from: promo.from, to: promo.to });
      runMilestone(st, events, rng, promo.to === 'b' ? 'classB' : 'classA');
      // 階級を変えられるのは、プロ転向・各級の昇格・王座を返上して上に挑むとき（企画書「階級の変更」）
      if (c.classChanges < config.classShift.maxChanges) enqueue(st, 'classChange', { at: 'promote', to: promo.to });
      if (promo.to === 'a') offerTransfer(st, events, rng, 'classA');
      return;
    }

    // ランカー入り
    if (Dopa.career.rankedEntry(st)) {
      c.ranked = true;
      c.rankPos = config.career.ranking.entryPosition;
      c.bestTitle = betterTitle(c.bestTitle, 'ranked');
      noteRank(st);
      enqueue(st, 'promote', { kind: 'ranked', rankPos: c.rankPos });
      events.push({ type: 'promoted', from: 'a', to: 'ranked' });
      runMilestone(st, events, rng, 'ranked');
      return;
    }

    // 王座を保持しているときの選択（企画書 V2：毎期は聞かない）
    if (c.title) {
      // 30歳を過ぎた王者には、トレーナーが年齢と体のことで声をかける（ユーザーの決定、2026-12-08）。
      // 受ければ勇退（花道）。断れるが、断った回数と練習の0.9倍はふつうの勧告と同じ
      if (Dopa.career.championAdviceDue(st, modeOf(st))) {
        const cadv = config.career.championAdvice;
        const years = Dopa.career.ageOf(st.term) - cadv.age - modeOf(st).adviceAgeOffset;
        const bucket = Math.floor(years / Math.max(1, cadv.everyYears));
        if (c.championAdviceMark !== bucket) {
          c.championAdviceMark = bucket;
          const data = { reasons: ['championAge'], champion: true, chance: 1, refusals: c.refusals, note: cadv.note };
          enqueue(st, 'advice', data);
          events.push({ type: 'adviceOffered', reason: 'championAge', reasons: ['championAge'], champion: true, chance: 1, refusals: c.refusals });
          return;
        }
      }
      // 毎期は聞かない（企画書 V2）。出し直すのは、王座が変わったとき、勇退の条件を新しく
      // 満たしたとき、そして王座を持ったまま config.career.titleChoiceEvery 期が過ぎたとき。
      // 最後のひとつがないと、「防衛戦に出る」を選んだあと、勇退・返上して上へ・階級変更の
      // 道が二度と開かない（QA の差し戻し、PO 判断 2026-12-08）。
      // 防衛の回数ではなく期の数で数える（D-056）。T-501 から防衛戦の引き分けも防衛1回に数えるが、
      // 試合のない期（怪我など）では回数が増えないので、期の数で数えるのは変えない
      const every = config.career.titleChoiceEvery;
      c.titleTerms = (c.titleTerms || 0) + 1;
      const bucket = every > 0 ? Math.floor(c.titleTerms / every) : 0;
      const mark = c.title + '/' + (Dopa.career.canHonorablyRetire(st) ? 'honorable' : '-') + '/' + bucket;
      if (c.titleChoiceMark !== mark) {
        c.titleChoiceMark = mark;
        enqueue(st, 'titleChoice', { title: c.title });
      } else if (!c.defendChosen) {
        c.defendChosen = true;
      }
      return;
    }

    // 王座挑戦の抽選
    const chance = Dopa.career.challengeChance(st);
    if (chance > 0 && rng.chance(chance)) {
      const titleDef = Dopa.career.titleDef(c.targetTitle);
      c.nextFight = titleDef.fight;
      enqueue(st, 'promote', { kind: 'challenge', title: c.targetTitle });
      events.push({ type: 'challengeOffered', title: c.targetTitle, titleLabel: titleDef.label, chance: u().round(chance, 3) });
      return;
    }

    // 引退勧告（王座を保持している間は出ない）
    const reasons = Dopa.career.adviceReasons(st, mode);
    if (reasons.length) {
      const hope = Dopa.career.titleHopeChance(st, mode);
      enqueue(st, 'advice', { reasons, chance: hope, refusals: c.refusals });
      events.push({ type: 'adviceOffered', reason: reasons[0], reasons, chance: hope, refusals: c.refusals });
    }
  }

  function doProTest(st, events, rng, mode) {
    const config = cfg();
    const c = st.career;
    c.retake = false;
    if (c.license) {
      const startClass = licenseToClass(c.license);
      enqueue(st, 'proTest', { passed: true, exempt: true, license: c.license, startClass });
      events.push({ type: 'proTestResult', passed: true, exempt: true, license: c.license, startClass });
      return;
    }
    const total = u().total(st.abilities);
    if (total >= mode.proTestTotal) {
      enqueue(st, 'proTest', { passed: true, exempt: false, license: null, startClass: 'c', total: u().show(total) });
      events.push({ type: 'proTestResult', passed: true, exempt: false, startClass: 'c', total: u().show(total) });
      return;
    }
    c.proTestAttempts += 1;
    // 3回目（maxAttempts）の不合格は聞かずに引退するが、引退は protest の画面の「次へ」まで遅らせる
    // （docs/api.md 7節 E26。T-224。D-072）。ここでは ask: false の不合格を積むだけで、期の終わりのまとめは
    // 2回目の不合格の期と同じに進む（期が進み、序列を比べ直す）。retired は onProTest の next で出す
    const canRetry = c.proTestAttempts < config.career.proTest.maxAttempts;
    enqueue(st, 'proTest', {
      passed: false,
      ask: canRetry,
      attempts: c.proTestAttempts,
      maxAttempts: config.career.proTest.maxAttempts,
      total: u().show(total),
      need: mode.proTestTotal,
    });
    events.push({
      type: 'proTestResult',
      passed: false,
      attempts: c.proTestAttempts,
      total: u().show(total),
      need: mode.proTestTotal,
    });
  }

  function onProTest(st, action, events, rng) {
    const entry = front(st);
    if (!entry) {
      reject(events, 'notAllowed');
      return;
    }
    const data = entry.data;
    if (data.ask) {
      if (action.type !== 'answer' || typeof action.yes !== 'boolean') {
        reject(events, 'needAnswer');
        return;
      }
      if (action.yes) {
        st.career.retake = true;
        popQueue(st);
      } else {
        retire(st, events, 'proTestFailed');
        finish(st, events);
      }
      return;
    }
    if (action.type !== 'next') {
      reject(events, 'notAllowed');
      return;
    }
    if (data.passed) {
      enterPro(st, events, rng, data.startClass);
    } else {
      // 3回目の不合格（聞かれていない不合格。E26）：ここで引退する。retire が結果を作り、待ち行列を空にして
      // 局面を result にする（2回目の不合格で「あきらめる」を選んだときと同じ作り方）
      retire(st, events, 'proTestFailed');
      return;
    }
    popQueue(st);
  }

  function enterPro(st, events, rng, startClass) {
    const c = st.career;
    c.classKey = startClass;
    c.classWins = 0;
    c.classKoWins = 0;
    // 成長型が判明する（企画書「成長型」）
    st.boxer.growthTypeKnown = true;
    runMilestone(st, events, rng, 'proTestPass', { revealGrowthType: true });
    // 階級の変更の機会（プロ転向のとき）
    enqueue(st, 'classChange', { at: 'proDebut' });
    offerTransfer(st, events, rng, 'proDebut');
  }

  function offerTransfer(st, events, rng, at) {
    const offer = Dopa.gym.transferOffer(rng, st.gym.key, at);
    if (!offer) return;
    enqueue(st, 'transfer', { at, gym: offer.key, label: offer.label, name: offer.name });
  }

  function onTransfer(st, action, events, rng) {
    const entry = front(st);
    if (!entry || typeof action.yes !== 'boolean') {
      reject(events, 'needAnswer');
      return;
    }
    if (action.yes) {
      st.gym.key = entry.data.gym;
      st.gym.name = entry.data.name;
      st.gym.rank = null;
      st.gym.rankStage = null;
      st.gym.history.push({ key: entry.data.gym, name: entry.data.name, term: st.term });
      st.pending.transferTerm = true;
      events.push({ type: 'transferred', gym: entry.data.gym, name: entry.data.name });
      // 前のジムの序列の発表が後ろに残っていれば捨てる（移籍の話のあとに、期の終わりの比べ直しで積んだもの。D-193 (1)。M7 の T-706）。
      // ほかの知らせは残す。新しいジムの発表は、下の判定がこのあとに積む
      st.queue = st.queue.filter((q) => q.phase !== 'rankAnnounce');
      judgeGymRank(st, events, rng, true);
    }
    popQueue(st);
  }

  function onAdvice(st, action, events) {
    if (typeof action.yes !== 'boolean') {
      reject(events, 'needAnswer');
      return;
    }
    const entry = front(st);
    const champion = !!(entry && entry.data && entry.data.champion);
    if (action.yes) {
      // 王者への勧告を受けた引退は「勇退」（花道）。ふつうの勧告（advised）にはしない。
      // ふつうの勧告でも、勇退の条件を満たしていれば勇退（王座を失った元王者。T-522。D-182 (1)・D-184 (1)）。
      // 3回目に断ってジムを離れる（gymLeft）は下のまま、勇退にしない
      retire(st, events, champion || Dopa.career.canHonorablyRetire(st) ? 'honorable' : 'advised');
      finish(st, events);
      return;
    }
    st.career.refusals += 1;
    // 必殺技（M6 の T-605）：勧告を断ったことを控え、次のプロの期の終わりにメンタルの抽選をする
    Dopa.skill.noteRefusal(st);
    events.push({ type: 'adviceRefused', refusals: st.career.refusals, champion });
    // 王座を保持している選手は、断ってもジムを離れない（信頼だけが下がる）
    if (!champion && st.career.refusals >= cfg().career.advice.maxRefusals) {
      retire(st, events, 'gymLeft');
      finish(st, events);
      return;
    }
    popQueue(st);
  }

  function onTitleAction(st, action, events, rng) {
    const c = st.career;
    const choice = action.choice;
    if (choice === 'defend') {
      c.defendChosen = true;
      popQueue(st);
      return;
    }
    if (choice === 'moveUp') {
      const next = Dopa.career.titleDef(c.title).next;
      if (!next) {
        reject(events, 'noUpperTitle');
        return;
      }
      events.push({ type: 'titleVacated', title: c.title, to: next });
      c.title = null;
      c.targetTitle = next;
      c.nextFight = Dopa.career.titleDef(next).fight;
      c.defendChosen = false;
      c.titleChoiceMark = null;
      c.rankPos = cfg().career.ranking.top;
      popQueue(st);
      return;
    }
    if (choice === 'changeClass') {
      if (c.classChanges >= cfg().classShift.maxChanges) {
        reject(events, 'noClassChangeLeft');
        return;
      }
      st.queue[0] = { phase: 'classChange', data: { at: 'titleVacate' } };
      st.phase = 'classChange';
      return;
    }
    if (choice === 'retire') {
      if (!Dopa.career.canHonorablyRetire(st)) {
        reject(events, 'cannotHonorablyRetire');
        return;
      }
      retire(st, events, 'honorable');
      finish(st, events);
      return;
    }
    reject(events, 'unknownChoice');
  }

  function onClassChange(st, action, events) {
    const c = st.career;
    const entry = front(st);
    const selectable = Dopa.weight.selectable(st.boxer.fitClasses);
    if (selectable.indexOf(action.weightClass) < 0) {
      reject(events, 'notSelectableClass');
      return;
    }
    if (action.weightClass === st.boxer.weightClass) {
      popQueue(st);
      return;
    }
    if (c.classChanges >= cfg().classShift.maxChanges) {
      reject(events, 'noClassChangeLeft');
      return;
    }
    const from = st.boxer.weightClass;
    setWeightClass(st, action.weightClass);
    c.classChanges += 1;
    st.pending.classChangeTerm = true;
    events.push({ type: 'classChanged', from, to: action.weightClass, changes: c.classChanges });
    // 王座を返上して階級を変えた場合（企画書「防衛と、王座を獲ったあとの選択」）
    if (entry && entry.data.at === 'titleVacate') {
      events.push({ type: 'titleVacated', title: c.title, to: null });
      c.title = null;
      c.defendChosen = false;
      c.titleChoiceMark = null;
      c.targetTitle = cfg().career.titles[0].key;
      // 新しい階級ではランキング圏外から入り直す（ランカーとしての評価は保つ）。
      // ranked を立てたまま rankPos を 0 にすると、順位が動かず王座にも二度と挑めなくなる
      c.ranked = false;
      c.rankPos = 0;
      c.nextFight = null;
    }
    noteRank(st);
    popQueue(st);
  }

  // 階級変更をやめたとき。戻ることで何かを失ったり得たりしない（企画書「始めるまでの『戻る』」の考え方）。
  // 王座を返上して上に挑むか迷ってやめたのなら、その期は防衛戦のまま進む
  function onClassChangeCancel(st) {
    const entry = front(st);
    if (entry && entry.data.at === 'titleVacate' && st.career.title) {
      st.career.defendChosen = true;
    }
    popQueue(st);
  }

  // ランキングの推移を残す（企画書「結果カード」「保存する選手データ」）。
  // 同じ値が続くときは足さない
  function noteRank(st) {
    const c = st.career;
    const pos = c.ranked ? c.rankPos : 0;
    const last = c.rankHistory[c.rankHistory.length - 1];
    if (last && last.pos === pos && last.title === (c.title || null)) return;
    c.rankHistory.push({ term: st.term, pos, title: c.title || null });
  }

  // =========================================================================
  // 引退
  // =========================================================================
  function retire(st, events, ending) {
    if (st.ending) return;
    st.ending = ending;
    const def = u().find(cfg().career.endings, ending);
    events.push({ type: 'retired', ending, label: def ? def.label : ending, saved: !!(def && def.saved) });
    // どの引退の形でも必ず結果の画面まで持っていく。
    // 期の途中で引退したときは、そのあとの期末のまとめで finish をもう一度呼ぶ（上書きしてよい）
    finish(st, events);
  }

  function finish(st, events) {
    st.result = Dopa.record.toResult(st, st.records);
    st.phase = 'result';
    st.queue = [];
  }

  // =========================================================================
  // actions（いま出せる操作。UI はこれでボタンを出す）
  // =========================================================================
  engine.actions = function (state) {
    const st = state;
    const out = [];
    const canBack = !st.career && st.setupHistory && st.setupHistory.length > 0;
    switch (st.phase) {
      case 'mode':
        for (const m of cfg().modes) out.push({ type: 'chooseMode', mode: m.key });
        break;
      case 'create':
        for (const s of cfg().styles) out.push({ type: 'createBoxer', style: s.key });
        break;
      case 'created':
        out.push({ type: 'next' });
        break;
      case 'weightClass':
        for (const key of Dopa.weight.selectable(st.boxer.fitClasses)) out.push({ type: 'chooseWeightClass', weightClass: key });
        break;
      case 'seniors':
        out.push({ type: 'chooseSeniors', ids: [] });
        break;
      case 'gym':
        for (const c of st.gymCandidates) out.push({ type: 'chooseGym', gym: c.key });
        break;
      case 'term':
        out.push({ type: 'spin' });
        if (Dopa.career.canQuit(st)) out.push({ type: 'quit' });
        break;
      case 'rankAnnounce':
      case 'promote':
      case 'milestone':
      case 'injury':
        out.push({ type: 'next' });
        break;
      case 'proTest':
        if (st.queue.length && st.queue[0].data.ask) {
          out.push({ type: 'answer', yes: true });
          out.push({ type: 'answer', yes: false });
        } else {
          out.push({ type: 'next' });
        }
        break;
      case 'transfer':
      case 'advice':
        out.push({ type: 'answer', yes: true });
        out.push({ type: 'answer', yes: false });
        break;
      case 'titleChoice': {
        out.push({ type: 'titleAction', choice: 'defend' });
        if (Dopa.career.titleDef(st.career.title) && Dopa.career.titleDef(st.career.title).next) {
          out.push({ type: 'titleAction', choice: 'moveUp' });
        }
        if (st.career.classChanges < cfg().classShift.maxChanges) out.push({ type: 'titleAction', choice: 'changeClass' });
        if (Dopa.career.canHonorablyRetire(st)) out.push({ type: 'titleAction', choice: 'retire' });
        break;
      }
      case 'classChange':
        for (const key of Dopa.weight.selectable(st.boxer.fitClasses)) out.push({ type: 'chooseWeightClass', weightClass: key });
        out.push({ type: 'cancel' });
        break;
      case 'result':
        out.push({ type: 'finish' });
        break;
      default:
        break;
    }
    if (canBack) out.push({ type: 'back' });
    return out;
  };

  // =========================================================================
  // suggestName（「おまかせ」の名前。docs/api.md 3節。T-202 の E5）
  // 読むのは state.seed と n だけ。state を変えず、state.rng から乱数を引かない
  // =========================================================================
  engine.suggestName = function (state, n) {
    const seed = state && state.seed !== undefined && state.seed !== null ? state.seed : 1;
    return Dopa.boxer.suggestName(seed, n);
  };

  // =========================================================================
  // view（画面が読む形。docs/api.md 7節）
  // =========================================================================
  engine.view = function (state) {
    const st = state;
    const config = cfg();
    const view = {
      phase: st.phase,
      mode: st.mode,
      modeLabel: modeOf(st).label,
      version: st.version,
      boxer: null,
      abilities: [],
      perks: [],
      gym: null,
      career: null,
      progress: null,
      zone: { active: st.zone.active, terms: st.zone.terms },
      seniors: st.seniors.map((s) => Object.assign({}, s)),
      choices: [],
      queue: st.queue.map((q) => q.phase),
      current: st.queue.length ? u().clone(st.queue[0].data) : null,
      result: st.result ? u().clone(st.result) : null,
      ending: st.ending,
      // E3：選んだ先輩の成長ボーナスの合計（相性をかけた合計。上限は M6 の T-603 で外した。練習と試合力に効いている値）
      seniorBonus: st.seniorBonus || 0,
      // E4：この期（次に spin する期）に、前の期から持ち越して効いているもの
      condition: buildCondition(st),
    };
    if (st.queue.length && st.queue[0].phase === 'advice') addAdviceOutlook(st, view.current);
    if (st.queue.length && st.queue[0].phase === 'promote') addChallengeOdds(st, view.current);
    if (st.queue.length && st.queue[0].phase === 'rankAnnounce') addRankOutlook(st, view.current);
    // E51（docs/api.md 7節。M7 の T-706）：移籍先の titleCall・trait
    if (st.queue.length && st.queue[0].phase === 'transfer') Object.assign(view.current, Dopa.outlook.gymOutlook(st, view.current.gym));

    if (st.boxer) {
      view.boxer = {
        name: st.boxer.name,
        style: st.boxer.style,
        styleLabel: Dopa.boxer.style(st.boxer.style).label,
        weightClass: st.boxer.weightClass,
        weightClassLabel: st.boxer.weightClass ? Dopa.weight.get(st.boxer.weightClass).label : null,
        fitClasses: st.boxer.fitClasses.slice(),
        height: st.boxer.height,
        reach: st.boxer.reach,
        age: st.career ? Dopa.career.ageOf(st.term) : config.career.startAge,
        term: st.term,
        label: st.career ? Dopa.career.termLabel(st) : null,
        genius: st.boxer.genius,
        // 成長型は、判明するまで null（docs/api.md 7節）
        growthType: st.boxer.growthTypeKnown ? st.boxer.growthType : null,
        growthTypeLabel: st.boxer.growthTypeKnown
          ? u().find(config.growthTypes, st.boxer.growthType).label
          : null,
        agingLabel: st.career ? Dopa.aging.label(Dopa.career.ageOf(st.term), modeOf(st)) : null,
      };
    }
    if (st.abilities) {
      view.abilities = config.abilityKeys.map((key) => {
        const ceiling = Dopa.boxer.ceilingOf(st, key);
        return {
          key,
          label: u().find(config.abilities, key).label,
          value: u().show(st.abilities[key]),
          rank: u().rankOf(st.abilities[key]),
          // 前の期からの差（docs/api.md 7節）。画面に出すのと同じ丸めで引く。あふれを含む
          delta: st.prevAbilities ? u().show(st.abilities[key]) - u().show(st.prevAbilities[key]) : 0,
          // 素質の天井（docs/api.md 7節 M6-2・E41）。ceiling は判定に使う天井（画面は数を出さない）、
          // ceilingRank は天井のランク（「伸びしろ」。回17b から、80以上は config.ceilings.rankSteps の細かい段 SS・S+・S〔D-156 (1)〕、
          // 80未満は config.ranks の rank）、atCeiling は天井に着いたか（Dopa.boxer.roomOf が0）、band は帯のキー
          ceiling,
          ceilingRank: u().ceilingRankOf(ceiling),
          atCeiling: !Dopa.boxer.roomOf(st, key),
          band: st.boxer ? Dopa.boxer.bandOf(st.boxer.style, key) : null,
          // E48（T-705）：分かった能力だけの天井 { rank, max, fresh }。分からないうちは null
          potential: Dopa.boxer.potentialOf(st, key),
        };
      });
      view.total = u().show(u().total(st.abilities));
      view.totalRank = u().rankOf(u().total(st.abilities));
    }
    view.perks = st.perks.map((key) => {
      const def = Dopa.perk.get(key);
      return { key, label: def ? def.label : key, note: def ? def.note || '' : '', kind: Dopa.perk.kindOf(key) };
    });
    // E42（docs/api.md 7節 M6-7。M6 の T-605）：持っている必殺技（覚えた順）
    view.skills = Dopa.skill.keysOf(st).map(Dopa.skill.viewOf);
    if (st.gym) {
      const def = Dopa.gym.get(st.gym.key);
      view.gym = {
        key: st.gym.key,
        label: def.label,
        name: st.gym.name,
        rank: st.gym.rank,
        trainingRate: u().round(
          Dopa.gym.trainingRate(st.gym.key, st.gym.rank, st.abilities, st.gym.lottery),
          3
        ),
        lottery: st.gym.lottery ? u().clone(st.gym.lottery) : null,
        // E11（docs/api.md 7節。T-220）：挑戦の声がかかる倍率のうち、ジムと立場のぶん。
        // エンジンが挑戦の声に使う値（Dopa.gym.matchmakingRate）と同じ。特殊能力の倍率は入れない
        matchmakingRate: u().round(Dopa.gym.matchmakingRate(st.gym.key, st.gym.rank), 3),
      };
    }
    if (st.career) {
      const c = st.career;
      view.career = {
        classKey: c.classKey,
        classLabel: c.classKey === 'highschool' ? '高校' : Dopa.career.classDef(c.classKey).label,
        ranking: c.rankPos,
        ranked: c.ranked,
        title: c.title,
        titleLabel: c.title ? Dopa.career.titleDef(c.title).label : null,
        bestTitle: c.bestTitle,
        defenses: c.defenses,
        record: Object.assign({}, c.record),
        streak: c.streak,
        bestStreak: c.bestStreak,
        refusals: c.refusals,
        classChanges: c.classChanges,
        // E7（docs/api.md 7節。T-220）：階級を変えられる残りの回数。0 より小さくしない
        classChangesLeft: Math.max(0, config.classShift.maxChanges - c.classChanges),
        evaluation: u().round(Dopa.career.evaluation(st), 2),
        // E47（docs/api.md 7節。M6 の T-606）：帯の札。王者・ランカー、ほかは null（言葉は config.outlook.badgeLabels）
        badge: badgeOf(c),
        // E50（docs/api.md 7節。M7 の T-706）：王座戦の声の見込み。声の抽選がありえない期は null
        titleCall: Dopa.outlook.titleCall(st),
      };
      view.progress = Dopa.career.progress(st);
    }
    view.choices = buildChoices(st);
    // M5 で足したもの（docs/api.md 7節 E36・E37・E39・E40。T-512）。乱数を引かず、state を変えない
    const mode = modeOf(st);
    view.goal = Dopa.outlook.goal(st, mode);
    view.nextFight = Dopa.outlook.nextFight(st, mode, view.condition);
    view.danger = Dopa.outlook.danger(st, mode, view.condition);
    view.recap = Dopa.outlook.recap(st, mode);
    return view;
  };

  // E4（docs/api.md 7節）。乱数を引かない
  function buildCondition(st) {
    const config = cfg();
    const p = st.pending || emptyPending();
    let injury = null;
    // 怪我の重さ。T-202 より前に作った state には injurySeverity がないので、言い方から引き直す
    // （言い方は config.injury.severity の label。T-222 の E18 で言葉が変わったが、引き直しは今の言葉で行う）
    let severity = p.injurySeverity || null;
    if (!severity && p.injuryLabel) {
      const row = config.injury.severity.find((r) => r.label === p.injuryLabel);
      severity = row ? row.key : null;
    }
    if (severity) {
      const def = u().find(config.injury.severity, severity);
      injury = { severity, label: def ? def.label : p.injuryLabel, trainingRate: p.trainingRate };
    }
    // 試合がないと前もって決まっている理由。runTerm の判定と同じ順に見る。
    // 高校（再受験の期を除く）は、怪我やガラスの拳があっても大会に出る（runTerm がそうしている）
    let noFight = null;
    if (st.career && st.career.retake) noFight = 'retake';
    else if (st.career && st.career.classKey !== 'highschool') {
      if (p.noFight) noFight = 'injury';
      else if (p.handInjury) noFight = 'hand';
      // 序列が埋もれで試合なしと前の期の終わりに決まった期（state.nextBout.buried。M6 の T-604b。docs/api.md 7節 M6-6）
      else if (st.phase === 'term' && st.nextBout && st.nextBout.buried) noFight = 'buried';
    }
    const classChange = p.classChangeTerm ? { trainingRate: config.classShift.changeTrainingRate } : null;
    const transfer = p.transferTerm ? { trainingRate: config.gymTransfer.trainingRate } : null;
    // 練習の伸びの倍率（trainingMultipliers の injury・classChange・transfer と同じもの）
    const rate =
      p.trainingRate * (classChange ? classChange.trainingRate : 1) * (transfer ? transfer.trainingRate : 1);
    return { injury, noFight, classChange, transfer, trainingRate: u().round(rate, 4) };
  }

  // E2（docs/api.md 7節）。勧告の画面のデータに、言い切りと、断ったときの影響を足す。乱数を引かない
  function addAdviceOutlook(st, current) {
    const config = cfg();
    const c = st.career;
    const champion = !!current.champion;
    const refusals = c.refusals;
    current.hopeless = !champion && (c.lowHopeTerms || 0) >= config.career.advice.hopelessTerms;
    current.trustRate = u().round(Math.pow(config.training.distrustRate, refusals), 4);
    current.trustRateIfRefused = u().round(Math.pow(config.training.distrustRate, refusals + 1), 4);
    current.leavesIfRefused = !champion && refusals + 1 >= config.career.advice.maxRefusals;
    // E46（docs/api.md 7節。M6 の T-606）：current.chance の1割刻みの言い方（「1割未満」「3割」「9割超」）
    current.chanceText = Dopa.outlook.chanceTextOf(current.chance);
  }

  // E46（docs/api.md 7節。M6 の T-606）：挑戦の声（局面 promote の kind 'challenge'）に、その王座戦の基準の相手
  // （ゆらぎなし・相性なし。E1 と同じ作り）との下馬評。相手は前の期の終わりに決まるので、名前は入れない。乱数を引かない
  function addChallengeOdds(st, current) {
    if (!current || current.kind !== 'challenge' || !st.career) return;
    const def = Dopa.career.titleDef(current.title);
    if (!def) return;
    // D-150（M6 の回10c）：対戦カードと同じく、下馬評に技の数 × config.fight.oddsPerSkill を足す（Dopa.outlook.fightOdds）
    current.odds = Dopa.outlook.fightOdds(st, def.fight, modeOf(st));
    // E53（M7 の T-721）：挑む王座で決まる、地元開催・敵地か null
    current.venue = Dopa.outlook.venue(st, def.fight);
  }

  // E50（docs/api.md 7節。M7 の T-706）：序列の発表に、発表された立場と前の立場の、王座戦の声の見込み（どちらも2〜3位の値）。
  // 王者のときと、発表の立場がいまの立場と違うときは2つとも null。乱数を引かない
  function addRankOutlook(st, current) {
    const show = !st.career.title && current.rank === st.gym.rank;
    const at = (rank) => (show && rank ? Dopa.outlook.titleCallAt(st, st.gym.key, rank) : null);
    current.before = current.before || null;
    current.titleCall = at(current.rank);
    current.titleCallBefore = at(current.before);
  }

  // E1（docs/api.md 7節）。王座を獲ったあとの選択に出す勝率の目安。乱数を引かない。
  // 自分：ゾーンと相手のスタイルの相性を入れない。相手：本番の試合の式からゆらぎだけを除く
  function titleOutlook(st, kindKey) {
    // 勝率の作りは Dopa.outlook.fightDiff（T-512 で、ピンチの defenseHard と同じ作りにするため移した。値は変えていない）
    // M6 の T-606（docs/api.md 7節 E46）：odds（下馬評と同じ作り。相手は未定なので相性なし）を足し、strength は odds.label
    // D-150（M6 の回10c）：対戦カードと同じく、下馬評に技の数 × config.fight.oddsPerSkill を足す（Dopa.outlook.fightOdds）。
    // chance は odds.chance と同じ値（docs/api.md 7節 E46）なので、技を持つ選手では chance も技の分だけ上がる。
    // ピンチの defenseHard は Dopa.outlook.fightDiff のまま（技を足さない）
    const odds = Dopa.outlook.fightOdds(st, kindKey, modeOf(st));
    // venue は E53（M7 の T-721）：地元開催・敵地か null
    return { chance: odds.chance, strength: odds.label, odds, venue: Dopa.outlook.venue(st, kindKey) };
  }

  function buildChoices(st) {
    const config = cfg();
    switch (st.phase) {
      case 'mode':
        return config.modes.map((m) => ({
          key: m.key,
          label: m.label,
          note: m.note,
        }));
      case 'create':
        return config.styles.map((s) => ({ key: s.key, label: s.label, note: s.note, bonus: s.bonus.slice() }));
      case 'weightClass':
      case 'classChange':
        if (!st.boxer) return [];
        return Dopa.weight.selectable(st.boxer.fitClasses).map((key) => {
          const wc = Dopa.weight.get(key);
          const shift = Dopa.weight.shift(st.boxer.fitClasses, key, st.perks);
          return {
            key,
            label: wc.label,
            limitKg: wc.limitKg,
            depth: wc.depth,
            koRate: wc.koRate,
            domesticWall: wc.domesticWall,
            worldWall: wc.worldWall,
            fit: shift.diff === 0,
            diff: shift.diff,
            penalty: shift,
          };
        });
      case 'seniors':
        // E8（docs/api.md 7節。T-220）：保存の記録の戦績の写しと、最高位の表示名を view だけに足す
        return st.savedList.map((s) =>
          Object.assign(Dopa.senior.describe(st.boxer.style, st.boxer.weightClass, s), {
            record: Object.assign({}, s.record),
            bestTitleLabel: Dopa.record.bestTitleLabel(s.bestTitle),
          })
        );
      case 'gym':
        return st.gymCandidates.map((c) => {
          const def = Dopa.gym.get(c.key);
          const stage = 'highschool';
          const total = u().total(st.abilities);
          const row = {
            key: c.key,
            label: def.label,
            name: c.name,
            note: def.note,
            stars: Object.assign({}, def.stars),
            aceChance: def.hasRank ? u().round(Dopa.gym.aceChance(c.key, total, stage), 3) : null,
            secondChance: def.hasRank ? u().round(Dopa.gym.secondOrBetterChance(c.key, total, stage), 3) : null,
            trainingRate: u().round(Dopa.gym.trainingRate(c.key, 'ace', st.abilities, null), 3),
            needsConfirm:
              def.hasRank && Dopa.gym.secondOrBetterChance(c.key, total, stage) < config.gymSelect.confirmBelowRate,
            // E10（docs/api.md 7節。T-220）：練習の★がないジムだけ、その言い方。ほかは null
            trainingNote: def.stars.training === null ? def.trainingNote || null : null,
          };
          // E51・E54（docs/api.md 7節。M7 の T-706・T-721）：titleCall・trait・feature
          return Object.assign(row, Dopa.outlook.gymOutlook(st, c.key));
        });
      case 'titleChoice': {
        // 王座がないまま titleChoice になることはないが、念のため目安を出さずに落ちないようにする
        const defense = st.career.title ? titleOutlook(st, 'defense') : { chance: null, strength: null, odds: null, venue: null };
        const out = [
          Object.assign({ key: 'defend', label: '防衛戦に出る', defenses: st.career.defenses }, defense), // chance・strength・odds・venue
        ];
        const next = Dopa.career.titleDef(st.career.title) && Dopa.career.titleDef(st.career.title).next;
        if (next) {
          // 返上して上へ：その王座戦の基準の相手（ゆらぎなし・相性なし）との目安。odds・strength は M6 の T-606 で足した
          const up = titleOutlook(st, Dopa.career.titleDef(next).fight);
          out.push({ key: 'moveUp', label: Dopa.career.titleDef(next).label + 'に挑む', title: next, chance: up.chance, odds: up.odds, strength: up.strength, venue: up.venue });
        }
        if (st.career.classChanges < config.classShift.maxChanges) out.push({ key: 'changeClass', label: '階級を変える' });
        if (Dopa.career.canHonorablyRetire(st)) out.push({ key: 'retire', label: '勇退する' });
        return out;
      }
      default:
        return [];
    }
  }

  Dopa.engine = engine;
})(typeof globalThis !== 'undefined' ? globalThis : this);
