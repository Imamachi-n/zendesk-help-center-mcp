import { parse, type HTMLElement } from 'node-html-parser';
import type { Block, Warning } from './diff.js';

const EMBEDS = 'iframe, video, [data-oembed-url]';

const load = (html: string) => parse(html, { comment: false });

export function headings(html: string): string[] {
  return load(html)
    .querySelectorAll('h1, h2, h3, h4, h5, h6')
    .map((el) => {
      const text = el.text.replace(/[\s\u00a0]+/g, ' ').trim();
      return `${'#'.repeat(Number(el.tagName.slice(1)))} ${text}`;
    });
}

const attributes = (html: string, selector: string, name: string) =>
  load(html)
    .querySelectorAll(selector)
    .map((el) => el.getAttribute(name))
    .filter((value): value is string => Boolean(value));

export const images = (html: string) => attributes(html, 'img', 'src');
export const links = (html: string) => attributes(html, 'a', 'href');

// Browsers end some malformed comments earlier than the parser does, and then show the rest.
const comments = (html: string) => html.match(/<!--[^]*?(?:-->|$)/g) ?? [];

// Browsers ignore control characters and spaces in front of and inside the scheme.
const runsScript = (url: string) =>
  [...url]
    .filter((c) => c > ' ')
    .join('')
    .toLowerCase()
    .startsWith('javascript:');

/** False for local files that still have to be uploaded: readers could not load them. */
export const isPublicImage = (src: string) => /^(https?:)?\/\/|^\//i.test(src);

/** Pictures that are files next to the article. A URL such as data: or file: is not one of them. */
export const localImages = (html: string) =>
  load(html)
    .querySelectorAll('img')
    .map((el) => ({ src: el.getAttribute('src') ?? '', alt: el.getAttribute('alt')?.trim() ?? '' }))
    .filter(({ src }) => src && !isPublicImage(src) && !/^[a-z][a-z\d+.-]*:/i.test(src));

/** Changes only the tags of these pictures, because serializing the whole article would reformat it. */
export function replaceImages(
  html: string,
  uploads: Map<string, { url: string; width: number; height: number }>,
): string {
  let result = html;
  for (const el of load(html).querySelectorAll('img').reverse()) {
    const upload = uploads.get(el.getAttribute('src') ?? '');
    if (!upload) continue;
    el.setAttribute('src', upload.url);
    if (!el.hasAttribute('width') && !el.hasAttribute('height')) {
      el.setAttribute('width', String(upload.width));
      el.setAttribute('height', String(upload.height));
    }
    const [start, end] = el.range;
    result = result.slice(0, start) + el.toString() + result.slice(end);
  }
  return result;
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

const isUnsafe = (doc: HTMLElement) =>
  doc
    .querySelectorAll('*')
    .some(
      (el) =>
        ['SCRIPT', 'OBJECT', 'EMBED', 'BASE', 'META'].includes(el.tagName) ||
        Object.entries(el.attributes).some(
          ([name, value]) => /^(on|srcdoc$)/i.test(name) || runsScript(value),
        ),
    );

interface Version {
  html: string;
  blocks: Block[];
}

/** In Japanese, because the preview page shows them to the person who approves the change. */
export function findWarnings(old: Version, now: Version): Warning[] {
  const [before, after] = [old.html, now.html];
  const warnings: Warning[] = [];
  const warn = (text: string, blocks: Block[] = []) =>
    warnings.push({ text, compare: 'changes', blocks });
  const doc = load(after);

  const lostAnchors = removedFrom(
    attributes(before, '[id]', 'id'),
    attributes(after, '[id]', 'id'),
  );
  if (lostAnchors.length) {
    warn(
      `見出しなどの ID がなくなり、そこへの直接リンクが切れる: ${lostAnchors.join(', ')}`,
      old.blocks.filter((b) =>
        attributes(b.tag + b.html, '[id]', 'id').some((id) => lostAnchors.includes(id)),
      ),
    );
  }
  const lostImages = removedFrom(images(before), images(after));
  const showing = (blocks: Block[], pictures: string[]) =>
    blocks.filter((b) => b.kind === 'img' && pictures.includes(b.src));
  if (lostImages.length) {
    warn(`なくなる画像がある: ${lostImages.join(', ')}`, showing(old.blocks, lostImages));
  }

  const lostEmbeds =
    load(before).querySelectorAll(EMBEDS).length - doc.querySelectorAll(EMBEDS).length;
  if (lostEmbeds > 0) {
    warn(
      `動画などの埋め込みが ${lostEmbeds} 件なくなる`,
      old.blocks.filter((b) => b.kind === 'embed'),
    );
  }

  const localImages = images(after).filter((src) => !isPublicImage(src));
  if (localImages.length) {
    warn(
      `読者に表示されない画像がある（アップロードしていない可能性）: ${localImages.join(', ')}`,
      showing(now.blocks, localImages),
    );
  }
  if (isUnsafe(doc)) {
    warn(
      'スクリプトなど、プレビューで確かめられないもの（script・object・embed・base・meta タグ、on・srcdoc 属性、javascript: のリンク）が入っている',
      now.blocks.filter((b) => isUnsafe(load(b.kind === 'code' ? b.text : b.tag + b.html))),
    );
  }
  const hidden = removedFrom(comments(after), comments(before));
  if (hidden.length) {
    warn(
      `プレビューに出ない HTML コメントが増えている: ${hidden.map((c) => c.slice(0, 80)).join(', ')}`,
    );
  }
  return warnings;
}
