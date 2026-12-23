/* Runs the page: the load-in, the scroll timeline, and one loop for everything that moves. */
(() => {
  const root = document.documentElement;
  const hero = document.querySelector(".hero"), hint = document.querySelector(".hint"), name = document.querySelector(".nav-name");
  const work = document.querySelector(".work"), boot = document.getElementById("boot");
  const quiet = matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const mouse = Glyphs.mouse;
  const calm = [document.querySelector(".controls .count"), ...document.querySelectorAll(".controls .key"), document.querySelector(".nav nav")];
  // the words inside an element, not its full-width box
  const wordsIn = (el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect(); };
  const title = document.querySelector(".work h2");

  let vh = innerHeight, workTop = 0, at = scrollY, last = performance.now(), width = 0, height = 0, words = [];

  const resize = () => {
    // phones resize the window whenever the address bar moves; only a real change is worth a new layout
    if (innerWidth === width && Math.abs(innerHeight - height) < 120) return;
    width = innerWidth;
    height = innerHeight;
    vh = hero.clientHeight;
    workTop = work.getBoundingClientRect().top + scrollY;
    Sky.resize();
    Carousel.resize();
    Glyphs.resize();
    UI.resize();
    words = [...hero.querySelectorAll("[data-glyphs]")].map(wordsIn);
    words.push(document.querySelector(".nav nav").getBoundingClientRect());
  };
  const setStill = () => {
    const still = quiet.matches;
    Sky.still = Carousel.still = Glyphs.still = still;
    UI.setStill(still);
    width = 0;
    resize();
    if (still) { boot.textContent = ""; loading = false; Glyphs.finish(); Sky.openNow(); root.classList.add("ready"); }
  };

  /* ---------- load-in: the log in boot.js, whose characters then become the name ---------- */
  let loading = true, bootT = 0;
  const loadIn = (dt) => {
    bootT += dt;
    boot.textContent = Boot.frame(bootT);
    if (bootT >= Boot.seconds) launch();
  };
  const launch = () => {
    if (!loading) return;
    loading = false;
    const box = boot.getBoundingClientRect(), cw = box.width / Boot.cols, ch = box.height / Boot.rows, from = [];
    const size = parseFloat(getComputedStyle(boot).fontSize);
    boot.textContent.split("\n").forEach((row, y) => [...row].forEach((c, x) => {
      if (c !== " ") from.push({ x: box.left + (x + 0.5) * cw, y: box.top + (y + 0.5) * ch, ch: c, size });
    }));
    boot.textContent = "";
    Glyphs.begin(from);
    Sky.open(box.left + box.width / 2, box.top + box.height / 2);
    root.classList.add("ready");
  };
  const skip = () => {
    if (loading) launch();
  };

  /* ---------- pointer ---------- */
  const inHero = () => scrollY < workTop - vh * 0.2;
  addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    mouse.x = UI.mouse.x = e.clientX;
    mouse.y = UI.mouse.y = e.clientY;
    mouse.on = UI.mouse.on = true;
    if (!Glyphs.still) Sky.point(e.clientX, e.clientY);
  });
  document.addEventListener("pointerleave", () => { mouse.on = UI.mouse.on = false; mouse.held = 0; });

  let grab = null;
  hero.addEventListener("pointerdown", (e) => {
    if (e.button || Glyphs.still) return;
    if (loading) return skip();
    if (Glyphs.phase === "sphere") {
      grab = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId, moved: 0 };
      Glyphs.spin.drag = true;
      root.classList.add("dragging");
    } else if (e.pointerType !== "touch") mouse.held = 1;
  });
  addEventListener("pointermove", (e) => {
    if (!grab || e.pointerId !== grab.id) return;
    const t = performance.now(), dt = Math.max(8, t - grab.t) / 1000, dx = (e.clientX - grab.x) * 0.0062, dy = (e.clientY - grab.y) * 0.0062, s = Glyphs.spin;
    s.yaw += dx;
    s.pitch = clamp(s.pitch - dy, -1.4, 1.4);
    s.vy = clamp(s.vy * 0.6 + (dx / dt) * 0.4, -14, 14);
    s.vp = clamp(s.vp * 0.6 - (dy / dt) * 0.4, -8, 8);
    grab.moved += Math.abs(e.clientX - grab.x) + Math.abs(e.clientY - grab.y);
    grab.x = e.clientX;
    grab.y = e.clientY;
    grab.t = t;
  });
  const release = (e) => {
    if (grab && e.pointerId === grab.id) {
      if (performance.now() - grab.t > 90) Glyphs.spin.vy = Glyphs.spin.vp = 0;
      if (grab.moved < 5 && e.type === "pointerup") Glyphs.burst(e.clientX, e.clientY, 0.9);
      grab = null;
      Glyphs.spin.drag = false;
      root.classList.remove("dragging");
    }
    if (mouse.held) { mouse.held = 0; Glyphs.burst(e.clientX, e.clientY, 1.3); }
  };
  addEventListener("pointerup", release);
  addEventListener("pointercancel", release);
  addEventListener("click", (e) => {
    // clicks on open sky ripple it
    if (!loading && !e.target.closest("a, button, .slot > *, .footer")) Sky.ripple(e.clientX, e.clientY);
  });

  addEventListener("wheel", skip, { passive: true });
  addEventListener("touchmove", skip, { passive: true });
  addEventListener("keydown", (e) => {
    if (loading) return skip();
    // type a letter and its copies in the name jump
    if (e.metaKey || e.ctrlKey || e.altKey || e.key.length !== 1 || !inHero()) return;
    Glyphs.kick(e.key.toLowerCase());
  });

  /* ---------- the loop ---------- */
  const loop = (now) => {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (loading) loadIn(dt);

    // the timeline trails the scroll a little, so a wheel's steps don't show
    const y = scrollY;
    at = Glyphs.still || Math.abs(y - at) > vh * 4 ? y : at + (y - at) * (1 - Math.exp(-dt * 11));
    const p1 = clamp((at / vh - 0.04) / 1.05), p2 = clamp((at / vh - 2.15) / 1.0);

    Sky.scroll(clamp(at / (workTop + 1)), 1 - 0.6 * clamp((at - workTop + vh * 0.7) / (vh * 0.7)));
    Sky.quiet = p1 < 0.15 ? words : p2 < 0.04 ? [hint.getBoundingClientRect()] : y > workTop - vh ? [wordsIn(title), ...calm.map((el) => el.getBoundingClientRect())] : [];
    Sky.disc = Glyphs.disc;
    const visible = Carousel.update(dt);
    Projects.update(dt, Carousel.front, visible && p2 > 0.9 && Carousel.cy < vh, Glyphs.still);
    Glyphs.draw(dt, p1, p2, visible);
    UI.update(dt);

    root.classList.toggle("below", y > workTop - 40);
    name.classList.toggle("on", y > vh * (Glyphs.still ? 0.7 : 0.45));
    name.tabIndex = y > vh * 0.45 ? 0 : -1;
    hint.classList.toggle("on", !Glyphs.still && p1 > 0.92 && p2 < 0.04);
    hero.classList.toggle("grab", Glyphs.phase === "sphere");
  };

  setStill();
  Sky.quiet = words; // with motion off the sky is drawn once, so this has to be known first
  Sky.start();
  if (scrollY > vh * 0.3 && loading) { loading = false; Glyphs.finish(); Sky.openNow(); root.classList.add("ready"); }
  quiet.addEventListener("change", setStill);
  addEventListener("resize", resize);
  new ResizeObserver(() => { workTop = work.getBoundingClientRect().top + scrollY; }).observe(document.body);
  requestAnimationFrame(loop);
})();
