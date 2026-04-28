import { createWriteStream, mkdirSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const LOG_DIR = join(__dirname, '..', 'logs');

if (!existsSync(LOG_DIR)) {
  mkdirSync(LOG_DIR, { recursive: true });
}

const auditStream = createWriteStream(join(LOG_DIR, 'audit.log'), { flags: 'a' });

const LEVELS = { DEBUG: 0, INFO: 1, WARN: 2, ERROR: 3 };
let currentLevel = LEVELS.INFO;

function formatEntry(level, component, message, data) {
  return JSON.stringify({
    timestamp: new Date().toISOString(),
    level,
    component,
    message,
    ...(data !== undefined && { data })
  });
}

export const logger = {
  setLevel(level) {
    currentLevel = LEVELS[level] ?? LEVELS.INFO;
  },

  debug(component, message, data) {
    if (currentLevel <= LEVELS.DEBUG) {
      console.debug(formatEntry('DEBUG', component, message, data));
    }
  },

  info(component, message, data) {
    if (currentLevel <= LEVELS.INFO) {
      const entry = formatEntry('INFO', component, message, data);
      console.log(entry);
      auditStream.write(entry + '\n');
    }
  },

  warn(component, message, data) {
    if (currentLevel <= LEVELS.WARN) {
      const entry = formatEntry('WARN', component, message, data);
      console.warn(entry);
      auditStream.write(entry + '\n');
    }
  },

  error(component, message, data) {
    const entry = formatEntry('ERROR', component, message, data);
    console.error(entry);
    auditStream.write(entry + '\n');
  },

  // Immutable audit trail for compliance
  audit(component, action, details) {
    const entry = JSON.stringify({
      timestamp: new Date().toISOString(),
      level: 'AUDIT',
      component,
      action,
      details,
      disclaimer: 'SYNTHETIC DATA ONLY — NOT MEDICAL ADVICE'
    });
    auditStream.write(entry + '\n');
    return entry;
  }
};
