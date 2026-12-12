  /* eslint-disable camelcase */
import { getDomainId } from "@/server/ailoo-domain"
import {getReturnUrl, processPayment} from "@/services/gateways/gateway.ts"


export default defineEventHandler(async event => {
  let url = ""

  try {
     const config = useRuntimeConfig()
    const baseUrl = config.public.w3BaseUrl
    const body = await readBody(event)

    // Referral link of a friend (set by /invitacion/<code>). Always taken from the cookie on the
    // server, never from what the browser sends, together with the IP used by the fraud checks.
    const referralCode = getCookie(event, "mm_ref")
    body.referral = referralCode
      ? {
          code: referralCode,
          ip: getRequestIP(event, { xForwardedFor: true }) || null,
          userAgent: getHeader(event, "user-agent") || null,
        }
      : undefined


    url = `${baseUrl}/${getDomainId()}/checkout/create-order`

    // The session lets the backend charge the mundipesos of the signed-in customer
    const accessToken = getCookie(event, "accessToken")
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    if (accessToken && accessToken !== "null" && accessToken !== "undefined")
      headers.Authorization = `Bearer ${accessToken}`

    const order = await $fetch(url, {
      method: 'POST',
      headers,
      body: body,
    })



    const paymentMethodTypeId = body.paymentMethod.gateway
    const referenceId = order.id
    const currency = body.currency || "CLP"

    const amount = currency === "CLP" ? Math.round(order.total) : body.total

    const returnUrl = getReturnUrl(paymentMethodTypeId, "order")

    return await processPayment({
      referenceType: "order",
      paymentMethodId: paymentMethodTypeId,
      referenceId: referenceId,
      amount: amount,
      currency: currency,
      returnUrl: returnUrl,
      country: body.country || "CL",
    })

  } catch (err) {
    // Safely narrow the type
    const error = err instanceof Error ? err : new Error(String(err))
    const tbkData = (err as any)?.data
    const statusCode = (err as any)?.statusCode

    // Keep full details server-side only
    console.error('Payment Error:', {
      message: error.message,
      tbkData,
      statusCode,
      stack: error.stack,
    })

    throw createError({
      statusCode: statusCode ?? 500,
      message: "mmerr:" + ( tbkData?.error || tbkData?.message || error.message || 'Transbank Connection Failed' ),
      // no stack here
    })

  }
})
