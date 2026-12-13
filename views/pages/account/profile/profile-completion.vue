<script setup lang="ts">
import { IconCheck, IconChevronRight, IconCircleCheckFilled } from '@tabler/icons-vue'

interface ProfileStep {
  id: string
  label: string
  hint: string
  url: string
  done: boolean
}

interface ProfileCompletion {
  percent: number
  completed: number
  total: number
  steps: ProfileStep[]
}

const props = defineProps<{
  completion: ProfileCompletion | null
  error?: any
}>()

const errorText = computed(() => {
  const e = props.error
  if (!e) return ''

  return [e.statusCode, e.statusMessage || e.message].filter(Boolean).join(' · ')
})

const percent = computed(() => Math.max(0, Math.min(100, props.completion?.percent ?? 0)))
const pending = computed(() => (props.completion?.steps || []).filter(s => !s.done))
const isComplete = computed(() => !!props.completion && pending.value.length === 0)

const message = computed(() => {
  if (percent.value >= 75) return '¡Ya casi! Te falta poco.'
  if (percent.value >= 40) return 'Vas bien, sigue completando tu perfil.'

  return 'Completa tu perfil para recibir recomendaciones a tu medida.'
})
</script>

<template>
  <section
    v-if="!completion && error"
    class="profile-completion profile-completion--error"
  >
    No pudimos calcular el avance de tu perfil. <small>{{ errorText }}</small>
  </section>

  <section
    v-else-if="completion"
    class="profile-completion"
    :class="{ 'profile-completion--done': isComplete }"
  >
    <div
      v-if="isComplete"
      class="profile-completion__done"
    >
      <IconCircleCheckFilled
        :size="22"
        class="profile-completion__done-icon"
      />
      <span><strong>¡Perfil completo!</strong> Gracias por mantener tu información al día.</span>
    </div>

    <template v-else>
      <div class="profile-completion__header">
        <div>
          <h2 class="profile-completion__title">
            Completa tu perfil
          </h2>
          <p class="profile-completion__subtitle">
            {{ message }}
          </p>
        </div>
        <span class="profile-completion__percent">{{ percent }}%</span>
      </div>

      <div
        class="profile-completion__bar"
        role="progressbar"
        :aria-valuenow="percent"
        aria-valuemin="0"
        aria-valuemax="100"
        :aria-label="`Perfil completado en un ${percent}%`"
      >
        <div
          class="profile-completion__fill"
          :style="{ width: `${percent}%` }"
        />
      </div>

      <p class="profile-completion__count">
        {{ completion.completed }} de {{ completion.total }} pasos completados
      </p>

      <ul class="profile-completion__steps">
        <li
          v-for="step in completion.steps"
          :key="step.id"
        >
          <span
            v-if="step.done"
            class="profile-completion__step profile-completion__step--done"
          >
            <IconCheck :size="14" />
            {{ step.label }}
          </span>
          <NuxtLink
            v-else
            :to="step.url"
            :prefetch="false"
            rel="nofollow"
            class="profile-completion__step"
          >
            {{ step.hint }}
            <IconChevronRight :size="14" />
          </NuxtLink>
        </li>
      </ul>
    </template>
  </section>
</template>

<style>
.profile-completion {
  background: #f5f5f5;
  border-radius: 6px;
  margin-bottom: 25px;
  padding: 18px 20px;
  width: 100%;
}

.profile-completion--error {
  color: #4a4a4a;
  font-size: 13px;
}

.profile-completion--done {
  background: #e9f3e8;
  padding: 12px 20px;
}

.profile-completion__done {
  align-items: center;
  color: #1f1f1f;
  display: flex;
  font-size: 14px;
  gap: 10px;
}

.profile-completion__done-icon {
  color: #41a334;
  flex-shrink: 0;
}

.profile-completion__header {
  align-items: flex-end;
  display: flex;
  gap: 16px;
  justify-content: space-between;
}

.profile-completion__title {
  color: #000;
  font-size: 16px;
  font-weight: 700;
  margin: 0;
  text-transform: uppercase;
}

.profile-completion__subtitle {
  color: #4a4a4a;
  font-size: 13px;
  margin: 2px 0 0;
}

.profile-completion__percent {
  color: #d6001c;
  font-size: 28px;
  font-weight: 800;
  line-height: 1;
}

.profile-completion__bar {
  background: #fff;
  border-radius: 100px;
  height: 10px;
  margin-top: 12px;
  overflow: hidden;
}

.profile-completion__fill {
  background: linear-gradient(90deg, #d6001c 0%, #ff3b4f 100%);
  border-radius: 100px;
  height: 100%;
  min-width: 10px;
  transition: width 0.6s cubic-bezier(0.4, 0, 0.2, 1);
}

.profile-completion__count {
  color: #6b6b6b;
  font-size: 12px;
  margin: 6px 0 12px;
}

.profile-completion__steps {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  list-style: none;
  margin: 0;
  padding: 0;
}

.profile-completion__step {
  align-items: center;
  background: #fff;
  border: 1px solid #e0e0e0;
  border-radius: 100px;
  color: #000;
  display: inline-flex;
  font-size: 12px;
  font-weight: 600;
  gap: 4px;
  padding: 6px 12px;
  text-decoration: none;
  transition: border-color 0.15s, color 0.15s;
}

a.profile-completion__step:hover {
  border-color: #d6001c;
  color: #d6001c;
}

.profile-completion__step--done {
  background: transparent;
  border-color: transparent;
  color: #41a334;
  font-weight: 500;
}

@media only screen and (max-width: 600px) {
  .profile-completion__percent {
    font-size: 24px;
  }
}
</style>
