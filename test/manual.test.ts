import path from 'node:path';
import { beforeAll, expect, it } from 'vitest';
import { createMarkdownRenderer, type MarkdownRenderer } from 'vitepress';
// @ts-expect-error It has no types, as VitePress reads it as it is.
import { manualParts } from '../docs/.vitepress/markdown.mjs';

let md: MarkdownRenderer;
beforeAll(async () => {
  const docs = path.resolve(import.meta.dirname, '../docs');
  md = await createMarkdownRenderer(docs, { config: manualParts as (md: unknown) => void });
});

it('sets the number of a step apart and keeps the address of its heading', () => {
  const html = md.render('## 1. Claude に頼む\n\n## 2 つの列\n');
  expect(html).toContain('<span class="step">1<i>. </i></span>Claude に頼む');
  expect(html).toContain('id="_1-claude-に頼む"');
  expect(html.match(/class="step"/g)).toHaveLength(1);
});

it.each([
  ['option + S', ['option', 'S']],
  ['option + +', ['option', '+']],
  ['Ctrl+A', ['Ctrl', 'A']],
  ['⌘V', ['⌘', 'V']],
  ['⌘ + Enter', ['⌘', 'Enter']],
  ['Alt', ['Alt']],
])('draws `%s` as keys', (text, keys) => {
  const html = md.renderInline(`\`${text}\``);
  expect([...html.matchAll(/<kbd>(.*?)<\/kbd>/g)].map((m) => m[1])).toEqual(keys);
});

it.each(['+', 'Public', 'options', 'pnpm build'])('leaves `%s` as code', (text) => {
  expect(md.renderInline(`\`${text}\``)).toContain(`${text}</code>`);
});

it('names the cells of a table that has more than two columns', () => {
  const row = (...cells: string[]) => `|${cells.join('|')}|\n`;
  const wide = md.render(row('手順', 'する人', '回数') + row('-', '-', '-') + row('a', 'b', 'c'));
  expect(wide).toMatch(/<td role="cell">a<.*<td role="cell" data-label="する人">b<.*"回数">c</s);
  const narrow = md.render(row('項目', '値') + row('-', '-') + row('a', 'b'));
  expect(narrow).not.toContain('data-label');
});

it('offers to copy what can be said to Claude, and to enlarge a picture', () => {
  expect(md.render('> 直して\n')).toMatch(/class="ask".*class="copy-ask".*<blockquote>.*直して/s);
  expect(md.render('![画面](./a.png)\n')).toMatch(
    /<button class="picture"[^>]*><img [^>]*alt="画面"/,
  );
});
