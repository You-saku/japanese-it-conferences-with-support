# Japanese IT conferences with support

日本で開催されてるITカンファレンスで参加支援があるものを列挙する

## 作成の背景

直近のITカンファレンスの学生参加率、SRE Kaigi 2026の当日スタッフで学生さんと話していて「学生さんがカンファレンス参加支援のことを知る機会ってそんなにあるのかな？」と思い作成してみる。

自分の知ってる範囲でしかないので何かあればご意見いただきたいです。

## Requirements

- Node.js v24.24.0
- pnpm v10.26.1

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

## Lint・フォーマット

ESLintで問題のあるコードを検出し、Prettierで書式を揃えます。PRの作成時にも確認されます。

```sh
pnpm lint         # 問題のあるコードを検出
pnpm lint:fix     # 自動で直せるものを修正
pnpm format       # 書式を整える
pnpm format:check # 書式の確認のみ
```

## デザインと実装の方針

### 色の背景

「参加をためらっている学生の背中を、そっと押すサイト」をイメージし、緑で「場」、コーラルで「人の気持ち」を表しています。

| 色                 | CSS変数    | 使う場所               | 意味                 |
| ------------------ | ---------- | ---------------------- | -------------------- |
| 深緑 `#2f6b57`     | `--accent` | リンク、ボタン         | 落ち着きと信頼       |
| 淡い緑 `#e6f0e9`   | `--page`   | 背景                   | 入りやすい穏やかな場 |
| コーラル `#e58a72` | `--heart`  | ハートなどのアクセント | 支援する人の温かさ   |

ダークモードは、初期表示をOSの設定に合わせ、右上のボタンで切り替えられます。上の表はライトモードの色です。

### ページやコンポーネントを追加するとき

- 色はCSS変数を使い、新しい色はなるべく増やさない。増やす場合はダークモードの値も決める。変数は `ConferenceSupportPage.astro` にあるため、別ページでも使う場合は `Layout.astro` へ移す。
- コーラルは多用せず、文字色にも使わない。派手なグラデーションやぼかしも避ける。
- `public/` のファイルや内部リンクには `import.meta.env.BASE_URL` を付ける。`/images/foo.png` のようなパスは本番で404になる。
- ページを追加したら `e2e/site.spec.ts` にも確認を追加する。
- 色を変えるときは、favicon、`apple-touch-icon.png`、OGP画像(元データは `design/ogp.html`)、`theme-color` も更新する。

## カンファレンス掲載の追加

1. Issue の「カンファレンスの参加支援」テンプレートを選び、現行データと同じ6項目の JSON を記入。
2. 公式情報・募集状況を確認し、リポジトリ所有者が `approved` ラベルを付ける（初回はラベルを作成）。
3. GitHub Actions が形式を検証し、`src/data/conferences.json` のみを更新するPRを作成。
4. PRをレビューしてマージ。公開ページは既存のデプロイワークフローで更新される。

初回のみ **Settings → Actions → General → Workflow permissions** で GitHub Actions に pull request の作成を許可する。ワークフローは自動マージしない。既存掲載と同一のデータはスキップし、同じ支援に異なる内容がある場合はエラーにする。募集終了など既存データの修正は別途レビューする。

ローカルでスクリプトをテスト: `node --test scripts/add-conference.test.mts`
