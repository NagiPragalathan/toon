/**
 * Minimal levelled logger. Everything that fails anywhere in the main process
 * ends up here, so a user can diagnose a broken sprite pack from the console
 * (`npm start`) without us swallowing the error.
 */
const LEVELS = { error: 0, warn: 1, info: 2, debug: 3 };

const configuredLevel = (process.env.TOON_LOG_LEVEL || 'info').toLowerCase();
const threshold = LEVELS[configuredLevel] ?? LEVELS.info;

function emit(level, scope, args) {
  if (LEVELS[level] > threshold) return;
  const stamp = new Date().toISOString().slice(11, 23);
  // eslint-disable-next-line no-console
  console[level === 'debug' ? 'log' : level](`[${stamp}] ${level.toUpperCase()} (${scope})`, ...args);
}

/** @param {string} scope short name of the module doing the logging */
function createLogger(scope) {
  return {
    error: (...args) => emit('error', scope, args),
    warn: (...args) => emit('warn', scope, args),
    info: (...args) => emit('info', scope, args),
    debug: (...args) => emit('debug', scope, args),
  };
}

module.exports = { createLogger };
