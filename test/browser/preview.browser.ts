import { mkdir, mkdtemp, realpath, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromium, firefox, webkit, type Browser, type Locator, type Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Articles } from '../../src/articles.js';
import { ZendeskClient } from '../../src/zendesk.js';
import { FakeZendesk } from '../fake-zendesk.js';

const FIRST = '一つ目の段落です。左と右の列に同じ文が並びます。';
const SECOND = '二つ目の段落です。ここまでをまとめて選びます。';
const ROLE = '役割ごとに、できることが違います。';
const BODY = [
  '<h2 id="h_a">招待</h2>',
  `<p>${FIRST}</p><p>${SECOND}</p>`,
  `<table><tr><th>${ROLE}</th></tr><tr><td>管理者 &lt;全員&gt;</td></tr></table>`,
  '<p><img src="/hc/article_attachments/1" alt="追加"></p>',
  ...Array.from({ length: 12 }, (_, i) => `<p>変えていない段落 ${i}</p>`),
  '<h2 id="h_b">最後</h2><p>終わり。</p>',
].join('');

/** One try takes most of the second that poll() waits by default, or more on a busy computer. */
const MANY_TRIES = { timeout: 5_000 };

const LEFT = 0;
const RIGHT = 1;

const types = { chromium, webkit, firefox };
const name = process.env.BROWSER as keyof typeof types;

describe(name, () => {
  let browser: Browser;
  let page: Page;
  let articles: Articles;
  let workspace: string;
  let preview: Awaited<ReturnType<typeof edit>>;
  let errors: string[];

  beforeAll(async () => {
    browser = await types[name].launch();
  });
  afterAll(() => browser.close());

  async function edit(added: string, last = '終わり。') {
    const file = path.join(workspace, 'articles/100/ja/new.html');
    await writeFile(file, BODY.replace(FIRST, added + FIRST).replace('終わり。', last));
    return articles.previewChange(100, [{ locale: 'ja', bodyPath: file }]);
  }

  beforeEach(async () => {
    const zendesk = new FakeZendesk();
    zendesk.article.ja!.body = BODY;
    workspace = path.join(await realpath(await mkdtemp(path.join(tmpdir(), 'zhc-'))), 'w');
    await mkdir(workspace);
    articles = new Articles(
      { subdomain: 'example', workspace, clientId: 'client' },
      new ZendeskClient('example', { fetch: zendesk.fetch, accessToken: async () => undefined }),
    );
    await articles.fetch(100, undefined);
    preview = await edit('追加。');

    page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    page.setDefaultTimeout(5_000);
    errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    // Never answered, so every test also shows that the page does not wait for pictures.
    await page.route(
      (url) => url.hostname === 'example.zendesk.com',
      () => {},
    );
    await page.goto(preview.previewUrl!, { waitUntil: 'commit' });
    await ready();
  });
  afterEach(async () => {
    await page.close();
    expect(errors).toEqual([]);
  });

  /** Playwright has no time limit for these, so a failure would not say where it stopped. */
  const within = <T>(what: string, work: Promise<T>) =>
    Promise.race([
      work,
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error(`No end to: ${what}`)), 5_000).unref(),
      ),
    ]);
  /** The page sets the theme of the frame as soon as it can use it. */
  const ready = () => page.frameLocator('iframe').first().locator(':root[data-theme]').waitFor();
  const withoutListeners = async () => {
    await page.addInitScript(() => {
      const Original = Event;
      window.Event = class extends Original {
        constructor(type: string, init?: EventInit) {
          super(type === 'probe' ? 'unheard' : type, init);
        }
      };
    });
    await page.reload({ waitUntil: 'commit' });
    await ready();
  };
  /** Whole pixels: exactly between two lines, Chrome places the caret elsewhere. */
  const at = (text: string, column: number, edge: 'start' | 'end') =>
    page.locator('iframe').evaluate(
      (frame: HTMLIFrameElement, [text, column, edge]) => {
        const doc = frame.contentDocument!;
        const row = [...doc.querySelectorAll('.row')].find((r) => r.textContent!.includes(text))!;
        const range = doc.createRange();
        range.selectNodeContents(row.children[column]!);
        const rects = [...range.getClientRects()].filter((r) => r.width > 20);
        const r = edge === 'start' ? rects[0]! : rects.at(-1)!;
        const { left, top } = frame.getBoundingClientRect();
        return {
          x: Math.round(left + (edge === 'start' ? r.left + 2 : r.right - 2)),
          y: Math.round(top + (r.top + r.bottom) / 2),
        };
      },
      [text, column, edge] as const,
    );
  // Not a drag: Playwright's mouse.move hangs over a frame without scripts while a button is down.
  async function press(column: number, from = FIRST, to = SECOND) {
    const start = await at(from, column, 'start');
    const end = await at(to, column, 'end');
    // WebKit drops clicks for a moment after the page appears or is resized.
    await expect
      .poll(async () => {
        await page.mouse.click(start.x, start.y);
        return page
          .locator('iframe')
          .evaluate((f: HTMLIFrameElement) => f.contentDocument!.getSelection()!.rangeCount);
      })
      .toBe(1);
    await page.keyboard.down('Shift');
    await page.mouse.click(end.x, end.y);
    await page.keyboard.up('Shift');
  }
  async function select(column: number, from = FIRST, to = SECOND) {
    await press(column, from, to);
    await page.locator('#write').waitFor();
  }
  const selection = () =>
    page
      .locator('iframe')
      .evaluate((f: HTMLIFrameElement) => String(f.contentDocument!.getSelection()));
  const write = async (text: string) => {
    await page.locator('#write textarea').fill(text);
    // WebKit can lose a click, and the text would then not be added. It can also be late: the button is gone by
    // the next try, which must not wait for it.
    await expect
      .poll(async () => {
        await page
          .locator('#write .add')
          .click({ timeout: 500 })
          .catch(() => {});
        return page.locator('#write').isVisible();
      }, MANY_TRIES)
      .toBe(false);
  };
  /** Lists the links that are used from now on, which then open nothing of Zendesk. */
  const openings = async () => {
    await page.evaluate(() => {
      const links: string[] = [];
      Object.assign(window, { links });
      addEventListener('click', (e) => {
        const link = (e.target as Element).closest('a');
        if (!link) return;
        e.preventDefault();
        links.push(link.href);
      });
    });
    return () => page.evaluate(() => (window as unknown as { links: string[] }).links);
  };
  /** The mouse moves only once here, and WebKit can lose that one move, unlike those of a real mouse. */
  const rest = async (button: Locator) => {
    const tip = page.locator('#tip');
    let early = false;
    await expect
      .poll(async () => {
        await page.mouse.move(700, 600);
        await button.hover();
        early = await tip.isVisible();
        return tip.waitFor({ timeout: 1_500 }).then(
          () => true,
          () => false,
        );
      }, MANY_TRIES)
      .toBe(true);
    expect(early).toBe(false);
    return (await tip.textContent())!;
  };
  const copied = async (copy: () => Promise<void>) => {
    await page.evaluate(() => {
      addEventListener('copy', (e) => {
        const get = (type: string) => e.clipboardData!.getData(type);
        Object.assign(window, { copied: { html: get('text/html'), text: get('text/plain') } });
      });
    });
    await copy();
    return page.evaluate(
      () => (window as unknown as { copied: { html: string; text: string } }).copied,
    );
  };

  it.each([
    ['left', LEFT, `${FIRST}\n${SECOND}`],
    ['right', RIGHT, `追加。${FIRST}\n${SECOND}`],
  ])('comments on the %s column only', async (_, column, selected) => {
    await select(column);
    // What stays selected would be shown in both columns.
    expect(await selection()).toBe('');
    await write('短くして');
    await page.locator('#send .send').click();
    const [comment] = await within('comments', articles.waitForComments());
    expect(comment).toMatchObject({ text: '短くして', selected });
  });

  it.each([
    ['left', LEFT],
    ['right', RIGHT],
  ])('never colors the other column after selecting the %s one', async (_, column) => {
    // Stops the page between the release and its reaction, which is otherwise too short to see.
    await page.addInitScript(() => {
      const { setTimeout: later, clearTimeout: clear, setInterval: every } = window;
      const held = new Map<number, () => void>();
      let holding = false;
      Object.assign(window, {
        setTimeout: (run: () => void, ms?: number) => {
          const id = later(() => (holding ? held.set(id, run) : run()), ms) as unknown as number;
          return id;
        },
        clearTimeout: (id: number) => (held.delete(id), clear(id)),
        setInterval: (run: () => void, ms?: number) => every(() => holding || run(), ms),
        hold: (on: boolean) => {
          holding = on;
          if (!on) held.forEach((run) => run());
          held.clear();
        },
      });
    });
    const hold = (on: boolean) =>
      page.evaluate((on) => (window as unknown as { hold: (on: boolean) => void }).hold(on), on);
    // Firefox takes no screenshot while a picture is loading.
    await page.route(
      (url) => url.hostname === 'example.zendesk.com',
      (route) => route.abort(),
    );
    await page.goto(preview.previewUrl!, { waitUntil: 'commit' });
    await ready();
    await hold(true);
    const shot = async (column: number) => {
      const from = await at(FIRST, column, 'start');
      const to = await at(SECOND, column, 'end');
      const clip = { x: from.x, y: from.y - 10, width: 300, height: to.y - from.y + 20 };
      return (await page.screenshot({ clip })).toString('base64');
    };
    /** The share of clearly different pixels. The same picture is not always drawn with the same bytes. */
    const change = async (column: number, before: string) =>
      page.evaluate(
        async (shots) => {
          const [a, b] = await Promise.all(
            shots.map(async (shot) => {
              const bytes = Uint8Array.from(atob(shot), (c) => c.charCodeAt(0));
              const image = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
              const canvas = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
              canvas.drawImage(image, 0, 0);
              return canvas.getImageData(0, 0, image.width, image.height).data;
            }),
          );
          return a!.filter((v, i) => Math.abs(v - b![i]!) > 24).length / a!.length;
        },
        [before, await shot(column)],
      );
    const other = column === LEFT ? RIGHT : LEFT;
    const before = { chosen: await shot(column), other: await shot(other) };
    await press(column);
    // WebKit may paint the selection a little later.
    await expect.poll(() => change(column, before.chosen)).toBeGreaterThan(0.1);
    expect(await change(other, before.other)).toBeLessThan(0.001);
    await hold(false);
    await page.locator('#write').waitFor();
    // The lock must not outlive the next press.
    await page.keyboard.press('Escape');
    await select(other);
    await write('反対の列');
  });

  /** Chromium only, because it is the only one that takes raw input. Returns what is selected before the release. */
  async function drag(from: string, to: string) {
    const cdp = await page.context().newCDPSession(page);
    const a = await at(from, RIGHT, 'start');
    const b = await at(to, RIGHT, 'end');
    const mouse = (type: 'mouseMoved' | 'mousePressed' | 'mouseReleased', k: number) =>
      cdp.send('Input.dispatchMouseEvent', {
        type,
        x: a.x + (b.x - a.x) * k,
        y: a.y + (b.y - a.y) * k,
        button: 'left',
        buttons: type === 'mouseReleased' ? 0 : 1,
        clickCount: type === 'mouseMoved' ? 0 : 1,
      });
    await mouse('mousePressed', 0);
    for (const k of [0.25, 0.5, 0.75, 1]) await mouse('mouseMoved', k);
    await expect.poll(selection).toContain(to.slice(0, -1));
    const selected = await selection();
    await mouse('mouseReleased', 1);
    await page.locator('#write').waitFor();
    return selected;
  }

  it.runIf(name === 'chromium')('selects one column while dragging', async () => {
    // The left column of the second row lies between the two ends.
    expect((await drag(FIRST, SECOND)).split('二つ目')).toHaveLength(2);
  });

  it.runIf(name === 'chromium')('leaves out the fold buttons while dragging', async () => {
    const { previewUrl } = await edit('追加。', '変えた終わり。');
    await page.goto(previewUrl!, { waitUntil: 'commit' });
    await ready();
    expect(await drag(SECOND, '変えた終わり。')).not.toContain('変更のない');
  });

  it('keeps what was being written, and closes an empty box', async () => {
    await select(RIGHT);
    await page.locator('#write textarea').fill('書きかけ');
    await select(LEFT);
    await expect.poll(() => page.locator('#write textarea').inputValue()).toBe('');
    expect(await page.locator('#comment-list em').textContent()).toBe('1');
    const { x, y } = await at('招待', RIGHT, 'start');
    await page.mouse.click(x, y);
    await page.locator('#write').waitFor({ state: 'hidden' });
  });

  it('edits and deletes a comment from the list', async () => {
    await select(RIGHT);
    await write('はじめ');
    await page.locator('#comment-list').click();
    const comments = page.locator('#comments .list li');
    await comments.getByRole('button', { name: '編集' }).click();
    expect(await page.locator('#write textarea').inputValue()).toBe('はじめ');
    await write('直した');
    expect(await comments.locator('p').allTextContents()).toEqual(['直した']);
    const remove = comments.getByRole('button', { name: '削除' });
    expect(await remove.textContent()).toBe('');
    // In the corner of the comment, so that it is not pressed instead of the button to edit.
    const edit = (await comments.getByRole('button', { name: '編集' }).boundingBox())!;
    const place = (await comments.locator('.place').boundingBox())!;
    const bin = (await remove.boundingBox())!;
    expect(bin.x).toBeGreaterThan(edit.x + edit.width + 150);
    expect(bin.x).toBeGreaterThanOrEqual(place.x + place.width);
    expect(bin.y + bin.height).toBeLessThan(edit.y);
    const ask = page.getByRole('alertdialog', { name: 'このコメントを削除しますか？' });
    await remove.click();
    await ask.getByRole('button', { name: 'OK' }).click();
    expect(await ask.isVisible()).toBe(false);
    expect(await comments.count()).toBe(0);
    expect(await page.locator('#comment-list em').textContent()).toBe('');
  });

  it('deletes only the chosen comment, and only after OK', async () => {
    await page.locator('#comment-list').click();
    for (const text of ['一つ目', '二つ目', '三つ目']) {
      await page.locator('.whole').click();
      await write(text);
    }
    const texts = () => page.locator('#comments .list li p').allTextContents();
    const ask = page.locator('#ask');
    const answer = async (how: () => Promise<void>) => {
      await page.locator('#comments .list .remove').nth(1).click();
      await ask.waitFor();
      await how();
      await ask.waitFor({ state: 'hidden' });
    };
    const ways = [
      () => ask.getByRole('button', { name: 'キャンセル' }).click(),
      () => page.keyboard.press('Escape'),
      () => page.keyboard.press('Enter'),
      () => page.mouse.click(5, 300),
    ];
    for (const way of ways) {
      await answer(way);
      expect(await texts()).toEqual(['一つ目', '二つ目', '三つ目']);
    }

    await answer(async () => {
      const theme = () => page.evaluate(() => document.documentElement.outerHTML.split('>')[0]);
      const before = await theme();
      await page.keyboard.press('Alt+KeyD');
      await page.keyboard.press('Alt+Slash');
      expect(await theme()).toBe(before);
      expect(await page.locator('#keys').isVisible()).toBe(false);
      await ask.getByRole('button', { name: 'OK' }).click();
    });
    expect(await texts()).toEqual(['一つ目', '三つ目']);
  });

  it('deletes nothing when the comment was sent before the OK', async () => {
    let answer = () => {};
    const held = new Promise<void>((resolve) => (answer = resolve));
    await page.route('**/comments', async (route) => {
      await held;
      await route.continue();
    });
    await page.locator('#comment-list').click();
    await page.locator('.whole').click();
    await write('送る');
    await page.locator('#send .send').click();
    await page.locator('.whole').click();
    await write('あとで書いた');
    await page.locator('#comments .list .remove').first().click();
    answer();
    await expect
      .poll(() => page.locator('#comments .sent li p').allTextContents())
      .toEqual(['送る']);
    await page.locator('#ask .ok').click();
    expect(await page.locator('#comments .list li p').allTextContents()).toEqual(['あとで書いた']);
    expect(await page.locator('#comments .sent li').count()).toBe(1);
  });

  it('opens a comment from its mark, to read, change or only look', async () => {
    const box = page.locator('#write textarea');
    const click = async (text: string, column: number) => {
      const { x, y } = await at(text, column, 'end');
      await page.mouse.click(x - 30, y);
    };
    await select(RIGHT);
    await write('はじめ');

    await click(SECOND, RIGHT);
    await expect.poll(() => box.inputValue()).toBe('はじめ');
    await box.fill('変えない');
    await page.locator('#write .cancel').click();
    await click(SECOND, RIGHT);
    await expect.poll(() => box.inputValue()).toBe('はじめ');
    await write('直した');
    expect(await page.locator('#comment-list em').textContent()).toBe('1');

    // Only looking: a click elsewhere closes it and the comment stays.
    await click(FIRST, RIGHT);
    await expect.poll(() => box.inputValue()).toBe('直した');
    await click('招待', RIGHT);
    await page.locator('#write').waitFor({ state: 'hidden' });

    await page.locator('#send .send').click();
    expect(await within('comments', articles.waitForComments())).toMatchObject([
      { text: '直した' },
    ]);
    await click(SECOND, RIGHT);
    await expect.poll(() => box.inputValue()).toBe('直した');
    expect(await box.isEditable()).toBe(false);
    expect(await page.locator('#write .add').isVisible()).toBe(false);
  });

  it('also works where the frame runs no listeners, as in Safari 26', async () => {
    await withoutListeners();
    const other = page.frameLocator('iframe').locator('.half:first-child:not(:last-child)').first();
    const selectable = () =>
      other.evaluate((half) => {
        const style = getComputedStyle(half);
        return (style.userSelect || style.webkitUserSelect) !== 'none';
      });
    const held = await at(FIRST, RIGHT, 'start');
    await page.mouse.move(held.x, held.y);
    await page.mouse.down();
    // As long as dragging takes at least, so that the regular check sees it.
    await page.waitForTimeout(300);
    await page.mouse.up();
    expect(await selectable()).toBe(false);
    await select(RIGHT);
    await write('はじめ');
    const marked = await at(SECOND, RIGHT, 'end');
    for (const _ of ['once', 'again at the same place']) {
      await page.mouse.click(marked.x - 30, marked.y);
      await expect.poll(() => page.locator('#write').isVisible()).toBe(true);
      expect(await page.locator('#write textarea').inputValue()).toBe('はじめ');
      await page.locator('#write .cancel').click();
    }
  });

  it('never covers the box with the send button', async () => {
    await select(LEFT, '招待', '招待');
    await write('一件目');
    await page.locator('#send .send').waitFor();
    // In a window that ends just below the box, which is where the send button is.
    await select(RIGHT);
    const { y, height } = (await page.locator('#write').boundingBox())!;
    await page.locator('#write .cancel').click();
    await page.setViewportSize({ width: 1440, height: Math.ceil(y + height) + 12 });
    await select(RIGHT);
    await page.locator('#write textarea').fill('二件目');
    // Not by clicking: Playwright would first scroll the button out from under what covers it.
    const top = await page.locator('#write .add').evaluate((button) => {
      const { left, top, width, height } = button.getBoundingClientRect();
      return document.elementFromPoint(left + width / 2, top + height / 2)?.textContent;
    });
    expect(top).toBe('追加');
    await page.locator('#write .add').click();
    expect(await page.locator('#comment-list em').textContent()).toBe('2');
  });

  it('copies the article with its format, and never tags as plain text', async () => {
    const { html, text } = await copied(() => page.locator('.copy').click());
    expect(html).toContain('<h2 id="h_a">');
    expect(html).toContain('<table>');
    expect(html).toContain('src="https://example.zendesk.com/hc/article_attachments/1"');
    expect(text).toContain(`追加。${FIRST}\n${SECOND}`);
    expect(text).toContain('管理者 <全員>');
    expect(text).not.toMatch(/<\/?(h2|p|table|img)\b/);
  });

  it('copies the article with a key, also after a click on it', async () => {
    const steps = page.locator('.paste');
    const press = () => page.keyboard.press('Alt+KeyC');
    const { html, text } = await copied(press);
    expect(html).toContain('<h2 id="h_a">');
    expect(text).toContain(SECOND);
    expect(await steps.isVisible()).toBe(true);
    expect(await page.locator('.copy').textContent()).toBe('コピーしました');
    await page.keyboard.press('Escape');

    const { x, y } = await at(SECOND, RIGHT, 'start');
    await page.mouse.click(x, y);
    expect((await copied(press)).html).toBe(html);
    await page.keyboard.press('Escape');

    await page.keyboard.press('Alt+Slash');
    await press();
    expect(await steps.isVisible()).toBe(false);
  });

  it('labels the fold button by what it will do', async () => {
    const button = page.locator('.unfold');
    expect(await button.textContent()).toBe('すべての段落を表示');
    await page.locator('.sec').last().click();
    await expect.poll(() => button.textContent()).toBe('変更のない段落をたたむ');
    await button.click();
    await expect.poll(() => button.textContent()).toBe('すべての段落を表示');
  });

  it('links to the corrected preview after sending', async () => {
    const waiting = articles.waitForComments();
    await select(RIGHT);
    await write('直して');
    await page.locator('#send .send').click();
    await waiting;
    const next = await edit('直した。');
    await page.locator('#send .newer').click();
    await page.waitForURL(next.previewUrl!, { waitUntil: 'commit' });
  });

  it('offers no comments in the saved file, which has nobody to send them to', async () => {
    await page.goto(`file://${preview.previewFile}`, { waitUntil: 'commit' });
    await page.locator('.copy').waitFor();
    await expect.poll(() => page.locator('#comment-list').isVisible()).toBe(false);
    await page.locator('.unfold').click();
    await page.frameLocator('iframe').locator('img').last().click();
    expect(await page.locator('#write').isVisible()).toBe(false);
  });

  it.each([
    ['', async () => {}],
    [' in Safari 26', () => withoutListeners()],
  ])('comments on a picture by clicking it%s', async (_, prepare) => {
    await prepare();
    const picture = page.frameLocator('iframe').locator('.half:last-child img');
    const box = page.locator('#write textarea');
    await page.locator('.unfold').click();
    const click = async () => {
      await picture.scrollIntoViewIfNeeded();
      const { x, y, width, height } = (await picture.boundingBox())!;
      const [left, top] = [Math.round(x + width / 2), Math.round(y + height / 2)];
      await within('click', page.mouse.click(left, top, { delay: 60 }));
    };
    /** Without listeners a busy page can miss a click. It also needs a moment, and another click would start it again. */
    const clickUntil = (text: string) =>
      expect
        .poll(async () => {
          await click();
          const shown = async () => (await box.isVisible()) && (await box.inputValue()) === text;
          for (let i = 0; i < 12 && !(await shown()); i++) await page.waitForTimeout(50);
          return shown();
        }, MANY_TRIES)
        .toBe(true);
    await clickUntil('');
    expect(await page.locator('#write .target').textContent()).toBe('画像へのコメント');
    await write('大きくして');
    await expect.poll(() => picture.getAttribute('class')).toBe('noted');
    await clickUntil('大きくして');
    await page.locator('#write .cancel').click();
    await page.locator('#send .send').click();
    expect(await within('comments', articles.waitForComments())).toMatchObject([
      { text: '大きくして', selected: '', paragraph: expect.stringContaining('［画像 ') },
    ]);
  });

  it.each(['light', 'dark'] as const)('can be read in the %s theme', async (colorScheme) => {
    const file = path.join(workspace, 'articles/100/ja/new.html');
    const changed = BODY.replace(`<p>${FIRST}</p>`, '').replace('ここまで', 'そこまで');
    await writeFile(file, `${changed}<p>足した段落。</p>`);
    const { previewUrl } = await articles.previewChange(100, [{ locale: 'ja', bodyPath: file }]);
    await page.emulateMedia({ colorScheme });
    await page.goto(previewUrl!, { waitUntil: 'commit' });
    await ready();
    const labels = page.locator('.side .change b');
    expect((await labels.allTextContents()).sort()).toEqual(['削除', '変更', '追加'].sort());

    /** WCAG contrast of each text with what is behind it. */
    const measure = () =>
      page.evaluate(() => {
        const rgb = (color: string) => color.match(/[\d.]+/g)!.map(Number);
        const light = (color: string) => {
          const [r, g, b] = rgb(color).map((v) =>
            v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4,
          );
          return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
        };
        const contrast = (a: string, b: string) => {
          const [low, high] = [light(a), light(b)].sort((x, y) => x - y);
          return (high! + 0.05) / (low! + 0.05);
        };
        const behind = (el: Element | null): string => {
          if (!el) return 'rgb(255, 255, 255)';
          const color = el.ownerDocument.defaultView!.getComputedStyle(el).backgroundColor;
          return rgb(color)[3] === 0 ? behind(el.parentElement) : color;
        };
        const docs = [document, document.querySelector('iframe')!.contentDocument!];
        const texts = docs.flatMap((doc) =>
          [...doc.body.querySelectorAll('*')].filter(
            (el) =>
              el.getClientRects().length &&
              [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim()),
          ),
        );
        return {
          texts: texts.map((el) => ({
            text: el.textContent!.trim().slice(0, 20),
            contrast: contrast(
              el.ownerDocument.defaultView!.getComputedStyle(el).color,
              behind(el),
            ),
          })),
        };
      });
    for (const index of [0, 1, 2]) {
      await labels.nth(index).click();
      await page.mouse.move(900, 20);
      const { texts } = await measure();
      expect(texts.length).toBeGreaterThan(20);
      expect(texts.filter((t) => t.contrast < 4.5)).toEqual([]);
    }
  });

  it('names as many columns as the article shows, also next to the comments', async () => {
    const columns = async () => {
      const named = await page.locator('.cols > span:visible').count();
      const shown = await page
        .frameLocator('iframe')
        .locator('.row.mod')
        .first()
        .evaluate((row) => getComputedStyle(row).gridTemplateColumns.split(' ').length);
      return [named, shown];
    };
    await page.setViewportSize({ width: 1280, height: 720 });
    await expect.poll(columns).toEqual([2, 2]);
    await page.locator('#comment-list').click();
    await expect.poll(columns).toEqual([2, 2]);
    await page.setViewportSize({ width: 1200, height: 720 });
    await expect.poll(columns).toEqual([1, 1]);
    await page.locator('#comment-list').click();
    await page.setViewportSize({ width: 690, height: 720 });
    await expect.poll(columns).toEqual([2, 2]);
    await page.setViewportSize({ width: 390, height: 720 });
    await expect.poll(columns).toEqual([1, 1]);
  });

  it('joins the rows of a table, and only those', async () => {
    const file = path.join(workspace, 'articles/100/ja/new.html');
    // The first row is now higher on the right than on the left.
    const changed = BODY.replace(
      ROLE,
      `${ROLE}招待するときに選び、後から設定の画面で変えられます。`,
    );
    const added = '<table><tr><td>次の表</td></tr><tr><td>その二行目</td></tr></table>';
    await writeFile(file, changed.replace('</table>', `</table>${added}`));
    const { previewUrl } = await articles.previewChange(100, [{ locale: 'ja', bodyPath: file }]);
    await page.goto(previewUrl!, { waitUntil: 'commit' });
    await ready();
    await page.locator('.unfold').click();
    const gaps = (column: string) =>
      page
        .frameLocator('iframe')
        .locator(`.half:${column}-child .tr`)
        .evaluateAll((rows) =>
          rows.slice(1).map((row, i) => {
            const gap = row.getBoundingClientRect().top - rows[i]!.getBoundingClientRect().bottom;
            return gap > 10 ? 'apart' : Math.abs(gap) <= 1.1 ? 'joined' : gap;
          }),
        );
    expect(await gaps('first')).toEqual(['joined']);
    expect(await gaps('last')).toEqual(['joined', 'apart', 'joined']);
  });

  it('keeps the buttons for the next change under the pointer, also with warnings', async () => {
    const body = path.join(workspace, 'en.html');
    await writeFile(body, BODY.replace(`<p>${SECOND}</p>`, '').replace('<p>終わり。</p>', ''));
    const languages = await articles.previewChange(
      100,
      ['en-us', 'th'].map((locale) => ({ locale, title: 'Title', bodyPath: body })),
    );
    await page.setViewportSize({ width: 1280, height: 300 });
    const change = await edit('追加。', '変えた終わり。');
    for (const url of [change.previewUrl!, languages.previewUrl!]) {
      await page.goto(url, { waitUntil: 'commit' });
      await ready();
      const next = page.locator('.next:visible');
      const places = new Set<string>();
      const scrolled = new Set<number>();
      const stops = await page.locator('.change:visible').count();
      expect(stops).toBeGreaterThan(1);
      for (let i = 0; i <= stops; i++) {
        const fixed = ['h1', '.next', '.cols'].map((part) =>
          page.locator(`${part}:visible`).boundingBox(),
        );
        places.add(JSON.stringify(await Promise.all(fixed)));
        await next.click();
        scrolled.add(await page.evaluate(() => Math.round(scrollY)));
      }
      expect([...places]).toHaveLength(1);
      expect(scrolled.size).toBeGreaterThan(1);
    }
    expect(await page.locator('.warns:visible').count()).toBe(1);
  });

  it.each([
    ['', false],
    [' where the frame runs no listeners', true],
  ])('takes the frame off a change on a click elsewhere%s', async (_, unheard) => {
    if (unheard) await withoutListeners();
    const framed = () => page.frameLocator('iframe').locator('.hit').count();
    // WebKit can lose a click.
    const choose = () =>
      expect
        .poll(async () => {
          await page.locator('.change').first().click();
          return framed();
        }, MANY_TRIES)
        .toBe(1);
    // Long enough for the page to look at the frame a few times where it hears nothing.
    const click = async (text: string) => {
      const { x, y } = await at(text, RIGHT, 'start');
      await page.mouse.click(x, y, { delay: 150 });
    };

    await choose();
    await click(SECOND);
    await expect.poll(framed).toBe(0);

    await choose();
    await page.locator('.cols').click();
    expect(await framed()).toBe(0);

    await choose();
    await click(FIRST);
    await page.locator('#theme').click();
    expect(await framed()).toBe(1);
  });

  it('makes the words and the space around them larger, and remembers it', async () => {
    const frame = page.frameLocator('iframe');
    const [smaller, reset, larger] = [0, 1, 2].map((i) => page.locator('.zoom button').nth(i));
    const height = async (row: Locator) => (await row.boundingBox())!.height;
    const sizes = async () => ({
      article: await height(frame.locator('.row:has(h2)').first()),
      outline: await height(page.locator('.sec').first()),
      bar: await height(page.locator('.bar')),
    });
    const before = await sizes();
    for (const zoom of ['110%', '125%', '150%']) {
      await larger!.click();
      expect(await reset!.textContent()).toBe(zoom);
    }
    const after = await sizes();
    expect(after.article / before.article).toBeCloseTo(1.5, 1);
    expect(after.outline / before.outline).toBeCloseTo(1.5, 1);
    expect(after.bar).toBe(before.bar);

    await page.reload({ waitUntil: 'commit' });
    await ready();
    expect(await sizes()).toEqual(after);

    expect(await larger!.isDisabled()).toBe(true);
    // Nothing is cut off: the frame is as high as the article, and the page not wider than the window.
    expect(
      await page.evaluate(() => {
        const frame = document.querySelector('iframe')!;
        const body = frame.contentDocument!.body;
        return [
          frame.offsetHeight - Math.ceil(body.getBoundingClientRect().height),
          Math.max(0, document.documentElement.scrollWidth - innerWidth),
        ];
      }),
    ).toEqual([0, 0]);

    await reset!.click();
    expect(await sizes()).toEqual(before);
    await smaller!.click();
    await smaller!.click();
    expect(await smaller!.isDisabled()).toBe(true);
  });

  it.each([
    ['', false],
    [' where the frame runs no listeners', true],
  ])('has keys for its buttons, also after a click on the article%s', async (_, unheard) => {
    preview = await edit('追加。', '終わりです。');
    await page.goto(preview.previewUrl!, { waitUntil: 'commit' });
    await ready();
    if (unheard) await withoutListeners();
    const key = (k: string) => page.keyboard.press(`Alt+${k}`);
    const zoom = () => page.locator('.zoom .reset').textContent();
    const position = () => page.locator('.position:visible').textContent();

    await key('ArrowDown');
    expect(await position()).toBe('1 / 2');
    const { x, y } = await at(SECOND, RIGHT, 'start');
    await page.mouse.click(x, y, { delay: 150 });
    // Without listeners, the page reacts to a click only after a quarter of a second.
    await page.waitForTimeout(400);
    await key('ArrowDown');
    expect(await position()).toBe('2 / 2');
    await key('ArrowUp');
    expect(await position()).toBe('1 / 2');
    // Where + is on an English and on a Japanese keyboard.
    await key('Equal');
    await key('Shift+Semicolon');
    expect(await zoom()).toBe('125%');
    await key('Minus');
    expect(await zoom()).toBe('110%');
    const theme = () => page.locator(':root').getAttribute('data-theme');
    const before = await theme();
    await key('KeyD');
    expect(await theme()).not.toBe(before);
    await key('KeyD');
    expect(await theme()).toBe(before);
    for (const label of ['変更のない段落をたたむ', 'すべての段落を表示']) {
      await key('KeyA');
      expect(await page.locator('.unfold').textContent()).toBe(label);
    }
    for (const shown of [true, false]) {
      await key('KeyM');
      expect(await page.locator('#comments').isVisible()).toBe(shown);
    }
    const opened = await openings();
    await page.keyboard.down('Alt');
    // Held down, a key is sent again and again.
    for (let i = 0; i < 3; i++) await page.keyboard.down('KeyO');
    await page.keyboard.up('KeyO');
    await page.keyboard.up('Alt');
    expect(await opened()).toEqual(['https://example.zendesk.com/hc/ja/articles/100']);
    // The browser keeps its own keys.
    const taken = await page.evaluate(() =>
      ['Equal', 'Minus', 'Digit0', 'KeyA', 'KeyD', 'KeyM', 'KeyO', 'ArrowDown', 'Slash'].filter(
        (code) =>
          !document.body.dispatchEvent(
            new KeyboardEvent('keydown', { code, metaKey: true, cancelable: true, bubbles: true }),
          ),
      ),
    );
    expect(taken).toEqual([]);
    expect(await zoom()).toBe('110%');
    // Without the other key, these are only letters.
    await page.keyboard.type('+-0/');
    expect(await zoom()).toBe('110%');

    await page.locator('#comment-list').click();
    await page.locator('.whole').click();
    await key('ArrowDown');
    expect(await position()).toBe('1 / 2');
    await key('Minus');
    expect(await zoom()).toBe('110%');
    await page.locator('#write .cancel').click();
    await key('Digit0');
    expect(await zoom()).toBe('100%');
  });

  it.each([1440, 390])('moves nothing when it says that it copied, %i px wide', async (width) => {
    await page.setViewportSize({ width, height: 800 });
    const places = () =>
      page.locator('.actions button:visible').evaluateAll((all) =>
        all.map((e) => {
          const { x, width } = e.getBoundingClientRect();
          // Parts of a pixel too: on Linux, the width of a text is rarely a whole number.
          return [x, width].map((n) => Math.round(n * 10) / 10);
        }),
      );
    const before = await places();
    await page.locator('.copy').click();
    expect(await page.locator('.copy').textContent()).toBe('コピーしました');
    expect(await places()).toEqual(before);
    await expect
      .poll(() => page.locator('.copy').textContent(), { timeout: 4_000 })
      .toBe('Zendesk 用にコピー');
    expect(await places()).toEqual(before);
  });

  describe('with a changed translation', () => {
    const PARAGRAPHS = Array.from({ length: 12 }, (_, i) => `<p>Unchanged ${i}</p>`).join('');
    const ENGLISH = `<h2>Invite</h2><p>Click Add.</p><p>Open from 8:00.</p>${PARAGRAPHS}<h2>End</h2><p>Bye.</p>`;
    const JAPANESE = ENGLISH.replace('Click Add.', '「追加」を押します。')
      .replace('Open from 8:00.', '8:00 からです。')
      .replace('Bye.', '終わりです。')
      .replace(/Unchanged/g, '変えていない段落');
    const pane = () => page.locator('.pane:visible');
    const pressed = () => page.locator('.bar [aria-pressed=true]').textContent();
    const columns = () => pane().locator('.cols>span').allTextContents();
    const row = (text: string) => pane().frameLocator('iframe').locator('.row', { hasText: text });

    beforeEach(async () => {
      const zendesk = new FakeZendesk();
      zendesk.article.ja!.body = JAPANESE;
      zendesk.article['en-us']!.body = ENGLISH;
      articles = new Articles(
        { subdomain: 'example', workspace, clientId: 'client' },
        new ZendeskClient('example', { fetch: zendesk.fetch, accessToken: async () => undefined }),
      );
      await articles.fetch(100, undefined);
      const file = async (locale: string, body: string) => {
        await writeFile(path.join(workspace, `${locale}.html`), body);
        return { locale, bodyPath: `${locale}.html` };
      };
      const { previewUrl } = await articles.previewChange(100, [
        await file('ja', JAPANESE.replace('8:00', '7:30').replace('終わりです', 'おしまいです')),
        await file('en-us', ENGLISH.replace('8:00', '7:30').replace('Click Add', 'Press Add')),
        { ...(await file('th', ENGLISH.replace(/>[^<]+</g, '>ตัวอย่าง<'))), title: 'ตัวอย่าง' },
      ]);
      await page.goto(previewUrl!, { waitUntil: 'commit' });
      await ready();
    });

    it('shows every language next to all that it can be compared with', async () => {
      const languages = page.locator('.lang');
      const choices = (i: number) => languages.nth(i).locator('[data-mode]');
      const name = (i: number) => languages.nth(i).locator('[data-view]');
      expect(
        await languages.evaluateAll((all) =>
          all.map((l) => [...l.querySelectorAll('[data-mode]')].map((b) => b.textContent)),
        ),
      ).toEqual([['変更前と比較'], ['変更前と比較', '日本語と比較'], ['日本語と比較']]);

      const shown = async () => {
        const current = page.locator('.lang.current');
        expect(await current.locator('[aria-pressed=true]').count()).toBe(1);
        return [await current.locator('[data-view]').innerText(), await pressed(), await columns()];
      };
      const changes = ['変更前（公開中）', '変更後'];
      const english = ['原文（日本語・変更後）', '翻訳（アメリカ英語・変更後）'];
      expect(await shown()).toEqual(['日本語', '変更前と比較', changes]);
      await choices(1).last().click();
      expect(await shown()).toEqual(['アメリカ英語', '日本語と比較', english]);
      await choices(1).first().click();
      expect(await shown()).toEqual(['アメリカ英語', '変更前と比較', changes]);

      // A name keeps what was chosen, also after a language that offers only the other one.
      await choices(1).last().click();
      await choices(0).click();
      expect(await shown()).toEqual(['日本語', '変更前と比較', changes]);
      await name(1).click();
      expect(await shown()).toEqual(['アメリカ英語', '日本語と比較', english]);

      for (const expected of ['変更前と比較', '日本語と比較', '変更前と比較']) {
        await page.keyboard.press('Alt+KeyL');
        expect(await pressed()).toBe(expected);
      }
      await name(2).click();
      const thai = ['原文（日本語・変更後）', '翻訳（タイ語）'];
      expect(await shown()).toEqual([expect.stringContaining('タイ語'), '日本語と比較', thai]);
      await page.keyboard.press('Alt+KeyL');
      expect(await pressed()).toBe('日本語と比較');
      expect(await pane().frameLocator('iframe').locator('.edited').count()).toBe(0);
      expect(await pane().locator('.legend').count()).toBe(0);
    });

    it('goes to the next language with a key, round the ends', async () => {
      const current = () => page.locator('.lang.current [data-view]').innerText();
      const tip = page.locator('#tip');
      const hint = (i: number) => rest(page.locator('[data-view]').nth(i));
      const press = async (key: string) => {
        await page.keyboard.press(key);
        return (await current()).replace(/\s*要確認.*/s, '');
      };
      expect(await hint(1)).toMatch(/^次の言語へ.*→$/);
      expect(await hint(2)).toMatch(/^前の言語へ.*←$/);
      // Below the tab, so that what the language can be compared with stays in sight.
      const tab = (await page.locator('.lang').nth(2).boundingBox())!;
      expect((await tip.boundingBox())!.y).toBeGreaterThan(tab.y + tab.height);
      for (const language of ['アメリカ英語', 'タイ語', '日本語']) {
        expect(await press('Alt+ArrowRight')).toBe(language);
      }
      for (const language of ['タイ語', 'アメリカ英語']) {
        expect(await press('Alt+ArrowLeft')).toBe(language);
      }
      const opened = await openings();
      await page.keyboard.press('Alt+KeyO');
      const english = expect.stringContaining('/en-us/');
      expect(await opened()).toEqual([english]);
      // Also after a click on the article, and never while writing.
      await row('Open from 7:30.').locator('.half').last().click();
      await page.keyboard.press('Alt+ArrowRight');
      await expect.poll(current).toContain('タイ語');
      await page.keyboard.press('Alt+ArrowLeft');
      await row('Open from 7:30.').locator('.half').last().click({ clickCount: 3 });
      await page.locator('#write textarea').fill('書きかけ');
      expect(await press('Alt+ArrowRight')).toBe('アメリカ英語');

      await page.locator('#show-keys').click();
      const listed = await page.locator('#keys kbd:last-child:visible').allTextContents();
      expect(listed).toEqual([
        '↓',
        '↑',
        '→',
        '←',
        'O',
        'C',
        '+',
        '-',
        '0',
        'M',
        'A',
        'L',
        'D',
        '/',
      ]);
    });

    it('gives both keys to the only other language', async () => {
      const { previewUrl } = await articles.previewChange(100, [
        { locale: 'ja', bodyPath: 'ja.html' },
        { locale: 'en-us', bodyPath: 'en-us.html' },
      ]);
      await page.goto(previewUrl!, { waitUntil: 'commit' });
      await ready();
      for (const [other, hint] of [
        [1, '次の言語へ'],
        [0, '前の言語へ'],
      ] as const) {
        const name = page.locator('[data-view]').nth(other);
        expect(await rest(name)).toContain(hint);
        await name.click();
      }
      for (const key of ['ArrowRight', 'ArrowRight', 'ArrowLeft', 'ArrowLeft']) {
        const before = await page.locator('.lang.current').innerText();
        await page.keyboard.press(`Alt+${key}`);
        expect(await page.locator('.lang.current').innerText()).not.toBe(before);
      }
    });

    it('marks what this preview changes, and what only one language changes', async () => {
      await page.locator('[data-view]').nth(1).click();
      await page.keyboard.press('Alt+KeyL');
      const marked = (text: string) =>
        row(text)
          .locator('.half')
          .evaluateAll((halves) => halves.map((half) => half.classList.contains('edited')));
      expect(await marked('Press Add.')).toEqual([false, true]);
      expect(await marked('Open from 7:30.')).toEqual([true, true]);
      expect(await marked('Bye.')).toEqual([true, false]);
      expect(await marked('Unchanged 0')).toEqual([false, false]);
      expect(await pane().locator('.change').allTextContents()).toEqual([
        '翻訳だけPress Add.',
        '変更Open from 7:30.',
        '原文だけおしまいです。',
      ]);
    });

    it('stays at the same paragraph', async () => {
      await page.setViewportSize({ width: 1440, height: 400 });
      await page.locator('[data-view]').nth(1).click();
      const top = async (text: string) => (await row(text).boundingBox())!.y;
      const moved = async (text: string) => {
        const before = await top(text);
        await page.keyboard.press('Alt+KeyL');
        return Math.abs((await top(text)) - before);
      };
      await pane().locator('.change', { hasText: '7:30' }).click();
      expect(await moved('Open from 7:30.')).toBeLessThan(2);
      expect(await row('Open from 7:30.').getAttribute('class')).toContain('hit');

      await page.locator('.cols:visible').click({ position: { x: 300, y: 10 } });
      const cols = (await page.locator('.cols:visible').boundingBox())!;
      await page.evaluate((by) => scrollBy(0, by), (await top('Unchanged 4')) - cols.y - 30);
      await page.keyboard.press('Alt+KeyL');
      await page.locator('.unfold:visible').click();
      await page.evaluate((by) => scrollBy(0, by), (await top('Unchanged 4')) - cols.y - 30);
      expect(await moved('Unchanged 4')).toBeLessThan(2);
    });

    it('goes back to the comparison in which a comment was written', async () => {
      await page.locator('[data-view]').nth(1).click();
      await page.keyboard.press('Alt+KeyL');
      await row('Bye.').locator('.half').last().click({ clickCount: 3 });
      await page.locator('#write textarea').fill('訳も直す');
      await page.locator('#write .add').click();
      await page.keyboard.press('Alt+KeyL');
      await page.locator('[data-view]').first().click();
      await page.locator('#comment-list').click();
      await page.locator('#comments .list .place').click();
      expect(await pressed()).toBe('日本語と比較');
      expect(await row('Bye.').isVisible()).toBe(true);
    });

    it.each([1280, 940, 700, 390])('has room for the languages, %i px wide', async (width) => {
      await page.setViewportSize({ width, height: 760 });
      const box = async (locator: Locator) => (await locator.boundingBox())!;
      const last = page.locator('.lang').last();
      await last.locator('[data-mode]').click();
      const [language, tabs] = [await box(last), await box(page.locator('.tabs'))];
      const [actions, bar] = [await box(page.locator('.actions')), await box(page.locator('.bar'))];
      const apart = tabs.x + tabs.width <= actions.x || tabs.y >= actions.y + actions.height;
      expect(apart).toBe(true);
      // All of the chosen language can be seen, also where the others have to scroll.
      expect(language.x).toBeGreaterThanOrEqual(tabs.x);
      expect(language.x + language.width).toBeLessThanOrEqual(tabs.x + tabs.width + 1);
      expect(language.y + language.height).toBeLessThanOrEqual(bar.y + bar.height + 1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      if (width < 900) return;
      const first = await box(page.locator('.lang').first());
      expect(first.x + first.width).toBeGreaterThan(tabs.x + 50);
    });

    it('shows a new article on its own, and its translations next to it', async () => {
      const { previewUrl } = await articles.previewNewArticle(20, [
        { locale: 'ja', title: '新しい記事', bodyPath: 'ja.html' },
        { locale: 'en-us', title: 'New article', bodyPath: 'en-us.html' },
      ]);
      await page.goto(previewUrl!, { waitUntil: 'commit' });
      await ready();
      expect(await page.locator('h1:visible').textContent()).toBe('新しい記事');
      expect(await columns()).toEqual(['変更後']);
      expect(await page.locator('.bar [aria-pressed=true]').count()).toBe(0);
      // There is nothing to paste into yet.
      expect(await page.locator('.copy').count()).toBe(0);
      await page.keyboard.press('Alt+ArrowRight');
      expect(await page.locator('h1:visible').textContent()).toBe('New article');
      expect(await pressed()).toBe('日本語と比較');
      expect(await columns()).toEqual(['原文（日本語）', '翻訳（アメリカ英語）']);
      await page.keyboard.press('Alt+ArrowRight');
      expect(await columns()).toEqual(['変更後']);
    });

    it('offers both comparisons for a single language too', async () => {
      const { previewUrl } = await articles.previewChange(100, [
        {
          locale: 'en-us',
          bodyPath: 'en-us.html',
        },
      ]);
      await page.goto(previewUrl!, { waitUntil: 'commit' });
      await ready();
      expect(await pressed()).toBe('変更前と比較');
      await page.keyboard.press('Alt+KeyL');
      expect(await pressed()).toBe('日本語と比較');
      // The source is not part of this preview.
      expect(await columns()).toEqual(['原文（日本語）', '翻訳（アメリカ英語・変更後）']);
    });
  });

  it('shows the key of a button when the mouse rests on it', async () => {
    const tip = page.locator('#tip');
    const buttons = page.locator('[data-key]:visible:not(:disabled)');
    const width = await page.evaluate(() => innerWidth);
    expect(await buttons.count()).toBe(11);
    for (const button of await buttons.all()) {
      await rest(button);
      expect(await tip.locator('kbd').count()).toBe(2);
      const box = (await tip.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      await page.mouse.move(700, 600);
      expect(await tip.isVisible()).toBe(false);
    }
    // Gone once the button is used, and not back before the mouse returns.
    expect(await rest(page.locator('.zoom button').last())).toMatch(/^大きくする.*\+$/);
    await page.mouse.down();
    await page.mouse.up();
    await page.waitForTimeout(700);
    expect(await tip.isVisible()).toBe(false);
  });

  it('shows the list of its keys', async () => {
    const list = page.locator('#keys');
    await page.locator('#show-keys').click();
    const shown = () => list.locator('kbd:last-child:visible').allTextContents();
    expect(await shown()).toEqual(['↓', '↑', 'O', 'C', '+', '-', '0', 'M', 'A', 'D', '/']);
    await page.keyboard.press('Escape');
    expect(await list.isVisible()).toBe(false);
    for (const shown of [true, false, true]) {
      await page.keyboard.press('Alt+Slash');
      expect(await list.isVisible()).toBe(shown);
    }
    // It would open behind the list.
    await page.keyboard.press('Alt+KeyM');
    expect(await page.locator('#comments').isVisible()).toBe(false);
    await page.mouse.click(20, 400);
    expect(await list.isVisible()).toBe(false);

    await page.locator('.unfold').evaluate((button) => button.remove());
    await page.keyboard.press('Alt+Slash');
    expect(await shown()).not.toContain('A');
  });

  it('keeps what is being read in place while the size changes', async () => {
    const larger = page.locator('.zoom button').last();
    await page.setViewportSize({ width: 1440, height: 400 });
    await page.locator('.unfold').click();
    const top = async (row: Locator) => (await row.boundingBox())!.y;
    const read = page.frameLocator('iframe').locator('.row', { hasText: '変えていない段落 0' });
    const { y, height } = (await page.locator('.cols').boundingBox())!;
    await page.evaluate((by) => scrollBy(0, by), (await top(read)) - y - height);
    expect(Math.abs((await top(read)) - y - height)).toBeLessThan(1);
    for (let i = 0; i < 3; i++) await larger.click();
    // Less than a third of a line: the row above, whose end is at the edge, may be the one that is held.
    expect(Math.abs((await top(read)) - y - height)).toBeLessThan(8);

    await page.locator('.zoom .reset').click();
    await page.locator('.change').first().click();
    const chosen = page.frameLocator('iframe').locator('.hit');
    const before = await top(chosen);
    await larger.click();
    expect(Math.abs((await top(chosen)) - before)).toBeLessThan(3);
  });

  it('moves the box for a comment along with its text when the size changes', async () => {
    await select(RIGHT);
    await page.locator('#write textarea').fill('書きかけ');
    const gap = async () => {
      const text = await at(SECOND, RIGHT, 'end');
      return (await page.locator('#write').boundingBox())!.y - text.y;
    };
    const before = await gap();
    for (let i = 0; i < 3; i++) await page.locator('.zoom button').last().click();
    expect(Math.abs((await gap()) - before)).toBeLessThan(15);
    expect(await page.locator('#write textarea').inputValue()).toBe('書きかけ');
  });

  it('keeps the title and the buttons in place while scrolling', async () => {
    const box = async (selector: string) => (await page.locator(selector).first().boundingBox())!;
    const bar = await box('.bar');
    expect(bar.y).toBe(0);
    await page.setViewportSize({ width: 1440, height: 400 });
    const next = await box('.next');
    await page.evaluate(() => scrollTo(0, 400));
    expect(await box('.bar')).toEqual(bar);
    expect(await box('.next')).toEqual(next);
    expect((await box('.cols')).y).toBeCloseTo(bar.height, 0);
    expect((await box('.side')).y).toBeCloseTo(bar.height, 0);

    await page.locator('.copy').click();
    const steps = await box('.paste');
    expect(steps.y).toBeGreaterThanOrEqual(bar.height);
    expect(steps.y + steps.height).toBeLessThanOrEqual(400);
    await page.locator('.paste b').click();
    expect(await page.locator('.paste').isVisible()).toBe(true);
    // Most of the page is the frame, whose clicks do not reach the page.
    await page.mouse.click(500, 300);
    expect(await page.locator('.paste').isVisible()).toBe(false);
    await page.locator('.copy').click();
    await page.locator('.paste .close').click();
    expect(await page.locator('.paste').isVisible()).toBe(false);

    // A row that is jumped to must not end up below what stays.
    await page.locator('.change').first().click();
    const cols = await box('.cols');
    const row = (await page.frameLocator('iframe').locator('.hit').boundingBox())!;
    expect(row.y).toBeGreaterThanOrEqual(cols.y + cols.height);
  });
});
