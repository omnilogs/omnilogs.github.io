function createLogStore(env) {
  const DAY_MS = 86400000;
  const TTL_MS = 30 * DAY_MS;
  const HALF_LIFE_MS = 7 * DAY_MS;
  const MB = 1048576;
  const MIN_BUDGET = env.minBudget || 150 * MB;
  const MAX_BUDGET = env.maxBudget || 1024 * MB;
  const CHANNEL_SHARE = 0.6;
  const ITEM_SHARE = 0.25;
  const nowFn = env.now || (() => Date.now());
  const idbFactory = env.idb === undefined ? (typeof indexedDB !== 'undefined' ? indexedDB : null) : env.idb;
  const meta = new Map();
  const listeners = new Set();
  let db = null;
  let usable = false;
  let total = 0;
  let budget = MIN_BUDGET;
  let initPromise = null;
  let writeChain = Promise.resolve();
  let lastError = null;

  function fail(op, e) {
    lastError = { op, name: (e && e.name) || 'Error' };
    notify();
  }

  function notify() {
    listeners.forEach(fn => { try { fn(); } catch (_) {} });
  }

  function reqPromise(req) {
    return new Promise((resolve, reject) => {
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  function txDone(tx) {
    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('aborted'));
    });
  }

  function openDb() {
    return new Promise((resolve, reject) => {
      let req;
      try { req = idbFactory.open('omnilogs-cache', 1); } catch (e) { reject(e); return; }
      const timer = setTimeout(() => reject(new Error('open timeout')), 3000);
      req.onupgradeneeded = () => {
        const d = req.result;
        if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta', { keyPath: 'key' });
        if (!d.objectStoreNames.contains('data')) d.createObjectStore('data');
      };
      req.onsuccess = () => { clearTimeout(timer); resolve(req.result); };
      req.onerror = () => { clearTimeout(timer); reject(req.error); };
      req.onblocked = () => { clearTimeout(timer); reject(new Error('blocked')); };
    });
  }

  async function compress(text) {
    if (typeof CompressionStream === 'undefined') return { z: false, b: text, size: text.length };
    try {
      const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
      const buf = await new Response(stream).arrayBuffer();
      return { z: true, b: buf, size: buf.byteLength };
    } catch (_) {
      return { z: false, b: text, size: text.length };
    }
  }

  async function decompress(rec) {
    if (!rec.z) return rec.b;
    const stream = new Blob([rec.b]).stream().pipeThrough(new DecompressionStream('gzip'));
    return await new Response(stream).text();
  }

  async function refreshBudget() {
    let quota = 0;
    try {
      if (env.estimate) {
        const e = await env.estimate();
        quota = e && e.quota ? e.quota : 0;
      }
    } catch (_) {}
    budget = quota ? Math.min(MAX_BUDGET, Math.max(MIN_BUDGET, Math.floor(quota * 0.2))) : MIN_BUDGET;
    return budget;
  }

  function isExpired(m) {
    const t = nowFn();
    return m.saved + TTL_MS <= t || m.saved > t + DAY_MS;
  }

  async function dropKeys(keys) {
    if (!keys.length) return true;
    keys.forEach(k => {
      const m = meta.get(k);
      if (m) { total -= m.size; meta.delete(k); }
    });
    try {
      const tx = db.transaction(['meta', 'data'], 'readwrite');
      keys.forEach(k => { tx.objectStore('meta').delete(k); tx.objectStore('data').delete(k); });
      await txDone(tx);
      return true;
    } catch (e) {
      fail('delete', e);
      return false;
    }
  }

  function channelStats() {
    const per = new Map();
    meta.forEach(m => {
      let c = per.get(m.ch);
      if (!c) { c = { size: 0, heat: 1, last: 0 }; per.set(m.ch, c); }
      c.size += m.size;
      c.heat = Math.max(c.heat, m.h || 1);
      c.last = Math.max(c.last, m.last);
    });
    return per;
  }

  function pickVictim(protectKey) {
    const per = channelStats();
    const t = nowFn();
    const own = protectKey && meta.has(protectKey) ? meta.get(protectKey).ch : null;
    let target = null;
    if (per.size >= 2) {
      if (own !== null && per.get(own).size > budget * CHANNEL_SHARE) {
        target = own;
      } else {
        let low = Infinity;
        per.forEach((c, ch) => {
          if (ch === own) return;
          const age = Math.max(0, t - c.last);
          const priority = c.heat * Math.pow(0.5, age / HALF_LIFE_MS);
          if (priority < low) { low = priority; target = ch; }
        });
      }
    }
    let v = null;
    meta.forEach(m => {
      if (m.key === protectKey) return;
      if (target !== null && m.ch !== target) return;
      if (!v || m.last < v.last || (m.last === v.last && m.saved < v.saved)) v = m;
    });
    if (!v) {
      meta.forEach(m => {
        if (m.key === protectKey) return;
        if (!v || m.last < v.last) v = m;
      });
    }
    return v;
  }

  async function enforce(limit, protectKey) {
    let guard = 0;
    if (total > limit) {
      const stale = [];
      meta.forEach(m => { if (isExpired(m) && m.key !== protectKey) stale.push(m.key); });
      await dropKeys(stale);
    }
    while (total > limit && meta.size > 0 && guard++ < 100000) {
      const v = pickVictim(protectKey);
      if (!v) break;
      await dropKeys([v.key]);
    }
  }

  async function init() {
    if (!idbFactory) return false;
    try {
      db = await openDb();
      if (!db.objectStoreNames.contains('meta') || !db.objectStoreNames.contains('data')) {
        if (!(await resetDatabase())) return false;
      }
      db.onversionchange = () => { try { db.close(); } catch (_) {} usable = false; };
      const tx = db.transaction('meta', 'readonly');
      const all = await reqPromise(tx.objectStore('meta').getAll());
      all.forEach(m => { meta.set(m.key, m); total += m.size; });
      usable = true;
      try {
        const ptx = db.transaction('meta', 'readwrite');
        ptx.objectStore('meta').put({ key: '__probe', ch: '', host: '', saved: 0, last: 0, size: 0, n: 0 });
        ptx.objectStore('meta').delete('__probe');
        await txDone(ptx);
      } catch (e) {
        fail('write', e);
      }
      const stale = [];
      meta.forEach(m => { if (isExpired(m) || /^[du]\|/.test(m.key)) stale.push(m.key); });
      await dropKeys(stale);
      await refreshBudget();
      await enforce(budget);
      notify();
      return true;
    } catch (_) {
      usable = false;
      return false;
    }
  }

  function ready() {
    if (!initPromise) initPromise = init();
    return initPromise;
  }

  async function get(key) {
    await ready();
    if (!usable) return null;
    const m = meta.get(key);
    if (!m) return null;
    if (isExpired(m)) { await dropKeys([key]); notify(); return null; }
    try {
      const tx = db.transaction('data', 'readonly');
      const rec = await reqPromise(tx.objectStore('data').get(key));
      if (!rec) { await dropKeys([key]); return null; }
      const text = await decompress(rec);
      m.last = nowFn();
      m.h = (m.h || 1) + 1;
      try {
        const wtx = db.transaction('meta', 'readwrite');
        wtx.objectStore('meta').put(m);
      } catch (_) {}
      return { lines: text.split('\n'), host: m.host, saved: m.saved };
    } catch (_) {
      await dropKeys([key]);
      return null;
    }
  }

  function has(key) {
    const m = meta.get(key);
    return !!m && !isExpired(m);
  }

  async function writeEntry(key, ch, host, packed, n) {
    const t = nowFn();
    const prev = meta.get(key);
    const m = { key, ch, host, saved: t, last: t, size: packed.size, n, h: prev ? (prev.h || 1) : 1 };
    const tx = db.transaction(['meta', 'data'], 'readwrite');
    tx.objectStore('data').put({ z: packed.z, b: packed.b }, key);
    tx.objectStore('meta').put(m);
    await txDone(tx);
    const old = meta.get(key);
    if (old) total -= old.size;
    meta.set(key, m);
    total += m.size;
  }

  function set(key, ch, host, lines) {
    const job = writeChain.then(async () => {
      await ready();
      if (!usable || !lines || !lines.length) return false;
      await refreshBudget();
      const packed = await compress(lines.join('\n'));
      if (packed.size > budget * ITEM_SHARE) return false;
      try {
        await writeEntry(key, ch, host, packed, lines.length);
      } catch (e) {
        const quota = e && (e.name === 'QuotaExceededError' || (e.code === 22));
        const missing = e && e.name === 'NotFoundError';
        if (!quota && !missing) { fail('write', e); return false; }
        if (missing) {
          if (!(await resetDatabase())) { fail('write', e); return false; }
        } else {
          await enforce(Math.max(0, total - Math.max(packed.size * 2, Math.floor(budget * 0.2))));
        }
        try { await writeEntry(key, ch, host, packed, lines.length); } catch (e2) { fail('write', e2); return false; }
      }
      await enforce(budget, key);
      lastError = null;
      notify();
      return true;
    }).catch(() => false);
    writeChain = job;
    return job;
  }

  async function resetDatabase() {
    try { db.close(); } catch (_) {}
    usable = false;
    await new Promise(resolve => {
      let req;
      try { req = idbFactory.deleteDatabase('omnilogs-cache'); } catch (_) { resolve(); return; }
      const timer = setTimeout(resolve, 3000);
      req.onsuccess = req.onerror = req.onblocked = () => { clearTimeout(timer); resolve(); };
    });
    meta.clear();
    total = 0;
    try {
      db = await openDb();
      db.onversionchange = () => { try { db.close(); } catch (_) {} usable = false; };
      usable = true;
      const left = await reqPromise(db.transaction('meta', 'readonly').objectStore('meta').getAll());
      left.forEach(m => { meta.set(m.key, m); total += m.size; });
      if (left.length) { fail('reset', { name: 'DeleteFailed' }); return false; }
      return true;
    } catch (e) {
      fail('reset', e);
      return false;
    }
  }

  async function clearAll() {
    await ready();
    if (!usable) return;
    const dropped = await dropKeys([...meta.keys()]);
    let left = -1;
    try { left = await reqPromise(db.transaction('meta', 'readonly').objectStore('meta').count()); } catch (_) {}
    if (!dropped || left !== 0) {
      if (await resetDatabase()) lastError = null;
    } else {
      lastError = null;
    }
    notify();
  }

  async function clearChannel(ch) {
    await ready();
    if (!usable) return;
    const keys = [];
    meta.forEach(m => { if (m.ch === ch) keys.push(m.key); });
    await dropKeys(keys);
    notify();
  }

  function stats() {
    const chans = new Set();
    meta.forEach(m => chans.add(m.ch));
    return { usable, total, budget, days: meta.size, channels: chans.size, error: lastError ? lastError.op + ':' + lastError.name : '' };
  }

  function channelList() {
    const per = new Map();
    meta.forEach(m => {
      let c = per.get(m.ch);
      if (!c) { c = { ch: m.ch, size: 0, days: 0, last: 0 }; per.set(m.ch, c); }
      c.size += m.size;
      c.days += 1;
      c.last = Math.max(c.last, m.last);
    });
    return Array.from(per.values()).sort((x, y) => y.size - x.size || y.last - x.last);
  }

  function onChange(fn) { listeners.add(fn); }

  return { ready, get, has, set, clearAll, clearChannel, channelList, stats, onChange, refreshBudget, _meta: meta };
}
