import { getDomainId } from "@/server/ailoo-domain.js"

/** Referral page of the signed-in customer: code, rules, invited friends and points. */
export default defineEventHandler(async event => {
  const config = useRuntimeConfig()

  try {
    return await $fetch(`${config.public.w3BaseUrl}/${getDomainId()}/account/referrals`, {
      headers: {
        Authorization: `Bearer ${getCookie(event, "accessToken")}`,
        // Lets the backend flag friends who buy from the referrer's own network
        'x-client-ip': getRequestIP(event, { xForwardedFor: true }) || '',
      },
    })
  } catch (error: any) {
    console.error('Error in account/referrals', error?.message)
    throw createError({
      statusCode: error?.statusCode || 500,
      message: 'No pudimos cargar tus invitaciones',
    })
  }
})
