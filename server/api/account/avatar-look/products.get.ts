import { getDomainId } from "@/server/ailoo-domain.js"

/** "Mi look": catalog products for a slot. ?slot=helmet|jacket|gloves|boots&q=&offset= */
export default defineEventHandler(async event => {
  const config = useRuntimeConfig()
  const { slot, q, offset } = getQuery(event)

  try {
    return await $fetch(`${config.public.w3BaseUrl}/${getDomainId()}/account/avatar-look/products`, {
      headers: { Authorization: `Bearer ${getCookie(event, "accessToken")}` },
      query: { slot, q: q || '', offset: Number(offset) || 0 },
    })
  } catch (error: any) {
    console.error('Error in account/avatar-look/products', error?.message)
    throw createError({
      statusCode: error?.statusCode || 500,
      message: error?.data?.message || 'No pudimos cargar los productos',
    })
  }
})
