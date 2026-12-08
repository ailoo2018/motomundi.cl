import { getDomainId } from "@/server/ailoo-domain.js"

// Product-specific questions of the review form (review templates), with the customer's saved profile values.
export default defineEventHandler(async event => {
  const config = useRuntimeConfig()
  const token = getCookie(event, "accessToken")
  const { productId, productItemId } = getQuery(event)

  try {
    return await $fetch(`${config.public.w3BaseUrl}/${getDomainId()}/account/reviews/form`, {
      headers: { 'Authorization': `Bearer ${token}` },
      query: { productId, productItemId },
    })
  } catch (error) {
    console.error('Error in reviews/form', error)
    throw createError({
      statusCode: error.statusCode || 500,
      message: error.data?.error || error.message || 'Failed to load the review form',
    })
  }
})
