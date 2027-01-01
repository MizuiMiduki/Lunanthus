# Changelog

## 1.12.0

- ライセンスを MIT License から Mozilla Public License 2.0（MPL-2.0）へ変更

## 1.11.0

- `lunanthus/spa/router-core.mjs`: パス正規化・動的ルート解決・多言語テキスト解決などの純粋ロジックを分離し単体テストを追加
- `lunanthus/router.js`: ルーター本体を jQuery 非依存化（ページ側での jQuery 利用互換は維持）し、外部 `target="_blank"` リンクへの `rel="noopener noreferrer"` 自動補完を追加
- `lunanthus/spa/generate-rss.mjs`: RSS 2.0 フィード生成スクリプト（`npm run rss`）を追加

## 1.10.0

- `lunanthus/spa/spa.js`: `getParams()`, `getQueryParams()`, `setQueryParams()`, `onNavigated()`, `onLocaleChanged()` を追加
- `lunanthus/router.js`: ルート定義の `redirect` オプションに対応
- `lunanthus/spa/prerender.mjs`: カスタム 404 ルート（`*`）がある場合に `dist/404.html` を生成
- `lunanthus/pwa/sw.js`: オフライン起動用の App Shell プリキャッシュと `lunanthus:sw-updated` イベントを追加

## 1.9.0

- `lunanthus/router.js`: ホバー／タッチ時 HTML プリフェッチ、遷移中の `aria-busy="true"`、`popstate` 時のスクロール位置復元を追加
- `lunanthus/spa/route-utils.mjs`: 動的ルート（`:param`）の `paths` 展開に `sitemap` / `prerender` / `llms` / `indexnow` を対応
- `lunanthus/spa/doctor.mjs`: 設定・整合性診断コマンド（`npm run doctor`）を追加
- `lunanthus/about/lunanthus_update.sh`: `--check` オプションと更新前後バージョン表示を追加

## 1.8.0

- `lunanthus/router.js`: ページ内アンカー（`#id`）スクロール、アクティブリンクの `aria-current="page"` 自動付与、View Transitions API、HTML 取得失敗時のフォールバック表示、`data-lunanthus-include` 共通パーツ読み込みを追加
- `lunanthus/spa/bump-version.mjs`: バージョン一括更新スクリプト（`npm run version:bump`）を追加

## 1.7.0

- `lunanthus/spa/dev-server.mjs`: Node 標準の SPA 対応ローカル開発サーバー（`npm run dev`）を追加
- `lunanthus/spa/new-page.mjs`: ページひな形生成スクリプト（`npm run new-page`）を追加
- `lunanthus/router.js`: 動的ルートパラメータ（`:param`）と画面遷移時のフォーカス管理を追加
- `tests/lunanthus.test.mjs`: `node:test` によるテストスイート（`npm test`）を追加し CI に組み込み

## 1.6.2

- `lunanthus/router.js`: 動的スクリプト・HTML 挿入をネイティブ DOM 操作に変更し jQuery 同期 XHR 警告を解消、バージョンベースキャッシュバスターに変更
- `.htaccess`: セキュリティヘッダ（HSTS / XFO / nosniff / Referrer-Policy）と `/.well-known/` 除外ルールを追加

## 1.6.0

- `lunanthus/spa/i18n.js`: 軽量多言語化モジュールを追加
- `lunanthus/router.js`: カスタム 404（`*`）、多言語タイトル、SEO メタ・OGP・canonical・JSON-LD・`hreflang` 自動更新を追加
- `lunanthus/spa/generate-sitemap.mjs` / `prerender.mjs` / `generate-llms.mjs` / `indexnow.mjs`、`robots.txt`、`llms.txt`、`AGENTS.md` を追加

## 1.5.0

- Wappalyzer 検出用に `window.Lunanthus` と `<meta name="generator">` を追加

## 1.4.0

- `lunanthus/router.js`: `eval` 実行やサブディレクトリ配置での URL 解決を改善
- `lunanthus/pwa/sw.js`: Manifest バージョン変更時のキャッシュ更新と Service Worker 自動登録に対応

## 1.3.0

- `lunanthus/router.js` / `lunanthus/pwa/sw.js` / `lunanthus/about/lunanthus_update.sh` の内部リファクタリング
