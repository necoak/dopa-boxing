'use strict';
// 静的チェックの禁止語が、使ってよい言葉を誤って捕まえないこと、
// 使ってはいけない言葉を取りこぼさないことを確かめる。
// 禁止語を足すときは、ここの「使ってよい言葉」も見直す（tools/check.mjs の冒頭のコメント）。

const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..', '..');

function listWords() {
  const out = execFileSync(process.execPath, [path.join(ROOT, 'tools', 'check.mjs'), '--list-words'], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  const groups = [];
  let current = null;
  for (const line of out.split('\n')) {
    if (line.startsWith('## ')) {
      current = { group: line.slice(3).trim(), words: [] };
      groups.push(current);
    } else if (line.startsWith('  ') && current) {
      current.words.push(line.trim());
    }
  }
  return groups;
}

const GROUPS = listWords();
// 傷病名のグループは dist だけに当てる別の検査なので、禁止語の照合からは分ける
const FORBIDDEN = GROUPS.filter((g) => !g.group.startsWith('画面に出さない')).flatMap((g) => g.words);
const INJURY = GROUPS.filter((g) => g.group.startsWith('画面に出さない')).flatMap((g) => g.words);

function hits(text) {
  const line = text.normalize('NFKC');
  return FORBIDDEN.filter((p) => new RegExp(p, 'iu').test(line));
}

test('禁止語の一覧が読める', () => {
  assert.ok(FORBIDDEN.length > 50, `禁止語が少なすぎる（${FORBIDDEN.length}）`);
  assert.ok(INJURY.length >= 5, `傷病名が少なすぎる（${INJURY.length}）`);
});

test('企画書で使うと決めた言葉を誤って捕まえない', () => {
  // 階級名とパンチの一般名は競技の一般名詞なので使う（CLAUDE.md「コードの決まり」）
  const allowed = [
    'ミニマム級', 'フライ級', 'バンタム級', 'フェザー級', 'ライト級', 'ウェルター級', 'ミドル級',
    'ジャブ', 'ストレート', 'フック', 'アッパー', 'ボディ', 'カウンター', 'クリンチ', 'ガード',
    // 架空の王座・大会・ジムの名前（企画書「王座」「アマ（高校）の大会」「ジム」）
    '国内王座', '環太平洋王座', '世界王座', '指名挑戦者', '国内ランキング', '国内ランカー',
    '拳聖旗', '若鷲杯', '県大会', '全国ベスト8', '全国優勝',
    '町ジム', '金満ジム', '根性ジム', '科学ジム', '出稽古ジム',
    '鬼仁ボクシングジム', '蒼天拳闘会', '白嶺アスリートラボ', '黒鉄拳友会', '明星プロモーション',
    // ゲームの言葉
    'ドパ拳', 'ドパゾーン', 'ドパ級', '伸びなし', '特大', '超特大', '開眼', '勇退', '引退勧告',
    'ドクターストップ', '目の怪我', '頭部の怪我', '軽傷', '中傷', '重傷', '回復力', '怪我耐性',
    'ファイター', 'ボクサー', 'ボクサーファイター', 'エース', '二番手', '埋もれ',
    'プロテスト', 'C級', 'B級', 'A級', '4回戦', '6回戦', '10回戦', '12R', '防衛戦',
    'KO勝ち', 'TKO負け', '判定勝ち', 'ドロー', '減量', '増量', '適性階級',
    '剛打の才', '速打の才', '妙技の才', '防護の才', '持久の才', '頑健の才', '快復の才',
    '練習の鬼', '大舞台の男', '鉄の顎', '一発屋', 'ゾーン体質', '高みへの伸び',
    // M6 の必殺技の名前（config.skills）と、M6 で足したゲームの言葉
    '高速パンチ', '超高速パンチ', 'フルスイング', '超フルスイング', '必殺カウンター', '軽快ステップ', '鉄壁ガード', '超タフネス',
    '上り調子', '背水の陣', '不死鳥', '必殺技', '伸びしろ', '下馬評', '再起戦',
    '減量の達人', '興行の目玉', 'ジムの看板',
    'ガラスの拳', '本番に弱い', '大振り', '傷つきやすい', '減量苦',
    // 称号（src/engine/config.js の result.titles）
    '世界王者', '環太平洋王者', '国内王者', '鉄壁の王者', '長期政権', '2階級制覇',
    '無敗', 'KOアーティスト', '不屈', '遅咲き', '無念', '最高総合更新', '連勝記録更新',
    // 日常語と衝突しそうなもの
    'リングアナウンス', 'リングサイド', 'アリーナ席', 'ロッキー山脈のような上り坂', '一歩も引かない',
    '光るリール', '緑の帯', '真正面', '三日月', '大橋をわたる',
  ];
  for (const word of allowed) {
    assert.deepStrictEqual(hits(word), [], `「${word}」が禁止語に当たっている`);
  }
});

test('使ってはいけない言葉は取りこぼさない', () => {
  const banned = [
    'WBA', 'WBC', 'IBF', 'WBO', 'OPBF', 'JBC',
    '東洋太平洋王座', '日本王座', '日本王者', '日本タイトル', '日本ランキング',
    'インターハイ', '国民体育大会', '後楽園ホール', '日本武道館', '東京ドーム',
    '帝拳ジム', '協栄ジム', '角海老宝石ジム', 'ワタナベジム', '大橋ジム', '八王子中屋ジム',
    '井上尚弥', '村田諒太', '辰吉丈一郎', 'ファイティング原田', '具志堅用高',
    'マイク・タイソン', 'メイウェザー', 'パッキャオ', 'モハメド・アリ',
    'はじめの一歩', 'あしたのジョー', 'パンチアウト', 'ファイトナイト', 'ボクサーズロード',
    'デンプシーロール', 'ガゼルパンチ', 'ホワイトファング', 'ジョルトカウンター',
    'エバーラスト', '根性○', 'タフ◎',
  ];
  for (const word of banned) {
    assert.notDeepStrictEqual(hits(word), [], `「${word}」が禁止語に当たらない`);
  }
});

test('傷病名は画面に出さない（企画書「怪我」。ユーザーの決定、2026-12-08）', () => {
  const re = new RegExp(INJURY.join('|'), 'u');
  // 「カット・打撲」「拳・肋骨の骨折」はもとの部位の言い方（config.injury.labels）。M6 の T-603 で消したので、当たる側に移した
  for (const word of ['網膜剥離', '硬膜下', '失明', 'パンチドランカー', '骨折', '打撲', '肋骨', 'カット・打撲', '拳・肋骨の骨折']) {
    assert.ok(re.test(word), `「${word}」が傷病名の検査に当たらない`);
  }
  // 画面で使う言い方は当たらない
  for (const word of ['目の怪我', '頭部の怪我', 'ドクターストップ', '軽い怪我', '重い怪我', 'カットイン']) {
    assert.ok(!re.test(word), `「${word}」が傷病名の検査に当たってしまう`);
  }
});

test('いまの成果物とソースが静的チェックに合格する', () => {
  execFileSync(process.execPath, [path.join(ROOT, 'tools', 'build.mjs')], { cwd: ROOT, stdio: 'ignore' });
  const out = execFileSync(process.execPath, [path.join(ROOT, 'tools', 'check.mjs')], { cwd: ROOT, encoding: 'utf8' });
  assert.match(out, /全\d+項目に合格/, out);
});
