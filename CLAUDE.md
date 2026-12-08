# ドパ拳 開発ルール

このリポジトリは、スマホ縦画面で遊ぶ育成スロットボクシングゲーム「ドパ拳」を作る。構成は姉妹プロジェクトのドパ球（`necoak/dopa-yakyu`）に合わせる。全エージェントがこのルールに従う。

## 正となる文書

- 仕様：`docs/game-design.md`（変更できるのはPOだけ）
- 開発計画と体制：`docs/dev-plan.md`
- エンジンとUIの約束：`docs/api.md`（変更はPMの承認が必要）
- タスク：`docs/backlog.md`（PMが更新）
- 進捗：`docs/status.md`（PMOが更新）
- 決定記録：`docs/decisions.md`（決定はPO、記入はPM）

長時間の作業では会話が要約されるので、決まったことと進み具合は必ず上のファイルに書く。会話の記憶を当てにしない。

## 言語

報告、ドキュメント、コミットメッセージは日本語で書く。コードの識別子とファイル名は英語。

## 外部通信の禁止

GitHubへの `git push` と `git pull` 以外の外部通信はしない。例外はない。

- `npm install`、`npm ci`、`npx`、`pip install` を使わない。Node.js の標準機能だけで作る
- CDN、Webフォント、外部画像を使わない。フォントは端末のシステムフォント
- WebFetch、WebSearch、MCPサーバー、ブラウザのダウンロードを使わない
- 成果物の中に `http://` や `https://` の参照を入れない（`tools/check.mjs` で検査する）

画面の回帰テスト（e2e）は、ドパ球では D-105 で例外として入れた。ドパ拳では入れない。必要になったらPOがユーザーに確認してから決める。画面の確認は `tools/shot.mjs`（ヘッドレスChrome）で行う。

## 成果物とコマンド

成果物は `dist/index.html` の1枚。サーバーなしで、ファイルを直接開いても動く。

| 目的 | コマンド |
| --- | --- |
| ビルド | `node tools/build.mjs` |
| テスト | `node --test tests/` |
| バランス検証 | `node tools/sim.mjs` |
| 静的チェック | `node tools/check.mjs` |
| 画面のスクリーンショットと自己テスト | `node tools/shot.mjs`（ヘッドレスChrome、`$CHROME_PATH`） |

## ディレクトリの持ち主

自分の持ち場以外のファイルは書き換えない。必要ならPMに頼む。ツールが生成するもの（`dist/` と `docs/qa/shots/`）は持ち場の対象外で、誰がツールを動かして更新してもよい。

| パス | 持ち主 |
| --- | --- |
| `src/engine/`、`tests/engine/`、`tests/index.js`、`tools/sim.mjs` | dev-engine |
| `src/ui/`、`src/styles/`、`src/index.html`、`tools/build.mjs`、`tools/minify.mjs`、`tools/shot.mjs`、`tests/build/` | dev-ui |
| `tests/flow/`、`tests/static/`、`tools/check.mjs`、`docs/qa/` | qa |
| `docs/backlog.md`、`docs/decisions.md`、`docs/api.md` | pm |
| `docs/status.md` | pmo |
| `docs/game-design.md`、`docs/dev-plan.md`、`CLAUDE.md` | PO（メインセッション） |

## コードの決まり

- ゲームの数値はすべて `src/engine/config.js` に置く。コードに数値を直書きしない
- エンジンは画面に依存しない純粋な関数にする。乱数はシード付きにして、同じシードなら同じ結果にする
- UIはゲームのルールを持たない。エンジンの状態とイベントを描くだけ
- localStorage の読み書きは必ず try/catch で包み、使えなくても遊べるようにする
- 実在のジム名、実在のボクサー名、実在の団体名（世界の4団体や国内の統括団体など）、実在の興行名、既存のボクシングゲームの能力名を使わない。王座名・大会名・ジム名・対戦相手名はすべて架空にする
- 階級名（フライ級など）とパンチの名前（ジャブなど）は競技の一般名詞なので使ってよい
- 怪我は「ドクターストップ」と出し、具体的な傷病名を画面に出さない

## Git

- 作業ブランチは `claude/great-galileo-1pf6y6`
- コミットするのはPMだけ。QAの合格後に、タスク単位でコミットする（例：`T-102: 練習のスロットと成長を実装`）
- push するのはPOだけ。マイルストーンを受け入れたときに行う
- `gh` は認証されていない。PRは作らず、push後に `https://github.com/necoak/dopa-boxing/compare/claude/great-galileo-1pf6y6` を報告する
