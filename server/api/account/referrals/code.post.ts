import { getDomainId } from "@/server/ailoo-domain.js"

/** Creates the customer's personal referral code (the same one on every call). */
export default defineEventHandler(async event => {
  const config = useRuntimeConfig()

  try {
    return await $fetch(`${config.public.w3BaseUrl}/${getDomainId()}/account/referrals/code`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${getCookie(event, "accessToken")}` },
    })
  } catch (error: any) {
    console.error('Error in account/referrals/code', error?.message)
    throw createError({
      statusCode: error?.statusCode || 500,
      // The backend explains why a customer cannot invite (no purchases yet, staff account...)
      message: error?.data?.message || 'No pudimos crear tu código. Inténtalo de nuevo.',
    })
  }
})
