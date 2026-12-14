<script setup lang="ts">
/**
 * Link of the confirmation email of "Preguntas y respuestas" (qna.ailoo.cl).
 * Confirmed from the browser (POST after the page loads), so mail scanners that only open links confirm nothing.
 */
const route = useRoute()
const state = ref<'loading' | 'ok' | 'error'>('loading')
const email = ref<string | null>(null)
const already = ref(false)

useHead({ title: 'Confirma tu correo – Motomundi', meta: [{ name: 'robots', content: 'noindex' }] })

onMounted(async () => {
  try {
    const res = await $fetch<any>('/api/qna/contacts/confirm', {
      method: 'POST',
      body: { token: String(route.query.token || '') },
    })

    email.value = res.email
    already.value = !!res.alreadyConfirmed
    state.value = 'ok'
  }
  catch {
    state.value = 'error'
  }
})
</script>

<template>
  <VContainer class="qna-page">
    <VProgressCircular
      v-if="state === 'loading'"
      indeterminate
      color="primary"
    />

    <template v-else-if="state === 'ok'">
      <VIcon
        icon="tabler-circle-check"
        size="56"
        color="success"
      />
      <h1>{{ already ? 'Tu correo ya estaba confirmado' : '¡Listo! Confirmaste tu correo' }}</h1>
      <p>
        Te avisaremos<template v-if="email">
          a {{ email }}
        </template> cuando alguien responda tu pregunta. Las preguntas se publican después de una revisión.
      </p>
      <VBtn
        to="/"
        color="primary"
      >
        Seguir comprando
      </VBtn>
    </template>

    <template v-else>
      <VIcon
        icon="tabler-alert-circle"
        size="56"
        color="warning"
      />
      <h1>El link no es válido</h1>
      <p>Puede que esté incompleto. Copia el link completo del correo o vuelve a hacer tu pregunta en la página del producto.</p>
      <VBtn
        to="/"
        variant="outlined"
      >
        Ir a Motomundi
      </VBtn>
    </template>
  </VContainer>
</template>

<style scoped>
.qna-page {
  display: flex;
  flex-direction: column;
  align-items: center;
  max-width: 620px;
  padding: 72px 16px;
  gap: 14px;
  text-align: center;
}

.qna-page h1 {
  margin: 0;
  font-size: 1.6rem;
  font-weight: 800;
}

.qna-page p {
  margin: 0 0 8px;
  color: #374151;
}
</style>
