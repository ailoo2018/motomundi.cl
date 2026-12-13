import { getDomainId } from "@/server/ailoo-domain.js"

/** "Mi look": photo of a gear item uploaded by the customer (multipart field "image"). */
export default defineEventHandler(async event => {
  const config = useRuntimeConfig()
  const parts = await readMultipartFormData(event)
  const file = parts?.find(p => p.name === 'image' && p.filename)

  if (!file)
    throw createError({ statusCode: 400, message: 'No llegó ninguna imagen' })

  const formData = new FormData()

  formData.append('image', new Blob([file.data], { type: file.type }), file.filename)

  try {
    return await $fetch(`${config.public.w3BaseUrl}/${getDomainId()}/account/avatar-look/upload`, {
      method: 'POST',
      body: formData,
      headers: { Authorization: `Bearer ${getCookie(event, "accessToken")}` },
    })
  } catch (error: any) {
    console.error('Error in account/avatar-look/upload', error?.message)
    throw createError({
      statusCode: error?.statusCode || 500,
      message: error?.data?.message || 'No pudimos subir la imagen',
    })
  }
})
