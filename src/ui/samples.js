'use strict';
// 見本に使う「保存した選手」（T-206。docs/backlog.md の T-206 の完了条件1）。先輩選択（seniors）と選手名鑑（T-216 の book）が
// 同じものを使う。記録を手で書かない：決まったシードと決まった進め方で本物のエンジンを引退まで回し、Dopa.save.toRecord で作る。
// DOM に触らない。node からも読める（tests/build/samples.test.js が、エンジンと src/ui/ を vm に読み込んで確かめる）。
//
// 使い方
//   Dopa.ui.samples.saved(n)   保存した選手の記録を先頭から n 人分（省くと全部＝SAVED の行数）。呼ぶたびに新しい複製を返す
//   見本の書き方（src/ui/presets.js）の saved に、そのまま渡す：
//     presets: { three: { seed: 1, mode: 'normal', saved: () => Dopa.ui.samples.saved(5), steps: [...] } }
//   名鑑（book）のようにエンジンの外の画面は、Dopa.ui.samples.saved(n) を直接読む
//
// 1人分の作り方（下の SAVED の1行）
//   seed    Dopa.engine.create の seed
//   style   ファイトスタイルのキー（createBoxer の style）
//   mode    モードのキー（chooseMode）
//   policy  王座を獲ったあとの選択：'defend'（防衛を続ける）／'moveUp'（返上して上の王座へ。出せないときは防衛）／
//           'retire'（勇退の条件を満たしたら勇退。出せないときは防衛）
//   advice  引退勧告：'refuse'（断って続ける。3回でジムを離れる）／'accept'（受ける）
//   longName true なら名前を nameMaxLength 文字にする（名前の折れの確かめ。LONG_NAME_SOURCE）
//   階級は適性階級の軽いほう、先輩はなし、ジムは候補の1つ目。ほかの局面は、その局面の主ボタン（src/ui/presets.js の autoAction）
//
// 名前：longName でなければ Dopa.engine.suggestName(state, k)。前の行と同じ名前になったら k を1つずつ上げる（名前が重ならない）
// 作成日（createdAt）：エンジンは時刻に触らない（Dopa.save.toRecord は createdTerm だけ）ので、ここで決まった日付を足す。
//   値は Date.now() と同じ形（1970年からのミリ秒）。1行目が CREATED_FROM の日、2行目がその次の日、…（並べ替えの見本になる）。
//   保存の本物（M3 の T-302）で作成日の名前と形が決まったら、ここを合わせる
// ドクターストップで引退した選手は保存されない（toRecord が null）。そうなる行があれば例外（config を動かして
// 引退の形が変わったら、tests/build/samples.test.js で落ちる。シードを選び直す）
//
// 並び：先頭の5人（seniors:three と book:some）に、王座経験者と王座なし、スタイルと階級の違う選手が混ざる。
// 名前が8文字の選手（longName）は2行目（一覧の先頭の画面に写る。seniors:full と book:full の基準画像で名前の収まりが見える）。
// 20人（config.storage.maxBoxers）で seniors:full と book:full。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  // 名前が8文字の選手の名前のもと（架空。実在のボクサー名にしない）。nameMaxLength 文字に切って使う。
  // 見本の主人公の ?name=long の名前（src/ui/presets.js の LONG_NAME_SOURCE）とは別にする
  const LONG_NAME_SOURCE = '鷹ノ森ドパ右衛門';
  // 1行目の作成日（UTC。年・月〔0から〕・日）。2行目からは1日ずつ後
  const CREATED_FROM = [2026, 10, 1];
  const DAY_MS = 24 * 60 * 60 * 1000;
  // 引退まで進める操作の上限（src/ui/presets.js の AUTO_MAX と同じ考え）
  const RUN_MAX = 4000;

  // 結果のメモ（コメント）は、いまの config での着き方。config を動かすと変わる（tests/build/samples.test.js が形を確かめる）
  const SAVED = [
    { seed: 16, style: 'fighter', mode: 'normal', policy: 'defend', advice: 'refuse' }, // 国内王座・ジムの看板
    { seed: 57, style: 'fighter', mode: 'normal', policy: 'defend', advice: 'refuse', longName: true }, // 8文字の名前・国内王座
    { seed: 7, style: 'boxer', mode: 'normal', policy: 'retire', advice: 'refuse' }, // 国内王座・勇退
    { seed: 12, style: 'fighter', mode: 'normal', policy: 'defend', advice: 'refuse' }, // 王座なし
    { seed: 13, style: 'boxer', mode: 'normal', policy: 'defend', advice: 'refuse' }, // プロテストに通らなかった
    { seed: 6, style: 'fighter', mode: 'normal', policy: 'moveUp', advice: 'refuse' }, // 環太平洋王座
    { seed: 10, style: 'fighter', mode: 'normal', policy: 'defend', advice: 'accept' }, // ランカー・引退勧告を受けた
    { seed: 14, style: 'boxer', mode: 'normal', policy: 'defend', advice: 'refuse' }, // 王座なし・マイナス能力
    { seed: 34, style: 'boxer', mode: 'normal', policy: 'defend', advice: 'refuse' }, // 国内王座・防衛が多い
    { seed: 2, style: 'fighter', mode: 'normal', policy: 'retire', advice: 'refuse' }, // 国内王座・勇退
    { seed: 11, style: 'fighter', mode: 'normal', policy: 'defend', advice: 'refuse' }, // ランカー
    { seed: 4, style: 'boxer', mode: 'normal', policy: 'defend', advice: 'refuse' }, // ランカー・特殊能力5つ
    { seed: 64, style: 'fighter', mode: 'normal', policy: 'defend', advice: 'refuse' }, // 国内王座
    { seed: 37, style: 'fighter', mode: 'normal', policy: 'defend', advice: 'refuse' }, // 王座なし
    { seed: 21, style: 'boxer', mode: 'normal', policy: 'defend', advice: 'refuse' }, // ランカー
    { seed: 74, style: 'fighter', mode: 'normal', policy: 'defend', advice: 'refuse' }, // 国内王座・マイナス能力
    { seed: 27, style: 'boxer', mode: 'veryEasy', policy: 'moveUp', advice: 'refuse' }, // 超接待・世界王座
    { seed: 43, style: 'boxerFighter', mode: 'normal', policy: 'defend', advice: 'refuse' }, // 王座なし
    { seed: 9, style: 'boxer', mode: 'easy', policy: 'moveUp', advice: 'refuse' }, // 接待・世界王座
    { seed: 22, style: 'boxerFighter', mode: 'normal', policy: 'defend', advice: 'refuse' }, // ランカー
  ];

  const ROW_KEYS = ['seed', 'style', 'mode', 'policy', 'advice', 'longName'];

  function longName() {
    const max = Dopa.config.create.nameMaxLength;
    let chars = Array.from(LONG_NAME_SOURCE);
    while (chars.length < max) chars = chars.concat(Array.from(LONG_NAME_SOURCE));
    return chars.slice(0, max).join('');
  }

  function has(actions, a) {
    return actions.some((x) => x.type === a.type && Object.keys(x).every((k) => (x[k] !== null && typeof x[k] === 'object') || x[k] === a[k]));
  }

  // 1行分を引退まで回して、記録を返す。used は前の行までの名前（重ならないように）
  function runOne(row, index, used) {
    const where = '保存した選手の見本 ' + (index + 1) + '行目';
    for (const k of Object.keys(row)) {
      if (ROW_KEYS.indexOf(k) < 0) throw new Error(where + ' に知らない項目 ' + k + ' があります');
    }
    let state = Dopa.engine.create({ seed: row.seed });
    function apply(action) {
      const r = Dopa.engine.apply(state, action);
      const rejected = r.events.find((e) => e.type === 'rejected');
      if (rejected) throw new Error(where + ' の操作（' + action.type + '）が受け付けられません: ' + rejected.reason);
      state = r.state;
    }
    let name = longName();
    if (!row.longName) {
      let k = 0;
      name = Dopa.engine.suggestName(state, k);
      while (used.indexOf(name) >= 0) {
        k += 1;
        name = Dopa.engine.suggestName(state, k);
      }
    }
    apply({ type: 'chooseMode', mode: row.mode });
    apply({ type: 'createBoxer', name, style: row.style });
    apply({ type: 'next' });
    const fit = Dopa.engine.view(state).choices.find((c) => c.fit);
    if (!fit) throw new Error(where + ' に適性階級がありません');
    apply({ type: 'chooseWeightClass', weightClass: fit.key });
    apply({ type: 'chooseSeniors', ids: [] });
    apply({ type: 'chooseGym', gym: Dopa.engine.view(state).choices[0].key });

    let n = 0;
    while (state.phase !== 'result') {
      if (n >= RUN_MAX) throw new Error(where + ' が ' + RUN_MAX + ' 回の操作で引退しません');
      const actions = Dopa.engine.actions(state);
      let action = null;
      if (state.phase === 'titleChoice') {
        const want = { type: 'titleAction', choice: row.policy === 'moveUp' ? 'moveUp' : row.policy === 'retire' ? 'retire' : 'defend' };
        if (has(actions, want)) action = want;
      } else if (state.phase === 'advice' && row.advice === 'accept') {
        action = { type: 'answer', yes: true };
      }
      if (!action) action = ui.presets.autoAction(state);
      if (!action) throw new Error(where + ' が主ボタンで進めない局面 ' + state.phase + ' に着きました');
      apply(action);
      n += 1;
    }
    const record = Dopa.save.toRecord(state);
    if (!record) throw new Error(where + ' が保存されない引退（' + state.ending + '）になりました。シードを選び直す');
    const created = Date.UTC(CREATED_FROM[0], CREATED_FROM[1], CREATED_FROM[2]) + index * DAY_MS;
    return Object.assign({}, record, { createdAt: created });
  }

  let cache = null;

  function all() {
    if (!cache) {
      const used = [];
      cache = SAVED.map((row, i) => {
        const rec = runOne(row, i, used);
        used.push(rec.name);
        return rec;
      });
    }
    return cache;
  }

  // 先頭から n 人分（省くと全部）。呼ぶたびに新しい複製（画面やエンジンが書き換えても、ほかの見本に響かない）
  function saved(n) {
    const list = all();
    const count = n === undefined || n === null ? list.length : n;
    if (!Number.isInteger(count) || count < 0 || count > list.length) throw new Error('保存した選手の見本は 0〜' + list.length + ' 人です: ' + n);
    return JSON.parse(JSON.stringify(list.slice(0, count)));
  }

  ui.samples = { saved, longName, rows: () => SAVED.map((r) => Object.assign({}, r)) };
})(typeof globalThis !== 'undefined' ? globalThis : this);
