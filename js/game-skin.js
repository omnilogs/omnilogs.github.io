
window.__mgSkin = (function () {
  const FONT = '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif';
  const stars = [];
  let seed = 7;
  function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
  [26, 16, 9].forEach(function (n, layer) {
    for (let i = 0; i < n; i++) stars.push({ x: rnd() * 300, y: rnd() * 420, l: layer, p: rnd() * 6.28, s: 0.6 + rnd() * 1.2 });
  });
  const parts = [];
  const sprites = {};
  const hole = { cy: 210 };
  const LABEL = ['', 'Comet trail', 'Aurora trail', 'Rainbow trail', 'Golden trail', 'Green flames', 'Ruby flames', 'Constellation', 'Black hole', 'Thunderstorm', 'Glitch', 'Solar flare', 'Nebula', 'Phoenix', 'Wormhole', 'Supernova', 'Genesis'];
  const RGB = ['176,132,255', '170,210,255', '80,255,190', '255,120,200', '255,206,110', '70,255,130', '255,80,100', '255,226,150', '255,160,70', '150,200,255', '0,255,230', '255,190,80', '255,120,230', '255,130,40', '90,230,255', '255,240,210', '255,255,255'];
  const HALO = ['150,96,255', '150,200,255', '80,255,190', null, '255,206,110', '70,255,130', '255,60,80', '255,226,150', '255,150,60', '160,210,255', '0,255,230', '255,170,60', '255,110,230', '255,120,40', '80,220,255', '255,240,220', null];
  const FLAME = { 5: ['230,255,210', '70,255,130', '20,150,80'], 6: ['255,235,180', '255,80,70', '150,25,55'] };
  const THEMES = [
    { fill: '145,70,255', stroke: '176,132,255', line: '190,150,255', cap: '#c9a8ff', glow: 'rgba(150,96,255,0.95)', floor: '145,70,255' },
    { fill: '40,200,110', stroke: '110,255,160', line: '120,255,170', cap: '#9dffc0', glow: 'rgba(60,255,130,0.95)', floor: '40,220,110' },
    { fill: '220,40,70', stroke: '255,110,120', line: '255,120,130', cap: '#ffb0b8', glow: 'rgba(255,50,80,0.95)', floor: '235,40,70' },
    { fill: '70,90,220', stroke: '150,175,255', line: '170,190,255', cap: '#ffe9a8', glow: 'rgba(255,225,140,0.95)', floor: '80,100,230' },
    { fill: '90,40,160', stroke: '255,150,70', line: '255,160,80', cap: '#ffb066', glow: 'rgba(255,140,50,0.95)', floor: '255,120,40' },
    { fill: '60,110,200', stroke: '150,200,255', line: '160,210,255', cap: '#cfe6ff', glow: 'rgba(130,190,255,0.95)', floor: '70,120,220' },
    { fill: '0,170,170', stroke: '0,255,230', line: '255,60,200', cap: '#7dfff0', glow: 'rgba(255,60,200,0.9)', floor: '0,200,190' },
    { fill: '200,90,20', stroke: '255,200,90', line: '255,210,100', cap: '#fff0b0', glow: 'rgba(255,190,70,0.95)', floor: '255,150,30' },
    { fill: '160,50,170', stroke: '255,140,230', line: '255,150,235', cap: '#ffc2f4', glow: 'rgba(255,110,230,0.95)', floor: '200,60,200' },
    { fill: '190,50,20', stroke: '255,170,60', line: '255,160,50', cap: '#ffd27a', glow: 'rgba(255,120,30,0.95)', floor: '255,90,20' },
    { fill: '20,120,170', stroke: '120,235,255', line: '120,235,255', cap: '#c5f6ff', glow: 'rgba(90,225,255,0.95)', floor: '30,170,230' },
    { fill: '200,200,230', stroke: '255,245,225', line: '255,245,225', cap: '#ffffff', glow: 'rgba(255,240,210,0.95)', floor: '255,235,200' }
  ];

  function theme(g) {
    if (g.tier === 16) {
      const h = (g.t * 60) % 360, c1 = hslRgb(h), c2 = hslRgb((h + 40) % 360);
      return { fill: c1, stroke: c2, line: c2, cap: 'rgb(' + hslRgb((h + 60) % 360) + ')', glow: 'rgba(' + c1 + ',0.95)', floor: c1 };
    }
    return g.tier < 5 ? THEMES[0] : THEMES[g.tier - 4];
  }
  function hslRgb(h) {
    const f = function (n) { const k = (n + h / 30) % 12; return Math.round(255 * (0.64 - 0.36 * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
    return f(0) + ',' + f(8) + ',' + f(4);
  }
  function tierRgb(g, k) { return k === 3 ? hslRgb((g.t * 140) % 360) : k === 16 ? hslRgb((g.t * 90) % 360) : RGB[k]; }
  function mix(a, b, t) { return Math.round(a + (b - a) * t); }
  function mixRgb(a, b, t) {
    const x = a.split(','), y = b.split(',');
    return mix(+x[0], +y[0], t) + ',' + mix(+x[1], +y[1], t) + ',' + mix(+x[2], +y[2], t);
  }
  function rr(a, b) { return a + Math.random() * (b - a); }
  function count(rate, dt) {
    const n = rate * dt, k = Math.floor(n);
    return k + (Math.random() < n - k ? 1 : 0);
  }
  function push(p) {
    if (!p.w) p.w = 0;
    p.max = p.life;
    parts.push(p);
    if (parts.length > 460) parts.shift();
  }
  function sprite(rgb) {
    let s = sprites[rgb];
    if (s) return s;
    s = document.createElement('canvas');
    s.width = s.height = 32;
    const x = s.getContext('2d');
    const gr = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(' + rgb + ',1)');
    gr.addColorStop(0.4, 'rgba(' + rgb + ',0.55)');
    gr.addColorStop(1, 'rgba(' + rgb + ',0)');
    x.fillStyle = gr;
    x.fillRect(0, 0, 32, 32);
    sprites[rgb] = s;
    return s;
  }
  function label(k) { return LABEL[k]; }

  function mgTouchUi() {
    return window.matchMedia('(pointer: coarse)').matches;
  }

  function text(c, s, x, y, size, weight, color, align) {
    c.font = weight + ' ' + size + 'px ' + FONT;
    c.fillStyle = color;
    c.textAlign = align || 'center';
    c.textBaseline = 'middle';
    c.fillText(s, x, y);
  }

  function ribbon(c, pts, w, off) {
    const n = pts.length;
    if (n < 3) return false;
    const L = [], R = [];
    for (let i = 0; i < n; i++) {
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[Math.min(n - 1, i + 1)];
      let dx = p1.x - p0.x, dy = p1.y - p0.y;
      const d = Math.hypot(dx, dy) || 1;
      dx /= d; dy /= d;
      const f = (i + 1) / n, o = off ? off(i, f) : 0, hw = w(f) / 2;
      L.push([pts[i].x - dy * (o + hw), pts[i].y + dx * (o + hw)]);
      R.push([pts[i].x - dy * (o - hw), pts[i].y + dx * (o - hw)]);
    }
    c.beginPath();
    c.moveTo(L[0][0], L[0][1]);
    for (let i = 1; i < n; i++) c.lineTo(L[i][0], L[i][1]);
    for (let i = n - 1; i >= 0; i--) c.lineTo(R[i][0], R[i][1]);
    c.closePath();
    return true;
  }
  function fade(c, pts, stops) {
    const gr = c.createLinearGradient(pts[0].x, 0, pts[pts.length - 1].x + 0.01, 0);
    for (let i = 0; i < stops.length; i++) gr.addColorStop(stops[i][0], stops[i][1]);
    return gr;
  }
  function cross(c, x, y, s) {
    c.beginPath();
    c.moveTo(x - s, y); c.lineTo(x + s, y);
    c.moveTo(x, y - s); c.lineTo(x, y + s);
    c.stroke();
  }

  function drawTrail(c, g, a) {
    const t = g.tier;
    if (t === 0) {
      const n = g.trail.length;
      for (let i = 0; i < n; i++) {
        const q = g.trail[i], f = (i + 1) / n;
        c.fillStyle = 'rgba(176,132,255,' + (f * 0.35).toFixed(3) + ')';
        c.beginPath(); c.arc(q.x, q.y, 1.5 + f * 5, 0, 6.2832); c.fill();
      }
      return;
    }
    const pts = g.trail.concat([{ x: a.BX, y: g.y }]);
    const n = pts.length;
    if (n < 4 || pts[n - 1].x - pts[0].x < 2) return;
    c.save();
    if (t === 1) {
      ribbon(c, pts, function (f) { return 11 * Math.pow(f, 1.5) + 0.3; });
      c.shadowColor = 'rgba(150,200,255,0.8)';
      c.shadowBlur = 8;
      c.fillStyle = fade(c, pts, [[0, 'rgba(120,170,255,0)'], [0.6, 'rgba(170,210,255,0.4)'], [1, 'rgba(245,250,255,0.95)']]);
      c.fill();
    } else if (t === 2) {
      c.globalCompositeOperation = 'lighter';
      const cols = ['77,255,176', '90,200,255', '190,110,255'];
      for (let k = 0; k < 3; k++) {
        ribbon(c, pts, function (f) { return 7 * Math.pow(f, 1.2) + 0.2; }, function (i, f) { return Math.sin(g.t * 5 + i * 0.45 + k * 2.1) * (1.5 + f * 6); });
        c.fillStyle = 'rgba(' + cols[k] + ',0.3)';
        c.fill();
      }
    } else if (t === 3) {
      const B = ['#ff4d4d', '#ff9f43', '#ffe24d', '#5dff7a', '#4da6ff', '#b06cff'];
      const bw = function (f) { return (0.7 + f * 1.5) * Math.min(1, f * 6); };
      c.globalAlpha = 0.92;
      for (let k = 0; k < 6; k++) {
        ribbon(c, pts, bw, function (i, f) { return (k - 2.5) * bw(f); });
        c.fillStyle = B[k];
        c.fill();
      }
    } else if (t === 4) {
      ribbon(c, pts, function (f) { return 10 * Math.pow(f, 1.3) + 0.2; });
      c.shadowColor = 'rgba(255,190,80,0.9)';
      c.shadowBlur = 9;
      c.fillStyle = fade(c, pts, [[0, 'rgba(255,150,50,0)'], [0.6, 'rgba(255,200,90,0.55)'], [1, 'rgba(255,236,170,0.95)']]);
      c.fill();
      c.shadowBlur = 0;
      ribbon(c, pts, function (f) { return 3 * f; });
      c.fillStyle = 'rgba(255,255,255,0.55)';
      c.fill();
    } else if (t === 5 || t === 6) {
      const col = t === 5 ? '120,255,170' : '255,110,110';
      ribbon(c, pts, function (f) { return 6 * f; });
      c.fillStyle = fade(c, pts, [[0, 'rgba(' + col + ',0)'], [1, 'rgba(' + col + ',0.4)']]);
      c.fill();
    } else if (t === 7) {
      c.globalCompositeOperation = 'lighter';
      c.strokeStyle = 'rgba(255,233,168,0.4)';
      c.lineWidth = 0.8;
      c.beginPath();
      for (let i = n - 1; i >= 0; i -= 3) { if (i === n - 1) c.moveTo(pts[i].x, pts[i].y); else c.lineTo(pts[i].x, pts[i].y); }
      c.stroke();
      for (let i = n - 1; i >= 0; i -= 3) {
        const f = (i + 1) / n, tw = 0.55 + 0.45 * Math.sin(g.t * 6 + i);
        c.strokeStyle = 'rgba(255,240,200,' + (tw * (0.3 + 0.7 * f)).toFixed(3) + ')';
        c.lineWidth = 1;
        cross(c, pts[i].x, pts[i].y, 1.5 + f * 3.5);
        c.fillStyle = c.strokeStyle;
        c.beginPath(); c.arc(pts[i].x, pts[i].y, 0.8 + f * 1.2, 0, 6.2832); c.fill();
      }
    } else if (t === 8) {
      ribbon(c, pts, function (f) { return 5 * f; });
      c.fillStyle = fade(c, pts, [[0, 'rgba(255,150,70,0)'], [1, 'rgba(255,190,110,0.6)']]);
      c.fill();
    } else if (t >= 9) {
      mythTrail(c, g, pts, n);
    }
    c.restore();
  }

  function drawParts(c, g) {
    c.save();
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i], u = 1 - p.life / p.max;
      if (p.k === 'd') {
        c.globalCompositeOperation = 'source-over';
        c.fillStyle = 'rgba(' + (p.col || '212,181,255') + ',' + Math.max(0, p.life / p.max * 0.8).toFixed(3) + ')';
        c.beginPath(); c.arc(p.x, p.y, p.s || 1.4, 0, 6.2832); c.fill();
        continue;
      }
      c.globalCompositeOperation = 'lighter';
      if (p.k === 'f') {
        const img = sprite(p.pal[u < 0.2 ? 0 : u < 0.6 ? 1 : 2]);
        const sz = p.s * (1.15 - 0.55 * u) * 2.6;
        c.globalAlpha = (1 - u) * 0.85;
        c.drawImage(img, p.x - sz / 2, p.y - sz / 2, sz, sz);
        c.globalAlpha = 1;
      } else if (p.k === 'e') {
        c.fillStyle = 'rgba(255,190,120,' + Math.max(0, (1 - u) * (0.6 + 0.4 * Math.sin(g.t * 40 + p.ph))).toFixed(3) + ')';
        c.beginPath(); c.arc(p.x, p.y, 1.1, 0, 6.2832); c.fill();
      } else if (p.k === 'g') {
        c.fillStyle = 'rgba(255,214,102,' + Math.max(0, 1 - u).toFixed(3) + ')';
        c.beginPath(); c.arc(p.x, p.y, 1.3, 0, 6.2832); c.fill();
      } else if (p.k === 't') {
        const al = Math.sin(Math.PI * u).toFixed(3);
        c.strokeStyle = 'rgba(' + p.col + ',' + al + ')';
        c.lineWidth = 0.9;
        cross(c, p.x, p.y, p.s);
      } else if (p.k === 'k') {
        c.strokeStyle = 'rgba(' + p.col + ',' + Math.max(0, p.life / p.max).toFixed(3) + ')';
        c.lineWidth = 1.1;
        c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * 0.04, p.y - p.vy * 0.04); c.stroke();
      } else if (p.k === 'q') {
        c.fillStyle = 'rgba(' + p.col + ',' + (Math.max(0, p.life / p.max) * (srnd(g.t * 30 + i) > 0.3 ? 1 : 0.3)).toFixed(3) + ')';
        c.fillRect(p.x, p.y, p.s, p.s);
      } else if (p.k === 'n') {
        c.globalAlpha = Math.sin(Math.PI * u) * 0.4;
        const sz = p.s * (0.6 + 0.9 * u) * 2;
        c.drawImage(sprite(p.col), p.x - sz / 2, p.y - sz / 2, sz, sz);
        c.globalAlpha = 1;
      } else if (p.k === 'r') {
        c.strokeStyle = 'rgba(' + p.col + ',' + ((1 - u) * 0.8).toFixed(3) + ')';
        c.lineWidth = 0.4 + 1.4 * (1 - u);
        c.beginPath();
        if (p.wh) c.ellipse(p.x, p.y, p.r * 0.45, p.r, 0, 0, 6.2832); else c.arc(p.x, p.y, p.r, 0, 6.2832);
        c.stroke();
      } else if (p.k === 's') {
        const k = Math.max(0, Math.min(1, (p.r - 8) / 66));
        const tx = 88 + Math.cos(p.a - 0.3) * (p.r + 2.5), ty = hole.cy + Math.sin(p.a - 0.3) * (p.r + 2.5) * 0.8;
        c.strokeStyle = 'rgba(' + mixRgb('255,214,160', '170,110,255', k) + ',' + Math.min(1, u * 4).toFixed(3) + ')';
        c.lineWidth = 1.3;
        c.beginPath(); c.moveTo(tx, ty); c.lineTo(p.x, p.y); c.stroke();
      }
    }
    c.restore();
  }

  function drawOrb(c, g, a) {
    const x = a.BX, y = g.y, t = g.tier;
    if (t >= 9) { mythOrb(c, g, a); return; }
    if (t === 8) {
      c.save();
      c.translate(x, y);
      c.rotate(-0.32);
      c.scale(1, 0.34);
      const gr = c.createRadialGradient(0, 0, 9, 0, 0, 27);
      gr.addColorStop(0, 'rgba(255,230,170,0)');
      gr.addColorStop(0.25, 'rgba(255,200,120,0.95)');
      gr.addColorStop(0.6, 'rgba(210,100,255,0.55)');
      gr.addColorStop(1, 'rgba(120,40,200,0)');
      c.fillStyle = gr;
      c.beginPath(); c.arc(0, 0, 27, 0, 6.2832); c.fill();
      c.restore();
      c.save();
      c.shadowColor = 'rgba(255,170,90,0.9)';
      c.shadowBlur = 14;
      c.fillStyle = '#000';
      c.beginPath(); c.arc(x, y, 8.5, 0, 6.2832); c.fill();
      c.restore();
      c.save();
      c.strokeStyle = 'rgba(255,232,196,0.9)';
      c.lineWidth = 1.2;
      c.beginPath(); c.arc(x, y, 9.8, 0, 6.2832); c.stroke();
      c.translate(x, y);
      c.rotate(-0.32);
      c.scale(1, 0.34);
      c.beginPath();
      c.rect(-30, 0, 60, 30);
      c.clip();
      c.fillStyle = gr;
      c.beginPath(); c.arc(0, 0, 27, 0, 6.2832); c.fill();
      c.restore();
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.strokeStyle = 'rgba(255,240,210,0.8)';
      c.lineWidth = 1.5;
      const ang = g.t * 6;
      c.beginPath(); c.ellipse(x, y, 19, 6.5, -0.32, ang, ang + 0.9); c.stroke();
      c.beginPath(); c.ellipse(x, y, 19, 6.5, -0.32, ang + Math.PI, ang + Math.PI + 0.9); c.stroke();
      c.restore();
      return;
    }
    const halo = t === 3 ? hslRgb((g.t * 140) % 360) : HALO[t];
    c.save();
    c.shadowColor = 'rgba(' + halo + ',0.95)';
    c.shadowBlur = 18;
    if (t === 6) {
      c.translate(x, y);
      c.rotate(g.t * 2);
      const gr = c.createLinearGradient(-9, -9, 9, 9);
      gr.addColorStop(0, '#ff9a9a');
      gr.addColorStop(1, '#b8102f');
      c.fillStyle = gr;
      c.beginPath(); c.moveTo(0, -10); c.lineTo(8, 0); c.lineTo(0, 10); c.lineTo(-8, 0); c.closePath(); c.fill();
      c.shadowBlur = 0;
      c.strokeStyle = 'rgba(255,215,220,0.9)';
      c.lineWidth = 1;
      c.stroke();
      c.fillStyle = 'rgba(255,255,255,0.75)';
      c.beginPath(); c.moveTo(0, -5); c.lineTo(3, 0); c.lineTo(0, 3); c.lineTo(-3, 0); c.closePath(); c.fill();
      c.restore();
      return;
    }
    c.fillStyle = t === 5 ? '#eaffef' : '#f1e8ff';
    c.beginPath(); c.arc(x, y, 7.5, 0, 6.2832); c.fill();
    c.restore();
    c.fillStyle = '#ffffff';
    c.beginPath(); c.arc(x, y, 3.5, 0, 6.2832); c.fill();
    if (t === 3) {
      c.strokeStyle = 'rgba(' + halo + ',0.85)';
      c.lineWidth = 1.4;
      c.beginPath(); c.arc(x, y, 11.5, 0, 6.2832); c.stroke();
    } else if (t === 4) {
      c.save();
      c.strokeStyle = 'rgba(255,214,102,0.75)';
      c.lineWidth = 1;
      for (let k = 0; k < 8; k++) {
        const an = g.t * 1.6 + k * Math.PI / 4, r1 = 10, r2 = 14.5 + 2 * Math.sin(g.t * 5 + k);
        c.beginPath(); c.moveTo(x + Math.cos(an) * r1, y + Math.sin(an) * r1); c.lineTo(x + Math.cos(an) * r2, y + Math.sin(an) * r2); c.stroke();
      }
      c.restore();
    } else if (t === 7) {
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.strokeStyle = 'rgba(255,240,200,0.85)';
      c.lineWidth = 1;
      cross(c, x, y, 16 + 2 * Math.sin(g.t * 4));
      for (let k = 0; k < 3; k++) {
        const an = g.t * 3 + k * 2.094;
        const ox = x + Math.cos(an) * 16, oy = y + Math.sin(an) * 16;
        c.fillStyle = 'rgba(255,236,170,0.95)';
        c.beginPath(); c.arc(ox, oy, 1.7, 0, 6.2832); c.fill();
        c.strokeStyle = 'rgba(255,236,170,0.6)';
        cross(c, ox, oy, 3.2);
      }
      c.restore();
    }
  }

  const ev = { next: 1.5, life: 0, max: 1, x: 150, y: 60, seed: 1 };
  const GALAXY = [];
  for (let i = 0; i < 190; i++) {
    const r = 6 + rnd() * 124;
    GALAXY.push({ r: r, a: (i % 3) * 2.0944 + r * 0.045 + rnd() * 0.4, h: rnd() * 60, s: 0.5 + rnd() * 1.1 });
  }
  const STAR_TINT = { 9: '170,200,255', 10: '120,255,240', 11: '255,220,160', 12: '255,170,240', 13: '255,200,140', 14: '150,235,255', 15: '255,248,230' };
  const FL = {
    11: ['255,250,220', '255,190,60', '200,60,10'],
    13: ['255,245,190', '255,150,40', '170,30,30'],
    15: ['255,255,255', '170,200,255', '90,110,220']
  };
  const NEB = ['255,110,230', '90,220,255', '170,110,255'];

  function srnd(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function bolt(c, x0, y0, x1, y1, seg, amp, seed) {
    const dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d;
    c.beginPath();
    c.moveTo(x0, y0);
    for (let i = 1; i < seg; i++) {
      const f = i / seg, o = (srnd(seed + i * 3.1) - 0.5) * 2 * amp;
      c.lineTo(x0 + dx * f + nx * o, y0 + dy * f + ny * o);
    }
    c.lineTo(x1, y1);
  }
  function starTint(g) { return g.tier === 16 ? hslRgb((g.t * 60) % 360) : (STAR_TINT[g.tier] || null); }
  function ring(x, y, vr, life, col, w, wh) { push({ k: 'r', x: x, y: y, r: 4, vr: vr, life: life, w: w, col: col, wh: wh }); }
  function radial(g, n, pal, s0, s1, z0, z1) {
    for (let i = 0; i < n; i++) {
      const an = Math.random() * 6.2832, sp = rr(s0, s1);
      push({ k: 'f', x: 88, y: g.y, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp, life: rr(0.5, 0.9), w: 0.2, s: rr(z0, z1), ph: rr(0, 6.28), pal: pal });
    }
  }
  function fire(life, next) { ev.life = life; ev.max = life; ev.next = next; ev.seed = Math.floor(Math.random() * 1000); }

  function mythUpdate(g, dt) {
    if (ev.life > 0) ev.life -= dt;
    const t = g.tier, y = g.y;
    if (t < 9) return;
    ev.next -= dt;
    if (ev.next <= 0) {
      if (t === 9) { fire(0.2, rr(1.8, 3.4)); ev.x = rr(40, 260); }
      else if (t === 10) fire(0.18, rr(1.1, 2.2));
      else if (t === 11) { fire(0.4, rr(2, 3.4)); radial(g, 34, FL[11], 70, 150, 8, 13); }
      else if (t === 12) { fire(0.9, rr(1.6, 3)); ev.x = rr(0, 120); ev.y = rr(20, 180); }
      else if (t === 13) { fire(0.5, rr(3, 4.6)); radial(g, 60, FL[13], 60, 170, 8, 14); ring(88, y, 150, 0.8, '255,170,60', 0, false); }
      else if (t === 14) { fire(0.3, rr(2.2, 3.4)); for (let i = 0; i < 3; i++) ring(88, y, 90 + i * 55, 1, '120,235,255', 0.4, true); }
      else if (t === 15) { fire(0.35, 1.3); ring(88, y, 170, 0.9, '255,245,220', 0, false); ring(88, y, 110, 0.9, '255,205,130', 0, false); }
      else {
        fire(0.4, 2);
        const h = (g.t * 60) % 360;
        ring(88, y, 160, 1, hslRgb(h), 0, false);
        for (let i = 0; i < 36; i++) { const an = Math.random() * 6.2832, sp = rr(60, 170); push({ k: 't', x: 88, y: y, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp, life: rr(0.6, 1.1), w: 0.3, s: rr(2, 4.5), col: hslRgb(Math.random() * 360) }); }
      }
    }
    if (g.state !== 'play') return;
    if (t === 9) {
      for (let i = count(46, dt); i > 0; i--) push({ k: 'k', x: 84, y: y + rr(-6, 6), vx: -rr(40, 130), vy: rr(-70, 70), life: rr(0.2, 0.45), w: 0.4, col: '205,228,255' });
    } else if (t === 10) {
      const cols = ['0,255,230', '255,50,200', '255,255,255'];
      for (let i = count(44, dt); i > 0; i--) push({ k: 'q', x: 84, y: y + rr(-9, 9), vx: -rr(10, 70), vy: rr(-20, 20), life: rr(0.3, 0.7), w: 0.6, s: rr(1.5, 4), col: cols[Math.floor(Math.random() * 3)] });
    } else if (t === 11) {
      for (let i = count(150, dt); i > 0; i--) push({ k: 'f', x: 84 + rr(-2, 2), y: y + rr(-4, 4), vx: rr(-28, 28), vy: rr(-45, 25), life: rr(0.4, 0.8), w: 0.7, s: rr(8, 13), ph: rr(0, 6.28), pal: FL[11] });
      for (let i = count(16, dt); i > 0; i--) push({ k: 'e', x: 84, y: y + rr(-4, 4), vx: rr(-25, 25), vy: -rr(30, 90), life: rr(0.8, 1.4), w: 0.5, ph: rr(0, 6.28) });
      for (let i = count(8, dt); i > 0; i--) push({ k: 'e', x: rr(0, 300), y: 396, vx: -rr(0, 20), vy: -rr(30, 80), life: rr(1.2, 2.2), w: 0.5, ph: rr(0, 6.28) });
    } else if (t === 12) {
      for (let i = count(14, dt); i > 0; i--) push({ k: 'n', x: 84 + rr(-4, 4), y: y + rr(-8, 8), vx: -rr(5, 20), vy: rr(-10, 10), life: rr(1, 1.8), w: 0.5, s: rr(14, 26), col: NEB[Math.floor(Math.random() * 3)] });
      for (let i = count(16, dt); i > 0; i--) push({ k: 't', x: 84 + rr(-4, 4), y: y + rr(-12, 12), vx: -rr(10, 30), vy: rr(-10, 10), life: rr(0.6, 1.1), w: 0.6, s: rr(2, 4), col: '255,220,250' });
    } else if (t === 13) {
      for (let i = count(200, dt); i > 0; i--) push({ k: 'f', x: 84 + rr(-3, 3), y: y + rr(-5, 5), vx: rr(-20, 20), vy: -rr(20, 80), life: rr(0.45, 0.9), w: 0.7, s: rr(8, 14), ph: rr(0, 6.28), pal: FL[13] });
      for (let i = count(30, dt); i > 0; i--) push({ k: 'e', x: 84 + rr(-3, 3), y: y + rr(-5, 5), vx: rr(-30, 30), vy: -rr(40, 110), life: rr(0.9, 1.6), w: 0.5, ph: rr(0, 6.28) });
      for (let i = count(8, dt); i > 0; i--) push({ k: 'e', x: rr(0, 300), y: 396, vx: -rr(0, 20), vy: -rr(30, 80), life: rr(1.2, 2.2), w: 0.5, ph: rr(0, 6.28) });
    } else if (t === 14) {
      for (let i = count(2.4, dt); i > 0; i--) ring(84, y, rr(50, 70), 1, '120,235,255', 0.6, true);
      for (let i = count(40, dt); i > 0; i--) push({ k: 'k', x: 300 + rr(0, 20), y: rr(0, 400), vx: -rr(260, 420), vy: 0, life: rr(0.25, 0.5), w: 0, col: '150,235,255' });
    } else if (t === 15) {
      for (let i = count(80, dt); i > 0; i--) push({ k: 'k', x: 84, y: y + rr(-5, 5), vx: -rr(30, 170), vy: rr(-90, 90), life: rr(0.3, 0.6), w: 0.4, col: '255,240,210' });
      for (let i = count(80, dt); i > 0; i--) push({ k: 'f', x: 84 + rr(-2, 2), y: y + rr(-4, 4), vx: rr(-20, 20), vy: rr(-40, 40), life: rr(0.35, 0.7), w: 0.7, s: rr(6, 10), ph: rr(0, 6.28), pal: FL[15] });
    } else {
      for (let i = count(34, dt); i > 0; i--) push({ k: 't', x: 84 + rr(-4, 4), y: y + rr(-10, 10), vx: -rr(10, 40), vy: rr(-16, 16), life: rr(0.6, 1.2), w: 0.6, s: rr(2, 4.5), col: hslRgb(Math.random() * 360) });
      for (let i = count(70, dt); i > 0; i--) push({ k: 'd', x: 84 + rr(-3, 3), y: y + rr(-6, 6), vx: -rr(10, 50), vy: rr(-30, 30), life: rr(0.4, 0.9), w: 0.5, s: rr(1, 2), col: hslRgb(Math.random() * 360) });
      for (let i = count(9, dt); i > 0; i--) push({ k: 'n', x: 84 + rr(-4, 4), y: y + rr(-6, 6), vx: -rr(5, 20), vy: rr(-10, 10), life: rr(1, 1.7), w: 0.5, s: rr(14, 24), col: hslRgb(Math.random() * 360) });
    }
  }

  function mythTrail(c, g, pts, n) {
    const t = g.tier;
    if (t === 9) {
      c.globalCompositeOperation = 'lighter';
      ribbon(c, pts, function (f) { return 5 * f; });
      c.fillStyle = fade(c, pts, [[0, 'rgba(90,140,255,0)'], [1, 'rgba(140,190,255,0.35)']]);
      c.fill();
      const q = Math.floor(g.t * 22), o = pts[n - 1];
      for (let k = 0; k < 4; k++) {
        const j = pts[Math.max(0, n - 1 - (6 + k * 7))];
        bolt(c, o.x, o.y, j.x, j.y + (srnd(q + k * 7) - 0.5) * 16, 8, 5 + k * 1.5, q * 13 + k * 17);
        c.strokeStyle = 'rgba(215,232,255,' + (0.95 - k * 0.18).toFixed(2) + ')';
        c.lineWidth = 1.5 - k * 0.25;
        c.shadowColor = 'rgba(120,170,255,0.95)';
        c.shadowBlur = 9;
        c.stroke();
      }
    } else if (t === 10) {
      c.globalCompositeOperation = 'lighter';
      const q = Math.floor(g.t * 24);
      for (let i = 0; i < n; i += 2) {
        const f = (i + 1) / n, s = 2 + f * 4, jx = (srnd(q + i) - 0.5) * 3, jy = (srnd(q * 2 + i * 1.7) - 0.5) * 10 * f;
        c.fillStyle = 'rgba(0,255,230,' + (0.6 * f).toFixed(3) + ')';
        c.fillRect(pts[i].x - 1.5 + jx, pts[i].y + jy - s / 2, s + 3, s);
        c.fillStyle = 'rgba(255,50,200,' + (0.6 * f).toFixed(3) + ')';
        c.fillRect(pts[i].x + 2.5 - jx, pts[i].y - jy * 0.6 - s / 2, s + 3, s * 0.8);
        if (srnd(q + i * 5) > 0.7) { c.fillStyle = 'rgba(255,255,255,' + (0.85 * f).toFixed(3) + ')'; c.fillRect(pts[i].x, pts[i].y - s / 2, s * 2.6, 1.5); }
      }
    } else if (t === 11) {
      ribbon(c, pts, function (f) { return 11 * Math.pow(f, 1.3) + 0.3; });
      c.shadowColor = 'rgba(255,150,40,0.95)';
      c.shadowBlur = 10;
      c.fillStyle = fade(c, pts, [[0, 'rgba(255,110,20,0)'], [0.6, 'rgba(255,170,50,0.6)'], [1, 'rgba(255,250,220,0.95)']]);
      c.fill();
      c.shadowBlur = 0;
      c.globalCompositeOperation = 'lighter';
      c.lineWidth = 1.3;
      for (let i = n - 1, k = 0; i >= 6; i -= 5, k++) {
        const a0 = pts[i], a1 = pts[i - 5], f = (i + 1) / n;
        const h = (10 + 9 * Math.sin(g.t * 4 + i)) * f * (k % 2 ? -1 : 1);
        c.strokeStyle = 'rgba(255,175,60,' + (0.8 * f).toFixed(3) + ')';
        c.beginPath();
        c.moveTo(a0.x, a0.y);
        c.quadraticCurveTo((a0.x + a1.x) / 2, (a0.y + a1.y) / 2 - h * 2, a1.x, a1.y);
        c.stroke();
      }
    } else if (t === 12) {
      c.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 3; k++) {
        ribbon(c, pts, function (f) { return (11 + k * 2) * Math.pow(f, 1.1) + 0.5; }, function (i, f) { return Math.sin(g.t * 2 + i * 0.25 + k * 2) * (2 + f * 8); });
        c.fillStyle = 'rgba(' + NEB[k] + ',0.17)';
        c.fill();
      }
    } else if (t === 13) {
      ribbon(c, pts, function (f) { return 13 * Math.pow(f, 1.2) + 0.3; });
      c.shadowColor = 'rgba(255,110,30,0.9)';
      c.shadowBlur = 12;
      c.fillStyle = fade(c, pts, [[0, 'rgba(190,30,30,0)'], [0.5, 'rgba(255,120,40,0.5)'], [1, 'rgba(255,230,140,0.9)']]);
      c.fill();
      c.shadowBlur = 0;
      ribbon(c, pts, function (f) { return 3.5 * f; });
      c.fillStyle = 'rgba(255,250,215,0.6)';
      c.fill();
    } else if (t === 14) {
      c.globalCompositeOperation = 'lighter';
      ribbon(c, pts, function (f) { return 4 * f; });
      c.fillStyle = fade(c, pts, [[0, 'rgba(60,200,255,0)'], [1, 'rgba(200,250,255,0.7)']]);
      c.fill();
      c.lineWidth = 1.1;
      for (let i = n - 1; i >= 0; i -= 3) {
        const f = (i + 1) / n, r = 3 + (1 - f) * 15;
        c.strokeStyle = 'rgba(120,235,255,' + (f * 0.75).toFixed(3) + ')';
        c.beginPath(); c.ellipse(pts[i].x, pts[i].y, r * 0.45, r, 0, 0, 6.2832); c.stroke();
      }
    } else if (t === 15) {
      ribbon(c, pts, function (f) { return 13 * Math.pow(f, 1.2) + 0.3; });
      c.shadowColor = 'rgba(255,240,200,0.95)';
      c.shadowBlur = 14;
      c.fillStyle = fade(c, pts, [[0, 'rgba(120,160,255,0)'], [0.6, 'rgba(255,220,150,0.5)'], [1, 'rgba(255,255,255,0.95)']]);
      c.fill();
      c.shadowBlur = 0;
      ribbon(c, pts, function (f) { return 4 * f; });
      c.fillStyle = 'rgba(255,255,255,0.9)';
      c.fill();
    } else {
      c.globalCompositeOperation = 'lighter';
      c.lineCap = 'round';
      for (let i = 0; i < n - 1; i++) {
        const f = (i + 1) / n, h = (i * 14 + g.t * 120) % 360;
        c.strokeStyle = 'hsla(' + h.toFixed(0) + ',100%,62%,' + (f * 0.85).toFixed(3) + ')';
        c.lineWidth = 1 + f * 10;
        c.beginPath(); c.moveTo(pts[i].x, pts[i].y); c.lineTo(pts[i + 1].x, pts[i + 1].y); c.stroke();
      }
      c.strokeStyle = 'rgba(255,255,255,0.7)';
      c.lineWidth = 1.6;
      c.beginPath();
      for (let i = 0; i < n; i++) { if (i === 0) c.moveTo(pts[i].x, pts[i].y); else c.lineTo(pts[i].x, pts[i].y); }
      c.stroke();
    }
  }

  function mythOrb(c, g, a) {
    const x = a.BX, y = g.y, t = g.tier;
    c.save();
    if (t === 9) {
      c.globalCompositeOperation = 'lighter';
      const q = Math.floor(g.t * 26);
      for (let k = 0; k < 7; k++) {
        const an = srnd(q + k) * 6.2832, l = 13 + srnd(q + k * 3) * 10;
        bolt(c, x, y, x + Math.cos(an) * l, y + Math.sin(an) * l, 4, 3, q + k * 9);
        c.strokeStyle = 'rgba(205,228,255,0.9)';
        c.lineWidth = 1.1;
        c.shadowColor = 'rgba(120,170,255,1)';
        c.shadowBlur = 8;
        c.stroke();
      }
      c.globalCompositeOperation = 'source-over';
      c.shadowColor = 'rgba(140,190,255,1)';
      c.shadowBlur = 18;
      c.fillStyle = '#e8f3ff';
      c.beginPath(); c.arc(x, y, 7.5, 0, 6.2832); c.fill();
      c.shadowBlur = 0;
      c.fillStyle = '#fff';
      c.beginPath(); c.arc(x, y, 3.5, 0, 6.2832); c.fill();
    } else if (t === 10) {
      const q = Math.floor(g.t * 20), jx = (srnd(q) - 0.5) * 3, jy = (srnd(q + 9) - 0.5) * 3;
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = 'rgba(0,255,230,0.85)';
      c.beginPath(); c.arc(x - 3 + jx, y + jy, 7, 0, 6.2832); c.fill();
      c.fillStyle = 'rgba(255,50,200,0.85)';
      c.beginPath(); c.arc(x + 3 - jx, y - jy, 7, 0, 6.2832); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.9)';
      c.beginPath(); c.arc(x, y, 5.5, 0, 6.2832); c.fill();
      if (srnd(q * 3) > 0.55) { c.fillStyle = 'rgba(255,255,255,0.9)'; c.fillRect(x - 16, y + (srnd(q * 5) - 0.5) * 12, 32, 1.6); }
    } else if (t === 11) {
      c.globalCompositeOperation = 'lighter';
      c.lineCap = 'round';
      for (let k = 0; k < 14; k++) {
        const an = g.t * 0.8 + k * 0.4488, l = 9 + 4 + 7 * (0.5 + 0.5 * Math.sin(g.t * 6 + k * 2.3));
        c.strokeStyle = 'rgba(255,190,70,0.8)';
        c.lineWidth = 1.5;
        c.beginPath(); c.moveTo(x + Math.cos(an) * 9, y + Math.sin(an) * 9); c.lineTo(x + Math.cos(an) * (9 + l), y + Math.sin(an) * (9 + l)); c.stroke();
      }
      const gr = c.createRadialGradient(x, y, 0, x, y, 13);
      gr.addColorStop(0, 'rgba(255,255,240,1)');
      gr.addColorStop(0.55, 'rgba(255,210,90,0.95)');
      gr.addColorStop(1, 'rgba(255,120,20,0)');
      c.fillStyle = gr;
      c.beginPath(); c.arc(x, y, 13, 0, 6.2832); c.fill();
      c.globalCompositeOperation = 'source-over';
      c.fillStyle = '#fffbe8';
      c.beginPath(); c.arc(x, y, 5.5, 0, 6.2832); c.fill();
    } else if (t === 12) {
      c.shadowColor = 'rgba(255,110,230,0.95)';
      c.shadowBlur = 20;
      c.fillStyle = '#ffe9fb';
      c.beginPath(); c.arc(x, y, 7.5, 0, 6.2832); c.fill();
      c.shadowBlur = 0;
      c.fillStyle = '#fff';
      c.beginPath(); c.arc(x, y, 3.5, 0, 6.2832); c.fill();
      c.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 4; k++) {
        const an = g.t * 2.2 + k * 1.5708, ox = x + Math.cos(an) * 15, oy = y + Math.sin(an) * 10;
        c.fillStyle = 'rgba(' + NEB[k % 3] + ',0.95)';
        c.beginPath(); c.arc(ox, oy, 2, 0, 6.2832); c.fill();
        c.strokeStyle = 'rgba(' + NEB[k % 3] + ',0.6)';
        c.lineWidth = 0.9;
        cross(c, ox, oy, 4);
      }
      c.strokeStyle = 'rgba(255,230,252,0.8)';
      c.lineWidth = 1;
      cross(c, x, y, 13 + 2 * Math.sin(g.t * 4));
    } else if (t === 13) {
      const fl = Math.sin(g.t * 13);
      c.globalCompositeOperation = 'lighter';
      c.lineCap = 'round';
      for (let sd = -1; sd <= 1; sd += 2) {
        for (let k = 0; k < 6; k++) {
          const th = Math.PI + sd * (0.3 + k * 0.25 + 0.32 * fl), L = 34 - k * 3.2;
          const ex = x + Math.cos(th) * L, ey = y + Math.sin(th) * L;
          const gr = c.createLinearGradient(x, y, ex, ey);
          gr.addColorStop(0, 'rgba(255,240,170,0.95)');
          gr.addColorStop(0.6, 'rgba(255,130,40,0.7)');
          gr.addColorStop(1, 'rgba(190,30,40,0)');
          c.strokeStyle = gr;
          c.lineWidth = 4.2 - k * 0.3;
          c.beginPath(); c.moveTo(x, y); c.lineTo(ex, ey); c.stroke();
        }
      }
      for (let k = -1; k <= 1; k++) {
        const th = Math.PI + k * 0.16 + Math.sin(g.t * 6 + k) * 0.08, L = 40;
        const ex = x + Math.cos(th) * L, ey = y + Math.sin(th) * L;
        const gr = c.createLinearGradient(x, y, ex, ey);
        gr.addColorStop(0, 'rgba(255,220,120,0.8)');
        gr.addColorStop(1, 'rgba(200,40,30,0)');
        c.strokeStyle = gr;
        c.lineWidth = 2;
        c.beginPath(); c.moveTo(x, y); c.lineTo(ex, ey); c.stroke();
      }
      c.globalCompositeOperation = 'source-over';
      c.shadowColor = 'rgba(255,120,30,1)';
      c.shadowBlur = 16;
      c.fillStyle = '#fff1c4';
      c.beginPath(); c.arc(x, y, 7, 0, 6.2832); c.fill();
      c.shadowBlur = 0;
      c.fillStyle = '#fff';
      c.beginPath(); c.arc(x, y, 3.2, 0, 6.2832); c.fill();
    } else if (t === 14) {
      c.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 3; k++) {
        c.strokeStyle = 'rgba(120,235,255,' + (0.85 - k * 0.2).toFixed(2) + ')';
        c.lineWidth = 1.4;
        c.beginPath(); c.ellipse(x, y, 6 + k * 4, 12 + k * 5, g.t * (1.6 + k * 0.5) * (k % 2 ? -1 : 1), 0, 6.2832); c.stroke();
      }
      const gr = c.createRadialGradient(x, y, 0, x, y, 20);
      gr.addColorStop(0, 'rgba(160,245,255,0.5)');
      gr.addColorStop(1, 'rgba(40,160,255,0)');
      c.fillStyle = gr;
      c.beginPath(); c.arc(x, y, 20, 0, 6.2832); c.fill();
      c.globalCompositeOperation = 'source-over';
      c.fillStyle = '#021018';
      c.beginPath(); c.arc(x, y, 6, 0, 6.2832); c.fill();
      c.strokeStyle = 'rgba(190,250,255,0.95)';
      c.lineWidth = 1.2;
      c.beginPath(); c.arc(x, y, 6, 0, 6.2832); c.stroke();
      c.fillStyle = '#fff';
      c.beginPath(); c.arc(x, y, 2, 0, 6.2832); c.fill();
    } else if (t === 15) {
      const p = 1 + 0.15 * Math.sin(g.t * 9);
      c.globalCompositeOperation = 'lighter';
      const gr = c.createRadialGradient(x, y, 0, x, y, 34 * p);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.25, 'rgba(255,235,190,0.7)');
      gr.addColorStop(1, 'rgba(255,170,90,0)');
      c.fillStyle = gr;
      c.beginPath(); c.arc(x, y, 34 * p, 0, 6.2832); c.fill();
      c.lineCap = 'round';
      for (let k = 0; k < 8; k++) {
        const an = g.t * 0.6 + k * 0.7854, L = (k % 2 ? 24 : 46) * p;
        const ex = x + Math.cos(an) * L, ey = y + Math.sin(an) * L;
        const lg = c.createLinearGradient(x, y, ex, ey);
        lg.addColorStop(0, 'rgba(255,255,255,0.95)');
        lg.addColorStop(1, 'rgba(255,230,180,0)');
        c.strokeStyle = lg;
        c.lineWidth = k % 2 ? 1.2 : 2;
        c.beginPath(); c.moveTo(x, y); c.lineTo(ex, ey); c.stroke();
      }
      c.globalCompositeOperation = 'source-over';
      c.fillStyle = '#fff';
      c.beginPath(); c.arc(x, y, 6, 0, 6.2832); c.fill();
    } else {
      const h = (g.t * 90) % 360, hc = hslRgb(h);
      c.globalCompositeOperation = 'lighter';
      const gr = c.createRadialGradient(x, y, 0, x, y, 26);
      gr.addColorStop(0, 'rgba(' + hc + ',0.6)');
      gr.addColorStop(1, 'rgba(' + hc + ',0)');
      c.fillStyle = gr;
      c.beginPath(); c.arc(x, y, 26, 0, 6.2832); c.fill();
      for (let arm = 0; arm < 2; arm++) {
        for (let j = 0; j < 16; j++) {
          const r = 2.5 + j * 1.05, an = arm * Math.PI + j * 0.42 + g.t * 3.2;
          c.fillStyle = 'hsla(' + ((h + j * 14) % 360).toFixed(0) + ',100%,70%,' + (1 - j * 0.04).toFixed(2) + ')';
          c.beginPath(); c.arc(x + Math.cos(an) * r, y + Math.sin(an) * r * 0.6, 1.3, 0, 6.2832); c.fill();
        }
      }
      for (let k = 0; k < 6; k++) {
        const an = -g.t * 1.8 + k * 1.0472, ox = x + Math.cos(an) * 22, oy = y + Math.sin(an) * 12;
        c.strokeStyle = 'hsla(' + ((h + k * 60) % 360).toFixed(0) + ',100%,75%,0.9)';
        c.lineWidth = 1;
        cross(c, ox, oy, 3.2);
      }
      c.globalCompositeOperation = 'source-over';
      c.shadowColor = 'rgba(' + hc + ',1)';
      c.shadowBlur = 14;
      c.fillStyle = '#fff';
      c.beginPath(); c.arc(x, y, 3.6, 0, 6.2832); c.fill();
    }
    c.restore();
  }

  function mythWorld(c, g, a, base) {
    const t = g.tier;
    c.save();
    if (t === 9) {
      const sg = c.createLinearGradient(0, 0, 0, a.H);
      sg.addColorStop(0, 'rgba(40,70,150,0.28)');
      sg.addColorStop(1, 'rgba(40,70,150,0)');
      c.fillStyle = sg;
      c.fillRect(0, 0, a.W, a.H);
      c.strokeStyle = 'rgba(170,200,255,0.16)';
      c.lineWidth = 1;
      c.beginPath();
      for (let i = 0; i < 28; i++) {
        const y = (g.t * 300 + srnd(i + 50) * 460) % 460 - 20, x = ((srnd(i) * 360 - y * 0.25) % 340 + 340) % 340 - 20;
        c.moveTo(x, y); c.lineTo(x - 4, y + 14);
      }
      c.stroke();
    } else if (t === 10) {
      c.fillStyle = 'rgba(0,255,230,0.035)';
      for (let y = 0; y < a.H; y += 3) c.fillRect(0, y, a.W, 1);
      const by = (g.t * 90) % 520 - 60, bg = c.createLinearGradient(0, by, 0, by + 50);
      bg.addColorStop(0, 'rgba(255,60,200,0)');
      bg.addColorStop(0.5, 'rgba(255,60,200,0.08)');
      bg.addColorStop(1, 'rgba(255,60,200,0)');
      c.fillStyle = bg;
      c.fillRect(0, by, a.W, 50);
    } else if (t === 11) {
      c.globalCompositeOperation = 'lighter';
      const gr = c.createRadialGradient(a.BX, g.y, 0, a.BX, g.y, 150);
      gr.addColorStop(0, 'rgba(255,150,40,0.26)');
      gr.addColorStop(1, 'rgba(255,100,20,0)');
      c.fillStyle = gr;
      c.fillRect(0, 0, a.W, a.H);
    } else if (t === 12) {
      c.globalCompositeOperation = 'lighter';
      const cl = [[70, 90, 130, 0], [230, 300, 150, 1], [150, 190, 120, 2], [40, 330, 140, 0], [260, 60, 110, 1]];
      for (let i = 0; i < cl.length; i++) {
        const q = cl[i], x = (((q[0] - base * 0.05) % 360) + 360) % 360 - 30, y = q[1] + Math.sin(g.t * 0.4 + i) * 10;
        c.globalAlpha = 0.2;
        const sz = q[2] * 2;
        c.drawImage(sprite(NEB[q[3]]), x - sz / 2, y - sz / 2, sz, sz);
      }
      c.globalAlpha = 1;
    } else if (t === 13) {
      const gr = c.createLinearGradient(0, a.FLOOR - 170, 0, a.FLOOR);
      gr.addColorStop(0, 'rgba(255,80,20,0)');
      gr.addColorStop(1, 'rgba(255,80,20,0.2)');
      c.fillStyle = gr;
      c.fillRect(0, a.FLOOR - 170, a.W, 170);
      c.globalCompositeOperation = 'lighter';
      const og = c.createRadialGradient(a.BX, g.y, 0, a.BX, g.y, 130);
      og.addColorStop(0, 'rgba(255,140,40,0.2)');
      og.addColorStop(1, 'rgba(255,100,20,0)');
      c.fillStyle = og;
      c.fillRect(0, 0, a.W, a.H);
    } else if (t === 14) {
      c.strokeStyle = 'rgba(90,225,255,1)';
      c.lineWidth = 1;
      for (let k = 0; k < 7; k++) {
        const u = (g.t * 0.45 + k / 7) % 1, r = u * u * 340 + 6;
        c.globalAlpha = (1 - u) * 0.2;
        c.beginPath(); c.ellipse(a.W * 0.55, a.H * 0.48, r * 0.55, r, 0, 0, 6.2832); c.stroke();
      }
      c.globalAlpha = 1;
    } else if (t === 15) {
      c.globalCompositeOperation = 'lighter';
      const pk = ev.life > 0 ? ev.life / ev.max : 0;
      const gr = c.createRadialGradient(a.BX, g.y, 0, a.BX, g.y, 200);
      gr.addColorStop(0, 'rgba(255,245,220,' + (0.14 + pk * 0.3).toFixed(3) + ')');
      gr.addColorStop(1, 'rgba(255,200,140,0)');
      c.fillStyle = gr;
      c.fillRect(0, 0, a.W, a.H);
      c.fillStyle = 'rgba(255,240,210,0.05)';
      for (let k = 0; k < 12; k++) {
        const an = g.t * 0.3 + k * 0.5236;
        c.beginPath();
        c.moveTo(a.BX, g.y);
        c.lineTo(a.BX + Math.cos(an - 0.06) * 340, g.y + Math.sin(an - 0.06) * 340);
        c.lineTo(a.BX + Math.cos(an + 0.06) * 340, g.y + Math.sin(an + 0.06) * 340);
        c.closePath();
        c.fill();
      }
    } else if (t === 16) {
      c.globalCompositeOperation = 'lighter';
      const h = (g.t * 60) % 360, cl = [[60, 110, 150, 0], [250, 160, 170, 120], [140, 330, 150, 240]];
      for (let i = 0; i < 3; i++) {
        const q = cl[i], sz = q[2] * 2;
        c.globalAlpha = 0.2;
        c.drawImage(sprite(hslRgb((h + q[3]) % 360)), q[0] - sz / 2, q[1] + Math.sin(g.t * 0.5 + i) * 12 - sz / 2, sz, sz);
      }
      c.globalAlpha = 1;
      const rot = g.t * 0.18, cx = a.W * 0.5, cy = a.H * 0.42;
      for (let i = 0; i < GALAXY.length; i++) {
        const q = GALAXY[i], an = q.a + rot;
        c.fillStyle = 'hsla(' + ((h + q.h + q.r) % 360).toFixed(0) + ',100%,72%,0.5)';
        c.beginPath(); c.arc(cx + Math.cos(an) * q.r, cy + Math.sin(an) * q.r * 0.5, q.s, 0, 6.2832); c.fill();
      }
    }
    c.restore();
  }

  function mythFront(c, g, a) {
    const t = g.tier;
    if (t < 9) return;
    const k = ev.life > 0 ? ev.life / ev.max : 0;
    if (k <= 0) return;
    c.save();
    if (t === 9) {
      c.fillStyle = 'rgba(190,215,255,' + (k * 0.22).toFixed(3) + ')';
      c.fillRect(0, 0, a.W, a.H);
      c.globalCompositeOperation = 'lighter';
      bolt(c, ev.x, -6, ev.x + (srnd(ev.seed) - 0.5) * 40, a.FLOOR, 18, 9, ev.seed);
      c.strokeStyle = 'rgba(235,245,255,' + k.toFixed(3) + ')';
      c.lineWidth = 2.2;
      c.shadowColor = 'rgba(120,170,255,1)';
      c.shadowBlur = 14;
      c.stroke();
      bolt(c, ev.x + (srnd(ev.seed + 4) - 0.5) * 20, 120, ev.x + (srnd(ev.seed + 5) - 0.5) * 120, a.FLOOR - 40, 9, 7, ev.seed + 40);
      c.lineWidth = 1.2;
      c.stroke();
    } else if (t === 10) {
      const d = c.canvas.width / a.W;
      for (let i = 0; i < 4; i++) {
        const sy = srnd(ev.seed + i * 5) * (a.H - 30), sh = 6 + srnd(ev.seed + i * 9) * 20, dx = (srnd(ev.seed + i * 13) - 0.5) * 2 * (8 + k * 14);
        c.drawImage(c.canvas, 0, sy * d, c.canvas.width, sh * d, dx, sy, a.W, sh);
        c.fillStyle = 'rgba(255,40,190,0.1)';
        c.fillRect(dx, sy, a.W, sh);
      }
    } else if (t === 12) {
      const u = 1 - k, x = ev.x + u * 260, y = ev.y + u * 120;
      const gr = c.createLinearGradient(x, y, x - 90, y - 41);
      gr.addColorStop(0, 'rgba(255,240,255,' + Math.sin(Math.PI * u).toFixed(3) + ')');
      gr.addColorStop(1, 'rgba(255,140,240,0)');
      c.strokeStyle = gr;
      c.lineWidth = 1.6;
      c.lineCap = 'round';
      c.beginPath(); c.moveTo(x, y); c.lineTo(x - 90, y - 41); c.stroke();
    } else if (t === 14) {
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = 'rgba(120,235,255,' + (k * 0.12).toFixed(3) + ')';
      c.fillRect(0, 0, a.W, a.H);
    } else if (t === 15) {
      c.fillStyle = 'rgba(255,245,225,' + (k * 0.16).toFixed(3) + ')';
      c.fillRect(0, 0, a.W, a.H);
    } else if (t === 16) {
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = 'rgba(' + hslRgb((g.t * 60 + 180) % 360) + ',' + (k * 0.16).toFixed(3) + ')';
      c.fillRect(0, 0, a.W, a.H);
    }
    c.restore();
  }

  function tierOf(a, n) {
    let k = 0;
    for (let i = a.TIER_AT.length - 1; i > 0; i--) { if (n >= a.TIER_AT[i]) { k = i; break; } }
    return k;
  }
  const MEDAL = [
    { text: '#ffd54a', glow: 'rgba(255,200,60,0.95)' },
    { text: '#e8eff8', glow: 'rgba(205,225,255,0.9)' },
    { text: '#ee9a5e', glow: 'rgba(235,140,70,0.9)' }
  ];
  const ORD = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th', '10th'];
  function rows(c, g, a, best, y0, hTop, hRest) {
    const sb = g.sb;
    if (sb.state === 'error') { text(c, 'Scoreboard offline', a.W / 2, y0 + 80, 12, 400, '#8b8b96'); return; }
    if (sb.state === 'idle' || (sb.state === 'loading' && (g.state === 'over' || !sb.top.length))) { text(c, 'Loading scores', a.W / 2, y0 + 80, 12, 400, '#8b8b96'); return; }
    const mine = sb.rank, big = hTop >= 30, X0 = 58, RW = 184;
    let y = y0;
    for (let i = 0; i < 10; i++) {
      const top = i < 3, h = top ? hTop : hRest, cy = y + h / 2, n = sb.top[i], m = top ? MEDAL[i] : null;
      if (i < 9) {
        c.fillStyle = 'rgba(255,255,255,0.06)';
        c.fillRect(X0, Math.round(y + h) - 1, RW, 1);
      }
      if (i === mine) {
        a.rr(c, X0 - 3, y + 1, RW + 6, h - 2, 6);
        c.strokeStyle = 'rgba(212,181,255,0.9)';
        c.lineWidth = 1.5;
        c.stroke();
      }
      if (m) {
        c.save();
        c.shadowColor = m.glow;
        c.shadowBlur = 12;
        text(c, ORD[i], X0 + 8, cy, big ? 15 : 13.5, 800, m.text, 'left');
        c.restore();
      } else {
        text(c, ORD[i], X0 + 8, cy, big ? 11.5 : 10.5, 600, '#9d9db0', 'left');
      }
      if (n === undefined) {
        text(c, '-', X0 + RW - 8, cy, 13, 400, 'rgba(139,139,150,0.55)', 'right');
      } else {
        const k = tierOf(a, n);
        text(c, String(n), X0 + RW - 8, cy, top ? (big ? 21 : 18) : (big ? 13.5 : 12.5), top ? 800 : 600, k === 0 ? '#e4d3ff' : 'rgb(' + tierRgb(g, k) + ')', 'right');
      }
      y += h;
    }
  }

  function pillar(c, a, x, y0, y1, capAtBottom, th) {
    if (y1 - y0 < 2) return;
    a.rr(c, x + 0.5, y0 + 0.5, a.PW - 1, y1 - y0 - 1, 9);
    c.fillStyle = 'rgba(' + th.fill + ',0.12)';
    c.fill();
    c.strokeStyle = 'rgba(' + th.stroke + ',0.5)';
    c.lineWidth = 1;
    c.stroke();
    c.fillStyle = 'rgba(212,181,255,0.18)';
    c.fillRect(x + 6, Math.max(y0, 0) + 8, 1, Math.max(0, y1 - Math.max(y0, 0) - 16));
    c.save();
    c.shadowColor = th.glow;
    c.shadowBlur = 14;
    c.fillStyle = th.cap;
    a.rr(c, x - 4, capAtBottom ? y1 - 5 : y0 - 1, a.PW + 8, 6, 3);
    c.fill();
    c.restore();
  }

  return {
    reset: function (g) { parts.length = 0; hole.cy = g.y; ev.life = 0; ev.next = 1.5; },
    onFlap: function (g) {
      for (let i = 0; i < 6; i++) push({ k: 'd', x: 82, y: g.y + 4, vx: -30 - Math.random() * 40, vy: 20 + Math.random() * 50, life: 0.5 + Math.random() * 0.3 });
    },
    onTier: function (g) {
      const myth = g.tier >= 9, legend = g.tier >= 5, n = myth ? 90 : legend ? 44 : 18;
      for (let i = 0; i < n; i++) {
        const an = Math.random() * 6.2832, sp = (myth ? 80 : legend ? 60 : 40) + Math.random() * (myth ? 190 : legend ? 120 : 70);
        push({ k: 'd', x: 88, y: g.y, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp, life: 0.7 + Math.random() * 0.5, s: myth ? 2.1 : legend ? 1.8 : 1.4, col: g.tier === 3 || g.tier === 16 ? hslRgb(Math.random() * 360) : RGB[g.tier] });
      }
      if (myth) for (let k = 0; k < 3; k++) ring(88, g.y, 120 + k * 70, 1 + k * 0.15, tierRgb(g, g.tier), 0, false);
    },
    update: function (g, dt, state) {
      hole.cy += (g.y - hole.cy) * Math.min(1, dt * 5);
      mythUpdate(g, dt);
      if (state === 'play') {
        const t = g.tier, y = g.y;
        if (t === 1) for (let i = count(26, dt); i > 0; i--) push({ k: 'd', x: 84, y: y + rr(-4, 4), vx: -rr(8, 25), vy: rr(-12, 12), life: rr(0.5, 0.9), w: 0.5, col: '200,225,255', s: 1.1 });
        else if (t === 3) for (let i = count(16, dt); i > 0; i--) push({ k: 't', x: 84, y: y + rr(-6, 6), vx: -rr(10, 30), vy: rr(-14, 14), life: rr(0.5, 0.9), w: 0.6, s: rr(1.5, 3), col: hslRgb(Math.random() * 360) });
        else if (t === 4) {
          for (let i = count(70, dt); i > 0; i--) push({ k: 'g', x: 84, y: y + rr(-3, 3), vx: -rr(10, 40), vy: rr(-40, 10), life: rr(0.5, 1), w: 0.6 });
          for (let i = count(10, dt); i > 0; i--) push({ k: 't', x: 84, y: y + rr(-5, 5), vx: -rr(10, 30), vy: rr(-10, 10), life: rr(0.5, 0.8), w: 0.6, s: rr(2, 3.5), col: '255,236,170' });
        } else if (t === 5 || t === 6) {
          const pal = FLAME[t];
          for (let i = count(t === 5 ? 110 : 170, dt); i > 0; i--) push({ k: 'f', x: 84 + rr(-2, 2), y: y + rr(-4, 4), vx: rr(-14, 14), vy: -rr(30, 75), life: rr(0.45, 0.85), w: 0.7, s: t === 5 ? rr(6, 10) : rr(7, 12), ph: rr(0, 6.28), pal: pal });
          if (t === 6) for (let i = count(24, dt); i > 0; i--) push({ k: 'e', x: 84 + rr(-3, 3), y: y + rr(-4, 4), vx: rr(-25, 25), vy: -rr(40, 90), life: rr(0.9, 1.5), w: 0.5, ph: rr(0, 6.28) });
        } else if (t === 7) {
          for (let i = count(20, dt); i > 0; i--) push({ k: 't', x: 84 + rr(-4, 4), y: y + rr(-10, 10), vx: -rr(10, 30), vy: rr(-10, 10), life: rr(0.6, 1.1), w: 0.6, s: rr(2, 4), col: '255,236,180' });
        } else if (t === 8) {
          for (let i = count(75, dt); i > 0; i--) {
            const r = rr(38, 76);
            push({ k: 's', a: rr(0, 6.2832), r: r, vr: rr(26, 46), om: 2.2 + 110 / r, x: 88, y: hole.cy, life: r / 20 + 0.4 });
          }
        }
      }
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.life -= dt;
        if (p.life <= 0) { parts.splice(i, 1); continue; }
        if (p.k === 's') {
          p.r -= p.vr * dt;
          p.a += p.om * dt;
          if (p.r < 8) { parts.splice(i, 1); continue; }
          p.x = 88 + Math.cos(p.a) * p.r;
          p.y = hole.cy + Math.sin(p.a) * p.r * 0.8;
          continue;
        }
        if (p.k === 'r') p.r += p.vr * dt;
        if (p.k === 'g') p.vy += 150 * dt;
        if (p.k === 'f') { p.vy -= 20 * dt; p.x += Math.sin(g.t * 14 + p.ph) * 10 * dt; }
        p.x += (p.vx - g.v * p.w) * dt;
        p.y += p.vy * dt;
      }
    },
    scene: function (c, g, a, best) {
      const th = theme(g);
      c.fillStyle = '#0b0b0f';
      c.fillRect(0, 0, a.W, a.H);
      const base = g.state === 'play' ? g.dist : g.t * 14;
      const boost = g.tier === 7 ? 1.6 : g.tier === 12 ? 1.5 : g.tier === 15 ? 1.9 : g.tier === 16 ? 1.5 : 1;
      const tint = starTint(g);
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        let x = (((s.x - base * [0.08, 0.16, 0.3][s.l]) % a.W) + a.W) % a.W, y = s.y;
        if (g.tier === 8 && g.state !== 'ready') {
          const dx = a.BX - x, dy = g.y - y, d = Math.hypot(dx, dy);
          if (d < 90 && d > 1) {
            const k = (1 - d / 90) * 16 * (0.4 + s.l * 0.3);
            x += dx / d * k; y += dy / d * k;
          }
        }
        const al = Math.min(1, (0.25 + s.l * 0.2) * (0.65 + 0.35 * Math.sin(g.t * s.s + s.p)) * boost);
        c.fillStyle = 'rgba(' + (tint || ['150,108,255', '176,132,255', '212,181,255'][s.l]) + ',' + al.toFixed(3) + ')';
        const r = [0.7, 1, 1.4][s.l] * (g.tier === 7 ? 1.3 : 1);
        if (g.tier === 14 && g.state === 'play') c.fillRect(x, y - 0.5, g.v * 0.1 * (0.3 + s.l * 0.45), 1 + s.l * 0.4);
        else { c.beginPath(); c.arc(x, y, r, 0, 6.2832); c.fill(); }
      }
      if (g.tier >= 9) mythWorld(c, g, a, base);
      const fg = c.createLinearGradient(0, a.FLOOR - 28, 0, a.H);
      fg.addColorStop(0, 'rgba(' + th.floor + ',0)');
      fg.addColorStop(1, 'rgba(' + th.floor + ',0.4)');
      c.fillStyle = fg;
      c.fillRect(0, a.FLOOR - 28, a.W, a.H - a.FLOOR + 28);
      c.fillStyle = 'rgba(' + th.line + ',0.65)';
      c.fillRect(0, a.H - 1.5, a.W, 1.5);
      for (let i = 0; i < g.pipes.length; i++) {
        const p = g.pipes[i];
        pillar(c, a, p.x, -10, p.gy - p.gap / 2, true, th);
        pillar(c, a, p.x, p.gy + p.gap / 2, a.H + 10, false, th);
      }
      drawTrail(c, g, a);
      drawParts(c, g);
      drawOrb(c, g, a);
      mythFront(c, g, a);
      if (g.tier === 6) {
        const vg = c.createRadialGradient(a.W / 2, a.H / 2, 120, a.W / 2, a.H / 2, 270);
        vg.addColorStop(0, 'rgba(255,40,70,0)');
        vg.addColorStop(1, 'rgba(255,40,70,' + (0.16 + 0.05 * Math.sin(g.t * 5)).toFixed(3) + ')');
        c.fillStyle = vg;
        c.fillRect(0, 0, a.W, a.H);
      }
      if (g.state === 'play') text(c, String(g.score), a.W / 2, 48, 36, 300, 'rgba(212,181,255,0.95)');
      if (g.state === 'play' && g.toast > 0) {
        const al = Math.min(1, g.toast * 2.5) * Math.min(1, (g.toastMax - g.toast) * 6);
        c.globalAlpha = Math.max(0, al);
        const col = 'rgb(' + tierRgb(g, g.tier) + ')';
        if (g.tier >= 9) {
          c.save();
          c.shadowColor = col;
          c.shadowBlur = 14;
          text(c, label(g.tier), a.W / 2, 86, 17, 700, col);
          c.restore();
          text(c, 'Mythical', a.W / 2, 108, 11.5, 600, 'rgb(' + hslRgb((g.t * 220) % 360) + ')');
        } else if (g.tier >= 5) {
          text(c, label(g.tier), a.W / 2, 84, 15, 700, col);
          text(c, 'Legendary', a.W / 2, 103, 11, 500, 'rgba(255,214,102,0.9)');
        } else {
          text(c, label(g.tier), a.W / 2, 84, 12.5, 600, col);
        }
        c.globalAlpha = 1;
      }
      if (g.flash > 0) {
        c.fillStyle = 'rgba(' + tierRgb(g, g.tier) + ',' + Math.min(0.4, g.flash).toFixed(3) + ')';
        c.fillRect(0, 0, a.W, a.H);
      }
      if (g.state === 'ready' && g.board) {
        c.fillStyle = 'rgba(11,11,15,0.86)';
        c.fillRect(0, 0, a.W, a.H);
        text(c, 'Top 10', a.W / 2, 52, 16, 600, '#d4b5ff');
        text(c, 'Best run of each player', a.W / 2, 74, 11, 400, '#8b8b96');
        rows(c, g, a, best, 92, 30, 20);
        text(c, mgTouchUi() ? 'Tap to close' : 'Click or press Spacebar to close', a.W / 2, 348, 12, 500, '#b48cff');
      } else if (g.state === 'ready') {
        text(c, mgTouchUi() ? 'Tap to play' : 'Click or press Spacebar to play', a.W / 2, 250, 14, 500, '#d4b5ff');
        text(c, 'Drift through the light', a.W / 2, 271, 12, 400, '#8b8b96');
        for (let k = 1; k < a.TIER_AT.length; k++) {
          if (best < a.TIER_AT[k]) {
            text(c, 'Reach ' + a.TIER_AT[k] + ' for ' + (k <= 4 ? 'the ' : '') + LABEL[k], a.W / 2, 300, 11.5, 500, 'rgba(' + tierRgb(g, k) + ',0.85)');
            break;
          }
        }
      }
      if (g.state === 'over') {
        c.fillStyle = g.sb.on ? 'rgba(11,11,15,0.82)' : 'rgba(11,11,15,0.62)';
        c.fillRect(0, 0, a.W, a.H);
        if (g.sb.on) {
          text(c, String(g.score), a.W / 2, 50, 44, 300, '#d4b5ff');
          text(c, 'Best ' + best, a.W / 2, 82, 12.5, 400, '#8b8b96');
          if (g.tier > 0) text(c, label(g.tier) + ' reached', a.W / 2, 100, 11.5, 500, 'rgb(' + tierRgb(g, g.tier) + ')');
          text(c, 'Top 10', a.W / 2, 128, 12, 600, '#d4b5ff');
          rows(c, g, a, best, 140, 26, 17);
          text(c, mgTouchUi() ? 'Tap to drift again' : 'Click or press Spacebar to drift again', a.W / 2, 364, 13, 500, '#b48cff');
        } else {
          text(c, String(g.score), a.W / 2, 166, 56, 300, '#d4b5ff');
          text(c, 'Best ' + best, a.W / 2, 214, 12.5, 400, '#8b8b96');
          if (g.tier > 0) text(c, label(g.tier) + ' reached', a.W / 2, 238, 11.5, 500, 'rgb(' + tierRgb(g, g.tier) + ')');
          text(c, mgTouchUi() ? 'Tap to drift again' : 'Click or press Spacebar to drift again', a.W / 2, 266, 13, 500, '#b48cff');
        }
      }
    }
  };
})();
