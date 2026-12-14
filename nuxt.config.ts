/* eslint-disable camelcase */
import { fileURLToPath } from 'node:url'
import vuetify from 'vite-plugin-vuetify'
import svgLoader from 'vite-svg-loader'



// nuxt.config.ts
const createCachedRoute = (tag: string, ttl: number) => ({
  swr:  ttl || (60 * 60) * 2,
  cache: {
    tags: [tag],
    varies: ['accept-language', 'x-device-type'],
  },
})

export default defineNuxtConfig({
  app: {
    baseURL: '/',
    head: {
      titleTemplate: '%s - Tu Mundo Sobre Las DOS Ruedas',
      title: 'Motomundi',
      htmlAttrs: {
        lang: 'es-CL' // Or just 'es'
      },
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        // Hint to Chrome and Search Engines
        { name: 'language', content: 'Spanish' }
      ],
      link: [{
        rel: 'icon',
        type: 'image/x-icon',
        href: '/favicon-2.png',
      }],
      noscript: [
        {
          innerHTML: `<iframe src="https://www.googletagmanager.com/ns.html?id=GTM-57TQSHJ"
        height="0" width="0" style="display:none;visibility:hidden"></iframe>`,
          body: true, // This ensures it lands in the <body>, not the <head>
        },
      ],
      script: [
        {
          innerHTML: `
        window.dataLayer = window.dataLayer || [];
        function gtag(){dataLayer.push(arguments);}
        gtag('js', new Date());
      `,
          type: 'text/javascript',
        },
        {
          // Use innerHTML instead of children
          innerHTML: `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
      new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
      j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
      'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
      })(window,document,'script','dataLayer','GTM-57TQSHJ');`,
          type: 'text/javascript',
        },
      ],
    },
  },
  devtools: { enabled: true },
//  debug: true,
  sourcemap: {
    server: true,
    client: true,
  },
  ssr: true,
  routeRules: {


    '/': createCachedRoute('homepage', (60 * 60) * 2),
    '/cafe-racer': createCachedRoute('cafe-racer', (60 * 60) * 2),
    '/motocross-enduro-trial': createCachedRoute('motocross', (60 * 60) * 2 ),
    '/ropa-casual': createCachedRoute('ropa-casual', (60 * 60) * 2),
    '/moto-blog': createCachedRoute('blog', (60 * 60) * 2),
    '/moto-blog/**': createCachedRoute('blog', (60 * 60) * 24),
    '/motocicleta/**': createCachedRoute('product', (60 * 60) * 4),
    '/products/detail/**': createCachedRoute('product', (60 * 60) * 4),
    '/product/**': createCachedRoute('product', (60 * 60) * 4),
    '/cascos-para-moto': createCachedRoute('cascos-para-moto', (60 * 60) * 3),



    '/checkout/recover.rails': { redirect: '/checkout/recover' },

    // Never cache these
    '/tiendas': { cache: false, ssr: true },
    '/test': { cache: false, ssr: true },
    '/cart': { cache: false },
    '/env': { cache: false },
    '/cart/**': { cache: false },
    '/checkout': { cache: false },
    '/checkout/**': { cache: false },
    '/cuenta/**': { cache: false },
    '/account/**': { cache: false },
    '/invitacion/**': { cache: false },
    '/api/**': { cache: false },
    '/Account/**': { cache: false },
    '/payment/**': { cache: false },
    '/payments/**': { cache: false },
    '/product/view.rails': { cache: false },
    '/Product/View.rails': { cache: false },
    '/Product/Search.rails': { cache: false },
    '/Product/ReviewProduct.rails': { cache: false },
    '/product/reviewproduct.rails': { cache: false },
    '/sitemap.xml': { cache: false },
    '/__sitemap__**': { cache: false },
    '/payment/quickcheckout.rails': { cache: false },
    '/Payment/QuickCheckout.rails': { cache: false },

  },

  runtimeConfig: {
    redisUrl: process.env.REDIS_URL || '',
    mercadopagoAccessToken: process.env.MERCADO_PAGO_ACCESS_TOKEN,
    webPayCommerceCode: process.env.WEBPAY_COMMERCE_CODE,
    webPayApiKey: process.env.WEBPAY_API_KEY,
    youtubeApiKey: process.env.YOUTUBE_API_KEY,

    dlocalApiKey: process.env.NUXT_DLOCAL_GO_API_KEY,
    dlocalSecretKey: process.env.NUXT_DLOCAL_GO_SECRET_KEY,
    dlocalApiUrl: process.env.NUXT_DLOCAL_GO_BASE_URL,
    aaa: "----------------",
    nuxtdlocalApiKey: process.env.DLOCAL_GO_API_KEY,
    nuxtdlocalSecretKey: process.env.DLOCAL_GO_SECRET_KEY,
    nuxtdlocalApiUrl: process.env.DLOCAL_GO_BASE_URL,
    test: process.env.TEST,
    test2: process.env.NUXT_TEST,
    sendgridApiKey: process.env.SENDGRID_API_KEY,

    public: {
      baseUrl: process.env.NODE_ENV === 'production' ? "https://www.motomundi.cl" : "http://localhost:3000",
      geoBaseUrl: 'https://geo.ailoo.cl',
      cmsBaseUrl: process.env.NODE_ENV === 'production' ? 'https://cms.ailoo.cl'
        : 'https://cms.ailoo.cl', // 'http://developer.cms.ailoo.cl:3050',
      productsBaseUrl: process.env.NODE_ENV === 'production' ? 'https://products.ailoo.cl'
        : 'https://products.ailoo.cl', // 'http://localhost:3011',
      w3BaseUrl: process.env.NODE_ENV === 'production' ? "https://w3.ailoo.cl" : "http://localhost:3080",
      testEnv: process.env.TEST_ENV,
    },
  },

  css: [
    '@core/scss/template/index.scss',
    '@styles/styles.scss',
    '@/plugins/iconify/icons.css',
  ],

  components: {
    dirs: [{
      path: '@/@core/components',
      pathPrefix: false,
    }, {
      path: '~/components/global',
      global: true,
    }, {
      path: '~/components',
      pathPrefix: false,
    }],
  },

  plugins: ['@/plugins/vuetify/index.js', '@/plugins/iconify/index.js'],

  imports: {
    dirs: ['./@core/utils', './@core/composable/', './plugins/*/composables/*'],
  },

  hooks: {
    'pages:extend'(pages) {
      pages.push({
        name: 'product-friendly-route',

        // Capture everything after the slash into a single param called 'slug'
        path: '/motocicleta/:slug+',
        file: '~/pages/products/detail/[id].vue',
      })
    },
  },
  experimental: {
    typedPages: true,
  },

  typescript: {
    tsConfig: {
      compilerOptions: {
        paths: {
          '@/*': ['../*'],
          '@themeConfig': ['../themeConfig.js'],
          '@layouts/*': ['../@layouts/*'],
          '@layouts': ['../@layouts'],
          '@core/*': ['../@core/*'],
          '@core': ['../@core'],
          '@images/*': ['../assets/images/*'],
          '@styles/*': ['../assets/styles/*'],
          '@validators': ['../@core/utils/validators'],
          '@db/*': ['../server/fake-db/*'],
          '@api-utils/*': ['../server/utils/*'],
        },
      },
    },
  },

  alias: {
    '@': fileURLToPath(new URL('.', import.meta.url)),
    '@themeConfig': fileURLToPath(new URL('./themeConfig.js', import.meta.url)),
    '@core': fileURLToPath(new URL('./@core', import.meta.url)),
    '@layouts': fileURLToPath(new URL('./@layouts', import.meta.url)),
    '@images': fileURLToPath(new URL('./assets/images/', import.meta.url)),
    '@styles': fileURLToPath(new URL('./assets/styles/', import.meta.url)),
    '@configured-variables': fileURLToPath(new URL('./assets/styles/variables/_template.scss', import.meta.url)),
    '@db': fileURLToPath(new URL('./server/fake-db/', import.meta.url)),
    '@api-utils': fileURLToPath(new URL('./server/utils/', import.meta.url)),
  },

  vue: {
    compilerOptions: {
      isCustomElement: tag => tag === 'swiper-container' || tag === 'swiper-slide',
    },
  },

  vite: {
    define: { 'process.env': {} },

    build: {
      sourcemap: true,
      chunkSizeWarningLimit: 5000,
    },

    resolve: {
      alias: {
        '@': fileURLToPath(new URL('.', import.meta.url)),
        '@themeConfig': fileURLToPath(new URL('./themeConfig.js', import.meta.url)),
        '@core': fileURLToPath(new URL('./@core', import.meta.url)),
        '@layouts': fileURLToPath(new URL('./@layouts', import.meta.url)),
        '@images': fileURLToPath(new URL('./assets/images/', import.meta.url)),
        '@styles': fileURLToPath(new URL('./assets/styles/', import.meta.url)),
        '@configured-variables': fileURLToPath(new URL('./assets/styles/variables/_template.scss', import.meta.url)),
        '@db': fileURLToPath(new URL('./server/fake-db/', import.meta.url)),
        '@api-utils': fileURLToPath(new URL('./server/utils/', import.meta.url)),
      },
    },

    optimizeDeps: {
      include: ['vuetify'],
      // exclude: ['vuetify'],
      entries: ['./**/*.vue'],
    },

    plugins: [
      svgLoader(),
      vuetify({
        styles: {
          configFile: 'assets/styles/variables/_vuetify.scss',
        },
      }),
    ],

    server: {
      allowedHosts: [
        'subsequent-submissions-sys-writer.trycloudflare.com',
        '.trycloudflare.com', // Permite cualquier subdominio de ngrok
      ],
    },
  },

  build: {
    transpile: ['vuetify'],
  },


  nitro: {


    storage: {

    },

    prerender: {
      crawlLinks: false,
    },
  },

  compatibilityDate: '2025-07-15',


  modules: [
    '@vueuse/nuxt',
    '@nuxtjs/i18n',
    '@nuxtjs/device',
    '@pinia/nuxt',
    '@nuxtjs/sitemap',
  ],


  site: {
    url: 'https://www.motomundi.cl', // Replace with your actual production URL
    name: "Motomundi 2",
  },
  sitemap: {
    autoI18n: false,
    dynamicUrlsApiEndpoint: '/__sitemap__/urls',
    // Simple list of dynamic paths
    /*urls: [
      { loc: '/motocicleta/2993398-cascos-integrales-agv-k7', changefreq: 'daily' },
      '/blog/hello-world',
      '/blog/my-first-post',
    ],
*/
    // OR: Use a function to fetch from an API

    sources: [
      '/api/sitemap'
    ],
  },
})
