# ドパ拳 状況

更新日時：2026-12-08（M0 の終わり。PO が置いた初版。以後の持ち主は PMO）

いまのマイルストーン：**M0 準備（完了）** → 次は M1 エンジン

## マイルストーン

| # | 中身 | 状態 | タスク |
| --- | --- | --- | --- |
| M0 | 準備 | 完了 | 10 / 10 |
| M1 | エンジン | 未着手 | 0 / 17 |
| M2 | 画面の骨格 | 未着手 | 0 / 8 |
| M3 | 統合と保存 | 未着手 | 0 / 3 |
| M4 | 演出 | 未着手 | 0 / 4 |
| M5 | 調整・QA・リリース | 未着手 | 0 / 3 |

## いまの結果

| 項目 | コマンド | 結果 |
| --- | --- | --- |
| 単体テスト | `node --test tests/` | 39件すべて合格 |
| ビルド | `node tools/build.mjs` | 合格。`dist/index.html` 24.3 KB、`dist/index.test.html` 24.3 KB |
| 静的チェック | `node tools/check.mjs` | 全19項目に合格（禁止語155パターン、傷病名8語） |
| 画面 | `node tools/shot.mjs` | 合格。`boot` を 390x844 と 360x640 で撮影。横スクロールと起動エラーなし |
| バランス | `node tools/sim.mjs` | 未整備（M1 の T-116 で作る） |
| 通しプレイ | `tests/flow/` | 未整備（M3 の T-303 で作る） |

## M0 でできたもの

- 道具：`tools/build.mjs`、`tools/minify.mjs`、`tools/check.mjs`、`tools/shot.mjs`（`tools/build.mjs` 以下4つは dopa-yakyu から移した。`check.mjs` の禁止語はボクシング用に作り直した）
- ソース：`src/index.html`、`src/styles/base.css`、`src/engine/config.js`、`src/ui/boot.js`
- テスト：`tests/index.js`、`tests/helpers/engine.js`、`tests/engine/config.test.js`（26件）、`tests/build/build.test.js`（9件）、`tests/static/check.test.js`（4件）
- 文書：`docs/api.md`、`docs/backlog.md`、`docs/decisions.md`、`docs/status.md`、`docs/qa/log.md`
- 体制：`.claude/agents/`（pm、senior-pm、pmo、dev-engine、dev-ui、qa）、`.claude/settings.json`

## リスクと詰まり

| # | 中身 | 手当て |
| --- | --- | --- |
| R1 | 企画書の数値がすべて仮。とくに劣化（26歳〜）と引退勧告が、1プレイの長さをそのまま決める | M1 の T-117 で、ほかの数値より先に I12（スピン数）と I13（引退年齢）を測って合わせる |
| R2 | 役の確率を dopa-yakyu から借りている。リールが7本で期の数に上限がないので、伸びすぎる見込み | 同じく T-117 で測る。下げる方向で調整する（D-026） |
| R3 | 仕組みが多い（階級7 × ジム5 × 王座3 × モード3） | `sim.mjs` で軸を固定して測る。エンジンは単位ごとにテストを書く |
| R4 | 画面の回帰テスト（e2e）を入れない決定（D-021）なので、見た目の崩れは `tools/shot.mjs` の画像を人が見て判定するしかない | qa が全画面を毎回撮って自分の目で見る。幅320pxも見る |

## 次の一手

M1 エンジン。T-101（乱数と状態の土台）と T-116（`sim.mjs`）を先に作ると、以後のタスクを測りながら進められる。
