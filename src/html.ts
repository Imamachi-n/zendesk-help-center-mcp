import { diffArrays } from 'diff';
import { HTMLElement, NodeType, parse, type Node } from 'node-html-parser';

const BLOCKS = new Set(
  (
    'address article aside blockquote br details div dl dt dd figure figcaption h1 h2 h3 h4 h5 h6 ' +
    'hr li ol p pre section summary table tbody td th thead tr ul'
  ).split(' '),
);
const EMBEDS = 'iframe, video, [data-oembed-url]';

const load = (html: string) => parse(html, { comment: false });
const squash = (text: string) => text.replace(/[\s\u00a0]+/g, ' ').trim();

export function headings(html: string): string[] {
  return load(html)
    .querySelectorAll('h1, h2, h3, h4, h5, h6')
    .map((el) => `${'#'.repeat(Number(el.tagName.slice(1)))} ${squash(el.text)}`);
}

const attributes = (html: string, selector: string, name: string) =>
  load(html)
    .querySelectorAll(selector)
    .map((el) => el.getAttribute(name))
    .filter((value): value is string => Boolean(value));

export const images = (html: string) => attributes(html, 'img', 'src');
export const links = (html: string) => attributes(html, 'a', 'href');

/** One line per visible block, with images kept in place, so a diff reads the way the page does. */
export function textBlocks(html: string): string[] {
  const lines: string[] = [];
  let current = '';
  const flush = () => {
    const line = squash(current);
    if (line) lines.push(line);
    current = '';
  };
  const visit = (node: Node) => {
    if (node.nodeType === NodeType.TEXT_NODE) {
      current += node.text;
      return;
    }
    if (!(node instanceof HTMLElement)) return;
    const tag = node.tagName?.toLowerCase() ?? '';
    if (tag === 'script' || tag === 'style') return;
    if (tag === 'img') {
      const alt = node.getAttribute('alt');
      current += ` [image: ${node.getAttribute('src') ?? '?'}${alt ? ` "${alt}"` : ''}] `;
      return;
    }
    if (tag === 'iframe' || tag === 'video') {
      current += ` [embed: ${node.getAttribute('src') ?? '?'}] `;
    }
    const isBlock = BLOCKS.has(tag);
    if (isBlock) flush();
    if (/^h[1-6]$/.test(tag)) current += `${'#'.repeat(Number(tag[1]))} `;
    node.childNodes.forEach(visit);
    if (isBlock) flush();
  };
  load(html).childNodes.forEach(visit);
  flush();
  return lines;
}

export function diffText(before: string, after: string): string[] {
  return diffArrays(textBlocks(before), textBlocks(after)).flatMap((part) =>
    part.added || part.removed ? part.value.map((line) => `${part.added ? '+' : '-'} ${line}`) : [],
  );
}

/** Multiset difference: dropping one of two identical images still counts as a removal. */
export function removedFrom(before: string[], after: string[]): string[] {
  const left = [...after];
  return before.filter((item) => {
    const index = left.indexOf(item);
    if (index === -1) return true;
    left.splice(index, 1);
    return false;
  });
}

export function findWarnings(before: string, after: string): string[] {
  const warnings: string[] = [];
  const doc = load(after);

  const lostAnchors = removedFrom(
    attributes(before, '[id]', 'id'),
    attributes(after, '[id]', 'id'),
  );
  if (lostAnchors.length) {
    warnings.push(`Removed anchor ids (deep links to them will break): ${lostAnchors.join(', ')}`);
  }
  const lostImages = removedFrom(images(before), images(after));
  if (lostImages.length) warnings.push(`Removed images: ${lostImages.join(', ')}`);

  const lostEmbeds =
    load(before).querySelectorAll(EMBEDS).length - doc.querySelectorAll(EMBEDS).length;
  if (lostEmbeds > 0) warnings.push(`Removed ${lostEmbeds} video or other embed(s)`);

  const localImages = images(after).filter((src) => !/^(https?:)?\/\/|^\//i.test(src));
  if (localImages.length) {
    warnings.push(`Images that readers cannot load (not uploaded yet?): ${localImages.join(', ')}`);
  }
  const unsafe = doc
    .querySelectorAll('*')
    .some(
      (el) =>
        el.tagName === 'SCRIPT' ||
        Object.entries(el.attributes).some(
          ([name, value]) => /^on/i.test(name) || /^\s*javascript:/i.test(value),
        ),
    );
  if (unsafe) warnings.push('Contains a script, inline event handler, or javascript: URL');
  return warnings;
}
