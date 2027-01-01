import { imageSize } from 'image-size';

const MAX_BYTES = 20 * 1024 * 1024;
const TYPES: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
};

export interface ImageFile {
  bytes: Buffer;
  extension: string;
  contentType: string;
  width: number;
  height: number;
}

/** Looks at the content, not the file name, so nothing but a picture can end up in the media library. */
export function readImage(bytes: Buffer, name: string): ImageFile {
  if (bytes.length > MAX_BYTES) throw new Error(`${name} is larger than 20 MB`);
  let size: ReturnType<typeof imageSize> | undefined;
  try {
    size = imageSize(bytes);
  } catch {
    // Reported below, together with the types that are recognized but not allowed.
  }
  const contentType = size?.type && TYPES[size.type];
  if (!size?.type || !contentType) throw new Error(`${name} is not a PNG, JPEG, GIF or WebP image`);
  // Phones store portrait photos sideways and only note the rotation.
  const sideways = (size.orientation ?? 1) >= 5;
  return {
    bytes,
    extension: size.type,
    contentType,
    width: sideways ? size.height : size.width,
    height: sideways ? size.width : size.height,
  };
}
