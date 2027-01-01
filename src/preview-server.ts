import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';

const HOST = '127.0.0.1';
// Fixed, so that links keep working after a restart and the browser remembers the light/dark choice.
const FIRST_PORT = 41574;
const FIXED_PORTS = 10;
const ANY_FREE_PORT = 0;

/**
 * Gives previews a link that opens in the browser. They can show unpublished text, so only this computer can
 * connect, and there is no list: a page is only found by its change id.
 */
export class PreviewServer {
  readonly #read: (changeId: string) => Promise<string | undefined>;
  readonly #firstPort: number;
  #origin: Promise<string | undefined> | undefined;

  constructor(read: (changeId: string) => Promise<string | undefined>, firstPort = FIRST_PORT) {
    this.#read = read;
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
    const headers = {
      'Cache-Control': 'no-store',
      'Cross-Origin-Resource-Policy': 'same-origin',
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
    };
    const port = request.socket.localPort;
    const changeId = /^\/(chg_[0-9a-f]{24})$/.exec(request.url ?? '')?.[1];
    // A website can point its own domain at 127.0.0.1. Its requests still carry that domain here.
    const local = request.headers.host === `${HOST}:${port}`;
    const page = request.method === 'GET' && local && changeId && (await this.#read(changeId));
    if (page) {
      response.writeHead(200, { ...headers, 'Content-Type': 'text/html; charset=utf-8' }).end(page);
    } else {
      response
        .writeHead(404, { ...headers, 'Content-Type': 'text/plain; charset=utf-8' })
        .end('プレビューが見つかりません。もう一度プレビューを作ってください。');
    }
  }
}

function listen(server: Server, port: number): Promise<boolean> {
  return new Promise((resolve, reject) => {
    server.once('error', (error: NodeJS.ErrnoException) =>
      error.code === 'EADDRINUSE' || error.code === 'EACCES' ? resolve(false) : reject(error),
    );
    server.listen(port, HOST, () => resolve(true));
  });
}
