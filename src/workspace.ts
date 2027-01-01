import { createHash } from 'node:crypto';
import { mkdir, readFile, realpath, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { DEFAULT_WORKSPACE } from './config.js';

export const sha256 = (data: string | Buffer) => createHash('sha256').update(data).digest('hex');

export interface Upload {
  url: string;
  contentType: string;
  width: number;
  height: number;
  /** Name of the copy, which starts with the hash of the picture. */
  file: string;
}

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
    await this.#createRoot();
    await mkdir(dir, { recursive: true });
    await Promise.all(
      Object.entries(files).map(([name, text]) => writeFile(path.join(dir, name), text, 'utf8')),
    );
  }

  /**
   * Drafts do not belong in the repository of whatever project happens to be open. Any other folder that was
   * there before may be a repository of its own, so nothing is ignored in it.
   */
  async #createRoot() {
    const created = await mkdir(this.root, { recursive: true });
    if (!created && path.basename(this.root) !== DEFAULT_WORKSPACE) return;
    try {
      await writeFile(path.join(this.root, '.gitignore'), '*\n', { flag: 'wx' });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
    }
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
    return change === undefined ? undefined : { change, body };
  }

  readPreview(changeId: string) {
    return readIfExists(path.join(this.changeDir(changeId), 'preview.html'));
  }

  async readResult(changeId: string) {
    return (await readIfExists(path.join(this.changeDir(changeId), 'result.txt')))?.trim();
  }

  /** Confined to the workspace so that article text can never talk a model into publishing another local file. */
  async readInside(file: string): Promise<Buffer> {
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
    return readFile(real);
  }

  /** Inside the workspace, so that a picture from a comment can also go into the article. */
  async saveCommentImage(changeId: string, bytes: Buffer, extension: string) {
    const dir = path.join(this.changeDir(changeId), 'comments');
    const file = path.join(dir, `${sha256(bytes).slice(0, 16)}.${extension}`);
    await mkdir(dir, { recursive: true });
    await writeFile(file, bytes);
    return file;
  }

  /** Keeps a copy of an uploaded picture, because its URL only works for people logged in to Zendesk. */
  async rememberUpload(bytes: Buffer, upload: Omit<Upload, 'file'>, extension: string) {
    const file = `${sha256(bytes)}.${extension}`;
    const dir = path.join(this.root, 'uploads');
    await this.#createRoot();
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, file), bytes);
    const added = { ...upload, file };
    const index = [...(await this.uploads()), added];
    await this.write(dir, { 'index.json': `${JSON.stringify(index, null, 2)}\n` });
    return added;
  }

  async uploads(): Promise<Upload[]> {
    const text = await readIfExists(path.join(this.root, 'uploads', 'index.json'));
    return text === undefined ? [] : (JSON.parse(text) as Upload[]);
  }

  async findUpload(bytes: Buffer) {
    const hash = sha256(bytes);
    return (await this.uploads()).find((u) => u.file.startsWith(`${hash}.`));
  }

  readUpload(upload: Upload): Promise<Buffer> {
    return readFile(path.join(this.root, 'uploads', path.basename(upload.file)));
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
