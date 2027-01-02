// Takes the pictures of the README and the manual again. Everything in them is made up, and nothing is sent to Zendesk.
import { mkdir, mkdtemp, readFile, realpath, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';
import { Articles } from '../dist/articles.js';
import { ZendeskClient } from '../dist/zendesk.js';
import { FakeZendesk } from '../test/fake-zendesk.ts';

const OUT = path.resolve(import.meta.dirname, '../docs/images');
const PICTURE = '<p><img src="/hc/article_attachments/1" alt="予約カレンダー"></p>';
const OLD = `<p>予約カレンダーから、空いている会議室を予約できます。</p>
<h2 id="h_book">予約のしかた</h2>
<ol><li>左のメニューで「会議室」を開きます。</li><li>使いたい時間をクリックします。</li><li>「予約する」を押します。</li></ol>
${PICTURE}
<h2 id="h_change">予約を変える</h2>
<p>予約を開いて、新しい時間を選びます。変更は、参加者にメールで届きます。</p>
<h2 id="h_faq">よくある質問</h2>
<p>電話での予約は、受付に伝えてください。</p>
<h3>何日先まで予約できますか</h3><p>60 日先まで予約できます。</p>
<h3>予約を取り消せますか</h3><p>始まる時間の前なら、いつでも取り消せます。</p>
<h3>毎週の予約はできますか</h3><p>予約の画面で「くり返す」を選びます。</p>
<h2 id="h_help">困ったときは</h2><p>画面の右上の「？」から問い合わせてください。</p>`;
const NEW = OLD.replace('使いたい時間をクリックします', '使いたい時間をドラッグして選びます')
  .replace('<li>「予約する」', '<li>参加者を追加します。</li><li>「予約する」')
  .replace('メールで届きます', 'メールとアプリの通知で届きます')
  .replace('<p>電話での予約は、受付に伝えてください。</p>\n', '');
const ENGLISH = `<p>Book a free meeting room from the calendar.</p>
<h2 id="h_book">How to book</h2>
<ol><li>Open "Rooms" in the menu on the left.</li><li>Click the time you want.</li><li>Click "Book".</li></ol>
${PICTURE.replace('予約カレンダー', 'Calendar')}
<h2 id="h_change">Change a booking</h2>
<h2 id="h_faq">Questions</h2>
<p>To book by phone, call the front desk.</p>
<h3>How far ahead can I book?</h3><p>Up to 60 days ahead.</p>
<h3>Can I cancel a booking?</h3><p>Yes, at any time before it starts.</p>
<h3>Can I book every week?</h3><p>Choose "Repeat" when you book.</p>
<h2 id="h_help">Need help?</h2><p>Click "?" at the top right.</p>`;
/** Still says to click the time, as if that was forgotten. */
const NEW_ENGLISH = ENGLISH.replace(
  '<li>Click "Book"',
  '<li>Add the people to invite.</li><li>Click "Book"',
)
  .replace(
    'Change a booking</h2>',
    'Change a booking</h2>\n<p>Open the booking and choose a new time. Everyone invited gets an email and a notification.</p>',
  )
  .replace('<p>To book by phone, call the front desk.</p>\n', '');
const THAI = ENGLISH.replace(/>[^<]+</g, (text) => (text.trim() === '><' ? text : '>ตัวอย่าง<'));

/** The picture inside the article: the calendar of an app that does not exist. */
const booking = (room, from, to, color, name) =>
  `<i style="grid-area:${room + 1}/${from}/auto/${to};background:${color}">${name}</i>`;
const CALENDAR = `<style>*{box-sizing:border-box}body{margin:0;font:15px system-ui,"Hiragino Sans",sans-serif;color:#33413a;background:#f4f7f5}
header{padding:14px 22px;background:#2f6f57;color:#fff;font-weight:700}main{display:grid;grid-template:36px repeat(3,58px)/110px repeat(8,1fr);gap:6px;padding:16px 22px}
b{align-self:center}i{display:grid;place-items:center;border-radius:8px;font-style:normal;font-weight:600}</style>
<header>会議室の予約（見本）</header><main><b></b>${[9, 10, 11, 12, 13, 14, 15, 16].map((h) => `<b>${h}:00</b>`).join('')}
${['けやき', 'さくら', 'もみじ'].map((name, i) => `<b style="grid-area:${i + 2}/1">${name}</b>`).join('')}
${booking(1, 2, 4, '#bfe3d2', '定例')}${booking(1, 6, 8, '#f6d9a8', '面談')}${booking(2, 4, 7, '#c9d8f2', '研修')}${booking(3, 3, 5, '#f1c6c6', '打ち合わせ')}${booking(3, 7, 10, '#bfe3d2', '発表の練習')}</main>`;

const zendesk = new FakeZendesk();
zendesk.articles[100].translations = { ja: { title: '会議室を予約する', body: OLD } };
zendesk.containers['sections/20'] = ['ja', 'en-us', 'th'];
const workspace = path.join(await realpath(await mkdtemp(path.join(tmpdir(), 'zhc-'))), 'w');
await mkdir(workspace);
await mkdir(OUT, { recursive: true });
const articles = new Articles(
  { subdomain: 'example', workspace, clientId: 'client' },
  new ZendeskClient('example', { fetch: zendesk.fetch, accessToken: async () => undefined }),
);
const file = async (name, body) => {
  await writeFile(path.join(workspace, name), body);
  return name;
};
await articles.fetch(100, undefined);
const change = await articles.previewChange(100, [
  {
    locale: 'ja',
    bodyPath: await file('ja.html', NEW),
  },
]);
const languages = await articles.previewChange(100, [
  { locale: 'en-us', title: 'Book a meeting room', bodyPath: await file('en.html', ENGLISH) },
  { locale: 'th', title: 'ตัวอย่าง', bodyPath: await file('th.html', THAI) },
]);
zendesk.articles[100].translations['en-us'] = { title: 'Book a meeting room', body: ENGLISH };
await articles.fetch(100, undefined);
const compared = await articles.previewChange(100, [
  { locale: 'ja', bodyPath: 'ja.html' },
  { locale: 'en-us', bodyPath: await file('en-new.html', NEW_ENGLISH) },
]);
const created = await articles.previewNewArticle(20, [
  { locale: 'ja', title: '会議室を予約する', bodyPath: 'ja.html' },
  { locale: 'en-us', title: 'Book a meeting room', bodyPath: 'en-new.html' },
]);

const browser = await chromium.launch();
const draw = await browser.newPage({ viewport: { width: 900, height: 300 }, deviceScaleFactor: 2 });
await draw.setContent(CALENDAR);
const picture = await draw.screenshot();

/** As narrow as the screen can be with both columns, because the manual shows it in a column of 752 px. */
async function open(url, { width = 1000, height = 580, colorScheme = 'light' } = {}) {
  const page = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: 2,
    colorScheme,
  });
  await page.route('https://example.zendesk.com/**', (route) =>
    route.fulfill({ body: picture, contentType: 'image/png' }),
  );
  await page.goto(url);
  await page.frameLocator('iframe').first().locator(':root[data-theme]').waitFor();
  return page;
}
const save = (page, name, clip) => page.screenshot({ path: path.join(OUT, `${name}.png`), clip });
/** Only the part around what the manual talks about, in its real size. */
async function savePart(page, name, locator, { width = 752, height, left = 0.5, top = 24 }) {
  const box = await locator.boundingBox();
  const view = page.viewportSize();
  const x = Math.min(Math.max(box.x + box.width / 2 - width * left, 0), view.width - width);
  const y = Math.min(Math.max(box.y - top, 0), view.height - height);
  await save(page, name, { x, y, width, height });
}

/** Selects a text in the right column like a person would, which opens the box for a comment. */
async function select(page, text) {
  const [from, to] = await page.locator('iframe:visible').evaluate((frame, text) => {
    const doc = frame.contentDocument;
    const half = [...doc.querySelectorAll('.half:nth-child(2)')].find((h) =>
      h.textContent.includes(text),
    );
    const { left, top } = frame.getBoundingClientRect();
    const walk = doc.createTreeWalker(half, 4);
    const places = [];
    while (walk.nextNode())
      for (let i = 0; i < walk.currentNode.length; i++) places.push([walk.currentNode, i]);
    const start = half.textContent.indexOf(text);
    return [places[start], places[start + text.length - 1]].map(([node, i], last) => {
      const range = doc.createRange();
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const r = range.getBoundingClientRect();
      return [
        Math.round(left + (last ? r.right - 1 : r.left + 1)),
        Math.round(top + (r.top + r.bottom) / 2),
      ];
    });
  }, text);
  await page.mouse.click(...from);
  await page.keyboard.down('Shift');
  await page.mouse.click(...to);
  await page.keyboard.up('Shift');
  await page.locator('#write').waitFor();
}

/** From scripts/samples.mjs. Comments are hidden in a page that is opened as a file. */
async function openSample(colorScheme, height, { name = 'update', width = 1120 } = {}) {
  const page = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: 2,
    colorScheme,
  });
  const body = await readFile(path.resolve(OUT, `../../out/samples/${name}.html`));
  await page.route('https://samples.example/', (route) =>
    route.fulfill({ body, contentType: 'text/html' }),
  );
  await page.goto('https://samples.example/');
  await page.frameLocator('iframe').first().locator(':root[data-theme]').waitFor();
  return page;
}

/** For the top of the manual: a part without the picture, whose colors are not those of the preview. */
async function top(name, colorScheme) {
  const page = await openSample(colorScheme, 700);
  await page.keyboard.press('Alt+KeyA');
  await save(page, name);
}

/** What the top of the manual and the page of the samples show of the screen. */
async function parts(ending, colorScheme) {
  // As narrow as it can be with both columns, so that the article is as wide as the picture.
  const narrow = () => openSample(colorScheme, 900, { width: 924 });
  const saveArticle = async (page, name, top, left) => {
    await page.mouse.move(0, 0);
    const columns = page.locator('.pane:visible .cols');
    await savePart(page, `home-${name}${ending}`, columns, {
      width: 664,
      height: 400,
      left,
      top,
    });
  };
  const sample = async (name) =>
    save(await openSample(colorScheme, 440, { name, width: 1000 }), `sample-${name}${ending}`);
  await Promise.all([
    sample('update'),
    sample('new'),
    (async () => {
      const page = await narrow();
      await page.locator('[data-layout=over]:visible').click();
      await saveArticle(page, 'words', 4);
    })(),
    (async () => {
      const page = await narrow();
      await select(page, '平日の 7:30 から 21:00 まで');
      await page.locator('#write textarea').fill('祝日も使えることを書き足して');
      const columns = await page.locator('.pane:visible .cols').boundingBox();
      const box = await page.locator('#write').boundingBox();
      // A little to the right, where the box ends.
      await saveArticle(page, 'comment', columns.y - box.y + 170, 0.485);
    })(),
    (async () => {
      const page = await narrow();
      const english = page.locator('.lang').nth(1);
      await english.locator('[data-view]').click();
      await english.locator('[data-mode=translation]').click();
      await saveArticle(page, 'translate', 4);
    })(),
  ]);
}

/** The icon of the manual. A phone rounds the corners itself, so they are filled here. */
async function icon() {
  const page = await browser.newPage({ viewport: { width: 180, height: 180 } });
  const svg = await readFile(path.join(OUT, 'icon.svg'), 'utf8');
  await page.setContent(`<body style="margin:0;background:#0b4a94">${svg}`);
  await save(page, 'icon');
}

/** Shown next to a link to the manual. Some apps cut a square out of the middle, so the words stay there. */
async function card() {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  const svg = await readFile(path.join(OUT, 'icon.svg'), 'utf8');
  const picture = await readFile(path.join(OUT, 'top.png'), 'base64');
  await page.setContent(`<style>
    body{margin:0;height:630px;overflow:hidden;background:#e9f0fa;color:#161616;font-family:system-ui,sans-serif;text-align:center}
    svg{display:block;width:104px;margin:44px auto 20px}
    b{display:block;font-size:46px;line-height:1.3}
    p{margin:8px 0 32px;font-size:28px;line-height:1.5}
    img{width:960px;border-radius:12px;box-shadow:0 8px 40px #0b4a9433}
  </style>${svg}<b>Zendesk Help Center MCP</b><p>ヘルプ記事を Claude と一緒に直す</p><img src="data:image/png;base64,${picture}">`);
  await page.locator('img').evaluate((img) => img.decode());
  await save(page, 'card');
}

await Promise.all([
  icon(),
  top('top', 'light').then(card),
  top('top-dark', 'dark'),
  parts('', 'light'),
  parts('-dark', 'dark'),
  (async () => save(await open(change.previewUrl), 'overview'))(),
  (async () => save(await open(change.previewUrl, { colorScheme: 'dark' }), 'dark'))(),
  (async () => {
    const page = await open(change.previewUrl);
    await page.locator('[data-layout=over]').click();
    await page.mouse.move(0, 0);
    await save(page, 'over');
  })(),
  (async () => save(await open(languages.previewUrl), 'languages'))(),
  (async () => save(await open(created.previewUrl), 'new'))(),
  (async () => {
    const page = await open(compared.previewUrl);
    await page.locator('.lang [data-mode]').last().click();
    await page.mouse.move(0, 0);
    await save(page, 'compare');
  })(),
  (async () => {
    const page = await open(change.previewUrl);
    const larger = page.locator('.zoom button').last();
    while (await larger.isEnabled()) await larger.click();
    // So that the picture shows no button under the mouse.
    await page.mouse.move(0, 0);
    await save(page, 'zoom');
  })(),
  (async () => {
    const page = await open(change.previewUrl);
    await page.locator('#show-keys').click();
    await page.mouse.move(0, 0);
    await savePart(page, 'keys', page.locator('#keys'), { height: 440 });
  })(),
  (async () => {
    const page = await open(change.previewUrl);
    await page.locator('.copy').click();
    await page.locator('.paste').waitFor();
    await savePart(page, 'copy', page.locator('.copy'), { height: 300 });
  })(),
  (async () => {
    const page = await open(change.previewUrl);
    await select(page, '使いたい時間をドラッグして選びます。');
    await page.locator('#write textarea').fill('30 分単位で選べることも書いて');
    await savePart(page, 'comment', page.locator('#write'), { height: 380, top: 160 });
    await page.locator('#write .add').click();
    await page.frameLocator('iframe').locator('.half:nth-child(2) img').click();
    await page.locator('#write textarea').fill('新しい画面の画像に差し替えたい');
    await page.locator('#write .add').click();
    await page.locator('#comment-list').click();
    await savePart(page, 'comment-list', page.locator('#comments'), { height: 460, top: 70 });
    await page.locator('#comments .remove').first().click();
    await page.mouse.move(0, 0);
    await savePart(page, 'delete', page.locator('#ask'), { height: 280, top: 60 });
  })(),
]);
await browser.close();
process.exit(0);
