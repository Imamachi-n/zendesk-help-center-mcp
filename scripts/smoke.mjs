// Runs the built server over stdio against a real Help Center. Read-only: nothing is written to Zendesk.
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';

const articleId = Number(process.argv[2]);
if (!process.env.ZENDESK_SUBDOMAIN || !Number.isSafeInteger(articleId) || articleId <= 0) {
  console.error('Usage: ZENDESK_SUBDOMAIN=example pnpm smoke <article id>');
  process.exit(1);
}

const workspace = await mkdtemp(path.join(tmpdir(), 'zhc-smoke-'));
const client = new Client({ name: 'smoke', version: '0' });
await client.connect(
  new StdioClientTransport({
    command: process.execPath,
    args: [path.resolve(import.meta.dirname, '../dist/index.js')],
    env: { ...process.env, ZENDESK_HC_WORKSPACE: workspace, ZENDESK_HC_OPEN_PREVIEWS: 'off' },
  }),
);

async function call(name, args) {
  const started = Date.now();
  const result = await client.callTool({ name, arguments: args });
  const { text } = result.content[0];
  assert.ok(!result.isError, `${name}: ${text}`);
  console.log(`ok ${name} (${Date.now() - started} ms)`);
  return JSON.parse(text);
}

try {
  const article = await call('get_article', { article_id: articleId });
  const [translation] = article.translations;
  assert.ok(translation, 'the article has no public translation');

  const { locale, title, file } = translation;
  const found = await call('search_articles', { query: title, locale });
  assert.ok(found.count > 0, 'searching for the exact title found nothing');

  const { locales } = await call('check_locales', { article_id: articleId });
  assert.equal(locales.find((l) => l.locale === locale)?.status, 'published');

  const edited = path.join(path.dirname(file), 'new.html');
  await writeFile(edited, `${await readFile(file, 'utf8')}<p>smoke test</p>`);
  const change = await call('preview_change', {
    article_id: articleId,
    languages: [{ locale, body_path: edited }],
  });
  assert.deepEqual(change.diff, ['+ smoke test']);
  assert.deepEqual(change.warnings, []);
  console.log(`Preview: ${change.previewFile}`);
} finally {
  await client.close();
}
