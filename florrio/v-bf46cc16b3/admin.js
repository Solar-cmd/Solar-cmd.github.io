// The Admin button in the game's row of icons and its panel. No password: this is a game for one. What it can change
// is in engine/admin.cpp. Cheats are kept in this browser, apart from the saved game, and given to the engine at every
// start; the settings of the world itself (drops, mobs, cooldowns) are part of the saved game, as they always were.
(() => {
  'use strict';
  const game = window.Module;
  const offline = window.__offline;
  const { RARITIES, AREAS, files, playing } = offline;
  const $ = (id) => document.getElementById(id);
  const number = (value) => value.toLocaleString('en-US');

  // ----- What can be set -----
  // [name, what it is, lowest, highest]. Without limits it is on or off. "cheat" ones are kept in this browser.
  const SETTINGS = {
    invincible: { cheat: true, label: 'Invincible', short: 'invincible' },
    damage: { cheat: true, label: 'Damage dealt', short: 'damage', times: true, low: 0, high: 1000 },
    speed: { cheat: true, label: 'Movement speed', short: 'speed', times: true, low: 0.1, high: 5 },
    reload: { cheat: true, label: 'Petal reload speed', short: 'reload', times: true, low: 0.1, high: 20 },
    health: { cheat: true, label: 'Max health', short: 'max health', times: true, low: 0.1, high: 1000 },
    respawnThere: { cheat: true, label: 'Respawn where you died', short: 'respawn where you died' },
    sureCraft: { cheat: true, label: 'Crafting always succeeds', short: 'crafting always succeeds' },
    freeTalents: { cheat: true, label: 'Ignore talent points', short: 'free talents' },
    frozen: { cheat: true, label: 'Freeze mobs', short: 'mobs frozen', hint: 'Touching one still hurts.' },
    ignored: { cheat: true, label: 'Mobs ignore you', short: 'mobs ignore you' },
    density: { label: 'Number of mobs', short: 'number of mobs', times: true, low: 0.1, high: 3, hint: 'More mobs need a faster computer.' },
    superCooldown: { label: 'Wait between natural Supers', short: 'Super wait', low: 0, high: 2592000, unit: 'seconds' },
    drops: { label: 'Drop rate', short: 'drops', times: true, low: 1, high: 1000, whole: true },
    experience: { cheat: true, label: 'XP gained', short: 'XP', times: true, low: 0, high: 1000 },
    noConfinement: { label: 'Turn off Hel’s Mark confinement', short: 'no Mark confinement' },
    gameSpeed: { cheat: true, label: 'Game speed', short: 'game speed', times: true, choices: [[0, 'Pause'], [0.5, '0.5×'], [1, '1×'], [2, '2×']] },
    forgeMin: { label: 'Shortest Forge cooldown', short: 'shortest Forge cooldown', low: 0, high: 2592000, unit: 'seconds' },
    forgeMax: { label: 'Longest Forge cooldown', short: 'longest Forge cooldown', low: 0, high: 2592000, unit: 'seconds' },
  };
  const MAXIMUM = 4294967295, FEW = 5;
  const REASONS = {
    'not-alive': 'You need to be alive in the game for that.', 'already-there': 'You are already there.',
    'hel-locked': 'Hel’s Mark holds you here. Turn off its confinement below first.',
    'in-test': 'In the Test area, use the spawner in the middle instead.', 'no-room': 'There is no room for that mob there.',
    'forge-order': 'The shortest cooldown cannot be longer than the longest.', 'transfer-pending': 'You are already on your way.',
    'talent-points': 'You do not have the talent points for that. Turn on “Ignore talent points” first.',
  };

  // ----- The panel -----
  const button = (id, text, kind = '') => `<button type="button" id="${id}" class="${kind}">${text}</button>`;
  const setting = (key) => {
    const { label, choices, times, unit, hint, low } = SETTINGS[key];
    const field = choices ? `<span class="choices" role="radiogroup" aria-label="${label}">${choices.map(([value, text]) =>
      `<button type="button" role="radio" aria-checked="false" value="${value}">${text}</button>`).join('')}</span>` :
      low === undefined ? '' : `<input class="textInput" inputmode="decimal" autocomplete="off" id="admin-set-${key}" aria-describedby="admin-normal-${key}"><i>${times ? '×' : unit}</i>`;
    const name = low === undefined && !choices ? `<label><input type="checkbox" id="admin-set-${key}"><span>${label}</span></label>` :
      `<label for="admin-set-${key}">${label}</label>`;
    return `<div class="setting" data-key="${key}">${name}${field}
      <small id="admin-normal-${key}"></small><button type="button" class="undo" aria-label="Reset ${label}">Reset</button>${hint ? `<small class="hint">${hint}</small>` : ''}</div>`;
  };
  const amount = (id, label, hint, action = 'Set') => `<div class="amount"><label for="${id}">${label}</label>
    <input class="textInput" inputmode="numeric" autocomplete="off" id="${id}"><small id="${id}-now">${hint}</small>${button(`${id}-go`, action)}</div>`;
  const more = (content) => `<button type="button" class="more" aria-expanded="false">More</button><div class="rest" hidden>${content}</div>`;
  const rarities = (id) => `<div class="rarities" id="${id}" role="radiogroup" aria-label="Rarity">${RARITIES.map(([name, color], value) =>
    `<button type="button" role="radio" aria-checked="false" value="${value}" style="--color:${color}">${name}<b></b></button>`).join('')}</div>`;
  const TABS = {
    player: ['Player', `
      <p id="admin-player"></p>
      ${amount('admin-level', 'Level', '1 to 200')}
      ${amount('admin-xp', 'XP', '')}
      ${amount('admin-stars', 'Stars', '')}
      <div class="row">${button('admin-heal', 'Heal to full', 'good')}</div>
      ${['invincible', 'damage', 'speed', 'reload', 'health'].map(setting).join('')}
      ${more(`${setting('respawnThere')}
        <div class="row">${button('admin-cleanse', 'Clear bad effects')}</div>
        ${amount('admin-streak', 'Daily bonus day', '1 to 7. Day 7 gives 3×.', 'Start')}`)}`],
    petals: ['Petals', `
      <div class="grid" id="admin-petals" role="radiogroup" aria-label="Petal"></div>
      ${rarities('admin-petal-rarity')}
      ${amount('admin-count', '', '')}
      <div class="row">${button('admin-fill', '', 'good')}</div>
      ${more(`<div class="row">${button('admin-fill-all', '99 of everything')}${button('admin-clear', '', 'bad')}</div>
        ${setting('sureCraft')}
        <div class="row">${button('admin-uniques', 'End Unique forge cooldowns')}</div>`)}`],
    talents: ['Talents', `
      <p id="admin-talents"></p>
      <div class="row">${button('admin-unlock', 'Unlock all talents', 'good')}${button('admin-refund', 'Refund all talents', 'bad')}</div>
      ${setting('freeTalents')}`],
    mobs: ['Mobs', `
      <div class="grid" id="admin-mobs" role="radiogroup" aria-label="Mob"></div>
      ${rarities('admin-mob-rarity')}
      <div class="amount"><label for="admin-many">How many</label><input class="textInput" inputmode="numeric" autocomplete="off" id="admin-many" value="1"><small id="admin-most"></small></div>
      <div class="row">${button('admin-spawn', 'Spawn near me', 'good')}${button('admin-spot', 'Pick a spot…', 'good')}</div>
      <div class="row">${button('admin-remove', 'Remove all mobs nearby', 'bad')}</div>
      ${more(['frozen', 'ignored', 'density', 'superCooldown'].map(setting).join(''))}`],
    world: ['World', `
      <p id="admin-area"></p>
      <div class="areas" id="admin-areas">${AREAS.map(([id, name, color]) => `<button type="button" value="${id}" aria-pressed="false" style="--color:${color}">${name}</button>`).join('')}</div>
      ${setting('drops')}${setting('experience')}
      ${more(`<div class="row">${button('admin-shop', 'Refresh the shop')}${button('admin-npcs', 'Reset Trader and Oracle')}</div>
        ${['noConfinement', 'gameSpeed', 'forgeMin', 'forgeMax'].map(setting).join('')}`)}`],
    save: ['Save', `
      <p>Your progress is kept in this browser. Export a copy to keep it safe or to play somewhere else.</p>
      <div class="row">${button('admin-export', 'Export save', 'good')}${button('admin-import', 'Import save…')}</div>
      <p>Automatic backups. One is made before the first change here to your progress, and before an import. The last three are kept.</p>
      <div id="admin-backups"></div>
      ${more(`<p id="admin-gallery"></p>
        <div class="row">${button('admin-gallery-all', 'Complete the mob gallery')}${button('admin-gallery-none', 'Clear the mob gallery', 'bad')}</div>
        <div class="row">${button('admin-over', 'Reset all progress', 'bad')}</div>`)}
      <input id="admin-file" type="file" hidden>`],
  };
  document.body.insertAdjacentHTML('beforeend', `
    <style>
      #admin-icon { position: fixed; z-index: 1; left: 0; top: 0; pointer-events: none; }
      #admin-icon svg { display: block; width: 100%; height: 100%; }
      #admin-marker { position: absolute; left: 50%; top: calc(100% + .35em); transform: translateX(-50%); white-space: nowrap; font: 700 10px/1.1 Game, sans-serif; color: #ffe65d; paint-order: stroke; -webkit-text-stroke: 2.5px #000a; }
      #admin { position: fixed; z-index: 4; left: calc(8px + var(--sal, 0px)); top: var(--below, 62px); width: 452px; height: min(640px, calc(100vh - var(--below, 62px) - 12px)); box-sizing: border-box;
        display: flex; flex-direction: column; gap: 8px; padding: 10px; border: 5px solid #7d44ab; border-radius: 6px; background: #9a59cf; }
      #admin.aside { display: none; }
      #admin header { display: flex; align-items: center; gap: 8px; }
      #admin h2 { flex: 1; margin: 0; font-size: 19px; }
      #admin p { margin: 0; }
      #admin small { font-size: 11px; opacity: .95; }
      #admin i { font-style: normal; }
      #admin button { min-height: 32px; --color: #6f3a99; }
      #admin button.good { --color: #1dbd29; }
      #admin button.bad { --color: #c1443f; }
      #admin input:not([type=checkbox]) { box-sizing: border-box; min-width: 0; width: 100%; height: 32px; border: 3px solid #0004; border-radius: 5px; padding: 2px 7px; background: #fff; color: #222; -webkit-text-stroke: 0; font-size: 16px; }
      #admin input[aria-invalid=true] { border-color: #ff2b2b; background: #ffe1e1; }
      #admin input[type=checkbox] { width: 20px; height: 20px; margin: 0; accent-color: #1dd129; flex: none; }
      #admin-tabs { display: grid; grid-template-columns: repeat(6, 1fr); gap: 5px; }
      #admin-tabs button { padding: 3px 0; }
      #admin [aria-selected=true] { --color: #4d2370; box-shadow: 0 0 0 2.5px #fff; }
      #admin-body { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; touch-action: pan-y; border-radius: 4px; background: #0002; padding: 9px; }
      #admin-body section { display: flex; flex-direction: column; gap: 9px; }
      #admin .row { display: flex; flex-wrap: wrap; gap: 8px; }
      #admin .row button { flex: 1 1 130px; }
      #admin .amount { display: grid; grid-template-columns: 116px 130px 1fr auto; gap: 8px; align-items: center; }
      #admin .setting { display: grid; grid-template-columns: 1fr 84px auto auto auto; gap: 7px; align-items: center; min-height: 34px; }
      #admin .setting label { display: flex; align-items: center; gap: 8px; min-height: 32px; cursor: pointer; }
      #admin .setting:has([type=checkbox]) { grid-template-columns: 1fr auto auto; }
      #admin .setting:has(.choices) { grid-template-columns: 1fr auto; }
      #admin .setting .undo { min-height: 26px; padding: 1px 7px; font-size: 11px; }
      #admin .setting .undo:not(.on) { visibility: hidden; }
      #admin .setting.changed label { color: #ffe65d; }
      #admin .setting .hint { grid-column: 1 / -1; margin-top: -6px; }
      #admin .choices { display: flex; gap: 6px; }
      #admin .setting i { min-width: 12px; }
      #admin .more { align-self: stretch; --color: #0003; }
      #admin .more::after { content: ' ▾'; }
      #admin .more[aria-expanded=true]::after { content: ' ▴'; }
      #admin .rest { display: flex; flex-direction: column; gap: 9px; }
      #admin .grid { height: 208px; overflow-y: auto; overscroll-behavior: contain; touch-action: pan-y; display: grid; grid-template-columns: repeat(auto-fill, 58px); justify-content: space-between; grid-auto-rows: 58px; gap: 7px; padding: 5px; border-radius: 4px; background: #0002; }
      #admin .tile { position: relative; min-height: 0; padding: 0; border: 0; background: none; box-shadow: none; }
      #admin .tile img { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
      #admin .tile img + img { inset: 11%; width: 78%; height: 78%; }
      #admin .tile[aria-checked=true] { outline: 3px solid #fff; outline-offset: 1px; border-radius: 6px; }
      #admin .tile span { position: absolute; left: 0; right: 0; bottom: 3px; font-size: 9px; line-height: 1; overflow-wrap: anywhere; pointer-events: none; }
      #admin-petals span { display: none; } /* Their pictures already have a name. */
      #admin .tile b { position: absolute; right: 2px; top: 2px; font-size: 11px; pointer-events: none; }
      #admin .tile.none img { opacity: .45; }
      #admin .rarities { display: grid; grid-template-columns: repeat(5, 1fr); gap: 7px; }
      #admin .rarities button { padding: 2px 0; font-size: 11px; background-color: var(--color); --color: inherit; }
      #admin .rarities b { display: block; font-size: 11px; }
      #admin .areas { display: flex; flex-wrap: wrap; gap: 7px; }
      #admin .areas button { background-color: var(--color); }
      #admin-find { display: flex; align-items: center; gap: 8px; }
      #admin-find button { flex: none; }
      #admin-backups { display: flex; flex-direction: column; gap: 6px; }
      #admin-backups div { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
      #admin footer { display: flex; align-items: center; gap: 8px; }
      #admin-said { flex: 1; min-height: 1.3em; }
      #admin-said.wrong { color: #ffdc5e; }
      #admin-ask { position: absolute; inset: 0; z-index: 1; display: flex; align-items: center; justify-content: center; background: #000a; }
      #admin-ask:focus { outline: none; }
      #admin-ask div { display: flex; flex-direction: column; gap: 9px; width: 300px; max-width: calc(100% - 24px); box-sizing: border-box; padding: 14px; border-radius: 6px; background: #7d44ab; }
      #admin-pick { position: fixed; inset: 0; z-index: 4; cursor: crosshair; touch-action: none; }
      #admin-pick p { position: absolute; left: 50%; top: 18%; transform: translateX(-50%); margin: 0; font-size: 18px; text-align: center; width: max-content; max-width: 90vw; }
      @media (max-width: 640px), (max-height: 480px) {
        #admin { left: calc(5px + var(--sal, 0px)); right: calc(5px + var(--sar, 0px)); top: calc(5px + var(--sat, 0px)); bottom: calc(5px + var(--sab, 0px)); width: auto; height: auto; padding: 7px; gap: 6px; border-width: 4px; }
        #admin .amount { grid-template-columns: 84px 1fr auto; }
        #admin .amount small { grid-column: 2 / -1; grid-row: 2; margin-top: -6px; }
      }
      @media (max-height: 480px) { #admin .grid { height: 136px; } #admin .rarities { grid-template-columns: repeat(10, 1fr); gap: 5px; } #admin .rarities button { font-size: 9.5px; } }
    </style>
    <div id="admin-icon" hidden><svg viewBox="0 0 36 36" aria-hidden="true"><path d="M8.5 25.5 6.8 13.2l6.4 4.6L18 9.5l4.8 8.3 6.4-4.6-1.7 12.3z" fill="#fff" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>
      <span id="admin-marker" hidden>Cheats on</span></div>
    <section id="admin" class="game-ui" role="dialog" aria-label="Admin" hidden>
      <header><h2>Admin</h2>${button('admin-close', 'Close')}</header>
      <div id="admin-tabs" role="tablist">${Object.entries(TABS).map(([id, [name]]) =>
        `<button type="button" role="tab" id="admin-tab-${id}" aria-controls="admin-${id}-tab" aria-selected="false" value="${id}">${name}</button>`).join('')}</div>
      <div id="admin-find"><input id="admin-search" class="textInput" type="search" placeholder="Search petals and mobs" aria-label="Search petals and mobs" autocomplete="off" spellcheck="false">${button('admin-other', '')}</div>
      <div id="admin-body">${Object.entries(TABS).map(([id, [, content]]) =>
        `<section id="admin-${id}-tab" role="tabpanel" aria-labelledby="admin-tab-${id}" hidden>${content}</section>`).join('')}</div>
      <footer><span id="admin-said" role="status"></span>${button('admin-reset', 'Reset all cheats and settings')}</footer>
      <div id="admin-ask" role="alertdialog" tabindex="-1" aria-labelledby="admin-ask-text" hidden><div><p id="admin-ask-text"></p>
        ${button('admin-ask-export', 'Export save first')}${button('admin-ask-yes', '', 'bad')}${button('admin-ask-no', 'Cancel')}</div></div>
    </section>
    <div id="admin-pick" class="game-ui" hidden><p>Click where the mob should appear.<br><button type="button" id="admin-pick-no">Cancel</button></p></div>`);
  const panel = $('admin'), body = $('admin-body'), pick = $('admin-pick');
  offline.keep(panel);
  offline.keep(pick);

  // ----- What this browser remembers: the open tab, the choices, the cheats, and the talents from before "ignore talent points" -----
  const memory = { tab: 'player', petal: 2, petalRarity: 0, mob: 3, mobRarity: 0, cheats: {} };
  try { Object.assign(memory, JSON.parse(localStorage.getItem('florrio_admin'))); } catch { /* Start afresh. */ }
  if (!TABS[memory.tab]) memory.tab = 'player';
  if (typeof memory.cheats !== 'object' || !memory.cheats) memory.cheats = {};
  const remember = () => localStorage.setItem('florrio_admin', JSON.stringify(memory));

  // ----- Talking to the engine -----
  let state, petals = [], mobs = [], counts = new Map(), backedUp = false;
  const say = (text, wrong = false) => {
    $('admin-said').textContent = text;
    $('admin-said').classList.toggle('wrong', wrong);
  };
  const reason = ({ value: { error } }) => REASONS[error] ?? `That did not work (${error}).`;
  const call = async (path, input) => {
    const answer = await offline.call(`admin/${path}`, input);
    if (!answer.ok) say(reason(answer), true);
    return answer;
  };
  const refresh = async () => {
    const answer = await offline.call('admin/state');
    if (!answer.ok) return;
    state = answer.value;
    counts = new Map(state.inventory.map(([type, rarity, count]) => [`${type}/${rarity}`, count]));
    show();
  };
  let busy = Promise.resolve();
  const inTurn = (work) => (busy = busy.then(work).catch((error) => say(`That did not work (${error.message}).`, true)));
  // Everything that touches the saved progress goes through here. `lowers` says what would be lost, if anything.
  const change = (path, input, done, lowers, yes) => inTurn(async () => {
    if (lowers && !await ask(lowers, yes)) return;
    if (!backedUp) {
      const problem = await offline.backup();
      if (problem) return say(`Nothing was changed, because no backup could be made. ${problem}`, true);
      backedUp = true;
    }
    const answer = await call(path, input);
    if (answer.ok) say(done);
    await refresh();
  });
  const act = (path, input, done) => inTurn(async () => {
    const answer = await call(path, input);
    if (answer.ok) say(typeof done === 'function' ? done(answer.value) : done);
    await refresh();
  });
  let answerAsk;
  const ask = (text, yes) => new Promise((resolve) => {
    const before = document.activeElement;
    $('admin-ask-text').textContent = text;
    $('admin-ask-yes').textContent = yes;
    $('admin-ask').hidden = false;
    offline.focusNext($('admin-ask'), $('admin-ask-no'));
    answerAsk = (value) => {
      answerAsk = undefined;
      if (panel.contains(before) && matchMedia('(hover: hover)').matches) before.focus();
      $('admin-ask').hidden = true;
      resolve(value);
    };
  });
  $('admin-ask-yes').onclick = () => answerAsk?.(true);
  $('admin-ask-no').onclick = () => answerAsk?.(false);
  $('admin-ask-export').onclick = () => { offline.download(); $('admin-ask-export').textContent = 'Exported'; setTimeout(() => { $('admin-ask-export').textContent = 'Export save first'; }, 2000); };

  // ----- Numbers someone types -----
  // Resolves "1,000" and "2.5"; anything else, or anything outside the limits, is refused in words.
  const read = (input, low, high, whole = true) => {
    const text = input.value.trim().replace(/,(?=\d{3}(\D|$))/g, '');
    const value = /^\d*\.?\d+$/.test(text) ? Number(text) : NaN;
    const good = value >= low && value <= high && (!whole || Number.isInteger(value));
    input.setAttribute('aria-invalid', String(!good));
    if (good) return value;
    say(`Use a ${whole ? 'whole ' : ''}number from ${number(low)} to ${number(high)}.`, true);
    input.focus();
  };
  const amountOf = (id, low, high, use) => {
    const go = () => { const value = read($(id), low, high); if (value !== undefined) { $(id).value = ''; use(value); } };
    $(`${id}-go`).onclick = go;
    $(id).addEventListener('keydown', (event) => { if (event.key === 'Enter') go(); });
    $(id).addEventListener('input', () => $(id).removeAttribute('aria-invalid'));
  };

  // ----- Settings -----
  const same = (one, other) => Math.abs(one - other) < 1e-6;
  const changed = (key) => Boolean(state) && !same(Number(state.settings[key].value), Number(state.settings[key].normal));
  const spoken = (key, value) => (typeof value === 'boolean' ? (value ? 'on' : 'off') : SETTINGS[key].times ? (key === 'gameSpeed' && !value ? 'paused' : `${number(value)}×`) :
    `${number(value)} s${value >= 3600 ? ` (${number(+(value / (value >= 86400 ? 86400 : 3600)).toFixed(1))} ${value >= 86400 ? 'days' : 'h'})` : ''}`);
  // Hands settings to the engine and remembers the cheats among them.
  const apply = async (values) => {
    const input = { ...values };
    if (values.freeTalents === true && !state.settings.freeTalents.value) memory.talents = state.talents.owned;
    if (values.freeTalents === false && memory.talents) input.talents = memory.talents;
    const answer = await call('settings', input);
    if (!answer.ok) return false;
    for (const [key, value] of Object.entries(values)) {
      if (!SETTINGS[key].cheat) continue;
      if (same(Number(value), Number(state.settings[key].normal))) delete memory.cheats[key];
      else memory.cheats[key] = value;
    }
    if (values.freeTalents === false) delete memory.talents;
    remember();
    return true;
  };
  const overBudget = () => state.talents.used > state.talents.points;
  const extraTalents = () => (memory.talents ? 'You have more talents than your level has points for. They go back to the ones you had before “Ignore talent points”.' :
    'You have more talents than your level has points for. All of them are refunded, so you can choose again.');
  const set = (key, value) => inTurn(async () => {
    if (key === 'freeTalents' && !value && overBudget()) {
      if (!await ask(extraTalents(), 'Turn it off')) return show();
      if (!backedUp && !await offline.backup()) backedUp = true;
    }
    if (await apply({ [key]: value })) say(`${SETTINGS[key].label}: ${spoken(key, value)}.`);
    await refresh();
  });
  for (const box of panel.querySelectorAll('.setting')) {
    const { key } = box.dataset;
    const { low, high, whole, unit, choices } = SETTINGS[key];
    const input = box.querySelector('input');
    box.querySelector('.undo').onclick = () => set(key, state.settings[key].normal);
    if (choices) box.querySelector('.choices').onclick = ({ target }) => { if (target.value) set(key, Number(target.value)); };
    else if (low === undefined) input.onchange = () => set(key, input.checked);
    else {
      const commit = () => {
        if (input.value.trim() === '' || (state && input.value === String(state.settings[key].value))) return show(true);
        const value = read(input, low, high, Boolean(whole || unit));
        if (value !== undefined) { input.dataset.edited = ''; set(key, value); }
      };
      input.oninput = () => { input.dataset.edited = 'yes'; input.removeAttribute('aria-invalid'); };
      input.addEventListener('keydown', (event) => { if (event.key === 'Enter') commit(); });
      input.onblur = () => { if (input.dataset.edited && input.ariaInvalid !== 'true') commit(); else if (input.dataset.edited) { input.dataset.edited = ''; input.removeAttribute('aria-invalid'); show(); } };
    }
  }
  $('admin-reset').onclick = () => inTurn(async () => {
    const lost = overBudget() && state.settings.freeTalents.value;
    if (lost && !await ask(extraTalents(), 'Reset all')) return;
    if (await apply(Object.fromEntries(Object.entries(state.settings).map(([key, { normal }]) => [key, normal])))) say('All cheats and settings are back to normal.');
    await refresh();
  });

  // ----- Pictures of petals and mobs -----
  const icons = `${window.__worldCdn}icons/`;
  const drawTile = (tile, kind, type, rarity) => {
    if (tile.dataset.rarity === String(rarity)) return;
    tile.dataset.rarity = rarity;
    const [frame, picture] = tile.querySelectorAll('img');
    frame.src = `${icons}${kind}/0_${rarity}.svg`;
    picture.onerror = () => { picture.onerror = () => { picture.hidden = true; }; picture.src = `${icons}${kind}/${type}.svg`; };
    picture.src = VARIANTS[kind].has(`${type}_${rarity}`) ? `${icons}${kind}/${type}_${rarity}.svg` : `${icons}${kind}/${type}.svg`;
  };
  const VARIANTS = Object.fromEntries(Object.entries({"petals":["0_0","0_1","0_2","0_3","0_4","0_5","0_6","0_7","0_8","0_9","115_8","115_9","14_5","14_6","14_7","14_8","14_9","15_5","15_6","15_7","15_8","15_9","16_1","16_2","16_3","16_4","16_5","16_6","16_7","16_8","16_9","2_1","2_2","2_3","2_4","2_5","2_6","2_7","2_8","2_9","46_4","46_5","46_6","46_7","46_8","46_9","4_7","4_8","4_9","63_5","63_6","63_7","63_8","63_9","6_5","6_6","6_7","6_8","6_9","75_1","75_2","75_3","75_4","75_5","75_6","75_7","75_8","75_9","94_6","94_7","94_8","94_9"],"mobs":["0_0","0_1","0_2","0_3","0_4","0_5","0_6","0_7","0_8","0_9"]}).map(([kind, names]) => [kind, new Set(names)]));
  const makeTiles = (box, list) => box.append(...list.map(({ type, name }) => {
    const tile = Object.assign(document.createElement('button'), { type: 'button', value: type, role: 'radio', title: name, className: 'tile' });
    tile.innerHTML = '<img alt="" loading="lazy"><img alt="" loading="lazy"><span></span><b></b>';
    tile.setAttribute('aria-label', name);
    tile.querySelector('span').textContent = name;
    return tile;
  }));
  const load = async () => {
    const answer = await offline.call('admin/catalog');
    if (!answer.ok || petals.length) return;
    petals = offline.sortMobs(answer.value.petals);
    mobs = offline.sortMobs(answer.value.mobs);
    makeTiles($('admin-petals'), petals);
    makeTiles($('admin-mobs'), mobs);
    search();
  };
  const chosen = (list, type) => list.find((one) => one.type === type) ?? list[0];
  const showChoice = (kind, list, typeKey, rarityKey, box, rarityBox) => {
    const one = chosen(list, memory[typeKey]);
    if (!one) return undefined;
    memory[typeKey] = one.type;
    if (!one.rarities.includes(memory[rarityKey])) memory[rarityKey] = one.rarities.at(-1);
    const rarity = memory[rarityKey];
    for (const tile of box.children) {
      const type = Number(tile.value), { rarities: has } = list.find((other) => other.type === type);
      tile.setAttribute('aria-checked', String(type === one.type));
      drawTile(tile, kind, type, has.includes(rarity) ? rarity : has.at(-1));
      if (kind === 'petals') {
        const count = counts.get(`${type}/${rarity}`) ?? 0;
        tile.querySelector('b').textContent = count ? `×${count < 1000 ? count : offline.short(count)}` : '';
        tile.classList.toggle('none', !count);
      }
    }
    for (const choice of rarityBox.children) {
      const value = Number(choice.value);
      choice.disabled = !one.rarities.includes(value);
      choice.setAttribute('aria-checked', String(value === rarity));
      if (kind === 'petals') choice.querySelector('b').textContent = choice.disabled ? '–' : `×${number(counts.get(`${one.type}/${value}`) ?? 0)}`;
    }
    return one;
  };
  const choose = (box, key, after) => { box.addEventListener('click', ({ target }) => {
    const choice = target.closest('button');
    if (!choice || choice.disabled) return;
    memory[key] = Number(choice.value);
    remember();
    after?.();
    show();
  }); };
  choose($('admin-petals'), 'petal');
  choose($('admin-petal-rarity'), 'petalRarity');
  choose($('admin-mobs'), 'mob');
  choose($('admin-mob-rarity'), 'mobRarity');
  function search() {
    const words = $('admin-search').value.trim().toLowerCase();
    const found = {};
    for (const kind of ['petals', 'mobs']) {
      found[kind] = 0;
      for (const tile of $(`admin-${kind}`).children) {
        tile.hidden = !tile.title.toLowerCase().includes(words);
        if (!tile.hidden) found[kind]++;
      }
    }
    // What was typed picks the first match, so it can be used straight away.
    if (words && found[memory.tab]) {
      const box = $(`admin-${memory.tab}`);
      if (box.querySelector('[aria-checked=true]')?.hidden) box.querySelector('button:not([hidden])').click();
    }
    const other = memory.tab === 'petals' ? 'mobs' : 'petals';
    $('admin-other').hidden = !words || !found[other];
    $('admin-other').textContent = `${found[other]} in ${TABS[other][0]}`;
    $('admin-other').value = other;
  }
  $('admin-search').oninput = search;
  $('admin-other').onclick = ({ target }) => openTab(target.value);

  // ----- Everything on screen follows the engine's answer -----
  const setText = (id, text) => { if ($(id).textContent !== text) $(id).textContent = text; };
  function show(force = false) {
    if (!state) return;
    const on = Object.keys(SETTINGS).filter(changed);
    $('admin-marker').hidden = !on.length;
    const shown = on.map((key) => (typeof state.settings[key].value === 'boolean' ? SETTINGS[key].short : `${SETTINGS[key].short} ${spoken(key, state.settings[key].value)}`));
    offline.testNotes = on.some((key) => SETTINGS[key].cheat) ? [['cheats', `Cheats on: ${on.filter((key) => SETTINGS[key].cheat).map((key) => shown[on.indexOf(key)]).join(', ')}`]] : [];
    offline.describeTest();
    if (panel.hidden) return;
    for (const box of panel.querySelectorAll('.setting')) {
      const { key } = box.dataset;
      const { value, normal } = state.settings[key];
      const input = box.querySelector('input');
      box.classList.toggle('changed', changed(key));
      box.querySelector('.undo').classList.toggle('on', changed(key));
      box.querySelector('small').textContent = `Normal: ${spoken(key, normal)}`;
      if (!input) for (const choice of box.querySelectorAll('[role=radio]')) choice.setAttribute('aria-checked', String(Number(choice.value) === value));
      else if (input.type === 'checkbox') input.checked = value;
      else if (force || !input.dataset.edited) input.value = String(value);
    }
    const { level, experience, levelStart, nextLevel, talents, gallery } = state;
    setText('admin-player', nextLevel ? `Level ${level}, ${Math.floor((experience - levelStart) / (nextLevel - levelStart) * 100)}% of the way to level ${level + 1}.` : `Level ${level}, the highest.`);
    setText('admin-level-now', `Now ${level}. 1 to 200`);
    setText('admin-xp-now', `Now ${number(experience)}`);
    setText('admin-stars-now', `Now ${number(state.stars)}`);
    setText('admin-streak-now', `Now day ${state.streak || '–'}. Day 7 gives 3×.`);
    setText('admin-talents', `${talents.owned.length} of ${talents.total} talents unlocked, using ${number(talents.used)} of ${number(talents.points)} points. All of them need ${number(talents.all)}.`);
    setText('admin-gallery', `Mob gallery: ${number(gallery.seen)} of ${number(gallery.total)}.`);
    const name = AREAS.find(([id]) => id === state.area)?.[1] ?? 'another area';
    setText('admin-area', state.playing ? `You are in ${name}. Go to:` : `${name} is chosen for your next game. Choose another:`);
    for (const one of $('admin-areas').children) one.setAttribute('aria-pressed', String(one.value === state.area));
    if (memory.tab === 'petals') {
      const petal = showChoice('petals', petals, 'petal', 'petalRarity', $('admin-petals'), $('admin-petal-rarity'));
      if (petal) {
        const rarity = RARITIES[memory.petalRarity][0];
        setText('admin-clear', `Remove every ${rarity} petal`);
        setText('admin-fill', `99 of every ${rarity} petal`);
        panel.querySelector('label[for=admin-count]').textContent = petal.name;
        setText('admin-count-now', `${rarity}: now ${number(counts.get(`${petal.type}/${memory.petalRarity}`) ?? 0)}`);
      }
    } else if (memory.tab === 'mobs') {
      showChoice('mobs', mobs, 'mob', 'mobRarity', $('admin-mobs'), $('admin-mob-rarity'));
      setText('admin-most', `1 to ${chosen(mobs, memory.mob).most}`);
    }
  }

  // ----- The buttons -----
  const click = (id, action) => { $(id).onclick = action; };
  amountOf('admin-level', 1, 200, (level) => change('player', { level }, `You are level ${level}.`, level < state.level &&
    `This lowers your level from ${state.level} to ${level}. If that leaves too few talent points, your talents are refunded.`, 'Lower my level'));
  amountOf('admin-xp', 0, Number.MAX_SAFE_INTEGER, (experience) => change('player', { experience }, `You have ${number(experience)} XP.`, experience < state.experience &&
    `This lowers your XP from ${number(state.experience)} to ${number(experience)}, and your level with it.`, 'Lower my XP'));
  amountOf('admin-stars', 0, MAXIMUM, (stars) => change('player', { stars }, `You have ${number(stars)} Stars.`, stars < state.stars &&
    `This lowers your Stars from ${number(state.stars)} to ${number(stars)}.`, 'Lower my Stars'));
  amountOf('admin-streak', 1, 7, (streak) => change('player', { streak }, `Daily bonus started, day ${streak}.`, streak < state.streak &&
    `This lowers your daily bonus from day ${state.streak} to day ${streak}.`, 'Lower my bonus'));
  click('admin-heal', () => act('heal', {}, 'Full health.'));
  click('admin-cleanse', () => act('cleanse', {}, 'Bad effects cleared.'));
  amountOf('admin-count', 0, MAXIMUM, (count) => {
    const { petal: type, petalRarity: rarity } = memory, before = counts.get(`${type}/${rarity}`) ?? 0;
    const name = `${RARITIES[rarity][0]} ${chosen(petals, type).name}`;
    change('inventory', { type, rarity, count }, `${name}: ${number(count)}.`, count < before && `This lowers your ${name} petals from ${number(before)} to ${number(count)}.`, 'Lower it');
  });
  click('admin-fill', () => change('inventory', { fill: memory.petalRarity }, `At least 99 of every ${RARITIES[memory.petalRarity][0]} petal.`));
  click('admin-fill-all', () => change('inventory', { fill: null }, 'At least 99 of every petal at every rarity.'));
  click('admin-clear', () => {
    const rarity = RARITIES[memory.petalRarity][0];
    const total = state.inventory.reduce((sum, [, id, count]) => sum + (id === memory.petalRarity ? count : 0), 0);
    if (!total) return say(`You have no ${rarity} petals.`);
    change('inventory', { clear: memory.petalRarity }, `No ${rarity} petals left.`, `This removes all ${number(total)} of your ${rarity} petals, also the ones you wear.`, 'Remove them');
  });
  click('admin-uniques', () => change('uniques-ready', {}, 'Every Unique can be forged again.'));
  click('admin-unlock', () => change('unlock', {}, 'All talents are unlocked.'));
  click('admin-refund', () => (state.talents.owned.length ? change('refund', {}, 'All talents are refunded.', `This locks all ${state.talents.owned.length} of your talents again and gives you the points back.`, 'Refund them') : say('There is nothing to refund.')));
  const wanted = () => {
    const count = read($('admin-many'), 1, chosen(mobs, memory.mob).most);
    return count && { type: memory.mob, rarity: memory.mobRarity, count };
  };
  const summon = async (place) => {
    const mob = wanted();
    if (!mob) return;
    // Slower browsers and computers can take fewer mobs. Near its limit, the game gets only a few more.
    const load = await offline.load();
    if (load > 1 || (load > .65 && mob.count > FEW)) return say(load > 1 ?
      'This is all that your browser can handle. Remove some mobs, or turn down the number of mobs under More.' :
      `Your browser is nearly as busy as it can be. Spawn up to ${FEW} at a time, or remove some mobs first.`, true);
    act('spawn', { ...mob, ...place }, ({ spawned }) => {
      const name = `${RARITIES[mob.rarity][0]} ${chosen(mobs, mob.type).name}`;
      return spawned < mob.count ? `${spawned} ${name} spawned. There was no room for more.` : `${spawned} ${name} spawned.`;
    });
  };
  click('admin-spawn', () => summon());
  $('admin-many').addEventListener('keydown', (event) => { if (event.key === 'Enter') $('admin-spawn').click(); });
  const picking = (on) => { pick.hidden = !on; panel.classList.toggle('aside', on); if (on) $('admin-pick-no').focus(); };
  click('admin-spot', () => { if (wanted()) state.alive ? picking(true) : say(REASONS['not-alive'], true); });
  click('admin-pick-no', (event) => { event.stopPropagation(); picking(false); });
  pick.addEventListener('keydown', ({ key }) => { if (key === 'Escape') picking(false); });
  pick.addEventListener('click', ({ clientX, clientY }) => {
    const { x, y, scale } = offline.camera();
    picking(false);
    summon({ x: x + (clientX - innerWidth / 2) / scale, y: y + (clientY - innerHeight / 2) / scale });
  });
  click('admin-remove', () => act('remove-mobs', {}, ({ removed }) => `${removed} mobs removed.`));
  $('admin-areas').onclick = ({ target }) => {
    const { value: map, textContent: name } = target;
    if (map) inTurn(async () => {
      let answer; // Just after arriving somewhere, the game needs a moment before the next trip.
      for (let i = 0; i < 12; i++) {
        answer = await offline.call('admin/travel', { map });
        if (answer.value.error !== 'transfer-pending') break;
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
      say(answer.ok ? (state.playing ? `You are in ${name}.` : `${name} is chosen. Press Ready to play.`) : reason(answer), !answer.ok);
      await refresh();
    });
  };
  click('admin-shop', () => change('shop', {}, 'The shop has new petals.'));
  click('admin-npcs', () => change('npcs-ready', {}, 'Trader and Oracle are ready again.'));
  click('admin-export', () => { offline.download(); say('Saved to your downloads.'); });
  click('admin-import', () => $('admin-file').click());
  const replaced = (problem) => { if (problem) say(`${problem} Your current game was not changed.`, true); else location.reload(); };
  $('admin-file').onchange = () => inTurn(async () => {
    const [file] = $('admin-file').files;
    $('admin-file').value = '';
    if (file && await ask(`This replaces your current game with “${file.name}”. A backup of it is kept here.`, 'Import it')) replaced(await offline.importSave(file));
  });
  const showBackups = async () => {
    const names = (await offline.backups()).reverse();
    $('admin-backups').replaceChildren(...names.map((name) => {
      const when = new Date(name.slice(7)).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
      const row = document.createElement('div');
      const restore = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Restore', ariaLabel: `Restore ${when}` });
      restore.onclick = () => inTurn(async () => {
        if (await ask(`This puts back your game from ${when}. A backup of the game as it is now is kept.`, 'Restore it')) replaced(await offline.restore(name));
      });
      row.append(when, restore);
      return row;
    }));
    if (!names.length) $('admin-backups').textContent = 'None yet.';
  };
  click('admin-gallery-all', () => change('gallery', { complete: true }, 'The mob gallery is complete.'));
  click('admin-gallery-none', () => (state.gallery.seen ? change('gallery', { complete: false }, 'The mob gallery is empty.', `This clears all ${number(state.gallery.seen)} entries of your mob gallery and their kill counts.`, 'Clear it') : say('The mob gallery is already empty.')));
  click('admin-over', () => inTurn(async () => {
    if (await ask('This removes your level, XP, Stars, petals, talents and everything else, and starts a new game. A backup is kept here.', 'Start over')) replaced(await offline.startOver());
  }));

  // ----- Opening, closing and tabs -----
  function openTab(id) {
    memory.tab = id;
    remember();
    for (const tab of $('admin-tabs').children) {
      tab.setAttribute('aria-selected', String(tab.value === id));
      $(`admin-${tab.value}-tab`).hidden = tab.value !== id;
    }
    $('admin-find').hidden = !['petals', 'mobs'].includes(id);
    body.scrollTop = 0;
    say('');
    search();
    show();
    if (id === 'save') showBackups();
    const box = $(`admin-${id}`);
    if (box?.matches('.grid')) box.querySelector('[aria-checked=true]')?.scrollIntoView({ block: 'nearest' });
  }
  $('admin-tabs').onclick = ({ target }) => { if (target.value) openTab(target.value); };
  body.addEventListener('click', ({ target }) => {
    if (!target.matches('.more')) return;
    const open = target.ariaExpanded !== 'true';
    target.setAttribute('aria-expanded', String(open));
    target.nextElementSibling.hidden = !open;
  });
  panel.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') return answerAsk ? answerAsk(false) : toggle(false);
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    const list = event.target.closest('[role=radiogroup], [role=tablist]');
    if (!list || !step) return;
    event.preventDefault();
    const choices = [...list.children].filter((one) => !one.hidden && !one.disabled);
    const next = choices[(choices.indexOf(event.target) + step + choices.length) % choices.length];
    next.focus();
    next.click();
  });
  let polling;
  function toggle(open = panel.hidden) {
    clearInterval(polling);
    if (!open) answerAsk?.(false);
    panel.hidden = !open;
    if (!open) return panel.contains(document.activeElement) ? document.activeElement.blur() : undefined;
    offline.rest();
    openTab(memory.tab);
    load().then(refresh);
    polling = setInterval(() => { if (!answerAsk) refresh(); }, 1000);
    if (matchMedia('(hover: hover)').matches) $(`admin-tab-${memory.tab}`).focus();
  }
  $('admin-close').onclick = () => toggle(false);

  // ----- The button in the game's own row of icons (see game.js). It takes the place of the Discord button. -----
  const ROW = (5693136 + 808 * 10) >>> 2;
  game.preRun.push(() => {
    for (const language of ['en_US', 'ja_JP', 'pt_BR', 'ru_RU', 'vi_VN', 'zh_CN', 'zh_TW'])
      files.setLine(`i18n/${language}/ui.txt`, 'UI/Social/Discord', 'Admin');
  });
  // The game calls its buttons through a table that only takes compiled functions. This smallest of modules turns
  // three functions of ours into such: colour (address), drawing (two numbers) and click (nothing).
  const connect = () => {
    const i32 = 0x7f;
    const { colour, draw, press } = new WebAssembly.Instance(new WebAssembly.Module(Uint8Array.from([0, 97, 115, 109, 1, 0, 0, 0,
      1, 13, 3, 0x60, 1, i32, 0, 0x60, 2, i32, i32, 0, 0x60, 0, 0,
      2, 19, 3, 1, 101, 1, 97, 0, 0, 1, 101, 1, 98, 0, 1, 1, 101, 1, 99, 0, 2,
      7, 25, 3, 6, ...new TextEncoder().encode('colour'), 0, 0, 4, ...new TextEncoder().encode('draw'), 0, 1, 5, ...new TextEncoder().encode('press'), 0, 2])),
    { e: { a: (at) => { game.HEAPU8.set([0x9a, 0x59, 0xcf], at); }, b: () => {}, c: () => setTimeout(toggle) } }).exports;
    game.asm.yg.set(150, colour);
    game.asm.yg.set(152, draw); // The picture is #admin-icon, laid over the button.
    game.asm.yg.set(153, press);
  };
  const icon = $('admin-icon');
  let place = '';
  const before = game.preMainLoop, after = game.postMainLoop;
  let connected = false;
  game.preMainLoop = function (...args) {
    if (!connected) { connected = true; connect(); }
    game.HEAPU32[ROW + 1] = 0; // At the top left,
    game.HEAPU32[ROW + 3] = 0; // on every screen.
    game.HEAPU32[ROW + 12] = 19; // P opens it, like Z opens the inventory.
    game.HEAPU8[(ROW + 13) << 2] = 1;
    return before?.apply(this, args);
  };
  game.postMainLoop = function (...args) {
    const pixel = innerWidth / game.canvas.width; // The game counts in the pixels of its picture.
    const [left, top, right, , , bottom] = game.HEAPF32.subarray(ROW + 44, ROW + 50).map((at) => at * pixel);
    const shown = game.HEAPU8[6245084] === 1 && right > left && bottom > 0;
    const next = shown ? `width:${right - left}px;height:${bottom - top}px;transform:translate(${left}px,${top}px)` : '';
    if (next !== place) {
      place = next;
      icon.hidden = !shown;
      if (shown) {
        icon.style.cssText = next;
        document.documentElement.style.setProperty('--icon', `${right - left}px`); // How large the game draws things now.
        panel.style.setProperty('--below', `${bottom * 1.45}px`); $('admin-marker').style.fontSize = `${Math.max(7, (bottom - top) * .3)}px`;
      }
    }
    return after?.apply(this, args);
  };

  // At every start, the engine gets the cheats back.
  const starting = setInterval(async () => {
    if (!offline.state?.area) return;
    clearInterval(starting);
    if (Object.keys(memory.cheats).length && !(await offline.call('admin/settings', memory.cheats)).ok) {
      // Something here no longer makes sense. Keep what does.
      for (const [key, value] of Object.entries(memory.cheats))
        if (!SETTINGS[key]?.cheat || !(await offline.call('admin/settings', { [key]: value })).ok) delete memory.cheats[key];
      remember();
    }
    await refresh();
  }, 50);
  offline.admin = { toggle, refresh };
})();
