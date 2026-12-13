<script setup lang="ts">
import {
  IconAlertCircle,
  IconCake,
  IconCamera,
  IconCheck,
  IconGenderBigender,
  IconPencil,
  IconPhone,
  IconPlus,
  IconStarFilled,
  IconTrash,
} from '@tabler/icons-vue'
import { useUserStore } from "@/stores/user"
import AvatarCropperDialog from "@/views/pages/account/profile/avatar-cropper-dialog.vue"

const props = defineProps<{
  /** Profile completion (0-100) drawn on the ring around the avatar; hidden when not given */
  completionPercent?: number | null
}>()

/** Fired after the photo is uploaded or removed, so the page can refresh the completion */
const emit = defineEmits<{ (e: 'avatar-changed'): void }>()

const EDIT_PROFILE_URL = '/account/configuration'
const MAX_FILE_MB = 15

const userStore = useUserStore()
const party = computed(() => userStore.user?.person || null)

// ─── Name & initials ─────────────────────────────────────────────────────────
const firstName = computed(() => {
  const p = party.value

  return (p?.firstName || p?.name || '').trim().split(/\s+/)[0] || ''
})

const fullName = computed(() => {
  const p = party.value
  const name = [p?.firstName, p?.lastName].filter(Boolean).join(' ').trim()

  return name || (p?.name || '').trim()
})

const initials = computed(() => {
  const words = fullName.value.split(/\s+/).filter(Boolean)
  if (!words.length)
    return (userStore.user?.username || '?').charAt(0).toUpperCase()

  return (words[0][0] + (words.length > 1 ? words[words.length - 1][0] : '')).toUpperCase()
})

// A stable, brand-friendly gradient per customer for the initials avatar
const GRADIENTS = [
  ['#d6001c', '#ff5a36'],
  ['#1a1a1a', '#4a4a4a'],
  ['#b3001b', '#5c0010'],
  ['#ff6b00', '#d6001c'],
  ['#2b2b2b', '#d6001c'],
]

const initialsStyle = computed(() => {
  const key = fullName.value || userStore.user?.username || ''
  let h = 0
  for (const c of key) h = (h * 31 + c.charCodeAt(0)) >>> 0
  const [a, b] = GRADIENTS[h % GRADIENTS.length]

  return { background: `linear-gradient(135deg, ${a} 0%, ${b} 100%)` }
})

// ─── Avatar image ────────────────────────────────────────────────────────────
// Only a real image id is a photo: anything else would show getImageUrl's "empty image" placeholder
const isImageId = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{32}\.[a-z]+$/i.test(v)

const avatarUrl = ref<string | null>(
  isImageId(userStore.user?.avatar) ? getImageUrl(userStore.user.avatar, 300, getDomainId()) : null,
)

const imageFailed = ref(false)
const showImage = computed(() => !!avatarUrl.value && !imageFailed.value)

watch(avatarUrl, () => { imageFailed.value = false })

// ─── Personal info tiles ─────────────────────────────────────────────────────
const parseDate = (v: any): Date | null => {
  if (!v)
    return null
  const d = new Date(v)

  return isNaN(d.getTime()) ? null : d
}

const birthday = computed(() => parseDate(party.value?.birthDay))

// Birthdays are stored as UTC midnight: format in UTC to avoid showing the day before
const birthdayLabel = computed(() =>
  birthday.value
    ? birthday.value.toLocaleDateString('es-CL', { day: 'numeric', month: 'long', timeZone: 'UTC' })
    : '')

// Days until the next birthday (0 = today)
const daysToBirthday = computed(() => {
  const b = birthday.value
  if (!b)
    return null
  const now = new Date()
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  let next = Date.UTC(now.getFullYear(), b.getUTCMonth(), b.getUTCDate())
  if (next < today)
    next = Date.UTC(now.getFullYear() + 1, b.getUTCMonth(), b.getUTCDate())

  return Math.round((next - today) / 86_400_000)
})

const birthdayNote = computed(() => {
  const d = daysToBirthday.value
  if (d === null)
    return ''
  if (d === 0)
    return '¡Feliz cumpleaños!'
  if (d === 1)
    return '¡Es mañana!'
  if (d <= 30)
    return `Faltan ${d} días`

  return ''
})

const GENDERS: Record<number, string> = { 1: 'Hombre', 2: 'Mujer', 3: 'Otro' }
const genderLabel = computed(() => GENDERS[Number(party.value?.gender)] || '')

const phoneLabel = computed(() => {
  const raw = String(party.value?.phone || '').trim()
  if (!raw)
    return ''
  const digits = raw.replace(/\D/g, '')
  const core = digits.startsWith('56') && digits.length === 11 ? digits.slice(2) : digits
  if (core.length === 9 && core.startsWith('9'))
    return `+56 9 ${core.slice(1, 5)} ${core.slice(5)}`

  return raw
})

const infoItems = computed(() => [
  { id: 'birthday', icon: IconCake, label: 'Cumpleaños', value: birthdayLabel.value, note: birthdayNote.value, empty: 'Agrega tu fecha' },
  { id: 'gender', icon: IconGenderBigender, label: 'Sexo', value: genderLabel.value, note: '', empty: 'Indica tu sexo' },
  { id: 'phone', icon: IconPhone, label: 'Teléfono', value: phoneLabel.value, note: '', empty: 'Agrega tu teléfono' },
])

// ─── Completion ring ─────────────────────────────────────────────────────────
const RING_R = 66
const RING_LENGTH = 2 * Math.PI * RING_R
const hasRing = computed(() => props.completionPercent != null)
const ringPercent = computed(() => Math.max(0, Math.min(100, props.completionPercent ?? 0)))
const ringOffset = computed(() => RING_LENGTH * (1 - ringPercent.value / 100))
const ringComplete = computed(() => ringPercent.value >= 100)

// ─── Upload flow: pick or drop → crop → upload ───────────────────────────────
const fileInput = ref<HTMLInputElement | null>(null)
const pendingFile = ref<File | null>(null)
const cropperOpen = ref(false)
const uploading = ref(false)
const removing = ref(false)
const dragOver = ref(false)
const confirmRemove = ref(false)

const toast = reactive({ show: false, ok: true, text: '' })
const notify = (ok: boolean, text: string) => Object.assign(toast, { show: true, ok, text })

const busy = computed(() => uploading.value || removing.value)

const pickPhoto = () => {
  if (!busy.value)
    fileInput.value?.click()
}

const openCropper = (file?: File | null) => {
  if (!file)
    return
  if (!file.type.startsWith('image/'))
    return notify(false, 'El archivo debe ser una imagen (JPG, PNG o WEBP).')
  if (file.size > MAX_FILE_MB * 1024 * 1024)
    return notify(false, `La imagen pesa más de ${MAX_FILE_MB} MB. Prueba con otra.`)

  pendingFile.value = file
  cropperOpen.value = true
}

const onFileChange = (e: Event) => {
  const input = e.target as HTMLInputElement

  openCropper(input.files?.[0])
  input.value = '' // allows picking the same file again
}

const onDrop = (e: DragEvent) => {
  dragOver.value = false
  if (!busy.value)
    openCropper(e.dataTransfer?.files?.[0])
}

const uploadAvatar = async (blob: Blob, previewUrl: string) => {
  const previous = avatarUrl.value

  avatarUrl.value = previewUrl // optimistic preview while it uploads
  uploading.value = true
  try {
    const formData = new FormData()

    formData.append('image', blob, 'avatar.jpg')

    const response: any = await $fetch('/api/account/upload-avatar', { method: 'POST', body: formData })
    const imageId = response?.uploads?.[0]?.imageId
    if (!imageId)
      throw new Error('upload returned no image')

    userStore.user.avatar = imageId
    avatarUrl.value = getImageUrl(imageId, 300, getDomainId())
    notify(true, '¡Listo! Tu foto de perfil se actualizó.')
    emit('avatar-changed')
  } catch (error) {
    console.error('Avatar upload failed:', error)
    avatarUrl.value = previous
    notify(false, 'No pudimos subir tu foto. Inténtalo de nuevo.')
  } finally {
    uploading.value = false
  }
}

const removeAvatar = async () => {
  confirmRemove.value = false
  removing.value = true
  try {
    await $fetch('/api/account/avatar', { method: 'DELETE' })
    userStore.user.avatar = null
    avatarUrl.value = null
    notify(true, 'Quitamos tu foto de perfil.')
    emit('avatar-changed')
  } catch (error) {
    console.error('Avatar remove failed:', error)
    notify(false, 'No pudimos quitar tu foto. Inténtalo de nuevo.')
  } finally {
    removing.value = false
  }
}
</script>

<template>
  <section
    v-if="party"
    class="profile__avatar-container"
  >
    <div class="avatar-card">
      <div class="avatar-card__inner">
        <!-- ── Avatar ───────────────────────────────────────────────────── -->
        <div class="avatar-card__media">
          <div
            class="avatar-card__ring-wrap"
            :class="{ 'is-drag': dragOver }"
            @dragover.prevent="dragOver = true"
            @dragleave.prevent="dragOver = false"
            @drop.prevent="onDrop"
          >
            <svg
              v-if="hasRing"
              class="avatar-card__ring"
              :class="{ 'is-complete': ringComplete }"
              viewBox="0 0 144 144"
              aria-hidden="true"
            >
              <defs>
                <linearGradient
                  id="avatar-ring-gradient"
                  x1="0"
                  y1="0"
                  x2="1"
                  y2="1"
                >
                  <stop
                    offset="0%"
                    stop-color="#ff5a36"
                  />
                  <stop
                    offset="100%"
                    stop-color="#d6001c"
                  />
                </linearGradient>
                <linearGradient
                  id="avatar-ring-gradient-done"
                  x1="0"
                  y1="0"
                  x2="1"
                  y2="1"
                >
                  <stop
                    offset="0%"
                    stop-color="#6cc35f"
                  />
                  <stop
                    offset="100%"
                    stop-color="#41a334"
                  />
                </linearGradient>
              </defs>
              <circle
                cx="72"
                cy="72"
                :r="RING_R"
                class="avatar-card__ring-track"
              />
              <circle
                cx="72"
                cy="72"
                :r="RING_R"
                class="avatar-card__ring-bar"
                :stroke-dasharray="RING_LENGTH"
                :stroke-dashoffset="ringOffset"
              />
            </svg>

            <button
              type="button"
              class="avatar-card__avatar"
              :class="{ 'is-busy': busy }"
              :aria-label="showImage ? 'Cambiar foto de perfil' : 'Subir foto de perfil'"
              :disabled="busy"
              @click="pickPhoto"
            >
              <img
                v-if="showImage"
                :src="avatarUrl!"
                :alt="`Foto de perfil de ${firstName}`"
                class="avatar-card__img"
                @error="imageFailed = true"
              >
              <span
                v-else
                class="avatar-card__initials"
                :style="initialsStyle"
              >{{ initials }}</span>

              <span
                v-if="busy"
                class="avatar-card__overlay is-visible"
              >
                <VProgressCircular
                  indeterminate
                  size="32"
                  width="3"
                  color="#fff"
                />
              </span>
              <span
                v-else
                class="avatar-card__overlay"
              >
                <IconCamera :size="22" />
                <span>{{ dragOver ? 'Suelta tu foto' : (showImage ? 'Cambiar' : 'Subir foto') }}</span>
              </span>
            </button>

            <button
              type="button"
              class="avatar-card__camera"
              tabindex="-1"
              aria-hidden="true"
              :disabled="busy"
              @click="pickPhoto"
            >
              <IconCamera :size="16" />
            </button>

            <span
              v-if="hasRing"
              class="avatar-card__percent"
              :class="{ 'is-complete': ringComplete }"
              :title="`Perfil completado en un ${ringPercent}%`"
            >
              <IconCheck
                v-if="ringComplete"
                :size="12"
              />
              {{ ringPercent }}%
            </span>
          </div>

          <div class="avatar-card__photo-actions">
            <button
              type="button"
              class="avatar-card__link"
              :disabled="busy"
              @click="pickPhoto"
            >
              {{ showImage ? 'Cambiar foto' : 'Subir foto' }}
            </button>
            <template v-if="showImage">
              <span class="avatar-card__dot">·</span>
              <button
                type="button"
                class="avatar-card__link avatar-card__link--muted"
                :disabled="busy"
                @click="confirmRemove = true"
              >
                Quitar
              </button>
            </template>
          </div>

          <input
            ref="fileInput"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            class="d-none"
            @change="onFileChange"
          >
        </div>

        <!-- ── Identity & personal info ─────────────────────────────────── -->
        <div class="avatar-card__body">
          <div class="avatar-card__identity">
            <span class="avatar-card__club">
              <IconStarFilled :size="11" />
              Club Motomundi
            </span>
            <h2 class="avatar-card__greeting">
              ¡Hola{{ firstName ? `, ${firstName}` : '' }}!
            </h2>
            <p class="avatar-card__email">
              {{ userStore.user.username }}
            </p>
          </div>

          <ul class="avatar-card__info">
            <li
              v-for="item in infoItems"
              :key="item.id"
            >
              <div
                v-if="item.value"
                class="info-tile"
              >
                <span class="info-tile__icon">
                  <component
                    :is="item.icon"
                    :size="18"
                  />
                </span>
                <span class="info-tile__text">
                  <span class="info-tile__label">{{ item.label }}</span>
                  <span class="info-tile__value">{{ item.value }}</span>
                  <span
                    v-if="item.note"
                    class="info-tile__note"
                  >{{ item.note }}</span>
                </span>
              </div>
              <NuxtLink
                v-else
                :to="EDIT_PROFILE_URL"
                :prefetch="false"
                rel="nofollow"
                class="info-tile info-tile--empty"
              >
                <span class="info-tile__icon"><IconPlus :size="18" /></span>
                <span class="info-tile__text">
                  <span class="info-tile__label">{{ item.label }}</span>
                  <span class="info-tile__value">{{ item.empty }}</span>
                </span>
              </NuxtLink>
            </li>
          </ul>

          <VBtn
            :to="EDIT_PROFILE_URL"
            color="#000"
            rounded="0"
            variant="outlined"
            size="small"
            class="avatar-card__edit"
          >
            <template #prepend>
              <IconPencil :size="15" />
            </template>
            Editar perfil
          </VBtn>
        </div>
      </div>
    </div>

    <AvatarCropperDialog
      v-model="cropperOpen"
      :file="pendingFile"
      @cropped="uploadAvatar"
    />

    <!-- Remove confirmation -->
    <VDialog
      v-model="confirmRemove"
      max-width="380"
    >
      <div class="avatar-confirm">
        <h3>¿Quitar tu foto de perfil?</h3>
        <p>Volverás a ver tus iniciales. Puedes subir otra cuando quieras.</p>
        <div class="avatar-confirm__actions">
          <VBtn
            variant="text"
            rounded="0"
            @click="confirmRemove = false"
          >
            Cancelar
          </VBtn>
          <VBtn
            color="#d6001c"
            rounded="0"
            @click="removeAvatar"
          >
            <template #prepend>
              <IconTrash :size="16" />
            </template>
            Quitar foto
          </VBtn>
        </div>
      </div>
    </VDialog>

    <VSnackbar
      v-model="toast.show"
      :color="toast.ok ? '#1a1a1a' : '#d6001c'"
      location="bottom center"
      :timeout="4000"
    >
      <span class="d-flex align-center gap-2">
        <component
          :is="toast.ok ? IconCheck : IconAlertCircle"
          :size="18"
        />
        {{ toast.text }}
      </span>
    </VSnackbar>
  </section>
</template>

<style lang="scss">
.profile .profile__avatar-container {
  display: flex;
  margin-bottom: 25px;
}

@media only screen and (min-width: 601px) {
  .profile .profile__avatar-container {
    order: 1;
    padding-right: 20px;
    width: 50%;
  }
}

/* The card is a size container: its layout follows its own width, not the screen */
.avatar-card {
  background:
    radial-gradient(120% 80% at 0% 0%, rgba(214, 0, 28, 0.07) 0%, rgba(214, 0, 28, 0) 60%),
    #fff;
  border: 1px solid #ececec;
  border-radius: 14px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04), 0 8px 24px rgba(0, 0, 0, 0.05);
  container-type: inline-size;
  text-align: left;
  width: 100%;
}

.avatar-card__inner {
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: 24px 20px 20px;
}

/* ── Media ─────────────────────────────────────────────────────────────── */
.avatar-card__media {
  align-items: center;
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  gap: 18px;
}

.avatar-card__ring-wrap {
  height: 144px;
  position: relative;
  width: 144px;
}

.avatar-card__ring {
  inset: 0;
  position: absolute;
  transform: rotate(-90deg);
}

.avatar-card__ring-track {
  fill: none;
  stroke: #eee;
  stroke-width: 5;
}

.avatar-card__ring-bar {
  fill: none;
  stroke: url(#avatar-ring-gradient);
  stroke-linecap: round;
  stroke-width: 5;
  transition: stroke-dashoffset 0.8s cubic-bezier(0.4, 0, 0.2, 1);
}

/* 100%: the whole ring goes green, like the badge */
.avatar-card__ring.is-complete .avatar-card__ring-bar {
  stroke: url(#avatar-ring-gradient-done);
}

.avatar-card__avatar {
  border-radius: 50%;
  box-shadow: 0 0 0 4px #fff;
  cursor: pointer;
  height: 120px;
  left: 12px;
  overflow: hidden;
  padding: 0;
  position: absolute;
  top: 12px;
  transition: transform 0.2s ease, box-shadow 0.2s ease;
  width: 120px;
}

.avatar-card__avatar:focus-visible {
  box-shadow: 0 0 0 4px #fff, 0 0 0 7px #1a1a1a;
  outline: none;
}

.avatar-card__avatar.is-busy {
  cursor: progress;
}

.avatar-card__ring-wrap.is-drag .avatar-card__avatar {
  box-shadow: 0 0 0 4px #fff, 0 0 0 7px #d6001c;
  transform: scale(1.03);
}

.avatar-card__img {
  display: block;
  height: 100%;
  object-fit: cover;
  width: 100%;
}

.avatar-card__initials {
  align-items: center;
  color: #fff;
  display: flex;
  font-size: 40px;
  font-weight: 800;
  height: 100%;
  justify-content: center;
  letter-spacing: 0.02em;
  width: 100%;
}

.avatar-card__overlay {
  align-items: center;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
  display: flex;
  flex-direction: column;
  font-size: 12px;
  font-weight: 600;
  gap: 4px;
  inset: 0;
  justify-content: center;
  opacity: 0;
  position: absolute;
  transition: opacity 0.2s ease;
}

.avatar-card__overlay.is-visible,
.avatar-card__avatar:hover .avatar-card__overlay,
.avatar-card__avatar:focus-visible .avatar-card__overlay,
.avatar-card__ring-wrap.is-drag .avatar-card__overlay {
  opacity: 1;
}

/* Always-visible camera badge: the hover overlay alone is invisible on touch screens */
.avatar-card__camera {
  align-items: center;
  background: #1a1a1a;
  border: 3px solid #fff;
  border-radius: 50%;
  bottom: 14px;
  color: #fff;
  display: flex;
  height: 36px;
  justify-content: center;
  position: absolute;
  right: 10px;
  transition: background 0.15s ease, transform 0.15s ease;
  width: 36px;
}

.avatar-card__camera:hover:not(:disabled) {
  background: #d6001c;
  transform: scale(1.08);
}

.avatar-card__percent {
  align-items: center;
  background: #d6001c;
  border: 2px solid #fff;
  border-radius: 100px;
  bottom: -8px;
  box-shadow: 0 2px 6px rgba(214, 0, 28, 0.3);
  color: #fff;
  display: inline-flex;
  font-size: 11px;
  font-weight: 800;
  gap: 2px;
  left: 50%;
  padding: 2px 9px;
  position: absolute;
  transform: translateX(-50%);
  white-space: nowrap;
}

.avatar-card__percent.is-complete {
  background: #41a334;
  box-shadow: 0 2px 6px rgba(65, 163, 52, 0.3);
}

.avatar-card__photo-actions {
  align-items: center;
  display: flex;
  font-size: 12px;
  gap: 6px;
}

.avatar-card__link {
  color: #d6001c;
  font-weight: 600;
  padding: 0;
}

.avatar-card__link:hover:not(:disabled) {
  text-decoration: underline;
}

.avatar-card__link:disabled {
  opacity: 0.5;
}

.avatar-card__link--muted {
  color: #6b6b6b;
}

.avatar-card__dot {
  color: #bbb;
}

/* ── Body ──────────────────────────────────────────────────────────────── */
.avatar-card__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}

.avatar-card__identity {
  text-align: center;
}

.avatar-card__club {
  align-items: center;
  background: rgba(214, 0, 28, 0.08);
  border-radius: 100px;
  color: #d6001c;
  display: inline-flex;
  font-size: 10px;
  font-weight: 700;
  gap: 4px;
  letter-spacing: 0.06em;
  padding: 3px 10px;
  text-transform: uppercase;
}

.avatar-card__greeting {
  color: #000;
  font-size: 24px;
  font-weight: 800;
  line-height: 1.15;
  margin: 8px 0 2px;
  overflow-wrap: anywhere;
}

.avatar-card__email {
  color: #6b6b6b;
  font-size: 13px;
  margin: 0;
  overflow-wrap: anywhere;
}

.avatar-card__info {
  display: grid;
  gap: 8px;
  grid-template-columns: 1fr;
  list-style: none;
  margin: 0;
  padding: 0;
}

.info-tile {
  align-items: center;
  background: #f7f7f7;
  border: 1px solid transparent;
  border-radius: 10px;
  color: inherit;
  display: flex;
  gap: 10px;
  height: 100%;
  padding: 10px 12px;
  text-decoration: none;
  transition: border-color 0.15s ease, background 0.15s ease;
}

.info-tile__icon {
  align-items: center;
  background: #fff;
  border-radius: 50%;
  color: #1a1a1a;
  display: flex;
  flex-shrink: 0;
  height: 34px;
  justify-content: center;
  width: 34px;
}

.info-tile__text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.info-tile__label {
  color: #8a8a8a;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.info-tile__value {
  color: #1a1a1a;
  font-size: 14px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.info-tile__note {
  color: #d6001c;
  font-size: 11px;
  font-weight: 600;
}

.info-tile--empty {
  background: #fff;
  border: 1px dashed #d0d0d0;
}

.info-tile--empty .info-tile__icon {
  background: rgba(214, 0, 28, 0.08);
  color: #d6001c;
}

.info-tile--empty .info-tile__value {
  color: #d6001c;
}

.info-tile--empty:hover {
  background: rgba(214, 0, 28, 0.03);
  border-color: #d6001c;
}

.avatar-card__edit {
  align-self: center;
  letter-spacing: 0.04em;
}

/* Medium card: info tiles side by side */
@container (min-width: 420px) {
  .avatar-card__info {
    grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  }
}

/* Wide card: avatar on the left, everything else on the right */
@container (min-width: 560px) {
  .avatar-card__inner {
    align-items: flex-start;
    flex-direction: row;
    gap: 28px;
    padding: 28px;
  }

  .avatar-card__identity {
    text-align: left;
  }

  .avatar-card__edit {
    align-self: flex-start;
  }
}

/* ── Confirm dialog ───────────────────────────────────────────────────── */
.avatar-confirm {
  background: #fff;
  border-radius: 12px;
  padding: 22px 22px 16px;
}

.avatar-confirm h3 {
  color: #000;
  font-size: 18px;
  font-weight: 700;
  margin: 0 0 6px;
}

.avatar-confirm p {
  color: #6b6b6b;
  font-size: 14px;
  margin: 0;
}

.avatar-confirm__actions {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
  margin-top: 18px;
}
</style>
