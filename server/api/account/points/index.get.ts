import { getDomainId } from "@/server/ailoo-domain.js"

export default defineEventHandler(async event => {
  const config = useRuntimeConfig()
  const { beforeId } = getQuery(event)

  try {
    return await $fetch(`${config.public.w3BaseUrl}/${getDomainId()}/account/points`, {
      headers: { Authorization: `Bearer ${getCookie(event, "accessToken")}` },
      query: { beforeId: Number(beforeId) || 0 },
    })
  } catch (error: any) {
    console.error('Error in account/points', error?.message)
    throw createError({
      statusCode: error?.statusCode || 500,
      message: 'No pudimos cargar tus mundipesos',
    })
  }
})
