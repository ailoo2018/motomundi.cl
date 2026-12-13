import { getDomainId } from "@/server/ailoo-domain.js"

/** A shared look (public, no login): motomundi.cl/look/<token>. */
export default defineEventHandler(async event => {
  const config = useRuntimeConfig()
  const token = String(getRouterParam(event, 'token') || '')

  try {
    return await $fetch(`${config.public.w3BaseUrl}/${getDomainId()}/avatar-look/shared/${encodeURIComponent(token)}`)
  } catch (error: any) {
    throw createError({
      statusCode: error?.statusCode || 500,
      message: error?.data?.message || 'No pudimos cargar este look',
    })
  }
})
