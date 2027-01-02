import path from 'node:path';
import * as z from 'zod/v4';
import { CommentInbox, readComments } from './comments.js';
import type { Config } from './config.js';
import { alignBlocks, diffLines, toBlocks, type Row } from './diff.js';
import {
  findWarnings,
  headings,
  images,
  links,
  localImages,
  removedFrom,
  replaceImages,
} from './html.js';
import { readImage, type ImageFile } from './images.js';
import { renderPreviewPage, type ChangeKind, type PreviewView } from './preview-page.js';
import { PreviewServer } from './preview-server.js';
import { pairTranslation, translationWarnings } from './translation.js';
import { sha256, Workspace, type Upload } from './workspace.js';
import type { DraftContent, Section, Translation, ZendeskClient } from './zendesk.js';

const MAX_DIFF_LINES = 200;
const MAX_SECTION_DEPTH = 10;
// Claude Code gives up on a tool that says nothing for 30 minutes.
const COMMENT_TIMEOUT_MS = 25 * 60 * 1000;

interface Container {
  name: string;
  locales: string[];
}

const missingIn = (containers: Container[], locale: string) =>
  containers.filter((c) => !c.locales.includes(locale)).map((c) => c.name);

const Change = z.object({
  version: z.literal(2),
  subdomain: z.string(),
  kind: z.enum(['create_article', 'add_translation', 'update_draft', 'update_published']),
  sectionId: z.number().nullable(),
  articleId: z.number().nullable(),
  locale: z.string(),
  baseTitle: z.string().nullable(),
  baseBodySha256: z.string().nullable(),
  title: z.string(),
  bodySha256: z.string(),
  /** For a translation of an article that does not exist yet: the change that creates it. */
  translationOf: z.string().optional(),
});
type Change = z.infer<typeof Change>;

/** Several languages of one article that were previewed together. */
const LanguageSet = z.object({
  version: z.literal(2),
  subdomain: z.string(),
  kind: z.literal('languages'),
  articleId: z.number().nullable(),
  changes: z.array(z.object({ locale: z.string(), changeId: z.string() })),
});
type LanguageSet = z.infer<typeof LanguageSet>;

interface Prepared {
  change: Change;
  changeId: string;
  view: PreviewView;
  pictures: Map<string, string>;
  diff: string[];
  before: DraftContent | undefined;
  after: DraftContent;
}

export interface LanguageEdit {
  locale: string;
  bodyPath: string;
  title?: string | undefined;
}
export type NewLanguage = LanguageEdit & { title: string };

// Derived from the content, so an approval cannot carry over to text edited after the preview.
const changeIdOf = (change: Change | LanguageSet) =>
  `chg_${sha256(JSON.stringify(change)).slice(0, 24)}`;

const changedBlock = (row: Row) => (row.type === 'add' || row.type === 'mod' ? [row.after] : []);

/**
 * What a reader gets, ignoring how Zendesk reformats the HTML it stores. Pictures are compared by description
 * only, because Zendesk gives every article its own copies under new URLs.
 */
const visibleContent = (title: string, html: string, baseUrl: string) => {
  const absolute = (url: string) => (URL.canParse(url, baseUrl) ? new URL(url, baseUrl).href : url);
  return toBlocks(title, html).map((b) => {
    const source = b.src && b.kind !== 'img' ? absolute(b.src) : '';
    return [b.kind, b.text.replace(/\s+/g, ' '), ...b.links.map(absolute), source].join(' ').trim();
  });
};

export class Articles {
  readonly #config: Omit<Config, 'openPreviews'>;
  readonly #zendesk: ZendeskClient;
  readonly #workspace: Workspace;
  readonly #baseUrl: string;
  readonly #previews: PreviewServer;
  readonly #inbox = new CommentInbox();
  /** The newest preview of the same text, by what it is a preview of. */
  readonly #newest = new Map<string, string>();
  readonly #subjects = new Map<string, string>();

  constructor(config: Omit<Config, 'openPreviews'>, zendesk: ZendeskClient) {
    this.#config = config;
    this.#zendesk = zendesk;
    this.#workspace = new Workspace(config.workspace);
    this.#previews = new PreviewServer({
      read: (id) => this.#workspace.readPreview(id),
      state: (id) => {
        const newest = this.#newest.get(this.#subjects.get(id) ?? '');
        return {
          listening: this.#inbox.listening,
          unread: this.#inbox.hasUnread(id),
          newer: newest === id ? undefined : newest,
        };
      },
      comment: async (id, sent) =>
        this.#inbox.add(
          await readComments(id, sent, (bytes, extension) =>
            this.#workspace.saveCommentImage(id, bytes, extension),
          ),
        ),
    });
    this.#baseUrl = `https://${config.subdomain}.zendesk.com/`;
  }

  sentComments() {
    return this.#inbox.takeSent();
  }

  waitForComments(signal?: AbortSignal) {
    return this.#inbox.take(COMMENT_TIMEOUT_MS, signal);
  }

  /** The link of a preview. Pages of earlier versions of the same text point to it from now on. */
  #publishPreview(changeId: string, where: number | string, locales: string[]) {
    const subject = `${where} ${locales.join()}`;
    this.#subjects.set(changeId, subject);
    this.#newest.set(subject, changeId);
    return this.#previews.link(changeId);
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
          status: t.draft ? 'draft' : 'published',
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
      url: `${this.#baseUrl}hc/${article.source_locale}/articles/${article.id}`,
      sectionId: article.section_id,
      sourceLocale: article.source_locale,
      visibleToEveryone: article.user_segment_id === null,
      labels: article.label_names,
      translations: saved,
      notFound: locales?.filter((l) => !translations.some((t) => t.locale === l)) ?? [],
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
          status: translation ? (translation.draft ? 'draft' : 'published') : 'none',
          outdated: translation?.outdated ?? false,
          updatedAt: translation?.updated_at ?? null,
          missingContainers,
          reachable: translation?.draft === false && missingContainers.length === 0,
        };
      }),
    };
  }

  /** Every section with the names above it, to choose where a new article goes. */
  async listSections(locale: string | undefined) {
    const language = locale ?? (await this.#zendesk.locales()).default_locale;
    const [sections, categories] = await Promise.all([
      this.#zendesk.sections(language),
      this.#zendesk.categories(language),
    ]);
    const byId = new Map(sections.map((s) => [s.id, s]));
    const pathOf = (section: Section, depth = 0): string => {
      const parent = section.parent_section_id ? byId.get(section.parent_section_id) : undefined;
      const above =
        parent && depth < MAX_SECTION_DEPTH
          ? pathOf(parent, depth + 1)
          : (categories.find((c) => c.id === section.category_id)?.name.trim() ?? '?');
      return `${above} > ${section.name.trim()}`;
    };
    return {
      locale: language,
      sections: sections.map((s) => ({ id: s.id, path: pathOf(s) })),
    };
  }

  async previewChange(articleId: number, edits: LanguageEdit[]) {
    const { prepared, uploaded } = await this.#prepareEdits(articleId, edits);
    return this.#describe(prepared, uploaded);
  }

  async #describe(prepared: Prepared[], uploaded: string[]) {
    const [first, ...others] = prepared;
    if (!first) throw new Error('There is no language to preview');
    const preview = others.length
      ? await this.#describeLanguages(first.change, prepared)
      : await this.#describeOne(first);
    return { ...preview, uploadedImages: uploaded };
  }

  /** One page and one id for all languages, so they can be reviewed and saved together. */
  async #describeLanguages({ articleId, sectionId }: Change, prepared: Prepared[]) {
    const set: LanguageSet = {
      version: 2,
      subdomain: this.#config.subdomain,
      kind: 'languages',
      articleId,
      changes: prepared.map((p) => ({ locale: p.change.locale, changeId: p.changeId })),
    };
    const changeId = changeIdOf(set);
    const dir = this.#workspace.changeDir(changeId);
    await this.#workspace.write(dir, {
      'change.json': `${JSON.stringify(set, null, 2)}\n`,
      'preview.html': renderPreviewPage({
        articleId,
        baseUrl: this.#baseUrl,
        views: prepared.map((p) => p.view),
        pictures: new Map(prepared.flatMap((p) => [...p.pictures])),
      }),
    });
    return {
      changeId,
      previewUrl: await this.#publishPreview(
        changeId,
        articleId ?? `section ${sectionId}`,
        prepared.map((p) => p.change.locale),
      ),
      languages: prepared.map((p) => ({
        locale: p.change.locale,
        kind: p.change.kind,
        canSaveAsDraft: p.change.kind !== 'update_published',
        warnings: p.view.warnings.map((w) => w.text),
        diffFile: path.join(this.#workspace.changeDir(p.changeId), 'diff.txt'),
      })),
      previewFile: path.join(dir, 'preview.html'),
    };
  }

  async #prepareEdits(articleId: number, edits: LanguageEdit[]) {
    const { article, translations } = await this.#load(articleId);
    const contents = [];
    for (const { locale, bodyPath, title: newTitle } of edits) {
      const body = await this.#readBody(bodyPath);
      await this.#assertEnabled(locale);
      const current = translations.find((t) => t.locale === locale);
      if (current) await this.#assertFresh(articleId, current);
      const title = newTitle?.trim() || current?.title;
      if (!title) {
        throw new Error(`title is required because there is no ${locale} translation yet`);
      }
      if (current && (current.body ?? '') === body && current.title === title) {
        throw new Error(`Nothing changed in ${locale}: it matches what Zendesk has`);
      }
      contents.push({ locale, current, bodyPath, after: { title, body } });
    }
    const uploaded = await this.#uploadPictures(
      contents.map(({ current, ...content }) => ({ ...content, before: current?.body ?? '' })),
    );
    // A translation is checked against the text it will sit next to, including an edit in the same preview.
    const original = translations.find((t) => t.locale === article.source_locale);
    const contentOf = ({ title, body }: Translation) => ({ title, body: body ?? '' });
    const edited = contents.find((c) => c.locale === article.source_locale);
    const source = edited?.after ?? (original && contentOf(original));

    const prepared = [];
    for (const { locale, current, after } of contents) {
      prepared.push(
        await this.#prepare({
          kind: current ? (current.draft ? 'update_draft' : 'update_published') : 'add_translation',
          sectionId: article.section_id,
          articleId,
          locale,
          before: current && contentOf(current),
          after,
          original: current ?? original,
          source:
            source && locale !== article.source_locale
              ? {
                  ...source,
                  locale: article.source_locale,
                  before: edited?.current && contentOf(edited.current),
                }
              : undefined,
        }),
      );
    }
    return { prepared, uploaded };
  }

  /**
   * Puts the pictures next to an article into Zendesk and their URLs into the text that is previewed, never into
   * the file itself. No picture can be taken back, so none is sent before all of them are known to be usable.
   */
  async #uploadPictures(
    contents: { locale: string; bodyPath: string; before: string; after: DraftContent }[],
  ): Promise<string[]> {
    const found = new Map<DraftContent, Map<string, { image: ImageFile; file: string }>>();
    for (const { locale, bodyPath, before, after } of contents) {
      const pictures = new Map<string, { image: ImageFile; file: string }>();
      const known = new Set(images(before));
      for (const { src, alt } of localImages(after.body)) {
        // Broken before this edit too, so it is not a file that somebody forgot to add.
        if (known.has(src)) continue;
        if (!alt)
          throw new Error(`The image ${src} (${locale}) needs an alt text that describes it`);
        const file = path.join(path.dirname(bodyPath), src);
        const image = readImage(await this.#workspace.readInside(file), src);
        pictures.set(src, { image, file });
      }
      found.set(after, pictures);
    }
    const uploaded = new Set<string>();
    for (const [after, pictures] of found) {
      const uploads = new Map<string, Upload>();
      for (const [src, { image, file }] of pictures) {
        const { upload, isNew } = await this.#upload(image, file);
        uploads.set(src, upload);
        if (isNew) uploaded.add(file);
      }
      after.body = replaceImages(after.body, uploads);
    }
    return [...uploaded];
  }

  /** The first language is the one the article is written in, and the others are its translations. */
  async previewNewArticle(sectionId: number, languages: NewLanguage[]) {
    const contents = [];
    for (const { locale, title, bodyPath } of languages) {
      const body = await this.#readBody(bodyPath);
      await this.#assertEnabled(locale);
      contents.push({ locale, bodyPath, before: '', after: { title, body } });
    }
    const uploaded = await this.#uploadPictures(contents);
    const prepared: Prepared[] = [];
    for (const { locale, after } of contents) {
      const [first] = prepared;
      prepared.push(
        await this.#prepare({
          kind: first ? 'add_translation' : 'create_article',
          sectionId,
          articleId: null,
          locale,
          before: undefined,
          after,
          original: undefined,
          source: first && { ...first.after, locale: first.change.locale, before: undefined },
          translationOf: first?.changeId,
        }),
      );
    }
    return this.#describe(prepared, uploaded);
  }

  async uploadImage(imagePath: string) {
    const image = readImage(await this.#workspace.readInside(imagePath), path.basename(imagePath));
    const { upload, isNew } = await this.#upload(image, imagePath);
    const { url, width, height } = upload;
    return {
      url,
      width,
      height,
      alreadyUploaded: !isNew,
      html: `<figure class="wysiwyg-image"><img src="${url}" alt="" width="${width}" height="${height}"></figure>`,
    };
  }

  /** Uploads each picture once: there is no tool to remove one, so a retry must not leave a second copy. */
  async #upload({ bytes, extension, ...image }: ImageFile, file: string) {
    const known = await this.#workspace.findUpload(bytes);
    if (known) return { upload: known, isNew: false };
    const url = await this.#zendesk.uploadImage({
      bytes,
      contentType: image.contentType,
      filename: `${path.parse(file).name}.${extension}`,
    });
    return {
      upload: await this.#workspace.rememberUpload(bytes, { ...image, url }, extension),
      isNew: true,
    };
  }

  /** Saves exactly what was previewed under this id, and never anything a reader can see. */
  async saveDraft(changeId: string) {
    const set = await this.#loadLanguageSet(changeId);
    return set ? this.#saveLanguages(set) : this.#saveOne(changeId);
  }

  /** Stops at the first failure. Saving the same set again continues with the languages that are left. */
  async #saveLanguages(set: LanguageSet) {
    const languages: Record<string, unknown>[] = [];
    let failed = false;
    for (const { locale, changeId } of set.changes) {
      if (failed) {
        languages.push({
          locale,
          saved: false,
          reason: 'Not tried, because an earlier one failed',
        });
        continue;
      }
      const previous = await this.#workspace.readResult(changeId);
      if (previous) {
        languages.push({ locale, saved: true, alreadySaved: true, url: previous });
        continue;
      }
      try {
        languages.push({ ...(await this.#saveOne(changeId)), locale });
      } catch (error) {
        failed = true;
        const reason = error instanceof Error ? error.message : String(error);
        languages.push({ locale, saved: false, error: reason });
      }
    }
    return { allSaved: languages.every((l) => l.saved === true), languages };
  }

  async #loadLanguageSet(changeId: string): Promise<LanguageSet | undefined> {
    const files = await this.#workspace.readChange(changeId);
    const set = files && LanguageSet.safeParse(JSON.parse(files.change));
    if (!set?.success) return undefined;
    if (changeIdOf(set.data) !== changeId || set.data.subdomain !== this.#config.subdomain) {
      throw new Error(
        `The files of ${changeId} do not match what was previewed. Preview it again.`,
      );
    }
    return set.data;
  }

  async #saveOne(changeId: string) {
    const { change: previewed, body } = await this.#loadChange(changeId);
    const change = await this.#withArticle(previewed);
    const { kind, articleId, sectionId, locale, title } = change;
    const dir = this.#workspace.changeDir(changeId);

    if (kind === 'update_published') {
      await this.#currentTranslation(change);
      const previewUrl = await this.#previews.link(changeId);
      return {
        saved: false,
        reason:
          'This translation is published. The Zendesk API can only overwrite the live page or take it offline, so nothing was sent. A person can save it as a draft in the Zendesk editor, which keeps the live page unchanged.',
        previewUrl,
        pasteFile: path.join(dir, 'after.html'),
        title,
        articleUrl: `${this.#baseUrl}hc/${locale}/articles/${articleId}`,
        caution:
          '貼り付けると、変えていない画像やリンクの書き方も変わることがある。数か所の修正なら、編集画面で直接直すほうがよい',
        steps: [
          `${previewUrl ?? path.join(dir, 'preview.html')} を開き、「Zendesk 用にコピー」を押す`,
          `「編集画面を開く」を押し、言語が ${locale} になっていることを確かめる`,
          '本文をすべて選んで、ふつうに貼り付ける（「書式なしで貼り付け」は使わない）。',
          `タイトルを「${title}」にする`,
          '「保存」を押す。「公開」は押さない',
        ],
      };
    }

    const previous = await this.#workspace.readResult(changeId);
    if (previous) throw new Error(`This change was already saved: ${previous}`);

    let id: number;
    if (kind === 'create_article') {
      if (sectionId === null) throw new Error('The change has no section');
      const permissionGroupId = await this.#usualPermissionGroup(sectionId, locale);
      const article = await this.#zendesk.createDraftArticle(sectionId, locale, {
        title,
        body,
        permissionGroupId,
      });
      id = article.id;
    } else {
      if (articleId === null) throw new Error('The change has no article');
      await this.#currentTranslation(change);
      if (kind === 'add_translation') {
        await this.#zendesk.createDraftTranslation(articleId, locale, { title, body });
      } else {
        await this.#zendesk.updateDraftTranslation(articleId, locale, { title, body });
      }
      id = articleId;
    }
    const url = `${this.#baseUrl}hc/${locale}/articles/${id}`;
    await this.#workspace.write(dir, { 'result.txt': `${url}\n` });
    return {
      saved: true,
      status: 'draft',
      articleId: id,
      locale,
      url,
      ...(await this.#verify(id, change, body)),
    };
  }

  /** A translation that was previewed before its article existed belongs to the one that was created since. */
  async #withArticle(change: Change): Promise<Change> {
    if (!change.translationOf) return change;
    const url = await this.#workspace.readResult(change.translationOf);
    const id = Number(url?.match(/\/articles\/(\d+)$/)?.[1]);
    if (!id) {
      throw new Error(
        `The article of this ${change.locale} translation is not saved yet. Save the changeId of the whole preview.`,
      );
    }
    return { ...change, articleId: id };
  }

  /** Reads the draft back, because Zendesk cleans up the HTML it stores. */
  async #verify(articleId: number, change: Change, body: string) {
    const stored = (await this.#zendesk.translations('articles', articleId)).find(
      (t) => t.locale === change.locale,
    );
    if (!stored)
      return { warning: 'Saved, but the draft could not be read back. Check it in Zendesk.' };
    await this.#workspace.saveSnapshot(articleId, stored.locale, {
      title: stored.title,
      body: stored.body ?? '',
      updatedAt: stored.updated_at,
    });
    const sent = visibleContent(change.title, body, this.#baseUrl);
    const kept = visibleContent(stored.title, stored.body ?? '', this.#baseUrl);
    const lost = removedFrom(sent, kept);
    const added = removedFrom(kept, sent);
    return lost.length || added.length ? { changedByZendesk: { lost, added } } : {};
  }

  async #loadChange(changeId: string) {
    const files = await this.#workspace.readChange(changeId);
    if (files?.body === undefined)
      throw new Error(`No preview with id ${changeId}. Run a preview tool first.`);
    const change = Change.safeParse(JSON.parse(files.change));
    if (
      !change.success ||
      changeIdOf(change.data) !== changeId ||
      change.data.bodySha256 !== sha256(files.body) ||
      change.data.subdomain !== this.#config.subdomain
    ) {
      throw new Error(
        `The files of ${changeId} do not match what was previewed. Preview it again.`,
      );
    }
    return { change: change.data, body: files.body };
  }

  /** The translation a change applies to, making sure it is still in the state that was previewed. */
  async #currentTranslation(change: Change): Promise<void> {
    const { articleId, locale, kind } = change;
    if (articleId === null) return;
    const current = (await this.#zendesk.translations('articles', articleId)).find(
      (t) => t.locale === locale,
    );
    const now = current ? (current.draft ? 'update_draft' : 'update_published') : 'add_translation';
    const same =
      (current?.title ?? null) === change.baseTitle &&
      (current ? sha256(current.body ?? '') : null) === change.baseBodySha256;
    if (now !== kind || !same) {
      throw new Error(
        `The ${locale} translation of ${articleId} changed after the preview. Run get_article and preview again.`,
      );
    }
  }

  /** New articles get the editors their neighbours have. Zendesk would otherwise limit them to admins. */
  async #usualPermissionGroup(sectionId: number, locale: string): Promise<number | undefined> {
    const counts = new Map<number, number>();
    for (const { permission_group_id: id } of await this.#zendesk.articlesIn(sectionId, locale)) {
      if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    return [...counts].sort(([, a], [, b]) => b - a)[0]?.[0];
  }

  async #readBody(bodyPath: string): Promise<string> {
    const body = (await this.#workspace.readInside(bodyPath)).toString('utf8');
    if (!body.trim()) throw new Error(`${bodyPath} is empty`);
    return body;
  }

  async #assertEnabled(locale: string) {
    const { locales } = await this.#zendesk.locales();
    if (!locales.includes(locale)) {
      throw new Error(`${locale} is not enabled. Enabled locales: ${locales.join(', ')}`);
    }
  }

  /** Writes everything needed to review one language and to save exactly that later. */
  async #prepare(input: {
    kind: ChangeKind;
    sectionId: number | null;
    articleId: number | null;
    locale: string;
    before: DraftContent | undefined;
    after: DraftContent;
    /** What Zendesk has now: this translation, or the source of a new one. */
    original: { locale: string; draft: boolean } | undefined;
    source: (DraftContent & { locale: string; before: DraftContent | undefined }) | undefined;
    translationOf?: string | undefined;
  }): Promise<Prepared> {
    const { kind, articleId, locale, before, after, source } = input;
    const oldBody = before?.body ?? '';
    const blocks = toBlocks(after.title, after.body);
    const oldBlocks = before ? toBlocks(before.title, oldBody) : [];
    const rows = alignBlocks(oldBlocks, blocks);
    const diff = diffLines(rows);
    const sourceBlocks = source ? toBlocks(source.title, source.body) : [];
    const pairs = source && pairTranslation(sourceBlocks, blocks);
    const sourceRows = source?.before
      ? alignBlocks(toBlocks(source.before.title, source.before.body), sourceBlocks)
      : [];
    const warnings = [
      ...findWarnings({ html: oldBody, blocks: oldBlocks }, { html: after.body, blocks }),
      ...(pairs ? translationWarnings(pairs) : []),
    ];
    if (before && !diff.length) {
      warnings.push({
        text: '差分に出ない HTML（囲みのタグや空白）だけが変わっている。before.html と after.html を見比べる',
        compare: 'changes',
        blocks: [],
      });
    }
    if (!before) {
      const missing = missingIn(await this.#containers(input.sectionId), locale);
      if (missing.length) {
        warnings.push({
          text: `次の翻訳がないので、公開しても読者は ${locale} の記事にたどり着けない: ${missing.join(', ')}`,
          compare: 'changes',
          blocks: [],
        });
      }
    }

    const change: Change = {
      version: 2,
      subdomain: this.#config.subdomain,
      kind,
      sectionId: input.sectionId,
      articleId,
      locale,
      baseTitle: before?.title ?? null,
      baseBodySha256: before ? sha256(oldBody) : null,
      title: after.title,
      bodySha256: sha256(after.body),
      ...(input.translationOf && { translationOf: input.translationOf }),
    };
    const changeId = changeIdOf(change);
    const pictures = await this.#uploadedPictures([oldBody, after.body, source?.body ?? '']);
    const view: PreviewView = {
      kind,
      locale,
      title: after.title,
      body: after.body,
      rows,
      warnings,
      original: input.original && { locale: input.original.locale, draft: input.original.draft },
      source: source &&
        pairs && {
          locale: source.locale,
          pairs,
          edited: source.before !== undefined,
          // All of a new translation is new, so there is nothing that could have been forgotten.
          changed: new Set(before ? [...sourceRows, ...rows].flatMap(changedBlock) : []),
        },
    };
    await this.#workspace.write(this.#workspace.changeDir(changeId), {
      'change.json': `${JSON.stringify(change, null, 2)}\n`,
      'before.html': oldBody,
      'after.html': after.body,
      'diff.txt': `${diff.join('\n')}\n`,
      'preview.html': renderPreviewPage({
        articleId,
        baseUrl: this.#baseUrl,
        views: [view],
        pictures,
      }),
    });
    return { change, changeId, view, pictures, diff, before, after };
  }

  async #describeOne(prepared: Prepared) {
    const { change, changeId, view, diff, before, after } = prepared;
    const oldBody = before?.body ?? '';
    const dir = this.#workspace.changeDir(changeId);
    return {
      changeId,
      previewUrl: await this.#publishPreview(
        changeId,
        change.articleId ?? `section ${change.sectionId}`,
        [change.locale],
      ),
      kind: change.kind,
      canSaveAsDraft: change.kind !== 'update_published',
      title: { before: change.baseTitle, after: after.title },
      warnings: view.warnings.map((w) => w.text),
      // Without an earlier version the diff would only repeat the file that was just written.
      ...(before && {
        linksAdded: removedFrom(links(after.body), links(oldBody)),
        linksRemoved: removedFrom(links(oldBody), links(after.body)),
        imagesAdded: removedFrom(images(after.body), images(oldBody)),
        diff: diff.slice(0, MAX_DIFF_LINES),
        diffTruncated: diff.length > MAX_DIFF_LINES,
      }),
      diffFile: path.join(dir, 'diff.txt'),
      previewFile: path.join(dir, 'preview.html'),
    };
  }

  async #uploadedPictures(bodies: string[]): Promise<Map<string, string>> {
    const used = new Set(bodies.flatMap(images));
    const pictures = new Map<string, string>();
    for (const upload of await this.#workspace.uploads()) {
      if (!used.has(upload.url)) continue;
      const data = (await this.#workspace.readUpload(upload)).toString('base64');
      pictures.set(upload.url, `data:${upload.contentType};base64,${data}`);
    }
    return pictures;
  }

  async #load(articleId: number) {
    const translations = await this.#zendesk.translations('articles', articleId);
    const [first] = translations;
    if (!first) throw new Error(`Article ${articleId} has no translation you can see`);
    return { article: await this.#zendesk.article(articleId, first.locale), translations };
  }

  async #assertFresh(articleId: number, current: Translation) {
    const meta = await this.#workspace.snapshotMeta(articleId, current.locale);
    const redo = `Run get_article for ${articleId} (${current.locale}) and redo the edit on the new current.html.`;
    if (!meta) throw new Error(`No local copy of the current article to compare with. ${redo}`);
    if (meta.bodySha256 !== sha256(current.body ?? '') || meta.title !== current.title) {
      throw new Error(`The article changed after it was fetched. ${redo}`);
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
