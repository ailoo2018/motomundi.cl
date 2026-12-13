import { getDomainId } from "@/server/ailoo-domain.js"

/** "Mi look": the undressed avatar (white t-shirt, shorts, sandals). /api/account/avatar-look/base/male|female */
export default defineEventHandler(async event => {
  const config = useRuntimeConfig()
  const gender = getRouterParam(event, 'gender')

  if (gender !== 'male' && gender !== 'female')
    throw createError({ statusCode: 400, message: 'gender must be male or female' })

  try {
    const res = await $fetch.raw(`${config.public.w3BaseUrl}/${getDomainId()}/account/avatar-look/base/${gender}`, {
      responseType: 'arrayBuffer',
      timeout: 200_000,
    })

    setHeader(event, 'Content-Type', res.headers.get('content-type') || 'image/png')
    setHeader(event, 'Cache-Control', 'public, max-age=86400')

    return Buffer.from(res._data as ArrayBuffer)
  } catch (error: any) {
    console.error('Error in account/avatar-look/base', error?.message)
    throw createError({ statusCode: error?.statusCode || 502, message: 'Avatar no disponible' })
  }
})
