'use strict';
// ?sim の画面（企画書18節「?sim で同じコードで数万人分を回し、モード別・階級別・ジム別の王座獲得率を表示する」。T-305）。
// 開発とバランスを見るための隠しの入口。タイトルからは開かない（?sim か ?screen=sim で開く。src/ui/app.js）。
// エンジンの局面のない画面。保存（Dopa.ui.storage・localStorage）に触らない。ゲームやタイトルへ進む道もない。
//
// 中身は docs/api.md 9節「?sim の画面」（D-085 (7)・D-086）：
//   - 人数（モードごと）を COUNTS から選ぶ（既定 DEFAULT_COUNT）。主ボタン「回す」（data-action="run"）で、
//     config.modes の順に各モード Dopa.sim.many({ n, seed0: SEED0, mode, policy: POLICY }) を回す
//   - 固まらないように、CHUNK 人ずつ seed0 をずらして many を呼び（つなげると1回で呼んだのと同じ行になる）、
//     1回ごとに setTimeout で手を離して進み具合を描き直す
//   - 回し終えたら、表を3つ出す：モード別（config.modes の行。M6 は通常・接待の2つ。T-613。と引退の形の割合）、階級別・ジム別（ふつうのモードの行を分けて組ごとに stats。人数0の組は出さない）
//   - 率を画面で計算し直さない。出すのは Dopa.sim.stats の値だけ（%にするのは見せ方。小数1桁）
// 中身の形は Dopa.ui.sim.tables(rowsByMode)（DOM に触らない。node から読める。tests/build/sim.test.js）で作り、render がそれを描く。
// 名前（モード・階級・ジム・王座・引退の形）は config の label から引く（画面に言葉の表を持たない。D-059）。
// 説明の1行・表がないことの1行・引退の形の名前は Dopa.ui.parts.phrases の折れない箱、王座の列の見出しは共通の終わりの字の前の
// 切れ目の箱にする（WebKit・幅320で語の途中で折れない。T-410）。回す前の進み具合の棒は点線の溝（src/styles/sim.css）。
// 人数の候補・既定・シード・方針・小分けの人数は、ゲームの数値ではなく測る道具の設定なので、ここ（Dopa.ui.sim）に置く（D-086・D-087）。
//
// 口（Dopa.ui.sim）
//   COUNTS, DEFAULT_COUNT, PRESET_COUNT, SEED0, POLICY, CHUNK  上の設定
//   tables(rowsByMode) -> { columns, mode, weight, gym }   表の中身（下の説明）
//   format(column, value) -> 文字                            画面に出す文字（率は「34.5%」、人数は「5,000人」、中央値は整数）
//   run(n) -> Promise<rowsByMode>   いまの画面で回す（主ボタンと同じ道。n を省けば選んでいる人数）。e2e が小さい人数で動きを
//                                   確かめる入口（重い計算を e2e で全部回さない。T-305 の完了条件7）。回している途中なら、その Promise を返す
//   current() -> { count, status, done, total, mode, n, rowsByMode }   いまの画面の状態（検査用。status は 'idle' / 'running' / 'done'）
//   data(preset) -> 画面に渡す状態（null は既定、'done' は見本 sim:done）
//
// 見本：既定 sim（回す前。DEFAULT_COUNT を選んでいる。表はない）、sim:done（PRESET_COUNT 人ずつ、SEED0 から回し終えた表。
//   描く前に同じ道〔many を CHUNK ずつ〕で回しておく。開くたびに同じ。K3）。
// 目印（docs/api.md 9節）：人数のボタン data-sim-count="人数"（選んでいるものに aria-pressed="true"）、進み具合 data-sim-progress
//   （data-sim-done・data-sim-total）、画面の状態 .sm の data-sim-state、表 data-sim-table="mode" | "weight" | "gym"、
//   行 data-sim-row="キー"、値 data-sim-cell="列のキー"（data-value に stats の値そのもの）、引退の形の行 data-sim-ending="キー"
//   （値は data-sim-cell="モードのキー"）。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});

  const COUNTS = [1000, 5000, 20000];
  const DEFAULT_COUNT = 5000;
  const PRESET_COUNT = 40; // sim:done の人数（ふつうのモードの 40 人で、階級7つ・ジム5つの組がどれも1人以上になる）
  const SEED0 = 1;
  const POLICY = 'mixed';
  const CHUNK = 20; // 1回の手番で回す人数（1人 3ms ほど。1回 60ms ほどで手を離す）

  function findKey(list, key) {
    for (const x of list || []) if (x.key === key) return x;
    return null;
  }

  // ---- 中身（DOM に触らない） ----

  // 王座の名前（config.career.titles の label）に共通する終わりの字（いまは「王座」）。王座の列の見出しを、その前で折る
  // 切れ目にする（「環太平洋｜王座」。WebKit の「環太平／洋王座」を防ぐ。T-410）。言葉の表は持たず、label から求める
  function titleTail(config) {
    const labels = (config.career.titles || []).map((x) => Array.from(String(x.label)));
    if (labels.length < 2) return '';
    let n = 0;
    for (;;) {
      const ch = labels[0][labels[0].length - 1 - n];
      if (ch === undefined || !labels.every((l) => l.length - 1 - n > 0 && l[l.length - 1 - n] === ch)) break;
      n += 1;
    }
    return n ? labels[0].slice(labels[0].length - n).join('') : '';
  }

  // 表の列（並びは左から）。率の名前は王座の config.career.titles の label。
  // parts は、狭い列で折るときの切れ目（つなげると label）。画面の側の言葉と、王座の名前（共通の終わりの字の前。titleTail）に付ける
  function columns(config) {
    const tail = titleTail(config);
    const t = (key, colKey) => {
      const def = findKey(config.career.titles, key);
      const label = def ? def.label : key;
      const col = { key: colKey, label: label, kind: 'rate' };
      if (tail && label.length > tail.length && label.slice(-tail.length) === tail) col.parts = [label.slice(0, -tail.length), tail];
      return col;
    };
    return [
      { key: 'titleRate', label: '王座獲得率', parts: ['王座', '獲得率'], kind: 'rate' },
      t('domestic', 'domesticRate'),
      t('pacific', 'pacificRate'),
      t('world', 'worldRate'),
      { key: 'spinMedian', label: 'スピン中央値', parts: ['スピン', '中央値'], kind: 'median' },
    ];
  }

  // stats から表の1行。値は stats のまま写す（計算し直さない）
  function rowOf(key, label, stats) {
    return {
      key: key,
      label: label,
      n: stats.n,
      titleRate: stats.titleRate,
      domesticRate: stats.domesticRate,
      pacificRate: stats.pacificRate,
      worldRate: stats.worldRate,
      spinMedian: stats.spinMedian,
    };
  }

  // 行を key(row) で組に分け、order（config の並び）の順に、1人以上の組だけ stats を取る
  function grouped(rows, order, keyOf) {
    const groups = Object.create(null);
    for (const r of rows) {
      const k = keyOf(r);
      (groups[k] = groups[k] || []).push(r);
    }
    const out = [];
    for (const def of order) {
      const list = groups[def.key];
      if (!list || !list.length) continue;
      out.push(rowOf(def.key, def.label, Dopa.sim.stats(list)));
    }
    return out;
  }

  // rowsByMode：{ normal: rows, veryEasy: rows }（Dopa.sim.many の行。キーは config.modes。M6-9）
  function tables(rowsByMode, configArg) {
    const config = configArg || Dopa.config;
    const by = rowsByMode || {};
    const modes = config.modes.filter((m) => by[m.key] && by[m.key].length);
    const statsOf = Object.create(null);
    for (const m of modes) statsOf[m.key] = Dopa.sim.stats(by[m.key]);
    const base = findKey(config.modes, 'normal') || config.modes[0];
    const baseRows = (base && by[base.key]) || [];
    return {
      columns: columns(config),
      mode: {
        key: 'mode',
        title: 'モード別',
        rows: modes.map((m) => rowOf(m.key, m.label, statsOf[m.key])),
        // 引退の形の割合（docs/api.md 7節 E31 の endingRates。名前は config.career.endings の label）
        endings: {
          title: '引退の形の割合',
          modes: modes.map((m) => ({ key: m.key, label: m.label })),
          rows: config.career.endings.map((e) => {
            const rates = {};
            for (const m of modes) rates[m.key] = statsOf[m.key].endingRates[e.key];
            return { key: e.key, label: e.label, rates: rates };
          }),
        },
      },
      weight: { key: 'weight', title: '階級別（' + (base ? base.label : '') + '）', rows: grouped(baseRows, config.weightClasses, (r) => r.weightClass) },
      gym: { key: 'gym', title: 'ジム別（' + (base ? base.label : '') + '）', rows: grouped(baseRows, config.gyms, (r) => r.gym) },
    };
  }

  function comma(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  // 見せ方だけ（値は stats のまま）。kind：'rate'（%・小数1桁）、'count'（人数）、'median'（整数のまま）
  function format(kind, value) {
    if (kind === 'rate') return (Math.round(value * 1000) / 10).toFixed(1) + '%';
    if (kind === 'count') return comma(value) + '人';
    return String(value);
  }

  // ---- 回す（小分け） ----

  // n 人ずつ config.modes の順に回す。each(progress) を1回ごとに呼び、終われば rowsByMode で解決する。
  // alive() が偽になったら（画面が替わった）止めて null で解決する
  function runAll(n, each, alive) {
    const modes = Dopa.config.modes.map((m) => m.key);
    const total = n * modes.length;
    const rowsByMode = {};
    let mi = 0;
    let done = 0;
    return new Promise((resolve, reject) => {
      function step() {
        if (!alive()) return resolve(null);
        try {
          const mode = modes[mi];
          const rows = (rowsByMode[mode] = rowsByMode[mode] || []);
          const k = Math.min(CHUNK, n - rows.length);
          const part = Dopa.sim.many({ n: k, seed0: SEED0 + rows.length, mode: mode, policy: POLICY });
          for (const r of part) rows.push(r);
          done += k;
          if (rows.length >= n) mi += 1;
          each({ done: done, total: total, mode: modes[Math.min(mi, modes.length - 1)] });
          if (mi >= modes.length) return resolve(rowsByMode);
          global.setTimeout(step, 0);
        } catch (e) {
          reject(e);
        }
      }
      global.setTimeout(step, 0);
    });
  }

  // 見本 sim:done の行（同じ道で、手を離さずに回す。開くたびに同じ）
  function runNow(n) {
    const rowsByMode = {};
    for (const m of Dopa.config.modes) {
      const rows = (rowsByMode[m.key] = []);
      while (rows.length < n) {
        const k = Math.min(CHUNK, n - rows.length);
        for (const r of Dopa.sim.many({ n: k, seed0: SEED0 + rows.length, mode: m.key, policy: POLICY })) rows.push(r);
      }
    }
    return rowsByMode;
  }

  // ---- 描く ----

  // いまの画面の状態（render のたびに作り直す）
  let screen = null;

  function render(root, data) {
    const config = Dopa.config;
    const el = ui.parts.el;
    const label = ui.parts.label;
    const d = data || {};
    const st = {
      count: COUNTS.indexOf(d.count) >= 0 ? d.count : DEFAULT_COUNT,
      status: d.rowsByMode ? 'done' : 'idle',
      done: 0,
      total: 0,
      mode: null,
      n: d.rowsByMode ? d.n || 0 : 0,
      rowsByMode: d.rowsByMode || null,
      promise: null,
    };
    if (d.rowsByMode) st.done = st.total = st.n * config.modes.length;
    screen = st;

    const wrap = el('div', { class: 'sm', 'data-sim-state': st.status });

    // 人数のボタン
    const countRow = el('div', { class: 'sm-counts', role: 'group', 'aria-label': '人数（モードごと）' });
    const countButtons = COUNTS.map((n) => {
      const b = el('button', { type: 'button', class: 'sm-count', 'data-sim-count': String(n), 'aria-pressed': 'false' }, [
        el('span', { 'data-nowrap': '', text: format('count', n) }),
      ]);
      b.addEventListener('click', () => {
        if (st.status === 'running' || screen !== st) return;
        st.count = n;
        paintCounts();
      });
      countRow.appendChild(b);
      return b;
    });
    function paintCounts() {
      for (const b of countButtons) {
        const on = Number(b.getAttribute('data-sim-count')) === st.count;
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
        if (st.status === 'running') b.setAttribute('disabled', '');
        else b.removeAttribute('disabled');
      }
    }

    // 進み具合
    const bar = el('span', { class: 'sm-bar-fill' });
    const progressText = el('span', { class: 'sm-progress-text', 'data-sim-progress-text': '' });
    const progress = el('div', { class: 'sm-progress', 'data-sim-progress': '', role: 'status' }, [
      el('span', { class: 'sm-bar', 'aria-hidden': 'true' }, [bar]),
      progressText,
    ]);
    function modeLabel(key) {
      const m = findKey(config.modes, key);
      return m ? m.label : '';
    }
    function paintProgress() {
      progress.setAttribute('data-sim-done', String(st.done));
      progress.setAttribute('data-sim-total', String(st.total));
      bar.style.width = st.total ? (st.done / st.total) * 100 + '%' : '0%';
      if (st.status === 'idle') progressText.textContent = '人数を選んで「回す」を押してください';
      else if (st.status === 'running') progressText.textContent = modeLabel(st.mode) + '　' + comma(st.done) + ' / ' + comma(st.total) + '人';
      else progressText.textContent = 'モードごとに' + format('count', st.n) + 'を回し終えました';
    }

    // 表の入れ物（ここだけが縦に動く）
    const list = el('div', { class: 'sm-list scroll', 'data-sim-list': '' });

    function cellsRow(t, row) {
      const cells = el('div', { class: 'sm-cells' });
      for (const c of t.columns) {
        cells.appendChild(el('span', { class: 'sm-cell', 'data-sim-cell': c.key, 'data-value': String(row[c.key]), 'data-nowrap': '', text: format(c.kind, row[c.key]) }));
      }
      return el('div', { class: 'sm-row', 'data-sim-row': row.key }, [
        el('div', { class: 'sm-row-head' }, [
          label(row.label, { class: 'sm-name', 'data-nowrap': '' }),
          el('span', { class: 'sm-n', 'data-sim-cell': 'n', 'data-value': String(row.n), 'data-nowrap': '', text: format('count', row.n) }),
        ]),
        cells,
      ]);
    }

    function tableBlock(t, part) {
      const head = el('div', { class: 'sm-cols', 'data-sim-cols': '' });
      for (const c of t.columns) {
        // 切れ目のある見出しは、切れ目のところでだけ折る（「王座獲得」「率」のような折れ方をしない）
        const col = c.parts ? el('span', { class: 'sm-col', 'data-label': '', 'data-sim-col': c.key }, c.parts.map((x) => el('span', { class: 'sm-col-part', text: x }))) : label(c.label, { class: 'sm-col', 'data-sim-col': c.key });
        head.appendChild(col);
      }
      const sec = el('section', { class: 'sm-table', 'data-sim-table': part.key, 'data-sim-rows': String(part.rows.length) }, [
        el('h2', { class: 'sm-head', 'data-label': '', 'data-nowrap': '', text: part.title }),
        head,
      ]);
      for (const row of part.rows) sec.appendChild(cellsRow(t, row));
      return sec;
    }

    function endingsBlock(e) {
      const box = el('div', { class: 'sm-endings', 'data-sim-endings': '', style: '--sm-modes:' + e.modes.length });
      const head = el('div', { class: 'sm-end-row sm-end-cols' }, [el('span', { class: 'sm-end-title', 'data-label': '' }, [ui.parts.phrases(e.title)])]);
      for (const m of e.modes) head.appendChild(label(m.label, { class: 'sm-end-col', 'data-sim-col': m.key, 'data-nowrap': '' }));
      box.appendChild(head);
      for (const r of e.rows) {
        // 引退の形の名前は狭い欄で折れるので、折れない箱にする（「プロテストに｜通らなかった」。WebKit の「…通らなかっ／た」を防ぐ。T-410）
        const row = el('div', { class: 'sm-end-row', 'data-sim-ending': r.key }, [el('span', { class: 'sm-end-name', 'data-label': '' }, [ui.parts.phrases(r.label)])]);
        for (const m of e.modes) {
          row.appendChild(el('span', { class: 'sm-cell', 'data-sim-cell': m.key, 'data-value': String(r.rates[m.key]), 'data-nowrap': '', text: format('rate', r.rates[m.key]) }));
        }
        box.appendChild(row);
      }
      return box;
    }

    function paintTables() {
      list.textContent = '';
      if (st.status !== 'done' || !st.rowsByMode) {
        list.appendChild(el('p', { class: 'sm-empty', 'data-sim-empty': '' }, [ui.parts.phrases('表は回し終えると出ます')]));
        return;
      }
      const t = tables(st.rowsByMode, config);
      const modeSec = tableBlock(t, t.mode);
      modeSec.appendChild(endingsBlock(t.mode.endings));
      list.appendChild(modeSec);
      list.appendChild(tableBlock(t, t.weight));
      list.appendChild(tableBlock(t, t.gym));
    }

    // 主ボタン「回す」。回しているあいだも1つのまま（押せない形にして文字を替える）
    const runText = el('span', { 'data-nowrap': '', text: '回す' });
    const runButton = el('button', { type: 'button', class: 'sm-run', 'data-primary': '', 'data-action': 'run' }, [runText]);
    function paintRun() {
      if (st.status === 'running') {
        runButton.setAttribute('disabled', '');
        runButton.setAttribute('aria-disabled', 'true');
        runText.textContent = '回しています';
      } else {
        runButton.removeAttribute('disabled');
        runButton.removeAttribute('aria-disabled');
        runText.textContent = '回す';
      }
    }

    function paint() {
      wrap.setAttribute('data-sim-state', st.status);
      paintCounts();
      paintProgress();
      paintRun();
    }

    st.start = function (nArg) {
      if (st.status === 'running') return st.promise;
      const n = nArg === undefined ? st.count : nArg;
      if (!(Number.isInteger(n) && n > 0)) return Promise.reject(new Error('人数は1以上の整数にしてください: ' + n));
      st.status = 'running';
      st.n = n;
      st.done = 0;
      st.total = n * config.modes.length;
      st.mode = config.modes[0].key;
      st.rowsByMode = null;
      paint();
      paintTables();
      const alive = () => screen === st && wrap.isConnected;
      let release;
      ui.screenBusy = new Promise((r) => (release = r));
      st.promise = runAll(
        n,
        (p) => {
          st.done = p.done;
          st.mode = p.mode;
          if (alive()) paintProgress();
        },
        alive
      ).then(
        (rowsByMode) => {
          release();
          if (!rowsByMode) return null;
          st.status = 'done';
          st.rowsByMode = rowsByMode;
          st.promise = null;
          paint();
          paintTables();
          return rowsByMode;
        },
        (e) => {
          release();
          st.status = 'idle';
          st.promise = null;
          paint();
          paintTables();
          throw e;
        }
      );
      return st.promise;
    };

    runButton.addEventListener('click', () => {
      if (screen !== st || st.status === 'running') return;
      st.start().catch(() => {});
    });

    wrap.appendChild(ui.parts.header('バランス検証', null));
    wrap.appendChild(el('p', { class: 'sm-lead' }, [ui.parts.phrases('モードごとに同じ人数を自動で育てて、結果をまとめます')]));
    wrap.appendChild(el('div', { class: 'sm-pick' }, [label('人数（モードごと）', { class: 'sm-pick-label', 'data-nowrap': '' }), countRow]));
    wrap.appendChild(progress);
    wrap.appendChild(list);
    wrap.appendChild(el('div', { class: 'sm-foot' }, [runButton]));
    paint();
    paintTables();
    root.appendChild(wrap);
  }

  function current() {
    if (!screen) return null;
    return { count: screen.count, status: screen.status, done: screen.done, total: screen.total, mode: screen.mode, n: screen.n, rowsByMode: screen.rowsByMode };
  }

  function run(n) {
    if (!screen || !screen.start) return Promise.reject(new Error('sim の画面が開いていません'));
    return screen.start(n);
  }

  // 画面に渡す状態（既定は preset なし、見本は 'done'）。addScreen の data・presets と同じもの（node のテストも使う）
  function data(preset) {
    if (preset === 'done') return { count: DEFAULT_COUNT, n: PRESET_COUNT, rowsByMode: runNow(PRESET_COUNT) };
    if (preset) throw new Error('sim の見本がありません: ' + preset);
    return { count: DEFAULT_COUNT };
  }

  ui.sim = {
    COUNTS: COUNTS,
    DEFAULT_COUNT: DEFAULT_COUNT,
    PRESET_COUNT: PRESET_COUNT,
    SEED0: SEED0,
    POLICY: POLICY,
    CHUNK: CHUNK,
    tables: tables,
    format: format,
    run: run,
    current: current,
    data: data,
  };

  if (typeof ui.addScreen === 'function') {
    ui.addScreen('sim', {
      data: function () {
        return data(null);
      },
      presets: {
        done: function () {
          return data('done');
        },
      },
      render: render,
    });
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
