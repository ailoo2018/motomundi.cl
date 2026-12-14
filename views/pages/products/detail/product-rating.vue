<script setup lang="ts">
import { extractYoutubeId } from "@core/utils/formatters"
import ReviewDimensionAverages from "./review-dimension-averages.vue"

const props = defineProps(
  {
    product: {
      type: Object,
    },
  },
)

const { data: reviewStats } = await useAsyncData(
  `stats-${props.product.id}`,
  () => $fetch("/api/reviews/stats", {
    query: { productId: props.product.id, modelId: props.product.model?.id },
  }),
  {
    server: false,
    transform: (data: any) => {
      const stats = { ...data, stars: Math.floor(data.avgRating * 2), counts: {} as Record<string, number> };

      ['1', '2', '3', '4', '5'].forEach(n => {
        stats[n] = 0
        stats.counts[n] = 0
      })
      data.groups?.forEach(r => {
        // a 10/10 review falls in group 5, a 0 in group 0: count it with 1 star like the list filter does
        const key = String(Math.min(5, Math.max(1, r.ratingGroup)))
        stats.counts[key] += r.totalReviews
        stats[key] = (stats.counts[key] / data.totalReviews) * 100
      })

      return stats
    },
  },
)

const program = useReviewProgram()

const reviews = ref([])
const loading = ref(false)
const hasNextPage = ref(false)
const currentPage = ref(1)
const pageSize = ref(10)

/** filter: all | highest | lowest | photos | videos | stars (a star bar of the sidebar was clicked) */
const ratingCriteria = ref({ rating: 0, filter: "all", orderBy: "date", orderDir: "desc", media: null as string | null })
const howItWorksOpen = ref(false)

const averageText = computed(() => {
  const avg = Number(reviewStats.value?.avgRating || 0)

  return avg.toLocaleString("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 })
})

const totalLabel = computed(() => {
  const n = reviewStats.value?.totalReviews || 0

  return n === 1 ? "Basada en 1 valoración" : `Basada en ${n} valoraciones`
})

const starLabel = (n: number) => n === 1 ? "1 estrella" : `${n} estrellas`

const filters = computed(() => [
  { key: "all", label: "Todas", count: reviewStats.value?.totalReviews },
  { key: "highest", label: "Mejor valorado" },
  { key: "lowest", label: "Peor valorado" },
  { key: "photos", label: "Con fotos", count: reviewStats.value?.totalWithPhotos },
  { key: "videos", label: "Con vídeos", count: reviewStats.value?.totalWithVideos },
])

const reload = async () => {
  reviews.value = []
  currentPage.value = 1
  await listReviews()
}

const setFilter = async (key: string) => {
  const c = ratingCriteria.value
  c.filter = key
  c.rating = 0
  c.media = key === "photos" || key === "videos" ? key : null
  c.orderBy = key === "highest" || key === "lowest" ? "rating" : "date"
  c.orderDir = key === "lowest" ? "asc" : "desc"
  await reload()
}

const selectRating = async (stars: number) => {
  const c = ratingCriteria.value
  if (c.filter === "stars" && c.rating === stars)
    return setFilter("all")

  c.filter = "stars"
  c.rating = stars
  c.media = null
  c.orderBy = "date"
  c.orderDir = "desc"
  await reload()
}

const nextPage = async () => {
  currentPage.value = currentPage.value + 1
  await listReviews()
}

function formatName(str) {
  str = str.trim()

  const words = str.split(" ")
  const formattedWords = words.map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())

  return formattedWords.join(" ")
}

const getReviewInitial = review => {
  if (review.party && review.party.name && review.party.name.length > 0)
    return review.party.name[0].toUpperCase()

  return "A"
}

const getReviewerName = review => {
  if (review.party && review.party.name) {
    const arr = review.party.name.split(' ')

    return formatName(arr[0])
  }

  return "Anónimo"
}

/** Same colour for the same person, from a short palette of dark tones */
const AVATAR_COLORS = ["#047857", "#1d4ed8", "#7c3aed", "#b45309", "#be123c", "#0f766e", "#374151"]
const avatarColor = review => {
  const key = String(review.party?.id || review.user || review.id || "")
  let hash = 0
  for (let i = 0; i < key.length; i++)
    hash = (hash * 31 + key.charCodeAt(i)) | 0

  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length]
}

// Position of the reviewer's answer on an "Escala" question, 0..100
const answerPosition = a => {
  const span = a.maxValue - a.minValue
  if (!(span > 0) || a.ratingValue == null) return 50

  return Math.min(100, Math.max(0, ((a.ratingValue - a.minValue) / span) * 100))
}

const videoThumb = (url: string) => {
  const id = extractYoutubeId(url)

  return id ? `https://img.youtube.com/vi/${id}/hqdefault.jpg` : null
}

const handleImageError = imageId => {
  console.log("handleImageError: " + props.product.id)
  $fetch("/api/images/sizes", {
    method: "POST",
    body: {
      imageId: imageId,
      sizes: [300],
      maintainAspectRatio: true,
    },
  })
}

const listReviews = async () => {
  if (!(props.product?.id > 0))
    return

  loading.value = true

  try {
    const limit = pageSize.value
    const offset = (currentPage.value - 1) * pageSize.value

    const rs = await $fetch<any>("/api/reviews/list", {
      method: "GET",
      query: {
        productId: props.product?.id,
        modelId: props.product?.model?.id || 0,
        limit: limit,
        offset: offset,
        rating: ratingCriteria.value?.rating || null,
        orderBy: ratingCriteria.value.orderBy,
        orderDir: ratingCriteria.value.orderDir,
        media: ratingCriteria.value.media,
      },
    })

    if (rs.reviews) {
      hasNextPage.value = (rs.total > (offset + limit))
      rs.reviews.forEach(r => {
        reviews.value.push(r)
      })
    } else {
      reviews.value = []
    }
  } finally {
    loading.value = false
  }
}

// Lightbox for the customers' photos
const lightboxOpen = ref(false)
const lightboxImage = ref('')
const lightboxImages = ref([])
const lightboxIndex = ref(0)

const openLightbox = (images, index) => {
  lightboxImages.value = images
  lightboxIndex.value = index
  lightboxImage.value = getImageUrl(images[index].id, 'org', getDomainId())
  lightboxOpen.value = true
}

const closeLightbox = () => {
  lightboxOpen.value = false
}

const prevImage = () => {
  if (lightboxIndex.value > 0) {
    lightboxIndex.value--
    lightboxImage.value = getImageUrl(lightboxImages.value[lightboxIndex.value].id, 1200, getDomainId())
  }
}

const nextImage = () => {
  if (lightboxIndex.value < lightboxImages.value.length - 1) {
    lightboxIndex.value++
    lightboxImage.value = getImageUrl(lightboxImages.value[lightboxIndex.value].id, 1200, getDomainId())
  }
}

if (import.meta.client)
  await listReviews()
</script>

<template>
  <ClientOnly>
    <section
      id="reviews"
      class="reviews-section"
    >
      <div class="reviews-title">
        <h2>Valoraciones</h2>
        <span class="reviews-title-bar" />
      </div>

      <div class="reviews-layout">
        <!-- Sidebar: score, star breakdown and the review questions (Características) -->
        <aside class="reviews-sidebar">
          <div class="overall">
            <span class="overall-score">{{ averageText }}</span>
            <div>
              <VRating
                readonly
                half-increments
                density="compact"
                size="small"
                active-color="primary"
                color="#d1d5db"
                :model-value="Number(reviewStats?.avgRating || 0)"
                :aria-label="`${averageText} de 5 estrellas`"
              />
              <p class="overall-label">
                {{ totalLabel }}
              </p>
            </div>
          </div>

          <div class="star-breakdown">
            <button
              v-for="n in [5, 4, 3, 2, 1]"
              :key="n"
              type="button"
              class="star-row"
              :class="{ selected: ratingCriteria.filter === 'stars' && ratingCriteria.rating === n }"
              :title="`Ver opiniones de ${starLabel(n)}`"
              @click="selectRating(n)"
            >
              <span class="star-row-label">{{ starLabel(n) }}</span>
              <span class="star-row-track">
                <span
                  class="star-row-fill"
                  :style="{ width: `${reviewStats?.[n] || 0}%` }"
                />
              </span>
              <span class="star-row-count">{{ reviewStats?.counts?.[n] || 0 }}</span>
            </button>
          </div>

          <ReviewDimensionAverages :product="product" />
        </aside>

        <!-- Feed -->
        <div class="reviews-feed">
          <div
            v-if="program.enabled"
            class="review-invite"
          >
            <div class="review-invite-text">
              <strong>¿Compraste este producto?</strong>
              Cuéntanos lo bueno y lo malo, y suma hasta
              <strong>{{ formatMundipesos(program.photoPoints) }} mundipesos</strong>.
              <button
                type="button"
                class="link-button"
                @click="howItWorksOpen = true"
              >
                Cómo funciona
              </button>
            </div>
            <VBtn
              :to="`/account/reviews?productId=${product.id}`"
              color="#111827"
              class="review-invite-btn"
              rounded="lg"
            >
              Escribir opinión
            </VBtn>
          </div>
          <div
            v-else
            class="review-invite"
          >
            <div class="review-invite-text">
              <strong>¿Compraste este producto?</strong>
              Cuéntanos lo bueno y lo malo para ayudar a otros motociclistas.
            </div>
            <VBtn
              :to="`/account/reviews?productId=${product.id}`"
              color="#111827"
              class="review-invite-btn"
              rounded="lg"
            >
              Escribir opinión
            </VBtn>
          </div>

          <div
            class="filter-pills"
            role="tablist"
            aria-label="Filtrar valoraciones"
          >
            <button
              v-for="f in filters"
              :key="f.key"
              type="button"
              role="tab"
              class="filter-pill"
              :class="{ selected: ratingCriteria.filter === f.key }"
              :aria-selected="ratingCriteria.filter === f.key"
              @click="setFilter(f.key)"
            >
              {{ f.label }}<template v-if="f.count != null">
                ({{ f.count }})
              </template>
            </button>
            <button
              v-if="ratingCriteria.filter === 'stars'"
              type="button"
              class="filter-pill selected"
              title="Quitar filtro"
              @click="setFilter('all')"
            >
              {{ starLabel(ratingCriteria.rating) }} ✕
            </button>
          </div>

          <div class="reviews-list">
            <article
              v-for="review in reviews"
              :key="review.id"
              class="review-card"
            >
              <div class="review-card-top">
                <VRating
                  readonly
                  half-increments
                  density="compact"
                  size="x-small"
                  active-color="primary"
                  color="#d1d5db"
                  :model-value="review.rating / 2"
                  :aria-label="`${review.rating / 2} de 5 estrellas`"
                />
                <time class="review-date">{{ formatDate(review.date, { day: '2-digit', month: '2-digit', year: 'numeric' }) }}</time>
              </div>

              <div class="review-author">
                <span
                  class="review-avatar"
                  :style="{ background: avatarColor(review) }"
                >{{ getReviewInitial(review) }}</span>
                <span class="review-name">{{ getReviewerName(review) }}</span>
                <span
                  v-if="review.receivedPoints"
                  class="verified-badge"
                  title="Recibió mundipesos por opinar"
                >
                  <svg
                    viewBox="0 0 20 20"
                    fill="currentColor"
                    width="12"
                    height="12"
                    aria-hidden="true"
                  ><path
                    fill-rule="evenodd"
                    d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                    clip-rule="evenodd"
                  /></svg>
                  Compra verificada
                </span>
              </div>

              <p class="review-comment">
                {{ review.comment }}
              </p>
              <p
                v-if="review.receivedPoints"
                class="review-disclosure"
              >
                Recibió mundipesos por opinar
              </p>
              <div
                v-if="review.answers?.length"
                class="review-answers"
              >
                <div
                  v-for="a in review.answers"
                  :key="a.dimensionId"
                  class="review-answer"
                >
                  <span class="answer-name">{{ a.name }}</span>
                  <div
                    v-if="a.type === 1"
                    class="answer-range"
                  >
                    <div class="answer-track">
                      <span
                        class="answer-dot"
                        :style="{ left: `${answerPosition(a)}%` }"
                      />
                    </div>
                    <div class="answer-range-labels">
                      <span>{{ a.minLabel }}</span>
                      <span>{{ a.maxLabel }}</span>
                    </div>
                  </div>
                  <VRating
                    v-else-if="a.type === 0"
                    readonly
                    density="compact"
                    size="x-small"
                    color="#F59E0B"
                    :length="a.maxValue || 5"
                    :model-value="a.ratingValue"
                  />
                  <span
                    v-else
                    class="answer-value"
                  >{{ a.optionLabel ?? a.ratingValue ?? a.textValue }}</span>
                </div>
              </div>

              <div class="review-card-footer">
                <div class="review-media">
                  <button
                    v-for="(revImg, imgIndex) in (review.configuration?.images || []).filter(i => i.id)"
                    :key="revImg.id"
                    type="button"
                    class="review-thumb"
                    title="Ampliar imagen"
                    @click="openLightbox(review.configuration.images.filter(i => i.id), imgIndex)"
                  >
                    <img
                      :src="getImageUrl(revImg.id, 300, getDomainId())"
                      alt="Foto del cliente"
                      width="80"
                      height="80"
                      loading="lazy"
                      @error="handleImageError(revImg.id)"
                    >
                  </button>
                  <a
                    v-if="review.videoUrl && review.videoUrl != 'null'"
                    :href="review.videoUrl"
                    target="_blank"
                    rel="noopener nofollow"
                    class="review-thumb review-video"
                    title="Ver vídeo"
                  >
                    <img
                      v-if="videoThumb(review.videoUrl)"
                      :src="videoThumb(review.videoUrl)"
                      alt="Vídeo del cliente"
                      width="80"
                      height="80"
                      loading="lazy"
                    >
                    <span class="review-video-play">▶</span>
                  </a>
                </div>

                <a
                  v-if="review.product"
                  :href="getProductUrl(review.product)"
                  class="variant-pill"
                >
                  <svg
                    width="12"
                    height="12"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  ><path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z"
                  /></svg>
                  Variante: {{ review.product.fullName }}
                </a>
              </div>
            </article>

            <div
              v-if="loading"
              class="reviews-loading"
            >
              <VProgressCircular
                indeterminate
                color="primary"
              />
            </div>

            <div
              v-if="!loading && reviews.length === 0"
              class="reviews-empty"
            >
              <template v-if="ratingCriteria.filter === 'all'">
                <p>Aún no hay valoraciones. ¡Sé el primero en opinar!</p>
              </template>
              <template v-else>
                <p>No hay valoraciones que coincidan con este filtro.</p>
                <button
                  type="button"
                  class="link-button"
                  @click="setFilter('all')"
                >
                  Ver todas las valoraciones
                </button>
              </template>
            </div>

            <div
              v-if="hasNextPage && !loading"
              class="reviews-load-more"
            >
              <VBtn
                variant="outlined"
                color="#111827"
                rounded="lg"
                @click="nextPage"
              >
                Ver más comentarios
              </VBtn>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Cómo funciona -->
    <VDialog
      v-model="howItWorksOpen"
      max-width="440"
    >
      <VCard class="how-card">
        <div class="how-header">
          <h3>Mundipesos por opinar</h3>
          <VBtn
            icon
            variant="text"
            size="small"
            aria-label="Cerrar"
            @click="howItWorksOpen = false"
          >
            ✕
          </VBtn>
        </div>
        <p class="how-text">
          Si compraste este producto en nuestras tiendas o en motomundi.cl, opinar te suma mundipesos en tu cuenta:
        </p>
        <ul class="how-list">
          <li>
            <span class="how-dot" />
            <span><strong>{{ formatMundipesos(program.commentPoints) }} mundipesos</strong> por un comentario útil de al menos {{ program.minCommentLength }} caracteres.</span>
          </li>
          <li>
            <span class="how-dot" />
            <span><strong>{{ formatMundipesos(program.photoPoints) }} mundipesos</strong> en total si además agregas una foto del producto.</span>
          </li>
          <li>
            <span class="how-dot" />
            <span>Es lo mismo con 1 estrella o con 5.</span>
          </li>
        </ul>
        <div class="how-actions">
          <NuxtLink
            to="/informacion/mundipesos"
            class="link-button"
          >
            Más información
          </NuxtLink>
          <VBtn
            color="#111827"
            rounded="lg"
            @click="howItWorksOpen = false"
          >
            Entendido
          </VBtn>
        </div>
      </VCard>
    </VDialog>

    <!-- Photo lightbox -->
    <VDialog
      v-model="lightboxOpen"
      max-width="900"
      @keydown.esc="closeLightbox"
    >
      <VCard class="lightbox-card pa-0">
        <VToolbar
          density="compact"
          color="transparent"
          class="lightbox-toolbar"
        >
          <VSpacer/>
          <span class="text-caption text-medium-emphasis">
            {{ lightboxIndex + 1 }} / {{ lightboxImages.length }}
          </span>
          <VBtn
            icon
            variant="text"
            @click="closeLightbox"
          >
            <VIcon>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path
                  stroke="none"
                  d="M0 0h24v24H0z"
                  fill="none"
                />
                <path d="M18 6l-12 12"/>
                <path d="M6 6l12 12"/>
              </svg>
            </VIcon>
          </VBtn>
        </VToolbar>

        <VCardText class="d-flex align-center justify-center pa-2 lightbox-content">
          <VBtn
            icon
            variant="text"
            :disabled="lightboxIndex === 0"
            class="lightbox-nav"
            @click="prevImage"
          >
            <VIcon>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path
                  stroke="none"
                  d="M0 0h24v24H0z"
                  fill="none"
                />
                <path d="M15 6l-6 6l6 6"/>
              </svg>
            </VIcon>
          </VBtn>

          <img
            :src="lightboxImage"
            class="lightbox-img"
            alt="Review image"
          >

          <VBtn
            icon
            variant="text"
            :disabled="lightboxIndex === lightboxImages.length - 1"
            class="lightbox-nav"
            @click="nextImage"
          >
            <VIcon>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path
                  stroke="none"
                  d="M0 0h24v24H0z"
                  fill="none"
                />
                <path d="M9 6l6 6l-6 6"/>
              </svg>
            </VIcon>
          </VBtn>
        </VCardText>

        <!-- Thumbnail strip (only shown if multiple images) -->
        <VCardText
          v-if="lightboxImages.length > 1"
          class="d-flex justify-center gap-2 pt-0 pb-3 flex-wrap"
        >
          <img
            v-for="(thumb, i) in lightboxImages"
            :key="thumb.id"
            :src="getImageUrl(thumb.id, 'org', getDomainId())"
            class="lightbox-thumb"
            :class="{ 'lightbox-thumb-active': i === lightboxIndex }"
            alt=""
            width="60"
            height="40"
            @click="lightboxIndex = i; lightboxImage = getImageUrl(thumb.id, 300, getDomainId())"
          >
        </VCardText>
      </VCard>
    </VDialog>

  </ClientOnly>
</template>

<style scoped>
.reviews-section {
  --rv-dark: #111827;
  --rv-text: #374151;
  --rv-muted: #6b7280;
  --rv-border: #e5e7eb;
  --rv-surface: #f8f9fa;

  max-width: 1152px;
  margin: 0 auto;
  padding: 40px 16px 56px;
  color: var(--rv-dark);
}

/* Title */
.reviews-title {
  margin-bottom: 32px;
  text-align: center;
}

.reviews-title h2 {
  margin: 0;
  color: var(--rv-dark);
  font-size: 1.75rem;
  font-weight: 800;
  letter-spacing: -0.01em;
  line-height: 1.2;
  text-transform: uppercase;
}

.reviews-title-bar {
  display: block;
  width: 48px;
  height: 4px;
  border-radius: 999px;
  margin: 10px auto 0;
  background: rgb(var(--v-theme-primary));
}

/* Layout */
.reviews-layout {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 32px;
}

.reviews-sidebar {
  width: 100%;
  flex-shrink: 0;
  padding: 24px;
  border: 1px solid var(--rv-border);
  border-radius: 16px;
  background: #fff;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 5%);
}

.reviews-feed {
  width: 100%;
  min-width: 0;
  flex: 1;
}

@media (min-width: 1024px) {
  .reviews-layout {
    flex-direction: row;
    gap: 48px;
  }

  .reviews-sidebar {
    position: sticky;
    top: 96px;
    width: 320px;
  }
}

/* Overall score */
.overall {
  display: flex;
  align-items: center;
  gap: 16px;
  padding-bottom: 20px;
}

.overall-score {
  color: var(--rv-dark);
  font-size: 3rem;
  font-weight: 800;
  letter-spacing: -0.02em;
  line-height: 1;
}

.overall-label {
  margin: 6px 0 0;
  color: var(--rv-muted);
  font-size: 0.75rem;
  font-weight: 500;
}

/* Star breakdown */
.star-breakdown {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-bottom: 8px;
}

.star-row {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 3px 6px;
  border: 0;
  border-radius: 6px;
  margin: 0 -6px;
  background: none;
  cursor: pointer;
  font-size: 0.75rem;
  text-align: left;
  transition: background-color 0.2s;
}

.star-row:hover,
.star-row.selected {
  background: #f3f4f6;
}

.star-row-label {
  width: 72px;
  flex-shrink: 0;
  color: var(--rv-text);
  font-weight: 500;
}

.star-row-track {
  overflow: hidden;
  height: 6px;
  flex: 1;
  border-radius: 999px;
  background: #f3f4f6;
}

.star-row-fill {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: var(--rv-dark);
  transition: width 0.5s;
}

.star-row.selected .star-row-fill {
  background: rgb(var(--v-theme-primary));
}

.star-row-count {
  width: 22px;
  color: var(--rv-muted);
  font-variant-numeric: tabular-nums;
  font-weight: 600;
  text-align: right;
}

/* Invite banner */
.review-invite {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 20px 24px;
  border: 1px solid var(--rv-border);
  border-left: 4px solid rgb(var(--v-theme-primary));
  border-radius: 12px;
  background: var(--rv-surface);
}

.review-invite-text {
  max-width: 576px;
  flex: 1 1 260px;
  color: var(--rv-text);
  font-size: 0.875rem;
  line-height: 1.6;
}

.review-invite-text strong {
  color: var(--rv-dark);
  font-weight: 600;
}

.review-invite-btn {
  flex-shrink: 0;
  font-weight: 600;
  letter-spacing: 0;
  text-transform: none;
}

.link-button {
  padding: 0;
  border: 0;
  margin-left: 2px;
  background: none;
  color: rgb(var(--v-theme-primary));
  cursor: pointer;
  font-size: inherit;
  font-weight: 500;
  text-decoration: underline;
  text-underline-offset: 2px;
}

/* Filter pills */
.filter-pills {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin: 24px 0;
}

.filter-pill {
  padding: 8px 16px;
  border: 0;
  border-radius: 999px;
  background: #f3f4f6;
  color: var(--rv-text);
  cursor: pointer;
  font-size: 0.75rem;
  font-weight: 600;
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
}

.filter-pill:hover {
  background: #e5e7eb;
}

.filter-pill.selected {
  background: var(--rv-dark);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 10%);
  color: #fff;
}

/* Review cards */
.reviews-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.review-card {
  padding: 20px 24px;
  border: 1px solid var(--rv-border);
  border-radius: 12px;
  animation: review-fade-in 0.3s ease-out;
  background: #fff;
  transition: border-color 0.2s;
}

.review-card:hover {
  border-color: #d1d5db;
}

@keyframes review-fade-in {
  from {
    opacity: 0;
    transform: translateY(6px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.review-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 12px;
}

.review-date {
  color: var(--rv-muted);
  font-size: 0.75rem;
  font-weight: 500;
}

.review-author {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
}

.review-avatar {
  display: flex;
  width: 28px;
  height: 28px;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  color: #fff;
  font-size: 0.75rem;
  font-weight: 700;
}

.review-name {
  color: var(--rv-dark);
  font-size: 0.875rem;
  font-weight: 700;
}

.verified-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border: 1px solid rgba(167, 243, 208, 80%);
  border-radius: 999px;
  background: #ecfdf5;
  color: #047857;
  font-size: 11px;
  font-weight: 600;
}

.review-comment {
  margin: 0 0 16px;
  color: #1f2937;
  font-size: 15px;
  line-height: 1.65;
  overflow-wrap: anywhere;
  white-space: pre-line;
}

.review-disclosure {
  margin: -10px 0 14px;
  color: var(--rv-muted);
  font-size: 0.75rem;
}

/* Reviewer's answers to the product questions (same look as "Mis opiniones" in the account) */
.review-answers {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 10px 20px;
  margin: 0 0 12px;
  padding: 10px 12px;
  background: #F8FAFC;
  border: 1px solid #F1F5F9;
  border-radius: 8px;
}
.review-answer { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.answer-name { font-size: 0.75rem; font-weight: 700; color: #0F172A; }
.answer-value { font-size: 0.82rem; color: #475569; overflow-wrap: anywhere; }
.answer-track {
  position: relative;
  height: 8px;
  margin: 4px 5px 0;
  border-radius: 4px;
  background: #E2E8F0;
}
.answer-dot {
  position: absolute;
  top: 50%;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: rgb(var(--v-theme-primary));
  transform: translate(-50%, -50%);
}
.answer-range-labels {
  display: flex;
  justify-content: space-between;
  font-size: 0.7rem;
  color: #94A3B8;
}

.review-card-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  padding-top: 4px;
}

.review-media {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.review-thumb {
  position: relative;
  display: block;
  overflow: hidden;
  width: 80px;
  height: 80px;
  padding: 0;
  border: 1px solid var(--rv-border);
  border-radius: 8px;
  background: #0a0a0a;
  cursor: zoom-in;
}

.review-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.2s;
}

.review-thumb:hover img {
  transform: scale(1.05);
}

.review-video {
  cursor: pointer;
}

.review-video-play {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 22px;
  text-shadow: 0 1px 4px rgba(0, 0, 0, 60%);
}

.variant-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  padding: 4px 10px;
  border: 1px solid rgba(229, 231, 235, 70%);
  border-radius: 6px;
  margin-left: auto;
  background: #f3f4f6;
  color: var(--rv-muted);
  font-size: 11px;
  font-weight: 500;
  text-decoration: none;
}

.variant-pill:hover {
  color: var(--rv-dark);
}

.variant-pill svg {
  flex-shrink: 0;
  color: #9ca3af;
}

.reviews-loading {
  display: flex;
  justify-content: center;
  padding: 24px 0;
}

.reviews-empty {
  padding: 32px;
  border: 1px solid var(--rv-border);
  border-radius: 12px;
  background: var(--rv-surface);
  text-align: center;
}

.reviews-empty p {
  margin: 0 0 8px;
  color: var(--rv-text);
  font-size: 0.875rem;
  font-weight: 500;
}

.reviews-empty .link-button {
  font-size: 0.75rem;
  font-weight: 600;
}

.reviews-load-more {
  display: flex;
  justify-content: center;
  padding-top: 8px;
}

.reviews-load-more .v-btn {
  font-weight: 600;
  letter-spacing: 0;
  text-transform: none;
}

/* Cómo funciona */
.how-card {
  padding: 24px;
  border-radius: 16px !important;
}

.how-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.how-header h3 {
  margin: 0;
  color: #111827;
  font-size: 1rem;
  font-weight: 700;
}

.how-text {
  margin: 0 0 16px;
  color: #374151;
  font-size: 0.875rem;
  line-height: 1.6;
}

.how-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 14px;
  border: 1px solid #e5e7eb;
  border-radius: 12px;
  margin: 0 0 20px;
  background: #f8f9fa;
  color: #374151;
  font-size: 0.8rem;
  list-style: none;
}

.how-list li {
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.how-dot {
  width: 6px;
  height: 6px;
  flex-shrink: 0;
  border-radius: 50%;
  background: rgb(var(--v-theme-primary));
  transform: translateY(-1px);
}

.how-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.how-actions .v-btn {
  font-weight: 600;
  letter-spacing: 0;
  text-transform: none;
}

</style>

<style scoped>
/* Photo lightbox */
.lightbox-card {
  background: #111 !important;
  border-radius: 8px;
  overflow: hidden;
}

.lightbox-toolbar {
  background: rgba(0, 0, 0, 0.6) !important;
}

.lightbox-toolbar .v-btn,
.lightbox-toolbar span {
  color: #fff !important;
}

.lightbox-content {
  min-height: 300px;
  background: #111;
}

.lightbox-img {
  max-width: 100%;
  max-height: 70vh;
  object-fit: contain;
  display: block;
}

.lightbox-nav {
  color: #fff !important;
  flex-shrink: 0;
}

.lightbox-nav:disabled {
  opacity: 0.2;
}

.lightbox-thumb {
  object-fit: cover;
  border-radius: 3px;
  cursor: pointer;
  border: 2px solid transparent;
  transition: border-color 0.15s;
}

.lightbox-thumb-active {
  border-color: #fff;
}
</style>
