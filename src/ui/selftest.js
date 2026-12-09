'use strict';
// 画面内の自己テスト（T-208）。?selftest で走り、結果を <pre id="selftest-result"> に書く（docs/api.md 9節）。
// 本番の1枚には入らない（tools/build.mjs が selftest*.js を外す）。
// 全画面と全部の見本を、いまの画面の大きさで描いて、次を確かめる。
// - 横にはみ出さない（企画書：幅320pxでも崩さない）
// - 文字は最小12px（企画書 U6）
// - いちばん下のボタンは主ボタン（企画書 V1）
// - 練習の画面は、高さ560px以上ならスクロールなしで収まる（企画書「画面構成・UI」）
// あわせて、操作の流れ（1期＝1タップ、戻る、2回押し）を確かめる。

(function (global) {
  const Dopa = (global.Dopa = global.Dopa || {});
  const ui = (Dopa.ui = Dopa.ui || {});
  const doc = global.document;
  const session = ui.session;

  const MIN_FONT = 12;
  const PLAY_FIT_HEIGHT = 560;

  function app() {
    return doc.getElementById('app');
  }

  // 押せるボタン（inert の中と、見えないものを除く）
  function liveButtons() {
    return Array.from(app().querySelectorAll('button')).filter((b) => !b.closest('[inert]') && b.getClientRects().length > 0);
  }

  function measure(label) {
    const problems = [];
    const root = app();
    const vw = global.innerWidth;
    const html = doc.documentElement;
    if (html.scrollWidth > vw) problems.push('横スクロール ' + html.scrollWidth + '>' + vw);
    for (const el of root.querySelectorAll('*')) {
      if (el.closest('[inert]')) continue;
      const rect = el.getBoundingClientRect();
      if (!rect.width && !rect.height) continue;
      if (rect.right > vw + 0.5 || rect.left < -0.5) {
        problems.push('はみ出し <' + el.tagName.toLowerCase() + ' class="' + el.className + '"> ' + Math.round(rect.left) + '〜' + Math.round(rect.right));
        if (problems.length > 5) break;
      }
      const hasText = Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent.trim());
      if (hasText) {
        const size = parseFloat(global.getComputedStyle(el).fontSize);
        if (size < MIN_FONT) problems.push('文字が小さい ' + size + 'px「' + el.textContent.trim().slice(0, 12) + '」');
      }
    }
    const buttons = liveButtons();
    if (buttons.length) {
      let bottom = buttons[0];
      for (const b of buttons) if (b.getBoundingClientRect().bottom >= bottom.getBoundingClientRect().bottom) bottom = b;
      if (!bottom.classList.contains('btn-primary')) problems.push('いちばん下が主ボタンでない「' + bottom.textContent.trim().slice(0, 12) + '」');
    }
    const screen = ui.currentScreen();
    const def = ui.screenDef(screen);
    if ((screen === 'play' || (def && def.sheet)) && global.innerHeight >= PLAY_FIT_HEIGHT) {
      const target = def && def.sheet ? root.querySelector('.sheet') : html;
      if (def && def.sheet) {
        const r = target.getBoundingClientRect();
        if (r.top < -0.5 || r.bottom > global.innerHeight + 0.5) problems.push('知らせが画面に収まらない ' + Math.round(r.top) + '〜' + Math.round(r.bottom));
      } else if (html.scrollHeight > global.innerHeight) {
        problems.push('練習の画面が縦に収まらない ' + html.scrollHeight + '>' + global.innerHeight);
      }
    }
    return { name: '画面 ' + label, ok: problems.length === 0, detail: problems.join(' / ') || null };
  }

  function click(action) {
    const b = liveButtons().find((x) => x.getAttribute('data-action') === action);
    if (!b) return false;
    b.click();
    return true;
  }

  function check(name, fn) {
    try {
      const detail = fn();
      return { name, ok: detail === true || detail === undefined, detail: detail === true || detail === undefined ? null : String(detail) };
    } catch (e) {
      return { name, ok: false, detail: String(e && e.stack ? e.stack : e) };
    }
  }

  ui.runSelfTest = function () {
    const items = [];
    const savedSession = { saved: session.saved, last: session.last };

    // 1. 全画面と全部の見本を描いて測る
    const targets = ui.listScreens().map((s) => ({ screen: s, preset: null })).concat(ui.listPresets());
    for (const t of targets) {
      const label = t.screen + (t.preset ? ':' + t.preset : '');
      try {
        if (!ui.preview(t.screen, t.preset)) {
          items.push({ name: '画面 ' + label, ok: false, detail: '見本が作れない' });
          continue;
        }
        ui.render();
        if (app().getAttribute('data-screen') !== t.screen) {
          items.push({ name: '画面 ' + label, ok: false, detail: '出た画面が ' + app().getAttribute('data-screen') });
          continue;
        }
        items.push(measure(label));
      } catch (e) {
        items.push({ name: '画面 ' + label, ok: false, detail: String(e && e.stack ? e.stack : e) });
      }
    }

    // 2. 1期＝1タップ（企画書 V2）：主ボタン1回で期が1つ進むか、止まる知らせに入る
    items.push(
      check('1期＝1タップ', () => {
        ui.preview('play', 'start');
        ui.render();
        for (let i = 0; i < 8; i += 1) {
          const before = session.state.term;
          if (session.state.phase !== 'term') return '練習の画面でない: ' + session.state.phase;
          if (!click('spin')) return '主ボタンがない';
          const st = session.state;
          if (st.phase === 'term' && st.term !== before + 1) return '期が ' + before + ' → ' + st.term;
          if (st.phase !== 'term' && st.term !== before + 1 && st.phase !== 'result') return '止まり方がおかしい: ' + st.phase;
          // 止まる知らせは主ボタン1回で閉じる
          let guard = 0;
          while (session.state.phase !== 'term' && session.state.phase !== 'result' && guard < 10) {
            const prim = liveButtons().filter((b) => b.classList.contains('btn-primary')).pop();
            if (!prim) return '知らせに主ボタンがない: ' + session.state.phase;
            prim.click();
            guard += 1;
          }
          if (session.state.phase === 'result') return true;
        }
        return true;
      })
    );

    // 3. 戻る（企画書「始めるまでの『戻る』」）：抽選の結果 → 戻る → 選手作成 → 戻る → モード選択
    items.push(
      check('戻る', () => {
        ui.preview('created', null);
        ui.render();
        if (!click('back')) return '戻るがない';
        if (session.state.phase !== 'create') return '戻った先が ' + session.state.phase;
        if (!click('back')) return '2回目の戻るがない';
        if (session.state.phase !== 'mode') return '戻った先が ' + session.state.phase;
        return true;
      })
    );

    // 4. 取り返せない選択は2回押し（企画書 V1）
    items.push(
      check('引退勧告の引退は2回押し', () => {
        ui.preview('advice', null);
        ui.render();
        click('answer-yes');
        if (session.state.phase !== 'advice') return '1回で引退した';
        click('answer-yes');
        if (session.state.phase !== 'result') return '2回押しても引退しない: ' + session.state.phase;
        return true;
      })
    );

    // 5. 引退したら名鑑に入る（ドクターストップ以外。M2 はメモリの中）
    items.push(
      check('引退した選手が名鑑に入る', () => {
        session.saved = [];
        session.savedIds = {};
        ui.preview('advice', null);
        ui.render();
        click('answer-yes');
        click('answer-yes');
        if (session.saved.length !== 1) return '名鑑の人数 ' + session.saved.length;
        return true;
      })
    );

    // 6. 知らない ?screen= は data-screen-unknown
    items.push(
      check('知らない画面の名前', () => {
        ui.open('noSuchScreen', null);
        if (app().getAttribute('data-screen-unknown') !== 'noSuchScreen') return 'data-screen-unknown が立たない';
        return true;
      })
    );

    session.saved = savedSession.saved;
    session.last = savedSession.last;
    const failed = items.filter((i) => !i.ok).length;
    return { passed: items.length - failed, failed, items };
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
