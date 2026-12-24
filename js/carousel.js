/* The ring of slots. The slots are ordinary elements turned with CSS 3D; their frames are
   drawn by glyphs.js, which asks project() here for the same geometry. */
(() => {
  const stage = document.querySelector(".stage");
  const ring = stage.querySelector(".ring");
  const all = [...ring.querySelectorAll(".slot")];
  const now = document.querySelector(".count-now");
  let slots = [], n = 0, STEP = 0; // the set on show, and the angle between two of its slots
  const P = 1500; // the same perspective as .stage in the stylesheet
  const HOLD = 7; // seconds each slot stays at the front

  let vel = 0, target = null, held = 0, front = -1, leanX = 0, leanY = 0, wantX = 0, wantY = 0;
  let top = 0, height = 0;

  const Carousel = (window.Carousel = {
    all, slots, n, set: "", w: 460, h: 288, R: 460, rot: 0, tilt: 0, cx: 0, cy: 0,
    hover: -1, front: 0, paused: false, live: false, still: false,

    /* Show one set of slots: "code" or "design". The caller lays everything out again after it. */
    use(set, from = 0) {
      this.set = set;
      this.slots = slots = all.filter((slot) => slot.dataset.set === set);
      this.n = n = slots.length;
      STEP = (Math.PI * 2) / n;
      front = this.hover = -1;
      this.front = from;
      target = null;
      vel = held = 0;
      this.rot = -from * STEP;
      all.forEach((slot) => { slot.hidden = slot.dataset.set !== set; });
      document.querySelector(".count-all").textContent = n;
      slots.forEach((slot, i) => {
        slot.setAttribute("role", "group");
        slot.setAttribute("aria-roledescription", "slide");
        slot.setAttribute("aria-label", `${slot.querySelector("h3")?.textContent ?? "Empty slot"}, ${i + 1} of ${n}`);
      });
    },
    /* come round to the first slot from a little way off */
    enter() { if (!this.still) { this.rot = -STEP * 1.4; target = 0; } },
    /* straight to one slot, with no turning */
    show(i) { target = null; vel = held = 0; this.rot = -i * STEP; },

    get moving() { return !!drag || target !== null || Math.abs(wantX - leanX) + Math.abs(wantY - leanY) > 0.01; },
    /* where the stage is on the page */
    place() {
      const box = stage.getBoundingClientRect();
      top = box.top + scrollY;
      height = box.height;
    },
    resize() {
      this.place();
      this.w = Math.round(Math.min(innerWidth * 0.74, height * 1.02, 720));
      // 8:5, or upright on phones, where the words need the height
      this.h = Math.round(innerWidth > 720 ? this.w * 0.625 : Math.min(this.w * 1.3, height * 0.75));
      this.R = Math.round((this.w / 2 / Math.tan(Math.PI / Math.max(n, 3))) * 1.16);
      this.cx = innerWidth / 2;
      slots.forEach((slot, i) => {
        slot.style.width = this.w + "px";
        slot.style.height = this.h + "px";
        slot.style.left = -this.w / 2 + "px";
        slot.style.top = -this.h / 2 + "px";
        slot.style.transform = `rotateY(${i * STEP}rad) translateZ(${this.R}px)`;
      });
    },

    update(dt) {
      this.cy = top - scrollY + height * 0.42;
      const visible = this.cy > -height && this.cy < innerHeight + height;
      if (drag) {
        // the hand has it
      } else if (target !== null) {
        if (this.still) { this.rot = target; target = null; }
        else {
          vel += ((target - this.rot) * 60 - vel * 13) * dt;
          this.rot += vel * dt;
          if (Math.abs(target - this.rot) < 0.0005 && Math.abs(vel) < 0.002) { target = null; vel = 0; held = 0; }
        }
      } else {
        // hold on a slot, then turn to the next; wait while someone is looking at or using it
        const busy = this.still || this.paused || this.live || this.hover >= 0 || stage.matches(":focus-visible") || ring.querySelector(":focus-visible") || this.cy > innerHeight || this.cy < 0;
        held = busy ? 0 : held + dt;
        if (held >= HOLD) this.turn(1);
      }
      leanX += (wantX - leanX) * (1 - Math.exp(-dt * 5));
      leanY += (wantY - leanY) * (1 - Math.exp(-dt * 5));
      this.tilt = -0.16 - leanY * 0.05;
      this.yaw = this.rot + leanX * 0.07;
      if (visible) ring.style.transform = `translateZ(${-this.R}px) rotateX(${this.tilt}rad) rotateY(${this.yaw}rad)`;
      // what is in a slot dims as it turns away, and is gone before it could be seen from behind
      slots.forEach((slot, i) => {
        const inside = slot.firstElementChild;
        if (!inside) return;
        const o = Math.min(1, Math.max(0, (Math.cos(i * STEP + this.yaw) - this.R / (P + this.R)) * 1.7)).toFixed(2);
        if (inside.style.opacity !== o) { inside.style.opacity = o; inside.style.visibility = o > 0 ? "" : "hidden"; }
      });

      const f = ((Math.round(-this.rot / STEP) % n) + n) % n;
      if (f !== front) {
        front = this.front = f;
        flip(String(f + 1));
        slots.forEach((slot, i) => { slot.inert = i !== f; });
      }
      return visible;
    },

    /* A point on slot i, u and v pixels from its middle, to the screen. */
    project(i, u, v, out) {
      const a = i * STEP + this.yaw, s = Math.sin(a), c = Math.cos(a);
      const x = u * c + this.R * s, z = -u * s + this.R * c;
      const st = Math.sin(this.tilt), ct = Math.cos(this.tilt);
      const y2 = v * ct - z * st, z2 = v * st + z * ct - this.R;
      const k = P / (P - z2);
      out.x = this.cx + x * k;
      out.y = this.cy + y2 * k;
      out.z = z2;
      out.k = k;
      out.turn = c;
      return out;
    },

    turn(by) {
      const from = target ?? this.rot;
      target = Math.round(from / STEP - by) * STEP;
    },
    togglePause() {
      this.paused = !this.paused;
      return this.paused;
    },
  });

  Carousel.use("code");

  /* The counter rolls like a split-flap board */
  const flip = (text) => {
    if (Carousel.still || !now.animate) { now.textContent = text; return; }
    now.getAnimations().forEach((a) => a.cancel());
    now.animate([{ transform: "scaleY(1)" }, { transform: "scaleY(.05)" }], { duration: 90, easing: "ease-in" }).onfinish = () => {
      now.textContent = text;
      now.animate([{ transform: "scaleY(.05)" }, { transform: "scaleY(1)" }], { duration: 160, easing: "cubic-bezier(.2,.8,.2,1)" });
    };
    if (now.textContent === "") now.textContent = text;
  };

  /* Drag and flick */
  let drag = null, moved = 0;
  stage.addEventListener("pointerdown", (e) => {
    moved = 0;
    if (e.button || e.target.closest(".demo, .key, .tap")) return; // those are for using, not for turning
    drag = { x: e.clientX, t: performance.now(), id: e.pointerId };
    target = null;
    vel = 0;
  });
  addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, t = performance.now(), dt = Math.max(8, t - drag.t) / 1000;
    moved += Math.abs(dx);
    if (moved > 4) document.documentElement.classList.add("dragging");
    const turn = dx / (Carousel.R * 1.05);
    Carousel.rot += turn;
    vel = vel * 0.6 + (turn / dt) * 0.4;
    drag.x = e.clientX;
    drag.t = t;
  });
  const drop = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (performance.now() - drag.t > 90) vel = 0;
    drag = null;
    document.documentElement.classList.remove("dragging");
    if (moved <= 4) {
      target = Math.round(Carousel.rot / STEP) * STEP; // in case it was caught mid-turn
      // a plain click on a side slot brings it round to the front
      const i = Carousel.hover;
      if (i >= 0 && i !== front) {
        let d = i - front;
        if (d > n / 2) d -= n;
        if (d < -n / 2) d += n;
        Carousel.turn(d);
      }
      return;
    }
    // a flick coasts, then lands square on a slot
    vel = Math.max(-9, Math.min(9, vel));
    target = Math.round((Carousel.rot + vel * 0.28) / STEP) * STEP;
  };
  addEventListener("pointerup", drop);
  addEventListener("pointercancel", drop);
  stage.addEventListener("click", (e) => { if (moved > 4 && e.detail) { e.preventDefault(); e.stopPropagation(); } }, true); // the click that ends a drag, not one from a key
  stage.addEventListener("dragstart", (e) => e.preventDefault());

  stage.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || Carousel.still) return;
    wantX = (e.clientX / innerWidth) * 2 - 1;
    wantY = ((e.clientY - Carousel.cy) / height) * 2;
  });
  stage.addEventListener("pointerleave", () => { wantX = wantY = 0; });

  stage.addEventListener("keydown", (e) => {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!by || e.target.closest(".demo")) return;
    e.preventDefault();
    if (e.target !== stage) stage.focus(); // the link that had focus is about to turn away
    Carousel.turn(by);
  });
})();
