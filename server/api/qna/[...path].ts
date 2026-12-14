import { getDomainId } from "@/server/ailoo-domain.js"

/**
 * Preguntas y respuestas of the product page -> w3.ailoo.cl /:domainId/qna/... -> qna.ailoo.cl.
 * Only these routes are forwarded. The customer's token (optional: guests can take part), the guest_id cookie
 * (one vote per browser) and the IP (qna's limits) go along.
 */
const ROUTES: { method: string, pattern: RegExp }[] = [
  { method: 'GET', pattern: /^program$/ },
  { method: 'GET', pattern: /^products\/\d+\/questions$/ },
  { method: 'POST', pattern: /^questions$/ },
  { method: 'POST', pattern: /^questions\/\d+\/(contact|resend-confirmation|answers)$/ },
  { method: 'POST', pattern: /^votes$/ },
  { method: 'POST', pattern: /^contacts\/confirm$/ },
  { method: 'POST', pattern: /^subscriptions\/unsubscribe$/ },
]

export default defineEventHandler(async event => {
  const path = String(getRouterParam(event, 'path') || '')
  const method = event.method.toUpperCase()

  if (!ROUTES.some(r => r.method === method && r.pattern.test(path)))
    throw createError({ statusCode: 404, message: 'Not found' })

  const config = useRuntimeConfig()
  const token = getCookie(event, 'accessToken')

  const headers: Record<string, string> = {
    'x-visitor-id': getCookie(event, 'guest_id') || '',
    'x-client-ip': getRequestIP(event, { xForwardedFor: true }) || '',
    'x-client-ua': getRequestHeader(event, 'user-agent') || '',
  }
  if (token && token !== 'null' && token !== 'undefined')
    headers.Authorization = `Bearer ${token}`

  try {
    return await $fetch(`${config.public.w3BaseUrl}/${getDomainId()}/qna/${path}`, {
      method: method as 'GET' | 'POST',
      headers,
      query: method === 'GET' ? getQuery(event) : undefined,
      body: method === 'POST' ? await readBody(event) : undefined,
    })
  } catch (error: any) {
    // qna answers {error: {code, message, details}}: pass it on so the form can show it next to the field
    const status = error?.statusCode || error?.response?.status || 500
    if (status >= 500)
      console.error(`Error in qna/${path}`, error?.message)
    throw createError({
      statusCode: status,
      message: error?.data?.error?.message || 'No pudimos completar la operación. Inténtalo de nuevo.',
      data: error?.data?.error || null,
    })
  }
})
