#!/usr/bin/env node
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { Articles } from './articles.js';
import { loadConfig } from './config.js';
import { createServer } from './server.js';

try {
  const articles = new Articles(loadConfig(process.env, process.cwd()));
  // stdout carries the protocol, so diagnostics go to stderr.
  serveStdio(() => createServer(articles), { onerror: (error) => console.error(error) });
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
