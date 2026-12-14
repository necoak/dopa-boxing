'use strict';
// T-414「M4 で画面が使う言葉と印を config に（足すだけ。E32〜E34）」のテスト。
// docs/api.md 7節「M4 で足すもの（E32〜E34）」。D-059・D-100・D-104・D-105。
// どれも足すだけ（乱数を引かない。乱数の進み方・イベント・state・view は変えない）。足す前と同じことは、
// tests/engine/text-tables.test.js の T-220 の指紋と tests/engine/additions.test.js の T-202 の指紋で確かめる
// （config だけに足したので、指紋の道具に戻すものは足していない）。

const test = require('node:test');
const assert = require('node:assert');
const { loadEngine } = require('../helpers/engine.js');

const Dopa = loadEngine();
const config = Dopa.config;
// エンジンは別の realm（vm）で読み込むので、deepStrictEqual の前にこの realm の値に写す
const plain = (value) => structuredClone(value);

// ---------------------------------------------------------------------------
// E32 音と振動の設定
// ---------------------------------------------------------------------------

test('E32：config.sound が docs/api.md 7節 E32 のとおり', () => {
  assert.deepStrictEqual(plain(config.sound), {
    label: '音と振動',
    states: { on: 'あり', off: 'なし' },
    initial: 'on',
  });
});

test('E32：states のキーがちょうど on・off で、initial がそのどちらか。言葉は空でない文字', () => {
  const s = config.sound;
  assert.strictEqual(typeof s.label, 'string');
  assert.ok(s.label.length > 0);
  assert.deepStrictEqual(plain(Object.keys(s.states).sort()), ['off', 'on']);
  for (const key of Object.keys(s.states)) {
    assert.strictEqual(typeof s.states[key], 'string', key);
    assert.ok(s.states[key].length > 0, key);
  }
  assert.notStrictEqual(s.states.on, s.states.off);
  assert.ok(Object.prototype.hasOwnProperty.call(s.states, s.initial), 'initial=' + s.initial);
});

test('E32：音と振動の設定の保存のキーは今までどおり config.storage.soundKey', () => {
  assert.strictEqual(config.storage.soundKey, 'dopaken.v1.sound');
});

// ---------------------------------------------------------------------------
// E33 名鑑の削除の失敗の1行
// ---------------------------------------------------------------------------

test('E33：config.storage.deleteFailedLabel が docs/api.md 7節 E33 のとおり（空でない文字）', () => {
  const label = config.storage.deleteFailedLabel;
  assert.strictEqual(typeof label, 'string');
  assert.ok(label.length > 0);
  assert.strictEqual(label, '保存から消せなかったため、名鑑を開き直すとこの選手が戻る');
});

test('E33：config.storage の今までの言葉と値は変わらない', () => {
  const s = config.storage;
  assert.strictEqual(s.key, 'dopaken.v1');
  assert.strictEqual(s.lastKey, 'dopaken.v1.last');
  assert.strictEqual(s.backupKey, 'dopaken.v1.bak');
  assert.deepStrictEqual(plain(s.notSavedLabels), {
    seed: 'シード指定の遊びなので、名鑑に残さない',
    failed: '保存できなかったため、名鑑に残らない',
  });
  assert.strictEqual(s.unavailableLabel, 'ブラウザの保存が使えないため、選手を名鑑に残せない');
});

// ---------------------------------------------------------------------------
// E34 試合の結果の KO の印
// ---------------------------------------------------------------------------

// T-414 の前の config.fight.results（行の並びと項目。ko は足す前にはない）
const RESULTS_BEFORE_T414 = [
  { key: 'koWin', label: 'KO勝ち', growth: 1.2, rankDelta: 3, injuryRate: 0.5, outcome: 'win' },
  { key: 'tkoWin', label: 'TKO勝ち', growth: 1.2, rankDelta: 3, injuryRate: 0.5, outcome: 'win' },
  { key: 'decisionWin', label: '判定勝ち', growth: 0.6, rankDelta: 2, injuryRate: 0.8, outcome: 'win' },
  { key: 'draw', label: 'ドロー', growth: 0.3, rankDelta: 0, injuryRate: 1.0, outcome: 'draw' },
  { key: 'decisionLoss', label: '判定負け', growth: 0.3, rankDelta: -1, injuryRate: 1.2, outcome: 'loss' },
  { key: 'tkoLoss', label: 'TKO負け', growth: 0, rankDelta: -3, injuryRate: 2.0, outcome: 'loss' },
  { key: 'koLoss', label: 'KO負け', growth: 0, rankDelta: -3, injuryRate: 3.0, outcome: 'loss' },
];

test('E34：config.fight.results の全部の行に ko があり、真偽値', () => {
  for (const row of config.fight.results) {
    assert.ok(Object.prototype.hasOwnProperty.call(row, 'ko'), row.key);
    assert.strictEqual(typeof row.ko, 'boolean', row.key);
  }
});

test('E34：ko が真になるのは koWin・tkoWin・tkoLoss・koLoss の4つだけ', () => {
  const on = config.fight.results.filter((r) => r.ko === true).map((r) => r.key).sort();
  assert.deepStrictEqual(plain(on), ['koLoss', 'koWin', 'tkoLoss', 'tkoWin']);
  const off = config.fight.results.filter((r) => r.ko === false).map((r) => r.key).sort();
  assert.deepStrictEqual(plain(off), ['decisionLoss', 'decisionWin', 'draw']);
});

test('E34：行の並びとほかの項目（key・label・growth・rankDelta・injuryRate・outcome）は足す前と同じ', () => {
  const now = config.fight.results.map((r) => {
    const copy = Object.assign({}, r);
    delete copy.ko;
    return copy;
  });
  assert.deepStrictEqual(plain(now), RESULTS_BEFORE_T414);
  for (const row of config.fight.results) {
    assert.deepStrictEqual(plain(Object.keys(row)), ['key', 'label', 'growth', 'rankDelta', 'injuryRate', 'outcome', 'ko'], row.key);
  }
});

test('E34：KO勝ちの光の条件（ko が真で outcome が win）に当たるのは koWin・tkoWin だけ', () => {
  const lit = config.fight.results.filter((r) => r.ko && r.outcome === 'win').map((r) => r.key);
  assert.deepStrictEqual(plain(lit), ['koWin', 'tkoWin']);
});

test('E34：アマの大会の段（config.amateur.stages）には ko を足さない', () => {
  for (const row of config.amateur.stages) {
    assert.ok(!Object.prototype.hasOwnProperty.call(row, 'ko'), row.key);
  }
});

test('E34：Dopa.fight.result で引いた行にも ko がある（同じ行を返す）', () => {
  for (const row of config.fight.results) {
    assert.strictEqual(Dopa.fight.result(row.key).ko, row.ko, row.key);
  }
});
