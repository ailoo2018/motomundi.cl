import { getDomainId } from "../../ailoo-domain"

// Category tabs shown above a product list: sibling categories of categoryId,
// or the categories of the products of collectionId.
// Returns { activeId, parent, tabs: [{ id, name, url, total }] }
export default defineCachedEventHandler(async event => {
  const { categoryId, collectionId } = getQuery(event)
  if (!categoryId && !collectionId)
    return { categoryId: null, activeId: null, parent: null, tabs: [] }

  const config = useRuntimeConfig()
  const url = `${config.public.w3BaseUrl}/${getDomainId()}/categories/tabs`

  try {
    return await $fetch(url, { query: collectionId ? { collectionId } : { categoryId } })
  } catch (error) {
    console.error('Error in categories/tabs: ' + url, error)

    // not cached; the list page shows no tabs when this fails
    throw createError({ statusCode: 502, message: 'Failed to load category tabs' })
  }
}, {
  maxAge: 60 * 60, // 1 hour
  name: 'category-tabs',
  getKey: event => {
    const { categoryId, collectionId } = getQuery(event)

    return collectionId ? `collection-tabs-${collectionId}` : `category-tabs-${categoryId}`
  },
  swr: true,
})
