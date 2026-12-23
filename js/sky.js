/* The sky: ascii.rest's edge-orbit, played by its own player. The piece is wrapped so
   the page can draw into the same dots: a light under the pointer, ripples from clicks,
   and the first reveal, which opens outward from one point. */
(() => {
  const { mount, edgeOrbit } = AsciiRest;
  const { cols: W, rows: H } = edgeOrbit.meta;
  const DOTS = " ·•●";
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => v / 16);
  const BLUE = 5, ICE = 7, SUN = 17, GOLD = 23; // places in the piece's palette

  const canvas = document.querySelector("#sky canvas");
  const ripples = [];
  const pointer = { x: -99, y: -99, heat: 0 };
  const reveal = { r: 0, x: W / 2, y: H / 2, on: false };
  let cell = 8, left = 0, top = 0, wide = 0, tall = 0;

  const light = (chars, color, x, y, amount, hue) => {
    if (x < 0 || y < 0 || x >= W || y >= H || amount <= 0) return;
    const step = Math.min(3, Math.floor(amount * 3 + BAYER[(y & 3) * 4 + (x & 3)]));
    const k = y * (W + 1) + x; // the frame has a line break after each row
    if (step > DOTS.indexOf(chars[k])) {
      chars[k] = DOTS[step];
      if (color) color[y * W + x] = hue;
    }
  };

  const piece = {
    meta: edgeOrbit.meta,
    default() {
      const base = edgeOrbit.default();
      let last = 0, count = 0, shown = "";
      return (t, env) => {
        // while the sky is mostly covered it moves at a third of the pace, unless someone is playing with it
        if (Sky.slow && shown && ++count % 3 && !ripples.length && pointer.heat < 0.3 && reveal.r >= 240) return shown;
        return (shown = paint(t, env));
      };
      function paint(t, env) {
        const text = base(t, env);
        const dt = Math.max(0, t - last);
        last = t;
        const opening = reveal.r < 240;
        if (!opening && !ripples.length && pointer.heat < 0.02 && !Sky.quiet.length && !Sky.disc?.amount) return text;

        const chars = text.split("");
        // behind words, the sky drops to its faintest dots so they stay easy to read
        for (const q of Sky.quiet) {
          const [x0, y0] = Sky.toCell(q.left - 6, q.top - 4), [x1, y1] = Sky.toCell(q.right + 6, q.bottom + 4);
          for (let y = Math.max(0, Math.floor(y0)); y < Math.min(H, y1); y++)
            for (let x = Math.max(0, Math.floor(x0)); x < Math.min(W, x1); x++) {
              const k = y * (W + 1) + x;
              if (chars[k] !== " ") {
                chars[k] = "·";
                if (env.color) env.color[y * W + x] = Math.min(env.color[y * W + x], env.color[y * W + x] > 11 ? 13 : 4);
              }
            }
        }
        // and it opens a dark disc behind the sphere, which closes from the bottom as the characters pour out
        if (Sky.disc?.amount > 0) {
          const [cx, cy] = Sky.toCell(Sky.disc.x, Sky.disc.y), r = Sky.disc.r / cell;
          for (let y = Math.max(0, Math.ceil(cy - r)); y < Math.min(H, cy + r); y++) {
            const low = (y - cy + r) / (2 * r), amount = Math.min(Sky.disc.amount, ((1 - Sky.disc.emptied) * 1.3 - low) / 0.3);
            for (let x = Math.max(0, Math.ceil(cx - r)); x < Math.min(W, cx + r); x++)
              if (Math.hypot(x - cx, y - cy) < r && BAYER[(y & 3) * 4 + (x & 3)] < amount) chars[y * (W + 1) + x] = " ";
          }
        }
        if (pointer.heat >= 0.02) {
          const R = 7, px = Math.round(pointer.x), py = Math.round(pointer.y);
          for (let y = -R; y <= R; y++)
            for (let x = -R; x <= R; x++)
              light(chars, env.color, px + x, py + y, (1 - Math.hypot(x, y) / R) * 0.75 * pointer.heat, BLUE);
          pointer.heat *= Math.pow(0.12, dt);
        }
        for (let i = ripples.length - 1; i >= 0; i--) {
          const p = ripples[i];
          p.r += dt * 42;
          const fade = 1 - p.r / p.max;
          if (fade <= 0) { ripples.splice(i, 1); continue; }
          const steps = Math.ceil(p.r * 7) + 8;
          for (let s = 0; s < steps; s++) {
            const a = (s / steps) * Math.PI * 2, c = Math.cos(a), n = Math.sin(a);
            light(chars, env.color, Math.round(p.x + c * p.r), Math.round(p.y + n * p.r), fade * 1.1, fade > 0.6 ? SUN : ICE);
            light(chars, env.color, Math.round(p.x + c * (p.r - 2)), Math.round(p.y + n * (p.r - 2)), fade * 0.5, BLUE);
          }
        }
        if (opening) {
          if (reveal.on) reveal.r += dt * (60 + reveal.r * 1.2);
          for (let y = 0, k = 0; y < H; y++, k++)
            for (let x = 0; x < W; x++, k++) {
              const d = Math.hypot(x - reveal.x, y - reveal.y) - reveal.r;
              if (d > 0) chars[k] = " ";
              else if (d > -2.5 && reveal.on) {
                chars[k] = DOTS[d > -1 ? 2 : 1];
                if (env.color) env.color[y * W + x] = d > -1 ? GOLD : SUN;
              }
            }
        }
        return chars.join("");
      }
    },
  };

  const Sky = (window.Sky = {
    still: false,
    slow: false,
    quiet: [], // boxes of words to keep the sky calm behind
    start() {
      this.resize();
      mount(canvas, piece);
    },
    resize() {
      // Always covers the window, with a quarter spare below to sink through while scrolling.
      // Sized for the tallest the window has been at this width, so a phone's address bar can't make it jump.
      tall = innerWidth === wide ? Math.max(tall, innerHeight) : innerHeight;
      wide = innerWidth;
      const w = Math.ceil(Math.max(innerWidth * 1.04, tall * 2 * 1.25));
      if (canvas.style.width !== w + "px") canvas.style.width = w + "px";
      cell = w / W;
      // keep the sunrise, near the piece's right end, inside the window
      left = Math.max(innerWidth - w, Math.min(0, innerWidth * 0.9 - 189 * cell));
      this.scroll(this.at || 0, this.dimmed || 1);
    },
    scroll(at, dimmed) {
      this.at = at;
      this.dimmed = dimmed;
      top = -at * Math.max(0, cell * H - innerHeight);
      canvas.style.transform = `translate3d(${left.toFixed(1)}px, ${top.toFixed(1)}px, 0)`;
      canvas.style.opacity = dimmed.toFixed(3);
    },
    toCell: (x, y) => [(x - left) / cell, (y - top) / cell],
    point(x, y) {
      [pointer.x, pointer.y] = this.toCell(x, y);
      pointer.heat = 1;
    },
    ripple(x, y, max = 46) {
      if (this.still) return;
      const [cx, cy] = this.toCell(x, y);
      if (ripples.length < 6) ripples.push({ x: cx, y: cy, r: 1, max });
    },
    open(x, y) {
      [reveal.x, reveal.y] = this.toCell(x, y);
      reveal.on = true;
    },
    openNow() {
      reveal.r = 999;
    },
  });
})();
