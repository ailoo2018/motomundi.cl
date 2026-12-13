<script setup lang="ts">
import { useUserStore } from "@/stores/user"
import AvatarContainer from "@/views/pages/account/profile/avatar-container.vue"
import Club from "@/views/pages/account/profile/club.vue"
import Orders from "@/views/pages/account/profile/orders.vue";
import ProfileCompletion from "@/views/pages/account/profile/profile-completion.vue"

definePageMeta({
  alias: '/cuenta/perfil',
  layout: 'account',
  middleware: 'auth' // Must match the filename (auth.ts)
})

useHead({
  title: 'Perfil',
})

const userStore = useUserStore()

await userStore.fetchUser()

// Profile completion bar; refreshed after the avatar is uploaded on this page
const { data: completion, error: completionError, refresh: refreshCompletion } = await useFetch("/api/account/profile/completion", {
  key: "profile-completion",
})

if (completionError.value)
  console.error("profile completion:", completionError.value)
</script>

<template>
  <div
    v-if="userStore.user"
    class="account__content-block"
  >
    <div class="account__content-block-title">
      <h1 class="profile__title account__title">
        <svg
          width="30"
          height="30"
          xmlns="http://www.w3.org/2000/svg"
          class="icon sprite-line-icons"
        >
          <use
            href="/content/svg/motomundi.svg#i-account-user"
            xlink:href="/content/svg/motomundi.svg#i-account-user"
          />
        </svg>
        Mi perfil
      </h1>
      <a
        href="/account/configuration"
        class="profile__edit mtc-link mr-2"
      >
        <svg
          width="12"
          height="12"
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 17 17"
          class="icon sprite-line-icons"
        >
          <use
            href="/content/svg/motomundi.svg#i-icon-edit"
            xlink:href="/content/svg/motomundi.svg#i-icon-edit"
          />
        </svg>
        <span>Modificar</span>
      </a>
    </div>


    <ProfileCompletion
      :completion="completion"
      :error="completionError"
    />

    <div class="profile">
      <AvatarContainer
        :completion-percent="completion?.percent"
        @avatar-changed="refreshCompletion"
      />

      <Club :user="userStore.user"/>



      <section class="profile__last-seen">
        <aside class="seen-lately">
          <div
            class="product-list"
            style="display: none;"
          >
            <div class="row">
              <div class="col s12">
                <div class="product-list__title">
                  <h2>
                    Vistos recientemente
                  </h2>
                </div>
              </div>
            </div>
            <div>
              <div class="row products banner&#45;&#45;right" />
            </div>
          </div>
        </aside>
      </section>

    </div>

    <Orders />
  </div>
</template>
<style >
@media only screen and (min-width: 601px) {
  .profile .profile__avatar-container {
    order: 1;
    width: 50%;
  }
}
@media only screen and (min-width: 601px) {
  .profile .profile__club {
    order: 2;
    width: 50%;
  }
}


@media only screen and (min-width: 601px) {
  .profile__club {
    margin: 0;
    text-align: left;
  }
}

@media only screen and (min-width: 601px) {
  .profile .profile__orders {
    order: 4;
  }
}

@media only screen and (min-width: 993px) {
  .motocoins-card {
    margin: 20px 0;
  }
}

</style>
