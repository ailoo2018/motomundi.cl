import { getDomainId } from "@/server/ailoo-domain.js"

export default defineEventHandler(async () => {
  const config = useRuntimeConfig()

  return await $fetch(`${config.public.w3BaseUrl}/${getDomainId()}/reviews/points-program`)
})
