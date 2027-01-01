// This repository is public. Looks for private information in what is staged or committed, and in the
// commit message when its file is given. The terms of your own company go in .private-terms, one regular
// expression per line. Git ignores that file, because the list itself would reveal them.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const own = path.join(root, '.private-terms');
const patterns = {
  'a home folder': /\/(?:Users|home)\/[A-Za-z]/,
  'a real Zendesk subdomain': /\b(?!(?:a|example|support|developer)\.)[a-z0-9-]+\.zendesk\.com/i,
  'a real Zendesk id': /\b\d{11,16}\b/,
  'an email address': /\b(?!noreply@)[\w.%+-]+@(?!example\.)[a-z0-9-]+\.[a-z]{2,}/i,
};
if (existsSync(own)) {
  for (const term of readFileSync(own, 'utf8').split('\n')) {
    if (term.trim())
      patterns[`"${term.trim()}" from .private-terms`] = new RegExp(term.trim(), 'i');
  }
}

const git = (...args) => {
  const { status, stdout, stderr } = spawnSync('git', args, {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 1 << 28,
  });
  // git grep ends with 1 when it finds nothing.
  if (status > 1 || status === null) throw new Error(stderr || `git ${args[0]} failed`);
  return stdout.split('\n').filter(Boolean);
};
const lines = git('grep', '--cached', '-nI', '-e', '', '--', ':!pnpm-lock.yaml');
const [message] = process.argv.slice(2);
if (message) {
  const text = readFileSync(message, 'utf8').split('\n');
  lines.push(
    ...text.filter((l) => !l.startsWith('#')).map((l, i) => `commit message:${i + 1}:${l}`),
  );
}

const found = lines.flatMap((line) =>
  Object.entries(patterns)
    .filter(([, pattern]) => pattern.test(line.replace(/^[^:]+:\d+:/, '')))
    .map(([what]) => `${line.slice(0, 160)}\n  looks like ${what}`),
);
// Nothing here can read a picture, so only those that scripts/screenshots.mjs draws are allowed.
const pictures = git('ls-files', '--cached').filter(
  (f) =>
    /\.(png|jpe?g|gif|webp|avif|bmp|svg|pdf|mp4|mov|webm)$/i.test(f) &&
    !f.startsWith('docs/images/'),
);
found.push(...pictures.map((f) => `${f}\n  is a picture outside docs/images (see AGENTS.md)`));
if (found.length) {
  console.error(`Private information must not be committed here:\n${found.join('\n')}`);
  process.exit(1);
}
