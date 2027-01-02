<script setup>
// scripts/samples.mjs adds these pages after the build, so a usual link to them would be a broken one.
import { withBase } from 'vitepress';
</script>

# サンプルを触ってみる

プレビュー画面をブラウザで実際に操作できます。インストールは要りません。記事はすべて架空のものです。

## 公開中の記事を更新する

会議室の予約方法の記事を日本語・アメリカ英語・タイ語でまとめて直した例です。

<a class="stage" :href="withBase('/samples/update.html')" target="_blank"><img class="in-light" src="./images/sample-update.png" alt=""><img class="in-dark" src="./images/sample-update-dark.png" alt=""><span>更新のサンプルを開く</span></a>

- 日本語の目次から変更した所に移ってみる
- 英語を **日本語と比較** にして、「原文だけ」の段落を探してみる。わざと直し忘れを残してあります
- タイ語は今回新しく足す翻訳です。変更前がありません

## 新しい記事を作る

同じ記事を 3 つの言語で新しく作る例です。

<a class="stage" :href="withBase('/samples/new.html')" target="_blank"><img class="in-light" src="./images/sample-new.png" alt=""><img class="in-dark" src="./images/sample-new-dark.png" alt=""><span>新規作成のサンプルを開く</span></a>

- 全文が 1 列に並びます
- 文を選んでコメントを書いてみる

## 実物と違う所

- コメントは書けますが、Claude には届きません
- 「公開中の記事を開く」や「編集画面を開く」を押しても、Zendesk は開きません
- 下書きの保存は、実物ではチャットで頼みます。サンプルではできません
