<script setup>
import {NuxtLink} from '#components'

defineProps({
  // Optional CMS widget payload (kept for compatibility with the home componentMap)
  widget: {
    type: Object,
    default: null,
  },
})

// Each tile opens the product list filtered by price (inclusive, CLP), via ?minPrice= / ?maxPrice=
const LIST_PATH = '/products/list'

const budgets = [
  {
    key: 'under-30',
    pre: 'Regalos',
    amount: '$29.990',
    post: 'o menos',
    url: 'regalos-29990-o-menos',
    query: {maxPrice: 29990},
  },
  {
    key: '30-70',
    pre: 'De',
    amount: '$30.000',
    url: 'regalos-30000-a-69990',
    post: 'a $69.990',
    query: {minPrice: 30000, maxPrice: 69990},
  },
  {
    key: '70-100',
    pre: 'De',
    url: 'regalos-70000-a-99990',
    amount: '$70.000',
    post: 'a $99.990',
    query: {minPrice: 70000, maxPrice: 99990},
  },
  {
    key: 'premium',
    pre: 'Regalos sobre',
    amount: '$100.000',
    url: 'regalos-sobre-100000',
    query: {minPrice: 100000},
    premium: true,
  },
]
</script>

<template>
  <section
    class="gb-hero"
    aria-labelledby="gb-hero-title"
  >
    <div class="gb-hero__bg"/>
    <div class="gb-hero__accent-bar"/>

    <div class="gb-hero__inner">
      <header class="gb-hero__header">

        <h2
          id="gb-hero-title"
          class="gb-hero__heading"
        >
          <span class="gb-hero__heading-top">Regalos por</span>
          <span class="gb-hero__heading-accent">presupuesto</span>
        </h2>

        <p class="gb-hero__sub">
          Encuentra el regalo perfecto para quien vive en dos ruedas. Elige cuánto quieres gastar y nosotros te
          mostramos las mejores opciones.
        </p>
      </header>

      <ul class="gb-tiles">
        <li
          v-for="b in budgets"
          :key="b.key"
          class="gb-tiles__item"
        >
          <NuxtLink
            :to="{ path: b.url }"
            class="gb-tile"
            :class="{ 'gb-tile--premium': b.premium }"
          >
            <svg
              class="gb-tile__icon"
              viewBox="0 0 48 48"
              fill="none"
              aria-hidden="true"
            >
              <rect
                x="7"
                y="19"
                width="34"
                height="24"
                rx="2"
                stroke="currentColor"
                stroke-width="2.5"
              />
              <rect
                x="4"
                y="12"
                width="40"
                height="8"
                rx="2"
                stroke="currentColor"
                stroke-width="2.5"
              />
              <path
                d="M24 12V43"
                stroke="currentColor"
                stroke-width="2.5"
              />
              <path
                d="M24 12C24 12 21 4 15.5 5.5C11 6.8 13 12 17 12H24ZM24 12C24 12 27 4 32.5 5.5C37 6.8 35 12 31 12H24Z"
                stroke="currentColor"
                stroke-width="2.5"
                stroke-linejoin="round"
              />
            </svg>

            <span class="gb-tile__pre">{{ b.pre }}</span>
            <span
              class="gb-tile__amount"
              :class="{ 'gb-tile__amount--last': !b.post }"
            >
              <span
                v-if="b.preAmount"
                class="gb-tile__pre-amount"
              >{{ b.preAmount }}</span>
              {{ b.amount }}
            </span>
            <span
              v-if="b.post"
              class="gb-tile__post"
            >{{ b.post }}</span>

            <span class="gb-tile__cta">
              Ver regalos
              <svg
                width="18"
                height="18"
                viewBox="0 0 20 20"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M4 10H16M11 5L16 10L11 15"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
              </svg>
            </span>
          </NuxtLink>
        </li>
      </ul>
    </div>

    <div class="gb-hero__accent-bar gb-hero__accent-bar--bottom"/>
  </section>
</template>

<style scoped>
/* ── SECTION ───────────────────────────────────────────────────── */
.gb-hero {
  position: relative;
  overflow: hidden;
  /* Christmas contrast palette: stands out from the site's black/red sections */
  --gb-green: #0e3d2d;
  --gb-green-dark: #072519;
  --gb-gold: #f5c542;
  --gb-gold-dark: #d9a21b;
  --gb-cream: #fff8e7;
  --gb-red: #d6001c;

  background: var(--gb-green-dark);
  font-family: Barlow, 'Barlow Condensed', sans-serif;
}

/* festive background (lights, gifts, snow): public/cms/home/gift-budget-bg.svg */
.gb-hero__bg {
  position: absolute;
  background: url('https://lh3.googleusercontent.com/d/11VEQFZHF9Y9TS75NO-xxXapyjnRh9H5-') center top / cover no-repeat;
  inset: 0;
}

.gb-hero__accent-bar {
  position: absolute;
  z-index: 3;
  background: repeating-linear-gradient(90deg, var(--gb-gold) 0 24px, var(--gb-red) 24px 48px);
  block-size: 5px;
  inset-block-start: 0;
  inset-inline: 0;
}

.gb-hero__accent-bar--bottom {
  background: repeating-linear-gradient(90deg, var(--gb-gold) 0 24px, var(--gb-red) 24px 48px);
  block-size: 5px;
  inset-block: auto 0;
}

/* ── LAYOUT ────────────────────────────────────────────────────── */
.gb-hero__inner {
  position: relative;
  z-index: 2;
  box-sizing: border-box;
  padding: 3.5rem 2rem 4rem;
  margin: 0 auto;
  inline-size: 100%;
  max-inline-size: 1300px;
}

.gb-hero__header {
  display: grid;
  align-items: end;
  gap: 0 3rem;
  grid-template-areas:
    'eyebrow eyebrow'
    'heading sub';
  grid-template-columns: auto minmax(0, 420px);
  justify-content: space-between;
  margin-block-end: 2.5rem;
}

/* ── EYEBROW ───────────────────────────────────────────────────── */
.gb-hero__eyebrow {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem 1rem;
  grid-area: eyebrow;
  margin-block-end: 1.5rem;
}

.gb-hero__logo {
  box-sizing: content-box;
  padding: 0.4rem 0.75rem;
  border-radius: 4px;
  background: #fff;
  block-size: 20px;
  inline-size: auto;
}

.gb-tag {
  padding: 0.3rem 0.9rem;
  border: 1px solid var(--gb-gold);
  border-radius: 999px;
  background: var(--gb-gold);
  color: var(--gb-green-dark);
  font-family: 'Barlow Condensed', sans-serif;
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.2em;
  text-transform: uppercase;
}

/* ── HEADING ───────────────────────────────────────────────────── */
.gb-hero__heading {
  margin: 0;
  color: #fff;
  font-family: 'Barlow Condensed', Barlow, sans-serif;
  font-size: clamp(2.75rem, 6vw, 5.25rem);
  font-weight: 900;
  grid-area: heading;
  letter-spacing: -0.01em;
  line-height: 0.88;
  text-transform: uppercase;
}

.gb-hero__heading-top,
.gb-hero__heading-accent {
  display: block;
}

.gb-hero__heading-accent {
  color: var(--gb-gold);
}

.gb-hero__sub {
  margin: 0;
  color: rgba(255, 255, 255, 0.85);
  font-size: 1.05rem;
  grid-area: sub;
  line-height: 1.6;
}

/* ── TILES ─────────────────────────────────────────────────────── */
.gb-tiles {
  display: grid;
  padding: 0;
  margin: 0;
  gap: 1rem;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  list-style: none;
}

.gb-tiles__item {
  display: flex;
}

.gb-tile {
  position: relative;
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: flex-start;
  padding: 1.5rem 1.4rem 1.25rem;
  border: 1px solid var(--gb-cream);
  border-radius: 8px;
  background: var(--gb-cream);
  border-block-start: 5px solid var(--gb-red);
  box-shadow: 0 12px 28px rgba(0, 0, 0, 0.35);
  color: var(--gb-green);
  text-decoration: none;
  transition: background 0.2s, border-color 0.2s, box-shadow 0.2s, transform 0.2s;
}

.gb-tile:hover,
.gb-tile:focus-visible {
  background: #fff;
  box-shadow: 0 18px 36px rgba(0, 0, 0, 0.45);
  transform: translateY(-4px);
}

.gb-tile:focus-visible {
  outline: 3px solid var(--gb-gold);
  outline-offset: 2px;
}

.gb-tile__icon {
  color: var(--gb-red);
  block-size: 40px;
  inline-size: 40px;
  margin-block-end: 1.1rem;
}

.gb-tile__pre {
  color: rgba(14, 61, 45, 0.7);
  font-family: 'Barlow Condensed', sans-serif;
  font-size: 0.9rem;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
}

.gb-tile__amount {
  display: flex;
  align-items: baseline;
  margin-block: 0.15rem 0.1rem;
  font-family: 'Barlow Condensed', sans-serif;
  font-size: clamp(2.25rem, 3.4vw, 3rem);
  font-variant-numeric: tabular-nums;
  font-weight: 900;
  gap: 0.4rem;
  line-height: 1;
}

.gb-tile__pre-amount {
  font-size: 0.45em;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.gb-tile__post {
  color: var(--gb-red);
  font-family: 'Barlow Condensed', sans-serif;
  font-size: 1.25rem;
  font-weight: 700;
  text-transform: uppercase;
}

.gb-tile__cta {
  display: inline-flex;
  align-items: center;
  padding-block-start: 1rem;
  border-block-start: 1px solid rgba(14, 61, 45, 0.15);
  margin-block-start: auto;
  color: var(--gb-green);
  font-family: 'Barlow Condensed', sans-serif;
  font-size: 0.9rem;
  font-weight: 700;
  gap: 0.4rem;
  inline-size: 100%;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.gb-tile__cta svg {
  color: var(--gb-red);
  transition: transform 0.2s;
}

.gb-tile:hover .gb-tile__cta svg {
  transform: translateX(3px);
}

/* spacer so CTA lines up across tiles */
.gb-tile__amount--last,
.gb-tile__post {
  margin-block-end: 1.4rem;
}

/* ── PREMIUM TILE ──────────────────────────────────────────────── */
.gb-tile--premium {
  border-color: var(--gb-gold);
  background: linear-gradient(160deg, #ffd866 0%, var(--gb-gold) 45%, var(--gb-gold-dark) 100%);
  border-block-start-color: var(--gb-red);
  color: var(--gb-green-dark);
}

.gb-tile--premium:hover,
.gb-tile--premium:focus-visible {
  background: linear-gradient(160deg, #ffe08a 0%, #f8cf5c 45%, #e3ad25 100%);
}

.gb-tile--premium .gb-tile__pre {
  color: var(--gb-green-dark);
}

.gb-tile--premium .gb-tile__cta {
  border-color: rgba(7, 37, 25, 0.2);
  color: var(--gb-green-dark);
}

.gb-tile--premium:focus-visible {
  outline-color: #fff;
}

@media (prefers-reduced-motion: reduce) {
  .gb-tile,
  .gb-tile__cta svg {
    transition: none;
  }

  .gb-tile:hover,
  .gb-tile:focus-visible {
    transform: none;
  }
}

/* ── RESPONSIVE ────────────────────────────────────────────────── */
@media (min-width: 1100px) {
  .gb-tiles {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    width: 50%;
  }

}
@media (max-width: 1100px) {
  .gb-tiles {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 960px) {
  .gb-hero__inner {
    padding: 2.5rem 1.25rem 3rem;
  }

  .gb-hero__header {
    gap: 1rem;
    grid-template-areas:
      'eyebrow'
      'heading'
      'sub';
    grid-template-columns: minmax(0, 1fr);
    margin-block-end: 2rem;
    text-align: center;
  }

  .gb-hero__eyebrow {
    justify-content: center;
    margin-block-end: 0.5rem;
  }

  .gb-hero__sub {
    margin-inline: auto;
    max-inline-size: 460px;
  }
}

@media (max-width: 480px) {
  .gb-hero__heading {
    font-size: clamp(2.4rem, 13vw, 3.5rem);
  }

  .gb-hero__sub {
    font-size: 0.95rem;
  }

  .gb-tiles {
    gap: 0.6rem;
  }

  .gb-tile {
    padding: 1.1rem 0.9rem 0.9rem;
  }

  .gb-tile__icon {
    block-size: 30px;
    inline-size: 30px;
    margin-block-end: 0.75rem;
  }

  .gb-tile__pre {
    font-size: 0.72rem;
    letter-spacing: 0.1em;
  }

  .gb-tile__amount {
    flex-wrap: wrap;
    font-size: 1.9rem;
    gap: 0.25rem;
  }

  .gb-tile__post {
    font-size: 1rem;
    margin-block-end: 1rem;
  }

  .gb-tile__cta {
    padding-block-start: 0.75rem;
    font-size: 0.75rem;
    letter-spacing: 0.1em;
  }
}
</style>
