'use strict';
// ジムの移籍の話の画面（企画書6節「ジムの移籍」・17節。T-213。M7 の T-729 で作り直した。D-201）。
// プレイ中の画面（360×560 でも1画面に収める）。知らせの画面の形（Dopa.ui.parts.notice。見出し・中身・上の段・いちばん下に主ボタン）。
// 上から：いまの状態 → おすすめ → 残ると／移るとの見込み → 良くなること・悪くなること → ボタン。
//   - 選手の1行：名前と、年齢・季節（view.boxer.label）
//   - 話が来たわけ（view.current.at）。文は config.gymTransfer.reasonLabels の at のキー（ないときは none）。高さ 760 以上だけ
//   - いまの状態：級と戦績（view.career）、総合と7能力の値とランク（view.total・view.abilities）
//   - 見込み：Dopa.engine.forecast(data.state)（docs/api.md 7節 E60）。いまの選手で、残る・移るをそれぞれ引退まで何回も試した結果。
//     重いので小分けに回し（ui.screenBusy）、終わるまでは「…」と進み具合を出す。回しているあいだもボタンは押せる。
//     左がいまのジム、右が誘ってきたジム（種類・名前・ひとこと〔trait〕）。良いほうの値に印（▲）を付ける（色だけに頼らない）
//   - 良くなること・悪くなること：view.current.compare（E59）の better が offer・now の行。値は誘いのジムの値。高さ 700 以上だけ（値は 760 以上）
//   - ボタン：「いまのジムに残る」（主ボタンの場所。いちばん下。answer no）。「移籍する」（上の段、2回押し。parts.confirmGroup。answer yes）。
//     2つは同じ見た目で、見込みが出たら、おすすめのほうだけを赤く塗って「おすすめ」の札を付ける（場所は動かさない）
// 【動き】どちらを押しても game.act で次の画面へ進む。タップなしでは進まない。
//   操作をかけるのは1回だけ（T-226）：一度かけたら、画面が替わるまでもう一度押してもかけない。rejected が返ったら止めを外す
//
// 言葉と数は view・config・forecast から取る（D-059。画面に言葉の表を持たない）。確率・良し悪し・おすすめを画面で計算し直さない（K5）。
// 状態（data）：src/ui/game.js の { state, view, actions, events }。見本は src/ui/presets.js の表から作る。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  const CHUNK_MS = 24; // 見込みを続けて回す長さ（ミリ秒）。これを越えたら手を離す（画面を止めない）
  const SIDES = ['now', 'offer'];

  const now = () => (global.performance || Date).now();

  // 見込みを小分けに回す。each(済んだ回, 全部の回) を区切りごとに呼び、終われば done(見込み)。例外が出たら done(null)。
  // alive() が偽なら（画面が替わった）やめる
  function runForecast(job, each, done, alive) {
    let release;
    ui.screenBusy = new Promise((r) => (release = r));
    function step() {
      let end = !alive();
      try {
        if (!end) {
          const from = now();
          while (!(end = job.run(1)) && now() - from < CHUNK_MS);
          if (end) done(job.view());
          else each(job.done(), job.total);
        }
      } catch (e) {
        // 見込みはおまけ。出せなくても、移るか残るかは決められるようにする
        end = true;
        done(null);
      }
      if (end) release();
      else global.setTimeout(step, 0);
    }
    global.setTimeout(step, 0);
  }

  function render(root, data, ctx) {
    const el = ui.parts.el;
    const label = ui.parts.label;
    const game = ui.game;
    const words = ctx.config.gymTransfer;
    const f = words.forecast;
    const view = data.view;
    const c = view.current || {};
    const says = (t) => [ui.parts.phrases(t, { class: 'phrases-fill' })];
    const len = (s) => '--tr-len:' + (Array.from(s || '').length || 1);

    // ---- いまの状態 ----
    const cell = (key, name, value, rank) =>
      el('div', { class: 'tr-ab' + (key === 'total' ? ' tr-ab-total' : ''), 'data-ability': key }, [
        label(name, { class: 'tr-ab-name', 'data-nowrap': '' }),
        el('span', { class: 'tr-ab-value' }, [
          el('span', { class: 'tr-ab-num', 'data-value': '', text: String(value) }),
          el('span', { class: 'created-rank created-rank-' + rank, 'data-rank': '', text: rank }),
        ]),
      ]);
    const state = el('div', { class: 'tr-state', 'data-state': '' }, [
      el('div', { class: 'tr-career' }, [
        el('span', { 'data-class': view.career.classKey, 'data-nowrap': '', text: view.career.classLabel }),
        el('span', { 'data-record': '', 'data-nowrap': '', text: ui.seniorCard.recordText(view.career.record) }),
      ]),
      el('div', { class: 'tr-abs' }, [cell('total', '総合', view.total, view.totalRank)].concat(view.abilities.map((a) => cell(a.key, a.label, a.value, a.rank)))),
    ]);

    // ---- おすすめ（見込みが出るまでは進み具合） ----
    const adviceLabel = el('strong', { class: 'tr-advice-label', 'data-advice-label': '', 'data-nowrap': '', text: f.running });
    const adviceReason = el('p', { class: 'tr-advice-reason', 'data-advice-reason': '' });
    const advice = el('div', { class: 'tr-advice', 'data-advice': 'running', role: 'status' }, [adviceLabel, adviceReason]);

    // ---- 残ると／移ると ----
    const gyms = { now: c.now || {}, offer: { gym: c.gym, label: c.label, name: c.name, trait: c.trait } };
    const heads = SIDES.map((side) => {
      const g = gyms[side];
      return el('div', { class: 'tr-gym tr-gym-' + (g.gym || ''), 'data-gym': g.gym || '', 'data-side': side }, [
        el('span', { class: 'tr-gym-top' }, [label(f.head[side], { class: 'tr-gym-head', 'data-nowrap': '' }), label(g.label || '', { class: 'tr-kind', 'data-kind': '', 'data-nowrap': '' })]),
        // 名前は入れ物の幅÷文字数まで字を縮める（T-521。省略記号・2行は使わない）
        el('span', { class: 'tr-name-box' }, [el('span', { class: 'tr-name', 'data-gym-name': '', 'data-nowrap': '', style: len(g.name), text: g.name || '' })]),
        el('span', { class: 'tr-trait', 'data-trait': '', 'data-nowrap': '', text: g.trait || '' }),
      ]);
    });
    const table = el('div', { class: 'tr-rows', 'data-forecast': '' });
    const side = (row, key) => {
      const v = row[key];
      const good = row.better === key;
      return el('span', { class: 'tr-side tr-side-' + key + (good ? ' tr-good' : ''), 'data-side': key }, [
        el('span', { class: 'tr-side-text', 'data-nowrap': '', text: (good ? '▲' : '') + v.text }),
        row.kind === 'rate' ? el('span', { class: 'tr-bar', 'aria-hidden': 'true' }, [el('span', { class: 'tr-bar-fill', style: 'width:' + Math.round(v.value * 100) + '%' })]) : null,
      ].filter(Boolean));
    };
    const paintRows = (rows) =>
      table.replaceChildren(
        ...rows.map((r) => el('div', { class: 'tr-row', 'data-row': r.key, 'data-better': r.better || '' }, [side(r, 'now'), label(r.label, { class: 'tr-row-name', 'data-nowrap': '' }), side(r, 'offer')]))
      );
    const waiting = { text: '…', value: 0 };
    paintRows(f.rows.map((r) => ({ key: r.key, label: r.label, kind: r.kind, now: waiting, offer: waiting })));
    const note = el('p', { class: 'tr-note', 'data-forecast-note': '' }, says(f.note.replace('{n}', f.runs)));

    // ---- 良くなること・悪くなること ----
    const heading = words.compare.headings;
    const change = (key) => {
      const rows = (c.compare || []).filter((r) => r.better === key);
      const items = rows.map((r) => el('span', { class: 'tr-item', 'data-change': r.key }, [el('span', { text: r.label }), el('b', { text: r.offer })]));
      return el('div', { class: 'tr-change tr-change-' + key, 'data-changes': key }, [
        label(heading[key], { class: 'tr-change-head', 'data-nowrap': '' }),
        el('div', { class: 'tr-items' }, items.length ? items : [el('span', { class: 'tr-item', text: heading.none })]),
      ]);
    };

    const body = [
      // 誘いの理由は短い1行（高さ 760 以上だけ）
      el('p', { class: 'tr-reason', 'data-reason': c.at || '', 'data-nowrap': '', text: ui.parts.keyLabel(words.reasonLabels, c.at) }),
      state,
      advice,
      el('div', { class: 'tr-table' }, [el('div', { class: 'tr-gyms' }, heads), table, note]),
      el('div', { class: 'tr-changes' }, [change('offer'), change('now')]),
    ];

    // ---- ボタン ----
    const go = game.find(data, (a) => a.type === 'answer' && a.yes === true);
    const stay = game.find(data, (a) => a.type === 'answer' && a.yes === false);
    // 操作をかけるのは1回だけ（画面がもう入れ替わっていたら何もしない。rejected なら止めを外す）。wrap は下で作る
    let done = false;
    let wrap = null;
    function answer(action) {
      if (done || !action || (wrap && !wrap.isConnected)) return;
      done = true;
      const res = game.act(data, action);
      if (!res.ok) done = false;
    }
    const upper = [];
    let move = null;
    if (go) {
      const confirm = el('p', { class: 'tr-confirm-note', 'data-confirm-note': '' }, says('移籍は2回押して決める。残れば何も失わない'));
      move = el('button', { type: 'button', class: 'nt-sub', 'data-action': 'transfer' }, [el('span', { 'data-nowrap': '', text: '移籍する' })]);
      // 2回押しの組。1回目で構えて注意の文を替える（文の欄の高さは変わらない）
      const group = ui.parts.confirmGroup(() => {
        confirm.replaceChildren(...says('もう一度押すと、' + (c.name || '') + 'に移る'));
        confirm.setAttribute('data-armed-text', '');
      });
      group.add(move, () => answer(go), true);
      upper.push(confirm, move);
    }

    const n = ui.parts.notice({
      name: 'transfer',
      title: '移籍の話',
      lead: [
        el('span', { class: 'nt-who', 'data-name': '', text: (view.boxer && view.boxer.name) || '' }),
        el('span', { class: 'nt-where', 'data-age': '', 'data-nowrap': '', text: (view.boxer && view.boxer.label) || '' }),
      ],
      body: body,
      upper: upper,
      primaryText: 'いまのジムに残る',
      primaryAction: 'stay',
    });
    wrap = n.wrap;
    n.primary.addEventListener('click', () => answer(stay));
    root.appendChild(n.wrap);

    // ---- 見込みを出す ----
    const job = Dopa.engine.forecast(data.state);
    if (!job) return;
    const paint = (count, total) => {
      adviceReason.textContent = count + ' / ' + total;
      advice.style.setProperty('--tr-run', (count / total) * 100 + '%');
    };
    paint(0, job.total);
    runForecast(
      job,
      paint,
      (out) => {
        if (!out) {
          advice.setAttribute('data-advice', 'failed');
          adviceLabel.textContent = f.failed;
          adviceReason.textContent = '';
          return;
        }
        advice.setAttribute('data-advice', out.advice.key);
        adviceLabel.textContent = out.advice.label;
        adviceReason.replaceChildren(...says(out.advice.reason));
        note.replaceChildren(...says(out.note));
        paintRows(out.rows);
        const pick = { offer: move, now: n.primary }[out.advice.key];
        if (pick) {
          pick.setAttribute('data-advised', '');
          pick.appendChild(el('span', { class: 'tr-advised', 'data-advised-tag': '', 'data-nowrap': '', text: f.advised }));
        }
      },
      () => wrap.isConnected
    );
  }

  ui.addScreen('transfer', {
    data: ui.presets.defaultFor('transfer'),
    presets: ui.presets.forScreen('transfer'),
    render: render,
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
