/* The small stuff: keys that open as you approach, text that retypes itself, an email
   address you can brush, and a footer line you can pluck. */
(() => {
  const NOISE = "#%&$@*+=/<>?{}";
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const mouse = { x: -999, y: -999, on: false };
  const UI = (window.UI = { still: false, mouse });

  /* Change text by running each character through noise, left to right. Same length each frame, so nothing jumps. */
  const running = new WeakMap();
  const retype = (el, text, ms = 320) => {
    cancelAnimationFrame(running.get(el));
    if (UI.still) { el.textContent = text; return; }
    const from = el.textContent, start = performance.now(), n = Math.max(from.length, text.length);
    const step = (now) => {
      const k = (now - start) / ms, edge = k * (n + 4) - 4;
      if (k >= 1) { el.textContent = text; return; }
      let s = "";
      for (let i = 0; i < n; i++) {
        const c = i < edge ? text[i] ?? "" : i < edge + 4 ? NOISE[Math.floor(Math.random() * NOISE.length)] : from[i] ?? "";
        s += c;
      }
      el.textContent = s;
      running.set(el, requestAnimationFrame(step));
    };
    running.set(el, requestAnimationFrame(step));
  };

  UI.retype = retype;

  /* Fetch a script the first time it is wanted. */
  const fetched = {};
  UI.load = (src) => (fetched[src] ??= new Promise((done, fail) => {
    const s = document.createElement("script");
    s.src = src;
    s.onload = done;
    s.onerror = () => { delete fetched[src]; s.remove(); fail(new Error("Could not load " + src)); };
    document.head.append(s);
  }));

  /* ---------- keys ---------- */
  const keys = $$(".key").map((el) => {
    const label = el.textContent.trim();
    if (!el.hasAttribute("aria-label")) el.setAttribute("aria-label", label);
    el.innerHTML = '<span class="l" aria-hidden="true">[</span><span class="t" aria-hidden="true"></span><span class="r" aria-hidden="true">]</span>';
    const key = { el, label, slot: el.closest(".slot"), l: $(".l", el), t: $(".t", el), r: $(".r", el), gap: 0, vel: 0, down: false };
    key.t.textContent = label;
    el.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") retype(key.t, key.label, 260); });
    el.addEventListener("pointerdown", () => { key.down = true; });
    el.addEventListener("click", () => { key.vel = 190; });
    return key;
  });
  addEventListener("pointerup", () => keys.forEach((k) => { k.down = false; }));
  addEventListener("pointercancel", () => keys.forEach((k) => { k.down = false; }));
  UI.relabel = (el, text) => {
    const key = keys.find((k) => k.el === el);
    key.label = text;
    el.setAttribute("aria-label", text);
    retype(key.t, text);
  };

  /* ---------- the email address ---------- */
  const email = $(".email"), address = email.textContent.trim(), said = $("[role=status]");
  let letters = [], back = 0;
  const spell = (text) => {
    email.innerHTML = "";
    letters = [...text].map((c) => {
      const el = document.createElement("i");
      el.textContent = c;
      email.append(el);
      return { el, c, y: 0, v: 0 };
    });
  };
  spell(address);
  const say = (text, then) => {
    clearTimeout(back);
    const n = letters.length;
    spell(text.length < n && innerWidth > 720 ? text.padStart(n) : text.padEnd(n));
    letters.forEach((l, i) => {
      if (UI.still) return;
      l.v = -260 - i * 3;
      const c = l.c;
      if (c === " ") return;
      let left = 2 + Math.floor(i / 3);
      const tick = () => {
        l.el.textContent = left-- > 0 ? NOISE[Math.floor(Math.random() * NOISE.length)] : c;
        if (left >= 0) setTimeout(tick, 32);
      };
      tick();
    });
    if (then) back = setTimeout(then, 1700);
  };
  const copy = async () => {
    let ok = true;
    try { await navigator.clipboard.writeText(address); }
    catch {
      const box = document.createElement("textarea");
      box.value = address;
      box.style.cssText = "position:fixed;opacity:0";
      document.body.append(box);
      box.select();
      ok = document.execCommand("copy");
      box.remove();
    }
    said.textContent = ok ? "Email address copied" : "Could not copy the address";
    say(ok ? "Copied" : "Copy failed", () => { say(address); said.textContent = ""; });
  };
  email.addEventListener("click", copy);
  $("[data-copy]").addEventListener("click", copy);

  /* ---------- the footer line ---------- */
  const string = $(".string"), foot = $(".footer");
  let beads = [], pluck = { amp: 0, at: 0.5, t: 0 }, lastY = 0;
  const layString = () => {
    string.innerHTML = "";
    const probe = document.createElement("i");
    probe.textContent = "─";
    string.append(probe);
    const n = Math.ceil(innerWidth / probe.getBoundingClientRect().width) + 1;
    beads = [probe];
    for (let i = 1; i < n; i++) { const b = probe.cloneNode(true); string.append(b); beads.push(b); }
  };
  addEventListener("pointermove", (e) => {
    if (UI.still) return;
    const y = foot.getBoundingClientRect().top;
    if (lastY && (lastY - y) * (e.clientY - y) < 0) {
      pluck = { amp: Math.min(20, 6 + Math.abs(e.clientY - lastY) * 0.7), at: Math.min(0.95, Math.max(0.05, e.clientX / innerWidth)), t: 0 };
    }
    lastY = e.clientY;
  });
  const drawString = (dt) => {
    if (!pluck.amp) return;
    pluck.t += dt;
    const a = pluck.amp * Math.exp(-pluck.t * 2.1), n = beads.length;
    const done = a < 0.25;
    for (let i = 0; i < n; i++) {
      const x = i / (n - 1);
      let y = 0;
      // the first few harmonics of a string pulled at one point
      if (!done) for (let h = 1; h <= 6; h++) y += ((Math.sin(h * Math.PI * pluck.at) * 2.2) / (h * h)) * Math.sin(h * Math.PI * x) * Math.cos(h * 15 * pluck.t) * Math.exp(-pluck.t * h * 0.5);
      beads[i].style.transform = done ? "" : `translateY(${(y * a).toFixed(1)}px)`;
      beads[i].style.color = !done && Math.abs(y * a) > 7 ? "var(--sun)" : "";
    }
    if (done) pluck.amp = 0;
  };

  /* ---------- carousel buttons ---------- */
  $$("[data-turn]").forEach((b) => b.addEventListener("click", () => Carousel.turn(+b.dataset.turn)));
  const pause = $("[data-pause]");
  pause.addEventListener("click", () => UI.relabel(pause, Carousel.togglePause() ? "Play" : "Pause"));

  UI.resize = layString;
  UI.setStill = (still) => {
    UI.still = still;
    pause.hidden = still;
    pause.style.display = still ? "none" : "";
  };

  UI.update = (dt) => {
    drawString(dt);
    if (UI.still) return;
    for (const k of keys) {
      if (k.slot?.inert) continue;
      const box = k.el.getBoundingClientRect();
      if (box.bottom < 0 || box.top > innerHeight) continue;
      const dx = Math.max(box.left - mouse.x, 0, mouse.x - box.right), dy = Math.max(box.top - mouse.y, 0, mouse.y - box.bottom);
      const near = mouse.on ? Math.max(0, 1 - Math.hypot(dx, dy) / 110) : 0;
      const want = k.down ? -3 : Math.max(near * near * 7, k.el.matches(":focus-visible") ? 7 : 0);
      k.vel += ((want - k.gap) * 520 - k.vel * 22) * dt;
      k.gap += k.vel * dt;
      if (Math.abs(k.gap - want) < 0.05 && Math.abs(k.vel) < 0.5) { k.gap = want; k.vel = 0; }
      const g = k.gap.toFixed(1);
      if (g !== k.was) {
        k.was = g;
        k.l.style.transform = `translateX(${-g}px)`;
        k.r.style.transform = `translateX(${g}px)`;
      }
    }
    const box = email.getBoundingClientRect();
    if (box.top < innerHeight && box.bottom > 0) {
      const w = box.width / letters.length, over = mouse.on && mouse.y > box.top - 30 && mouse.y < box.bottom + 30;
      letters.forEach((l, i) => {
        const d = Math.abs(box.left + (i + 0.5) * w - mouse.x), want = over ? -14 * Math.exp(-((d / 46) ** 2)) : 0;
        l.v += ((want - l.y) * 340 - l.v * 17) * dt;
        l.y += l.v * dt;
        const y = Math.abs(l.y) < 0.1 && Math.abs(l.v) < 1 ? 0 : l.y;
        if (y !== l.was) {
          l.was = y;
          l.el.style.transform = y ? `translateY(${y.toFixed(1)}px)` : "";
          l.el.style.color = y < -7 ? "var(--sun)" : "";
        }
      });
    }
  };
})();
