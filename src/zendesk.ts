import * as z from 'zod/v4';
import { LoginRequired } from './auth.js';

const Translation = z.object({
  locale: z.string(),
  title: z.string(),
  body: z.string().nullable(),
  draft: z.boolean(),
  outdated: z.boolean(),
  updated_at: z.string(),
});
const Article = z.object({
  id: z.number(),
  html_url: z.string(),
  section_id: z.number().nullable(),
  source_locale: z.string(),
  user_segment_id: z.number().nullable(),
  permission_group_id: z.number().nullish(),
  label_names: z.array(z.string()).default([]),
  draft: z.boolean(),
});
const SearchResult = z.object({
  id: z.number(),
  title: z.string(),
  html_url: z.string(),
  locale: z.string(),
  section_id: z.number().nullable(),
  updated_at: z.string(),
  snippet: z.string().nullish(),
});
const Section = z.object({
  id: z.number(),
  name: z.string(),
  category_id: z.number(),
  parent_section_id: z.number().nullish(),
});
const Category = z.object({ id: z.number(), name: z.string() });

export type Translation = z.infer<typeof Translation>;
export type Article = z.infer<typeof Article>;
export type Section = z.infer<typeof Section>;
export type TranslationOwner = 'articles' | 'sections' | 'categories';

export class ZendeskError extends Error {
  override readonly name = 'ZendeskError';
}

const MAX_PAGES = 20;

export interface DraftContent {
  title: string;
  body: string;
}

type DraftPayload =
  | { article: { draft: true; [field: string]: unknown }; notify_subscribers: false }
  | { translation: { draft: true; [field: string]: unknown } };

interface ClientOptions {
  fetch?: typeof fetch;
  /** Undefined means anonymous: only public content is visible and nothing can be written. */
  accessToken?: () => Promise<string | undefined>;
}

/**
 * Can read everything the user can, but can only write drafts. Zendesk has no API for staging an edit to a
 * published translation: a write either changes the live page or takes it offline. So those are refused here.
 */
export class ZendeskClient {
  readonly #base: string;
  readonly #fetch: typeof fetch;
  readonly #accessToken: () => Promise<string | undefined>;

  constructor(subdomain: string, options: ClientOptions = {}) {
    this.#base = `https://${subdomain}.zendesk.com/api/v2/help_center`;
    this.#fetch = options.fetch ?? fetch;
    this.#accessToken = options.accessToken ?? (async () => undefined);
  }

  async search(query: string, locale: string | undefined, limit: number) {
    return this.#get(
      '/articles/search.json',
      z.object({ count: z.number(), results: z.array(SearchResult) }),
      { query, locale, per_page: String(limit) },
    );
  }

  // Without a locale Zendesk redirects to the default one, which fails when that translation is not public.
  async article(id: number, locale: string): Promise<Article> {
    const path = `/${locale}/articles/${id}.json`;
    return (await this.#get(path, z.object({ article: Article }))).article;
  }

  async section(id: number, locale: string): Promise<Section> {
    const path = `/${locale}/sections/${id}.json`;
    return (await this.#get(path, z.object({ section: Section }))).section;
  }

  async locales() {
    return this.#get(
      '/locales.json',
      z.object({ locales: z.array(z.string()), default_locale: z.string() }),
    );
  }

  async translations(owner: TranslationOwner, id: number): Promise<Translation[]> {
    return this.#getAll(`/${owner}/${id}/translations.json`, 'translations', Translation);
  }

  async sections(locale: string): Promise<Section[]> {
    return this.#getAll(`/${locale}/sections.json`, 'sections', Section);
  }

  async categories(locale: string) {
    return this.#getAll(`/${locale}/categories.json`, 'categories', Category);
  }

  async articlesIn(sectionId: number, locale: string): Promise<Article[]> {
    return this.#getAll(`/${locale}/sections/${sectionId}/articles.json`, 'articles', Article);
  }

  async createDraftArticle(
    sectionId: number,
    locale: string,
    content: DraftContent & { permissionGroupId: number | undefined },
  ): Promise<Article> {
    const { article } = await this.#writeDraft(
      'POST',
      `/${locale}/sections/${sectionId}/articles.json`,
      {
        article: {
          locale,
          title: content.title,
          body: content.body,
          // Visible to everyone once a person publishes it. Until then the draft flag hides it.
          user_segment_id: null,
          permission_group_id: content.permissionGroupId,
          draft: true,
        },
        notify_subscribers: false,
      },
      z.object({ article: Article }),
    );
    await this.#assertSavedAsDraft(article.id, locale, article.draft);
    return article;
  }

  async createDraftTranslation(articleId: number, locale: string, content: DraftContent) {
    const { translation } = await this.#writeDraft(
      'POST',
      `/articles/${articleId}/translations.json`,
      { translation: { locale, title: content.title, body: content.body, draft: true } },
      z.object({ translation: Translation }),
    );
    await this.#assertSavedAsDraft(articleId, locale, translation.draft);
    return translation;
  }

  async updateDraftTranslation(articleId: number, locale: string, content: DraftContent) {
    const path = `/articles/${articleId}/translations/${locale}.json`;
    const schema = z.object({ translation: Translation });
    // Checked here, right before the write, rather than trusting what the caller saw earlier.
    const current = (await this.#get(path, schema)).translation;
    if (!current.draft) {
      throw new ZendeskError(
        `The ${locale} translation of ${articleId} is published, so it was not changed.`,
      );
    }
    const { translation } = await this.#writeDraft(
      'PUT',
      path,
      { translation: { title: content.title, body: content.body, draft: true } },
      schema,
    );
    await this.#assertSavedAsDraft(articleId, locale, translation.draft);
    return translation;
  }

  async #assertSavedAsDraft(articleId: number, locale: string, draft: boolean) {
    if (draft) return;
    const path = `/articles/${articleId}/translations/${locale}.json`;
    const schema = z.object({ translation: Translation });
    const reverted = await this.#writeDraft('PUT', path, { translation: { draft: true } }, schema)
      .then((r) => r.translation.draft)
      .catch(() => false);
    throw new ZendeskError(
      reverted
        ? `Zendesk published ${articleId} (${locale}) instead of saving a draft. It was changed back to a draft right away; check it in Zendesk.`
        : `Zendesk PUBLISHED ${articleId} (${locale}) instead of saving a draft, and changing it back failed. Unpublish it in Zendesk now.`,
    );
  }

  /** The only way out for writes. It takes nothing but drafts, so no caller can publish by mistake. */
  async #writeDraft<T>(
    method: 'POST' | 'PUT',
    path: string,
    payload: DraftPayload,
    schema: z.ZodType<T>,
  ): Promise<T> {
    const content = 'article' in payload ? payload.article : payload.translation;
    if (content.draft !== true) throw new ZendeskError('Refusing to write anything but a draft');
    if (!(await this.#accessToken())) {
      throw new LoginRequired('Saving drafts needs a Zendesk login.');
    }
    return this.#request(method, path, schema, { body: JSON.stringify(payload) });
  }

  async #getAll<T>(path: string, key: string, item: z.ZodType<T>): Promise<T[]> {
    const all: T[] = [];
    for (let page = 1; page <= MAX_PAGES; page++) {
      const data = await this.#get(path, z.looseObject({ next_page: z.string().nullish() }), {
        page: String(page),
        per_page: '100',
      });
      all.push(...parseResponse(z.array(item), data[key], `GET ${path}`));
      if (!data.next_page) return all;
    }
    throw new ZendeskError(`Too many pages for GET ${path}`);
  }

  #get<T>(
    path: string,
    schema: z.ZodType<T>,
    query: Record<string, string | undefined> = {},
  ): Promise<T> {
    return this.#request('GET', path, schema, { query });
  }

  async #request<T>(
    method: 'GET' | 'POST' | 'PUT',
    path: string,
    schema: z.ZodType<T>,
    options: { query?: Record<string, string | undefined>; body?: string },
  ): Promise<T> {
    const url = new URL(this.#base + path);
    for (const [key, value] of Object.entries(options.query ?? {})) {
      if (value !== undefined) url.searchParams.set(key, value);
    }
    const headers: Record<string, string> = { Accept: 'application/json' };
    const token = await this.#accessToken();
    if (token) headers.Authorization = `Bearer ${token}`;
    if (options.body) headers['Content-Type'] = 'application/json';

    let response: Response;
    try {
      response = await this.#fetch(url, {
        method,
        headers,
        ...(options.body ? { body: options.body } : {}),
        redirect: 'error',
        signal: AbortSignal.timeout(30_000),
      });
    } catch (error) {
      const cause = error instanceof Error ? (error.cause ?? error) : error;
      const unsure =
        method === 'GET' ? '' : ' It may still have been saved; check Zendesk before retrying.';
      throw new ZendeskError(
        `Could not reach Zendesk (${method} ${path}): ${String(cause)}.${unsure}`,
      );
    }
    if (!response.ok) {
      throw new ZendeskError(describeFailure(response, `${method} ${path}`, Boolean(token)));
    }
    return parseResponse(schema, await response.json().catch(() => undefined), `${method} ${path}`);
  }
}

function parseResponse<T>(schema: z.ZodType<T>, data: unknown, what: string): T {
  const parsed = schema.safeParse(data);
  if (parsed.success) return parsed.data;
  throw new ZendeskError(`Unexpected response from ${what}: ${z.prettifyError(parsed.error)}`);
}

function describeFailure(response: Response, what: string, loggedIn: boolean): string {
  const where = `${what} returned HTTP ${response.status}`;
  switch (response.status) {
    case 401:
    case 403:
      return loggedIn
        ? `${where}. The logged-in Zendesk user does not have permission, or the login was revoked.`
        : `${where}. The content is a draft or restricted, and nobody is logged in.`;
    case 404:
      return `${where}. It does not exist, or it is not visible to you.`;
    case 429:
      return `${where}. Rate limited; retry after ${response.headers.get('retry-after') ?? 'a few'} seconds.`;
    default:
      return where;
  }
}
