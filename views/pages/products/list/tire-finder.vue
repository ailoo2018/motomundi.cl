<script setup lang="ts">
// Tire finder: width / aspect ratio / rim size dropdowns for tire categories
// (Neumáticos, id 10, and its sub categories). Values come from the products
// of the current category; each dropdown only offers values that exist
// together with what is selected in the other two.

interface TireSpec {
  tireSpec: string
  width: number
  aspectRatio: number
  rimSize: number
  total: number
}

const props = defineProps({
  categoryId: {
    type: [String, Number],
    default: null,
  },

  // current filter, legacy format "w{width}a{aspectRatio}r{rimSize}" (parts may be empty)
  modelValue: {
    type: String,
    default: null,
  },
})

const emit = defineEmits<{ (e: 'search', spec: string | null): void }>()

const { data } = await useFetch<{ enabled: boolean; specs: TireSpec[] }>('/api/product/tire-finder', {
  query: { categoryId: computed(() => props.categoryId) },
  key: `tire-finder-${props.categoryId}`,
  default: () => ({ enabled: false, specs: [] }),
})

const specs = computed<TireSpec[]>(() => data.value?.specs ?? [])
const enabled = computed(() => !!data.value?.enabled && specs.value.length > 0)

const width = ref<number | null>(null)
const aspectRatio = ref<number | null>(null)
const rimSize = ref<number | null>(null)

const parseSpec = (value: string | null) => {
  const m = (value ?? '').toLowerCase().match(/^w(\d*)a(\d*)r(\d*|\*)$/)

  return {
    width: m?.[1] ? Number(m[1]) : null,
    aspectRatio: m?.[2] ? Number(m[2]) : null,
    rimSize: m?.[3] && m[3] !== '*' ? Number(m[3]) : null,
  }
}

watch(() => props.modelValue, value => {
  const spec = parseSpec(value)

  width.value = spec.width
  aspectRatio.value = spec.aspectRatio
  rimSize.value = spec.rimSize
}, { immediate: true })

const matches = (s: TireSpec, skip: keyof TireSpec) =>
  (skip === 'width' || width.value == null || s.width === width.value)
  && (skip === 'aspectRatio' || aspectRatio.value == null || s.aspectRatio === aspectRatio.value)
  && (skip === 'rimSize' || rimSize.value == null || s.rimSize === rimSize.value)

const optionsFor = (field: 'width' | 'aspectRatio' | 'rimSize') => {
  const values = new Set<number>()
  for (const s of specs.value) {
    if (matches(s, field))
      values.add(s[field])
  }

  return [...values].sort((a, b) => a - b)
}

const widths = computed(() => optionsFor('width'))
const aspectRatios = computed(() => optionsFor('aspectRatio'))
const rimSizes = computed(() => optionsFor('rimSize'))

// drop a selection that no longer fits the others (e.g. after changing the width)
watch([widths, aspectRatios, rimSizes], () => {
  if (width.value != null && !widths.value.includes(width.value)) width.value = null
  if (aspectRatio.value != null && !aspectRatios.value.includes(aspectRatio.value)) aspectRatio.value = null
  if (rimSize.value != null && !rimSizes.value.includes(rimSize.value)) rimSize.value = null
})

const hasSelection = computed(() => width.value != null || aspectRatio.value != null || rimSize.value != null)

const search = () => {
  if (!hasSelection.value)
    return clear()

  emit('search', `w${width.value ?? ''}a${aspectRatio.value ?? ''}r${rimSize.value ?? ''}`)
}

const clear = () => {
  width.value = null
  aspectRatio.value = null
  rimSize.value = null
  emit('search', null)
}
</script>

<template>
  <div
    v-if="enabled"
    class="container tire-finder mb-5"
  >
    <div class="tire-finder__title">
      Buscador de neumáticos
    </div>
    <div class="tire-finder__fields">
      <VSelect
        v-model="width"
        :items="widths"
        label="Ancho"
        placeholder="Ancho"
        rounded="0"
        density="compact"
        hide-details
        clearable
      />
      <span class="tire-finder__sep">/</span>
      <VSelect
        v-model="aspectRatio"
        :items="aspectRatios"
        label="Perfil"
        placeholder="Perfil"
        rounded="0"
        density="compact"
        hide-details
        clearable
      />
      <span class="tire-finder__sep">R</span>
      <VSelect
        v-model="rimSize"
        :items="rimSizes"
        label="Aro"
        placeholder="Aro"
        rounded="0"
        density="compact"
        hide-details
        clearable
      />
      <div class="tire-finder__actions">
        <VBtn
          :rounded="0"
          color="#c74044"
          :disabled="!hasSelection && !modelValue"
          @click="search"
        >
          Buscar
        </VBtn>
        <VBtn
          v-if="modelValue"
          :rounded="0"
          variant="text"
          @click="clear"
        >
          Limpiar
        </VBtn>
      </div>
    </div>
  </div>
</template>

<style scoped>
.container {
  inline-size: 95%;
  margin-block: 0;
  margin-inline: auto;
  max-inline-size: 1280px;
}

.tire-finder {
  border: 1px solid #e0e0e0;
  background: #fafafa;
  padding-block: 12px;
  padding-inline: 16px;
}

.tire-finder__title {
  font-size: 15px;
  font-weight: 900;
  margin-block-end: 10px;
  text-transform: uppercase;
}

.tire-finder__fields {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.tire-finder__fields :deep(.v-select) {
  flex: 1 1 140px;
  max-inline-size: 200px;
  background: #fff;
}

.tire-finder__sep {
  font-size: 18px;
  font-weight: 700;
}

.tire-finder__actions {
  display: flex;
  gap: 8px;
}

@media only screen and (max-width: 600px) {
  .tire-finder__sep {
    display: none;
  }

  .tire-finder__fields :deep(.v-select) {
    flex: 1 1 30%;
    max-inline-size: none;
    min-inline-size: 0;
  }

  .tire-finder__actions {
    inline-size: 100%;
  }

  .tire-finder__actions .v-btn:first-child {
    flex: 1;
  }
}
</style>
