/* The drawing in each slot, picked by its data-art. Each one is a small scene of what the
   project does, on a grid 32 wide and 7 high. It plays when its slot comes to the front.
   Tapping it swaps the drawing for the working demo of the same name in demos.js. */
(() => {
  const W = 32, H = 7;
  const NOISE = "#%&$@*+=/<>?{}";
  const clamp = (v) => Math.min(1, Math.max(0, v));
  const ease = (k) => 1 - Math.pow(1 - clamp(k), 3);
  const ink = (name, text) => `<span class="${name}">${text}</span>`;
  const typed = (text, t, from, speed) => text.slice(0, Math.max(0, Math.floor((t - from) * speed)));
  const strip = (inside) => ["╭" + "─".repeat(W - 2) + "╮", "│" + inside + "│", "╰" + "─".repeat(W - 2) + "╯"];

  /* Each scene: how long it plays, and its rows at a time. Its last frame is the one it rests on. */
  const scenes = {
    // double-tap Shift, type, and the pill grows to fit the question and the answer
    pill: [3.6, (t) => {
      const lit = (from) => (t > from && t < from + 0.16 ? ink("sun", "[shift]") : ink("dim", "[shift]"));
      const rows = [lit(0.1) + " " + lit(0.36)];
      if (t < 0.6) return rows;
      const ask = "Why is the sky dark at night", say = ["The universe is young, so", "most starlight is still on", "its way"];
      const q = typed(ask, t, 0.7, 30);
      let from = 1.9;
      const lines = say.map((line) => { const s = typed(line, t, from, 45); from += line.length / 45; return s; }).filter(Boolean);
      const w = Math.max(4, q.length + 1, ...lines.map((l) => l.length)), wide = Math.min(W - 4, w);
      const cursor = t < 1.8 && q.length < wide ? ink("sun", "▌") : "";
      return rows.concat(
        "╭" + "─".repeat(wide + 2) + "╮",
        "│ " + ink("ice", q) + cursor + " ".repeat(wide - q.length - (cursor ? 1 : 0)) + " │",
        lines.map((l) => "│ " + l.padEnd(wide) + " │"),
        "╰" + "─".repeat(wide + 2) + "╯");
    }],

    // the function keys, then the volume slider that a tap opens
    touchbar: [2.4, (t) => {
      const keys = " F1 2 3 4 5 6 7 8 9 10 11 12 ";
      const top = strip(keys + (t > 0.3 && t < 0.6 ? ink("sun", "›") : ink("ice", "›")));
      const open = ease((t - 0.5) / 0.5), at = Math.round(2 + 10 * ease((t - 1.1) / 1));
      if (!open) return top;
      const cut = Math.round((1 - open) * (W - 2)); // slides in from the right
      const cells = [...[..." × volume "].map((c) => [c, ""]), ...Array.from({ length: 18 }, (_, i) => (i === at ? ["●", "sun"] : i < at ? ["━", "ice"] : ["─", "dim"])), [" ", ""], [" ", ""]];
      const inside = " ".repeat(cut) + cells.slice(0, W - 2 - cut).map(([c, name]) => (name ? ink(name, c) : c)).join("");
      return top.concat("", strip(inside));
    }],

    // the repo's own result for English prose: 560 bytes to 344 with zlib, 232 with the model
    compress: [1.8, (t) => {
      const bar = (name, share, from, color) => {
        const k = ease((t - from) / 0.9), n = Math.round(21 * share * k);
        return ink(color, name.padEnd(6) + "#".repeat(n)) + ink("dim", "·".repeat(21 - n)) + ink(color, `${Math.round(share * 100 * k)}%`.padStart(5));
      };
      return ["560 bytes of English prose", "", bar("plain", 1, 0, "mid"), "", bar("zlib", 0.614, 0.3, "mid"), "", bar("this", 0.414, 0.6, "sun")];
    }],

    // its terminal, with its own commands
    vault: [3.2, (t) => {
      const rows = [];
      const run = (text, from, out = []) => {
        if (t < from) return;
        const s = typed(text, t, from + 0.1, 26), going = s.length < text.length;
        rows.push(ink("dim", "$ ") + ink("ice", s) + (going ? ink("sun", "▌") : ""));
        if (!going) rows.push(...out);
      };
      run("mkdir notes", 0);
      run("touch notes/todo.md", 0.7);
      run("tree", 1.8, ["└── notes", "    └── todo.md"]);
      if (t > 2.4) rows.push(ink("dim", "$ ") + ink("sun", "▌"));
      return rows;
    }],

    // the phone, and the scripts in the order its guide runs them
    phone: [2.2, (t) => {
      const steps = ["", "whatstate.sh", "backup-7pro.sh", "resize-7pro.sh", "flash.sh", "collect-logs.sh", ""];
      const screen = ["OnePlus", "7 Pro", "", "ColorOS", "15"];
      return steps.map((step, i) => {
        const line = screen[i - 1] ?? "", shown = i < 4 || t > 1.8 ? line : "";
        const body = i === 0 ? "╭─────────╮" : i === 6 ? "╰─────────╯" : "│ " + ink(i < 4 ? "mid" : "sun", shown.padEnd(7)) + " │";
        const s = typed(step, t, (i - 1) * 0.35, 50);
        return body + "   " + (s ? ink("dim", "> ") + ink("ice", s) : "");
      });
    }],

    // five of its 305 strings, as they were and as they are
    translate: [2.4, (t) => {
      const words = [["Home", "首页"], ["Log", "日志"], ["History", "历史"], ["About", "关于"], ["Extras", "拓展功能"]];
      return ["305 strings translated", ""].concat(words.map(([now, was], i) => {
        const k = (t - 0.4 - i * 0.25) / 0.6;
        if (k <= 0) return ink("mid", was);
        const text = [...now].map((c, j) => (j < k * (now.length + 3) - 3 ? c : NOISE[Math.floor(t * 24 + j * 7 + i * 3) % NOISE.length])).join("");
        return ink(k < 1 ? "sun" : "ice", text.padEnd(12)) + (k < 1 ? "" : ink("dim", was));
      }));
    }],
  };

  /* ---------- the design sites: a picture of each, set in characters until it comes to the front ---------- */
  const CELL = 9, SET = "#%&$@*+=/<>?{}0123456789";
  const picture = (slot) => {
    const box = slot.querySelector(".art"), link = slot.querySelector("a.key"), name = slot.dataset.site, up = innerWidth <= 720 ? (slot.dataset.at ?? 0) / 100 : 0; // which part of the picture to keep when the card is wider
    const img = new Image(), sheet = document.createElement("canvas"), type = document.createElement("canvas"), pen = sheet.getContext("2d");
    let cols = 0, rows = 0, order = [], at = 0, want = 0, brushed = new Map(), ready = false, w = 0;
    img.alt = "";
    img.decoding = "async";
    img.draggable = false;
    img.style.objectPosition = `50% ${up * 100}%`;
    box.append(img, sheet);
    const cell = (i) => [(i % cols) * CELL, Math.floor(i / cols) * CELL];
    const cover = (i) => { const [x, y] = cell(i); pen.drawImage(type, x * 2, y * 2, CELL * 2, CELL * 2, x, y, CELL, CELL); };
    const bare = (i) => { const [x, y] = cell(i); pen.clearRect(x, y, CELL, CELL); };
    const lay = () => {
      w = box.clientWidth;
      cols = Math.ceil(w / CELL); rows = Math.ceil(box.clientHeight / CELL);
      sheet.width = type.width = cols * CELL * 2; sheet.height = type.height = rows * CELL * 2;
      sheet.style.width = cols * CELL + "px"; sheet.style.height = rows * CELL + "px";
      pen.scale(2, 2);
      // white characters, then the picture poured into them. Nothing is read back, so it works from a file too
      const c = type.getContext("2d");
      c.scale(2, 2);
      c.font = `${CELL * 1.25}px ${getComputedStyle(document.body).fontFamily}`;
      c.textAlign = "center"; c.textBaseline = "middle";
      for (let i = 0; i < cols * rows; i++) { const [x, y] = cell(i); c.fillText(SET[(i * 7 + ((i * i) >> 3)) % SET.length], x + CELL / 2, y + CELL / 2); }
      c.globalCompositeOperation = "source-in";
      const k = Math.max((cols * CELL) / img.naturalWidth, (rows * CELL) / img.naturalHeight), iw = img.naturalWidth * k, ih = img.naturalHeight * k;
      c.drawImage(img, (cols * CELL - iw) / 2, (rows * CELL - ih) * up, iw, ih);
      c.globalCompositeOperation = "destination-over";
      c.fillStyle = "#04060c";
      c.fillRect(0, 0, cols * CELL, rows * CELL);
      order = Array.from({ length: cols * rows }, (_, i) => i).sort((a, b) => (a % cols) + ((a * 97) % 31) - (b % cols) - ((b * 97) % 31)); // roughly left to right
      at = want ? order.length : 0;
      if (at) pen.clearRect(0, 0, cols * CELL, rows * CELL); else order.forEach(cover);
      ready = true;
    };
    img.addEventListener("load", () => { if (UI.still) sheet.hidden = true; else lay(); });
    box.addEventListener("click", () => link.click());
    // brushing the picture turns it back to characters for a moment
    box.addEventListener("pointermove", (e) => {
      if (!ready || UI.still || e.pointerType !== "mouse" || at < order.length) return;
      const x = Math.floor(e.offsetX / CELL), y = Math.floor(e.offsetY / CELL);
      for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) {
        const cx = x + i, cy = y + j;
        if (i * i + j * j > 10 || cx < 0 || cy < 0 || cx >= cols || cy >= rows) continue;
        const id = cy * cols + cx;
        if (!brushed.has(id)) cover(id);
        brushed.set(id, 0.25 + ((id * 13) % 10) / 22);
      }
    });
    return {
      seconds: 0, show() {},
      fetch() { if (!img.src) img.src = `design/shots/${name}${innerWidth <= 720 ? "-s" : ""}.webp`; img.style.objectPosition = `50% ${up * 100}%`; },
      front(on) { want = on ? 1 : 0; if (UI.still) sheet.hidden = true; },
      /* the picture, with none of the characters: it is about to grow, or has just shrunk back */
      clear() { want = 1; at = order.length; brushed.clear(); if (ready) pen.clearRect(0, 0, sheet.width, sheet.height); },
      tick(dt) {
        if (!ready || sheet.hidden) return;
        if (box.clientWidth && Math.abs(box.clientWidth - w) > 1) lay();
        const to = want ? order.length : 0, by = Math.ceil((order.length * dt) / 0.75);
        for (let k = 0; k < by && at !== to; k++) { if (at < to) bare(order[at++]); else cover(order[--at]); }
        for (const [i, t] of brushed) { if (t - dt <= 0) { brushed.delete(i); if (at === order.length) bare(i); } else brushed.set(i, t - dt); }
      },
    };
  };

  const cards = new Map(Carousel.all.map((slot) => {
    if (slot.dataset.site) return [slot, picture(slot)];
    const scene = scenes[slot.dataset.art], box = slot.querySelector(".art"), key = slot.querySelector(".try"), about = slot.querySelector(".about");
    if (!scene || !box) return [slot, null];
    const pre = document.createElement("pre");
    box.append(pre);
    const s = { art: slot.dataset.art, slot, box, pre, key, about, words: about?.innerHTML, seconds: scene[0], was: "", show(t) {
      const rows = scene[1](t).flat();
      while (rows.length < H) rows.push("");
      const html = rows.join("\n");
      if (html !== s.was) pre.innerHTML = s.was = html;
    } };
    s.show(99);
    key?.addEventListener("click", (e) => (live === s ? close(true) : open(s, e.detail === 0)));
    box.addEventListener("click", () => { if (live !== s) open(s); });
    return [slot, s];
  }));
  const cardAt = (i) => cards.get(Carousel.slots[i]);

  /* ---------- the working demos ---------- */
  let live = null;
  const open = async (s, byKey = false) => {
    close();
    live = s;
    Carousel.live = true;
    s.show(99);
    UI.relabel(s.key, "Close");
    s.about.setAttribute("aria-live", "polite");
    try { await UI.load("js/demos.js"); }
    catch {
      if (live === s) { close(); s.about.textContent = "The demo didn't load. Check your connection and try again"; }
      return;
    }
    if (live !== s) return;
    const el = document.createElement("div");
    el.className = "demo";
    s.pre.hidden = true;
    s.box.removeAttribute("aria-hidden");
    s.box.append(el);
    s.slot.classList.add("live");
    let run = null;
    s.stop = Demos.start(s.art, el, {
      still: UI.still,
      /* the line under the name. Words in <b> can be tapped, when the demo has asked for samples() */
      say: (html) => { s.about.innerHTML = html; },
      samples: (act) => {
        run = act;
        s.about.querySelectorAll("b").forEach((b) => {
          const key = document.createElement("button");
          key.type = "button";
          key.className = "tap ice";
          key.textContent = b.textContent;
          key.addEventListener("click", () => run(key.textContent));
          b.replaceWith(key);
        });
      },
      // on a phone this would throw the keyboard up over the demo, so there it waits to be tapped
      focus: (input, all) => { if (byKey || matchMedia("(hover: hover)").matches) { input.focus({ preventScroll: true }); if (all) input.select(); } },
    });
  };
  const close = (refocus = false) => {
    const s = live;
    if (!s) return;
    live = null;
    Carousel.live = false;
    s.stop?.();
    s.stop = null;
    s.box.querySelector(".demo")?.remove();
    s.pre.hidden = false;
    s.box.setAttribute("aria-hidden", "true");
    s.slot.classList.remove("live");
    s.about.innerHTML = s.words;
    s.about.classList.remove("sun");
    s.about.removeAttribute("aria-live");
    UI.relabel(s.key, "Try it");
    if (refocus) s.key.focus({ preventScroll: true });
  };
  addEventListener("keydown", (e) => { if (e.key === "Escape" && live) close(true); });

  /* ---------- the two sets ---------- */
  let front = null, at = 0;
  const sets = [...document.querySelectorAll("[data-show]")];
  const fetchAll = () => Carousel.all.forEach((slot) => cards.get(slot)?.fetch?.());
  const mark = () => sets.forEach((b) => b.setAttribute("aria-pressed", b.dataset.show === Carousel.set));
  const swap = (set, quietly) => {
    if (set === Carousel.set) return;
    close();
    front?.front?.(false);
    front = null;
    // quietly means the page was just opened, perhaps by the way back from one of the sites
    Carousel.use(set, quietly ? Math.max(0, Carousel.all.filter((s) => s.dataset.set === set).findIndex((s) => s.dataset.site === opened.get())) : 0);
    if (set === "design") fetchAll();
    mark();
    if (quietly) return;
    opened.set("");
    Carousel.enter();
    Carousel.resize();
    Carousel.update(0);
    Glyphs.regroup();
    if (!UI.still) Carousel.slots.forEach((slot) => slot.animate([{ opacity: 0 }, { opacity: 0, offset: 0.35 }, { opacity: 1 }], { duration: 620, easing: "ease-out" }));
  };
  sets.forEach((b) => {
    b.addEventListener("click", () => swap(b.dataset.show));
    b.addEventListener("pointerenter", () => { if (b.dataset.show === "design") fetchAll(); }); // a head start on the pictures
  });
  /* ---------- opening a design site, and coming back from it ---------- */
  // The card's picture lifts off the ring, its corners move out to the window's, and then the page is loaded.
  // Coming back it starts full size and lands on its card. Drawn here and not left to the browser's own page
  // transitions, which some browsers don't have and others drop halfway. Which site was opened is kept,
  // so the way back leads to the same card.
  const opened = { get() { try { return sessionStorage.opened; } catch { return undefined; } }, set(name) { try { sessionStorage.opened = name; } catch { /* private mode */ } } };
  const slotOf = (name) => Carousel.all.find((slot) => slot.dataset.site === name);
  const p = [{}, {}, {}, {}], glide = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(2 - 2 * k, 3) / 2);
  let flight = null;
  /* a w by h box, bent so its corners sit on the four points: how a flat picture looks on a turned card */
  const bend = (w, h) => {
    const [o, r, q, d] = p, x1 = r.x - q.x, x2 = d.x - q.x, y1 = r.y - q.y, y2 = d.y - q.y, sx = o.x - r.x + q.x - d.x, sy = o.y - r.y + q.y - d.y;
    const den = x1 * y2 - x2 * y1, g = (sx * y2 - x2 * sy) / den, k = (x1 * sy - sx * y1) / den;
    return `matrix3d(${[(r.x - o.x + g * r.x) / w, (r.y - o.y + g * r.y) / w, 0, g / w, (d.x - o.x + k * d.x) / h, (d.y - o.y + k * d.y) / h, 0, k / h, 0, 0, 1, 0, o.x, o.y, 0, 1].map((n) => n.toFixed(8)).join()})`;
  };
  const lift = (slot) => {
    const art = slot.querySelector(".art"), el = document.createElement("div"), img = el.appendChild(document.createElement("img"));
    el.className = "flight"; img.alt = ""; img.decoding = "sync"; img.src = art.querySelector("img").src; img.style.objectPosition = art.querySelector("img").style.objectPosition;
    cards.get(slot).clear();
    art.style.visibility = "hidden";
    document.body.append(el);
    let raf = 0;
    const pose = (k) => { // 0 on the card, 1 filling the window
      const i = Carousel.slots.indexOf(slot), W = innerWidth, H = innerHeight, w = art.offsetWidth, h = art.offsetHeight, u = art.offsetLeft - Carousel.w / 2, v = art.offsetTop - Carousel.h / 2;
      [[u, v, 0, 0], [u + w, v, W, 0], [u + w, v + h, W, H], [u, v + h, 0, H]].forEach(([a, b, x, y], n) => { const c = Carousel.project(i, a, b, p[n]); c.x += (x - c.x) * k; c.y += (y - c.y) * k; });
      const bw = w + (W - w) * k, bh = h + (H - h) * k;
      el.style.width = bw + "px"; el.style.height = bh + "px"; el.style.transform = bend(bw, bh);
    };
    const fill = () => { el.style.width = "100%"; el.style.height = "100%"; el.style.transform = "none"; };
    const run = (from, to, ms, done) => {
      cancelAnimationFrame(raf);
      let start = 0;
      const step = (now) => { start ||= now; const k = Math.min(1, (now - start) / ms); pose(from + (to - from) * glide(k)); if (k < 1) raf = requestAnimationFrame(step); else done(); };
      raf = requestAnimationFrame(step);
    };
    const land = () => { el.remove(); art.style.visibility = ""; if (flight === me) flight = null; };
    const me = { grow: (then) => { pose(0); run(0, 1, 620, () => { fill(); then(); }); }, fill, shrink: () => run(1, 0, 680, land), land };
    return me;
  };
  Carousel.all.forEach((slot) => {
    const link = slot.dataset.site && slot.querySelector(".project-keys a");
    if (!link) return;
    // a head start on the page, so it is there by the time the picture has grown
    slot.addEventListener("pointerenter", () => { const l = document.createElement("link"); l.rel = "prefetch"; l.href = link.href; document.head.append(l); }, { once: true });
    link.addEventListener("click", (e) => {
      opened.set(slot.dataset.site);
      if (UI.still || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !slot.querySelector(".art img")?.naturalWidth) return;
      e.preventDefault();
      if (flight) return;
      flight = lift(slot);
      flight.grow(() => { location.href = link.href; });
    });
  });
  addEventListener("keydown", (e) => { if (e.key === "Escape") flight?.shrink(); }); // Escape also stops a page from loading
  addEventListener("pageshow", (e) => { if (e.persisted && flight) UI.still ? flight.land() : flight.shrink(); }); // kept by the browser as it was left: full size
  addEventListener("pagehide", () => flight?.fill());

  // the design sites link back here
  // (and so does the browser's own back button, when the page has to be loaded again)
  const kind = performance.getEntriesByType("navigation")[0]?.type, returned = kind === "back_forward" && opened.get();
  const from = kind === "reload" ? "" : returned || (location.hash === "#design" && document.referrer.startsWith(location.origin) && document.referrer.match(/\/design\/(\w+)\//)?.[1]);
  if (from) opened.set(from);
  if (location.hash === "#design" || returned) swap("design", true);
  mark();
  if (from && slotOf(from) && !UI.still && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    flight = lift(slotOf(from));
    flight.fill();
    const img = slotOf(from).querySelector(".art img");
    // main.js lays the page out next, so the card is not there to land on until a frame later
    Promise.race([img.decode().catch(() => {}), new Promise((r) => setTimeout(r, 500))]).then(() => requestAnimationFrame(() => requestAnimationFrame(() => { Page.settle(); flight?.shrink(); })));
  }

  window.Projects = {
    /* ready: the ring is built and on screen */
    update(dt, i, ready, still) {
      const s = cardAt(i) ?? null;
      if (s !== front) {
        if (live && live !== s) close();
        front?.show(99);
        front?.front?.(false);
        front = s;
        at = 0;
        if (!still) s?.show(0);
      }
      if (Carousel.set === "design") {
        s?.front(ready || still);
        Carousel.slots.forEach((slot) => cards.get(slot).tick(dt));
        return;
      }
      if (!s || s === live || at > s.seconds) return;
      if (still) at = 99;
      else if (ready) at += dt;
      s.show(at > s.seconds ? 99 : at);
    },
  };
})();
