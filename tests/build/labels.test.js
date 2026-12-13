'use strict';
// 画面が言い方を持たないことの検査（T-222。docs/api.md 7節 L1〜L18）。
// T-221 で config・view に移した言い方を、画面のファイル（自己テストを除く）が文字列として持っていないこと。
// 画面だけの飾りの文（見出し、ボタン、せりふ、文のひな形）は残してよいので、ここでは差し替えた言い方だけを見る。

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const UI_DIR = path.join(__dirname, '..', '..', 'src', 'ui');

// コメント（行頭の // と行末の //）を除いたコード
function code(file) {
  return fs
    .readFileSync(path.join(UI_DIR, file), 'utf8')
    .split('\n')
    .filter((l) => !/^\s*\/\//.test(l))
    .map((l) => l.replace(/\s\/\/\s.*$/, ''))
    .join('\n');
}

// ファイルごとに、もう持ってはいけない言い方（文字列の中身として）
const GONE = {
  'band.js': ["'エース'", "'二番手'", "'埋もれ'", "'拳の不調'", "'受け直し'", "'階級変更'", "'移籍'"],
  'screen-gymrank.js': ["'エース'", "'二番手'", "'埋もれ'"],
  'screen-practice.js': ['埋もれで組まれず', '怪我で休養', 'で休養', 'プロテストの受け直し', "'大当たり'", "'外れ'", "'ジムと序列'", "'信頼'"],
  'screen-fight.js': ['指名挑戦者', 'プロテスト免除', 'B級から始められる', 'A級から始められる'],
  'screen-milestone.js': ['高校卒業', 'プロテスト合格', 'B級昇格', 'A級昇格', '王座獲得', '伸びが落ちる型', 'いちばん伸びる型', '巻き返す型', "'C級・B級'"],
  'screen-protest.js': ["'2回'", '全国優勝2回'],
  'screen-promote.js': ['国内ランカー'],
  'screen-seniors.js': ['国内ランカー', 'ランカーに届かず', 'game.saved'],
  'screen-transfer.js': ['プロ転向を機に', 'A級昇格を機に'],
  'screen-injury.js': ['次の期に響く怪我をしました', '回復力を上げるほど', '選手の体を守るための判断です'],
  'screen-advice.js': ['もう挑戦の声はかからない', "'ジムは離れない'", '次に断ると、ジムを離れて引退になります'],
  'screen-result.js': ["'圏外'", 'proTestResult'],
};

test('画面のファイルが、config・view に移した言い方を持っていない（T-222）', () => {
  for (const file of Object.keys(GONE)) {
    const src = code(file);
    for (const w of GONE[file]) assert.ok(!src.includes(w), file + ' に「' + w + '」が残っている');
  }
});

test('移した言い方は config にある（T-221 の L1〜L14。画面が読む先）', () => {
  const { loadEngine } = require('../helpers/engine.js');
  const C = loadEngine().config;
  assert.equal(C.career.bestTitleLabels.ranked, '国内ランカー');
  assert.equal(C.career.bestTitleLabels.none, 'ランカーに届かず');
  for (const k of ['ace', 'second', 'buried']) assert.equal(typeof C.gymRank[k].label, 'string', 'gymRank.' + k + '.label');
  for (const k of ['condition', 'growthParts', 'noFightReason', 'licenses', 'milestones', 'transferAt', 'injury', 'advice']) {
    assert.equal(typeof C.labels[k], 'object', 'labels.' + k);
  }
  assert.ok(Array.isArray(C.labels.growthPartOrder) && Array.isArray(C.labels.growthStages));
  for (const k of ['defenseOpponent', 'twoNationalWins', 'unranked']) assert.equal(typeof C.labels[k], 'string', 'labels.' + k);
  const nomad = C.gyms.find((g) => g.key === 'nomad');
  for (const l of nomad.lottery) assert.equal(typeof l.short, 'string', l.key + ' の short');
  for (const g of C.growthTypes) assert.equal(typeof g.note, 'string', g.key + ' の note');
});
