import { getDomainId } from "@/server/ailoo-domain.js"

/** "Mi look" / Mis looks: the customer's saved looks. */
export default defineEventHandler(async event => {
  const config = useRuntimeConfig()

  try {
    return await $fetch(`${config.public.w3BaseUrl}/${getDomainId()}/account/avatar-look/saved`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${getCookie(event, "accessToken")}` },
    })
  } catch (error: any) {
    console.error('Error in account/avatar-look/saved', error?.message)
    throw createError({
      statusCode: error?.statusCode || 500,
      message: error?.data?.message || 'No pudimos cargar tus looks',
    })
  }
})
