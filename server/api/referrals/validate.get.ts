import { getDomainId } from "@/server/ailoo-domain.js"

/** Public: whether an invitation code is valid, the referrer's first name and the rules. */
export default defineEventHandler(async event => {
  const config = useRuntimeConfig()
  const { code } = getQuery(event)

  try {
    return await $fetch(`${config.public.w3BaseUrl}/${getDomainId()}/referrals/validate`, {
      query: { code: String(code || '').slice(0, 20) },
    })
  } catch (error: any) {
    console.error('Error in referrals/validate', error?.message)
    return { valid: false }
  }
})
