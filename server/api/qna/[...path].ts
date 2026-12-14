import { getDomainId } from "@/server/ailoo-domain.js"

/**
 * Preguntas y respuestas of the product page -> w3.ailoo.cl /:domainId/qna/... -> qna.ailoo.cl.
 * Only these routes are forwarded. The customer's token (optional: guests can take part), the guest_id cookie
 * (one vote per browser) and the IP (qna's limits) go along.
 *
 * Errors always come back as JSON with a code that says which hop failed:
 *   { statusCode, code, message, service, upstreamStatus?, details? }
 *   code            qna's own code (e.g. qna_unavailable, validation codes) or one of ours:
 *                   w3_unreachable, w3_timeout, w3_bad_response, qna_route_not_found
 *   service         "storefront" | "w3.ailoo.cl" | "qna.ailoo.cl": where the failure happened
 * Note: on IIS the body of a 4xx/5xx is only seen by the client when web.config has
 * <httpErrors existingResponse="PassThrough" />; otherwise IIS replaces it with "The service is unavailable."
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

const TIMEOUT_MS = 20_000

/** Turns a failed $fetch into {status, code, message, service, ...} without leaking tokens, keys or internal URLs. */
function describe(error: any, path: string) {
  const upstreamStatus: number | undefined = error?.response?.status || error?.statusCode
  const qnaError = error?.data?.error

  // w3 answered with qna's error shape {error: {code, message, details}}
  if (upstreamStatus && qnaError?.code) {
    const fromQnaHop = /^qna_/.test(qnaError.code) || upstreamStatus < 500
    return {
      status: upstreamStatus,
      code: qnaError.code,
      message: qnaError.message || 'No pudimos completar la operación.',
      service: fromQnaHop ? 'qna.ailoo.cl' : 'w3.ailoo.cl',
      upstreamStatus,
      details: qnaError.details,
    }
  }

  // w3 answered, but not with qna's error shape (express error page, 404 of an old w3 without the qna routes, proxy page...)
  if (upstreamStatus) {
    if (upstreamStatus === 404)
      return {
        status: 502, code: 'qna_route_not_found', service: 'w3.ailoo.cl', upstreamStatus,
        message: `w3.ailoo.cl no tiene la ruta qna/${path}: probablemente el backend desplegado no incluye el módulo de preguntas.`,
      }
    return {
      status: upstreamStatus >= 500 ? 502 : upstreamStatus,
      code: 'w3_bad_response', service: 'w3.ailoo.cl', upstreamStatus,
      message: `w3.ailoo.cl respondió ${upstreamStatus} ${error?.response?.statusText || ''}`.trim() + ' al pedir las preguntas.',
    }
  }

  // no answer at all
  const cause = error?.cause
  const isTimeout = error?.name === 'TimeoutError' || cause?.name === 'TimeoutError' || /timeout|aborted/i.test(String(error?.message))
  if (isTimeout)
    return {
      status: 504, code: 'w3_timeout', service: 'w3.ailoo.cl',
      message: `w3.ailoo.cl no respondió en ${TIMEOUT_MS / 1000} s.`,
    }
  return {
    status: 502, code: 'w3_unreachable', service: 'w3.ailoo.cl',
    message: 'No se pudo conectar con w3.ailoo.cl' + (cause?.code ? ` (${cause.code}).` : '.'),
  }
}

export default defineEventHandler(async event => {
  const path = String(getRouterParam(event, 'path') || '')
  const method = event.method.toUpperCase()

  if (!ROUTES.some(r => r.method === method && r.pattern.test(path)))
    throw createError({
      statusCode: 404,
      statusMessage: 'Not Found',
      message: `La ruta ${method} /api/qna/${path} no existe.`,
      data: { code: 'route_not_found', service: 'storefront' },
    })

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
      timeout: TIMEOUT_MS,
      retry: 0,
    })
  } catch (error: any) {
    const d = describe(error, path)
    if (d.status >= 500)
      console.error(`[qna] ${method} qna/${path} -> ${d.status} ${d.code} (${d.service}, upstream ${d.upstreamStatus ?? 'none'}): ${error?.message}`)
    if (d.code === 'qna_unavailable' || d.code === 'qna_timeout')
      console.error('[qna] w3.ailoo.cl cannot reach qna.ailoo.cl: check QNA_SERVICE_URL in the w3 environment and the w3 log (qnaClient ...).')

    // the body is what the client sees; the form reads data.code / data.details to show it next to the field
    throw createError({
      statusCode: d.status,
      statusMessage: d.code,
      message: d.message,
      data: { code: d.code, message: d.message, service: d.service, upstreamStatus: d.upstreamStatus, details: d.details },
    })
  }
})
