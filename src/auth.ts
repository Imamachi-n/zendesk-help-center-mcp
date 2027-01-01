import { createHash, randomBytes } from 'node:crypto';
import { mkdir, rmdir, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import * as z from 'zod/v4';

const SCOPE = 'hc:read hc:write';
const CALLBACK_PORT = 41573;
export const REDIRECT_URI = `http://localhost:${CALLBACK_PORT}/callback`;
const LOGIN_TIMEOUT_MS = 5 * 60_000;
const EXPIRY_MARGIN_MS = 60_000;
const LOCK_STALE_MS = 60_000;

const TokenResponse = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1).nullish(),
  expires_in: z.number().nullish(),
});
const Tokens = z.object({
  accessToken: z.string(),
  refreshToken: z.string().nullable(),
  /** Milliseconds since the epoch, or null for a token that does not expire. */
  expiresAt: z.number().nullable(),
});
type Tokens = z.infer<typeof Tokens>;

/** Holds one serialized secret, such as an entry in the OS keychain. */
export interface SecretStore {
  get(): Promise<string | undefined>;
  set(secret: string): Promise<void>;
}

export class LoginRequired extends Error {
  override readonly name = 'LoginRequired';

  constructor(reason: string) {
    super(`${reason} Tell the user, then call log_in to open the login page in their browser.`);
  }
}

export interface AuthOptions {
  subdomain: string;
  clientId: string;
  store: SecretStore;
  fetch?: typeof fetch;
  now?: () => number;
}

export class Auth {
  readonly #options: AuthOptions;
  readonly #origin: string;
  #refreshing: Promise<string> | undefined;

  constructor(options: AuthOptions) {
    this.#options = options;
    this.#origin = `https://${options.subdomain}.zendesk.com`;
  }

  /** A usable access token, or undefined when nobody has logged in. */
  async accessToken(): Promise<string | undefined> {
    const tokens = await this.#read();
    if (!tokens || this.#isFresh(tokens)) return tokens?.accessToken;
    this.#refreshing ??= this.#refresh().finally(() => (this.#refreshing = undefined));
    return this.#refreshing;
  }

  /** Authorization code flow with PKCE: the browser does the login, so this process never sees a password. */
  async login(openBrowser: (url: string) => void): Promise<void> {
    const verifier = randomBytes(48).toString('base64url');
    const state = randomBytes(24).toString('base64url');
    const url = new URL('/oauth/authorizations/new', this.#origin);
    url.search = new URLSearchParams({
      response_type: 'code',
      client_id: this.#options.clientId,
      redirect_uri: REDIRECT_URI,
      scope: SCOPE,
      state,
      code_challenge: createHash('sha256').update(verifier).digest('base64url'),
      code_challenge_method: 'S256',
    }).toString();
    const code = await waitForCode(state, () => openBrowser(url.href));
    await this.#request({
      grant_type: 'authorization_code',
      code,
      code_verifier: verifier,
      redirect_uri: REDIRECT_URI,
      scope: SCOPE,
    });
  }

  async #read(): Promise<Tokens | undefined> {
    const secret = await this.#options.store.get();
    if (!secret) return undefined;
    return Tokens.parse(JSON.parse(secret));
  }

  #isFresh({ expiresAt }: Tokens): boolean {
    const now = (this.#options.now ?? Date.now)();
    return expiresAt === null || expiresAt - EXPIRY_MARGIN_MS > now;
  }

  /**
   * Zendesk revokes a refresh token as soon as it is used. Each editor window runs its own server, so without
   * the lock two of them could spend the same token and the slower one would be logged out.
   */
  async #refresh(): Promise<string> {
    return withLock(`zendesk-help-center-mcp-${this.#options.subdomain}`, async () => {
      const tokens = await this.#read();
      if (tokens && this.#isFresh(tokens)) return tokens.accessToken;
      if (!tokens?.refreshToken) throw new LoginRequired('The Zendesk login has expired.');
      return this.#request({ grant_type: 'refresh_token', refresh_token: tokens.refreshToken });
    });
  }

  async #request(params: Record<string, string>): Promise<string> {
    const response = await (this.#options.fetch ?? fetch)(new URL('/oauth/tokens', this.#origin), {
      method: 'POST',
      // Explicit lifetimes: older OAuth clients otherwise issue a token that never expires.
      body: new URLSearchParams({
        ...params,
        client_id: this.#options.clientId,
        expires_in: '1800',
        refresh_token_expires_in: '2592000',
      }),
      redirect: 'error',
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) {
      // The body can echo credentials, so only the status is reported.
      const message = `Zendesk refused the login (HTTP ${response.status}).`;
      throw response.status < 500 && response.status !== 429
        ? new LoginRequired(message)
        : new Error(message);
    }
    const parsed = TokenResponse.safeParse(await response.json().catch(() => undefined));
    if (!parsed.success) throw new Error('Zendesk returned an unexpected token response.');
    const { access_token, refresh_token, expires_in } = parsed.data;
    const now = (this.#options.now ?? Date.now)();
    const tokens: Tokens = {
      accessToken: access_token,
      refreshToken: refresh_token ?? null,
      expiresAt: expires_in ? now + expires_in * 1000 : null,
    };
    await this.#options.store.set(JSON.stringify(tokens));
    return access_token;
  }
}

function waitForCode(state: string, onListening: () => void): Promise<string> {
  return new Promise((resolve, reject) => {
    const finish = (settle: () => void) => {
      clearTimeout(timer);
      server.close();
      server.closeAllConnections();
      settle();
    };
    const server = createServer((request, response) => {
      const target = request.url ?? '/';
      // Any website can send requests here, and "//" for one is not a URL.
      const url = URL.canParse(target, REDIRECT_URI) ? new URL(target, REDIRECT_URI) : undefined;
      // Anything without our state did not come from this login, so it must not end it either.
      if (url?.pathname !== '/callback' || url.searchParams.get('state') !== state) {
        response.writeHead(404).end();
        return;
      }
      const code = url.searchParams.get('code');
      const text = code
        ? 'ログインできました。このタブを閉じてください。'
        : 'ログインできませんでした。ターミナルを確認してください。';
      response
        .writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', Connection: 'close' })
        .end(text, () =>
          finish(() =>
            code ? resolve(code) : reject(new LoginRequired('Access was not granted in Zendesk.')),
          ),
        );
    });
    const timer = setTimeout(
      () => finish(() => reject(new Error('Timed out waiting for the login in the browser.'))),
      LOGIN_TIMEOUT_MS,
    );
    server.once('error', (error: NodeJS.ErrnoException) => {
      const busy = new Error(
        'Another login is already waiting in the browser. Finish it or try again in 5 minutes.',
      );
      finish(() => reject(error.code === 'EADDRINUSE' ? busy : error));
    });
    server.listen(CALLBACK_PORT, 'localhost', onListening);
  });
}

async function withLock<T>(name: string, run: () => Promise<T>): Promise<T> {
  // mkdir is atomic across processes, unlike checking for a file and then writing it.
  const lock = path.join(tmpdir(), `${name}.lock`);
  for (;;) {
    try {
      await mkdir(lock);
      break;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
      const age = await stat(lock).then(
        (s) => Date.now() - s.mtimeMs,
        () => 0,
      );
      if (age > LOCK_STALE_MS) await rmdir(lock).catch(() => {});
      else await sleep(100);
    }
  }
  try {
    return await run();
  } finally {
    await rmdir(lock).catch(() => {});
  }
}
