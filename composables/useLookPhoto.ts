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

// ------------------------------------------------------------ images missing a size on the CDN

/** /content/products/{domain}/{a}/{bc}/{guid}_{size}.{ext}: our CDN images (products, looks, avatars, uploads). */
const CDN_IMAGE = /\/content\/products\/\d+\/[0-9a-f]\/[0-9a-f]{2}\/([0-9a-f]{32})_(\d+|org)\.(jpe?g|png|webp)/i

const sizeRequests = new Map<string, Promise<unknown>>()

/**
 * `@error` of an <img> of the "Mi look" screens. When the image is one of ours and that size was never created,
 * asks w3 to create it (POST /api/images/sizes, like the product lists do) and loads it again once.
 * Other images (web search results) are hidden instead of showing a broken icon.
 */
export async function onLookImageError(ev: Event) {
  const img = ev.target as HTMLImageElement | null
  if (!img)
    return
  const src = img.currentSrc || img.src
  const m = CDN_IMAGE.exec(src)
  const imageId = m ? `${m[1]}.${m[3]}` : ''

  if (!m || img.dataset.sizeRetried === imageId) {
    // hidden until this <img> loads something else (e.g. another color)
    img.style.visibility = 'hidden'
    img.addEventListener('load', () => { img.style.visibility = '' }, { once: true })

    return
  }
  img.dataset.sizeRetried = imageId
  const size = m[2] === 'org' ? null : Number(m[2])

  // several <img> of the same picture share one request
  let request = sizeRequests.get(imageId)
  if (!request) {
    request = $fetch('/api/images/sizes', {
      method: 'POST',
      body: { imageId, maintainAspectRatio: true, sizes: Array.from(new Set([150, 300, 600, 800, 1024, ...(size ? [size] : [])])) },
    }).catch(() => null)
    sizeRequests.set(imageId, request)
  }
  await request

  // load it again, past any cached 404
  img.src = `${src.split('?')[0]}?v=${Date.now()}`
}

