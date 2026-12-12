<script setup lang="ts">
interface Program {
  enabled: boolean
  percent: number
  maxPoints: number
  minOrder: number
  cookieDays: number
  returnDays: number
}

interface Validation {
  valid: boolean
  code?: string
  referrerName?: string
  program?: Program
}

const route = useRoute()

const { data } = await useFetch<Validation>('/api/referrals/validate', {
  query: { code: String(route.params.code || '') },
  key: `referral-${route.params.code}`,
})

const valid = computed(() => !!data.value?.valid && !!data.value?.program?.enabled)
const program = computed(() => data.value?.program)

// The link is kept in this browser; the checkout sends it with the friend's first order
if (valid.value && data.value?.code) {
  const referral = useCookie('mm_ref', {
    maxAge: 60 * 60 * 24 * (program.value?.cookieDays || 30),
    path: '/',
    sameSite: 'lax',
  })
  referral.value = data.value.code
}

const formatCLP = (n: number) => '$' + formatMundipesos(n)

useHead({
  title: valid.value ? `${data.value?.referrerName} te invita a Motomundi` : 'Invitación a Motomundi',
  meta: [{ name: 'robots', content: 'noindex' }],
})
</script>

<template>
  <div class="invitation">
    <section class="invitation__hero">
      <VContainer class="py-10 py-md-16">
        <template v-if="valid && program">
          <span class="invitation__eyebrow">Invitación</span>
          <h1>{{ data?.referrerName }} te invita a Motomundi</h1>
          <p class="invitation__lead">
            En tu primera compra online desde {{ formatCLP(program.minOrder) }} recibes
            <strong>{{ program.percent }}% en mundipesos</strong> (hasta {{ formatMundipesos(program.maxPoints) }})
            para usar en tu próxima compra.
          </p>
          <VBtn
            to="/"
            color="#B21915"
            size="large"
            rounded="0"
            class="invitation__cta"
          >
            Ir a la tienda
          </VBtn>
        </template>

        <template v-else>
          <h1>Esta invitación no es válida</h1>
          <p class="invitation__lead">
            El link puede estar incompleto o el programa no está disponible. Igual puedes visitar nuestra tienda.
          </p>
          <VBtn
            to="/"
            color="#B21915"
            size="large"
            rounded="0"
            class="invitation__cta"
          >
            Ir a la tienda
          </VBtn>
        </template>
      </VContainer>
    </section>

    <VContainer
      v-if="valid && program"
      class="invitation__terms py-10"
    >
      <h2>¿Cómo funciona?</h2>
      <ol>
        <li>Compra en motomundi.cl desde este mismo navegador dentro de los próximos {{ program.cookieDays }} días.</li>
        <li>Tu compra debe ser de al menos {{ formatCLP(program.minOrder) }} en productos (sin contar el despacho).</li>
        <li>
          {{ program.returnDays }} días después de tu boleta sumamos tus mundipesos, y también los de quien te invitó.
        </li>
      </ol>
      <p class="invitation__fine">
        Válido solo para personas que nunca han comprado en Motomundi, ni en tienda ni online.
        Si devuelves la compra, los mundipesos no se entregan. 1 mundipeso = $1.
      </p>
    </VContainer>
  </div>
</template>

<style scoped>
.invitation { color: #1a1a1a; }
.invitation__hero {
  position: relative;
  min-height: 370px;
  display: flex;
  flex-direction: column;
  justify-content: center;

  /* 1. Gradient overlay on the left for text contrast + 2. Anchor image to the right */
  background:
    linear-gradient(90deg, rgba(15, 20, 25, 0.85) 0%, rgba(15, 20, 25, 0.45) 55%, rgba(15, 20, 25, 0.1) 100%),
    url("/cms/referrer-hero.jpg") right center / cover no-repeat;

  color: #fff;
  padding: 2rem; /* Adjust to match your site's container padding */
}
.invitation__eyebrow {
  border: 1px solid rgba(178, 25, 21, .6);
  color: #f87171;
  display: inline-block;
  font-size: .8rem;
  font-weight: 600;
  letter-spacing: .06em;
  margin-bottom: 12px;
  padding: 4px 12px;
  text-transform: uppercase;
}

.invitation h1 {
  font-family: 'Barlow Condensed', sans-serif;
  font-size: clamp(2rem, 5vw, 3rem);
  font-weight: 800;
  line-height: 1.1;
  margin: 0 0 16px;
  max-width: 720px;
  color: #fff;
}

.invitation__lead {
  color: rgba(255, 255, 255, .8);
  font-size: 1.1rem;
  line-height: 1.6;
  margin-bottom: 28px;
  max-width: 560px;
}

.invitation__lead strong { color: #fff; }

.invitation__cta {
  font-weight: 700 !important;
  letter-spacing: .04em !important;
}

.invitation__terms { max-width: 760px; }

.invitation__terms h2 {
  font-family: 'Barlow Condensed', sans-serif;
  font-size: 1.6rem;
  margin-bottom: 12px;
}

.invitation__terms ol {
  line-height: 1.7;
  padding-left: 20px;
}

.invitation__fine {
  color: #555;
  font-size: .9rem;
  margin-top: 16px;
}
</style>
