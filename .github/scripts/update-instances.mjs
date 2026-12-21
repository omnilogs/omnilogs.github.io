import fs from 'node:fs';

const healthUrl = process.env.HEALTH_URL || 'https://logs.zonian.dev/health';
const probeTemplate = process.env.PROBE_TEMPLATE || 'https://{host}/list?channel=twitch';
const file = process.env.TARGET_FILE || 'js/config.js';
const stateFile = process.env.STATE_FILE || '.github/instances-state.json';
const now = process.env.NOW_MS ? Number(process.env.NOW_MS) : Date.now();
const retryMs = Number(process.env.RETRY_MS || 5000);
const GRACE_MS = 13 * 24 * 60 * 60 * 1000;

async function fetchLive() {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(healthUrl, { signal: AbortSignal.timeout(15000) });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      const map = data && data.instances;
      if (!map || typeof map !== 'object' || Array.isArray(map)) throw new Error('Unexpected response');
      return Object.keys(map).filter(h => /^[a-z0-9.-]+$/i.test(h) && Number(map[h]) > 0);
    } catch (e) {
      console.log('Attempt ' + (attempt + 1) + ' failed: ' + e.message);
      await new Promise(r => setTimeout(r, retryMs));
    }
  }
  return [];
}

async function reachable(host) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(probeTemplate.replace('{host}', host), { signal: AbortSignal.timeout(10000) });
      try { await res.body.cancel(); } catch (e) {}
      return true;
    } catch (e) {}
  }
  return false;
}

function readState() {
  try {
    const v = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
    return v && typeof v.missingSince === 'object' && v.missingSince ? v.missingSince : {};
  } catch (e) {
    return {};
  }
}

const live = await fetchLive();
if (!live.length) {
  console.log('No hosts from health endpoint, leaving everything untouched');
  process.exit(0);
}

const src = fs.readFileSync(file, 'utf8');
const re = /^(\s*window\.OMNILOGS_FALLBACK_HOSTS = )\[([^\]\n]*)\];$/m;
const match = src.match(re);
if (!match) {
  console.error('OMNILOGS_FALLBACK_HOSTS line not found');
  process.exit(1);
}
const current = [...match[2].matchAll(/'([^']+)'/g)].map(m => m[1]);
const liveSet = new Set(live);
const oldMissing = readState();
const missingSince = {};
const keep = [];

for (const host of current) {
  if (liveSet.has(host)) {
    keep.push(host);
    continue;
  }
  const since = Number(oldMissing[host]) || now;
  if (now - since < GRACE_MS) {
    missingSince[host] = since;
    keep.push(host);
  } else {
    console.log('Removing ' + host + ', missing since ' + new Date(since).toISOString());
  }
}

const currentSet = new Set(current);
for (const host of live) {
  if (currentSet.has(host)) continue;
  if (await reachable(host)) {
    keep.push(host);
    console.log('Adding ' + host);
  } else {
    console.log('Not adding ' + host + ', not reachable yet');
  }
}

const hosts = [...new Set(keep)].sort();
const line = '[' + hosts.map(h => "'" + h + "'").join(', ') + '];';
const next = src.replace(re, (_, pre) => pre + line);
if (next !== src) fs.writeFileSync(file, next);

const stateText = JSON.stringify({ missingSince }, null, 2) + '\n';
let oldStateText = '';
try { oldStateText = fs.readFileSync(stateFile, 'utf8'); } catch (e) {}
if (stateText !== oldStateText) fs.writeFileSync(stateFile, stateText);

console.log(next === src ? 'List unchanged' : 'List updated: ' + hosts.join(', '));
