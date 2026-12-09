<script setup>
import DesktopFilters from "@/views/pages/products/list/desktop-filters.vue"
import ProductListItem from "@/views/pages/products/list/product-list-item.vue"
import { useProductList } from "@/composables/useProductList.js"
import MobileFilterDrawer from "@/views/pages/products/list/mobile-filter-drawer.vue"
import TireFinder from "@/views/pages/products/list/tire-finder.vue"
import CategoryTabs from "@/views/pages/products/list/category-tabs.vue"

const props = defineProps({

  baseQuery: {
    type: Array,
    default: () => [],
  },
})

console.log("props.baseQuery", props.baseQuery)

const isFilterDrawerOpen = ref(false)

const {
  products,
  title,
  total,
  loading,
  queryDesc,
  currentPage,
  totalPages,
  applyFilters,
  filters,
  orderBy,
  tireSpec,
  setTireSpec,
} = useProductList({ baseQuery: props.baseQuery })

const route = useRoute()

// single category of the list (from the friendly url or ?categories=), used by the tire finder
const categoryId = computed(() => {
  const base = props.baseQuery.find(q => q.type === "categories")?.values ?? []
  const fromUrl = route.query.categories ? String(route.query.categories).split(",") : []
  const ids = base.length ? base : fromUrl

  return ids.length === 1 ? ids[0] : null
})

// product collection of the list (friendly url or ?collection=): its tabs filter the collection
const collectionId = computed(() =>
  props.baseQuery.find(q => q.type === "collection")?.value ?? route.query.collection ?? null)

// the tire finder replaces the raw "tirespec" facet
const visibleFilters = computed(() => {
  if (!categoryId.value || !Array.isArray(filters.value))
    return filters.value

  return filters.value.filter(f => f.type !== "tirespec")
})


useSeoMeta({
  title: () => title || 'Loading Product...',
  ogTitle: () => title,
  description: () => title,
  ogDescription: () => title,
})


const onOrderBy = ob => {
  orderBy.value = ob
}


const onFilter = filters => {
  applyFilters(filters)
}
</script>

<template>

  <div class="list-continer pt-6 pb-10">
    <section>
      <div class="filters__header">

        <!-- page title -->
        <div class="row">
          <div class="container">
            <div class="filters__header-title">
              <h1
                v-if="title"
                class="header-title mb-4"
              >
                <span class="total-results">{{ total }}</span>
                {{ title }}
              </h1>
            </div>
          </div>
        </div>
        <!-- / page title -->

        <!-- sibling categories as tabs (Cascos | Chaquetas | ... | Más) -->

        <TireFinder
          v-if="categoryId"
          :key="categoryId"
          :category-id="categoryId"
          :model-value="tireSpec"
          @search="setTireSpec"
        />

        <!-- filters (really is mobile and desktop -->
        <DesktopFilters
          :filters="visibleFilters"
          @on-order-by="onOrderBy"
          @on-filter="onFilter"
        />

        <CategoryTabs
          v-if="collectionId"
          :key="`collection-tabs-${collectionId}`"
          :collection-id="collectionId"
        />
        <CategoryTabs
          v-else-if="categoryId"
          :key="`category-tabs-${categoryId}`"
          :category-id="categoryId"
        />

      </div>
      <section class="pa-1 results-list ">
        <div
          v-if="loading"
          class="d-flex justify-center align-center py-12"
        >
          <VProgressCircular
            indeterminate
            color="primary"
            size="64"
          />
        </div>
        <div class="product-list ">
          <div>
            <div
              id="resultscontainer"
              class="row products banner--right has-banner"
            >
              <div
                v-for="product in products"
                :key="product.id"
                class="col s6 m4 lc5"
              >
                <ProductListItem  :product="product" />
              </div>
            </div>
          </div>
        </div>
      </section>
    </section>


    <VPagination
      v-model="currentPage"
      :length="totalPages"
    />
  </div>
</template>

<style scoped scss>
.container {
  /*inline-size: 95%;*/
  padding: 0 15px;
  margin-block: 0;
  margin-inline: auto;
  max-inline-size: 1280px;
}

.products > .col {
  margin-block-end: 15px;
}

.product-list .products {
  display: flex;
  flex-wrap: wrap;
}

.product-list .products.has-banner {
  display: grid;
  gap: unset;
  grid-auto-flow: dense;
  grid-template-columns: 1fr 1fr 1fr 1fr 1fr;
  grid-template-rows: auto;
}

.product-list .products.has-banner > .col {
  inline-size: 100% !important;
  justify-self: stretch;
}

.product-list .products.row > .col {
  margin-inline-start: 0;
}

.filters__header .filters__header-title .header-title {
  display: block;
  font-size: 17px;
  font-weight: 900;
  padding-block: 15px 4px;
  padding-inline: 0;
  text-transform: uppercase;
}


@media only screen and (min-width: 993px) {
  .filters__header .filters__header-title .header-title {
    font-size: 25px;
  }
}

@media only screen and (max-width: 600px) {
  .product-list .products.has-banner {
    grid-template-columns: 1fr 1fr;
  }
}
</style>


