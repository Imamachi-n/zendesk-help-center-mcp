import { createHash } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { Auth, LoginRequired, REDIRECT_URI, type SecretStore } from '../src/auth.js';

let secret: string | undefined;
let now: number;
let sent: Record<string, string>[];
let respond: (params: Record<string, string>) => Response;
const store: SecretStore = {
  get: async () => secret,
  set: async (value) => {
    secret = value;
  },
};
const auth = () =>
  new Auth({
    // Unique per worker, because the refresh lock is shared by every process on the machine.
    subdomain: `example-${process.pid}`,
    clientId: 'client',
    store,
    now: () => now,
    fetch: async (_url, init) => {
      const params = Object.fromEntries(init?.body as URLSearchParams);
      sent.push(params);
      return respond(params);
    },
  });
const saved = (expiresAt: number | null, refreshToken: string | null = 'refresh-0') =>
  JSON.stringify({ accessToken: 'access-0', refreshToken, expiresAt });

beforeEach(() => {
  secret = undefined;
  now = 1_000_000;
  sent = [];
  let issued = 0;
  respond = () => {
    issued++;
    return Response.json({
      access_token: `access-${issued}`,
      refresh_token: `refresh-${issued}`,
      expires_in: 1800,
    });
  };
});

describe('accessToken', () => {
  it('is undefined before the first login', async () => {
    expect(await auth().accessToken()).toBeUndefined();
  });

  it('reuses a token that is still valid', async () => {
    secret = saved(now + 600_000);
    expect(await auth().accessToken()).toBe('access-0');
    expect(sent).toEqual([]);
  });

  it('refreshes an expired token and keeps the rotated refresh token', async () => {
    secret = saved(now);
    expect(await auth().accessToken()).toBe('access-1');
    expect(sent).toMatchObject([{ grant_type: 'refresh_token', refresh_token: 'refresh-0' }]);
    expect(JSON.parse(secret!)).toMatchObject({ refreshToken: 'refresh-1' });
  });

  it('spends a refresh token once, even across several servers', async () => {
    secret = saved(now);
    const servers = [auth(), auth(), auth()];
    const tokens = await Promise.all(servers.flatMap((s) => [s.accessToken(), s.accessToken()]));
    expect(new Set(tokens)).toEqual(new Set(['access-1']));
    expect(sent).toHaveLength(1);
  });

  it('asks for a new login when Zendesk rejects the refresh token, without leaking it', async () => {
    secret = saved(now);
    respond = (params) => Response.json(params, { status: 401 });
    const error = await auth()
      .accessToken()
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(LoginRequired);
    expect(String(error)).not.toContain('refresh-0');
  });

  it('keeps the login when Zendesk is temporarily down', async () => {
    secret = saved(now);
    respond = () => new Response('', { status: 503 });
    await expect(auth().accessToken()).rejects.not.toBeInstanceOf(LoginRequired);
    expect(secret).toBe(saved(now));
  });
});

describe('login', () => {
  const visit = async (authorizeUrl: string, change: Record<string, string> = {}) => {
    const asked = new URL(authorizeUrl).searchParams;
    const callback = new URL(asked.get('redirect_uri')!);
    callback.search = new URLSearchParams({
      code: 'the-code',
      state: asked.get('state')!,
      ...change,
    }).toString();
    return fetch(callback);
  };

  it('asks only for Help Center access and proves itself with PKCE', async () => {
    let asked = new URLSearchParams();
    await auth().login((url) => {
      asked = new URL(url).searchParams;
      void visit(url);
    });
    expect(Object.fromEntries(asked)).toMatchObject({
      scope: 'hc:read hc:write',
      redirect_uri: REDIRECT_URI,
      code_challenge_method: 'S256',
    });
    expect(sent).toMatchObject([{ grant_type: 'authorization_code', code: 'the-code' }]);
    const challenge = createHash('sha256').update(sent[0]!.code_verifier!).digest('base64url');
    expect(asked.get('code_challenge')).toBe(challenge);
    expect(JSON.parse(secret!)).toMatchObject({ accessToken: 'access-1' });
  });

  it('ignores a callback that did not come from this login', async () => {
    await auth().login(async (url) => {
      expect((await visit(url, { state: 'forged', code: 'evil' })).status).toBe(404);
      expect((await fetch(`${new URL(REDIRECT_URI).origin}//`)).status).toBe(404);
      void visit(url);
    });
    expect(sent).toMatchObject([{ code: 'the-code' }]);
  });
});
