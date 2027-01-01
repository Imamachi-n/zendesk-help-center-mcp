<script setup>
// scripts/samples.mjs adds these pages after the build, so a usual link to them would be a broken one.
import { withBase } from 'vitepress';
</script>

# サンプルを触ってみる

プレビュー画面を、ブラウザで実際に操作できます。インストールは要りません。記事は、すべて架空のものです。

## 公開中の記事を更新する

会議室の予約方法の記事を、日本語・アメリカ英語・タイ語でまとめて直した例です。

<a :href="withBase('/samples/update.html')" target="_blank">更新のサンプルを開く</a>

- 日本語の目次から、変更した所に移ってみる
- 英語を **日本語と比較** にして、「原文だけ」の段落を探してみる。わざと直し忘れを残してあります
- タイ語は、今回新しく足す翻訳です。変更前がありません

## 新しい記事を作る

同じ記事を、3 つの言語で新しく作る例です。

<a :href="withBase('/samples/new.html')" target="_blank">新規作成のサンプルを開く</a>

- 全文が 1 列に並びます
- 文を選んで、コメントを書いてみる

## 実物と違う所

- コメントは書けますが、Claude には届きません
- 「元の記事」や「編集画面を開く」を押しても、Zendesk は開きません
- 下書きの保存は、実物ではチャットで頼みます。サンプルではできません
