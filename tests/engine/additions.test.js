'use strict';
// T-202「画面が要る値をエンジンに足す（足すだけ。5件）」のテスト。
// docs/api.md 3節の suggestName（E5）と、7節の「M2 で足したもの」（E1〜E4）。D-052・D-053。
// どれも足すだけで、イベント・乱数の進み方・いまある値の意味を変えないことも確かめる。

const test = require('node:test');
const assert = require('node:assert');
const { loadEngine } = require('../helpers/engine.js');
const { toBeforeT222Events, toBeforeT227Events, toBeforeT421Events, toBeforeT512Events, toBeforeT606Events, toBeforeT708Events, toBeforeT721Events } = require('../helpers/fingerprint.js');

const Dopa = loadEngine();
const config = Dopa.config;
const plain = (value) => structuredClone(value);
const J = (value) => JSON.stringify(value);
// M6 の T-603 でモードを2つにした（docs/backlog.md M6 の「指紋の取り直しの共通の決まり」の a）。
// seed % 3 の選び方は残し、もと easy だった seed % 3 == 1 も接待（veryEasy）にする
const MODES = ['normal', 'veryEasy', 'veryEasy'];

// 通しプレイ。choose(st, usable, pick) が操作を選ぶ（省けば pick で無作為に選ぶ）。
// onStep(before, action, out) が各操作のあとに呼ばれる。back と quit は使わない
function play(seed, options) {
  const o = options || {};
  const mode = o.mode || MODES[seed % MODES.length];
  const pick = Dopa.rng.create((seed * 2654435761) >>> 0);
  let st = Dopa.engine.create({ seed, mode, saved: o.saved });
  let steps = 0;
  while (st.phase !== 'result') {
    steps += 1;
    if (steps > 3000) throw new Error('終わらない（seed=' + seed + '）');
    const usable = Dopa.engine.actions(st).filter((a) => a.type !== 'back' && a.type !== 'quit');
    let action;
    if (st.phase === 'mode') action = { type: 'chooseMode', mode };
    else if (st.phase === 'create') action = { type: 'createBoxer', name: o.name || '検査' + seed, style: usable[pick.int(usable.length)].style };
    else if (o.choose) action = o.choose(st, usable, pick) || usable[pick.int(usable.length)];
    else action = usable[pick.int(usable.length)];
    if (o.beforeApply) o.beforeApply(st);
    const out = Dopa.engine.apply(st, action);
    assert.ok(!out.events.some((e) => e.type === 'rejected'), 'はじかれた: ' + st.phase + ' / ' + action.type);
    if (o.onStep) o.onStep(st, action, out);
    st = out.state;
  }
  return st;
}

function fnv(text, h) {
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

// ---------------------------------------------------------------------------
// 完了条件1：足すだけ。イベントの並びと中身、乱数の進み方が変わらない
// ---------------------------------------------------------------------------

// 足す前（HEAD 1a94a20、T-202 の前）のエンジンで取った指紋。シードごとに、
// 全操作のイベントの JSON と、操作のあとの state.rng をつないだ FNV-1a と、操作の数。
// config の数値を変える（バランスの調整）とイベントが変わるので、この指紋も変わる。
// そのときは、変える前に作り直した指紋と変えたあとの指紋を、両方とも報告に書く。
// T-222 で足した tag と、言い換えた怪我の言い方は、測る前に足す前の形に戻す（tests/helpers/fingerprint.js の
// toBeforeT222Events。指紋は取り直していない）。
// T-227 で、防衛戦の fightResult の rankDelta・rankAfter が変わった（防衛戦では順位を動かさない。
// docs/backlog.md M2 の「PO の判断が要ること」の9 (2)）。このためシード4（58手目）・22（40手目）の防衛戦の負けで
// イベントが違い、そのままでは 4b9a459f→66c4c554、f7024734→9e5c2aad になる（HEAD の写しと1手ずつ比べ、違いは
// その fightResult の rankDelta・rankAfter だけで、乱数の位置とイベントの並びは同じだった）。指紋は取り直さず、
// 測る前に toBeforeT227Events（足す前の値に作り直す）をかける。王者の重い怪我（D-073）はイベントを変えない。
// T-421 で、プロの試合の fightResult のいちばん後ろに beforeFight（試合の前の帯の値。docs/api.md 7節 E35）を足した。
// 乱数は引かず、ほかのイベントは変えない。指紋は取り直さず、測る前に toBeforeT421Events（beforeFight を除く）をかける
// T-512 で、プロの試合の fightStarted のいちばん後ろに stakes・big（その試合に懸かるもの。docs/api.md 7節 E38）を足した。
// 乱数は引かず、ほかのイベントは変えない。指紋は取り直さず、測る前に toBeforeT512Events（stakes・big を除く）をかける
// T-501（バランス調整。PO の決定 D-135 (1)、D-136 (1)）で、変わったシードだけ指紋を取り直した（行の末尾のコメントに前の値と原因）。
// 4つ（(a) 王座を持っていれば防衛戦、(b) 防衛戦の引き分けは王座を守る、(c) config.career.titleChoiceEvery 2→4、
// (d) 国内王座戦の相手 73→74・接待の opponentOffset −4→−3）は試合の種類・勝ち負け・titleChoice の出る期を変え、
// そのあとの乱数の引き方・イベント・操作の数が一通りに決まらないので、足す前の形に戻す道具は作れない（T-227 のシード11 と同じ扱い）。
// 1つずつ入れて段ごとに測った（T-501 の報告）。(b) で変わったシードはなかった。
// (a) はシード4（57手目。王座を持ったまま rankingBout だった試合が防衛戦に）、(c) はシード5・11・17・20・22
// （titleChoice の出る期が変わり操作の並びが変わる）、(d) は通常・超接待で国内王座戦（と勧告の chance〔titleHopeChance〕）、
// 接待で王座戦と防衛戦の相手が変わるシード。変わらないシード（3・9・12・13・14・21・23・24）は前の値のまま
// T-603（M6「育成の作り直し」。D-144・docs/backlog.md M6 の「指紋の取り直しの共通の決まり」）で、全部のシードの指紋を取り直した
// （行の末尾のコメントに前の値と、変わった段）。4つの段に分けて入れ、段ごとに「変わらないはずの範囲」を先に決めてから測った：
// (1) config.injury.labels と怪我の note を消す：note の鍵を除けば1手ずつ同じ（48本とも）。怪我のあるシードだけ指紋が変わる。
// (2) モードを2つに（easy を veryEasy に読み替え、MODES を ['normal', 'veryEasy', 'veryEasy']）：seed % 3 == 1（もと easy）の
//     シードだけ変わる。(3) 先輩の上限を消す：指紋のシードの先輩の合計は最大 12.9% で、変わるシードはない。
// (4) 素質の天井：作成の結果・本の乱数の位置・ジムの候補は同じ（600/600）で、最初のスピンのリールから全部変わる。
// シードの数（24）・比べる部分（イベントと乱数の位置 / 操作の数）・上の toBefore* は変えていない。toBeforeT603* は作っていない
// （note は消した鍵で、天井は試合の結果まで変えるので、足す前の形に戻せない）
// T-604a（M6「試合をラウンドで回す」。docs/backlog.md M6 の「指紋の取り直しの共通の決まり」）で、プロの試合のあるシードの指紋を
// 取り直した（行の末尾のコメントに前の値）。変わらないはずの範囲は「アマの大会までの範囲（高校の期）」：HEAD の写しと1手ずつ比べ、
// 24本とも最初に食い違うのは最初のプロの試合の手で、それより前は同じだった。プロにならないシード13は前の値のまま。
// シードの数（24）・比べる部分（イベントと乱数の位置 / 操作の数）・上の toBefore* は変えていない。toBeforeT604a* は作っていない
// （試合の中身と勝ち負けが変わり、そのあとの乱数の引き方が一通りに決まらないので、足す前の形に戻せない）
// T-604b（M6「相手を前に決める・埋もれ・再起戦・相手の値・名前」）で、プロの期のあるシードの指紋を取り直した（行の末尾のコメントに
// 前の値と変わった段）。4つの段に分け、段ごとに「変わらないはずの範囲」を先に決めてから HEAD の写しと1手ずつ比べた：
// (1) 相手の姓の素材の4つ（猪狩・月影・釘宮・竜崎）を造語の姓に替える：名前を戻せばイベントと乱数の位置が全部の手で同じ。替えた姓を
//     引いたシードだけ変わる。(2) 相手の値（環太平洋 85・世界 95、階級の壁を縮める、接待の補正を試合の種類ごとに）：最初に食い違うのは
//     接待の最初のランキング戦か、通常の最初の環太平洋王座戦の手で、それより前は同じ。(3) 再起戦：変わるのは王座戦（挑戦）に負けた
//     シード（4・6・17・23）だけで、最初に食い違うのはその負けのあとの挑戦の声の抽選。(4) 相手を前の期の終わりに決める：最初に食い違うのは
//     プロの期に入る手（その手の終わりに本の乱数から種を1つ引く）で、選手作成・高校・プロテストまでは同じ。プロにならないシード13 は前の値のまま。
// シードの数（24）・比べる部分（イベントと乱数の位置 / 操作の数）・上の toBefore* は変えていない。toBeforeT604b* は作っていない
// （相手と試合の種を引く時が変わり、そのあとの乱数の引き方が一通りに決まらないので、足す前の形に戻せない）
// T-605（M6「必殺技」）で、技を覚えたシードの指紋を取り直した（行の末尾のコメントに前の値）。2つの段に分け、段ごとに
// 「変わらないはずの範囲」を先に決めてから HEAD の写しと1手ずつ比べた：(1) 遊ぶ人の名前の素材「剛田」を「豪坂」に替える（D-147）：
// 指紋のシードの名前は固定なので、48本とも全部の手で同じ。(2) 必殺技を覚える（別の流れの乱数）：技を1つも覚えないシード（13・21）は
// イベントと乱数の位置が全部の手で同じで、前の値のまま。覚えたシードは、最初に食い違うのが最初に skillGained が出た手
// （その手の乱数の位置は同じ。そのあとの試合で技が出て結果が変わる）。シードの数（24）・比べる部分（イベントと乱数の位置 / 操作の数）・
// 上の toBefore* は変えていない。toBeforeT605* は作っていない（技が試合の結果を変え、そのあとの乱数の引き方が一通りに決まらない）
// T-606（M6「対戦カード・下馬評・解説・警告」。docs/backlog.md M6 の「指紋の取り直しの共通の決まり」の c）では指紋を取り直していない。
// 足したのはプロの試合の fightStarted の card・fightResult の comment で、opponent.strength の言葉が下馬評の帯の言葉に変わった。
// 乱数は引かず、ほかのイベント・乱数の位置・操作の数は変えない。測る前に toBeforeT606Events（card・comment を除き、strength を
// T-605 のあとの言葉に戻す。差はその手を回し直して読む）をかける
// T-607（M6「バランス調整」。config の値だけ）で、変わったシードの指紋を取り直した（行の末尾のコメントに前の値と変わった段）。
// 4つの段に分け、段ごとに「変わらないはずの範囲」を先に決めてから、前の段の写しと1手ずつ比べた（48本とも範囲どおり）：
// (1) 見通しのしきい値（config.outlook の deadlineWarnTerms 4→2・hopelessWarnTerms 2→3・injuryRiskAtByMode）：イベント・乱数の位置・
//     state・操作の数は全部の手で同じ（view の danger だけが違う）。T-202 の指紋（イベントと乱数）は変わらない。
// (2) 科学ジムの練習の倍率 1.15→1.17：一度も科学ジムに入らないシードは、イベント・乱数の位置・state が全部の手で同じ
//     （view はジムを選ぶ画面と移籍の話の画面の、科学ジムの候補の倍率だけが違う）。
// (3) 国内王座戦の相手 74→77：ランカーか王者になる手より前は同じ（挑戦の見込み〔titleHopeChance〕がランカーから相手の値を使う）。
// (4) 天井の苦手寄りの伸びの倍率 0.9→0.85（苦手寄りはファイターだけ）：ファイターでないシードは全部の手で同じ。
// 変わらないシード（13・18・24）は前の値のまま。シードの数（24）・比べる部分（イベントと乱数の位置 / 操作の数）・上の toBefore* は
// 変えていない。toBeforeT607* は作っていない（試合の相手・伸びが変わり、そのあとの乱数の引き方が一通りに決まらない）
// 回10b（D-149。M6 の T-607 の続きの規則の回）で、変わったシードの指紋を取り直した（行の末尾のコメントに前の値と変わった段）。
// 3つの段に分け、段ごとに「変わらないはずの範囲」を先に決めてから、前の段の写しと1手ずつ比べた（48本とも範囲どおり）：
// (1) 規則の口を中立の値で入れる（釣り合う相手 config.fight.matchedOpponentByKind の重み0、下馬評の技 config.fight.oddsPerSkill 0、
//     モードごとの連敗の数 modes[].adviceLosingStreak は両モード2）：イベント・乱数の位置・state・view・操作の数が全部の手で同じ。
// (2) 下馬評の技の係数 0.5：state・乱数の位置・操作の数は全部の手で同じ。違うのは技を持つ選手の、最初に技を覚えた手より後の
//     fightStarted の opponent.strength・card・fightResult の comment と view.nextFight.card の odds・commentary だけ
//     （この指紋は toBeforeT606Events が card・comment を除き strength を試合の値の差から作り直すので、どのシードも変わらない）。
// (3) 候補の値（ランキング戦の釣り合う相手 重み0.8・ずらし0、接待の相手の補正 4回戦 −6・6回戦 −3・ランキング戦 0・世界 −2・防衛 0、
//     挑戦の声の率 0.25→0.4・1位のとき 0.5→0.7）：通常のシードはランカーか王者になる手より前は同じ。接待のシードは、プロの最初の相手が
//     決まる手（state.nextBout に相手が入る手）より前は同じ（4回戦の補正で最初の相手の試合力が変わる）。
// 変わらないシード（13・18・21）は前の値のまま。シードの数（24）・比べる部分（イベントと乱数の位置 / 操作の数）・上の toBefore* は
// 変えていない。toBeforeR10b* は作っていない（相手の試合力が変わり、そのあとの乱数の引き方が一通りに決まらない）
// 回10c（M6 の T-607 の2回目。D-150 の規則の足しと、D-149 (6) の値の合わせ）で、変わったシードの指紋を取り直した（行の末尾の
// コメントに前の値と変わった段）。6つの段に分け、段ごとに「変わらないはずの範囲」を先に決めてから、前の段の写しと1手ずつ比べた
// （48本とも範囲どおり。保存の記録を前の段のエンジンで作って渡しても同じ）：
// (1) D-150：挑戦の声の odds（E46）と王者の選択の odds（E1）にも 技の数 × config.fight.oddsPerSkill を足す：イベント・乱数の位置・
//     state・操作の数は全部の手で同じ。view は titleChoice の choices（defend・moveUp）の odds・chance・strength と、promote の挑戦の声の
//     current.odds だけが、技を持つ選手の手だけで違う。この指紋（イベントと乱数）はどのシードも変わらない。
// (2) 接待の連敗の数 modes[].adviceLosingStreak 2→3：通常のシードは全部同じ。接待のシードは、プロで最初に負けた手より前は同じ。
// (3) 守りの技を覚える率 config.skillLearn.lineRates.guard 0.09→0.065：前の段で最初に守りの技を覚えた手より前は同じ。
// (4) ランキング戦の釣り合う相手 重み0.8→0.85・ずらし0→+0.25：最初のランキング戦の相手が決まる手より前は同じ。
// (5) 国内王座戦の相手 77→76・接待の国内の補正 −12→−11：ランカーか王者になる手より前は同じ。
// (6) 接待の世界の補正 −2→−2.5：通常のシードは全部同じ。接待のシードは、ランカーか王者になる手より前は同じ。
// 変わらないシード（13・18・21）は前の値のまま。シードの数（24）・比べる部分（イベントと乱数の位置 / 操作の数）・上の toBefore* は
// 変えていない。toBeforeR10c* は作っていない（試合の相手と技が変わり、そのあとの乱数の引き方が一通りに決まらない）
// 回11b（D-152 (1)。出す値だけの直し）で、変わったシードの指紋を取り直した（行の末尾のコメントに前の値）。1つの段で、
// 「変わらないはずの範囲」を先に決めてから HEAD の写しと1手ずつ比べた（48本とも範囲どおり。保存の記録も同じ）：
// state・乱数の位置・view・操作の数は全部の手で同じ。違うのはイベントの、fightRound の hp が 0→1（体力が 0 より大きく 0.5 未満の行。
// 決着の行の負けた側の 0 はそのまま）と、reelStopped の overflow が { to, amount: 0 }→null の所だけ。T-202 の4（overflow が1つ）・9（hp が1つ）
// だけが変わった。シードの数（24）・比べる部分・上の toBefore* は変えていない
// 回20b（D-159 (1)・(2)。T-605 の差し戻しの直し：3度目のダウン〔そのダウンで tkoDowns に届く〕では不死鳥も超タフネスも出さず、抽選もしない。
// 2つの技の説明文も直した）で、変わったシードの指紋を取り直した（行の末尾のコメントに前の値）。2つの段に分け、段ごとに「変わらないはずの範囲」を
// 先に決めてから HEAD の写しと1手ずつ比べた：(1) 説明文（config の note）だけ：イベント・乱数の位置・state は48本とも全部の手で同じ。
// (2) 規則：前の段のエンジンで「3度目のダウンで不死鳥・超タフネスが出た試合」を含まないシードは、イベント・乱数の位置・state が全部の手で同じ。
// 含んだのはシード6 だけ（35手目の12R。3度目のダウンで出た不死鳥が消え、その行の自分のメンタルと happenings だけが違う。決着は TKO 負けのまま、
// 乱数の位置と state は同じ）。シードの数（24）・比べる部分・上の toBefore* は変えていない
// T-522（D-182 (1)(3)・D-184。元王者の勇退と、勧告の理由の言葉）で、変わったシードの指紋を取り直した（行の末尾のコメントに前の値と変わった段）。
// 3つの段に分け、段ごとに「変わらないはずの範囲」を先に決めてから、前の段の写しと1手ずつ生のまま比べた（48本とも範囲どおり）：
// (1) 勧告の理由の言葉（config.career.advice.conditions の losingStreak・noWin・oldNoTitle の note。losingStreak の streak を消す）：
//     note は state・view・イベントのどこにも写されていないので、イベント・乱数の位置・state・view が全部の手で同じ。どのシードも変わらない。
// (2) 勇退の称号の説明（config.result.titles の honorable の note）：変わるのは勇退で終わるシードの最後の手の state.result.titles・
//     view.result.titles の note だけ。この指紋（イベントと乱数）はどのシードも変わらない。
// (3) 勇退として扱う場面（勇退の条件から王座の保持を外し、自分でやめる・ふつうの勧告を受けるときに条件を満たしていれば勇退）：
//     最後の手（引退した操作）の前まで、イベント・乱数の位置・state・view は全部のシードで同じ。変わるのは、最後の手がふつうの勧告を受けた
//     （answer yes）元王者のシード（2・4・5・7・15・16・17・19・20・22・23）の retired の ending・label（advised→honorable）だけで、
//     乱数の位置と操作の数は同じ。この指紋の通しプレイは quit を選ばない。シードの数（24）・比べる部分・上の toBefore* は変えていない
// T-708（M7。docs/api.md 7節 E52。海外の相手の名前と国）で、変わったシードの指紋を取り直した（行の末尾のコメントに前の値）。足した country は
// 測る前に toBeforeT708* で除く。直す前の写しと1手ずつ比べ、操作・乱数の位置・操作の数が全部の手で同じで、違うのは海外の選手になった相手の
// 名前の字（opponent の name、履歴と結果の fights の opponent、決着のあとの一言の中の名前）だけだった。日本人の相手の名前は前と同じ。
// 変わらないシード（6・13・18・21）は、海外の選手に一度も当たらない。シードの数（24）・比べる部分・上の toBefore* は変えていない
// 回13e2（T-708 の差し戻し。海外の名前の素材を7つ差し替え）で、シード7だけ指紋を取り直した。直す前の写しと1手ずつ比べ、前の名前を同じ位置の
// 今の名前に置き換えると、48本ともイベント・state・view が文字まで同じだった。ほかの47本の指紋は変わらない
// T-721（M7。docs/api.md 7節 E53〜E55。D-195 (1)・D-197。ジムの作り直し）で、変わったシードの指紋を取り直した（行の末尾のコメントに前の値と
// 変わった段）。足した項目（venue）は測る前に toBeforeT721* で除く。足すだけの段（venue・feature・科学の早見え）では48本とも前のまま。段ごとに
// 「変わらないはずの範囲」を先に決め、前の段の写しと1手ずつ比べて範囲どおりと確かめた：
// (a) 町の序列をなくす・練習を一律1.10：町ジムに入るシードだけ（入門か移籍で町に入る手から）。
// (b) 各ジムの倍率と言葉（町の怪我・金満の仲間・根性の開花・出稽古の開花とマッチメイクと怪我）：科学ジムだけを通るシードは同じ。
// (c) 出稽古の当たり年：出稽古ジムを通るシードだけ（1期目のスピンから）。
// (d) 地元開催と敵地：町ジムでランカーになったシードだけ（王座戦・防衛戦から）。
// (e) 合わせ込み（接待の世界王座戦の補正 −2.5 → −3.25）：接待で世界王座戦に出たシードだけ（その試合から）。科学ジムだけを通るシード7 が
//     変わるのはこの段だけ。
// シードの数（24）・比べる部分・上の toBefore* は変えていない
// T-727・T-724・T-729（M7。docs/api.md 7節 E57〜E59）では取り直していない（イベントと乱数は変わらない）。
// T-730（M7。D-200。誘いは、いまより練習が伸びるジムからだけ来る）で、シード15だけ指紋を取り直した。直す前の写しと1手ずつ比べ、最初に食い違うのは
// 移籍の話を積んだ手（イベント・乱数の位置・話のほかの state は同じで、誘ってきたジムだけが違う）。話を断るか、話の行き先が変わらないシードは
// 前のまま（11・17・20 は行き先が変わったが断るので、イベントと乱数は同じ）。シードの数（24）・比べる部分・上の toBefore* は変えていない
const FINGERPRINT_BEFORE_T202 = {
  1: '1d208704/49', // T-721 で取り直した（前は d7d0bcbd/59。変わった段 b・c）
  2: '5cfcbcfe/63', // T-721 で取り直した（前は 228f8157/59。変わった段 a・c・d）
  3: 'd47c096/39', // T-721 で取り直した（前は c05f700f/39。変わった段 a・b・d）
  4: 'a556ccdf/49', // T-721 で取り直した（前は 7c7185ec/68。変わった段 a・d）
  5: 'b8fbe6dd/51', // T-721 で取り直した（前は 3e3356d2/54。変わった段 a・d）
  6: '36a81975/59', // T-721 で取り直した（前は 2aab68af/40。変わった段 b）
  7: '37baec4c/46', // T-721 で取り直した（前は 8f43b91c/46。変わった段 e）
  8: '2f057188/48', // T-708 で取り直した（前は 9b045b9/48。海外の相手の名前の字だけ）
  9: 'c2bcf256/36', // T-721 で取り直した（前は 781e2945/39。変わった段 b・c）
  10: 'c08a0c4/48', // T-721 で取り直した（前は d1c45d57/48。変わった段 b・c）
  11: '6a895bc1/49', // T-721 で取り直した（前は 1087999d/46。変わった段 b・c）
  12: 'b3bd8c1b/56', // T-721 で取り直した（前は d02cfe3f/44。変わった段 b）
  13: '406a8648/13', // T-721 で取り直した（前は 64e8e057/13。変わった段 c）
  14: '7c75de41/52', // T-721 で取り直した（前は bbc60184/52。変わった段 b・c）
  15: 'b06a2300/42', // T-730 で取り直した（前は fc17ba9c/42。24手目の話が science→town ⇒ science→spirit で、受けた）
  16: '95617010/58', // T-721 で取り直した（前は 7894374/51。変わった段 b）
  17: '7c215c3d/49', // T-708 で取り直した（前は 8aa3897f/49。海外の相手の名前の字だけ）
  18: '40150fbb/38', // T-721 で取り直した（前は 89cc7c53/37。変わった段 b・c）
  19: '33e0f749/45', // T-721 で取り直した（前は 240e56a8/54。変わった段 a・b・d）
  20: 'd719d036/55', // T-721 で取り直した（前は b77399ba/53。変わった段 b・c）
  21: '4a716cbf/21', // T-607 で取り直した（前は 977c0ec1/21。変わった段 (4)）
  22: 'd425115e/49', // T-721 で取り直した（前は cf5dc183/48。変わった段 b・c）
  23: '62b94395/45', // T-721 で取り直した（前は 5d43736f/51。変わった段 a・b・d・e）
  24: '926fce78/36', // T-708 で取り直した（前は cf9e1a69/36。海外の相手の名前の字だけ）
};

test('T-202：同じシードと同じ操作なら、イベントと乱数の進み方が足す前と同じ（指紋）', () => {
  for (const seedText of Object.keys(FINGERPRINT_BEFORE_T202)) {
    const seed = Number(seedText);
    let h = 2166136261;
    let steps = 0;
    play(seed, {
      name: '指紋' + seed,
      onStep(before, action, out) {
        steps += 1;
        const back = toBeforeT512Events(Dopa, toBeforeT421Events(Dopa, toBeforeT227Events(Dopa, toBeforeT222Events(Dopa, toBeforeT708Events(Dopa, toBeforeT721Events(Dopa, out.events))))));
        h = fnv(J(toBeforeT606Events(Dopa, back, { before, action })) + '|' + out.state.rng, h);
      },
    });
    assert.strictEqual(h.toString(16) + '/' + steps, FINGERPRINT_BEFORE_T202[seed], 'seed=' + seed);
  }
});

test('T-202：view と suggestName を毎回呼んでも、そのあとの apply の結果は変わらない', () => {
  for (let seed = 1; seed <= 12; seed += 1) {
    const plainLog = [];
    const lookedLog = [];
    const endA = play(seed, { onStep: (b, a, out) => plainLog.push(J(out.events) + J(out.state)) });
    const endB = play(seed, {
      beforeApply(st) {
        const before = J(st);
        Dopa.engine.view(st);
        Dopa.engine.suggestName(st, seed);
        assert.strictEqual(J(st), before, 'view か suggestName が state を変えた');
      },
      onStep: (b, a, out) => lookedLog.push(J(out.events) + J(out.state)),
    });
    assert.deepStrictEqual(lookedLog, plainLog, 'seed=' + seed);
    assert.strictEqual(J(endB), J(endA));
  }
});

test('T-202：opponentPower は、ゆらぎを除いた試合力（opponentBasePower）にゆらぎを1回だけ足したもの', () => {
  const ctx = {
    kindKey: 'defense',
    weightClass: 'feather',
    titleKey: 'domestic',
    defenses: 2,
    ranked: true,
    rankPos: 1,
    gymRank: 'buried',
    shift: { opponentBonus: 1 },
    mode: Dopa.util.find(config.modes, 'veryEasy'), // M6 の T-603 で easy をなくした（前は easy で測った）
  };
  for (let seed = 1; seed <= 50; seed += 1) {
    const rng = Dopa.rng.create(seed);
    const twin = Dopa.rng.create(seed);
    const full = Dopa.fight.opponentPower(rng, ctx);
    const base = Dopa.fight.opponentBasePower(ctx);
    assert.strictEqual(full.value, base.value + full.parts.jitter);
    assert.ok(Math.abs(full.parts.jitter) <= config.fight.opponentJitter);
    twin.next(); // 引くのはちょうど1回
    assert.strictEqual(rng.save(), twin.save());
  }
});

// ---------------------------------------------------------------------------
// E1：王座を獲ったあとの選択に、勝率の目安と相手の強さ
// ---------------------------------------------------------------------------
function collectPhase(phase, seeds, choose) {
  const found = [];
  for (const seed of seeds) {
    play(seed, {
      choose,
      beforeApply(st) {
        if (st.phase === phase) found.push(plain(st));
      },
    });
  }
  return found;
}

const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const titleChoiceStates = collectPhase('titleChoice', range(1, 60));

test('E1：defend に chance（0〜1、小数3桁）と strength（strengthBands の言い方）、moveUp に chance（M6 の T-606 で両方に odds、moveUp に strength）', () => {
  assert.ok(titleChoiceStates.length >= 10, 'titleChoice が少ない（seed を増やす）: ' + titleChoiceStates.length);
  const labels = config.fight.strengthBands.map((b) => b.label);
  let moveUps = 0;
  for (const st of titleChoiceStates) {
    const v = Dopa.engine.view(st);
    const defend = v.choices.find((c) => c.key === 'defend');
    assert.ok(defend.chance >= 0 && defend.chance <= 1, 'defend.chance=' + defend.chance);
    assert.strictEqual(defend.chance, Dopa.util.round(defend.chance, 3));
    assert.ok(labels.indexOf(defend.strength) >= 0, 'defend.strength=' + defend.strength);
    assert.strictEqual(defend.defenses, st.career.defenses, '既存の defenses が変わった');
    // M6 の T-606（docs/api.md 7節 E46）：odds は下馬評と同じ作り。chance は odds.chance、strength は odds.label
    assert.deepStrictEqual(defend.odds, Dopa.outlook.odds(defend.chance));
    assert.strictEqual(defend.strength, defend.odds.label);
    const up = v.choices.find((c) => c.key === 'moveUp');
    const next = Dopa.career.titleDef(st.career.title).next;
    if (next) {
      moveUps += 1;
      assert.ok(up.chance >= 0 && up.chance <= 1);
      assert.strictEqual(up.chance, Dopa.util.round(up.chance, 3));
      assert.strictEqual(up.title, next, '既存の title が変わった');
      assert.deepStrictEqual(up.odds, Dopa.outlook.odds(up.chance));
      assert.strictEqual(up.strength, up.odds.label);
    } else {
      assert.strictEqual(up, undefined);
    }
  }
  assert.ok(moveUps > 0, 'moveUp の出る titleChoice がない');
});

test('E1：目安は、ゆらぎを除いた相手と、ゾーン・相性を入れない自分の試合力の logistic', () => {
  for (const st of titleChoiceStates.slice(0, 20)) {
    const c = st.career;
    const mode = Dopa.util.find(config.modes, st.mode);
    const own = (rounds) =>
      Dopa.fight.ownPower({
        abilities: st.abilities,
        style: st.boxer.style,
        perks: st.perks,
        seniorBonus: st.seniorBonus,
        zoneActive: false,
        shift: st.boxer.shift,
        rounds,
        big: true,
      }).value;
    const opp = (kindKey) =>
      Dopa.fight.opponentBasePower({
        kindKey,
        weightClass: st.boxer.weightClass,
        titleKey: c.title,
        defenses: c.defenses,
        ranked: c.ranked,
        rankPos: c.rankPos,
        gymRank: st.gym.rank,
        gymKey: st.gym.key, // 地元開催と敵地（E53。M7 の T-721）
        shift: st.boxer.shift,
        mode,
      }).value;
    const v = Dopa.engine.view(st);
    // D-150（M6 の回10c）：対戦カードと同じく、下馬評（chance は odds.chance と同じ値）に技の数 × config.fight.oddsPerSkill を足す
    const skillAdd = Dopa.skill.keysOf(st).length * config.fight.oddsPerSkill;
    const defendDiff = own(Dopa.fight.kind('defense').rounds) - opp('defense') + skillAdd;
    const defend = v.choices.find((x) => x.key === 'defend');
    assert.strictEqual(defend.chance, Dopa.util.round(Dopa.util.logistic(defendDiff, config.fight.logisticScale), 3));
    // M6 の T-606：strength は下馬評の帯（chance × 10 の四捨五入）を strengthBands の fromTenths に上から当てたもの
    const tenths = Math.round(defend.chance * 10 + 1e-9);
    const band = config.fight.strengthBands.find((b) => tenths >= b.fromTenths);
    assert.strictEqual(defend.strength, band.label);
    assert.strictEqual(defend.odds.tenths, tenths);
    const next = Dopa.career.titleDef(c.title).next;
    if (next) {
      const kindKey = Dopa.career.titleDef(next).fight;
      const upDiff = own(Dopa.fight.kind(kindKey).rounds) - opp(kindKey) + skillAdd;
      const up = v.choices.find((x) => x.key === 'moveUp');
      assert.strictEqual(up.chance, Dopa.util.round(Dopa.util.logistic(upDiff, config.fight.logisticScale), 3));
    }
  }
});

test('E1：防衛の回数が多いほど defend の chance が下がる（ほかが同じなら）', () => {
  let strictly = 0;
  for (const st of titleChoiceStates.slice(0, 10)) {
    let last = Infinity;
    for (let d = 0; d <= 8; d += 1) {
      const s = plain(st);
      s.career.defenses = d;
      const chance = Dopa.engine.view(s).choices.find((x) => x.key === 'defend').chance;
      assert.ok(chance <= last, '防衛 ' + d + ' 回で目安が上がった');
      if (chance < last) strictly += 1;
      last = chance;
    }
  }
  assert.ok(strictly > 0);
});

test('E1：目安を出しても乱数を引かない（view の前後で state が同じ）', () => {
  for (const st of titleChoiceStates.slice(0, 10)) {
    const before = J(st);
    Dopa.engine.view(st);
    assert.strictEqual(J(st), before);
  }
});

// ---------------------------------------------------------------------------
// E2：引退勧告に、言い切りと、断ったときの影響
// ---------------------------------------------------------------------------
test('E2：言い切り（hopeless）は、見込みが今期と前の期の2期続けて hopelessRate 未満のときだけ', () => {
  const rate = config.career.advice.hopelessRate;
  let checkedPairs = 0;
  let hopelessSeen = 0;
  let notHopelessLow = 0;
  for (let seed = 1; seed <= 80; seed += 1) {
    let lastAdvice = null; // { term, chance }
    play(seed, {
      beforeApply(st) {
        if (st.phase !== 'advice') return;
        const cur = Dopa.engine.view(st).current;
        if (cur.champion) return;
        assert.strictEqual(typeof cur.hopeless, 'boolean');
        // 今期の見込みは勧告の chance と同じ値
        if (cur.hopeless) {
          hopelessSeen += 1;
          assert.ok(cur.chance < rate, '見込みが ' + cur.chance + ' なのに言い切った');
        }
        if (cur.chance >= rate) assert.strictEqual(cur.hopeless, false);
        // 前の期にも勧告が出ていれば、その見込みと合わせて判定できる
        if (lastAdvice && lastAdvice.term === st.term - 1) {
          checkedPairs += 1;
          assert.strictEqual(cur.hopeless, cur.chance < rate && lastAdvice.chance < rate, 'seed=' + seed);
        }
        if (cur.chance < rate && !cur.hopeless) notHopelessLow += 1;
        lastAdvice = { term: st.term, chance: cur.chance };
      },
    });
  }
  assert.ok(checkedPairs > 0, '2期続けての勧告がない（seed を増やす）');
  assert.ok(hopelessSeen > 0, '言い切りが1度も出ない');
  assert.ok(notHopelessLow > 0, '1期だけ低いときに言い切らない場合が確かめられていない');
});

test('E2：lowHopeTerms は期の終わりの見込みで数える（勧告が出ない期も数え、戻れば 0 に戻る）', () => {
  const rate = config.career.advice.hopelessRate;
  for (let seed = 1; seed <= 20; seed += 1) {
    play(seed, {
      onStep(before, action, out) {
        if (action.type !== 'spin' || !out.state.career || out.state.ending) return;
        const after = out.state.career.lowHopeTerms;
        const prev = before.career.lowHopeTerms;
        assert.ok(after === 0 || after === prev + 1, 'lowHopeTerms が ' + prev + ' から ' + after);
        const adv = out.events.find((e) => e.type === 'adviceOffered' && !e.champion);
        if (adv) assert.strictEqual(after > 0, adv.chance < rate);
      },
    });
  }
});

test('E2：trustRate・trustRateIfRefused・leavesIfRefused は断った回数で決まり、断ると練習の倍率がそうなる', () => {
  const d = config.training.distrustRate;
  const max = config.career.advice.maxRefusals;
  let refusedThenSpun = 0;
  let left = 0;
  let pendingCheck = null;
  for (let seed = 1; seed <= 80; seed += 1) {
    play(seed, {
      choose(st, usable) {
        if (st.phase === 'advice') return { type: 'answer', yes: false };
        if (st.phase === 'titleChoice') return { type: 'titleAction', choice: 'defend' };
        return null;
      },
      beforeApply(st) {
        if (st.phase !== 'advice') return;
        const cur = Dopa.engine.view(st).current;
        const r = st.career.refusals;
        assert.strictEqual(cur.trustRate, Dopa.util.round(Math.pow(d, r), 4));
        assert.strictEqual(cur.trustRateIfRefused, Dopa.util.round(Math.pow(d, r + 1), 4));
        assert.strictEqual(cur.leavesIfRefused, !cur.champion && r + 1 >= max);
        // 既存の項目はそのまま
        assert.strictEqual(cur.refusals, r);
        assert.ok(Array.isArray(cur.reasons));
      },
      onStep(before, action, out) {
        if (before.phase === 'advice') {
          const cur = Dopa.engine.view(before).current;
          const gone = out.events.some((e) => e.type === 'retired' && e.ending === 'gymLeft');
          assert.strictEqual(gone, cur.leavesIfRefused, '離れるかどうかの予告と実際が違う');
          if (gone) left += 1;
          else pendingCheck = cur.trustRateIfRefused;
          return;
        }
        if (action.type === 'spin' && pendingCheck !== null) {
          const detail = out.events.find((e) => e.type === 'growthDetail');
          assert.strictEqual(Dopa.util.round(detail.parts.trust, 4), pendingCheck);
          refusedThenSpun += 1;
          pendingCheck = null;
        }
      },
    });
    pendingCheck = null;
  }
  assert.ok(refusedThenSpun > 0 && left > 0, '断ったあとの期／ジムを離れる勧告が出ない（seed を増やす）');
});

test('E2：王者への勧告では、hopeless と leavesIfRefused が false', () => {
  // 王者への勧告（30歳以上の王者）は自然に出にくいので、勧告の画面の state の先頭を王者のものに差し替える
  const adviceStates = collectPhase('advice', range(1, 20));
  assert.ok(adviceStates.length > 0);
  for (const st of adviceStates.slice(0, 10)) {
    const s = plain(st);
    s.career.lowHopeTerms = 5;
    s.career.refusals = config.career.advice.maxRefusals - 1;
    s.queue[0].data = { reasons: ['championAge'], champion: true, chance: 1, refusals: s.career.refusals, note: 'x' };
    const cur = Dopa.engine.view(s).current;
    assert.strictEqual(cur.hopeless, false);
    assert.strictEqual(cur.leavesIfRefused, false);
    assert.strictEqual(cur.trustRateIfRefused, Dopa.util.round(Math.pow(config.training.distrustRate, s.career.refusals + 1), 4));
    // 同じ state でふつうの勧告なら、言い切りも「離れる」も true
    s.queue[0].data = { reasons: ['oldNoTitle'], chance: 0.01, refusals: s.career.refusals };
    const normal = Dopa.engine.view(s).current;
    assert.strictEqual(normal.hopeless, true);
    assert.strictEqual(normal.leavesIfRefused, true);
  }
  // 勧告でない画面の current には足さない
  const other = collectPhase('rankAnnounce', range(1, 20))[0];
  assert.ok(other);
  assert.strictEqual(Dopa.engine.view(other).current.hopeless, undefined);
});

// ---------------------------------------------------------------------------
// E3：seniorBonus
// ---------------------------------------------------------------------------
function senior(id, rank, style, weightClass) {
  const totals = { S: 92, A: 75, B: 62, C: 50, D: 40 };
  return {
    id,
    name: '先輩' + id,
    style,
    weightClass,
    total: totals[rank],
    mode: 'normal',
    bestTitle: 'world',
    defenses: 5,
    ending: 'honorable',
    perks: [],
    record: { w: 20, l: 1, d: 0, ko: 10, fights: 21 },
  };
}

test('E3：seniorBonus は state.seniorBonus と同じで、相性をかけた合計そのまま（上限なし。M6-3）。先輩なしで 0', () => {
  let st = Dopa.engine.create({ seed: 5, saved: [] });
  assert.strictEqual(Dopa.engine.view(st).seniorBonus, 0);
  st = Dopa.engine.apply(st, { type: 'chooseMode', mode: 'normal' }).state;
  st = Dopa.engine.apply(st, { type: 'createBoxer', name: 'あ', style: 'boxer' }).state;
  st = Dopa.engine.apply(st, { type: 'next' }).state;
  const wc = Dopa.weight.selectable(st.boxer.fitClasses)[0];
  st = Dopa.engine.apply(st, { type: 'chooseWeightClass', weightClass: wc }).state;
  st.savedList = ['a', 'b', 'c', 'd'].map((id) => senior(id, 'S', 'boxer', wc));
  assert.strictEqual(Dopa.engine.view(st).seniorBonus, 0, '先輩を選ぶ前');
  const none = Dopa.engine.apply(st, { type: 'chooseSeniors', ids: [] }).state;
  assert.strictEqual(Dopa.engine.view(none).seniorBonus, 0, '0人を選んだとき');
  let over = 0;
  for (const ids of [['a'], ['a', 'b'], ['a', 'b', 'c']]) {
    const next = Dopa.engine.apply(st, { type: 'chooseSeniors', ids }).state;
    const v = Dopa.engine.view(next);
    assert.strictEqual(v.seniorBonus, next.seniorBonus);
    const chosen = ids.map((id) => st.savedList.find((r) => r.id === id));
    const sum = chosen.reduce((a, s) => a + Dopa.senior.bonusOf('boxer', wc, s), 0);
    assert.strictEqual(v.seniorBonus, Dopa.util.round(sum, 4));
    if (v.seniorBonus > 0.15) over += 1;
  }
  assert.ok(over > 0, '前の上限（15%）を超える組がない');
});

test('E3：seniorBonus は、練習の伸びの内訳（growthDetail の seniors）と同じ値', () => {
  for (let seed = 1; seed <= 5; seed += 1) {
    play(seed, {
      saved: [senior('x', 'A', 'boxer', 'feather'), senior('y', 'B', 'fighter', 'bantam')],
      choose(st) {
        if (st.phase === 'seniors') return { type: 'chooseSeniors', ids: ['x', 'y'] };
        return null;
      },
      onStep(before, action, out) {
        if (action.type !== 'spin') return;
        const detail = out.events.find((e) => e.type === 'growthDetail');
        assert.strictEqual(detail.parts.seniors, 1 + Dopa.engine.view(before).seniorBonus);
      },
    });
  }
});

// ---------------------------------------------------------------------------
// E4：condition
// ---------------------------------------------------------------------------
test('E4：condition はいつも入っていて、何もない期は4つとも null・trainingRate が 1', () => {
  const st = Dopa.engine.create({ seed: 3 });
  assert.deepStrictEqual(plain(Dopa.engine.view(st).condition), {
    injury: null,
    noFight: null,
    classChange: null,
    transfer: null,
    trainingRate: 1,
  });
});

test('E4：spin の前の condition が、その期の練習の倍率と「試合なし」の理由に合う', () => {
  // buried は M6 の T-604b で足した（埋もれの試合なしを前の期の終わりに決める。docs/api.md 7節 M6-6）
  const seen = { light: 0, mid: 0, injury: 0, hand: 0, retake: 0, buried: 0, classChange: 0, transfer: 0, empty: 0 };
  const severityLabels = config.injury.severity.map((s) => s.label);
  // 部位の言い方（config.injury.labels）は M6 の T-603 で消した。もとの部位の語（\u で書く）を使わないことを見る
  const partWords = ['\u9aa8\u6298', '\u6253\u64b2', '\u808b\u9aa8', '\u30ab\u30c3\u30c8', '\u982d\u90e8'];
  for (let seed = 1; seed <= 150; seed += 1) {
    play(seed, {
      choose(st, usable, pick) {
        // 移籍の話は受ける・プロテストは受け直す側に寄せる（condition の欄を通すため）
        if (st.phase === 'transfer') return { type: 'answer', yes: true };
        if (st.phase === 'proTest' && st.queue[0].data.ask) return { type: 'answer', yes: true };
        return null;
      },
      onStep(before, action, out) {
        if (action.type !== 'spin') return;
        const cond = Dopa.engine.view(before).condition;
        const detail = out.events.find((e) => e.type === 'growthDetail');
        const expectRate = Dopa.util.round(detail.parts.injury * detail.parts.classChange * detail.parts.transfer, 4);
        assert.strictEqual(cond.trainingRate, expectRate, 'seed=' + seed + ' term=' + before.term);
        assert.strictEqual(cond.classChange ? cond.classChange.trainingRate : 1, detail.parts.classChange);
        assert.strictEqual(cond.transfer ? cond.transfer.trainingRate : 1, detail.parts.transfer);
        if (cond.injury) {
          seen[cond.injury.severity] += 1;
          assert.strictEqual(cond.injury.trainingRate, detail.parts.injury);
          // D-053：重さの言い方（軽傷・中傷）。部位・傷病の言い方は使わない
          assert.ok(severityLabels.indexOf(cond.injury.label) >= 0, cond.injury.label);
          for (const w of partWords) assert.ok(cond.injury.label.indexOf(w) < 0, cond.injury.label);
          assert.ok(cond.injury.severity === 'light' || cond.injury.severity === 'mid');
        } else {
          assert.strictEqual(detail.parts.injury, 1);
        }
        if (cond.classChange) seen.classChange += 1;
        if (cond.transfer) seen.transfer += 1;
        const fr = out.events.find((e) => e.type === 'fightResult');
        const actualReason = fr && fr.result === 'noFight' ? fr.reason : null;
        if (cond.noFight) {
          seen[cond.noFight] += 1;
          assert.strictEqual(actualReason, cond.noFight, '予告した試合なしが起きない');
        } else {
          // M6 の T-604b から、埋もれの試合なしも前もって分かる（予告のない試合なしはない。前は埋もれだけ許していた）
          assert.strictEqual(actualReason, null, '予告のない試合なし: ' + actualReason);
        }
        if (!cond.injury && !cond.noFight && !cond.classChange && !cond.transfer) {
          seen.empty += 1;
          assert.strictEqual(cond.trainingRate, 1);
        }
      },
    });
  }
  // ガラスの拳（hand）は持つ選手が少ないので、下の別のテストで確かめる
  for (const key of Object.keys(seen)) {
    if (key !== 'hand') assert.ok(seen[key] > 0, key + ' の condition が1度も出ない（seed を増やす）');
  }
});

test('E4：ガラスの拳で次の期の試合がなくなるときは noFight が hand（高校では大会に出るので null）', () => {
  let pro = 0;
  let highschool = 0;
  for (let seed = 1; seed <= 20; seed += 1) {
    play(seed, {
      beforeApply(st) {
        if (st.phase !== 'term' || !st.career || st.career.retake || st.pending.noFight) return;
        const s = plain(st);
        s.pending.handInjury = true;
        const cond = Dopa.engine.view(s).condition;
        const out = Dopa.engine.apply(s, { type: 'spin' });
        const fr = out.events.find((e) => e.type === 'fightResult');
        if (st.career.classKey === 'highschool') {
          highschool += 1;
          assert.strictEqual(cond.noFight, null);
          assert.notStrictEqual(fr.result, 'noFight');
        } else {
          pro += 1;
          assert.strictEqual(cond.noFight, 'hand');
          assert.strictEqual(fr.result, 'noFight');
          assert.strictEqual(fr.reason, 'hand');
        }
      },
    });
  }
  assert.ok(pro > 0 && highschool > 0);
});

test('E4：軽傷の次の期に injury が入り、その次の期（何もなければ）は null に戻る', () => {
  let checked = 0;
  for (let seed = 1; seed <= 60 && checked < 5; seed += 1) {
    let watch = 0; // 1: 軽傷の直後、2: その次の期
    play(seed, {
      onStep(before, action, out) {
        if (action.type !== 'spin') return;
        const injuries = out.events.filter((e) => e.type === 'injury');
        const v = Dopa.engine.view(out.state);
        if (watch === 1 && injuries.length === 0) {
          assert.strictEqual(v.condition.injury, null);
          checked += 1;
          watch = 0;
        } else {
          watch = 0;
        }
        if (injuries.length === 1 && injuries[0].severity === 'light' && !out.state.ending) {
          assert.deepStrictEqual(plain(v.condition.injury), {
            severity: 'light',
            label: Dopa.util.find(config.injury.severity, 'light').label,
            trainingRate: Dopa.util.find(config.injury.severity, 'light').nextTrainingRate,
          });
          watch = 1;
        }
      },
    });
  }
  assert.ok(checked > 0, '軽傷の次の次の期が確かめられていない');
});

test('E4：T-202 より前に作った state（injurySeverity がない）でも、言い方から重さを引き直す', () => {
  const st = Dopa.engine.create({ seed: 3 });
  st.pending.injuryLabel = Dopa.util.find(config.injury.severity, 'mid').label;
  st.pending.trainingRate = 0.5;
  st.pending.noFight = true;
  delete st.pending.injurySeverity;
  const cond = Dopa.engine.view(st).condition;
  assert.strictEqual(cond.injury.severity, 'mid');
  assert.strictEqual(cond.trainingRate, 0.5);
});

// ---------------------------------------------------------------------------
// E5：suggestName
// ---------------------------------------------------------------------------
test('E5：同じ seed と n なら同じ名前、n と n + 1 は必ず違う名前、8文字以内', () => {
  const max = config.create.nameMaxLength;
  const candidates = Dopa.boxer.nameCandidates();
  for (const seed of [1, 2, 77, 123456, 4294967295]) {
    const st = Dopa.engine.create({ seed });
    let prev = null;
    for (let n = 0; n <= candidates.length * 2 + 3; n += 1) {
      const name = Dopa.engine.suggestName(st, n);
      assert.strictEqual(name, Dopa.engine.suggestName(Dopa.engine.create({ seed }), n));
      assert.ok(typeof name === 'string' && name.length > 0);
      assert.ok(Array.from(name).length <= max, name);
      assert.ok(candidates.indexOf(name) >= 0, '候補にない名前: ' + name);
      if (prev !== null) assert.notStrictEqual(name, prev, 'seed=' + seed + ' n=' + n);
      prev = name;
    }
  }
  // 候補は姓 × 名で、同じ文字列がない
  assert.strictEqual(new Set(candidates).size, candidates.length);
});

test('E5：読むのは state.seed と n だけ。state を変えず、state.rng を進めない', () => {
  let st = Dopa.engine.create({ seed: 9 });
  st = Dopa.engine.apply(st, { type: 'chooseMode', mode: 'normal' }).state;
  const before = J(st);
  const a = Dopa.engine.suggestName(st, 4);
  assert.strictEqual(J(st), before);
  // 局面や乱数の状態が違っても、seed と n が同じなら同じ名前
  const other = plain(st);
  other.rng = 12345;
  other.phase = 'create';
  assert.strictEqual(Dopa.engine.suggestName(other, 4), a);
  // n が変な値でも落ちない（0 として扱う）
  for (const bad of [undefined, null, -3, NaN, Infinity, 'x']) {
    assert.strictEqual(Dopa.engine.suggestName(st, bad), Dopa.engine.suggestName(st, 0));
  }
  // シードが違えば、並びはふつう違う
  const seqA = range(0, 9).map((n) => Dopa.engine.suggestName({ seed: 1 }, n)).join();
  const seqB = range(0, 9).map((n) => Dopa.engine.suggestName({ seed: 2 }, n)).join();
  assert.notStrictEqual(seqA, seqB);
});

test('E5：おまかせの名前を渡しても、選手の抽選の結果（体格・能力・成長型・特殊能力）は変わらない', () => {
  for (let seed = 1; seed <= 20; seed += 1) {
    let st = Dopa.engine.create({ seed });
    st = Dopa.engine.apply(st, { type: 'chooseMode', mode: 'normal' }).state;
    const suggested = Dopa.engine.suggestName(st, seed);
    const withName = Dopa.engine.apply(st, { type: 'createBoxer', name: suggested, style: 'boxer' }).state;
    const withOther = Dopa.engine.apply(st, { type: 'createBoxer', name: '別の名前', style: 'boxer' }).state;
    assert.strictEqual(withName.boxer.name, suggested);
    for (const key of ['height', 'reach', 'growthType', 'genius', 'fitClasses', 'id']) {
      assert.deepStrictEqual(withName.boxer[key], withOther.boxer[key], key);
    }
    assert.deepStrictEqual(withName.abilities, withOther.abilities);
    assert.deepStrictEqual(withName.perks, withOther.perks);
    assert.strictEqual(withName.rng, withOther.rng);
  }
});
