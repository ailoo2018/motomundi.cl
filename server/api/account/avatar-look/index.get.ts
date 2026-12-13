import { getDomainId } from "@/server/ailoo-domain.js"

/** "Mi look": the customer's saved look (gender, items per slot, generated picture, generations left today). */
export default defineEventHandler(async event => {
  const config = useRuntimeConfig()

  try {
    return await $fetch(`${config.public.w3BaseUrl}/${getDomainId()}/account/avatar-look`, {
      headers: { Authorization: `Bearer ${getCookie(event, "accessToken")}` },
    })
  } catch (error: any) {
    console.error('Error in account/avatar-look', error?.message)
    throw createError({
      statusCode: error?.statusCode || 500,
      message: error?.data?.message || 'No pudimos cargar tu look',
    })
  }
})
