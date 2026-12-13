import { getDomainId } from "@/server/ailoo-domain.js"

/** "Mi look" / Mis looks: makes a saved look the current one. */
export default defineEventHandler(async event => {
  const config = useRuntimeConfig()
  const id = Number(getRouterParam(event, 'id')) || 0

  try {
    return await $fetch(`${config.public.w3BaseUrl}/${getDomainId()}/account/avatar-look/saved/${id}/open`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${getCookie(event, "accessToken")}` },
    })
  } catch (error: any) {
    console.error('Error in account/avatar-look/saved', error?.message)
    throw createError({
      statusCode: error?.statusCode || 500,
      message: error?.data?.message || 'No pudimos abrir el look',
    })
  }
})
