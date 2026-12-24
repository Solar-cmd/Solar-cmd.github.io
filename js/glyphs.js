/* Every loose character on the page. One set of glyphs plays all the parts:
     boot log -> name and hero text -> spinning sphere -> frames round the slots -> the email address
   Each glyph knows its place in all of them, and the scroll position decides how far
   along it is, so scrolling back up puts everything back where it was. */
(() => {
  const { banner } = AsciiRest;
  const canvas = document.getElementById("glyphs");
  const ctx = canvas.getContext("2d");
  const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
  const INK = { ice: 0, mid: 1, dim: 2, deep: 3, line: 4, sun: 5, gold: 6 };
  const COLORS = ["#e6edfb", "#9db4dd", "#7089bb", "#3f5b92", "#2f4674", "#f38020", "#ffd68a"];
  const NOISE = "#%&$@*+=/<>?{}[]";
  const TAU = Math.PI * 2;

  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const mix = (a, b, k) => a + (b - a) * k;
  const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
  const random = (seed) => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  let vw = 0, vh = 0, dpr = 1;
  let parts = [], hero = [], frames = [], line = [];
  // Slower devices get fewer letters on the far side of the sphere, then a coarser canvas.
  let quality = 1, sharp = 2, pace = 1 / 60, paced = 0, blank = false;

  /* ---------- drawing: each character and colour is painted once, then copied ---------- */
  const makeAtlas = (px) => {
    const size = Math.ceil(px * dpr), w = Math.ceil(size * 0.62) + 4, h = Math.ceil(size * 1.4) + 4, across = 48;
    const sheet = document.createElement("canvas");
    sheet.width = w * across;
    sheet.height = h * 24;
    const pen = sheet.getContext("2d");
    pen.font = `${size}px ${MONO}`;
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    const slots = new Map();
    return {
      px, w, h, sheet,
      find(ch, ink) {
        const key = ch + ink;
        let s = slots.get(key);
        if (!s) {
          const i = slots.size;
          s = [(i % across) * w, Math.floor(i / across) * h];
          pen.fillStyle = COLORS[ink];
          pen.fillText(ch, s[0] + w / 2, s[1] + h / 2);
          slots.set(key, s);
        }
        return s;
      },
    };
  };
  let big, small;
  const put = (ch, ink, x, y, size, alpha, squeeze = 1) => {
    if (alpha < 0.02 || ch === " " || y < -30 || y > innerHeight + 30 || x < -30 || x > vw + 30) return;
    const atlas = size > small.px * 1.15 ? big : small;
    const s = atlas.find(ch, ink), k = size / atlas.px;
    const w = atlas.w * k * squeeze, h = atlas.h * k;
    ctx.globalAlpha = alpha;
    ctx.drawImage(atlas.sheet, s[0], s[1], atlas.w, atlas.h, x * dpr - w / 2, y * dpr - h / 2, w, h);
  };

  /* ---------- layouts ---------- */
  /* One of ascii.rest's block letters as cells, filled with its own letter. Null if the font hasn't got it. */
  const letters = new Map();
  const blockLetter = (letter, font) => {
    const key = font + letter;
    if (letters.has(key)) return letters.get(key);
    let block = null;
    try {
      const b = banner(letter, { font, effect: "still" }), cells = [];
      b.default()(0).split("\n").forEach((row, y) => [...row].forEach((c, x) => {
        if (c === " ") return;
        const fill = c === "▓" || c === "█";
        cells.push({ x, y, ch: fill ? letter.toLowerCase() : c, ink: fill ? INK.ice : INK.deep });
      }));
      block = { cells, cols: b.meta.cols, rows: b.meta.rows };
    } catch { /* not in the font */ }
    letters.set(key, block);
    return block;
  };

  /* The name in ascii.rest's block letters, each one filled with its own letter. */
  const layName = (h1) => {
    const list = [];
    const narrow = vw < 720;
    const lines = h1.textContent.trim().split(/\s+/).map((word) => {
      const cells = [];
      let x = 0, rows = 0;
      for (const letter of word) {
        const b = blockLetter(letter, narrow ? "slim" : "bold");
        if (!b) continue;
        for (const c of b.cells) cells.push({ ...c, x: x + c.x });
        x += b.cols + 1;
        rows = b.rows;
      }
      return { cells, cols: x - 1, rows };
    });
    const cols = Math.max(...lines.map((l) => l.cols));
    const rows = lines.reduce((s, l) => s + l.rows, 0);
    const style = getComputedStyle(h1.parentElement);
    const wide = vw - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    const cw = Math.min(wide / cols, (vh * 0.5) / (rows * 1.9)), ch = cw * 1.9;
    h1.style.height = rows * ch + "px";
    const x0 = parseFloat(style.paddingLeft), y0 = parseFloat(style.paddingTop);
    let row = 0;
    for (const l of lines) {
      for (const c of l.cells)
        list.push({ x: x0 + (c.x + 0.5) * cw, y: y0 + (row + c.y + 0.5) * ch, ch: c.ch, ink: c.ink, size: cw / 0.602 });
      row += l.rows;
    }
    return list;
  };

  /* Ordinary text, read off the page one character at a time. */
  const layText = (el, box) => {
    const list = [], size = parseFloat(getComputedStyle(el).fontSize), range = document.createRange();
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const text = walk.currentNode.data;
      for (let i = 0; i < text.length; i++) {
        if (!text[i].trim()) continue;
        range.setStart(walk.currentNode, i);
        range.setEnd(walk.currentNode, i + 1);
        const r = range.getBoundingClientRect();
        if (!r.width) continue;
        list.push({ x: r.left - box.left + r.width / 2, y: r.top - box.top + r.height / 2, ch: text[i], ink: INK[el.dataset.glyphs], size });
      }
    }
    return list;
  };

  /* A frame round every slot: position along the edge, and which way is out. */
  const layFrames = () => {
    const { n, w, h } = Carousel, list = [];
    const cols = Math.round(w / 10.5), rows = Math.round(h / 17), cw = w / cols, ch = h / rows;
    const round = 2 * (cols + rows);
    for (let i = 0; i < n; i++) {
      const label = ` ${i + 1} `;
      const add = (x, y, c, s, nx, ny, ink = INK.mid) =>
        list.push({ i, u: x * cw - w / 2, v: y * ch - h / 2, ch: c, s: s / round, nx, ny, ink, label: ink === INK.ice });
      for (let x = 0; x <= cols; x++) {
        const c = x === 0 || x === cols ? "+" : "=";
        const l = x >= 3 && x < 3 + label.length ? label[x - 3] : null;
        add(x, 0, l ?? c, x, 0, -1, l ? INK.ice : INK.mid);
        add(x, rows, x === 0 || x === cols ? "+" : "=", cols + rows + (cols - x), 0, 1);
      }
      for (let y = 1; y < rows; y++) {
        add(0, y, "|", 2 * cols + rows + (rows - y), -1, 0);
        add(cols, y, "|", cols + y, 1, 0);
      }
    }
    return list;
  };

  /* A typed word, big across the middle of the window. */
  const layWord = () => {
    const art = window.Logos?.find(word);
    if (art) return layCells(art.cells.map((c) => ({ ...c, ink: inkOf(c.color) })), art.cols, art.rows, Math.min((vw * 0.86) / art.cols, (vh * 0.68) / (art.rows * 1.9)));
    const font = vw >= 900 && word.length <= 8 ? "bold" : "slim", cells = [];
    let cols = 0, rows = 1;
    for (const letter of word) {
      const b = letter === " " ? { cells: [], cols: 4, rows: 1 } : blockLetter(letter, font);
      for (const c of b.cells) cells.push({ ...c, x: cols + c.x });
      cols += b.cols + 1;
      rows = Math.max(rows, b.rows);
    }
    layCells(cells, cols, rows, Math.min((vw * 0.86) / Math.max(1, cols), (vh * 0.4) / (rows * 1.9), 14));
  };
  const inkOf = (color) => { const i = COLORS.indexOf(color); return i < 0 ? COLORS.push(color) - 1 : i; };
  const layCells = (cells, cols, rows, cw) => {
    const ch = cw * 1.9;
    const x0 = vw / 2 - ((cols - 1) * cw) / 2, y0 = vh / 2 - (rows * ch) / 2;
    for (const p of parts) p.w = null;
    cells.slice(0, parts.length).forEach((c, i) => {
      const p = parts[line[i]];
      p.w = p.wc = { x: x0 + (c.x + 0.5) * cw, y: y0 + (c.y + 0.5) * ch, ch: c.ch, ink: c.ink, size: cw / 0.602 };
      if (p.wk < 0.02) { p.wx = p.w.x; p.wy = p.w.y; }
    });
    Glyphs.word = cells.length ? { left: x0, right: x0 + cols * cw, top: y0, bottom: y0 + rows * ch } : null;
  };

  /* The email address under the page, in the same letters. The block font has no @, so it gets one here. */
  const AT = ["  ▓▓▓▓▓▓▓▓╗  ", "▓▓╔═══════▓▓╗", "▓▓║ ▓▓▓▓▓▓▓▓║", "▓▓║ ▓▓╔═▓▓▓▓║", "▓▓║ ▓▓▓▓▓▓▓▓║", "╚═▓▓▓▓▓▓╗═══╝"];
  letters.set("slim@", { cols: 13, rows: 6, cells: AT.flatMap((row, y) => [...row].map((c, x) => ({ x, y, ch: c === "▓" ? "@" : c, ink: c === "▓" ? INK.ice : INK.deep })).filter((c) => c.ch !== " ")) });
  let mail = [], told = "";
  const layMail = () => {
    const key = document.querySelector(".email"), text = told || key.textContent.trim();
    if (Glyphs.still) return;
    const wide = key.parentElement.clientWidth, parts2 = text.split(/(?=@)/);
    const lines = told ? [text] : vw >= 1080 ? [text] : vw >= 640 ? parts2 : text.split(/(?<=\.)(?=a)|(?=@)|(?=\.com)/);
    const rows = lines.map((line) => {
      const cells = [];
      let x = 0;
      for (const letter of line) { const b = blockLetter(letter, "slim"); if (!b) continue; for (const c of b.cells) cells.push({ ...c, x: x + c.x }); x += b.cols + 1; }
      return { cells, cols: x - 1 };
    });
    if (!told) {
      mail.cw = Math.min(wide / Math.max(...rows.map((r) => r.cols)), 9, (vh * 0.42) / (rows.length * 6 * 1.9));
      key.style.width = Math.max(...rows.map((r) => r.cols)) * mail.cw + "px";
      key.style.height = rows.length * 6 * mail.cw * 1.9 + "px";
    }
    const cw = mail.cw, ch = cw * 1.9;
    const seats = rows.flatMap((r, i) => r.cells.map((c) => ({ x: (c.x + 0.5) * cw, y: (i * 6 + c.y + 0.5) * ch, ch: c.ch, ink: c.ink, size: cw / 0.602 })));
    // the characters on the frames go first; a phone needs a few of the spare ones too
    const free = parts.map((p, i) => i).sort((a, b) => !parts[a].f - !parts[b].f || parts[a].seed - parts[b].seed);
    for (const p of parts) p.m = null;
    seats.forEach((s, k) => {
      const p = parts[free[k]];
      if (!p) return;
      p.m = p.mc = s;
      if (p.mk < 0.02) { p.mx = s.x; p.my = s.y; }
    });
  };

  /* ---------- the cast ---------- */
  const cast = () => {
    const rnd = random(11);
    const old = parts;
    const N = Math.max(hero.length, frames.length, vw < 720 ? 1000 : 2300);
    // top of the hero goes to the top of the sphere, loosely
    const order = hero.map((h, i) => [h.y + (rnd() - 0.5) * vh * 0.5, i]).sort((a, b) => a[0] - b[0]);
    const seats = Array.from({ length: N }, (_, i) => i);
    const taken = new Array(N);
    order.forEach(([, i], k) => { taken[Math.floor((k * N) / Math.max(1, order.length))] = i; });
    const pool = hero.length ? hero.map((h) => h.ch) : ["*"];
    const deal = seats.slice();
    for (let i = N - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [deal[i], deal[j]] = [deal[j], deal[i]]; }

    parts = seats.map((i) => {
      const h = taken[i] === undefined ? null : hero[taken[i]];
      const y = 1 - (2 * (i + 0.5)) / N, r = Math.sqrt(1 - y * y), a = i * 2.399963;
      const f = frames[deal[i]] || null;
      const was = old[i];
      return {
        h, f,
        x: h ? h.x : rnd() * vw, y: h ? h.y : rnd() * vh,
        ch: h ? h.ch : pool[Math.floor(rnd() * pool.length)],
        sx: r * Math.cos(a), sy: -y, sz: r * Math.sin(a),
        // characters leave from the sunrise side first
        d1: h ? clamp(1 - h.x / (vw * 0.75)) * 0.6 + rnd() * 0.4 : 0.2 + rnd() * 0.8,
        d2: clamp((1 + y) / 2) * 0.55 + rnd() * 0.45,
        a1: rnd() * TAU, a2: rnd() * TAU, seed: rnd(),
        ox: 0, oy: 0, vx: 0, vy: 0, heat: 0,
        w: null, wc: null, wk: 0, wx: 0, wy: 0,
        m: null, mc: null, mk: 0, mx: 0, my: 0, d3: rnd(),
        boot: was ? was.boot : null,
      };
    });
    line = deal;
    if (word) layWord();
    layMail();
    for (const p of parts) p.mk = p.m ? 1 : 0;
  };

  /* ---------- state the rest of the page can push on ---------- */
  const mouse = { x: -999, y: -999, on: false, held: 0 };
  const spin = { yaw: 0, pitch: 0.35, vy: 0.35, vp: 0 };
  let intro = 0, introAt = 0, pulse = 0, clock = 0;
  let word = "", typedAt = 0, spell = 0;
  let turn = { cy: 1, sy: 0, cp: 1, sp: 0 }, dents = []; // where the sphere has been pressed, and how long ago
  const wave = { i: -1, at: 0 };
  const p3 = { x: 0, y: 0, z: 0, k: 1, turn: 1 };

  const quads = () => {
    const c = [];
    for (let i = 0; i < Carousel.n; i++) {
      const a = Carousel.project(i, -Carousel.w / 2, -Carousel.h / 2, {}), b = Carousel.project(i, -Carousel.w / 2, Carousel.h / 2, {});
      const d = Carousel.project(i, Carousel.w / 2, -Carousel.h / 2, {}), e = Carousel.project(i, Carousel.w / 2, Carousel.h / 2, {});
      c.push(a.x < d.x ? { i, x0: a.x, t0: a.y, b0: b.y, x1: d.x, t1: d.y, b1: e.y, z: (a.z + d.z) / 2 } : { i, x0: d.x, t0: d.y, b0: e.y, x1: a.x, t1: a.y, b1: b.y, z: (a.z + d.z) / 2 });
    }
    return c.sort((a, b) => b.z - a.z);
  };
  const inside = (q, x, y, pad) => {
    if (x <= q.x0 + pad || x >= q.x1 - pad) return false;
    const k = (x - q.x0) / (q.x1 - q.x0);
    return y > mix(q.t0, q.t1, k) + pad && y < mix(q.b0, q.b1, k) - pad;
  };

  const Glyphs = (window.Glyphs = {
    still: false, mouse, spin, word: null,
    counts: { name: 0, sphere: 0 },
    get phase() { return this._phase; },
    get built() { return introAt === 2; },

    resize() {
      vw = innerWidth;
      vh = document.querySelector(".hero").clientHeight;
      dpr = Math.min(sharp, devicePixelRatio || 1);
      this.fit();
      const section = document.querySelector(".hero");
      const name = layName(section.querySelector("h1"));
      const box = section.getBoundingClientRect();
      hero = name.concat(...[...section.querySelectorAll("[data-glyphs]")].map((el) => layText(el, box)));
      frames = layFrames();
      small = makeAtlas(17);
      big = makeAtlas(Math.max(20, name.length ? name[0].size : 20));
      cast();
      this.counts = { name: name.length, sphere: parts.length };
    },

    /* The canvas always matches the window exactly, so what is drawn stays on top of what it frames. */
    fit() {
      canvas.width = Math.round(innerWidth * dpr);
      canvas.height = Math.round(innerHeight * dpr);
      canvas.style.width = innerWidth + "px";
      canvas.style.height = innerHeight + "px";
      blank = false;
    },

    /* The carousel has a new set of slots: the same characters let go of the old frames and take hold of the new ones. */
    regroup() {
      const was = parts.map((p) => [p.px, p.py, p.f]), rnd = random(23);
      frames = layFrames();
      cast();
      if (this.still) return;
      parts.forEach((p, i) => {
        if (!p.f || !was[i] || was[i][0] === undefined) return;
        Carousel.project(p.f.i, p.f.u, p.f.v, p3);
        const away = was[i][2] ? 1 : 0.35; // spare characters come from closer by
        p.ox = clamp((was[i][0] - p3.x) * away, -vw, vw);
        p.oy = clamp((was[i][1] - p3.y) * away, -vh, vh);
        const a = rnd() * TAU, v = 500 + rnd() * 1500;
        p.vx = Math.cos(a) * v;
        p.vy = Math.sin(a) * v;
        p.heat = 1;
      });
    },

    /* Typing while the sphere is up: its letters spell the word. True if the key was used. */
    type(key) {
      const had = word;
      if (key === "Escape") word = "";
      else if (key === "Backspace") word = word.slice(0, -1);
      else if (key.length !== 1 || (key === " " ? !word : !blockLetter(key, "bold") || !blockLetter(key, "slim"))) return false;
      else if (word.length < 12) {
        word += key;
        // some words have a picture
        if (!window.Logos) UI.load("vendor/ascii-logos.js").then(() => UI.load("js/logos.js")).then(() => { if (word) layWord(); }, () => {});
      }
      typedAt = clock;
      if (word !== had) layWord();
      return !!(word || had);
    },

    /* The characters of the boot log, wherever they are on screen, become the hero. */
    begin(from) {
      const rnd = random(5);
      const spare = from.slice();
      for (let i = spare.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [spare[i], spare[j]] = [spare[j], spare[i]]; }
      let k = 0;
      for (const p of parts) if (p.h && spare.length) p.boot = spare[k++ % spare.length];
      intro = 0;
      introAt = 1;
    },
    finish() { intro = 1; introAt = 2; },
    ready() { return intro >= 1; },

    kick(letter) {
      for (const p of parts) if (p.h && p.ch === letter) { p.vy -= 620 + p.seed * 520; p.vx += (p.seed - 0.5) * 160; p.heat = 1; }
    },
    burst(x, y, power = 1) {
      pulse = 1;
      for (const p of parts) {
        const dx = p.px - x, dy = p.py - y, d = Math.hypot(dx, dy) || 1;
        const f = (Math.exp(-d / 190) * 1500 * power) / d;
        p.vx += dx * f;
        p.vy += dy * f;
        if (d < 200) p.heat = Math.max(p.heat, 1 - d / 200);
      }
    },

    /* Press the sphere and it dents there; let go and it springs back, with a ripple running round it. */
    press(x, y) {
      if (!this.disc) return;
      const { x: X, y: Y, r } = this.disc, { cy, sy, cp, sp } = turn;
      let nx = (x - X) / r, ny = (y - Y) / r;
      const d = Math.hypot(nx, ny);
      if (d > 1.3) return;
      if (d > 1) { nx /= d; ny /= d; }
      // from the screen to the spot on the sphere, so the dent turns with it
      const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)), z1 = nz * cp - ny * sp;
      dents.push({ x: nx * cy - z1 * sy, y: ny * cp + nz * sp, z: nx * sy + z1 * cy, held: true, deep: 0, sway: 0, t: 0 });
      if (dents.length > 4) dents.shift();
      for (const p of parts) { const near = Math.hypot(p.px - x, p.py - y) / (r * 0.45); if (near < 1) p.heat = Math.max(p.heat, 1 - near); }
    },
    release() { for (const d of dents) d.held = false; },
    /* Moving over it rubs it round. */
    rub(x, y, dx, dy) {
      const { x: X, y: Y, r } = this.disc;
      if (Math.hypot(x - X, y - Y) > r) return;
      spin.vy = clamp(spin.vy + dx * 0.006, -5, 5);
      spin.vp = clamp(spin.vp - dy * 0.005, -3, 3);
    },

    /* Say something in place of the address for a moment, or "" to put it back. */
    say(text) {
      told = text.toLowerCase();
      layMail();
      for (const p of parts) if (p.mk > 0.5 || p.m) { p.vy -= 200 + p.seed * 500; p.vx += (p.seed - 0.5) * 300; p.heat = 1; }
    },

    /* p1: hero to sphere, p2: sphere to frames, up: the page lifting off the address, all 0 to 1. at: where the address is */
    draw(dt, p1, p2, framesVisible, up = 0, at = null) {
      clock += dt;
      const nothing = introAt === 0 || (p2 === 1 && !framesVisible && up === 0);
      if (nothing && blank) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      blank = nothing;
      if (nothing) return;
      if (introAt === 1) { intro = Math.min(1, intro + dt / 1.7); if (intro === 1) introAt = 2; }

      const q = framesVisible ? quads() : [];
      Carousel.hover = -1;
      if (mouse.on && framesVisible && p2 > 0.95)
        for (const s of q) if (inside(s, mouse.x, mouse.y, 0)) { Carousel.hover = s.i; break; }
      if (Carousel.hover !== wave.i) { wave.i = Carousel.hover; wave.at = clock; }

      if (this.still) return this.drawStill(q);

      this._phase = p2 > 0.05 ? "frames" : p1 > 0.85 ? "sphere" : "hero";
      if (word && (this._phase !== "sphere" || clock - typedAt > (window.Logos?.find(word) ? 8 : 5))) { word = ""; layWord(); }
      spell += ((word ? 1 : 0) - spell) * (1 - Math.exp(-dt * 6));

      // when frames keep coming late, ease off
      if (!this.easy) pace += (dt - pace) * 0.04;
      if (!this.easy && (paced += dt) > 1.2) {
        paced = 0;
        if (pace > 1 / 40 && quality > 0.3) quality -= 0.2;
        else if (pace > 1 / 26 && sharp > 1 && dpr > 1 && !word) { sharp = 1; this.resize(); }
      }

      // the sphere turns by itself, and keeps whatever flick it was given
      if (!spin.drag) {
        spin.vy += (0.35 - spin.vy) * (1 - Math.exp(-dt * 0.9));
        spin.vp += ((0.35 - spin.pitch) * 0.8 - spin.vp) * (1 - Math.exp(-dt * 1.2));
        spin.yaw += spin.vy * dt;
        spin.pitch += spin.vp * dt;
      }
      pulse *= Math.exp(-dt * 4);
      const yaw = spin.yaw + p1 * 2.4 + p2 * 3, cy = Math.cos(yaw), syw = Math.sin(yaw), cp = Math.cos(spin.pitch), sp = Math.sin(spin.pitch);
      turn = { cy, sy: syw, cp, sp };
      dents = dents.filter((d) => {
        d.deep += ((d.held ? 1 : 0) - d.deep) * (1 - Math.exp(-dt * (d.held ? 14 : 16)));
        if (!d.held) d.t += dt;
        d.sway = 0.07 * d.deep + 0.15 * Math.sin(d.t * 11) * Math.exp(-d.t * 2.4); // the whole ball squashes along the press and bulges round it
        return d.t < 2.2;
      });
      const wide = 1 + Math.min(0.13, spin.vy * spin.vy * 0.0011), flat = 1 / wide, round = this._phase !== "sphere"; // a fast spin flattens it
      const R = Math.min(vw * 0.4, vh * 0.36) * (1 + pulse * 0.08 + p2 * 0.5);
      const X = vw / 2, Y = vh * 0.5, F = R * 3.4;
      const dot = clamp(Math.sqrt((TAU * R * R) / (parts.length / 2)) * 0.86, 9, 19);
      this.disc = { x: X, y: Y, r: R * 1.02, amount: clamp(p1 * 2 - 1), emptied: clamp((p2 - 0.35) / 0.45) };
      const settle = Math.exp(-dt * 9), hold = mouse.held;

      const landed = p2 === 1; // every character is in a frame or gone, so the sphere no longer matters
      for (const p of parts) {
        if (landed && !p.f && !(up > 0 && (p.m || p.mk > 0.01))) continue;
        // 1. the hero, arriving from the boot log
        let x = p.x, y = p.y, size = p.h ? p.h.size : 12, ink = p.h ? p.h.ink : INK.mid, alpha = p.h ? 1 : 0, ch = p.ch, squeeze = 1;
        let busy = 0;
        if (intro < 1 && p.h) {
          const k = clamp((intro * 1.7 - (p.x / vw) * 0.35 - p.seed * 0.35)), e = ease(k);
          const b = p.boot || { x: p.x, y: p.y + 60, size: 12, ch: "." };
          const lift = Math.sin(k * Math.PI);
          x = mix(b.x, x, e) + Math.cos(p.a1) * lift * 60;
          y = mix(b.y, y, e) + Math.sin(p.a1) * lift * 60;
          size = mix(b.size, size, e);
          if (k < 1) { busy = k; ch = k < 0.12 ? b.ch : NOISE[(Math.floor(clock * 18 + p.seed * 97)) % NOISE.length]; ink = k > 0.75 ? INK.sun : INK.dim; }
        }

        // 2. the sphere
        const k1 = clamp(p1 * 1.65 - p.d1 * 0.65);
        if (k1 > 0 && !landed) {
          const e = ease(k1);
          let out = 1;
          for (const d of dents) {
            const c = d.x * p.sx + d.y * p.sy + d.z * p.sz, far = Math.acos(clamp(c, -1, 1)), t = d.t - far * 0.17;
            out += d.sway * (0.5 - 1.5 * c * c);
            out -= 0.3 * d.deep * Math.exp(-far * far * 2.6); // the dent
            if (t > 0) out -= Math.sin(t * 13) * Math.exp(-t * 2.7) * (0.07 + 0.2 * Math.exp(-far * far * 1.2)); // and the ripple
          }
          const x0 = p.sx * out * wide, y0 = p.sy * out * flat, z0 = p.sz * out * wide;
          const x1 = x0 * cy + z0 * syw, z1 = -x0 * syw + z0 * cy;
          const y2 = y0 * cp - z1 * sp, z2 = y0 * sp + z1 * cp;
          const k = F / (F - z2 * R);
          const lift = Math.sin(k1 * Math.PI) * (1 - e * 0.4);
          x = mix(x, X + x1 * R * k, e) + Math.cos(p.a1 + k1 * 3) * lift * 110;
          y = mix(y, Y + y2 * R * k, e) + Math.sin(p.a1 + k1 * 3) * lift * 110;
          size = mix(size, dot * k * k, e);
          // lit from the sunrise at the lower right
          const lit = x1 * 0.62 + y2 * 0.3 + z2 * 0.55;
          const edge = z2 < 0.45 && lit > 0.42;
          if (e > 0.5) ink = z2 < -0.15 ? (lit > 0.3 ? INK.deep : INK.line) : edge ? INK.sun : lit > 0.78 ? INK.gold : lit > 0.35 ? INK.ice : lit > -0.1 ? INK.mid : INK.deep;
          alpha = mix(alpha, z2 < 0 ? 0.5 + 0.35 * (1 + z2) : 1, e);
          if (z2 < 0 && quality < 1) alpha *= 1 - e * clamp((p.seed - quality) * 8);
          if (k1 > 0.12 && k1 < 0.8) ch = (Math.floor(clock * 14 + p.seed * 53) & 3) === 0 ? NOISE[Math.floor(clock * 14 + p.seed * 97) % NOISE.length] : p.ch;
        }

        // or a typed word, with the rest of the sphere dimmed behind it
        if (p.w || p.wk > 0.01) {
          p.wk += ((p.w ? 1 : 0) - p.wk) * (1 - Math.exp(-dt * (4 + p.seed * 6)));
          const c = p.wc, e = ease(p.wk), pull = 1 - Math.exp(-dt * 10), lift = Math.sin(p.wk * Math.PI);
          p.wx += (c.x - p.wx) * pull;
          p.wy += (c.y - p.wy) * pull;
          x = mix(x, p.wx, e) + Math.cos(p.a2) * lift * 40;
          y = mix(y, p.wy, e) + Math.sin(p.a2) * lift * 40;
          size = mix(size, c.size, e);
          alpha = mix(alpha, 1, e);
          if (p.wk > 0.4) { ch = c.ch; ink = p.wk < 0.9 ? INK.sun : c.ink; }
        } else if (spell > 0.01) alpha *= 1 - 0.8 * spell;

        // 3. the frames
        const k2 = clamp(p2 * 1.7 - p.d2 * 0.7);
        let z = 0;
        if (k2 > 0) {
          const e = ease(k2);
          if (p.f) {
            const f = p.f;
            let u = f.u, v = f.v, hot = false;
            if (wave.i === f.i && k2 === 1) {
              // a spark runs the edge, and the line bulges as it goes by
              const t = ((clock - wave.at) * 0.55) % 1, d = Math.abs(((f.s - t + 1.5) % 1) - 0.5), b = Math.exp(-((d / 0.035) ** 2));
              u += f.nx * b * 13;
              v += f.ny * b * 13;
              hot = d < 0.045;
            }
            Carousel.project(f.i, u, v, p3);
            z = p3.z;
            const far = clamp(-p3.z / (Carousel.R * 2));
            const lift = Math.sin(k2 * Math.PI);
            x = mix(x, p3.x, e) + Math.cos(p.a2 + k2 * 4) * lift * 90;
            y = mix(y, p3.y, e) + Math.sin(p.a2 + k2 * 4) * lift * 60;
            size = mix(size, 15.5 * p3.k, e);
            if (k2 > 0.7) { ch = f.label && p3.turn < 0.62 ? "=" : f.ch; squeeze = Math.max(0.25, Math.abs(p3.turn)); ink = hot ? INK.sun : wave.i === f.i ? INK.ice : far > 0.6 ? INK.deep : far > 0.14 ? INK.dim : f.ink; }
            alpha = mix(alpha, (1 - far * 0.35) * clamp((y - 44) / 50), e); // gone before it reaches the nav
            if (k2 > 0.8 && framesVisible) {
              for (const s of q) { if (s.i !== f.i && s.z > z + 20 && inside(s, x, y, 2)) { alpha = 0; break; } }
            }
          } else {
            x += Math.cos(p.a2) * e * 160;
            y += e * vh * 0.5;
            alpha *= 1 - e;
          }
        }

        // 4. the email address, as the page lifts off it
        const k3 = up > 0 ? clamp(up * 1.5 - 0.1 - p.d3 * 0.4) : 0;
        if (k3 > 0) {
          p.mk += ((p.m ? 1 : 0) - p.mk) * (1 - Math.exp(-dt * (5 + p.seed * 7)));
          const e = ease(k3), c = p.mc, lift = Math.sin(k3 * Math.PI);
          if (c && p.mk > 0.01) {
            const pull = 1 - Math.exp(-dt * 11);
            p.mx += (c.x - p.mx) * pull;
            p.my += (c.y - p.my) * pull;
            x = mix(p.f ? x : at.left + p.x, at.left + p.mx, e) + Math.cos(p.a1 + k3 * 3) * lift * 120;
            y = mix(p.f ? y : innerHeight + 40, at.top + p.my, e) + Math.sin(p.a1 + k3 * 3) * lift * 90;
            size = mix(size, c.size, e);
            squeeze = mix(squeeze, 1, e);
            alpha = mix(alpha, p.mk, e);
            if (k3 > 0.75) { ch = c.ch; ink = k3 < 0.97 ? INK.sun : c.ink; }
            else if (k3 > 0.1) { ch = NOISE[Math.floor(k3 * 30 + p.seed * 97) % NOISE.length]; ink = INK.mid; }
          } else {
            y += e * vh * 0.3;
            alpha *= 1 - e;
          }
        }

        // the pointer: brush characters aside, or hold to gather them
        const dx = x + p.ox - mouse.x, dy = y + p.oy - mouse.y, d2 = dx * dx + dy * dy;
        const reach = k3 > 0.5 ? 64 : k2 > 0.5 ? 34 : hold ? 300 : round ? 92 : 124, push = round ? 5200 : 7600;
        if (mouse.on && busy === 0 && d2 < reach * reach) {
          const d = Math.sqrt(d2) || 1, f = 1 - d / reach;
          if (hold && k2 < 0.5) {
            p.vx -= (dx / d) * f * 5200 * dt + (dy / d) * f * 2600 * dt;
            p.vy -= (dy / d) * f * 5200 * dt - (dx / d) * f * 2600 * dt;
          } else {
            p.vx += (dx / d) * f * push * dt;
            p.vy += (dy / d) * f * push * dt;
          }
          p.heat = Math.max(p.heat, f);
        }
        if (p.vx || p.vy || p.ox || p.oy) {
          p.vx += -p.ox * 130 * dt;
          p.vy += -p.oy * 130 * dt;
          p.vx *= settle;
          p.vy *= settle;
          p.ox += p.vx * dt;
          p.oy += p.vy * dt;
          if (Math.abs(p.ox) + Math.abs(p.oy) < 0.1 && Math.abs(p.vx) + Math.abs(p.vy) < 2) p.ox = p.oy = p.vx = p.vy = 0;
        }
        p.heat *= Math.exp(-dt * 3.2);
        if (p.heat > 0.3 && (k2 < 0.5 || k3 > 0.5) && ink !== INK.line && !(p.h && p.h.ink === INK.deep && k1 === 0)) ink = p.heat > 0.72 ? INK.gold : INK.sun;

        p.px = x + p.ox;
        p.py = y + p.oy;
        put(ch, ink, p.px, p.py, size, alpha, squeeze);
      }
      ctx.globalAlpha = 1;
    },

    /* For reduced motion: the hero and the frames, both at rest. */
    drawStill(q) {
      for (const h of hero) put(h.ch, h.ink, h.x, h.y - scrollY, h.size, 1);
      if (q.length)
        for (const f of frames) {
          Carousel.project(f.i, f.u, f.v, p3);
          const far = clamp(-p3.z / (Carousel.R * 2));
          if (q.some((s) => s.i !== f.i && s.z > p3.z + 20 && inside(s, p3.x, p3.y, 2))) continue;
          put(f.label && p3.turn < 0.62 ? "=" : f.ch, wave.i === f.i ? INK.ice : far > 0.6 ? INK.deep : far > 0.14 ? INK.dim : f.ink, p3.x, p3.y, 15.5 * p3.k, 1, Math.max(0.25, Math.abs(p3.turn)));
        }
      ctx.globalAlpha = 1;
    },
  });
})();
