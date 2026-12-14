<script setup lang="ts">
/**
 * After a guest asks: "Recibe las respuestas por email" (name + email), then "¡Gracias! Un último paso"
 * (double opt-in by email, sent by qna.ailoo.cl through SendGrid). Skipping is always possible.
 */
const isOpen = defineModel({ type: Boolean, default: false })

const props = defineProps({
  questionId: { type: Number, required: true },
  editToken: { type: String, required: true },
})

const emit = defineEmits<{ (e: 'subscribed', email: string | null, confirmed: boolean): void }>()

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

const step = ref<'form' | 'confirm'>('form')
const form = reactive({ firstName: '', lastName: '', email: '', nickname: '' })
const errors = reactive<Record<string, string>>({})
const sending = ref(false)
const formError = ref('')
const maskedEmail = ref<string | null>(null)
const resending = ref(false)
const resendMessage = ref('')
const resendError = ref(false)

watch(() => props.questionId, () => {
  step.value = 'form'
  formError.value = ''
  resendMessage.value = ''
})

const validate = () => {
  errors.firstName = form.firstName.trim() ? '' : 'Ingresa tu nombre.'
  errors.lastName = form.lastName.trim() ? '' : 'Ingresa tu apellido.'
  errors.email = EMAIL_REGEX.test(form.email.trim()) ? '' : 'Ingresa un correo electrónico válido.'

  return !errors.firstName && !errors.lastName && !errors.email
}

const submit = async () => {
  formError.value = ''
  if (!validate())
    return
  sending.value = true
  try {
    const res = await $fetch<any>(`/api/qna/questions/${props.questionId}/contact`, {
      method: 'POST',
      body: { editToken: props.editToken, ...form },
    })

    maskedEmail.value = res.email
    if (res.status === 'SUBSCRIBED') {
      // address already confirmed in an earlier question
      emit('subscribed', res.email, true)
      isOpen.value = false
    }
    else {
      emit('subscribed', res.email, false)
      step.value = 'confirm'
    }
  }
  catch (e: any) {
    const details = e?.data?.data?.details || {}

    Object.assign(errors, details)
    formError.value = Object.keys(details).length ? '' : (e?.data?.message || 'No pudimos guardar tus datos. Inténtalo de nuevo.')
  }
  finally {
    sending.value = false
  }
}

const resend = async () => {
  resending.value = true
  resendMessage.value = ''
  resendError.value = false
  try {
    await $fetch(`/api/qna/questions/${props.questionId}/resend-confirmation`, {
      method: 'POST',
      body: { editToken: props.editToken },
    })
    resendMessage.value = 'Te enviamos otro correo.'
  }
  catch (e: any) {
    resendError.value = true
    resendMessage.value = e?.data?.message || 'No pudimos reenviar el correo.'
  }
  finally {
    resending.value = false
  }
}
</script>

<template>
  <VDialog
    v-model="isOpen"
    max-width="560"
    :fullscreen="false"
  >
    <VCard class="qna-dialog">
      <VBtn
        icon="tabler-x"
        variant="text"
        size="small"
        class="qna-dialog__close"
        aria-label="Cerrar"
        @click="isOpen = false"
      />

      <template v-if="step === 'form'">
        <VCardTitle class="qna-dialog__title">
          Recibe las respuestas por email
        </VCardTitle>
        <VCardText>
          <p class="qna-dialog__lead">
            Tu pregunta fue enviada. Vuelve a esta página para ver las respuestas, o déjanos tu nombre y correo y te avisaremos cuando alguien responda.
          </p>
          <VDivider class="mb-5" />

          <form @submit.prevent="submit">
            <VTextField
              v-model="form.firstName"
              label="Nombre *"
              variant="outlined"
              density="comfortable"
              maxlength="60"
              autocomplete="given-name"
              :error-messages="errors.firstName"
              class="mb-3"
              autofocus
            />
            <VTextField
              v-model="form.lastName"
              label="Apellido *"
              variant="outlined"
              density="comfortable"
              maxlength="60"
              autocomplete="family-name"
              :error-messages="errors.lastName"
              class="mb-3"
            />
            <VTextField
              v-model="form.email"
              label="Correo electrónico *"
              type="email"
              variant="outlined"
              density="comfortable"
              maxlength="150"
              autocomplete="email"
              :error-messages="errors.email"
              class="mb-3"
            />
            <VTextField
              v-model="form.nickname"
              label="Apodo"
              variant="outlined"
              density="comfortable"
              maxlength="40"
              autocomplete="nickname"
              hint="Déjalo en blanco para usar tu nombre y la inicial de tu apellido"
              persistent-hint
              prepend-inner-icon="tabler-info-circle"
            />

            <VAlert
              v-if="formError"
              type="error"
              variant="tonal"
              density="compact"
              class="mt-4"
            >
              {{ formError }}
            </VAlert>

            <VBtn
              type="submit"
              color="primary"
              class="mt-6"
              :loading="sending"
            >
              Enviar
            </VBtn>
          </form>

          <button
            type="button"
            class="qna-dialog__skip"
            @click="isOpen = false"
          >
            Omitir, no quiero recibir las respuestas por email
          </button>
        </VCardText>
      </template>

      <template v-else>
        <VCardTitle class="qna-dialog__title">
          ¡Gracias! Un último paso
        </VCardTitle>
        <VCardText>
          <p class="mb-2">
            Revisa tu bandeja de entrada<template v-if="maskedEmail">
              ({{ maskedEmail }})
            </template> y confirma tu correo.
          </p>
          <p class="mb-4">
            ¿Revisaste la carpeta de spam y aún no lo ves? Haz clic abajo y te enviaremos otro.
          </p>
          <VBtn
            variant="outlined"
            color="primary"
            size="small"
            :loading="resending"
            @click="resend"
          >
            Reenviar correo de confirmación
          </VBtn>
          <p
            v-if="resendMessage"
            class="qna-dialog__resend"
            :class="{ 'text-error': resendError }"
          >
            {{ resendMessage }}
          </p>
        </VCardText>
      </template>
    </VCard>
  </VDialog>
</template>

<style scoped>
.qna-dialog {
  position: relative;
  padding: 12px 8px 8px;
}

.qna-dialog__close {
  position: absolute;
  top: 8px;
  right: 8px;
}

.qna-dialog__title {
  padding-right: 48px;
  font-size: 1.35rem;
  font-weight: 700;
  white-space: normal;
}

.qna-dialog__lead {
  margin-bottom: 16px;
  color: #374151;
}

.qna-dialog__skip {
  display: block;
  padding: 0;
  border: 0;
  margin-top: 18px;
  background: none;
  color: rgb(var(--v-theme-primary));
  cursor: pointer;
  font-size: 0.85rem;
  text-decoration: underline;
}

.qna-dialog__resend {
  margin: 10px 0 0;
  font-size: 0.85rem;
}
</style>
