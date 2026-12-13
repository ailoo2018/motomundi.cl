import { getDomainId } from "@/server/ailoo-domain.js"

/** Removes the customer's profile photo. */
export default defineEventHandler(async event => {
  const config = useRuntimeConfig()

  try {
    return await $fetch(`${config.public.w3BaseUrl}/${getDomainId()}/account/avatar`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${getCookie(event, "accessToken")}` },
    })
  } catch (error: any) {
    console.error('Error in account/avatar delete', error?.message)
    throw createError({
      statusCode: error?.statusCode || 500,
      message: error?.data?.message || 'No pudimos quitar tu foto',
    })
  }
})
