import { mkdir, mkdtemp, readFile, realpath, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Client } from '@modelcontextprotocol/client';
import { InMemoryTransport } from '@modelcontextprotocol/server';
import { beforeEach, describe, expect, it } from 'vitest';
import { Articles } from '../src/articles.js';
import { createServer } from '../src/server.js';
import { ZendeskClient } from '../src/zendesk.js';
import { FakeZendesk } from './fake-zendesk.js';

let zendesk: FakeZendesk;
let workspace: string;
let client: Client;

beforeEach(async () => {
  zendesk = new FakeZendesk();
  const base = await realpath(await mkdtemp(path.join(tmpdir(), 'zhc-')));
  workspace = path.join(base, 'workspace');
  await mkdir(workspace);
  const articles = new Articles(
    { subdomain: 'example', workspace },
    new ZendeskClient('example', zendesk.fetch),
  );
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  client = new Client({ name: 'test', version: '0' });
  await createServer(articles).connect(serverSide);
  await client.connect(clientSide);
});

async function call(name: string, args: Record<string, unknown>) {
  const result = await client.callTool({ name, arguments: args });
  const [first] = result.content;
  const text = first?.type === 'text' ? first.text : '';
  return { isError: result.isError ?? false, text };
}
async function ok(name: string, args: Record<string, unknown>) {
  const { isError, text } = await call(name, args);
  expect(isError, text).toBe(false);
  return JSON.parse(text);
}
async function fails(name: string, args: Record<string, unknown>) {
  const { isError, text } = await call(name, args);
  expect(isError, text).toBe(true);
  return text;
}
async function edit(locale: string, change: (html: string) => string) {
  const dir = path.join(workspace, 'articles/100', locale);
  const html = await readFile(path.join(dir, 'current.html'), 'utf8');
  await writeFile(path.join(dir, 'new.html'), change(html));
  return `articles/100/${locale}/new.html`;
}
const preview = (body_path: string, extra: Record<string, unknown> = {}) => ({
  article_id: 100,
  locale: 'ja',
  body_path,
  ...extra,
});

it('offers only tools that cannot write to Zendesk', async () => {
  const { tools } = await client.listTools();
  expect(tools.map((t) => t.name).sort()).toEqual([
    'check_locales',
    'get_article',
    'preview_change',
    'search_articles',
  ]);
});

it('searches without returning bodies or markup', async () => {
  const result = await ok('search_articles', { query: '招待', locale: 'JA' });
  expect(result.results[0]).toMatchObject({ id: 100, snippet: 'メンバーを招待' });
  expect(JSON.stringify(result)).not.toContain('BODY SHOULD NOT');
  expect(zendesk.requests[0]?.url.searchParams.get('locale')).toBe('ja');
});

describe('get_article', () => {
  it('saves each translation exactly as published and returns an outline', async () => {
    const result = await ok('get_article', { article_id: 100 });
    expect(result.translations.map((t: { locale: string }) => t.locale)).toEqual(['ja', 'en-us']);
    expect(result.translations[0]).toMatchObject({ headings: ['## 招待'], images: 1 });
    expect(await readFile(result.translations[0].file, 'utf8')).toBe(zendesk.article.ja?.body);
  });

  it('reports requested locales that are not public', async () => {
    const result = await ok('get_article', { article_id: 100, locales: ['ja', 'th'] });
    expect(result.notPublic).toEqual(['th']);
  });

  it('leaves edited files alone when fetched again', async () => {
    await ok('get_article', { article_id: 100 });
    const file = await edit('ja', () => 'my edit');
    await ok('get_article', { article_id: 100 });
    expect(await readFile(path.join(workspace, file), 'utf8')).toBe('my edit');
  });

  it('rejects a locale that would escape the workspace', async () => {
    await fails('get_article', { article_id: 100, locales: ['../../x'] });
    expect(zendesk.requests).toEqual([]);
  });
});

it('check_locales walks every parent section and the category', async () => {
  zendesk.article.th = { title: 'เชิญ', body: '<p>เพิ่ม</p>' };
  zendesk.containers['categories/1'] = ['ja'];
  const { locales } = await ok('check_locales', { article_id: 100 });
  expect(locales).toMatchObject([
    { locale: 'ja', translated: true, reachable: true },
    { locale: 'en-us', translated: true, reachable: false, missingContainers: ['category 1'] },
    {
      locale: 'th',
      translated: true,
      reachable: false,
      missingContainers: ['section 20', 'category 1'],
    },
  ]);
});

it('reads an article that is not public in the default locale', async () => {
  delete zendesk.article.ja;
  zendesk.containers['sections/20'] = ['en-us'];
  const result = await ok('get_article', { article_id: 100 });
  expect(result.translations.map((t: { locale: string }) => t.locale)).toEqual(['en-us']);
  const { locales } = await ok('check_locales', { article_id: 100 });
  expect(locales[1]).toMatchObject({ locale: 'en-us', reachable: true });
});

describe('preview_change', () => {
  beforeEach(() => ok('get_article', { article_id: 100 }));

  it('shows the diff and stores exactly the previewed content', async () => {
    const file = await edit('ja', (html) => html.replace('追加」を', '招待」を'));
    const result = await ok('preview_change', preview(file));
    expect(result).toMatchObject({
      kind: 'update_translation',
      warnings: [],
      diff: ['- 「追加」を押します。', '+ 「招待」を押します。'],
    });
    const after = path.join(path.dirname(result.previewFile), 'after.html');
    expect(await readFile(after, 'utf8')).toBe(await readFile(path.join(workspace, file), 'utf8'));
  });

  it('gives the same id for the same content and a new id for any change', async () => {
    const file = await edit('ja', (html) => `${html}<p>a</p>`);
    const first = await ok('preview_change', preview(file));
    expect((await ok('preview_change', preview(file))).changeId).toBe(first.changeId);
    const retitled = await ok('preview_change', preview(file, { title: '新しい題' }));
    expect(retitled.changeId).not.toBe(first.changeId);
    await edit('ja', (html) => `${html}<p>b</p>`);
    expect((await ok('preview_change', preview(file))).changeId).not.toBe(first.changeId);
  });

  it('warns about what readers would lose', async () => {
    const file = await edit(
      'ja',
      () => '<h2>招待</h2><p onclick="x()">説明</p><img src="local.png">',
    );
    const { warnings } = await ok('preview_change', preview(file));
    expect(warnings).toEqual([
      expect.stringContaining('h_invite'),
      expect.stringContaining('/hc/article_attachments/1'),
      expect.stringContaining('local.png'),
      expect.stringContaining('inline event handler'),
    ]);
  });

  it('points out edits that the text diff cannot show', async () => {
    const file = await edit('ja', (html) => html.replace('#h_invite', 'https://example.com/'));
    const result = await ok('preview_change', preview(file));
    expect(result.diff).toEqual([]);
    expect(result.linksAdded).toEqual(['https://example.com/']);
    expect(result.warnings[0]).toContain('Only markup changed');
  });

  it('stops when the article changed after it was fetched', async () => {
    const file = await edit('ja', (html) => `${html}<p>a</p>`);
    zendesk.article.ja!.body += '<p>someone else</p>';
    expect(await fails('preview_change', preview(file))).toContain('changed after it was fetched');
  });

  it('stops when nothing changed', async () => {
    const file = await edit('ja', (html) => html);
    expect(await fails('preview_change', preview(file))).toContain('Nothing changed');
  });

  it('previews a new translation and warns that its section is not translated', async () => {
    const file = path.join(workspace, 'th.html');
    await writeFile(file, '<p>เพิ่ม</p>');
    expect(await fails('preview_change', preview(file, { locale: 'th' }))).toContain('title');
    const result = await ok('preview_change', preview(file, { locale: 'th', title: 'เชิญ' }));
    expect(result.kind).toBe('add_translation');
    expect(result.warnings).toEqual([expect.stringContaining('section 20')]);
  });

  it('refuses files outside the workspace, including through a symlink', async () => {
    const secret = path.join(path.dirname(workspace), 'secret.html');
    await writeFile(secret, 'secret');
    await symlink(secret, path.join(workspace, 'link.html'));
    for (const file of [secret, '../secret.html', 'link.html']) {
      expect(await fails('preview_change', preview(file))).toContain('outside the workspace');
    }
  });

  it('keeps article HTML inside sandboxed frames in the preview page', async () => {
    const file = await edit('ja', () => '<p>x</p>"><script>alert(1)</script>');
    const { previewFile } = await ok('preview_change', preview(file));
    const page = await readFile(previewFile, 'utf8');
    expect(page).not.toContain('<script>');
    expect(page.match(/<iframe sandbox="" /g)).toHaveLength(2);
  });
});

it.each([
  [401, {}, 'draft or restricted'],
  [404, {}, 'not public'],
  [429, { 'retry-after': '7' }, 'retry after 7 seconds'],
])('explains HTTP %i', async (status, headers, message) => {
  zendesk.override = () => new Response('{}', { status, headers });
  expect(await fails('get_article', { article_id: 100 })).toContain(message);
});

it('reports an unexpected response instead of guessing', async () => {
  zendesk.override = () => new Response('<html>challenge</html>');
  expect(await fails('search_articles', { query: 'x' })).toContain('Unexpected response');
});
