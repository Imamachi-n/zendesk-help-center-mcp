import { diffArrays } from 'diff';
import type { Block, Warning } from './diff.js';

/** A paragraph and its translation. One side is missing where the two articles do not line up. */
export interface Pair {
  source?: Block;
  translation?: Block;
  problem?: 'missing' | 'extra' | 'untranslated';
}

const isHeading = (b: Block) => b.kind === 'title' || /^h\d$/.test(b.kind);
const shape = (b: Block) => `${b.kind}${b.kind === 'li' ? b.depth : ''}`;
const squash = (text: string) => text.replace(/\s+/g, ' ').trim();

const JAPANESE = /[\u3041-\u3096\u30a1-\u30fa\u4e00-\u9fff]/;
const LONG_ENOUGH_TO_TRANSLATE = 25;

/** Identical text is fine for names and values such as "OAuth", but not for a sentence. */
function isUntranslated(source: Block, translation: Block): boolean {
  const text = squash(source.text);
  if (!text || source.kind === 'code' || text !== squash(translation.text)) return false;
  const isUrl = /^https?:\/\/\S+$/.test(text);
  return !isUrl && (JAPANESE.test(text) || text.length >= LONG_ENOUGH_TO_TRANSLATE);
}

/** Text cannot be compared across languages, so blocks are matched by their kind and order. */
function pairByShape(source: Block[], translation: Block[]): Pair[] {
  const pairs: Pair[] = [];
  let i = 0;
  let j = 0;
  for (const part of diffArrays(source.map(shape), translation.map(shape))) {
    for (let n = 0; n < part.value.length; n++) {
      if (part.removed) pairs.push({ source: source[i++]!, problem: 'missing' });
      else if (part.added) pairs.push({ translation: translation[j++]!, problem: 'extra' });
      else {
        const [a, b] = [source[i++]!, translation[j++]!];
        pairs.push({
          source: a,
          translation: b,
          ...(isUntranslated(a, b) ? { problem: 'untranslated' as const } : {}),
        });
      }
    }
  }
  return pairs;
}

function splitAtHeadings(blocks: Block[]): Block[][] {
  const parts: Block[][] = [];
  for (const block of blocks) {
    if (isHeading(block) || !parts.length) parts.push([block]);
    else parts.at(-1)!.push(block);
  }
  return parts;
}

export function pairTranslation(source: Block[], translation: Block[]): Pair[] {
  const [a, b] = [splitAtHeadings(source), splitAtHeadings(translation)];
  const outline = (parts: Block[][]) => parts.map((part) => part[0]!.kind).join();
  // With the same headings, a stray paragraph can only shift its own section, not the rest of the article.
  return outline(a) === outline(b)
    ? a.flatMap((part, i) => pairByShape(part, b[i]!))
    : pairByShape(source, translation);
}

/** Links that mean the same page in every language compare as equal. */
const neutral = (link: string) =>
  link
    .replace(/^(.*\/hc)\/[a-z]{2,3}(?:-[a-z0-9]{2,8})*(?=\/|$)/i, '$1')
    .replace(/(\/articles\/\d+)[^#?]*/, '$1');

const isElsewhere = (link: string) => !link.startsWith('#');

/** Where the links of one side lead, if none of the other side leads there. The text of a link does not tell. */
export function linksApart(pair: Pair, side: 'source' | 'translation'): string[] {
  const other = pair[side === 'source' ? 'translation' : 'source'];
  const known = new Set(other?.links.map(neutral));
  return [...new Set(pair[side]?.links)].filter(
    (link) => isElsewhere(link) && !known.has(neutral(link)),
  );
}

export function translationWarnings(pairs: Pair[]): Warning[] {
  const warnings: Warning[] = [];
  const warn = (text: string, blocks: Block[]) =>
    warnings.push({ text, compare: 'translation', blocks });
  const count = (problem: Pair['problem'], text: (count: number) => string) => {
    const blocks = pairs.flatMap((p) =>
      p.problem === problem ? [(p.translation ?? p.source)!] : [],
    );
    if (blocks.length) warn(text(blocks.length), blocks);
  };
  count('missing', (n) => `原文にあって翻訳にない段落が ${n} か所ある`);
  count('extra', (n) => `翻訳にだけある段落が ${n} か所ある`);
  count('untranslated', (n) => `原文のまま訳されていない所が ${n} か所ある`);
  const linksOf = (side: 'source' | 'translation') =>
    pairs.flatMap((p) => p[side]?.links ?? []).filter(isElsewhere);
  const only = (side: 'source' | 'translation', other: 'source' | 'translation') => {
    const known = new Set(linksOf(other).map(neutral));
    return [...new Set(linksOf(side))].filter((link) => !known.has(neutral(link)));
  };
  const having = (side: 'source' | 'translation', links: string[]) =>
    pairs.flatMap((p) => p[side] ?? []).filter((b) => b.links.some((l) => links.includes(l)));
  const lost = only('source', 'translation');
  if (lost.length) {
    warn(`原文にあるリンクが翻訳にない: ${lost.join(', ')}`, having('source', lost));
  }
  const invented = only('translation', 'source');
  if (invented.length) {
    warn(`原文にないリンクが翻訳にある: ${invented.join(', ')}`, having('translation', invented));
  }
  return warnings;
}
