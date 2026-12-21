'use strict';
// 通しプレイ1万回（T-303）の中身。テストの入口は tests/flow/through.test.js、
// 複数のワーカーに分ける所は tests/flow/through-worker.js。このファイルは `.test.js` で終わらないので、
// `node --test tests/`（tests/index.js）は単独のテストとして読み込まない。
//
// 1回の遊び（run）は、(シード, モード, 先輩の有無) だけで全部決まる。ランダムな操作は、シードから作った
// 専用の乱数（エンジンの乱数とは別）で選ぶので、同じシードなら同じ操作の並びになる。
// 落ちたときは、シード・モード・先輩の有無・操作の並び（アクションの配列）を失敗の文に入れる。
// 並びは replay() にそのまま渡せる（作成から引退まで同じ state になる）。

const assert = require('node:assert');

// エンジンは別の realm（vm）で動くので、配列やオブジェクトのプロトタイプがこちらと違う。
// 中身だけを比べるため、structuredClone でこちらの realm に写してから deepStrictEqual にかける
function eq(actual, expected, message) {
  assert.deepStrictEqual(structuredClone(actual), structuredClone(expected), message);
}

// ---------------------------------------------------------------------------
// 企画書から先に決めた「こうなるはず」（実装の関数を使わずに書く）
// ---------------------------------------------------------------------------

// docs/api.md 7節 E28：期の呼び方は期の番号だけから作る
function termLabelSpec(Dopa, term) {
  const c = Dopa.config.career;
  const season = term % c.termsPerYear === 0 ? '春' : '秋';
  if (term < c.highschoolTerms) return '高' + (Math.floor(term / c.termsPerYear) + 1) + season;
  return c.startAge + Math.floor(term / c.termsPerYear) + '歳 ' + season;
}

// 企画書18節「保存する選手データ」の項目（保存の記録のキー。createdAt は UI が足すので入れない）
const RECORD_KEYS = [
  'id', 'name', 'nickname', 'style', 'height', 'reach', 'abilities', 'total', 'perks', 'growthType', 'genius',
  'gym', 'gymHistory', 'weightClass', 'classHistory', 'rankHistory', 'fights', 'injuries',
  'mode', 'age', 'record', 'bestStreak', 'bestTitle', 'defenses', 'titleClasses', 'ending', 'refusals', 'titles',
  'seniors', 'inherited', 'rank',
];

const TITLE_ORDER = ['none', 'ranked', 'domestic', 'pacific', 'world'];

// ---------------------------------------------------------------------------
// ランダムな操作の方針（1回の遊びごとに、シードから決まる）
// ---------------------------------------------------------------------------
// 問いごとに「はい」の確率を 0 / 0.25 / 0.5 / 0.75 / 1 から選ぶ。0 と 1 を入れるのは、
// 「勧告を全部断る」「移籍を全部受ける」のような偏った遊び方も通すため
const RATES = [0, 0.25, 0.5, 0.75, 1];
const BACK_RATES = [0, 0.05, 0.3];
const QUIT_RATES = [0, 0.02, 0.15];
const WEIGHTS = [0.2, 1, 4];
const NAMES = [undefined, '', '  ', 'ア', 'テストたろう', 'ながいなまえをいれてみるよ', 'a\u0007b', '🥊🥊'];

function makePolicy(Dopa, seed) {
  const r = Dopa.rng.create((Dopa.rng.toSeed(seed) ^ 0x7f4a7c15) >>> 0);
  const policy = {
    back: r.pick(BACK_RATES),
    quit: r.pick(QUIT_RATES),
    advice: r.pick(RATES),
    transfer: r.pick(RATES),
    retake: r.pick(RATES),
    cancel: r.pick(RATES),
    withSeniors: r.chance(0.25),
    seniorsMax: r.between(0, 3),
    nameIndex: r.int(NAMES.length),
    title: { defend: r.pick(WEIGHTS), moveUp: r.pick(WEIGHTS), changeClass: r.pick(WEIGHTS), retire: r.pick(WEIGHTS) },
    // 操作を選ぶ乱数は、方針を作った続きから引く
    pick: r,
  };
  return policy;
}

function chooseAction(policy, st, actions, pool) {
  const r = policy.pick;
  const types = (type) => actions.filter((a) => a.type === type);
  const back = types('back')[0];
  if (back && r.chance(policy.back)) return back;
  switch (st.phase) {
    case 'create': {
      const a = r.pick(actions);
      const name = NAMES[policy.nameIndex];
      return name === undefined ? a : Object.assign({}, a, { name });
    }
    case 'seniors': {
      const ids = r.shuffle(pool.map((s) => s.id)).slice(0, policy.seniorsMax);
      return { type: 'chooseSeniors', ids };
    }
    case 'term': {
      const quit = types('quit')[0];
      if (quit && r.chance(policy.quit)) return quit;
      return types('spin')[0];
    }
    case 'transfer':
      return { type: 'answer', yes: r.chance(policy.transfer) };
    case 'advice':
      return { type: 'answer', yes: r.chance(policy.advice) };
    case 'proTest': {
      if (actions.some((a) => a.type === 'answer')) return { type: 'answer', yes: r.chance(policy.retake) };
      return types('next')[0];
    }
    case 'titleChoice': {
      const list = actions.filter((a) => a.type === 'titleAction');
      return r.weighted(list, (a) => policy.title[a.choice]);
    }
    case 'classChange': {
      const cancel = types('cancel')[0];
      if (cancel && r.chance(policy.cancel)) return cancel;
      return r.pick(types('chooseWeightClass'));
    }
    default: {
      // mode / created / weightClass / gym / rankAnnounce / promote / milestone / injury / result の操作は、出せるものから選ぶ
      const forward = actions.filter((a) => a.type !== 'back');
      return r.pick(forward);
    }
  }
}

// ---------------------------------------------------------------------------
// 保存される先輩（保存の往復を通したもの）
// ---------------------------------------------------------------------------
// 先輩の元は、決めたシードで、先輩なしの遊びを最後まで通した選手。ドクターストップ以外の6人を、
// serialize → parse で読み直した記録（localStorage から読んだ形）にして先輩として使う
const POOL_SEEDS_FROM = 900001;
const POOL_SIZE = 6;

function buildPool(Dopa) {
  const records = [];
  for (let seed = POOL_SEEDS_FROM; records.length < POOL_SIZE && seed < POOL_SEEDS_FROM + 200; seed += 1) {
    // 先輩の元の遊びも、ほかの遊びと同じ検査（runOne）を通す。落ちたら、同じ形の失敗の文が出る
    const { record } = runOne(Dopa, seed, [], { forceNoSeniors: true });
    if (record) records.push(record);
  }
  assert.strictEqual(records.length, POOL_SIZE, '先輩の元になる選手が' + POOL_SIZE + '人そろわない');
  const parsed = Dopa.save.parse(Dopa.save.serialize(records));
  assert.strictEqual(parsed.broken, 0);
  return parsed.records;
}

// ---------------------------------------------------------------------------
// 1回の遊び
// ---------------------------------------------------------------------------
const GUARD = 6000;
const MUTATION_EVERY = 4;

function emptyTally() {
  return {};
}
function bump(tally, key) {
  tally[key] = (tally[key] || 0) + 1;
}

function tallyAction(tally, st, action) {
  switch (action.type) {
    case 'back':
    case 'quit':
    case 'spin':
    case 'cancel':
      bump(tally, action.type);
      break;
    case 'titleAction':
      bump(tally, 'titleAction:' + action.choice);
      break;
    case 'answer':
      bump(tally, st.phase + ':' + (action.yes ? 'yes' : 'no'));
      break;
    case 'chooseWeightClass':
      bump(tally, st.phase === 'classChange' ? 'classChange:choose' : 'weightClass:choose');
      break;
    case 'chooseSeniors':
      bump(tally, 'seniors:' + action.ids.length);
      break;
    case 'chooseGym':
      bump(tally, 'gym:choose');
      break;
    case 'createBoxer':
      bump(tally, action.name === undefined ? 'create:autoName' : 'create:withName');
      break;
    default:
      break;
  }
}

// 能力の天井（企画書3節「素質の天井」：選手作成で決めた素の天井 ＋ 持っている〇〇の才の +5、上限100）。
// state.boxer.ceilings（docs/api.md 7節 M6-2）と特殊能力から、エンジンの関数を使わずに計算する
const TALENT_BONUS = 5;
const ABILITY_LIMIT = 100;
function ceilingSpec(Dopa, st, key) {
  const base = st.boxer.ceilings[key];
  assert.ok(Number.isInteger(base) && base >= 1 && base <= ABILITY_LIMIT, 'state.boxer.ceilings.' + key + ' がおかしい: ' + base);
  const talent = Dopa.config.perks.talents.find((t) => t.ability === key);
  const own = talent && (st.perks || []).indexOf(talent.key) >= 0;
  return Math.min(ABILITY_LIMIT, base + (own ? TALENT_BONUS : 0));
}

// 各手のあとに state が満たすべきこと（安いものだけ。毎手見る）
function checkStep(Dopa, st, where) {
  if (st.boxer && st.abilities && st.mode) {
    for (const key of Dopa.config.abilityKeys) {
      const v = st.abilities[key];
      // M6：能力の上限は、モードの一律の上限ではなく、能力ごとの素質の天井（才込み、上限100）。天井は選手作成のあとにある
      const cap = st.boxer.ceilings ? ceilingSpec(Dopa, st, key) : ABILITY_LIMIT;
      if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > cap + 1e-9) {
        assert.fail(key + ' が範囲外: ' + v + '（天井 ' + cap + '）' + where());
      }
    }
  }
  if (st.career) {
    const r = st.career.record;
    if (r.w + r.l + r.d !== r.fights) assert.fail('勝＋敗＋分 が試合数に合わない: ' + JSON.stringify(r) + where());
    if (r.ko > r.w) assert.fail('KO勝ちが勝ちより多い' + where());
  }
}

// 1人を作成から引退まで遊ばせる。例外はそのまま投げる（失敗の文は runOne が付ける）。
// opts.actions を渡すと、方針を使わずにその並びを流す（replay）
function playRun(Dopa, seed, pool, opts) {
  const o = opts || {};
  const policy = makePolicy(Dopa, seed);
  const modes = Dopa.config.modes.map((m) => m.key);
  const mode = o.mode || modes[Math.abs(Math.floor(seed)) % modes.length];
  const withSeniors = o.forceNoSeniors ? false : o.withSeniors !== undefined ? o.withSeniors : policy.withSeniors && pool.length > 0;
  const tally = emptyTally();
  const actionsDone = [];
  const retiredEvents = [];
  const where = () => ' （seed=' + seed + ' / mode=' + mode + ' / 操作 ' + actionsDone.length + ' 手目）';

  let st = withSeniors ? Dopa.engine.create({ seed, mode, saved: pool }) : Dopa.engine.create({ seed });
  let lastSeniors = null;
  let seniorCtx = null;
  let guard = 0;
  // apply が渡した state を書き換えないことは、全部の手で JSON にして比べる（重い）ので、4回に1回（seed が4の倍数）の遊びで見る。
  // 1万回のうち2500回。ほかの検査は毎回、毎手見る。play.test.js の600回は全部の遊びで見ている
  const checkMutation = o.checkMutation !== undefined ? o.checkMutation : seed % MUTATION_EVERY === 0;

  while (st.phase !== 'result') {
    guard += 1;
    if (guard > GUARD) assert.fail('終わらない（phase=' + st.phase + '）' + where());

    const actions = Dopa.engine.actions(st);
    if (!actions.length) assert.fail('出せる操作がない（phase=' + st.phase + '）' + where());
    const view = Dopa.engine.view(st);
    if (view.phase !== st.phase) assert.fail('view の局面が state と違う' + where());
    JSON.stringify(view); // view はどの画面でも作れて、JSON にできる

    let action;
    if (o.actions) {
      action = o.actions[actionsDone.length];
      if (!action) assert.fail('操作の並びが足りない' + where());
    } else if (st.phase === 'mode') {
      action = { type: 'chooseMode', mode };
    } else {
      action = chooseAction(policy, st, actions, withSeniors ? pool : []);
    }
    // 出す操作は、actions が出したものだけ（replay では並びがそのまま通る）
    if (!o.actions && !actions.some((a) => a.type === action.type)) {
      assert.fail('actions にない操作を選んだ: ' + action.type + ' / phase=' + st.phase + where());
    }

    tallyAction(tally, st, action);
    actionsDone.push(action);
    if (action.type === 'chooseSeniors') {
      lastSeniors = action.ids.slice();
      seniorCtx = { style: st.boxer.style, weightClass: st.boxer.weightClass }; // 先輩の相性は、選んだときの自分のスタイルと階級で決まる
    }

    const before = checkMutation ? JSON.stringify(st) : null;
    const out = Dopa.engine.apply(st, action);
    if (checkMutation && JSON.stringify(st) !== before) assert.fail('apply が渡した state を書き換えた: ' + action.type + where());
    const rejected = out.events.find((e) => e.type === 'rejected');
    if (rejected) assert.fail('actions の操作がはじかれた: ' + st.phase + ' / ' + JSON.stringify(action) + ' / ' + rejected.reason + where());
    if (action.type === 'spin') {
      if (!out.state.ending && out.state.term !== st.term + 1) assert.fail('spin で期が1つだけ進まない' + where());
      if (out.state.ending && out.state.term !== st.term && out.state.term !== st.term + 1) assert.fail('spin で期が2つ以上進んだ' + where());
    }
    if (checkMutation) JSON.stringify(out.events); // イベントは JSON にできる素の値だけ
    for (const e of out.events) if (e.type === 'retired') retiredEvents.push(e);
    st = out.state;
    checkStep(Dopa, st, where);
  }

  // 結果の局面では、出せる操作が「finish」だけで、押しても二重に引退しない
  const last = Dopa.engine.actions(st);
  if (last.length !== 1 || last[0].type !== 'finish') assert.fail('結果の局面の操作が finish だけでない: ' + JSON.stringify(last) + where());
  const fin = Dopa.engine.apply(st, last[0]);
  if (fin.events.some((e) => e.type === 'retired' || e.type === 'rejected')) assert.fail('finish で retired か rejected が出た' + where());

  return { st, seed, mode, withSeniors, policy, actions: actionsDone, retiredEvents, lastSeniors, seniorCtx, tally };
}

// 先輩1人の成長ボーナス（企画書11節）。評価ランク別の%と、相性の倍率
const SENIOR_PERCENT = { S: 0.05, A: 0.04, B: 0.03, C: 0.02, D: 0.01, E: 0.01, F: 0.01, G: 0.01 };
const GYM_FACE = 0.02;
function seniorBonusSpec(Dopa, rec, own) {
  const order = Dopa.config.weightClasses.map((w) => w.key);
  const near = Math.abs(order.indexOf(rec.weightClass) - order.indexOf(own.weightClass)) <= 1;
  const same = rec.style === own.style;
  const rate = same && near ? 1.5 : same ? 1.2 : near ? 0.9 : 0.6;
  assert.ok(rec.rank in SENIOR_PERCENT, '先輩の評価ランクがおかしい: ' + rec.rank);
  return (SENIOR_PERCENT[rec.rank] + ((rec.perks || []).indexOf('gymFace') >= 0 ? GYM_FACE : 0)) * rate;
}

// 引退したあとの確かめ。保存される選手は、保存の記録を返す
function checkRun(Dopa, run, pool) {
  const { st, seed, mode } = run;
  const config = Dopa.config;
  const where = () => ' （seed=' + seed + ' / mode=' + mode + '）';
  const ENDING_KEYS = config.career.endings.map((e) => e.key);

  // 引退がちょうど1回
  assert.strictEqual(run.retiredEvents.length, 1, 'retired が' + run.retiredEvents.length + '回出た' + where());
  assert.strictEqual(run.retiredEvents[0].ending, st.ending, 'retired の形と state.ending が違う' + where());
  assert.ok(ENDING_KEYS.indexOf(st.ending) >= 0, '知らない引退の形: ' + st.ending + where());
  assert.ok(st.result, '結果カードがない' + where());
  assert.strictEqual(st.result.ending, st.ending);
  assert.strictEqual(st.mode, mode);
  assert.ok(st.mode === 'normal' || st.mode === 'veryEasy', '知らないモード（easy は veryEasy に読み替える）: ' + st.mode + where());

  // 能力：0 以上、能力ごとの天井（才込み、上限100）以下（毎手も見ている。ここは最後の状態の念押し）
  for (const key of config.abilityKeys) {
    const v = st.abilities[key];
    const cap = ceilingSpec(Dopa, st, key);
    assert.ok(typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= cap + 1e-9, key + ' が範囲外: ' + v + '（天井 ' + cap + '）' + where());
  }

  // 戦績
  const r = st.career.record;
  assert.strictEqual(r.w + r.l + r.d, r.fights, '勝＋敗＋分 が試合数に合わない' + where());
  assert.ok(r.ko <= r.w, 'KO勝ちが勝ちより多い' + where());
  for (const key of ['w', 'l', 'd', 'ko', 'fights']) assert.ok(Number.isInteger(r[key]) && r[key] >= 0, key + ' が負か整数でない' + where());
  const proFights = st.history.fights.filter((f) => f.kind !== 'amateur');
  assert.strictEqual(proFights.length, r.fights, 'プロの試合の記録の数と戦績が合わない' + where());
  assert.strictEqual(st.result.record.fights, r.fights, '結果カードの戦績が state と違う' + where());
  assert.strictEqual(st.result.record.w + st.result.record.l + st.result.record.d, st.result.record.fights);

  // 級・ランキング・王座・年齢
  assert.ok(['highschool', 'c', 'b', 'a'].indexOf(st.career.classKey) >= 0, '知らない級: ' + st.career.classKey + where());
  assert.ok(st.career.rankPos >= 0 && st.career.rankPos <= config.career.ranking.entryPosition, 'ランキングが範囲外' + where());
  assert.ok(TITLE_ORDER.indexOf(st.career.bestTitle) >= 0, '知らない最高位' + where());
  if (st.career.title) {
    assert.ok(['honorable', 'doctorStop', 'ageLimit', 'quit'].indexOf(st.ending) >= 0, '王座を持ったまま想定外の形で引退した: ' + st.ending + where());
  }
  const age = Dopa.career.ageOf(st.term);
  assert.ok(age >= config.career.startAge && age <= config.career.hardRetireAge, '年齢が範囲外: ' + age + where());
  if (st.mode === 'veryEasy') assert.notStrictEqual(st.ending, 'doctorStop', '接待でドクターストップ' + where());

  // 先輩
  const used = run.lastSeniors || [];
  eq(st.seniors.map((s) => s.id), used, '連れていった先輩が操作と違う' + where());
  if (used.length) {
    assert.ok(st.seniorBonus > 0, '先輩のボーナスが付いていない' + where());
    // 先輩の成長ボーナスの合計は、1人ずつの「評価ランクの%（S5・A4・B3・C2・D以下1）× 相性（企画書11節）」の和そのまま
    // （ジムの看板の +2% は、その人のランクの%に足す）。上限はない（M6：D-142 (4)）
    assert.ok(run.seniorCtx, '先輩を選んだときの自分のスタイル・階級が控えられていない' + where());
    const expected = used.reduce((sum, id) => sum + seniorBonusSpec(Dopa, pool.find((p) => p.id === id), run.seniorCtx), 0);
    assert.ok(Math.abs(st.seniorBonus - expected) < 1e-9, '先輩のボーナスが相性をかけた和と違う: ' + st.seniorBonus + ' / ' + expected + where());
  } else {
    assert.ok(!st.seniorBonus, '先輩がいないのにボーナスがある' + where());
  }

  // 保存されるのはドクターストップ以外だけ（D-005）。toRecord が null なのもドクターストップだけ
  const record = Dopa.save.toRecord(st);
  const saves = st.ending !== 'doctorStop';
  assert.strictEqual(run.retiredEvents[0].saved, saves, 'retired の saved が引退の形と合わない' + where());
  assert.strictEqual(st.result.saved, saves, '結果カードの saved が引退の形と合わない' + where());
  if (!saves) {
    assert.strictEqual(record, null, 'ドクターストップが保存された' + where());
    return { record: null, wire: null };
  }
  assert.ok(record, st.ending + ' が保存されない' + where());
  const wire = checkRecord(Dopa, st, record, used, where);
  return { record, wire };
}

// 保存の記録の確かめ（往復を含む）
function checkRecord(Dopa, st, record, usedSeniors, where) {
  const config = Dopa.config;
  assert.strictEqual(Dopa.save.isValid(record), true, 'isValid が偽' + where());

  // 往復：toRecord → serialize → parse が同じ記録に戻る（rankHistory・fights・injuries・termLabel も含む）
  const text = Dopa.save.serialize([record]);
  const out = Dopa.save.parse(text);
  assert.strictEqual(out.broken, 0, '保存データが壊れている' + where());
  assert.strictEqual(out.records.length, 1, '往復で記録の数が変わった' + where());
  eq(out.records[0], record, '往復で記録が変わった' + where());
  assert.strictEqual(Dopa.save.serialize(out.records), text, '往復のあとの serialize が違う' + where());
  assert.ok(config.ranks.some((x) => x.rank === record.rank), '評価ランクがおかしい: ' + record.rank + where());

  // 名鑑に入る項目が state と合っている
  assert.strictEqual(record.id, st.boxer.id);
  assert.strictEqual(record.ending, st.ending);
  assert.strictEqual(record.mode, st.mode);
  // 企画書18節「保存する選手データ」の項目（作成日時は UI が足すので、ここでは見ない）が、全部あって、state と合っている
  for (const key of RECORD_KEYS) assert.ok(key in record && record[key] !== undefined, '記録に ' + key + ' がない' + where());
  const expectedScalars = {
    name: st.boxer.name, style: st.boxer.style, height: st.boxer.height, reach: st.boxer.reach, growthType: st.boxer.growthType,
    genius: st.boxer.genius, weightClass: st.boxer.weightClass, bestStreak: st.career.bestStreak, refusals: st.career.refusals,
  };
  for (const key of Object.keys(expectedScalars)) assert.strictEqual(record[key], expectedScalars[key], '記録の ' + key + ' が state と違う' + where());
  assert.strictEqual(record.gym, st.gym.key, '記録のジムが state と違う' + where());
  eq(record.perks, st.perks, '記録の特殊能力が state と違う' + where());
  eq(record.gymHistory, st.gym.history, '記録のジムの履歴が state と違う' + where());
  eq(record.classHistory, st.boxer.classHistory, '記録の階級の履歴が state と違う' + where());
  eq(record.titleClasses, st.career.titleClasses, '記録の王座を獲った階級が state と違う' + where());
  eq(record.inherited, st.history.inherited, '記録の受け継いだ特殊能力が state と違う' + where());
  eq(record.titles, st.result.titles.map((t) => t.key), '記録の称号が結果カードと違う' + where());
  assert.ok(record.nickname === null || typeof record.nickname === 'string', '記録の二つ名が文字列か null でない' + where());
  // 全試合の行：プロの試合は相手のスタイル・ラウンド・決着・王座戦か防衛戦か、アマは大会名（企画書18節の経歴）
  for (const row of record.fights) {
    for (const key of ['term', 'kind', 'label', 'result', 'resultLabel']) assert.ok(row[key] !== undefined, '試合の行に ' + key + ' がない' + where());
    if (row.kind !== 'amateur') {
      for (const key of ['opponent', 'opponentStyle', 'rounds', 'titleAtStake']) assert.ok(row[key] !== undefined, 'プロの試合の行に ' + key + ' がない' + where());
    }
  }
  for (const row of record.rankHistory) for (const key of ['term', 'pos', 'title']) assert.ok(row[key] !== undefined, 'ランキングの推移の行に ' + key + ' がない' + where());
  for (const row of record.injuries) for (const key of ['term', 'severity', 'at']) assert.ok(row[key] !== undefined, '怪我の履歴の行に ' + key + ' がない' + where());
  eq(record.record, st.career.record, '記録の戦績が state と違う' + where());
  eq(record.abilities, st.abilities, '記録の能力が state と違う' + where());
  eq(record.seniors, usedSeniors, '記録の先輩が違う' + where());
  assert.strictEqual(record.age, Dopa.career.ageOf(st.term));
  assert.strictEqual(record.defenses, st.career.defenses);
  assert.strictEqual(record.bestTitle, st.career.bestTitle);

  // E27：経歴の3つ。結果カードと同じ中身で、写し（state の配列や行をそのまま入れない）
  const groups = [
    ['rankHistory', st.career.rankHistory],
    ['fights', st.history.fights],
    ['injuries', st.history.injuries],
  ];
  for (const [key, source] of groups) {
    const rows = record[key];
    assert.ok(Array.isArray(rows), key + ' が記録にない' + where());
    assert.strictEqual(rows.length, source.length, key + ' の行の数が state と違う' + where());
    eq(rows, st.result[key], key + ' が結果カードと違う' + where());
    assert.notStrictEqual(rows, source, key + ' が state の配列そのもの' + where());
    rows.forEach((row, i) => {
      assert.notStrictEqual(row, source[i], key + '[' + i + '] が state の行そのもの' + where());
      assert.strictEqual(typeof row.termLabel, 'string', key + '[' + i + '] に termLabel がない' + where());
      assert.strictEqual(row.termLabel, termLabelSpec(Dopa, row.term), key + '[' + i + '] の termLabel が E28 の作り方と違う（term=' + row.term + '）' + where());
      // state の行は、termLabel 以外が同じで、termLabel は足さない（E28）
      assert.ok(!('termLabel' in source[i]), 'state の履歴の行に termLabel が入った' + where());
      const copy = Object.assign({}, row);
      delete copy.termLabel;
      eq(copy, source[i], key + '[' + i + '] が state の行と違う' + where());
    });
  }
  // 記録は state の写し：記録の中のどのオブジェクト・配列も、state の中のものと同じ物ではない
  // （記録を書き換えても state が変わらない）。浅い所だけでなく、入れ子の中まで見る
  const inState = new Set();
  collectObjects(st, inState);
  // 例外はなし（T-501：`gymHistory`・`inherited` の行も `toRecord` が写すようになったので、前の例外は外した。D-136・回15）
  const shared = findShared(record, inState, 'record');
  assert.strictEqual(shared, null, '記録が state と同じオブジェクトを持っている: ' + shared + where());
  return text; // 1人だけ保存したときの serialize の文字列（大きさを測る）
}

function collectObjects(value, set) {
  if (!value || typeof value !== 'object' || set.has(value)) return;
  set.add(value);
  for (const key of Object.keys(value)) collectObjects(value[key], set);
}

function findShared(value, set, path) {
  const here = path;
  if (!value || typeof value !== 'object') return null;
  if (set.has(value)) return here;
  for (const key of Object.keys(value)) {
    const hit = findShared(value[key], set, here + '.' + key);
    if (hit) return hit;
  }
  return null;
}

// 保存された記録の束をまとめて確かめる：往復・isValid・summary が記録の数と合う
function checkBatch(Dopa, records) {
  const text = Dopa.save.serialize(records);
  const parsed = Dopa.save.parse(text);
  assert.strictEqual(parsed.broken, 0, '名鑑にまとめて入れたら壊れた記録がある');
  assert.strictEqual(parsed.records.length, records.length, '名鑑にまとめて入れたら数が変わった');
  assert.strictEqual(Dopa.save.serialize(parsed.records), text, '名鑑にまとめて入れたら中身が変わった');
  for (const row of parsed.records) assert.strictEqual(Dopa.save.isValid(row), true, 'isValid が偽: ' + row.id);

  const s = Dopa.save.summary(parsed.records);
  assert.strictEqual(s.count, records.length, 'summary の人数が記録の数と合わない');
  const sum = { w: 0, l: 0, d: 0, ko: 0, fights: 0 };
  let defenses = 0;
  let bestStreak = 0;
  let bestTotal = 0;
  let honorable = 0;
  let titleHolders = 0;
  let bestTitle = 'none';
  for (const row of records) {
    for (const key of Object.keys(sum)) sum[key] += row.record[key];
    defenses += row.defenses;
    bestStreak = Math.max(bestStreak, row.bestStreak);
    bestTotal = Math.max(bestTotal, row.total);
    if (row.ending === 'honorable') honorable += 1;
    if (TITLE_ORDER.indexOf(row.bestTitle) >= TITLE_ORDER.indexOf('domestic')) titleHolders += 1;
    if (TITLE_ORDER.indexOf(row.bestTitle) > TITLE_ORDER.indexOf(bestTitle)) bestTitle = row.bestTitle;
  }
  eq(s.record, sum, 'summary の通算の戦績が記録の合計と合わない');
  assert.strictEqual(s.defenses, defenses, 'summary の防衛の数が合わない');
  assert.strictEqual(s.bestStreak, bestStreak, 'summary の最長連勝が合わない');
  assert.strictEqual(s.bestTotal, bestTotal, 'summary の最高総合が合わない');
  assert.strictEqual(s.honorable, honorable, 'summary の勇退の数が合わない');
  assert.strictEqual(s.titleHolders, titleHolders, 'summary の王者の数が合わない');
  assert.strictEqual(s.bestTitle, bestTitle, 'summary の最高位が合わない');
  return text.length;
}

// シードの範囲 [from, to] を1回ずつ遊ばせ、数え上げと、保存の記録の束の確かめをする。落ちたら例外（失敗の文つき）
function runRange(Dopa, pool, from, to) {
  const poolBefore = JSON.stringify(pool);
  const out = { n: 0, from, to, modes: {}, endings: {}, tally: {}, spins: 0, ops: 0, withSeniors: 0, sizes: [], bytes: [], top: [], saved: 0, batchChars: 0 };
  const records = [];
  for (let seed = from; seed <= to; seed += 1) {
    const { run, record, wire } = runOne(Dopa, seed, pool);
    out.n += 1;
    out.modes[run.mode] = (out.modes[run.mode] || 0) + 1;
    out.endings[run.st.ending] = (out.endings[run.st.ending] || 0) + 1;
    for (const key of Object.keys(run.tally)) out.tally[key] = (out.tally[key] || 0) + run.tally[key];
    out.spins += run.tally.spin || 0;
    out.ops += run.actions.length;
    if (run.withSeniors) out.withSeniors += 1;
    if (record) {
      records.push(record);
      out.sizes.push(wire.length);
      out.bytes.push(Buffer.byteLength(wire, 'utf8'));
      out.top.push({ chars: wire.length, record: JSON.parse(JSON.stringify(record)) });
      if (out.top.length > 40) {
        out.top.sort((a, b) => b.chars - a.chars);
        out.top.length = 20;
      }
    }
  }
  out.top.sort((a, b) => b.chars - a.chars);
  out.top.length = Math.min(out.top.length, 20);
  out.saved = records.length;
  assert.strictEqual(records.length, out.n - (out.endings.doctorStop || 0), '保存の数が、ドクターストップ以外の数と合わない（seed ' + from + '〜' + to + '）');
  try {
    out.batchChars = checkBatch(Dopa, records);
  } catch (err) {
    throw new Error('seed ' + from + '〜' + to + ' の保存の束：' + err.message, { cause: err });
  }
  assert.strictEqual(JSON.stringify(pool), poolBefore, '先輩の記録がエンジンに書き換えられた（seed ' + from + '〜' + to + '）');
  return out;
}

// ---------------------------------------------------------------------------
// 失敗の文と再現
// ---------------------------------------------------------------------------
// 1回の遊び（作成から確かめまで）。落ちたら、シード・モード・先輩の有無・操作の並びを付けて投げ直す
function runOne(Dopa, seed, pool, opts) {
  const o = opts || {};
  let run = null;
  try {
    run = playRun(Dopa, seed, pool, o);
    const checked = checkRun(Dopa, run, pool);
    return { run, record: checked.record, wire: checked.wire };
  } catch (err) {
    throw new Error(failureText(seed, run, o, err), { cause: err });
  }
}

function failureText(seed, run, opts, err) {
  const lines = ['通しプレイが落ちた：seed=' + seed + (run ? ' / mode=' + run.mode + ' / 先輩=' + (run.withSeniors ? 'あり' : 'なし') : '') + '。' + (err && err.message ? err.message : String(err))];
  if (run) {
    lines.push('操作の並び（' + run.actions.length + '手。replay() にそのまま渡せる）：' + JSON.stringify(run.actions));
  }
  lines.push('再現：DOPA_THROUGH_SEED=' + seed + ' node --test tests/flow/through.test.js');
  return lines.join('\n');
}

// 操作の並びを、作成から同じ形で流す（落ちた run を調べるときと、再現性のテストが使う）
function replay(Dopa, spec, pool) {
  return playRun(Dopa, spec.seed, pool, { actions: spec.actions, mode: spec.mode, withSeniors: spec.withSeniors });
}

module.exports = {
  termLabelSpec,
  ceilingSpec,
  seniorBonusSpec,
  RECORD_KEYS,
  makePolicy,
  buildPool,
  playRun,
  checkRun,
  checkRecord,
  checkBatch,
  runRange,
  runOne,
  failureText,
  replay,
  POOL_SIZE,
};
