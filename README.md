# adpaper

Dropbox 上の AsciiDoc を、ブラウザ(PC・タブレット・スマホ)から編集する Web アプリです。
サーバーは持たず、ブラウザから Dropbox API を直接呼び出します(フロントエンドのみ)。

設計と実装計画: [設計ドキュメント](https://claude.ai/artifact/Tspe1pA6YfvbsQn8FQQbuw)

## 決定事項

- Next.js(App Router)の静的エクスポート、Vercel にデプロイ
- UI はモバイルファースト
- Dropbox の権限は Full Dropbox、認証は OAuth2 PKCE(App secret は使わない)
- リフレッシュトークンはブラウザ(IndexedDB)に保存し、**最終利用から3日**(使うたびに延長)で破棄する。期限切れでも未保存の下書きは消さない
- 同時編集の初版は上書き。ただし保存時に Dropbox の `rev` を渡して競合を検知する
- `include::` と相対パスの画像は初版の対象外

## 現在の状態: PoC(リスクごとの調査)

| 画面 | 目的 |
| --- | --- |
| `/spikes/dropbox/` | PKCE ログイン、フォルダ一覧、ファイルの読み書き、rev による競合検知、トークン期限の動作確認 |
| `/spikes/editor/` | CodeMirror 6 による AsciiDoc ライブプレビュー(記号を隠す)と、スマホでの日本語入力の確認 |

## ブランチと公開の流れ

| ブランチ | 役割 | Vercel |
| --- | --- | --- |
| `claude/...` などの作業ブランチ | 機能ごとの作業。**`staging` に向けて PR を出す** | PR ごとのプレビュー |
| `staging` | 動作確認用。作業ブランチの PR をここにまとめる | 固定のプレビュー URL(`adpaper-git-staging-<チーム名>.vercel.app`) |
| `main` | 本番。確認できた `staging` を PR で `main` に取り込む | 本番 |

- Dropbox の Redirect URI には、固定の URL(`staging` と本番)を登録する。PR ごとの URL は変わるので登録しない
- 環境変数 `NEXT_PUBLIC_DROPBOX_APP_KEY` は Vercel の Preview と Production の両方に登録する

## 開発

```bash
npm install
cp .env.example .env.local   # NEXT_PUBLIC_DROPBOX_APP_KEY を設定
npm run dev                  # http://localhost:3000
npm run lint && npm run typecheck && npm test
npm run build                # out/ に静的ファイルを書き出す
```

## Dropbox App の作り方

1. <https://www.dropbox.com/developers/apps> を開き、**Create app** を押す
2. API は **Scoped access**、アクセスの種類は **Full Dropbox** を選び、名前をつけて作成する
3. **Permissions** タブで次の3つにチェックを入れ、**Submit** を押す: `files.metadata.read` `files.content.read` `files.content.write`
4. **Settings** タブの **Redirect URIs** に、使う URL を追加する(末尾の `/` まで一致させる)
   - ローカル: `http://localhost:3000/spikes/dropbox/`
   - 本番とプレビュー: `https://<Vercel のドメイン>/spikes/dropbox/`
5. **Settings** タブの **App key** を控える(**App secret は使わない・どこにも書かない**)
6. ローカルでは `.env.local` に `NEXT_PUBLIC_DROPBOX_APP_KEY=<App key>` を書く。Vercel では Project Settings → Environment Variables に同じ名前で登録する

アクセスを解除したいときは、Dropbox の「設定 → セキュリティ → 接続済みアプリ」から adpaper を外します。

## 構成

- `src/lib/dropbox/` Dropbox 連携(PKCE、トークン保存と期限、Files API)
- `src/lib/asciidoc/` ライブプレビューのスキャナと CodeMirror 拡張
- `src/components/LiveEditor.tsx` CodeMirror 6 のエディタ
- `tests/` 単体テスト(vitest)
