<script setup lang="ts">
interface Movement {
  id: number
  date: string
  amount: number
  type: string
  title: string
}

definePageMeta({
  alias: '/cuenta/mundipesos',
  layout: 'account',
  middleware: 'auth', // Must match the filename (auth.ts)
})

useHead({ title: 'Mis mundipesos' })

const { data, error, refresh, pending } = await useFetch<{ balance: number, movements: Movement[], hasMore: boolean }>(
  '/api/account/points',
  { key: 'account-points' },
)

const program = useReviewProgram()
const olderMovements = ref<Movement[]>([])
const olderHasMore = ref<boolean | null>(null)
const loadingMore = ref(false)
const loadMoreError = ref(false)

const movements = computed(() => [...(data.value?.movements || []), ...olderMovements.value])
const hasMore = computed(() => olderHasMore.value ?? data.value?.hasMore ?? false)

const loadMore = async () => {
  loadingMore.value = true
  loadMoreError.value = false
  try {
    const page = await $fetch<{ movements: Movement[], hasMore: boolean }>('/api/account/points', {
      query: { beforeId: movements.value.at(-1)?.id },
    })

    olderMovements.value.push(...page.movements)
    olderHasMore.value = page.hasMore
  } catch {
    loadMoreError.value = true
  } finally {
    loadingMore.value = false
  }
}

const icons: Record<string, string> = {
  PURCHASE: 'tabler-receipt',
  REDEEM: 'tabler-building-store',
  RETURN: 'tabler-arrow-back-up',
  REFUND: 'tabler-arrow-back-up',
  REVIEW: 'tabler-star',
  REFERRAL: 'tabler-users',
  ANSWER: 'tabler-message-reply',
}

const formatDay = (isoDate: string) => isoDate?.split('-').reverse().join('-')
const formatAmount = (n: number) => (n > 0 ? '+' : '−') + formatMundipesos(Math.abs(n))
</script>

<template>
  <div class="mundipesos">
    <h1>Mis mundipesos</h1>

    <div
      v-if="error"
      class="mundipesos__error"
      role="alert"
    >
      <p>No pudimos cargar tu saldo. Revisa tu conexión e inténtalo de nuevo.</p>
      <VBtn
        rounded="0"
        color="#000"
        :loading="pending"
        @click="refresh()"
      >
        Reintentar
      </VBtn>
    </div>

    <template v-else>
      <section class="mundipesos__balance">
        <span>Tu saldo</span>
        <strong>{{ formatMundipesos(data?.balance || 0) }}</strong>
        <span>mundipesos para usar en nuestras tiendas. 1 mundipeso = $1</span>
      </section>

      <section class="mundipesos__movements">
        <h2>Movimientos</h2>

        <p
          v-if="movements.length === 0"
          class="mundipesos__empty"
        >
          Aún no tienes movimientos. Sumarás mundipesos con tu próxima compra con boleta.
        </p>

        <ul v-else>
          <li
            v-for="m in movements"
            :key="m.id"
          >
            <VIcon
              :icon="icons[m.type] || 'tabler-coin'"
              size="22"
            />
            <div>
              <span class="mundipesos__title">{{ m.title }}</span>
              <span class="mundipesos__date">{{ formatDay(m.date) }}</span>
            </div>
            <strong :class="{ 'is-credit': m.amount > 0 }">{{ formatAmount(m.amount) }}</strong>
          </li>
        </ul>

        <p
          v-if="loadMoreError"
          class="mundipesos__load-error"
          role="alert"
        >
          No pudimos cargar más movimientos. Inténtalo de nuevo.
        </p>
        <VBtn
          v-if="hasMore"
          variant="outlined"
          color="#000"
          rounded="0"
          :loading="loadingMore"
          @click="loadMore"
        >
          Ver más movimientos
        </VBtn>
      </section>
    </template>

    <MundipesosGuide />

    <p class="mundipesos__more">
      <template v-if="program.emailNotifications">
        Te avisaremos por correo cuando cambie tu saldo.
      </template>
      <NuxtLink to="/informacion/mundipesos">
        Ver condiciones y preguntas frecuentes
      </NuxtLink>
    </p>
  </div>
</template>

<style scoped>
.mundipesos {
  color: #1e293b;
  display: grid;
  gap: 32px;
  max-width: 820px;
  padding: 16px 12px 48px;
}

.mundipesos h1,
.mundipesos h2 {
  color: #0f172a;
  font-family: 'Barlow Condensed', sans-serif;
  font-weight: 700;
  margin: 0;
}

.mundipesos h1 { font-size: 2rem; }
.mundipesos h2 { font-size: 1.5rem; }

.mundipesos__balance {
  background: #d6001c;
  color: #fff;
  display: grid;
  padding: 22px 24px;
}

.mundipesos__balance strong {
  font-family: 'Barlow Condensed', sans-serif;
  font-size: 3.5rem;
  line-height: 1.1;
}

.mundipesos__movements ul {
  list-style: none;
  margin: 8px 0 16px;
  padding: 0;
}

.mundipesos__movements li {
  align-items: center;
  border-bottom: 1px solid #e2e8f0;
  display: flex;
  gap: 14px;
  padding: 14px 0;
}

.mundipesos__movements li > div {
  flex: 1;
  min-width: 0;
}

.mundipesos__title {
  display: block;
  overflow-wrap: anywhere;
}

.mundipesos__date {
  color: #64748b;
  font-size: .85rem;
}

.mundipesos__movements li strong {
  font-size: 1.1rem;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.mundipesos__movements li strong.is-credit { color: #2c7a22; }
.mundipesos__movements .v-icon { color: #64748b; }
.mundipesos__empty { color: #475569; margin: 12px 0 0; }
.mundipesos__load-error { color: #b5001a; }
.mundipesos__error { display: grid; gap: 12px; justify-items: start; }
.mundipesos__error p,
.mundipesos__more { margin: 0; }
.mundipesos__more { color: #475569; }

.mundipesos__more a {
  color: #b5001a;
  font-weight: 600;
  text-decoration: underline;
}
</style>
