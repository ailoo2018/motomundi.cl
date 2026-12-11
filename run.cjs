// run.cjs - arranque de Nuxt (Nitro) bajo iisnode
//
// Importante: este proceso NO debe terminar por un error aislado. Si node.exe se cae,
// iisnode corta todas las peticiones en curso con "500.1013 HRESULT 0x6d" (pipe roto).
// Nitro, por defecto, solo registra los errores no manejados y sigue atendiendo; aqui hacemos lo mismo,
// pero dejando el detalle en un archivo de log propio que no depende de los logs de iisnode.

const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');

// ---------------------------------------------------------------- Log a archivo
// Carpeta: APP_LOG_DIR, o ./logs junto a este archivo, o %TEMP%\motomundi-logs si no hay permiso de escritura.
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

function fmt(part) {
  if (part instanceof Error) return part.stack || part.message;
  if (typeof part === 'string') return part;
  try { return JSON.stringify(part); } catch (e) { return String(part); }
}

function log(level, ...parts) {
  const line = `${new Date().toISOString()} [pid ${process.pid}] ${level} ${parts.map(fmt).join(' ')}`;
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
process.on('unhandledRejection', (err) => {
  // Antes esto hacia process.exit(1): cualquier promesa rechazada sin catch tiraba el sitio.
  log('ERROR', '[unhandledRejection]', err);
});

process.on('uncaughtException', (err) => {
  log('ERROR', '[uncaughtException]', err);
});

process.on('warning', (w) => log('WARN', '[warning]', w));

process.on('exit', (code) => {
  log(code === 0 ? 'INFO' : 'ERROR', `[exit] code=${code} uptime=${Math.round(process.uptime())}s ${memory()}`);
});

// Memoria cada 5 minutos: si sube sin parar hay una fuga y el proceso terminara cayendo.
setInterval(() => log('INFO', `[memory] ${memory()}`), 5 * 60 * 1000).unref();

// ---------------------------------------------------------------- Pipe de IIS
const namedPipe = process.env.PORT;
delete process.env.PORT;
log('INFO', `[iisnode] start node=${process.version} pipe=${namedPipe} logDir=${logDir} ${memory()}`);

const _listen = net.Server.prototype.listen;
net.Server.prototype.listen = function (portArg, ...rest) {
  const isNumeric = typeof portArg === 'number'
    || (typeof portArg === 'string' && portArg !== '' && !isNaN(portArg));
  const isOptionsWithPort = portArg && typeof portArg === 'object' && ('port' in portArg);

  if (namedPipe && (isNumeric || isOptionsWithPort)) {
    log('INFO', `[iisnode] listen(${fmt(portArg)}) -> ${namedPipe}`);
    return _listen.call(this, namedPipe, ...rest);
  }
  return _listen.call(this, portArg, ...rest);
};

import('./.output/server/index.mjs').then(
  () => log('INFO', '[iisnode] Nuxt iniciado'),
  (err) => {
    // Si Nuxt ni siquiera arranca no hay nada que atender: salir para que iisnode reintente.
    log('ERROR', '[iisnode] No se pudo iniciar Nuxt:', err);
    process.exit(1);
  },
);
