// Reads .env.local for scripts run from the command line. Values are never
// printed.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

export function loadEnv() {
  const env = {};
  if (existsSync('.env.local')) {
    for (const line of readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m) env[m[1]] = m[2];
    }
  }
  return { ...env, ...process.env };
}

// Adds or replaces a line in .env.local without touching the others.
export function setEnvValue(name, value) {
  const text = existsSync('.env.local') ? readFileSync('.env.local', 'utf8') : '';
  const line = `${name}=${value}`;
  const re = new RegExp(`^${name}=.*$`, 'm');
  writeFileSync('.env.local', re.test(text) ? text.replace(re, line) : `${text.trimEnd()}\n${line}\n`);
}

export function requireSecret(env) {
  if (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY) {
    console.error('The secret key is missing. Add SUPABASE_SECRET_KEY to .env.local (see the comment in that file).');
    process.exit(1);
  }
}
