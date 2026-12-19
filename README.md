# Lunanthus（ルナンサス）

Vanilla JS + jQuery の環境で、PWA + SPA に対応した Web サイトを素早く構築するための軽量フレームワーク（プロジェクトテンプレート）です。

詳細なドキュメントやガイドは公式サイトをご覧ください。

- **公式サイト / ドキュメント**: https://lunanthus.blossomsarchive.com

## 主な特徴

- **ビルド不要**: 静的ファイルを配置するだけでそのまま動作します（Apache 用 `.htaccess` 同梱）
- **SPA ルーティング**: `lunanthus/routes.js` にルートを定義するだけで画面遷移・タイトル・JS/CSS の動的読み込みに対応
- **PWA 対応**: `manifest.json` と Service Worker（`sw.js`）によるインストール・バージョン連動キャッシュ管理
- **本体アップデート対応**: ユーザー側のページや設定を保ったままフレームワーク本体のみを更新可能

## クイックスタート

1. GitHub の **「Use this template」** からリポジトリを作成します。
2. 以下のファイルを編集してサイトを構築します。
   - `lunanthus/routes.js`: ルート定義
   - `lunanthus/pwa/manifest.json`: アプリ名・バージョン・アイコン設定
   - `pages/`: 各ページの HTML / JS / CSS
   - `index.html`: ベースとなる HTML

詳しい設定方法や仕様については公式サイトをご参照ください。

## 本体のアップデート

フレームワーク本体（`lunanthus/router.js`, `lunanthus/spa/`, `lunanthus/pwa/sw.js`, `lunanthus/about/lunanthus_about.json`）を最新版へ更新する場合は、リポジトリルートで以下を実行します。

```bash
bash lunanthus/about/lunanthus_update.sh
```

## ライセンス

MIT License — 詳細は [LICENSE](/LICENSE) をご確認ください。

