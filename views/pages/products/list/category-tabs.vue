<script setup lang="ts">
// Category tabs above a product list: the most important sibling categories as
// icon + label tabs (active one in red) and the rest under a "Más" menu.
// On mobile every tab is shown in a horizontal scroll strip.
// Collection mode (collectionId): "Todos" + the categories of the collection's products;
// the tabs filter the collection (?categories=id) instead of leaving it.
// Data: /api/categories/tabs (backend w3: el/category-tabs.ts).

interface CategoryTab {
  id: number
  name: string
  url: string
  total: number
  to?: string | Record<string, any>
}

interface CategoryTabsResponse {
  categoryId: number | null
  activeId: number | null
  parent: { id: number; name: string; url: string } | null
  tabs: CategoryTab[]
}

const props = defineProps({
  categoryId: {
    type: [String, Number],
    default: null,
  },

  // product collection: tabs filter the collection by category
  collectionId: {
    type: [String, Number],
    default: null,
  },

  // tabs shown before "Más" on desktop
  maxVisible: {
    type: Number,
    default: 5,
  },
})

const route = useRoute()
const isCollection = computed(() => !!props.collectionId)

const { data } = await useFetch<CategoryTabsResponse>('/api/categories/tabs', {
  query: computed(() => (props.collectionId ? { collectionId: props.collectionId } : { categoryId: props.categoryId })),
  key: props.collectionId ? `collection-tabs-${props.collectionId}` : `category-tabs-${props.categoryId}`,
  default: () => ({ categoryId: null, activeId: null, parent: null, tabs: [] }),
})

// collection: link to the same list with ?categories=id (page reset); id 0 = "Todos"
const collectionLink = (id: number) => {
  const query: Record<string, any> = { ...route.query, categories: id || undefined, page: undefined }

  return { path: route.path, query }
}

const tabs = computed<CategoryTab[]>(() => {
  const list = data.value?.tabs ?? []
  if (!isCollection.value)
    return list.map(t => ({ ...t, to: t.url }))

  const all = { id: 0, name: 'Todos', url: '', total: (data.value as any)?.total ?? 0 }

  return [all, ...list].map(t => ({ ...t, to: collectionLink(t.id) }))
})

const activeId = computed(() => {
  if (!isCollection.value)
    return data.value?.activeId ?? null

  // the category filter of the url, when it is one of the tabs; otherwise "Todos"
  const selected = route.query.categories ? String(route.query.categories).split(',') : []
  if (selected.length === 1 && tabs.value.some(t => String(t.id) === selected[0]))
    return Number(selected[0])

  return selected.length === 0 ? 0 : null
})

const parent = computed(() => (isCollection.value ? null : data.value?.parent ?? null))

// a single tab is not worth showing ("Todos" + one category neither)
const enabled = computed(() => tabs.value.length > (isCollection.value ? 2 : 1))

// desktop: first maxVisible tabs (the active one is always among them), the rest go under "Más"
const split = computed(() => {
  const all = tabs.value
  const max = props.maxVisible

  // no point in a "Más" menu holding a single tab
  if (all.length <= max + 1)
    return { visible: all, more: [] as CategoryTab[] }

  const visible = all.slice(0, max)
  const activeIndex = all.findIndex(t => t.id === activeId.value)
  if (activeIndex >= max)
    visible.splice(max - 1, 1, all[activeIndex])

  const visibleIds = new Set(visible.map(t => t.id))

  return { visible, more: all.filter(t => !visibleIds.has(t.id)) }
})

const isActive = (tab: CategoryTab) => tab.id === activeId.value

// mobile: bring the active chip into view without moving the page
const strip = ref<HTMLElement | null>(null)

onMounted(() => {
  const el = strip.value
  const active = el?.querySelector<HTMLElement>('.cat-chip--active')
  if (el && active && el.scrollWidth > el.clientWidth)
    el.scrollLeft += active.getBoundingClientRect().left - el.getBoundingClientRect().left - (el.clientWidth - active.offsetWidth) / 2
})

// ─── Icons (own line icons, 24x24, stroke = currentColor) ─────────────────

const ICONS: Record<string, string> = {
  helmet: '<path d="M3.5 15.2C3.5 9.5 7.6 5 13 5c4.2 0 7.5 3.2 7.5 7.5V17a2 2 0 0 1-2 2H9.8l-4.6-1.5a2.5 2.5 0 0 1-1.7-2.3Z"/><path d="M11.5 10.5h9M11.5 10.5c0 2.1 1.3 3.5 3.2 3.5h5.8"/>',
  jacket: '<path d="M9 3.5 12 6l3-2.5 4.6 2.2L21 12.5l-2.6.9-.9-3v10.1h-11V10.4l-.9 3-2.6-.9 1.4-6.8Z"/><path d="M12 6v14.5M14.5 12.5h1.5"/>',
  pants: '<path d="M6.8 3.5h10.4l1.4 17h-4.2L12 10l-2.4 10.5H5.4Z"/><path d="M6.6 6.5h10.8M12 3.5v6.5"/>',
  glove: '<path d="M8 21v-4L4.6 13.3a1.6 1.6 0 0 1 2.3-2.2L8.5 12.6V6a1.5 1.5 0 0 1 3 0v5M11.5 5.5V4.5a1.5 1.5 0 0 1 3 0V11M14.5 6a1.5 1.5 0 0 1 3 0v5.5M17.5 8.5a1.5 1.5 0 0 1 2.5 1.1v4.6c0 2.9-1.7 5.4-4 6.8"/><path d="M8 18h8"/>',
  boot: '<path d="M6.5 3h6.5v8.8l5.4 2.6A2.8 2.8 0 0 1 20 17v2.5H5V17.2L6.5 15Z"/><path d="M5 17h15M6.5 7h6.5"/>',
  suit: '<path d="M9 3.5h6l.8 2.6L19 8l-1.5 5.2-1.7-1.2V20.5h-3.1L12 14l-.7 6.5H8.2V12l-1.7 1.2L5 8l3.2-1.9Z"/><path d="M12 5.5V14"/>',
  shield: '<path d="M12 3 5 6v5.5c0 4.4 2.9 8 7 9.5 4.1-1.5 7-5.1 7-9.5V6Z"/><path d="M9 9.5h6M9 12.5h6M10 15.5h4"/>',
  rain: '<path d="M12 3.5S6 10 6 14.5a6 6 0 0 0 12 0C18 10 12 3.5 12 3.5Z"/><path d="M9.5 15a2.5 2.5 0 0 0 2.5 2.5"/>',
  bag: '<path d="M5 8.5h14l-1 12H6Z"/><path d="M9 8.5V6.5a3 3 0 0 1 6 0v2M9 12.5h6"/>',
  headset: '<path d="M4.5 14v-2a7.5 7.5 0 0 1 15 0v2"/><rect x="3" y="13" width="4" height="6.5" rx="1.5"/><rect x="17" y="13" width="4" height="6.5" rx="1.5"/><path d="M19 19.5c0 1-1 1.5-2.5 1.5H13"/>',
  tire: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.5"/><path d="M12 3.5v5M12 15.5v5M3.5 12h5M15.5 12h5"/>',
  shirt: '<path d="M8.5 3.5 12 5.2l3.5-1.7L21 6.6l-2 4-2.5-1.1v11h-9v-11L5 10.6l-2-4Z"/>',
  bottle: '<path d="M10 3h4v3.5l1.8 2.2c.5.6.7 1.3.7 2V20a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1v-9.3c0-.7.2-1.4.7-2L10 6.5Z"/><path d="M7.5 13h9"/>',
  wrench: '<path d="M14.8 3.6a4.6 4.6 0 0 0-4.4 6.2L3.8 16.4a1.7 1.7 0 0 0 0 2.4l1.4 1.4a1.7 1.7 0 0 0 2.4 0l6.6-6.6a4.6 4.6 0 0 0 6.2-4.4l-2.9 2.9-2.9-.5-.5-2.9Z"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>',
}

// first match wins, so the more specific words go first
const ICON_RULES: [RegExp, string][] = [
  [/cubreguante|guante/, 'glove'],
  [/cubrebota|bota|calzado|zapatill/, 'boot'],
  [/impermeab|lluvia/, 'rain'],
  [/casco/, 'helmet'],
  [/chaqueta|parka|cortaviento/, 'jacket'],
  [/pantal|jean/, 'pants'],
  [/traje|mono|conjunto|equipacion completa/, 'suit'],
  [/protecc|espalder|airbag|chaleco|rodiller|coder|peto|faja|cuello/, 'shield'],
  [/bolsa|mochila|maleta|alforja|baul|top ?case|portaequipaje/, 'bag'],
  [/intercom|electr|gps|comunic|audio/, 'headset'],
  [/neumatic|llanta|camara/, 'tire'],
  [/camiset|jersey|primera|sotocasco|sotomono|calcet|ropa|polera|poleron|casual/, 'shirt'],
  [/limpie|aceite|lubric|cuidado|quimic|mantenc/, 'bottle'],
  [/repuest|recambio|herramient|deslizad|tija|tapa|freno|cadena|filtro|bateri/, 'wrench'],
]

const normalize = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

const iconFor = (name: string) => {
  const n = normalize(name ?? '')
  const rule = ICON_RULES.find(([re]) => re.test(n))

  return ICONS[rule ? rule[1] : 'grid']
}
</script>

<template>
  <nav
    v-if="enabled"
    class="cat-tabs"
    aria-label="Categorías"
  >
    <!-- desktop: top tabs + "Más" -->
    <ul class="cat-tabs__row">
      <li
        v-for="tab in split.visible"
        :key="tab.id"
        class="cat-tabs__item"
      >
        <NuxtLink
          :to="tab.to"
          class="cat-tab"
          :class="{ 'cat-tab--active': isActive(tab) }"
          :aria-current="isActive(tab) ? 'page' : undefined"
        >
          <svg
            class="cat-tab__icon"
            viewBox="0 0 24 24"
            aria-hidden="true"
            v-html="iconFor(tab.name)"
          />
          <span class="cat-tab__label">{{ tab.name }}</span>
        </NuxtLink>
      </li>

      <li
        v-if="split.more.length"
        class="cat-tabs__item cat-tabs__item--more"
      >
        <VMenu
          location="bottom end"
          offset="4"
        >
          <template #activator="{ props: menuProps, isActive: open }">
            <button
              v-bind="menuProps"
              type="button"
              class="cat-tab cat-tab--more"
              :class="{ 'cat-tab--open': open }"
            >
              <span class="cat-tab__label">Más</span>
              <svg
                class="cat-tab__chevron"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>
          </template>

          <div class="cat-more">
            <NuxtLink
              v-for="tab in split.more"
              :key="tab.id"
              :to="tab.to"
              class="cat-more__link"
            >
              <svg
                class="cat-more__icon"
                viewBox="0 0 24 24"
                aria-hidden="true"
                v-html="iconFor(tab.name)"
              />
              <span>{{ tab.name }}</span>
            </NuxtLink>
            <NuxtLink
              v-if="parent"
              :to="parent.url"
              class="cat-more__all"
            >
              Ver todo {{ parent.name }}
            </NuxtLink>
          </div>
        </VMenu>
      </li>
    </ul>

    <!-- mobile: every tab in a horizontal scroll strip -->
    <div
      ref="strip"
      class="cat-tabs__scroll"
    >
      <NuxtLink
        v-for="tab in tabs"
        :key="tab.id"
        :to="tab.to"
        class="cat-chip"
        :class="{ 'cat-chip--active': isActive(tab) }"
        :aria-current="isActive(tab) ? 'page' : undefined"
      >
        <svg
          class="cat-chip__icon"
          viewBox="0 0 24 24"
          aria-hidden="true"
          v-html="iconFor(tab.name)"
        />
        <span>{{ tab.name }}</span>
      </NuxtLink>
    </div>
  </nav>
</template>

<style scoped>
.cat-tabs {
  --ct-red: #C74044;
  --ct-red-dark: #C74044;
  --ct-bg: #f2f2f2;
  --ct-bg-hover: #e6e6e6;
  --ct-text: #1a1a1a;

  padding: 0 15px;
  margin-block: 0 20px;
  margin-inline: auto;
  max-inline-size: 1280px;
}

/* ── desktop row ─────────────────────────────── */

.cat-tabs__row {
  display: flex;
  gap: 8px;
  list-style: none;
  margin: 0;
  padding: 0;
}

.cat-tabs__item {
  flex: 1 1 0;
  min-inline-size: 0;
}

.cat-tabs__item--more {
  flex: 0 0 140px;
}

.cat-tab {
  font-family: inherit;
  font-size: 100%;
  font-style: inherit;
  font-weight: inherit;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 0;
  background: var(--ct-bg);
  block-size: 45px;
  color: var(--ct-text);
  cursor: pointer;
  gap: 10px;
  inline-size: 100%;
  padding-block: 0;
  padding-inline: 12px;
  text-decoration: none;
  text-transform: uppercase;
  transition: background-color .15s ease, color .15s ease;
}

.cat-tab:hover,
.cat-tab--open {
  background: var(--ct-bg-hover);
}

.cat-tab:focus-visible {
  outline: 2px solid var(--ct-red);
  outline-offset: 2px;
}

.cat-tab--active,
.cat-tab--active:hover {
  background: var(--ct-red);

  color: #fff;
}

.cat-tab__icon,
.cat-more__icon,
.cat-chip__icon,
.cat-tab__chevron {
  fill: none;
  stroke: currentcolor;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.cat-tab__icon {
  flex: 0 0 auto;
  block-size: 30px;
  inline-size: 30px;
  stroke-width: 1.0;
}

.cat-tab__label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cat-tab__chevron {
  block-size: 18px;
  inline-size: 18px;
  stroke-width: 2;
  transition: transform .15s ease;
}

.cat-tab--open .cat-tab__chevron {
  transform: rotate(180deg);
}

/* ── "Más" menu ──────────────────────────────── */

.cat-more {
  font-family: inherit;
  font-size: 100%;
  font-style: inherit;
  font-weight: inherit;
  display: flex;
  flex-direction: column;
  border: 1px solid #e0e0e0;
  background: #fff;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 12%);
  max-block-size: 440px;
  min-inline-size: 240px;
  overflow-y: auto;
  padding-block: 6px;
}

.cat-more__link {
  font-family: inherit;
  font-size: 100%;
  font-style: inherit;
  font-weight: inherit;
  display: flex;
  align-items: center;
  color: var(--ct-text, #1a1a1a);
  gap: 10px;
  padding-block: 9px;
  padding-inline: 16px;
  text-decoration: none;
  text-transform: uppercase;
}

.cat-more__link:hover {
  background: #f7f7f7;
  color: #b21b15;
}

.cat-more__icon {
  flex: 0 0 auto;
  block-size: 20px;
  inline-size: 20px;
  stroke-width: 1.5;
}

.cat-more__all {
  font-family: inherit;
  font-size: 100%;
  font-style: inherit;
  font-weight: inherit;
  border-block-start: 1px solid #eee;
  color: #b21b15;
  margin-block-start: 4px;
  padding-block: 10px 6px;
  padding-inline: 16px;
  text-decoration: none;
  text-transform: uppercase;
}

.cat-more__all:hover {
  text-decoration: underline;
}

/* ── mobile strip ────────────────────────────── */

.cat-tabs__scroll {
  display: none;
  gap: 8px;
  overflow-x: auto;
  padding-block-end: 4px;
  scroll-snap-type: x proximity;
  scrollbar-width: none;
}

.cat-tabs__scroll::-webkit-scrollbar {
  display: none;
}

.cat-chip {
  font-family: inherit;
  font-size: 100%;
  font-style: inherit;
  font-weight: inherit;
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  background: var(--ct-bg);
  block-size: 42px;
  color: var(--ct-text);
  gap: 8px;
  padding-inline: 14px;
  scroll-snap-align: start;
  text-decoration: none;
  text-transform: uppercase;
  white-space: nowrap;
}

.cat-chip--active {
  background: var(--ct-red);
  color: #fff;
}

.cat-chip__icon {
  block-size: 22px;
  inline-size: 22px;
  stroke-width: 1.5;
}

@media (max-width: 959px) {
  .cat-tabs__row {
    display: none;
  }

  .cat-tabs__scroll {
    display: flex;
  }

  .cat-tabs {
    padding: 0 15px;
    padding-inline: 2.5%;
  }
}
</style>
