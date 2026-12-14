<script setup lang="ts">
import { IconAlertCircle, IconCheck, IconChevronUp, IconMotorbike, IconPlus, IconTool } from '@tabler/icons-vue'
import BikeSelector from "@/views/pages/bike-selector.vue"
import GarageBikeCard from "@/views/pages/account/garage/garage-bike-card.vue"

definePageMeta({
  alias: '/cuenta/garaje',
  layout: 'account',
  middleware: 'auth', // Must match the filename (auth.ts)
})

useHead({ title: 'Mi garaje' })

interface Named { id: number | string; name: string }
interface GarageBike { manufacturer?: Named; model?: Named; year?: Named }

const userBikes = ref<GarageBike[]>([])
const saving = ref(false)
const removingKey = ref<string | null>(null)
const highlightKey = ref<string | null>(null)
const addOpen = ref(false)
const selectorKey = ref(0) // remounts the selector to clear it after adding
const toRemove = ref<GarageBike | null>(null)

const toast = reactive({ show: false, ok: true, text: '' })
const notify = (ok: boolean, text: string) => Object.assign(toast, { show: true, ok, text })

const bikeKey = (b: GarageBike) => [b.manufacturer?.id, b.model?.id, b.year?.id].join('-')
const bikeTitle = (b?: GarageBike | null) => [b?.manufacturer?.name, b?.model?.name, b?.year?.name].filter(Boolean).join(' ')

const bikes = computed(() => userBikes.value.filter(b => b.manufacturer))

const listUserBikes = async () => {
  try {
    userBikes.value = (await useUser().listMotorcycles()) || []
  } catch (e) {
    console.error('garage: list failed', e)
    notify(false, 'No pudimos cargar tu garaje. Recarga la página.')
  }
}

await listUserBikes()

// With an empty garage the add panel is the whole point of the page
addOpen.value = bikes.value.length === 0

const saveBike = async (selection: any) => {
  const key = [selection.bikeManufacturer?.id, selection.bikeModel?.id, selection.bikeYear?.id].join('-')
  if (bikes.value.some(b => bikeKey(b) === key)) {
    notify(false, 'Esa moto ya está en tu garaje.')

    return
  }

  saving.value = true
  try {
    await $fetch("/api/motorcycles/add-user-bike", {
      method: "POST",
      body: { ...selection, userId: useUser().getUserId() },
    })
    await listUserBikes()

    highlightKey.value = key
    selectorKey.value++
    addOpen.value = false
    notify(true, `¡${[selection.bikeManufacturer?.name, selection.bikeModel?.name].filter(Boolean).join(' ')} agregada a tu garaje!`)

    await nextTick()
    document.getElementById(`bike-${key}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    setTimeout(() => { highlightKey.value = null }, 2000)
  } catch (e: any) {
    console.error('garage: add failed', e)
    notify(false, 'No pudimos agregar tu moto. Inténtalo de nuevo.')
  } finally {
    saving.value = false
  }
}

const openAdd = async () => {
  addOpen.value = true
  await nextTick()
  document.querySelector('.garage-add')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

const removeBike = async () => {
  const bike = toRemove.value
  toRemove.value = null
  if (!bike)
    return

  removingKey.value = bikeKey(bike)
  try {
    await $fetch("/api/motorcycles/delete-user-bike", { method: "POST", body: bike })
    await listUserBikes()
    notify(true, `Quitamos la ${bikeTitle(bike)} de tu garaje.`)
    if (bikes.value.length === 0)
      addOpen.value = true
  } catch (e) {
    console.error('garage: delete failed', e)
    notify(false, 'No pudimos quitar la moto. Inténtalo de nuevo.')
  } finally {
    removingKey.value = null
  }
}
</script>

<template>
  <div class="garage-page account__content-block">
    <!-- ── Header ─────────────────────────────────────────────────────────── -->
    <header class="garage-page__header">
      <div class="garage-page__heading">
        <h1 class="garage-page__title">
          <IconMotorbike :size="30" />
          Mi garaje
          <span
            v-if="bikes.length"
            class="garage-page__count"
          >{{ bikes.length }}</span>
        </h1>
        <p class="garage-page__subtitle">
          Guarda tus motos y encuentra repuestos y accesorios compatibles en un clic.
        </p>
      </div>

      <VBtn
        v-if="bikes.length"
        color="#000"
        :variant="addOpen ? 'outlined' : 'flat'"
        rounded="0"
        class="garage-page__add-btn"
        @click="addOpen = !addOpen"
      >
        <template #prepend>
          <component
            :is="addOpen ? IconChevronUp : IconPlus"
            :size="18"
          />
        </template>
        {{ addOpen ? 'Cerrar' : 'Añadir moto' }}
      </VBtn>
    </header>

    <!-- ── Add a bike ─────────────────────────────────────────────────────── -->
    <Transition name="garage-slide">
      <section
        v-if="addOpen"
        class="garage-add"
        :class="{ 'garage-add--empty': !bikes.length }"
      >
        <div
          v-if="!bikes.length"
          class="garage-add__hero"
        >
          <div class="garage-add__hero-icon">
            <IconMotorbike
              :size="44"
              stroke-width="1.5"
            />
          </div>
          <h2>Tu garaje está vacío</h2>
          <p>Agrega tu moto y te mostraremos su foto y los repuestos y accesorios que le sirven.</p>
        </div>

        <div class="garage-add__form">
          <h2 class="garage-add__title">
            {{ bikes.length ? 'Añade otra moto' : '¿Qué moto tienes?' }}
          </h2>
          <p class="garage-add__hint">
            Elige la marca, el modelo y el año.
          </p>
          <BikeSelector
            :key="selectorKey"
            :loading="saving"
            filter-bikes-with-products
            is-add-bike
            as-row
            @on-bike-select="saveBike"
          />
        </div>
      </section>
    </Transition>

    <!-- ── Bikes ──────────────────────────────────────────────────────────── -->
    <TransitionGroup
      v-if="bikes.length"
      tag="div"
      name="garage-list"
      class="garage-grid"
    >
      <GarageBikeCard
        v-for="bike in bikes"
        :id="`bike-${bikeKey(bike)}`"
        :key="bikeKey(bike)"
        :bike="bike"
        :highlight="highlightKey === bikeKey(bike)"
        :removing="removingKey === bikeKey(bike)"
        @remove="toRemove = $event"
      />

      <button
        v-if="!addOpen"
        key="add-card"
        type="button"
        class="garage-grid__add"
        @click="openAdd"
      >
        <span class="garage-grid__add-icon"><IconPlus :size="26" /></span>
        <strong>Añadir otra moto</strong>
        <span>¿Tienes más de una? Guárdalas todas.</span>
      </button>
    </TransitionGroup>

    <p
      v-if="bikes.length"
      class="garage-page__tip"
    >
      <IconTool :size="16" />
      Al buscar productos, filtramos por tu moto para mostrarte solo lo compatible.
    </p>

    <!-- ── Remove confirmation ───────────────────────────────────────────── -->
    <VDialog
      :model-value="!!toRemove"
      max-width="400"
      @update:model-value="v => { if (!v) toRemove = null }"
    >
      <div class="garage-confirm">
        <h3>¿Quitar esta moto de tu garaje?</h3>
        <p>
          <strong>{{ bikeTitle(toRemove) }}</strong> dejará de aparecer en tu garaje. Puedes volver a agregarla cuando quieras.
        </p>
        <div class="garage-confirm__actions">
          <VBtn
            variant="text"
            rounded="0"
            @click="toRemove = null"
          >
            Cancelar
          </VBtn>
          <VBtn
            color="#d6001c"
            rounded="0"
            @click="removeBike"
          >
            Quitar moto
          </VBtn>
        </div>
      </div>
    </VDialog>

    <VSnackbar
      v-model="toast.show"
      :color="toast.ok ? '#1a1a1a' : '#d6001c'"
      location="bottom center"
      :timeout="3500"
    >
      <span class="d-flex align-center gap-2">
        <component
          :is="toast.ok ? IconCheck : IconAlertCircle"
          :size="18"
        />
        {{ toast.text }}
      </span>
    </VSnackbar>
  </div>
</template>

<style>
.garage-page {
  container-type: inline-size;
}

/* ── Header ────────────────────────────────────────────────────────────── */
.garage-page__header {
  align-items: flex-end;
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  justify-content: space-between;
  margin-bottom: 20px;
}

.garage-page__title {
  align-items: center;
  color: #000;
  display: flex;
  font-size: 28px;
  font-weight: 800;
  gap: 10px;
  margin: 0;
}

.garage-page__count {
  background: #d6001c;
  border-radius: 100px;
  color: #fff;
  font-size: 13px;
  font-weight: 800;
  line-height: 1;
  padding: 5px 10px;
}

.garage-page__subtitle {
  color: #6b6b6b;
  font-size: 14px;
  margin: 4px 0 0;
}

.garage-page__add-btn {
  font-weight: 700;
  letter-spacing: 0.03em;
}

/* ── Add panel ─────────────────────────────────────────────────────────── */
.garage-add {
  background: #fff;
  border: 1px solid #ececec;
  border-radius: 14px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04), 0 8px 24px rgba(0, 0, 0, 0.05);
  margin-bottom: 24px;
  overflow: visible;
}

.garage-add__hero {
  background:
    radial-gradient(90% 120% at 50% 0%, rgba(214, 0, 28, 0.08) 0%, rgba(214, 0, 28, 0) 70%),
    #fafafa;
  border-bottom: 1px solid #ececec;
  border-radius: 14px 14px 0 0;
  padding: 32px 20px 24px;
  text-align: center;
}

.garage-add__hero-icon {
  align-items: center;
  background: #fff;
  border-radius: 50%;
  box-shadow: 0 6px 20px rgba(214, 0, 28, 0.15);
  color: #d6001c;
  display: inline-flex;
  height: 84px;
  justify-content: center;
  margin-bottom: 12px;
  width: 84px;
}

.garage-add__hero h2 {
  color: #000;
  font-size: 20px;
  font-weight: 800;
  margin: 0 0 4px;
}

.garage-add__hero p {
  color: #6b6b6b;
  font-size: 14px;
  margin: 0 auto;
  max-width: 420px;
}

.garage-add__form {
  padding: 20px;
}

.garage-add__title {
  color: #000;
  font-size: 16px;
  font-weight: 800;
  margin: 0;
  text-transform: uppercase;
}

.garage-add__hint {
  color: #6b6b6b;
  font-size: 13px;
  margin: 2px 0 14px;
}

.garage-add .bike-selector-wrapper {
  padding-right: 0 !important;
}

/* ── Grid ──────────────────────────────────────────────────────────────── */
.garage-grid {
  display: grid;
  gap: 18px;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
}

.garage-grid__add {
  align-items: center;
  background: #fafafa;
  border: 2px dashed #d6d6d6;
  border-radius: 14px;
  color: #4a4a4a;
  display: flex;
  flex-direction: column;
  font-size: 13px;
  gap: 6px;
  justify-content: center;
  min-height: 180px;
  padding: 20px;
  text-align: center;
  transition: border-color 0.15s ease, background 0.15s ease, color 0.15s ease;
}

.garage-grid__add strong {
  color: #000;
  font-size: 16px;
}

.garage-grid__add:hover {
  background: rgba(214, 0, 28, 0.03);
  border-color: #d6001c;
}

.garage-grid__add-icon {
  align-items: center;
  background: #fff;
  border-radius: 50%;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
  color: #d6001c;
  display: flex;
  height: 52px;
  justify-content: center;
  margin-bottom: 4px;
  width: 52px;
}

.garage-page__tip {
  align-items: center;
  color: #6b6b6b;
  display: flex;
  font-size: 12px;
  gap: 6px;
  margin: 18px 0 0;
}

/* ── Confirm dialog ────────────────────────────────────────────────────── */
.garage-confirm {
  background: #fff;
  border-radius: 12px;
  padding: 22px 22px 16px;
}

.garage-confirm h3 {
  color: #000;
  font-size: 18px;
  font-weight: 700;
  margin: 0 0 6px;
}

.garage-confirm p {
  color: #4a4a4a;
  font-size: 14px;
  margin: 0;
}

.garage-confirm__actions {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
  margin-top: 18px;
}

/* ── Transitions ───────────────────────────────────────────────────────── */
.garage-slide-enter-active,
.garage-slide-leave-active {
  transition: opacity 0.25s ease, transform 0.25s ease;
}

.garage-slide-enter-from,
.garage-slide-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}

.garage-list-enter-active,
.garage-list-leave-active {
  transition: opacity 0.3s ease, transform 0.3s ease;
}

.garage-list-enter-from,
.garage-list-leave-to {
  opacity: 0;
  transform: scale(0.96);
}

.garage-list-move {
  transition: transform 0.3s ease;
}

/* Narrow: the bike selector stacks its three selects */
@container (max-width: 640px) {
  .garage-add .responsive-grid-row {
    flex-direction: column;
    align-items: stretch;
  }

  .garage-add .responsive-grid-row .grid-item {
    width: 100%;
  }

  .garage-page__title {
    font-size: 24px;
  }
}
</style>
