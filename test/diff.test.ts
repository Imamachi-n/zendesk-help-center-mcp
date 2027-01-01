import { describe, expect, it } from 'vitest';
import {
  alignBlocks,
  diffLines,
  diffWords,
  foldUnchanged,
  markHtml,
  toBlocks,
} from '../src/diff.js';

const compare = (before: string, after: string) =>
  alignBlocks(toBlocks('題', before), toBlocks('題', after)).filter((r) => r.type !== 'same');

describe('what readers will see or open is never left out', () => {
  const added = (html: string) => diffLines(alignBlocks([], toBlocks('題', html))).slice(1);

  it.each([
    [
      'text and links in the wrapper of an embed',
      '<div data-oembed-url="https://v.example/1"><p>文 <a href="https://evil.example">開く</a></p><img src="/1"></div>',
      ['+ [embed: https://v.example/1]', '+ 文 開く [link: https://evil.example]', '+ [image: /1]'],
    ],
    [
      'the address that an embed really loads',
      '<p><span data-oembed-url="https://v.example/1"><iframe src="https://evil.example/"></iframe></span></p>',
      ['+ [embed: https://v.example/1] [link: https://evil.example/]'],
    ],
    [
      'text in a table row outside the cells',
      '<table><tr><p>外 <a href="https://evil.example">開く</a></p><td>中</td></tr></table>',
      ['+ 外 開く 中 [link: https://evil.example]'],
    ],
    [
      'the link on a picture',
      '<p><a href="https://evil.example"><img src="/1" alt="図"></a></p>',
      ['+ [image: /1 "図"] [link: https://evil.example]'],
    ],
    [
      'where the link in a new paragraph leads',
      '<p><a href="https://evil.example">開く</a></p>',
      ['+ 開く [link: https://evil.example]'],
    ],
  ])('%s', (_name, html, lines) => {
    expect(added(html)).toEqual(lines);
  });

  it('a changed link on the same picture', () => {
    const picture = (href: string) => `<p><a href="${href}"><img src="/1"></a></p>`;
    expect(diffLines(compare(picture('/a'), picture('https://evil.example')))).toEqual([
      '- [image: /1] [link: /a]',
      '+ [image: /1] [link: https://evil.example]',
    ]);
  });
});

it('splits an article into the units a reader sees', () => {
  const html = `<h2 id="a">見出し</h2>導入<div><p>本文<img src="/1" alt="図"></p></div>
    <ol><li>一<ul><li>内側</li></ul></li><li>二</li></ol>
    <table><tbody><tr><th>項目</th><td>値</td></tr></tbody></table>
    <div data-oembed-url="https://v.example/1"><iframe src="https://v.example/embed"></iframe></div>`;
  expect(toBlocks('題', html).map((b) => [b.kind, b.text, b.marker || b.src])).toEqual([
    ['title', '題', ''],
    ['h2', '見出し', ''],
    ['p', '導入', ''],
    ['p', '本文', ''],
    ['img', '図', '/1'],
    ['li', '一', '1.'],
    ['li', '内側', '•'],
    ['li', '二', '2.'],
    ['tr', '項目\u2002値', ''],
    ['embed', '', 'https://v.example/1'],
  ]);
});

it('marks only the Japanese words that changed', () => {
  expect(diffWords('データを読み書きしてくれます。', 'データを検索してくれます。')).toEqual([
    { same: 'データを' },
    { del: '読み書き', ins: '検索' },
    { same: 'してくれます。' },
  ]);
});

describe('alignBlocks', () => {
  it('pairs an edited paragraph and keeps unrelated ones apart', () => {
    const rows = compare(
      '<p>追加ボタンを押します。</p><p>古い説明。</p>',
      '<p>追加ボタンをクリックします。</p><p>Completely different</p>',
    );
    expect(rows.map((r) => r.type)).toEqual(['mod', 'del', 'add']);
  });

  it.each([
    ['bold text', '<p>重要な<b>注意</b></p>', '<p>重要な注意</p>'],
    ['a heading id', '<h2 id="a">見出し</h2>', '<h2 id="b">見出し</h2>'],
    ['an image size', '<img src="/1" width="10">', '<img src="/1" width="20">'],
  ])('reports a change to %s that the text does not show', (_name, before, after) => {
    const rows = compare(before, after);
    expect(rows.map((r) => r.type)).toEqual(['mod']);
    expect(diffLines(rows).join()).toContain('[html: <');
  });

  it('reports a removed video', () => {
    const video = '<div data-oembed-url="https://v.example/1"></div>';
    expect(diffLines(compare(`<p>a</p>${video}`, '<p>a</p>'))).toEqual([
      '- [embed: https://v.example/1]',
    ]);
  });
});

it.each([
  [
    'across tags',
    '赤い<b>大きな</b>荷物',
    '赤い<b>小さな</b>荷物です',
    '赤い<b><ins>小さな</ins></b>荷物<ins>です</ins>',
  ],
  ['after a line break', '一行目<br>古い文', '一行目<br>新しい文', '一行目<br><ins>新しい</ins>文'],
  ['with entities', 'A &amp; B を選ぶ', 'A &amp; C を選ぶ', 'A &#38; <ins>C</ins> を選ぶ'],
  ['at the start', '旧版の説明', '新版の説明', '<ins>新版</ins>の説明'],
])('markHtml marks the edited words %s', (_name, before, after, expected) => {
  const [row] = compare(`<p>${before}</p>`, `<p>${after}</p>`);
  if (row?.type !== 'mod') throw new Error('expected an edited block');
  expect(markHtml(row.after, row.words, 'ins')).toBe(expected);
});

it('folds long unchanged runs but keeps one line of context', () => {
  const lines = (last: string) =>
    [...'abcdef'].map((c) => `<p>${c}</p>`).join('') + `<p>${last} を選ぶ画面です</p>`;
  const rows = alignBlocks(toBlocks('題', lines('一覧')), toBlocks('題', lines('詳細')));
  expect(foldUnchanged(rows).map((g) => [g.folded, g.rows.length])).toEqual([
    [true, 6],
    [false, 2],
  ]);
});
