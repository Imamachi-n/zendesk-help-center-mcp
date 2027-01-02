import { describe, expect, it } from 'vitest';
import {
  alignBlocks,
  diffLines,
  diffWords,
  foldUnchanged,
  markHtml,
  mergeHtml,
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

it.each([
  [
    'in front of the new ones',
    '<p>朝 8:00 から</p>',
    '<p>朝 7:30 から</p>',
    '朝 <del data-gone>8:00</del><ins>7:30</ins> から',
  ],
  [
    'where nothing replaces them',
    '<p>すぐに、必ず押します</p>',
    '<p>すぐに押します</p>',
    'すぐに<del data-gone>、必ず</del>押します',
  ],
  [
    'at the end',
    '<p>ここを押します。急いで</p>',
    '<p>ここを押します。</p>',
    'ここを押します。<del data-gone>急いで</del>',
  ],
  [
    'before a tag',
    '<p>古い<b>画面</b>を開きます</p>',
    '<p>新しい<b>画面</b>を開きます</p>',
    '<del data-gone>古い</del><ins>新しい</ins><b>画面</b>を開きます',
  ],
  [
    'as text, never as tags',
    '<p>A &lt;b&gt; を選ぶ画面です</p>',
    '<p>A を選ぶ画面です</p>',
    'A <del data-gone>&#60;b&#62; </del>を選ぶ画面です',
  ],
  [
    'in the cell where they were',
    '<table><tr><td>けやき</td><td>6 人</td><td>電話</td></tr></table>',
    '<table><tr><td>けやき</td><td>8 人</td><td></td></tr></table>',
    '<span data-cell="td">けやき</span>\u2002<span data-cell="td"><del data-gone>6</del><ins>8</ins> 人</span>\u2002<span data-cell="td"><del data-gone>電話</del></span>',
  ],
])('mergeHtml puts the old words %s', (_name, before, after, expected) => {
  const [row] = compare(before, after);
  if (row?.type !== 'mod') throw new Error('expected an edited block');
  expect(mergeHtml(row.before, row.after, row.words)).toBe(expected);
});

it('mergeHtml leaves alone what cannot be one', () => {
  const merged = (before: string, after: string) => {
    const [row] = compare(before, after);
    if (row?.type !== 'mod') throw new Error('expected an edited block');
    return mergeHtml(row.before, row.after, row.words);
  };
  expect(merged('<p><img src="/1"></p>', '<p><img src="/2"></p>')).toBeUndefined();
  const row = (cells: string) => `<table><tr>${cells}</tr></table>`;
  expect(
    merged(
      row('<td>会議室の名前</td><td>階</td>'),
      row('<td>会議室の名前</td><td>階</td><td>人</td>'),
    ),
  ).toBeUndefined();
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
