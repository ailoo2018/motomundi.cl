<script setup lang="ts">
import QnaEmailDialog from "./qna-email-dialog.vue"

/**
 * Preguntas y respuestas of the product page (qna.ailoo.cl through /api/qna/...).
 * Anyone can ask, answer and vote, without an account. Questions and answers are published after moderation
 * in the ERP. Questions are shared by every size and colour of the model.
 * Loaded in the browser only: product pages are cached for hours.
 */
const props = defineProps({
  product: { type: Object, required: true },
})

interface Answer {
  id: number
  text: string
  authorName: string | null
  isStaff: boolean
  verifiedBuyer: boolean
  date: string
  votes: number
  voted: boolean
}

interface Question {
  id: number
  text: string
  authorName: string | null
  date: string
  votes: number
  voted: boolean
  answerCount: number
  /** PRODUCT: asked on this product. MODEL: asked on another product of the same model (other graphic, colour...) */
  scope: 'PRODUCT' | 'MODEL'
  /** Set when asked on another product of the model; imageUrl and url come from the catalog (w3) and may be missing */
  product: { id: number, name: string, imageUrl?: string | null, url?: string | null } | null
  answers: Answer[]
}

interface Program {
  questionMin: number
  questionMax: number
  answerMin: number
  answerMax: number
  points: { enabled: boolean, answerPoints: number, minLength: number }
}

const PAGE_SIZE = 10
const ANSWERS_SHOWN = 2
const SORTS = [
  { title: 'Más útiles', value: 'helpful' },
  { title: 'Más recientes', value: 'newest' },
  { title: 'Más respondidas', value: 'answered' },
  { title: 'Sin respuesta', value: 'unanswered' },
]

const route = useRoute()
const isLoggedIn = computed(() => Number(useCookie('user_id').value) > 0)

const program = ref<Program>({ questionMin: 10, questionMax: 1000, answerMin: 5, answerMax: 3000, points: { enabled: false, answerPoints: 0, minLength: 0 } })
const questions = ref<Question[]>([])
const totalQuestions = ref(0)
const totalAnswers = ref(0)
const total = ref(0)
const modelName = ref<string | null>(null)
const productQuestions = ref(0)
const loading = ref(false)
const loadingMore = ref(false)
const loadError = ref(false)
const sort = ref('helpful')

// The ask box doubles as the search box ("Empieza a escribir y verás las respuestas que ya existen")
const draft = ref('')
const website = ref('') // honeypot
const searchTerm = ref('')
const asking = ref(false)
const askError = ref('')
const askDone = ref<null | { subscribed: boolean, email: string | null }>(null)

// "Recibe las respuestas por email" for guests
const emailDialog = ref(false)
const lastQuestion = ref<{ id: number, editToken: string } | null>(null)

const pinnedId = computed(() => Number(route.query.pregunta) || 0)

const errorMessage = (e: any, fallback: string) => e?.data?.message || e?.data?.data?.message || fallback

const fetchPage = async (offset: number) =>
  await $fetch<any>(`/api/qna/products/${props.product.id}/questions`, {
    query: { q: searchTerm.value || undefined, sort: sort.value, limit: PAGE_SIZE, offset, questionId: pinnedId.value || undefined },
  })

const load = async () => {
  loading.value = true
  loadError.value = false
  try {
    const res = await fetchPage(0)

    questions.value = res.questions
    total.value = res.total
    totalQuestions.value = res.totalQuestions
    totalAnswers.value = res.totalAnswers
    modelName.value = res.modelName
    productQuestions.value = res.productQuestions
  }
  catch {
    loadError.value = true
  }
  finally {
    loading.value = false
  }
}

const loadMore = async () => {
  loadingMore.value = true
  try {
    const res = await fetchPage(questions.value.length)
    const known = new Set(questions.value.map(q => q.id))

    questions.value.push(...res.questions.filter((q: Question) => !known.has(q.id)))
    total.value = res.total
  }
  catch {
    loadError.value = true
  }
  finally {
    loadingMore.value = false
  }
}

let searchTimer: ReturnType<typeof setTimeout> | undefined
watch(draft, value => {
  askError.value = ''
  // typing a new question hides the "Recibimos tu pregunta" message (clearing the box after sending does not)
  if (askDone.value && value.trim())
    askDone.value = null
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    const term = value.trim().length >= 3 ? value.trim().slice(0, 100) : ''
    if (term !== searchTerm.value) {
      searchTerm.value = term
      load()
    }
  }, 350)
})

watch(sort, () => load())

const clearDraft = () => {
  draft.value = ''
  searchTerm.value = ''
  load()
}

const canAsk = computed(() => draft.value.trim().length >= program.value.questionMin && !asking.value)

const ask = async () => {
  if (!canAsk.value)
    return
  asking.value = true
  askError.value = ''
  try {
    const res = await $fetch<any>('/api/qna/questions', {
      method: 'POST',
      body: { productId: props.product.id, text: draft.value, pageUrl: route.path, website: website.value },
    })

    lastQuestion.value = { id: res.id, editToken: res.editToken }
    draft.value = ''
    clearTimeout(searchTimer)
    // the list was filtered by what was typed: show every question again
    if (searchTerm.value) {
      searchTerm.value = ''
      load()
    }
    if (res.subscribed || res.registered) {
      askDone.value = { subscribed: !!res.subscribed, email: res.email }
    }
    else {
      askDone.value = { subscribed: false, email: null }
      emailDialog.value = true
    }
  }
  catch (e) {
    askError.value = errorMessage(e, 'No pudimos enviar tu pregunta. Inténtalo de nuevo.')
  }
  finally {
    asking.value = false
  }
}

const onSubscribed = (email: string | null, confirmed: boolean) => {
  askDone.value = { subscribed: confirmed, email }
}

// ------------------------------------------------------------------ answers

const expanded = ref<Record<number, boolean>>({})
const answerFor = ref<number | null>(null)
const answerText = ref('')
const answerName = ref('')
const answerWebsite = ref('')
const answering = ref(false)
const answerError = ref('')
const answered = ref<Record<number, { points: number }>>({})

const visibleAnswers = (q: Question) => expanded.value[q.id] ? q.answers : q.answers.slice(0, ANSWERS_SHOWN)

const openAnswer = (q: Question) => {
  answerFor.value = answerFor.value === q.id ? null : q.id
  answerText.value = ''
  answerError.value = ''
}

const sendAnswer = async (q: Question) => {
  if (answerText.value.trim().length < program.value.answerMin || answering.value)
    return
  answering.value = true
  answerError.value = ''
  try {
    const res = await $fetch<any>(`/api/qna/questions/${q.id}/answers`, {
      method: 'POST',
      body: { text: answerText.value, authorName: answerName.value, website: answerWebsite.value },
    })

    answered.value[q.id] = { points: res.points || 0 }
    answerFor.value = null
    answerText.value = ''
  }
  catch (e) {
    answerError.value = errorMessage(e, 'No pudimos enviar tu respuesta. Inténtalo de nuevo.')
  }
  finally {
    answering.value = false
  }
}

const pointsHint = computed(() => {
  const p = program.value.points
  if (!p.enabled || !p.answerPoints)
    return ''
  const amount = formatMundipesos(p.answerPoints)

  return isLoggedIn.value
    ? `Gana ${amount} mundipesos si tu respuesta se publica (mínimo ${p.minLength} caracteres).`
    : `Inicia sesión y gana ${amount} mundipesos por cada respuesta publicada.`
})

// ------------------------------------------------------------------ votes

const vote = async (type: 'Q' | 'A', item: Question | Answer) => {
  // optimistic: the button answers at once, the server has the last word
  const before = { votes: item.votes, voted: item.voted }

  item.voted = !item.voted
  item.votes += item.voted ? 1 : -1
  try {
    const res = await $fetch<any>('/api/qna/votes', { method: 'POST', body: { targetType: type, targetId: item.id } })

    item.votes = res.votes
    item.voted = res.voted
  }
  catch {
    item.votes = before.votes
    item.voted = before.voted
  }
}

// ------------------------------------------------------------------ formatting

const MONTHS = ['ene.', 'feb.', 'mar.', 'abr.', 'may.', 'jun.', 'jul.', 'ago.', 'sep.', 'oct.', 'nov.', 'dic.']

/** "2026-12-14 09:25:00" (Chile time, as stored) -> "14 dic. 2026" */
const formatDate = (value: string) => {
  const [y, m, d] = String(value || '').slice(0, 10).split('-').map(Number)

  return y ? `${d} ${MONTHS[m - 1]} ${y}` : ''
}

/**
 * The server sends this product's questions first, then those of the other products of its model (other graphics of
 * an AGV K1...). A heading opens each group: "Sobre este producto" only when both groups exist, the model's always.
 * A question opened from an email link comes first wherever it belongs, so it gets no heading of its own.
 */
const groupHeading = (index: number) => {
  const q = questions.value[index]
  if (q.id === pinnedId.value)
    return null
  const prev = questions.value.slice(0, index).reverse().find(x => x.id !== pinnedId.value)
  if (prev && prev.scope === q.scope)
    return null
  if (q.scope === 'MODEL')
    return modelName.value ? `Sobre otras versiones de ${modelName.value}` : 'Sobre otras versiones de este modelo'
  const hasModelGroup = totalQuestions.value > productQuestions.value

  return hasModelGroup ? 'Sobre este producto' : null
}

const countLabel = computed(() => {
  const q = totalQuestions.value
  const a = totalAnswers.value

  return `${q} ${q === 1 ? 'pregunta' : 'preguntas'} y ${a} ${a === 1 ? 'respuesta' : 'respuestas'}`
})

onMounted(async () => {
  try {
    program.value = await $fetch<Program>('/api/qna/program')
  }
  catch { /* defaults: points off */ }
  await load()
  if (pinnedId.value) {
    await nextTick()
    document.getElementById(`pregunta-${pinnedId.value}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }
})
</script>

<template>
  <section
    id="preguntas"
    class="qna-section"
  >
    <div class="qna-title">
      <h2>Preguntas y respuestas</h2>
      <span class="qna-title-bar" />
      <p
        v-if="totalQuestions > 0"
        class="qna-count"
      >
        {{ countLabel }}
      </p>
    </div>

    <!-- Ask / search -->
    <div class="qna-ask">
      <label
        for="qna-ask-input"
        class="qna-ask__label"
      >¿Tienes una pregunta sobre este producto? Pregúntale a quienes lo tienen.</label>
      <VTextarea
        id="qna-ask-input"
        v-model="draft"
        variant="outlined"
        rows="1"
        auto-grow
        :counter="draft.length > program.questionMax * 0.8 ? program.questionMax : undefined"
        :maxlength="program.questionMax"
        placeholder="Escribe tu pregunta…"
        clearable
        hide-details="auto"
        density="comfortable"
        :error-messages="askError"
        @click:clear="clearDraft"
        @keydown.enter.exact.prevent="ask"
      />
      <!-- people never see this field; bots fill it -->
      <input
        v-model="website"
        class="qna-hp"
        type="text"
        name="website"
        tabindex="-1"
        autocomplete="off"
        aria-hidden="true"
      >
      <div class="qna-ask__hint">
        <VIcon
          icon="tabler-info-circle"
          size="14"
        />
        Empieza a escribir y verás las respuestas que ya existen.
      </div>

      <div class="qna-ask__actions">
        <span
          v-if="searchTerm && !loading"
          class="qna-ask__results"
        >
          {{ total === 0 ? 'Sin resultados' : `${total} ${total === 1 ? 'pregunta relacionada' : 'preguntas relacionadas'}` }}
        </span>
        <span v-else />
        <div class="qna-ask__submit">
          <span
            v-if="searchTerm && total === 0 && !loading"
            class="qna-ask__revise"
          >Revisa tu búsqueda o</span>
          <VBtn
            color="primary"
            :loading="asking"
            :disabled="!canAsk"
            append-icon="tabler-chevron-right"
            @click="ask"
          >
            Enviar pregunta
          </VBtn>
        </div>
      </div>

      <VAlert
        v-if="askDone"
        type="success"
        variant="tonal"
        density="compact"
        class="mt-3"
        closable
        @click:close="askDone = null"
      >
        <strong>¡Gracias! Recibimos tu pregunta.</strong>
        La publicaremos después de revisarla.
        <template v-if="askDone.subscribed && askDone.email">
          Te avisaremos a {{ askDone.email }} cuando alguien responda.
        </template>
        <template v-else-if="askDone.email">
          Confirma tu correo ({{ askDone.email }}) para recibir las respuestas.
        </template>
        <template v-else>
          Vuelve a esta página para ver las respuestas.
        </template>
      </VAlert>
    </div>

    <!-- List -->
    <div
      v-if="totalQuestions > 0 || questions.length > 0"
      class="qna-toolbar"
    >
      <span class="qna-toolbar__title">{{ searchTerm ? 'Resultados' : 'Preguntas de clientes' }}</span>
      <VSelect
        v-model="sort"
        :items="SORTS"
        density="compact"
        variant="outlined"
        hide-details
        class="qna-toolbar__sort"
        aria-label="Ordenar preguntas"
      />
    </div>

    <div
      v-if="loading && questions.length === 0"
      class="qna-state"
    >
      <VProgressCircular
        indeterminate
        size="28"
        color="primary"
      />
    </div>

    <VAlert
      v-else-if="loadError"
      type="warning"
      variant="tonal"
      density="compact"
    >
      No pudimos cargar las preguntas.
      <VBtn
        variant="text"
        size="small"
        @click="load"
      >
        Reintentar
      </VBtn>
    </VAlert>

    <p
      v-else-if="totalQuestions === 0 && !searchTerm"
      class="qna-state qna-state--empty"
    >
      Aún no hay preguntas sobre este producto. ¡Sé el primero en preguntar!
    </p>

    <ul
      v-else
      class="qna-list"
      :class="{ 'qna-list--loading': loading }"
    >
      <template
        v-for="(q, index) in questions"
        :key="q.id"
      >
      <li
        v-if="groupHeading(index)"
        class="qna-group"
      >
        {{ groupHeading(index) }}
      </li>
      <li
        :id="`pregunta-${q.id}`"
        class="qna-item"
        :class="{ 'qna-item--pinned': q.id === pinnedId }"
      >
        <button
          type="button"
          class="qna-vote"
          :class="{ 'qna-vote--on': q.voted }"
          :aria-pressed="q.voted"
          :aria-label="`Pregunta útil, ${q.votes} votos`"
          @click="vote('Q', q)"
        >
          <VIcon
            :icon="q.voted ? 'tabler-triangle-filled' : 'tabler-triangle'"
            size="18"
          />
          <span>{{ q.votes }}</span>
        </button>

        <div class="qna-item__body">
          <h3 class="qna-question">
            {{ q.text }}
          </h3>
          <!-- Asked on another version of the model: which one, with its picture -->
          <component
            :is="q.product.url ? 'NuxtLink' : 'div'"
            v-if="q.product"
            :to="q.product.url || undefined"
            class="qna-about"
          >
            <img
              v-if="q.product.imageUrl"
              :src="q.product.imageUrl"
              :alt="q.product.name"
              class="qna-about__img"
              loading="lazy"
              width="64"
              height="64"
            >
            <span
              v-else
              class="qna-about__img qna-about__img--empty"
            />
            <span class="qna-about__text">
              <span class="qna-about__label">Sobre</span>
              <span class="qna-about__name">{{ q.product.name }}</span>
            </span>
          </component>
          <div class="qna-meta">
            {{ q.authorName || 'Anónimo' }} · {{ formatDate(q.date) }}
          </div>

          <div
            v-for="a in visibleAnswers(q)"
            :key="a.id"
            class="qna-answer"
            :class="{ 'qna-answer--staff': a.isStaff }"
          >
            <p class="qna-answer__text">
              {{ a.text }}
            </p>
            <div class="qna-meta">
              <VChip
                v-if="a.isStaff"
                size="x-small"
                color="primary"
                label
                class="mr-1"
              >
                Equipo Motomundi
              </VChip>
              <template v-else>
                {{ a.authorName || 'Anónimo' }}
              </template>
              <VChip
                v-if="a.verifiedBuyer"
                size="x-small"
                color="success"
                variant="tonal"
                label
                prepend-icon="tabler-circle-check"
                class="mx-1"
              >
                Compró este producto
              </VChip>
              · {{ formatDate(a.date) }}
              <button
                type="button"
                class="qna-helpful"
                :class="{ 'qna-helpful--on': a.voted }"
                :aria-pressed="a.voted"
                @click="vote('A', a)"
              >
                <VIcon
                  :icon="a.voted ? 'tabler-thumb-up-filled' : 'tabler-thumb-up'"
                  size="14"
                />
                Útil ({{ a.votes }})
              </button>
            </div>
          </div>

          <button
            v-if="q.answers.length > ANSWERS_SHOWN"
            type="button"
            class="qna-link"
            @click="expanded[q.id] = !expanded[q.id]"
          >
            {{ expanded[q.id] ? 'Ver menos respuestas' : `Ver ${q.answers.length - ANSWERS_SHOWN} respuestas más` }}
          </button>

          <div class="qna-item__actions">
            <VBtn
              v-if="!answered[q.id]"
              variant="outlined"
              size="small"
              prepend-icon="tabler-message-reply"
              @click="openAnswer(q)"
            >
              {{ q.answers.length === 0 ? 'Sé el primero en responder' : 'Responder' }}
            </VBtn>
            <span
              v-else
              class="qna-thanks"
            >
              <VIcon
                icon="tabler-circle-check"
                color="success"
                size="16"
              />
              ¡Gracias! Publicaremos tu respuesta después de revisarla.
              <template v-if="answered[q.id].points > 0">
                Si se publica, ganarás {{ formatMundipesos(answered[q.id].points) }} mundipesos.
              </template>
            </span>
          </div>

          <div
            v-if="answerFor === q.id"
            class="qna-answer-form"
          >
            <VTextarea
              v-model="answerText"
              variant="outlined"
              rows="3"
              auto-grow
              :maxlength="program.answerMax"
              placeholder="Cuéntanos tu experiencia con el producto"
              hide-details="auto"
              :error-messages="answerError"
              autofocus
            />
            <input
              v-model="answerWebsite"
              class="qna-hp"
              type="text"
              name="website"
              tabindex="-1"
              autocomplete="off"
              aria-hidden="true"
            >
            <VTextField
              v-if="!isLoggedIn"
              v-model="answerName"
              label="Tu nombre o apodo (opcional)"
              variant="outlined"
              density="compact"
              maxlength="40"
              hide-details
              class="mt-3"
            />
            <p
              v-if="pointsHint"
              class="qna-points"
            >
              <VIcon
                icon="tabler-coins"
                size="16"
              />
              {{ pointsHint }}
              <NuxtLink
                v-if="!isLoggedIn"
                :to="`/login?redirect=${encodeURIComponent(route.fullPath)}`"
              >Iniciar sesión</NuxtLink>
            </p>
            <div class="qna-answer-form__actions">
              <VBtn
                variant="text"
                size="small"
                @click="answerFor = null"
              >
                Cancelar
              </VBtn>
              <VBtn
                color="primary"
                size="small"
                :loading="answering"
                :disabled="answerText.trim().length < program.answerMin"
                @click="sendAnswer(q)"
              >
                Enviar respuesta
              </VBtn>
            </div>
          </div>
        </div>
      </li>
      </template>
    </ul>

    <div
      v-if="questions.length < total && !loadError"
      class="qna-more"
    >
      <VBtn
        variant="outlined"
        :loading="loadingMore"
        @click="loadMore"
      >
        Ver más preguntas ({{ total - questions.length }})
      </VBtn>
    </div>

    <QnaEmailDialog
      v-if="lastQuestion"
      v-model="emailDialog"
      :question-id="lastQuestion.id"
      :edit-token="lastQuestion.editToken"
      @subscribed="onSubscribed"
    />
  </section>
</template>

<style scoped>
.qna-section {
  --qa-dark: #111827;
  --qa-text: #374151;
  --qa-muted: #6b7280;
  --qa-border: #e5e7eb;
  --qa-surface: #f8f9fa;

  max-width: 1152px;
  margin: 0 auto;
  padding: 24px 16px 56px;
  color: var(--qa-dark);
}

.qna-title {
  margin-bottom: 28px;
  text-align: center;
}

.qna-title h2 {
  margin: 0;
  color: var(--qa-dark);
  font-size: 1.75rem;
  font-weight: 800;
  letter-spacing: -0.01em;
  line-height: 1.2;
  text-transform: uppercase;
}

.qna-title-bar {
  display: block;
  width: 48px;
  height: 4px;
  border-radius: 999px;
  margin: 10px auto 0;
  background: rgb(var(--v-theme-primary));
}

.qna-count {
  margin: 12px 0 0;
  color: var(--qa-muted);
  font-size: 0.9rem;
}

.qna-ask {
  max-width: 760px;
  margin: 0 auto 32px;
}

.qna-ask__label {
  display: block;
  margin-bottom: 8px;
  color: var(--qa-text);
  font-size: 0.95rem;
  font-weight: 600;
}

.qna-ask__hint {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-top: 6px;
  color: var(--qa-muted);
  font-size: 0.78rem;
}

.qna-ask__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-top: 14px;
  margin-top: 14px;
  border-top: 1px solid var(--qa-border);
}

.qna-ask__results {
  color: var(--qa-text);
  font-size: 0.9rem;
}

.qna-ask__submit {
  display: flex;
  align-items: center;
  gap: 10px;
}

.qna-ask__revise {
  color: var(--qa-muted);
  font-size: 0.85rem;
}

.qna-hp {
  position: absolute;
  left: -10000px;
  width: 1px;
  height: 1px;
  opacity: 0;
}

.qna-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  max-width: 760px;
  padding-bottom: 10px;
  margin: 0 auto;
  border-bottom: 2px solid var(--qa-dark);
}

.qna-toolbar__title {
  font-size: 1rem;
  font-weight: 800;
}

.qna-toolbar__sort {
  max-width: 190px;
}

.qna-state {
  display: flex;
  justify-content: center;
  padding: 32px 0;
}

.qna-state--empty {
  color: var(--qa-muted);
  text-align: center;
}

.qna-list {
  max-width: 760px;
  padding: 0;
  margin: 0 auto;
  list-style: none;
  transition: opacity 0.2s;
}

.qna-list--loading {
  opacity: 0.5;
}

.qna-group {
  padding: 18px 0 6px;
  border-bottom: 1px solid var(--qa-border);
  color: var(--qa-muted);
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.qna-item {
  display: flex;
  gap: 14px;
  padding: 20px 0;
  border-bottom: 1px solid var(--qa-border);
}

.qna-item--pinned {
  padding-inline: 10px;
  border-radius: 6px;
  background: rgba(var(--v-theme-primary), 0.05);
}

.qna-vote {
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  align-items: center;
  width: 36px;
  padding-top: 2px;
  border: 0;
  background: none;
  color: rgb(var(--v-theme-primary));
  cursor: pointer;
  font-size: 0.8rem;
  font-weight: 700;
}

.qna-vote span {
  color: var(--qa-text);
}

.qna-vote--on span {
  color: rgb(var(--v-theme-primary));
}

.qna-item__body {
  flex: 1;
  min-width: 0;
}

.qna-question {
  margin: 0 0 4px;
  color: var(--qa-dark);
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.4;
  overflow-wrap: anywhere;
  white-space: pre-line;
}

.qna-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px;
  color: var(--qa-muted);
  font-size: 0.78rem;
}

.qna-about {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  margin: 6px 0 8px;
  color: inherit;
  text-decoration: none;
}

.qna-about__img {
  flex-shrink: 0;
  width: 64px;
  height: 64px;
  border-radius: 4px;
  background: #fff;
  object-fit: contain;
}

.qna-about__img--empty {
  background: var(--qa-surface);
}

.qna-about__text {
  display: flex;
  flex-direction: column;
  line-height: 1.3;
}

.qna-about__label {
  color: var(--qa-muted);
  font-size: 0.8rem;
}

.qna-about__name {
  color: rgb(var(--v-theme-primary));
  font-size: 0.9rem;
  font-weight: 700;
}

a.qna-about:hover .qna-about__name {
  text-decoration: underline;
}

.qna-answer {
  padding: 10px 0 10px 14px;
  margin-top: 12px;
  border-left: 3px solid var(--qa-border);
}

.qna-answer--staff {
  border-left-color: rgb(var(--v-theme-primary));
}

.qna-answer__text {
  margin: 0 0 4px;
  color: var(--qa-text);
  font-size: 0.92rem;
  line-height: 1.5;
  overflow-wrap: anywhere;
  white-space: pre-line;
}

.qna-helpful {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 1px 8px;
  border: 1px solid var(--qa-border);
  border-radius: 999px;
  margin-left: 8px;
  background: #fff;
  color: var(--qa-muted);
  cursor: pointer;
  font-size: 0.75rem;
}

.qna-helpful--on {
  border-color: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-primary));
}

.qna-link {
  padding: 0;
  border: 0;
  margin-top: 8px;
  background: none;
  color: rgb(var(--v-theme-primary));
  cursor: pointer;
  font-size: 0.82rem;
  font-weight: 600;
}

.qna-item__actions {
  margin-top: 12px;
}

.qna-thanks {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  color: var(--qa-text);
  font-size: 0.85rem;
}

.qna-answer-form {
  padding: 14px;
  border-radius: 6px;
  margin-top: 12px;
  background: var(--qa-surface);
}

.qna-answer-form__actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 12px;
}

.qna-points {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  margin: 10px 0 0;
  color: var(--qa-text);
  font-size: 0.8rem;
}

.qna-more {
  display: flex;
  justify-content: center;
  margin-top: 24px;
}

@media (max-width: 600px) {
  .qna-title h2 {
    font-size: 1.35rem;
  }

  .qna-ask__actions {
    flex-direction: column;
    align-items: stretch;
  }

  .qna-ask__submit {
    justify-content: space-between;
  }
}
</style>
