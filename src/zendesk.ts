import * as z from 'zod/v4';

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
  label_names: z.array(z.string()).default([]),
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
  category_id: z.number(),
  parent_section_id: z.number().nullish(),
});

export type Translation = z.infer<typeof Translation>;
export type Article = z.infer<typeof Article>;
export type Section = z.infer<typeof Section>;
export type TranslationOwner = 'articles' | 'sections' | 'categories';

export class ZendeskError extends Error {
  override readonly name = 'ZendeskError';
}

const MAX_PAGES = 20;

/** Read-only and unauthenticated: it sees exactly what an anonymous visitor can see. */
export class ZendeskClient {
  readonly #base: string;
  readonly #fetch: typeof fetch;

  constructor(subdomain: string, fetchImpl: typeof fetch = fetch) {
    this.#base = `https://${subdomain}.zendesk.com/api/v2/help_center`;
    this.#fetch = fetchImpl;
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
    const schema = z.object({
      translations: z.array(Translation),
      next_page: z.string().nullish(),
    });
    const all: Translation[] = [];
    for (let page = 1; page <= MAX_PAGES; page++) {
      const data = await this.#get(`/${owner}/${id}/translations.json`, schema, {
        page: String(page),
        per_page: '100',
      });
      all.push(...data.translations);
      if (!data.next_page) return all;
    }
    throw new ZendeskError(`Too many translation pages for ${owner}/${id}`);
  }

  async #get<T>(
    path: string,
    schema: z.ZodType<T>,
    query: Record<string, string | undefined> = {},
  ): Promise<T> {
    const url = new URL(this.#base + path);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) url.searchParams.set(key, value);
    }
    let response: Response;
    try {
      response = await this.#fetch(url, {
        headers: { Accept: 'application/json' },
        redirect: 'error',
        signal: AbortSignal.timeout(30_000),
      });
    } catch (error) {
      const cause = error instanceof Error ? (error.cause ?? error) : error;
      throw new ZendeskError(`Could not reach Zendesk (GET ${path}): ${String(cause)}`);
    }
    if (!response.ok) throw new ZendeskError(describeFailure(response, path));

    const parsed = schema.safeParse(await response.json().catch(() => undefined));
    if (!parsed.success) {
      throw new ZendeskError(
        `Unexpected response from GET ${path}: ${z.prettifyError(parsed.error)}`,
      );
    }
    return parsed.data;
  }
}

function describeFailure(response: Response, path: string): string {
  const where = `GET ${path} returned HTTP ${response.status}`;
  switch (response.status) {
    case 401:
    case 403:
      return `${where}. The content is a draft or restricted; this server only reads public content for now.`;
    case 404:
      return `${where}. It does not exist, or it is not public.`;
    case 429:
      return `${where}. Rate limited; retry after ${response.headers.get('retry-after') ?? 'a few'} seconds.`;
    default:
      return where;
  }
}
