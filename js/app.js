
(function () {
  if (document.documentElement.classList.contains('raw-mode')) {
    document.getElementById('rawView').textContent = window.__omniRawText;
    return;
  }
  const HEALTH_URL = 'https://logs.zonian.dev/health';
  const FALLBACK_HOSTS = Array.isArray(window.OMNILOGS_FALLBACK_HOSTS) ? window.OMNILOGS_FALLBACK_HOSTS : [];
  const SAVED_HOSTS_KEY = 'omnilogs-hosts';
  const NO_INSTANCES_MESSAGE = 'No instances are available right now. Reload the page to try again.';

  let INSTANCES = [];
  let instanceListLoaded = false;
  let resolveInstancesReady;
  const instancesReady = new Promise(resolve => { resolveInstancesReady = resolve; });

  function isIdInput(str) {
    return /^id:\s*\d+$/i.test(str.trim());
  }
  function extractId(str) {
    const match = str.trim().match(/^id:\s*(\d+)$/i);
    return match ? match[1] : null;
  }

  const instanceBtn = document.getElementById('instanceBtn');
  const instanceBtnLed = document.getElementById('instanceBtnLed');
  const instanceBtnLabel = document.getElementById('instanceBtnLabel');
  const instanceAutoBadge = document.getElementById('instanceAutoBadge');
  const instanceMenu = document.getElementById('instanceMenu');
  const instancePicker = document.getElementById('instancePicker');
  const monthSelect = document.getElementById('month');
  const yearInput = document.getElementById('year');
  const dayInput = document.getElementById('day');
  const channelInput = document.getElementById('channel');
  const channelError = document.getElementById('channelError');
  const usernameInput = document.getElementById('username');
  const loadBtn = document.getElementById('loadBtn');
  const filterInput = document.getElementById('filter');
  const main = document.getElementById('main');
  const statusBar = document.getElementById('statusBar');
  const missBar = document.getElementById('missBar');
  const missText = document.getElementById('missText');
  const statusText = document.getElementById('statusText');
  const progressFill = document.getElementById('progressFill');
  const progressPct = document.getElementById('progressPct');
  const summaryText = document.getElementById('summaryText');
  const summaryPulse = document.getElementById('summaryPulse');
  const srcBtn = document.getElementById('srcBtn');
  const srcPop = document.getElementById('srcPop');
  let sourcesInfo = null;
  const corsBanner = document.getElementById('cors-banner');
  const corsHost = document.getElementById('corsHost');
  const viewSeg = document.getElementById('viewSeg');
  const dayField = document.getElementById('dayField');
  const monthField = document.getElementById('monthField');
  const yearField = document.getElementById('yearField');
  const reverseBtn = document.getElementById('reverseBtn');
  const reverseArrow = document.getElementById('reverseArrow');
  const reverseLabel = document.getElementById('reverseLabel');
  const autoSwitchNote = document.getElementById('autoSwitchNote');
  const brandWrap = document.getElementById('brandWrap');
  const cancelBtn = document.getElementById('cancelBtn');
  const currentYearSpan = document.getElementById('current-year');

  const confirmOverlay = document.getElementById('confirmOverlay');
  const matchCountSpan = document.getElementById('matchCount');
  const confirmOkBtn = document.getElementById('confirmOk');
  const confirmCancelBtn = document.getElementById('confirmCancel');

  if (currentYearSpan) {
    currentYearSpan.textContent = new Date().getUTCFullYear();
  }

  const fdBrand = document.querySelector('.fd-brand');
  const fdO = fdBrand && fdBrand.querySelector('.fd-o');
  const fdU = fdBrand && fdBrand.querySelector('.fd-u');
  if (fdO && fdU) {
    const from = fdO.textContent, to = fdU.textContent;
    const total = from.length + to.length;
    const desktop = window.matchMedia('(min-width: 721px) and (hover: hover) and (pointer: fine)');
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    let pos = 0, dir = 0, timer = 0;
    const textAt = n => n <= from.length ? from.slice(0, from.length - n) : to.slice(0, n - from.length);
    const draw = grew => {
      const text = textAt(pos);
      if (!grew || !text) {
        fdO.textContent = text;
        return;
      }
      const key = document.createElement('span');
      key.className = 'fd-k';
      key.textContent = text.slice(-1);
      fdO.textContent = text.slice(0, -1);
      fdO.appendChild(key);
    };
    const widthOf = text => {
      const probe = document.createElement('span');
      probe.style.cssText = 'position:absolute;visibility:hidden;white-space:pre';
      probe.textContent = text;
      fdBrand.appendChild(probe);
      const width = probe.getBoundingClientRect().width / window.omniSize.scale;
      probe.remove();
      return Math.ceil(width);
    };
    const step = () => {
      const next = pos + dir;
      if (next < 0 || next > total) {
        dir = 0;
        return;
      }
      const grew = textAt(next).length > textAt(pos).length;
      pos = next;
      draw(grew);
      if (pos > 0 && pos < total) timer = setTimeout(step, pos === from.length ? 260 : 75);
      else dir = 0;
    };
    const go = d => {
      clearTimeout(timer);
      const midway = pos > 0 && pos < total;
      const wait = midway ? 0 : d > 0 ? 800 : 300;
      dir = d;
      if (calm.matches) {
        timer = setTimeout(() => {
          pos = d > 0 ? total : 0;
          dir = 0;
          draw(false);
          fdBrand.style.width = d > 0 ? widthOf(to) + 'px' : '';
        }, wait);
        return;
      }
      if (!fdBrand.style.width) {
        fdBrand.style.width = fdBrand.getBoundingClientRect().width / window.omniSize.scale + 'px';
        void fdBrand.offsetWidth;
      }
      fdBrand.style.transitionDelay = wait + 'ms';
      fdBrand.style.width = widthOf(d > 0 ? to : from) + 'px';
      timer = setTimeout(step, wait);
    };
    const reset = () => {
      clearTimeout(timer);
      pos = 0;
      dir = 0;
      draw(false);
      fdBrand.style.width = '';
      fdBrand.style.transitionDelay = '';
    };
    fdBrand.addEventListener('pointerenter', () => { if (desktop.matches) go(1); });
    fdBrand.addEventListener('pointerleave', () => { if (desktop.matches) go(-1); });
    fdBrand.addEventListener('transitionend', e => {
      if (e.target === fdBrand && pos === 0 && dir === 0) fdBrand.style.width = '';
    });
    desktop.addEventListener('change', reset);
  }

  const MONTHS = ["January","February","March","April","May","June",
                  "July","August","September","October","November","December"];
  MONTHS.forEach((m, i) => {
    const opt = document.createElement('option');
    opt.value = i + 1;
    opt.textContent = m;
    monthSelect.appendChild(opt);
  });

  let instanceOptionEls = [];
  let autoRowEl = null;
  let selectedInstanceIdx = 0;
  let instanceStatuses = [];
  let channelListCache = new Map();
  let channelListPromises = new Map();
  let lastCheckedChannel = null;
  let lastCheckResult = null;
  let manualPick = null;
  let loadMiss = new Set();
  const loadOk = new Set();
  const channelConfirmed = new Set();
  const channelListFailedAt = new Map();
  let missKey = '';
  let hasSearched = false;
  let searchedChannel = '';
  let inflightCheck = null;
  const blockedAt = new Map();
  const loadFailed = new Set();
  const checkFailed = new Set();
  const recheckMisses = new Map();
  const recheckInflight = new Map();
  const openMonthState = new Map();
  const openDayKeys = new Set();

  function normalizedChannelInput() {
    const value = channelInput.value.trim().replace(/^@/, '').toLowerCase();
    return isIdInput(value) ? `id:${extractId(value)}` : value;
  }

  function normalizedUserInput() {
    return usernameInput.value.trim().replace(/^@/, '').toLowerCase();
  }

  const availCache = new Map();
  const hostLatency = new Map();
  const listUnsupported = new Set();
  const rangeHosts = new Set();
  const canCheckRange = res => (res.headers.get('x-rustlog-capabilities') || '').split(',').includes('arbitrary-range-query');
  const idListUnsupported = new Set();
  const listMiss = new Set();
  let availChannel = '';
  let userAvailTimer = null;

  function availKey(host, channel, user) {
    return `${host}|${channel}|${user}`;
  }

  function recordLatency(host, ms) {
    const samples = hostLatency.get(host) || [];
    samples.push(ms);
    if (samples.length > 5) samples.shift();
    hostLatency.set(host, samples);
  }

  function hostSpeed(host) {
    const samples = hostLatency.get(host);
    if (!samples || !samples.length) return Infinity;
    return Math.floor(samples.reduce((sum, ms) => sum + ms, 0) / samples.length / 100);
  }

  function parseAvailableLogs(data) {
    const arr = data && Array.isArray(data.availableLogs) ? data.availableLogs : null;
    if (!arr) return null;
    const days = new Set();
    const months = new Set();
    const years = new Set();
    let hasDays = false;
    for (const e of arr) {
      if (!e || typeof e !== 'object') return null;
      const y = parseInt(e.year, 10);
      const m = parseInt(e.month, 10);
      if (!y || !m) return null;
      years.add(y);
      months.add(y * 100 + m);
      const d = parseInt(e.day, 10);
      if (d) {
        days.add(y * 10000 + m * 100 + d);
        hasDays = true;
      }
    }
    return { days, months, years, hasDays };
  }

  const availInflight = new Map();
  const availFailure = new Map();
  const idFailedAt = new Map();
  function fetchAvailability(host, channel, user) {
    const key = availKey(host, isIdInput(channel) ? `id:${extractId(channel)}` : channel, user);
    const cached = availCache.get(key);
    if (cached && Date.now() - cached.at < 300000) return Promise.resolve(cached);
    let pending = availInflight.get(key);
    if (!pending) {
      pending = requestAvailability(host, channel, user).finally(() => availInflight.delete(key));
      availInflight.set(key, pending);
    }
    return pending;
  }

  async function requestAvailability(host, channel, user) {
    const isIdChannel = isIdInput(channel);
    const channelKey = isIdChannel ? `id:${extractId(channel)}` : channel;
    const key = availKey(host, channelKey, user);
    const cached = availCache.get(key);
    if (cached && Date.now() - cached.at < 300000) return cached;
    const fail = kind => {
      availFailure.set(key, kind);
      if (isIdChannel) idFailedAt.set(key, Date.now());
      return null;
    };
    if (listUnsupported.has(host) || (isIdChannel && idListUnsupported.has(host))) return fail('noreport');
    if (isIdChannel && availFailure.has(key) && Date.now() - (idFailedAt.get(key) || 0) < 60000) return null;
    const startedAt = performance.now();
    let url = isIdChannel
      ? `https://${host}/list?channelid=${encodeURIComponent(extractId(channel))}`
      : `https://${host}/list?channel=${encodeURIComponent(channel)}`;
    if (user) url += isIdInput(user) ? `&userid=${encodeURIComponent(extractId(user))}` : `&user=${encodeURIComponent(user)}`;
    try {
      const res = await fetchWithTimeout(url, 8000);
      if (canCheckRange(res)) rangeHosts.add(host);
      if (res.status === 405 || res.status === 501) { (isIdChannel ? idListUnsupported : listUnsupported).add(host); return fail('noreport'); }
      if (res.status === 404) {
        let body = null;
        try { body = await res.json(); } catch (_) {}
        if (body && typeof body === 'object' && !Array.isArray(body) && typeof body.message === 'string') {
          const rec = { state: 'empty', days: new Set(), months: new Set(), years: new Set(), hasDays: false, at: Date.now() };
          availCache.set(key, rec);
          availFailure.delete(key);
          idFailedAt.delete(key);
          return rec;
        }
        return fail('noreport');
      }
      if (!res.ok) return fail('noreport');
      let data;
      try {
        data = await res.json();
      } catch (_) {
        (isIdChannel ? idListUnsupported : listUnsupported).add(host);
        return fail('noreport');
      }
      const parsed = parseAvailableLogs(data);
      if (!parsed) { (isIdChannel ? idListUnsupported : listUnsupported).add(host); return fail('noreport'); }
      const rec = Object.assign({ state: parsed.months.size ? 'ok' : 'empty', at: Date.now() }, parsed);
      availCache.set(key, rec);
      availFailure.delete(key);
      idFailedAt.delete(key);
      if (!user) recordLatency(host, performance.now() - startedAt);
      return rec;
    } catch (err) {
      return fail(err && err.name === 'AbortError' ? 'noreport' : 'unreachable');
    }
  }

  function currentPeriodSpec() {
    if (currentView === 'day') {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dayInput.value);
      return m ? { view: 'day', y: +m[1], m: +m[2], d: +m[3] } : null;
    }
    const y = parseInt(yearInput.value, 10);
    if (!y) return null;
    if (currentView === 'month') return { view: 'month', y, m: parseInt(monthSelect.value, 10) };
    return { view: 'year', y };
  }

  function periodMatches(rec, spec) {
    if (spec.view === 'year') return rec.years.has(spec.y);
    if (spec.view === 'month' || !rec.hasDays) return rec.months.has(spec.y * 100 + spec.m);
    return rec.days.has(spec.y * 10000 + spec.m * 100 + spec.d);
  }

  function hasPeriodLogs(host, spec, channel, user) {
    const ch = availCache.get(availKey(host, channel, ''));
    if (ch && !periodMatches(ch, spec)) return false;
    if (user) {
      const u = availCache.get(availKey(host, channel, user));
      if (u && !periodMatches(u, spec)) return false;
    }
    return true;
  }

  function recomputeListMisses() {
    const spec = currentPeriodSpec();
    const before = [...listMiss];
    listMiss.clear();
    if (spec) {
      const channel = normalizedChannelInput();
      const user = normalizedUserInput();
      INSTANCES.forEach((inst, idx) => {
        if (instanceStatuses[idx] === 'available' && !hasPeriodLogs(inst.host, spec, channel, user)) listMiss.add(idx);
      });
    }
    before.forEach(refreshInstanceLed);
    listMiss.forEach(refreshInstanceLed);
  }

  async function verifyUserAvailability() {
    recomputeListMisses();
    const channel = normalizedChannelInput();
    const user = normalizedUserInput();
    if (!channel || isIdInput(channel) || !user) return;
    const targets = INSTANCES.map((_, idx) => idx).filter(idx => instanceStatuses[idx] === 'available' && !listMiss.has(idx));
    await Promise.all(targets.map(async idx => {
      await fetchAvailability(INSTANCES[idx].host, channel, user);
      if (normalizedChannelInput() === channel && normalizedUserInput() === user) {
        recomputeListMisses();
        reselectBestIfNeeded();
      }
    }));
  }

  function resetInstanceState(instances) {
    instanceStatuses = new Array(instances.length).fill('idle');
    manualPick = null;
    loadMiss.clear();
    loadOk.clear();
    channelConfirmed.clear();
    channelListFailedAt.clear();
    missKey = '';
    channelListCache.clear();
    channelListPromises.clear();
    lastCheckedChannel = null;
    lastCheckResult = null;
    blockedAt.clear();
  }

  function rebuildInstanceOptions(instances) {
    resetInstanceState(instances);
    instanceMenu.innerHTML = '';
    instanceOptionEls = [];
    autoRowEl = document.createElement('div');
    autoRowEl.className = 'instance-option auto-option';
    autoRowEl.title = 'Automatically pick the best instance for each search';
    autoRowEl.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="#b48cff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z"/></svg><span class="auto-option-text"><span class="auto-option-title">Automatic</span><span class="auto-option-sub">Best match for each search</span></span>';
    autoRowEl.addEventListener('click', onAutoClicked);
    instanceMenu.appendChild(autoRowEl);
    instances.forEach((p, i) => {
      const row = document.createElement('div');
      row.className = 'instance-option';
      const led = document.createElement('span');
      led.className = 'led';
      const label = document.createElement('span');
      label.textContent = p.label;
      row.appendChild(led);
      row.appendChild(label);
      row.title = instanceTitleFor(i);
      row.addEventListener('click', () => onInstanceClicked(i));
      instanceMenu.appendChild(row);
      instanceOptionEls.push({ rowEl: row, ledEl: led });
    });
    if (selectedInstanceIdx >= instances.length) selectedInstanceIdx = 0;
    selectInstance(selectedInstanceIdx);
  }

  function selectInstance(idx) {
    if (!INSTANCES.length) {
      selectedInstanceIdx = 0;
      instanceBtnLabel.textContent = instanceListLoaded ? 'No instances available' : 'Loading instances...';
      instanceBtnLed.className = 'led';
      updateAutoUi();
      return;
    }
    if (idx >= INSTANCES.length) idx = 0;
    selectedInstanceIdx = idx;
    instanceBtnLabel.textContent = INSTANCES[idx].label;
    instanceBtnLed.className = instanceOptionEls[idx]?.ledEl.className || 'led';
    instanceOptionEls.forEach((o, i) => o.rowEl.classList.toggle('selected', i === idx));
    updateAutoUi();
  }

  function isManualActive() {
    return !!(manualPick && manualPick.channel === normalizedChannelInput() && manualPick.idx < INSTANCES.length);
  }

  function updateAutoUi() {
    const auto = INSTANCES.length > 0 && !isManualActive();
    instanceAutoBadge.classList.toggle('visible', auto);
    if (autoRowEl) autoRowEl.classList.toggle('active', auto);
  }

  function bestAvailableIdx() {
    const candidates = sortInstancesByRank(instanceStatuses
      .map((state, idx) => (state === 'available' && !isPeriodMiss(idx) ? idx : -1))
      .filter(idx => idx !== -1));
    return candidates.length ? candidates[0] : -1;
  }

  function reselectBestIfNeeded() {
    if (manualPick || loading || (hasSearched && searchedChannel === normalizedChannelInput()) || channelInput.classList.contains('checking')) return;
    const best = bestAvailableIdx();
    if (best === -1) return;
    const current = selectedInstanceIdx;
    const currentOk = instanceStatuses[current] === 'available' && !isPeriodMiss(current);
    if (!currentOk || compareRank(instanceRank(best), instanceRank(current)) < 0) {
      selectInstance(best);
      autoSwitchNote.textContent = `Auto-selected ${INSTANCES[best].label} as the best instance for this channel.`;
      autoSwitchNote.style.display = 'block';
    }
  }

  function onInstanceClicked(i) {
    closeInstanceMenu();
    if (loading || loadBtn.disabled) return;
    if (i === selectedInstanceIdx) return;
    selectInstance(i);
    autoSwitchNote.style.display = 'none';
    manualPick = { idx: i, channel: normalizedChannelInput() };
    updateAutoUi();
    if (hasSearched && manualPick.channel) loadRange();
  }

  function onAutoClicked() {
    closeInstanceMenu();
    if (loading || loadBtn.disabled) return;
    if (!isManualActive()) return;
    manualPick = null;
    const channel = normalizedChannelInput();
    if (hasSearched && channel) {
      updateAutoUi();
      loadRange();
      return;
    }
    const best = bestAvailableIdx();
    if (best !== -1) {
      selectInstance(best);
      autoSwitchNote.textContent = `Auto-selected ${INSTANCES[best].label} as the best instance for this channel.`;
      autoSwitchNote.style.display = 'block';
    } else {
      autoSwitchNote.style.display = 'none';
      if (channel) {
        if (isIdInput(channel)) checkIdInstances(channel);
        else ensureChecked(channel);
      }
    }
    updateAutoUi();
  }

  async function probeInstance(host) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetchWithTimeout(`https://${host}/list?channel=twitch`, 8000);
        try { if (res.body) res.body.cancel(); } catch (_) {}
        return true;
      } catch (e) {
        if (e && e.name === 'AbortError') return true;
      }
    }
    return false;
  }

  async function fetchHealthHosts() {
    const res = await fetchWithTimeout(HEALTH_URL, 10000, undefined, { mode: 'cors' });
    if (!res.ok) throw new Error('Instances fetch failed');
    const data = await res.json();
    const map = data && data.instances && typeof data.instances === 'object' && !Array.isArray(data.instances) ? data.instances : null;
    if (!map) throw new Error('Unexpected instances response');
    return Object.keys(map).filter(host => host && Number(map[host]) > 0);
  }

  function readSavedHosts() {
    try {
      const v = JSON.parse(localStorage.getItem(SAVED_HOSTS_KEY) || '[]');
      return Array.isArray(v) ? v.filter(h => typeof h === 'string' && h) : [];
    } catch (e) {
      return [];
    }
  }

  function saveHosts(hosts) {
    try { localStorage.setItem(SAVED_HOSTS_KEY, JSON.stringify(hosts)); } catch (e) {}
  }

  async function reachableHosts(hosts) {
    if (!hosts.length) return [];
    const reachable = await Promise.all(hosts.map(probeInstance));
    return hosts.filter((_, i) => reachable[i]);
  }

  async function refreshInstanceList() {
    let live = [];
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        live = await fetchHealthHosts();
        break;
      } catch (e) {
        console.warn('Failed to fetch instances:', e);
        if (attempt === 0) await new Promise(resolve => setTimeout(resolve, 1500));
      }
    }
    if (live.length) saveHosts(live);
    let hosts = await reachableHosts(live);
    if (!hosts.length) {
      const tried = new Set(live);
      const backup = [...new Set([...readSavedHosts(), ...FALLBACK_HOSTS])].filter(h => !tried.has(h));
      hosts = await reachableHosts(backup);
    }
    hosts.sort((a, b) => a.localeCompare(b));
    INSTANCES = hosts.map(host => ({ label: host, host }));
    instanceListLoaded = true;
    rebuildInstanceOptions(INSTANCES);
    resolveInstancesReady();
  }

  rebuildInstanceOptions(INSTANCES);
  refreshInstanceList();

  function toggleInstanceMenu() {
    if (instanceBtn.disabled || !INSTANCES.length) return;
    instanceMenu.classList.toggle('open');
    instanceBtn.classList.toggle('open');
  }
  function closeInstanceMenu() {
    instanceMenu.classList.remove('open');
    instanceBtn.classList.remove('open');
  }
  instanceBtn.addEventListener('click', toggleInstanceMenu);
  document.addEventListener('click', e => { if (!instancePicker.contains(e.target)) closeInstanceMenu(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeInstanceMenu(); });

  function setDefaultDates() {
    const { year, month, day } = getUTCToday();
    dayInput.value = `${year}-${pad(month)}-${pad(day)}`;
    monthSelect.value = month;
    yearInput.value = year;
  }
  setDefaultDates();

  let currentView = 'day';
  let reverseOrder = true;
  let currentChannel = '';
  let currentUsername = '';
  let currentUserMode = false;
  let currentLabel = '';
  let dateList = [];
  let dayResults = [];
  let slotEls = [];
  let monthGroups = [];
  let idxToGroup = [];
  let loading = false;
  let loadToken = 0;
  let searchRequest = 0;
  let shownView = 'day';

  let cancelRequested = false;
  let activeAbortController = null;

  let pendingFilterQuery = null;
  let currentFilterQuery = '';
  let lastSummary = null;
  let loadedSearch = null;
  const touchPointer = window.matchMedia('(pointer: coarse)');

  function setLoadButtonLoading(state) {
    if (state) {
      loadBtn.classList.add('loading');
      loadBtn.disabled = true;
    } else {
      loadBtn.classList.remove('loading');
      loadBtn.disabled = false;
    }
  }

  function daysInMonth(year, month) { return new Date(year, month, 0).getDate(); }
  function pad(n) { return String(n).padStart(2, '0'); }
  function plural(n, word) { return `${fmtNum(n)} ${word}${n === 1 ? '' : 's'}`; }

  function getUTCToday() {
    const now = new Date();
    return { year: now.getUTCFullYear(), month: now.getUTCMonth() + 1, day: now.getUTCDate() };
  }
  function utcMidnight(year, month, day) {
    return new Date(Date.UTC(year, month - 1, day));
  }
  function ordinal(n) {
    const s = ['th', 'st', 'nd', 'rd'];
    const v = n % 100;
    return s[(v - 20) % 10] || s[v] || s[0];
  }
  const weekdayFormatter = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'UTC' });
  const weekdayCache = new Map();
  function dayOfWeek(year, month, day) {
    const key = year * 10000 + month * 100 + day;
    let label = weekdayCache.get(key);
    if (label === undefined) {
      label = weekdayFormatter.format(new Date(Date.UTC(year, month - 1, day)));
      weekdayCache.set(key, label);
    }
    return label;
  }
  function labelForItem(item) {
    if (item.day !== null && item.day !== undefined) {
      const dateStr = `${item.year}-${pad(item.month)}-${pad(item.day)}`;
      return `${dateStr}  (${dayOfWeek(item.year, item.month, item.day)})`;
    }
    return `${MONTHS[item.month - 1]} ${item.year}`;
  }
  function escapeHtml(str) {
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function buildShareUrl(item) {
    const params = new URLSearchParams();
    params.set('channel', currentChannel);
    if (currentUsername) params.set('username', currentUsername);
    if (item) {
      if (item.day !== null && item.day !== undefined) {
        params.set('view', 'day');
        params.set('date', `${item.year}-${pad(item.month)}-${pad(item.day)}`);
      } else {
        params.set('view', 'month');
        params.set('date', `${item.year}-${pad(item.month)}`);
      }
    } else {
      params.set('view', currentView);
      if (currentView === 'day') {
        if (dateList[0]) params.set('date', `${dateList[0].year}-${pad(dateList[0].month)}-${pad(dateList[0].day)}`);
      } else if (currentView === 'month') {
        params.set('date', `${yearInput.value}-${pad(parseInt(monthSelect.value, 10))}`);
      } else {
        params.set('date', `${yearInput.value}`);
      }
    }
    const url = new URL(window.location.href);
    url.search = params.toString();
    url.hash = '';
    return url.toString();
  }

  function applySharedLinkIfPresent() {
    const params = new URLSearchParams(window.location.search);
    if (!params.has('channel')) return false;

    const validViews = ['day', 'month', 'year'];
    const view = validViews.includes(params.get('view')) ? params.get('view') : 'month';
    const date = params.get('date') || '';

    channelInput.value = params.get('channel') || '';
    usernameInput.value = params.get('username') || '';
    setView(view);

    if (view === 'day') {
      if (/^\d{4}-\d{2}-\d{2}$/.test(date)) dayInput.value = date;
    } else if (view === 'month') {
      const m = date.match(/^(\d{4})-(\d{2})$/);
      if (m) {
        yearInput.value = m[1];
        monthSelect.value = String(parseInt(m[2], 10));
      }
    } else if (view === 'year') {
      if (/^\d{4}$/.test(date)) yearInput.value = date;
    }
    return true;
  }

  async function copyTextToClipboard(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (err) {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        return true;
      } catch (err2) {
        return false;
      }
    }
  }

  const ICON_LINK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path></svg>';
  const ICON_CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>';
  const ICON_X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>';

  const ICON_DOTS = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8"></circle><circle cx="12" cy="12" r="1.8"></circle><circle cx="19" cy="12" r="1.8"></circle></svg>';
  const linkIconTemplate = document.createElement('template');
  linkIconTemplate.innerHTML = ICON_LINK;
  function createRowLinkBtn(item) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'row-link-btn';
    const isDay = item.day !== null && item.day !== undefined;
    btn.title = `Copy link to this ${isDay ? 'day' : 'month'}`;
    btn.appendChild(linkIconTemplate.content.cloneNode(true));
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const ok = await copyTextToClipboard(buildShareUrl(item));
      btn.innerHTML = ok ? ICON_CHECK : ICON_X;
      btn.classList.add(ok ? 'link-ok' : 'link-fail');
      setTimeout(() => {
        btn.innerHTML = ICON_LINK;
        btn.classList.remove('link-ok', 'link-fail');
      }, 1200);
    });
    return btn;
  }

  const dotsIconTemplate = document.createElement('template');
  dotsIconTemplate.innerHTML = ICON_DOTS;
  const rowMenu = document.getElementById('rowMenu');
  const rowMenuRaw = rowMenu.querySelector('[data-act="raw"]');
  const rowMenuSplit = rowMenu.querySelector('[data-act="split"]');
  const rowMenuDownload = rowMenu.querySelector('[data-act="download"]');
  const rowMenuCopy = rowMenu.querySelector('[data-act="copy"]');
  const rowMenuCopyIcon = rowMenuCopy.querySelector('.mi-icon');
  const rowMenuCopyLabel = rowMenuCopy.querySelector('.mi-label');
  const splitPane = document.getElementById('splitPane');
  const splitDate = document.getElementById('splitDate');
  const splitMeta = document.getElementById('splitMeta');
  const splitBody = document.getElementById('splitBody');
  let rowMenuItem = null;
  let rowMenuBtn = null;
  let rowMenuTimer = null;
  let splitKey = null;

  function itemKey(item) { return item.year * 10000 + item.month * 100 + (item.day || 0); }

  function findItemIndex(item) {
    const key = itemKey(item);
    for (let i = 0; i < dateList.length; i++) {
      if (itemKey(dateList[i]) === key) return i;
    }
    return -1;
  }

  const rawEntries = new Map();
  let rawSeq = 0;
  window.__omniRaw = (token) => {
    const make = rawEntries.get(token);
    return make ? make() : null;
  };
  function openRawLogs(item, result) {
    if (location.protocol === 'file:') {
      window.open(dayTextUrl(result), '_blank');
      return;
    }
    const token = (++rawSeq) + '-' + Date.now().toString(36);
    const rev = reverseOrder;
    rawEntries.set(token, () => (rev ? result.lines.slice().reverse() : result.lines).join('\n') + '\n');
    if (rawEntries.size > 30) rawEntries.delete(rawEntries.keys().next().value);
    const url = new URL(buildShareUrl(item));
    url.searchParams.set('raw', token);
    window.open(url.toString(), '_blank');
  }

  function downloadLogs(item, result) {
    const lines = reverseOrder ? result.lines.slice().reverse() : result.lines;
    const date = item.day !== null && item.day !== undefined
      ? `${item.year}-${pad(item.month)}-${pad(item.day)}`
      : `${item.year}-${pad(item.month)}`;
    const name = [currentChannel, currentUsername, date].filter(Boolean).join('-').replace(/[^A-Za-z0-9._-]+/g, '_') + '.txt';
    const url = URL.createObjectURL(new Blob([lines.join('\n') + '\n'], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  const dayTextUrls = new WeakMap();
  function dayTextUrl(result) {
    let urls = dayTextUrls.get(result);
    if (!urls) { urls = {}; dayTextUrls.set(result, urls); }
    const k = reverseOrder ? 'r' : 'f';
    if (!urls[k]) {
      const lines = reverseOrder ? result.lines.slice().reverse() : result.lines;
      urls[k] = URL.createObjectURL(new Blob([lines.join('\n') + '\n'], { type: 'text/plain;charset=utf-8' }));
    }
    return urls[k];
  }

  function resetRowMenuCopy() {
    clearTimeout(rowMenuTimer);
    rowMenuCopy.classList.remove('link-ok', 'link-fail');
    rowMenuCopyIcon.innerHTML = ICON_LINK;
    rowMenuCopyLabel.textContent = 'Copy link';
  }
  function closeRowMenu(refocus) {
    if (rowMenu.hidden) return;
    clearTimeout(rowMenuTimer);
    rowMenu.hidden = true;
    if (rowMenuBtn) {
      rowMenuBtn.setAttribute('aria-expanded', 'false');
      if (refocus) rowMenuBtn.focus();
    }
    rowMenuItem = null;
    rowMenuBtn = null;
  }
  const noSplit = window.matchMedia('(max-width: 720px) and (orientation: portrait), (max-height: 500px) and (pointer: coarse) and (orientation: portrait), (pointer: coarse) and (hover: none) and (max-width: 1400px) and (orientation: portrait)');
  noSplit.addEventListener('change', () => {
    if (!noSplit.matches) return;
    closeRowMenu();
    closeSplit();
  });

  function openRowMenu(btn, item, withSplit) {
    if (!rowMenu.hidden && rowMenuBtn === btn) { closeRowMenu(); return; }
    closeRowMenu();
    resetRowMenuCopy();
    const idx = findItemIndex(item);
    const hasLogs = idx >= 0 && !!dayResults[idx] && dayResults[idx].status === 'ok';
    rowMenuSplit.hidden = !withSplit || noSplit.matches;
    rowMenuRaw.disabled = !hasLogs;
    rowMenuDownload.disabled = !hasLogs;
    rowMenuSplit.disabled = !hasLogs;
    rowMenuItem = item;
    rowMenuBtn = btn;
    btn.setAttribute('aria-expanded', 'true');
    rowMenu.hidden = false;
    const z = window.omniSize.scale;
    const r = btn.getBoundingClientRect();
    const mw = rowMenu.offsetWidth;
    const mh = rowMenu.offsetHeight;
    const left = Math.max(8, Math.min(r.left / z, window.innerWidth / z - mw - 8));
    let top = r.bottom / z + 4;
    if (top + mh > window.innerHeight / z - 8) top = Math.max(8, r.top / z - mh - 4);
    rowMenu.style.left = left + 'px';
    rowMenu.style.top = top + 'px';
    rowMenu.querySelector('button:not([hidden]):not(:disabled)').focus();
  }

  function createRowMenuBtn(item, withSplit) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'row-link-btn row-menu-btn';
    btn.title = item.day === null || item.day === undefined ? 'Open this month or copy its link' : 'Open this day or copy its link';
    btn.setAttribute('aria-haspopup', 'menu');
    btn.setAttribute('aria-expanded', 'false');
    btn.appendChild(dotsIconTemplate.content.cloneNode(true));
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      openRowMenu(btn, item, withSplit);
    });
    return btn;
  }

  rowMenu.addEventListener('click', async (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b || !rowMenuItem) return;
    const item = rowMenuItem;
    const act = b.dataset.act;
    if (act === 'raw') {
      closeRowMenu();
      const idx = findItemIndex(item);
      const result = idx >= 0 ? dayResults[idx] : null;
      if (result && result.status === 'ok') openRawLogs(item, result);
    } else if (act === 'download') {
      closeRowMenu();
      const idx = findItemIndex(item);
      const result = idx >= 0 ? dayResults[idx] : null;
      if (result && result.status === 'ok') downloadLogs(item, result);
    } else if (act === 'split') {
      closeRowMenu();
      openSplit(item);
    } else if (act === 'copy') {
      const ok = await copyTextToClipboard(buildShareUrl(item));
      if (rowMenuItem !== item) return;
      rowMenuCopy.classList.add(ok ? 'link-ok' : 'link-fail');
      rowMenuCopyIcon.innerHTML = ok ? ICON_CHECK : ICON_X;
      rowMenuCopyLabel.textContent = ok ? 'Link copied' : 'Could not copy';
      clearTimeout(rowMenuTimer);
      rowMenuTimer = setTimeout(() => closeRowMenu(true), 900);
    }
  });
  rowMenu.addEventListener('keydown', (e) => {
    const btns = Array.from(rowMenu.querySelectorAll('button:not([hidden]):not(:disabled)'));
    const i = btns.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); btns[(i + 1) % btns.length].focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); btns[(i - 1 + btns.length) % btns.length].focus(); }
    else if (e.key === 'Home') { e.preventDefault(); btns[0].focus(); }
    else if (e.key === 'End') { e.preventDefault(); btns[btns.length - 1].focus(); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeRowMenu(true); }
    else if (e.key === 'Tab') closeRowMenu();
  });
  document.addEventListener('mousedown', (e) => {
    if (rowMenu.hidden || rowMenu.contains(e.target) || (rowMenuBtn && rowMenuBtn.contains(e.target))) return;
    closeRowMenu();
  });
  window.addEventListener('scroll', () => closeRowMenu(), true);
  window.addEventListener('resize', () => closeRowMenu());
  window.addEventListener('blur', () => closeRowMenu());

  function markSplitRows() {
    for (let i = 0; i < slotEls.length; i++) {
      const slot = slotEls[i];
      const item = dateList[i];
      if (!slot || !item) continue;
      slot.header.classList.toggle('split-active', splitKey !== null && itemKey(item) === splitKey);
    }
    monthGroups.forEach(group => {
      if (!group) return;
      const item = currentUserMode && group.indices.length === 1 ? dateList[group.indices[0]] : null;
      group.el.firstElementChild.classList.toggle('split-active', !!item && splitKey !== null && itemKey(item) === splitKey);
    });
  }
  function closeSplit() {
    if (splitKey === null) return;
    splitKey = null;
    splitPane.hidden = true;
    splitBody.textContent = '';
    markSplitRows();
  }
  function refreshSplit() {
    if (splitKey === null) return;
    let idx = -1;
    for (let i = 0; i < dateList.length; i++) {
      if (itemKey(dateList[i]) === splitKey) { idx = i; break; }
    }
    const result = idx >= 0 ? dayResults[idx] : null;
    if (!result || result.status !== 'ok') { closeSplit(); return; }
    const q = filterInput.value.trim();
    splitBody.textContent = '';
    const shown = renderDayBody(splitBody, result.lines, q);
    if (q && shown === 0) {
      const note = document.createElement('div');
      note.className = 'day-empty-note';
      note.textContent = 'No lines match your filter.';
      splitBody.appendChild(note);
    }
    splitDate.textContent = labelForItem(dateList[idx]);
    splitMeta.textContent = q ? `${fmtNum(shown)} of ${plural(result.lines.length, 'line')}` : plural(result.lines.length, 'line');
  }
  function openSplit(item) {
    splitKey = itemKey(item);
    splitPane.hidden = false;
    refreshSplit();
    splitBody.scrollTop = 0;
    markSplitRows();
  }
  document.getElementById('splitClose').addEventListener('click', closeSplit);
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || splitKey === null || !rowMenu.hidden) return;
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA')) return;
    if (confirmOverlay.classList.contains('visible')) return;
    if (document.querySelector('#srcPop:not([hidden]), #cachePop:not([hidden]), #sumPop:not([hidden]), #sizeMenu:not([hidden])')) return;
    closeSplit();
  });

  function fetchWithTimeout(url, ms, abortSignal, init) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), ms);
    if (abortSignal) {
      if (abortSignal.aborted) controller.abort();
      else abortSignal.addEventListener('abort', () => controller.abort(), { once: true });
    }
    return fetch(url, Object.assign({ signal: controller.signal }, init)).then(res => { noteServerDate(res); return res; }).finally(() => clearTimeout(timeoutId));
  }
  function hasLoadedLogs() {
    for (let i = 0; i < dayResults.length; i++) {
      const r = dayResults[i];
      if (r && r.status === 'ok') return true;
    }
    return false;
  }
  function setControlsDisabled(disabled) {
    instanceBtn.disabled = disabled;
    channelInput.disabled = disabled;
    usernameInput.disabled = disabled;
    monthSelect.disabled = disabled;
    yearInput.disabled = disabled;
    dayInput.disabled = disabled;
    viewSeg.querySelectorAll('.seg-btn').forEach(b => b.disabled = disabled);
    filterInput.disabled = disabled || !hasLoadedLogs();
  }

  const rootEl = document.documentElement;
  function syncBgToggle() {
    const s = rootEl.dataset.bgStyle;
    const name = main.querySelector('[data-bg-name]');
    if (name) name.textContent = 'Style: ' + (s === 'tide' ? 'Ripple' : s === 'contour' ? 'Contour' : 'Stardust');
    const sw = document.getElementById('bgToggle');
    if (!sw) return;
    const animated = !rootEl.classList.contains('bg-plain');
    const tip = animated ? 'Turn off animated background' : 'Turn on animated background';
    sw.setAttribute('aria-checked', String(animated));
    sw.title = tip;
    const lab = sw.parentElement.querySelector('label');
    if (lab) lab.title = tip;
  }
  function setBackground(animated) {
    rootEl.classList.toggle('bg-plain', !animated);
    try { localStorage.setItem('omnilogs-bg', animated ? 'animated' : 'plain'); } catch (e) {}
    syncBgToggle();
    document.dispatchEvent(new Event('bgchange'));
  }
  main.addEventListener('click', (e) => {
    if (e.target.closest('#bgToggle')) setBackground(rootEl.classList.contains('bg-plain'));
  });
  function bgStyle() {
    const s = rootEl.dataset.bgStyle;
    return s === 'tide' || s === 'contour' ? s : 'aurora';
  }
  function chooseBg(value) {
    rootEl.dataset.bgStyle = value;
    try { localStorage.setItem('omnilogs-bg-style', value); } catch (e) {}
    setBackground(true);
    document.dispatchEvent(new Event('bgstyle'));
  }
  const bgMenu = document.getElementById('bgMenu');
  let bgMenuFrom = null;
  function closeBgMenu(refocus) {
    if (bgMenu.hidden) return;
    bgMenu.hidden = true;
    const b = main.querySelector('[data-bg-open]');
    if (b) b.setAttribute('aria-expanded', 'false');
    if (refocus && bgMenuFrom && bgMenuFrom.isConnected) bgMenuFrom.focus();
  }
  function openBgMenu(anchor) {
    bgMenuFrom = anchor.matches('button') ? anchor : anchor.querySelector('#bgToggle');
    bgMenu.querySelectorAll('[data-bg]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.bg === bgStyle())));
    bgMenu.hidden = false;
    if (anchor.hasAttribute('data-bg-open')) anchor.setAttribute('aria-expanded', 'true');
    const z = window.omniSize.scale;
    const r = anchor.getBoundingClientRect();
    const mw = bgMenu.offsetWidth, mh = bgMenu.offsetHeight;
    const left = Math.max(8, Math.min(r.right / z - mw, window.innerWidth / z - mw - 8));
    let top = r.bottom / z + 4;
    if (top + mh > window.innerHeight / z - 8) top = Math.max(8, r.top / z - mh - 4);
    bgMenu.style.left = left + 'px';
    bgMenu.style.top = top + 'px';
    bgMenu.querySelector('[aria-checked="true"]').focus({ preventScroll: true });
  }
  bgMenu.addEventListener('click', (e) => {
    const pick = e.target.closest('[data-bg]');
    if (!pick) return;
    chooseBg(pick.dataset.bg);
    closeBgMenu(true);
  });
  bgMenu.addEventListener('keydown', (e) => {
    const items = Array.from(bgMenu.querySelectorAll('button'));
    const i = items.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length].focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
    else if (e.key === 'Tab') closeBgMenu();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !bgMenu.hidden) { e.stopPropagation(); closeBgMenu(true); }
  }, true);
  document.addEventListener('pointerdown', (e) => {
    if (bgMenu.hidden || bgMenu.contains(e.target) || e.target.closest('[data-bg-open]')) return;
    closeBgMenu();
  });
  window.addEventListener('scroll', () => closeBgMenu(), true);
  window.addEventListener('resize', () => closeBgMenu());
  window.addEventListener('blur', () => closeBgMenu());
  main.addEventListener('click', (e) => {
    const b = e.target.closest('[data-bg-open]');
    if (!b) return;
    if (bgMenu.hidden) openBgMenu(b); else closeBgMenu();
  });

  function setMissBar(count, unit) {
    missBar.hidden = !count;
    if (count) missText.innerHTML = `${plural(count, unit)} could not be loaded<span class="t-d">, so some logs are missing</span>.`;
  }

  const ICON_MISS = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M12 3 1.5 21h21zM11 10h2v5.5h-2zM11 16.8h2v2h-2z"></path></svg>';
  let retryKeepsOpen = false;
  let failedSearch = null;

  function startWaitNote(request) {
    const timer = setTimeout(() => {
      if (request !== searchRequest || loading) return;
      statusText.textContent = 'Checking instances...';
      progressFill.style.width = '0%';
      progressPct.textContent = '0%';
      statusBar.classList.add('visible');
    }, 500);
    return () => {
      clearTimeout(timer);
      if (request === searchRequest && !loading) statusBar.classList.remove('visible');
    };
  }

  function showsMissing(result) {
    return !missBar.hidden && !!result && result.status === 'error';
  }

  function retryMissing() {
    if (loading || loadBtn.disabled || !loadedSearch) return;
    restoreSearch(loadedSearch);
    retryKeepsOpen = true;
    loadRange();
  }

  function setMissingMeta(el) {
    el.classList.add('miss');
    el.innerHTML = '<span class="miss-why">could not load \u00B7 </span>';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'row-retry';
    btn.textContent = 'Retry';
    btn.addEventListener('click', e => { e.stopPropagation(); retryMissing(); });
    el.appendChild(btn);
  }

  function setMissingIcon(chevron) {
    chevron.classList.remove('expanded');
    chevron.classList.add('miss-icon');
    chevron.innerHTML = ICON_MISS;
    chevron.style.visibility = 'visible';
  }

  function markSlotMissing(slot) {
    slot.el.classList.add('missing');
    setMissingIcon(slot.chevronEl);
    const menu = slot.el.querySelector('.row-menu-btn');
    if (menu) menu.style.visibility = 'hidden';
    setMissingMeta(slot.headerRight);
  }

  function markGroupMissing(group) {
    if (group.el.classList.contains('missing')) return;
    group.el.classList.add('missing');
    group.expanded = false;
    group.bodyContainer.style.display = 'none';
    setMissingIcon(group.chevronEl);
    const title = group.el.querySelector('.row-toggle');
    if (title) {
      title.classList.remove('row-toggle');
      ['tabindex', 'role', 'aria-expanded'].forEach(a => title.removeAttribute(a));
    }
    const menu = group.el.querySelector('.row-menu-btn');
    if (menu) menu.style.visibility = 'hidden';
    setMissingMeta(group.headerRight);
  }

  function showEmptyState(html) {
    setMissBar(0);
    closeSplit();
    main.innerHTML = `<div class="empty-state">${html}</div>`;
    syncBgToggle();
  }

  const WELCOME_TIPS = [
    ['Psst, try pressing and holding the <b>logo</b>. Something fun might happen.'],
    ['Big load taking a while? Hit <b>Play</b> next to the progress bar for a quick game of Star Drift.'],
    ['Not into the moving background? Flip the <b>Animated background</b> switch right above.'],
    ['Click <b>Animated background</b> right above to pick Stardust, Ripple or Contour.', 'Tap <b>Animated background</b> right above to pick Stardust, Ripple or Contour.'],
    ['After loading, click the <b>...</b> next to a day to download it, copy its link or open the raw logs.', 'After loading, tap the <b>...</b> next to a day to download it, copy its link or open the raw logs.'],
    ['In Month or Year view, open a day\u2019s <b>...</b> menu and pick <b>split view</b> to read it beside the full list.', 'Turn your device sideways, then in Month or Year view open a day\u2019s <b>...</b> menu and pick <b>split view</b>.', 'Make the window wider, then in Month or Year view open a day\u2019s <b>...</b> menu and pick <b>split view</b>.'],
    ['Past days you search are <b>saved for 30 days</b>, so repeat searches open instantly.'],
    ['Once you\u2019ve loaded a past day, the <b>database button</b> at the bottom left shows your saved logs and lets you clear them.'],
    ['Start typing in the <b>Channel</b> box at the top and suggestions pop up.', 'Tap the <b>magnifier</b> at the top right, then type in Channel to get suggestions.'],
    ['Fill in the <b>User</b> box next to Channel to see only that person\u2019s messages.', 'Tap the <b>magnifier</b> at the top right and add a User to see only their messages.'],
    ['Switch <b>View</b> to Year at the top to scan a whole year of a channel in one go.', 'Set <b>View</b> to Year in the search sheet to scan a whole year in one go.'],
    ['After loading, <b>Sources</b> at the bottom left shows which instances your logs came from.', 'After loading, <b>Sources</b> at the bottom right shows which instances your logs came from.'],
    ['The <b>Filter</b> box at the top right finds a word or username in loaded logs.', 'Tap the <b>funnel</b> at the top right to find a word or username in loaded logs.'],
    ['To share a day or month, click its <b>link icon</b> or <b>...</b> menu and copy the link.', 'To share a day or month, tap its <b>link icon</b> or <b>...</b> menu and copy the link.'],
    ['The <b>Newest to Oldest</b> button at the top flips the order of your logs.', 'The <b>Newest to Oldest</b> button in the search sheet flips the order of your logs.'],
    ['Text too small? You can change the <b>Size</b> under <b>Display</b> in the bottom bar. Your choice is saved.']
  ];
  const SIZE_TIP = WELCOME_TIPS.length - 1;
  const tipFits = i => i !== SIZE_TIP || (window.omniSize.can && window.omniSize.desk.matches);
  let tipIdx = Math.floor(Math.random() * WELCOME_TIPS.length);
  function tipWords(html) {
    let n = 0;
    return html.replace(/(<[^>]+>)|([^<\s]+)/g, (m, tag, word) => tag ? tag : `<span class="w" style="animation-delay:${(0.35 + (n++) * 0.035).toFixed(2)}s">${word}</span>`);
  }
  function tipBodyHtml(withWords) {
    const t = WELCOME_TIPS[tipIdx];
    const f = withWords ? tipWords : (x => x);
    let small = t[1] || t[0];
    if (t[2] && !noSplit.matches) small = t[0];
    else if (!touchPointer.matches) small = t[2] || small.replace(/\b([Tt])ap\b/g, (m, c) => c === 'T' ? 'Click' : 'click');
    return `<span class="t-d">${f(t[0])}</span><span class="t-m">${f(small)}</span>`;
  }
  function nextTip() {
    const prev = tipIdx;
    while (tipIdx === prev || !tipFits(tipIdx)) tipIdx = Math.floor(Math.random() * WELCOME_TIPS.length);
  }
  function swapTip() {
    const body = document.getElementById('welcomeTipBody');
    if (!body) return;
    nextTip();
    body.classList.add('out');
    setTimeout(() => {
      const again = document.getElementById('welcomeTipBody');
      if (!again) return;
      again.innerHTML = tipBodyHtml(true);
      again.classList.remove('out');
    }, 300);
  }
  document.addEventListener('click', e => { if (e.target.closest('#welcomeTipNext')) { swapTip(); tipRestart(); } });
  window.omniSize.desk.addEventListener('change', () => { if (!tipFits(tipIdx)) swapTip(); });
  noSplit.addEventListener('change', () => {
    const body = document.getElementById('welcomeTipBody');
    if (body && WELCOME_TIPS[tipIdx][2]) body.innerHTML = tipBodyHtml(false);
  });
  let tipTimer = null;
  function tipRestart() {
    clearInterval(tipTimer);
    tipTimer = setInterval(() => {
      const box = document.getElementById('welcomeTip');
      if (!box) { clearInterval(tipTimer); tipTimer = null; return; }
      if (document.hidden || box.matches(':hover') || box.contains(document.activeElement)) return;
      swapTip();
    }, 12000);
  }
  function welcomeHtml() {
    nextTip();
    return `
    <div class="w-in">
      <div class="w-title">Search Twitch chat logs across all instances in one place.</div>
      <p class="w-step"><b>1.</b> Enter a channel or ID (like id:123). Add an optional username to see a specific user's messages (leave blank to show all logs in the channel).</p>
      <p class="w-step"><b>2.</b> Choose your view (Day, Month, Year) and ${touchPointer.matches ? 'tap' : 'click'} LOAD.</p>
      <p class="w-step"><b>3.</b> OmniLogs picks the best instances for every search and combines their logs for you.</p>
      <p class="w-step"><b>4.</b> Use the <span class="t-d">filter box</span><span class="t-m">filter button</span> to search within the logs.</p>
      <div class="w-ready">Ready? <span class="cursor-pulse"></span></div>
      <div class="bg-row">
        <button type="button" class="bg-caret" title="Choose a background" aria-haspopup="menu" aria-expanded="false" data-bg-open>Animated background <span class="tri" aria-hidden="true">&#9662;</span></button>
        <button type="button" class="bg-switch" id="bgToggle" role="switch" aria-label="Animated background"></button>
      </div>
      <div class="w-tip" id="welcomeTip">
        <div class="w-tip-top"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="7.6" r="1.25" fill="currentColor"/><path d="M12 11v6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>Tip</div>
        <div class="w-tip-body" id="welcomeTipBody">${tipBodyHtml(true)}</div>
        <button type="button" class="w-tip-next" id="welcomeTipNext" title="Next tip" aria-label="Next tip"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v5h-5"/></svg></button>
      </div>
      <button type="button" class="m-start-btn" id="mStart">Start searching</button>
    </div>
  `;
  }
  showEmptyState(welcomeHtml());
  tipRestart();
  filterInput.disabled = true;

  function setView(view) {
    currentView = view;
    viewSeg.querySelectorAll('.seg-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.view === view);
      b.setAttribute('aria-pressed', String(b.dataset.view === view));
    });
    dayField.classList.toggle('hidden-field', view !== 'day');
    monthField.classList.toggle('hidden-field', view !== 'month');
    yearField.classList.toggle('hidden-field', view === 'day');
    loadBtn.textContent = 'LOAD';
  }
  viewSeg.addEventListener('click', e => {
    const btn = e.target.closest('.seg-btn');
    if (!btn || btn.disabled) return;
    setView(btn.dataset.view);
  });
  setView('day');

  if (applySharedLinkIfPresent()) {
    setTimeout(() => {
      loadRange().catch(err => console.error('OmniLogs: auto-load from link failed', err));
    }, 0);
  }

  function setReverse(rev) {
    reverseOrder = rev;
    reverseArrow.innerHTML = rev ? '&darr;' : '&uarr;';
    reverseLabel.textContent = rev ? 'Newest to Oldest' : 'Oldest to Newest';
    if (dateList.length) renderMain();
  }
  reverseBtn.addEventListener('click', () => { if (!loading) setReverse(!reverseOrder); });
  setReverse(true);

  function ledClassForState(state) {
    if (state === 'checking') return 'led checking';
    if (state === 'available') return 'led on-green';
    if (state === 'blocked') return 'led on-amber';
    if (state === 'idle') return 'led';
    return 'led on-red';
  }
  function isPeriodMiss(idx) {
    return listMiss.has(idx) || loadMiss.has(idx);
  }
  function isPeriodVerified(idx) {
    const inst = INSTANCES[idx];
    return loadOk.has(idx) || (!!inst && availCache.has(availKey(inst.host, normalizedChannelInput(), '')));
  }
  function instanceTier(idx) {
    return isPeriodVerified(idx) ? 0 : channelConfirmed.has(idx) ? 1 : 2;
  }
  function instanceCoverage(idx) {
    const none = { count: -1, earliest: Infinity };
    const inst = INSTANCES[idx];
    if (!inst) return none;
    const channel = normalizedChannelInput();
    const user = normalizedUserInput();
    let rec = availCache.get(availKey(inst.host, channel, ''));
    if (user) {
      const userRec = availCache.get(availKey(inst.host, channel, user));
      if (userRec && userRec.state === 'ok') rec = userRec;
    }
    if (!rec || rec.state !== 'ok') return none;
    const spec = currentPeriodSpec();
    let count = 0;
    let earliest = Infinity;
    if (rec.hasDays) {
      for (const k of rec.days) {
        if (k < earliest) earliest = k;
        if (!spec) count++;
        else if (spec.view === 'year') { if (Math.floor(k / 10000) === spec.y) count++; }
        else if (spec.view === 'month') { if (Math.floor(k / 100) === spec.y * 100 + spec.m) count++; }
        else if (k === spec.y * 10000 + spec.m * 100 + spec.d) count++;
      }
    } else {
      for (const k of rec.months) {
        const first = k * 100 + 1;
        if (first < earliest) earliest = first;
        if (!spec) count += 30;
        else if (spec.view === 'year') { if (Math.floor(k / 100) === spec.y) count += 30; }
        else if (k === spec.y * 100 + spec.m) count += 30;
      }
    }
    return { count, earliest };
  }
  function instanceRank(idx) {
    const coverage = instanceCoverage(idx);
    return { failed: INSTANCES[idx] && loadFailed.has(failKey(idx)) ? 1 : 0, tier: instanceTier(idx), count: coverage.count, speed: INSTANCES[idx] ? hostSpeed(INSTANCES[idx].host) : Infinity, earliest: coverage.earliest };
  }
  function compareRank(x, y) {
    if (x.failed !== y.failed) return x.failed - y.failed;
    if (x.tier !== y.tier) return x.tier - y.tier;
    if (x.count !== y.count) return y.count - x.count;
    if (x.speed !== y.speed) return x.speed - y.speed;
    if (x.earliest !== y.earliest) return x.earliest - y.earliest;
    return 0;
  }
  function sortInstancesByRank(list) {
    const ranks = new Map(list.map(idx => [idx, instanceRank(idx)]));
    return list.slice().sort((a, b) => compareRank(ranks.get(a), ranks.get(b)) || a - b);
  }
  const availRetriedAt = new Map();
  function retryAvailability(idx, channelKey) {
    const inst = INSTANCES[idx];
    if (!inst) return;
    const key = availKey(inst.host, channelKey, '');
    if (availCache.has(key) || listUnsupported.has(inst.host) || (isIdInput(channelKey) && idListUnsupported.has(inst.host))) return;
    if (Date.now() - (availRetriedAt.get(key) || 0) < 60000) return;
    availRetriedAt.set(key, Date.now());
    setTimeout(async () => {
      if (INSTANCES[idx] !== inst || normalizedChannelInput() !== channelKey) return;
      idFailedAt.delete(key);
      availFailure.delete(key);
      const rec = await fetchAvailability(inst.host, channelKey, '');
      if (!rec || INSTANCES[idx] !== inst || normalizedChannelInput() !== channelKey) return;
      const state = instanceStatuses[idx];
      if (loadOk.has(idx) || (state !== 'available' && state !== 'blocked')) return;
      setInstanceState(idx, rec.state === 'ok' ? 'available' : 'nologs');
      recomputeListMisses();
      reselectBestIfNeeded();
    }, 2000);
  }
  function applyIdAvailability(idx, rec, channelKey) {
    if (normalizedChannelInput() !== channelKey) return;
    const state = instanceStatuses[idx];
    if (state !== 'checking' && state !== 'idle') return;
    let next;
    if (rec) next = rec.state === 'ok' ? 'available' : 'nologs';
    else next = availFailure.get(availKey(INSTANCES[idx].host, channelKey, '')) === 'unreachable' ? 'blocked' : 'available';
    setInstanceState(idx, next);
    recomputeListMisses();
    reselectBestIfNeeded();
    if (!rec) retryAvailability(idx, channelKey);
  }
  async function rankInstancesForId(channelKey) {
    INSTANCES.forEach((_, idx) => {
      if (instanceStatuses[idx] === 'idle') setInstanceState(idx, 'checking');
    });
    await new Promise(resolve => {
      let settled = 0;
      let done = false;
      let timer = null;
      const finish = () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve();
      };
      if (!INSTANCES.length) { finish(); return; }
      INSTANCES.forEach((inst, idx) => {
        fetchAvailability(inst.host, channelKey, '').then(rec => {
          settled++;
          applyIdAvailability(idx, rec, channelKey);
          if (rec && rec.state === 'ok' && !done && !timer) timer = setTimeout(finish, 1000);
          if (settled === INSTANCES.length) finish();
        });
      });
    });
    const spec = currentPeriodSpec();
    const withLogs = [];
    const unknown = [];
    const outsidePeriod = [];
    INSTANCES.forEach((inst, idx) => {
      const rec = availCache.get(availKey(inst.host, channelKey, ''));
      if (!rec) unknown.push(idx);
      else if (rec.state === 'ok') (spec && !periodMatches(rec, spec) ? outsidePeriod : withLogs).push(idx);
    });
    const ranked = sortInstancesByRank(withLogs).concat(unknown);
    if (ranked.length) return { order: ranked, confident: withLogs.length > 0 };
    if (outsidePeriod.length) return { order: sortInstancesByRank(outsidePeriod), confident: false };
    return { order: INSTANCES.map((_, idx) => idx), confident: false };
  }
  let idCheckToken = 0;
  async function checkIdInstances(channelKey) {
    const token = ++idCheckToken;
    await instancesReady;
    if (token !== idCheckToken || normalizedChannelInput() !== channelKey) return;
    channelInput.classList.add('checking');
    const result = await rankInstancesForId(channelKey);
    if (token !== idCheckToken) return;
    channelInput.classList.remove('checking');
    if (normalizedChannelInput() !== channelKey || loading || loadBtn.disabled) return;
    const keepManual = !!(manualPick && manualPick.channel === channelKey && manualPick.idx < INSTANCES.length);
    if (keepManual || !result.confident) return;
    const best = result.order[0];
    if (best !== selectedInstanceIdx) {
      selectInstance(best);
      autoSwitchNote.textContent = `Auto-selected ${INSTANCES[best].label} as the best instance for this channel.`;
      autoSwitchNote.style.display = 'block';
    }
  }
  function instanceTitleFor(idx) {
    const state = instanceStatuses[idx];
    if (state === 'blocked') return 'Could not reach this instance';
    if (isPeriodMiss(idx)) return 'No logs for the selected period';
    if (state === 'checking') return 'Checking...';
    if (state === 'available') {
      if (isPeriodVerified(idx)) return 'Has logs for the selected period';
      if (channelConfirmed.has(idx)) return 'Has this channel, but cannot confirm logs for the selected period';
      return 'May have this channel, but cannot confirm it in advance';
    }
    if (state === 'nologs') return 'No logs for this channel';
    return 'Availability not checked yet';
  }
  function refreshInstanceLed(idx) {
    const status = instanceStatuses[idx];
    let cls = ledClassForState(status !== 'blocked' && isPeriodMiss(idx) ? 'nologs' : status);
    if (cls === 'led on-green' && !isPeriodVerified(idx)) cls += channelConfirmed.has(idx) ? ' unverified' : ' unconfirmed';
    const o = instanceOptionEls[idx];
    if (o) {
      o.ledEl.className = cls;
      o.rowEl.title = instanceTitleFor(idx);
    }
    if (idx === selectedInstanceIdx) instanceBtnLed.className = cls;
  }
  function setInstanceState(idx, state) {
    if (idx >= instanceStatuses.length) return;
    instanceStatuses[idx] = state;
    if (state === 'blocked') blockedAt.set(idx, Date.now());
    if (state === 'idle' || state === 'checking') {
      loadMiss.delete(idx);
      loadOk.delete(idx);
      listMiss.delete(idx);
      channelConfirmed.delete(idx);
    }
    refreshInstanceLed(idx);
  }
  function markPeriodMiss(idx) {
    if (idx >= instanceStatuses.length) return;
    loadOk.delete(idx);
    loadMiss.add(idx);
    refreshInstanceLed(idx);
  }
  function failKey(idx) {
    return `${INSTANCES[idx].host}|${normalizedChannelInput()}`;
  }
  function markUnreachable(idx) {
    loadFailed.add(failKey(idx));
    setInstanceState(idx, 'blocked');
    blockedAt.set(idx, 0);
  }
  async function recheckBlocked(channel, retrying) {
    const nothingUsable = !instanceStatuses.includes('available');
    const waited = [];
    INSTANCES.forEach((inst, i) => {
      if (instanceStatuses[i] !== 'blocked' || isCooling(inst.host)) return;
      const key = failKey(i);
      if (!loadFailed.has(key) && !checkFailed.has(key)) return;
      const misses = recheckMisses.get(key) || 0;
      let job = recheckInflight.get(key);
      if (!job) {
        const delay = nothingUsable || loadFailed.has(key) ? 0 : retrying ? 3000 : Math.min(15000 * 2 ** misses, 600000);
        if (Date.now() - (blockedAt.get(i) || 0) < delay) return;
        availCache.delete(availKey(inst.host, channel, ''));
        job = checkInstanceChannel(i, channel)
          .then(r => (r.refine ? r.refine.then(ref => ref || r) : r))
          .catch(() => ({ status: 'blocked' }))
          .then(r => {
            if (normalizedChannelInput() !== channel || instanceStatuses[i] !== 'blocked') return;
            if (r.status === 'blocked') {
              recheckMisses.set(key, misses + 1);
              blockedAt.set(i, Date.now());
              return;
            }
            recheckMisses.delete(key);
            checkFailed.delete(key);
            if (r.channelConfirmed && r.status === 'available') channelConfirmed.add(i);
            setInstanceState(i, r.status === 'available' ? 'available' : 'nologs');
            recomputeListMisses();
          })
          .finally(() => recheckInflight.delete(key));
        recheckInflight.set(key, job);
      }
      if (nothingUsable || retrying || (!misses && loadFailed.has(key))) waited.push(job);
    });
    if (!waited.length) return;
    await new Promise(resolve => {
      setTimeout(resolve, nothingUsable ? 15000 : 1500);
      Promise.all(waited).then(resolve);
      if (nothingUsable) waited.forEach(job => job.then(() => { if (instanceStatuses.includes('available')) setTimeout(resolve, 1000); }));
    });
  }
  function periodSearchKey() {
    const rawChannel = channelInput.value.trim().replace(/^@/, '');
    const channel = isIdInput(rawChannel) ? rawChannel : rawChannel.toLowerCase();
    const username = usernameInput.value.trim().replace(/^@/, '');
    return [channel, username, currentView, dayInput.value, monthSelect.value, yearInput.value].join('|');
  }
  function refreshPeriodState() {
    const key = periodSearchKey();
    if (key !== missKey) {
      clearPeriodMisses();
      missKey = key;
    }
    recomputeListMisses();
  }
  function clearPeriodMisses() {
    const old = [...loadMiss, ...loadOk];
    loadMiss.clear();
    loadOk.clear();
    old.forEach(refreshInstanceLed);
  }

  function parseChannelList(data) {
    const arr = Array.isArray(data) ? data : (data && Array.isArray(data.channels) ? data.channels : null);
    if (!arr) return null;
    const set = new Set();
    for (const item of arr) {
      const v = typeof item === 'string' ? item : (item && typeof item === 'object' ? (item.name || item.login || item.channel) : null);
      if (typeof v === 'string' && v.trim()) set.add(v.trim().toLowerCase());
    }
    return set.size ? set : null;
  }

  async function getInstanceChannelList(hostIdx) {
    if (hostIdx >= INSTANCES.length) return null;
    const host = INSTANCES[hostIdx].host;
    if (channelListCache.has(hostIdx)) return channelListCache.get(hostIdx);
    if (channelListPromises.has(hostIdx)) return channelListPromises.get(hostIdx);
    const failedAt = channelListFailedAt.get(hostIdx);
    if (failedAt && Date.now() - failedAt < 600000) return null;
    const p = (async () => {
      try {
        const res = await fetchWithTimeout(`https://${host}/channels`, 8000, undefined, { priority: 'low' });
        if (res.ok) {
          const set = parseChannelList(await res.json());
          if (set) { channelListCache.set(hostIdx, set); return set; }
        }
      } catch (_) {}
      channelListFailedAt.set(hostIdx, Date.now());
      return null;
    })().finally(() => channelListPromises.delete(hostIdx));
    channelListPromises.set(hostIdx, p);
    return p;
  }

  async function probeChannelFallback(host, channel) {
    try {
      const res = await fetchWithTimeout(`https://${host}/channel/${encodeURIComponent(channel)}/stats`, 7000);
      if (res.status === 404) return { status: 'no-logs' };
      if (res.ok) return { status: 'available' };
    } catch (_) {}
    try {
      const today = getUTCToday();
      const url = `https://${host}/channel/${encodeURIComponent(channel)}/${today.year}/${today.month}/${today.day}`;
      const res = await fetchWithTimeout(url, 7000);
      if (res.status === 404) return { status: 'no-logs' };
      if (res.ok) return { status: 'available' };
      return { status: 'blocked', failed: res.status >= 500 || res.status === 408 || res.status === 429 };
    } catch (_) {
      return { status: 'blocked', failed: true };
    }
  }

  async function checkInstanceChannel(hostIdx, channel) {
    if (hostIdx >= INSTANCES.length) return { status: 'blocked' };
    const host = INSTANCES[hostIdx].host;

    const avail = await fetchAvailability(host, channel, '');
    if (avail) return { status: avail.state === 'ok' ? 'available' : 'no-logs' };

    const probePromise = probeChannelFallback(host, channel);
    const listPromise = listUnsupported.has(host) ? getInstanceChannelList(hostIdx) : Promise.resolve(null);
    const probe = await probePromise;
    const fromList = list => ({ status: list.has(channel.toLowerCase()) ? 'available' : 'no-logs', channelConfirmed: true });
    const cachedList = channelListCache.get(hostIdx);
    if (cachedList) return fromList(cachedList);
    const failedAt = channelListFailedAt.get(hostIdx);
    if (failedAt && Date.now() - failedAt < 600000) return probe;
    return { ...probe, refine: listPromise.then(list => (list ? fromList(list) : null)) };
  }

  let channelCheckToken = 0;

  async function runChannelCheck(channel) {
    const token = ++channelCheckToken;
    channelInput.classList.remove('error');
    channelInput.classList.add('checking');
    channelError.style.display = 'none';

    await instancesReady;

    const instances = INSTANCES;
    if (availChannel !== channel) {
      availCache.clear();
      availChannel = channel;
    }
    instances.forEach((_, i) => setInstanceState(i, 'checking'));

    const total = instances.length;
    if (total === 0) {
      channelInput.classList.remove('checking');
      channelInput.classList.add('error');
      channelError.textContent = NO_INSTANCES_MESSAGE;
      channelError.style.display = 'block';
      return { ok: false };
    }

    const GRACE_MS = 1200;
    const VERIFIED_GRACE_MS = 1000;

    return new Promise((resolve) => {
      let settledCount = 0;
      const failed = new Set();
      let decided = false;
      let graceTimer = null;
      let graceDeadline = 0;

      function finish() {
        if (decided) return;
        decided = true;
        if (graceTimer) clearTimeout(graceTimer);
        if (token !== channelCheckToken) { resolve(null); return; }
        channelInput.classList.remove('checking');

        const keepManual = !!(manualPick && manualPick.channel === channel && manualPick.idx < instances.length);
        if (!keepManual) manualPick = null;
        updateAutoUi();

        const availableIdx = instances
          .map((_, i) => i)
          .filter(i => instanceStatuses[i] === 'available');

        if (availableIdx.length === 0) {
          if (failed.size === total) {
            channelError.style.display = 'none';
            resolve({ ok: false, unreachable: true });
            return;
          }
          if (failed.size) {
            channelError.style.display = 'none';
            resolve({ ok: false, failed: failed.size });
            return;
          }
          channelInput.classList.add('error');
          channelError.textContent = 'Channel not found on any instance. Check the spelling, or it may not be logged anywhere.';
          channelError.style.display = 'block';
          resolve({ ok: false });
          return;
        }

        channelError.style.display = 'none';
        recomputeListMisses();
        const rankedIdx = availableIdx.filter(i => !isPeriodMiss(i));
        const bestIdx = sortInstancesByRank(rankedIdx.length ? rankedIdx : availableIdx)[0];
        setTimeout(verifyUserAvailability, 0);
        if (keepManual) {
          resolve({ ok: true, bestIdx });
          return;
        }
        if (bestIdx !== selectedInstanceIdx) {
          selectInstance(bestIdx);
          autoSwitchNote.textContent = `Auto-selected ${instances[bestIdx].label} as the best instance for this channel.`;
          autoSwitchNote.style.display = 'block';
        } else {
          autoSwitchNote.style.display = 'none';
        }
        resolve({ ok: true, bestIdx });
      }

      instances.forEach((p, i) => {
        checkInstanceChannel(i, channel)
          .catch(() => ({ status: 'blocked', failed: true }))
          .then(r => {
            if (token !== channelCheckToken) {
              if (!decided) { decided = true; if (graceTimer) clearTimeout(graceTimer); resolve(null); }
              return;
            }
            if (r.failed) failed.add(i);
            const key = failKey(i);
            if (r.failed) checkFailed.add(key);
            else checkFailed.delete(key);
            recheckMisses.delete(key);
            if (r.channelConfirmed && r.status === 'available') channelConfirmed.add(i);
            setInstanceState(i, r.status === 'available' ? 'available' : r.status === 'no-logs' ? 'nologs' : 'blocked');
            recomputeListMisses();
            reselectBestIfNeeded();
            if (r.status !== 'no-logs') retryAvailability(i, channel);
            if (r.refine) {
              r.refine.then(ref => {
                if (!ref || token !== channelCheckToken) return;
                if (ref.channelConfirmed && ref.status === 'available') channelConfirmed.add(i);
                setInstanceState(i, ref.status === 'available' ? 'available' : 'nologs');
                recomputeListMisses();
                reselectBestIfNeeded();
              });
            }
            settledCount++;

            if (r.status === 'available' && !decided) {
              const wait = isPeriodVerified(i) && !isPeriodMiss(i) ? VERIFIED_GRACE_MS : GRACE_MS;
              if (!graceDeadline || Date.now() + wait < graceDeadline) {
                clearTimeout(graceTimer);
                graceDeadline = Date.now() + wait;
                graceTimer = setTimeout(finish, wait);
              }
            }
            if (settledCount === total) {
              finish();
            }
          });
      });
    });
  }

  async function ensureChecked(channel) {
    if (lastCheckedChannel === channel && lastCheckResult) return lastCheckResult;
    if (inflightCheck && inflightCheck.channel === channel) return inflightCheck.promise;

    const promise = (async () => {
      const res = await runChannelCheck(channel);
      if (res && res.ok) { lastCheckedChannel = channel; lastCheckResult = res; }
      else if (res) { lastCheckedChannel = null; lastCheckResult = null; }
      return res;
    })();
    const entry = { channel, promise };
    inflightCheck = entry;
    try {
      return await promise;
    } finally {
      if (inflightCheck === entry) inflightCheck = null;
    }
  }

  channelInput.addEventListener('input', () => {
    idCheckToken++;
    updateAutoUi();
    channelInput.classList.remove('error', 'checking');
    channelError.style.display = 'none';
    autoSwitchNote.style.display = 'none';
    const rawVal = channelInput.value.trim();
    const key = rawVal && !isIdInput(rawVal) ? rawVal.replace(/^@/, '').toLowerCase() : null;
    if (key === null || key !== lastCheckedChannel) {
      INSTANCES.forEach((_, i) => setInstanceState(i, 'idle'));
      lastCheckedChannel = null;
      lastCheckResult = null;
    }
  });

  const SUGGEST_API = window.OMNILOGS_API || '';
  const suggestMenu = document.getElementById('suggestMenu');
  const suggestCache = new Map();
  let suggestShown = [];
  let suggestActive = -1;
  let suggestSeq = 0;
  let suggestTimer = 0;
  let suggestCtl = null;
  let suggestMute = false;

  function hideSuggest() {
    clearTimeout(suggestTimer);
    if (suggestCtl) suggestCtl.abort();
    suggestCtl = null;
    suggestSeq++;
    suggestMenu.hidden = true;
    suggestMenu.textContent = '';
    suggestShown = [];
    suggestActive = -1;
    channelInput.setAttribute('aria-expanded', 'false');
    channelInput.removeAttribute('aria-activedescendant');
  }
  function setSuggestActive(i) {
    suggestActive = i;
    suggestMenu.querySelectorAll('.suggest-item').forEach((el, k) => {
      el.classList.toggle('active', k === i);
      el.setAttribute('aria-selected', String(k === i));
    });
    channelInput.setAttribute('aria-activedescendant', 'suggest-' + i);
  }
  function showSuggest(list) {
    suggestMenu.textContent = '';
    suggestShown = list;
    suggestActive = -1;
    channelInput.removeAttribute('aria-activedescendant');
    if (!list.length || channelInput.disabled || document.activeElement !== channelInput) {
      suggestMenu.hidden = true;
      channelInput.setAttribute('aria-expanded', 'false');
      return;
    }
    list.forEach((name, i) => {
      const row = document.createElement('div');
      row.className = 'suggest-item';
      row.setAttribute('role', 'option');
      row.setAttribute('aria-selected', 'false');
      row.id = 'suggest-' + i;
      row.dataset.i = String(i);
      row.textContent = name;
      suggestMenu.appendChild(row);
    });
    suggestMenu.hidden = false;
    channelInput.setAttribute('aria-expanded', 'true');
  }
  function suggestQuery() {
    const v = channelInput.value.trim().replace(/^@/, '').toLowerCase();
    return /^[a-z0-9_]{2,25}$/.test(v) ? v : '';
  }
  function requestSuggest() {
    clearTimeout(suggestTimer);
    if (suggestCtl) suggestCtl.abort();
    suggestCtl = null;
    const q = suggestQuery();
    const seq = ++suggestSeq;
    if (!q || !SUGGEST_API || channelInput.disabled) {
      showSuggest([]);
      return;
    }
    if (suggestCache.has(q)) {
      showSuggest(suggestCache.get(q));
      return;
    }
    suggestTimer = setTimeout(() => {
      const ctl = new AbortController();
      suggestCtl = ctl;
      fetch(SUGGEST_API + '/channels?q=' + encodeURIComponent(q), { signal: ctl.signal })
        .then(r => (r.ok ? r.json() : null))
        .then(data => {
          if (seq !== suggestSeq || !data || !Array.isArray(data.channels)) return;
          const list = data.channels
            .map(c => (c && typeof c.login === 'string' ? c.login : ''))
            .filter(n => /^[a-z0-9_]{1,25}$/.test(n))
            .slice(0, 8);
          if (suggestCache.size >= 100) suggestCache.delete(suggestCache.keys().next().value);
          suggestCache.set(q, list);
          if (suggestQuery() === q) showSuggest(list);
        })
        .catch(() => {});
    }, 220);
  }
  function pickSuggest(name) {
    hideSuggest();
    suggestMute = true;
    channelInput.value = name;
    channelInput.dispatchEvent(new Event('input', { bubbles: true }));
    suggestMute = false;
  }

  suggestMenu.addEventListener('mousedown', e => e.preventDefault());
  suggestMenu.addEventListener('click', e => {
    const row = e.target.closest('.suggest-item');
    if (!row) return;
    const name = suggestShown[parseInt(row.dataset.i, 10)];
    if (name) pickSuggest(name);
  });
  channelInput.addEventListener('input', () => { if (!suggestMute) requestSuggest(); });
  channelInput.addEventListener('focus', () => { if (suggestQuery()) requestSuggest(); });
  channelInput.addEventListener('blur', hideSuggest);
  channelInput.addEventListener('keydown', e => {
    const open = !suggestMenu.hidden;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!open) return;
      e.preventDefault();
      const n = suggestShown.length;
      setSuggestActive(e.key === 'ArrowDown' ? (suggestActive + 1) % n : (suggestActive - 1 + n) % n);
    } else if (!open) {
      return;
    } else if (e.key === 'Enter') {
      if (suggestActive >= 0 && suggestShown[suggestActive]) {
        e.preventDefault();
        e.stopImmediatePropagation();
        pickSuggest(suggestShown[suggestActive]);
      } else {
        hideSuggest();
      }
    } else if (e.key === 'Escape') {
      e.stopPropagation();
      hideSuggest();
    } else if (e.key === 'Tab') {
      hideSuggest();
    }
  });


  const logStore = createLogStore({ estimate: () => (navigator.storage && navigator.storage.estimate ? navigator.storage.estimate() : Promise.resolve(null)) });

  let clockSkew = 0;
  const GRACE_MS = 3 * 3600000;
  function serverNow() { return Date.now() + clockSkew; }
  function noteServerDate(res) {
    try {
      const h = res.headers.get('date');
      if (!h) return;
      const skew = Date.parse(h) - Date.now();
      if (isFinite(skew) && skew > -2 * 86400000) clockSkew = Math.min(0, skew);
    } catch (_) {}
  }
  function dayFinished(year, month, day) { return Date.UTC(year, month - 1, day + 1) + GRACE_MS <= serverNow(); }
  function monthFinished(year, month) { return Date.UTC(year, month, 1) + GRACE_MS <= serverNow(); }
  function cacheChannelKey(pathType, param) { return (pathType === 'channelid' ? 'id:' : 'ch:') + String(param).toLowerCase(); }
  function hostLabel(host) {
    const inst = INSTANCES.find(i => i.host === host);
    return inst ? inst.label : host;
  }

  const COOL_KEY = 'omnilogs-cool';
  const coolUntil = new Map();
  const pressure = new Map();
  try {
    const stored = JSON.parse(localStorage.getItem(COOL_KEY) || '{}');
    const nowMs = Date.now();
    Object.keys(stored).forEach(h => { if (stored[h] > nowMs) coolUntil.set(h, stored[h]); });
  } catch (_) {}
  function saveCool() {
    try {
      const o = {};
      coolUntil.forEach((v, h) => { o[h] = v; });
      localStorage.setItem(COOL_KEY, JSON.stringify(o));
    } catch (_) {}
  }
  function isCooling(host) {
    const until = coolUntil.get(host);
    if (!until) return false;
    if (until <= Date.now()) { coolUntil.delete(host); saveCool(); return false; }
    return true;
  }
  function notePressure(host, status) {
    if (status !== 429) return;
    const n = (pressure.get(host) || 0) + 1;
    pressure.set(host, n);
    if (n >= 3) {
      coolUntil.set(host, Date.now() + 10 * 60000);
      pressure.set(host, 0);
      saveCool();
    }
  }

  async function rangeIsEmpty(host, channel, spec, abortSignal) {
    const monthly = spec.view === 'month';
    const from = new Date(Date.UTC(spec.y, monthly ? spec.m - 1 : 0, 1)).toISOString();
    const to = new Date(Date.UTC(monthly ? spec.y : spec.y + 1, monthly ? spec.m : 0, 1)).toISOString();
    const path = isIdInput(channel) ? `channelid/${encodeURIComponent(extractId(channel))}` : `channel/${encodeURIComponent(channel)}`;
    try {
      const res = await fetchWithTimeout(`https://${host}/${path}?from=${from}&to=${to}`, 8000, abortSignal, { cache: 'no-store' });
      notePressure(host, res.status);
      if (res.body) res.body.cancel().catch(() => {});
      return res.status === 404 && canCheckRange(res);
    } catch (_) {
      return false;
    }
  }

  let logCache = new Map();

  function filterLinesByDay(lines, targetYear, targetMonth, targetDay) {
    const dateStr = `${targetYear}-${pad(targetMonth)}-${pad(targetDay)}`;
    return window.omniChat.filter(lines, line => {
      const match = line.match(/^\[(\d{4}-\d{2}-\d{2})/);
      if (!match) return false;
      return match[1] === dateStr;
    });
  }

  async function fetchLog(url, abortSignal) {
    const res = await fetchWithTimeout(url + '?raw', 25000, abortSignal);
    if (res.status === 400 || res.status === 406 || res.status === 501) return fetchWithTimeout(url, 25000, abortSignal);
    return res;
  }

  async function fetchDay(host, channel, year, month, day, username, abortSignal) {
    const isChannelId = isIdInput(channel);
    const channelPathType = isChannelId ? 'channelid' : 'channel';
    const channelParam = isChannelId ? extractId(channel) : channel;

    const key = `${host}|${channelPathType}|${channelParam}|${year}-${month}-${day}` + (username ? `|user:${username}` : '');
    if (logCache.has(key)) return logCache.get(key);

    let result;
    if (username) {
      const isUserId = isIdInput(username);
      const userPathType = isUserId ? 'userid' : 'user';
      const userParam = isUserId ? extractId(username) : username;

      const monthKey = `${host}|${channelPathType}|${channelParam}|${userPathType}|${userParam}|${year}-${month}`;
      let monthResult;
      if (logCache.has(monthKey)) {
        monthResult = logCache.get(monthKey);
      } else {
        monthResult = await fetchUserMonthResult(host, channelPathType, channelParam, userPathType, userParam, year, month, abortSignal);
        if (monthResult.status !== 'error') logCache.set(monthKey, monthResult);
      }

      if (monthResult.status === 'error' || monthResult.status === 'empty') {
        result = { status: monthResult.status, raw: '', lines: [], message: monthResult.message };
      } else {
        const filteredLines = filterLinesByDay(monthResult.lines, year, month, day);
        result = filteredLines.length
          ? { status: 'ok', raw: '', lines: filteredLines }
          : { status: 'empty', raw: '', lines: [] };
        if (result.status === 'ok' && monthResult._cached) { result._cached = true; result._host = monthResult._host; }
      }
    } else {
      const saveable = dayFinished(year, month, day);
      const pkey = `d2|${channelPathType}|${channelParam}|${year}-${month}-${day}`;
      if (saveable) {
        const hit = await logStore.get(pkey);
        if (hit) {
          result = { status: 'ok', raw: '', lines: window.omniChat.unpack(hit.lines), _cached: true, _host: hit.host };
          logCache.set(key, result);
          return result;
        }
      }
      const url = `https://${host}/${channelPathType}/${encodeURIComponent(channelParam)}/${year}/${month}/${day}`;
      const res = await fetchLog(url, abortSignal);
      noteServerDate(res);
      notePressure(host, res.status);
      if (res.status === 404) {
        result = { status: 'empty', raw: '', lines: [] };
      } else if (!res.ok) {
        result = { status: 'error', raw: '', lines: [], message: `HTTP ${res.status}` };
      } else {
        const lines = await window.omniChat.read(res);
        result = lines.length ? { status: 'ok', raw: '', lines } : { status: 'empty', raw: '', lines: [] };
      }
      if (result.status === 'ok' && saveable && dayFinished(year, month, day)) logStore.set(pkey, cacheChannelKey(channelPathType, channelParam), host, window.omniChat.pack(result.lines));
    }

    if (result.status === 'ok' || (username && result.status === 'empty')) logCache.set(key, result);
    return result;
  }

  async function fetchUserMonth(host, channel, username, year, month, abortSignal) {
    const isChannelId = isIdInput(channel);
    const channelPathType = isChannelId ? 'channelid' : 'channel';
    const channelParam = isChannelId ? extractId(channel) : channel;

    const isUserId = isIdInput(username);
    const userPathType = isUserId ? 'userid' : 'user';
    const userParam = isUserId ? extractId(username) : username;

    const key = `${host}|${channelPathType}|${channelParam}|${userPathType}|${userParam}|${year}-${month}`;
    if (logCache.has(key)) return logCache.get(key);

    const result = await fetchUserMonthResult(host, channelPathType, channelParam, userPathType, userParam, year, month, abortSignal);
    if (result.status !== 'error') logCache.set(key, result);
    return result;
  }

  async function fetchUserMonthResult(host, channelPathType, channelParam, userPathType, userParam, year, month, abortSignal) {
    const saveable = monthFinished(year, month);
    const pkey = `u2|${channelPathType}|${channelParam}|${userPathType}|${userParam}|${year}-${month}`;
    if (saveable) {
      const hit = await logStore.get(pkey);
      if (hit) return { status: 'ok', raw: '', lines: window.omniChat.unpack(hit.lines), _cached: true, _host: hit.host };
    }
    const url = `https://${host}/${channelPathType}/${encodeURIComponent(channelParam)}/${userPathType}/${encodeURIComponent(userParam)}/${year}/${month}`;
    const res = await fetchLog(url, abortSignal);
    noteServerDate(res);
    notePressure(host, res.status);
    let result;
    if (res.status === 404) {
      result = { status: 'empty', raw: '', lines: [] };
    } else if (!res.ok) {
      result = { status: 'error', raw: '', lines: [], message: `HTTP ${res.status}` };
    } else {
      const lines = await window.omniChat.read(res);
      result = lines.length ? { status: 'ok', raw: '', lines } : { status: 'empty', raw: '', lines: [] };
    }
    if (result.status === 'ok' && saveable && monthFinished(year, month)) logStore.set(pkey, cacheChannelKey(channelPathType, channelParam), host, window.omniChat.pack(result.lines));
    return result;
  }

  function indexFromAvailability(rec) {
    const sorted = Array.from(rec.days).sort((a, b) => a - b);
    const days = sorted.map(k => ({ year: Math.floor(k / 10000), month: Math.floor(k / 100) % 100, day: k % 100 }));
    const last = sorted[sorted.length - 1];
    const t = getUTCToday();
    const todayMs = Date.UTC(t.year, t.month - 1, t.day);
    const lastMs = Date.UTC(Math.floor(last / 10000), Math.floor(last / 100) % 100 - 1, last % 100);
    for (let ms = Math.max(lastMs + 86400000, todayMs - 2 * 86400000); ms <= todayMs; ms += 86400000) {
      const dt = new Date(ms);
      days.push({ year: dt.getUTCFullYear(), month: dt.getUTCMonth() + 1, day: dt.getUTCDate() });
    }
    return days;
  }

  async function getChannelIndex(host, channel, abortSignal) {
    const key = `${host}|${channel}|index`;
    if (logCache.has(key)) return logCache.get(key);
    const rec = await fetchAvailability(host, channel, '');
    if (rec) return rec.state === 'ok' && rec.hasDays ? indexFromAvailability(rec) : null;
    if (isIdInput(channel)) return null;
    try {
      const url = `https://${host}/channel/${encodeURIComponent(channel)}/index`;
      const res = await fetchWithTimeout(url, 5000, abortSignal);
      if (!res.ok) return null;
      const data = await res.json();
      let days = [];
      if (Array.isArray(data)) {
        days = data.map(item => {
          let year, month, day;
          if (item.year && item.month && item.day) {
            year = item.year;
            month = item.month;
            day = item.day;
          } else if (item.date) {
            const parts = item.date.split('-').map(Number);
            if (parts.length === 3) {
              [year, month, day] = parts;
            }
          } else if (item.day) {
            year = item.year || item.YEAR || item.y;
            month = item.month || item.MONTH || item.m;
            day = item.day || item.DAY || item.d;
          }
          if (year && month && day) return { year: Number(year), month: Number(month), day: Number(day) };
          return null;
        }).filter(d => d !== null);
      } else if (data && typeof data === 'object') {
        for (const k of ['days', 'logs', 'items', 'data']) {
          if (Array.isArray(data[k])) {
            days = data[k].map(item => {
              let year, month, day;
              if (item.year && item.month && item.day) {
                year = item.year;
                month = item.month;
                day = item.day;
              } else if (item.date) {
                const parts = item.date.split('-').map(Number);
                if (parts.length === 3) {
                  [year, month, day] = parts;
                }
              } else if (item.day) {
                year = item.year || item.YEAR || item.y;
                month = item.month || item.MONTH || item.m;
                day = item.day || item.DAY || item.d;
              }
              if (year && month && day) return { year: Number(year), month: Number(month), day: Number(day) };
              return null;
            }).filter(d => d !== null);
            break;
          }
        }
      }
      if (days.length) {
        const seen = new Set();
        const unique = days.filter(d => {
          const key = `${d.year}-${d.month}-${d.day}`;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
        unique.sort((a, b) => a.year - b.year || a.month - b.month || a.day - b.day);
        logCache.set(key, unique);
        return unique;
      }
      return null;
    } catch (_) {
      return null;
    }
  }

  function filterIndexByPeriod(index, view, year, month, day) {
    const t = getUTCToday();
    const todayMidnight = utcMidnight(t.year, t.month, t.day);
    let filtered = index.filter(d => {
      const dt = utcMidnight(d.year, d.month, d.day);
      if (dt > todayMidnight) return false;
      if (view === 'day') {
        return d.year === year && d.month === month && d.day === day;
      } else if (view === 'month') {
        return d.year === year && d.month === month;
      } else if (view === 'year') {
        return d.year === year;
      }
      return true;
    });
    filtered.sort((a, b) => a.year - b.year || a.month - b.month || a.day - b.day);
    return filtered;
  }

  const PROG_MIN = 400;
  const PROG_FIRST = 150;
  const PROG_STEP = 1000;

  const matchCache = new WeakMap();

  function matchIndexes(lines, q) {
    const hit = matchCache.get(lines);
    if (hit && hit.q === q) return hit.idx;
    const src = hit && hit.q && q.includes(hit.q) ? hit.idx : null;
    const idx = [];
    if (src) {
      for (let k = 0; k < src.length; k++) {
        if (window.omniChat.matches(lines, src[k], q)) idx.push(src[k]);
      }
    } else {
      for (let i = 0; i < lines.length; i++) {
        if (window.omniChat.matches(lines, i, q)) idx.push(i);
      }
    }
    matchCache.set(lines, { q, idx });
    return idx;
  }

  function fillPre(pre, container, total, rowAt) {
    const html = (from, to) => {
      let out = '';
      for (let k = from; k < to; k++) out += rowAt(k);
      return out;
    };
    if (total <= PROG_MIN || typeof IntersectionObserver === 'undefined') {
      pre.innerHTML = html(0, total);
      container.appendChild(pre);
      return;
    }
    const piece = (from, to) => {
      const span = document.createElement('span');
      span.className = 'log-chunk';
      span.innerHTML = html(from, to);
      pre.appendChild(span);
    };
    let pos = PROG_FIRST;
    piece(0, pos);
    container.appendChild(pre);
    const sentinel = document.createElement('div');
    sentinel.className = 'log-more';
    sentinel.setAttribute('aria-hidden', 'true');
    container.appendChild(sentinel);
    let raf = 0;
    let attached = false;
    const io = new IntersectionObserver((entries) => {
      if (!sentinel.isConnected) {
        if (attached) io.disconnect();
        return;
      }
      attached = true;
      if (entries[entries.length - 1].isIntersecting && !raf) raf = requestAnimationFrame(step);
    });
    function step() {
      raf = 0;
      if (!sentinel.isConnected) return;
      const to = Math.min(pos + PROG_STEP, total);
      piece(pos, to);
      pos = to;
      if (pos >= total) {
        io.disconnect();
        sentinel.remove();
        return;
      }
      io.unobserve(sentinel);
      io.observe(sentinel);
    }
    io.observe(sentinel);
  }

  function renderDayBody(container, lines, filterQuery) {
    const pre = document.createElement('pre');
    pre.className = 'log-lines';
    const rev = reverseOrder;
    if (!filterQuery) {
      const n = lines.length;
      fillPre(pre, container, n, k => window.omniChat.row(lines, rev ? n - 1 - k : k, null));
      return n;
    }
    const q = filterQuery.toLowerCase();
    const idx = matchIndexes(lines, q);
    if (idx.length) {
      const escQ = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp(escQ, 'ig');
      fillPre(pre, container, idx.length, k => window.omniChat.row(lines, idx[rev ? idx.length - 1 - k : k], re));
    } else {
      container.appendChild(pre);
    }
    return idx.length;
  }

  function buildSkeletonBlock(item, collapsedMode) {
    const el = document.createElement('div');
    el.className = 'day-block';

    const header = document.createElement('div');
    header.className = 'day-header';

    const left = document.createElement('span');
    left.className = 'day-header-left';
    let chevronEl = null;
    if (collapsedMode) {
      chevronEl = document.createElement('span');
      chevronEl.className = 'chevron';
      chevronEl.textContent = '\u25B8';
      chevronEl.style.visibility = 'hidden';
      left.appendChild(chevronEl);
    }
    const dateSpan = document.createElement('span');
    dateSpan.innerHTML = `<span class="date">${labelForItem(item)}</span>`;
    left.appendChild(dateSpan);
    const isDayItem = item.day !== null && item.day !== undefined;
    if (isDayItem || currentUserMode) left.appendChild(createRowMenuBtn(item, !isDayItem || collapsedMode || shownView !== 'day'));
    else left.appendChild(createRowLinkBtn(item));
    if (splitKey !== null && itemKey(item) === splitKey) header.classList.add('split-active');

    const right = document.createElement('span');
    right.className = 'meta';
    right.textContent = '...';

    header.appendChild(left);
    header.appendChild(right);
    el.appendChild(header);

    const bodyEl = document.createElement('div');
    if (collapsedMode) bodyEl.style.display = 'none';
    el.appendChild(bodyEl);

    return { el, header, headerRight: right, bodyEl, chevronEl, dateEl: dateSpan, expandableOk: false, expanded: false, rendered: false };
  }

  function makeRowToggle(el, open) {
    el.classList.add('row-toggle');
    el.tabIndex = 0;
    el.setAttribute('role', 'button');
    el.setAttribute('aria-expanded', String(open));
  }

  document.addEventListener('focusin', e => {
    const t = e.target;
    if (t.matches('.row-toggle, .brand-wrap') && !t.matches(':focus-visible')) t.blur();
  });

  main.addEventListener('keydown', e => {
    if ((e.key !== 'Enter' && e.key !== ' ') || !e.target.classList.contains('row-toggle')) return;
    e.preventDefault();
    if (!e.repeat) e.target.click();
  });

  function setDayOpen(slot, idx, open) {
    slot.expanded = open;
    slot.dateEl.setAttribute('aria-expanded', String(open));
    if (slot.chevronEl) {
      slot.chevronEl.classList.toggle('expanded', open);
    }
    if (open && !slot.rendered) {
      const result = dayResults[idx];
      if (result && result.status === 'ok') renderDayBody(slot.bodyEl, result.lines, '');
      slot.rendered = true;
    }
    slot.bodyEl.style.display = open ? '' : 'none';
  }

  function attachCollapseHandler(slot, idx) {
    slot.header.addEventListener('click', () => {
      if (!slot.expandableOk) return;
      setDayOpen(slot, idx, !slot.expanded);
      if (slot.expanded) openDayKeys.add(itemKey(dateList[idx]));
      else openDayKeys.delete(itemKey(dateList[idx]));
    });
  }

  function fillSlotCollapsed(slot, result) {
    slot.headerRight.className = 'meta ' + (result.status === 'ok' ? 'ok' : result.status === 'empty' ? 'empty' : 'error');
    slot.headerRight.textContent = result.status === 'ok' ? plural(result.lines.length, 'line')
                                  : result.status === 'empty' ? 'no logs'
                                  : (result.message || 'error');
    if (result.status === 'ok') {
      slot.expandableOk = true;
      slot.header.classList.add('expandable');
      if (slot.chevronEl) {
        slot.chevronEl.style.visibility = 'visible';
        makeRowToggle(slot.dateEl, slot.expanded);
      }
    } else {
      slot.bodyEl.innerHTML = '';
      const note = document.createElement('div');
      note.className = result.status === 'empty' ? 'day-empty-note' : 'day-error-note';
      note.textContent = result.status === 'empty' ? 'No logs recorded for this period.' : `Could not load this item (${result.message || 'unknown error'}).`;
      slot.bodyEl.appendChild(note);
    }
  }

  function fillSlotExpanded(slot, result, filterQuery) {
    slot.result = result;
    if (!result || result.status !== 'ok') {
      slot.headerRight.className = 'meta';
      slot.headerRight.textContent = 'loading...';
      slot.bodyEl.innerHTML = '';
      const loading = document.createElement('div');
      loading.className = 'day-empty-note';
      loading.textContent = 'Loading...';
      slot.bodyEl.appendChild(loading);
      return;
    }

    slot.headerRight.className = 'meta ' + (result.status === 'ok' ? 'ok' : result.status === 'empty' ? 'empty' : 'error');
    slot.headerRight.textContent = result.status === 'ok' ? plural(result.lines.length, 'line')
                                  : result.status === 'empty' ? 'no logs'
                                  : (result.message || 'error');
    slot.bodyEl.innerHTML = '';
    let visibleCount = 0;
    if (result.status === 'ok') {
      visibleCount = renderDayBody(slot.bodyEl, result.lines, filterQuery);
    } else if (result.status === 'empty') {
      const note = document.createElement('div');
      note.className = 'day-empty-note';
      note.textContent = 'No logs recorded for this period.';
      slot.bodyEl.appendChild(note);
    } else {
      const note = document.createElement('div');
      note.className = 'day-error-note';
      note.textContent = `Could not load this item (${result.message || 'unknown error'}).`;
      slot.bodyEl.appendChild(note);
    }
    if (filterQuery && (result.status !== 'ok' || visibleCount === 0)) {
      slot.el.style.display = 'none';
    } else {
      slot.el.style.display = '';
    }
  }

  function buildMonthDividerStatic(year, month) {
    const mh = document.createElement('div');
    mh.className = 'month-divider';
    mh.textContent = `${MONTHS[month - 1]} ${year}`;
    return mh;
  }

  function buildMonthGroupsFromList(list) {
    const groups = [];
    let cur = null;
    list.forEach((item, i) => {
      const key = `${item.year}-${item.month}`;
      if (!cur || cur.key !== key) { cur = { key, year: item.year, month: item.month, indices: [] }; groups.push(cur); }
      cur.indices.push(i);
    });
    return groups;
  }

  function buildDayRowsInto(container, indices) {
    const rowIndices = indices.filter(i => dayResults[i] && (dayResults[i].status === 'ok' || showsMissing(dayResults[i])));
    const order = reverseOrder ? rowIndices.slice().reverse() : rowIndices;
    const kept = new Set(order.map(i => slotEls[i] && slotEls[i].el));
    Array.from(container.children).forEach(el => { if (!kept.has(el)) el.remove(); });
    let next = container.firstChild;
    order.forEach(i => {
      if (slotEls[i] && slotEls[i].el.parentNode === container) {
        next = slotEls[i].el.nextSibling;
        return;
      }
      const slot = buildSkeletonBlock(dateList[i], true);
      attachCollapseHandler(slot, i);
      slotEls[i] = slot;
      container.insertBefore(slot.el, next);
      if (showsMissing(dayResults[i])) markSlotMissing(slot);
      else if (dayResults[i]) fillSlotCollapsed(slot, dayResults[i]);
      if (slot.expandableOk && openDayKeys.has(itemKey(dateList[i]))) setDayOpen(slot, i, true);
    });
  }

  function rebuildMonthBody(gi) {
    const group = monthGroups[gi];
    if (!group || !group.expanded) return;
    const container = group.bodyContainer;
    const indices = group.indices;

    const isUserYear = currentUserMode && shownView === 'year' && indices.length === 1 && dateList[indices[0]] && dateList[indices[0]].day === null;

    if (isUserYear) {
      const idx = indices[0];
      const result = dayResults[idx];
      if (showsMissing(result)) return;
      if (result && result === group.renderedResult) return;
      group.renderedResult = result;
      container.innerHTML = '';
      if (result && result.status === 'ok' && result.lines && result.lines.length) {
        renderDayBody(container, result.lines, '');
        group.headerRight.textContent = plural(result.lines.length, 'line');
      } else if (result && result.status === 'empty') {
        container.innerHTML = `<div class="day-empty-note">No logs recorded for this period.</div>`;
        group.headerRight.textContent = '0 lines';
      } else if (!result) {
        container.innerHTML = `<div class="day-empty-note">Loading...</div>`;
        group.headerRight.textContent = 'loading...';
      } else {
        container.innerHTML = `<div class="day-error-note">Could not load logs.</div>`;
        group.headerRight.textContent = 'error';
      }
      return;
    }

    const hasRows = indices.some(i => dayResults[i] && (dayResults[i].status === 'ok' || showsMissing(dayResults[i])));
    if (!hasRows) {
      const pending = indices.some(i => !dayResults[i]);
      container.innerHTML = `<div class="day-empty-note" style="padding: 10px 20px;">${pending ? 'Loading...' : 'No logs recorded for this period.'}</div>`;
    } else {
      buildDayRowsInto(container, indices);
    }
    updateGroupHeader(gi);
  }

  function buildMonthGroupBox(g, expandByDefault = false) {
    const el = document.createElement('div');
    el.className = expandByDefault ? 'month-box' : 'month-box closed';

    const header = document.createElement('div');
    header.className = 'month-box-header';

    const left = document.createElement('span');
    left.className = 'month-box-left';
    const chevron = document.createElement('span');
    chevron.className = expandByDefault ? 'chevron expanded' : 'chevron';
    chevron.textContent = '\u25B8';
    const title = document.createElement('span');
    title.textContent = `${MONTHS[g.month - 1]} ${g.year}`;
    makeRowToggle(title, expandByDefault);
    left.appendChild(chevron);
    left.appendChild(title);
    const monthItem = { year: g.year, month: g.month, day: null };
    left.appendChild(currentUserMode ? createRowMenuBtn(monthItem, true) : createRowLinkBtn(monthItem));
    if (currentUserMode && splitKey !== null && itemKey(monthItem) === splitKey) header.classList.add('split-active');

    const right = document.createElement('span');
    right.className = 'month-box-meta';
    right.textContent = 'loading...';

    header.appendChild(left);
    header.appendChild(right);
    el.appendChild(header);

    const bodyContainer = document.createElement('div');
    bodyContainer.className = 'month-box-body';
    bodyContainer.style.display = expandByDefault ? 'block' : 'none';
    el.appendChild(bodyContainer);

    const state = { 
      key: g.key,
      el, 
      headerRight: right, 
      chevronEl: chevron, 
      bodyContainer, 
      indices: g.indices, 
      expanded: expandByDefault, 
      builtRows: false 
    };

    header.addEventListener('click', () => {
      if (el.classList.contains('missing')) return;
      state.expanded = !state.expanded;
      el.classList.toggle('closed', !state.expanded);
      openMonthState.set(state.key, state.expanded);
      title.setAttribute('aria-expanded', String(state.expanded));
      state.chevronEl.classList.toggle('expanded', state.expanded);
      bodyContainer.style.display = state.expanded ? '' : 'none';
      if (state.expanded) {
        rebuildMonthBody(monthGroups.indexOf(state));
      }
    });

    return state;
  }

  function updateGroupHeader(gi) {
    const group = monthGroups[gi];
    if (!group) return;
    const indices = group.indices;

    const isUserYear = currentUserMode && shownView === 'year' && indices.length === 1 && dateList[indices[0]] && dateList[indices[0]].day === null;
    if (isUserYear) {
      const idx = indices[0];
      const r = dayResults[idx];
      if (showsMissing(r)) {
        markGroupMissing(group);
      } else if (r) {
        group.headerRight.textContent = r.status === 'ok' ? plural(r.lines.length, 'line') : r.status === 'empty' ? '0 lines' : 'error';
      } else {
        group.headerRight.textContent = 'loading...';
      }
      return;
    }

    let doneCount = 0, okCount = 0, lineTotal = 0;
    indices.forEach(i => {
      const r = dayResults[i];
      if (r) { doneCount++; if (r.status === 'ok') { okCount++; lineTotal += r.lines.length; } }
    });
    const allDone = doneCount === indices.length;
    const stopped = indices.some(i => dayResults[i] && dayResults[i].status === 'skipped');
    group.headerRight.textContent = !allDone
      ? `loading... ${doneCount}/${indices.length}`
      : stopped
      ? `${plural(okCount, 'day')} loaded, ${plural(lineTotal, 'line')}`
      : `${okCount}/${indices.length} days, ${plural(lineTotal, 'line')}`;
    const missing = indices.filter(i => showsMissing(dayResults[i])).length;
    if (missing) {
      const mark = document.createElement('span');
      mark.className = 'month-miss';
      mark.innerHTML = `${ICON_MISS}${fmtNum(missing)} missing`;
      group.headerRight.prepend(mark);
    }
  }

  function keepsYearMonth(indices) {
    return indices.some(i => {
      const r = dayResults[i];
      return !!r && (r.status === 'ok' || showsMissing(r) || (currentUserMode && r.status === 'error'));
    });
  }

  function finishRender() {
    if (filterInput.value.trim()) { renderMain(); return; }
    if (shownView === 'day' || (currentUserMode && shownView === 'month')) {
      slotEls.forEach((slot, i) => { if (slot && slot.result !== dayResults[i]) fillSlotExpanded(slot, dayResults[i], ''); });
      return;
    }
    if (shownView === 'year') {
      idxToGroup.fill(-1);
      monthGroups = monthGroups.filter(group => {
        const keep = keepsYearMonth(group.indices);
        if (!keep) group.el.remove();
        return keep;
      });
      monthGroups.forEach((group, gi) => group.indices.forEach(i => idxToGroup[i] = gi));
    }
    monthGroups.forEach((_, gi) => {
      updateGroupHeader(gi);
      rebuildMonthBody(gi);
    });
  }

  function renderMain() {
    refreshSplit();
    main.innerHTML = '';
    slotEls = new Array(dateList.length).fill(null);
    monthGroups = [];
    idxToGroup = new Array(dateList.length).fill(-1);
    const q = filterInput.value.trim();

    const flatMode = shownView === 'day' || (currentUserMode && shownView === 'month') || q;

    if (flatMode) {
      let indicesToRender = [];
      if (q) {
        const queryLower = q.toLowerCase();
        indicesToRender = dateList.map((_, i) => i).filter(i => {
          const r = dayResults[i];
          if (!r || r.status !== 'ok') return false;
          return matchIndexes(r.lines, queryLower).length > 0;
        });
        if (indicesToRender.length === 0) {
          main.innerHTML = `<div class="empty-state">No logs match your filter.</div>`;
          setFooterDone('No logs match your filter.', true);
          return;
        }
      } else {
        indicesToRender = dateList.map((_, i) => i);
      }

      if (reverseOrder) indicesToRender.reverse();

      if (shownView === 'year' && !currentUserMode && q) {
        const monthMap = new Map();
        for (const i of indicesToRender) {
          const item = dateList[i];
          const key = `${item.year}-${item.month}`;
          if (!monthMap.has(key)) {
            monthMap.set(key, { year: item.year, month: item.month, indices: [] });
          }
          monthMap.get(key).indices.push(i);
        }
        const sortedMonths = Array.from(monthMap.values()).sort((a, b) => {
          if (a.year !== b.year) return a.year - b.year;
          return a.month - b.month;
        });
        if (reverseOrder) sortedMonths.reverse();

        for (const month of sortedMonths) {
          main.appendChild(buildMonthDividerStatic(month.year, month.month));
          for (const i of month.indices) {
            const slot = buildSkeletonBlock(dateList[i], false);
            slotEls[i] = slot;
            main.appendChild(slot.el);
            fillSlotExpanded(slot, dayResults[i] || null, q);
          }
        }
      } else {
        for (const i of indicesToRender) {
          const slot = buildSkeletonBlock(dateList[i], false);
          slotEls[i] = slot;
          main.appendChild(slot.el);
          fillSlotExpanded(slot, dayResults[i] || null, q);
        }
      }
      return;
    }

    const groupsRaw = buildMonthGroupsFromList(dateList);

    let groupsToShow = groupsRaw;
    if (shownView === 'year') {
      const allLoaded = dayResults.every(r => r !== null);
      if (allLoaded) {
        groupsToShow = groupsRaw.filter(g => keepsYearMonth(g.indices));
        if (groupsToShow.length === 0 && groupsRaw.length > 0) {
          main.innerHTML = `<div class="empty-state">No logs found for this year.</div>`;
          setFooterDone('No logs found for this year.');
          return;
        }
      } else {
        groupsToShow = groupsRaw;
      }
    }

    groupsToShow.forEach((g, gi) => g.indices.forEach(i => idxToGroup[i] = gi));
    monthGroups = new Array(groupsToShow.length);

    const expandDefault = (shownView === 'month' && !currentUserMode);

    const displayOrderGroups = reverseOrder ? groupsToShow.slice().reverse() : groupsToShow;
    displayOrderGroups.forEach(g => {
      const gi = groupsToShow.indexOf(g);
      const open = openMonthState.has(g.key) ? openMonthState.get(g.key) : expandDefault;
      const state = buildMonthGroupBox(g, open);
      monthGroups[gi] = state;
      main.appendChild(state.el);
      if (open) {
        setTimeout(() => {
          if (state.expanded) {
            rebuildMonthBody(gi);
          }
        }, 0);
      }
    });

    groupsToShow.forEach((_, gi) => updateGroupHeader(gi));
  }

  let filterDebounceTimer = null;

  filterInput.addEventListener('input', () => {
    clearTimeout(filterDebounceTimer);
    filterDebounceTimer = setTimeout(() => {
      const q = filterInput.value.trim();
      if (confirmOverlay.classList.contains('visible')) {
        confirmOverlay.classList.remove('visible');
        pendingFilterQuery = null;
      }
      if (!dateList.length) {
        if (q) {
          setFooterDone('No logs loaded. Load some logs first, then use the filter.');
        } else {
          updateFooterAfterRender();
        }
        return;
      }

      if (!q) {
        currentFilterQuery = '';
        renderMain();
        updateFooterAfterRender();
        return;
      }

      let loadedDays = 0;
      let matchCount = 0;
      const queryLower = q.toLowerCase();
      const results = dayResults;
      for (let i = 0; i < results.length; i++) {
        const r = results[i];
        if (r && r.status === 'ok' && r.lines && r.lines.length) {
          loadedDays++;
          matchCount += matchIndexes(r.lines, queryLower).length;
        }
      }

      if (loadedDays === 0) {
        renderMain();
        setFooterDone('No logs loaded. Load some logs first, then use the filter.');
        return;
      }

      if (matchCount > 75000) {
        matchCountSpan.textContent = fmtNum(matchCount);
        pendingFilterQuery = q;
        confirmOverlay.classList.add('visible');
        return;
      }

      applyFilter(q, matchCount);
    }, 300);
  });

  function applyFilter(query, matchCount) {
    if (currentFilterQuery !== query) {
      currentFilterQuery = query;
      renderMain();
    }
    const loadedDays = dayResults.filter(r => r && r.status === 'ok').length;
    if (matchCount === undefined) {
      matchCount = 0;
      const q = query.toLowerCase();
      for (const r of dayResults) {
        if (r && r.status === 'ok' && r.lines) matchCount += matchIndexes(r.lines, q).length;
      }
    }
    const unit = dateList.some(d => d && d.day) ? 'day' : 'month';
    setFooterDone(`${currentChannel}: ${plural(loadedDays, unit)} loaded, ${plural(matchCount, 'line')} ${matchCount === 1 ? 'matches' : 'match'} the filter "${query}".`, true, {
      short: `${fmtNum(matchCount)} matching ${matchCount === 1 ? 'line' : 'lines'}`,
      title: 'Filter results',
      rows: [['Channel', currentChannel], ['Filter', query], [unit === 'day' ? 'Days loaded' : 'Months loaded', fmtNum(loadedDays)], ['Matching lines', fmtNum(matchCount)]]
    });
  }

  function returnFocusToFilter(e) {
    if (e.detail === 0 && confirmOverlay.contains(document.activeElement)) filterInput.focus();
  }

  document.addEventListener('keydown', e => {
    if (!confirmOverlay.classList.contains('visible')) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      confirmCancelBtn.click();
      filterInput.focus();
    } else if (e.key === 'Tab' && !confirmOverlay.contains(e.target)) {
      e.preventDefault();
      confirmCancelBtn.focus();
    }
  });

  confirmOkBtn.addEventListener('click', e => {
    returnFocusToFilter(e);
    confirmOverlay.classList.remove('visible');
    if (pendingFilterQuery) {
      const q = pendingFilterQuery;
      pendingFilterQuery = null;
      applyFilter(q);
    }
  });

  confirmCancelBtn.addEventListener('click', e => {
    returnFocusToFilter(e);
    confirmOverlay.classList.remove('visible');
    pendingFilterQuery = null;
    filterInput.value = '';
    currentFilterQuery = '';
    renderMain();
    updateFooterAfterRender();
    setFooterDone('Filter cancelled.', true);
  });

  confirmOverlay.addEventListener('click', (e) => {
    if (e.target === confirmOverlay) {
      confirmCancelBtn.click();
    }
  });

  function updateFooterAfterRender() {
    if (!dateList.length || !lastSummary) {
      setFooterDone('No logs loaded yet.');
      return;
    }
    setFooterDone(lastSummary.text, true, lastSummary.info);
  }

  function cancelSearch() {
    if (!loading) return;
    cancelRequested = true;
    if (activeAbortController) {
      activeAbortController.abort();
      activeAbortController = null;
    }
    cancelBtn.disabled = true;
    cancelBtn.textContent = 'Cancelling...';
    setLoadButtonLoading(false);
  }

  cancelBtn.addEventListener('click', cancelSearch);

  function clearResults() {
    dateList = [];
    dayResults = [];
    slotEls = [];
    monthGroups = [];
    idxToGroup = [];
    lastSummary = null;
    openMonthState.clear();
    openDayKeys.clear();
    filterInput.disabled = true;
  }

  function dateProblem() {
    const invalid = ['Pick a valid date first.', 'No valid date selected.'];
    const spec = currentPeriodSpec();
    if (!spec || (spec.view !== 'day' && !/^\d{4}$/.test(yearInput.value)) || (spec.view === 'month' && !spec.m)) return invalid;
    if (spec.y < 2011) return ['Twitch started in 2011, so there are no logs from before then.', 'No logs before 2011.'];
    const today = getUTCToday();
    const start = utcMidnight(spec.y, spec.m || 1, spec.d || 1);
    if (start <= utcMidnight(today.year, today.month, today.day)) return null;
    return ['That date is in the future. Logs use UTC dates.', 'No logs for future dates.'];
  }

  function markShown(channel, user) {
    window.omniShown = { channel, user, view: currentView, day: dayInput.value, month: monthSelect.value, year: yearInput.value };
  }

  async function loadRange() {
    const rawInput = channelInput.value.trim();
    const rawChannel = rawInput.replace(/^@/, '');
    if (!rawChannel) { channelInput.focus(); return; }

    logCache.clear();
    clearTimeout(filterDebounceTimer);
    filterInput.value = '';
    pendingFilterQuery = null;
    currentFilterQuery = '';
    confirmOverlay.classList.remove('visible');
    closeSplit();
    closeRowMenu();
    closeBgMenu();

    const request = ++searchRequest;
    const keepOpen = retryKeepsOpen;
    retryKeepsOpen = false;
    const typedUser = usernameInput.value.trim();
    if (!loading) {
      statusBar.classList.remove('visible');
      delete statusBar.dataset.result;
    }
    setMissBar(0);

    const problem = dateProblem();
    if (problem) {
      markShown(rawInput, typedUser);
      setLoadButtonLoading(false);
      if (!loading) clearResults();
      showEmptyState(`<div>${problem[0]}</div>`);
      setFooterDone(problem[1]);
      return;
    }

    setLoadButtonLoading(true);
    await instancesReady;
    if (request !== searchRequest) return;

    if (!INSTANCES.length) {
      markShown(rawInput, typedUser);
      setLoadButtonLoading(false);
      if (!loading) clearResults();
      showEmptyState(`<div>${NO_INSTANCES_MESSAGE}</div>`);
      setFooterDone('No instances available.');
      return;
    }

    let isId = false;
    let channelId = null;
    if (isIdInput(rawChannel)) {
      isId = true;
      channelId = extractId(rawChannel);
    }

    let channel = rawChannel;
    if (!isId) {
      channel = channel.replace(/^@/, '').toLowerCase();
    }

    const username = usernameInput.value.trim().replace(/^@/, '');
    const userMode = !!username;
    const manual = !!(manualPick && manualPick.channel === normalizedChannelInput() && manualPick.idx < INSTANCES.length);
    const manualIdx = manual ? manualPick.idx : -1;

    const searchKey = periodSearchKey();
    if (searchKey !== missKey) {
      clearPeriodMisses();
      missKey = searchKey;
    }

    const retrying = failedSearch === searchKey;
    failedSearch = null;

    const searchName = userMode ? `${username} in ${isId ? rawChannel : channel}` : (isId ? rawChannel : channel);
    const couldNotLoad = i => instanceStatuses[i] === 'blocked' && (loadFailed.has(failKey(i)) || checkFailed.has(failKey(i)));
    const showFailed = (failed, answered, hint, minutes) => {
      failedSearch = searchKey;
      statusBar.dataset.result = 'stopped';
      const who = escapeHtml(searchName);
      const why = minutes
        ? `${plural(failed, 'instance')} ${failed === 1 ? 'is' : 'are'} limiting requests, so logs may be missing. Try again in ${plural(minutes, 'minute')}.`
        : `${plural(failed, 'instance')} could not be loaded, so logs may be missing. ${hint || 'Search again to retry.'}`;
      showEmptyState(answered
        ? `<div>No logs found for ${who} on the instances that answered.</div>
           <div style="font-size:11px;max-width:440px;">${why}</div>`
        : `<div>Could not load logs for ${who}.</div>
           <div style="font-size:11px;max-width:440px;">${minutes
             ? `The instances that may have them are limiting requests. Try again in ${plural(minutes, 'minute')}.`
             : 'Every instance that may have them returned an error or did not answer. Search again to retry.'}</div>`);
      setFooterDone(!answered
        ? `${searchName}: could not load logs${minutes ? ' because of rate limiting' : ''}.`
        : minutes
        ? `${searchName}: no logs found, ${plural(failed, 'instance')} limiting requests.`
        : `${searchName}: no logs found, ${plural(failed, 'instance')} could not be loaded.`);
    };

    loadBtn.disabled = true;
    setLoadButtonLoading(true);
    const endWaitNote = startWaitNote(request);

    if (!isId && !manual) {
      const check = await ensureChecked(channel);
      if (request !== searchRequest) return;
      if (!check) {
        endWaitNote();
        loadBtn.disabled = false;
        setLoadButtonLoading(false);
        return;
      }
      if (!check.ok) {
        endWaitNote();
        markShown(rawInput, typedUser);
        loadBtn.disabled = false;
        setLoadButtonLoading(false);
        if (!loading) clearResults();
        if (check.failed) {
          showFailed(check.failed, INSTANCES.length - check.failed, 'Check the channel name, or search again to retry.');
          filterInput.disabled = true;
          return;
        }
        if (check.unreachable) {
          failedSearch = searchKey;
          statusBar.dataset.result = 'stopped';
          showEmptyState(`<div>Could not reach any instance. Check your connection, then search again.</div>`);
          setFooterDone('Could not reach any instance.');
          filterInput.disabled = true;
          return;
        }
        showEmptyState(`<div data-bad-channel>Fix the channel name before loading. The error is shown under the Channel box.</div>`);
        statusBar.dataset.result = 'none';
        setFooterDone('Channel not found on any instance.');
        filterInput.disabled = true;
        return;
      }
    }

    if (!manual && !isId) {
      await recheckBlocked(channel, retrying);
      if (request !== searchRequest) return;
      if (normalizedChannelInput() !== channel) {
        endWaitNote();
        loadBtn.disabled = false;
        setLoadButtonLoading(false);
        return;
      }
    }

    if (userMode && !manual && !isId) {
      await Promise.race([verifyUserAvailability(), new Promise(resolve => setTimeout(resolve, 1500))]);
      if (request !== searchRequest) return;
    }

    endWaitNote();

    let availableInstances;
    if (manual) {
      availableInstances = [manualIdx];
    } else if (isId) {
      statusBar.dataset.result = 'stopped';
      statusBar.classList.add('visible');
      statusText.textContent = 'Checking instances...';
      progressFill.style.width = '0%';
      progressPct.textContent = '0%';
      availableInstances = (await rankInstancesForId(`id:${channelId}`)).order;
      if (request !== searchRequest) return;
    } else {
      availableInstances = instanceStatuses
        .map((state, idx) => state === 'available' ? idx : -1)
        .filter(idx => idx !== -1);
    }

    if (!manual && availableInstances.length > 1) {
      const calm = availableInstances.filter(idx => !isCooling(INSTANCES[idx].host));
      if (calm.length) availableInstances = calm;
    }

    if (availableInstances.length === 0) {
      markShown(rawInput, typedUser);
      statusBar.classList.remove('visible');
      loadBtn.disabled = false;
      setLoadButtonLoading(false);
      if (!loading) clearResults();
      const down = INSTANCES.filter((_, i) => couldNotLoad(i)).length;
      if (down) {
        showFailed(down, 0);
      } else {
        statusBar.dataset.result = 'none';
        showEmptyState(`<div>No instance has logs for this channel. Check the channel name.</div>`);
        setFooterDone('No instance has this channel.');
      }
      filterInput.disabled = true;
      return;
    }

    if (loading && activeAbortController) {
      activeAbortController.abort();
    }
    const myLoadToken = ++loadToken;

    loading = true;
    cancelRequested = false;
    activeAbortController = new AbortController();
    cancelBtn.style.display = 'inline-block';
    cancelBtn.disabled = false;
    cancelBtn.textContent = 'Cancel';
    setControlsDisabled(true);
    reverseBtn.disabled = true;
    const urlChannel = isId ? rawChannel : channel;
    statusBar.dataset.result = 'stopped';
    statusBar.classList.add('visible');
    statusText.textContent = 'Scanning instances...';
    progressFill.style.width = '0%';
    progressPct.textContent = '0%';
    setFooterLoading(0, 0, 0, urlChannel);

    hasSearched = true;
    searchedChannel = normalizedChannelInput();

    let startIdx;
    if (!manual && !isId) {
      const ranked = availableInstances.filter(idx => !isPeriodMiss(idx));
      if (ranked.length) availableInstances = ranked;
      availableInstances = sortInstancesByRank(availableInstances);
      startIdx = 0;
    } else if (isId && !manual) {
      startIdx = 0;
    } else {
      startIdx = availableInstances.indexOf(selectedInstanceIdx);
      if (startIdx === -1) startIdx = 0;
    }
    const orderedInstances = availableInstances.slice(startIdx).concat(availableInstances.slice(0, startIdx));

    const searchInstances = INSTANCES;

    let success = false;
    let drawn = false;
    let finalInProgressNote = '';
    const skipped = !manual ? INSTANCES.filter((inst, i) => instanceStatuses[i] === 'available' && !orderedInstances.includes(i) && isCooling(inst.host)) : [];
    const cooled = skipped.length;
    const limitedHosts = skipped.map(inst => inst.host);
    let failedInstances = 0;
    let answeredInstances = 0;

    const rangeChecks = new Map();
    const checkRange = (idx, spec) => {
      const checkHost = searchInstances[idx].host;
      if (!rangeChecks.has(checkHost)) rangeChecks.set(checkHost, rangeIsEmpty(checkHost, urlChannel, spec, activeAbortController.signal));
      return rangeChecks.get(checkHost);
    };

    for (const instanceIdx of orderedInstances) {
      if (myLoadToken !== loadToken) return;
      if (cancelRequested) break;

      const instance = searchInstances[instanceIdx];
      const host = instance.host;

      statusText.textContent = `Checking ${instance.label}...`;

      let list, isFuture, label, inProgressNote, invalid;
      let useIndex = false;

      if (!userMode && currentView !== 'day') {
        const index = await getChannelIndex(host, isId ? `id:${channelId}` : urlChannel, activeAbortController ? activeAbortController.signal : undefined);
        if (myLoadToken !== loadToken) return;
        if (cancelRequested) break;
        if (index && !cancelRequested) {
          let year, month, day;
          if (currentView === 'day') {
            const raw = dayInput.value;
            if (raw) {
              const parts = raw.split('-').map(Number);
              if (parts.length === 3) { [year, month, day] = parts; }
            }
          } else if (currentView === 'month') {
            year = parseInt(yearInput.value, 10);
            month = parseInt(monthSelect.value, 10);
          } else {
            year = parseInt(yearInput.value, 10);
          }
          const filtered = filterIndexByPeriod(index, currentView, year, month, day);
          if (filtered.length) {
            list = filtered;
            useIndex = true;
            if (currentView === 'day') {
              label = `${MONTHS[month-1]} ${day}, ${year}`;
            } else if (currentView === 'month') {
              label = `${MONTHS[month-1]} ${year}`;
            } else {
              label = `${year}`;
            }
            inProgressNote = buildDateList(currentView).inProgressNote || '';
            invalid = false;
            isFuture = false;
          }
        }
      }

      if (!useIndex) {
        const result = userMode
          ? buildDateListUserMode(currentView)
          : buildDateList(currentView);
        invalid = result.invalid;
        isFuture = result.isFuture;
        label = result.label;
        inProgressNote = result.inProgressNote || '';
        list = result.list;
        if (invalid || isFuture || list.length === 0) {
          if (invalid) {
            markShown(rawInput, typedUser);
            loadBtn.disabled = false;
            setLoadButtonLoading(false);
            clearResults();
            showEmptyState(`<div>Pick a valid date first.</div>`);
            setFooterDone('No valid date selected.');
            activeAbortController = null;
            cancelBtn.style.display = 'none';
            loading = false;
            setControlsDisabled(false);
            filterInput.disabled = true;
            reverseBtn.disabled = false;
            statusBar.classList.remove('visible');
            return;
          }
          if (isFuture || list.length === 0) {
            continue;
          }
        }
      }

      const extraKeys = new Set();
      if (useIndex && !manual) {
        const spec = currentPeriodSpec();
        const channelKey = normalizedChannelInput();
        const have = new Set(list.map(d => d.year * 10000 + d.month * 100 + d.day));
        const added = [];
        for (const altIdx of orderedInstances.slice(orderedInstances.indexOf(instanceIdx) + 1)) {
          if (!spec) continue;
          const rec = availCache.get(availKey(searchInstances[altIdx].host, channelKey, ''));
          if (!rec || rec.state !== 'ok' || !rec.hasDays) continue;
          for (const k of rec.days) {
            if (have.has(k)) continue;
            have.add(k);
            added.push({ year: Math.floor(k / 10000), month: Math.floor(k / 100) % 100, day: k % 100 });
          }
        }
        if (added.length) {
          const inPeriod = filterIndexByPeriod(added, spec.view, spec.y, spec.m, spec.d);
          if (inPeriod.length) {
            list = list.concat(inPeriod).sort((a, b) => a.year - b.year || a.month - b.month || a.day - b.day);
            inPeriod.forEach(d => extraKeys.add(d.year * 10000 + d.month * 100 + d.day));
          }
        }
      }

      const skipIdx = new Set();
      if (!useIndex && !userMode && currentView !== 'day' && rangeHosts.has(searchInstances[instanceIdx].host)) {
        const spec = currentPeriodSpec();
        const t = getUTCToday();
        const yesterday = Date.UTC(t.year, t.month - 1, t.day - 1);
        const dayPath = isIdInput(urlChannel) ? `channelid|${extractId(urlChannel)}` : `channel|${urlChannel}`;
        await logStore.ready();
        if (myLoadToken !== loadToken) return;
        if (cancelRequested) break;
        const older = [];
        list.forEach((d, i) => {
          if (Date.UTC(d.year, d.month - 1, d.day) < yesterday && !logStore.has(`d2|${dayPath}|${d.year}-${d.month}-${d.day}`)) older.push(i);
        });
        if (spec && older.length) {
          orderedInstances.slice(orderedInstances.indexOf(instanceIdx)).forEach(idx => {
            if (!rangeHosts.has(searchInstances[idx].host)) return;
            const rec = availCache.get(availKey(searchInstances[idx].host, normalizedChannelInput(), ''));
            if (!rec || rec.state !== 'ok' || !periodMatches(rec, spec)) checkRange(idx, spec);
          });
          if (await checkRange(instanceIdx, spec)) older.forEach(i => skipIdx.add(i));
        }
        if (myLoadToken !== loadToken) return;
        if (cancelRequested) break;
      }

      if (instanceIdx !== selectedInstanceIdx) {
        selectInstance(instanceIdx);
        autoSwitchNote.textContent = `Trying ${instance.label}...`;
        autoSwitchNote.style.display = 'block';
      }

      if (myLoadToken !== loadToken) return;

      currentChannel = urlChannel;
      currentUsername = username;
      currentUserMode = userMode;
      dateList = list;
      shownView = currentView;
      markShown(rawInput, typedUser);
      loadedSearch = window.omniShown;
      lastSummary = null;
      dayResults = new Array(list.length).fill(null);
      const extraIdx = new Set(skipIdx);
      if (extraKeys.size) {
        list.forEach((d, i) => {
          if (extraKeys.has(d.year * 10000 + d.month * 100 + d.day)) extraIdx.add(i);
        });
      }
      extraIdx.forEach(i => { dayResults[i] = { status: 'empty', raw: '', lines: [] }; });
      currentLabel = instance.label;
      corsHost.textContent = instance.host;
      corsBanner.classList.remove('visible');

      const total = list.length;
      statusText.textContent = `Loading ${urlChannel} from ${instance.label}`;
      progressFill.style.width = '0%';
      progressPct.textContent = '0%';
      setFooterLoading(0, total, 0, urlChannel);

      if (!drawn && !keepOpen) {
        openMonthState.clear();
        openDayKeys.clear();
      }
      renderMain();
      drawn = true;

      let fatalNetworkError = null;
      let staleList = false;
      const CONCURRENCY = 8;

      const fetchItem = (item, itemHost) => {
        const signal = activeAbortController ? activeAbortController.signal : undefined;
        if (userMode) {
          if (currentView === 'day' && item.day !== null) {
            return fetchDay(itemHost, urlChannel, item.year, item.month, item.day, username, signal);
          }
          return fetchUserMonth(itemHost, urlChannel, username, item.year, item.month, signal);
        }
        return fetchDay(itemHost, urlChannel, item.year, item.month, item.day, null, signal);
      };

      const listedOn = (listHost, item) => {
        if (userMode || !item.day) return false;
        const rec = availCache.get(availKey(listHost, normalizedChannelInput(), ''));
        return !!(rec && rec.state === 'ok' && rec.hasDays && rec.days.has(item.year * 10000 + item.month * 100 + item.day));
      };

      const isTransientStatus = message => {
        if (message === 'empty-listed') return true;
        const m = /^HTTP (\d+)$/.exec(message || '');
        if (!m) return false;
        const code = Number(m[1]);
        return code === 408 || code === 425 || code === 429 || code >= 500;
      };

      const queueOrder = list.map((_, i) => i);
      if (reverseOrder) queueOrder.reverse();
      const fallbackOrder = manual ? [] : orderedInstances.slice(orderedInstances.indexOf(instanceIdx) + 1);
      const BREAKER_ATTEMPTS = 16;

      const runPass = async (passHost, passLabel, queue, doneBase, okBase, isFill, maxRounds, deferThrown, conc = CONCURRENCY) => {
        const position = new Map(queue.map((idx, p) => [idx, p]));
        const lastError = new Map();
        const thrownBy = new Map();
        const breakerAt = isFill ? conc : (manual ? Infinity : BREAKER_ATTEMPTS);
        let completed = 0;
        let okSoFar = 0;
        let attempts = 0;
        let healthy = false;
        let stopped = false;
        let fatal = null;

        const settle = (idx, result) => {
          if (result && result.message === 'empty-listed') {
            staleList = true;
            result = { status: 'empty', raw: '', lines: [] };
          }
          const err = thrownBy.get(idx);
          if (err) {
            if (!fatal) fatal = err;
            if (!isFill && !fatalNetworkError) fatalNetworkError = err;
          }
          if (result && result.status === 'ok') result._src = result._cached ? hostLabel(result._host) : passLabel;
          dayResults[idx] = result;
          if (result.status === 'ok') okSoFar++;
          try {
            updateDisplayForResult(idx, result);
          } catch (renderErr) {
            console.error('OmniLogs: display update failed for item', idx, renderErr);
          }
          completed++;
          const done = doneBase + completed;
          const pct = Math.round((done / total) * 100);
          statusText.textContent = `Loading ${urlChannel} from ${passLabel} (${done} / ${total})`;
          progressPct.textContent = `${pct}%`;
          progressFill.style.width = `${pct}%`;
          setFooterLoading(done, total, okBase + okSoFar, urlChannel);
        };

        const runRound = async (items, lastRound) => {
          const held = [];
          let nextIdx = 0;

          async function worker() {
            while (nextIdx < items.length && !cancelRequested && !stopped) {
              if (!manual && isCooling(passHost)) { stopped = true; break; }
              const idx = items[nextIdx++];
              let result;
              let thrown = null;
              try {
                result = await fetchItem(list[idx], passHost);
              } catch (err) {
                if (err.name === 'AbortError' && cancelRequested) return;
                thrown = err;
                result = { status: 'error', raw: '', lines: [], message: err.name === 'AbortError' ? 'timeout/network error' : 'network/CORS error' };
              }
              if (myLoadToken !== loadToken) return;
              if (cancelRequested) return;
              if (!thrown && result.status === 'empty' && listedOn(passHost, list[idx])) result = { status: 'error', raw: '', lines: [], message: 'empty-listed' };
              attempts++;
              if (thrown) thrownBy.set(idx, thrown);
              else thrownBy.delete(idx);
              if (result.status === 'error') {
                const retryable = thrown ? okSoFar > 0 && !deferThrown : isTransientStatus(result.message);
                if (!lastRound && retryable) {
                  lastError.set(idx, result);
                  held.push(idx);
                } else {
                  settle(idx, result);
                }
              } else {
                healthy = true;
                settle(idx, result);
              }
              if (!healthy && attempts >= breakerAt) stopped = true;
            }
          }

          await Promise.all(Array.from({ length: Math.min(conc, items.length) }, worker));
          return held;
        };

        let items = queue;
        for (let round = 0; round < maxRounds && items.length; round++) {
          if (round > 0) {
            await new Promise(resolve => setTimeout(resolve, 800 * round));
            if (cancelRequested || myLoadToken !== loadToken) break;
          }
          const held = await runRound(items, round === maxRounds - 1);
          if (cancelRequested || myLoadToken !== loadToken) break;
          if (stopped) {
            held.forEach(idx => settle(idx, lastError.get(idx)));
            break;
          }
          items = held.sort((a, b) => position.get(a) - position.get(b));
        }
        return { fatal, ok: okSoFar };
      };

      try {
        const mainQueue = extraIdx.size ? queueOrder.filter(i => !extraIdx.has(i)) : queueOrder;
        await runPass(host, instance.label, mainQueue, skipIdx.size, 0, false, fallbackOrder.length ? 2 : 3, fallbackOrder.length > 0);
      } catch (err) {
        if (err.name === 'AbortError' && cancelRequested) {
        } else {
          console.error('OmniLogs: unexpected error during load', err);
        }
      }

      if (myLoadToken !== loadToken) return;
      if (cancelRequested && !hasLoadedLogs()) break;

      dayResults = dayResults.map(r => r || (cancelRequested
        ? { status: 'skipped', raw: '', lines: [] }
        : { status: 'error', raw: '', lines: [], message: 'did not finish loading' }));

      let okDays = dayResults.filter(r => r.status === 'ok').length;
      let failedDays = dayResults.filter(r => r.status === 'error').length;
      const usedLabels = [instance.label];

      if (!manual && okDays > 0 && !cancelRequested) {
        const canServeItem = (fillIdx, item) => {
          const ch = normalizedChannelInput();
          let rec = availCache.get(availKey(searchInstances[fillIdx].host, ch, ''));
          if (userMode) {
            const userRec = availCache.get(availKey(searchInstances[fillIdx].host, ch, normalizedUserInput()));
            if (userRec) rec = userRec;
          }
          if (!rec) return true;
          if (rec.state !== 'ok') return false;
          if (item.day && rec.hasDays) return rec.days.has(item.year * 10000 + item.month * 100 + item.day);
          return rec.months.has(item.year * 100 + item.month);
        };
        const claimedBy = (fillIdx, item) => {
          const rec = availCache.get(availKey(searchInstances[fillIdx].host, normalizedChannelInput(), userMode ? normalizedUserInput() : ''));
          if (!rec || rec.state !== 'ok') return false;
          if (item.day) return rec.hasDays && rec.days.has(item.year * 10000 + item.month * 100 + item.day);
          return rec.months.has(item.year * 100 + item.month);
        };
        const fillCandidates = fillIdx => queueOrder.filter(i => {
          const r = dayResults[i];
          if (r.status === 'error') return canServeItem(fillIdx, list[i]);
          return r.status === 'empty' && claimedBy(fillIdx, list[i]);
        });
        for (const fillIdx of fallbackOrder) {
          if (myLoadToken !== loadToken) return;
          if (cancelRequested) break;
          const pending = fillCandidates(fillIdx);
          if (!pending.length) continue;
          const fillInstance = searchInstances[fillIdx];
          autoSwitchNote.textContent = pending.some(i => dayResults[i].status === 'error')
            ? `Some logs failed to load, trying ${fillInstance.label} for them...`
            : `Loading more logs from ${fillInstance.label}...`;
          autoSwitchNote.style.display = 'block';
          const pass = await runPass(fillInstance.host, fillInstance.label, pending, total - pending.length, okDays, true, 2, false);
          if (myLoadToken !== loadToken) return;
          if (cancelRequested) break;
          if (pass.ok > 0) {
            loadFailed.delete(failKey(fillIdx));
            usedLabels.push(fillInstance.label);
            loadMiss.delete(fillIdx);
            listMiss.delete(fillIdx);
            setInstanceState(fillIdx, 'available');
            loadOk.add(fillIdx);
            refreshInstanceLed(fillIdx);
          } else if (pass.fatal) {
            markUnreachable(fillIdx);
          }
          okDays = dayResults.filter(r => r.status === 'ok').length;
          failedDays = dayResults.filter(r => r.status === 'error').length;
        }
        if (fallbackOrder.length && !cancelRequested) {
          const left = queueOrder.filter(i => dayResults[i].status === 'error');
          if (left.length) {
            await runPass(host, instance.label, left, total - left.length, okDays, false, 1, false);
            if (myLoadToken !== loadToken) return;
            okDays = dayResults.filter(r => r.status === 'ok').length;
            failedDays = dayResults.filter(r => r.status === 'error').length;
          }
        }
      }

      if (okDays > 0 && !cancelRequested) {
        const needsMore = () => queueOrder.filter(i => dayResults[i].status === 'error');
        const canServeHost = (idx2, item) => {
          const rec = availCache.get(availKey(searchInstances[idx2].host, normalizedChannelInput(), userMode ? normalizedUserInput() : ''));
          if (!rec) return true;
          if (rec.state !== 'ok') return false;
          if (item.day && rec.hasDays) return rec.days.has(item.year * 10000 + item.month * 100 + item.day);
          return rec.months.has(item.year * 100 + item.month);
        };
        const cycle = manual
          ? [instanceIdx]
          : orderedInstances.filter(i => i !== instanceIdx).concat([instanceIdx]);
        for (let round = 0; round < 3; round++) {
          if (myLoadToken !== loadToken) return;
          if (cancelRequested) break;
          const need = needsMore();
          if (!need.length) break;
          let pickedIdx = null;
          for (let k = 0; k < cycle.length; k++) {
            const cand = cycle[(round + k) % cycle.length];
            if (!isCooling(searchInstances[cand].host) && need.some(i => canServeHost(cand, list[i]))) { pickedIdx = cand; break; }
          }
          if (pickedIdx === null) break;
          const pending = need.filter(i => canServeHost(pickedIdx, list[i]));
          const pickedInst = searchInstances[pickedIdx];
          autoSwitchNote.textContent = `Finishing up, ${plural(pending.length, 'day')} left...`;
          autoSwitchNote.style.display = 'block';
          const wait = 900 * (round + 1) + Math.floor(Math.random() * 500);
          await new Promise(resolve => setTimeout(resolve, wait));
          if (myLoadToken !== loadToken) return;
          if (cancelRequested) break;
          const finishPass = await runPass(pickedInst.host, pickedInst.label, pending, total - pending.length, okDays, true, 1, false, 2);
          if (myLoadToken !== loadToken) return;
          if (finishPass.ok > 0 && !usedLabels.includes(pickedInst.label)) usedLabels.push(pickedInst.label);
          okDays = dayResults.filter(r => r.status === 'ok').length;
          failedDays = dayResults.filter(r => r.status === 'error').length;
        }
      }

      okDays = dayResults.filter(r => r.status === 'ok').length;
      failedDays = dayResults.filter(r => r.status === 'error').length;
      const totalLines = dayResults.reduce((sum, r) => r.status === 'ok' ? sum + r.lines.length : sum, 0);

      if (okDays > 0) {
        success = true;
        finalInProgressNote = inProgressNote || '';
        const who = searchName;
        const unit = list.some(d => d && d.day) ? 'day' : 'month';
        {
          const srcCounts = new Map();
          dayResults.forEach(r => { if (r && r.status === 'ok') { const k = r._src || instance.label; srcCounts.set(k, (srcCounts.get(k) || 0) + 1); } });
          const allLabels = usedLabels.slice();
          srcCounts.forEach((n, l) => { if (!allLabels.includes(l)) allLabels.push(l); });
          let srcRows = allLabels.map(l => ({ label: l, n: srcCounts.get(l) || 0 })).filter(r => r.n > 0);
          if (!srcRows.length) srcRows = usedLabels.map(l => ({ label: l, n: 0 }));
          sourcesInfo = { rows: srcRows, unit, saved: dayResults.filter(r => r && r.status === 'ok' && r._cached).length };
        }
        const rows = [['Channel', urlChannel], ...(userMode ? [['User', username]] : []), [`${unit === 'day' ? 'Days' : 'Months'} with logs`, cancelRequested ? `${okDays} loaded` : `${okDays} of ${total}`], ['Lines', fmtNum(totalLines)]];
        const short = `${fmtNum(totalLines)} ${totalLines === 1 ? 'line' : 'lines'}`;
        lastSummary = cancelRequested ? {
          text: `${who}, ${label}: cancelled, showing ${plural(okDays, unit)} with logs, ${plural(totalLines, 'line')}.`,
          info: { short, title: label, rows, failed: '', note: 'Cancelled before it finished. Search again to load the rest.' }
        } : {
          text: `${who}, ${label}: ${okDays}/${plural(total, unit)} with logs, ${plural(totalLines, 'line')} in total.${failedDays ? ` ${plural(failedDays, unit)} could not be loaded from any instance right now and will be retried on your next search.` : ''}${finalInProgressNote}`,
          info: {
            short,
            title: label,
            rows,
            failed: failedDays ? `${plural(failedDays, unit)} could not be loaded from any instance right now and will be retried on your next search.` : '',
            note: finalInProgressNote
          }
        };
        setFooterDone(lastSummary.text, true, lastSummary.info);
        setMissBar(cancelRequested ? 0 : failedDays, unit);
        if (!cancelRequested) statusBar.dataset.result = 'ok';
        loadMiss.delete(instanceIdx);
        listMiss.delete(instanceIdx);
        loadFailed.delete(failKey(instanceIdx));
        setInstanceState(instanceIdx, 'available');
        loadOk.add(instanceIdx);
        refreshInstanceLed(instanceIdx);
        selectInstance(instanceIdx);
        autoSwitchNote.textContent = manual ? `Showing ${instance.label} (selected by you)` : `Using ${usedLabels.join(' + ')} (found logs)`;
        autoSwitchNote.style.display = 'block';
        try {
          history.replaceState(null, '', buildShareUrl());
        } catch (e) {
        }
        loadBtn.disabled = false;
        setLoadButtonLoading(false);
        finishRender();
        loading = false;
        setControlsDisabled(false);
        reverseBtn.disabled = false;
        statusBar.classList.remove('visible');
        cancelBtn.style.display = 'none';
        activeAbortController = null;
        return;
      } else {
        if (fatalNetworkError) markUnreachable(instanceIdx);
        else if (!failedDays) markPeriodMiss(instanceIdx);
        const errors = dayResults.filter(r => r.status === 'error').map(r => r.message);
        const refusal = /^HTTP (?!408|425|429)4\d\d$/;
        const unfinished = 'did not finish loading';
        const answered = staleList || errors.some(m => refusal.test(m));
        if (errors.some(m => m !== unfinished && !refusal.test(m)) || (!answered && errors.includes(unfinished))) {
          failedInstances++;
          if (!manual && isCooling(instance.host)) limitedHosts.push(instance.host);
        } else answeredInstances++;
        if (!manual) {
          autoSwitchNote.textContent = `No logs found on ${instance.label}, trying next...`;
          autoSwitchNote.style.display = 'block';
        }
      }
    }

    const unasked = manual ? 0 : INSTANCES.filter((_, i) => !orderedInstances.includes(i) && couldNotLoad(i)).length;
    const failedTotal = failedInstances + unasked + cooled;
    const answeredTotal = answeredInstances + INSTANCES.filter((_, i) => !orderedInstances.includes(i) && instanceStatuses[i] === 'available' && isPeriodMiss(i)).length;
    if (!cancelRequested && !failedTotal) statusBar.dataset.result = 'none';

    loading = false;
    setControlsDisabled(false);
    reverseBtn.disabled = false;
    statusBar.classList.remove('visible');
    cancelBtn.style.display = 'none';
    activeAbortController = null;
    setLoadButtonLoading(false);
    markShown(rawInput, typedUser);

    if (cancelRequested) {
      showEmptyState(`<div>Search cancelled.</div>`);
      setFooterDone('Cancelled.');
      loadBtn.disabled = false;
      clearResults();
      return;
    }

    autoSwitchNote.style.display = 'none';
    clearResults();
    if (failedTotal) {
      const minutes = limitedHosts.length === failedTotal ? Math.max(1, Math.ceil((Math.min(...limitedHosts.map(h => coolUntil.get(h))) - Date.now()) / 60000)) : 0;
      showFailed(failedTotal, answeredTotal, '', minutes);
      loadBtn.disabled = false;
      filterInput.disabled = true;
      return;
    }
    const manualLabel = manual && searchInstances[manualIdx] ? searchInstances[manualIdx].label : '';
    const msg = manual
      ? `<div>No ${userMode ? 'logs found for user ' + escapeHtml(username) + ' in' : 'chat logs found for'} ${escapeHtml(urlChannel)} on ${escapeHtml(manualLabel)} for the selected period.</div>
         <div style="font-size:11px;max-width:440px;">Try changing the date.</div>`
      : userMode
      ? `<div>No logs found for user ${escapeHtml(username)} in ${escapeHtml(urlChannel)} on any instance for the selected period.</div>
         <div style="font-size:11px;max-width:440px;">They may not have chatted there during this period,
         or none of the instances have data that far back. Try adjusting the date.</div>`
      : `<div>No chat logs found for ${escapeHtml(urlChannel)} on any instance for the selected period.</div>
         <div style="font-size:11px;max-width:440px;">The channel may not have been tracked by any
         instance during this period, or may have opted out of logging. Try a different date.</div>`;
    showEmptyState(msg);
    setFooterDone(manual
      ? `${urlChannel}: no logs found on ${manualLabel}.`
      : userMode
      ? `${username} in ${urlChannel}: no logs found on any instance.`
      : `${urlChannel}: no logs found on any instance.`);
    loadBtn.disabled = false;
    filterInput.disabled = true;
  }

  document.querySelectorAll('.brand-wrap').forEach(wrap => wrap.addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    if (!e.repeat) wrap.click();
  }));

  brandWrap.addEventListener('click', () => {
    if (loading) {
      cancelSearch();
    }
    loadToken++;
    searchRequest++;
    channelCheckToken++;
    inflightCheck = null;
    idCheckToken++;
    window.omniShown = null;
    loadFailed.clear();
    checkFailed.clear();
    recheckMisses.clear();
    clearResults();
    logCache.clear();
    clearTimeout(filterDebounceTimer);
    main.innerHTML = '';
    showEmptyState(welcomeHtml());
    tipRestart();
    setFooterDone('No logs loaded yet.');
    INSTANCES.forEach((_, i) => setInstanceState(i, 'idle'));
    lastCheckedChannel = null;
    lastCheckResult = null;
    manualPick = null;
    hasSearched = false;
    searchedChannel = '';
    loadedSearch = null;
    failedSearch = null;
    delete statusBar.dataset.result;
    updateAutoUi();
    autoSwitchNote.style.display = 'none';
    corsBanner.classList.remove('visible');
    channelInput.value = '';
    usernameInput.value = '';
    filterInput.value = '';
    pendingFilterQuery = null;
    currentFilterQuery = '';
    confirmOverlay.classList.remove('visible');
    setDefaultDates();
    setView('day');
    setReverse(true);
    channelInput.classList.remove('error', 'checking');
    channelError.style.display = 'none';
    cancelBtn.style.display = 'none';
    cancelBtn.disabled = false;
    cancelBtn.textContent = 'Cancel';
    cancelRequested = false;
    if (activeAbortController) {
      activeAbortController.abort();
      activeAbortController = null;
    }
    loading = false;
    setControlsDisabled(false);
    reverseBtn.disabled = false;
    filterInput.disabled = true;
    loadBtn.disabled = false;
    setLoadButtonLoading(false);
    statusBar.classList.remove('visible');
    try {
      const url = new URL(window.location.href);
      url.search = '';
      url.hash = '';
      history.replaceState(null, '', url.toString());
    } catch (e) {
    }
  });

  function restoreSearch(search) {
    if (channelInput.value.trim() !== search.channel) {
      suggestMute = true;
      channelInput.value = search.channel;
      channelInput.dispatchEvent(new Event('input', { bubbles: true }));
      suggestMute = false;
    }
    usernameInput.value = search.user;
    setView(search.view);
    dayInput.value = search.day;
    monthSelect.value = search.month;
    yearInput.value = search.year;
  }

  loadBtn.addEventListener('click', loadRange);
  document.getElementById('missRetry').addEventListener('click', retryMissing);
  usernameInput.addEventListener('input', () => {
    clearTimeout(userAvailTimer);
    refreshPeriodState();
    userAvailTimer = setTimeout(verifyUserAvailability, 600);
  });
  [dayInput, monthSelect, yearInput].forEach(el => {
    el.addEventListener('input', refreshPeriodState);
    el.addEventListener('change', refreshPeriodState);
  });
  viewSeg.addEventListener('click', () => setTimeout(refreshPeriodState, 0));
  document.querySelectorAll('.clear-btn').forEach(btn => {
    const input = btn.parentElement.querySelector('input');
    btn.addEventListener('mousedown', e => e.preventDefault());
    btn.addEventListener('click', () => {
      if (input.disabled) return;
      input.value = '';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.focus();
    });
  });
  channelInput.addEventListener('keydown', e => { if (e.key === 'Enter') loadRange(); });
  usernameInput.addEventListener('keydown', e => { if (e.key === 'Enter') loadRange(); });

  function closeSources() {
    srcPop.hidden = true;
    srcBtn.setAttribute('aria-expanded', 'false');
  }
  function renderSources() {
    const labels = sourcesInfo.rows.map(r => r.label);
    srcBtn.querySelector('.src-full').textContent = labels.join(' + ');
    srcBtn.querySelector('.src-short').textContent = String(labels.length);
    const list = srcPop.querySelector('.src-list');
    list.textContent = '';
    sourcesInfo.rows.forEach(r => {
      const row = document.createElement('a');
      row.className = 'src-row';
      row.href = `https://${r.label}`;
      row.target = '_blank';
      row.rel = 'noopener noreferrer';
      const dot = document.createElement('span');
      dot.className = 'src-dot';
      const name = document.createElement('span');
      name.textContent = r.label;
      const meta = document.createElement('span');
      meta.className = 'src-meta';
      if (r.n) meta.textContent = plural(r.n, sourcesInfo.unit);
      row.appendChild(dot);
      row.appendChild(name);
      row.appendChild(meta);
      list.appendChild(row);
    });
    const picked = INSTANCES.length ? `Picked automatically from ${plural(INSTANCES.length, 'instance')}.` : 'Picked automatically.';
    srcPop.querySelector('.src-note').textContent = sourcesInfo.saved ? `${picked} ${plural(sourcesInfo.saved, sourcesInfo.unit)} came from your saved logs.` : picked;
  }
  function syncSources(show) {
    const on = !!(show && sourcesInfo);
    srcBtn.hidden = !on;
    if (on) renderSources(); else closeSources();
  }
  srcBtn.addEventListener('click', () => {
    const open = srcPop.hidden;
    srcPop.hidden = !open;
    srcBtn.setAttribute('aria-expanded', String(open));
    if (open) placeFootPop(srcPop, srcBtn);
  });
  document.addEventListener('click', e => {
    if (!srcPop.hidden && !srcPop.contains(e.target) && !srcBtn.contains(e.target)) closeSources();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSources(); });


  const cacheBtn = document.getElementById('cacheBtn');
  const cachePop = document.getElementById('cachePop');
  const cacheReload = document.getElementById('cacheReload');
  const cacheClear = document.getElementById('cacheClear');
  function formatBytes(n) {
    if (n < 1048576) return `${Math.max(0, Math.round(n / 1024))} KB`;
    const mb = n / 1048576;
    return mb < 10 ? `${mb.toFixed(1)} MB` : mb < 1024 ? `${Math.round(mb)} MB` : `${(mb / 1024).toFixed(1)} GB`;
  }
  const chanToggle = document.getElementById('cacheChanToggle');
  const chanList = document.getElementById('cacheChanList');
  function placeCachePop() {
    const foot = cachePop.parentElement.getBoundingClientRect();
    const b = cacheBtn.getBoundingClientRect();
    const z = window.omniSize.scale;
    const left = Math.min(Math.max(12, (b.left - foot.left) / z - 4), foot.width / z - cachePop.offsetWidth - 12);
    cachePop.style.right = 'auto';
    cachePop.style.left = Math.max(12, left) + 'px';
  }
  function closeCachePop() {
    cachePop.hidden = true;
    chanList.hidden = true;
    chanToggle.setAttribute('aria-expanded', 'false');
    cacheBtn.setAttribute('aria-expanded', 'false');
  }
  function chanLabel(ch) { return ch.replace(/^ch:/, ''); }
  function renderChanList(count) {
    chanToggle.disabled = count === 0;
    if (count === 0) {
      chanList.hidden = true;
      chanToggle.setAttribute('aria-expanded', 'false');
    }
    chanList.textContent = '';
    logStore.channelList().forEach(c => {
      const row = document.createElement('div');
      row.className = 'cc-item';
      const name = document.createElement('span');
      name.className = 'cc-name';
      name.textContent = chanLabel(c.ch);
      name.title = chanLabel(c.ch);
      const size = document.createElement('span');
      size.className = 'cc-size';
      size.textContent = formatBytes(c.size);
      const x = document.createElement('button');
      x.type = 'button';
      x.className = 'cc-x';
      x.dataset.ch = c.ch;
      x.title = `Remove ${chanLabel(c.ch)} from saved logs`;
      x.setAttribute('aria-label', `Remove ${chanLabel(c.ch)} from saved logs`);
      x.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
      row.append(name, size, x);
      chanList.appendChild(row);
    });
  }
  chanToggle.addEventListener('click', () => {
    const open = chanList.hidden;
    chanList.hidden = !open;
    chanToggle.setAttribute('aria-expanded', String(open));
    placeCachePop();
  });
  chanList.addEventListener('click', async e => {
    const x = e.target.closest('.cc-x');
    if (!x) return;
    e.stopPropagation();
    x.disabled = true;
    await logStore.clearChannel(x.dataset.ch);
    updateCacheUi();
  });
  function updateCacheUi() {
    const st = logStore.stats();
    const show = st.usable && (st.days > 0 || !!st.error);
    cacheBtn.hidden = !show;
    queueMicrotask(fitFooter);
    cacheBtn.classList.toggle('err', !!st.error);
    const sizeText = st.error ? 'Error' : formatBytes(st.total);
    cacheBtn.querySelector('.cache-size').textContent = sizeText;
    cacheBtn.setAttribute('aria-label', st.error ? 'Saved logs, storage error' : `Saved logs, ${sizeText}`);
    cacheBtn.title = st.error ? 'Saved logs: storage error, click for details' : 'Saved logs';
    if (!show) { closeCachePop(); return; }
    document.getElementById('cacheUsed').textContent = `${formatBytes(st.total)} used`;
    document.getElementById('cacheLimit').textContent = `auto limit ${formatBytes(st.budget)}`;
    document.getElementById('cacheFill').style.width = `${Math.min(100, st.budget ? (st.total / st.budget) * 100 : 0)}%`;
    document.getElementById('cacheEntries').textContent = fmtNum(st.days);
    document.getElementById('cacheChannels').textContent = String(st.channels);
    renderChanList(st.channels);
    cacheReload.disabled = loading || !hasSearched || !loadedSearch;
    cacheClear.disabled = st.days === 0 && !st.error;
    const note = document.getElementById('cacheNote');
    const errText = { write: 'Could not save logs', delete: 'Could not clear saved logs', reset: 'Could not clear saved logs' };
    note.hidden = !st.error;
    if (st.error) {
      const [op, name] = st.error.split(':');
      note.textContent = `${errText[op] || 'Storage problem'} (${name}). The browser refused the storage operation.`;
    }
  }
  logStore.onChange(updateCacheUi);
  logStore.ready().then(updateCacheUi);
  cacheBtn.addEventListener('click', () => {
    const open = cachePop.hidden;
    closeSources();
    closeSummary();
    if (open) {
      updateCacheUi();
      cachePop.hidden = false;
      placeCachePop();
    } else {
      cachePop.hidden = true;
    }
    cacheBtn.setAttribute('aria-expanded', String(open));
  });
  document.addEventListener('click', e => {
    if (!cachePop.hidden && !cachePop.contains(e.target) && !cacheBtn.contains(e.target)) closeCachePop();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeCachePop(); });
  window.addEventListener('resize', () => { if (!cachePop.hidden) placeCachePop(); });
  srcBtn.addEventListener('click', () => { closeCachePop(); closeSummary(); });
  cacheClear.addEventListener('click', async () => {
    cacheClear.disabled = true;
    await logStore.clearAll();
    updateCacheUi();
  });
  cacheReload.addEventListener('click', async () => {
    if (cacheReload.disabled) return;
    closeCachePop();
    const c = currentChannel;
    const shown = loadedSearch;
    await logStore.clearChannel(cacheChannelKey(isIdInput(c) ? 'channelid' : 'channel', isIdInput(c) ? extractId(c) : c));
    restoreSearch(shown);
    loadRange();
  });

  const size = window.omniSize;
  const sizeBtn = document.getElementById('sizeBtn');
  const sizeMenu = document.getElementById('sizeMenu');
  const sizeItems = Array.from(sizeMenu.querySelectorAll('[data-size]'));
  function syncSize() {
    sizeItems.forEach(b => b.setAttribute('aria-checked', String(Number(b.dataset.size) === size.choice)));
    document.getElementById('sizeNote').hidden = size.scale > size.choice / 100 - 0.001;
  }
  function closeSizeMenu(refocus) {
    if (sizeMenu.hidden) return;
    sizeMenu.hidden = true;
    sizeBtn.setAttribute('aria-expanded', 'false');
    if (refocus) sizeBtn.focus();
  }
  sizeBtn.addEventListener('click', () => {
    if (!sizeMenu.hidden) { closeSizeMenu(); return; }
    closeSources();
    closeCachePop();
    closeSummary();
    syncSize();
    sizeMenu.hidden = false;
    sizeBtn.setAttribute('aria-expanded', 'true');
    const first = size.can ? sizeMenu.querySelector('[data-size][aria-checked="true"]') : sizeMenu.querySelector('[data-chat]');
    first.focus({ preventScroll: true });
  });
  sizeMenu.addEventListener('click', e => {
    const pick = e.target.closest('[data-size]');
    if (!pick) return;
    size.choice = Number(pick.dataset.size);
    try { localStorage.setItem('omnilogs-size', String(size.choice)); } catch (err) {}
    size.apply();
    syncSize();
    closeSizeMenu(true);
    window.dispatchEvent(new Event('omnisize'));
  });
  sizeMenu.addEventListener('keydown', e => {
    const step = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const items = Array.from(sizeMenu.querySelectorAll('button')).filter(b => b.offsetParent !== null);
    const i = items.indexOf(document.activeElement);
    items[(i + step + items.length) % items.length].focus();
  });
  sizeBtn.parentElement.addEventListener('focusout', e => {
    if (e.relatedTarget && !sizeBtn.parentElement.contains(e.relatedTarget)) closeSizeMenu();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !sizeMenu.hidden) { e.stopPropagation(); closeSizeMenu(true); }
  }, true);
  document.addEventListener('pointerdown', e => {
    if (!sizeMenu.hidden && !e.target.closest('.size-wrap')) closeSizeMenu();
  });
  window.addEventListener('resize', () => { closeSizeMenu(); syncSize(); });
  window.addEventListener('blur', () => closeSizeMenu());
  syncSize();

  const chatSwitches = Array.from(document.querySelectorAll('[data-chat]'));
  function setChatOption(name, on) {
    document.documentElement.classList.toggle('chat-' + name, on);
    chatSwitches.forEach(b => { if (b.dataset.chat === name) b.setAttribute('aria-checked', String(on)); });
  }
  ['sep', 'alt'].forEach(name => {
    let on = false;
    try { on = localStorage.getItem('omnilogs-chat-' + name) === '1'; } catch (err) {}
    setChatOption(name, on);
  });
  chatSwitches.forEach(b => b.addEventListener('click', () => {
    const on = b.getAttribute('aria-checked') !== 'true';
    try { localStorage.setItem('omnilogs-chat-' + b.dataset.chat, on ? '1' : '0'); } catch (err) {}
    setChatOption(b.dataset.chat, on);
  }));

  const sumWrap = document.getElementById('summaryWrap');
  const sumBtn = document.getElementById('sumBtn');
  const sumPop = document.getElementById('sumPop');
  function closeSummary() {
    sumPop.hidden = true;
    sumBtn.setAttribute('aria-expanded', 'false');
  }
  function fmtNum(n) { return Number(n).toLocaleString('en-US'); }
  function setSummaryInfo(info) {
    closeSummary();
    sumBtn.hidden = !info;
    sumWrap.classList.toggle('has-sum', !!info);
    sumPop.textContent = '';
    if (!info) return;
    document.getElementById('sumShort').textContent = info.short;
    const h = document.createElement('h4');
    h.textContent = info.title;
    sumPop.appendChild(h);
    info.rows.forEach(r => {
      const row = document.createElement('div');
      row.className = 'cache-row';
      row.appendChild(document.createTextNode(r[0]));
      const b = document.createElement('b');
      b.textContent = r[1];
      row.appendChild(b);
      sumPop.appendChild(row);
    });
    [info.failed, info.note].forEach(t => {
      if (!t) return;
      const p = document.createElement('p');
      p.textContent = t;
      sumPop.appendChild(p);
    });
  }
  sumBtn.addEventListener('click', () => {
    const open = sumPop.hidden;
    closeSources();
    closeCachePop();
    sumPop.hidden = !open;
    sumBtn.setAttribute('aria-expanded', String(open));
    if (open) placeFootPop(sumPop, sumBtn);
  });
  document.addEventListener('click', e => {
    if (!sumPop.hidden && !sumPop.contains(e.target) && !sumBtn.contains(e.target)) closeSummary();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSummary(); });
  srcBtn.addEventListener('click', () => closeSummary());
  function setFooterLoading(completed, total, ok, name) {
    sourcesInfo = null;
    syncSources(false);
    setSummaryInfo(null);
    summaryPulse.style.display = 'inline-block';
    summaryText.textContent = `Loading ${name}... ${completed}/${total} fetched (${ok} with logs so far)`;
    queueMicrotask(fitFooter);
  }
  function setFooterDone(text, withSources, info) {
    summaryPulse.style.display = 'none';
    summaryText.textContent = text;
    document.getElementById('srStatus').textContent = text;
    syncSources(!!withSources);
    setSummaryInfo(info || null);
    queueMicrotask(fitFooter);
  }

  function placeFootPop(pop, btn) {
    pop.style.left = '';
    if (!window.omniSize.desk.matches) return;
    const z = window.omniSize.scale;
    const foot = pop.parentElement.getBoundingClientRect();
    const b = btn.getBoundingClientRect();
    pop.style.left = Math.max(12, Math.min((b.left - foot.left) / z - 4, foot.width / z - pop.offsetWidth - 12)) + 'px';
  }
  function fitFooter() {
    const foot = sumWrap.parentElement;
    const clipped = () => summaryText.scrollWidth > summaryText.clientWidth;
    foot.classList.remove('foot-tight');
    const desk = window.omniSize.desk.matches;
    if (desk && (clipped() || foot.scrollWidth > foot.clientWidth)) foot.classList.add('foot-tight');
    summaryText.title = desk && clipped() ? summaryText.textContent : '';
    if (!srcPop.hidden) placeFootPop(srcPop, srcBtn);
    if (sumPop.hidden) return;
    if (sumBtn.offsetParent === null) closeSummary();
    else placeFootPop(sumPop, sumBtn);
  }
  window.addEventListener('resize', fitFooter);
  window.addEventListener('omnisize', () => {
    closeRowMenu();
    closeBgMenu();
    fitFooter();
    if (!cachePop.hidden) placeCachePop();
  });
  if (document.fonts) document.fonts.ready.then(fitFooter);

  function updateDisplayForResult(idx, result) {
    const q = filterInput.value.trim();
    const flatMode = shownView === 'day' || (currentUserMode && shownView === 'month') || q;

    if (flatMode) {
      if (slotEls[idx]) fillSlotExpanded(slotEls[idx], result, q);
    } else {
      if (slotEls[idx]) fillSlotCollapsed(slotEls[idx], result);
      const gi = idxToGroup[idx];
      if (gi !== undefined && gi >= 0) {
        updateGroupHeader(gi);
        const group = monthGroups[gi];
        if (group && group.expanded && (result.status === 'ok' || group.indices.every(i => dayResults[i] && dayResults[i].status !== 'ok'))) {
          rebuildMonthBody(gi);
        }
      }
    }
  }

  function buildDateList(view) {
    const today = getUTCToday();
    const todayMidnight = utcMidnight(today.year, today.month, today.day);

    if (view === 'day') {
      const raw = dayInput.value;
      if (!raw) return { list: [], isFuture: false, label: '', invalid: true };
      const [y, m, d] = raw.split('-').map(n => parseInt(n, 10));
      const target = utcMidnight(y, m, d);
      const isFuture = target > todayMidnight;
      const label = `${MONTHS[m-1]} ${d}, ${y}`;
      return { list: isFuture ? [] : [{ year: y, month: m, day: d }], isFuture, label };
    }

    if (view === 'month') {
      const year = parseInt(yearInput.value, 10);
      const month = parseInt(monthSelect.value, 10);
      const fullDays = daysInMonth(year, month);
      const selectedMonthStart = utcMidnight(year, month, 1);
      const isCurrentMonth = year === today.year && month === today.month;
      const isFuture = selectedMonthStart > todayMidnight && !isCurrentMonth;
      let total;
      if (isFuture) total = 0;
      else if (isCurrentMonth) total = today.day;
      else total = fullDays;
      const list = Array.from({ length: total }, (_, i) => ({ year, month, day: i + 1 }));
      const label = `${MONTHS[month-1]} ${year}`;
      const inProgressNote = (isCurrentMonth && total < fullDays)
        ? ` (${label} is still in progress: showing through the ${total}${ordinal(total)}. Reload later for more.)`
        : '';
      return { list, isFuture, label, inProgressNote };
    }

    const year = parseInt(yearInput.value, 10);
    const isFutureYear = year > today.year;
    const isCurrentYear = year === today.year;
    let list = [];
    if (!isFutureYear) {
      for (let m = 1; m <= 12; m++) {
        if (isCurrentYear && m > today.month) break;
        const dim = daysInMonth(year, m);
        const limit = (isCurrentYear && m === today.month) ? today.day : dim;
        for (let d = 1; d <= limit; d++) list.push({ year, month: m, day: d });
      }
    }
    const label = `${year}`;
    const fullDaysInYear = (Date.UTC(year, 11, 31) - Date.UTC(year, 0, 1)) / 86400000 + 1;
    const inProgressNote = (isCurrentYear && list.length < fullDaysInYear)
      ? ` (${year} is still in progress: showing through today. Reload later for more.)`
      : '';
    return { list, isFuture: isFutureYear, label, inProgressNote };
  }

  function buildDateListUserMode(view) {
    const today = getUTCToday();
    const todayMidnight = utcMidnight(today.year, today.month, today.day);

    if (view === 'day') {
      const raw = dayInput.value;
      if (!raw) return { list: [], isFuture: false, label: '', invalid: true };
      const [y, m, d] = raw.split('-').map(n => parseInt(n, 10));
      const target = utcMidnight(y, m, d);
      const isFuture = target > todayMidnight;
      const label = `${MONTHS[m-1]} ${d}, ${y}`;
      return { list: isFuture ? [] : [{ year: y, month: m, day: d }], isFuture, label };
    }

    if (view === 'month') {
      const year = parseInt(yearInput.value, 10);
      const month = parseInt(monthSelect.value, 10);
      const monthStart = utcMidnight(year, month, 1);
      const isCurrentMonth = year === today.year && month === today.month;
      const isFuture = monthStart > todayMidnight && !isCurrentMonth;
      const label = `${MONTHS[month-1]} ${year}`;
      return { list: isFuture ? [] : [{ year, month, day: null }], isFuture, label };
    }

    const year = parseInt(yearInput.value, 10);
    const isFutureYear = year > today.year;
    const isCurrentYear = year === today.year;
    let list = [];
    if (!isFutureYear) {
      const lastMonth = isCurrentYear ? today.month : 12;
      for (let m = 1; m <= lastMonth; m++) list.push({ year, month: m, day: null });
    }
    const label = `${year}`;
    const inProgressNote = (isCurrentYear && list.length < 12)
      ? ` (${year} is still in progress: showing through the current month. Reload later for more.)`
      : '';
    return { list, isFuture: isFutureYear, label, inProgressNote };
  }


  const topBar = document.querySelector('header');
  const stacked = window.matchMedia('(max-width: 720px), (max-height: 500px) and (pointer: coarse), (pointer: coarse) and (hover: none) and (max-width: 1400px)');
  function fitTopBar() {
    topBar.style.zoom = '';
    if (stacked.matches) return;
    const cs = getComputedStyle(topBar);
    const gap = parseFloat(cs.columnGap);
    const width = el => el.getBoundingClientRect().width / window.omniSize.scale;
    const hidden = [dayField, monthField, yearField].map(el => el.classList.contains('hidden-field'));
    [dayField, monthField, yearField].forEach(el => el.classList.remove('hidden-field'));
    const dates = Math.max(width(dayField), width(monthField) + gap + width(yearField));
    const others = [...topBar.children].filter(el => el !== dayField && el !== monthField && el !== yearField && (width(el) || el.classList.contains('spacer')));
    const need = others.reduce((sum, el) => sum + (el.classList.contains('spacer') ? 0 : width(el)), dates)
      + gap * others.length + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
    [dayField, monthField, yearField].forEach((el, i) => el.classList.toggle('hidden-field', hidden[i]));
    const room = topBar.parentElement.clientWidth;
    if (need > room) topBar.style.zoom = room / (need + 6);
  }
  const barWatch = new ResizeObserver(fitTopBar);
  [...topBar.children].forEach(el => { if (!el.classList.contains('spacer')) barWatch.observe(el); });
  window.addEventListener('resize', fitTopBar);
  window.addEventListener('omnisize', fitTopBar);
  stacked.addEventListener('change', fitTopBar);
  fitTopBar();
})();
