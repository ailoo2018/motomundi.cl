/**
 * Picture of a catalog motorcycle for "Mi garaje": /api/motorcycles/image?brandId=..&modelId=..&yearId=..
 * Served by w3.ailoo.cl from profile.ailoo.cl, which generates it the first time someone picks that bike.
 */
export default defineEventHandler(async event => {
  const config = useRuntimeConfig()
  const query = getQuery(event)
  const ids = [query.brandId, query.modelId, query.yearId].map(v => parseInt(String(v ?? '')))

  if (!ids.every(v => v > 0))
    throw createError({ statusCode: 400, message: 'brandId, modelId y yearId son obligatorios' })

  try {
    const res = await $fetch.raw<ArrayBuffer>(`${config.public.w3BaseUrl}/motorcycles/image/${ids.join('/')}`, {
      responseType: 'arrayBuffer',
      query: query.cachedOnly === '1' ? { cachedOnly: '1' } : undefined,
      // the first request for a bike waits while it is generated
      timeout: 180_000,
    })

    setHeader(event, 'Content-Type', res.headers.get('content-type') || 'image/png')
    setHeader(event, 'Cache-Control', res.headers.get('cache-control') || 'public, max-age=604800')

    return Buffer.from(res._data as ArrayBuffer)
  } catch (error: any) {
    throw createError({
      statusCode: error?.statusCode || error?.response?.status || 502,
      message: 'No pudimos obtener la imagen de esta moto',
    })
  }
})
