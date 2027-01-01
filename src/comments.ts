import * as z from 'zod/v4';
import { readImage, type ImageFile } from './images.js';

const MAX_INLINE_BYTES = 3.5 * 1024 * 1024;

const Picture = z
  .string()
  .regex(/^data:[^,]*;base64,/)
  .transform((url) => Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));

/** What the preview page sends. Everything except text and images is copied from the article. */
const Batch = z.object({
  comments: z
    .array(
      z
        .object({
          locale: z.string().max(40),
          section: z.string().max(1000),
          paragraph: z.string().max(20_000),
          selected: z.string().max(20_000),
          text: z.string().trim().max(20_000),
          images: z.array(Picture).max(10),
        })
        .refine((c) => c.text || c.images.length, 'A comment needs text or a picture'),
    )
    .min(1)
    .max(100),
});

export interface Comment {
  changeId: string;
  locale: string;
  section: string;
  paragraph: string;
  selected: string;
  text: string;
  images: (ImageFile & { file: string })[];
}

export type SaveImage = (bytes: Buffer, extension: string) => Promise<string>;

/** Rejects the whole batch when a part is unusable, so the page can keep it and say why. */
export async function readComments(
  changeId: string,
  sent: unknown,
  save: SaveImage,
): Promise<Comment[]> {
  const batch = Batch.parse(sent).comments.map((comment) => ({
    ...comment,
    changeId,
    images: comment.images.map((bytes, i) => readImage(bytes, `${i + 1} 枚目の画像`)),
  }));
  return Promise.all(
    batch.map(async (comment) => ({
      ...comment,
      images: await Promise.all(
        comment.images.map(async (image) => ({
          ...image,
          file: await save(image.bytes, image.extension),
        })),
      ),
    })),
  );
}

/** Larger pictures are only given as a file, because a model cannot take them. */
export const fitsInline = (image: ImageFile) => image.bytes.length <= MAX_INLINE_BYTES;

/** Comments between being sent in the browser and being picked up by the AI client. */
export class CommentInbox {
  #unread: Comment[] = [];
  readonly #waiting = new Set<() => void>();

  get listening() {
    return this.#waiting.size > 0;
  }

  hasUnread(changeId: string) {
    return this.#unread.some((c) => c.changeId === changeId);
  }

  add(comments: Comment[]) {
    this.#unread.push(...comments);
    for (const wake of this.#waiting) wake();
  }

  takeSent(): Comment[] {
    return this.#unread.splice(0);
  }

  /** Empty after the timeout. A cancelled call takes nothing, so the next one still gets the comments. */
  async take(timeoutMs: number, signal?: AbortSignal): Promise<Comment[]> {
    if (!this.#unread.length && !signal?.aborted) {
      await new Promise<void>((resolve) => {
        const wake = () => {
          clearTimeout(timer);
          signal?.removeEventListener('abort', wake);
          this.#waiting.delete(wake);
          resolve();
        };
        const timer = setTimeout(wake, timeoutMs);
        signal?.addEventListener('abort', wake);
        this.#waiting.add(wake);
      });
    }
    return signal?.aborted ? [] : this.takeSent();
  }
}
