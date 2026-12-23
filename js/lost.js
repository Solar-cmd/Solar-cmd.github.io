/* The 404 page: the number is built from loose characters, which let go and pile up at the
   bottom of the window. Brush the pile to throw them about, or put the number back. */
(() => {
  const h1 = document.querySelector("h1"), again = document.querySelector("[data-again]"), label = again.querySelector(".t");
  const words = [document.querySelector(".lost p"), document.querySelector(".lost nav")];
  const canvas = document.getElementById("glyphs"), ctx = canvas.getContext("2d");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const COLORS = { fill: "#e6edfb", edge: "#3f5b92", hot: "#f38020" };
  const mouse = { x: -999, y: -999, vx: 0, vy: 0 };
  let grains = [], cw = 10, size = 16, fallen = false, wait = 1.2, last = performance.now(), key = "";

  const lay = () => {
    const dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(innerWidth * dpr);
    canvas.height = Math.round(innerHeight * dpr);
    canvas.style.width = innerWidth + "px";
    canvas.style.height = innerHeight + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    const cells = [];
    let cols = 0, rows = 0;
    for (const c of h1.textContent) {
      const b = AsciiRest.banner(c, { font: "bold", effect: "still" });
      b.default()(0).split("\n").forEach((row, y) => [...row].forEach((ch, x) => {
        if (ch !== " ") cells.push({ x: cols + x, y, ch: ch === "▓" || ch === "█" ? c : ch, fill: ch === "▓" || ch === "█" });
      }));
      cols += b.meta.cols + 1;
      rows = b.meta.rows;
    }
    const style = getComputedStyle(h1.parentElement), left = parseFloat(style.paddingLeft), top = parseFloat(style.paddingTop);
    cw = Math.min((innerWidth - left * 2) / cols, (innerHeight * 0.4) / (rows * 1.9), 20);
    size = cw / 0.602;
    h1.style.height = rows * cw * 1.9 + "px";
    h1.classList.add("drawn");
    grains = cells.map((c, i) => {
      const x = left + (c.x + 0.5) * cw, y = top + (c.y + 0.5) * cw * 1.9, was = grains[i];
      return { hx: x, hy: y, x: was && fallen ? Math.min(was.x, innerWidth - cw) : x, y: was && fallen ? was.y : y, vx: 0, vy: 0, a: 0, spin: 0, heat: 0, ch: c.ch, fill: c.fill, wait: Math.random() * 1.1 };
    });
  };

  const step = (dt) => {
    if (!fallen && (wait -= dt) < 0 && wait > -9) drop();
    const side = cw * 1.05, tall = size * 0.8, columns = Math.max(1, Math.floor(innerWidth / side)), stack = new Array(columns).fill(0);
    if (fallen) grains.sort((a, b) => b.y - a.y); // lowest first, so each lands on those below it
    for (const g of grains) {
      g.heat *= Math.exp(-dt * 2.5);
      if (!fallen) {
        const k = 1 - Math.exp(-dt * 7);
        g.x += (g.hx - g.x) * k;
        g.y += (g.hy - g.y) * k;
        g.a += -g.a * k;
        continue;
      }
      if ((g.wait -= dt) > 0) continue;
      const dx = g.x - mouse.x, dy = g.y - mouse.y, d = Math.hypot(dx, dy);
      if (d < 70 && Math.hypot(mouse.vx, mouse.vy) > 40) {
        g.vx += mouse.vx * 0.25 + (dx / (d || 1)) * 120;
        g.vy += Math.min(0, mouse.vy * 0.25) - 260 * (1 - d / 70);
        g.spin = (Math.random() - 0.5) * 12;
        g.heat = 1;
      }
      g.vy += 1500 * dt;
      g.vx *= Math.exp(-dt * 0.8);
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      g.a += g.spin * dt;
      if (g.x < side / 2) { g.x = side / 2; g.vx = Math.abs(g.vx) * 0.5; }
      if (g.x > innerWidth - side / 2) { g.x = innerWidth - side / 2; g.vx = -Math.abs(g.vx) * 0.5; }
      let c = Math.min(columns - 1, Math.max(0, Math.floor(g.x / side)));
      if (g.y >= innerHeight - (stack[c] + 0.6) * tall && g.vy >= 0) {
        // roll off a steep pile
        for (const n of [c - 1, c + 1]) if (n >= 0 && n < columns && stack[n] < stack[c] - 1) { c = n; break; }
        const to = (c + 0.5) * side;
        g.x += (to - g.x) * (1 - Math.exp(-dt * 14));
        g.y = innerHeight - (stack[c] + 0.6) * tall;
        g.vy = g.vy > 320 ? -g.vy * 0.22 : 0;
        g.vx *= 0.6;
        g.spin *= 0.6;
        stack[c]++;
      }
    }
    mouse.vx *= Math.exp(-dt * 12);
    mouse.vy *= Math.exp(-dt * 12);
  };

  const draw = () => {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    ctx.font = `${size}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
    for (const g of grains) {
      ctx.fillStyle = g.heat > 0.35 ? COLORS.hot : g.fill ? COLORS.fill : COLORS.edge;
      if (Math.abs(g.a) < 0.01) { ctx.fillText(g.ch, g.x, g.y); continue; }
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.rotate(g.a);
      ctx.fillText(g.ch, 0, 0);
      ctx.restore();
    }
  };

  const drop = () => {
    fallen = true;
    for (const g of grains) { g.wait = Math.random() * 1.1; g.vx = (Math.random() - 0.5) * 90; g.vy = 0; g.spin = (Math.random() - 0.5) * 5; }
    label.textContent = "Put it back";
    again.hidden = false;
  };
  again.addEventListener("click", () => {
    if (!fallen) return drop();
    fallen = false;
    wait = -10; // it stays until asked
    label.textContent = "Let it fall";
  });

  let from = null;
  addEventListener("pointermove", (e) => {
    const now = performance.now();
    if (from) {
      const dt = Math.max(8, now - from.t) / 1000;
      mouse.vx = Math.max(-1600, Math.min(1600, (e.clientX - from.x) / dt));
      mouse.vy = Math.max(-1600, Math.min(1600, (e.clientY - from.y) / dt));
    }
    from = { x: e.clientX, y: e.clientY, t: now };
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    if (!still) Sky.point(e.clientX, e.clientY);
  });
  addEventListener("click", (e) => { if (!e.target.closest("a, button")) Sky.ripple(e.clientX, e.clientY); });

  const loop = (now) => {
    requestAnimationFrame(loop);
    const dt = Math.max(0, Math.min(0.033, (now - last) / 1000));
    last = now;
    step(dt);
    draw();
  };
  const place = () => {
    const size = innerWidth + "x" + innerHeight;
    if (size === key) return;
    key = size;
    lay();
    Sky.quiet = words.map((el) => el.getBoundingClientRect());
    Sky.resize();
    if (still) draw();
  };
  Sky.still = still;
  place();
  Sky.openNow();
  Sky.start();
  addEventListener("resize", place);
  if (!still) requestAnimationFrame(loop);
})();
