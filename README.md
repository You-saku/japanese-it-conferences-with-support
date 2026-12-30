# Japanese IT conferences with support
日本で開催されてるITカンファレンスで参加支援があるものを列挙する

## 作成の背景
直近のITカンファレンスの学生参加率、SRE Kaigi 2026の当日スタッフで学生さんと話していて「学生さんがカンファレンス参加支援のことを知る機会ってそんなにあるのかな？」と思い作成してみる。

自分の知ってる範囲でしかないので何かあればご意見いただきたいです。

## Requirements 
* Node.js v22.16.0
* pnpm v10.11.1

## ローカルで開発する方法
依存関係をインストールします。

```sh
pnpm install
```

開発サーバーを起動します。

```sh
pnpm dev
```

`http://localhost:4321/japanese-it-conferences-with-support/` にアクセスすると確認できます。

ビルドできることを確認する場合は、次のコマンドを実行します。

```sh
pnpm build
```

## E2Eテスト
本番と同じサブパスでビルド結果を配信し、ファイルの404・favicon・OGPなどを確認します。PRの作成時とデプロイ前にも実行され、失敗するとデプロイされません。

```sh
pnpm exec playwright install chromium # 初回のみ
pnpm test:e2e
```

## カンファレンス掲載の追加

1. Issue の「カンファレンスの参加支援」テンプレートを選び、現行データと同じ6項目の JSON を記入。
2. 公式情報・募集状況を確認し、リポジトリ所有者が `approved` ラベルを付ける（初回はラベルを作成）。
3. GitHub Actions が形式を検証し、`src/data/conferences.json` のみを更新するPRを作成。
4. PRをレビューしてマージ。公開ページは既存のデプロイワークフローで更新される。

初回のみ **Settings → Actions → General → Workflow permissions** で GitHub Actions に pull request の作成を許可する。ワークフローは自動マージしない。既存掲載と同一のデータはスキップし、同じ支援に異なる内容がある場合はエラーにする。募集終了など既存データの修正は別途レビューする。

ローカル（Node.js 22.16.0）でスクリプトをテスト: `node --experimental-strip-types --test scripts/add-conference.test.mts`
