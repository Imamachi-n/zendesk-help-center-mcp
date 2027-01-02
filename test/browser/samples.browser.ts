import { readFile } from 'node:fs/promises';
import path from 'node:path';
import * as playwright from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from 'vitest';

const name = process.env.BROWSER as 'chromium' | 'webkit' | 'firefox';
const folder = path.resolve(import.meta.dirname, '../../out/samples');
const SITE = 'https://samples.example';
let browser: playwright.Browser;
let page: playwright.Page;
let elsewhere: string[];
let errors: string[];

beforeAll(async () => {
  browser = await playwright[name].launch();
});
afterAll(() => browser.close());
beforeEach(async () => {
  page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.setDefaultTimeout(5_000);
  [elsewhere, errors] = [[], []];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== SITE || route.request().method() !== 'GET') {
      elsewhere.push(url.href);
      return route.abort();
    }
    const body = await readFile(path.join(folder, url.pathname)).catch(() => undefined);
    return route.fulfill(body ? { body, contentType: 'text/html' } : { status: 404 });
  });
});
afterEach(() => page.close());

it.each(['update', 'new'])('shows the sample "%s" and sends nothing', async (sample) => {
  await page.goto(`${SITE}/${sample}.html`);
  const view = page.locator('.view:visible');
  const picture = view.frameLocator('iframe').locator('img').last();
  const width = () => picture.evaluate((img: HTMLImageElement) => img.naturalWidth);
  await expect.poll(width).toBeGreaterThan(0);

  const note = page.locator('#sample-note');
  await page.locator('#comment-list').click();
  await page.locator('.whole').click();
  await page.locator('#write textarea').fill('短くして');
  await page.locator('#write .add').click();
  await page.locator('.actions .send').click();
  await expect.poll(() => note.textContent()).toContain('Claude に届きません');
  expect(await page.locator('#comments .list li').count()).toBe(1);

  if (sample === 'update') {
    await page.keyboard.press('Alt+KeyO');
    await expect.poll(() => note.textContent()).toContain('Zendesk は開きません');
    expect(page.context().pages()).toHaveLength(1);
  }
  expect(elsewhere).toEqual([]);
  expect(errors).toEqual([]);
});

it.each(['update', 'new'])('shows where the links in question lead in "%s"', async (sample) => {
  await page.goto(`${SITE}/${sample}.html`);
  const pane = page.locator('.pane:visible');
  const english = page.locator('.lang').nth(1);
  await english.locator('[data-view]').click();
  await english.locator('[data-mode="translation"]').click();
  await pane.locator('.warns button', { hasText: '原文にあるリンクが翻訳にない' }).click();
  const notes = pane.frameLocator('iframe').locator('.row.hit .half .note');
  await expect
    .poll(() => notes.allInnerTexts())
    .toEqual(['リンク先 /hc/ja/articles/305', 'リンク先 /hc/ja/articles/201']);

  const thai = page.locator('.lang').nth(2);
  await thai.locator('[data-view]').click();
  const link = pane.frameLocator('iframe').locator('a[href="/hc/ja/articles/305"]');
  await expect.poll(() => link.count()).toBe(2);
  // The same article on both sides needs no second look.
  expect(await pane.frameLocator('iframe').locator('.note').count()).toBe(0);
});
