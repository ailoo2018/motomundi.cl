import { getDomainId } from "@/server/ailoo-domain.js"

// Average answers to the product's review questions (review templates), for the product page.
export default defineEventHandler(async event => {
  const config = useRuntimeConfig()
  const { productId, modelId } = getQuery(event)

  try {
    return await $fetch(`${config.public.w3BaseUrl}/${getDomainId()}/reviews/dimensions`, {
      query: { productId, modelId: modelId || 0 },
    })
  } catch (error) {
    console.error('Error in reviews/dimensions', error)
    throw createError({
      statusCode: error.statusCode || 500,
      message: error.data?.error || error.message || 'Failed to load the review averages',
    })
  }
})
