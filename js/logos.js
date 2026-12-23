/* Words that turn into pictures when they are spelled on the sphere. Loaded with
   vendor/ascii-logos.js the first time someone types there. Each picture is a list of rows
   and a colour for every cell. */
(() => {
  const piece = (name) => {
    const { default: make, meta } = AsciiLogos[name], ink = new Uint8Array(meta.cols * meta.rows);
    const rows = make(meta.options || {})(0, { paper: false, color: ink }).split("\n");
    return { rows, cols: meta.cols, color: (x, y) => { const c = meta.palette[ink[y * meta.cols + x]]; return c === "#545454" ? "#7089bb" : c; } }; // Tux's black would be lost on the night sky
  };

  /* ascii.rest has no Android robot, so this one is drawn from its shapes. A cell is twice as tall as it is wide. */
  const android = () => {
    const pill = (x, y, x0, y0, y1, r) => Math.hypot(x - x0, y - Math.min(y1, Math.max(y0, y))) < r;
    const inside = (x, y) => {
      if (Math.hypot(x - 17.5, y - 14) < 1.3 || Math.hypot(x - 28.5, y - 14) < 1.3) return false;
      const feeler = (side) => { const k = (y - 1) / 7; return k > 0 && k < 1 && Math.abs(x - (23 + side * (10 - 3.5 * k))) < 0.75; };
      return (y < 19 && Math.hypot((x - 23) / 1.06, y - 19) < 12.2) || feeler(-1) || feeler(1)
        || (Math.abs(x - 23) < 12.9 && y > 20.6 && y < 38 && !(y > 36 && Math.abs(x - 23) > 11))
        || pill(x, y, 6.5, 23, 33, 2.4) || pill(x, y, 39.5, 23, 33, 2.4) || pill(x, y, 17.5, 38, 44, 2.4) || pill(x, y, 28.5, 38, 44, 2.4);
    };
    const rows = Array.from({ length: 24 }, (_, y) => Array.from({ length: 46 }, (_, x) => (inside(x + 0.5, y * 2 + 1) ? "8" : " ")).join(""));
    return { rows, cols: 46, color: () => "#5fd38a" };
  };

  const words = { python: () => piece("python"), rust: () => piece("rust"), swift: () => piece("swift"), linux: () => piece("tux"), tux: () => piece("tux"), penguin: () => piece("tux"), android };
  const made = {};
  window.Logos = {
    /* The cells of a word's picture, filled with the word itself, or null. */
    find(word) {
      const key = word.toLowerCase();
      if (!Object.hasOwn(words, key)) return null;
      return (made[key] ??= (() => {
        const { rows, cols, color } = words[key](), cells = [];
        rows.forEach((row, y) => [...row].forEach((c, x) => { if (c !== " ") cells.push({ x, y, ch: c === "8" ? key[x % key.length] : c, color: color(x, y) }); }));
        return { cells, cols, rows: rows.length };
      })());
    },
  };
})();
