import { spawnSync } from 'node:child_process';
import path from 'node:path';

/** Once for all browsers, as they run at the same time and would read what another is still writing. */
export default function setup() {
  const cwd = path.resolve(import.meta.dirname, '../..');
  for (const args of [
    ['node_modules/typescript/bin/tsc', '-p', 'tsconfig.build.json'],
    ['scripts/samples.mjs', 'out/samples'],
    ['node_modules/vitepress/bin/vitepress.js', 'build', 'docs'],
  ]) {
    const { status, stdout, stderr } = spawnSync(process.execPath, args, { cwd, encoding: 'utf8' });
    if (status !== 0) throw new Error(stderr || stdout);
  }
}
