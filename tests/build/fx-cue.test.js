'use strict';
// 持ち越すきっかけ（T-408。PO の決定 D-120。src/ui/game.js の「持ち越すきっかけ」と Dopa.ui.game.cued）。
// エンジンと進行（storage.js・sound.js・game.js・presets.js）を node で読み、画面の代わりに ui.show を置き換えて確かめる：
// - 序列の発表（局面 rankAnnounce）と、受け継いだもののある節目のまとめ（局面 milestone）を進行が描いたら、いつも cued が真。
//   前に別の知らせ（proTest・injury・promote）があって「次へ」で着いた（着いた操作のイベントにきっかけがない）ときも真
// - 受け継いだもののない節目のまとめ、ほかの画面では偽
// - 同じ data では1回だけ真（描き直しでは動かない）。proceed で描き直した data にも持ち越しは付かない
// - live でない data（?screen= の見本・既定の状態）は、イベントにきっかけがあっても偽
// - toTitle・begin のあとは、古い持ち越しが残らない
// - T-409：プロテスト（proTestResult）と昇格・ランキング・王座挑戦の声（promoted・challengeOffered）も、前に別の知らせ（節目のまとめ・
//   重い怪我）があって「次へ」で着いたときに真。ドクターストップと勇退は、着いた data のイベントにある（持ち越さない）
// 画面の中の動き（data-fx が立つこと）は tools/shot.mjs --eval と e2e（tests/e2e/fx-notice.e2e.mjs）が見る。

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { engineFiles, ROOT } = require('../helpers/engine.js');

const UI_FILES = ['timing.js', 'storage.js', 'sound.js', 'game.js', 'presets.js'].map((n) => path.join(ROOT, 'src', 'ui', n));

// 描いた画面ごとに、gymrank と milestone では画面と同じく cued を1回読む（読んだ結果を shown に残す）
function load() {
  const errors = [];
  const quiet = Object.assign(Object.create(console), { error: (...a) => errors.push(a.join(' ')) });
  const attrs = () => ({ removeAttribute() {}, setAttribute() {} });
  const sandbox = { console: quiet, document: { getElementById: () => attrs(), documentElement: attrs() } };
  sandbox.globalThis = sandbox;
  const context = vm.createContext(sandbox);
  for (const file of [...engineFiles(), ...UI_FILES]) {
    vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: path.relative(ROOT, file) });
  }
  const Dopa = sandbox.Dopa;
  Dopa.ui.params = { screen: null, preset: null, seed: null, name: null, selftest: false };
  const shown = [];
  Dopa.ui.hasScreen = () => true;
  Dopa.ui.open = (name) => shown.push({ name, data: null });
  Dopa.ui.show = (name, data) => {
    const row = { name, data, cued: null };
    if (name === 'gymrank') row.cued = Dopa.ui.game.cued(data, 'rankAnnounced');
    if (name === 'milestone') row.cued = Dopa.ui.game.cued(data, 'perkInherited');
    // T-409：プロテストの合否と、昇格・ランキング・王座挑戦の声
    if (name === 'protest') row.cued = Dopa.ui.game.cued(data, 'proTestResult');
    if (name === 'promote') row.cued = Dopa.ui.game.cued(data, data.view.current.kind === 'challenge' ? 'challengeOffered' : 'promoted');
    shown.push(row);
  };
  return { Dopa, errors, shown, top: () => shown[shown.length - 1] };
}

const has = (events, type) => (events || []).some((e) => e && e.type === type);
const inherits = (view) => !!(view && view.current && view.current.inherited && view.current.inherited.length);

// 主ボタンの道の操作（tests/e2e/seeds/primary.mjs の PRIMARY と同じ決め方。three なら先輩を候補の先頭3人まで連れる。
// gym は候補にあれば選ぶジム。序列の発表は金満ジム〔config.gyms の hasRank〕だけに出るので〔D-195 (1)〕、序列を見る検査は RANK_GYM を渡す）
const RANK_GYM = 'rich';
function pick(view, acts, three, gym) {
  const find = (t) => acts.find(t) || null;
  const key = (list, k) => (list || []).find((x) => x && x.key === k) || null;
  switch (view.phase) {
    case 'mode':
      return find((a) => a.type === 'chooseMode' && a.mode === view.mode) || find((a) => a.type === 'chooseMode');
    case 'create': {
      const c = find((a) => a.type === 'createBoxer');
      return { type: 'createBoxer', style: c.style, name: '' };
    }
    case 'weightClass': {
      const c = (view.choices || []).filter((x) => x.fit && find((a) => a.type === 'chooseWeightClass' && a.weightClass === x.key))[0];
      return find((a) => a.type === 'chooseWeightClass' && a.weightClass === c.key);
    }
    case 'seniors': {
      const c = find((a) => a.type === 'chooseSeniors');
      return Object.assign({}, c, { ids: three ? view.choices.slice(0, 3).map((x) => x.id) : [] });
    }
    case 'gym': {
      const ch = (view.choices || []).filter((x) => find((a) => a.type === 'chooseGym' && a.gym === x.key));
      const town = key(ch, 'town');
      const b = (gym && key(ch, gym)) || (town && !town.needsConfirm ? town : ch.find((x) => !x.needsConfirm));
      return find((a) => a.type === 'chooseGym' && a.gym === b.key);
    }
    case 'term':
      return find((a) => a.type === 'spin');
    case 'proTest': {
      const yes = find((a) => a.type === 'answer' && a.yes === true);
      const no = find((a) => a.type === 'answer' && a.yes === false);
      return view.current && view.current.ask && yes && no ? yes : find((a) => a.type === 'next');
    }
    case 'classChange':
      return find((a) => a.type === 'cancel');
    case 'transfer':
    case 'advice':
      return find((a) => a.type === 'answer' && a.yes === false);
    case 'titleChoice':
      return key(view.choices, 'defend') ? find((a) => a.type === 'titleAction' && a.choice === 'defend') : null;
    default:
      return find((a) => a.type === 'next');
  }
}

// シードを結果まで進行（game.act）で歩く。spin は画面と同じく練習の止まったリールに寄り道してから proceed する。
// 返すもの：序列の発表・受け継いだ節目を描いた行（carried はイベントにきっかけがなかった〔持ち越しで着いた〕か）
function play(page, seed, three, records, gym) {
  const { Dopa, shown } = page;
  const game = Dopa.ui.game;
  let data = game.frame(Dopa.engine.create({ seed, saved: three ? records : [] }), []);
  const rows = [];
  for (let i = 0; i < 4000 && data.state.phase !== 'result'; i++) {
    const before = data.state.phase;
    const action = pick(data.view, data.actions, three, gym);
    assert.ok(action, `シード ${seed}：局面 ${before} の操作がない`);
    const from = shown.length;
    if (before === 'term') {
      assert.equal(game.act(data, action, { screen: 'practice', draft: { stopped: true } }).ok, true);
      const cur = game.current();
      if (cur.state.phase !== 'result') game.proceed(cur);
    } else {
      assert.equal(game.act(data, action).ok, true, `シード ${seed}：局面 ${before} の操作が通らない`);
    }
    for (const row of shown.slice(from)) {
      if (row.name === 'gymrank') rows.push({ seed, before, name: row.name, cued: row.cued, carried: !has(row.data.events, 'rankAnnounced') });
      if (row.name === 'milestone') {
        rows.push({ seed, before, name: row.name, cued: row.cued, inherits: inherits(row.data.view), carried: !has(row.data.events, 'perkInherited') });
      }
      if (row.name === 'protest') rows.push({ seed, before, name: row.name, cued: row.cued, carried: !has(row.data.events, 'proTestResult') });
      if (row.name === 'promote') {
        const kind = row.data.view.current.kind;
        rows.push({ seed, before, name: row.name, kind, cued: row.cued, carried: !has(row.data.events, kind === 'challenge' ? 'challengeOffered' : 'promoted') });
      }
    }
    data = game.current();
  }
  return rows;
}

// 金満ジムの道で、序列の発表の前に出ることのある知らせ（立場は級が上がった期・階級を変えた期にも決め直すので、proTest・injury のほかもある）
const NOTICES = ['proTest', 'injury', 'promote', 'milestone', 'classChange', 'transfer', 'titleChoice', 'advice'];
test('序列の発表は、知らせ（proTest・injury など）の「次へ」で着いたときも cued が真（主ボタンの道で、ジムは金満ジム。D-120）', () => {
  const page = load();
  let all = 0;
  let carried = 0;
  for (let seed = 1; seed <= 130; seed++) {
    for (const row of play(page, seed, false, [], RANK_GYM)) {
      if (row.name !== 'gymrank') continue;
      all++;
      if (row.carried) {
        carried++;
        assert.ok(NOTICES.includes(row.before), `シード ${seed}：${row.before} のあと`);
      }
      assert.equal(row.cued, true, `シード ${seed}：${row.before} のあとの序列の発表で cued が偽`);
    }
  }
  assert.ok(all > 200, `序列の発表の数 ${all}`);
  // 1〜130 で 216回中65回（シード 3・9・15〔proTest のあと〕・104〔injury のあと〕など。T-722 で町ジムの道から選び直した）
  assert.ok(carried >= 5, `持ち越しで着いた序列の発表の数 ${carried}`);
  assert.deepEqual(page.errors, []);
});

test('継承の瞬間は、昇格（promote）の「次へ」で着いたときも cued が真。受け継いでいない節目は偽（先輩3人。D-120）', () => {
  const page = load();
  const records = JSON.parse(JSON.stringify(page.Dopa.ui.presets.seniorRecords(10)));
  let all = 0;
  let carried = 0;
  let plain = 0;
  for (let seed = 1; seed <= 40; seed++) {
    for (const row of play(page, seed, true, records)) {
      if (row.name !== 'milestone') continue;
      if (!row.inherits) {
        plain++;
        assert.equal(row.cued, false, `シード ${seed}：受け継いでいない節目で cued が真`);
        continue;
      }
      all++;
      if (row.carried) carried++;
      assert.equal(row.cued, true, `シード ${seed}：${row.before} のあとの継承の節目で cued が偽`);
    }
  }
  assert.ok(all > 30, `継承のある節目の数 ${all}`);
  // シード 1・3・5・9・11・14（promote のあと）
  assert.ok(carried >= 6, `持ち越しで着いた継承の節目の数 ${carried}`);
  assert.ok(plain > 0, `受け継いでいない節目の数 ${plain}`);
  assert.deepEqual(page.errors, []);
});

// T-409：プロテスト（局面 proTest）と昇格・ランキング・王座挑戦の声（局面 promote）も、前に別の知らせ（高3の終わりの節目のまとめ・
// 重い怪我の知らせ）があって「次へ」で着いたときに cued が真（D-120 を T-409 の4つの知らせに当てた）。きっかけの種類は kind で違う
test('プロテスト・昇格は、知らせ（milestone・injury）の「次へ」で着いたときも cued が真（主ボタンの道。T-409・D-120）', () => {
  const page = load();
  const count = { protest: 0, promote: 0, protestCarried: 0, promoteCarried: 0 };
  for (let seed = 1; seed <= 130; seed++) {
    for (const row of play(page, seed, false, [])) {
      if (row.name !== 'protest' && row.name !== 'promote') continue;
      count[row.name]++;
      if (row.carried) {
        count[row.name + 'Carried']++;
        assert.ok(['milestone', 'injury'].includes(row.before), `シード ${seed}：${row.name} が ${row.before} のあと`);
      }
      assert.equal(row.cued, true, `シード ${seed}：${row.before} のあとの ${row.name}${row.kind ? '（' + row.kind + '）' : ''} で cued が偽`);
    }
  }
  assert.ok(count.protest > 100 && count.promote > 300, JSON.stringify(count));
  // node での数え（1〜300・主ボタンの道）：プロテストは 320回中68回（節目のまとめのあと65・重い怪我のあと3）、
  // 昇格・ランキング・王座挑戦の声は 1052回中22回（重い怪我のあと）が持ち越しで着く
  assert.ok(count.protestCarried >= 10 && count.promoteCarried >= 3, JSON.stringify(count));
  assert.deepEqual(page.errors, []);
});

test('ドクターストップと勇退のきっかけは、着いた data のイベントにある（持ち越さない。cued は1回だけ真。T-409）', () => {
  const page = load();
  const game = page.Dopa.ui.game;
  // injury:stop と同じ道で、ドクターストップの spin のあと、画面と同じく injury へ寄り道する
  const P = page.Dopa.ui.presets;
  const stop = P.build('injury', 'stop', { seed: 1 });
  const stopEv = stop.events.filter((e) => e.type === 'injury' && e.effect === 'retire')[0];
  assert.ok(stopEv, 'injury:stop にドクターストップのイベントがある');
  const live = game.frame(stop.state, stop.events);
  // frame だけの data は live でない（見本と同じ）
  assert.equal(game.cued(live, 'injury'), false);
  // 進行の寄り道（proceed）で描いた data は live で、同じイベントを持つ
  game.proceed(live, { screen: 'injury' });
  const drawn = page.top();
  assert.equal(drawn.name, 'injury');
  assert.equal(game.cued(drawn.data, 'injury'), true, 'ドクターストップの寄り道で cued が真');
  assert.equal(game.cued(drawn.data, 'injury'), false, '同じ data の2回目は偽');
  // 勇退：honor と同じ道の最後の操作（勇退する）を進行でかける
  const honor = P.build('honor', null, { seed: 1 });
  assert.ok(game.honorable(honor.events), 'honor に勇退の retired がある');
  assert.equal(game.cued(game.frame(honor.state, honor.events), 'retired'), false, 'frame だけの data は偽');
  assert.deepEqual(page.errors, []);
});

// シード seed の主ボタンの道で、知らせ（proTest・injury）の操作のあと序列の発表に着く所の手前まで進行で歩く
function walkToNotice(page, seed) {
  const { Dopa } = page;
  const game = Dopa.ui.game;
  let data = game.frame(Dopa.engine.create({ seed, saved: [] }), []);
  for (let i = 0; i < 4000 && data.state.phase !== 'result'; i++) {
    const action = pick(data.view, data.actions, false, RANK_GYM);
    const res = Dopa.engine.apply(data.state, action);
    const notice = ['proTest', 'injury'].includes(data.state.phase);
    if (notice && res.state.phase === 'rankAnnounce' && !has(res.events, 'rankAnnounced')) return { data, action };
    if (data.state.phase === 'term') {
      game.act(data, action, { screen: 'practice', draft: { stopped: true } });
      if (game.current().state.phase !== 'result') game.proceed(game.current());
    } else game.act(data, action);
    data = game.current();
  }
  return null;
}

test('同じ data の描き直し・proceed での描き直し・live でない data では cued が偽', () => {
  const page = load();
  const game = page.Dopa.ui.game;
  const hit = walkToNotice(page, 3);
  assert.ok(hit, 'シード3 で proTest のあとの序列の発表に着かない');
  game.act(hit.data, hit.action);
  const row = page.top();
  assert.equal(row.name, 'gymrank');
  assert.equal(row.cued, true, '持ち越しで着いた序列の発表');
  assert.equal(game.cued(row.data, 'rankAnnounced'), false, '同じ data の2回目');
  game.proceed(row.data);
  assert.equal(page.top().cued, false, 'proceed で描き直した data（イベントにきっかけがなく、持ち越しも付かない）');
  // live でない data：イベントにきっかけがあっても偽
  const frame = game.frame(row.data.state, [{ type: 'rankAnnounced', rank: 'ace', chance: 0.5 }]);
  assert.equal(game.cued(frame, 'rankAnnounced'), false, 'live でない data');
  assert.equal(game.cued(null, 'rankAnnounced'), false);
  // 見本（?screen=gymrank&preset=announce・milestone:inherit）の data は live でない
  for (const [screen, preset] of [['gymrank', 'announce'], ['milestone', 'inherit']]) {
    const make = page.Dopa.ui.presets.forScreen(screen)[preset];
    const data = make({ screen, preset, params: page.Dopa.ui.params, config: page.Dopa.config });
    assert.equal(game.cued(data, screen === 'gymrank' ? 'rankAnnounced' : 'perkInherited'), false, `${screen}:${preset}`);
  }
});

test('toTitle・begin のあとは古い持ち越しが残らない（同じ状態から「次へ」で着いても cued が偽）', () => {
  for (const seed of [3, 104]) {
    for (const reset of ['none', 'toTitle', 'begin']) {
      const page = load();
      const game = page.Dopa.ui.game;
      const hit = walkToNotice(page, seed);
      assert.ok(hit, `シード ${seed} で知らせのあとの序列の発表に着かない`);
      if (reset === 'toTitle') game.toTitle();
      if (reset === 'begin') game.begin();
      game.act(hit.data, hit.action);
      assert.equal(page.top().name, 'gymrank');
      assert.equal(page.top().cued, reset === 'none', `シード ${seed}・${reset}`);
    }
  }
});

test('当たる画面が待ち行列から消えたきっかけは捨てる（3回目のプロテスト不合格で引退し、後ろの序列の発表が出ない）', () => {
  // シード3570（主ボタンの道で、ジムは金満ジム。T-722 でシード1196から）：3回目に落ちた期の spin で待ち行列が [proTest, rankAnnounce] になり、proTest の「次へ」で引退する。
  // 持ち越した rankAnnounced は result に着いたときに捨てる。捨てずに残ると、次に知らせの「次へ」で着いた序列の発表
  // （下ではシード3の、持ち越しのない着き方）で、古いきっかけで動いてしまう
  const page = load();
  const game = page.Dopa.ui.game;
  const rows = play(page, 3570, false, [], RANK_GYM);
  assert.equal(game.current().state.phase, 'result');
  assert.ok(rows.every((r) => r.name !== 'gymrank' || r.cued), '序列の発表はみな cued');
  const other = load();
  const hit = walkToNotice(other, 3);
  const state = JSON.parse(JSON.stringify(hit.data.state));
  const action = JSON.parse(JSON.stringify(hit.action));
  // 持ち越しのないページで、同じ状態から（live でない data から）「次へ」：きっかけはない
  game.act(game.frame(state, []), action);
  assert.equal(page.top().name, 'gymrank');
  assert.equal(page.top().cued, false, 'シード3570 の古いきっかけが残っている');
  // 一度下ろしたきっかけは二度付かない：持ち越しで着いたあと、同じ状態から着き直しても付かない
  other.Dopa.ui.game.act(hit.data, hit.action);
  assert.equal(other.top().cued, true);
  other.Dopa.ui.game.act(other.Dopa.ui.game.frame(hit.data.state, []), hit.action);
  assert.equal(other.top().cued, false, '一度下ろしたきっかけがもう一度付いた');
});
