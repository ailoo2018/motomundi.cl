<script setup>

const { logout } = useUser()

const route = useRoute()

const path = route.path

const props= defineProps({
  alias: "wish-list",
  componentClass: {
    type: String,
    default: '',
  },
})

const emit = defineEmits(['logout'])


</script>

<template>
  <ul class="account__nav" :class="componentClass">
    <li>
      <NuxtLink
        to="/account/profile"
        :prefetch="false"
        class="mtc-link"
        :class="route.path.includes('account/profile') ? 'nuxt-link-exact-active nuxt-link-active' : ''"
        rel="nofollow"
      >
        <svg
          width="19"
          height="19"
          xmlns="http://www.w3.org/2000/svg"
          class="icon sprite-line-icons"
        >
          <use
            href="/content/svg/motomundi.svg#i-account-user"
            xlink:href="/content/svg/motomundi.svg#i-account-user"
          />
        </svg>
        Mi perfil
      </NuxtLink>
    </li>

    <li>
      <NuxtLink
        :class="route.path.includes('account/garage') ? 'nuxt-link-exact-active nuxt-link-active' : ''"
        to="/account/garage"
        :prefetch="false"
        class="mtc-link"
        rel="nofollow"
      >
        <VIcon icon="tabler-motorbike"/>
        Mi garaje
      </NuxtLink>
    </li>
    <li>
      <NuxtLink
        to="/account/gear"
        :prefetch="false"
        class="mtc-link"
        :class="route.path.includes('account/gear') ? 'nuxt-link-exact-active nuxt-link-active' : ''"
        rel="nofollow"
      >
        <VIcon icon="tabler-helmet"/>
        Mi equipamiento
      </NuxtLink>
    </li>
    <li>
      <NuxtLink
        to="/account/mi-look"
        :prefetch="false"
        class="mtc-link"
        :class="route.path.includes('mi-look') ? 'nuxt-link-exact-active nuxt-link-active' : ''"
        rel="nofollow"
      >
        <VIcon icon="tabler-hanger"/>
        Mi look
      </NuxtLink>
    </li>
    <li>
      <NuxtLink
        to="/account/addresses"
        :prefetch="false"
        class="mtc-link"
        :class="route.path.includes('account/addresses') ? 'nuxt-link-exact-active nuxt-link-active' : ''"
        rel="nofollow"
      >
        <svg
          width="19"
          height="19"
          xmlns="http://www.w3.org/2000/svg"
          class="icon sprite-line-icons"
        >
          <use
            href="/content/svg/motomundi.svg#i-account-address"
            xlink:href="/content/svg/motomundi.svg#i-account-address"
          />
        </svg>
        Mis direcciones
      </NuxtLink>
    </li>
    <li>
      <NuxtLink
        :class="route.path.includes('account/orders') ? 'nuxt-link-exact-active nuxt-link-active' : ''"
        to="/account/orders"
        :prefetch="false"
        class="mtc-link"
        rel="nofollow"
      >
        <svg
          width="19"
          height="19"
          xmlns="http://www.w3.org/2000/svg"
          class="icon sprite-line-icons"
        >
          <use
            href="/content/svg/motomundi.svg#i-account-orders"
            xlink:href="/content/svg/motomundi.svg#i-account-orders"
          />
        </svg>
        Pedidos
      </NuxtLink>
    </li>
    <li>
      <NuxtLink
        :class="route.path.includes('account/invoices') ? 'nuxt-link-exact-active nuxt-link-active' : ''"
        to="/account/invoices"
        :prefetch="false"
        class="mtc-link"
        rel="nofollow"
      >
        <VIcon icon="tabler-file-dollar"/>
        Facturación
      </NuxtLink>
    </li>
    <li>
      <NuxtLink
        :class="route.path.includes('account/wishlist') ? 'nuxt-link-exact-active nuxt-link-active' : ''"
        to="/account/wishlist"
        :prefetch="false"
        class="mtc-link"
        rel="nofollow"
      >
        <VIcon icon="tabler-heart"/>
        Mis favoritos
      </NuxtLink>
    </li>
    <li>
      <NuxtLink
        :class="route.path.includes('account/club') ? 'nuxt-link-exact-active nuxt-link-active' : ''"
        to="/account/club-mi-motomundi"
        :prefetch="false"
        class="mtc-link"
        rel="nofollow"
      >
        <VIcon icon="tabler-coin"/>
        Mis mundipesos
      </NuxtLink>
    </li>
    <li>
      <NuxtLink
        :class="route.path.includes('account/invita') ? 'nuxt-link-exact-active nuxt-link-active' : ''"
        to="/account/invita-tus-amigxs"
        :prefetch="false"
        class="mtc-link"
        rel="nofollow"
      >
        <VIcon icon="tabler-heart-handshake"/>
        Invita a tus amigxs
      </NuxtLink>
    </li>
    <li>
      <NuxtLink
        :class="route.path.includes('account/reviews') ? 'nuxt-link-exact-active nuxt-link-active' : ''"
        to="/account/reviews"
        :prefetch="false"
        class="mtc-link"
        rel="nofollow"
      >
        <svg
          width="19"
          height="19"
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 -3 19 19"
          class="icon sprite-line-icons"
        >
          <use
            href="/content/svg/motomundi.svg#i-icon-star"
            xlink:href="/content/svg/motomundi.svg#i-icon-star"
          />
        </svg>
        Reviews
      </NuxtLink>
    </li>
    <li>
      <NuxtLink
        :class="route.path.includes('account/configuration') ? 'nuxt-link-exact-active nuxt-link-active' : ''"
        to="/account/configuration"
        :prefetch="false"
        class="mtc-link"
        rel="nofollow"
      >
        <svg
          width="19"
          height="19"
          xmlns="http://www.w3.org/2000/svg"
          class="icon sprite-line-icons"
        >
          <use
            href="/content/svg/motomundi.svg#i-account-settings"
            xlink:href="/content/svg/motomundi.svg#i-account-settings"
          />
        </svg>
        Configuración
      </NuxtLink>
    </li>
    <li class="account-menu__logout">
      <a
        href="#"
        rel="nofollow"
        @click.prevent="logout"
      >
        <svg
          width="19"
          height="19"
          xmlns="http://www.w3.org/2000/svg"
          class="icon sprite-line-icons"
        >
          <use
            href="/content/svg/motomundi.svg#i-account-logout"
            xlink:href="/content/svg/motomundi.svg#i-account-logout"
          />
        </svg>
        Desconectar
      </a>
    </li>
  </ul>
</template>
<style  lang="scss">
.account__nav a {
  border-left: 3px solid transparent;
  color: #000;
  display: block;
  padding: 10px 20px;
}



.account__nav li a.nuxt-link-exact-active {
  background-color: #f5f5f5;
  border-color: #d6001c;
  font-weight: 800;
}

.account__nav a svg {
  transition: all .2s ease;
  vertical-align: -4px;
}

@media only screen and (max-width: 600px) {
  .user-menu__account-content a {
    font-size: 10px;
    padding: 5px 0;
  }
}

</style>
