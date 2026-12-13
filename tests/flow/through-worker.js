'use strict';
// 通しプレイ1万回（T-303）のワーカー。tests/flow/through.test.js が worker_threads で起動する。
// 自分でエンジンを読み込み（ワーカーごとに別の realm）、渡されたシードの範囲を tests/flow/through-core.js で遊ばせて、
// 数え上げの結果か、失敗の文を返す。名前が `.test.js` で終わらないので、テストとしては読み込まれない。

const { parentPort } = require('node:worker_threads');
const { loadEngine } = require('../helpers/engine.js');
const core = require('./through-core.js');

const Dopa = loadEngine();
// 先輩の元の遊びが落ちたときは、その失敗の文を、最初に頼まれた範囲の失敗として返す
let pool = null;
let poolError = null;
try {
  pool = core.buildPool(Dopa);
} catch (err) {
  poolError = err && err.message ? err.message : String(err);
}

parentPort.on('message', (msg) => {
  if (poolError) {
    parentPort.postMessage({ type: 'failed', from: msg.from, to: msg.to, message: '先輩の元の遊びが落ちた：' + poolError });
    return;
  }
  try {
    parentPort.postMessage({ type: 'done', from: msg.from, to: msg.to, result: core.runRange(Dopa, pool, msg.from, msg.to) });
  } catch (err) {
    parentPort.postMessage({ type: 'failed', from: msg.from, to: msg.to, message: err && err.message ? err.message : String(err) });
  }
});
parentPort.postMessage({ type: 'ready' });
