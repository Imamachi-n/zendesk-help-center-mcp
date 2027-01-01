import { existsSync, readFileSync, readdirSync } from 'node:fs';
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

it('shows every picture of docs/images in the README', () => {
  const shown = targets('README.md').filter((t) => t.startsWith('docs/images/'));
  const pictures = readdirSync(path.join(root, 'docs/images')).map((f) => `docs/images/${f}`);
  expect(shown.sort()).toEqual(pictures.sort());
});
