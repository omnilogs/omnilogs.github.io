
(function () {
  const canvas = document.getElementById('aurora-bg');
  if (!canvas || document.documentElement.classList.contains('raw-mode')) return;
  const ctx = canvas.getContext('2d', { alpha: false });
  const BASE = '#0b0b0f';
  const TWO_PI = Math.PI * 2;

  let w = 0, h = 0, dpr = 1;
  let t = 0;
  let last = 0;
  let running = !document.hidden;
  let lastMove = -1e9;
  // tx/ty: real mouse position. x/y: eased copy. on: 0..1 fade for hover effects.
  const mouse = { tx: 0, ty: 0, x: 0, y: 0, inside: false, on: 0 };

  let lift = 0;
  function point(x, y) {
    if (!mouse.inside && mouse.on < 0.02) { mouse.x = x; mouse.y = y; }
    mouse.tx = x;
    mouse.ty = y;
    mouse.inside = true;
    lastMove = performance.now();
  }
  document.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    clearTimeout(lift);
    point(e.clientX, e.clientY);
  }, { passive: true });

  document.addEventListener('pointerout', function (e) {
    if (e.pointerType === 'touch') return;
    if (!e.relatedTarget) mouse.inside = false;
  });

  // Touch events, not pointer events: they keep arriving while the page scrolls under the finger.
  // Passive listeners, so scrolling and tapping behave exactly as before.
  function touch(e) {
    clearTimeout(lift);
    const f = e.touches[0];
    if (f) point(f.clientX, f.clientY);
  }
  function release(e) {
    if (e.touches.length) { touch(e); return; }
    clearTimeout(lift);
    // linger briefly so that a quick tap is still visible
    lift = setTimeout(function () { mouse.inside = false; }, 450);
  }
  document.addEventListener('touchstart', touch, { passive: true });
  document.addEventListener('touchmove', touch, { passive: true });
  document.addEventListener('touchend', release, { passive: true });
  document.addEventListener('touchcancel', release, { passive: true });

  // Soft light without banding. The washes are computed per pixel in floating point and dithered with a
  // fixed noise tile, so a 5-level gradient reads as a smooth one instead of stacked discs and rings.
  const NOISE = new Float32Array(128 * 128);
  (function () {
    let s = 2463534242;
    for (let i = 0; i < NOISE.length; i++) {
      s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
      NOISE[i] = ((s >>> 0) / 4294967296) - 0.5;
    }
  })();
  // Gaussian washes laid over the base colour. specs: x, y (fractions), r (fraction of the longer side), rgb, a.
  function washBackdrop(target, specs) {
    const W = target.width, H = target.height;
    const g = target.getContext('2d', { alpha: false });
    const img = g.createImageData(W, H);
    const px = img.data;
    const E4 = Math.exp(-4);
    const L = specs.map(function (s) {
      const R = s.r * Math.max(w, h) * dpr, k = 4 / (R * R);
      const cx = s.x * w * dpr, cy = s.y * h * dpr;
      const ex = new Float32Array(W), ey = new Float32Array(H);
      for (let x = 0; x < W; x++) ex[x] = Math.exp(-k * (x + 0.5 - cx) * (x + 0.5 - cx));
      for (let y = 0; y < H; y++) ey[y] = Math.exp(-k * (y + 0.5 - cy) * (y + 0.5 - cy));
      return { ex: ex, ey: ey, rgb: s.rgb, a: s.a };
    });
    let i = 0;
    for (let y = 0; y < H; y++) {
      const row = (y & 127) << 7;
      for (let x = 0; x < W; x++) {
        let r = 11, gr = 11, b = 15;
        for (let n = 0; n < L.length; n++) {
          const v = L[n].ex[x] * L[n].ey[y] - E4;
          if (v > 0) {
            const a = L[n].a * v;
            r += (L[n].rgb[0] - r) * a;
            gr += (L[n].rgb[1] - gr) * a;
            b += (L[n].rgb[2] - b) * a;
          }
        }
        const nz = NOISE[row | (x & 127)];
        px[i++] = r + nz; px[i++] = gr + nz; px[i++] = b + nz; px[i++] = 255;
      }
    }
    g.putImageData(img, 0, 0);
  }
  // A round glow with no visible rim, for drawing additively ('lighter'). add: colour to add at full strength.
  function glowSprite(diam, add, peak) {
    const S = Math.round(diam * dpr);
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d');
    const img = g.createImageData(S, S);
    const px = img.data, m = S / 2;
    let i = 0;
    for (let y = 0; y < S; y++) {
      const row = (y & 127) << 7;
      for (let x = 0; x < S; x++) {
        const dx = (x + 0.5 - m) / m, dy = (y + 0.5 - m) / m;
        const d2 = dx * dx + dy * dy;
        let v = 0;
        if (d2 < 1) { const e = 1 - d2; v = Math.exp(-2.5 * d2) * e * e * peak; }
        const nz = NOISE[row | ((x + 53) & 127)];
        px[i++] = add[0] * v + nz; px[i++] = add[1] * v + nz; px[i++] = add[2] * v + nz; px[i++] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    return c;
  }
  const EFFECTS = {
    aurora: function () {
  // Stardust (internal name: aurora): the drifting particles you have now, redrawn as crisp points in three depths.
  const effect = (function () {
    const halo = document.createElement('canvas');
    halo.width = halo.height = 64;
    const hg = halo.getContext('2d');
    const grad = hg.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(150,96,255,0.55)');
    grad.addColorStop(0.3, 'rgba(145,70,255,0.16)');
    grad.addColorStop(1, 'rgba(145,70,255,0)');
    hg.fillStyle = grad;
    hg.fillRect(0, 0, 64, 64);
    const COLORS = ['150,108,255', '176,132,255', '128,112,240', '196,160,255'];
    const stars = [];
    function make(i) {
      const depth = i % 7 === 0 ? 2 : i % 3 === 0 ? 1 : 0;
      return { fx: Math.random(), fy: Math.random(), depth: depth,
        r: [0.7, 1.1, 1.7][depth] * (0.85 + Math.random() * 0.3),
        vx: (Math.random() - 0.5) * 0.012 * (depth + 1) * 0.6,
        vy: (Math.random() - 0.5) * 0.012 * (depth + 1) * 0.6,
        p: Math.random() * TWO_PI, v: 0.5 + Math.random() * 1.1,
        c: COLORS[i % COLORS.length], ox: 0, oy: 0, ovx: 0, ovy: 0 };
    }
    return {
      maxDpr: 3,
      resize: function () {
        const n = Math.max(60, Math.min(220, Math.round(w * h / 8500)));
        while (stars.length < n) stars.push(make(stars.length));
        stars.length = n;
      },
      draw: function (dt) {
        const vDamp = Math.pow(0.88, dt * 60), pDamp = Math.pow(0.95, dt * 60);
        for (let i = 0; i < stars.length; i++) {
          const s = stars[i];
          s.fx = (s.fx + s.vx * dt + 1) % 1;
          s.fy = (s.fy + s.vy * dt + 1) % 1;
          let x = s.fx * w + s.ox, y = s.fy * h + s.oy;
          let boost = 0;
          if (mouse.on > 0.005) {
            const dx = x - mouse.x, dy = y - mouse.y;
            const d = Math.sqrt(dx * dx + dy * dy);
            if (d < 150 && d > 1) {
              const f = (1 - d / 150) * mouse.on;
              s.ovx += (dx / d) * f * f * 520 * dt;
              s.ovy += (dy / d) * f * f * 520 * dt;
              boost = f;
            }
          }
          s.ox = (s.ox + s.ovx * dt) * pDamp;
          s.oy = (s.oy + s.ovy * dt) * pDamp;
          s.ovx *= vDamp;
          s.ovy *= vDamp;
          x = s.fx * w + s.ox;
          y = s.fy * h + s.oy;
          const tw = 0.5 + 0.5 * Math.sin(t * s.v + s.p);
          const a = Math.min(0.8, [0.13, 0.2, 0.28][s.depth] * (0.55 + 0.75 * tw) + boost * 0.35);
          const r = s.r * (1 + boost * 0.5);
          if (s.depth || boost > 0.05) {
            ctx.globalAlpha = Math.min(1, a * 0.9);
            ctx.drawImage(halo, x - r * 6, y - r * 6, r * 12, r * 12);
            ctx.globalAlpha = 1;
          }
          ctx.fillStyle = 'rgba(' + s.c + ',' + a.toFixed(3) + ')';
          ctx.beginPath();
          ctx.arc(x, y, r, 0, TWO_PI);
          ctx.fill();
        }
      }
    };
  })();
      return effect;
    },
    tide: function () {
  // Ripple (internal name: tide): a quiet dot lattice with a slow swell. Moving the mouse sends ripples across it.
  const effect = (function () {
    const GAP = 26;
    const LEVELS = 14;
    const ripples = [];
    let lx = null, ly = null, lastRipple = -1;
    const backdrop = document.createElement('canvas');
    let glow = null;
    const buckets = [];
    for (let i = 0; i < LEVELS; i++) buckets.push([]);

    return {
      opaque: true,
      resize: function () {
        backdrop.width = canvas.width;
        backdrop.height = canvas.height;
        washBackdrop(backdrop, [
          { x: 0.25, y: 0.2, r: 0.5, rgb: [112, 58, 224], a: 0.045 },
          { x: 0.78, y: 0.85, r: 0.45, rgb: [112, 58, 224], a: 0.045 }
        ]);
        glow = glowSprite(480, [101, 47, 209], 0.045);
      },
      draw: function (dt) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(backdrop, 0, 0);
        if (mouse.on > 0.005) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = mouse.on;
          ctx.drawImage(glow, Math.round(mouse.x * dpr - glow.width / 2), Math.round(mouse.y * dpr - glow.height / 2));
          ctx.globalAlpha = 1;
          ctx.globalCompositeOperation = 'source-over';
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        if (mouse.inside) {
          if (lx === null) { lx = mouse.tx; ly = mouse.ty; }
          const moved = Math.hypot(mouse.tx - lx, mouse.ty - ly);
          if (moved > 46 && t - lastRipple > 0.12) {
            ripples.push({ x: mouse.tx, y: mouse.ty, age: 0, k: Math.min(1, 0.45 + moved / 260) });
            if (ripples.length > 9) ripples.shift();
            lx = mouse.tx; ly = mouse.ty; lastRipple = t;
          }
        } else {
          lx = null;
        }
        for (let i = ripples.length - 1; i >= 0; i--) {
          ripples[i].age += dt;
          if (ripples[i].age > 2.4) ripples.splice(i, 1);
        }

        for (let i = 0; i < LEVELS; i++) buckets[i].length = 0;
        const x0 = (w % GAP) / 2, y0 = (h % GAP) / 2;
        for (let gy = y0; gy <= h; gy += GAP) {
          for (let gx = x0; gx <= w; gx += GAP) {
            const swell = Math.sin(gx * 0.0085 + gy * 0.006 - t * 0.55) * Math.sin(gy * 0.011 - gx * 0.003 + t * 0.32);
            const crest = Math.max(0, swell);
            let x = gx, y = gy - swell * 4;
            let lift = crest * crest * 0.3;
            if (mouse.on > 0.005) {
              const dx = gx - mouse.x, dy = gy - mouse.y;
              const d = Math.sqrt(dx * dx + dy * dy);
              if (d < 150) {
                const f = (1 - d / 150) * (1 - d / 150) * mouse.on;
                x += (dx / (d || 1)) * f * 9;
                y += (dy / (d || 1)) * f * 9;
                lift += f * 0.6;
              }
            }
            for (let i = 0; i < ripples.length; i++) {
              const r = ripples[i];
              const dx = gx - r.x, dy = gy - r.y;
              const d = Math.sqrt(dx * dx + dy * dy);
              const band = d - r.age * 240;
              if (band > 48 || band < -48) continue;
              const env = Math.cos(band / 48 * Math.PI / 2) * (1 - r.age / 2.4) * r.k;
              x += (dx / (d || 1)) * env * 5;
              y += (dy / (d || 1)) * env * 5;
              lift += env * env * 0.5;
            }
            if (lift > 1) lift = 1;
            buckets[Math.min(LEVELS - 1, (lift * LEVELS) | 0)].push(x, y);
          }
        }
        for (let i = 0; i < LEVELS; i++) {
          const list = buckets[i];
          if (!list.length) continue;
          const f = i / (LEVELS - 1);
          const rad = 1 + f * 0.7;
          ctx.fillStyle = 'rgba(' + Math.round(132 + 40 * f) + ',' + Math.round(108 + 36 * f) + ',255,' + (0.11 + f * 0.24).toFixed(3) + ')';
          ctx.beginPath();
          for (let j = 0; j < list.length; j += 2) {
            ctx.moveTo(list[j] + rad, list[j + 1]);
            ctx.arc(list[j], list[j + 1], rad, 0, TWO_PI);
          }
          ctx.fill();
        }
      }
    };
  })();
      return effect;
    },
    contour: function () {
  // Contour: a slowly shifting terrain map. The cursor raises a hill that the lines wrap around.
  const effect = (function () {
    const CELL = 14;
    let cols = 0, rows = 0, field = new Float32Array(0);
    const backdrop = document.createElement('canvas');
    const LEVELS = [-1.35, -0.9, -0.45, 0, 0.45, 0.9, 1.35, 1.8, 2.25];

    function terrain(x, y, s) {
      const u = x * 0.0042, v = y * 0.0042;
      return Math.sin(u * 1.3 + Math.sin(v * 0.9 + s * 0.7) * 1.6 + s * 0.35)
           + Math.sin(v * 1.7 - Math.sin(u * 0.8 - s * 0.5) * 1.4 - s * 0.28) * 0.85
           + Math.sin((u + v) * 0.75 + s * 0.45) * 0.55;
    }

    return {
      opaque: true,
      resize: function () {
        backdrop.width = canvas.width;
        backdrop.height = canvas.height;
        washBackdrop(backdrop, [
          { x: 0.22, y: 0.25, r: 0.55, rgb: [110, 52, 220], a: 0.05 },
          { x: 0.8, y: 0.8, r: 0.5, rgb: [54, 66, 180], a: 0.05 }
        ]);
        cols = Math.ceil(w / CELL) + 1;
        rows = Math.ceil(h / CELL) + 1;
        field = new Float32Array(cols * rows);
      },
      draw: function () {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(backdrop, 0, 0);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const s = t * 0.16;
        for (let j = 0; j < rows; j++) {
          for (let i = 0; i < cols; i++) {
            const x = i * CELL, y = j * CELL;
            let z = terrain(x, y, s);
            if (mouse.on > 0.002) {
              const dx = x - mouse.x, dy = y - mouse.y;
              z += 1.5 * mouse.on * Math.exp(-(dx * dx + dy * dy) / (2 * 105 * 105));
            }
            field[j * cols + i] = z;
          }
        }

        let stroke = 'rgba(146,112,255,0.065)';
        let strong = 'rgba(160,126,255,0.11)';
        if (mouse.on > 0.005) {
          const lit = function (base, peak) {
            const g = ctx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, 260);
            g.addColorStop(0, 'rgba(172,140,255,' + (base + (peak - base) * mouse.on).toFixed(3) + ')');
            g.addColorStop(1, 'rgba(146,112,255,' + base + ')');
            return g;
          };
          stroke = lit(0.065, 0.2);
          strong = lit(0.11, 0.3);
        }

        ctx.lineCap = 'round';
        const paths = [new Path2D(), new Path2D()];
        for (let j = 0; j < rows - 1; j++) {
          for (let i = 0; i < cols - 1; i++) {
            const a = field[j * cols + i], b = field[j * cols + i + 1];
            const d = field[(j + 1) * cols + i], c = field[(j + 1) * cols + i + 1];
            const lo = Math.min(a, b, c, d), hi = Math.max(a, b, c, d);
            const x = i * CELL, y = j * CELL;
            for (let n = 0; n < LEVELS.length; n++) {
              const L = LEVELS[n];
              if (L <= lo || L > hi) continue;
              // crossing points in order: top, right, bottom, left
              const pts = [];
              if ((a < L) !== (b < L)) pts.push(x + CELL * (L - a) / (b - a), y);
              if ((b < L) !== (c < L)) pts.push(x + CELL, y + CELL * (L - b) / (c - b));
              if ((d < L) !== (c < L)) pts.push(x + CELL * (L - d) / (c - d), y + CELL);
              if ((a < L) !== (d < L)) pts.push(x, y + CELL * (L - a) / (d - a));
              const path = paths[n % 4 === 3 ? 1 : 0];
              for (let p = 0; p + 3 < pts.length; p += 4) {
                path.moveTo(pts[p], pts[p + 1]);
                path.lineTo(pts[p + 2], pts[p + 3]);
              }
            }
          }
        }
        ctx.lineWidth = 1;
        ctx.strokeStyle = stroke;
        ctx.stroke(paths[0]);
        ctx.lineWidth = 1;
        ctx.strokeStyle = strong;
        ctx.stroke(paths[1]);
      }
    };
  })();
      return effect;
    }
  };
  function chosenStyle() {
    const s = document.documentElement.dataset.bgStyle;
    return s === 'tide' || s === 'contour' ? s : 'aurora';
  }
  let style = chosenStyle();
  let effect = EFFECTS[style]();

  function resize() {
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return;
    dpr = effect.res || Math.min(window.devicePixelRatio || 1, effect.maxDpr || 2);
    w = rect.width;
    h = rect.height;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    effect.resize();
  }

  document.addEventListener('visibilitychange', function () {
    running = !document.hidden;
    if (running) last = 0;
  });

  if (window.ResizeObserver) {
    new ResizeObserver(resize).observe(canvas);
  } else {
    window.addEventListener('resize', resize);
  }
  resize();

  function draw(dt) {
    const k = 1 - Math.exp(-dt * 7);
    mouse.x += (mouse.tx - mouse.x) * k;
    mouse.y += (mouse.ty - mouse.y) * k;
    mouse.on += ((mouse.inside ? 1 : 0) - mouse.on) * (1 - Math.exp(-dt * 3.5));
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    if (!w || !h) return;
    if (!effect.opaque) {
      ctx.fillStyle = BASE;
      ctx.fillRect(0, 0, w, h);
    }
    effect.draw(dt);
  }

  const rootEl = document.documentElement;
  let looping = false;

  function start() {
    if (looping || rootEl.classList.contains('bg-plain')) return;
    looping = true;
    last = 0;
    requestAnimationFrame(frame);
  }

  function frame(ts) {
    if (rootEl.classList.contains('bg-plain')) { looping = false; return; }
    requestAnimationFrame(frame);
    if (!running) { last = ts; return; }
    if (last && ts - lastMove > 1500 && ts - last < 30) return;
    const dt = last ? Math.min(0.05, (ts - last) / 1000) : 0.016;
    last = ts;
    t += dt;
    draw(dt);
  }
  document.addEventListener('bgchange', start);
  document.addEventListener('bgstyle', function () {
    if (chosenStyle() === style) return;
    style = chosenStyle();
    effect = EFFECTS[style]();
    resize();
    last = 0;
  });
  start();
})();
