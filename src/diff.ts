import { diffArrays } from 'diff';
import { HTMLElement, NodeType, parse, type Node } from 'node-html-parser';
import { removedFrom } from './html.js';

/** A unit a reader perceives as one thing: a heading, paragraph, list item, table row, image or embed. */
export interface Block {
  kind: string;
  /** Position in the article, shown as the line number. */
  line: number;
  /** Heading the block sits under. */
  section: string;
  text: string;
  /** Inner HTML, without images and embeds (they are blocks of their own). */
  html: string;
  /** Opening tag, so that changes to ids and styles are not lost. */
  tag: string;
  links: string[];
  src: string;
  depth: number;
  marker: string;
  /** Where a table begins and ends, so that its rows can be drawn as one. */
  firstRow: boolean;
  lastRow: boolean;
}

/** Either unchanged text, or text replaced at that position. */
export type WordOp = { same: string } | { del: string; ins: string };

export type Row =
  | { type: 'same'; before: Block; after: Block }
  | { type: 'del'; before: Block }
  | { type: 'add'; after: Block }
  | {
      type: 'mod';
      before: Block;
      after: Block;
      words: WordOp[];
    };

const LEAVES = new Set(['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'pre', 'blockquote', 'dt', 'dd']);
const WRAPPERS = new Set(
  'article aside details div dl figcaption figure ol section summary table tbody tfoot thead ul'.split(
    ' ',
  ),
);
const EMBED = 'iframe, video, [data-oembed-url]';
const PAIRING_WINDOW = 20;
const MIN_SIMILARITY = 0.4;

export const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const squash = (text: string) => text.replace(/[\s\u00a0]+/g, ' ').trim();
const isText = (node: Node) => node.nodeType === NodeType.TEXT_NODE;
const nameOf = (node: Node) =>
  node instanceof HTMLElement ? (node.tagName ?? '').toLowerCase() : '';
const openingTag = (el: HTMLElement) =>
  `<${nameOf(el)}${el.rawAttrs ? ` ${el.rawAttrs.trim()}` : ''}>`;
const isEmbed = (el: HTMLElement) =>
  ['iframe', 'video'].includes(nameOf(el)) || el.hasAttribute('data-oembed-url');
const fragment = (html: string) => parse(`<div>${html}</div>`).firstChild as HTMLElement;

export function toBlocks(title: string, html: string): Block[] {
  const blocks: Block[] = [];
  let section = '冒頭';
  const add = (block: Partial<Block> & { kind: string; text: string }) => {
    if (/^h[1-6]$/.test(block.kind)) section = squash(block.text);
    blocks.push({
      html: '',
      tag: '',
      links: [],
      src: '',
      depth: 0,
      marker: '',
      firstRow: false,
      lastRow: false,
      ...block,
      section,
      line: blocks.length + 1,
    });
  };
  const addMedia = (el: HTMLElement, link = el.closest('a')?.getAttribute('href')) => {
    const links = link ? [link] : [];
    const src = el.getAttribute('src');
    if (nameOf(el) === 'img') {
      const text = el.getAttribute('alt') ?? '';
      add({ kind: 'img', text, src: src ?? '', tag: openingTag(el), links });
      return;
    }
    const inside = el
      .querySelectorAll('iframe, video, source')
      .map((child) => child.getAttribute('src'));
    const sources = [el.getAttribute('data-oembed-url'), src, ...inside].filter((s) => !!s);
    const [shown = '', ...others] = new Set(sources as string[]);
    add({ kind: 'embed', text: '', src: shown, tag: String(el), links: [...links, ...others] });
    // Readers see whatever else the wrapper of an embed contains, so the reviewer has to as well.
    if (!['iframe', 'video'].includes(nameOf(el))) {
      const rest = fragment(el.innerHTML);
      for (const player of rest.querySelectorAll('iframe, video')) player.remove();
      visit(rest, 0);
    }
  };
  const addContent = (kind: string, tag: string, inner: string, extra: Partial<Block> = {}) => {
    const el = fragment(inner);
    const media = el
      .querySelectorAll(`img, ${EMBED}`)
      .filter((m) => !(m.parentNode as HTMLElement | null)?.closest?.('[data-oembed-url]'))
      .map((m) => ({ m, link: m.closest('a')?.getAttribute('href') }));
    for (const { m } of media) m.remove();
    const text = el.text.trim();
    if (text) {
      const links = el.querySelectorAll('a').map((a) => a.getAttribute('href') ?? '');
      add({ kind, tag, text, html: el.innerHTML.trim(), links, ...extra });
    }
    for (const { m, link } of media) addMedia(m, link);
  };

  const visit = (parent: HTMLElement, depth: number) => {
    let inline = '';
    let index = 0;
    const flush = () => {
      if (inline.trim()) addContent('p', '', inline);
      inline = '';
    };
    for (const node of parent.childNodes) {
      const name = nameOf(node);
      if (!(node instanceof HTMLElement) || !name) {
        inline += String(node);
        continue;
      }
      if (name === 'script' || name === 'style') {
        flush();
        add({ kind: 'code', text: String(node), html: escapeHtml(String(node)) });
      } else if (name === 'img' || isEmbed(node)) {
        flush();
        addMedia(node);
      } else if (name === 'hr') {
        flush();
        add({ kind: 'hr', text: '———', html: '———', tag: openingTag(node) });
      } else if (name === 'li') {
        flush();
        const nested = node.childNodes.filter((c) => ['ul', 'ol'].includes(nameOf(c)));
        const own = node.childNodes.filter((c) => !nested.includes(c));
        index++;
        addContent('li', openingTag(node), own.map(String).join(''), {
          depth,
          marker: nameOf(parent) === 'ol' ? `${index}.` : '•',
        });
        for (const list of nested) visit(list as HTMLElement, depth + 1);
      } else if (name === 'tr') {
        flush();
        // Browsers also show what is in a row but not in a cell.
        const html = node.childNodes
          .filter((c) => !isText(c) || c.text.trim())
          .map((c) =>
            ['td', 'th'].includes(nameOf(c))
              ? `<span data-cell="${nameOf(c)}">${(c as HTMLElement).innerHTML}</span>`
              : String(c),
          )
          .join('\u2002');
        addContent('tr', openingTag(node), html);
      } else if (LEAVES.has(name)) {
        flush();
        addContent(name, openingTag(node), node.innerHTML);
      } else if (WRAPPERS.has(name)) {
        flush();
        const start = blocks.length;
        visit(node, 0);
        if (name === 'table') {
          const rows = blocks.slice(start).filter((b) => b.kind === 'tr');
          if (rows.length) rows[0]!.firstRow = rows.at(-1)!.lastRow = true;
        }
      } else {
        inline += String(node);
      }
    }
    flush();
  };

  add({ kind: 'title', text: title, html: escapeHtml(title) });
  visit(parse(html, { comment: false }), 0);
  return blocks;
}

const segmenter = new Intl.Segmenter('ja', { granularity: 'word' });
const words = (text: string) => [...segmenter.segment(text)].map((s) => s.segment);

/** Japanese has no spaces to split on, so words come from the segmenter. */
export function diffWords(before: string, after: string): WordOp[] {
  const parts = diffArrays(words(before), words(after));
  const ops: WordOp[] = [];
  const change = (del: string, ins: string) => {
    const last = ops.at(-1);
    if (last && 'del' in last) {
      last.del += del;
      last.ins += ins;
    } else ops.push({ del, ins });
  };
  parts.forEach((part, i) => {
    const text = part.value.join('');
    // A lone character between two edits would only break one highlight into confetti.
    const island = text.trim().length <= 1 && i > 0 && i < parts.length - 1;
    if (part.removed) change(text, '');
    else if (part.added) change('', text);
    else if (island) change(text, text);
    else ops.push({ same: text });
  });
  return ops;
}

/** Share of the text that is common to both, from 0 to 1. */
function similarity(a: string, b: string): number {
  const common = diffArrays(words(a), words(b)).filter((part) => !part.added && !part.removed);
  const length = common.reduce((n, part) => n + part.value.join('').length, 0);
  return (2 * length) / (a.length + b.length || 1);
}

const identity = (b: Block) =>
  JSON.stringify([
    b.kind,
    b.tag,
    squash(b.html),
    b.text && squash(b.text),
    b.src,
    b.links,
    b.marker && 'li',
  ]);

/** Opening tags, without the parts that are reported separately or that the editor regenerates. */
const tags = (b: Block) =>
  (`${b.tag}${b.html}`.match(/<[a-z][^>]*>/gi) ?? []).map((tag) =>
    tag.replace(/\s(?:href|src|alt|data-list-item-id)="[^"]*"/g, ''),
  );

/** Aligns two versions, pairing an edited block with its predecessor rather than showing delete + add. */
export function alignBlocks(before: Block[], after: Block[]): Row[] {
  const rows: Row[] = [];
  let removed: Block[] = [];
  let added: Block[] = [];
  const flush = () => {
    let next = 0;
    for (const old of removed) {
      const whole = ['img', 'embed', 'title'].includes(old.kind);
      const at = added.findIndex(
        (candidate, k) =>
          k >= next &&
          k < next + PAIRING_WINDOW &&
          candidate.kind === old.kind &&
          (whole || similarity(old.text, candidate.text) > MIN_SIMILARITY),
      );
      if (at === -1) {
        rows.push({ type: 'del', before: old });
        continue;
      }
      while (next < at) rows.push({ type: 'add', after: added[next++]! });
      const current = added[next++]!;
      rows.push({
        type: 'mod',
        before: old,
        after: current,
        words: diffWords(old.text, current.text),
      });
    }
    while (next < added.length) rows.push({ type: 'add', after: added[next++]! });
    removed = [];
    added = [];
  };

  let i = 0;
  let j = 0;
  for (const part of diffArrays(before.map(identity), after.map(identity))) {
    for (let n = 0; n < part.value.length; n++) {
      if (part.removed) removed.push(before[i++]!);
      else if (part.added) added.push(after[j++]!);
      else {
        flush();
        rows.push({ type: 'same', before: before[i++]!, after: after[j++]! });
      }
    }
  }
  flush();
  return rows;
}

/** What a block changed besides its text: link targets, and tags or attributes. */
export function hiddenChanges(row: Row, side: 'before' | 'after') {
  // The text of a new link says nothing about where it leads.
  if (row.type === 'add') return { links: row.after.links, tags: [] };
  if (row.type !== 'mod') return { links: [], tags: [] };
  const [own, other] = side === 'before' ? [row.before, row.after] : [row.after, row.before];
  return {
    links: removedFrom(own.links, other.links),
    tags: removedFrom(tags(own), tags(other)),
  };
}

/** The change as "- old" / "+ new" lines, for reading without the preview page. */
export function diffLines(rows: Row[]): string[] {
  const describe = (b: Block) => {
    if (b.kind === 'title') return `title: ${b.text}`;
    if (b.kind === 'img') return `[image: ${b.src}${b.text ? ` "${b.text}"` : ''}]`;
    if (b.kind === 'embed') return `[embed: ${b.src}]`;
    const level = /^h([1-6])$/.exec(b.kind)?.[1];
    return squash(`${level ? `${'#'.repeat(Number(level))} ` : ''}${b.text}`);
  };
  return rows.flatMap((row) => {
    if (row.type === 'same') return [];
    if (row.type === 'del') return [`- ${describe(row.before)}`];
    const line = (b: Block, side: 'before' | 'after') => {
      const hidden = hiddenChanges(row, side);
      const notes = [
        ...hidden.links.map((link) => ` [link: ${link}]`),
        ...hidden.tags.map((tag) => ` [html: ${tag}]`),
      ];
      // On one line, so that a line break in an address cannot pass for another change.
      return squash(describe(b) + notes.join(''));
    };
    const added = `+ ${line(row.after, 'after')}`;
    return row.type === 'add' ? [added] : [`- ${line(row.before, 'before')}`, added];
  });
}

/** One side's HTML with the edited words wrapped in <del> or <ins>, keeping the tags around them. */
export function markHtml(block: Block, ops: WordOp[], tag: 'del' | 'ins'): string {
  const edits: { from: number; to: number }[] = [];
  let length = 0;
  for (const op of ops) {
    const text = 'same' in op ? op.same : op[tag];
    if (!('same' in op) && text) edits.push({ from: length, to: length + text.length });
    length += text.length;
  }
  const root = fragment(block.html);
  let offset = 0;
  const visit = (node: Node) => {
    // The parser counts <br> as a newline in an element's text.
    if (nameOf(node) === 'br') offset += 1;
    if (!isText(node)) return node.childNodes.forEach(visit);
    const text = node.text;
    let html = '';
    let done = 0;
    for (const edit of edits) {
      const from = Math.max(edit.from - offset, 0);
      const to = Math.min(edit.to - offset, text.length);
      if (to <= from) continue;
      html += `${escapeHtml(text.slice(done, from))}<${tag}>${escapeHtml(text.slice(from, to))}</${tag}>`;
      done = to;
    }
    node.rawText = html + escapeHtml(text.slice(done));
    offset += text.length;
  };
  visit(root);
  return root.innerHTML;
}

/** Splits rows into visible runs and long unchanged runs that can be folded away. */
export function foldUnchanged(rows: Row[], context = 1): { folded: boolean; rows: Row[] }[] {
  const groups: { folded: boolean; rows: Row[] }[] = [];
  rows.forEach((row, i) => {
    const nearby = rows.slice(Math.max(0, i - context), i + context + 1);
    const folded = nearby.every((r) => r.type === 'same');
    const last = groups.at(-1);
    if (last?.folded === folded) last.rows.push(row);
    else groups.push({ folded, rows: [row] });
  });
  return groups.map((g) => ({ ...g, folded: g.folded && g.rows.length >= 3 }));
}
