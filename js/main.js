/* Runs the page: the load-in, the scroll timeline, and one loop for everything that moves. */
(() => {
  const root = document.documentElement;
  const hero = document.querySelector(".hero"), hint = document.querySelector(".hint"), name = document.querySelector(".nav-name");
  const foot = document.querySelector(".footer"), email = document.querySelector(".email");
  const work = document.querySelector(".work"), boot = document.getElementById("boot");
  const quiet = matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const mouse = Glyphs.mouse;
  const calm = [document.querySelector(".controls .count"), ...document.querySelectorAll(".controls .key"), document.querySelector(".nav nav"), document.querySelector(".sets")];
  // the words inside an element, not its full-width box
  const wordsIn = (el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect(); };
  const title = document.querySelector(".work h2");

  let vh = innerHeight, workTop = 0, footTop = 0, at = scrollY, last = performance.now(), width = 0, height = 0, dots = 0, words = [], seen = 0, drawn = "";

  const measure = () => {
    workTop = work.getBoundingClientRect().top + scrollY;
    footTop = foot.getBoundingClientRect().top + scrollY;
  };
  const resize = () => {
    // A phone's address bar changes only the window's height, not the layout, which is in svh. Then only the canvases follow.
    if (innerWidth === width && hero.clientHeight === vh && devicePixelRatio === dots) {
      if (innerHeight !== height) { Glyphs.fit(); Sky.resize(); }
      height = innerHeight;
      drawn = "";
      return;
    }
    const was = width && { vh, workTop, y: seen };
    width = innerWidth;
    height = innerHeight;
    dots = devicePixelRatio;
    vh = hero.clientHeight;
    measure();
    // the scroll distances grow and shrink with the window, so stay at the same moment of the page
    if (was && was.y > 0) {
      at = was.y >= was.workTop ? workTop + was.y - was.workTop : (was.y / was.workTop) * workTop;
      scrollTo({ top: at, behavior: "instant" });
    }
    Sky.resize();
    Carousel.resize();
    Glyphs.resize();
    UI.resize();
    // measured as they sit at the top of the page, whatever is scrolled to now
    const down = hero.getBoundingClientRect().top;
    words = [...hero.querySelectorAll("[data-glyphs]")].map((el) => { const r = wordsIn(el); return new DOMRect(r.x, r.y - down, r.width, r.height); });
    words.push(document.querySelector(".nav nav").getBoundingClientRect());
    drawn = "";
  };
  const setStill = () => {
    const still = quiet.matches;
    Sky.still = Carousel.still = Glyphs.still = still;
    UI.setStill(still);
    width = 0;
    resize();
    if (still) arrive();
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
  // arriving further down the page, by a link or a reload, there is no name to build
  const arrive = () => {
    loading = false;
    boot.textContent = "";
    Glyphs.finish();
    Sky.openNow();
    root.classList.add("ready");
  };

  /* ---------- pointer ---------- */
  const inHero = () => scrollY < workTop - vh * 0.2;
  addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    if (!grab && mouse.on && Glyphs.phase === "sphere" && !Glyphs.still) Glyphs.rub(e.clientX, e.clientY, e.clientX - mouse.x, e.clientY - mouse.y);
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
      Glyphs.press(e.clientX, e.clientY);
      if (e.pointerType === "touch") { mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = true; } // a finger dents it too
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
    if (e.pointerType === "touch") { mouse.x = e.clientX; mouse.y = e.clientY; }
    grab.moved += Math.abs(e.clientX - grab.x) + Math.abs(e.clientY - grab.y);
    if (grab.moved > 12) Glyphs.release(); // it was a drag, not a press
    grab.x = e.clientX;
    grab.y = e.clientY;
    grab.t = t;
  });
  const release = (e) => {
    if (grab && e.pointerId === grab.id) {
      const touch = e.pointerType === "touch";
      if (performance.now() - grab.t > 90) Glyphs.spin.vy = Glyphs.spin.vp = 0;
      Glyphs.release();
      if (touch) mouse.on = false;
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
    if (!loading && !e.target.closest("a, button, .slot > *, .under")) Sky.ripple(e.clientX, e.clientY);
  });

  addEventListener("wheel", skip, { passive: true });
  addEventListener("touchmove", skip, { passive: true });
  addEventListener("keydown", (e) => {
    if (loading) return skip();
    if (e.target.closest?.("input, textarea")) return;
    if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing || Glyphs.still) return;
    // on the sphere, typing spells
    if (Glyphs.phase === "sphere" && e.key === "Enter" && e.target === document.body) { Glyphs.press(innerWidth / 2, vh / 2); Glyphs.release(); return; }
    if (Glyphs.phase === "sphere") { if (Glyphs.type(e.key)) e.preventDefault(); return; }
    // on the name, a letter's copies jump
    if (e.key.length !== 1 || !inHero()) return;
    Glyphs.kick(e.key.toLowerCase());
  });

  /* ---------- the loop ---------- */
  // on the name and in the showcase, once nothing moves and nobody has touched anything for a while,
  // the characters are drawn one last time and left alone, and the rest runs at a third of the pace
  let touched = 0, resting = false;
  for (const kind of ["pointermove", "pointerdown", "pointerup", "keydown", "wheel", "touchmove", "focusin", "resize"]) addEventListener(kind, () => { touched = performance.now(); }, { passive: true });
  const loop = (now) => {
    requestAnimationFrame(loop);
    Glyphs.easy = !loading && !Glyphs.still && now - touched > 2500 && scrollY === seen && Math.abs(seen - at) < 1 && Glyphs.built && !mouse.held && (seen < vh * 0.03 || (seen > workTop - vh * 0.1 && Carousel.hover < 0 && !Carousel.moving && !Carousel.live));
    if (Glyphs.easy && now - last < 46) return;
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); // the first frame can be stamped before the script ran
    last = now;
    const y = seen = scrollY;
    if (loading && y > vh * 0.3) arrive();
    if (loading) loadIn(dt);
    UI.update(dt); // it measures, so it goes before anything moves

    // the timeline trails the scroll a little, so a wheel's steps don't show
    at = Glyphs.still || Math.abs(y - at) > vh * 4 ? y : at + (y - at) * (1 - Math.exp(-dt * 11));
    const p1 = clamp((at / vh - 0.04) / 1.05), p2 = clamp((at / vh - 2.15) / 1.0), p3 = Glyphs.still ? 0 : clamp((at + innerHeight - footTop) / foot.clientHeight);

    Sky.scroll(clamp(at / (workTop + 1)), 1 - 0.6 * clamp((at - workTop + vh * 0.7) / (vh * 0.7)));
    Sky.quiet = p1 < 0.15 ? words : p2 < 0.04 ? [hint.getBoundingClientRect(), Glyphs.word].filter(Boolean) : y > workTop - vh ? [wordsIn(title), ...calm.map((el) => el.getBoundingClientRect())] : [];
    Sky.disc = Glyphs.disc;
    Sky.slow = y > workTop - vh * 0.1 && Math.abs(y - at) < 1;
    const visible = Carousel.update(dt);
    Projects.update(dt, Carousel.front, visible && p2 > 0.9 && Carousel.cy < vh, Glyphs.still);
    // a still page is drawn again only when something about it is different
    const state = Glyphs.still ? [y, Carousel.rot, mouse.x, mouse.y, mouse.on].join() : "";
    const rest = Glyphs.easy && (p1 === 0 || p2 === 1);
    if ((!state || state !== drawn) && !(rest && resting)) Glyphs.draw(dt, p1, p2, visible, p3, p3 && email.getBoundingClientRect());
    resting = rest;
    drawn = state;

    root.classList.toggle("below", y > workTop - 40);
    name.classList.toggle("on", y > vh * (Glyphs.still ? 0.7 : 0.45));
    name.tabIndex = y > vh * 0.45 ? 0 : -1;
    hint.classList.toggle("on", !Glyphs.still && p1 > 0.92 && p2 < 0.04);
    hero.classList.toggle("grab", Glyphs.phase === "sphere");
  };

  // a link straight to a part of the page goes there at once, without a tour of what is above it
  const linked = document.getElementById(location.hash.slice(1));
  window.Page = { settle() { if (scrollY < 1) linked?.scrollIntoView({ behavior: "instant" }); at = seen = scrollY; } };

  setStill();
  Page.settle();
  Sky.quiet = words; // with motion off the sky is drawn once, so this has to be known first
  Sky.start();
  if (loading && (scrollY > vh * 0.3 || linked?.closest(".work, .footer"))) arrive();
  quiet.addEventListener("change", setStill);
  addEventListener("resize", resize);
  new ResizeObserver(() => { measure(); Carousel.place(); }).observe(document.body);
  requestAnimationFrame(loop);
})();
