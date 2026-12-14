<script setup lang="ts">
/** Link at the bottom of the "nueva respuesta" emails: stops the emails of that question only. */
const route = useRoute()
const state = ref<'loading' | 'ok' | 'error'>('loading')
const question = ref('')

useHead({ title: 'Avisos de respuestas – Motomundi', meta: [{ name: 'robots', content: 'noindex' }] })

onMounted(async () => {
  try {
    const res = await $fetch<any>('/api/qna/subscriptions/unsubscribe', {
      method: 'POST',
      body: { token: String(route.query.token || '') },
    })

    question.value = res.question || ''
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
        icon="tabler-bell-off"
        size="56"
        color="primary"
      />
      <h1>Ya no recibirás avisos de esta pregunta</h1>
      <p
        v-if="question"
        class="qna-page__question"
      >
        “{{ question }}”
      </p>
      <p>Seguirás recibiendo los avisos de tus otras preguntas.</p>
      <VBtn
        to="/"
        color="primary"
      >
        Ir a Motomundi
      </VBtn>
    </template>

    <template v-else>
      <VIcon
        icon="tabler-alert-circle"
        size="56"
        color="warning"
      />
      <h1>El link no es válido</h1>
      <p>Copia el link completo del correo e inténtalo de nuevo.</p>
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

.qna-page__question {
  font-style: italic;
  white-space: pre-line;
}
</style>
