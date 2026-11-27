/** Image checks and upload. v1 is images only: 4 per post, 5 MB each. */

import { readFile, stat } from 'node:fs/promises'
import { basename, resolve } from 'node:path'

import { MAX_ALT_LENGTH, MAX_IMAGE_BYTES, MAX_IMAGES } from './constants.js'
import { XError } from './http.js'

const SIGNATURES = [
  { mime: 'image/png', test: (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 },
  { mime: 'image/jpeg', test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { mime: 'image/gif', test: (b) => b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 },
  {
    mime: 'image/webp',
    test: (b) => b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP'
  }
]

export function sniffImage(buffer) {
  for (const entry of SIGNATURES) {
    if (buffer.length >= 4 && entry.test(buffer)) return entry.mime
  }
  return null
}

/**
 * Validate without touching the network. Relative paths resolve from baseDir.
 * @returns {Promise<{path: string, bytes: number, mime: string, alt: string}[]>}
 */
export async function planMedia(items = [], { baseDir = process.cwd() } = {}) {
  if (!Array.isArray(items)) throw new XError('MEDIA_LIMIT', 'images는 배열이어야 합니다')
  if (items.length > MAX_IMAGES) {
    throw new XError('MEDIA_LIMIT', `X 글에는 사진을 ${MAX_IMAGES}장까지 붙일 수 있습니다 (지금 ${items.length}장)`)
  }
  const planned = []
  for (const item of items) {
    const raw = typeof item?.path === 'string' ? item.path : ''
    if (raw === '') throw new XError('IMAGE_PATH_REQUIRED', '이미지 경로가 비어 있습니다')
    const path = resolve(baseDir, raw)
    let info
    try {
      info = await stat(path)
    } catch {
      throw new XError('IMAGE_READ_FAILED', `이미지를 읽을 수 없습니다: ${raw}`)
    }
    if (!info.isFile()) throw new XError('IMAGE_READ_FAILED', `파일이 아닙니다: ${raw}`)
    if (info.size > MAX_IMAGE_BYTES) {
      throw new XError(
        'IMAGE_TOO_LARGE',
        `이미지는 장당 5MB까지입니다: ${raw} (${(info.size / 1_000_000).toFixed(1)}MB)`
      )
    }
    let head
    try {
      head = (await readFile(path)).subarray(0, 12)
    } catch {
      throw new XError('IMAGE_READ_FAILED', `이미지를 읽을 수 없습니다: ${raw}`)
    }
    const mime = sniffImage(head)
    if (mime === null) {
      throw new XError('IMAGE_TYPE_UNSUPPORTED', `JPG·PNG·GIF·WEBP만 됩니다: ${raw}`)
    }
    const alt = typeof item?.alt === 'string' ? item.alt.trim() : ''
    if (alt.length > MAX_ALT_LENGTH) {
      throw new XError('ALT_TOO_LONG', `대체 텍스트는 ${MAX_ALT_LENGTH}자까지입니다: ${raw}`)
    }
    planned.push({ path, bytes: info.size, mime, alt })
  }
  return planned
}

/**
 * Upload each image, then set alt text when one was given. Returns the media ids
 * in the same order, ready for `media.media_ids`.
 */
export async function uploadImages({ run, items }) {
  const uploaded = []
  for (const item of items) {
    let buffer
    try {
      buffer = await readFile(item.path)
    } catch {
      throw new XError('IMAGE_READ_FAILED', `이미지를 읽을 수 없습니다: ${item.path}`)
    }
    const form = new FormData()
    form.set('media', new Blob([buffer], { type: item.mime }), basename(item.path))
    form.set('media_category', 'tweet_image')
    let result
    try {
      result = await run('mediaUpload', { form })
    } catch (error) {
      throw new XError('MEDIA_UPLOAD_FAILED', `이미지 업로드에 실패했습니다: ${error?.message ?? error}`)
    }
    const mediaId = result?.data?.id
    if (typeof mediaId !== 'string' || mediaId === '') {
      throw new XError('MEDIA_UPLOAD_FAILED', 'X가 media id를 주지 않았습니다')
    }
    if (item.alt !== '') {
      await run('mediaMetadata', {
        body: { id: mediaId, metadata: { alt_text: { text: item.alt } } }
      })
    }
    uploaded.push({ ...item, mediaId })
  }
  return uploaded
}
