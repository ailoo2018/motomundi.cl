<script setup lang="ts">
const program = useReviewProgram()
</script>

<template>
  <div class="mp-guide">
    <section>
      <h2>Cómo sumar</h2>
      <ul class="mp-guide__list">
        <li>
          <VIcon icon="tabler-receipt" size="26" />
          <div>
            <strong>Compra con boleta</strong>
            <p>Sumas el 2% del total de tu compra, en tiendas y en motomundi.cl. En tienda, da tu RUT al pagar.</p>
          </div>
        </li>
        <li v-if="program.enabled">
          <VIcon icon="tabler-star" size="26" />
          <div>
            <strong>Opina sobre lo que compraste</strong>
            <p>
              {{ formatMundipesos(program.commentPoints) }} con un comentario útil de al menos {{ program.minCommentLength }} caracteres, o {{ formatMundipesos(program.photoPoints) }}
              si agregas una foto. Es lo mismo con 1 estrella o con 5.
            </p>
            <NuxtLink to="/account/reviews">
              Ver productos por opinar
            </NuxtLink>
          </div>
        </li>
      </ul>
    </section>

    <section>
      <h2>Cómo canjear</h2>
      <ul class="mp-guide__list">
        <li>
          <VIcon icon="tabler-building-store" size="26" />
          <div>
            <strong>En cualquiera de nuestras tiendas</strong>
            <p>Dile al vendedor cuántos mundipesos quieres usar y muestra tu cédula de identidad. 1 mundipeso equivale a $1.</p>
            <NuxtLink to="/tiendas">
              Encuentra tu tienda
            </NuxtLink>
          </div>
        </li>
        <li>
          <VIcon icon="tabler-info-circle" size="26" />
          <div>
            <strong>Antes de ir</strong>
            <p>El canje es en compras con boleta. Por ahora no está disponible en la web ni en compras con factura.</p>
          </div>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.mp-guide {
  display: grid;
  gap: 32px;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr));
}

.mp-guide h2 {
  color: #0f172a;
  font-family: 'Barlow Condensed', sans-serif;
  font-size: 1.5rem;
  font-weight: 700;
  margin: 0 0 14px;
}

.mp-guide__list {
  display: grid;
  gap: 20px;
  list-style: none;
  margin: 0;
  padding: 0;
}

.mp-guide__list li {
  display: flex;
  gap: 14px;
}

.mp-guide__list .v-icon {
  color: #d6001c;
  flex-shrink: 0;
}

.mp-guide__list strong {
  color: #0f172a;
}

.mp-guide__list p {
  color: #475569;
  margin: 2px 0 4px;
}

.mp-guide__list a {
  color: #b5001a;
  font-weight: 600;
  text-decoration: underline;
}
</style>
