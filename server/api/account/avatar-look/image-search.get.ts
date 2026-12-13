import { getDomainId } from "@/server/ailoo-domain.js"

/** "Mi look": web image search. ?q=&page= */
export default defineEventHandler(async event => {
  const config = useRuntimeConfig()
  const { q, page } = getQuery(event)

  try {
    return await $fetch(`${config.public.w3BaseUrl}/${getDomainId()}/account/avatar-look/image-search`, {
      headers: { Authorization: `Bearer ${getCookie(event, "accessToken")}` },
      query: { q, page: Number(page) || 0 },
    })
  } catch (error: any) {
    console.error('Error in account/avatar-look/image-search', error?.message)
    throw createError({
      statusCode: error?.statusCode || 500,
      message: error?.data?.message || 'No pudimos buscar imágenes',
    })
  }
})
