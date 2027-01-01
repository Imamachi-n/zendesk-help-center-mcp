export interface FakeTranslation {
  title: string;
  body: string;
  outdated?: boolean;
}

/** An in-memory Help Center: article 100 sits in section 20, inside section 10, inside category 1. */
export class FakeZendesk {
  readonly requests: { method: string; url: URL }[] = [];
  locales = ['ja', 'en-us', 'th'];
  article: Record<string, FakeTranslation> = {
    ja: {
      title: '招待する',
      body: '<h2 id="h_invite">招待</h2><p>「追加」を押します。</p><p><img src="/hc/article_attachments/1" alt="追加"></p><p><a href="#h_invite">上へ</a></p>',
    },
    'en-us': { title: 'Invite', body: '<h2 id="h_invite">Invite</h2><p>Click Add.</p>' },
  };
  containers: Record<string, string[]> = {
    'sections/20': ['ja', 'en-us'],
    'sections/10': ['ja', 'en-us', 'th'],
    'categories/1': ['ja', 'en-us', 'th'],
  };
  override: ((url: URL) => Response | undefined) | undefined;

  readonly fetch: typeof fetch = async (input, init) => {
    const url = new URL(String(input));
    this.requests.push({ method: init?.method ?? 'GET', url });
    return this.override?.(url) ?? this.#respond(url);
  };

  #respond(url: URL): Response {
    const path = url.pathname.replace('/api/v2/help_center/', '').replace(/\.json$/, '');
    const translation = (locale: string, t: FakeTranslation) => ({
      locale,
      title: t.title,
      body: t.body,
      draft: false,
      outdated: t.outdated ?? false,
      updated_at: '2030-01-01T00:00:00Z',
    });
    // Like the real API: no locale redirects (an error under redirect: 'error'), an untranslated one is a 401.
    const [, locale, item] = path.match(/^(?:([a-z-]+)\/)?((?:articles|sections)\/\d+)$/) ?? [];
    if (item) {
      if (!locale) throw new TypeError('fetch failed', { cause: new Error('unexpected redirect') });
      const translated =
        item === 'articles/100' ? Object.keys(this.article) : this.containers[item];
      if (translated && !translated.includes(locale)) return Response.json({}, { status: 401 });
    }
    switch (item ?? path) {
      case 'locales':
        return Response.json({ locales: this.locales, default_locale: 'ja' });
      case 'articles/100':
        return Response.json({
          article: {
            id: 100,
            html_url: 'https://example.zendesk.com/hc/ja/articles/100',
            section_id: 20,
            source_locale: 'ja',
            user_segment_id: null,
            label_names: [],
          },
        });
      case 'articles/100/translations': {
        // One per page, so every test also exercises pagination.
        const all = Object.entries(this.article).map(([l, t]) => translation(l, t));
        const page = Number(url.searchParams.get('page'));
        return Response.json({
          translations: all.slice(page - 1, page),
          next_page: page < all.length ? 'https://example.zendesk.com/next' : null,
        });
      }
      case 'sections/20':
        return Response.json({ section: { category_id: 1, parent_section_id: 10 } });
      case 'sections/10':
        return Response.json({ section: { category_id: 1, parent_section_id: null } });
      case 'articles/search':
        return Response.json({
          count: 1,
          results: [
            {
              id: 100,
              title: '招待する',
              html_url: 'https://example.zendesk.com/hc/ja/articles/100',
              locale: 'ja',
              section_id: 20,
              updated_at: '2030-01-01T00:00:00Z',
              snippet: 'メンバーを<em>招待</em>',
              body: 'BODY SHOULD NOT BE RETURNED',
            },
          ],
        });
    }
    const locales = this.containers[path.replace(/\/translations$/, '')];
    if (locales && path.endsWith('/translations')) {
      return Response.json({
        translations: locales.map((l) => translation(l, { title: l, body: '' })),
        next_page: null,
      });
    }
    return Response.json({ error: 'RecordNotFound' }, { status: 404 });
  }
}
