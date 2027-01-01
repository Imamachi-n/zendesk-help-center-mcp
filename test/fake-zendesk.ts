export interface FakeTranslation {
  title: string;
  body: string;
  draft?: boolean;
}
interface FakeArticle {
  sectionId: number;
  permissionGroupId: number | null;
  translations: Record<string, FakeTranslation>;
}
export interface FakeRequest {
  method: string;
  path: string;
  query: URLSearchParams;
  token: string | undefined;
  body: any;
}

/** An in-memory Help Center: article 100 sits in section 20, inside section 10, inside category 1. */
export class FakeZendesk {
  readonly requests: FakeRequest[] = [];
  locales = ['ja', 'en-us', 'th'];
  articles: Record<number, FakeArticle> = {
    100: {
      sectionId: 20,
      permissionGroupId: 7,
      translations: {
        ja: {
          title: '招待する',
          body: '<h2 id="h_invite">招待</h2><p>「追加」を押します。</p><p><img src="/hc/article_attachments/1" alt="追加"></p><p><a href="#h_invite">上へ</a></p>',
        },
        'en-us': { title: 'Invite', body: '<h2 id="h_invite">Invite</h2><p>Click Add.</p>' },
      },
    },
  };
  containers: Record<string, string[]> = {
    'sections/20': ['ja', 'en-us'],
    'sections/10': ['ja', 'en-us', 'th'],
    'categories/1': ['ja', 'en-us', 'th'],
  };
  override: ((request: FakeRequest) => Response | undefined) | undefined;
  /** Simulates a Help Center that publishes whatever it is sent. */
  ignoresDraft = false;

  get article() {
    return this.articles[100]!.translations;
  }
  get writes() {
    return this.requests.filter((r) => r.method !== 'GET');
  }

  /** Files that reached storage, and every header that was sent there. */
  readonly stored: { bytes: Uint8Array; headers: Record<string, string> }[] = [];
  readonly media: string[] = [];

  readonly fetch: typeof fetch = async (input, init) => {
    const url = new URL(String(input));
    if (url.hostname === 'storage.example') {
      const headers = Object.fromEntries(new Headers(init?.headers));
      this.stored.push({ bytes: init?.body as Uint8Array, headers });
      return new Response();
    }
    const request: FakeRequest = {
      method: init?.method ?? 'GET',
      path: url.pathname.replace('/api/v2/help_center/', '').replace(/\.json$/, ''),
      query: url.searchParams,
      token: new Headers(init?.headers).get('authorization')?.replace('Bearer ', ''),
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
    };
    this.requests.push(request);
    return this.override?.(request) ?? this.#respond(request);
  };

  #respond({ method, path, query, token, body }: FakeRequest): Response {
    const [, locale, rest = path] = path.match(/^([a-z]{2}(?:-[a-z]{2})?)\/(.+)$/) ?? [];
    const visible = (t: FakeTranslation) => token !== undefined || !t.draft;
    const translationJson = (l: string, t: FakeTranslation) => ({
      locale: l,
      title: t.title,
      body: t.body,
      draft: t.draft ?? false,
      outdated: false,
      updated_at: '2030-01-01T00:00:00Z',
    });
    const articleJson = (id: number, l: string) => ({
      id,
      html_url: `https://example.zendesk.com/hc/${l}/articles/${id}`,
      section_id: this.articles[id]!.sectionId,
      source_locale: 'ja',
      user_segment_id: null,
      permission_group_id: this.articles[id]!.permissionGroupId,
      label_names: [],
      draft: this.articles[id]!.translations[l]?.draft ?? false,
    });
    const sectionJson = (id: number) => ({
      id,
      name: `節${id}`,
      category_id: 1,
      parent_section_id: id === 20 ? 10 : null,
    });
    if (path === '/api/v2/guide/medias/upload_url') {
      return Response.json({
        upload_url: {
          url: 'https://storage.example/signed',
          asset_upload_id: 'asset',
          headers: JSON.stringify({
            'Content-Type': body.content_type,
            'X-Amz-Server-Side-Encryption': 'AES256',
          }),
        },
      });
    }
    if (path === '/api/v2/guide/medias') {
      this.media.push(body.filename);
      const key = `KEY${this.media.length}`;
      return Response.json({ media: { id: key, url: `/guide-media/${key}` } });
    }
    const notFound = () => Response.json({ error: 'RecordNotFound' }, { status: 404 });
    if (method !== 'GET' && !token) return Response.json({}, { status: 401 });

    // The real API makes links absolute and reformats lists when it stores a body.
    const store = (t: FakeTranslation, sent: any) => {
      if (sent.title !== undefined) t.title = sent.title;
      if (sent.body !== undefined) {
        t.body = sent.body
          .trim()
          .replaceAll('href="/', 'href="https://example.zendesk.com/')
          .replaceAll('<li>', '\n<li>')
          // Every article gets its own copies of the pictures it uses.
          .replaceAll(/src="[^"]*"/g, 'src="https://example.zendesk.com/hc/article_attachments/9"');
      }
      if (sent.draft !== undefined) t.draft = this.ignoresDraft ? false : sent.draft;
      return t;
    };

    const one = rest.match(/^articles\/(\d+)$/);
    if (one) {
      const article = this.articles[Number(one[1])];
      if (!article) return notFound();
      // Like the real API: no locale redirects, which is an error under redirect: 'error'.
      if (!locale) throw new TypeError('fetch failed', { cause: new Error('unexpected redirect') });
      const t = article.translations[locale];
      if (!t || !visible(t)) return Response.json({}, { status: 401 });
      return Response.json({ article: articleJson(Number(one[1]), locale) });
    }
    const translations = rest.match(/^articles\/(\d+)\/translations(?:\/(.+))?$/);
    if (translations) {
      const article = this.articles[Number(translations[1])];
      if (!article) return notFound();
      const named = translations[2];
      if (method === 'POST') {
        const l = body.translation.locale;
        if (article.translations[l]) return Response.json({}, { status: 400 });
        const t = (article.translations[l] = store({ title: '', body: '' }, body.translation));
        return Response.json({ translation: translationJson(l, t) }, { status: 201 });
      }
      if (named) {
        const t = article.translations[named];
        if (!t || !visible(t)) return notFound();
        if (method === 'PUT') store(t, body.translation);
        return Response.json({ translation: translationJson(named, t) });
      }
      // One per page, so every test also exercises pagination.
      const all = Object.entries(article.translations)
        .filter(([, t]) => visible(t))
        .map(([l, t]) => translationJson(l, t));
      const page = Number(query.get('page'));
      return Response.json({
        translations: all.slice(page - 1, page),
        next_page: page < all.length ? 'https://example.zendesk.com/next' : null,
      });
    }
    const inSection = rest.match(/^sections\/(\d+)\/articles$/);
    if (inSection && locale) {
      const sectionId = Number(inSection[1]);
      if (method === 'POST') {
        const id = 200 + Object.keys(this.articles).length;
        const t = store({ title: '', body: '' }, body.article);
        const permissionGroupId = body.article.permission_group_id ?? null;
        this.articles[id] = { sectionId, permissionGroupId, translations: { [locale]: t } };
        return Response.json({ article: articleJson(id, locale) }, { status: 201 });
      }
      const ids = Object.keys(this.articles).map(Number);
      const articles = ids
        .filter((id) => this.articles[id]!.sectionId === sectionId)
        .map((id) => articleJson(id, locale));
      return Response.json({ articles, next_page: null });
    }
    const section = rest.match(/^sections\/(\d+)$/);
    if (section) {
      if (!locale) throw new TypeError('fetch failed', { cause: new Error('unexpected redirect') });
      const known = this.containers[rest];
      if (!known) return notFound();
      if (!known.includes(locale)) return Response.json({}, { status: 401 });
      return Response.json({ section: sectionJson(Number(section[1])) });
    }
    const container = this.containers[rest.replace(/\/translations$/, '')];
    if (container && rest.endsWith('/translations')) {
      return Response.json({
        translations: container.map((l) => translationJson(l, { title: l, body: '' })),
        next_page: null,
      });
    }
    switch (rest) {
      case 'locales':
        return Response.json({ locales: this.locales, default_locale: 'ja' });
      case 'sections':
        return Response.json({ sections: [sectionJson(20), sectionJson(10)], next_page: null });
      case 'categories':
        return Response.json({ categories: [{ id: 1, name: ' 使い方 ' }], next_page: null });
      case 'articles/search':
        return Response.json({
          count: 1,
          results: [
            {
              ...articleJson(100, 'ja'),
              title: '招待する',
              locale: 'ja',
              updated_at: '2030-01-01T00:00:00Z',
              snippet: 'メンバーを<em>招待</em>',
              body: 'BODY SHOULD NOT BE RETURNED',
            },
          ],
        });
    }
    return notFound();
  }
}
