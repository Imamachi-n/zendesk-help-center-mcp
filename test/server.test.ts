import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, realpath, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Client } from '@modelcontextprotocol/client';
import { InMemoryTransport } from '@modelcontextprotocol/server';
import { parse } from 'node-html-parser';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Articles } from '../src/articles.js';
import { createServer } from '../src/server.js';
import { Workspace } from '../src/workspace.js';
import { ZendeskClient } from '../src/zendesk.js';
import { FakeZendesk } from './fake-zendesk.js';

let zendesk: FakeZendesk;
let workspace: string;
let client: Client;
let token: string | undefined;
let logins: number;
let opened: string[];

beforeEach(async () => {
  zendesk = new FakeZendesk();
  token = undefined;
  const base = await realpath(await mkdtemp(path.join(tmpdir(), 'zhc-')));
  workspace = path.join(base, 'workspace');
  await mkdir(workspace);
  const articles = new Articles(
    { subdomain: 'example', workspace, clientId: 'client' },
    new ZendeskClient('example', { fetch: zendesk.fetch, accessToken: async () => token }),
  );
  logins = 0;
  opened = [];
  const login = async () => {
    logins++;
    token = 'token';
  };
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  client = new Client({ name: 'test', version: '0' });
  await createServer(articles, login, (url) => opened.push(url)).connect(serverSide);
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
const isHandler = (attribute: string) => /^on/i.test(attribute);
const preview = (body_path: string, extra: Record<string, unknown> = {}) => ({
  article_id: 100,
  languages: [{ locale: 'ja', body_path, ...extra }],
});

// Holds for every test in this file, whatever it does.
afterEach(() => {
  for (const { path: p, body } of zendesk.writes) {
    if (p.startsWith('/api/v2/guide/medias')) continue;
    expect((body.article ?? body.translation).draft).toBe(true);
  }
});

it('says the version of package.json', async () => {
  const file = await readFile(path.resolve(import.meta.dirname, '../package.json'), 'utf8');
  expect(client.getServerVersion()?.version).toBe(JSON.parse(file).version);
});

it('offers no tool to publish, unpublish, archive or delete', async () => {
  const { tools } = await client.listTools();
  expect(tools.map((t) => t.name).sort()).toEqual([
    'check_locales',
    'get_article',
    'get_comments',
    'list_sections',
    'log_in',
    'preview_change',
    'preview_new_article',
    'save_draft',
    'search_articles',
    'upload_image',
  ]);
});

it('searches without returning bodies or markup', async () => {
  const result = await ok('search_articles', { query: '招待', locale: 'JA' });
  expect(result.results[0]).toMatchObject({ id: 100, snippet: 'メンバーを招待' });
  expect(JSON.stringify(result)).not.toContain('BODY SHOULD NOT');
  expect(zendesk.requests[0]?.query.get('locale')).toBe('ja');
});

describe('get_comments', () => {
  const PNG =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const comment = (text: string, images: string[] = []) => ({
    locale: 'ja',
    section: '招待',
    paragraph: '段落',
    selected: '',
    text,
    images,
  });
  const send = (url: string, comments: unknown[]) =>
    fetch(`${url}/comments`, {
      method: 'POST',
      headers: { origin: new URL(url).origin, 'content-type': 'application/json' },
      body: JSON.stringify({ comments }),
    });
  const previewed = async (added: string) => {
    await ok('get_article', { article_id: 100 });
    return ok('preview_change', preview(await edit('ja', (html) => html + added)));
  };

  it('hands over text and pictures, and points the old page to the new preview', async () => {
    const first = await previewed('<p>a</p>');
    const waiting = client.callTool({ name: 'get_comments', arguments: { wait: true } });
    const state = async () => (await fetch(`${first.previewUrl}/state`)).json();
    await expect.poll(state).toEqual({ listening: true, unread: false });

    expect((await send(first.previewUrl, [comment('短く', [PNG]), comment('消して')])).status).toBe(
      200,
    );
    const { content } = await waiting;
    const { comments } = JSON.parse(content[0]?.type === 'text' ? content[0].text : '');
    expect(comments).toMatchObject([
      {
        comment: '短く',
        changeId: first.changeId,
        locale: 'ja',
        about: { section: '招待', paragraph: '段落' },
        images: [{ width: 1, height: 1 }],
      },
      { comment: '消して', images: [] },
    ]);
    expect(content[2]).toMatchObject({ type: 'image', mimeType: 'image/png' });
    // Inside the workspace, so the same picture can be uploaded for the article.
    const file = path.relative(workspace, comments[0].images[0].file);
    expect(file).toMatch(/^changes\/chg_\w+\/comments\/\w+\.png$/);
    expect(await state()).toEqual({ listening: false, unread: false });

    const second = await ok(
      'preview_change',
      preview(await edit('ja', (html) => `${html}<p>b</p>`)),
    );
    expect(await state()).toMatchObject({ newer: second.changeId });
    expect(await (await fetch(`${second.previewUrl}/state`)).json()).not.toHaveProperty('newer');
  });

  it('does not hold up the chat when nobody commented', async () => {
    await previewed('<p>a</p>');
    const result = await ok('get_comments', {});
    expect(result).toEqual({ comments: [], next: expect.stringContaining('End your reply') });
  });

  it('keeps comments that nobody was waiting for, also when a call is cancelled', async () => {
    const { previewUrl } = await previewed('<p>a</p>');
    const cancel = new AbortController();
    const cancelled = client.callTool(
      { name: 'get_comments', arguments: { wait: true } },
      { signal: cancel.signal },
    );
    const state = async () => (await fetch(`${previewUrl}/state`)).json();
    await expect.poll(state).toMatchObject({ listening: true });
    cancel.abort();
    await expect(cancelled).rejects.toThrow();
    await expect.poll(state).toMatchObject({ listening: false });

    await send(previewUrl, [comment('あとで')]);
    expect(await state()).toMatchObject({ unread: true });
    expect((await ok('get_comments', {})).comments).toMatchObject([{ comment: 'あとで' }]);
  });

  it('takes none of the comments when one cannot be used', async () => {
    const { previewUrl } = await previewed('<p>a</p>');
    const svg = `data:image/png;base64,${Buffer.from('<svg/>').toString('base64')}`;
    const response = await send(previewUrl, [comment('a'), comment('b', [svg])]);
    expect([response.status, await response.text()]).toEqual([
      400,
      expect.stringContaining('1 枚目の画像'),
    ]);
    expect((await send(previewUrl, [comment('  ')])).status).toBe(400);
    expect(await (await fetch(`${previewUrl}/state`)).json()).toMatchObject({ unread: false });
  });
});

it('opens every kind of preview, and has the client end its reply with the link', async () => {
  await ok('get_article', { article_id: 100 });
  const body_path = await edit('ja', (html) => `${html}<p>a</p>`);
  const previews = [
    await ok('preview_change', preview(body_path)),
    await ok('preview_change', {
      article_id: 100,
      languages: [
        { locale: 'ja', body_path },
        { locale: 'th', body_path, title: 'เชิญ' },
      ],
    }),
    await ok('preview_new_article', {
      section_id: 20,
      languages: [{ locale: 'ja', title: '新しい', body_path }],
    }),
  ];
  for (const { previewUrl, next } of previews) {
    expect(previewUrl).toMatch(/^http:/);
    expect(next).toContain(previewUrl);
    expect(next).toContain('last line');
    expect(next).toContain('has just been opened');
  }
  expect(opened).toEqual(previews.map((p) => p.previewUrl));
});

describe('get_article', () => {
  it('saves each translation exactly as published and returns an outline', async () => {
    const result = await ok('get_article', { article_id: 100 });
    expect(result.translations.map((t: { locale: string }) => t.locale)).toEqual(['ja', 'en-us']);
    expect(result.translations[0]).toMatchObject({ headings: ['## 招待'], images: 1 });
    expect(await readFile(result.translations[0].file, 'utf8')).toBe(zendesk.article.ja?.body);
  });

  it('links to the article in its source language, whichever translation comes first', async () => {
    const { ja, 'en-us': en } = zendesk.article;
    zendesk.articles[100]!.translations = { 'en-us': en!, ja: ja! };
    const { url } = await ok('get_article', { article_id: 100 });
    expect(url).toBe('https://example.zendesk.com/hc/ja/articles/100');
  });

  it('reports requested locales that do not exist', async () => {
    const result = await ok('get_article', { article_id: 100, locales: ['ja', 'th'] });
    expect(result.notFound).toEqual(['th']);
  });

  it('ignores its files in Git, but not in a folder that may be a repository', async () => {
    const files = { 'a.html': 'a' };
    const made = path.join(workspace, 'made');
    await new Workspace(made).write(path.join(made, '1'), files);
    expect(await readFile(path.join(made, '.gitignore'), 'utf8')).toBe('*\n');

    const existing = path.join(workspace, 'existing');
    await mkdir(existing);
    await writeFile(path.join(existing, '.gitignore'), 'dist\n');
    await new Workspace(existing).write(path.join(existing, '1'), files);
    expect(await readFile(path.join(existing, '.gitignore'), 'utf8')).toBe('dist\n');

    // Claude creates this one itself when it writes a new article.
    const standard = path.join(workspace, '.zendesk-help-center');
    await mkdir(standard);
    await new Workspace(standard).write(path.join(standard, '1'), files);
    expect(await readFile(path.join(standard, '.gitignore'), 'utf8')).toBe('*\n');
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
    { locale: 'ja', status: 'published', reachable: true },
    { locale: 'en-us', status: 'published', reachable: false, missingContainers: ['category 1'] },
    {
      locale: 'th',
      status: 'published',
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
      kind: 'update_published',
      canSaveAsDraft: false,
      warnings: [],
      diff: ['- 「追加」を押します。', '+ 「招待」を押します。'],
    });
    expect(await (await fetch(result.previewUrl)).text()).toBe(
      await readFile(result.previewFile, 'utf8'),
    );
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
      () => '<h2>招待</h2><p onclick="x()">説明</p><img src="file:///local.png">',
    );
    const { warnings } = await ok('preview_change', preview(file));
    expect(warnings).toEqual([
      expect.stringContaining('h_invite'),
      expect.stringContaining('/hc/article_attachments/1'),
      expect.stringContaining('local.png'),
      expect.stringContaining('スクリプト'),
    ]);
  });

  it.each([
    ['<a href="java&#10;script:x()">a</a>', 'スクリプト'],
    ['<iframe srcdoc="a"></iframe>', 'スクリプト'],
    ['<object data="https://example.com/"></object>', 'スクリプト'],
    ['<!-- a --!><p>b</p>', 'HTML コメント'],
  ])('warns about what the preview cannot show: %s', async (added, warning) => {
    const file = await edit('ja', (html) => `${html}<p>a</p>${added}`);
    const { warnings } = await ok('preview_change', preview(file));
    expect(warnings).toEqual([expect.stringContaining(warning)]);
  });

  it('shows a link that changed behind the same text', async () => {
    const file = await edit('ja', (html) => html.replace('#h_invite', 'https://example.com/'));
    const result = await ok('preview_change', preview(file));
    expect(result.diff).toEqual([
      '- 上へ [link: #h_invite]',
      '+ 上へ [link: https://example.com/]',
    ]);
    expect(result.linksAdded).toEqual(['https://example.com/']);
  });

  it('warns when the only change is one the diff cannot show', async () => {
    const file = await edit('ja', (html) => `<div class="wide">${html}</div>`);
    const result = await ok('preview_change', preview(file));
    expect(result.diff).toEqual([]);
    expect(result.warnings).toEqual([expect.stringContaining('差分に出ない')]);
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
    expect(result.warnings).toEqual([
      expect.stringContaining('翻訳にない段落'),
      expect.stringContaining('section 20'),
    ]);
    const page = await readFile(result.previewFile, 'utf8');
    expect(page).toContain('原文（日本語）');
    expect(page).toContain('追加」を押します。');
  });

  it('links to what Zendesk has now, in the editor if readers cannot open it', async () => {
    const link = async (file: string, more: Record<string, unknown> = {}) => {
      const { previewFile } = await ok('preview_change', preview(file, more));
      const a = parse(await readFile(previewFile, 'utf8')).querySelector('a.original')!;
      return [a.text, a.getAttribute('href')];
    };
    const published = await edit('ja', (html) => `${html}<p>a</p>`);
    const page = 'https://example.zendesk.com/hc/ja/articles/100';
    expect(await link(published)).toEqual(['公開中の記事を開く', page]);

    await writeFile(path.join(workspace, 'th.html'), '<p>เพิ่ม</p>');
    const thai = { locale: 'th', title: 'เชิญ' };
    expect(await link('th.html', thai)).toEqual(['原文の記事を開く', page]);

    token = 'token';
    zendesk.article.th = { title: 'เชิญ', body: '<p>เดิม</p>', draft: true };
    await ok('get_article', { article_id: 100, locale: 'th' });
    expect(await link('th.html', thai)).toEqual([
      '下書きを開く',
      'https://example.zendesk.com/knowledge/articles/100/th',
    ]);
  });

  it('refuses files outside the workspace, including through a symlink', async () => {
    const secret = path.join(path.dirname(workspace), 'secret.html');
    await writeFile(secret, 'secret');
    await symlink(secret, path.join(workspace, 'link.html'));
    for (const file of [secret, '../secret.html', 'link.html']) {
      expect(await fails('preview_change', preview(file))).toContain('outside the workspace');
    }
  });

  it('never lets article HTML run in the preview page', async () => {
    const hostile =
      '"><script>alert(1)</script><img src="https://example.com/x" onerror="alert(2)"><b>太字</b>';
    const file = await edit('ja', () => `<p>${hostile}</p>${hostile}`);
    const { previewFile } = await ok('preview_change', preview(file, { title: hostile }));
    const page = await readFile(previewFile, 'utf8');
    const scripts = [...page.matchAll(/<script>([^]*?)<\/script>/g)].map((m) => m[1] ?? '');
    expect(scripts).toHaveLength(1);
    const hash = createHash('sha256').update(scripts[0]!).digest('base64');
    expect(page).toContain(`script-src 'sha256-${hash}'`);
    const elements = parse(page).querySelectorAll('*');
    expect(elements.flatMap((el) => Object.keys(el.attributes)).filter(isHandler)).toEqual([]);
    expect(elements.filter((el) => el.tagName === 'B').map((el) => el.text)).not.toContain('太字');
    expect(page.match(/<iframe [^>]*sandbox="[^"]*"/g)).toHaveLength(1);
    expect(page).not.toContain('allow-scripts"');
  });

  it('shows article text as text in the outline, and marks the words that changed', async () => {
    const tag = (name: string) => `&lt;img src=x onerror=${name}&gt;`;
    const time = (word: string) => `<p>予約の画面を開いて、使いたい時間を${word}選びます。</p>`;
    const room = (word: string) => `<p>会議室の一覧を開いて、空いている部屋を${word}探します。</p>`;
    zendesk.article.ja!.body = `<p>${tag('removed')}</p><p>始め</p>${time(tag('old'))}${room('')}`;
    await ok('get_article', { article_id: 100 });
    const body = `<p>始め</p>${time('')}${room(tag('new'))}<p>${tag('added')}</p>`;
    const file = await edit('ja', () => body);
    const outline = async (args: Record<string, unknown>) => {
      const { previewFile } = await ok('preview_change', args);
      return parse(await readFile(previewFile, 'utf8')).querySelectorAll('.side .change');
    };
    const changes = await outline(preview(file));
    const labels = changes.map((el) => el.querySelector('b')!.text);
    expect(labels).toEqual(['削除', '変更', '変更', '追加']);
    expect(changes[1]!.querySelector('del')!.text).toBe('<img src=x onerror=old>');
    expect(changes[2]!.querySelector('ins')!.text).toBe('<img src=x onerror=new>');
    const copy = await edit('ja', (html) => html);
    const problems = await outline(preview(copy, { locale: 'th', title: 'ไทย' }));
    expect(problems.some((el) => el.text.includes('未翻訳'))).toBe(true);
    for (const el of [...changes, ...problems]) expect(el.querySelector('img')).toBeNull();
  });
});

it.each([
  [401, {}, 'draft or restricted'],
  [404, {}, 'not visible to you'],
  [429, { 'retry-after': '7' }, 'retry after 7 seconds'],
])('explains HTTP %i', async (status, headers, message) => {
  zendesk.override = () => new Response('{}', { status, headers });
  expect(await fails('get_article', { article_id: 100 })).toContain(message);
});

it('reports an unexpected response instead of guessing', async () => {
  zendesk.override = () => new Response('<html>challenge</html>');
  expect(await fails('search_articles', { query: 'x' })).toContain('Unexpected response');
});

describe('save_draft', () => {
  const save = (changeId: string) => ok('save_draft', { change_id: changeId });
  const newFile = async (html: string, name = 'article.html') => {
    await writeFile(path.join(workspace, name), html);
    return name;
  };
  const previewNew = async (html = '<h2>はじめに</h2><p><a href="/hc/ja">一覧</a></p>') =>
    ok('preview_new_article', {
      section_id: 20,
      languages: [{ locale: 'ja', title: '新しい記事', body_path: await newFile(html) }],
    });
  beforeEach(() => {
    token = 'token';
  });

  it('creates an article as a draft that no reader can see or is told about', async () => {
    const { changeId, kind } = await previewNew();
    expect(kind).toBe('create_article');
    const result = await save(changeId);
    expect(result).toMatchObject({ saved: true, status: 'draft', articleId: 201 });
    expect(result.changedByZendesk).toBeUndefined();
    expect(zendesk.writes).toMatchObject([
      {
        method: 'POST',
        path: 'ja/sections/20/articles',
        body: {
          article: {
            title: '新しい記事',
            user_segment_id: null,
            permission_group_id: 7,
            draft: true,
          },
          notify_subscribers: false,
        },
      },
    ]);
    token = undefined;
    expect(await fails('get_article', { article_id: 201 })).toContain('no translation you can see');
  });

  it('does not create the same article twice', async () => {
    const { changeId } = await previewNew();
    const { url } = await save(changeId);
    expect(await fails('save_draft', { change_id: changeId })).toContain(url);
    expect(zendesk.writes).toHaveLength(1);
  });

  it('adds a translation to a published article as a draft', async () => {
    const file = await newFile('<p>เพิ่ม</p>');
    const { changeId } = await ok('preview_change', preview(file, { locale: 'th', title: 'เชิญ' }));
    await save(changeId);
    expect(zendesk.article.th).toMatchObject({ title: 'เชิญ', draft: true });
    expect(zendesk.article.ja?.draft).toBeUndefined();
  });

  it('updates a draft, and lets it be edited again afterwards', async () => {
    zendesk.article.ja!.draft = true;
    await ok('get_article', { article_id: 100 });
    for (const word of ['一回目', '二回目']) {
      const file = await edit('ja', (html) => html.replace(/「.*?」/, `「${word}」`));
      const change = await ok('preview_change', preview(file));
      expect(change).toMatchObject({ kind: 'update_draft', canSaveAsDraft: true });
      await save(change.changeId);
      expect(zendesk.article.ja).toMatchObject({ draft: true });
      expect(zendesk.article.ja?.body).toContain(word);
    }
  });

  it('sends nothing for a published translation and hands over to a person', async () => {
    await ok('get_article', { article_id: 100 });
    const before = structuredClone(zendesk.article.ja);
    const file = await edit('ja', (html) => `${html}<p>追記</p>`);
    const { changeId } = await ok('preview_change', preview(file));
    const result = await save(changeId);
    expect(result.saved).toBe(false);
    expect(await readFile(result.pasteFile, 'utf8')).toContain('追記');
    expect(result.steps.join()).toContain('「公開」は押さない');
    expect(result.steps[0]).toContain(result.previewUrl);
    expect(zendesk.writes).toEqual([]);
    expect(zendesk.article.ja).toEqual(before);
  });

  it('sends nothing when a draft was published after the preview', async () => {
    zendesk.article.ja!.draft = true;
    await ok('get_article', { article_id: 100 });
    const { changeId } = await ok(
      'preview_change',
      preview(await edit('ja', (html) => `${html}<p>追記</p>`)),
    );
    zendesk.article.ja!.draft = false;
    expect(await fails('save_draft', { change_id: changeId })).toContain('after the preview');
    expect(zendesk.writes).toEqual([]);
  });

  it('checks again right before writing, in case it is published at the last moment', async () => {
    zendesk.article.ja!.draft = true;
    await ok('get_article', { article_id: 100 });
    const { changeId } = await ok(
      'preview_change',
      preview(await edit('ja', (html) => `${html}<p>追記</p>`)),
    );
    zendesk.override = ({ path: p }) => {
      if (p === 'articles/100/translations/ja') zendesk.article.ja!.draft = false;
      return undefined;
    };
    expect(await fails('save_draft', { change_id: changeId })).toContain('is published');
    expect(zendesk.writes).toEqual([]);
  });

  it('raises the alarm if Zendesk publishes a draft anyway', async () => {
    zendesk.ignoresDraft = true;
    const { changeId } = await previewNew();
    expect(await fails('save_draft', { change_id: changeId })).toContain('PUBLISHED');
    expect(zendesk.writes.map((w) => w.method)).toEqual(['POST', 'PUT']);
  });

  it('refuses files that were edited after the preview', async () => {
    const { changeId, previewFile } = await previewNew();
    await writeFile(path.join(path.dirname(previewFile), 'after.html'), '<p>別の内容</p>');
    expect(await fails('save_draft', { change_id: changeId })).toContain('do not match');
    expect(zendesk.writes).toEqual([]);
  });

  it('reports text that Zendesk dropped', async () => {
    zendesk.override = ({ method, body }) => {
      if (method === 'POST') body.article.body = '<h2>はじめに</h2>';
      return undefined;
    };
    const { changeId } = await previewNew('<h2>はじめに</h2><p>消える文</p>');
    const { changedByZendesk } = await save(changeId);
    expect(changedByZendesk.lost.join()).toContain('消える文');
  });

  it('asks for a login instead of writing anonymously', async () => {
    const { changeId } = await previewNew();
    token = undefined;
    const message = await fails('save_draft', { change_id: changeId });
    expect(message).toContain('needs a Zendesk login');
    expect(message).toContain('log_in');
    expect(zendesk.writes).toEqual([]);

    expect(await ok('log_in', {})).toEqual({ loggedIn: true });
    expect(logins).toBe(1);
    await save(changeId);
  });
});

it('list_sections shows where each section sits', async () => {
  expect((await ok('list_sections', {})).sections).toEqual([
    { id: 20, path: '使い方 > 節10 > 節20' },
    { id: 10, path: '使い方 > 節10' },
  ]);
});

describe('upload_image', () => {
  // 1x1 pixel PNG
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    'base64',
  );
  const put = (name: string, data: Buffer | string) => writeFile(path.join(workspace, name), data);
  beforeEach(() => {
    token = 'token';
  });

  it('stores the file and returns what to put in the article', async () => {
    await put('画面 1.png', png);
    const result = await ok('upload_image', { image_path: '画面 1.png' });
    expect(result).toMatchObject({ url: '/guide-media/KEY1', width: 1, height: 1 });
    expect(result.html).toContain('src="/guide-media/KEY1"');
    expect(Buffer.from(zendesk.stored[0]!.bytes)).toEqual(png);
    expect(zendesk.media).toEqual(['画面 1.png']);
  });

  it('never sends the login to the storage outside Zendesk', async () => {
    await put('a.png', png);
    await ok('upload_image', { image_path: 'a.png' });
    expect(zendesk.stored[0]!.headers).toMatchObject({ 'content-type': 'image/png' });
    expect(zendesk.stored[0]!.headers).not.toHaveProperty('authorization');
    expect(JSON.stringify(zendesk.stored[0]!.headers)).not.toContain('token');
  });

  it('uploads the same picture only once, whatever it is called', async () => {
    await put('a.png', png);
    await put('b.png', png);
    await ok('upload_image', { image_path: 'a.png' });
    const again = await ok('upload_image', { image_path: 'b.png' });
    expect(again).toMatchObject({ url: '/guide-media/KEY1', alreadyUploaded: true });
    expect(zendesk.media).toHaveLength(1);
  });

  it.each([
    ['a file that only claims to be a picture', 'secret.png', 'password=hunter2'],
    ['an SVG, which can contain scripts', 'a.svg', '<svg width="1" height="1"></svg>'],
  ])('refuses %s', async (_what, name, data) => {
    await put(name, data);
    expect(await fails('upload_image', { image_path: name })).toContain('is not a PNG');
    expect(zendesk.writes).toEqual([]);
  });

  it('refuses files outside the workspace, and uploads without a login', async () => {
    await writeFile(path.join(path.dirname(workspace), 'out.png'), png);
    expect(await fails('upload_image', { image_path: '../out.png' })).toContain('outside');
    token = undefined;
    await put('a.png', png);
    expect(await fails('upload_image', { image_path: 'a.png' })).toContain('needs a Zendesk login');
    expect(zendesk.writes).toEqual([]);
  });

  it('shows the picture in the preview and keeps it through saving', async () => {
    await put('a.png', png);
    const { html } = await ok('upload_image', { image_path: 'a.png' });
    await put('article.html', `<p>説明</p>${html}`);
    const change = await ok('preview_new_article', {
      section_id: 20,
      languages: [{ locale: 'ja', title: '新しい記事', body_path: 'article.html' }],
    });
    expect(change.warnings).toEqual([]);
    expect(await readFile(change.previewFile, 'utf8')).toContain(
      `data:image/png;base64,${png.toString('base64')}`,
    );
    const saved = await ok('save_draft', { change_id: change.changeId });
    expect(saved.changedByZendesk).toBeUndefined();
  });
});

describe('preview_change with several languages', () => {
  const english =
    '<h2 id="h_invite">Invite</h2><p>Click Add now.</p><p><img src="/hc/article_attachments/1" alt="Add"></p><p><a href="#h_invite">Up</a></p>';
  const thai =
    '<h2>เชิญ</h2><p>กดเพิ่ม</p><p><img src="/hc/article_attachments/1" alt="เพิ่ม"></p><p>ขึ้น</p>';
  const languages = [
    { locale: 'en-us', body_path: 'en.html' },
    { locale: 'th', body_path: 'th.html', title: 'เชิญ' },
  ];
  const previewAll = () => ok('preview_change', { article_id: 100, languages });
  beforeEach(async () => {
    token = 'token';
    zendesk.containers['sections/20'] = ['ja', 'en-us', 'th'];
    zendesk.article['en-us']!.draft = true;
    await ok('get_article', { article_id: 100 });
    await writeFile(path.join(workspace, 'en.html'), english);
    await writeFile(path.join(workspace, 'th.html'), thai);
  });

  it('puts every language on one page and saves them all with one id', async () => {
    const set = await previewAll();
    expect(set.languages).toMatchObject([
      { locale: 'en-us', kind: 'update_draft', warnings: [] },
      { locale: 'th', kind: 'add_translation', warnings: [] },
    ]);
    const page = await (await fetch(set.previewUrl)).text();
    expect(page.match(/data-view="/g)).toHaveLength(2);
    expect(page).toContain('Click Add now.');
    expect(page).toContain('กดเพิ่ม');

    const result = await ok('save_draft', { change_id: set.changeId });
    expect(result).toMatchObject({
      allSaved: true,
      languages: [
        { locale: 'en-us', saved: true },
        { locale: 'th', saved: true },
      ],
    });
    expect(zendesk.article['en-us']).toMatchObject({ draft: true });
    expect(zendesk.article.th).toMatchObject({ title: 'เชิญ', draft: true });
    expect(zendesk.article.ja?.draft).toBeUndefined();
  });

  it('stops at a failure, and continues from there when saved again', async () => {
    const { changeId } = await previewAll();
    let broken = true;
    zendesk.override = ({ method }) =>
      method === 'PUT' && broken ? new Response('{}', { status: 500 }) : undefined;
    const first = await ok('save_draft', { change_id: changeId });
    expect(first).toMatchObject({
      allSaved: false,
      languages: [
        { locale: 'en-us', saved: false, error: expect.stringContaining('500') },
        { locale: 'th', saved: false },
      ],
    });
    expect(zendesk.article.th).toBeUndefined();

    broken = false;
    await ok('save_draft', { change_id: changeId });
    const writes = zendesk.writes.length;
    const again = await ok('save_draft', { change_id: changeId });
    expect(again).toMatchObject({ allSaved: true, languages: [{ alreadySaved: true }, {}] });
    expect(zendesk.writes).toHaveLength(writes);
  });

  it('leaves a published language to a person but saves the others', async () => {
    zendesk.article['en-us']!.draft = false;
    const { changeId } = await previewAll();
    const result = await ok('save_draft', { change_id: changeId });
    expect(result).toMatchObject({
      allSaved: false,
      languages: [
        { locale: 'en-us', saved: false, pasteFile: expect.any(String) },
        { saved: true },
      ],
    });
    expect(zendesk.writes.map((w) => w.method)).toEqual(['POST']);
  });

  it('refuses a set whose list of changes was edited after the preview', async () => {
    const { changeId } = await previewAll();
    const file = path.join(workspace, 'changes', changeId, 'change.json');
    await writeFile(
      file,
      (await readFile(file, 'utf8')).replace('"locale": "th"', '"locale": "id"'),
    );
    expect(await fails('save_draft', { change_id: changeId })).toContain('do not match');
    expect(zendesk.writes).toEqual([]);
  });

  it('compares a translation with the source text edited in the same preview', async () => {
    await writeFile(path.join(workspace, 'ja.html'), `${zendesk.article.ja!.body}<p>追記</p>`);
    const set = await ok('preview_change', {
      article_id: 100,
      languages: [{ locale: 'ja', body_path: 'ja.html' }, languages[1]],
    });
    expect(set.languages[1].warnings).toEqual([expect.stringContaining('翻訳にない段落が 1 か所')]);
  });

  it('gives one language the id and the diff of its own change', async () => {
    const { languages: several } = await previewAll();
    const one = await ok('preview_change', { article_id: 100, languages: [languages[0]] });
    expect(one.diff).toContain('+ Click Add now.');
    expect(path.dirname(several[0].diffFile)).toBe(path.dirname(one.diffFile));
    expect(await ok('save_draft', { change_id: one.changeId })).toMatchObject({
      saved: true,
      locale: 'en-us',
    });
  });

  it('rejects the same language twice, no language, and one outside the list', async () => {
    const twice = [languages[1], { ...languages[1], locale: 'TH' }];
    expect(await fails('preview_change', { article_id: 100, languages: twice })).toContain('once');
    const none = await fails('preview_change', { article_id: 100, languages: [] });
    expect(none).toContain('languages');
    const outside = await fails('preview_change', { article_id: 100, ...languages[0] });
    expect(outside).toContain('languages');
  });
});

describe('preview_new_article with several languages', () => {
  const put = (name: string, html: string) => writeFile(path.join(workspace, name), html);
  const previewNew = (...locales: string[]) =>
    ok('preview_new_article', {
      section_id: 20,
      languages: locales.map((locale) => ({ locale, title: `T ${locale}`, body_path: locale })),
    });
  const save = (changeId: string) => ok('save_draft', { change_id: changeId });
  const created = () => zendesk.writes.filter((w) => w.path.endsWith('sections/20/articles'));
  beforeEach(async () => {
    token = 'token';
    zendesk.containers['sections/20'] = ['ja', 'en-us', 'th'];
    await put('ja', '<h2>招待</h2><p>「追加」を押します。</p>');
    await put('en-us', '<h2>Invite</h2><p>Click Add.</p>');
    await put('th', '<h2>เชิญ</h2>');
  });

  it('shows the translations next to the first language, and creates one article', async () => {
    const set = await previewNew('ja', 'en-us', 'th');
    expect(set.languages).toMatchObject([
      { locale: 'ja', kind: 'create_article', canSaveAsDraft: true, warnings: [] },
      { locale: 'en-us', kind: 'add_translation', canSaveAsDraft: true, warnings: [] },
      { locale: 'th', warnings: [expect.stringContaining('翻訳にない段落が 1 か所')] },
    ]);
    const page = parse(await (await fetch(set.previewUrl)).text());
    const choices = page.querySelectorAll('.lang').map((el) => el.querySelector('.modes')?.text);
    expect(choices).toEqual([undefined, '日本語と比較', '日本語と比較']);
    expect(zendesk.writes).toEqual([]);

    expect(await save(set.changeId)).toMatchObject({
      allSaved: true,
      languages: ['ja', 'en-us', 'th'].map((locale) => ({ locale, saved: true, articleId: 201 })),
    });
    expect(created()).toHaveLength(1);
    expect(zendesk.articles[201]!.translations).toMatchObject({
      ja: { title: 'T ja', draft: true },
      'en-us': { title: 'T en-us', draft: true },
      th: { title: 'T th', draft: true },
    });
  });

  it('does not create the article again when a translation failed', async () => {
    const { changeId } = await previewNew('ja', 'en-us');
    let broken = true;
    zendesk.override = ({ method, path: p }) =>
      method === 'POST' && broken && p.endsWith('/translations')
        ? new Response('{}', { status: 500 })
        : undefined;
    expect(await save(changeId)).toMatchObject({
      allSaved: false,
      languages: [{ saved: true }, { saved: false, error: expect.stringContaining('500') }],
    });
    broken = false;
    expect(await save(changeId)).toMatchObject({
      allSaved: true,
      languages: [{ alreadySaved: true }, { saved: true, articleId: 201 }],
    });
    expect(created()).toHaveLength(1);
  });

  it('adds nothing when the article itself could not be created', async () => {
    const { changeId } = await previewNew('ja', 'en-us');
    zendesk.override = ({ method }) =>
      method === 'POST' ? new Response('{}', { status: 500 }) : undefined;
    expect(await save(changeId)).toMatchObject({ languages: [{ saved: false }, { saved: false }] });
    expect(zendesk.writes).toHaveLength(1);
  });

  it('gives another article its own translation, also when that has the same text', async () => {
    await save((await previewNew('ja', 'en-us')).changeId);
    await put('ja', '<h2>招待</h2><p>別の記事です。</p>');
    const { languages } = await save((await previewNew('ja', 'en-us')).changeId);
    expect(languages).toMatchObject([{ articleId: 202 }, { saved: true, articleId: 202 }]);
    expect(Object.keys(zendesk.articles[202]!.translations)).toEqual(['ja', 'en-us']);
  });

  it('does not save a translation without its article', async () => {
    const { languages } = await previewNew('ja', 'en-us');
    const alone = path.basename(path.dirname(languages[1].diffFile));
    expect(await fails('save_draft', { change_id: alone })).toContain('not saved yet');
    expect(zendesk.writes).toEqual([]);
  });
});

describe('pictures next to the article', () => {
  // 1x1 pixel PNG
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    'base64',
  );
  const other = Buffer.concat([png, Buffer.from('other')]);
  const shown = `data:image/png;base64,${png.toString('base64')}`;
  const put = async (name: string, data: Buffer | string) => {
    const file = path.join(workspace, name);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, data);
  };
  const languages = [
    { locale: 'ja', title: '新しい', body_path: 'new/ja.html' },
    { locale: 'en-us', title: 'New', body_path: 'new/en.html' },
  ];
  const previewNew = (count = 2) => ({ section_id: 20, languages: languages.slice(0, count) });
  beforeEach(async () => {
    token = 'token';
    await put('new/images/一覧 1.png', png);
    await put('new/images/b.png', other);
  });

  it('are in Zendesk before the page opens, and in what is saved', async () => {
    const html = `<p>説明</p>\n<!-- <img src="images/c.png"> --><ul><li>1<li><img alt='A &amp; "b"' src="images/一覧 1.png"/></ul>`;
    await put('new/ja.html', html);
    await put('new/en.html', '<p>a</p><img src="images/一覧 1.png" alt="a" width="50">');
    let uploadsWhenOpened = -1;
    opened.push = (url) => {
      uploadsWhenOpened = zendesk.media.length;
      return opened.concat(url).length;
    };
    const set = await ok('preview_new_article', previewNew());
    expect(uploadsWhenOpened).toBe(1);
    expect(set.uploadedImages).toEqual(['new/images/一覧 1.png']);
    expect(set.next).toContain('uploaded');
    expect(zendesk.media).toEqual(['一覧 1.png']);
    const page = await readFile(set.previewFile, 'utf8');
    expect(page).toContain(shown);
    expect(page).not.toContain('アップロードしていない画像');

    const after = async (i: number) =>
      readFile(path.join(path.dirname(set.languages[i].diffFile), 'after.html'), 'utf8');
    // The file of the user, and all of the HTML around the picture, stay as they were.
    expect(await readFile(path.join(workspace, 'new/ja.html'), 'utf8')).toBe(html);
    const tag = /<img alt=[^>]*>/;
    expect((await after(0)).replace(tag, '')).toBe(html.replace(tag, ''));
    const img = parse(await after(0)).querySelector('img')!;
    expect(img.attributes).toEqual({
      alt: 'A & "b"',
      src: '/guide-media/KEY1',
      width: '1',
      height: '1',
    });
    expect(await after(1)).toContain('width="50"');
    expect(await after(1)).not.toContain('height');

    expect(await ok('save_draft', { change_id: set.changeId })).toMatchObject({ allSaved: true });
    const sent = zendesk.writes.find((w) => w.path.endsWith('sections/20/articles'))!;
    expect(sent.body.article.body).toBe(await after(0));
  });

  it('are uploaded once, however often the article is previewed', async () => {
    const html = (b: string, c: string) => `<p>a</p><img ${b}><p>中</p><img ${c}><p>z</p>`;
    await put('new/ja.html', html('src="images/b.png" alt="b"', 'src="images/一覧 1.png" alt="c"'));
    const first = await ok('preview_new_article', previewNew(1));
    const after = path.join(path.dirname(first.previewFile), 'after.html');
    const tag = (key: string, alt: string) =>
      `src="/guide-media/${key}" alt="${alt}" width="1" height="1"`;
    expect(await readFile(after, 'utf8')).toBe(html(tag('KEY1', 'b'), tag('KEY2', 'c')));
    const again = await ok('preview_new_article', previewNew(1));
    expect(again).toMatchObject({ changeId: first.changeId, uploadedImages: [] });
    expect(again.next).not.toContain('uploaded');
    expect(zendesk.media).toHaveLength(2);
  });

  it.each([
    ['is missing', '<img src="images/none.png" alt="a">', 'File not found'],
    ['has no description', '<img src="images/b.png">', 'alt text'],
    ['is not a picture', '<img src="ja.html" alt="a">', 'is not a PNG'],
    ['is outside the workspace', '<img src="../../out.png" alt="a">', 'outside the workspace'],
  ])('are not sent at all when one of them %s', async (_what, broken, message) => {
    await writeFile(path.join(path.dirname(workspace), 'out.png'), png);
    await put('new/ja.html', '<p>a</p><img src="images/b.png" alt="b">');
    await put('new/en.html', `<p>a</p>${broken}`);
    expect(await fails('preview_new_article', previewNew())).toContain(message);
    expect(zendesk.writes).toEqual([]);
    expect(opened).toEqual([]);
  });

  it('need a login, and work for an article that is already there', async () => {
    zendesk.article.ja!.body += '<p><img src="gone.png"></p>';
    await ok('get_article', { article_id: 100 });
    await put('articles/100/ja/a.png', png);
    const file = await edit('ja', (html) => `${html}<p><img src="a.png" alt="a"></p>`);
    token = undefined;
    expect(await fails('preview_change', preview(file))).toContain('log_in');
    token = 'token';
    const result = await ok('preview_change', preview(file));
    expect(result.imagesAdded).toEqual(['/guide-media/KEY1']);
    // It was broken before this change, so it does not get in the way.
    expect(result.warnings).toEqual([expect.stringContaining('gone.png')]);
  });
});
