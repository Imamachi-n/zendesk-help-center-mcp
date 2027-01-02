import { existsSync, globSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';

const root = path.resolve(import.meta.dirname, '..');
const targets = (file: string) =>
  [...readFileSync(path.join(root, file), 'utf8').matchAll(/\]\(([^)\s]+)\)/g)].map((m) => m[1]!);

it.each(['README.md', 'AGENTS.md'])('%s links only to files that exist', (file) => {
  const files = targets(file).filter((t) => !/^(https?:|#)/.test(t));
  expect(files.length).toBeGreaterThan(0);
  expect(files.filter((f) => !existsSync(path.join(root, f.replace(/#.*/, ''))))).toEqual([]);
});

it('links from the README only to pages of the manual that exist', () => {
  const manual = 'https://imamachi-n.github.io/zendesk-help-center-mcp/';
  const pages = targets('README.md')
    .filter((t) => t.startsWith(manual))
    .map((t) => t.slice(manual.length));
  expect(pages.length).toBeGreaterThan(0);
  // The samples are made by scripts/samples.mjs.
  const made = ['samples/update.html', 'samples/new.html'];
  expect(
    pages.filter(
      (p) => !made.includes(p) && !existsSync(path.join(root, 'docs', `${p || 'index'}.md`)),
    ),
  ).toEqual([]);
});

it('has the same colors in the manual as in the preview', () => {
  const colors = (file: string, dark: RegExp) => {
    const text = readFileSync(path.join(root, file), 'utf8');
    const from = text.search(dark);
    return [text.slice(0, from), text.slice(from, text.indexOf('}', from))].map((part) =>
      Object.fromEntries([...part.matchAll(/(--[a-z-]+):\s*(#\w+)/g)].map((m) => [m[1], m[2]])),
    );
  };
  const preview = colors('src/preview-assets.ts', /:root\[data-theme=dark\]/);
  const manual = colors('docs/.vitepress/theme/style.css', /^\.dark \{/m);
  expect(Object.keys(preview[0]!)).toContain('--before-ink');
  expect(Object.keys(preview[1]!)).toEqual(Object.keys(preview[0]!));
  expect(manual).toMatchObject(preview);
});

it('shows every picture of docs/images in the README or the manual', () => {
  const pages = ['README.md', ...globSync('docs/*/*.md', { cwd: root })];
  const shown = pages.flatMap((page) =>
    targets(page).map((t) => path.join(path.dirname(page), t).split(path.sep).join('/')),
  );
  const site = ['.vitepress/theme/Home.vue', '.vitepress/config.mjs', 'samples.md']
    .map((f) => readFileSync(path.join(root, 'docs', f), 'utf8'))
    .join('\n');
  const pictures = readdirSync(path.join(root, 'docs/images')).map((f) => `docs/images/${f}`);
  expect(pictures.filter((p) => !shown.includes(p) && !site.includes(p.slice(5)))).toEqual([]);
});
