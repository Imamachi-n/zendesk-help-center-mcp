#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { AsyncEntry } from '@napi-rs/keyring';
import { Articles } from './articles.js';
import { Auth, type SecretStore } from './auth.js';
import { loadConfig } from './config.js';
import { createServer } from './server.js';
import { askInTerminal, runClaude, setup } from './setup.js';
import { ZendeskClient } from './zendesk.js';

function keychain(subdomain: string): SecretStore {
  const entry = new AsyncEntry('zendesk-help-center-mcp', subdomain);
  return {
    get: async () => (await entry.getPassword()) ?? undefined,
    set: async (secret) => {
      await entry.setPassword(secret);
    },
  };
}

const authFor = (subdomain: string, clientId: string) =>
  new Auth({ subdomain, clientId, store: keychain(subdomain) });

function openBrowser(url: string) {
  console.error(`ブラウザが開かないときは、この URL を開いてください:\n${url}`);
  const [command, ...args] =
    process.platform === 'darwin'
      ? ['open', url]
      : process.platform === 'win32'
        ? ['rundll32', 'url.dll,FileProtocolHandler', url]
        : ['xdg-open', url];
  spawn(command!, args, { stdio: 'ignore', detached: true })
    .on('error', () => {})
    .unref();
}

function serve() {
  const config = loadConfig(process.env, process.cwd());
  const { subdomain, clientId } = config;
  const auth = clientId ? authFor(subdomain, clientId) : undefined;
  const articles = new Articles(
    config,
    new ZendeskClient(subdomain, { accessToken: async () => auth?.accessToken() }),
  );
  const login = auth && (() => auth.login(openBrowser));
  // stdout carries the protocol, so diagnostics go to stderr.
  const openPreview = config.openPreviews ? openBrowser : undefined;
  serveStdio(() => createServer(articles, login, openPreview), {
    onerror: (error) => console.error(error),
  });
}

async function main([command, ...args]: string[]) {
  switch (command) {
    case undefined:
      return serve();
    case 'setup':
      return askInTerminal((ask) =>
        setup(args, fileURLToPath(import.meta.url), {
          ask,
          say: (text) => console.error(text),
          login: (subdomain, clientId) => authFor(subdomain, clientId).login(openBrowser),
          claude: runClaude,
        }),
      );
    default:
      throw new Error(`Unknown command "${command}". Use "setup", or no command to serve MCP.`);
  }
}

try {
  await main(process.argv.slice(2));
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
