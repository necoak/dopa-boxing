'use strict';
// 「足すだけ」を確かめる指紋の道具（T-220）。
// 同じシードと、戻る（back）を含まない同じ操作の並びで通しプレイし、
// イベントと乱数の位置、state、view をそれぞれ FNV-1a でつないだ指紋を返す。
// state と view からは、T-220 で足した項目（下の stripState・stripView）を除いてから測るので、
// 足す前（HEAD）のエンジンにかけても同じ指紋になる。足す前の指紋は、足す前のエンジンの写しに
// この道具をかけて取った（tests/engine/text-tables.test.js）。
//
// T-222（docs/api.md 7節 E17・E18）で、HEAD と違ってよいものが2つ増えた。指紋は取り直さず、
// 測る前に下の toBeforeT222*（足す前の形に戻す）をかける：
//   a. 足した tag（gymLottery のイベント、state.gym.lottery、view.gym.lottery）を除く
//   b. 怪我の重さの言い方（injury のイベント、injury の局面の待ち行列と view.current、
//      state.pending.injuryLabel、view.condition.injury.label）を、新しい言葉から古い言葉
//      （軽い怪我→軽傷、重い怪我→中傷、ドクターストップ→重傷）に戻す。重さ（severity）ごとに、
//      いまの config の label と同じときだけ戻す（違う文字ならそのまま残り、指紋が食い違う）
//
// T-224（docs/api.md 7節 E20〜E26）でも指紋は取り直さず、測る前に下の toBeforeT224*（足す前の形に戻す）をかける。
// イベントは E20〜E25 で変わらない（E20〜E23 は config だけ、E25 は局面の中身だけに足した）ので戻すものはない：
//   a. 重い怪我の局面の待ち行列のデータと view.current に足した at・rankDelta・rankAfter（E25）を除く
//   b. 特殊能力の説明（view.perks[].note）の bigStage・chokeUp・headliner を、新しい言葉から古い言葉に戻す（E24）。
//      いまの config の note と同じときだけ戻す（違う文字ならそのまま残り、指紋が食い違う）。
//      勧告の理由の losingStreak の note は state・view・イベントのどこにも写されていないので、戻すものはない
//   c. 3回目のプロテスト不合格（E26。イベントの並びが変わる）は戻さない。指紋のシード（T-202 の24・T-220 の24）には
//      3回目に落ちるプレイがない（T-224 で HEAD のエンジンにかけて確かめた）。入ってきたら指紋が食い違って気づく
//
// T-227（D-073、docs/backlog.md M2 の「PO の判断が要ること」の9 (2)）で、HEAD と違ってよいものが2つ増えた：
//   a. 王座を持っている間の重い怪我で、内部の順位（rankPos）を動かさない。動いた順位がそのあとの試合の順位の動きと
//      rankHistory につながるので、足す前の形に戻せない。このずれを通る T-220 のシード11 だけは指紋を取り直した
//      （tests/engine/text-tables.test.js のコメント）。T-202 の指紋はイベントと乱数だけを測り、王者の重い怪我は
//      イベントを変えないので、戻すものはない
//   b. 防衛戦では試合の結果で順位を動かさない（fightResult の rankDelta は 0、rankAfter はいまの順位）。
//      この分は、測る前に下の toBeforeT227Events で、足す前の形（防衛戦でも結果の rankDelta で順位を動かした値）に
//      作り直す。足す前の値は、いまの rankAfter（＝試合の前の順位）と config の結果の rankDelta から一通りに決まる。
//      rankDelta が 0 でない防衛戦の fightResult は作り直さない（そのまま残り、指紋が食い違う）。
//      王座を持ったまま rankingBout に負けて順位が下がり、そのあと防衛戦に勝つプレイでは、足す前は順位が上がり、
//      いまは上がらないので state も違うが、指紋のシードにはそのプレイがない（T-227 で HEAD の写しと1手ずつ比べた）

//
// T-307（docs/api.md 7節 E27・E28）でも指紋は取り直さず、測る前に下の toBeforeT307*（足す前の形に戻す）をかける。
// イベント・乱数の位置・操作の数は E27〜E31 で変わらない（戻すものはない）：
//   a. 結果（state.result・view.result）の rankHistory・fights・injuries の行に足した termLabel（E28）を除く
//   b. 先輩に選べる保存の記録（state.savedList と setupHistory の控えの savedList）の rankHistory・fights・injuries（E27）を除く。
//      エンジンは渡された記録をそのまま持つだけで、足したのは記録を作る toRecord の側（makeSaved が新しい形の記録を作る）。
//      M2 までの形の記録を渡せば、state は足す前と1文字も違わない
//
// T-421（docs/api.md 7節 E35。D-109〜D-111）でも指紋は取り直さず、測る前に下の toBeforeT421Events（足す前の形に戻す）を
// イベントの写しにかける。足したのはプロの試合の fightResult のいちばん後ろの beforeFight（試合の前の帯の値）だけで、
// 乱数を引かず、state・view・操作の数とほかのイベントは変えない（戻すものはない）：
//   a. fightResult から beforeFight を除く（アマの大会と試合のない期の fightResult には、もとから入っていない）

//
// T-501（バランス調整。PO の決定 D-135 (1)、D-136 (1)）では、戻す道具を足さず、変わったシードだけ指紋を取り直した
// （tests/engine/additions.test.js・text-tables.test.js の行の末尾のコメントに前の値と原因）。4つの変更
// （(a) 王座を持っていれば防衛戦、(b) 防衛戦の引き分けは王座を守り防衛1回に数える、(c) config.career.titleChoiceEvery 2→4、
// (d) 国内王座戦の相手 73→74・接待の opponentOffset −4→−3）は、試合の種類・勝ち負け・titleChoice の出る期を変え、
// そのあとの乱数の引き方・イベント・操作の数が一通りに決まらないので、足す前の形に戻せない（「乱数の位置と操作の数が同じ」も
// (c) で操作の数が変わるので確かめられない。T-227 のシード11 と同じ扱い）。シードの数（24・24）、比べる部分
// （イベントと乱数の位置 / state / view / 操作の数）、上の toBefore* は変えていない

//
// T-512（docs/api.md 7節 E36〜E40。D-138・D-139）でも指紋は取り直さず、測る前に下の toBeforeT512*（足す前の形に戻す）をかける。
// 足したのは view の4項目（goal・nextFight・danger・recap）と、プロの試合の fightStarted のいちばん後ろの2項目
// （stakes・big）だけで、乱数を引かず、state・操作の数・ほかのイベントと項目は変えない：
//   a. view から goal・nextFight・danger・recap を除く
//   b. fightStarted から stakes・big を除く（アマの大会の fightStarted には、もとから入っていない）
//   c. state は戻すものがない（state に項目を足していない）。titleChoice の勝率の目安（E1）の作りは Dopa.outlook.fightDiff に
//      移したが、同じ式なので view.choices の値は変わらない（指紋で確かめる）

//
// T-603（M6。D-144）では、戻す道具を足さず、全部のシードの指紋を取り直した（tests/engine/additions.test.js・text-tables.test.js の
// 行の末尾のコメントと、その上の段の説明）。段は (1) 怪我の note と config.injury.labels を消す → (2) モードを2つに →
// (3) 先輩の上限を消す → (4) 素質の天井。シードの数（24・24）、比べる部分、上の toBefore* は変えていない
//
// T-604a（試合をラウンドで回す）と T-604b（相手を前に決める・埋もれ・再起戦・相手の値・名前）でも、戻す道具を足さず、
// 指紋を取り直した（tests/engine/additions.test.js・text-tables.test.js の行の末尾のコメントと、その上の段の説明）。
// T-604b の段は (1) 相手の姓の素材 → (2) 相手の値 → (3) 再起戦 → (4) 相手を前の期の終わりに決める

// T-605（必殺技。名前の素材の差し替えを含む）でも、戻す道具を足さず、指紋を取り直した（tests/engine/additions.test.js・
// text-tables.test.js の行の末尾のコメントと、その上の段の説明）。技を1つも覚えないシードは、イベントと乱数の位置が同じ
//
// 回20b（D-159。3度目のダウンでは不死鳥・超タフネスを出さない。説明文の直し）でも、戻す道具を足さず、変わったシードだけ指紋を取り直した
// （tests/engine/additions.test.js・text-tables.test.js の行の末尾のコメントと、その上の段の説明）
//
// T-607（バランス調整。config の値だけ）でも、戻す道具を足さず、変わったシードの指紋を取り直した（tests/engine/additions.test.js・
// text-tables.test.js の行の末尾のコメントと、その上の段の説明）。段は (1) 見通しのしきい値（view だけ）→ (2) 科学ジムの練習の倍率 →
// (3) 国内王座戦の相手 → (4) 天井の苦手寄りの倍率。本の乱数から引く数は config の値によらない（共通の決まり d）
// 回10b（D-149）と回10c（D-150 と T-607 の2回目）でも、戻す道具を足さず、変わったシードの指紋を取り直した（同じ2つのテストの
// 行の末尾のコメントと、その上の段の説明）。回10c の段は (1) D-150（E1・E46 の下馬評に技。view だけ）→ (2) 接待の連敗の数 →
// (3) 守りの技を覚える率 → (4) 釣り合う相手 → (5) 国内王座戦の相手 → (6) 接待の世界の補正

// T-606（M6「対戦カード・下馬評・解説・警告」。docs/api.md 7節 M6-8・E43〜E47。docs/backlog.md M6 の「指紋の取り直しの共通の決まり」の c）
// では指紋を取り直さず、測る前に下の toBeforeT606*（足す前の形に戻す）をかける。乱数を引かず、state・操作の数・乱数の位置と、
// fightStarted・fightResult のほかのイベントは変えない：
//   a. fightStarted から card（対戦カード）を除き、opponent.strength を T-605 のあとの言葉（試合力の差の帯。下の STRENGTH_BANDS_BEFORE_T606）
//      に戻す。差（自分の試合力 − 相手の試合力）はイベントの丸めた数からは一通りに決まらない（下馬評の chance は小数3桁で、帯の
//      切れ目の近くでは決まらない）ので、その手を同じ state と操作でもう一度回し（apply は渡した state を変えない）、Dopa.bout.run に
//      渡された両者の試合力をそのまま読む。回し直した手のイベントが同じでなければ投げる
//   b. fightResult から comment（決着のあとの一言）を除く
//   c. view から career.badge（E47）、choices の odds（E46）と moveUp の strength、局面 advice の current.chanceText、局面 promote の
//      current.odds を除き、choices の defend.strength を T-605 のあとの言葉（Dopa.outlook.fightDiff の差を STRENGTH_BANDS_BEFORE_T606 に
//      当てる。T-605 のあとの E1 と同じ作り）に戻す。goal・nextFight・danger・recap は toBeforeT512View が除くので戻すものはない

// 回17b（D-153・D-156・D-157）でも、戻す道具を足さず、変わったシードの指紋（text-tables.test.js の T-220。view の部分）を取り直した。
// E35 の beforeFight.career に足した badge は toBeforeT421Events が beforeFight ごと除くので、イベントの部分は変わらない

// T-705（M7。docs/api.md 7節 E48。D-188 (3)・D-190）では指紋を取り直さず、測る前に下の toBeforeT705*（足す前の形に戻す）をかける。
// 乱数を引かず、イベント・操作の数・乱数の位置と、state・view のほかの項目は変えない（イベントは戻すものがない）：
//   a. state.boxer から、天井が分かった印（ceilingSeen）を除く
//   b. view.abilities[] から potential を除く

// T-706（M7。docs/api.md 7節 E49〜E51。D-190）でも、足すだけの段では指紋を取り直さず、測る前に下の toBeforeT706*（足す前の形に戻す）を
// かける。乱数を引かず、操作の数・乱数の位置と、state・view・イベントのほかの項目は変えない：
//   a. view から career.titleCall、局面 gym の choices[].titleCall・trait、局面 transfer の current.titleCall・trait、
//      局面 rankAnnounce の current.before・titleCall・titleCallBefore を除く
//   b. state の待ち行列の rankAnnounce のデータから before を除く（局面 gym より前の控え setupHistory には待ち行列がない）
//   c. 対戦カードの own・opponent の abilities は、card と nextFight を除く toBeforeT606Events・toBeforeT512View が除く
// 同じ T-706 の2段目（D-193 (1)：移籍を受けたら、待ち行列に残った前のジムの序列の発表を捨てる）は、発表の「次へ」が1手減るので
// 足す前の形には戻せないが、指紋の48本にはその形を通るシードがなく、取り直していない（1段目の写しと比べ、当たらないシードは全部の手で同じ、
// 当たるシードは移籍を受けた手より前が同じことを確かめた）

// T-708（M7。docs/api.md 7節 E52。D-188 (4)・D-190 (3)・D-197 (1)）では、測る前に下の toBeforeT708*（足した country を除く）をかける。
// 乱数を引く数と順・操作の数・相手のスタイル・試合力・能力・試合の種は変えない：
//   a. fightStarted・state.nextBout・view.nextFight の opponent から country を除く
//   b. 海外の選手になった相手の名前（opponent の name・試合の履歴と結果の fights の opponent・決着のあとの一言の中の名前）は、前の名前が
//      いまの state からは一通りに決まらないので戻さない。海外の選手に一度も当たらないシードの指紋は前のまま。当たるシードだけ、
//      名前と国のほかが全部の手で同じことを前の写しと比べて確かめてから取り直した（日本人になった相手の名前は前と同じ）

// T-721（M7。docs/api.md 7節 E53〜E55。D-195 (1)）では、測る前に下の toBeforeT721*（足した項目を除く）をかける。state に足した項目はない：
//   a. fightStarted から venue を除く
//   b. view から、局面 gym の choices[].feature、局面 transfer の current.feature、局面 promote の current.venue、局面 titleChoice の
//      choices[].venue を除く（nextFight は toBeforeT512View が丸ごと除く）
//   c. 科学ジムの早見え（E55）で変わる state.boxer.ceilingSeen・view.abilities[].potential は、toBeforeT705* が除く
// 足すだけの段では、48本の指紋は全部前のまま。ジムの値を変えた段（a〜d）は足す前の形に戻せないので、段ごとに前の写しと1手ずつ比べて
// 変わらないはずの範囲を確かめてから取り直した（tests/engine/text-tables.test.js・additions.test.js のコメント）

// T-727（M7。docs/api.md 7節 E58。D-198 (5)）では指紋を取り直さず、測る前に下の toBeforeT727View（言葉だけを前に戻す）をかける。
// 乱数・イベント・state・操作の数と、view のほかの項目は変えない。戻すのは、高校を出てプロになる前（級のキーが highschool で、期の番号が
// config.career.highschoolTerms 以上）の2つだけで、いまの言葉（「19歳 春」「練習生」）と同じときだけ戻す：
//   a. view.boxer.label を「高{年}{季}」に戻す
//   b. view.career.classLabel を「高校」に戻す（道のりの1段目は、goal を除く toBeforeT512View が除く）

// T-724・T-729（M7。docs/api.md 7節 E57・E59）でも指紋は取り直さず、測る前に下の toBeforeT724View・toBeforeT729View（足した項目を除く）を
// かける。乱数・イベント・state・操作の数と、view のほかの項目は変えない：
//   a. T-724：局面 seniors の choices[].abilities を除く
//   b. T-729：局面 transfer の current.now・current.compare を除く

// M6 の T-603 でモードを2つにした（docs/backlog.md M6 の「指紋の取り直しの共通の決まり」の a）。
// seed % 3 の選び方は残し、もと easy だった seed % 3 == 1 も接待（veryEasy）にする
const MODES = ['normal', 'veryEasy', 'veryEasy'];

function fnv(text, h) {
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

const J = (value) => JSON.stringify(value);

// T-222 の前の、怪我の重さの言い方（config.injury.severity の label）
const LABELS_BEFORE_T222 = { light: '軽傷', mid: '中傷', severe: '重傷' };

// severity の行の label がいまの config の言葉なら、T-222 の前の言葉に戻す
function oldInjuryLabel(Dopa, severity, label) {
  const row = Dopa.config.injury.severity.find((r) => r.key === severity);
  if (row && label === row.label && LABELS_BEFORE_T222[severity]) return LABELS_BEFORE_T222[severity];
  return label;
}

// イベントの並びを T-222 の前の形に戻す（写しを返す）
function toBeforeT222Events(Dopa, events) {
  const copy = JSON.parse(J(events));
  for (const ev of copy) {
    if (ev.type === 'gymLottery') delete ev.tag;
    if (ev.type === 'injury') ev.label = oldInjuryLabel(Dopa, ev.severity, ev.label);
  }
  return copy;
}

// state（の写し）を T-222 の前の形に戻す
function toBeforeT222State(Dopa, copy) {
  if (copy.gym && copy.gym.lottery) delete copy.gym.lottery.tag;
  if (copy.pending && copy.pending.injuryLabel) {
    copy.pending.injuryLabel = oldInjuryLabel(Dopa, copy.pending.injurySeverity, copy.pending.injuryLabel);
  }
  for (const item of copy.queue || []) {
    if (item.phase === 'injury' && item.data) item.data.label = oldInjuryLabel(Dopa, item.data.severity, item.data.label);
  }
  return copy;
}

// view（の写し）を T-222 の前の形に戻す
function toBeforeT222View(Dopa, copy) {
  if (copy.gym && copy.gym.lottery) delete copy.gym.lottery.tag;
  if (copy.phase === 'injury' && copy.current) copy.current.label = oldInjuryLabel(Dopa, copy.current.severity, copy.current.label);
  const hurt = copy.condition && copy.condition.injury;
  if (hurt) hurt.label = oldInjuryLabel(Dopa, hurt.severity, hurt.label);
  return copy;
}

// T-224 の前の、特殊能力の説明（config.perks の note。E24 で言い換えた3つ）
const PERK_NOTES_BEFORE_T224 = {
  bigStage: 'ランキング戦と王座戦で試合力+4',
  chokeUp: 'ランキング戦と王座戦で試合力−4',
  headliner: 'マッチメイクが1.4倍。評価がさらに+2',
};

// イベントの並びを T-227 の前の形に戻す（写しを返す）。防衛戦の fightResult の rankDelta・rankAfter を、
// 足す前の「防衛戦でも試合の結果で順位を動かす」値に作り直す（上の T-227 の b）
function toBeforeT227Events(Dopa, events) {
  const copy = JSON.parse(J(events));
  const ranking = Dopa.config.career.ranking;
  let defense = false;
  for (const ev of copy) {
    if (ev.type === 'fightStarted') defense = ev.kind === 'defense';
    if (ev.type !== 'fightResult' || !defense) continue;
    if (ev.rankDelta !== 0 || !(ev.rankAfter > 0)) continue;
    const def = Dopa.config.fight.results.find((r) => r.key === ev.result);
    if (!def) continue;
    const after = Math.min(Math.max(ev.rankAfter - def.rankDelta, ranking.top), ranking.entryPosition);
    ev.rankDelta = ev.rankAfter - after;
    ev.rankAfter = after;
  }
  return copy;
}

// イベントの並びを T-421 の前の形に戻す（写しを返す）。fightResult に足した beforeFight（E35）を除く
function toBeforeT421Events(Dopa, events) {
  const copy = JSON.parse(J(events));
  for (const ev of copy) if (ev.type === 'fightResult') delete ev.beforeFight;
  return copy;
}

// イベントの並びを T-512 の前の形に戻す（写しを返す）。fightStarted に足した stakes・big（E38）を除く
function toBeforeT512Events(Dopa, events) {
  const copy = JSON.parse(J(events));
  for (const ev of copy) {
    if (ev.type !== 'fightStarted') continue;
    delete ev.stakes;
    delete ev.big;
  }
  return copy;
}

// view（の写し）を T-512 の前の形に戻す。足した goal・nextFight・danger・recap（E36・E37・E39・E40）を除く
function toBeforeT512View(Dopa, copy) {
  delete copy.goal;
  delete copy.nextFight;
  delete copy.danger;
  delete copy.recap;
  return copy;
}

// E28 で足した termLabel を、結果（の写し）の履歴の行から除く
function dropResultTermLabels(result) {
  if (!result) return;
  for (const name of ['rankHistory', 'fights', 'injuries']) for (const row of result[name] || []) delete row.termLabel;
}

// E27 で足した3つの項目を、保存の記録（の写し）の並びから除く
function dropRecordHistories(list) {
  for (const row of list || []) {
    delete row.rankHistory;
    delete row.fights;
    delete row.injuries;
  }
}

// state（の写し）を T-307 の前の形に戻す
function toBeforeT307State(Dopa, copy) {
  dropResultTermLabels(copy.result);
  dropRecordHistories(copy.savedList);
  for (const snap of copy.setupHistory || []) dropRecordHistories(snap.savedList);
  return copy;
}

// view（の写し）を T-307 の前の形に戻す
function toBeforeT307View(Dopa, copy) {
  dropResultTermLabels(copy.result);
  return copy;
}

// E25 で足した項目を、重い怪我の局面のデータ（の写し）から除く
function dropInjuryAdditions(data) {
  if (!data) return;
  delete data.at;
  delete data.rankDelta;
  delete data.rankAfter;
}

// view.perks[].note がいまの config の note なら、T-224 の前の言葉に戻す
function oldPerkNote(Dopa, key, note) {
  if (!(key in PERK_NOTES_BEFORE_T224)) return note;
  const all = [].concat(Dopa.config.perks.talents, Dopa.config.perks.rare, Dopa.config.perks.minus);
  const def = all.find((p) => p.key === key);
  if (def && note === def.note) return PERK_NOTES_BEFORE_T224[key];
  return note;
}

// state（の写し）を T-224 の前の形に戻す
function toBeforeT224State(Dopa, copy) {
  for (const item of copy.queue || []) if (item.phase === 'injury') dropInjuryAdditions(item.data);
  return copy;
}

// view（の写し）を T-224 の前の形に戻す
function toBeforeT224View(Dopa, copy) {
  if (copy.phase === 'injury') dropInjuryAdditions(copy.current);
  for (const p of copy.perks || []) p.note = oldPerkNote(Dopa, p.key, p.note);
  return copy;
}

// E13 のために足した内部の項目（gymDraw）を除く
function stripState(st) {
  const copy = JSON.parse(J(st));
  delete copy.gymDraw;
  for (const snap of copy.setupHistory || []) delete snap.gymDraw;
  return copy;
}

// E6〜E12 で view に足した項目を除く（〇〇の才の note は、足す前は '' だった）
function stripView(view) {
  const copy = JSON.parse(J(view));
  for (const p of copy.perks || []) if (p.kind === 'talent') delete p.note;
  if (copy.career) delete copy.career.classChangesLeft;
  if (copy.gym) delete copy.gym.matchmakingRate;
  for (const c of copy.choices || []) {
    if (copy.phase === 'seniors') {
      delete c.record;
      delete c.bestTitleLabel;
    }
    if (copy.phase === 'gym') delete c.trainingNote;
  }
  return copy;
}

// 通しプレイ（back は使わない。quit はまれに選ぶ）。
// 先輩選択では、保存の記録から 0〜3人を選ぶ。名前はシードが4の倍数のとき空（エンジンが名前を引く）
function playNoBack(Dopa, seed, saved, onStep) {
  const mode = MODES[seed % MODES.length];
  const pick = Dopa.rng.create((seed * 2654435761) >>> 0);
  const list = saved || [];
  let st = Dopa.engine.create({ seed, mode, saved: list });
  let steps = 0;
  while (st.phase !== 'result') {
    steps += 1;
    if (steps > 4000) throw new Error('終わらない（seed=' + seed + '）');
    const usable = Dopa.engine
      .actions(st)
      .filter((a) => (a.type !== 'back' && a.type !== 'quit') || (a.type === 'quit' && pick.int(50) === 0));
    let action;
    if (st.phase === 'mode') action = { type: 'chooseMode', mode };
    else if (st.phase === 'create') {
      action = { type: 'createBoxer', name: seed % 4 === 0 ? '' : '指紋' + seed, style: Dopa.config.styles[pick.int(Dopa.config.styles.length)].key };
    } else if (st.phase === 'seniors') {
      const count = pick.int(Math.min(Dopa.config.seniors.max, list.length) + 1);
      const ids = [];
      for (let i = 0; i < count; i += 1) ids.push(list[(seed + i) % list.length].id);
      action = { type: 'chooseSeniors', ids };
    } else action = usable[pick.int(usable.length)];
    const out = Dopa.engine.apply(st, action);
    if (out.events.some((e) => e.type === 'rejected')) throw new Error('はじかれた: ' + st.phase + ' / ' + J(action));
    if (onStep) onStep(st, action, out);
    st = out.state;
  }
  return st;
}

// T-606 の前の、相手の強さの見た目（config.fight.strengthBands。自分の試合力 − 相手の試合力 が from 以上なら、その帯の言い方）
const STRENGTH_BANDS_BEFORE_T606 = [
  { label: '力の差がある', from: 6 },
  { label: 'やや有利', from: 2 },
  { label: '互角', from: -2 },
  { label: '強敵', from: -6 },
  { label: '格上', from: -999 },
];

function strengthBeforeT606(diff) {
  for (const band of STRENGTH_BANDS_BEFORE_T606) if (diff >= band.from) return band.label;
  return STRENGTH_BANDS_BEFORE_T606[STRENGTH_BANDS_BEFORE_T606.length - 1].label;
}

// その手（before に action をかけた apply）で Dopa.bout.run に渡された両者の試合力の差を、試合の順に返す
function boutDiffs(Dopa, before, action, events) {
  const run = Dopa.bout.run;
  const diffs = [];
  Dopa.bout.run = function (rng, ctx) {
    diffs.push(ctx.own.power - ctx.opponent.power);
    return run.apply(this, arguments);
  };
  let again;
  try {
    again = Dopa.engine.apply(before, action);
  } finally {
    Dopa.bout.run = run;
  }
  // 回し直した手の対戦カードが、渡されたイベントと同じか（ほかの toBefore* をかけたあとのイベントでも card はそのまま）
  const cards = (list) => J(list.filter((ev) => ev.type === 'fightStarted' && ev.card).map((ev) => ev.card));
  if (cards(again.events) !== cards(events)) throw new Error('toBeforeT606Events：回し直した手のイベントが違う');
  return diffs;
}

// イベントの並びを T-606 の前の形に戻す（写しを返す）。上の T-606 の a・b。ctx は { before, action }（その手の前の state と操作）。
// プロの試合のない手では ctx を使わない
function toBeforeT606Events(Dopa, events, ctx) {
  const copy = JSON.parse(J(events));
  const started = copy.filter((ev) => ev.type === 'fightStarted' && ev.card);
  if (started.length) {
    if (!ctx || !ctx.before) throw new Error('toBeforeT606Events：プロの試合のある手には、その手の前の state と操作が要る');
    const diffs = boutDiffs(Dopa, ctx.before, ctx.action, events);
    if (diffs.length !== started.length) throw new Error('toBeforeT606Events：試合の数が合わない');
    started.forEach((ev, i) => {
      ev.opponent.strength = strengthBeforeT606(diffs[i]);
      delete ev.card;
    });
  }
  for (const ev of copy) if (ev.type === 'fightResult') delete ev.comment;
  return copy;
}

// view（の写し）を T-606 の前の形に戻す。上の T-606 の c。st は view を作った state
function toBeforeT606View(Dopa, copy, st) {
  if (copy.career) delete copy.career.badge;
  if (copy.phase === 'titleChoice') {
    const mode = Dopa.config.modes.find((m) => m.key === st.mode);
    for (const c of copy.choices || []) {
      delete c.odds;
      if (c.key === 'moveUp') delete c.strength;
      if (c.key === 'defend' && st.career && st.career.title) c.strength = strengthBeforeT606(Dopa.outlook.fightDiff(st, 'defense', mode));
    }
  }
  if (copy.current) {
    if (copy.phase === 'advice') delete copy.current.chanceText;
    if (copy.phase === 'promote') delete copy.current.odds;
  }
  return copy;
}

// state（の写し）を T-705 の前の形に戻す。上の T-705 の a（setupHistory の控えはスピンの前なので、印は入らない）
function toBeforeT705State(Dopa, copy) {
  if (copy.boxer) delete copy.boxer.ceilingSeen;
  return copy;
}

// view（の写し）を T-705 の前の形に戻す。上の T-705 の b
function toBeforeT705View(Dopa, copy) {
  for (const a of copy.abilities || []) delete a.potential;
  return copy;
}

// state（の写し）を T-706 の前の形に戻す。上の T-706 の b
function toBeforeT706State(Dopa, copy) {
  for (const item of copy.queue || []) if (item.phase === 'rankAnnounce') delete item.data.before;
  return copy;
}

// view（の写し）を T-706 の前の形に戻す。上の T-706 の a
function toBeforeT706View(Dopa, copy) {
  if (copy.career) delete copy.career.titleCall;
  const rows = copy.phase === 'gym' ? copy.choices : copy.phase === 'transfer' ? [copy.current] : [];
  for (const row of rows) {
    delete row.titleCall;
    delete row.trait;
  }
  if (copy.phase === 'rankAnnounce') for (const key of ['before', 'titleCall', 'titleCallBefore']) delete copy.current[key];
  return copy;
}

// イベントの並びを T-708 の前の形に戻す（写しを返す）。上の T-708 の a
function toBeforeT708Events(Dopa, events) {
  const copy = JSON.parse(J(events));
  for (const ev of copy) if (ev.type === 'fightStarted' && ev.opponent) delete ev.opponent.country;
  return copy;
}

// state（の写し）を T-708 の前の形に戻す。上の T-708 の a
function toBeforeT708State(Dopa, copy) {
  if (copy.nextBout && copy.nextBout.opponent) delete copy.nextBout.opponent.country;
  return copy;
}

// view（の写し）を T-708 の前の形に戻す。上の T-708 の a
function toBeforeT708View(Dopa, copy) {
  if (copy.nextFight && copy.nextFight.opponent) delete copy.nextFight.opponent.country;
  return copy;
}

// イベントの並びを T-721 の前の形に戻す（写しを返す）。上の T-721 の a
function toBeforeT721Events(Dopa, events) {
  const copy = JSON.parse(J(events));
  for (const ev of copy) if (ev.type === 'fightStarted') delete ev.venue;
  return copy;
}

// view（の写し）を T-721 の前の形に戻す。上の T-721 の b
function toBeforeT721View(Dopa, copy) {
  for (const row of copy.choices || []) {
    if (copy.phase === 'gym') delete row.feature;
    if (copy.phase === 'titleChoice') delete row.venue;
  }
  if (copy.phase === 'transfer') delete copy.current.feature;
  if (copy.phase === 'promote') delete copy.current.venue;
  return copy;
}

// view（の写し）を T-727 の前の形に戻す。上の T-727 の a・b
function toBeforeT727View(Dopa, copy) {
  const c = Dopa.config.career;
  if (!copy.career || copy.career.classKey !== 'highschool' || copy.boxer.term < c.highschoolTerms) return copy;
  const season = copy.boxer.term % c.termsPerYear === 0 ? '春' : '秋';
  if (copy.boxer.label === copy.boxer.age + '歳 ' + season) copy.boxer.label = '高' + (Math.floor(copy.boxer.term / c.termsPerYear) + 1) + season;
  if (copy.career.classLabel === c.traineeLabel) copy.career.classLabel = '高校';
  return copy;
}

// view（の写し）を T-724 の前の形に戻す。上の a
function toBeforeT724View(Dopa, copy) {
  if (copy.phase === 'seniors') for (const row of copy.choices) delete row.abilities;
  return copy;
}

// view（の写し）を T-729 の前の形に戻す。上の b
function toBeforeT729View(Dopa, copy) {
  if (copy.phase === 'transfer') for (const key of ['now', 'compare']) delete copy.current[key];
  return copy;
}

// 先輩に選べる保存の記録を作る（先輩なしで通しプレイし、保存される選手を count 人まで）
function makeSaved(Dopa, count, fromSeed) {
  const saved = [];
  const ends = [];
  for (let seed = fromSeed || 9000; saved.length < (count || 8) && seed < (fromSeed || 9000) + 400; seed += 1) {
    const end = playNoBack(Dopa, seed, []);
    const row = Dopa.save.toRecord(end);
    if (row) {
      saved.push(row);
      ends.push(end);
    }
  }
  return { saved, ends };
}

// 1つのシードの指紋：「イベントと乱数の位置 / state / view / 操作の数」
function fingerprint(Dopa, seed, saved) {
  let hEvents = 2166136261;
  let hState = 2166136261;
  let hView = 2166136261;
  let steps = 0;
  const first = Dopa.engine.create({ seed, mode: MODES[seed % MODES.length], saved: saved || [] });
  const viewBefore = (st) =>
    toBeforeT706View(Dopa, toBeforeT705View(Dopa, toBeforeT606View(Dopa, toBeforeT512View(Dopa, toBeforeT307View(Dopa, toBeforeT224View(Dopa, toBeforeT222View(Dopa, toBeforeT708View(Dopa, toBeforeT721View(Dopa, toBeforeT727View(Dopa, toBeforeT724View(Dopa, toBeforeT729View(Dopa, stripView(Dopa.engine.view(st))))))))))), st)));
  hView = fnv(J(viewBefore(first)), hView);
  playNoBack(Dopa, seed, saved, (before, action, out) => {
    steps += 1;
    hEvents = fnv(
      J(toBeforeT606Events(Dopa, toBeforeT512Events(Dopa, toBeforeT421Events(Dopa, toBeforeT227Events(Dopa, toBeforeT222Events(Dopa, toBeforeT708Events(Dopa, toBeforeT721Events(Dopa, out.events)))))), { before, action })) +
        '|' + out.state.rng,
      hEvents
    );
    hState = fnv(J(toBeforeT708State(Dopa, toBeforeT706State(Dopa, toBeforeT705State(Dopa, toBeforeT307State(Dopa, toBeforeT224State(Dopa, toBeforeT222State(Dopa, stripState(out.state)))))))), hState);
    hView = fnv(J(viewBefore(out.state)), hView);
  });
  return [hEvents.toString(16), hState.toString(16), hView.toString(16), steps].join('/');
}

module.exports = {
  fnv,
  stripState,
  stripView,
  playNoBack,
  makeSaved,
  fingerprint,
  MODES,
  LABELS_BEFORE_T222,
  toBeforeT222Events,
  toBeforeT222State,
  toBeforeT222View,
  PERK_NOTES_BEFORE_T224,
  toBeforeT224State,
  toBeforeT224View,
  toBeforeT227Events,
  toBeforeT421Events,
  toBeforeT512Events,
  toBeforeT512View,
  STRENGTH_BANDS_BEFORE_T606,
  toBeforeT606Events,
  toBeforeT606View,
  toBeforeT307State,
  toBeforeT307View,
  toBeforeT705State,
  toBeforeT705View,
  toBeforeT706State,
  toBeforeT706View,
  toBeforeT708Events,
  toBeforeT708State,
  toBeforeT708View,
  toBeforeT721Events,
  toBeforeT721View,
  toBeforeT727View,
  toBeforeT724View,
  toBeforeT729View,
};
