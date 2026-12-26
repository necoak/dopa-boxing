'use strict';
// T-220「画面が持っている言葉の表と引き算をエンジンに移す（足すだけ。E6〜E12）。
// ジムの候補を戻っても引き直さない（E13）」のテスト。
// docs/api.md 7節「M2 の T-207 のあとで足すもの（E6〜E12）」と5節「back（戻る）とジムの候補（E13）」。
// D-059・D-060。どれも足すだけで、戻るを含まない操作の並びでは、イベント・乱数の進み方・
// いまある値が足す前と同じことも確かめる。

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { loadEngine, engineFiles, ROOT } = require('../helpers/engine.js');
const fp = require('../helpers/fingerprint.js');

const Dopa = loadEngine();
const config = Dopa.config;
const plain = (value) => structuredClone(value);
const J = (value) => JSON.stringify(value);

// 先輩に選べる保存の記録（先輩なしの通しプレイで保存された選手）
const SAVED = fp.makeSaved(Dopa, 6, 9000);

// 設定の段階を進める小さな道具。はじかれたら落とす
function step(st, action) {
  const out = Dopa.engine.apply(st, action);
  const bad = out.events.find((e) => e.type === 'rejected');
  if (bad) throw new Error('はじかれた: ' + J(action) + ' / ' + bad.reason + '（phase=' + st.phase + '）');
  return out;
}

// 先輩選択の画面まで進める
function toSeniors(seed, o) {
  const opt = o || {};
  let st = Dopa.engine.create({ seed, mode: opt.mode || 'normal', saved: opt.saved || SAVED.saved });
  st = step(st, { type: 'chooseMode', mode: opt.mode || 'normal' }).state;
  st = step(st, { type: 'createBoxer', name: opt.name || '戻る' + seed, style: opt.style || 'boxer' }).state;
  st = step(st, { type: 'next' }).state;
  st = step(st, { type: 'chooseWeightClass', weightClass: Dopa.weight.selectable(st.boxer.fitClasses)[0] }).state;
  return st;
}

const candidatesOf = (st) => J(st.gymCandidates.map((c) => [c.key, c.name]));

// ---------------------------------------------------------------------------
// 完了条件1：足すだけ。戻るを含まない操作の並びで、イベント・毎回の state.rng・
// state（gymDraw を除く）・view（足した項目を除く）が足す前と同じ
// ---------------------------------------------------------------------------

// 足す前（HEAD 133cb47、T-220 の前）のエンジンの写しに tests/helpers/fingerprint.js をかけて取った指紋。
// シードごとに「イベントと乱数の位置 / state / view / 操作の数」。奇数のシードは先輩を選ぶ。
// config の数値を変える（バランスの調整）とイベントが変わるので、この指紋も変わる。
// そのときは、変える前に作り直した指紋と変えたあとの指紋を、両方とも報告に書く。
// T-227（D-073）でシード11 だけを取り直した：13a9ab42/3f0b1259/bc91ca63/61 → 13a9ab42/8f220db5/527cd35b/61。
// このプレイは42手目の防衛戦（勝ち）のあとの重い怪我を、王座を持ったまま受ける。足す前は内部の順位が 1→2 に動き、
// いまは動かない。HEAD（77500aa）の写しと1手ずつ比べ、違いは state.career.rankPos・view.career.ranking、
// 怪我の局面の rankAfter（待ち行列と view.current）、state.career.rankHistory（と結果の state・view の rankHistory）
// だけで、イベント・乱数の位置・操作の数は同じだった。動いた順位がそのあとの rankHistory につながるので、
// 足す前の形には戻せない。防衛戦の順位の動き（T-227 で同時に直した）は、測る前に tests/helpers/fingerprint.js の
// toBeforeT227Events で足す前の値に作り直すので、シード23（37手目の防衛戦の負け）の指紋は変わらない
// T-501（バランス調整。PO の決定 D-135 (1)、D-136 (1)）で、変わったシードだけ指紋を取り直した（行の末尾のコメントに前の値と原因）。
// 4つ（(a) 王座を持っていれば防衛戦、(b) 防衛戦の引き分けは王座を守る、(c) config.career.titleChoiceEvery 2→4、
// (d) 国内王座戦の相手 73→74・接待の opponentOffset −4→−3）は試合の種類・勝ち負け・titleChoice の出る期を変え、
// そのあとの乱数の引き方・イベント・操作の数が一通りに決まらないので、足す前の形に戻す道具は作れない（T-227 のシード11 と同じ扱い）。
// 1つずつ入れて段ごとに測った（T-501 の報告）。(b) で変わったシードはなかった。
// (c) はシード2・5・8・11・23（titleChoice の出る期。シード23 は state の titleChoiceMark だけ）。(d) は試合の相手に加えて、
// 先輩に選べる保存の記録（SAVED。シード9004 の接待のプレイの4人目）が変わるので、先輩を選ぶ奇数のシードは state が変わる
// （シード13・19・21 は先輩の記録だけ）。変わらないシード（4・12・18・20・22・24）は前の値のまま
// T-603（M6「育成の作り直し」。D-144・docs/backlog.md M6 の「指紋の取り直しの共通の決まり」）で、全部のシードの指紋を取り直した
// （行の末尾のコメントに前の値と、変わった段）。4つの段に分けて入れ、段ごとに「変わらないはずの範囲」を先に決めてから測った：
// (1) config.injury.labels と怪我の note を消す：note の鍵を除けば1手ずつ同じ（48本とも）。怪我のあるシードだけ指紋が変わる。
// (2) モードを2つに：view の modeLabel（超接待→接待）とモード選択の choices（easy と abilityCap がなくなる）で、最初の view から
//     全部のシードの view の指紋が変わる。この2つを除けば、偶数のシードは seed % 3 == 1（もと easy）だけが変わり、奇数のシードは
//     先輩に選べる保存の記録（SAVED。もと easy のシード 9001・9004 が接待で回り、9001 が保存されて 9006 が抜けた）で state が変わる。
// (3) 先輩の上限を消す：指紋のシードの先輩の合計は最大 12.9%（シード21）で、変わるシードはない。
// (4) 素質の天井：作成の結果・本の乱数の位置・ジムの候補は同じ（600/600）で、state と view は選手作成の手から、イベントは最初の
//     スピンから全部変わる。シードの数（24）・比べる部分・上の toBefore* は変えていない。toBeforeT603* は作っていない
// T-604a（M6「試合をラウンドで回す」）で、全部のシードの指紋を取り直した（行の末尾のコメントに前の値）。変わらないはずの範囲は
// 「アマの大会までの範囲（高校の期）」：偶数のシードは HEAD の写しと1手ずつ比べ、最初に食い違うのは最初のプロの試合の手だった。
// 奇数のシードは、先輩に選べる保存の記録（SAVED。通しプレイで作るのでプロの試合を含む）が6人とも変わるので最初の手から state が
// 変わる。保存の記録を HEAD のエンジンで作って渡すと、奇数のシードも最初に食い違うのは最初のプロの試合の手だった（シード13 は
// プロにならず、イベントと乱数は同じ）。シードの数（24）・比べる部分・上の toBefore* は変えていない。toBeforeT604a* は作っていない
// T-604b（M6「相手を前に決める・埋もれ・再起戦・相手の値・名前」）で、全部のシードの指紋を取り直した（行の末尾のコメントに前の値と
// 変わった段）。段は additions.test.js の T-202 の指紋と同じ (1)〜(4)。奇数のシードは、先輩に選べる保存の記録（SAVED。通しプレイで作る）が
// どの段でも変わるので、最初の手から state が変わる。保存の記録を HEAD のエンジンで作って渡して1手ずつ比べた：(1) は替えた姓を引いた
// シードだけ、(2) は view が階級選択の手から変わる（view.choices の worldWall の値。壁を縮めたため）ほかは、最初に食い違うのは接待の最初の
// ランキング戦か通常の最初の環太平洋王座戦の手、(3) は王座戦（挑戦）に負けたシード（2・4・5・6・23）だけ、(4) は最初に食い違うのが
// プロの期に入る手（state に nextBout が入り、試合なしと分かっていない期なら本の乱数から種を1つ引く）で、それより前は同じ
// （view は高校の期から nextFight に opponent: null が足される。これを除けば同じ）。シードの数（24）・比べる部分・上の toBefore* は変えていない
// T-605（M6「必殺技」）で、全部のシードの指紋を取り直した（行の末尾のコメントに前の値）。段は additions.test.js の T-202 の指紋と同じ
// (1)（名前の素材。全部の手で同じ）・(2)（必殺技）。state は選手作成の手から boxer.skills（[]）の鍵が、view は skills の鍵が足されるので
// 全部のシードで変わる。偶数のシードと、保存の記録を HEAD のエンジンで作って渡した奇数のシードで1手ずつ比べた：技を1つも覚えない
// シード（13・16・19・20）はイベントと乱数の位置が全部の手で同じで、state は boxer.skills（setupHistory の控えの中も）、view は skills と
// 特殊能力の説明（鉄の顎・一発屋・大振りの note を言い直した）のほかは同じ。覚えたシードは、最初に食い違うのが最初に skillGained が出た手。
// 奇数のシードは、先輩に選べる保存の記録（SAVED。通しプレイで作る）が技で変わるので、シード21 は先輩選択の手から食い違う。
// シードの数（24）・比べる部分・上の toBefore* は変えていない
// D-148（超タフネスの効き方：立ったあと、その試合の出来 +rating。説明の文も直した）では、見込み「超タフネスが出たシードだけ
// イベントが変わり、持っていて出なかったシードは view（説明の文）だけ変わる」を書いてから、HEAD の写しと1手ずつ比べた。
// T-202 の24・T-220 の24 のどれでも超タフネスは出ず、持っていたのは T-202 の12・20 と T-220 の3 だけで、どれも覚えた手から
// view だけが違った。T-202 の指紋（イベントと乱数）は変わらず、T-220 はシード3 の view だけを取り直した
// T-607（M6「バランス調整」。config の値だけ）で、変わったシードの指紋を取り直した（行の末尾のコメントに前の値と変わった段）。
// 段は additions.test.js の T-202 の指紋と同じ (1)〜(4)。(1) は view の danger だけを変え、この指紋の view は toBeforeT512View で
// danger を除くので、どのシードも変わらない。奇数のシードは、先輩に選べる保存の記録（SAVED。通しプレイで作る）が (2)〜(4) で変わる。
// 保存の記録を前の段のエンジンで作って渡しても、48本とも範囲どおりだった（(2) 一度も科学ジムに入らないシードはイベント・乱数・state が
// 同じで、view はジムを選ぶ・移籍の話の画面だけ違う、(3) ランカーか王者になる手より前は同じ、(4) ファイターでないシードは同じ）。
// 変わらないシード（18）は前の値のまま。シードの数（24）・比べる部分・上の toBefore* は変えていない
// 回10b（D-149。ランキング戦の釣り合う相手・下馬評に技・モードごとの連敗の数の口）で、変わったシードの指紋を取り直した（行の末尾の
// コメントに前の値と変わった段）。段は additions.test.js の T-202 の指紋と同じ (1)〜(3)。(1)・(2) ではどのシードも変わらず、
// (3) の候補の値で変わった。保存の記録を前の段のエンジンで作って渡しても、48本とも範囲どおりだった。変わらないシード（18）は前の値のまま。
// シードの数（24）・比べる部分・上の toBefore* は変えていない
// 回10c（M6 の T-607 の2回目。D-150 の規則の足しと、D-149 (6) の値の合わせ）で、変わったシードの指紋を取り直した（行の末尾の
// コメントに前の値と変わった段）。段は additions.test.js の T-202 の指紋と同じ (1)〜(6)。(1) は view だけを変え、この指紋の view は
// toBeforeT606View が choices の odds と挑戦の声の odds を除くが、choices の chance（E1 の勝率の目安。odds.chance と同じ値）は残すので、
// 技を持って王者の選択に着いたシードの view が変わる。奇数のシードは、先輩に選べる保存の記録（SAVED）が (2)〜(5) で変わる。
// 保存の記録を前の段のエンジンで作って渡しても、48本とも範囲どおりだった。変わらないシード（16・18）は前の値のまま。
// シードの数（24）・比べる部分・上の toBefore* は変えていない
// 回11b（D-152 (1)。行の hp を体力が残っていれば1以上に、あふれの量0を null に。出す値だけ）で、変わったシードの指紋を取り直した
// （行の末尾のコメントに前の値）。段は additions.test.js の T-202 の指紋と同じ1つ。state・乱数の位置・view・操作の数は全部の手で同じで、
// 保存の記録（SAVED）も同じ。変わったのはシード17 のイベントの部分だけ（fightRound の hp 0→1 が1つ）。
// シードの数（24）・比べる部分・上の toBefore* は変えていない
// 回17b（D-153・D-156・D-157。乱数・操作・イベントを変えない、出す値と言葉だけ）で、変わったシードの指紋を取り直した（行の末尾の
// コメントに前の値と変わった段）。段は (1) E35 の beforeFight.career に badge → (2) 特殊能力 noCeiling の名前「伸びしろ無限」→
// 「高みへの伸び」→ (3) 伸びしろの細かい段（view.abilities[].ceilingRank が80以上で SS・S+・S）→ (4) 画面の言葉を config に置く。
// 段ごとに、手ごとの生のイベント・state・view を前の段と比べた：(1) は生のイベントの beforeFight.career.badge だけが違い（この指紋は
// toBeforeT421Events で beforeFight を除く）、どのシードも変わらない。(2) はシード14 だけ（その選手が持つ。view の perks の名前と説明、
// 最後の手の state.result.perks の名前）。(3) は view の abilities[].ceilingRank だけで、天井88以上の能力を持たないシード7 のほかが変わる。
// (4) はどのシードも変わらない。乱数の位置・操作の数・保存の記録（SAVED）は全部の段で同じ。
// シードの数（24）・比べる部分・上の toBefore* は変えていない
// 回20b（D-159 (1)・(2)。3度目のダウンでは不死鳥も超タフネスも出さず、抽選もしない。2つの技の説明文も直した）で、変わったシードの指紋を
// 取り直した（行の末尾のコメントに前の値）。段は additions.test.js の T-202 の指紋と同じ (1) 説明文・(2) 規則。段ごとに HEAD の写しと1手ずつ比べた：
// (1) はイベント・乱数の位置・state が48本とも全部の手で同じで、view は2つの技のどちらかを持つ選手の、覚えた手からの説明文だけが違う
// （説明文を前の言葉に戻せば全部の手で同じ。シード3・6・9・10・15）。(2) は、前の段のエンジンで3度目のダウンに不死鳥・超タフネスが出た試合を
// 含むシード6 だけが違い（35手目。その fightRound の行の自分のメンタルと happenings だけ。state・view・乱数の位置は同じ）、ほかは全部の手で同じ。
// 先輩に選べる保存の記録（SAVED）は2つの段とも同じ。シードの数（24）・比べる部分・上の toBefore* は変えていない
// T-522（D-182 (1)(3)・D-184。元王者の勇退と、勧告の理由の言葉）で、変わったシードの指紋を取り直した（行の末尾のコメントに前の値と変わった段）。
// 段は additions.test.js の T-202 の指紋と同じ (1)〜(3)。段ごとに前の段の写しと1手ずつ生のまま比べた（48本とも範囲どおり）：
// (1) 勧告の理由の言葉：イベント・乱数の位置・state・view が全部の手で同じ。保存の記録（SAVED）も同じ。どのシードも変わらない。
// (2) 勇退の称号の説明：もとから勇退で終わるシード（1・4・6・20・23。どれも titlechoice の勇退）の最後の手の state.result.titles と
//     view.result.titles の note だけが違う。イベント・乱数の位置・SAVED は同じ。
// (3) 勇退として扱う場面：乱数の位置と操作の数は全部の手で同じ。先輩を使わない偶数のシードは、最後の手より前はイベント・state・view も同じで、
//     変わるのは最後の手が元王者の引退のシード（8・10 は勧告を受けた、22 は自分でやめた）の retired の ending・label と結果だけ。
//     SAVED は6人のうち3人目〜5人目（シード9002・9003・9004 の元王者。勧告を受けた引退）の ending が advised→honorable（評価の点数 +3、
//     称号に勇退。評価ランクは S のままで成長ボーナスは同じ）。このため先輩を使う奇数のシードは先輩選択の state・view から違うが、イベントと乱数の位置は最後の手の前まで同じ
//     （1・3・9・13・15・19・21・23 は state・view だけ、5・7・11・17 は最後の手の勧告を受けた引退も勇退に）。SAVED を前の段のエンジンで作って渡すと、
//     奇数のシードも最後の手の前まで state・view が同じ。シードの数（24）・比べる部分・上の toBefore* は変えていない
// T-708（M7。docs/api.md 7節 E52。海外の相手の名前と国）で、変わったシードの指紋を取り直した（行の末尾のコメントに前の値）。足した country は
// 測る前に toBeforeT708* で除く。直す前の写しと1手ずつ比べ、操作・乱数の位置・操作の数が全部の手で同じで、違うのは海外の選手になった相手の
// 名前の字（opponent の name、履歴と結果の fights の opponent、決着のあとの一言の中の名前）だけだった。日本人の相手の名前は前と同じ。
// 変わらないシード（6・13・16・18・23）は、海外の選手に一度も当たらない。シードの数（24）・比べる部分・上の toBefore* は変えていない
// T-721（M7。docs/api.md 7節 E53〜E55。D-195 (1)・D-197。ジムの作り直し）で、24本とも指紋を取り直した（行の末尾のコメントに前の値と変わった段）。
// 段は additions.test.js の T-202 の指紋と同じ (a)〜(e)。足した項目（venue・feature）は測る前に toBeforeT721* で除き、足すだけの段では24本とも前のまま。
// 段ごとに前の段の写しと1手ずつ比べた（先輩の記録〔SAVED〕を前の段のものにそろえて）：
//   - どのシードもジム選択の画面に町の行が必ず出るので、view は全部のシードで変わる（(a) の埋もれの見込みと、(b) の言葉・★・見込み）。
//   - それを除くと、変わる範囲は T-202 の指紋と同じ：(a) は町に入るシード、(b) は科学ジムだけのシードを除く、(c) は出稽古を通るシード、
//     (d) は町でランカーになったシード、(e) は接待で世界王座戦に関わるシード（出た試合から。王者の選択の目安だけが変わるシードは view だけ）。
//   - 奇数のシードは、SAVED（通しプレイで作る先輩の記録）も段ごとに変わるので、その選手の通ったジムにかかわらず、先輩選択の手から変わる。
//     SAVED を前の段のものにそろえると、科学ジムだけを通るシード7・15 は (a)〜(d) でジム選択と移籍の画面のほかは全部の手で同じ。
// シードの数（24）・比べる部分・上の toBefore* は変えていない
// T-727・T-724・T-729（M7。docs/api.md 7節 E57〜E59）では取り直さず、足した項目と言葉を測る前に toBeforeT727View・toBeforeT724View・toBeforeT729View で戻す。
// T-730（M7。D-200。誘いは、いまより練習が伸びるジムからだけ来る）で、14本（奇数の12本と 8・12）の指紋を取り直した（行の末尾のコメントに前の値と原因）。
// 直す前の写しと1手ずつ比べた：
//   - 1・8・12・17・21：最初に食い違うのは移籍の話を積んだ手（イベント・乱数の位置・話のほかの state は同じで、誘ってきたジムだけが違うか、話がない）。
//   - 奇数のシード：SAVED の6人目（シード9005）が、科学ジムで受けた話の行き先（town ⇒ spirit）で変わったので、先輩選択の手から state・view が違う。
//     SAVED を直す前のものにそろえると、1・17・21 のほかの奇数のシードは指紋まで同じ。
// ほかの10本は前のまま。シードの数（24）・比べる部分・上の toBefore* は変えていない
const FINGERPRINT_BEFORE_T220 = {
  1: 'f28da10a/48ac8174/7e9d093e/53', // T-730 で取り直した（前は f28da10a/301a832/fb444508/53。13手目の話が nomad→rich ⇒ nomad→spirit。断るので state・view だけ。先輩の記録も）
  2: 'db1b6e24/52c8d319/75f4dd36/56', // T-721 で取り直した（前は 72358dfe/ffa6b20f/25aa2ab7/67。変わった段 a・b（view だけ）・c・d・e）
  3: '8f795ae/1b0b5948/645a6ae4/51', // T-730 で取り直した（前は 8f795ae/9f8712c/b8b88504/51。先輩の記録だけ。state・view だけ）
  4: 'dece20c5/4eac3c20/ac589b4c/49', // T-721 で取り直した（前は e30f0429/e1093e08/a5f0ba2/53。変わった段 a・b（view だけ）・d）
  5: 'db67ab55/29a6ccfe/5893372a/44', // T-730 で取り直した（前は db67ab55/4a6250ec/ddf0a42a/44。先輩の記録だけ。state・view だけ）
  6: '31b5b563/a5d3db92/c246fe61/45', // T-721 で取り直した（前は f934bfeb/c868701b/5ffa4e13/48。変わった段 a（view だけ）・b）
  7: '773bcf78/d7d5e639/338be4fe/48', // T-730 で取り直した（前は 773bcf78/976a99c7/6aa4e8be/48。先輩の記録だけ。state・view だけ）
  8: '4af300d5/8a00f3d6/8827617a/53', // T-730 で取り直した（前は ca40682d/e3dcd9a3/439f4780/52。13手目の話が science→rich ⇒ science→spirit で、受けた）
  9: '30e395e8/49b5f14a/d0aaf0e1/41', // T-730 で取り直した（前は 30e395e8/a6d2513e/743349e1/41。先輩の記録だけ。state・view だけ）
  10: 'b5735160/234672c3/d261b260/53', // T-721 で取り直した（前は 2145a71c/a19fa341/b27b1826/65。変わった段 a（view だけ）・b・c・e）
  11: '55f0489c/a5a717e8/6b4072ec/57', // T-730 で取り直した（前は 55f0489c/3d115fe4/94b3a404/57。先輩の記録だけ。state・view だけ）
  12: 'fd01a782/72930701/78b1b63d/27', // T-730 で取り直した（前は b65b17db/e31a8909/6fbd10b2/39。13手目の話が spirit→rich ⇒ spirit→science で、受けた）
  13: '60ef3468/a40ff717/e4931c96/13', // T-730 で取り直した（前は 60ef3468/e5c7ef3/9252f776/13。先輩の記録だけ。state・view だけ）
  14: '5fdacd09/4844ba6b/86d81644/55', // T-721 で取り直した（前は c551ae89/a5610bf1/34cb93d2/48。変わった段 a（view だけ）・b（state・view だけ）・c・e（view だけ））
  15: 'cd924735/3949584/f59f4d0a/44', // T-730 で取り直した（前は cd924735/26e2d6f2/14960362/44。先輩の記録だけ。state・view だけ）
  16: '5a0deef3/29ab3c68/d821c77/26', // T-721 で取り直した（前は 5a0deef3/29ab3c68/352910c0/26。変わった段 a（view だけ）・b（view だけ））
  17: '1af3f316/1aa9970e/db5e7005/52', // T-730 で取り直した（前は 8ac3b033/cce4dbf/49d70786/54。24手目の話が rich→nomad ⇒ rich→science で、受けた。先輩の記録も）
  18: 'ea323cdc/ad01ae37/7e93499a/43', // T-721 で取り直した（前は 73456acd/1667776b/5a7a8d30/37。変わった段 a（view だけ）・b・c）
  19: '7872880e/15053f58/6fc459e1/63', // T-730 で取り直した（前は 7872880e/8ea79414/f0c647d9/63。先輩の記録だけ。state・view だけ）
  20: '226c1e95/ab728513/f807bbc6/42', // T-721 で取り直した（前は ab5e188/e06cd284/72ac4908/42。変わった段 a（view だけ）・b・c）
  21: '8d0b23e8/8c794c91/ebcb4e99/47', // T-730 で取り直した（前は db6e5fbd/ba3d2833/54906370/46。27手目の話 spirit→town がなくなった。先輩の記録も）
  22: '8d4dfa17/8c7ef933/ef08b22/45', // T-721 で取り直した（前は a73cb479/9140ddb5/224ac9b5/43。変わった段 a（view だけ）・b・c）
  23: '29af3d9b/6334de15/495d337c/59', // T-730 で取り直した（前は 29af3d9b/7984e39d/b36ed354/59。先輩の記録だけ。state・view だけ）
  24: '56deeaae/ea5f198e/c26d72b6/39', // T-721 で取り直した（前は 56deeaae/ea5f198e/3e87e90d/39。変わった段 a（view だけ）・b（view だけ））
};

test('T-220：戻らずに進めば、イベント・乱数の進み方・state・view が足す前と同じ（指紋）', () => {
  assert.strictEqual(SAVED.saved.length, 6, '指紋を取ったときと同じ6人の先輩が作れない');
  for (const seedText of Object.keys(FINGERPRINT_BEFORE_T220)) {
    const seed = Number(seedText);
    const got = fp.fingerprint(Dopa, seed, seed % 2 ? SAVED.saved : []);
    assert.strictEqual(got, FINGERPRINT_BEFORE_T220[seed], 'seed=' + seed);
  }
});

test('T-220：view を毎回呼んでも、state もそのあとの apply の結果も変わらない', () => {
  for (let seed = 1; seed <= 8; seed += 1) {
    const plainLog = [];
    const lookedLog = [];
    fp.playNoBack(Dopa, seed, SAVED.saved, (b, a, out) => plainLog.push(J(out.events) + J(out.state)));
    fp.playNoBack(Dopa, seed, SAVED.saved, (before, a, out) => {
      const text = J(out.state);
      Dopa.engine.view(out.state);
      assert.strictEqual(J(out.state), text, 'view が state を変えた');
      lookedLog.push(J(out.events) + J(out.state));
    });
    assert.deepStrictEqual(lookedLog, plainLog, 'seed=' + seed);
  }
});

test('T-220：1期目が始まった state には、ジムの候補の控え（gymDraw）が残らない', () => {
  fp.playNoBack(Dopa, 3, SAVED.saved, (before, action, out) => {
    if (out.state.career) assert.ok(!('gymDraw' in out.state), 'phase=' + out.state.phase + ' に gymDraw が残った');
  });
});

// ---------------------------------------------------------------------------
// E6：〇〇の才の説明と、特殊能力の種類の表示名
// ---------------------------------------------------------------------------
test('E6：7つの〇〇の才の全部に note があり、能力名・大の役名・倍率が config の値と一致する', () => {
  assert.strictEqual(config.perks.talents.length, 7);
  const tier = config.reel.tiers.find((t) => t.key === config.reel.bigTierFrom);
  for (const t of config.perks.talents) {
    const ability = config.abilities.find((a) => a.key === t.ability);
    assert.strictEqual(t.note, ability.label + 'の' + tier.label + '以上の確率が' + config.perks.talentBigMultiplier + '倍', t.key);
  }
  // T-207 の screen-created.js が組み立てていた文と同じ（例）
  assert.strictEqual(config.perks.talents.find((t) => t.ability === 'power').note, 'パンチ力の大以上の確率が1.3倍');
});

test('E6：talentBigMultiplier を変えると、〇〇の才の説明の数も変わる（数を2か所に書いていない）', () => {
  // config.js の倍率だけを書き換えたエンジンを別に読み込む
  const sandbox = { console };
  sandbox.globalThis = sandbox;
  const context = vm.createContext(sandbox);
  for (const file of engineFiles()) {
    let code = fs.readFileSync(file, 'utf8');
    if (path.basename(file) === 'config.js') {
      const before = code;
      code = code.replace(/talentBigMultiplier: 1\.3,/, 'talentBigMultiplier: 1.45,');
      assert.notStrictEqual(code, before, 'config.js に talentBigMultiplier: 1.3 が見つからない');
    }
    vm.runInContext(code, context, { filename: path.relative(ROOT, file) });
  }
  const changed = sandbox.Dopa.config;
  assert.strictEqual(changed.perks.talentBigMultiplier, 1.45);
  for (const t of changed.perks.talents) assert.ok(t.note.endsWith('以上の確率が1.45倍'), t.note);
});

test('E6：〇〇の才を持つ選手の view.perks[].note が空でなく、レアとマイナスの note は定義のまま', () => {
  const seen = { talent: 0, rare: 0, minus: 0 };
  for (let seed = 1; seed <= 400; seed += 1) {
    let st = Dopa.engine.create({ seed });
    st = step(st, { type: 'chooseMode', mode: 'normal' }).state;
    st = step(st, { type: 'createBoxer', name: '才' + seed, style: 'fighter' }).state;
    for (const p of Dopa.engine.view(st).perks) {
      const def = Dopa.perk.get(p.key);
      seen[p.kind] += 1;
      assert.ok(p.note, p.key + ' の note が空');
      assert.strictEqual(p.note, def.note, p.key);
    }
  }
  assert.ok(seen.talent > 0 && seen.rare > 0 && seen.minus > 0, '3種類の特殊能力を持つ選手が出なかった: ' + J(seen));
});

test('E6：config.perks.kindLabels が talent・rare・minus の3つ', () => {
  assert.deepStrictEqual(plain(config.perks.kindLabels), { talent: '特殊能力', rare: 'レア', minus: 'マイナス' });
  // キーは view.perks[].kind（Dopa.perk.kindOf）の値
  for (const def of Dopa.perk.all()) assert.ok(config.perks.kindLabels[Dopa.perk.kindOf(def.key)], def.key);
});

// ---------------------------------------------------------------------------
// E7：階級を変えられる残りの回数
// ---------------------------------------------------------------------------
test('E7：classChangesLeft は maxChanges − 通算の変更回数で、変えるたびに1減り、0 で止まる', () => {
  const max = config.classShift.maxChanges;
  let reachedZero = 0;
  let decreases = 0;
  for (let seed = 1; seed <= 300; seed += 1) {
    fp.playNoBack(Dopa, seed, [], (before, action, out) => {
      const view = Dopa.engine.view(out.state);
      if (!view.career) return;
      const left = view.career.classChangesLeft;
      assert.strictEqual(left, Math.max(0, max - out.state.career.classChanges));
      assert.ok(left >= 0);
      const changed = out.events.find((e) => e.type === 'classChanged');
      if (changed) {
        decreases += 1;
        const beforeLeft = Dopa.engine.view(before).career.classChangesLeft;
        assert.strictEqual(left, beforeLeft - 1, '階級を変えたのに1減らない');
        assert.strictEqual(left, max - changed.changes);
      }
      if (left === 0) {
        reachedZero += 1;
        // 0 のとき、「階級を変える」の選択肢と classChange の局面が出ない
        assert.ok(!Dopa.engine.actions(out.state).some((a) => a.choice === 'changeClass'));
        assert.ok(!view.choices.some((c) => c.key === 'changeClass'));
        assert.ok(!out.state.queue.some((q) => q.phase === 'classChange'));
      } else if (out.state.phase === 'titleChoice') {
        assert.ok(view.choices.some((c) => c.key === 'changeClass'), '残りがあるのに「階級を変える」が出ない');
      }
    });
  }
  assert.ok(decreases > 0, '階級を変えた通しプレイがなかった');
  assert.ok(reachedZero > 0, '残りが 0 になった通しプレイがなかった');
  // 通算の変更回数が上限を超えた state を渡しても、負にならない
  const st = fp.playNoBack(Dopa, 5, []);
  const over = plain(st);
  over.career.classChanges = max + 2;
  assert.strictEqual(Dopa.engine.view(over).career.classChangesLeft, 0);
});

// ---------------------------------------------------------------------------
// E8：先輩選択の戦績と最高位
// ---------------------------------------------------------------------------
test('E8：先輩選択の view.choices の全員で、record が保存の記録と同じで、bestTitleLabel が結果カードと同じ', () => {
  // 最高位の4通り（none・ranked・domestic・pacific）がそろうように、指紋の SAVED（6人）より多い20人で見る
  // （M6 の T-603 で育ち方が変わり、6人では ranked が入らなくなった。指紋の SAVED は変えない）
  const WIDE = fp.makeSaved(Dopa, 20, 9000);
  const st = toSeniors(31, { saved: WIDE.saved });
  const choices = Dopa.engine.view(st).choices;
  assert.strictEqual(choices.length, WIDE.saved.length);
  const kinds = new Set();
  WIDE.saved.forEach((row, i) => {
    const c = choices.find((x) => x.id === row.id);
    assert.ok(c, row.id + ' が choices にない');
    assert.deepStrictEqual(plain(c.record), plain(row.record));
    for (const key of ['w', 'l', 'd', 'ko']) assert.strictEqual(typeof c.record[key], 'number');
    // 同じ選手の結果カードの bestTitleLabel と同じ
    const resultLabel = Dopa.engine.view(WIDE.ends[i]).result.bestTitleLabel;
    assert.strictEqual(c.bestTitleLabel, resultLabel, row.bestTitle);
    kinds.add(row.bestTitle);
  });
  assert.ok(kinds.has('none') && kinds.has('ranked') && kinds.has('domestic') && kinds.has('pacific'), J([...kinds]));
});

// 先輩の候補の能力（docs/api.md 7節 E57。M7 の T-724）
test('E57：先輩選択の view.choices のいちばん後ろに、保存の記録の7能力（値とランク）が入る。古い記録でも落ちない', () => {
  const WIDE = fp.makeSaved(Dopa, 20, 9000);
  // 古い記録：必殺技の鍵がなく、前のモードの名前（前の接待 easy）。範囲の外の値は 0〜100 に収める
  const old = Object.assign(structuredClone(WIDE.saved[0]), { id: 'old', mode: 'easy' });
  delete old.skills;
  old.abilities = Object.assign({}, old.abilities, { power: 104.9, speed: -3, stamina: 99.99 });
  const saved = WIDE.saved.concat(old);
  let st = Dopa.engine.create({ seed: 5, saved });
  st = step(st, { type: 'chooseMode', mode: 'normal' }).state;
  st = step(st, { type: 'createBoxer', name: '候補', style: 'boxer' }).state;
  st = step(st, { type: 'next' }).state;
  st = step(st, { type: 'chooseWeightClass', weightClass: st.boxer.fitClasses[0] }).state;
  const text = J(st);
  const choices = Dopa.engine.view(st).choices;
  assert.strictEqual(J(st), text, 'view が state を変えた');
  assert.strictEqual(choices.length, 21);
  choices.forEach((c, i) => {
    const row = saved[i];
    assert.strictEqual(c.id, row.id);
    assert.strictEqual(Object.keys(c).pop(), 'abilities');
    const want = config.abilityKeys.map((key) => {
      const value = Math.min(100, Math.max(0, Math.floor(row.abilities[key])));
      return { key, label: config.abilities.find((a) => a.key === key).label, value, rank: Dopa.util.rankOf(value) };
    });
    assert.strictEqual(J(c.abilities), J(want), row.id);
    // 同じ選手の結果カードの能力とも同じ
    if (i < 20) assert.strictEqual(J(c.abilities), J(Dopa.engine.view(WIDE.ends[i]).result.abilities), row.id);
  });
  // 選んだ先輩（state.seniors・view.seniors）には入れない（state を変えない）
  const chosen = step(st, { type: 'chooseSeniors', ids: ['old'] }).state;
  assert.ok(!('abilities' in chosen.seniors[0]));
});

test('E8：bestTitleLabel は、王座なら config.career.titles の label、届かなければ belowTitleLabels', () => {
  assert.deepStrictEqual(plain(config.career.belowTitleLabels), { ranked: '国内ランカー', none: 'ランカーに届かず' });
  const base = SAVED.saved[0];
  const keys = ['none', 'ranked', 'domestic', 'pacific', 'world'];
  const saved = keys.map((k, i) => Object.assign(plain(base), { id: 'e8-' + k, bestTitle: k, defenses: i }));
  const st = toSeniors(32, { saved });
  const choices = Dopa.engine.view(st).choices;
  for (const k of keys) {
    const c = choices.find((x) => x.id === 'e8-' + k);
    const title = config.career.titles.find((t) => t.key === k);
    const expected = title ? title.label : config.career.belowTitleLabels[k];
    assert.strictEqual(c.bestTitleLabel, expected, k);
    assert.strictEqual(Dopa.record.bestTitleLabel(k), expected, k);
  }
  // 結果カード（record.js）も同じ言い方。世界王座の選手の結果カードを作って確かめる
  const world = plain(SAVED.ends[0]);
  world.career.bestTitle = 'world';
  assert.strictEqual(Dopa.record.toResult(world, null).bestTitleLabel, '世界王座');
  world.career.bestTitle = 'ranked';
  assert.strictEqual(Dopa.record.toResult(world, null).bestTitleLabel, '国内ランカー');
  world.career.bestTitle = 'none';
  assert.strictEqual(Dopa.record.toResult(world, null).bestTitleLabel, 'ランカーに届かず');
});

test('E8：state.seniors は変わらない（record と bestTitleLabel は view だけ）', () => {
  const st = toSeniors(33);
  const ids = SAVED.saved.slice(0, 3).map((s) => s.id);
  const after = step(st, { type: 'chooseSeniors', ids }).state;
  assert.strictEqual(after.seniors.length, 3);
  for (const s of after.seniors) {
    assert.ok(!('record' in s) && !('bestTitleLabel' in s), J(s));
    const row = SAVED.saved.find((x) => x.id === s.id);
    assert.deepStrictEqual(plain(s), plain(Dopa.senior.describe(after.boxer.style, after.boxer.weightClass, row)));
  }
});

// ---------------------------------------------------------------------------
// E9：立場の名前・ひとこと・試合の相手の言い方
// ---------------------------------------------------------------------------
test('E9：config.gymRank の ace・second・buried に、T-207 の画面と同じ label・note・opponentLabel がある', () => {
  const expected = {
    ace: { label: 'エース', note: 'ジムのいちばん手。いい興行と相手が先に回ってくる', opponentLabel: '相手を選べる' },
    second: { label: '二番手', note: 'エースの次。ふつうに試合が組まれる', opponentLabel: 'ふつうの相手' },
    buried: { label: '埋もれ', note: 'ほかの選手に埋もれた。良い興行は先に上へ回る', opponentLabel: '不利な相手' },
  };
  for (const rank of Object.keys(expected)) {
    const row = config.gymRank[rank];
    assert.strictEqual(row.label, expected[rank].label, rank);
    assert.strictEqual(row.note, expected[rank].note, rank);
    assert.strictEqual(row.opponentLabel, expected[rank].opponentLabel, rank);
    // opponentLabel は opponentBonus の向きと合う
    const bonus = row.opponentBonus || 0;
    const byDirection = bonus < 0 ? '相手を選べる' : bonus > 0 ? '不利な相手' : 'ふつうの相手';
    assert.strictEqual(row.opponentLabel, byDirection, rank + ' の向き');
  }
});

// ---------------------------------------------------------------------------
// E10：ジムの★4項目と、練習の★がないジムの言い方
// ---------------------------------------------------------------------------
test('E10：config.gymStars の並びが全部のジムの stars のキーと同じ順で、言葉が T-207 の画面と同じ', () => {
  assert.deepStrictEqual(plain(config.gymStars), [
    { key: 'training', label: '練習' },
    { key: 'insight', label: '開花' },
    { key: 'matchmaking', label: 'マッチメイク' },
    { key: 'safety', label: '安全' },
  ]);
  const keys = plain(config.gymStars.map((s) => s.key));
  for (const g of config.gyms) assert.deepStrictEqual(Object.keys(g.stars), keys, g.key);
});

test('E10：ジム選択の trainingNote が、根性ジムで「回復力次第」、出稽古ジムで「毎期抽選」、ほかで null', () => {
  const expected = { spirit: '回復力次第', nomad: '毎期抽選' };
  const seen = {};
  for (let seed = 1; seed <= 60; seed += 1) {
    const st = step(toSeniors(seed, { saved: [] }), { type: 'chooseSeniors', ids: [] }).state;
    const choices = Dopa.engine.view(st).choices;
    assert.strictEqual(choices.length, config.gymSelect.candidates);
    for (const c of choices) {
      seen[c.key] = true;
      const def = config.gyms.find((g) => g.key === c.key);
      if (def.stars.training === null) assert.strictEqual(c.trainingNote, expected[c.key], c.key);
      else assert.strictEqual(c.trainingNote, null, c.key);
      // stars のキーは gymStars の並び
      assert.deepStrictEqual(Object.keys(c.stars), plain(config.gymStars.map((s) => s.key)));
    }
  }
  for (const g of config.gyms) assert.ok(seen[g.key], g.key + ' が候補に出なかった');
});

// ---------------------------------------------------------------------------
// E11：挑戦の声がかかる倍率（ジムと立場のぶん）
// ---------------------------------------------------------------------------
test('E11：view.gym.matchmakingRate は、エンジンが挑戦の声に使うジムと立場の倍率を小数3桁にしたもの', () => {
  let rankChanges = 0;
  for (let seed = 1; seed <= 120; seed += 1) {
    fp.playNoBack(Dopa, seed, [], (before, action, out) => {
      const view = Dopa.engine.view(out.state);
      if (!view.gym) return;
      const st = out.state;
      const expected = Dopa.util.round(Dopa.gym.matchmakingRate(st.gym.key, st.gym.rank), 3);
      assert.strictEqual(view.gym.matchmakingRate, expected);
      const def = config.gyms.find((g) => g.key === st.gym.key);
      if (!def.hasRank) assert.strictEqual(view.gym.matchmakingRate, def.matchmaking, st.gym.key);
      else assert.strictEqual(view.gym.matchmakingRate, Dopa.util.round(def.matchmaking * config.gymRank[st.gym.rank].matchmaking, 3));
      // 立場が変わった期に値も変わる（ジムは同じで、立場の倍率が違うとき）
      if (before.gym && before.gym.key === st.gym.key && before.gym.rank && st.gym.rank && before.gym.rank !== st.gym.rank) {
        rankChanges += 1;
        const was = Dopa.engine.view(before).gym.matchmakingRate;
        if (config.gymRank[before.gym.rank].matchmaking !== config.gymRank[st.gym.rank].matchmaking) {
          assert.notStrictEqual(view.gym.matchmakingRate, was);
        }
      }
    });
  }
  assert.ok(rankChanges > 0, '立場が変わった期がなかった');
});

test('E11：金満ジムの埋もれで 0.72、エースで 1.6、序列のないジムはジムの matchmaking', () => {
  const st = plain(fp.playNoBack(Dopa, 2, []));
  const at = (key, rank) => {
    st.gym.key = key;
    st.gym.rank = rank;
    st.gym.lottery = null;
    return Dopa.engine.view(st).gym.matchmakingRate;
  };
  assert.strictEqual(at('rich', 'buried'), 0.72);
  assert.strictEqual(at('rich', 'ace'), 1.6);
  assert.strictEqual(at('town', null), 1); // 町の序列は M7 の T-721 でなくした（前は エース 1・埋もれ 0.45）
  assert.strictEqual(at('rich', 'second'), 1.52);
  for (const key of ['town', 'spirit', 'science', 'nomad']) {
    assert.strictEqual(at(key, null), config.gyms.find((g) => g.key === key).matchmaking, key);
  }
  // 特殊能力（興行の目玉）の倍率は入れない
  st.perks = ['headliner'];
  assert.strictEqual(at('rich', 'buried'), 0.72);
});

// ---------------------------------------------------------------------------
// E12：階級選択の3つの違い
// ---------------------------------------------------------------------------
test('E12：config.weightClassTraits が depth・worldWall・koRate の順で、どのキーも階級選択の choices にある', () => {
  assert.deepStrictEqual(plain(config.weightClassTraits), [
    { key: 'depth', label: '国内の層' },
    { key: 'worldWall', label: '世界の壁' },
    { key: 'koRate', label: 'KO' },
  ]);
  for (let seed = 1; seed <= 20; seed += 1) {
    let st = Dopa.engine.create({ seed });
    st = step(st, { type: 'chooseMode', mode: 'normal' }).state;
    st = step(st, { type: 'createBoxer', name: '階級' + seed, style: 'boxer' }).state;
    st = step(st, { type: 'next' }).state;
    const choices = Dopa.engine.view(st).choices;
    assert.ok(choices.length > 0);
    for (const c of choices) for (const t of config.weightClassTraits) assert.ok(t.key in c, seed + ' / ' + c.key + ' に ' + t.key + ' がない');
  }
});

// ---------------------------------------------------------------------------
// E13：ジムの候補を、戻っても引き直さない（D-060）
// ---------------------------------------------------------------------------
test('E13 a：ジム選択 → 戻る → 先輩選択を決め直す、をくり返しても、候補（キー・名前・順）が最初と同じ', () => {
  for (let seed = 1; seed <= 40; seed += 1) {
    let st = step(toSeniors(seed), { type: 'chooseSeniors', ids: [] }).state;
    const first = candidatesOf(st);
    for (let i = 0; i < 6; i += 1) {
      st = step(st, { type: 'back' }).state;
      assert.strictEqual(st.phase, 'seniors');
      // 先輩を変えて決め直しても同じ
      const ids = SAVED.saved.slice(i % 3, (i % 3) + (i % 4)).map((s) => s.id);
      st = step(st, { type: 'chooseSeniors', ids }).state;
      assert.strictEqual(st.phase, 'gym');
      assert.strictEqual(candidatesOf(st), first, 'seed=' + seed + ' の ' + (i + 1) + '回目');
      assert.strictEqual(J(Dopa.engine.view(st).choices.map((c) => [c.key, c.name])), first);
    }
  }
});

test('E13 a：シード13で、戻って決め直しても候補が変わらない（e2e が見つけた例）', () => {
  let st = step(toSeniors(13), { type: 'chooseSeniors', ids: [] }).state;
  const seen = new Set([candidatesOf(st)]);
  for (let i = 0; i < 10; i += 1) {
    st = step(step(st, { type: 'back' }).state, { type: 'chooseSeniors', ids: [] }).state;
    seen.add(candidatesOf(st));
  }
  assert.strictEqual(seen.size, 1, J([...seen]));
});

test('E13 b：階級選択・抽選の結果・選手作成まで戻って、階級や抽選を変えて進み直しても、候補は同じ', () => {
  for (let seed = 1; seed <= 30; seed += 1) {
    let st = step(toSeniors(seed), { type: 'chooseSeniors', ids: [] }).state;
    const first = candidatesOf(st);
    // 階級選択まで戻り、別の階級を選んで進み直す
    st = step(step(st, { type: 'back' }).state, { type: 'back' }).state;
    assert.strictEqual(st.phase, 'weightClass');
    const classes = Dopa.weight.selectable(st.boxer.fitClasses);
    st = step(st, { type: 'chooseWeightClass', weightClass: classes[classes.length - 1] }).state;
    st = step(st, { type: 'chooseSeniors', ids: [SAVED.saved[0].id] }).state;
    assert.strictEqual(candidatesOf(st), first, 'seed=' + seed + '（階級を変えた）');
    // 選手作成（入力）まで戻り、「決定」し直す（抽選が変わる）
    const boxerBefore = J(st.boxer);
    st = step(st, { type: 'back' }).state; // seniors
    st = step(st, { type: 'back' }).state; // weightClass
    st = step(st, { type: 'back' }).state; // created
    assert.strictEqual(st.phase, 'created');
    st = step(st, { type: 'back' }).state; // create
    assert.strictEqual(st.phase, 'create');
    st = step(st, { type: 'createBoxer', name: '別人' + seed, style: 'fighter' }).state;
    st = step(st, { type: 'next' }).state;
    st = step(st, { type: 'chooseWeightClass', weightClass: Dopa.weight.selectable(st.boxer.fitClasses)[0] }).state;
    st = step(st, { type: 'chooseSeniors', ids: [] }).state;
    assert.notStrictEqual(J(st.boxer), boxerBefore);
    assert.strictEqual(candidatesOf(st), first, 'seed=' + seed + '（選手作成からやり直した）');
    // モード選択まで戻っても同じ
    for (let i = 0; i < 5; i += 1) st = step(st, { type: 'back' }).state;
    assert.strictEqual(st.phase, 'mode');
    st = step(st, { type: 'chooseMode', mode: 'easy' }).state; // 前の接待。veryEasy に読み替える（M6-1）
    st = step(st, { type: 'createBoxer', name: '三人目', style: 'boxerFighter' }).state;
    st = step(st, { type: 'next' }).state;
    st = step(st, { type: 'chooseWeightClass', weightClass: Dopa.weight.selectable(st.boxer.fitClasses)[0] }).state;
    st = step(st, { type: 'chooseSeniors', ids: [] }).state;
    assert.strictEqual(candidatesOf(st), first, 'seed=' + seed + '（モード選択から）');
  }
});

// 1期目から引退までを、操作をその場の state だけで決めて回し、全部の操作の記録を返す
function playFrom(st, seed) {
  const pick = Dopa.rng.create((seed * 40503) >>> 0);
  const log = [];
  let cur = st;
  let guard = 0;
  while (cur.phase !== 'result') {
    guard += 1;
    if (guard > 4000) throw new Error('終わらない');
    const usable = Dopa.engine.actions(cur).filter((a) => a.type !== 'back' && a.type !== 'quit');
    const action = usable[pick.int(usable.length)];
    const out = step(cur, action);
    log.push(J(action) + J(out.events) + J(out.state));
    cur = out.state;
  }
  return log;
}

test('E13 c：ジム選択 → 戻る → 同じ先輩で決め直す → 同じジム、で進めると、1期目から引退まで戻らなかったときと同じ', () => {
  for (let seed = 1; seed <= 30; seed += 1) {
    const ids = seed % 2 ? SAVED.saved.slice(0, 2).map((s) => s.id) : [];
    const atGym = step(toSeniors(seed, { mode: fp.MODES[seed % 3] }), { type: 'chooseSeniors', ids }).state;
    const gym = atGym.gymCandidates[seed % atGym.gymCandidates.length].key;
    // 戻らずに進む
    const straight = step(atGym, { type: 'chooseGym', gym });
    // 戻って、同じ先輩で決め直し、同じジムを選ぶ（2回くり返す）
    let again = atGym;
    for (let i = 0; i < 2; i += 1) again = step(step(again, { type: 'back' }).state, { type: 'chooseSeniors', ids }).state;
    const detour = step(again, { type: 'chooseGym', gym });
    assert.strictEqual(J(detour.events), J(straight.events), 'seed=' + seed + ' の序列の発表');
    assert.strictEqual(J(detour.state), J(straight.state), 'seed=' + seed + ' の1期目の直前');
    assert.deepStrictEqual(playFrom(detour.state, seed), playFrom(straight.state, seed), 'seed=' + seed);
  }
});

test('E13 d：新しいゲーム（create）では候補を新しく引き、戻らない進み方では引く時が先輩選択を決めたとき', () => {
  const st = toSeniors(21);
  assert.ok(!('gymDraw' in st), '先輩選択を決める前に候補を引いている');
  assert.strictEqual(st.gymCandidates.length, 0);
  const atGym = step(st, { type: 'chooseSeniors', ids: [] }).state;
  assert.notStrictEqual(atGym.rng, st.rng, '先輩選択を決めたときに乱数を引いていない');
  // 同じシードの新しいゲームは、同じ候補を引き直す（前のゲームの控えを持ち越さない）
  const fresh = step(toSeniors(21), { type: 'chooseSeniors', ids: [] }).state;
  assert.strictEqual(candidatesOf(fresh), candidatesOf(atGym));
  // 別のシードの新しいゲームでは、別の候補になりうる
  const variety = new Set();
  for (let seed = 1; seed <= 30; seed += 1) variety.add(candidatesOf(step(toSeniors(seed), { type: 'chooseSeniors', ids: [] }).state));
  assert.ok(variety.size > 10, '新しいゲームで候補が引かれていない: ' + variety.size);
});

test('E13 e：選手作成の抽選は変えない（抽選の結果から戻って同じ名前とスタイルで決定し直すと、抽選し直す）', () => {
  let st = Dopa.engine.create({ seed: 13 });
  st = step(st, { type: 'chooseMode', mode: 'normal' }).state;
  const action = { type: 'createBoxer', name: '同じ名前', style: 'boxer' };
  const first = step(st, action).state;
  const backed = step(first, { type: 'back' }).state;
  assert.strictEqual(backed.phase, 'create');
  const second = step(backed, action).state;
  assert.notStrictEqual(second.rng, first.rng);
  const body = (s) => J({ height: s.boxer.height, reach: s.boxer.reach, abilities: s.abilities, perks: s.perks, id: s.boxer.id });
  assert.notStrictEqual(body(second), body(first), '抽選し直していない');
});

test('E13 f：ジム選択から戻ると、先輩選択に最初に来たときと同じ状態（rng・setupHistory・gymDraw を除く）', () => {
  const st = toSeniors(17);
  const strip = (s) => J(Object.assign({}, s, { rng: 0, setupHistory: [], gymDraw: null }));
  const atSeniors = strip(st);
  const atGym = step(st, { type: 'chooseSeniors', ids: [SAVED.saved[1].id] }).state;
  const back = step(atGym, { type: 'back' }).state;
  assert.strictEqual(back.phase, 'seniors');
  assert.strictEqual(strip(back), atSeniors);
  assert.ok(Array.isArray(back.gymDraw) && back.gymDraw.length === config.gymSelect.candidates, '控えが持ち越されていない');
  // 画面が読む view には控えが出ない
  assert.ok(!J(Dopa.engine.view(back)).includes('gymDraw'));
});
