<script setup lang="ts">
/**
 * Takes a photo with the computer's webcam or the phone's camera (getUserMedia) and emits it as a JPEG Blob.
 * Where the camera can't be used (no permission, no camera, old browser) it falls back to a file input
 * with `capture`, which opens the camera app on phones.
 */
const props = withDefaults(defineProps<{
  title?: string
  /** 'user' = front camera (selfie), 'environment' = back camera (a product) */
  facingMode?: 'user' | 'environment'
  hint?: string
}>(), {
  title: 'Tomar foto',
  facingMode: 'user',
  hint: '',
})

const emit = defineEmits<{ capture: [photo: Blob] }>()
const open = defineModel<boolean>({ default: false })

const video = ref<HTMLVideoElement>()
const fileInput = ref<HTMLInputElement>()
const facing = ref<'user' | 'environment'>(props.facingMode)
const stream = ref<MediaStream | null>(null)
const starting = ref(false)
const failed = ref('')
const canSwitch = ref(false)

const stop = () => {
  stream.value?.getTracks().forEach(t => t.stop())
  stream.value = null
}

const start = async () => {
  stop()
  failed.value = ''
  if (!navigator.mediaDevices?.getUserMedia) {
    failed.value = 'Tu navegador no permite usar la cámara aquí.'

    return
  }
  starting.value = true
  try {
    stream.value = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: facing.value, width: { ideal: 1920 }, height: { ideal: 1920 } },
      audio: false,
    })
    await nextTick()
    if (video.value) {
      video.value.srcObject = stream.value
      await video.value.play().catch(() => undefined)
    }

    const devices = await navigator.mediaDevices.enumerateDevices().catch(() => [])

    canSwitch.value = devices.filter(d => d.kind === 'videoinput').length > 1
  } catch (e: any) {
    failed.value = e?.name === 'NotAllowedError'
      ? 'No diste permiso para usar la cámara. Puedes permitirlo en tu navegador o elegir una foto.'
      : 'No encontramos una cámara disponible.'
  } finally {
    starting.value = false
  }
}

const switchCamera = () => {
  facing.value = facing.value === 'user' ? 'environment' : 'user'
  start()
}

const takePhoto = () => {
  const v = video.value
  if (!v || !v.videoWidth)
    return

  const canvas = document.createElement('canvas')

  canvas.width = v.videoWidth
  canvas.height = v.videoHeight
  canvas.getContext('2d')!.drawImage(v, 0, 0)
  canvas.toBlob(b => {
    if (b) {
      emit('capture', b)
      open.value = false
    }
  }, 'image/jpeg', 0.92)
}

const onFile = (ev: Event) => {
  const file = (ev.target as HTMLInputElement).files?.[0]
  if (file) {
    emit('capture', file)
    open.value = false
  }
  if (fileInput.value)
    fileInput.value.value = ''
}

watch(open, isOpen => {
  if (isOpen) {
    facing.value = props.facingMode
    start()
  } else {
    stop()
  }
})

onBeforeUnmount(stop)
</script>

<template>
  <VDialog
    v-model="open"
    max-width="640"
    :fullscreen="$vuetify.display.xs"
  >
    <VCard
      rounded="0"
      class="camera"
    >
      <div class="camera__head">
        <strong>{{ title }}</strong>
        <VBtn
          icon="tabler-x"
          variant="text"
          size="small"
          aria-label="Cerrar"
          @click="open = false"
        />
      </div>

      <div class="camera__stage">
        <video
          v-show="stream"
          ref="video"
          playsinline
          muted
          :class="{ 'is-mirrored': facing === 'user' }"
        />
        <VProgressCircular
          v-if="starting"
          indeterminate
          color="#fff"
        />
        <p
          v-if="failed"
          class="camera__failed"
        >
          {{ failed }}
        </p>
      </div>

      <p
        v-if="hint"
        class="camera__hint"
      >
        {{ hint }}
      </p>

      <div class="camera__actions">
        <VBtn
          v-if="canSwitch && stream"
          variant="text"
          rounded="0"
          prepend-icon="tabler-camera-rotate"
          @click="switchCamera"
        >
          Cambiar cámara
        </VBtn>
        <label class="camera__file">
          <input
            ref="fileInput"
            type="file"
            accept="image/*"
            :capture="facing"
            @change="onFile"
          >
          <VIcon
            icon="tabler-photo"
            size="18"
          />
          Elegir foto
        </label>
        <VSpacer />
        <VBtn
          color="#d6001c"
          class="text-white"
          variant="flat"
          rounded="0"
          size="large"
          prepend-icon="tabler-camera"
          :disabled="!stream"
          @click="takePhoto"
        >
          Tomar foto
        </VBtn>
      </div>
    </VCard>
  </VDialog>
</template>

<style scoped>
.camera__head {
  align-items: center;
  display: flex;
  justify-content: space-between;
  padding: 8px 8px 8px 16px;
}

.camera__head strong {
  font-family: 'Barlow Condensed', sans-serif;
  font-size: 1.4rem;
  text-transform: uppercase;
}

.camera__stage {
  align-items: center;
  background: #0f172a;
  display: flex;
  justify-content: center;
  min-height: 320px;
  position: relative;
}

.camera__stage video {
  display: block;
  max-height: 70vh;
  width: 100%;
}

.camera__stage video.is-mirrored { transform: scaleX(-1); }

.camera__failed {
  color: #fff;
  margin: 0;
  max-width: 420px;
  padding: 24px;
  text-align: center;
}

.camera__hint {
  color: #475569;
  font-size: .85rem;
  margin: 0;
  padding: 8px 16px 0;
}

.camera__actions {
  align-items: center;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 12px 16px 16px;
}

.camera__file {
  align-items: center;
  border: 1px solid #0f172a;
  cursor: pointer;
  display: inline-flex;
  font-weight: 600;
  gap: 6px;
  padding: 8px 14px;
  position: relative;
}

.camera__file:focus-within { outline: 2px solid #d6001c; outline-offset: 2px; }

.camera__file input {
  height: 1px;
  opacity: 0;
  position: absolute;
  width: 1px;
}
</style>
