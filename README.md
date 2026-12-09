# ドパ拳

スマホ縦画面で遊ぶ、育成スロットボクシングゲーム。企画書は `docs/game-design.md`。

成果物は `dist/index.html` の1枚で、サーバーも外部通信もなしで動く。

## 開発

Claude Code のクラウドセッションで、マルチエージェントのチーム（PO・PM・シニアPM・PMO・dev-engine・dev-ui・qa・e2e）が作る。

| 知りたいこと | 読むもの |
| --- | --- |
| いまどこまで進んでいるか | `docs/status.md` |
| 全員が守るルール | `CLAUDE.md` |
| 体制、進め方、クラウド環境の設定、次のセッションの始め方 | `docs/dev-plan.md`（3節・9節・11節） |
| タスクと割り当て表 | `docs/backlog.md` |
| 決めたこと | `docs/decisions.md` |

```
node tools/gate.mjs          # 全ゲート（ビルド・テスト・静的チェック・画面・バランス）を1つの表に
node tools/gate.mjs --quick  # バランス（数分）を省く
```
