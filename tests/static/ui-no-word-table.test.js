'use strict';
// T-221 の完了条件1（持ち主：qa）：画面（`src/ui/`）に、エンジンの config にある言葉の表を持たない（D-059）。
// 立場の名前・ひとこと・相手の言い方、★の項目の名前、階級の3つの違いの名前、特殊能力の種類の名前、
// 王座に届かなかった最高位の言い方、練習の★がないジムの言い方、〇〇の才の説明は、config から引く。
//
// 見るのは、`src/ui/*.js` の文字列リテラル（コメントは見ない）。config のこれらの言葉と「まるごと同じ」文字列があれば落ちる。
// 自己テスト（selftest-*.js）も対象：自己テストの中に言葉の表を写すと、同じ表どうしで比べて食い違いを拾えない（T-221 の完了条件3）。
// 言葉が読めなかったら、黙って合格にせず落ちる。

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..', '..');
const UI_DIR = path.join(ROOT, 'src', 'ui');

require(path.join(ROOT, 'src', 'engine', 'config.js'));
const config = globalThis.Dopa.config;

// コメントを飛ばして、文字列リテラル（'…' "…" `…`）の中身を配列で返す
function literals(src) {
  const out = [];
  let i = 0;
  const n = src.length;
  while (i < n) {
    const c = src[i];
    const d = src[i + 1];
    if (c === '/' && d === '/') {
      while (i < n && src[i] !== '\n') i++;
    } else if (c === '/' && d === '*') {
      i += 2;
      while (i < n && !(src[i] === '*' && src[i + 1] === '/')) i++;
      i += 2;
    } else if (c === "'" || c === '"' || c === '`') {
      let s = '';
      i++;
      while (i < n && src[i] !== c && !(c !== '`' && src[i] === '\n')) {
        if (src[i] === '\\') { s += src[i + 1] || ''; i += 2; } else s += src[i++];
      }
      i++;
      out.push(s);
    } else {
      i++;
    }
  }
  return out;
}

// config の言葉（出どころの名前つき）。まるごと同じ文字列を画面に書いてはいけない
function words() {
  const w = new Map();
  const add = (where, s) => { if (typeof s === 'string' && s.length >= 2 && !w.has(s)) w.set(s, where); };
  for (const [k, v] of Object.entries(config.perks.kindLabels || {})) add('config.perks.kindLabels.' + k, v);
  for (const [k, v] of Object.entries(config.career.belowTitleLabels || {})) add('config.career.belowTitleLabels.' + k, v);
  for (const rank of ['ace', 'second', 'buried']) {
    const row = config.gymRank[rank] || {};
    for (const f of ['label', 'note', 'opponentLabel']) add(`config.gymRank.${rank}.${f}`, row[f]);
  }
  for (const s of config.gymStars || []) add('config.gymStars ' + s.key, s.label);
  for (const m of config.weightClassTraits || []) add('config.weightClassTraits ' + m.key, m.label);
  for (const g of config.gyms || []) add('config.gyms ' + g.key + ' の trainingNote', g.trainingNote);
  for (const p of config.perks.talents || []) add('config.perks.talents ' + p.key + ' の note', p.note);
  // T-222（E14〜E18）で config に置いた練習の画面の言葉（T-223 で画面の表を消した。D-065・D-066）：
  // 伸びの内訳の行の名前、内訳に添える行の名前と効き方、試合なしの理由、出稽古ジムの抽選結果の短い言い方と中身の文、怪我の重さの言い方
  for (const p of config.growthParts || []) add('config.growthParts ' + p.key, p.label);
  for (const x of config.growthExtras || []) { add('config.growthExtras ' + x.key + ' の label', x.label); add('config.growthExtras ' + x.key + ' の effect', x.effect); }
  for (const [k, v] of Object.entries((config.career && config.career.noFightLabels) || {})) add('config.career.noFightLabels.' + k, v);
  for (const g of config.gyms || []) for (const l of g.lottery || []) { add('config.gyms ' + g.key + ' の lottery ' + l.key + ' の tag', l.tag); add('config.gyms ' + g.key + ' の lottery ' + l.key + ' の label', l.label); }
  for (const r of config.injury.severity || []) add('config.injury.severity ' + r.key + ' の label', r.label);
  // T-224（E20〜E23）で config に置いた試合・節目の画面の言葉（T-226 で画面の仮の言葉を消した。D-067・D-071）：
  // 試合の相手の呼び方、アマのライセンスの言い方、成長型の時期の名前
  for (const k of (config.fight && config.fight.kinds) || []) add('config.fight.kinds ' + k.key + ' の opponentLabel', k.opponentLabel);
  for (const [k, v] of Object.entries((config.amateur && config.amateur.licenseLabels) || {})) add('config.amateur.licenseLabels.' + k, v);
  for (const g of config.growthStages || []) add('config.growthStages ' + g.key, g.label);
  // T-307（E28〜E30）で config に置いた「キーごとに決まった文」と、ランキングの圏外の言い方（T-308 で画面の表を消した。D-059・D-083）：
  // 移籍の話の「話が来たわけ」、怪我の知らせの導入の文、プロテストの結果の札、階級のずれのペナルティの項目の言い方と「ペナルティなし」、圏外
  for (const [k, v] of Object.entries((config.gymTransfer && config.gymTransfer.reasonLabels) || {})) add('config.gymTransfer.reasonLabels.' + k, v);
  for (const [k, v] of Object.entries((config.injury && config.injury.introLabels) || {})) add('config.injury.introLabels.' + k, v);
  for (const [k, v] of Object.entries((config.career.proTest && config.career.proTest.resultLabels) || {})) add('config.career.proTest.resultLabels.' + k, v);
  for (const p of (config.classShift && config.classShift.penaltyLabels) || []) add('config.classShift.penaltyLabels ' + p.key, p.label);
  add('config.classShift.noPenaltyLabel', config.classShift && config.classShift.noPenaltyLabel);
  add('config.career.ranking.unrankedLabel', config.career.ranking && config.career.ranking.unrankedLabel);
  // M6 の回17b（D-153・D-157 (3)）で config に置いたゲームの用語：対戦カード・ゲージ・ラウンドの印と起きたこと・必殺技と系統・
  // 伸びしろ・素質の帯・再起戦・試合なしの予告・帯の名札。ただし stripLabels.stage（「ランキング」）は国内ランキングの意味の一般語として
  // 画面の文にも使うので入れない（PO の考え。D-157 の宿題）
  const cards = (config.fight && config.fight.cardLabels) || {};
  for (const [k, v] of Object.entries(cards)) if (k !== 'bars') add('config.fight.cardLabels.' + k, v);
  for (const [k, v] of Object.entries(cards.bars || {})) add('config.fight.cardLabels.bars.' + k, v);
  const bout = (config.fight && config.fight.bout) || {};
  for (const f of ['gaugeLabels', 'markLabels']) for (const [k, v] of Object.entries(bout[f] || {})) add(`config.fight.bout.${f}.${k}`, v);
  for (const [k, row] of Object.entries(bout.happeningLabels || {})) for (const [side, v] of Object.entries(row)) add(`config.fight.bout.happeningLabels.${k}.${side}`, v);
  for (const b of (config.fight && config.fight.strengthBands) || []) add('config.fight.strengthBands ' + b.key, b.label);
  for (const [k, v] of Object.entries(config.skillLabels || {})) add('config.skillLabels.' + k, v);
  for (const l of config.skillLines || []) add('config.skillLines ' + l.key, l.label);
  for (const k of config.skills || []) add('config.skills ' + k.key, k.label);
  for (const f of ['label', 'maxLabel', 'overflowLabel']) add('config.ceilings.' + f, config.ceilings && config.ceilings[f]);
  for (const [k, v] of Object.entries((config.ceilings && config.ceilings.bandLabels) || {})) add('config.ceilings.bandLabels.' + k, v);
  for (const [k, v] of Object.entries((config.career && config.career.noFightNextLabels) || {})) add('config.career.noFightNextLabels.' + k, v);
  add('config.career.comebackLabel', config.career && config.career.comebackLabel);
  add('config.outlook.stripLabels.boost', config.outlook && config.outlook.stripLabels && config.outlook.stripLabels.boost);
  for (const p of config.perks.rare || []) add('config.perks.rare ' + p.key, p.label);
  // M7（T-705・T-706。docs/api.md 7節 E48〜E51）：分からない伸びしろの字と分かった期の印、王座戦の声の見出し・言い方・段の言葉、
  // ジムのひとことの特徴。unknownLabel は1文字なので、長さの足切り（add）を通さずに入れる
  const unknown = config.ceilings && config.ceilings.unknownLabel;
  if (typeof unknown === 'string' && unknown && !w.has(unknown)) w.set(unknown, 'config.ceilings.unknownLabel');
  add('config.ceilings.freshLabel', config.ceilings && config.ceilings.freshLabel);
  const call = (config.outlook && config.outlook.titleCall) || {};
  for (const f of ['title', 'about']) add('config.outlook.titleCall.' + f, call[f]);
  for (const b of call.bands || []) add('config.outlook.titleCall.bands ' + b.key, b.label);
  for (const g of config.gyms || []) add('config.gyms ' + g.key + ' の trait', g.trait);
  // M7（T-721・T-727・T-729。E53・E54・E58・E59）：そのジムだけのこと、地元開催・敵地、受け直しの期の級、移籍の見比べの行の名前・見出し・値の字
  for (const g of config.gyms || []) add('config.gyms ' + g.key + ' の feature', g.feature);
  for (const [k, v] of Object.entries((config.fight && config.fight.venues) || {})) add('config.fight.venues.' + k, v);
  add('config.career.traineeLabel', config.career && config.career.traineeLabel);
  const compare = (config.gymTransfer && config.gymTransfer.compare) || {};
  // 「序列」（labels.rank）は、いまの画面（screen-gym.js）が見出しに使う一般語なので入れない。
  for (const [k, v] of Object.entries(compare.labels || {})) if (k !== 'rank') add('config.gymTransfer.compare.labels.' + k, v);
  for (const k of ['offer', 'now', 'change']) add('config.gymTransfer.compare.headings.' + k, compare.headings && compare.headings[k]);
  add('config.gymTransfer.compare.redo', compare.redo);
  // T-729（E60。D-201）：移籍の見込みの行の名前と理由、おすすめの言葉、列の頭、試している途中
  const forecast = (config.gymTransfer && config.gymTransfer.forecast) || {};
  for (const r of forecast.rows || []) for (const f of ['label', 'up', 'down']) add('config.gymTransfer.forecast.rows ' + r.key + ' の ' + f, r[f]);
  for (const f of ['text', 'advice', 'head']) for (const [k, v] of Object.entries(forecast[f] || {})) if (k !== 'percent') add('config.gymTransfer.forecast.' + f + '.' + k, v);
  for (const f of ['running', 'failed', 'advised', 'even']) add('config.gymTransfer.forecast.' + f, forecast[f]);
  return w;
}

// 偶然に同じ文字になるだけで、言葉の表ではないもの（ファイルと文字列の組。理由つき）。増やすときは理由を書く
// （この検査は文字列リテラルが config の言葉と「まるごと同じ」ときだけ落とす。「うち${n}KO」のように、文の一部に単位として
//  含まれる書き方は、まるごと同じではないので ALLOW に足さない。T-209 の `うち${n}KO` はこの形で、検査の目を避けたのではなく
//  正しい書き方。単独の 'KO' を単位として使うときは、下の screen-seniors.js のように理由つきで足す）
const ALLOW = [
  ['screen-gym.js', '練習', '根性ジムの「練習 ×N」の行の見出し（★の項目の名前ではない）'],
  ['screen-seniors.js', 'KO', '戦績「N勝N敗N分 NKO」の単位'],
  ['selftest-seniors.js', 'KO', '戦績の単位（画面の文と突き合わせる期待値の一部）'],
  ['screen-seniors.js', '特殊能力', '先輩のカードの「特殊能力」欄の見出し（種類の名前ではない）'],
  ['screen-result.js', '特殊能力', '結果カードの項目名（企画書の言い方。種類の名前を引く表ではない。D-078 (1)）'],
  ['screen-result.js', '成長型', '結果カードの項目名（企画書の言い方。成長型の内訳の行の名前ではない。D-078 (1)）'],
  ['screen-seniors.js', '先輩', '「先輩N人と進む」の文の部品（内訳の行の名前 growthParts の seniors とは別の文）'],
  ['selftest-seniors.js', '先輩', '上と同じ文の期待値の部品'],
  ['screen-fight.js', '相手', 'ラウンドの行の「相手がダウンした」印の主語（試合の相手の呼び方 opponentLabel を引く場所ではない。呼び方は config.fight.kinds から引く）'],
  ['selftest-created.js', '成長型', '伏せている成長型の言葉が画面に漏れていないかの確認（indexOf）。言葉の表を引く用途ではない'],
  ['selftest-protest.js', '不合格', '合格・免除の札に「不合格」が出ていないかの確認（indexOf）。札の言葉の表ではない（札の言葉そのものは config.career.proTest.resultLabels と突き合わせている。T-308）'],
];
const allowed = (file, s) => ALLOW.some((a) => a[0] === file && a[1] === s);

// その行だけの例外 [ファイル, 文字列, 行の中の目印, 理由]。目印のある行がちょうど1つでなければ落ちる。
// 「？」は伸びしろの「まだ分からない」（config.ceilings.unknownLabel）のほかの意味でも使うので、ファイル全体は外さない
// （T-709 が同じファイルに伸びしろの「？」を直に書いたら見つける）
const ALLOW_LINES = [
  ['screen-practice.js', '？', "class: 'pr-reel-blank'", 'まだ回していないリールの窓の字（伸びしろではない）'],
  ['screen-practice.js', '？', "masked ? '？' : times(parts[key])", '伸びの内訳の、成長型が判明する前の行（伸びしろではない）'],
  ['selftest-practice.js', '？', "if (rate !== '？' ||", '上の行の期待値'],
];

// 例外の行から、その文字列だけを消した中身
function withoutAllowedLines(file, src) {
  let lines = src.split('\n');
  for (const [f, word, mark] of ALLOW_LINES) {
    if (f !== file) continue;
    const hits = lines.filter((l) => l.includes(mark));
    assert.equal(hits.length, 1, `${file}：例外の目印「${mark}」の行がちょうど1つない（画面が変わったら、この例外も直す）`);
    lines = lines.map((l) => (l.includes(mark) ? l.split(`'${word}'`).join("''") : l));
  }
  return lines.join('\n');
}

function files() {
  return fs.readdirSync(UI_DIR).filter((f) => f.endsWith('.js'));
}

test('config の言葉が読めている（この検査が空振りしない）', () => {
  const w = words();
  assert.ok(w.size >= 20, `config の言葉が ${w.size} 個しか読めない`);
  for (const must of ['成長型', 'ジムと序列', 'ドパゾーン', '特大以上×2.5', '80以上の半減', 'プロテストの再受験', 'ガラスの拳', '大当たり', '名トレーナーが出稽古に来た', '軽い怪我', '重い怪我', 'ドクターストップ', '指名挑戦者', 'プロテスト免除', 'B級（6回戦）から', 'A級（8〜10回戦）から', 'ランカー以降']) {
    assert.ok(w.has(must), `config から「${must}」が読めない（T-222 の言葉。config の書き方が変わった？）`);
  }
  for (const must of ['プロ転向を聞きつけて、誘いが来た', '試合のあとの診断', '不合格', '怪我', '相手が手ごわくなる', 'ペナルティなし', '圏外']) {
    assert.ok(w.has(must), `config から「${must}」が読めない（T-307 の言葉。config の書き方が変わった？）`);
  }
  for (const must of ['戦力', '下馬評', '解説', '体力', 'メンタル', '取った', '取られた', '五分', '相手ダウン', 'スタミナ切れ', '必殺技', 'を覚えた', '高速パンチ', '不死鳥', '守り', '伸びしろ', 'MAX', 'あふれ', '得意', '苦手寄り', '再起戦', '試合なし', '練習の伸び', '高みへの伸び', '圧倒的に有利']) {
    assert.ok(w.has(must), `config から「${must}」が読めない（M6 の回17b の言葉。config の書き方が変わった？）`);
  }
  assert.ok(!w.has('ランキング'), '「ランキング」は一般語なので入れない（D-157 の宿題）');
  for (const must of ['？', '上限が見えた', '王座戦の声', '組みやすい', '組みにくい', 'ふつう', '国内は地元、世界は敵地', 'エースなら世界が近い', '特殊能力がよく付く', 'いちばん伸びて怪我が少ない', '当たり年は大きく伸びる', '国内王座戦は地元開催。環太平洋と世界は敵地', '地元開催', '敵地', '練習生', '移ると良くなること', '移ると悪くなること', '怪我のしやすさ']) {
    assert.ok(w.has(must), `config から「${must}」が読めない（M7 の言葉。config の書き方が変わった？）`);
  }
  for (const must of ['エース', '二番手', '埋もれ', '相手を選べる', '不利な相手', 'ふつうの相手', '国内ランカー', 'ランカーに届かず', '回復力次第', '毎期抽選', 'マッチメイク', '国内の層', '世界の壁', 'レア', 'マイナス']) {
    assert.ok(w.has(must), `config から「${must}」が読めない（config の書き方が変わった？）`);
  }
});

test('src/ui/ に、config にある言葉の表がない（文字列リテラルが config の言葉と同じにならない）', () => {
  const w = words();
  const found = [];
  for (const f of files()) {
    const src = fs.readFileSync(path.join(UI_DIR, f), 'utf8');
    for (const s of literals(withoutAllowedLines(f, src))) if (w.has(s) && !allowed(f, s)) found.push(`${f}：「${s}」（${w.get(s)} と同じ）`);
  }
  assert.deepEqual(found, [], '画面に言葉の表を持っている。config（view）から引く：\n' + found.join('\n'));
});

test('この検査の検出力：HEAD の T-207 までの画面にあった表を見つける', () => {
  const w = words();
  const bad = [
    "const RANK_LABELS = { ace: 'エース', second: '二番手', buried: '埋もれ' };",
    "const BEST_BELOW_TITLE = { ranked: '国内ランカー', none: 'ランカーに届かず' };",
    "const KIND_LABEL = { talent: '特殊能力', rare: 'レア', minus: 'マイナス' };",
    "const STAR_LABELS = { training: '練習', insight: '開花', matchmaking: 'マッチメイク', safety: '安全' };",
    "if (def && def.trainingByRecovery) return '回復力次第';",
    "{ key: 'depth', label: '国内の層' }",
    "if (bonus > 0) return '不利な相手';",
    "case 'gym': return 'ジムと序列';",
    "if (reason === 'retake') return 'プロテストの再受験';",
    "el('span', { text: 'ドパゾーン' })",
    "if (lot.key === 'jackpot') return '大当たり';",
    "return sev === 'mid' ? '重い怪我' : '軽い怪我';",
    "const role = started.titleAtStake && !isTitleChallenge(config, started) ? '指名挑戦者' : '相手';",
    "license: { testExempt: 'プロテスト免除', classB: 'B級（6回戦）から', classA: 'A級（8〜10回戦）から' },",
    "if (at === 'proDebut') return 'プロ転向を聞きつけて、誘いが来た';",
    "if (at === 'fight') return '試合のあとの診断';",
    "const word = { pass: '合格', exempt: '免除', fail: '不合格' }[result];",
    "if (p.injuryRate !== 1) parts.push('怪我' + times(p.injuryRate));",
    "if (p.opponentBonus > 0) parts.push('相手が手ごわくなる');",
    "return parts.length ? parts.join('・') : 'ペナルティなし';",
    "return pos > 0 ? pos + '位' : '圏外';",
    "stages: { highschool: '高校', cb: 'C級・B級', a: 'A級', ranked: 'ランカー\\u200b以降' },",
    // M6 の回17b の言葉
    "const MARK = { own: '取った', opponent: '取られた', even: '五分' };",
    "el('span', { text: '下馬評' })",
    "if (line === 'guard') return '守り';",
    "const tag = reel.overflow ? 'あふれ' : 'MAX';",
    // M7 の言葉
    "const text = a.potential ? a.potential.rank : '？';",
    "if (a.potential.fresh) tag.textContent = '上限が見えた';",
    "const BAND = { easy: '組みやすい', hard: '組みにくい' };",
    "el('h2', { text: '王座戦の声' })",
    // 言葉は M7 の T-721 で替わった（E54）。地元・敵地（E53）、受け直しの期の級（E58）、移籍の見比べ（E59）も
    "const TRAIT = { town: '国内は地元、世界は敵地' };",
    "const FEATURE = { rich: 'ジムの中で序列が付く。エースは相手を選べる' };",
    "const VENUE = { home: '地元開催', away: '敵地' };",
    "if (term >= 6) cls.textContent = '練習生';",
    "el('h2', { text: '移ると良くなること' })",
  ];
  for (const code of bad) {
    const hit = literals(code).some((s) => w.has(s));
    assert.ok(hit, `見つけられない：${code}`);
  }
  const ok = "const x = config.gymRank.ace.label; // 'エース' はコメント\nconst y = 'ジムでの立場は';";
  assert.equal(literals(ok).some((s) => w.has(s)), false);
});
