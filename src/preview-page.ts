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
  /** What Zendesk has now: this translation, or the source of a new one. */
  original: { locale: string; draft: boolean } | undefined;
  /** The article in its source language next to this translation. */
  source: { locale: string; pairs: Pair[] } | undefined;
}

export interface PreviewPage {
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
  const title = esc(page.views[0]?.title ?? '');
  const facts = page.views.map((view) => renderFacts(page, view));
  // Pasting needs an article to paste into.
  const pasteable = page.articleId !== null;
  const tabs = page.views.map((view, i) => {
    const alert = view.warnings.length
      ? `<em title="警告 ${view.warnings.length} 件"><span>要確認 </span>${view.warnings.length}</em>`
      : '';
    return `<button role="tab" data-view="${i}">${languageName(view.locale)}${alert}</button>`;
  });
  return `<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${CSP}">
<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><title>${title} の変更</title><style>${PAGE_CSS}</style></head>
<body>
<header class="bar">${several ? `<div class="tabs" role="tablist" aria-label="言語">${tabs.join('')}</div>` : `<div class="about"><h1 title="${title}">${title}</h1>${facts[0] ?? ''}</div>`}
<div class="actions"><button class="chip" id="comment-list" aria-label="コメント一覧">${ICONS.comment}<span>コメント一覧</span><em></em></button><div class="zoom" role="group" aria-label="文字の大きさと間隔"><button class="chip" data-key="-" aria-label="小さくする">−</button><button class="chip reset" data-key="0"></button><button class="chip" data-key="+" aria-label="大きくする">+</button></div><button class="chip icon" id="show-keys" data-key="/" aria-label="ショートカットキー">${ICONS.keyboard}</button><button class="chip icon" id="theme" data-key="KeyD">${ICONS.moon}${ICONS.sun}</button>${pasteable ? `<button class="chip main copy">${ICONS.copy}<span>Zendesk 用にコピー</span></button>` : ''}</div>
${pasteable ? page.views.map((view) => renderPasteSteps(page, view)).join('\n') : ''}</header>
${page.views
  .map((view, i) => {
    const name = esc(view.title);
    const top = several
      ? `<div class="top"><h1 title="${name}">${name}</h1>${facts[i]}</div>\n`
      : '';
    return `<section class="view" data-locale="${esc(view.locale)}">${top}${renderPanes(page, view)}</section>`;
  })
  .join('\n')}
${COMMENTS}
${KEYS}
<script>${PAGE_SCRIPT}</script></body></html>
`;
}

// The page is shown on the computer that makes it.
const MAC = process.platform === 'darwin';

const icon = (paths: string, name = '') =>
  `<svg class="${name}" viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>`;
const ICONS = {
  copy: icon(
    '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>',
  ),
  comment: icon(
    '<path d="M4 4h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1h-8l-5 4v-4H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z"/>',
  ),
  external: icon(
    '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  ),
  picture: icon(
    '<path d="M4 4h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM3 17l5-5 4 4 3-3 6 5"/><circle cx="15.5" cy="8.5" r="1.5"/>',
  ),
  edit: icon('<path d="M4 20l1-5L16 4l4 4L9 19zM13 7l4 4"/>'),
  remove: icon('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>'),
  spread: icon('<path d="M12 9.5V2M8 6l4-4 4 4M12 14.5V22M8 18l4 4 4-4"/>', 'spread'),
  fold: icon('<path d="M12 1.5V9M8 5l4 4 4-4M12 22.5V15M8 19l4-4 4 4"/>', 'fold'),
  keyboard: icon(
    '<rect x="2" y="5.5" width="20" height="13" rx="2"/><path d="M5.5 10h1.5M9.3 10h1.5M13.2 10h1.5M17 10h1.5M8 14.5h8"/>',
  ),
  moon: icon('<path d="M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a7 7 0 0 0 11 11z"/>', 'moon'),
  sun: icon(
    '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    'sun',
  ),
};

const COMMENTS = `<aside id="comments" aria-label="コメント一覧" hidden>
<div class="heading"><b>コメント一覧</b><button class="close" aria-label="閉じる">×</button></div>
<div class="body"><p class="empty">まだコメントはありません。記事の文を選ぶか、画像を押すと書けます。</p><ol class="sent"></ol><ol class="list"></ol><button class="chip whole">記事全体にコメントする</button></div></aside>
<template id="own"><div class="own"><button class="chip">${ICONS.edit}編集</button><button class="chip">${ICONS.remove}削除</button></div></template>
<div id="write" role="dialog" aria-label="コメントを書く" hidden><div class="target"></div>
<textarea rows="3" aria-label="コメント" placeholder="直してほしいことを書く（画像も貼れる）"></textarea><div class="shots"></div>
<div class="tools"><label class="chip">${ICONS.picture}画像<input type="file" accept="image/png,image/jpeg,image/gif,image/webp" multiple></label><button class="chip cancel">キャンセル</button><button class="chip main add" title="${MAC ? '⌘' : 'Ctrl + '}Enter">追加</button></div></div>
<div id="send" hidden><p role="status"></p><a class="newer" hidden>直したプレビューを開く</a><button class="send"></button></div>`;

const OPTION = MAC ? '⌥ option' : 'Alt';
/** "button" is the data-key of the button that the key presses, which shows its line when the mouse rests on it. */
const SHORTCUTS: [group: string, keys: [what: string, key: string, button: string][]][] = [
  [
    '移動',
    [
      ['次の変更・要確認へ', '↓', 'ArrowDown'],
      ['前の変更・要確認へ', '↑', 'ArrowUp'],
    ],
  ],
  [
    '文字の大きさと間隔',
    [
      ['大きくする', '+', '+'],
      ['小さくする', '-', '-'],
      ['100% に戻す', '0', '0'],
    ],
  ],
  [
    '表示',
    [
      ['すべての段落を表示・たたむ', 'A', 'KeyA'],
      ['明るい表示・暗い表示を切り替える', 'D', 'KeyD'],
      ['ショートカットキーの一覧を開く・閉じる', '/', '/'],
    ],
  ],
];
const KEYS = `<dialog id="keys" aria-labelledby="keys-title"><div class="sheet"><div class="heading"><b id="keys-title">ショートカットキー</b><button class="close" aria-label="閉じる">×</button></div>
${SHORTCUTS.map(
  ([group, rows]) =>
    `<section><h2>${group}</h2><dl>${rows.map(([what, key, button]) => `<div data-for="${button}"><dt>${what}</dt><dd><kbd>${OPTION}</kbd><kbd>${key}</kbd></dd></div>`).join('')}</dl></section>`,
).join('\n')}
<p>文字の入力中は、${OPTION} の操作は使えない。</p></div></dialog>
<div id="tip" role="tooltip" hidden></div>`;

const editorUrl = (page: PreviewPage, locale: string) =>
  `${page.baseUrl}knowledge/articles/${page.articleId}/${locale}`;

function renderOriginal(page: PreviewPage, { kind, original }: PreviewView): string {
  if (!original) return '';
  // Readers have no page for a draft, so it opens in the editor.
  const url = original.draft
    ? editorUrl(page, original.locale)
    : `${page.baseUrl}hc/${original.locale}/articles/${page.articleId}`;
  const name =
    kind === 'add_translation' ? '原文の記事' : original.draft ? '元の下書き' : '元の記事';
  return `<a class="original" href="${esc(url)}" target="_blank" rel="noreferrer" title="${name}（${page.articleId}）を Zendesk で開く">${name}${ICONS.external}</a>`;
}

/** What to do in the Zendesk editor after copying. */
function renderPasteSteps(page: PreviewPage, view: PreviewView): string {
  const editor = editorUrl(page, view.locale);
  const retitled = view.rows[0]?.type !== 'same';
  const steps = [
    `<a href="${esc(editor)}" target="_blank" rel="noreferrer">編集画面を開く</a>。言語が${languageName(view.locale)}になっていることを確かめる`,
    '本文をすべて選んで（⌘A / Ctrl+A）、貼り付ける（⌘V / Ctrl+V）。「書式なしで貼り付け」は使わない',
    retitled ? `タイトルも変える <button class="chip title-copy">タイトルをコピー</button>` : '',
    '「保存」を押す。「公開」は押さない',
  ];
  const items = steps.filter(Boolean).map((step) => `<li>${step}</li>`);
  return `<div class="paste" role="status" data-html="${esc(view.body)}" data-base="${esc(page.baseUrl)}" data-title="${esc(view.title)}" hidden><button class="close" aria-label="閉じる">×</button><b>コピーしました。次は Zendesk で</b><ol>${items.join('')}</ol></div>`;
}

function renderFacts(page: PreviewPage, view: PreviewView): string {
  const count = (...types: Row['type'][]) => view.rows.filter((r) => types.includes(r.type)).length;
  const problems = view.source?.pairs.filter((p) => p.problem).length ?? 0;
  const facts = [
    `<span class="tag">${KIND_LABELS[view.kind]}</span>`,
    renderOriginal(page, view),
    `<span>${esc(view.locale)}</span>`,
    isNew(view)
      ? `<span>${view.rows.length} 段落</span>`
      : `<span>${count('add', 'del', 'mod')} か所の変更</span><span>追加 ${count('add', 'mod')} ・ 削除 ${count('del', 'mod')}</span>`,
    view.source ? `<span>原文との違い ${problems} か所</span>` : '',
  ];
  return `<div class="facts">${facts.join('')}</div>`;
}

function renderPanes(page: PreviewPage, view: PreviewView): string {
  const warnings = view.warnings.map((w) => `<li>${esc(w)}</li>`).join('');
  // Every paragraph of a new translation is new, so comparing it with nothing would only be noise.
  const panes = [
    ...(view.source && isNew(view) ? [] : [renderChanges(page, view)]),
    ...(view.source ? [renderTranslation(page, view.source, view.locale)] : []),
  ];
  const note = warnings
    ? `<div class="warns" role="note"><b>反映する前に確認</b><ul>${warnings}</ul></div>\n`
    : '';
  return panes.map((pane) => renderPane(pane, panes.length > 1, note)).join('\n');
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
  /** HTML, so article text must be escaped. */
  summary?: string;
  className?: string;
}

function renderPane(pane: Pane, switchable: boolean, note: string): string {
  const total = pane.stops.filter((s) => s.label).length;
  const columns = pane.columns.map((c) => `<span class="${c.className}">${c.text}</span>`).join('');
  return `<div class="pane"><div class="wrap"><nav class="side" aria-label="${pane.name}">
<div class="nav"><b>${pane.name}</b><span class="position">${total ? `${total} か所` : `${pane.noun}なし`}</span><button class="previous" data-key="ArrowUp" aria-label="前へ">↑</button><button class="next" data-key="ArrowDown" aria-label="次へ">↓</button></div>
<ol>${renderOutline(pane.stops)}</ol></nav>
<main><div class="cols">${columns}<div class="buttons">${switchable ? `<button class="chip switch">${pane.other}</button>` : ''}${pane.folds ? `<button class="chip unfold" data-key="KeyA">${ICONS.spread}${ICONS.fold}<span>すべての段落を表示</span></button>` : ''}</div></div>
${note}${pane.frame}</main></div></div>`;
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
          ? `<li><button class="change ${className}" data-row="${id}"><b>${label}</b><span>${summary}</span></button></li>`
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
    return `<details><summary><span class="closed">${ICONS.spread}${label}を表示</span><span class="opened">${ICONS.fold}${label}を閉じる</span></summary>${rows.join('')}</details>`;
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
  if (row.type === 'add') return { label: '追加', summary: esc(contentOf(row.after)) };
  if (row.type === 'del') return { label: '削除', summary: esc(contentOf(row.before)) };
  if (row.before.src !== row.after.src) {
    return { label: '差し替え', summary: esc(contentOf(row.after)) };
  }
  const edit = row.words.find((op) => 'del' in op);
  if (edit && 'del' in edit) {
    const del = edit.del.trim() && `<del>${esc(edit.del.trim())}</del>`;
    const ins = edit.ins.trim() && `<ins>${esc(edit.ins.trim())}</ins>`;
    const summary = del && ins ? `${del} → ${ins}` : del ? `「${del}」を削除` : `「${ins}」を追加`;
    return { label: '変更', summary };
  }
  const link = hiddenChanges(row, 'after').links[0] ?? hiddenChanges(row, 'before').links[0];
  return link === undefined
    ? { label: '書式', summary: esc(contentOf(row.after)) }
    : { label: 'リンク先', summary: esc(link) };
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
            summary: esc(contentOf(shown)),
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
  `<div class="half k-${b.kind} ${className}${b.firstRow ? ' first' : ''}${b.lastRow ? ' last' : ''}">${html}</div>`;

function renderFrame(
  page: PreviewPage,
  locale: string,
  title: string,
  body: string,
  alone: boolean,
): string {
  const doc = `<!doctype html><html lang="${esc(locale)}"><meta charset="utf-8"><base href="${esc(page.baseUrl)}" target="_blank"><style>${ARTICLE_CSS}</style><body${alone ? ' class="new"' : ''}>${body}</body></html>`;
  // allow-same-origin lets the page measure and scroll the frame. Scripts stay blocked without allow-scripts.
  return `<iframe title="${title}" sandbox="allow-same-origin" srcdoc="${esc(doc)}"></iframe>`;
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
