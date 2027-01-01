# 設定とファイル

## 環境変数

`pnpm configure` が設定するので、ふだんは触らなくて大丈夫です。

| 名前                       | 内容                                                                       | 既定                                             |
| -------------------------- | -------------------------------------------------------------------------- | ------------------------------------------------ |
| `ZENDESK_SUBDOMAIN`        | 必須。`https://example.zendesk.com` の `example` の部分                    | なし                                             |
| `ZENDESK_OAUTH_CLIENT_ID`  | OAuth クライアントの識別子。下書きを読む・保存する、画像を上げるときに必要 | なし                                             |
| `ZENDESK_HC_WORKSPACE`     | 作業フォルダの場所                                                         | 開いているプロジェクトの `.zendesk-help-center/` |
| `ZENDESK_HC_OPEN_PREVIEWS` | `off` にすると、プレビューを自動で開かない                                 | `on`                                             |

変えた後は、Claude Code を開き直します。

## 作業フォルダ

記事とプレビューは、開いているプロジェクトの `.zendesk-help-center/` に保存します。Git には入りません。

```text
.zendesk-help-center/
├── articles/<記事 ID>/<言語>/
│   ├── current.html   # Zendesk にある今の本文。編集しない
│   ├── meta.json
│   └── new.html       # 直した案
└── changes/<変更 ID>/
    ├── preview.html   # プレビュー画面
    ├── diff.txt
    ├── before.html
    ├── after.html
    ├── change.json
    └── comments/      # コメントに付いた画像
```

- このツールが読み書きするのは、このフォルダの中だけです
- `new.html` を自分で編集しても大丈夫です。その後に「プレビューして」と頼みます
- 終わった記事のフォルダは、消しても Zendesk には影響しません。ただし、消した変更のプレビューは開けなくなり、保存もできなくなります

## 変更 ID

プレビューごとに、`chg_` で始まる ID が付きます。記事・言語・タイトル・本文から計算するので、内容が少しでも変わると別の ID になります。保存するときはこの ID を使うので、プレビューで見ていない内容が保存されることはありません。
