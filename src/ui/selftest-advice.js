'use strict';
// 引退勧告の画面だけの自己テスト（T-214）。検査用の1枚（dist/index.test.html）にだけ入る。
// 全画面に共通の項目は src/ui/selftest.js、登録口は src/ui/testapi.js。
// 正は view（Dopa.ui.game.current() の data.view。view.current）と config。画面がそれをそのまま出しているかを見る。
// DOM を書き換える確かめ（ボタンを押すなど）はしない（撮る画像が変わるため。押したときの動きは e2e が確かめる）。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = Dopa.ui,
    text = ui.textOf,
    findKey = ui.findKey;

  const dataOf = () => ui.phaseData('advice', true);

  // トレーナーのせりふ：ジムの種類（view.gym.key）の言い方、ふつうの勧告か王者への勧告か。数と内部の点数の言葉を入れない。
  // 言い切り（view.current.hopeless）。勧める理由は config.career.advice.conditions の note（王者への勧告は view.current.note）
  ui.registerSelfTest('引退勧告：せりふ・言い切り・理由が view と config のとおり', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const c = data.view.current;
    const speaker = ctx.root.querySelector('[data-speaker]');
    if (!speaker || speaker.getAttribute('data-speaker') !== data.view.gym.key) return '話す人の目印が view.gym.key と違います';
    if (!text(speaker.querySelector('[data-label]'))) return '話す人が空です';
    if (text(speaker.querySelector('[data-gym-name]')) !== data.view.gym.name) return 'ジムの名前が view.gym.name と違います';
    const line = ctx.root.querySelector('[data-line]');
    if (!line || line.getAttribute('data-line') !== (c.champion ? 'champion' : 'normal')) return 'せりふの種類が view.current.champion と違います';
    const said = text(line);
    if (said.length < 4) return 'せりふが空です';
    if (/[0-9０-９%％]/.test(said)) return 'せりふに数があります：' + said;
    for (const w of ['ライン', '試合力', '評価']) if (text(ctx.root.querySelector('#app')).indexOf(w) >= 0) return '「' + w + '」が出ています';
    const hopeless = ctx.root.querySelector('[data-hopeless]');
    if (!!hopeless !== !!c.hopeless) return '言い切りの有無が view.current.hopeless と違います';
    if (hopeless && text(hopeless).indexOf('もう挑戦の声はかからない') < 0) return '言い切りの文が「' + text(hopeless) + '」';
    const rows = ctx.root.querySelectorAll('[data-reason]');
    const want = c.champion ? [c.note] : (c.reasons || []).map((k) => (findKey(Dopa.config.career.advice.conditions, k) || {}).note);
    if (rows.length !== want.length) return '理由が ' + rows.length + '行（view から ' + want.length + '行）';
    for (let i = 0; i < want.length; i++) {
      if (!c.champion && rows[i].getAttribute('data-reason') !== c.reasons[i]) return '理由の並びが view.current.reasons と違います';
      if (text(rows[i].querySelector('[data-reason-text]')) !== want[i]) return '理由の文が config（view）と違います：' + text(rows[i]);
    }
    return { ok: true, detail: said.slice(0, 16) + '…・理由' + rows.length + '行' + (hopeless ? '・言い切り' : '') };
  }, { screen: 'advice' });

  // 項目の表：続けた場合の見込み（王者への勧告では出さず、受けたら勇退）、断った回数、断ったときの練習（今回断るとジムを
  // 離れるときは「次に断ると」）、王者への勧告は「断っても ジムは離れない」
  ui.registerSelfTest('引退勧告：見込み・断った回数・断ったときの影響が view.current のとおり', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const c = data.view.current;
    const chance = ctx.root.querySelector('[data-chance]');
    if (c.champion) {
      if (chance) return '王者への勧告に見込みの%があります';
      const acc = ctx.root.querySelector('[data-accept-ending]');
      const action = ui.game.find(data, (a) => a.type === 'answer' && a.yes === true);
      const after = action && ui.game.preview(data, action);
      const ending = after && findKey(Dopa.config.career.endings, after.ending);
      if (!acc || !ending || acc.getAttribute('data-accept-ending') !== ending.key || text(acc).indexOf(ending.label) !== 0) return '受けたときの引退の形が、試しに受けた先の view.ending と違います';
    } else {
      if (!chance || chance.getAttribute('data-chance') !== String(c.chance)) return '見込みが view.current.chance と違います';
      // T-611：1割刻みの言い方（E46 の current.chanceText）。%は出さない
      const shown = text(chance).replace(/^目安\s*/, '');
      if (!c.chanceText || shown !== c.chanceText || chance.getAttribute('data-chance-text') !== c.chanceText) return '見込みが「' + text(chance) + '」（view.current.chanceText は ' + c.chanceText + '）';
      if (/%/.test(shown)) return '見込みに%が出ています';
    }
    const ref = ctx.root.querySelector('[data-refusals]');
    if (!ref || ref.getAttribute('data-refusals') !== String(c.refusals) || text(ref).indexOf(c.refusals + '回') !== 0) return '断った回数が view.current.refusals と違います';
    if (!c.champion && text(ref).indexOf(Dopa.config.career.advice.maxRefusals + '回まで') < 0) return '断れる回数（config.career.advice.maxRefusals）がありません';
    const leaves = ctx.root.querySelector('[data-leaves="yes"]');
    if (!!leaves !== !!c.leavesIfRefused) return '「次に断ると」の有無が view.current.leavesIfRefused と違います';
    const trust = ctx.root.querySelector('[data-trust-rate]');
    if (c.leavesIfRefused) {
      if (trust) return 'ジムを離れるのに、断ったときの練習の行があります';
    } else if (!trust || trust.getAttribute('data-trust-rate') !== String(c.trustRateIfRefused) || text(trust).indexOf(String(c.trustRateIfRefused)) < 0) {
      return '断ったときの練習が view.current.trustRateIfRefused と違います';
    }
    const stays = ctx.root.querySelector('[data-leaves="no"]');
    if (!!stays !== !!c.champion) return '「断っても ジムは離れない」の有無が王者への勧告と合いません';
    return { ok: true, detail: (chance ? text(chance) : text(ctx.root.querySelector('[data-accept-ending]'))) + '・' + text(ref) + '・' + (leaves ? text(leaves) : text(trust)) };
  }, { screen: 'advice' });

  // ピンチの強調（T-515b。D-138 (c)）：高さ 700 以上では、勧める理由の行と、断ったときの影響の行（断った回数・断ったときの練習・
  // 次に断ると）が地の色を持つ（練習の帯の赤と同じ系統）。それより低い画面では地の色がない（見た目を変えない）。
  // 「断っても ジムは離れない」は強調しない
  ui.registerSelfTest('引退勧告：高さ700以上だけ、勧める理由と断ったときの影響をピンチの見た目に（T-515b）', function (ctx) {
    const tall = window.innerHeight >= ui.verticalGapFrom;
    const painted = (node) => !/^(transparent|rgba\(0, 0, 0, 0\))$/.test(getComputedStyle(node).backgroundColor);
    const rows = Array.from(ctx.root.querySelectorAll('[data-reason]'));
    for (const key of ['data-refusals', 'data-trust-rate', 'data-leaves="yes"', 'data-leaves="no"']) {
      const v = ctx.root.querySelector('[' + key + ']');
      if (!v) continue;
      const row = v.closest('.nt-fact');
      if (row.classList.contains('ad-fact-refuse') !== (key !== 'data-leaves="no"')) return key + ' の行の強調の印が違います';
      rows.push(row);
    }
    if (!rows.length) return '理由と影響の行がありません';
    for (const row of rows) {
      const want = tall && !row.querySelector('[data-leaves="no"]');
      if (painted(row) !== want) return text(row).slice(0, 12) + ' の地の色が' + (want ? 'ありません' : 'あります') + '（高さ ' + window.innerHeight + '）';
    }
    return { ok: true, detail: tall ? '強調 ' + rows.length + '行' : '高さ 700 未満で強調しない' };
  }, { screen: 'advice' });

  // ボタン：「断って続ける」（answer no）が主ボタンでいちばん下（今回断るとジムを離れるときは「断ってジムを離れる」）、
  // 「引退する」（answer yes）は2回押しで上の段
  ui.registerSelfTest('引退勧告：断るが主ボタンでいちばん下、引退するは上の段で2回押し', function (ctx) {
    const data = dataOf();
    if (!data) return '画面の状態が読めません';
    const c = data.view.current;
    const has = (yes) => data.actions.some((a) => a.type === 'answer' && a.yes === yes);
    if (!has(true) || !has(false)) return 'actions に answer の yes・no がありません';
    const primary = ui.primaryOne(ctx.root);
    if (typeof primary === 'string') return primary;
    const p = primary[0];
    const wantText = c.leavesIfRefused ? '断ってジムを離れる' : '断って続ける';
    if (p.getAttribute('data-action') !== 'refuse' || text(p) !== wantText) return '主ボタンが「' + text(p) + '」（狙いは ' + wantText + '）';
    const retire = ctx.root.querySelector('[data-action="retire"]');
    if (!retire) return '引退するがありません';
    if (!retire.hasAttribute('data-confirm')) return '引退するが2回押しではありません';
    if (retire.hasAttribute('data-primary')) return '引退するが主ボタンです';
    if (!retire.closest('[data-upper]')) return '引退するが上の段にありません';
    if (!ctx.root.querySelector('[data-accept-note]')) return '2回押しの注意の文がありません';
    if (ctx.root.querySelector('[data-action="back"]')) return '戻るがあります';
    const below = ui.belowProblem(ctx.root, p, '主ボタン');
    if (below) return below;
    return { ok: true, detail: '主ボタン「' + text(p) + '」・上の段「' + text(retire) + '」' };
  }, { screen: 'advice' });
})(globalThis);
