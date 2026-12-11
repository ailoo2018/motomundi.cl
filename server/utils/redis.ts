import Redis from 'ioredis'

// Use an environment variable for the URL to keep it secure
// In Nuxt, you'd add REDIS_URL to your .env file
const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379'

const redis = new Redis(redisUrl, {
  maxRetriesPerRequest: 3, // fallar rapido si Redis no esta, en vez de dejar la peticion colgada
  retryStrategy: times => Math.min(times * 200, 2000),
})

// Sin este listener, un corte de Redis queda como error no manejado del proceso
let lastRedisError = 0
redis.on('error', (err) => {
  const now = Date.now()
  if (now - lastRedisError > 30000) { // no llenar el log en cada reintento
    lastRedisError = now
    console.error('[redis] connection error:', err.message)
  }
})

export default redis
