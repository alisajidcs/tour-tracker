export const IMAGE_WIDTHS = {
  thumb: 250,
  card: 960,
  hero: 1280,
} as const

export type ImageWidth = (typeof IMAGE_WIDTHS)[keyof typeof IMAGE_WIDTHS]

const WIKIMEDIA_HOST = 'upload.wikimedia.org'
const RESIZABLE_FILE = /\.(jpe?g|png|webp)$/i
const ORIGINAL_PATH =
  /^\/wikipedia\/([a-z-]+)\/([0-9a-f])\/([0-9a-f]{2})\/([^/]+)$/
const THUMBNAIL_PATH =
  /^\/wikipedia\/([a-z-]+)\/thumb\/([0-9a-f])\/([0-9a-f]{2})\/([^/]+)\/(\d+)px-[^/]+$/

/**
 * Returns a smaller copy of a Wikimedia image so pages do not download
 * multi-megabyte originals. Wikimedia only serves a fixed set of thumbnail
 * widths, so callers must use one of IMAGE_WIDTHS. Any other URL, and any
 * thumbnail that is already small enough, is returned unchanged.
 */
export function resizedImageUrl(src: string, width: ImageWidth) {
  let url: URL
  try {
    url = new URL(src)
  } catch {
    return src
  }
  if (url.protocol !== 'https:' || url.hostname !== WIKIMEDIA_HOST) return src

  const thumbnail = THUMBNAIL_PATH.exec(url.pathname)
  if (thumbnail) {
    const [, project, hashA, hashB, file, currentWidth] = thumbnail
    if (Number(currentWidth) <= width) return src
    url.pathname = `/wikipedia/${project}/thumb/${hashA}/${hashB}/${file}/${width}px-${file}`
    return url.href
  }

  const original = ORIGINAL_PATH.exec(url.pathname)
  if (!original || !RESIZABLE_FILE.test(original[4])) return src
  const [, project, hashA, hashB, file] = original
  url.pathname = `/wikipedia/${project}/thumb/${hashA}/${hashB}/${file}/${width}px-${file}`
  return url.href
}
