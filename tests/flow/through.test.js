'use strict';
// 通しプレイの自動テスト1万回（T-303。docs/backlog.md M3、docs/dev-plan.md 4節「M3 の完了条件」）。
//
// シード1万個（3モードを均等に）を、actions から（テストの中のシード付き乱数で）操作を選んで、result に着いて finish するまで遊ぶ。
// 戻る・引き直し・自分でやめる・答え（はい・いいえ）・王座のあとの4つの選択・階級変更の取りやめも、どれも選びうる。
// 毎歩の確かめと終わりの確かめは through-lib.js の先頭に書いた。
// そのあと、引退した選手の記録を名鑑（200人まで）に入れていき、保存の往復を確かめる（完了条件4）。
//
// 時間（完了条件6）：1万回は1つのスレッドでは90秒をこえるので、worker_threads に分けて回す。
// 子の起動はこのファイルを読み込んだ時点（ほかのテストが動いているあいだに回り始める）。

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { Worker } = require('node:worker_threads');
const { loadEngine, ROOT } = require('../helpers/engine.js');
const { PHASES } = require('./through-lib.js');

const RUNS = 10000;
const SEED_BASE = 20000;
const BLOCK = 50; // 長い通しが1つの子に偏らないように、50シードずつ順に配る

const workerCount = Math.max(1, Math.min(8, typeof os.availableParallelism === 'function' ? os.availableParallelism() : os.cpus().length));

function startWorkers() {
  const shards = [];
  for (let w = 0; w < workerCount; w += 1) shards.push([]);
  for (let i = 0; i < RUNS; i += 1) shards[Math.floor(i / BLOCK) % workerCount].push(SEED_BASE + i);
  const started = Date.now();
  return Promise.all(
    shards.map(
      (seeds) =>
        new Promise((resolve, reject) => {
          const worker = new Worker(path.join(__dirname, 'through-worker.js'), { workerData: { seeds } });
          worker.once('message', resolve);
          worker.once('error', reject);
          worker.once('exit', (code) => {
            if (code !== 0) reject(new Error('通しプレイの子が終わりコード ' + code + ' で止まった'));
          });
        })
    )
  ).then((parts) => ({ parts, ms: Date.now() - started }));
}

const running = startWorkers();
running.catch(() => {}); // 待つのは下のテスト。ここでは「処理されていない拒否」にしないだけ

function sum(maps) {
  const out = {};
  for (const m of maps) for (const k of Object.keys(m)) out[k] = (out[k] || 0) + m[k];
  return out;
}

let cached = null;
async function totals() {
  if (cached) return cached;
  const { parts, ms } = await running;
  const records = [];
  for (const p of parts) for (const r of p.records) records.push(r);
  records.sort((a, b) => a.seed - b.seed);
  cached = {
    ms,
    workers: parts.length,
    runs: parts.reduce((n, p) => n + p.runs, 0),
    ops: parts.reduce((n, p) => n + p.ops, 0),
    maxOps: Math.max(...parts.map((p) => p.maxOps)),
    backsTotal: parts.reduce((n, p) => n + p.backsTotal, 0),
    replayed: parts.reduce((n, p) => n + p.replayed, 0),
    withSeniors: parts.reduce((n, p) => n + p.withSeniors, 0),
    seniorsChosen: parts.reduce((n, p) => n + p.seniorsChosen, 0),
    namePicks: parts.reduce((n, p) => n + p.namePicks, 0),
    phases: sum(parts.map((p) => p.phases)),
    endings: sum(parts.map((p) => p.endings)),
    modes: sum(parts.map((p) => p.modes)),
    actions: sum(parts.map((p) => p.actions)),
    titleChoices: sum(parts.map((p) => p.titleChoices)),
    answers: { yes: parts.reduce((n, p) => n + p.answers.yes, 0), no: parts.reduce((n, p) => n + p.answers.no, 0) },
    failures: [].concat(...parts.map((p) => p.failures)),
    records,
  };
  return cached;
}

const Dopa = loadEngine();
const config = Dopa.config;

test('通しプレイ1万回：例外なし、はじかれなし、毎歩の JSON の往復、不変条件、引退の形、保存の形', async (t) => {
  const r = await totals();
  assert.equal(r.failures.length, 0, '通しで落ちたシードが ' + r.failures.length + ' 個。先頭：\n' + r.failures.slice(0, 8).join('\n'));
  assert.equal(r.runs, RUNS);
  t.diagnostic('通し ' + r.runs + ' 人 / 操作 ' + r.ops + ' 回（1人平均 ' + (r.ops / r.runs).toFixed(1) + '、最大 ' + r.maxOps + '）/ 子 ' + r.workers + ' 本 ' + (r.ms / 1000).toFixed(1) + ' 秒');
  t.diagnostic('モード ' + JSON.stringify(r.modes) + ' / 先輩を連れた通し ' + r.withSeniors + '（連れた人数の合計 ' + r.seniorsChosen + '）/ 名前を入れた ' + r.namePicks + ' / 同じシードの再実行 ' + r.replayed);
  t.diagnostic('操作の数 ' + JSON.stringify(r.actions) + ' / 答え ' + JSON.stringify(r.answers) + ' / 王座のあと ' + JSON.stringify(r.titleChoices));

  // 完了条件1：3モードが均等に回っている。モード選択に戻って選び直しても、どれも3割台
  for (const m of config.modes) {
    assert.ok(r.modes[m.key] >= RUNS * 0.3 && r.modes[m.key] <= RUNS * 0.37, m.key + ' の通しの数が偏っている: ' + JSON.stringify(r.modes));
  }
  // 操作の選び方が偏っていない：どの種類の操作も選ばれている
  for (const type of ['chooseMode', 'createBoxer', 'next', 'reroll', 'chooseWeightClass', 'chooseSeniors', 'chooseGym', 'spin', 'titleAction', 'answer', 'quit', 'cancel', 'back', 'finish']) {
    assert.ok(r.actions[type] > 0, type + ' が1度も選ばれていない: ' + JSON.stringify(r.actions));
  }
  assert.ok(r.answers.yes > 0 && r.answers.no > 0, 'answer の はい・いいえ の片方が選ばれていない');
  for (const choice of ['defend', 'moveUp', 'changeClass', 'retire']) assert.ok(r.titleChoices[choice] > 0, 'titleAction の ' + choice + ' が選ばれていない');
  assert.ok(r.withSeniors > 100 && r.seniorsChosen > 100, '先輩を連れた通しが少ない');
  assert.ok(r.namePicks > 1000, '名前を入れた通しが少ない');
  assert.ok(r.replayed >= 90, '同じシードの再実行が少ない: ' + r.replayed);

  // 完了条件5：通った局面（17個）と引退の形がどれも1回以上
  assert.equal(PHASES.length, 17);
  const missingPhases = PHASES.filter((p) => !(r.phases[p] > 0));
  t.diagnostic('通った局面 ' + (PHASES.length - missingPhases.length) + '/' + PHASES.length + ' ' + JSON.stringify(r.phases));
  assert.deepEqual(missingPhases, [], '通らなかった局面がある');
  assert.deepEqual(Object.keys(r.phases).filter((p) => PHASES.indexOf(p) < 0), [], '局面の表にない局面');

  const five = ['honorable', 'advised', 'quit', 'doctorStop', 'ageLimit']; // 企画書「引退」の5つの形
  const endingKeys = config.career.endings.map((e) => e.key);
  t.diagnostic('引退の形 ' + JSON.stringify(r.endings));
  for (const key of five) assert.ok(r.endings[key] > 0, '引退の形 ' + key + ' が1度も出ていない: ' + JSON.stringify(r.endings));
  for (const key of endingKeys) assert.ok(r.endings[key] > 0, '引退の形（config）' + key + ' が1度も出ていない: ' + JSON.stringify(r.endings));
  assert.equal(Object.values(r.endings).reduce((a, b) => a + b, 0), RUNS, '引退の形の合計が通した数と合わない');
  assert.equal(r.records.length, RUNS - r.endings.doctorStop, '保存される記録の数が、ドクターストップ以外の数と合わない');
});

// ---- 完了条件4：保存の往復 ----

function loadStoreApi() {
  const D = loadEngine();
  const sandbox = { Dopa: D, console };
  sandbox.globalThis = sandbox;
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'src', 'ui', 'store.js'), 'utf8'), vm.createContext(sandbox), { filename: 'src/ui/store.js' });
  return D;
}

// 偽の localStorage（tests/build/store.test.js と同じ形）
class FakeStorage {
  constructor() {
    this.data = new Map();
  }
  getItem(k) {
    return this.data.has(k) ? this.data.get(k) : null;
  }
  setItem(k, v) {
    this.data.set(k, String(v));
  }
  removeItem(k) {
    this.data.delete(k);
  }
}

const plain = (v) => JSON.parse(JSON.stringify(v));

test('通しで引退した選手を名鑑（200人まで）に入れていく：add・いっぱいなら replace、serialize → parse と 100人ごとの store の書き → 読みが同じ', async (t) => {
  const r = await totals();
  const D = loadStoreApi();
  const K = D.config.storage;
  const max = K.maxBoxers;
  assert.equal(max, 200);
  const storage = new FakeStorage();
  const store = D.ui.createStore({ storage, search: '' });
  assert.equal(store.load().status, 'ok');

  const pickRng = require('./through-lib.js').mulberry32(0x7a11);
  let book = [];
  let adds = 0;
  let replaces = 0;
  let dups = 0;
  let checkpoints = 0;
  let sawFull = false;
  let maxChars = 0;
  let maxOne = 0;

  const checkpoint = (label) => {
    const text = D.save.serialize(book);
    maxChars = Math.max(maxChars, text.length);
    assert.ok(text.length <= 800000, label + ': serialize が800,000文字を超えた: ' + text.length);
    const back = D.save.parse(text);
    assert.equal(back.broken, 0, label + ': parse で壊れた記録がある');
    assert.equal(back.records.length, book.length, label + ': parse で人数が変わった');
    assert.equal(JSON.stringify(back.records), JSON.stringify(plain(book)), label + ': serialize → parse で中身が変わった');
    assert.equal(D.save.summary(book).count, book.length);
    for (const rec of book) maxOne = Math.max(maxOne, JSON.stringify(rec).length);

    // store.js に偽の localStorage で書き → 読み（新しい store で。起動し直したのと同じ）
    const w = store.write(book);
    assert.deepEqual(plain(w), { ok: true, reason: null }, label + ': store.write が通らない');
    const reopened = D.ui.createStore({ storage, search: '' });
    const loaded = reopened.load();
    assert.equal(loaded.status, 'ok', label + ': 読み直しの status');
    assert.equal(loaded.from, 'main');
    assert.equal(loaded.broken, 0);
    assert.equal(JSON.stringify(loaded.records), JSON.stringify(plain(book)), label + ': store の書き → 読みで中身が変わった');
    assert.equal(storage.getItem(K.backupKey), storage.getItem(K.key), label + ': 控えが本体と同じでない');
    checkpoints += 1;
  };

  let n = 0;
  for (const entry of r.records) {
    const rec = Object.assign({}, entry.record, { createdAt: new Date(Date.UTC(2026, 0, 1) + entry.seed * 60000).toISOString() });
    let out;
    if (D.save.isFull(book)) {
      if (!sawFull) {
        // いっぱいのときの add は、名鑑を変えずにはじく
        const refused = D.save.add(book, rec);
        assert.equal(refused.ok, false);
        assert.equal(refused.reason, 'full');
        assert.equal(JSON.stringify(refused.records), JSON.stringify(plain(book)));
        sawFull = true;
      }
      const removeId = book[pickRng.int(book.length)].id;
      out = D.save.replace(book, rec, removeId);
      if (!out.ok && out.reason === 'duplicateId') {
        // 通しの id がたまたま名鑑の別の選手と同じ（id は6桁の乱数）。入れ替えはしない
        dups += 1;
        continue;
      }
      assert.equal(out.ok, true, 'replace が通らない: ' + out.reason);
      assert.equal(out.removed.id, removeId);
      assert.equal(out.records.length, book.length);
      replaces += 1;
    } else {
      out = D.save.add(book, rec);
      if (!out.ok && out.reason === 'duplicateId') {
        dups += 1;
        continue;
      }
      assert.equal(out.ok, true, 'add が通らない: ' + out.reason);
      assert.equal(out.records.length, book.length + 1);
      adds += 1;
    }
    book = out.records;
    assert.ok(book.length <= max, '名鑑が上限を超えた: ' + book.length);
    assert.equal(new Set(book.map((b) => b.id)).size, book.length, '名鑑に同じ id がいる');
    assert.equal(book[book.length - 1].id, rec.id, '新しい選手が末尾にいない');
    n += 1;
    if (n % 100 === 0) checkpoint('記録 ' + n + ' 人目');
  }
  checkpoint('最後');
  t.diagnostic('名鑑 ' + book.length + ' 人 / add ' + adds + '・replace ' + replaces + '・id が重なって入れなかった ' + dups + ' / 往復の確かめ ' + checkpoints + ' 回 / 最大 ' + maxChars + ' 文字（1人最大 ' + maxOne + '）');
  assert.equal(book.length, max, '名鑑が200人まで届いていない');
  assert.equal(adds, max);
  assert.ok(replaces > 1000, 'いっぱいのときの入れ替えが少ない: ' + replaces);
  assert.ok(checkpoints >= 50);
  assert.ok(maxOne <= 4000, '1人が4,000文字を超えた: ' + maxOne);
  assert.ok(dups < 200, 'id の重なりが多い: ' + dups);
});
