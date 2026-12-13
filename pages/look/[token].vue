<script setup lang="ts">
import { onLookImageError } from "@/composables/useLookPhoto"
/**
 * Public page of a look shared from "Mis looks" (/account/mi-look): its picture and the products in it,
 * with links to buy the Motomundi ones. No login; nothing about the customer is shown.
 */
interface SharedItem {
  slot: string
  label: string
  source: 'catalog' | 'upload' | 'web'
  title: string
  thumbnailUrl: string | null
  productUrl: string | null
  price: number | null
}

interface SharedLook {
  name: string
  imageUrl: string
  thumbnailUrl: string
  items: SharedItem[]
  createdAt: string
}

const route = useRoute()
const token = String(route.params.token || '')

const { data: look, error } = await useFetch<SharedLook>(`/api/looks/${encodeURIComponent(token)}`, { key: `shared-look-${token}` })

const catalogItems = computed(() => (look.value?.items || []).filter(i => i.source === 'catalog' && i.productUrl))
const otherItems = computed(() => (look.value?.items || []).filter(i => !(i.source === 'catalog' && i.productUrl)))
const total = computed(() => catalogItems.value.reduce((sum, i) => sum + (i.price || 0), 0))

const title = computed(() => (look.value ? `${look.value.name} · Mi look` : 'Look no disponible'))
const description = computed(() => (look.value
  ? `Mira este look de moto: ${look.value.items.map(i => i.title).join(', ')}. Crea el tuyo en Motomundi.`
  : 'Este look no existe o ya no está compartido.'))

useSeoMeta({
  title,
  description,
  ogTitle: title,
  ogDescription: description,
  ogImage: () => look.value?.imageUrl,
  ogType: 'website',
  twitterCard: 'summary_large_image',
  robots: 'noindex, follow',
})
</script>

<template>
  <VContainer class="shared-look">
    <div
      v-if="error || !look"
      class="shared-look__missing"
    >
      <h1>Look no disponible</h1>
      <p>Este look no existe o ya no está compartido.</p>
      <VBtn
        to="/account/mi-look"
        color="#d6001c"
        class="text-white"
        rounded="0"
      >
        Crea tu propio look
      </VBtn>
    </div>

    <div
      v-else
      class="shared-look__grid"
    >
      <div class="shared-look__image">
        <img
          :src="look.imageUrl"
          :alt="look.name"
          @error="onLookImageError"
        >
      </div>

      <div class="shared-look__info">
        <span class="shared-look__kicker">Mi look Motomundi</span>
        <h1>{{ look.name }}</h1>

        <ul v-if="catalogItems.length">
          <li
            v-for="i in catalogItems"
            :key="i.slot"
          >
            <img
              v-if="i.thumbnailUrl"
              :src="i.thumbnailUrl"
              :alt="i.title"
              @error="onLookImageError"
            >
            <div>
              <small>{{ i.label }}</small>
              <a :href="i.productUrl!">{{ i.title }}</a>
            </div>
            <strong>{{ formatMoney(i.price) }}</strong>
          </li>
        </ul>
        <p
          v-if="catalogItems.length > 1"
          class="shared-look__total"
        >
          Total <strong>{{ formatMoney(total) }}</strong>
        </p>

        <ul
          v-if="otherItems.length"
          class="shared-look__others"
        >
          <li
            v-for="i in otherItems"
            :key="i.slot"
          >
            <div>
              <small>{{ i.label }}</small>
              <span>{{ i.title }}</span>
            </div>
          </li>
        </ul>

        <VBtn
          to="/account/mi-look"
          color="#d6001c"
          class="text-white"
          rounded="0"
          size="large"
          prepend-icon="tabler-sparkles"
        >
          Crea tu propio look
        </VBtn>
        <p class="shared-look__note">
          Imagen creada con inteligencia artificial: puede no reflejar con exactitud colores o detalles de los productos.
        </p>
      </div>
    </div>
  </VContainer>
</template>

<style scoped>
.shared-look {
  color: #1e293b;
  padding-bottom: 48px;
  padding-top: 24px;
}

.shared-look h1 {
  color: #0f172a;
  font-family: 'Barlow Condensed', sans-serif;
  font-size: 2.4rem;
  font-weight: 700;
  margin: 0 0 12px;
  text-transform: uppercase;
}

.shared-look__grid {
  align-items: start;
  display: grid;
  gap: 32px;
  grid-template-columns: minmax(280px, 1fr) minmax(280px, 1fr);
}

.shared-look__image {
  aspect-ratio: 3 / 4;
  background: #fff;
  border: 1px solid #e2e8f0;
}

.shared-look__image img {
  height: 100%;
  object-fit: contain;
  width: 100%;
}

.shared-look__kicker {
  color: #d6001c;
  font-size: .8rem;
  font-weight: 700;
  letter-spacing: .08em;
  text-transform: uppercase;
}

.shared-look__info ul {
  list-style: none;
  margin: 0 0 12px;
  padding: 0;
}

.shared-look__info li {
  align-items: center;
  border-bottom: 1px solid #e2e8f0;
  display: flex;
  gap: 14px;
  padding: 12px 0;
}

.shared-look__info li img {
  background: #f5f5f5;
  height: 64px;
  object-fit: contain;
  width: 64px;
}

.shared-look__info li > div {
  display: grid;
  flex: 1;
  min-width: 0;
}

.shared-look__info li small {
  color: #64748b;
  font-size: .75rem;
  text-transform: uppercase;
}

.shared-look__info li a {
  color: #0f172a;
  font-weight: 600;
  text-decoration: underline;
}

.shared-look__info li strong { white-space: nowrap; }
.shared-look__total { font-size: 1.1rem; margin: 0 0 16px; text-align: right; }
.shared-look__total strong { color: #d6001c; font-size: 1.4rem; margin-left: 8px; }
.shared-look__note { color: #64748b; font-size: .8rem; margin: 16px 0 0; }
.shared-look__missing { display: grid; gap: 12px; justify-items: start; padding: 48px 0; }
.shared-look__missing p { margin: 0; }

@media (max-width: 760px) {
  .shared-look__grid { grid-template-columns: 1fr; }
  .shared-look h1 { font-size: 2rem; }
}
</style>
