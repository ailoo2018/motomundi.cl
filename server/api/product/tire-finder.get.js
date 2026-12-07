import { getDomainId } from "../../ailoo-domain"

// Dropdown values for the tire finder shown on tire category lists.
// Returns { enabled, specs: [{ tireSpec, width, aspectRatio, rimSize, total }] }
export default defineEventHandler(async event => {
  const { categoryId } = getQuery(event)
  if (!categoryId)
    return { enabled: false, specs: [] }

  const config = useRuntimeConfig()
  const url = `${config.public.w3BaseUrl}/${getDomainId()}/products/search/tire-finder`

  try {
    return await $fetch(url, { query: { categoryId } })
  } catch (error) {
    console.error('Error in products/tire-finder: ' + url, error)

    // the finder is optional: never break the product list because of it
    return { enabled: false, specs: [] }
  }
})
