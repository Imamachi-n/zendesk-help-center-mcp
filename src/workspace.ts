import { createHash } from 'node:crypto';
import { mkdir, readFile, realpath, writeFile } from 'node:fs/promises';
import path from 'node:path';

export const sha256 = (text: string) => createHash('sha256').update(text, 'utf8').digest('hex');

export interface Snapshot {
  title: string;
  body: string;
  updatedAt: string;
}

export class Workspace {
  constructor(readonly root: string) {}

  localeDir(articleId: number, locale: string) {
    return path.join(this.root, 'articles', String(articleId), locale);
  }

  changeDir(changeId: string) {
    return path.join(this.root, 'changes', changeId);
  }

  async write(dir: string, files: Record<string, string>) {
    await mkdir(dir, { recursive: true });
    await Promise.all(
      Object.entries(files).map(([name, text]) => writeFile(path.join(dir, name), text, 'utf8')),
    );
  }

  async saveSnapshot(articleId: number, locale: string, { body, ...meta }: Snapshot) {
    const dir = this.localeDir(articleId, locale);
    await this.write(dir, {
      'current.html': body,
      'meta.json': `${JSON.stringify({ ...meta, bodySha256: sha256(body) }, null, 2)}\n`,
    });
    return dir;
  }

  async snapshotMeta(articleId: number, locale: string) {
    const file = path.join(this.localeDir(articleId, locale), 'meta.json');
    const text = await readIfExists(file);
    return text === undefined
      ? undefined
      : (JSON.parse(text) as { title: string; bodySha256: string });
  }

  async readChange(changeId: string) {
    const dir = this.changeDir(changeId);
    const [change, body] = await Promise.all([
      readIfExists(path.join(dir, 'change.json')),
      readIfExists(path.join(dir, 'after.html')),
    ]);
    return change === undefined || body === undefined ? undefined : { change, body };
  }

  async readResult(changeId: string) {
    return (await readIfExists(path.join(this.changeDir(changeId), 'result.txt')))?.trim();
  }

  /** Confined to the workspace so that article text can never talk a model into publishing another local file. */
  async readInside(file: string): Promise<string> {
    const resolved = path.resolve(this.root, file);
    let real: string;
    let root: string;
    try {
      [real, root] = await Promise.all([realpath(resolved), realpath(this.root)]);
    } catch {
      throw new Error(`File not found: ${resolved}`);
    }
    const relative = path.relative(root, real);
    if (!relative || relative.split(path.sep)[0] === '..' || path.isAbsolute(relative)) {
      throw new Error(`${resolved} is outside the workspace ${root}`);
    }
    return readFile(real, 'utf8');
  }
}

async function readIfExists(file: string): Promise<string | undefined> {
  try {
    return await readFile(file, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw error;
  }
}
