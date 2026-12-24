# Aspen Wang, projects

Open `index.html`, or host this folder anywhere. There is nothing to build or install.

## Change things

- **Name:** the `<h1>` in `index.html`. The big lettering is drawn from it. Also change the nav, footer and `<title>`.
- **Bio:** the line under the `<h1>` in `index.html`, and the `<meta name="description">`.
- **Email:** the footer in `index.html`. The address appears in the button, its `aria-label` and the `mailto:` link.
- **Projects:** each `<article class="slot">` in `index.html` is one project: a name, a link to its repo, a language and a line about it.
  Add or remove slots freely; the ring, frames and counter follow. `data-art` picks the drawing from `js/projects.js` and the demo from `js/demos.js`.
  A slot can also hold just a linked picture: `<article class="slot"><a href="https://example.com"><img src="shots/example.jpg" alt="Example home page"></a></article>`.
  Slots are 8:5, and about 3:4 on phones.

- **Design sites:** the `<article class="slot" data-set="design">` entries are the second set, behind the [Design] switch. `data-site` names a folder
  in `design/` and its two card pictures in `design/shots/` (`name.webp`, 1200 wide, and `name-s.webp`, 640 wide and squarer, for phones).
  `data-at` picks which part of the picture stays when the card is wide, 0 for the top. Link to `index.html#design` to open that set.
  Each site is one file with its own styles and script. Their typefaces come from Google Fonts; the main page loads nothing from outside.

- **404 page:** `404.html`. GitHub Pages shows it for any address that doesn't exist, so its links start from the root of the site.

## Files

- `js/sky.js`: the edge-orbit background, plus its ripples and pointer light
- `js/glyphs.js`: every loose character, from load-in log to name to sphere to frames
- `js/carousel.js`: the ring, dragging and keys
- `js/projects.js`: the drawing or picture in each slot, and the [Code] / [Design] switch
- `design/`: the seven design sites, the 3D sources behind their pictures in `source/`, and `DIRECTIONS.md` with the thinking behind each
- `js/ui.js`: brackets, email, footer line
- `js/boot.js`: the load-in log, which counts the real page
- `js/demos.js`: the working demo behind each card, fetched the first time a card is tapped
- `js/logos.js`: the words that turn into logos on the sphere, fetched the first time someone types there
- `js/lost.js`: the falling letters on the 404 page
- `js/main.js`: load-in, scroll timeline, the loop

## Credits

ASCII pieces, block lettering and player: [ascii.rest](https://ascii.rest) by bas3line, MIT, kept in `vendor/`.
