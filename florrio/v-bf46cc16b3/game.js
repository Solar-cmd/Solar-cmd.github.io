// Changes to the original game that only make sense offline. The game itself is a compiled program (build
// 52618cae), so these set values in its memory; the addresses belong to that build alone.
(() => {
  'use strict';
  const game = window.Module;

  // The game carries its texts and maps inside itself, in a table of 272 rows of four numbers: where the
  // file's name is, how long it is, and the same for its contents.
  const file = (name) => {
    for (let row = 4418320 >>> 2; row < (4418320 >>> 2) + 272 * 4; row += 4) {
      const [at, length] = game.HEAPU32.subarray(row, row + 2);
      if (length === name.length && new TextDecoder().decode(game.HEAPU8.slice(at, at + length)) === name) return row;
    }
    throw new Error(`The game has no file called ${name}`);
  };
  const files = {
    read(name) {
      const [at, length] = game.HEAPU32.subarray(file(name) + 2, file(name) + 4);
      return new TextDecoder().decode(game.HEAPU8.slice(at, at + length));
    },
    write(name, text) {
      const bytes = new TextEncoder().encode(text);
      const at = game.asm.Qf(bytes.length); // The game's own malloc. It may move the memory views.
      game.HEAPU8.set(bytes, at);
      game.HEAPU32.set([at, bytes.length], file(name) + 2);
    },
    // For maps and pictures, which the game also reads without using the table. Must not be longer than before.
    overwrite(name, text) {
      const bytes = new TextEncoder().encode(text);
      const [at, length] = game.HEAPU32.subarray(file(name) + 2, file(name) + 4);
      if (bytes.length > length) throw new Error(`${name} has room for ${length} bytes, not ${bytes.length}`);
      game.HEAPU8.fill(32, at, at + length).set(bytes, at);
    },
    // Replaces the value of one line of a text file.
    setLine(name, key, value) {
      const text = files.read(name);
      const start = text.indexOf(`\n${key}=`) + 1;
      if (!start) throw new Error(`${name} has no ${key}`);
      const end = text.indexOf('\n', start);
      files.write(name, `${text.slice(0, start)}${key}=${value}${end < 0 ? '' : text.slice(end)}`);
    },
  };
  window.__offline.files = files;

  const nickname = {
    en_US: 'You can choose a nickname once you reach level {0}.',
    ja_JP: 'レベル{0}になると名前をつけられます。',
    pt_BR: 'Você pode escolher um apelido depois de alcançar o nível {0}.',
    ru_RU: 'Вы сможете выбрать имя после достижения {0}-го уровня.',
    vi_VN: 'Bạn có thể đặt biệt danh khi bạn đạt đến cấp {0}.',
    zh_CN: '你可以在到达{0}级后修改名称。',
    zh_TW: '你需要達到{0}級才能修改用戶名稱。',
  };
  game.preRun.push(() => {
    for (const [language, text] of Object.entries(nickname))
      files.setLine(`i18n/${language}/ui.txt`, 'UI/Title/GuestLimitation', text);
  });

  // Whether someone has a flower in the world, rather than being on the home screen.
  const playing = window.__offline.playing = () => {
    const view = game.HEAPU32?.[game.HEAPU32[5440928 >>> 2] >>> 2];
    return Boolean(view && game.HEAPU32[(view + 12) >>> 2]);
  };

  // The icons at the top left are twelve rows of 808 bytes. The second number in a row says which side of the
  // screen it is on; the game neither draws nor listens for a row on side 2, which does not exist. The row of the
  // Discord button is the Admin button now; see admin.js.
  const icon = (row) => (5693136 + 808 * row + 4) >>> 2;
  const ACCOUNT = 4, QQ = 11;
  // The game puts the focus back into its own text box (a name, the chat) in every frame. While one of our boxes is
  // open or in use, its text boxes are out of reach, so that nothing typed in ours lands in them. The game still
  // knows which box it was in, and goes on there afterwards.
  const texts = document.getElementById('textInputContainer');
  const shareKeys = () => {
    const ours = Boolean(document.querySelector('#admin:not([hidden]), #admin-pick:not([hidden]), #save-panel[open]') ||
      document.activeElement?.closest('.game-ui'));
    if (texts.inert === ours) return;
    texts.inert = ours;
    if (ours && texts.contains(document.activeElement)) document.activeElement.blur();
  };
  document.addEventListener('focusin', shareKeys);
  const mainLoop = game.preMainLoop;
  game.preMainLoop = function (...args) {
    shareKeys();
    game.HEAPU8[4655592] = 1; // "Play as guest" has been chosen, so the sign-in screen is never shown.
    for (const row of [ACCOUNT, QQ]) game.HEAPU32[icon(row)] = 2;
    return mainLoop?.apply(this, args);
  };

  document.body.insertAdjacentHTML('beforeend', `
    <p id="unofficial">Unofficial offline version. Not affiliated with florr.io or M28 Games.</p>
    <style>
      #unofficial { position: fixed; z-index: 1; left: 0; right: 0; bottom: calc(max(26px, .8 * var(--icon, 33px)) + var(--sab)); margin: 0; padding: 0 8px;
        text-align: center; font: 700 11px/1.3 Game, sans-serif; color: #fff; text-shadow: 0 0 2px #000, 0 0 2px #000; pointer-events: none; }
      @media (max-width: 640px) and (orientation: portrait) { #unofficial { bottom: calc(54px + var(--sab)); } } /* Clear of the Save file button. */
    </style>`);
  setInterval(() => { document.getElementById('unofficial').hidden = playing(); }, 250);
})();
