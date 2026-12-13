<script setup lang="ts">
import { onLookImageError } from "@/composables/useLookPhoto"
import CameraCapture from "@/views/pages/account/look/camera-capture.vue"

/**
 * "Mi look": picks the item for one slot (helmet, jacket, gloves or boots) from the Motomundi catalog,
 * from a photo the customer uploads, or from a web image search.
 * Emits `select` with a LookItem (see pages/account/mi-look.vue).
 */
interface ColorVariant { colorId: number, colorName: string, image: string, imageUrl: string, thumbnailUrl: string }
interface CatalogProduct {
  id: number
  name: string
  brand: string
  image: string
  imageUrl: string
  url: string
  price: number
  /** One photo per color of the product; empty when its photos have no colors */
  variants: ColorVariant[]
}
interface WebImage { url: string, thumbnailUrl: string, title: string, source: string, pageUrl?: string }

const props = defineProps<{
  slotId: string
  slotLabel: string
}>()

const emit = defineEmits<{ select: [item: any] }>()
const open = defineModel<boolean>({ default: false })

const tab = ref<'catalog' | 'upload' | 'web'>('catalog')

// ------------------------------------------------------------ catalog
const catalogQuery = ref('')
const catalog = ref<CatalogProduct[]>([])
const catalogHasMore = ref(false)
const catalogLoading = ref(false)
const catalogError = ref('')

const loadCatalog = async (append = false) => {
  catalogLoading.value = true
  catalogError.value = ''
  try {
    const rs = await $fetch<{ products: CatalogProduct[], hasMore: boolean }>('/api/account/avatar-look/products', {
      query: { slot: props.slotId, q: catalogQuery.value, offset: append ? catalog.value.length : 0 },
    })

    catalog.value = append ? [...catalog.value, ...rs.products] : rs.products
    catalogHasMore.value = rs.hasMore
  } catch (e: any) {
    catalogError.value = e?.data?.message || 'No pudimos cargar los productos.'
  } finally {
    catalogLoading.value = false
  }
}

// Color shown on each product tile (index in its variants; none = the cover photo)
const chosenVariant = reactive(new Map<number, number>())
const variantOf = (p: CatalogProduct) => (chosenVariant.has(p.id) ? p.variants[chosenVariant.get(p.id)!] : undefined)
const tileImage = (p: CatalogProduct) => variantOf(p)?.imageUrl || p.imageUrl

const pickProduct = (p: CatalogProduct) => {
  const v = variantOf(p)

  emit('select', {
    source: 'catalog',
    productId: p.id,
    image: v?.image || p.image,
    colorName: v?.colorName || undefined,
    thumbnailUrl: v?.thumbnailUrl || p.imageUrl,
    title: [p.brand, p.name, v?.colorName].filter(Boolean).join(' '),
    productUrl: p.url,
    price: p.price,
  })
  open.value = false
}

// ------------------------------------------------------------ upload
const uploading = ref(false)
const uploadError = ref('')
const uploadTitle = ref('')
const fileInput = ref<HTMLInputElement>()

/** Resizes to at most 1600 px and re-encodes as JPEG: smaller uploads, and no EXIF location sent to us. */
const prepareImage = async (file: File): Promise<Blob> => {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')

  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)

  const ctx = canvas.getContext('2d')!

  // white instead of black behind transparent PNGs
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()

  return await new Promise((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error('encode'))), 'image/jpeg', 0.9))
}

const cameraOpen = ref(false)

const onFile = (ev: Event) => {
  const file = (ev.target as HTMLInputElement).files?.[0]
  if (file)
    uploadPhoto(file)
}

/** A product photo, uploaded or taken with the camera. */
const uploadPhoto = async (file: Blob) => {
  uploadError.value = ''
  uploading.value = true
  try {
    let blob: Blob
    try {
      blob = await prepareImage(file)
    } catch {
      uploadError.value = 'No pudimos leer esa imagen. Usa una foto JPG o PNG.'

      return
    }

    const form = new FormData()

    form.append('image', blob, 'producto.jpg')

    const rs = await $fetch<{ imageId: string, thumbnailUrl: string }>('/api/account/avatar-look/upload', { method: 'POST', body: form })

    emit('select', {
      source: 'upload',
      imageId: rs.imageId,
      thumbnailUrl: rs.thumbnailUrl,
      title: uploadTitle.value.trim() || `Mi ${props.slotLabel.toLowerCase()}`,
    })
    uploadTitle.value = ''
    open.value = false
  } catch (e: any) {
    uploadError.value = e?.data?.message || 'No pudimos subir la imagen. Inténtalo de nuevo.'
  } finally {
    uploading.value = false
    if (fileInput.value)
      fileInput.value.value = ''
  }
}

// ------------------------------------------------------------ web search
const webQuery = ref('')
const webResults = ref<WebImage[]>([])
const webPage = ref(0)
const webLoading = ref(false)
const webError = ref('')
const webSearched = ref(false)
const brokenThumbs = reactive(new Set<string>())

const searchWeb = async (more = false) => {
  const q = webQuery.value.trim()
  if (q.length < 2)
    return
  webLoading.value = true
  webError.value = ''
  try {
    const page = more ? webPage.value + 1 : 0
    const rs = await $fetch<{ results: WebImage[] }>('/api/account/avatar-look/image-search', { query: { q, page } })

    webResults.value = more ? [...webResults.value, ...rs.results] : rs.results
    webPage.value = page
    webSearched.value = true
  } catch (e: any) {
    webError.value = e?.data?.message || 'No pudimos buscar imágenes.'
  } finally {
    webLoading.value = false
  }
}

const pickWeb = (img: WebImage) => {
  emit('select', {
    source: 'web',
    url: img.url,
    thumbnailUrl: img.thumbnailUrl,
    title: img.title,
    pageUrl: img.pageUrl,
  })
  open.value = false
}

// Fresh lists for each slot; the web search starts with the slot name to help.
watch(open, isOpen => {
  if (!isOpen)
    return
  tab.value = 'catalog'
  catalogQuery.value = ''
  catalog.value = []
  chosenVariant.clear()
  webResults.value = []
  webSearched.value = false
  webQuery.value = `${props.slotLabel.toLowerCase()} moto `
  loadCatalog()
})
</script>

<template>
  <CameraCapture
    v-model="cameraOpen"
    :title="`Foto de tu ${slotLabel.toLowerCase()}`"
    facing-mode="environment"
    hint="El producto solo, completo y sobre un fondo liso."
    @capture="uploadPhoto"
  />

  <VDialog
    v-model="open"
    max-width="960"
    :fullscreen="$vuetify.display.xs"
    scrollable
  >
    <VCard
      class="gear-picker"
      rounded="0"
    >
      <VCardTitle class="gear-picker__title">
        <span>Elige tu {{ slotLabel.toLowerCase() }}</span>
        <VBtn
          icon="tabler-x"
          variant="text"
          aria-label="Cerrar"
          @click="open = false"
        />
      </VCardTitle>

      <VTabs
        v-model="tab"
        color="#d6001c"
        grow
      >
        <VTab value="catalog">
          <VIcon
            start
            icon="tabler-building-store"
          />
          Catálogo
        </VTab>
        <VTab value="upload">
          <VIcon
            start
            icon="tabler-upload"
          />
          Subir foto
        </VTab>
        <VTab value="web">
          <VIcon
            start
            icon="tabler-world-search"
          />
          Buscar en Google
        </VTab>
      </VTabs>

      <VCardText class="gear-picker__body">
        <VWindow v-model="tab">
          <!-- catalog -->
          <VWindowItem value="catalog">
            <form
              class="gear-picker__search"
              @submit.prevent="loadCatalog()"
            >
              <VTextField
                v-model="catalogQuery"
                :placeholder="`Busca por marca o modelo, ej. ${slotId === 'helmet' ? 'AGV K6' : 'Alpinestars'}`"
                prepend-inner-icon="tabler-search"
                density="comfortable"
                hide-details
                clearable
                @click:clear="catalogQuery = ''; loadCatalog()"
              />
              <VBtn
                type="submit"
                color="#000"
                rounded="0"
                height="48"
                :loading="catalogLoading && catalog.length === 0"
              >
                Buscar
              </VBtn>
            </form>

            <p
              v-if="catalogError"
              class="gear-picker__error"
              role="alert"
            >
              {{ catalogError }}
            </p>
            <p
              v-else-if="!catalogLoading && catalog.length === 0"
              class="gear-picker__empty"
            >
              No encontramos productos. Prueba con otra búsqueda o sube una foto.
            </p>

            <div class="gear-picker__grid">
              <div
                v-for="p in catalog"
                :key="p.id"
                class="gear-picker__product"
              >
                <button
                  type="button"
                  class="gear-picker__tile"
                  :aria-label="`Elegir ${[p.brand, p.name, variantOf(p)?.colorName].filter(Boolean).join(' ')}`"
                  @click="pickProduct(p)"
                >
                  <img
                    :src="tileImage(p)"
                    :alt="p.name"
                    loading="lazy"
                    @error="onLookImageError"
                  >
                  <span class="gear-picker__brand">{{ p.brand }}</span>
                  <span class="gear-picker__name">{{ p.name }}</span>
                  <span
                    v-if="variantOf(p)?.colorName"
                    class="gear-picker__color"
                  >{{ variantOf(p)!.colorName }}</span>
                  <strong>{{ formatMoney(p.price) }}</strong>
                </button>
                <!-- color variants: choose the color, then click the product -->
                <div
                  v-if="p.variants.length > 1"
                  class="gear-picker__swatches"
                  role="group"
                  :aria-label="`Colores de ${p.name}`"
                >
                  <button
                    v-for="(v, i) in p.variants"
                    :key="v.colorId"
                    type="button"
                    class="gear-picker__swatch"
                    :class="{ 'is-active': chosenVariant.get(p.id) === i }"
                    :title="v.colorName || `Color ${i + 1}`"
                    :aria-label="v.colorName || `Color ${i + 1}`"
                    :aria-pressed="chosenVariant.get(p.id) === i"
                    @click="chosenVariant.set(p.id, i)"
                  >
                    <img
                      :src="v.thumbnailUrl"
                      alt=""
                      loading="lazy"
                      @error="onLookImageError"
                    >
                  </button>
                </div>
              </div>
            </div>

            <div
              v-if="catalogHasMore"
              class="text-center mt-4"
            >
              <VBtn
                variant="outlined"
                color="#000"
                rounded="0"
                :loading="catalogLoading"
                @click="loadCatalog(true)"
              >
                Ver más
              </VBtn>
            </div>
          </VWindowItem>

          <!-- upload -->
          <VWindowItem value="upload">
            <div class="gear-picker__upload">
              <p>
                Sube una foto de tu {{ slotLabel.toLowerCase() }}. Funciona mejor una foto del producto solo, completo y sobre un fondo liso.
              </p>
              <VTextField
                v-model="uploadTitle"
                label="Marca y modelo (opcional)"
                placeholder="ej. Shoei GT-Air 3"
                density="comfortable"
                maxlength="120"
              />
              <label class="gear-picker__drop">
                <input
                  ref="fileInput"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/heic"
                  :disabled="uploading"
                  @change="onFile"
                >
                <VProgressCircular
                  v-if="uploading"
                  indeterminate
                  color="#d6001c"
                />
                <template v-else>
                  <VIcon
                    icon="tabler-photo-up"
                    size="42"
                  />
                  <span>Elegir foto</span>
                  <small>JPG, PNG o WEBP, hasta 8 MB</small>
                </template>
              </label>
              <VBtn
                variant="outlined"
                color="#000"
                rounded="0"
                prepend-icon="tabler-camera"
                :disabled="uploading"
                @click="cameraOpen = true"
              >
                Tomar foto del producto
              </VBtn>
              <p
                v-if="uploadError"
                class="gear-picker__error"
                role="alert"
              >
                {{ uploadError }}
              </p>
            </div>
          </VWindowItem>

          <!-- web -->
          <VWindowItem value="web">
            <form
              class="gear-picker__search"
              @submit.prevent="searchWeb()"
            >
              <VTextField
                v-model="webQuery"
                placeholder="Marca y modelo"
                prepend-inner-icon="tabler-brand-google"
                density="comfortable"
                hide-details
              />
              <VBtn
                type="submit"
                color="#000"
                rounded="0"
                height="48"
                :loading="webLoading && webResults.length === 0"
              >
                Buscar
              </VBtn>
            </form>
            <p class="gear-picker__hint">
              Elige una imagen donde se vea solo el producto, completo.
            </p>

            <p
              v-if="webError"
              class="gear-picker__error"
              role="alert"
            >
              {{ webError }}
            </p>
            <p
              v-else-if="webSearched && !webLoading && webResults.length === 0"
              class="gear-picker__empty"
            >
              No encontramos imágenes. Prueba con otras palabras.
            </p>

            <div class="gear-picker__grid gear-picker__grid--web">
              <template
                v-for="img in webResults"
                :key="img.url"
              >
                <button
                  v-if="!brokenThumbs.has(img.thumbnailUrl)"
                  type="button"
                  class="gear-picker__tile"
                  :title="img.title"
                  @click="pickWeb(img)"
                >
                  <img
                    :src="img.thumbnailUrl"
                    :alt="img.title"
                    loading="lazy"
                    referrerpolicy="no-referrer"
                    @error="brokenThumbs.add(img.thumbnailUrl)"
                  >
                  <span class="gear-picker__name">{{ img.source }}</span>
                </button>
              </template>
            </div>

            <div
              v-if="webResults.length > 0 && webPage < 4"
              class="text-center mt-4"
            >
              <VBtn
                variant="outlined"
                color="#000"
                rounded="0"
                :loading="webLoading"
                @click="searchWeb(true)"
              >
                Ver más
              </VBtn>
            </div>
          </VWindowItem>
        </VWindow>
      </VCardText>
    </VCard>
  </VDialog>
</template>

<style scoped>
.gear-picker__title {
  align-items: center;
  display: flex;
  font-family: 'Barlow Condensed', sans-serif;
  font-size: 1.6rem;
  font-weight: 700;
  justify-content: space-between;
  text-transform: uppercase;
}

.gear-picker__body {
  min-height: 420px;
}

.gear-picker__search {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}

.gear-picker__hint,
.gear-picker__empty {
  color: #475569;
  margin: 0 0 12px;
}

.gear-picker__error {
  color: #b5001a;
  margin: 0 0 12px;
}

.gear-picker__grid {
  display: grid;
  gap: 12px;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
}

.gear-picker__product {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.gear-picker__swatches {
  border: 1px solid #e2e8f0;
  border-top: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  padding: 6px 8px 8px;
}

.gear-picker__swatch {
  background: #fff;
  border: 1px solid #cbd5e1;
  cursor: pointer;
  height: 34px;
  padding: 1px;
  width: 34px;
}

.gear-picker__swatch img {
  height: 100%;
  object-fit: contain;
  width: 100%;
}

.gear-picker__swatch:hover,
.gear-picker__swatch:focus-visible {
  border-color: #0f172a;
  outline: none;
}

.gear-picker__swatch.is-active {
  border: 2px solid #d6001c;
  padding: 0;
}

.gear-picker__color {
  color: #b5001a;
  font-size: .78rem;
}

.gear-picker__tile {
  background: #fff;
  border: 1px solid #e2e8f0;
  color: #0f172a;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px;
  text-align: left;
  transition: border-color .15s ease, transform .15s ease;
}

.gear-picker__tile:hover,
.gear-picker__tile:focus-visible {
  border-color: #d6001c;
  outline: none;
  transform: translateY(-2px);
}

.gear-picker__tile img {
  aspect-ratio: 1;
  background: #f5f5f5;
  margin-bottom: 6px;
  object-fit: contain;
  width: 100%;
}

.gear-picker__brand {
  color: #64748b;
  font-size: .75rem;
  letter-spacing: .04em;
  text-transform: uppercase;
}

.gear-picker__name {
  display: -webkit-box;
  font-size: .9rem;
  line-height: 1.25;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.gear-picker__grid--web .gear-picker__name {
  color: #64748b;
  font-size: .75rem;
}

.gear-picker__upload {
  display: grid;
  gap: 12px;
  margin: 0 auto;
  max-width: 520px;
}

.gear-picker__drop {
  align-items: center;
  border: 2px dashed #cbd5e1;
  color: #334155;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 6px;
  justify-content: center;
  min-height: 200px;
  transition: border-color .15s ease;
}

.gear-picker__drop:hover {
  border-color: #d6001c;
}

.gear-picker__drop input {
  height: 1px;
  opacity: 0;
  position: absolute;
  width: 1px;
}

.gear-picker__drop span {
  font-weight: 700;
}

.gear-picker__drop small {
  color: #64748b;
}
</style>
