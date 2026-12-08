<script setup lang="ts">
import { extractYoutubeId } from "@core/utils/formatters";
import {IconAlertTriangle} from "@tabler/icons-vue";

const props = defineProps({
  product: { type: Object, default: () => null },
  invoiceId: { type: Number, default: 0 },
  productItemId: { type: Number, default: () => null },
  initialRating: { type: Number, default: 0 },
})

const emit = defineEmits(["on-cancel", "on-rated"])

// Form States
const refForm = ref() // Reference to VForm
const title = ref('')
const opinion = ref('')
const youtubeUrl = ref('')
const termsAccepted = ref(false)
const rating = ref(props.initialRating)
const images = ref([])
const isSubmitting = ref(false)
const youtubeThumbnail = ref('')
const error = ref()
const showErrorSnackbar = ref(false)
const isRatingError = ref(false)

// Product-specific questions (review templates, managed in the admin). templateId 0 = none.
const reviewForm = ref<any>(null)
const answers = reactive<Record<number, any>>({})
const profileValues = reactive<Record<number, any>>({})
const missingDimensionId = ref<number | null>(null)

const dimensions = computed(() => reviewForm.value?.dimensions || [])
const profileAttributes = computed(() => reviewForm.value?.profileAttributes || [])
const hasTemplate = computed(() => (reviewForm.value?.templateId || 0) > 0)

const scaleOf = (d: any) => {
  const values = []
  for (let v = d.minValue; v <= d.maxValue; v++) values.push(v)

  return values
}

const isAnswered = (v: any) => v !== null && v !== undefined && v !== '' && !(typeof v === 'string' && !v.trim())

const loadReviewForm = async () => {
  try {
    reviewForm.value = await $fetch('/api/reviews/form', {
      query: { productId: props.product?.id, productItemId: props.productItemId || undefined },
    })
    for (const a of profileAttributes.value) {
      if (a.value)
        profileValues[a.id] = a.typeName === 'Select' ? a.value.optionId : a.value.textValue
    }
  } catch (e) {
    // without the form the classic review still works; the server then skips the questions
    console.error('Could not load the review questions', e)
    reviewForm.value = null
  }
}

onMounted(loadReviewForm)

// Mundipesos this review would earn as it stands. The rating never changes them.
const program = useReviewProgram()

const missingChars = computed(() =>
  Math.max(0, program.value.minCommentLength - (opinion.value || '').replace(/\s+/g, ' ').trim().length))

const earned = computed(() => {
  if (!opinion.value?.trim() || missingChars.value > 0) return 0

  return images.value.length > 0 ? program.value.photoPoints : program.value.commentPoints
})

// Validation Rules
const rules = {
  rating: (v: number) => v > 0 || 'Por favor, selecciona una puntuación',
  terms: (v: boolean) => !!v || 'Debes aceptar los términos y condiciones',
}

// Watchers
watch(youtubeUrl, (val) => {
  const id = extractYoutubeId(val)
  youtubeThumbnail.value = id ? `https://img.youtube.com/vi/${id}/hqdefault.jpg` : ''
})

// Logic
const ratingLabels = ['Muy malo', 'Muy malo', 'Malo', 'Malo', 'Regular', 'Regular', 'Bueno', 'Bueno', '¡Excelente!', '¡Excelente!']
const fileInput = ref(null)

const triggerUpload = () => {
  const el = fileInput.value?.$el || fileInput.value
  const input = el?.querySelector('input')
  if (input) input.click()
}

const MAX_FILE_SIZE = 2 * 1024 * 1024

// Phone photos are usually over the 2 MB limit, so they are reduced here before uploading
const preparePhoto = async (file: File): Promise<File | null> => {
  const isAccepted = ['image/jpeg', 'image/png', 'image/gif'].includes(file.type)
  if (isAccepted && file.size <= MAX_FILE_SIZE) return file

  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')

    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)

    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.85))
    if (!blob || blob.size > MAX_FILE_SIZE) return null

    return new File([blob], `${file.name.replace(/\.[^.]*$/, '')}.jpg`, { type: 'image/jpeg' })
  } catch {
    return null
  }
}

const handleFileChange = async (event: any) => {
  const files = Array.from(event.target.files) as File[]
  event.target.value = ''

  for (const original of files) {
    const file = await preparePhoto(original)

    if (!file)
      error.value = `No pudimos usar la foto "${original.name}". Prueba con una en formato JPG o PNG.`
    else if (images.value.length < 10)
      images.value.push({ file, url: URL.createObjectURL(file) })
  }
}

const removeImage = (index: number) => {
  URL.revokeObjectURL(images.value[index].url)
  images.value.splice(index, 1)
}

const sendProductReviews = async () => {
  // Execute Vuetify Validation
  const { valid, errors } = await refForm.value.validate()

  isRatingError.value = false
  if(!(rating.value > 0)){
    const el = document.getElementById("rating-label")

    if (el) {
      el.scrollIntoView({behavior: 'smooth', block: 'center'})
      el.focus()
    }

    error.value = 'Por favor, selecciona una puntuación'
    showErrorSnackbar.value = true
    isRatingError.value = true
    return;
  }

  if (!valid) {
    const firstErrorId = errors[0]?.id
    const el = document.getElementById(firstErrorId)

    if (el) {
      el.scrollIntoView({behavior: 'smooth', block: 'center'})
      el.focus()
    }

    error.value = "Error de validación: " + errors[0]?.errorMessages
    showErrorSnackbar.value = true
    return
  }


  if (!valid) return

  missingDimensionId.value = null
  const missing = dimensions.value.find((d: any) => d.isRequired && !isAnswered(answers[d.id]))
  if (missing) {
    missingDimensionId.value = missing.id
    document.getElementById(`dim-${missing.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    error.value = `Por favor responde: ${missing.name}`
    showErrorSnackbar.value = true
    return
  }

  isSubmitting.value = true

  try {
    const formData = new FormData()
    if (props.productItemId) formData.append('productItemId', props.productItemId)
    formData.append('productId', props.product.id)
    formData.append('invoiceId', props.invoiceId.toString())
    formData.append('rating', rating.value.toString())
    formData.append('title', title.value)
    formData.append('comment', opinion.value)
    formData.append('videoUrl', youtubeUrl.value)

    if (hasTemplate.value) {
      formData.append('answers', JSON.stringify(dimensions.value
        .filter((d: any) => isAnswered(answers[d.id]))
        .map((d: any) => ({
          dimensionId: d.id,
          optionId: d.typeName === 'Select' ? answers[d.id] : null,
          ratingValue: ['Rating', 'Range', 'Number'].includes(d.typeName) ? Number(answers[d.id]) : null,
          textValue: d.typeName === 'Text' ? answers[d.id] : null,
        }))))
      formData.append('profile', JSON.stringify(profileAttributes.value.map((a: any) => ({
        attributeId: a.id,
        optionId: a.typeName === 'Select' ? (profileValues[a.id] || null) : null,
        textValue: a.typeName === 'Select' ? null : (profileValues[a.id] ?? null),
      }))))
    }

    images.value.forEach((img) => formData.append(`images`, img.file))

    await $fetch('/api/reviews/add', { method: 'POST', body: formData })

    emit("on-rated", { productId: props.product?.id, productItemId: props.productItemId })
  //  navigateTo('/account/reviews-success')
  } catch (e) {
    console.error("Submission failed", e)
    // 400 = the server rejected an answer (for example a required question): show its message
    error.value = e?.statusCode === 400 && e?.data?.message
      ? e.data.message
      : "No pudimos enviar tu opinión. Inténtalo de nuevo."
  } finally {
    isSubmitting.value = false
  }
}
</script>

<template>
  <div class="review-form">
    <VForm
      ref="refForm"
      validate-on="submit"
      @submit.prevent="sendProductReviews"
    >
      <div class="rating-section mb-6">
        <label id="rating-label" class="form-label d-block mb-1">Tu puntuación</label>
        <VRating
          v-model="rating"
          :rules="[rules.rating]"
          half-increments
          color="primary"
          hover
        />
        <div v-if="!(rating > 0) && isRatingError" class="text-error text-caption mt-1">
          {{ rules.rating(rating) }}
        </div>
        <span class="text-caption ms-2" v-if="rating > 0">
          {{ ratingLabels[Math.round(rating * 2) - 1] }}
      </span>
      </div>

      <AppTextField
        v-model="title"
        label="Título de tu reseña (opcional)"
        placeholder="Resume tu experiencia..."
        persistent-placeholder
        counter="80"
        maxlength="80"
        class="mb-4"
      />

      <AppTextarea
        v-model="opinion"
        label="Tu reseña (opcional)"
        placeholder="¿Cómo te quedó la talla? ¿Cómo lo usas? ¿Qué te gustó y qué no?"
        persistent-placeholder
        :counter="program.enabled ? false : 600"
        :hide-details="program.enabled"
        maxlength="600"
        rows="4"
        :class="{ 'mb-4': !program.enabled }"
      />

      <!-- Right under the field, so it stays in view on phones while typing -->
      <div v-if="program.enabled" class="length-hint" :class="{ 'is-done': earned }">
        <div class="length-hint__bar">
          <span :style="{ transform: `scaleX(${1 - missingChars / program.minCommentLength})` }" />
        </div>
        <div class="length-hint__text">
          <span v-if="earned">
            <VIcon icon="tabler-check" size="18" />
            Largo suficiente para sumar mundipesos
          </span>
          <span v-else-if="opinion?.trim()">{{ missingChars === 1 ? 'Falta 1 carácter' : `Faltan ${missingChars} caracteres` }} para sumar mundipesos</span>
          <span v-else>Escribe al menos {{ program.minCommentLength }} caracteres para sumar mundipesos</span>
          <span v-if="opinion?.length >= 500">{{ opinion.length }} / 600</span>
        </div>
      </div>

      <!-- Product-specific questions (review template) -->
      <div v-if="dimensions.length" class="template-questions mb-6">
        <div class="template-questions__title">Cuéntanos más sobre este producto</div>

        <div
          v-for="d in dimensions"
          :id="`dim-${d.id}`"
          :key="d.id"
          class="dimension"
          :class="{ 'has-error': missingDimensionId === d.id && !isAnswered(answers[d.id]) }"
        >
          <label class="form-label d-block mb-1">
            {{ d.name }}<span v-if="d.isRequired" class="text-error"> *</span>
          </label>

          <VRating
            v-if="d.typeName === 'Rating' && d.minValue === 1"
            v-model="answers[d.id]"
            :length="d.maxValue"
            color="primary"
            density="compact"
            hover
          />

          <div v-else-if="d.typeName === 'Rating' || d.typeName === 'Range'" class="meter">
            <div class="meter__steps" role="radiogroup" :aria-label="d.name">
              <button
                v-for="v in scaleOf(d)"
                :key="v"
                type="button"
                role="radio"
                :aria-checked="answers[d.id] === v"
                :aria-label="`${v} de ${d.maxValue}`"
                class="meter__step"
                :class="{ 'is-filled': d.typeName === 'Rating' ? answers[d.id] >= v : answers[d.id] === v }"
                @click="answers[d.id] = answers[d.id] === v ? null : v"
              >
                <span v-if="d.typeName === 'Rating'">{{ v }}</span>
              </button>
            </div>
            <div v-if="d.minLabel || d.maxLabel" class="meter__labels">
              <span>{{ d.minLabel }}</span>
              <span>{{ d.maxLabel }}</span>
            </div>
          </div>

          <VChipGroup
            v-else-if="d.typeName === 'Select'"
            v-model="answers[d.id]"
            selected-class="text-primary"
            column
          >
            <VChip v-for="o in d.options" :key="o.id" :value="o.id" variant="outlined" filter>
              {{ o.label }}
            </VChip>
          </VChipGroup>

          <AppTextarea
            v-else-if="d.typeName === 'Text'"
            v-model="answers[d.id]"
            rows="2"
            maxlength="1000"
            auto-grow
          />

          <AppTextField
            v-else-if="d.typeName === 'Number'"
            v-model="answers[d.id]"
            type="number"
            :min="d.minValue"
            :max="d.maxValue"
            style="max-width: 160px"
          />
        </div>
      </div>

      <!-- About the reviewer: saved to the customer and reused in their next reviews -->
      <div v-if="profileAttributes.length" class="template-questions mb-6">
        <div class="template-questions__title">Sobre ti</div>
        <p class="template-questions__hint">Ayuda a otros a comparar con su caso. Lo guardamos para tus próximas reseñas.</p>
        <VRow>
          <VCol v-for="a in profileAttributes" :key="a.id" cols="12" sm="6">
            <AppSelect
              v-if="a.typeName === 'Select'"
              v-model="profileValues[a.id]"
              :label="a.name"
              :items="a.options"
              item-title="label"
              item-value="id"
              clearable
            />
            <AppTextField
              v-else
              v-model="profileValues[a.id]"
              :label="a.name"
              :type="a.typeName === 'Number' ? 'number' : 'text'"
              maxlength="500"
            />
          </VCol>
        </VRow>
      </div>

      <AppTextField
        v-model="youtubeUrl"
        label="¿Video de YouTube/Instagram?"
        placeholder="https://..."
        prepend-inner-icon="tabler-brand-youtube"
        class="mb-4"
      />

      <!-- YouTube Thumbnail Preview -->
      <div v-if="youtubeThumbnail" class="youtube-thumbnail-preview mt-3 mb-3">
        <div class="thumbnail-wrapper">
          <img
            :src="youtubeThumbnail"
            alt="Vista previa del video"
            class="thumbnail-img"
          />
          <div class="thumbnail-play-icon">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 68 48" width="68" height="48">
              <path d="M66.52 7.74c-.78-2.93-2.49-5.41-5.42-6.19C55.79.13 34 0 34 0S12.21.13 6.9 1.55c-2.93.78-4.63 3.26-5.42 6.19C.06 13.05 0 24 0 24s.06 10.95 1.48 16.26c.78 2.93 2.49 5.41 5.42 6.19C12.21 47.87 34 48 34 48s21.79-.13 27.1-1.55c2.93-.78 4.64-3.26 5.42-6.19C67.94 34.95 68 24 68 24s-.06-10.95-1.48-16.26z" fill="#f00"/>
              <path d="M45 24 27 14v20" fill="#fff"/>
            </svg>
          </div>
        </div>
        <p class="thumbnail-caption">Vista previa del video</p>
      </div>


      <div class="mb-6">
        <label class="form-label">Fotos tuyas del producto (opcional, máx. 10)</label>
        <VFileInput
          ref="fileInput"
          class="d-none"
          accept="image/*"
          multiple
          @change="handleFileChange"
        />
        <VRow class="mt-2">
          <VCol cols="6" md="3" v-for="(img, i) in images" :key="i" class="position-relative">
            <VBtn
              icon="tabler-x"
              size="x-small"
              color="error"
              class="delete-btn"
              @click="removeImage(i)"
            />
            <VImg :src="img.url" cover aspect-ratio="1" class="rounded border" />
          </VCol>
          <VCol v-if="images.length < 10" cols="6" md="3">
            <button type="button" class="upload-placeholder" aria-label="Agregar fotos" @click="triggerUpload">
              <VIcon icon="tabler-camera-plus" size="32" />
            </button>
          </VCol>
        </VRow>
      </div>

      <div v-if="program.enabled" class="earn" aria-live="polite">
        <strong v-if="earned">Con esta opinión puedes sumar {{ formatMundipesos(earned) }} mundipesos.</strong>
        <strong v-else>Agrega un comentario de al menos {{ program.minCommentLength }} caracteres y suma {{ formatMundipesos(program.commentPoints) }} mundipesos.</strong>
        <span v-if="images.length === 0"> Con una foto tuya del producto serían {{ formatMundipesos(program.photoPoints) }}.</span>
        <span v-else-if="!earned"> Con tu foto serían {{ formatMundipesos(program.photoPoints) }}.</span>
        <p>
          Cuenta algo que ayude a otro a decidir: "muy bueno" se publica, pero no suma.
          Es lo mismo con 1 estrella o con 5. Los abonamos cuando aprobemos tu comentario y hayan pasado
          {{ program.returnDays }} días desde tu compra. Máximo {{ program.maxPerOrder }} productos por compra y
          {{ program.maxPerYear }} al año.
          <NuxtLink to="/informacion/mundipesos" target="_blank">Ver condiciones</NuxtLink>
        </p>
      </div>

      <VCheckbox
        v-model="termsAccepted"
        :rules="[rules.terms]"
        class="mb-6"
      >
        <template #label>
          <span class="text-body-2">
            Autorizo a Motomundi SPA a publicar mis opiniones y cedo derechos de imagen...
          </span>
        </template>
      </VCheckbox>

      <div class="d-flex gap-4">
        <VBtn variant="outlined" color="secondary" @click="emit('on-cancel')">
          Cancelar
        </VBtn>
        <VBtn
          type="submit"
          color="primary"
          :loading="isSubmitting"
        >
          Enviar opinión
        </VBtn>
      </div>
    </VForm>
  </div>

  <!-- Error snackbar -->
  <VSnackbar
    v-model="error"
    color="error"
    location="bottom right"
    :timeout="5000"
    rounded="lg"
  >
    <div class="d-flex align-center gap-2">
      <IconAlertTriangle :size="20" />
      <span><strong></strong> {{error}}</span>
    </div>
  </VSnackbar>
</template>

<style scoped>
.length-hint {
  color: #475569;
  font-size: 0.875rem;
  margin: 8px 0 24px;
}
.length-hint__bar {
  background: #e2e8f0;
  height: 4px;
  overflow: hidden;
}
.length-hint__bar span {
  background: #64748b;
  display: block;
  height: 100%;
  transform-origin: left;
  transition: transform 0.15s;
}
.length-hint__text {
  display: flex;
  gap: 12px;
  justify-content: space-between;
  margin-top: 6px;
}
.length-hint.is-done { color: #2c7a22; }
.length-hint.is-done .length-hint__bar span { background: #2c7a22; }
.earn {
  background: #fff;
  border-left: 3px solid #d6001c;
  margin-bottom: 20px;
  padding: 12px 16px;
}
.earn p {
  color: #475569;
  font-size: 0.85rem;
  margin: 6px 0 0;
}
.earn a {
  color: #b5001a;
  text-decoration: underline;
}
.template-questions {
  border-top: 1px solid #e2e8f0;
  padding-top: 16px;
}
.template-questions__title {
  font-weight: 600;
  margin-bottom: 12px;
}
.template-questions__hint {
  color: #475569;
  font-size: 0.85rem;
  margin: -6px 0 12px;
}
.dimension {
  margin-bottom: 16px;
}
.dimension.has-error .form-label {
  color: rgb(var(--v-theme-error));
}
.meter {
  max-width: 360px;
}
.meter__steps {
  display: flex;
  gap: 4px;
}
.meter__step {
  background: #e2e8f0;
  border: 0;
  border-radius: 2px;
  color: #475569;
  cursor: pointer;
  flex: 1;
  font-size: 0.75rem;
  height: 28px;
}
.meter__step.is-filled {
  background: rgb(var(--v-theme-primary));
  color: #fff;
}
.meter__step:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}
.meter__labels {
  color: #475569;
  display: flex;
  font-size: 0.8rem;
  justify-content: space-between;
  margin-top: 4px;
}
.upload-placeholder {
  width: 100%;
  border: 2px dashed #ddd;
  aspect-ratio: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  border-radius: 8px;
}
.delete-btn {
  position: absolute;
  top: -5px;
  right: -5px;
  z-index: 10;
}
</style>
