import { getDomainId } from "@/server/ailoo-domain.js"

/** Mundipesos the signed-in customer can use in the checkout. Guests get loggedIn: false. */
export default defineEventHandler(async event => {
  const config = useRuntimeConfig()
  const accessToken = getCookie(event, "accessToken")

  if (!accessToken || accessToken === "null" || accessToken === "undefined")
    return { loggedIn: false, balance: 0 }

  try {
    const data: any = await $fetch(`${config.public.w3BaseUrl}/${getDomainId()}/checkout/points`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    })

    return { loggedIn: true, ...data }
  } catch (error: any) {
    // An expired session behaves as a guest: the checkout keeps working without mundipesos
    if (error?.statusCode === 401 || error?.statusCode === 403)
      return { loggedIn: false, balance: 0 }

    console.error('Error in checkout/points', error?.message)
    throw createError({
      statusCode: error?.statusCode || 500,
      message: 'No pudimos cargar tus mundipesos',
    })
  }
})
