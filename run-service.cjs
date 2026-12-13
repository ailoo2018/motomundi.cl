// run-service.cjs - arranque de Nuxt (Nitro) como servicio de Windows (NSSM), detrás de IIS (ARR).
//
// Reemplaza a run.cjs (iisnode). Diferencias:
//   - Escucha en un puerto TCP local (PORT / HOST, ej. 127.0.0.1:3101). IIS hace de proxy inverso.
//   - No hay named pipe ni parche de listen().
// Igual que run.cjs:
//   - Un error aislado NO tira el proceso (se registra y se sigue atendiendo).
//   - Log propio a archivo + memoria cada 5 minutos.
// Si el proceso igual se cae, NSSM lo vuelve a levantar (AppExit Default Restart).

const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');

// ---------------------------------------------------------------- Log a archivo
const logDirs = [process.env.APP_LOG_DIR, path.join(__dirname, 'logs'), path.join(os.tmpdir(), 'motomundi-logs')].filter(Boolean);
let logDir = null;
for (const dir of logDirs) {
  try {
    fs.mkdirSync(dir, { recursive: true });
    fs.accessSync(dir, fs.constants.W_OK);
    logDir = dir;
    break;
  } catch (e) { /* probar la siguiente */ }
}

const tag = process.env.APP_SLOT ? `${process.env.APP_SLOT}:${process.env.PORT}` : `port ${process.env.PORT}`;

function fmt(part) {
  if (part instanceof Error) return part.stack || part.message;
  if (typeof part === 'string') return part;
  try { return JSON.stringify(part); } catch (e) { return String(part); }
}

function log(level, ...parts) {
  const line = `${new Date().toISOString()} [${tag} pid ${process.pid}] ${level} ${parts.map(fmt).join(' ')}`;
  if (level === 'ERROR') console.error(line); else console.log(line);
  if (logDir) {
    try {
      const file = path.join(logDir, `node-${new Date().toISOString().slice(0, 10)}.log`);
      fs.appendFileSync(file, line + os.EOL);
    } catch (e) { /* sin log a archivo */ }
  }
}

function memory() {
  const m = process.memoryUsage();
  return `rss=${Math.round(m.rss / 1048576)}MB heap=${Math.round(m.heapUsed / 1048576)}/${Math.round(m.heapTotal / 1048576)}MB`;
}

// ---------------------------------------------------------------- Errores no manejados
process.on('unhandledRejection', (err) => log('ERROR', '[unhandledRejection]', err));
process.on('uncaughtException', (err) => log('ERROR', '[uncaughtException]', err));
process.on('warning', (w) => log('WARN', '[warning]', w));
process.on('exit', (code) => {
  log(code === 0 ? 'INFO' : 'ERROR', `[exit] code=${code} uptime=${Math.round(process.uptime())}s ${memory()}`);
});

setInterval(() => log('INFO', `[memory] ${memory()}`), 5 * 60 * 1000).unref();

// ---------------------------------------------------------------- Arranque
if (!process.env.PORT) process.env.PORT = '3101';
if (!process.env.HOST) process.env.HOST = '127.0.0.1'; // solo IIS en la misma máquina puede llegar al proceso

log('INFO', `[service] start node=${process.version} dir=${__dirname} host=${process.env.HOST} port=${process.env.PORT} NODE_ENV=${process.env.NODE_ENV} logDir=${logDir} ${memory()}`);

import(pathToFileURL(path.join(__dirname, '.output', 'server', 'index.mjs')).href).then(
  () => log('INFO', '[service] Nuxt iniciado'),
  (err) => {
    log('ERROR', '[service] No se pudo iniciar Nuxt:', err);
    process.exit(1); // NSSM reintenta
  },
);
