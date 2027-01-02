import { copyFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { defineConfig } from 'vitepress';
import { manualParts } from './markdown.mjs';

const REPOSITORY = 'https://github.com/Imamachi-n/zendesk-help-center-mcp';
const BASE = '/zendesk-help-center-mcp/';
// Safari and the home screen of a phone need the PNG.
const ICONS = ['images/icon.svg', 'images/icon.png'];
// Slack and others show this next to a link. They need whole addresses.
const SITE = `https://imamachi-n.github.io${BASE}`;
const CARD = 'images/card.png';
const property = (name, content) => ['meta', { property: name, content }];
const page = (text, link, activeMatch) => ({ text, link, activeMatch });

export default defineConfig({
  lang: 'ja',
  title: 'Zendesk Help Center MCP',
  description: 'Zendesk のヘルプ記事を Claude と一緒に安全に編集するためのツールのマニュアル',
  base: BASE,
  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: BASE + ICONS[0] }],
    ['link', { rel: 'icon', type: 'image/png', sizes: '180x180', href: BASE + ICONS[1] }],
    ['link', { rel: 'apple-touch-icon', href: BASE + ICONS[1] }],
  ],
  transformHead: ({ page, title, description }) => [
    property('og:type', 'website'),
    property('og:site_name', 'Zendesk Help Center MCP'),
    property('og:title', title),
    property('og:description', description),
    property('og:url', SITE + page.replace(/(^index)?\.md$/, '')),
    property('og:image', SITE + CARD),
    property('og:image:width', '1200'),
    property('og:image:height', '630'),
    property('og:image:alt', 'ヘルプ記事を Claude と一緒に直す'),
    ['meta', { name: 'twitter:card', content: 'summary_large_image' }],
  ],
  // VitePress does not copy files that only the head names.
  async buildEnd({ srcDir, outDir }) {
    await mkdir(path.join(outDir, 'images'), { recursive: true });
    for (const file of [...ICONS, CARD])
      await copyFile(path.join(srcDir, file), path.join(outDir, file));
  },
  markdown: {
    // An address in an example is not a page to open.
    linkify: false,
    config: manualParts,
    anchor: {
      // The usual one drops the marks of letters, which turns プ into フ.
      slugify: (heading) =>
        heading
          .normalize('NFC')
          .toLowerCase()
          .replace(/[\s\p{P}\p{S}]+/gu, '-')
          .replace(/^-|-$/g, '')
          .replace(/^(?=\d)/, '_'),
    },
  },
  themeConfig: {
    logo: { src: `/${ICONS[0]}`, alt: '' },
    nav: [
      page('使い方', '/guide/overview', '^/(guide|preview)/'),
      page('サンプル', '/samples'),
      page('リファレンス', '/reference/tools', '^/reference/'),
    ],
    sidebar: [
      {
        text: 'はじめに',
        items: [page('できること', '/guide/overview'), page('セットアップ', '/guide/setup')],
      },
      {
        text: '使い方',
        items: [
          page('公開中の記事を直す', '/guide/update'),
          page('新しい記事を作る', '/guide/new'),
          page('翻訳を足す・直す', '/guide/translate'),
          page('画像を載せる', '/guide/images'),
        ],
      },
      {
        text: 'プレビュー画面',
        items: [
          page('画面の見方', '/preview/screen'),
          page('コメントで直してもらう', '/preview/comments'),
          page('翻訳を原文と比べる', '/preview/compare'),
          page('表示とショートカットキー', '/preview/display'),
          page('サンプルを触ってみる', '/samples'),
        ],
      },
      {
        text: 'リファレンス',
        items: [
          page('ツールの一覧', '/reference/tools'),
          page('警告とエラー', '/reference/messages'),
          page('設定とファイル', '/reference/settings'),
          page('安全のしくみと制限', '/reference/safety'),
        ],
      },
    ],
    socialLinks: [{ icon: 'github', link: REPOSITORY }],
    search: {
      provider: 'local',
      options: {
        miniSearch: {
          // Japanese has no spaces between words, so every two letters count as one.
          options: {
            tokenize: (text) =>
              text
                .toLowerCase()
                .split(/[\s\p{P}\p{S}]+/u)
                .flatMap((word) =>
                  /[^\p{ASCII}]/u.test(word) && word.length > 2
                    ? Array.from({ length: word.length - 1 }, (_, i) => word.slice(i, i + 2))
                    : [word],
                )
                .filter(Boolean),
          },
          searchOptions: { combineWith: 'AND' },
        },
        translations: {
          button: { buttonText: '検索', buttonAriaLabel: '検索' },
          modal: {
            noResultsText: '見つかりませんでした',
            resetButtonTitle: '消す',
            backButtonTitle: '閉じる',
            displayDetails: '詳しく表示',
            footer: { selectText: '開く', navigateText: '移動', closeText: '閉じる' },
          },
        },
      },
    },
    outline: { label: 'このページの内容', level: [2, 3] },
    docFooter: { prev: '前のページ', next: '次のページ' },
    darkModeSwitchLabel: 'ダークモード',
    darkModeSwitchTitle: 'ダークモードにする',
    lightModeSwitchTitle: 'ライトモードにする',
    sidebarMenuLabel: 'メニュー',
    returnToTopLabel: '上に戻る',
    externalLinkIcon: true,
    notFound: {
      title: 'ページが見つかりません',
      quote: 'URL が変わったか、ページがなくなりました。',
      linkText: 'トップに戻る',
      linkLabel: 'トップに戻る',
    },
  },
});
