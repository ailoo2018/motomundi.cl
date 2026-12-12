import { defineStore } from 'pinia'
import type {CurrencyAmount} from "@/types/checkout.types";

export interface ShippingCost {
  cost: CurrencyAmount;
  freeShipping: CurrencyAmount;

}

/** Mundipesos the customer chose to use in this checkout. 1 mundipeso = $1. */
export interface MundipesosState {
  loaded: boolean;
  loading: boolean;
  loggedIn: boolean;
  balance: number;
  minToPay: number; // gateways need at least this much left to charge
  use: boolean;
  requested: number; // 0 = as many as possible
}

export interface CartStoreState{
  cupon: any;
  mundipesos: MundipesosState;
  cart: any;
  shipmentMethodCost: ShippingCost;
  loading: boolean;
  isApplyingCoupon: boolean;
}

export const useCartStore = defineStore('cart', {
  state: () : CartStoreState => ({
    coupon: null,
    cart: { wuid: null, items: [], total: 0 },
    loading: false,
    isApplyingCoupon: false,
    mundipesos: {
      loaded: false,
      loading: false,
      loggedIn: false,
      balance: 0,
      minToPay: 1000,
      use: false,
      requested: 0,
    },
  }),
  getters: {
    currency: state => {
      return useCookie("mm_currency").value || "CLP"
    },
    points: state => state.total * .02,
    items: state => state.items,
    subtotal: state => state.cart.items.reduce((acc, item) => acc + (item.price * item.quantity)/1.19, 0),
    total: state => {
      let discount = state.coupon?.discount || 0

      return (state.cart.items.reduce((acc, item) => acc + (item.price * item.quantity), 0) )
        - discount
        || 0
    },
    iva: state =>{
      return (state.total - state.subtotal) || 0
    },
  },
  actions: {

    async fetchMundipesos() {
      this.mundipesos.loading = true
      try {
        const data: any = await $fetch('/api/checkout/points')

        this.mundipesos.loggedIn = !!data.loggedIn
        this.mundipesos.balance = Math.max(0, Math.floor(data.balance || 0))
        if (data.minToPay != null)
          this.mundipesos.minToPay = data.minToPay
        if (!this.mundipesos.loggedIn || this.mundipesos.balance === 0)
          this.mundipesos.use = false
      } catch (e) {
        console.error("fetchMundipesos", e)
        this.mundipesos.balance = 0
        this.mundipesos.use = false
      } finally {
        this.mundipesos.loaded = true
        this.mundipesos.loading = false
      }
    },

    setUseMundipesos(use: boolean) {
      this.mundipesos.use = use
      if (!use)
        this.mundipesos.requested = 0
    },

    setMundipesosAmount(amount: number) {
      this.mundipesos.requested = Math.max(0, Math.floor(Number(amount) || 0))
    },

    async onCartModified(){
      await this.reapplyCoupon()
    },

    async setShippingCost(m : ShippingCost){
      this.shipment = m
    },

    async reapplyCoupon() {
      if (!this.coupon) return

      try {
        this.isApplyingCoupon = true

        console.log("reapply: " + this.coupon.name)
        await this.addCoupon(this.coupon.name)
      } catch (e) {
        // If the cart no longer meets coupon requirements, clear it

        this.coupon = null
      }finally{
        this.isApplyingCoupon = false
      }
    },

    async findCart(id){
      this.loading = true
      try {
        const data = await $fetch('/api/cart/find-by-id', { query: { id } })

        this.cart = data
        this.cart.wuid = data.wuid
        this.cart.items.forEach(i => i.loading = false)
        
        return this.cart
      } finally {
        this.loading = false
      }

    },


    async removeCoupon() {
      console.log("remove coupon")
      if(!this.coupon)
        return

      this.coupon = null
    },

    async addCoupon(code) {
      this.loading = true
      try {
        const data = await $fetch('/api/checkout/promocode', {
          credentials: 'include',
          method: 'POST',
          body: {
            code: code,
          },
        })

        this.coupon = data.coupon
      }finally {
        this.loading = false
      }


    },

    async fetchCart(wuid) {
      this.loading = true
      try {
        const data = await $fetch('/api/cart/', { query: { wuid } })

        this.cart = data
        this.cart.wuid = wuid
        this.cart.items.forEach(i => i.loading = false)


      } finally {
        this.loading = false
      }
    },

    async setUser(wuid, userId) {

      console.log("calling setUser " + userId)

      this.loading = true
      try {
        const data = await $fetch('/api/cart/set-user', {
          method: "POST",
          headers: {
            'Content-Type': 'application/json',
          },
          body: { wuid, userId },
        })

        this.cart = data
        this.cart.wuid = wuid
        this.cart.items.forEach(i => i.loading = false)
      }catch(e){
        console.error(e)
      }finally{
        this.loading = false
      }
    },

    async add(item, wuid){
      item.wuid = wuid

      const resAdd = await $fetch(`/api/cart/add`, {
        method: "POST",
        body: JSON.stringify(item),
      },
      )

      await this.fetchCart(resAdd.wuid)
      await this.onCartModified()
    },

    async removeItem(cartItem) {
      try {
        cartItem.loading = true

        const cart = await $fetch('/api/cart/remove-item', {
          method: 'GET',
          query: { wuid: this.cart.wuid, itemId: cartItem.id, type: cartItem.type },
        })

        this.cart = cart
        await this.onCartModified()
      } catch (e) {
        console.error(e)
      } finally {
        cartItem.loading = true
      }
    },

    async emptyCart() {

      const data = await $fetch('/api/cart/empty', {
        method: 'GET',
        query: { wuid: this.wuid },
      })

      this.cart = data
      this.coupon = null

    },

    async updateQuantity(wuid, itemId, newQty) {
      // 1. Optimistic Update (Immediate UI response)
      const item = this.cart.items.find(i => i.id === itemId)
      if (!item) return

      const previousQty = item.quantity

      item.quantity = newQty
      item.loading = true

      try {
        // 2. Server Sync
        await $fetch('/api/cart/update-quantity', {
          method: 'POST',
          body: { wuid, itemId, quantity: newQty },
        })


        await this.onCartModified()


      } catch (error) {
        // 4. Rollback if API fails
        item.quantity = previousQty
        console.error("Failed to update cart", error)
      } finally {
        item.loading = false
      }
    },
  },
})
