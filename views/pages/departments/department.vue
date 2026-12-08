<script setup>
import { useConfigStore } from '@core/stores/config'
import Swiper from "@/views/pages/home/swiper.vue"
import AddedValues from "@/views/pages/home/added-values.vue"
import HomeCategories from "@/views/pages/home/home-categories.vue"
import ScrollingText from "@/views/pages/home/scrolling-text.vue"
import FeaturedProducts from "@/views/pages/home/featured-products.vue"
import Dummy from "@/views/pages/home/dummy.vue"
import SingleBanner from "@/views/pages/home/single-banner.vue"
import BrandsBlock from "@/views/pages/home/brands-block.vue"
import FeaturedProductsWithBanner from "@/views/pages/home/featured-products-with-banner.vue"
import Community from "@/views/pages/home/community.vue"
import LatestEvents from "@/views/pages/home/latest-events.vue"
import Seo2 from "@/views/pages/home/seo2.vue"
import EmbajadoresHome from "@/views/pages/home/embajadores-home.vue"
import BikeSearch from "@/views/pages/home/bike-search.vue"
import YoutubeLatest from "@/views/pages/home/youtube-latest.vue"
import CafeRacerCategories from "@/views/pages/home/cafe-racer-categories.vue"
import CafeRacerBrandsBlock from "@/views/pages/home/cafe-racer-brands-block.vue"
import OffRoadCategories from "@/views/pages/home/OffRoadCategories.vue"
import BrandsBlockMx from "@/views/pages/home/BrandsBlockMx.vue"
import OutletPromo from "@/views/pages/home/outlet-promo.vue"
import Vulcanet from "@/views/pages/home/vulcanet.vue"
import LifestyleCategories from "@/views/pages/home/lifestyle-categories.vue"
import EventCreadoresContenidos from "@/views/pages/home/event-creadores-contenidos.vue"
import Sr7 from "@/views/pages/home/sr7.vue"
import BlackFridayHero from "@/views/pages/home/black-friday-hero.vue"
import GiftBudgetHero from "@/views/pages/home/gift-budget-hero.vue"

import Himalaya from "@/views/pages/home/himalaya.vue"
import { Departments } from "@/models/index.js"

const props = defineProps({
  wccId: {
    type: Number,
  },
})


let title = "Motomundi"
if(props.wccId === Departments.Road){
  title = "Motomundi | Calle"
}
if(props.wccId === Departments.CafeRacer){
  title = "Motomundi | Café Racer"
}
if(props.wccId === Departments.LifestyleCategories){
  title = "Motomundi | Lifestyle"
}
if(props.wccId === Departments.Mx){
  title = "Motomundi | Motocross - Enduro"
}


useHead({
  title: title,
  meta: [
    {
      name: 'description',
      content: 'Conoce la historia de cómo una frustración personal se convirtió en la tienda de equipamiento premium más grande de Chile.',
    },
  ],
})


const componentMap = {
  Swiper,
  AddedValues,
  HomeCategories,
  ScrollingText,
  FeaturedProducts,
  Dummy,
  SingleBanner,
  BrandsBlock,
  Community,
  FeaturedProductsWithBanner,
  LatestEvents,
  EmbajadoresHome,
  OutletPromo,
  BikeSearch,
  CafeRacerCategories,
  YoutubeLatest,
  CafeRacerBrandsBlock,
  OffRoadCategories,
  BrandsBlockMx,
  LifestyleCategories,
  BlackFridayHero,
  GiftBudgetHero,
  Sr7,

}

const { isMobile } = useDevice()
const store = useConfigStore()

if(isMobile.value)
  componentMap.Seo2 = Seo2

store.skin = 'default'



const { setDepartment } = useDepartment()

setDepartment(props.wccId)

const { data: homeRs, pending } = await useFetch(`/api/home/home?id=` + props.wccId, {
  key: `home-data-unique-key-` + props.wccId,
  onResponseError({ response }) {
    console.error('[SSR Fetch Error]:', response.status, response._data)
  },
})

const widgets = computed( () => {
  return homeRs.value?.widgets.filter(w =>  !(isMobile && w.name === "SEO") )
})
</script>

<template>
  <VAlert v-if="false">
    <ul>
      <li v-for="widget in widgets">
        {{ widget.id }} {{ widget.component }}
        <span v-if="widget.id == 114930" />
      </li>
    </ul>
  </VAlert>



  <Component
    :is="componentMap[widget.component]"
    v-for="widget in widgets"
    :key="widget.id"
    :widget="widget"
  />

  <!-- ADD HERO COMPONENTS HERE FOR TESTING AND VISUALIZATION -->

</template>

<style lang="scss">
@media (max-width: 960px) and (min-width: 600px) {
  .landing-page-wrapper {
    .v-container {
      padding-inline: 2rem !important;
    }
  }
}

@media (min-width: 960px) {
  .v-container {
    width: 90%;
    min-width: 800px;
    max-width: 1300px;

  }
}
</style>
