import fs from 'node:fs';

const healthUrl = process.env.HEALTH_URL || 'https://logs.zonian.dev/health';
const file = process.env.TARGET_FILE || 'index.html';

async function fetchHosts() {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(healthUrl, { signal: AbortSignal.timeout(15000) });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      const map = data && data.instances;
      if (!map || typeof map !== 'object' || Array.isArray(map)) throw new Error('Unexpected response');
      return Object.keys(map).filter(h => /^[a-z0-9.-]+$/i.test(h) && Number(map[h]) > 0).sort();
    } catch (e) {
      console.log('Attempt ' + (attempt + 1) + ' failed: ' + e.message);
      await new Promise(r => setTimeout(r, Number(process.env.RETRY_MS || 5000)));
    }
  }
  return [];
}

const hosts = await fetchHosts();
if (!hosts.length) {
  console.log('No hosts from health endpoint, leaving the list untouched');
  process.exit(0);
}

const src = fs.readFileSync(file, 'utf8');
const re = /^(\s*const FALLBACK_HOSTS = )\[[^\]\n]*\];$/m;
if (!re.test(src)) {
  console.error('FALLBACK_HOSTS line not found');
  process.exit(1);
}
const line = '[' + hosts.map(h => "'" + h + "'").join(', ') + '];';
const next = src.replace(re, (_, pre) => pre + line);
if (next === src) {
  console.log('List already up to date');
  process.exit(0);
}
fs.writeFileSync(file, next);
console.log('Updated list: ' + hosts.join(', '));
