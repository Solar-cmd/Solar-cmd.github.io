// Areas beyond the original five on the home screen, and the Test area: its map, the spawner's menu, and the
// damage and time shown under the mob. The engine's side of this is engine/extras.cpp and engine/test_room.cpp.
(() => {
  'use strict';
  const game = window.Module;
  const offline = window.__offline;
  const { files, playing } = offline;

  // The game knows a fixed set of maps. Test takes the place of pvp1, which nothing leads to, and the spawner
  // that of a floor tile only the unused Worm map has.
  const TEST = {"map":"{\"class\":\"map\",\"compressionlevel\":-1,\"height\":24,\"infinite\":false,\"layers\":[{\"compression\":\"gzip\",\"data\":\"H4sIAAAAAAAA/+NjYGAQBGIBIOYHYj4q82mNBaD28dGIL0hjmtrhPRr+o+E/UOEfAcENtAp/oNkOQHxgNPxH0/9o+I+GPzVoAFW5WfAACQAA\",\"encoding\":\"base64\",\"height\":24,\"id\":1,\"name\":\"bg\",\"opacity\":1,\"type\":\"tilelayer\",\"visible\":true,\"width\":24,\"x\":0,\"y\":0},{\"compression\":\"gzip\",\"data\":\"H4sIAAAAAAAA/0tmYGBIpjFOA+IUBgYFamKgmQ0w84F8qoOUUfNHzR81f9T8UfNHzR81H6/5wLrYAchPoCYGmnmA1u0SEAYAC3OAHAAJAAA=\",\"encoding\":\"base64\",\"height\":24,\"id\":2,\"name\":\"walls\",\"opacity\":1,\"type\":\"tilelayer\",\"visible\":true,\"width\":24,\"x\":0,\"y\":0},{\"draworder\":\"topdown\",\"id\":3,\"name\":\"respawn\",\"objects\":[{\"height\":200,\"id\":1,\"name\":\"\",\"rotation\":0,\"type\":\"respawn_area\",\"visible\":true,\"width\":200,\"x\":6044.0,\"y\":6744.0},{\"height\":1000,\"id\":2,\"name\":\"\",\"rotation\":0,\"type\":\"respawn_area\",\"visible\":true,\"width\":1000,\"x\":1024,\"y\":10264},{\"height\":1000,\"id\":3,\"name\":\"\",\"rotation\":0,\"type\":\"respawn_area\",\"visible\":true,\"width\":1000,\"x\":1024,\"y\":6144.0},{\"height\":1000,\"id\":4,\"name\":\"\",\"rotation\":0,\"type\":\"respawn_area\",\"visible\":true,\"width\":1000,\"x\":10264,\"y\":10264},{\"height\":1000,\"id\":5,\"name\":\"\",\"rotation\":0,\"type\":\"respawn_area\",\"visible\":true,\"width\":1000,\"x\":10264,\"y\":6144.0}],\"opacity\":1,\"type\":\"objectgroup\",\"visible\":true,\"x\":0,\"y\":0}],\"nextlayerid\":4,\"nextobjectid\":6,\"orientation\":\"orthogonal\",\"properties\":[{\"name\":\"repeat_border\",\"type\":\"bool\",\"value\":true}],\"renderorder\":\"right-down\",\"tiledversion\":\"1.11.2\",\"tileheight\":512,\"tilesets\":[{\"firstgid\":1,\"source\":\"../tiles/tileset.tsj\"}],\"tilewidth\":512,\"type\":\"map\",\"version\":\"1.11\",\"width\":24}","spawner":"<svg viewBox=\"0 0 256 256\"><path fill=\"#4c5b53\" d=\"M0 0h256v256H0Z\"/><path fill=\"#3a4640\" d=\"M256 36A220 220 0 0 0 36 256h220Z\"/><path fill=\"#6b7d73\" d=\"M256 52A204 204 0 0 0 52 256h204Z\"/><path fill=\"none\" stroke=\"#2bffa3\" stroke-width=\"9\" stroke-linecap=\"round\" d=\"M241 83A174 174 0 0 0 165 107M107 165A174 174 0 0 0 83 241\"/><path fill=\"#3a4640\" d=\"M256 160a96 96 0 0 0-96 96h96Z\"/><path fill=\"#a6ffd8\" d=\"M256 176a80 80 0 0 0-80 80h80Z\"/></svg>\n"};
  game.preRun.push(() => {
    files.overwrite('maps/pvp1.tmj', TEST.map);
    files.overwrite('tiles/worm_c_0.svg', TEST.spawner);
    for (const language of ['en_US', 'ja_JP', 'pt_BR', 'ru_RU', 'vi_VN', 'zh_CN', 'zh_TW']) {
      const name = `i18n/${language}/maps.txt`;
      files.write(name, `${files.read(name).trimEnd()}\nMaps/pvp1/Name=Test\n`);
    }
  });

  const call = async (path, body) => {
    const answer = await fetch(`/world/offline/${path}`, { method: 'POST', body: JSON.stringify(body ?? {}) });
    return { ok: answer.ok, value: await answer.json() };
  };
  offline.call = call;

  const RARITIES = [['Common', '#7eef6d'], ['Unusual', '#ffe65d'], ['Rare', '#4d52e3'], ['Epic', '#861fde'],
    ['Legendary', '#de1f1f'], ['Mythic', '#1fdbde'], ['Ultra', '#ff2b75'], ['Super', '#2bffa3'],
    ['Eternal', '#bcbcbc'], ['Unique', '#555555']];
  offline.RARITIES = RARITIES;
  offline.AREAS = [['garden', 'Garden', '#1ea761'], ['desert', 'Desert', '#d9c08c'], ['ocean', 'Ocean', '#5a88c0'],
    ['jungle', 'Jungle', '#3a9444'], ['hel', 'Hel', '#8f3030']];
  const AREAS = [['ant_hell', 'Ant Hell', '#8e603f'], ['sewers', 'Sewers', '#666633'], ['factory', 'Factory', '#8a8a8a'],
    ['pyramid', 'Pyramid', '#c9a24f'], ['training_grounds', 'Training Grounds', '#4f86a8'], ['test', 'Test', '#a34fa8']];

  offline.AREAS.push(...AREAS);

  document.body.insertAdjacentHTML('beforeend', `
    <style>
      .game-ui, .game-ui button, .game-ui input { font: 700 13px/1.3 Game, sans-serif; color: #fff;
        paint-order: stroke; -webkit-text-stroke: 2.5px #000a; }
      .game-ui button { border: 3px solid #0003; border-radius: 5px; background: var(--color, #5a5a5a); cursor: pointer;
        background-clip: padding-box; box-shadow: 0 0 0 0 #fff; padding: 4px 9px; }
      .game-ui button:hover { filter: brightness(1.12); }
      .game-ui button:disabled { opacity: .35; cursor: default; filter: none; }
      .game-ui [aria-pressed=true], .game-ui [aria-checked=true] { box-shadow: 0 0 0 2.5px #fff; }
      .game-ui :focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
      .game-ui[hidden], .game-ui [hidden] { display: none !important; }
      #areas { position: fixed; z-index: 1; left: 50%; top: calc(50% + 3.35 * var(--icon, 33px) + 12px); /* Below the line about nicknames. */ transform: translateX(-50%); display: flex; flex-wrap: wrap;
        justify-content: center; gap: 6px; padding: 6px; border-radius: 4px; background: #0003; width: max-content; max-width: min(560px, calc(100vw - 24px)); box-sizing: border-box; }
      #spawner { position: fixed; z-index: 3; right: calc(14px + var(--sar)); top: 50%; transform: translateY(-50%); width: 330px; max-width: calc(100vw - 28px);
        max-height: min(560px, calc(100vh - 28px)); display: flex; flex-direction: column; gap: 9px; padding: 12px; box-sizing: border-box;
        border: 5px solid #82408a; border-radius: 6px; background: #a150ab; }
      #spawner h2 { margin: 0; font-size: 19px; text-align: center; }
      #spawner .row { display: flex; gap: 6px; align-items: center; }
      #spawner .row > * { flex: 1; }
      #spawner input[type=search] { box-sizing: border-box; width: 100%; border: 3px solid #0004; border-radius: 5px; padding: 6px 8px; background: #fff; color: #222; -webkit-text-stroke: 0; font-size: 16px; }
      #spawner-mobs { flex: 1 1 200px; min-height: 84px; overflow-y: auto; overscroll-behavior: contain; display: grid; grid-template-columns: repeat(auto-fill, minmax(88px, 1fr));
        grid-auto-rows: min-content; gap: 7px; padding: 5px; border-radius: 4px; background: #0002; touch-action: pan-y; }
      #spawner-mobs button { min-height: 38px; padding: 3px; --color: #7d3e86; overflow-wrap: anywhere; }
      #spawner-rarities { display: grid; grid-template-columns: repeat(5, 1fr); gap: 7px; }
      #spawner-rarities button { padding: 4px 0; font-size: 11px; }
      #spawner label { display: flex; align-items: center; gap: 8px; cursor: pointer; min-height: 28px; }
      #spawner label input { width: 20px; height: 20px; margin: 0; accent-color: #1dd129; flex: none; }
      #spawner .go { --color: #1dd129; font-size: 16px; padding: 7px; }
      #spawner .stop { --color: #c1443f; font-size: 16px; padding: 7px; }
      #spawner-problem:empty { display: none; }
      #spawner-note { font-size: 12px; }
      #spawner.small { top: calc(116px + var(--sat, 0px)); transform: none; width: 118px; padding: 7px; border-width: 4px; } /* Under the small map. */
      #spawner.small .row { flex-direction: column; align-items: stretch; }
      #spawner.small .row button { font-size: 13px; padding: 5px; }
      @media (max-width: 640px) and (orientation: portrait) { #areas { max-width: 330px; } }
      @media (max-width: 640px) {
        #spawner:not(.small) { right: 50%; translate: 50% 0; top: auto; bottom: calc(10px + var(--sab)); transform: none; max-height: 48vh; }
      }
      @media (max-height: 600px) { #areas { gap: 4px; padding: 4px; } #areas button { font-size: 11px; padding: 3px 7px; } }
      @media (max-height: 480px) { #spawner:not(.small) { gap: 6px; padding: 7px; width: 400px; } #spawner h2 { display: none; } #spawner-rarities button { padding: 1px 0; } #spawner-mobs { min-height: 60px; } }
      #test-label { position: fixed; z-index: 1; left: 0; top: 0; text-align: center; pointer-events: none; white-space: nowrap; will-change: transform;
        font: 700 16px/1.25 Game, sans-serif; color: #fff; paint-order: stroke; -webkit-text-stroke: 3.5px #000; }
      #test-label b { font-size: .88em; }
      #test-label b:not([hidden]) { display: block; }
    </style>
    <div id="areas" class="game-ui" role="group" aria-label="More areas" hidden>
      ${AREAS.map(([id, name, color]) => `<button type="button" data-area="${id}" aria-pressed="false" style="--color:${color}">${name}</button>`).join('')}
    </div>
    <section id="spawner" class="game-ui" aria-label="Mob spawner" hidden>
      <h2>Mob Spawner</h2>
      <div class="full"><input id="spawner-search" class="textInput" type="search" placeholder="Search mobs" aria-label="Search mobs" autocomplete="off" spellcheck="false"></div>
      <div id="spawner-mobs" class="full" role="radiogroup" aria-label="Mob"></div>
      <div id="spawner-rarities" class="full" role="radiogroup" aria-label="Rarity"></div>
      <label class="full"><input id="spawner-fights" type="checkbox"><span>Fights back</span></label>
      <div id="spawner-note" hidden>Only seen and hit while wearing Paranormal Goggles.</div>
      <div id="spawner-problem" role="alert"></div>
      <div class="row">
        <button type="button" class="go full" id="spawner-go">Spawn</button>
        <button type="button" id="spawner-change">Change mob</button>
        <button type="button" class="stop" id="spawner-remove">Remove</button>
      </div>
    </section>
    <div id="test-label" hidden></div>`);
  const $ = (id) => document.getElementById(id);
  const strip = $('areas'), panel = $('spawner'), label = $('test-label');

  offline.keep(strip);
  offline.keep(panel);

  // ----- The home screen -----
  let state = {};
  const showAreas = () => {
    strip.hidden = playing() || !state.area || game.HEAPU8[6245084] !== 1;
    for (const button of strip.children) button.setAttribute('aria-pressed', String(button.dataset.area === state.area));
  };
  strip.onclick = async ({ target }) => {
    const button = target.closest('button');
    if (!button) return;
    button.blur();
    await call('area', { map: button.dataset.area });
  };

  // ----- The spawner -----
  let mobs = [], open = false;
  const memory = 'florrio_test_spawner';
  const choice = { type: undefined, rarity: 0, fightsBack: true };
  try { Object.assign(choice, JSON.parse(localStorage.getItem(memory))); } catch { /* Start with the usual choice. */ }
  const drawChoice = () => {
    const mob = mobs.find((one) => one.type === choice.type) ?? mobs[0];
    if (!mob) return;
    choice.type = mob.type;
    if (!mob.rarities.includes(choice.rarity)) choice.rarity = mob.rarities.at(-1);
    for (const button of $('spawner-mobs').children) button.setAttribute('aria-checked', String(Number(button.value) === choice.type));
    for (const button of $('spawner-rarities').children) {
      button.disabled = !mob.rarities.includes(Number(button.value));
      button.setAttribute('aria-checked', String(Number(button.value) === choice.rarity));
    }
    $('spawner-fights').checked = choice.fightsBack;
    $('spawner-note').hidden = mob.sid !== 'ghost';
    localStorage.setItem(memory, JSON.stringify(choice));
  };
  // In order of their names. Mobs may share one, like the beetles "beetle" and "beetle_hel".
  offline.sortMobs = (list) => {
    const names = list.map((mob) => mob.name);
    for (const mob of list) {
      const more = mob.sid.split('_').filter((word) => !mob.name.toLowerCase().includes(word)).join(' ');
      if (more && names.filter((name) => name === mob.name).length > 1) mob.name += ` (${more})`;
    }
    return list.sort((a, b) => a.name.localeCompare(b.name));
  };
  const loadMobs = async () => {
    const answer = await call('mobs');
    if (!answer.ok || mobs.length) return;
    mobs = offline.sortMobs(answer.value);
    $('spawner-mobs').append(...mobs.map((mob) => Object.assign(document.createElement('button'),
      { type: 'button', value: mob.type, textContent: mob.name, role: 'radio' })));
    $('spawner-rarities').append(...RARITIES.map(([name, color], value) => {
      const button = Object.assign(document.createElement('button'), { type: 'button', value, textContent: name, role: 'radio' });
      button.style.setProperty('--color', color);
      return button;
    }));
    drawChoice();
    $('spawner-mobs').querySelector('[aria-checked=true]')?.scrollIntoView({ block: 'center' });
  };
  $('spawner-mobs').onclick = ({ target }) => { if (target.value) { choice.type = Number(target.value); drawChoice(); } };
  $('spawner-rarities').onclick = ({ target }) => { if (target.value) { choice.rarity = Number(target.value); drawChoice(); } };
  $('spawner-fights').onchange = ({ target }) => { choice.fightsBack = target.checked; drawChoice(); };
  $('spawner-search').oninput = ({ target }) => {
    const words = target.value.trim().toLowerCase();
    for (const button of $('spawner-mobs').children) button.hidden = !button.textContent.toLowerCase().includes(words);
    const chosen = $('spawner-mobs').querySelector('[aria-checked=true]');
    if (chosen?.hidden) $('spawner-mobs').querySelector('button:not([hidden])')?.click();
  };
  const act = async (body) => {
    document.activeElement?.blur(); // The keys steer the flower again.
    const answer = await call('spawner', body);
    $('spawner-problem').textContent = answer.ok ? '' : 'You need to be alive in the Test area.';
    if (answer.ok) open = false;
  };
  $('spawner-go').onclick = () => act(choice);
  $('spawner-remove').onclick = () => act({ remove: true });
  $('spawner-change').onclick = () => { open = !open; showSpawner(); };
  panel.addEventListener('keydown', (event) => {
    const list = event.target.closest('[role=radiogroup]');
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (event.key === 'Escape') { open = false; document.activeElement.blur(); showSpawner(); }
    else if (event.key === 'Enter' && event.target.id === 'spawner-search') $('spawner-go').click();
    else if (list && step) {
      event.preventDefault();
      const buttons = [...list.children].filter((button) => !button.hidden && !button.disabled);
      const next = buttons[(buttons.indexOf(event.target) + step + buttons.length) % buttons.length];
      next.focus();
      next.click();
    }
  });
  addEventListener('keydown', (event) => { // Tab moves from the game into the menu.
    if (event.key !== 'Tab' || panel.hidden || panel.contains(document.activeElement)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    (panel.classList.contains('small') ? $('spawner-change') : $('spawner-search')).focus();
  }, true);
  function showSpawner() {
    const { test } = state;
    const inside = Boolean(test && playing());
    const small = Boolean(test?.alive && !open);
    if (inside && !mobs.length) loadMobs();
    if (!inside || !test.alive) open &&= inside;
    panel.hidden = !inside || !(test.alive || test.near) || !mobs.length;
    if (panel.hidden && panel.contains(document.activeElement)) document.activeElement.blur();
    panel.classList.toggle('small', small);
    panel.querySelector('h2').hidden = small;
    for (const part of panel.querySelectorAll('.full')) part.hidden = small;
    $('spawner-go').textContent = test?.alive ? 'Replace' : 'Spawn';
    $('spawner-change').hidden = !test?.alive;
    $('spawner-change').textContent = small ? 'Change mob' : 'Back';
    $('spawner-remove').hidden = !test?.alive;
  }

  // ----- Damage and time under the mob, as under a Target Dummy -----
  const short = (value) => {
    if (value < 1000) return value >= 100 || Number.isInteger(value) ? String(Math.round(value)) : value.toFixed(1);
    const step = Math.min(5, Math.floor(Math.log10(value) / 3));
    return `${(value / 1000 ** step).toFixed(value / 1000 ** step < 100 ? 2 : 1)}${['', 'k', 'm', 'b', 't', 'q'][step]}`;
  };
  const time = (seconds) => (seconds < 60 ? `${seconds.toFixed(seconds < 10 ? 2 : 1)}s` :
    seconds < 3600 ? `${Math.floor(seconds / 60)}m ${Math.floor(seconds % 60)}s` :
    seconds < 360000 ? `${Math.floor(seconds / 3600)}h ${Math.floor(seconds % 3600 / 60)}m` : 'over 99h');
  offline.short = short;
  const line = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });
  const describe = offline.describeTest = () => {
    const { test } = state;
    if (test?.type === undefined) return label.replaceChildren();
    const [rarity, color] = RARITIES[test.rarity];
    const title = line('b', `${rarity} ${test.name} defeated`);
    title.style.color = color;
    title.hidden = !test.dead; // Until then the game itself shows the name.
    const rows = [title, line('div', `DPS: ${short(test.dps)}`),
      line('div', `TTK: ${test.ttk === null ? '–' : `${test.dead || test.ttk >= 360000 ? '' : '~'}${time(test.ttk)}`}`)];
    for (const [name, more] of offline.testNotes ?? []) rows.push(Object.assign(line('b', more), { className: name }));
    label.replaceChildren(...rows);
  };
  // Where the middle of the screen is in the world, and how many CSS pixels one unit of the world takes up.
  const camera = () => {
    const at = (game.HEAPU32[5441732 >>> 2] + 24936) >>> 2;
    const [x, y, zoom] = game.HEAPF32.subarray(at + 1, at + 4);
    const [width, height] = game.HEAPU32.subarray(at + 5, at + 7);
    return { x, y, scale: zoom * Math.max(width / 1920, height / 1080) * innerWidth / width };
  };
  offline.camera = camera;
  const place = () => {
    const { test } = state;
    const shown = Boolean(test && test.type !== undefined && playing());
    label.hidden = !shown;
    if (shown) {
      const { x: middleX, y: middleY, scale } = camera();
      label.style.fontSize = `${16 * Math.max(.75, Math.min(1, scale * 1.3))}px`;
      const half = label.offsetWidth / 2;
      const x = innerWidth / 2 + (test.x - middleX) * scale;
      const y = innerHeight / 2 + (test.y + (test.dead ? 0 : test.radius) - middleY) * scale + (test.dead ? -label.offsetHeight / 2 : 46 * scale + 10);
      const inX = test.playerAlive ? Math.max(half + 8, Math.min(innerWidth - half - 8, x)) : innerWidth / 2;
      // Out of the way of "Continue" when the flower has died.
      const inY = test.playerAlive ? Math.max(64, Math.min(innerHeight - label.offsetHeight - 120, y)) : innerHeight * .155;
      label.style.transform = `translate(${inX - half}px, ${inY}px)`;
    }
    if (state.test) requestAnimationFrame(place);
  };

  offline.onState = (text) => {
    const before = state;
    state = JSON.parse(text);
    offline.state = state;
    describe();
    showSpawner();
    showAreas();
    if (state.test && !before.test) requestAnimationFrame(place);
    if (!state.test) label.hidden = true;
  };
  setInterval(() => { showAreas(); showSpawner(); }, 250);
})();
