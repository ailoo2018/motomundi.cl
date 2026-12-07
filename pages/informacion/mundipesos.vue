<script setup lang="ts">
definePageMeta({ public: true })

useHead({ title: 'Mundipesos: cómo sumar y canjear' })
useSeoMeta({ description: 'Suma mundipesos con tus compras en Motomundi y canjéalos en nuestras tiendas. 1 mundipeso equivale a $1.' })

const program = useReviewProgram()

const generalQuestions = computed(() => [
  {
    q: '¿Dónde veo mi saldo?',
    a: 'En tu cuenta de motomundi.cl, en "Mis mundipesos". Ahí está tu saldo y cada movimiento.'
      + (program.value.emailNotifications ? ' También te avisamos por correo cuando cambia.' : ''),
  },
  {
    q: '¿Qué pasa si devuelvo una compra?',
    a: 'Descontamos los mundipesos que sumaste con ella. Si la pagaste en parte con mundipesos, te los devolvemos a tu cuenta.',
  },
  {
    q: '¿Puedo cambiarlos por dinero?',
    a: 'No. Solo puedes usarlos para pagar compras en nuestras tiendas.',
  },
])

const reviewQuestions = computed(() => {
  const p = program.value
  if (!p.enabled) return []

  return [
    {
      q: '¿Cuántos mundipesos recibo por opinar?',
      a: `${formatMundipesos(p.commentPoints)} por un comentario útil de al menos ${p.minCommentLength} caracteres, o ${formatMundipesos(p.photoPoints)} si además subes una foto tuya del producto. Si dejas solo estrellas publicamos tu nota, pero no suma mundipesos.`,
    },
    {
      q: '¿Qué es un comentario útil?',
      a: 'Uno que ayude a otro motociclista a decidir: cómo te quedó la talla, cómo lo usas, qué te gustó y qué no. "Muy bueno, lo recomiendo" se publica, pero no suma. Nuestro equipo lee cada comentario antes de aprobar los mundipesos.',
    },
    {
      q: '¿Recibo lo mismo si mi opinión es negativa?',
      a: 'Sí. La nota no cambia lo que recibes. Solo rechazamos spam, insultos o contenido que no trate del producto, nunca una opinión negativa.',
    },
    {
      q: '¿Cuándo me los abonan?',
      a: `Cuando aprobemos tu comentario y hayan pasado ${p.returnDays} días desde tu compra. Si devolviste el producto, no se abonan.`,
    },
    {
      q: '¿Hay un límite?',
      a: `Sumas por un máximo de ${p.maxPerOrder} productos por compra y ${p.maxPerYear} por año calendario. Las tallas y colores de un mismo modelo cuentan como un solo producto.`,
    },
    {
      q: '¿Los demás sabrán que recibí mundipesos?',
      a: 'Sí. Cuando te los abonemos, tu opinión mostrará "Compra verificada · Recibió mundipesos por opinar". Así quien la lee tiene toda la información.',
    },
  ]
})
</script>

<template>
  <div class="mp-info">
    <header>
      <h1>Mundipesos</h1>
      <p>Cada compra con boleta te devuelve un 2% para usar en tu próxima visita a la tienda.</p>
      <VBtn
        to="/account/club-mi-motomundi"
        color="#d6001c"
        size="large"
        rounded="0"
      >
        Ver mi saldo
      </VBtn>
    </header>

    <MundipesosGuide />

    <section v-if="reviewQuestions.length">
      <h2>Mundipesos por opinar</h2>
      <details
        v-for="item in reviewQuestions"
        :key="item.q"
      >
        <summary>{{ item.q }}</summary>
        <p>{{ item.a }}</p>
      </details>
    </section>

    <section>
      <h2>Preguntas frecuentes</h2>
      <details
        v-for="item in generalQuestions"
        :key="item.q"
      >
        <summary>{{ item.q }}</summary>
        <p>{{ item.a }}</p>
      </details>
    </section>
  </div>
</template>

<style scoped>
.mp-info {
  background: #fff;
  color: #1e293b;
  display: grid;
  gap: 44px;
  margin: 0 auto;
  max-width: 960px;
  padding: 40px 20px 64px;
}

.mp-info h1,
.mp-info h2 {
  color: #0f172a;
  font-family: 'Barlow Condensed', sans-serif;
  font-weight: 700;
  margin: 0;
}

.mp-info h1 { font-size: clamp(2.5rem, 7vw, 3.5rem); line-height: 1; }
.mp-info h2 { font-size: 1.5rem; margin-bottom: 8px; }

.mp-info header p {
  font-size: 1.15rem;
  margin: 12px 0 20px;
  max-width: 34em;
}

.mp-info details { border-bottom: 1px solid #e2e8f0; }

.mp-info summary {
  cursor: pointer;
  font-weight: 600;
  padding: 16px 0;
}

.mp-info details p {
  color: #475569;
  margin: 0;
  max-width: 42em;
  padding: 0 0 18px;
}
</style>
