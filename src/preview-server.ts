import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';

const HOST = '127.0.0.1';
// Fixed, so that links keep working after a restart and the browser remembers the light/dark choice.
const FIRST_PORT = 41574;
const FIXED_PORTS = 10;
const ANY_FREE_PORT = 0;
const MAX_REQUEST_BYTES = 60 * 1024 * 1024;

export interface PreviewPages {
  read: (changeId: string) => Promise<string | undefined>;
  /** What the page shows after comments were sent. */
  state: (changeId: string) => object;
  /** Throws when the comments cannot be used. The message is shown to the person who wrote them. */
  comment: (changeId: string, sent: unknown) => Promise<void>;
}

/**
 * Gives previews a link that opens in the browser. They can show unpublished text, so only this computer can
 * connect, and there is no list: a page is only found by its change id.
 */
export class PreviewServer {
  readonly #pages: PreviewPages;
  readonly #firstPort: number;
  #origin: Promise<string | undefined> | undefined;

  constructor(pages: PreviewPages, firstPort = FIRST_PORT) {
    this.#pages = pages;
    this.#firstPort = firstPort;
  }

  /** Undefined when this computer does not allow listening. The preview file still works then. */
  async link(changeId: string): Promise<string | undefined> {
    this.#origin ??= this.#start();
    const origin = await this.#origin;
    return origin && `${origin}/${changeId}`;
  }

  async #start(): Promise<string | undefined> {
    const fixed = Array.from({ length: FIXED_PORTS }, (_, i) => this.#firstPort + i);
    for (const port of [...fixed, ANY_FREE_PORT]) {
      const server = createServer((request, response) => {
        this.#respond(request, response).catch(() => response.destroy());
      });
      // An open browser tab must not keep this process alive after the editor has closed.
      server.unref();
      server.on('connection', (socket) => socket.unref());
      if (await listen(server, port)) {
        return `http://${HOST}:${(server.address() as AddressInfo).port}`;
      }
    }
    return undefined;
  }

  async #respond(request: IncomingMessage, response: ServerResponse) {
    const send = (status: number, type: string, body: string) => {
      response
        .writeHead(status, {
          'Cache-Control': 'no-store',
          'Cross-Origin-Resource-Policy': 'same-origin',
          'Referrer-Policy': 'no-referrer',
          'X-Content-Type-Options': 'nosniff',
          'X-Frame-Options': 'DENY',
          'Content-Type': `${type}; charset=utf-8`,
        })
        .end(body);
    };
    const host = `${HOST}:${request.socket.localPort}`;
    const [, changeId, part] =
      /^\/(chg_[0-9a-f]{24})(?:\/(state|comments))?$/.exec(request.url ?? '') ?? [];
    // A website can point its own domain at 127.0.0.1. Its requests still carry that domain here.
    const local = request.headers.host === host;
    const page = local && changeId ? await this.#pages.read(changeId) : undefined;
    if (changeId && page !== undefined) {
      const state = () => JSON.stringify(this.#pages.state(changeId));
      if (request.method === 'GET' && !part) return send(200, 'text/html', page);
      if (request.method === 'GET' && part === 'state') {
        return send(200, 'application/json', state());
      }
      // Comments are instructions to the AI client, so no other website may send them.
      const own =
        request.headers.origin === `http://${host}` &&
        request.headers['content-type'] === 'application/json';
      if (request.method === 'POST' && part === 'comments' && own) {
        try {
          await this.#pages.comment(changeId, JSON.parse(await readText(request)));
        } catch (error) {
          return send(400, 'text/plain', error instanceof Error ? error.message : String(error));
        }
        return send(200, 'application/json', state());
      }
    }
    send(404, 'text/plain', 'プレビューが見つかりません。もう一度プレビューを作ってください。');
  }
}

async function readText(request: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  let length = 0;
  for await (const chunk of request as AsyncIterable<Buffer>) {
    length += chunk.length;
    // Reads on, because a browser only shows the answer once everything was sent.
    if (length <= MAX_REQUEST_BYTES) chunks.push(chunk);
  }
  if (length > MAX_REQUEST_BYTES) throw new Error('画像が大きすぎます。減らして送ってください。');
  return Buffer.concat(chunks).toString('utf8');
}

function listen(server: Server, port: number): Promise<boolean> {
  return new Promise((resolve, reject) => {
    server.once('error', (error: NodeJS.ErrnoException) =>
      error.code === 'EADDRINUSE' || error.code === 'EACCES' ? resolve(false) : reject(error),
    );
    server.listen(port, HOST, () => resolve(true));
  });
}
