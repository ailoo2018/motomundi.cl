import { getDomainId } from "@/server/ailoo-domain.js"

/** "Mi look": start over (removes the items and the picture). */
export default defineEventHandler(async event => {
  const config = useRuntimeConfig()

  try {
    return await $fetch(`${config.public.w3BaseUrl}/${getDomainId()}/account/avatar-look`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${getCookie(event, "accessToken")}` },
    })
  } catch (error: any) {
    console.error('Error in account/avatar-look delete', error?.message)
    throw createError({
      statusCode: error?.statusCode || 500,
      message: error?.data?.message || 'No pudimos borrar tu look',
    })
  }
})
