
(function () {
  const W = 300, H = 420, FLOOR_H = 24, FLOOR = H - FLOOR_H;
  const PW = 54, SPACING = 178, GRAV = 1250, FLAP = -355, BX = 88, BR = 10;
  const root = document.getElementById('miniGame');
  const canvas = document.getElementById('mgCanvas');
  const ctx = canvas.getContext('2d');
  const openers = document.querySelectorAll('[data-mg-open]');
  const bestEl = root.querySelector('.mg-best');
  const statEl = root.querySelector('.mg-stat');
  const barEl = root.querySelector('.mg-bar i');
  const statusBar = document.getElementById('statusBar');
  const pctEl = document.getElementById('progressPct');
  const fillEl = document.getElementById('progressFill');
  const summaryEl = document.getElementById('summaryText');
  const SKIN = window.__mgSkin;
  let dpr = 0;
  function sizeCanvas() {
    const next = Math.min((window.devicePixelRatio || 1) * window.omniSize.scale, 3);
    if (next === dpr) return false;
    dpr = next;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    return true;
  }
  sizeCanvas();

  const KEY = 'omnilogs-game-best';
  function readBest() {
    try {
      const v = parseInt(localStorage.getItem(KEY), 10);
      return v > 0 ? v : 0;
    } catch (e) { return 0; }
  }
  function saveBest() {
    try { localStorage.setItem(KEY, String(best)); } catch (e) {}
  }
  function showBest() { bestEl.textContent = 'Best ' + best; }
  let best = readBest();
  showBest();
  window.addEventListener('storage', function (e) {
    if (e.key !== KEY) return;
    const v = readBest();
    if (v > 0 && v !== best && g.state !== 'play') { best = v; showBest(); }
  });

  const g = { state: 'ready', y: FLOOR / 2, vy: 0, rot: 0, pipes: [], score: 0, dist: 0, t: 0, trail: [], trailT: 0, shake: 0, overAt: 0, id: 0, tier: 0, toast: 0, toastMax: 1.8, flash: 0, v: 0, board: false, sb: null, tokP: null, tok: null };
  const TIER_AT = [0, 15, 30, 50, 75, 100, 150, 225, 300, 400, 500, 650, 800, 1000, 1250, 1600, 2000];
  const TRAIL_MAX = [18, 22, 26, 28, 30, 34, 34, 38, 40, 36, 36, 38, 36, 40, 42, 44, 48];
  const SB_URL = window.OMNILOGS_API || '';
  const sb = { on: SB_URL !== '', state: 'idle', top: [], rank: -1 };
  g.sb = sb;
  let sbSeq = 0;
  const scoresBtn = root.querySelector('.mg-scores');
  scoresBtn.hidden = !sb.on;
  const api = { W, H, FLOOR, PW, BX, BR, TIER_AT, rr: rr, clamp: clamp };
  let open = false, raf = 0, last = 0, acc = 0;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rr(c, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
  function speed() { return 118 + Math.min(g.score, 60) * 1.2 + Math.min(Math.max(g.score - 60, 0), 240) * 0.1; }

  function sbFetch(path, opts) {
    const ctl = new AbortController();
    const to = setTimeout(function () { ctl.abort(); }, 6000);
    return fetch(SB_URL + path, Object.assign({ signal: ctl.signal, cache: 'no-store' }, opts)).then(function (r) {
      clearTimeout(to);
      if (!r.ok) throw Object.assign(new Error('http'), { status: r.status });
      return r.json();
    }, function (e) { clearTimeout(to); throw e; });
  }
  const PID_KEY = 'omnilogs-game-pid';
  let sessionPid = '';
  function makePid() {
    const b = new Uint8Array(16);
    try { crypto.getRandomValues(b); } catch (e) { for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256); }
    return Array.from(b, function (x) { return x.toString(16).padStart(2, '0'); }).join('');
  }
  function readPid() {
    try {
      const v = localStorage.getItem(PID_KEY);
      if (v && /^[0-9a-f]{32}$/.test(v)) return v;
      const n = makePid();
      localStorage.setItem(PID_KEY, n);
      return n;
    } catch (e) {
      return sessionPid || (sessionPid = makePid());
    }
  }
  function sbRank(d, top) {
    const r = d && Number.isInteger(d.rank) ? d.rank : d && Number.isInteger(d.me) ? d.me : -1;
    return r >= 0 && r < top.length ? r : -1;
  }
  function sbTop(d) {
    if (!d || !Array.isArray(d.top)) throw new Error('shape');
    return d.top.filter(function (n) { return Number.isInteger(n) && n > 0; }).slice(0, 10);
  }
  const PEND_KEY = 'omnilogs-game-pending';
  const PEND_TTL = 3 * 60 * 60 * 1000, LIVE_WAIT = 10 * 60 * 1000;
  let sbStamp = 0;
  function readPend() {
    try {
      const p = JSON.parse(localStorage.getItem(PEND_KEY));
      if (p && typeof p.t === 'string' && Number.isInteger(p.s) && p.s > 0 && Date.now() - p.at < PEND_TTL) return p;
    } catch (e) {}
    return null;
  }
  function savePend(t, s, live) {
    const p = readPend();
    if (p && (s < p.s || (live && !p.live && p.t === t))) return;
    try { localStorage.setItem(PEND_KEY, JSON.stringify({ t: t, s: s, at: Date.now(), live: live })); } catch (e) {}
  }
  function clearPend(t, s) {
    const p = readPend();
    if (!p || (p.t !== t && !(p.s <= s))) return;
    try { localStorage.removeItem(PEND_KEY); } catch (e) {}
  }
  function sbPost(tok, score) {
    sbStamp++;
    savePend(tok, score, false);
    return sbFetch('/submit', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ t: tok, s: score }) }).then(function (d) {
      clearPend(tok, score);
      return d;
    }, function (e) {
      if (e.status === 400) clearPend(tok);
      throw e;
    });
  }
  function matchBest(d, mark) {
    if (mark !== sbStamp || g.state === 'play' || readPend()) return;
    const top = sbTop(d), r = sbRank(d, top);
    if (r < 0 || top[r] === best) return;
    best = top[r];
    saveBest();
    showBest();
  }
  function sbSync() {
    if (!sb.on) return;
    const p = readPend();
    const sent = p && (!p.live || Date.now() - p.at > LIVE_WAIT) ? sbPost(p.t, p.s) : Promise.resolve();
    sent.catch(function () {}).then(function () {
      const mark = sbStamp;
      return sbFetch('/top?p=' + readPid()).then(function (d) { matchBest(d, mark); });
    }).catch(function () {});
  }
  function sbLoad() {
    if (!sb.on) return;
    const seq = ++sbSeq;
    sb.state = 'loading';
    sb.rank = -1;
    const mark = sbStamp;
    sbFetch('/top?p=' + readPid()).then(function (d) {
      matchBest(d, mark);
      if (seq !== sbSeq) return;
      sb.top = sbTop(d);
      sb.rank = sbRank(d, sb.top);
      sb.state = 'ok';
    }).catch(function () { if (seq === sbSeq) sb.state = 'error'; });
  }
  function sbStart() {
    if (!sb.on) return;
    const p = sbFetch('/start?p=' + readPid()).then(function (d) { return d && typeof d.t === 'string' ? d.t : null; }).catch(function () { return null; });
    g.tokP = p;
    g.tok = null;
    p.then(function (t) { if (g.tokP === p) g.tok = t; });
  }
  function sbSubmit() {
    if (!sb.on) return;
    const seq = ++sbSeq, score = g.score, tp = g.tokP || Promise.resolve(null);
    sb.state = 'loading';
    sb.rank = -1;
    let mark = sbStamp;
    tp.then(function (tok) {
      const req = tok && score > 0 ? sbPost(tok, score) : sbFetch('/top?p=' + readPid());
      mark = sbStamp;
      return req;
    }).then(function (d) {
      matchBest(d, mark);
      if (seq !== sbSeq) return;
      sb.top = sbTop(d);
      sb.rank = sbRank(d, sb.top);
      sb.state = 'ok';
    }).catch(function () { if (seq === sbSeq) sb.state = 'error'; });
  }
  function ui() {
    root.dataset.state = g.state;
    scoresBtn.textContent = g.board ? 'Back' : 'Scores';
  }

  function reset() {
    g.board = false; g.tokP = null; g.tok = null; sbSeq++; sb.rank = -1; if (sb.state === 'loading') sb.state = 'idle';
    g.state = 'ready'; g.y = FLOOR / 2; g.vy = 0; g.rot = 0; g.pipes = []; g.score = 0; g.dist = 0; g.trail = []; g.shake = 0; g.tier = 0; g.toast = 0; g.flash = 0; g.v = 0;
    if (SKIN.reset) SKIN.reset(g);
    ui();
  }
  function newPipe() {
    const last = g.pipes.length ? g.pipes[g.pipes.length - 1] : null;
    const prev = last ? last.gy : FLOOR / 2;
    const tight = g.score >= 3 && !(last && last.tight) && Math.random() < Math.min(0.42, 0.2 + g.score * 0.004);
    const gap = tight ? 92 - Math.min(Math.max(g.score - 100, 0), 200) * 0.03 + Math.random() * 10 : 116 + Math.random() * 14 - Math.min(g.score, 60) * 0.15;
    const span = tight ? 70 : 100;
    const lo = gap / 2 + 34, hi = FLOOR - gap / 2 - 34;
    const gy = clamp(prev + (Math.random() * 2 - 1) * span, lo, hi);
    const r = [];
    for (let i = 0; i < 24; i++) r.push(Math.random());
    g.pipes.push({ x: W + 20, gy: gy, gap: gap, tight: tight, passed: false, r: r, id: g.id++ });
  }
  function flap() {
    const now = performance.now();
    if (g.state === 'over') {
      if (now - g.overAt < 450) return;
      reset();
      return;
    }
    if (g.state === 'ready') {
      if (g.board) { g.board = false; ui(); return; }
      g.state = 'play';
      ui();
      sbStart();
    }
    g.vy = FLAP;
    if (SKIN.onFlap) SKIN.onFlap(g);
  }
  function die() {
    g.state = 'over';
    g.overAt = performance.now();
    g.shake = 0.18;
    g.v = 0;
    ui();
    sbSubmit();
  }

  function step(dt) {
    g.t += dt;
    if (g.shake > 0) g.shake -= dt;
    if (g.toast > 0) g.toast -= dt;
    if (g.flash > 0) g.flash -= dt;
    if (SKIN.update) SKIN.update(g, dt, g.state);
    if (g.state === 'ready') { g.y = FLOOR / 2 + Math.sin(g.t * 3) * 6; g.rot = 0; return; }
    if (g.state === 'over') {
      if (g.y < FLOOR - BR) { g.vy += GRAV * dt; g.y = Math.min(FLOOR - BR, g.y + g.vy * dt); g.rot = clamp(g.vy * 0.0021, -0.45, 1.3); }
      return;
    }
    const v = speed();
    g.v = v;
    g.vy += GRAV * dt;
    g.y += g.vy * dt;
    g.rot = clamp(g.vy * 0.0021, -0.45, 0.9);
    g.dist += v * dt;
    if (g.y < BR) { g.y = BR; if (g.vy < 0) g.vy = 0; }
    g.trailT += dt;
    if (g.trailT > 0.03) { g.trailT = 0; g.trail.push({ x: BX, y: g.y }); while (g.trail.length > TRAIL_MAX[g.tier]) g.trail.shift(); }
    for (let i = 0; i < g.trail.length; i++) g.trail[i].x -= v * dt;
    if (!g.pipes.length || g.pipes[g.pipes.length - 1].x < W + 20 - SPACING) newPipe();
    for (let i = 0; i < g.pipes.length; i++) g.pipes[i].x -= v * dt;
    while (g.pipes.length && g.pipes[0].x < -PW - 10) g.pipes.shift();
    const hr = BR - 2;
    for (let i = 0; i < g.pipes.length; i++) {
      const p = g.pipes[i];
      if (!p.passed && p.x + PW < BX - hr) {
        p.passed = true;
        g.score++;
        if (g.score > best) { best = g.score; saveBest(); showBest(); }
        let tier = 0;
        for (let k = TIER_AT.length - 1; k > 0; k--) { if (g.score >= TIER_AT[k]) { tier = k; break; } }
        if (tier !== g.tier) {
          g.tier = tier;
          g.toastMax = tier >= 9 ? 3.4 : tier >= 5 ? 2.6 : 1.8;
          g.toast = g.toastMax;
          if (tier >= 9) { g.flash = 0.5; g.shake = 0.2; } else if (tier >= 5) { g.flash = 0.35; g.shake = 0.12; }
          if (SKIN.onTier) SKIN.onTier(g);
        }
      }
      if (BX + hr > p.x && BX - hr < p.x + PW) {
        if (g.y - hr < p.gy - p.gap / 2 || g.y + hr > p.gy + p.gap / 2) { die(); return; }
      }
    }
    if (g.y + hr >= FLOOR) { g.y = FLOOR - hr; die(); }
  }

  function render() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.save();
    if (g.shake > 0) ctx.translate((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4);
    SKIN.scene(ctx, g, api, best);
    ctx.restore();
  }

  function frame(ts) {
    raf = requestAnimationFrame(frame);
    if (!last) last = ts;
    acc += Math.min(0.05, (ts - last) / 1000);
    last = ts;
    const DT = 1 / 120;
    while (acc >= DT) { step(DT); acc -= DT; }
    render();
  }
  function refitCanvas() { if (sizeCanvas() && open) render(); }
  window.addEventListener('resize', refitCanvas);
  window.addEventListener('omnisize', refitCanvas);
  function startLoop() { if (raf) return; last = 0; acc = 0; raf = requestAnimationFrame(frame); }
  function stopLoop() { cancelAnimationFrame(raf); raf = 0; }
  window.addEventListener('pagehide', function () {
    if (g.state === 'play' && g.tok && g.score > 0) savePend(g.tok, g.score, false);
  });
  document.addEventListener('visibilitychange', function () {
    if (g.state === 'play' && g.tok) {
      if (!document.hidden) clearPend(g.tok);
      else if (g.score > 0) savePend(g.tok, g.score, true);
    }
    if (!open) return;
    if (document.hidden) stopLoop(); else startLoop();
  });

  let from = null;
  function openGame(btn) {
    if (open) { root.focus({ preventScroll: true }); return; }
    from = btn || null;
    open = true;
    const stored = readBest();
    if (stored > best) { best = stored; showBest(); }
    reset();
    sbSync();
    root.hidden = false;
    void root.offsetWidth;
    root.classList.add('on');
    sync();
    startLoop();
    root.focus({ preventScroll: true });
  }
  function closeGame() {
    if (!open) return;
    open = false;
    if (g.state === 'play') {
      if (g.score > 0) die(); else reset();
    }
    root.classList.remove('on');
    root.hidden = true;
    stopLoop();
    if (from && from.isConnected && from.offsetParent !== null) from.focus({ preventScroll: true });
  }
  openers.forEach(function (b) {
    b.addEventListener('click', function () { if (open) closeGame(); else openGame(b); });
  });
  root.querySelector('.mg-close').addEventListener('click', closeGame);
  scoresBtn.addEventListener('click', function () {
    if (g.state !== 'ready') return;
    g.board = !g.board;
    if (g.board) sbLoad();
    ui();
    root.focus({ preventScroll: true });
  });

  canvas.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    root.focus({ preventScroll: true });
    flap();
  });
  root.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { e.stopPropagation(); closeGame(); return; }
    if (e.target !== root && e.target !== canvas) return;
    if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
      e.preventDefault();
      if (!e.repeat) flap();
    }
  });

  let wasLoading = false;
  function sync() {
    const loading = statusBar.classList.contains('visible');
    if (loading) {
      wasLoading = true;
      statEl.textContent = 'Loading logs · ' + pctEl.textContent;
      barEl.style.width = fillEl.style.width || '0%';
      root.dataset.load = 'loading';
    } else if (wasLoading && statusBar.dataset.result) {
      const result = statusBar.dataset.result;
      statEl.textContent = result === 'ok' ? 'Logs loaded' : result === 'none' ? 'No logs found' : 'Loading stopped';
      barEl.style.width = result === 'ok' ? '100%' : result === 'none' ? '0%' : barEl.style.width;
      root.dataset.load = result === 'ok' ? 'done' : result === 'none' ? 'idle' : 'stopped';
    } else {
      statEl.textContent = 'Not loading anything';
      barEl.style.width = '0%';
      root.dataset.load = 'idle';
    }
  }
  const mo = new MutationObserver(sync);
  mo.observe(statusBar, { attributes: true, attributeFilter: ['class'] });
  mo.observe(pctEl, { childList: true, characterData: true, subtree: true });
  mo.observe(summaryEl, { childList: true, characterData: true, subtree: true });
  const HOLD_MS = 600;
  const GO_MS = [1000, 950, 1200];
  let holdTimer = 0, holdWrap = null, holdX = 0, holdY = 0, suppress = false, variant = 0, lastVariant = -1;
  function pickVariant() {
    let v;
    do { v = Math.floor(Math.random() * 3); } while (v === lastVariant);
    lastVariant = v;
    return v;
  }
  function endHold() {
    clearTimeout(holdTimer);
    holdTimer = 0;
    if (holdWrap) { holdWrap.classList.remove('mg-hold', 'mg-v0', 'mg-v1', 'mg-v2'); holdWrap = null; }
  }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function fxNode(layer, cls, x, y, vars) {
    const d = document.createElement('div');
    d.className = cls;
    d.style.left = x + 'em';
    d.style.top = y + 'em';
    if (vars) for (const k in vars) d.style.setProperty(k, vars[k]);
    layer.appendChild(d);
    return d;
  }
  function spark(layer, x, y, size, delay, dur) {
    const d = fxNode(layer, 'mg-sp', x, y, { '--s': size + 'em' });
    d.style.animation = 'mgTwinkle ' + dur + 's ease-out ' + delay + 's both';
    d.innerHTML = '<i></i>';
  }
  function play(wrap, v) {
    const logo = wrap.querySelector('.logo');
    const r = logo.getBoundingClientRect();
    const layer = document.createElement('div');
    layer.className = 'mg-fx';
    layer.style.left = r.left + 'px';
    layer.style.top = r.top + 'px';
    layer.style.fontSize = r.height + 'px';
    document.body.appendChild(layer);
    setTimeout(function () { layer.remove(); }, GO_MS[v] + 200);
    if (v === 0) {
      for (let i = 0; i < 10; i++) {
        const a = Math.random() * Math.PI * 2;
        spark(layer, 1.875 + Math.cos(a) * rnd(1.0, 2.1), 0.5 + Math.sin(a) * rnd(0.42, 0.85), rnd(0.1, 0.24), rnd(0, 0.3), rnd(0.55, 0.8));
      }
    } else if (v === 1) {
      for (let i = 0; i < 9; i++) {
        fxNode(layer, 'mg-puff', rnd(0.25, 3.5), 1.02, { '--s': rnd(0.06, 0.12) + 'em', '--d': (0.1 + rnd(0, 0.16)) + 's', '--dx': rnd(-0.15, 0.15) + 'em', '--dy': rnd(0.25, 0.6) + 'em' });
      }
    } else {
      const orb = fxNode(layer, 'mg-orb', 0.2, 0.5);
      spark(layer, 0.2, 0.5, 0.3, 0, 0.5);
      const t0 = performance.now(), D = 950;
      let lastTrail = 0;
      const step = function (now) {
        const u = Math.min(1, (now - t0) / D);
        const x = 0.2 + 3.9 * u;
        const y = 0.5 - 0.36 * Math.abs(Math.sin(u * Math.PI * 2.2)) * (1 - 0.35 * u);
        orb.style.left = x + 'em';
        orb.style.top = y + 'em';
        orb.style.opacity = u > 0.82 ? String(1 - (u - 0.82) / 0.18) : '1';
        if (now - lastTrail > 32) { lastTrail = now; fxNode(layer, 'mg-tr', x, y, { '--s': rnd(0.05, 0.09) + 'em' }); }
        if (u < 1) requestAnimationFrame(step); else orb.remove();
      };
      requestAnimationFrame(step);
      setTimeout(function () { spark(layer, 4.0, 0.45, 0.24, 0, 0.6); spark(layer, 3.8, 0.7, 0.14, 0.08, 0.5); }, 880);
    }
  }
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  document.querySelectorAll('.brand-wrap').forEach(function (wrap) {
    wrap.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      suppress = false;
      if (wrap.classList.contains('mg-go')) return;
      endHold();
      holdWrap = wrap;
      holdX = e.clientX;
      holdY = e.clientY;
      variant = pickVariant();
      const v = variant;
      wrap.classList.add('mg-hold', 'mg-v' + v);
      holdTimer = setTimeout(function () {
        holdTimer = 0;
        suppress = true;
        wrap.classList.remove('mg-hold');
        holdWrap = null;
        wrap.classList.add('mg-go');
        if (!reduceMotion.matches) play(wrap, v);
        setTimeout(function () { wrap.classList.remove('mg-go', 'mg-v' + v); }, GO_MS[v]);
        openGame(null);
      }, HOLD_MS);
    });
    wrap.addEventListener('pointermove', function (e) {
      if (holdWrap === wrap && Math.hypot(e.clientX - holdX, e.clientY - holdY) > 10) endHold();
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (t) { wrap.addEventListener(t, endHold); });
    wrap.addEventListener('contextmenu', function (e) { if (holdTimer || suppress) e.preventDefault(); });
  });
  document.addEventListener('click', function (e) {
    if (suppress && e.target.closest && e.target.closest('.brand-wrap')) {
      suppress = false;
      e.preventDefault();
      e.stopPropagation();
    }
  }, true);
  window.__mg = { g: g, open: openGame, close: closeGame };
})();
