<script setup>
import { withBase } from 'vitepress';
import commentDark from '../../images/home-comment-dark.png';
import comment from '../../images/home-comment.png';
import translateDark from '../../images/home-translate-dark.png';
import translate from '../../images/home-translate.png';
import wordsDark from '../../images/home-words-dark.png';
import words from '../../images/home-words.png';
import topDark from '../../images/top-dark.png';
import top from '../../images/top.png';
import Picture from './Picture.vue';

const features = [
  {
    title: '変えた所がひと目でわかる',
    details: 'なくなる言葉は朱色、新しく入る言葉は青。左右に並べても、1 列に重ねても読めます。',
    link: '/preview/screen',
    more: '画面の見方',
    picture: [words, wordsDark, '変更前と変更後が 1 列に重なり、変わった言葉に色が付いた所'],
  },
  {
    title: '気になる所にコメントするだけ',
    details: '文や画像を選んでコメントを書くと、Claude が受け取って直します。',
    link: '/preview/comments',
    more: 'コメントで直してもらう',
    picture: [comment, commentDark, '選んだ文のすぐ下に、コメントの入力欄が出た所'],
  },
  {
    title: '翻訳の直し忘れに気づける',
    details: '原文と翻訳を並べて、訳していない段落や足りないリンクを知らせます。',
    link: '/preview/compare',
    more: '翻訳を原文と比べる',
    picture: [translate, translateDark, '日本語と英語が並び、確認が必要な所の一覧が上に出た所'],
  },
  {
    title: '公開のタイミングは自分で決める',
    details: '保存するのは下書きだけ。公開中の記事には書き込まないので、安心して試せます。',
    link: '/reference/safety',
    more: '安全のしくみ',
  },
];
</script>

<template>
  <div class="Home">
    <header>
      <p class="name">Zendesk Help Center MCP</p>
      <h1>ヘルプ記事を Claude と一緒に直す</h1>
      <p class="lead">変更した所をブラウザで見比べて、納得してから下書きに保存できます。</p>
      <p class="actions">
        <a class="main" :href="withBase('/guide/setup')">はじめる</a>
        <a :href="withBase('/samples')">サンプルを触ってみる</a>
      </p>
    </header>

    <a class="stage" :href="withBase('/samples/update.html')" target="_blank">
      <Picture :light="top" :dark="topDark" alt="変更前と変更後が左右に並んだプレビュー画面" />
      <span>この画面を触ってみる</span>
    </a>

    <ol class="steps">
      <li>
        <h2>Claude に頼む</h2>
        <p class="said">手順 2 を「ドラッグして選びます」に変えて</p>
        <p>直したい記事と内容を、いつもの言葉で伝えます。</p>
      </li>
      <li>
        <h2>変わった所を見比べる</h2>
        <p class="edit">使いたい時間を<del>クリックし</del> <ins>ドラッグして選び</ins>ます。</p>
        <p>ブラウザでプレビューが開きます。気になる所にはコメントを書けます。</p>
      </li>
      <li>
        <h2>下書きに保存する</h2>
        <p class="said">これで下書きに保存して</p>
        <p>プレビューで見た内容だけを保存します。</p>
      </li>
    </ol>

    <section
      v-for="{ title, details, link, more, picture } in features"
      :key="link"
      class="feature"
    >
      <div>
        <h2>{{ title }}</h2>
        <p>{{ details }}</p>
        <a :href="withBase(link)">{{ more }}</a>
      </div>
      <Picture v-if="picture" :light="picture[0]" :dark="picture[1]" :alt="picture[2]" />
      <dl v-else>
        <div>
          <dt>新しい記事・翻訳</dt>
          <dd>下書きとして保存</dd>
        </div>
        <div>
          <dt>公開していない下書き</dt>
          <dd>下書きのまま更新</dd>
        </div>
        <div>
          <dt>公開中の記事</dt>
          <dd>コピーして編集画面に貼り付け</dd>
        </div>
      </dl>
    </section>
  </div>
</template>
