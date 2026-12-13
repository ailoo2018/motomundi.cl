<script setup lang="ts">
import { CircleStencil, Cropper } from 'vue-advanced-cropper'
import 'vue-advanced-cropper/dist/style.css'
import { IconRotate, IconRotateClockwise, IconX, IconZoomIn, IconZoomOut } from '@tabler/icons-vue'

/**
 * Crops a profile photo to a circle and returns it as a small JPEG (OUTPUT_SIZE px),
 * well under the backend's 5 MB upload limit.
 */
const props = defineProps<{
  modelValue: boolean
  file: File | null
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', v: boolean): void
  (e: 'cropped', blob: Blob, previewUrl: string): void
}>()

const OUTPUT_SIZE = 512

const cropperRef = ref<any>(null)
const imageSrc = ref<string | null>(null)
const saving = ref(false)

watch(() => props.file, (file, _, onCleanup) => {
  if (!file) {
    imageSrc.value = null

    return
  }
  const url = URL.createObjectURL(file)

  imageSrc.value = url
  onCleanup(() => URL.revokeObjectURL(url))
}, { immediate: true })

const close = () => emit('update:modelValue', false)

const zoom = (factor: number) => cropperRef.value?.zoom(factor)
const rotate = (deg: number) => cropperRef.value?.rotate(deg)

const save = async () => {
  const { canvas } = cropperRef.value?.getResult() || {}
  if (!canvas)
    return

  saving.value = true
  try {
    // Downscale to a fixed size on a white background (JPEG has no transparency)
    const out = document.createElement('canvas')

    out.width = OUTPUT_SIZE
    out.height = OUTPUT_SIZE

    const ctx = out.getContext('2d')!

    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE)
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(canvas, 0, 0, OUTPUT_SIZE, OUTPUT_SIZE)

    const blob = await new Promise<Blob | null>(resolve => out.toBlob(resolve, 'image/jpeg', 0.9))
    if (blob) {
      emit('cropped', blob, out.toDataURL('image/jpeg', 0.9))
      close()
    }
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <VDialog
    :model-value="modelValue"
    max-width="460"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div class="avatar-cropper">
      <header class="avatar-cropper__header">
        <div>
          <h3 class="avatar-cropper__title">
            Ajusta tu foto
          </h3>
          <p class="avatar-cropper__subtitle">
            Arrastra y haz zoom para encuadrar tu cara
          </p>
        </div>
        <button
          type="button"
          class="avatar-cropper__close"
          aria-label="Cerrar"
          @click="close"
        >
          <IconX :size="20" />
        </button>
      </header>

      <div class="avatar-cropper__stage">
        <Cropper
          v-if="imageSrc"
          ref="cropperRef"
          class="avatar-cropper__cropper"
          :src="imageSrc"
          :stencil-component="CircleStencil"
          :stencil-props="{ aspectRatio: 1 }"
          :resize-image="{ adjustStencil: false }"
          image-restriction="stencil"
          background-class="avatar-cropper__bg"
        />
      </div>

      <div class="avatar-cropper__tools">
        <button
          type="button"
          class="avatar-cropper__tool"
          aria-label="Alejar"
          @click="zoom(0.8)"
        >
          <IconZoomOut :size="18" />
        </button>
        <button
          type="button"
          class="avatar-cropper__tool"
          aria-label="Acercar"
          @click="zoom(1.25)"
        >
          <IconZoomIn :size="18" />
        </button>
        <span class="avatar-cropper__sep" />
        <button
          type="button"
          class="avatar-cropper__tool"
          aria-label="Girar a la izquierda"
          @click="rotate(-90)"
        >
          <IconRotate :size="18" />
        </button>
        <button
          type="button"
          class="avatar-cropper__tool"
          aria-label="Girar a la derecha"
          @click="rotate(90)"
        >
          <IconRotateClockwise :size="18" />
        </button>
      </div>

      <footer class="avatar-cropper__actions">
        <VBtn
          variant="text"
          rounded="0"
          @click="close"
        >
          Cancelar
        </VBtn>
        <VBtn
          color="#000"
          rounded="0"
          :loading="saving"
          @click="save"
        >
          Usar esta foto
        </VBtn>
      </footer>
    </div>
  </VDialog>
</template>

<style>
.avatar-cropper {
  background: #fff;
  border-radius: 12px;
  overflow: hidden;
}

.avatar-cropper__header {
  align-items: flex-start;
  display: flex;
  justify-content: space-between;
  padding: 18px 20px 12px;
}

.avatar-cropper__title {
  color: #000;
  font-size: 18px;
  font-weight: 700;
  margin: 0;
}

.avatar-cropper__subtitle {
  color: #6b6b6b;
  font-size: 13px;
  margin: 2px 0 0;
}

.avatar-cropper__close {
  border-radius: 50%;
  color: #6b6b6b;
  display: flex;
  padding: 6px;
}

.avatar-cropper__close:hover {
  background: #f5f5f5;
  color: #000;
}

.avatar-cropper__stage {
  background: #1a1a1a;
  height: 340px;
}

.avatar-cropper__cropper {
  height: 100%;
}

.avatar-cropper__bg {
  background: #1a1a1a;
}

.avatar-cropper__tools {
  align-items: center;
  border-bottom: 1px solid #eee;
  display: flex;
  gap: 6px;
  justify-content: center;
  padding: 10px;
}

.avatar-cropper__tool {
  align-items: center;
  border: 1px solid #e0e0e0;
  border-radius: 50%;
  color: #1a1a1a;
  display: flex;
  height: 36px;
  justify-content: center;
  transition: border-color 0.15s, color 0.15s;
  width: 36px;
}

.avatar-cropper__tool:hover {
  border-color: #d6001c;
  color: #d6001c;
}

.avatar-cropper__sep {
  background: #e0e0e0;
  height: 20px;
  margin: 0 6px;
  width: 1px;
}

.avatar-cropper__actions {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
  padding: 12px 16px 16px;
}
</style>
