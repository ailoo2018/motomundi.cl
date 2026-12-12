import type {ShipmentInformation} from "@/types/checkout.types";


export const useCartSummary = () => {
  const checkoutStore = useCheckoutStore()
  const cartStore = useCartStore()

  const getTotalBeforeShipping = () =>{
    var country : Country = checkoutStore.getCountryData()

    if(country?.iso === "CL"){
      return cartStore.iva + cartStore.subtotal
    }
    return cartStore.subtotal
  }

  const getTotalBeforePoints = () =>{
    return getTotalBeforeShipping() + shippingCost.value
  }

  /** Most mundipesos this order accepts: CLP orders only, leaving minToPay for the gateway. */
  const maxMundipesos = computed(() => {
    const mp = cartStore.mundipesos
    const country = checkoutStore.getCountryData()
    if (!mp?.loggedIn || (country?.iso && country.iso !== "CL") || cartStore.currency !== "CLP")
      return 0

    const byOrder = Math.floor(Math.round(getTotalBeforePoints()) - mp.minToPay)

    return Math.max(0, Math.min(mp.balance, byOrder))
  })

  /** Mundipesos that will actually go to the order (the request clamped to the current max). */
  const mundipesosApplied = computed(() => {
    const mp = cartStore.mundipesos
    if (!mp?.use)
      return 0

    const wanted = mp.requested > 0 ? mp.requested : maxMundipesos.value

    return Math.min(wanted, maxMundipesos.value)
  })

  const getTotal = () =>{
    return getTotalBeforePoints() - mundipesosApplied.value
  }

  const totalBeforeShipping = computed(() => {
    return getTotalBeforeShipping()
  })

  const shippingCost = computed (() => {
    console.log("computed shippingcost")

    const shippingInfo : ShipmentInformation | undefined =checkoutStore?.getShippingInfo()
    if(shippingInfo && shippingInfo.shipmentMethod){

      if(shippingInfo.shipmentMethod.freeShipping?.amount > 0){
        const freeShippingAmount : number = shippingInfo.shipmentMethod.freeShipping.amount
        if(getTotalBeforeShipping() >= freeShippingAmount)
          return 0
      }

      return shippingInfo.shipmentMethod?.price || 0
    }
    
    return 0
  })

  const subtotal = computed(() => {
    return cartStore.subtotal
  })

  const total = computed(() => {
    return getTotal()
  })

  const totalBeforePoints = computed(() => {
    return getTotalBeforePoints()
  })

  return {
    shippingCost,
    subtotal,
    totalBeforeShipping,
    totalBeforePoints,
    maxMundipesos,
    mundipesosApplied,
    total,
  }
}
