<script setup lang="ts">
definePageMeta({ public: true })

useHead({ title: 'Eliminación de datos personales' })
useSeoMeta({ description: 'Cómo solicitar a Motomundi la eliminación de tus datos personales, incluidas tus conversaciones de WhatsApp, Instagram y Facebook.' })

const email = 'contacto@motomundi.cl'
const subject = 'Eliminar mis datos'
const mailto = `mailto:${email}?subject=${encodeURIComponent(subject)}`
</script>

<template>
  <div class="dd-info">
    <header>
      <h1>Eliminación de datos personales</h1>
      <p>
        Puedes pedirnos en cualquier momento que eliminemos los datos personales que tenemos sobre ti,
        incluidas las conversaciones que hayas tenido con Motomundi por WhatsApp, Instagram o Facebook.
      </p>
    </header>

    <section>
      <h2>Cómo solicitarlo</h2>
      <ol>
        <li>
          Escríbenos a <a :href="mailto">{{ email }}</a> con el asunto <strong>"{{ subject }}"</strong>.
        </li>
        <li>
          Indica cómo te identificamos: tu correo de cuenta en motomundi.cl, tu número de teléfono (WhatsApp)
          y/o tu usuario de Instagram o nombre de Facebook.
        </li>
        <li>
          Podemos pedirte un dato adicional para confirmar que la solicitud es tuya.
        </li>
        <li>
          Eliminaremos tus datos en un plazo máximo de <strong>30 días</strong> y te confirmaremos por correo.
        </li>
      </ol>
    </section>

    <section>
      <h2>Qué datos eliminamos</h2>
      <ul>
        <li>Tu cuenta de motomundi.cl y tus datos de contacto.</li>
        <li>Tus conversaciones con nuestro equipo por WhatsApp, Instagram Direct y Facebook Messenger, incluidas imágenes y archivos.</li>
        <li>Los datos que recibimos de Meta (Facebook, Instagram, WhatsApp) al escribirnos, como tu nombre de perfil, usuario e identificadores.</li>
        <li>Tus preferencias, lista de deseos, garage y opiniones.</li>
      </ul>
    </section>

    <section>
      <h2>Qué datos debemos conservar</h2>
      <p>
        Las boletas, facturas y registros de compra se conservan durante el plazo que exige la ley tributaria chilena.
        Esos registros no se usan para contactarte ni con fines comerciales.
      </p>
    </section>

    <section>
      <h2>Quitar el acceso desde Facebook o Instagram</h2>
      <p>
        Además, puedes revisar o quitar las apps conectadas a tu cuenta en
        Facebook (Configuración y privacidad › Configuración › Apps y sitios web) o en
        Instagram (Configuración › Apps y sitios web).
      </p>
    </section>

    <section>
      <h2>Responsable</h2>
      <p>
        Autovía Chile Limitada (Motomundi), RUT 76.014.548-3, Av. Las Tranqueras 56, Local 1, Las Condes, Chile.
        Para más información, revisa nuestra
        <NuxtLink to="/informacion/terminos-y-condiciones">política de privacidad y términos y condiciones</NuxtLink>.
      </p>
    </section>
  </div>
</template>

<style scoped>
.dd-info {
  background: #fff;
  color: #1e293b;
  display: grid;
  gap: 36px;
  margin: 0 auto;
  max-width: 960px;
  padding: 40px 20px 64px;
}

.dd-info h1,
.dd-info h2 {
  color: #0f172a;
  font-family: 'Barlow Condensed', sans-serif;
  font-weight: 700;
  margin: 0;
}

.dd-info h1 { font-size: clamp(2.5rem, 7vw, 3.5rem); line-height: 1; }
.dd-info h2 { font-size: 1.5rem; margin-bottom: 8px; }

.dd-info header p {
  font-size: 1.15rem;
  margin: 12px 0 0;
  max-width: 40em;
}

.dd-info p,
.dd-info li {
  color: #475569;
  max-width: 46em;
}

.dd-info ol,
.dd-info ul {
  display: grid;
  gap: 8px;
  margin: 0;
  padding-left: 22px;
}

.dd-info a { color: #d6001c; }
</style>
