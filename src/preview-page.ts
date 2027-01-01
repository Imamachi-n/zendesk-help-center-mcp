import { createHash } from 'node:crypto';
import {
  escapeHtml as esc,
  foldUnchanged,
  hiddenChanges,
  markHtml,
  type Block,
  type Row,
} from './diff.js';
import { isPublicImage } from './html.js';
import { ARTICLE_CSS, PAGE_CSS, PAGE_SCRIPT } from './preview-assets.js';

export type ChangeKind = 'create_article' | 'add_translation' | 'update_draft' | 'update_published';

const KIND_LABELS: Record<ChangeKind, string> = {
  create_article: '新しい記事',
  add_translation: '翻訳を追加',
  update_draft: '下書きを更新',
  update_published: '公開中の記事を更新',
};

export interface PreviewPage {
  changeId: string;
  kind: ChangeKind;
  articleId: number | null;
  locale: string;
  title: string;
  baseUrl: string;
  rows: Row[];
  warnings: string[];
  /** Uploaded pictures as data URLs, by the URL an article uses. Their own URLs need a login. */
  pictures: Map<string, string>;
}

// Only this page's own script may run, even if article HTML ever slipped through the escaping.
const CSP = [
  "default-src 'none'",
  'img-src https: http: data:',
  "style-src 'unsafe-inline'",
  `script-src 'sha256-${createHash('sha256').update(PAGE_SCRIPT).digest('base64')}'`,
].join('; ');

/**
 * Both versions side by side, paragraph by paragraph, with an outline of what changed where.
 * Article HTML only ever appears inside a frame that cannot run scripts.
 */
export function renderPreviewPage(page: PreviewPage): string {
  const count = (...types: Row['type'][]) => page.rows.filter((r) => types.includes(r.type)).length;
  const total = count('add', 'del', 'mod');
  const plus = count('add', 'mod');
  const minus = count('del', 'mod');
  const isNew = page.kind === 'create_article' || page.kind === 'add_translation';
  const warnings = page.warnings.map((w) => `<li>${esc(w)}</li>`).join('');
  const hasFolds = foldUnchanged(page.rows).some((group) => group.folded);

  return `<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${CSP}">
<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><title>${esc(page.title)} の変更</title><style>${PAGE_CSS}</style></head>
<body>
<header class="top"><h1>${esc(page.title)}</h1><div class="facts">
<span class="tag">${KIND_LABELS[page.kind]}</span>${page.articleId === null ? '' : `<span>記事 ${page.articleId}</span>`}<span>${esc(page.locale)}</span><span>${total} か所の変更</span>
<span>追加 ${plus} ・ 削除 ${minus}</span>
<button class="chip" id="change-id" title="変更 ID をコピー">${esc(page.changeId)}</button><button class="chip" id="theme"></button></div>
${warnings ? `<div class="warns" role="note"><b>反映する前に確認</b><ul>${warnings}</ul></div>` : ''}</header>
<div class="wrap"><nav class="side" aria-label="目次と変更">
<div class="nav"><b>目次と変更</b><span id="position">${total} か所</span><button id="previous" aria-label="前の変更" title="前の変更（p）">↑</button><button id="next" aria-label="次の変更" title="次の変更（n）">↓</button></div>
<ol>${renderOutline(page.rows)}</ol></nav>
<main><div class="cols">${isNew ? '' : `<span>変更前（${page.kind === 'update_draft' ? '下書き' : '公開中'}）</span>`}<span>変更後</span>${hasFolds ? '<button class="chip" id="unfold">すべての段落を表示</button>' : ''}</div>
${renderFrame(page, isNew)}</main></div>
<script>${PAGE_SCRIPT}</script></body></html>
`;
}

const blockOf = (row: Row) => (row.type === 'del' ? row.before : row.after);
const rowId = (rows: Row[], row: Row) => `row-${rows.indexOf(row)}`;

function renderOutline(rows: Row[]): string {
  const sections: { name: string; rows: Row[] }[] = [];
  for (const row of rows) {
    const name = blockOf(row).section;
    const last = sections.at(-1);
    if (last?.name === name) last.rows.push(row);
    else sections.push({ name, rows: [row] });
  }
  return sections
    .map((section) => {
      const changed = section.rows.filter((r) => r.type !== 'same');
      const items = changed.map((row) => {
        const { label, summary } = summarize(row);
        return `<li><button class="change ${row.type}" data-row="${rowId(rows, row)}"><b>${label}</b><span>${esc(summary)}</span></button></li>`;
      });
      const badge = changed.length ? `<em>${changed.length}</em>` : '';
      const list = items.length ? `<ol>${items.join('')}</ol>` : '';
      return `<li><button class="sec${changed.length ? ' has' : ''}" data-row="${rowId(rows, section.rows[0]!)}"><span>${esc(section.name)}</span>${badge}</button>${list}</li>`;
    })
    .join('');
}

function summarize(row: Row): { label: string; summary: string } {
  const b = blockOf(row);
  const content = b.kind === 'img' || b.kind === 'embed' ? b.src : b.text;
  if (row.type !== 'mod') return { label: row.type === 'add' ? '追加' : '削除', summary: content };
  if (row.before.src !== row.after.src) return { label: '差し替え', summary: content };

  const edit = row.words.find((op) => 'del' in op);
  if (edit && 'del' in edit) {
    const [del, ins] = [edit.del.trim(), edit.ins.trim()];
    const summary = del && ins ? `${del} → ${ins}` : del ? `「${del}」を削除` : `「${ins}」を追加`;
    return { label: '変更', summary };
  }
  const link = hiddenChanges(row, 'after').links[0] ?? hiddenChanges(row, 'before').links[0];
  return link === undefined
    ? { label: '書式', summary: content }
    : { label: 'リンク先', summary: link };
}

function renderFrame(page: PreviewPage, isNew: boolean): string {
  const half = (row: Row, side: 'before' | 'after') => {
    const b =
      side === 'before' ? row.type !== 'add' && row.before : row.type !== 'del' && row.after;
    if (!b) return '<div class="half void"></div>';
    const tag = side === 'before' ? 'del' : 'ins';
    const marked = row.type === 'mod' && b.html ? markHtml(b, row.words, tag) : b.html;
    const hidden = hiddenChanges(row, side);
    const notes = [
      ...hidden.links.map((link) => `リンク先 <${tag}>${esc(link)}</${tag}>`),
      ...hidden.tags.map((html) => `HTML <code><${tag}>${esc(html)}</${tag}></code>`),
    ];
    const note = notes.length ? `<div class="note">${notes.join('<br>')}</div>` : '';
    const color = row.type === 'same' ? '' : side === 'before' ? ' old' : ' now';
    return `<div class="half k-${b.kind}${color}">${renderBlock(b, marked, page.pictures)}${note}</div>`;
  };
  const body = foldUnchanged(page.rows).map((group) => {
    const rows = group.rows.map(
      (row) =>
        `<div class="row ${row.type}" id="${rowId(page.rows, row)}">${isNew ? '' : half(row, 'before')}${half(row, 'after')}</div>`,
    );
    if (!group.folded) return rows.join('');
    const label = `変更のない ${rows.length} 段落`;
    return `<details><summary><span class="closed">${label}を表示</span><span class="opened">${label}を閉じる</span></summary>${rows.join('')}</details>`;
  });
  const doc = `<!doctype html><html lang="${esc(page.locale)}"><meta charset="utf-8"><base href="${esc(page.baseUrl)}" target="_blank"><style>${ARTICLE_CSS}</style><body${isNew ? ' class="new"' : ''}>${body.join('')}</body></html>`;
  // allow-same-origin lets the page measure and scroll the frame. Scripts stay blocked without allow-scripts.
  return `<iframe title="変更前と変更後の記事" sandbox="allow-same-origin" srcdoc="${esc(doc)}"></iframe>`;
}

function renderBlock(b: Block, html: string, pictures: Map<string, string>): string {
  switch (b.kind) {
    case 'title':
      return `<div class="title">${html}</div>`;
    case 'li':
      return `<div class="li" style="margin-left:${b.depth * 24}px"><i>${b.marker}</i><div>${html}</div></div>`;
    case 'tr':
      // Spaces between cells only separate them in the text diff.
      return `<div class="tr">${html.replaceAll('\u2002', '')}</div>`;
    case 'img':
      return isPublicImage(b.src)
        ? `<img src="${esc(pictures.get(b.src) ?? b.src)}" alt="${esc(b.text)}">`
        : `<div class="media">アップロードしていない画像: ${esc(b.src)}</div>`;
    case 'embed':
      return `<div class="media">動画などの埋め込み: ${esc(b.src)}</div>`;
    case 'hr':
      return '<hr>';
    case 'code':
      return `<pre>${html}</pre>`;
  }
  const tag = /^(h[1-6]|pre|blockquote)$/.test(b.kind) ? b.kind : 'p';
  return `<${tag}>${html}</${tag}>`;
}
