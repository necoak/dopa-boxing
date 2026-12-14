'use strict';
// 通しプレイ1万回（T-303）の子（worker_threads）。分担のシードを回して、集計を親に返す。
// *.test.js ではないので tests/index.js は読み込まない。
const { parentPort, workerData } = require('node:worker_threads');
const { runSeeds } = require('./through-lib.js');

parentPort.postMessage(runSeeds(workerData.seeds));
