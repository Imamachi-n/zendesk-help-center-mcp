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
import type { Pair } from './translation.js';

export type ChangeKind = 'create_article' | 'add_translation' | 'update_draft' | 'update_published';

const KIND_LABELS: Record<ChangeKind, string> = {
  create_article: '新しい記事',
  add_translation: '翻訳を追加',
  update_draft: '下書きを更新',
  update_published: '公開中の記事を更新',
};
const PROBLEM_LABELS = { missing: '訳なし', extra: '原文になし', untranslated: '未翻訳' };

/** One language of an article. */
export interface PreviewView {
  kind: ChangeKind;
  locale: string;
  title: string;
  /** The HTML to paste into the Zendesk editor. */
  body: string;
  rows: Row[];
  warnings: string[];
  /** The article in its source language next to this translation. */
  source: { locale: string; pairs: Pair[] } | undefined;
}

export interface PreviewPage {
  changeId: string;
  articleId: number | null;
  baseUrl: string;
  views: PreviewView[];
  /** Uploaded pictures as data URLs, by the URL an article uses. Their own URLs need a login. */
  pictures: Map<string, string>;
}

// Only this page's own script may run, even if article HTML ever slipped through the escaping.
const CSP = [
  "default-src 'none'",
  'img-src https: http: data:',
  "style-src 'unsafe-inline'",
  "connect-src 'self'",
  `script-src 'sha256-${createHash('sha256').update(PAGE_SCRIPT).digest('base64')}'`,
].join('; ');

const languageNames = new Intl.DisplayNames(['ja'], { type: 'language', fallback: 'code' });
const languageName = (locale: string) => esc(languageNames.of(locale) ?? locale);
const isNew = (view: PreviewView) =>
  view.kind === 'create_article' || view.kind === 'add_translation';

/**
 * Two versions side by side, paragraph by paragraph, with an outline of where to look. A change is compared
 * with what Zendesk has, and a translation with the article in its source language.
 * Article HTML only ever appears inside frames that cannot run scripts.
 */
export function renderPreviewPage(page: PreviewPage): string {
  const several = page.views.length > 1;
  const controls = `<button class="chip" id="comment-list">コメント一覧</button><button class="chip" id="change-id" title="変更 ID をコピー">${esc(page.changeId)}</button><button class="chip" id="theme"></button>`;
  const tabs = page.views.map((view, i) => {
    const alert = view.warnings.length
      ? `<em title="警告 ${view.warnings.length} 件">${view.warnings.length}</em>`
      : '';
    return `<button role="tab" data-view="${i}">${languageName(view.locale)}${alert}</button>`;
  });
  return `<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${CSP}">
<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><title>${esc(page.views[0]?.title ?? '')} の変更</title><style>${PAGE_CSS}</style></head>
<body>
${several ? `<div class="langs"><div role="tablist" aria-label="言語">${tabs.join('')}</div>${controls}</div>` : ''}
${page.views.map((view) => renderView(page, view, several ? '' : controls)).join('\n')}
${COMMENTS}
<script>${PAGE_SCRIPT}</script></body></html>
`;
}

const COMMENTS = `<aside id="comments" aria-label="コメント一覧" hidden>
<div class="heading"><b>コメント一覧</b><button class="close" aria-label="閉じる">×</button></div>
<div class="body"><p class="empty">まだコメントはありません。記事の文を選ぶか、段落の横の 💬 を押すと書けます。</p><ol class="sent"></ol><ol class="list"></ol><button class="chip whole">記事全体にコメントする</button></div></aside>
<div id="write" role="dialog" aria-label="コメントを書く" hidden><div class="target"></div>
<textarea rows="3" aria-label="コメント" placeholder="直してほしいことを書く（画像も貼れる）"></textarea><div class="shots"></div>
<div class="tools"><label class="chip">画像<input type="file" accept="image/png,image/jpeg,image/gif,image/webp" multiple></label><button class="chip cancel">やめる</button><button class="chip main add" title="⌘ / Ctrl + Enter">追加</button></div></div>
<div id="send" hidden><p role="status"></p><a class="newer" hidden>直したプレビューを開く</a><button class="send"></button></div>`;

/** For text that is already in Zendesk, because pasting needs an article to paste into. */
function renderCopy(page: PreviewPage, view: PreviewView): { button: string; steps: string } {
  if (page.articleId === null) return { button: '', steps: '' };
  const editor = `${page.baseUrl}knowledge/articles/${page.articleId}/${view.locale}`;
  const retitled = view.rows[0]?.type !== 'same';
  const steps = [
    `<a href="${esc(editor)}" target="_blank" rel="noreferrer">編集画面を開く</a>。言語が${languageName(view.locale)}になっていることを確かめる`,
    '本文をすべて選んで（⌘A / Ctrl+A）、貼り付ける（⌘V / Ctrl+V）。「書式なしで貼り付け」は使わない',
    retitled ? `タイトルも変える <button class="chip title-copy">タイトルをコピー</button>` : '',
    '「保存」を押す。「公開」は押さない',
  ];
  return {
    button: `<button class="chip main copy" data-html="${esc(view.body)}" data-base="${esc(page.baseUrl)}">Zendesk 用にコピー</button>`,
    steps: `<div class="paste" role="status" hidden><b>コピーしました。次は Zendesk で</b><ol>${steps
      .filter(Boolean)
      .map((step) => `<li>${step}</li>`)
      .join(
        '',
      )}</ol><p>見出しや画像が入らないとき、崩れるとき: <button class="chip html-copy">HTML をコピー</button> を押し、編集画面の「HTML」を開いて、中身をすべて置き換える</p></div>`,
  };
}

function renderView(page: PreviewPage, view: PreviewView, controls: string): string {
  const count = (...types: Row['type'][]) => view.rows.filter((r) => types.includes(r.type)).length;
  const problems = view.source?.pairs.filter((p) => p.problem).length ?? 0;
  const copy = renderCopy(page, view);
  const facts = [
    `<span class="tag">${KIND_LABELS[view.kind]}</span>`,
    page.articleId === null ? '' : `<span>記事 ${page.articleId}</span>`,
    `<span>${esc(view.locale)}</span>`,
    isNew(view)
      ? `<span>${view.rows.length} 段落</span>`
      : `<span>${count('add', 'del', 'mod')} か所の変更</span><span>追加 ${count('add', 'mod')} ・ 削除 ${count('del', 'mod')}</span>`,
    view.source ? `<span>原文との違い ${problems} か所</span>` : '',
    `<span class="actions">${copy.button}${controls}</span>`,
  ];
  const warnings = view.warnings.map((w) => `<li>${esc(w)}</li>`).join('');
  // Every paragraph of a new translation is new, so comparing it with nothing would only be noise.
  const panes = [
    ...(view.source && isNew(view) ? [] : [renderChanges(page, view)]),
    ...(view.source ? [renderTranslation(page, view.source, view.locale)] : []),
  ];
  return `<section class="view" data-locale="${esc(view.locale)}"><header class="top"><h1>${esc(view.title)}</h1><div class="facts">${facts.join('')}</div>${copy.steps}
${warnings ? `<div class="warns" role="note"><b>反映する前に確認</b><ul>${warnings}</ul></div>` : ''}</header>
${panes.map((pane) => renderPane(pane, panes.length > 1)).join('\n')}</section>`;
}

interface Pane {
  name: string;
  /** What the other pane of the same language compares with. */
  other: string;
  columns: { text: string; className: string }[];
  stops: Stop[];
  noun: string;
  frame: string;
  folds: boolean;
}

/** A row as the outline sees it. Only rows with a label are worth stopping at. */
interface Stop {
  id: string;
  section: string;
  label?: string;
  summary?: string;
  className?: string;
}

function renderPane(pane: Pane, switchable: boolean): string {
  const total = pane.stops.filter((s) => s.label).length;
  const columns = pane.columns.map((c) => `<span class="${c.className}">${c.text}</span>`).join('');
  return `<div class="pane"><div class="wrap"><nav class="side" aria-label="${pane.name}">
<div class="nav"><b>${pane.name}</b><span class="position">${total ? `${total} か所` : `${pane.noun}なし`}</span><button class="previous" aria-label="前へ" title="前へ（p）">↑</button><button class="next" aria-label="次へ" title="次へ（n）">↓</button></div>
<ol>${renderOutline(pane.stops)}</ol></nav>
<main><div class="cols">${columns}<div class="buttons">${switchable ? `<button class="chip switch">${pane.other}</button>` : ''}${pane.folds ? '<button class="chip unfold">すべての段落を表示</button>' : ''}</div></div>
${pane.frame}</main></div></div>`;
}

function renderOutline(stops: Stop[]): string {
  const sections: { name: string; stops: Stop[] }[] = [];
  for (const stop of stops) {
    const last = sections.at(-1);
    if (last?.name === stop.section) last.stops.push(stop);
    else sections.push({ name: stop.section, stops: [stop] });
  }
  return sections
    .map((section) => {
      const items = section.stops.flatMap(({ id, label, summary = '', className = '' }) =>
        label
          ? `<li><button class="change ${className}" data-row="${id}"><b>${label}</b><span>${esc(summary)}</span></button></li>`
          : [],
      );
      const badge = items.length ? `<em>${items.length}</em>` : '';
      const list = items.length ? `<ol>${items.join('')}</ol>` : '';
      return `<li><button class="sec${items.length ? ' has' : ''}" data-row="${section.stops[0]!.id}"><span>${esc(section.name)}</span>${badge}</button>${list}</li>`;
    })
    .join('');
}

const contentOf = (b: Block) => (b.kind === 'img' || b.kind === 'embed' ? b.src : b.text);

function renderChanges(page: PreviewPage, view: PreviewView): Pane {
  const alone = isNew(view);
  const problems = view.source?.pairs.filter((p) => p.problem).length ?? 0;
  const ids = new Map(view.rows.map((row, i) => [row, `row-${i}`]));
  const half = (row: Row, side: 'before' | 'after') => {
    const b =
      side === 'before' ? row.type !== 'add' && row.before : row.type !== 'del' && row.after;
    if (!b) return VOID;
    const tag = side === 'before' ? 'del' : 'ins';
    const marked = row.type === 'mod' && b.html ? markHtml(b, row.words, tag) : b.html;
    const hidden = hiddenChanges(row, side);
    const notes = [
      ...hidden.links.map((link) => `リンク先 <${tag}>${esc(link)}</${tag}>`),
      ...hidden.tags.map((html) => `HTML <code><${tag}>${esc(html)}</${tag}></code>`),
    ];
    const note = notes.length ? `<div class="note">${notes.join('<br>')}</div>` : '';
    const color = row.type === 'same' ? '' : side === 'before' ? 'old' : 'now';
    return renderHalf(b, color, renderBlock(b, marked, page.pictures) + note);
  };
  const groups = foldUnchanged(view.rows);
  const body = groups.map((group) => {
    const rows = group.rows.map(
      (row) =>
        `<div class="row ${row.type}" id="${ids.get(row)}">${alone ? '' : half(row, 'before')}${half(row, 'after')}</div>`,
    );
    if (!group.folded) return rows.join('');
    const label = `変更のない ${rows.length} 段落`;
    return `<details><summary><span class="closed">${label}を表示</span><span class="opened">${label}を閉じる</span></summary>${rows.join('')}</details>`;
  });
  const before = {
    text: `変更前（${view.kind === 'update_draft' ? '下書き' : '公開中'}）`,
    className: 'from',
  };
  return {
    name: '目次と変更',
    other: `原文と比べる${problems ? `（要確認 ${problems}）` : ''}`,
    noun: '変更',
    columns: [...(alone ? [] : [before]), { text: '変更後', className: 'to' }],
    stops: view.rows.map((row) => ({
      id: ids.get(row)!,
      section: (row.type === 'del' ? row.before : row.after).section,
      ...(row.type === 'same' ? {} : { ...summarize(row), className: row.type }),
    })),
    frame: renderFrame(page, view.locale, '変更前と変更後の記事', body.join(''), alone),
    folds: groups.some((group) => group.folded),
  };
}

function summarize(row: Exclude<Row, { type: 'same' }>): { label: string; summary: string } {
  if (row.type === 'add') return { label: '追加', summary: contentOf(row.after) };
  if (row.type === 'del') return { label: '削除', summary: contentOf(row.before) };
  if (row.before.src !== row.after.src) {
    return { label: '差し替え', summary: contentOf(row.after) };
  }
  const edit = row.words.find((op) => 'del' in op);
  if (edit && 'del' in edit) {
    const [del, ins] = [edit.del.trim(), edit.ins.trim()];
    const summary = del && ins ? `${del} → ${ins}` : del ? `「${del}」を削除` : `「${ins}」を追加`;
    return { label: '変更', summary };
  }
  const link = hiddenChanges(row, 'after').links[0] ?? hiddenChanges(row, 'before').links[0];
  return link === undefined
    ? { label: '書式', summary: contentOf(row.after) }
    : { label: 'リンク先', summary: link };
}

function renderTranslation(
  page: PreviewPage,
  source: NonNullable<PreviewView['source']>,
  locale: string,
): Pane {
  let section = '冒頭';
  const stops: Stop[] = [];
  const rows = source.pairs.map(({ source: original, translation, problem }, i) => {
    const id = `row-${i}`;
    section = translation?.section ?? section;
    const shown = translation ?? original;
    stops.push({
      id,
      section,
      ...(problem && shown
        ? {
            label: PROBLEM_LABELS[problem],
            summary: contentOf(shown),
            className: problem === 'extra' ? 'add' : 'del',
          }
        : {}),
    });
    const half = (b: Block | undefined, check: boolean) =>
      b ? renderHalf(b, check ? 'check' : '', renderBlock(b, b.html, page.pictures)) : VOID;
    const left = half(original, problem === 'missing');
    const right = half(translation, problem === 'extra' || problem === 'untranslated');
    return `<div class="row pair" id="${id}">${left}${right}</div>`;
  });
  return {
    name: '目次と確認',
    other: '変更前と比べる',
    noun: '要確認',
    columns: [
      { text: `原文（${languageName(source.locale)}）`, className: '' },
      { text: `翻訳（${languageName(locale)}）`, className: '' },
    ],
    stops,
    frame: renderFrame(page, locale, '原文と翻訳', rows.join(''), false),
    folds: false,
  };
}

const VOID = '<div class="half void"></div>';
const renderHalf = (b: Block, className: string, html: string) =>
  `<div class="half k-${b.kind} ${className}">${html}</div>`;

function renderFrame(
  page: PreviewPage,
  locale: string,
  title: string,
  body: string,
  alone: boolean,
): string {
  const doc = `<!doctype html><html lang="${esc(locale)}"><meta charset="utf-8"><base href="${esc(page.baseUrl)}" target="_blank"><style>${ARTICLE_CSS}</style><body${alone ? ' class="new"' : ''}>${body}</body></html>`;
  // allow-same-origin lets the page measure and scroll the frame. Scripts stay blocked without allow-scripts.
  return `<div class="sheet"><iframe title="${title}" sandbox="allow-same-origin" srcdoc="${esc(doc)}"></iframe><div class="marks"></div></div>`;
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
        ? `<img src="${esc(pictures.get(b.src) ?? b.src)}" alt="${esc(b.text)}" data-src="${esc(b.src)}">`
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
