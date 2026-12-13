import { getDomainId } from "@/server/ailoo-domain.js"

/**
 * Picture of a shared look served from motomundi.cl itself, so the browser can attach it to the phone's share
 * menu (Instagram) or download it: the CDN does not allow reading its images from another site.
 */
export default defineEventHandler(async event => {
  const config = useRuntimeConfig()
  const token = String(getRouterParam(event, 'token') || '')

  try {
    const look: any = await $fetch(`${config.public.w3BaseUrl}/${getDomainId()}/avatar-look/shared/${encodeURIComponent(token)}`)
    const res = await $fetch.raw(look.imageUrl, { responseType: 'arrayBuffer' })
    const type = res.headers.get('content-type') || 'image/jpeg'
    const ext = type.includes('png') ? 'png' : type.includes('webp') ? 'webp' : 'jpg'

    setHeader(event, 'Content-Type', type)
    setHeader(event, 'Cache-Control', 'public, max-age=3600')
    setHeader(event, 'Content-Disposition', `inline; filename="mi-look-motomundi.${ext}"`)

    return Buffer.from(res._data as ArrayBuffer)
  } catch (error: any) {
    throw createError({ statusCode: error?.statusCode || 404, message: 'Imagen no disponible' })
  }
})
