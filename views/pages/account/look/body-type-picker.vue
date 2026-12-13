<script setup lang="ts">
/**
 * Body type of the generic "Mi look" avatar: rectangle, triangle, trapezoid, oval, inverted triangle.
 * Each button shows the shape on a simple torso, like the usual body shape charts.
 */
const props = withDefaults(defineProps<{
  gender?: 'male' | 'female'
  disabled?: boolean
}>(), {
  gender: 'male',
  disabled: false,
})

const model = defineModel<string | null>({ default: null })

const OPTIONS = [
  { id: 'rectangle', label: 'Rectángulo', help: 'Hombros, cintura y caderas de ancho parecido' },
  { id: 'triangle', label: 'Triángulo', help: 'Caderas más anchas que los hombros' },
  { id: 'trapezoid', label: 'Trapecio', help: 'Hombros anchos y cintura más angosta, proporcionado' },
  { id: 'oval', label: 'Ovalado', help: 'Abdomen más ancho que hombros y caderas' },
  { id: 'inverted_triangle', label: 'Triángulo invertido', help: 'Hombros y pecho muy anchos, cintura y caderas angostas' },
] as const

const helpFemale: Record<string, string> = {
  triangle: 'Caderas más anchas que hombros y busto',
  trapezoid: 'Hombros y caderas parejos, cintura marcada',
  oval: 'Cintura más ancha que busto y caderas',
  inverted_triangle: 'Hombros y busto más anchos que las caderas',
}

const helpOf = (o: typeof OPTIONS[number]) => (props.gender === 'female' && helpFemale[o.id]) || o.help
</script>

<template>
  <div
    class="body-type"
    role="radiogroup"
    aria-label="Tipo de cuerpo"
  >
    <button
      v-for="o in OPTIONS"
      :key="o.id"
      type="button"
      role="radio"
      class="body-type__option"
      :class="{ 'is-active': model === o.id }"
      :aria-checked="model === o.id"
      :title="helpOf(o)"
      :disabled="disabled"
      @click="model = o.id"
    >
      <svg
        viewBox="0 0 40 52"
        width="36"
        height="46"
        aria-hidden="true"
      >
        <!-- torso -->
        <circle
          cx="20"
          cy="6"
          r="4.5"
          class="body-type__line"
        />
        <path
          d="M14 13 Q20 15 26 13 L33 16 L35 34 M14 13 L7 16 L5 34 M12 22 L12 48 M28 22 L28 48"
          class="body-type__line"
        />
        <!-- shape -->
        <rect
          v-if="o.id === 'rectangle'"
          x="12"
          y="17"
          width="16"
          height="20"
          class="body-type__shape"
        />
        <path
          v-else-if="o.id === 'triangle'"
          d="M20 16 L29 38 L11 38 Z"
          class="body-type__shape"
        />
        <path
          v-else-if="o.id === 'trapezoid'"
          d="M10 17 L30 17 L27 37 L13 37 Z"
          class="body-type__shape"
        />
        <ellipse
          v-else-if="o.id === 'oval'"
          cx="20"
          cy="28"
          rx="9"
          ry="11"
          class="body-type__shape"
        />
        <path
          v-else
          d="M9 17 L31 17 L20 39 Z"
          class="body-type__shape"
        />
      </svg>
      <span>{{ o.label }}</span>
    </button>
  </div>
</template>

<style scoped>
.body-type {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.body-type__option {
  align-items: center;
  background: #fff;
  border: 1px solid #cbd5e1;
  color: #0f172a;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  font-size: .72rem;
  gap: 2px;
  line-height: 1.1;
  min-width: 70px;
  padding: 6px 4px;
  text-align: center;
}

.body-type__option:hover:not(:disabled),
.body-type__option:focus-visible {
  border-color: #0f172a;
  outline: none;
}

.body-type__option.is-active {
  border: 2px solid #d6001c;
  padding: 5px 3px;
}

.body-type__option:disabled {
  cursor: default;
  opacity: .5;
}

.body-type__line {
  fill: none;
  stroke: #64748b;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-width: 1.4;
}

.body-type__shape {
  fill: none;
  stroke: #2e9e2e;
  stroke-linejoin: round;
  stroke-width: 2.2;
}

.body-type__option.is-active .body-type__shape { stroke: #d6001c; }
</style>
