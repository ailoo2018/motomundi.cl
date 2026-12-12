<script setup lang="ts">
import LoginDialog from "~/components/dialogs/LoginDialog.vue"
import { useCartStore } from "@/stores/cart"
import { useCartSummary } from "@/composables/checkout/useCartSummary"

/**
 * "Pay part of this order with mundipesos", shown at the top of the payment step.
 * The amount goes to the order through cartStore.mundipesos; the account is charged
 * by the backend only when the payment is accepted.
 */
const cartStore = useCartStore()
const { maxMundipesos, mundipesosApplied, total, totalBeforePoints } = useCartSummary()
const { formatCurrency } = useCurrencyConverter()

const mp = computed(() => cartStore.mundipesos)
const showLogin = ref(false)
const editing = ref(false)
const amountInput = ref<string>('')
const amountError = ref('')

const canUse = computed(() => mp.value.loggedIn && maxMundipesos.value > 0)
const earned = computed(() => Math.max(0, Math.round((cartStore.total - mundipesosApplied.value) * 0.02)))

// Smallest order total where the balance can be used at all
const minOrderTotal = computed(() => mp.value.minToPay + 1)

const toggle = () => {
  if (!canUse.value)
    return
  cartStore.setUseMundipesos(!mp.value.use)
  editing.value = false
  amountError.value = ''
}

const startEdit = () => {
  amountInput.value = String(mundipesosApplied.value)
  amountError.value = ''
  editing.value = true
}

const applyAmount = () => {
  const value = Math.floor(Number(String(amountInput.value).replace(/\D/g, '')) || 0)
  if (value <= 0) {
    amountError.value = 'Ingresa cuántos mundipesos quieres usar'

    return
  }
  if (value > maxMundipesos.value) {
    amountError.value = `Puedes usar hasta ${formatMundipesos(maxMundipesos.value)}`

    return
  }
  cartStore.setMundipesosAmount(value === maxMundipesos.value ? 0 : value)
  editing.value = false
}

const useAll = () => {
  cartStore.setMundipesosAmount(0)
  editing.value = false
  amountError.value = ''
}

const onLoggedIn = async () => {
  showLogin.value = false
  await cartStore.fetchMundipesos()
}

onMounted(async () => {
  await cartStore.fetchMundipesos()
})
</script>

<template>
  <section
    class="mundipesos"
    :class="{ 'mundipesos--active': mp.use && mundipesosApplied > 0, 'mundipesos--muted': mp.loaded && !canUse }"
    aria-labelledby="mundipesos-title"
  >
    <!-- Loading -->
    <div
      v-if="!mp.loaded"
      class="mundipesos__row"
    >
      <VIcon
        icon="tabler-coin-monero-filled"
        class="mundipesos__icon"
      />
      <span class="mundipesos__muted-text">Buscando tus mundipesos…</span>
      <VProgressCircular
        indeterminate
        size="18"
        width="2"
        class="ms-auto"
      />
    </div>

    <!-- Guest -->
    <div
      v-else-if="!mp.loggedIn"
      class="mundipesos__row"
    >
      <VIcon
        icon="tabler-coin-monero-filled"
        class="mundipesos__icon"
      />
      <div class="mundipesos__text">
        <strong id="mundipesos-title">¿Tienes mundipesos?</strong>
        <span>
          <a
            href="#"
            class="mundipesos__link"
            @click.prevent="showLogin = true"
          >Inicia sesión</a> para usarlos en esta compra.
        </span>
      </div>
    </div>

    <!-- No balance -->
    <div
      v-else-if="mp.balance === 0"
      class="mundipesos__row"
    >
      <VIcon
        icon="tabler-coin-monero-filled"
        class="mundipesos__icon"
      />
      <div class="mundipesos__text">
        <strong id="mundipesos-title">Mundipesos</strong>
        <span>Aún no tienes saldo. Con esta compra acumulas <strong>{{ formatMundipesos(earned) }}</strong>.</span>
      </div>
    </div>

    <!-- Balance, but the order is too small -->
    <div
      v-else-if="maxMundipesos === 0"
      class="mundipesos__row"
    >
      <VIcon
        icon="tabler-coin-monero-filled"
        class="mundipesos__icon"
      />
      <div class="mundipesos__text">
        <strong id="mundipesos-title">Tienes {{ formatMundipesos(mp.balance) }} mundipesos</strong>
        <span>Puedes usarlos en compras sobre {{ formatCurrency(minOrderTotal, 'CLP') }}.</span>
      </div>
    </div>

    <!-- Can use -->
    <template v-else>
      <div
        class="mundipesos__row mundipesos__row--toggle"
        role="switch"
        tabindex="0"
        :aria-checked="mp.use"
        @click="toggle"
        @keydown.enter.prevent="toggle"
        @keydown.space.prevent="toggle"
      >
        <VIcon
          icon="tabler-coin-monero-filled"
          class="mundipesos__icon"
        />
        <div class="mundipesos__text">
          <strong id="mundipesos-title">Usar mis mundipesos</strong>
          <span>Tienes <strong>{{ formatMundipesos(mp.balance) }}</strong> · 1 mundipeso = $1</span>
        </div>
        <VSwitch
          :model-value="mp.use"
          color="success"
          inset
          hide-details
          density="compact"
          class="mundipesos__switch"
          aria-hidden="true"
          tabindex="-1"
          @click.stop="toggle"
        />
      </div>

      <div
        v-if="mp.use"
        class="mundipesos__body"
      >
        <div
          v-if="!editing"
          class="mundipesos__applied"
        >
          <div>
            <span class="mundipesos__saving">− {{ formatCurrency(mundipesosApplied, 'CLP') }}</span>
            <span class="mundipesos__muted-text">
              usando {{ formatMundipesos(mundipesosApplied) }} de {{ formatMundipesos(mp.balance) }} mundipesos
            </span>
          </div>
          <a
            href="#"
            class="mundipesos__link"
            @click.prevent="startEdit"
          >Cambiar monto</a>
        </div>

        <form
          v-else
          class="mundipesos__edit"
          @submit.prevent="applyAmount"
        >
          <VTextField
            v-model="amountInput"
            inputmode="numeric"
            label="Mundipesos a usar"
            density="comfortable"
            rounded="0"
            :hint="`Máximo ${formatMundipesos(maxMundipesos)}`"
            persistent-hint
            :error-messages="amountError"
            autofocus
          />
          <VBtn
            type="submit"
            color="#000"
            rounded="0"
            height="48"
          >
            Aplicar
          </VBtn>
          <a
            href="#"
            class="mundipesos__link mundipesos__use-all"
            @click.prevent="useAll"
          >Usar el máximo</a>
        </form>

        <div class="mundipesos__summary">
          <span>Pagas con tu medio de pago</span>
          <strong>{{ formatCurrency(total, 'CLP') }}</strong>
        </div>
        <p
          v-if="maxMundipesos < mp.balance"
          class="mundipesos__note"
        >
          Dejamos {{ formatCurrency(Math.max(0, Math.round(totalBeforePoints) - maxMundipesos), 'CLP') }} para pagar con tu medio de pago,
          el mínimo que acepta el medio de pago.
        </p>
      </div>
    </template>

    <LoginDialog
      v-model:is-dialog-visible="showLogin"
      @user-logged-in="onLoggedIn"
      @closed="showLogin = false"
    />
  </section>
</template>

<style scoped>
.mundipesos {
  border: 1px solid #d3d3d3;
  border-radius: 4px;
  margin: 10px;
  transition: background-color .2s ease, border-color .2s ease;
}

.mundipesos--active {
  background-color: #f2f9f1;
  border-color: #96cd91;
}

.mundipesos__row {
  align-items: center;
  display: flex;
  gap: 12px;
  padding: 12px;
}

.mundipesos__row--toggle {
  cursor: pointer;
  user-select: none;
}

.mundipesos__row--toggle:focus-visible {
  outline: 2px solid #000;
  outline-offset: -2px;
}

.mundipesos__icon {
  color: #d6001c;
  flex-shrink: 0;
  font-size: 28px;
}

.mundipesos--muted .mundipesos__icon {
  color: #9e9e9e;
}

.mundipesos__text {
  display: flex;
  flex-direction: column;
  flex-grow: 1;
  font-size: 14px;
  line-height: 1.35;
  min-width: 0;
}

.mundipesos__text > strong {
  color: #000;
  font-size: 16px;
}

.mundipesos__text span {
  color: #555;
}

.mundipesos__switch {
  flex: 0 0 auto;
}

.mundipesos__body {
  border-top: 1px dashed #b9dcb5;
  padding: 10px 12px 12px 52px;
}

.mundipesos__applied {
  align-items: center;
  display: flex;
  flex-wrap: wrap;
  gap: 8px 16px;
  justify-content: space-between;
}

.mundipesos__applied > div {
  display: flex;
  flex-direction: column;
}

.mundipesos__saving {
  color: #2e7d32;
  font-size: 20px;
  font-weight: 700;
}

.mundipesos__muted-text {
  color: #666;
  font-size: 13px;
}

.mundipesos__link {
  color: #000;
  font-size: 14px;
  font-weight: 600;
  text-decoration: underline;
  white-space: nowrap;
}

.mundipesos__edit {
  align-items: flex-start;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.mundipesos__edit :deep(.v-input) {
  flex: 1 1 180px;
}

.mundipesos__use-all {
  align-self: center;
  margin-left: 4px;
}

.mundipesos__summary {
  align-items: baseline;
  border-top: 1px solid #e0e0e0;
  display: flex;
  font-size: 14px;
  justify-content: space-between;
  margin-top: 12px;
  padding-top: 10px;
}

.mundipesos__summary strong {
  color: #000;
  font-size: 18px;
}

.mundipesos__note {
  color: #777;
  font-size: 12px;
  margin: 6px 0 0;
}

@media only screen and (max-width: 600px) {
  .mundipesos__body {
    padding-left: 12px;
  }
}
</style>
