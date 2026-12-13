import { getDomainId } from "@/server/ailoo-domain.js"

/** Profile completion: percentage and the steps the customer still has to do. */
export default defineEventHandler(async event => {
  const config = useRuntimeConfig()
  const token = getCookie(event, "accessToken")

  if (!token)
    return null

  try {
    return await $fetch(`${config.public.w3BaseUrl}/${getDomainId()}/account/profile/completion`, {
      headers: { Authorization: `Bearer ${token}` },
    })
  } catch (error: any) {
    console.error('Error in account/profile/completion', error?.message)
    throw createError({
      statusCode: error?.statusCode || 500,
      message: error?.data?.message || 'No pudimos calcular el avance de tu perfil',
    })
  }
})
