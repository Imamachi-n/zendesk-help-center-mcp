# zendesk-help-center-mcp

Zendesk Help Center の記事を Claude などの AI クライアントから安全に編集するためのローカル MCP サーバー。

記事の読み取り、変更のプレビュー、**下書きの保存**ができる。公開・非公開・アーカイブ・削除はできない。

**使い方は[マニュアル](https://imamachi-n.github.io/zendesk-help-center-mcp/)にある。**

プレビュー画面はインストールせずにブラウザで触れる。

- [記事の更新のサンプル](https://imamachi-n.github.io/zendesk-help-center-mcp/samples/update.html)
- [新しい記事のサンプル](https://imamachi-n.github.io/zendesk-help-center-mcp/samples/new.html)

![変更前と変更後が左右に並び、変わった言葉に色が付いたプレビュー画面](docs/images/top.png)

## できること

- 保存する前に、変更した所をブラウザで見比べる
- プレビュー画面にコメントを書いて Claude に直してもらう
- 複数の言語をまとめて直し、翻訳の直し忘れを見つける
- 新しい記事や翻訳を下書きとして保存する
- 公開中の記事は Zendesk に送らず、コピーして編集画面に貼り付ける

## マニュアル

| 知りたいこと                   | ページ                                                                                                                                                                                                                                                                                                                                               |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| インストールと困ったときの対処 | [セットアップ](https://imamachi-n.github.io/zendesk-help-center-mcp/guide/setup)                                                                                                                                                                                                                                                                     |
| 記事の直し方                   | [公開中の記事を直す](https://imamachi-n.github.io/zendesk-help-center-mcp/guide/update)                                                                                                                                                                                                                                                              |
| 記事の作り方                   | [新しい記事を作る](https://imamachi-n.github.io/zendesk-help-center-mcp/guide/new)                                                                                                                                                                                                                                                                   |
| 翻訳                           | [翻訳を足す・直す](https://imamachi-n.github.io/zendesk-help-center-mcp/guide/translate)                                                                                                                                                                                                                                                             |
| 画像                           | [画像を載せる](https://imamachi-n.github.io/zendesk-help-center-mcp/guide/images)                                                                                                                                                                                                                                                                    |
| プレビュー画面                 | [画面の見方](https://imamachi-n.github.io/zendesk-help-center-mcp/preview/screen)・[コメント](https://imamachi-n.github.io/zendesk-help-center-mcp/preview/comments)・[翻訳の比較](https://imamachi-n.github.io/zendesk-help-center-mcp/preview/compare)・[ショートカットキー](https://imamachi-n.github.io/zendesk-help-center-mcp/preview/display) |
| ツールの一覧                   | [ツールの一覧](https://imamachi-n.github.io/zendesk-help-center-mcp/reference/tools)                                                                                                                                                                                                                                                                 |
| 警告とエラーの意味             | [警告とエラー](https://imamachi-n.github.io/zendesk-help-center-mcp/reference/messages)                                                                                                                                                                                                                                                              |
| 環境変数とファイルの保存先     | [設定とファイル](https://imamachi-n.github.io/zendesk-help-center-mcp/reference/settings)                                                                                                                                                                                                                                                            |
| 公開されないしくみと制限       | [安全のしくみと制限](https://imamachi-n.github.io/zendesk-help-center-mcp/reference/safety)                                                                                                                                                                                                                                                          |

## 開発

```bash
pnpm check    # 整形・lint・型・テスト・ビルドをまとめて確認
pnpm test:browser   # プレビュー画面とマニュアルを 3 つのブラウザで確認（CI でも走る）
pnpm format   # 整形
pnpm screenshots   # README とマニュアルの画像を架空の記事で撮り直す
pnpm docs:dev      # マニュアルを書きながら見る（サンプルは開けない）
pnpm docs:build && pnpm docs:preview   # サンプルも含めて、公開するものと同じマニュアルを見る
ZENDESK_SUBDOMAIN=example pnpm smoke <記事 ID>   # 実際の Help Center で確認（読み取りだけ）
```

設計上の決まりは [AGENTS.md](AGENTS.md)。Claude Code で編集すると、保存のたびに整形と lint が走る。
