/* The working demo behind each project card, fetched the first time a card is tapped. Each one
   takes the box to fill and a few helpers, and may return a function that clears up after it.
   Nothing here talks to a server or saves anything. */
(() => {
  const make = (tag, cls = "", text = "") => { const el = document.createElement(tag); if (cls) el.className = cls; if (text) el.textContent = text; return el; };
  const tap = (text, act, cls = "") => { const b = make("button", "tap " + cls, text); b.type = "button"; b.addEventListener("click", act); return b; };
  const field = (tag, label) => { const el = make(tag); el.setAttribute("aria-label", label); el.autocomplete = "off"; el.autocapitalize = "off"; el.spellcheck = false; el.setAttribute("autocorrect", "off"); return el; };
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  /* ---------- a letter predictor and an arithmetic coder ---------- */
  /* What it has read. Each line is one message, so it also learns how messages start and end. */
  const READ = `the quick brown fox jumps over the lazy dog
hello, how are you today?
hello world
hi, my name is
this is a test of the compression
the weather is nice today and the sun is shining
I would like to know more about how this works
what do you think about that?
it was a dark and stormy night, and the rain fell in torrents
to be or not to be, that is the question
all the things that we know about the world are small compared to what we do not know
she said that there was nothing they could do about it
he had been there before, but this time it was different
I think that the best way to learn something is to build it
there are many people who would have been able to help
once upon a time there was a little girl who lived in the forest with her mother
we were going to the house when the phone started to ring
could you please send me the file when you have time?
the computer is running a program that takes the text and makes it smaller
language models can predict the next word from the words before it
if a letter is easy to guess then it costs almost nothing to store
thank you for your help, I really appreciate it
where is the nearest train station?
they were looking for something that they had lost a long time ago
the city was quiet in the early morning, before anyone was awake
I love you more than anything in the world
this is the first time that I have ever seen anything like this
can you read this? it should be very small
the universe is young, so most of the light from the stars is still on its way
some of the most important ideas in science are also the most simple
my favorite food is pizza with cheese
you should come over and see what I have been working on
the cat sat on the mat and looked out of the window
it is not the strongest of the species that survives, but the one that can change
every day I wake up, make some coffee and start to write
let me know what you want to do next week
nothing is impossible if you have enough time and patience
the answer to the question is always the same
people have been trying to make computers think for a very long time
I am interested in machine learning, command line tools, Android and Linux
please do not forget to turn off the lights when you leave
there is no place like home
good morning, good night, good luck and see you later
how much would it cost to buy a new one?
what is the meaning of life, the universe and everything?
because, before, after, about, against, between, through, during, without, another, however, although, together
being, having, doing, going, making, taking, coming, looking, using, finding, giving, telling, working, calling, trying, asking, feeling, leaving
which, their, there, these, those, would, could, should, other, than, then, them, some, into, only, your, over, also, back, after, work, well, even, want, because, any, give, most, just, know, take, year, good, people
information, station, nation, education, question, action, computer, number, letter, water, never, under, together, everything, something, anything, someone, everyone`;
  const END = 256, DEEP = 5, TOTAL = 1 << 16;
  let seen = null;
  const note = (past, sym, by = 1) => {
    for (let k = 0; k <= DEEP; k++) {
      const key = past.slice(-k - 1).slice(k ? -k : past.length);
      if (key.length < k) break;
      let m = seen.get(key);
      if (!m) seen.set(key, (m = { n: 0, c: new Map() }));
      const c = (m.c.get(sym) || 0) + by;
      if (c) m.c.set(sym, c); else m.c.delete(sym);
      m.n += by;
    }
  };
  const symbols = (text) => [...new TextEncoder().encode(text), END];
  const START = "\n";
  const learn = () => {
    seen = new Map();
    for (const line of READ.split("\n")) {
      let past = START;
      for (const s of symbols(line)) { note(past, s); past += String.fromCharCode(s); }
    }
  };
  /* How likely every next letter is: the longest match counts most, shorter ones fill the gaps. */
  const share = new Float64Array(257), slots = new Uint32Array(258);
  const guess = (past) => {
    for (let s = 0; s < 257; s++) share[s] = s === END ? 0.01 : s >= 32 && s < 127 ? 0.0085 : 0.0014;
    for (let k = 0; k <= DEEP; k++) {
      const m = seen.get(past.slice(-k - 1).slice(k ? -k : past.length));
      if (!m || !m.n) continue;
      const kinds = m.c.size * 0.7, all = m.n + kinds;
      for (let s = 0; s < 257; s++) share[s] *= kinds / all;
      for (const [s, c] of m.c) share[s] += c / all;
    }
    let sum = 0;
    for (let s = 0; s < 257; s++) sum += share[s];
    slots[0] = 0;
    for (let s = 0; s < 257; s++) slots[s + 1] = slots[s] + 1 + Math.floor((share[s] / sum) * (TOTAL - 257));
  };
  const HALF = 2 ** 31, PART = 2 ** 30;
  /* It keeps learning from the message as it goes, then forgets it again. */
  const session = (step) => {
    if (!seen) learn();
    const told = [];
    let past = START;
    try {
      for (;;) {
        guess(past);
        const s = step();
        if (s === END) return;
        note(past, s, 1);
        told.push([past, s]);
        past += String.fromCharCode(s);
      }
    } finally { for (const [p, s] of told) note(p, s, -1); }
  };
  const encode = (text) => {
    const list = symbols(text), bits = [], cost = [];
    let low = 0, high = 2 ** 32 - 1, waiting = 0, i = 0;
    const out = (b) => { bits.push(b); while (waiting) { bits.push(1 - b); waiting--; } };
    session(() => {
      const s = list[i++], all = slots[257], range = high - low + 1;
      cost.push(-Math.log2((slots[s + 1] - slots[s]) / all));
      high = low + Math.floor((range * slots[s + 1]) / all) - 1;
      low += Math.floor((range * slots[s]) / all);
      for (;;) {
        if (high < HALF) out(0);
        else if (low >= HALF) { out(1); low -= HALF; high -= HALF; }
        else if (low >= PART && high < HALF + PART) { waiting++; low -= PART; high -= PART; }
        else break;
        low *= 2;
        high = high * 2 + 1;
      }
      return s;
    });
    waiting++;
    out(low < PART ? 0 : 1);
    const bytes = new Uint8Array(Math.ceil(bits.length / 8));
    bits.forEach((b, k) => { if (b) bytes[k >> 3] |= 128 >> (k & 7); });
    return { bytes, cost };
  };
  const decode = (bytes) => {
    const text = [];
    let low = 0, high = 2 ** 32 - 1, at = 0, value = 0;
    const next = () => { const b = at >> 3 < bytes.length ? (bytes[at >> 3] >> (7 - (at & 7))) & 1 : 0; at++; return b; };
    for (let k = 0; k < 32; k++) value = value * 2 + next();
    session(() => {
      const all = slots[257], range = high - low + 1, want = Math.floor(((value - low + 1) * all - 1) / range);
      let s = 0;
      while (slots[s + 1] <= want) s++;
      high = low + Math.floor((range * slots[s + 1]) / all) - 1;
      low += Math.floor((range * slots[s]) / all);
      for (;;) {
        if (high < HALF) { /* nothing to take off */ }
        else if (low >= HALF) { low -= HALF; high -= HALF; value -= HALF; }
        else if (low >= PART && high < HALF + PART) { low -= PART; high -= PART; value -= PART; }
        else break;
        low *= 2;
        high = high * 2 + 1;
        value = value * 2 + next();
      }
      if (s !== END) text.push(s);
      return s;
    });
    return new TextDecoder().decode(new Uint8Array(text));
  };
  const zlib = async (text) => {
    if (!window.CompressionStream) return 0;
    const pipe = new Blob([text]).stream().pipeThrough(new CompressionStream("deflate"));
    return (await new Response(pipe).arrayBuffer()).byteLength;
  };

  const demos = {
    /* Type, and watch it shrink. The letters shown are the ones decoded from the compressed bytes. */
    compress(box, { say, focus }) {
      say("Type something. Letters it didn't see coming turn orange. A tiny predictor stands in for DistilGPT2");
      const sheet = make("label", "sheet"), shown = make("div", "sheet-ink"), input = field("textarea", "Text to compress"), rows = make("pre");
      input.maxLength = 78;
      input.rows = 3;
      shown.setAttribute("aria-hidden", "true");
      sheet.append(shown, input);
      box.append(sheet, rows);
      let turn = 0;
      const update = async () => {
        const mine = ++turn, text = input.value, plain = new TextEncoder().encode(text).length;
        const { bytes, cost } = encode(text), back = decode(bytes);
        shown.textContent = "";
        let at = 0;
        for (const c of back) {
          const n = new TextEncoder().encode(c).length, bits = cost.slice(at, at + n).reduce((a, b) => a + b, 0) / n;
          at += n;
          shown.append(make("span", bits > 5.5 ? "sun" : bits > 2 ? "ice" : "", c));
        }
        let z = 0;
        try { z = await zlib(text); } catch { /* the row is left out */ }
        if (mine !== turn) return;
        const small = text ? bytes.length : 0, most = Math.max(plain, z, 1);
        rows.textContent = "";
        for (const [name, size, color] of [["plain", plain, ""], ["zlib", text ? z : 0, ""], ["this", small, "sun"]]) {
          if (name === "zlib" && text && !z) continue;
          const n = Math.round((15 * size) / most);
          rows.append(make("span", color, name.padEnd(6) + "#".repeat(n)), make("span", "dim", "·".repeat(15 - n)), make("span", color, `${size} bytes`.padStart(11)), "\n");
        }
      };
      input.addEventListener("input", update);
      input.addEventListener("keydown", (e) => { if (e.key === "Enter") e.preventDefault(); });
      input.value = "My telescope found a small green moon"; // not something it has read
      update();
      focus(input, true);
    },

    /* Double-tap Shift and ask. The commands are the app's own. */
    pill(box, { say, focus, still }) {
      say("Double-tap Shift, or tap a key here twice. The answers in this demo are canned; the app asks Claude");
      const answers = [
        [/sky|star|night/i, "The universe is young, so most starlight is still on its way"],
        [/hello|^hi\b|hey/i, "Hi. Ask me anything, or type / to see the commands"],
        [/who|aspen/i, "Aspen Wang made this. The email address is at the bottom of the page"],
        [/meaning|life|42/i, "42, though the question is still being worked out"],
        [/linux|mac|windows/i, "Pill is for the Mac. It is written in Swift"],
        [/\?$|^(what|why|how|when|where|can|is|do)\b/i, "Good question. In the app this goes to Claude, but nobody is answering in here"],
      ];
      const settings = { model: "Sonnet", route: "auto", hidden: false, top: true };
      const commands = {
        "/screen": ["Ask about your screen", "That needs the real app: it can't see your screen from here"],
        "/long": ["A detailed answer", "Type your question after it, and the answer runs to 2 to 4 paragraphs"],
        "/clip": ["Ask about what you copied", "That needs the real app: it can't read your clipboard from here"],
        "/haiku": ["Use Claude Haiku", () => { settings.model = "Haiku"; return "Haiku for the rest of this conversation"; }],
        "/sonnet": ["Use Claude Sonnet", () => { settings.model = "Sonnet"; return "Sonnet for the rest of this conversation"; }],
        "/opus": ["Use Claude Opus", () => { settings.model = "Opus"; return "Opus for the rest of this conversation"; }],
        "/local": ["Always work offline", () => { settings.route = "offline"; return "Using the offline model"; }],
        "/hide": ["Hide from screenshots", () => { settings.hidden = !settings.hidden; return settings.hidden ? "Hidden from screenshots" : "Visible in screenshots"; }],
        "/new": ["Start again", () => ""],
        "/status": ["Show the settings", () => `${settings.model}, ${settings.route}, ${settings.hidden ? "hidden from" : "visible in"} screenshots`],
        "/help": ["List the commands", () => Object.keys(commands).join(" ")],
        "/quit": ["Quit Pill", () => { setTimeout(() => toggle(false), 250); return "Bye"; }],
      };
      const keys = make("p", "row"), pill = make("form", "pill"), line = make("div", "pill-line"), input = field("input", "Ask a question"), menu = make("div", "pill-menu"), reply = make("p", "pill-reply");
      reply.setAttribute("aria-live", "polite");
      input.placeholder = "Why is the sky dark";
      input.maxLength = 80;
      input.enterKeyHint = "send";
      const send = make("button", "tap", "Ask");
      line.append(input, send);
      pill.append(line, menu, reply);
      pill.hidden = true;
      let last = 0, typing = 0;
      const toggle = (on = pill.hidden) => {
        pill.hidden = !on;
        if (!on) return;
        input.value = reply.textContent = menu.textContent = "";
        if (!still) pill.animate([{ clipPath: "inset(0 88% 0 0 round 4px)", opacity: 0.4 }, { clipPath: "inset(0 0 0 0 round 4px)", opacity: 1 }], { duration: 260, easing: "cubic-bezier(.2,.8,.2,1)" });
        input.focus({ preventScroll: true });
      };
      const press = () => {
        const now = performance.now();
        for (const k of keys.children) { k.classList.add("lit"); setTimeout(() => k.classList.remove("lit"), 140); }
        if (now - last < 450) { last = 0; toggle(); } else last = now;
      };
      keys.append(tap("[shift]", press), tap("[shift]", press));
      const answer = (text) => {
        clearInterval(typing);
        menu.textContent = "";
        if (still) { reply.textContent = text; return; }
        let n = 0;
        typing = setInterval(() => { reply.textContent = text.slice(0, (n += 2)); if (n >= text.length) clearInterval(typing); }, 40);
      };
      const run = (name) => { input.value = ""; const does = commands[name][1]; answer(typeof does === "string" ? does : does()); };
      const matches = () => (/^\/\S*$/.test(input.value) ? Object.keys(commands).filter((c) => c.startsWith(input.value.toLowerCase())) : []);
      input.addEventListener("input", () => {
        const found = matches();
        menu.textContent = "";
        if (found.length) { clearInterval(typing); reply.textContent = ""; }
        for (const c of found) { const b = tap("", () => { run(c); input.focus({ preventScroll: true }); }); b.append(make("span", "ice", c.padEnd(9)), commands[c][0]); menu.append(b); }
      });
      pill.addEventListener("submit", (e) => {
        e.preventDefault();
        const text = input.value.trim() || input.placeholder, found = matches();
        if (found.length) return run(found[0]);
        if (text[0] === "/") return answer("No such command. Type / to see them");
        input.value = text;
        input.select();
        answer((answers.find(([re]) => re.test(text)) ?? [0, "In the app this goes to Claude. In here, try asking about the night sky"])[1]);
      });
      box.append(keys, pill);
      const onKey = (e) => { if (e.key === "Shift") { if (!e.repeat) press(); } else last = 0; };
      addEventListener("keydown", onKey);
      return () => { removeEventListener("keydown", onKey); clearInterval(typing); };
    },

    /* The strip itself. Brightness dims this page; volume drives the meter. */
    touchbar(box, { say, still }) {
      say("Tap the keys, then › for brightness and volume. Brightness works on this page");
      const read = make("p", "row"), bar = make("div", "bar"), meter = make("pre", "meter"), veil = make("div", "veil");
      const level = { brightness: 1, volume: 0.6 };
      let muted = false, idle = 0, beat = 0;
      read.setAttribute("role", "status");
      document.body.append(veil);
      const tell = (text) => { read.textContent = text; };
      const show = (parts, side) => {
        clearTimeout(idle);
        bar.replaceChildren(...parts);
        if (!still) for (const p of parts) p.animate([{ transform: `translateX(${side * 40}px)`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 240, easing: "cubic-bezier(.2,.8,.2,1)" });
      };
      const flash = (b) => { b.classList.add("lit"); setTimeout(() => b.classList.remove("lit"), 180); };
      const keys = (side = -1) => {
        const list = Array.from({ length: 12 }, (_, i) => {
          const b = tap(i ? String(i + 1) : "F1", () => { flash(b); tell(`F${i + 1} pressed`); });
          b.setAttribute("aria-label", `F${i + 1}`);
          return b;
        });
        const more = tap("›", () => controls(), "ice");
        more.setAttribute("aria-label", "Show brightness and volume");
        show([...list, more], side);
      };
      const controls = (side = 1) => {
        const mute = tap(muted ? "unmute" : "mute", () => { muted = !muted; mute.textContent = muted ? "unmute" : "mute"; tell(muted ? "Muted" : "Sound on"); });
        const less = tap("‹", () => keys(), "ice");
        less.setAttribute("aria-label", "Show the function keys");
        show([less, tap("brightness", () => slider("brightness")), tap("volume", () => slider("volume")), mute], side);
      };
      const slider = (name) => {
        const shut = tap("×", () => controls(-1), "ice shut"), hold = make("span", "slide"), cells = make("span"), range = field("input", name);
        shut.setAttribute("aria-label", "Close the slider");
        range.type = "range";
        range.min = name === "brightness" ? 15 : 0;
        range.max = 100;
        range.value = level[name] * 100;
        const draw = () => {
          const v = (range.value - range.min) / (range.max - range.min), at = Math.round(v * 19);
          cells.replaceChildren(make("span", "ice", "━".repeat(at)), make("span", "sun", "●"), make("span", "dim", "─".repeat(19 - at)));
          level[name] = range.value / 100;
          if (name === "brightness") veil.style.opacity = (1 - level.brightness) * 0.85; else muted = false;
          tell(`${name === "brightness" ? "Brightness" : "Volume"} ${range.value}%`);
          clearTimeout(idle);
          idle = setTimeout(() => controls(-1), 6000); // as in the app, it closes when left alone
        };
        range.addEventListener("input", draw);
        hold.append(cells, range);
        show([shut, make("span", "slide-name", name === "brightness" ? "bright" : "volume"), hold], 1);
        draw();
      };
      const BARS = " ▁▂▃▄▅▆▇█", song = () => {
        beat += 0.09;
        const loud = muted ? 0 : level.volume;
        meter.textContent = Array.from({ length: 32 }, (_, i) => {
          const wave = Math.abs(Math.sin(beat * 2.3 + i * 0.55) * 0.55 + Math.sin(beat * 3.7 - i * 0.31) * 0.45);
          return BARS[Math.round(clamp(wave * loud * 1.15) * 8)];
        }).join("");
      };
      box.append(read, bar, meter);
      tell("Ready");
      keys();
      song();
      const timer = setInterval(song, still ? 400 : 70);
      return () => { clearInterval(timer); clearTimeout(idle); veil.remove(); };
    },

    /* The same commands and messages as VaultFS's terminal, on a small file system in memory. */
    vault(box, { say, focus, samples }) {
      say("Try <b>tree</b>, <b>cat notes/todo.md</b> or <b>help</b>. Nothing here is saved or encrypted, unlike the real one");
      const fs = { "/": ["notes", "photos"], "/notes": ["todo.md"], "/photos": ["moon.txt"], "/notes/todo.md": "finish the website\nlearn more Rust", "/photos/moon.txt": "  _..._\n .::'   `.\n:::       :\n`::.     .'\n  `':..-'" };
      const isDir = (p) => Array.isArray(fs[p]);
      const log = make("div", "term"), out = make("div"), form = make("form", "term-line"), where = make("span", "dim"), input = field("input", "Command");
      const typed = [];
      let cwd = "/", back = 0;
      const path = (p) => { const list = (p[0] === "/" ? p : p[0] === "~" ? p.slice(1) : cwd + "/" + p).split("/"), to = []; for (const s of list) if (s === "..") to.pop(); else if (s && s !== ".") to.push(s); return "/" + to.join("/"); };
      const split = (p) => [p.slice(0, p.lastIndexOf("/")) || "/", p.slice(p.lastIndexOf("/") + 1)];
      const print = (text, cls = "") => out.append(make("div", cls, text));
      const add = (p, what) => { const [dir, name] = split(p); if (!isDir(dir)) return false; if (!(p in fs)) fs[dir].push(name); fs[p] = what; return true; };
      const commands = {
        ls([t]) { const p = t ? path(t) : cwd; if (!isDir(p)) return print("ls: not a directory: " + p, "sun"); print(fs[p].map((c) => c + (isDir(path(p + "/" + c)) ? "/" : "")).join("  ") || "(empty)"); },
        cd([t = "/"]) { const p = path(t); if (!isDir(p)) return print("cd: not a directory: " + t, "sun"); cwd = p; },
        mkdir([n]) { if (!n) return print("mkdir: missing operand", "sun"); const p = path(n); if (p in fs) return print(`mkdir: '${n}': already exists`, "sun"); print(add(p, []) ? "Created: " + p : "mkdir: no such directory", ""); },
        touch([n]) { if (!n) return print("touch: missing operand", "sun"); const p = path(n); if (p in fs) return print(`touch: '${n}': already exists`, "sun"); print(add(p, "") ? "Created: " + p : "touch: no such directory"); },
        write([n, ...rest]) { const text = rest.join(" "); if (!n || !text) return print("Usage: write <file> <content>", "sun"); const p = path(n); if (isDir(p)) return print("write: is a directory: " + n, "sun"); print(add(p, (fs[p] ? fs[p] + "\n" : "") + text) ? "Wrote to: " + p : "write: no such directory"); },
        rm([n]) { if (!n) return print("rm: missing operand", "sun"); const p = path(n); if (!(p in fs) || p === "/") return print(`rm: '${n}': no such file`, "sun"); const [dir, name] = split(p); for (const k of Object.keys(fs)) if (k === p || k.startsWith(p + "/")) delete fs[k]; fs[dir] = fs[dir].filter((c) => c !== name); if (!isDir(cwd)) cwd = "/"; print("Removed: " + p); },
        cat([n]) { if (!n) return print("cat: missing operand", "sun"); const p = path(n); if (!(p in fs)) return print("cat: not found: " + n, "sun"); print(isDir(p) ? "cat: is a directory: " + n : fs[p] || "(empty)"); },
        find([t]) { if (!t) return print("find: missing pattern", "sun"); print(Object.keys(fs).filter((p) => p.toLowerCase().includes(t.toLowerCase())).join("\n") || "No results"); },
        tree([t]) { const top = t ? path(t) : cwd, lines = [top]; const walk = (p, pre) => (isDir(p) ? fs[p] : []).forEach((c, i, all) => { const end = i === all.length - 1; lines.push(pre + (end ? "└── " : "├── ") + c); walk(path(p + "/" + c), pre + (end ? "    " : "│   ")); }); walk(top, ""); print(lines.join("\n")); },
        pwd() { print(cwd); },
        clear() { out.textContent = ""; },
        help() { print("ls cd mkdir touch write rm cat find tree pwd clear help"); },
      };
      const run = (line) => {
        print(`${cwd}$ ${line}`, "dim");
        const [name, ...args] = line.split(/\s+/);
        if (Object.hasOwn(commands, name)) commands[name](args); else print(`${name}: command not found, type help`, "sun");
        where.textContent = `${cwd}$ `;
        log.scrollTop = log.scrollHeight;
      };
      form.addEventListener("submit", (e) => { e.preventDefault(); const line = input.value.trim(); input.value = ""; back = 0; if (line) { typed.unshift(line); run(line); } });
      input.addEventListener("keydown", (e) => {
        const by = { ArrowUp: 1, ArrowDown: -1 }[e.key];
        if (!by) return;
        e.preventDefault();
        back = clamp(back + by, 0, typed.length);
        input.value = typed[back - 1] ?? "";
      });
      log.addEventListener("click", () => { if (!String(getSelection())) input.focus({ preventScroll: true }); });
      out.setAttribute("aria-live", "polite");
      input.maxLength = 60;
      input.enterKeyHint = "go";
      where.textContent = "/$ ";
      form.append(where, input);
      log.append(out, form);
      box.append(log);
      samples((text) => run(text));
      focus(input);
    },

    /* The repo can rehearse its whole procedure on a simulated phone. So can this. */
    phone(box, { say, still }) {
      const steps = [
        ["whatstate.sh", () => (done.flash ? "Flashed. Collect the logs next" : done.resize ? "Resized. Ready to flash" : done.backup ? "Backed up. Resize next" : "Stock phone. Back it up first")],
        ["backup-7pro.sh", () => { done.backup = true; return "Backed up and verified. Now it is safe to resize"; }, ["Backup"]],
        ["resize-7pro.sh", () => (done.backup ? ((done.resize = true), "Partitions resized. Now flash the build") : null), ["Resize"], "Refused: there is no verified backup yet"],
        ["flash.sh", () => (done.resize ? ((done.flash = true), "Flashed. Collect the logs after the first boot") : null), ["Flash"], "Refused: the partitions have to be resized first"],
        ["collect-logs.sh", () => (done.flash ? "That is the whole rehearsal. Nobody has booted this build on a real phone yet" : null), ["Logs"], "Nothing to collect until it has been flashed"],
      ];
      const done = {}, wrap = make("div", "phone"), screen = make("pre"), list = make("div", "phone-list");
      let timer = 0;
      const draw = (lines, color = "mid") => {
        screen.replaceChildren("╭─────────╮\n");
        for (let i = 0; i < 5; i++) screen.append("│ ", make("span", color, (lines[i] ?? "").padEnd(7)), " │\n");
        screen.append("╰─────────╯");
      };
      const rest = () => draw(done.flash ? ["ColorOS", "15", "", "", "?"] : ["OnePlus", "7 Pro", "", done.backup ? "backup" : "", done.resize ? "resized" : ""], done.flash ? "sun" : "mid");
      const result = (text, bad) => { say(text); box.parentElement.parentElement.querySelector("p").classList.toggle("sun", !!bad); };
      const buttons = steps.map(([name, act, title, no]) => {
        const b = tap("> " + name, () => {
          clearInterval(timer);
          const text = act();
          if (text === null) {
            result(no, true);
            draw(["", "Refused"], "sun");
            if (!still) screen.animate([0, -6, 5, -3, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 260 });
            return;
          }
          const finish = () => { rest(); result(text); if (title) b.classList.add("ice"); };
          if (!title || still) return finish();
          let k = 0;
          result("Running " + name);
          timer = setInterval(() => {
            k++;
            draw([title[0], "", "#".repeat(Math.min(7, k)).padEnd(7, "·"), "", `${Math.min(100, Math.round((k / 7) * 100))}%`], "ice");
            if (k > 7) { clearInterval(timer); finish(); }
          }, 110);
        });
        return b;
      });
      list.append(...buttons);
      wrap.append(screen, list);
      box.append(wrap);
      say("Rehearse the port on a simulated phone. Run the scripts in any order, and see what it refuses");
      rest();
      return () => clearInterval(timer);
    },

    /* Drag across the app to turn its strings from Chinese to English. All are from the rebuild. */
    translate(box, { say, focus, still }) {
      say("Drag across to translate. These are 4 of the 305 strings");
      const words = [["Auto-root on boot", "开机自动越狱"], ["Handshake succeeded", "握手成功"], ["Download failed", "下载失败"], ["Extras", "拓展功能"]];
      const NOISE = "#%&$@*+=/<>?{}";
      const lens = make("div", "lens"), now = make("pre", "ice"), was = make("pre", "dim"), edge = make("pre", "sun lens-edge"), range = field("input", "How much is translated");
      now.textContent = words.map((w) => w[0]).join("\n");
      was.textContent = words.map((w) => w[1]).join("\n");
      was.lang = "zh";
      range.type = "range";
      range.min = 0;
      range.max = 100;
      range.value = 0;
      const draw = () => {
        lens.style.setProperty("--at", range.value + "%");
        range.setAttribute("aria-valuetext", range.value + "% in English");
        edge.textContent = words.map((_, i) => NOISE[(+range.value * 7 + i * 5) % NOISE.length]).join("\n");
      };
      range.addEventListener("input", () => { stop(); draw(); });
      lens.append(now, was, edge, range);
      box.append(lens);
      draw();
      // it slides a little way by itself, to show what to do
      let at = 0, frame = 0;
      const stop = () => cancelAnimationFrame(frame);
      const hint = () => { at += (30 - at) * 0.07; range.value = Math.round(at); draw(); if (at < 29) frame = requestAnimationFrame(hint); };
      if (still) { range.value = 30; draw(); } else hint();
      return stop;
    },
  };

  window.Demos = { start: (name, box, tools) => demos[name](box, tools), encode, decode };
})();
