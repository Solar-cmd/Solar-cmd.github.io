/* The drawing in each slot, picked by its data-art. Each one is a small scene of what the
   project does, on a grid 32 wide and 7 high. It plays when its slot comes to the front. */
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

  const slots = Carousel.slots.map((slot) => {
    const scene = scenes[slot.dataset.art], box = slot.querySelector(".art"), kind = slot.querySelector(".kind"), link = slot.querySelector("a");
    if (!scene || !box) return null;
    const pre = document.createElement("pre");
    box.append(pre);
    const s = { seconds: scene[0], was: "", show(t) {
      const rows = scene[1](t).flat();
      while (rows.length < H) rows.push("");
      const html = rows.join("\n");
      if (html !== s.was) pre.innerHTML = s.was = html;
    } };
    s.show(99);
    // point at a project and its language turns into what a click does
    if (kind && link) {
      const language = kind.textContent;
      const say = (text) => UI.retype(kind, text, 260);
      link.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") say("Open repo"); });
      link.addEventListener("pointerleave", () => say(language));
      link.addEventListener("focus", () => { if (link.matches(":focus-visible")) say("Open repo"); });
      link.addEventListener("blur", () => say(language));
    }
    return s;
  });

  let front = -1, at = 0;
  window.Projects = {
    /* ready: the ring is built and on screen */
    update(dt, i, ready, still) {
      if (i !== front) {
        slots[front]?.show(99);
        front = i;
        at = 0;
        if (!still) slots[i]?.show(0);
      }
      const s = slots[i];
      if (!s || at > s.seconds) return;
      if (still) at = 99;
      else if (ready) at += dt;
      s.show(at > s.seconds ? 99 : at);
    },
  };
})();
