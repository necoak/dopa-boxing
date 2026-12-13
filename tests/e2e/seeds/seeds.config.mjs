// シード探しの道具の確かめ（primary.check.mjs）を回すための e2e の設定（T-306。持ち主：e2e）。
// ふだんの npm run e2e（リポジトリの根の e2e.config.mjs。拾うのは *.e2e.mjs）とは別に、npm run e2e の入口から回す：
//   npm run e2e -- --config tests/e2e/seeds/seeds.config.mjs --target chromium-390x844
// 入口（tools/e2e.mjs）がビルドし、利用統計と新しい版の確認を止める。ページの外部への通信は support.mjs の guard が止める。
// e2e は設定のファイルのある所を「プロジェクトの根」にするので、記録（.e2e/）はこのフォルダの下にできる（.gitignore の .e2e/ で外れる）。
// 開くのは根の設定と同じ dist/index.test.html（ここからの相対ではなく、ファイルの場所から組み立てる）
import { fileURLToPath, pathToFileURL } from 'node:url';
import base from '../../../e2e.config.mjs';

const app = { url: pathToFileURL(fileURLToPath(new URL('../../../dist/index.test.html', import.meta.url))).href };

export default {
  ...base,
  tests: '*.check.mjs',
  targets: base.targets.map((t) => ({ ...t, app })),
};
