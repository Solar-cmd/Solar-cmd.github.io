/* The load-in log. It lists what the page is really made of, with ascii.rest's spinner
   and progress bar. Its characters become the name when it finishes. */
(() => {
  const { progressBar, spinner } = AsciiRest;
  const COLS = 44, ROWS = 9, SECONDS = 2.2;
  let done = 0;
  const bar = progressBar({ value: () => done, style: "ascii", width: COLS - 5 }).default();
  const spin = spinner("line").default();
  const rule = "─".repeat(COLS);

  const lines = () => {
    const { name, sphere } = Glyphs.counts;
    return [
      ["Sky", `${AsciiRest.edgeOrbit.meta.cols} by ${AsciiRest.edgeOrbit.meta.rows} dots`],
      ["Name", `${name} characters`],
      ["Sphere", `${sphere} characters`],
      ["Projects", `${Carousel.n} from GitHub`],
    ];
  };

  window.Boot = {
    cols: COLS, rows: ROWS, seconds: SECONDS,
    frame(t) {
      done = Math.min(1, t / (SECONDS * 0.86));
      const list = lines(), at = done * list.length;
      const rows = [document.querySelector("h1").textContent.trim(), rule];
      list.forEach(([what, how], i) => {
        if (i > at) return rows.push("");
        const mark = at >= i + 1 ? "ok" : spin(t);
        rows.push(what.padEnd(10) + how.padEnd(COLS - 12) + mark.padStart(2));
      });
      rows.push(rule, bar(t));
      while (rows.length < ROWS) rows.push("");
      return rows.map((r) => r.padEnd(COLS).slice(0, COLS)).join("\n");
    },
  };
})();
