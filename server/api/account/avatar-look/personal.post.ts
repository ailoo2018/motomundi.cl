import { getDomainId } from "@/server/ailoo-domain.js"

/** "Mi look": the customer's photo (multipart "image" + "gender") becomes their own avatar. Can take up to a minute. */
export default defineEventHandler(async event => {
  const config = useRuntimeConfig()
  const parts = await readMultipartFormData(event)
  const file = parts?.find(p => p.name === 'image' && p.filename)
  const gender = parts?.find(p => p.name === 'gender')?.data?.toString()

  if (!file)
    throw createError({ statusCode: 400, message: 'No llegó ninguna foto' })

  const formData = new FormData()

  formData.append('gender', gender || 'male')
  formData.append('image', new Blob([file.data], { type: file.type }), file.filename)

  try {
    return await $fetch(`${config.public.w3BaseUrl}/${getDomainId()}/account/avatar-look/personal`, {
      method: 'POST',
      body: formData,
      headers: { Authorization: `Bearer ${getCookie(event, "accessToken")}` },
      timeout: 200_000,
    })
  } catch (error: any) {
    console.error('Error in account/avatar-look/personal', error?.message)
    throw createError({
      statusCode: error?.statusCode || 500,
      data: { code: error?.data?.code },
      message: error?.data?.message || 'No pudimos crear tu avatar. Inténtalo de nuevo.',
    })
  }
})
