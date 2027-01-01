# zendesk-help-center-mcp

Zendesk Help Center の記事を、Claude などの AI クライアントから安全に編集するためのローカル MCP サーバー。

今のバージョンでできるのは、公開記事の読み取りと変更のプレビューまで。Zendesk には書き込まない。認証情報も使わない。

## ツール

| ツール            | 内容                                                                   |
| ----------------- | ---------------------------------------------------------------------- |
| `search_articles` | 公開記事を検索する                                                     |
| `get_article`     | 記事の全翻訳を手元に保存し、見出しとファイルの場所を返す               |
| `check_locales`   | 言語ごとに、記事・セクション・カテゴリの翻訳がそろっているかを確かめる |
| `preview_change`  | 編集した HTML を公開中の記事と比べ、差分・警告・プレビュー画面を作る   |

## セットアップ

Node.js 22 以上と pnpm が必要。

```bash
pnpm install
pnpm build
claude mcp add zendesk-help-center \
  --env ZENDESK_SUBDOMAIN=example \
  -- node "$PWD/dist/index.js"
```

| 環境変数               | 必須 | 内容                                                                             |
| ---------------------- | ---- | -------------------------------------------------------------------------------- |
| `ZENDESK_SUBDOMAIN`    | ○    | `https://example.zendesk.com` の `example` の部分                                |
| `ZENDESK_HC_WORKSPACE` |      | 作業ファイルの保存先。既定は、起動したディレクトリの下の `.zendesk-help-center/` |

既定の保存先を使うときは、そのプロジェクトの `.gitignore` に `.zendesk-help-center/` を足す。

## 編集の流れ

1. `get_article` で記事を保存する
2. `current.html` を同じフォルダの `new.html` にコピーし、`new.html` を編集する
3. `preview_change` を実行し、`preview.html` をブラウザで開いて確かめる
   - 変更前と変更後の段落が横に並ぶ。変わった言葉に色が付き、リンク先・画像・HTML の書式の変更も出る
   - 左の目次から、変更や見出しに移る。`n` / `p` キーでも次・前の変更に移れる
   - 明るい表示と暗い表示は、最初は OS の設定に合わせる。右上のボタンで切り替えると、次のプレビューでもその表示になる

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

次のときは `preview_change` が止まる。

- 保存した後に、公開中の記事がほかの人に更新された
- 作業フォルダの外のファイルが指定された

## 制限

- 下書きと公開範囲が限られた記事は読めない。`check_locales` では「翻訳なし」と表示される
- プレビューに Help Center のテーマは反映されない。暗い表示のときは、記事の中で指定した文字色と背景色も表示しない

## 開発

```bash
pnpm check    # 整形・lint・型・テスト・ビルドをまとめて確認（CI と同じ）
pnpm format   # 整形
ZENDESK_SUBDOMAIN=example pnpm smoke <記事 ID>   # 実際の Help Center で確認（読み取りだけ）
```

設計上の決まりは [AGENTS.md](AGENTS.md)。Claude Code で編集すると、保存のたびに整形と lint が走る。
