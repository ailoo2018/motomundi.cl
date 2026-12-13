# motomundi.cl: de iisnode a IIS (proxy) + servicio de Windows

Hoy IIS ejecuta Node dentro del app pool con **iisnode** (`run.cjs`, named pipe).
Después de la migración:

```
Internet → IIS (https, www.motomundi.cl)
             ├─ /_nuxt/*  → archivos estáticos de la release (IIS directo, caché 1 año)
             └─ resto     → proxy (ARR) → http://127.0.0.1:3101 ó :3102
                                           └─ servicio NSSM "motomundi-blue" / "motomundi-green"
                                              node run-service.cjs → .output/server/index.mjs
```

- **Dos slots** (azul 3101 / verde 3102). Cada deploy levanta la release nueva en el slot libre, la prueba y recién ahí IIS cambia de slot → **sin caída**.
- El slot anterior queda corriendo → **rollback en segundos** (`-Rollback`).
- Node se reinicia solo si se cae (NSSM), arranca con Windows sin que nadie inicie sesión, y no depende del reciclaje del app pool.
- El caché de páginas sigue en Redis (compartido por ambos slots).

Archivos:

| Archivo | Para qué |
|---|---|
| `run-service.cjs` | Arranque de Nuxt como servicio (reemplaza `run.cjs`; mismo log a archivo y manejo de errores, sin named pipe) |
| `deploy/web.config.proxy.template` | web.config de cada release: estáticos `/_nuxt` + proxy al puerto del slot |
| `deploy/deploy-service.ps1` | Setup de servicios y deploy azul/verde con rollback (reemplaza `deploy-iis.ps1`) |

`run.cjs`, `entry.js` y `deploy/deploy-iis.ps1` se mantienen para volver a iisnode si hiciera falta.

---

## 1. Preparar el servidor (una vez)

Como Administrador:

1. **IIS URL Rewrite** y **Application Request Routing (ARR) 3.0** instalados (probablemente URL Rewrite ya está).
2. **NSSM**: descargar de https://nssm.cc, copiar `win64\nssm.exe` a `C:\Tools\nssm\` y agregar esa carpeta al PATH.
3. Verificar que los puertos **3101 y 3102** estén libres (`netstat -ano | findstr :310`). Ni w3 ni colvin.cl deben usarlos.
4. Ejecutar el setup (crea carpetas, los dos servicios, activa el proxy de ARR y permite las variables X-Forwarded-*):

```powershell
cd C:\Envs\Stable\Nuxt\motomundi.cl\deploy
.\deploy-service.ps1 -Setup -SiteName "motomundi.cl" -DeployRoot "C:\Sites\motomundi"
```

> Usa el mismo `-DeployRoot` que con `deploy-iis.ps1` si ya existe: las releases viejas conviven sin problema.

## 2. Variables de entorno de producción

Completar `C:\Sites\motomundi\shared\.env` con las variables que hoy usa el sitio en producción.
Con iisnode suelen estar en el **web.config del sitio** (`<appSettings>`, iisnode las convierte en variables de entorno) o en el `.env` de la release actual. Formato `CLAVE=valor`, una por línea:

```
REDIS_URL=...
WEBPAY_COMMERCE_CODE=...
WEBPAY_API_KEY=...
MERCADO_PAGO_ACCESS_TOKEN=...
NUXT_SESSION_PASSWORD=...
JWT_SECRET=...
AILOO_API_KEY=...
NUXT_SENDGRID_API_KEY=...
NUXT_DLOCAL_GO_BASE_URL=...
NUXT_DLOCAL_GO_API_KEY=...
NUXT_DLOCAL_GO_SECRET_KEY=...
PAYPAL_API_URL=...
PAYPAL_CLIENT_ID=...
PAYPAL_CLIENT_SECRET=...
NUXT_OAUTH_GOOGLE_CLIENT_ID=...
NUXT_OAUTH_GOOGLE_CLIENT_SECRET=...
YOUTUBE_API_KEY=...
MAPBOX_ACCESS_TOKEN=...
```

- **No** poner `PORT`, `HOST` ni `NODE_ENV`: los define cada servicio.
- El script copia este archivo al build (porque `nuxt.config.ts` lee `process.env` al compilar) y el servicio lo carga con `node --env-file`.
- Ojo: el `.env` del repo de desarrollo tiene valores de prueba (ej. PayPal sandbox). No copiarlo tal cual.

## 3. Primer deploy (migración)

```powershell
.\deploy-service.ps1 -SiteName "motomundi.cl" -DeployRoot "C:\Sites\motomundi" -SourcePath "C:\Envs\Stable\Nuxt\motomundi.cl" -SvnUpdate
```

El script compila fuera de la carpeta en vivo, levanta `motomundi-blue` en 3101, lo prueba en `http://127.0.0.1:3101`, y solo si responde 200 cambia la ruta física del sitio IIS a la release nueva (cuyo web.config ya es el de proxy). Luego limpia Redis y verifica la home y un chunk JS desde `https://www.motomundi.cl`. Si algo falla, vuelve solo a la carpeta anterior (iisnode).

Después del primer deploy exitoso:
- El app pool ya no ejecuta Node. Se puede dejar como está (solo sirve `/_nuxt` y hace de proxy).
- Revisar que el sitio tenga el certificado y que `getRequestIP` reciba la IP real (ARR envía `X-Forwarded-For`).

## 4. Deploys siguientes

Mismo comando. Alterna solo entre azul y verde:

```powershell
.\deploy-service.ps1 -SiteName "motomundi.cl" -DeployRoot "C:\Sites\motomundi" -SourcePath "C:\Envs\Stable\Nuxt\motomundi.cl" -SvnUpdate
```

Opciones útiles: `-SkipInstall` (sin `pnpm install`), `-StopPreviousSlot` (apaga el slot anterior para ahorrar memoria), `-MaxOldSpaceMB 4096`.

## 5. Rollback

```powershell
.\deploy-service.ps1 -SiteName "motomundi.cl" -DeployRoot "C:\Sites\motomundi" -Rollback
```

Vuelve IIS al slot y release anteriores (si el slot estaba detenido, lo levanta primero). Si la release anterior es la de iisnode (antes de migrar), simplemente vuelve a apuntar IIS a esa carpeta.

## 6. Operación diaria

| Qué | Cómo |
|---|---|
| Estado | `Get-Service motomundi-*` · `C:\Sites\motomundi\state.json` (slot y release activos) |
| Logs de la app | `C:\Sites\motomundi\logs\node-AAAA-MM-DD.log` (run-service.cjs, incluye memoria cada 5 min) |
| stdout / stderr | `C:\Sites\motomundi\logs\motomundi-blue-out.log`, `...-err.log` (rotan a 10 MB) |
| Reiniciar el slot activo | `nssm restart motomundi-blue` (o green, ver state.json) |
| Probar un slot directo | `http://127.0.0.1:3101/` desde el servidor |

## Problemas típicos

- **502.3 Bad Gateway**: el slot activo no está corriendo → `Get-Service motomundi-*`, revisar `*-err.log`.
- **500.50 URL Rewrite Module Error** al entrar: faltan las variables permitidas `HTTP_X_FORWARDED_PROTO` / `HTTP_X_FORWARDED_HOST` (IIS > sitio > URL Rewrite > Ver variables de servidor). El `-Setup` las agrega.
- **502.4 / 404 en todo**: el proxy de ARR no está activo (IIS > servidor > Application Request Routing Cache > Server Proxy Settings > Enable proxy).
- **Variables vacías** (pagos, Redis): faltan en `shared\.env`; corregir y hacer un deploy (algunas se leen al compilar).
- **Timeout en páginas lentas**: el setup deja el timeout del proxy en 2 minutos.
