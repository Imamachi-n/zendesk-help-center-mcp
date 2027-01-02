import { readFile } from 'node:fs/promises';
import path from 'node:path';
import * as playwright from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from 'vitest';

const name = process.env.BROWSER as 'chromium' | 'webkit' | 'firefox';
const folder = path.resolve(import.meta.dirname, '../../docs/.vitepress/dist');
// Only a secure address may write to the clipboard.
const SITE = 'https://manual.example';
const BASE = '/zendesk-help-center-mcp/';
const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};
const PAGES = [
  '',
  'guide/setup',
  'guide/update',
  'preview/screen',
  'reference/messages',
  'samples',
];
let browser: playwright.Browser;
let page: playwright.Page;
let errors: string[];

beforeAll(async () => {
  browser = await playwright[name].launch();
});
afterAll(() => browser.close());
beforeEach(async () => {
  page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.setDefaultTimeout(5_000);
  errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async (text: string) => void Object.assign(window, { copied: text }) },
    });
  });
  await page.route('**/*', async (route) => {
    const file = new URL(route.request().url()).pathname.slice(BASE.length) || 'index';
    const full = path.extname(file) ? file : `${file}.html`;
    const body = await readFile(path.join(folder, decodeURIComponent(full))).catch(() => undefined);
    return route.fulfill(
      body ? { body, contentType: TYPES[path.extname(full)] ?? 'font/woff2' } : { status: 404 },
    );
  });
});
afterEach(async () => {
  expect(errors).toEqual([]);
  await page.close();
});
/** The font of the computer decides how wide the words are. That of Linux is a sixth wider than that of a Mac. */
const widen = () => page.addStyleTag({ content: '.VPNavBarTitle { letter-spacing: 0.2em }' });
const open = async (to: string) => {
  await page.goto(SITE + BASE + to);
  // The buttons work once Vue has taken over the page.
  await page.waitForFunction(() => '__vue_app__' in document.querySelector('#app')!);
};

it('copies an example with its line break', async () => {
  await open('guide/update');
  const button = page.locator('.copy-ask').first();
  await button.click();
  await expect.poll(() => button.innerText()).toBe('コピーしました');
  expect(await page.evaluate(() => (window as unknown as { copied: string }).copied)).toBe(
    'この記事の手順 2 を「使いたい時間をドラッグして選びます」に変えて。\nhttps://example.zendesk.com/hc/ja/articles/100',
  );
});

it.each([1280, 390])('enlarges a picture and closes it again, %i px wide', async (width) => {
  await page.setViewportSize({ width, height: 800 });
  await open('preview/screen');
  const small = page.locator('.picture').first();
  const large = page.locator('.enlarged img');
  await small.click();
  const size = async (of: playwright.Locator) => (await of.boundingBox())!.width;
  await expect.poll(() => size(large)).toBeGreaterThan((await size(small)) * 1.2);
  await page.keyboard.press('Escape');
  expect(await large.isVisible()).toBe(false);
  await small.click();
  await page.locator('.enlarged button').click();
  expect(await large.isVisible()).toBe(false);
});

it('shows the picture of the chosen theme only', async () => {
  await open('');
  const shown = () => page.locator('.stage img:visible').count();
  expect(await shown()).toBe(1);
  const before = await page.locator('.stage img:visible').getAttribute('src');
  await page.evaluate(() => document.documentElement.classList.toggle('dark'));
  expect(await shown()).toBe(1);
  expect(await page.locator('.stage img:visible').getAttribute('src')).not.toBe(before);
});

it.each([960, 1280, 1440, 1728])('keeps its name above the sidebar, %i px wide', async (width) => {
  await page.setViewportSize({ width, height: 800 });
  await open('guide/setup');
  await widen();
  const right = (selector: string) =>
    page
      .locator(selector)
      .first()
      .evaluate((e) => {
        const range = document.createRange();
        range.selectNodeContents(e);
        return range.getBoundingClientRect().right;
      });
  expect(await right('.VPNavBarTitle .title')).toBeLessThanOrEqual(
    await right('.VPSidebar .group'),
  );
});

it('draws no frame around the mark that gets the focus on another page', async () => {
  await open('guide/setup');
  await page.locator('.VPSidebar a[href$="guide/update.html"]').press('Enter');
  await page.waitForURL('**/guide/update.html');
  const focused = () => page.evaluate(() => document.activeElement!.getAttribute('tabindex'));
  await expect.poll(focused).toBe('-1');
  expect(await page.evaluate(() => getComputedStyle(document.activeElement!).outlineStyle)).toBe(
    'none',
  );
});

it('fits on a phone', async () => {
  await page.setViewportSize({ width: 390, height: 800 });
  for (const to of PAGES) {
    await open(to);
    await widen();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), to).toBe(390);
    // The cells of a row are below each other, as columns would be too narrow to read.
    const narrow = await page
      .locator('.vp-doc td')
      .evaluateAll(
        (all) => all.filter((td) => td.clientWidth < td.closest('table')!.clientWidth).length,
      );
    expect(narrow, to).toBe(0);
  }
});
