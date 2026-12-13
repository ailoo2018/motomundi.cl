<script setup lang="ts">
import CameraCapture from "@/views/pages/account/look/camera-capture.vue"
import BodyTypePicker from "@/views/pages/account/look/body-type-picker.vue"
import { getDomainId, getImageUrl } from "@core/utils/formatters"
import { lookPayloadItem, onLookImageError, prepareLookPhoto } from "@/composables/useLookPhoto"

/**
 * "Pruébatelo": the "Mi look" creator on the product page, for Chile only. The customer picks the product's color,
 * dresses their avatar (generic or made from their photo, uploaded or taken with the camera) and the result is
 * saved as a look in "Mis looks" (/account/mi-look). Needs a Motomundi account.
 * Shown only for products the avatar can wear (helmet, jacket, gloves, pants, boots).
 */
const props = defineProps<{
  product: any
  /** Color selected on the page (feature id), so the try-on starts on it */
  colorId?: number | null
}>()

type Gender = 'male' | 'female'

interface LookState {
  gender: Gender
  /** generate: the look as saved in "Mis looks" */
  savedLook?: { id: number, name: string } | null
  bodyType?: string | null
  items: Record<string, any>
  imageUrl: string | null
  baseImageUrl: string | null
  dailyLimit: number
  remainingToday: number
}

const route = useRoute()
const { selectedCountry } = useCountryDetection()
const userId = useCookie('user_id')
const isLoggedIn = computed(() => Number(userId.value) > 0)

// ------------------------------------------------------------ can this product be tried on?
const slot = ref<string | null>(null)
const slotLabel = ref('')

onMounted(async () => {
  if (selectedCountry.value !== 'CL' || !props.product?.id)
    return
  try {
    const rs = await $fetch<{ slot: string | null, label: string | null }>(`/api/look-tryon/${props.product.id}`)

    slot.value = rs.slot
    slotLabel.value = rs.label || ''
  } catch {
    slot.value = null
  }
})

const visible = computed(() => selectedCountry.value === 'CL' && Boolean(slot.value))

// ------------------------------------------------------------ colors of the product
interface Variant { colorId: number, colorName: string, image: string, thumbnailUrl: string }

const variants = computed<Variant[]>(() => {
  const seen = new Set<number>()
  const list: Variant[] = []
  for (const img of props.product?.images || []) {
    const colorId = Number(img?.colorId) || 0
    if (!(colorId > 0) || !img?.image || seen.has(colorId))
      continue
    seen.add(colorId)

    const f = (props.product?.features || []).find((x: any) => x?.id === colorId)

    list.push({ colorId, colorName: String(f?.name || f?.description || '').trim(), image: img.image, thumbnailUrl: getImageUrl(img.image, 150, getDomainId()) })
  }

  return list
})

const chosenColorId = ref<number | null>(null)
const chosenVariant = computed(() => variants.value.find(v => v.colorId === chosenColorId.value) || null)
const productImage = computed(() => chosenVariant.value?.image || props.product?.image)
const productTitle = computed(() => [props.product?.brand?.name, props.product?.name, chosenVariant.value?.colorName].filter(Boolean).join(' '))

// ------------------------------------------------------------ dialog
const open = ref(false)
const look = ref<LookState | null>(null)
const loadingLook = ref(false)
const gender = ref<Gender>('male')
const combine = ref(true)
const error = ref('')
const resultUrl = ref<string | null>(null)
const savedName = ref('')
const saveError = ref('')

const otherItems = computed(() => Object.entries(look.value?.items || {}).filter(([s]) => s !== slot.value))
const bodyType = ref<string | null>(null)
const preview = computed(() => resultUrl.value || look.value?.baseImageUrl
  || `/api/account/avatar-look/base/${gender.value}${bodyType.value ? `?body=${bodyType.value}` : ''}`)

const openTryOn = async () => {
  open.value = true
  error.value = ''
  resultUrl.value = null
  savedName.value = ''
  saveError.value = ''
  chosenColorId.value = variants.value.some(v => v.colorId === props.colorId) ? props.colorId! : (variants.value[0]?.colorId ?? null)
  if (!isLoggedIn.value)
    return
  loadingLook.value = true
  try {
    look.value = await $fetch<LookState>('/api/account/avatar-look')
    gender.value = look.value.gender
    bodyType.value = look.value.bodyType ?? null
  } catch (e: any) {
    error.value = e?.data?.message || 'No pudimos cargar tu avatar.'
  } finally {
    loadingLook.value = false
  }
}

const loginUrl = computed(() => `/login?redirect=${encodeURIComponent(route.fullPath)}`)

// ------------------------------------------------------------ own avatar: photo uploaded or taken with the camera
const photoInput = ref<HTMLInputElement>()
const cameraOpen = ref(false)
const creatingAvatar = ref(false)

const usePhoto = async (file: Blob) => {
  error.value = ''
  creatingAvatar.value = true
  resultUrl.value = null
  try {
    let blob: Blob
    try {
      blob = await prepareLookPhoto(file)
    } catch {
      error.value = 'No pudimos leer esa foto. Usa una foto JPG o PNG.'

      return
    }

    const form = new FormData()

    form.append('gender', gender.value)
    form.append('image', blob, 'foto.jpg')
    look.value = await $fetch<LookState>('/api/account/avatar-look/personal', { method: 'POST', body: form, timeout: 200_000 })
  } catch (e: any) {
    error.value = e?.data?.message || 'No pudimos crear tu avatar. Inténtalo de nuevo.'
  } finally {
    creatingAvatar.value = false
  }
}

const onPhotoFile = (ev: Event) => {
  const file = (ev.target as HTMLInputElement).files?.[0]
  if (file)
    usePhoto(file)
  if (photoInput.value)
    photoInput.value.value = ''
}

const useGeneric = async () => {
  error.value = ''
  try {
    look.value = await $fetch<LookState>('/api/account/avatar-look/personal', { method: 'DELETE' })
    resultUrl.value = null
  } catch (e: any) {
    error.value = e?.data?.message || 'No pudimos volver al avatar genérico.'
  }
}

// ------------------------------------------------------------ try it on and save it as a look
const trying = ref(false)

const tryOn = async () => {
  if (!slot.value)
    return
  trying.value = true
  error.value = ''
  saveError.value = ''
  savedName.value = ''
  try {
    const items: Record<string, any> = {}
    if (combine.value) {
      for (const [s, item] of otherItems.value)
        items[s] = lookPayloadItem(item)
    }
    items[slot.value] = { source: 'catalog', productId: props.product.id, image: productImage.value }

    const rs = await $fetch<LookState>('/api/account/avatar-look/generate', {
      method: 'POST',
      // Everything made here is saved as a new look in "Mis looks", named after the product
      body: { gender: gender.value, bodyType: bodyType.value, items, savedLookId: null, lookName: productTitle.value.slice(0, 60) || 'Mi look' },
      timeout: 200_000,
    })

    look.value = { ...(look.value as LookState), ...rs }
    resultUrl.value = rs.imageUrl
    if (rs.savedLook)
      savedName.value = rs.savedLook.name
    else
      saveError.value = 'No pudimos guardar el look en tu perfil.'
  } catch (e: any) {
    error.value = e?.data?.message || 'No pudimos crear tu look. Inténtalo de nuevo.'
  } finally {
    trying.value = false
  }
}

const busy = computed(() => trying.value || creatingAvatar.value || loadingLook.value)

// ------------------------------------------------------------ full size view, to look at the details
// The pictures are about 1024 px (Gemini 1K): beyond 2.5x they only get blurrier
const ZOOMS = [1, 1.5, 2, 2.5]
const zoomOpen = ref(false)
const zoom = ref(1)
const zoomBox = ref<HTMLElement>()

const openZoom = () => {
  if (busy.value)
    return
  zoom.value = 1
  zoomOpen.value = true
}

/** Zooms keeping the center of what is on screen in the center. */
const setZoom = async (next: number) => {
  const box = zoomBox.value
  const cx = box ? (box.scrollLeft + box.clientWidth / 2) / (box.scrollWidth || 1) : 0.5
  const cy = box ? (box.scrollTop + box.clientHeight / 2) / (box.scrollHeight || 1) : 0.5

  zoom.value = next
  await nextTick()
  if (box) {
    box.scrollLeft = cx * box.scrollWidth - box.clientWidth / 2
    box.scrollTop = cy * box.scrollHeight - box.clientHeight / 2
  }
}

const zoomIn = () => setZoom(ZOOMS.find(z => z > zoom.value) ?? zoom.value)
const zoomOut = () => setZoom([...ZOOMS].reverse().find(z => z < zoom.value) ?? zoom.value)

/** Click on the picture: zoom in on that spot; when fully zoomed, back to the whole picture. */
const zoomAt = async (ev: MouseEvent) => {
  const box = zoomBox.value
  const img = ev.currentTarget as HTMLElement
  if (!box || !img)
    return
  const rect = img.getBoundingClientRect()
  const fx = (ev.clientX - rect.left) / rect.width
  const fy = (ev.clientY - rect.top) / rect.height
  const next = zoom.value >= ZOOMS[ZOOMS.length - 1] ? 1 : ZOOMS.find(z => z > zoom.value)!

  zoom.value = next
  await nextTick()
  box.scrollLeft = fx * box.scrollWidth - box.clientWidth / 2
  box.scrollTop = fy * box.scrollHeight - box.clientHeight / 2
}
</script>

<template>
  <div
    v-if="visible"
    class="try-on"
  >
    <VBtn
      block
      variant="outlined"
      color="#000"
      size="large"
      rounded="0"
      prepend-icon="tabler-sparkles"
      @click="openTryOn"
    >
      Pruébatelo en tu avatar
    </VBtn>

    <VDialog
      v-model="open"
      max-width="980"
      :fullscreen="$vuetify.display.xs"
      scrollable
    >
      <VCard
        rounded="0"
        class="try-on__card"
      >
        <div class="try-on__head">
          <strong>Pruébatelo</strong>
          <VBtn
            icon="tabler-x"
            variant="text"
            size="small"
            aria-label="Cerrar"
            @click="open = false"
          />
        </div>

        <!-- needs an account -->
        <VCardText
          v-if="!isLoggedIn"
          class="try-on__login"
        >
          <VIcon
            icon="tabler-user-circle"
            size="56"
          />
          <h3>Crea tu cuenta para probarte este producto</h3>
          <p>
            Con tu cuenta Motomundi puedes vestir a tu avatar (o a ti mismo, con una foto) con este {{ slotLabel.toLowerCase() }}
            y guardar tus looks en tu perfil para verlos y compartirlos cuando quieras.
          </p>
          <VBtn
            :href="loginUrl"
            color="#d6001c"
            class="text-white"
            rounded="0"
            size="large"
          >
            Inicia sesión o crea tu cuenta
          </VBtn>
        </VCardText>

        <VCardText
          v-else
          class="try-on__body"
        >
          <div class="try-on__preview">
            <button
              type="button"
              class="try-on__preview-btn"
              :aria-label="resultUrl ? 'Ver tu avatar con este producto en grande' : 'Ver tu avatar en grande'"
              :disabled="busy"
              @click="openZoom"
            >
              <img
                :src="preview"
                :alt="resultUrl ? 'Tu avatar con este producto' : 'Tu avatar'"
                @error="onLookImageError"
              >
              <span
                v-if="!busy"
                class="try-on__zoom-hint"
              >
                <VIcon
                  icon="tabler-zoom-in"
                  size="18"
                />
                Ampliar
              </span>
            </button>
            <div
              v-if="busy"
              class="try-on__overlay"
              aria-live="polite"
            >
              <VProgressCircular
                indeterminate
                size="52"
                color="#d6001c"
              />
              <span v-if="trying">Probándote el producto…<br><small>Puede tardar hasta un minuto</small></span>
              <span v-else-if="creatingAvatar">Creando tu avatar con tu foto…<br><small>Puede tardar hasta un minuto</small></span>
            </div>
          </div>

          <div class="try-on__panel">
            <div>
              <span class="try-on__kicker">{{ slotLabel }}</span>
              <h3>{{ productTitle }}</h3>
            </div>

            <!-- color -->
            <div
              v-if="variants.length > 1"
              class="try-on__block"
            >
              <span class="try-on__label">Color{{ chosenVariant?.colorName ? `: ${chosenVariant.colorName}` : '' }}</span>
              <div
                class="try-on__swatches"
                role="group"
                aria-label="Color del producto"
              >
                <button
                  v-for="v in variants"
                  :key="v.colorId"
                  type="button"
                  class="try-on__swatch"
                  :class="{ 'is-active': v.colorId === chosenColorId }"
                  :title="v.colorName"
                  :aria-label="v.colorName || 'Color'"
                  :aria-pressed="v.colorId === chosenColorId"
                  :disabled="busy"
                  @click="chosenColorId = v.colorId; resultUrl = null"
                >
                  <img
                    :src="v.thumbnailUrl"
                    alt=""
                    @error="onLookImageError"
                  >
                </button>
              </div>
            </div>

            <!-- avatar -->
            <div class="try-on__block">
              <span class="try-on__label">{{ look?.baseImageUrl ? 'Tu avatar: tu foto' : 'Tu avatar' }}</span>
              <div class="try-on__row">
                <VBtnToggle
                  v-model="gender"
                  mandatory
                  rounded="0"
                  density="compact"
                  color="#000"
                  :disabled="busy"
                  @update:model-value="resultUrl = null"
                >
                  <VBtn value="male">
                    Hombre
                  </VBtn>
                  <VBtn value="female">
                    Mujer
                  </VBtn>
                </VBtnToggle>
              </div>
              <template v-if="!look?.baseImageUrl">
                <span class="try-on__muted">Tipo de cuerpo</span>
                <BodyTypePicker
                  v-model="bodyType"
                  :gender="gender"
                  :disabled="busy"
                  @update:model-value="resultUrl = null"
                />
              </template>
              <div class="try-on__row">
                <label
                  class="try-on__photo"
                  :class="{ 'is-disabled': busy }"
                >
                  <input
                    ref="photoInput"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/heic"
                    :disabled="busy"
                    @change="onPhotoFile"
                  >
                  <VIcon
                    icon="tabler-upload"
                    size="16"
                  />
                  Subir mi foto
                </label>
                <VBtn
                  variant="outlined"
                  color="#000"
                  rounded="0"
                  size="small"
                  prepend-icon="tabler-camera"
                  :disabled="busy"
                  @click="cameraOpen = true"
                >
                  Tomar foto
                </VBtn>
                <VBtn
                  v-if="look?.baseImageUrl"
                  variant="text"
                  rounded="0"
                  size="small"
                  :disabled="busy"
                  @click="useGeneric"
                >
                  Usar avatar genérico
                </VBtn>
              </div>
              <small class="try-on__muted">Tu foto se usa solo para crear tu avatar; no guardamos la foto original.</small>
            </div>

            <!-- the rest of the current look -->
            <VCheckbox
              v-if="otherItems.length"
              v-model="combine"
              density="compact"
              hide-details
              :disabled="busy"
              :label="`Combinar con lo que ya tiene tu avatar (${otherItems.map(([, i]) => i.title).filter(Boolean).join(', ')})`"
            />

            <VBtn
              color="#d6001c"
              class="text-white"
              rounded="0"
              size="large"
              prepend-icon="tabler-sparkles"
              :loading="trying"
              :disabled="busy || (look?.remainingToday ?? 1) <= 0"
              @click="tryOn"
            >
              {{ resultUrl ? 'Probar de nuevo' : 'Probármelo' }}
            </VBtn>
            <small
              v-if="look"
              class="try-on__muted"
            >
              <template v-if="look.remainingToday > 0">Te quedan {{ look.remainingToday }} de {{ look.dailyLimit }} imágenes hoy.</template>
              <template v-else>Ya creaste {{ look.dailyLimit }} imágenes hoy. Vuelve mañana.</template>
            </small>

            <p
              v-if="error"
              class="try-on__error"
              role="alert"
            >
              {{ error }}
            </p>

            <div
              v-if="resultUrl && (savedName || saveError)"
              class="try-on__saved"
            >
              <p v-if="savedName">
                <VIcon
                  icon="tabler-circle-check"
                  size="18"
                  color="#2c7a22"
                />
                Guardamos este look en tu perfil como “{{ savedName }}”.
              </p>
              <p
                v-else
                class="try-on__error"
              >
                {{ saveError }}
              </p>
              <VBtn
                to="/account/mi-look"
                variant="text"
                rounded="0"
                append-icon="tabler-arrow-right"
              >
                Ver en Mis looks
              </VBtn>
            </div>
          </div>
        </VCardText>
      </VCard>
    </VDialog>

    <!-- full size view -->
    <VDialog
      v-model="zoomOpen"
      fullscreen
      transition="fade-transition"
    >
      <div class="try-on__zoom">
        <div class="try-on__zoom-bar">
          <strong>{{ resultUrl ? productTitle : 'Tu avatar' }}</strong>
          <div class="try-on__zoom-tools">
            <VBtn
              icon="tabler-zoom-out"
              variant="text"
              color="#fff"
              aria-label="Alejar"
              :disabled="zoom <= ZOOMS[0]"
              @click="zoomOut"
            />
            <span class="try-on__zoom-level">{{ Math.round(zoom * 100) }}%</span>
            <VBtn
              icon="tabler-zoom-in"
              variant="text"
              color="#fff"
              aria-label="Acercar"
              :disabled="zoom >= ZOOMS[ZOOMS.length - 1]"
              @click="zoomIn"
            />
            <VBtn
              icon="tabler-x"
              variant="text"
              color="#fff"
              aria-label="Cerrar"
              @click="zoomOpen = false"
            />
          </div>
        </div>
        <div
          ref="zoomBox"
          class="try-on__zoom-box"
        >
          <img
            :src="preview"
            :alt="resultUrl ? 'Tu avatar con este producto' : 'Tu avatar'"
            :style="{ height: `${zoom * 100}%`, cursor: zoom >= ZOOMS[ZOOMS.length - 1] ? 'zoom-out' : 'zoom-in' }"
            @click="zoomAt"
            @error="onLookImageError"
          >
        </div>
        <p class="try-on__zoom-help">
          Toca la imagen para acercar en ese punto y desliza para recorrerla.
        </p>
      </div>
    </VDialog>

    <CameraCapture
      v-model="cameraOpen"
      title="Tómate una foto"
      facing-mode="user"
      hint="De frente, con buena luz y sin otras personas. Mejor si se ve el cuerpo entero."
      @capture="usePhoto"
    />
  </div>
</template>

<style scoped>
.try-on { margin: 12px 0; }

.try-on__head {
  align-items: center;
  display: flex;
  justify-content: space-between;
  padding: 8px 8px 8px 20px;
}

.try-on__head strong,
.try-on h3 {
  color: #0f172a;
  font-family: 'Barlow Condensed', sans-serif;
  font-weight: 700;
}

.try-on__head strong { font-size: 1.6rem; text-transform: uppercase; }
.try-on h3 { font-size: 1.4rem; margin: 0; }

.try-on__login {
  align-items: center;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 32px 24px 40px !important;
  text-align: center;
}

.try-on__login p { color: #475569; margin: 0; max-width: 520px; }

.try-on__body {
  display: grid;
  gap: 24px;
  grid-template-columns: minmax(240px, 1fr) minmax(280px, 1.1fr);
}

.try-on__preview {
  align-self: start;
  aspect-ratio: 3 / 4;
  background: #fff;
  border: 1px solid #e2e8f0;
  position: relative;
}

.try-on__preview-btn {
  background: none;
  border: 0;
  cursor: zoom-in;
  display: block;
  height: 100%;
  padding: 0;
  position: relative;
  width: 100%;
}

.try-on__preview-btn:disabled { cursor: default; }
.try-on__preview-btn:focus-visible { outline: 2px solid #d6001c; outline-offset: 2px; }
.try-on__preview img { height: 100%; object-fit: contain; width: 100%; }

.try-on__zoom-hint {
  align-items: center;
  background: rgba(15, 23, 42, .8);
  bottom: 8px;
  color: #fff;
  display: inline-flex;
  font-size: .8rem;
  font-weight: 600;
  gap: 4px;
  padding: 4px 10px;
  position: absolute;
  right: 8px;
}

.try-on__zoom {
  background: #0f172a;
  display: flex;
  flex-direction: column;
  height: 100%;
}

.try-on__zoom-bar {
  align-items: center;
  color: #fff;
  display: flex;
  gap: 12px;
  justify-content: space-between;
  padding: 6px 8px 6px 16px;
}

.try-on__zoom-bar strong {
  font-family: 'Barlow Condensed', sans-serif;
  font-size: 1.3rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.try-on__zoom-tools { align-items: center; display: flex; flex-shrink: 0; }
.try-on__zoom-level { font-variant-numeric: tabular-nums; min-width: 48px; text-align: center; }

.try-on__zoom-box {
  background: #fff;
  flex: 1;
  overflow: auto;
  text-align: center;
  touch-action: pan-x pan-y pinch-zoom;
}

.try-on__zoom-box img {
  display: inline-block;
  max-width: none;
  object-fit: contain;
}

.try-on__zoom-help {
  color: #cbd5e1;
  font-size: .8rem;
  margin: 0;
  padding: 6px 16px 10px;
  text-align: center;
}

.try-on__overlay {
  align-items: center;
  background: rgba(255, 255, 255, .85);
  display: flex;
  flex-direction: column;
  font-weight: 700;
  gap: 12px;
  inset: 0;
  justify-content: center;
  position: absolute;
  text-align: center;
}

.try-on__overlay small { color: #475569; font-weight: 400; }
.try-on__panel { display: flex; flex-direction: column; gap: 16px; min-width: 0; }
.try-on__block { display: flex; flex-direction: column; gap: 8px; }
.try-on__row { align-items: center; display: flex; flex-wrap: wrap; gap: 8px; }

.try-on__kicker {
  color: #d6001c;
  font-size: .75rem;
  font-weight: 700;
  letter-spacing: .08em;
  text-transform: uppercase;
}

.try-on__label { font-weight: 700; }
.try-on__muted { color: #64748b; }
.try-on__error { color: #b5001a; margin: 0; }

.try-on__swatches { display: flex; flex-wrap: wrap; gap: 6px; }

.try-on__swatch {
  background: #fff;
  border: 1px solid #cbd5e1;
  cursor: pointer;
  height: 48px;
  padding: 2px;
  width: 48px;
}

.try-on__swatch img { height: 100%; object-fit: contain; width: 100%; }
.try-on__swatch.is-active { border: 2px solid #d6001c; padding: 1px; }
.try-on__swatch:focus-visible { outline: 2px solid #0f172a; outline-offset: 2px; }

.try-on__photo {
  align-items: center;
  background: #000;
  color: #fff;
  cursor: pointer;
  display: inline-flex;
  font-size: .85rem;
  font-weight: 600;
  gap: 6px;
  padding: 6px 12px;
  position: relative;
}

.try-on__photo.is-disabled { cursor: default; opacity: .5; }
.try-on__photo:focus-within { outline: 2px solid #d6001c; outline-offset: 2px; }
.try-on__photo input { height: 1px; opacity: 0; position: absolute; width: 1px; }

.try-on__saved {
  background: #f0f7ef;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px;
}

.try-on__saved p { align-items: center; display: flex; gap: 6px; margin: 0; }

@media (max-width: 760px) {
  .try-on__body { grid-template-columns: 1fr; }
  .try-on__preview { margin: 0 auto; max-width: 340px; width: 100%; }
}
</style>
