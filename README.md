# Lunanthus（ルナンサス）

Vanilla JS + jQuery の環境で、PWA + SPA に対応した Web サイトを素早く構築するための軽量フレームワーク（プロジェクトテンプレート）です。

詳細なドキュメントやガイドは公式サイトをご覧ください。

- **公式サイト / ドキュメント**: https://lunanthus.blossomsarchive.com

## 主な特徴

- **ビルド不要**: 静的ファイルを配置するだけでそのまま動作します（Apache 用 `.htaccess` 同梱）
- **SPA ルーティング**: `lunanthus/routes.js` にルートを定義するだけで画面遷移・動的パラメータ（`:param`）・アンカー・View Transitions に対応
- **多言語対応（i18n）**: 軽量な組み込みモジュール（`lunanthus/spa/i18n.js`）と `data-i18n` 属性で多言語サイトを構築可能
- **SEO / AI 最適化**: メタタグ・OGP・JSON-LD 自動更新に加え、`sitemap.xml` / 静的 HTML プリレンダリング / `llms.txt` / IndexNow をサポート
- **PWA 対応**: `manifest.json` と Service Worker（`sw.js`）によるインストール・バージョン連動キャッシュ管理
- **本体アップデート & 診断対応**: ユーザー側のページを保ったまま本体を更新（`--check` で確認も可能）でき、`npm test` / `npm run doctor` で整合性を検証可能

## クイックスタート

1. GitHub の **「Use this template」** からリポジトリを作成します。
2. 以下のファイルを編集してサイトを構築します。
   - `lunanthus/routes.js`: ルート定義
   - `lunanthus/pwa/manifest.json`: アプリ名・バージョン・アイコン設定
   - `pages/`: 各ページの HTML / JS / CSS
   - `index.html`: ベースとなる HTML

## 開発・検証コマンド

```bash
npm run dev       # ローカル開発サーバーを起動 (http://localhost:4173/)
npm test          # ルート定義・CLI などのテストを実行
npm run doctor    # サイト設定・ファイル整合性を診断
npm run new-page -- /contact --with-js --with-css --title="Contact"
```

詳しい設定方法や仕様については公式サイトをご参照ください。

## 本体のアップデート

フレームワーク本体（`lunanthus/router.js`, `lunanthus/spa/`, `lunanthus/pwa/sw.js`, `lunanthus/about/lunanthus_about.json`）を最新版へ更新する場合は、リポジトリルートで以下を実行します。

```bash
bash lunanthus/about/lunanthus_update.sh --check   # 更新の有無を確認
bash lunanthus/about/lunanthus_update.sh           # 本体をアップデート
```

## ライセンス

Mozilla Public License 2.0（MPL-2.0）— 詳細は [LICENSE](/LICENSE) をご確認ください。

- フレームワーク本体（`lunanthus/` のコアファイル）を改変・配布する場合は、その改変したファイルのソースコードを MPL-2.0 の下で公開する必要があります。
- テンプレートを利用してご自身で新規作成したページ（`pages/` 配下）や独自のバックエンドコード等については公開義務はなく、非公開・商用利用・別ライセンスのまま利用できます。

