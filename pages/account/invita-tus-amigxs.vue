<script setup lang="ts">
interface Program {
  enabled: boolean
  percent: number
  maxPoints: number
  minOrder: number
  maxPerYear: number
  cookieDays: number
  returnDays: number
}

interface Referral {
  id: number
  friend: string
  date: string
  awardDate: string | null
  status: 'PENDING' | 'AWARDED' | 'REJECTED'
  points: number
  note: string | null
}

interface Dashboard {
  program: Program
  eligible: boolean
  reason: 'PROGRAM_OFF' | 'NO_ACCOUNT' | 'NOT_ALLOWED' | 'NO_PURCHASE' | null
  code: string | null
  stats: { invited: number, earned: number, pending: number, remainingThisYear: number } | null
  referrals: Referral[]
}

definePageMeta({
  layout: 'account',
  middleware: 'auth', // Must match the filename (auth.ts)
})

useHead({ title: 'Invita a tus amigxs' })

// ── Data ───────────────────────────────────────────────────────────────────
const { data, error, refresh, pending } = await useFetch<Dashboard>('/api/account/referrals', {
  key: 'account-referrals',
})

const program = computed<Program>(() => data.value?.program || {
  enabled: false, percent: 5, maxPoints: 15000, minOrder: 50000, maxPerYear: 10, cookieDays: 30, returnDays: 30,
})
const code = computed(() => data.value?.code || '')
const referrals = computed(() => data.value?.referrals || [])
const stats = computed(() => data.value?.stats)

const origin = useRequestURL().origin
const link = computed(() => code.value ? `${origin}/invitacion/${code.value}` : '')

// ── State ──────────────────────────────────────────────────────────────────
const generating = ref(false)
const copied = ref(false)
const snackbar = ref({ show: false, color: '', text: '', icon: '' })

function showSnack(text: string, color: string, icon: string) {
  snackbar.value = { show: true, text, color, icon }
}

// ── Create code ────────────────────────────────────────────────────────────
async function generateCode() {
  generating.value = true
  try {
    await $fetch('/api/account/referrals/code', { method: 'POST' })
    await refresh()
    showSnack('¡Tu link de invitación está listo!', 'success', 'tabler-sparkles')
  } catch (e: any) {
    showSnack(e?.data?.message || 'No pudimos crear tu link. Inténtalo de nuevo.', 'error', 'tabler-alert-circle')
  } finally {
    generating.value = false
  }
}

// ── Copy & share ───────────────────────────────────────────────────────────
// Written as an escape so the file encoding can never break it. U+FE0F asks for the color version.
const MOTORCYCLE = '\u{1F3CD}\u{FE0F}'

const shareText = computed(() =>
  `¡Te invito a Motomundi! ${MOTORCYCLE} En tu primera compra online desde ${formatCLP(program.value.minOrder)} ganas `
  + `${program.value.percent}% en mundipesos (hasta ${formatMundipesos(program.value.maxPoints)}) para tu próxima compra. `
  + `Entra con mi link: ${link.value}`,
)

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

async function copyLink() {
  if (await copyText(link.value)) {
    copied.value = true
    setTimeout(() => (copied.value = false), 2500)
  } else {
    showSnack('No se pudo copiar el link', 'error', 'tabler-alert-circle')
  }
}

function shareWhatsApp() {
  // Not wa.me: its redirect re-encodes the text and breaks emojis (shown as �)
  window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(shareText.value)}`, '_blank', 'noopener')
}

/** Instagram has no share link: the phone's share sheet (which includes Instagram) or copy. */
async function shareOther() {
  if (navigator.share) {
    try {
      await navigator.share({ title: 'Te invito a Motomundi', text: shareText.value, url: link.value })
    } catch {
      // closed by the customer
    }
    return
  }
  if (await copyText(shareText.value))
    showSnack('Mensaje copiado. Pégalo en Instagram o donde quieras.', 'info', 'tabler-brand-instagram')
  else
    showSnack('No se pudo copiar el mensaje', 'error', 'tabler-alert-circle')
}

// ── Helpers ────────────────────────────────────────────────────────────────
function formatCLP(n: number) {
  return '$' + formatMundipesos(n)
}

const formatDay = (isoDate: string | null) => isoDate?.split('-').reverse().join('-') || ''

const statusLabel: Record<Referral['status'], string> = {
  AWARDED: 'Acreditado',
  PENDING: 'En proceso',
  REJECTED: 'No válido',
}
const statusColor: Record<Referral['status'], string> = {
  AWARDED: 'success',
  PENDING: '#8a8a00',
  REJECTED: 'grey',
}
const statusIcon: Record<Referral['status'], string> = {
  AWARDED: 'tabler-circle-check',
  PENDING: 'tabler-clock',
  REJECTED: 'tabler-circle-x',
}

const blockedMessage = computed(() => {
  switch (data.value?.reason) {
    case 'NO_PURCHASE':
      return 'Para invitar amigos necesitas haber hecho al menos una compra en Motomundi. Después de tu primera compra podrás crear tu link.'
    case 'NOT_ALLOWED':
      return 'Tu cuenta no puede participar en el programa de referidos. Si crees que es un error, escríbenos.'
    default:
      return 'El programa de referidos estará disponible muy pronto.'
  }
})

// ── Content ────────────────────────────────────────────────────────────────
const steps = computed(() => [
  { icon: 'tabler-link', title: 'Crea tu link', desc: 'Genera tu link personal con un solo clic. Es tuyo para siempre.' },
  { icon: 'tabler-send', title: 'Compártelo', desc: 'Envíalo por WhatsApp, Instagram o donde prefieras a amigos que aún no compran en Motomundi.' },
  {
    icon: 'tabler-coin',
    title: 'Ganan juntos',
    desc: `Cuando tu amigo compra online, ambos reciben ${program.value.percent}% de su compra en mundipesos.`,
  },
])

const faq = computed(() => {
  const p = program.value
  return [
    {
      q: '¿Cuántos mundipesos ganamos?',
      a: `Tú y tu amigo reciben cada uno el ${p.percent}% de su primera compra en mundipesos, hasta ${formatMundipesos(p.maxPoints)} por persona. `
        + `La compra debe ser de al menos ${formatCLP(p.minOrder)} en productos; no cuentan el despacho ni los mundipesos usados. 1 mundipeso = $1.`,
    },
    {
      q: '¿Cuándo recibimos los mundipesos?',
      a: `${p.returnDays} días después de la boleta de tu amigo, si no devolvió la compra. Si devuelve una parte, calculamos sobre lo que se quedó. `
        + 'Mientras tanto verás la invitación como "En proceso".',
    },
    {
      q: '¿Con quién puedo compartir mi link?',
      a: 'Con cualquier persona que nunca haya comprado en Motomundi, ni en tienda ni online. '
        + 'No cuenta si usas otra cuenta tuya, ni si tu amigo comparte contigo email, RUT, teléfono o dirección de despacho.',
    },
    {
      q: '¿A cuántos amigos puedo invitar?',
      a: `A todos los que quieras. Recibes mundipesos por hasta ${p.maxPerYear} amigos cada 12 meses; tus amigos siempre reciben los suyos.`,
    },
    {
      q: '¿Cómo tiene que comprar mi amigo?',
      a: `Online en motomundi.cl, desde el mismo navegador donde abrió tu link y dentro de los ${p.cookieDays} días siguientes. `
        + 'Puede comprar como invitado o con su cuenta. Los mundipesos se pueden usar después en la web y en nuestras tiendas.',
    },
    {
      q: '¿Puedo publicar mi link en redes sociales?',
      a: 'Sí, en tus redes y chats. No está permitido publicarlo en sitios de cupones ni usarlo en publicidad pagada. '
        + 'Motomundi puede anular invitaciones y bloquear links usados de forma abusiva.',
    },
    {
      q: '¿Mi link vence?',
      a: 'No. Tu link es permanente y puedes compartirlo cuando quieras.',
    },
  ]
})
</script>

<template>
  <div class="invite-page">
    <!-- ── HERO BANNER ── -->
    <section class="hero-section">
      <div class="hero-bg-pattern" />
      <VContainer class="hero-content py-10 py-md-16">
        <VRow
          align="center"
          justify="center"
        >
          <VCol
            cols="12"
            md="6"
            class="text-center text-md-left"
          >
            <div class="hero-eyebrow mb-3">
              <i
                class="ti tabler-motorcycle"
                style="font-size:1.1rem"
              />
              <span class="ms-2">Programa de Referidos</span>
            </div>
            <h1 class="hero-title mb-4">
              Invita a un amigo<br>
              <span class="hero-title--accent">y ganen juntos</span>
            </h1>
            <p class="hero-subtitle mb-0">
              Comparte tu pasión por las motos: cuando un amigo hace su primera compra online en Motomundi,
              los dos reciben mundipesos.
            </p>
          </VCol>
          <VCol
            cols="12"
            md="6"
            class="d-flex justify-center justify-md-end mt-8 mt-md-0"
          >
            <div class="rewards-cards-stack">
              <!-- Friend card -->
              <div class="reward-card reward-card--friend">
                <div class="reward-card__icon-wrap">
                  <i class="ti tabler-user-plus" />
                </div>
                <div>
                  <div class="reward-card__label">
                    Tu amigo recibe
                  </div>
                  <div class="reward-card__amount">
                    {{ program.percent }}%
                  </div>
                  <div class="reward-card__sub">
                    en mundipesos en su primera compra desde {{ formatCLP(program.minOrder) }}
                  </div>
                </div>
              </div>
              <!-- You card -->
              <div class="reward-card reward-card--you">
                <div class="reward-card__icon-wrap">
                  <i class="ti tabler-wallet" />
                </div>
                <div>
                  <div class="reward-card__label">
                    Tú recibes
                  </div>
                  <div class="reward-card__amount">
                    {{ program.percent }}%
                  </div>
                  <div class="reward-card__sub">
                    de su compra, hasta {{ formatMundipesos(program.maxPoints) }} mundipesos por amigo
                  </div>
                </div>
              </div>
            </div>
          </VCol>
        </VRow>
      </VContainer>
    </section>

    <VContainer class="mt-n4 pb-16">
      <!-- ── HOW IT WORKS ── -->
      <VRow
        justify="center"
        class="mb-12"
      >
        <VCol cols="12">
          <div class="section-label d-flex justify-center mt-6 mb-8">
            <span>¿Cómo funciona?</span>
          </div>
          <VRow
            justify="center"
            class="steps-row"
          >
            <VCol
              v-for="(step, i) in steps"
              :key="i"
              cols="12"
              sm="4"
              class="text-center"
            >
              <div class="step-bubble mx-auto mb-4">
                <i :class="`ti ${step.icon}`" />
                <span class="step-number">{{ i + 1 }}</span>
              </div>
              <h3 class="step-title mb-2">
                {{ step.title }}
              </h3>
              <p class="step-desc">
                {{ step.desc }}
              </p>
            </VCol>
          </VRow>
        </VCol>
      </VRow>

      <!-- ── LINK BOX ── -->
      <VRow
        justify="center"
        class="mb-12"
      >
        <VCol
          cols="12"
          md="8"
          lg="7"
        >
          <div class="coupon-box">
            <div class="coupon-box__header">
              <i class="ti tabler-link me-2" />
              Tu link de invitación
            </div>

            <!-- State: could not load -->
            <div
              v-if="error"
              class="coupon-box__empty"
              role="alert"
            >
              <i class="ti tabler-wifi-off coupon-box__empty-icon" />
              <p class="mb-6">
                No pudimos cargar tu información. Revisa tu conexión e inténtalo de nuevo.
              </p>
              <VBtn
                color="#B21915"
                rounded="0"
                :loading="pending"
                @click="refresh()"
              >
                Reintentar
              </VBtn>
            </div>

            <!-- State: cannot invite -->
            <div
              v-else-if="!data?.eligible"
              class="coupon-box__empty"
            >
              <i class="ti tabler-lock coupon-box__empty-icon" />
              <p class="mb-6">
                {{ blockedMessage }}
              </p>
              <VBtn
                v-if="data?.reason === 'NO_PURCHASE'"
                to="/"
                color="#B21915"
                rounded="0"
                class="generate-btn"
              >
                Ir a la tienda
              </VBtn>
            </div>

            <!-- State: no code yet -->
            <div
              v-else-if="!code"
              class="coupon-box__empty"
            >
              <i class="ti tabler-qrcode coupon-box__empty-icon" />
              <p class="mb-6">
                Aún no tienes un link de invitación.<br>Presiona el botón para crear el tuyo.
              </p>
              <VBtn
                color="#B21915"
                size="large"
                rounded="0"
                :loading="generating"
                class="generate-btn"
                @click="generateCode"
              >
                <i class="ti tabler-sparkles me-2" />
                Crear mi link
              </VBtn>
            </div>

            <!-- State: code ready -->
            <div
              v-else
              class="coupon-box__code-wrap"
            >
              <div class="coupon-dashes">
                <span
                  v-for="n in 4"
                  :key="n"
                  class="coupon-dash"
                />
              </div>
              <div class="coupon-code-display">
                <span class="coupon-code-text">{{ code }}</span>
                <VBtn
                  variant="text"
                  size="small"
                  class="copy-btn"
                  :color="copied ? 'success' : '#B21915'"
                  :aria-label="copied ? 'Link copiado' : 'Copiar link'"
                  @click="copyLink"
                >
                  <i
                    :class="`ti ${copied ? 'tabler-check' : 'tabler-copy'}`"
                    style="font-size:1.2rem"
                  />
                </VBtn>
              </div>
              <div class="coupon-dashes">
                <span
                  v-for="n in 4"
                  :key="n"
                  class="coupon-dash"
                />
              </div>

              <p class="link-text mt-3">
                {{ link }}
              </p>

              <VSlideYTransition>
                <div
                  v-if="copied"
                  class="copied-feedback mt-2"
                >
                  <i class="ti tabler-circle-check me-1" />
                  ¡Link copiado!
                </div>
              </VSlideYTransition>

              <div class="share-section mt-6">
                <p class="share-label mb-3">
                  Comparte tu link
                </p>
                <div class="share-buttons">
                  <VBtn
                    variant="outlined"
                    rounded="lg"
                    size="small"
                    class="share-btn me-2 mb-2"
                    style="--ch-color: #25D366"
                    @click="shareWhatsApp"
                  >
                    <i class="ti tabler-brand-whatsapp me-1" />
                    WhatsApp
                  </VBtn>
                  <VBtn
                    variant="outlined"
                    rounded="lg"
                    size="small"
                    class="share-btn me-2 mb-2"
                    style="--ch-color: #E1306C"
                    @click="shareOther"
                  >
                    <i class="ti tabler-brand-instagram me-1" />
                    Instagram y más
                  </VBtn>
                  <VBtn
                    variant="outlined"
                    rounded="lg"
                    size="small"
                    class="share-btn me-2 mb-2"
                    style="--ch-color: #B21915"
                    @click="copyLink"
                  >
                    <i class="ti tabler-link me-1" />
                    Copiar link
                  </VBtn>
                </div>
              </div>
            </div>
          </div>
        </VCol>
      </VRow>

      <!-- ── FRIENDS LIST ── -->
      <VRow
        v-if="data?.eligible || referrals.length > 0"
        justify="center"
        class="mb-12"
      >
        <VCol
          cols="12"
          md="10"
          lg="9"
        >
          <div class="section-label mb-6">
            <span>Mis amigos invitados</span>
          </div>

          <div
            v-if="referrals.length === 0"
            class="empty-friends"
          >
            <i class="ti tabler-users empty-friends__icon" />
            <p>Aún ninguno de tus amigos ha comprado con tu link.<br>¡Compártelo y empieza a ganar!</p>
          </div>

          <div v-else>
            <div class="friends-summary mb-6">
              <div class="friends-summary__stat">
                <i class="ti tabler-users me-2" />
                <span>{{ stats?.invited || 0 }} {{ stats?.invited === 1 ? 'amigo invitado' : 'amigos invitados' }}</span>
              </div>
              <div class="friends-summary__stat friends-summary__stat--earned">
                <i class="ti tabler-coin me-2" />
                <span>{{ formatMundipesos(stats?.earned || 0) }} mundipesos ganados</span>
              </div>
              <div
                v-if="stats?.pending"
                class="friends-summary__stat"
              >
                <i class="ti tabler-clock me-2" />
                <span>{{ formatMundipesos(stats.pending) }} en proceso</span>
              </div>
            </div>

            <p
              v-if="stats && stats.remainingThisYear === 0"
              class="cap-note mb-4"
            >
              Llegaste al máximo de {{ program.maxPerYear }} amigos premiados en los últimos 12 meses.
              Tus amigos siguen recibiendo sus mundipesos.
            </p>

            <VTable class="friends-table">
              <thead>
                <tr>
                  <th>Amigo</th>
                  <th>Fecha de compra</th>
                  <th>Estado</th>
                  <th class="text-right">
                    Tus mundipesos
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="friend in referrals"
                  :key="friend.id"
                >
                  <td>
                    <div class="friend-name-cell">
                      <div class="friend-avatar">
                        {{ friend.friend[0] }}
                      </div>
                      <span>{{ friend.friend }}</span>
                    </div>
                  </td>
                  <td class="text-medium-emphasis">
                    {{ formatDay(friend.date) }}
                  </td>
                  <td>
                    <VChip
                      size="small"
                      :color="statusColor[friend.status]"
                      variant="tonal"
                      rounded="lg"
                    >
                      <i
                        :class="`ti ${statusIcon[friend.status]} me-1`"
                        style="font-size:.85rem"
                      />
                      {{ statusLabel[friend.status] }}
                    </VChip>
                    <div
                      v-if="friend.note"
                      class="friend-note"
                    >
                      {{ friend.note }}
                    </div>
                  </td>
                  <td class="text-right">
                    <span
                      v-if="friend.status === 'AWARDED'"
                      class="earned-amount"
                    >+{{ formatMundipesos(friend.points) }}</span>
                    <span
                      v-else-if="friend.status === 'PENDING' && friend.points > 0"
                      class="text-medium-emphasis"
                      title="Se acreditan cuando termina el plazo de devolución"
                    >≈ {{ formatMundipesos(friend.points) }}</span>
                    <span
                      v-else
                      class="text-medium-emphasis"
                    >—</span>
                  </td>
                </tr>
              </tbody>
            </VTable>
          </div>
        </VCol>
      </VRow>

      <!-- ── FAQ ── -->
      <VRow justify="center">
        <VCol
          cols="12"
          md="10"
          lg="8"
        >
          <div class="section-label mb-6">
            <span>Preguntas frecuentes</span>
          </div>
          <VExpansionPanels
            variant="accordion"
            class="faq-panels"
          >
            <VExpansionPanel
              v-for="(item, i) in faq"
              :key="i"
              class="faq-panel"
              rounded="lg"
            >
              <VExpansionPanelTitle class="faq-question">
                <div class="d-flex align-center">
                  <span class="faq-q-icon me-3"><i class="ti tabler-help-circle" /></span>
                  {{ item.q }}
                </div>
              </VExpansionPanelTitle>
              <VExpansionPanelText class="faq-answer">
                {{ item.a }}
              </VExpansionPanelText>
            </VExpansionPanel>
          </VExpansionPanels>
        </VCol>
      </VRow>
    </VContainer>

    <!-- ── SNACKBAR ── -->
    <VSnackbar
      v-model="snackbar.show"
      :color="snackbar.color"
      rounded="lg"
      timeout="3000"
      location="bottom right"
    >
      <i :class="`ti ${snackbar.icon} me-2`" />
      {{ snackbar.text }}
    </VSnackbar>
  </div>
</template>

<style scoped>

.v-container {
  width: 100%;
}
/* ── PAGE BASE ─────────────────────────────────────────────────────────── */
.invite-page {
  --brand:       #B21915;
  --brand-dark:  #8a100d;
  --brand-light: rgba(178, 25, 21, 0.08);
  color: #1a1a1a;
  overflow-x: hidden;
}

/* ── HERO ──────────────────────────────────────────────────────────────── */
.hero-section {
  background: #1a1a1a;
  color: #fff;
  position: relative;
  overflow: hidden;
}

.hero-bg-pattern {
  position: absolute;
  inset: 0;
  background-image:
    repeating-linear-gradient(
      -45deg,
      transparent,
      transparent 28px,
      rgba(255,255,255,.025) 28px,
      rgba(255,255,255,.025) 30px
    );
  pointer-events: none;
}

.hero-bg-pattern::after {
  content: '';
  position: absolute;
  right: -120px;
  top: -80px;
  width: 520px;
  height: 520px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(178,25,21,.35) 0%, transparent 70%);
  pointer-events: none;
}

.hero-content { position: relative; z-index: 1; }

.hero-eyebrow {
  display: inline-flex;
  align-items: center;
  background: rgba(178,25,21,.2);
  border: 1px solid rgba(178,25,21,.5);
  color: #f87171;
  padding: 5px 14px;
  border-radius: 100px;
  font-size: .82rem;
  font-weight: 600;
  letter-spacing: .04em;
  text-transform: uppercase;
}

.hero-title {
  font-size: clamp(2rem, 5vw, 3.2rem);
  font-weight: 800;
  line-height: 1.15;
  color: #fff;
}

.hero-title--accent {
  color: var(--brand);
}

.hero-subtitle {
  font-size: 1.05rem;
  color: rgba(255,255,255,.72);
  max-width: 440px;
  line-height: 1.65;
}

/* ── REWARD CARDS ──────────────────────────────────────────────────────── */
.rewards-cards-stack {
  position: relative;
  width: 300px;
}

.reward-card {
  display: flex;
  align-items: center;
  gap: 16px;
  border-radius: 16px;
  padding: 20px 24px;
  backdrop-filter: blur(12px);
  border: 1px solid rgba(255,255,255,.12);
  transition: transform .25s;
}

.reward-card:hover { transform: translateY(-3px); }

.reward-card--friend {
  background: rgba(255,255,255,.1);
  margin-bottom: -16px;
  margin-left: 24px;
  position: relative;
  z-index: 1;
}

.reward-card--you {
  background: var(--brand);
  position: relative;
  z-index: 2;
  margin-right: 24px;
  box-shadow: 0 16px 48px rgba(178,25,21,.45);
}

.reward-card__icon-wrap {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: rgba(255,255,255,.18);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  font-size: 1.4rem;
  color: #fff;
}

.reward-card__label {
  font-size: .75rem;
  font-weight: 600;
  letter-spacing: .06em;
  text-transform: uppercase;
  color: rgba(255,255,255,.75);
}

.reward-card__amount {
  font-size: 1.75rem;
  font-weight: 800;
  color: #fff;
  line-height: 1.2;
}

.reward-card__sub {
  font-size: .75rem;
  color: rgba(255,255,255,.7);
  margin-top: 2px;
}

/* ── SECTION LABEL ─────────────────────────────────────────────────────── */
.section-label {
  display: flex;
  align-items: center;
  gap: 12px;
}

.section-label span {
  font-size: 1.4rem;
  font-weight: 700;
  color: #111;
}

.section-label::before,
.section-label::after {
  content: '';
  flex: 1;
  height: 1px;
  background: #e5e5e5;
}

.text-center.section-label::before,
.text-center.section-label::after {
  max-width: 80px;
}

/* ── STEPS ─────────────────────────────────────────────────────────────── */
.steps-row { position: relative; }

.step-bubble {
  width: 72px;
  height: 72px;
  border-radius: 50%;
  background: var(--brand-light);
  border: 2px solid var(--brand);
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  font-size: 1.6rem;
  color: var(--brand);
  transition: background .2s, box-shadow .2s;
}

.step-bubble:hover {
  background: var(--brand);
  color: #fff;
  box-shadow: 0 8px 24px rgba(178,25,21,.3);
}

.step-number {
  position: absolute;
  top: -6px;
  right: -6px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: var(--brand);
  color: #fff;
  font-size: .7rem;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 2px solid #fff;
  pointer-events: none;
}

.step-bubble:hover .step-number {
  background: #fff;
  color: var(--brand);
}

.step-title {
  font-size: 1rem;
  font-weight: 700;
  color: #111;
}

.step-desc {
  font-size: .9rem;
  color: #555;
  line-height: 1.55;
}

.step-connector {
  position: absolute;
  top: 36px;
  right: -50%;
  width: 100%;
  height: 2px;
  background: linear-gradient(90deg, var(--brand), transparent);
  pointer-events: none;
}

/* ── COUPON BOX ─────────────────────────────────────────────────────────── */
.coupon-box {
  border-radius: 0px;
  border: 2px solid #ebebeb;
  overflow: hidden;
  background: #fff;
  box-shadow: 0 4px 32px rgba(0,0,0,.06);
}

.coupon-box__header {
  background: #222;
  color: #fff;
  padding: 14px 24px;
  font-weight: 700;
  font-size: .95rem;
  display: flex;
  align-items: center;
  letter-spacing: .02em;
}

.coupon-box__header i { font-size: 1.15rem; color: var(--brand); }

.coupon-box__empty {
  padding: 48px 32px;
  text-align: center;
  color: #666;
  line-height: 1.6;
}

.coupon-box__empty-icon {
  font-size: 4rem;
  color: #d0d0d0;
  display: block;
  margin: 0 auto 20px;
}

.generate-btn {
  font-weight: 700 !important;
  letter-spacing: .04em !important;
  text-transform: uppercase !important;
  padding: 0 32px !important;
}

.coupon-box__code-wrap {
  padding: 32px;
  text-align: center;
}

/* Dashed cut line */
.coupon-dashes {
  display: flex;
  gap: 12px;
  justify-content: center;
  margin: 8px 0;
}
.coupon-dash {
  width: 28px;
  height: 3px;
  border-radius: 2px;
  background: #e0e0e0;
}

.coupon-code-display {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  background: var(--brand-light);
  border: 2px dashed var(--brand);
  border-radius: 12px;
  padding: 14px 28px;
  margin: 12px 0;
}

.coupon-code-text {
  font-size: 1.9rem;
  font-weight: 800;
  letter-spacing: .18em;
  color: var(--brand);
}

.copy-btn {
  border-radius: 8px !important;
}

.copied-feedback {
  color: #16a34a;
  font-size: .85rem;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
}

.share-label {
  font-size: .85rem;
  font-weight: 600;
  color: #888;
  text-transform: uppercase;
  letter-spacing: .06em;
}

.share-btn {
  border-color: var(--ch-color) !important;
  color: var(--ch-color) !important;
  font-weight: 600 !important;
  font-size: .82rem !important;
}

.share-btn:hover {
  background: color-mix(in srgb, var(--ch-color) 10%, transparent) !important;
}

/* ── FRIENDS ─────────────────────────────────────────────────────────────── */
.empty-friends {
  text-align: center;
  padding: 48px 24px;
  border-radius: 16px;
  border: 2px dashed #e0e0e0;
  color: #999;
  line-height: 1.65;
}

.empty-friends__icon {
  font-size: 3.5rem;
  display: block;
  margin: 0 auto 16px;
  color: #ccc;
}

.friends-summary {
  display: flex;
  gap: 24px;
  flex-wrap: wrap;
}

.friends-summary__stat {
  display: inline-flex;
  align-items: center;
  background: #f5f5f5;
  border-radius: 10px;
  padding: 10px 18px;
  font-weight: 600;
  font-size: .9rem;
  color: #444;
}

.friends-summary__stat--earned {
  background: var(--brand-light);
  color: var(--brand);
  border: 1px solid rgba(178,25,21,.2);
}

.friends-table {
  
  overflow: hidden;
  border: 1px solid #ebebeb !important;
}

.friends-table th {
  background: #f9f9f9 !important;
  font-weight: 700 !important;
  font-size: .8rem !important;
  letter-spacing: .05em !important;
  text-transform: uppercase !important;
  color: #777 !important;
  padding: 14px 16px !important;
}

.friends-table td {
  padding: 14px 16px !important;
  border-bottom: 1px solid #f0f0f0 !important;
  font-size: .92rem !important;
}

.friend-name-cell {
  display: flex;
  align-items: center;
  gap: 10px;
}

.friend-avatar {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: var(--brand);
  color: #fff;
  font-weight: 700;
  font-size: .9rem;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.earned-amount {
  font-weight: 700;
  color: #16a34a;
}

/* ── FAQ ─────────────────────────────────────────────────────────────────── */
.faq-panels {
  gap: 8px;
  display: flex;
  flex-direction: column;
}

.faq-panel {
  border: 1px solid #e8e8e8 !important;
  box-shadow: none !important;
  margin-bottom: 0 !important;
}

.faq-panel::before { display: none !important; }

.faq-question {
  font-weight: 600 !important;
  font-size: .95rem !important;
  color: #111 !important;
  min-height: 60px !important;
}

.faq-q-icon {
  color: var(--brand);
  font-size: 1.1rem;
  flex-shrink: 0;
}

.faq-answer :deep(.v-expansion-panel-text__wrapper) {
  padding-top: 0 !important;
}

.faq-answer {
  color: #555 !important;
  font-size: .92rem !important;
  line-height: 1.7 !important;
  padding-left: calc(16px + 1.1rem + 12px) !important; /* align with question text */
}

/* ── REFERRALS ──────────────────────────────────────────────────────────── */
.link-text {
  color: #666;
  font-size: .85rem;
  overflow-wrap: anywhere;
  margin-bottom: 0;
}

.friend-note {
  color: #777;
  font-size: .78rem;
  margin-top: 4px;
}

.cap-note {
  color: #555;
  font-size: .9rem;
}
</style>
