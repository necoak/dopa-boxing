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
    return Dopa.util.find(cfg().modes, st.mode) || cfg().modes[0];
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
      mode: Dopa.util.find(config.modes, o.mode) ? o.mode : config.modes[0].key,
      phase: 'mode',
      setupHistory: [],
      // 初期値の抽選と引き直しの記録（M1.6・T-172。D-061・D-065・D-066）。back で戻しても戻さない（goBack が残す）。
      // used は引き直した回数。last は最後に引いた抽選の結果と、引いたときのモード（last.mode）
      // （1回目の createBoxer で入り、引き直すたびに替わる）。back で戻って同じモードで決め直すと、新しく抽選せずにこれを使う。
      // 別のモードで決め直すと、記録を捨てて新しく引き、引き直しを1回使う（残り0なら、そのモードは選べない）
      reroll: { used: 0, last: null },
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
      // 見込み（titleHopeChance）が hopelessRate 未満の期が続いた数（T-202 の E2。期の終わりに数える）
      hopelessTerms: 0,
      winAfterRefusal: false,
      classChanges: 0,
      // M2 の宿題で足したもの（T-221。結果カードと保存の記録が読む。ほかの規則には効かない）
      // proTest：プロテストの記録 { taken, passed, exempt, total, need }（docs/api.md 7節 L16）。受けるまで null
      proTest: null,
      // bestTitleWeightClass：最高位の王座を獲った階級（docs/api.md 7節 L17）。最高位が上がったときに書く
      bestTitleWeightClass: null,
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
    st.rng = rng.save();
    return { state: st, events };
  };

  function reject(events, reason) {
    events.push({ type: 'rejected', reason });
  }

  // 写しには、保存した選手の配列（savedList）を持たない（docs/api.md 7節 L19。T-221）。
  // 始めるまでのあいだ savedList は変わらないので、goBack はいまの savedList をそのまま残す
  function snapshot(st) {
    const history = st.setupHistory;
    const savedList = st.savedList;
    st.setupHistory = [];
    st.savedList = null;
    const copy = u().clone(st);
    st.setupHistory = history;
    st.savedList = savedList;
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
    // 引き直しの回数と最後に引いた結果は、戻っても戻さない（企画書3節「前の結果には戻れない」、D-061・D-065）
    const reroll = st.reroll;
    const savedList = st.savedList;
    for (const key of Object.keys(st)) delete st[key];
    Object.assign(st, u().clone(prev));
    st.setupHistory = history;
    st.savedList = savedList;
    if (reroll) st.reroll = reroll;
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
        if (type === 'reroll') return onReroll(st, events, rng);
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
        if (type === 'spin') return runTerm(st, events, rng);
        if (type === 'quit') {
          if (!Dopa.career.canQuit(st)) {
            reject(events, 'cannotQuit');
            return;
          }
          retire(st, events, 'quit');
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
    if (!u().find(cfg().modes, action.mode)) {
      reject(events, 'unknownMode');
      return;
    }
    // 抽選の結果は引いたときのモードに結びつく（D-066）。別のモードは引き直しを1回使うので、残りが0なら選べない
    if (modeLocked(st, action.mode)) {
      reject(events, 'modeLocked');
      return;
    }
    pushSnapshot(st);
    st.mode = action.mode;
    st.phase = 'create';
  }

  function onCreateBoxer(st, action, events, rng) {
    if (!u().find(cfg().styles, action.style)) {
      reject(events, 'unknownStyle');
      return;
    }
    const mode = modeOf(st);
    const info = rerollState(st);
    const redraw = needsRedraw(st, mode.key);
    // 局面 mode ではじくので、ふつうはここに来ない（state を作り替えたときの守り。D-066）
    if (redraw && rerollCounts(st).left <= 0) {
      reject(events, 'modeLocked');
      return;
    }
    pushSnapshot(st);
    if (redraw) {
      // 記録と別のモードで決め直した：記録を捨てて、いまの乱数からこのモードで新しく引く。
      // 引き直しを1回使う（D-066）。引き直しと同じく id は引き直さない。名前が空なら roll の中でおまかせの名前を引く
      const rolled = Dopa.boxer.roll(rng, { name: action.name, style: action.style, mode });
      setBoxer(st, info.last.id, rolled);
      st.reroll = { used: info.used + 1, last: drawnRecord(info.last.id, rolled, mode.key) };
      st.phase = 'created';
      const counts = rerollCounts(st);
      events.push({ type: 'boxerRerolled', used: counts.used, left: counts.left, max: counts.max });
      pushBoxerCreated(st, events);
      return;
    }
    if (info.last) {
      // 一度引いたあとに戻って、同じモードで決め直した：最後に引いた結果を使う（D-061・D-065・D-066）。
      // 引き直す前なら1回目の結果、引き直したあとなら最後に引き直した結果。
      // 抽選の乱数も id の乱数も引かない（引くと、戻るたびに無料で引き直せる）。
      // 名前とスタイルは決め直したもの。スタイルの+5 はかけ直す（モードは引いたときと同じなので、天才型の分・上限は変わらない）
      const last = info.last;
      const style = Dopa.boxer.style(action.style).key;
      setBoxer(st, last.id, {
        name: Dopa.boxer.cleanName(action.name, rng),
        style,
        height: last.height,
        reach: last.reach,
        reachKind: last.reachKind,
        fitClasses: last.fitClasses.slice(),
        growthType: last.growthType,
        genius: last.genius,
        abilities: Dopa.boxer.compose(last.base, style, last.genius, mode),
        perks: last.perks.slice(),
      });
    } else {
      // この state で初めての抽選。乱数の引く順は M1.6 の前と同じ（roll → id）
      const rolled = Dopa.boxer.roll(rng, { name: action.name, style: action.style, mode });
      const id = 'b' + st.seed + '-' + rng.int(1000000);
      setBoxer(st, id, rolled);
      // 1回目の結果を覚える（乱数は引かない）。back で戻って決め直すと、これが出る（D-065）
      st.reroll = { used: info.used, last: drawnRecord(id, rolled, mode.key) };
    }
    st.phase = 'created';
    pushBoxerCreated(st, events);
  }

  // 初期値の引き直し（M1.6・T-172。企画書3節「初期値のガチャと引き直し」）。
  // 名前・スタイル・モードはそのままで、1回目と同じ抽選（Dopa.boxer.roll）をいまの乱数から引き直す。
  // 名前のために乱数は引かない（いまの名前を渡すので cleanName は乱数を引かない）。id も引き直さない
  function onReroll(st, events, rng) {
    const info = rerollState(st);
    const max = cfg().create.rerollMax;
    if (info.used >= max) {
      reject(events, 'noRerollLeft');
      return;
    }
    const keep = st.boxer;
    const rolled = Dopa.boxer.roll(rng, { name: keep.name, style: keep.style, mode: modeOf(st) });
    rolled.name = keep.name;
    setBoxer(st, keep.id, rolled);
    st.reroll = { used: info.used + 1, last: drawnRecord(keep.id, rolled, modeOf(st).key) };
    const counts = rerollCounts(st);
    events.push({ type: 'boxerRerolled', used: counts.used, left: counts.left, max: counts.max });
    pushBoxerCreated(st, events);
  }

  // 抽選で決まったもの（名前・スタイルを除く）の記録。能力はスタイルの+5 と天才型の分を足す前の base で持ち、
  // 決め直したときに Dopa.boxer.compose でかけ直す。mode は引いたときのモード（D-066）
  function drawnRecord(id, rolled, modeKey) {
    return {
      id,
      mode: modeKey,
      height: rolled.height,
      reach: rolled.reach,
      reachKind: rolled.reachKind,
      fitClasses: rolled.fitClasses.slice(),
      growthType: rolled.growthType,
      genius: rolled.genius,
      perks: rolled.perks.slice(),
      base: Object.assign({}, rolled.base),
    };
  }

  function setBoxer(st, id, rolled) {
    st.boxer = {
      id,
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
    st.peakTotal = u().total(st.abilities);
  }

  function pushBoxerCreated(st, events) {
    events.push({
      type: 'boxerCreated',
      name: st.boxer.name,
      style: st.boxer.style,
      height: st.boxer.height,
      reach: st.boxer.reach,
      genius: st.boxer.genius,
      fitClasses: st.boxer.fitClasses.slice(),
      perks: st.perks.slice(),
      // M1.6（T-172）で足した項目
      reels: gachaReels(st),
      reroll: rerollCounts(st),
    });
    for (const key of st.perks) events.push({ type: 'perkGained', perk: key, from: 'create' });
  }

  // 引き直しの記録（M1.6 の前に作った state には無いので、無ければ 0 回とみなす）
  function rerollState(st) {
    return st.reroll || { used: 0, last: null };
  }

  // そのモードで createBoxer すると、記録を捨てて新しく引く（引き直しを1回使う）か（D-066）。
  // 記録がない（まだ引いていない）なら false。mode を持たない記録（D-066 の前の途中の state）はどのモードとも結びつけない
  function needsRedraw(st, modeKey) {
    const last = rerollState(st).last;
    return !!(last && last.mode !== undefined && last.mode !== modeKey);
  }

  // 局面 mode でそのモードを選べないか（記録と違うモードで、引き直しの残りが0。D-066）
  function modeLocked(st, modeKey) {
    return needsRedraw(st, modeKey) && rerollCounts(st).left <= 0;
  }

  function rerollCounts(st) {
    const max = cfg().create.rerollMax;
    const used = rerollState(st).used;
    return { max, used, left: Math.max(0, max - used) };
  }

  // ガチャの目（docs/api.md 7節「M1.6 で足したもの」）。体格1本 → 7能力 → 素質1本の9本。
  // 成長型の手がかりは入れない（プロテストまで伏せる）
  function gachaReels(st) {
    const config = cfg();
    const b = st.boxer;
    const reels = [
      {
        key: 'physique',
        kind: 'physique',
        height: b.height,
        reach: b.reach,
        reachKind: b.reachKind,
        fitClasses: b.fitClasses.slice(),
        gold: false,
      },
    ];
    for (const key of config.abilityKeys) {
      reels.push({
        key,
        kind: 'ability',
        label: u().find(config.abilities, key).label,
        value: u().show(st.abilities[key]),
        rank: u().rankOf(st.abilities[key]),
        gold: false,
      });
    }
    const perks = perkViews(st.perks);
    let faces;
    if (b.genius) faces = ['genius'];
    else {
      faces = [];
      if (perks.some((p) => p.kind !== 'minus')) faces.push('perk');
      if (perks.some((p) => p.kind === 'minus')) faces.push('minus');
      if (!faces.length) faces.push('none');
    }
    reels.push({
      key: 'talent',
      kind: 'talent',
      faces,
      perks,
      gold: !!b.genius || perks.some((p) => p.kind === 'rare'),
    });
    return reels;
  }

  function perkViews(keys) {
    return keys.map((key) => {
      const def = Dopa.perk.get(key);
      return { key, label: def ? def.label : key, note: def ? def.note || '' : '', kind: Dopa.perk.kindOf(key) };
    });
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
    // ジムの候補をここで決める（戻って入り直すと引き直す）
    st.gymCandidates = Dopa.gym.candidates(rng).map((key) => ({ key, name: Dopa.gym.makeName(rng, key) }));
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
    // 1期目が始まると戻れない。保存した選手の配列はもう読まない（先輩は st.seniors に写してある）ので空にする
    // （docs/api.md 7節 L19。T-221。読むのは onChooseSeniors と局面 seniors の view.choices だけ）
    st.savedList = [];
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
      enqueue(st, 'rankAnnounce', { rank: st.gym.rank });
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

  // 全能力に同じだけ足す（試合の伸び）。80以上の半減とモードの上限がかかる
  function addToAll(st, amount, mode) {
    const config = cfg();
    const ignoreHalf = Dopa.perk.ignoreHalfGrowth(st.perks);
    const changes = {};
    for (const key of config.abilityKeys) {
      let g = amount;
      if (!ignoreHalf && st.abilities[key] >= config.halfGrowthAt) g *= config.halfGrowthRate;
      const before = st.abilities[key];
      st.abilities[key] = u().clamp(before + g, 0, mode.abilityCap);
      changes[key] = u().round(st.abilities[key] - before, 2);
    }
    return changes;
  }

  // =========================================================================
  // 1期を進める（spin）
  // =========================================================================
  function runTerm(st, events, rng) {
    const config = cfg();
    const mode = modeOf(st);
    const stage = Dopa.career.stageOf(st);
    const metricStage = Dopa.career.metricStageOf(st);
    const gymDef = Dopa.gym.get(st.gym.key);
    st.spins += 1;
    // 画面が「前の期からの差」を描けるように、スピンの前の能力を控える（docs/api.md 7節）
    st.prevAbilities = u().clone(st.abilities);

    // 1. 出稽古ジムの当たり年
    let lottery = null;
    if (gymDef.lottery) {
      lottery = Dopa.gym.drawLottery(rng, st.gym.key);
      st.gym.lottery = lottery;
      events.push({ type: 'gymLottery', key: lottery.key, label: lottery.label, training: lottery.training, short: lottery.short });
    } else {
      st.gym.lottery = null;
    }

    // 2. ドパゾーン
    const z = Dopa.slot.zoneStep(rng, st.zone, mode, st.perks, !!(lottery && lottery.enterZone));
    st.zone = z.zone;
    if (z.event) events.push({ type: z.event, terms: st.zone.terms });

    // 3. その期に試合があるか（計測の見せ方にも効くので、スロットの前に決める）
    let noFightReason = null;
    if (st.career.retake) noFightReason = 'retake';
    else if (st.pending.noFight) noFightReason = 'injury';
    else if (st.pending.handInjury) noFightReason = 'hand';
    else if (st.gym.rank === 'buried' && rng.chance(config.gymRank.buried.noFightRate)) noFightReason = 'buried';
    const showMetric = !(st.gym.rank === 'buried' || noFightReason);

    // 4. 練習のスロット（リール7本）
    const mult = trainingMultipliers(st, mode, stage);
    const ignoreHalf = Dopa.perk.ignoreHalfGrowth(st.perks);
    const superFrom = Dopa.slot.tierIndex(config.reel.superFrom);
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
      let growth = raw * mult.total;
      // 80以上（Sランク）のリールは伸びが半分。スピンの前の値で決める
      const halved = !ignoreHalf && before >= config.halfGrowthAt;
      if (halved) growth *= config.halfGrowthRate;
      const after = u().clamp(before + growth, 0, mode.abilityCap);
      st.abilities[key] = after;
      events.push({
        type: 'reelStopped',
        ability: key,
        tier: tier.key,
        growth: u().round(after - before, 2),
        before: u().show(before),
        after: u().show(after),
        metric: showMetric ? Dopa.slot.metric(key, tier.key, before, metricStage) : Dopa.slot.noMetric(tier.key),
        rankUp: u().rankOf(after) !== u().rankOf(before),
        halved,
      });
      // 超特大以上のリールは、その能力の「〇〇の才」を得る抽選
      if (Dopa.slot.tierIndex(tier.key) >= superFrom) {
        const got = Dopa.perk.fromReel(rng, key, st.perks);
        if (got) {
          st.perks.push(got);
          events.push({ type: 'perkGained', perk: got, from: 'reel' });
        }
      }
    }
    events.push({ type: 'growthDetail', parts: mult.parts });

    // 5. 試合
    let fightResultKey = null;
    if (stage === 'highschool' && !st.career.retake) {
      runAmateur(st, events, rng, mode);
    } else if (!noFightReason) {
      fightResultKey = runProFight(st, events, rng, mode);
    } else {
      st.career.noWinTerms += 1;
      events.push({
        type: 'fightResult',
        result: 'noFight',
        reason: noFightReason,
        reasonLabel: config.labels.noFightReason[noFightReason], // L6（T-221）
      });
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
        st.abilities[key] = u().clamp(before + decline[key], 0, mode.abilityCap);
        changes[key] = u().round(st.abilities[key] - before, 2);
      }
      events.push({ type: 'declined', changes });
    }

    // 8. ガラスの拳（次の期の試合がなくなる）
    if (st.perks.indexOf('glassHands') >= 0) {
      const rate = u().find(config.perks.minus, 'glassHands').effect.handInjuryRate;
      if (rng.chance(rate)) nextPending.handInjury = true;
    }

    // 9. 節目の進み（プロテスト・昇格・ランカー入り・挑戦の抽選・王座の選択・引退勧告）
    progressEndOfTerm(st, events, rng, mode);

    finishTermBookkeeping(st, nextPending, mode, events, rng, false);
  }

  function finishTermBookkeeping(st, nextPending, mode, events, rng, stopped) {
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
  function strengthLabel(diff) {
    for (const band of cfg().fight.strengthBands) if (diff >= band.from) return band.label;
    return cfg().fight.strengthBands[cfg().fight.strengthBands.length - 1].label;
  }

  function runProFight(st, events, rng, mode) {
    const config = cfg();
    const kindKey = Dopa.career.fightKindFor(st);
    const kind = Dopa.fight.kind(kindKey);
    const isTitleFight = /^title/.test(kindKey);
    const titleAtStake = kindKey === 'defense' ? st.career.title : isTitleFight ? titleKeyOfFight(kindKey) : null;

    const opponent = Dopa.fight.makeOpponent(rng, {
      kindKey,
      weightClass: st.boxer.weightClass,
      titleKey: kindKey === 'defense' ? st.career.title : st.career.targetTitle,
      defenses: st.career.defenses,
      ranked: st.career.ranked,
      rankPos: st.career.rankPos,
      gymRank: st.gym.rank,
      shift: st.boxer.shift,
      mode,
    });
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

    events.push({
      type: 'fightStarted',
      kind: kindKey,
      label: kind.label,
      rounds: kind.rounds,
      titleAtStake,
      opponent: {
        name: opponent.name,
        style: opponent.style,
        styleLabel: opponent.styleLabel,
        strength: strengthLabel(own.value - opponent.power),
      },
    });

    const outcome = Dopa.fight.resolve(rng, {
      own: own.value,
      opponentPower: opponent.power,
      abilities: st.abilities,
      weightClass: st.boxer.weightClass,
      perks: st.perks,
      rounds: kind.rounds,
    });
    const log = Dopa.fight.roundLog(
      rng,
      { abilities: st.abilities, opponentPower: opponent.power, rounds: kind.rounds },
      outcome
    );
    for (const row of log) events.push({ type: 'fightRound', round: row.round, own: row.own, opponent: row.opponent });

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

    // ランキングの動き
    let rankDelta = 0;
    if (c.ranked && c.rankPos > 0) {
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
    });

    // 王座の得失
    if (isTitleFight) {
      c.nextFight = null;
      const titleKey = titleAtStake;
      if (outcome.won) {
        c.title = titleKey;
        const bestBefore = c.bestTitle;
        c.bestTitle = betterTitle(c.bestTitle, titleKey);
        // 最高位が上がったときの階級を残す（L17。T-221）。同じ格の王座を別の階級で獲っても、最初の階級のまま
        if (c.bestTitle !== bestBefore) c.bestTitleWeightClass = st.boxer.weightClass;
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
      }
    } else if (kindKey === 'defense') {
      if (outcome.won) {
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
          rankAfter: c.rankPos, // 王座を失ったあとの順位（L19。T-221）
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
      note: hurt.note,
      at,
      effect: hurt.retire ? 'retire' : hurt.noFight ? 'noFight' : 'training',
    });
    if (hurt.retire) {
      retire(st, events, 'doctorStop');
      return true;
    }
    if (hurt.nextTrainingRate) nextPending.trainingRate = hurt.nextTrainingRate;
    if (hurt.noFight) nextPending.noFight = true;
    if (hurt.rankDelta && st.career.ranked && st.career.rankPos > 0) {
      st.career.rankPos = u().clamp(
        st.career.rankPos - hurt.rankDelta,
        cfg().career.ranking.top,
        cfg().career.ranking.entryPosition
      );
    }
    nextPending.injuryLabel = hurt.label;
    // 中傷・重傷は1画面出す（企画書「怪我の知らせ」。軽傷は帯だけ）
    // at（試合のあとか練習のあとか）は局面 injury の view.current.at になる（L15。T-221）
    if (hurt.severity !== 'light') enqueue(st, 'injury', { severity: hurt.severity, label: hurt.label, note: hurt.note, at });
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

    // 見込みの低い期が続いた数（T-202 の E2。docs/api.md 7節）。プロになったあとの毎期の終わりに、
    // 勧告が出るかどうかによらず数える。乱数は引かない（titleHopeChance は乱数を使わない）。
    // 勧告の画面の「もう挑戦の声はかからない」（view.current.hopeless）が読むだけで、ほかの規則には効かない
    const hopeNow = Dopa.career.titleHopeChance(st, mode);
    c.hopelessTerms = hopeNow < config.career.advice.hopelessRate ? (c.hopelessTerms || 0) + 1 : 0;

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
      // 防衛の回数ではなく期の数で数えるのは、引き分けが続くと回数が増えないため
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
    // プロテストの記録（L16。T-221）。taken は受けた回数（合格した回を含む。免除は 0）
    const taken = c.proTest ? c.proTest.taken : 0;
    if (c.license) {
      c.proTest = { taken, passed: true, exempt: true, total: null, need: mode.proTestTotal };
      const startClass = licenseToClass(c.license);
      enqueue(st, 'proTest', { passed: true, exempt: true, license: c.license, startClass });
      events.push({ type: 'proTestResult', passed: true, exempt: true, license: c.license, startClass });
      return;
    }
    const total = u().total(st.abilities);
    c.proTest = { taken: taken + 1, passed: total >= mode.proTestTotal, exempt: false, total: u().show(total), need: mode.proTestTotal };
    if (total >= mode.proTestTotal) {
      enqueue(st, 'proTest', { passed: true, exempt: false, license: null, startClass: 'c', total: u().show(total) });
      events.push({ type: 'proTestResult', passed: true, exempt: false, startClass: 'c', total: u().show(total) });
      return;
    }
    c.proTestAttempts += 1;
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
    if (!canRetry) retire(st, events, 'proTestFailed');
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
      // 王者への勧告を受けた引退は「勇退」（花道）。ふつうの勧告（advised）にはしない
      retire(st, events, champion ? 'honorable' : 'advised');
      finish(st, events);
      return;
    }
    st.career.refusals += 1;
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
        // 選べないモード（D-066 の modeLocked）は出さない。actions に出る操作は、はじかれない
        for (const m of cfg().modes) if (!modeLocked(st, m.key)) out.push({ type: 'chooseMode', mode: m.key });
        break;
      case 'create':
        for (const s of cfg().styles) out.push({ type: 'createBoxer', style: s.key });
        break;
      case 'created':
        out.push({ type: 'next' });
        // 引き直しが残っているときだけ（M1.6・T-172）
        if (rerollCounts(st).left > 0) out.push({ type: 'reroll' });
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
    };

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
      view.abilities = config.abilityKeys.map((key) => ({
        key,
        label: u().find(config.abilities, key).label,
        value: u().show(st.abilities[key]),
        rank: u().rankOf(st.abilities[key]),
        // 前の期からの差（docs/api.md 7節）。画面に出すのと同じ丸めで引く
        delta: st.prevAbilities ? u().show(st.abilities[key]) - u().show(st.prevAbilities[key]) : 0,
      }));
      view.total = u().show(u().total(st.abilities));
      view.totalRank = u().rankOf(u().total(st.abilities));
    }
    view.perks = perkViews(st.perks);
    // M1.6（T-172）：引き直しの回数はどの局面にもある。ガチャの目は created のときだけ
    view.reroll = rerollCounts(st);
    view.gacha = st.phase === 'created' && st.boxer && st.abilities ? { reels: gachaReels(st) } : null;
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
        evaluation: u().round(Dopa.career.evaluation(st), 2),
      };
      view.progress = Dopa.career.progress(st);
    }
    view.choices = buildChoices(st);
    // M2（T-202。docs/api.md 7節「M2 で足したもの」）。どれも乱数を引かず、state を書き換えない
    view.seniorBonus = u().round(st.seniorBonus || 0, 4); // E3
    view.condition = conditionOf(st); // E4
    if (st.phase === 'advice' && view.current) Object.assign(view.current, adviceExtras(st, view.current)); // E2
    if (st.phase === 'classChange' && view.current) Object.assign(view.current, classChangeExtras(st, view.current)); // T-205
    return view;
  };

  // T-205：階級の変更の画面に足すもの（残りの回数と、昇格のときの昇格先の級の表示名）。
  // 画面で config.classShift.maxChanges − career.classChanges を引き算しないように（M2 の K5）
  function classChangeExtras(st, current) {
    const max = cfg().classShift.maxChanges;
    const used = st.career ? st.career.classChanges : 0;
    const out = { left: Math.max(0, max - used), max };
    if (current.at === 'promote') {
      const def = Dopa.career.classDef(current.to);
      out.toLabel = def ? def.label : null;
    }
    return out;
  }

  // E4：次の spin で進む期に効くと決まっているもの（docs/api.md 7節の表の順）
  function conditionOf(st) {
    const config = cfg();
    if (!st.career || st.ending) return [];
    const p = st.pending;
    const out = [];
    // 高校の期（受け直しでない）はアマの大会が必ずあり、怪我やガラスの拳で試合がなくならない（runTerm）。
    // その期は noFight を立てず、hand も入れない（効くと決まっているものだけを入れる）
    const amateur = st.career.classKey === 'highschool' && !st.career.retake;
    if (p.injuryLabel) {
      const def = config.injury.severity.find((s) => s.label === p.injuryLabel);
      // 怪我は言い方（label）だけ。具体的な言い方（note）は入れない（CLAUDE.md、D-073）
      out.push({
        key: 'injury',
        severity: def ? def.key : null,
        label: p.injuryLabel,
        trainingRate: p.trainingRate,
        noFight: !amateur && !!p.noFight,
      });
    }
    // label は L3 の言い方（L15。T-221）
    const said = config.labels.condition;
    if (p.handInjury && !amateur) out.push({ key: 'hand', noFight: true, label: said.hand });
    if (st.career.retake) out.push({ key: 'retake', noFight: true, label: said.retake });
    if (p.classChangeTerm) {
      out.push({ key: 'classChange', trainingRate: config.classShift.changeTrainingRate, label: said.classChange });
    }
    if (p.transferTerm) out.push({ key: 'transfer', trainingRate: config.gymTransfer.trainingRate, label: said.transfer });
    return out;
  }

  // E2：引退勧告の画面に足すもの（言い切るか、断ったあとの倍率、次に断るとジムを離れるか）
  function adviceExtras(st, current) {
    const config = cfg();
    const champion = !!current.champion;
    const refusals = st.career.refusals;
    const rate = config.training.distrustRate;
    return {
      hopeless: !champion && (st.career.hopelessTerms || 0) >= config.career.advice.hopelessTerms,
      trustRate: u().round(Math.pow(rate, refusals), 4),
      trustRateIfRefused: u().round(Math.pow(rate, refusals + 1), 4),
      leavesIfRefused: !champion && refusals + 1 >= config.career.advice.maxRefusals,
    };
  }

  // E1：王座を獲ったあとの選択の、次の試合の勝率の目安と相手の強さの言い方。乱数を引かない。
  // 相手は真ん中の値（Dopa.fight.opponentCenter）、自分はドパゾーンと相手のスタイルの相性を入れない試合力。
  // 引き分けは分けない（titleHopeChance の勝ちの部分と同じ考え方。D-073）
  function titleOdds(st, kindKey, titleKey) {
    const config = cfg();
    if (!titleKey || !kindKey) return {};
    const kind = Dopa.fight.kind(kindKey);
    const opponent = Dopa.fight.opponentCenter({
      kindKey,
      weightClass: st.boxer.weightClass,
      titleKey,
      defenses: st.career.defenses,
      ranked: st.career.ranked,
      rankPos: st.career.rankPos,
      gymRank: st.gym.rank,
      shift: st.boxer.shift,
      mode: modeOf(st),
    });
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
    const diff = own - opponent;
    return {
      chance: u().round(u().logistic(diff, config.fight.logisticScale), 3),
      strength: strengthLabel(diff),
    };
  }

  // E5：「おまかせ」の名前（docs/api.md 3節）。state も乱数も変えない。state.seed と n だけで決まる
  engine.suggestName = function (state, n) {
    const seed = state && state.seed !== undefined ? state.seed : 1;
    return Dopa.boxer.nameAt(seed, n);
  };

  // 局面 seniors の view.choices に足すもの（docs/api.md 7節 L18。T-221）。記録から作るだけで、state も乱数も変えない。
  // st.seniors（連れていく先輩の写し）には入れない
  function seniorExtras(s) {
    const rec = s.record || {};
    const wc = typeof s.bestTitleWeightClass === 'string' && Dopa.weight.get(s.bestTitleWeightClass) ? s.bestTitleWeightClass : null;
    return {
      record: { w: rec.w || 0, l: rec.l || 0, d: rec.d || 0, ko: rec.ko || 0 },
      createdAt: typeof s.createdAt === 'string' ? s.createdAt : null,
      bestTitleLabel: Dopa.career.bestTitleLabel(s.bestTitle),
      bestTitleWeightClass: wc,
      bestTitleWeightClassLabel: Dopa.record.weightClassLabel(wc),
      perksDetail: perkViews(s.perks || []),
    };
  }

  function buildChoices(st) {
    const config = cfg();
    switch (st.phase) {
      case 'mode':
        return config.modes.map((m) => ({
          key: m.key,
          label: m.label,
          note: m.note,
          abilityCap: m.abilityCap, // M1.6 からどのモードも100（画面には出さない）
          growthRate: m.growthRate, // 経験値の基礎の倍率（通常 1.0。M1.6・T-170）
          // D-066（T-172）：選ぶと引き直しを1回使う（引いた選手と別のモード）か、残りが0で選べないか
          usesReroll: needsRedraw(st, m.key),
          locked: modeLocked(st, m.key),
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
        return st.savedList.map((s) => Object.assign(Dopa.senior.describe(st.boxer.style, st.boxer.weightClass, s), seniorExtras(s)));
      case 'gym':
        return st.gymCandidates.map((c) => {
          const def = Dopa.gym.get(c.key);
          const stage = 'highschool';
          const total = u().total(st.abilities);
          return {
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
          };
        });
      case 'titleChoice': {
        // E1（T-202）：defend と moveUp に chance（勝率の目安）と strength（相手の強さの言い方）
        const out = [
          Object.assign(
            { key: 'defend', label: '防衛戦に出る', defenses: st.career.defenses },
            titleOdds(st, 'defense', st.career.title)
          ),
        ];
        const next = Dopa.career.titleDef(st.career.title) && Dopa.career.titleDef(st.career.title).next;
        if (next) {
          out.push(
            Object.assign(
              { key: 'moveUp', label: Dopa.career.titleDef(next).label + 'に挑む', title: next },
              titleOdds(st, Dopa.career.titleDef(next).fight, next)
            )
          );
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
