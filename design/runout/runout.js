(() => {
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const root = document.documentElement, still = root.classList.contains("still");
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k, smooth = (k) => k * k * (3 - 2 * k);
  const random = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const BONE = "#f1eee7", INK = "#232320", MONO = '"Fragment Mono", ui-monospace, Menlo, monospace';
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
  let vw = innerWidth, vh = innerHeight, dpr = 1, narrow = false;

  /* letters painted once, then copied. Sizes are in CSS pixels, colors are a list */
  const atlas = (size, colors, weight = 400) => {
    const w = Math.ceil(size * 0.62 * dpr) + 2, h = Math.ceil(size * 1.3 * dpr) + 2, c = document.createElement("canvas"), at = new Map();
    c.width = w * 64; c.height = h * 4 * colors.length;
    const pen = c.getContext("2d"); pen.font = `${weight} ${size * dpr}px ${MONO}`; pen.textAlign = "center"; pen.textBaseline = "middle";
    return { c, w, h, size, find(ch, ink = 0) {
      const key = ch + ink; let s = at.get(key);
      if (!s) { const i = at.size; s = [(i % 64) * w, Math.floor(i / 64) * h]; pen.fillStyle = colors[ink]; pen.fillText(ch, s[0] + w / 2, s[1] + h / 2); at.set(key, s); }
      return s;
    } };
  };
  const fit = (c, w, h, d = dpr) => { c.width = Math.round(w * d); c.height = Math.round(h * d); const x = c.getContext("2d"); return x; };

  /* ---------- the groove: rings of the same few words, turning like a record ---------- */
  const WORDS = "THE RUNOUT KIT ";
  let ringSheets = [];
  const groove = (canvas, seed) => {
    const G = { canvas, spin: 0, left: 0, top: 0, vel: 1.6, cx: 0.5, cy: 0.5, zoom: 1, hole: 0, w: 0, h: 0, rings: [], dirty: true, born: 0 };
    let x;
    G.size = () => {
      G.w = canvas.clientWidth; G.h = canvas.clientHeight; if (!G.w) return;
      x = fit(canvas, G.w, G.h);
      const rnd = random(seed), gap = narrow ? 24 : 29, far = Math.hypot(Math.max(G.w, 900), G.h) * 0.86, list = [];
      for (let i = 0, r = 54; r < far; i++, r += gap * (1 + i * 0.012)) {
        const size = 14.5 + i * 0.16, n = Math.floor((2 * Math.PI * r) / (size * 0.66) / WORDS.length) * WORDS.length || WORDS.length, chars = [];
        const holes = Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => [rnd(), 0.06 + rnd() * (i < 10 ? 0.3 : 0.14)]), lone = rnd() * 0.12;
        const turn = rnd() * 6.28;
        for (let k = 0; k < n; k++) {
          const ch = WORDS[k % WORDS.length], at = k / n, gone = holes.some(([a, w]) => (at - a + 1) % 1 < w);
          if (ch !== " " && (!gone || rnd() < lone)) chars.push([ch, at * Math.PI * 2 + turn]);
        }
        list.push({ r, size, chars, lag: rnd() * 0.5, own: 0.75 + rnd() * 0.5 });
      }
      G.rings = list; G.dirty = true;
    };
    G.draw = () => {
      if (!x) return;
      const { w, h, zoom } = G, X = G.cx * w, Y = G.cy * h, hole = G.hole;
      x.setTransform(dpr, 0, 0, dpr, 0, 0); x.fillStyle = INK; x.fillRect(0, 0, w, h);
      const far = Math.hypot(Math.max(X, w - X), Math.max(Y, h - Y)) + 20;
      x.strokeStyle = "#d8d6ce"; x.lineCap = "round";
      G.rings.forEach((ring, i) => {
        const r = (ring.r - 14.5) * zoom; if (r > far || r < hole || i / G.rings.length > G.born) return;
        const d = Math.max(1.4, 1.1 * zoom), n = Math.round((Math.PI * 2 * ring.r) / 24); x.lineWidth = Math.min(d, 6); x.setLineDash([0.01, (Math.PI * 2 * r) / n - 0.01]);
        x.beginPath(); x.arc(X, Y, r, G.spin * ring.own, G.spin * ring.own + Math.PI * 2); x.stroke();
      });
      x.setLineDash([]);
      for (let i = 0; i < G.rings.length; i++) {
        const ring = G.rings[i], r = ring.r * zoom; if (r > far) break; if (r < hole - 10) continue;
        const come = clamp((G.born * 1.5 - i / G.rings.length) * 3); if (!come) continue;
        const size = ring.size * zoom, s = ringSheets.find((a) => a.size >= size * 0.9) || ringSheets[ringSheets.length - 1], k = size / s.size, turn = G.spin * ring.own - (1 - come) * (1 - come) * 1.4, W = s.w * k / dpr, H = s.h * k / dpr;
        x.globalAlpha = come;
        for (const [ch, at] of ring.chars) {
          const a = at + turn, cos = Math.cos(a), sin = Math.sin(a), px = X + sin * r, py = Y - cos * r;
          if (px < G.left - 20 || py < G.top - 20 || px < -20 * zoom || px > w + 20 * zoom || py < -20 * zoom || py > h + 20 * zoom) continue;
          const g = s.find(ch); x.setTransform(cos * dpr, sin * dpr, -sin * dpr, cos * dpr, px * dpr, py * dpr);
          x.drawImage(s.c, g[0], g[1], s.w, s.h, -W / 2, -H / 2, W, H);
        }
      }
      x.globalAlpha = 1;
    };
    let hold = null;
    canvas.addEventListener("pointerdown", (e) => { if (e.button) return; hold = { id: e.pointerId, a: G.angle(e), t: performance.now() }; canvas.setPointerCapture(e.pointerId); canvas.classList.add("held"); G.vel = 0; wake(); });
    canvas.addEventListener("pointermove", (e) => {
      if (!hold || hold.id !== e.pointerId) { if (e.pointerType === "mouse" && !still) { G.vel += clamp(Math.hypot(e.movementX, e.movementY) * 0.004, 0, 0.12); G.vel = Math.min(G.vel, 1.4); wake(); } return; }
      const a = G.angle(e), now = performance.now(); let d = a - hold.a; if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2;
      G.spin += d; G.vel = clamp(G.vel * 0.5 + (d / Math.max(8, now - hold.t)) * 500, -9, 9); hold.a = a; hold.t = now; G.dirty = true; wake();
    });
    const drop = () => { hold = null; canvas.classList.remove("held"); wake(); };
    canvas.addEventListener("pointerup", drop); canvas.addEventListener("pointercancel", drop);
    G.angle = (e) => { const b = canvas.getBoundingClientRect(); return Math.atan2(e.clientY - b.top - G.cy * b.height, e.clientX - b.left - G.cx * b.width); };
    /* it coasts: a push keeps it going for a few seconds, then it settles and stops asking for frames */
    G.tick = (dt) => {
      if (G.born < 1) { G.born = Math.min(1, G.born + dt / 1.6); G.dirty = true; }
      if (!hold && G.vel) { G.vel *= Math.exp(-dt * (Math.abs(G.vel) > 1.6 ? 1.6 : 0.55)); if (Math.abs(G.vel) < 0.02) G.vel = 0; G.spin += G.vel * dt * 0.5; G.dirty = true; }
      if (G.dirty) { G.dirty = false; G.draw(); }
      return !!G.vel || !!hold || G.born < 1;
    };
    return G;
  };

  /* ---------- the slip of hours, printed as you scroll ---------- */
  const DAYS = [
    ["Day 01", [["Sequence both sides", 4], ["Add up the side lengths", 2], ["Gaps and fades", 2]]],
    ["Day 02", [["Premaster for vinyl", 5], ["Write the cut sheet", 3]]],
    ["Day 03", [["Art for both labels", 3], ["Center hole and bleed", 1], ["Sleeve template", 3], ["Words for the spine", 1]]],
    ["Day 04", [["Catalog number", 1], ["Barcode", 1], ["Rights form", 4], ["Credits, checked twice", 2]]],
    ["Day 05", [["Order form", 3], ["Test pressing notes", 2], ["Art for the labels, again", 3]]],
    ["Every time", [["The plant moves the date", "∞"]]],
  ];
  const slip = $(".slip"), rows = [];
  for (const [day, jobs] of DAYS) {
    const sum = jobs.reduce((s, j) => s + (+j[1] || 0), 0);
    slip.append(el("li", "day", `<span>${day}</span><em>${sum ? `~${sum} hrs` : ""}</em>`));
    for (const [job, hours] of jobs) { const li = el("li", "", `<span>${job}</span><em>${hours === "∞" ? hours : "~" + hours}</em>`); slip.append(li); rows.push({ li, hours: +hours || 0 }); }
  }
  const strips = (box) => $$(".strip", box).map((s) => { s.innerHTML = "0123456789".split("").map((n) => `<i>${n}</i>`).join("") + "<i>0</i>"; return s; });
  const sum = strips($(".sum")), dial = $(".slot-line i");
  let slipH = 0, shown = 0, total = 0, lit = null;
  const measureSlip = () => { slipH = slip.offsetHeight; const top = slip.getBoundingClientRect().top; rows.forEach((r) => { const b = r.li.getBoundingClientRect(); r.at = b.bottom - top; }); };
  const print = (p) => {
    const out = mix(80, slipH, p); let n = 0, last = null;
    slip.style.transform = `translateY(${(slipH - out).toFixed(1)}px)`;
    for (const r of rows) if (r.at <= out + 14) { n += r.hours; last = r.li; }
    if (p > 0.995) last = null;
    if (last !== lit) { lit?.classList.remove("now"); last?.classList.add("now"); lit = last; }
    total = n; dial.style.transform = `translateX(${((Math.sin(p * 46) * 0.5 + 0.5) * (dial.parentElement.clientWidth - 24)).toFixed(0)}px)`;
  };
  const count = (v, box = sum) => { const ones = v % 10, tens = Math.floor(v / 10) + clamp(ones - 9); box[0].style.transform = `translateY(${-tens}em)`; box[1].style.transform = `translateY(${-ones}em)`; };

  /* ---------- the edges between light and dark, set in type ---------- */
  const LINE = "SIDE A · 33⅓ RPM · CUT SHEET · LABEL ART · CATALOG NUMBER · TEST PRESSING · SPINE · BARCODE · LACQUER · ORDER FORM · CREDITS · DEAD WAX · SIDE B · RUNOUT · ";
  const tears = $$(".tear").map((box, k) => ({ box, k, canvas: $("canvas", box), down: box.classList.contains("down"), step: -1 }));
  const CW = 7.6, CH = 13.6;
  const noise = (() => { const r = random(8), v = Array.from({ length: 512 }, r); return (x) => { const i = Math.floor(x), f = smooth(x - i); return mix(v[i & 511], v[(i + 1) & 511], f); }; })();
  let small, smallDark;
  const tear = (t, p) => {
    const step = Math.round(p * 26); if (step === t.step) return; t.step = step;
    const w = t.box.clientWidth, h = t.box.clientHeight, cols = Math.ceil(w / CW), R = Math.ceil(h / CH);
    if (t.w !== w || t.h !== h || t.d !== dpr) { t.x = fit(t.canvas, w, h); t.w = w; t.h = h; t.d = dpr; }
    const x = t.x, to = t.down ? INK : BONE; x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, h); x.fillStyle = to;
    const edge = new Array(cols), rnd = random(t.k * 91 + 7), drift = step * 0.13, sh = smallDark, sw = small;
    for (let c = 0; c < cols; c++) { const b = Math.floor(c / 3); edge[c] = Math.round(R * 0.66 - (noise(c * 0.045 + t.k * 40 + drift * 0.4) * 0.5 + noise(b * 0.33 + t.k * 17 + drift) * 0.16) * R + (noise(c * 0.8 + drift * 3 + t.k) - 0.5) * 2.4); }
    for (let c = 0; c < cols; c++) x.fillRect(c * CW - 0.3, edge[c] * CH, CW + 0.6, h - edge[c] * CH);
    for (let r = 0; r < R; r++) for (let c = 0; c < cols; c++) {
      const v = r - edge[c] + 0.5, a = Math.abs(v), odd = rnd(), chunk = noise(c * 0.31 + r * 19.7 + drift * 2 + t.k * 5); // letters come and go in short runs, so words can be read in them
      if (a > 9 || chunk < 0.34 + a * 0.066) continue;
      const flip = a < 2.6 && chunk > 0.86, ch = LINE[(c + r * 37) % LINE.length];
      let dark = v > 0 ? t.down : !t.down; // the ground this cell stands on
      if (flip) { dark = !dark; x.fillStyle = dark ? INK : BONE; x.fillRect(c * CW - 0.3, r * CH, CW + 0.6, CH + 0.4); }
      if (ch === " " || odd > 0.97) continue;
      const s = dark ? sh : sw, g = s.find(ch, a > 5 ? 2 : a > 2.5 ? 1 : 0); x.drawImage(s.c, g[0], g[1], s.w, s.h, (c + 0.5) * CW - s.w / dpr / 2, (r + 0.5) * CH - s.h / dpr / 2, s.w / dpr, s.h / dpr);
    }
  };

  /* ---------- the turntable, read as brightness and set in type ---------- */
  const deck = { canvas: $(".platter canvas"), frames: null, at: -1, F: 24, W: 240, H: 200 };
  const FIELD = "SIDES THAT FIT · ONE CUT SHEET · LABELS TO SIZE · NUMBERS THAT AGREE · CREDITS, ONCE · A LINE FOR THE RUNOUT · AN ORDER THAT WORKS · A TEST PRESSING LIST · ";
  let shades;
  const sizeDeck = () => {
    const w = narrow ? vw : Math.min(vw * 0.68, 1040), h = narrow ? vw * 0.78 : Math.min(vh, w * 0.92), c = deck.canvas; c.style.width = w + "px"; c.style.height = h + "px"; c.style.top = (narrow ? 72 : (vh - h) / 2 + 24) + "px";
    deck.x = fit(c, w, h); deck.cw = narrow ? 3.7 : 5.4; deck.ch = narrow ? 6.4 : 9.2; deck.cols = Math.floor(w / deck.cw); deck.rows = Math.floor(h / deck.ch); deck.w = w; deck.h = h; deck.at = -1; deck.lo = 0.03; deck.span = 0.8;
    if (!deck.pixels) return;
    const { cols, rows, W, H } = deck, aspect = w / h, sw = Math.min(W, H * aspect), sh = sw / aspect, x0 = (W - sw) / 2, y0 = (H - sh) / 2; // the part of the picture that fits
    // each cell is the average of the pixels under it, pushed away from its surroundings so edges still read at this size
    deck.frames = deck.pixels.map((px) => {
      const f = new Float32Array(cols * rows), soft = new Float32Array(cols * rows), out = new Float32Array(cols * rows), cw = sw / cols, ch = sh / rows;
      for (let r = 0; r < rows; r++) for (let c2 = 0; c2 < cols; c2++) { let t = 0; for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) t += px[Math.min(H - 1, Math.floor(y0 + (r + (j + 0.5) / 3) * ch)) * W + Math.min(W - 1, Math.floor(x0 + (c2 + (i + 0.5) / 2) * cw))]; f[r * cols + c2] = (t / 1530) ** 2.3; }
      for (let r = 0; r < rows; r++) for (let c2 = 0; c2 < cols; c2++) { let t = 0, n = 0; for (let j = -2; j <= 2; j++) for (let i = -3; i <= 3; i++) { const R = r + j, C = c2 + i; if (R >= 0 && C >= 0 && R < rows && C < cols) { t += f[R * cols + C]; n++; } } soft[r * cols + c2] = t / n; }
      for (let i = 0; i < f.length; i++) out[i] = f[i] + (f[i] - soft[i]) * 0.9;
      return out;
    });
  };
  const drawDeck = (p) => {
    const step = Math.round(p * 92); if (!deck.frames || step === deck.at) return; deck.at = step;
    const k = (step / 92) * (deck.F - 1), i = Math.min(deck.F - 2, Math.floor(k)), f = k - i, a = deck.frames[i], b = deck.frames[i + 1], { x, cols, rows, cw, ch } = deck, W = shades.w / dpr * (cw / CW), H = shades.h / dpr * (cw / CW);
    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, deck.w, deck.h);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const n = r * cols + c, v = clamp((mix(a[n], b[n], f) - deck.lo) / deck.span) * Math.min(1, (c / (cols * 0.2)) ** 1.5, (cols - c) / 6, (r + 1) / 12, (rows - r) / 12), s = Math.min(11, Math.floor(v * 13)); if (s < 1) continue;
      let ch2 = FIELD[(c + r * 29) % FIELD.length]; if (ch2 === " ") { if (v < 0.5) continue; ch2 = v > 0.8 ? "%" : "·"; }
      if (((n * 7919 + step * 31) & 63) === 0) ch2 = "#%/0+@"[n % 6];
      const g = shades.find(ch2, s); x.drawImage(shades.c, g[0], g[1], shades.w, shades.h, (c + 0.5) * cw - W / 2, (r + 0.5) * ch - H / 2, W, H);
    }
  };
  const loadDeck = () => {
    const img = new Image(); img.src = window.DECK;
    img.decode().then(() => { const c = document.createElement("canvas"), x = c.getContext("2d", { willReadFrequently: true }), { W, H, F } = deck; c.width = W; c.height = H; deck.pixels = []; for (let i = 0; i < F; i++) { x.drawImage(img, (i % 6) * W, Math.floor(i / 6) * H, W, H, 0, 0, W, H); const d = x.getImageData(0, 0, W, H).data, g = new Uint8Array(W * H); for (let k = 0; k < g.length; k++) g[k] = d[k * 4]; deck.pixels.push(g); } sizeDeck(); wake(); }, () => {});
  };
  /* the faint wall of type behind every dark part */
  const wallpaper = () => { const c = document.createElement("canvas"), n = 192, r = 24, x = fit(c, n * CW, r * CH, 1); x.font = `12px ${MONO}`; x.fillStyle = "#37362f"; x.textBaseline = "middle"; for (let i = 0; i < r; i++) for (let k = 0; k < n; k++) x.fillText(FIELD[(k + i * 29) % FIELD.length], k * CW, (i + 0.5) * CH); c.toBlob((b) => b && root.style.setProperty("--field", `url(${URL.createObjectURL(b)})`)); };

  /* ---------- the folder ---------- */
  const SONGS = {
    12: { a: [["Low tide", 222], ["Night bus", 251], ["Paper moth", 198], ["Glass harbor", 274], ["The long way", 177]], b: [["Slow orchard", 243], ["Number nine", 209], ["Salt", 186], ["Borrowed coat", 231], ["Last light on", 277]] },
    7: { a: [["Low tide", 222]], b: [["Slow orchard", 243]] },
  };
  const time = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`, add = (l) => l.reduce((s, x) => s + x[1], 0);
  let size = 12, file = "readme.md";
  const wave = (name, n) => { const r = random(name.length * 77 + name.charCodeAt(1)), b = "▁▂▃▄▅▆▇"; return Array.from({ length: n }, (_, i) => b[clamp(Math.floor((0.35 + 0.4 * Math.sin((i / n) * 3.1) + (r() - 0.5) * 0.7) * 7), 0, 6)]).join(""); };
  const side = (k) => { const l = SONGS[size][k], most = size === 12 ? 22 * 60 : 5 * 60 + 30, t = add(l); return [`# Side ${k.toUpperCase()}`, "", ...l.flatMap(([n, s], i) => [`${k.toUpperCase()}${i + 1}  ${n.padEnd(16)}${time(s).padStart(5)}   ${wave(n, Math.round(s / 7))}`]), "", `Total  \`${time(t)}\`  of ${time(most)}`, t < most ? `Fits, with \`${time(most - t)}\` to spare` : "Too long. Move a song", "", "> Loudest songs first, quiet ones near the label"]; };
  const FILES = () => ({
    "readme.md": [`# Runout kit, ${size}-inch`, "", "One folder for one record. Work from the top down.", "", "## In order", "", "1. Put your songs in `sides/`", "2. Read the totals. Move a song if a side is too long", "3. Fill in `cutting/cut-sheet.md`", "4. Set the words on both labels in `art/`", "5. Type the catalog number once, in `number.txt`", "6. Send `plant/` to the plant", "", "## Good to know", "", `- A side holds about ${size === 12 ? "22 minutes at 33⅓" : "5 minutes at 45"}`, "- Everything is plain text, CSV or PDF", "- Nothing here needs an account", "", "> Listen to the test pressing twice, on two turntables"],
    "number.txt": [`RUN ${size === 12 ? "012" : "007"}`, "", "> Used by both labels, the spine, the barcode sheet and the order form"],
    "credits.md": ["# Credits", "", "Written by       `name`", "Played by        `name`, `name`", "Mixed by         `name`", "Cut by           `name`", "", "> Checked twice. Spelling counts more here than anywhere"],
    "sides/side-a.cue": side("a"), "sides/side-b.cue": side("b"),
    "cutting/cut-sheet.md": ["# Cut sheet", "", `Size      \`${size}-inch\``, `Speed     \`${size === 12 ? "33⅓" : "45"}\``, `Side A    \`${time(add(SONGS[size].a))}\``, `Side B    \`${time(add(SONGS[size].b))}\``, "Gaps      `2 s`, none before the last song", "Bass      Mono below `150 Hz`", "", "## Listen out for", "", "- The ess sounds in `A2`, 1:12", "- A low note under the quiet part of `B1`"],
    "cutting/runout.txt": ["Side A    `turn it over`", "Side B    `now start again`", "", "> Up to 40 letters each. Scratched by hand, so keep it short"],
    "art/label-a.txt": label("A"), "art/label-b.txt": label("B"),
    "art/sleeve.md": ["# Sleeve", "", `Front     \`${size === 12 ? "315 × 315" : "184 × 184"} mm\``, "Bleed     `3 mm` all round", `Spine     \`${size === 12 ? "3 mm" : "none"}\``, "Color     CMYK, no more than `300%` ink", "", "> The six gatefolds are further down this page"],
    "plant/order-form.md": ["# Order form", "", "Copies          `300`", "Vinyl           Black, `140 g`", "Labels          Both, one color", `Sleeve          ${size === 12 ? "Gatefold" : "Single pocket"}`, "Test pressings  `5`", "", "- [x] Files attached", "- [x] Numbers agree", "- [ ] Signed"],
    "plant/test-pressing.md": ["# Test pressing", "", "- [ ] Plays through without a skip, both sides", "- [ ] The hole is in the middle. Watch the arm sway", "- [ ] Clicks in the same place on two copies", "- [ ] Ess sounds near the label", "- [ ] The right songs, in the right order", "", "Minute    What happened", "`     `    `                    `"],
  });
  const label = (s) => [`          . - ~ ~ ~ - .`, `      . '               ' .`, `    /        RUN ${size === 12 ? "012" : "007"}        \\`, `   /                         \\`, `  |                           |`, `  |     SIDE ${s}     ( )   ${(size === 12 ? "33⅓" : "45").padEnd(4)}  |`, `  |                           |`, `   \\                         /`, `    \\       \`your title\`      /`, `      ' .   \`your name\`   . '`, `          ' - . _ . - '`, "", "> 100 mm across, with a hole of 7.3 mm".replace("7.3", size === 12 ? "7.3" : "38")];
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;"), paint = (s) => { const t = esc(s).replace(/`([^`]*)`/g, "<code>$1</code>"); return /^#/.test(s) ? `<span class="h">${t}</span>` : /^> /.test(s) ? `<span class="q">${t.slice(0)}</span>` : t || " "; };
  const tree = $(".tree"), text = $(".text"), shut = new Set(), stats = $$(".stat span"), map = $(".map canvas"), view = $(".map i");
  const icon = { dir: '<svg class="arr" viewBox="0 0 8 14"><path d="m2 4 3 3-3 3"/></svg><svg viewBox="0 0 14 14"><path d="M1.5 3h4l1.5 1.5h5.500v7h-11z"/></svg>', doc: '<svg class="arr" viewBox="0 0 8 14"></svg><svg viewBox="0 0 14 14"><path d="M3 1.500h5l3 3v8H3zM8 1.500v3h3"/></svg>' };
  const drawTree = () => {
    const had = document.activeElement?.dataset?.path, dirs = {}, top = [];
    for (const path of Object.keys(FILES())) { const [d, f] = path.split("/"); if (f) (dirs[d] ??= []).push(path); else top.push(path); }
    tree.innerHTML = "";
    const row = (path, name, deep, dir) => { const b = el("button", "", (dir ? icon.dir : icon.doc) + `<span>${name}</span>`); b.type = "button"; b.dataset.path = path; b.style.setProperty("--in", deep); if (dir) b.setAttribute("aria-expanded", !shut.has(path)); else if (path === file) b.setAttribute("aria-current", "true"); b.addEventListener("click", () => { if (dir) { shut.has(path) ? shut.delete(path) : shut.add(path); drawTree(); } else open(path); }); tree.append(b); };
    for (const d in dirs) { row(d, d, 0, true); if (!shut.has(d)) dirs[d].forEach((p) => row(p, p.split("/")[1], 1)); }
    top.forEach((p) => row(p, p, 0));
    if (had) $(`[data-path="${had}"]`, tree)?.focus({ preventScroll: true });
  };
  const drawMap = () => {
    const w = map.clientWidth, h = map.clientHeight; if (!w) return; const x = fit(map, w, h); x.setTransform(dpr, 0, 0, dpr, 0, 0);
    [...text.children].forEach((d, i) => { const n = d.textContent.trim().length, inset = d.textContent.length - d.textContent.trimStart().length; x.fillStyle = d.querySelector(".h") ? "#a9c1dc" : "#77756d"; if (n) x.fillRect(6 + inset * 0.6, 7 + i * 4, Math.min(52, n * 0.8), 1.5); });
    const k = 4 / 22; view.style.height = Math.min(h, text.clientHeight * k) + "px"; view.style.transform = `translateY(${text.scrollTop * k}px)`;
  };
  const open = (path) => { file = path; $(".file").textContent = path; text.innerHTML = FILES()[path].map((l) => `<div><span>${paint(l)}</span></div>`).join(""); text.scrollTop = 0; drawTree(); drawMap(); };
  text.addEventListener("scroll", () => { view.style.transform = `translateY(${(text.scrollTop * 4) / 22}px)`; }, { passive: true });
  const resizeRecord = (n) => {
    size = n; $$("[data-size]").forEach((b) => b.setAttribute("aria-pressed", +b.dataset.size === n));
    open(file); stats[0].textContent = `Side A ${time(add(SONGS[n].a))} / Side B ${time(add(SONGS[n].b))}`; stats[1].textContent = `${Object.keys(FILES()).length} files`;
    const p = n === 12 ? 48 : 32; count(p, price); $("[data-price]").textContent = `${p} dollars`;
    $(".stub ol").innerHTML = [`${n}-inch templates and forms`, "As many records as you like", n === 12 ? "Six gatefold sleeves" : "Six picture sleeves", "Plain text, CSV and PDF", "Every later version"].map((t, i) => `<li><span>0${i + 1}</span>${t}</li>`).join("");
  };
  const price = strips($(".ticket"));
  $$("[data-size]").forEach((b) => b.addEventListener("click", () => resizeRecord(+b.dataset.size)));

  const log = $(".log"), out = $(".out"), input = $("input", log), past = []; let back = 0;
  const say = (html) => { out.append(el("div", "", html)); log.scrollTop = 1e6; };
  const COMMANDS = {
    help: () => "<b>ls</b>  what is in the folder\n<b>cat</b> cutting/runout.txt  read a file\n<b>sides</b>  add up both sides\n<b>7</b> or <b>12</b>  change the size\n<b>press</b>  make a copy\n<b>clear</b>  wipe this",
    ls: () => Object.keys(FILES()).join("\n"),
    sides: () => ["a", "b"].map((k) => `Side ${k.toUpperCase()}  <b>${time(add(SONGS[size][k]))}</b>  ${SONGS[size][k].length} ${SONGS[size][k].length > 1 ? "songs" : "song"}`).join("\n"),
    7: () => (resizeRecord(7), "Now a 7-inch"), 12: () => (resizeRecord(12), "Now a 12-inch"),
    clear: () => (out.innerHTML = "", ""),
  };
  let copies = 0;
  const press = () => {
    const R = 7, art = []; for (let y = -R; y <= R; y++) { let s = ""; for (let x = -R * 2; x <= R * 2; x++) { const d = Math.hypot(x / 2, y); s += d < 0.6 ? "o" : d < 2.6 ? (d > 2 ? "+" : " ") : d < R ? (Math.round(d * 2) % 2 ? "=" : "-") : " "; } art.push(s.trimEnd()); }
    const box = el("div", "q"); out.append(box); copies++; let i = 0; const id = copies;
    const go = () => { box.textContent = art.slice(0, ++i).join("\n"); log.scrollTop = 1e6; if (i < art.length) setTimeout(go, 45); else say(`Copy ${id} of 300, still warm`); };
    still ? (i = art.length - 1, go()) : go();
  };
  log.addEventListener("click", () => { if (!String(getSelection())) input.focus({ preventScroll: true }); });
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); back = clamp(back + (e.key === "ArrowUp" ? 1 : -1), 0, past.length); input.value = back ? past[past.length - back] : ""; return; }
    if (e.key !== "Enter" || !input.value.trim()) return;
    const line = input.value.trim(), [cmd, ...rest] = line.toLowerCase().split(/\s+/); past.push(line); back = 0; input.value = "";
    say(`<span class="q">~/runout-kit &gt; </span>${esc(line)}`);
    if (cmd === "press") return press();
    if (cmd === "cat" || cmd === "open") { const p = Object.keys(FILES()).find((f) => f === rest[0] || f.split("/").pop() === rest[0]); if (p) open(p); return say(p ? FILES()[p].map(paint).join("\n") : `No file called ${esc(rest[0] || "that")}. Try <b>ls</b>`); }
    const r = Object.hasOwn(COMMANDS, cmd) ? COMMANDS[cmd]() : `No command called ${esc(cmd)}. Try <b>help</b>`; if (r) say(r);
  });

  /* ---------- the sleeves: drawn in color, shown in type until you look closer ---------- */
  const A = {
    tide(x) { const s = ["#0d2b3a", "#14475a", "#1f6b77", "#4a9a94", "#a9cbb0", "#f0d9a8"]; x.fillStyle = "#f4b183"; x.fillRect(0, 0, 800, 400); x.fillStyle = "#fbe6c0"; x.beginPath(); x.arc(560, 170, 92, 0, 7); x.fill(); for (let i = 5; i >= 0; i--) { x.fillStyle = s[i]; x.beginPath(); x.moveTo(0, 400); for (let k = 0; k <= 800; k += 8) x.lineTo(k, 372 - i * 36 + Math.sin(k / (62 + i * 17) + i * 1.7) * (15 - i)); x.lineTo(800, 400); x.fill(); } },
    bus(x) { x.fillStyle = "#151327"; x.fillRect(0, 0, 800, 400); const r = random(4); for (let i = 0; i < 26; i++) { const y = 30 + r() * 340, w = 80 + r() * 380, h = 3 + r() * 14, X = r() * 700, g = x.createLinearGradient(X, 0, X + w, 0), c = ["#ffb347", "#ff5d3b", "#ffe7a8", "#5a78ff"][i % 4]; g.addColorStop(0, c + "00"); g.addColorStop(1, c); x.fillStyle = g; x.fillRect(X, y, w, h); } x.fillStyle = "#e23d2e"; x.beginPath(); x.roundRect(250, 120, 410, 176, 22); x.fill(); x.fillStyle = "#ffe9b0"; for (let i = 0; i < 5; i++) x.fillRect(276 + i * 74, 146, 58, 56); x.fillStyle = "#151327"; for (const X of [340, 570]) { x.beginPath(); x.arc(X, 296, 34, 0, 7); x.fill(); } },
    moth(x) { x.fillStyle = "#e9dcc0"; x.fillRect(0, 0, 800, 400); for (const m of [1, -1]) { x.save(); x.translate(400, 200); x.scale(m, 1); const w = (c, a, b, d, e) => { x.fillStyle = c; x.beginPath(); x.moveTo(6, -20); x.bezierCurveTo(a, b, d, e, 40, 46); x.fill(); }; w("#2f2a3f", 190, -260, 420, 10); w("#b5533c", 170, -190, 330, 0); w("#2f2a3f", 60, 40, 260, 260); w("#d99a4e", 50, 50, 200, 200); x.fillStyle = "#e9dcc0"; x.beginPath(); x.arc(150, -56, 26, 0, 7); x.fill(); x.fillStyle = "#2f2a3f"; x.beginPath(); x.arc(150, -56, 13, 0, 7); x.fill(); x.restore(); } x.fillStyle = "#2f2a3f"; x.beginPath(); x.ellipse(400, 206, 15, 92, 0, 0, 7); x.fill(); },
    glass(x) { x.fillStyle = "#dfe7e4"; x.fillRect(0, 0, 800, 400); x.globalCompositeOperation = "multiply"; const r = random(21), c = ["#6fb3c9", "#f0a58a", "#8ec6a8", "#f3d27a", "#5a7fa6"]; for (let i = 0; i < 13; i++) { const X = i * 62 - 10, h = 90 + r() * 230; x.fillStyle = c[i % 5]; x.beginPath(); x.moveTo(X, 330); x.lineTo(X + 14, 330 - h); x.lineTo(X + 78 + r() * 40, 330 - h * 0.86); x.lineTo(X + 104, 330); x.fill(); x.globalAlpha = 0.4; x.fillRect(X, 334, 104, h * 0.22); x.globalAlpha = 1; } x.globalCompositeOperation = "source-over"; },
    orchard(x) { x.fillStyle = "#e7b94c"; x.fillRect(0, 0, 800, 400); for (let r = 0; r < 4; r++) for (let c = 0; c < 9; c++) { const X = 40 + c * 92 + (r % 2) * 40, Y = 58 + r * 96; x.fillStyle = "#b07f25"; x.beginPath(); x.ellipse(X + 20, Y + 26, 36, 16, 0.5, 0, 7); x.fill(); x.fillStyle = (r * 5 + c) % 7 === 3 ? "#d3452b" : "#2f5d3a"; x.beginPath(); x.arc(X, Y, 34, 0, 7); x.fill(); x.fillStyle = "#ffffff2e"; x.beginPath(); x.arc(X - 9, Y - 10, 14, 0, 7); x.fill(); } },
    nine(x) { x.fillStyle = "#c9d8ff"; x.fillRect(0, 0, 800, 400); x.fillStyle = "#1b3fd6"; x.fillRect(400, 0, 400, 400); for (const [a, b, c, d] of [[0, 400, "#1b3fd6"], [400, 400, "#c9d8ff"]]) { x.save(); x.beginPath(); x.rect(a, 0, b, 400); x.clip(); x.strokeStyle = c; x.lineWidth = 74; x.beginPath(); x.arc(400, 150, 104, 0, 7); x.moveTo(504, 150); x.bezierCurveTo(504, 290, 460, 370, 330, 440); x.stroke(); x.restore(); } },
  };
  const RAMP = " .:-=+*#%@";
  const sleeves = [["Low tide", "tide"], ["Night bus", "bus"], ["Paper moth", "moth"], ["Glass harbor", "glass"], ["Slow orchard", "orchard"], ["Number nine", "nine"]].map(([name, art], n) => {
    const b = el("button", "", `<span class="pic"><canvas></canvas><canvas></canvas></span><span class="m"><span>${name}</span><span>0${n + 1}</span></span>`); b.type = "button"; b.setAttribute("aria-pressed", "false"); b.setAttribute("aria-label", `${name}, show in color`); $(".wall").append(b);
    const [under, over] = $$("canvas", b), S = { b, w: 0, open: 0, want: 0, ox: 0.5, oy: 0.5, drawn: false };
    S.make = () => {
      const w = under.clientWidth, h = under.clientHeight; if (!w || (S.w === w && S.d === dpr)) return; S.w = w; S.h = h; S.d = dpr;
      const u = fit(under, w, h, Math.min(1.5, dpr)); u.setTransform(under.width / 800, 0, 0, under.height / 400, 0, 0); A[art](u);
      const cw = 6.1, ch = 9.4, cols = Math.ceil(w / cw), rows = Math.ceil(h / ch), t = document.createElement("canvas"), tx = t.getContext("2d", { willReadFrequently: true }); t.width = cols; t.height = rows; tx.imageSmoothingQuality = "high"; tx.setTransform(cols / 800, 0, 0, rows / 400, 0, 0); A[art](tx);
      const px = tx.getImageData(0, 0, cols, rows).data; let lo = 255, hi = 0; const L = new Float32Array(cols * rows); for (let i = 0; i < L.length; i++) { const l = px[i * 4] * 0.3 + px[i * 4 + 1] * 0.59 + px[i * 4 + 2] * 0.11; L[i] = l; lo = Math.min(lo, l); hi = Math.max(hi, l); }
      const cv = (S.type = document.createElement("canvas")), x = fit(cv, w, h); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.fillStyle = INK; x.fillRect(0, 0, w, h); x.font = `9.6px ${MONO}`; x.textAlign = "center"; x.textBaseline = "middle";
      for (let v = 1; v < 10; v++) { x.fillStyle = `rgb(${[232, 230, 224].map((c) => Math.round(mix(74, c, v / 9))).join()})`; for (let i = 0; i < L.length; i++) if (Math.round(((L[i] - lo) / (hi - lo)) * 9) === v) x.fillText(RAMP[v], ((i % cols) + 0.5) * cw, (Math.floor(i / cols) + 0.5) * ch); }
      Object.assign(S, { cols, rows, cw, ch, cells: random(n + 3), x: fit(over, w, h) }); S.late = Float32Array.from({ length: cols * rows }, S.cells); S.show();
    };
    /* color spreads from the pointer, a cell at a time */
    S.show = () => {
      const { x, w, h, cols, rows, cw, ch } = S; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, over.width, over.height); if (S.open >= 1) return; x.drawImage(S.type, 0, 0); if (S.open <= 0) return;
      x.setTransform(dpr, 0, 0, dpr, 0, 0); const reach = Math.hypot(Math.max(S.ox, 1 - S.ox) * w, Math.max(S.oy, 1 - S.oy) * h), edge = S.open * (reach + 90);
      for (let r = 0; r < rows; r++) { let from = -1; for (let c = 0; c <= cols; c++) { const gone = c < cols && Math.hypot((c + 0.5) * cw - S.ox * w, (r + 0.5) * ch - S.oy * h) + S.late[r * cols + c] * 90 < edge; if (gone && from < 0) from = c; if (!gone && from >= 0) { x.clearRect(from * cw, r * ch, (c - from) * cw, ch + 0.5); from = -1; } } }
    };
    S.tick = (dt) => { if (S.open === S.want || !S.w) return false; S.open = still ? S.want : clamp(S.open + (S.want > S.open ? dt : -dt) / 0.6); S.show(); return S.open !== S.want; };
    const turn = (on, e) => { S.want = on ? 1 : 0; if (e?.clientX && S.open < 0.02) { const r = under.getBoundingClientRect(); S.ox = clamp((e.clientX - r.left) / r.width); S.oy = clamp((e.clientY - r.top) / r.height); } b.setAttribute("aria-pressed", on); wake(); };
    b.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && turn(true, e)); b.addEventListener("pointerleave", (e) => e.pointerType === "mouse" && turn(false, e));
    b.addEventListener("click", (e) => { if (e.pointerType !== "mouse" || !e.detail) turn(S.want !== 1, e); });
    return S;
  });

  const dots = (r) => `<svg viewBox="0 0 56 56" aria-hidden="true"><circle cx="28" cy="28" r="27"/><circle cx="28" cy="28" r="21"/><circle cx="28" cy="28" r="15"/><circle cx="28" cy="28" r="6"/><circle cx="28" cy="28" r="${r}" stroke="#fff" stroke-width="2.500"/></svg>`;
  const cuts = [["Put your loudest song near the outside edge", 24, "The groove runs fastest there, so there is more of it for every second of music"], ["Keep the bass in the middle of the room", 15, "Low notes on one side only push the needle up and down, and it can jump out"], ["Say something in the last ring", 9, "It is blank until someone scratches it. Usually a number, sometimes a joke"]].map(([h, r, p]) => {
    const c = el("article", "cut", `<div><h3 aria-label="${h}">${h.split(" ").map((w) => `<span aria-hidden="true" style="display:inline-block;opacity:1">${[...w].map((l) => `<span>${l}</span>`).join("")}</span>`).join(" ")}</h3><p>${dots(r)}${p}</p></div>`); $(".cuts").append(c); return c;
  });
  const type = (c) => { const l = $$("h3 span span", c); if (still) return l.forEach((s) => s.classList.add("on")); let i = 0; const go = () => { l[i++]?.classList.add("on"); if (i < l.length) setTimeout(go, 24); }; go(); };

  /* ---------- the ticket ---------- */
  const ticket = $(".ticket"), get = $("[data-get]"), note = $(".small"), first = note.textContent;
  get.addEventListener("click", () => { const on = ticket.classList.toggle("torn"), [a, b] = $$("b span", get); a.textContent = on ? "Put" : "Tear"; b.textContent = on ? "It back" : "It off"; note.textContent = on ? "Runout is a concept, so that was free. Nothing was bought" : first; });

  /* ---------- questions ---------- */
  $(".faq").innerHTML = [
    ["What do I need before I start?", "Finished mixes, a title, and a rough idea of the order. The kit helps with the order."],
    ["Does it master the songs?", "No. It tells the person who does what they need to know, and keeps their notes with everything else."],
    ["How long can a side be?", "About 22 minutes on a 12-inch at 33⅓, and about 5 on a 7-inch at 45. You can go longer, but it gets quieter."],
    ["Will my plant take these files?", "The forms cover what a plant normally asks for. If yours has its own form, every answer it wants is already in the folder to copy across."],
    ["What opens the files?", "Anything. They are plain text, CSV and PDF, so they will still open in twenty years."],
    ["Can I use it for a second record?", "Yes. Copy the folder, change the number, and start again from the top."],
    ["What should I write in the runout?", "Whatever you like, up to about 40 letters. Somebody will find it with a flashlight years from now."],
    ["Can I buy it?", "No. Runout is a concept by Aspen Wang. The company, the kit and the price are made up."],
  ].map(([q, a], i) => `<details${i ? "" : " open"}><summary class="m"><span>Q.00${i + 1} /</span>${q}<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M0 6h12"/><path d="M6 0v12"/></svg></summary><p>${a}</p></details>`).join("");

  /* ---------- liner notes ---------- */
  const dialog = $("dialog"), opener = $(".notes-key");
  opener.addEventListener("click", () => { dialog.showModal(); $(".sheet").scrollTop = 0; $(".shut").focus({ preventScroll: true }); });
  $(".shut").addEventListener("click", () => dialog.close()); dialog.addEventListener("click", (e) => e.target === dialog && dialog.close());
  $$(".toc a").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); $(a.hash).scrollIntoView({ behavior: still ? "auto" : "smooth" }); }));
  dialog.addEventListener("toggle", () => { root.style.overflow = dialog.open ? "hidden" : ""; });

  /* ---------- the deck of links ---------- */
  const bar = $(".deck"), links = $$(".deck nav a"), pill = $(".pill"), tick = $(".ticker span"), menu = $("[data-menu]"), here = $(".here");
  $(".mark svg").innerHTML = '<rect width="32" height="32" fill="#e2e0da"/>' + [[16, 16], [11, 21]].map(([x, y]) => Array.from({ length: 13 }, (_, i) => `<circle cx="${x}" cy="${y}" r="${1.4 + i * 2.05}" fill="none" stroke="#232320" stroke-width=".95"/>`).join("")).join("");
  const song = [...SONGS[12].a.map(([n, s], i) => `A${i + 1} ${n} ${time(s)}`), ...SONGS[12].b.map(([n, s], i) => `B${i + 1} ${n} ${time(s)}`)].join("     ") + "     "; tick.textContent = song.repeat(3);
  const menuTo = (on) => { bar.classList.toggle("on", on); menu.setAttribute("aria-expanded", on); menu.textContent = on ? "Close" : "Menu"; };
  menu.addEventListener("click", () => menuTo(!bar.classList.contains("on"))); links.forEach((a) => a.addEventListener("click", () => menuTo(false))); addEventListener("keydown", (e) => { if (e.key === "Escape" && bar.classList.contains("on")) { menuTo(false); menu.focus(); } });
  /* links glide a short way and jump the rest, so nothing has to fly past every page in between */
  const goTo = (y) => { if (still) return scrollTo(0, y); const from = scrollY, d = y - from, near = Math.sign(d) * Math.min(Math.abs(d), vh * 1.2); at = y - near; scrollTo(0, y - near); scrollTo({ top: y, behavior: "smooth" }); };
  $$('a[href^="#"]:not(.toc a)').forEach((a) => a.addEventListener("click", (e) => { const t = $(a.hash); if (!t || e.metaKey || e.ctrlKey) return; e.preventDefault(); history.replaceState(null, "", a.hash === "#top" ? location.pathname : a.hash); if ("again" in a.dataset) { scrollTo(0, 0); at = 0; begin(); $(".deck .mark").focus({ preventScroll: true }); return; } goTo(a.hash === "#top" ? 0 : placeOf(t) - gapTo(t.id)); t.setAttribute("tabindex", "-1"); t.style.outline = "none"; t.focus({ preventScroll: true }); }));
  const gapTo = (id) => (id === "folder" ? (narrow ? 104 : still ? 112 : 0) : narrow ? 72 : 48);
  const placeOf = (e) => e.getBoundingClientRect().top + scrollY;

  /* ---------- rays ---------- */
  const rays = $(".rays"), rr = random(14), tint = ["120,230,170", "250,120,150", "120,150,255", "250,220,80", "190,120,250"];
  { let p = 14; const stops = []; for (let i = 0; i < 46 && p < 88; i++) { const w = rr() < 0.3 ? 0.8 + rr() * 2.4 : 0.1 + rr() * 0.5, c = `rgba(${tint[Math.floor(rr() * 5)]},${(0.014 + rr() * 0.036).toFixed(3)})`; stops.push(`#0000 ${p.toFixed(2)}%`, `${c} ${p.toFixed(2)}%`, `${c} ${(p + w).toFixed(2)}%`, `#0000 ${(p + w).toFixed(2)}%`); p += w + (rr() < 0.25 ? rr() * 7 : rr() * 0.9); } rays.style.background = `linear-gradient(45deg, ${stops.join()})`; }

  /* ---------- one loop, which stops when there is nothing left to move ---------- */
  const front = groove($(".open .groove"), 5), endG = still ? null : groove($(".end .groove"), 9), hero = $(".hero"), ledger = $(".ledger"), last = $(".last"), win = $(".win"), disc = $(".mini-disc"), arm = $(".mini-arm");
  const parts = {}; let at = scrollY, prev = 0, raf = 0, asleep = 0, end = 1, pages = [], mapped = "";
  const wake = () => { asleep = 0; if (!raf) { prev = performance.now(); raf = requestAnimationFrame(loop); } };
  const layout = () => {
    vw = root.clientWidth; vh = innerHeight; dpr = Math.min(2, devicePixelRatio || 1); narrow = vw <= 760;
    const shade = Array.from({ length: 12 }, (_, i) => { const k = i / 11; return `rgb(${[40, 39, 36].map((a, j) => Math.round(mix(a + 16, [248, 246, 240][j], k))).join()})`; });
    ringSheets = [16, 34, 80, 150].map((s) => atlas(s, ["#f4f2ec"])); shades = atlas(12, shade); small = atlas(12, [INK, "#5c5a54", "#8f8d84"]); smallDark = atlas(12, ["#f4f2ec", "#b4b2a9", "#7d7b73"]);
    front.size(); endG?.size(); measureSlip(); if (still) print(1), count(40);
    for (const t of tears) t.step = -1;
    sizeDeck(); sleeves.forEach((s) => (s.drawn = false)); measure(); drawMap(); wake();
  };
  const measure = () => {
    for (const [k, s] of [["open", ".open"], ["kit", ".kit"], ["folder", ".folder"], ["end", ".end"]]) { const e = $(s); parts[k] = [placeOf(e), e.offsetHeight]; }
    tears.forEach((t) => (t.y = placeOf(t.box))); sleeves.forEach((s) => (s.y = placeOf(s.b))); pages = links.map((a) => placeOf($(a.hash)) - vh * 0.5); parts.after = placeOf($(".end")); end = root.scrollHeight - vh;
  };
  const loop = (now) => {
    const dt = Math.min(0.05, Math.max(0, (now - prev) / 1000)); prev = now; raf = 0; let busy = false;
    const y = scrollY; at = still || Math.abs(y - at) > vh * 3 ? y : at + (y - at) * (1 - Math.exp(-dt * 13)); if (Math.abs(y - at) < 0.3) at = y; else busy = true;
    const near = (a, h) => a < at + vh * 1.1 && a + h > at - vh * 0.1;

    if (near(...parts.open)) {
      if (!still) {
        const t = (at - parts.open[0]) / vh, slide = smooth(clamp(t / 0.8)), iris = clamp((t - 0.75) / 1.15), p = clamp((t - 1.95) / 2.35);
        hero.style.transform = narrow ? `translateY(${(-101 * slide).toFixed(2)}%)` : `translateX(${(-101 * slide).toFixed(2)}%)`; hero.style.visibility = slide >= 1 ? "hidden" : "";
        front.left = narrow ? 0 : vw * 0.506 * (1 - 1.01 * slide); front.top = narrow ? hero.offsetHeight * (1 - 1.01 * slide) : 0; // nothing is drawn behind the panel
        const far = Math.hypot(vw, vh) / 2, r = iris * iris * far * 1.02, cx = narrow ? 0.5 : mix(0.753, 0.5, slide), cy = narrow ? mix(0.83, 0.5, slide) : 0.5, zoom = 1 + iris * 0.5 + iris * iris * 5.2;
        if (cx !== front.cx || cy !== front.cy || zoom !== front.zoom || r !== front.hole) { Object.assign(front, { cx, cy, zoom, hole: r }); front.dirty = true; front.spin += dt * (iris ? 0.12 : 0.3); }
        ledger.style.visibility = r < 1 ? "hidden" : ""; ledger.style.clipPath = iris >= 1 ? "" : `circle(${r.toFixed(1)}px at 50% 50%)`;
        if (iris > 0) { print(p); if (shown !== total) { shown = Math.abs(total - shown) < 0.02 ? total : shown + (total - shown) * (1 - Math.exp(-dt * 9)); count(shown); busy = true; } }
        if (iris < 1 && front.tick(dt)) busy = true;
      } else front.tick(1), front.tick(0);
    }
    for (const t of tears) if (near(t.y, t.box.clientHeight)) tear(t, clamp((at + vh - t.y) / (vh + t.box.clientHeight)));
    if (near(...parts.kit)) drawDeck(narrow ? clamp((at + vh * 0.6 - parts.kit[0]) / (vh * 0.75)) : clamp((at - parts.kit[0] + vh * 0.7) / (parts.kit[1] - vh * 0.2)));
    let full = 0;
    if (!still && !narrow && near(...parts.folder)) { const t = at - parts.folder[0], len = parts.folder[1] - vh; full = smooth(clamp((t + vh * 0.12) / (vh * 0.5))) * (1 - smooth(clamp((t - len + vh * 0.35) / (vh * 0.35)))); const g = full.toFixed(3); if (g !== win.g) { win.g = g; win.style.setProperty("--g", g); } const m = win.clientHeight + "x" + dpr; if (m !== mapped) { mapped = m; drawMap(); } }
    root.classList.toggle("away", full > 0.6);
    for (const s of sleeves) if (near(s.y - 300, 900)) { if (!s.drawn) { s.drawn = true; s.make(); } if (s.tick(dt)) busy = true; }
    if (endG && near(...parts.end)) {
      const t = (at - parts.end[0]) / vh, iris = clamp((t - 0.05) / 1.35), r = iris * iris * Math.hypot(vw, vh) * 0.51, zoom = 1 + iris * 0.4 + iris * iris * 4;
      if (r !== endG.hole || zoom !== endG.zoom) { endG.hole = r; endG.zoom = zoom; endG.dirty = true; endG.vel = Math.max(endG.vel, 0.5); }
      last.style.visibility = r < 1 ? "hidden" : ""; last.style.clipPath = iris >= 1 ? "" : `circle(${r.toFixed(1)}px at 50% 50%)`; if (iris < 1 && endG.tick(dt)) busy = true;
    }

    const k = clamp(at / end); disc.style.transform = `rotate(${(at * 0.25).toFixed(1)}deg)`; arm.style.transform = `rotate(${mix(-6, 24, k).toFixed(2)}deg)`;
    tick.style.transform = `translateX(${(-(k * 0.62 * tick.offsetWidth)).toFixed(1)}px)`;
    const swing = (at / vh) * 0.09, tri = Math.abs(((swing + 1) % 2) - 1); if (!still) rays.style.transform = `translateX(${(-tri * 38).toFixed(2)}vw)`;
    let i = -1; pages.forEach((p, n) => { if (at > p) i = n; }); if (at > parts.after - vh * 0.4) i = -1;
    if (i !== loop.i) { loop.i = i; links.forEach((a, n) => (n === i ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"))); const a = links[i]; if (a) { pill.style.left = a.offsetLeft + "px"; pill.style.width = a.offsetWidth + "px"; } pill.style.opacity = a ? 1 : 0; here.textContent = a ? a.textContent : "Runout"; }

    asleep = busy ? 0 : asleep + 1; if (asleep < 3) { raf = requestAnimationFrame(loop); }
  };
  addEventListener("scroll", wake, { passive: true });
  let later = 0, wasW = innerWidth, wasH = innerHeight; addEventListener("resize", () => { if (innerWidth === wasW && Math.abs(innerHeight - wasH) < 130 && matchMedia("(hover: none)").matches) return; wasW = innerWidth; wasH = innerHeight; clearTimeout(later); later = setTimeout(layout, 120); });
  // the keyboard can land on something the hole has not opened on yet
  $$(".hero a").forEach((a) => a.addEventListener("focus", () => { if (a.matches(":focus-visible") && scrollY > vh * 0.2 && scrollY < parts.open[1]) scrollTo(0, 0); }));
  $$(".last a").forEach((a) => a.addEventListener("focus", () => { if (a.matches(":focus-visible")) scrollTo(0, end); }));

  const seen = new IntersectionObserver((es) => es.forEach((e) => { if (!e.isIntersecting) return; seen.unobserve(e.target); if (e.target.classList.contains("cut")) type(e.target); else e.target.classList.add("in"); }), { rootMargin: "0px 0px -8% 0px" });
  $$(".see").forEach((e) => seen.observe(e)); const seenCut = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { seenCut.unobserve(e.target); type(e.target); } }), { threshold: 0.35 }); cuts.forEach((c) => seenCut.observe(c));
  const begin = () => { front.born = 0; front.vel = 1.6; front.dirty = true; hero.classList.remove("in"); bar.classList.remove("ready"); void hero.offsetWidth; requestAnimationFrame(() => { hero.classList.add("in"); bar.classList.add("ready"); }); wake(); };

  resizeRecord(12); wallpaper(); layout(); loadDeck();
  if (still) { front.born = 1; front.vel = 0; bar.classList.add("ready"); hero.classList.add("in"); front.dirty = true; wake(); }
  new ResizeObserver(() => { measure(); wake(); }).observe(document.body);
  Promise.race([document.fonts.ready.then(() => Promise.all([document.fonts.load(`12px "Fragment Mono"`), document.fonts.load(`500 40px "Host Grotesk"`)])), new Promise((r) => setTimeout(r, 1200))]).catch(() => {}).then(() => { wallpaper(); layout(); if (!still) begin(); if (location.hash.length > 1 && $(location.hash)) { scrollTo(0, placeOf($(location.hash)) - gapTo(location.hash.slice(1))); } });
})();
