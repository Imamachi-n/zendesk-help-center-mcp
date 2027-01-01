# zendesk-help-center-mcp

Zendesk Help Center の記事を、Claude などの AI クライアントから安全に編集するためのローカル MCP サーバー。

記事の読み取り、変更のプレビュー、**下書きの保存**ができる。公開・非公開・アーカイブ・削除はできない。

## できること

| やりたいこと                       | 結果                                                     |
| ---------------------------------- | -------------------------------------------------------- |
| 新しい記事を作る                   | 下書きとして Zendesk に保存する                          |
| 記事に新しい言語の翻訳を足す       | その翻訳だけを下書きとして保存する                       |
| まだ公開していない記事や翻訳を直す | 下書きのまま更新する                                     |
| **公開中の記事や翻訳を直す**       | Zendesk には送らず、編集画面に貼る HTML と手順を用意する |

公開中の記事を自動で下書き保存できないのは、Zendesk の公開 API にその機能がないため。API で更新すると、公開中のページがすぐに書き換わるか、非公開になる。編集画面の「保存」なら、公開中のページを変えずに改訂版を保存できる（Zendesk のプランによる）。ただし、HTML を丸ごと貼ると、変えていない画像やリンクの書き方も変わることがある。数か所の修正なら、プレビューを見ながら編集画面で直接直すほうがよい。

## ツール

| ツール                | 内容                                                                              |
| --------------------- | --------------------------------------------------------------------------------- |
| `search_articles`     | 公開記事を検索する                                                                |
| `list_sections`       | セクションの一覧を、上のカテゴリ名と一緒に返す                                    |
| `get_article`         | 記事の全翻訳を手元に保存し、見出しとファイルの場所を返す                          |
| `check_locales`       | 言語ごとに、記事・セクション・カテゴリの翻訳がそろっているかを確かめる            |
| `preview_change`      | 編集した HTML を今の記事と比べ、差分・警告・プレビュー画面を作る                  |
| `preview_new_article` | 新しい記事のプレビュー画面を作る                                                  |
| `upload_image`        | 作業フォルダの画像を Zendesk のメディアライブラリに上げ、本文に入れる HTML を返す |
| `save_draft`          | プレビューした内容を、変更 ID を指定して下書きとして保存する                      |

## セットアップ

Node.js 22 以上と pnpm が必要。

```bash
pnpm install
pnpm build
claude mcp add zendesk-help-center \
  --env ZENDESK_SUBDOMAIN=example \
  -- node "$PWD/dist/index.js"
```

| 環境変数                  | 必須 | 内容                                                                             |
| ------------------------- | ---- | -------------------------------------------------------------------------------- |
| `ZENDESK_SUBDOMAIN`       | ○    | `https://example.zendesk.com` の `example` の部分                                |
| `ZENDESK_OAUTH_CLIENT_ID` |      | 下書きを読む・保存するときに必要。下の手順で作る OAuth クライアントの ID         |
| `ZENDESK_HC_WORKSPACE`    |      | 作業ファイルの保存先。既定は、起動したディレクトリの下の `.zendesk-help-center/` |

既定の保存先を使うときは、そのプロジェクトの `.gitignore` に `.zendesk-help-center/` を足す。

### ログイン（下書きを読む・保存するとき）

1. Zendesk の管理者が、管理センターの「アプリおよびインテグレーション」から OAuth クライアントを作る
   - 種類: パブリック（PKCE を使う。クライアントシークレットは使わない）
   - リダイレクト URL: `http://localhost:41573/callback`
   - 許可するスコープ: `hc:read` と `hc:write` だけ
2. クライアントの ID を `ZENDESK_OAUTH_CLIENT_ID` に設定する
3. ターミナルで次を実行し、ブラウザでログインして許可する

```bash
ZENDESK_SUBDOMAIN=example ZENDESK_OAUTH_CLIENT_ID=<クライアント ID> node dist/index.js login
```

トークンは OS のキーチェーンに保存し、期限が切れる前に自動で更新する。30 日使わないと、もう一度ログインが必要になる。

Claude Code では、保存とアップロードの前に必ず確認が出るように、使うプロジェクトの `.claude/settings.json` に次を足す。

```json
{
  "permissions": {
    "ask": ["mcp__zendesk-help-center__save_draft", "mcp__zendesk-help-center__upload_image"]
  }
}
```

### 公開できないことの範囲

このサーバーは、下書き以外の書き込みを送らない。ただし、保存したトークン自体は、ログインした人と同じ権限で Help Center を変更できる。公開を権限の面でも防ぐには、公開の権限を持たない Zendesk ユーザーでログインする。

## 編集の流れ

1. `get_article` で記事を保存する
2. `current.html` を同じフォルダの `new.html` にコピーし、`new.html` を編集する
3. `preview_change` を実行し、`preview.html` をブラウザで開いて確かめる
   - 変更前と変更後の段落が横に並ぶ。変わった言葉に色が付き、リンク先・画像・HTML の書式の変更も出る
   - 左の目次から、変更や見出しに移る。`n` / `p` キーでも次・前の変更に移れる
   - 明るい表示と暗い表示は、最初は OS の設定に合わせる。右上のボタンで切り替えると、次のプレビューでもその表示になる
   - 画像を足すときは、画像ファイルを作業フォルダに置いて `upload_image` で上げ、返ってきた HTML を `new.html` に入れる
4. 問題なければ `save_draft` で下書きとして保存する。公開は、人が Zendesk の画面で行う

```text
.zendesk-help-center/
├── articles/<記事 ID>/<言語>/
│   ├── current.html   # 公開中の本文。編集しない
│   ├── meta.json
│   └── new.html       # 編集するファイル
└── changes/<変更 ID>/
    ├── preview.html   # 変更前後の段落を並べた画面
    ├── diff.txt
    ├── before.html
    ├── after.html
    └── change.json
```

変更 ID は、記事・言語・タイトル・本文から計算する。プレビューの後に内容が少しでも変われば別の ID になる。

次のときは止まる。

- 保存した後に、公開中の記事がほかの人に更新された
- 作業フォルダの外のファイルが指定された
- プレビューした後に、内容か Zendesk の記事が変わった

## 制限

- 下書きは、ログインしているときだけ読める
- アップロードできる画像は、PNG・JPEG・GIF・WebP で 20 MB まで。上げた画像はメディアライブラリに残り、このサーバーからは消せない
- 保存済みの下書きにある画像は、プレビューの「変更前」に表示されない。下書きの画像は、ログインした人にしか見えないため
- 公開中の記事の、編集画面で保存した改訂版（進行中の版）は読めない
- プレビューに Help Center のテーマは反映されない。暗い表示のときは、記事の中で指定した文字色と背景色も表示しない

## 開発

```bash
pnpm check    # 整形・lint・型・テスト・ビルドをまとめて確認（CI と同じ）
pnpm format   # 整形
ZENDESK_SUBDOMAIN=example pnpm smoke <記事 ID>   # 実際の Help Center で確認（読み取りだけ）
```

設計上の決まりは [AGENTS.md](AGENTS.md)。Claude Code で編集すると、保存のたびに整形と lint が走る。
