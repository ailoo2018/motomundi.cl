<script setup lang="ts">
// Average answers to the product's review questions (Talla, Forma, Peso...): the "Características" block of the reviews sidebar.
// Escala: slider with a dot at the average; Estrellas: stars; Número: value; Lista: share of each option.
const props = defineProps({
  product: {
    type: Object,
    required: true,
  },
})

const RATING = 0, RANGE = 1, SELECT = 2, NUMBER = 4

const { data } = await useAsyncData(
  `review-dimensions-${props.product.id}`,
  () => $fetch('/api/reviews/dimensions', {
    query: { productId: props.product.id, modelId: props.product.model?.id || 0 },
  }).catch(() => null),
  { server: false },
)

const dimensions = computed(() => (data.value as any)?.dimensions || [])

/** Dot position along the track, 0..100 */
const position = (d: any) => {
  const span = d.maxValue - d.minValue
  if (!(span > 0) || d.average == null)
    return 50
  const p = ((d.average - d.minValue) / span) * 100

  return Math.min(100, Math.max(0, p))
}

const formatNumber = (v: number | null) =>
  v == null ? '' : v.toLocaleString('es-CL', { maximumFractionDigits: 1 })

const answers = (n: number) => n === 1 ? '1 opinión' : `${n} opiniones`
</script>

<template>
  <div
    v-if="dimensions.length"
    class="dimension-averages"
  >
    <h3 class="dimension-title">
      Características
    </h3>

    <div
      v-for="d in dimensions"
      :key="d.id"
      class="dimension"
      :title="answers(d.count)"
    >
      <div class="dimension-name">
        {{ d.name }}
      </div>

      <template v-if="d.type === RANGE">
        <div class="track">
          <span class="track-middle" />
          <span
            class="track-dot"
            :style="{ left: `${position(d)}%` }"
          />
        </div>
        <div class="track-labels">
          <span>{{ d.minLabel }}</span>
          <span>{{ d.maxLabel }}</span>
        </div>
      </template>

      <div
        v-else-if="d.type === RATING"
        class="dimension-rating"
      >
        <VRating
          readonly
          half-increments
          density="compact"
          size="x-small"
          active-color="primary"
          color="#d1d5db"
          :length="d.maxValue || 5"
          :model-value="d.average"
        />
        <span class="dimension-value">{{ formatNumber(d.average) }}</span>
      </div>

      <div
        v-else-if="d.type === NUMBER"
        class="dimension-value"
      >
        {{ formatNumber(d.average) }}
      </div>

      <div
        v-else-if="d.type === SELECT"
        class="dimension-options"
      >
        <div
          v-for="o in d.options"
          :key="o.id"
          class="option"
        >
          <span class="option-label">{{ o.label }}</span>
          <span class="option-track">
            <span
              class="option-fill"
              :style="`width: ${o.percent}%;`"
            />
          </span>
          <span class="option-percent">{{ o.percent }}%</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.dimension-averages {
  padding-top: 16px;
  border-top: 1px solid #e5e7eb;
  margin-top: 8px;
}

.dimension-title {
  margin: 0 0 16px;
  color: #111827;
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
}

.dimension + .dimension {
  margin-top: 16px;
}

.dimension-name {
  margin-bottom: 6px;
  color: #374151;
  font-size: 0.75rem;
  font-weight: 600;
}

.track {
  position: relative;
  height: 8px;
  border-radius: 999px;
  background: #e5e7eb;
}

.track-middle {
  position: absolute;
  top: -1px;
  left: 50%;
  width: 2px;
  height: 10px;
  background: #d1d5db;
  transform: translateX(-50%);
}

.track-dot {
  position: absolute;
  top: 50%;
  width: 14px;
  height: 14px;
  border: 2px solid #fff;
  border-radius: 50%;
  background: rgb(var(--v-theme-primary));
  box-shadow: 0 1px 3px rgba(0, 0, 0, 25%);
  transform: translate(-50%, -50%);
}

.track-labels {
  display: flex;
  justify-content: space-between;
  margin-top: 4px;
  color: #6b7280;
  font-size: 11px;
  font-weight: 500;
}

.dimension-rating {
  display: flex;
  align-items: center;
  gap: 6px;
}

.dimension-value {
  color: #111827;
  font-size: 0.8rem;
  font-weight: 700;
}

.option {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
  font-size: 0.75rem;
}

.option-label {
  overflow: hidden;
  flex: 0 0 38%;
  color: #374151;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.option-track {
  overflow: hidden;
  height: 6px;
  flex: 1;
  border-radius: 999px;
  background: #f3f4f6;
}

.option-fill {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: #111827;
}

.option-percent {
  flex: 0 0 34px;
  color: #6b7280;
  font-weight: 600;
  text-align: right;
}
</style>
