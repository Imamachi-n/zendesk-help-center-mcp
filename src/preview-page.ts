import { createHash } from 'node:crypto';
import {
  escapeHtml as esc,
  foldUnchanged,
  hiddenChanges,
  markHtml,
  mergeHtml,
  type Block,
  type Row,
  type Warning,
} from './diff.js';
import { isPublicImage } from './html.js';
import { ARTICLE_CSS, PAGE_CSS, PAGE_SCRIPT } from './preview-assets.js';
import { linksApart, type Pair } from './translation.js';

export type ChangeKind = 'create_article' | 'add_translation' | 'update_draft' | 'update_published';

/** What is done. In what state the article is now belongs to the link that opens it. */
const KIND_LABELS: Record<ChangeKind, string> = {
  create_article: '新規作成',
  add_translation: '翻訳の追加',
  update_draft: '修正',
  update_published: '修正',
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
  warnings: Warning[];
  /** What Zendesk has now: this translation, or the source of a new one. */
  original: { locale: string; draft: boolean } | undefined;
  /** The article in its source language next to this translation. */
  source:
    | {
        locale: string;
        pairs: Pair[];
        /** Whether the source is also changed in this preview. */
        edited: boolean;
        /** The paragraphs of both languages that this preview changes. */
        changed: Set<Block>;
      }
    | undefined;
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
      ? `<button class="alert" title="要確認 ${view.warnings.length} 件を見る" aria-label="要確認 ${view.warnings.length} 件を見る">${ICONS.alert}${view.warnings.length}</button>`
      : '';
    return `<div class="lang"><div class="name"><button data-view="${i}">${languageName(view.locale)}</button>${alert}</div>${renderModes(view)}</div>`;
  });
  return `<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${CSP}">
<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><title>${title} の変更</title><style>${PAGE_CSS}</style></head>
<body>
<header class="bar">${several ? `<nav class="tabs" aria-label="言語と比べる相手">${tabs.join('')}</nav>` : `<div class="about"><h1 title="${title}">${title}</h1>${facts[0] ?? ''}</div>${modesOf(page.views[0]!).length > 1 ? renderModes(page.views[0]!) : ''}`}
<div class="actions"><div class="zoom" role="group" aria-label="文字の大きさと間隔"><button class="chip" data-key="-" aria-label="小さくする">−</button><button class="chip reset" data-key="0"></button><button class="chip" data-key="+" aria-label="大きくする">+</button></div><button class="chip icon" id="show-keys" data-key="/" aria-label="ショートカットキー">${ICONS.keyboard}</button><button class="chip icon" id="theme" data-key="KeyD">${ICONS.moon}${ICONS.sun}</button>${pasteable ? `<button class="chip copy" data-key="KeyC">${ICONS.copy}<span>Zendesk 用にコピー</span></button>` : ''}<div class="talk"><button id="comment-list" data-key="KeyM" aria-label="コメント一覧" aria-expanded="false">${ICONS.comment}<em></em></button><button class="send" title="コメントを書くと送れます" aria-label="Claude に送る" disabled>${ICONS.send}<span>Claude に送る</span></button></div></div>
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

/** What a language can be compared with. A new translation has no earlier version, and the source has no source. */
const modesOf = (view: PreviewView): Mode[] => [
  ...(isNew(view) ? [] : (['changes'] as const)),
  ...(view.source ? (['translation'] as const) : []),
];

function renderModes(view: PreviewView): string {
  const modes = modesOf(view);
  if (!modes.length) return '';
  const label = (mode: Mode) =>
    mode === 'changes'
      ? `${ICONS.history}変更前と比較`
      : `${ICONS.globe}${languageName(view.source!.locale)}と比較`;
  // The key goes to the other one, so it needs two.
  const key = modes.length > 1 ? ' data-key="KeyL"' : '';
  return `<div class="modes" role="group" aria-label="比べる相手">${modes.map((mode) => `<button data-mode="${mode}"${key}>${label(mode)}</button>`).join('')}</div>`;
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
  send: icon('<path d="M21 3L3 10.5l7 3.5 3.5 7zM21 3L10 14"/>'),
  add: icon('<path d="M12 4v16M4 12h16"/>'),
  alert: icon('<path d="M12 3.5L2 20.5h20zM12 10v5M12 17.2v.6"/>'),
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
  apart: icon('<path d="M3 4.5h18v15H3zM12 4.5v15"/>'),
  over: icon('<path d="M3 4.5h18v15H3zM7 9.5h10M7 14.5h10"/>'),
  history: icon('<path d="M4 4v5h5M4.6 9A8.5 8.5 0 1 1 3.5 12M12 7.5V12l3 2"/>'),
  globe: icon(
    '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 2.6 4 5.6 4 9s-1 6.4-4 9c-3-2.6-4-5.6-4-9s1-6.4 4-9z"/>',
  ),
  keyboard: icon(
    '<rect x="2" y="5.5" width="20" height="13" rx="2"/><path d="M5.5 10h1.5M9.3 10h1.5M13.2 10h1.5M17 10h1.5M8 14.5h8"/>',
  ),
  moon: icon('<path d="M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a7 7 0 0 0 11 11z"/>', 'moon'),
  sun: icon(
    '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    'sun',
  ),
};

const KIND_ICONS: Record<ChangeKind, string> = {
  create_article: ICONS.add,
  add_translation: ICONS.globe,
  update_draft: ICONS.edit,
  update_published: ICONS.edit,
};

const COMMENTS = `<aside id="comments" aria-label="コメント一覧" hidden>
<div class="heading"><b>コメント一覧</b><button class="close" aria-label="閉じる">×</button></div>
<div class="body"><p class="empty">まだコメントはありません。記事の文を選ぶか、画像を押すと書けます。</p><ol class="sent"></ol><ol class="list"></ol><button class="chip whole">記事全体にコメントする</button></div></aside>
<template id="own"><button class="chip edit">${ICONS.edit}編集</button><button class="chip remove" aria-label="削除" title="削除">${ICONS.remove}</button></template>
<dialog id="ask" role="alertdialog" aria-labelledby="ask-title" aria-describedby="ask-note"><div class="sheet"><b id="ask-title">このコメントを削除しますか？</b><p id="ask-note">削除すると、元に戻せません。</p><div class="tools"><button class="chip cancel" autofocus>キャンセル</button><button class="chip ok">OK</button></div></div></dialog>
<div id="write" role="dialog" aria-label="コメントを書く" hidden><div class="target"></div>
<textarea rows="3" aria-label="コメント" placeholder="直してほしいことを書く（画像も貼れる）"></textarea><div class="shots"></div>
<div class="tools"><label class="chip">${ICONS.picture}画像<input type="file" accept="image/png,image/jpeg,image/gif,image/webp" multiple></label><button class="chip cancel">キャンセル</button><button class="chip main add" title="${MAC ? '⌘' : 'Ctrl + '}Enter">追加</button></div></div>
<div id="send" hidden><p role="status"></p><a class="newer" hidden>直したプレビューを開く</a></div>`;

const OPTION = MAC ? '⌥ option' : 'Alt';
/** "button" is the data-key of the button that the key presses, which shows its line when the mouse rests on it. */
const SHORTCUTS: [group: string, keys: [what: string, key: string, button: string][]][] = [
  [
    '移動',
    [
      ['次の変更・要確認へ', '↓', 'ArrowDown'],
      ['前の変更・要確認へ', '↑', 'ArrowUp'],
      ['次の言語へ', '→', 'ArrowRight'],
      ['前の言語へ', '←', 'ArrowLeft'],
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
    '記事',
    [
      ['元の記事を Zendesk で開く', 'O', 'KeyO'],
      ['Zendesk 用にコピーする', 'C', 'KeyC'],
    ],
  ],
  [
    '表示',
    [
      ['コメント一覧を開く・閉じる', 'M', 'KeyM'],
      ['すべての段落を表示・たたむ', 'A', 'KeyA'],
      ['変更前と変更後を並べる・重ねる', 'S', 'KeyS'],
      ['比べる相手を切り替える', 'L', 'KeyL'],
      ['ダークモードを切り替える', 'D', 'KeyD'],
      ['ショートカットキーの一覧', '/', '/'],
    ],
  ],
];
const KEYS = `<dialog id="keys" aria-labelledby="keys-title"><div class="sheet"><div class="heading"><b id="keys-title">ショートカットキー</b><button class="close" aria-label="閉じる">×</button></div>
<div class="groups">${SHORTCUTS.map(
  ([group, rows]) =>
    `<section><h2>${group}</h2><dl>${rows.map(([what, key, button]) => `<div data-for="${button}"><dt>${what}</dt><dd><kbd>${OPTION}</kbd><kbd>${key}</kbd></dd></div>`).join('')}</dl></section>`,
).join('\n')}</div>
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
    kind === 'add_translation'
      ? '原文の記事を開く'
      : original.draft
        ? '下書きを開く'
        : '公開中の記事を開く';
  return `<a class="original" href="${esc(url)}" target="_blank" rel="noreferrer" data-key="KeyO">${name}${ICONS.external}</a>`;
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

const renderFacts = (page: PreviewPage, view: PreviewView) =>
  `<div class="facts"><span class="tag">${KIND_ICONS[view.kind]}${KIND_LABELS[view.kind]}</span>${renderOriginal(page, view)}</div>`;

function renderPanes(page: PreviewPage, view: PreviewView): string {
  const warnings = view.warnings.map((w) => `<li>${renderWarning(view, w)}</li>`).join('');
  // Every paragraph of a new translation is new, so comparing it with nothing would only be noise.
  const panes = [
    ...(view.source && isNew(view) ? [] : [renderChanges(page, view)]),
    ...(view.source ? [renderTranslation(page, view, view.source)] : []),
  ];
  const note = warnings
    ? `<div class="warns" role="note"><b>反映する前に確認</b><ul>${warnings}</ul></div>\n`
    : '';
  return panes.map((pane) => renderPane(pane, note)).join('\n');
}

/** A button that goes to the places the warning is about, if it is about any. */
function renderWarning(view: PreviewView, { text, compare, blocks }: Warning): string {
  const modes = modesOf(view);
  const mode = modes.includes(compare) ? compare : (modes[0] ?? 'changes');
  const has = (b: Block | undefined) => b !== undefined && blocks.includes(b);
  const rows =
    mode === 'translation'
      ? (view.source?.pairs ?? []).map((p) => ({ here: has(p.source) || has(p.translation) }))
      : view.rows.map((r) => ({
          here:
            has('before' in r ? r.before : undefined) || has('after' in r ? r.after : undefined),
          same: r.type === 'same',
        }));
  const places = rows.flatMap((row, i) => (row.here ? [{ ...row, id: `row-${i}` }] : []));
  // Of two same pictures only one may be gone, and that is the one to look at.
  const changed = places.filter((place) => !('same' in place && place.same));
  const ids = (changed.length ? changed : places).map((place) => place.id);
  return ids.length
    ? `<button data-pane="${mode}" data-rows="${ids.join(' ')}"><span>${esc(text)}</span><em></em></button>`
    : esc(text);
}

/** Compared with the earlier version, or with the source language. */
type Mode = Warning['compare'];

interface Pane {
  mode: Mode;
  name: string;
  columns: { text: string; className: string }[];
  stops: Stop[];
  /** What there is to go through. Empty if the outline only has headings. */
  noun: string;
  frame: string;
  folds: boolean;
  /** Whether both versions can also be shown in one column. */
  merges: boolean;
  legend?: string;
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

function renderPane(pane: Pane, note: string): string {
  const total = pane.stops.filter((s) => s.label).length;
  const columns = pane.columns.map((c) => `<span class="${c.className}">${c.text}</span>`).join('');
  const steps = pane.noun
    ? `<span class="position">${total ? `${total} か所` : `${pane.noun}なし`}</span><button class="previous" data-key="ArrowUp" aria-label="前へ">↑</button><button class="next" data-key="ArrowDown" aria-label="次へ">↓</button>`
    : '';
  const layout = pane.merges
    ? `<div class="layout" role="group" aria-label="変更前と変更後の見せ方"><button data-layout="apart" data-key="KeyS" aria-label="左右に並べる">${ICONS.apart}</button><button data-layout="over" data-key="KeyS" aria-label="1 列に重ねる">${ICONS.over}</button></div>`
    : '';
  return `<div class="pane" data-mode="${pane.mode}"><div class="wrap"><nav class="side${pane.noun ? '' : ' plain'}" aria-label="${pane.name}">
<div class="nav"><b>${pane.name}</b>${steps}</div>
<ol>${renderOutline(pane.stops)}</ol></nav>
<main><div class="cols">${columns}<div class="buttons">${pane.legend ? `<span class="legend">${pane.legend}</span>` : ''}${layout}${pane.folds ? `<button class="chip unfold" data-key="KeyA">${ICONS.spread}${ICONS.fold}<span>すべての段落を表示</span></button>` : ''}</div></div>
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
  const ids = new Map(view.rows.map((row, i) => [row, `row-${i}`]));
  const half = (row: Row, side: 'before' | 'after') => {
    const b =
      side === 'before' ? row.type !== 'add' && row.before : row.type !== 'del' && row.after;
    if (!b) return VOID;
    const tag = side === 'before' ? 'del' : 'ins';
    const marked = row.type === 'mod' && b.html ? markHtml(b, row.words, tag) : b.html;
    const color = row.type === 'same' ? '' : side === 'before' ? 'old' : 'now';
    return renderHalf(b, color, renderBlock(b, marked, page.pictures) + notesOf(row, side));
  };
  /** Both versions as one paragraph. Pictures and the like stay two, one below the other. */
  const both = (row: Row) => {
    if (row.type !== 'mod') return '';
    const merged = mergeHtml(row.before, row.after, row.words);
    if (merged === undefined) return '';
    const note = notesOf(row, 'before', 'after');
    return renderHalf(row.after, 'both', renderBlock(row.after, merged, page.pictures) + note);
  };
  const place = placeIn(view);
  const groups = foldUnchanged(view.rows);
  const body = groups.map((group) => {
    const rows = group.rows.map(
      (row) =>
        `<div class="row ${row.type}" id="${ids.get(row)}"${row.type === 'del' ? '' : lineOf(row.after) + place(row.after)}>${alone ? '' : half(row, 'before')}${half(row, 'after')}${both(row)}</div>`,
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
    mode: 'changes',
    // All of a new article is new, so listing every paragraph would only hide the headings.
    name: alone ? '目次' : '目次と変更',
    noun: alone ? '' : '変更',
    columns: alone
      ? [{ text: '本文', className: '' }]
      : [before, { text: '変更後', className: 'to' }],
    stops: view.rows.map((row) => ({
      id: ids.get(row)!,
      section: (row.type === 'del' ? row.before : row.after).section,
      ...(row.type === 'same' || alone ? {} : { ...summarize(row), className: row.type }),
    })),
    frame: renderFrame(page, view.locale, '変更前と変更後の記事', body.join(''), alone),
    folds: groups.some((group) => group.folded),
    merges: !alone,
  };
}

/** What changed besides the text. */
function notesOf(row: Row, ...sides: ('before' | 'after')[]): string {
  const notes = sides.flatMap((side) => {
    const tag = side === 'before' ? 'del' : 'ins';
    const hidden = hiddenChanges(row, side);
    return [
      ...hidden.links.map((link) => `リンク先 <${tag}>${esc(link)}</${tag}>`),
      ...hidden.tags.map((html) => `HTML <code><${tag}>${esc(html)}</${tag}></code>`),
    ];
  });
  return renderNotes(notes);
}

const renderNotes = (notes: string[]) =>
  notes.length ? `<div class="note">${notes.join('<br>')}</div>` : '';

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

/** The same paragraph has the same line in both panes, so the page can stay there when it changes the pane. */
const lineOf = (b: Block | undefined) => (b ? ` data-line="${b.line}"` : '');

/** The same paragraph has the same place in every language: the line of it in the source language. */
function placeIn(view: PreviewView) {
  const places = new Map(
    view.source?.pairs.flatMap((p) =>
      p.source && p.translation ? [[p.translation, p.source]] : [],
    ),
  );
  return (b: Block) => {
    const original = view.source ? places.get(b) : b;
    return original ? ` data-place="${original.line}"` : '';
  };
}

function renderTranslation(
  page: PreviewPage,
  view: PreviewView,
  source: NonNullable<PreviewView['source']>,
): Pane {
  const isChanged = (b: Block | undefined) => b !== undefined && source.changed.has(b);
  const describe = ({ source: original, translation, problem }: Pair) => {
    const stop = (label: string, b: Block | undefined, className: string) =>
      b ? { label, summary: esc(contentOf(b)), className } : {};
    if (problem) {
      const className = problem === 'extra' ? 'add' : 'del';
      return stop(PROBLEM_LABELS[problem], translation ?? original, className);
    }
    const [before, after] = [isChanged(original), isChanged(translation)];
    // Often a forgotten translation, but not always: a typo is only corrected in one language.
    if (before && !after) return stop('原文だけ', original, 'del');
    if (after && !before && source.edited) return stop('翻訳だけ', translation, '');
    return after ? stop('変更', translation, '') : {};
  };
  let section = '冒頭';
  const stops: Stop[] = [];
  const rows = source.pairs.map((pair, i) => {
    const { source: original, translation, problem } = pair;
    const id = `row-${i}`;
    section = translation?.section ?? section;
    stops.push({ id, section, ...describe(pair) });
    const half = (side: 'source' | 'translation', check: boolean) => {
      const b = pair[side];
      if (!b) return VOID;
      const className = check ? 'check' : isChanged(b) ? 'edited' : '';
      // Not <del> and <ins>: neither address is the old one.
      const notes = linksApart(pair, side).map((link) => `リンク先 <b>${esc(link)}</b>`);
      return renderHalf(b, className, renderBlock(b, b.html, page.pictures) + renderNotes(notes));
    };
    const left = half('source', problem === 'missing');
    const right = half('translation', problem === 'extra' || problem === 'untranslated');
    return `<div class="row pair" id="${id}"${lineOf(translation)}${original ? ` data-place="${original.line}"` : ''}>${left}${right}</div>`;
  });
  const column = (kind: string, locale: string, edited: boolean) => ({
    text: `${kind}（${languageName(locale)}${edited ? '・変更後' : ''}）`,
    className: '',
  });
  return {
    mode: 'translation',
    name: source.changed.size ? '目次と変更' : '目次と確認',
    noun: source.changed.size ? '変更' : '要確認',
    columns: [
      column('原文', source.locale, source.edited),
      column('翻訳', view.locale, !isNew(view)),
    ],
    stops,
    frame: renderFrame(page, view.locale, '原文と翻訳', rows.join(''), false),
    folds: false,
    merges: false,
    ...(source.changed.size ? { legend: '今回変えた段落' } : {}),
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
