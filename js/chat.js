window.omniChat = (function () {
  const SEP = '\u001f';
  const PALETTE = ['#FF0000', '#0000FF', '#008000', '#B22222', '#FF7F50', '#9ACD32', '#FF4500', '#2E8B57', '#DAA520', '#D2691E', '#5F9EA0', '#1E90FF', '#FF69B4', '#8A2BE2', '#00FF7F'];
  const ESCAPES = { s: ' ', ':': ';', r: '', n: ' ', '\\': '\\' };
  const readableCache = new Map();

  function tagValue(tags, name) {
    const at = tags.indexOf(';' + name + '=');
    if (at < 0) return null;
    const from = at + name.length + 2;
    const value = tags.slice(from, tags.indexOf(';', from));
    if (value.indexOf('\\') < 0) return value;
    return value.replace(/\\(.?)/g, (m, c) => (c in ESCAPES ? ESCAPES[c] : c));
  }

  function plainMessage(text) {
    return text.startsWith('\u0001ACTION ') && text.endsWith('\u0001') ? text.slice(8, -1) : text;
  }

  function stamp(ms) {
    const d = new Date(ms);
    return isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 19).replace('T', ' ');
  }

  function parseRaw(s, state) {
    let tags = '';
    let i = 0;
    if (s[0] === '@') {
      const sp = s.indexOf(' ');
      if (sp < 0) return null;
      tags = ';' + s.slice(1, sp) + ';';
      i = sp + 1;
    }
    let nick = '';
    if (s[i] === ':') {
      const sp = s.indexOf(' ', i);
      if (sp < 0) return null;
      const prefix = s.slice(i + 1, sp);
      const bang = prefix.indexOf('!');
      if (bang > 0) nick = prefix.slice(0, bang);
      i = sp + 1;
    }
    const cmdEnd = s.indexOf(' ', i);
    if (cmdEnd < 0) return null;
    const command = s.slice(i, cmdEnd);
    if (!/^[A-Z]+$/.test(command) || s[cmdEnd + 1] !== '#') return null;
    let chanEnd = s.indexOf(' ', cmdEnd + 1);
    if (chanEnd < 0) chanEnd = s.length;
    const channel = s.slice(cmdEnd + 2, chanEnd);
    let text = s.slice(chanEnd + 1);
    if (text[0] === ':') text = text.slice(1);

    const ms = Number(tagValue(tags, 'tmi-sent-ts')) || Number(tagValue(tags, 'rm-received-ts'));
    const time = (ms && stamp(ms)) || state.time;
    if (!time) return null;
    state.time = time;

    let login = tagValue(tags, 'login') || nick;
    let kind = '';
    let body = '';
    if (command === 'PRIVMSG') {
      body = plainMessage(text);
    } else if (command === 'CLEARCHAT') {
      login = plainMessage(text);
      kind = 'c';
      if (!login) body = 'Chat has been cleared';
      else {
        const duration = tagValue(tags, 'ban-duration');
        body = duration !== null ? `${login} has been timed out for ${duration} seconds` : `${login} has been banned`;
      }
    } else if (command === 'USERNOTICE') {
      const system = tagValue(tags, 'system-msg');
      const message = plainMessage(text);
      if (system !== null) body = message ? (system ? `${system} ${message}` : message) : system;
      kind = 'n' + (system ? system.length : 0);
    } else if (command === 'CLEARMSG') {
      kind = 'd';
    }

    const color = tagValue(tags, 'color');
    const hex = color && /^#[0-9a-fA-F]{6}$/.test(color) ? color.slice(1) : '';
    let display = (tagValue(tags, 'display-name') || '').trim();
    if (display === login || command === 'CLEARCHAT') display = '';
    const meta = kind || hex || display ? `${kind};${hex};${display}`.split(SEP).join('') : '';
    const head = `[${time}] #${channel} ${login ? login + ': ' : ''}`;
    return { line: (head + body).split(SEP).join(''), meta };
  }

  function fixDate(line) {
    return line.replace(/^\[(\d{4})-(\d\d?)-(\d\d?) /, (m, y, mo, d) => `[${y}-${mo.padStart(2, '0')}-${d.padStart(2, '0')} `);
  }

  function collector() {
    const lines = [];
    const meta = [];
    const shared = new Map();
    const state = { time: '' };
    lines.meta = meta;
    return {
      lines,
      add(row) {
        if (row.endsWith('\r')) row = row.slice(0, -1);
        if (!row.trim()) return;
        const parsed = row[0] === '@' || row[0] === ':' ? parseRaw(row, state) : null;
        if (!parsed) {
          lines.push(fixDate(row));
          meta.push('');
          return;
        }
        let m = shared.get(parsed.meta);
        if (m === undefined) shared.set(parsed.meta, m = parsed.meta);
        lines.push(parsed.line);
        meta.push(m);
      }
    };
  }

  async function read(res) {
    const out = collector();
    if (!res.body || !res.body.getReader || typeof TextDecoder === 'undefined') {
      (await res.text()).split('\n').forEach(out.add);
      return out.lines;
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let rest = '';
    for (;;) {
      const { done, value } = await reader.read();
      rest += done ? decoder.decode() : decoder.decode(value, { stream: true });
      const parts = rest.split('\n');
      rest = done ? '' : parts.pop();
      for (let i = 0; i < parts.length; i++) out.add(parts[i]);
      if (done) return out.lines;
    }
  }

  function pack(lines) {
    const meta = lines.meta;
    return meta ? lines.map((line, i) => (meta[i] ? line + SEP + meta[i] : line)) : lines;
  }

  function unpack(stored) {
    const meta = new Array(stored.length);
    const lines = stored.map((row, i) => {
      const at = row.indexOf(SEP);
      meta[i] = at < 0 ? '' : row.slice(at + 1);
      return at < 0 ? row : row.slice(0, at);
    });
    lines.meta = meta;
    return lines;
  }

  function filter(lines, keep) {
    const out = [];
    const meta = [];
    for (let i = 0; i < lines.length; i++) {
      if (!keep(lines[i])) continue;
      out.push(lines[i]);
      meta.push(lines.meta ? lines.meta[i] : '');
    }
    out.meta = meta;
    return out;
  }

  function readable(hex) {
    let out = readableCache.get(hex);
    if (out) return out;
    let rgb = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
    const luminance = c => c
      .map(v => v / 255)
      .map(v => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)))
      .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
    for (let step = 0; step < 20 && luminance(rgb) < 0.22; step++) rgb = rgb.map(v => Math.round(v + (255 - v) * 0.1));
    out = '#' + rgb.map(v => v.toString(16).padStart(2, '0')).join('');
    readableCache.set(hex, out);
    return out;
  }

  function defaultColor(login) {
    let h = 0;
    for (let i = 0; i < login.length; i++) h = (h * 31 + login.charCodeAt(i)) >>> 0;
    return PALETTE[h % PALETTE.length];
  }

  function parts(line, meta) {
    const space = line[0] === '[' && line[20] === ']' && line[22] === '#' ? line.indexOf(' ', 23) : -1;
    if (space < 0) return [['', line]];
    const out = [['t', line.slice(12, 20)], ['', ' ']];
    const rest = line.slice(space + 1);
    const fields = meta ? meta.split(';') : ['', '', ''];
    const kind = fields[0];
    const hex = fields[1];
    const display = fields.slice(2).join(';');
    const colon = rest.indexOf(': ');
    let login = colon > 0 ? rest.slice(0, colon) : '';
    if (/\s/.test(login)) login = '';
    const body = login ? rest.slice(colon + 2) : rest;
    const speaker = message => {
      let name = display || login;
      if (display && display.toLowerCase() !== login.toLowerCase()) name = `${display} (${login})`;
      out.push(['u', name, readable(hex ? '#' + hex : defaultColor(login))], ['', ': ' + message]);
    };
    if (kind === 'd') {
      out.push(['sys', login ? `A message from ${login} was deleted` : 'A message was deleted']);
    } else if (kind === 'c') {
      out.push(['sys', body]);
    } else if (kind[0] === 'n') {
      const length = Number(kind.slice(1));
      if (!length && login) speaker(body);
      else {
        out.push(['sys', length ? body.slice(0, length) : body]);
        const message = length ? body.slice(length + 1) : '';
        if (message && login) {
          out.push(['', ' ']);
          speaker(message);
        }
      }
    } else if (login) {
      speaker(body);
    } else {
      out.push(['sys', body]);
    }
    return out;
  }

  function matches(lines, i, q) {
    const line = lines[i];
    if (line.toLowerCase().includes(q)) return true;
    let shown = '';
    const list = parts(line, lines.meta && lines.meta[i]);
    for (let k = 0; k < list.length; k++) shown += list[k][1];
    return shown.toLowerCase().includes(q);
  }

  function escapeText(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function row(lines, i, re) {
    const list = parts(lines[i], lines.meta && lines.meta[i]);
    const ranges = [];
    if (re) {
      let shown = '';
      for (let k = 0; k < list.length; k++) shown += list[k][1];
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(shown)) !== null) ranges.push([m.index, m.index + m[0].length]);
    }
    let html = '';
    let offset = 0;
    for (let k = 0; k < list.length; k++) {
      const [cls, text, color] = list[k];
      let inner = '';
      let last = 0;
      for (let r = 0; r < ranges.length; r++) {
        const from = Math.max(last, ranges[r][0] - offset);
        const to = Math.min(text.length, ranges[r][1] - offset);
        if (to <= from) continue;
        inner += escapeText(text.slice(last, from)) + '<mark>' + escapeText(text.slice(from, to)) + '</mark>';
        last = to;
      }
      inner += escapeText(text.slice(last));
      offset += text.length;
      html += cls ? `<span class="${cls}"${color ? ` style="color:${color}"` : ''}>${inner}</span>` : inner;
    }
    return `<div class="ml">${html}</div>`;
  }

  return { read, pack, unpack, filter, matches, row };
})();
