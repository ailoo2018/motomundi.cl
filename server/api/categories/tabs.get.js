import { getDomainId } from "../../ailoo-domain"

// Category tabs shown above a product list (sibling categories of categoryId).
// Returns { categoryId, activeId, parent, tabs: [{ id, name, url, total }] }
export default defineCachedEventHandler(async event => {
  const { categoryId } = getQuery(event)
  if (!categoryId)
    return { categoryId: null, activeId: null, parent: null, tabs: [] }

  const config = useRuntimeConfig()
  const url = `${config.public.w3BaseUrl}/${getDomainId()}/categories/tabs`

  try {
    return await $fetch(url, { query: { categoryId } })
  } catch (error) {
    console.error('Error in categories/tabs: ' + url, error)

    // not cached; the list page shows no tabs when this fails
    throw createError({ statusCode: 502, message: 'Failed to load category tabs' })
  }
}, {
  maxAge: 60 * 60, // 1 hour
  name: 'category-tabs',
  getKey: event => `category-tabs-${getQuery(event).categoryId}`,
  swr: true,
})
