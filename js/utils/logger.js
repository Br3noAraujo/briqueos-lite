/**
 * Sistema de logs para diagnóstico local.
 * Os registros ficam no localStorage e também no console.
 */
const STORAGE_KEY = 'briqueos-error-log';
const MAX_LOGS = 200;

function readLogs() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); }
  catch { return []; }
}

export const Logger = {
  log(level, message, error = null, context = {}) {
    const entry = {
      id: Date.now() + Math.random(),
      timestamp: new Date().toISOString(),
      level,
      message: String(message),
      error: error ? { name: error.name, message: error.message, stack: error.stack } : null,
      context,
      url: location.href
    };
    const logs = [entry, ...readLogs()].slice(0, MAX_LOGS);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(logs)); } catch {}
    const method = level === 'error' ? 'error' : level === 'warn' ? 'warn' : 'log';
    console[method]('[BriqueOS]', message, error || '', context);
    return entry;
  },
  info(message, context) { return this.log('info', message, null, context); },
  warn(message, context) { return this.log('warn', message, null, context); },
  error(message, error, context) { return this.log('error', message, error, context); },
  getAll() { return readLogs(); },
  clear() { localStorage.removeItem(STORAGE_KEY); },
  export() {
    const blob = new Blob([JSON.stringify(readLogs(), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `briqueos-logs-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }
};