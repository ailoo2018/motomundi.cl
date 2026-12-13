import { getDomainId } from "@/server/ailoo-domain.js"

/** "Mi look" / Mis looks: renames a saved look ({name}). */
export default defineEventHandler(async event => {
  const config = useRuntimeConfig()
  const id = Number(getRouterParam(event, 'id')) || 0
  const body = await readBody(event)

  try {
    return await $fetch(`${config.public.w3BaseUrl}/${getDomainId()}/account/avatar-look/saved/${id}`, {
      method: 'PUT',
      body,
      headers: { Authorization: `Bearer ${getCookie(event, "accessToken")}` },
    })
  } catch (error: any) {
    console.error('Error in account/avatar-look/saved', error?.message)
    throw createError({
      statusCode: error?.statusCode || 500,
      message: error?.data?.message || 'No pudimos cambiar el nombre',
    })
  }
})
