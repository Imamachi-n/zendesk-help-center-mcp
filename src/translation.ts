import { diffArrays } from 'diff';
import type { Block } from './diff.js';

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

export function translationWarnings(pairs: Pair[]): string[] {
  const count = (problem: Pair['problem']) => pairs.filter((p) => p.problem === problem).length;
  const warnings: string[] = [];
  if (count('missing')) {
    warnings.push(`原文にあって翻訳にない段落が ${count('missing')} か所ある`);
  }
  if (count('extra')) warnings.push(`翻訳にだけある段落が ${count('extra')} か所ある`);
  if (count('untranslated')) {
    warnings.push(`原文のまま訳されていない所が ${count('untranslated')} か所ある`);
  }
  const linksOf = (side: 'source' | 'translation') =>
    pairs.flatMap((p) => p[side]?.links ?? []).filter((link) => !link.startsWith('#'));
  const only = (side: 'source' | 'translation', other: 'source' | 'translation') => {
    const known = new Set(linksOf(other).map(neutral));
    return [...new Set(linksOf(side))].filter((link) => !known.has(neutral(link)));
  };
  const lost = only('source', 'translation');
  if (lost.length) warnings.push(`原文にあるリンクが翻訳にない: ${lost.join(', ')}`);
  const invented = only('translation', 'source');
  if (invented.length) warnings.push(`原文にないリンクが翻訳にある: ${invented.join(', ')}`);
  return warnings;
}
