import { getDomainId } from "@/server/ailoo-domain.js"

/** "Mis looks": public link code of a saved look ({token}), created the first time it is shared. */
export default defineEventHandler(async event => {
  const config = useRuntimeConfig()
  const id = Number(getRouterParam(event, 'id')) || 0

  try {
    return await $fetch(`${config.public.w3BaseUrl}/${getDomainId()}/account/avatar-look/saved/${id}/share`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${getCookie(event, "accessToken")}` },
    })
  } catch (error: any) {
    console.error('Error in account/avatar-look/saved/share', error?.message)
    throw createError({
      statusCode: error?.statusCode || 500,
      message: error?.data?.message || 'No pudimos crear el link para compartir',
    })
  }
})
