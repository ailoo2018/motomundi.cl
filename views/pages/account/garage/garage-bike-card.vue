<script setup lang="ts">
import { IconArrowRight, IconMotorbike, IconRefresh, IconTrash } from '@tabler/icons-vue'

interface Named { id: number | string; name: string }
export interface GarageBike {
  manufacturer?: Named
  model?: Named
  year?: Named
}

const props = defineProps<{
  bike: GarageBike
  /** Just added: plays a short highlight */
  highlight?: boolean
  removing?: boolean
}>()

const emit = defineEmits<{ (e: 'remove', bike: GarageBike): void }>()

const ids = computed(() => {
  const b = props.bike

  return [b.manufacturer?.id, b.model?.id, b.year?.id].map(v => Number(v))
})

const hasIds = computed(() => ids.value.every(v => v > 0))

// ─── Picture: loading → (slow: generating) → loaded | failed ─────────────────
const attempt = ref(0)
const state = ref<'loading' | 'loaded' | 'failed'>(hasIds.value ? 'loading' : 'failed')
const slow = ref(false)
let slowTimer: ReturnType<typeof setTimeout> | undefined

const imageUrl = computed(() => {
  if (!hasIds.value)
    return null
  const [brandId, modelId, yearId] = ids.value
  const retry = attempt.value ? `&r=${attempt.value}` : ''

  return `/api/motorcycles/image?brandId=${brandId}&modelId=${modelId}&yearId=${yearId}${retry}`
})

const startTimer = () => {
  clearTimeout(slowTimer)
  slow.value = false
  // A stored picture loads at once; a new bike takes a while to be generated, so say so.
  slowTimer = setTimeout(() => { slow.value = true }, 1200)
}

onMounted(() => { if (state.value === 'loading') startTimer() })
onBeforeUnmount(() => clearTimeout(slowTimer))

const onLoad = () => {
  clearTimeout(slowTimer)
  state.value = 'loaded'
}

const onError = () => {
  clearTimeout(slowTimer)
  state.value = 'failed'
}

const retry = () => {
  attempt.value++
  state.value = 'loading'
  startTimer()
}

// ─── Labels & links ──────────────────────────────────────────────────────────
const title = computed(() => [props.bike.manufacturer?.name, props.bike.model?.name, props.bike.year?.name].filter(Boolean).join(' '))

const shopUrl = computed(() => ({
  path: '/products/list',
  query: {
    bikeManufacturer: props.bike.manufacturer?.id,
    bikeModel: props.bike.model?.id,
    bikeYear: props.bike.year?.id,
  },
}))
</script>

<template>
  <article
    class="garage-bike"
    :class="{ 'garage-bike--new': highlight, 'garage-bike--removing': removing }"
  >
    <div class="garage-bike__media">
      <img
        v-if="imageUrl && state !== 'failed'"
        :key="imageUrl"
        :src="imageUrl"
        :alt="title"
        class="garage-bike__img"
        :class="{ 'is-visible': state === 'loaded' }"
        @load="onLoad"
        @error="onError"
      >

      <div
        v-if="state === 'loading'"
        class="garage-bike__placeholder garage-bike__placeholder--loading"
      >
        <IconMotorbike
          :size="56"
          stroke-width="1.2"
          class="garage-bike__ghost"
        />
        <Transition name="garage-fade">
          <p
            v-if="slow"
            class="garage-bike__status"
          >
            <span class="garage-bike__spinner" />
            Preparando la foto de tu moto…
            <small>La primera vez puede tardar hasta un minuto</small>
          </p>
        </Transition>
      </div>

      <div
        v-else-if="state === 'failed'"
        class="garage-bike__placeholder"
      >
        <IconMotorbike
          :size="56"
          stroke-width="1.2"
          class="garage-bike__ghost"
        />
        <button
          v-if="hasIds"
          type="button"
          class="garage-bike__retry"
          @click="retry"
        >
          <IconRefresh :size="14" />
          Reintentar foto
        </button>
      </div>

      <span
        v-if="bike.year?.name"
        class="garage-bike__year"
      >{{ bike.year.name }}</span>

      <button
        type="button"
        class="garage-bike__remove"
        :aria-label="`Quitar ${title} de mi garaje`"
        :disabled="removing"
        @click="emit('remove', bike)"
      >
        <IconTrash :size="16" />
      </button>
    </div>

    <div class="garage-bike__body">
      <span class="garage-bike__brand">{{ bike.manufacturer?.name }}</span>
      <h3 class="garage-bike__model">
        {{ bike.model?.name }}
      </h3>

      <NuxtLink
        :to="shopUrl"
        class="garage-bike__shop"
      >
        <span>Ver repuestos y accesorios</span>
        <IconArrowRight :size="16" />
      </NuxtLink>
    </div>
  </article>
</template>

<style>
.garage-bike {
  background: #fff;
  border: 1px solid #ececec;
  border-radius: 14px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04), 0 8px 24px rgba(0, 0, 0, 0.05);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  transition: transform 0.2s ease, box-shadow 0.2s ease, opacity 0.2s ease;
}

.garage-bike:hover {
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05), 0 14px 32px rgba(0, 0, 0, 0.09);
  transform: translateY(-2px);
}

.garage-bike--removing {
  opacity: 0.5;
  pointer-events: none;
}

.garage-bike--new {
  animation: garage-bike-in 1.6s ease;
}

@keyframes garage-bike-in {
  0% { box-shadow: 0 0 0 0 rgba(214, 0, 28, 0.5); transform: scale(0.97); }
  25% { box-shadow: 0 0 0 6px rgba(214, 0, 28, 0.25); transform: scale(1); }
  100% { box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04), 0 8px 24px rgba(0, 0, 0, 0.05); }
}

/* Same light grey as the generated studio backdrop, so the picture blends in */
.garage-bike__media {
  aspect-ratio: 4 / 3;
  background: linear-gradient(180deg, #f2f2f2 0%, #fafafa 100%);
  overflow: hidden;
  position: relative;
}

.garage-bike__img {
  height: 100%;
  inset: 0;
  object-fit: cover;
  opacity: 0;
  position: absolute;
  transition: opacity 0.5s ease, transform 0.4s ease;
  width: 100%;
}

.garage-bike__img.is-visible {
  opacity: 1;
}

.garage-bike:hover .garage-bike__img.is-visible {
  transform: scale(1.03);
}

.garage-bike__placeholder {
  align-items: center;
  display: flex;
  flex-direction: column;
  gap: 10px;
  inset: 0;
  justify-content: center;
  padding: 16px;
  position: absolute;
  text-align: center;
}

.garage-bike__placeholder--loading::after {
  animation: garage-shimmer 1.6s infinite;
  background: linear-gradient(100deg, transparent 20%, rgba(255, 255, 255, 0.7) 50%, transparent 80%);
  content: "";
  inset: 0;
  position: absolute;
  transform: translateX(-100%);
}

@keyframes garage-shimmer {
  to { transform: translateX(100%); }
}

.garage-bike__ghost {
  color: #c8c8c8;
}

.garage-bike__status {
  align-items: center;
  color: #4a4a4a;
  display: flex;
  flex-direction: column;
  font-size: 13px;
  font-weight: 600;
  gap: 4px;
  margin: 0;
  position: relative;
  z-index: 1;
}

.garage-bike__status small {
  color: #8a8a8a;
  font-size: 11px;
  font-weight: 500;
}

.garage-bike__spinner {
  animation: garage-spin 0.8s linear infinite;
  border: 2px solid #e0e0e0;
  border-radius: 50%;
  border-top-color: #d6001c;
  height: 18px;
  margin-bottom: 2px;
  width: 18px;
}

@keyframes garage-spin {
  to { transform: rotate(360deg); }
}

.garage-bike__retry {
  align-items: center;
  background: #fff;
  border: 1px solid #e0e0e0;
  border-radius: 100px;
  color: #1a1a1a;
  display: inline-flex;
  font-size: 12px;
  font-weight: 600;
  gap: 6px;
  padding: 6px 12px;
}

.garage-bike__retry:hover {
  border-color: #d6001c;
  color: #d6001c;
}

.garage-bike__year {
  background: #1a1a1a;
  border-radius: 100px;
  color: #fff;
  font-size: 12px;
  font-weight: 700;
  left: 12px;
  letter-spacing: 0.03em;
  padding: 3px 10px;
  position: absolute;
  top: 12px;
}

.garage-bike__remove {
  align-items: center;
  background: rgba(255, 255, 255, 0.92);
  border-radius: 50%;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.12);
  color: #4a4a4a;
  display: flex;
  height: 34px;
  justify-content: center;
  position: absolute;
  right: 10px;
  top: 10px;
  transition: background 0.15s ease, color 0.15s ease;
  width: 34px;
}

.garage-bike__remove:hover {
  background: #d6001c;
  color: #fff;
}

.garage-bike__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  padding: 14px 16px 16px;
}

.garage-bike__brand {
  color: #d6001c;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.garage-bike__model {
  color: #000;
  font-size: 20px;
  font-weight: 800;
  line-height: 1.2;
  margin: 2px 0 14px;
  overflow-wrap: anywhere;
}

.garage-bike__shop {
  align-items: center;
  background: #000;
  color: #fff;
  display: flex;
  font-size: 13px;
  font-weight: 700;
  gap: 8px;
  justify-content: space-between;
  letter-spacing: 0.02em;
  margin-top: auto;
  padding: 11px 14px;
  text-decoration: none;
  transition: background 0.15s ease;
}

.garage-bike__shop:hover {
  background: #d6001c;
}

.garage-bike__shop svg {
  transition: transform 0.15s ease;
}

.garage-bike__shop:hover svg {
  transform: translateX(3px);
}

.garage-fade-enter-active,
.garage-fade-leave-active {
  transition: opacity 0.3s ease;
}

.garage-fade-enter-from,
.garage-fade-leave-to {
  opacity: 0;
}
</style>
