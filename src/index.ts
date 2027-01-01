#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { AsyncEntry } from '@napi-rs/keyring';
import { Articles } from './articles.js';
import { Auth, type SecretStore } from './auth.js';
import { loadConfig, type Config } from './config.js';
import { createServer } from './server.js';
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

function openBrowser(url: string) {
  console.error(
    `ブラウザで Zendesk にログインしてください。開かないときは、この URL を開いてください:\n${url}`,
  );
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

async function login(config: Config) {
  const { subdomain, clientId } = config;
  if (!clientId) throw new Error('Set ZENDESK_OAUTH_CLIENT_ID to the OAuth client identifier.');
  await new Auth({ subdomain, clientId, store: keychain(subdomain) }).login(openBrowser);
  console.error(`${subdomain}.zendesk.com にログインしました。`);
}

function serve(config: Config) {
  const { subdomain, clientId } = config;
  const auth = clientId ? new Auth({ subdomain, clientId, store: keychain(subdomain) }) : undefined;
  const articles = new Articles(
    config,
    new ZendeskClient(subdomain, { accessToken: async () => auth?.accessToken() }),
  );
  // stdout carries the protocol, so diagnostics go to stderr.
  serveStdio(() => createServer(articles), { onerror: (error) => console.error(error) });
}

try {
  const config = loadConfig(process.env, process.cwd());
  const command = process.argv[2];
  if (command === 'login') await login(config);
  else if (command === undefined) serve(config);
  else throw new Error(`Unknown command "${command}". Use "login", or no command to serve MCP.`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
