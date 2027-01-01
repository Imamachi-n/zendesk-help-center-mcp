import path from 'node:path';
import type { Config } from './config.js';
import { alignBlocks, diffLines, toBlocks } from './diff.js';
import { findWarnings, headings, images, links, removedFrom } from './html.js';
import { renderPreviewPage } from './preview-page.js';
import { sha256, Workspace } from './workspace.js';
import { ZendeskClient, type Translation } from './zendesk.js';

const MAX_DIFF_LINES = 200;
const MAX_SECTION_DEPTH = 10;

interface Container {
  name: string;
  locales: string[];
}

const missingIn = (containers: Container[], locale: string) =>
  containers.filter((c) => !c.locales.includes(locale)).map((c) => c.name);

export class Articles {
  readonly #config: Config;
  readonly #zendesk: ZendeskClient;
  readonly #workspace: Workspace;

  constructor(config: Config, zendesk = new ZendeskClient(config.subdomain)) {
    this.#config = config;
    this.#zendesk = zendesk;
    this.#workspace = new Workspace(config.workspace);
  }

  async search(query: string, locale: string | undefined, limit: number) {
    const { count, results } = await this.#zendesk.search(query, locale, limit);
    return {
      count,
      results: results.map((result) => ({
        ...result,
        snippet: result.snippet?.replace(/<[^>]+>/g, '') ?? '',
      })),
    };
  }

  async fetch(articleId: number, locales: string[] | undefined) {
    const { article, translations } = await this.#load(articleId);
    const wanted = translations.filter((t) => !locales || locales.includes(t.locale));
    const saved = await Promise.all(
      wanted.map(async (t) => {
        const body = t.body ?? '';
        const dir = await this.#workspace.saveSnapshot(articleId, t.locale, {
          title: t.title,
          body,
          updatedAt: t.updated_at,
        });
        return {
          locale: t.locale,
          title: t.title,
          updatedAt: t.updated_at,
          outdated: t.outdated,
          file: path.join(dir, 'current.html'),
          characters: body.length,
          images: images(body).length,
          headings: headings(body),
        };
      }),
    );
    return {
      id: article.id,
      url: article.html_url,
      sectionId: article.section_id,
      sourceLocale: article.source_locale,
      visibleToEveryone: article.user_segment_id === null,
      labels: article.label_names,
      translations: saved,
      notPublic: locales?.filter((l) => !translations.some((t) => t.locale === l)) ?? [],
    };
  }

  async checkLocales(articleId: number) {
    const [{ article, translations }, enabled] = await Promise.all([
      this.#load(articleId),
      this.#zendesk.locales(),
    ]);
    const containers = await this.#containers(article.section_id);
    return {
      defaultLocale: enabled.default_locale,
      locales: enabled.locales.map((locale) => {
        const translation = translations.find((t) => t.locale === locale);
        const missingContainers = missingIn(containers, locale);
        return {
          locale,
          translated: translation !== undefined,
          outdated: translation?.outdated ?? false,
          updatedAt: translation?.updated_at ?? null,
          missingContainers,
          reachable: translation !== undefined && missingContainers.length === 0,
        };
      }),
    };
  }

  async preview(input: {
    articleId: number;
    locale: string;
    bodyPath: string;
    title?: string | undefined;
  }) {
    const { articleId, locale } = input;
    const newBody = await this.#workspace.readInside(input.bodyPath);
    if (!newBody.trim()) throw new Error(`${input.bodyPath} is empty`);

    const [{ article, translations }, enabled] = await Promise.all([
      this.#load(articleId),
      this.#zendesk.locales(),
    ]);
    if (!enabled.locales.includes(locale)) {
      throw new Error(`${locale} is not enabled. Enabled locales: ${enabled.locales.join(', ')}`);
    }
    const current = translations.find((t) => t.locale === locale);
    if (current) await this.#assertFresh(articleId, current);

    const title = input.title?.trim() || current?.title;
    if (!title) {
      throw new Error(`title is required because ${locale} has no public translation yet`);
    }
    const oldBody = current?.body ?? '';
    if (current && oldBody === newBody && current.title === title) {
      throw new Error('Nothing changed: the title and body match the published article');
    }

    const rows = alignBlocks(
      current ? toBlocks(current.title, oldBody) : [],
      toBlocks(title, newBody),
    );
    const diff = diffLines(rows);
    const warnings = findWarnings(oldBody, newBody);
    if (current && !diff.length && oldBody !== newBody) {
      warnings.push(
        '差分に出ない HTML（囲みのタグや空白）だけが変わっている。before.html と after.html を見比べる',
      );
    }
    if (!current) {
      const missing = missingIn(await this.#containers(article.section_id), locale);
      if (missing.length) {
        warnings.push(
          `次の翻訳がないので、公開しても読者は ${locale} の記事にたどり着けない: ${missing.join(', ')}`,
        );
      }
    }

    const change = {
      version: 1,
      subdomain: this.#config.subdomain,
      kind: current ? ('update_translation' as const) : ('add_translation' as const),
      articleId,
      locale,
      baseTitle: current?.title ?? null,
      baseBodySha256: current ? sha256(oldBody) : null,
      title,
      bodySha256: sha256(newBody),
    };
    // Derived from the content, so an approval cannot carry over to text edited after the preview.
    const changeId = `chg_${sha256(JSON.stringify(change)).slice(0, 24)}`;
    const dir = this.#workspace.changeDir(changeId);
    await this.#workspace.write(dir, {
      'change.json': `${JSON.stringify(change, null, 2)}\n`,
      'before.html': oldBody,
      'after.html': newBody,
      'diff.txt': `${diff.join('\n')}\n`,
      'preview.html': renderPreviewPage({
        changeId,
        kind: change.kind,
        articleId,
        locale,
        title,
        baseUrl: `https://${this.#config.subdomain}.zendesk.com/`,
        rows,
        warnings,
      }),
    });
    return {
      changeId,
      kind: change.kind,
      title: { before: change.baseTitle, after: title },
      warnings,
      linksAdded: removedFrom(links(newBody), links(oldBody)),
      linksRemoved: removedFrom(links(oldBody), links(newBody)),
      imagesAdded: removedFrom(images(newBody), images(oldBody)),
      diff: diff.slice(0, MAX_DIFF_LINES),
      diffTruncated: diff.length > MAX_DIFF_LINES,
      diffFile: path.join(dir, 'diff.txt'),
      previewFile: path.join(dir, 'preview.html'),
    };
  }

  async #load(articleId: number) {
    const translations = await this.#zendesk.translations('articles', articleId);
    const [first] = translations;
    if (!first) throw new Error(`Article ${articleId} has no public translation`);
    return { article: await this.#zendesk.article(articleId, first.locale), translations };
  }

  async #assertFresh(articleId: number, current: Translation) {
    const meta = await this.#workspace.snapshotMeta(articleId, current.locale);
    const redo = `Run get_article for ${articleId} (${current.locale}) and redo the edit on the new current.html.`;
    if (!meta) throw new Error(`No local copy of the published article to compare with. ${redo}`);
    if (meta.bodySha256 !== sha256(current.body ?? '') || meta.title !== current.title) {
      throw new Error(`The published article changed after it was fetched. ${redo}`);
    }
  }

  /** The sections and category above an article, each with the locales it is translated into. */
  async #containers(sectionId: number | null): Promise<Container[]> {
    const publicLocales = async (owner: 'sections' | 'categories', id: number) =>
      (await this.#zendesk.translations(owner, id)).filter((t) => !t.draft).map((t) => t.locale);

    const found: Container[] = [];
    let next = sectionId;
    for (let depth = 0; next !== null && depth < MAX_SECTION_DEPTH; depth++) {
      const locales = await publicLocales('sections', next);
      found.push({ name: `section ${next}`, locales });
      const [first] = locales;
      if (!first) break;
      const section = await this.#zendesk.section(next, first);
      next = section.parent_section_id ?? null;
      if (next === null) {
        const id = section.category_id;
        found.push({ name: `category ${id}`, locales: await publicLocales('categories', id) });
      }
    }
    return found;
  }
}
