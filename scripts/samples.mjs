// Makes the sample previews that the README links to, in out/samples or the given folder. CI publishes them.
// The articles in samples/ are made up, and nothing is sent to Zendesk.
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, realpath, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { FakeZendesk } from '../test/fake-zendesk.ts';

// The page names the keys of the computer that makes it. The script below changes them for other computers.
Object.defineProperty(process, 'platform', { value: 'darwin' });
const { Articles } = await import('../dist/articles.js');
const { ZendeskClient } = await import('../dist/zendesk.js');

const root = path.resolve(import.meta.dirname, '..');
const OUT = path.resolve(process.argv[2] ?? path.join(root, 'out/samples'));
const read = (file) => readFile(path.join(root, 'samples', file), 'utf8');
const TITLES = { ja: '会議室を予約する', 'en-us': 'Book a meeting room', th: 'จองห้องประชุม' };

/** The picture inside the article: the calendar of an app that does not exist. */
const ROOMS = ['けやき', 'さくら', 'もみじ'];
const BOOKINGS = [
  [0, 9, 11, '#bfe3d2', '定例'],
  [0, 13, 15, '#f6d9a8', '面談'],
  [1, 11, 14, '#c9d8f2', '研修'],
  [2, 10, 12, '#f1c6c6', '打ち合わせ'],
  [2, 14, 17, '#bfe3d2', '発表の練習'],
];
const left = (hour) => 130 + (hour - 9) * 94;
const words = (x, y, text, more = '') => `<text x="${x}" y="${y}" ${more}>${text}</text>`;
const CALENDAR = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 290" width="900" height="290" font-family="system-ui,sans-serif" font-size="15" font-weight="600" fill="#33413a"><rect width="900" height="290" fill="#f4f7f5"/><rect width="900" height="48" fill="#2f6f57"/>${words(22, 30, '会議室の予約（見本）', 'fill="#fff"')}
${Array.from({ length: 8 }, (_, i) => words(left(i + 9), 82, `${i + 9}:00`)).join('')}
${ROOMS.map((room, i) => words(22, 131 + i * 62, room)).join('')}
${BOOKINGS.map(([room, from, to, color, name]) => `<rect x="${left(from)}" y="${98 + room * 62}" width="${left(to) - left(from) - 6}" height="54" rx="8" fill="${color}"/>${words((left(from) + left(to) - 6) / 2, 131 + room * 62, name, 'text-anchor="middle"')}`).join('')}</svg>`;
const PICTURE = `data:image/svg+xml;base64,${Buffer.from(CALENDAR).toString('base64')}`;

const ICON = `data:image/svg+xml;base64,${await readFile(path.join(root, 'docs/images/icon.svg'), 'base64')}`;

/** What Slack and others show next to a link to a sample. */
const CARD = `<meta name="robots" content="noindex"><meta property="og:image" content="https://imamachi-n.github.io/zendesk-help-center-mcp/images/card.png"><meta property="og:description" content="Zendesk Help Center MCP のプレビュー画面を、架空の記事で触れる見本"><meta name="twitter:card" content="summary_large_image">`;

/** Runs before the script of the page. There is no Claude and no Zendesk behind a sample. */
const SCRIPT = `(()=>{
  const note=document.getElementById('sample-note');
  let timer=0;
  addEventListener('click',e=>{
    const used=e.target.closest('.send,a[href^="https://example.zendesk.com/"]');
    if(!used)return;
    e.preventDefault();e.stopImmediatePropagation();
    note.textContent='これは見本です。'+(used.matches('a')?'Zendesk は開きません。':'コメントは Claude に届きません。');
    note.hidden=false;
    clearTimeout(timer);timer=setTimeout(()=>note.hidden=true,4000);
  },true);
  if(navigator.platform.startsWith('Mac'))return;
  const keys=document.getElementById('keys'),walk=document.createTreeWalker(keys,NodeFilter.SHOW_TEXT);
  while(walk.nextNode())walk.currentNode.data=walk.currentNode.data.replace('⌥ option','Alt');
  document.querySelector('#write .add').title='Ctrl + Enter';
})()`;
const NOTE = `<p id="sample-note" role="alert" style="position:fixed;z-index:20;left:50%;top:50%;transform:translate(-50%,-50%);margin:0;padding:14px 20px;border:1px solid var(--ink);border-radius:3px;background:var(--paper);color:var(--ink);box-shadow:0 6px 24px #0000001f;white-space:nowrap" hidden></p>`;

function toSample(html) {
  const swap = (text, from, to) => {
    if (!text.match(from)) throw new Error(`Not in the page: ${from}`);
    return text.replace(from, () => to);
  };
  const hash = createHash('sha256').update(SCRIPT).digest('base64');
  let page = swap(html, "script-src '", `script-src 'sha256-${hash}' '`);
  page = swap(page, 'rel="icon" href="data:,"', `rel="icon" href="${ICON}"`);
  page = swap(page, '<title>', `${CARD}<title>見本：`);
  page = swap(page, '<script>', `${NOTE}\n<script>${SCRIPT}</script>\n<script>`);
  // Inside a frame, the article is escaped. What is copied for Zendesk keeps the address.
  return swap(page, /(?<=&#60;img src=&#34;)[^&]*\/hc\/article_attachments\/1(?=&#34;)/g, PICTURE);
}

const zendesk = new FakeZendesk();
const before = async (locale) => ({
  title: TITLES[locale],
  body: await read(`before/${locale}.html`),
});
zendesk.articles[100].translations = { ja: await before('ja'), 'en-us': await before('en-us') };
zendesk.containers['sections/20'] = ['ja', 'en-us', 'th'];
const workspace = path.join(await realpath(await mkdtemp(path.join(tmpdir(), 'zhc-'))), 'w');
await mkdir(workspace);
const articles = new Articles(
  { subdomain: 'example', workspace, clientId: 'client' },
  new ZendeskClient('example', { fetch: zendesk.fetch, accessToken: async () => undefined }),
);
await articles.fetch(100, undefined);
const after = [];
for (const [locale, title] of Object.entries(TITLES)) {
  const bodyPath = `${locale}.html`;
  await writeFile(path.join(workspace, bodyPath), await read(`after/${bodyPath}`));
  after.push({ locale, title, bodyPath });
}
const previews = {
  update: await articles.previewChange(100, after),
  new: await articles.previewNewArticle(20, after),
};
await mkdir(OUT, { recursive: true });
for (const [name, { previewFile, warnings }] of Object.entries(previews)) {
  const file = path.join(OUT, `${name}.html`);
  await writeFile(file, toSample(await readFile(previewFile, 'utf8')));
  console.log(file, warnings ?? '');
}
// The server of the previews would keep this running.
process.exit(0);
