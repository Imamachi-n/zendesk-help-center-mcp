import { request } from 'node:http';
import { beforeEach, expect, it } from 'vitest';
import { PreviewServer } from '../src/preview-server.js';

const ID = `chg_${'a'.repeat(24)}`;
const PORT = 42574;
const pages = new Map([[ID, '<h1>下書き</h1>']]);
let received: unknown[];
beforeEach(() => {
  received = [];
});
const start = () =>
  new PreviewServer(
    {
      read: async (id) => pages.get(id),
      state: () => ({ unread: received.length > 0 }),
      comment: async (_id, sent) => {
        if (sent === 'bad') throw new Error('使えない画像');
        received.push(sent);
      },
    },
    PORT,
  );

/** fetch does not allow changing the Host header. */
const status = (url: string, options: { method?: string; host?: string } = {}) =>
  new Promise<number | undefined>((resolve, reject) => {
    const headers = options.host ? { host: options.host } : {};
    request(url, { method: options.method ?? 'GET', headers }, (response) => {
      response.resume();
      resolve(response.statusCode);
    })
      .on('error', reject)
      .end();
  });

it('serves a preview on this computer only', async () => {
  const link = (await start().link(ID))!;
  expect(link).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/chg_a+$/);
  const response = await fetch(link);
  expect(await response.text()).toBe('<h1>下書き</h1>');
  expect(response.headers.get('access-control-allow-origin')).toBeNull();
  expect(response.headers.get('cache-control')).toBe('no-store');
});

it('reveals nothing without a known change id', async () => {
  const link = (await start().link(ID))!;
  const origin = new URL(link).origin;
  for (const path of ['/', '/changes', `/chg_${'b'.repeat(24)}`, '/../../etc/hosts', `/${ID}/..`]) {
    expect(await status(origin + path), path).toBe(404);
  }
});

it('rejects websites that point their own domain here, and anything but GET', async () => {
  const link = (await start().link(ID))!;
  expect(await status(link, { host: 'evil.example' })).toBe(404);
  expect(await status(link, { method: 'POST' })).toBe(404);
});

it('still gives a link when all its usual ports are taken', async () => {
  const links = [];
  for (let i = 0; i < 12; i++) links.push(await start().link(ID));
  expect(new Set(links).size).toBe(12);
  expect(await status(links.at(-1)!)).toBe(200);
});

it('moves to another port when one is taken, and reuses its own', async () => {
  const [a, b] = [start(), start()];
  const first = await a.link(ID);
  expect(await a.link(ID)).toBe(first);
  const second = await b.link(ID);
  expect(second).not.toBe(first);
  expect(await status(second!)).toBe(200);
});

it('takes comments from its own page only', async () => {
  const link = (await start().link(ID))!;
  const own = { origin: new URL(link).origin, 'content-type': 'application/json' };
  const post = (headers: Record<string, string>, body = '"a"', url = `${link}/comments`) =>
    fetch(url, { method: 'POST', headers, body });

  for (const headers of [
    { ...own, origin: 'https://evil.example' },
    { ...own, origin: 'null' },
    { 'content-type': 'application/json' },
    // A form or a simple request can be sent from any website without asking first.
    { ...own, 'content-type': 'text/plain' },
  ]) {
    expect((await post(headers)).status, JSON.stringify(headers)).toBe(404);
  }
  const unknown = link.replace(ID, `chg_${'b'.repeat(24)}`);
  expect((await post(own, '"a"', `${unknown}/comments`)).status).toBe(404);
  expect(await status(`${link}/state`, { host: 'evil.example' })).toBe(404);
  expect(received).toEqual([]);

  expect(await (await post(own)).json()).toEqual({ unread: true });
  expect(received).toEqual(['a']);
  const refused = await post(own, '"bad"');
  expect([refused.status, await refused.text()]).toEqual([400, '使えない画像']);
  expect((await post(own, '{')).status).toBe(400);
});
