'use strict';
// 王座を獲ったあとの選択の画面（T-214。企画書12節「防衛と、王座を獲ったあとの選択」、17節「画面一覧」・V1）。
// プレイ中の画面（360×560 にも1画面で収める）。局面 titleChoice（docs/api.md 4節）。上の行は見出しだけ（「戻る」はない）。
//
// - いまの王座：王座名（階級名つき。ui.notice.titleName で config から引く）、防衛の回数（view.career.defenses）、年齢（view.boxer.label）
// - 勝率の目安（完了条件2。E1）：選択肢 defend の chance・strength（次の防衛戦）と、moveUp の chance・strength（上の王座戦）を
//   並べて出す。%は表示のために整数へ丸めるだけ（画面で計算しない。K5）。上の王座がなければ（世界王者）防衛戦だけ
// - ボタン（完了条件1）：出すのは view.choices にある選択肢だけ（actions にもあるものだけ）。
//   上の段：「返上して上の王座へ」（2回押し）、「階級を変える」（1回押し。次の画面 classchange でやめられる）、「勇退する」（2回押し）。
//   いちばん下：「防衛戦に出る」（主ボタン）。2回押しは、1つを確かめの見た目にすると、ほかの確かめは元に戻す
// - 【動き】（完了条件3）：どの操作も titleAction を送り、進行（src/ui/game.js）が返った phase で画面を選ぶ。
//   防衛 → 次の期（practice）。返上して上へ → 次の期（practice。その期が王座戦）。階級を変える → classchange。
//   勇退 → result（結果カードの前に勇退の画面 honor。T-215）
// - 見本 titlechoice:confirm は「勇退する」を1回押した見た目（進行の game.titleArmed に 'retire'。画面だけの状態）

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  const TEXT = {
    head: '王者の選択',
    defenses: (n) => '防衛 ' + n + '回',
    defendHead: '次の防衛戦',
    upHead: (title) => title + '戦',
    rival: '相手',
    chance: '勝率の目安',
    percent: (p) => p + '%',
    under: '1%未満',
    keep: '返上しても、最高位と防衛の記録は残ります',
    moveUp: '返上して上の王座へ',
    moveUpArmed: 'もう一度押すと返上して挑む',
    changeClass: '階級を変える',
    retire: '勇退する',
    retireArmed: 'もう一度押すと勇退',
    defend: '防衛戦に出る',
  };

  // 目安の%（表示のためだけに整数へ丸める。0 より大きく 1% に届かないときは「1%未満」）
  function pct(v) {
    const n = Math.round((v || 0) * 100);
    if (n === 0 && v > 0) return TEXT.under;
    return TEXT.percent(n);
  }

  function choiceOf(view, key) {
    return (view.choices || []).filter((c) => c && c.key === key)[0] || null;
  }

  // 勝率の目安の箱（{ key, head, strength, chance } の並び。defend と、あれば moveUp）
  function odds(config, view) {
    const out = [];
    const d = choiceOf(view, 'defend');
    if (d) out.push({ key: 'defend', head: TEXT.defendHead, strength: d.strength, chance: d.chance });
    const up = choiceOf(view, 'moveUp');
    if (up) {
      const t = ui.notice.find((config.career || {}).titles, up.title);
      out.push({ key: 'moveUp', head: TEXT.upHead(t ? t.label : String(up.title)), strength: up.strength, chance: up.chance });
    }
    return out;
  }

  ui.titlechoiceText = { TEXT, pct, odds, choiceOf };

  function beltCard(P, config, view) {
    const career = view.career || {};
    const box = P.el('div', 'tc-belt');
    const name = P.el('p', 'tc-belt-name', ui.notice.titleName(config, view.boxer.weightClass, career.title));
    name.setAttribute('data-title-name', '');
    name.setAttribute('data-label', '');
    name.setAttribute('data-nowrap', '');
    box.appendChild(name);
    const sub = P.el('p', 'tc-belt-sub');
    const def = P.el('span', 'tc-defenses', TEXT.defenses(career.defenses || 0));
    def.setAttribute('data-defenses', String(career.defenses || 0));
    def.setAttribute('data-nowrap', '');
    sub.appendChild(def);
    const age = P.el('span', 'tc-age', view.boxer.label);
    age.setAttribute('data-nowrap', '');
    sub.appendChild(age);
    box.appendChild(sub);
    return box;
  }

  function oddsRow(P, list) {
    const row = P.el('div', 'tc-odds');
    list.forEach((o) => {
      const box = P.el('div', 'tc-odd tc-odd-' + o.key);
      box.setAttribute('data-odds', o.key);
      const head = P.el('p', 'tc-odd-head', o.head);
      head.setAttribute('data-label', '');
      head.setAttribute('data-nowrap', '');
      box.appendChild(head);
      const rival = P.el('p', 'tc-odd-rival');
      rival.setAttribute('data-nowrap', '');
      rival.appendChild(P.el('span', 'tc-odd-k', TEXT.rival));
      const st = P.el('span', 'tc-odd-strength', o.strength);
      st.setAttribute('data-strength', '');
      rival.appendChild(st);
      box.appendChild(rival);
      const ch = P.el('p', 'tc-odd-chance');
      ch.setAttribute('data-nowrap', '');
      ch.appendChild(P.el('span', 'tc-odd-k', TEXT.chance));
      const v = P.el('span', 'tc-odd-pct', pct(o.chance));
      v.setAttribute('data-chance', '');
      ch.appendChild(v);
      box.appendChild(ch);
      row.appendChild(box);
    });
    return row;
  }

  // 2回押しのボタンのうち、1つを確かめの見た目にしたら、ほかを元に戻す
  function disarmOthers(page, keep) {
    page.querySelectorAll('[data-confirm][data-armed]').forEach((b) => {
      if (b === keep) return;
      b.removeAttribute('data-armed');
      b.textContent = b.getAttribute('data-text');
    });
  }

  function render(root, ctx) {
    const P = ui.parts;
    const game = ctx.game;
    const config = ctx.config;
    if (!game) throw new Error('進行（Dopa.ui.game）が読めていません');
    game.ensure();
    const view = game.view();
    if (view.phase !== 'titleChoice') throw new Error('王座を獲ったあとの選択の局面ではありません: ' + view.phase);

    const page = P.el('div', 'screen titlechoice');
    page.appendChild(P.topRow(TEXT.head, null));
    page.appendChild(beltCard(P, config, view));
    page.appendChild(oddsRow(P, odds(config, view)));
    if (choiceOf(view, 'moveUp') || choiceOf(view, 'changeClass')) {
      const n = P.el('p', 'tc-note', TEXT.keep);
      n.setAttribute('data-note', 'keep');
      n.setAttribute('data-nowrap', '');
      page.appendChild(n);
    }
    page.appendChild(P.el('div', 'screen-fill'));

    const can = (key) => !!choiceOf(view, key) && !!game.find({ type: 'titleAction', choice: key });
    const send = (key) => game.send({ type: 'titleAction', choice: key });

    function confirm(key, text, armedText) {
      const b = P.confirmButton('btn-sub tc-btn tc-' + key, text, armedText, () => send(key));
      b.setAttribute('data-action', key);
      b.setAttribute('data-label', '');
      b.setAttribute('data-text', text);
      b.addEventListener('click', () => {
        if (b.hasAttribute('data-armed')) disarmOthers(page, b);
      });
      if (game.titleArmed === key) {
        b.setAttribute('data-armed', '');
        b.textContent = armedText;
      }
      return b;
    }

    if (can('moveUp')) page.appendChild(confirm('moveUp', TEXT.moveUp, TEXT.moveUpArmed));
    if (can('changeClass')) {
      const b = P.button('btn-sub tc-btn tc-changeClass', TEXT.changeClass, () => send('changeClass'));
      b.setAttribute('data-action', 'changeClass');
      b.setAttribute('data-label', '');
      page.appendChild(b);
    }
    if (can('retire')) page.appendChild(confirm('retire', TEXT.retire, TEXT.retireArmed));

    const defend = P.button('btn-primary tc-defend', TEXT.defend, () => send('defend'));
    defend.setAttribute('data-primary', '');
    defend.setAttribute('data-action', 'defend');
    defend.setAttribute('data-label', '');
    page.appendChild(defend);

    root.appendChild(page);
  }

  ui.registerScreen('titlechoice', { render, presets: ui.presets ? ui.presets.names('titlechoice') : [] });
})(typeof globalThis !== 'undefined' ? globalThis : this);
