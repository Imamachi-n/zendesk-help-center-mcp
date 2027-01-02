import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { text } from 'node:stream/consumers';

const root = path.resolve(import.meta.dirname, '../..');
const bin = (name) => path.join(root, 'node_modules/.bin', name);
const file = JSON.parse(await text(process.stdin)).tool_input?.file_path;

const inside = file && !path.relative(root, file).startsWith('..');
if (!inside || !existsSync(file) || !existsSync(bin('prettier'))) process.exit(0);

const run = (name, args) => spawnSync(bin(name), args, { cwd: root, encoding: 'utf8' });
const results = [run('prettier', ['--write', '--ignore-unknown', file])];
if (/\.(m?[jt]s|vue)$/.test(file)) results.push(run('oxlint', ['--deny-warnings', file]));

const failed = results.filter((r) => r.status !== 0);
if (failed.length) {
  console.error(failed.map((r) => r.stdout + r.stderr).join('\n'));
  // Exit code 2 is what sends stderr back to Claude.
  process.exit(2);
}
