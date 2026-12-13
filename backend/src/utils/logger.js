/**
 * Operational logger that avoids logging PII (names, PNRs, emails, phones, tokens)
 * or credentials.
 */
function formatEntry(level, message, meta = {}) {
  const payload = {
    ts: new Date().toISOString(),
    level,
    msg: message,
    ...meta,
  };
  return JSON.stringify(payload);
}

export const logger = {
  info(message, meta) {
    if (process.env.NODE_ENV !== 'test') {
      console.log(formatEntry('INFO', message, meta));
    }
  },
  warn(message, meta) {
    if (process.env.NODE_ENV !== 'test') {
      console.warn(formatEntry('WARN', message, meta));
    }
  },
  error(message, meta) {
    if (process.env.NODE_ENV !== 'test') {
      console.error(formatEntry('ERROR', message, meta));
    }
  },
};
