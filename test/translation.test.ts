import { describe, expect, it } from 'vitest';
import { toBlocks } from '../src/diff.js';
import { pairTranslation, translationWarnings } from '../src/translation.js';

const pair = (source: string, translation: string) =>
  pairTranslation(toBlocks('題', source), toBlocks('Title', translation));
const problems = (source: string, translation: string) =>
  pair(source, translation)
    .filter((p) => p.problem)
    .map((p) => [p.problem, (p.translation ?? p.source)?.text]);

it('lines up paragraphs by structure, since the text differs', () => {
  const pairs = pair(
    '<h2>招待</h2><p>押します。</p><ul><li>一</li><li>二</li></ul>',
    '<h2>Invite</h2><p>Click it.</p><ul><li>One</li><li>Two</li></ul>',
  );
  expect(pairs.map((p) => [p.source?.text, p.translation?.text])).toEqual([
    ['題', 'Title'],
    ['招待', 'Invite'],
    ['押します。', 'Click it.'],
    ['一', 'One'],
    ['二', 'Two'],
  ]);
  expect(translationWarnings(pairs)).toEqual([]);
});

it('keeps a missing paragraph from shifting the sections after it', () => {
  const source = '<h2>A</h2><p>一</p><p>二</p><h2>B</h2><p>三</p>';
  const pairs = pair(source, '<h2>A</h2><p>One</p><h2>B</h2><p>Three</p><p>Extra</p>');
  expect(pairs.find((p) => p.source?.text === '三')?.translation?.text).toBe('Three');
  expect(pairs.filter((p) => p.problem).map((p) => p.problem)).toEqual(['missing', 'extra']);
});

describe('untranslated text', () => {
  it('is reported, whether Japanese or a long sentence', () => {
    expect(problems('<p>保存する</p>', '<p>保存する</p>')).toEqual([['untranslated', '保存する']]);
    const english = 'This sentence was copied without being translated.';
    expect(problems(`<p>${english}</p>`, `<p>${english}</p>`)).toEqual([['untranslated', english]]);
  });

  it.each(['OAuth', 'FAQ', 'https://example.com/a/very/long/path'])('may be %s', (text) => {
    expect(problems(`<p>${text}</p>`, `<p>${text}</p>`)).toEqual([]);
  });
});

it('reports lost and invented links, but not links to the same article in another language', () => {
  const a = (href: string) => `<p><a href="${href}">x</a></p>`;
  const from = 'https://example.zendesk.com/hc/ja/articles/1-題';
  const to = 'https://example.zendesk.com/hc/en-us/articles/1-Title';
  expect(translationWarnings(pair(a(from), a(to)))).toEqual([]);
  expect(translationWarnings(pair(a('#top'), a('#other')))).toEqual([]);
  expect(translationWarnings(pair(a('https://a.example/'), a('https://b.example/')))).toEqual([
    expect.stringContaining('https://a.example/'),
    expect.stringContaining('原文にないリンクが翻訳にある: https://b.example/'),
  ]);
});
