import { getDomainId } from "@/server/ailoo-domain.js"

/** "Mi look": saves the look and generates its picture (can take up to a minute). */
export default defineEventHandler(async event => {
  const config = useRuntimeConfig()
  const body = await readBody(event)

  try {
    return await $fetch(`${config.public.w3BaseUrl}/${getDomainId()}/account/avatar-look/generate`, {
      method: 'POST',
      body,
      headers: { Authorization: `Bearer ${getCookie(event, "accessToken")}` },
      timeout: 200_000,
    })
  } catch (error: any) {
    console.error('Error in account/avatar-look/generate', error?.message)
    throw createError({
      statusCode: error?.statusCode || 500,
      data: { code: error?.data?.code },
      message: error?.data?.message || 'No pudimos crear tu look. Inténtalo de nuevo.',
    })
  }
})
