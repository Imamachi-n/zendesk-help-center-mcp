import { parse } from 'node-html-parser';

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

/** False for local files that still have to be uploaded: readers could not load them. */
export const isPublicImage = (src: string) => /^(https?:)?\/\/|^\//i.test(src);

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

/** In Japanese, because the preview page shows them to the person who approves the change. */
export function findWarnings(before: string, after: string): string[] {
  const warnings: string[] = [];
  const doc = load(after);

  const lostAnchors = removedFrom(
    attributes(before, '[id]', 'id'),
    attributes(after, '[id]', 'id'),
  );
  if (lostAnchors.length) {
    warnings.push(
      `見出しなどの ID がなくなり、そこへの直接リンクが切れる: ${lostAnchors.join(', ')}`,
    );
  }
  const lostImages = removedFrom(images(before), images(after));
  if (lostImages.length) warnings.push(`なくなる画像がある: ${lostImages.join(', ')}`);

  const lostEmbeds =
    load(before).querySelectorAll(EMBEDS).length - doc.querySelectorAll(EMBEDS).length;
  if (lostEmbeds > 0) warnings.push(`動画などの埋め込みが ${lostEmbeds} 件なくなる`);

  const localImages = images(after).filter((src) => !isPublicImage(src));
  if (localImages.length) {
    warnings.push(
      `読者に表示されない画像がある（アップロードしていない可能性）: ${localImages.join(', ')}`,
    );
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
  if (unsafe) warnings.push('スクリプト（script タグ、on 属性、javascript: のリンク）が入っている');
  return warnings;
}
