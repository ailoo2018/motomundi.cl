import { getDomainId } from "@/server/ailoo-domain.js"

/** Product page: can this product be tried on the "Mi look" avatar? {slot, label}; slot null = no. Public. */
export default defineEventHandler(async event => {
  const config = useRuntimeConfig()
  const id = Number(getRouterParam(event, 'id')) || 0

  try {
    return await $fetch(`${config.public.w3BaseUrl}/${getDomainId()}/avatar-look/product/${id}`)
  } catch (error: any) {
    console.error('Error in look-tryon', error?.message)

    // the page just hides the button
    return { slot: null, label: null }
  }
})
