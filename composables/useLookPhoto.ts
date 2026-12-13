/**
 * "Mi look" helpers shared by /account/mi-look, its gear picker and the product page try-on.
 */

/** Resizes a photo to at most `maxSide` px and re-encodes it as JPEG: smaller uploads and no EXIF data (location). */
export async function prepareLookPhoto(file: Blob, maxSide = 1600): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')

  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)

  const ctx = canvas.getContext('2d')!

  // white instead of black behind transparent PNGs
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()

  return await new Promise((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error('encode'))), 'image/jpeg', 0.9))
}

/** What /api/account/avatar-look/generate expects for an item of the look. */
export function lookPayloadItem(i: any) {
  if (i.source === 'catalog')
    return { source: i.source, productId: i.productId, image: i.image }
  if (i.source === 'upload')
    return { source: i.source, imageId: i.imageId, title: i.title }

  return { source: i.source, url: i.url, thumbnailUrl: i.thumbnailUrl, title: i.title, pageUrl: i.pageUrl }
}
